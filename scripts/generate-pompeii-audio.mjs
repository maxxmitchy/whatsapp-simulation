import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { GoogleGenAI, Modality } from '@google/genai';

const ROOT_DIR = process.cwd();
const OUT_DIR = path.join(ROOT_DIR, 'public/assets/motion/showcases/pompeii-forgotten');
const TMP_DIR = path.join(ROOT_DIR, '.tmp-pompeii-audio');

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
//    Classical Roman lyre/harp arpeggios, warm Mediterranean strings,
//    growing Vesuvian low brass/cello tension (Seq 05-07), and noble elegiac
//    archaeological resolution (Seq 08).
// ============================================================================
function addPluckedString(left, right, startSec, freq, durSec, amp, pan) {
  const startIdx = Math.floor(startSec * SAMPLE_RATE);
  const len = Math.floor(durSec * SAMPLE_RATE);
  const gL = Math.cos(((pan + 1) * Math.PI) / 4);
  const gR = Math.sin(((pan + 1) * Math.PI) / 4);
  for (let i = 0; i < len; i++) {
    const idx = startIdx + i;
    if (idx < 0 || idx >= TOTAL_SAMPLES) continue;
    const t = i / SAMPLE_RATE;
    const env = Math.min(1, t / 0.008) * Math.exp(-t * (2.6 + freq * 0.0012));
    const sig =
      (Math.sin(2 * Math.PI * freq * t) * 0.62 +
        Math.sin(2 * Math.PI * freq * 2 * t) * 0.24 * Math.exp(-t * 3.5) +
        Math.sin(2 * Math.PI * freq * 3 * t) * 0.1 * Math.exp(-t * 5.2)) *
      amp *
      env;
    left[idx] += sig * gL;
    right[idx] += sig * gR;
  }
}

function addOrchestralPad(left, right, startSec, durSec, midiNotes, amp, tension = 0) {
  const startIdx = Math.floor(startSec * SAMPLE_RATE);
  const len = Math.floor(durSec * SAMPLE_RATE);
  const freqs = midiNotes.map(midiToFreq);
  for (let i = 0; i < len; i++) {
    const idx = startIdx + i;
    if (idx < 0 || idx >= TOTAL_SAMPLES) continue;
    const t = i / SAMPLE_RATE;
    const attack = smoothstep(0, Math.min(2.6, durSec * 0.25), t);
    const release = 1 - smoothstep(durSec - Math.min(2.8, durSec * 0.25), durSec, t);
    const env = attack * release;
    let sumL = 0;
    let sumR = 0;
    for (let n = 0; n < freqs.length; n++) {
      const f = freqs[n];
      const vib = 1 + Math.sin(2 * Math.PI * (4.3 + n * 0.35) * t) * 0.0022;
      const ph = 2 * Math.PI * f * vib * t;
      const warm =
        Math.sin(ph) * 0.56 +
        Math.sin(ph * 2) * (0.2 + tension * 0.1) +
        Math.sin(ph * 3) * (0.06 + tension * 0.07);
      const det = Math.sin(2 * Math.PI * (f * 1.0035) * t) * 0.24;
      const pan = freqs.length > 1 ? -0.55 + (n / (freqs.length - 1)) * 1.1 : 0;
      sumL += (warm + det) * (0.5 - pan * 0.35);
      sumR += (warm - det * 0.6) * (0.5 + pan * 0.35);
    }
    const norm = (amp * env) / Math.max(1, freqs.length * 0.72);
    left[idx] += sumL * norm;
    right[idx] += sumR * norm;
  }
}

