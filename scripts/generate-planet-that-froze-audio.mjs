import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { GoogleGenAI, Modality } from '@google/genai';

const ROOT_DIR = process.cwd();
const OUT_DIR = path.join(ROOT_DIR, 'public/assets/motion/showcases/planet-that-froze');
const TMP_DIR = path.join(ROOT_DIR, '.tmp-planet-that-froze-audio');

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

function applyDocumentaryReverb(left, right, wet = 0.38, decay = 0.48) {
  const n = left.length;
  const tapsL = [
    { d: Math.round(0.041 * SAMPLE_RATE), g: 0.42 },
    { d: Math.round(0.073 * SAMPLE_RATE), g: 0.32 },
    { d: Math.round(0.119 * SAMPLE_RATE), g: 0.24 },
    { d: Math.round(0.187 * SAMPLE_RATE), g: 0.16 },
  ];
  const tapsR = [
    { d: Math.round(0.045 * SAMPLE_RATE), g: 0.42 },
    { d: Math.round(0.079 * SAMPLE_RATE), g: 0.32 },
    { d: Math.round(0.127 * SAMPLE_RATE), g: 0.23 },
    { d: Math.round(0.197 * SAMPLE_RATE), g: 0.16 },
  ];
  const revL = new Float32Array(n);
  const revR = new Float32Array(n);
  const comb1 = Math.round(0.093 * SAMPLE_RATE);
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
// 1. SYNTHESIZE 240.0s ATMOSPHERIC ORCHESTRAL DOCUMENTARY SCORE (128k MP3)
// =============================================================================
function addStringPad(left, right, startSec, midi, durationSec, velocity, pan = 0, warmth = 0.82) {
  const freq = midiToFreq(midi);
  const startIdx = Math.max(0, Math.round(startSec * SAMPLE_RATE));
  const endIdx = Math.min(TOTAL_SAMPLES, Math.round((startSec + durationSec) * SAMPLE_RATE));
  const gainL = velocity * Math.cos((pan + 1) * Math.PI * 0.25);
  const gainR = velocity * Math.sin((pan + 1) * Math.PI * 0.25);
  const twoPi = Math.PI * 2;
  const atk = Math.min(1.8, durationSec * 0.3);
  const rel = Math.min(2.3, durationSec * 0.32);
  let p1 = 0;
  let p2 = 0.55;
  for (let i = startIdx; i < endIdx; i++) {
    const t = (i - startIdx) / SAMPLE_RATE;
    const env = smoothstep(0, atk, t) * (1 - smoothstep(durationSec - rel, durationSec, t));
    const vib = Math.sin(twoPi * 4.3 * t) * 0.0024 * smoothstep(0.6, 2.2, t);
    p1 += (twoPi * freq * (1 + vib)) / SAMPLE_RATE;
    p2 += (twoPi * freq * 1.0016 * (1 - vib * 0.35)) / SAMPLE_RATE;
    const s =
      ((Math.sin(p1) * 0.64 +
        Math.sin(p1 * 2) * 0.2 * warmth +
        Math.sin(p1 * 3) * 0.07 * warmth) +
        (Math.sin(p2) * 0.58 + Math.sin(p2 * 2) * 0.16 * warmth)) *
      0.5 *
      env *
      0.15;
    left[i] += s * gainL;
    right[i] += s * gainR;
  }
}

function addCrystallineHarmonic(left, right, startSec, midi, durationSec, velocity, pan = 0) {
  const freq = midiToFreq(midi);
  const startIdx = Math.max(0, Math.round(startSec * SAMPLE_RATE));
  const endIdx = Math.min(TOTAL_SAMPLES, Math.round((startSec + durationSec) * SAMPLE_RATE));
  const gainL = velocity * Math.cos((pan + 1) * Math.PI * 0.25);
  const gainR = velocity * Math.sin((pan + 1) * Math.PI * 0.25);
  const twoPi = Math.PI * 2;
  for (let i = startIdx; i < endIdx; i++) {
    const t = (i - startIdx) / SAMPLE_RATE;
    const env = (t < 0.025 ? t / 0.025 : 1) * Math.exp(-t * (1.8 / Math.max(1.2, durationSec * 0.55)));
    const s =
      (Math.sin(twoPi * freq * t) * 0.78 +
        Math.sin(twoPi * freq * 2.002 * t) * 0.16 * Math.exp(-t * 2.8) +
        Math.sin(twoPi * freq * 3.005 * t) * 0.06 * Math.exp(-t * 5.2)) *
      env *
      0.17;
    left[i] += s * gainL;
    right[i] += s * gainR;
  }
}

function addBrassHorn(left, right, startSec, midi, durationSec, velocity, pan = 0.05) {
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
    const rel = Math.min(2.0, durationSec * 0.35);
    const env = smoothstep(0, atk, t) * (1 - smoothstep(durationSec - rel, durationSec, t));
    phase += (twoPi * freq) / SAMPLE_RATE;
    const br = 0.34 + 0.56 * env;
    const s =
      (Math.sin(phase) * 0.62 +
        Math.sin(phase * 2) * 0.26 * br +
        Math.sin(phase * 3) * 0.12 * br +
        Math.sin(phase * 4) * 0.05 * br) *
      env *
      0.15;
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
    const pitchDrop = 1 + 0.15 * Math.exp(-t * 14);
    const env = (t < 0.009 ? t / 0.009 : 1) * Math.exp(-t * 2.1);
    const s =
      (Math.sin(Math.PI * 2 * freq * pitchDrop * t) * 0.8 +
        Math.sin(Math.PI * 2 * freq * 1.5 * t) * 0.2 * Math.exp(-t * 5)) *
      env *
      0.2;
    left[i] += s * gainL;
    right[i] += s * gainR;
  }
}

