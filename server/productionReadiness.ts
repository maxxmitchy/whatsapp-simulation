import { existsSync } from 'node:fs';
import { GoogleAuth } from 'google-auth-library';
import {
  LAST_BROADCAST_BLEND_BYTE_LENGTH,
  LAST_BROADCAST_BLEND_OBJECT_KEY,
} from '../src/lib/motion/lastBroadcastProduction';

export interface ParsedServiceAccount {
  client_email: string;
  private_key: string;
  project_id?: string;
}

export type FirestoreCredentialsSource =
  | 'postgres'
  | 'emulator'
  | 'service-account-json'
  | 'credentials-file'
  | 'cloud-run-adc'
  | 'missing';

export interface ProductionPersistenceReadiness {
  ready: boolean;
  nodeEnv: string;
  database: {
    backend: 'postgres' | 'firestore' | 'memory' | 'unconfigured';
    configured: boolean;
    source: 'database-url' | FirestoreCredentialsSource;
    missingEnvVars: string[];
  };
  firestore: {
    configured: boolean;
    backend: 'postgres' | 'firestore' | 'memory' | 'unconfigured';
    projectIdConfigured: boolean;
    credentialsSource: FirestoreCredentialsSource;
    missingEnvVars: string[];
  };
  r2: {
    configured: boolean;
    bucketConfigured: boolean;
    accountOrEndpointConfigured: boolean;
    accessKeyConfigured: boolean;
    secretKeyConfigured: boolean;
    missingEnvVars: string[];
  };
  geminiRequired: false;
  missing: string[];
  summary: string;
}

export interface ProductionConnectivityVerification {
  ok: boolean;
  checkedAt: string;
  readiness: ProductionPersistenceReadiness;
  database: {
    backend: 'postgres' | 'firestore' | 'memory' | 'unconfigured';
    ok: boolean;
    detail: string;
  };
  firestore: {
    ok: boolean;
    detail: string;
  };
  r2: {
    ok: boolean;
    sourceObjectKey: string;
    sourcePresent: boolean;
    contentLength: number | null;
    expectedByteLength: number;
    detail: string;
  };
}

let cachedServiceAccountRaw: string | undefined;
let cachedServiceAccountParsed: ParsedServiceAccount | null = null;
let cachedAuthKey: string | undefined;
let cachedGoogleAuth: GoogleAuth | null = null;

/**
 * Parses inline FIREBASE_SERVICE_ACCOUNT_JSON (raw JSON or base64-encoded JSON)
 * for environments such as AI Studio Secrets, Render, or CI where mounting a
 * service account file at GOOGLE_APPLICATION_CREDENTIALS is inconvenient.
 */
export function parseFirebaseServiceAccountJson(): ParsedServiceAccount | null {
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT_JSON?.trim();
  if (!raw) {
    cachedServiceAccountRaw = undefined;
    cachedServiceAccountParsed = null;
    return null;
  }
  if (raw === cachedServiceAccountRaw) return cachedServiceAccountParsed;

  const candidates = [raw];
  if (!raw.startsWith('{')) {
    try {
      candidates.push(Buffer.from(raw, 'base64').toString('utf8').trim());
    } catch {
      // Ignore invalid base64
    }
  }

  for (const candidate of candidates) {
    try {
      const parsed = JSON.parse(candidate) as Record<string, unknown>;
      const clientEmail = typeof parsed.client_email === 'string' ? parsed.client_email.trim() : '';
      const privateKeyRaw = typeof parsed.private_key === 'string' ? parsed.private_key : '';
      const privateKey = privateKeyRaw.includes('\\n') ? privateKeyRaw.replace(/\\n/g, '\n') : privateKeyRaw;
      const projectId = typeof parsed.project_id === 'string' ? parsed.project_id.trim() : undefined;
      if (clientEmail && privateKey.includes('PRIVATE KEY')) {
        cachedServiceAccountRaw = raw;
        cachedServiceAccountParsed = { client_email: clientEmail, private_key: privateKey, ...(projectId ? { project_id: projectId } : {}) };
        return cachedServiceAccountParsed;
      }
    } catch {
      // Try next candidate
    }
  }

  cachedServiceAccountRaw = raw;
  cachedServiceAccountParsed = null;
  return null;
}

