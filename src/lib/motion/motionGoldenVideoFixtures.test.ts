import assert from 'node:assert/strict';
import test from 'node:test';
import { evaluateCharacterChoreography } from './motionCharacterChoreography';
import { MOTION_GOLDEN_VIDEO_FIXTURES, getGoldenVideoFrameTime } from './motionGoldenVideoFixtures';
import { createBlankMotionProject } from './motionTemplates';
import { evaluateMotionProjectAtTime } from './motionTimeline';

test('portrait and landscape golden-video fixtures sample identical CFR timestamps deterministically', () => {
  for (const fixture of MOTION_GOLDEN_VIDEO_FIXTURES) {
    assert.equal(fixture.width / fixture.height, fixture.aspectRatio === '16:9' ? 16 / 9 : 9 / 16);
    const project = createBlankMotionProject(fixture.id);
    project.width = fixture.width;
    project.height = fixture.height;
    project.aspectRatio = fixture.aspectRatio;
    project.fps = fixture.fps;
    project.scenes[0].durationMs = fixture.durationMs;
    const layer = project.scenes[0].layers[0];
    layer.kind = 'character';
    layer.name = 'Golden interaction';
    layer.x = fixture.width * 0.35;
    layer.y = fixture.height * 0.18;
    layer.width = fixture.width * 0.3;
    layer.height = fixture.height * 0.64;
    layer.characterConfig = {
      characterId: 'golden-recurring-character',
      name: 'Golden recurring character',
      style: 'playful-cartoon',
      pose: fixture.action,
      expression: 'focused',
      primaryColor: '#2563eb',
      secondaryColor: '#1e293b',
      skinColor: '#a66b48',
      hairColor: '#172554',
      hairStyle: 'curly',
      bodyType: 'average',
      wardrobe: 'professional',
      identitySeed: 8421,
      accentColor: '#f59e0b',
      prop: 'parcel',
    };
    for (const requestedTimeMs of fixture.sampleTimeMs) {
      const frameTimeMs = getGoldenVideoFrameTime(fixture, requestedTimeMs);
      const first = evaluateMotionProjectAtTime(project, frameTimeMs);
      const second = evaluateMotionProjectAtTime(project, frameTimeMs);
      assert.deepEqual(first, second, `${fixture.id} diverged at ${frameTimeMs}ms`);
      assert.equal(first.activeScene.localTimeMs, frameTimeMs);
      const choreographyTime = first.activeScene.layers[0]?.localTimeMs ?? frameTimeMs;
      assert.deepEqual(
        evaluateCharacterChoreography(fixture.action, choreographyTime),
        evaluateCharacterChoreography(fixture.action, choreographyTime),
        `${fixture.id} choreography must be deterministic at ${choreographyTime}ms`,
      );
    }
  }
});

test('golden-video fixtures cover the exact same interaction beats in both aspect ratios', () => {
  const landscape = MOTION_GOLDEN_VIDEO_FIXTURES.find(fixture => fixture.aspectRatio === '16:9')!;
  const portrait = MOTION_GOLDEN_VIDEO_FIXTURES.find(fixture => fixture.aspectRatio === '9:16')!;
  assert.deepEqual(landscape.sampleTimeMs, portrait.sampleTimeMs);
  assert.equal(landscape.fps, portrait.fps);
  assert.equal(landscape.durationMs, portrait.durationMs);

  for (const fixture of [landscape, portrait]) {
    const frames = fixture.sampleTimeMs.map(time => evaluateCharacterChoreography(fixture.action, time));
    assert.ok(
      frames.some((frame, index) => index > 0 && JSON.stringify(frame) !== JSON.stringify(frames[0])),
      `${fixture.id} must contain visible choreography changes across its golden samples`,
    );
    assert.ok(frames.every(frame =>
      Number.isFinite(frame.leftArmAngle) &&
      Number.isFinite(frame.rightArmAngle) &&
      Number.isFinite(frame.propX) &&
      Number.isFinite(frame.propY) &&
      Number.isFinite(frame.propRotation) &&
      Number.isFinite(frame.emphasis),
    ));
  }
});
