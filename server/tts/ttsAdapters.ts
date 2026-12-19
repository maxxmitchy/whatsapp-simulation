import { GoogleGenAI } from '@google/genai';
import {
  clampSpeakingRate,
  parseRetryAfterMs,
  TtsProviderError,
  validateTtsText,
  withTtsRetry,
  type TtsAdapter,
  type TtsProviderCapabilities,
  type TtsRawSynthesisResult,
  type TtsSynthesizeRequest,
} from './ttsTypes';

type FetchLike = typeof fetch;

// Dedicated v1beta Gemini Audio client (module-scope singleton, initialized lazily when key is present)
let cachedGeminiAudioClient: { key: string; client: GoogleGenAI } | null = null;

function getSharedGeminiAudioClient(apiKey: string): GoogleGenAI {
  if (cachedGeminiAudioClient && cachedGeminiAudioClient.key === apiKey) {
    return cachedGeminiAudioClient.client;
  }
  const client = new GoogleGenAI({
    apiKey,
    apiVersion: 'v1beta',
    httpOptions: {
      headers: { 'User-Agent': 'aistudio-build' },
    },
  });
  cachedGeminiAudioClient = { key: apiKey, client };
  return client;
}

export interface GeminiAudioInteractionLike {
  interactions: {
    create(params: Record<string, unknown>): Promise<{
      output_audio?: { data?: string; mime_type?: string };
      id?: string;
    }>;
  };
}

export class GeminiTtsAdapter implements TtsAdapter {
  readonly id = 'gemini' as const;
  readonly capabilities: TtsProviderCapabilities = {
    provider: 'gemini',
    displayName: 'Google Gemini TTS',
    models: ['gemini-3.8-flash-lite-tts', 'gemini-3.8-flash-tts'],
    defaultModel: 'gemini-3.8-flash-lite-tts',
    defaultVoice: 'Kore',
    supportsSpeakingRate: false,
    supportsLanguageSelection: true,
    supportsStyleDirection: true,
    supportedOutputFormats: ['wav'],
    envCredentialKey: 'GEMINI_API_KEY',
  };

  private readonly getApiKey: () => string | undefined;
  private readonly clientFactory?: (apiKey: string) => GeminiAudioInteractionLike;

  constructor(options: {
    apiKey?: string | (() => string | undefined);
    clientFactory?: (apiKey: string) => GeminiAudioInteractionLike;
  } = {}) {
    const optKey = options.apiKey;
    this.getApiKey = typeof optKey === 'function'
      ? optKey
      : typeof optKey === 'string'
        ? () => optKey.trim() || undefined
        : () => process.env.GEMINI_API_KEY?.trim() || undefined;
    this.clientFactory = options.clientFactory;
  }

  isConfigured(): boolean {
    return Boolean(this.getApiKey());
  }

  async synthesize(request: TtsSynthesizeRequest): Promise<TtsRawSynthesisResult> {
    const apiKey = this.getApiKey();
    if (!apiKey) {
      throw new TtsProviderError({
        code: 'TTS_PROVIDER_UNAVAILABLE',
        provider: this.id,
        message: 'Gemini TTS is unavailable because GEMINI_API_KEY is not configured on the server.',
      });
    }
    const text = validateTtsText(this.id, request.text);
    const model = request.model || this.capabilities.defaultModel;
    const voice = request.voice || this.capabilities.defaultVoice;
    const languageCode = request.languageCode || 'en-US';

    return await withTtsRetry(
      this.id,
      async () => {
        const client = this.clientFactory
          ? this.clientFactory(apiKey)
          : (getSharedGeminiAudioClient(apiKey) as unknown as GeminiAudioInteractionLike);

        const inputBlock: Record<string, unknown> = { type: 'text', text };
        if (request.stylePrompt?.trim()) {
          inputBlock.annotations = [{ type: 'speech_metadata', style: request.stylePrompt.trim() }];
        }

        const interaction = await client.interactions.create({
          model,
          input: [inputBlock],
          response_format: { type: 'audio' },
          generation_config: {
            speech_config: [{ language: languageCode, voice }],
          },
          store: false,
        });

        const audio = interaction.output_audio;
        if (!audio?.data) {
          throw new TtsProviderError({
            code: 'TTS_UPSTREAM_ERROR',
            provider: this.id,
            message: 'Gemini TTS returned no audio payload.',
            retryable: true,
          });
        }

        return {
          provider: this.id,
          model,
          voice,
          languageCode,
          audioBuffer: Buffer.from(audio.data, 'base64'),
          mimeType: audio.mime_type || 'audio/wav',
          sampleRateHz: 24000,
          channels: 1,
          requestId: interaction.id,
        };
      },
      { timeoutMs: request.timeoutMs, maxRetries: request.maxRetries, signal: request.signal },
    );
  }
}

