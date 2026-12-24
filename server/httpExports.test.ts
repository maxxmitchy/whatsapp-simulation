import assert from 'node:assert/strict';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { createBlankMotionProject } from '../src/lib/motion/motionTemplates';
import { app } from './index';
import { getExportDb } from './exportStore';

function createEmulatorJwt(uid: string, projectId: string, email = `${uid}@example.com`): string {
  const header = Buffer.from(JSON.stringify({ alg: 'none', typ: 'JWT' })).toString('base64url');
  const payload = Buffer.from(JSON.stringify({
    sub: uid,
    aud: projectId,
    iss: `https://securetoken.google.com/${projectId}`,
    exp: Math.floor(Date.now() / 1000) + 3600,
    email,
  })).toString('base64url');
  return `${header}.${payload}.`;
}

async function startTestHttpServer(): Promise<{ server: Server; baseUrl: string }> {
  const server = createServer(app);
  await new Promise<void>((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => resolve());
  });
  const addr = server.address() as AddressInfo;
  return { server, baseUrl: `http://127.0.0.1:${addr.port}` };
}

test('HTTP & CORS regression suite: >32KB Motion payloads, PATCH/X-Upload-Offset preflight, auth & ownership', async () => {
  const sandbox = await mkdtemp(join(tmpdir(), 'http-exports-test-'));
  const prevEnv = {
    NODE_ENV: process.env.NODE_ENV,
    FIREBASE_PROJECT_ID: process.env.FIREBASE_PROJECT_ID,
    FIREBASE_AUTH_EMULATOR_HOST: process.env.FIREBASE_AUTH_EMULATOR_HOST,
    ALLOWED_ORIGINS: process.env.ALLOWED_ORIGINS,
    EXPORT_STORE_DB_PATH: process.env.EXPORT_STORE_DB_PATH,
    EXPORT_DATA_DIR: process.env.EXPORT_DATA_DIR,
    R2_BUCKET_NAME: process.env.R2_BUCKET_NAME,
    EXPORT_STORE_BACKEND: process.env.EXPORT_STORE_BACKEND,
  };

  process.env.NODE_ENV = 'test';
  process.env.FIREBASE_PROJECT_ID = 'demo-http-audit';
  process.env.FIREBASE_AUTH_EMULATOR_HOST = '127.0.0.1:9099';
  process.env.ALLOWED_ORIGINS = 'https://studio-frontend.example.com';
  process.env.EXPORT_STORE_DB_PATH = join(sandbox, 'exports.sqlite');
  process.env.EXPORT_DATA_DIR = join(sandbox, 'vault');
  // Keep this HTTP regression test hermetic even when a developer's shell or
  // .env selects Firestore for local/hosted development.
  process.env.EXPORT_STORE_BACKEND = 'sqlite';
  delete process.env.R2_BUCKET_NAME;
  getExportDb(process.env.EXPORT_STORE_DB_PATH);

  const { server, baseUrl } = await startTestHttpServer();
  const tokenA = createEmulatorJwt('http-user-a', 'demo-http-audit');
  const tokenB = createEmulatorJwt('http-user-b', 'demo-http-audit');

  try {
    // 1. CORS preflight for PATCH /api/export-uploads/:id from allowed origin
    const preflightAllowed = await fetch(`${baseUrl}/api/export-uploads/00000000-0000-4000-8000-000000000001`, {
      method: 'OPTIONS',
      headers: {
        Origin: 'https://studio-frontend.example.com',
        'Access-Control-Request-Method': 'PATCH',
        'Access-Control-Request-Headers': 'Authorization, Content-Type, X-Upload-Offset',
      },
    });
    assert.equal(preflightAllowed.status, 204);
    assert.equal(preflightAllowed.headers.get('access-control-allow-origin'), 'https://studio-frontend.example.com');
    const allowedMethods = preflightAllowed.headers.get('access-control-allow-methods') ?? '';
    const allowedHeaders = preflightAllowed.headers.get('access-control-allow-headers') ?? '';
    assert.match(allowedMethods, /\bPATCH\b/);
    assert.match(allowedHeaders, /\bX-Upload-Offset\b/);

    // 2. Disallowed origin must NOT receive Access-Control-Allow-Origin
    const preflightBlocked = await fetch(`${baseUrl}/api/export-uploads/00000000-0000-4000-8000-000000000001`, {
      method: 'OPTIONS',
      headers: {
        Origin: 'https://evil-attacker.example.net',
        'Access-Control-Request-Method': 'PATCH',
      },
    });
    assert.equal(preflightBlocked.status, 204);
    assert.equal(preflightBlocked.headers.get('access-control-allow-origin'), null);

    // 3. Unauthenticated request is rejected with 401
    const unauthRes = await fetch(`${baseUrl}/api/export-jobs/motion`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ project: createBlankMotionProject('unauth-1'), bitrateMbps: 12 }),
    });
    assert.equal(unauthRes.status, 401);

    // 4. Valid Motion project JSON > 32 KB (approx ~65 KB) MUST succeed (202), NOT fail with 413
    const largeProject = createBlankMotionProject('http-large-motion-1');
    largeProject.title = 'Large Multi-Layer Project';
    largeProject.width = 640;
    largeProject.height = 360;
    largeProject.fps = 24;
    largeProject.scenes[0].durationMs = 1000;
    for (let i = 0; i < 55; i += 1) {
      largeProject.scenes[0].layers.push({
        id: `layer-pad-${i}`,
        name: `Headline Block ${i} Documentary Segment`,
        kind: 'text',
        startMs: 0,
        endMs: 1000,
        zIndex: i + 1,
        visible: true,
        locked: false,
        x: 50,
        y: 50,
        width: 40,
        height: 10,
        anchorX: 0.5,
        anchorY: 0.5,
        rotation: 0,
        scaleX: 1,
        scaleY: 1,
        opacity: 0.9,
        color: '#f8fafc',
        backgroundColor: 'transparent',
        borderColor: 'transparent',
        borderWidth: 0,
        borderRadius: 0,
        shadow: { enabled: false, color: 'rgba(15, 23, 42, 0.35)', blur: 12, offsetX: 0, offsetY: 6 },
        blur: 0,
        blendMode: 'source-over',
        mask: 'none',
        clipOverflow: false,
        tracks: [
          {
            id: `tr-${i}`,
            property: 'x',
            keyframes: [
              { id: `kf-${i}-a`, timeMs: 0, value: 45, easing: 'ease-out' },
              { id: `kf-${i}-b`, timeMs: 1000, value: 55, easing: 'ease-out' },
            ],
          },
        ],
        textConfig: {
          content: `Segment ${i}: ${'Lorem ipsum dolor sit amet '.repeat(12)}`,
          fontSize: 28,
          fontWeight: 700,
          fontFamily: 'sans',
          align: 'center',
          letterSpacing: 0,
          lineHeight: 1.2,
          revealMode: 'none',
          uppercase: false,
        },
      });
    }
    const largeBody = JSON.stringify({
      project: largeProject,
      bitrateMbps: 12,
      idempotencyKey: 'http-large-idem-1',
    });
    assert.ok(Buffer.byteLength(largeBody, 'utf8') > 45_000, 'Test fixture must exceed the 32 KB global limit');

    const motionRes = await fetch(`${baseUrl}/api/export-jobs/motion`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${tokenA}`,
        'Content-Type': 'application/json',
        Origin: 'https://studio-frontend.example.com',
      },
      body: largeBody,
    });
    assert.equal(motionRes.status, 202, `Expected 202 for >32KB Motion project, got ${motionRes.status}: ${await motionRes.clone().text()}`);
    assert.equal(motionRes.headers.get('access-control-allow-origin'), 'https://studio-frontend.example.com');
    const motionJson = await motionRes.json() as { job: { jobId: string; status: string } };
    assert.ok(motionJson.job.jobId);

    // 5. Ownership isolation on job read & cancel: user B gets 404
    const jobOtherUser = await fetch(`${baseUrl}/api/export-jobs/${motionJson.job.jobId}`, {
      headers: { Authorization: `Bearer ${tokenB}` },
    });
    assert.equal(jobOtherUser.status, 404);

    const cancelOtherUser = await fetch(`${baseUrl}/api/export-jobs/${motionJson.job.jobId}/cancel`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${tokenB}` },
    });
    assert.equal(cancelOtherUser.status, 404);

    // Cancel as owner so background worker finishes cleanly
    const cancelOwner = await fetch(`${baseUrl}/api/export-jobs/${motionJson.job.jobId}/cancel`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${tokenA}` },
    });
    assert.equal(cancelOwner.status, 200);

    // 6. Oversized payload (> 4 MB) must be rejected cleanly with JSON 413
    const hugeBody = JSON.stringify({ project: { title: 'x'.repeat(4_500_000) } });
    const hugeRes = await fetch(`${baseUrl}/api/export-jobs/motion`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${tokenA}`,
        'Content-Type': 'application/json',
      },
      body: hugeBody,
    });
    assert.equal(hugeRes.status, 413);
    const hugeErr = await hugeRes.json() as { error: string };
    assert.equal(hugeErr.error, 'PAYLOAD_TOO_LARGE');

    // 7. Resumable upload over HTTP: create, valid PATCH, bad offset (400/409), cross-user PATCH (404), abort
    const fakeWebm = Buffer.concat([Buffer.from([0x1a, 0x45, 0xdf, 0xa3]), Buffer.alloc(1024, 0x42)]);
    const createUploadRes = await fetch(`${baseUrl}/api/export-uploads`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${tokenA}`,
        'Content-Type': 'application/json',
        Origin: 'https://studio-frontend.example.com',
      },
      body: JSON.stringify({
        projectId: 'proj-http-upload',
        projectTitle: 'HTTP Upload Test',
        studio: 'motion',
        bitrateMbps: 12,
        totalBytes: fakeWebm.length,
        expectedDurationSec: 2,
      }),
    });
    assert.equal(createUploadRes.status, 201);
    const { upload } = await createUploadRes.json() as { upload: { uploadId: string; receivedBytes: number } };
    assert.equal(upload.receivedBytes, 0);

    // Missing/invalid X-Upload-Offset -> 400
    const badHeaderPatch = await fetch(`${baseUrl}/api/export-uploads/${upload.uploadId}`, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${tokenA}`,
        'Content-Type': 'application/octet-stream',
        'X-Upload-Offset': '-5',
      },
      body: fakeWebm.subarray(0, 256),
    });
    assert.equal(badHeaderPatch.status, 400);

    // Valid first chunk PATCH -> 200
    const firstChunkPatch = await fetch(`${baseUrl}/api/export-uploads/${upload.uploadId}`, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${tokenA}`,
        'Content-Type': 'application/octet-stream',
        'X-Upload-Offset': '0',
        Origin: 'https://studio-frontend.example.com',
      },
      body: fakeWebm.subarray(0, 512),
    });
    assert.equal(firstChunkPatch.status, 200);
    assert.equal(firstChunkPatch.headers.get('access-control-allow-origin'), 'https://studio-frontend.example.com');
    const firstChunkJson = await firstChunkPatch.json() as { upload: { receivedBytes: number } };
    assert.equal(firstChunkJson.upload.receivedBytes, 512);

    // Offset mismatch PATCH -> 409 with expected receivedBytes
    const mismatchPatch = await fetch(`${baseUrl}/api/export-uploads/${upload.uploadId}`, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${tokenA}`,
        'Content-Type': 'application/octet-stream',
        'X-Upload-Offset': '0',
      },
      body: fakeWebm.subarray(0, 256),
    });
    assert.equal(mismatchPatch.status, 409);
    const mismatchJson = await mismatchPatch.json() as { error: string; receivedBytes: number };
    assert.equal(mismatchJson.error, 'UPLOAD_OFFSET_MISMATCH');
    assert.equal(mismatchJson.receivedBytes, 512);

    // Other user cannot PATCH, GET, or DELETE user A's upload -> 404
    const otherUserPatch = await fetch(`${baseUrl}/api/export-uploads/${upload.uploadId}`, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${tokenB}`,
        'Content-Type': 'application/octet-stream',
        'X-Upload-Offset': '512',
      },
      body: fakeWebm.subarray(512),
    });
    assert.equal(otherUserPatch.status, 404);

    const otherUserGet = await fetch(`${baseUrl}/api/export-uploads/${upload.uploadId}`, {
      headers: { Authorization: `Bearer ${tokenB}` },
    });
    assert.equal(otherUserGet.status, 404);

    // Cleanly abort upload as owner -> 204
    const abortRes = await fetch(`${baseUrl}/api/export-uploads/${upload.uploadId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${tokenA}` },
    });
    assert.equal(abortRes.status, 204);
  } finally {
    await new Promise<void>(resolve => server.close(() => resolve()));
    for (const [k, v] of Object.entries(prevEnv)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
    await rm(sandbox, { recursive: true, force: true }).catch(() => undefined);
  }
});
