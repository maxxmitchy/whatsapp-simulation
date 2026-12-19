import { spawn } from 'node:child_process';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { MotionAudioTrack } from '../../src/lib/motion/motionTypes';
import {
  ElevenLabsTtsAdapter,
  GeminiTtsAdapter,
  GoogleCloudTtsAdapter,
  OpenAiTtsAdapter,
} from './ttsAdapters';
import {
  alignWordTimingsAndVisemes,
  TtsProviderError,
  type TtsAdapter,
  type TtsDialogueTurn,
  type TtsNormalizedOutput,
  type TtsProviderCapabilities,
  type TtsProviderId,
  type TtsSynthesizeRequest,
  type TtsVisemeCue,
  type TtsWordTiming,
} from './ttsTypes';

export interface ProbedAudioMetadata {
  durationMs: number;
  sampleRateHz: number;
  channels: number;
  codecName: string;
}

export async function probeAudioBufferWithFfprobe(buffer: Buffer, ext = 'wav'): Promise<ProbedAudioMetadata> {
  const dir = await mkdtemp(join(tmpdir(), 'tts-probe-'));
  const filePath = join(dir, `audio.${ext}`);
  try {
    await writeFile(filePath, buffer);
    const ffprobe = process.env.FFPROBE_PATH ?? 'ffprobe';
    const raw = await new Promise<string>((resolve, reject) => {
      const child = spawn(
        ffprobe,
        ['-v', 'error', '-show_streams', '-show_format', '-print_format', 'json', filePath],
        { stdio: ['ignore', 'pipe', 'pipe'] },
      );
      let out = '';
      let err = '';
      const timer = setTimeout(() => {
        child.kill('SIGKILL');
        reject(new Error('FFPROBE_TIMEOUT'));
      }, 15_000);
      child.stdout?.on('data', chunk => { out += String(chunk); });
      child.stderr?.on('data', chunk => { err += String(chunk); });
      child.once('error', e => { clearTimeout(timer); reject(e); });
      child.once('close', code => {
        clearTimeout(timer);
        if (code === 0) resolve(out);
        else reject(new Error(`ffprobe failed (${code}): ${err.slice(0, 300)}`));
      });
    });

    const parsed = JSON.parse(raw) as {
      streams?: Array<{ codec_type?: string; codec_name?: string; sample_rate?: string; channels?: number; duration?: string }>;
      format?: { duration?: string };
    };
    const audioStream = parsed.streams?.find(s => s.codec_type === 'audio');
    if (!audioStream) {
      throw new Error('FFPROBE_NO_AUDIO_STREAM');
    }
    const durationSec = Number(audioStream.duration ?? parsed.format?.duration ?? 0);
    return {
      durationMs: Math.max(50, Math.round(durationSec * 1000)),
      sampleRateHz: Number(audioStream.sample_rate ?? 48000) || 48000,
      channels: Number(audioStream.channels ?? 2) || 2,
      codecName: audioStream.codec_name ?? 'pcm_s16le',
    };
  } finally {
    await rm(dir, { recursive: true, force: true }).catch(() => undefined);
  }
}

export async function normalizeTtsAudioBuffer(
  inputBuffer: Buffer,
  mimeType: string,
): Promise<{ wavBuffer: Buffer; metadata: ProbedAudioMetadata }> {
  const dir = await mkdtemp(join(tmpdir(), 'tts-norm-'));
  const inExt = mimeType.includes('mpeg') || mimeType.includes('mp3') ? 'mp3' : 'wav';
  const inPath = join(dir, `in.${inExt}`);
  const outPath = join(dir, 'out.wav');
  try {
    await writeFile(inPath, inputBuffer);
    const ffmpeg = process.env.FFMPEG_PATH ?? 'ffmpeg';
    await new Promise<void>((resolve, reject) => {
      const child = spawn(
        ffmpeg,
        [
          '-hide_banner',
          '-loglevel', 'error',
          '-y',
          '-i', inPath,
          '-ar', '48000',
          '-ac', '2',
          '-c:a', 'pcm_s16le',
          '-af', 'alimiter=limit=0.95:attack=5:release=50',
          outPath,
        ],
        { stdio: ['ignore', 'ignore', 'pipe'] },
      );
      let stderr = '';
      const timer = setTimeout(() => {
        child.kill('SIGKILL');
        reject(new Error('FFMPEG_TTS_NORMALIZE_TIMEOUT'));
      }, 20_000);
      child.stderr?.on('data', chunk => { stderr += String(chunk); });
      child.once('error', e => { clearTimeout(timer); reject(e); });
      child.once('close', code => {
        clearTimeout(timer);
        if (code === 0) resolve();
        else reject(new Error(`FFmpeg TTS normalization failed (${code}): ${stderr.slice(0, 300)}`));
      });
    });

    const wavBuffer = await readFile(outPath);
    const metadata = await probeAudioBufferWithFfprobe(wavBuffer, 'wav');
    return { wavBuffer, metadata };
  } finally {
    await rm(dir, { recursive: true, force: true }).catch(() => undefined);
  }
}

