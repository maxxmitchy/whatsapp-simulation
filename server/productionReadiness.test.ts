import assert from 'node:assert/strict';
import test from 'node:test';
import {
  getProductionPersistenceReadiness,
  parseFirebaseServiceAccountJson,
  resolveFirestoreProjectId,
  shouldUseFirestoreProductionStore,
} from './productionReadiness';
import {
  createProductionCheckpointStore,
  FirestoreProductionCheckpointStore,
} from './autonomous/productionCheckpointStore';
import { PostgresProductionCheckpointStore } from './postgresProductionCheckpointStore';
import {
  createDefaultCasStore,
  FirestoreCasStore,
} from './scalability/distributedJobCoordinator';
import { PostgresCasStore } from './postgresStore';
import { isR2Configured } from './exportJobs';

const ENV_KEYS = [
  'NODE_ENV',
  'K_SERVICE',
  'FIREBASE_PROJECT_ID',
  'GOOGLE_CLOUD_PROJECT',
  'FIREBASE_SERVICE_ACCOUNT_JSON',
  'GOOGLE_APPLICATION_CREDENTIALS',
  'FIRESTORE_EMULATOR_HOST',
  'PRODUCTION_CHECKPOINT_BACKEND',
  'PRODUCTION_COORDINATOR_BACKEND',
  'PRODUCTION_ARTIFACT_BACKEND',
  'DATABASE_URL',
  'EXPORT_STORE_BACKEND',
  'R2_ACCOUNT_ID',
  'R2_BUCKET_NAME',
  'R2_ACCESS_KEY_ID',
  'R2_SECRET_ACCESS_KEY',
  'R2_S3_ENDPOINT',
] as const;

function snapshotEnv(): Record<string, string | undefined> {
  const out: Record<string, string | undefined> = {};
  for (const key of ENV_KEYS) out[key] = process.env[key];
  return out;
}

function restoreEnv(saved: Record<string, string | undefined>): void {
  for (const key of ENV_KEYS) {
    if (saved[key] === undefined) delete process.env[key];
    else process.env[key] = saved[key];
  }
}

test('production readiness reports exact missing Firestore and R2 env vars when unconfigured', () => {
  const saved = snapshotEnv();
  try {
    for (const key of ENV_KEYS) delete process.env[key];
    process.env.NODE_ENV = 'development';

    const status = getProductionPersistenceReadiness();
    assert.equal(status.ready, false);
    assert.equal(status.firestore.configured, false);
    assert.equal(status.r2.configured, false);
    assert.equal(status.geminiRequired, false);
    assert.ok(status.firestore.missingEnvVars.includes('FIREBASE_PROJECT_ID'));
    assert.ok(status.r2.missingEnvVars.includes('R2_BUCKET_NAME'));
    assert.ok(status.r2.missingEnvVars.includes('R2_ACCESS_KEY_ID'));
    assert.ok(status.r2.missingEnvVars.includes('R2_SECRET_ACCESS_KEY'));
    assert.throws(() => createProductionCheckpointStore(), /FIRESTORE_PRODUCTION_CHECKPOINT_REQUIRED/);
  } finally {
    restoreEnv(saved);
  }
});

