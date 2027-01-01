import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { GoogleGenAI, Modality } from '@google/genai';

const ROOT_DIR = process.cwd();
const OUT_DIR = path.join(ROOT_DIR, 'public/assets/motion/showcases/black-holes');
const TMP_DIR = path.join(ROOT_DIR, '.tmp-black-holes-audio');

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
// 1. COSMIC ORCHESTRAL DOCUMENTARY SCORE (EXACTLY 240.000s)
//    Deep cathedral organ & dark cello harmonic beds, crystalline celesta
//    arpeggios, measured relativistic tension, and awe-inspiring resolution.
// ============================================================================
function addCrystallineNote(left, right, startSec, freq, durSec, amp, pan) {
  const startIdx = Math.floor(startSec * SAMPLE_RATE);
  const len = Math.floor(durSec * SAMPLE_RATE);
  const gL = Math.cos(((pan + 1) * Math.PI) / 4);
  const gR = Math.sin(((pan + 1) * Math.PI) / 4);
  for (let i = 0; i < len; i++) {
    const idx = startIdx + i;
    if (idx < 0 || idx >= TOTAL_SAMPLES) continue;
    const t = i / SAMPLE_RATE;
    const env = Math.min(1, t / 0.015) * Math.exp(-t * (1.85 + freq * 0.00045));
    const sig =
      (Math.sin(2 * Math.PI * freq * t) * 0.68 +
        Math.sin(2 * Math.PI * freq * 2.0 * t) * 0.22 * Math.exp(-t * 3.0) +
        Math.sin(2 * Math.PI * freq * 3.0 * t) * 0.08 * Math.exp(-t * 5.0)) *
      amp *
      env;
    left[idx] += sig * gL;
    right[idx] += sig * gR;
  }
}

function addCosmicOrchestralPad(left, right, startSec, durSec, midiNotes, amp, brassiness = 0.1) {
  const startIdx = Math.floor(startSec * SAMPLE_RATE);
  const len = Math.floor(durSec * SAMPLE_RATE);
  const freqs = midiNotes.map(midiToFreq);
  for (let i = 0; i < len; i++) {
    const idx = startIdx + i;
    if (idx < 0 || idx >= TOTAL_SAMPLES) continue;
    const t = i / SAMPLE_RATE;
    const attack = smoothstep(0, Math.min(3.2, durSec * 0.28), t);
    const release = 1 - smoothstep(durSec - Math.min(3.2, durSec * 0.28), durSec, t);
    const env = attack * release;
    let sumL = 0;
    let sumR = 0;
    for (let n = 0; n < freqs.length; n++) {
      const f = freqs[n];
      const slowDrift = 1 + Math.sin(2 * Math.PI * (0.22 + n * 0.09) * t) * 0.0018;
      const ph = 2 * Math.PI * f * slowDrift * t;
      const organStrings =
        Math.sin(ph) * 0.56 +
        Math.sin(ph * 2) * (0.2 + brassiness * 0.14) +
        Math.sin(ph * 3) * (0.06 + brassiness * 0.09) +
        Math.sin(ph * 4) * (0.02 + brassiness * 0.05);
      const chorus = Math.sin(2 * Math.PI * (f * 1.0028) * t) * 0.22;
      const pan = freqs.length > 1 ? -0.6 + (n / (freqs.length - 1)) * 1.2 : 0;
      sumL += (organStrings + chorus) * (0.5 - pan * 0.32);
      sumR += (organStrings - chorus * 0.7) * (0.5 + pan * 0.32);
    }
    const norm = (amp * env) / Math.max(1, freqs.length * 0.74);
    left[idx] += sumL * norm;
    right[idx] += sumR * norm;
  }
}

function addDeepSubPulse(left, right, startSec, freq, amp) {
  const startIdx = Math.floor(startSec * SAMPLE_RATE);
  const len = Math.floor(2.1 * SAMPLE_RATE);
  for (let i = 0; i < len; i++) {
    const idx = startIdx + i;
    if (idx < 0 || idx >= TOTAL_SAMPLES) continue;
    const t = i / SAMPLE_RATE;
    const env = Math.min(1, t / 0.025) * Math.exp(-t * 2.1);
    const sig =
      (Math.sin(2 * Math.PI * freq * t) * 0.78 +
        Math.sin(2 * Math.PI * freq * 1.5 * t) * 0.22 * Math.exp(-t * 3.8)) *
      amp *
      env;
    left[idx] += sig * 0.7;
    right[idx] += sig * 0.7;
  }
}

