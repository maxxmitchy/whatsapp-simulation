import { createHash } from 'node:crypto';
import { parseRetryAfterMs, sleepWithAbort } from '../tts/ttsTypes';

export type GenerativeMediaModality = 'image' | 'video' | 'image-to-video';
export type GenerativeProviderId = 'gemini-image' | 'gemini-video' | 'openai-image' | 'runway-video';

export type GenerativeErrorCode =
  | 'GENERATIVE_PROVIDER_UNAVAILABLE'
  | 'GENERATIVE_RATE_LIMITED'
  | 'GENERATIVE_TIMEOUT'
  | 'GENERATIVE_CANCELLED'
  | 'GENERATIVE_INVALID_INPUT'
  | 'GENERATIVE_OUTPUT_INVALID'
  | 'GENERATIVE_UNSAFE_URI'
  | 'GENERATIVE_UPSTREAM_ERROR';

export class GenerativeProviderError extends Error {
  readonly code: GenerativeErrorCode;
  readonly provider: string;
  readonly retryable: boolean;
  readonly statusCode?: number;
  readonly retryAfterMs?: number;

  constructor(params: {
    code: GenerativeErrorCode;
    provider: string;
    message: string;
    retryable?: boolean;
    statusCode?: number;
    retryAfterMs?: number;
  }) {
    super(params.message);
    this.name = 'GenerativeProviderError';
    this.code = params.code;
    this.provider = params.provider;
    this.retryable = Boolean(params.retryable);
    this.statusCode = params.statusCode;
    this.retryAfterMs = params.retryAfterMs;
  }
}

export interface GenerativeReferenceImage {
  role: 'character' | 'style' | 'start-frame' | 'end-frame';
  mimeType: string;
  base64Data: string;
}

export interface GenerativeMediaRequest {
  modality: GenerativeMediaModality;
  prompt: string;
  negativePrompt?: string;
  aspectRatio?: '16:9' | '9:16' | '1:1' | '4:5' | '4:3' | '3:4';
  resolution?: '720p' | '1080p';
  durationSec?: number;
  qualityTier?: 'draft' | 'balanced' | 'high' | 'master';
  motionInstruction?: string;
  referenceImages?: GenerativeReferenceImage[];
  preferredProvider?: string;
  modelOverride?: string;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

export interface GenerativeMediaProvenance {
  provider: string;
  model: string;
  modality: GenerativeMediaModality;
  requestId?: string;
  generatedAt: string;
  sha256: string;
  byteLength: number;
  mimeType: string;
  latencyMs: number;
}

export interface GenerativeMediaResult {
  buffer: Buffer;
  mimeType: string;
  modality: GenerativeMediaModality;
  provenance: GenerativeMediaProvenance;
}

export interface GenerativeProviderCapabilities {
  provider: string;
  displayName: string;
  supportedModalities: GenerativeMediaModality[];
  models: string[];
  defaultModel: string;
  supportsReferenceImages: boolean;
  supportsStartEndFrames: boolean;
  maxDurationSec?: number;
  supportedResolutions: Array<'720p' | '1080p'>;
  estimatedLatencyMs: number;
  estimatedCostUsd: number;
  qualityScore: number; // 1..100
  envCredentialKey: string;
}

export interface GenerativeMediaAdapter {
  readonly id: string;
  readonly capabilities: GenerativeProviderCapabilities;
  isConfigured(): boolean;
  generate(request: GenerativeMediaRequest): Promise<GenerativeMediaResult>;
}

/**
 * Validates that a remote asset URL returned by an upstream provider belongs strictly to an
 * HTTPS allowlisted host (prevents SSRF against metadata IPs or internal networks).
 */
export function assertAllowedProviderUri(uri: string, allowedHosts: string[], provider: string): URL {
  let parsed: URL;
  try {
    parsed = new URL(uri);
  } catch {
    throw new GenerativeProviderError({
      code: 'GENERATIVE_UNSAFE_URI',
      provider,
      message: `Provider "${provider}" returned a malformed media URI.`,
    });
  }
  if (parsed.protocol !== 'https:') {
    throw new GenerativeProviderError({
      code: 'GENERATIVE_UNSAFE_URI',
      provider,
      message: `Provider "${provider}" returned non-HTTPS media URI protocol "${parsed.protocol}".`,
    });
  }
  const host = parsed.hostname.toLowerCase();
  const ok = allowedHosts.some(allowed => {
    const clean = allowed.toLowerCase();
    return host === clean || host.endsWith(`.${clean}`);
  });
  if (!ok) {
    throw new GenerativeProviderError({
      code: 'GENERATIVE_UNSAFE_URI',
      provider,
      message: `Provider "${provider}" returned URI on non-allowlisted host "${host}".`,
    });
  }
  return parsed;
}

/**
 * Verifies generated binary buffers against actual container magic bytes
 * (PNG, JPEG, WebP, MP4/MOV ftyp, WebM EBML) so corrupted/HTML error bodies are rejected.
 */
export function validateGeneratedMediaBuffer(
  buffer: Buffer,
  modality: GenerativeMediaModality,
  provider: string,
): { valid: boolean; detectedMimeType: string; sha256: string } {
  if (!buffer || buffer.length < 16) {
    throw new GenerativeProviderError({
      code: 'GENERATIVE_OUTPUT_INVALID',
      provider,
      message: `Provider "${provider}" returned an empty or truncated media payload (${buffer?.length ?? 0} bytes).`,
      retryable: true,
    });
  }

  let detectedMimeType = '';
  if (buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47) {
    detectedMimeType = 'image/png';
  } else if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    detectedMimeType = 'image/jpeg';
  } else if (
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    detectedMimeType = 'image/webp';
  } else if (buffer.subarray(4, 8).toString('ascii') === 'ftyp') {
    detectedMimeType = 'video/mp4';
  } else if (buffer[0] === 0x1a && buffer[1] === 0x45 && buffer[2] === 0xdf && buffer[3] === 0xa3) {
    detectedMimeType = 'video/webm';
  }

