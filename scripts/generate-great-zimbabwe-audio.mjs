import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { GoogleGenAI, Modality } from '@google/genai';

const ROOT_DIR = process.cwd();
const OUT_DIR = path.join(ROOT_DIR, 'public/assets/motion/showcases/great-zimbabwe');
const TMP_DIR = path.join(ROOT_DIR, '.tmp-great-zimbabwe-audio');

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

function applyDocumentaryReverb(left, right, wet = 0.34, decay = 0.44) {
  const n = left.length;
  const tapsL = [
    { d: Math.round(0.037 * SAMPLE_RATE), g: 0.38 },
    { d: Math.round(0.068 * SAMPLE_RATE), g: 0.30 },
    { d: Math.round(0.112 * SAMPLE_RATE), g: 0.22 },
    { d: Math.round(0.176 * SAMPLE_RATE), g: 0.14 },
  ];
  const tapsR = [
    { d: Math.round(0.041 * SAMPLE_RATE), g: 0.38 },
    { d: Math.round(0.074 * SAMPLE_RATE), g: 0.29 },
    { d: Math.round(0.120 * SAMPLE_RATE), g: 0.21 },
    { d: Math.round(0.188 * SAMPLE_RATE), g: 0.14 },
  ];
  const revL = new Float32Array(n);
  const revR = new Float32Array(n);
  const comb1 = Math.round(0.087 * SAMPLE_RATE);
  const comb2 = Math.round(0.129 * SAMPLE_RATE);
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
    left[i] = left[i] * (1 - wet * 0.44) + revL[i] * wet;
    right[i] = right[i] * (1 - wet * 0.44) + revR[i] * wet;
  }
}

// =============================================================================
// 1. ZIMBABWEAN MBIRA & ORCHESTRAL HISTORICAL DOCUMENTARY SCORE (240s)
//    Resonant Shona mbira dzavadzimu tines, noble orchestral strings & horns,
//    warm hosho gourd shaker & ngoma drums evolving across all 8 sequences.
// =============================================================================
function addStringChord(left, right, startSec, durSec, midis, amp, panSpread = 0.36, warmth = 0.68) {
  const s0 = Math.max(0, Math.floor(startSec * SAMPLE_RATE));
  const s1 = Math.min(TOTAL_SAMPLES, Math.floor((startSec + durSec) * SAMPLE_RATE));
  const len = s1 - s0;
  if (len <= 0) return;

  for (let mIdx = 0; mIdx < midis.length; mIdx++) {
    const f = midiToFreq(midis[mIdx]);
    const pan = midis.length === 1 ? 0 : ((mIdx / (midis.length - 1)) * 2 - 1) * panSpread;
    const gL = Math.cos(((pan + 1) * Math.PI) / 4);
    const gR = Math.sin(((pan + 1) * Math.PI) / 4);
    const detune = (mIdx % 2 === 0 ? 1 : -1) * 0.0017;
    const vibRate = 4.4 + (mIdx % 3) * 0.35;
    let ph1 = mIdx * 0.8;
    let ph2 = mIdx * 1.7;

    for (let i = 0; i < len; i++) {
      const t = i / SAMPLE_RATE;
      const u = i / len;
      const env = smoothstep(0, 0.22, u) * (1 - smoothstep(0.75, 1.0, u));
      const vib = 1 + Math.sin(2 * Math.PI * vibRate * t) * 0.0021 * smoothstep(0.14, 0.36, u);
      ph1 += (2 * Math.PI * f * vib) / SAMPLE_RATE;
      ph2 += (2 * Math.PI * f * (1 + detune) * vib) / SAMPLE_RATE;
      const voice =
        Math.sin(ph1) * 0.50 +
        Math.sin(ph2 * 2) * (0.24 * warmth) +
        Math.sin(ph1 * 3) * (0.11 * warmth) +
        Math.sin(ph2 * 0.5) * 0.16;
      const sample = voice * env * amp;
      left[s0 + i] += sample * gL;
      right[s0 + i] += sample * gR;
    }
  }
}

