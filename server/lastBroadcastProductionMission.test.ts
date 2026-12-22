import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import {
  applyBlenderInspectionToLastBroadcastProject,
  applyLastBroadcastShotManifest,
  createLastBroadcastMotionProject,
  ensureLastBroadcastProjectIntegrity,
  LAST_BROADCAST_BLEND_BYTE_LENGTH,
  LAST_BROADCAST_BLEND_OBJECT_KEY,
  LAST_BROADCAST_BLEND_SHA256,
  LAST_BROADCAST_CHARACTER_RIGS,
  LAST_BROADCAST_HOSTED_SCENE_ID,
  LAST_BROADCAST_SCENE_REVISION,
  LAST_BROADCAST_SHOTS,
  type LastBroadcastBlenderInspectionManifest,
} from '../src/lib/motion/lastBroadcastProduction';
import { ensureLastBroadcastInProjects } from '../src/lib/motion/motionProjectStorage';
import { createDefaultShadow, MotionProjectSchema } from '../src/lib/motion/motionTypes';
import { motionProjectToProductionIr } from '../src/lib/motion/engine/productionIr';
import {
  computeBackoffWithJitter,
  formatFirestoreQuotaHttpResponse,
  getFirestoreQuotaDiagnostics,
  getSubsystemCooldownRemainingMs,
  isFirestoreQuotaError,
  isSubsystemCoolingDown,
  recordFirestoreFailure,
  recordFirestoreRead,
  recordFirestoreSuccess,
  resetFirestoreQuotaDiagnosticsForTest,
} from './firestoreQuotaGuard';
import { encodeFirestoreSafeRecord } from './exportFirestoreStore';
import {
  getLastBroadcastRuntimeCapabilities,
  resolveLastBroadcastPreviewBuffer,
  validateInspectionManifest,
} from './autonomous/hostedBlenderSceneRenderer';
import { ProductionCheckpointStore } from './autonomous/productionCheckpointStore';
import {
  buildProductionFinalExportProject,
  ProductionOrchestrator,
  startProductionWorkerLoop,
} from './autonomous/productionOrchestrator';
import {
  DistributedProductionCoordinator,
  FirestoreCompatibleCasStore,
} from './scalability/distributedJobCoordinator';

