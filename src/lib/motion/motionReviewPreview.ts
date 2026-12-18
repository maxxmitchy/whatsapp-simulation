/**
 * Isolated non-production local review-preview capability for inspecting pending
 * GLTF and HDRI assets in controlled development or QA environments.
 *
 * Security invariants:
 * 1. Unavailable in production builds (`import.meta.env.PROD === true` or `NODE_ENV === 'production'`).
 * 2. Never mutates asset manifests and never creates human approval records (`reviewStatus`, `reviewedBy`, `reviewedAt`).
 * 3. Cannot be forged by plain JSON objects or caller-supplied reviewer strings (guarded by module-private WeakSet).
 * 4. Explicitly allowlisted per asset ID / HDRI slug and strictly refuses `rejected` assets.
 */

export interface MotionLocalReviewPreviewConfig {
  /** Human-readable QA/review reason (never treated as an approval signature). */
  purpose: string;
  /** Pending GLTF asset IDs explicitly permitted for this non-production preview session. */
  allowPendingGltfIds?: readonly string[];
  /** Pending HDRI slugs explicitly permitted for this non-production preview session. */
  allowPendingHdriSlugs?: readonly string[];
}

export interface MotionLocalReviewPreviewSession {
  readonly kind: 'motion-local-review-preview-session';
  readonly purpose: string;
  readonly createdAt: string;
  readonly allowPendingGltfIds: readonly string[];
  readonly allowPendingHdriSlugs: readonly string[];
}

export interface MotionLocalReviewPreviewRuntimeCheck {
  /** Test-only override to simulate production environment in Node unit tests. Cannot weaken a static Vite production build. */
  isProdBuild?: boolean;
  nodeEnv?: string;
}

const VALID_LOCAL_REVIEW_PREVIEW_SESSIONS = new WeakSet<MotionLocalReviewPreviewSession>();
const IDENTIFIER_PATTERN = /^[a-z0-9][a-z0-9._-]{1,79}$/;

function isStaticProductionBuild(): boolean {
  try {
    const metaEnv = (import.meta as ImportMeta & { env?: { PROD?: boolean; MODE?: string } }).env;
    if (metaEnv?.PROD === true) {
      return true;
    }
  } catch {
    // Ignore when import.meta.env is absent under direct Node tsx execution.
  }
  return false;
}

function getProcessNodeEnv(): string | undefined {
  if (typeof process === 'undefined' || !process.env) return undefined;
  return process.env.NODE_ENV;
}

/**
 * Returns true only in non-production development or test runtimes.
 * In a compiled Vite production bundle (`import.meta.env.PROD === true`), this
 * unconditionally returns false and cannot be overridden.
 */
export function isMotionLocalReviewPreviewAvailable(
  runtimeOverride?: MotionLocalReviewPreviewRuntimeCheck,
): boolean {
  if (isStaticProductionBuild()) {
    return false;
  }
  if (runtimeOverride?.isProdBuild === true) {
    return false;
  }
  // A test override may simulate production, but it must never mask the actual
  // process environment. This matters for Node/server runtimes where import.meta.env
  // is not statically replaced by Vite.
  if (getProcessNodeEnv() === 'production' || runtimeOverride?.nodeEnv === 'production') {
    return false;
  }
  return true;
}

/**
 * Mints a non-forgeable, non-production capability token that allows a renderer
 * to inspect explicitly allowlisted `pending` assets without modifying any manifest
 * or fabricating human approval metadata.
 */
export function createMotionLocalReviewPreviewSession(
  config: MotionLocalReviewPreviewConfig,
  runtimeOverride?: MotionLocalReviewPreviewRuntimeCheck,
): MotionLocalReviewPreviewSession {
  if (!isMotionLocalReviewPreviewAvailable(runtimeOverride)) {
    throw new Error(
      'Local review preview is unavailable in production builds. Pending assets must complete human review before production rendering.',
    );
  }

  const purpose = typeof config?.purpose === 'string' ? config.purpose.trim() : '';
  if (purpose.length < 4 || purpose.length > 240) {
    throw new Error('Local review preview requires a concise purpose description (4–240 characters).');
  }

  const normalizeIds = (raw: readonly string[] | undefined, label: string): readonly string[] => {
    if (!raw || raw.length === 0) return Object.freeze([]);
    const unique: string[] = [];
    for (const item of raw) {
      if (typeof item !== 'string' || !IDENTIFIER_PATTERN.test(item.trim())) {
        throw new Error(`Invalid ${label} identifier for local review preview: "${String(item)}".`);
      }
      const trimmed = item.trim();
      if (!unique.includes(trimmed)) unique.push(trimmed);
    }
    return Object.freeze(unique);
  };

  const allowPendingGltfIds = normalizeIds(config.allowPendingGltfIds, 'GLTF asset');
  const allowPendingHdriSlugs = normalizeIds(config.allowPendingHdriSlugs, 'HDRI');

  if (allowPendingGltfIds.length === 0 && allowPendingHdriSlugs.length === 0) {
    throw new Error('Local review preview session must allowlist at least one pending GLTF asset ID or HDRI slug.');
  }

  const session: MotionLocalReviewPreviewSession = Object.freeze({
    kind: 'motion-local-review-preview-session',
    purpose,
    createdAt: new Date().toISOString(),
    allowPendingGltfIds,
    allowPendingHdriSlugs,
  });

  VALID_LOCAL_REVIEW_PREVIEW_SESSIONS.add(session);
  return session;
}

/**
 * Verifies that `session` is a genuine capability token minted in this non-production
 * runtime. Plain objects, cloned objects, and tokens inspected inside production builds
 * always return false.
 */
export function isValidMotionLocalReviewPreviewSession(
  session: unknown,
  runtimeOverride?: MotionLocalReviewPreviewRuntimeCheck,
): session is MotionLocalReviewPreviewSession {
  if (!isMotionLocalReviewPreviewAvailable(runtimeOverride)) return false;
  if (!session || typeof session !== 'object') return false;
  return VALID_LOCAL_REVIEW_PREVIEW_SESSIONS.has(session as MotionLocalReviewPreviewSession);
}

/**
 * Authorizes local preview of a `pending` GLTF manifest ONLY when the session is genuine,
 * the runtime is non-production, the manifest status is strictly `'pending'` (never `'rejected'`),
 * and the asset ID is explicitly allowlisted.
 */
export function canLocalReviewPreviewPendingGltf(
  session: MotionLocalReviewPreviewSession | null | undefined,
  entry: { id: string; reviewStatus: string },
  runtimeOverride?: MotionLocalReviewPreviewRuntimeCheck,
): boolean {
  if (!isValidMotionLocalReviewPreviewSession(session, runtimeOverride)) return false;
  if (entry.reviewStatus !== 'pending') return false;
  return session.allowPendingGltfIds.includes(entry.id);
}

/**
 * Authorizes local preview of a `pending` HDRI manifest ONLY when the session is genuine,
 * the runtime is non-production, the manifest status is strictly `'pending'` (never `'rejected'`),
 * and the HDRI slug is explicitly allowlisted.
 */
export function canLocalReviewPreviewPendingHdri(
  session: MotionLocalReviewPreviewSession | null | undefined,
  entry: { slug: string; reviewStatus: string },
  runtimeOverride?: MotionLocalReviewPreviewRuntimeCheck,
): boolean {
  if (!isValidMotionLocalReviewPreviewSession(session, runtimeOverride)) return false;
  if (entry.reviewStatus !== 'pending') return false;
  return session.allowPendingHdriSlugs.includes(entry.slug);
}
