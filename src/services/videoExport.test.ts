import assert from 'node:assert/strict';
import test from 'node:test';
import { isValidMp4Payload } from './videoExport';

test('isValidMp4Payload accepts valid ISO BMFF ftyp MP4 headers and rejects invalid payloads', () => {
  const validMp4 = new Uint8Array([
    0x00, 0x00, 0x00, 0x20,
    0x66, 0x74, 0x79, 0x70, // ftyp
    0x69, 0x73, 0x6f, 0x6d, // isom
    0x00, 0x00, 0x02, 0x00,
  ]);
  assert.equal(isValidMp4Payload(validMp4), true);

  // Empty, truncated, HTML, and JSON responses must be rejected.
  assert.equal(isValidMp4Payload(new Uint8Array([])), false);
  assert.equal(isValidMp4Payload(new Uint8Array([0x00, 0x00, 0x00, 0x20, 0x66, 0x74, 0x79, 0x70])), false);
  assert.equal(isValidMp4Payload(new TextEncoder().encode('<!doctype html><html></html>')), false);
  assert.equal(isValidMp4Payload(new TextEncoder().encode('{"error":"MP4_FAILED"}')), false);
});
