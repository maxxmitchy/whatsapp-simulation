import assert from 'node:assert/strict';
import test from 'node:test';
import type { Message } from '../types';
import {
  buildConversationTimeline,
  buildDeterministicExportSlices,
  buildMessageAudioSchedule,
  getTimelineDuration,
  messageHoldMs,
  resolveSimulationStateAtTime,
} from './timeline';
import { formatMediaDuration, validateAudioFile, validateVideoFile } from './videoMetadata';

const message = (id: string, delayMs: number, overrides: Partial<Message> = {}): Message => ({
  id,
  sender: 'A',
  text: id,
  timestamp: '09:41',
  isRead: true,
  delayMs,
  ...overrides,
});

test('honours configured message delays and applies only the selected speed multiplier', () => {
  assert.equal(messageHoldMs(message('short', 1_000)), 1_000);
  assert.equal(messageHoldMs(message('long', 12_000)), 12_000);
  assert.equal(messageHoldMs(message('normal', 3_000), 2), 1_500);
  assert.equal(messageHoldMs(message('invalid', 0)), 1_500);
  assert.equal(messageHoldMs(message('normal', 3_000), 0), 3_000);
});

test('builds sequential monotonic timeline entries with strict visibleAtMs invariants', () => {
  const messages = [
    message('first', 2_000),
    message('second', 4_000, { sender: 'B' }),
    message('third', 1_000),
  ];
  const timeline = buildConversationTimeline(messages, 2);

  assert.equal(timeline.length, 3);
  for (let i = 0; i < timeline.length; i += 1) {
    const entry = timeline[i];
    assert.ok(entry.startMs <= entry.visibleAtMs, 'visibleAtMs must be >= startMs');
    assert.ok(entry.visibleAtMs < entry.endMs, 'endMs must be > visibleAtMs');
    if (i > 0) {
      assert.equal(entry.startMs, timeline[i - 1].endMs, 'subsequent message starts immediately after prior turn');
    }
  }
  assert.equal(getTimelineDuration(timeline), timeline[2].endMs);
});

test('returns an empty timeline with zero duration for a blank conversation', () => {
  const timeline = buildConversationTimeline([]);
  assert.deepEqual(timeline, []);
  assert.equal(getTimelineDuration(timeline), 0);
});

test('schedules voice notes strictly at visibleAtMs — never before message bubble appears', () => {
  const messages = [
    message('first-voice', 2_000, { sender: 'B', text: '', audioUrl: 'users/u/first.webm', duration: 4 }),
    message('second-text', 3_000, { sender: 'A' }),
    message('third-voice', 1_500, { sender: 'A', text: '', audioUrl: 'users/u/third.webm', duration: 3 }),
  ];
  const timeline = buildConversationTimeline(messages, 1);

  assert.equal(timeline[0].audioStartMs, timeline[0].visibleAtMs);
  assert.ok(timeline[0].visibleAtMs > timeline[0].startMs, 'incoming voice note waits for recording indicator before appearing');
  assert.equal(timeline[2].audioStartMs, timeline[2].visibleAtMs);

  const schedule = buildMessageAudioSchedule(messages, timeline);
  assert.equal(schedule.length, 2);
  assert.equal(schedule[0].messageId, 'first-voice');
  assert.equal(schedule[0].startMs, timeline[0].visibleAtMs);
  assert.equal(schedule[1].messageId, 'third-voice');
  assert.equal(schedule[1].startMs, timeline[2].visibleAtMs);

  // Just before visibleAtMs: bubble is NOT visible and audio is NOT active.
  const beforeAppear = resolveSimulationStateAtTime(messages, timeline, timeline[0].visibleAtMs - 10);
  assert.equal(beforeAppear.visibleCount, 0);
  assert.equal(beforeAppear.activeAudio, null);
  assert.equal(beforeAppear.incomingTyping.active, true);
  assert.equal(beforeAppear.incomingTyping.isRecordingAudio, true);

  // At visibleAtMs + 250ms: bubble IS visible and audio IS active at offset 0.25s.
  const duringAudio = resolveSimulationStateAtTime(messages, timeline, timeline[0].visibleAtMs + 250);
  assert.equal(duringAudio.visibleCount, 1);
  assert.equal(duringAudio.activeAudio?.messageId, 'first-voice');
  assert.ok(Math.abs((duringAudio.activeAudio?.offsetSec ?? 0) - 0.25) < 0.01);
});

