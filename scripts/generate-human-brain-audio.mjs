import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { GoogleGenAI, Modality } from '@google/genai';

const ROOT_DIR = process.cwd();
const OUT_DIR = path.join(ROOT_DIR, 'public/assets/motion/showcases/human-brain');
const TMP_DIR = path.join(ROOT_DIR, '.tmp-human-brain-audio');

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

function applyDocumentaryReverb(left, right, wet = 0.36, decay = 0.48) {
  const n = left.length;
  const tapsL = [
    { d: Math.round(0.039 * SAMPLE_RATE), g: 0.38 },
    { d: Math.round(0.072 * SAMPLE_RATE), g: 0.30 },
    { d: Math.round(0.119 * SAMPLE_RATE), g: 0.22 },
    { d: Math.round(0.184 * SAMPLE_RATE), g: 0.14 },
  ];
  const tapsR = [
    { d: Math.round(0.043 * SAMPLE_RATE), g: 0.38 },
    { d: Math.round(0.079 * SAMPLE_RATE), g: 0.29 },
    { d: Math.round(0.126 * SAMPLE_RATE), g: 0.21 },
    { d: Math.round(0.194 * SAMPLE_RATE), g: 0.14 },
  ];
  const revL = new Float32Array(n);
  const revR = new Float32Array(n);
  const comb1 = Math.round(0.091 * SAMPLE_RATE);
  const comb2 = Math.round(0.137 * SAMPLE_RATE);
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
    lpL = lpL * 0.74 + accL * 0.26;
    lpR = lpR * 0.74 + accR * 0.26;
    revL[i] = lpL;
    revR[i] = lpR;
  }

  for (let i = 0; i < n; i++) {
    left[i] = left[i] * (1 - wet * 0.42) + revL[i] * wet;
    right[i] = right[i] * (1 - wet * 0.42) + revR[i] * wet;
  }
}

// =============================================================================
// 1. PREMIUM BBC SCIENCE DOCUMENTARY ORCHESTRAL SCORE (240s)
//    Cello/string ensembles, delicate felt piano, glass marimba/celesta pulses,
//    and warm French horns evolving across all 8 sequences.
// =============================================================================
function addStringChord(left, right, startSec, durSec, midis, amp, panSpread = 0.42, warmth = 0.7) {
  const s0 = Math.max(0, Math.floor(startSec * SAMPLE_RATE));
  const s1 = Math.min(TOTAL_SAMPLES, Math.floor((startSec + durSec) * SAMPLE_RATE));
  const len = s1 - s0;
  if (len <= 0) return;

  for (let mIdx = 0; mIdx < midis.length; mIdx++) {
    const f = midiToFreq(midis[mIdx]);
    const pan = midis.length === 1 ? 0 : ((mIdx / (midis.length - 1)) * 2 - 1) * panSpread;
    const gL = Math.cos(((pan + 1) * Math.PI) / 4);
    const gR = Math.sin(((pan + 1) * Math.PI) / 4);
    const detune = (mIdx % 2 === 0 ? 1 : -1) * 0.0016;
    const vibRate = 4.2 + (mIdx % 3) * 0.35;
    let ph1 = mIdx * 0.9;
    let ph2 = mIdx * 1.9;

    for (let i = 0; i < len; i++) {
      const t = i / SAMPLE_RATE;
      const u = i / len;
      const env = smoothstep(0, 0.24, u) * (1 - smoothstep(0.76, 1.0, u));
      const vib = 1 + Math.sin(2 * Math.PI * vibRate * t) * 0.002 * smoothstep(0.16, 0.38, u);
      ph1 += (2 * Math.PI * f * vib) / SAMPLE_RATE;
      ph2 += (2 * Math.PI * f * (1 + detune) * vib) / SAMPLE_RATE;
      const voice =
        Math.sin(ph1) * 0.52 +
        Math.sin(ph2 * 2) * (0.22 * warmth) +
        Math.sin(ph1 * 3) * (0.09 * warmth) +
        Math.sin(ph2 * 0.5) * 0.17;
      const sample = voice * env * amp;
      left[s0 + i] += sample * gL;
      right[s0 + i] += sample * gR;
    }
  }
}

