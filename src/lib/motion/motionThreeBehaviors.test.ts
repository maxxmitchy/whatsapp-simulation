import assert from 'node:assert/strict';
import test from 'node:test';
import { evaluateMotionThreeBehaviors } from './motionThreeBehaviors';

test('3D orbit, float, rotate and pulse behaviours evaluate from timeline time', () => {
  const result = evaluateMotionThreeBehaviors([
    { type: 'orbit', axis: 'y', radius: 2, speed: 0, phase: 0 },
    { type: 'float', axis: 'y', amplitude: 2, speed: Math.PI / 2, phase: 0 },
    { type: 'rotate', axis: 'z', speed: 2, phase: 0 },
    { type: 'pulse', amplitude: 0.2, speed: Math.PI / 2, phase: 0 },
  ], 1000);
  assert.ok(Math.abs(result.position[0] - 2) < 1e-9);
  assert.ok(Math.abs(result.position[1] - 2) < 1e-9);
  assert.ok(Math.abs(result.position[2]) < 1e-9);
  assert.equal(result.rotation[2], 2);
  assert.ok(Math.abs(result.scale - 1.2) < 1e-9);
});

test('3D path-follow interpolates between authored points and supports deterministic looping', () => {
  const behavior = {
    type: 'path-follow' as const,
    points: [[0, 0, 0], [10, 4, -2], [20, 0, 0]] as Array<[number, number, number]>,
    durationMs: 2000,
  };
  const middle = evaluateMotionThreeBehaviors([behavior], 1000);
  assert.deepEqual(middle.position, [10, 4, -2]);
  const looped = evaluateMotionThreeBehaviors([{ ...behavior, loop: true }], 3000);
  assert.deepEqual(looped.position, [10, 4, -2]);
  const ended = evaluateMotionThreeBehaviors([behavior], 9000);
  assert.deepEqual(ended.position, [20, 0, 0]);
});

test('3D behaviour variation is seeded and repeatable without wall-clock or random state', () => {
  const behavior = [{ type: 'float' as const, axis: 'x' as const, amplitude: 1, speed: 1 }];
  const first = evaluateMotionThreeBehaviors(behavior, 1250, 42);
  const repeated = evaluateMotionThreeBehaviors(behavior, 1250, 42);
  const alternate = evaluateMotionThreeBehaviors(behavior, 1250, 43);
  assert.deepEqual(first, repeated);
  assert.notEqual(first.position[0], alternate.position[0]);
});

test('3D behavior evaluation bounds unsafe amplitude, speed, scale and behavior count', () => {
  const result = evaluateMotionThreeBehaviors([
    { type: 'pulse', amplitude: 20, speed: 500, phase: Math.PI / 2 },
    ...Array.from({ length: 10 }, () => ({ type: 'float' as const, axis: 'y' as const, amplitude: 1000, speed: 20, phase: 0 })),
  ], 1000);
  assert.ok(result.scale <= 5);
  assert.ok(result.position[1] <= 800);
});

test('3D entrance, exit and exploded-view behaviours produce bounded deterministic transforms', () => {
  const entrance = evaluateMotionThreeBehaviors([
    { type: 'entrance', startMs: 0, durationMs: 1000, fromScale: 0.5 },
  ], 0);
  assert.equal(entrance.opacity, 0);
  assert.equal(entrance.scale, 0.5);

  const entranceComplete = evaluateMotionThreeBehaviors([
    { type: 'entrance', startMs: 0, durationMs: 1000, fromScale: 0.5 },
  ], 1000);
  assert.equal(entranceComplete.opacity, 1);
  assert.equal(entranceComplete.scale, 1);

  const exit = evaluateMotionThreeBehaviors([
    { type: 'exit', startMs: 1000, durationMs: 1000, toScale: 0.8 },
  ], 2000);
  assert.equal(exit.opacity, 0);
  assert.ok(Math.abs(exit.scale - 0.8) < 1e-9);

  const exploded = evaluateMotionThreeBehaviors([
    { type: 'explode', distance: 10, speed: Math.PI / 2, phase: 0 },
  ], 1000);
  assert.ok(Math.abs(exploded.explosionDistance - 5) < 1e-9);
});

test('3D behaviors remain inactive until their authored timeline offset', () => {
  const behavior = { type: 'float' as const, axis: 'y' as const, amplitude: 2, speed: Math.PI / 2, phase: 0, startOffsetMs: 1000 };
  const before = evaluateMotionThreeBehaviors([behavior], 500);
  const atStart = evaluateMotionThreeBehaviors([behavior], 1000);
  const after = evaluateMotionThreeBehaviors([behavior], 2000);
  assert.equal(before.position[1], 0);
  assert.equal(atStart.position[1], 0);
  assert.ok(Math.abs(after.position[1] - 2) < 1e-9);
});

test('orbit and path motion do not alter the layer before their authored start offset', () => {
  const orbit = { type: 'orbit' as const, axis: 'y' as const, radius: 2, speed: 1, phase: 0, startOffsetMs: 1000 };
  const path = {
    type: 'path-follow' as const,
    points: [[4, 0, 0], [8, 0, 0]] as Array<[number, number, number]>,
    durationMs: 1000,
    startOffsetMs: 1000,
  };
  const before = evaluateMotionThreeBehaviors([orbit, path], 500);
  const atStart = evaluateMotionThreeBehaviors([orbit, path], 1000);
  assert.deepEqual(before.position, [0, 0, 0]);
  assert.deepEqual(atStart.position, [6, 0, 0]);
});

test('3D path-follow and entrance behaviors apply their own offsets relative to layer time', () => {
  const path = {
    type: 'path-follow' as const,
    points: [[0, 0, 0], [8, 0, 0]] as Array<[number, number, number]>,
    durationMs: 1000,
    startOffsetMs: 500,
  };
  const beforePath = evaluateMotionThreeBehaviors([path], 250);
  const halfwayPath = evaluateMotionThreeBehaviors([path], 1000);
  assert.deepEqual(beforePath.position, [0, 0, 0]);
  assert.deepEqual(halfwayPath.position, [4, 0, 0]);

  const entrance = {
    type: 'entrance' as const,
    startOffsetMs: 500,
    startMs: 250,
    durationMs: 500,
    fromScale: 0.5,
  };
  const beforeEntrance = evaluateMotionThreeBehaviors([entrance], 600);
  const afterEntrance = evaluateMotionThreeBehaviors([entrance], 1500);
  assert.equal(beforeEntrance.opacity, 0);
  assert.equal(afterEntrance.opacity, 1);
});


test('mechanical hinge, slider and gear rigs evaluate deterministically', () => {
  const rigs = [
    { type: 'hinge' as const, axis: 'x' as const, amplitude: 0.5, speed: Math.PI / 2, phase: 0 },
    { type: 'slider' as const, axis: 'y' as const, distance: 2, speed: Math.PI / 2, phase: 0 },
    { type: 'gear' as const, axis: 'z' as const, speed: 2, ratio: -0.5, phase: 0 },
  ];
  const result = evaluateMotionThreeBehaviors(rigs, 1000);
  assert.ok(Math.abs(result.rotation[0] - 0.5) < 1e-9);
  assert.ok(Math.abs(result.position[1] - 2) < 1e-9);
  assert.ok(Math.abs(result.rotation[2] + 1) < 1e-9);
  assert.deepEqual(result, evaluateMotionThreeBehaviors(rigs, 1000));
});
