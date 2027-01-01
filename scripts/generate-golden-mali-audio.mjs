import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { GoogleGenAI, Modality } from '@google/genai';

const ROOT_DIR = process.cwd();
const OUT_DIR = path.join(ROOT_DIR, 'public/assets/motion/showcases/golden-mali');
const TMP_DIR = path.join(ROOT_DIR, '.tmp-golden-mali-audio');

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
  args.push('-c:a', 'libmp3lame', '-b:a', bitrate, '-ar', '44100', mp3Path);
  execFileSync('ffmpeg', args, { stdio: 'ignore' });
}

// ============================================================================
// 1. MANDÉ KORA, BALAFON & ORCHESTRAL DOCUMENTARY SCORE (240.000 s)
// ============================================================================

function addKoraNote(left, right, startSec, midi, amp, pan, durSec = 2.4) {
  // Authentic 21-string West African Kora bridge-harp pluck: crystalline fundamental + warm calabash resonator + subtle sympathetic harmonics
  const freq = midiToFreq(midi);
  const startIdx = Math.floor(startSec * SAMPLE_RATE);
  const len = Math.min(Math.floor(durSec * SAMPLE_RATE), TOTAL_SAMPLES - startIdx);
  if (startIdx < 0 || len <= 0) return;

  const panL = Math.cos(((pan + 1) * Math.PI) / 4);
  const panR = Math.sin(((pan + 1) * Math.PI) / 4);
  const w1 = (2 * Math.PI * freq) / SAMPLE_RATE;
  const w2 = w1 * 2.001;
  const w3 = w1 * 3.004;
  const w4 = w1 * 4.009;
  const gourdW = (2 * Math.PI * 196) / SAMPLE_RATE;

  for (let i = 0; i < len; i++) {
    const t = i / SAMPLE_RATE;
    const atk = Math.min(1, t / 0.005);
    const dec1 = Math.exp(-t * 2.15);
    const dec2 = Math.exp(-t * 4.6);
    const dec3 = Math.exp(-t * 8.5);
    const body = Math.exp(-t * 14.0) * Math.sin(gourdW * i) * 0.14;
    const s =
      atk *
      (Math.sin(w1 * i) * dec1 * 0.68 +
        Math.sin(w2 * i + 0.25) * dec2 * 0.24 +
        Math.sin(w3 * i + 0.7) * dec3 * 0.1 +
        Math.sin(w4 * i) * Math.exp(-t * 14) * 0.05 +
        body) *
      amp;
    const idx = startIdx + i;
    left[idx] += s * panL;
    right[idx] += s * panR;
  }
}

function addBalafonNote(left, right, startSec, midi, amp, pan) {
  // Mandé Balafon rosewood bar over calabash gourd resonator (warm woody fundamental + soft buzzing mirliton overtone)
  const freq = midiToFreq(midi);
  const startIdx = Math.floor(startSec * SAMPLE_RATE);
  const len = Math.min(Math.floor(1.35 * SAMPLE_RATE), TOTAL_SAMPLES - startIdx);
  if (startIdx < 0 || len <= 0) return;

  const panL = Math.cos(((pan + 1) * Math.PI) / 4);
  const panR = Math.sin(((pan + 1) * Math.PI) / 4);
  const w1 = (2 * Math.PI * freq) / SAMPLE_RATE;
  const wBar = (2 * Math.PI * freq * 3.92) / SAMPLE_RATE;

  for (let i = 0; i < len; i++) {
    const t = i / SAMPLE_RATE;
    const atk = Math.min(1, t / 0.004);
    const env = Math.exp(-t * 3.8);
    const mallet = Math.exp(-t * 28.0) * Math.sin(wBar * i) * 0.22;
    const s = atk * (Math.sin(w1 * i) * env * 0.78 + Math.sin(w1 * 2 * i) * Math.exp(-t * 9.0) * 0.14 + mallet) * amp;
    const idx = startIdx + i;
    left[idx] += s * panL;
    right[idx] += s * panR;
  }
}

