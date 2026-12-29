import { GoogleGenAI } from '@google/genai';
import { z } from 'zod';
import { hashVoiceoverText } from '../src/lib/imessagePrank/prankTimeline';
import { PrankVoiceoverVoiceSchema, type PrankVoiceoverClip } from '../src/lib/imessagePrank/prankTypes';

export const PrankVoiceoverRequestSchema = z.object({
  lines: z
    .array(
      z.object({
        id: z.string().trim().min(1).max(80),
        role: z.enum(['hook', 'me', 'them']),
        text: z.string().trim().min(1).max(400),
        voice: PrankVoiceoverVoiceSchema.default('Kore'),
        styleHint: z.string().trim().max(180).optional(),
      }),
    )
    .min(1)
    .max(45),
});

export type PrankVoiceoverRequest = z.infer<typeof PrankVoiceoverRequestSchema>;

let cachedAudioAi: GoogleGenAI | null = null;
let cachedAudioApiKey = '';

function getGeminiAudioClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new Error('AI_NOT_CONFIGURED: GEMINI_API_KEY is missing.');
  }
  if (!cachedAudioAi || cachedAudioApiKey !== apiKey) {
    cachedAudioApiKey = apiKey;
    cachedAudioAi = new GoogleGenAI({
      apiKey,
      apiVersion: 'v1beta',
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });
  }
  return cachedAudioAi;
}

function measureWavDurationMs(wavBytes: Buffer): number {
  if (wavBytes.length >= 44 && wavBytes.subarray(0, 4).toString('ascii') === 'RIFF') {
    const byteRate = wavBytes.readUInt32LE(28);
    if (byteRate > 0) {
      let offset = 12;
      while (offset + 8 <= wavBytes.length) {
        const chunkId = wavBytes.subarray(offset, offset + 4).toString('ascii');
        const chunkSize = wavBytes.readUInt32LE(offset + 4);
        if (chunkId === 'data' && chunkSize > 0) {
          return Math.max(250, Math.min(28_000, Math.round((chunkSize / byteRate) * 1000)));
        }
        offset += 8 + chunkSize + (chunkSize % 2);
      }
      const fallbackData = Math.max(0, wavBytes.length - 44);
      return Math.max(250, Math.min(28_000, Math.round((fallbackData / byteRate) * 1000)));
    }
  }
  // Fallback for 24kHz mono 16-bit PCM WAV
  const pcmBytes = Math.max(0, wavBytes.length - 44);
  return Math.max(300, Math.min(28_000, Math.round((pcmBytes / 48_000) * 1000)));
}

function buildSpokenScriptPrompt(text: string, role: 'hook' | 'me' | 'them', styleHint?: string): string {
  const cleaned = text.replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, '').trim();
  const baseLine = cleaned || text.trim();
  const direction =
    styleHint?.trim() ||
    (role === 'hook'
      ? 'Read with energetic, punchy viral short-form storyteller delivery:'
      : role === 'me'
        ? 'Read casually and playfully like a quick text message:'
        : 'Read expressively with realistic emotional reaction:');
  return `${direction}\n${baseLine}`;
}

async function synthesizeSingleLine(
  ai: GoogleGenAI,
  line: PrankVoiceoverRequest['lines'][number],
): Promise<PrankVoiceoverClip> {
  const models = ['gemini-3.8-flash-lite-tts', 'gemini-3.8-flash-tts'] as const;
  let lastError: unknown = null;

  for (const model of models) {
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const interaction = await (ai.interactions as any).create({
        model,
        input: [{ type: 'text', text: buildSpokenScriptPrompt(line.text, line.role, line.styleHint) }],
        response_format: { type: 'audio' },
        generation_config: {
          speech_config: [{ language: 'en-US', voice: line.voice }],
        },
        store: false,
      });

      const rawBase64: string | undefined =
        interaction?.output_audio?.data ??
        interaction?.outputs?.find((out: { type?: string; data?: string }) => out?.type === 'audio')?.data;

      if (!rawBase64 || typeof rawBase64 !== 'string') {
        throw new Error('EMPTY_TTS_AUDIO');
      }

      const wavBytes = Buffer.from(rawBase64, 'base64');
      const durationMs = measureWavDurationMs(wavBytes);
      const mime = interaction?.output_audio?.mime_type || 'audio/wav';

      return {
        id: line.id,
        role: line.role,
        textHash: hashVoiceoverText(line.text, line.voice),
        audioUrl: `data:${mime};base64,${rawBase64}`,
        durationMs,
      };
    } catch (err) {
      lastError = err;
    }
  }

  throw lastError instanceof Error ? lastError : new Error('TTS_SYNTHESIS_FAILED');
}

export async function generatePrankVoiceoverClips(
  request: PrankVoiceoverRequest,
): Promise<PrankVoiceoverClip[]> {
  const ai = getGeminiAudioClient();
  const clips: PrankVoiceoverClip[] = [];

  // Process up to 3 lines concurrently to keep latency snappy while respecting rate limits
  const batchSize = 3;
  for (let i = 0; i < request.lines.length; i += batchSize) {
    const batch = request.lines.slice(i, i + batchSize);
    const results = await Promise.all(batch.map(line => synthesizeSingleLine(ai, line)));
    clips.push(...results);
  }

  return clips;
}
