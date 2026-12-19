import assert from 'node:assert/strict';
import test from 'node:test';
import { evaluateMotionThreeTurntable, resolveMotionThreeCameraPose } from './motionThreeTurntable';

test('turntable transforms are deterministic and respect authored pauses', () => {
  const config = { axis: 'y' as const, speed: 1, easing: 'linear' as const, pauseAtMs: 1000, pauseDurationMs: 500 };
  assert.deepEqual(evaluateMotionThreeTurntable(config, 1000), [0, 1, 0]);
  assert.deepEqual(evaluateMotionThreeTurntable(config, 1250), [0, 1, 0]);
  assert.deepEqual(evaluateMotionThreeTurntable(config, 2000), [0, 1.5, 0]);
  assert.deepEqual(evaluateMotionThreeTurntable(config, 2000), evaluateMotionThreeTurntable(config, 2000));
});

test('orbit camera remains finite when timeline time is invalid', () => {
  const config = { orbitEnabled: true, orbitSpeed: 1, radius: 10, elevation: 2 };
  for (const time of [Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY, -1000]) {
    const pose = resolveMotionThreeCameraPose(config, time, 1, [0, 0, 10], [0, 0, 0], 42);
    assert.ok(pose.position.every(Number.isFinite));
    assert.ok(pose.target.every(Number.isFinite));
    assert.deepEqual(pose.position, [0, 2, 10]);
  }
});

test('camera framing presets produce deterministic distance and field-of-view changes', () => {
  const base: [number, number, number] = [0, 0, 10];
  const target: [number, number, number] = [0, 0, 0];
  const close = resolveMotionThreeCameraPose({ framingPreset: 'close-up' }, 0, 1, base, target, 42);
  const wide = resolveMotionThreeCameraPose({ framingPreset: 'wide' }, 0, 1, base, target, 42);
  const portrait = resolveMotionThreeCameraPose({ framingPreset: 'portrait' }, 0, 0.5, base, target, 42);
  assert.ok(Math.abs(close.position[2] - 7.8) < 1e-9);
  assert.equal(close.fov, 39);
  assert.ok(Math.abs(wide.position[2] - 13.5) < 1e-9);
  assert.equal(wide.fov, 47);
  assert.ok(Math.abs(portrait.position[2] - 11.8) < 1e-9);
  assert.equal(portrait.fov, 47);
});

test('turntable sanitizes malformed authored timing values without producing NaN', () => {
  const config = {
    axis: 'y' as const, speed: Number.NaN, easing: 'linear' as const,
    startOffsetMs: Number.NaN, pauseAtMs: Number.NaN, pauseDurationMs: Number.NaN,
    durationMs: Number.NaN,
  };
  const result = evaluateMotionThreeTurntable(config, 1500);
  assert.ok(result.every(Number.isFinite));
  assert.equal(result[0], 0);
  assert.ok(Math.abs(result[1] - 1.05) < 1e-9);
  assert.equal(result[2], 0);
});

test('camera pose sanitizes malformed base vectors and field of view', () => {
  const pose = resolveMotionThreeCameraPose(
    { orbitEnabled: true, orbitSpeed: 1, radius: 10 },
    500, 1, [Number.NaN, 0, Number.POSITIVE_INFINITY],
    [Number.NaN, 0, Number.NEGATIVE_INFINITY], Number.NaN,
  );
  assert.ok(pose.position.every(Number.isFinite));
  assert.ok(pose.target.every(Number.isFinite));
  assert.equal(pose.fov, 42);
  assert.deepEqual(pose.target, [0, 0, 0]);
});


test('camera pose bounds extreme but finite authored coordinates before calculating radius', () => {
  const pose = resolveMotionThreeCameraPose(
    { orbitEnabled: false, radius: 12, targetYOffset: 20 },
    0, 1,
    [Number.MAX_VALUE, -Number.MAX_VALUE, Number.MAX_VALUE],
    [-Number.MAX_VALUE, Number.MAX_VALUE, -Number.MAX_VALUE],
    42,
  );
  assert.ok(pose.position.every(Number.isFinite));
  assert.ok(pose.target.every(Number.isFinite));
  assert.ok(pose.position.every(value => Math.abs(value) <= 20_000));
  assert.ok(pose.target.every(value => Math.abs(value) <= 10_020));
});

test('turntable completes repeatable 360-degree product-review coverage at authored frame angles', () => {
  const config = { axis: 'y' as const, speed: Math.PI / 4, easing: 'linear' as const };
  const expectedDegrees = [0, 45, 90, 180, 270, 360];
  const sampleTimes = [0, 1000, 2000, 4000, 6000, 8000];
  for (let index = 0; index < sampleTimes.length; index += 1) {
    const first = evaluateMotionThreeTurntable(config, sampleTimes[index]);
    const repeated = evaluateMotionThreeTurntable(config, sampleTimes[index]);
    assert.ok(Math.abs(first[1] * 180 / Math.PI - expectedDegrees[index]) < 1e-9);
    assert.deepEqual(first, repeated, 'the same authored time must produce the same turntable frame');
    assert.equal(first[0], 0);
    assert.equal(first[2], 0);
  }

  const held = evaluateMotionThreeTurntable({ ...config, durationMs: 8000, holdAtEnd: true }, 12000);
  assert.ok(Math.abs(held[1] - Math.PI * 2) < 1e-9, 'hold-at-end preserves the final full-turn orientation');
});