function addCalabashPulse(left, right, startSec, amp, pitchHz = 94, pan = 0) {
  // Restrained West African calabash / dundun warm bass pulse (never stereotypical harsh drumming)
  const startIdx = Math.floor(startSec * SAMPLE_RATE);
  const len = Math.min(Math.floor(0.42 * SAMPLE_RATE), TOTAL_SAMPLES - startIdx);
  if (startIdx < 0 || len <= 0) return;

  const panL = Math.cos(((pan + 1) * Math.PI) / 4);
  const panR = Math.sin(((pan + 1) * Math.PI) / 4);
  let phase = 0;
  for (let i = 0; i < len; i++) {
    const t = i / SAMPLE_RATE;
    const freq = pitchHz * (1 + 0.32 * Math.exp(-t * 22));
    phase += (2 * Math.PI * freq) / SAMPLE_RATE;
    const env = Math.min(1, t / 0.005) * Math.exp(-t * 8.5);
    const s = Math.sin(phase) * env * amp;
    const idx = startIdx + i;
    left[idx] += s * panL;
    right[idx] += s * panR;
  }
}

function addStringSwell(left, right, startSec, durSec, midis, amp, brightness = 0.28) {
  const startIdx = Math.floor(startSec * SAMPLE_RATE);
  const len = Math.min(Math.floor(durSec * SAMPLE_RATE), TOTAL_SAMPLES - startIdx);
  if (startIdx < 0 || len <= 0) return;

  const voices = midis.map((m, vi) => ({
    f1: midiToFreq(m) * (1 - 0.0014 + vi * 0.0005),
    f2: midiToFreq(m) * (1 + 0.0016 - vi * 0.0004),
    pan: midis.length === 1 ? 0 : -0.58 + (vi / (midis.length - 1)) * 1.16,
    ph1: vi * 1.1,
    ph2: vi * 2.3,
  }));

  for (let i = 0; i < len; i++) {
    const t = i / SAMPLE_RATE;
    const norm = t / durSec;
    const env = Math.sin(Math.min(1, norm / 0.22) * (Math.PI / 2)) * Math.sin(Math.min(1, (1 - norm) / 0.26) * (Math.PI / 2));
    const vib = 1 + Math.sin(2 * Math.PI * 4.7 * t) * 0.0022;
    let lSum = 0;
    let rSum = 0;
    for (const v of voices) {
      v.ph1 += (2 * Math.PI * v.f1 * vib) / SAMPLE_RATE;
      v.ph2 += (2 * Math.PI * v.f2 * vib) / SAMPLE_RATE;
      const tone =
        (Math.sin(v.ph1) + Math.sin(v.ph2)) * 0.5 +
        brightness * (Math.sin(v.ph1 * 2) * 0.36 + Math.sin(v.ph2 * 3) * 0.14);
      const panL = Math.cos(((v.pan + 1) * Math.PI) / 4);
      const panR = Math.sin(((v.pan + 1) * Math.PI) / 4);
      lSum += tone * panL;
      rSum += tone * panR;
    }
    const g = (env * amp) / Math.sqrt(voices.length);
    const idx = startIdx + i;
    left[idx] += lSum * g;
    right[idx] += rSum * g;
  }
}

function addHornMelody(left, right, startSec, durSec, midi, amp, pan = 0.08) {
  const startIdx = Math.floor(startSec * SAMPLE_RATE);
  const len = Math.min(Math.floor(durSec * SAMPLE_RATE), TOTAL_SAMPLES - startIdx);
  if (startIdx < 0 || len <= 0) return;

  const freq = midiToFreq(midi);
  const panL = Math.cos(((pan + 1) * Math.PI) / 4);
  const panR = Math.sin(((pan + 1) * Math.PI) / 4);
  let phase = 0;
  for (let i = 0; i < len; i++) {
    const t = i / SAMPLE_RATE;
    const norm = t / durSec;
    const env = smoothstep(0, 0.18, norm) * smoothstep(1, 0.72, norm);
    phase += (2 * Math.PI * freq * (1 + Math.sin(2 * Math.PI * 4.4 * t) * 0.0018)) / SAMPLE_RATE;
    const s =
      (Math.sin(phase) * 0.62 +
        Math.sin(phase * 2) * 0.28 +
        Math.sin(phase * 3) * 0.11 +
        Math.sin(phase * 4) * 0.04) *
      env *
      amp;
    const idx = startIdx + i;
    left[idx] += s * panL;
    right[idx] += s * panR;
  }
}

