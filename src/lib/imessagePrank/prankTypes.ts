import { z } from 'zod';

export const PrankReelFormatSchema = z.enum(['ios-keyboard', 'overlay-bg']);
export type PrankReelFormat = z.infer<typeof PrankReelFormatSchema>;

export const PrankMusicMoodSchema = z.enum([
  'dramatic-strings',
  'suspense-pizzicato',
  'chaotic-orchestra',
  'sneaky-comedy',
  'tension-riser',
  'silent',
]);
export type PrankMusicMood = z.infer<typeof PrankMusicMoodSchema>;

export const PrankTypingSpeedSchema = z.enum(['fast', 'natural', 'dramatic']);
export type PrankTypingSpeed = z.infer<typeof PrankTypingSpeedSchema>;

export const PrankSfxCueSchema = z.enum([
  'none',
  'vine-boom',
  'dramatic-hit',
  'record-scratch',
  'bruh-drop',
  'alert-siren',
  'cash-register',
  'glass-shatter',
  'notif-ping',
]);
export type PrankSfxCue = z.infer<typeof PrankSfxCueSchema>;

export const PrankReactionSchema = z.enum([
  'none',
  'haha',
  'exclamation',
  'question',
  'heart',
  'thumbs-down',
]);
export type PrankReaction = z.infer<typeof PrankReactionSchema>;

export const PrankMessageFontSizeSchema = z.enum(['compact', 'standard', 'reels', 'jumbo']);
export type PrankMessageFontSize = z.infer<typeof PrankMessageFontSizeSchema>;

export const PrankStagingModeSchema = z.enum(['fullscreen', 'pov-hand', 'studio-tilt']);
export type PrankStagingMode = z.infer<typeof PrankStagingModeSchema>;

export const PrankStageBackdropSchema = z.enum(['bedroom-night', 'cafe-warm', 'car-night', 'studio-dark']);
export type PrankStageBackdrop = z.infer<typeof PrankStageBackdropSchema>;

export const PrankHandMotionSchema = z.enum(['off', 'subtle', 'natural']);
export type PrankHandMotion = z.infer<typeof PrankHandMotionSchema>;

export const PrankHandSkinToneSchema = z.enum(['warm-deep', 'warm-medium', 'golden-tan', 'fair']);
export type PrankHandSkinTone = z.infer<typeof PrankHandSkinToneSchema>;

export const PrankStagingSettingsSchema = z.object({
  mode: PrankStagingModeSchema.default('pov-hand'),
  backdrop: PrankStageBackdropSchema.default('bedroom-night'),
  handMotion: PrankHandMotionSchema.default('subtle'),
  skinTone: PrankHandSkinToneSchema.default('warm-medium'),
  twistZoom: z.boolean().default(true),
});
export type PrankStagingSettings = z.infer<typeof PrankStagingSettingsSchema>;

export const DEFAULT_PRANK_STAGING: PrankStagingSettings = {
  mode: 'pov-hand',
  backdrop: 'bedroom-night',
  handMotion: 'subtle',
  skinTone: 'warm-medium',
  twistZoom: true,
};

export const PrankEndingTypeSchema = z.enum(['none', 'incoming-call', 'part-2-card', 'typing-suspense']);
export type PrankEndingType = z.infer<typeof PrankEndingTypeSchema>;

export const PrankEndingSettingsSchema = z.object({
  type: PrankEndingTypeSchema.default('none'),
  callerName: z.string().trim().max(48).default(''),
  callerSubtitle: z.string().trim().max(48).default('mobile'),
  cliffhangerText: z.string().trim().max(120).default('PART 2? 👀'),
  cliffhangerSubtext: z.string().trim().max(140).default('Comment what happens next'),
  durationMs: z.number().int().min(1800).max(6500).default(3200),
});
export type PrankEndingSettings = z.infer<typeof PrankEndingSettingsSchema>;

export const DEFAULT_PRANK_ENDING: PrankEndingSettings = {
  type: 'none',
  callerName: '',
  callerSubtitle: 'mobile',
  cliffhangerText: 'PART 2? 👀',
  cliffhangerSubtext: 'Comment what happens next',
  durationMs: 3200,
};

export const PrankVoiceoverScopeSchema = z.enum(['hook-only', 'all-messages']);
export type PrankVoiceoverScope = z.infer<typeof PrankVoiceoverScopeSchema>;

export const PrankVoiceoverVoiceSchema = z.enum(['Kore', 'Puck', 'Charon', 'Fenrir', 'Zephyr']);
export type PrankVoiceoverVoice = z.infer<typeof PrankVoiceoverVoiceSchema>;

export const PrankVoiceoverClipSchema = z.object({
  id: z.string().trim().min(1).max(80),
  role: z.enum(['hook', 'me', 'them']),
  textHash: z.string().trim().min(1).max(120),
  audioUrl: z.string().trim().min(1).max(5_000_000),
  durationMs: z.number().int().min(150).max(30_000),
});
export type PrankVoiceoverClip = z.infer<typeof PrankVoiceoverClipSchema>;

