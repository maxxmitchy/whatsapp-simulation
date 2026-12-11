import type { Message } from '../types';

export interface TimelineEntry {
  messageId: string;
  index: number;
  /** Start of this message's turn (including pre-appearance typing/waiting/call phase). */
  startMs: number;
  /** Exact millisecond when this message bubble becomes visible in the chat. */
  visibleAtMs: number;
  /** End of this message's full turn (after visibility, media playback, viewers, and reactions). */
  endMs: number;
  /** Configured message delay scaled by speed multiplier (used for pre-appearance wait). */
  holdMs: number;
  /** Actual pre-appearance duration (`visibleAtMs - startMs`). */
  preAppearMs: number;
  /** Actual post-appearance duration (`endMs - visibleAtMs`). */
  postAppearMs: number;
  /** Typing / recording indicator window before bubble appearance. */
  typingStartMs?: number;
  typingEndMs?: number;
  /** Outgoing composer send-button press window right before bubble appearance. */
  sendPulseStartMs?: number;
  /** Connected call overlay window before call history bubble appears. */
  callStartMs?: number;
  callEndMs?: number;
  /** Voice-note playback window (STRICTLY >= visibleAtMs). */
  audioStartMs?: number;
  audioEndMs?: number;
  /** Scene break after this entry finishes. */
  sceneBreakAfter: boolean;
  sceneTransitionMs: number;
  sceneTransitionStartMs?: number;
  sceneTransitionEndMs?: number;
  /** Incoming reaction timeline events (STRICTLY > visibleAtMs). */
  reactionPickerAtMs?: number;
  reactionSelectedAtMs?: number;
  reactionVisibleAtMs?: number;
  /** Full-screen image viewer scene (STRICTLY >= visibleAtMs). */
  imageViewerDelayMs?: number;
  imageViewerDurationMs?: number;
  imageViewerStartMs?: number;
  imageViewerEndMs?: number;
  /** Full-screen video viewer scene (STRICTLY >= visibleAtMs). */
  videoViewerDelayMs?: number;
  videoViewerDurationMs?: number;
  videoViewerStartMs?: number;
  videoViewerEndMs?: number;
}

export interface AudioTimelineEntry {
  messageId: string;
  audioUrl: string;
  startMs: number;
  durationMs?: number;
  kind?: 'voice_note' | 'video';
}

export type ReactionStage = 'picker' | 'selected' | 'reacted';

export interface SimulationFrameState {
  timeMs: number;
  totalDurationMs: number;
  completed: boolean;
  visibleCount: number;
  phoneScreen: 'chat' | 'home';
  activeSceneTransitionMessageId: string | null;
  incomingTyping: {
    active: boolean;
    messageId: string | null;
    sender: 'A' | 'B';
    senderId?: string;
    isRecordingAudio: boolean;
  };
  outgoingTyping: {
    active: boolean;
    messageId: string | null;
    draft: string;
    sendPulse: boolean;
  };
  activeCall: {
    messageId: string;
    callType: 'voice' | 'video';
    elapsedSeconds: number;
  } | null;
  activeImageViewerMessageId: string | null;
  activeVideoViewer: {
    messageId: string;
    videoTimeSec: number;
  } | null;
  activeAudio: {
    messageId: string;
    audioUrl: string;
    offsetSec: number;
    durationSec: number;
  } | null;
  reactionStages: Record<string, ReactionStage>;
  completedReactionIds: string[];
}

export const DEFAULT_SCENE_TRANSITION_MS = 1_100;
export const DEFAULT_IMAGE_VIEWER_DELAY_MS = 2_000;
export const DEFAULT_IMAGE_VIEWER_DURATION_MS = 1_800;
export const DEFAULT_VIDEO_VIEWER_DELAY_MS = 1_000;
export const DEFAULT_VIDEO_VIEWER_DURATION_MS = 4_000;
export const MIN_POST_APPEAR_HOLD_MS = 280;
export const FINAL_MESSAGE_HOLD_MS = 750;