function applyGentleHallReverb(left, right) {
  const delays = [1481, 2113, 3079, 4397];
  const gains = [0.22, 0.17, 0.13, 0.09];
  const outL = new Float32Array(left.length);
  const outR = new Float32Array(right.length);
  for (let i = 0; i < left.length; i++) {
    let rl = left[i];
    let rr = right[i];
    for (let d = 0; d < delays.length; d++) {
      const idx = i - delays[d];
      if (idx >= 0) {
        rl += right[idx] * gains[d];
        rr += left[idx] * gains[d];
      }
    }
    outL[i] = rl * 0.86;
    outR[i] = rr * 0.86;
  }
  return [outL, outR];
}

function generateDocumentaryScoreMp3() {
  console.log('Composing 240s Mandé kora, balafon & orchestral documentary score...');
  const left = new Float32Array(TOTAL_SAMPLES);
  const right = new Float32Array(TOTAL_SAMPLES);

  // Key of D Major / B Minor / D Mixolydian (classic Mandé kora tuning: D, E, F#, G, A, B, C#, D)
  // 8 bespoke 30-second documentary movements matching the emotional progression of the brief
  const movements = [
    // Seq 01 (0-30s): Opening — Majestic, mysterious & expansive
    { start: 0, chords: [[50, 57, 62, 66], [47, 54, 59, 62], [43, 50, 55, 59], [45, 52, 57, 61]], amp: 0.2, kora: 0.22, balafon: 0.08, pulse: 0.08, horn: [62, 66, 69, 66] },
    // Seq 02 (30-60s): Rise of Mali — Powerful, ambitious & inspirational
    { start: 30, chords: [[50, 57, 62, 69], [45, 52, 57, 64], [47, 54, 59, 66], [43, 50, 55, 62]], amp: 0.22, kora: 0.24, balafon: 0.14, pulse: 0.15, horn: [62, 64, 66, 69] },
    // Seq 03 (60-90s): Kingdom of Gold & Trade — Rhythmic, energetic & vibrant
    { start: 60, chords: [[50, 57, 62, 66], [43, 50, 55, 62], [45, 52, 57, 64], [50, 57, 62, 69]], amp: 0.21, kora: 0.26, balafon: 0.2, pulse: 0.2, horn: [69, 66, 64, 62] },
    // Seq 04 (90-120s): Mansa Musa — Grand, monumental & dignified
    { start: 90, chords: [[38, 50, 57, 62, 66], [43, 55, 59, 62, 67], [45, 57, 61, 64, 69], [38, 50, 57, 62, 69]], amp: 0.25, kora: 0.21, balafon: 0.12, pulse: 0.14, horn: [62, 69, 71, 74] },
    // Seq 05 (120-150s): Timbuktu Scholarship — Reflective & intellectually rich
    { start: 120, chords: [[47, 54, 59, 66], [43, 50, 55, 62], [50, 57, 62, 66], [45, 52, 57, 64]], amp: 0.18, kora: 0.27, balafon: 0.06, pulse: 0.0, horn: [66, 64, 62, 59] },
    // Seq 06 (150-180s): Civilisation in Motion — Warm, vibrant & community-driven
    { start: 150, chords: [[43, 50, 55, 62], [50, 57, 62, 66], [45, 52, 57, 64], [47, 54, 59, 66]], amp: 0.2, kora: 0.25, balafon: 0.18, pulse: 0.16, horn: [64, 66, 69, 66] },
    // Seq 07 (180-210s): Transformation — Subtle, emotional & contemplative
    { start: 180, chords: [[47, 54, 59, 62], [43, 50, 54, 59], [45, 52, 57, 60], [47, 54, 57, 62]], amp: 0.19, kora: 0.2, balafon: 0.04, pulse: 0.05, horn: [62, 60, 59, 57] },
    // Seq 08 (210-240s): Legacy of the Golden Empire — Inspirational, soaring & resonant
    { start: 210, chords: [[43, 50, 55, 62, 66], [45, 52, 57, 64, 69], [47, 54, 59, 66, 71], [38, 50, 57, 62, 66, 74]], amp: 0.26, kora: 0.26, balafon: 0.14, pulse: 0.11, horn: [66, 69, 71, 74] },
  ];

  const koraPattern = [0, 2, 1, 3, 2, 3, 1, 0, 2, 3, 1, 2];

  for (const m of movements) {
    const segDur = 7.5;
    m.chords.forEach((chord, ci) => {
      const t0 = m.start + ci * segDur;
      addStringSwell(left, right, t0, segDur + 0.6, chord, m.amp, m.start === 90 || m.start === 210 ? 0.34 : 0.24);

      // Kora cyclical ostinato (West African kumbengo phrasing)
      if (m.kora > 0) {
        const step = 0.625;
        const count = Math.floor(segDur / step);
        for (let k = 0; k < count; k++) {
          const noteIdx = koraPattern[k % koraPattern.length] % chord.length;
          const octaveLift = k % 3 === 1 ? 12 : 0;
          const midi = chord[noteIdx] + octaveLift;
          const pan = -0.35 + ((k % 5) / 4) * 0.7;
          addKoraNote(left, right, t0 + k * step, midi, m.kora * (k % 4 === 0 ? 1.0 : 0.72), pan, 2.3);
        }
      }

      // Balafon syncopated wooden motifs
      if (m.balafon > 0) {
        const hits = [0.0, 1.25, 2.5, 3.125, 4.375, 5.625, 6.25];
        hits.forEach((offset, hi) => {
          const midi = chord[(hi + ci) % chord.length] + 12;
          addBalafonNote(left, right, t0 + offset, midi, m.balafon * (hi % 2 === 0 ? 1.0 : 0.78), hi % 2 === 0 ? -0.42 : 0.42);
        });
      }

      // Restrained warm calabash bass heartbeat
      if (m.pulse > 0) {
        for (let b = 0; b < 6; b++) {
          const bt = t0 + b * 1.25;
          addCalabashPulse(left, right, bt, m.pulse * (b % 2 === 0 ? 1.0 : 0.62), b % 2 === 0 ? 86 : 108, (b % 2) * 0.2 - 0.1);
        }
      }

      // Noble orchestral horn cantabile motif
      const hornMidi = m.horn[ci % m.horn.length];
      addHornMelody(left, right, t0 + 0.9, 4.8, hornMidi, m.start === 90 || m.start === 210 ? 0.15 : 0.1, ci % 2 === 0 ? -0.15 : 0.15);
    });
  }

  // Final radiant D-major kora cascade and gentle fade-out into 240.0s
  const finalArp = [50, 57, 62, 66, 69, 74, 78, 81];
  finalArp.forEach((midi, i) => {
    addKoraNote(left, right, 232.0 + i * 0.45, midi, 0.24, -0.4 + i * 0.11, 5.5);
  });

  const [revL, revR] = applyGentleHallReverb(left, right);

  // Smooth fade-in and fade-out + soft limiting
  for (let i = 0; i < TOTAL_SAMPLES; i++) {
    const t = i / SAMPLE_RATE;
    const fadeIn = smoothstep(0, 1.8, t);
    const fadeOut = smoothstep(240.0, 235.2, t);
    const g = fadeIn * fadeOut;
    revL[i] = Math.tanh(revL[i] * g * 1.15) * 0.76;
    revR[i] = Math.tanh(revR[i] * g * 1.15) * 0.76;
  }

  const wavPath = path.join(TMP_DIR, 'score-golden-mali.wav');
  const mp3Path = path.join(OUT_DIR, 'score-golden-mali.mp3');
  writeStereoWav(wavPath, revL, revR);
  encodeMp3(wavPath, mp3Path, 'highpass=f=32,lowpass=f=13500', '128k');
  console.log(`  -> score-golden-mali.mp3 (${probeDurationMs(mp3Path)}ms)`);
}