export const PrankVoiceoverSettingsSchema = z.object({
  enabled: z.boolean().default(false),
  scope: PrankVoiceoverScopeSchema.default('hook-only'),
  narratorVoice: PrankVoiceoverVoiceSchema.default('Kore'),
  senderVoice: PrankVoiceoverVoiceSchema.default('Puck'),
  contactVoice: PrankVoiceoverVoiceSchema.default('Charon'),
  volume: z.number().min(0).max(1).default(0.95),
  duckMusicLevel: z.number().min(0.1).max(1).default(0.32),
  clips: z.array(PrankVoiceoverClipSchema).max(65).default([]),
});
export type PrankVoiceoverSettings = z.infer<typeof PrankVoiceoverSettingsSchema>;

export const DEFAULT_PRANK_VOICEOVER: PrankVoiceoverSettings = {
  enabled: false,
  scope: 'hook-only',
  narratorVoice: 'Kore',
  senderVoice: 'Puck',
  contactVoice: 'Charon',
  volume: 0.95,
  duckMusicLevel: 0.32,
  clips: [],
};

export const PrankRealismSettingsSchema = z.object({
  showDynamicIsland: z.boolean().default(true),
  showReadReceipts: z.boolean().default(true),
  batteryPercent: z.number().int().min(5).max(100).default(84),
  carrierLabel: z.enum(['5G', 'LTE', 'Wi-Fi']).default('5G'),
  impactShake: z.boolean().default(true),
  messageFontSize: PrankMessageFontSizeSchema.default('reels'),
});
export type PrankRealismSettings = z.infer<typeof PrankRealismSettingsSchema>;

export const DEFAULT_PRANK_REALISM: PrankRealismSettings = {
  showDynamicIsland: true,
  showReadReceipts: true,
  batteryPercent: 84,
  carrierLabel: '5G',
  impactShake: true,
  messageFontSize: 'reels',
};

export const PrankPhotoAssetSchema = z.object({
  id: z.string().trim().min(1).max(80),
  label: z.string().trim().min(1).max(120),
  captionPrompt: z.string().trim().max(600).default(''),
  imageUrl: z.string().trim().min(1).max(2_500_000),
  aspectRatio: z.enum(['3:4', '9:16', '1:1']).default('3:4'),
  isHookClip: z.boolean().optional(),
  decoy: z.boolean().optional(),
});
export type PrankPhotoAsset = z.infer<typeof PrankPhotoAssetSchema>;

export const PrankBeatSchema = z.object({
  id: z.string().trim().min(1).max(80),
  sender: z.enum(['me', 'them', 'notification']),
  kind: z.enum(['text', 'photo', 'notification', 'clear-screen']),
  text: z.string().max(400).optional(),
  photoId: z.string().max(80).optional(),
  notificationApp: z.string().max(60).optional(),
  notificationTitle: z.string().max(120).optional(),
  notificationSubtitle: z.string().max(180).optional(),
  typingMs: z.number().int().min(0).max(12_000).optional(),
  pauseAfterMs: z.number().int().min(100).max(8_000).default(850),
  sfx: PrankSfxCueSchema.default('none'),
  reaction: PrankReactionSchema.default('none'),
  clockDeltaMin: z.number().int().min(0).max(15).default(0),
  /** Contact thread shown in the shared phone UI; omitted means the primary contact. */
  chatId: z.string().trim().min(1).max(80).optional(),
});
export type PrankBeat = z.infer<typeof PrankBeatSchema>;