export function sceneTransitionDurationMs(message: Message): number {
  const value = message.sceneTransitionMs;
  if (!Number.isFinite(value)) return DEFAULT_SCENE_TRANSITION_MS;
  return Math.min(5_000, Math.max(500, Math.round(value!)));
}

export function imageViewerDelayMs(message: Message): number {
  if (!message.imageUrl || message.imageViewerDurationMs === 0) return 0;
  const value = message.imageViewerDelayMs;
  if (!Number.isFinite(value)) return DEFAULT_IMAGE_VIEWER_DELAY_MS;
  return Math.min(5_000, Math.max(0, Math.round(value!)));
}

export function imageViewerDurationMs(message: Message): number {
  if (!message.imageUrl) return 0;
  const value = message.imageViewerDurationMs;
  if (value === 0) return 0;
  if (!Number.isFinite(value)) return DEFAULT_IMAGE_VIEWER_DURATION_MS;
  return Math.min(5_000, Math.max(800, Math.round(value!)));
}

export function videoViewerDelayMs(message: Message): number {
  if (!message.videoUrl || message.videoViewerDurationMs === 0) return 0;
  const value = message.videoViewerDelayMs;
  if (!Number.isFinite(value)) return DEFAULT_VIDEO_VIEWER_DELAY_MS;
  return Math.min(5_000, Math.max(0, Math.round(value!)));
}

export function videoViewerDurationMs(message: Message): number {
  if (!message.videoUrl) return 0;
  const value = message.videoViewerDurationMs;
  if (value === 0) return 0;
  if (Number.isFinite(value) && value! > 0) {
    return Math.min(60_000, Math.max(800, Math.round(value!)));
  }
  const derived = Number.isFinite(message.duration) && (message.duration ?? 0) > 0
    ? Math.round((message.duration ?? 4) * 1_000)
    : DEFAULT_VIDEO_VIEWER_DURATION_MS;
  return Math.min(12_000, Math.max(2_000, derived));
}

export function messageHoldMs(message: Message, speed = 1): number {
  const baseDelay = Number.isFinite(message.delayMs) && message.delayMs > 0 ? message.delayMs : 1_500;
  const safeSpeed = Number.isFinite(speed) && speed > 0 ? speed : 1;
  return Math.max(250, Math.round(baseDelay / safeSpeed));
}

/**
 * Build the single authoritative simulation timeline shared by live preview
 * playback and WebM/MP4/GIF export.
 *
 * Hard sequencing invariants enforced mathematically for every entry:
 * 1. `visibleAtMs >= startMs` (bubble appears only after its pre-appearance wait/typing/call)
 * 2. `audioStartMs === visibleAtMs` (voice notes NEVER start before their bubble is visible)
 * 3. `reactionPickerAtMs > visibleAtMs` (reactions NEVER appear before their target bubble)
 * 4. `imageViewerStartMs >= visibleAtMs` and `videoViewerStartMs >= visibleAtMs`
 * 5. `nextEntry.startMs >= entry.endMs` (media & viewer holds complete before the next turn)
 */
