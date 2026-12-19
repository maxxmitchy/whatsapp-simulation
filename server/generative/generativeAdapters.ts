import { GoogleGenAI } from '@google/genai';
import { sleepWithAbort } from '../tts/ttsTypes';
import {
  assertAllowedProviderUri,
  GenerativeProviderError,
  parseRetryAfterMs,
  validateGeneratedMediaBuffer,
  withGenerativeRetry,
  type GenerativeMediaAdapter,
  type GenerativeMediaRequest,
  type GenerativeMediaResult,
  type GenerativeProviderCapabilities,
} from './generativeTypes';

type FetchLike = typeof fetch;

let cachedImageClient: { key: string; client: GoogleGenAI } | null = null;
let cachedMediaBetaClient: { key: string; client: GoogleGenAI } | null = null;

function getSharedGeminiImageClient(apiKey: string): GoogleGenAI {
  if (cachedImageClient && cachedImageClient.key === apiKey) return cachedImageClient.client;
  const client = new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
  cachedImageClient = { key: apiKey, client };
  return client;
}

function getSharedGeminiMediaBetaClient(apiKey: string): GoogleGenAI {
  if (cachedMediaBetaClient && cachedMediaBetaClient.key === apiKey) return cachedMediaBetaClient.client;
  const client = new GoogleGenAI({
    apiKey,
    apiVersion: 'v1beta',
    httpOptions: {
      timeout: 300_000,
      headers: { 'User-Agent': 'aistudio-build' },
    },
  });
  cachedMediaBetaClient = { key: apiKey, client };
  return client;
}

export interface GeminiInteractionClientLike {
  interactions: {
    create(params: Record<string, unknown>): Promise<{
      id?: string;
      outputs?: Array<{
        type?: string;
        data?: string;
        uri?: string;
        mime_type?: string;
      }>;
    }>;
  };
}

function makeKeyGetter(opt: string | (() => string | undefined) | undefined, envKey: string): () => string | undefined {
  if (typeof opt === 'function') return opt;
  if (opt !== undefined) return () => opt.trim() || undefined;
  return () => process.env[envKey]?.trim() || undefined;
}

export class GeminiGenerativeImageAdapter implements GenerativeMediaAdapter {
  readonly id = 'gemini-image';
  readonly capabilities: GenerativeProviderCapabilities = {
    provider: 'gemini-image',
    displayName: 'Google Gemini Image Generation',
    supportedModalities: ['image'],
    models: ['gemini-3.1-flash-lite-image', 'gemini-nano-banana-3'],
    defaultModel: 'gemini-3.1-flash-lite-image',
    supportsReferenceImages: true,
    supportsStartEndFrames: false,
    supportedResolutions: ['720p', '1080p'],
    estimatedLatencyMs: 6500,
    estimatedCostUsd: 0.03,
    qualityScore: 90,
    envCredentialKey: 'GEMINI_API_KEY',
  };

  private readonly getApiKey: () => string | undefined;
  private readonly clientFactory?: (apiKey: string) => GeminiInteractionClientLike;

  constructor(options: {
    apiKey?: string | (() => string | undefined);
    clientFactory?: (apiKey: string) => GeminiInteractionClientLike;
  } = {}) {
    this.getApiKey = makeKeyGetter(options.apiKey, 'GEMINI_API_KEY');
    this.clientFactory = options.clientFactory;
  }

  isConfigured(): boolean {
    return Boolean(this.getApiKey());
  }

