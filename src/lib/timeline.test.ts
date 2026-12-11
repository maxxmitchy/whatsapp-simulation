import assert from 'node:assert/strict';
import test from 'node:test';
import type { Message } from '../types';
import { buildConversationTimeline, buildMessageAudioSchedule, getTimelineDuration, messageHoldMs } from './timeline';

const message = (id: string, delayMs: number): Message => ({
  id,
  sender: 'A',
  text: id,
  timestamp: '09:41',
  isRead: true,
  delayMs,
});

test('honours configured message delays and applies only the selected speed multiplier', () => {
  assert.equal(messageHoldMs(message('short', 1_000)), 1_000);
  assert.equal(messageHoldMs(message('long', 12_000)), 12_000);
  assert.equal(messageHoldMs(message('normal', 3_000), 2), 1_500);
  assert.equal(messageHoldMs(message('invalid', 0)), 1_500);
  assert.equal(messageHoldMs(message('normal', 3_000), 0), 3_000);
});

test('builds sequential timeline offsets from message order and pacing', () => {
  const timeline = buildConversationTimeline([
    message('first', 2_000),
    message('second', 4_000),
    message('third', 1_000),
  ], 2);

  assert.deepEqual(timeline, [
    { messageId: 'first', index: 0, startMs: 0, endMs: 1_000, holdMs: 1_000, sceneBreakAfter: false, sceneTransitionMs: 1_100 },
    { messageId: 'second', index: 1, startMs: 1_000, endMs: 3_000, holdMs: 2_000, sceneBreakAfter: false, sceneTransitionMs: 1_100 },
    { messageId: 'third', index: 2, startMs: 3_000, endMs: 3_500, holdMs: 500, sceneBreakAfter: false, sceneTransitionMs: 1_100 },
  ]);
  assert.equal(getTimelineDuration(timeline), 3_500);
});

test('returns an empty timeline with zero duration for a blank conversation', () => {
  const timeline = buildConversationTimeline([]);
  assert.deepEqual(timeline, []);
  assert.equal(getTimelineDuration(timeline), 0);
});


test('schedules voice notes at the start of their corresponding message timeline entries', () => {
  const messages = [
    { ...message('first', 2_000), audioUrl: 'users/u/first.webm' },
    message('second', 4_000),
    { ...message('third', 1_000), audioUrl: 'users/u/third.webm' },
  ];
  const timeline = buildConversationTimeline(messages, 1);
  assert.deepEqual(buildMessageAudioSchedule(messages, timeline), [
    { messageId: 'first', audioUrl: 'users/u/first.webm', startMs: 0 },
    { messageId: 'third', audioUrl: 'users/u/third.webm', startMs: 6_000 },
  ]);
});


test('preserves scene boundaries in the shared playback timeline', () => {
  const timeline = buildConversationTimeline([
    { ...message('scene-one-end', 2_000), sceneBreakAfter: true },
    message('scene-two-start', 2_000),
  ]);
  assert.equal(timeline[0].sceneBreakAfter, true);
  assert.equal(timeline[0].sceneTransitionMs, 1_100);
  assert.equal(timeline[1].sceneBreakAfter, false);
  assert.equal(timeline[1].startMs, timeline[0].endMs + timeline[0].sceneTransitionMs);
});

test('uses each scene boundary transition duration and clamps invalid values', () => {
  const timeline = buildConversationTimeline([
    { ...message('custom', 2_000), sceneBreakAfter: true, sceneTransitionMs: 2_400 },
    { ...message('fallback', 2_000), sceneTransitionMs: 99 },
  ]);
  assert.equal(timeline[0].sceneTransitionMs, 2_400);
  assert.equal(timeline[1].sceneTransitionMs, 500);
});

test('includes scene transition holds in later message and voice-note offsets', () => {
  const messages = [
    { ...message('scene-end', 2_000), sceneBreakAfter: true, sceneTransitionMs: 2_400 },
    { ...message('next-scene-audio', 2_000), audioUrl: 'users/u/next-scene.webm' },
  ];
  const timeline = buildConversationTimeline(messages);
  assert.equal(timeline[1].startMs, timeline[0].endMs + 2_400);
  assert.deepEqual(buildMessageAudioSchedule(messages, timeline), [
    { messageId: 'next-scene-audio', audioUrl: 'users/u/next-scene.webm', startMs: timeline[1].startMs },
  ]);
});


test('schedules incoming reaction picker, selection and reveal as ordered timeline events', () => {
  const timeline = buildConversationTimeline([
    { ...message('incoming-reacted', 3_000), sender: 'B', reaction: '❤️', reactionDelayMs: 1_200 },
    { ...message('outgoing', 3_000), sender: 'A', reaction: '👍', reactionDelayMs: 900 },
    { ...message('legacy-reaction', 1_000), sender: 'B', reaction: '😂' },
  ]);
  assert.deepEqual(
    [timeline[0].reactionPickerAtMs, timeline[0].reactionSelectedAtMs, timeline[0].reactionVisibleAtMs],
    [700, 1_020, 1_200],
  );
  assert.equal(timeline[1].reactionPickerAtMs, undefined);
  assert.deepEqual(
    [timeline[2].reactionPickerAtMs, timeline[2].reactionSelectedAtMs, timeline[2].reactionVisibleAtMs],
    [6_400, 6_720, 6_900],
  );
});

test('adds a full-screen image viewer scene after image messages and supports disabling it', () => {
  const timeline = buildConversationTimeline([
    { ...message('photo-default', 2_000), imageUrl: 'data:image/png;base64,abc' },
    { ...message('photo-custom', 2_000), imageUrl: 'data:image/png;base64,def', imageViewerDelayMs: 0, imageViewerDurationMs: 3_200 },
    { ...message('photo-disabled', 2_000), imageUrl: 'data:image/png;base64,ghi', imageViewerDurationMs: 0 },
    message('plain-text', 2_000),
  ]);

  assert.equal(timeline[0].imageViewerDelayMs, 2_000);
  assert.equal(timeline[0].imageViewerDurationMs, 1_800);
  assert.equal(timeline[1].imageViewerDelayMs, 0);
  assert.equal(timeline[1].imageViewerDurationMs, 3_200);
  assert.equal(timeline[2].imageViewerDurationMs, undefined);
  assert.equal(timeline[3].imageViewerDurationMs, undefined);
  assert.equal(timeline[1].startMs, 5_800);
  assert.equal(timeline[2].startMs, 11_000);
});

test('includes image-viewer scenes in following message and audio offsets and final duration', () => {
  const messages = [
    { ...message('photo', 2_000), imageUrl: 'data:image/png;base64,abc' },
    { ...message('voice', 2_000), audioUrl: 'users/u/voice.webm' },
    { ...message('last-photo', 2_000), imageUrl: 'data:image/png;base64,def', imageViewerDurationMs: 2_500 },
  ];
  const timeline = buildConversationTimeline(messages);

  assert.equal(timeline[1].startMs, 5_800);
  assert.equal(timeline[2].startMs, 7_800);
  assert.equal(getTimelineDuration(timeline), 14_300);
  assert.deepEqual(buildMessageAudioSchedule(messages, timeline), [
    { messageId: 'voice', audioUrl: 'users/u/voice.webm', startMs: 5_800 },
  ]);
});
