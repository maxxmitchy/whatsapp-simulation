import fs from 'fs';
import path from 'path';
import { execFileSync } from 'child_process';
import { GoogleGenAI } from '@google/genai';
import { CAMPAIGN_FILMS } from './campaign-manifest.mjs';

const WORK_DIR = path.resolve('.tmp-quizare-audio');
const SUB_DIR = path.resolve('public/campaigns/quizare/subtitles');
fs.mkdirSync(WORK_DIR, { recursive: true });
fs.mkdirSync(SUB_DIR, { recursive: true });

const importedVoiceoverDir = path.resolve(process.env.QUIZARE_VOICEOVER_DIR || '.tmp-quizare-audio/imported');

function probeDuration(filePath) {
  const out = execFileSync(
    'ffprobe',
    ['-v', 'error', '-show_entries', 'format=duration', '-of', 'default=noprint_wrappers=1:nokey=1', filePath],
    { encoding: 'utf8' }
  ).trim();
  const duration = Number.parseFloat(out);
  if (!Number.isFinite(duration) || duration <= 0) {
    throw new Error(`QUIZARE_AUDIO_DURATION_INVALID: ${filePath}`);
  }
  return duration;
}

function fmtSrtTime(sec) {
  const clamped = Math.max(0, sec);
  const hours = Math.floor(clamped / 3600);
  const mins = Math.floor((clamped % 3600) / 60);
  const secs = Math.floor(clamped % 60);
  const ms = Math.round((clamped - Math.floor(clamped)) * 1000);
  const pad = (n, len = 2) => String(n).padStart(len, '0');
  return `${pad(hours)}:${pad(mins)}:${pad(secs)},${pad(ms, 3)}`;
}

function fmtVttTime(sec) {
  return fmtSrtTime(sec).replace(',', '.');
}

function wrapSubtitleLines(text, maxChars = 44) {
  const words = text.split(/\s+/);
  const lines = [];
  let current = '';
  for (const w of words) {
    if ((current + ' ' + w).trim().length <= maxChars) {
      current = (current + ' ' + w).trim();
    } else {
      if (current) lines.push(current);
      current = w;
    }
  }
  if (current) lines.push(current);
  if (lines.length <= 2) return [lines.join('\n')];
  const chunks = [];
  for (let i = 0; i < lines.length; i += 2) {
    chunks.push(lines.slice(i, i + 2).join('\n'));
  }
  return chunks;
}

// Detect natural pause gaps inside a continuous full-film narration WAV
function detectSpeechSegments(wavPath) {
  const log = execFileSync(
    'ffmpeg',
    ['-i', wavPath, '-af', 'silencedetect=noise=-38dB:d=0.45', '-f', 'null', '-'],
    { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }
  );
  // ffmpeg writes silencedetect to stderr; capture via spawn/2>&1 instead
  return log;
}

function getSpeechSegments(wavPath, totalDur) {
  let stderr = '';
  try {
    stderr = execFileSync(
      'bash',
      ['-lc', `ffmpeg -i "${wavPath}" -af "silencedetect=noise=-36dB:d=0.42" -f null - 2>&1`],
      { encoding: 'utf8' }
    );
  } catch (e) {
    stderr = String(e.stdout || e.stderr || '');
  }
  const silences = [];
  let currentStart = null;
  for (const line of stderr.split('\n')) {
    const mStart = line.match(/silence_start:\s*([0-9.]+)/);
    if (mStart) currentStart = Number.parseFloat(mStart[1]);
    const mEnd = line.match(/silence_end:\s*([0-9.]+)/);
    if (mEnd && currentStart !== null) {
      silences.push({ start: currentStart, end: Number.parseFloat(mEnd[1]) });
      currentStart = null;
    }
  }
  const segments = [];
  let cursor = 0;
  for (const s of silences) {
    if (s.start - cursor > 0.2) {
      segments.push({ start: cursor, end: s.start });
    }
    cursor = s.end;
  }
  if (totalDur - cursor > 0.2) {
    segments.push({ start: cursor, end: totalDur });
  }
  return segments;
}

