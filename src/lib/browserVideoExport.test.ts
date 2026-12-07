import assert from 'node:assert/strict';
import test from 'node:test';
import {
  BROWSER_VIDEO_CAPTURE_FPS,
  getBrowserVideoDurationMs,
  getBrowserVideoFrameIntervalMs,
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

test('rejects empty scenes and invalid scene durations', () => {
  assert.throws(() => getBrowserVideoDurationMs([]), /at least one scene/);
  assert.throws(() => getBrowserVideoDurationMs([{ durationMs: 0 }]), /valid playback duration/);
  assert.throws(() => getBrowserVideoDurationMs([{ durationMs: Number.NaN }]), /valid playback duration/);
});

test('prefers VP9, falls back to VP8 and then generic WebM', () => {
  const supported = new Set(['video/webm;codecs=vp8', 'video/webm']);
  assert.equal(getSupportedBrowserVideoMimeType(type => supported.has(type)), 'video/webm;codecs=vp8');
  assert.equal(getSupportedBrowserVideoMimeType(type => type === 'video/webm'), 'video/webm');
  assert.equal(getSupportedBrowserVideoMimeType(() => false), '');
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
