import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { GoogleGenAI, Modality } from '@google/genai';

const ROOT_DIR = process.cwd();
const OUT_DIR = path.join(ROOT_DIR, 'public/assets/motion/showcases/museum-woke-up');
const TMP_DIR = path.join(ROOT_DIR, '.tmp-museum-woke-up-audio');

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
    const l = Math.tanh(left[i] * 0.94);
    const r = Math.tanh(right[i] * 0.94);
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

// Grand stone Natural History Museum hall reverb
function applyMuseumHallReverb(left, right, wet = 0.28, decay = 0.42) {
  const n = left.length;
  const tapsL = [
    { d: Math.round(0.029 * SAMPLE_RATE), g: 0.44 },
    { d: Math.round(0.051 * SAMPLE_RATE), g: 0.35 },
    { d: Math.round(0.087 * SAMPLE_RATE), g: 0.26 },
    { d: Math.round(0.139 * SAMPLE_RATE), g: 0.18 },
  ];
  const tapsR = [
    { d: Math.round(0.033 * SAMPLE_RATE), g: 0.44 },
    { d: Math.round(0.059 * SAMPLE_RATE), g: 0.34 },
    { d: Math.round(0.095 * SAMPLE_RATE), g: 0.25 },
    { d: Math.round(0.151 * SAMPLE_RATE), g: 0.18 },
  ];
  const revL = new Float32Array(n);
  const revR = new Float32Array(n);
  const comb1 = Math.round(0.073 * SAMPLE_RATE);
  const comb2 = Math.round(0.109 * SAMPLE_RATE);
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
    lpL = lpL * 0.68 + accL * 0.32;
    lpR = lpR * 0.68 + accR * 0.32;
    revL[i] = lpL;
    revR[i] = lpR;
  }

  for (let i = 0; i < n; i++) {
    left[i] = left[i] * (1 - wet * 0.3) + revL[i] * wet;
    right[i] = right[i] * (1 - wet * 0.3) + revR[i] * wet;
  }
}

// =============================================================================
// 1. SYNTHESIZE 120.0s ADVENTURE / CHASE / COMEDY ORCHESTRAL SCORE
// =============================================================================
function addPizzicato(left, right, startSec, midi, velocity, pan = 0) {
  const freq = midiToFreq(midi);
  const startIdx = Math.max(0, Math.round(startSec * SAMPLE_RATE));
  const endIdx = Math.min(TOTAL_SAMPLES, Math.round((startSec + 0.55) * SAMPLE_RATE));
  const gainL = velocity * Math.cos((pan + 1) * Math.PI * 0.25);
  const gainR = velocity * Math.sin((pan + 1) * Math.PI * 0.25);
  const twoPi = Math.PI * 2;
  for (let i = startIdx; i < endIdx; i++) {
    const t = (i - startIdx) / SAMPLE_RATE;
    const env = (t < 0.004 ? t / 0.004 : 1) * Math.exp(-t * 9.5);
    const s =
      (Math.sin(twoPi * freq * t) * 0.72 +
        Math.sin(twoPi * freq * 2 * t) * 0.26 * Math.exp(-t * 14) +
        Math.sin(twoPi * freq * 3 * t) * 0.08 * Math.exp(-t * 20)) *
      env *
      0.28;
    left[i] += s * gainL;
    right[i] += s * gainR;
  }
}

function addMarimbaSparkle(left, right, startSec, midi, velocity, pan = 0) {
  const freq = midiToFreq(midi);
  const startIdx = Math.max(0, Math.round(startSec * SAMPLE_RATE));
  const endIdx = Math.min(TOTAL_SAMPLES, Math.round((startSec + 0.9) * SAMPLE_RATE));
  const gainL = velocity * Math.cos((pan + 1) * Math.PI * 0.25);
  const gainR = velocity * Math.sin((pan + 1) * Math.PI * 0.25);
  const twoPi = Math.PI * 2;
  for (let i = startIdx; i < endIdx; i++) {
    const t = (i - startIdx) / SAMPLE_RATE;
    const env = (t < 0.003 ? t / 0.003 : 1) * Math.exp(-t * 5.2);
    const s =
      (Math.sin(twoPi * freq * t) * 0.75 +
        Math.sin(twoPi * freq * 3.98 * t) * 0.18 * Math.exp(-t * 16)) *
      env *
      0.22;
    left[i] += s * gainL;
    right[i] += s * gainR;
  }
}

function addOrchestralStrings(left, right, startSec, midi, durationSec, velocity, pan = 0, bright = 1.0) {
  const freq = midiToFreq(midi);
  const startIdx = Math.max(0, Math.round(startSec * SAMPLE_RATE));
  const endIdx = Math.min(TOTAL_SAMPLES, Math.round((startSec + durationSec) * SAMPLE_RATE));
  const gainL = velocity * Math.cos((pan + 1) * Math.PI * 0.25);
  const gainR = velocity * Math.sin((pan + 1) * Math.PI * 0.25);
  const twoPi = Math.PI * 2;
  const atk = Math.min(0.42, durationSec * 0.24);
  const rel = Math.min(0.55, durationSec * 0.28);
  let p1 = 0;
  let p2 = 0.4;
  for (let i = startIdx; i < endIdx; i++) {
    const t = (i - startIdx) / SAMPLE_RATE;
    const env = smoothstep(0, atk, t) * (1 - smoothstep(durationSec - rel, durationSec, t));
    const vib = Math.sin(twoPi * 5.5 * t) * 0.0036 * smoothstep(0.25, 0.9, t);
    p1 += (twoPi * freq * (1 + vib)) / SAMPLE_RATE;
    p2 += (twoPi * freq * 1.0025 * (1 - vib * 0.5)) / SAMPLE_RATE;
    const s =
      ((Math.sin(p1) * 0.58 + Math.sin(p1 * 2) * 0.26 * bright + Math.sin(p1 * 3) * 0.11 * bright) +
        (Math.sin(p2) * 0.54 + Math.sin(p2 * 2) * 0.22 * bright)) *
      0.5 *
      env *
      0.17;
    left[i] += s * gainL;
    right[i] += s * gainR;
  }
}