// Characteristic Shona mbira dzavadzimu metal-tine + gourd resonator pluck
function addMbiraNote(left, right, startSec, midi, amp, pan = 0, buzz = 0.08) {
  const durSec = 2.1;
  const s0 = Math.max(0, Math.floor(startSec * SAMPLE_RATE));
  const s1 = Math.min(TOTAL_SAMPLES, Math.floor((startSec + durSec) * SAMPLE_RATE));
  const f = midiToFreq(midi);
  const gL = Math.cos(((pan + 1) * Math.PI) / 4);
  const gR = Math.sin(((pan + 1) * Math.PI) / 4);
  const rand = mulberry32(Math.round(startSec * 1000) + midi * 31);

  for (let i = s0; i < s1; i++) {
    const t = (i - s0) / SAMPLE_RATE;
    const attack = smoothstep(0, 0.005, t);
    const fundamental = Math.sin(2 * Math.PI * f * t) * 0.56 * Math.exp(-t * 2.4);
    const tine2 = Math.sin(2 * Math.PI * f * 2.004 * t) * 0.24 * Math.exp(-t * 4.2);
    // Slight inharmonic metal-tine ring gives authentic mbira shimmer
    const tineMetallic = Math.sin(2 * Math.PI * f * 2.92 * t) * 0.13 * Math.exp(-t * 8.5);
    const buzzShimmer = (rand() * 2 - 1) * buzz * Math.exp(-t * 14.0) * (0.5 + 0.5 * Math.sin(2 * Math.PI * 52 * t));
    const val = (fundamental + tine2 + tineMetallic + buzzShimmer) * attack * amp;
    left[i] += val * gL;
    right[i] += val * gR;
  }
}

function addNobleHornNote(left, right, startSec, durSec, midi, amp, pan = 0.1) {
  const s0 = Math.max(0, Math.floor(startSec * SAMPLE_RATE));
  const s1 = Math.min(TOTAL_SAMPLES, Math.floor((startSec + durSec) * SAMPLE_RATE));
  const f = midiToFreq(midi);
  const gL = Math.cos(((pan + 1) * Math.PI) / 4);
  const gR = Math.sin(((pan + 1) * Math.PI) / 4);
  for (let i = s0; i < s1; i++) {
    const t = (i - s0) / SAMPLE_RATE;
    const u = (i - s0) / Math.max(1, s1 - s0);
    const env = smoothstep(0, 0.18, u) * (1 - smoothstep(0.76, 1.0, u));
    const swell = 0.72 + 0.28 * Math.sin(u * Math.PI);
    const tone =
      Math.sin(2 * Math.PI * f * t) * 0.56 +
      Math.sin(2 * Math.PI * f * 2 * t) * 0.27 * swell +
      Math.sin(2 * Math.PI * f * 3 * t) * 0.12 * swell +
      Math.sin(2 * Math.PI * f * 4 * t) * 0.05 * swell;
    const val = tone * env * amp;
    left[i] += val * gL;
    right[i] += val * gR;
  }
}

function addNgomaDrum(left, right, startSec, baseFreq, amp, pan = 0) {
  const durSec = 0.44;
  const s0 = Math.max(0, Math.floor(startSec * SAMPLE_RATE));
  const s1 = Math.min(TOTAL_SAMPLES, Math.floor((startSec + durSec) * SAMPLE_RATE));
  const gL = Math.cos(((pan + 1) * Math.PI) / 4);
  const gR = Math.sin(((pan + 1) * Math.PI) / 4);
  let ph = 0;
  for (let i = s0; i < s1; i++) {
    const t = (i - s0) / SAMPLE_RATE;
    const pitch = baseFreq * (1 + 0.46 * Math.exp(-t * 25));
    ph += (2 * Math.PI * pitch) / SAMPLE_RATE;
    const env = smoothstep(0, 0.004, t) * Math.exp(-t * 8.6);
    const val = (Math.sin(ph) * 0.8 + Math.sin(ph * 1.92) * 0.2) * env * amp;
    left[i] += val * gL;
    right[i] += val * gR;
  }
}

