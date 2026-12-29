import type {
  CompiledPrankTimeline,
  ScheduledSfxEvent,
  ScheduledSfxKind,
  ScheduledVoiceoverEvent,
} from './prankTimeline';
import { DEFAULT_PRANK_VOICEOVER, type PrankMusicMood } from './prankTypes';

function createNoiseBuffer(ctx: BaseAudioContext, durationSec = 0.55): AudioBuffer {
  const sampleRate = ctx.sampleRate;
  const length = Math.max(1, Math.floor(sampleRate * durationSec));
  const buffer = ctx.createBuffer(1, length, sampleRate);
  const data = buffer.getChannelData(0);
  // Deterministic PRNG noise so offline exports are repeatable
  let seed = 0x51a7c3d1;
  for (let i = 0; i < length; i += 1) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    data[i] = (seed / 0xffffffff) * 2 - 1;
  }
  return buffer;
}

function base64DataUrlToArrayBuffer(dataUrl: string): ArrayBuffer | null {
  const commaIdx = dataUrl.indexOf(',');
  if (commaIdx === -1) return null;
  const base64 = dataUrl.slice(commaIdx + 1);
  if (typeof atob === 'function') {
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes.buffer;
  }
  return null;
}

async function decodeVoiceoverClipBuffer(
  ctx: BaseAudioContext,
  audioUrl: string,
): Promise<AudioBuffer | null> {
  try {
    let rawBuffer: ArrayBuffer | null = null;
    if (audioUrl.startsWith('data:')) {
      rawBuffer = base64DataUrlToArrayBuffer(audioUrl);
    } else if (typeof fetch === 'function') {
      const resp = await fetch(audioUrl);
      if (resp.ok) {
        rawBuffer = await resp.arrayBuffer();
      }
    }
    if (!rawBuffer || rawBuffer.byteLength < 44) return null;
    return await ctx.decodeAudioData(rawBuffer.slice(0));
  } catch {
    return null;
  }
}