function addAdventureBrass(left, right, startSec, midi, durationSec, velocity, pan = 0.1, punch = 1.0) {
  const freq = midiToFreq(midi);
  const startIdx = Math.max(0, Math.round(startSec * SAMPLE_RATE));
  const endIdx = Math.min(TOTAL_SAMPLES, Math.round((startSec + durationSec) * SAMPLE_RATE));
  const gainL = velocity * Math.cos((pan + 1) * Math.PI * 0.25);
  const gainR = velocity * Math.sin((pan + 1) * Math.PI * 0.25);
  const twoPi = Math.PI * 2;
  let phase = 0;
  for (let i = startIdx; i < endIdx; i++) {
    const t = (i - startIdx) / SAMPLE_RATE;
    const atk = Math.min(0.06 / punch, durationSec * 0.22);
    const rel = Math.min(0.28, durationSec * 0.35);
    const env = smoothstep(0, atk, t) * (1 - smoothstep(durationSec - rel, durationSec, t));
    phase += (twoPi * freq) / SAMPLE_RATE;
    const br = 0.45 + 0.55 * env;
    const s =
      (Math.sin(phase) * 0.54 +
        Math.sin(phase * 2) * 0.34 * br +
        Math.sin(phase * 3) * 0.20 * br +
        Math.sin(phase * 4) * 0.11 * br +
        Math.sin(phase * 5) * 0.05 * br) *
      env *
      0.2;
    left[i] += s * gainL;
    right[i] += s * gainR;
  }
}

function addTimpaniHit(left, right, startSec, midi, velocity, pan = 0, rand = Math.random) {
  const freq = midiToFreq(midi);
  const startIdx = Math.max(0, Math.round(startSec * SAMPLE_RATE));
  const endIdx = Math.min(TOTAL_SAMPLES, Math.round((startSec + 0.85) * SAMPLE_RATE));
  const gainL = velocity * Math.cos((pan + 1) * Math.PI * 0.25);
  const gainR = velocity * Math.sin((pan + 1) * Math.PI * 0.25);
  let phase = 0;
  for (let i = startIdx; i < endIdx; i++) {
    const t = (i - startIdx) / SAMPLE_RATE;
    const pitchDrop = 1 + 0.22 * Math.exp(-t * 28);
    phase += (Math.PI * 2 * freq * pitchDrop) / SAMPLE_RATE;
    const env = (t < 0.004 ? t / 0.004 : 1) * Math.exp(-t * 4.4);
    const mallet = t < 0.018 ? (rand() * 2 - 1) * (1 - t / 0.018) * 0.3 : 0;
    const s = (Math.sin(phase) * 0.78 + Math.sin(phase * 1.52) * 0.22 * Math.exp(-t * 9) + mallet) * env * 0.34;
    left[i] += s * gainL;
    right[i] += s * gainR;
  }
}

