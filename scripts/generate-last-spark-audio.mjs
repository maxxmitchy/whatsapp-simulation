import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { GoogleGenAI, Modality } from '@google/genai';

const ROOT_DIR = process.cwd();
const OUT_DIR = path.join(ROOT_DIR, 'public/assets/motion/showcases/last-spark');
const TMP_DIR = path.join(ROOT_DIR, '.tmp-last-spark-audio');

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
const TOTAL_SEC = 120.0;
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

// Deterministic PRNG for noise/foley reproducibility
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
  const dataSize = n * 4; // 2 channels * 16-bit
  const buf = Buffer.alloc(44 + dataSize);
  buf.write('RIFF', 0);
  buf.writeUInt32LE(36 + dataSize, 4);
  buf.write('WAVE', 8);
  buf.write('fmt ', 12);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20); // PCM
  buf.writeUInt16LE(2, 22); // stereo
  buf.writeUInt32LE(sampleRate, 24);
  buf.writeUInt32LE(sampleRate * 4, 28);
  buf.writeUInt16LE(4, 32);
  buf.writeUInt16LE(16, 34);
  buf.write('data', 36);
  buf.writeUInt32LE(dataSize, 40);

  let offset = 44;
  for (let i = 0; i < n; i++) {
    // Gentle soft-clipping limiter so transients stay warm and never clip
    const l = Math.tanh(left[i] * 0.96);
    const r = Math.tanh(right[i] * 0.96);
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

// Subtle cinema hall stereo reverb (Schroeder multi-tap + smooth feedback)
function applyCinemaHallReverb(left, right, wet = 0.28, decay = 0.44) {
  const n = left.length;
  const tapsL = [
    { d: Math.round(0.031 * SAMPLE_RATE), g: 0.46 },
    { d: Math.round(0.053 * SAMPLE_RATE), g: 0.36 },
    { d: Math.round(0.089 * SAMPLE_RATE), g: 0.28 },
    { d: Math.round(0.143 * SAMPLE_RATE), g: 0.21 },
    { d: Math.round(0.217 * SAMPLE_RATE), g: 0.14 },
  ];
  const tapsR = [
    { d: Math.round(0.037 * SAMPLE_RATE), g: 0.46 },
    { d: Math.round(0.061 * SAMPLE_RATE), g: 0.35 },
    { d: Math.round(0.097 * SAMPLE_RATE), g: 0.27 },
    { d: Math.round(0.157 * SAMPLE_RATE), g: 0.20 },
    { d: Math.round(0.233 * SAMPLE_RATE), g: 0.14 },
  ];
  const revL = new Float32Array(n);
  const revR = new Float32Array(n);

  const comb1 = Math.round(0.079 * SAMPLE_RATE);
  const comb2 = Math.round(0.113 * SAMPLE_RATE);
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
    // Warm low-pass damping in the hall
    lpL = lpL * 0.72 + accL * 0.28;
    lpR = lpR * 0.72 + accR * 0.28;
    revL[i] = lpL;
    revR[i] = lpR;
  }

  for (let i = 0; i < n; i++) {
    left[i] = left[i] * (1 - wet * 0.35) + revL[i] * wet;
    right[i] = right[i] * (1 - wet * 0.35) + revR[i] * wet;
  }
}

// =============================================================================
// 1. SYNTHESIZE 120.0s EMOTIONAL ORCHESTRAL FILM SCORE
// =============================================================================
function addFeltPianoNote(left, right, startSec, midi, durationSec, velocity, pan = 0) {
  const freq = midiToFreq(midi);
  const startIdx = Math.max(0, Math.round(startSec * SAMPLE_RATE));
  const totalDur = durationSec + 1.8;
  const endIdx = Math.min(TOTAL_SAMPLES, Math.round((startSec + totalDur) * SAMPLE_RATE));
  const gainL = velocity * Math.cos((pan + 1) * Math.PI * 0.25);
  const gainR = velocity * Math.sin((pan + 1) * Math.PI * 0.25);

  const twoPi = Math.PI * 2;
  const decayRate = 1.15 / Math.max(0.65, durationSec * 0.65);

  for (let i = startIdx; i < endIdx; i++) {
    const t = (i - startIdx) / SAMPLE_RATE;
    const attack = t < 0.014 ? t / 0.014 : 1;
    const env = attack * Math.exp(-t * decayRate);
    // Warm felt piano overtone series (gentle 2nd/3rd harmonics, very soft 4th)
    const f1 = Math.sin(twoPi * freq * t);
    const f2 = 0.36 * Math.sin(twoPi * freq * 2.0007 * t) * Math.exp(-t * 1.6);
    const f3 = 0.14 * Math.sin(twoPi * freq * 3.0019 * t) * Math.exp(-t * 2.8);
    const f4 = 0.04 * Math.sin(twoPi * freq * 4.004 * t) * Math.exp(-t * 4.2);
    const hammer = t < 0.025 ? Math.sin(twoPi * freq * 0.5 * t) * (1 - t / 0.025) * 0.16 : 0;
    const sample = (f1 + f2 + f3 + f4 + hammer) * env * 0.22;
    left[i] += sample * gainL;
    right[i] += sample * gainR;
  }
}