function addHoshoShake(left, right, startSec, amp, pan = 0.25) {
  const durSec = 0.11;
  const s0 = Math.max(0, Math.floor(startSec * SAMPLE_RATE));
  const s1 = Math.min(TOTAL_SAMPLES, Math.floor((startSec + durSec) * SAMPLE_RATE));
  const gL = Math.cos(((pan + 1) * Math.PI) / 4);
  const gR = Math.sin(((pan + 1) * Math.PI) / 4);
  const rand = mulberry32(Math.round(startSec * 2000));
  let prev = 0;
  for (let i = s0; i < s1; i++) {
    const t = (i - s0) / SAMPLE_RATE;
    const u = t / durSec;
    const n = rand() * 2 - 1;
    const hp = n - prev * 0.82;
    prev = n;
    const env = Math.sin(u * Math.PI) * Math.exp(-u * 1.4);
    const val = hp * env * amp;
    left[i] += val * gL;
    right[i] += val * gR;
  }
}

function generateDocumentaryScoreMp3() {
  console.log('Composing 240s Great Zimbabwe mbira & orchestral documentary score...');
  const left = new Float32Array(TOTAL_SAMPLES);
  const right = new Float32Array(TOTAL_SAMPLES);

  // 8-sequence harmonic progression in warm Southern African D Major / B Minor / G Lydian / D Dorian
  const chordBlocks = [
    // Seq 01 (0-30s): Mysterious monumental ruins -> soaring medieval awakening
    { t: 0, d: 10.5, notes: [38, 45, 50, 57], amp: 0.11, w: 0.44 },
    { t: 9.5, d: 10.5, notes: [38, 45, 54, 57, 62], amp: 0.14, w: 0.68 },
    { t: 19.0, d: 12.0, notes: [43, 50, 55, 59, 62, 66], amp: 0.17, w: 0.86 },

    // Seq 02 (30-60s): Rise of the city — majestic, expansive, uplifting
    { t: 30, d: 10.5, notes: [38, 45, 54, 57, 62], amp: 0.15, w: 0.78 },
    { t: 39.5, d: 10.5, notes: [40, 47, 52, 59, 64], amp: 0.15, w: 0.80 },
    { t: 49.0, d: 12.0, notes: [45, 52, 57, 61, 64, 69], amp: 0.17, w: 0.86 },

    // Seq 03 (60-90s): Architecture That Defied Time — monumental, structured grandeur
    { t: 60, d: 10.5, notes: [38, 50, 54, 57, 62, 66], amp: 0.18, w: 0.90 },
    { t: 69.5, d: 10.5, notes: [35, 47, 54, 59, 62, 66], amp: 0.17, w: 0.86 },
    { t: 79.0, d: 12.0, notes: [43, 50, 55, 59, 64, 67], amp: 0.18, w: 0.90 },

    // Seq 04 (90-120s): Daily life — warm, lively, grounded human rhythm
    { t: 90, d: 10.5, notes: [43, 50, 55, 59, 62], amp: 0.15, w: 0.80 },
    { t: 99.5, d: 10.5, notes: [38, 45, 54, 57, 64], amp: 0.16, w: 0.82 },
    { t: 109.0, d: 12.0, notes: [45, 52, 57, 61, 66], amp: 0.16, w: 0.82 },

    // Seq 05 (120-150s): Gold, Trade & Indian Ocean — energetic, sophisticated
    { t: 120, d: 10.5, notes: [38, 45, 50, 57, 62, 64], amp: 0.16, w: 0.84 },
    { t: 129.5, d: 10.5, notes: [41, 48, 53, 57, 64, 69], amp: 0.17, w: 0.86 },
    { t: 139.0, d: 12.0, notes: [43, 50, 55, 59, 64, 67], amp: 0.17, w: 0.88 },

    // Seq 06 (150-180s): Power, Culture & Zimbabwe Birds — grand, reverent, reflective
    { t: 150, d: 11.0, notes: [35, 47, 54, 57, 62], amp: 0.14, w: 0.66 },
    { t: 160.0, d: 10.5, notes: [43, 50, 54, 59, 66], amp: 0.15, w: 0.72 },
    { t: 169.5, d: 11.5, notes: [38, 45, 50, 54, 57, 64], amp: 0.15, w: 0.74 },

    // Seq 07 (180-210s): Transformation — subtle, emotional, contemplative
    { t: 180, d: 10.5, notes: [38, 45, 50, 53, 57], amp: 0.13, w: 0.56 },
    { t: 189.5, d: 10.5, notes: [34, 46, 53, 57, 62], amp: 0.13, w: 0.58 },
    { t: 199.0, d: 12.0, notes: [36, 48, 55, 58, 62], amp: 0.13, w: 0.56 },

    // Seq 08 (210-240s): Legacy Written in Stone — powerful, dignified, inspirational
    { t: 210, d: 10.5, notes: [35, 47, 54, 57, 62], amp: 0.16, w: 0.78 },
    { t: 219.5, d: 10.5, notes: [43, 50, 55, 59, 66], amp: 0.18, w: 0.88 },
    { t: 229.0, d: 11.0, notes: [38, 45, 50, 54, 57, 62, 66, 69], amp: 0.18, w: 0.86 },
  ];

  for (const ch of chordBlocks) {
    addStringChord(left, right, ch.t, ch.d, ch.notes, ch.amp, 0.44, ch.w);
  }

  // Interlocking Shona Mbira Dzavadzimu cycles (kushaura + kutsinhira in D nyamaropa hexatonic/heptatonic)
  const mbiraBright = [62, 64, 66, 69, 71, 74, 76, 78];
  const mbiraModal = [62, 64, 65, 69, 71, 74, 76, 77];
  const mbiraReflect = [57, 59, 62, 64, 66, 69, 71, 74];
  const kushaura = [0, 3, 5, 2, 4, 7, 3, 5, 1, 4, 6, 3];
  const kutsinhira = [2, 5, 1, 4, 6, 2, 5, 7, 3, 6, 4, 1];

  const stepSec = 0.375; // 12/8 Shona cyclical feel (80 dotted-quarter BPM)
  const totalSteps = Math.floor(236.0 / stepSec);
  for (let step = 0; step < totalSteps; step++) {
    const t = step * stepSec;
    // Sparse contemplative opening & decline; rich interlocking flow during thriving city, architecture & trade
    if (t < 8.5 && step % 3 !== 0) continue;
    if (t >= 180 && t < 209 && step % 2 === 1) continue;

    const scale =
      t >= 180 && t < 210 ? mbiraModal : t >= 150 && t < 180 ? mbiraReflect : mbiraBright;
    const isActiveCity = (t >= 14 && t < 150) || (t >= 214 && t < 235);
    const amp =
      t >= 90 && t < 150 ? 0.115 : t >= 60 && t < 90 ? 0.105 : t >= 150 && t < 180 ? 0.095 : 0.09;

    const m1 = scale[kushaura[step % kushaura.length]];
    const pan1 = ((step % 5) - 2) * 0.14;
    addMbiraNote(left, right, t, m1, amp, pan1, isActiveCity ? 0.065 : 0.04);

    // Interlocking kutsinhira reply line (octave lower warm thumb bass + syncopated upper tine)
    if (isActiveCity && step % 2 === 0) {
      const m2 = scale[kutsinhira[step % kutsinhira.length]] - 12;
      addMbiraNote(left, right, t + stepSec * 0.5, m2, amp * 0.72, -pan1 * 0.8, 0.045);
    }
  }

  // Noble documentary brass/horn phrases accentuating monumental reveals & the Zimbabwe Birds
  const hornPhrases = [
    { t: 15.5, d: 4.5, m: 57, a: 0.095 },
    { t: 20.5, d: 5.5, m: 62, a: 0.11 },
    { t: 44.0, d: 4.8, m: 64, a: 0.095 },
    { t: 62.0, d: 5.0, m: 62, a: 0.11 },
    { t: 74.0, d: 5.2, m: 66, a: 0.115 },
    { t: 128.0, d: 4.6, m: 64, a: 0.10 },
    { t: 156.0, d: 5.4, m: 62, a: 0.105 },
    { t: 165.0, d: 5.8, m: 66, a: 0.115 },
    { t: 192.0, d: 5.2, m: 62, a: 0.085 },
    { t: 218.0, d: 5.0, m: 66, a: 0.115 },
    { t: 224.0, d: 6.5, m: 69, a: 0.125 },
  ];
  for (const hp of hornPhrases) {
    addNobleHornNote(left, right, hp.t, hp.d, hp.m, hp.a, 0.12);
  }

  // Grounded Ngoma drums & Hosho gourd rattle during City Awakening, Architecture, Daily Life & Trade
  for (let t = 16.5; t < 149.5; t += 1.5) {
    const isMarketOrTrade = t >= 90 && t < 149;
    const isArch = t >= 60 && t < 90;
    const drumAmp = isMarketOrTrade ? 0.13 : isArch ? 0.12 : 0.095;
    addNgomaDrum(left, right, t, 82, drumAmp, -0.18);
    addNgomaDrum(left, right, t + 0.75, 112, drumAmp * 0.68, 0.2);
    if (isMarketOrTrade || isArch) {
      addNgomaDrum(left, right, t + 1.125, 138, drumAmp * 0.5, -0.08);
    }
    if (isMarketOrTrade) {
      addHoshoShake(left, right, t + 0.0, 0.055, 0.28);
      addHoshoShake(left, right, t + 0.375, 0.036, 0.24);
      addHoshoShake(left, right, t + 0.75, 0.052, 0.28);
      addHoshoShake(left, right, t + 1.125, 0.038, 0.24);
    }
  }
  // Dignified ceremonial pulse in Seq 06 & Finale
  for (let t = 152; t < 178; t += 3.0) {
    addNgomaDrum(left, right, t, 74, 0.10, 0);
  }
  for (let t = 216; t < 234; t += 3.0) {
    addNgomaDrum(left, right, t, 78, 0.11, -0.1);
  }

  applyDocumentaryReverb(left, right, 0.34, 0.44);

  for (let i = 0; i < TOTAL_SAMPLES; i++) {
    const t = i / SAMPLE_RATE;
    const edge = smoothstep(0, 1.8, t) * (1 - smoothstep(235.5, 240.0, t));
    left[i] *= edge;
    right[i] *= edge;
  }

  const wavPath = path.join(TMP_DIR, 'score-great-zimbabwe.wav');
  const mp3Path = path.join(OUT_DIR, 'score-great-zimbabwe.mp3');
  writeStereoWav(wavPath, left, right);
  encodeMp3(wavPath, mp3Path, 'highpass=f=32,lowpass=f=13500,loudnorm=I=-21:TP=-2.0:LRA=11', '128k');
  console.log(`  -> score-great-zimbabwe.mp3 (${probeDurationMs(mp3Path)}ms)`);
}