export function scheduleSfxOnContext(
  ctx: BaseAudioContext,
  destination: AudioNode,
  event: ScheduledSfxEvent,
  whenSec: number,
  masterGain: number,
  noiseBuffer: AudioBuffer,
): void {
  const level = Math.max(0, Math.min(1.5, event.gain * masterGain));
  if (level <= 0.001) return;
  const pitch = event.pitch ?? 1;

  if (event.kind === 'key-tap') {
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1950 * pitch, whenSec);
    filter.Q.setValueAtTime(3.2, whenSec);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, whenSec);
    gain.gain.linearRampToValueAtTime(0.32 * level, whenSec + 0.003);
    gain.gain.exponentialRampToValueAtTime(0.0001, whenSec + 0.032);
    src.connect(filter).connect(gain).connect(destination);
    src.start(whenSec);
    src.stop(whenSec + 0.04);

    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(240 * pitch, whenSec);
    osc.frequency.exponentialRampToValueAtTime(110, whenSec + 0.025);
    const oscGain = ctx.createGain();
    oscGain.gain.setValueAtTime(0.14 * level, whenSec);
    oscGain.gain.exponentialRampToValueAtTime(0.0001, whenSec + 0.028);
    osc.connect(oscGain).connect(destination);
    osc.start(whenSec);
    osc.stop(whenSec + 0.032);
    return;
  }

  if (event.kind === 'chat-tap') {
    // Soft authentic iOS navigation tap pop
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(520 * pitch, whenSec);
    osc.frequency.exponentialRampToValueAtTime(240, whenSec + 0.045);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, whenSec);
    gain.gain.linearRampToValueAtTime(0.22 * level, whenSec + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0001, whenSec + 0.055);
    osc.connect(gain).connect(destination);
    osc.start(whenSec);
    osc.stop(whenSec + 0.065);
    return;
  }

  if (event.kind === 'call-ring') {
    // Authentic iOS reflection-style crystalline bell chime sequence
    const pattern: ReadonlyArray<{ offset: number; freq: number; dur: number }> = [
      { offset: 0.0, freq: 587.33, dur: 0.16 },
      { offset: 0.12, freq: 880.0, dur: 0.18 },
      { offset: 0.24, freq: 783.99, dur: 0.18 },
      { offset: 0.36, freq: 1174.66, dur: 0.32 },
      { offset: 0.54, freq: 880.0, dur: 0.18 },
      { offset: 0.66, freq: 1046.5, dur: 0.34 },
    ];
    pattern.forEach(note => {
      const t = whenSec + note.offset;
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(note.freq, t);
      const harmonic = ctx.createOscillator();
      harmonic.type = 'triangle';
      harmonic.frequency.setValueAtTime(note.freq * 2, t);

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.26 * level, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + note.dur);

      const hg = ctx.createGain();
      hg.gain.setValueAtTime(0.0001, t);
      hg.gain.linearRampToValueAtTime(0.08 * level, t + 0.008);
      hg.gain.exponentialRampToValueAtTime(0.0001, t + note.dur * 0.65);

      osc.connect(g).connect(destination);
      harmonic.connect(hg).connect(destination);
      osc.start(t);
      osc.stop(t + note.dur + 0.02);
      harmonic.start(t);
      harmonic.stop(t + note.dur + 0.02);
    });
    return;
  }

  if (event.kind === 'tension-swell') {
    // Rising suspense sub-swell + airy filter sweep that cuts abruptly
    const swellDur = 1.6;
    const sub = ctx.createOscillator();
    sub.type = 'sawtooth';
    sub.frequency.setValueAtTime(62, whenSec);
    sub.frequency.exponentialRampToValueAtTime(118, whenSec + swellDur);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(180, whenSec);
    lp.frequency.exponentialRampToValueAtTime(980, whenSec + swellDur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, whenSec);
    g.gain.exponentialRampToValueAtTime(0.36 * level, whenSec + swellDur - 0.05);
    g.gain.linearRampToValueAtTime(0.0001, whenSec + swellDur + 0.02);
    sub.connect(lp).connect(g).connect(destination);
    sub.start(whenSec);
    sub.stop(whenSec + swellDur + 0.05);
    return;
  }

  if (event.kind === 'photo-select') {
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(640, whenSec);
    osc.frequency.exponentialRampToValueAtTime(980, whenSec + 0.065);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, whenSec);
    gain.gain.linearRampToValueAtTime(0.24 * level, whenSec + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, whenSec + 0.08);
    osc.connect(gain).connect(destination);
    osc.start(whenSec);
    osc.stop(whenSec + 0.09);
    return;
  }

  if (event.kind === 'msg-send') {
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(480, whenSec);
    osc.frequency.exponentialRampToValueAtTime(1260, whenSec + 0.11);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, whenSec);
    gain.gain.linearRampToValueAtTime(0.32 * level, whenSec + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, whenSec + 0.14);
    osc.connect(gain).connect(destination);
    osc.start(whenSec);
    osc.stop(whenSec + 0.15);

    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(900, whenSec);
    bp.frequency.exponentialRampToValueAtTime(3200, whenSec + 0.11);
    bp.Q.setValueAtTime(1.8, whenSec);
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.0001, whenSec);
    nGain.gain.linearRampToValueAtTime(0.14 * level, whenSec + 0.02);
    nGain.gain.exponentialRampToValueAtTime(0.0001, whenSec + 0.12);
    src.connect(bp).connect(nGain).connect(destination);
    src.start(whenSec);
    src.stop(whenSec + 0.13);
    return;
  }

  if (event.kind === 'msg-recv') {
    const notes = [880, 1174.66];
    notes.forEach((freq, idx) => {
      const t = whenSec + idx * 0.055;
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(0.28 * level, t + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
      osc.connect(gain).connect(destination);
      osc.start(t);
      osc.stop(t + 0.24);
    });
    return;
  }

  if (event.kind === 'notif-ping') {
    const notes = [1046.5, 1318.5, 1567.98];
    notes.forEach((freq, idx) => {
      const t = whenSec + idx * 0.085;
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(0.26 * level, t + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.28);
      osc.connect(gain).connect(destination);
      osc.start(t);
      osc.stop(t + 0.3);
    });
    return;
  }

  if (event.kind === 'vine-boom') {
    const sub = ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(118, whenSec);
    sub.frequency.exponentialRampToValueAtTime(34, whenSec + 0.58);
    const subGain = ctx.createGain();
    subGain.gain.setValueAtTime(0.0001, whenSec);
    subGain.gain.linearRampToValueAtTime(0.75 * level, whenSec + 0.018);
    subGain.gain.exponentialRampToValueAtTime(0.0001, whenSec + 0.95);
    sub.connect(subGain).connect(destination);
    sub.start(whenSec);
    sub.stop(whenSec + 0.98);

    const thump = ctx.createOscillator();
    thump.type = 'triangle';
    thump.frequency.setValueAtTime(210, whenSec);
    thump.frequency.exponentialRampToValueAtTime(52, whenSec + 0.18);
    const thumpGain = ctx.createGain();
    thumpGain.gain.setValueAtTime(0.45 * level, whenSec);
    thumpGain.gain.exponentialRampToValueAtTime(0.0001, whenSec + 0.24);
    thump.connect(thumpGain).connect(destination);
    thump.start(whenSec);
    thump.stop(whenSec + 0.26);
    return;
  }

  if (event.kind === 'record-scratch') {
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(320, whenSec);
    osc.frequency.exponentialRampToValueAtTime(1450, whenSec + 0.075);
    osc.frequency.exponentialRampToValueAtTime(160, whenSec + 0.24);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1100, whenSec);
    bp.Q.setValueAtTime(2.6, whenSec);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, whenSec);
    g.gain.linearRampToValueAtTime(0.42 * level, whenSec + 0.014);
    g.gain.exponentialRampToValueAtTime(0.0001, whenSec + 0.26);
    osc.connect(bp).connect(g).connect(destination);
    osc.start(whenSec);
    osc.stop(whenSec + 0.28);

    const noise = ctx.createBufferSource();
    noise.buffer = noiseBuffer;
    const hp = ctx.createBiquadFilter();
    hp.type = 'bandpass';
    hp.frequency.setValueAtTime(2400, whenSec);
    hp.frequency.exponentialRampToValueAtTime(650, whenSec + 0.24);
    hp.Q.setValueAtTime(4, whenSec);
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.0001, whenSec);
    ng.gain.linearRampToValueAtTime(0.26 * level, whenSec + 0.01);
    ng.gain.exponentialRampToValueAtTime(0.0001, whenSec + 0.24);
    noise.connect(hp).connect(ng).connect(destination);
    noise.start(whenSec);
    noise.stop(whenSec + 0.25);
    return;
  }

  if (event.kind === 'bruh-drop') {
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(178, whenSec);
    osc.frequency.exponentialRampToValueAtTime(62, whenSec + 0.44);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(620, whenSec);
    lp.frequency.exponentialRampToValueAtTime(200, whenSec + 0.44);
    lp.Q.setValueAtTime(4.5, whenSec);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, whenSec);
    g.gain.linearRampToValueAtTime(0.48 * level, whenSec + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, whenSec + 0.48);
    osc.connect(lp).connect(g).connect(destination);
    osc.start(whenSec);
    osc.stop(whenSec + 0.5);
    return;
  }

  if (event.kind === 'alert-siren') {
    [0, 0.16].forEach(offset => {
      const t = whenSec + offset;
      const osc = ctx.createOscillator();
      osc.type = 'square';
      osc.frequency.setValueAtTime(740, t);
      osc.frequency.linearRampToValueAtTime(980, t + 0.11);
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(2200, t);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.22 * level, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.13);
      osc.connect(lp).connect(g).connect(destination);
      osc.start(t);
      osc.stop(t + 0.14);
    });
    return;
  }

  if (event.kind === 'cash-register') {
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(2800, whenSec);
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.26 * level, whenSec);
    ng.gain.exponentialRampToValueAtTime(0.0001, whenSec + 0.07);
    src.connect(bp).connect(ng).connect(destination);
    src.start(whenSec);
    src.stop(whenSec + 0.08);

    [2093, 3135.96].forEach((freq, idx) => {
      const t = whenSec + 0.06 + idx * 0.055;
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.28 * level, t + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.42);
      osc.connect(g).connect(destination);
      osc.start(t);
      osc.stop(t + 0.45);
    });
    return;
  }

  if (event.kind === 'glass-shatter') {
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(2600, whenSec);
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.0001, whenSec);
    ng.gain.linearRampToValueAtTime(0.45 * level, whenSec + 0.006);
    ng.gain.exponentialRampToValueAtTime(0.0001, whenSec + 0.34);
    src.connect(hp).connect(ng).connect(destination);
    src.start(whenSec);
    src.stop(whenSec + 0.36);

    [3400, 4250, 5120, 3890].forEach((freq, idx) => {
      const t = whenSec + idx * 0.032;
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.72, t + 0.16);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.16 * level, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
      osc.connect(g).connect(destination);
      osc.start(t);
      osc.stop(t + 0.2);
    });
    return;
  }

  if (event.kind === 'dramatic-hit' || event.kind === 'hook-cut') {
    const baseFreq = event.kind === 'hook-cut' ? 146.83 * pitch : 110;
    const chord = [baseFreq, baseFreq * 1.5, baseFreq * 2];
    chord.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      osc.type = idx === 0 ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(freq, whenSec);
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(event.kind === 'hook-cut' ? 1800 : 1200, whenSec);
      lp.frequency.exponentialRampToValueAtTime(280, whenSec + 0.42);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, whenSec);
      gain.gain.linearRampToValueAtTime((idx === 0 ? 0.34 : 0.18) * level, whenSec + 0.014);
      gain.gain.exponentialRampToValueAtTime(0.0001, whenSec + 0.46);
      osc.connect(lp).connect(gain).connect(destination);
      osc.start(whenSec);
      osc.stop(whenSec + 0.5);
    });
  }
}