async function synthesizeFullFilm(film, outPath) {
  const importedSource = ['.wav', '.mp3', '.m4a'].map((ext) => path.join(importedVoiceoverDir, `${film.slug}${ext}`)).find((candidate) => fs.existsSync(candidate));
  if (importedSource) {
    console.log(`  [Imported voiceover] ${importedSource}`);
    execFileSync(
      'ffmpeg',
      [
        '-y', '-i', importedSource,
        '-af', 'aresample=48000',
        '-ac', '1', '-c:a', 'pcm_s16le', outPath,
      ],
      { stdio: 'pipe' }
    );
    return;
  }
  if (fs.existsSync(outPath) && fs.statSync(outPath).size > 20000) {
    console.log(`  [Cache hit] ${outPath}`);
    return;
  }
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new Error(`QUIZARE_VOICEOVER_MISSING: add ${film.slug}.wav (or .mp3/.m4a) to ${importedVoiceoverDir}, or configure GEMINI_API_KEY.`);
  }
  const audioAi = new GoogleGenAI({
    apiKey,
    apiVersion: 'v1beta',
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
  // Join cues with explicit double paragraph breaks and deliberate breath pauses so each beat separates cleanly
  const scriptText = film.cues.map((c) => c.text).join('\n\n... \n\n');
  const interaction = await audioAi.interactions.create({
    model: 'gemini-3.8-flash-tts',
    input: [
      {
        type: 'text',
        text: scriptText,
        annotations: [
          {
            type: 'speech_metadata',
            style: `${film.voiceStyle}. Pause cleanly for one full second between paragraphs.`,
          },
        ],
      },
    ],
    response_format: { type: 'audio' },
    generation_config: {
      speech_config: [{ language: 'en-US', voice: film.voice }],
    },
    store: false,
  });

  const audio = interaction.output_audio;
  if (!audio?.data) {
    throw new Error(`No audio returned from gemini-3.8-flash-tts for ${film.slug}`);
  }
  const rawPath = `${outPath}.raw.wav`;
  fs.writeFileSync(rawPath, Buffer.from(audio.data, 'base64'));
  execFileSync(
    'ffmpeg',
    [
      '-y',
      '-i', rawPath,
      '-af', 'aresample=48000',
      '-ac', '1',
      '-c:a', 'pcm_s16le',
      outPath,
    ],
    { stdio: 'pipe' }
  );
  fs.rmSync(rawPath, { force: true });
}

// Group detected speech segments into N target cues proportionally by word count
function alignSegmentsToCues(segments, cues, totalDur) {
  // If segment count matches cues exactly, 1-to-1!
  if (segments.length === cues.length) {
    return cues.map((cue, idx) => ({
      ...cue,
      srcStart: segments[idx].start,
      srcEnd: segments[idx].end,
    }));
  }
  // Otherwise partition segments cleanly across cues by cumulative character weight
  const totalChars = cues.reduce((s, c) => s + c.text.length, 0) || 1;
  const result = [];
  if (segments.length >= cues.length) {
    let segIdx = 0;
    let charCum = 0;
    const totalSpeechDur = segments.reduce((s, seg) => s + (seg.end - seg.start), 0) || totalDur;
    let speechCum = 0;
    for (let i = 0; i < cues.length; i++) {
      const cue = cues[i];
      charCum += cue.text.length;
      const targetFrac = charCum / totalChars;
      const startSeg = segIdx;
      const remainingCues = cues.length - 1 - i;
      while (segIdx < segments.length - 1 - remainingCues) {
        const segDur = segments[segIdx].end - segments[segIdx].start;
        if (segIdx > startSeg && (speechCum + segDur) / totalSpeechDur > targetFrac + 0.015) break;
        speechCum += segDur;
        segIdx++;
        if (speechCum / totalSpeechDur >= targetFrac - 0.01) break;
      }
      if (i === cues.length - 1) segIdx = segments.length;
      const slice = segments.slice(startSeg, Math.max(startSeg + 1, segIdx));
      result.push({
        ...cue,
        srcStart: slice[0].start,
        srcEnd: slice[slice.length - 1].end,
      });
    }
    return result;
  }
  // Fallback: proportional time slices
  let cursor = 0;
  for (let i = 0; i < cues.length; i++) {
    const frac = cues[i].text.length / totalChars;
    const end = i === cues.length - 1 ? totalDur : cursor + totalDur * frac;
    result.push({ ...cues[i], srcStart: cursor, srcEnd: end });
    cursor = end;
  }
  return result;
}

async function processFilm(film) {
  console.log(`\n[VO] Generating single-take studio narration for ${film.slug}...`);
  const filmDir = path.join(WORK_DIR, film.slug);
  fs.mkdirSync(filmDir, { recursive: true });

  const fullWavPath = path.join(filmDir, 'full_take.wav');
  await synthesizeFullFilm(film, fullWavPath);
  const fullDur = probeDuration(fullWavPath);
  const segments = getSpeechSegments(fullWavPath, fullDur);
  console.log(`  Full take duration: ${fullDur.toFixed(2)}s | Detected ${segments.length} natural phrases for ${film.cues.length} cues.`);

  const mapped = alignSegmentsToCues(segments, film.cues, fullDur);

  // Extract each aligned phrase into its own clean clip & place at exact cinematic cue timestamp inside 120s
  const resolvedCues = [];
  let cursorEndSec = 0;
  for (let i = 0; i < mapped.length; i++) {
    const item = mapped[i];
    const clipPath = path.join(filmDir, `aligned_${item.id}.wav`);
    const sliceStart = Math.max(0, item.srcStart - 0.04);
    const sliceDur = Math.max(0.4, item.srcEnd - item.srcStart + 0.08);
    execFileSync(
      'ffmpeg',
      [
        '-y',
        '-ss', sliceStart.toFixed(3),
        '-t', sliceDur.toFixed(3),
        '-i', fullWavPath,
        '-af', 'afade=t=in:st=0:d=0.025,afade=t=out:st=' + Math.max(0.05, sliceDur - 0.04).toFixed(3) + ':d=0.04',
        '-ar', '48000',
        '-ac', '1',
        '-c:a', 'pcm_s16le',
        clipPath,
      ],
      { stdio: 'pipe' }
    );
    const dur = probeDuration(clipPath);
    const desiredStart = Math.max(item.startSec, cursorEndSec + 0.55);
    const maxAllowedStart = Math.max(cursorEndSec + 0.25, 118.8 - dur);
    const actualStart = Math.min(desiredStart, maxAllowedStart);
    const actualEnd = actualStart + dur;
    cursorEndSec = actualEnd;

    resolvedCues.push({
      id: item.id,
      text: item.text,
      targetStartSec: item.startSec,
      startSec: Number(actualStart.toFixed(3)),
      endSec: Number(actualEnd.toFixed(3)),
      durationSec: Number(dur.toFixed(3)),
      wavPath: clipPath,
    });
    console.log(`  ${item.id}: ${actualStart.toFixed(2)}s -> ${actualEnd.toFixed(2)}s (${dur.toFixed(2)}s) | ${item.text.slice(0, 54)}`);
  }

  // Assemble exact 120.000s broadcast stereo voiceover stem
  const inputs = ['-f', 'lavfi', '-t', String(film.durationSec), '-i', 'anullsrc=r=48000:cl=stereo'];
  const filters = [];
  const labels = ['[0:a]'];

  resolvedCues.forEach((cue, idx) => {
    const inputIdx = idx + 1;
    inputs.push('-i', cue.wavPath);
    const delayMs = Math.round(cue.startSec * 1000);
    filters.push(
      `[${inputIdx}:a]aformat=sample_rates=48000:channel_layouts=stereo,adelay=${delayMs}|${delayMs},apad=whole_dur=${film.durationSec}[v${idx}]`
    );
    labels.push(`[v${idx}]`);
  });

  filters.push(
    `${labels.join('')}amix=inputs=${labels.length}:duration=first:normalize=0,highpass=f=75,equalizer=f=2700:t=q:w=1.2:g=2.4,equalizer=f=180:t=q:w=1.0:g=1.2,acompressor=threshold=-20dB:ratio=2.8:attack=8:release=110:makeup=2.2,alimiter=limit=0.92[vo]`
  );

  const voMasterPath = path.join(filmDir, 'voiceover_master.wav');
  execFileSync(
    'ffmpeg',
    ['-y', ...inputs, '-filter_complex', filters.join(';'), '-map', '[vo]', '-t', String(film.durationSec), '-ar', '48000', '-ac', '2', '-c:a', 'pcm_s16le', voMasterPath],
    { stdio: 'pipe' }
  );

  // Build frame-accurate SRT and WebVTT files
  const srtLines = [];
  const vttLines = ['WEBVTT', ''];
  let subIndex = 1;

  for (const cue of resolvedCues) {
    const chunks = wrapSubtitleLines(cue.text, 44);
    const totalChars = chunks.reduce((acc, c) => acc + c.length, 0) || 1;
    let chunkCursor = cue.startSec;
    for (let i = 0; i < chunks.length; i++) {
      const chunk = chunks[i];
      const frac = chunk.length / totalChars;
      const chunkEnd = i === chunks.length - 1 ? cue.endSec : chunkCursor + cue.durationSec * frac;
      srtLines.push(`${subIndex}\n${fmtSrtTime(chunkCursor)} --> ${fmtSrtTime(chunkEnd)}\n${chunk}\n`);
      vttLines.push(`${fmtVttTime(chunkCursor)} --> ${fmtVttTime(chunkEnd)}\n${chunk}\n`);
      chunkCursor = chunkEnd;
      subIndex++;
    }
  }

  fs.writeFileSync(path.join(SUB_DIR, `${film.slug}.srt`), srtLines.join('\n'), 'utf8');
  fs.writeFileSync(path.join(SUB_DIR, `${film.slug}.vtt`), vttLines.join('\n'), 'utf8');
  fs.writeFileSync(
    path.join(filmDir, 'timings.json'),
    JSON.stringify({ filmId: film.id, slug: film.slug, durationSec: film.durationSec, cues: resolvedCues }, null, 2)
  );
  console.log(`[VO] Master + SRT + VTT written for ${film.slug} (${subIndex - 1} subtitle cues).`);
}

for (const film of CAMPAIGN_FILMS) {
  await processFilm(film);
}
console.log('\nAll three single-take studio voiceovers and synchronized subtitles completed!');