function generateDocumentaryScoreMp3() {
  console.log('Synthesizing 240.0s atmospheric Snowball Earth orchestral score...');
  const left = new Float32Array(TOTAL_SAMPLES);
  const right = new Float32Array(TOTAL_SAMPLES);

  // 8 x 30s harmonic journey in D major / B minor -> crystalline glacial F# minor -> volcanic B minor -> luminous D major finale
  const sequences = [
    // Seq 01 (0-30s): Ancient Rodinia sunlit sea — majestic warm D major9 strings
    { start: 0, chords: [[38, 50, 57, 66], [35, 47, 54, 62], [31, 43, 50, 62], [33, 45, 52, 64]], mood: 'rodinia' },
    // Seq 02 (30-60s): Planet begins to cool — shifting B minor / Gmaj7 analytical weather chords
    { start: 30, chords: [[35, 47, 54, 62], [33, 45, 52, 61], [31, 43, 50, 59], [30, 42, 49, 57]], mood: 'cooling' },
    // Seq 03 (60-90s): Ice-albedo feedback — crisp accelerating crystalline arpeggios & cold strings
    { start: 60, chords: [[35, 47, 54, 66], [30, 42, 49, 61], [31, 43, 50, 62], [33, 45, 52, 64]], mood: 'albedo' },
    // Seq 04 (90-120s): World trapped in ice — vast austere suspended white-ice harmonics
    { start: 90, chords: [[30, 42, 54, 66], [31, 43, 55, 62], [35, 42, 54, 61], [30, 42, 49, 61]], mood: 'frozen' },
    // Seq 05 (120-150s): Life beneath the ice — hushed deep subglacial cello & luminescent water-drop notes
    { start: 120, chords: [[35, 47, 59, 66], [38, 50, 57, 64], [31, 43, 55, 62], [33, 45, 57, 64]], mood: 'subglacial' },
    // Seq 06 (150-180s): Volcanic CO2 buildup — tectonic low brass & persistent deep pulse
    { start: 150, chords: [[35, 42, 54, 62], [31, 43, 50, 59], [33, 45, 52, 61], [38, 45, 57, 66]], mood: 'volcanic' },
    // Seq 07 (180-210s): The Great Thaw — dramatic surging crescendo breaking from cold minor into sweeping D major
    { start: 180, chords: [[35, 47, 54, 66], [31, 43, 55, 67], [33, 45, 57, 69], [38, 50, 57, 66]], mood: 'thaw' },
    // Seq 08 (210-240s): Life After the Ice — radiant contemplative D major Ediacaran awakening & orbital finale
    { start: 210, chords: [[38, 50, 57, 69], [31, 43, 55, 66], [33, 45, 57, 64], [38, 50, 57, 66]], mood: 'ediacaran' },
  ];

  for (const seq of sequences) {
    for (let cIdx = 0; cIdx < seq.chords.length; cIdx++) {
      const chordStart = seq.start + cIdx * 7.5;
      const [bass, tenor, alto, soprano] = seq.chords[cIdx];
      const isThaw = seq.mood === 'thaw';
      const isVolc = seq.mood === 'volcanic';
      const isFrozen = seq.mood === 'frozen' || seq.mood === 'subglacial';
      const isFinale = seq.mood === 'ediacaran';
      const padVel = isThaw ? 0.56 : isFinale ? 0.52 : isFrozen ? 0.36 : 0.44;

      addStringPad(left, right, chordStart, bass, 8.2, padVel, -0.2, isThaw ? 0.92 : 0.78);
      addStringPad(left, right, chordStart + 0.35, tenor, 7.8, padVel * 0.76, 0.18, 0.8);
      addStringPad(left, right, chordStart + 0.8, alto, 7.2, padVel * 0.54, -0.14, 0.74);

      if (isVolc && cIdx >= 1) {
        addBrassHorn(left, right, chordStart + 0.3, bass + 12, 6.5, 0.46, 0.08);
        addTimpaniPulse(left, right, chordStart + 0.15, bass, 0.4, -0.12);
      } else if (isThaw) {
        addBrassHorn(left, right, chordStart + 0.25, alto, 6.8, 0.52, 0.06);
        addTimpaniPulse(left, right, chordStart + 0.1, bass, 0.48, 0.06);
        if (cIdx === 2) {
          addTimpaniPulse(left, right, chordStart + 3.6, bass, 0.54, -0.05);
        }
      } else if (isFinale && cIdx >= 1) {
        addBrassHorn(left, right, chordStart + 0.5, alto, 6.6, 0.42, 0.05);
      }

      const motifOffsets =
        isFrozen
          ? [0.6, 3.8]
          : seq.mood === 'albedo' || isThaw
            ? [0.35, 1.85, 3.45, 5.15]
            : [0.5, 2.3, 4.3, 6.0];
      const motifPitches = [soprano, alto + 12, soprano + 2, tenor + 12];
      for (let m = 0; m < motifOffsets.length; m++) {
        const noteTime = chordStart + motifOffsets[m];
        if (noteTime >= 237.2) continue;
        const pitch = motifPitches[(m + cIdx) % motifPitches.length] + (isFrozen ? 12 : 0);
        addCrystallineHarmonic(
          left,
          right,
          noteTime,
          pitch,
          isFrozen ? 4.4 : 3.2,
          isFrozen ? 0.28 : 0.36,
          m % 2 === 0 ? -0.22 : 0.22,
        );
      }
    }
  }

  // Dignified D major orbital finale chord holding gently through 240s
  addStringPad(left, right, 231.0, 38, 8.8, 0.5, -0.15, 0.85);
  addStringPad(left, right, 231.4, 50, 8.4, 0.42, 0.15, 0.86);
  addStringPad(left, right, 231.8, 57, 8.0, 0.38, -0.08, 0.88);
  addStringPad(left, right, 232.1, 66, 7.7, 0.34, 0.1, 0.9);
  addCrystallineHarmonic(left, right, 233.2, 74, 6.2, 0.38, 0.0);

  applyDocumentaryReverb(left, right, 0.38, 0.49);

  for (let i = 0; i < TOTAL_SAMPLES; i++) {
    const t = i / SAMPLE_RATE;
    const masterEnv = smoothstep(0, 2.2, t) * (1 - smoothstep(236.2, 239.9, t));
    left[i] *= masterEnv * 0.74;
    right[i] *= masterEnv * 0.74;
  }

  const wavPath = path.join(TMP_DIR, 'score-snowball-documentary.wav');
  const mp3Path = path.join(OUT_DIR, 'score-snowball-documentary.mp3');
  writeStereoWav(wavPath, left, right);
  encodeMp3(wavPath, mp3Path, null, '128k');
  console.log(`  -> score-snowball-documentary.mp3 (${probeDurationMs(mp3Path)}ms, ${fs.statSync(mp3Path).size} bytes)`);
}

