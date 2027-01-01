import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { GoogleGenAI, Modality } from '@google/genai';

const ROOT_DIR = process.cwd();
const OUT_DIR = path.join(ROOT_DIR, 'public/assets/motion/showcases/sea-that-vanished');
const TMP_DIR = path.join(ROOT_DIR, '.tmp-sea-that-vanished-audio');

function loadEnvFile() {
  const envPath = path.join(ROOT_DIR, '.env');
  if (!fs.existsSync(envPath)) return;
  const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
  for (const raw of lines) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const eq = line.indexOf('=');
    if (eq === -1) continue;
    const key = line.slice(0, eq).trim();
    let val = line.slice(eq + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (!process.env[key]) {
      process.env[key] = val;
    }
  }
}

loadEnvFile();
fs.mkdirSync(OUT_DIR, { recursive: true });
fs.mkdirSync(TMP_DIR, { recursive: true });

const SAMPLE_RATE = 44100;
const TOTAL_SEC = 240.0;
const TOTAL_SAMPLES = Math.round(SAMPLE_RATE * TOTAL_SEC);

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function lerp(a, b, t) {
  return a + (b - a) * clamp(t, 0, 1);
}

function smoothstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function midiToFreq(midi) {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function writeStereoWav(filePath, left, right, sampleRate = SAMPLE_RATE) {
  const n = left.length;
  const dataSize = n * 4;
  const buf = Buffer.alloc(44 + dataSize);
  buf.write('RIFF', 0);
  buf.writeUInt32LE(36 + dataSize, 4);
  buf.write('WAVE', 8);
  buf.write('fmt ', 12);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20);
  buf.writeUInt16LE(2, 22);
  buf.writeUInt32LE(sampleRate, 24);
  buf.writeUInt32LE(sampleRate * 4, 28);
  buf.writeUInt16LE(4, 32);
  buf.writeUInt16LE(16, 34);
  buf.write('data', 36);
  buf.writeUInt32LE(dataSize, 40);

  let offset = 44;
  for (let i = 0; i < n; i++) {
    const l = Math.tanh(left[i] * 0.92);
    const r = Math.tanh(right[i] * 0.92);
    buf.writeInt16LE(Math.round(clamp(l, -1, 1) * 32767), offset);
    buf.writeInt16LE(Math.round(clamp(r, -1, 1) * 32767), offset + 2);
    offset += 4;
  }
  fs.writeFileSync(filePath, buf);
}

function writeMonoPcmToWav(filePath, pcmBuf, sampleRate = 24000) {
  const buf = Buffer.alloc(44 + pcmBuf.length);
  buf.write('RIFF', 0);
  buf.writeUInt32LE(36 + pcmBuf.length, 4);
  buf.write('WAVE', 8);
  buf.write('fmt ', 12);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20);
  buf.writeUInt16LE(1, 22);
  buf.writeUInt32LE(sampleRate, 24);
  buf.writeUInt32LE(sampleRate * 2, 28);
  buf.writeUInt16LE(2, 32);
  buf.writeUInt16LE(16, 34);
  buf.write('data', 36);
  buf.writeUInt32LE(pcmBuf.length, 40);
  pcmBuf.copy(buf, 44);
  fs.writeFileSync(filePath, buf);
}

function encodeMp3(wavPath, mp3Path, filterChain = null) {
  const args = ['-y', '-i', wavPath];
  if (filterChain) {
    args.push('-af', filterChain);
  }
  args.push('-ar', '44100', '-b:a', '192k', mp3Path);
  execFileSync('ffmpeg', args, { stdio: 'pipe' });
}

function probeDurationMs(filePath) {
  const out = execFileSync(
    'ffprobe',
    ['-v', 'error', '-show_entries', 'format=duration', '-of', 'default=noprint_wrappers=1:nokey=1', filePath],
    { encoding: 'utf8' },
  ).trim();
  return Math.round(parseFloat(out) * 1000);
}

