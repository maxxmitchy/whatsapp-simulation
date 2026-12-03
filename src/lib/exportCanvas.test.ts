import assert from 'node:assert/strict';
import test from 'node:test';
import { fitFrameIntoCanvas, getExportCanvasDimensions } from './exportCanvas';

test('returns standard portrait, square and landscape export dimensions', () => {
  assert.deepEqual(getExportCanvasDimensions('9:16'), { width: 1080, height: 1920 });
  assert.deepEqual(getExportCanvasDimensions('1:1'), { width: 1080, height: 1080 });
  assert.deepEqual(getExportCanvasDimensions('16:9'), { width: 1920, height: 1080 });
});

test('fits a phone preview without cropping or distorting its aspect ratio', () => {
  const fitted = fitFrameIntoCanvas(360, 720, 1080, 1920);
  assert.equal(fitted.width / fitted.height, 0.5);
  assert.equal(fitted.x, 360);
  assert.equal(fitted.y, 240);
  assert.ok(fitted.x >= 72 && fitted.y >= 72);
});

test('rejects impossible export canvas dimensions', () => {
  assert.throws(() => fitFrameIntoCanvas(0, 720, 1080, 1920), /Invalid export canvas dimensions/);
  assert.throws(() => fitFrameIntoCanvas(360, 720, 100, 100, 50), /Invalid export canvas dimensions/);
});