export function resolveFirestoreProjectId(): string | null {
  const explicitFirebase = process.env.FIREBASE_PROJECT_ID?.trim();
  if (explicitFirebase) return explicitFirebase;
  const serviceAccountProject = parseFirebaseServiceAccountJson()?.project_id?.trim();
  if (serviceAccountProject) return serviceAccountProject;
  return process.env.GOOGLE_CLOUD_PROJECT?.trim() || null;
}

export function isPostgresDatabaseConfigured(): boolean {
  return Boolean(process.env.DATABASE_URL?.trim());
}

export type ProductionBackendKind = 'postgres' | 'firestore' | 'memory';

export interface ResolvedProductionBackends {
  coordinator: ProductionBackendKind;
  checkpoints: ProductionBackendKind;
  artifacts: ProductionBackendKind;
}

function parseExplicitBackend(
  envVarName: 'PRODUCTION_COORDINATOR_BACKEND' | 'PRODUCTION_CHECKPOINT_BACKEND' | 'PRODUCTION_ARTIFACT_BACKEND',
): ProductionBackendKind | null {
  const raw = process.env[envVarName]?.trim().toLowerCase();
  if (!raw) return null;
  if (raw === 'postgres' || raw === 'firestore' || raw === 'memory') {
    return raw;
  }
  throw new Error(`UNSUPPORTED_${envVarName}: "${raw}" (expected "postgres", "firestore", or "memory")`);
}

/**
 * Resolves and validates coordinator, checkpoint, and artifact backends together.
 * Fails closed on unrecognized backend names, split-brain combinations (e.g.
 * coordinator=postgres with checkpoints=firestore), or in-memory backends in production.
 */
export function resolveProductionBackends(): ResolvedProductionBackends {
  const explicitCoordinator = parseExplicitBackend('PRODUCTION_COORDINATOR_BACKEND');
  const explicitCheckpoints = parseExplicitBackend('PRODUCTION_CHECKPOINT_BACKEND');
  const explicitArtifacts = parseExplicitBackend('PRODUCTION_ARTIFACT_BACKEND');

  if (process.env.NODE_ENV === 'production') {
    if (explicitCoordinator === 'memory') throw new Error('IN_MEMORY_PRODUCTION_COORDINATOR_FORBIDDEN');
    if (explicitCheckpoints === 'memory') throw new Error('IN_MEMORY_PRODUCTION_CHECKPOINTS_FORBIDDEN');
    if (explicitArtifacts === 'memory') throw new Error('IN_MEMORY_PRODUCTION_ARTIFACTS_FORBIDDEN');
  }

  const explicitNonNull = [
    explicitCoordinator ? { name: 'PRODUCTION_COORDINATOR_BACKEND', value: explicitCoordinator } : null,
    explicitCheckpoints ? { name: 'PRODUCTION_CHECKPOINT_BACKEND', value: explicitCheckpoints } : null,
    explicitArtifacts ? { name: 'PRODUCTION_ARTIFACT_BACKEND', value: explicitArtifacts } : null,
  ].filter((entry): entry is { name: string; value: ProductionBackendKind } => entry !== null);

  const distinctExplicit = new Set(explicitNonNull.map(entry => entry.value));
  if (distinctExplicit.size > 1) {
    const summary = explicitNonNull.map(entry => `${entry.name}=${entry.value}`).join(', ');
    throw new Error(`PRODUCTION_BACKEND_SPLIT_BRAIN: conflicting production backends configured (${summary})`);
  }

  if (distinctExplicit.size === 1) {
    const selected = explicitNonNull[0].value;
    return { coordinator: selected, checkpoints: selected, artifacts: selected };
  }

  if (process.env.NODE_ENV !== 'test' && isPostgresDatabaseConfigured()) {
    return { coordinator: 'postgres', checkpoints: 'postgres', artifacts: 'postgres' };
  }

  if (process.env.NODE_ENV === 'test') {
    return { coordinator: 'memory', checkpoints: 'memory', artifacts: 'memory' };
  }

  const hasProject = Boolean(resolveFirestoreProjectId());
  const creds = getFirestoreCredentialsSource();
  if (process.env.NODE_ENV === 'production' || (hasProject && creds !== 'missing')) {
    return { coordinator: 'firestore', checkpoints: 'firestore', artifacts: 'firestore' };
  }

  return { coordinator: 'memory', checkpoints: 'memory', artifacts: 'memory' };
}