// Spacious natural concert-hall reverb for BBC Earth documentary score
function applyDocumentaryReverb(left, right, wet = 0.34, decay = 0.46) {
  const n = left.length;
  const tapsL = [
    { d: Math.round(0.037 * SAMPLE_RATE), g: 0.42 },
    { d: Math.round(0.069 * SAMPLE_RATE), g: 0.32 },
    { d: Math.round(0.113 * SAMPLE_RATE), g: 0.24 },
    { d: Math.round(0.179 * SAMPLE_RATE), g: 0.16 },
  ];
  const tapsR = [
    { d: Math.round(0.041 * SAMPLE_RATE), g: 0.42 },
    { d: Math.round(0.075 * SAMPLE_RATE), g: 0.32 },
    { d: Math.round(0.121 * SAMPLE_RATE), g: 0.23 },
    { d: Math.round(0.191 * SAMPLE_RATE), g: 0.16 },
  ];
  const revL = new Float32Array(n);
  const revR = new Float32Array(n);
  const comb1 = Math.round(0.089 * SAMPLE_RATE);
  const comb2 = Math.round(0.131 * SAMPLE_RATE);
  let lpL = 0;
  let lpR = 0;

  for (let i = 0; i < n; i++) {
    let accL = 0;
    let accR = 0;
    for (let t = 0; t < tapsL.length; t++) {
      const idxL = i - tapsL[t].d;
      if (idxL >= 0) accL += left[idxL] * tapsL[t].g;
      const idxR = i - tapsR[t].d;
      if (idxR >= 0) accR += right[idxR] * tapsR[t].g;
    }
    if (i >= comb1) accL += revR[i - comb1] * decay;
    if (i >= comb2) accR += revL[i - comb2] * decay;
    lpL = lpL * 0.72 + accL * 0.28;
    lpR = lpR * 0.72 + accR * 0.28;
    revL[i] = lpL;
    revR[i] = lpR;
  }

  for (let i = 0; i < n; i++) {
    left[i] = left[i] * (1 - wet * 0.28) + revL[i] * wet;
    right[i] = right[i] * (1 - wet * 0.28) + revR[i] * wet;
  }
}

// =============================================================================
// 1. SYNTHESIZE 240.0s RESTRAINED BBC EARTH DOCUMENTARY SCORE
// =============================================================================
function addWarmCelloPad(left, right, startSec, midi, durationSec, velocity, pan = 0, warmth = 0.85) {
  const freq = midiToFreq(midi);
  const startIdx = Math.max(0, Math.round(startSec * SAMPLE_RATE));
  const endIdx = Math.min(TOTAL_SAMPLES, Math.round((startSec + durationSec) * SAMPLE_RATE));
  const gainL = velocity * Math.cos((pan + 1) * Math.PI * 0.25);
  const gainR = velocity * Math.sin((pan + 1) * Math.PI * 0.25);
  const twoPi = Math.PI * 2;
  const atk = Math.min(1.6, durationSec * 0.28);
  const rel = Math.min(2.2, durationSec * 0.32);
  let p1 = 0;
  let p2 = 0.7;
  for (let i = startIdx; i < endIdx; i++) {
    const t = (i - startIdx) / SAMPLE_RATE;
    const env = smoothstep(0, atk, t) * (1 - smoothstep(durationSec - rel, durationSec, t));
    const vib = Math.sin(twoPi * 4.4 * t) * 0.0028 * smoothstep(0.5, 2.0, t);
    p1 += (twoPi * freq * (1 + vib)) / SAMPLE_RATE;
    p2 += (twoPi * freq * 1.0018 * (1 - vib * 0.4)) / SAMPLE_RATE;
    const s =
      ((Math.sin(p1) * 0.62 +
        Math.sin(p1 * 2) * 0.22 * warmth +
        Math.sin(p1 * 3) * 0.08 * warmth) +
        (Math.sin(p2) * 0.56 + Math.sin(p2 * 2) * 0.18 * warmth)) *
      0.5 *
      env *
      0.16;
    left[i] += s * gainL;
    right[i] += s * gainR;
  }
}

function addFeltPianoNote(left, right, startSec, midi, durationSec, velocity, pan = 0) {
  const freq = midiToFreq(midi);
  const startIdx = Math.max(0, Math.round(startSec * SAMPLE_RATE));
  const endIdx = Math.min(TOTAL_SAMPLES, Math.round((startSec + durationSec) * SAMPLE_RATE));
  const gainL = velocity * Math.cos((pan + 1) * Math.PI * 0.25);
  const gainR = velocity * Math.sin((pan + 1) * Math.PI * 0.25);
  const twoPi = Math.PI * 2;
  for (let i = startIdx; i < endIdx; i++) {
    const t = (i - startIdx) / SAMPLE_RATE;
    const env = (t < 0.012 ? t / 0.012 : 1) * Math.exp(-t * (2.6 / Math.max(1.2, durationSec * 0.6)));
    const s =
      (Math.sin(twoPi * freq * t) * 0.76 +
        Math.sin(twoPi * freq * 2 * t) * 0.18 * Math.exp(-t * 3.8) +
        Math.sin(twoPi * freq * 3 * t) * 0.05 * Math.exp(-t * 7.5)) *
      env *
      0.22;
    left[i] += s * gainL;
    right[i] += s * gainR;
  }
}