export function scheduleBackgroundScore(
  ctx: BaseAudioContext,
  destination: AudioNode,
  mood: PrankMusicMood,
  durationSec: number,
  volume: number,
  startOffsetSec = 0,
): void {
  if (mood === 'silent' || volume <= 0.001 || durationSec <= 0.1) return;

  const master = ctx.createGain();
  master.gain.setValueAtTime(volume * 0.34, Math.max(0, startOffsetSec));
  master.connect(destination);

  const stepSec =
    mood === 'chaotic-orchestra'
      ? 0.23
      : mood === 'sneaky-comedy'
        ? 0.28
        : mood === 'suspense-pizzicato'
          ? 0.30
          : mood === 'tension-riser'
            ? 0.34
            : 0.36;

  const bassNotes =
    mood === 'chaotic-orchestra'
      ? [146.83, 146.83, 130.81, 130.81, 116.54, 116.54, 110.0, 130.81]
      : mood === 'sneaky-comedy'
        ? [130.81, 164.81, 196.0, 185.0, 130.81, 164.81, 146.83, 196.0]
        : mood === 'tension-riser'
          ? [98.0, 98.0, 103.83, 98.0, 92.5, 98.0, 110.0, 103.83]
          : [130.81, 130.81, 155.56, 155.56, 146.83, 146.83, 123.47, 130.81];

  const motifNotes =
    mood === 'chaotic-orchestra'
      ? [587.33, 659.25, 698.46, 659.25, 587.33, 523.25, 440.0, 523.25]
      : mood === 'sneaky-comedy'
        ? [523.25, 0, 622.25, 659.25, 0, 587.33, 523.25, 493.88]
        : mood === 'suspense-pizzicato'
          ? [523.25, 0, 622.25, 0, 587.33, 523.25, 493.88, 0]
          : mood === 'tension-riser'
            ? [293.66, 0, 311.13, 0, 293.66, 329.63, 0, 311.13]
            : [392.0, 466.16, 523.25, 466.16, 440.0, 392.0, 349.23, 392.0];

  const totalSteps = Math.ceil(durationSec / stepSec);
  const nowBase = startOffsetSec;

  for (let i = 0; i < totalSteps; i += 1) {
    const t = nowBase + i * stepSec;
    if (t >= nowBase + durationSec) break;
    const progress = i / Math.max(1, totalSteps);
    const intensity = 0.72 + progress * 0.38;

    if (i % 2 === 0) {
      const bassFreq = bassNotes[(i / 2) % bassNotes.length];
      const osc = ctx.createOscillator();
      osc.type = mood === 'sneaky-comedy' ? 'triangle' : 'sawtooth';
      osc.frequency.setValueAtTime(bassFreq, t);
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(
        mood === 'tension-riser' ? 320 + progress * 340 : 420 + progress * 260,
        t,
      );
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.28 * intensity, t + 0.02);
      g.gain.exponentialRampToValueAtTime(
        0.0001,
        t + stepSec * (mood === 'sneaky-comedy' ? 0.85 : 1.85),
      );
      osc.connect(filter).connect(g).connect(master);
      osc.start(t);
      osc.stop(t + stepSec * 1.9);
    }

    const topFreq = motifNotes[i % motifNotes.length];
    if (topFreq > 0) {
      const osc = ctx.createOscillator();
      osc.type = mood === 'dramatic-strings' || mood === 'sneaky-comedy' ? 'triangle' : 'sawtooth';
      osc.frequency.setValueAtTime(topFreq, t);
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(1400 + progress * 900, t);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.16 * intensity, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t + stepSec * (mood === 'sneaky-comedy' ? 0.52 : 0.85));
      osc.connect(filter).connect(g).connect(master);
      osc.start(t);
      osc.stop(t + stepSec * 0.9);
    }
  }
}

