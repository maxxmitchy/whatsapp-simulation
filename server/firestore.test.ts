import assert from 'node:assert/strict';
import test from 'node:test';
import { createAssetReservation, deletePendingAssetReservation, listAllAssets, type AssetRecord } from './firestore';

const originalFetch = globalThis.fetch;
const originalEmulator = process.env.FIRESTORE_EMULATOR_HOST;
const originalProject = process.env.FIREBASE_PROJECT_ID;
const originalNodeEnv = process.env.NODE_ENV;

function asset(id: string, byteSize: number): AssetRecord {
  return {
    id,
    ownerUid: 'user-123',
    bucketKey: 'users/user-123/' + id + '.png',
    mediaType: 'image/png',
    byteSize,
    status: 'pending',
    createdAt: '2026-12-03T12:00:00.000Z',
    projectRefs: [],
  };
}

test('reserves storage quota transactionally before an upload is issued', async () => {
  process.env.FIRESTORE_EMULATOR_HOST = '127.0.0.1:8085';
  process.env.FIREBASE_PROJECT_ID = 'demo-conversation-studio';
  process.env.NODE_ENV = 'test';
  const requests: Array<{ url: string; method: string; body: string }> = [];
  let transactionCounter = 0;
  let lockToken = '';
  const transactionIds = new Set<string>();

  globalThis.fetch = async (input, init) => {
    const url = String(input);
    const method = init?.method ?? 'GET';
    const body = String(init?.body ?? '');
    requests.push({ url, method, body });

    if (url.includes('/private?documentId=')) return new Response('{}', { status: 200 });
    if (url.endsWith(':beginTransaction')) {
      transactionCounter += 1;
      const id = 'transaction-' + transactionCounter;
      transactionIds.add(id);
      return new Response(JSON.stringify({ transaction: id }), { status: 200 });
    }
    if (url.includes('/private/assetLifecycleLock?transaction=')) {
      return new Response(JSON.stringify({
        name: 'lock',
        fields: {
          lockToken: { stringValue: lockToken },
          expiresAtMs: { integerValue: '0' },
        },
      }), { status: 200 });
    }
    if (url.includes('/private/assetQuota?transaction=') || url.endsWith('/private/assetQuota')) {
      return new Response(JSON.stringify({ name: 'quota', fields: { revision: { integerValue: '0' } } }), { status: 200 });
    }
    if (url.includes('/private/assetRegistry?transaction=') || url.endsWith('/private/assetRegistry')) {
      return new Response(JSON.stringify({ name: 'registry', fields: { revision: { integerValue: '0' } } }), { status: 200 });
    }
    if (url.endsWith(':runQuery')) return new Response('[]', { status: 200 });
    if (url.endsWith(':commit')) {
      const parsed = JSON.parse(body);
      const writes = parsed.writes ?? [];
      const lockWrite = writes.find((write: { update?: { fields?: Record<string, { stringValue?: string }> } }) =>
        write.update?.fields?.lockToken,
      );
      if (lockWrite) lockToken = lockWrite.update.fields.lockToken.stringValue ?? '';
      return new Response('{}', { status: 200 });
    }
    if (url.endsWith(':rollback')) return new Response('{}', { status: 200 });
    throw new Error('Unexpected Firestore request: ' + url);
  };

  try {
    const result = await createAssetReservation(asset('asset-1', 1024), 4096);
    assert.deepEqual(result, { created: true, usedBytes: 0 });
  } finally {
    globalThis.fetch = originalFetch;
    if (originalEmulator === undefined) delete process.env.FIRESTORE_EMULATOR_HOST;
    else process.env.FIRESTORE_EMULATOR_HOST = originalEmulator;
    if (originalProject === undefined) delete process.env.FIREBASE_PROJECT_ID;
    else process.env.FIREBASE_PROJECT_ID = originalProject;
    if (originalNodeEnv === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = originalNodeEnv;
  }

  const reservationCommit = requests.find(request =>
    request.url.endsWith(':commit') && request.body.includes('asset-1'),
  );
  assert.ok(reservationCommit, 'asset and quota reservation must commit together');
  assert.match(reservationCommit.body, /assetQuota/);
  assert.match(reservationCommit.body, /assetRegistry/);
  assert.ok(requests.some(request => request.url.includes('/private/assetLifecycleLock?transaction=')));
  assert.ok(requests.some(request => request.url.endsWith(':runQuery')));
  assert.equal(lockToken, '', 'lease must be released after the protected operation');
});

test('rejects an upload reservation when existing assets would exceed the owner quota', async () => {
  process.env.FIRESTORE_EMULATOR_HOST = '127.0.0.1:8085';
  process.env.FIREBASE_PROJECT_ID = 'demo-conversation-studio';
  process.env.NODE_ENV = 'test';
  const requests: Array<{ url: string; method: string; body: string }> = [];
  let transactionCounter = 0;
  let lockToken = '';

  globalThis.fetch = async (input, init) => {
    const url = String(input);
    const method = init?.method ?? 'GET';
    const body = String(init?.body ?? '');
    requests.push({ url, method, body });
    if (url.includes('/private?documentId=')) return new Response('{}', { status: 200 });
    if (url.endsWith(':beginTransaction')) {
      transactionCounter += 1;
      return new Response(JSON.stringify({ transaction: 'transaction-' + transactionCounter }), { status: 200 });
    }
    if (url.includes('/private/assetLifecycleLock?transaction=')) {
      return new Response(JSON.stringify({ name: 'lock', fields: {
        lockToken: { stringValue: lockToken }, expiresAtMs: { integerValue: '0' },
      } }), { status: 200 });
    }
    if (url.includes('/private/assetQuota?transaction=') || url.endsWith('/private/assetQuota')) {
      return new Response(JSON.stringify({ name: 'quota', fields: { revision: { integerValue: '0' } } }), { status: 200 });
    }
    if (url.includes('/private/assetRegistry?transaction=') || url.endsWith('/private/assetRegistry')) {
      return new Response(JSON.stringify({ name: 'registry', fields: { revision: { integerValue: '0' } } }), { status: 200 });
    }
    if (url.endsWith(':runQuery')) {
      return new Response(JSON.stringify([{
        document: {
          name: 'projects/demo-conversation-studio/databases/(default)/documents/users/user-123/assets/existing',
          fields: {
            ownerUid: { stringValue: 'user-123' },
            bucketKey: { stringValue: 'users/user-123/existing.png' },
            mediaType: { stringValue: 'image/png' },
            byteSize: { integerValue: '3500' },
            status: { stringValue: 'ready' },
            createdAt: { timestampValue: '2026-12-03T11:00:00.000Z' },
            projectRefs: { arrayValue: { values: [] } },
          },
        },
      }]), { status: 200 });
    }
    if (url.endsWith(':commit')) {
      const parsed = JSON.parse(body);
      const lockWrite = (parsed.writes ?? []).find((write: { update?: { fields?: Record<string, { stringValue?: string }> } }) =>
        write.update?.fields?.lockToken,
      );
      if (lockWrite) lockToken = lockWrite.update.fields.lockToken.stringValue ?? '';
      return new Response('{}', { status: 200 });
    }
    if (url.endsWith(':rollback')) return new Response('{}', { status: 200 });
    throw new Error('Unexpected Firestore request: ' + url);
  };

  try {
    const result = await createAssetReservation(asset('asset-2', 1024), 4096);
    assert.deepEqual(result, { created: false, usedBytes: 3500 });
  } finally {
    globalThis.fetch = originalFetch;
    if (originalEmulator === undefined) delete process.env.FIRESTORE_EMULATOR_HOST;
    else process.env.FIRESTORE_EMULATOR_HOST = originalEmulator;
    if (originalProject === undefined) delete process.env.FIREBASE_PROJECT_ID;
    else process.env.FIREBASE_PROJECT_ID = originalProject;
    if (originalNodeEnv === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = originalNodeEnv;
  }

  assert.ok(requests.some(request => request.url.endsWith(':rollback')));
  assert.equal(lockToken, '', 'lease must be released after quota rejection');
});

test('retries a conflicting Firestore quota reservation transaction', async () => {
  process.env.FIRESTORE_EMULATOR_HOST = '127.0.0.1:8085';
  process.env.FIREBASE_PROJECT_ID = 'demo-conversation-studio';
  process.env.NODE_ENV = 'test';
  let transactions = 0;
  let leaseTransactions = 0;
  let quotaCommits = 0;
  let lockToken = '';
  globalThis.fetch = async (input, init) => {
    const url = String(input);
    const body = String(init?.body ?? '');
    if (url.includes('/private?documentId=')) return new Response('{}', { status: 200 });
    if (url.endsWith(':beginTransaction')) {
      transactions += 1;
      return new Response(JSON.stringify({ transaction: 'transaction-' + transactions }), { status: 200 });
    }
    if (url.includes('/private/assetLifecycleLock?transaction=')) {
      leaseTransactions += 1;
      return new Response(JSON.stringify({ name: 'lock', fields: {
        lockToken: { stringValue: lockToken }, expiresAtMs: { integerValue: '0' },
      } }), { status: 200 });
    }
    if (url.includes('/private/assetQuota?transaction=') || url.endsWith('/private/assetQuota')) {
      return new Response(JSON.stringify({ name: 'quota', fields: { revision: { integerValue: '0' } } }), { status: 200 });
    }
    if (url.includes('/private/assetRegistry?transaction=') || url.endsWith('/private/assetRegistry')) {
      return new Response(JSON.stringify({ name: 'registry', fields: { revision: { integerValue: '0' } } }), { status: 200 });
    }
    if (url.endsWith(':runQuery')) return new Response('[]', { status: 200 });
    if (url.endsWith(':commit')) {
      const parsed = JSON.parse(body);
      const writes = parsed.writes ?? [];
      if (writes.some((write: { update?: { name?: string } }) =>
        write.update?.name?.endsWith('/private/assetQuota'),
      )) {
        quotaCommits += 1;
        if (quotaCommits === 1) {
          return new Response(JSON.stringify({ error: { status: 'ABORTED', message: 'Transaction conflict' } }), { status: 409 });
        }
      }
      const lockWrite = writes.find((write: { update?: { fields?: Record<string, { stringValue?: string }> } }) =>
        write.update?.fields?.lockToken,
      );
      if (lockWrite) lockToken = lockWrite.update.fields.lockToken.stringValue ?? '';
      return new Response('{}', { status: 200 });
    }
    if (url.endsWith(':rollback')) return new Response('{}', { status: 200 });
    throw new Error('Unexpected Firestore request: ' + url);
  };

  try {
    const result = await createAssetReservation(asset('asset-retry', 1024), 4096);
    assert.deepEqual(result, { created: true, usedBytes: 0 });
  } finally {
    globalThis.fetch = originalFetch;
    if (originalEmulator === undefined) delete process.env.FIRESTORE_EMULATOR_HOST;
    else process.env.FIRESTORE_EMULATOR_HOST = originalEmulator;
    if (originalProject === undefined) delete process.env.FIREBASE_PROJECT_ID;
    else process.env.FIREBASE_PROJECT_ID = originalProject;
    if (originalNodeEnv === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = originalNodeEnv;
  }

  assert.equal(quotaCommits, 2);
  assert.ok(leaseTransactions >= 2);
  assert.equal(lockToken, '', 'lease must be released after retry success');
});


test('refuses to send production Firestore credentials to an emulator endpoint', async () => {
  const originalEmulator = process.env.FIRESTORE_EMULATOR_HOST;
  const originalNodeEnv = process.env.NODE_ENV;
  const originalFetch = globalThis.fetch;
  process.env.FIRESTORE_EMULATOR_HOST = '127.0.0.1:8085';
  process.env.NODE_ENV = 'production';
  globalThis.fetch = async () => {
    throw new Error('Firestore fetch must not be reached in production emulator guard test.');
  };

  try {
    await assert.rejects(
      () => import('./firestore').then(({ listAssets }) => listAssets('user-123')),
      /FIRESTORE_EMULATOR_FORBIDDEN_IN_PRODUCTION/,
    );
  } finally {
    globalThis.fetch = originalFetch;
    if (originalEmulator === undefined) delete process.env.FIRESTORE_EMULATOR_HOST;
    else process.env.FIRESTORE_EMULATOR_HOST = originalEmulator;
    if (originalNodeEnv === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = originalNodeEnv;
  }
});


test('enumerates assets through a paginated Firestore collection-group query', async () => {
  process.env.FIRESTORE_EMULATOR_HOST = '127.0.0.1:8085';
  process.env.FIREBASE_PROJECT_ID = 'demo-conversation-studio';
  process.env.NODE_ENV = 'test';
  let requestBody = '';
  globalThis.fetch = async (input, init) => {
    assert.ok(String(input).endsWith(':runQuery'));
    requestBody = String(init?.body ?? '');
    return new Response(JSON.stringify([{
      document: {
        name: 'projects/demo-conversation-studio/databases/(default)/documents/users/user-123/assets/asset-list',
        fields: {
          ownerUid: { stringValue: 'user-123' },
          bucketKey: { stringValue: 'users/user-123/asset-list.png' },
          mediaType: { stringValue: 'image/png' },
          byteSize: { integerValue: '1024' },
          status: { stringValue: 'pending' },
          createdAt: { timestampValue: '2026-12-03T12:00:00.000Z' },
          projectRefs: { arrayValue: { values: [] } },
        },
      },
    }]), { status: 200 });
  };

  try {
    const assets = await listAllAssets();
    assert.equal(assets.length, 1);
    assert.equal(assets[0].id, 'asset-list');
    assert.equal(assets[0].ownerUid, 'user-123');
  } finally {
    globalThis.fetch = originalFetch;
    if (originalEmulator === undefined) delete process.env.FIRESTORE_EMULATOR_HOST;
    else process.env.FIRESTORE_EMULATOR_HOST = originalEmulator;
    if (originalProject === undefined) delete process.env.FIREBASE_PROJECT_ID;
    else process.env.FIREBASE_PROJECT_ID = originalProject;
    if (originalNodeEnv === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = originalNodeEnv;
  }

  const query = JSON.parse(requestBody);
  assert.equal(query.structuredQuery.from[0].collectionId, 'assets');
  assert.equal(query.structuredQuery.from[0].allDescendants, true);
  assert.equal(query.structuredQuery.limit, 1000);
});


test('releases only pending asset reservations under the registry transaction', async () => {
  process.env.FIRESTORE_EMULATOR_HOST = '127.0.0.1:8085';
  process.env.FIREBASE_PROJECT_ID = 'demo-conversation-studio';
  process.env.NODE_ENV = 'test';
  const requests: Array<{ url: string; method: string; body: string }> = [];
  globalThis.fetch = async (input, init) => {
    const url = String(input);
    const method = init?.method ?? 'GET';
    requests.push({ url, method, body: String(init?.body ?? '') });
    if (url.endsWith(':beginTransaction')) return new Response(JSON.stringify({ transaction: 'delete-transaction' }), { status: 200 });
    if (url.includes('/assets/asset-pending?transaction=delete-transaction')) return new Response(JSON.stringify({
      name: 'asset-pending',
      fields: { status: { stringValue: 'pending' } },
    }), { status: 200 });
    if (url.includes('/private/assetQuota?transaction=delete-transaction')) return new Response(JSON.stringify({ name: 'assetQuota', fields: { revision: { integerValue: '2' } } }), { status: 200 });
    if (url.includes('/private/assetRegistry?transaction=delete-transaction')) return new Response(JSON.stringify({
      name: 'assetRegistry',
      fields: { revision: { integerValue: '4' } },
    }), { status: 200 });
    if (url.endsWith(':commit')) return new Response('{}', { status: 200 });
    throw new Error('Unexpected Firestore request: ' + url);
  };

  try {
    assert.equal(await deletePendingAssetReservation('user-123', 'asset-pending'), true);
  } finally {
    globalThis.fetch = originalFetch;
    if (originalEmulator === undefined) delete process.env.FIRESTORE_EMULATOR_HOST;
    else process.env.FIRESTORE_EMULATOR_HOST = originalEmulator;
    if (originalProject === undefined) delete process.env.FIREBASE_PROJECT_ID;
    else process.env.FIREBASE_PROJECT_ID = originalProject;
    if (originalNodeEnv === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = originalNodeEnv;
  }

  assert.ok(requests.some(request => request.url.endsWith('/assets/asset-pending?transaction=delete-transaction')));
  assert.ok(requests.some(request => request.url.endsWith('/private/assetQuota?transaction=delete-transaction')));
  assert.ok(requests.some(request => request.url.endsWith('/private/assetRegistry?transaction=delete-transaction')));
  const commit = requests.find(request => request.url.endsWith(':commit'));
  assert.ok(commit);
  const body = JSON.parse(commit.body);
  assert.ok(body.writes.some((write: { delete?: string }) => write.delete?.endsWith('/assets/asset-pending')));
  assert.ok(body.writes.some((write: { update?: { name?: string } }) => write.update?.name?.endsWith('/private/assetRegistry')));
});

test('does not delete a ready asset through pending-reservation cleanup', async () => {
  process.env.FIRESTORE_EMULATOR_HOST = '127.0.0.1:8085';
  process.env.FIREBASE_PROJECT_ID = 'demo-conversation-studio';
  process.env.NODE_ENV = 'test';
  const requests: string[] = [];
  globalThis.fetch = async input => {
    const url = String(input);
    requests.push(url);
    if (url.endsWith(':beginTransaction')) return new Response(JSON.stringify({ transaction: 'ready-transaction' }), { status: 200 });
    if (url.includes('/assets/asset-ready?transaction=ready-transaction')) return new Response(JSON.stringify({
      name: 'asset-ready',
      fields: { status: { stringValue: 'ready' } },
    }), { status: 200 });
    if (url.endsWith(':rollback')) return new Response('{}', { status: 200 });
    throw new Error('Unexpected Firestore request: ' + url);
  };

  try {
    assert.equal(await deletePendingAssetReservation('user-123', 'asset-ready'), false);
  } finally {
    globalThis.fetch = originalFetch;
    if (originalEmulator === undefined) delete process.env.FIRESTORE_EMULATOR_HOST;
    else process.env.FIRESTORE_EMULATOR_HOST = originalEmulator;
    if (originalProject === undefined) delete process.env.FIREBASE_PROJECT_ID;
    else process.env.FIREBASE_PROJECT_ID = originalProject;
    if (originalNodeEnv === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = originalNodeEnv;
  }
  assert.ok(requests.some(url => url.endsWith(':rollback')));
  assert.ok(!requests.some(url => url.endsWith(':commit')));
});
