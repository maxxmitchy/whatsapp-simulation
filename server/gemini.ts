import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import { ChatStateSchema } from '../src/lib/projectSchema';
import type { ChatState } from '../src/types';

export const DEFAULT_GEMINI_MODEL = 'gemini-4-neon';
export const FALLBACK_GEMINI_MODELS = ['gemini-helium', 'gemini-4-hydrogen', 'gemini-3.5-flash-lite'] as const;

export const CONVERSATION_DRAFT_SYSTEM_INSTRUCTION = [
  'Create a fictional two-person messaging conversation from the user creative brief.',
  'Return only a JSON object matching this exact shape: {"config":{"personA":{"name":"...","avatar":"...","avatarColor":"#RRGGBB","voiceName":"Zephyr"},"personB":{"name":"...","avatar":"...","avatarColor":"#RRGGBB","voiceName":"Kore"},"platform":"whatsapp","wpm":180,"speedMultiplier":1,"bubbleOpacity":0.9},"messages":[{"id":"message-1","sender":"A","text":"...","timestamp":"09:41","isRead":true,"delayMs":4000}]}',
  'Create 6 to 10 natural, coherent messages with alternating senders. Keep messages concise and engaging. Use short fictional names, valid six-digit hex avatar colours, HH:MM timestamps and delayMs values between 2500 and 8000. Do not include media URLs, base64, HTML, markdown fences or extra properties. Keep the conversation safe and clearly fictional.',
].join('\n\n');

export function getGeminiModel(configuredModel = process.env.GEMINI_MODEL): string {
  const trimmed = configuredModel?.trim();
  return trimmed ? trimmed : DEFAULT_GEMINI_MODEL;
}

export function buildGeminiModelFallbackChain(
  primaryModel?: string,
  fallbacks: readonly string[] = FALLBACK_GEMINI_MODELS,
): string[] {
  const ordered: string[] = [];
  const add = (candidate?: string) => {
    const trimmed = candidate?.trim();
    if (trimmed && !ordered.includes(trimmed)) {
      ordered.push(trimmed);
    }
  };
  add(primaryModel ?? getGeminiModel());
  for (const fallback of fallbacks) {
    add(fallback);
  }
  return ordered;
}

function getErrorStatusCode(error: unknown): number | undefined {
  if (!error || typeof error !== 'object') {
    return undefined;
  }
  const candidate = error as { status?: unknown; statusCode?: unknown; code?: unknown; cause?: unknown };
  for (const value of [candidate.status, candidate.statusCode, candidate.code]) {
    if (typeof value === 'number' && Number.isFinite(value)) {
      return value;
    }
    if (typeof value === 'string' && /^\d{3}$/.test(value)) {
      return Number(value);
    }
  }
  return candidate.cause ? getErrorStatusCode(candidate.cause) : undefined;
}

function getErrorMessage(error: unknown): string {
  if (error instanceof Error) {
    return error.message;
  }
  if (typeof error === 'string') {
    return error;
  }
  if (error && typeof error === 'object' && 'message' in error && typeof (error as { message?: unknown }).message === 'string') {
    return (error as { message: string }).message;
  }
  return '';
}

export function isTransientGeminiCapacityError(error: unknown): boolean {
  const status = getErrorStatusCode(error);
  const message = getErrorMessage(error);
  if (
    /AI_NOT_CONFIGURED|API_KEY_INVALID|API key not valid|INVALID_ARGUMENT|EMPTY_AI_RESPONSE|EMPTY_OR_OVERSIZED_AI_RESPONSE|INVALID_AI_JSON|INVALID_AI_PROJECT|INVALID_AI_SCRIPT/i.test(
      message,
    )
  ) {
    return false;
  }
  if (status === 503 || status === 429 || status === 504 || status === 502) {
    return true;
  }
  return /\b503\b|\b429\b|\b504\b|UNAVAILABLE|high demand|overloaded|temporarily unavailable|RESOURCE_EXHAUSTED|rate limit|quota|ECONNRESET|ETIMEDOUT|socket hang up/i.test(
    message,
  );
}

const PAID_ONLY_GEMINI_MODELS = new Set([
  'gemini-4-neon',
  'gemini-4-carbon',
  'gemini-4-argon',
]);