function buildSyntheticInspectionManifest(): LastBroadcastBlenderInspectionManifest {
  return {
    schemaVersion: '1.0.0',
    inspectedAt: '2026-12-22T12:00:00.000Z',
    blenderVersion: '5.2.5 LTS',
    sceneName: 'Scene',
    source: {
      projectId: LAST_BROADCAST_HOSTED_SCENE_ID,
      revision: LAST_BROADCAST_SCENE_REVISION,
      objectKey: LAST_BROADCAST_BLEND_OBJECT_KEY,
      sha256: LAST_BROADCAST_BLEND_SHA256,
      byteLength: LAST_BROADCAST_BLEND_BYTE_LENGTH,
      verified: true,
    },
    renderSettings: {
      engine: 'BLENDER_EEVEE_NEXT',
      resolutionX: 1920,
      resolutionY: 1080,
      resolutionPercentage: 100,
      fps: 24,
      frameStart: 1,
      frameEnd: 4320,
      viewTransform: 'AgX',
    },
    previewRenderEngine: 'BLENDER_EEVEE_NEXT',
    objectCounts: { MESH: 412, CAMERA: 12, LIGHT: 14, ARMATURE: 6 },
    totalObjects: 444,
    collections: [{ name: 'Characters', objectCount: 270, hideRender: false }],
    armatures: LAST_BROADCAST_CHARACTER_RIGS.map(rig => ({
      name: rig.armature,
      canonical: true,
      boneCount: rig.boneCount,
      poseBoneCount: rig.boneCount,
      boundMeshCount: rig.boundMeshParts,
      shapeKeyCount: 0,
      actionName: `${rig.armature}_Action`,
      keyframeCount: 48,
    })),
    lights: [{ name: 'SUN_ENUGU_DAWN', lightType: 'SUN', energy: 3.2, color: [1, 0.92, 0.78], location: [0, 0, 20] }],
    materialCount: 64,
    materials: [{ name: 'MAT_ENUGU_LATERITE', useNodes: true, nodeCount: 8 }],
    textureCount: 12,
    missingTextures: [],
    world: { name: 'World_Enugu_1960s', useNodes: true, nodeTypes: ['TEX_SKY', 'BACKGROUND', 'OUTPUT_WORLD'] },
    actionCount: 18,
    actions: [{ name: 'CAM_01_CITY_DAWN_Action', frameRange: [1, 432], keyframeCount: 12 }],
    shots: LAST_BROADCAST_SHOTS.map(shot => ({
      shotId: shot.id,
      index: shot.index,
      camera: shot.camera,
      cameraFound: true,
      startFrame: shot.startFrame,
      endFrame: shot.endFrame,
      frameCount: shot.endFrame - shot.startFrame + 1,
      previewFrame: Math.floor((shot.startFrame + shot.endFrame) / 2),
      durationSec: Number(((shot.endFrame - shot.startFrame + 1) / 24).toFixed(3)),
      focalLengthMm: 35,
      sensorWidthMm: 36,
      clipStart: 0.1,
      clipEnd: 1000,
      dofEnabled: false,
      dofFocusDistance: null,
      location: [0, -10, 2.5],
      rotationEulerDeg: [85, 0, 0],
      animatedKeyframes: 6,
      previewFileName: `${shot.id}.png`,
      previewSha256: createHash('sha256').update(`preview:${shot.id}`).digest('hex'),
      previewByteLength: 48_120,
      previewRenderEngine: 'BLENDER_EEVEE_NEXT',
      previewR2Key: `production-sources/the-last-broadcast/revision-10/inspection/previews/${shot.id}.png`,
      previewUrl: `/api/creative/production/last-broadcast/previews/${shot.id}`,
      previewError: null,
    })),
    all12CamerasPresent: true,
    all6CanonicalRigsPresent: true,
  };
}

test('1-2. Last Broadcast project factory satisfies locked 12-shot 24fps 1920x1080 contract & schema', () => {
  const project = createLastBroadcastMotionProject();
  const parsed = MotionProjectSchema.safeParse(project);
  assert.equal(parsed.success, true, parsed.success ? '' : JSON.stringify(parsed.error.issues));
  assert.equal(project.id, 'the-last-broadcast');
  assert.equal(project.width, 1920);
  assert.equal(project.height, 1080);
  assert.equal(project.fps, 24);
  assert.equal(project.scenes.length, 12);

  // Verify contiguous frame ranges summing to 4,320 frames (180 seconds)
  let expectedNextStart = 1;
  let totalFrames = 0;
  for (let i = 0; i < LAST_BROADCAST_SHOTS.length; i += 1) {
    const shot = LAST_BROADCAST_SHOTS[i];
    const scene = project.scenes[i];
    assert.equal(shot.startFrame, expectedNextStart);
    assert.equal(scene.id, shot.id);
    assert.ok(scene.layers.length > 0, `Scene ${shot.id} should include editable shot slate reference layers`);
    assert.ok(scene.notes?.includes(shot.camera));
    assert.ok(scene.notes?.includes(LAST_BROADCAST_BLEND_SHA256));
    totalFrames += shot.endFrame - shot.startFrame + 1;
    expectedNextStart = shot.endFrame + 1;
  }
  assert.equal(totalFrames, 4320);
  assert.equal(project.scenes.reduce((sum, s) => sum + s.durationMs, 0), 180_000);
  assert.equal(LAST_BROADCAST_CHARACTER_RIGS.length, 6);
});