function scheduleMusicDuckingEnvelopes(
  duckGain: GainNode,
  voiceEvents: ReadonlyArray<ScheduledVoiceoverEvent>,
  duckLevel: number,
  timelineOffsetSec = 0,
  audioOriginSec = 0,
): void {
  const clampedDuck = Math.max(0.1, Math.min(1, duckLevel));
  if (clampedDuck >= 0.99 || voiceEvents.length === 0) return;

  // Merge overlapping voiceover windows to produce smooth, click-free ducking automation
  const windows: Array<{ start: number; end: number }> = [];
  for (const ev of voiceEvents) {
    const relStart = ev.timeMs / 1000 - timelineOffsetSec;
    const relEnd = (ev.timeMs + ev.durationMs) / 1000 - timelineOffsetSec;
    if (relEnd <= 0) continue;
    const start = Math.max(0, relStart);
    const end = Math.max(start + 0.15, relEnd);
    const prev = windows[windows.length - 1];
    if (prev && start <= prev.end + 0.25) {
      prev.end = Math.max(prev.end, end);
    } else {
      windows.push({ start, end });
    }
  }

  for (const win of windows) {
    const downStart = Math.max(audioOriginSec, audioOriginSec + win.start - 0.08);
    const downEnd = downStart + 0.12;
    const upStart = audioOriginSec + win.end;
    const upEnd = upStart + 0.26;
    duckGain.gain.setValueAtTime(1, downStart);
    duckGain.gain.linearRampToValueAtTime(clampedDuck, downEnd);
    duckGain.gain.setValueAtTime(clampedDuck, Math.max(downEnd, upStart));
    duckGain.gain.linearRampToValueAtTime(1, upEnd);
  }
}

