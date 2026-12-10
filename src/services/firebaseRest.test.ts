import assert from 'node:assert/strict';
import test from 'node:test';
import {
  clearFirebaseSession,
  getCachedFirebaseSession,
  restoreFirebaseSession,
  type FirebaseSession,
} from './firebaseRest';

const SESSION_KEY = 'conversation-studio.firebase-session.v1';

function createMemoryStorage() {
  const store = new Map<string, string>();
  return {
    getItem(key: string) {
      return store.has(key) ? store.get(key)! : null;
    },
    setItem(key: string, value: string) {
      store.set(key, String(value));
    },
    removeItem(key: string) {
      store.delete(key);
    },
    clear() {
      store.clear();
    },
  };
}

test('getCachedFirebaseSession synchronously returns a valid stored session without async delay', () => {
  const originalStorage = (globalThis as { sessionStorage?: unknown }).sessionStorage;
  const memoryStorage = createMemoryStorage();
  Object.defineProperty(globalThis, 'sessionStorage', { value: memoryStorage, configurable: true, writable: true });

  try {
    assert.equal(getCachedFirebaseSession(), null);

    const session: FirebaseSession = {
      uid: 'user-123',
      email: 'creator@example.com',
      idToken: 'token-abc',
      refreshToken: 'refresh-xyz',
      expiresAt: Date.now() + 3_600_000,
    };
    memoryStorage.setItem(SESSION_KEY, JSON.stringify(session));

    assert.deepEqual(getCachedFirebaseSession(), session);

    clearFirebaseSession();
    assert.equal(getCachedFirebaseSession(), null);
  } finally {
    if (originalStorage === undefined) {
      delete (globalThis as { sessionStorage?: unknown }).sessionStorage;
    } else {
      Object.defineProperty(globalThis, 'sessionStorage', { value: originalStorage, configurable: true, writable: true });
    }
  }
});

test('getCachedFirebaseSession rejects malformed or incomplete session payloads and restoreFirebaseSession clears them', async () => {
  const originalStorage = (globalThis as { sessionStorage?: unknown }).sessionStorage;
  const memoryStorage = createMemoryStorage();
  Object.defineProperty(globalThis, 'sessionStorage', { value: memoryStorage, configurable: true, writable: true });

  try {
    memoryStorage.setItem(SESSION_KEY, '{not-json');
    assert.equal(getCachedFirebaseSession(), null);
    assert.equal(await restoreFirebaseSession(), null);
    assert.equal(memoryStorage.getItem(SESSION_KEY), null);

    memoryStorage.setItem(SESSION_KEY, JSON.stringify({ uid: 'user-1', refreshToken: 'r' }));
    assert.equal(getCachedFirebaseSession(), null);
    assert.equal(await restoreFirebaseSession(), null);
    assert.equal(memoryStorage.getItem(SESSION_KEY), null);
  } finally {
    if (originalStorage === undefined) {
      delete (globalThis as { sessionStorage?: unknown }).sessionStorage;
    } else {
      Object.defineProperty(globalThis, 'sessionStorage', { value: originalStorage, configurable: true, writable: true });
    }
  }
});