test('3-4. Blender inspection manifest validation & non-destructive preview hydration preserves user edits', () => {
  const manifest = buildSyntheticInspectionManifest();
  assert.ok(validateInspectionManifest(manifest));
  assert.equal(validateInspectionManifest({ ...manifest, source: { ...manifest.source, sha256: 'deadbeef' } }), null);
  assert.equal(validateInspectionManifest({ ...manifest, all12CamerasPresent: false }), null);
  assert.equal(validateInspectionManifest({
    ...manifest,
    shots: manifest.shots.map((shot, index) => index === 0 ? { ...shot, cameraFound: false } : shot),
  }), null);
  assert.equal(validateInspectionManifest({
    ...manifest,
    shots: manifest.shots.map((shot, index) => index === 0 ? { ...shot, previewSha256: null } : shot),
  }), null);
  assert.equal(validateInspectionManifest({
    ...manifest,
    armatures: manifest.armatures.filter(rig => rig.name !== 'ARM_NNAMDI'),
  }), null);

  const project = createLastBroadcastMotionProject();
  // Simulate a user adding a custom lower-third text layer to Shot 01
  project.scenes[0].layers.push({
    id: 'user-custom-title-1',
    name: 'Director Lower Third',
    kind: 'text',
    x: 960,
    y: 940,
    width: 1120,
    height: 90,
    scaleX: 1,
    scaleY: 1,
    rotation: 0,
    opacity: 1,
    anchorX: 0.5,
    anchorY: 0.5,
    zIndex: 10,
    color: '#ffffff',
    backgroundColor: 'transparent',
    borderColor: 'transparent',
    borderWidth: 0,
    borderRadius: 0,
    shadow: createDefaultShadow(false),
    blur: 0,
    mask: 'none',
    clipOverflow: false,
    visible: true,
    locked: false,
    startMs: 500,
    endMs: 4000,
    tracks: [],
    textConfig: {
      content: 'Enugu, Eastern Nigeria · 1966',
      fontFamily: 'Inter',
      fontSize: 32,
      fontWeight: 600,
      align: 'center',
      letterSpacing: 0,
      lineHeight: 1.2,
      revealMode: 'none',
    },
  });

  const hydrated = applyBlenderInspectionToLastBroadcastProject(project, manifest);
  assert.equal(hydrated.assets.length, 12);
  assert.equal(hydrated.scenes[0].layers[0].id, 'lb-preview-01_CITY_DAWN');
  assert.equal(hydrated.scenes[0].layers[0].kind, 'image');
  assert.equal(hydrated.scenes[0].layers[0].width, 1920);
  assert.equal(hydrated.scenes[0].layers[0].height, 1080);
  assert.ok(
    hydrated.scenes[0].layers.some(l => l.id === 'user-custom-title-1'),
    'Hydrating Blender previews must never overwrite user-added layers',
  );
  const parsedHydrated = MotionProjectSchema.safeParse(hydrated);
  assert.equal(parsedHydrated.success, true, parsedHydrated.success ? '' : JSON.stringify(parsedHydrated.error.issues));
});

test('5. Auto-population, deduplication, and integrity restoration never overwrite user edits', () => {
  // Missing project -> auto-populated
  const autoPopulated = ensureLastBroadcastInProjects([]);
  assert.equal(autoPopulated.length, 1);
  assert.equal(autoPopulated[0].id, 'the-last-broadcast');
  assert.equal(autoPopulated[0].scenes.length, 12);

  // Legacy empty-layer shell -> upgraded non-destructively; user-edited project kept
  const edited = createLastBroadcastMotionProject();
  edited.updatedAt = '2026-12-22T18:00:00.000Z';
  edited.revision = 5;
  edited.scenes[0].name = 'Enugu Dawn · Director Cut';

  const staleDuplicate = createLastBroadcastMotionProject();
  staleDuplicate.updatedAt = '2026-12-22T10:00:00.000Z';
  staleDuplicate.revision = 1;

  const deduped = ensureLastBroadcastInProjects([staleDuplicate, edited]);
  assert.equal(deduped.filter(p => p.id === 'the-last-broadcast').length, 1);
  assert.equal(deduped[0].scenes[0].name, 'Enugu Dawn · Director Cut');

  const legacyEmpty = createLastBroadcastMotionProject();
  legacyEmpty.scenes[2].layers = [];
  const upgraded = ensureLastBroadcastProjectIntegrity(legacyEmpty);
  assert.ok(upgraded.scenes[2].layers.length > 0);
});

