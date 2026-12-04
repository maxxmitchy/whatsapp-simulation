import { z } from 'zod';

const personSchema = z.object({
  name: z.string().trim().min(1).max(60),
  avatar: z.string().max(500),
  avatarColor: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  voiceName: z.enum(['Puck', 'Charon', 'Kore', 'Fenrir', 'Zephyr']).optional(),
});

const messageSchema = z.object({
  id: z.string().min(1).max(120),
  sender: z.enum(['A', 'B']),
  text: z.string().max(10_000),
  imageUrl: z.string().max(5_000_000).optional(),
  videoUrl: z.string().max(5_000_000).optional(),
  audioUrl: z.string().max(5_000_000).optional(),
  fileUrl: z.string().max(2_000_000).refine(
    value => value.startsWith('users/') || value.startsWith('https://') || value.startsWith('data:application/pdf;base64,'),
    'PDF attachments must use an owner-scoped key or a safe HTTPS/PDF data URL.',
  ).optional(),
  fileName: z.string().max(200).optional(),
  fileMimeType: z.literal('application/pdf').optional(),
  fileSize: z.number().int().min(1).max(25 * 1024 * 1024).optional(),
  duration: z.number().finite().min(0).max(60 * 60).optional(),
  timestamp: z.string().min(1).max(24),
  isRead: z.boolean(),
  delayMs: z.number().int().min(0).max(60_000),
  reaction: z.string().max(32).optional(),
  sceneBreakAfter: z.boolean().optional(),
  sceneTransitionMs: z.number().int().min(500).max(5_000).optional(),
});

export const ChatStateSchema = z.object({
  config: z.object({
    personA: personSchema,
    personB: personSchema,
    background: z.string().max(500).optional(),
    backgroundImage: z.string().max(2_000_000).optional(),
    backgroundVideo: z.string().max(2_000_000).optional(),
    isBackgroundVideoActive: z.boolean().optional(),
    platform: z.enum(['whatsapp', 'instagram', 'imessage']),
    wpm: z.number().finite().min(20).max(1000).optional(),
    speedMultiplier: z.number().finite().min(0.1).max(5).optional(),
    soundEnabled: z.boolean().optional(),
    ttsEnabled: z.boolean().optional(),
    bubbleOpacity: z.number().finite().min(0).max(1).optional(),
  }),
  messages: z.array(messageSchema).max(500),
});

export type ValidatedChatState = z.infer<typeof ChatStateSchema>;


export const ProjectRecordSchema = z.object({
  id: z.string().min(1).max(128),
  title: z.string().max(120),
  state: ChatStateSchema,
  updatedAt: z.string().min(1).max(40),
});