export class OpenAiTtsAdapter implements TtsAdapter {
  readonly id = 'openai' as const;
  readonly capabilities: TtsProviderCapabilities = {
    provider: 'openai',
    displayName: 'OpenAI Text-to-Speech',
    models: ['gpt-4o-mini-tts', 'tts-1', 'tts-1-hd'],
    defaultModel: 'gpt-4o-mini-tts',
    defaultVoice: 'alloy',
    supportsSpeakingRate: true,
    supportsLanguageSelection: false,
    supportsStyleDirection: true,
    supportedOutputFormats: ['wav', 'mp3'],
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
    const optKey = options.apiKey;
    this.getApiKey = typeof optKey === 'function'
      ? optKey
      : typeof optKey === 'string'
        ? () => optKey.trim() || undefined
        : () => process.env.OPENAI_API_KEY?.trim() || undefined;
    this.baseUrl = (options.baseUrl ?? process.env.OPENAI_TTS_BASE_URL ?? 'https://api.openai.com/v1').replace(/\/+$/, '');
    this.fetchImpl = options.fetchImpl ?? fetch;
  }

  isConfigured(): boolean {
    return Boolean(this.getApiKey());
  }

  async synthesize(request: TtsSynthesizeRequest): Promise<TtsRawSynthesisResult> {
    const apiKey = this.getApiKey();
    if (!apiKey) {
      throw new TtsProviderError({
        code: 'TTS_PROVIDER_UNAVAILABLE',
        provider: this.id,
        message: 'OpenAI TTS is unavailable because OPENAI_API_KEY is not configured on the server.',
      });
    }
    const text = validateTtsText(this.id, request.text);
    const model = request.model || this.capabilities.defaultModel;
    const voice = request.voice || this.capabilities.defaultVoice;
    const speed = clampSpeakingRate(request.speakingRate, 0.25, 4.0);
    const format = request.outputFormat === 'mp3' ? 'mp3' : 'wav';

    return await withTtsRetry(
      this.id,
      async (_attempt, signal) => {
        const body: Record<string, unknown> = {
          model,
          voice,
          input: text,
          response_format: format,
          speed,
        };
        if (request.stylePrompt?.trim() && model === 'gpt-4o-mini-tts') {
          body.instructions = request.stylePrompt.trim();
        }

        const res = await this.fetchImpl(`${this.baseUrl}/audio/speech`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${apiKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(body),
          signal,
        });

        if (!res.ok) {
          const retryAfterMs = parseRetryAfterMs(res.headers.get('retry-after'));
          const detail = (await res.text().catch(() => '')).slice(0, 300);
          throw new TtsProviderError({
            code: res.status === 429 ? 'TTS_RATE_LIMITED' : 'TTS_UPSTREAM_ERROR',
            provider: this.id,
            message: `OpenAI TTS failed (${res.status}): ${detail || res.statusText}`,
            statusCode: res.status,
            retryable: res.status === 429 || res.status >= 500,
            retryAfterMs,
          });
        }

        const buf = Buffer.from(await res.arrayBuffer());
        if (buf.length < 32) {
          throw new TtsProviderError({
            code: 'TTS_UPSTREAM_ERROR',
            provider: this.id,
            message: 'OpenAI TTS returned an empty audio response.',
            retryable: true,
          });
        }

        return {
          provider: this.id,
          model,
          voice,
          languageCode: request.languageCode || 'en-US',
          audioBuffer: buf,
          mimeType: format === 'mp3' ? 'audio/mpeg' : 'audio/wav',
          requestId: res.headers.get('x-request-id') ?? undefined,
        };
      },
      { timeoutMs: request.timeoutMs, maxRetries: request.maxRetries, signal: request.signal },
    );
  }
}