// =============================================================================
// 2. ZIMBABWEAN HIGHVELD, STONEWORK, MARKET & INDIAN OCEAN SOUNDSCAPE (240s)
// =============================================================================
function generateAmbienceMp3() {
  console.log('Synthesizing 240s Great Zimbabwe environmental soundscape...');
  const left = new Float32Array(TOTAL_SAMPLES);
  const right = new Float32Array(TOTAL_SAMPLES);
  const rand = mulberry32(127501);

  let lpWindL = 0;
  let lpWindR = 0;
  let surfLpL = 0;
  let surfLpR = 0;
  let murmurLpL = 0;
  let murmurLpR = 0;

  for (let i = 0; i < TOTAL_SAMPLES; i++) {
    const t = i / SAMPLE_RATE;
    const nL = rand() * 2 - 1;
    const nR = rand() * 2 - 1;

    // Warm Zimbabwean plateau breeze across granite kopjes & grass
    const windEnv =
      (1 - smoothstep(14, 22, t)) * 0.72 +
      smoothstep(22, 32, t) * 0.35 +
      smoothstep(150, 160, t) * 0.45 +
      smoothstep(180, 238, t) * 0.42;
    const gust = 0.65 + 0.35 * Math.sin(t * 0.32) * Math.cos(t * 0.17);
    lpWindL = lpWindL * 0.986 + nL * 0.014;
    lpWindR = lpWindR * 0.985 + nR * 0.015;

    // Warm community / hearth / bustling market ambience (Seq 01 transition -> Seq 04 -> Seq 05 start)
    const cityEnv =
      smoothstep(15, 23, t) * (1 - smoothstep(58, 63, t)) * 0.35 +
      smoothstep(89, 95, t) * (1 - smoothstep(126, 134, t)) * 0.72;
    const murmurMod = 0.62 + 0.38 * Math.sin(t * 2.1) * Math.sin(t * 0.73 + 0.8);
    murmurLpL = murmurLpL * 0.93 + nL * 0.07;
    murmurLpR = murmurLpR * 0.92 + nR * 0.08;

    // Indian Ocean coastal waves & sailing wind during Seq 05 map/coast (133-150s)
    const oceanEnv = smoothstep(132, 138, t) * (1 - smoothstep(147, 151, t));
    const waveCycle = 0.45 + 0.55 * Math.pow(0.5 + 0.5 * Math.sin(t * 0.85), 2);
    surfLpL = surfLpL * 0.91 + nL * 0.09;
    surfLpR = surfLpR * 0.90 + nR * 0.10;

    let sL = lpWindL * windEnv * gust * 1.05;
    let sR = lpWindR * windEnv * gust * 1.05;
    sL += (murmurLpL - lpWindL) * cityEnv * murmurMod * 0.52;
    sR += (murmurLpR - lpWindR) * cityEnv * murmurMod * 0.52;
    sL += (surfLpL - lpWindL * 0.5) * oceanEnv * waveCycle * 0.72;
    sR += (surfLpR - lpWindR * 0.5) * oceanEnv * waveCycle * 0.72;

    const fade = smoothstep(0, 1.5, t) * (1 - smoothstep(236.5, 240.0, t));
    left[i] = sL * fade;
    right[i] = sR * fade;
  }

  // Granite dry-stone hammerstone taps & block placement in Seq 02 late & Seq 03 (51-85s)
  const stoneTaps = [
    52.4, 54.1, 56.3, 61.8, 63.2, 64.9, 66.5, 68.1, 70.4, 72.0, 74.6, 76.2, 78.5, 81.2, 83.8,
  ];
  for (let k = 0; k < stoneTaps.length; k++) {
    const startSec = stoneTaps[k];
    const dur = 0.16;
    const s0 = Math.floor(startSec * SAMPLE_RATE);
    const s1 = Math.min(TOTAL_SAMPLES, Math.floor((startSec + dur) * SAMPLE_RATE));
    const f1 = 920 + (k % 5) * 140;
    const f2 = 1780 + (k % 4) * 210;
    const pan = ((k % 3) - 1) * 0.38;
    const gL = Math.cos(((pan + 1) * Math.PI) / 4);
    const gR = Math.sin(((pan + 1) * Math.PI) / 4);
    for (let i = s0; i < s1; i++) {
      const lt = (i - s0) / SAMPLE_RATE;
      const env = smoothstep(0, 0.002, lt) * Math.exp(-lt * 34);
      const click = (Math.sin(2 * Math.PI * f1 * lt) * 0.55 + Math.sin(2 * Math.PI * f2 * lt) * 0.35 + (rand() * 2 - 1) * 0.35) * env * 0.095;
      left[i] += click * gL;
      right[i] += click * gR;
    }
  }

  // Metalworking anvil chimes in Seq 04 & Seq 05 goldsmith (96-129s)
  const forgeTaps = [97.4, 98.9, 100.6, 104.2, 121.5, 123.0, 124.8, 126.9];
  for (let k = 0; k < forgeTaps.length; k++) {
    const startSec = forgeTaps[k];
    const dur = 0.34;
    const s0 = Math.floor(startSec * SAMPLE_RATE);
    const s1 = Math.min(TOTAL_SAMPLES, Math.floor((startSec + dur) * SAMPLE_RATE));
    const baseF = 1180 + (k % 3) * 180;
    const pan = k % 2 === 0 ? -0.32 : 0.32;
    const gL = Math.cos(((pan + 1) * Math.PI) / 4);
    const gR = Math.sin(((pan + 1) * Math.PI) / 4);
    for (let i = s0; i < s1; i++) {
      const lt = (i - s0) / SAMPLE_RATE;
      const env = smoothstep(0, 0.002, lt) * Math.exp(-lt * 15);
      const ring = (Math.sin(2 * Math.PI * baseF * lt) * 0.6 + Math.sin(2 * Math.PI * baseF * 2.41 * lt) * 0.32) * env * 0.068;
      left[i] += ring * gL;
      right[i] += ring * gR;
    }
  }

  // Southern African Highveld birdcalls (Seq 01, 02, 06, 08)
  const birdTimes = [3.2, 8.6, 23.4, 34.5, 42.1, 155.4, 168.0, 213.5, 222.8, 231.0];
  for (let b = 0; b < birdTimes.length; b++) {
    const startSec = birdTimes[b];
    const dur = 0.44;
    const s0 = Math.floor(startSec * SAMPLE_RATE);
    const s1 = Math.min(TOTAL_SAMPLES, Math.floor((startSec + dur) * SAMPLE_RATE));
    const baseF = 1520 + (b % 4) * 320;
    const pan = ((b % 3) - 1) * 0.44;
    const gL = Math.cos(((pan + 1) * Math.PI) / 4);
    const gR = Math.sin(((pan + 1) * Math.PI) / 4);
    for (let i = s0; i < s1; i++) {
      const lt = (i - s0) / SAMPLE_RATE;
      const u = lt / dur;
      const chirp = baseF + Math.sin(u * Math.PI * 2.4) * 380 - u * 240;
      const env = Math.sin(u * Math.PI) * Math.pow(Math.sin(u * Math.PI * 3), 2);
      const val = Math.sin(2 * Math.PI * chirp * lt) * env * 0.05;
      left[i] += val * gL;
      right[i] += val * gR;
    }
  }

  applyDocumentaryReverb(left, right, 0.26, 0.34);

  const wavPath = path.join(TMP_DIR, 'sfx-great-zimbabwe-ambience.wav');
  const mp3Path = path.join(OUT_DIR, 'sfx-great-zimbabwe-ambience.mp3');
  writeStereoWav(wavPath, left, right);
  encodeMp3(wavPath, mp3Path, 'highpass=f=40,lowpass=f=10500,loudnorm=I=-24:TP=-2.0:LRA=12', '128k');
  console.log(`  -> sfx-great-zimbabwe-ambience.mp3 (${probeDurationMs(mp3Path)}ms)`);
}

