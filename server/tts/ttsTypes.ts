export type TtsProviderId = 'gemini' | 'openai' | 'google-cloud' | 'elevenlabs';

export type TtsErrorCode =
  | 'TTS_PROVIDER_UNAVAILABLE'
  | 'TTS_RATE_LIMITED'
  | 'TTS_TIMEOUT'
  | 'TTS_CANCELLED'
  | 'TTS_INVALID_INPUT'
  | 'TTS_UPSTREAM_ERROR';

export class TtsProviderError extends Error {
  readonly code: TtsErrorCode;
  readonly provider: TtsProviderId;
  readonly retryable: boolean;
  readonly statusCode?: number;
  readonly retryAfterMs?: number;

  constructor(params: {
    code: TtsErrorCode;
    provider: TtsProviderId;
    message: string;
    retryable?: boolean;
    statusCode?: number;
    retryAfterMs?: number;
  }) {
    super(params.message);
    this.name = 'TtsProviderError';
    this.code = params.code;
    this.provider = params.provider;
    this.retryable = Boolean(params.retryable);
    this.statusCode = params.statusCode;
    this.retryAfterMs = params.retryAfterMs;
  }
}

export interface TtsWordTiming {
  word: string;
  startMs: number;
  endMs: number;
}

export type LipSyncViseme = 'rest' | 'AA' | 'EE' | 'OO' | 'MBP' | 'FV' | 'LTH' | 'SZ';

export interface TtsVisemeCue {
  timeMs: number;
  durationMs: number;
  viseme: LipSyncViseme;
  intensity: number;
}