function generateAdventureScoreMp3() {
  console.log('Synthesizing 120.0s orchestral adventure/chase/comedy score...');
  const left = new Float32Array(TOTAL_SAMPLES);
  const right = new Float32Array(TOTAL_SAMPLES);
  const rand = mulberry32(20261231);

  // SHOT 01 (0-15s): Playful Museum Discovery — bouncy G major pizzicato + marimba sparkles + warm strings
  addOrchestralStrings(left, right, 0.2, 43, 7.6, 0.42, -0.2, 0.85); // G2
  addOrchestralStrings(left, right, 7.6, 48, 7.4, 0.46, -0.18, 0.88); // C3
  addOrchestralStrings(left, right, 2.0, 55, 5.8, 0.34, 0.2, 0.9);
  addOrchestralStrings(left, right, 9.5, 62, 5.5, 0.38, 0.16, 0.92);

  const s1Pizz = [
    [0.4, 55], [0.9, 59], [1.4, 62], [1.9, 59], [2.4, 64], [2.9, 62], [3.4, 59], [3.9, 57],
    [4.4, 55], [4.9, 62], [5.4, 67], [5.9, 66], [6.4, 62], [6.9, 59], [7.4, 60], [7.9, 64],
    [8.4, 67], [8.9, 64], [9.4, 69], [9.9, 67], [10.4, 64], [10.9, 62], [11.4, 60], [11.9, 62],
    [12.4, 64], [12.9, 67], [13.4, 71], [13.9, 69], [14.4, 67],
  ];
  for (const [t, m] of s1Pizz) {
    addPizzicato(left, right, t, m, 0.56, ((m - 62) / 14) * 0.35);
    if (Math.round(t * 2) % 2 === 0) addMarimbaSparkle(left, right, t, m + 12, 0.42, -0.2);
  }

  // SHOT 02 (15-30s): Mischievous Red Button curiosity (quiet 17-19.6s for Maya) -> MASSIVE Dinosaur Awakening at 21.0s!
  const s2Tiptoe = [
    [15.2, 55], [15.7, 58], [16.2, 61], [16.7, 62],
    [19.7, 62], [20.1, 64], [20.5, 67],
  ];
  for (const [t, m] of s2Tiptoe) addPizzicato(left, right, t, m, 0.48, 0.15);

  // Red button pressed at 20.8s -> rising shimmer -> dramatic ominous brass/timpani wake-up at 22.6s!
  addMarimbaSparkle(left, right, 20.9, 74, 0.55, 0.0);
  addMarimbaSparkle(left, right, 21.2, 79, 0.58, 0.1);
  addMarimbaSparkle(left, right, 21.5, 83, 0.62, -0.1);
  addTimpaniHit(left, right, 22.6, 38, 0.78, 0, rand);
  addAdventureBrass(left, right, 22.65, 38, 3.8, 0.72, -0.15, 1.0); // D2 ominous growl
  addAdventureBrass(left, right, 23.0, 45, 3.4, 0.58, 0.2, 0.9);
  addTimpaniHit(left, right, 25.8, 38, 0.85, -0.1, rand);
  addTimpaniHit(left, right, 26.6, 41, 0.85, 0.1, rand);
  addAdventureBrass(left, right, 25.8, 50, 4.0, 0.76, 0.05, 1.1); // D3 rising danger
  addOrchestralStrings(left, right, 26.0, 62, 4.0, 0.65, 0.2, 1.05);
  addOrchestralStrings(left, right, 27.6, 65, 2.5, 0.72, -0.2, 1.1);

  // SHOT 03 (30-45s): FULL ORCHESTRAL CHASE!! Thrilling 144 BPM D-minor pursuit ostinato!
  const chaseBass = [38, 38, 41, 43, 38, 38, 46, 45];
  const chaseTop = [62, 65, 69, 65, 67, 65, 64, 69];
  for (let step = 0; step < 36; step++) {
    const t = 30.0 + step * 0.415;
    if (t >= 44.8) break;
    const b = chaseBass[step % chaseBass.length];
    const m = chaseTop[step % chaseTop.length];
    addPizzicato(left, right, t, b + 12, 0.58, -0.22);
    if (step % 2 === 0) addTimpaniHit(left, right, t, b, 0.72, (step % 4 === 0 ? -0.18 : 0.18), rand);
    if (step % 4 === 0) {
      addAdventureBrass(left, right, t, b + 12, 0.55, 0.72, 0.12, 1.4);
      addAdventureBrass(left, right, t + 0.2, m, 0.35, 0.64, -0.12, 1.5);
    }
    addMarimbaSparkle(left, right, t, m + 12, 0.35, 0.22);
  }
  // Soaring urgent chase strings
  addOrchestralStrings(left, right, 30.2, 62, 4.8, 0.74, 0.18, 1.1);
  addOrchestralStrings(left, right, 35.0, 65, 4.8, 0.78, -0.18, 1.12);
  addOrchestralStrings(left, right, 39.8, 69, 5.2, 0.82, 0.12, 1.15);

  // SHOT 04 (45-60s): Suspenseful tiptoe -> tender curious discovery of the malfunctioning Dinosaur & empty Charging Bay!
  addOrchestralStrings(left, right, 45.2, 46, 7.2, 0.52, -0.2, 0.88); // Bb2
  addOrchestralStrings(left, right, 52.4, 41, 7.6, 0.60, -0.18, 0.94); // F2 warm empathy!
  addOrchestralStrings(left, right, 53.0, 57, 7.0, 0.52, 0.22, 0.96);  // A3
  addOrchestralStrings(left, right, 55.2, 64, 4.8, 0.48, -0.12, 0.96); // E4 discovery glow
  const s4Notes = [
    [46.0, 62], [47.2, 65], [48.6, 67], [50.4, 65],
    [52.6, 69], [53.8, 72], [55.2, 76], [56.8, 74], [58.2, 72],
  ];
  for (const [t, m] of s4Notes) addMarimbaSparkle(left, right, t, m, 0.52, 0.1);

  // SHOT 05 (60-75s): HEROIC TEAMWORK PLAN!! Upbeat adventurous march in C/G major!
  const planProg = [
    { t: 60.0, bass: 48, brass: 60, top: 67 },
    { t: 63.6, bass: 43, brass: 59, top: 67 },
    { t: 67.2, bass: 45, brass: 60, top: 69 },
    { t: 70.8, bass: 43, brass: 62, top: 71 },
  ];
  for (const p of planProg) {
    addOrchestralStrings(left, right, p.t, p.bass, 3.7, 0.66, -0.22, 1.0);
    addOrchestralStrings(left, right, p.t + 0.1, p.top, 3.6, 0.62, 0.22, 1.04);
    addAdventureBrass(left, right, p.t, p.brass, 1.1, 0.68, 0.08, 1.25);
    addAdventureBrass(left, right, p.t + 1.8, p.brass + 4, 1.2, 0.66, -0.08, 1.2);
  }
  for (let step = 0; step < 30; step++) {
    const t = 60.2 + step * 0.48;
    if (t >= 74.8) break;
    const notes = [60, 64, 67, 72, 67, 64];
    addPizzicato(left, right, t, notes[step % notes.length], 0.52, (step % 2 === 0 ? -0.2 : 0.2));
    if (step % 4 === 0) addTimpaniHit(left, right, t, 48, 0.58, 0, rand);
  }
  // Exciting upward glissando accent on Maya's Magnetic Wrench throw (65.25s)!
  for (let k = 0; k < 6; k++) addMarimbaSparkle(left, right, 65.25 + k * 0.14, 72 + k * 2, 0.58, -0.2 + k * 0.08);

  // SHOT 06 (75-90s): HIGH-STAKES COMIC ESCAPE!! Swooping action brass + dramatic rescue catch at 81.8s!
  for (let step = 0; step < 34; step++) {
    const t = 75.0 + step * 0.43;
    if (t >= 89.6) break;
    const b = step < 16 ? 41 : 43;
    if (step % 2 === 0) addTimpaniHit(left, right, t, b, 0.72, (step % 4 === 0 ? -0.2 : 0.2), rand);
    addPizzicato(left, right, t, b + 19 + (step % 3) * 2, 0.54, 0.14);
  }
  addAdventureBrass(left, right, 76.4, 53, 1.2, 0.78, -0.1, 1.5); // Tail whip hit
  addOrchestralStrings(left, right, 78.2, 67, 3.6, 0.75, 0.15, 1.12); // Bolt airborne swoop
  // Heroic triumphant catch chord when Maya catches Bolt in the net (81.85s)!
  addAdventureBrass(left, right, 81.85, 60, 1.8, 0.84, 0.0, 1.5);
  addAdventureBrass(left, right, 81.85, 67, 1.8, 0.76, 0.2, 1.5);
  addTimpaniHit(left, right, 83.8, 36, 0.92, -0.15, rand); // Falling case crash hit!
  addOrchestralStrings(left, right, 84.2, 64, 5.6, 0.72, -0.15, 1.05);

  // SHOT 07 (90-105s): URGENT SOLUTION -> RADIANT G-MAJOR POWER-RESTORED FANFARE AT 99.25s!!
  addOrchestralStrings(left, right, 90.0, 45, 4.6, 0.65, -0.2, 1.0);
  addOrchestralStrings(left, right, 94.6, 50, 4.6, 0.72, -0.15, 1.05);
  for (let step = 0; step < 18; step++) {
    const t = 90.2 + step * 0.48;
    addPizzicato(left, right, t, 57 + (step % 4) * 3, 0.54, 0.15);
    if (step % 2 === 0) addTimpaniHit(left, right, t, 45 + (step > 9 ? 5 : 0), 0.62, 0, rand);
  }
  // 99.25s — Power Cell LOCKS IN! Glorious major orchestral fanfare!
  addTimpaniHit(left, right, 99.25, 43, 0.9, 0, rand);
  addOrchestralStrings(left, right, 99.25, 43, 5.8, 0.88, -0.25, 1.04); // G2
  addOrchestralStrings(left, right, 99.25, 55, 5.8, 0.78, -0.1, 1.04);  // G3
  addOrchestralStrings(left, right, 99.3, 62, 5.7, 0.76, 0.15, 1.06);   // D4
  addOrchestralStrings(left, right, 99.35, 71, 5.6, 0.80, 0.25, 1.08);  // B4 radiant major 3rd!
  addAdventureBrass(left, right, 99.28, 55, 2.4, 0.82, 0.05, 1.3);
  addAdventureBrass(left, right, 100.2, 62, 2.6, 0.78, -0.1, 1.2);
  addAdventureBrass(left, right, 101.6, 67, 3.2, 0.84, 0.12, 1.1);
  for (let k = 0; k < 5; k++) addMarimbaSparkle(left, right, 99.3 + k * 0.16, 74 + k * 3, 0.58, -0.2 + k * 0.1);

  // SHOT 08 (105-120s): Heartwarming gentle nudge -> comical inhale -> SNEEZE CRASH -> Joyful Pixar comedy finale!!
  addOrchestralStrings(left, right, 105.0, 43, 6.2, 0.52, -0.2, 0.92); // Warm soft G2
  addOrchestralStrings(left, right, 105.2, 59, 5.8, 0.44, 0.2, 0.94);  // B3
  addMarimbaSparkle(left, right, 106.2, 74, 0.44, -0.15);
  addMarimbaSparkle(left, right, 107.2, 79, 0.46, 0.15);
  addMarimbaSparkle(left, right, 108.2, 83, 0.42, 0.0);
  // Subtle under Maya's "I think it likes us." (109.2-111.4s), then rising comic suspense trill on sneeze inhale!
  for (let k = 0; k < 8; k++) {
    addMarimbaSparkle(left, right, 111.6 + k * 0.18, 72 + k, 0.44 + k * 0.04, (k % 2 === 0 ? -0.2 : 0.2));
  }
  // 113.15s — COMIC SNEEZE HIT!!
  addTimpaniHit(left, right, 113.18, 36, 0.95, 0, rand);
  addAdventureBrass(left, right, 113.2, 43, 0.55, 0.9, 0, 1.8);
  // 115.2s-119.8s — Joyful bouncy comedic Pixar brass & pizzicato finale button for "THE MUSEUM THAT WOKE UP"!
  const finaleNotes = [
    [115.4, 67, 0.58], [115.75, 71, 0.62], [116.1, 74, 0.66], [116.45, 76, 0.68],
    [116.85, 74, 0.64], [117.25, 71, 0.66], [117.65, 79, 0.85],
  ];
  for (const [t, m, v] of finaleNotes) {
    addPizzicato(left, right, t, m - 12, v, -0.18);
    addMarimbaSparkle(left, right, t, m, v * 0.9, 0.18);
  }
  addAdventureBrass(left, right, 117.65, 55, 1.6, 0.84, -0.12, 1.4); // Final playful G major stinger!
  addAdventureBrass(left, right, 117.65, 67, 1.6, 0.82, 0.12, 1.4);
  addOrchestralStrings(left, right, 117.6, 71, 1.8, 0.72, 0.0, 1.06);
  addTimpaniHit(left, right, 117.65, 43, 0.88, 0, rand);

  applyMuseumHallReverb(left, right, 0.30, 0.42);

  for (let i = 0; i < TOTAL_SAMPLES; i++) {
    const t = i / SAMPLE_RATE;
    const masterEnv = smoothstep(0, 0.8, t) * (1 - smoothstep(118.9, 119.95, t));
    left[i] *= masterEnv * 0.9;
    right[i] *= masterEnv * 0.9;
  }

  const wavPath = path.join(TMP_DIR, 'score-museum-adventure.wav');
  const mp3Path = path.join(OUT_DIR, 'score-museum-adventure.mp3');
  writeStereoWav(wavPath, left, right);
  encodeMp3(wavPath, mp3Path);
  console.log(`  -> score-museum-adventure.mp3 (${probeDurationMs(mp3Path)}ms)`);
}