test('schedules reactions strictly after target message becomes visible — never prematurely', () => {
  const messages = [
    message('incoming-reacted', 3_000, { sender: 'B', reaction: '❤️', reactionDelayMs: 1_200 }),
    message('outgoing', 3_000, { sender: 'A', reaction: '👍', reactionDelayMs: 900 }),
    message('legacy-reaction', 1_000, { sender: 'B', reaction: '😂' }),
  ];
  const timeline = buildConversationTimeline(messages);

  const first = timeline[0];
  assert.ok(first.reactionPickerAtMs !== undefined && first.reactionPickerAtMs > first.visibleAtMs);
  assert.ok(first.reactionSelectedAtMs !== undefined && first.reactionSelectedAtMs > first.reactionPickerAtMs);
  assert.ok(first.reactionVisibleAtMs !== undefined && first.reactionVisibleAtMs > first.reactionSelectedAtMs);
  assert.ok(first.endMs > first.reactionVisibleAtMs);

  // Outgoing messages do not trigger incoming reaction picker.
  assert.equal(timeline[1].reactionPickerAtMs, undefined);

  // Verify resolveSimulationStateAtTime never shows any reaction stage before visibleAtMs.
  const beforeVisible = resolveSimulationStateAtTime(messages, timeline, first.visibleAtMs - 5);
  assert.equal(beforeVisible.visibleCount, 0);
  assert.equal(beforeVisible.reactionStages['incoming-reacted'], undefined);

  // Just after visibleAtMs, still before picker opens.
  const justVisible = resolveSimulationStateAtTime(messages, timeline, first.visibleAtMs + 5);
  assert.equal(justVisible.visibleCount, 1);
  assert.equal(justVisible.reactionStages['incoming-reacted'], undefined);

  // During picker, selected, and reacted stages.
  assert.equal(
    resolveSimulationStateAtTime(messages, timeline, first.reactionPickerAtMs!).reactionStages['incoming-reacted'],
    'picker',
  );
  assert.equal(
    resolveSimulationStateAtTime(messages, timeline, first.reactionSelectedAtMs!).reactionStages['incoming-reacted'],
    'selected',
  );
  assert.equal(
    resolveSimulationStateAtTime(messages, timeline, first.reactionVisibleAtMs!).reactionStages['incoming-reacted'],
    'reacted',
  );
});

test('preserves scene boundaries and clamps custom transition durations', () => {
  const messages = [
    message('scene-one-end', 2_000, { sceneBreakAfter: true, sceneTransitionMs: 2_400 }),
    message('scene-two-start', 2_000, { sceneTransitionMs: 99, audioUrl: 'users/u/next-scene.webm', duration: 2 }),
  ];
  const timeline = buildConversationTimeline(messages);

  assert.equal(timeline[0].sceneBreakAfter, true);
  assert.equal(timeline[0].sceneTransitionMs, 2_400);
  assert.equal(timeline[1].sceneTransitionMs, 500);
  assert.equal(timeline[0].sceneTransitionStartMs, timeline[0].endMs);
  assert.equal(timeline[0].sceneTransitionEndMs, timeline[0].endMs + 2_400);
  assert.equal(timeline[1].startMs, timeline[0].endMs + 2_400);

  // During scene transition, phoneScreen must switch to home.
  const midScene = resolveSimulationStateAtTime(messages, timeline, timeline[0].endMs + 500);
  assert.equal(midScene.phoneScreen, 'home');
  assert.equal(midScene.activeSceneTransitionMessageId, 'scene-one-end');

  // Voice note after scene break starts strictly at its visibleAtMs (after scene transition).
  const schedule = buildMessageAudioSchedule(messages, timeline);
  assert.equal(schedule[0].startMs, timeline[1].visibleAtMs);
  assert.ok(schedule[0].startMs >= timeline[1].startMs);
});