// =============================================================================
// 2. SYNTHESIZE 240.0s GLACIAL, OCEAN, SUBGLACIAL, VOLCANIC & THAW SOUNDSCAPE
// =============================================================================
function addIceCrack(left, right, startSec, amp, pan) {
  const startIdx = Math.max(0, Math.round(startSec * SAMPLE_RATE));
  const dur = 0.85;
  const endIdx = Math.min(TOTAL_SAMPLES, Math.round((startSec + dur) * SAMPLE_RATE));
  const gainL = amp * Math.cos((pan + 1) * Math.PI * 0.25);
  const gainR = amp * Math.sin((pan + 1) * Math.PI * 0.25);
  const rand = mulberry32(Math.round(startSec * 1000) + 17);
  for (let i = startIdx; i < endIdx; i++) {
    const t = (i - startIdx) / SAMPLE_RATE;
    const snap = Math.exp(-t * 32) * (rand() * 2 - 1) * 0.85;
    const ping = Math.sin(Math.PI * 2 * (1450 * Math.exp(-t * 3.5) + 210) * t) * Math.exp(-t * 9) * 0.55;
    const groan = Math.sin(Math.PI * 2 * (78 - 18 * t) * t) * Math.exp(-t * 3.2) * 0.45;
    const s = snap + ping + groan;
    left[i] += s * gainL;
    right[i] += s * gainR;
  }
}