function addFeltPianoNote(left, right, startSec, midi, amp, pan = 0, decayRate = 1.6) {
  const durSec = 2.8;
  const s0 = Math.max(0, Math.floor(startSec * SAMPLE_RATE));
  const s1 = Math.min(TOTAL_SAMPLES, Math.floor((startSec + durSec) * SAMPLE_RATE));
  const f = midiToFreq(midi);
  const gL = Math.cos(((pan + 1) * Math.PI) / 4);
  const gR = Math.sin(((pan + 1) * Math.PI) / 4);

  for (let i = s0; i < s1; i++) {
    const t = (i - s0) / SAMPLE_RATE;
    const attack = smoothstep(0, 0.008, t);
    const fundamental = Math.sin(2 * Math.PI * f * t) * 0.62 * Math.exp(-t * decayRate);
    const overtone2 = Math.sin(2 * Math.PI * f * 2.001 * t) * 0.24 * Math.exp(-t * decayRate * 2.1);
    const overtone3 = Math.sin(2 * Math.PI * f * 3.003 * t) * 0.09 * Math.exp(-t * decayRate * 3.6);
    const val = (fundamental + overtone2 + overtone3) * attack * amp;
    left[i] += val * gL;
    right[i] += val * gR;
  }
}

function addMarimbaPulse(left, right, startSec, midi, amp, pan = 0) {
  const durSec = 0.65;
  const s0 = Math.max(0, Math.floor(startSec * SAMPLE_RATE));
  const s1 = Math.min(TOTAL_SAMPLES, Math.floor((startSec + durSec) * SAMPLE_RATE));
  const f = midiToFreq(midi);
  const gL = Math.cos(((pan + 1) * Math.PI) / 4);
  const gR = Math.sin(((pan + 1) * Math.PI) / 4);

  for (let i = s0; i < s1; i++) {
    const t = (i - s0) / SAMPLE_RATE;
    const attack = smoothstep(0, 0.003, t);
    const tone =
      Math.sin(2 * Math.PI * f * t) * 0.72 * Math.exp(-t * 6.8) +
      Math.sin(2 * Math.PI * f * 4.0 * t) * 0.18 * Math.exp(-t * 18.0);
    const val = tone * attack * amp;
    left[i] += val * gL;
    right[i] += val * gR;
  }
}

function addWarmHornNote(left, right, startSec, durSec, midi, amp, pan = 0.12) {
  const s0 = Math.max(0, Math.floor(startSec * SAMPLE_RATE));
  const s1 = Math.min(TOTAL_SAMPLES, Math.floor((startSec + durSec) * SAMPLE_RATE));
  const f = midiToFreq(midi);
  const gL = Math.cos(((pan + 1) * Math.PI) / 4);
  const gR = Math.sin(((pan + 1) * Math.PI) / 4);

  for (let i = s0; i < s1; i++) {
    const t = (i - s0) / SAMPLE_RATE;
    const u = (i - s0) / Math.max(1, s1 - s0);
    const env = smoothstep(0, 0.22, u) * (1 - smoothstep(0.76, 1.0, u));
    const swell = 0.74 + 0.26 * Math.sin(u * Math.PI);
    const tone =
      Math.sin(2 * Math.PI * f * t) * 0.58 +
      Math.sin(2 * Math.PI * f * 2 * t) * 0.25 * swell +
      Math.sin(2 * Math.PI * f * 3 * t) * 0.10 * swell;
    const val = tone * env * amp;
    left[i] += val * gL;
    right[i] += val * gR;
  }
}