function addFrenchHornSwell(left, right, startSec, midi, durationSec, velocity, pan = 0.08) {
  const freq = midiToFreq(midi);
  const startIdx = Math.max(0, Math.round(startSec * SAMPLE_RATE));
  const endIdx = Math.min(TOTAL_SAMPLES, Math.round((startSec + durationSec) * SAMPLE_RATE));
  const gainL = velocity * Math.cos((pan + 1) * Math.PI * 0.25);
  const gainR = velocity * Math.sin((pan + 1) * Math.PI * 0.25);
  const twoPi = Math.PI * 2;
  let phase = 0;
  for (let i = startIdx; i < endIdx; i++) {
    const t = (i - startIdx) / SAMPLE_RATE;
    const atk = Math.min(1.8, durationSec * 0.35);
    const rel = Math.min(2.0, durationSec * 0.35);
    const env = smoothstep(0, atk, t) * (1 - smoothstep(durationSec - rel, durationSec, t));
    phase += (twoPi * freq) / SAMPLE_RATE;
    const br = 0.35 + 0.55 * env;
    const s =
      (Math.sin(phase) * 0.62 +
        Math.sin(phase * 2) * 0.28 * br +
        Math.sin(phase * 3) * 0.12 * br +
        Math.sin(phase * 4) * 0.05 * br) *
      env *
      0.16;
    left[i] += s * gainL;
    right[i] += s * gainR;
  }
}

function addGlassHarmonic(left, right, startSec, midi, durationSec, velocity, pan = 0) {
  const freq = midiToFreq(midi);
  const startIdx = Math.max(0, Math.round(startSec * SAMPLE_RATE));
  const endIdx = Math.min(TOTAL_SAMPLES, Math.round((startSec + durationSec) * SAMPLE_RATE));
  const gainL = velocity * Math.cos((pan + 1) * Math.PI * 0.25);
  const gainR = velocity * Math.sin((pan + 1) * Math.PI * 0.25);
  const twoPi = Math.PI * 2;
  for (let i = startIdx; i < endIdx; i++) {
    const t = (i - startIdx) / SAMPLE_RATE;
    const env = smoothstep(0, 0.35, t) * Math.exp(-t * 0.72);
    const s =
      (Math.sin(twoPi * freq * t) * 0.85 + Math.sin(twoPi * freq * 2.002 * t) * 0.15 * Math.exp(-t * 1.4)) *
      env *
      0.12;
    left[i] += s * gainL;
    right[i] += s * gainR;
  }
}