function addTimpaniPulse(left, right, startSec, freq, amp) {
  const startIdx = Math.floor(startSec * SAMPLE_RATE);
  const len = Math.floor(1.4 * SAMPLE_RATE);
  for (let i = 0; i < len; i++) {
    const idx = startIdx + i;
    if (idx < 0 || idx >= TOTAL_SAMPLES) continue;
    const t = i / SAMPLE_RATE;
    const pitchDrop = freq * (1 + 0.16 * Math.exp(-t * 14));
    const env = Math.min(1, t / 0.006) * Math.exp(-t * 3.1);
    const sig = (Math.sin(2 * Math.PI * pitchDrop * t) * 0.78 + Math.sin(2 * Math.PI * pitchDrop * 1.5 * t) * 0.22 * Math.exp(-t * 6)) * amp * env;
    left[idx] += sig * 0.72;
    right[idx] += sig * 0.68;
  }
}

function generateDocumentaryScoreMp3() {
  console.log('Synthesizing 240s POMPEII orchestral & Mediterranean documentary score...');
  const left = new Float32Array(TOTAL_SAMPLES);
  const right = new Float32Array(TOTAL_SAMPLES);

  // 8-sequence harmonic progression (D Dorian / D minor -> warm F major -> Vesuvian C# diminished / D pedal -> D major elegiac dawn)
  const chords = [
    // Seq 01 (0-30s): Mysterious, majestic Mediterranean reveal
    { s: 0, d: 10, notes: [50, 57, 62, 69], amp: 0.22, tension: 0.05 },
    { s: 10, d: 10, notes: [48, 55, 60, 67], amp: 0.22, tension: 0.05 },
    { s: 20, d: 10, notes: [45, 52, 57, 64], amp: 0.24, tension: 0.08 },
    // Seq 02 (30-60s): Intimate warm Roman domus
    { s: 30, d: 10, notes: [53, 60, 65, 69], amp: 0.21, tension: 0.02 },
    { s: 40, d: 10, notes: [50, 57, 62, 65], amp: 0.21, tension: 0.02 },
    { s: 50, d: 10, notes: [48, 55, 60, 64], amp: 0.22, tension: 0.04 },
    // Seq 03 (60-90s): Lively commercial streets & bakery
    { s: 60, d: 10, notes: [50, 57, 62, 66], amp: 0.23, tension: 0.06 },
    { s: 70, d: 10, notes: [55, 62, 67, 71], amp: 0.23, tension: 0.06 },
    { s: 80, d: 10, notes: [52, 59, 64, 67], amp: 0.22, tension: 0.08 },
    // Seq 04 (90-120s): Public baths, Forum & Amphitheatre
    { s: 90, d: 10, notes: [53, 60, 65, 72], amp: 0.24, tension: 0.08 },
    { s: 100, d: 10, notes: [55, 62, 67, 70], amp: 0.25, tension: 0.1 },
    { s: 110, d: 10, notes: [50, 57, 62, 69], amp: 0.24, tension: 0.12 },
    // Seq 05 (120-150s): Mount Vesuvius — geological tension rising
    { s: 120, d: 10, notes: [38, 45, 50, 57], amp: 0.25, tension: 0.28 },
    { s: 130, d: 10, notes: [38, 44, 50, 56], amp: 0.27, tension: 0.42 },
    { s: 140, d: 10, notes: [38, 45, 53, 58], amp: 0.29, tension: 0.55 },
    // Seq 06 (150-180s): The Plinian Eruption — dark dramatic orchestral swells
    { s: 150, d: 10, notes: [38, 45, 50, 53, 61], amp: 0.31, tension: 0.72 },
    { s: 160, d: 10, notes: [36, 43, 48, 51, 58], amp: 0.32, tension: 0.78 },
    { s: 170, d: 10, notes: [34, 41, 46, 50, 57], amp: 0.32, tension: 0.82 },
    // Seq 07 (180-210s): The City Buried — restrained solemn elegy
    { s: 180, d: 10, notes: [38, 45, 50, 53], amp: 0.29, tension: 0.65 },
    { s: 190, d: 10, notes: [34, 41, 46, 53], amp: 0.27, tension: 0.52 },
    { s: 200, d: 10, notes: [33, 40, 45, 52], amp: 0.25, tension: 0.38 },
    // Seq 08 (210-240s): Archaeological Rediscovery — reflective & luminous resolution
    { s: 210, d: 10, notes: [50, 57, 62, 65], amp: 0.23, tension: 0.1 },
    { s: 220, d: 10, notes: [48, 55, 60, 67], amp: 0.25, tension: 0.06 },
    { s: 230, d: 10, notes: [50, 57, 62, 66, 74], amp: 0.28, tension: 0.04 },
  ];

  for (const ch of chords) {
    addOrchestralPad(left, right, ch.s, ch.d + 1.4, ch.notes, ch.amp, ch.tension);
  }

  // Classical Mediterranean lyre / harp arpeggios during living city (0-120s) & rediscovery (210-238s)
  const harpScale = [62, 64, 65, 69, 72, 74, 76, 77];
  for (let sec = 1.0; sec < 119.5; sec += 0.625) {
    const step = Math.floor(sec / 0.625);
    const midi = harpScale[(step * 3 + (step % 4)) % harpScale.length];
    const amp = sec >= 60 && sec < 120 ? 0.1 : 0.085;
    addPluckedString(left, right, sec, midiToFreq(midi), 1.9, amp, Math.sin(step * 0.7) * 0.55);
  }
  for (let sec = 211.0; sec < 236.5; sec += 0.85) {
    const step = Math.floor((sec - 211) / 0.85);
    const midi = [62, 66, 69, 74, 76, 78][step % 6];
    addPluckedString(left, right, sec, midiToFreq(midi), 2.5, 0.095, Math.cos(step * 0.6) * 0.45);
  }

  // Deep restrained orchestral timpani / subterranean pulse during Vesuvius & Eruption (122-204s)
  for (let sec = 124; sec < 204; sec += sec < 150 ? 4.0 : sec < 180 ? 2.0 : 3.2) {
    const amp = sec < 150 ? 0.14 : sec < 180 ? 0.24 : 0.16;
    addTimpaniPulse(left, right, sec, sec < 165 ? 73.4 : 65.4, amp);
  }

  // Master fade in/out
  for (let i = 0; i < TOTAL_SAMPLES; i++) {
    const t = i / SAMPLE_RATE;
    const fade = smoothstep(0, 1.8, t) * (1 - smoothstep(236.5, 240.0, t));
    left[i] *= fade * 0.92;
    right[i] *= fade * 0.92;
  }

  const wavPath = path.join(TMP_DIR, 'score-pompeii.wav');
  const mp3Path = path.join(OUT_DIR, 'score-pompeii.mp3');
  writeStereoWav(wavPath, left, right);
  encodeMp3(wavPath, mp3Path, 'highpass=f=32,lowpass=f=15000,loudnorm=I=-18:TP=-2:LRA=11', '128k');
  console.log(`  -> score-pompeii.mp3 (${probeDurationMs(mp3Path)}ms, ${fs.statSync(mp3Path).size} bytes)`);
}

