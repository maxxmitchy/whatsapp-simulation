import assert from 'node:assert/strict';
import { gunzipSync, gzipSync } from 'node:zlib';
import { randomUUID } from 'node:crypto';
import test from 'node:test';
import type { MotionAiBrief, MotionAiJobSnapshot } from '../src/lib/motion/motionAiTypes';

test('Firestore Motion AI jobs persist, enforce ownership, and atomically lease a worker', async () => {
  const oldFetch = globalThis.fetch;
  const oldEmulator = process.env.FIRESTORE_EMULATOR_HOST;
  const oldProject = process.env.FIREBASE_PROJECT_ID;
  const oldNodeEnv = process.env.NODE_ENV;
  process.env.FIRESTORE_EMULATOR_HOST = '127.0.0.1:8085';
  process.env.FIREBASE_PROJECT_ID = 'demo-motion-jobs';
  process.env.NODE_ENV = 'test';
  const docs = new Map<string, { name: string; updateTime: string; fields: Record<string, { stringValue?: string }> }>();
  let version = 0;
  let runQueryCount = 0;
  let fullScanCount = 0;
  globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
    const url = new URL(String(input));
    const method = init?.method || 'GET';
    if (method === 'POST' && url.pathname.endsWith(':runQuery')) {
      runQueryCount += 1;
      const body = JSON.parse(String(init?.body || '{}')) as {
        structuredQuery?: {
          from?: Array<{ collectionId?: string }>;
          where?: {
            fieldFilter?: {
              field?: { fieldPath?: string };
              op?: string;
              value?: { stringValue?: string; arrayValue?: { values?: Array<{ stringValue?: string }> } };
            };
          };
          limit?: number;
        };
      };
      const col = body.structuredQuery?.from?.[0]?.collectionId || 'serverMotionAiJobs';
      const filter = body.structuredQuery?.where?.fieldFilter;
      const fieldPath = filter?.field?.fieldPath;
      const op = filter?.op;
      const allowedValues = op === 'IN'
        ? (filter?.value?.arrayValue?.values ?? []).map(v => v.stringValue).filter((v): v is string => typeof v === 'string')
        : filter?.value?.stringValue
          ? [filter.value.stringValue]
          : null;
      const limit = body.structuredQuery?.limit ?? 100;
      const rows = [...docs.entries()]
        .filter(([key]) => key.startsWith(`/${col}/`))
        .map(([, value]) => value)
        .filter(doc => {
          if (!fieldPath || !allowedValues) return true;
          const actual = doc.fields?.[fieldPath]?.stringValue;
          return typeof actual === 'string' && allowedValues.includes(actual);
        })
        .slice(0, limit)
        .map(document => ({ document }));
      return new Response(JSON.stringify(rows), { status: 200 });
    }
    const path = decodeURIComponent(url.pathname.split('/documents')[1] || '');
    const id = `${url.searchParams.get('documentId') ? path.replace(/\/$/, '') + '/' + url.searchParams.get('documentId') : path}`;
    const existing = docs.get(id);
    if (method === 'POST') {
      if (existing) return new Response(JSON.stringify({ error: { message: 'Already exists' } }), { status: 409 });
      const value = JSON.parse(String(init?.body)) as { fields: Record<string, { stringValue?: string }> };
      const doc = { name: id, updateTime: String(++version), fields: value.fields }; docs.set(id, doc);
      return new Response(JSON.stringify(doc), { status: 200 });
    }
    if (method === 'GET' && path === '/serverMotionAiJobs') {
      fullScanCount += 1;
      const documents = [...docs.entries()]
        .filter(([key]) => key.startsWith('/serverMotionAiJobs/'))
        .map(([, value]) => value);
      return new Response(JSON.stringify({ documents }), { status: 200 });
    }
    if (method === 'GET') return existing ? new Response(JSON.stringify(existing), { status: 200 }) : new Response('{}', { status: 404 });
    if (method === 'PATCH') {
      if (!existing) return new Response('{}', { status: 404 });
      const precondition = url.searchParams.get('currentDocument.updateTime');
      if (precondition && precondition !== existing.updateTime) return new Response(JSON.stringify({ error: { message: 'precondition failed' } }), { status: 412 });
      const value = JSON.parse(String(init?.body)) as { fields: Record<string, { stringValue?: string }> };
      const doc = { ...existing, updateTime: String(++version), fields: value.fields }; docs.set(id, doc);
      return new Response(JSON.stringify(doc), { status: 200 });
    }
    return new Response('{}', { status: 405 });
  }) as typeof fetch;

  try {
    const store = await import('./motionAiJobStore');
    const id = `aijob-${randomUUID()}`;
    const now = new Date().toISOString();
    const snapshot: MotionAiJobSnapshot = { id, status: 'queued', progress: 5, stepLabel: 'Queued', completedScenes: 0, totalScenes: 2, failedSceneIndices: [], warnings: [], createdAt: now, updatedAt: now };
    const brief = { prompt: 'Test durable production job' } as MotionAiBrief;
    const job = { userId: 'owner-1', brief, snapshot, workerId: 'worker-a', leaseExpiresAt: null, heartbeatAt: now, retryCount: 0, maxRetries: 3, checkpointSceneIndex: 0, sceneRetryCounts: {}, cancelRequestedAt: null };
    await store.createDurableMotionAiJob(job);
    assert.ok(docs.has(`/serverMotionAiJobs/${id}`));
    const storedPayload = docs.get(`/serverMotionAiJobs/${id}`)!.fields.payload.stringValue!;
    assert.equal(docs.get(`/serverMotionAiJobs/${id}`)!.fields.payloadEncoding.stringValue, 'gzip-base64');
    assert.equal(JSON.parse(gunzipSync(Buffer.from(storedPayload, 'base64')).toString('utf8')).snapshot.id, id);
    assert.equal(await store.getDurableMotionAiJob('intruder', id), null);
    assert.equal((await store.getDurableMotionAiJob('owner-1', id))?.snapshot.status, 'queued');
    assert.ok((await store.listRecoverableDurableMotionAiJobs(10)).some(candidate => candidate.snapshot.id === id));

    const [a, b] = await Promise.all([
      store.claimDurableMotionAiJob('owner-1', id, 'worker-a', 60_000),
      store.claimDurableMotionAiJob('owner-1', id, 'worker-b', 60_000),
    ]);
    assert.equal([a, b].filter(Boolean).length, 1, 'Firestore update-time preconditions must permit only one competing claim');
    const winner = a || b;
    assert.ok(winner?.leaseExpiresAt);
    assert.equal(await store.claimDurableMotionAiJob('intruder', id, 'worker-c', 60_000), null);
    assert.ok(!(await store.listRecoverableDurableMotionAiJobs(10)).some(candidate => candidate.snapshot.id === id));

    // Simulate lease expiry and a new owner claiming the checkpoint. The stale worker
    // must not be able to overwrite the new owner's progress.
    const docPath = `/serverMotionAiJobs/${id}`;
    const doc = docs.get(docPath)!;
    const previous = JSON.parse(gunzipSync(Buffer.from(doc.fields.payload.stringValue!, 'base64')).toString('utf8')) as typeof winner;
    previous!.leaseExpiresAt = new Date(Date.now() - 1_000).toISOString();
    doc.fields.payload.stringValue = gzipSync(Buffer.from(JSON.stringify(previous))).toString('base64');
    doc.updateTime = String(++version);
    const replacement = await store.claimDurableMotionAiJob('owner-1', id, 'worker-new', 60_000);
    assert.ok(replacement, 'A new worker should claim an expired lease');
    await assert.rejects(
      store.updateDurableMotionAiJob({ ...winner!, snapshot: { ...winner!.snapshot, progress: 55, updatedAt: new Date().toISOString() } }),
      /MOTION_AI_JOB_LEASE_LOST/,
      'A stale worker must not overwrite a newer worker checkpoint',
    );

    await Promise.all([
      store.updateDurableMotionAiJob({ ...replacement!, snapshot: { ...replacement!.snapshot, progress: 60, updatedAt: new Date().toISOString() } }),
      store.updateDurableMotionAiJob({ ...replacement!, snapshot: { ...replacement!.snapshot, progress: 65, updatedAt: new Date().toISOString() } }),
    ]);

    const cancelled = await store.requestCancelDurableMotionAiJob('owner-1', id);
    assert.equal(cancelled?.snapshot.status, 'cancelled');
    assert.equal(cancelled?.workerId, null, 'Cancellation immediately revokes the worker lease');
    assert.equal(await store.claimDurableMotionAiJob('owner-1', id, 'worker-d', 60_000), null, 'Cancelled jobs cannot be reclaimed');
    assert.equal((await store.getDurableMotionAiJob('owner-1', id))?.snapshot.status, 'cancelled');
    assert.ok(runQueryCount >= 2, 'Expected indexed :runQuery calls for recoverable Motion AI jobs');
    assert.equal(fullScanCount, 0, 'Expected zero full-collection scans on serverMotionAiJobs');
  } finally {
    globalThis.fetch = oldFetch;
    if (oldEmulator === undefined) delete process.env.FIRESTORE_EMULATOR_HOST; else process.env.FIRESTORE_EMULATOR_HOST = oldEmulator;
    if (oldProject === undefined) delete process.env.FIREBASE_PROJECT_ID; else process.env.FIREBASE_PROJECT_ID = oldProject;
    if (oldNodeEnv === undefined) delete process.env.NODE_ENV; else process.env.NODE_ENV = oldNodeEnv;
  }
});

