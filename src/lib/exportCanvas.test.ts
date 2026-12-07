import assert from 'node:assert/strict';
import test from 'node:test';
import { composeFrameIntoCanvas, fitFrameIntoCanvas, getExportCanvasDimensions, getExportCaptureScale, getSafeAreaInsets, DEFAULT_EXPORT_COMPOSITION } from './exportCanvas';

test('returns standard portrait, square and landscape export dimensions', () => {
  assert.deepEqual(getExportCanvasDimensions('9:16'), { width: 1080, height: 1920 });
  assert.deepEqual(getExportCanvasDimensions('1:1'), { width: 1080, height: 1080 });
  assert.deepEqual(getExportCanvasDimensions('16:9'), { width: 1920, height: 1080 });
});

test('supports 1080p, 1440p and 4K output for portrait, square and landscape canvases', () => {
  assert.deepEqual(getExportCanvasDimensions('9:16', '1080p'), { width: 1080, height: 1920 });
  assert.deepEqual(getExportCanvasDimensions('9:16', '1440p'), { width: 1440, height: 2560 });
  assert.deepEqual(getExportCanvasDimensions('9:16', '4k'), { width: 2160, height: 3840 });
  assert.deepEqual(getExportCanvasDimensions('1:1', '4k'), { width: 2160, height: 2160 });
  assert.deepEqual(getExportCanvasDimensions('16:9', '4k'), { width: 3840, height: 2160 });
});

test('calculates a higher source capture scale for high-resolution output', () => {
  const standard = getExportCaptureScale(412, 924, 1080, 1920);
  const high = getExportCaptureScale(412, 924, 1440, 2560);
  const fourK = getExportCaptureScale(412, 924, 2160, 3840);
  assert.ok(high > standard);
  assert.ok(fourK > high);
  assert.ok(fourK <= 5);
});

test('provides platform safe-area guidance only for portrait social canvases', () => {
  assert.equal(getSafeAreaInsets('9:16', 'none'), null);
  assert.equal(getSafeAreaInsets('1:1', 'instagram-reels'), null);
  assert.deepEqual(getSafeAreaInsets('9:16', 'instagram-reels'), {
    top: 0.14, right: 0.06, bottom: 0.35, left: 0.06,
  });
  const tiktok = getSafeAreaInsets('9:16', 'tiktok');
  assert.ok(tiktok);
  assert.equal(Math.round(tiktok.top * 1920), 108);
  assert.equal(Math.round(tiktok.right * 1080), 120);
  assert.equal(Math.round(tiktok.bottom * 1920), 356);
  assert.equal(Math.round(tiktok.left * 1080), 56);
});

test('fits a phone preview without cropping or distorting its aspect ratio', () => {
  const fitted = fitFrameIntoCanvas(360, 720, 1080, 1920);
  assert.equal(fitted.width / fitted.height, 0.5);
  assert.equal(fitted.x, 96);
  assert.equal(fitted.y, 72);
  assert.ok(fitted.x >= 72 && fitted.y >= 72);
});

test('keeps the default composition centred and within the canvas', () => {
  const canvas = getExportCanvasDimensions('9:16');
  const frame = composeFrameIntoCanvas(412, 924, canvas.width, canvas.height);
  assert.equal(frame.x, Math.round((canvas.width - frame.width) / 2));
  assert.equal(frame.y, Math.round((canvas.height - frame.height) / 2));
  assert.ok(frame.x >= 72 && frame.y >= 72);
  assert.ok(frame.x + frame.width <= canvas.width - 72);
  assert.ok(frame.y + frame.height <= canvas.height - 72);
  assert.equal(DEFAULT_EXPORT_COMPOSITION.frameMode, 'device');
  assert.equal(DEFAULT_EXPORT_COMPOSITION.scalePercent, 100);
});

test('supports smaller screen-only frames and vertical positioning', () => {
  const full = composeFrameIntoCanvas(412, 924, 1080, 1920, {
    ...DEFAULT_EXPORT_COMPOSITION,
    frameMode: 'screen',
    scalePercent: 80,
    verticalPosition: 'top',
  });
  const centered = composeFrameIntoCanvas(412, 924, 1080, 1920);
  assert.ok(full.width < centered.width);
  assert.equal(full.y, 72);
});

test('supports horizontal and vertical alignment without cropping', () => {
  const options = {
    ...DEFAULT_EXPORT_COMPOSITION,
    horizontalPosition: 'right' as const,
    verticalPosition: 'bottom' as const,
  };
  const frame = composeFrameIntoCanvas(400, 900, 1080, 1080, options);
  assert.equal(frame.x + frame.width, 1008);
  assert.equal(frame.y + frame.height, 1008);
  assert.ok(frame.x >= 72 && frame.y >= 72);
});

test('clamps scale percent to keep composition inside its canvas', () => {
  const frame = composeFrameIntoCanvas(400, 900, 1080, 1920, {
    ...DEFAULT_EXPORT_COMPOSITION,
    scalePercent: 140,
  });
  assert.ok(frame.x >= 72 && frame.y >= 72);
  assert.ok(frame.x + frame.width <= 1008);
  assert.ok(frame.y + frame.height <= 1848);
});

test('rejects impossible export canvas dimensions', () => {
  assert.throws(() => fitFrameIntoCanvas(0, 720, 1080, 1920), /Invalid export canvas dimensions/);
  assert.throws(() => fitFrameIntoCanvas(360, 720, 100, 100, 50), /Invalid export canvas dimensions/);
});