function addBowedStringNote(left, right, startSec, midi, durationSec, velocity, pan = 0, warmth = 1.0) {
  const freq = midiToFreq(midi);
  const startIdx = Math.max(0, Math.round(startSec * SAMPLE_RATE));
  const endIdx = Math.min(TOTAL_SAMPLES, Math.round((startSec + durationSec) * SAMPLE_RATE));
  const gainL = velocity * Math.cos((pan + 1) * Math.PI * 0.25);
  const gainR = velocity * Math.sin((pan + 1) * Math.PI * 0.25);
  const twoPi = Math.PI * 2;
  const atk = Math.min(0.85, durationSec * 0.28);
  const rel = Math.min(1.1, durationSec * 0.32);

  let phase1 = 0;
  let phase2 = 0.31;
  for (let i = startIdx; i < endIdx; i++) {
    const t = (i - startIdx) / SAMPLE_RATE;
    const envAtk = smoothstep(0, atk, t);
    const envRel = 1 - smoothstep(durationSec - rel, durationSec, t);
    const env = envAtk * envRel;

    const vibDepth = smoothstep(0.35, 1.3, t) * 0.0042;
    const vib = Math.sin(twoPi * 5.2 * t) * vibDepth;
    const instFreq1 = freq * (1 + vib);
    const instFreq2 = freq * 1.0022 * (1 - vib * 0.6);

    phase1 += (twoPi * instFreq1) / SAMPLE_RATE;
    phase2 += (twoPi * instFreq2) / SAMPLE_RATE;

    // Rich warm bowed string harmonics (avoid harsh aliasing)
    const s1 =
      Math.sin(phase1) * 0.62 +
      Math.sin(phase1 * 2) * 0.26 * warmth +
      Math.sin(phase1 * 3) * 0.12 * warmth +
      Math.sin(phase1 * 4) * 0.05 * warmth;
    const s2 =
      Math.sin(phase2) * 0.58 +
      Math.sin(phase2 * 2) * 0.22 * warmth +
      Math.sin(phase2 * 3) * 0.09 * warmth;

    const sample = (s1 + s2) * 0.5 * env * 0.16;
    left[i] += sample * gainL;
    right[i] += sample * gainR;
  }
}

function addFrenchHornSwell(left, right, startSec, midi, durationSec, velocity, pan = 0.12) {
  const freq = midiToFreq(midi);
  const startIdx = Math.max(0, Math.round(startSec * SAMPLE_RATE));
  const endIdx = Math.min(TOTAL_SAMPLES, Math.round((startSec + durationSec) * SAMPLE_RATE));
  const gainL = velocity * Math.cos((pan + 1) * Math.PI * 0.25);
  const gainR = velocity * Math.sin((pan + 1) * Math.PI * 0.25);
  const twoPi = Math.PI * 2;
  let phase = 0;

  for (let i = startIdx; i < endIdx; i++) {
    const t = (i - startIdx) / SAMPLE_RATE;
    const env = smoothstep(0, Math.min(0.9, durationSec * 0.35), t) *
      (1 - smoothstep(durationSec * 0.68, durationSec, t));
    const brassBloom = 0.55 + 0.45 * env;
    phase += (twoPi * freq * (1 + Math.sin(twoPi * 4.5 * t) * 0.0018)) / SAMPLE_RATE;
    const sample =
      (Math.sin(phase) * 0.64 +
        Math.sin(phase * 2) * 0.34 * brassBloom +
        Math.sin(phase * 3) * 0.15 * brassBloom +
        Math.sin(phase * 4) * 0.05 * brassBloom) *
      env *
      0.17;
    left[i] += sample * gainL;
    right[i] += sample * gainR;
  }
}

function addPizzicatoPluck(left, right, startSec, midi, velocity, pan = -0.2) {
  const freq = midiToFreq(midi);
  const startIdx = Math.max(0, Math.round(startSec * SAMPLE_RATE));
  const endIdx = Math.min(TOTAL_SAMPLES, Math.round((startSec + 0.75) * SAMPLE_RATE));
  const gainL = velocity * Math.cos((pan + 1) * Math.PI * 0.25);
  const gainR = velocity * Math.sin((pan + 1) * Math.PI * 0.25);
  const twoPi = Math.PI * 2;
  for (let i = startIdx; i < endIdx; i++) {
    const t = (i - startIdx) / SAMPLE_RATE;
    const env = (t < 0.005 ? t / 0.005 : 1) * Math.exp(-t * 7.5);
    const sample =
      (Math.sin(twoPi * freq * t) * 0.72 +
        Math.sin(twoPi * freq * 2 * t) * 0.28 * Math.exp(-t * 10)) *
      env *
      0.24;
    left[i] += sample * gainL;
    right[i] += sample * gainR;
  }
}

