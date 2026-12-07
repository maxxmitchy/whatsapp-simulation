import assert from 'node:assert/strict';
import test from 'node:test';
import { composeFrameIntoCanvas, fitFrameIntoCanvas, getExportCanvasDimensions, DEFAULT_EXPORT_COMPOSITION } from './exportCanvas';

test('returns standard portrait, square and landscape export dimensions', () => {
  assert.deepEqual(getExportCanvasDimensions('9:16'), { width: 1080, height: 1920 });
  assert.deepEqual(getExportCanvasDimensions('1:1'), { width: 1080, height: 1080 });
  assert.deepEqual(getExportCanvasDimensions('16:9'), { width: 1920, height: 1080 });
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
