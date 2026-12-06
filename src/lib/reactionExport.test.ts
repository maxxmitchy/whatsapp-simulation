import assert from 'node:assert/strict';
import test from 'node:test';
import type { TimelineEntry } from './timeline';
import { buildReactionFramePlan } from './reactionExport';

const entry: TimelineEntry = {
  messageId: 'incoming-1',
  index: 0,
  startMs: 0,
  endMs: 3_000,
  holdMs: 3_000,
  sceneBreakAfter: false,
  sceneTransitionMs: 1_100,
  reactionPickerAtMs: 700,
  reactionSelectedAtMs: 1_020,
  reactionVisibleAtMs: 1_200,
};

test('builds a timed picker, selection and reaction frame sequence within the message hold', () => {
  const plan = buildReactionFramePlan(entry, true);
  assert.deepEqual(plan, [
    { stage: null, durationMs: 700 },
    { stage: 'picker', durationMs: 320 },
    { stage: 'selected', durationMs: 180 },
    { stage: 'reacted', durationMs: 1_800 },
  ]);
  assert.equal(plan.reduce((total, frame) => total + frame.durationMs, 0), entry.holdMs);
});

test('keeps legacy messages without reactions as one normal frame', () => {
  assert.deepEqual(buildReactionFramePlan(entry, false), [{ stage: null, durationMs: entry.holdMs }]);
});