export interface TtsSynthesizeRequest {
  text: string;
  provider?: TtsProviderId;
  model?: string;
  voice?: string;
  languageCode?: string;
  speakingRate?: number; // 0.5 .. 2.0 (provider-clamped)
  stylePrompt?: string;
  outputFormat?: 'wav' | 'mp3';
  speakerId?: string;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

export interface TtsRawSynthesisResult {
  provider: TtsProviderId;
  model: string;
  voice: string;
  languageCode: string;
  audioBuffer: Buffer;
  mimeType: string;
  sampleRateHz?: number;
  channels?: number;
  durationMs?: number;
  requestId?: string;
}

export interface TtsNormalizedOutput extends TtsRawSynthesisResult {
  normalizedBuffer: Buffer;
  normalizedMimeType: 'audio/wav';
  sampleRateHz: number;
  channels: number;
  durationMs: number;
  wordTimings: TtsWordTiming[];
  visemeCues: TtsVisemeCue[];
  normalizedViaFfmpeg: boolean;
}

export interface TtsProviderCapabilities {
  provider: TtsProviderId;
  displayName: string;
  models: string[];
  defaultModel: string;
  defaultVoice: string;
  supportsSpeakingRate: boolean;
  supportsLanguageSelection: boolean;
  supportsStyleDirection: boolean;
  supportedOutputFormats: Array<'wav' | 'mp3'>;
  envCredentialKey: string;
}

export interface TtsAdapter {
  readonly id: TtsProviderId;
  readonly capabilities: TtsProviderCapabilities;
  isConfigured(): boolean;
  synthesize(request: TtsSynthesizeRequest): Promise<TtsRawSynthesisResult>;
}

export interface TtsDialogueTurn {
  id: string;
  speakerId: string;
  text: string;
  voice?: string;
  provider?: TtsProviderId;
  languageCode?: string;
  speakingRate?: number;
  stylePrompt?: string;
  pauseAfterMs?: number;
}

export function clampSpeakingRate(rate: number | undefined, min = 0.25, max = 4.0): number {
  if (typeof rate !== 'number' || !Number.isFinite(rate)) return 1.0;
  return Math.max(min, Math.min(max, rate));
}

export function validateTtsText(provider: TtsProviderId, text: string): string {
  const cleaned = text.trim();
  if (!cleaned) {
    throw new TtsProviderError({
      code: 'TTS_INVALID_INPUT',
      provider,
      message: 'TTS input text must be non-empty.',
    });
  }
  if (cleaned.length > 5000) {
    throw new TtsProviderError({
      code: 'TTS_INVALID_INPUT',
      provider,
      message: `TTS input text exceeds maximum length (5000 chars, received ${cleaned.length}).`,
    });
  }
  return cleaned;
}

export function parseRetryAfterMs(headerValue: string | null | undefined): number | undefined {
  if (!headerValue) return undefined;
  const seconds = Number(headerValue);
  if (Number.isFinite(seconds) && seconds >= 0) {
    return Math.min(30_000, Math.round(seconds * 1000));
  }
  const dateMs = Date.parse(headerValue);
  if (Number.isFinite(dateMs)) {
    return Math.max(0, Math.min(30_000, dateMs - Date.now()));
  }
  return undefined;
}

export async function sleepWithAbort(ms: number, signal?: AbortSignal): Promise<void> {
  if (ms <= 0) return;
  if (signal?.aborted) {
    throw new Error('ABORTED');
  }
  await new Promise<void>((resolve, reject) => {
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      reject(new Error('ABORTED'));
    };
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

export async function withTtsRetry<T>(
  provider: TtsProviderId,
  operation: (attempt: number, attemptSignal: AbortSignal) => Promise<T>,
  options: { timeoutMs?: number; maxRetries?: number; signal?: AbortSignal; baseDelayMs?: number } = {},
): Promise<T> {
  const maxRetries = Math.max(0, Math.min(4, options.maxRetries ?? 2));
  const timeoutMs = Math.max(1000, Math.min(120_000, options.timeoutMs ?? 25_000));
  const baseDelayMs = Math.max(10, options.baseDelayMs ?? 300);

  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
    if (options.signal?.aborted) {
      throw new TtsProviderError({
        code: 'TTS_CANCELLED',
        provider,
        message: `TTS request to ${provider} was cancelled.`,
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
        throw new TtsProviderError({
          code: 'TTS_CANCELLED',
          provider,
          message: `TTS request to ${provider} was cancelled.`,
        });
      }
      if (timedOut) {
        lastError = new TtsProviderError({
          code: 'TTS_TIMEOUT',
          provider,
          message: `TTS request to ${provider} timed out after ${timeoutMs}ms.`,
          retryable: true,
        });
      } else if (err instanceof TtsProviderError) {
        lastError = err;
      } else {
        lastError = new TtsProviderError({
          code: 'TTS_UPSTREAM_ERROR',
          provider,
          message: err instanceof Error ? err.message : `Unknown ${provider} TTS error.`,
          retryable: true,
        });
      }

      const typed = lastError as TtsProviderError;
      if (!typed.retryable || attempt >= maxRetries) {
        throw typed;
      }

      const backoffMs = typed.retryAfterMs ?? Math.min(8000, baseDelayMs * Math.pow(2, attempt));
      try {
        await sleepWithAbort(backoffMs, options.signal);
      } catch {
        throw new TtsProviderError({
          code: 'TTS_CANCELLED',
          provider,
          message: `TTS retry for ${provider} was cancelled.`,
        });
      }
    } finally {
      clearTimeout(timer);
      options.signal?.removeEventListener('abort', onParentAbort);
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new TtsProviderError({ code: 'TTS_UPSTREAM_ERROR', provider, message: 'TTS failed after retries.' });
}

function classifyPhonemeViseme(word: string): LipSyncViseme {
  const lower = word.toLowerCase().replace(/[^a-z]/g, '');
  if (!lower) return 'rest';
  const ch = lower[0];
  if ('mbp'.includes(ch)) return 'MBP';
  if ('fv'.includes(ch)) return 'FV';
  if ('szcx'.includes(ch)) return 'SZ';
  if ('ltnrd'.includes(ch)) return 'LTH';
  if (/[ou]/.test(lower)) return 'OO';
  if (/[ei]/.test(lower)) return 'EE';
  return 'AA';
}

/**
 * Generates deterministic word timings and viseme lip-sync cues aligned to actual audio duration.
 */
export function alignWordTimingsAndVisemes(
  text: string,
  totalDurationMs: number,
  offsetMs = 0,
): { wordTimings: TtsWordTiming[]; visemeCues: TtsVisemeCue[] } {
  const words = text.trim().split(/\s+/).filter(Boolean);
  const safeDuration = Math.max(100, Math.round(totalDurationMs));
  if (words.length === 0) {
    return {
      wordTimings: [],
      visemeCues: [{ timeMs: offsetMs, durationMs: safeDuration, viseme: 'rest', intensity: 0 }],
    };
  }

  const weights = words.map(w => Math.max(2, w.replace(/[^a-zA-Z0-9]/g, '').length) + (/[.,!?;:]$/.test(w) ? 2 : 0));
  const totalWeight = weights.reduce((acc, v) => acc + v, 0);

  const wordTimings: TtsWordTiming[] = [];
  const visemeCues: TtsVisemeCue[] = [];
  let cursor = offsetMs;

  for (let i = 0; i < words.length; i += 1) {
    const share = i === words.length - 1
      ? Math.max(40, offsetMs + safeDuration - cursor)
      : Math.max(40, Math.round((weights[i] / totalWeight) * safeDuration));
    const startMs = cursor;
    const endMs = Math.min(offsetMs + safeDuration, startMs + share);
    wordTimings.push({ word: words[i], startMs, endMs });
    visemeCues.push({
      timeMs: startMs,
      durationMs: Math.max(30, endMs - startMs),
      viseme: classifyPhonemeViseme(words[i]),
      intensity: 0.78,
    });
    cursor = endMs;
  }

  return { wordTimings, visemeCues };
}