export async function renderPrankOfflineAudioBuffer(
  compiled: CompiledPrankTimeline,
  sampleRate = 48_000,
): Promise<AudioBuffer | null> {
  if (typeof OfflineAudioContext === 'undefined') return null;
  const { audio } = compiled.project;
  const voiceover = compiled.project.voiceover ?? DEFAULT_PRANK_VOICEOVER;
  const hasMusic = audio.musicMood !== 'silent' && audio.musicVolume > 0.01;
  const hasSfx = audio.sfxEnabled && audio.sfxVolume > 0.01 && compiled.sfxEvents.length > 0;
  const hasVoiceover =
    voiceover.enabled && voiceover.volume > 0.01 && compiled.voiceoverEvents.length > 0;
  if (!hasMusic && !hasSfx && !hasVoiceover) return null;

  const durationSec = Math.max(1, compiled.totalDurationMs / 1000);
  const frameCount = Math.ceil(durationSec * sampleRate);
  const offline = new OfflineAudioContext(2, frameCount, sampleRate);

  const compressor = offline.createDynamicsCompressor();
  compressor.threshold.setValueAtTime(-12, 0);
  compressor.ratio.setValueAtTime(4, 0);
  compressor.connect(offline.destination);

  const noiseBuffer = createNoiseBuffer(offline, 0.55);

  if (hasMusic) {
    const musicDuckBus = offline.createGain();
    musicDuckBus.gain.setValueAtTime(1, 0);
    musicDuckBus.connect(compressor);
    if (hasVoiceover) {
      scheduleMusicDuckingEnvelopes(musicDuckBus, compiled.voiceoverEvents, voiceover.duckMusicLevel, 0, 0);
    }
    scheduleBackgroundScore(offline, musicDuckBus, audio.musicMood, durationSec, audio.musicVolume, 0);
  }

  if (hasSfx) {
    for (const ev of compiled.sfxEvents) {
      const sec = ev.timeMs / 1000;
      if (sec >= 0 && sec < durationSec) {
        scheduleSfxOnContext(offline, compressor, ev, sec, audio.sfxVolume, noiseBuffer);
      }
    }
  }

  if (hasVoiceover) {
    const voiceBus = offline.createGain();
    voiceBus.gain.setValueAtTime(Math.max(0, Math.min(1.4, voiceover.volume)), 0);
    voiceBus.connect(compressor);

    const decodedList = await Promise.all(
      compiled.voiceoverEvents.map(async ev => ({
        ev,
        buffer: await decodeVoiceoverClipBuffer(offline, ev.audioUrl),
      })),
    );

    for (const item of decodedList) {
      if (!item.buffer) continue;
      const startSec = Math.max(0, item.ev.timeMs / 1000);
      if (startSec >= durationSec) continue;
      const src = offline.createBufferSource();
      src.buffer = item.buffer;
      src.connect(voiceBus);
      src.start(startSec);
    }
  }

  return offline.startRendering();
}

