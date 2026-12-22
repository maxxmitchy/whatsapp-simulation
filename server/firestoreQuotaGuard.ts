/**
 * Shared Firestore quota protection, circuit breaker, and subsystem diagnostics.
 *
 * Prevents retry storms when Firestore returns HTTP 429 / RESOURCE_EXHAUSTED by:
 * - Identifying the exact subsystem generating Firestore traffic
 * - Computing exponential backoff with full jitter
 * - Opening a bounded per-subsystem cooldown window on quota exhaustion
 * - Tracking recent read counts and quota events for operational diagnostics
 */

export type FirestoreSubsystem =
  | 'export-worker'
  | 'export-history'
  | 'export-uploads'
  | 'production-worker'
  | 'production-history'
  | 'production-checkpoints'
  | 'motion-ai-recovery'
  | 'export-sse'
  | 'unknown';

export interface FirestoreSubsystemDiagnostics {
  subsystem: FirestoreSubsystem;
  consecutiveErrors: number;
  quotaHits: number;
  totalErrors: number;
  readCount: number;
  coolingDown: boolean;
  cooldownRemainingMs: number;
  nextAllowedAt: string | null;
  lastErrorAt: string | null;
  lastErrorMessage: string | null;
  lastErrorCode: string | null;
}

interface SubsystemState {
  consecutiveErrors: number;
  quotaHits: number;
  totalErrors: number;
  readCount: number;
  nextAllowedAtMs: number;
  lastErrorAtMs: number | null;
  lastErrorMessage: string | null;
  lastErrorCode: string | null;
}

const DEFAULT_QUOTA_BASE_COOLDOWN_MS = 5 * 60 * 1000; // 5 minutes
const DEFAULT_QUOTA_MAX_COOLDOWN_MS = 15 * 60 * 1000; // 15 minutes
const DEFAULT_TRANSIENT_BASE_MS = 4_000;
const DEFAULT_TRANSIENT_MAX_MS = 120_000;

const subsystemStates = new Map<FirestoreSubsystem, SubsystemState>();

function getOrCreateState(subsystem: FirestoreSubsystem): SubsystemState {
  let state = subsystemStates.get(subsystem);
  if (!state) {
    state = {
      consecutiveErrors: 0,
      quotaHits: 0,
      totalErrors: 0,
      readCount: 0,
      nextAllowedAtMs: 0,
      lastErrorAtMs: null,
      lastErrorMessage: null,
      lastErrorCode: null,
    };
    subsystemStates.set(subsystem, state);
  }
  return state;
}

export function isFirestoreQuotaError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const candidate = error as {
    status?: number;
    code?: string | number;
    isQuotaError?: boolean;
    message?: string;
  };
  if (candidate.isQuotaError === true) return true;
  if (candidate.status === 429) return true;
  const code = String(candidate.code ?? '').toUpperCase();
  if (code === 'RESOURCE_EXHAUSTED' || code === '429' || code === '8') return true;
  const msg = String(candidate.message ?? '').toLowerCase();
  return (
    msg.includes('quota exceeded') ||
    msg.includes('resource_exhausted') ||
    msg.includes('too many requests') ||
    msg.includes('firestore quota') ||
    /\b429\b/.test(msg)
  );
}

/**
 * Computes exponential backoff with decorrelated/proportional jitter so multiple
 * workers or tabs never synchronize retry spikes.
 */
export function computeBackoffWithJitter(params: {
  attempt: number;
  baseMs: number;
  maxMs: number;
  jitterRatio?: number;
  random?: () => number;
}): number {
  const attempt = Math.max(1, Math.min(12, Math.floor(params.attempt)));
  const raw = Math.min(params.maxMs, params.baseMs * Math.pow(2, attempt - 1));
  const ratio = Math.max(0, Math.min(0.5, params.jitterRatio ?? 0.25));
  const rand = (params.random ?? Math.random)();
  const minBound = Math.max(250, Math.round(raw * (1 - ratio)));
  const maxBound = Math.min(params.maxMs, Math.round(raw * (1 + ratio)));
  return Math.round(minBound + rand * Math.max(0, maxBound - minBound));
}

export function recordFirestoreRead(subsystem: FirestoreSubsystem, count = 1): void {
  const state = getOrCreateState(subsystem);
  state.readCount += Math.max(0, Math.floor(count));
}

export function recordFirestoreSuccess(subsystem: FirestoreSubsystem): void {
  const state = getOrCreateState(subsystem);
  state.consecutiveErrors = 0;
  state.nextAllowedAtMs = 0;
}