function generateDocumentaryScoreMp3() {
  console.log('Composing 240s BBC Science documentary orchestral score...');
  const left = new Float32Array(TOTAL_SAMPLES);
  const right = new Float32Array(TOTAL_SAMPLES);

  // Harmonic progression across all 8 sequences (F# Minor / A Major / D Lydian / E Major)
  const chordBlocks = [
    // Seq 01 (0-30s): Mysterious, expansive, intriguing — Portrait -> Brain -> Neurons
    { t: 0, d: 11.0, notes: [42, 49, 54, 57, 64], amp: 0.11, w: 0.45 },
    { t: 9.8, d: 11.0, notes: [38, 45, 54, 57, 61, 64], amp: 0.14, w: 0.66 },
    { t: 19.2, d: 12.0, notes: [45, 52, 57, 61, 64, 68], amp: 0.16, w: 0.80 },

    // Seq 02 (30-60s): Brain anatomy — majestic and exploratory
    { t: 30, d: 10.5, notes: [45, 52, 57, 61, 64], amp: 0.15, w: 0.76 },
    { t: 39.5, d: 10.5, notes: [38, 45, 50, 57, 61, 66], amp: 0.16, w: 0.82 },
    { t: 49.0, d: 12.0, notes: [40, 47, 52, 59, 64, 68], amp: 0.17, w: 0.84 },

    // Seq 03 (60-90s): Neural communication — rhythmic, intricate, energetic
    { t: 60, d: 10.5, notes: [42, 49, 54, 57, 61, 64], amp: 0.15, w: 0.82 },
    { t: 69.5, d: 10.5, notes: [38, 45, 50, 57, 61, 64], amp: 0.16, w: 0.86 },
    { t: 79.0, d: 12.0, notes: [45, 52, 57, 61, 66, 69], amp: 0.17, w: 0.88 },

    // Seq 04 (90-120s): Memory — warm, tender, reflective
    { t: 90, d: 11.0, notes: [38, 45, 54, 57, 61], amp: 0.14, w: 0.68 },
    { t: 99.8, d: 10.8, notes: [45, 52, 57, 61, 64], amp: 0.14, w: 0.72 },
    { t: 109.2, d: 11.8, notes: [42, 49, 54, 57, 64], amp: 0.15, w: 0.72 },

    // Seq 05 (120-150s): Emotion — expressive, shifting warmth and alertness
    { t: 120, d: 10.5, notes: [42, 49, 53, 57, 61], amp: 0.14, w: 0.68 },
    { t: 129.5, d: 10.5, notes: [38, 45, 50, 57, 62, 66], amp: 0.16, w: 0.80 },
    { t: 139.0, d: 12.0, notes: [40, 47, 52, 56, 61, 64], amp: 0.15, w: 0.78 },

    // Seq 06 (150-180s): Perception — immersive, intellectually stimulating
    { t: 150, d: 10.5, notes: [45, 52, 57, 61, 64, 68], amp: 0.15, w: 0.80 },
    { t: 159.5, d: 10.5, notes: [47, 54, 59, 62, 66, 69], amp: 0.16, w: 0.82 },
    { t: 169.0, d: 12.0, notes: [38, 45, 50, 57, 61, 66], amp: 0.16, w: 0.82 },

    // Seq 07 (180-210s): Consciousness — mysterious, contemplative, emotionally powerful
    { t: 180, d: 11.0, notes: [42, 49, 54, 57, 61, 64], amp: 0.14, w: 0.60 },
    { t: 190.0, d: 10.5, notes: [38, 45, 54, 57, 61, 68], amp: 0.15, w: 0.68 },
    { t: 199.5, d: 11.5, notes: [40, 47, 54, 59, 64, 68], amp: 0.16, w: 0.74 },

    // Seq 08 (210-240s): The Universe Within — inspirational, luminous, profound
    { t: 210, d: 10.5, notes: [38, 45, 50, 57, 61, 66], amp: 0.17, w: 0.82 },
    { t: 219.5, d: 10.5, notes: [40, 47, 52, 56, 61, 68], amp: 0.18, w: 0.86 },
    { t: 229.0, d: 11.0, notes: [45, 52, 57, 61, 64, 69, 73], amp: 0.18, w: 0.86 },
  ];

  for (const ch of chordBlocks) {
    addStringChord(left, right, ch.t, ch.d, ch.notes, ch.amp, 0.44, ch.w);
  }

  // Felt Piano reflective arpeggios (Opening, Memory, Consciousness, Finale)
  const pianoScaleBright = [61, 64, 66, 69, 73, 76, 78, 81];
  const pianoScaleReflect = [57, 61, 64, 66, 68, 73, 76, 78];
  const arpPattern = [0, 2, 4, 3, 5, 2, 6, 4];

  for (let step = 0; step < Math.floor(235 / 0.5); step++) {
    const t = step * 0.5;
    const isSparse = (t >= 30 && t < 60) || (t >= 120 && t < 150);
    if (isSparse && step % 2 === 1) continue;
    if (t >= 60 && t < 90 && step % 3 !== 0) continue; // Let rhythmic marimba shine in Seq 03

    const scale = t >= 180 && t < 210 ? pianoScaleReflect : pianoScaleBright;
    const midi = scale[arpPattern[step % arpPattern.length]];
    const pan = ((step % 5) - 2) * 0.16;
    const amp =
      t >= 90 && t < 120
        ? 0.095
        : t >= 180 && t < 210
          ? 0.085
          : t >= 210
            ? 0.10
            : 0.072;
    addFeltPianoNote(left, right, t, midi, amp, pan, t >= 180 ? 1.25 : 1.75);
  }

  // Rhythmic intricate marimba/neural pulse engine in Seq 03 (60-90s) & Seq 06 (150-180s)
  const pulseNotes = [64, 69, 73, 76, 73, 69, 66, 71, 76, 78, 76, 71];
  for (let step = 0; step < Math.floor(30 / 0.25); step++) {
    const t3 = 60.5 + step * 0.25;
    if (t3 < 89.5) {
      const m = pulseNotes[step % pulseNotes.length];
      const accent = step % 4 === 0 ? 1.0 : step % 2 === 0 ? 0.68 : 0.45;
      addMarimbaPulse(left, right, t3, m, 0.088 * accent, ((step % 4) - 1.5) * 0.22);
    }
    const t6 = 150.5 + step * 0.25;
    if (t6 < 179.0 && step % 2 === 0) {
      const m = pulseNotes[(step + 3) % pulseNotes.length];
      addMarimbaPulse(left, right, t6, m, 0.068, ((step % 5) - 2) * 0.18);
    }
  }

  // Noble warm French horn phrases marking major cinematic transitions
  const hornPhrases = [
    { t: 12.0, d: 5.5, m: 57, a: 0.085 },
    { t: 21.0, d: 6.0, m: 61, a: 0.095 },
    { t: 35.0, d: 5.2, m: 64, a: 0.095 },
    { t: 48.0, d: 5.5, m: 66, a: 0.10 },
    { t: 72.0, d: 5.0, m: 64, a: 0.09 },
    { t: 102.0, d: 5.4, m: 61, a: 0.085 },
    { t: 132.0, d: 5.2, m: 62, a: 0.09 },
    { t: 162.0, d: 5.2, m: 66, a: 0.09 },
    { t: 192.0, d: 6.0, m: 64, a: 0.095 },
    { t: 216.0, d: 5.8, m: 66, a: 0.105 },
    { t: 224.0, d: 7.0, m: 69, a: 0.115 },
  ];
  for (const hp of hornPhrases) {
    addWarmHornNote(left, right, hp.t, hp.d, hp.m, hp.a, 0.1);
  }

  applyDocumentaryReverb(left, right, 0.38, 0.48);

  for (let i = 0; i < TOTAL_SAMPLES; i++) {
    const t = i / SAMPLE_RATE;
    const edge = smoothstep(0, 2.0, t) * (1 - smoothstep(235.5, 240.0, t));
    left[i] *= edge;
    right[i] *= edge;
  }

  const wavPath = path.join(TMP_DIR, 'score-human-brain.wav');
  const mp3Path = path.join(OUT_DIR, 'score-human-brain.mp3');
  writeStereoWav(wavPath, left, right);
  encodeMp3(wavPath, mp3Path, 'highpass=f=30,lowpass=f=14000,loudnorm=I=-21:TP=-2.0:LRA=11', '128k');
  console.log(`  -> score-human-brain.mp3 (${probeDurationMs(mp3Path)}ms)`);
}