function generateOrchestralScoreMp3() {
  console.log('Synthesizing 120.0s emotional orchestral score...');
  const left = new Float32Array(TOTAL_SAMPLES);
  const right = new Float32Array(TOTAL_SAMPLES);

  // =========================================================================
  // SHOT 01 (0-15s): Forgotten Palace — Sparse melancholic D minor solo piano + low cello drone
  // =========================================================================
  addBowedStringNote(left, right, 0.4, 38, 14.4, 0.62, -0.15, 0.78); // D2 cello drone
  addBowedStringNote(left, right, 2.0, 45, 12.6, 0.36, 0.18, 0.72);  // A2 fifth

  const shot1Piano = [
    [1.2, 62, 2.6, 0.62, -0.18], // D4
    [2.8, 69, 2.4, 0.58, 0.12],  // A4
    [4.4, 65, 2.6, 0.54, -0.05], // F4
    [6.1, 64, 2.8, 0.52, 0.08],  // E4
    [8.2, 62, 3.0, 0.58, -0.12], // D4
    [10.2, 69, 2.2, 0.52, 0.16], // A4
    [11.6, 70, 2.4, 0.56, 0.22], // Bb4 (curious lift as Elias enters)
    [13.2, 69, 2.2, 0.48, 0.05], // A4
  ];
  for (const [t, m, d, v, p] of shot1Piano) addFeltPianoNote(left, right, t, m, d, v, p);

  // =========================================================================
  // SHOT 02 (15-30s): Sparks in the Dark — Curious plucked strings + warm low cello motion
  // =========================================================================
  addBowedStringNote(left, right, 15.0, 38, 7.6, 0.55, -0.2, 0.8);  // D2
  addBowedStringNote(left, right, 22.4, 34, 7.4, 0.58, -0.15, 0.82); // Bb1
  addBowedStringNote(left, right, 24.0, 58, 5.5, 0.34, 0.25, 0.78);  // Bb3 gentle tension after spark

  const pizzPattern = [
    [15.4, 50, 0.45], [16.2, 57, 0.38], [17.0, 53, 0.42], [17.8, 57, 0.36],
    [18.6, 50, 0.46], [19.4, 55, 0.40], [20.2, 53, 0.42], [21.0, 52, 0.38],
    [21.8, 50, 0.48], [22.6, 58, 0.44], [23.4, 57, 0.42],
    [26.2, 53, 0.44], [27.0, 57, 0.40], [27.8, 60, 0.44], [28.6, 57, 0.42],
  ];
  for (const [t, m, v] of pizzPattern) addPizzicatoPluck(left, right, t, m, v, (m - 55) * 0.03);
  addFeltPianoNote(left, right, 16.0, 65, 2.2, 0.48, 0.14);
  addFeltPianoNote(left, right, 19.2, 67, 2.2, 0.52, 0.18);
  addFeltPianoNote(left, right, 22.4, 69, 2.0, 0.56, 0.12);
  addFeltPianoNote(left, right, 26.8, 62, 2.8, 0.50, -0.1);

  // =========================================================================
  // SHOT 03 (30-45s): Not Today, Little Machine — Poignant cello suspension (quiet under dialogue 34.2-39s)
  // =========================================================================
  addBowedStringNote(left, right, 30.0, 41, 6.2, 0.52, -0.18, 0.78); // F2
  addBowedStringNote(left, right, 30.6, 57, 5.2, 0.44, 0.18, 0.85);  // A3
  addBowedStringNote(left, right, 35.8, 43, 5.0, 0.46, -0.15, 0.76); // G2 (quiet under Elias line)
  addBowedStringNote(left, right, 39.2, 55, 5.4, 0.54, 0.14, 0.86);  // G3 poignant ache
  addBowedStringNote(left, right, 40.5, 45, 4.6, 0.58, -0.22, 0.84); // A2 dominant pull

  addFeltPianoNote(left, right, 31.0, 65, 2.5, 0.48, -0.1);
  addFeltPianoNote(left, right, 32.5, 64, 2.4, 0.44, 0.08);
  addFeltPianoNote(left, right, 39.8, 62, 2.6, 0.54, -0.08);
  addFeltPianoNote(left, right, 41.8, 65, 2.2, 0.56, 0.10);
  addFeltPianoNote(left, right, 43.2, 67, 2.0, 0.58, 0.16);

  // =========================================================================
  // SHOT 04 (45-60s): For the Day You Forget — Hopeful piano into warm Bbmaj7 -> Fmaj7 reveal
  // =========================================================================
  addBowedStringNote(left, right, 45.2, 46, 7.2, 0.58, -0.2, 0.84);  // Bb2
  addBowedStringNote(left, right, 45.8, 53, 6.6, 0.46, 0.18, 0.82);  // F3
  addBowedStringNote(left, right, 52.0, 41, 8.0, 0.64, -0.18, 0.88); // F2 warm opening
  addBowedStringNote(left, right, 52.4, 57, 7.6, 0.52, 0.22, 0.90);  // A3
  addBowedStringNote(left, right, 53.2, 64, 6.6, 0.44, -0.12, 0.88); // E4 (Fmaj7 wonder!)

  const shot4Piano = [
    [45.6, 62, 1.6, 0.52, -0.12],
    [46.8, 65, 1.6, 0.54, 0.08],
    [48.0, 69, 1.8, 0.58, 0.15],
    [49.8, 67, 2.0, 0.50, -0.05],
    [52.2, 65, 2.8, 0.64, -0.10], // F4 warm chord
    [53.4, 69, 2.6, 0.60, 0.12],  // A4
    [54.6, 72, 2.8, 0.64, 0.22],  // C5
    [56.0, 76, 3.2, 0.56, 0.18],  // E5 (delicate sparkle on "For the day you forget...")
    [58.0, 72, 2.6, 0.50, 0.04],
  ];
  for (const [t, m, d, v, p] of shot4Piano) addFeltPianoNote(left, right, t, m, d, v, p);

  // =========================================================================
  // SHOT 05 (60-75s): Mending the Light — Rising warm teamwork arpeggios & building orchestral swell
  // =========================================================================
  const shot5Chords = [
    { t: 60.0, dur: 3.9, bass: 46, mid: 58, hi: 62 }, // Bb
    { t: 63.7, dur: 3.9, bass: 48, mid: 60, hi: 64 }, // C
    { t: 67.4, dur: 3.9, bass: 50, mid: 62, hi: 65 }, // Dm
    { t: 71.0, dur: 4.3, bass: 48, mid: 60, hi: 67 }, // Csus -> big ignition build!
  ];
  for (const ch of shot5Chords) {
    const swell = ch.t >= 70 ? 0.85 : 0.66;
    addBowedStringNote(left, right, ch.t, ch.bass, ch.dur, swell, -0.24, 0.92);
    addBowedStringNote(left, right, ch.t + 0.15, ch.mid, ch.dur - 0.15, swell * 0.78, 0.22, 0.94);
    addBowedStringNote(left, right, ch.t + 0.3, ch.hi, ch.dur - 0.3, swell * 0.66, -0.1, 0.96);
  }
  addFrenchHornSwell(left, right, 67.8, 57, 3.6, 0.52, 0.14); // A3
  addFrenchHornSwell(left, right, 71.2, 60, 4.0, 0.72, 0.18); // C4 rising into beam ignition

  const shot5Arp = [
    [60.2, 62], [61.0, 65], [61.8, 69], [62.6, 70],
    [63.8, 64], [64.6, 67], [65.4, 72], [66.2, 74],
    [67.5, 65], [68.3, 69], [69.1, 74], [69.9, 77],
    [71.2, 67], [71.9, 72], [72.6, 76], [73.3, 79], [74.1, 81],
  ];
  for (const [t, m] of shot5Arp) {
    addFeltPianoNote(left, right, t, m, 1.9, 0.58 + smoothstep(60, 74, t) * 0.22, ((m - 70) / 16) * 0.35);
  }

  // =========================================================================
  // SHOT 06 (75-90s): Anna's Laughter — Full radiant orchestral crescendo (F major -> Bb -> C -> Dm/F)
  // =========================================================================
  const shot6Prog = [
    { t: 75.0, dur: 4.1, bass: 41, cello: 53, vla: 60, vln: 69, horn: 65 }, // F major glorious bloom
    { t: 78.8, dur: 4.0, bass: 46, cello: 58, vla: 62, vln: 70, horn: 62 }, // Bb major
    { t: 82.5, dur: 4.0, bass: 48, cello: 60, vla: 64, vln: 72, horn: 67 }, // C major
    { t: 86.2, dur: 4.2, bass: 45, cello: 57, vla: 60, vln: 69, horn: 65 }, // F/A tender transition
  ];
  for (const p of shot6Prog) {
    addBowedStringNote(left, right, p.t, p.bass, p.dur, 0.92, -0.28, 0.96);
    addBowedStringNote(left, right, p.t, p.cello, p.dur, 0.80, -0.14, 0.98);
    addBowedStringNote(left, right, p.t + 0.08, p.vla, p.dur - 0.08, 0.74, 0.16, 1.0);
    addBowedStringNote(left, right, p.t + 0.12, p.vln, p.dur - 0.12, 0.78, 0.28, 1.04);
    addFrenchHornSwell(left, right, p.t + 0.2, p.horn, p.dur - 0.3, 0.66, 0.08);
  }
  // Soaring lyrical melody over Anna laughing
  const annaMelody = [
    [75.1, 77, 1.8, 0.78], // F5
    [76.8, 76, 1.1, 0.72], // E5
    [77.8, 72, 1.4, 0.74], // C5
    [79.0, 74, 2.2, 0.82], // D5
    [81.0, 77, 1.6, 0.78], // F5
    [82.6, 79, 2.2, 0.84], // G5 emotional peak
    [84.6, 76, 1.8, 0.72], // E5
    [86.4, 72, 2.6, 0.66], // C5 softening for "Anna..."
    [88.6, 69, 2.2, 0.54], // A4
  ];
  for (const [t, m, d, v] of annaMelody) {
    addFeltPianoNote(left, right, t, m, d + 0.8, v, 0.12);
    addBowedStringNote(left, right, t, m, d + 0.35, v * 0.62, -0.16, 1.02);
  }

  // =========================================================================
  // SHOT 07 (90-105s): Built by Anna — Strips back to intimate, fragile solo cello + felt piano
  // =========================================================================
  addBowedStringNote(left, right, 90.2, 50, 5.2, 0.64, -0.12, 0.84); // D3 tender solo cello
  addBowedStringNote(left, right, 95.2, 46, 5.0, 0.60, -0.10, 0.82); // Bb2
  addBowedStringNote(left, right, 100.0, 45, 5.2, 0.56, -0.08, 0.80); // A2 breathless reveal

  const shot7Piano = [
    [90.8, 69, 2.6, 0.52, -0.12], // A4
    [92.6, 65, 2.8, 0.48, 0.08],  // F4
    [94.8, 62, 3.0, 0.50, -0.06], // D4
    [97.2, 70, 2.6, 0.52, 0.14],  // Bb4
    [99.4, 69, 2.8, 0.56, 0.06],  // A4 (brass wipe)
    [101.4, 64, 3.4, 0.46, -0.08], // E4 (under "Built by Anna...")
    [103.6, 65, 2.4, 0.48, 0.10],  // F4
  ];
  for (const [t, m, d, v, p] of shot7Piano) addFeltPianoNote(left, right, t, m, d, v, p);

  // =========================================================================
  // SHOT 08 (105-120s): The Last Spark — Heartwarming bittersweet resolution into D major 9th
  // =========================================================================
  addBowedStringNote(left, right, 105.0, 38, 13.8, 0.72, -0.22, 0.90); // D2
  addBowedStringNote(left, right, 105.2, 50, 13.4, 0.62, 0.16, 0.92);  // D3
  addBowedStringNote(left, right, 106.0, 57, 12.2, 0.56, -0.14, 0.94); // A3
  addBowedStringNote(left, right, 109.8, 66, 9.0, 0.64, 0.20, 0.96);   // F#4! Picardy major warmth at final spark!
  addBowedStringNote(left, right, 110.4, 64, 8.2, 0.42, -0.18, 0.92);  // E4 (Dmaj9 glow)

  const shot8Piano = [
    [105.4, 62, 3.4, 0.56, -0.12], // D4
    [107.2, 69, 3.2, 0.54, 0.10],  // A4
    [109.0, 74, 3.0, 0.58, 0.16],  // D5
    [110.2, 78, 4.6, 0.64, 0.22],  // F#5 luminous final spark note
    [112.4, 76, 4.2, 0.52, 0.08],  // E5
    [114.6, 74, 4.8, 0.48, -0.06], // D5 gentle lingering home chord
    [115.0, 66, 4.6, 0.40, 0.12],  // F#4
    [115.2, 69, 4.4, 0.42, -0.10], // A4
  ];
  for (const [t, m, d, v, p] of shot8Piano) addFeltPianoNote(left, right, t, m, d, v, p);

  // Lush cinema auditorium hall reverb + clean master fade-in/out
  applyCinemaHallReverb(left, right, 0.34, 0.48);

  for (let i = 0; i < TOTAL_SAMPLES; i++) {
    const t = i / SAMPLE_RATE;
    const masterEnv = smoothstep(0, 1.2, t) * (1 - smoothstep(117.4, 119.8, t));
    left[i] *= masterEnv * 0.92;
    right[i] *= masterEnv * 0.92;
  }

  const wavPath = path.join(TMP_DIR, 'score-orchestral.wav');
  const mp3Path = path.join(OUT_DIR, 'score-orchestral.mp3');
  writeStereoWav(wavPath, left, right);
  encodeMp3(wavPath, mp3Path);
  console.log(`  -> score-orchestral.mp3 (${probeDurationMs(mp3Path)}ms)`);
}

