import assert from 'node:assert/strict';
import test from 'node:test';
import {
  BROWSER_VIDEO_CAPTURE_FPS,
  getBrowserVideoDurationMs,
  getBrowserVideoSceneFrameAtTime,
  getBrowserVideoFrameIntervalMs,
  getBrowserVideoFrameTimestamps,
  getHtmlCaptureViewportDimensions,
  getTimedScrollTop,
  getSupportedBrowserVideoMimeType,
} from './browserVideoExport';

test('sums ordered scene durations for the full browser simulation export', () => {
  assert.equal(getBrowserVideoDurationMs([
    { durationMs: 4_000 },
    { durationMs: 2_500 },
    { durationMs: 10_000 },
  ]), 16_500);
});

test('maps sequential export timestamps to the correct ordered scene and local progress', () => {
  const scenes = [
    { id: 'new-tab', durationMs: 500 },
    { id: 'search-history', durationMs: 750 },
    { id: 'search-results', durationMs: 1_000 },
  ];

  assert.deepEqual(getBrowserVideoSceneFrameAtTime(scenes, 0), {
    scene: scenes[0], sceneIndex: 0, sceneStartMs: 0, sceneElapsedMs: 0, progress: 0,
  });
  assert.deepEqual(getBrowserVideoSceneFrameAtTime(scenes, 499), {
    scene: scenes[0], sceneIndex: 0, sceneStartMs: 0, sceneElapsedMs: 499, progress: 99.8,
  });
  assert.deepEqual(getBrowserVideoSceneFrameAtTime(scenes, 500), {
    scene: scenes[1], sceneIndex: 1, sceneStartMs: 500, sceneElapsedMs: 0, progress: 0,
  });
  assert.deepEqual(getBrowserVideoSceneFrameAtTime(scenes, 875), {
    scene: scenes[1], sceneIndex: 1, sceneStartMs: 500, sceneElapsedMs: 375, progress: 50,
  });
  assert.deepEqual(getBrowserVideoSceneFrameAtTime(scenes, 2_250), {
    scene: scenes[2], sceneIndex: 2, sceneStartMs: 1_250, sceneElapsedMs: 1_000, progress: 100,
  });
  assert.equal(getBrowserVideoSceneFrameAtTime(scenes, 99_999).scene.id, 'search-results');
});

test('rejects invalid timestamps and empty scene frame lookups', () => {
  assert.throws(() => getBrowserVideoSceneFrameAtTime([], 0), /at least one scene/);
  assert.throws(() => getBrowserVideoSceneFrameAtTime([{ durationMs: 500 }], Number.NaN), /finite number/);
});
test('rejects empty scenes and invalid scene durations', () => {
  assert.throws(() => getBrowserVideoDurationMs([]), /at least one scene/);
  assert.throws(() => getBrowserVideoDurationMs([{ durationMs: 0 }]), /valid playback duration/);
  assert.throws(() => getBrowserVideoDurationMs([{ durationMs: Number.NaN }]), /valid playback duration/);
});

test('prefers VP9, falls back to VP8 and then generic WebM', () => {
  const allSupported = new Set(['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm']);
  assert.equal(getSupportedBrowserVideoMimeType(type => allSupported.has(type)), 'video/webm;codecs=vp9');
  const vp8Only = new Set(['video/webm;codecs=vp8', 'video/webm']);
  assert.equal(getSupportedBrowserVideoMimeType(type => vp8Only.has(type)), 'video/webm;codecs=vp8');
  assert.equal(getSupportedBrowserVideoMimeType(type => type === 'video/webm'), 'video/webm');
  assert.equal(getSupportedBrowserVideoMimeType(() => false), '');
});

test('includes an exact capture timestamp at every scene boundary', () => {
  const scenes = [
    { durationMs: 500 },
    { durationMs: 750 },
    { durationMs: 1_000 },
  ];
  const timestamps = getBrowserVideoFrameTimestamps(scenes);
  assert.equal(timestamps[0], 0);
  assert.ok(timestamps.includes(500));
  assert.ok(timestamps.includes(1_250));
  assert.equal(timestamps[timestamps.length - 1], 2_250);
  assert.equal(new Set(timestamps).size, timestamps.length);
});

test('keeps scenes shorter than a frame interval in the capture schedule', () => {
  const timestamps = getBrowserVideoFrameTimestamps([
    { durationMs: 10 },
    { durationMs: 12 },
    { durationMs: 15 },
  ]);
  assert.deepEqual(timestamps, [0, 10, 22, 37]);
});
test('uses a practical default frame rate and validates custom frame rates', () => {
  assert.equal(BROWSER_VIDEO_CAPTURE_FPS, 15);
  assert.equal(getBrowserVideoFrameIntervalMs(), 1_000 / 15);
  assert.equal(getBrowserVideoFrameIntervalMs(30), 1_000 / 30);
  assert.throws(() => getBrowserVideoFrameIntervalMs(0), /between 1 and 60 FPS/);
});

test('uses the simulated device dimensions as the HTML capture viewport', () => {
  assert.deepEqual(getHtmlCaptureViewportDimensions(412, 915), { width: 412, height: 915 });
  assert.deepEqual(getHtmlCaptureViewportDimensions(428.4, 931.6), { width: 428, height: 932 });
  assert.throws(() => getHtmlCaptureViewportDimensions(0, 900), /positive numbers/);
  assert.throws(() => getHtmlCaptureViewportDimensions(400, Number.NaN), /positive numbers/);
});

test('timed scrolling eases toward the bottom and clamps after delayed frames', () => {
  assert.equal(getTimedScrollTop(1_200, 400, 0, 10_000), 0);
  assert.equal(getTimedScrollTop(1_200, 400, 10_000, 10_000), 800);
  assert.equal(getTimedScrollTop(1_200, 400, 12_500, 10_000), 800);
  assert.equal(getTimedScrollTop(300, 400, 5_000, 10_000), 0);
  assert.equal(getTimedScrollTop(1_200, 400, -1_000, 10_000), 0);
  assert.equal(getTimedScrollTop(1_200, 400, 5_000, 0), 0);
});
