import assert from 'node:assert/strict';
import test from 'node:test';
import { ThinkingLevel } from '@google/genai';
import {
  createGeminiClient,
  DEFAULT_GEMINI_MODEL,
  generateConversationDraftFromPrompt,
  getGeminiModel,
  type GeminiClientLike,
} from './gemini';

test('defaults Gemini model to gemini-4-hydrogen when unset or blank', () => {
  assert.equal(DEFAULT_GEMINI_MODEL, 'gemini-4-hydrogen');
  assert.equal(getGeminiModel(undefined), 'gemini-4-hydrogen');
  assert.equal(getGeminiModel('   '), 'gemini-4-hydrogen');
  assert.equal(getGeminiModel('gemini-4-neon'), 'gemini-4-neon');
});

test('requires a server-side GEMINI_API_KEY and sets the aistudio-build User-Agent header', () => {
  assert.throws(() => createGeminiClient(''), /AI_NOT_CONFIGURED/);
  const client = createGeminiClient('test-key') as unknown as {
    apiClient?: { clientOptions?: { httpOptions?: { headers?: Record<string, string> } } };
  };
  const headers = client.apiClient?.clientOptions?.httpOptions?.headers;
  assert.equal(headers?.['User-Agent'], 'aistudio-build');
});

test('generates and validates a structured conversation draft without deprecated sampling parameters', async () => {
  let capturedRequest: Record<string, unknown> | undefined;
  const validDraft = {
    config: {
      personA: { name: 'Ada', avatar: 'A', avatarColor: '#128C7E', voiceName: 'Zephyr' },
      personB: { name: 'Tunde', avatar: 'T', avatarColor: '#34B7F1', voiceName: 'Kore' },
      platform: 'whatsapp',
      wpm: 180,
      speedMultiplier: 1,
      bubbleOpacity: 0.9,
    },
    messages: [
      { id: 'message-1', sender: 'A', text: 'Did the results come out?', timestamp: '09:41', isRead: true, delayMs: 3000 },
      { id: 'message-2', sender: 'B', text: 'Yes! I just checked.', timestamp: '09:41', isRead: true, delayMs: 3200 },
      { id: 'message-3', sender: 'A', text: 'Wait really?! Tell me everything.', timestamp: '09:42', isRead: true, delayMs: 3500 },
      { id: 'message-4', sender: 'B', text: 'I got the scholarship.', timestamp: '09:42', isRead: true, delayMs: 4000 },
      { id: 'message-5', sender: 'A', text: 'Congratulations!!', timestamp: '09:43', isRead: true, delayMs: 3000 },
      { id: 'message-6', sender: 'B', text: 'Thank you so much!', timestamp: '09:43', isRead: true, delayMs: 3200 },
    ],
  };

  const mockClient: GeminiClientLike = {
    models: {
      generateContent: async (params: unknown) => {
        capturedRequest = params as Record<string, unknown>;
        return { text: JSON.stringify(validDraft) } as never;
      },
    } as never,
  };

  const draft = await generateConversationDraftFromPrompt('Two friends celebrate a scholarship offer.', {
    client: mockClient,
  });

  assert.equal(draft.messages.length, 6);
  assert.equal(capturedRequest?.model, 'gemini-4-hydrogen');
  const config = capturedRequest?.config as Record<string, unknown>;
  assert.equal(config.responseMimeType, 'application/json');
  assert.equal('temperature' in config, false);
  assert.deepEqual(config.thinkingConfig, { thinkingLevel: ThinkingLevel.LOW });
});

test('rejects invalid JSON and invalid conversation payloads from the model', async () => {
  const invalidJsonClient: GeminiClientLike = {
    models: {
      generateContent: async () => ({ text: 'not-json' }) as never,
    } as never,
  };
  await assert.rejects(
    () => generateConversationDraftFromPrompt('A prompt that returns invalid JSON.', { client: invalidJsonClient }),
    /INVALID_AI_JSON/,
  );

  const tooShortClient: GeminiClientLike = {
    models: {
      generateContent: async () => ({
        text: JSON.stringify({
          config: {
            personA: { name: 'Ada', avatar: 'A', avatarColor: '#128C7E' },
            personB: { name: 'Tunde', avatar: 'T', avatarColor: '#34B7F1' },
            platform: 'whatsapp',
          },
          messages: [
            { id: 'm1', sender: 'A', text: 'Hi', timestamp: '09:41', isRead: true, delayMs: 3000 },
          ],
        }),
      }) as never,
    } as never,
  };
  await assert.rejects(
    () => generateConversationDraftFromPrompt('A prompt that returns too few messages.', { client: tooShortClient }),
    /INVALID_AI_PROJECT/,
  );
});