// =============================================================================
// 2. BIOLOGICAL AMBIENCE, HEARTBEAT & SUBTLE MICROSCOPIC SOUND DESIGN (240s)
// =============================================================================
function addHeartbeat(left, right, beatSec, amp) {
  // Authentic low-frequency physiological "lub-dub" (S1 + S2)
  const pulses = [
    { offset: 0.0, freq: 58, dur: 0.14, gain: 1.0 },
    { offset: 0.24, freq: 72, dur: 0.11, gain: 0.68 },
  ];
  for (const p of pulses) {
    const s0 = Math.max(0, Math.floor((beatSec + p.offset) * SAMPLE_RATE));
    const s1 = Math.min(TOTAL_SAMPLES, Math.floor((beatSec + p.offset + p.dur) * SAMPLE_RATE));
    let ph = 0;
    for (let i = s0; i < s1; i++) {
      const lt = (i - s0) / SAMPLE_RATE;
      const f = p.freq * (1 - 0.35 * (lt / p.dur));
      ph += (2 * Math.PI * f) / SAMPLE_RATE;
      const env = smoothstep(0, 0.015, lt) * Math.exp(-lt * 22);
      const val = Math.sin(ph) * env * amp * p.gain;
      left[i] += val;
      right[i] += val;
    }
  }
}