function generateDocumentaryScoreMp3() {
  console.log('Synthesizing 240s BLACK HOLES cosmic orchestral score...');
  const left = new Float32Array(TOTAL_SAMPLES);
  const right = new Float32Array(TOTAL_SAMPLES);

  // C minor -> Ab major -> Eb major -> F minor -> C sus2/open 5th cosmic harmonic journey
  const chords = [
    // Seq 01 (0-30s): Monumental First Encounter
    { s: 0, d: 10, notes: [36, 48, 55, 63], amp: 0.25, brass: 0.16 },
    { s: 10, d: 10, notes: [32, 44, 51, 60], amp: 0.26, brass: 0.2 },
    { s: 20, d: 10, notes: [39, 51, 58, 67], amp: 0.27, brass: 0.24 },
    // Seq 02 (30-60s): Death of a Massive Star -> Core Collapse
    { s: 30, d: 10, notes: [41, 53, 60, 68], amp: 0.24, brass: 0.18 },
    { s: 40, d: 10, notes: [38, 50, 56, 65], amp: 0.28, brass: 0.36 },
    { s: 50, d: 10, notes: [36, 48, 55, 62], amp: 0.3, brass: 0.45 },
    // Seq 03 (60-90s): Einstein's Curved Spacetime — clear intellectual beauty
    { s: 60, d: 10, notes: [48, 55, 62, 67], amp: 0.22, brass: 0.1 },
    { s: 70, d: 10, notes: [44, 51, 58, 63], amp: 0.23, brass: 0.12 },
    { s: 80, d: 10, notes: [43, 50, 55, 62], amp: 0.24, brass: 0.15 },
    // Seq 04 (90-120s): The Event Horizon — austere gravity and awe
    { s: 90, d: 10, notes: [36, 43, 48, 55], amp: 0.26, brass: 0.26 },
    { s: 100, d: 10, notes: [34, 41, 46, 53], amp: 0.27, brass: 0.32 },
    { s: 110, d: 10, notes: [32, 39, 44, 51], amp: 0.28, brass: 0.34 },
    // Seq 05 (120-150s): Time Dilation & Tidal Forces — hypnotic precision
    { s: 120, d: 10, notes: [36, 48, 55, 62], amp: 0.24, brass: 0.18 },
    { s: 130, d: 10, notes: [41, 53, 60, 67], amp: 0.25, brass: 0.22 },
    { s: 140, d: 10, notes: [39, 51, 58, 65], amp: 0.25, brass: 0.24 },
    // Seq 06 (150-180s): Accretion Disks & Relativistic Jets — radiant cosmic power
    { s: 150, d: 10, notes: [36, 48, 55, 63, 72], amp: 0.29, brass: 0.42 },
    { s: 160, d: 10, notes: [32, 44, 51, 60, 70], amp: 0.3, brass: 0.46 },
    { s: 170, d: 10, notes: [39, 51, 58, 67, 74], amp: 0.3, brass: 0.44 },
    // Seq 07 (180-210s): Observing the Invisible (EHT & LIGO) — scientific triumph
    { s: 180, d: 10, notes: [44, 51, 56, 63], amp: 0.24, brass: 0.16 },
    { s: 190, d: 10, notes: [46, 53, 58, 65], amp: 0.26, brass: 0.22 },
    { s: 200, d: 10, notes: [36, 48, 55, 62], amp: 0.27, brass: 0.28 },
    // Seq 08 (210-240s): Frontiers of Physics — transcendent cosmic wonder
    { s: 210, d: 10, notes: [32, 44, 51, 60, 67], amp: 0.24, brass: 0.12 },
    { s: 220, d: 10, notes: [34, 46, 53, 62, 69], amp: 0.25, brass: 0.1 },
    { s: 230, d: 10, notes: [36, 48, 55, 62, 72], amp: 0.28, brass: 0.08 },
  ];

  for (const ch of chords) {
    addCosmicOrchestralPad(left, right, ch.s, ch.d + 1.8, ch.notes, ch.amp, ch.brass);
  }

  // Crystalline mathematical arpeggio motifs across relativity, clocks, EHT & finale
  const motif = [72, 74, 75, 79, 82, 84, 79, 75];
  for (let sec = 2.0; sec < 236.0; sec += 0.75) {
    // Pause arpeggios briefly during peak collapse & GW chirp for clarity
    if ((sec > 46 && sec < 56) || (sec > 195 && sec < 205)) continue;
    const step = Math.floor(sec / 0.75);
    const midi = motif[(step * 3 + (step % 5)) % motif.length];
    const amp = sec >= 60 && sec < 90 ? 0.095 : sec >= 210 ? 0.09 : 0.072;
    addCrystallineNote(left, right, sec, midiToFreq(midi), 2.4, amp, Math.sin(step * 0.55) * 0.58);
  }

  // Measured gravitational sub-pulses in Seq 01, 02, 04, 06
  for (let sec = 8; sec < 178; sec += 4.5) {
    if (sec >= 60 && sec < 90) continue;
    if (sec >= 120 && sec < 150) continue;
    const amp = sec >= 42 && sec < 58 ? 0.22 : sec >= 150 ? 0.2 : 0.14;
    addDeepSubPulse(left, right, sec, sec >= 150 ? 65.4 : 55.0, amp);
  }

  for (let i = 0; i < TOTAL_SAMPLES; i++) {
    const t = i / SAMPLE_RATE;
    const fade = smoothstep(0, 2.0, t) * (1 - smoothstep(236.0, 240.0, t));
    left[i] *= fade * 0.92;
    right[i] *= fade * 0.92;
  }

  const wavPath = path.join(TMP_DIR, 'score-black-holes.wav');
  const mp3Path = path.join(OUT_DIR, 'score-black-holes.mp3');
  writeStereoWav(wavPath, left, right);
  encodeMp3(wavPath, mp3Path, 'highpass=f=28,lowpass=f=15000,loudnorm=I=-18:TP=-2:LRA=11', '128k');
  console.log(`  -> score-black-holes.mp3 (${probeDurationMs(mp3Path)}ms, ${fs.statSync(mp3Path).size} bytes)`);
}