export function buildConversationTimeline(messages: Message[], speed = 1): TimelineEntry[] {
  const safeSpeed = Number.isFinite(speed) && speed > 0 ? speed : 1;
  let cursor = 0;

  return messages.map((message, index) => {
    const startMs = cursor;
    const holdMs = messageHoldMs(message, safeSpeed);
    const outgoing = message.sender === 'A' && !message.senderId;
    const isLast = index === messages.length - 1;

    // 1. Pre-appearance phase [startMs, visibleAtMs)
    let preAppearMs = holdMs;
    let typingStartMs: number | undefined;
    let typingEndMs: number | undefined;
    let sendPulseStartMs: number | undefined;
    let callStartMs: number | undefined;
    let callEndMs: number | undefined;

    if (message.eventType === 'call') {
      const missedCall = !outgoing && message.callOutcome === 'missed';
      if (missedCall) {
        preAppearMs = Math.max(900, holdMs);
      } else {
        preAppearMs = Math.max(1_000, Math.round((message.callDurationSeconds ?? 5) * 1_000 / safeSpeed));
        callStartMs = startMs;
        callEndMs = startMs + preAppearMs;
      }
    } else if (outgoing && message.text.trim().length > 0 && !message.audioUrl) {
      preAppearMs = holdMs;
      const sendPulseMs = Math.min(180, Math.max(80, Math.round(preAppearMs * 0.14)));
      const typingBudget = Math.max(0, preAppearMs - sendPulseMs);
      const typingDurationMs = Math.min(1_700, Math.max(Math.min(350, typingBudget), Math.round(typingBudget * 0.76)));
      typingStartMs = Math.max(startMs, startMs + typingBudget - typingDurationMs);
      typingEndMs = startMs + typingBudget;
      sendPulseStartMs = typingEndMs;
    } else if (outgoing) {
      // Outgoing voice note, image, or video without text appears after a brief natural beat.
      preAppearMs = Math.min(500, holdMs);
    } else {
      // Incoming message: typing or recording-audio indicator right before arrival.
      preAppearMs = holdMs;
      const typingDurationMs = Math.min(850, preAppearMs);
      typingStartMs = Math.max(startMs, startMs + preAppearMs - typingDurationMs);
      typingEndMs = startMs + preAppearMs;
    }

    const visibleAtMs = startMs + preAppearMs;

    // 2. Post-appearance phase [visibleAtMs, endMs)
    let postAppearEndMs = visibleAtMs + (isLast ? FINAL_MESSAGE_HOLD_MS : MIN_POST_APPEAR_HOLD_MS);

    // Voice-note audio: strictly begins when the voice-note bubble becomes visible.
    let audioStartMs: number | undefined;
    let audioEndMs: number | undefined;
    if (message.audioUrl) {
      audioStartMs = visibleAtMs;
      const audioDurationMs = Math.max(1_000, Math.round((message.duration ?? 1) * 1_000));
      audioEndMs = audioStartMs + audioDurationMs;
      postAppearEndMs = Math.max(postAppearEndMs, audioEndMs + 350);
    }

    // Image viewer: strictly begins at or after bubble visibility.
    const imgViewerDur = imageViewerDurationMs(message);
    const imgViewerDelay = imgViewerDur > 0 ? imageViewerDelayMs(message) : 0;
    let imageViewerStartMs: number | undefined;
    let imageViewerEndMs: number | undefined;
    if (imgViewerDur > 0) {
      imageViewerStartMs = visibleAtMs + imgViewerDelay;
      imageViewerEndMs = imageViewerStartMs + imgViewerDur;
      postAppearEndMs = Math.max(postAppearEndMs, imageViewerEndMs + Math.min(holdMs, 1_500));
    }

    // Video viewer: strictly begins at or after bubble visibility.
    const vidViewerDur = videoViewerDurationMs(message);
    const vidViewerDelay = vidViewerDur > 0 ? videoViewerDelayMs(message) : 0;
    let videoViewerStartMs: number | undefined;
    let videoViewerEndMs: number | undefined;
    if (vidViewerDur > 0) {
      videoViewerStartMs = visibleAtMs + vidViewerDelay;
      videoViewerEndMs = videoViewerStartMs + vidViewerDur;
      postAppearEndMs = Math.max(postAppearEndMs, videoViewerEndMs + Math.min(holdMs, 1_200));
    }

    // Incoming reaction: strictly begins AFTER bubble visibility (and after any viewer closes).
    const incomingReaction = Boolean(message.reaction && !outgoing && message.eventType !== 'call');
    let reactionPickerAtMs: number | undefined;
    let reactionSelectedAtMs: number | undefined;
    let reactionVisibleAtMs: number | undefined;
    if (incomingReaction) {
      const reactionBaseMs = Math.max(
        visibleAtMs,
        imageViewerEndMs ?? visibleAtMs,
        videoViewerEndMs ?? visibleAtMs,
      );
      const rawDelay = Number.isFinite(message.reactionDelayMs) ? message.reactionDelayMs! : 900;
      const scaledDelay = Math.min(5_000, Math.max(500, Math.round(rawDelay / safeSpeed)));
      reactionVisibleAtMs = reactionBaseMs + scaledDelay;
      reactionPickerAtMs = Math.max(reactionBaseMs + 120, reactionVisibleAtMs - 500);
      reactionSelectedAtMs = Math.max(reactionPickerAtMs + 160, reactionVisibleAtMs - 180);
      if (reactionSelectedAtMs >= reactionVisibleAtMs) {
        reactionVisibleAtMs = reactionSelectedAtMs + 160;
      }
      postAppearEndMs = Math.max(postAppearEndMs, reactionVisibleAtMs + (isLast ? 850 : 600));
    }

    const endMs = postAppearEndMs;
    const postAppearMs = endMs - visibleAtMs;
    const sceneBreakAfter = Boolean(message.sceneBreakAfter);
    const sceneTransitionMs = sceneTransitionDurationMs(message);

    let sceneTransitionStartMs: number | undefined;
    let sceneTransitionEndMs: number | undefined;
    if (sceneBreakAfter && !isLast) {
      sceneTransitionStartMs = endMs;
      sceneTransitionEndMs = endMs + sceneTransitionMs;
      cursor = sceneTransitionEndMs;
    } else {
      cursor = endMs;
    }

    return {
      messageId: message.id,
      index,
      startMs,
      visibleAtMs,
      endMs,
      holdMs,
      preAppearMs,
      postAppearMs,
      ...(typingStartMs !== undefined ? { typingStartMs, typingEndMs } : {}),
      ...(sendPulseStartMs !== undefined ? { sendPulseStartMs } : {}),
      ...(callStartMs !== undefined ? { callStartMs, callEndMs } : {}),
      ...(audioStartMs !== undefined ? { audioStartMs, audioEndMs } : {}),
      sceneBreakAfter,
      sceneTransitionMs,
      ...(sceneTransitionStartMs !== undefined ? { sceneTransitionStartMs, sceneTransitionEndMs } : {}),
      ...(reactionVisibleAtMs !== undefined ? { reactionPickerAtMs, reactionSelectedAtMs, reactionVisibleAtMs } : {}),
      ...(imgViewerDur > 0 ? {
        imageViewerDelayMs: imgViewerDelay,
        imageViewerDurationMs: imgViewerDur,
        imageViewerStartMs,
        imageViewerEndMs,
      } : {}),
      ...(vidViewerDur > 0 ? {
        videoViewerDelayMs: vidViewerDelay,
        videoViewerDurationMs: vidViewerDur,
        videoViewerStartMs,
        videoViewerEndMs,
      } : {}),
    };
  });
}

