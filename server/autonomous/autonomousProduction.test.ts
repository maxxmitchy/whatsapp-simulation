import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';

import { createMotionProjectByPreset } from '../../src/lib/motion/motionProjectStorage';
import { motionProjectToProductionIr, type ProductionIr } from '../../src/lib/motion/engine/productionIr';
import { runBoundedAutoCorrection } from './boundedAutoCorrector';
import { reviewProductionIr, reviewRenderedMediaFile } from './independentQaReviewer';
import { ProductionCheckpointStore } from './productionCheckpointStore';

function runFfmpeg(args: string[]): Promise<void> {
  return new Promise((resolve, reject) => {
    const child = spawn(process.env.FFMPEG_PATH ?? 'ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...args], {
      stdio: ['ignore', 'ignore', 'pipe'],
    });
    let err = '';
    child.stderr?.on('data', d => { err += String(d); });
    child.once('close', code => (code === 0 ? resolve() : reject(new Error(err || `ffmpeg exit ${code}`))));
  });
}

test('Independent QA Reviewer inspects real FFmpeg MP4s (valid video+audio passes; black frames and corrupt files fail)', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'qa-media-'));
  try {
    const goodPath = join(dir, 'good.mp4');
    const blackPath = join(dir, 'black.mp4');
    const corruptPath = join(dir, 'corrupt.mp4');

    // 1. Valid colorful testsrc2 MP4 with AAC audio
    await runFfmpeg([
      '-f', 'lavfi', '-i', 'testsrc=duration=1.2:size=320x180:rate=24',
      '-f', 'lavfi', '-i', 'sine=frequency=440:duration=1.2',
      '-c:v', 'libx264', '-pix_fmt', 'yuv420p',
      '-c:a', 'aac', '-b:a', '96k',
      goodPath,
    ]);

    const goodReport = await reviewRenderedMediaFile(goodPath, {
      projectId: 'proj-qa-1',
      width: 320,
      height: 180,
      minDurationSec: 1.0,
      requireAudio: true,
    });
    assert.equal(goodReport.passed, true);
    assert.equal(goodReport.score, 100);
    assert.equal(goodReport.mediaProbe?.width, 320);
    assert.equal(goodReport.mediaProbe?.height, 180);
    assert.equal(goodReport.mediaProbe?.hasAudioStream, true);
    assert.equal(goodReport.mediaProbe?.blackFrameSpans.length, 0);

    // 2. All-black MP4 triggers BLACK_FRAMES_DETECTED
    await runFfmpeg([
      '-f', 'lavfi', '-i', 'color=c=black:s=320x180:d=1.2:r=24',
      '-f', 'lavfi', '-i', 'sine=frequency=440:duration=1.2',
      '-c:v', 'libx264', '-pix_fmt', 'yuv420p',
      '-c:a', 'aac',
      blackPath,
    ]);
    const blackReport = await reviewRenderedMediaFile(blackPath, {
      projectId: 'proj-qa-black',
      width: 320,
      height: 180,
      requireAudio: true,
      maxAllowedBlackSpanSec: 0.4,
    });
    assert.equal(blackReport.passed, false);
    assert.ok(blackReport.issues.some(i => i.code === 'BLACK_FRAMES_DETECTED'));
    assert.ok((blackReport.mediaProbe?.blackFrameSpans.length ?? 0) >= 1);

    // 3. Corrupted MP4 triggers CORRUPTED_MEDIA_CONTAINER
    await writeFile(corruptPath, Buffer.from('not a real mp4 file'));
    const corruptReport = await reviewRenderedMediaFile(corruptPath, { projectId: 'proj-qa-corrupt' });
    assert.equal(corruptReport.passed, false);
    assert.ok(corruptReport.issues.some(i => i.code === 'CORRUPTED_MEDIA_CONTAINER'));
  } finally {
    await rm(dir, { recursive: true, force: true }).catch(() => undefined);
  }
});