// =============================================================================
// 2. SYNTHESIZE 120.0s CINEMA FOLEY, PIP SERVOS & 35mm PROJECTOR SFX
// =============================================================================
function addPipChirp(left, right, startSec, fStart, fEnd, durSec, amp = 0.24, pan = 0) {
  const startIdx = Math.max(0, Math.round(startSec * SAMPLE_RATE));
  const endIdx = Math.min(TOTAL_SAMPLES, Math.round((startSec + durSec) * SAMPLE_RATE));
  const gainL = amp * Math.cos((pan + 1) * Math.PI * 0.25);
  const gainR = amp * Math.sin((pan + 1) * Math.PI * 0.25);
  let phase = 0;
  for (let i = startIdx; i < endIdx; i++) {
    const t = (i - startIdx) / SAMPLE_RATE;
    const u = t / durSec;
    const freq = fStart * Math.pow(fEnd / fStart, u);
    phase += (Math.PI * 2 * freq) / SAMPLE_RATE;
    const env = Math.sin(Math.PI * u) * Math.exp(-u * 0.9);
    const s = (Math.sin(phase) * 0.78 + Math.sin(phase * 2) * 0.22) * env;
    left[i] += s * gainL;
    right[i] += s * gainR;
  }
}

function addServoWhir(left, right, startSec, durSec, baseFreq = 210, amp = 0.10, pan = 0, rand = Math.random) {
  const startIdx = Math.max(0, Math.round(startSec * SAMPLE_RATE));
  const endIdx = Math.min(TOTAL_SAMPLES, Math.round((startSec + durSec) * SAMPLE_RATE));
  const gainL = amp * Math.cos((pan + 1) * Math.PI * 0.25);
  const gainR = amp * Math.sin((pan + 1) * Math.PI * 0.25);
  let phase = 0;
  for (let i = startIdx; i < endIdx; i++) {
    const t = (i - startIdx) / SAMPLE_RATE;
    const u = t / durSec;
    const freq = baseFreq * (0.92 + 0.28 * Math.sin(Math.PI * u));
    phase += (Math.PI * 2 * freq) / SAMPLE_RATE;
    const env = Math.sin(Math.PI * u);
    const gear = (Math.sin(phase) * 0.55 + Math.sin(phase * 3.1) * 0.25 + (rand() * 2 - 1) * 0.12) * env;
    left[i] += gear * gainL;
    right[i] += gear * gainR;
  }
}