export function recordFirestoreFailure(
  subsystem: FirestoreSubsystem,
  error: unknown,
  options?: {
    nowMs?: number;
    random?: () => number;
    quotaBaseCooldownMs?: number;
    quotaMaxCooldownMs?: number;
    transientBaseMs?: number;
    transientMaxMs?: number;
  },
): {
  isQuota: boolean;
  backoffMs: number;
  nextAllowedAtMs: number;
  attempt: number;
} {
  const now = options?.nowMs ?? Date.now();
  const state = getOrCreateState(subsystem);
  const isQuota = isFirestoreQuotaError(error);

  state.consecutiveErrors = Math.min(state.consecutiveErrors + 1, 10);
  state.totalErrors += 1;
  state.lastErrorAtMs = now;
  state.lastErrorMessage = error instanceof Error ? error.message.slice(0, 300) : String(error).slice(0, 300);
  state.lastErrorCode = isQuota
    ? 'RESOURCE_EXHAUSTED'
    : String((error as { code?: string; status?: number })?.code ?? (error as { status?: number })?.status ?? 'ERROR');

  if (isQuota) {
    state.quotaHits += 1;
  }

  const backoffMs = isQuota
    ? computeBackoffWithJitter({
        attempt: state.consecutiveErrors,
        baseMs: options?.quotaBaseCooldownMs ?? DEFAULT_QUOTA_BASE_COOLDOWN_MS,
        maxMs: options?.quotaMaxCooldownMs ?? DEFAULT_QUOTA_MAX_COOLDOWN_MS,
        jitterRatio: 0.2,
        random: options?.random,
      })
    : computeBackoffWithJitter({
        attempt: state.consecutiveErrors,
        baseMs: options?.transientBaseMs ?? DEFAULT_TRANSIENT_BASE_MS,
        maxMs: options?.transientMaxMs ?? DEFAULT_TRANSIENT_MAX_MS,
        jitterRatio: 0.25,
        random: options?.random,
      });

  state.nextAllowedAtMs = Math.max(state.nextAllowedAtMs, now + backoffMs);
  return {
    isQuota,
    backoffMs,
    nextAllowedAtMs: state.nextAllowedAtMs,
    attempt: state.consecutiveErrors,
  };
}

export function getSubsystemCooldownRemainingMs(subsystem: FirestoreSubsystem, nowMs = Date.now()): number {
  const state = subsystemStates.get(subsystem);
  if (!state) return 0;
  return Math.max(0, state.nextAllowedAtMs - nowMs);
}

export function isSubsystemCoolingDown(subsystem: FirestoreSubsystem, nowMs = Date.now()): boolean {
  return getSubsystemCooldownRemainingMs(subsystem, nowMs) > 0;
}

export function getFirestoreQuotaDiagnostics(nowMs = Date.now()): {
  anyCoolingDown: boolean;
  totalQuotaHits: number;
  subsystems: FirestoreSubsystemDiagnostics[];
} {
  const known: FirestoreSubsystem[] = [
    'export-worker',
    'export-history',
    'export-uploads',
    'production-worker',
    'production-history',
    'production-checkpoints',
    'motion-ai-recovery',
    'export-sse',
  ];
  const keys = new Set<FirestoreSubsystem>([...known, ...subsystemStates.keys()]);
  const subsystems: FirestoreSubsystemDiagnostics[] = [];
  let totalQuotaHits = 0;
  let anyCoolingDown = false;

  for (const subsystem of keys) {
    const state = subsystemStates.get(subsystem);
    const remaining = state ? Math.max(0, state.nextAllowedAtMs - nowMs) : 0;
    const coolingDown = remaining > 0;
    if (coolingDown) anyCoolingDown = true;
    totalQuotaHits += state?.quotaHits ?? 0;
    subsystems.push({
      subsystem,
      consecutiveErrors: state?.consecutiveErrors ?? 0,
      quotaHits: state?.quotaHits ?? 0,
      totalErrors: state?.totalErrors ?? 0,
      readCount: state?.readCount ?? 0,
      coolingDown,
      cooldownRemainingMs: remaining,
      nextAllowedAt: state && state.nextAllowedAtMs > nowMs ? new Date(state.nextAllowedAtMs).toISOString() : null,
      lastErrorAt: state?.lastErrorAtMs ? new Date(state.lastErrorAtMs).toISOString() : null,
      lastErrorMessage: state?.lastErrorMessage ?? null,
      lastErrorCode: state?.lastErrorCode ?? null,
    });
  }

  return { anyCoolingDown, totalQuotaHits, subsystems };
}

export function formatFirestoreQuotaHttpResponse(subsystem: FirestoreSubsystem, error: unknown): {
  status: number;
  body: {
    error: string;
    subsystem: FirestoreSubsystem;
    retryAfterSec: number;
    message: string;
  };
} {
  const result = recordFirestoreFailure(subsystem, error);
  const retryAfterSec = Math.max(5, Math.ceil(result.backoffMs / 1000));
  if (result.isQuota) {
    return {
      status: 429,
      body: {
        error: 'FIRESTORE_QUOTA_EXHAUSTED',
        subsystem,
        retryAfterSec,
        message: `Firestore quota exceeded on subsystem "${subsystem}". Automatic backoff is active for ~${Math.ceil(retryAfterSec / 60)} min; local Motion Studio editing and manifest views remain available.`,
      },
    };
  }
  return {
    status: 503,
    body: {
      error: 'FIRESTORE_UNAVAILABLE',
      subsystem,
      retryAfterSec,
      message: error instanceof Error ? error.message : 'Firestore metadata store is temporarily unavailable.',
    },
  };
}

/** Test-only helper to clear diagnostics between unit test cases. */
export function resetFirestoreQuotaDiagnosticsForTest(): void {
  subsystemStates.clear();
}
