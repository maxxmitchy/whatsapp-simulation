import type { Message } from '../types';

const DEFAULT_MESSAGE_HOLD_MS = 1_500;
const DEFAULT_SCENE_TRANSITION_MS = 1_100;
const MIN_SCENE_TRANSITION_MS = 500;
const MAX_SCENE_TRANSITION_MS = 5_000;

export type TimelineEntry = {
  messageId: string;
  index: number;
  startMs: number;
  endMs: number;
  holdMs: number;
  sceneBreakAfter: boolean;
  sceneTransitionMs: number;
  imageViewerDelayMs?: number;
  imageViewerDurationMs?: number;
  reactionPickerAtMs?: number;
  reactionSelectedAtMs?: number;
  reactionVisibleAtMs?: number;
};

/** Resolve the single message hold duration used by preview and export. */
export function messageHoldMs(message: Pick<Message, 'delayMs'>, speedMultiplier = 1): number {
  const requestedDelay = Number.isFinite(message.delayMs) && message.delayMs > 0
    ? message.delayMs
    : DEFAULT_MESSAGE_HOLD_MS;
  const multiplier = Number.isFinite(speedMultiplier) && speedMultiplier > 0
    ? speedMultiplier
    : 1;

  return requestedDelay / multiplier;
}

/** Build a deterministic, ordered playback timeline from the persisted message sequence. */
export function buildConversationTimeline(
  messages: readonly Message[],
  speedMultiplier = 1,
): TimelineEntry[] {
  let cursor = 0;

  return messages.map((message, index) => {
    const holdMs = messageHoldMs(message, speedMultiplier);
    const entry: TimelineEntry = {
      messageId: message.id,
      index,
      startMs: cursor,
      endMs: cursor + holdMs,
      holdMs,
      ...((message.reaction && (message.sender !== 'A' || message.senderId)) ? (() => {
        const visibleOffset = Math.min(
          holdMs,
          Math.max(300, Math.min(message.reactionDelayMs ?? 900, holdMs)),
        );
        const pickerOffset = Math.max(0, visibleOffset - 500);
        const selectedOffset = Math.max(pickerOffset, visibleOffset - 180);
        return {
          reactionPickerAtMs: cursor + pickerOffset,
          reactionSelectedAtMs: cursor + selectedOffset,
          reactionVisibleAtMs: cursor + visibleOffset,
        };
      })() : {}),
      sceneBreakAfter: Boolean(message.sceneBreakAfter),
      ...(message.imageUrl && message.imageViewerDurationMs !== 0 ? {
        imageViewerDelayMs: Math.min(10_000, Math.max(0, Math.round(message.imageViewerDelayMs ?? 2_000))),
        imageViewerDurationMs: Math.min(10_000, Math.max(0, Math.round(message.imageViewerDurationMs ?? 1_800))),
      } : {}),
      sceneTransitionMs: Math.min(
        MAX_SCENE_TRANSITION_MS,
        Math.max(
          MIN_SCENE_TRANSITION_MS,
          Number.isFinite(message.sceneTransitionMs) && (message.sceneTransitionMs ?? 0) > 0
            ? message.sceneTransitionMs ?? DEFAULT_SCENE_TRANSITION_MS
            : DEFAULT_SCENE_TRANSITION_MS,
        ),
      ),
    };
    cursor = entry.endMs + (entry.imageViewerDelayMs ?? 0) + (entry.imageViewerDurationMs ?? 0) + (entry.sceneBreakAfter && index < messages.length - 1 ? entry.sceneTransitionMs : 0);
    return entry;
  });
}

export function getTimelineDuration(timeline: readonly TimelineEntry[]): number {
  if (!timeline.length) return 0;
  const lastEntry = timeline[timeline.length - 1];
  return lastEntry.endMs + (lastEntry.imageViewerDelayMs ?? 0) + (lastEntry.imageViewerDurationMs ?? 0);
}


export type MessageAudioEntry = {
  messageId: string;
  audioUrl: string;
  startMs: number;
};

/** Place each voice note at the moment its message becomes visible in the conversation timeline. */
export function buildMessageAudioSchedule(
  messages: readonly Message[],
  timeline: readonly TimelineEntry[],
): MessageAudioEntry[] {
  return messages.flatMap((message, index) => {
    if (!message.audioUrl) return [];
    return [{
      messageId: message.id,
      audioUrl: message.audioUrl,
      startMs: timeline[index]?.startMs ?? 0,
    }];
  });
}