  async generate(request: GenerativeMediaRequest): Promise<GenerativeMediaResult> {
    const apiKey = this.getApiKey();
    if (!apiKey) {
      throw new GenerativeProviderError({
        code: 'GENERATIVE_PROVIDER_UNAVAILABLE',
        provider: this.id,
        message: 'Gemini image adapter is unavailable because GEMINI_API_KEY is not configured.',
      });
    }
    if (!request.prompt.trim()) {
      throw new GenerativeProviderError({
        code: 'GENERATIVE_INVALID_INPUT',
        provider: this.id,
        message: 'Image prompt must be non-empty.',
      });
    }

    const model =
      request.modelOverride ??
      (request.qualityTier === 'high' || request.qualityTier === 'master'
        ? 'gemini-nano-banana-3'
        : this.capabilities.defaultModel);

    const startedAt = Date.now();
    return await withGenerativeRetry(
      this.id,
      async () => {
        const client = this.clientFactory
          ? this.clientFactory(apiKey)
          : (getSharedGeminiImageClient(apiKey) as unknown as GeminiInteractionClientLike);

        const inputBlocks: Array<Record<string, unknown>> = [
          {
            type: 'text',
            text: request.negativePrompt
              ? `${request.prompt.trim()} (Avoid: ${request.negativePrompt.trim()})`
              : request.prompt.trim(),
          },
        ];

        for (const ref of request.referenceImages ?? []) {
          inputBlocks.push({
            type: 'image',
            data: ref.base64Data,
            mime_type: ref.mimeType,
          });
        }

        const interaction = await client.interactions.create({
          model,
          input: inputBlocks,
          response_format: {
            type: 'image',
            aspect_ratio: request.aspectRatio ?? '16:9',
          },
          store: false,
        });

        const imgOut = interaction.outputs?.find(o => o.type === 'image' && o.data);
        if (!imgOut?.data) {
          throw new GenerativeProviderError({
            code: 'GENERATIVE_OUTPUT_INVALID',
            provider: this.id,
            message: 'Gemini image generation returned no image output block.',
            retryable: true,
          });
        }

        const buffer = Buffer.from(imgOut.data, 'base64');
        const validated = validateGeneratedMediaBuffer(buffer, 'image', this.id);
        return {
          buffer,
          mimeType: validated.detectedMimeType,
          modality: 'image',
          provenance: {
            provider: this.id,
            model,
            modality: 'image',
            requestId: interaction.id,
            generatedAt: new Date().toISOString(),
            sha256: validated.sha256,
            byteLength: buffer.length,
            mimeType: validated.detectedMimeType,
            latencyMs: Date.now() - startedAt,
          },
        };
      },
      { timeoutMs: request.timeoutMs ?? 60_000, maxRetries: request.maxRetries, signal: request.signal },
    );
  }
}

export class GeminiGenerativeVideoAdapter implements GenerativeMediaAdapter {
  readonly id = 'gemini-video';
  readonly capabilities: GenerativeProviderCapabilities = {
    provider: 'gemini-video',
    displayName: 'Google Gemini Omni Video Generation',
    supportedModalities: ['video', 'image-to-video'],
    models: ['gemini-omni-1.2-flash'],
    defaultModel: 'gemini-omni-1.2-flash',
    supportsReferenceImages: true,
    supportsStartEndFrames: true,
    maxDurationSec: 8,
    supportedResolutions: ['720p', '1080p'],
    estimatedLatencyMs: 65_000,
    estimatedCostUsd: 0.35,
    qualityScore: 92,
    envCredentialKey: 'GEMINI_API_KEY',
  };

  private readonly getApiKey: () => string | undefined;
  private readonly clientFactory?: (apiKey: string) => GeminiInteractionClientLike;
  private readonly fetchImpl: FetchLike;

  constructor(options: {
    apiKey?: string | (() => string | undefined);
    clientFactory?: (apiKey: string) => GeminiInteractionClientLike;
    fetchImpl?: FetchLike;
  } = {}) {
    this.getApiKey = makeKeyGetter(options.apiKey, 'GEMINI_API_KEY');
    this.clientFactory = options.clientFactory;
    this.fetchImpl = options.fetchImpl ?? fetch;
  }

  isConfigured(): boolean {
    return Boolean(this.getApiKey());
  }

