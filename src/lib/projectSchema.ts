import { exportProjectSettingsSchema, DEFAULT_EXPORT_PROJECT_SETTINGS } from './exportProjectSettings';
import { MOBILE_PREVIEW_SIZE_IDS } from './deviceProfiles';
import { z } from 'zod';

const personSchema = z.object({
  name: z.string().trim().min(1).max(60),
  avatar: z.string().max(500),
  avatarColor: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  voiceName: z.enum(['Puck', 'Charon', 'Kore', 'Fenrir', 'Zephyr']).optional(),
});

const groupMemberSchema = personSchema.extend({
  id: z.string().trim().min(1).max(80),
});

const statusUpdateSchema = z.object({
  id: z.string().min(1).max(120),
  sender: z.enum(['A', 'B']),
  senderId: z.string().trim().min(1).max(80).optional(),
  text: z.string().trim().min(1).max(500),
  createdAt: z.string().min(1).max(40),
  backgroundColor: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  viewed: z.boolean(),
});

const chatListEntrySchema = z.object({
  id: z.string().trim().min(1).max(80),
  name: z.string().trim().min(1).max(60),
  preview: z.string().max(160),
  isGroup: z.boolean(),
  messages: z.array(z.lazy(() => messageSchema)).max(200).optional(),
  participantNames: z.array(z.string().trim().min(1).max(60)).max(20).optional(),
  unreadCount: z.number().int().min(0).max(999).optional(),
  lastMessageTime: z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/).optional(),
  avatar: z.string().max(500).optional(),
  archived: z.boolean().optional(),
  statusRing: z.enum(['new', 'viewed', 'none']).optional(),
});

const callRecordSchema = z.object({
  id: z.string().min(1).max(120),
  type: z.enum(['voice', 'video']),
  direction: z.enum(['incoming', 'outgoing']),
  outcome: z.enum(['completed', 'missed']).optional(),
  createdAt: z.string().min(1).max(40),
  durationSeconds: z.number().int().min(0).max(86_400),
}).superRefine((record, context) => {
  if (record.outcome === 'missed' && (record.direction !== 'incoming' || record.type !== 'voice')) {
    context.addIssue({ code: 'custom', path: ['outcome'], message: 'Missed call records must be incoming voice calls.' });
  }
});

const messageSchema = z.object({
  id: z.string().min(1).max(120),
  sender: z.enum(['A', 'B']),
  senderId: z.string().trim().min(1).max(80).optional(),
  text: z.string().max(10_000),
  imageUrl: z.string().max(5_000_000).optional(),
  imageViewerDelayMs: z.number().int().min(0).max(10_000).optional(),
  imageViewerDurationMs: z.number().int().min(0).max(10_000).optional(),
  videoUrl: z.string().max(5_000_000).optional(),
  videoThumbnailUrl: z.string().max(2_000_000).optional(),
  videoWidth: z.number().int().min(1).max(10_000).optional(),
  videoHeight: z.number().int().min(1).max(10_000).optional(),
  videoMimeType: z.enum(['video/mp4', 'video/webm', 'video/ogg', 'video/quicktime']).optional(),
  videoViewerDelayMs: z.number().int().min(0).max(10_000).optional(),
  videoViewerDurationMs: z.number().int().min(0).max(300_000).optional(),
  audioUrl: z.string().max(5_000_000).optional(),
  messageType: z.literal('voice_note').optional(),
  audioMimeType: z.enum(['audio/webm', 'audio/ogg', 'audio/mp4', 'audio/mpeg', 'audio/wav', 'audio/aac']).optional(),
  audioWaveform: z.array(z.number().int().min(1).max(32)).max(80).optional(),
  audioTranscript: z.string().max(5_000).optional(),
  audioPlayed: z.boolean().optional(),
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
  reactionDelayMs: z.number().int().min(300).max(5_000).optional(),
  eventType: z.literal('call').optional(),
  callType: z.enum(['voice', 'video']).optional(),
  callOutcome: z.enum(['completed', 'missed']).optional(),
  callDurationSeconds: z.number().int().min(0).max(86_400).optional(),
  callDisplayMode: z.enum(['calling', 'ringing', 'duration']).optional(),
  sceneBreakAfter: z.boolean().optional(),
  sceneTransitionMs: z.number().int().min(500).max(5_000).optional(),
}).superRefine((message, context) => {
  if (message.messageType === 'voice_note' && !message.audioUrl) {
    context.addIssue({ code: 'custom', path: ['audioUrl'], message: 'Voice-note messages require an audio asset.' });
  }
  if ((message.audioMimeType || message.audioWaveform || message.audioTranscript !== undefined || message.audioPlayed !== undefined) && !message.audioUrl) {
    context.addIssue({ code: 'custom', path: ['audioUrl'], message: 'Voice-note metadata requires an audio asset.' });
  }
  if (message.callOutcome === 'missed' && message.eventType === 'call' && (message.sender === 'A' && !message.senderId || message.callType === 'video')) {
    context.addIssue({ code: 'custom', path: ['callOutcome'], message: 'Missed call events must be incoming voice calls.' });
  }
  if (message.callOutcome !== undefined && message.eventType !== 'call') {
    context.addIssue({ code: 'custom', path: ['callOutcome'], message: 'Call outcomes can only be set on call events.' });
  }
});