/**
 * Returns true when PostgreSQL should back production orchestration (coordinator,
 * checkpoints, artifact metadata, and rate limits) instead of Firestore.
 */
export function shouldUsePostgresProductionStore(): boolean {
  const coordinatorBackend = process.env.PRODUCTION_COORDINATOR_BACKEND?.trim().toLowerCase();
  const checkpointBackend = process.env.PRODUCTION_CHECKPOINT_BACKEND?.trim().toLowerCase();
  const artifactBackend = process.env.PRODUCTION_ARTIFACT_BACKEND?.trim().toLowerCase();
  if (coordinatorBackend === 'postgres' || checkpointBackend === 'postgres' || artifactBackend === 'postgres') {
    return true;
  }
  if (
    coordinatorBackend === 'firestore' ||
    checkpointBackend === 'firestore' ||
    artifactBackend === 'firestore' ||
    coordinatorBackend === 'memory' ||
    checkpointBackend === 'memory' ||
    artifactBackend === 'memory'
  ) {
    return false;
  }
  if (process.env.NODE_ENV === 'test') {
    return false;
  }
  return isPostgresDatabaseConfigured();
}

export function shouldUsePostgresArtifactStore(): boolean {
  return resolveProductionBackends().artifacts === 'postgres';
}

export function getFirestoreCredentialsSource(): FirestoreCredentialsSource {
  if (process.env.FIRESTORE_EMULATOR_HOST?.trim() && process.env.NODE_ENV !== 'production') {
    return 'emulator';
  }
  if (parseFirebaseServiceAccountJson()) {
    return 'service-account-json';
  }
  const keyFile = process.env.GOOGLE_APPLICATION_CREDENTIALS?.trim();
  if (keyFile && existsSync(keyFile)) {
    return 'credentials-file';
  }
  if (process.env.K_SERVICE?.trim() && process.env.NODE_ENV === 'production') {
    return 'cloud-run-adc';
  }
  return 'missing';
}

export function createFirestoreGoogleAuth(): GoogleAuth {
  const sa = parseFirebaseServiceAccountJson();
  const keyFile = process.env.GOOGLE_APPLICATION_CREDENTIALS?.trim() ?? '';
  const cacheKey = sa ? `sa:${sa.client_email}:${sa.project_id ?? ''}` : `adc:${keyFile}`;
  if (cachedGoogleAuth && cachedAuthKey === cacheKey) return cachedGoogleAuth;

  cachedAuthKey = cacheKey;
  cachedGoogleAuth = sa
    ? new GoogleAuth({
        scopes: ['https://www.googleapis.com/auth/datastore'],
        credentials: {
          client_email: sa.client_email,
          private_key: sa.private_key,
        },
        ...(sa.project_id ? { projectId: sa.project_id } : {}),
      })
    : new GoogleAuth({ scopes: ['https://www.googleapis.com/auth/datastore'] });
  return cachedGoogleAuth;
}

/**
 * Returns true when Firestore should back production orchestration (checkpoints +
 * distributed job coordinator) in the current runtime.
 *
 * - Always false when PostgreSQL is selected (DATABASE_URL or postgres backend flag).
 * - Explicit PRODUCTION_CHECKPOINT_BACKEND=firestore always selects Firestore.
 * - Production without PostgreSQL requires Firestore.
 * - In development/preview without PostgreSQL, supplying a Firebase project ID AND
 *   explicit server credentials activates Firestore automatically.
 */