  async generate(request: GenerativeMediaRequest): Promise<GenerativeMediaResult> {
    const apiKey = this.getApiKey();
    if (!apiKey) {
      throw new GenerativeProviderError({
        code: 'GENERATIVE_PROVIDER_UNAVAILABLE',
        provider: this.id,
        message: 'Gemini video adapter is unavailable because GEMINI_API_KEY is not configured.',
      });
    }
    const model = request.modelOverride ?? this.capabilities.defaultModel;
    const duration = request.durationSec && request.durationSec <= 4 ? 4 : request.durationSec && request.durationSec <= 6 ? 6 : 8;
    const resolution = request.resolution ?? '720p';
    const aspectRatio = request.aspectRatio === '9:16' ? '9:16' : '16:9';
    const startedAt = Date.now();

    return await withGenerativeRetry(
      this.id,
      async (_attempt, signal) => {
        const client = this.clientFactory
          ? this.clientFactory(apiKey)
          : (getSharedGeminiMediaBetaClient(apiKey) as unknown as GeminiInteractionClientLike);

        const promptText = request.motionInstruction
          ? `${request.prompt.trim()}. Motion: ${request.motionInstruction.trim()}`
          : request.prompt.trim();

        const inputBlocks: Array<Record<string, unknown>> = [{ type: 'text', text: promptText }];
        for (const ref of request.referenceImages ?? []) {
          inputBlocks.push({
            type: 'image',
            data: ref.base64Data,
            mime_type: ref.mimeType,
          });
        }

        const interaction = await client.interactions.create({
          model,
          input: inputBlocks,
          response_format: {
            type: 'video',
            aspect_ratio: aspectRatio,
            duration,
            resolution,
          },
          store: false,
        });

        const videoOut = interaction.outputs?.find(o => o.type === 'video' && (o.data || o.uri));
        if (!videoOut) {
          throw new GenerativeProviderError({
            code: 'GENERATIVE_OUTPUT_INVALID',
            provider: this.id,
            message: 'Gemini video generation returned no video output block.',
            retryable: true,
          });
        }

        let buffer: Buffer;
        if (videoOut.data) {
          buffer = Buffer.from(videoOut.data, 'base64');
        } else {
          const safeUrl = assertAllowedProviderUri(
            videoOut.uri!,
            ['generativelanguage.googleapis.com'],
            this.id,
          );
          const dl = await this.fetchImpl(safeUrl.toString(), {
            headers: { 'x-goog-api-key': apiKey },
            signal,
          });
          if (!dl.ok) {
            throw new GenerativeProviderError({
              code: 'GENERATIVE_UPSTREAM_ERROR',
              provider: this.id,
              message: `Gemini video download failed (${dl.status}).`,
              statusCode: dl.status,
              retryable: dl.status >= 500 || dl.status === 429,
            });
          }
          buffer = Buffer.from(await dl.arrayBuffer());
        }

        const validated = validateGeneratedMediaBuffer(buffer, request.modality, this.id);
        return {
          buffer,
          mimeType: validated.detectedMimeType,
          modality: request.modality,
          provenance: {
            provider: this.id,
            model,
            modality: request.modality,
            requestId: interaction.id,
            generatedAt: new Date().toISOString(),
            sha256: validated.sha256,
            byteLength: buffer.length,
            mimeType: validated.detectedMimeType,
            latencyMs: Date.now() - startedAt,
          },
        };
      },
      { timeoutMs: request.timeoutMs ?? 290_000, maxRetries: request.maxRetries ?? 1, signal: request.signal },
    );
  }
}

export class OpenAiImageAdapter implements GenerativeMediaAdapter {
  readonly id = 'openai-image';
  readonly capabilities: GenerativeProviderCapabilities = {
    provider: 'openai-image',
    displayName: 'OpenAI Image Generation',
    supportedModalities: ['image'],
    models: ['gpt-image-1'],
    defaultModel: 'gpt-image-1',
    supportsReferenceImages: false,
    supportsStartEndFrames: false,
    supportedResolutions: ['720p', '1080p'],
    estimatedLatencyMs: 9000,
    estimatedCostUsd: 0.04,
    qualityScore: 88,
    envCredentialKey: 'OPENAI_API_KEY',
  };

  private readonly getApiKey: () => string | undefined;
  private readonly baseUrl: string;
  private readonly fetchImpl: FetchLike;

  constructor(options: {
    apiKey?: string | (() => string | undefined);
    baseUrl?: string;
    fetchImpl?: FetchLike;
  } = {}) {
    this.getApiKey = makeKeyGetter(options.apiKey, 'OPENAI_API_KEY');
    this.baseUrl = (options.baseUrl ?? 'https://api.openai.com/v1').replace(/\/+$/, '');
    this.fetchImpl = options.fetchImpl ?? fetch;
  }

  isConfigured(): boolean {
    return Boolean(this.getApiKey());
  }