// ============================================================================
// 2. SAHEL, NIGER RIVER, MARKET, SAHARA & TIMBUKTU AMBIENCE (240.000 s)
// ============================================================================

function generateAmbienceMp3() {
  console.log('Synthesizing 240s Sahel, Niger River, marketplace & Sahara environmental soundscape...');
  const left = new Float32Array(TOTAL_SAMPLES);
  const right = new Float32Array(TOTAL_SAMPLES);
  const rng = mulberry32(13241325);

  let windL = 0;
  let windR = 0;
  let waterL = 0;
  let waterR = 0;
  let murmurL = 0;
  let murmurR = 0;

  for (let i = 0; i < TOTAL_SAMPLES; i++) {
    const t = i / SAMPLE_RATE;
    const n1 = rng() * 2 - 1;
    const n2 = rng() * 2 - 1;

    // Warm Harmattan desert/Sahel breeze
    windL += (n1 - windL) * 0.012;
    windR += (n2 - windR) * 0.012;

    // Niger River gentle flow (strongest Seq 01, 02, 03, 06, 08)
    waterL += (n1 - waterL) * 0.065;
    waterR += (n2 - waterR) * 0.065;

    // Distant bustling market & human crowd warmth (Seq 01, 03, 04, 06)
    murmurL += (n1 - murmurL) * 0.032;
    murmurR += (n2 - murmurR) * 0.032;

    const windMod = 0.65 + 0.35 * Math.sin(t * 0.22);
    const saharaWeight =
      smoothstep(18, 25, t) * smoothstep(30, 26, t) +
      smoothstep(98, 106, t) * smoothstep(122, 117, t) +
      smoothstep(180, 192, t) * smoothstep(210, 204, t);
    const riverWeight =
      smoothstep(0, 4, t) * smoothstep(22, 15, t) +
      smoothstep(30, 38, t) * smoothstep(60, 52, t) +
      smoothstep(150, 158, t) * smoothstep(180, 174, t) +
      smoothstep(214, 224, t) * smoothstep(240, 236, t);
    const marketWeight =
      smoothstep(6, 12, t) * smoothstep(22, 18, t) +
      smoothstep(60, 68, t) * smoothstep(88, 82, t) +
      smoothstep(152, 160, t) * smoothstep(178, 172, t);
    const scholarQuiet = smoothstep(120, 126, t) * smoothstep(150, 145, t);

    const wGain = (0.14 + saharaWeight * 0.26 - scholarQuiet * 0.06) * windMod;
    const rGain = (0.04 + riverWeight * 0.16) * (0.8 + 0.2 * Math.sin(t * 0.7));
    const mGain = marketWeight * 0.11;

    const fadeIn = smoothstep(0, 2.0, t);
    const fadeOut = smoothstep(240.0, 236.0, t);
    const env = fadeIn * fadeOut;

    left[i] = (windL * wGain + waterL * rGain + murmurL * mGain) * env;
    right[i] = (windR * wGain + waterR * rGain + murmurR * mGain) * env;
  }

  // Subtle Sahelian birdsong chirps in Seq 01, 02, 06, 08
  const birdTimes = [3.2, 7.8, 34.5, 42.1, 49.0, 155.4, 164.2, 171.8, 217.5, 226.4];
  for (const bt of birdTimes) {
    const startIdx = Math.floor(bt * SAMPLE_RATE);
    const dur = Math.floor(0.28 * SAMPLE_RATE);
    const fBase = 2400 + rng() * 900;
    const pan = rng() * 1.4 - 0.7;
    const panL = Math.cos(((pan + 1) * Math.PI) / 4);
    const panR = Math.sin(((pan + 1) * Math.PI) / 4);
    let ph = 0;
    for (let k = 0; k < dur && startIdx + k < TOTAL_SAMPLES; k++) {
      const u = k / dur;
      const f = fBase + Math.sin(u * Math.PI * 2.5) * 420;
      ph += (2 * Math.PI * f) / SAMPLE_RATE;
      const s = Math.sin(ph) * Math.sin(u * Math.PI) * 0.045;
      left[startIdx + k] += s * panL;
      right[startIdx + k] += s * panR;
    }
  }

  // Soft goldsmith anvil & artisan workshop taps in Seq 03 & Seq 06
  const anvilTimes = [64.2, 65.4, 67.1, 68.5, 70.2, 161.4, 162.8, 165.0];
  for (const at of anvilTimes) {
    const startIdx = Math.floor(at * SAMPLE_RATE);
    const dur = Math.floor(0.35 * SAMPLE_RATE);
    for (let k = 0; k < dur && startIdx + k < TOTAL_SAMPLES; k++) {
      const dt = k / SAMPLE_RATE;
      const s = (Math.sin(2 * Math.PI * 1420 * dt) + Math.sin(2 * Math.PI * 2890 * dt) * 0.45) * Math.exp(-dt * 18) * 0.055;
      left[startIdx + k] += s * 0.7;
      right[startIdx + k] += s * 0.5;
    }
  }

  // Delicate reed-pen & parchment rustle in Timbuktu Scholarly Sequence (Seq 05)
  for (const pt of [127.0, 132.5, 138.2, 143.4]) {
    const startIdx = Math.floor(pt * SAMPLE_RATE);
    const dur = Math.floor(0.45 * SAMPLE_RATE);
    for (let k = 0; k < dur && startIdx + k < TOTAL_SAMPLES; k++) {
      const u = k / dur;
      const s = (rng() * 2 - 1) * Math.sin(u * Math.PI) * 0.03;
      left[startIdx + k] += s * 0.6;
      right[startIdx + k] += s * 0.6;
    }
  }

  const wavPath = path.join(TMP_DIR, 'sfx-golden-mali-ambience.wav');
  const mp3Path = path.join(OUT_DIR, 'sfx-golden-mali-ambience.mp3');
  writeStereoWav(wavPath, left, right);
  encodeMp3(wavPath, mp3Path, 'highpass=f=60,lowpass=f=8200', '128k');
  console.log(`  -> sfx-golden-mali-ambience.mp3 (${probeDurationMs(mp3Path)}ms)`);
}