test('PostgreSQL readiness requires matching checkpoint and coordinator selectors plus DATABASE_URL', () => {
  const saved = snapshotEnv();
  try {
    for (const key of ENV_KEYS) delete process.env[key];
    process.env.NODE_ENV = 'production';
    process.env.PRODUCTION_CHECKPOINT_BACKEND = 'postgres';
    process.env.PRODUCTION_COORDINATOR_BACKEND = 'postgres';
    process.env.DATABASE_URL = 'postgresql://motion_studio:test@localhost:5432/motion_studio';
    process.env.R2_ACCOUNT_ID = 'acct';
    process.env.R2_BUCKET_NAME = 'bucket';
    process.env.R2_ACCESS_KEY_ID = 'key';
    process.env.R2_SECRET_ACCESS_KEY = 'secret';

    assert.equal(shouldUseFirestoreProductionStore(), false);
    const status = getProductionPersistenceReadiness();
    assert.equal(status.ready, true);
    assert.equal(status.orchestration.configured, true);
    assert.equal(status.orchestration.backend, 'postgres');
    assert.equal(status.firestore.configured, false);
    assert.equal(status.r2.configured, true);
    assert.ok(createProductionCheckpointStore() instanceof PostgresProductionCheckpointStore);
    assert.ok(createDefaultCasStore() instanceof PostgresCasStore);

    delete process.env.DATABASE_URL;
    const missingDatabase = getProductionPersistenceReadiness();
    assert.equal(missingDatabase.ready, false);
    assert.ok(missingDatabase.orchestration.missingEnvVars.includes('DATABASE_URL'));

    process.env.DATABASE_URL = 'postgresql://motion_studio:test@localhost:5432/motion_studio';
    delete process.env.PRODUCTION_COORDINATOR_BACKEND;
    const mismatched = getProductionPersistenceReadiness();
    assert.equal(mismatched.ready, false);
    assert.ok(mismatched.orchestration.missingEnvVars.some(value => value.includes('PRODUCTION_COORDINATOR_BACKEND=postgres')));
  } finally {
    restoreEnv(saved);
  }
});

test('inline FIREBASE_SERVICE_ACCOUNT_JSON (raw or base64) and trimmed R2 secrets activate Firestore checkpoints & coordinator together', () => {
  const saved = snapshotEnv();
  try {
    for (const key of ENV_KEYS) delete process.env[key];
    process.env.NODE_ENV = 'development';

    const saJson = JSON.stringify({
      project_id: 'conv-studio-prod-26',
      client_email: 'runtime@conv-studio-prod-26.iam.gserviceaccount.com',
      private_key: '-----BEGIN PRIVATE KEY-----\\nMIIE_FAKE_TEST_KEY\\n-----END PRIVATE KEY-----\\n',
    });

    // Base64-encoded service account JSON + trimmed R2 credentials + host GOOGLE_CLOUD_PROJECT
    process.env.GOOGLE_CLOUD_PROJECT = 'host-cloud-run-sandbox';
    process.env.FIREBASE_SERVICE_ACCOUNT_JSON = Buffer.from(saJson, 'utf8').toString('base64');
    process.env.R2_ACCOUNT_ID = '  acct-123  ';
    process.env.R2_BUCKET_NAME = '  last-broadcast-private\n';
    process.env.R2_ACCESS_KEY_ID = ' key-id ';
    process.env.R2_SECRET_ACCESS_KEY = ' secret-key ';

    const parsed = parseFirebaseServiceAccountJson();
    assert.equal(parsed?.project_id, 'conv-studio-prod-26');
    assert.ok(parsed?.private_key.includes('\n'));
    assert.equal(resolveFirestoreProjectId(), 'conv-studio-prod-26');
    assert.equal(shouldUseFirestoreProductionStore(), true);
    assert.equal(isR2Configured(), true);

    const status = getProductionPersistenceReadiness();
    assert.equal(status.ready, true);
    assert.equal(status.firestore.configured, true);
    assert.equal(status.firestore.credentialsSource, 'service-account-json');
    assert.equal(status.r2.configured, true);

    // Both checkpoint store and CAS coordinator consistently select Firestore (zero split-brain)
    assert.ok(createProductionCheckpointStore() instanceof FirestoreProductionCheckpointStore);
    assert.ok(createDefaultCasStore() instanceof FirestoreCasStore);

    // Production still strictly forbids in-memory checkpoints
    process.env.NODE_ENV = 'production';
    process.env.PRODUCTION_CHECKPOINT_BACKEND = 'memory';
    assert.throws(() => createProductionCheckpointStore(), /IN_MEMORY_PRODUCTION_CHECKPOINTS_FORBIDDEN/);
  } finally {
    restoreEnv(saved);
  }
});