function addSynapticShimmer(left, right, startSec, amp, pan = 0, baseFreq = 920) {
  const dur = 0.28;
  const s0 = Math.max(0, Math.floor(startSec * SAMPLE_RATE));
  const s1 = Math.min(TOTAL_SAMPLES, Math.floor((startSec + dur) * SAMPLE_RATE));
  const gL = Math.cos(((pan + 1) * Math.PI) / 4);
  const gR = Math.sin(((pan + 1) * Math.PI) / 4);
  for (let i = s0; i < s1; i++) {
    const lt = (i - s0) / SAMPLE_RATE;
    const u = lt / dur;
    const env = smoothstep(0, 0.025, lt) * Math.exp(-lt * 12.5);
    const freq = baseFreq + u * 260;
    const val =
      (Math.sin(2 * Math.PI * freq * lt) * 0.65 + Math.sin(2 * Math.PI * freq * 1.5 * lt) * 0.35) * env * amp;
    left[i] += val * gL;
    right[i] += val * gR;
  }
}

function generateAmbienceMp3() {
  console.log('Synthesizing 240s biological ambience & microscopic soundscape...');
  const left = new Float32Array(TOTAL_SAMPLES);
  const right = new Float32Array(TOTAL_SAMPLES);
  const rand = mulberry32(8600001);

  let lpFluidL = 0;
  let lpFluidR = 0;
  let airL = 0;
  let airR = 0;

  for (let i = 0; i < TOTAL_SAMPLES; i++) {
    const t = i / SAMPLE_RATE;
    const nL = rand() * 2 - 1;
    const nR = rand() * 2 - 1;

    // Warm organic fluid/intracranial ambience
    lpFluidL = lpFluidL * 0.992 + nL * 0.008;
    lpFluidR = lpFluidR * 0.991 + nR * 0.009;

    // Soft human room / quiet breath air tone in portrait sequences
    airL = airL * 0.96 + nL * 0.04;
    airR = airR * 0.955 + nR * 0.045;

    const microPresence =
      smoothstep(18, 26, t) * (1 - smoothstep(88, 92, t)) * 0.72 +
      smoothstep(104, 114, t) * (1 - smoothstep(122, 126, t)) * 0.55 +
      smoothstep(162, 174, t) * 0.65;
    const breathWave = 0.65 + 0.35 * Math.sin(t * 1.15);

    const sL = lpFluidL * (0.65 + microPresence * 0.85) * breathWave + (airL - lpFluidL) * 0.14;
    const sR = lpFluidR * (0.65 + microPresence * 0.85) * breathWave + (airR - lpFluidR) * 0.14;

    const fade = smoothstep(0, 1.5, t) * (1 - smoothstep(236.5, 240.0, t));
    left[i] = sL * fade;
    right[i] = sR * fade;
  }

  // Contextual human heartbeat during Opening Portrait (0-13s), Emotional Response (122-146s), and Closing Portrait (224-237s)
  for (let bt = 1.2; bt < 13.0; bt += 0.94) {
    const env = 1 - smoothstep(9.0, 13.0, bt);
    addHeartbeat(left, right, bt, 0.22 * env);
  }
  for (let bt = 123.0; bt < 146.0; bt += 0.84) {
    const env = smoothstep(123.0, 126.0, bt) * (1 - smoothstep(142.0, 146.0, bt));
    addHeartbeat(left, right, bt, 0.18 * env);
  }
  for (let bt = 224.0; bt < 236.0; bt += 0.96) {
    const env = smoothstep(224.0, 227.0, bt) * (1 - smoothstep(233.5, 236.5, bt));
    addHeartbeat(left, right, bt, 0.18 * env);
  }

  // Subtle biological signal shimmer cues (Seq 01 neural reveal, Seq 03 action potentials & synapse, Seq 04 plasticity, Seq 06 perception, Seq 07 connectome)
  const signalTimes = [
    22.5, 25.0, 27.6,
    62.0, 64.5, 67.2, 69.8, 72.5, 75.8, 78.4, 81.2, 84.0, 86.8,
    106.5, 109.2, 112.0, 115.4,
    155.0, 159.2, 164.0, 169.5, 174.2,
    188.0, 192.5, 197.0, 202.0, 206.5,
  ];
  signalTimes.forEach((st, idx) => {
    const pan = ((idx % 5) - 2) * 0.28;
    const freq = 680 + (idx % 6) * 130;
    addSynapticShimmer(left, right, st, 0.048, pan, freq);
  });

  applyDocumentaryReverb(left, right, 0.30, 0.38);

  const wavPath = path.join(TMP_DIR, 'sfx-human-brain-ambience.wav');
  const mp3Path = path.join(OUT_DIR, 'sfx-human-brain-ambience.mp3');
  writeStereoWav(wavPath, left, right);
  encodeMp3(wavPath, mp3Path, 'highpass=f=32,lowpass=f=11000,loudnorm=I=-24:TP=-2.0:LRA=12', '128k');
  console.log(`  -> sfx-human-brain-ambience.mp3 (${probeDurationMs(mp3Path)}ms)`);
}