export function shouldUseFirestoreProductionStore(): boolean {
  if (shouldUsePostgresProductionStore()) {
    return false;
  }
  const explicit = process.env.PRODUCTION_CHECKPOINT_BACKEND?.trim().toLowerCase();
  if (explicit === 'memory') {
    return process.env.NODE_ENV === 'production';
  }
  if (explicit === 'firestore' || process.env.NODE_ENV === 'production') {
    return true;
  }
  if (process.env.NODE_ENV === 'test') {
    return false;
  }
  const hasProject = Boolean(resolveFirestoreProjectId());
  const creds = getFirestoreCredentialsSource();
  return hasProject && creds !== 'missing';
}

export function getR2MissingEnvVars(): string[] {
  const missing: string[] = [];
  if (!process.env.R2_BUCKET_NAME?.trim()) missing.push('R2_BUCKET_NAME');
  if (!process.env.R2_S3_ENDPOINT?.trim() && !process.env.R2_ACCOUNT_ID?.trim()) {
    missing.push('R2_ACCOUNT_ID (or R2_S3_ENDPOINT)');
  }
  if (!process.env.R2_ACCESS_KEY_ID?.trim()) missing.push('R2_ACCESS_KEY_ID');
  if (!process.env.R2_SECRET_ACCESS_KEY?.trim()) missing.push('R2_SECRET_ACCESS_KEY');
  return missing;
}

