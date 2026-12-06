import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import { ChatStateSchema } from '../src/lib/projectSchema';
import type { ChatState } from '../src/types';

export const DEFAULT_GEMINI_MODEL = 'gemini-4-hydrogen';

export const CONVERSATION_DRAFT_SYSTEM_INSTRUCTION = [
  'Create a fictional two-person messaging conversation from the user creative brief.',
  'Return only a JSON object matching this exact shape: {"config":{"personA":{"name":"...","avatar":"...","avatarColor":"#RRGGBB","voiceName":"Zephyr"},"personB":{"name":"...","avatar":"...","avatarColor":"#RRGGBB","voiceName":"Kore"},"platform":"whatsapp","wpm":180,"speedMultiplier":1,"bubbleOpacity":0.9},"messages":[{"id":"message-1","sender":"A","text":"...","timestamp":"09:41","isRead":true,"delayMs":4000}]}',
  'Create 6 to 10 natural, coherent messages with alternating senders. Keep messages concise and engaging. Use short fictional names, valid six-digit hex avatar colours, HH:MM timestamps and delayMs values between 2500 and 8000. Do not include media URLs, base64, HTML, markdown fences or extra properties. Keep the conversation safe and clearly fictional.',
].join('\n\n');

export function getGeminiModel(configuredModel = process.env.GEMINI_MODEL): string {
  const trimmed = configuredModel?.trim();
  return trimmed ? trimmed : DEFAULT_GEMINI_MODEL;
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

export type GeminiClientLike = Pick<GoogleGenAI, 'models'>;

export async function generateConversationDraftFromPrompt(
  prompt: string,
  options: { client?: GeminiClientLike; model?: string } = {},
): Promise<ChatState> {
  const client = options.client ?? createGeminiClient();
  const model = options.model ?? getGeminiModel();
  const supportsThinkingLevel = model.startsWith('gemini-3') || model.startsWith('gemini-4');

  const response = await client.models.generateContent({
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