// ============================================================================
// 3. VERBATIM BBC-GRADE HISTORICAL NARRATION (8 × 30s SEQUENCES)
// ============================================================================

const DOCUMENTARY_NARRATION_SEGMENTS = [
  {
    id: 'vo-seq-01',
    sequence: 1,
    tone: 'Majestic, warm, authoritative BBC historical documentary narrator, measured cadence with clear pronunciation of Mali and Niger.',
    text: "Centuries ago, in the heart of West Africa, one of the medieval world's most influential empires rose to prominence. Its wealth travelled across deserts, its merchants connected distant markets, and its cities became centres of commerce, scholarship and culture. This was the Mali Empire, a powerful African civilisation whose influence reached far beyond its borders.",
  },
  {
    id: 'vo-seq-02',
    sequence: 2,
    tone: 'Warm, scholarly, authoritative BBC documentary voice, careful pronunciation of Mandé and Sundiata Keita.',
    text: 'The foundations of Mali were shaped by the political traditions of the Mandé peoples. Its rise is traditionally associated with Sundiata Keita, whose story survives through generations of oral history and later written accounts. During the thirteenth century, a new political power emerged, gradually developing an empire whose authority and commercial influence extended across much of West Africa.',
  },
  {
    id: 'vo-seq-03',
    sequence: 3,
    tone: 'Engaging, intelligent, vibrant BBC documentary narrator, articulate pronunciation of Saharan and Niger.',
    text: "Mali's prosperity rested on much more than royal wealth. West Africa's gold-producing regions supplied an important commodity to long-distance trade, while salt from Saharan sources travelled south. Agricultural products, livestock, textiles and other goods moved through interconnected markets. Merchants linked the Niger region with North Africa, helping make Mali a major force in medieval commerce.",
  },
  {
    id: 'vo-seq-04',
    sequence: 4,
    tone: 'Dignified, awe-inspiring, historically grounded BBC documentary voice, clear pronunciation of Mansa Musa and Mecca.',
    text: "Among Mali's most famous rulers was Mansa Musa. In 1324, he undertook a pilgrimage to Mecca that attracted extraordinary attention across the Islamic world. Accounts describe a magnificent travelling entourage and remarkable displays of wealth. News of his journey helped introduce Mali's immense resources and political importance to audiences far beyond West Africa.",
  },
  {
    id: 'vo-seq-05',
    sequence: 5,
    tone: 'Contemplative, intellectually rich, warm BBC historical documentary narrator, crisp pronunciation of Timbuktu.',
    text: "Across the empire's wider commercial world, Timbuktu developed into an important centre of learning and exchange. Scholars studied Islamic law, theology and other fields of knowledge, while manuscripts circulated through networks of education and commerce. Its intellectual achievements reveal a medieval West Africa connected to wider traditions of scholarship across Africa and the Islamic world.",
  },
  {
    id: 'vo-seq-06',
    sequence: 6,
    tone: 'Human, warm, respectful BBC documentary narrator celebrating everyday artisans, farmers, fishermen and communities.',
    text: 'Beyond its famous rulers and trading centres, Mali was sustained by millions of everyday activities. Farmers produced food, fishermen worked along rivers, artisans developed specialised crafts and merchants connected distant communities. Political authority depended on relationships with local leaders and regional institutions. The empire was a complex network of people, economies and cultures.',
  },
  {
    id: 'vo-seq-07',
    sequence: 7,
    tone: 'Reflective, nuanced, historically composed BBC documentary narrator, clear pronunciation of Songhai.',
    text: "Like every great empire, Mali eventually faced changing political and economic circumstances. Regional competition, internal struggles and shifts in commercial influence weakened its authority over time. Other powers, particularly Songhai, grew increasingly important. Mali did not vanish in a single moment. Its political influence changed over generations as West Africa's balance of power evolved.",
  },
  {
    id: 'vo-seq-08',
    sequence: 8,
    tone: 'Inspirational, resonant, deeply dignified closing BBC documentary voice, unhurried final sentence.',
    text: "The Mali Empire helped shape the political, commercial and intellectual history of West Africa. Its merchants connected continents, its scholars contributed to traditions of learning, and its rulers became known far beyond Africa. Centuries later, its legacy remains visible in the region's history, architecture, manuscripts and cultural traditions. This was not a forgotten civilisation. It was one of the great achievements of medieval humanity.",
  },
];

