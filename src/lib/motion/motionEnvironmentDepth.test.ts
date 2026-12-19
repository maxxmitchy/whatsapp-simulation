import assert from 'node:assert/strict';
import test from 'node:test';
import { drawEnvironmentLayer } from './motionNativePrimitives';
import { MotionLayerSchema } from './motionTypes';
import { MotionAiScenePlanSchema } from './motionAiTypes';
import { createBlankMotionProject } from './motionTemplates';

function recordingContext(): { context: CanvasRenderingContext2D; fillRects: number[][] } {
  const fillRects: number[][] = [];
  const gradient = { addColorStop: () => undefined };
  const context = new Proxy({}, {
    get(_target, property) {
      if (property === 'createLinearGradient' || property === 'createRadialGradient') return () => gradient;
      if (property === 'fillRect') return (...args: number[]) => fillRects.push(args);
      return () => undefined;
    },
    set() { return true; },
  }) as CanvasRenderingContext2D;
  return { context, fillRects };
}

test('environment depth planes render independently without repainting the full backdrop', () => {
  const width = 1280;
  const height = 720;
  const far = recordingContext();
  drawEnvironmentLayer(far.context, { preset: 'studio-cyclorama', depthPlane: 'far' }, width, height, 0);
  assert.ok(far.fillRects.some(([x, y, w, h]) => x === 0 && y === 0 && w === width && h === height));

  const mid = recordingContext();
  drawEnvironmentLayer(mid.context, { preset: 'studio-cyclorama', depthPlane: 'mid' }, width, height, 0);
  assert.ok(mid.fillRects.length > 0, 'mid plane should contain the preset set geometry');
  assert.ok(!mid.fillRects.some(([x, y, w, h]) => x === 0 && y === 0 && w === width && h === height));

  const fore = recordingContext();
  drawEnvironmentLayer(fore.context, { preset: 'studio-cyclorama', depthPlane: 'fore', stageBaselineY: 0.84 }, width, height, 0);
  assert.ok(fore.fillRects.some(([, y]) => y > height * 0.75), 'foreground plane should draw the configured stage floor');
  assert.ok(!fore.fillRects.some(([x, y, w, h]) => x === 0 && y === 0 && w === width && h === height));
});

test('environment atmosphere and stage baseline are clamped by the project layer schema', () => {
  const project = createBlankMotionProject('environment-depth-schema');
  const layer = project.scenes[0].layers[0];
  const environmentLayer = {
    ...layer,
    kind: 'environment' as const,
    environmentConfig: {
      preset: 'clinical-lab' as const,
      depthPlane: 'fore' as const,
      atmosphereDensity: 0.7,
      stageBaselineY: 0.86,
    },
  };
  assert.equal(MotionLayerSchema.parse(environmentLayer).environmentConfig?.stageBaselineY, 0.86);
  assert.throws(() => MotionLayerSchema.parse({
    ...environmentLayer,
    environmentConfig: { ...environmentLayer.environmentConfig, stageBaselineY: 1.2 },
  }));
  assert.throws(() => MotionLayerSchema.parse({
    ...environmentLayer,
    environmentConfig: { ...environmentLayer.environmentConfig, atmosphereDensity: 2 },
  }));
});

test('new native environment families are schema-approved and render in their mid planes', () => {
  const presets = [
    'home-interior', 'office-interior', 'classroom', 'hospital-room',
    'factory-floor', 'rural-landscape', 'underwater-depth', 'abstract-field',
  ] as const;
  for (const preset of presets) {
    assert.equal(MotionAiScenePlanSchema.parse({
      id: `scene-${preset}`, title: preset, durationMs: 6000, archetype: 'process-flow',
      narration: 'A clear contextual scene with factual narration.', captionText: 'A clear caption.',
      visualDirection: 'Show a concrete contextual environment with readable focal staging.',
      environmentPreset: preset,
    }).environmentPreset, preset);
    const { context } = recordingContext();
    assert.doesNotThrow(() => drawEnvironmentLayer(context, { preset, depthPlane: 'mid', stageBaselineY: 0.84 }, 1280, 720, 1500));
  }
});
