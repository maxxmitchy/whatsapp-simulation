import assert from 'node:assert/strict';
import test from 'node:test';
import { isValidMediaSignature } from './mediaValidation';

test('accepts supported image file signatures', () => {
  assert.equal(isValidMediaSignature(Uint8Array.from([0xff, 0xd8, 0xff, 0x00]), 'image/jpeg'), true);
  assert.equal(isValidMediaSignature(Uint8Array.from([137, 80, 78, 71, 13, 10, 26, 10]), 'image/png'), true);
  assert.equal(isValidMediaSignature(new TextEncoder().encode('GIF89a'), 'image/gif'), true);
  assert.equal(isValidMediaSignature(new TextEncoder().encode('RIFF0000WEBP'), 'image/webp'), true);
});

test('accepts supported audio file signatures', () => {
  assert.equal(isValidMediaSignature(Uint8Array.from([0x1a, 0x45, 0xdf, 0xa3]), 'audio/webm'), true);
  assert.equal(isValidMediaSignature(new TextEncoder().encode('OggS000000000000'), 'audio/ogg'), true);
  assert.equal(isValidMediaSignature(new TextEncoder().encode('RIFF0000WAVE'), 'audio/wav'), true);
  assert.equal(isValidMediaSignature(new TextEncoder().encode('ID3metadata'), 'audio/mpeg'), true);
  assert.equal(isValidMediaSignature(new TextEncoder().encode('0000ftypM4A '), 'audio/mp4'), true);
  assert.equal(isValidMediaSignature(Uint8Array.from([0xff, 0xf1, 0x50, 0x80]), 'audio/aac'), true);
  assert.equal(isValidMediaSignature(new TextEncoder().encode('0000ftypM4A '), 'audio/aac'), true);
});

test('accepts supported video file signatures', () => {
  assert.equal(isValidMediaSignature(new TextEncoder().encode('0000ftypisom'), 'video/mp4'), true);
  assert.equal(isValidMediaSignature(Uint8Array.from([0x1a, 0x45, 0xdf, 0xa3]), 'video/webm'), true);
  assert.equal(isValidMediaSignature(new TextEncoder().encode('OggS000000000000'), 'video/ogg'), true);
  assert.equal(isValidMediaSignature(new TextEncoder().encode('0000ftypqt  '), 'video/quicktime'), true);
});

test('rejects MIME types that do not match the actual file signature', () => {
  assert.equal(isValidMediaSignature(new TextEncoder().encode('OggS000000000000'), 'audio/webm'), false);
  assert.equal(isValidMediaSignature(new TextEncoder().encode('not an image'), 'image/png'), false);
  assert.equal(isValidMediaSignature(new TextEncoder().encode('RIFF0000WAVE'), 'audio/mpeg'), false);
  assert.equal(isValidMediaSignature(new TextEncoder().encode('%PDF-1.7'), 'application/pdf'), true);
  assert.equal(isValidMediaSignature(new TextEncoder().encode('%PNG-1.0'), 'application/pdf'), false);
  assert.equal(isValidMediaSignature(new Uint8Array(), 'application/pdf'), false);
});
