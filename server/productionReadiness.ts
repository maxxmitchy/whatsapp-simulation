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
  | 'emulator'
  | 'service-account-json'
  | 'credentials-file'
  | 'cloud-run-adc'
  | 'missing';

export interface ProductionPersistenceReadiness {
  ready: boolean;
  nodeEnv: string;
  orchestration: {
    configured: boolean;
    backend: 'postgres' | 'firestore' | 'memory' | 'unconfigured';
    missingEnvVars: string[];
  };
  firestore: {
    configured: boolean;
    backend: 'firestore' | 'memory' | 'unconfigured';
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
 * - Production always requires Firestore.
 * - Explicit PRODUCTION_CHECKPOINT_BACKEND=firestore always selects Firestore.
 * - In development/preview, if the operator supplies a Firebase project ID AND
 *   explicit server credentials (FIREBASE_SERVICE_ACCOUNT_JSON, an existing
 *   GOOGLE_APPLICATION_CREDENTIALS file, or FIRESTORE_EMULATOR_HOST), Firestore
 *   activates automatically without requiring extra override flags.
 */
export function shouldUseFirestoreProductionStore(): boolean {
  const explicit = process.env.PRODUCTION_CHECKPOINT_BACKEND?.trim().toLowerCase();
  if (explicit === 'postgres' || explicit === 'memory') {
    return false;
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
  const checkpointBackend = process.env.PRODUCTION_CHECKPOINT_BACKEND?.trim().toLowerCase();
  const coordinatorBackend = process.env.PRODUCTION_COORDINATOR_BACKEND?.trim().toLowerCase();
  const postgresRequested = checkpointBackend === 'postgres' || coordinatorBackend === 'postgres';
  const postgresSelected = checkpointBackend === 'postgres' && coordinatorBackend === 'postgres';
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

  const useFirestore = !postgresRequested && shouldUseFirestoreProductionStore();
  const firestoreConfigured = useFirestore && firestoreMissing.length === 0;
  const firestoreBackend: 'firestore' | 'memory' | 'unconfigured' =
    checkpointBackend === 'memory' && nodeEnv !== 'production'
      ? 'memory'
      : useFirestore
        ? 'firestore'
        : 'unconfigured';

  const orchestrationMissing: string[] = [];
  if (postgresRequested) {
    if (!postgresSelected) {
      orchestrationMissing.push('PRODUCTION_CHECKPOINT_BACKEND=postgres and PRODUCTION_COORDINATOR_BACKEND=postgres (both must select PostgreSQL)');
    } else if (!process.env.DATABASE_URL?.trim()) {
      orchestrationMissing.push('DATABASE_URL');
    }
  } else if (!firestoreConfigured) {
    orchestrationMissing.push(...firestoreMissing);
  }

  const orchestrationBackend: ProductionPersistenceReadiness['orchestration']['backend'] =
    postgresSelected ? 'postgres' : firestoreConfigured ? 'firestore' : firestoreBackend;

  const postgresConfigured = postgresSelected && Boolean(process.env.DATABASE_URL?.trim());
  const orchestrationConfigured = postgresConfigured || firestoreConfigured;

  const r2Missing = getR2MissingEnvVars();
  const r2Configured = r2Missing.length === 0;

  const missing: string[] = [];
  if (!orchestrationConfigured) {
    const detail = postgresRequested
      ? orchestrationMissing.join(', ')
      : `Firestore checkpoint persistence (set ${orchestrationMissing.join(', ') || 'PRODUCTION_CHECKPOINT_BACKEND=firestore'})`;
    missing.push(detail);
  }
  if (!r2Configured) {
    missing.push(`Cloudflare R2 storage (set ${r2Missing.join(', ')})`);
  }

  const ready = orchestrationConfigured && r2Configured;
  const summary = ready
    ? `${orchestrationBackend === 'postgres' ? 'PostgreSQL' : 'Firestore'} production persistence and Cloudflare R2 are configured.`
    : `Configure ${missing.join(' and ')} before starting a production run.`;

  return {
    ready,
    nodeEnv,
    orchestration: {
      configured: orchestrationConfigured,
      backend: orchestrationBackend,
      missingEnvVars: orchestrationMissing,
    },
    firestore: {
      configured: firestoreConfigured,
      backend: firestoreBackend,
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
 * Runs a live, non-destructive preflight verification of both Firestore checkpoint
 * authentication and Cloudflare R2 connectivity (checking for the pinned Rev 10
 * scene.blend object). Never creates, modifies, or deletes any document or object.
 */
export async function verifyProductionPersistenceConnectivity(): Promise<ProductionConnectivityVerification> {
  const readiness = getProductionPersistenceReadiness();
  const checkedAt = new Date().toISOString();

  let firestoreResult = { ok: false, detail: 'Firestore checkpoint persistence is not configured.' };
  if (readiness.firestore.configured) {
    const targetProject = resolveFirestoreProjectId() ?? 'unknown';
    const sa = parseFirebaseServiceAccountJson();
    try {
      const { fsGetServerRecord } = await import('./exportFirestoreStore');
      await fsGetServerRecord('/serverProductionCheckpoints', '__readiness_probe__');
      firestoreResult = {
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
      firestoreResult = {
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
    ok: firestoreResult.ok && r2Result.ok,
    checkedAt,
    readiness,
    firestore: firestoreResult,
    r2: r2Result,
  };
}