test('Development preview Motion AI jobs use local SQLite with strict ownership, single-winner leasing, and cancellation lock', async () => {
  const { mkdtempSync, rmSync } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  const { join } = await import('node:path');
  const oldEmulator = process.env.FIRESTORE_EMULATOR_HOST;
  const oldNodeEnv = process.env.NODE_ENV;
  const oldBackend = process.env.MOTION_AI_JOB_STORE_BACKEND;
  const oldDbPath = process.env.MOTION_AI_JOB_DB_PATH;
  const dir = mkdtempSync(join(tmpdir(), 'motion-ai-jobs-test-'));

  delete process.env.FIRESTORE_EMULATOR_HOST;
  delete process.env.MOTION_AI_JOB_STORE_BACKEND;
  process.env.NODE_ENV = 'development';
  process.env.MOTION_AI_JOB_DB_PATH = join(dir, 'jobs.sqlite');

  const store = await import('./motionAiJobStore');
  try {
    assert.equal(store.shouldUseFirestoreMotionAiJobStore(), false);
    const id = `aijob-local-${randomUUID()}`;
    const now = new Date().toISOString();
    const snapshot: MotionAiJobSnapshot = { id, status: 'queued', progress: 5, stepLabel: 'Queued', completedScenes: 0, totalScenes: 2, failedSceneIndices: [], warnings: [], createdAt: now, updatedAt: now };
    const brief = { prompt: 'Test local dev production job' } as MotionAiBrief;
    const job = { userId: 'owner-dev', brief, snapshot, workerId: 'worker-a', leaseExpiresAt: null, heartbeatAt: now, retryCount: 0, maxRetries: 3, checkpointSceneIndex: 0, sceneRetryCounts: {}, cancelRequestedAt: null };

    await store.createDurableMotionAiJob(job);
    assert.equal(await store.getDurableMotionAiJob('intruder', id), null);
    assert.equal((await store.getDurableMotionAiJob('owner-dev', id))?.snapshot.status, 'queued');
    assert.ok((await store.listRecoverableDurableMotionAiJobs(10)).some(candidate => candidate.snapshot.id === id), 'Queued jobs without a lease must be recoverable');

    const [a, b] = await Promise.all([
      store.claimDurableMotionAiJob('owner-dev', id, 'worker-a', 60_000),
      store.claimDurableMotionAiJob('owner-dev', id, 'worker-b', 60_000),
    ]);
    assert.equal([a, b].filter(Boolean).length, 1);
    const winner = a || b;
    assert.ok(winner?.leaseExpiresAt);
    assert.equal(await store.claimDurableMotionAiJob('intruder', id, 'worker-c', 60_000), null);
    assert.ok(!(await store.listRecoverableDurableMotionAiJobs(10)).some(candidate => candidate.snapshot.id === id), 'A live worker lease must keep the job out of the recovery queue');

    const cancelled = await store.requestCancelDurableMotionAiJob('owner-dev', id);
    assert.equal(cancelled?.snapshot.status, 'cancelled');
    assert.equal(cancelled?.workerId, null);
    assert.equal(await store.claimDurableMotionAiJob('owner-dev', id, 'worker-d', 60_000), null);
    assert.equal((await store.getDurableMotionAiJob('owner-dev', id))?.snapshot.status, 'cancelled');

    process.env.NODE_ENV = 'production';
    assert.equal(store.shouldUseFirestoreMotionAiJobStore(), true);
  } finally {
    store.closeLocalMotionAiJobStore();
    rmSync(dir, { recursive: true, force: true });
    if (oldEmulator === undefined) delete process.env.FIRESTORE_EMULATOR_HOST; else process.env.FIRESTORE_EMULATOR_HOST = oldEmulator;
    if (oldNodeEnv === undefined) delete process.env.NODE_ENV; else process.env.NODE_ENV = oldNodeEnv;
    if (oldBackend === undefined) delete process.env.MOTION_AI_JOB_STORE_BACKEND; else process.env.MOTION_AI_JOB_STORE_BACKEND = oldBackend;
    if (oldDbPath === undefined) delete process.env.MOTION_AI_JOB_DB_PATH; else process.env.MOTION_AI_JOB_DB_PATH = oldDbPath;
  }
});