export function getProductionPersistenceReadiness(): ProductionPersistenceReadiness {
  const nodeEnv = process.env.NODE_ENV || 'development';
  const explicit = process.env.PRODUCTION_CHECKPOINT_BACKEND?.trim().toLowerCase();
  const usePostgres = shouldUsePostgresProductionStore();
  const r2Missing = getR2MissingEnvVars();
  const r2Configured = r2Missing.length === 0;

  if (usePostgres) {
    const postgresMissing = isPostgresDatabaseConfigured() ? [] : ['DATABASE_URL'];
    const postgresConfigured = postgresMissing.length === 0;
    const missing: string[] = [];
    if (!postgresConfigured) {
      missing.push('PostgreSQL persistence (set DATABASE_URL)');
    }
    if (!r2Configured) {
      missing.push(`Cloudflare R2 storage (set ${r2Missing.join(', ')})`);
    }
    const ready = postgresConfigured && r2Configured;
    const summary = ready
      ? 'PostgreSQL production persistence and Cloudflare R2 are configured (zero Firestore reads).'
      : `Configure ${missing.join(' and ')} before starting a production run.`;

    return {
      ready,
      nodeEnv,
      database: {
        backend: 'postgres',
        configured: postgresConfigured,
        source: 'database-url',
        missingEnvVars: postgresMissing,
      },
      firestore: {
        configured: postgresConfigured,
        backend: 'postgres',
        projectIdConfigured: Boolean(resolveFirestoreProjectId()),
        credentialsSource: 'postgres',
        missingEnvVars: postgresMissing,
      },
      r2: {
        configured: r2Configured,
        bucketConfigured: Boolean(process.env.R2_BUCKET_NAME?.trim()),
        accountOrEndpointConfigured: Boolean(process.env.R2_S3_ENDPOINT?.trim() || process.env.R2_ACCOUNT_ID?.trim()),
        accessKeyConfigured: Boolean(process.env.R2_ACCESS_KEY_ID?.trim()),
        secretKeyConfigured: Boolean(process.env.R2_SECRET_ACCESS_KEY?.trim()),
        missingEnvVars: r2Missing,
      },
      geminiRequired: false,
      missing,
      summary,
    };
  }

  const projectId = resolveFirestoreProjectId();
  const credentialsSource = getFirestoreCredentialsSource();

  const firestoreMissing: string[] = [];
  if (!projectId) firestoreMissing.push('FIREBASE_PROJECT_ID');
  if (credentialsSource === 'missing') {
    const keyFile = process.env.GOOGLE_APPLICATION_CREDENTIALS?.trim();
    if (keyFile && !existsSync(keyFile)) {
      firestoreMissing.push(`GOOGLE_APPLICATION_CREDENTIALS (file not found at ${keyFile}; or set FIREBASE_SERVICE_ACCOUNT_JSON)`);
    } else {
      firestoreMissing.push('FIREBASE_SERVICE_ACCOUNT_JSON (or GOOGLE_APPLICATION_CREDENTIALS)');
    }
  }

  const useFirestore = shouldUseFirestoreProductionStore();
  const firestoreConfigured = useFirestore && firestoreMissing.length === 0;
  const backend: 'firestore' | 'memory' | 'unconfigured' =
    explicit === 'memory' && nodeEnv !== 'production'
      ? 'memory'
      : useFirestore
        ? 'firestore'
        : 'unconfigured';

  const missing: string[] = [];
  if (!firestoreConfigured) {
    missing.push(`PostgreSQL (set DATABASE_URL) or Firestore checkpoint persistence (set ${firestoreMissing.length > 0 ? firestoreMissing.join(', ') : 'PRODUCTION_CHECKPOINT_BACKEND=firestore'})`);
  }
  if (!r2Configured) {
    missing.push(`Cloudflare R2 storage (set ${r2Missing.join(', ')})`);
  }

  const ready = firestoreConfigured && r2Configured;
  const summary = ready
    ? 'Firestore checkpoint persistence and Cloudflare R2 are configured.'
    : `Configure ${missing.join(' and ')} before starting a production run.`;

  return {
    ready,
    nodeEnv,
    database: {
      backend,
      configured: firestoreConfigured,
      source: credentialsSource,
      missingEnvVars: firestoreMissing,
    },
    firestore: {
      configured: firestoreConfigured,
      backend,
      projectIdConfigured: Boolean(projectId),
      credentialsSource,
      missingEnvVars: firestoreMissing,
    },
    r2: {
      configured: r2Configured,
      bucketConfigured: Boolean(process.env.R2_BUCKET_NAME?.trim()),
      accountOrEndpointConfigured: Boolean(process.env.R2_S3_ENDPOINT?.trim() || process.env.R2_ACCOUNT_ID?.trim()),
      accessKeyConfigured: Boolean(process.env.R2_ACCESS_KEY_ID?.trim()),
      secretKeyConfigured: Boolean(process.env.R2_SECRET_ACCESS_KEY?.trim()),
      missingEnvVars: r2Missing,
    },
    geminiRequired: false,
    missing,
    summary,
  };
}

/**
 * Runs a live, non-destructive preflight verification of production database
 * connectivity (PostgreSQL or Firestore) and Cloudflare R2 (checking for the
 * pinned Rev 10 scene.blend object).
 */