function addMetallicClink(left, right, startSec, baseFreq = 1180, durSec = 0.32, amp = 0.26, pan = 0) {
  const startIdx = Math.max(0, Math.round(startSec * SAMPLE_RATE));
  const endIdx = Math.min(TOTAL_SAMPLES, Math.round((startSec + durSec) * SAMPLE_RATE));
  const gainL = amp * Math.cos((pan + 1) * Math.PI * 0.25);
  const gainR = amp * Math.sin((pan + 1) * Math.PI * 0.25);
  const ratios = [1.0, 1.54, 2.38, 3.61];
  for (let i = startIdx; i < endIdx; i++) {
    const t = (i - startIdx) / SAMPLE_RATE;
    const env = (t < 0.002 ? t / 0.002 : 1) * Math.exp(-t * (10 / durSec));
    let s = 0;
    for (let r = 0; r < ratios.length; r++) {
      s += Math.sin(Math.PI * 2 * baseFreq * ratios[r] * t) / (r + 1.2);
    }
    left[i] += s * env * gainL * 0.55;
    right[i] += s * env * gainR * 0.55;
  }
}

function addFootstep(left, right, startSec, heavy = false, amp = 0.16, pan = 0, rand = Math.random) {
  const durSec = heavy ? 0.16 : 0.09;
  const startIdx = Math.max(0, Math.round(startSec * SAMPLE_RATE));
  const endIdx = Math.min(TOTAL_SAMPLES, Math.round((startSec + durSec) * SAMPLE_RATE));
  const gainL = amp * Math.cos((pan + 1) * Math.PI * 0.25);
  const gainR = amp * Math.sin((pan + 1) * Math.PI * 0.25);
  let lp = 0;
  for (let i = startIdx; i < endIdx; i++) {
    const t = (i - startIdx) / SAMPLE_RATE;
    const env = Math.exp(-t * (heavy ? 24 : 38));
    const thud = Math.sin(Math.PI * 2 * (heavy ? 68 : 135) * t) * 0.72;
    const n = rand() * 2 - 1;
    lp = lp * (heavy ? 0.85 : 0.65) + n * (heavy ? 0.15 : 0.35);
    const s = (thud + lp * 0.6) * env;
    left[i] += s * gainL;
    right[i] += s * gainR;
  }
}

