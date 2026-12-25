import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { deflateSync } from 'node:zlib';
import {
  assertProfileAllowedForProductionJob,
  buildSceneTelemetrySnapshot,
  classifyRenderFailure,
  computeAdaptivePerFrameStallThresholdMs,
  probeWorkerHardwareProfile,
  RENDER_PROFILES,
  resolveRenderProfile,
  resolveSafeWorkerConcurrency,
} from './renderProfiles';
import {
  buildFrameCheckpointR2Key,
  buildShotManifestR2Key,
  FrameCheckpointManager,
  InMemoryFrameCheckpointDb,
  validatePngBuffer,
  type FrameCheckpointObjectStore,
  type FrameCheckpointScope,
  type ShotRenderManifest,
} from './frameCheckpointStore';
import {
  compareRenderedFramesQuality,
  formatBenchmarkComparisonMarkdown,
  runIsolatedBlenderRenderBenchmark,
  selectRepresentativeFramesForShot,
} from './blenderRenderBenchmark';
import { ProductionCheckpointStore } from './productionCheckpointStore';
import { ProductionOrchestrator } from './productionOrchestrator';
import { DistributedProductionCoordinator, FirestoreCompatibleCasStore } from '../scalability/distributedJobCoordinator';
import {
  applyLastBroadcastShotManifest,
  createLastBroadcastMotionProject,
  LAST_BROADCAST_BLEND_SHA256,
  LAST_BROADCAST_SCENE_REVISION,
  LAST_BROADCAST_SHOTS,
} from '../../src/lib/motion/lastBroadcastProduction';
import { motionProjectToProductionIr, type ProductionIr } from '../../src/lib/motion/engine/productionIr';