export class GoogleCloudTtsAdapter implements TtsAdapter {
  readonly id = 'google-cloud' as const;
  readonly capabilities: TtsProviderCapabilities = {
    provider: 'google-cloud',
    displayName: 'Google Cloud Text-to-Speech',
    models: ['Chirp3-HD', 'Neural2', 'Standard'],
    defaultModel: 'Neural2',
    defaultVoice: 'en-US-Neural2-F',
    supportsSpeakingRate: true,
    supportsLanguageSelection: true,
    supportsStyleDirection: false,
    supportedOutputFormats: ['wav', 'mp3'],
    envCredentialKey: 'GOOGLE_TTS_API_KEY',
  };

  private readonly getApiKey: () => string | undefined;
  private readonly baseUrl: string;
  private readonly fetchImpl: FetchLike;

  constructor(options: {
    apiKey?: string | (() => string | undefined);
    baseUrl?: string;
    fetchImpl?: FetchLike;
  } = {}) {
    const optKey = options.apiKey;
    this.getApiKey = typeof optKey === 'function'
      ? optKey
      : typeof optKey === 'string'
        ? () => optKey.trim() || undefined
        : () => process.env.GOOGLE_TTS_API_KEY?.trim() || undefined;
    this.baseUrl = (options.baseUrl ?? 'https://texttospeech.googleapis.com/v1').replace(/\/+$/, '');
    this.fetchImpl = options.fetchImpl ?? fetch;
  }

  isConfigured(): boolean {
    return Boolean(this.getApiKey());
  }

  async synthesize(request: TtsSynthesizeRequest): Promise<TtsRawSynthesisResult> {
    const apiKey = this.getApiKey();
    if (!apiKey) {
      throw new TtsProviderError({
        code: 'TTS_PROVIDER_UNAVAILABLE',
        provider: this.id,
        message: 'Google Cloud TTS is unavailable because GOOGLE_TTS_API_KEY is not configured on the server.',
      });
    }
    const text = validateTtsText(this.id, request.text);
    const languageCode = request.languageCode || 'en-US';
    const voice = request.voice || this.capabilities.defaultVoice;
    const speakingRate = clampSpeakingRate(request.speakingRate, 0.25, 4.0);
    const audioEncoding = request.outputFormat === 'mp3' ? 'MP3' : 'LINEAR16';

    return await withTtsRetry(
      this.id,
      async (_attempt, signal) => {
        const res = await this.fetchImpl(`${this.baseUrl}/text:synthesize`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-goog-api-key': apiKey,
          },
          body: JSON.stringify({
            input: { text },
            voice: { languageCode, name: voice },
            audioConfig: {
              audioEncoding,
              speakingRate,
              sampleRateHertz: 48000,
            },
          }),
          signal,
        });

        if (!res.ok) {
          const retryAfterMs = parseRetryAfterMs(res.headers.get('retry-after'));
          const detail = (await res.text().catch(() => '')).slice(0, 300);
          throw new TtsProviderError({
            code: res.status === 429 ? 'TTS_RATE_LIMITED' : 'TTS_UPSTREAM_ERROR',
            provider: this.id,
            message: `Google Cloud TTS failed (${res.status}): ${detail || res.statusText}`,
            statusCode: res.status,
            retryable: res.status === 429 || res.status >= 500,
            retryAfterMs,
          });
        }

        const payload = (await res.json()) as { audioContent?: string };
        if (!payload.audioContent) {
          throw new TtsProviderError({
            code: 'TTS_UPSTREAM_ERROR',
            provider: this.id,
            message: 'Google Cloud TTS returned empty audioContent.',
            retryable: true,
          });
        }

        return {
          provider: this.id,
          model: request.model || this.capabilities.defaultModel,
          voice,
          languageCode,
          audioBuffer: Buffer.from(payload.audioContent, 'base64'),
          mimeType: audioEncoding === 'MP3' ? 'audio/mpeg' : 'audio/wav',
          sampleRateHz: 48000,
          channels: 1,
        };
      },
      { timeoutMs: request.timeoutMs, maxRetries: request.maxRetries, signal: request.signal },
    );
  }
}

