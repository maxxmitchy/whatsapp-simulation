import assert from 'node:assert/strict';
import test from 'node:test';
import { createMotionProjectByPreset } from './motionProjectStorage';
import { motionProjectToProductionIr, productionIrToMotionProject } from './engine/productionIr';
import {
  applyLastBroadcastShotManifest,
  getLastBroadcastShot,
  isLastBroadcastProject,
  LAST_BROADCAST_SHOTS,
  createLastBroadcastMotionProject,
} from './lastBroadcastProduction';

test('Last Broadcast shot manifest maps 12 Motion Studio scenes to exact frame ranges', () => {
  const project = createMotionProjectByPreset('geo');
  project.title = 'The Last Broadcast';
  project.fps = 24;
  project.scenes = Array.from({ length: 12 }, (_, index) => ({
    ...project.scenes[0],
    id: `source-scene-${index + 1}`,
    name: `Source scene ${index + 1}`,
    durationMs: 15_000,
  }));
  const ir = motionProjectToProductionIr(project);
  const mapped = applyLastBroadcastShotManifest(ir);

  assert.equal(mapped.scenes.length, 12);
  assert.equal(mapped.scenes[0].id, '01_CITY_DAWN');
  assert.equal(mapped.scenes[11].id, '12_FINAL_HOME_HOLD');
  assert.equal(mapped.scenes.reduce((sum, scene) => sum + scene.durationMs, 0), 180_000);
  assert.ok(mapped.scenes.every(scene => scene.notes?.includes('[motion-studio-shot:v1]')));
  assert.ok(mapped.scenes.every(scene => scene.notes?.includes('hostedSceneSha256')));
  assert.ok(mapped.scenes.every(scene => scene.notes?.includes('hostedSceneByteLength')));
  assert.equal(getLastBroadcastShot('07_RADIO_INSERT')?.startFrame, 2377);
  assert.equal(LAST_BROADCAST_SHOTS.reduce((sum, shot) => sum + shot.endFrame - shot.startFrame + 1, 0), 4320);
});

test('Last Broadcast manifest refuses wrong scene count and frame rate', () => {
  const project = createMotionProjectByPreset('geo');
  project.title = 'The Last Broadcast';
  const wrongFpsIr = motionProjectToProductionIr(project);
  assert.throws(() => applyLastBroadcastShotManifest(wrongFpsIr), /LAST_BROADCAST_REQUIRES_24_FPS/);

  project.fps = 24;
  const wrongSceneCountIr = motionProjectToProductionIr(project);
  assert.throws(() => applyLastBroadcastShotManifest(wrongSceneCountIr), /LAST_BROADCAST_REQUIRES_12_SCENES/);
  assert.equal(isLastBroadcastProject(project), true);
  assert.equal(isLastBroadcastProject({ id: 'other', title: 'A different film' }), false);
});


test('Last Broadcast language metadata stays within the MotionProject schema limit', () => {
  const project = createLastBroadcastMotionProject();
  assert.equal(project.aiMeta?.language, 'English, Igbo and Nigerian Pidgin');
  assert.ok((project.aiMeta?.language?.length ?? 0) <= 40);

  // Previously saved copies may still contain the old descriptive language string.
  project.aiMeta = {
    ...project.aiMeta,
    language: 'English, Igbo and Nigerian Pidgin — dialogue mix pending editorial approval',
  };
  const ir = motionProjectToProductionIr(project);
  const normalized = productionIrToMotionProject(ir);
  assert.equal(normalized.aiMeta?.language, 'English, Igbo and Nigerian Pidgin');
  assert.ok((normalized.aiMeta?.language?.length ?? 0) <= 40);
});
