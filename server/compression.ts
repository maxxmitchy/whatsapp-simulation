import { createBrotliCompress, createGzip, constants as zlibConstants } from 'node:zlib';
import type { OutgoingHttpHeader, OutgoingHttpHeaders } from 'node:http';
import type { NextFunction, Request, Response } from 'express';

const COMPRESSIBLE_CONTENT_TYPE = /^(?:text\/(?!event-stream)|application\/(?:javascript|json|xml|xhtml\+xml|wasm|manifest\+json)|image\/svg\+xml)/i;
const MIN_COMPRESS_BYTES = 1024;

function selectEncoding(acceptEncodingHeader: string | string[] | undefined): 'br' | 'gzip' | null {
  const header = Array.isArray(acceptEncodingHeader) ? acceptEncodingHeader.join(',') : (acceptEncodingHeader ?? '');
  if (!header) return null;
  // Prefer brotli when explicitly accepted with non-zero quality, else gzip.
  if (/\bbr\b(?!\s*;\s*q=0(?:\.0+)?\b)/i.test(header)) return 'br';
  if (/\bgzip\b(?!\s*;\s*q=0(?:\.0+)?\b)/i.test(header)) return 'gzip';
  return null;
}

function isCompressibleResponse(req: Request, res: Response): boolean {
  if (req.method === 'HEAD') return false;
  if (res.statusCode === 204 || res.statusCode === 304) return false;
  if (res.getHeader('Content-Encoding')) return false;
  const cacheControl = String(res.getHeader('Cache-Control') ?? '');
  if (/\bno-transform\b/i.test(cacheControl)) return false;
  const contentType = String(res.getHeader('Content-Type') ?? '');
  if (!contentType || !COMPRESSIBLE_CONTENT_TYPE.test(contentType)) return false;
  const contentLength = Number(res.getHeader('Content-Length'));
  if (Number.isFinite(contentLength) && contentLength > 0 && contentLength < MIN_COMPRESS_BYTES) {
    return false;
  }
  return true;
}

function applyHeadersObject(res: Response, headers: OutgoingHttpHeaders | OutgoingHttpHeader[]): void {
  if (Array.isArray(headers)) {
    for (let i = 0; i + 1 < headers.length; i += 2) {
      res.setHeader(String(headers[i]), headers[i + 1]);
    }
    return;
  }
  for (const [key, value] of Object.entries(headers)) {
    if (value !== undefined) {
      res.setHeader(key, value);
    }
  }
}

/**
 * Lightweight zero-dependency streaming HTTP compression middleware (Brotli / Gzip)
 * for text, JS, CSS, SVG, and JSON responses (works with both Express and Vite dev middleware).
 * Skips SSE streams, tiny responses, and already-compressed media.
 */