function generateDocumentaryScoreMp3() {
  console.log('Synthesizing 240.0s restrained BBC Earth documentary score...');
  const left = new Float32Array(TOTAL_SAMPLES);
  const right = new Float32Array(TOTAL_SAMPLES);

  // Harmonic progression across 8 x 30s sequences (D minor / Dorian -> F major -> C -> Bb -> D major finale)
  const sequences = [
    // Seq 01 (0-30s): Wonder & mystery — expansive D minor9 felt piano & deep cello
    { start: 0, chords: [[38, 50, 57, 64], [38, 50, 57, 62], [34, 46, 53, 62], [36, 48, 55, 64]], mood: 'wonder' },
    // Seq 02 (30-60s): Tectonic slow movement — grounded A/D pedal, measured piano pulses
    { start: 30, chords: [[38, 45, 57, 62], [33, 45, 52, 60], [34, 46, 53, 60], [33, 45, 52, 57]], mood: 'tectonic' },
    // Seq 03 (60-90s): Arid evaporation & shrinking sea — stark open 5ths, sparse high glass harmonics
    { start: 60, chords: [[38, 45, 53, 62], [36, 43, 52, 60], [34, 41, 50, 58], [33, 40, 50, 57]], mood: 'arid' },
    // Seq 04 (90-120s): Deep subsurface salt giant — resonant abyssal cello + crystalline harmonics
    { start: 90, chords: [[34, 46, 53, 65], [36, 48, 55, 64], [38, 50, 57, 65], [33, 45, 57, 64]], mood: 'subsurface' },
    // Seq 05 (120-150s): Atlantic returns (Zanclean model) — deep horn & surging string momentum
    { start: 120, chords: [[38, 50, 57, 65], [41, 53, 60, 69], [43, 55, 62, 67], [38, 50, 57, 69]], mood: 'surge' },
    // Seq 06 (150-180s): Underwater life returns — luminous F major / D minor9 liquid piano & shimmer
    { start: 150, chords: [[41, 53, 60, 69], [43, 55, 62, 71], [45, 57, 64, 72], [41, 53, 60, 69]], mood: 'underwater' },
    // Seq 07 (180-210s): Field evidence — warm grounded acoustic documentary reflection
    { start: 180, chords: [[38, 50, 57, 62], [36, 48, 55, 64], [34, 46, 53, 62], [45, 52, 57, 64]], mood: 'evidence' },
    // Seq 08 (210-240s): The Sea We Know — noble contemplative D major horizon resolution
    { start: 210, chords: [[38, 50, 57, 66], [43, 55, 62, 71], [45, 57, 64, 69], [38, 50, 57, 66]], mood: 'finale' },
  ];

  for (const seq of sequences) {
    for (let cIdx = 0; cIdx < seq.chords.length; cIdx++) {
      const chordStart = seq.start + cIdx * 7.5;
      const [bass, tenor, alto, soprano] = seq.chords[cIdx];
      const isSurge = seq.mood === 'surge';
      const isFinale = seq.mood === 'finale';
      const padVel = isSurge ? 0.62 : isFinale ? 0.56 : 0.44;

      addWarmCelloPad(left, right, chordStart, bass, 8.2, padVel, -0.22, isSurge ? 0.96 : 0.80);
      addWarmCelloPad(left, right, chordStart + 0.3, tenor, 7.9, padVel * 0.78, 0.18, 0.82);
      addWarmCelloPad(left, right, chordStart + 0.8, alto, 7.2, padVel * 0.58, -0.14, 0.76);

      if (isSurge) {
        addFrenchHornSwell(left, right, chordStart + 0.6, tenor, 6.2, 0.58, 0.08);
        addFrenchHornSwell(left, right, chordStart + 1.4, soprano - 12, 5.2, 0.46, -0.12);
      } else if (isFinale && cIdx >= 2) {
        addFrenchHornSwell(left, right, chordStart + 0.5, alto, 6.8, 0.48, 0.05);
      }

      // Gentle contemplative felt-piano documentary motif (never busy or distracting)
      const motifOffsets =
        seq.mood === 'arid'
          ? [0.4, 3.6, 5.8]
          : seq.mood === 'underwater'
            ? [0.3, 1.8, 3.3, 4.8, 6.1]
            : [0.4, 2.2, 4.1, 5.9];
      const motifPitches = [soprano, alto + 12, soprano + 2, tenor + 12, alto + 12];
      for (let m = 0; m < motifOffsets.length; m++) {
        const noteTime = chordStart + motifOffsets[m];
        if (noteTime >= 237.5) continue;
        const pitch = motifPitches[(m + cIdx) % motifPitches.length];
        addFeltPianoNote(
          left,
          right,
          noteTime,
          pitch,
          3.4,
          seq.mood === 'arid' ? 0.36 : 0.42,
          m % 2 === 0 ? -0.18 : 0.22,
        );
      }

      // Subtle glass/crystalline harmonics in evaporation, subsurface halite, and underwater sequences
      if (seq.mood === 'arid' || seq.mood === 'subsurface' || seq.mood === 'underwater' || seq.mood === 'finale') {
        addGlassHarmonic(left, right, chordStart + 1.2, soprano + 12, 5.4, 0.34, 0.26);
        addGlassHarmonic(left, right, chordStart + 4.4, alto + 24, 4.6, 0.26, -0.24);
      }
    }
  }

  // Final serene D major horizon chord ringing out through 240s
  addWarmCelloPad(left, right, 231.5, 38, 8.4, 0.54, -0.15, 0.85);
  addWarmCelloPad(left, right, 231.8, 50, 8.1, 0.46, 0.15, 0.86);
  addWarmCelloPad(left, right, 232.0, 57, 7.9, 0.42, -0.08, 0.88);
  addWarmCelloPad(left, right, 232.2, 66, 7.7, 0.38, 0.1, 0.90);
  addFeltPianoNote(left, right, 233.2, 74, 6.2, 0.44, 0.0);

  applyDocumentaryReverb(left, right, 0.36, 0.48);

  for (let i = 0; i < TOTAL_SAMPLES; i++) {
    const t = i / SAMPLE_RATE;
    const masterEnv = smoothstep(0, 2.2, t) * (1 - smoothstep(236.2, 239.9, t));
    left[i] *= masterEnv * 0.78;
    right[i] *= masterEnv * 0.78;
  }

  const wavPath = path.join(TMP_DIR, 'score-mediterranean-documentary.wav');
  const mp3Path = path.join(OUT_DIR, 'score-mediterranean-documentary.mp3');
  writeStereoWav(wavPath, left, right);
  encodeMp3(wavPath, mp3Path);
  console.log(`  -> score-mediterranean-documentary.mp3 (${probeDurationMs(mp3Path)}ms)`);
}