function isModelAccessFallbackError(error: unknown, model?: string): boolean {
  const status = getErrorStatusCode(error);
  const message = getErrorMessage(error);
  if (/API_KEY_INVALID|API key not valid/i.test(message)) {
    return false;
  }
  if (
    model &&
    PAID_ONLY_GEMINI_MODELS.has(model) &&
    (status === 429 || status === 403 || /\b429\b|\b403\b|RESOURCE_EXHAUSTED|PERMISSION_DENIED|quota|rate limit/i.test(message))
  ) {
    return true;
  }
  return status === 404 || /\b404\b|NOT_FOUND|model.*not found|not supported for/i.test(message);
}

function sleepMs(ms: number): Promise<void> {
  if (ms <= 0) {
    return Promise.resolve();
  }
  return new Promise(resolve => setTimeout(resolve, ms));
}

export async function withGeminiModelFallback<T>(
  models: readonly string[],
  operation: (model: string, attempt: number) => Promise<T>,
  options: { retriesPerModel?: number; baseDelayMs?: number } = {},
): Promise<{ result: T; modelUsed: string }> {
  const chain = models.map(m => m.trim()).filter(Boolean);
  if (chain.length === 0) {
    throw new Error('NO_GEMINI_MODELS_CONFIGURED');
  }
  const retriesPerModel = Math.max(1, options.retriesPerModel ?? 2);
  const baseDelayMs = Math.max(0, options.baseDelayMs ?? 500);
  let lastError: unknown;

  for (let modelIndex = 0; modelIndex < chain.length; modelIndex += 1) {
    const model = chain[modelIndex];
    const hasNextModel = modelIndex < chain.length - 1;
    for (let attempt = 1; attempt <= retriesPerModel; attempt += 1) {
      try {
        const result = await operation(model, attempt);
        return { result, modelUsed: model };
      } catch (error) {
        lastError = error;
        if (hasNextModel && isModelAccessFallbackError(error, model)) {
          break;
        }
        if (!isTransientGeminiCapacityError(error)) {
          throw error;
        }
        if (attempt < retriesPerModel) {
          await sleepMs(baseDelayMs * Math.pow(2, attempt - 1));
        }
      }
    }
    if (hasNextModel) {
      await sleepMs(Math.min(baseDelayMs, 250));
    }
  }

  throw lastError;
}

export function createGeminiClient(apiKey = process.env.GEMINI_API_KEY): GoogleGenAI {
  if (!apiKey) {
    throw new Error('AI_NOT_CONFIGURED');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

export type GeminiClientLike = Pick<GoogleGenAI, 'models'> & Partial<Pick<GoogleGenAI, 'interactions'>>;

export async function generateConversationDraftFromPrompt(
  prompt: string,
  options: {
    client?: GeminiClientLike;
    model?: string;
    fallbackModels?: readonly string[];
    retryBaseDelayMs?: number;
  } = {},
): Promise<ChatState> {
  const client = options.client ?? createGeminiClient();
  const primaryModel = options.model ?? getGeminiModel();
  const modelChain = options.fallbackModels
    ? [...options.fallbackModels]
    : buildGeminiModelFallbackChain(primaryModel);

  const { result: response } = await withGeminiModelFallback(
    modelChain,
    async (model) => {
      const supportsThinkingLevel =
        model.startsWith('gemini-3') || model.startsWith('gemini-4') || model === 'gemini-helium';
      return client.models.generateContent({
        model,
        contents: [
          {
            role: 'user',
            parts: [{ text: `Creative brief:\n\n${prompt}` }],
          },
        ],
        config: {
          systemInstruction: CONVERSATION_DRAFT_SYSTEM_INSTRUCTION,
          responseMimeType: 'application/json',
          ...(supportsThinkingLevel ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } } : {}),
        },
      });
    },
    { baseDelayMs: options.retryBaseDelayMs },
  );

  const text = response.text;
  if (!text || text.length > 150_000) {
    throw new Error('EMPTY_OR_OVERSIZED_AI_RESPONSE');
  }

  let output: unknown;
  try {
    output = JSON.parse(text);
  } catch {
    throw new Error('INVALID_AI_JSON');
  }

  const validated = ChatStateSchema.safeParse(output);
  if (!validated.success || validated.data.messages.length < 5 || validated.data.messages.length > 20) {
    throw new Error('INVALID_AI_PROJECT');
  }

  return validated.data;
}
