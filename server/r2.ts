import {
  AbortMultipartUploadCommand,
  CompleteMultipartUploadCommand,
  CreateMultipartUploadCommand,
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
  UploadPartCommand,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { createReadStream, createWriteStream } from 'node:fs';
import { rm, stat } from 'node:fs/promises';
import { Readable, Transform } from 'node:stream';
import { pipeline } from 'node:stream/promises';

function config() {
  const accountId = process.env.R2_ACCOUNT_ID?.trim();
  const bucket = process.env.R2_BUCKET_NAME?.trim();
  const accessKey = process.env.R2_ACCESS_KEY_ID?.trim();
  const secretKey = process.env.R2_SECRET_ACCESS_KEY?.trim();
  const endpoint = process.env.R2_S3_ENDPOINT?.trim() ||
    (accountId ? `https://${accountId}.r2.cloudflarestorage.com` : '');

  if (!bucket || !accessKey || !secretKey || !endpoint) {
    throw new Error('R2_NOT_CONFIGURED');
  }

  return {
    bucket,
    endpoint: endpoint.endsWith('/') ? endpoint.slice(0, -1) : endpoint,
    accessKey,
    secretKey,
  };
}

function createClient(settings: ReturnType<typeof config>) {
  return new S3Client({
    region: 'auto',
    endpoint: settings.endpoint,
    forcePathStyle: true,
    credentials: {
      accessKeyId: settings.accessKey,
      secretAccessKey: settings.secretKey,
    },
  });
}

export async function createR2PresignedUrl(
  method: 'GET' | 'PUT',
  key: string,
  expiresSeconds = 600,
  options?: { downloadFilename?: string },
): Promise<string> {
  const settings = config();
  const client = createClient(settings);

  try {
    const safeDownloadName = options?.downloadFilename
      ? options.downloadFilename.replace(/[^a-zA-Z0-9._-]+/g, '-').slice(0, 80)
      : null;

    const command = method === 'PUT'
      ? new PutObjectCommand({ Bucket: settings.bucket, Key: key })
      : new GetObjectCommand({
          Bucket: settings.bucket,
          Key: key,
          ...(safeDownloadName
            ? { ResponseContentDisposition: `attachment; filename="${safeDownloadName}"` }
            : {}),
        });

    return await getSignedUrl(client, command, {
      expiresIn: expiresSeconds,
    });
  } finally {
    client.destroy();
  }
}

export async function uploadR2Object(key: string, body: Uint8Array, contentType: string): Promise<void> {
  const settings = config();
  const client = createClient(settings);

  try {
    await client.send(new PutObjectCommand({
      Bucket: settings.bucket,
      Key: key,
      Body: body,
      ContentType: contentType,
      CacheControl: 'private, max-age=3600',
    }));
  } finally {
    client.destroy();
  }
}

/**
 * Streams a file from disk directly to Cloudflare R2 without buffering the entire file in RAM.
 */
export async function uploadR2File(
  key: string,
  filePath: string,
  contentType: string,
): Promise<void> {
  const settings = config();
  const client = createClient(settings);
  const fileStat = await stat(filePath);

  try {
    await client.send(new PutObjectCommand({
      Bucket: settings.bucket,
      Key: key,
      Body: createReadStream(filePath),
      ContentLength: fileStat.size,
      ContentType: contentType,
      CacheControl: 'private, max-age=3600',
    }));
  } finally {
    client.destroy();
  }
}

/**
 * Initiates a durable S3-compatible multipart upload on Cloudflare R2 so chunked
 * resumable uploads can land on any Cloud Run instance and survive restarts.
 */
export async function createR2MultipartUpload(key: string, contentType: string): Promise<string> {
  const settings = config();
  const client = createClient(settings);
  try {
    const result = await client.send(new CreateMultipartUploadCommand({
      Bucket: settings.bucket,
      Key: key,
      ContentType: contentType,
      CacheControl: 'private, no-store',
    }));
    if (!result.UploadId) throw new Error('R2_MULTIPART_INIT_FAILED');
    return result.UploadId;
  } finally {
    client.destroy();
  }
}

export async function uploadR2MultipartPart(
  key: string,
  uploadId: string,
  partNumber: number,
  body: Uint8Array,
): Promise<{ partNumber: number; eTag: string }> {
  const settings = config();
  const client = createClient(settings);
  try {
    const result = await client.send(new UploadPartCommand({
      Bucket: settings.bucket,
      Key: key,
      UploadId: uploadId,
      PartNumber: partNumber,
      Body: body,
      ContentLength: body.byteLength,
    }));
    if (!result.ETag) throw new Error('R2_MULTIPART_PART_FAILED');
    return { partNumber, eTag: result.ETag };
  } finally {
    client.destroy();
  }
}

export async function completeR2MultipartUpload(
  key: string,
  uploadId: string,
  parts: Array<{ partNumber: number; eTag: string }>,
): Promise<void> {
  const settings = config();
  const client = createClient(settings);
  try {
    await client.send(new CompleteMultipartUploadCommand({
      Bucket: settings.bucket,
      Key: key,
      UploadId: uploadId,
      MultipartUpload: {
        Parts: [...parts]
          .sort((a, b) => a.partNumber - b.partNumber)
          .map(p => ({ PartNumber: p.partNumber, ETag: p.eTag })),
      },
    }));
  } finally {
    client.destroy();
  }
}

export async function abortR2MultipartUpload(key: string, uploadId: string): Promise<void> {
  const settings = config();
  const client = createClient(settings);
  try {
    await client.send(new AbortMultipartUploadCommand({
      Bucket: settings.bucket,
      Key: key,
      UploadId: uploadId,
    }));
  } catch {
    // Abort is best-effort cleanup (upload may already be expired or aborted)
  } finally {
    client.destroy();
  }
}

/**
 * Reads a bounded byte range from an R2 object (e.g. magic-header validation without downloading the full object).
 */
export async function readR2ByteRange(key: string, start: number, end: number): Promise<Buffer> {
  const settings = config();
  const client = createClient(settings);
  const maxLength = Math.max(0, end - start + 1);
  try {
    const result = await client.send(new GetObjectCommand({
      Bucket: settings.bucket,
      Key: key,
      Range: `bytes=${Math.max(0, start)}-${Math.max(start, end)}`,
    }));
    if (!result.Body) return Buffer.alloc(0);
    const readable = result.Body instanceof Readable
      ? result.Body
      : Readable.from(result.Body as unknown as AsyncIterable<Uint8Array>);
    const chunks: Buffer[] = [];
    let total = 0;
    for await (const chunk of readable) {
      const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
      total += buf.length;
      if (total > maxLength + 64) {
        chunks.push(buf.subarray(0, Math.max(0, maxLength - (total - buf.length))));
        break;
      }
      chunks.push(buf);
    }
    return Buffer.concat(chunks).subarray(0, maxLength);
  } finally {
    client.destroy();
  }
}

/**
 * Streams an R2 object directly to a local file on disk with a strict live streaming byte ceiling.
 * Enforces maxBytes even when ContentLength is omitted or misrepresented by an upstream response.
 */
export async function downloadR2ObjectToFile(
  key: string,
  destPath: string,
  maxBytes = 50 * 1024 * 1024,
): Promise<boolean> {
  const settings = config();
  const client = createClient(settings);

  try {
    const result = await client.send(new GetObjectCommand({
      Bucket: settings.bucket,
      Key: key,
    }));
    if (!result.Body) return false;
    if (result.ContentLength && result.ContentLength > maxBytes) {
      return false;
    }
    const readable = result.Body instanceof Readable
      ? result.Body
      : Readable.from(result.Body as unknown as AsyncIterable<Uint8Array>);

    let streamedBytes = 0;
    const byteLimiter = new Transform({
      transform(chunk, _encoding, callback) {
        const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
        streamedBytes += buf.length;
        if (streamedBytes > maxBytes) {
          callback(new Error('R2_OBJECT_EXCEEDS_MAX_BYTES'));
          return;
        }
        callback(null, buf);
      },
    });

    await pipeline(readable, byteLimiter, createWriteStream(destPath));
    return true;
  } catch {
    await rm(destPath, { force: true }).catch(() => undefined);
    return false;
  } finally {
    client.destroy();
  }
}

export async function readR2Object(key: string, maxBytes = 100 * 1024 * 1024): Promise<{ body: Buffer; contentType: string }> {
  const settings = config();
  const client = createClient(settings);
  try {
    const result = await client.send(new GetObjectCommand({ Bucket: settings.bucket, Key: key }));
    if (!result.Body) throw new Error('R2_OBJECT_EMPTY');
    if (typeof result.ContentLength === 'number' && result.ContentLength > maxBytes) throw new Error('R2_OBJECT_TOO_LARGE');
    const bytes = await result.Body.transformToByteArray();
    if (bytes.byteLength > maxBytes) throw new Error('R2_OBJECT_TOO_LARGE');
    return { body: Buffer.from(bytes), contentType: result.ContentType ?? 'application/octet-stream' };
  } finally {
    client.destroy();
  }
}

export async function inspectR2Object(key: string): Promise<Response> {
  const settings = config();
  const client = createClient(settings);

  try {
    const result = await client.send(new HeadObjectCommand({
      Bucket: settings.bucket,
      Key: key,
    }));

    const headers = new Headers();

    if (result.ContentLength !== undefined) {
      headers.set('content-length', String(result.ContentLength));
    }

    if (result.ContentType) {
      headers.set('content-type', result.ContentType);
    }

    if (result.ETag) {
      headers.set('etag', result.ETag);
    }

    return new Response(null, { status: 200, headers });
  } catch (error) {
    const failure = error as {
      name?: string;
      $metadata?: { httpStatusCode?: number };
    };

    if (
      failure.name === 'NotFound' ||
      failure.name === 'NoSuchKey' ||
      failure.$metadata?.httpStatusCode === 404
    ) {
      return new Response(null, { status: 404 });
    }

    throw error;
  } finally {
    client.destroy();
  }
}

export async function deleteR2Object(key: string): Promise<Response> {
  const settings = config();
  const client = createClient(settings);

  try {
    await client.send(new DeleteObjectCommand({
      Bucket: settings.bucket,
      Key: key,
    }));

    // S3-compatible DELETE is idempotent: absent objects also return success.
    return new Response(null, { status: 204 });
  } finally {
    client.destroy();
  }
}
