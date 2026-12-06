import type { TimelineEntry } from './timeline';

export type ReactionFrameStage = 'picker' | 'selected' | 'reacted' | null;
export interface ReactionFramePlanItem {
  stage: ReactionFrameStage;
  durationMs: number;
}

/** Build the exact frame sequence for a received-message reaction without changing the message hold. */
export function buildReactionFramePlan(entry: TimelineEntry, hasReaction: boolean): ReactionFramePlanItem[] {
  if (!hasReaction || entry.reactionVisibleAtMs === undefined) {
    return [{ stage: null, durationMs: entry.holdMs }];
  }

  const pickerOffset = Math.max(0, (entry.reactionPickerAtMs ?? entry.startMs) - entry.startMs);
  const selectedOffset = Math.max(pickerOffset, (entry.reactionSelectedAtMs ?? entry.startMs) - entry.startMs);
  const visibleOffset = Math.min(entry.holdMs, Math.max(selectedOffset, (entry.reactionVisibleAtMs ?? entry.startMs) - entry.startMs));
  const frames: ReactionFramePlanItem[] = [];

  if (pickerOffset > 0) frames.push({ stage: null, durationMs: pickerOffset });
  frames.push({ stage: 'picker', durationMs: selectedOffset - pickerOffset });
  frames.push({ stage: 'selected', durationMs: visibleOffset - selectedOffset });
  frames.push({ stage: 'reacted', durationMs: entry.holdMs - visibleOffset });
  return frames;
}