async function generateVoiceWithInteractionsTTS(audioAi, seg, model) {
  const interaction = await audioAi.interactions.create({
    model,
    input: [
      {
        type: 'text',
        text: seg.text,
        annotations: [
          {
            type: 'speech_metadata',
            style: seg.tone,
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

async function generateVoiceWithLiveFallback(seg) {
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
        reject(new Error(`Live API timeout for ${seg.id}`));
      }
    }, 65000);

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
                text: `You are a prestigious BBC historical documentary narrator. Read the user's exact text verbatim with zero added words, warm authority, and unhurried clarity. Style: ${seg.tone}`,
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
          turns: [{ role: 'user', parts: [{ text: seg.text }] }],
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
  const trimmedWav = rawWavPath.replace(/\.wav$/, '.trimmed.wav');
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
    const tempo = clamp(rawMs / maxWindowMs, 1.0, 1.24);
    filters.unshift(`atempo=${tempo.toFixed(4)}`);
  }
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

    const maxWindowMs = seg.sequence === 8 ? 24500 : 27200;
    fitNarrationToSequenceWindow(wavPath, mp3Path, maxWindowMs);
    const durationMs = probeDurationMs(mp3Path);
    const bytes = fs.statSync(mp3Path).size;
    manifest.push({ id: seg.id, sequence: seg.sequence, durationMs, bytes });
    console.log(`  -> ${seg.id}.mp3 (${durationMs}ms, ${bytes} bytes)`);
  }

  return manifest;
}

async function main() {
  if (!fs.existsSync(path.join(OUT_DIR, 'score-golden-mali.mp3'))) {
    generateDocumentaryScoreMp3();
  }
  if (!fs.existsSync(path.join(OUT_DIR, 'sfx-golden-mali-ambience.mp3'))) {
    generateAmbienceMp3();
  }
  const narrationManifest = await generateDocumentaryNarration();

  console.log('\n=== THE GOLDEN EMPIRE OF MALI — AUDIO MANIFEST ===');
  const files = fs.readdirSync(OUT_DIR).sort();
  for (const f of files) {
    const full = path.join(OUT_DIR, f);
    console.log(`  - ${f}: ${probeDurationMs(full)}ms (${fs.statSync(full).size} bytes)`);
  }

  fs.rmSync(TMP_DIR, { recursive: true, force: true });
}

main().catch(err => {
  console.error('Failed generating GOLDEN EMPIRE OF MALI audio:', err);
  process.exit(1);
});