export function getTimelineDuration(timeline: TimelineEntry[]): number {
  const last = timeline[timeline.length - 1];
  if (!last) return 0;
  return last.sceneTransitionEndMs ?? last.endMs;
}

/**
 * Schedule every voice-note audio cue strictly at its message's `audioStartMs`
 * (= `visibleAtMs`) so audio NEVER begins before its bubble is visible.
 */
export function buildMessageAudioSchedule(
  messages: Message[],
  timeline: TimelineEntry[],
): AudioTimelineEntry[] {
  const cues: AudioTimelineEntry[] = [];
  messages.forEach((message, index) => {
    const entry = timeline[index];
    if (!entry) return;
    if (message.audioUrl && entry.audioStartMs !== undefined) {
      cues.push({
        messageId: message.id,
        audioUrl: message.audioUrl,
        startMs: entry.audioStartMs,
        durationMs: entry.audioEndMs !== undefined ? Math.max(0, entry.audioEndMs - entry.audioStartMs) : undefined,
        kind: 'voice_note',
      });
    } else if (message.videoUrl && entry.videoViewerStartMs !== undefined && entry.videoViewerEndMs !== undefined) {
      cues.push({
        messageId: message.id,
        audioUrl: message.videoUrl,
        startMs: entry.videoViewerStartMs,
        durationMs: Math.max(0, entry.videoViewerEndMs - entry.videoViewerStartMs),
        kind: 'video',
      });
    }
  });
  return cues;
}

/**
 * Pure deterministic simulation state resolver used by BOTH live preview playback
 * and WebM/MP4/GIF export so preview and export never diverge.
 */