// =============================================================================
// 2. SYNTHESIZE 120.0s MUSEUM AMBIENCE, MECHANICAL DINO & COMEDY FOLEY
// =============================================================================
function addBoltBeep(left, right, startSec, fStart, fEnd, durSec, amp = 0.24, pan = 0) {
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
    const env = Math.sin(Math.PI * u) * Math.exp(-u * 0.7);
    const s = (Math.sin(phase) * 0.76 + Math.sin(phase * 2.02) * 0.24) * env;
    left[i] += s * gainL;
    right[i] += s * gainR;
  }
}

function addMetallicClank(left, right, startSec, baseFreq = 980, durSec = 0.28, amp = 0.26, pan = 0) {
  const startIdx = Math.max(0, Math.round(startSec * SAMPLE_RATE));
  const endIdx = Math.min(TOTAL_SAMPLES, Math.round((startSec + durSec) * SAMPLE_RATE));
  const gainL = amp * Math.cos((pan + 1) * Math.PI * 0.25);
  const gainR = amp * Math.sin((pan + 1) * Math.PI * 0.25);
  const ratios = [1.0, 1.56, 2.41, 3.58];
  for (let i = startIdx; i < endIdx; i++) {
    const t = (i - startIdx) / SAMPLE_RATE;
    const env = (t < 0.002 ? t / 0.002 : 1) * Math.exp(-t * (9 / durSec));
    let s = 0;
    for (let r = 0; r < ratios.length; r++) {
      s += Math.sin(Math.PI * 2 * baseFreq * ratios[r] * t) / (r + 1.2);
    }
    left[i] += s * env * gainL * 0.52;
    right[i] += s * env * gainR * 0.52;
  }
}