function addUnderwaterBubbleCluster(left, right, startSec, amp, pan) {
  const startIdx = Math.max(0, Math.round(startSec * SAMPLE_RATE));
  const dur = 0.42;
  const endIdx = Math.min(TOTAL_SAMPLES, Math.round((startSec + dur) * SAMPLE_RATE));
  const gainL = amp * Math.cos((pan + 1) * Math.PI * 0.25);
  const gainR = amp * Math.sin((pan + 1) * Math.PI * 0.25);
  for (let i = startIdx; i < endIdx; i++) {
    const t = (i - startIdx) / SAMPLE_RATE;
    const f = 320 + 680 * (t / dur);
    const env = Math.sin(Math.PI * (t / dur)) * Math.exp(-t * 4.2);
    const s = Math.sin(Math.PI * 2 * f * t) * env;
    left[i] += s * gainL;
    right[i] += s * gainR;
  }
}

function generateAmbienceMp3() {
  console.log('Synthesizing 240.0s ocean, rain, polar wind, subglacial, volcanic & Great Thaw soundscape...');
  const left = new Float32Array(TOTAL_SAMPLES);
  const right = new Float32Array(TOTAL_SAMPLES);
  const rand = mulberry32(717635717);

  let lpSurfL = 0;
  let lpSurfR = 0;
  let lpWindL = 0;
  let lpWindR = 0;
  let lpDeepL = 0;
  let lpDeepR = 0;
  let bpWaterL = 0;
  let bpWaterR = 0;
  let prevL = 0;
  let prevR = 0;

  for (let i = 0; i < TOTAL_SAMPLES; i++) {
    const t = i / SAMPLE_RATE;
    const nL = rand() * 2 - 1;
    const nR = rand() * 2 - 1;

    lpSurfL = lpSurfL * 0.978 + nL * 0.022;
    lpSurfR = lpSurfR * 0.978 + nR * 0.022;
    const surfSwell = 0.56 + 0.44 * Math.sin(t * 0.52) * Math.sin(t * 0.17 + 0.4);

    const hpL = nL - prevL * 0.88;
    const hpR = nR - prevR * 0.88;
    prevL = nL;
    prevR = nR;
    lpWindL = lpWindL * 0.91 + hpL * 0.09;
    lpWindR = lpWindR * 0.91 + hpR * 0.09;
    const windGust = 0.52 + 0.48 * Math.sin(t * 0.34 + 0.7);

    lpDeepL = lpDeepL * 0.996 + nL * 0.004;
    lpDeepR = lpDeepR * 0.996 + nR * 0.004;

    bpWaterL = bpWaterL * 0.86 + nL * 0.14;
    bpWaterR = bpWaterR * 0.86 + nR * 0.14;

    const wSeq1 = smoothstep(0, 2, t) * (1 - smoothstep(27, 31, t));
    const wSeq2 = smoothstep(29, 33, t) * (1 - smoothstep(57, 61, t));
    const wSeq3 = smoothstep(59, 63, t) * (1 - smoothstep(87, 91, t));
    const wSeq4 = smoothstep(89, 93, t) * (1 - smoothstep(117, 121, t));
    const wSeq5 = smoothstep(119, 123, t) * (1 - smoothstep(147, 151, t));
    const wSeq6 = smoothstep(149, 153, t) * (1 - smoothstep(177, 181, t));
    const wSeq7 = smoothstep(179, 182, t) * (1 - smoothstep(208, 212, t));
    const wSeq8 = smoothstep(209, 213, t) * (1 - smoothstep(229, 237, t));

    let sL = 0;
    let sR = 0;

    // Seq 01: Vast ancient Proterozoic ocean surf + gentle warm coastal wind
    sL += (lpSurfL * 0.42 * surfSwell + lpWindL * 0.16 * windGust + lpDeepL * 0.25) * wSeq1;
    sR += (lpSurfR * 0.42 * surfSwell + lpWindR * 0.16 * windGust + lpDeepR * 0.25) * wSeq1;

    // Seq 02: Rainfall + rushing chemical-weathering rivers over barren Rodinia rock
    sL += (bpWaterL * 0.19 + lpSurfL * 0.34 + lpWindL * 0.14 * windGust) * wSeq2;
    sR += (bpWaterR * 0.19 + lpSurfR * 0.34 + lpWindR * 0.14 * windGust) * wSeq2;

    // Seq 03: Advancing glaciers — crisp rising polar wind & creaking glacial shear
    const polarWhistle = Math.sin(Math.PI * 2 * (260 + 48 * Math.sin(t * 0.41)) * t) * 0.016 * windGust;
    sL += (lpWindL * 0.38 * windGust + lpDeepL * 0.45 + polarWhistle) * wSeq3;
    sR += (lpWindR * 0.38 * windGust + lpDeepR * 0.45 + polarWhistle * 0.85) * wSeq3;

    // Seq 04: Snowball Earth katabatic wind across frozen ice sheets & deep polar stillness
    const icyHowl = Math.sin(Math.PI * 2 * (195 + 36 * Math.sin(t * 0.29)) * t) * 0.02 * windGust;
    sL += (lpWindL * 0.44 * windGust + lpDeepL * 0.38 + icyHowl) * wSeq4;
    sR += (lpWindR * 0.44 * windGust + lpDeepR * 0.38 + icyHowl * 0.9) * wSeq4;

    // Seq 05: Deep subglacial underwater ambience + muffled hydrothermal vent hum
    const subHum = Math.sin(Math.PI * 2 * 54 * t) * 0.026 + Math.sin(Math.PI * 2 * 81 * t) * 0.014;
    sL += (lpDeepL * 0.88 + lpSurfL * 0.22 + subHum) * wSeq5;
    sR += (lpDeepR * 0.88 + lpSurfR * 0.22 + subHum) * wSeq5;

    // Seq 06: Subaerial Cryogenian volcanic rumbling + venting CO2 plumes
    const volcPulse = 0.65 + 0.35 * Math.sin(t * 0.85) * Math.sin(t * 0.31);
    sL += (lpDeepL * 1.1 * volcPulse + bpWaterL * 0.14 * volcPulse + lpWindL * 0.18) * wSeq6;
    sR += (lpDeepR * 1.1 * volcPulse + bpWaterR * 0.14 * volcPulse + lpWindR * 0.18) * wSeq6;

    // Seq 07: THE GREAT THAW — fracturing ice (180-188s) -> rushing meltwater torrent (188-196s) -> underwater plunge (196-203s) -> coastal cliff breeze (203-210s)
    const rushWindow = smoothstep(186.5, 189.5, t) * (1 - smoothstep(195.8, 198.2, t));
    const diveWindow = smoothstep(195.5, 197.2, t) * (1 - smoothstep(203.0, 205.5, t));
    const surfAfter = smoothstep(202.5, 205.0, t);
    sL += (lpWindL * 0.22 + bpWaterL * 0.34 * rushWindow + lpSurfL * 0.56 * rushWindow + lpDeepL * 1.05 * diveWindow + lpSurfL * 0.34 * surfAfter) * wSeq7;
    sR += (lpWindR * 0.22 + bpWaterR * 0.34 * rushWindow + lpSurfR * 0.56 * rushWindow + lpDeepR * 1.05 * diveWindow + lpSurfR * 0.34 * surfAfter) * wSeq7;

    // Seq 08: Calm sunlit Ediacaran shallow ocean currents fading softly into orbital space
    sL += (lpDeepL * 0.48 + lpSurfL * 0.32 * surfSwell) * wSeq8;
    sR += (lpDeepR * 0.48 + lpSurfR * 0.32 * surfSwell) * wSeq8;

    const fade = smoothstep(0, 1.5, t) * (1 - smoothstep(236.5, 239.9, t));
    left[i] = sL * fade * 0.72;
    right[i] = sR * fade * 0.72;
  }

  // Glacial cracking accents in Seq 03, Seq 04, and Seq 07 (The Great Thaw!)
  for (const [ct, amp, pan] of [
    [76.2, 0.14, -0.3],
    [83.5, 0.12, 0.28],
    [108.4, 0.13, -0.22],
    [181.6, 0.24, -0.35],
    [183.4, 0.28, 0.22],
    [185.1, 0.32, -0.08],
    [186.8, 0.26, 0.3],
  ]) {
    addIceCrack(left, right, ct, amp, pan);
  }

  // Subglacial hydrothermal bubbles (Seq 05) & underwater thaw plunge bubbles (Seq 07)
  for (const [bt, amp, pan] of [
    [136.4, 0.08, -0.25],
    [139.2, 0.07, 0.22],
    [142.8, 0.09, -0.1],
    [196.3, 0.14, -0.2],
    [196.9, 0.12, 0.18],
    [197.6, 0.1, -0.05],
  ]) {
    addUnderwaterBubbleCluster(left, right, bt, amp, pan);
  }

  const wavPath = path.join(TMP_DIR, 'sfx-snowball-ambience.wav');
  const mp3Path = path.join(OUT_DIR, 'sfx-snowball-ambience.mp3');
  writeStereoWav(wavPath, left, right);
  encodeMp3(wavPath, mp3Path, null, '128k');
  console.log(`  -> sfx-snowball-ambience.mp3 (${probeDurationMs(mp3Path)}ms, ${fs.statSync(mp3Path).size} bytes)`);
}

