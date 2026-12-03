import type { Message } from '../types';

const MIN_MESSAGE_HOLD_MS = 900;
const MAX_MESSAGE_HOLD_MS = 2_400;
const DEFAULT_MESSAGE_HOLD_MS = 1_500;

export type TimelineEntry = {
  messageId: string;
  index: number;
  startMs: number;
  endMs: number;
  holdMs: number;
};

/** Resolve the single message hold duration used by preview and export. */
export function messageHoldMs(message: Pick<Message, 'delayMs'>, speedMultiplier = 1): number {
  const requestedDelay = Number.isFinite(message.delayMs) && message.delayMs > 0
    ? message.delayMs
    : DEFAULT_MESSAGE_HOLD_MS;
  const multiplier = Number.isFinite(speedMultiplier) && speedMultiplier > 0
    ? speedMultiplier
    : 1;

  return Math.min(
    MAX_MESSAGE_HOLD_MS,
    Math.max(MIN_MESSAGE_HOLD_MS, requestedDelay / multiplier),
  );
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
    };
    cursor = entry.endMs;
    return entry;
  });
}

export function getTimelineDuration(timeline: readonly TimelineEntry[]): number {
  return timeline.length ? timeline[timeline.length - 1].endMs : 0;
}
