import { spawn } from 'node:child_process';
import { mkdtemp, rm, writeFile, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

export type Mp4BitrateMbps = 8 | 12 | 20 | 30;
export const MAX_WEBM_EXPORT_BYTES = 200 * 1024 * 1024;

export type TranscodedMp4 = {
  outputPath: string;
  size: number;
  cleanup: () => Promise<void>;
};

export function isWebmPayload(input: Buffer): boolean {
  return input.length >= 4 &&
    input[0] === 0x1a &&
    input[1] === 0x45 &&
    input[2] === 0xdf &&
    input[3] === 0xa3;
}

export function normalizeMp4Bitrate(value: unknown): Mp4BitrateMbps | null {
  const parsed = typeof value === 'number' ? value : Number(value);
  return parsed === 8 || parsed === 12 || parsed === 20 || parsed === 30 ? parsed : null;
}

export function buildFfmpegMp4Args(
  inputPath: string,
  outputPath: string,
  bitrateMbps: Mp4BitrateMbps,
  options: { useLegacyVsync?: boolean } = {},
): string[] {
  return [
    '-hide_banner',
    '-loglevel', 'error',
    // Keep FFmpeg's decoder/filter working set small on memory-constrained
    // application instances. A single filter thread avoids large frame pools.
    '-filter_threads', '1',
    '-filter_complex_threads', '1',
    // Limit decoder threads too: the input VP8/VP9 decoder otherwise picks
    // a CPU-sized thread pool and can retain many large 4K frames in RAM.
    '-threads', '1',
    '-y',
    '-i', inputPath,
    '-map', '0:v:0',
    '-map', '0:a:0?',
    '-c:v', 'libx264',
    // A single-threaded ultrafast encode keeps 4K conversion within the
    // API instance's memory budget. CRF still preserves UI text and edges.
    '-preset', 'ultrafast',
    '-threads:v', '1',
    '-crf', '19',
    '-profile:v', 'high',
    '-level:v', '5.1',
    '-pix_fmt', 'yuv420p',
    // Browser MediaRecorder timestamps are variable-rate. Normalize only the
    // timestamp time base; do not duplicate every low-rate source frame to
    // force 30 FPS. This materially reduces 4K conversion CPU and memory.
    '-vf', 'settb=1/30,setpts=PTS',
    options.useLegacyVsync ? '-vsync' : '-fps_mode', 'passthrough',
    // CRF preserves fine UI text and edges; the selected bitrate is a hard
    // rate-control ceiling rather than a low average target.
    '-maxrate', bitrateMbps + 'M',
    '-bufsize', bitrateMbps * 2 + 'M',
    '-c:a', 'aac',
    '-b:a', '192k',
    '-ar', '48000',
    '-ac', '2',
    '-map_metadata', '-1',
    '-movflags', '+faststart',
    '-max_muxing_queue_size', '1024',
    outputPath,
  ];
}

const ffmpegLegacyVsyncCache = new Map<string, boolean>();

async function shouldUseLegacyVsync(binary: string): Promise<boolean> {
  const cached = ffmpegLegacyVsyncCache.get(binary);
  if (cached !== undefined) return cached;
  const legacy = await new Promise<boolean>(resolve => {
    const child = spawn(binary, ['-version'], { stdio: ['ignore', 'pipe', 'pipe'] });
    let stdout = '';
    const timeout = setTimeout(() => {
      child.kill('SIGKILL');
      resolve(false);
    }, 3_000);
    child.stdout?.on('data', chunk => { stdout += String(chunk); });
    child.once('error', () => {
      clearTimeout(timeout);
      resolve(false);
    });
    child.once('close', () => {
      clearTimeout(timeout);
      const match = stdout.match(/ffmpeg version\s+(?:n)?(\d+)\.(\d+)/i);
      if (!match) {
        resolve(false);
        return;
      }
      const major = Number.parseInt(match[1], 10);
      const minor = Number.parseInt(match[2], 10);
      // -fps_mode was introduced in FFmpeg 5.1; older builds require -vsync.
      resolve(major < 5 || (major === 5 && minor < 1));
    });
  });
  ffmpegLegacyVsyncCache.set(binary, legacy);
  return legacy;
}

type FfprobeStream = { codec_name?: string; codec_type?: string; width?: number; height?: number };
type FfprobeOutput = { streams?: FfprobeStream[]; format?: { format_name?: string; duration?: string } };

async function verifyMp4Output(outputPath: string, timeoutMs: number): Promise<void> {
  const binary = process.env.FFPROBE_PATH ?? 'ffprobe';
  const result = await new Promise<{ code: number | null; stdout: string; stderr: string }>((resolve, reject) => {
    const child = spawn(binary, [
      '-v', 'error',
      '-show_entries', 'format=format_name,duration:stream=codec_name,codec_type,width,height',
      '-of', 'json',
      outputPath,
    ], { stdio: ['ignore', 'pipe', 'pipe'] });
    let stdout = '';
    let stderr = '';
    const timeout = setTimeout(() => {
      child.kill('SIGKILL');
      reject(new Error('FFPROBE_TIMEOUT'));
    }, timeoutMs);
    child.stdout?.on('data', chunk => { stdout = (stdout + String(chunk)).slice(-32_000); });
    child.stderr?.on('data', chunk => { stderr = (stderr + String(chunk)).slice(-4_000); });
    child.once('error', error => {
      clearTimeout(timeout);
      if ('code' in error && error.code === 'ENOENT') reject(new Error('FFPROBE_NOT_INSTALLED'));
      else reject(error);
    });
    child.once('close', code => {
      clearTimeout(timeout);
      resolve({ code, stdout, stderr });
    });
  });

  if (result.code !== 0) throw new Error('MP4_VALIDATION_FAILED: ' + result.stderr.slice(-1_500));
  let metadata: FfprobeOutput;
  try {
    metadata = JSON.parse(result.stdout) as FfprobeOutput;
  } catch {
    throw new Error('MP4_VALIDATION_FAILED: ffprobe returned invalid metadata.');
  }
  const streams = metadata.streams ?? [];
  const video = streams.find(stream => stream.codec_type === 'video');
  const audio = streams.find(stream => stream.codec_type === 'audio');
  const formatNames = metadata.format?.format_name?.split(',') ?? [];
  const duration = Number(metadata.format?.duration);
  if (!video || video.codec_name !== 'h264' || !video.width || !video.height ||
      (audio && audio.codec_name !== 'aac') ||
      !formatNames.some(name => name === 'mp4' || name === 'mov') ||
      !Number.isFinite(duration) || duration <= 0) {
    throw new Error('MP4_VALIDATION_FAILED: output is not a playable H.264/AAC MP4.');
  }
}

function runFfmpeg(binary: string, args: string[], timeoutMs: number): Promise<void> {
  return new Promise((resolve, reject) => {
    const child = spawn(binary, args, { stdio: ['ignore', 'ignore', 'pipe'] });
    let stderr = '';
    const timeout = setTimeout(() => {
      child.kill('SIGKILL');
      reject(new Error('FFMPEG_TIMEOUT'));
    }, timeoutMs);

    child.stderr?.on('data', chunk => {
      stderr = (stderr + String(chunk)).slice(-8000);
    });
    child.once('error', error => {
      clearTimeout(timeout);
      if ('code' in error && error.code === 'ENOENT') reject(new Error('FFMPEG_NOT_INSTALLED'));
      else reject(error);
    });
    child.once('close', code => {
      clearTimeout(timeout);
      if (code === 0) resolve();
      else reject(new Error('FFMPEG_CONVERSION_FAILED: ' + stderr.slice(-2500)));
    });
  });
}

export async function transcodeWebmToMp4(
  input: Buffer,
  bitrateMbps: Mp4BitrateMbps,
  options: { binary?: string; timeoutMs?: number } = {},
): Promise<TranscodedMp4> {
  if (!isWebmPayload(input)) throw new Error('INVALID_WEBM_PAYLOAD');
  if (input.length > MAX_WEBM_EXPORT_BYTES) throw new Error('WEBM_EXPORT_TOO_LARGE');

  const directory = await mkdtemp(join(tmpdir(), 'conversation-studio-mp4-'));
  const inputPath = join(directory, 'source.webm');
  const outputPath = join(directory, 'export.mp4');
  const cleanup = async () => { await rm(directory, { recursive: true, force: true }); };

  try {
    await writeFile(inputPath, input);
    const binary = options.binary ?? process.env.FFMPEG_PATH ?? 'ffmpeg';
    const useLegacyVsync = await shouldUseLegacyVsync(binary);
    await runFfmpeg(
      binary,
      buildFfmpegMp4Args(inputPath, outputPath, bitrateMbps, { useLegacyVsync }),
      options.timeoutMs ?? 15 * 60_000,
    );
    const outputStat = await stat(outputPath);
    if (!outputStat.size) throw new Error('FFMPEG_EMPTY_OUTPUT');
    // Never send a file merely because FFmpeg exited 0; probe the container,
    // duration and codecs before making it available as a download.
    await verifyMp4Output(outputPath, Math.min(options.timeoutMs ?? 15 * 60_000, 30_000));
    return { outputPath, size: outputStat.size, cleanup };
  } catch (error) {
    await cleanup();
    throw error;
  }
}