// ============================================================================
// 2. ENVIRONMENTAL SOUNDSCAPE (EXACTLY 240.000s)
//    Seq 01: Mediterranean breeze, distant birds, footsteps on basalt & market chatter
//    Seq 02: Quiet courtyard water trickle (impluvium) & gentle domestic hearth
//    Seq 03: Bakery wood-fired oven crackle, milling stone & busy commercial street
//    Seq 04: Public baths echoing water/steam & warm Forum/amphitheatre crowd
//    Seq 05: Deep sub-audible Vesuvian geological tremor & wind across slopes
//    Seq 06: Towering Plinian eruption roar, falling pumice pattering on terracotta roofs
//    Seq 07: Rushing pyroclastic density current wind surge & muffled ash blanket
//    Seq 08: Quiet modern Italian hillside wind, cicadas & gentle archaeologist trowel brush
// ============================================================================
function generateAmbienceMp3() {
  console.log('Synthesizing 240s POMPEII environmental & volcanic soundscape...');
  const left = new Float32Array(TOTAL_SAMPLES);
  const right = new Float32Array(TOTAL_SAMPLES);
  const rng = mulberry32(790824);

  let lpL = 0;
  let lpR = 0;
  let subL = 0;
  let subR = 0;
  let rumbleL = 0;
  let rumbleR = 0;

  for (let i = 0; i < TOTAL_SAMPLES; i++) {
    const t = i / SAMPLE_RATE;
    const w1 = rng() * 2 - 1;
    const w2 = rng() * 2 - 1;

    lpL = lpL * 0.96 + w1 * 0.04;
    lpR = lpR * 0.96 + w2 * 0.04;
    subL = subL * 0.994 + w1 * 0.006;
    subR = subR * 0.994 + w2 * 0.006;
    rumbleL = rumbleL * 0.9985 + w1 * 0.0015;
    rumbleR = rumbleR * 0.9985 + w2 * 0.0015;

    let sL = 0;
    let sR = 0;

    // Gentle Mediterranean air throughout living city & modern site
    const calmAir =
      (1 - smoothstep(145, 155, t)) * 0.14 +
      smoothstep(208, 216, t) * 0.16;
    sL += lpL * calmAir;
    sR += lpR * calmAir;

    // Seq 01-04 (0-120s): Warm sunlit street life, fountains, baths water shimmer
    if (t < 120) {
      const env = smoothstep(0, 2, t) * (1 - smoothstep(116, 120, t));
      const waterZone =
        smoothstep(30, 34, t) * (1 - smoothstep(57, 60, t)) * 0.22 +
        smoothstep(94, 98, t) * (1 - smoothstep(112, 116, t)) * 0.28;
      const water = (w1 - lpL) * 0.14 * waterZone;
      const marketMurmur = subL * (0.28 + 0.12 * Math.sin(t * 0.8)) * (t < 30 || (t >= 60 && t < 120) ? 1 : 0.3);
      sL += (water + marketMurmur) * env;
      sR += ((w2 - lpR) * 0.14 * waterZone + subR * 0.28 * (t < 30 || (t >= 60 && t < 120) ? 1 : 0.3)) * env;

      // Subtle birdsong chirps in Seq 01 & Seq 02 morning light
      if (t < 58 && rng() < 0.00008) {
        const bFreq = 2600 + rng() * 1400;
        const bLen = Math.floor(0.09 * SAMPLE_RATE);
        for (let k = 0; k < bLen && i + k < TOTAL_SAMPLES; k++) {
          const bt = k / SAMPLE_RATE;
          const be = Math.sin((k / bLen) * Math.PI) * 0.035;
          const chir = Math.sin(2 * Math.PI * (bFreq + bt * 1800) * bt) * be;
          left[i + k] += chir * 0.8;
          right[i + k] += chir * 0.5;
        }
      }
    }

    // Seq 05 (120-150s): Deep geological tremor beneath Vesuvius
    if (t >= 118 && t < 154) {
      const geoEnv = smoothstep(118, 132, t) * (1 - smoothstep(149, 154, t));
      const tremor = Math.sin(2 * Math.PI * (34 + Math.sin(t * 0.7) * 5) * t) * 0.11 + rumbleL * 3.2;
      sL += tremor * geoEnv * 0.36;
      sR += (Math.sin(2 * Math.PI * 36 * t) * 0.11 + rumbleR * 3.2) * geoEnv * 0.36;
    }

    // Seq 06-07 (150-210s): Plinian eruption roar, pumice patter on roofs, PDC wind surge
    if (t >= 149 && t < 212) {
      const erupEnv = smoothstep(149, 155, t) * (1 - smoothstep(205, 212, t));
      const roarL = rumbleL * 5.8 + subL * 1.45;
      const roarR = rumbleR * 5.8 + subR * 1.45;
      // Distinct PDC rushing wind intensity in Seq 07 (180-206s)
      const pdcBoost = smoothstep(180, 188, t) * (1 - smoothstep(202, 209, t)) * 0.65;
      sL += (roarL * (0.42 + pdcBoost) + lpL * (0.22 + pdcBoost * 0.35)) * erupEnv;
      sR += (roarR * (0.42 + pdcBoost) + lpR * (0.22 + pdcBoost * 0.35)) * erupEnv;

      // Crisp falling pumice lapilli impacts on terracotta tiles (Seq 06: 155-186s)
      if (t >= 155 && t < 186 && rng() < 0.0014) {
        const tapLen = Math.floor(0.025 * SAMPLE_RATE);
        const fTap = 620 + rng() * 900;
        const pPan = rng();
        for (let k = 0; k < tapLen && i + k < TOTAL_SAMPLES; k++) {
          const kt = k / SAMPLE_RATE;
          const tap = Math.sin(2 * Math.PI * fTap * kt) * Math.exp(-kt * 140) * 0.065;
          left[i + k] += tap * (1 - pPan);
          right[i + k] += tap * pPan;
        }
      }
    }

    // Seq 08 (210-240s): Serene sunlit archaeological site breeze & soft brush/trowel texture
    if (t >= 209) {
      const modEnv = smoothstep(209, 214, t) * (1 - smoothstep(237, 240, t));
      sL += (lpL * 0.24 + subL * 0.12) * modEnv;
      sR += (lpR * 0.24 + subR * 0.12) * modEnv;
    }

    const masterFade = smoothstep(0, 1.5, t) * (1 - smoothstep(237.0, 240.0, t));
    left[i] += sL * masterFade;
    right[i] += sR * masterFade;
  }

  const wavPath = path.join(TMP_DIR, 'sfx-pompeii-ambience.wav');
  const mp3Path = path.join(OUT_DIR, 'sfx-pompeii-ambience.mp3');
  writeStereoWav(wavPath, left, right);
  encodeMp3(wavPath, mp3Path, 'highpass=f=28,lowpass=f=14000,loudnorm=I=-21:TP=-2:LRA=12', '128k');
  console.log(`  -> sfx-pompeii-ambience.mp3 (${probeDurationMs(mp3Path)}ms, ${fs.statSync(mp3Path).size} bytes)`);
}