// =============================================================================
// 2. SYNTHESIZE 240.0s NATURAL ENVIRONMENTAL SOUNDSCAPE
// =============================================================================
function addSubtleTap(left, right, startSec, baseFreq, amp, pan) {
  const startIdx = Math.max(0, Math.round(startSec * SAMPLE_RATE));
  const endIdx = Math.min(TOTAL_SAMPLES, Math.round((startSec + 0.18) * SAMPLE_RATE));
  const gainL = amp * Math.cos((pan + 1) * Math.PI * 0.25);
  const gainR = amp * Math.sin((pan + 1) * Math.PI * 0.25);
  for (let i = startIdx; i < endIdx; i++) {
    const t = (i - startIdx) / SAMPLE_RATE;
    const env = (t < 0.002 ? t / 0.002 : 1) * Math.exp(-t * 32);
    const s =
      (Math.sin(Math.PI * 2 * baseFreq * t) * 0.65 +
        Math.sin(Math.PI * 2 * baseFreq * 1.72 * t) * 0.25 +
        Math.sin(Math.PI * 2 * baseFreq * 2.91 * t) * 0.1) *
      env;
    left[i] += s * gainL;
    right[i] += s * gainR;
  }
}

function generateAmbienceMp3() {
  console.log('Synthesizing 240.0s Mediterranean ocean, wind, tectonic, cascade & field soundscape...');
  const left = new Float32Array(TOTAL_SAMPLES);
  const right = new Float32Array(TOTAL_SAMPLES);
  const rand = mulberry32(59653301);

  let lpSurfL = 0;
  let lpSurfR = 0;
  let lpWindL = 0;
  let lpWindR = 0;
  let lpDeepL = 0;
  let lpDeepR = 0;
  let bpWaterL = 0;
  let bpWaterR = 0;
  let prevNoiseL = 0;
  let prevNoiseR = 0;

  for (let i = 0; i < TOTAL_SAMPLES; i++) {
    const t = i / SAMPLE_RATE;
    const nL = rand() * 2 - 1;
    const nR = rand() * 2 - 1;

    // Ocean surf (low-passed slowly swelling pink noise)
    lpSurfL = lpSurfL * 0.975 + nL * 0.025;
    lpSurfR = lpSurfR * 0.975 + nR * 0.025;
    const surfSwell = 0.55 + 0.45 * Math.sin(t * 0.62) * Math.sin(t * 0.21 + 0.7);

    // Dry arid wind over salt flats / cliffs (band-shaped moving air)
    const hpL = nL - prevNoiseL * 0.86;
    const hpR = nR - prevNoiseR * 0.86;
    prevNoiseL = nL;
    prevNoiseR = nR;
    lpWindL = lpWindL * 0.93 + hpL * 0.07;
    lpWindR = lpWindR * 0.93 + hpR * 0.07;
    const windGust = 0.55 + 0.45 * Math.sin(t * 0.41 + 1.2);

    // Deep geological / tectonic / submarine resonance
    lpDeepL = lpDeepL * 0.994 + nL * 0.006;
    lpDeepR = lpDeepR * 0.994 + nR * 0.006;
    const tectonicHum = Math.sin(Math.PI * 2 * 44 * t) * 0.05 + Math.sin(Math.PI * 2 * 63 * t) * 0.03;

    // Rushing Zanclean water cascade (broad energetic water roar)
    bpWaterL = bpWaterL * 0.82 + nL * 0.18;
    bpWaterR = bpWaterR * 0.82 + nR * 0.18;

    // Sequence envelopes
    const wSeq1Ocean = smoothstep(0, 2, t) * (1 - smoothstep(26, 31, t));
    const wSeq2Tectonic = smoothstep(28, 33, t) * (1 - smoothstep(57, 62, t));
    const wSeq3Arid = smoothstep(58, 63, t) * (1 - smoothstep(87, 92, t));
    const wSeq4Deep = smoothstep(88, 93, t) * (1 - smoothstep(117, 122, t));
    const wSeq5Cascade = smoothstep(119, 124, t) * (1 - smoothstep(147, 152, t));
    const wSeq6Underwater = smoothstep(148, 153, t) * (1 - smoothstep(177, 182, t));
    const wSeq7Field = smoothstep(179, 184, t) * (1 - smoothstep(207, 212, t));
    const wSeq8Modern = smoothstep(209, 213, t) * (1 - smoothstep(229, 237, t));

    let sL = 0;
    let sR = 0;

    // Seq 1: Open Mediterranean aerial ocean & gentle breeze
    sL += (lpSurfL * 0.42 * surfSwell + lpWindL * 0.14 * windGust) * wSeq1Ocean;
    sR += (lpSurfR * 0.42 * surfSwell + lpWindR * 0.14 * windGust) * wSeq1Ocean;

    // Seq 2: Tectonic gateway constriction — subtle low earth rumble & current
    sL += (lpDeepL * 0.65 + tectonicHum + lpSurfL * 0.24) * wSeq2Tectonic;
    sR += (lpDeepR * 0.65 + tectonicHum + lpSurfR * 0.24) * wSeq2Tectonic;

    // Seq 3: Arid evaporating salt basin — dry wind across flats + subtle shimmer crackle
    const saltCrackle = rand() > 0.9985 ? (rand() * 2 - 1) * 0.08 : 0;
    sL += (lpWindL * 0.34 * windGust + lpDeepL * 0.28 + saltCrackle) * wSeq3Arid;
    sR += (lpWindR * 0.34 * windGust + lpDeepR * 0.28 + saltCrackle) * wSeq3Arid;

    // Seq 4: Deep submarine cutaway — muffled abyssal current & calm geological pulse
    sL += (lpDeepL * 0.85 + Math.sin(Math.PI * 2 * 52 * t) * 0.03) * wSeq4Deep;
    sR += (lpDeepR * 0.85 + Math.sin(Math.PI * 2 * 52.4 * t) * 0.03) * wSeq4Deep;

    // Seq 5: Zanclean Atlantic reconnection cascade — roaring rushing water surging in
    const surgeBuild = 0.45 + 0.55 * smoothstep(122, 134, t);
    sL += (bpWaterL * 0.28 * surgeBuild + lpSurfL * 0.68 * surgeBuild + lpDeepL * 0.65) * wSeq5Cascade;
    sR += (bpWaterR * 0.28 * surgeBuild + lpSurfR * 0.68 * surgeBuild + lpDeepR * 0.65) * wSeq5Cascade;

    // Seq 6: Tranquil underwater recovery — muffled deep ocean + delicate rising bubbles
    const bubble = Math.sin(t * 2.1) > 0.96 ? Math.sin(Math.PI * 2 * (420 + (t % 1) * 260) * t) * 0.035 : 0;
    sL += (lpDeepL * 0.72 + lpSurfL * 0.22 + bubble) * wSeq6Underwater;
    sR += (lpDeepR * 0.72 + lpSurfR * 0.22 + bubble * 0.8) * wSeq6Underwater;

    // Seq 7: Sunlit Sicilian/Spanish outcrop fieldwork — warm hillside breeze
    sL += (lpWindL * 0.24 * windGust + lpSurfL * 0.08) * wSeq7Field;
    sR += (lpWindR * 0.24 * windGust + lpSurfR * 0.08) * wSeq7Field;

    // Seq 8: Modern coastline surf fading into serene orbital air
    sL += (lpSurfL * 0.44 * surfSwell + lpWindL * 0.12) * wSeq8Modern;
    sR += (lpSurfR * 0.44 * surfSwell + lpWindR * 0.12) * wSeq8Modern;

    const fade = smoothstep(0, 1.5, t) * (1 - smoothstep(236.5, 239.9, t));
    left[i] = sL * fade * 0.72;
    right[i] = sR * fade * 0.72;
  }

  // Subtle realistic geologist rock-hammer taps on selenite gypsum in Sequence 07 (180-210s)
  addSubtleTap(left, right, 191.6, 1340, 0.14, -0.22);
  addSubtleTap(left, right, 192.45, 1480, 0.11, -0.20);
  addSubtleTap(left, right, 199.1, 1260, 0.12, 0.18);

  const wavPath = path.join(TMP_DIR, 'sfx-mediterranean-ambience.wav');
  const mp3Path = path.join(OUT_DIR, 'sfx-mediterranean-ambience.mp3');
  writeStereoWav(wavPath, left, right);
  encodeMp3(wavPath, mp3Path);
  console.log(`  -> sfx-mediterranean-ambience.mp3 (${probeDurationMs(mp3Path)}ms)`);
}