// =============================================================================
// 3. GENERATE ALL 8 DOCUMENTARY NARRATION CLIPS (Gemini TTS, Authoritative Voice)
// =============================================================================
const NARRATOR_STYLE =
  'Calm, deep, authoritative British natural-history science documentary narrator in the tradition of BBC Earth and National Geographic; unhurried clarity, precise geological pronunciation, warm gravitas, natural breathing pauses, and zero melodrama';

const DOCUMENTARY_NARRATION_SEGMENTS = [
  {
    id: 'vo-seq-01',
    sequence: 1,
    title: 'Before the Freeze',
    text: 'Long before the dinosaurs, before the rise of complex animals, Earth experienced one of the most extraordinary climate transformations in its history. Hundreds of millions of years ago, during the Neoproterozoic Era, the planet entered a period of extreme glaciation. Some scientists believe that ice reached almost every corner of the world. Seven hundred and fifty million years ago, landmasses gathered as Rodinia.',
  },
  {
    id: 'vo-seq-02',
    sequence: 2,
    title: 'The Planet Begins to Cool',
    text: "The arrangement of Earth's continents was changing. Geological processes altered the movement of carbon between the atmosphere, oceans and rocks. As greenhouse conditions weakened, temperatures fell. Ice began advancing into regions that had once been much warmer. Changing geography, intense tropical rock weathering and greenhouse gas drawdown likely worked together, though researchers continue investigating their exact balance.",
  },
  {
    id: 'vo-seq-03',
    sequence: 3,
    title: 'The Freezing Accelerates',
    text: 'Then a powerful feedback began to amplify the cooling. Ice reflects much more sunlight than dark ocean water or exposed land. As the planet became whiter, it absorbed less solar energy. More cooling produced more ice, and more ice produced further cooling. Two major Cryogenian glaciations, the Sturtian and Marinoan, pushed ice toward equatorial latitudes.',
  },
  {
    id: 'vo-seq-04',
    sequence: 4,
    title: 'A World Trapped in Ice',
    text: 'At its most extreme, the Snowball Earth hypothesis imagines a planet almost completely encased in ice. But scientists still debate how much open water remained. Some models propose a nearly sealed ocean, while others allow regions where liquid water could persist. Between the hard snowball and slushball models, the true extent of open ocean remains actively investigated.',
  },
  {
    id: 'vo-seq-05',
    sequence: 5,
    title: 'Life Beneath the Ice',
    text: 'Even under extreme conditions, life may have found refuges. Microorganisms could have persisted in sheltered aquatic environments, beneath ice or around hydrothermal systems. The precise distribution of these refuges remains uncertain, but the story of Snowball Earth is also a story of survival. Resilient single-celled algae, bacteria and ancient microbes endured across isolated pockets of liquid water.',
  },
  {
    id: 'vo-seq-06',
    sequence: 6,
    title: 'The Planet Begins to Thaw',
    text: 'Volcanoes did not stop erupting beneath the frozen world. Over immense periods, volcanic activity continued releasing carbon dioxide. With some major carbon-removal processes greatly reduced, greenhouse gases could accumulate. Eventually, warming may have pushed the planet towards a dramatic thaw. It was this gradual atmospheric greenhouse buildup, not volcanic heat itself, that finally tipped the global climate.',
  },
  {
    id: 'vo-seq-07',
    sequence: 7,
    title: 'The Great Thaw',
    text: 'As the ice retreated, the planet entered a radically different climate state. The melting transformed landscapes and oceans. In many places, distinctive carbonate rocks formed above glacial deposits, preserving an extraordinary geological record of the transition. Scientists read these cap carbonates above ancient glacial till as direct field evidence of intense post-glacial warming and rapid rock weathering.',
  },
  {
    id: 'vo-seq-08',
    sequence: 8,
    title: 'Life After the Ice',
    text: 'Earth had emerged from one of its most extreme climatic episodes. In the geological periods that followed, complex multicellular organisms became increasingly prominent. The connection between global glaciation and the later diversification of animal life remains an important scientific question. The frozen planet had left a lasting mark on the history of life.',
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
  const bedsOnly = process.argv.includes('--beds-only');
  generateDocumentaryScoreMp3();
  generateAmbienceMp3();
  const narrationManifest = bedsOnly ? [] : await generateDocumentaryNarration();

  console.log('\n=== THE PLANET THAT FROZE — AUDIO MANIFEST ===');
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
  console.error('Failed generating THE PLANET THAT FROZE audio:', err);
  process.exit(1);
});
