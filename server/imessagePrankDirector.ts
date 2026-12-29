import crypto from 'node:crypto';
import { GoogleGenAI } from '@google/genai';
import { z } from 'zod';
import { buildGeminiModelFallbackChain, withGeminiModelFallback } from './gemini';
import { sanitizeSvg } from './svgSanitizer';
import {
  DEFAULT_DECOY_CAMERA_ROLL,
  DEFAULT_PRANK_ENDING,
  DEFAULT_PRANK_REALISM,
  DEFAULT_PRANK_STAGING,
  DEFAULT_PRANK_VOICEOVER,
  PrankMusicMoodSchema,
  PrankReelFormatSchema,
  PrankReelProjectSchema,
  PrankSfxCueSchema,
  type PrankBeat,
  type PrankPhotoAsset,
  type PrankReelFormat,
  type PrankReelProject,
} from '../src/lib/imessagePrank/prankTypes';

export const PRANK_GEMINI_MODEL = 'gemini-4-neon';

export function getPrankGeminiModel(
  configuredModel = process.env.GEMINI_PRANK_MODEL ?? process.env.GEMINI_MODEL,
): string {
  const trimmed = configuredModel?.trim();
  return trimmed ? trimmed : PRANK_GEMINI_MODEL;
}

export const PrankGenerateRequestSchema = z.object({
  prompt: z.string().trim().min(5, 'Describe the prank idea in at least 5 characters.').max(1000),
  format: PrankReelFormatSchema.default('ios-keyboard'),
  includeNotification: z.boolean().optional().default(false),
  musicMood: PrankMusicMoodSchema.optional(),
});
export type PrankGenerateRequest = z.infer<typeof PrankGenerateRequestSchema>;

export const PrankRegenerateVisualRequestSchema = z.object({
  prompt: z.string().trim().min(4).max(600),
  label: z.string().trim().min(1).max(120),
  escalationStage: z.number().int().min(1).max(5).default(2),
  aspectRatio: z.enum(['3:4', '9:16', '1:1']).default('3:4'),
});
export type PrankRegenerateVisualRequest = z.infer<typeof PrankRegenerateVisualRequestSchema>;