// =============================================================================
// 3. PREMIUM BBC SCIENCE DOCUMENTARY NARRATION (8 x 30s — VERBATIM BRIEF)
// =============================================================================
const DOCUMENTARY_NARRATION_SEGMENTS = [
  {
    id: 'vo-seq-01',
    sequence: 1,
    style: 'Mature, warm, intelligent BBC science documentary narrator. Wonder, clarity, and cinematic poise.',
    text: "Every thought you've ever had, every memory you carry, every emotion you've felt and every experience that makes you who you are depends on an extraordinary organ inside your skull. The human brain weighs roughly one and a half kilograms, yet its interconnected networks support an astonishing range of biological and mental functions. Welcome to the universe within.",
  },
  {
    id: 'vo-seq-02',
    sequence: 2,
    style: 'Authoritative, articulate neuroscience documentary narrator guiding the viewer through human brain anatomy with calm precision.',
    text: 'The brain is a remarkable network of specialised structures. The cerebral cortex contributes to perception, language, reasoning and voluntary action. Deeper structures help coordinate information, emotion and memory. The cerebellum contributes to movement and coordination, while the brainstem maintains essential functions that keep us alive. Yet no single structure works alone. The brain operates through interconnected systems.',
  },
  {
    id: 'vo-seq-03',
    sequence: 3,
    style: 'Engaging, fascinated science documentary narrator illuminating cellular neurobiology and synaptic communication with vivid precision.',
    text: "At the heart of the brain are specialised cells called neurons. They receive, process and transmit information through electrical signals and chemical communication. When a nerve impulse reaches a synapse, chemical messengers can carry the signal to another cell. Billions of these interactions form constantly changing networks. The brain's extraordinary abilities emerge from this intricate communication.",
  },
  {
    id: 'vo-seq-04',
    sequence: 4,
    style: 'Warm, reflective, deeply human science documentary narrator explaining memory formation and synaptic plasticity.',
    text: 'Memory allows the past to influence the present. When we experience something new, distributed brain networks process and encode information. The hippocampal formation plays an important role in forming many new memories. Through processes such as synaptic plasticity, connections between neurons can change. Over time, memory consolidation helps stabilise and reorganise what we have learned.',
  },
  {
    id: 'vo-seq-05',
    sequence: 5,
    style: 'Empathetic, lucid science documentary narrator explaining emotional brain networks and bodily interaction.',
    text: 'Human emotions are not simply feelings floating through the mind. They involve complex interactions between brain networks, bodily signals, memories and the environment. The amygdala contributes to processing emotionally significant information, while prefrontal networks help regulate behaviour and decisions. Emotion influences what we notice, what we remember and how we respond to the world.',
  },
  {
    id: 'vo-seq-06',
    sequence: 6,
    style: 'Curious, insightful science documentary narrator explaining sensory perception and biological interpretation.',
    text: 'Everything you experience begins with information from the world and your own body. Light, sound, touch, smell and taste activate specialised sensory systems. The brain processes and integrates this information, combining it with memories and expectations to construct our perception of the world. What you experience is not simply a recording. It is the result of extraordinary biological interpretation.',
  },
  {
    id: 'vo-seq-07',
    sequence: 7,
    style: 'Contemplative, profound, philosophically grounded BBC science narrator reflecting on the unsolved mystery of consciousness.',
    text: "But perhaps the greatest mystery remains. How does electrical and chemical activity inside the brain become a conscious experience? How do physical processes give rise to awareness, identity and the feeling of being alive? Neuroscience has made remarkable progress in understanding the brain's networks, but the relationship between neural activity and subjective experience remains one of science's deepest questions.",
  },
  {
    id: 'vo-seq-08',
    sequence: 8,
    style: 'Warm, moving, inspirational BBC science documentary narrator delivering the closing reflection with quiet wonder.',
    text: 'Inside this extraordinary organ are the biological foundations of everything from movement and memory to imagination and self-awareness. It allows us to learn, create, love, question and explore. Yet despite centuries of scientific discovery, some of its greatest mysteries remain unsolved. Perhaps the most extraordinary thing about the universe within is that it allows us to wonder about the universe beyond.',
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
                text: `You are a mature, warm, authoritative BBC science documentary narrator. Read ONLY the exact narration text provided, verbatim, without adding or omitting words. Style: ${segment.style}`,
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
              parts: [{ text: `Read this exact science documentary narration cleanly and warmly: "${segment.text}"` }],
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
    const tempo = Math.min(1.22, Number((rawMs / maxMs).toFixed(3)));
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

  console.log('Generating 8 BBC science documentary narration tracks via Gemini TTS...');
  const manifest = [];

  for (const seg of DOCUMENTARY_NARRATION_SEGMENTS) {
    const wavPath = path.join(TMP_DIR, `${seg.id}.wav`);
    const mp3Path = path.join(OUT_DIR, `${seg.id}.mp3`);

    if (fs.existsSync(mp3Path) && fs.statSync(mp3Path).size > 20_000) {
      const durationMs = probeDurationMs(mp3Path);
      const bytes = fs.statSync(mp3Path).size;
      manifest.push({ id: seg.id, sequence: seg.sequence, durationMs, bytes });
      console.log(`  [Cached] ${seg.id}.mp3 (${durationMs}ms, ${bytes} bytes)`);
      continue;
    }

    console.log(`  [gemini-4-live] ${seg.id}`);
    const pcmBuf = await generateVoiceWithLiveFallback(seg);
    writeMonoPcmToWav(wavPath, pcmBuf, 24000);

    const maxWindowMs = seg.sequence === 8 ? 22800 : 27200;
    fitNarrationToSequenceWindow(wavPath, mp3Path, maxWindowMs);
    const durationMs = probeDurationMs(mp3Path);
    const bytes = fs.statSync(mp3Path).size;
    manifest.push({ id: seg.id, sequence: seg.sequence, durationMs, bytes });
    console.log(`  -> ${seg.id}.mp3 (${durationMs}ms, ${bytes} bytes)`);
  }

  return manifest;
}

async function main() {
  if (!fs.existsSync(path.join(OUT_DIR, 'score-human-brain.mp3'))) {
    generateDocumentaryScoreMp3();
  }
  if (!fs.existsSync(path.join(OUT_DIR, 'sfx-human-brain-ambience.mp3'))) {
    generateAmbienceMp3();
  }
  const narrationManifest = await generateDocumentaryNarration();

  console.log('\n=== THE HUMAN BRAIN: THE UNIVERSE WITHIN — AUDIO MANIFEST ===');
  const files = fs.readdirSync(OUT_DIR).sort();
  for (const f of files) {
    const full = path.join(OUT_DIR, f);
    console.log(`  - ${f}: ${probeDurationMs(full)}ms (${fs.statSync(full).size} bytes)`);
  }

  for (const item of narrationManifest) {
    if (item.durationMs > 28200) {
      console.warn(`WARNING: ${item.id} is ${item.durationMs}ms — close to 30000ms sequence boundary!`);
    }
  }

  fs.rmSync(TMP_DIR, { recursive: true, force: true });
}

main().catch(err => {
  console.error('Failed generating HUMAN BRAIN audio:', err);
  process.exit(1);
});
