import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { MotionProjectSchema } from './motionTypes';
import {
  createLastSparkMotionProject,
  LAST_SPARK_AUDIO_URLS,
  LAST_SPARK_CHARACTER_LOCKS,
  LAST_SPARK_SHOT_SPECS,
} from './lastSparkDirector';

test('THE LAST SPARK compiles to a valid 120-second (8 x 15s) 16:9 Motion Studio 3D film', () => {
  const project = createLastSparkMotionProject();
  const parsed = MotionProjectSchema.safeParse(project);
  assert.equal(parsed.success, true, parsed.success ? '' : JSON.stringify(parsed.error.issues, null, 2));

  assert.equal(project.title, 'THE LAST SPARK');
  assert.equal(project.aspectRatio, '16:9');
  assert.equal(project.width, 1280);
  assert.equal(project.height, 720);
  assert.equal(project.fps, 24);
  assert.equal(project.scenes.length, 8);

  const totalDurationMs = project.scenes.reduce((sum, s) => sum + s.durationMs, 0);
  assert.equal(totalDurationMs, 120_000, 'Total runtime must be exactly 120,000ms');

  project.scenes.forEach((scene, idx) => {
    assert.equal(scene.durationMs, 15_000, `Shot ${idx + 1} must be exactly 15,000ms`);
    const stageLayer = scene.layers.find(l => l.kind === 'object-3d');
    assert.ok(stageLayer, `Shot ${idx + 1} must contain a primary 3D animated stage layer`);
    assert.equal(stageLayer.threeConfig?.primitive, 'last-spark-cinema');
    assert.equal(stageLayer.threeConfig?.animationSeed, idx);
    assert.equal(stageLayer.startMs, 0);
    assert.equal(stageLayer.endMs, 15_000);
  });

  // Final screen title check in Shot 08
  const finalScene = project.scenes[7];
  const titleLayer = finalScene.layers.find(
    l => l.kind === 'text' && l.textConfig?.content === 'THE LAST SPARK',
  );
  assert.ok(titleLayer, 'Shot 08 must display final screen text: THE LAST SPARK');
});

test('THE LAST SPARK provides complete 8-shot x 10-field production breakdown and locked character specs', () => {
  assert.equal(LAST_SPARK_SHOT_SPECS.length, 8);
  assert.equal(LAST_SPARK_CHARACTER_LOCKS.pip.assetId, 'PipRobot_LockedAsset');
  assert.equal(LAST_SPARK_CHARACTER_LOCKS.mrElias.assetId, 'MrElias_LockedAsset');
  assert.equal(LAST_SPARK_CHARACTER_LOCKS.environment.assetId, 'AbandonedCinema_LockedEnvironment');

  LAST_SPARK_SHOT_SPECS.forEach((spec, idx) => {
    assert.equal(spec.shotNumber, idx + 1);
    assert.equal(spec.durationSec, 15);
    assert.equal(spec.startSec, idx * 15);
    assert.equal(spec.endSec, (idx + 1) * 15);
    assert.ok(spec.locationAndEnvironment.length > 20);
    assert.ok(spec.charactersPresent.length >= 2);
    assert.ok(spec.exactActionsAndMovements.length > 40);
    assert.ok(spec.facialExpressionsAndEmotionalBeats.length > 20);
    assert.ok(spec.cameraMovementAndFraming.length > 20);
    assert.ok(spec.lightingAndAtmosphere.length > 20);
    assert.ok(spec.dialogueSfxAndMusic.length > 20);
    assert.ok(spec.transitionToNextShot.length > 15);
    assert.ok(spec.visualContinuityRequirements.length > 20);
  });
});

test('THE LAST SPARK audio soundscape files exist on disk and are wired into timeline tracks', () => {
  const project = createLastSparkMotionProject();
  assert.equal(project.audioTracks.length, 6);

  const publicDir = path.join(process.cwd(), 'public');
  for (const [key, url] of Object.entries(LAST_SPARK_AUDIO_URLS)) {
    const filePath = path.join(publicDir, url.replace(/^\//, ''));
    assert.equal(fs.existsSync(filePath), true, `Missing generated audio file for ${key}: ${filePath}`);
    const stat = fs.statSync(filePath);
    assert.ok(stat.size > 5_000, `Audio file ${key} appears too small (${stat.size} bytes)`);
  }

  // Ensure score & sfx span full 120s and every dialogue track fits cleanly within 120s
  const scoreTrack = project.audioTracks.find(t => t.role === 'music');
  const sfxTrack = project.audioTracks.find(t => t.role === 'sfx');
  assert.equal(scoreTrack?.durationMs, 120_000);
  assert.equal(sfxTrack?.durationMs, 120_000);

  for (const track of project.audioTracks) {
    assert.ok(track.startMs >= 0 && track.startMs + track.durationMs <= 120_000, `Track ${track.id} exceeds 120s`);
  }
});
