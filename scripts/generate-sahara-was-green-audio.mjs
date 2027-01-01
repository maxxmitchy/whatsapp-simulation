import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { GoogleGenAI, Modality } from '@google/genai';

const ROOT_DIR = process.cwd();
const OUT_DIR = path.join(ROOT_DIR, 'public/assets/motion/showcases/sahara-was-green');
const TMP_DIR = path.join(ROOT_DIR, '.tmp-sahara-was-green-audio');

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

function encodeMp3(wavPath, mp3Path, filterChain = null, bitrate = '128k') {
  const args = ['-y', '-i', wavPath];
  if (filterChain) {
    args.push('-af', filterChain);
  }
  args.push('-ar', '44100', '-b:a', bitrate, mp3Path);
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

function applyDocumentaryReverb(left, right, wet = 0.36, decay = 0.46) {
  const n = left.length;
  const tapsL = [
    { d: Math.round(0.039 * SAMPLE_RATE), g: 0.40 },
    { d: Math.round(0.071 * SAMPLE_RATE), g: 0.31 },
    { d: Math.round(0.115 * SAMPLE_RATE), g: 0.23 },
    { d: Math.round(0.181 * SAMPLE_RATE), g: 0.15 },
  ];
  const tapsR = [
    { d: Math.round(0.043 * SAMPLE_RATE), g: 0.40 },
    { d: Math.round(0.077 * SAMPLE_RATE), g: 0.30 },
    { d: Math.round(0.123 * SAMPLE_RATE), g: 0.22 },
    { d: Math.round(0.193 * SAMPLE_RATE), g: 0.15 },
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
    left[i] = left[i] * (1 - wet * 0.45) + revL[i] * wet;
    right[i] = right[i] * (1 - wet * 0.45) + revR[i] * wet;
  }
}

// =============================================================================
// 1. AFRICAN-INSPIRED ORCHESTRAL DOCUMENTARY SCORE (240s)
//    Warm kora harp arpeggios, breathy reed flute, sweeping strings, calabash
//    percussion & noble horns evolving across all 8 sequences.
// =============================================================================
function addStringChord(left, right, startSec, durSec, midis, amp, panSpread = 0.35, warmth = 0.65) {
  const s0 = Math.max(0, Math.floor(startSec * SAMPLE_RATE));
  const s1 = Math.min(TOTAL_SAMPLES, Math.floor((startSec + durSec) * SAMPLE_RATE));
  const len = s1 - s0;
  if (len <= 0) return;

  for (let mIdx = 0; mIdx < midis.length; mIdx++) {
    const f = midiToFreq(midis[mIdx]);
    const pan = midis.length === 1 ? 0 : ((mIdx / (midis.length - 1)) * 2 - 1) * panSpread;
    const gL = Math.cos(((pan + 1) * Math.PI) / 4);
    const gR = Math.sin(((pan + 1) * Math.PI) / 4);
    const detune = (mIdx % 2 === 0 ? 1 : -1) * 0.0018;
    const vibRate = 4.6 + (mIdx % 3) * 0.35;
    let ph1 = mIdx * 0.7;
    let ph2 = mIdx * 1.9;

    for (let i = 0; i < len; i++) {
      const t = i / SAMPLE_RATE;
      const u = i / len;
      const env = smoothstep(0, 0.22, u) * (1 - smoothstep(0.76, 1.0, u));
      const vib = 1 + Math.sin(2 * Math.PI * vibRate * t) * 0.0022 * smoothstep(0.12, 0.35, u);
      const inc1 = (2 * Math.PI * f * vib) / SAMPLE_RATE;
      const inc2 = (2 * Math.PI * f * (1 + detune) * vib) / SAMPLE_RATE;
      ph1 += inc1;
      ph2 += inc2;
      const voice =
        Math.sin(ph1) * 0.52 +
        Math.sin(ph2 * 2) * (0.22 * warmth) +
        Math.sin(ph1 * 3) * (0.11 * warmth) +
        Math.sin(ph2 * 0.5) * 0.16;
      const sample = voice * env * amp;
      left[s0 + i] += sample * gL;
      right[s0 + i] += sample * gR;
    }
  }
}

function addKoraPluck(left, right, startSec, midi, amp, pan = 0) {
  const durSec = 2.6;
  const s0 = Math.max(0, Math.floor(startSec * SAMPLE_RATE));
  const s1 = Math.min(TOTAL_SAMPLES, Math.floor((startSec + durSec) * SAMPLE_RATE));
  const f = midiToFreq(midi);
  const gL = Math.cos(((pan + 1) * Math.PI) / 4);
  const gR = Math.sin(((pan + 1) * Math.PI) / 4);
  for (let i = s0; i < s1; i++) {
    const t = (i - s0) / SAMPLE_RATE;
    const attack = smoothstep(0, 0.008, t);
    const body = Math.exp(-t * 2.2);
    const bright = Math.exp(-t * 7.8);
    // Warm gourd-resonated kora harp overtone profile
    const sig =
      Math.sin(2 * Math.PI * f * t) * 0.58 * body +
      Math.sin(2 * Math.PI * f * 2 * t) * 0.26 * Math.exp(-t * 3.6) +
      Math.sin(2 * Math.PI * f * 3 * t) * 0.14 * bright +
      Math.sin(2 * Math.PI * f * 4 * t) * 0.06 * bright;
    const val = sig * attack * amp;
    left[i] += val * gL;
    right[i] += val * gR;
  }
}

function addReedFluteNote(left, right, startSec, durSec, midi, amp, pan = 0.15) {
  const s0 = Math.max(0, Math.floor(startSec * SAMPLE_RATE));
  const s1 = Math.min(TOTAL_SAMPLES, Math.floor((startSec + durSec) * SAMPLE_RATE));
  const f = midiToFreq(midi);
  const gL = Math.cos(((pan + 1) * Math.PI) / 4);
  const gR = Math.sin(((pan + 1) * Math.PI) / 4);
  const rand = mulberry32(Math.round(startSec * 100) + midi * 17);
  let breathLp = 0;

  for (let i = s0; i < s1; i++) {
    const t = (i - s0) / SAMPLE_RATE;
    const u = (i - s0) / Math.max(1, s1 - s0);
    const env = smoothstep(0, 0.16, u) * (1 - smoothstep(0.74, 1.0, u));
    const vib = 1 + Math.sin(2 * Math.PI * 5.2 * t) * 0.004 * smoothstep(0.2, 0.5, u);
    const n = rand() * 2 - 1;
    breathLp = breathLp * 0.84 + n * 0.16;
    const tone =
      Math.sin(2 * Math.PI * f * vib * t) * 0.68 +
      Math.sin(2 * Math.PI * f * 2 * vib * t) * 0.18 +
      Math.sin(2 * Math.PI * f * 3 * vib * t) * 0.06 +
      breathLp * 0.11;
    const val = tone * env * amp;
    left[i] += val * gL;
    right[i] += val * gR;
  }
}

function addCalabashDrum(left, right, startSec, baseFreq, amp, pan = 0) {
  const durSec = 0.42;
  const s0 = Math.max(0, Math.floor(startSec * SAMPLE_RATE));
  const s1 = Math.min(TOTAL_SAMPLES, Math.floor((startSec + durSec) * SAMPLE_RATE));
  const gL = Math.cos(((pan + 1) * Math.PI) / 4);
  const gR = Math.sin(((pan + 1) * Math.PI) / 4);
  let ph = 0;
  for (let i = s0; i < s1; i++) {
    const t = (i - s0) / SAMPLE_RATE;
    const pitch = baseFreq * (1 + 0.52 * Math.exp(-t * 28));
    ph += (2 * Math.PI * pitch) / SAMPLE_RATE;
    const env = smoothstep(0, 0.005, t) * Math.exp(-t * 9.5);
    const val = (Math.sin(ph) * 0.82 + Math.sin(ph * 1.95) * 0.18) * env * amp;
    left[i] += val * gL;
    right[i] += val * gR;
  }
}

function generateDocumentaryScoreMp3() {
  console.log('Composing 240s African-inspired orchestral documentary score...');
  const left = new Float32Array(TOTAL_SAMPLES);
  const right = new Float32Array(TOTAL_SAMPLES);

  // 8-Sequence Harmonic Architecture (D Dorian / D Major / B Minor African-orchestral colour)
  const chordBlocks = [
    // Seq 01 (0-30s): Mysterious desert drone -> expansive green reveal
    { t: 0, d: 10.5, notes: [38, 45, 50, 57], amp: 0.10, w: 0.42 },
    { t: 9.5, d: 10.5, notes: [38, 45, 53, 60, 64], amp: 0.13, w: 0.62 },
    { t: 19.0, d: 12.0, notes: [43, 50, 55, 59, 62, 66], amp: 0.15, w: 0.78 },

    // Seq 02 (30-60s): Monsoon awakens — flowing Dorian / Mixolydian energy
    { t: 30, d: 10.5, notes: [38, 45, 50, 57, 62], amp: 0.14, w: 0.72 },
    { t: 39.5, d: 10.5, notes: [41, 48, 53, 57, 64], amp: 0.15, w: 0.78 },
    { t: 49.0, d: 12.0, notes: [43, 50, 55, 59, 64, 67], amp: 0.16, w: 0.82 },

    // Seq 03 (60-90s): Wildlife majesty — bright sunlit D major / A major / G major
    { t: 60, d: 10.5, notes: [38, 50, 54, 57, 62, 66], amp: 0.17, w: 0.88 },
    { t: 69.5, d: 10.5, notes: [43, 50, 55, 59, 64, 67], amp: 0.18, w: 0.90 },
    { t: 79.0, d: 12.0, notes: [45, 52, 57, 61, 64, 69], amp: 0.17, w: 0.86 },

    // Seq 04 (90-120s): Human communities — warm grounded B minor -> G -> D -> A
    { t: 90, d: 10.5, notes: [35, 47, 54, 57, 62], amp: 0.14, w: 0.72 },
    { t: 99.5, d: 10.5, notes: [43, 50, 55, 59, 62], amp: 0.15, w: 0.76 },
    { t: 109.0, d: 12.0, notes: [38, 45, 54, 57, 62], amp: 0.15, w: 0.78 },

    // Seq 05 (120-150s): Stories Written on Rock — hushed, sacred, timeless sandstone echo
    { t: 120, d: 11.0, notes: [38, 45, 52, 57], amp: 0.11, w: 0.48 },
    { t: 130.0, d: 10.5, notes: [36, 48, 55, 59], amp: 0.11, w: 0.50 },
    { t: 139.5, d: 11.5, notes: [38, 45, 50, 57, 64], amp: 0.12, w: 0.55 },

    // Seq 06 (150-180s): The Rains Begin to Fade — wistful D minor -> Bb -> C -> A sus
    { t: 150, d: 10.5, notes: [38, 45, 50, 53, 57], amp: 0.13, w: 0.58 },
    { t: 159.5, d: 10.5, notes: [34, 46, 53, 57, 62], amp: 0.14, w: 0.62 },
    { t: 169.0, d: 12.0, notes: [36, 48, 55, 58, 62], amp: 0.14, w: 0.60 },

    // Seq 07 (180-210s): Making of the Modern Sahara — vast geological sweep
    { t: 180, d: 10.5, notes: [33, 45, 52, 57, 60], amp: 0.15, w: 0.66 },
    { t: 189.5, d: 10.5, notes: [34, 46, 53, 57, 60], amp: 0.16, w: 0.70 },
    { t: 199.0, d: 12.0, notes: [38, 45, 50, 57, 62], amp: 0.15, w: 0.64 },

    // Seq 08 (210-240s): A World Preserved — noble, warm, emotionally resonant D major resolution
    { t: 210, d: 10.5, notes: [35, 47, 54, 57, 62], amp: 0.15, w: 0.74 },
    { t: 219.5, d: 10.5, notes: [43, 50, 55, 59, 66], amp: 0.17, w: 0.84 },
    { t: 229.0, d: 11.0, notes: [38, 45, 50, 54, 57, 62, 66], amp: 0.16, w: 0.80 },
  ];

  for (const ch of chordBlocks) {
    addStringChord(left, right, ch.t, ch.d, ch.notes, ch.amp, 0.42, ch.w);
  }

  // Flowing West African kora pentatonic harp motifs (D E F# A B D / D E F A C D)
  const koraMajor = [62, 64, 66, 69, 71, 74, 76, 78];
  const koraDorian = [62, 64, 65, 69, 71, 74, 76, 77];
  const koraMinor = [62, 64, 65, 69, 70, 74, 76, 77];

  for (let beat = 0; beat < 316; beat++) {
    const t = beat * 0.75;
    if (t >= 235.5) break;
    // Let Seq 01 opening & Seq 05 rock shelter breathe sparsely
    if (t < 7.5 && beat % 3 !== 0) continue;
    if (t >= 120 && t < 149 && beat % 2 === 1) continue;

    const scale =
      t >= 60 && t < 120 ? koraMajor : t >= 210 ? koraMajor : t >= 150 && t < 208 ? koraMinor : koraDorian;
    const pat = [0, 3, 2, 5, 4, 1, 6, 3, 2, 4, 7, 5];
    const midi = scale[pat[beat % pat.length]];
    const amp =
      t >= 60 && t < 120 ? 0.11 : t >= 120 && t < 150 ? 0.08 : t >= 210 ? 0.10 : 0.09;
    const pan = ((beat % 5) - 2) * 0.16;
    addKoraPluck(left, right, t, midi, amp, pan);

    // Subtle double-pluck African kora resonance during green sequences (Seq 02-04 & Finale)
    if ((t >= 34 && t < 118) || (t >= 215 && t < 234)) {
      if (beat % 2 === 0) {
        addKoraPluck(left, right, t + 0.375, scale[(pat[(beat + 3) % pat.length]) % scale.length] - 12, amp * 0.65, -pan);
      }
    }
  }

  // Expressive Saharan reed flute / solo wind phrases woven between narration breaths
  const flutePhrases = [
    { t: 2.0, d: 3.4, m: 69, a: 0.09 },
    { t: 5.2, d: 3.6, m: 64, a: 0.085 },
    { t: 14.5, d: 4.0, m: 69, a: 0.10 },
    { t: 18.2, d: 4.2, m: 74, a: 0.11 },
    { t: 36.0, d: 3.8, m: 71, a: 0.10 },
    { t: 48.0, d: 4.4, m: 74, a: 0.11 },
    { t: 68.0, d: 4.2, m: 78, a: 0.11 },
    { t: 72.0, d: 4.6, m: 74, a: 0.11 },
    { t: 102.0, d: 4.2, m: 71, a: 0.10 },
    { t: 126.0, d: 4.8, m: 69, a: 0.095 },
    { t: 136.0, d: 4.6, m: 64, a: 0.09 },
    { t: 162.0, d: 4.4, m: 65, a: 0.095 },
    { t: 188.0, d: 4.8, m: 62, a: 0.10 },
    { t: 222.0, d: 4.6, m: 74, a: 0.11 },
    { t: 227.0, d: 5.8, m: 69, a: 0.11 },
  ];
  for (const fp of flutePhrases) {
    addReedFluteNote(left, right, fp.t, fp.d, fp.m, fp.a, 0.18);
  }

  // Warm grounded African calabash / frame-drum pulse during Monsoon, Wildlife & Human sequences
  for (let t = 32; t < 118; t += 1.5) {
    const intensity = t >= 60 && t < 90 ? 0.13 : 0.10;
    addCalabashDrum(left, right, t, 84, intensity, -0.18);
    addCalabashDrum(left, right, t + 0.75, 118, intensity * 0.62, 0.22);
    if (t >= 60 && t < 116) {
      addCalabashDrum(left, right, t + 1.125, 134, intensity * 0.45, -0.1);
    }
  }
  // Deep slow geological pulse during aridification & dune expansion (Seq 07)
  for (let t = 180; t < 208; t += 3.0) {
    addCalabashDrum(left, right, t, 64, 0.14, 0);
  }

  applyDocumentaryReverb(left, right, 0.36, 0.45);

  // Smooth fade-in and fade-out at exact 0s and 240s boundaries
  for (let i = 0; i < TOTAL_SAMPLES; i++) {
    const t = i / SAMPLE_RATE;
    const edge = smoothstep(0, 1.8, t) * (1 - smoothstep(235.5, 240.0, t));
    left[i] *= edge;
    right[i] *= edge;
  }

  const wavPath = path.join(TMP_DIR, 'score-sahara-documentary.wav');
  const mp3Path = path.join(OUT_DIR, 'score-sahara-documentary.mp3');
  writeStereoWav(wavPath, left, right);
  encodeMp3(wavPath, mp3Path, 'highpass=f=32,lowpass=f=13500,loudnorm=I=-21:TP=-2.0:LRA=11', '128k');
  console.log(`  -> score-sahara-documentary.mp3 (${probeDurationMs(mp3Path)}ms)`);
}

// =============================================================================
// 2. AFRICAN ENVIRONMENTAL SOUNDSCAPE (240s)
//    Desert wind -> Monsoon rain -> Wildlife wetlands -> Lakeside camp ->
//    Sandstone alcove -> Contracting lakes -> Sweeping dunes -> Modern archive
// =============================================================================
function generateAmbienceMp3() {
  console.log('Synthesizing 240s Saharan environmental soundscape...');
  const left = new Float32Array(TOTAL_SAMPLES);
  const right = new Float32Array(TOTAL_SAMPLES);
  const rand = mulberry32(145001);

  let lpWindL = 0;
  let lpWindR = 0;
  let bpWaterL = 0;
  let bpWaterR = 0;
  let rainLpL = 0;
  let rainLpR = 0;
  let sandHpL = 0;
  let sandHpR = 0;

  for (let i = 0; i < TOTAL_SAMPLES; i++) {
    const t = i / SAMPLE_RATE;
    const nL = rand() * 2 - 1;
    const nR = rand() * 2 - 1;

    // Desert wind envelope (strong in Seq 01 opening, Seq 06-08 modern desert)
    const desertWind =
      (1 - smoothstep(10, 22, t)) * 0.85 +
      smoothstep(155, 195, t) * 0.92 +
      smoothstep(120, 125, t) * (1 - smoothstep(147, 152, t)) * 0.35;

    // Monsoon rain envelope (Seq 02: 34-58s)
    const rainEnv = smoothstep(33, 40, t) * (1 - smoothstep(54, 61, t));

    // Flowing water & wetland ambience (Seq 01 green -> Seq 04 -> fading in Seq 06)
    const waterEnv =
      smoothstep(13, 24, t) * (1 - smoothstep(118, 123, t)) * 0.72 +
      smoothstep(149, 154, t) * (1 - smoothstep(168, 182, t)) * 0.42;

    // Warm wind low-pass bed
    const gust = 0.65 + 0.35 * Math.sin(t * 0.38) * Math.cos(t * 0.19);
    lpWindL = lpWindL * 0.985 + nL * 0.015;
    lpWindR = lpWindR * 0.984 + nR * 0.016;

    // Hissing wind-blown Saharan sand grains
    sandHpL = nL - lpWindL * 14;
    sandHpR = nR - lpWindR * 14;
    const sandAmt =
      ((1 - smoothstep(10, 18, t)) * 0.55 + smoothstep(178, 206, t) * 0.85) *
      (0.55 + 0.45 * Math.sin(t * 0.7 + 1.2));

    // Flowing river & shoreline ripples
    const waveMod = 0.6 + 0.4 * Math.sin(t * 1.45 + Math.sin(t * 0.33));
    bpWaterL = bpWaterL * 0.92 + nL * 0.08;
    bpWaterR = bpWaterR * 0.91 + nR * 0.09;

    // Tropical monsoon rainfall texture
    rainLpL = rainLpL * 0.68 + nL * 0.32;
    rainLpR = rainLpR * 0.68 + nR * 0.32;

    let sL = lpWindL * desertWind * gust * 1.15 + sandHpL * sandAmt * 0.022;
    let sR = lpWindR * desertWind * gust * 1.15 + sandHpR * sandAmt * 0.022;
    sL += (bpWaterL - lpWindL) * waterEnv * waveMod * 0.55;
    sR += (bpWaterR - lpWindR) * waterEnv * waveMod * 0.55;
    sL += rainLpL * rainEnv * 0.22;
    sR += rainLpR * rainEnv * 0.22;

    // Subtle radar ping shimmer in Seq 08 satellite pass (218-227s)
    if (t >= 218 && t <= 227) {
      const scanEnv = smoothstep(218, 220, t) * (1 - smoothstep(225, 227, t));
      const ping = Math.sin(2 * Math.PI * 520 * t) * Math.pow(0.5 + 0.5 * Math.sin(t * 2.8), 6) * 0.025 * scanEnv;
      sL += ping;
      sR += ping;
    }

    const fade = smoothstep(0, 1.5, t) * (1 - smoothstep(236.5, 240.0, t));
    left[i] = sL * fade;
    right[i] = sR * fade;
  }

  // Add melodic wetland bird calls during Green Sahara (Seq 01 end, Seq 03, Seq 04)
  const birdTimes = [21.5, 25.2, 62.4, 66.8, 71.5, 76.2, 82.0, 86.4, 94.5, 101.2, 108.5];
  for (let b = 0; b < birdTimes.length; b++) {
    const startSec = birdTimes[b];
    const dur = 0.42;
    const s0 = Math.floor(startSec * SAMPLE_RATE);
    const s1 = Math.min(TOTAL_SAMPLES, Math.floor((startSec + dur) * SAMPLE_RATE));
    const baseF = 1650 + (b % 4) * 340;
    const pan = ((b % 3) - 1) * 0.45;
    const gL = Math.cos(((pan + 1) * Math.PI) / 4);
    const gR = Math.sin(((pan + 1) * Math.PI) / 4);
    for (let i = s0; i < s1; i++) {
      const lt = (i - s0) / SAMPLE_RATE;
      const u = lt / dur;
      const chirp = baseF + Math.sin(u * Math.PI * 2.5) * 420 - u * 260;
      const env = Math.sin(u * Math.PI) * Math.pow(Math.sin(u * Math.PI * 3), 2);
      const val = Math.sin(2 * Math.PI * chirp * lt) * env * 0.055;
      left[i] += val * gL;
      right[i] += val * gR;
    }
  }

  // Add distant low monsoon thunder rolls during Seq 02 (37s, 46s)
  for (const thStart of [37.5, 47.0]) {
    const dur = 4.2;
    const s0 = Math.floor(thStart * SAMPLE_RATE);
    const s1 = Math.min(TOTAL_SAMPLES, Math.floor((thStart + dur) * SAMPLE_RATE));
    let rumL = 0;
    let rumR = 0;
    for (let i = s0; i < s1; i++) {
      const u = (i - s0) / (s1 - s0);
      const env = smoothstep(0, 0.14, u) * Math.exp(-u * 2.8);
      rumL = rumL * 0.992 + (rand() * 2 - 1) * 0.008;
      rumR = rumR * 0.992 + (rand() * 2 - 1) * 0.008;
      left[i] += rumL * env * 1.4;
      right[i] += rumR * env * 1.4;
    }
  }

  // Warm low African elephant rumble in Seq 03 (64.5s) & water splashes (69s, 83s)
  {
    const s0 = Math.floor(64.5 * SAMPLE_RATE);
    const s1 = Math.floor(67.2 * SAMPLE_RATE);
    for (let i = s0; i < s1; i++) {
      const lt = (i - s0) / SAMPLE_RATE;
      const u = lt / 2.7;
      const env = smoothstep(0, 0.2, u) * (1 - smoothstep(0.65, 1.0, u));
      const f = 58 - u * 12;
      const val = (Math.sin(2 * Math.PI * f * lt) * 0.65 + Math.sin(2 * Math.PI * f * 2 * lt) * 0.35) * env * 0.075;
      left[i] += val * 0.8;
      right[i] += val * 0.6;
    }
  }

  applyDocumentaryReverb(left, right, 0.28, 0.35);

  const wavPath = path.join(TMP_DIR, 'sfx-sahara-ambience.wav');
  const mp3Path = path.join(OUT_DIR, 'sfx-sahara-ambience.mp3');
  writeStereoWav(wavPath, left, right);
  encodeMp3(wavPath, mp3Path, 'highpass=f=40,lowpass=f=10500,loudnorm=I=-24:TP=-2.0:LRA=12', '128k');
  console.log(`  -> sfx-sahara-ambience.mp3 (${probeDurationMs(mp3Path)}ms)`);
}

// =============================================================================
// 3. PREMIUM BBC EARTH / NAT GEO DOCUMENTARY NARRATION (8 x 30s, ~477 WORDS)
// =============================================================================
const DOCUMENTARY_NARRATION_SEGMENTS = [
  {
    id: 'vo-seq-01',
    sequence: 1,
    style: 'Warm, authoritative, contemplative BBC Earth natural-history documentary narrator. Measured cinematic pacing with awe and clarity.',
    text: 'Today, the Sahara stretches across North Africa as an immense landscape of sand and stone. But thousands of years ago, parts of this region looked remarkably different. Beneath the desert lies the story of a greener world, where lakes, rivers, grasslands and wildlife transformed the heart of Africa. Around fourteen thousand five hundred years ago, a remarkable shift began.',
  },
  {
    id: 'vo-seq-02',
    sequence: 2,
    style: 'Clear, authoritative science documentary narrator explaining climate and geography with calm precision and wonder.',
    text: "During a period known as the African Humid Period, changing atmospheric and climatic conditions brought significantly more rainfall to large parts of North Africa. Gradual shifts in Earth's orbit increased northern summer sunlight, strengthening African monsoon systems alongside regional feedbacks. Landscapes that are now extremely dry supported lakes, rivers and wetlands. The Sahara became a mosaic of environments capable of sustaining abundant life.",
  },
  {
    id: 'vo-seq-03',
    sequence: 3,
    style: 'Warm, vivid, expansive wildlife documentary narrator observing a thriving African ecosystem with natural grace.',
    text: 'Where water and vegetation became available, wildlife flourished. Elephants moved across grasslands, giraffes fed among trees, and hippos occupied lakes and waterways. Crocodiles and other aquatic animals inhabited suitable wetlands. Flocks of birds rose above reed-lined shallows. This was a diverse African ecosystem, not the empty desert we see in many places today.',
  },
  {
    id: 'vo-seq-04',
    sequence: 4,
    style: 'Respectful, grounded historical documentary narrator speaking warmly about ancient human ingenuity and adaptation.',
    text: 'Humans also lived within this changing environment. Communities adapted to the availability of water, wildlife and vegetation. Across different parts of the Sahara, archaeological evidence reveals changing ways of life, including hunting, fishing, gathering and, in later periods, pastoralism. Different groups shaped distinct livelihoods around lakeside camps, seasonal rivers and open pastures.',
  },
  {
    id: 'vo-seq-05',
    sequence: 5,
    style: 'Intimate, reverent, thoughtful archaeological documentary narrator unveiling timeless messages carved and painted on stone.',
    text: 'The people who inhabited these landscapes left remarkable records. Across the Sahara, ancient rock paintings and engravings depict animals, human activities and changing ways of life. Created across thousands of years and distinct cultural traditions, from wild fauna engravings to pastoral cattle scenes, these images provide valuable clues about the environments and societies that once existed here.',
  },
  {
    id: 'vo-seq-06',
    sequence: 6,
    style: 'Reflective, measured, gently poignant documentary narrator tracing a gradual climatic transformation.',
    text: 'But the climate began to change again. As the seasonal patterns that had supported the humid environment weakened, rainfall declined across much of the region. Lakes contracted, wetlands disappeared in many areas, and vegetation became increasingly limited. Across North Africa, this drying unfolded unevenly over centuries, at different times and rates. The green landscape was gradually transforming.',
  },
  {
    id: 'vo-seq-07',
    sequence: 7,
    style: 'Dramatic yet disciplined geological documentary narrator describing vast landscapes reshaped over millennia.',
    text: 'Over thousands of years, increasingly dry conditions reshaped the region. Driven by complex climatic and environmental feedbacks rather than a single sudden event, many former lakes and wetlands disappeared or became much smaller. Grasslands retreated, and desert landscapes expanded. The Sahara became the vast arid region recognised today, although traces of its wetter history remain beneath and across the desert.',
  },
  {
    id: 'vo-seq-08',
    sequence: 8,
    style: 'Deeply resonant, noble, emotionally moving documentary narrator delivering the closing reflection with quiet dignity.',
    text: "Today, the Sahara still preserves evidence of this remarkable transformation. Ancient shorelines, sediments, fossils and rock art reveal a landscape that once supported extraordinary diversity. The desert is not simply a place of absence. It is an archive of Africa's changing climate, its wildlife and the people who once called it home.",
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
            style: segment.style,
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

  const audio = interaction?.output_audio;
  if (!audio?.data) {
    throw new Error(`No output_audio returned by ${model}`);
  }
  return Buffer.from(audio.data, 'base64');
}

async function generateVoiceWithLiveFallback(segment) {
  const liveAi = new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY,
    apiVersion: 'v1beta',
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });

  return new Promise((resolve, reject) => {
    const chunks = [];
    let settled = false;
    const timeout = setTimeout(() => {
      if (!settled) {
        settled = true;
        reject(new Error(`Live TTS timeout for ${segment.id}`));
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
          systemInstruction: {
            parts: [
              {
                text: `You are a mature, warm, authoritative BBC Earth documentary narrator. Read ONLY the exact narration text provided, verbatim, without adding or omitting words. Style: ${segment.style}`,
              },
            ],
          },
        },
        callbacks: {
          onmessage: msg => {
            const parts = msg?.serverContent?.modelTurn?.parts || [];
            for (const part of parts) {
              if (part.inlineData?.data) {
                chunks.push(Buffer.from(part.inlineData.data, 'base64'));
              }
            }
            if (msg?.serverContent?.turnComplete && !settled) {
              settled = true;
              clearTimeout(timeout);
              resolve(Buffer.concat(chunks));
            }
          },
          onerror: err => {
            if (!settled) {
              settled = true;
              clearTimeout(timeout);
              reject(err);
            }
          },
        },
      })
      .then(session => {
        session.sendClientContent({
          turns: [
            {
              role: 'user',
              parts: [{ text: `Read this exact documentary narration cleanly and warmly: "${segment.text}"` }],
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

function fitNarrationToSequenceWindow(rawWavPath, outMp3Path, maxMs) {
  const trimmedWav = rawWavPath.replace('.wav', '-trimmed.wav');
  execFileSync(
    'ffmpeg',
    [
      '-y',
      '-i',
      rawWavPath,
      '-af',
      'silenceremove=start_periods=1:start_silence=0.12:start_threshold=-45dB,areverse,silenceremove=start_periods=1:start_silence=0.15:start_threshold=-45dB,areverse',
      trimmedWav,
    ],
    { stdio: 'pipe' },
  );

  const rawMs = probeDurationMs(trimmedWav);
  const filters = ['highpass=f=75', 'lowpass=f=11500'];
  if (rawMs > maxMs) {
    const tempo = Math.min(1.18, Number((rawMs / maxMs).toFixed(3)));
    filters.push(`atempo=${tempo}`);
  }
  filters.push('loudnorm=I=-16:TP=-1.5:LRA=9');
  encodeMp3(trimmedWav, outMp3Path, filters.join(','), '192k');
}

async function generateDocumentaryNarration() {
  if (!process.env.GEMINI_API_KEY) {
    throw new Error('GEMINI_API_KEY is missing from environment / .env');
  }

  const audioAi = new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY,
    apiVersion: 'v1beta',
    httpOptions: {
      headers: { 'User-Agent': 'aistudio-build' },
    },
  });

  console.log('Generating 8 BBC Earth documentary narration tracks via Gemini TTS...');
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

    const maxWindowMs = seg.sequence === 8 ? 20200 : 26800;
    fitNarrationToSequenceWindow(wavPath, mp3Path, maxWindowMs);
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

  console.log('\n=== WHEN THE SAHARA WAS GREEN — AUDIO MANIFEST ===');
  const files = fs.readdirSync(OUT_DIR).sort();
  for (const f of files) {
    const full = path.join(OUT_DIR, f);
    console.log(`  - ${f}: ${probeDurationMs(full)}ms (${fs.statSync(full).size} bytes)`);
  }

  for (const item of narrationManifest) {
    if (item.durationMs > 27500) {
      console.warn(`WARNING: ${item.id} is ${item.durationMs}ms — close to 30000ms sequence boundary!`);
    }
  }

  fs.rmSync(TMP_DIR, { recursive: true, force: true });
}

main().catch(err => {
  console.error('Failed generating WHEN THE SAHARA WAS GREEN audio:', err);
  process.exit(1);
});