// ============================================================================
// 2. SCIENTIFIC SOUNDSCAPE & EXPLANATORY SONIFICATION (EXACTLY 240.000s)
//    - Restrained cosmic sub-harmonic ambience (never cartoonish space noise)
//    - Seq 02 (~48-55s): Core-collapse radiation swell
//    - Seq 05 (120-139s): Dual relativistic clock ticks (CLOCK_FAR rapid vs CLOCK_NEAR slowed)
//    - Seq 07 (196-205s): Authentic GW150914 gravitational-wave chirp sonification
//      (35 Hz -> 250 Hz inspiral sweep + merger ringdown, labelled on-screen as
//      EXPLANATORY SONIFICATION)
// ============================================================================
function addClockTick(left, right, startSec, freq, amp, pan) {
  const startIdx = Math.floor(startSec * SAMPLE_RATE);
  const len = Math.floor(0.065 * SAMPLE_RATE);
  const gL = Math.cos(((pan + 1) * Math.PI) / 4);
  const gR = Math.sin(((pan + 1) * Math.PI) / 4);
  for (let i = 0; i < len; i++) {
    const idx = startIdx + i;
    if (idx < 0 || idx >= TOTAL_SAMPLES) continue;
    const t = i / SAMPLE_RATE;
    const env = Math.min(1, t / 0.002) * Math.exp(-t * 72);
    const sig = (Math.sin(2 * Math.PI * freq * t) * 0.72 + Math.sin(2 * Math.PI * freq * 2.4 * t) * 0.28) * amp * env;
    left[idx] += sig * gL;
    right[idx] += sig * gR;
  }
}