test('Bounded Auto-Corrector repairs fixable IR issues, rolls back regressions, caps retries, and escalates unfixable errors', () => {
  const baseIr = motionProjectToProductionIr(createMotionProjectByPreset('geo'));
  const flawedIr: ProductionIr = {
    ...baseIr,
    scenes: [
      {
        ...baseIr.scenes[0],
        id: 'scene-empty',
        layers: [], // EMPTY_VISUAL_SCENE (fixable)
        camera: { ...baseIr.scenes[0].camera, fov: 140, zoom: 0.05 }, // CAMERA_FRAMING_OUT_OF_BOUNDS (fixable)
        lighting: { preset: 'studio-clean', exposure: 1.0, colorTemperatureK: 3200, contactShadows: true, ambientIntensity: 0.6 },
      },
      {
        ...baseIr.scenes[0],
        id: 'scene-jump',
        lighting: { preset: 'moonlit-noir', exposure: 2.3, colorTemperatureK: 8200, contactShadows: true, ambientIntensity: 0.3 }, // LIGHTING_JUMP (fixable)
      },
    ],
    audioTracks: [
      {
        id: 'aud-late',
        name: 'Late Track',
        startMs: 999_000, // AUDIO_TRACK_BEYOND_TIMELINE (fixable)
        durationMs: 2000,
        volume: 0.8,
        muted: false,
        role: 'music',
      },
    ],
  };

  const preCheck = reviewProductionIr(flawedIr);
  assert.equal(preCheck.passed, false);
  assert.ok(preCheck.issues.length >= 4);

  const corrected = runBoundedAutoCorrection(flawedIr, { maxRetriesPerIssue: 2, maxTotalIterations: 4 });
  assert.equal(corrected.finalReport.passed, true);
  assert.ok(corrected.finalReport.score > corrected.initialReport.score);
  assert.equal(corrected.escalatedToHumanReview, false);
  assert.ok(corrected.corrections.every(c => c.beforeSnapshotHash !== c.afterSnapshotHash));
  assert.ok(corrected.iterationsUsed <= 4);

  // Verify rollback + retry cap when custom handler introduces a regression
  const regressed = runBoundedAutoCorrection(
    {
      ...baseIr,
      scenes: [{ ...baseIr.scenes[0], id: 's-reg', layers: [] }],
    },
    {
      maxRetriesPerIssue: 2,
      maxTotalIterations: 3,
      customRepairHandler: current => ({
        updated: {
          ...current,
          scenes: [{ ...current.scenes[0], camera: { ...current.scenes[0].camera, fov: 200 } }],
        },
        action: 'Simulated bad repair that worsens camera FOV',
      }),
    },
  );
  assert.equal(regressed.corrections[0].outcome, 'rolled-back');
  assert.equal(regressed.escalatedToHumanReview, true);
  assert.ok(regressed.iterationsUsed <= 3);
});

test('Checkpoint store supports partial scene rerenders, cancellation/resumption, immutable history, and strict approval locks', () => {
  const ir = motionProjectToProductionIr(createMotionProjectByPreset('geo'));
  const store = new ProductionCheckpointStore();
  const run = store.createRun('run-100', ir, 'director');

  const sceneIds = ir.scenes.map(s => s.id);
  assert.ok(sceneIds.length >= 2);

  // Complete all scenes
  for (const id of sceneIds) {
    store.markSceneCompleted('run-100', id, `hash-${id}`, 'worker-1');
  }
  assert.deepEqual(store.getScenesPendingRender('run-100'), []);

  // Partial rerender invalidates ONLY scene 1 while scene 0 stays completed
  store.requestPartialSceneRerender('run-100', [sceneIds[1]], 'Adjust product framing', 'qa-reviewer');
  assert.deepEqual(store.getScenesPendingRender('run-100'), [sceneIds[1]]);

  // Cancel & resume keeps partial progress intact
  store.cancelRun('run-100', 'user-1', 'Pause for review');
  assert.throws(() => store.markSceneCompleted('run-100', sceneIds[1], 'late-worker-hash', 'stale-worker'), /RUN_CANCELLED/);
  assert.throws(() => store.saveSceneQaReport('run-100', sceneIds[1], { reviewedAt: new Date().toISOString(), projectId: ir.projectId, passed: true, score: 100, issues: [] }), /RUN_CANCELLED/);
  const resumed = store.resumeRun('run-100', 'user-1');
  assert.equal(resumed.run.cancelled, false);
  assert.deepEqual(resumed.pendingSceneIds, [sceneIds[1]]);

  // Finish scene 1; approval remains blocked until independent final QA and the final artifact exist.
  store.markSceneCompleted('run-100', sceneIds[1], 'hash-s1-v2', 'worker-2');
  assert.throws(() => store.approveRun('run-100', 'creative-lead', 'Looks great!'), /PRODUCTION_ARTIFACT_NOT_READY_FOR_APPROVAL/);
  store.saveQaReport('run-100', { reviewedAt: new Date().toISOString(), projectId: ir.projectId, passed: true, score: 100, issues: [] }, 'independent-final-media-qa');
  store.recordFinalArtifact('run-100', {
    exportId: 'export-100', objectKey: 'users/test/export-100.mp4', storageBackend: 'r2',
    sha256: 'a'.repeat(64), fileSize: 4096, durationSec: 12, width: 1920, height: 1080,
    fps: 30, audioCodec: 'aac', createdAt: new Date().toISOString(),
  });
  const approved = store.approveRun('run-100', 'creative-lead', 'Looks great!');
  assert.equal(approved.approved, true);
  assert.ok(approved.history.length >= 6);
  assert.equal(approved.history[approved.history.length - 1].event, 'human-approved');

  // Attempted silent mutation or autonomous correction on approved run MUST throw APPROVED_OUTPUT_IMMUTABLE
  assert.throws(
    () => store.saveStageCheckpoint('run-100', 'qa-reviewed', approved.ir, 'bot'),
    /APPROVED_OUTPUT_IMMUTABLE/,
  );
  assert.throws(
    () => runBoundedAutoCorrection(approved.ir),
    /APPROVED_OUTPUT_IMMUTABLE/,
  );

  // Explicit fork opens a new mutable draft while keeping approved run immutable
  const forked = store.forkApprovedRun('run-100', 'run-101', 'editor-1');
  assert.equal(forked.approved, false);
  assert.equal(forked.ir.approvalState.status, 'draft');
  assert.equal(store.getRun('run-100')!.approved, true);
  assert.ok(run.revisionHash.length === 64);
});
