import assert from 'node:assert/strict';
import test from 'node:test';
import { createConversationGifEncoder } from './gifEncoder';

test('encodes multiple RGBA frames into a valid animated GIF', () => {
  const encoder = createConversationGifEncoder(2, 2);
  const first = new Uint8ClampedArray([
    255, 0, 0, 255, 0, 255, 0, 255,
    0, 0, 255, 255, 255, 255, 255, 255,
  ]);
  const second = new Uint8ClampedArray([
    0, 0, 0, 255, 255, 255, 0, 255,
    255, 0, 255, 255, 0, 255, 255, 255,
  ]);
  encoder.addFrame(first, 500);
  encoder.addFrame(second, 750);
  const bytes = encoder.finish();

  assert.equal(String.fromCharCode(...bytes.slice(0, 6)), 'GIF89a');
  assert.equal(bytes[bytes.length - 1], 0x3b);
  assert.ok(bytes.length > 40);
});

test('rejects invalid dimensions, mismatched frames and empty GIFs', () => {
  assert.throws(() => createConversationGifEncoder(0, 2), /positive integers/);
  const encoder = createConversationGifEncoder(2, 2);
  assert.throws(() => encoder.addFrame(new Uint8Array(4), 100), /does not match/);
  assert.throws(() => encoder.finish(), /at least one frame/);
});

test('prevents writes after the GIF has been finalized', () => {
  const encoder = createConversationGifEncoder(1, 1);
  encoder.addFrame(new Uint8ClampedArray([255, 255, 255, 255]), 500);
  encoder.finish();
  assert.throws(() => encoder.addFrame(new Uint8ClampedArray([0, 0, 0, 255]), 500), /already been finished/);
});