export interface DialogueSequenceResult {
  turns: Array<{
    turnId: string;
    speakerId: string;
    startMs: number;
    endMs: number;
    output: TtsNormalizedOutput;
  }>;
  audioTracks: MotionAudioTrack[];
  allWordTimings: TtsWordTiming[];
  allVisemeCues: TtsVisemeCue[];
  totalDurationMs: number;
  speakerVoiceMap: Record<string, { provider: TtsProviderId; voice: string }>;
}

export class TtsOrchestrator {
  private readonly adapters = new Map<TtsProviderId, TtsAdapter>();

  constructor(adapters?: TtsAdapter[]) {
    // Gemini is the only default provider. Optional providers are registered explicitly
    // when an administrator enables that integration; their secrets are never prerequisites.
    const initial = adapters ?? [new GeminiTtsAdapter()];
    for (const adapter of initial) {
      this.adapters.set(adapter.id, adapter);
    }
  }

  registerAdapter(adapter: TtsAdapter): void {
    this.adapters.set(adapter.id, adapter);
  }

  /** Explicit user/provider selection lazily registers one optional integration. */
  enableProvider(provider: TtsProviderId): void {
    if (this.adapters.has(provider)) return;
    const adapter: TtsAdapter | null = provider === 'openai' ? new OpenAiTtsAdapter()
      : provider === 'google-cloud' ? new GoogleCloudTtsAdapter()
        : provider === 'elevenlabs' ? new ElevenLabsTtsAdapter()
          : provider === 'gemini' ? new GeminiTtsAdapter() : null;
    if (adapter) this.registerAdapter(adapter);
  }

  listProviders(): Array<TtsProviderCapabilities & { configured: boolean }> {
    return [...this.adapters.values()].map(adapter => ({
      ...adapter.capabilities,
      configured: adapter.isConfigured(),
    }));
  }

  resolveAdapter(preferred?: TtsProviderId): TtsAdapter {
    if (preferred) {
      const adapter = this.adapters.get(preferred);
      if (!adapter) {
        throw new TtsProviderError({
          code: 'TTS_PROVIDER_UNAVAILABLE',
          provider: preferred,
          message: `TTS provider "${preferred}" is not registered.`,
        });
      }
      if (!adapter.isConfigured()) {
        throw new TtsProviderError({
          code: 'TTS_PROVIDER_UNAVAILABLE',
          provider: preferred,
          message: `TTS provider "${preferred}" is not configured (${adapter.capabilities.envCredentialKey} is missing).`,
        });
      }
      return adapter;
    }

    for (const adapter of this.adapters.values()) {
      if (adapter.isConfigured()) return adapter;
    }

    throw new TtsProviderError({
      code: 'TTS_PROVIDER_UNAVAILABLE',
      provider: 'gemini',
      message: 'Gemini TTS is unavailable. Configure GEMINI_API_KEY to enable the default speech provider.',
    });
  }