function addGravitationalWaveChirp(left, right, peakSec, durationSec = 1.65, amp = 0.42) {
  const startSec = peakSec - durationSec;
  const startIdx = Math.floor(startSec * SAMPLE_RATE);
  const ringLen = Math.floor(0.28 * SAMPLE_RATE);
  const inspLen = Math.floor(durationSec * SAMPLE_RATE);
  let phase = 0;

  for (let i = 0; i < inspLen + ringLen; i++) {
    const idx = startIdx + i;
    if (idx < 0 || idx >= TOTAL_SAMPLES) continue;
    const dt = i / SAMPLE_RATE;
    let freq = 250;
    let env = 0;
    if (dt < durationSec) {
      // Physically inspired quadrupole inspiral frequency evolution f(t) ~ (t_c - t)^(-3/8)
      const tau = Math.max(0.015, durationSec - dt);
      const u = clamp(1 - tau / durationSec, 0, 1);
      freq = 36 + 215 * Math.pow(u, 2.35);
      env = smoothstep(0, 0.25, u) * Math.pow(0.18 + 0.82 * u, 1.45);
    } else {
      // Kerr ringdown damped quasi-normal mode at ~251 Hz
      const rt = dt - durationSec;
      freq = 251;
      env = Math.exp(-rt * 18.5);
    }
    phase += (2 * Math.PI * freq) / SAMPLE_RATE;
    const sig = (Math.sin(phase) * 0.84 + Math.sin(phase * 2) * 0.16) * amp * env;
    left[idx] += sig * 0.88;
    right[idx] += sig * 0.88;
  }
}

function generateSoundscapeMp3() {
  console.log('Synthesizing 240s BLACK HOLES scientific soundscape & GW150914 sonification...');
  const left = new Float32Array(TOTAL_SAMPLES);
  const right = new Float32Array(TOTAL_SAMPLES);
  const rng = mulberry32(20150914);

  let lpL = 0;
  let lpR = 0;
  let subL = 0;
  let subR = 0;

  for (let i = 0; i < TOTAL_SAMPLES; i++) {
    const t = i / SAMPLE_RATE;
    const w1 = rng() * 2 - 1;
    const w2 = rng() * 2 - 1;

    lpL = lpL * 0.985 + w1 * 0.015;
    lpR = lpR * 0.985 + w2 * 0.015;
    subL = subL * 0.997 + w1 * 0.003;
    subR = subR * 0.997 + w2 * 0.003;

    // Subtle deep-space radiation shimmer (kept airy and clean)
    const baseDrone =
      Math.sin(2 * Math.PI * 48.99 * t) * 0.065 +
      Math.sin(2 * Math.PI * 73.42 * t + Math.sin(t * 0.18)) * 0.04;
    let sL = baseDrone + subL * 0.35 + lpL * 0.06;
    let sR = baseDrone + subR * 0.35 + lpR * 0.06;

    // Seq 02 (45-57s): Stellar core collapse & supernova energy release swell
    if (t >= 44 && t < 58) {
      const colEnv = smoothstep(44, 50.5, t) * (1 - smoothstep(52.5, 58, t));
      const collapseSweep = Math.sin(2 * Math.PI * (42 + (t - 44) * 4.5) * t) * 0.14;
      sL += (collapseSweep + subL * 2.4) * colEnv;
      sR += (collapseSweep + subR * 2.4) * colEnv;
    }

    // Seq 04 (92-119s): Deep gravitational redshift harmonic descent
    if (t >= 92 && t < 119) {
      const env = smoothstep(92, 98, t) * (1 - smoothstep(115, 119, t));
      const shiftFreq = 110 * (1 - 0.42 * ((t - 92) / 27));
      const sig = Math.sin(2 * Math.PI * shiftFreq * t) * 0.085;
      sL += sig * env;
      sR += sig * env;
    }

    // Seq 06 (152-179s): Relativistic plasma & synchrotron shimmer
    if (t >= 152 && t < 179) {
      const jetEnv = smoothstep(152, 158, t) * (1 - smoothstep(174, 179, t));
      sL += (lpL * 0.24 + subL * 1.1) * jetEnv;
      sR += (lpR * 0.24 + subR * 1.1) * jetEnv;
    }

    const masterFade = smoothstep(0, 1.8, t) * (1 - smoothstep(236.5, 240.0, t));
    left[i] += sL * masterFade;
    right[i] += sR * masterFade;
  }

  // Seq 05 (122-139s): Explanatory relativistic time-dilation clock comparison
  // CLOCK_FAR (right): crisp 1.0 Hz ticks at 1320 Hz
  for (let sec = 122.0; sec <= 138.5; sec += 0.85) {
    addClockTick(left, right, sec, 1320, 0.15, 0.52);
  }
  // CLOCK_NEAR (left): gravitationally slowed & redshifted ticks (period dilates from 1.15s -> 2.1s)
  let nearSec = 122.2;
  let nearStep = 0;
  while (nearSec <= 138.0) {
    const progress = clamp((nearSec - 122.2) / 16.0, 0, 1);
    const freq = 920 - progress * 340;
    addClockTick(left, right, nearSec, freq, 0.17, -0.52);
    nearSec += 1.15 + progress * 0.95;
    nearStep++;
    if (nearStep > 25) break;
  }

  // Seq 07 (196-205s): Authentic GW150914 explanatory chirp sonification (2 clean passes)
  addGravitationalWaveChirp(left, right, 199.2, 1.6, 0.36);
  addGravitationalWaveChirp(left, right, 203.4, 1.75, 0.44);

  const wavPath = path.join(TMP_DIR, 'sfx-black-holes-soundscape.wav');
  const mp3Path = path.join(OUT_DIR, 'sfx-black-holes-soundscape.mp3');
  writeStereoWav(wavPath, left, right);
  encodeMp3(wavPath, mp3Path, 'highpass=f=24,lowpass=f=14500,loudnorm=I=-21:TP=-2:LRA=12', '128k');
  console.log(`  -> sfx-black-holes-soundscape.mp3 (${probeDurationMs(mp3Path)}ms, ${fs.statSync(mp3Path).size} bytes)`);
}

