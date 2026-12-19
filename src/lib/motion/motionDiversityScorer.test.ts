import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeMotionStoryboardFingerprint,
  scoreMotionStoryboardDiversity,
  varyRepeatedCameraMoves,
} from './motionDiversityScorer';
import type { MotionAiScenePlan, MotionAiStoryboard } from './motionAiTypes';

function makeScene(index: number, overrides: Partial<MotionAiScenePlan> = {}): MotionAiScenePlan {
  return {
    id: `scene-${index + 1}`,
    title: `Scene ${index + 1}`,
    durationMs: 10_000,
    archetype: 'hero-hook',
    narration: 'Clear concise narration describing the current narrative development.',
    captionText: 'Concise readable caption line for this scene.',
    visualDirection: 'Balanced cinematic framing.',
    cameraMove: 'camera-push-in',
    transition: 'fade',
    requiredAssets: [],
    ...overrides,
  };
}

function makeStoryboard(scenes: MotionAiScenePlan[]): Pick<MotionAiStoryboard, 'primaryStyleId' | 'aspectRatio' | 'pacingProfile' | 'creativeVision' | 'scenes'> {
  return {
    primaryStyleId: 'editorial-documentary',
    aspectRatio: '16:9',
    pacingProfile: 'cinematic-documentary',
    creativeVision: {
      narrativeConcept: 'Test narrative',
      visualApproach: 'Layered editorial scenes',
      pacingProfile: 'cinematic-documentary',
      genre: 'documentary',
    },
    scenes,
  };
}

test('computeMotionStoryboardFingerprint always emits 14 enum-only dimensions', () => {
  const storyboard = makeStoryboard([
    makeScene(0, { archetype: 'hero-hook', cameraMove: 'camera-push-in', environmentPreset: 'coastal-horizon' }),
    makeScene(1, { archetype: 'map-corridor', cameraMove: 'camera-pan', environmentPreset: 'coastal-horizon' }),
    makeScene(2, { archetype: 'cutaway-cross-section', cameraMove: 'camera-orbit', environmentPreset: 'clinical-lab' }),
    makeScene(3, { archetype: 'character-explainer', cameraMove: 'camera-pull-out', environmentPreset: 'home-interior' }),
    makeScene(4, { archetype: 'cinematic-finale', cameraMove: 'camera-push-in', environmentPreset: 'coastal-horizon' }),
  ]);

  const fingerprint = computeMotionStoryboardFingerprint(storyboard);
  assert.equal(fingerprint.length, 14);
  assert.ok(fingerprint.every(dim => typeof dim === 'string' && dim.length > 0 && dim.length <= 120));
});

test('varyRepeatedCameraMoves breaks 3+ consecutive identical moves deterministically while honoring holdJustification', () => {
  const repeated = [0, 1, 2, 3, 4].map(i => makeScene(i, { cameraMove: 'camera-push-in' }));
  const variedA = varyRepeatedCameraMoves(repeated, 0);
  const variedB = varyRepeatedCameraMoves(repeated, 0);
  assert.deepEqual(variedA, variedB);
  assert.notEqual(variedA[2].cameraMove, 'camera-push-in');

  const withHold = repeated.map((scene, idx) =>
    idx === 2
      ? {
          ...scene,
          beats: [
            {
              id: 'b-hold',
              startOffsetMs: 0,
              durationMs: 6000,
              purpose: 'detail' as const,
              shotType: 'close-up' as const,
              cameraAction: 'settle' as const,
              visualEvent: 'Reflective pause',
              subjectFocus: 'Subject',
              holdJustification: 'Intentional dramatic pause on character reaction',
            },
          ],
        }
      : scene,
  );
  const variedHold = varyRepeatedCameraMoves(withHold, 0);
  assert.equal(variedHold[2].cameraMove, 'camera-push-in');
});

test('scoreMotionStoryboardDiversity rewards variety and protects continuity-locked scenes', () => {
  const monotonous = makeStoryboard([0, 1, 2, 3, 4].map(i => makeScene(i)));
  const diverse = makeStoryboard([
    makeScene(0, { archetype: 'hero-hook', cameraMove: 'camera-push-in', transition: 'fade', titlePlacement: 'editorial-top' }),
    makeScene(1, { archetype: 'map-corridor', cameraMove: 'camera-pan', transition: 'wipe-left', titlePlacement: 'lower-third-accent' }),
    makeScene(2, { archetype: 'cutaway-cross-section', cameraMove: 'camera-orbit', transition: 'zoom-cut', titlePlacement: 'integrated-left' }),
    makeScene(3, { archetype: 'character-explainer', cameraMove: 'camera-pull-out', transition: 'match-dissolve', titlePlacement: 'editorial-top' }),
    makeScene(4, { archetype: 'cinematic-finale', cameraMove: 'camera-push-in', transition: 'crossfade', titlePlacement: 'minimal-whisper' }),
  ]);

  const monoResult = scoreMotionStoryboardDiversity(monotonous);
  const divResult = scoreMotionStoryboardDiversity(diverse);

  assert.ok(divResult.score > monoResult.score, `Expected diverse (${divResult.score}) > monotonous (${monoResult.score})`);
  assert.equal(divResult.fingerprint.length, 14);
  assert.ok(divResult.score >= 70 && divResult.score <= 100);

  const continuous = makeStoryboard(
    [0, 1, 2, 3, 4].map(i =>
      makeScene(i, {
        continuesLocationFromPrev: i > 0,
        characterId: 'pharm-1',
        heroObjectId: 'med-1',
      }),
    ),
  );
  const contResult = scoreMotionStoryboardDiversity(continuous);
  assert.equal(contResult.continuityProtectedScenes, 4);
  assert.ok(contResult.score >= monoResult.score);
});
