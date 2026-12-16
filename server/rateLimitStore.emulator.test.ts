import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import test from 'node:test';
import { consumeRateLimit } from './rateLimitStore';

const enabled = process.env.RUN_RATE_LIMIT_FIRESTORE_EMULATOR_TEST === 'true';

test('Firestore rate limits are atomic across concurrent callers and isolated by scope', { skip: !enabled, timeout: 45_000 }, async () => {
  const original = { host: process.env.FIRESTORE_EMULATOR_HOST, project: process.env.FIREBASE_PROJECT_ID, nodeEnv: process.env.NODE_ENV };
  process.env.FIRESTORE_EMULATOR_HOST = process.env.FIRESTORE_EMULATOR_HOST || '127.0.0.1:8085';
  process.env.FIREBASE_PROJECT_ID = process.env.FIREBASE_PROJECT_ID || 'demo-conversation-studio';
  process.env.NODE_ENV = 'test';
  const uid = 'rate-limit-emulator-' + randomUUID();
  const base = process.env.FIRESTORE_EMULATOR_HOST.startsWith('http://') ? process.env.FIRESTORE_EMULATOR_HOST : 'http://' + process.env.FIRESTORE_EMULATOR_HOST;
  const docs = base.replace(/\/+$/, '') + '/v1/projects/' + process.env.FIREBASE_PROJECT_ID + '/databases/(default)/documents';
  const remove = async (scope: string) => fetch(docs + '/users/' + uid + '/private/apiRateLimit_' + scope, { method: 'DELETE' }).catch(() => undefined);
  try {
    const now = Date.now();
    // Exercise the same shared Firestore transaction path with enough concurrent
    // calls to exceed the configured quota while avoiding unnecessary emulator
    // connection pressure from dozens of simultaneous transactions.
    const attempts = await Promise.all(Array.from({ length: 12 }, () => consumeRateLimit(uid, 'generation', 7, 60_000, now)));
    assert.equal(attempts.filter(Boolean).length, 7);
    assert.equal(await consumeRateLimit(uid, 'generation', 7, 60_000, now + 1), false);
    assert.equal(await consumeRateLimit(uid, 'checkout', 3, 600_000, now + 1), true);
    assert.equal(await consumeRateLimit(uid, 'asset-upload', 10, 60_000, now + 2), true);
    assert.equal(await consumeRateLimit(uid, 'asset-upload', 10, 60_000, now + 3), true);
    assert.equal(await consumeRateLimit(uid, 'generation', 7, 60_000, now + 60_001), true);
  } finally {
    await Promise.all(['generation', 'checkout', 'asset-upload'].map(remove));
    if (original.host === undefined) delete process.env.FIRESTORE_EMULATOR_HOST; else process.env.FIRESTORE_EMULATOR_HOST = original.host;
    if (original.project === undefined) delete process.env.FIREBASE_PROJECT_ID; else process.env.FIREBASE_PROJECT_ID = original.project;
    if (original.nodeEnv === undefined) delete process.env.NODE_ENV; else process.env.NODE_ENV = original.nodeEnv;
  }
});