test('6-7. Firestore quota guard enforces circuit breaker, jittered backoff, diagnostics, and indexed field promotion', () => {
  resetFirestoreQuotaDiagnosticsForTest();
  const quotaErr = Object.assign(new Error('Quota exceeded.'), { status: 429, code: 'RESOURCE_EXHAUSTED' });
  assert.equal(isFirestoreQuotaError(quotaErr), true);
  assert.equal(isFirestoreQuotaError(new Error('Normal network timeout')), false);

  const now = 1_700_000_000_000;
  recordFirestoreRead('export-worker', 4);
  const first = recordFirestoreFailure('export-worker', quotaErr, { nowMs: now, random: () => 0.5 });
  assert.equal(first.isQuota, true);
  assert.ok(first.backoffMs >= 240_000, 'Quota cooldown must be at least 4 minutes');
  assert.equal(isSubsystemCoolingDown('export-worker', now + 10_000), true);
  assert.ok(getSubsystemCooldownRemainingMs('export-worker', now + 10_000) > 200_000);

  // Jitter produces distinct values within bounds
  const low = computeBackoffWithJitter({ attempt: 2, baseMs: 4000, maxMs: 60000, jitterRatio: 0.25, random: () => 0 });
  const high = computeBackoffWithJitter({ attempt: 2, baseMs: 4000, maxMs: 60000, jitterRatio: 0.25, random: () => 1 });
  assert.ok(high > low);

  const http = formatFirestoreQuotaHttpResponse('production-history', quotaErr);
  assert.equal(http.status, 429);
  assert.equal(http.body.error, 'FIRESTORE_QUOTA_EXHAUSTED');
  assert.equal(http.body.subsystem, 'production-history');
  assert.ok(http.body.retryAfterSec >= 60);

  const diag = getFirestoreQuotaDiagnostics(now + 10_000);
  assert.equal(diag.anyCoolingDown, true);
  assert.ok(diag.totalQuotaHits >= 2);
  const ew = diag.subsystems.find(s => s.subsystem === 'export-worker');
  assert.equal(ew?.readCount, 4);
  assert.equal(ew?.quotaHits, 1);

  recordFirestoreSuccess('export-worker');
  assert.equal(isSubsystemCoolingDown('export-worker', now + 10_000), false);

  // Verify Firestore record encoder promotes top-level indexed fields (eliminating collection scans)
  const encoded = encodeFirestoreSafeRecord({
    parentJobId: 'djob-123',
    ownerUserId: 'user-abc',
    projectId: 'the-last-broadcast',
    stage: 'scenes-rendered',
    sceneId: '01_CITY_DAWN',
    state: 'written',
    status: 'queued',
    userId: 'user-abc',
    idempotencyKey: 'idem-1',
  });
  for (const field of ['parentJobId', 'ownerUserId', 'projectId', 'stage', 'sceneId', 'state', 'status', 'userId', 'idempotencyKey']) {
    assert.ok(field in encoded.fields, `Expected top-level indexed field "${field}"`);
  }
});

