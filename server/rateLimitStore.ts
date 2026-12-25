import { createFirestoreGoogleAuth, resolveFirestoreProjectId, shouldUsePostgresProductionStore } from './productionReadiness';
import { consumePostgresRateLimit } from './postgresStore';

type FirestoreDocument = {
  name: string;
  updateTime?: string;
  fields?: Record<string, Record<string, unknown>>;
};

function projectId(): string {
  const value = resolveFirestoreProjectId();
  if (!value) throw new Error('FIREBASE_NOT_CONFIGURED');
  return value;
}
function baseUrl(): string {
  const base = process.env.FIRESTORE_EMULATOR_HOST
    ? (process.env.FIRESTORE_EMULATOR_HOST.startsWith('http://') ? process.env.FIRESTORE_EMULATOR_HOST : 'http://' + process.env.FIRESTORE_EMULATOR_HOST)
    : 'https://firestore.googleapis.com';
  return base.replace(/\/+$/, '') + '/v1/projects/' + encodeURIComponent(projectId()) + '/databases/(default)/documents';
}
async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  if (process.env.NODE_ENV === 'production' && process.env.FIRESTORE_EMULATOR_HOST) {
    throw new Error('FIRESTORE_EMULATOR_FORBIDDEN_IN_PRODUCTION');
  }
  let authorization = 'Bearer owner';
  if (!(process.env.FIRESTORE_EMULATOR_HOST && process.env.NODE_ENV !== 'production')) {
    const client = await createFirestoreGoogleAuth().getClient();
    const token = await client.getAccessToken();
    if (!token.token) throw new Error('FIRESTORE_SERVICE_IDENTITY_UNAVAILABLE');
    authorization = 'Bearer ' + token.token;
  }
  const response = await fetch(baseUrl() + path, {
    ...init,
    headers: { Authorization: authorization, 'Content-Type': 'application/json', ...init.headers },
    signal: init.signal ?? AbortSignal.timeout(15_000),
  });
  if (!response.ok) {
    const body = await response.text().catch(() => '');
    let message = '';
    try {
      const parsed = JSON.parse(body) as { error?: { message?: string } };
      message = parsed.error?.message ?? '';
    } catch { /* Preserve non-JSON emulator or proxy responses below. */ }
    const error = new Error(message || 'Rate-limit storage request failed (' + response.status + '): ' + body.slice(0, 500));
    Object.assign(error, { status: response.status });
    throw error;
  }
  if (response.status === 204 || init.method === 'DELETE') return null as T;
  const raw = await response.text();
  return (raw ? JSON.parse(raw) : null) as T;
}
function rateLimitPath(uid: string, scope: string): string {
  return '/users/' + encodeURIComponent(uid) + '/private/apiRateLimit_' + scope;
}
function resourceName(path: string): string {
  return 'projects/' + projectId() + '/databases/(default)/documents' + path;
}
function readTimestamps(document: FirestoreDocument | null): number[] {
  const values = document?.fields?.timestamps?.arrayValue as { values?: Array<{ integerValue?: string | number }> } | undefined;
  return (values?.values ?? []).flatMap(value => {
    const timestamp = Number(value.integerValue);
    return Number.isSafeInteger(timestamp) && timestamp > 0 ? [timestamp] : [];
  });
}
async function getDocument(path: string, transaction: string): Promise<FirestoreDocument | null> {
  try {
    return await request<FirestoreDocument>(path + '?transaction=' + encodeURIComponent(transaction));
  } catch (error) {
    if (error instanceof Error && (error as Error & { status?: number }).status === 404) return null;
    throw error;
  }
}
async function rollback(transaction: string): Promise<void> {
  await request(':rollback', { method: 'POST', body: JSON.stringify({ transaction }) }).catch(() => undefined);
}

// Bound transaction pressure from a single Node process. Firestore remains the
// source of truth; this is admission control, not a local quota or counter.
// Emulator-only adapter: the REST emulator does not reliably support transactional reads.
// Production continues to use Firestore transactions across all instances.