export function resolveSimulationStateAtTime(
  messages: Message[],
  timeline: TimelineEntry[],
  rawTimeMs: number,
): SimulationFrameState {
  const totalDurationMs = getTimelineDuration(timeline);
  const timeMs = Math.max(0, Math.min(rawTimeMs, totalDurationMs));
  const completed = totalDurationMs > 0 && rawTimeMs >= totalDurationMs;

  let visibleCount = 0;
  let phoneScreen: 'chat' | 'home' = 'chat';
  let activeSceneTransitionMessageId: string | null = null;
  let activeCall: SimulationFrameState['activeCall'] = null;
  let activeImageViewerMessageId: string | null = null;
  let activeVideoViewer: SimulationFrameState['activeVideoViewer'] = null;
  let activeAudio: SimulationFrameState['activeAudio'] = null;
  const reactionStages: Record<string, ReactionStage> = {};
  const completedReactionIds: string[] = [];

  const incomingTyping: SimulationFrameState['incomingTyping'] = {
    active: false,
    messageId: null,
    sender: 'B',
    isRecordingAudio: false,
  };
  const outgoingTyping: SimulationFrameState['outgoingTyping'] = {
    active: false,
    messageId: null,
    draft: '',
    sendPulse: false,
  };

  for (let i = 0; i < timeline.length; i += 1) {
    const entry = timeline[i];
    const message = messages[i];
    if (!entry || !message) continue;

    if (timeMs >= entry.visibleAtMs) {
      visibleCount = i + 1;
    }

    // Active connected call screen before call history bubble appears.
    if (
      entry.callStartMs !== undefined &&
      entry.callEndMs !== undefined &&
      timeMs >= entry.callStartMs &&
      timeMs < entry.callEndMs
    ) {
      const configuredSeconds = Math.max(1, message.callDurationSeconds ?? 5);
      const progress = (timeMs - entry.callStartMs) / Math.max(1, entry.callEndMs - entry.callStartMs);
      activeCall = {
        messageId: message.id,
        callType: message.callType ?? 'voice',
        elapsedSeconds: Math.min(configuredSeconds, Math.floor(progress * configuredSeconds)),
      };
    }

    // Active typing or outgoing draft animation strictly before visibleAtMs.
    const outgoing = message.sender === 'A' && !message.senderId;
    if (timeMs >= entry.startMs && timeMs < entry.visibleAtMs) {
      if (outgoing && entry.typingStartMs !== undefined && entry.typingEndMs !== undefined) {
        if (timeMs >= entry.typingStartMs && timeMs < entry.typingEndMs) {
          const span = Math.max(1, entry.typingEndMs - entry.typingStartMs);
          const progress = Math.min(1, Math.max(0, (timeMs - entry.typingStartMs) / span));
          const chars = Math.min(message.text.length, Math.max(1, Math.ceil(message.text.length * progress)));
          outgoingTyping.active = true;
          outgoingTyping.messageId = message.id;
          outgoingTyping.draft = message.text.slice(0, chars);
          outgoingTyping.sendPulse = false;
        } else if (entry.sendPulseStartMs !== undefined && timeMs >= entry.sendPulseStartMs) {
          outgoingTyping.active = true;
          outgoingTyping.messageId = message.id;
          outgoingTyping.draft = message.text;
          outgoingTyping.sendPulse = true;
        }
      } else if (!outgoing && entry.typingStartMs !== undefined && entry.typingEndMs !== undefined) {
        if (timeMs >= entry.typingStartMs && timeMs < entry.typingEndMs) {
          incomingTyping.active = true;
          incomingTyping.messageId = message.id;
          incomingTyping.sender = message.sender;
          incomingTyping.senderId = message.senderId;
          incomingTyping.isRecordingAudio = Boolean(message.audioUrl);
        }
      }
    }

    // Voice-note audio strictly within [audioStartMs, audioEndMs).
    if (
      message.audioUrl &&
      entry.audioStartMs !== undefined &&
      entry.audioEndMs !== undefined &&
      timeMs >= entry.audioStartMs &&
      timeMs < entry.audioEndMs
    ) {
      const durationSec = Math.max(1, (entry.audioEndMs - entry.audioStartMs) / 1_000);
      activeAudio = {
        messageId: message.id,
        audioUrl: message.audioUrl,
        offsetSec: Math.max(0, (timeMs - entry.audioStartMs) / 1_000),
        durationSec,
      };
    }

    // Image viewer strictly within [imageViewerStartMs, imageViewerEndMs).
    if (
      entry.imageViewerStartMs !== undefined &&
      entry.imageViewerEndMs !== undefined &&
      timeMs >= entry.imageViewerStartMs &&
      timeMs < entry.imageViewerEndMs
    ) {
      activeImageViewerMessageId = message.id;
    }

    // Video viewer strictly within [videoViewerStartMs, videoViewerEndMs).
    if (
      entry.videoViewerStartMs !== undefined &&
      entry.videoViewerEndMs !== undefined &&
      timeMs >= entry.videoViewerStartMs &&
      timeMs < entry.videoViewerEndMs
    ) {
      activeVideoViewer = {
        messageId: message.id,
        videoTimeSec: Math.max(0, (timeMs - entry.videoViewerStartMs) / 1_000),
      };
    }

    // Reactions strictly after visibleAtMs.
    if (
      entry.reactionPickerAtMs !== undefined &&
      entry.reactionSelectedAtMs !== undefined &&
      entry.reactionVisibleAtMs !== undefined &&
      timeMs >= entry.visibleAtMs
    ) {
      if (timeMs >= entry.reactionVisibleAtMs) {
        reactionStages[message.id] = 'reacted';
        completedReactionIds.push(message.id);
      } else if (timeMs >= entry.reactionSelectedAtMs) {
        reactionStages[message.id] = 'selected';
      } else if (timeMs >= entry.reactionPickerAtMs) {
        reactionStages[message.id] = 'picker';
      }
    }

    // Scene break transitions to chat list.
    if (
      entry.sceneTransitionStartMs !== undefined &&
      entry.sceneTransitionEndMs !== undefined &&
      timeMs >= entry.sceneTransitionStartMs &&
      timeMs < entry.sceneTransitionEndMs
    ) {
      phoneScreen = 'home';
      activeSceneTransitionMessageId = message.id;
    }
  }

  return {
    timeMs,
    totalDurationMs,
    completed,
    visibleCount,
    phoneScreen,
    activeSceneTransitionMessageId,
    incomingTyping,
    outgoingTyping,
    activeCall,
    activeImageViewerMessageId,
    activeVideoViewer,
    activeAudio,
    reactionStages,
    completedReactionIds,
  };
}

