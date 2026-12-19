import assert from 'node:assert/strict';
import test from 'node:test';
import { MotionAiStoryboardSchema, type MotionAiStoryboard } from './motionAiTypes';
import {
  fingerprintMotionStoryboard,
  motionFingerprintCosineSimilarity,
  scoreMotionStoryboardDiversity,
  varyRepeatedCameraMoves,
} from './motionDiversityScorer';

function storyboard(overrides: Partial<MotionAiStoryboard> = {}): MotionAiStoryboard {
  return MotionAiStoryboardSchema.parse({
    title: 'A Grounded Visual Story',
    hook: 'A clear opening hook for this visual story.',
    resolvedStyleName: 'Editorial documentary',
    primaryStyleId: 'editorial-warm',
    aspectRatio: '16:9',
    width: 1920,
    height: 1080,
    fps: 30,
    language: 'English',
    productionBible: {
      palette: ['#f4e7d0', '#293241', '#e07a5f'],
      lighting: 'Warm practical lighting',
      cameraMotif: 'Measured documentary camera work',
      soundDesign: 'Restrained room tone',
      characters: [],
    },
    scenes: Array.from({ length: 6 }, (_, index) => ({
      id: `scene-${index + 1}`,
      title: `Story beat ${index + 1}`,
      durationMs: 6000,
      archetype: 'process-flow',
      narration: `A grounded factual development unfolds in scene ${index + 1}.`,
      captionText: `A grounded insight ${index + 1}.`,
      visualDirection: `Show the next concrete development in the story, scene ${index + 1}.`,
      cameraMove: 'camera-push-in',
      transition: 'crossfade',
      environmentPreset: 'clinical-lab',
      illustrationPreset: 'person-doctor',
      characterId: 'doctor-1',
      heroObjectId: 'case-file-1',
      continuesLocationFromPrev: index > 0,
      beats: [{
        id: `beat-${index + 1}`,
        startOffsetMs: 0,
        durationMs: 6000,
        purpose: 'reveal',
        shotType: 'medium',
        cameraAction: 'push-in',
        visualEvent: 'Reveal a grounded story detail.',
        holdJustification: undefined,
      }],
    })),
    usageEstimate: {
      model: 'test', estimatedCalls: 1, estimatedTokens: 1,
      costNotice: 'No external calls.', exportBudgetRatio: 0.2,
    },
    ...overrides,
  });
}

test('14-dimension fingerprint is deterministic and identifies repeated visual grammar', () => {
  const source = storyboard();
  const first = fingerprintMotionStoryboard(source);
  const second = fingerprintMotionStoryboard(source);
  assert.equal(first.dimensions.length, 14);
  assert.deepEqual(first, second);
  assert.equal(motionFingerprintCosineSimilarity(first.dimensions, second.dimensions), 1);
  const diagnostics = scoreMotionStoryboardDiversity(source);
  assert.equal(diagnostics.maxConsecutiveArchetypeRun, 6);
  assert.equal(diagnostics.maxConsecutiveCameraRun, 6);
  assert.equal(diagnostics.maxConsecutiveTransitionRun, 6);
  assert.ok(diagnostics.score < 72);
});

test('seeded camera variation breaks only unmotivated repeated camera moves and is reproducible', () => {
  const source = storyboard();
  const takeA = varyRepeatedCameraMoves(source.scenes, 0);
  const replayA = varyRepeatedCameraMoves(source.scenes, 0);
  const takeB = varyRepeatedCameraMoves(source.scenes, 1);
  assert.deepEqual(takeA, replayA);
  assert.notDeepEqual(takeA.map(scene => scene.cameraMove), takeB.map(scene => scene.cameraMove));
  assert.equal(takeA[0].cameraMove, 'camera-push-in');
  assert.equal(takeA[1].cameraMove, 'camera-push-in');
  assert.notEqual(takeA[2].cameraMove, 'camera-push-in');
  assert.ok(takeA.every((scene, index) => scene.characterId === source.scenes[index].characterId));
  assert.ok(takeA.every((scene, index) => scene.heroObjectId === source.scenes[index].heroObjectId));
  assert.ok(takeA.every((scene, index) => scene.environmentPreset === source.scenes[index].environmentPreset));
});

test('explicitly justified holds are not rewritten by the diversity pass', () => {
  const source = storyboard();
  source.scenes[2].beats![0].holdJustification = 'Hold on the same subject while the narration resolves.';
  const varied = varyRepeatedCameraMoves(source.scenes, 4);
  assert.equal(varied[2].cameraMove, 'camera-push-in');
});

test('cross-video similarity and repetition penalty are bounded and metadata-only', () => {
  const source = storyboard();
  const archetypes = ['process-flow', 'hero-hook', 'cutaway-cross-section', 'comparison-split', 'data-telemetry', 'map-corridor'] as const;
  const cameras = ['camera-push-in', 'camera-pan', 'camera-pull-out', 'camera-orbit', 'camera-pan', 'camera-push-in'] as const;
  const beatCameras = ['push-in', 'pan-left', 'pull-out', 'reframe-up', 'pan-right', 'settle'] as const;
  source.scenes = source.scenes.map((scene, index) => ({
    ...scene,
    archetype: archetypes[index],
    cameraMove: cameras[index],
    transition: (['crossfade', 'wipe-left', 'zoom-cut', 'slide-up', 'match-dissolve', 'iris-wipe'] as const)[index],
    beats: scene.beats?.map(beat => ({ ...beat, cameraAction: beatCameras[index] })),
  }));
  const summary = fingerprintMotionStoryboard(source);
  const baseline = scoreMotionStoryboardDiversity(source);
  const diagnostics = scoreMotionStoryboardDiversity(source, [summary, summary, summary]);
  assert.equal(diagnostics.recentSimilarity, 1);
  assert.ok(diagnostics.crossVideoPenalty > 0);
  assert.ok(diagnostics.crossVideoPenalty <= 0.06);
  assert.ok(diagnostics.score < baseline.score, 'recently repeated visual grammar must reduce the diversity score');
  assert.equal(source.scenes[0].characterId, 'doctor-1');
  assert.equal(source.scenes[0].heroObjectId, 'case-file-1');
});
