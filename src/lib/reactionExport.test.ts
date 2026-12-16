import assert from 'node:assert/strict';
import test from 'node:test';
import type { TimelineEntry } from './timeline';
import { buildReactionFramePlan } from './reactionExport';

const entry: TimelineEntry = {
  messageId: 'incoming-1',
  index: 0,
  startMs: 0,
  visibleAtMs: 1_200,
  endMs: 3_600,
  holdMs: 2_400,
  preAppearMs: 1_200,
  postAppearMs: 2_400,
  sceneBreakAfter: false,
  sceneTransitionMs: 1_100,
  reactionPickerAtMs: 1_900,
  reactionSelectedAtMs: 2_220,
  reactionVisibleAtMs: 2_400,
};

test('builds a timed picker, selection and reaction frame sequence strictly after visibleAtMs', () => {
  const plan = buildReactionFramePlan(entry, true);
  assert.deepEqual(plan, [
    { stage: null, durationMs: 700 },
    { stage: 'picker', durationMs: 320 },
    { stage: 'selected', durationMs: 180 },
    { stage: 'reacted', durationMs: 1_200 },
  ]);
  assert.equal(plan.reduce((total, frame) => total + frame.durationMs, 0), entry.endMs - entry.visibleAtMs);
});

test('keeps legacy messages without reactions as one normal frame', () => {
  assert.deepEqual(buildReactionFramePlan(entry, false), [{ stage: null, durationMs: entry.postAppearMs }]);
});