test('8. Preview path serving enforces strict canonical shot allowlist and local cache loading', async () => {
  const cacheDir = await mkdtemp(join(tmpdir(), 'lb-preview-test-'));
  const prevCache = process.env.LAST_BROADCAST_CACHE_DIR;
  process.env.LAST_BROADCAST_CACHE_DIR = cacheDir;
  try {
    // Reject traversal / non-canonical shot IDs
    assert.equal(await resolveLastBroadcastPreviewBuffer('../etc/passwd'), null);
    assert.equal(await resolveLastBroadcastPreviewBuffer('99_NOT_REAL'), null);
    assert.equal(await resolveLastBroadcastPreviewBuffer('01_CITY_DAWN'), null);

    // Write a valid >512 byte PNG buffer for 01_CITY_DAWN
    const { mkdir } = await import('node:fs/promises');
    await mkdir(join(cacheDir, 'previews'), { recursive: true });
    const fakePng = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47]), Buffer.alloc(1024, 0xab)]);
    await writeFile(join(cacheDir, 'previews', '01_CITY_DAWN.png'), fakePng);

    const served = await resolveLastBroadcastPreviewBuffer('01_CITY_DAWN');
    assert.ok(served);
    assert.equal(served.mimeType, 'image/png');
    assert.equal(served.buffer.byteLength, fakePng.byteLength);
  } finally {
    if (prevCache === undefined) delete process.env.LAST_BROADCAST_CACHE_DIR;
    else process.env.LAST_BROADCAST_CACHE_DIR = prevCache;
    await rm(cacheDir, { recursive: true, force: true });
  }
});