const emulatorRateLimitLocks = new Map<string, Promise<void>>();

function isRateLimitEmulatorTest(): boolean {
  return process.env.NODE_ENV === 'test' &&
    process.env.FIRESTORE_EMULATOR_TRANSACTION_FALLBACK === 'true' &&
    Boolean(process.env.FIRESTORE_EMULATOR_HOST);
}

const inMemoryTestRateLimits = new Map<string, number[]>();

function isInMemoryRateLimitTestAdapter(): boolean {
  // The opt-in flag is set only on Playwright's isolated API server. That
  // server deliberately runs in development mode, so gate on non-production
  // rather than NODE_ENV=test. Never permit this adapter in production.
  return process.env.NODE_ENV !== 'production' &&
    process.env.RATE_LIMIT_IN_MEMORY_TEST_ADAPTER === 'true';
}

function consumeRateLimitInMemoryTest(
  uid: string,
  scope: string,
  limit: number,
  windowMs: number,
  now: number,
): boolean {
  const key = uid + ':' + scope;
  const recent = (inMemoryTestRateLimits.get(key) ?? [])
    .filter(timestamp => timestamp > now - windowMs && timestamp <= now);
  if (recent.length >= limit) {
    inMemoryTestRateLimits.set(key, recent);
    return false;
  }
  recent.push(now);
  inMemoryTestRateLimits.set(key, recent);
  return true;
}

async function withRateLimitEmulatorLock<T>(key: string, operation: () => Promise<T>): Promise<T> {
  const previous = emulatorRateLimitLocks.get(key) ?? Promise.resolve();
  let release!: () => void;
  const current = new Promise<void>(resolve => { release = resolve; });
  emulatorRateLimitLocks.set(key, current);
  await previous;
  try { return await operation(); }
  finally {
    release();
    if (emulatorRateLimitLocks.get(key) === current) emulatorRateLimitLocks.delete(key);
  }
}

async function consumeRateLimitInEmulator(path: string, limit: number, windowMs: number, now: number): Promise<boolean> {
  for (let attempt = 0; attempt < 4; attempt += 1) {
    const document = await request<FirestoreDocument>(path).catch(error => {
      if (error instanceof Error && (error as Error & { status?: number }).status === 404) return null;
      throw error;
    });
    const recent = readTimestamps(document).filter(timestamp => timestamp > now - windowMs && timestamp <= now);
    if (recent.length >= limit) return false;
    recent.push(now);
    const fields = {
      timestamps: { arrayValue: { values: recent.map(timestamp => ({ integerValue: String(timestamp) })) } },
      updatedAt: { timestampValue: new Date(now).toISOString() },
    };
    const write = {
      update: { name: resourceName(path), fields },
      updateMask: { fieldPaths: ['timestamps', 'updatedAt'] },
      ...(document?.updateTime ? { currentDocument: { updateTime: document.updateTime } } : { currentDocument: { exists: false } }),
    };
    try {
      await request(':commit', { method: 'POST', body: JSON.stringify({ writes: [write] }) });
      return true;
    } catch (error) {
      const status = error instanceof Error ? (error as Error & { status?: number }).status : undefined;
      if (status === 409 && attempt < 3) continue;
      throw error;
    }
  }
  throw new Error('RATE_LIMIT_EMULATOR_CONFLICT');
}

const MAX_IN_FLIGHT_RATE_LIMIT_TRANSACTIONS = 1;
let inFlightRateLimitTransactions = 0;
const rateLimitTransactionWaiters: Array<() => void> = [];

async function acquireRateLimitTransactionSlot(): Promise<() => void> {
  if (inFlightRateLimitTransactions >= MAX_IN_FLIGHT_RATE_LIMIT_TRANSACTIONS) {
    // The releasing caller transfers its permit directly to this waiter.
    await new Promise<void>(resolve => rateLimitTransactionWaiters.push(resolve));
  } else {
    inFlightRateLimitTransactions += 1;
  }
  let released = false;
  return () => {
    if (released) return;
    released = true;
    const next = rateLimitTransactionWaiters.shift();
    if (next) next();
    else inFlightRateLimitTransactions -= 1;
  };
}