function addDinoStomp(left, right, startSec, amp = 0.42, pan = 0, rand = Math.random) {
  const durSec = 0.45;
  const startIdx = Math.max(0, Math.round(startSec * SAMPLE_RATE));
  const endIdx = Math.min(TOTAL_SAMPLES, Math.round((startSec + durSec) * SAMPLE_RATE));
  const gainL = amp * Math.cos((pan + 1) * Math.PI * 0.25);
  const gainR = amp * Math.sin((pan + 1) * Math.PI * 0.25);
  let phase = 0;
  let lp = 0;
  for (let i = startIdx; i < endIdx; i++) {
    const t = (i - startIdx) / SAMPLE_RATE;
    const freq = 58 * Math.exp(-t * 3.8) + 28;
    phase += (Math.PI * 2 * freq) / SAMPLE_RATE;
    const env = (t < 0.004 ? t / 0.004 : 1) * Math.exp(-t * 8.5);
    const n = rand() * 2 - 1;
    lp = lp * 0.88 + n * 0.12;
    const clang = Math.sin(Math.PI * 2 * 420 * t) * Math.exp(-t * 28) * 0.22;
    const s = (Math.sin(phase) * 0.82 + lp * 0.55 + clang) * env;
    left[i] += s * gainL;
    right[i] += s * gainR;
  }
}

function addMechanicalRoar(left, right, startSec, durSec = 1.9, amp = 0.48, pan = 0, rand = Math.random) {
  const startIdx = Math.max(0, Math.round(startSec * SAMPLE_RATE));
  const endIdx = Math.min(TOTAL_SAMPLES, Math.round((startSec + durSec) * SAMPLE_RATE));
  const gainL = amp * Math.cos((pan + 1) * Math.PI * 0.25);
  const gainR = amp * Math.sin((pan + 1) * Math.PI * 0.25);
  let phase = 0;
  let lp = 0;
  for (let i = startIdx; i < endIdx; i++) {
    const t = (i - startIdx) / SAMPLE_RATE;
    const u = t / durSec;
    const env = smoothstep(0, 0.14, u) * (1 - smoothstep(0.68, 1.0, u));
    const growlFreq = lerp(128, 72, u) + Math.sin(t * 48) * 9;
    phase += (Math.PI * 2 * growlFreq) / SAMPLE_RATE;
    const raw = Math.tanh(Math.sin(phase) * 2.4 + Math.sin(phase * 1.5) * 1.2);
    const n = rand() * 2 - 1;
    lp = lp * 0.72 + n * 0.28;
    const hydraulic = Math.sin(Math.PI * 2 * lerp(580, 220, u) * t) * 0.22;
    const s = (raw * 0.62 + lp * 0.5 + hydraulic) * env;
    left[i] += s * gainL;
    right[i] += s * gainR;
  }
}

function addFootstep(left, right, startSec, amp = 0.16, pan = 0, rand = Math.random) {
  const durSec = 0.08;
  const startIdx = Math.max(0, Math.round(startSec * SAMPLE_RATE));
  const endIdx = Math.min(TOTAL_SAMPLES, Math.round((startSec + durSec) * SAMPLE_RATE));
  const gainL = amp * Math.cos((pan + 1) * Math.PI * 0.25);
  const gainR = amp * Math.sin((pan + 1) * Math.PI * 0.25);
  let lp = 0;
  for (let i = startIdx; i < endIdx; i++) {
    const t = (i - startIdx) / SAMPLE_RATE;
    const env = Math.exp(-t * 44);
    const tap = Math.sin(Math.PI * 2 * 185 * t) * 0.55;
    const n = rand() * 2 - 1;
    lp = lp * 0.55 + n * 0.45;
    const s = (tap + lp * 0.5) * env;
    left[i] += s * gainL;
    right[i] += s * gainR;
  }
}