function addSparkBurst(left, right, startSec, durSec, amp = 0.38, pan = 0, rand = Math.random) {
  const startIdx = Math.max(0, Math.round(startSec * SAMPLE_RATE));
  const endIdx = Math.min(TOTAL_SAMPLES, Math.round((startSec + durSec) * SAMPLE_RATE));
  const gainL = amp * Math.cos((pan + 1) * Math.PI * 0.25);
  const gainR = amp * Math.sin((pan + 1) * Math.PI * 0.25);
  let prev = 0;
  for (let i = startIdx; i < endIdx; i++) {
    const t = (i - startIdx) / SAMPLE_RATE;
    const u = t / durSec;
    const crackleGate = rand() > 0.76 ? 1.0 : 0.18;
    const white = rand() * 2 - 1;
    // High-pass crisp electrical snap
    const hp = white - prev * 0.82;
    prev = white;
    const hum = Math.sin(Math.PI * 2 * 120 * t) * 0.35;
    const env = Math.exp(-u * 2.4) * crackleGate;
    const s = (hp * 0.85 + hum) * env;
    left[i] += s * gainL;
    right[i] += s * gainR;
  }
}

function addSoftBrushNoise(left, right, startSec, durSec, amp = 0.16, pan = 0, rand = Math.random) {
  const startIdx = Math.max(0, Math.round(startSec * SAMPLE_RATE));
  const endIdx = Math.min(TOTAL_SAMPLES, Math.round((startSec + durSec) * SAMPLE_RATE));
  const gainL = amp * Math.cos((pan + 1) * Math.PI * 0.25);
  const gainR = amp * Math.sin((pan + 1) * Math.PI * 0.25);
  let lp = 0;
  let hpPrev = 0;
  for (let i = startIdx; i < endIdx; i++) {
    const t = (i - startIdx) / SAMPLE_RATE;
    const env = Math.sin((Math.PI * t) / durSec);
    const w = rand() * 2 - 1;
    lp = lp * 0.75 + w * 0.25;
    const bp = lp - hpPrev * 0.7;
    hpPrev = lp;
    left[i] += bp * env * gainL;
    right[i] += bp * env * gainR;
  }
}