  const expectsImage = modality === 'image';
  if (expectsImage && !detectedMimeType.startsWith('image/')) {
    throw new GenerativeProviderError({
      code: 'GENERATIVE_OUTPUT_INVALID',
      provider,
      message: `Expected valid image binary from "${provider}", got unrecognized container header.`,
      retryable: true,
    });
  }
  if (!expectsImage && !detectedMimeType.startsWith('video/')) {
    throw new GenerativeProviderError({
      code: 'GENERATIVE_OUTPUT_INVALID',
      provider,
      message: `Expected valid video binary (MP4/WebM) from "${provider}", got unrecognized container header.`,
      retryable: true,
    });
  }

  const sha256 = createHash('sha256').update(buffer).digest('hex');
  return { valid: true, detectedMimeType, sha256 };
}

export async function withGenerativeRetry<T>(
  provider: string,
  operation: (attempt: number, signal: AbortSignal) => Promise<T>,
  options: { timeoutMs?: number; maxRetries?: number; signal?: AbortSignal; baseDelayMs?: number } = {},
): Promise<T> {
  const maxRetries = Math.max(0, Math.min(4, options.maxRetries ?? 2));
  const timeoutMs = Math.max(1000, Math.min(300_000, options.timeoutMs ?? 60_000));
  const baseDelayMs = Math.max(10, options.baseDelayMs ?? 300);

  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
    if (options.signal?.aborted) {
      throw new GenerativeProviderError({
        code: 'GENERATIVE_CANCELLED',
        provider,
        message: `Generative request to "${provider}" was cancelled.`,
      });
    }

    const attemptController = new AbortController();
    const onParentAbort = () => attemptController.abort();
    options.signal?.addEventListener('abort', onParentAbort, { once: true });
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      attemptController.abort();
    }, timeoutMs);

    try {
      return await operation(attempt, attemptController.signal);
    } catch (err) {
      if (options.signal?.aborted) {
        throw new GenerativeProviderError({
          code: 'GENERATIVE_CANCELLED',
          provider,
          message: `Generative request to "${provider}" was cancelled.`,
        });
      }
      if (timedOut) {
        lastError = new GenerativeProviderError({
          code: 'GENERATIVE_TIMEOUT',
          provider,
          message: `Generative request to "${provider}" timed out after ${timeoutMs}ms.`,
          retryable: true,
        });
      } else if (err instanceof GenerativeProviderError) {
        lastError = err;
      } else {
        lastError = new GenerativeProviderError({
          code: 'GENERATIVE_UPSTREAM_ERROR',
          provider,
          message: err instanceof Error ? err.message : `Unknown error from "${provider}".`,
          retryable: true,
        });
      }

      const typed = lastError as GenerativeProviderError;
      if (!typed.retryable || attempt >= maxRetries) {
        throw typed;
      }

      const backoffMs = typed.retryAfterMs ?? Math.min(10_000, baseDelayMs * Math.pow(2, attempt));
      try {
        await sleepWithAbort(backoffMs, options.signal);
      } catch {
        throw new GenerativeProviderError({
          code: 'GENERATIVE_CANCELLED',
          provider,
          message: `Generative retry to "${provider}" was cancelled.`,
        });
      }
    } finally {
      clearTimeout(timer);
      options.signal?.removeEventListener('abort', onParentAbort);
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new GenerativeProviderError({ code: 'GENERATIVE_UPSTREAM_ERROR', provider, message: 'Generative request failed.' });
}

export { parseRetryAfterMs };
