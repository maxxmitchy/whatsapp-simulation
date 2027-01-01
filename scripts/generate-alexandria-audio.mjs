import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { GoogleGenAI, Modality } from '@google/genai';

const ROOT_DIR = process.cwd();
const OUT_DIR = path.join(ROOT_DIR, 'public/assets/motion/showcases/library-alexandria');
const TMP_DIR = path.join(ROOT_DIR, '.tmp-alexandria-audio');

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
    const l = Math.round(clamp(left[i], -0.98, 0.98) * 32767);
    const r = Math.round(clamp(right[i], -0.98, 0.98) * 32767);
    buf.writeInt16LE(l, offset);
    buf.writeInt16LE(r, offset + 2);
    offset += 4;
  }
  fs.writeFileSync(filePath, buf);
}

function writeMonoPcmToWav(filePath, pcmBuffer, sampleRate = 24000) {
  const header = Buffer.alloc(44);
  header.write('RIFF', 0);
  header.writeUInt32LE(36 + pcmBuffer.length, 4);
  header.write('WAVE', 8);
  header.write('fmt ', 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(1, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(sampleRate * 2, 28);
  header.writeUInt16LE(2, 32);
  header.writeUInt16LE(16, 34);
  header.write('data', 36);
  header.writeUInt32LE(pcmBuffer.length, 40);
  fs.writeFileSync(filePath, Buffer.concat([header, pcmBuffer]));
}

function probeDurationMs(filePath) {
  const out = execFileSync(
    'ffprobe',
    ['-v', 'error', '-show_entries', 'format=duration', '-of', 'default=noprint_wrappers=1:nokey=1', filePath],
    { encoding: 'utf8' },
  ).trim();
  return Math.round(parseFloat(out) * 1000);
}

function encodeMp3(wavPath, mp3Path, filterChain = '', bitrate = '128k') {
  const args = ['-y', '-i', wavPath];
  if (filterChain) args.push('-af', filterChain);
  args.push('-codec:a', 'libmp3lame', '-b:a', bitrate, '-ar', '44100', mp3Path);
  execFileSync('ffmpeg', args, { stdio: 'ignore' });
}

// ============================================================================
// 1. ORCHESTRAL & MEDITERRANEAN DOCUMENTARY SCORE (EXACTLY 240.000s)
//    Warm chamber strings, ancient kithara/harp arpeggios, breathy ney-flute
//    melodic contours, restrained dramatic strings during upheaval, and a
//    luminous reflective finale over modern Alexandria.
// ============================================================================
function addKitharaPluck(left, right, startSec, freq, durSec, amp, pan) {
  const startIdx = Math.floor(startSec * SAMPLE_RATE);
  const len = Math.floor(durSec * SAMPLE_RATE);
  const gL = Math.cos(((pan + 1) * Math.PI) / 4);
  const gR = Math.sin(((pan + 1) * Math.PI) / 4);
  for (let i = 0; i < len; i++) {
    const idx = startIdx + i;
    if (idx < 0 || idx >= TOTAL_SAMPLES) continue;
    const t = i / SAMPLE_RATE;
    const env = Math.min(1, t / 0.008) * Math.exp(-t * (2.2 + freq * 0.0008));
    const sig =
      (Math.sin(2 * Math.PI * freq * t) * 0.62 +
        Math.sin(2 * Math.PI * freq * 2.0 * t + 0.3) * 0.25 * Math.exp(-t * 3.5) +
        Math.sin(2 * Math.PI * freq * 3.0 * t) * 0.1 * Math.exp(-t * 5.2)) *
      env *
      amp;
    left[idx] += sig * gL;
    right[idx] += sig * gR;
  }
}

function addNeyFlutePhrase(left, right, startSec, freq, durSec, amp, pan) {
  const startIdx = Math.floor(startSec * SAMPLE_RATE);
  const len = Math.floor(durSec * SAMPLE_RATE);
  const gL = Math.cos(((pan + 1) * Math.PI) / 4);
  const gR = Math.sin(((pan + 1) * Math.PI) / 4);
  const rand = mulberry32(Math.floor(startSec * 1000) + 77);
  let lp = 0;
  for (let i = 0; i < len; i++) {
    const idx = startIdx + i;
    if (idx < 0 || idx >= TOTAL_SAMPLES) continue;
    const t = i / SAMPLE_RATE;
    const u = t / Math.max(0.01, durSec);
    const env = Math.sin(Math.PI * clamp(u, 0, 1)) * smoothstep(0, 0.18, u);
    const vib = Math.sin(2 * Math.PI * 4.8 * t) * 0.006 * smoothstep(0.15, 0.5, u);
    const f = freq * (1 + vib);
    const breath = (rand() * 2 - 1) * 0.18;
    lp = lp * 0.88 + breath * 0.12;
    const tone =
      Math.sin(2 * Math.PI * f * t) * 0.72 +
      Math.sin(2 * Math.PI * f * 2 * t) * 0.16 +
      lp * 0.22;
    const sig = tone * env * amp;
    left[idx] += sig * gL;
    right[idx] += sig * gR;
  }
}

function addChamberChord(left, right, startSec, durSec, midiNotes, amp, brightness = 0.45) {
  const startIdx = Math.floor(startSec * SAMPLE_RATE);
  const len = Math.floor(durSec * SAMPLE_RATE);
  const attack = Math.min(1.8, durSec * 0.25);
  const release = Math.min(2.2, durSec * 0.3);

  for (let n = 0; n < midiNotes.length; n++) {
    const freq = midiToFreq(midiNotes[n]);
    const pan = midiNotes.length <= 1 ? 0 : -0.45 + (n / (midiNotes.length - 1)) * 0.9;
    const gL = Math.cos(((pan + 1) * Math.PI) / 4);
    const gR = Math.sin(((pan + 1) * Math.PI) / 4);
    const detune = (n % 2 === 0 ? 1 : -1) * 0.0018;
    const voiceAmp = amp / Math.sqrt(midiNotes.length);

    for (let i = 0; i < len; i++) {
      const idx = startIdx + i;
      if (idx < 0 || idx >= TOTAL_SAMPLES) continue;
      const t = i / SAMPLE_RATE;
      const env = smoothstep(0, attack, t) * (1 - smoothstep(durSec - release, durSec, t));
      const vib = 1 + 0.0022 * Math.sin(2 * Math.PI * (4.1 + n * 0.25) * t);
      const p1 = 2 * Math.PI * freq * vib * t;
      const p2 = 2 * Math.PI * freq * (1 + detune) * t;
      const sig =
        (Math.sin(p1) * 0.56 +
          Math.sin(p2) * 0.28 +
          Math.sin(p1 * 2) * (0.14 * brightness) +
          Math.sin(p1 * 3) * (0.06 * brightness)) *
        env *
        voiceAmp;
      left[idx] += sig * gL;
      right[idx] += sig * gR;
    }
  }
}

function generateDocumentaryScoreMp3() {
  console.log('Synthesizing 240.000s Hellenistic & Orchestral documentary score...');
  const left = new Float32Array(TOTAL_SAMPLES);
  const right = new Float32Array(TOTAL_SAMPLES);

  // Harmonic arc across the 8 x 30s sequences (D Dorian / D Minor -> F Major -> C Minor -> D Major luminous close)
  const chordProgression = [
    // Seq 01 (0-30s): Mysterious & intellectually majestic (D Dorian)
    { t: 0, d: 8, notes: [38, 50, 57, 62, 65], amp: 0.24, br: 0.42 },
    { t: 7.5, d: 8.5, notes: [36, 48, 55, 60, 64], amp: 0.26, br: 0.5 },
    { t: 15.5, d: 8, notes: [41, 53, 57, 62, 69], amp: 0.28, br: 0.56 },
    { t: 23, d: 8, notes: [38, 50, 57, 64, 69], amp: 0.26, br: 0.52 },
    // Seq 02 (30-60s): Grand & ambitious Ptolemaic foundation
    { t: 30, d: 8, notes: [38, 50, 57, 62, 66], amp: 0.28, br: 0.58 },
    { t: 37.5, d: 8, notes: [43, 55, 59, 62, 67], amp: 0.29, br: 0.62 },
    { t: 45, d: 8, notes: [45, 57, 61, 64, 69], amp: 0.3, br: 0.64 },
    { t: 52.5, d: 8.5, notes: [38, 50, 57, 62, 69], amp: 0.27, br: 0.55 },
    // Seq 03 (60-90s): Elegant, curious & illuminating (5 scholar discoveries)
    { t: 60, d: 6.5, notes: [41, 53, 60, 64, 69], amp: 0.25, br: 0.62 },
    { t: 66, d: 6.5, notes: [43, 55, 62, 66, 71], amp: 0.27, br: 0.66 },
    { t: 72, d: 6.5, notes: [45, 57, 64, 67, 72], amp: 0.28, br: 0.68 },
    { t: 78, d: 6.5, notes: [41, 53, 60, 65, 69], amp: 0.27, br: 0.64 },
    { t: 84, d: 6.5, notes: [38, 50, 57, 62, 69], amp: 0.25, br: 0.55 },
    // Seq 04 (90-120s): Maritime exchange & rhythmic scribe pulse
    { t: 90, d: 8, notes: [36, 48, 55, 62, 67], amp: 0.25, br: 0.55 },
    { t: 97.5, d: 8, notes: [41, 53, 60, 64, 69], amp: 0.26, br: 0.6 },
    { t: 105, d: 8, notes: [43, 55, 59, 64, 67], amp: 0.26, br: 0.58 },
    { t: 112.5, d: 8.5, notes: [38, 50, 57, 60, 67], amp: 0.25, br: 0.52 },
    // Seq 05 (120-150s): Energetic, inspiring scientific inquiry
    { t: 120, d: 8, notes: [38, 50, 57, 62, 66], amp: 0.27, br: 0.65 },
    { t: 127.5, d: 8, notes: [43, 55, 62, 66, 71], amp: 0.28, br: 0.68 },
    { t: 135, d: 8, notes: [45, 57, 64, 69, 73], amp: 0.29, br: 0.7 },
    { t: 142.5, d: 8.5, notes: [38, 50, 57, 64, 69], amp: 0.27, br: 0.6 },
    // Seq 06 (150-180s): Restrained tension — 48/47 BCE harbour fire
    { t: 150, d: 8, notes: [36, 48, 55, 58, 63], amp: 0.28, br: 0.34 },
    { t: 157.5, d: 8, notes: [34, 46, 53, 58, 62], amp: 0.29, br: 0.32 },
    { t: 165, d: 8, notes: [32, 44, 51, 56, 63], amp: 0.29, br: 0.3 },
    { t: 172.5, d: 8.5, notes: [31, 43, 50, 55, 62], amp: 0.27, br: 0.28 },
    // Seq 07 (180-210s): Elegiac solemnity — 391 CE Serapeum & historical uncertainty
    { t: 180, d: 8, notes: [33, 45, 52, 57, 60], amp: 0.27, br: 0.3 },
    { t: 187.5, d: 8, notes: [34, 46, 53, 57, 62], amp: 0.26, br: 0.32 },
    { t: 195, d: 8, notes: [36, 48, 55, 60, 63], amp: 0.25, br: 0.34 },
    { t: 202.5, d: 8.5, notes: [38, 50, 57, 60, 65], amp: 0.24, br: 0.36 },
    // Seq 08 (210-240s): Reflective, luminous & timeless (Bibliotheca Alexandrina)
    { t: 210, d: 8, notes: [38, 50, 57, 62, 65], amp: 0.25, br: 0.5 },
    { t: 217.5, d: 8, notes: [41, 53, 60, 64, 69], amp: 0.27, br: 0.58 },
    { t: 225, d: 8, notes: [43, 55, 59, 64, 69], amp: 0.28, br: 0.62 },
    { t: 232.5, d: 7.5, notes: [38, 50, 57, 62, 66, 74], amp: 0.26, br: 0.68 },
  ];

  for (const c of chordProgression) {
    addChamberChord(left, right, c.t, c.d, c.notes, c.amp, c.br);
  }

  // Kithara / classical harp arpeggios during intellectual & luminous sections
  const dorianScale = [62, 64, 65, 67, 69, 71, 74, 76];
  const minorScale = [60, 62, 63, 67, 68, 72];
  for (let beat = 0; beat < 480; beat++) {
    const t = beat * 0.5;
    if (t >= 237.5) break;
    const isTense = t >= 150 && t < 208;
    if (isTense && beat % 2 === 1) continue;
    const scale = isTense ? minorScale : dorianScale;
    const note = scale[(beat * 3 + Math.floor(t / 15)) % scale.length];
    const amp = isTense ? 0.045 : t >= 60 && t < 150 ? 0.095 : 0.072;
    const pan = Math.sin(beat * 0.7) * 0.55;
    addKitharaPluck(left, right, t, midiToFreq(note), isTense ? 1.8 : 1.5, amp, pan);
  }

  // Contemplative Mediterranean ney-flute melodic motifs at key emotional landmarks
  const fluteMotifs = [
    { t: 2.5, m: 74, d: 3.6, a: 0.11 },
    { t: 6.4, m: 76, d: 2.4, a: 0.1 },
    { t: 9.0, m: 72, d: 3.8, a: 0.11 },
    { t: 33.0, m: 74, d: 3.2, a: 0.1 },
    { t: 36.5, m: 78, d: 3.6, a: 0.1 },
    { t: 63.0, m: 76, d: 2.8, a: 0.09 },
    { t: 66.2, m: 79, d: 3.2, a: 0.095 },
    { t: 94.0, m: 74, d: 3.4, a: 0.09 },
    { t: 124.0, m: 78, d: 3.0, a: 0.095 },
    { t: 127.4, m: 81, d: 3.4, a: 0.095 },
    { t: 184.0, m: 72, d: 4.2, a: 0.09 },
    { t: 188.6, m: 70, d: 4.0, a: 0.085 },
    { t: 214.0, m: 74, d: 3.8, a: 0.11 },
    { t: 218.2, m: 76, d: 3.4, a: 0.11 },
    { t: 222.0, m: 78, d: 4.8, a: 0.12 },
    { t: 227.5, m: 81, d: 5.5, a: 0.115 },
  ];
  for (const f of fluteMotifs) {
    addNeyFlutePhrase(left, right, f.t, midiToFreq(f.m), f.d, f.a, -0.22);
  }

  // Gentle fade-in and fade-out
  for (let i = 0; i < TOTAL_SAMPLES; i++) {
    const t = i / SAMPLE_RATE;
    const env = smoothstep(0, 1.5, t) * (1 - smoothstep(236.2, 239.8, t));
    left[i] = Math.tanh(left[i] * env * 1.12) * 0.86;
    right[i] = Math.tanh(right[i] * env * 1.12) * 0.86;
  }

  const wavPath = path.join(TMP_DIR, 'score-alexandria.wav');
  const mp3Path = path.join(OUT_DIR, 'score-alexandria.mp3');
  writeStereoWav(wavPath, left, right);
  encodeMp3(wavPath, mp3Path, 'highpass=f=32,lowpass=f=15000,loudnorm=I=-19:TP=-2.0:LRA=10', '128k');
  console.log(`  -> ${mp3Path} (${probeDurationMs(mp3Path)}ms, ${fs.statSync(mp3Path).size} bytes)`);
}

// ============================================================================
// 2. HISTORICAL SOUNDSCAPE (EXACTLY 240.000s)
//    Mediterranean harbour surf & wooden rigging, limestone courtyard ambience,
//    papyrus rustle & reed pen scratching, controlled harbour fire crackle
//    (Seq 06), tense dusk wind at the Serapeum (Seq 07), and calm coastal air
//    at the modern Bibliotheca Alexandrina (Seq 08).
// ============================================================================
function generateSoundscapeMp3() {
  console.log('Synthesizing 240.000s Mediterranean & Alexandria historical soundscape...');
  const left = new Float32Array(TOTAL_SAMPLES);
  const right = new Float32Array(TOTAL_SAMPLES);
  const rand = mulberry32(3312026);

  let surfL = 0;
  let surfR = 0;
  let windL = 0;
  let windR = 0;
  let fireLp = 0;

  for (let i = 0; i < TOTAL_SAMPLES; i++) {
    const t = i / SAMPLE_RATE;
    const n1 = rand() * 2 - 1;
    const n2 = rand() * 2 - 1;

    // Mediterranean coastal surf (Seq 01: 0-18s, Seq 04: 90-104s, Seq 06: 150-180s, Seq 08: 222-240s)
    surfL = surfL * 0.992 + n1 * 0.008;
    surfR = surfR * 0.992 + n2 * 0.008;
    const waveCycle = 0.55 + 0.45 * Math.sin(2 * Math.PI * 0.14 * t + Math.sin(t * 0.07));
    const harbourAmt =
      smoothstep(0, 2, t) * (1 - smoothstep(14, 20, t)) * 0.9 +
      smoothstep(89, 92, t) * (1 - smoothstep(103, 108, t)) * 0.72 +
      smoothstep(149, 152, t) * (1 - smoothstep(177, 181, t)) * 0.55 +
      smoothstep(221, 226, t) * (1 - smoothstep(237.5, 240, t)) * 0.65;

    // Limestone hall & courtyard subtle air (throughout indoor scholarly sequences)
    windL = windL * 0.985 + n1 * 0.015;
    windR = windR * 0.985 + n2 * 0.015;
    const indoorAmt =
      smoothstep(15, 21, t) * (1 - smoothstep(148, 152, t)) * 0.35 +
      smoothstep(208, 212, t) * (1 - smoothstep(225, 230, t)) * 0.3;

    // Controlled harbour fire crackle & low roar (Seq 06: 151-179s) + distant smoke wind (Seq 07: 181-202s)
    const fireEnv =
      smoothstep(151, 156, t) * (1 - smoothstep(176, 180, t)) * 0.85 +
      smoothstep(181, 185, t) * (1 - smoothstep(199, 204, t)) * 0.34;
    fireLp = fireLp * 0.96 + n1 * 0.04;
    const crackle = fireEnv > 0.05 && rand() > 0.9987 ? (rand() * 2 - 1) * 0.52 * fireEnv : 0;

    let sL = surfL * waveCycle * harbourAmt * 1.45 + windL * indoorAmt * 0.55 + fireLp * fireEnv * 1.15 + crackle;
    let sR = surfR * waveCycle * harbourAmt * 1.45 + windR * indoorAmt * 0.55 + fireLp * fireEnv * 1.05 - crackle * 0.7;

    // Papyrus scroll rustle & reed pen writing texture (Seq 01: 20-29s, Seq 03: 72-80s, Seq 04: 105-119s, Seq 08: 210-221s)
    const paperEnv =
      smoothstep(19, 22, t) * (1 - smoothstep(28, 30, t)) +
      smoothstep(71, 73, t) * (1 - smoothstep(79, 81, t)) * 0.8 +
      smoothstep(104, 107, t) * (1 - smoothstep(118, 120, t)) * 1.0 +
      smoothstep(210, 212, t) * (1 - smoothstep(219, 222, t)) * 0.85;
    if (paperEnv > 0.05) {
      const stroke = Math.max(0, Math.sin(2 * Math.PI * 1.7 * t)) * Math.max(0, Math.sin(2 * Math.PI * 0.35 * t));
      const scrape = (n1 - windL) * stroke * paperEnv * 0.055;
      sL += scrape * 1.1;
      sR += scrape * 0.85;
    }

    const masterEnv = smoothstep(0, 1.2, t) * (1 - smoothstep(237.5, 240, t));
    left[i] = clamp(sL * masterEnv * 0.78, -0.95, 0.95);
    right[i] = clamp(sR * masterEnv * 0.78, -0.95, 0.95);
  }

  // Subtle bronze astronomical/clepsydra chime cues in Seq 03 & Seq 05
  const subtleCues = [62.2, 68.5, 74.8, 80.5, 86.0, 123.5, 131.0, 138.5, 145.0, 211.5];
  for (const cueSec of subtleCues) {
    addKitharaPluck(left, right, cueSec, 587.33, 1.2, 0.06, 0.18);
  }

  const wavPath = path.join(TMP_DIR, 'sfx-alexandria.wav');
  const mp3Path = path.join(OUT_DIR, 'sfx-alexandria-soundscape.mp3');
  writeStereoWav(wavPath, left, right);
  encodeMp3(wavPath, mp3Path, 'highpass=f=45,lowpass=f=12500,loudnorm=I=-24:TP=-2.5:LRA=11', '128k');
  console.log(`  -> ${mp3Path} (${probeDurationMs(mp3Path)}ms, ${fs.statSync(mp3Path).size} bytes)`);
}

// ============================================================================
// 3. VERBATIM HISTORICAL DOCUMENTARY NARRATION (8 × 30s SEQUENCES)
// ============================================================================
const DOCUMENTARY_NARRATION_SEGMENTS = [
  {
    id: 'vo-seq-01',
    sequence: 1,
    tone: 'Majestic, intellectually curious, warm BBC historical documentary opening.',
    ttsText:
      "On the Mediterranean coast of Egypt stood Alexandria, a city built to connect worlds. Founded by Alexander the Great, it became one of antiquity's great centres of commerce, power and scholarship. Within its royal quarter, an extraordinary intellectual project took shape: the Library of Alexandria and the scholarly community associated with the Mouseion. Their ambition was to collect, study and organise knowledge on an extraordinary scale.",
  },
  {
    id: 'vo-seq-02',
    sequence: 2,
    tone: 'Authoritative, measured historical storytelling; pronounce Ptolemy (TOL-eh-mee) and Mouseion (moo-SAY-on) clearly.',
    ttsText:
      "After Alexander's death, Egypt came under the rule of the Ptolemaic dynasty. Its early rulers transformed Alexandria into a major political and cultural centre. They supported the Mouseion, a scholarly community within the royal environment, and an associated Library that became famous for collecting and studying written works. Scholarship was not separate from power. It was also a source of prestige and political influence.",
  },
  {
    id: 'vo-seq-03',
    sequence: 3,
    tone: 'Intellectually exhilarated and articulate; pronounce Euclid, Eratosthenes (eh-rah-TOS-the-nees), Callimachus (kah-LIM-ah-kus), Aristarchus (ar-ih-STAR-kus), and Herophilus (heh-ROF-ih-lus) with crisp classical clarity.',
    ttsText:
      "Alexandria became associated with extraordinary intellectual achievements. Euclid helped organise geometry into a systematic mathematical discipline. Eratosthenes developed a remarkably accurate estimate of Earth's circumference. Callimachus contributed to the organisation of literary scholarship, while Aristarchus proposed an extraordinary Sun-centred model of the cosmos. In medicine, Herophilus advanced anatomical investigation. These were different minds, working across generations, within a much wider intellectual tradition.",
  },
  {
    id: 'vo-seq-04',
    sequence: 4,
    tone: 'Warm, vivid, grounded narrative pace capturing trade networks and scribal craft.',
    ttsText:
      "Alexandria's intellectual life depended on networks extending far beyond Egypt. Ships, merchants, travellers and scholars connected the city with the Mediterranean world. Written works could be acquired, copied, studied and compared. Scribes preserved texts through painstaking manual labour, while scholars examined language, meaning and evidence. The Library became an important symbol of an ancient ambition: to gather and organise the written knowledge of many peoples.",
  },
  {
    id: 'vo-seq-05',
    sequence: 5,
    tone: 'Respectful, clear, illuminating scientific-history narration.',
    ttsText:
      "Alexandria's intellectual legacy extended far beyond literature. Scholars developed mathematical methods, investigated the heavens, measured the Earth and advanced medical knowledge. Their instruments were very different from ours, and many of their theories were eventually revised. But their commitment to observation, reasoning and systematic investigation helped shape the long history of scientific thought.",
  },
  {
    id: 'vo-seq-06',
    sequence: 6,
    tone: 'Restrained, analytical, historically nuanced documentary tone during upheaval.',
    ttsText:
      "The Library's history was not one uninterrupted story. During Julius Caesar's Alexandrian conflict in 48 or 47 BCE, fire spread through parts of the harbour area. Ancient writers associated the event with the loss of books, but historians still debate how much of the main Library was destroyed. Alexandria's scholarly life continued through changing political circumstances, institutions and generations.",
  },
  {
    id: 'vo-seq-07',
    sequence: 7,
    tone: 'Serious, scholarly, incisive; pronounce Serapeum (seh-rah-PAY-um) clearly.',
    ttsText:
      "Centuries later, Alexandria faced another major rupture. In 391 CE, the Serapeum, an important religious and cultural complex that had housed a library collection, was destroyed during religious conflict. The wider history of Alexandria's collections remains difficult to reconstruct. A famous story blaming the city's Arab conquerors for burning the Library centuries later is widely rejected by modern historians as a much later legend.",
  },
  {
    id: 'vo-seq-08',
    sequence: 8,
    tone: 'Reflective, resonant, deeply moving closing documentary reflection.',
    ttsText:
      "We may never know exactly how many works the ancient Library contained, or precisely how its collections disappeared. But its intellectual legacy remains powerful. It reminds us that knowledge depends not only on discovery, but also on preservation, access and the institutions that connect generations. The Library of Alexandria is remembered not simply for what may have been lost, but for humanity's enduring desire to understand the world.",
  },
];

async function generateVoiceWithLiveApi(seg) {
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
        reject(new Error(`Timed out generating Live audio for ${seg.id}`));
      }
    }, 90000);

    liveAi.live
      .connect({
        model: 'gemini-4-live',
        config: {
          responseModalities: [Modality.AUDIO],
          speechConfig: {
            voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Charon' } },
          },
          systemInstruction: {
            parts: [
              {
                text: `You are a prestigious BBC historical documentary narrator. Read the user's exact text verbatim with zero added words, calm authority, and immaculate classical pronunciation (Alexandria, Ptolemy, Mouseion, Eratosthenes, Callimachus, Aristarchus, Herophilus, Serapeum, Hypatia). Style: ${seg.tone}`,
              },
            ],
          },
        },
        callbacks: {
          onopen: () => {},
          onmessage: msg => {
            const parts = msg?.serverContent?.modelTurn?.parts ?? [];
            for (const p of parts) {
              if (p?.inlineData?.data) {
                chunks.push(Buffer.from(p.inlineData.data, 'base64'));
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
          onclose: () => {
            if (!settled) {
              settled = true;
              clearTimeout(timeout);
              if (chunks.length > 0) resolve(Buffer.concat(chunks));
              else reject(new Error(`Live closed without audio for ${seg.id}`));
            }
          },
        },
      })
      .then(session => {
        session.sendClientContent({
          turns: [{ role: 'user', parts: [{ text: seg.ttsText }] }],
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

function fitNarrationToSequenceWindow(rawWavPath, outMp3Path, maxWindowMs) {
  const trimmedWav = rawWavPath.replace(/\.wav$/, '-trimmed.wav');
  execFileSync(
    'ffmpeg',
    [
      '-y',
      '-i',
      rawWavPath,
      '-af',
      'silenceremove=start_periods=1:start_silence=0.08:start_threshold=-46dB,areverse,silenceremove=start_periods=1:start_silence=0.14:start_threshold=-46dB,areverse',
      trimmedWav,
    ],
    { stdio: 'ignore' },
  );

  const rawMs = probeDurationMs(trimmedWav);
  const filters = ['highpass=f=85', 'acompressor=threshold=-18dB:ratio=2.4:attack=12:release=140', 'loudnorm=I=-16:TP=-1.5:LRA=9'];
  if (rawMs > maxWindowMs) {
    const tempo = clamp(rawMs / maxWindowMs, 1.0, 1.38);
    filters.unshift(`atempo=${tempo.toFixed(4)}`);
  }
  encodeMp3(trimmedWav, outMp3Path, filters.join(','), '192k');
}

async function generateDocumentaryNarration() {
  if (!process.env.GEMINI_API_KEY) {
    throw new Error('GEMINI_API_KEY is missing from environment / .env');
  }

  console.log('Generating 8 historical documentary narration tracks for LIBRARY OF ALEXANDRIA via Gemini Live Audio...');
  const manifest = [];

  for (const seg of DOCUMENTARY_NARRATION_SEGMENTS) {
    const wavPath = path.join(TMP_DIR, `${seg.id}.wav`);
    const mp3Path = path.join(OUT_DIR, `${seg.id}.mp3`);
    const maxWindowMs = seg.sequence === 8 ? 24500 : 27200;

    if (fs.existsSync(mp3Path) && fs.statSync(mp3Path).size > 20_000) {
      const durationMs = probeDurationMs(mp3Path);
      if (durationMs <= maxWindowMs + 450) {
        const bytes = fs.statSync(mp3Path).size;
        manifest.push({ id: seg.id, sequence: seg.sequence, durationMs, bytes });
        console.log(`  [Cached] ${seg.id}.mp3 (${durationMs}ms, ${bytes} bytes)`);
        continue;
      }
      console.log(`  [Regenerating over-length track] ${seg.id}.mp3 (${durationMs}ms > ${maxWindowMs + 450}ms)`);
    }

    console.log(`  [gemini-4-live] ${seg.id}...`);
    const pcmBuf = await generateVoiceWithLiveApi(seg);
    writeMonoPcmToWav(wavPath, pcmBuf, 24000);

    fitNarrationToSequenceWindow(wavPath, mp3Path, maxWindowMs);
    const durationMs = probeDurationMs(mp3Path);
    const bytes = fs.statSync(mp3Path).size;
    manifest.push({ id: seg.id, sequence: seg.sequence, durationMs, bytes });
    console.log(`  -> ${seg.id}.mp3 (${durationMs}ms, ${bytes} bytes)`);
  }

  return manifest;
}

async function main() {
  if (!fs.existsSync(path.join(OUT_DIR, 'score-alexandria.mp3'))) {
    generateDocumentaryScoreMp3();
  }
  if (!fs.existsSync(path.join(OUT_DIR, 'sfx-alexandria-soundscape.mp3'))) {
    generateSoundscapeMp3();
  }
  await generateDocumentaryNarration();

  console.log('\n=== LIBRARY OF ALEXANDRIA — AUDIO MANIFEST ===');
  const files = fs.readdirSync(OUT_DIR).sort();
  for (const f of files) {
    const full = path.join(OUT_DIR, f);
    console.log(`  - ${f}: ${probeDurationMs(full)}ms (${fs.statSync(full).size} bytes)`);
  }

  fs.rmSync(TMP_DIR, { recursive: true, force: true });
}

main().catch(err => {
  console.error('Failed generating LIBRARY OF ALEXANDRIA audio:', err);
  process.exit(1);
});