  async generate(request: GenerativeMediaRequest): Promise<GenerativeMediaResult> {
    const apiKey = this.getApiKey();
    if (!apiKey) {
      throw new GenerativeProviderError({
        code: 'GENERATIVE_PROVIDER_UNAVAILABLE',
        provider: this.id,
        message: 'OpenAI image adapter is unavailable because OPENAI_API_KEY is not configured.',
      });
    }
    const model = request.modelOverride ?? this.capabilities.defaultModel;
    const size =
      request.aspectRatio === '9:16'
        ? '1024x1536'
        : request.aspectRatio === '1:1'
          ? '1024x1024'
          : '1536x1024';
    const startedAt = Date.now();

    return await withGenerativeRetry(
      this.id,
      async (_attempt, signal) => {
        const res = await this.fetchImpl(`${this.baseUrl}/images/generations`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${apiKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            model,
            prompt: request.prompt.trim(),
            size,
            quality: request.qualityTier === 'high' || request.qualityTier === 'master' ? 'high' : 'medium',
          }),
          signal,
        });

        if (!res.ok) {
          const retryAfterMs = parseRetryAfterMs(res.headers.get('retry-after'));
          const detail = (await res.text().catch(() => '')).slice(0, 300);
          throw new GenerativeProviderError({
            code: res.status === 429 ? 'GENERATIVE_RATE_LIMITED' : 'GENERATIVE_UPSTREAM_ERROR',
            provider: this.id,
            message: `OpenAI image generation failed (${res.status}): ${detail || res.statusText}`,
            statusCode: res.status,
            retryable: res.status === 429 || res.status >= 500,
            retryAfterMs,
          });
        }

        const payload = (await res.json()) as { data?: Array<{ b64_json?: string }> };
        const b64 = payload.data?.[0]?.b64_json;
        if (!b64) {
          throw new GenerativeProviderError({
            code: 'GENERATIVE_OUTPUT_INVALID',
            provider: this.id,
            message: 'OpenAI image generation returned no b64_json image payload.',
            retryable: true,
          });
        }

        const buffer = Buffer.from(b64, 'base64');
        const validated = validateGeneratedMediaBuffer(buffer, 'image', this.id);
        return {
          buffer,
          mimeType: validated.detectedMimeType,
          modality: 'image',
          provenance: {
            provider: this.id,
            model,
            modality: 'image',
            requestId: res.headers.get('x-request-id') ?? undefined,
            generatedAt: new Date().toISOString(),
            sha256: validated.sha256,
            byteLength: buffer.length,
            mimeType: validated.detectedMimeType,
            latencyMs: Date.now() - startedAt,
          },
        };
      },
      { timeoutMs: request.timeoutMs ?? 60_000, maxRetries: request.maxRetries, signal: request.signal },
    );
  }
}

export class RunwayVideoAdapter implements GenerativeMediaAdapter {
  readonly id = 'runway-video';
  readonly capabilities: GenerativeProviderCapabilities = {
    provider: 'runway-video',
    displayName: 'Runway Gen-4 Image-to-Video',
    supportedModalities: ['image-to-video', 'video'],
    models: ['gen4_turbo'],
    defaultModel: 'gen4_turbo',
    supportsReferenceImages: true,
    supportsStartEndFrames: true,
    maxDurationSec: 10,
    supportedResolutions: ['720p', '1080p'],
    estimatedLatencyMs: 55_000,
    estimatedCostUsd: 0.45,
    qualityScore: 94,
    envCredentialKey: 'RUNWAY_API_KEY',
  };

  private readonly getApiKey: () => string | undefined;
  private readonly baseUrl: string;
  private readonly fetchImpl: FetchLike;
  private readonly pollIntervalMs: number;

  constructor(options: {
    apiKey?: string | (() => string | undefined);
    baseUrl?: string;
    fetchImpl?: FetchLike;
    pollIntervalMs?: number;
  } = {}) {
    this.getApiKey = makeKeyGetter(options.apiKey, 'RUNWAY_API_KEY');
    this.baseUrl = (options.baseUrl ?? 'https://api.dev.runwayml.com/v1').replace(/\/+$/, '');
    this.fetchImpl = options.fetchImpl ?? fetch;
    this.pollIntervalMs = options.pollIntervalMs ?? 2000;
  }

  isConfigured(): boolean {
    return Boolean(this.getApiKey());
  }