function generateCinemaFoleyMp3() {
  console.log('Synthesizing 120.0s cinema ambience, Pip SFX & 35mm projector foley...');
  const left = new Float32Array(TOTAL_SAMPLES);
  const right = new Float32Array(TOTAL_SAMPLES);
  const rand = mulberry32(20261230);

  // 1. Continuous abandoned cinema hall ambience + subtle futuristic distant city wind
  let pinkL = 0;
  let pinkR = 0;
  let subL = 0;
  let subR = 0;
  for (let i = 0; i < TOTAL_SAMPLES; i++) {
    const t = i / SAMPLE_RATE;
    const wL = rand() * 2 - 1;
    const wR = rand() * 2 - 1;
    pinkL = pinkL * 0.985 + wL * 0.015;
    pinkR = pinkR * 0.985 + wR * 0.015;
    subL = subL * 0.996 + wL * 0.004;
    subR = subR * 0.996 + wR * 0.004;
    const windSwell = 0.65 + 0.35 * Math.sin(t * 0.27);
    // Warmly recedes slightly once projector starts at 72.3s
    const ambGain = lerp(0.11, 0.06, smoothstep(71.5, 75.0, t)) * windSwell;
    const cityDrone = Math.sin(Math.PI * 2 * 56 * t) * 0.012 * (1 - smoothstep(72, 76, t));
    left[i] = (pinkL * 1.4 + subL * 2.2) * ambGain + cityDrone;
    right[i] = (pinkR * 1.4 + subR * 2.2) * ambGain + cityDrone;
  }

  // 2. Shot 01 (0-15s): Pip walking out, tapping tin reel, Elias entering
  for (let t = 1.0; t <= 6.2; t += 0.56) {
    addFootstep(left, right, t, false, 0.13, -0.25 + (t - 1) * 0.05, rand);
    addServoWhir(left, right, t, 0.22, 230, 0.05, -0.2, rand);
  }
  addMetallicClink(left, right, 6.9, 1260, 0.34, 0.24, 0.06); // Pip taps reel
  addPipChirp(left, right, 7.6, 620, 880, 0.18, 0.16, 0.05);  // Curious rising beep
  addMetallicClink(left, right, 8.6, 1120, 0.25, 0.18, 0.06); // Tilts reel
  for (let t = 10.4; t <= 14.2; t += 0.88) {
    addFootstep(left, right, t, true, 0.18, 0.14, rand); // Elias slow footsteps at rear
  }
  addPipChirp(left, right, 12.1, 740, 1080, 0.15, 0.18, -0.05); // Startled turn

  // 3. Shot 02 (15-30s): Carrying heavy reel, pulling lever, electrical sparks & tumble
  for (let t = 15.4; t <= 19.8; t += 0.62) {
    addFootstep(left, right, t, false, 0.15, -0.1, rand);
    addServoWhir(left, right, t, 0.36, 175, 0.09, -0.08, rand); // Straining servos
  }
  addMetallicClink(left, right, 20.6, 860, 0.38, 0.30, 0.05);  // Heavy tin reel propped
  addServoWhir(left, right, 22.3, 0.9, 165, 0.11, 0.08, rand); // Pulling brass lever
  addMetallicClink(left, right, 23.2, 620, 0.22, 0.24, 0.08);  // Rusty lever catch
  addSparkBurst(left, right, 24.0, 1.35, 0.44, 0.06, rand);    // Projector sparks erupt!
  addPipChirp(left, right, 24.15, 980, 420, 0.28, 0.24, -0.12); // Shocked yelp
  addFootstep(left, right, 25.1, true, 0.26, -0.14, rand);     // Tumble thud
  addMetallicClink(left, right, 25.25, 740, 0.22, 0.18, -0.14);
  addServoWhir(left, right, 26.8, 0.65, 220, 0.08, -0.1, rand); // Scrambling upright
  addPipChirp(left, right, 28.2, 540, 820, 0.18, 0.17, -0.08);  // Resilient chirp

  // 4. Shot 03 (30-45s): Hopping & waving to Elias, rejection, picking reel back up
  for (let t = 30.4; t <= 33.4; t += 0.48) {
    addFootstep(left, right, t, false, 0.14, -0.12, rand);
  }
  addPipChirp(left, right, 31.8, 660, 940, 0.15, 0.18, -0.1);
  addPipChirp(left, right, 32.15, 720, 1020, 0.16, 0.18, -0.1);
  // Pause 34.2–39.0s for Elias's line ("Not today, little machine...")
  addPipChirp(left, right, 39.25, 620, 360, 0.36, 0.20, -0.1); // Sad drooping tone
  for (let t = 39.5; t <= 43.2; t += 0.86) {
    addFootstep(left, right, t, true, 0.14, 0.18, rand); // Elias walking away
  }
  addMetallicClink(left, right, 42.3, 1180, 0.28, 0.22, -0.05); // Pip picks up reel again
  addServoWhir(left, right, 42.6, 0.55, 200, 0.08, -0.05, rand);

  // 5. Shot 04 (45-60s): Urgent chase, carpet stumble, boot tap, Elias kneels & brushes dust
  for (let t = 45.3; t <= 48.2; t += 0.42) {
    addFootstep(left, right, t, false, 0.15, -0.06, rand);
  }
  addFootstep(left, right, 48.6, true, 0.22, 0.0, rand);        // Stumble
  addMetallicClink(left, right, 48.75, 1040, 0.26, 0.24, 0.02); // Reel clatter
  addPipChirp(left, right, 49.05, 580, 790, 0.20, 0.16, -0.04); // Pleading chirp
  addSoftBrushNoise(left, right, 51.0, 1.3, 0.14, 0.08, rand);  // Coat wool kneeling
  addSoftBrushNoise(left, right, 54.3, 0.9, 0.16, 0.04, rand);  // Wiping dust from masking tape

  // 6. Shot 05 (60-75s): Mounting reel, gear repair, lever pull, projector ignition!
  addMetallicClink(left, right, 61.5, 1340, 0.30, 0.26, 0.0);   // Reel locks onto upper spindle
  addServoWhir(left, right, 63.2, 0.8, 240, 0.07, -0.15, rand); // Pip bracing copper conduit
  addMetallicClink(left, right, 66.8, 920, 0.16, 0.22, 0.06);   // Brass ratchet click 1
  addMetallicClink(left, right, 67.6, 980, 0.16, 0.22, 0.06);   // Brass ratchet click 2
  addMetallicClink(left, right, 68.5, 780, 0.24, 0.28, 0.05);   // Drive gear snaps flush!
  addPipChirp(left, right, 69.8, 660, 960, 0.16, 0.16, -0.14);  // Excited chirp
  addMetallicClink(left, right, 71.2, 540, 0.24, 0.30, 0.04);   // Decisive brass lever pull
  addSparkBurst(left, right, 72.05, 0.32, 0.30, 0.02, rand);    // Clean ignition spark pop
  addMetallicClink(left, right, 72.18, 1620, 0.22, 0.22, 0.02); // Tungsten lamp relay click

  // 7. Continuous 35mm Cinema Projector Motor & Sprocket Flutter (72.2s -> 120.0s)
  const projStartIdx = Math.round(72.2 * SAMPLE_RATE);
  let motorPhase = 0;
  let sprocketPhase = 0;
  for (let i = projStartIdx; i < TOTAL_SAMPLES; i++) {
    const t = i / SAMPLE_RATE;
    const elapsed = t - 72.2;
    const spinUp = smoothstep(0, 1.8, elapsed);
    const sprocketHz = lerp(6.0, 24.0, spinUp); // Real 24fps film gate flutter!
    const motorHz = lerp(42.0, 96.0, spinUp);
    motorPhase += (Math.PI * 2 * motorHz) / SAMPLE_RATE;
    sprocketPhase += (Math.PI * 2 * sprocketHz) / SAMPLE_RATE;

    // Gentle volume contour: vivid in Shots 05-06, soft & comforting in Shots 07-08
    let level = 0.12;
    if (t >= 89.5 && t < 105.0) level = 0.065;
    if (t >= 105.0) level = lerp(0.075, 0.025, smoothstep(115.0, 119.8, t));

    const gatePulse = Math.pow(Math.max(0, Math.sin(sprocketPhase)), 4);
    const tick = (rand() * 2 - 1) * gatePulse * 0.32;
    const warmHum = Math.sin(motorPhase) * 0.35 + Math.sin(motorPhase * 2) * 0.14;
    const s = (tick + warmHum) * level * smoothstep(0, 0.35, elapsed);
    left[i] += s * 0.94;
    right[i] += s * 1.06;
  }

  // 8. Shot 06 (75-90s): Elias walking slowly down the illuminated aisle, Pip joyful chirp
  for (let t = 76.2; t <= 81.2; t += 0.95) {
    addFootstep(left, right, t, true, 0.13, -0.05, rand);
  }
  addPipChirp(left, right, 82.0, 700, 1040, 0.15, 0.15, 0.15);
  addPipChirp(left, right, 82.3, 840, 1180, 0.16, 0.15, 0.15);

  // 9. Shot 07 (90-105s): Pip battery dying sputter, Elias rushes & wipes brass engraving
  addPipChirp(left, right, 91.4, 580, 290, 0.48, 0.20, -0.08); // Weak power-down sigh
  addFootstep(left, right, 93.4, false, 0.16, -0.08, rand);    // Pip buckles onto carpet
  for (let t = 94.3; t <= 96.0; t += 0.55) {
    addFootstep(left, right, t, true, 0.16, 0.08, rand);       // Elias hurries to kneel
  }
  addSoftBrushNoise(left, right, 96.3, 0.9, 0.13, 0.05, rand); // Lifting Pip gently
  addSoftBrushNoise(left, right, 99.4, 1.0, 0.18, 0.0, rand);  // Wiping dust from brass plaque!

  // 10. Shot 08 (105-120s): Tender embrace & one final sapphire heartbeat spark chime at 110.2s
  addSoftBrushNoise(left, right, 105.6, 1.1, 0.11, 0.0, rand); // Coat embrace rustle
  // Crystalline sapphire heartbeat chime at 110.2s (5.2s into Shot 08)
  addPipChirp(left, right, 110.15, 740, 1108.73, 0.42, 0.22, 0.0); // F#5 tender spark
  addMetallicClink(left, right, 110.22, 1479.98, 1.6, 0.16, 0.0);  // Delicate harmonic shimmer

  applyCinemaHallReverb(left, right, 0.22, 0.34);

  for (let i = 0; i < TOTAL_SAMPLES; i++) {
    const t = i / SAMPLE_RATE;
    const env = smoothstep(0, 0.5, t) * (1 - smoothstep(118.4, 119.9, t));
    left[i] *= env;
    right[i] *= env;
  }

  const wavPath = path.join(TMP_DIR, 'sfx-cinema-foley.wav');
  const mp3Path = path.join(OUT_DIR, 'sfx-cinema-foley.mp3');
  writeStereoWav(wavPath, left, right);
  encodeMp3(wavPath, mp3Path);
  console.log(`  -> sfx-cinema-foley.mp3 (${probeDurationMs(mp3Path)}ms)`);
}

