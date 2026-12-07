#!/usr/bin/env node
import { spawn } from 'node:child_process';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { basename, resolve } from 'node:path';

function usage() {
  process.stdout.write(`Usage: node scripts/compare-video-fidelity.mjs <reference-video> <candidate-video> [--fps=15]\n\n` +
    `Compares matching points in two videos with FFmpeg SSIM. The reference is resized\n` +
    `proportionally to the candidate dimensions; it is never stretched.\n\n` +
    `Important: use videos of the same scene sequence, starting at the same point and\n` +
    `playing at the same speed. This is a diagnostic metric, not a visual sign-off.\n`);
}

function run(command, args) {
  return new Promise((resolvePromise, reject) => {
    const child = spawn(command, args, { stdio: ['ignore', 'pipe', 'pipe'] });
    let stdout = '';
    let stderr = '';
    child.stdout.setEncoding('utf8');
    child.stderr.setEncoding('utf8');
    child.stdout.on('data', chunk => { stdout += chunk; });
    child.stderr.on('data', chunk => { stderr += chunk; });
    child.once('error', reject);
    child.once('close', code => {
      if (code === 0) resolvePromise({ stdout, stderr });
      else reject(new Error(`${command} exited with code ${code}: ${stderr.slice(-5000)}`));
    });
  });
}

async function probe(file) {
  const { stdout } = await run('ffprobe', [
    '-v', 'error', '-select_streams', 'v:0',
    '-show_entries', 'stream=codec_name,width,height,avg_frame_rate,r_frame_rate:format=duration',
    '-of', 'json', file,
  ]);
  const parsed = JSON.parse(stdout);
  const stream = parsed.streams?.[0];
  if (!stream || !Number.isInteger(stream.width) || !Number.isInteger(stream.height)) {
    throw new Error(`No readable video stream found in ${file}`);
  }
  return {
    codec: stream.codec_name ?? 'unknown',
    width: stream.width,
    height: stream.height,
    frameRate: stream.avg_frame_rate && stream.avg_frame_rate !== '0/0' ? stream.avg_frame_rate : stream.r_frame_rate,
    durationSeconds: Number.isFinite(Number(parsed.format?.duration)) ? Number(parsed.format.duration) : null,
  };
}

function percentile(sorted, fraction) {
  if (!sorted.length) return null;
  const index = Math.min(sorted.length - 1, Math.max(0, Math.ceil(sorted.length * fraction) - 1));
  return sorted[index];
}

async function main() {
  const positional = [];
  let fps = 15;
  for (const arg of process.argv.slice(2)) {
    if (arg === '--help' || arg === '-h') {
      usage();
      return;
    }
    if (arg.startsWith('--fps=')) {
      fps = Number(arg.slice('--fps='.length));
      continue;
    }
    if (arg.startsWith('--')) throw new Error(`Unknown option: ${arg}`);
    positional.push(arg);
  }
  if (positional.length !== 2 || !Number.isFinite(fps) || fps < 1 || fps > 60) {
    usage();
    process.exitCode = 2;
    return;
  }

  const reference = resolve(positional[0]);
  const candidate = resolve(positional[1]);
  const [referenceInfo, candidateInfo] = await Promise.all([probe(reference), probe(candidate)]);
  const referenceRatio = referenceInfo.width / referenceInfo.height;
  const candidateRatio = candidateInfo.width / candidateInfo.height;
  const ratioDifference = Math.abs(referenceRatio - candidateRatio) / candidateRatio;
  if (ratioDifference > 0.005) {
    process.stderr.write(`Warning: aspect ratios differ by ${(ratioDifference * 100).toFixed(2)}%; ` +
      'the reference will be letterboxed to avoid distortion.\n');
  }

  const directory = await mkdtemp(resolve(tmpdir(), 'video-fidelity-'));
  const statsPath = resolve(directory, 'ssim.log');
  try {
    const { width, height } = candidateInfo;
    const fit = `scale=${width}:${height}:force_original_aspect_ratio=decrease:flags=lanczos,` +
      `pad=${width}:${height}:(ow-iw)/2:(oh-ih)/2:color=black`;
    const filter = `[0:v]fps=${fps},${fit},settb=AVTB,setpts=PTS-STARTPTS[reference];` +
      `[1:v]fps=${fps},${fit},settb=AVTB,setpts=PTS-STARTPTS[candidate];` +
      `[reference][candidate]ssim=stats_file=${statsPath}`;
    const { stderr } = await run('ffmpeg', [
      '-hide_banner', '-i', reference, '-i', candidate,
      '-filter_complex', filter, '-an', '-f', 'null', '-',
    ]);
    const overall = stderr.match(/All:([0-9.]+)\\s+\\(([-0-9.]+)\\)/);
    if (!overall) throw new Error('FFmpeg did not return an overall SSIM result.');
    const stats = await readFile(statsPath, 'utf8');
    const frames = [...stats.matchAll(/All:([0-9.]+)/g)].map(match => Number(match[1]));
    const sorted = [...frames].sort((a, b) => a - b);
    const report = {
      reference: { file: basename(reference), ...referenceInfo },
      candidate: { file: basename(candidate), ...candidateInfo },
      comparison: {
        fps,
        framesCompared: frames.length,
        overallSsim: Number(overall[1]),
        overallSsimDb: Number(overall[2]),
        meanFrameSsim: frames.length ? frames.reduce((sum, value) => sum + value, 0) / frames.length : null,
        medianFrameSsim: percentile(sorted, 0.5),
        fifthPercentileFrameSsim: percentile(sorted, 0.05),
        worstFrameSsim: sorted[0] ?? null,
        framesBelow090: frames.filter(value => value < 0.9).length,
      },
      note: 'SSIM assumes equivalent content and matching timeline alignment; inspect frame overlays before accepting visual fidelity.',
    };
    process.stdout.write(JSON.stringify(report, null, 2) + '\n');
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}

main().catch(error => {
  process.stderr.write((error instanceof Error ? error.message : String(error)) + '\n');
  process.exitCode = 1;
});
