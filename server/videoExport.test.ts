import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildFfmpegMp4Args,
  isWebmPayload,
  normalizeMp4Bitrate,
  MAX_WEBM_EXPORT_BYTES,
} from './videoExport';

test('recognizes WebM EBML payloads and rejects unrelated files', () => {
  assert.equal(isWebmPayload(Buffer.from([0x1a, 0x45, 0xdf, 0xa3, 0x00])), true);
  assert.equal(isWebmPayload(Buffer.from('not a webm file')), false);
  assert.equal(isWebmPayload(Buffer.alloc(3)), false);
});

test('accepts only supported MP4 bitrate presets', () => {
  assert.equal(normalizeMp4Bitrate('8'), 8);
  assert.equal(normalizeMp4Bitrate(12), 12);
  assert.equal(normalizeMp4Bitrate('20'), 20);
  assert.equal(normalizeMp4Bitrate(30), 30);
  assert.equal(normalizeMp4Bitrate(16), null);
  assert.equal(normalizeMp4Bitrate('30mbps'), null);
  assert.equal(normalizeMp4Bitrate(null), null);
});

test('builds a fast-start H.264/AAC MP4 command with a fixed frame rate', () => {
  const args = buildFfmpegMp4Args('/tmp/input.webm', '/tmp/output.mp4', 20);
  assert.ok(args.includes('libx264'));
  assert.ok(args.includes('aac'));
  assert.ok(args.includes('yuv420p'));
  assert.ok(args.includes('+faststart'));
  assert.ok(args.includes('30'));
  assert.ok(args.includes('20M'));
  assert.ok(args.includes('192k'));
  assert.equal(args.at(-1), '/tmp/output.mp4');
});

test('caps source video payloads to protect server memory and conversion capacity', () => {
  assert.equal(MAX_WEBM_EXPORT_BYTES, 200 * 1024 * 1024);
});