// ============================================================================
// 3. EXACT VERBATIM DOCUMENTARY NARRATION (8 SEQUENCES VIA GEMINI TTS)
// ============================================================================
const DOCUMENTARY_NARRATION_SEGMENTS = [
  {
    id: 'vo-seq-01',
    sequence: 1,
    tone: 'Warm, cinematic BBC historical documentary opening, poised and inviting, crisp pronunciation of Pompeii and Mount Vesuvius',
    text: 'Nearly two thousand years ago, Pompeii was a thriving Roman town near the Bay of Naples. Its streets were filled with merchants, craftsmen, families and travellers. Shops opened, food was prepared and business continued beneath the distant presence of Mount Vesuvius. For its inhabitants, this was simply another day in a familiar world.',
  },
  {
    id: 'vo-seq-02',
    sequence: 2,
    tone: 'Intimate, observant historical documentary narrator touring an ancient Roman home with clarity and human warmth',
    text: "Behind Pompeii's painted walls were homes designed around family life, comfort and social status. Some contained elaborate courtyards, decorative paintings and carefully arranged reception spaces. Others were considerably simpler. Kitchens, storage rooms and dining areas supported the routines of everyday life. These homes reveal how Romans organised their domestic world.",
  },
  {
    id: 'vo-seq-03',
    sequence: 3,
    tone: 'Engaging, grounded BBC documentary narration conveying the lively commercial rhythm of a Roman market town',
    text: "Pompeii's economy depended on thousands of everyday transactions. Bakers prepared bread, merchants sold goods, workshops produced useful objects and taverns served customers. Archaeologists have uncovered ovens, storage containers, shop counters and other evidence of commercial activity. The city was not simply a residential settlement. It was a busy economic environment.",
  },
  {
    id: 'vo-seq-04',
    sequence: 4,
    tone: 'Measured, vivid classical historian tone describing Roman civic life, Forum gatherings, public baths, and amphitheatre',
    text: 'Life in Pompeii extended beyond the home and workplace. Public spaces were essential to social interaction. Residents gathered in the Forum, visited public baths, attended performances and participated in community activities. These environments were central to Roman urban life, bringing together people from different backgrounds within the same city.',
  },
  {
    id: 'vo-seq-05',
    sequence: 5,
    tone: 'Quietly ominous, scientifically authoritative BBC science & history documentary delivery introducing Mount Vesuvius',
    text: 'Above Pompeii stood Mount Vesuvius, a volcano whose geological history was not fully understood by the people living nearby. Beneath the mountain, volcanic processes were capable of producing a catastrophic eruption. The city continued its routines, unaware of the scale of the geological event that would soon transform its future.',
  },
  {
    id: 'vo-seq-06',
    sequence: 6,
    tone: 'Urgent yet controlled, serious volcanological documentary delivery describing the escalating Plinian eruption',
    text: 'Then Vesuvius erupted. An enormous column of volcanic material rose into the atmosphere, while pumice and ash began falling across the surrounding settlements. Visibility deteriorated, roofs accumulated heavy deposits and conditions became increasingly dangerous. The eruption was not a single moment of destruction. It unfolded through changing phases that transformed the entire region.',
  },
  {
    id: 'vo-seq-07',
    sequence: 7,
    tone: 'Solemn, dignified, restrained BBC documentary narration explaining pyroclastic density currents with human gravity',
    text: 'As the eruption progressed, deadly pyroclastic density currents devastated Pompeii and nearby settlements. These rapidly moving mixtures of hot gas, ash and volcanic material were among the most destructive hazards of the disaster. Buildings were buried, structures collapsed and the familiar city was transformed. Pompeii disappeared beneath layers of volcanic deposits.',
  },
  {
    id: 'vo-seq-08',
    sequence: 8,
    tone: 'Reflective, resonant, inspiring final documentary narration celebrating archaeological rediscovery and enduring human memory',
    text: 'Centuries later, excavations began revealing a remarkable archaeological record. Streets, buildings, paintings, objects and traces of everyday life emerged from the volcanic deposits. Pompeii became one of the most important windows into the Roman world. Its story is not only about a city destroyed by a volcano. It is about ordinary human life preserved for generations to rediscover.',
  },
];