/** One-shot audition helper for the Sound & FX preset tab */
export function auditionPrankSfx(kind: ScheduledSfxKind, volume = 0.88): void {
  if (typeof window === 'undefined') return;
  const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return;
  const ctx = new AudioCtx();
  const noise = createNoiseBuffer(ctx, 0.55);
  scheduleSfxOnContext(ctx, ctx.destination, { timeMs: 0, kind, gain: 0.95 }, ctx.currentTime + 0.01, volume, noise);
  window.setTimeout(() => {
    void ctx.close().catch(() => undefined);
  }, 1800);
}

/** Short 2.4-second audition helper for background music score presets */
export function auditionPrankMusic(mood: PrankMusicMood, volume = 0.5): void {
  if (mood === 'silent' || typeof window === 'undefined') return;
  const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return;
  const ctx = new AudioCtx();
  scheduleBackgroundScore(ctx, ctx.destination, mood, 2.4, Math.max(0.25, volume), ctx.currentTime + 0.02);
  window.setTimeout(() => {
    void ctx.close().catch(() => undefined);
  }, 2800);
}

export class PrankLiveAudioPlayer {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private lastPlayedSfxIndex = -1;
  private lastPlayedVoIndex = -1;
  private musicStopTimer: number | null = null;
  private activeMasterGain: GainNode | null = null;
  private musicDuckGain: GainNode | null = null;
  private voiceBusGain: GainNode | null = null;
  private decodedVoiceBuffers = new Map<string, AudioBuffer>();

  public start(compiled: CompiledPrankTimeline, fromTimeMs: number): void {
    this.stop();
    if (typeof window === 'undefined') return;
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    this.ctx = ctx;
    this.noiseBuffer = createNoiseBuffer(ctx, 0.55);
    this.decodedVoiceBuffers.clear();

    const master = ctx.createGain();
    master.gain.value = 1;
    master.connect(ctx.destination);
    this.activeMasterGain = master;

    const musicDuck = ctx.createGain();
    musicDuck.gain.value = 1;
    musicDuck.connect(master);
    this.musicDuckGain = musicDuck;

    const voiceover = compiled.project.voiceover ?? DEFAULT_PRANK_VOICEOVER;
    const voiceBus = ctx.createGain();
    voiceBus.gain.value = Math.max(0, Math.min(1.4, voiceover.volume));
    voiceBus.connect(master);
    this.voiceBusGain = voiceBus;

    this.lastPlayedSfxIndex = -1;
    for (let i = 0; i < compiled.sfxEvents.length; i += 1) {
      if (compiled.sfxEvents[i].timeMs < fromTimeMs) {
        this.lastPlayedSfxIndex = i;
      } else {
        break;
      }
    }

    this.lastPlayedVoIndex = -1;
    for (let i = 0; i < compiled.voiceoverEvents.length; i += 1) {
      if (compiled.voiceoverEvents[i].timeMs < fromTimeMs - 120) {
        this.lastPlayedVoIndex = i;
      } else {
        break;
      }
    }

    const { audio } = compiled.project;
    if (audio.musicMood !== 'silent' && audio.musicVolume > 0.01) {
      const remainingSec = Math.max(0.2, (compiled.totalDurationMs - fromTimeMs) / 1000);
      const originSec = ctx.currentTime + 0.02;
      if (voiceover.enabled && compiled.voiceoverEvents.length > 0) {
        scheduleMusicDuckingEnvelopes(
          musicDuck,
          compiled.voiceoverEvents,
          voiceover.duckMusicLevel,
          fromTimeMs / 1000,
          originSec,
        );
      }
      scheduleBackgroundScore(ctx, musicDuck, audio.musicMood, remainingSec, audio.musicVolume, originSec);
    }

    // Pre-decode voiceover clips asynchronously so they play cleanly right on cue
    if (voiceover.enabled && compiled.voiceoverEvents.length > 0) {
      const currentCtx = ctx;
      for (const ev of compiled.voiceoverEvents) {
        if (!ev.audioUrl || this.decodedVoiceBuffers.has(ev.id)) continue;
        void decodeVoiceoverClipBuffer(currentCtx, ev.audioUrl).then(buf => {
          if (buf && this.ctx === currentCtx) {
            this.decodedVoiceBuffers.set(ev.id, buf);
          }
        });
      }
    }
  }