export interface ExportTimelineSlice {
  startMs: number;
  endMs: number;
  durationMs: number;
  state: SimulationFrameState;
}

/**
 * Partition the authoritative timeline into exact, gapless export segments so
 * exported video timestamps and audio cue offsets align 1:1 with live preview.
 */
export function buildDeterministicExportSlices(
  messages: Message[],
  timeline: TimelineEntry[],
  options: {
    hasBackgroundVideo?: boolean;
    maxTypingSteps?: number;
    maxVideoSampleIntervalMs?: number;
    maxAudioSampleIntervalMs?: number;
  } = {},
): ExportTimelineSlice[] {
  const totalDurationMs = getTimelineDuration(timeline);
  if (totalDurationMs <= 0) return [];

  const maxTypingSteps = options.maxTypingSteps ?? 10;
  const videoSampleMs = options.maxVideoSampleIntervalMs ?? 350;
  const audioSampleMs = options.maxAudioSampleIntervalMs ?? 500;
  const boundaries = new Set<number>([0, totalDurationMs]);

  timeline.forEach((entry, index) => {
    const message = messages[index];
    boundaries.add(entry.startMs);
    boundaries.add(entry.visibleAtMs);
    boundaries.add(entry.endMs);

    if (entry.typingStartMs !== undefined && entry.typingEndMs !== undefined) {
      boundaries.add(entry.typingStartMs);
      boundaries.add(entry.typingEndMs);
      const outgoing = message && message.sender === 'A' && !message.senderId;
      if (outgoing && message.text.trim().length > 0) {
        const steps = Math.min(maxTypingSteps, Math.max(4, Math.ceil(message.text.length / 3)));
        const span = entry.typingEndMs - entry.typingStartMs;
        for (let step = 1; step < steps; step += 1) {
          boundaries.add(Math.round(entry.typingStartMs + (span * step) / steps));
        }
      }
    }
    if (entry.sendPulseStartMs !== undefined) boundaries.add(entry.sendPulseStartMs);
    if (entry.callStartMs !== undefined && entry.callEndMs !== undefined) {
      boundaries.add(entry.callStartMs);
      boundaries.add(entry.callEndMs);
      const seconds = Math.min(8, Math.max(1, Math.floor((entry.callEndMs - entry.callStartMs) / 1_000)));
      for (let s = 1; s < seconds; s += 1) {
        boundaries.add(Math.round(entry.callStartMs + ((entry.callEndMs - entry.callStartMs) * s) / seconds));
      }
    }
    if (entry.audioStartMs !== undefined && entry.audioEndMs !== undefined) {
      boundaries.add(entry.audioStartMs);
      boundaries.add(entry.audioEndMs);
      const span = entry.audioEndMs - entry.audioStartMs;
      const samples = Math.min(10, Math.max(2, Math.ceil(span / audioSampleMs)));
      for (let s = 1; s < samples; s += 1) {
        boundaries.add(Math.round(entry.audioStartMs + (span * s) / samples));
      }
    }
    if (entry.imageViewerStartMs !== undefined && entry.imageViewerEndMs !== undefined) {
      boundaries.add(entry.imageViewerStartMs);
      boundaries.add(entry.imageViewerEndMs);
    }
    if (entry.videoViewerStartMs !== undefined && entry.videoViewerEndMs !== undefined) {
      boundaries.add(entry.videoViewerStartMs);
      boundaries.add(entry.videoViewerEndMs);
      const span = entry.videoViewerEndMs - entry.videoViewerStartMs;
      const samples = Math.min(18, Math.max(4, Math.ceil(span / videoSampleMs)));
      for (let s = 1; s < samples; s += 1) {
        boundaries.add(Math.round(entry.videoViewerStartMs + (span * s) / samples));
      }
    }
    if (entry.reactionPickerAtMs !== undefined) boundaries.add(entry.reactionPickerAtMs);
    if (entry.reactionSelectedAtMs !== undefined) boundaries.add(entry.reactionSelectedAtMs);
    if (entry.reactionVisibleAtMs !== undefined) boundaries.add(entry.reactionVisibleAtMs);
    if (entry.sceneTransitionStartMs !== undefined) boundaries.add(entry.sceneTransitionStartMs);
    if (entry.sceneTransitionEndMs !== undefined) boundaries.add(entry.sceneTransitionEndMs);
  });

  const sorted = Array.from(boundaries)
    .filter(t => Number.isFinite(t) && t >= 0 && t <= totalDurationMs)
    .sort((a, b) => a - b);

  const slices: ExportTimelineSlice[] = [];
  for (let i = 0; i < sorted.length - 1; i += 1) {
    const startMs = sorted[i];
    const endMs = sorted[i + 1];
    const durationMs = endMs - startMs;
    if (durationMs <= 0) continue;

    // If background video is active, subdivide long static holds so background motion shows smoothly.
    if (options.hasBackgroundVideo && durationMs > 650) {
      const subCount = Math.min(4, Math.ceil(durationMs / 650));
      for (let sub = 0; sub < subCount; sub += 1) {
        const subStart = Math.round(startMs + (durationMs * sub) / subCount);
        const subEnd = sub === subCount - 1 ? endMs : Math.round(startMs + (durationMs * (sub + 1)) / subCount);
        if (subEnd <= subStart) continue;
        slices.push({
          startMs: subStart,
          endMs: subEnd,
          durationMs: subEnd - subStart,
          state: resolveSimulationStateAtTime(messages, timeline, subStart),
        });
      }
      continue;
    }

    slices.push({
      startMs,
      endMs,
      durationMs,
      state: resolveSimulationStateAtTime(messages, timeline, startMs),
    });
  }

  return slices;
}
