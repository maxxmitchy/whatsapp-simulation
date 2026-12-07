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

export function buildFfmpegMp4Args(inputPath: string, outputPath: string, bitrateMbps: Mp4BitrateMbps): string[] {
  return [
    '-hide_banner',
    '-loglevel', 'error',
    '-y',
    '-i', inputPath,
    '-map', '0:v:0',
    '-map', '0:a:0?',
    '-c:v', 'libx264',
    '-preset', 'veryfast',
    '-profile:v', 'high',
    '-level:v', '5.1',
    '-pix_fmt', 'yuv420p',
    '-r', '30',
    '-fps_mode', 'cfr',
    '-b:v', bitrateMbps + 'M',
    '-maxrate', Math.round(bitrateMbps * 1.25) + 'M',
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
    await runFfmpeg(
      options.binary ?? process.env.FFMPEG_PATH ?? 'ffmpeg',
      buildFfmpegMp4Args(inputPath, outputPath, bitrateMbps),
      options.timeoutMs ?? 15 * 60_000,
    );
    const outputStat = await stat(outputPath);
    if (!outputStat.size) throw new Error('FFMPEG_EMPTY_OUTPUT');
    return { outputPath, size: outputStat.size, cleanup };
  } catch (error) {
    await cleanup();
    throw error;
  }
}
