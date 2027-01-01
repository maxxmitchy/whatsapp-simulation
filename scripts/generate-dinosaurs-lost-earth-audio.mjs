import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { GoogleGenAI, Modality } from '@google/genai';

const ROOT_DIR = process.cwd();
const OUT_DIR = path.join(ROOT_DIR, 'public/assets/motion/showcases/dinosaurs-lost-earth');
const TMP_DIR = path.join(ROOT_DIR, '.tmp-dinosaurs-lost-earth-audio');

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

function encodeMp3(wavPath, mp3Path, filterChain = null, bitrate = '192k') {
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

function applyDocumentaryReverb(left, right, wet = 0.35, decay = 0.46) {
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
// 1. SYNTHESIZE 240.0s RESTRAINED ORCHESTRAL DOCUMENTARY SCORE
// =============================================================================
function addStringPad(left, right, startSec, midi, durationSec, velocity, pan = 0, warmth = 0.85) {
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
    const vib = Math.sin(twoPi * 4.5 * t) * 0.0026 * smoothstep(0.5, 2.0, t);
    p1 += (twoPi * freq * (1 + vib)) / SAMPLE_RATE;
    p2 += (twoPi * freq * 1.0017 * (1 - vib * 0.4)) / SAMPLE_RATE;
    const s =
      ((Math.sin(p1) * 0.62 +
        Math.sin(p1 * 2) * 0.22 * warmth +
        Math.sin(p1 * 3) * 0.08 * warmth) +
        (Math.sin(p2) * 0.56 + Math.sin(p2 * 2) * 0.18 * warmth)) *
      0.5 *
      env *
      0.155;
    left[i] += s * gainL;
    right[i] += s * gainR;
  }
}

function addFeltPiano(left, right, startSec, midi, durationSec, velocity, pan = 0) {
  const freq = midiToFreq(midi);
  const startIdx = Math.max(0, Math.round(startSec * SAMPLE_RATE));
  const endIdx = Math.min(TOTAL_SAMPLES, Math.round((startSec + durationSec) * SAMPLE_RATE));
  const gainL = velocity * Math.cos((pan + 1) * Math.PI * 0.25);
  const gainR = velocity * Math.sin((pan + 1) * Math.PI * 0.25);
  const twoPi = Math.PI * 2;
  for (let i = startIdx; i < endIdx; i++) {
    const t = (i - startIdx) / SAMPLE_RATE;
    const env = (t < 0.012 ? t / 0.012 : 1) * Math.exp(-t * (2.5 / Math.max(1.2, durationSec * 0.6)));
    const s =
      (Math.sin(twoPi * freq * t) * 0.76 +
        Math.sin(twoPi * freq * 2 * t) * 0.18 * Math.exp(-t * 3.8) +
        Math.sin(twoPi * freq * 3 * t) * 0.05 * Math.exp(-t * 7.5)) *
      env *
      0.21;
    left[i] += s * gainL;
    right[i] += s * gainR;
  }
}

function addBrassHorn(left, right, startSec, midi, durationSec, velocity, pan = 0.06) {
  const freq = midiToFreq(midi);
  const startIdx = Math.max(0, Math.round(startSec * SAMPLE_RATE));
  const endIdx = Math.min(TOTAL_SAMPLES, Math.round((startSec + durationSec) * SAMPLE_RATE));
  const gainL = velocity * Math.cos((pan + 1) * Math.PI * 0.25);
  const gainR = velocity * Math.sin((pan + 1) * Math.PI * 0.25);
  const twoPi = Math.PI * 2;
  let phase = 0;
  for (let i = startIdx; i < endIdx; i++) {
    const t = (i - startIdx) / SAMPLE_RATE;
    const atk = Math.min(1.5, durationSec * 0.3);
    const rel = Math.min(1.9, durationSec * 0.35);
    const env = smoothstep(0, atk, t) * (1 - smoothstep(durationSec - rel, durationSec, t));
    phase += (twoPi * freq) / SAMPLE_RATE;
    const br = 0.38 + 0.56 * env;
    const s =
      (Math.sin(phase) * 0.60 +
        Math.sin(phase * 2) * 0.28 * br +
        Math.sin(phase * 3) * 0.13 * br +
        Math.sin(phase * 4) * 0.06 * br) *
      env *
      0.16;
    left[i] += s * gainL;
    right[i] += s * gainR;
  }
}

function addTimpaniPulse(left, right, startSec, midi, velocity, pan = 0) {
  const freq = midiToFreq(midi);
  const startIdx = Math.max(0, Math.round(startSec * SAMPLE_RATE));
  const endIdx = Math.min(TOTAL_SAMPLES, Math.round((startSec + 2.4) * SAMPLE_RATE));
  const gainL = velocity * Math.cos((pan + 1) * Math.PI * 0.25);
  const gainR = velocity * Math.sin((pan + 1) * Math.PI * 0.25);
  for (let i = startIdx; i < endIdx; i++) {
    const t = (i - startIdx) / SAMPLE_RATE;
    const pitchDrop = 1 + 0.16 * Math.exp(-t * 14);
    const env = (t < 0.008 ? t / 0.008 : 1) * Math.exp(-t * 2.2);
    const s =
      (Math.sin(Math.PI * 2 * freq * pitchDrop * t) * 0.8 +
        Math.sin(Math.PI * 2 * freq * 1.5 * t) * 0.2 * Math.exp(-t * 5)) *
      env *
      0.22;
    left[i] += s * gainL;
    right[i] += s * gainR;
  }
}

function generateDocumentaryScoreMp3() {
  console.log('Synthesizing 240.0s restrained orchestral documentary score...');
  const left = new Float32Array(TOTAL_SAMPLES);
  const right = new Float32Array(TOTAL_SAMPLES);

  // 8 x 30s sequences in C minor / Eb major -> dark D/C minor -> contemplative Eb major finale
  const sequences = [
    // Seq 01 (0-30s): Lush Cretaceous majesty — warm Eb major9 strings & gentle felt piano
    { start: 0, chords: [[39, 51, 58, 65], [36, 48, 55, 63], [32, 44, 51, 60], [34, 46, 53, 62]], mood: 'cretaceous' },
    // Seq 02 (30-60s): Orbital approach — tense suspended C minor pedal & distant low horn
    { start: 30, chords: [[36, 48, 55, 62], [36, 48, 55, 63], [34, 46, 53, 62], [32, 44, 51, 60]], mood: 'approach' },
    // Seq 03 (60-90s): Chicxulub collision — solemn monumental low brass & measured timpani weight
    { start: 60, chords: [[36, 43, 55, 63], [32, 44, 51, 60], [31, 43, 50, 58], [36, 48, 55, 60]], mood: 'impact' },
    // Seq 04 (90-120s): Spreading consequences — restless surging low strings & tense pulse
    { start: 90, chords: [[36, 48, 55, 63], [34, 46, 53, 60], [32, 44, 51, 58], [31, 43, 50, 59]], mood: 'spread' },
    // Seq 05 (120-150s): Impact winter darkness — sparse elegiac cello & quiet frost-like high piano
    { start: 120, chords: [[36, 43, 51, 60], [32, 39, 48, 58], [34, 41, 50, 58], [31, 38, 46, 55]], mood: 'darkness' },
    // Seq 06 (150-180s): Survivors & avian dinosaurs — fragile warm F minor -> Ab -> Eb hope
    { start: 150, chords: [[41, 53, 60, 68], [44, 56, 63, 72], [39, 51, 58, 67], [46, 53, 62, 70]], mood: 'survivors' },
    // Seq 07 (180-210s): Modern scientific evidence — clear analytical minimalist piano & warm strings
    { start: 180, chords: [[36, 48, 55, 67], [41, 53, 60, 67], [39, 51, 58, 65], [34, 46, 53, 62]], mood: 'evidence' },
    // Seq 08 (210-240s): The World That Followed — expansive noble Eb major resolution
    { start: 210, chords: [[39, 51, 58, 67], [44, 56, 63, 70], [46, 58, 65, 72], [39, 51, 58, 67]], mood: 'finale' },
  ];

  for (const seq of sequences) {
    for (let cIdx = 0; cIdx < seq.chords.length; cIdx++) {
      const chordStart = seq.start + cIdx * 7.5;
      const [bass, tenor, alto, soprano] = seq.chords[cIdx];
      const isImpact = seq.mood === 'impact' || seq.mood === 'spread';
      const isDark = seq.mood === 'darkness';
      const isFinale = seq.mood === 'finale';
      const padVel = isImpact ? 0.56 : isFinale ? 0.54 : isDark ? 0.36 : 0.44;

      addStringPad(left, right, chordStart, bass, 8.2, padVel, -0.2, isImpact ? 0.94 : 0.8);
      addStringPad(left, right, chordStart + 0.35, tenor, 7.8, padVel * 0.78, 0.18, 0.82);
      addStringPad(left, right, chordStart + 0.8, alto, 7.2, padVel * 0.56, -0.14, 0.76);

      if (seq.mood === 'approach' && cIdx >= 2) {
        addBrassHorn(left, right, chordStart + 0.4, bass + 12, 6.4, 0.42, 0.08);
      } else if (seq.mood === 'impact') {
        addBrassHorn(left, right, chordStart + 0.2, bass + 12, 6.6, 0.56, 0.05);
        addTimpaniPulse(left, right, chordStart + 0.1, bass, 0.48, -0.1);
        if (cIdx === 1) {
          addTimpaniPulse(left, right, chordStart + 2.0, bass, 0.58, 0.05);
        }
      } else if (seq.mood === 'spread') {
        addTimpaniPulse(left, right, chordStart + 0.2, bass, 0.34, 0.12);
      } else if (isFinale && cIdx >= 1) {
        addBrassHorn(left, right, chordStart + 0.5, alto, 6.6, 0.46, 0.06);
      }

      const motifOffsets =
        isDark
          ? [0.6, 4.2]
          : seq.mood === 'impact'
            ? [0.5, 3.8]
            : seq.mood === 'survivors' || seq.mood === 'cretaceous'
              ? [0.4, 2.0, 3.8, 5.5]
              : [0.4, 2.3, 4.4, 6.0];
      const motifPitches = [soprano, alto + 12, soprano + 2, tenor + 12];
      for (let m = 0; m < motifOffsets.length; m++) {
        const noteTime = chordStart + motifOffsets[m];
        if (noteTime >= 237.2) continue;
        const pitch = motifPitches[(m + cIdx) % motifPitches.length];
        addFeltPiano(
          left,
          right,
          noteTime,
          pitch,
          3.4,
          isDark ? 0.30 : 0.38,
          m % 2 === 0 ? -0.18 : 0.2,
        );
      }
    }
  }

  // Dignified Eb major ending chord holding softly through 240s
  addStringPad(left, right, 231.2, 39, 8.6, 0.52, -0.15, 0.85);
  addStringPad(left, right, 231.5, 51, 8.3, 0.44, 0.15, 0.86);
  addStringPad(left, right, 231.8, 58, 8.0, 0.40, -0.08, 0.88);
  addStringPad(left, right, 232.0, 67, 7.8, 0.36, 0.1, 0.90);
  addFeltPiano(left, right, 233.0, 75, 6.4, 0.42, 0.0);

  applyDocumentaryReverb(left, right, 0.36, 0.48);

  for (let i = 0; i < TOTAL_SAMPLES; i++) {
    const t = i / SAMPLE_RATE;
    const masterEnv = smoothstep(0, 2.2, t) * (1 - smoothstep(236.2, 239.9, t));
    left[i] *= masterEnv * 0.74;
    right[i] *= masterEnv * 0.74;
  }

  const wavPath = path.join(TMP_DIR, 'score-chicxulub-documentary.wav');
  const mp3Path = path.join(OUT_DIR, 'score-chicxulub-documentary.mp3');
  writeStereoWav(wavPath, left, right);
  encodeMp3(wavPath, mp3Path, null, '128k');
  console.log(`  -> score-chicxulub-documentary.mp3 (${probeDurationMs(mp3Path)}ms)`);
}

// =============================================================================
// 2. SYNTHESIZE 240.0s NATURAL & PHYSICAL ENVIRONMENTAL SOUNDSCAPE
// =============================================================================
function addFootstepThud(left, right, startSec, amp, pan) {
  const startIdx = Math.max(0, Math.round(startSec * SAMPLE_RATE));
  const endIdx = Math.min(TOTAL_SAMPLES, Math.round((startSec + 0.32) * SAMPLE_RATE));
  const gainL = amp * Math.cos((pan + 1) * Math.PI * 0.25);
  const gainR = amp * Math.sin((pan + 1) * Math.PI * 0.25);
  for (let i = startIdx; i < endIdx; i++) {
    const t = (i - startIdx) / SAMPLE_RATE;
    const f = 56 + 44 * Math.exp(-t * 28);
    const env = (t < 0.008 ? t / 0.008 : 1) * Math.exp(-t * 14);
    const s = Math.sin(Math.PI * 2 * f * t) * env;
    left[i] += s * gainL;
    right[i] += s * gainR;
  }
}

function addDistantHerbivoreCall(left, right, startSec, baseFreq, dur, amp, pan) {
  const startIdx = Math.max(0, Math.round(startSec * SAMPLE_RATE));
  const endIdx = Math.min(TOTAL_SAMPLES, Math.round((startSec + dur) * SAMPLE_RATE));
  const gainL = amp * Math.cos((pan + 1) * Math.PI * 0.25);
  const gainR = amp * Math.sin((pan + 1) * Math.PI * 0.25);
  let phase = 0;
  for (let i = startIdx; i < endIdx; i++) {
    const t = (i - startIdx) / SAMPLE_RATE;
    const u = t / dur;
    const f = baseFreq * (0.92 + 0.16 * Math.sin(u * Math.PI));
    phase += (Math.PI * 2 * f) / SAMPLE_RATE;
    const env = smoothstep(0, 0.22, u) * (1 - smoothstep(0.65, 1.0, u));
    const s = (Math.sin(phase) * 0.65 + Math.sin(phase * 2) * 0.25 + Math.sin(phase * 3) * 0.1) * env;
    left[i] += s * gainL;
    right[i] += s * gainR;
  }
}

function addBirdChirp(left, right, startSec, f0, f1, dur, amp, pan) {
  const startIdx = Math.max(0, Math.round(startSec * SAMPLE_RATE));
  const endIdx = Math.min(TOTAL_SAMPLES, Math.round((startSec + dur) * SAMPLE_RATE));
  const gainL = amp * Math.cos((pan + 1) * Math.PI * 0.25);
  const gainR = amp * Math.sin((pan + 1) * Math.PI * 0.25);
  let phase = 0;
  for (let i = startIdx; i < endIdx; i++) {
    const t = (i - startIdx) / SAMPLE_RATE;
    const u = t / dur;
    const f = f0 + (f1 - f0) * Math.sin(u * Math.PI);
    phase += (Math.PI * 2 * f) / SAMPLE_RATE;
    const env = Math.sin(u * Math.PI) * Math.exp(-u * 1.1);
    const s = Math.sin(phase) * env;
    left[i] += s * gainL;
    right[i] += s * gainR;
  }
}

function generateAmbienceMp3() {
  console.log('Synthesizing 240.0s Cretaceous forest, atmospheric entry, impact, tsunami, winter, birds & lab soundscape...');
  const left = new Float32Array(TOTAL_SAMPLES);
  const right = new Float32Array(TOTAL_SAMPLES);
  const rand = mulberry32(66000066);

  let lpSurfL = 0;
  let lpSurfR = 0;
  let lpWindL = 0;
  let lpWindR = 0;
  let lpDeepL = 0;
  let lpDeepR = 0;
  let bpRoarL = 0;
  let bpRoarR = 0;
  let prevL = 0;
  let prevR = 0;

  for (let i = 0; i < TOTAL_SAMPLES; i++) {
    const t = i / SAMPLE_RATE;
    const nL = rand() * 2 - 1;
    const nR = rand() * 2 - 1;

    // Warm ocean & forest rustle
    lpSurfL = lpSurfL * 0.976 + nL * 0.024;
    lpSurfR = lpSurfR * 0.976 + nR * 0.024;
    const surfSwell = 0.55 + 0.45 * Math.sin(t * 0.58) * Math.sin(t * 0.19 + 0.6);

    const hpL = nL - prevL * 0.86;
    const hpR = nR - prevR * 0.86;
    prevL = nL;
    prevR = nR;
    lpWindL = lpWindL * 0.92 + hpL * 0.08;
    lpWindR = lpWindR * 0.92 + hpR * 0.08;
    const windGust = 0.55 + 0.45 * Math.sin(t * 0.37 + 0.9);

    // Deep sub-bass seismic & impact rumble
    lpDeepL = lpDeepL * 0.995 + nL * 0.005;
    lpDeepR = lpDeepR * 0.995 + nR * 0.005;

    // Atmospheric entry & tsunami surge
    bpRoarL = bpRoarL * 0.84 + nL * 0.16;
    bpRoarR = bpRoarR * 0.84 + nR * 0.16;

    // Sequence windows
    const wSeq1 = smoothstep(0, 2, t) * (1 - smoothstep(27, 31, t));
    const wSeq2 = smoothstep(29, 33, t) * (1 - smoothstep(57, 61, t));
    const wSeq3 = smoothstep(59, 62, t) * (1 - smoothstep(88, 92, t));
    const wSeq4 = smoothstep(89, 93, t) * (1 - smoothstep(118, 122, t));
    const wSeq5 = smoothstep(119, 124, t) * (1 - smoothstep(147, 152, t));
    const wSeq6 = smoothstep(149, 154, t) * (1 - smoothstep(177, 182, t));
    const wSeq7 = smoothstep(179, 184, t) * (1 - smoothstep(207, 212, t));
    const wSeq8 = smoothstep(209, 213, t) * (1 - smoothstep(229, 237, t));

    let sL = 0;
    let sR = 0;

    // Seq 01: Late Cretaceous lush forest breeze + warm coastal surf + cicada-like subtle insect texture
    const insect = Math.sin(Math.PI * 2 * 4200 * t) * (0.5 + 0.5 * Math.sin(t * 28)) * 0.008;
    sL += (lpSurfL * 0.34 * surfSwell + lpWindL * 0.18 * windGust + insect) * wSeq1;
    sR += (lpSurfR * 0.34 * surfSwell + lpWindR * 0.18 * windGust + insect * 0.9) * wSeq1;

    // Seq 02: Orbital silence + subtle deep cosmic gravity hum
    const spaceHum = Math.sin(Math.PI * 2 * 48 * t) * 0.032 + Math.sin(Math.PI * 2 * 72 * t) * 0.018;
    sL += (lpDeepL * 0.32 + spaceHum) * wSeq2;
    sR += (lpDeepR * 0.32 + spaceHum) * wSeq2;

    // Seq 03: Atmospheric entry hiss (60-69s) -> monumental Chicxulub impact concussion (69-74s) -> crustal excavation & peak-ring rumble (74-90s)
    const entryRush = smoothstep(60.5, 68.5, t) * (1 - smoothstep(69.0, 71.0, t));
    const impactSpike = t >= 69.0 && t < 75.0 ? Math.exp(-(t - 69.0) * 0.65) : 0;
    const craterRumble = smoothstep(69.0, 72.0, t);
    const subBoom = impactSpike * Math.sin(Math.PI * 2 * (36 + 22 * Math.exp(-(t - 69.0) * 3)) * t) * 0.34;
    sL += (bpRoarL * 0.24 * entryRush + bpRoarL * 0.30 * impactSpike + subBoom + lpDeepL * 1.15 * craterRumble) * wSeq3;
    sR += (bpRoarR * 0.24 * entryRush + bpRoarR * 0.30 * impactSpike + subBoom + lpDeepR * 1.15 * craterRumble) * wSeq3;

    // Seq 04: Gulf of Mexico tsunami ocean disturbances + high-altitude ejecta wind + distant re-entry crackle
    const debrisCrackle = t > 109 && rand() > 0.997 ? (rand() * 2 - 1) * 0.09 : 0;
    sL += (lpSurfL * 0.62 + bpRoarL * 0.16 + lpDeepL * 0.72 + debrisCrackle) * wSeq4;
    sR += (lpSurfR * 0.62 + bpRoarR * 0.16 + lpDeepR * 0.72 + debrisCrackle) * wSeq4;

    // Seq 05: Darkened cooling planet — hollow cold wind across ash-laden canopy
    const coldHowl = Math.sin(Math.PI * 2 * (185 + 32 * Math.sin(t * 0.28)) * t) * 0.015 * windGust;
    sL += (lpWindL * 0.36 * windGust + lpDeepL * 0.38 + coldHowl) * wSeq5;
    sR += (lpWindR * 0.36 * windGust + lpDeepR * 0.38 + coldHowl * 0.85) * wSeq5;

    // Seq 06: Sheltered wetland & recovering forest — calm gentle brook water + light breeze
    sL += (lpSurfL * 0.26 * surfSwell + lpWindL * 0.15 * windGust) * wSeq6;
    sR += (lpSurfR * 0.26 * surfSwell + lpWindR * 0.15 * windGust) * wSeq6;

    // Seq 07: Offshore drilling platform ocean swell + quiet laboratory ambience
    const drillHum = smoothstep(180, 183, t) * (1 - smoothstep(191, 195, t)) * (Math.sin(Math.PI * 2 * 64 * t) * 0.028);
    sL += (lpSurfL * 0.22 + drillHum + lpWindL * 0.08) * wSeq7;
    sR += (lpSurfR * 0.22 + drillHum + lpWindR * 0.08) * wSeq7;

    // Seq 08: Vibrant modern sunlit forest breeze fading gently into serene space
    sL += (lpWindL * 0.20 * windGust + lpSurfL * 0.24 * surfSwell) * wSeq8;
    sR += (lpWindR * 0.20 * windGust + lpSurfR * 0.24 * surfSwell) * wSeq8;

    const fade = smoothstep(0, 1.5, t) * (1 - smoothstep(236.5, 239.9, t));
    left[i] = sL * fade * 0.72;
    right[i] = sR * fade * 0.72;
  }

  // Seq 01: Realistic heavy herbivorous dinosaur footsteps & distant resonant bellows
  for (const ft of [10.4, 11.7, 13.0, 14.3, 15.6, 16.9, 18.2]) {
    addFootstepThud(left, right, ft, 0.12, -0.15 + ((ft % 2) * 0.15));
  }
  addDistantHerbivoreCall(left, right, 6.2, 138, 1.6, 0.075, -0.32);
  addDistantHerbivoreCall(left, right, 16.8, 122, 1.9, 0.068, 0.28);

  // Seq 06: Delicate early avian calls in recovering wetland
  addBirdChirp(left, right, 162.4, 2100, 2950, 0.18, 0.055, -0.25);
  addBirdChirp(left, right, 162.8, 2300, 3100, 0.15, 0.048, -0.22);
  addBirdChirp(left, right, 171.2, 1900, 2650, 0.21, 0.052, 0.3);

  // Seq 08: Vibrant modern woodland birdsong
  addBirdChirp(left, right, 212.0, 2400, 3600, 0.16, 0.065, -0.3);
  addBirdChirp(left, right, 212.35, 2800, 3900, 0.14, 0.06, -0.26);
  addBirdChirp(left, right, 215.2, 2200, 3200, 0.18, 0.062, 0.28);
  addBirdChirp(left, right, 217.8, 2600, 3550, 0.15, 0.055, -0.15);

  const wavPath = path.join(TMP_DIR, 'sfx-chicxulub-ambience.wav');
  const mp3Path = path.join(OUT_DIR, 'sfx-chicxulub-ambience.mp3');
  writeStereoWav(wavPath, left, right);
  encodeMp3(wavPath, mp3Path, null, '128k');
  console.log(`  -> sfx-chicxulub-ambience.mp3 (${probeDurationMs(mp3Path)}ms)`);
}

// =============================================================================
// 3. GENERATE ALL 8 DOCUMENTARY NARRATION CLIPS (Gemini TTS, Authoritative Voice)
// =============================================================================
const NARRATOR_STYLE =
  'Calm, deep, authoritative British natural-history science documentary narrator in the tradition of BBC Earth and National Geographic; measured unhurried pacing with clear scientific precision, warm gravitas, natural breathing pauses, and zero melodrama';

const DOCUMENTARY_NARRATION_SEGMENTS = [
  {
    id: 'vo-seq-01',
    sequence: 1,
    title: 'A World Before the End',
    text: 'Sixty-six million years ago, Earth was a very different place. Dinosaurs dominated its landscapes, ancient forests covered vast regions, and life flourished across the oceans. Across warm coastal plains, diverse herds browsed beneath towering conifers while winged reptiles patrolled sunlit skies and vibrant marine ecosystems thrived offshore. But a cosmic visitor was about to transform the history of our planet.',
  },
  {
    id: 'vo-seq-02',
    sequence: 2,
    title: 'The Approach',
    text: "From space, an asteroid approached the planet. Its collision course would bring it into the region of what is now Mexico's Yucatán Peninsula. The impact would leave a geological scar nearly 200 kilometres across. Estimated at roughly ten to fifteen kilometres wide, this dark rocky body crossed interplanetary space at immense speed toward a shallow tropical carbonate sea.",
  },
  {
    id: 'vo-seq-03',
    sequence: 3,
    title: 'The Collision',
    text: "The collision released an extraordinary amount of energy. Rock was vaporised, the Earth's crust was excavated, and enormous quantities of material were blasted into the atmosphere. A massive impact crater began to form. Within minutes, deeply buried rock rebounded upward and collapsed outward, sculpting a colossal central peak ring across the fractured Yucatán shelf.",
  },
  {
    id: 'vo-seq-04',
    sequence: 4,
    title: 'The Consequences Spread',
    text: 'The consequences extended far beyond the impact site. Enormous ocean disturbances affected surrounding coastlines, while material ejected from the collision spread through the atmosphere. The planet was entering an environmental crisis. Intense seismic waves shook surrounding regions, and superheated impact debris rained back toward the surface, triggering regional fires and widespread disruption across land and sea.',
  },
  {
    id: 'vo-seq-05',
    sequence: 5,
    title: 'The World Goes Dark',
    text: "Fine particles, soot and sulfate aerosols helped block sunlight and cool the planet. Photosynthesis was disrupted. Plants and microscopic producers struggled, and the effects spread through food webs. The consequences reached ecosystems across the world. Although regional conditions varied and the exact duration of cooling remains actively researched, roughly three-quarters of Earth's species would ultimately vanish.",
  },
  {
    id: 'vo-seq-06',
    sequence: 6,
    title: 'The Survivors',
    text: "Not every lineage disappeared. Some organisms survived through a combination of ecological flexibility, habitat and other advantages. Among them were the ancestors of today's birds. They were the surviving dinosaurs, carrying one branch of the dinosaur lineage into the modern world. Alongside burrowing small mammals and freshwater crocodilians, these resilient lineages endured a profoundly altered Earth.",
  },
  {
    id: 'vo-seq-07',
    sequence: 7,
    title: 'The Evidence',
    text: 'Millions of years later, scientists uncovered the evidence. An enormous buried crater, unusual minerals and a thin global geological boundary layer connected the impact to the extinction. The story of the catastrophe was preserved in the rocks. Through offshore drilling cores, iridium-rich clay, shocked quartz and seismic imaging, researchers distinguish direct physical evidence from modelled environmental scenarios.',
  },
  {
    id: 'vo-seq-08',
    sequence: 8,
    title: 'The World That Followed',
    text: "The impact ended an ancient chapter of Earth's history. But life continued. Ecosystems changed, survivors diversified, and mammals eventually became dominant in many environments. Today, every bird is a living reminder of the world that survived the impact.",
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

function fitNarrationToSequenceWindow(rawWavPath, outMp3Path, maxMs) {
  // Trim leading/trailing dead air first, then apply gentle pitch-preserving atempo only if > maxMs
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
  encodeMp3(trimmedWav, outMp3Path, filters.join(','));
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

    const maxWindowMs = seg.sequence === 8 ? 20000 : 26800;
    fitNarrationToSequenceWindow(wavPath, mp3Path, maxWindowMs);
    const durationMs = probeDurationMs(mp3Path);
    const bytes = fs.statSync(mp3Path).size;
    manifest.push({ id: seg.id, sequence: seg.sequence, durationMs, bytes });
    console.log(`  -> ${seg.id}.mp3 (${durationMs}ms, ${bytes} bytes)`);
  }

  return manifest;
}

async function main() {
  const bedsOnly = process.argv.includes('--beds-only');
  generateDocumentaryScoreMp3();
  generateAmbienceMp3();
  const narrationManifest = bedsOnly ? [] : await generateDocumentaryNarration();

  console.log('\n=== THE DAY THE DINOSAURS LOST THE EARTH — AUDIO MANIFEST ===');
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
  console.error('Failed generating THE DAY THE DINOSAURS LOST THE EARTH audio:', err);
  process.exit(1);
});
