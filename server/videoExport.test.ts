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

test('builds a resource-bounded H.264/AAC MP4 command that preserves source frame timing', () => {
  const args = buildFfmpegMp4Args('/tmp/input.webm', '/tmp/output.mp4', 20);
  assert.ok(args.includes('libx264'));
  assert.ok(args.includes('ultrafast'));
  assert.ok(args.includes('-crf'));
  assert.ok(args.includes('19'));
  assert.ok(args.includes('-threads:v'));
  assert.ok(args.includes('-filter_threads'));
  assert.ok(args.includes('aac'));
  assert.ok(args.includes('yuv420p'));
  assert.ok(args.includes('+faststart'));
  assert.ok(args.includes('-vf'));
  assert.ok(args.includes('settb=1/30,setpts=PTS'));
  assert.ok(args.includes('-fps_mode'));
  assert.ok(args.includes('passthrough'));
  assert.ok(!args.includes('-r'));
  assert.ok(!args.includes('cfr'));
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
      // A low-frame-rate source represents real browser captures where
      // rendering may produce variable intervals. Conversion must preserve
      // those timestamps instead of duplicating frames to 30 FPS.
      '-f', 'lavfi', '-i', 'testsrc2=size=320x240:rate=3:duration=2',
      '-f', 'lavfi', '-i', 'anullsrc=channel_layout=stereo:sample_rate=48000',
      '-t', '2', '-c:v', 'libvpx-vp9', '-deadline', 'realtime', '-cpu-used', '8',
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
      '-count_frames',
      '-show_entries', 'format=duration:stream=codec_name,codec_type,avg_frame_rate,nb_read_frames,width,height',
      '-of', 'json',
      transcoded.outputPath,
    ], { encoding: 'utf8' });
    assert.equal(probe.status, 0, probe.stderr);
    const metadata = JSON.parse(probe.stdout) as {
      streams: Array<{ codec_name: string; codec_type: string; avg_frame_rate?: string; nb_read_frames?: string; width?: number; height?: number }>;
      format: { duration?: string };
    };
    const video = metadata.streams.find(stream => stream.codec_type === 'video');
    const audio = metadata.streams.find(stream => stream.codec_type === 'audio');
    assert.equal(video?.codec_name, 'h264');
    assert.equal(audio?.codec_name, 'aac');
    assert.equal(video?.width, 320);
    assert.equal(video?.height, 240);
    const durationSec = Number(metadata.format.duration);
    const decodedFrameCount = Number(video?.nb_read_frames);
    assert.ok(Number.isFinite(durationSec) && durationSec >= 1.8 && durationSec <= 2.2);
    assert.ok(Number.isFinite(decodedFrameCount) && decodedFrameCount > 0, 'ffprobe must count decoded video frames.');
    // avg_frame_rate is a stream time-base/rate estimate and can report 3.6
    // for this six-frame, two-second WebM fixture. Measure actual cadence
    // from decoded frames over the container duration instead.
    const measuredCadence = decodedFrameCount / durationSec;
    assert.ok(measuredCadence >= 2.5 && measuredCadence <= 3.5, `Expected decoded cadence near 3 FPS, received ${measuredCadence} FPS (${decodedFrameCount} frames / ${durationSec}s).`);
  } finally {
    await transcoded?.cleanup();
    await rm(directory, { recursive: true, force: true });
  }
});