export const PrankContactSchema = z.object({
  name: z.string().trim().min(1).max(40),
  subtitle: z.string().trim().max(48).optional(),
  avatarUrl: z.string().trim().max(2_500_000).optional(),
  avatarInitials: z.string().trim().min(1).max(3).default('D'),
  avatarColor: z.string().regex(/^#[0-9a-fA-F]{6}$/).default('#5E6472'),
  unreadBadge: z.number().int().min(0).max(999).optional(),
  startTime: z.string().regex(/^\d{1,2}:\d{2}$/).default('11:53'),
  threadTimestamp: z.string().trim().min(1).max(40).default('Today 11:53 PM'),
});
export type PrankContact = z.infer<typeof PrankContactSchema>;

export const PrankHookConfigSchema = z.object({
  enabled: z.boolean().default(true),
  caption: z.string().trim().max(160).default(''),
  photoIds: z.array(z.string().min(1).max(80)).max(6).default([]),
  clipDurationMs: z.number().int().min(450).max(2500).default(920),
});
export type PrankHookConfig = z.infer<typeof PrankHookConfigSchema>;

export const PrankAudioSettingsSchema = z.object({
  musicMood: PrankMusicMoodSchema.default('dramatic-strings'),
  musicVolume: z.number().min(0).max(1).default(0.45),
  sfxEnabled: z.boolean().default(true),
  sfxVolume: z.number().min(0).max(1).default(0.85),
  keyboardSfxEnabled: z.boolean().default(true),
});
export type PrankAudioSettings = z.infer<typeof PrankAudioSettingsSchema>;

export const PrankReelProjectSchema = z.object({
  id: z.string().trim().min(1).max(80),
  title: z.string().trim().min(1).max(120),
  prompt: z.string().trim().max(1200).default(''),
  format: PrankReelFormatSchema.default('ios-keyboard'),
  createdAt: z.string(),
  updatedAt: z.string(),
  hook: PrankHookConfigSchema,
  contact: PrankContactSchema,
  /** Additional contacts available in the same phone's chat list. */
  chatContacts: z.array(z.object({ id: z.string().trim().min(1).max(80), contact: PrankContactSchema })).max(12).default([]),
  backgroundPhotoId: z.string().max(80).optional(),
  photos: z.array(PrankPhotoAssetSchema).min(1).max(16),
  decoyPhotos: z.array(PrankPhotoAssetSchema).max(8).default([]),
  beats: z.array(PrankBeatSchema).min(1).max(60),
  audio: PrankAudioSettingsSchema,
  realism: PrankRealismSettingsSchema.default(DEFAULT_PRANK_REALISM),
  staging: PrankStagingSettingsSchema.default(DEFAULT_PRANK_STAGING),
  ending: PrankEndingSettingsSchema.default(DEFAULT_PRANK_ENDING),
  voiceover: PrankVoiceoverSettingsSchema.default(DEFAULT_PRANK_VOICEOVER),
  typingSpeed: PrankTypingSpeedSchema.default('natural'),
});
export type PrankReelProject = z.infer<typeof PrankReelProjectSchema>;

export type PrankSoundPreset = {
  id: string;
  name: string;
  description: string;
  audio: PrankAudioSettings;
  impactShake: boolean;
  defaultPhotoSfx: PrankSfxCue;
  defaultPanicSfx: PrankSfxCue;
};

export const PRANK_SOUND_FX_PRESETS: ReadonlyArray<PrankSoundPreset> = [
  {
    id: 'viral-chaos',
    name: 'Classic Viral Chaos',
    description: 'Dramatic strings, crisp iOS key taps, punchy Vine booms, and micro-shake impacts.',
    audio: {
      musicMood: 'dramatic-strings',
      musicVolume: 0.44,
      sfxEnabled: true,
      sfxVolume: 0.9,
      keyboardSfxEnabled: true,
    },
    impactShake: true,
    defaultPhotoSfx: 'vine-boom',
    defaultPanicSfx: 'dramatic-hit',
  },
  {
    id: 'raw-screen-recording',
    name: 'Raw iPhone Recording',
    description: 'Zero background music — pure ultra-authentic iOS typing clicks, swooshes, and chimes.',
    audio: {
      musicMood: 'silent',
      musicVolume: 0,
      sfxEnabled: true,
      sfxVolume: 0.92,
      keyboardSfxEnabled: true,
    },
    impactShake: false,
    defaultPhotoSfx: 'none',
    defaultPanicSfx: 'none',
  },
  {
    id: 'boss-escalation',
    name: 'Boss Panic Escalation',
    description: 'Fast chaotic orchestra with heavy stingers and panic sirens for Format B overlays.',
    audio: {
      musicMood: 'chaotic-orchestra',
      musicVolume: 0.48,
      sfxEnabled: true,
      sfxVolume: 0.94,
      keyboardSfxEnabled: true,
    },
    impactShake: true,
    defaultPhotoSfx: 'vine-boom',
    defaultPanicSfx: 'dramatic-hit',
  },
  {
    id: 'sneaky-prankster',
    name: 'Sneaky Comedy Setup',
    description: 'Playful mischievous plucks with record-scratch punchlines and comedic bruh drops.',
    audio: {
      musicMood: 'sneaky-comedy',
      musicVolume: 0.46,
      sfxEnabled: true,
      sfxVolume: 0.88,
      keyboardSfxEnabled: true,
    },
    impactShake: true,
    defaultPhotoSfx: 'bruh-drop',
    defaultPanicSfx: 'record-scratch',
  },
  {
    id: 'thriller-suspense',
    name: 'Suspense Tension Build',
    description: 'Dark rising pulse with subtle pizzicato tension and shattering glass climax hits.',
    audio: {
      musicMood: 'tension-riser',
      musicVolume: 0.5,
      sfxEnabled: true,
      sfxVolume: 0.92,
      keyboardSfxEnabled: true,
    },
    impactShake: true,
    defaultPhotoSfx: 'vine-boom',
    defaultPanicSfx: 'glass-shatter',
  },
];

export const PRANK_SFX_CATALOG: ReadonlyArray<{
  id: PrankSfxCue;
  label: string;
  shortDesc: string;
}> = [
  { id: 'none', label: 'No Extra SFX', shortDesc: 'Standard iOS send/receive only' },
  { id: 'vine-boom', label: 'Vine Bass Boom', shortDesc: 'Deep iconic shock sub-drop' },
  { id: 'dramatic-hit', label: 'Dramatic Sting', shortDesc: 'Orchestral panic hit' },
  { id: 'record-scratch', label: 'Record Scratch', shortDesc: 'Freeze-frame vinyl rewind' },
  { id: 'bruh-drop', label: 'Bruh Bass Drop', shortDesc: 'Deadpan comedic pitch drop' },
  { id: 'alert-siren', label: 'Panic Alert Siren', shortDesc: 'Urgent alarm double-blip' },
  { id: 'cash-register', label: 'Ka-Ching Register', shortDesc: 'Money / expensive bill gag' },
  { id: 'glass-shatter', label: 'Chaos Glass Crash', shortDesc: 'Breaking-things disaster SFX' },
  { id: 'notif-ping', label: 'iOS 3-Tone Chime', shortDesc: 'Crisp push notification ping' },
];

export const PRANK_MUSIC_CATALOG: ReadonlyArray<{
  id: PrankMusicMood;
  label: string;
  shortDesc: string;
}> = [
  { id: 'dramatic-strings', label: 'Dramatic Strings', shortDesc: 'Rising classical tension' },
  { id: 'suspense-pizzicato', label: 'Suspense Pizzicato', shortDesc: 'Tiptoeing plucked strings' },
  { id: 'chaotic-orchestra', label: 'Chaotic Orchestra', shortDesc: 'High-tempo escalating drive' },
  { id: 'sneaky-comedy', label: 'Sneaky Comedy Plucks', shortDesc: 'Mischievous comedic bounce' },
  { id: 'tension-riser', label: 'Dark Tension Pulse', shortDesc: 'Deep thriller sub-pulse' },
  { id: 'silent', label: 'No Music (Raw iOS)', shortDesc: 'Authentic screen-recording audio' },
];

export const PRANK_FONT_SIZE_CATALOG: ReadonlyArray<{
  id: PrankMessageFontSize;
  label: string;
  px: number;
  lineHeight: number;
  padX: number;
  padY: number;
  maxWidth: number;
  shortDesc: string;
}> = [
  { id: 'compact', label: 'Compact', px: 35, lineHeight: 44, padX: 32, padY: 22, maxWidth: 680, shortDesc: 'Classic dense chat bubbles' },
  { id: 'standard', label: 'Standard', px: 42, lineHeight: 53, padX: 36, padY: 24, maxWidth: 740, shortDesc: 'Clean balanced readability' },
  { id: 'reels', label: 'Reels', px: 49, lineHeight: 61, padX: 38, padY: 26, maxWidth: 800, shortDesc: 'Large mobile-feed default' },
  { id: 'jumbo', label: 'Jumbo', px: 56, lineHeight: 70, padX: 40, padY: 28, maxWidth: 840, shortDesc: 'Maximum viral punch' },
];

export const PRANK_STAGING_MODE_CATALOG: ReadonlyArray<{
  id: PrankStagingMode;
  label: string;
  shortDesc: string;
}> = [
  { id: 'pov-hand', label: 'POV Hand', shortDesc: 'Realistic hand holding iPhone over scene' },
  { id: 'studio-tilt', label: 'Studio Tilt', shortDesc: 'Floating titanium iPhone with soft rim glow' },
  { id: 'fullscreen', label: 'Fullscreen', shortDesc: 'Classic edge-to-edge screen recording' },
];

export const PRANK_BACKDROP_CATALOG: ReadonlyArray<{
  id: PrankStageBackdrop;
  label: string;
  imageUrl: string;
}> = [
  { id: 'bedroom-night', label: 'Late-Night Room', imageUrl: '/assets/prank-studio/backdrops/bedroom-night.jpg' },
  { id: 'cafe-warm', label: 'Evening Café', imageUrl: '/assets/prank-studio/backdrops/cafe-warm.jpg' },
  { id: 'car-night', label: 'Night Car', imageUrl: '/assets/prank-studio/backdrops/car-night.jpg' },
  { id: 'studio-dark', label: 'Dark Desk', imageUrl: '/assets/prank-studio/backdrops/studio-dark.jpg' },
];

export const PRANK_HAND_SKIN_TONES: ReadonlyArray<{
  id: PrankHandSkinTone;
  label: string;
  base: string;
  highlight: string;
  mid: string;
  shadow: string;
  nail: string;
}> = [
  { id: 'warm-deep', label: 'Rich Deep', base: '#5E3B28', highlight: '#7B513A', mid: '#4D2E1E', shadow: '#2D1910', nail: '#8C6A58' },
  { id: 'warm-medium', label: 'Warm Brown', base: '#9C6848', highlight: '#BC8663', mid: '#845337', shadow: '#52301E', nail: '#C99E86' },
  { id: 'golden-tan', label: 'Golden Tan', base: '#C7926D', highlight: '#DFB08C', mid: '#AD7955', shadow: '#734B32', nail: '#E3C2AC' },
  { id: 'fair', label: 'Soft Fair', base: '#E2B69C', highlight: '#F3D0BC', mid: '#C8987E', shadow: '#8C624D', nail: '#F1D9CD' },
];

export const PRANK_ENDING_CATALOG: ReadonlyArray<{
  id: PrankEndingType;
  label: string;
  shortDesc: string;
}> = [
  { id: 'none', label: 'Clean Hold', shortDesc: 'Hold on final message' },
  { id: 'incoming-call', label: 'Incoming Call', shortDesc: 'iOS call screen + ringtone vibration' },
  { id: 'part-2-card', label: 'Part 2 Card', shortDesc: 'Cliffhanger overlay to boost comments' },
  { id: 'typing-suspense', label: 'Typing Cut', shortDesc: 'Typing dots start, stop, cut to black' },
];

export const PRANK_VOICEOVER_VOICES: ReadonlyArray<{
  id: PrankVoiceoverVoice;
  label: string;
  tone: string;
}> = [
  { id: 'Kore', label: 'Kore', tone: 'Expressive feminine narrator' },
  { id: 'Puck', label: 'Puck', tone: 'Energetic conversational youth' },
  { id: 'Charon', label: 'Charon', tone: 'Deep dramatic storyteller' },
  { id: 'Fenrir', label: 'Fenrir', tone: 'Bold intense masculine' },
  { id: 'Zephyr', label: 'Zephyr', tone: 'Bright crisp modern' },
];

export const DEFAULT_DECOY_CAMERA_ROLL: PrankPhotoAsset[] = [
  {
    id: 'decoy-cat',
    label: 'Goofy cat closeup',
    captionPrompt: 'Funny close-up of an orange tabby cat on a couch',
    imageUrl: '/assets/prank-studio/decoy-cat.jpg',
    aspectRatio: '1:1',
    decoy: true,
  },
  {
    id: 'decoy-dog',
    label: 'Dog in sunglasses',
    captionPrompt: 'Golden retriever wearing sunglasses in a car',
    imageUrl: '/assets/prank-studio/decoy-dog.jpg',
    aspectRatio: '1:1',
    decoy: true,
  },
  {
    id: 'decoy-burger',
    label: 'Diner burger',
    captionPrompt: 'Cheeseburger and fries in a diner basket',
    imageUrl: '/assets/prank-studio/decoy-burger.jpg',
    aspectRatio: '1:1',
    decoy: true,
  },
];

export function createManualBlankPrankProject(
  format: PrankReelFormat = 'ios-keyboard',
  id = `prank-manual-${Date.now()}`,
): PrankReelProject {
  const now = new Date().toISOString();
  const isOverlay = format === 'overlay-bg';
  return {
    id,
    title: isOverlay ? 'Untitled Overlay Prank Reel' : 'Untitled iMessage Prank Reel',
    prompt: '',
    format,
    createdAt: now,
    updatedAt: now,
    hook: {
      enabled: true,
      caption: 'pranking my friend that things went TOO FAR 😂💀',
      photoIds: ['step-1', 'step-2', 'step-3'],
      clipDurationMs: 900,
    },
    contact: {
      name: isOverlay ? 'Boss' : 'Dad',
      subtitle: isOverlay ? 'Work' : undefined,
      avatarInitials: isOverlay ? 'B' : 'D',
      avatarColor: '#5E6472',
      unreadBadge: isOverlay ? 42 : undefined,
      startTime: '11:53',
      threadTimestamp: 'Today 11:53 PM',
    },
    chatContacts: [],
    backgroundPhotoId: isOverlay ? 'step-2' : undefined,
    photos: [
      {
        id: 'step-1',
        label: 'Step 1 · Normal setup photo',
        captionPrompt: 'Upload your first normal setup photo',
        imageUrl: isOverlay ? '/assets/prank-studio/oil-step1.jpg' : '/assets/prank-studio/painter-step1.jpg',
        aspectRatio: isOverlay ? '9:16' : '3:4',
        isHookClip: true,
      },
      {
        id: 'step-2',
        label: 'Step 2 · First escalation photo',
        captionPrompt: 'Upload your escalation photo',
        imageUrl: isOverlay ? '/assets/prank-studio/oil-step2.jpg' : '/assets/prank-studio/painter-step2.jpg',
        aspectRatio: isOverlay ? '9:16' : '3:4',
        isHookClip: true,
      },
      {
        id: 'step-3',
        label: 'Step 3 · Climax chaos photo',
        captionPrompt: 'Upload your final climax photo',
        imageUrl: isOverlay ? '/assets/prank-studio/oil-step3.jpg' : '/assets/prank-studio/painter-step4.jpg',
        aspectRatio: isOverlay ? '9:16' : '3:4',
        isHookClip: true,
      },
    ],
    decoyPhotos: DEFAULT_DECOY_CAMERA_ROLL,
    beats: [
      { id: 'm1', sender: 'them', kind: 'text', text: 'Hey, how is everything going over there?', typingMs: 850, pauseAfterMs: 650, sfx: 'none', reaction: 'none', clockDeltaMin: 0 },
      { id: 'm2', sender: 'me', kind: 'text', text: 'all good so far, just getting started', pauseAfterMs: 550, sfx: 'none', reaction: 'none', clockDeltaMin: 0 },
      { id: 'm3', sender: 'me', kind: 'photo', photoId: 'step-1', pauseAfterMs: 900, sfx: 'none', reaction: 'none', clockDeltaMin: 0 },
      { id: 'm4', sender: 'me', kind: 'text', text: 'wait actually something weird just happened', pauseAfterMs: 500, sfx: 'none', reaction: 'none', clockDeltaMin: 1 },
      { id: 'm5', sender: 'me', kind: 'photo', photoId: 'step-2', pauseAfterMs: 1150, sfx: 'vine-boom', reaction: 'question', clockDeltaMin: 0 },
      { id: 'm6', sender: 'them', kind: 'text', text: 'WAIT A SECOND WHAT DID YOU DO?!', typingMs: 950, pauseAfterMs: 750, sfx: 'dramatic-hit', reaction: 'none', clockDeltaMin: 0 },
      ...(isOverlay
        ? [{ id: 'm6b', sender: 'me' as const, kind: 'clear-screen' as const, pauseAfterMs: 260, sfx: 'none' as const, reaction: 'none' as const, clockDeltaMin: 0 }]
        : []),
      { id: 'm7', sender: 'me', kind: 'text', text: 'ngl it got way worse 💀', pauseAfterMs: 450, sfx: 'none', reaction: 'none', clockDeltaMin: 1 },
      { id: 'm8', sender: 'me', kind: 'photo', photoId: 'step-3', pauseAfterMs: 1300, sfx: 'vine-boom', reaction: 'exclamation', clockDeltaMin: 0 },
      { id: 'm9', sender: 'them', kind: 'text', text: 'I AM ON MY WAY OVER RIGHT NOW DO NOT MOVE', typingMs: 1000, pauseAfterMs: 1400, sfx: 'dramatic-hit', reaction: 'none', clockDeltaMin: 0 },
    ],
    audio: {
      musicMood: isOverlay ? 'chaotic-orchestra' : 'dramatic-strings',
      musicVolume: 0.44,
      sfxEnabled: true,
      sfxVolume: 0.88,
      keyboardSfxEnabled: true,
    },
    realism: { ...DEFAULT_PRANK_REALISM },
    staging: { ...DEFAULT_PRANK_STAGING, mode: isOverlay ? 'fullscreen' : 'pov-hand' },
    ending: { ...DEFAULT_PRANK_ENDING },
    voiceover: { ...DEFAULT_PRANK_VOICEOVER },
    typingSpeed: 'natural',
  };
}

export function createPainterPrankStarter(id = 'prank-painter-starter'): PrankReelProject {
  const now = new Date().toISOString();
  return {
    id,
    title: 'Pranking My Dad The Painter Went Too Far',
    prompt: 'Pranking my dad that the house painter we hired for $5,000 started painting the bushes, patio furniture, grass lawn, and even the roof solid white.',
    format: 'ios-keyboard',
    createdAt: now,
    updatedAt: now,
    hook: {
      enabled: true,
      caption: 'pranking my dad the painter went TOO FAR 😂💀',
      photoIds: ['paint-2', 'paint-3', 'paint-4'],
      clipDurationMs: 920,
    },
    contact: {
      name: 'Dad',
      avatarUrl: '/assets/prank-studio/dad-avatar.jpg',
      avatarInitials: 'D',
      avatarColor: '#4B5563',
      startTime: '11:53',
      threadTimestamp: 'Today 11:53 PM',
    },
    chatContacts: [],
    photos: [
      {
        id: 'paint-1',
        label: 'Painter starting wall',
        captionPrompt: 'House painter neatly rolling white exterior paint on suburban house wall',
        imageUrl: '/assets/prank-studio/painter-step1.jpg',
        aspectRatio: '3:4',
      },
      {
        id: 'paint-2',
        label: 'Painting the bushes white',
        captionPrompt: 'Painter earnestly painting green garden bushes completely solid white',
        imageUrl: '/assets/prank-studio/painter-step2.jpg',
        aspectRatio: '3:4',
        isHookClip: true,
      },
      {
        id: 'paint-3',
        label: 'Patio and lawn painted white',
        captionPrompt: 'Outdoor patio table, chairs, fence, and grass lawn painted bright white',
        imageUrl: '/assets/prank-studio/painter-step3.jpg',
        aspectRatio: '3:4',
        isHookClip: true,
      },
      {
        id: 'paint-4',
        label: 'Selfie covered in paint + painter on roof',
        captionPrompt: 'Awkward selfie covered in white paint splatters while painter paints roof white',
        imageUrl: '/assets/prank-studio/painter-step4.jpg',
        aspectRatio: '3:4',
        isHookClip: true,
      },
    ],
    decoyPhotos: DEFAULT_DECOY_CAMERA_ROLL,
    beats: [
      { id: 'b1', sender: 'them', kind: 'text', text: 'Did the painter show up yet?', typingMs: 850, pauseAfterMs: 650, sfx: 'none', reaction: 'none', clockDeltaMin: 0 },
      { id: 'b2', sender: 'me', kind: 'text', text: 'yeah he just started on the back wall', pauseAfterMs: 550, sfx: 'none', reaction: 'none', clockDeltaMin: 0 },
      { id: 'b3', sender: 'me', kind: 'photo', photoId: 'paint-1', pauseAfterMs: 850, sfx: 'none', reaction: 'none', clockDeltaMin: 0 },
      { id: 'b4', sender: 'them', kind: 'text', text: 'Good. Make sure he uses the primer first. I paid him $5,000 for this.', typingMs: 1200, pauseAfterMs: 750, sfx: 'none', reaction: 'none', clockDeltaMin: 0 },
      { id: 'b5', sender: 'me', kind: 'text', text: 'uh dad he said the bushes looked uneven', pauseAfterMs: 450, sfx: 'none', reaction: 'none', clockDeltaMin: 1 },
      { id: 'b6', sender: 'me', kind: 'photo', photoId: 'paint-2', pauseAfterMs: 1150, sfx: 'vine-boom', reaction: 'question', clockDeltaMin: 0 },
      { id: 'b7', sender: 'them', kind: 'text', text: 'WHY IS HE PAINTING THE BUSHES WHITE?!', typingMs: 1050, pauseAfterMs: 650, sfx: 'dramatic-hit', reaction: 'none', clockDeltaMin: 0 },
      { id: 'b8', sender: 'them', kind: 'text', text: 'GO OUT THERE AND STOP HIM RIGHT NOW', typingMs: 950, pauseAfterMs: 700, sfx: 'none', reaction: 'none', clockDeltaMin: 0 },
      { id: 'b9', sender: 'me', kind: 'text', text: 'ngl it actually looks super clean tho', pauseAfterMs: 500, sfx: 'none', reaction: 'none', clockDeltaMin: 1 },
      { id: 'b10', sender: 'me', kind: 'photo', photoId: 'paint-3', pauseAfterMs: 1200, sfx: 'vine-boom', reaction: 'exclamation', clockDeltaMin: 0 },
      { id: 'b11', sender: 'them', kind: 'text', text: 'THE PATIO CHAIRS?! THE GRASS?!', typingMs: 950, pauseAfterMs: 550, sfx: 'dramatic-hit', reaction: 'none', clockDeltaMin: 0 },
      { id: 'b12', sender: 'them', kind: 'text', text: 'HE IS PAINTING MY LAWN!! ARE YOU BLIND?!', typingMs: 1100, pauseAfterMs: 750, sfx: 'dramatic-hit', reaction: 'none', clockDeltaMin: 0 },
      { id: 'b13', sender: 'me', kind: 'text', text: 'i tried to tell him to chill and he got me too 💀', pauseAfterMs: 450, sfx: 'none', reaction: 'none', clockDeltaMin: 1 },
      { id: 'b14', sender: 'me', kind: 'photo', photoId: 'paint-4', pauseAfterMs: 1450, sfx: 'vine-boom', reaction: 'none', clockDeltaMin: 0 },
      { id: 'b15', sender: 'them', kind: 'text', text: 'IS HE ON THE ROOF RIGHT NOW?!?!', typingMs: 900, pauseAfterMs: 550, sfx: 'dramatic-hit', reaction: 'none', clockDeltaMin: 0 },
      { id: 'b16', sender: 'them', kind: 'text', text: 'I AM LEAVING WORK RIGHT NOW DO NOT MOVE', typingMs: 1000, pauseAfterMs: 1400, sfx: 'dramatic-hit', reaction: 'none', clockDeltaMin: 0 },
    ],
    audio: {
      musicMood: 'dramatic-strings',
      musicVolume: 0.44,
      sfxEnabled: true,
      sfxVolume: 0.88,
      keyboardSfxEnabled: true,
    },
    realism: { ...DEFAULT_PRANK_REALISM, batteryPercent: 21 },
    staging: { ...DEFAULT_PRANK_STAGING },
    ending: { ...DEFAULT_PRANK_ENDING, type: 'incoming-call', callerName: 'Dad', callerSubtitle: 'mobile' },
    voiceover: { ...DEFAULT_PRANK_VOICEOVER },
    typingSpeed: 'natural',
  };
}

export function createOilTrenchPrankStarter(id = 'prank-oil-starter'): PrankReelProject {
  const now = new Date().toISOString();
  return {
    id,
    title: 'Pranking My Boss We Found Oil While Digging',
    prompt: 'Pranking my construction boss in Texas that we struck black crude oil while digging a backyard utility trench.',
    format: 'overlay-bg',
    createdAt: now,
    updatedAt: now,
    hook: {
      enabled: true,
      caption: 'Pranking my boss we found oil while digging 😂😂💀',
      photoIds: ['oil-1', 'oil-2', 'oil-3'],
      clipDurationMs: 950,
    },
    contact: {
      name: 'boss',
      subtitle: 'Texas 🇺🇸',
      avatarInitials: 'B',
      avatarColor: '#7C8594',
      unreadBadge: 107,
      startTime: '2:14',
      threadTimestamp: 'Today 2:14 PM',
    },
    chatContacts: [],
    backgroundPhotoId: 'oil-2',
    photos: [
      {
        id: 'oil-1',
        label: 'Dry construction trench',
        captionPrompt: 'Freshly dug Texas red dirt trench with mini excavator and orange cones',
        imageUrl: '/assets/prank-studio/oil-step1.jpg',
        aspectRatio: '9:16',
        isHookClip: true,
      },
      {
        id: 'oil-2',
        label: 'Black crude oil pooling in trench',
        captionPrompt: 'Thick glossy black crude oil bubbling in the bottom of the dirt trench',
        imageUrl: '/assets/prank-studio/oil-step2.jpg',
        aspectRatio: '9:16',
        isHookClip: true,
      },
      {
        id: 'oil-3',
        label: 'Oil overflowing across jobsite',
        captionPrompt: 'Crude oil overflowing from trench around orange cones and stunned workers',
        imageUrl: '/assets/prank-studio/oil-step3.jpg',
        aspectRatio: '9:16',
        isHookClip: true,
      },
    ],
    decoyPhotos: DEFAULT_DECOY_CAMERA_ROLL,
    beats: [
      { id: 'o1', sender: 'me', kind: 'text', text: 'yo boss we got a huge problem at the oak st dig', pauseAfterMs: 650, sfx: 'none', reaction: 'none', clockDeltaMin: 0 },
      { id: 'o2', sender: 'them', kind: 'text', text: 'Please tell me you did not hit the water main again', typingMs: 1000, pauseAfterMs: 700, sfx: 'none', reaction: 'none', clockDeltaMin: 0 },
      { id: 'o3', sender: 'me', kind: 'text', text: 'worse... or way better idk', pauseAfterMs: 500, sfx: 'none', reaction: 'none', clockDeltaMin: 0 },
      { id: 'o4', sender: 'me', kind: 'photo', photoId: 'oil-2', pauseAfterMs: 1200, sfx: 'vine-boom', reaction: 'exclamation', clockDeltaMin: 1 },
      { id: 'o5', sender: 'them', kind: 'text', text: 'WAIT A SECOND', typingMs: 750, pauseAfterMs: 500, sfx: 'dramatic-hit', reaction: 'none', clockDeltaMin: 0 },
      { id: 'o6', sender: 'them', kind: 'text', text: 'IS THAT CRUDE OIL?!', typingMs: 850, pauseAfterMs: 750, sfx: 'cash-register', reaction: 'none', clockDeltaMin: 0 },
      { id: 'o7', sender: 'me', kind: 'clear-screen', pauseAfterMs: 250, sfx: 'none', reaction: 'none', clockDeltaMin: 0 },
      { id: 'o8', sender: 'me', kind: 'text', text: 'smells like straight money boss we are retiring today 🛢️💸', pauseAfterMs: 600, sfx: 'none', reaction: 'none', clockDeltaMin: 1 },
      { id: 'o9', sender: 'them', kind: 'text', text: 'DO NOT TELL THE HOMEOWNER. COVER THE TRENCH WITH A TARP.', typingMs: 1150, pauseAfterMs: 650, sfx: 'dramatic-hit', reaction: 'none', clockDeltaMin: 0 },
      { id: 'o10', sender: 'me', kind: 'text', text: 'too late it is overflowing everywhere 😭', pauseAfterMs: 450, sfx: 'none', reaction: 'none', clockDeltaMin: 1 },
      { id: 'o11', sender: 'me', kind: 'photo', photoId: 'oil-3', pauseAfterMs: 1300, sfx: 'vine-boom', reaction: 'none', clockDeltaMin: 0 },
      { id: 'o12', sender: 'them', kind: 'text', text: 'STOP DIGGING!! I JUST BOUGHT A COWBOY HAT ON THE WAY OVER', typingMs: 1050, pauseAfterMs: 650, sfx: 'dramatic-hit', reaction: 'none', clockDeltaMin: 0 },
      { id: 'o13', sender: 'me', kind: 'text', text: 'nvm bro dave spilled 4 buckets of roof tar in the hole 💀', pauseAfterMs: 800, sfx: 'record-scratch', reaction: 'none', clockDeltaMin: 1 },
      { id: 'o14', sender: 'them', kind: 'text', text: 'YOU ARE BOTH FIRED BEFORE I EVEN PARK THE TRUCK.', typingMs: 1100, pauseAfterMs: 1500, sfx: 'bruh-drop', reaction: 'none', clockDeltaMin: 0 },
    ],
    audio: {
      musicMood: 'chaotic-orchestra',
      musicVolume: 0.46,
      sfxEnabled: true,
      sfxVolume: 0.9,
      keyboardSfxEnabled: true,
    },
    realism: { ...DEFAULT_PRANK_REALISM, batteryPercent: 18 },
    staging: { ...DEFAULT_PRANK_STAGING, mode: 'fullscreen' },
    ending: { ...DEFAULT_PRANK_ENDING, type: 'part-2-card', cliffhangerText: 'PART 2? 👀', cliffhangerSubtext: 'He pulled up to the jobsite...' },
    voiceover: { ...DEFAULT_PRANK_VOICEOVER },
    typingSpeed: 'natural',
  };
}

export const PRANK_PROMPT_IDEAS: ReadonlyArray<{
  label: string;
  format: PrankReelFormat;
  prompt: string;
}> = [
  {
    label: 'Painter painted EVERYTHING white',
    format: 'ios-keyboard',
    prompt: 'Pranking my dad that the painter he hired started painting the bushes, patio chairs, lawn, and even the roof solid white.',
  },
  {
    label: 'Found oil while digging a trench',
    format: 'overlay-bg',
    prompt: 'Pranking my Texas construction boss that our crew struck black crude oil while digging a backyard utility trench.',
  },
  {
    label: 'Landlord vs. unauthorized pet giraffe',
    format: 'ios-keyboard',
    prompt: 'Pranking my strict landlord that I adopted a small emotional support giraffe that keeps sticking its neck into the upstairs neighbor balcony.',
  },
  {
    label: 'Mechanic upgraded my mom\'s minivan',
    format: 'ios-keyboard',
    prompt: 'Pranking my mom that the neighborhood mechanic installed a giant neon spoiler, scissor doors, and monster truck tires on her family minivan.',
  },
  {
    label: 'Roommate turned living room into a beach',
    format: 'overlay-bg',
    prompt: 'Pranking my roommate while they are out of town that I poured 40 bags of sand and inflatable palm trees into our apartment living room.',
  },
];