// =============================================================================
// 3. PREMIUM BBC / NATIONAL GEOGRAPHIC HISTORICAL NARRATION (8 x 30s, 461 WORDS)
// =============================================================================
const DOCUMENTARY_NARRATION_SEGMENTS = [
  {
    id: 'vo-seq-01',
    sequence: 1,
    style: 'Mature, warm, authoritative BBC historical documentary narrator. Measured awe and cinematic gravity.',
    text: 'Across the landscapes of southeastern Africa stands a remarkable monument to a civilisation that flourished centuries ago. Its enormous stone walls were built without mortar, its economy reached distant trading networks, and its society developed one of the most extraordinary architectural achievements in African history. This was Great Zimbabwe.',
  },
  {
    id: 'vo-seq-02',
    sequence: 2,
    style: 'Clear, historically grounded BBC documentary narrator tracing generations of human ingenuity with calm poise.',
    text: 'Great Zimbabwe did not emerge overnight. Over generations, communities developed a settlement that gradually became a major centre of power. Its inhabitants cultivated crops, raised livestock, worked with local resources and developed increasingly sophisticated forms of construction. By the medieval period, Great Zimbabwe had become an important centre within the wider region.',
  },
  {
    id: 'vo-seq-03',
    sequence: 3,
    style: 'Authoritative architectural documentary narrator conveying awe at precision dry-stone engineering and organisation.',
    text: "Great Zimbabwe's greatest achievement may be written in stone. Its builders constructed monumental walls from carefully selected and arranged granite blocks, without using mortar. The Great Enclosure and Hill Complex demonstrate remarkable knowledge of construction, spatial organisation and craftsmanship. These structures were not accidental arrangements of rock. They were deliberate expressions of a highly organised society.",
  },
  {
    id: 'vo-seq-04',
    sequence: 4,
    style: 'Warm, vivid, human-centred historical documentary narrator bringing an active medieval African city to life.',
    text: 'Behind these walls was a complex society. People cultivated the land, raised cattle, produced pottery, worked metals and developed specialised crafts. Families and communities occupied the wider settlement, while political authority and social organisation helped sustain this important centre. Great Zimbabwe was not simply a monument. It was a place where people lived, worked, traded and built their future.',
  },
  {
    id: 'vo-seq-05',
    sequence: 5,
    style: 'Engaging, incisive documentary narrator illustrating interconnected African and Indian Ocean commerce with energy and clarity.',
    text: 'Great Zimbabwe was connected to a much wider commercial world. Gold and ivory moved through regional trading networks towards the Indian Ocean coast, where merchants participated in international exchange. Archaeological discoveries, including imported ceramics and other foreign objects, reveal connections with the Swahili trading world and distant markets. Great Zimbabwe was not isolated. It was part of a connected African and Indian Ocean economy.',
  },
  {
    id: 'vo-seq-06',
    sequence: 6,
    style: 'Dignified, reverent, thoughtful cultural historian narrator introducing the soapstone Zimbabwe Birds with poise.',
    text: "Great Zimbabwe was also a centre of political and cultural significance. Its monumental architecture reflected authority, organisation and the power of its ruling institutions. Among its most remarkable artistic achievements were the Zimbabwe Birds, carved from soapstone and associated with the site. Their precise meanings remain debated, but they have become enduring symbols of Zimbabwe's cultural heritage.",
  },
  {
    id: 'vo-seq-07',
    sequence: 7,
    style: 'Reflective, measured, scholarly documentary narrator explaining historical transformation with nuance and balance.',
    text: "By the later medieval period, Great Zimbabwe's prominence began to change. Scholars have examined several possible explanations, including shifts in political power, changing trade networks, environmental pressures and the movement of economic activity towards other centres. The precise combination of causes remains debated. What is clear is that Great Zimbabwe did not simply disappear. Its political importance changed as societies and power networks across the region evolved.",
  },
  {
    id: 'vo-seq-08',
    sequence: 8,
    style: 'Deeply resonant, noble, inspirational documentary narrator delivering the closing tribute with lasting dignity.',
    text: 'Today, the stone walls of Great Zimbabwe continue to tell a remarkable story. They reveal the architectural skill, political organisation, commercial connections and cultural achievements of a medieval African civilisation. Its legacy belongs to Zimbabwe and to the wider history of humanity. Great Zimbabwe is more than an archaeological site. It is a lasting testament to what African societies built, achieved and left behind.',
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
                text: `You are a mature, warm, authoritative BBC historical documentary narrator. Read ONLY the exact narration text provided, verbatim, without adding or omitting words. Style: ${segment.style}`,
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
              parts: [{ text: `Read this exact historical documentary narration cleanly and warmly: "${segment.text}"` }],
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

  console.log('Generating 8 BBC historical documentary narration tracks via Gemini TTS...');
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

    let generated = false;
    for (const model of ['gemini-3.8-flash-tts', 'gemini-3.8-flash-lite-tts']) {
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

    const maxWindowMs = seg.sequence === 8 ? 21500 : 27200;
    fitNarrationToSequenceWindow(wavPath, mp3Path, maxWindowMs);
    const durationMs = probeDurationMs(mp3Path);
    const bytes = fs.statSync(mp3Path).size;
    manifest.push({ id: seg.id, sequence: seg.sequence, durationMs, bytes });
    console.log(`  -> ${seg.id}.mp3 (${durationMs}ms, ${bytes} bytes)`);
  }

  return manifest;
}

async function main() {
  if (!fs.existsSync(path.join(OUT_DIR, 'score-great-zimbabwe.mp3'))) {
    generateDocumentaryScoreMp3();
  }
  if (!fs.existsSync(path.join(OUT_DIR, 'sfx-great-zimbabwe-ambience.mp3'))) {
    generateAmbienceMp3();
  }
  const narrationManifest = await generateDocumentaryNarration();

  console.log('\n=== THE RISE AND FALL OF GREAT ZIMBABWE — AUDIO MANIFEST ===');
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
  console.error('Failed generating GREAT ZIMBABWE audio:', err);
  process.exit(1);
});
