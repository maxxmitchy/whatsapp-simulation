import assert from 'node:assert/strict';
import test from 'node:test';
import {
  getBrowserTimelineProgress,
  getNavigationActionAtTime,
  getScrollPositionAtTime,
  getTypedTextAtTime,
} from './browserRenderTimeline';
import type { BrowserAction } from './browserProject';

test('timeline progress is frame-time based and clamped', () => {
  assert.equal(getBrowserTimelineProgress(1_000, 2_000, 500), 0);
  assert.equal(getBrowserTimelineProgress(1_000, 2_000, 1_000), 0);
  assert.equal(getBrowserTimelineProgress(1_000, 2_000, 2_000), 0.5);
  assert.equal(getBrowserTimelineProgress(1_000, 2_000, 5_000), 1);
  assert.equal(getBrowserTimelineProgress(0, 0, 1), 1);
});

test('typing reveals a deterministic prefix based on action time', () => {
  const action: Extract<BrowserAction, { type: 'type' }> = {
    id: 'type-query', type: 'type', target: 'input', text: 'Search Google', atMs: 500, durationMs: 1_000,
  };
  assert.equal(getTypedTextAtTime(action, 499), '');
  assert.equal(getTypedTextAtTime(action, 500), '');
  assert.equal(getTypedTextAtTime(action, 1_000), 'Search ');
  assert.equal(getTypedTextAtTime(action, 1_500), 'Search Google');
});

test('scroll actions interpolate between their start and target position', () => {
  const action: Extract<BrowserAction, { type: 'scroll' }> = {
    id: 'scroll-page', type: 'scroll', target: '.chrome-screen', atMs: 1_000, durationMs: 2_000, offset: 700,
  };
  assert.equal(getScrollPositionAtTime(action, 100, 1_000, 500), 100);
  assert.equal(getScrollPositionAtTime(action, 100, 1_000, 1_000), 100);
  assert.equal(getScrollPositionAtTime(action, 100, 1_000, 2_000), 400);
  assert.equal(getScrollPositionAtTime(action, 100, 500, 3_500), 500);
  assert.equal(getScrollPositionAtTime(action, 100, 500, 9_000), 500);
});

test('the latest due navigation action determines the displayed destination', () => {
  const actions: BrowserAction[] = [
    { id: 'navigate-one', type: 'navigate', destinationSceneId: 'scene-two', atMs: 1_000 },
    { id: 'navigate-two', type: 'navigate', destinationSceneId: 'scene-three', atMs: 3_000 },
  ];
  assert.equal(getNavigationActionAtTime(actions, 500), null);
  assert.equal(getNavigationActionAtTime(actions, 2_000)?.destinationSceneId, 'scene-two');
  assert.equal(getNavigationActionAtTime(actions, 4_000)?.destinationSceneId, 'scene-three');
});