  public syncToTime(compiled: CompiledPrankTimeline, currentTimeMs: number): void {
    if (!this.ctx || !this.noiseBuffer || !this.activeMasterGain) return;
    const { audio } = compiled.project;
    const voiceover = compiled.project.voiceover ?? DEFAULT_PRANK_VOICEOVER;

    if (audio.sfxEnabled && audio.sfxVolume > 0.01) {
      while (
        this.lastPlayedSfxIndex + 1 < compiled.sfxEvents.length &&
        compiled.sfxEvents[this.lastPlayedSfxIndex + 1].timeMs <= currentTimeMs
      ) {
        this.lastPlayedSfxIndex += 1;
        const ev = compiled.sfxEvents[this.lastPlayedSfxIndex];
        scheduleSfxOnContext(
          this.ctx,
          this.activeMasterGain,
          ev,
          this.ctx.currentTime + 0.005,
          audio.sfxVolume,
          this.noiseBuffer,
        );
      }
    }

    if (voiceover.enabled && voiceover.volume > 0.01 && this.voiceBusGain) {
      this.voiceBusGain.gain.setTargetAtTime(Math.max(0, Math.min(1.4, voiceover.volume)), this.ctx.currentTime, 0.03);
      while (
        this.lastPlayedVoIndex + 1 < compiled.voiceoverEvents.length &&
        compiled.voiceoverEvents[this.lastPlayedVoIndex + 1].timeMs <= currentTimeMs
      ) {
        this.lastPlayedVoIndex += 1;
        const ev = compiled.voiceoverEvents[this.lastPlayedVoIndex];
        const decoded = this.decodedVoiceBuffers.get(ev.id);
        if (decoded) {
          const src = this.ctx.createBufferSource();
          src.buffer = decoded;
          src.connect(this.voiceBusGain);
          src.start(this.ctx.currentTime + 0.005);
        } else {
          const activeCtx = this.ctx;
          const activeVoiceBus = this.voiceBusGain;
          void decodeVoiceoverClipBuffer(activeCtx, ev.audioUrl).then(buf => {
            if (!buf || this.ctx !== activeCtx || !activeVoiceBus) return;
            this.decodedVoiceBuffers.set(ev.id, buf);
            const src = activeCtx.createBufferSource();
            src.buffer = buf;
            src.connect(activeVoiceBus);
            src.start(activeCtx.currentTime + 0.005);
          });
        }
      }
    }
  }

  public stop(): void {
    if (this.musicStopTimer !== null) {
      window.clearTimeout(this.musicStopTimer);
      this.musicStopTimer = null;
    }
    if (this.ctx) {
      void this.ctx.close().catch(() => undefined);
      this.ctx = null;
    }
    this.noiseBuffer = null;
    this.activeMasterGain = null;
    this.musicDuckGain = null;
    this.voiceBusGain = null;
    this.decodedVoiceBuffers.clear();
  }
}