export const ChatStateSchema = z.object({
  config: z.object({
    personA: personSchema,
    personB: personSchema,
    groupName: z.string().max(60).optional(),
    isGroupChat: z.boolean().optional(),
    groupMembers: z.array(groupMemberSchema).max(6).optional(),
    statusUpdates: z.array(statusUpdateSchema).max(50).optional(),
    callHistory: z.array(callRecordSchema).max(100).optional(),
    notificationsEnabled: z.boolean().optional(),
    chatListMaxChats: z.number().int().min(1).max(12).optional(),
    chatListScrollable: z.boolean().optional(),
    chatListPreview: z.string().max(160).optional(),
    currentChatArchived: z.boolean().optional(),
    currentChatUnreadCount: z.number().int().min(0).max(999).optional(),
    chatListEntries: z.array(chatListEntrySchema).max(11).optional(),
    background: z.string().max(500).optional(),
    backgroundImage: z.string().max(2_000_000).optional(),
    backgroundVideo: z.string().max(2_000_000).optional(),
    isBackgroundVideoActive: z.boolean().optional(),
    backgroundVideoCaption: z.string().max(160).optional(),
    backgroundVideoUsername: z.string().max(40).optional(),
    platform: z.enum(['whatsapp', 'instagram', 'imessage']),
    previewSize: z.enum(MOBILE_PREVIEW_SIZE_IDS).default('standard'),
    wpm: z.number().finite().min(20).max(1000).optional(),
    speedMultiplier: z.number().finite().min(0.1).max(5).optional(),
    soundEnabled: z.boolean().optional(),
    ttsEnabled: z.boolean().optional(),
    bubbleOpacity: z.number().finite().min(0).max(1).optional(),
  }),
  messages: z.array(messageSchema).max(500),
}).superRefine((state, context) => {
  const chatEntries = state.config.chatListEntries ?? [];
  const chatEntryIds = new Set<string>();
  chatEntries.forEach((entry, index) => {
    if (chatEntryIds.has(entry.id)) {
      context.addIssue({
        code: 'custom',
        path: ['config', 'chatListEntries', index, 'id'],
        message: 'Chat list entry IDs must be unique.',
      });
    }
    chatEntryIds.add(entry.id);
  });

  const members = state.config.groupMembers ?? [];
  const memberIds = new Set<string>();

  members.forEach((member, index) => {
    if (memberIds.has(member.id)) {
      context.addIssue({
        code: 'custom',
        path: ['config', 'groupMembers', index, 'id'],
        message: 'Group participant IDs must be unique.',
      });
    }
    memberIds.add(member.id);
  });

  state.messages.forEach((message, index) => {
    if (message.senderId && !memberIds.has(message.senderId)) {
      context.addIssue({
        code: 'custom',
        path: ['messages', index, 'senderId'],
        message: 'Message sender must reference a participant in this group.',
      });
    }
  });

  (state.config.statusUpdates ?? []).forEach((status, index) => {
    if (status.senderId && !memberIds.has(status.senderId)) {
      context.addIssue({
        code: 'custom',
        path: ['config', 'statusUpdates', index, 'senderId'],
        message: 'Status sender must reference a participant in this group.',
      });
    }
  });
});

export type ValidatedChatState = z.infer<typeof ChatStateSchema>;

export const ProjectRecordSchema = z.object({
  id: z.string().min(1).max(128),
  title: z.string().max(120),
  state: ChatStateSchema,
  exportSettings: exportProjectSettingsSchema.catch(DEFAULT_EXPORT_PROJECT_SETTINGS),
  updatedAt: z.string().min(1).max(40),
  createdAt: z.string().min(1).max(40).optional(),
  revision: z.number().int().min(0).max(1_000_000).optional(),
  origin: z.enum(['starter', 'user', 'imported', 'duplicated']).optional(),
});