// =============================================================================
// 3. GENERATE ALL 8 DOCUMENTARY NARRATION CLIPS (Gemini TTS, Authoritative Voice)
// =============================================================================
const NARRATOR_STYLE =
  'Calm, mature, authoritative British natural-history science documentary narrator in the tradition of BBC Earth and National Geographic; measured unhurried pacing with clear scientific precision, warm gravitas, natural breathing pauses, and zero theatrical melodrama';

const DOCUMENTARY_NARRATION_SEGMENTS = [
  {
    id: 'vo-seq-01',
    sequence: 1,
    title: 'The Impossible Question',
    text: "What if one of the world's most famous seas almost disappeared? Today, the Mediterranean is one of the world's most recognisable seas. But millions of years ago, this enormous basin experienced a transformation so dramatic that its waters retreated, leaving behind vast deposits of salt. How could an entire sea change so profoundly?",
  },
  {
    id: 'vo-seq-02',
    sequence: 2,
    title: 'The Connection',
    text: 'Earlier in the Miocene, the Mediterranean lost its eastern connection to the Indian Ocean. Its survival depended on narrow western gateways linking it to the Atlantic. As Africa slowly converged with Europe, tectonic uplift and shifting sea levels gradually constricted those marine corridors, turning an open sea into a vulnerable, semi-enclosed basin.',
  },
  {
    id: 'vo-seq-03',
    sequence: 3,
    title: 'The Evaporation',
    text: 'Around five point nine six million years ago, Atlantic inflow became severely restricted. Under a warm, arid climate, evaporation far outpaced rivers and rainfall. Across multiple stages, and differently between western and eastern sub-basins, shorelines retreated, water levels fell, and trapped waters grew increasingly saline, precipitating vast crusts of gypsum and salt.',
  },
  {
    id: 'vo-seq-04',
    sequence: 4,
    title: 'The World Below',
    text: "Deep beneath today's Mediterranean seafloor lies a monumental geological archive. Seismic surveys and ocean drilling reveal layered evaporites of gypsum and halite rock salt, exceeding a kilometre in thickness across parts of the deep basins. Between five point five nine and five point five five million years ago, this vast salt giant accumulated on an unprecedented scale.",
  },
  {
    id: 'vo-seq-05',
    sequence: 5,
    title: 'The Atlantic Returns',
    text: 'Around five point three three million years ago, at the start of the Zanclean age, Atlantic waters reconnected through the Strait of Gibraltar. One prominent geological model proposes a colossal flood carving a deep channel across the sill and refilling the basin within months to a few years. Yet scientists continue to debate the exact speed and magnitude of this reconnection.',
  },
  {
    id: 'vo-seq-06',
    sequence: 6,
    title: 'Life Returns',
    text: 'As open-ocean exchange returned, normal salinity and deep marine circulation gradually re-established across the basin. During the crisis, extreme salinity had devastated many native marine species while brackish habitats briefly spread. With the Zanclean reconnection, Atlantic ocean life recolonised the Mediterranean, rebuilding rich marine ecosystems across its newly flooded depths.',
  },
  {
    id: 'vo-seq-07',
    sequence: 7,
    title: 'The Evidence',
    text: 'We know this extraordinary history from direct physical evidence. Across exposed outcrops in Sicily, southern Spain, and Italy, field geologists examine towering beds of crystalline gypsum, fossil micro-organisms, and ancient erosion surfaces, alongside sediment cores drilled from the seafloor. Separating direct rock observations from scientific models remains essential to reading the crisis accurately.',
  },
  {
    id: 'vo-seq-08',
    sequence: 8,
    title: 'The Sea We Know',
    text: 'The Mediterranean we know today is not a permanent feature of our planet. Its history is written in the rocks beneath it. Millions of years ago, an extraordinary geological transformation reshaped this basin. And the evidence is still there, waiting to be read.',
  },
];