/**
 * Atomically enforces a per-user rolling-window limit across API instances.
 * Fail closed when Firestore cannot be reached: callers must not silently
 * fall back to an instance-local counter in production.
 */
export async function consumeRateLimit(
  uid: string,
  scope: 'generation' | 'checkout' | 'asset-upload' | 'mp4-export' | 'chromium-browser-render',
  limit: number,
  windowMs: number,
  now = Date.now(),
): Promise<boolean> {
  if (!uid || uid.length > 128 || !Number.isSafeInteger(limit) || limit < 1 ||
      !Number.isSafeInteger(windowMs) || windowMs < 1 || !Number.isSafeInteger(now) || now < 1) {
    throw new Error('INVALID_RATE_LIMIT_ARGUMENTS');
  }
  if (isInMemoryRateLimitTestAdapter()) {
    return consumeRateLimitInMemoryTest(uid, scope, limit, windowMs, now);
  }
  const explicitRateLimitBackend = process.env.RATE_LIMIT_BACKEND?.trim().toLowerCase();
  if (
    explicitRateLimitBackend === 'postgres' ||
    (explicitRateLimitBackend !== 'firestore' && shouldUsePostgresProductionStore())
  ) {
    return consumePostgresRateLimit(uid, scope, limit, windowMs, now);
  }
  const path = rateLimitPath(uid, scope);
  if (isRateLimitEmulatorTest()) {
    return withRateLimitEmulatorLock(uid + ':' + scope, () => consumeRateLimitInEmulator(path, limit, windowMs, now));
  }
  const releaseSlot = await acquireRateLimitTransactionSlot();
  try {
    for (let attempt = 0; attempt < 5; attempt += 1) {
    const transactionResult = await request<{ transaction: string }>(':beginTransaction', {
      method: 'POST', body: JSON.stringify({ options: { readWrite: {} } }),
    });
    const transaction = transactionResult.transaction;
    let commitStarted = false;
    try {
      const document = await getDocument(path, transaction);
      const cutoff = now - windowMs;
      const recent = readTimestamps(document).filter(timestamp => timestamp > cutoff && timestamp <= now);
      if (recent.length >= limit) {
        await rollback(transaction);
        return false;
      }
      recent.push(now);
      const fields = {
        timestamps: { arrayValue: { values: recent.map(timestamp => ({ integerValue: String(timestamp) })) } },
        updatedAt: { timestampValue: new Date(now).toISOString() },
      };
      const write = {
        update: { name: resourceName(path), fields },
        updateMask: { fieldPaths: ['timestamps', 'updatedAt'] },
        ...(document?.updateTime ? { currentDocument: { updateTime: document.updateTime } } : { currentDocument: { exists: false } }),
      };
      commitStarted = true;
      await request(':commit', { method: 'POST', body: JSON.stringify({ transaction, writes: [write] }) });
      return true;
    } catch (error) {
      await rollback(transaction);
      const status = error instanceof Error ? (error as Error & { status?: number }).status : undefined;
      // Firestore's REST emulator can reset a connection while many transactions
      // contend on the same document. Retry only before commit: retrying an
      // ambiguous commit could consume quota twice if the server applied it.
      const transientReadFailure = !commitStarted && error instanceof TypeError;
      if ((status === 409 || status === 404 || transientReadFailure) && attempt < 4) {
        // Back off more generously: simultaneous retries otherwise recreate the
        // same burst that caused transient emulator/Firestore transport failures.
        await new Promise(resolve => setTimeout(resolve, 100 * (2 ** attempt)));
        continue;
      }
      throw error;
    }
    }
    throw new Error('RATE_LIMIT_TRANSACTION_CONFLICT');
  } finally {
    releaseSlot();
  }
}
