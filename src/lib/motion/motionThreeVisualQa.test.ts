import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { compareMotionThreeFramePixels } from './motionThreeVisualQa';

test('Three.js golden frame comparison passes identical RGBA frames', () => {
  const frame = new Uint8Array([
    10, 20, 30, 255,
    40, 50, 60, 255,
  ]);
  const result = compareMotionThreeFramePixels(frame, frame.slice(), 2, 1);
  assert.equal(result.passed, true);
  assert.equal(result.changedPixels, 0);
  assert.equal(result.meanAbsoluteError, 0);
});

test('Three.js golden frame comparison reports changed pixels and channel error', () => {
  const expected = new Uint8Array([0, 0, 0, 255, 0, 0, 0, 255]);
  const actual = new Uint8Array([0, 0, 0, 255, 0, 20, 0, 255]);
  const result = compareMotionThreeFramePixels(actual, expected, 2, 1, {
    channelTolerance: 2,
    maxMeanAbsoluteError: 1,
    maxChangedPixelRatio: 0.1,
  });
  assert.equal(result.changedPixels, 1);
  assert.equal(result.changedPixelRatio, 0.5);
  assert.equal(result.maxChannelError, 20);
  assert.equal(result.passed, false);
});

test('Three.js golden frame comparison ignores undefined RGB values beneath fully transparent pixels', () => {
  const expected = new Uint8Array([0, 0, 0, 0]);
  const actual = new Uint8Array([255, 128, 64, 0]);
  const result = compareMotionThreeFramePixels(actual, expected, 1, 1);
  assert.equal(result.passed, true);
  assert.equal(result.changedPixels, 0);
  assert.equal(result.meanAbsoluteError, 0);
});

test('Three.js golden frame comparison rejects mismatched dimensions and buffer sizes', () => {
  assert.throws(() => compareMotionThreeFramePixels(new Uint8Array(4), new Uint8Array(4), 0, 1), /positive integers/);
  assert.throws(() => compareMotionThreeFramePixels(new Uint8Array(4), new Uint8Array(8), 1, 1), /exactly 4 bytes/);
});

test('GLTF manifest inspector preserves lazy Three.js loading boundaries', () => {
  const source = readFileSync(new URL('../../components/motion/MotionGltfAssetInspector.tsx', import.meta.url), 'utf8');
  assert.match(source, /motionGltfManifest/);
  assert.doesNotMatch(source, /motionGltfAssets/);
});


test('sildenafil discovery documentary preserves its authored 90-second scene timing after catalogue enrichment', async () => {
  const { getCuratedStoryById, getCuratedStoryDurationSec } = await import('./motionStoryCatalog');
  const story = getCuratedStoryById('story-21-the-accidental-discovery');
  assert.ok(story);
  assert.deepEqual(
    story.scenes.map(scene => scene.durationMs),
    [12000, 12000, 9000, 13000, 14000, 9000, 21000],
  );
  assert.equal(story.scenes.reduce((total, scene) => total + scene.durationMs, 0), 90000);
  assert.equal(getCuratedStoryDurationSec(story), 90);
});

test('sildenafil documentary compiles to 90 seconds in both aspect ratios', async () => {
  const { buildCuratedStoryProject } = await import('./motionStoryCatalog');
  for (const aspectRatio of ['9:16', '16:9'] as const) {
    const project = buildCuratedStoryProject(
      'story-21-the-accidental-discovery',
      `sildenafil-timing-${aspectRatio.replace(':', 'x')}`,
      undefined,
      aspectRatio,
    );
    assert.equal(project.scenes.length, 7);
    assert.equal(project.scenes.reduce((total, scene) => total + scene.durationMs, 0), 90000, aspectRatio);
    assert.deepEqual(
      project.scenes.map(scene => scene.durationMs),
      [12000, 12000, 9000, 13000, 14000, 9000, 21000],
      aspectRatio,
    );
  }
});