function addSparkBurst(left, right, startSec, durSec, amp = 0.34, pan = 0, rand = Math.random) {
  const startIdx = Math.max(0, Math.round(startSec * SAMPLE_RATE));
  const endIdx = Math.min(TOTAL_SAMPLES, Math.round((startSec + durSec) * SAMPLE_RATE));
  const gainL = amp * Math.cos((pan + 1) * Math.PI * 0.25);
  const gainR = amp * Math.sin((pan + 1) * Math.PI * 0.25);
  let prev = 0;
  for (let i = startIdx; i < endIdx; i++) {
    const t = (i - startIdx) / SAMPLE_RATE;
    const u = t / durSec;
    const gate = rand() > 0.72 ? 1.0 : 0.16;
    const w = rand() * 2 - 1;
    const hp = w - prev * 0.8;
    prev = w;
    const s = (hp * 0.85 + Math.sin(Math.PI * 2 * 120 * t) * 0.3) * Math.exp(-u * 2.1) * gate;
    left[i] += s * gainL;
    right[i] += s * gainR;
  }
}

function addGlassCrash(left, right, startSec, amp = 0.44, pan = 0, rand = Math.random) {
  const durSec = 1.15;
  const startIdx = Math.max(0, Math.round(startSec * SAMPLE_RATE));
  const endIdx = Math.min(TOTAL_SAMPLES, Math.round((startSec + durSec) * SAMPLE_RATE));
  const gainL = amp * Math.cos((pan + 1) * Math.PI * 0.25);
  const gainR = amp * Math.sin((pan + 1) * Math.PI * 0.25);
  const shards = [2450, 3180, 4120, 5290, 6410];
  for (let i = startIdx; i < endIdx; i++) {
    const t = (i - startIdx) / SAMPLE_RATE;
    const thud = Math.sin(Math.PI * 2 * 78 * t) * Math.exp(-t * 18) * 0.65;
    let tinkle = 0;
    for (let k = 0; k < shards.length; k++) {
      tinkle += Math.sin(Math.PI * 2 * shards[k] * t) * Math.exp(-t * (5.5 + k * 1.3)) * (rand() > 0.4 ? 0.22 : 0.08);
    }
    const burst = (rand() * 2 - 1) * Math.exp(-t * 11) * 0.45;
    const s = thud + tinkle + burst;
    left[i] += s * gainL;
    right[i] += s * gainR;
  }
}

function addWhoosh(left, right, startSec, durSec, f0, f1, amp = 0.24, pan = 0, rand = Math.random) {
  const startIdx = Math.max(0, Math.round(startSec * SAMPLE_RATE));
  const endIdx = Math.min(TOTAL_SAMPLES, Math.round((startSec + durSec) * SAMPLE_RATE));
  const gainL = amp * Math.cos((pan + 1) * Math.PI * 0.25);
  const gainR = amp * Math.sin((pan + 1) * Math.PI * 0.25);
  let lp = 0;
  let phase = 0;
  for (let i = startIdx; i < endIdx; i++) {
    const t = (i - startIdx) / SAMPLE_RATE;
    const u = t / durSec;
    const env = Math.sin(Math.PI * u);
    const freq = lerp(f0, f1, u);
    phase += (Math.PI * 2 * freq) / SAMPLE_RATE;
    const w = rand() * 2 - 1;
    lp = lp * 0.8 + w * 0.2;
    const s = (lp * 0.8 + Math.sin(phase) * 0.35) * env;
    left[i] += s * gainL;
    right[i] += s * gainR;
  }
}

function addBoneClatter(left, right, startSec, amp = 0.36, pan = -0.25, rand = Math.random) {
  // Dry hollow woody-ivory dinosaur bones clattering & bouncing!
  const hits = [0.0, 0.07, 0.14, 0.22, 0.31, 0.44, 0.56, 0.72, 0.92, 1.15, 1.38];
  for (let h = 0; h < hits.length; h++) {
    const hs = startSec + hits[h];
    const baseF = 580 + ((h * 197) % 620);
    const localAmp = amp * (1 - h * 0.065);
    addMetallicClank(left, right, hs, baseF, 0.11, localAmp, pan + (rand() - 0.5) * 0.3);
  }
}