/** Generates a standards-compliant RGB PNG buffer of exact width x height (valid signature, IHDR, IDAT, IEND). */
function createValidPngBuffer(width: number, height: number, rgb: [number, number, number]): Buffer {
  const crcTable = new Uint32Array(256);
  for (let i = 0; i < 256; i += 1) {
    let c = i;
    for (let k = 0; k < 8; k += 1) {
      c = (c & 1) !== 0 ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    }
    crcTable[i] = c >>> 0;
  }
  const crc32 = (buf: Buffer): number => {
    let crc = 0xffffffff;
    for (let i = 0; i < buf.length; i += 1) {
      crc = crcTable[(crc ^ buf[i]) & 0xff] ^ (crc >>> 8);
    }
    return (crc ^ 0xffffffff) >>> 0;
  };
  const chunk = (type: string, data: Buffer): Buffer => {
    const typeBuf = Buffer.from(type, 'ascii');
    const lenBuf = Buffer.alloc(4);
    lenBuf.writeUInt32BE(data.length, 0);
    const crcBuf = Buffer.alloc(4);
    crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
    return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
  };

  const signature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // 8-bit depth
  ihdr[9] = 2; // RGB color type
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const stride = 1 + width * 3;
  const raw = Buffer.alloc(stride * height);
  for (let y = 0; y < height; y += 1) {
    const rowStart = y * stride;
    raw[rowStart] = 0; // filter None
    for (let x = 0; x < width; x += 1) {
      const px = rowStart + 1 + x * 3;
      raw[px] = rgb[0];
      raw[px + 1] = rgb[1];
      raw[px + 2] = rgb[2];
    }
  }
  const compressed = deflateSync(raw, { level: 1 });
  return Buffer.concat([
    signature,
    chunk('IHDR', ihdr),
    chunk('IDAT', compressed),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

class InMemoryR2ObjectStore implements FrameCheckpointObjectStore {
  readonly objects = new Map<string, Buffer>();
  uploadFileCalls = 0;
  downloadCalls = 0;

  async uploadFile(key: string, filePath: string): Promise<void> {
    this.uploadFileCalls += 1;
    this.objects.set(key, await readFile(filePath));
  }
  async uploadBuffer(key: string, body: Uint8Array): Promise<void> {
    this.objects.set(key, Buffer.from(body));
  }
  async headObject(key: string): Promise<{ ok: boolean; contentLength: number | null }> {
    const buf = this.objects.get(key);
    return buf ? { ok: true, contentLength: buf.byteLength } : { ok: false, contentLength: null };
  }
  async downloadToFile(key: string, destPath: string, maxBytes: number): Promise<boolean> {
    this.downloadCalls += 1;
    const buf = this.objects.get(key);
    if (!buf || buf.byteLength > maxBytes) return false;
    await writeFile(destPath, buf);
    return true;
  }
  async readJson<T>(key: string): Promise<T | null> {
    const buf = this.objects.get(key);
    if (!buf) return null;
    try {
      return JSON.parse(buf.toString('utf8')) as T;
    } catch {
      return null;
    }
  }
}

function createShot01Ir(): ProductionIr {
  const project = createLastBroadcastMotionProject();
  const full = applyLastBroadcastShotManifest(motionProjectToProductionIr(project, {
    genre: 'historical cinematic drama',
    targetAudience: 'general audience',
    visualStyle: 'cinematic historical reconstruction',
    preferredModalities: ['native-3d', 'mixed-media'],
  }));
  return { ...full, scenes: [full.scenes[0]], audioTracks: [] };
}

test('render profiles: production is default, balanced keeps 1080p & grading, preview cannot be approved, benchmark rejected for production jobs', () => {
  const defaultProfile = resolveRenderProfile(undefined);
  assert.equal(defaultProfile.id, 'production');
  assert.equal(defaultProfile.width, 1920);
  assert.equal(defaultProfile.height, 1080);
  assert.equal(defaultProfile.fps, 24);
  assert.equal(defaultProfile.eligibleForFinalProduction, true);
  assert.match(defaultProfile.configHash, /^[a-f0-9]{64}$/);

  const balanced = resolveRenderProfile('balanced');
  assert.equal(balanced.width, 1920);
  assert.equal(balanced.height, 1080);
  assert.equal(balanced.fps, 24);
  assert.equal(balanced.eevee.preserveCompositing, true);
  assert.equal(balanced.eevee.preserveCameraAndGrading, true);
  assert.equal(balanced.eligibleForFinalProduction, true);
  assert.notEqual(balanced.configHash, defaultProfile.configHash);

  const preview = resolveRenderProfile('preview');
  assert.equal(preview.width, 960);
  assert.equal(preview.height, 540);
  assert.equal(preview.eligibleForFinalProduction, false);
  assert.equal(preview.eligibleForProductionTaskCompletion, true);

  const benchmark = resolveRenderProfile('benchmark');
  assert.equal(benchmark.eligibleForFinalProduction, false);
  assert.equal(benchmark.eligibleForProductionTaskCompletion, false);
  assert.throws(() => assertProfileAllowedForProductionJob(benchmark), /RENDER_PROFILE_NOT_ALLOWED_FOR_PRODUCTION_JOB/);
  assert.throws(() => resolveRenderProfile('ultra-fast-fake'), /INVALID_RENDER_PROFILE/);
});

test('adaptive per-frame stall threshold protects slow frames while detecting true stalls; failure classifier distinguishes progress vs no-progress timeouts', () => {
  const profile = RENDER_PROFILES.production;
  // Observed frames averaging 14 minutes with a 16-minute peak: adaptive threshold must comfortably exceed 16 minutes!
  const thresholdMs = computeAdaptivePerFrameStallThresholdMs({
    profile,
    observedFrameWallDurationsMs: [12 * 60_000, 14 * 60_000, 16 * 60_000],
  });
  assert.ok(thresholdMs >= 36 * 60_000, `Expected stall threshold >= 36m for 16m peak frame, got ${thresholdMs}ms`);
  assert.ok(thresholdMs <= profile.timeouts.maxPerFrameStallTimeoutMs);

  // Timeout WITH progress made is retryable (resumes from checkpoints)
  const progressTimeout = classifyRenderFailure({
    errorMessage: 'BLENDER_RENDER_TIMEOUT: exceeded 180 minute shot budget',
    framesCompletedInAttempt: 12,
    totalVerifiedFrames: 42,
  });
  assert.equal(progressTimeout.failureClass, 'TIMEOUT_PROGRESS_MADE');
  assert.equal(progressTimeout.retryable, true);
  assert.equal(progressTimeout.preserveCheckpoints, true);

  // Timeout with ZERO progress halts blind retries
  const zeroProgressTimeout = classifyRenderFailure({
    errorMessage: 'BLENDER_RENDER_TIMEOUT: exceeded 180 minute shot budget',
    framesCompletedInAttempt: 0,
    totalVerifiedFrames: 10,
  });
  assert.equal(zeroProgressTimeout.failureClass, 'TIMEOUT_NO_PROGRESS');
  assert.equal(zeroProgressTimeout.retryable, false);

  // Frame telemetry distinguishes wall vs CPU duration and caps frame progress at 94% until encode+QA
  const snap = buildSceneTelemetrySnapshot({
    sceneId: '01_CITY_DAWN',
    profile: RENDER_PROFILES.balanced,
    expectedFrames: 10,
    verifiedFrames: 10,
    resumedFrames: 4,
    samples: [
      {
        frame: 5,
        startedAtMs: 1000,
        finishedAtMs: 6000,
        wallDurationMs: 5000,
        cpuDurationMs: 18_500,
        cpuUtilizationPercent: 370,
        rssMb: 1420,
        engine: 'BLENDER_EEVEE_NEXT',
        width: 1920,
        height: 1080,
        eeveeSamples: 16,
        compositingEnabled: true,
        resumedFromCheckpoint: false,
      },
    ],
  });
  assert.equal(snap.avgFrameWallMs, 5000);
  assert.equal(snap.avgFrameCpuMs, 18_500);
  assert.equal(snap.progressPercent, 94);
  assert.equal(snap.framesPerMinute, 12);
  assert.equal(snap.estimatedRemainingMs, 0);
  assert.equal(snap.peakRssMb, 1420);
});

test('transactional 3-way frame checkpoint reconciliation recovers crashes at every boundary, rejects corrupt/wrong-dim PNGs, cleans .part files, and enforces duplicate idempotency + immutability', async () => {
  const tempRoot = await mkdtemp(join(tmpdir(), 'frame-checkpoint-reconcile-'));
  const worker1FramesDir = join(tempRoot, 'worker1-frames');
  const worker2FramesDir = join(tempRoot, 'worker2-frames');
  await mkdir(worker1FramesDir, { recursive: true });
  await mkdir(worker2FramesDir, { recursive: true });

  try {
    const db = new InMemoryFrameCheckpointDb();
    const r2 = new InMemoryR2ObjectStore();
    const manager = new FrameCheckpointManager(db, r2);
    const profile = RENDER_PROFILES.balanced;
    const baseScope: Omit<FrameCheckpointScope, 'localFramesDir' | 'workerId' | 'attempt'> = {
      userId: 'producer-1',
      runId: 'djob-test-reconcile',
      sceneId: '01_CITY_DAWN',
      revisionHash: 'revhash-abc123',
      sourceRevision: LAST_BROADCAST_SCENE_REVISION,
      sourceSha256: LAST_BROADCAST_BLEND_SHA256,
      profileId: profile.id,
      profileHash: profile.configHash,
      width: 64,
      height: 36,
      fps: 24,
      startFrame: 1,
      endFrame: 5,
      framePrefix: 'frame_',
    };

    const scope1: FrameCheckpointScope = { ...baseScope, localFramesDir: worker1FramesDir, workerId: 'worker-1', attempt: 1 };

    // Frame 1: Full clean commit (local -> R2 -> PG)
    const png1 = createValidPngBuffer(64, 36, [20, 40, 80]);
    await writeFile(join(worker1FramesDir, 'frame_0001.png'), png1);
    const commit1 = await manager.commitRenderedFrame(scope1, {
      frameNumber: 1,
      wallDurationMs: 4200,
      cpuDurationMs: 14_000,
      rssMb: 1100,
    });
    assert.equal(commit1.r2Uploaded, true);
    assert.equal(commit1.deduplicated, false);

    // Duplicate upload idempotency: committing the exact same frame skips R2 upload & deduplicates in DB
    const uploadsBeforeDup = r2.uploadFileCalls;
    const dup1 = await manager.commitRenderedFrame(scope1, {
      frameNumber: 1,
      wallDurationMs: 4200,
      cpuDurationMs: 14_000,
      rssMb: 1100,
    });
    assert.equal(dup1.r2Uploaded, false);
    assert.equal(dup1.deduplicated, true);
    assert.equal(r2.uploadFileCalls, uploadsBeforeDup);

    // Immutable conflict protection: attempting to overwrite frame 1 with different pixels fails loudly
    const altPng1Path = join(tempRoot, 'alt-frame1.png');
    await writeFile(altPng1Path, createValidPngBuffer(64, 36, [250, 10, 10]));
    await assert.rejects(
      () => manager.commitRenderedFrame(scope1, {
        frameNumber: 1,
        filePath: altPng1Path,
        wallDurationMs: 3000,
        cpuDurationMs: 9000,
        rssMb: 1000,
      }),
      /FRAME_CHECKPOINT_IMMUTABLE_CONFLICT/,
    );

    // Boundary A: Crash AFTER local PNG write, BEFORE R2 upload & PG commit (Frame 2)
    const png2 = createValidPngBuffer(64, 36, [35, 65, 110]);
    await writeFile(join(worker1FramesDir, 'frame_0002.png'), png2);

    // Boundary B: Crash AFTER R2 upload + R2 manifest write, BEFORE PG commit (Frame 3)
    const png3 = createValidPngBuffer(64, 36, [50, 90, 140]);
    const info3 = validatePngBuffer(png3, 64, 36);
    const key3 = buildFrameCheckpointR2Key({
      userId: baseScope.userId,
      runId: baseScope.runId,
      revisionHash: baseScope.revisionHash,
      profileHash: baseScope.profileHash,
      sceneId: baseScope.sceneId,
      frameNumber: 3,
      sha256: info3.sha256,
    });
    await r2.uploadBuffer(key3, png3);
    const partialRemoteManifest: ShotRenderManifest = {
      schemaVersion: '1.0.0',
      runId: baseScope.runId,
      sceneId: baseScope.sceneId,
      revisionHash: baseScope.revisionHash,
      sourceRevision: baseScope.sourceRevision,
      sourceSha256: baseScope.sourceSha256,
      profileId: baseScope.profileId,
      profileHash: baseScope.profileHash,
      width: 64,
      height: 36,
      fps: 24,
      expectedFrameStart: 1,
      expectedFrameEnd: 5,
      expectedFrameCount: 5,
      completedFrames: [1, 3],
      frames: {
        '3': {
          frameNumber: 3,
          sha256: info3.sha256,
          byteLength: info3.byteLength,
          width: 64,
          height: 36,
          r2ObjectKey: key3,
          wallDurationMs: 4100,
          cpuDurationMs: 13_800,
          rssMb: 1120,
          workerId: 'worker-1',
          attempt: 1,
          verifiedAt: new Date().toISOString(),
        },
      },
      timing: { measuredFrameCount: 1, totalWallMs: 4100, totalCpuMs: 13_800, avgWallMs: 4100, avgCpuMs: 13_800, framesPerMinute: 14.634, peakRssMb: 1120 },
      finalArtifact: null,
      updatedAt: new Date().toISOString(),
    };
    await r2.uploadBuffer(buildShotManifestR2Key(scope1), Buffer.from(JSON.stringify(partialRemoteManifest), 'utf8'));

    // Corrupt truncated PNG on Frame 4, wrong-dimension PNG on Frame 5, and stray .part file
    await writeFile(join(worker1FramesDir, 'frame_0004.png'), png1.subarray(0, 40));
    await writeFile(join(worker1FramesDir, 'frame_0005.png'), createValidPngBuffer(32, 18, [0, 0, 0]));
    await writeFile(join(worker1FramesDir, 'frame_0004.png.part'), Buffer.from('partial-write'));

    // Reconcile on worker 1 restart:
    const rec1 = await manager.reconcileBeforeRender({ ...scope1, attempt: 2 });
    assert.deepEqual(rec1.cleanedPartFiles, ['frame_0004.png.part']);
    assert.deepEqual(rec1.promotedFromLocal, [2]);
    assert.deepEqual(rec1.recoveredFromR2Manifest, [3]);
    assert.deepEqual(rec1.hydratedFromR2, [3]);
    assert.deepEqual(rec1.quarantinedCorruptLocal, [4, 5]);
    assert.deepEqual(rec1.missingFrames, [4, 5]);
    assert.deepEqual(rec1.manifest.completedFrames, [1, 2, 3]);
    assert.equal(existsSync(join(worker1FramesDir, 'frame_0004.png')), false);
    assert.equal(existsSync(join(worker1FramesDir, 'frame_0005.png')), false);
    assert.equal(existsSync(join(worker1FramesDir, 'frame_0004.png.part')), false);

    // Boundary C: Fresh worker 2 with completely empty local directory hydrates verified frames 1, 2, 3 from R2!
    const scope2: FrameCheckpointScope = { ...baseScope, localFramesDir: worker2FramesDir, workerId: 'worker-2', attempt: 3 };
    const rec2 = await manager.reconcileBeforeRender(scope2);
    assert.deepEqual(rec2.hydratedFromR2, [1, 2, 3]);
    assert.deepEqual(rec2.missingFrames, [4, 5]);
    assert.equal(existsSync(join(worker2FramesDir, 'frame_0001.png')), true);
    assert.equal(existsSync(join(worker2FramesDir, 'frame_0002.png')), true);
    assert.equal(existsSync(join(worker2FramesDir, 'frame_0003.png')), true);
  } finally {
    await rm(tempRoot, { recursive: true, force: true }).catch(() => undefined);
  }
});

test('isolated multi-frame benchmark selects frames 1, 216, 432, computes real FFmpeg PSNR/SSIM metrics, and never mutates production state', async () => {
  const shotSelection = selectRepresentativeFramesForShot('01_CITY_DAWN');
  assert.deepEqual(shotSelection.sampledFrames, [1, 216, 432]);
  assert.equal(shotSelection.frameCount, 432);

  const report = await runIsolatedBlenderRenderBenchmark({
    shotId: '01_CITY_DAWN',
    profiles: ['production', 'balanced'],
    uploadReportToR2: false,
    hardwareOverride: probeWorkerHardwareProfile({
      hostCpuCores: 4,
      cgroupCpuQuotaCores: 4,
      hostTotalMemoryMb: 3891,
      cgroupMemoryLimitMb: 3891,
      freeMemoryMb: 2800,
      gpuDevices: [],
    }),
    renderer: async ({ frames, profile, outputDir }) => {
      await mkdir(outputDir, { recursive: true });
      const out = [];
      for (const frame of frames) {
        // Production vs balanced differ slightly by 2 RGB units so FFmpeg computes real finite PSNR/SSIM!
        const rgb: [number, number, number] = profile.id === 'production'
          ? [120, 140, 160]
          : [121, 140, 159];
        const buf = createValidPngBuffer(128, 72, rgb);
        const filePath = join(outputDir, `bench_${String(frame).padStart(4, '0')}.png`);
        await writeFile(filePath, buf);
        const sha256 = createHash('sha256').update(buf).digest('hex');
        const wallDurationMs = profile.id === 'production' ? 12_000 : 4_000;
        const cpuDurationMs = profile.id === 'production' ? 42_000 : 14_000;
        out.push({
          frame,
          wallDurationMs,
          cpuDurationMs,
          cpuUtilizationPercent: Number(((cpuDurationMs / wallDurationMs) * 100).toFixed(2)),
          rssMb: profile.id === 'production' ? 1850 : 1420,
          byteLength: buf.byteLength,
          sha256,
          width: 128,
          height: 72,
          filePath,
        });
      }
      return {
        frames: out,
        sceneProfileBefore: { eeveeSamples: 64, compositingEnabled: true },
        sceneProfileAfter: { eeveeSamples: profile.eevee.eeveeSamples ?? 64, compositingEnabled: true },
      };
    },
    compareQuality: compareRenderedFramesQuality,
  });

  assert.equal(report.isolated, true);
  assert.equal(report.mutatedProductionState, false);
  assert.deepEqual(report.sampledFrames, [1, 216, 432]);
  assert.equal(report.profiles.length, 2);

  const prod = report.profiles.find(p => p.profileId === 'production')!;
  const bal = report.profiles.find(p => p.profileId === 'balanced')!;
  assert.equal(prod.avgWallMs, 12_000);
  assert.equal(prod.avgCpuMs, 42_000);
  assert.equal(bal.avgWallMs, 4_000);
  assert.equal(bal.speedupFactorVsBaseline, 3);
  assert.ok(bal.avgPsnrDb !== null && bal.avgPsnrDb > 40, `Expected real FFmpeg PSNR > 40dB, got ${bal.avgPsnrDb}`);
  assert.ok(bal.avgSsim !== null && bal.avgSsim > 0.99, `Expected real FFmpeg SSIM > 0.99, got ${bal.avgSsim}`);

  const markdown = formatBenchmarkComparisonMarkdown(report);
  assert.match(markdown, /01_CITY_DAWN/);
  assert.match(markdown, /PSNR/);
  assert.match(markdown, /SSIM/);
});

test('resource-aware hardware scheduler clamps 4-core / 3.8 GiB CPU container to concurrency 1 and recognizes GPU-assisted workers', () => {
  const cpuContainer = probeWorkerHardwareProfile({
    hostCpuCores: 4,
    cgroupCpuQuotaCores: 4,
    hostTotalMemoryMb: 3891,
    cgroupMemoryLimitMb: 3891,
    freeMemoryMb: 2400,
    gpuDevices: [],
  }, {});
  assert.equal(cpuContainer.executionMode, 'cpu-only');
  assert.equal(cpuContainer.maxSafeConcurrency, 1);
  assert.equal(cpuContainer.recommendedBlenderThreads, 4);
  assert.equal(cpuContainer.recommendedLlvmpipeThreads, 4);

  const clamped = resolveSafeWorkerConcurrency(4, cpuContainer);
  assert.equal(clamped.concurrency, 1);
  assert.equal(clamped.clamped, true);
  assert.match(clamped.reason ?? '', /Clamped requested concurrency 4 to 1/);

  const gpuWorker = probeWorkerHardwareProfile({
    hostCpuCores: 16,
    cgroupCpuQuotaCores: 16,
    hostTotalMemoryMb: 32_768,
    cgroupMemoryLimitMb: null,
    freeMemoryMb: 24_000,
    gpuDevices: ['nvidia:0', 'nvidia:1'],
  }, {});
  assert.equal(gpuWorker.executionMode, 'gpu-assisted');
  assert.equal(gpuWorker.maxSafeConcurrency, 2);
});

test('orchestrator enforces preview non-approval, halts zero-progress timeout retries, resumes progress timeouts, prevents stale-lease duplicate completion, and keeps Shots 02-12 unqueued', async () => {
  let clockMs = 1_700_000_000_000;
  const casStore = new FirestoreCompatibleCasStore();
  const coordinator = new DistributedProductionCoordinator(casStore, () => clockMs);
  const checkpoints = new ProductionCheckpointStore();
  const ir = createShot01Ir();

  // 1) Preview run cannot be approved as a final production artifact
  const previewOrch = new ProductionOrchestrator(coordinator, checkpoints, {
    r2Configured: () => true,
    now: () => clockMs,
    persistIrSnapshot: async ({ runId, revisionHash }) => ({
      artifactUri: `r2://ir/${runId}/${revisionHash}.json`,
      objectKey: `ir/${runId}/${revisionHash}.json`,
      sha256: revisionHash,
      byteLength: 512,
      storageBackend: 'r2',
    }),
    persistSceneArtifact: async ({ runId, sceneId }) => ({
      artifactUri: `r2://scenes/${runId}/${sceneId}.mp4`,
      objectKey: `scenes/${runId}/${sceneId}.mp4`,
      sha256: 'a'.repeat(64),
      byteLength: 4096,
      storageBackend: 'r2',
    }),
  });
  const previewSubmitted = await previewOrch.submitProductionJob({
    userId: 'user-a',
    ir,
    idempotencyKey: 'shot01-preview-guard-1',
    renderProfile: 'preview',
  });
  assert.equal(previewSubmitted.run.renderProfile, 'preview');
  await assert.rejects(
    () => previewOrch.approveProductionJob(previewSubmitted.job.jobId, 'user-a', 'trying to approve preview'),
    /PREVIEW_PROFILE_NOT_APPROVABLE/,
  );

  // 2) Benchmark profile cannot be submitted as a production job
  await assert.rejects(
    () => previewOrch.submitProductionJob({
      userId: 'user-a',
      ir,
      idempotencyKey: 'shot01-benchmark-rejected-1',
      renderProfile: 'benchmark',
    }),
    /RENDER_PROFILE_NOT_ALLOWED_FOR_PRODUCTION_JOB/,
  );

  // 3) Zero-progress timeout fails immediately without wasting remaining retries
  const casNoProg = new FirestoreCompatibleCasStore();
  const coordNoProg = new DistributedProductionCoordinator(casNoProg, () => clockMs);
  const cpNoProg = new ProductionCheckpointStore();
  const noProgOrch = new ProductionOrchestrator(coordNoProg, cpNoProg, {
    r2Configured: () => true,
    now: () => clockMs,
    persistIrSnapshot: async ({ runId, revisionHash }) => ({
      artifactUri: `r2://ir/${runId}/${revisionHash}.json`,
      objectKey: `ir/${runId}/${revisionHash}.json`,
      sha256: revisionHash,
      byteLength: 512,
      storageBackend: 'r2',
    }),
    renderScene: async () => {
      const err = new Error('BLENDER_RENDER_TIMEOUT: exceeded 180 minute shot budget') as Error & {
        framesCompletedInAttempt?: number;
        totalVerifiedFrames?: number;
      };
      err.framesCompletedInAttempt = 0;
      err.totalVerifiedFrames = 0;
      throw err;
    },
  });
  const noProgSub = await noProgOrch.submitProductionJob({
    userId: 'user-b',
    ir,
    idempotencyKey: 'shot01-no-progress-timeout',
    maxAttemptsPerScene: 3,
    renderProfile: 'balanced',
  });
  assert.equal(await noProgOrch.processNextScene('worker-np-1'), true);
  assert.equal(await noProgOrch.processNextScene('worker-np-2'), false);
  const npTask = (await coordNoProg.getTasksForParent(noProgSub.job.jobId))[0];
  assert.equal(npTask.status, 'failed');
  assert.equal(npTask.attempt, 1);
  const npRun = await cpNoProg.getRun(noProgSub.job.jobId);
  assert.equal(npRun?.lastFailureClass, 'TIMEOUT_NO_PROGRESS');

  // 4) Progress timeout resumes on next attempt, completes Shot 01, and keeps Shots 02-12 unqueued
  const casResume = new FirestoreCompatibleCasStore();
  const coordResume = new DistributedProductionCoordinator(casResume, () => clockMs);
  const cpResume = new ProductionCheckpointStore();
  const tempDir = await mkdtemp(join(tmpdir(), 'shot01-resume-e2e-'));
  const fakeMp4 = join(tempDir, '01_CITY_DAWN.mp4');
  const mp4Bytes = Buffer.from('verified-shot01-balanced-mp4-output-' + LAST_BROADCAST_BLEND_SHA256);
  const mp4Sha = createHash('sha256').update(mp4Bytes).digest('hex');
  await writeFile(fakeMp4, mp4Bytes);

  try {
    let attemptCount = 0;
    const resumeOrch = new ProductionOrchestrator(coordResume, cpResume, {
      r2Configured: () => true,
      now: () => clockMs,
      persistIrSnapshot: async ({ runId, revisionHash }) => ({
        artifactUri: `r2://ir/${runId}/${revisionHash}.json`,
        objectKey: `ir/${runId}/${revisionHash}.json`,
        sha256: revisionHash,
        byteLength: 512,
        storageBackend: 'r2',
      }),
      renderScene: async ({ sceneId, onTelemetry, onProgress, renderProfile }) => {
        attemptCount += 1;
        assert.equal(renderProfile, 'balanced');
        if (attemptCount === 1) {
          const partialSnap = buildSceneTelemetrySnapshot({
            sceneId,
            profile: RENDER_PROFILES.balanced,
            expectedFrames: 432,
            verifiedFrames: 200,
            resumedFrames: 0,
            samples: [{
              frame: 200,
              startedAtMs: clockMs - 3000,
              finishedAtMs: clockMs,
              wallDurationMs: 3000,
              cpuDurationMs: 11_000,
              cpuUtilizationPercent: 366.7,
              rssMb: 1380,
              engine: 'BLENDER_EEVEE_NEXT',
              width: 1920,
              height: 1080,
              eeveeSamples: 16,
              compositingEnabled: true,
              resumedFromCheckpoint: false,
            }],
          });
          await onTelemetry?.(partialSnap, {
            schemaVersion: '1.0.0',
            runId: 'tmp',
            sceneId,
            revisionHash: 'rev',
            sourceRevision: 10,
            sourceSha256: LAST_BROADCAST_BLEND_SHA256,
            profileId: 'balanced',
            profileHash: RENDER_PROFILES.balanced.configHash,
            width: 1920,
            height: 1080,
            fps: 24,
            expectedFrameStart: 1,
            expectedFrameEnd: 432,
            expectedFrameCount: 432,
            completedFrames: [200],
            frames: {},
            timing: { measuredFrameCount: 1, totalWallMs: 3000, totalCpuMs: 11_000, avgWallMs: 3000, avgCpuMs: 11_000, framesPerMinute: 20, peakRssMb: 1380 },
            finalArtifact: null,
            updatedAt: new Date(clockMs).toISOString(),
          });
          const err = new Error('BLENDER_RENDER_TIMEOUT: exceeded 180 minute shot budget') as Error & {
            framesCompletedInAttempt?: number;
            totalVerifiedFrames?: number;
          };
          err.framesCompletedInAttempt = 200;
          err.totalVerifiedFrames = 200;
          throw err;
        }
        onProgress(95);
        return { filePath: fakeMp4, cleanup: async () => undefined };
      },
      reviewScene: async (_fp, _ir, sceneId) => ({
        projectId: `the-last-broadcast:${sceneId}`,
        reviewedAt: new Date(clockMs).toISOString(),
        passed: true,
        score: 99,
        issues: [],
      }),
      persistSceneArtifact: async ({ runId, userId, sceneId, revisionHash }) => ({
        artifactUri: `r2://users/${userId}/production/${runId}/scenes/${revisionHash}/${sceneId}/${mp4Sha}.mp4`,
        objectKey: `users/${userId}/production/${runId}/scenes/${revisionHash}/${sceneId}/${mp4Sha}.mp4`,
        sha256: mp4Sha,
        byteLength: mp4Bytes.byteLength,
        storageBackend: 'r2',
      }),
    });

    const sub = await resumeOrch.submitProductionJob({
      userId: 'user-c',
      ir,
      idempotencyKey: 'shot01-resumable-timeout',
      maxAttemptsPerScene: 3,
      renderProfile: 'balanced',
    });

    // Attempt 1 times out WITH progress -> queued for retry, failure class TIMEOUT_PROGRESS_MADE, telemetry persisted!
    assert.equal(await resumeOrch.processNextScene('worker-r-1'), true);
    const midTask = (await coordResume.getTasksForParent(sub.job.jobId))[0];
    assert.equal(midTask.status, 'queued');
    assert.equal(midTask.attempt, 1);
    const midRun = await cpResume.getRun(sub.job.jobId);
    assert.equal(midRun?.lastFailureClass, 'TIMEOUT_PROGRESS_MADE');
    assert.equal(midRun?.frameTelemetry?.['01_CITY_DAWN']?.verifiedFrames, 200);

    // Attempt 2 resumes & completes Shot 01; Shots 02-12 remain strictly unqueued
    assert.equal(await resumeOrch.processNextScene('worker-r-2'), true);
    assert.equal(await resumeOrch.processNextScene('worker-r-2'), false);
    const finalTasks = await coordResume.getTasksForParent(sub.job.jobId);
    assert.equal(finalTasks.length, 1);
    assert.equal(finalTasks[0].sceneId, LAST_BROADCAST_SHOTS[0].id);
    assert.equal(finalTasks[0].status, 'completed');
    assert.equal(finalTasks[0].outputSha256, mp4Sha);

    // 5) Stale lease protection: expired worker cannot complete a task reclaimed by a replacement worker
    const casStale = new FirestoreCompatibleCasStore();
    const coordStale = new DistributedProductionCoordinator(casStale, () => clockMs);
    const subStale = await coordStale.submitProductionJob({
      userId: 'user-d',
      ir,
      idempotencyKey: 'shot01-stale-lease-test',
      maxAttemptsPerScene: 3,
    });
    const claimed1 = await coordStale.claimNextTask('stale-worker-1', 10_000);
    assert.ok(claimed1);
    clockMs += 15_000; // Lease expired!
    const claimed2 = await coordStale.claimNextTask('healthy-worker-2', 30_000);
    assert.ok(claimed2);
    assert.equal(claimed2.attempt, 2);
    const staleComplete = await coordStale.completeTask(claimed1.taskId, 'stale-worker-1', {
      artifactUri: 'r2://stale/output.mp4',
      sha256: 'b'.repeat(64),
    });
    assert.equal(staleComplete, false);
    const healthyComplete = await coordStale.completeTask(claimed2.taskId, 'healthy-worker-2', {
      artifactUri: 'r2://healthy/output.mp4',
      sha256: 'c'.repeat(64),
    });
    assert.equal(healthyComplete, true);
    const reconciledStale = await coordStale.reconcileParentJob(subStale.job.jobId);
    assert.equal(reconciledStale.status, 'completed');
    assert.deepEqual(reconciledStale.orderedOutputUris, ['r2://healthy/output.mp4']);
  } finally {
    await rm(tempDir, { recursive: true, force: true }).catch(() => undefined);
  }
});