async function generateVoiceWithInteractionsTTS(ai, seg, model) {
  const prompt = `Read the following historical documentary narration verbatim with zero extra words, crisp British-English documentary authority, and clear pronunciation of Pompeii, Vesuvius, and pyroclastic. Delivery style: ${seg.tone}.\n\n${seg.text}`;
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
                text: `You are a prestigious BBC historical documentary narrator. Read the user's exact text verbatim with zero added words, warm authority, and crisp pronunciation of Pompeii, Vesuvius, and pyroclastic. Style: ${seg.tone}`,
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

  console.log('Generating 8 BBC historical documentary narration tracks for POMPEII via Gemini TTS...');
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
  if (!fs.existsSync(path.join(OUT_DIR, 'score-pompeii.mp3'))) {
    generateDocumentaryScoreMp3();
  }
  if (!fs.existsSync(path.join(OUT_DIR, 'sfx-pompeii-ambience.mp3'))) {
    generateAmbienceMp3();
  }
  await generateDocumentaryNarration();

  console.log('\n=== POMPEII: THE CITY THAT TIME FORGOT — AUDIO MANIFEST ===');
  const files = fs.readdirSync(OUT_DIR).sort();
  for (const f of files) {
    const full = path.join(OUT_DIR, f);
    console.log(`  - ${f}: ${probeDurationMs(full)}ms (${fs.statSync(full).size} bytes)`);
  }

  fs.rmSync(TMP_DIR, { recursive: true, force: true });
}

main().catch(err => {
  console.error('Failed generating POMPEII audio:', err);
  process.exit(1);
});