test('9. End-to-end Shot-01 durable production lifecycle runs with GEMINI_API_KEY unset (leases, retry, recovery, QA, approval, assembly)', async () => {
  const prevGeminiKey = process.env.GEMINI_API_KEY;
  process.env.GEMINI_API_KEY = '';
  const workDir = await mkdtemp(join(tmpdir(), 'lb-shot01-e2e-'));
  try {
    const caps = await getLastBroadcastRuntimeCapabilities();
    assert.equal(caps.geminiRequired, false);

    // Build real 12-shot project and isolate Shot 01 acceptance (18s, 432 frames)
    const project = createLastBroadcastMotionProject();
    const manifestIr = applyLastBroadcastShotManifest(motionProjectToProductionIr(project));
    const shot01Ir = { ...manifestIr, scenes: [manifestIr.scenes[0]], audioTracks: [] };

    let nowMs = 1_700_000_000_000;
    const casStore = new FirestoreCompatibleCasStore();
    const coordinator = new DistributedProductionCoordinator(casStore, () => nowMs);
    const checkpoints = new ProductionCheckpointStore();
    const persistedR2Artifacts = new Map<string, { uri: string; sha256: string; byteLength: number }>();
    let renderAttempts = 0;

    const orchestrator = new ProductionOrchestrator(coordinator, checkpoints, {
      r2Configured: () => true,
      persistIrSnapshot: async () => undefined,
      renderScene: async ({ sceneId, onProgress }) => {
        renderAttempts += 1;
        onProgress(35);
        // First attempt fails transiently to verify bounded retry; second attempt succeeds
        if (renderAttempts === 1) {
          throw new Error('TRANSIENT_BLENDER_WORKER_RESET');
        }
        onProgress(95);
        const filePath = join(workDir, `${sceneId}-attempt-${renderAttempts}.mp4`);
        const content = Buffer.from(`MP4-SYNTHETIC-SHOT01-${sceneId}-${renderAttempts}`.repeat(120));
        await writeFile(filePath, content);
        return { filePath, cleanup: async () => undefined };
      },
      reviewScene: async () => ({
        projectId: 'the-last-broadcast',
        passed: true,
        score: 96,
        reviewedAt: new Date(nowMs).toISOString(),
        issues: [],
      }),
      persistSceneArtifact: async ({ userId, runId, revisionHash, sceneId, filePath }) => {
        const { readFile } = await import('node:fs/promises');
        const buf = await readFile(filePath);
        const sha256 = createHash('sha256').update(buf).digest('hex');
        const objectKey = `users/${userId}/production/${runId}/scenes/${revisionHash}/${sceneId}/${sha256}.mp4`;
        const uri = `r2://${objectKey}`;
        persistedR2Artifacts.set(sceneId, { uri, sha256, byteLength: buf.byteLength });
        return { artifactUri: uri, objectKey, storageBackend: 'r2' as const, sha256, byteLength: buf.byteLength };
      },
      submitFinalExport: async ({ idempotencyKey }) => ({
        jobId: `exp-${createHash('sha256').update(idempotencyKey).digest('hex').slice(0, 12)}`,
        status: 'completed',
        exportId: 'final-exp-shot01',
        errorMessage: null,
      }),
      getExportJob: async (_uid, jobId) => ({
        jobId,
        status: 'completed',
        exportId: 'final-exp-shot01',
        errorMessage: null,
      }),
      getExportArtifact: async () => {
        const finalPath = join(workDir, 'final-shot01.mp4');
        const finalBuf = Buffer.from('MP4-FINAL-SHOT01-VERIFIED-ASSEMBLY'.repeat(256));
        await writeFile(finalPath, finalBuf);
        return {
          downloadUrl: 'https://r2.example/final-shot01.mp4',
          thumbnailUrl: '',
          localFilePath: finalPath,
          record: {
            exportId: 'final-exp-shot01',
            userId: 'director-user-1',
            projectId: 'the-last-broadcast',
            projectTitle: 'The Last Broadcast',
            studio: 'motion' as const,
            objectKey: 'users/director-user-1/exports/final-exp-shot01.mp4',
            thumbnailKey: null,
            storageBackend: 'local' as const,
            localFilePath: finalPath,
            localThumbPath: null,
            validationStatus: 'passed' as const,
            validationJson: '{}',
            checksumSha256: createHash('sha256').update(finalBuf).digest('hex'),
            durationSec: 18,
            width: 1920,
            height: 1080,
            fps: 24,
            codec: 'h264',
            audioCodec: null,
            pixelFormat: 'yuv420p',
            bitrateBps: 8_000_000,
            fileSize: finalBuf.byteLength,
            createdAt: new Date(nowMs).toISOString(),
          },
        };
      },
      reviewFinalArtifact: async () => ({
        projectId: 'the-last-broadcast',
        passed: true,
        score: 98,
        reviewedAt: new Date(nowMs).toISOString(),
        issues: [],
      }),
    });

    // Submit Shot-01 job & verify idempotency deduplication
    const submitted = await orchestrator.submitProductionJob({
      userId: 'director-user-1',
      ir: shot01Ir,
      idempotencyKey: 'last-broadcast-shot01-acceptance-test',
      maxAttemptsPerScene: 3,
    });
    assert.equal(submitted.deduplicated, false);
    assert.equal(submitted.tasks.length, 1);
    assert.equal(submitted.tasks[0].sceneId, '01_CITY_DAWN');

    const deduped = await orchestrator.submitProductionJob({
      userId: 'director-user-1',
      ir: shot01Ir,
      idempotencyKey: 'last-broadcast-shot01-acceptance-test',
      maxAttemptsPerScene: 3,
    });
    assert.equal(deduped.deduplicated, true);
    assert.equal(deduped.job.jobId, submitted.job.jobId);

    // Attempt 1 fails transiently and re-queues automatically
    assert.equal(await orchestrator.processNextScene('blender-worker-a'), true);
    const afterFail = await orchestrator.getJobStatus(submitted.job.jobId, 'director-user-1');
    assert.equal(afterFail?.tasks[0].status, 'queued');
    assert.equal(afterFail?.tasks[0].attempt, 1);

    // Attempt 2 renders, passes independent QA, persists to R2 with SHA-256
    assert.equal(await orchestrator.processNextScene('blender-worker-b'), true);
    const afterRender = await orchestrator.getJobStatus(submitted.job.jobId, 'director-user-1');
    assert.equal(afterRender?.tasks[0].status, 'completed');
    assert.equal(afterRender?.tasks[0].outputSha256, persistedR2Artifacts.get('01_CITY_DAWN')?.sha256);

    // Final assembly builds valid project referencing the persisted R2 shot URI
    const runRecord = await checkpoints.getRun(submitted.job.jobId);
    assert.ok(runRecord);
    const finalExportProject = buildProductionFinalExportProject(runRecord);
    assert.equal(finalExportProject.scenes.length, 1);
    assert.equal(finalExportProject.fps, 24);
    assert.equal(finalExportProject.width, 1920);
    assert.equal(finalExportProject.height, 1080);

    // Finalize run -> transitions to awaiting-approval
    await orchestrator.finalizeReadyRuns('finalize-worker-1');
    await orchestrator.finalizeReadyRuns('finalize-worker-1');
    const awaiting = await orchestrator.getJobStatus(submitted.job.jobId, 'director-user-1');
    assert.equal(awaiting?.run.stage, 'awaiting-approval');
    assert.ok(awaiting?.run.finalArtifact?.sha256);

    // Approve -> locks run as approved
    const approved = await orchestrator.approveProductionJob(submitted.job.jobId, 'director-user-1', 'Shot 01 approved');
    assert.equal(approved.stage, 'approved');
    assert.equal(approved.approved, true);

    // Verify expired lease recovery + cancellation on a second isolated job
    const cancelJob = await orchestrator.submitProductionJob({
      userId: 'director-user-1',
      ir: shot01Ir,
      idempotencyKey: 'last-broadcast-shot01-cancel-test',
      maxAttemptsPerScene: 3,
    });
    const leased = await coordinator.claimNextTask('crashed-worker', 5_000);
    assert.ok(leased);
    nowMs += 10_000; // Lease expires without heartbeat
    const recovered = await coordinator.claimNextTask('recovery-worker', 30_000);
    assert.equal(recovered?.taskId, leased.taskId);
    assert.equal(recovered?.attempt, 2);

    const cancelled = await orchestrator.cancelProductionJob(cancelJob.job.jobId, 'director-user-1');
    assert.equal(cancelled?.status, 'cancelled');

    // Verify user isolation: another user cannot read director-user-1's job
    assert.equal(await orchestrator.getJobStatus(submitted.job.jobId, 'other-user-2'), null);
  } finally {
    if (prevGeminiKey === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = prevGeminiKey;
    await rm(workDir, { recursive: true, force: true });
  }
});

test('10. Production worker loop halts polling immediately when Firestore quota circuit breaker opens', async () => {
  resetFirestoreQuotaDiagnosticsForTest();
  let pollCalls = 0;
  const fakeOrchestrator = {
    processNextScene: async () => {
      pollCalls += 1;
      throw Object.assign(new Error('Quota exceeded.'), { status: 429, code: 'RESOURCE_EXHAUSTED' });
    },
    finalizeReadyRuns: async () => undefined,
    reconcileSceneArtifactJournal: async () => ({ inspected: 0, linked: 0, pending: 0, missing: 0, orphanCandidates: 0 }),
  } as unknown as ProductionOrchestrator;

  const loop = startProductionWorkerLoop(fakeOrchestrator, { intervalMs: 2_000, concurrency: 1, workerId: 'test-w' });
  try {
    await loop.tick();
    assert.equal(pollCalls, 1);
    assert.equal(isSubsystemCoolingDown('production-worker'), true);
    // Subsequent ticks during cooldown must NOT issue any Firestore reads!
    await loop.tick();
    await loop.tick();
    assert.equal(pollCalls, 1, 'Worker loop must not hammer Firestore during quota cooldown');
  } finally {
    loop.stop();
    resetFirestoreQuotaDiagnosticsForTest();
  }
});
