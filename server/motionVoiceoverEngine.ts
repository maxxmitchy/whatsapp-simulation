import { GoogleGenAI } from '@google/genai';
import crypto from 'node:crypto';
import { existsSync, realpathSync, statSync } from 'node:fs';
import { mkdir, readdir, stat, unlink, writeFile } from 'node:fs/promises';
import os from 'node:os';
import { join, resolve, sep } from 'node:path';
import { getProjectDurationMs, getSceneTimeRanges } from '../src/lib/motion/motionTimeline';
import type { MotionAsset, MotionAudioTrack, MotionProject } from '../src/lib/motion/motionTypes';

export const DEFAULT_GEMINI_TTS_MODEL = 'gemini-3.8-flash-lite-tts';

export type MotionVoiceoverVoice = 'Charon' | 'Kore' | 'Puck' | 'Fenrir' | 'Zephyr';
export type MotionScoreMood = 'editorial-pulse' | 'scientific-ambient' | 'noir-tension' | 'none';

export const MOTION_VOICEOVER_VOICES: ReadonlyArray<{
  id: MotionVoiceoverVoice;
  label: string;
  description: string;
}> = [
  { id: 'Charon', label: 'Charon (Documentary)', description: 'Calm, authoritative Vox-style narrator' },
  { id: 'Kore', label: 'Kore (Editorial)', description: 'Clear, poised keynote presenter' },
  { id: 'Zephyr', label: 'Zephyr (Warm Explainer)', description: 'Approachable, engaging storyteller' },
  { id: 'Fenrir', label: 'Fenrir (Investigative)', description: 'Deep, grounded investigative voice' },
  { id: 'Puck', label: 'Puck (Energetic)', description: 'Bright, brisk modern explainer' },
];

export const MOTION_SCORE_MOODS: ReadonlyArray<{
  id: MotionScoreMood;
  label: string;
  description: string;
}> = [
  { id: 'editorial-pulse', label: 'Editorial Pulse', description: 'Warm keynote & Vox documentary pad' },
  { id: 'scientific-ambient', label: 'Scientific Ambient', description: 'Clean crystalline research atmosphere' },
  { id: 'noir-tension', label: 'Noir Investigation', description: 'Deep moody documentary bed' },
  { id: 'none', label: 'Voiceover Only', description: 'No background music bed' },
];

export const GENERATED_MOTION_AUDIO_DIR = resolve(os.tmpdir(), 'motion-studio-generated-audio');
export const GENERATED_AUDIO_URL_PREFIX = '/api/ai/motion/audio/';
const SAFE_AUDIO_FILENAME_RE = /^mvo-[a-zA-Z0-9_-]{8,64}\.wav$/;

let sharedAudioAi: GoogleGenAI | null = null;
let sharedAudioAiKey = '';

function getAudioAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim() || '';
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY_NOT_CONFIGURED');
  }
  if (!sharedAudioAi || sharedAudioAiKey !== apiKey) {
    // Gemini 3.8 TTS requires v1beta on @google/genai >= 3.0
    sharedAudioAi = new GoogleGenAI({
      apiKey,
      apiVersion: 'v1beta',
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
    sharedAudioAiKey = apiKey;
  }
  return sharedAudioAi;
}

export function isValidGeneratedAudioFilename(fileName: string): boolean {
  return SAFE_AUDIO_FILENAME_RE.test(fileName);
}

export function resolveGeneratedMotionAudioPath(fileName: string): string | null {
  if (!isValidGeneratedAudioFilename(fileName)) return null;
  const candidate = resolve(GENERATED_MOTION_AUDIO_DIR, fileName);
  if (!candidate.startsWith(`${GENERATED_MOTION_AUDIO_DIR}${sep}`)) return null;
  if (!existsSync(candidate) || !statSync(candidate).isFile()) return null;
  const real = realpathSync(candidate);
  const realRoot = existsSync(GENERATED_MOTION_AUDIO_DIR)
    ? realpathSync(GENERATED_MOTION_AUDIO_DIR)
    : GENERATED_MOTION_AUDIO_DIR;
  if (!real.startsWith(`${realRoot}${sep}`)) return null;
  return real;
}

let lastPruneMs = 0;

async function pruneExpiredAudioFiles(): Promise<void> {
  const now = Date.now();
  if (now - lastPruneMs < 15 * 60_000) return;
  lastPruneMs = now;
  try {
    const entries = await readdir(GENERATED_MOTION_AUDIO_DIR);
    const cutoff = now - 24 * 60 * 60_000;
    await Promise.all(
      entries.map(async entry => {
        if (!SAFE_AUDIO_FILENAME_RE.test(entry)) return;
        const full = join(GENERATED_MOTION_AUDIO_DIR, entry);
        const info = await stat(full).catch(() => null);
        if (info && info.mtimeMs < cutoff) {
          await unlink(full).catch(() => undefined);
        }
      }),
    );
  } catch {
    // Directory may not exist yet.
  }
}

export async function saveGeneratedMotionAudioWav(wavBuffer: Buffer, prefix = 'vo'): Promise<{
  fileName: string;
  localUrl: string;
  filePath: string;
  byteLength: number;
}> {
  await mkdir(GENERATED_MOTION_AUDIO_DIR, { recursive: true });
  void pruneExpiredAudioFiles();
  const safePrefix = prefix.replace(/[^a-zA-Z0-9]/g, '').slice(0, 12) || 'vo';
  const fileName = `mvo-${safePrefix}-${crypto.randomBytes(8).toString('hex')}.wav`;
  const filePath = join(GENERATED_MOTION_AUDIO_DIR, fileName);
  await writeFile(filePath, wavBuffer);
  return {
    fileName,
    localUrl: `${GENERATED_AUDIO_URL_PREFIX}${fileName}`,
    filePath,
    byteLength: wavBuffer.byteLength,
  };
}

/**
 * Reads exact duration in milliseconds from a RIFF/WAVE header.
 */
export function readWavDurationMs(wavBuffer: Buffer): number {
  if (wavBuffer.byteLength < 44) return 0;
  if (wavBuffer.toString('ascii', 0, 4) !== 'RIFF' || wavBuffer.toString('ascii', 8, 12) !== 'WAVE') {
    return 0;
  }
  let byteRate = 0;
  let dataSize = 0;
  let offset = 12;
  while (offset + 8 <= wavBuffer.byteLength) {
    const chunkId = wavBuffer.toString('ascii', offset, offset + 4);
    const chunkSize = wavBuffer.readUInt32LE(offset + 4);
    if (chunkId === 'fmt ' && offset + 16 <= wavBuffer.byteLength) {
      byteRate = wavBuffer.readUInt32LE(offset + 16);
    } else if (chunkId === 'data') {
      dataSize = Math.min(chunkSize, wavBuffer.byteLength - (offset + 8));
      break;
    }
    offset += 8 + chunkSize + (chunkSize % 2);
  }
  if (!byteRate || !dataSize) return 0;
  return Math.max(200, Math.round((dataSize / byteRate) * 1000));
}

function encodeMono16BitWav(samples: Float32Array, sampleRate: number): Buffer {
  const dataSize = samples.length * 2;
  const buf = Buffer.alloc(44 + dataSize);
  buf.write('RIFF', 0, 'ascii');
  buf.writeUInt32LE(36 + dataSize, 4);
  buf.write('WAVE', 8, 'ascii');
  buf.write('fmt ', 12, 'ascii');
  buf.writeUInt32LE(16, 16); // PCM chunk size
  buf.writeUInt16LE(1, 20); // PCM format
  buf.writeUInt16LE(1, 22); // mono
  buf.writeUInt32LE(sampleRate, 24);
  buf.writeUInt32LE(sampleRate * 2, 28); // byteRate
  buf.writeUInt16LE(2, 32); // blockAlign
  buf.writeUInt16LE(16, 34); // bitsPerSample
  buf.write('data', 36, 'ascii');
  buf.writeUInt32LE(dataSize, 40);

  for (let i = 0; i < samples.length; i += 1) {
    const clamped = Math.max(-1, Math.min(1, samples[i]));
    buf.writeInt16LE(Math.round(clamped * 32767), 44 + i * 2);
  }
  return buf;
}

/**
 * Generates a warm, studio-clean procedural documentary background bed (24kHz 16-bit WAV)
 * calibrated for automatic voiceover ducking without harsh frequencies or clipping.
 */
export function synthesizeDocumentaryScoreWav(durationMs: number, mood: Exclude<MotionScoreMood, 'none'>): Buffer {
  const sampleRate = 24_000;
  const clampedMs = Math.max(4000, Math.min(240_000, Math.round(durationMs)));
  const totalSamples = Math.floor((clampedMs / 1000) * sampleRate);
  const samples = new Float32Array(totalSamples);

  // Carefully voiced editorial chord progressions (Hz)
  const progressions: Record<Exclude<MotionScoreMood, 'none'>, number[][]> = {
    'editorial-pulse': [
      [110.0, 164.81, 220.0, 261.63, 329.63], // Am7
      [87.31, 130.81, 174.61, 220.0, 329.63], // Fmaj7
      [130.81, 196.0, 261.63, 329.63, 392.0], // Cmaj7
      [98.0, 146.83, 196.0, 246.94, 293.66], // G6
    ],
    'scientific-ambient': [
      [130.81, 196.0, 246.94, 293.66, 369.99], // Cmaj9#11
      [146.83, 220.0, 293.66, 369.99, 440.0], // Dadd9
      [110.0, 164.81, 220.0, 293.66, 329.63], // Asus2
      [130.81, 196.0, 261.63, 329.63, 392.0], // Cmaj7
    ],
    'noir-tension': [
      [73.42, 110.0, 146.83, 174.61, 220.0], // Dm
      [65.41, 98.0, 130.81, 164.81, 196.0], // C/G
      [58.27, 87.31, 116.54, 146.83, 174.61], // Bbmaj7
      [55.0, 82.41, 110.0, 146.83, 164.81], // Asus4
    ],
  };

  const chords = progressions[mood] ?? progressions['editorial-pulse'];
  const barSec = mood === 'noir-tension' ? 6.0 : 4.5;
  const pulseHz = mood === 'editorial-pulse' ? 1.333 : mood === 'scientific-ambient' ? 1.0 : 0.667;
  const fadeInSamples = Math.min(totalSamples * 0.2, Math.floor(sampleRate * 1.4));
  const fadeOutSamples = Math.min(totalSamples * 0.25, Math.floor(sampleRate * 2.2));
  const twoPi = Math.PI * 2;

  for (let i = 0; i < totalSamples; i += 1) {
    const t = i / sampleRate;
    const barPos = t / barSec;
    const chordIdx = Math.floor(barPos) % chords.length;
    const nextIdx = (chordIdx + 1) % chords.length;
    const frac = barPos - Math.floor(barPos);
    // Smooth crossfade in the final 18% of each bar
    const blend = frac > 0.82 ? (frac - 0.82) / 0.18 : 0;

    const curr = chords[chordIdx];
    const next = chords[nextIdx];

    let pad = 0;
    for (let v = 0; v < curr.length; v += 1) {
      const weight = v === 0 ? 0.34 : v === 1 ? 0.24 : 0.14;
      const shimmer = 0.85 + 0.15 * Math.sin(twoPi * (0.14 + v * 0.05) * t + v);
      const a = Math.sin(twoPi * curr[v] * t);
      const b = Math.sin(twoPi * next[v] * t);
      pad += (a * (1 - blend) + b * blend) * weight * shimmer;
    }

    // Subtle soft marimba/keynote pulse on upper harmonic
    const beatPhase = (t * pulseHz) % 1;
    const pulseEnv = Math.exp(-beatPhase * 7.5);
    const pulseTone = Math.sin(twoPi * curr[3] * 2 * t) * pulseEnv * (mood === 'noir-tension' ? 0.025 : 0.045);

    let env = 1;
    if (i < fadeInSamples) env = i / Math.max(1, fadeInSamples);
    if (i > totalSamples - fadeOutSamples) {
      env = Math.min(env, (totalSamples - i) / Math.max(1, fadeOutSamples));
    }

    // Calibrated headroom (~ -16 dBFS) so it sits effortlessly beneath speech
    samples[i] = (pad * 0.17 + pulseTone) * env;
  }

  return encodeMono16BitWav(samples, sampleRate);
}

function mapLanguageToBcp47(language?: string): string {
  const raw = (language || 'English').trim().toLowerCase();
  if (/^[a-z]{2}-[A-Z]{2}$/.test(language || '')) return language!;
  if (raw.includes('spanish') || raw.includes('español')) return 'es-ES';
  if (raw.includes('french') || raw.includes('français')) return 'fr-FR';
  if (raw.includes('german') || raw.includes('deutsch')) return 'de-DE';
  if (raw.includes('portuguese')) return 'pt-BR';
  if (raw.includes('italian')) return 'it-IT';
  if (raw.includes('japanese')) return 'ja-JP';
  if (raw.includes('korean')) return 'ko-KR';
  if (raw.includes('arabic')) return 'ar-XA';
  if (raw.includes('hindi')) return 'hi-IN';
  return 'en-US';
}

function resolveSpeechStylePrompt(tone?: string): string {
  switch (tone) {
    case 'friendly':
      return 'Warm, clear, engaging modern explainer narrator with natural pacing';
    case 'technical':
      return 'Crisp, articulate, authoritative science and engineering documentary narrator';
    case 'dramatic':
      return 'Measured, compelling investigative documentary narrator with cinematic gravity';
    case 'editorial':
      return 'Poised, thoughtful Vox and Apple Keynote editorial documentary narrator';
    default:
      return 'Calm, clear, broadcast-grade editorial documentary narrator with crisp diction';
  }
}

export type SceneTtsSynthesizer = (params: {
  text: string;
  voice: MotionVoiceoverVoice;
  language: string;
  stylePrompt: string;
}) => Promise<Buffer>;

/**
 * Calls Gemini 3.8 Flash Lite TTS via the v1beta Interactions API and returns a complete 24kHz WAV buffer.
 */
export async function synthesizeSpeechWithGeminiTts(params: {
  text: string;
  voice: MotionVoiceoverVoice;
  language: string;
  stylePrompt: string;
}): Promise<Buffer> {
  const client = getAudioAiClient();
  const cleanText = params.text.replace(/\s+/g, ' ').trim();
  if (!cleanText) {
    throw new Error('EMPTY_NARRATION_TEXT');
  }

  const bcp47 = mapLanguageToBcp47(params.language);
  const interaction = await client.interactions.create({
    model: DEFAULT_GEMINI_TTS_MODEL,
    input: [
      {
        type: 'text',
        text: cleanText,
        annotations: [
          {
            type: 'speech_metadata',
            style: params.stylePrompt,
          } as never,
        ],
      },
    ],
    response_format: { type: 'audio' } as never,
    generation_config: {
      speech_config: [
        {
          language: bcp47,
          voice: params.voice,
        },
      ],
    } as never,
    store: false,
  });

  const audio = (interaction as unknown as { output_audio?: { data?: string; mime_type?: string } }).output_audio;
  if (!audio?.data) {
    throw new Error('GEMINI_TTS_EMPTY_AUDIO');
  }
  return Buffer.from(audio.data, 'base64');
}

function extractSceneNarration(project: MotionProject, sceneIndex: number): string {
  const scene = project.scenes[sceneIndex];
  if (!scene) return '';
  if (scene.notes && scene.notes.trim().length >= 4) return scene.notes.trim();
  const seg = project.aiMeta?.narrationSegments?.find(s => s.sceneId === scene.id);
  if (seg?.text?.trim()) return seg.text.trim();
  // Fallback: stitch subtitle text layers if present
  const subtitleTexts = scene.layers
    .filter(layer => layer.kind === 'text' && /subtitle|caption/i.test(layer.name || layer.id))
    .map(layer => layer.textConfig?.content?.trim())
    .filter((t): t is string => Boolean(t));
  if (subtitleTexts.length > 0) return subtitleTexts.join(' ');
  return scene.name;
}

export interface SynthesizeProjectAudioOptions {
  voice?: MotionVoiceoverVoice;
  scoreMood?: MotionScoreMood;
  language?: string;
  narrationTone?: string;
  includeVoiceover?: boolean;
  includeScore?: boolean;
  /** Keep scene durations aligned when spoken narration runs longer than a scene */
  autoFitSceneTiming?: boolean;
  /** Optional custom synthesizer for deterministic unit tests */
  ttsSynthesizer?: SceneTtsSynthesizer;
  onSceneProgress?: (completed: number, total: number) => void | Promise<void>;
}

export interface SynthesizeProjectAudioResult {
  project: MotionProject;
  generatedVoiceoverTracks: number;
  failedSceneCount: number;
  scoreAttached: boolean;
  warnings: string[];
}

/**
 * Generates per-scene Gemini TTS voiceover WAV tracks synced to each act + an automatically
 * ducked documentary ambient score bed, returning a schema-clean updated MotionProject.
 */
export async function synthesizeProjectVoiceoverAndScore(
  inputProject: MotionProject,
  options: SynthesizeProjectAudioOptions = {},
): Promise<SynthesizeProjectAudioResult> {
  const voice: MotionVoiceoverVoice = options.voice ?? 'Charon';
  const scoreMood: MotionScoreMood = options.scoreMood ?? 'editorial-pulse';
  const language = options.language || inputProject.aiMeta?.language || 'English';
  const stylePrompt = resolveSpeechStylePrompt(options.narrationTone);
  const includeVoiceover = options.includeVoiceover !== false;
  const includeScore = options.includeScore !== false && scoreMood !== 'none';
  const synthesize = options.ttsSynthesizer ?? synthesizeSpeechWithGeminiTts;

  const warnings: string[] = [];
  const nextScenes = inputProject.scenes.map(scene => ({ ...scene }));
  const preservedAssets = inputProject.assets.filter(a => !a.id.startsWith('ai-vo-asset-') && a.id !== 'ai-score-asset');
  const preservedTracks = inputProject.audioTracks.filter(t => !t.id.startsWith('ai-vo-') && t.id !== 'ai-score-bed');

  const newAssets: MotionAsset[] = [];
  const newTracks: MotionAudioTrack[] = [];
  let generatedVoiceoverTracks = 0;
  let failedSceneCount = 0;
  const now = new Date().toISOString();

  if (includeVoiceover) {
    const perSceneWav: Array<{ idx: number; wav: Buffer; durationMs: number } | null> = new Array(nextScenes.length).fill(null);

    // Synthesize in gentle batches of 2 to stay well within Gemini TTS rate limits
    const batchSize = 2;
    for (let i = 0; i < nextScenes.length; i += batchSize) {
      const slice = nextScenes.slice(i, i + batchSize);
      await Promise.all(
        slice.map(async (scene, offset) => {
          const idx = i + offset;
          const narration = extractSceneNarration(inputProject, idx);
          if (!narration) return;
          try {
            const wav = await synthesize({
              text: narration,
              voice,
              language,
              stylePrompt,
            });
            const wavDurationMs = readWavDurationMs(wav) || Math.max(2500, scene.durationMs - 800);
            perSceneWav[idx] = { idx, wav, durationMs: wavDurationMs };
          } catch (err) {
            failedSceneCount += 1;
            const msg = err instanceof Error ? err.message : 'TTS failed';
            warnings.push(`Scene ${idx + 1} voiceover could not be synthesized (${msg}).`);
          }
        }),
      );
      const done = Math.min(nextScenes.length, i + slice.length);
      if (options.onSceneProgress) {
        await options.onSceneProgress(done, nextScenes.length);
      }
    }

    // Optional timing fit if narration slightly exceeds scene duration
    if (options.autoFitSceneTiming) {
      for (let i = 0; i < nextScenes.length; i += 1) {
        const entry = perSceneWav[i];
        if (!entry) continue;
        const neededMs = entry.durationMs + 700;
        if (neededMs > nextScenes[i].durationMs && neededMs <= 30_000) {
          nextScenes[i] = { ...nextScenes[i], durationMs: neededMs };
        }
      }
    }

    const ranges = getSceneTimeRanges({ ...inputProject, scenes: nextScenes });
    for (let i = 0; i < nextScenes.length; i += 1) {
      const entry = perSceneWav[i];
      const range = ranges[i];
      if (!entry || !range) continue;

      const saved = await saveGeneratedMotionAudioWav(entry.wav, `vo-s${i + 1}`);
      const assetId = `ai-vo-asset-${nextScenes[i].id}`;
      const trackDurationMs = Math.max(
        500,
        Math.min(entry.durationMs, Math.max(500, range.durationMs - 250)),
      );

      newAssets.push({
        id: assetId,
        name: `Voiceover · ${nextScenes[i].name}`,
        kind: 'audio',
        mimeType: 'audio/wav',
        size: saved.byteLength,
        localUrl: saved.localUrl,
        durationSec: Number((entry.durationMs / 1000).toFixed(2)),
        createdAt: now,
      });

      newTracks.push({
        id: `ai-vo-${nextScenes[i].id}`,
        name: `VO · ${nextScenes[i].name}`,
        assetId,
        src: saved.localUrl,
        startMs: range.startMs + 200,
        durationMs: trackDurationMs,
        volume: 1.0,
        fadeInMs: 60,
        fadeOutMs: 120,
        muted: false,
        loop: false,
        role: 'voiceover',
        bus: 'voiceover',
      });
      generatedVoiceoverTracks += 1;
    }
  }

  let scoreAttached = false;
  if (includeScore) {
    const totalMs = Math.max(4000, getProjectDurationMs({ ...inputProject, scenes: nextScenes }));
    const scoreWav = synthesizeDocumentaryScoreWav(totalMs, scoreMood);
    const savedScore = await saveGeneratedMotionAudioWav(scoreWav, `score-${scoreMood.slice(0, 4)}`);
    const scoreAssetId = 'ai-score-asset';
    const moodMeta = MOTION_SCORE_MOODS.find(m => m.id === scoreMood);

    newAssets.push({
      id: scoreAssetId,
      name: `Documentary Score · ${moodMeta?.label ?? scoreMood}`,
      kind: 'audio',
      mimeType: 'audio/wav',
      size: savedScore.byteLength,
      localUrl: savedScore.localUrl,
      durationSec: Number((totalMs / 1000).toFixed(2)),
      createdAt: now,
    });

    newTracks.push({
      id: 'ai-score-bed',
      name: `Score · ${moodMeta?.label ?? 'Editorial Pulse'}`,
      assetId: scoreAssetId,
      src: savedScore.localUrl,
      startMs: 0,
      durationMs: totalMs,
      volume: 0.42,
      fadeInMs: 900,
      fadeOutMs: 1800,
      muted: false,
      loop: false,
      role: 'music',
      bus: 'music',
      ducking: {
        enabled: true,
        targetGain: 0.24,
        attackMs: 180,
        releaseMs: 650,
      },
    });
    scoreAttached = true;
  }

  // Keep narrationSegments synced with updated scene timings
  let cursorMs = 0;
  const narrationSegments = nextScenes.map((scene, idx) => {
    const seg = {
      sceneId: scene.id,
      startMs: cursorMs,
      durationMs: scene.durationMs,
      text: extractSceneNarration(inputProject, idx),
      language,
    };
    cursorMs += scene.durationMs;
    return seg;
  });

  const updatedProject: MotionProject = {
    ...inputProject,
    updatedAt: now,
    revision: (inputProject.revision ?? 1) + 1,
    scenes: nextScenes,
    assets: [...preservedAssets, ...newAssets],
    audioTracks: [...preservedTracks, ...newTracks],
    ttsConfig: {
      voiceId: voice,
      language,
      provider: 'google',
    },
    aiMeta: {
      ...inputProject.aiMeta,
      language,
      narrationScript: narrationSegments.map(s => s.text).join(' '),
      narrationSegments,
    },
  };

  return {
    project: updatedProject,
    generatedVoiceoverTracks,
    failedSceneCount,
    scoreAttached,
    warnings,
  };
}
