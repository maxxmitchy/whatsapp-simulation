import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { MotionProjectSchema } from './motionTypes';
import {
  createMuseumWokeUpMotionProject,
  MUSEUM_WOKE_UP_AUDIO_URLS,
  MUSEUM_WOKE_UP_CHARACTER_LOCKS,
  MUSEUM_WOKE_UP_SHOT_SPECS,
} from './museumWokeUpDirector';

test('THE MUSEUM THAT WOKE UP compiles to a valid 120-second (8 x 15s) 16:9 Motion Studio 3D film', () => {
  const project = createMuseumWokeUpMotionProject();
  const parsed = MotionProjectSchema.safeParse(project);
  assert.equal(parsed.success, true, parsed.success ? '' : JSON.stringify(parsed.error.issues, null, 2));

  assert.equal(project.title, 'THE MUSEUM THAT WOKE UP');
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
    assert.equal(stageLayer.threeConfig?.primitive, 'museum-woke-up');
    assert.equal(stageLayer.threeConfig?.animationSeed, idx);
    assert.equal(stageLayer.startMs, 0);
    assert.equal(stageLayer.endMs, 15_000);

    // Restrained photographic bloom check (zero highlight blowout)
    const bloom = stageLayer.threeConfig?.postProcessing?.bloom;
    assert.ok(bloom && bloom.strength <= 0.12 && bloom.threshold >= 0.95);
  });

  // Separate post-production subtitle layers in Shots 02 & 08
  const shot02Sub = project.scenes[1].layers.find(
    l => l.kind === 'text' && l.textConfig?.content?.includes('What does this button do?'),
  );
  assert.ok(shot02Sub, 'Shot 02 must carry separate post-production subtitle for Maya');

  const shot08Sub = project.scenes[7].layers.find(
    l => l.kind === 'text' && l.textConfig?.content?.includes('I think it likes us.'),
  );
  assert.ok(shot08Sub, 'Shot 08 must carry separate post-production subtitle for Maya');

  // Final screen title check in Shot 08
  const finalScene = project.scenes[7];
  const titleLayer = finalScene.layers.find(
    l => l.kind === 'text' && l.textConfig?.content === 'THE MUSEUM THAT WOKE UP',
  );
  assert.ok(titleLayer, 'Shot 08 must display final screen text: THE MUSEUM THAT WOKE UP');
});

test('THE MUSEUM THAT WOKE UP locks all three hero 3D characters, museum environment, and 8-shot schedule', () => {
  assert.equal(MUSEUM_WOKE_UP_SHOT_SPECS.length, 8);
  assert.equal(MUSEUM_WOKE_UP_CHARACTER_LOCKS.maya.assetId, 'Maya_LockedAsset');
  assert.equal(MUSEUM_WOKE_UP_CHARACTER_LOCKS.bolt.assetId, 'BoltRobot_LockedAsset');
  assert.equal(MUSEUM_WOKE_UP_CHARACTER_LOCKS.dinosaur.assetId, 'MechanicalDinosaur_LockedAsset');
  assert.equal(
    MUSEUM_WOKE_UP_CHARACTER_LOCKS.environment.assetId,
    'NaturalHistoryMuseum_LockedEnvironment',
  );

  MUSEUM_WOKE_UP_SHOT_SPECS.forEach((spec, idx) => {
    assert.equal(spec.shotNumber, idx + 1);
    assert.equal(spec.durationSec, 15);
    assert.equal(spec.startSec, idx * 15);
    assert.equal(spec.endSec, (idx + 1) * 15);
    assert.ok(spec.summary.length > 30);
  });
});

test('THE MUSEUM THAT WOKE UP audio files exist on disk and fit cleanly within 120s timeline', () => {
  const project = createMuseumWokeUpMotionProject();
  assert.equal(project.audioTracks.length, 4);

  const publicDir = path.join(process.cwd(), 'public');
  for (const [key, url] of Object.entries(MUSEUM_WOKE_UP_AUDIO_URLS)) {
    const filePath = path.join(publicDir, url.replace(/^\//, ''));
    assert.equal(fs.existsSync(filePath), true, `Missing generated audio file for ${key}: ${filePath}`);
    const stat = fs.statSync(filePath);
    assert.ok(stat.size > 5_000, `Audio file ${key} appears too small (${stat.size} bytes)`);
  }

  const scoreTrack = project.audioTracks.find(t => t.role === 'music');
  const sfxTrack = project.audioTracks.find(t => t.role === 'sfx');
  assert.equal(scoreTrack?.durationMs, 120_000);
  assert.equal(sfxTrack?.durationMs, 120_000);

  for (const track of project.audioTracks) {
    assert.ok(track.startMs >= 0 && track.startMs + track.durationMs <= 120_000, `Track ${track.id} exceeds 120s`);
  }
});
