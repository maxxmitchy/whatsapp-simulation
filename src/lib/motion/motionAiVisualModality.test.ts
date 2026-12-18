import assert from 'node:assert/strict';
import test from 'node:test';
import { MotionAiScenePlanSchema } from './motionAiTypes';

test('AI scene plans accept explicit visual modality choices without breaking legacy payloads', () => {
  const base = {
    id: 'scene-1', title: 'Glomerulus', durationMs: 6000, archetype: 'cutaway-cross-section',
    narration: 'The glomerulus filters blood.', captionText: 'Glomerular filtration',
    visualDirection: 'A precise scientific cutaway with clear anatomical labels.',
  };
  const legacy = MotionAiScenePlanSchema.parse(base);
  assert.equal(legacy.visualModality, undefined);
  const scientific = MotionAiScenePlanSchema.parse({ ...base, visualModality: 'scientific-visualization' });
  assert.equal(scientific.visualModality, 'scientific-visualization');
  assert.throws(() => MotionAiScenePlanSchema.parse({ ...base, visualModality: 'fake-photorealism' }));
});