  async generate(request: GenerativeMediaRequest): Promise<GenerativeMediaResult> {
    const apiKey = this.getApiKey();
    if (!apiKey) {
      throw new GenerativeProviderError({
        code: 'GENERATIVE_PROVIDER_UNAVAILABLE',
        provider: this.id,
        message: 'Runway video adapter is unavailable because RUNWAY_API_KEY is not configured.',
      });
    }
    const model = request.modelOverride ?? this.capabilities.defaultModel;
    const duration = request.durationSec && request.durationSec > 5 ? 10 : 5;
    const ratio = request.aspectRatio === '9:16' ? '720:1280' : '1280:720';
    const startRef = request.referenceImages?.find(r => r.role === 'start-frame') ?? request.referenceImages?.[0];
    const startedAt = Date.now();

    return await withGenerativeRetry(
      this.id,
      async (_attempt, signal) => {
        const submitRes = await this.fetchImpl(`${this.baseUrl}/image_to_video`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${apiKey}`,
            'Content-Type': 'application/json',
            'X-Runway-Version': '2024-11-06',
          },
          body: JSON.stringify({
            model,
            promptText: request.motionInstruction
              ? `${request.prompt.trim()}. ${request.motionInstruction.trim()}`
              : request.prompt.trim(),
            ...(startRef ? { promptImage: `data:${startRef.mimeType};base64,${startRef.base64Data}` } : {}),
            duration,
            ratio,
          }),
          signal,
        });

        if (!submitRes.ok) {
          const retryAfterMs = parseRetryAfterMs(submitRes.headers.get('retry-after'));
          const detail = (await submitRes.text().catch(() => '')).slice(0, 300);
          throw new GenerativeProviderError({
            code: submitRes.status === 429 ? 'GENERATIVE_RATE_LIMITED' : 'GENERATIVE_UPSTREAM_ERROR',
            provider: this.id,
            message: `Runway task submit failed (${submitRes.status}): ${detail || submitRes.statusText}`,
            statusCode: submitRes.status,
            retryable: submitRes.status === 429 || submitRes.status >= 500,
            retryAfterMs,
          });
        }

        const submitted = (await submitRes.json()) as { id?: string };
        if (!submitted.id) {
          throw new GenerativeProviderError({
            code: 'GENERATIVE_UPSTREAM_ERROR',
            provider: this.id,
            message: 'Runway returned no task id.',
            retryable: true,
          });
        }

        // Poll async job status until SUCCEEDED or FAILED
        let outputUrl = '';
        for (let poll = 0; poll < 60; poll += 1) {
          if (signal.aborted) {
            throw new GenerativeProviderError({
              code: 'GENERATIVE_CANCELLED',
              provider: this.id,
              message: 'Runway video polling cancelled.',
            });
          }
          const pollRes = await this.fetchImpl(`${this.baseUrl}/tasks/${encodeURIComponent(submitted.id)}`, {
            headers: {
              Authorization: `Bearer ${apiKey}`,
              'X-Runway-Version': '2024-11-06',
            },
            signal,
          });
          if (!pollRes.ok) {
            throw new GenerativeProviderError({
              code: pollRes.status === 429 ? 'GENERATIVE_RATE_LIMITED' : 'GENERATIVE_UPSTREAM_ERROR',
              provider: this.id,
              message: `Runway task poll failed (${pollRes.status}).`,
              statusCode: pollRes.status,
              retryable: pollRes.status === 429 || pollRes.status >= 500,
            });
          }
          const statusPayload = (await pollRes.json()) as { status?: string; output?: string[]; failure?: string };
          if (statusPayload.status === 'SUCCEEDED' && statusPayload.output?.[0]) {
            outputUrl = statusPayload.output[0];
            break;
          }
          if (statusPayload.status === 'FAILED' || statusPayload.status === 'CANCELLED') {
            throw new GenerativeProviderError({
              code: 'GENERATIVE_UPSTREAM_ERROR',
              provider: this.id,
              message: `Runway task ${submitted.id} ended with status ${statusPayload.status}: ${statusPayload.failure ?? ''}`,
              retryable: false,
            });
          }
          await sleepWithAbort(this.pollIntervalMs, signal);
        }

        if (!outputUrl) {
          throw new GenerativeProviderError({
            code: 'GENERATIVE_TIMEOUT',
            provider: this.id,
            message: `Runway task ${submitted.id} did not finish within poll budget.`,
            retryable: true,
          });
        }

        const safeUrl = assertAllowedProviderUri(
          outputUrl,
          ['runwayml.com', 'dnznrvs05pmza.cloudfront.net'],
          this.id,
        );
        const dlRes = await this.fetchImpl(safeUrl.toString(), { signal });
        if (!dlRes.ok) {
          throw new GenerativeProviderError({
            code: 'GENERATIVE_UPSTREAM_ERROR',
            provider: this.id,
            message: `Runway media download failed (${dlRes.status}).`,
            statusCode: dlRes.status,
            retryable: true,
          });
        }
        const buffer = Buffer.from(await dlRes.arrayBuffer());
        const validated = validateGeneratedMediaBuffer(buffer, request.modality, this.id);

        return {
          buffer,
          mimeType: validated.detectedMimeType,
          modality: request.modality,
          provenance: {
            provider: this.id,
            model,
            modality: request.modality,
            requestId: submitted.id,
            generatedAt: new Date().toISOString(),
            sha256: validated.sha256,
            byteLength: buffer.length,
            mimeType: validated.detectedMimeType,
            latencyMs: Date.now() - startedAt,
          },
        };
      },
      { timeoutMs: request.timeoutMs ?? 180_000, maxRetries: request.maxRetries ?? 1, signal: request.signal },
    );
  }
}
