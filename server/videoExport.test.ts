import assert from 'node:assert/strict';
import test from 'node:test';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import {
  buildFfmpegMp4Args,
  isWebmPayload,
  normalizeMp4Bitrate,
  MAX_WEBM_EXPORT_BYTES,
  transcodeWebmToMp4,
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
  assert.ok(args.includes('fast'));
  assert.ok(args.includes('-crf'));
  assert.ok(args.includes('16'));
  assert.ok(args.includes('rc-lookahead=10:sync-lookahead=0'));
  assert.ok(args.includes('1'));
  assert.ok(args.includes('-threads:v'));
  assert.ok(args.includes('-filter_threads'));
  assert.ok(args.includes('aac'));
  assert.ok(args.includes('yuv420p'));
  assert.ok(args.includes('+faststart'));
  assert.ok(args.includes('30'));
  assert.ok(args.includes('20M'));
  assert.ok(!args.includes('-b:v'));
  assert.ok(args.includes('192k'));
  assert.equal(args.at(-1), '/tmp/output.mp4');
});

test('caps source video payloads to protect server memory and conversion capacity', () => {
  assert.equal(MAX_WEBM_EXPORT_BYTES, 200 * 1024 * 1024);
});

const ffmpegAvailable = spawnSync('ffmpeg', ['-version'], { stdio: 'ignore' }).status === 0;

test('converts a short WebM fixture into H.264/AAC MP4 when FFmpeg is installed', { skip: !ffmpegAvailable }, async () => {
  const directory = await mkdtemp(join(tmpdir(), 'video-export-test-'));
  const webmPath = join(directory, 'fixture.webm');
  let transcoded: Awaited<ReturnType<typeof transcodeWebmToMp4>> | undefined;
  try {
    const fixture = spawnSync('ffmpeg', [
      '-hide_banner', '-loglevel', 'error', '-y',
      '-f', 'lavfi', '-i', 'color=c=black:s=320x240:r=30:d=1',
      '-f', 'lavfi', '-i', 'anullsrc=channel_layout=stereo:sample_rate=48000',
      '-t', '1', '-c:v', 'libvpx-vp9', '-deadline', 'realtime', '-cpu-used', '8',
      '-c:a', 'libopus', '-f', 'webm', webmPath,
    ], { encoding: 'utf8' });
    assert.equal(fixture.status, 0, fixture.stderr);
    const webm = await readFile(webmPath);
    assert.equal(isWebmPayload(webm), true);

    transcoded = await transcodeWebmToMp4(webm, 8, { timeoutMs: 30_000 });
    const output = await readFile(transcoded.outputPath);
    assert.ok(output.length > 100);
    assert.ok(output.indexOf(Buffer.from('ftyp')) > 0);

    const probe = spawnSync('ffprobe', [
      '-v', 'error',
      '-show_entries', 'stream=codec_name,codec_type',
      '-of', 'csv=p=0',
      transcoded.outputPath,
    ], { encoding: 'utf8' });
    assert.equal(probe.status, 0, probe.stderr);
    assert.match(probe.stdout, /h264,video/);
    assert.match(probe.stdout, /aac,audio/);
  } finally {
    await transcoded?.cleanup();
    await rm(directory, { recursive: true, force: true });
  }
});