// =============================================================================
// 3. GENERATE 4 NATURAL SPOKEN DIALOGUE LINES FOR MR. ELIAS (Gemini TTS)
// =============================================================================
const DIALOGUE_LINES = [
  {
    id: 'vo-elias-01-dismiss',
    text: "Not today, little machine. It's all coming down tomorrow.",
    style: 'Elderly gentle weathered man in his late seventies, quiet weary resignation, natural conversational cinema dialogue, unhurried soft low baritone',
  },
  {
    id: 'vo-elias-02-reel',
    text: 'For the day you forget...',
    style: 'Elderly gentle weathered man in his late seventies, hushed stunned whisper full of dawning recognition and quiet wonder, slow intimate delivery',
  },
  {
    id: 'vo-elias-03-anna',
    text: 'Anna...',
    style: 'Elderly gentle weathered man in his late seventies, trembling emotional whispered breath filled with bittersweet love and tears',
  },
  {
    id: 'vo-elias-04-inscription',
    text: 'Built by Anna...',
    style: 'Elderly gentle weathered man in his late seventies, deeply moved soft choked voice of tender revelation, intimate quiet whisper',
  },
];

async function generateVoiceWithInteractionsTTS(audioAi, line, model) {
  const interaction = await audioAi.interactions.create({
    model,
    input: [
      {
        type: 'text',
        text: line.text,
        annotations: [
          {
            type: 'speech_metadata',
            style: line.style,
          },
        ],
      },
    ],
    response_format: { type: 'audio' },
    generation_config: {
      speech_config: [
        {
          language: 'en-US',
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

async function generateVoiceWithLiveFallback(line) {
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
    }, 30000);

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
            'You are a veteran cinema voice actor playing Mr. Elias, a warm elderly projectionist. Speak ONLY the exact line provided, with authentic understated cinematic emotion. Never add extra words or commentary.',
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
                  text: `Deliver this exact line (${line.style}): "${line.text}"`,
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

async function generateDialogueLines() {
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

  console.log('Generating 4 natural Mr. Elias spoken dialogue lines...');
  const results = {};

  for (const line of DIALOGUE_LINES) {
    const wavPath = path.join(TMP_DIR, `${line.id}.wav`);
    const mp3Path = path.join(OUT_DIR, `${line.id}.mp3`);

    let generated = false;
    for (const model of ['gemini-3.8-flash-lite-tts', 'gemini-3.8-flash-tts']) {
      try {
        const wavBuf = await generateVoiceWithInteractionsTTS(audioAi, line, model);
        fs.writeFileSync(wavPath, wavBuf);
        console.log(`  [TTS ${model}] ${line.id}`);
        generated = true;
        break;
      } catch (err) {
        console.warn(`  [TTS ${model}] failed for ${line.id}:`, err?.message || err);
      }
    }

    if (!generated) {
      console.log(`  [Fallback gemini-4-live] ${line.id}`);
      const pcmBuf = await generateVoiceWithLiveFallback(line);
      writeMonoPcmToWav(wavPath, pcmBuf, 24000);
    }

    // Subtle warm cinema vocal polish: clean sub-rumble, gentle warmth, tiny cinema space echo, loudnorm
    const filter =
      'highpass=f=75,lowpass=f=11000,aecho=0.85:0.7:42:0.14,loudnorm=I=-16:TP=-1.5:LRA=11';
    encodeMp3(wavPath, mp3Path, filter);
    const durationMs = probeDurationMs(mp3Path);
    results[line.id] = { mp3Path, durationMs, bytes: fs.statSync(mp3Path).size };
    console.log(`  -> ${line.id}.mp3 (${durationMs}ms, ${results[line.id].bytes} bytes)`);
  }

  return results;
}

async function main() {
  generateOrchestralScoreMp3();
  generateCinemaFoleyMp3();
  const dialogueSummary = await generateDialogueLines();

  console.log('\nAll THE LAST SPARK audio assets generated:');
  const files = fs.readdirSync(OUT_DIR).sort();
  for (const f of files) {
    const full = path.join(OUT_DIR, f);
    console.log(`  - ${f}: ${probeDurationMs(full)}ms (${fs.statSync(full).size} bytes)`);
  }

  // Cleanup temp WAV directory
  fs.rmSync(TMP_DIR, { recursive: true, force: true });
  return dialogueSummary;
}

main().catch(err => {
  console.error('Failed generating THE LAST SPARK audio:', err);
  process.exit(1);
});
