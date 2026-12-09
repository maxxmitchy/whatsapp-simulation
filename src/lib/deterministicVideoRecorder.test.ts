import test from 'node:test';
import assert from 'node:assert/strict';
import {
  deduplicateTimelineTimestamps,
  getDeterministicTimelineDurationMs,
  resolveDeterministicSegmentAtTime,
  type DeterministicTimelineSegment,
} from './deterministicVideoRecorder';

test('computes exact total authored duration across timeline segments', () => {
  const segments: DeterministicTimelineSegment<string>[] = [
    { sourceFrame: 'intro', durationMs: 450 },
    { sourceFrame: 'msg-1', durationMs: 1200 },
    { sourceFrame: 'msg-2', durationMs: 2350 },
  ];
  assert.equal(getDeterministicTimelineDurationMs(segments), 4000);
});

test('resolves the exact active segment for any elapsed playback timestamp', () => {
  const segments: DeterministicTimelineSegment<string>[] = [
    { sourceFrame: 'scene-a', durationMs: 1000 },
    { sourceFrame: 'scene-b', durationMs: 2500 },
    { sourceFrame: 'scene-c', durationMs: 500 },
  ];
  assert.equal(resolveDeterministicSegmentAtTime(segments, 0).sourceFrame, 'scene-a');
  assert.equal(resolveDeterministicSegmentAtTime(segments, 999).sourceFrame, 'scene-a');
  assert.equal(resolveDeterministicSegmentAtTime(segments, 1000).sourceFrame, 'scene-b');
  assert.equal(resolveDeterministicSegmentAtTime(segments, 3499).sourceFrame, 'scene-b');
  assert.equal(resolveDeterministicSegmentAtTime(segments, 3500).sourceFrame, 'scene-c');
  assert.equal(resolveDeterministicSegmentAtTime(segments, 9999).sourceFrame, 'scene-c');
});

test('deduplicates static consecutive timestamps while preserving exact total duration and scene boundaries', () => {
  const timestamps: number[] = [];
  for (let ms = 0; ms < 4000; ms += 67) timestamps.push(ms);
  timestamps.push(4000);

  const windows = deduplicateTimelineTimestamps(timestamps, 4000, ms => (ms < 2000 ? 'scene-a' : 'scene-b'));
  assert.equal(windows.length, 2);
  assert.equal(windows[0].stateKey, 'scene-a');
  assert.equal(windows[1].stateKey, 'scene-b');
  const summed = windows.reduce((sum, item) => sum + item.durationMs, 0);
  assert.ok(summed >= 4000 && summed <= 4002);
});

test('preserves every distinct animation frame when state keys change continuously', () => {
  const timestamps = [0, 67, 134, 200, 267];
  const windows = deduplicateTimelineTimestamps(timestamps, 333, (ms, idx) => `type-${idx}-${ms}`);
  assert.equal(windows.length, 5);
  assert.deepEqual(windows.map(w => w.timestampMs), timestamps);
});