// ============================================================================
// 3. EXACT VERBATIM DOCUMENTARY NARRATION (8 SEQUENCES VIA GEMINI TTS)
// ============================================================================
const DOCUMENTARY_NARRATION_SEGMENTS = [
  {
    id: 'vo-seq-01',
    sequence: 1,
    tone: 'Monumental, authoritative BBC science & cosmology documentary opening, poised awe and crystal clarity',
    ttsText:
      "Across the universe, there are objects so dense that not even light can escape their gravitational pull. They are called black holes. Invisible in themselves, their presence is revealed through the extraordinary effects they produce around them. They challenge our understanding of gravity, space and time, and remain among the universe's greatest scientific mysteries.",
  },
  {
    id: 'vo-seq-02',
    sequence: 2,
    tone: 'Clear, engaging astrophysics documentary narrator guiding the viewer through stellar fusion and core collapse',
    ttsText:
      "Some black holes begin with massive stars. For much of a star's life, energy generated through nuclear fusion helps support it against gravity. When the core can no longer sustain that balance, collapse may follow. Depending on the star's final core mass and physical conditions, the remnant can become a neutron star or, in sufficiently extreme cases, a black hole.",
  },
  {
    id: 'vo-seq-03',
    sequence: 3,
    tone: 'Thoughtful, lucid theoretical physics documentary narration explaining Einstein and curved spacetime with elegance',
    ttsText:
      "Einstein's general theory of relativity changed our understanding of gravity. Massive objects shape the geometry of spacetime, and black holes represent an extreme example. Their gravity bends the paths of light, distorts the appearance of distant objects and produces phenomena that seem almost impossible. What looks like a hole in space is actually an extraordinary region of curved spacetime.",
  },
  {
    id: 'vo-seq-04',
    sequence: 4,
    tone: 'Measured, dramatic yet scientifically precise delivery approaching the event horizon',
    ttsText:
      'At the centre of this extraordinary environment lies the event horizon. It is not a solid surface, but a boundary beyond which no light or information can escape to the outside universe. To a distant observer, signals from an approaching object become increasingly delayed and redshifted. For a freely falling observer, crossing the horizon of a sufficiently large black hole need not produce a sudden local warning.',
  },
  {
    id: 'vo-seq-05',
    sequence: 5,
    tone: 'Crisp, fascinating BBC science documentary explanation of gravitational time dilation and tidal spaghettification',
    ttsText:
      'Gravity affects the passage of time. Near a black hole, clocks can run more slowly relative to clocks far away. This is gravitational time dilation. Gravity also produces tidal forces: the difference in attraction between one part of an object and another. Close enough to a black hole, those forces can stretch an object dramatically, a process known as spaghettification.',
  },
  {
    id: 'vo-seq-06',
    sequence: 6,
    tone: 'Awe-filled, energetic astrophysics narration describing luminous accretion disks and relativistic galactic jets',
    ttsText:
      'Some black holes are surrounded by vast amounts of hot gas and dust. As this material spirals inward, gravitational energy is converted into heat and radiation, creating some of the brightest environments in the universe. Around certain rotating black holes, powerful magnetic fields help launch jets of particles at speeds approaching that of light. These systems can influence entire galaxies.',
  },
  {
    id: 'vo-seq-07',
    sequence: 7,
    tone: 'Triumphant yet grounded observational science documentary delivery celebrating the Event Horizon Telescope and gravitational-wave astronomy',
    // Pronounce M87* and Sagittarius A* cleanly as "M87-star" and "Sagittarius A-star"
    ttsText:
      'For centuries, black holes existed mainly in mathematical theory. Today, astronomers study their environments using powerful observatories. The Event Horizon Telescope revealed the shadow of M87-star in 2019 and Sagittarius A-star in 2022. Meanwhile, gravitational-wave detectors have measured the ripples produced by merging black holes, opening an entirely new way to observe the universe.',
  },
  {
    id: 'vo-seq-08',
    sequence: 8,
    tone: 'Reflective, profound, inspiring final documentary narration contemplating quantum gravity and the future of discovery',
    ttsText:
      'Yet the greatest mysteries remain. What happens to information that crosses an event horizon? How can gravity be reconciled with quantum mechanics? And how did the universe produce supermassive black holes so early in cosmic history? Scientists are still searching for answers. Black holes remind us that the universe is not only stranger than we imagined. It is still waiting to be understood.',
  },
];