const AiPhotoPlanSchema = z.object({
  id: z.string().min(1).transform(s => s.slice(0, 40)),
  label: z.string().min(1).transform(s => s.slice(0, 100)),
  visualPrompt: z.string().min(4).transform(s => s.slice(0, 400)),
  isHookClip: z.boolean().catch(true),
  setting: z.enum(['outdoor', 'indoor', 'yard', 'worksite', 'street', 'selfie']).catch('indoor'),
  skyTop: z.string().transform(s => (/^#[0-9a-fA-F]{6}$/.test(s.trim()) ? s.trim() : '#38bdf8')).catch('#38bdf8'),
  groundColor: z.string().transform(s => (/^#[0-9a-fA-F]{6}$/.test(s.trim()) ? s.trim() : '#475569')).catch('#475569'),
  accentColor: z.string().transform(s => (/^#[0-9a-fA-F]{6}$/.test(s.trim()) ? s.trim() : '#f59e0b')).catch('#f59e0b'),
  heroEmoji: z.string().min(1).transform(s => s.trim().slice(0, 8)).catch('😱'),
  secondaryEmoji: z.string().transform(s => s.trim().slice(0, 8)).catch('🏠'),
  shortHeadline: z.string().transform(s => s.trim().slice(0, 36)).optional(),
});

const AiBeatPlanSchema = z.object({
  sender: z.enum(['me', 'them', 'notification']),
  kind: z.enum(['text', 'photo', 'notification', 'clear-screen']),
  text: z.string().transform(s => s.slice(0, 240)).optional(),
  photoId: z.string().transform(s => s.slice(0, 40)).optional(),
  notificationApp: z.string().transform(s => s.slice(0, 40)).optional(),
  notificationTitle: z.string().transform(s => s.slice(0, 80)).optional(),
  notificationSubtitle: z.string().transform(s => s.slice(0, 120)).optional(),
  sfx: PrankSfxCueSchema.catch('none'),
  clockDeltaMin: z.coerce.number().transform(n => Math.max(0, Math.min(5, Math.round(Number.isFinite(n) ? n : 0)))).catch(0),
});

const AiPrankScriptSchema = z.object({
  title: z.string().min(2).transform(s => s.trim().slice(0, 100)),
  hookCaption: z.string().min(2).transform(s => s.trim().slice(0, 130)),
  contactName: z.string().min(1).transform(s => s.trim().slice(0, 32)),
  contactSubtitle: z.string().transform(s => s.trim().slice(0, 36)).optional(),
  contactInitials: z.string().min(1).transform(s => s.trim().slice(0, 2).toUpperCase()).catch('PR'),
  contactColor: z.string().transform(s => (/^#[0-9a-fA-F]{6}$/.test(s.trim()) ? s.trim() : '#5E6472')).catch('#5E6472'),
  unreadBadge: z.coerce.number().transform(n => Math.max(0, Math.min(999, Math.round(Number.isFinite(n) ? n : 0)))).optional().catch(undefined),
  startTime: z.string().transform(s => {
    const m = s.match(/(\d{1,2}:\d{2})/);
    return m ? m[1] : '11:53';
  }).catch('11:53'),
  threadTimestamp: z.string().min(2).transform(s => s.trim().slice(0, 36)).catch('Today 11:53 PM'),
  musicMood: PrankMusicMoodSchema.catch('dramatic-strings'),
  photos: z.array(AiPhotoPlanSchema).min(2).transform(arr => arr.slice(0, 5)),
  beats: z.array(AiBeatPlanSchema).min(6).transform(arr => arr.slice(0, 28)),
});

function createPrankGeminiClient(apiKey = process.env.GEMINI_API_KEY): GoogleGenAI {
  const key = apiKey?.trim();
  if (!key) {
    throw new Error('AI_NOT_CONFIGURED');
  }
  return new GoogleGenAI({
    apiKey: key,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

type InteractionResponseLike = {
  output_text?: string;
  outputs?: Array<{ type?: string; text?: string }>;
  steps?: Array<{
    content?: Array<{ type?: string; text?: string }>;
    outputs?: Array<{ type?: string; text?: string }>;
  }>;
};

function extractInteractionText(interaction: InteractionResponseLike): string {
  if (typeof interaction.output_text === 'string' && interaction.output_text.trim()) {
    return interaction.output_text.trim();
  }
  const outputs = interaction.outputs ?? [];
  const textParts = outputs
    .filter(item => item.type === 'text' && typeof item.text === 'string')
    .map(item => item.text ?? '');
  if (textParts.length > 0) {
    return textParts.join('\n').trim();
  }
  const steps = interaction.steps ?? [];
  const stepParts: string[] = [];
  for (const step of steps) {
    for (const item of [...(step.content ?? []), ...(step.outputs ?? [])]) {
      if (item.type === 'text' && typeof item.text === 'string') {
        stepParts.push(item.text);
      }
    }
  }
  return stepParts.join('\n').trim();
}

function stripJsonFences(raw: string): string {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/^```(?:json)?\s*([\s\S]*?)```$/i);
  return fenced ? fenced[1].trim() : trimmed;
}

function matchBundledPhotoPack(prompt: string): {
  avatarUrl?: string;
  photos: Array<{ imageUrl: string; aspectRatio: '3:4' | '9:16' }>;
} | null {
  const lower = prompt.toLowerCase();
  if (/(paint|painter|white paint|bushes|lawn|roof)/.test(lower)) {
    return {
      avatarUrl: '/assets/prank-studio/dad-avatar.jpg',
      photos: [
        { imageUrl: '/assets/prank-studio/painter-step1.jpg', aspectRatio: '3:4' },
        { imageUrl: '/assets/prank-studio/painter-step2.jpg', aspectRatio: '3:4' },
        { imageUrl: '/assets/prank-studio/painter-step3.jpg', aspectRatio: '3:4' },
        { imageUrl: '/assets/prank-studio/painter-step4.jpg', aspectRatio: '3:4' },
      ],
    };
  }
  if (/(oil|crude|digging|trench|excavat|texas)/.test(lower)) {
    return {
      photos: [
        { imageUrl: '/assets/prank-studio/oil-step1.jpg', aspectRatio: '9:16' },
        { imageUrl: '/assets/prank-studio/oil-step2.jpg', aspectRatio: '9:16' },
        { imageUrl: '/assets/prank-studio/oil-step3.jpg', aspectRatio: '9:16' },
      ],
    };
  }
  return null;
}

function encodeSafeSvgDataUrl(rawSvg: string): string {
  const match = rawSvg.match(/<svg[\s\S]*<\/svg>/i);
  if (!match) {
    throw new Error('INVALID_SVG_ARTWORK');
  }
  const clean = sanitizeSvg(Buffer.from(match[0], 'utf8'));
  return `data:image/svg+xml;base64,${Buffer.from(clean).toString('base64')}`;
}

function escapeXmlText(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function buildFallbackPrankSceneSvg(label: string, stage: number, aspectRatio: '3:4' | '9:16' | '1:1'): string {
  const [w, h] = aspectRatio === '9:16' ? [720, 1280] : aspectRatio === '1:1' ? [720, 720] : [720, 960];
  const palettes: Array<[string, string, string]> = [
    ['#1e293b', '#334155', '#38bdf8'],
    ['#312e81', '#1e1b4b', '#f59e0b'],
    ['#450a0a', '#7f1d1d', '#f97316'],
    ['#18181b', '#3f3f46', '#ef4444'],
  ];
  const [c1, c2, accent] = palettes[Math.max(0, Math.min(palettes.length - 1, stage - 1))];
  const safeLabel = escapeXmlText(label.slice(0, 42));
  const raw = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">
    <defs>
      <linearGradient id="bg" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="${c1}"/>
        <stop offset="100%" stop-color="${c2}"/>
      </linearGradient>
    </defs>
    <rect width="${w}" height="${h}" fill="url(#bg)"/>
    <circle cx="${Math.round(w * 0.5)}" cy="${Math.round(h * 0.42)}" r="${Math.round(w * 0.24)}" fill="${accent}" opacity="0.22"/>
    <circle cx="${Math.round(w * 0.5)}" cy="${Math.round(h * 0.42)}" r="${Math.round(w * 0.14)}" fill="${accent}" opacity="0.88"/>
    <rect x="${Math.round(w * 0.1)}" y="${Math.round(h * 0.72)}" width="${Math.round(w * 0.8)}" height="96" rx="22" fill="rgba(0,0,0,0.48)"/>
    <text x="${Math.round(w * 0.5)}" y="${Math.round(h * 0.72 + 56)}" text-anchor="middle" fill="#ffffff" font-family="system-ui, sans-serif" font-size="30" font-weight="700">${safeLabel}</text>
  </svg>`;
  return encodeSafeSvgDataUrl(raw);
}

const SceneArtSpecSchema = z.object({
  setting: z.enum(['outdoor', 'indoor', 'yard', 'worksite', 'street', 'selfie']).catch('indoor'),
  skyTop: z.string().transform(s => (/^#[0-9a-fA-F]{6}$/.test(s.trim()) ? s.trim() : '#38bdf8')).catch('#38bdf8'),
  skyBottom: z.string().transform(s => (/^#[0-9a-fA-F]{6}$/.test(s.trim()) ? s.trim() : '#bae6fd')).catch('#bae6fd'),
  groundColor: z.string().transform(s => (/^#[0-9a-fA-F]{6}$/.test(s.trim()) ? s.trim() : '#475569')).catch('#475569'),
  accentColor: z.string().transform(s => (/^#[0-9a-fA-F]{6}$/.test(s.trim()) ? s.trim() : '#f59e0b')).catch('#f59e0b'),
  heroEmoji: z.string().min(1).transform(s => s.trim().slice(0, 8)).catch('😱'),
  secondaryEmoji: z.string().transform(s => s.trim().slice(0, 8)).catch('🏠'),
  detailEmojis: z.array(z.string().transform(s => s.trim().slice(0, 8))).catch(['💥', '👀']),
  shortHeadline: z.string().min(1).transform(s => s.trim().slice(0, 36)).catch('WAIT A SECOND...'),
});

function renderRichCandidSceneSvg(
  spec: z.infer<typeof SceneArtSpecSchema>,
  stage: number,
  aspectRatio: '3:4' | '9:16' | '1:1',
): string {
  const [w, h] = aspectRatio === '9:16' ? [720, 1280] : aspectRatio === '1:1' ? [720, 720] : [720, 960];
  const horizonY = Math.round(h * 0.56);
  const safeHero = escapeXmlText(spec.heroEmoji);
  const safeSecondary = escapeXmlText(spec.secondaryEmoji);
  const safeHeadline = escapeXmlText(spec.shortHeadline);
  const d0 = escapeXmlText(spec.detailEmojis[0] ?? '👀');
  const d1 = escapeXmlText(spec.detailEmojis[1] ?? '💥');
  const chaosCount = Math.min(8, 2 + stage * 2);
  const chaosBlobs = Array.from({ length: chaosCount }, (_, i) => {
    const cx = Math.round(((i * 173 + stage * 89) % (w - 140)) + 70);
    const cy = Math.round(horizonY - 90 + ((i * 131 + stage * 53) % Math.round(h * 0.32)));
    const r = 24 + ((i * 17 + stage * 9) % 44);
    return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${spec.accentColor}" opacity="${(0.16 + stage * 0.05).toFixed(2)}"/>`;
  }).join('');

  const backdropDecor = spec.setting === 'indoor'
    ? `<rect x="76" y="${Math.round(h * 0.14)}" width="210" height="230" rx="12" fill="${spec.skyTop}" stroke="#e2e8f0" stroke-width="10"/>
       <line x1="181" y1="${Math.round(h * 0.14)}" x2="181" y2="${Math.round(h * 0.14 + 230)}" stroke="#e2e8f0" stroke-width="8"/>
       <line x1="76" y1="${Math.round(h * 0.14 + 115)}" x2="286" y2="${Math.round(h * 0.14 + 115)}" stroke="#e2e8f0" stroke-width="8"/>
       <rect x="0" y="${horizonY - 14}" width="${w}" height="18" fill="rgba(255,255,255,0.22)"/>`
    : `<circle cx="${Math.round(w * 0.78)}" cy="${Math.round(h * 0.17)}" r="54" fill="#fef08a" opacity="0.85"/>
       <path d="M 0 ${horizonY} Q ${Math.round(w * 0.28)} ${horizonY - 95} ${Math.round(w * 0.55)} ${horizonY} T ${w} ${horizonY} L ${w} ${horizonY + 40} L 0 ${horizonY + 40} Z" fill="rgba(15,23,42,0.18)"/>`;

  const raw = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">
    <defs>
      <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="${spec.skyTop}"/>
        <stop offset="100%" stop-color="${spec.skyBottom}"/>
      </linearGradient>
      <linearGradient id="ground" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="${spec.groundColor}"/>
        <stop offset="100%" stop-color="#0f172a"/>
      </linearGradient>
      <radialGradient id="vig" cx="50%" cy="46%" r="68%">
        <stop offset="55%" stop-color="rgba(0,0,0,0)"/>
        <stop offset="100%" stop-color="rgba(0,0,0,0.44)"/>
      </radialGradient>
    </defs>
    <rect width="${w}" height="${horizonY + 12}" fill="url(#sky)"/>
    ${backdropDecor}
    <rect x="0" y="${horizonY}" width="${w}" height="${h - horizonY}" fill="url(#ground)"/>
    <ellipse cx="${Math.round(w * 0.5)}" cy="${Math.round(h * 0.69)}" rx="${Math.round(w * 0.34)}" ry="38" fill="rgba(0,0,0,0.34)"/>
    ${chaosBlobs}
    <text x="${Math.round(w * 0.72)}" y="${Math.round(h * 0.48)}" text-anchor="middle" font-size="148">${safeSecondary}</text>
    <text x="${Math.round(w * 0.44)}" y="${Math.round(h * 0.62)}" text-anchor="middle" font-size="220">${safeHero}</text>
    <text x="${Math.round(w * 0.22)}" y="${Math.round(h * 0.36)}" text-anchor="middle" font-size="88">${d0}</text>
    <text x="${Math.round(w * 0.80)}" y="${Math.round(h * 0.66)}" text-anchor="middle" font-size="94">${d1}</text>
    <rect width="${w}" height="${h}" fill="url(#vig)"/>
    <rect x="34" y="${h - 118}" width="${w - 68}" height="74" rx="20" fill="rgba(10,12,18,0.68)"/>
    <text x="${Math.round(w * 0.5)}" y="${h - 70}" text-anchor="middle" fill="#ffffff" font-family="system-ui, -apple-system, sans-serif" font-size="30" font-weight="700">${safeHeadline}</text>
  </svg>`;
  return encodeSafeSvgDataUrl(raw);
}

export async function generatePrankSceneArtworkWithGemini(
  req: PrankRegenerateVisualRequest,
  clientOverride?: GoogleGenAI,
  options: { model?: string; retryBaseDelayMs?: number } = {},
): Promise<string> {
  const client = clientOverride ?? createPrankGeminiClient();
  const modelChain = buildGeminiModelFallbackChain(options.model ?? getPrankGeminiModel());

  const artSchema = {
    type: 'object',
    required: ['setting', 'skyTop', 'skyBottom', 'groundColor', 'accentColor', 'heroEmoji', 'secondaryEmoji', 'detailEmojis', 'shortHeadline'],
    properties: {
      setting: { type: 'string', enum: ['outdoor', 'indoor', 'yard', 'worksite', 'street', 'selfie'] },
      skyTop: { type: 'string' },
      skyBottom: { type: 'string' },
      groundColor: { type: 'string' },
      accentColor: { type: 'string' },
      heroEmoji: { type: 'string' },
      secondaryEmoji: { type: 'string' },
      detailEmojis: { type: 'array', items: { type: 'string' } },
      shortHeadline: { type: 'string' },
    },
  };

  const callPromise = withGeminiModelFallback(
    modelChain,
    async (model) =>
      client.interactions.create({
        model,
        system_instruction: 'Return ONLY JSON describing the visual colors, setting, expressive emojis, and 3-5 word candid photo caption for this funny prank snapshot.',
        input: `Label: ${req.label}\nStage: ${req.escalationStage}/4\nScene: ${req.prompt}`,
        response_format: artSchema,
        generation_config: {
          thinking_level: 'low',
        },
        store: false,
      }),
    { baseDelayMs: options.retryBaseDelayMs },
  ).then(({ result }) => result);

  const timeoutPromise = new Promise<never>((_resolve, reject) => {
    setTimeout(() => reject(new Error('SVG_GENERATION_TIMEOUT')), 35_000);
  });

  try {
    const interaction = await Promise.race([callPromise, timeoutPromise]);
    const text = extractInteractionText(interaction as InteractionResponseLike);
    const parsed = SceneArtSpecSchema.parse(JSON.parse(stripJsonFences(text)));
    return renderRichCandidSceneSvg(parsed, req.escalationStage, req.aspectRatio);
  } catch {
    return buildFallbackPrankSceneSvg(req.label, req.escalationStage, req.aspectRatio);
  }
}

export async function generatePrankReelProjectWithGemini(
  req: PrankGenerateRequest,
  clientOverride?: GoogleGenAI,
  options: { model?: string; retryBaseDelayMs?: number; onProgress?: (progress: { stage: string; label: string; percent: number; completedPhotos?: number; totalPhotos?: number }) => void } = {},
): Promise<PrankReelProject> {
  const report = options.onProgress ?? (() => undefined);
  report({ stage: 'script', label: 'Writing the prank script with Gemini…', percent: 12 });
  const client = clientOverride ?? createPrankGeminiClient();
  const modelChain = buildGeminiModelFallbackChain(options.model ?? getPrankGeminiModel());

  const scriptSystemInstruction = [
    'You are the showrunner and comedy writer for viral 9:16 iMessage prank Reels & TikTok videos.',
    'Write an insanely funny, realistic, escalating iMessage prank conversation matching the exact viral comedy rhythm:',
    '- Cold-open hook caption: punchy TikTok style, e.g. "pranking my landlord i adopted a giraffe 😂💀".',
    '- Prankster ("me"): casual lowercase texting, deadpan calmness, slight slang ("yeah", "ngl", "bro", "idk", "💀", "😭") while sending progressively more absurd photo proof.',
    '- Victim ("them"): starts calm & normal, then escalates into hilarious disbelief and ALL-CAPS panic ("WHY IS IT IN THE KITCHEN?!", "I AM DRIVING OVER RIGHT NOW").',
    '- Include 4 distinct escalating photos (photo-1 normal/innocent setup -> photo-2 first wild twist -> photo-3 ridiculous chaos -> photo-4 unbelievable climax or awkward selfie with chaos behind).',
    '- Pair every shocking photo (photo-2, photo-3, photo-4) with sfx: "vine-boom", and pair ALL-CAPS panic messages with sfx: "dramatic-hit".',
    req.format === 'overlay-bg'
      ? '- Because this is Format B (overlay-bg), insert one {"sender":"me","kind":"clear-screen","sfx":"none","clockDeltaMin":0} beat roughly halfway through so the floating overlay clears cleanly for act 2!'
      : '- Because this is Format A (ios-keyboard), keep a continuous scrolling iMessage conversation with realistic 1-minute clock increments across acts.',
    req.includeNotification
      ? '- Include exactly ONE fun mid-story floating iOS push notification beat (sender: "notification", kind: "notification", notificationApp, notificationTitle, notificationSubtitle, sfx: "notif-ping") for comedic timing.'
      : '- Do not include notification beats unless the user prompt explicitly asks for one.',
    'Keep all characters fictional and comedy lighthearted/harmless (no real harm, hate, or illegal instructions).',
    'Return ONLY valid JSON matching the exact schema.',
  ].join('\n');

  const jsonSchema = {
    type: 'object',
    required: [
      'title',
      'hookCaption',
      'contactName',
      'contactInitials',
      'contactColor',
      'startTime',
      'threadTimestamp',
      'musicMood',
      'photos',
      'beats',
    ],
    properties: {
      title: { type: 'string' },
      hookCaption: { type: 'string' },
      contactName: { type: 'string' },
      contactSubtitle: { type: 'string' },
      contactInitials: { type: 'string' },
      contactColor: { type: 'string' },
      unreadBadge: { type: 'integer' },
      startTime: { type: 'string' },
      threadTimestamp: { type: 'string' },
      musicMood: { type: 'string', enum: ['dramatic-strings', 'suspense-pizzicato', 'chaotic-orchestra', 'sneaky-comedy', 'tension-riser', 'silent'] },
      photos: {
        type: 'array',
        items: {
          type: 'object',
          required: ['id', 'label', 'visualPrompt', 'isHookClip', 'setting', 'skyTop', 'groundColor', 'accentColor', 'heroEmoji', 'secondaryEmoji'],
          properties: {
            id: { type: 'string' },
            label: { type: 'string' },
            visualPrompt: { type: 'string' },
            isHookClip: { type: 'boolean' },
            setting: { type: 'string', enum: ['outdoor', 'indoor', 'yard', 'worksite', 'street', 'selfie'] },
            skyTop: { type: 'string' },
            groundColor: { type: 'string' },
            accentColor: { type: 'string' },
            heroEmoji: { type: 'string' },
            secondaryEmoji: { type: 'string' },
            shortHeadline: { type: 'string' },
          },
        },
      },
      beats: {
        type: 'array',
        items: {
          type: 'object',
          required: ['sender', 'kind', 'sfx', 'clockDeltaMin'],
          properties: {
            sender: { type: 'string', enum: ['me', 'them', 'notification'] },
            kind: { type: 'string', enum: ['text', 'photo', 'notification', 'clear-screen'] },
            text: { type: 'string' },
            photoId: { type: 'string' },
            notificationApp: { type: 'string' },
            notificationTitle: { type: 'string' },
            notificationSubtitle: { type: 'string' },
            sfx: { type: 'string', enum: ['none', 'vine-boom', 'dramatic-hit', 'record-scratch', 'bruh-drop', 'alert-siren', 'cash-register', 'glass-shatter', 'notif-ping'] },
            clockDeltaMin: { type: 'integer' },
          },
        },
      },
    },
  };

  const { result: scriptInteraction } = await withGeminiModelFallback(
    modelChain,
    async (model) =>
      client.interactions.create({
        model,
        system_instruction: scriptSystemInstruction,
        input: `User Prank Prompt:\n${req.prompt}\n\nTarget Format: ${req.format}\nPreferred Music Mood: ${req.musicMood ?? 'choose best comedic match'}`,
        response_format: jsonSchema,
        generation_config: {
          thinking_level: 'low',
        },
        store: false,
      }),
    { baseDelayMs: options.retryBaseDelayMs },
  );

  report({ stage: 'script_validation', label: 'Gemini returned the script. Checking the conversation and scene plan…', percent: 48 });
  const rawText = extractInteractionText(scriptInteraction as InteractionResponseLike);
  if (!rawText) {
    throw new Error('EMPTY_AI_RESPONSE');
  }

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(stripJsonFences(rawText));
  } catch {
    throw new Error('INVALID_AI_JSON');
  }

  const parsed = AiPrankScriptSchema.safeParse(parsedJson);
  if (!parsed.success) {
    throw new Error(`INVALID_AI_SCRIPT: ${parsed.error.issues[0]?.message ?? 'Malformed script'}`);
  }

  const script = parsed.data;
  report({ stage: 'photos', label: `Preparing scene visuals (0 of ${script.photos.length})…`, percent: 56, completedPhotos: 0, totalPhotos: script.photos.length });
  const bundledPack = matchBundledPhotoPack(req.prompt);
  const targetRatio: '3:4' | '9:16' = req.format === 'overlay-bg' ? '9:16' : '3:4';

  // Assign bundled photorealistic packs when relevant, or render rich Gemini-directed candid scene SVGs immediately
  const photos: PrankPhotoAsset[] = script.photos.map((photoPlan, idx) => {
    report({ stage: 'photos', label: `Preparing scene ${idx + 1} of ${script.photos.length}: ${photoPlan.label}`, percent: 56 + Math.round(((idx + 0.5) / script.photos.length) * 25), completedPhotos: idx, totalPhotos: script.photos.length });
    if (bundledPack && bundledPack.photos[idx]) {
      return {
        id: photoPlan.id,
        label: photoPlan.label,
        captionPrompt: photoPlan.visualPrompt,
        imageUrl: bundledPack.photos[idx].imageUrl,
        aspectRatio: bundledPack.photos[idx].aspectRatio,
        isHookClip: photoPlan.isHookClip,
      };
    }
    const svgDataUrl = renderRichCandidSceneSvg(
      {
        setting: photoPlan.setting,
        skyTop: photoPlan.skyTop,
        skyBottom: photoPlan.setting === 'indoor' ? '#e2e8f0' : '#bae6fd',
        groundColor: photoPlan.groundColor,
        accentColor: photoPlan.accentColor,
        heroEmoji: photoPlan.heroEmoji,
        secondaryEmoji: photoPlan.secondaryEmoji,
        detailEmojis: idx >= 2 ? ['😱', '💥'] : ['👀', '✨'],
        shortHeadline: photoPlan.shortHeadline || photoPlan.label.slice(0, 36),
      },
      Math.min(5, idx + 1),
      targetRatio,
    );
    report({ stage: 'photos', label: `Scene ${idx + 1} of ${script.photos.length} ready`, percent: 56 + Math.round(((idx + 1) / script.photos.length) * 25), completedPhotos: idx + 1, totalPhotos: script.photos.length });
    return {
      id: photoPlan.id,
      label: photoPlan.label,
      captionPrompt: photoPlan.visualPrompt,
      imageUrl: svgDataUrl,
      aspectRatio: targetRatio,
      isHookClip: photoPlan.isHookClip,
    };
  });

  report({ stage: 'timeline', label: 'Building the iMessage conversation timeline and sound cues…', percent: 86, completedPhotos: photos.length, totalPhotos: photos.length });
  const photoIdSet = new Set(photos.map(p => p.id));
  const normalizedBeats: PrankBeat[] = script.beats.map((b, idx) => ({
    id: `beat-${idx + 1}`,
    sender: b.sender,
    kind: b.kind,
    text: b.text,
    photoId: b.kind === 'photo'
      ? (b.photoId && photoIdSet.has(b.photoId) ? b.photoId : photos[Math.min(idx, photos.length - 1)]?.id)
      : undefined,
    notificationApp: b.notificationApp,
    notificationTitle: b.notificationTitle,
    notificationSubtitle: b.notificationSubtitle,
    pauseAfterMs: b.kind === 'photo' ? 1150 : b.kind === 'clear-screen' ? 260 : 760,
    sfx: b.sfx,
    reaction: 'none',
    clockDeltaMin: b.clockDeltaMin,
  }));

  const hookIds = photos.filter(p => p.isHookClip).map(p => p.id);
  const now = new Date().toISOString();

  const project: PrankReelProject = {
    id: `prank-${crypto.randomBytes(5).toString('hex')}`,
    title: script.title,
    prompt: req.prompt,
    format: req.format as PrankReelFormat,
    createdAt: now,
    updatedAt: now,
    hook: {
      enabled: true,
      caption: script.hookCaption,
      photoIds: hookIds.length >= 2 ? hookIds.slice(0, 4) : photos.slice(-3).map(p => p.id),
      clipDurationMs: 920,
    },
    contact: {
      name: script.contactName,
      subtitle: script.contactSubtitle || undefined,
      avatarUrl: bundledPack?.avatarUrl,
      avatarInitials: script.contactInitials.slice(0, 2).toUpperCase(),
      avatarColor: script.contactColor,
      unreadBadge: req.format === 'overlay-bg' ? (script.unreadBadge ?? 107) : script.unreadBadge,
      startTime: script.startTime,
      threadTimestamp: script.threadTimestamp,
    },
    chatContacts: [],
    backgroundPhotoId: req.format === 'overlay-bg' ? (photos[1]?.id ?? photos[0]?.id) : undefined,
    photos,
    decoyPhotos: DEFAULT_DECOY_CAMERA_ROLL,
    beats: normalizedBeats,
    audio: {
      musicMood: req.musicMood ?? script.musicMood,
      musicVolume: 0.45,
      sfxEnabled: true,
      sfxVolume: 0.88,
      keyboardSfxEnabled: true,
    },
    realism: { ...DEFAULT_PRANK_REALISM },
    staging: { ...DEFAULT_PRANK_STAGING, mode: req.format === 'overlay-bg' ? 'fullscreen' : 'pov-hand' },
    ending: { ...DEFAULT_PRANK_ENDING, type: 'incoming-call', callerName: script.contactName, callerSubtitle: 'mobile' },
    voiceover: { ...DEFAULT_PRANK_VOICEOVER },
    typingSpeed: 'natural',
  };

  const validatedProject = PrankReelProjectSchema.parse(project);
  report({ stage: 'complete', label: 'Your prank reel is ready.', percent: 100, completedPhotos: photos.length, totalPhotos: photos.length });
  return validatedProject;
}
