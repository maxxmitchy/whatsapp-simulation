import assert from 'node:assert/strict';
import test from 'node:test';
import { consumeRateLimit } from './rateLimitStore';

type StoredDocument = {
  name: string;
  updateTime: string;
  fields: Record<string, Record<string, unknown>>;
};

test('production rate-limit path uses Firestore transactions and enforces rolling quotas', async () => {
  const envKeys = [
    'FIRESTORE_EMULATOR_HOST',
    'FIREBASE_PROJECT_ID',
    'NODE_ENV',
    'FIRESTORE_EMULATOR_TRANSACTION_FALLBACK',
  ] as const;
  const previousEnv = Object.fromEntries(envKeys.map(key => [key, process.env[key]]));
  const originalFetch = globalThis.fetch;
  const documents = new Map<string, StoredDocument>();
  const transactionReads: string[] = [];
  const commits: Array<{ transaction?: string; writes?: Array<Record<string, unknown>> }> = [];
  let transactionNumber = 0;
  let updateNumber = 0;

  process.env.FIRESTORE_EMULATOR_HOST = '127.0.0.1:8085';
  process.env.FIREBASE_PROJECT_ID = 'demo-rate-limit-unit';
  process.env.NODE_ENV = 'test';
  process.env.FIRESTORE_EMULATOR_TRANSACTION_FALLBACK = 'false';

  const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });

  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const url = new URL(typeof input === 'string' ? input : input instanceof URL ? input.href : input.url);
    const method = init?.method ?? 'GET';

    if (url.pathname.endsWith(':beginTransaction') && method === 'POST') {
      transactionNumber += 1;
      return json({ transaction: 'transaction-' + transactionNumber });
    }

    if (url.pathname.endsWith(':rollback') && method === 'POST') return json({});

    if (url.pathname.endsWith(':commit') && method === 'POST') {
      const payload = JSON.parse(String(init?.body ?? '{}')) as {
        transaction?: string;
        writes?: Array<{
          update?: { name?: string; fields?: Record<string, Record<string, unknown>> };
          currentDocument?: { exists?: boolean; updateTime?: string };
        }>;
      };
      commits.push(payload);
      const write = payload.writes?.[0];
      const name = write?.update?.name;
      if (!payload.transaction || !name || !write?.update?.fields) {
        return json({ error: { message: 'Invalid transaction commit payload.' } }, 400);
      }
      const existing = documents.get(name);
      if (write.currentDocument?.exists === false && existing) {
        return json({ error: { message: 'Document already exists.' } }, 409);
      }
      if (write.currentDocument?.updateTime && write.currentDocument.updateTime !== existing?.updateTime) {
        return json({ error: { message: 'Document update time changed.' } }, 409);
      }
      updateNumber += 1;
      documents.set(name, {
        name,
        updateTime: '2026-12-05T00:00:' + String(updateNumber).padStart(2, '0') + '.000Z',
        fields: write.update.fields,
      });
      return json({ commitTime: '2026-12-05T00:00:00.000Z' });
    }

    if (method === 'GET') {
      const key = url.pathname.replace(/^\/v1\//, '');
      const transaction = url.searchParams.get('transaction');
      assert.ok(transaction, 'production reads must be attached to a Firestore transaction');
      transactionReads.push(transaction);
      const document = documents.get(key);
      if (!document) return json({ error: { message: 'Document not found.' } }, 404);
      return json(document);
    }

    return json({ error: { message: 'Unexpected Firestore request: ' + method + ' ' + url.pathname } }, 500);
  }) as typeof fetch;

  try {
    const uid = 'production-path-unit-user';
    const now = 1_798_000_000_000;
    const attempts = await Promise.all(
      Array.from({ length: 12 }, () => consumeRateLimit(uid, 'generation', 7, 60_000, now)),
    );

    assert.equal(attempts.filter(Boolean).length, 7);
    assert.equal(await consumeRateLimit(uid, 'generation', 7, 60_000, now + 1), false);
    assert.equal(await consumeRateLimit(uid, 'checkout', 3, 600_000, now + 1), true);
    assert.equal(await consumeRateLimit(uid, 'generation', 7, 60_000, now + 60_001), true);
    assert.ok(transactionReads.length >= 14);
    assert.equal(commits.length, 9);
    assert.ok(commits.every(commit => typeof commit.transaction === 'string'));
    assert.ok(commits.every(commit => Array.isArray(commit.writes) && commit.writes.length === 1));
  } finally {
    globalThis.fetch = originalFetch;
    for (const key of envKeys) {
      const value = previousEnv[key];
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
});


test('explicit test-only in-memory adapter enforces per-user rolling limits without Firestore', async () => {
  const envKeys = ['NODE_ENV', 'RATE_LIMIT_IN_MEMORY_TEST_ADAPTER'] as const;
  const previousEnv = Object.fromEntries(envKeys.map(key => [key, process.env[key]]));
  const originalFetch = globalThis.fetch;
  // The Vite-backed API server forces NODE_ENV=development even in E2E.
  // The explicit opt-in must still select the in-memory adapter there.
  process.env.NODE_ENV = 'development';
  process.env.RATE_LIMIT_IN_MEMORY_TEST_ADAPTER = 'true';
  globalThis.fetch = (async () => {
    throw new Error('The in-memory test adapter must not make network requests.');
  }) as typeof fetch;

  try {
    const uid = 'in-memory-rate-limit-' + Math.random().toString(36).slice(2);
    const now = 1_798_000_000_000;
    const attempts = await Promise.all(
      Array.from({ length: 5 }, (_, index) => consumeRateLimit(uid, 'asset-upload', 3, 60_000, now + index)),
    );
    assert.equal(attempts.filter(Boolean).length, 3);
    assert.equal(await consumeRateLimit(uid, 'asset-upload', 3, 60_000, now + 10), false);
    assert.equal(await consumeRateLimit(uid, 'checkout', 1, 60_000, now + 10), true);
    assert.equal(await consumeRateLimit(uid, 'asset-upload', 3, 60_000, now + 60_001), true);
  } finally {
    globalThis.fetch = originalFetch;
    for (const key of envKeys) {
      const value = previousEnv[key];
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
});
