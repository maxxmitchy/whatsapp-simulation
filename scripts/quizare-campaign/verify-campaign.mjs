import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { CAMPAIGN_FILMS } from './campaign-manifest.mjs';

const ROOT = process.cwd();
const PUBLIC = path.join(ROOT, 'public/campaigns/quizare');
const requireExports = process.argv.includes('--require-exports');
const failures = [];
const pending = [];
const pass = (message) => console.log(`[PASS] ${message}`);
const fail = (message) => failures.push(message);
const stageSource = fs.readFileSync(path.join(ROOT, 'scripts/quizare-campaign/cinema-stage.html'), 'utf8');
if (!stageSource.includes('ILLUSTRATIVE INTERFACE · DEMO CONTENT')) fail('Film 02 is missing its illustrative-interface disclosure.');
if (stageSource.includes('/assets/motion/showcases/story-06/')) fail('Campaign stage references Motion Studio showcase assets whose rights are not cleared for commercial advertising.');

function parseTimecode(value) {
  const match = value.match(/^(\d{2}):(\d{2}):(\d{2})[,.](\d{3})$/);
  if (!match) return NaN;
  return Number(match[1]) * 3600 + Number(match[2]) * 60 + Number(match[3]) + Number(match[4]) / 1000;
}

function verifySubtitles(file, format) {
  if (!fs.existsSync(file)) return fail(`Missing ${format} subtitles: ${file}`);
  const source = fs.readFileSync(file, 'utf8');
  const times = [...source.matchAll(/(\d{2}:\d{2}:\d{2}[,.]\d{3})\s+-->\s+(\d{2}:\d{2}:\d{2}[,.]\d{3})/g)];
  if (!times.length) return fail(`${format} subtitle file has no valid cues: ${file}`);
  let previousEnd = -1;
  for (const [, startRaw, endRaw] of times) {
    const start = parseTimecode(startRaw);
    const end = parseTimecode(endRaw);
    if (!Number.isFinite(start) || !Number.isFinite(end) || start < previousEnd || end <= start || end > 120.05) {
      return fail(`${format} subtitle timing is invalid or outside 120s: ${file}`);
    }
    previousEnd = end;
  }
  pass(`${format} subtitles: ${times.length} valid cues, last end ${previousEnd.toFixed(3)}s`);
}

function probeVideo(file) {
  const raw = execFileSync('ffprobe', ['-v', 'error', '-show_streams', '-show_format', '-of', 'json', file], { encoding: 'utf8' });
  return JSON.parse(raw);
}

if (CAMPAIGN_FILMS.length !== 3) fail(`Expected exactly 3 films; found ${CAMPAIGN_FILMS.length}`);
else pass('Exactly three campaign films are configured.');
if (stageSource.includes('ILLUSTRATIVE INTERFACE · DEMO CONTENT')) pass('Film 02 illustrative-interface disclosure is present.');
for (const film of CAMPAIGN_FILMS) {
  if (film.durationSec !== 120 || film.fps !== 24) fail(`${film.slug}: expected 120 seconds at 24 FPS`);
  let lastStart = -1;
  for (const cue of film.cues) {
    if (cue.startSec < lastStart || cue.startSec < 0 || cue.startSec >= film.durationSec || !cue.text.trim()) {
      fail(`${film.slug}: invalid or unordered voiceover cue ${cue.id}`);
      break;
    }
    lastStart = cue.startSec;
  }
  verifySubtitles(path.join(PUBLIC, 'subtitles', `${film.slug}.srt`), 'SRT');
  verifySubtitles(path.join(PUBLIC, 'subtitles', `${film.slug}.vtt`), 'VTT');
  const posterRel = film.number === '01'
    ? 'assets/quizare_f1_focused_curiosity_1798543305959.jpg'
    : film.number === '02'
      ? 'quizare-repo-assets/Screenshot_20261228_234754_Chrome_acda3d19.jpg'
      : 'assets/quizare_f3_student_preparation_1798543308589.jpg';
  for (const [label, rel] of [
    ['poster', posterRel],
    ['end card', `endcards/quizare-endcard-film-${film.number}-4k.png`],
    ['QA sample sheet', `qa/${film.slug}-contact-sheet.jpg`],
  ]) {
    const file = path.join(PUBLIC, rel);
    if (!fs.existsSync(file) || fs.statSync(file).size < 1000) fail(`${film.slug}: missing or undersized ${label} (${file})`);
    else {
      pass(`${film.slug}: ${label} present (${(fs.statSync(file).size / 1024).toFixed(1)} KiB)`);
      if (label === 'end card') {
        const imageProbe = probeVideo(file);
        const imageStream = imageProbe.streams.find((stream) => stream.codec_type === 'video');
        if (!imageStream || imageStream.width !== 3840 || imageStream.height !== 2160) {
          fail(`${film.slug}: end card is not a native 3840x2160 image`);
        } else {
          pass(`${film.slug}: end card verified at 3840x2160`);
        }
      }
    }
  }
  for (const [quality, filename, expectedWidth, expectedHeight] of [
    ['1080p', `${film.slug}-1080p.mp4`, 1920, 1080],
    ['4K', `${film.slug}-4k.mp4`, 3840, 2160],
  ]) {
    const file = path.join(PUBLIC, 'films', filename);
    if (!fs.existsSync(file)) {
      pending.push(`${film.slug}: ${quality} MP4 not rendered`);
      continue;
    }
    const probe = probeVideo(file);
    const video = probe.streams.find((stream) => stream.codec_type === 'video');
    const audio = probe.streams.find((stream) => stream.codec_type === 'audio');
    const duration = Number(probe.format.duration);
    const [fpsNumerator, fpsDenominator] = (video?.r_frame_rate ?? '0/1').split('/').map(Number);
    const fps = fpsDenominator ? fpsNumerator / fpsDenominator : 0;
    if (!video || video.codec_name !== 'h264' || video.width !== expectedWidth || video.height !== expectedHeight || Math.abs(duration - 120) > 0.15 || Math.abs(fps - 24) > 0.01) {
      fail(`${film.slug}: ${quality} video stream does not match H.264 ${expectedWidth}x${expectedHeight} 24 FPS 120s spec`);
    } else if (!audio || audio.codec_name !== 'aac' || Number(audio.sample_rate) !== 48000 || Number(audio.channels) !== 2) {
      fail(`${film.slug}: ${quality} audio stream does not match AAC 48kHz stereo`);
    } else {
      pass(`${film.slug}: ${quality} MP4 verified (${expectedWidth}x${expectedHeight}, ${fps.toFixed(3)} FPS, ${duration.toFixed(3)}s, AAC 48kHz stereo)`);
    }
  }
}

if (pending.length) {
  for (const item of pending) console.log(`[PENDING] ${item}`);
}
if (requireExports && pending.length) fail(`${pending.length} expected MP4 exports are missing; use --require-exports only for final release QA.`);
if (failures.length) {
  for (const item of failures) console.error(`[FAIL] ${item}`);
  process.exitCode = 1;
} else {
  console.log(`\nCampaign preflight passed; ${pending.length} MP4 export(s) remain pending.`);
}
