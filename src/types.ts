import type { MobilePreviewSize } from './lib/deviceProfiles';

export interface Message {
  id: string;
  sender: 'A' | 'B';
  senderId?: string;      // Optional group-member ID for messages from additional participants
  text: string;
  imageUrl?: string;     // Remote image URL or owner-scoped private R2 object key
  imageViewerDelayMs?: number; // Delay after image appears before opening the full-screen viewer; 0 opens immediately
  imageViewerDurationMs?: number; // Full-screen image-viewer scene duration; 0 disables the scene
  videoUrl?: string;     // Remote video URL, local-media key, or owner-scoped private R2 object key
  videoThumbnailUrl?: string; // Auto-extracted or custom thumbnail image URL / data URL
  videoWidth?: number;   // Intrinsic video width in pixels
  videoHeight?: number;  // Intrinsic video height in pixels
  videoMimeType?: 'video/mp4' | 'video/webm' | 'video/ogg' | 'video/quicktime';
  videoViewerDelayMs?: number; // Delay after video bubble appears before opening viewer; 0 opens immediately
  videoViewerDurationMs?: number; // Full-screen video-viewer playback duration; 0 disables auto-opening viewer
  audioUrl?: string;     // Remote audio URL, local-media key, or owner-scoped private R2 object key
  messageType?: 'voice_note'; // Explicit voice-note discriminator; legacy audioUrl messages remain supported
  audioMimeType?: 'audio/webm' | 'audio/ogg' | 'audio/mp4' | 'audio/mpeg' | 'audio/wav' | 'audio/aac';
  audioWaveform?: number[]; // Normalized visual waveform bars (1-32), max 80 samples
  audioTranscript?: string; // Optional creator-supplied transcript
  audioPlayed?: boolean; // Whether the recipient has played this voice note
  fileUrl?: string;      // Owner-scoped private PDF object key
  fileName?: string;     // Original PDF filename for display
  fileMimeType?: 'application/pdf';
  fileSize?: number;     // Attachment size in bytes
  duration?: number;     // Duration in seconds for voice messages
  timestamp: string;     // HH:MM format
  isRead: boolean;
  delayMs: number;       // Milliseconds before message appears
  reaction?: string;     // Optional emoji reaction
  reactionDelayMs?: number; // Milliseconds after the received message appears before its reaction is revealed
  eventType?: 'call';
  callType?: 'voice' | 'video';
  callOutcome?: 'completed' | 'missed'; // Missed is supported for incoming voice calls; omitted legacy values mean completed.
  callDurationSeconds?: number;
  callDisplayMode?: 'calling' | 'ringing' | 'duration';
  sceneBreakAfter?: boolean; // Transition to the chat list before the next scene
  sceneTransitionMs?: number; // Duration of the scene transition in milliseconds
}

export interface Person {
  name: string;
  avatar: string;        // 1-3 character initials or image URL
  avatarColor: string;   // Hex color
  voiceName?: 'Puck' | 'Charon' | 'Kore' | 'Fenrir' | 'Zephyr'; // For TTS
}

export interface GroupMember extends Person {
  id: string;
}

export interface StatusUpdate {
  id: string;
  sender: 'A' | 'B';
  senderId?: string;
  text: string;
  createdAt: string;
  backgroundColor: string;
  viewed: boolean;
}

export interface CallRecord {
  id: string;
  type: 'voice' | 'video';
  direction: 'incoming' | 'outgoing';
  outcome?: 'completed' | 'missed';
  createdAt: string;
  durationSeconds: number;
}

export interface ChatListEntry {
  id: string;
  name: string;
  preview: string;
  isGroup: boolean;
  /** Independent message history for this simulated conversation. */
  messages?: Message[];
  participantNames?: string[];
  unreadCount?: number;
  lastMessageTime?: string;
  avatar?: string;
  archived?: boolean;
  statusRing?: 'new' | 'viewed' | 'none';
}

export interface ChatConfig {
  personA: Person;
  personB: Person;
  groupName?: string;
  isGroupChat?: boolean;
  groupMembers?: GroupMember[]; // Additional participants; A and B remain the first two members
  statusUpdates?: StatusUpdate[];
  callHistory?: CallRecord[];
  notificationsEnabled?: boolean;
  chatListMaxChats?: number;
  chatListScrollable?: boolean;
  chatListPreview?: string;
  currentChatArchived?: boolean;
  currentChatUnreadCount?: number;
  chatListEntries?: ChatListEntry[];
  background?: string;
  backgroundImage?: string;
  backgroundVideo?: string; // URL or base64
  isBackgroundVideoActive?: boolean;
  backgroundVideoCaption?: string;
  backgroundVideoUsername?: string;
  platform: 'whatsapp' | 'instagram' | 'imessage';
  previewSize?: MobilePreviewSize;
  wpm?: number;           // Words per minute for pacing
  speedMultiplier?: number; // 1x, 1.5x, 2x
  soundEnabled?: boolean;
  ttsEnabled?: boolean;
  bubbleOpacity?: number; // Default 0.9
}

export interface ChatState {
  messages: Message[];
  config: ChatConfig;
}