test('schedules image viewer and video viewer scenes strictly after message visibility and supports disabling', () => {
  const messages = [
    message('photo-default', 2_000, { imageUrl: 'data:image/png;base64,abc' }),
    message('video-auto', 2_000, {
      sender: 'B',
      text: 'Watch this',
      videoUrl: 'local-media:clip-1',
      duration: 5,
      videoViewerDelayMs: 600,
      videoViewerDurationMs: 3_000,
    }),
    message('video-disabled', 2_000, {
      videoUrl: 'local-media:clip-2',
      duration: 4,
      videoViewerDurationMs: 0,
    }),
  ];
  const timeline = buildConversationTimeline(messages);

  assert.equal(timeline[0].imageViewerDelayMs, 2_000);
  assert.equal(timeline[0].imageViewerDurationMs, 1_800);
  assert.ok(timeline[0].imageViewerStartMs! >= timeline[0].visibleAtMs);

  assert.equal(timeline[1].videoViewerDelayMs, 600);
  assert.equal(timeline[1].videoViewerDurationMs, 3_000);
  assert.equal(timeline[1].videoViewerStartMs, timeline[1].visibleAtMs + 600);
  assert.equal(timeline[1].videoViewerEndMs, timeline[1].videoViewerStartMs! + 3_000);

  // Disabled viewer produces no viewer window.
  assert.equal(timeline[2].videoViewerDurationMs, undefined);

  // Video viewer opens at videoViewerStartMs and advances videoTimeSec deterministically.
  const beforeViewer = resolveSimulationStateAtTime(messages, timeline, timeline[1].videoViewerStartMs! - 20);
  assert.equal(beforeViewer.visibleCount, 2);
  assert.equal(beforeViewer.activeVideoViewer, null);

  const midViewer = resolveSimulationStateAtTime(messages, timeline, timeline[1].videoViewerStartMs! + 1_250);
  assert.equal(midViewer.activeVideoViewer?.messageId, 'video-auto');
  assert.ok(Math.abs((midViewer.activeVideoViewer?.videoTimeSec ?? 0) - 1.25) < 0.01);

  // Video audio cue is scheduled at videoViewerStartMs with viewer duration.
  const audioCues = buildMessageAudioSchedule(messages, timeline);
  assert.equal(audioCues.length, 1);
  assert.equal(audioCues[0].kind, 'video');
  assert.equal(audioCues[0].startMs, timeline[1].videoViewerStartMs);
  assert.equal(audioCues[0].durationMs, 3_000);
});

test('buildDeterministicExportSlices covers the entire timeline seamlessly without gaps or overlaps', () => {
  const messages = [
    message('out-1', 2_000, { sender: 'A', text: 'Hey there!' }),
    message('in-voice', 2_000, { sender: 'B', text: '', audioUrl: 'local-media:a1', duration: 2, reaction: '❤️' }),
    message('in-video', 2_000, { sender: 'B', text: 'Clip', videoUrl: 'local-media:v1', duration: 3, videoViewerDurationMs: 2_000 }),
  ];
  const timeline = buildConversationTimeline(messages);
  const totalDurationMs = getTimelineDuration(timeline);
  const slices = buildDeterministicExportSlices(messages, timeline, { hasBackgroundVideo: true });

  assert.ok(slices.length > 5);
  assert.equal(slices[0].startMs, 0);
  assert.equal(slices[slices.length - 1].endMs, totalDurationMs);

  let sum = 0;
  for (let i = 0; i < slices.length; i += 1) {
    assert.ok(slices[i].durationMs > 0);
    assert.equal(slices[i].endMs - slices[i].startMs, slices[i].durationMs);
    if (i > 0) {
      assert.equal(slices[i].startMs, slices[i - 1].endMs, 'slices must be contiguous');
    }
    sum += slices[i].durationMs;
  }
  assert.equal(sum, totalDurationMs);
});

test('validates audio/video formats, size limits, and formats media durations cleanly', () => {
  const validMp3 = new File([new Uint8Array(1024)], 'note.mp3', { type: 'audio/mpeg' });
  const validM4a = new File([new Uint8Array(1024)], 'memo.m4a', { type: '' });
  const badAudio = new File([new Uint8Array(1024)], 'doc.pdf', { type: 'application/pdf' });
  const emptyAudio = new File([], 'empty.wav', { type: 'audio/wav' });

  assert.equal(validateAudioFile(validMp3).ok, true);
  assert.equal(validateAudioFile(validM4a).ok, true);
  assert.equal(validateAudioFile(badAudio).ok, false);
  assert.equal(validateAudioFile(emptyAudio).ok, false);

  const validMp4 = new File([new Uint8Array(2048)], 'clip.mp4', { type: 'video/mp4' });
  const validWebm = new File([new Uint8Array(2048)], 'clip.webm', { type: 'video/webm' });
  const badVideo = new File([new Uint8Array(2048)], 'photo.png', { type: 'image/png' });

  assert.equal(validateVideoFile(validMp4).ok, true);
  assert.equal(validateVideoFile(validWebm).ok, true);
  assert.equal(validateVideoFile(badVideo).ok, false);

  assert.equal(formatMediaDuration(0), '0:00');
  assert.equal(formatMediaDuration(7), '0:07');
  assert.equal(formatMediaDuration(65), '1:05');
});
