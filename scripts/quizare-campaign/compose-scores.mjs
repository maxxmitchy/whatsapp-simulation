import fs from 'fs';
import path from 'path';
import { execFileSync } from 'child_process';
import { CAMPAIGN_FILMS } from './campaign-manifest.mjs';

const WORK_DIR = path.resolve('.tmp-quizare-audio');
const SAMPLE_RATE = 48000;

function midiToHz(midi) {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function createStereoBuffers(durationSec) {
  const len = Math.floor(durationSec * SAMPLE_RATE);
  return {
    len,
    L: new Float32Array(len),
    R: new Float32Array(len),
  };
}

function addStereo(buf, startSec, durSec, pan, gain, sampleFn) {
  const startIdx = Math.max(0, Math.floor(startSec * SAMPLE_RATE));
  const endIdx = Math.min(buf.len, Math.floor((startSec + durSec) * SAMPLE_RATE));
  const p = clamp(pan, -1, 1);
  const gL = gain * Math.cos(((p + 1) * Math.PI) / 4);
  const gR = gain * Math.sin(((p + 1) * Math.PI) / 4);
  for (let i = startIdx; i < endIdx; i++) {
    const t = (i - startIdx) / SAMPLE_RATE;
    const s = sampleFn(t, durSec);
    buf.L[i] += s * gL;
    buf.R[i] += s * gR;
  }
}

// Warm felt piano voice (fundamental + soft harmonics + gentle hammer transient)
function playFeltPiano(buf, startSec, midi, durSec, vel = 0.2, pan = 0) {
  const f = midiToHz(midi);
  addStereo(buf, startSec, durSec, pan, vel, (t, d) => {
    const atk = Math.min(1, t / 0.014);
    const rel = t > d - 0.35 ? Math.max(0, (d - t) / 0.35) : 1;
    const decay = Math.exp(-t * 1.45);
    const h1 = Math.sin(2 * Math.PI * f * t);
    const h2 = 0.32 * Math.sin(2 * Math.PI * f * 2 * t) * Math.exp(-t * 2.4);
    const h3 = 0.11 * Math.sin(2 * Math.PI * f * 3 * t) * Math.exp(-t * 4.2);
    const hammer = 0.06 * Math.sin(2 * Math.PI * (f * 6.1) * t) * Math.exp(-t * 45);
    return (h1 + h2 + h3 + hammer) * atk * decay * rel;
  });
}

// Lush orchestral string / ambient pad chord with warm slow chorus detune
function playWarmPad(buf, startSec, midis, durSec, vel = 0.09) {
  midis.forEach((m, idx) => {
    const f = midiToHz(m);
    const pan = ((idx / Math.max(1, midis.length - 1)) * 2 - 1) * 0.55;
    const detune = (idx % 2 === 0 ? 1 : -1) * 0.0028;
    addStereo(buf, startSec, durSec, pan, vel, (t, d) => {
      const atk = Math.min(1, t / 1.4);
      const rel = t > d - 1.6 ? Math.max(0, (d - t) / 1.6) : 1;
      const env = Math.sin((atk * Math.PI) / 2) * Math.sin((rel * Math.PI) / 2);
      const vib = 1 + 0.0018 * Math.sin(2 * Math.PI * 3.8 * t);
      const s1 = Math.sin(2 * Math.PI * f * vib * t);
      const s2 = 0.45 * Math.sin(2 * Math.PI * f * (1 + detune) * t + 0.7);
      const s3 = 0.18 * Math.sin(2 * Math.PI * f * 2 * t) * (0.4 + 0.6 * atk);
      return (s1 + s2 + s3) * env * 0.62;
    });
  });
}

// Deep bowed cello / sub warmth
function playCelloBass(buf, startSec, midi, durSec, vel = 0.16) {
  const f = midiToHz(midi);
  addStereo(buf, startSec, durSec, -0.08, vel, (t, d) => {
    const atk = Math.min(1, t / 0.45);
    const rel = t > d - 0.6 ? Math.max(0, (d - t) / 0.6) : 1;
    const s1 = Math.sin(2 * Math.PI * f * t);
    const s2 = 0.38 * Math.sin(2 * Math.PI * f * 2 * t);
    const s3 = 0.14 * Math.sin(2 * Math.PI * f * 3 * t);
    return (s1 + s2 + s3) * atk * rel * 0.68;
  });
}

// Crisp modern marimba / plucked glass synth (Film 2 & Film 3 rhythmic precision)
function playPluck(buf, startSec, midi, durSec, vel = 0.14, pan = 0) {
  const f = midiToHz(midi);
  addStereo(buf, startSec, durSec, pan, vel, (t) => {
    const atk = Math.min(1, t / 0.004);
    const env = Math.exp(-t * 7.5);
    const s1 = Math.sin(2 * Math.PI * f * t);
    const s2 = 0.25 * Math.sin(2 * Math.PI * f * 4 * t) * Math.exp(-t * 22);
    return (s1 + s2) * atk * env;
  });
}

// Subtle warm cinematic kick / heartbeat pulse
function playSoftPulseKick(buf, startSec, vel = 0.18) {
  addStereo(buf, startSec, 0.28, 0, vel, (t) => {
    const freq = 46 + 95 * Math.exp(-t * 26);
    const env = Math.exp(-t * 11);
    return Math.sin(2 * Math.PI * freq * t) * env;
  });
}

// Tasteful muted rim/tick percussion or UI click
function playTactileClick(buf, startSec, freq = 1480, vel = 0.08, pan = 0) {
  addStereo(buf, startSec, 0.055, pan, vel, (t) => {
    const env = Math.exp(-t * 85);
    return (Math.sin(2 * Math.PI * freq * t) + 0.4 * Math.sin(2 * Math.PI * freq * 1.5 * t)) * env;
  });
}

// Subtle countdown clock tick (precise, intelligent, non-jarring)
function playCountdownTick(buf, startSec, accent = false) {
  playTactileClick(buf, startSec, accent ? 1920 : 1380, accent ? 0.11 : 0.075, accent ? 0.15 : -0.15);
}

// Harmonic glass verification chime (for verified standings / brand reveal)
function playHarmonicChime(buf, startSec, midis, vel = 0.12) {
  midis.forEach((m, i) => {
    const f = midiToHz(m);
    const pan = (i - (midis.length - 1) / 2) * 0.25;
    addStereo(buf, startSec + i * 0.07, 2.8, pan, vel, (t) => {
      const atk = Math.min(1, t / 0.01);
      const env = Math.exp(-t * 1.4);
      return (Math.sin(2 * Math.PI * f * t) + 0.2 * Math.sin(2 * Math.PI * f * 2.002 * t)) * atk * env;
    });
  });
}

// Cinematic shimmer swell riser into major transition
function playRiserSwell(buf, startSec, durSec, baseMidi = 62, vel = 0.085) {
  const f = midiToHz(baseMidi);
  addStereo(buf, startSec, durSec, 0, vel, (t, d) => {
    const p = t / d;
    const env = Math.pow(p, 2.4) * (t > d - 0.12 ? (d - t) / 0.12 : 1);
    const s = Math.sin(2 * Math.PI * f * (1 + 0.02 * p) * t) + 0.5 * Math.sin(2 * Math.PI * f * 1.5 * t);
    return s * env;
  });
}

// Simple algorithmic stereo studio reverb (multi-tap diffused delay network)
function applyStudioReverb(buf, wet = 0.24) {
  const delaysL = [0.029, 0.043, 0.067, 0.109, 0.163, 0.237];
  const delaysR = [0.031, 0.047, 0.071, 0.113, 0.173, 0.251];
  const gains = [0.42, 0.34, 0.28, 0.21, 0.15, 0.10];
  const outL = new Float32Array(buf.len);
  const outR = new Float32Array(buf.len);
  for (let i = 0; i < buf.len; i++) {
    let rL = 0;
    let rR = 0;
    for (let k = 0; k < delaysL.length; k++) {
      const idxL = i - Math.floor(delaysL[k] * SAMPLE_RATE);
      const idxR = i - Math.floor(delaysR[k] * SAMPLE_RATE);
      if (idxL >= 0) rL += buf.L[idxL] * gains[k];
      if (idxR >= 0) rR += buf.R[idxR] * gains[k];
    }
    outL[i] = buf.L[i] * (1 - wet * 0.35) + rL * wet;
    outR[i] = buf.R[i] * (1 - wet * 0.35) + rR * wet;
  }
  buf.L = outL;
  buf.R = outR;
}

function writeWav(buf, outPath) {
  // Soft master limiting and 1.2s end fade-out for clean broadcast tail
  const fadeSamples = Math.floor(1.8 * SAMPLE_RATE);
  for (let i = 0; i < buf.len; i++) {
    let fade = 1;
    if (i > buf.len - fadeSamples) {
      fade = Math.max(0, (buf.len - i) / fadeSamples);
    }
    buf.L[i] = Math.tanh(buf.L[i] * fade * 0.92);
    buf.R[i] = Math.tanh(buf.R[i] * fade * 0.92);
  }

  const numChannels = 2;
  const bitsPerSample = 16;
  const dataSize = buf.len * numChannels * 2;
  const header = Buffer.alloc(44);
  header.write('RIFF', 0);
  header.writeUInt32LE(36 + dataSize, 4);
  header.write('WAVE', 8);
  header.write('fmt ', 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(numChannels, 22);
  header.writeUInt32LE(SAMPLE_RATE, 24);
  header.writeUInt32LE(SAMPLE_RATE * numChannels * (bitsPerSample / 8), 28);
  header.writeUInt16LE(numChannels * (bitsPerSample / 8), 32);
  header.writeUInt16LE(bitsPerSample, 34);
  header.write('data', 36);
  header.writeUInt32LE(dataSize, 40);

  const pcm = Buffer.alloc(dataSize);
  let offset = 0;
  for (let i = 0; i < buf.len; i++) {
    const sL = Math.max(-32768, Math.min(32767, Math.round(buf.L[i] * 32767)));
    const sR = Math.max(-32768, Math.min(32767, Math.round(buf.R[i] * 32767)));
    pcm.writeInt16LE(sL, offset);
    pcm.writeInt16LE(sR, offset + 2);
    offset += 4;
  }
  fs.writeFileSync(outPath, Buffer.concat([header, pcm]));
}

// FILM 01: Emotional, atmospheric, cinematic — D Major / B Minor @ 72 BPM
function composeFilm01() {
  const buf = createStereoBuffers(120);
  const beat = 60 / 72; // 0.8333s
  const bar = beat * 4; // 3.3333s

  // Chord progression: Bm9 -> Gmaj7 -> Dmaj9 -> Aadd9
  const prog = [
    { bass: 47, pad: [59, 62, 66, 69, 73], arp: [62, 66, 69, 73, 74, 73] },
    { bass: 43, pad: [55, 59, 62, 66, 71], arp: [59, 62, 66, 71, 74, 71] },
    { bass: 50, pad: [57, 62, 66, 69, 76], arp: [62, 66, 69, 74, 76, 74] },
    { bass: 45, pad: [57, 61, 64, 69, 73], arp: [61, 64, 69, 73, 76, 73] },
  ];

  const totalBars = Math.floor(118 / bar);
  for (let b = 0; b < totalBars; b++) {
    const t = b * bar;
    const ch = prog[b % prog.length];

    // Act 1 (0-35s): Intimate solo felt piano + airy whisper pad
    const intensity =
      t < 15 ? 0.35 :
      t < 35 ? 0.52 :
      t < 55 ? 0.68 :
      t < 80 ? 0.85 :
      t < 104 ? 1.0 : 0.45;

    playWarmPad(buf, t, ch.pad, bar + 0.8, 0.055 * intensity);

    // Sparse felt piano melody notes
    playFeltPiano(buf, t, ch.arp[0], bar * 0.9, 0.14 * intensity, -0.2);
    playFeltPiano(buf, t + beat * 1.5, ch.arp[2], bar * 0.7, 0.11 * intensity, 0.18);
    if (t >= 10 && t < 110) {
      playFeltPiano(buf, t + beat * 2.5, ch.arp[3], bar * 0.6, 0.10 * intensity, 0.25);
    }

    // Warm cello enters at 16s
    if (t >= 16 && t < 112) {
      playCelloBass(buf, t, ch.bass, bar + 0.2, 0.13 * intensity);
    }

    // Subtle harmonic pulse builds from 52s to 102s
    if (t >= 52 && t < 104) {
      for (let step = 0; step < 8; step++) {
        const st = t + step * (beat / 2);
        const note = ch.arp[step % ch.arp.length];
        playPluck(buf, st, note + 12, 0.35, 0.045 * intensity, step % 2 === 0 ? -0.35 : 0.35);
      }
      playSoftPulseKick(buf, t, 0.11 * intensity);
      playSoftPulseKick(buf, t + beat * 2, 0.08 * intensity);
    }
  }

  // Signature cinematic swells & harmonic reveals
  playHarmonicChime(buf, 1.5, [62, 69, 74], 0.09); // Opening question shimmer
  playRiserSwell(buf, 52.0, 3.6, 62, 0.075);
  playRiserSwell(buf, 78.2, 4.2, 66, 0.105);
  // 82.4s: QUIZARE Brand Reveal grand harmonic bloom
  playWarmPad(buf, 82.4, [50, 57, 62, 66, 69, 74, 78], 8.5, 0.09);
  playHarmonicChime(buf, 82.5, [62, 66, 69, 74, 78], 0.13);
  // Final resolving Dmaj9 piano chord
  playFeltPiano(buf, 111.5, 50, 7.5, 0.14, 0);
  playFeltPiano(buf, 111.55, 62, 7.5, 0.13, -0.15);
  playFeltPiano(buf, 111.6, 66, 7.5, 0.12, 0.15);
  playFeltPiano(buf, 111.65, 69, 7.5, 0.11, 0.25);

  applyStudioReverb(buf, 0.30);
  return buf;
}

// FILM 02: Modern, precise, energetic — F Major / D Minor @ 104 BPM + tactile UI SFX & countdown ticks
function composeFilm02() {
  const buf = createStereoBuffers(120);
  const beat = 60 / 104; // 0.5769s
  const bar = beat * 4; // 2.3077s

  const prog = [
    { bass: 41, pad: [53, 57, 60, 64], arp: [65, 69, 72, 76, 72, 69, 74, 72] }, // Fmaj7
    { bass: 38, pad: [50, 57, 60, 64], arp: [62, 65, 69, 72, 69, 65, 72, 69] }, // Dm9
    { bass: 46, pad: [58, 62, 65, 69], arp: [62, 65, 70, 74, 70, 65, 72, 69] }, // Bbmaj7
    { bass: 48, pad: [55, 60, 64, 67], arp: [64, 67, 72, 76, 72, 67, 74, 72] }, // C6
  ];

  const totalBars = Math.floor(117 / bar);
  for (let b = 0; b < totalBars; b++) {
    const t = b * bar;
    const ch = prog[b % prog.length];
    const inArena = t >= 60 && t < 82;
    const intensity = t < 8 ? 0.5 : t < 58 ? 0.78 : inArena ? 0.92 : t < 108 ? 0.85 : 0.45;

    playWarmPad(buf, t, ch.pad, bar + 0.4, 0.042 * intensity);
    playCelloBass(buf, t, ch.bass, bar * 0.9, 0.12 * intensity);

    // Crisp modern marimba/pluck groove
    if (t >= 3 && t < 112) {
      for (let s = 0; s < 8; s++) {
        if (s === 0 || s === 2 || s === 3 || s === 5 || s === 6) {
          const st = t + s * (beat / 2);
          const pan = s % 2 === 0 ? -0.3 : 0.3;
          playPluck(buf, st, ch.arp[s], 0.28, 0.075 * intensity, pan);
        }
      }
      playSoftPulseKick(buf, t, 0.13 * intensity);
      playSoftPulseKick(buf, t + beat * 2, 0.10 * intensity);
      playTactileClick(buf, t + beat, 1850, 0.032 * intensity, 0.25);
      playTactileClick(buf, t + beat * 3, 1850, 0.032 * intensity, -0.25);
    }
  }

  // Authentic tactile UI clicks synced to Film 02 screen transitions
  const uiClicks = [14.2, 23.0, 29.0, 34.0, 41.0, 46.5, 52.8, 59.0, 93.0, 100.5];
  for (const tc of uiClicks) {
    playTactileClick(buf, tc, 1620, 0.09, 0.1);
    playTactileClick(buf, tc + 0.08, 2180, 0.06, -0.1);
  }

  // Independent Review Verified Chime (54.5s)
  playHarmonicChime(buf, 54.5, [65, 69, 72, 77], 0.11);

  // Timed Challenge Countdown Ticks (64.0s to 79.0s — 1 tick per second!)
  for (let sec = 64; sec <= 78; sec++) {
    playCountdownTick(buf, sec, sec >= 74);
  }

  // Server-authoritative Verified Standings Chime (81.5s)
  playRiserSwell(buf, 78.2, 3.0, 65, 0.085);
  playHarmonicChime(buf, 81.4, [65, 72, 77, 81], 0.13);

  // Clean closing chord (113.5s)
  playFeltPiano(buf, 113.5, 53, 5.5, 0.14, 0);
  playFeltPiano(buf, 113.55, 65, 5.5, 0.13, -0.15);
  playFeltPiano(buf, 113.6, 69, 5.5, 0.12, 0.15);
  playFeltPiano(buf, 113.65, 72, 5.5, 0.11, 0.25);

  applyStudioReverb(buf, 0.20);
  return buf;
}

// FILM 03: Energetic, rhythmic, anthemic — A Minor -> C Major lift @ 116 BPM
function composeFilm03() {
  const buf = createStereoBuffers(120);
  const beat = 60 / 116; // 0.5172s
  const bar = beat * 4; // 2.0690s

  // First half: focused determination (Am - F - C - G); Second half (from 56s): soaring anthemic (F - G - Am - C)
  const progA = [
    { bass: 45, pad: [57, 60, 64, 67], arp: [69, 72, 76, 72, 69, 72, 79, 76] }, // Am7
    { bass: 41, pad: [53, 57, 60, 64], arp: [65, 69, 72, 69, 65, 69, 76, 72] }, // Fmaj7
    { bass: 48, pad: [55, 60, 64, 67], arp: [67, 72, 76, 72, 67, 72, 79, 76] }, // C
    { bass: 43, pad: [55, 59, 62, 67], arp: [67, 71, 74, 71, 67, 71, 79, 74] }, // G
  ];

  const totalBars = Math.floor(117 / bar);
  for (let b = 0; b < totalBars; b++) {
    const t = b * bar;
    const ch = progA[b % progA.length];
    const intensity =
      t < 15 ? 0.48 :
      t < 32 ? 0.68 :
      t < 55 ? 0.85 :
      t < 86 ? 0.98 :
      t < 108 ? 1.0 : 0.5;

    playWarmPad(buf, t, ch.pad, bar + 0.5, 0.055 * intensity);
    playCelloBass(buf, t, ch.bass, bar * 0.95, 0.14 * intensity);

    // Determined piano accents
    playFeltPiano(buf, t, ch.arp[0], bar * 0.8, 0.13 * intensity, -0.2);
    if (t >= 16 && t < 110) {
      playFeltPiano(buf, t + beat * 2, ch.arp[2], bar * 0.65, 0.11 * intensity, 0.22);
    }

    // Driving modern pulse & energetic arpeggio
    if (t >= 22 && t < 109) {
      for (let s = 0; s < 8; s++) {
        const st = t + s * (beat / 2);
        playPluck(buf, st, ch.arp[s], 0.24, 0.072 * intensity, s % 2 === 0 ? -0.35 : 0.35);
      }
      playSoftPulseKick(buf, t, 0.16 * intensity);
      playSoftPulseKick(buf, t + beat * 1.5, 0.09 * intensity);
      playSoftPulseKick(buf, t + beat * 2, 0.14 * intensity);
      playTactileClick(buf, t + beat, 1950, 0.045 * intensity, 0.22);
      playTactileClick(buf, t + beat * 3, 1950, 0.045 * intensity, -0.22);
    }
  }

  // Countdown tension pulses (33s to 44s & 74s to 83s)
  for (let sec = 33; sec <= 43; sec++) {
    playCountdownTick(buf, sec, sec >= 40);
  }
  for (let sec = 74; sec <= 82; sec++) {
    playCountdownTick(buf, sec, sec >= 79);
  }

  // Anthemic climax risers & harmonic breakthroughs
  playRiserSwell(buf, 52.0, 3.6, 60, 0.095);
  playHarmonicChime(buf, 55.6, [60, 64, 67, 72], 0.12);
  playRiserSwell(buf, 92.0, 4.2, 64, 0.11);
  playWarmPad(buf, 96.2, [48, 55, 60, 64, 67, 72, 76], 9.0, 0.095);
  playHarmonicChime(buf, 103.4, [60, 67, 72, 76, 79], 0.14);

  // Clean uplifting Cmaj9 final chord
  playFeltPiano(buf, 111.5, 48, 7.5, 0.15, 0);
  playFeltPiano(buf, 111.55, 60, 7.5, 0.14, -0.15);
  playFeltPiano(buf, 111.6, 64, 7.5, 0.13, 0.15);
  playFeltPiano(buf, 111.65, 67, 7.5, 0.12, 0.25);

  applyStudioReverb(buf, 0.24);
  return buf;
}

const composers = {
  'film-01-a-new-era-of-knowledge': composeFilm01,
  'film-02-inside-quizare': composeFilm02,
  'film-03-your-knowledge-your-moment': composeFilm03,
};

function applyVoiceoverDucking(buf, timingsPath) {
  if (!fs.existsSync(timingsPath)) return;
  const { cues } = JSON.parse(fs.readFileSync(timingsPath, 'utf8'));
  const duckGain = 0.44; // ~ -7.1 dB smooth ducking under dialogue
  const attack = 0.24;
  const release = 0.42;
  for (let i = 0; i < buf.len; i++) {
    const t = i / SAMPLE_RATE;
    let gain = 1.0;
    for (let c = 0; c < cues.length; c++) {
      const cue = cues[c];
      const s = cue.startSec - attack;
      const e = cue.endSec + release;
      if (t >= s && t <= e) {
        let local = duckGain;
        if (t < cue.startSec) {
          const p = (t - s) / attack;
          local = 1.0 - (1.0 - duckGain) * (0.5 - 0.5 * Math.cos(Math.PI * p));
        } else if (t > cue.endSec) {
          const p = (t - cue.endSec) / release;
          local = duckGain + (1.0 - duckGain) * (0.5 - 0.5 * Math.cos(Math.PI * p));
        }
        if (local < gain) gain = local;
      }
    }
    buf.L[i] *= gain;
    buf.R[i] *= gain;
  }
}

for (const film of CAMPAIGN_FILMS) {
  const filmDir = path.join(WORK_DIR, film.slug);
  fs.mkdirSync(filmDir, { recursive: true });
  const scorePath = path.join(filmDir, 'score_raw.wav');
  const voPath = path.join(filmDir, 'voiceover_master.wav');
  const timingsPath = path.join(filmDir, 'timings.json');
  const finalMixPath = path.join(filmDir, 'final_mix_stereo.wav');

  console.log(`[Score] Composing original 120s stereo score for ${film.slug}...`);
  const buf = composers[film.slug]();
  applyVoiceoverDucking(buf, timingsPath);
  writeWav(buf, scorePath);

  console.log(`[Mix] Mixing broadcast stereo master (-14 LUFS) for ${film.slug}...`);
  execFileSync(
    'ffmpeg',
    [
      '-y',
      '-i', scorePath,
      '-i', voPath,
      '-filter_complex',
      '[0:a]volume=0.58[mus];[1:a]volume=1.08[vo];[mus][vo]amix=inputs=2:duration=first:normalize=0,loudnorm=I=-14:TP=-1.5:LRA=11[out]',
      '-map', '[out]',
      '-t', String(film.durationSec),
      '-ar', '48000',
      '-ac', '2',
      '-c:a', 'pcm_s16le',
      finalMixPath,
    ],
    { stdio: 'pipe' }
  );
  console.log(`[Mix] Ready: ${finalMixPath}`);
}
console.log('\nAll three broadcast stereo mixes ready.');