export function httpCompressionMiddleware(req: Request, res: Response, next: NextFunction): void {
  const encoding = selectEncoding(req.headers['accept-encoding']);
  if (!encoding) {
    next();
    return;
  }

  const origWriteHead = res.writeHead.bind(res);
  const origWrite = res.write.bind(res);
  const origEnd = res.end.bind(res);
  const origOn = res.on.bind(res);

  let decided = false;
  let stream: ReturnType<typeof createGzip> | ReturnType<typeof createBrotliCompress> | null = null;
  let ended = false;
  let pendingStatusCode: number | null = null;
  let pendingStatusMessage: string | undefined;

  const flushWriteHead = () => {
    if (pendingStatusCode !== null && !res.headersSent) {
      const code = pendingStatusCode;
      const msg = pendingStatusMessage;
      pendingStatusCode = null;
      pendingStatusMessage = undefined;
      if (msg !== undefined) origWriteHead(code, msg);
      else origWriteHead(code);
    }
  };

  const ensureDecision = (chunk?: unknown): boolean => {
    if (decided) return Boolean(stream);
    decided = true;

    // If res.end(chunk) is called in one shot with a tiny payload, skip compression overhead.
    if (ended && chunk !== undefined && chunk !== null) {
      const len = Buffer.isBuffer(chunk) ? chunk.length : Buffer.byteLength(String(chunk));
      if (len < MIN_COMPRESS_BYTES) {
        flushWriteHead();
        return false;
      }
    }

    if (!isCompressibleResponse(req, res)) {
      flushWriteHead();
      return false;
    }

    res.setHeader('Content-Encoding', encoding);
    const existingVary = String(res.getHeader('Vary') ?? '');
    if (!/\baccept-encoding\b/i.test(existingVary)) {
      res.setHeader('Vary', existingVary ? `${existingVary}, Accept-Encoding` : 'Accept-Encoding');
    }
    res.removeHeader('Content-Length');
    flushWriteHead();

    stream = encoding === 'br'
      ? createBrotliCompress({
          params: {
            [zlibConstants.BROTLI_PARAM_QUALITY]: 4,
          },
        })
      : createGzip({ level: 6 });

    stream.on('data', (compressedChunk: Buffer) => {
      origWrite(compressedChunk);
    });
    stream.on('drain', () => {
      res.emit('drain');
    });
    stream.on('end', () => {
      origEnd();
    });
    stream.on('error', () => {
      origEnd();
    });

    origOn('close', () => {
      stream?.destroy();
    });

    return true;
  };

  res.writeHead = function patchedWriteHead(
    statusCode: number,
    statusMessageOrHeaders?: string | OutgoingHttpHeaders | OutgoingHttpHeader[],
    headers?: OutgoingHttpHeaders | OutgoingHttpHeader[],
  ): Response {
    if (decided) {
      if (typeof statusMessageOrHeaders === 'string') {
        return headers !== undefined
          ? origWriteHead(statusCode, statusMessageOrHeaders, headers)
          : origWriteHead(statusCode, statusMessageOrHeaders);
      }
      return statusMessageOrHeaders !== undefined
        ? origWriteHead(statusCode, statusMessageOrHeaders)
        : origWriteHead(statusCode);
    }
    res.statusCode = statusCode;
    pendingStatusCode = statusCode;
    if (typeof statusMessageOrHeaders === 'string') {
      pendingStatusMessage = statusMessageOrHeaders;
      if (headers) applyHeadersObject(res, headers);
    } else if (statusMessageOrHeaders) {
      applyHeadersObject(res, statusMessageOrHeaders);
    }
    // For SSE or explicit empty status codes, flush immediately without buffering writeHead.
    const ct = String(res.getHeader('Content-Type') ?? '');
    if (statusCode === 204 || statusCode === 304 || /^text\/event-stream/i.test(ct)) {
      decided = true;
      flushWriteHead();
    }
    return res;
  } as Response['writeHead'];

  res.write = function patchedWrite(
    chunk: unknown,
    encodingOrCb?: BufferEncoding | ((error?: Error | null) => void),
    cb?: (error?: Error | null) => void,
  ): boolean {
    if (ensureDecision(chunk) && stream) {
      if (typeof encodingOrCb === 'function') {
        return stream.write(chunk as Buffer | string, encodingOrCb);
      }
      if (typeof encodingOrCb === 'string') {
        return stream.write(chunk as Buffer | string, encodingOrCb, cb);
      }
      return stream.write(chunk as Buffer | string);
    }
    if (typeof encodingOrCb === 'function') {
      return origWrite(chunk as Buffer | string, encodingOrCb);
    }
    if (typeof encodingOrCb === 'string') {
      return origWrite(chunk as Buffer | string, encodingOrCb, cb);
    }
    return origWrite(chunk as Buffer | string);
  } as Response['write'];

  res.end = function patchedEnd(
    chunkOrCb?: unknown,
    encodingOrCb?: BufferEncoding | (() => void),
    cb?: () => void,
  ): Response {
    ended = true;
    const hasChunk = chunkOrCb !== undefined && typeof chunkOrCb !== 'function';
    if (ensureDecision(hasChunk ? chunkOrCb : undefined) && stream) {
      if (typeof chunkOrCb === 'function') {
        stream.end(chunkOrCb);
      } else if (typeof encodingOrCb === 'function') {
        stream.end(chunkOrCb as Buffer | string, encodingOrCb);
      } else if (typeof encodingOrCb === 'string') {
        stream.end(chunkOrCb as Buffer | string, encodingOrCb, cb);
      } else if (hasChunk) {
        stream.end(chunkOrCb as Buffer | string);
      } else {
        stream.end();
      }
      return res;
    }

    if (typeof chunkOrCb === 'function') {
      return origEnd(chunkOrCb);
    }
    if (typeof encodingOrCb === 'function') {
      return origEnd(chunkOrCb as Buffer | string, encodingOrCb);
    }
    if (typeof encodingOrCb === 'string') {
      return origEnd(chunkOrCb as Buffer | string, encodingOrCb, cb);
    }
    if (hasChunk) {
      return origEnd(chunkOrCb as Buffer | string);
    }
    return origEnd();
  } as Response['end'];

  next();
}
