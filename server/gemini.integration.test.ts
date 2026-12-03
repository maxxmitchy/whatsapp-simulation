import assert from 'node:assert/strict';
import test from 'node:test';
import { GoogleGenAI } from '@google/genai';

const enabled = process.env.RUN_GEMINI_INTEGRATION_TEST === 'true';

test('calls the configured Gemini model and receives valid structured JSON', { skip: !enabled }, async () => {
  assert.ok(process.env.GEMINI_API_KEY, 'Set GEMINI_API_KEY before enabling the Gemini integration test.');
  const client = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY! });
  const response = await client.models.generateContent({
    model: process.env.GEMINI_MODEL ?? 'gemini-3.8-flash',
    contents: 'Return exactly this JSON object and nothing else: {"provider":"gemini","ok":true}',
    config: { responseMimeType: 'application/json', temperature: 0 },
  });
  assert.ok(response.text, 'Gemini should return a response body');
  const parsed = JSON.parse(response.text);
  assert.deepEqual(parsed, { provider: 'gemini', ok: true });
});