  async synthesize(
    request: TtsSynthesizeRequest,
    options: { normalizeWithFfmpeg?: boolean; timelineOffsetMs?: number } = {},
  ): Promise<TtsNormalizedOutput> {
    const adapter = this.resolveAdapter(request.provider);
    const raw = await adapter.synthesize(request);

    if (options.normalizeWithFfmpeg !== false) {
      const { wavBuffer, metadata } = await normalizeTtsAudioBuffer(raw.audioBuffer, raw.mimeType);
      const { wordTimings, visemeCues } = alignWordTimingsAndVisemes(
        request.text,
        metadata.durationMs,
        options.timelineOffsetMs ?? 0,
      );
      return {
        ...raw,
        normalizedBuffer: wavBuffer,
        normalizedMimeType: 'audio/wav',
        sampleRateHz: metadata.sampleRateHz,
        channels: metadata.channels,
        durationMs: metadata.durationMs,
        wordTimings,
        visemeCues,
        normalizedViaFfmpeg: true,
      };
    }

    const fallbackDuration = raw.durationMs ?? Math.max(500, Math.round((request.text.split(/\s+/).length / 2.4) * 1000));
    const { wordTimings, visemeCues } = alignWordTimingsAndVisemes(
      request.text,
      fallbackDuration,
      options.timelineOffsetMs ?? 0,
    );
    return {
      ...raw,
      normalizedBuffer: raw.audioBuffer,
      normalizedMimeType: 'audio/wav',
      sampleRateHz: raw.sampleRateHz ?? 24000,
      channels: raw.channels ?? 1,
      durationMs: fallbackDuration,
      wordTimings,
      visemeCues,
      normalizedViaFfmpeg: false,
    };
  }

  /**
   * Synthesizes multi-speaker dialogue turns while enforcing speaker-to-voice continuity
   * across every turn and producing timeline-aligned MotionAudioTracks + lip-sync visemes.
   */
  async synthesizeDialogueSequence(
    turns: TtsDialogueTurn[],
    options: {
      defaultProvider?: TtsProviderId;
      defaultPauseMs?: number;
      normalizeWithFfmpeg?: boolean;
      signal?: AbortSignal;
    } = {},
  ): Promise<DialogueSequenceResult> {
    const speakerVoiceMap: Record<string, { provider: TtsProviderId; voice: string }> = {};
    const resolvedTurns: DialogueSequenceResult['turns'] = [];
    const audioTracks: MotionAudioTrack[] = [];
    const allWordTimings: TtsWordTiming[] = [];
    const allVisemeCues: TtsVisemeCue[] = [];
    let cursorMs = 0;

    for (const turn of turns) {
      const locked = speakerVoiceMap[turn.speakerId];
      const provider = locked?.provider ?? turn.provider ?? options.defaultProvider;
      const voice = locked?.voice ?? turn.voice;

      const output = await this.synthesize(
        {
          text: turn.text,
          provider,
          voice,
          languageCode: turn.languageCode,
          speakingRate: turn.speakingRate,
          stylePrompt: turn.stylePrompt,
          speakerId: turn.speakerId,
          signal: options.signal,
        },
        {
          normalizeWithFfmpeg: options.normalizeWithFfmpeg,
          timelineOffsetMs: cursorMs,
        },
      );

      if (!speakerVoiceMap[turn.speakerId]) {
        speakerVoiceMap[turn.speakerId] = { provider: output.provider, voice: output.voice };
      }

      const startMs = cursorMs;
      const endMs = startMs + output.durationMs;
      resolvedTurns.push({ turnId: turn.id, speakerId: turn.speakerId, startMs, endMs, output });
      allWordTimings.push(...output.wordTimings);
      allVisemeCues.push(...output.visemeCues);
      audioTracks.push({
        id: `vo-${turn.id}`,
        name: `Voiceover: ${turn.speakerId}`,
        src: `data:audio/wav;base64,${output.normalizedBuffer.toString('base64')}`,
        startMs,
        durationMs: output.durationMs,
        volume: 1,
        pan: 0,
        playbackRate: 1,
        fadeInMs: 25,
        fadeOutMs: 40,
        muted: false,
        role: 'voiceover',
        bus: 'voiceover',
      });

      cursorMs = endMs + Math.max(0, turn.pauseAfterMs ?? options.defaultPauseMs ?? 280);
    }

    return {
      turns: resolvedTurns,
      audioTracks,
      allWordTimings,
      allVisemeCues,
      totalDurationMs: cursorMs,
      speakerVoiceMap,
    };
  }
}