function generateMuseumFoleyMp3() {
  console.log('Synthesizing 120.0s museum ambience, mechanical dinosaur & comedic sneeze foley...');
  const left = new Float32Array(TOTAL_SAMPLES);
  const right = new Float32Array(TOTAL_SAMPLES);
  const rand = mulberry32(20261232);

  // 1. Subtle spacious Natural History Museum hall room tone
  let pinkL = 0;
  let pinkR = 0;
  for (let i = 0; i < TOTAL_SAMPLES; i++) {
    const wL = rand() * 2 - 1;
    const wR = rand() * 2 - 1;
    pinkL = pinkL * 0.985 + wL * 0.015;
    pinkR = pinkR * 0.985 + wR * 0.015;
    left[i] = pinkL * 0.085;
    right[i] = pinkR * 0.085;
  }

  // SHOT 01 (0-15s): Maya footsteps across marble, Bolt wrench taps & friendly greeting beeps
  for (let t = 0.9; t <= 8.2; t += 0.52) addFootstep(left, right, t, 0.16, -0.2 + (t / 15) * 0.3, rand);
  for (let t = 1.4; t <= 7.8; t += 0.95) addMetallicClank(left, right, t, 1480, 0.12, 0.14, 0.18);
  addBoltBeep(left, right, 8.6, 680, 1140, 0.18, 0.22, 0.15); // Startled turn!
  addBoltBeep(left, right, 10.4, 720, 1040, 0.15, 0.20, 0.15); // Friendly wave beep 1
  addBoltBeep(left, right, 10.65, 860, 1280, 0.17, 0.20, 0.15); // Friendly wave beep 2

  // SHOT 02 (15-30s): Bolt frantic warning beeps, TACTILE RED BUTTON CLICK (20.8s), gallery wake-up surge, Dino awakening!
  addBoltBeep(left, right, 18.9, 980, 620, 0.14, 0.20, -0.15);
  addBoltBeep(left, right, 19.3, 1060, 640, 0.14, 0.22, -0.15);
  addBoltBeep(left, right, 19.7, 1140, 680, 0.16, 0.24, -0.15);
  // Crisp tactile mechanical button press click at 20.8s!
  addMetallicClank(left, right, 20.82, 740, 0.14, 0.42, 0.08);
  addMetallicClank(left, right, 20.88, 1620, 0.16, 0.32, 0.08);
  // Gallery power wake-up sweep (21.0-22.4s)
  addWhoosh(left, right, 21.0, 1.5, 140, 920, 0.28, 0.0, rand);
  // Giant Dinosaur hydraulic head-turn & awakening gears (22.6-29.5s)
  addWhoosh(left, right, 22.7, 1.8, 180, 95, 0.32, 0.0, rand);
  addDinoStomp(left, right, 26.2, 0.38, 0.0, rand);
  addSparkBurst(left, right, 27.5, 1.2, 0.28, 0.05, rand);

  // SHOT 03 (30-45s): Plinth break, crushing stanchions, ROAR, heavy stomping chase + sprinting!
  addDinoStomp(left, right, 31.4, 0.48, 0.0, rand);
  addMetallicClank(left, right, 31.6, 860, 0.38, 0.36, -0.1); // Crushing brass stanchions!
  addDinoStomp(left, right, 32.7, 0.50, 0.0, rand);
  addMechanicalRoar(left, right, 33.1, 1.85, 0.54, 0.0, rand); // GIANT MECHANICAL ROAR!
  for (let t = 35.2; t <= 44.6; t += 0.92) addDinoStomp(left, right, t, 0.46, 0.12, rand);
  for (let t = 32.6; t <= 44.8; t += 0.28) addFootstep(left, right, t, 0.17, -0.22, rand);
  addBoltBeep(left, right, 36.2, 1180, 740, 0.2, 0.22, -0.18);
  addSparkBurst(left, right, 39.2, 0.9, 0.26, 0.15, rand);

  // SHOT 04 (45-60s): Limping Dinosaur, electrical sparks, Bolt optical diagnostic blue scan beam (50.6-55.4s)!
  for (let t = 45.8; t <= 53.6; t += 1.45) addDinoStomp(left, right, t, 0.34, 0.15, rand);
  addSparkBurst(left, right, 47.0, 1.1, 0.32, 0.15, rand);
  addSparkBurst(left, right, 51.8, 1.0, 0.28, 0.15, rand);
  // Futuristic optical scan hum sweep (50.6-55.4s)
  addBoltBeep(left, right, 50.6, 420, 1380, 0.45, 0.22, -0.2);
  addWhoosh(left, right, 50.8, 4.4, 520, 880, 0.2, -0.1, rand);
  addBoltBeep(left, right, 55.6, 760, 1320, 0.2, 0.26, -0.2); // Eureka discovery beep!
  addBoltBeep(left, right, 55.9, 980, 1520, 0.22, 0.26, -0.2);

  // SHOT 05 (60-75s): Maya grabs Magnetic Wrench, spinning throw whoosh, Bolt catches & climbs Dinosaur!
  for (let t = 60.4; t <= 62.9; t += 0.28) addFootstep(left, right, t, 0.16, 0.25, rand);
  addMetallicClank(left, right, 63.6, 1320, 0.22, 0.28, 0.25); // Grab wrench off cart
  addWhoosh(left, right, 65.25, 1.35, 340, 760, 0.30, 0.0, rand); // Spinning Magnetic Wrench throw!
  addMetallicClank(left, right, 66.65, 1180, 0.28, 0.36, -0.12); // Bolt catches wrench!
  addBoltBeep(left, right, 66.8, 820, 1360, 0.18, 0.24, -0.12);
  for (let t = 67.8; t <= 73.2; t += 0.65) addMetallicClank(left, right, t, 680 + (t % 1) * 320, 0.16, 0.24, 0.05);
  addSparkBurst(left, right, 73.4, 1.3, 0.34, 0.05, rand);

  // SHOT 06 (75-90s): Tail whip whoosh, Bolt airborne launch, Exhibit Net elastic catch + Crashing Glass Cases!
  addWhoosh(left, right, 76.2, 1.3, 180, 520, 0.38, 0.1, rand); // Giant tail whip!
  addGlassCrash(left, right, 78.2, 0.38, 0.3, rand); // East display case hit!
  addBoltBeep(left, right, 78.3, 1260, 540, 0.65, 0.28, 0.0); // Bolt launched flying "whoooaaa!"
  addWhoosh(left, right, 78.5, 3.2, 580, 260, 0.22, -0.1, rand);
  // Elastic rope Exhibit Net catch *BOING* at 81.85s!
  addBoltBeep(left, right, 81.85, 160, 420, 0.35, 0.36, -0.2);
  addMetallicClank(left, right, 81.9, 320, 0.26, 0.28, -0.2);
  addGlassCrash(left, right, 83.8, 0.50, -0.25, rand); // Dramatic west glass display case crash!
  for (let t = 84.5; t <= 88.2; t += 0.3) addFootstep(left, right, t, 0.18, -0.1, rand);

  // SHOT 07 (90-105s): Guiding Dino into Charging Bay, locker open, POWER CELL LOCK-IN + emerald hum!
  for (let t = 90.6; t <= 96.4; t += 1.15) addDinoStomp(left, right, t, 0.38, 0.0, rand);
  for (let t = 90.5; t <= 93.4; t += 0.28) addFootstep(left, right, t, 0.16, 0.28, rand);
  addMetallicClank(left, right, 93.4, 1540, 0.22, 0.26, 0.3); // Glass locker opens
  addBoltBeep(left, right, 92.2, 740, 1080, 0.16, 0.20, -0.2);
  addBoltBeep(left, right, 94.4, 820, 1180, 0.16, 0.20, -0.2);
  // 99.25s — Power Cell KA-CHUNK lock-in + resonant emerald power-up chord!
  addMetallicClank(left, right, 99.22, 480, 0.32, 0.44, 0.18);
  addMetallicClank(left, right, 99.28, 1280, 0.42, 0.34, 0.18);
  addWhoosh(left, right, 99.3, 1.9, 240, 1080, 0.32, 0.0, rand);
  addBoltBeep(left, right, 99.8, 880, 1480, 0.24, 0.24, -0.18); // Bolt cheers!

  // SHOT 08 (105-120s): Gentle purr & nudge -> COMIC INHALE -> THUNDEROUS SNEEZE -> BONE PILE CLATTER!!
  // Soft affectionate mechanical purr (106.5-109.2s)
  addWhoosh(left, right, 106.8, 2.2, 95, 130, 0.16, 0.0, rand);
  addMetallicClank(left, right, 107.6, 520, 0.16, 0.12, 0.05); // Gentle snout tap on Maya's hand
  // 111.5-113.1s: Deep comedic rising mechanical SNEEZE INHALE ("ah... ah... AAAH...")!
  addWhoosh(left, right, 111.5, 0.55, 220, 480, 0.24, 0.0, rand);
  addWhoosh(left, right, 112.15, 0.92, 280, 820, 0.34, 0.0, rand);
  // 113.15s: THUNDEROUS COMEDIC MECHANICAL DINOSAUR SNEEZE ("AAH-CHOOOOO!!")
  addMechanicalRoar(left, right, 113.15, 0.72, 0.62, 0.0, rand);
  addWhoosh(left, right, 113.15, 0.95, 1400, 180, 0.52, -0.1, rand);
  addDinoStomp(left, right, 113.18, 0.54, 0.0, rand);
  // Maya & Bolt comical airborne tumble whistle (113.3-115.0s)
  addBoltBeep(left, right, 113.35, 1320, 480, 0.75, 0.28, -0.2);
  // 115.0s: HUGE COMIC DINOSAUR BONE PILE CRASH & CLATTER!!
  addDinoStomp(left, right, 115.02, 0.36, -0.28, rand);
  addBoneClatter(left, right, 115.05, 0.44, -0.28, rand);
  // 116.25s: One final hilarious femur *bonk* landing right atop Bolt's head + cute dizzy chime!
  addMetallicClank(left, right, 116.28, 720, 0.22, 0.34, -0.32);
  addBoltBeep(left, right, 116.55, 920, 620, 0.22, 0.22, -0.32);
  addBoltBeep(left, right, 116.82, 740, 1180, 0.24, 0.22, -0.32);

  applyMuseumHallReverb(left, right, 0.22, 0.34);

  for (let i = 0; i < TOTAL_SAMPLES; i++) {
    const t = i / SAMPLE_RATE;
    const env = smoothstep(0, 0.4, t) * (1 - smoothstep(118.8, 119.95, t));
    left[i] *= env;
    right[i] *= env;
  }

  const wavPath = path.join(TMP_DIR, 'sfx-museum-foley.wav');
  const mp3Path = path.join(OUT_DIR, 'sfx-museum-foley.mp3');
  writeStereoWav(wavPath, left, right);
  encodeMp3(wavPath, mp3Path);
  console.log(`  -> sfx-museum-foley.mp3 (${probeDurationMs(mp3Path)}ms)`);
}