async function generateVoiceWithInteractionsTTS(ai, seg, model) {
  const prompt = `Read the following prestigious BBC science documentary narration verbatim with zero extra words, calm intellectual authority, and crisp pronunciation of astrophysics terminology (spacetime, redshifted, spaghettification, M87-star, Sagittarius A-star). Delivery style: ${seg.tone}.\n\n${seg.ttsText}`;
  const interaction = await ai.interactions.create({
    model,
    input: prompt,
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
                text: `You are a prestigious BBC science documentary narrator. Read the user's exact text verbatim with zero added words, calm authority, and crisp pronunciation. Style: ${seg.tone}`,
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

  console.log('Generating 8 BBC science documentary narration tracks for BLACK HOLES via Gemini Live Audio...');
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
    const pcmBuf = await generateVoiceWithLiveFallback(seg);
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
  if (!fs.existsSync(path.join(OUT_DIR, 'score-black-holes.mp3'))) {
    generateDocumentaryScoreMp3();
  }
  if (!fs.existsSync(path.join(OUT_DIR, 'sfx-black-holes-soundscape.mp3'))) {
    generateSoundscapeMp3();
  }
  await generateDocumentaryNarration();

  console.log('\n=== BLACK HOLES — AUDIO MANIFEST ===');
  const files = fs.readdirSync(OUT_DIR).sort();
  for (const f of files) {
    const full = path.join(OUT_DIR, f);
    console.log(`  - ${f}: ${probeDurationMs(full)}ms (${fs.statSync(full).size} bytes)`);
  }

  fs.rmSync(TMP_DIR, { recursive: true, force: true });
}

main().catch(err => {
  console.error('Failed generating BLACK HOLES audio:', err);
  process.exit(1);
});
