import type { TimelineEntry } from './timeline';

export type ReactionExportStage = 'picker' | 'selected' | 'reacted' | null;

export interface ReactionExportFrame {
  stage: ReactionExportStage;
  durationMs: number;
}

/**
 * Partition an incoming message's post-appearance hold into timed frames so
 * reaction picker, selection, and reveal always occur strictly AFTER visibility.
 */
export function buildReactionFramePlan(
  entry: TimelineEntry,
  hasIncomingReaction: boolean,
): ReactionExportFrame[] {
  const baseMs = Math.max(
    entry.visibleAtMs,
    entry.imageViewerEndMs ?? entry.visibleAtMs,
    entry.videoViewerEndMs ?? entry.visibleAtMs,
  );
  const totalPostMs = Math.max(0, entry.endMs - baseMs);

  if (
    !hasIncomingReaction ||
    entry.reactionPickerAtMs === undefined ||
    entry.reactionSelectedAtMs === undefined ||
    entry.reactionVisibleAtMs === undefined
  ) {
    return [{ stage: null, durationMs: Math.max(1, totalPostMs || entry.holdMs) }];
  }

  const beforePicker = Math.max(0, entry.reactionPickerAtMs - baseMs);
  const pickerMs = Math.max(120, entry.reactionSelectedAtMs - entry.reactionPickerAtMs);
  const selectedMs = Math.max(100, entry.reactionVisibleAtMs - entry.reactionSelectedAtMs);
  const reactedMs = Math.max(180, entry.endMs - entry.reactionVisibleAtMs);

  const frames: ReactionExportFrame[] = [];
  if (beforePicker > 0) frames.push({ stage: null, durationMs: beforePicker });
  frames.push({ stage: 'picker', durationMs: pickerMs });
  frames.push({ stage: 'selected', durationMs: selectedMs });
  frames.push({ stage: 'reacted', durationMs: reactedMs });
  return frames;
}