// =============================================================================
// 3. GENERATE 2 NATURAL SPOKEN DIALOGUE LINES FOR MAYA (Gemini TTS)
// =============================================================================
const MAYA_DIALOGUE_LINES = [
  {
    id: 'vo-maya-01-button',
    text: 'What does this button do?',
    style: 'Curious playful 10-year-old girl in an animated adventure film, bright expressive inquisitive tone, natural conversational delivery',
  },
  {
    id: 'vo-maya-02-likes-us',
    text: 'I think it likes us.',
    style: 'Warm delighted 10-year-old girl in an animated adventure film, gentle amused smile in her voice, tender lighthearted wonder',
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
          voice: 'Leda',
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
              prebuiltVoiceConfig: { voiceName: 'Leda' },
            },
          },
          systemInstruction:
            'You are a voice actress playing Maya, a curious, spirited 10-year-old girl in a family animated movie. Speak ONLY the exact line provided, naturally and expressively. Never add extra words.',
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

async function generateMayaDialogueLines() {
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

  console.log('Generating 2 natural Maya spoken dialogue lines...');
  const results = {};

  for (const line of MAYA_DIALOGUE_LINES) {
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

    const filter =
      'highpass=f=90,lowpass=f=12000,aecho=0.88:0.75:36:0.12,loudnorm=I=-16:TP=-1.5:LRA=11';
    encodeMp3(wavPath, mp3Path, filter);
    const durationMs = probeDurationMs(mp3Path);
    results[line.id] = { mp3Path, durationMs, bytes: fs.statSync(mp3Path).size };
    console.log(`  -> ${line.id}.mp3 (${durationMs}ms, ${results[line.id].bytes} bytes)`);
  }

  return results;
}

async function main() {
  generateAdventureScoreMp3();
  generateMuseumFoleyMp3();
  await generateMayaDialogueLines();

  console.log('\nAll THE MUSEUM THAT WOKE UP audio assets generated:');
  const files = fs.readdirSync(OUT_DIR).sort();
  for (const f of files) {
    const full = path.join(OUT_DIR, f);
    console.log(`  - ${f}: ${probeDurationMs(full)}ms (${fs.statSync(full).size} bytes)`);
  }

  fs.rmSync(TMP_DIR, { recursive: true, force: true });
}

main().catch(err => {
  console.error('Failed generating THE MUSEUM THAT WOKE UP audio:', err);
  process.exit(1);
});
