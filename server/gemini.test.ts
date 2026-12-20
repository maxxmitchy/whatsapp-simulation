import assert from 'node:assert/strict';
import test from 'node:test';
import { ThinkingLevel, type GoogleGenAI } from '@google/genai';
import {
  buildGeminiModelFallbackChain,
  createGeminiClient,
  DEFAULT_GEMINI_MODEL,
  generateConversationDraftFromPrompt,
  getGeminiModel,
  type GeminiClientLike,
} from './gemini';
import { generatePrankReelProjectWithGemini } from './imessagePrankDirector';

test('defaults Gemini model to gemini-4-hydrogen when unset or blank', () => {
  assert.equal(DEFAULT_GEMINI_MODEL, 'gemini-4-hydrogen');
  assert.equal(getGeminiModel(undefined), 'gemini-4-hydrogen');
  assert.equal(getGeminiModel('   '), 'gemini-4-hydrogen');
  assert.equal(getGeminiModel('gemini-4-neon'), 'gemini-4-neon');
});

test('builds deduplicated free-tier fallback chains preserving the primary model first', () => {
  assert.deepEqual(buildGeminiModelFallbackChain('gemini-4-hydrogen'), [
    'gemini-4-hydrogen',
    'gemini-helium',
    'gemini-3.5-flash-lite',
  ]);
  assert.deepEqual(buildGeminiModelFallbackChain('gemini-helium'), [
    'gemini-helium',
    'gemini-4-hydrogen',
    'gemini-3.5-flash-lite',
  ]);
  assert.deepEqual(buildGeminiModelFallbackChain('gemini-4-neon'), [
    'gemini-4-neon',
    'gemini-helium',
    'gemini-4-hydrogen',
    'gemini-3.5-flash-lite',
  ]);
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

test('retries and falls back to another free-tier Gemini model on 503 high-demand spikes', async () => {
  const attemptedModels: string[] = [];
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
      generateContent: async (params: { model: string }) => {
        attemptedModels.push(params.model);
        if (params.model === 'gemini-4-hydrogen') {
          throw new Error('503 gemini-4-hydrogen is currently experiencing high demand, spikes in demand are usually temporary.');
        }
        return { text: JSON.stringify(validDraft) } as never;
      },
    } as never,
  };

  const draft = await generateConversationDraftFromPrompt('Two friends celebrate a scholarship offer.', {
    client: mockClient,
    model: 'gemini-4-hydrogen',
    retryBaseDelayMs: 0,
  });

  assert.equal(draft.messages.length, 6);
  assert.deepEqual(attemptedModels, ['gemini-4-hydrogen', 'gemini-4-hydrogen', 'gemini-helium']);
});

test('iMessage prank generator retries and falls back across free-tier models on 503 high demand', async () => {
  const attemptedModels: string[] = [];
  const validScript = {
    title: 'Pranking My Landlord With A Goat',
    hookCaption: 'pranking my landlord i adopted a goat 😂💀',
    contactName: 'Landlord Greg',
    contactInitials: 'LG',
    contactColor: '#5E6472',
    startTime: '11:42',
    threadTimestamp: 'Today 11:42 AM',
    musicMood: 'dramatic-strings',
    photos: [
      {
        id: 'photo-1',
        label: 'Innocent hall',
        visualPrompt: 'Quiet hallway before chaos',
        isHookClip: true,
        setting: 'indoor',
        skyTop: '#38bdf8',
        groundColor: '#475569',
        accentColor: '#f59e0b',
        heroEmoji: '🐐',
        secondaryEmoji: '🚪',
        shortHeadline: 'Just a small pet',
      },
      {
        id: 'photo-2',
        label: 'Goat on couch',
        visualPrompt: 'Goat sitting casually on living room sofa',
        isHookClip: true,
        setting: 'indoor',
        skyTop: '#38bdf8',
        groundColor: '#475569',
        accentColor: '#ef4444',
        heroEmoji: '🐐',
        secondaryEmoji: '🛋️',
        shortHeadline: 'He likes the sofa',
      },
    ],
    beats: [
      { sender: 'me', kind: 'text', text: 'hey quick question about the pet policy', sfx: 'none', clockDeltaMin: 0 },
      { sender: 'them', kind: 'text', text: 'Cats and small dogs only why?', sfx: 'none', clockDeltaMin: 1 },
      { sender: 'me', kind: 'photo', photoId: 'photo-1', sfx: 'vine-boom', clockDeltaMin: 1 },
      { sender: 'them', kind: 'text', text: 'WAIT IS THAT A GOAT?!', sfx: 'dramatic-hit', clockDeltaMin: 1 },
      { sender: 'me', kind: 'photo', photoId: 'photo-2', sfx: 'vine-boom', clockDeltaMin: 1 },
      { sender: 'them', kind: 'text', text: 'I AM DRIVING OVER RIGHT NOW', sfx: 'dramatic-hit', clockDeltaMin: 1 },
    ],
  };

  const mockPrankClient = {
    interactions: {
      create: async (params: { model: string }) => {
        attemptedModels.push(params.model);
        if (params.model === 'gemini-4-hydrogen') {
          throw new Error('503 gemini-4-hydrogen is currently experiencing high demand, spikes in demand are usually temporary.');
        }
        return { output_text: JSON.stringify(validScript) };
      },
    },
  } as unknown as GoogleGenAI;

  const project = await generatePrankReelProjectWithGemini(
    {
      prompt: 'Pranking my landlord that I adopted a goat inside my apartment',
      format: 'ios-keyboard',
      includeNotification: false,
    },
    mockPrankClient,
    { model: 'gemini-4-hydrogen', retryBaseDelayMs: 0 },
  );

  assert.equal(project.title, 'Pranking My Landlord With A Goat');
  assert.deepEqual(attemptedModels, ['gemini-4-hydrogen', 'gemini-4-hydrogen', 'gemini-helium']);
});

test('does not retry permanent API key errors across fallback models', async () => {
  const attemptedModels: string[] = [];
  const invalidKeyClient: GeminiClientLike = {
    models: {
      generateContent: async (params: { model: string }) => {
        attemptedModels.push(params.model);
        throw new Error('400 API_KEY_INVALID: API key not valid.');
      },
    } as never,
  };

  await assert.rejects(
    () =>
      generateConversationDraftFromPrompt('A prompt with an invalid key.', {
        client: invalidKeyClient,
        retryBaseDelayMs: 0,
      }),
    /API_KEY_INVALID/,
  );
  assert.deepEqual(attemptedModels, ['gemini-4-hydrogen']);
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
