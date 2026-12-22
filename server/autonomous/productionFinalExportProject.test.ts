import assert from 'node:assert/strict';
import test from 'node:test';
import { createMotionProjectByPreset } from '../../src/lib/motion/motionProjectStorage';
import { motionProjectToProductionIr } from '../../src/lib/motion/engine/productionIr';
import { applyLastBroadcastShotManifest } from '../../src/lib/motion/lastBroadcastProduction';
import { ProductionCheckpointStore } from './productionCheckpointStore';
import { buildProductionFinalExportProject } from './productionOrchestrator';

test('final export uses persisted Blender shot MP4s rather than rerendering the IR scenes', () => {
  const project = createMotionProjectByPreset('geo');
  project.title = 'The Last Broadcast';
  project.fps = 24;
  project.scenes = Array.from({ length: 12 }, (_, index) => ({ ...project.scenes[0], id: 'source-' + index, name: 'Shot ' + index, durationMs: 15000 }));
  const ir = applyLastBroadcastShotManifest(motionProjectToProductionIr(project));
  const store = new ProductionCheckpointStore();
  const run = store.createRun('last-broadcast-test-run', ir, 'test-user', 'test-user');
  const artifactHash = 'a'.repeat(64);
  for (const scene of ir.scenes) {
    const objectKey = 'users/test-user/production/last-broadcast-test-run/scenes/' + run.revisionHash + '/' + scene.id + '/' + artifactHash + '.mp4';
    store.markSceneCompleted(run.runId, scene.id, artifactHash, 'test-worker', 'r2://' + objectKey, 1_048_576);
  }
  const completed = store.getRun(run.runId)!;
  const finalProject = buildProductionFinalExportProject(completed);
  assert.equal(finalProject.scenes.length, 12);
  assert.equal(finalProject.assets.filter(asset => asset.kind === 'video').length, 12);
  assert.ok(finalProject.scenes.every(scene => scene.layers.length === 1 && scene.layers[0].kind === 'video'));
  assert.ok(finalProject.scenes.every(scene => scene.layers[0].mediaConfig?.muted === true));
  assert.equal(finalProject.scenes.reduce((sum, scene) => sum + scene.durationMs, 0), 180000);
  assert.ok(finalProject.assets.every(asset => asset.objectKey?.includes('/scenes/' + completed.revisionHash + '/')));
});

test('final export rejects missing, foreign-owner and mixed-source shot artifacts', () => {
  const project = createMotionProjectByPreset('geo');
  project.title = 'The Last Broadcast';
  project.fps = 24;
  project.scenes = Array.from({ length: 12 }, (_, index) => ({ ...project.scenes[0], id: 'source-' + index, name: 'Shot ' + index, durationMs: 15000 }));
  const ir = applyLastBroadcastShotManifest(motionProjectToProductionIr(project));
  const store = new ProductionCheckpointStore();
  const run = store.createRun('last-broadcast-negative-test', ir, 'test-user', 'test-user');
  assert.throws(() => buildProductionFinalExportProject(run), /BLENDER_FINAL_SEQUENCE_ARTIFACT_MISSING/);
  const hash = 'b'.repeat(64);
  for (const scene of ir.scenes) {
    const owner = scene.id === ir.scenes[0].id ? 'users/other-user' : 'users/test-user';
    const objectKey = owner + '/production/last-broadcast-negative-test/scenes/' + run.revisionHash + '/' + scene.id + '/' + hash + '.mp4';
    store.markSceneCompleted(run.runId, scene.id, hash, 'test-worker', 'r2://' + objectKey, 1_048_576);
  }
  assert.throws(() => buildProductionFinalExportProject(store.getRun(run.runId)!), /BLENDER_FINAL_SEQUENCE_ARTIFACT_OWNERSHIP_MISMATCH/);
});