async function generateVoiceWithInteractionsTTS(audioAi, segment, model) {
  const interaction = await audioAi.interactions.create({
    model,
    input: [
      {
        type: 'text',
        text: segment.text,
        annotations: [
          {
            type: 'speech_metadata',
            style: NARRATOR_STYLE,
          },
        ],
      },
    ],
    response_format: { type: 'audio' },
    generation_config: {
      speech_config: [
        {
          language: 'en-GB',
          voice: 'Charon',
        },
      ],
    },
    store: false,
  });

  const audio = interaction.output_audio;
  if (!audio?.data) {
    throw new Error(`No output_audio returned by ${model}`);
  }
  return Buffer.from(audio.data, 'base64');
}

async function generateVoiceWithLiveFallback(segment) {
  const liveAi = new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY,
    apiVersion: 'v1alpha',
  });
  return new Promise((resolve, reject) => {
    const pcmChunks = [];
    let settled = false;
    const timeout = setTimeout(() => {
      if (!settled) {
        settled = true;
        reject(new Error('Live API timeout'));
      }
    }, 45000);

    liveAi.live
      .connect({
        model: 'gemini-4-live',
        config: {
          responseModalities: [Modality.AUDIO],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: 'Charon' },
            },
          },
          systemInstruction:
            'You are a calm, authoritative BBC Earth science documentary narrator. Read ONLY the exact text provided with warm gravitas, natural documentary pauses, and clear British diction. Never add or remove words.',
        },
        callbacks: {
          onopen: () => {},
          onmessage: msg => {
            const parts = msg?.serverContent?.modelTurn?.parts ?? [];
            for (const part of parts) {
              if (part?.inlineData?.data) {
                pcmChunks.push(Buffer.from(part.inlineData.data, 'base64'));
              }
            }
            if (msg?.serverContent?.turnComplete && !settled) {
              settled = true;
              clearTimeout(timeout);
              resolve(Buffer.concat(pcmChunks));
            }
          },
          onerror: err => {
            if (!settled) {
              settled = true;
              clearTimeout(timeout);
              reject(err);
            }
          },
          onclose: () => {
            if (!settled) {
              settled = true;
              clearTimeout(timeout);
              if (pcmChunks.length > 0) {
                resolve(Buffer.concat(pcmChunks));
              } else {
                reject(new Error('Live socket closed without audio'));
              }
            }
          },
        },
      })
      .then(session => {
        session.sendClientContent({
          turns: [
            {
              role: 'user',
              parts: [
                {
                  text: `Read this exact documentary narration cleanly and calmly: "${segment.text}"`,
                },
              ],
            },
          ],
          turnComplete: true,
        });
      })
      .catch(err => {
        if (!settled) {
          settled = true;
          clearTimeout(timeout);
          reject(err);
        }
      });
  });
}

