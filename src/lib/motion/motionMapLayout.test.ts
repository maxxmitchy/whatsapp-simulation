import assert from 'node:assert/strict';
import test from 'node:test';
import { layoutMapPinLabels } from './motionMapLayout';

test('map pin labels choose non-overlapping candidate positions when space permits', () => {
  const labels = layoutMapPinLabels([
    { anchorX: 250, anchorY: 200, width: 100, height: 48 },
    { anchorX: 250, anchorY: 200, width: 100, height: 48 },
    { anchorX: 250, anchorY: 200, width: 100, height: 48 },
    { anchorX: 250, anchorY: 200, width: 100, height: 48 },
  ], 500, 400);

  for (let i = 0; i < labels.length; i += 1) {
    assert.ok(labels[i].x >= 10 && labels[i].y >= 10);
    assert.ok(labels[i].x + labels[i].width <= 490);
    assert.ok(labels[i].y + labels[i].height <= 390);
    for (let j = i + 1; j < labels.length; j += 1) {
      const overlapW = Math.max(0, Math.min(labels[i].x + labels[i].width, labels[j].x + labels[j].width) - Math.max(labels[i].x, labels[j].x));
      const overlapH = Math.max(0, Math.min(labels[i].y + labels[i].height, labels[j].y + labels[j].height) - Math.max(labels[i].y, labels[j].y));
      assert.equal(overlapW * overlapH, 0);
    }
  }
});

test('map pin label placement clamps badges inside the map at edge anchors', () => {
  const [label] = layoutMapPinLabels([
    { anchorX: 2, anchorY: 2, width: 140, height: 54 },
  ], 320, 220);

  assert.equal(label.x, 10);
  assert.equal(label.y, 10);
  assert.ok(label.x + label.width <= 310);
  assert.ok(label.y + label.height <= 210);
});