export async function verifyProductionPersistenceConnectivity(): Promise<ProductionConnectivityVerification> {
  const readiness = getProductionPersistenceReadiness();
  const checkedAt = new Date().toISOString();

  let dbResult = {
    backend: readiness.database.backend,
    ok: false,
    detail: 'Production database persistence is not configured.',
  };

  if (readiness.database.backend === 'postgres') {
    if (!readiness.database.configured) {
      dbResult = {
        backend: 'postgres',
        ok: false,
        detail: 'PostgreSQL backend selected, but DATABASE_URL is missing.',
      };
    } else {
      try {
        const { verifyPostgresProductionConnectivity } = await import('./postgresStore');
        const pgCheck = await verifyPostgresProductionConnectivity();
        dbResult = {
          backend: 'postgres',
          ok: pgCheck.ok,
          detail: pgCheck.detail,
        };
      } catch (error) {
        const err = error as Error;
        dbResult = {
          backend: 'postgres',
          ok: false,
          detail: err.message || 'PostgreSQL connectivity check failed.',
        };
      }
    }
  } else if (readiness.firestore.configured) {
    const targetProject = resolveFirestoreProjectId() ?? 'unknown';
    const sa = parseFirebaseServiceAccountJson();
    try {
      const { fsGetServerRecord } = await import('./exportFirestoreStore');
      await fsGetServerRecord('/serverProductionCheckpoints', '__readiness_probe__');
      dbResult = {
        backend: 'firestore',
        ok: true,
        detail: `Authenticated to Firestore project "${targetProject}" (${readiness.firestore.credentialsSource}) and verified /serverProductionCheckpoints access.`,
      };
    } catch (error) {
      const err = error as Error & { status?: number };
      const mismatchNote = sa?.project_id && sa.project_id !== targetProject
        ? ` Service account belongs to "${sa.project_id}" while FIREBASE_PROJECT_ID is "${targetProject}".`
        : '';
      const iamHint = err.status === 403 || /permission/i.test(err.message)
        ? ` Grant "Cloud Datastore User" (roles/datastore.user) to ${sa?.client_email ?? 'the runtime service account'} on project "${targetProject}".`
        : '';
      dbResult = {
        backend: 'firestore',
        ok: false,
        detail: `${err.message || 'Firestore connectivity probe failed.'}${mismatchNote}${iamHint}`,
      };
    }
  }

  let r2Result: ProductionConnectivityVerification['r2'] = {
    ok: false,
    sourceObjectKey: LAST_BROADCAST_BLEND_OBJECT_KEY,
    sourcePresent: false,
    contentLength: null,
    expectedByteLength: LAST_BROADCAST_BLEND_BYTE_LENGTH,
    detail: 'Cloudflare R2 credentials are not configured.',
  };
  if (readiness.r2.configured) {
    try {
      const { inspectR2Object } = await import('./r2');
      const head = await inspectR2Object(LAST_BROADCAST_BLEND_OBJECT_KEY);
      if (head.ok) {
        const contentLength = Number(head.headers.get('content-length') ?? 0) || null;
        const sizeMatches = contentLength === LAST_BROADCAST_BLEND_BYTE_LENGTH;
        r2Result = {
          ok: sizeMatches,
          sourceObjectKey: LAST_BROADCAST_BLEND_OBJECT_KEY,
          sourcePresent: true,
          contentLength,
          expectedByteLength: LAST_BROADCAST_BLEND_BYTE_LENGTH,
          detail: sizeMatches
            ? `Verified R2 access and pinned Rev 10 scene.blend (${contentLength?.toLocaleString()} B).`
            : `R2 object exists but byte length (${contentLength ?? 'unknown'}) differs from pinned Rev 10 (${LAST_BROADCAST_BLEND_BYTE_LENGTH}).`,
        };
      } else {
        r2Result = {
          ok: false,
          sourceObjectKey: LAST_BROADCAST_BLEND_OBJECT_KEY,
          sourcePresent: false,
          contentLength: null,
          expectedByteLength: LAST_BROADCAST_BLEND_BYTE_LENGTH,
          detail: `R2 bucket reachable (HEAD ${head.status}), but pinned source object "${LAST_BROADCAST_BLEND_OBJECT_KEY}" was not found.`,
        };
      }
    } catch (error) {
      r2Result = {
        ok: false,
        sourceObjectKey: LAST_BROADCAST_BLEND_OBJECT_KEY,
        sourcePresent: false,
        contentLength: null,
        expectedByteLength: LAST_BROADCAST_BLEND_BYTE_LENGTH,
        detail: error instanceof Error ? error.message : 'Cloudflare R2 probe failed.',
      };
    }
  }

  return {
    ok: dbResult.ok && r2Result.ok,
    checkedAt,
    readiness,
    database: dbResult,
    firestore: {
      ok: dbResult.ok,
      detail: dbResult.detail,
    },
    r2: r2Result,
  };
}