async function generateDocumentaryNarration() {
  if (!process.env.GEMINI_API_KEY) {
    throw new Error('GEMINI_API_KEY is missing from environment / .env');
  }

  const audioAi = new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY,
    apiVersion: 'v1beta',
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });

  console.log('Generating 8 BBC-style documentary narration tracks...');
  const manifest = [];

  for (const seg of DOCUMENTARY_NARRATION_SEGMENTS) {
    const wavPath = path.join(TMP_DIR, `${seg.id}.wav`);
    const mp3Path = path.join(OUT_DIR, `${seg.id}.mp3`);

    let generated = false;
    for (const model of ['gemini-3.8-flash-lite-tts', 'gemini-3.8-flash-tts']) {
      try {
        const wavBuf = await generateVoiceWithInteractionsTTS(audioAi, seg, model);
        fs.writeFileSync(wavPath, wavBuf);
        console.log(`  [TTS ${model}] ${seg.id}`);
        generated = true;
        break;
      } catch (err) {
        console.warn(`  [TTS ${model}] failed for ${seg.id}:`, err?.message || err);
      }
    }

    if (!generated) {
      console.log(`  [Fallback gemini-4-live] ${seg.id}`);
      const pcmBuf = await generateVoiceWithLiveFallback(seg);
      writeMonoPcmToWav(wavPath, pcmBuf, 24000);
    }

    // Warm documentary broadcast mastering (subtle presence, controlled dynamics, zero harshness)
    const filter = 'highpass=f=75,lowpass=f=11500,loudnorm=I=-16:TP=-1.5:LRA=9';
    encodeMp3(wavPath, mp3Path, filter);
    const durationMs = probeDurationMs(mp3Path);
    const bytes = fs.statSync(mp3Path).size;
    manifest.push({ id: seg.id, sequence: seg.sequence, durationMs, bytes });
    console.log(`  -> ${seg.id}.mp3 (${durationMs}ms, ${bytes} bytes)`);
  }

  return manifest;
}

async function main() {
  generateDocumentaryScoreMp3();
  generateAmbienceMp3();
  const narrationManifest = await generateDocumentaryNarration();

  console.log('\n=== THE SEA THAT VANISHED — AUDIO MANIFEST ===');
  const files = fs.readdirSync(OUT_DIR).sort();
  for (const f of files) {
    const full = path.join(OUT_DIR, f);
    console.log(`  - ${f}: ${probeDurationMs(full)}ms (${fs.statSync(full).size} bytes)`);
  }

  // Verify every narration clip fits comfortably inside its 30,000ms sequence
  for (const item of narrationManifest) {
    if (item.durationMs > 28200) {
      console.warn(`WARNING: ${item.id} is ${item.durationMs}ms — very close to 30000ms sequence boundary!`);
    }
  }

  fs.rmSync(TMP_DIR, { recursive: true, force: true });
}

main().catch(err => {
  console.error('Failed generating THE SEA THAT VANISHED audio:', err);
  process.exit(1);
});