export class ElevenLabsTtsAdapter implements TtsAdapter {
  readonly id = 'elevenlabs' as const;
  readonly capabilities: TtsProviderCapabilities = {
    provider: 'elevenlabs',
    displayName: 'ElevenLabs Text-to-Speech',
    models: ['eleven_multilingual_v2', 'eleven_flash_v2_5'],
    defaultModel: 'eleven_multilingual_v2',
    defaultVoice: '21m00Tcm4TlvDq8ikWAM',
    supportsSpeakingRate: true,
    supportsLanguageSelection: true,
    supportsStyleDirection: false,
    supportedOutputFormats: ['mp3', 'wav'],
    envCredentialKey: 'ELEVENLABS_API_KEY',
  };

  private readonly getApiKey: () => string | undefined;
  private readonly baseUrl: string;
  private readonly fetchImpl: FetchLike;

  constructor(options: {
    apiKey?: string | (() => string | undefined);
    baseUrl?: string;
    fetchImpl?: FetchLike;
  } = {}) {
    const optKey = options.apiKey;
    this.getApiKey = typeof optKey === 'function'
      ? optKey
      : typeof optKey === 'string'
        ? () => optKey.trim() || undefined
        : () => process.env.ELEVENLABS_API_KEY?.trim() || undefined;
    this.baseUrl = (options.baseUrl ?? 'https://api.elevenlabs.io/v1').replace(/\/+$/, '');
    this.fetchImpl = options.fetchImpl ?? fetch;
  }

  isConfigured(): boolean {
    return Boolean(this.getApiKey());
  }

  async synthesize(request: TtsSynthesizeRequest): Promise<TtsRawSynthesisResult> {
    const apiKey = this.getApiKey();
    if (!apiKey) {
      throw new TtsProviderError({
        code: 'TTS_PROVIDER_UNAVAILABLE',
        provider: this.id,
        message: 'ElevenLabs TTS is unavailable because ELEVENLABS_API_KEY is not configured on the server.',
      });
    }
    const text = validateTtsText(this.id, request.text);
    const model = request.model || this.capabilities.defaultModel;
    const voiceId = encodeURIComponent(request.voice || this.capabilities.defaultVoice);
    const speed = clampSpeakingRate(request.speakingRate, 0.7, 1.2);
    const outputFormat = request.outputFormat === 'wav' ? 'pcm_44100' : 'mp3_44100_128';

    return await withTtsRetry(
      this.id,
      async (_attempt, signal) => {
        const res = await this.fetchImpl(`${this.baseUrl}/text-to-speech/${voiceId}?output_format=${outputFormat}`, {
          method: 'POST',
          headers: {
            'xi-api-key': apiKey,
            'Content-Type': 'application/json',
            Accept: outputFormat.startsWith('mp3') ? 'audio/mpeg' : 'audio/wav',
          },
          body: JSON.stringify({
            text,
            model_id: model,
            language_code: request.languageCode?.split('-')[0],
            voice_settings: {
              stability: 0.5,
              similarity_boost: 0.75,
              speed,
            },
          }),
          signal,
        });

        if (!res.ok) {
          const retryAfterMs = parseRetryAfterMs(res.headers.get('retry-after'));
          const detail = (await res.text().catch(() => '')).slice(0, 300);
          throw new TtsProviderError({
            code: res.status === 429 ? 'TTS_RATE_LIMITED' : 'TTS_UPSTREAM_ERROR',
            provider: this.id,
            message: `ElevenLabs TTS failed (${res.status}): ${detail || res.statusText}`,
            statusCode: res.status,
            retryable: res.status === 429 || res.status >= 500,
            retryAfterMs,
          });
        }

        const buf = Buffer.from(await res.arrayBuffer());
        if (buf.length < 32) {
          throw new TtsProviderError({
            code: 'TTS_UPSTREAM_ERROR',
            provider: this.id,
            message: 'ElevenLabs TTS returned an empty audio payload.',
            retryable: true,
          });
        }

        return {
          provider: this.id,
          model,
          voice: request.voice || this.capabilities.defaultVoice,
          languageCode: request.languageCode || 'en-US',
          audioBuffer: buf,
          mimeType: outputFormat.startsWith('mp3') ? 'audio/mpeg' : 'audio/wav',
          requestId: res.headers.get('request-id') ?? undefined,
        };
      },
      { timeoutMs: request.timeoutMs, maxRetries: request.maxRetries, signal: request.signal },
    );
  }
}
