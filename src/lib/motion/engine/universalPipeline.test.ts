import assert from 'node:assert/strict';
import test from 'node:test';

import { createMotionProjectByPreset } from '../motionProjectStorage';
import { createDefaultShadow, type MotionLayer } from '../motionTypes';
import {
  createDefaultModalityRegistry,
  UniversalProductionOrchestrator,
  type ModalityExecutionContext,
  type ProductionRendererPlugin,
  type RenderedSceneArtifact,
} from './modalityRegistry';
import {
  motionProjectToProductionIr,
  PRODUCTION_IR_VERSION,
  productionIrToMotionProject,
  validateProductionIr,
  type SceneGraphNode,
} from './productionIr';
import {
  applySceneGraphToMotionLayers,
  evaluateSceneGraphAtTime,
  validateSceneGraph,
} from './sceneGraph';

function makeTestLayer(overrides: Partial<MotionLayer> & { id: string; name: string; kind: MotionLayer['kind'] }): MotionLayer {
  return {
    visible: true,
    locked: false,
    x: 100,
    y: 100,
    width: 120,
    height: 120,
    rotation: 0,
    scaleX: 1,
    scaleY: 1,
    anchorX: 0.5,
    anchorY: 0.5,
    opacity: 1,
    blendMode: 'source-over',
    zIndex: 1,
    startMs: 0,
    endMs: 4000,
    color: '#38bdf8',
    backgroundColor: '#38bdf8',
    borderColor: 'transparent',
    borderWidth: 0,
    borderRadius: 8,
    blur: 0,
    mask: 'none',
    clipOverflow: false,
    shadow: createDefaultShadow(false),
    tracks: [],
    ...overrides,
  };
}

test('Production IR v2 losslessly converts to/from MotionProject and rejects invalid schemas', () => {
  const baseProject = createMotionProjectByPreset('geo');
  const ir = motionProjectToProductionIr(baseProject, {
    prompt: 'Explain solar energy with 2D graphics and a 3D turbine',
    genre: 'explainer',
    visualStyle: 'clean-editorial',
  });

  assert.equal(ir.irVersion, PRODUCTION_IR_VERSION);
  assert.equal(ir.projectId, baseProject.id);
  assert.equal(ir.scenes.length, baseProject.scenes.length);
  assert.ok(ir.scenes[0].sceneGraph.length >= 1);

  const roundTripped = productionIrToMotionProject(ir);
  assert.equal(roundTripped.id, baseProject.id);
  assert.equal(roundTripped.width, baseProject.width);
  assert.equal(roundTripped.height, baseProject.height);
  assert.equal(roundTripped.fps, baseProject.fps);
  assert.equal(roundTripped.scenes.length, baseProject.scenes.length);

  assert.throws(() => validateProductionIr({ irVersion: 99, projectId: '' }));
});

test('Scene Graph evaluates hierarchical parent->child transforms deterministically, detects cycles, and propagates to MotionLayers', () => {
  const layer = makeTestLayer({
    id: 'prop-cup',
    name: 'Coffee Cup',
    kind: 'shape',
    x: 0,
    y: 0,
    width: 60,
    height: 60,
    startMs: 0,
    endMs: 4000,
  });

  const nodes: SceneGraphNode[] = [
    {
      id: 'char-root',
      name: 'Character Root',
      parentId: null,
      kind: 'character',
      visible: true,
      startMs: 0,
      endMs: 4000,
      transform: {
        position: { x: 100, y: 200, z: 5 },
        rotationDeg: { x: 0, y: 0, z: 0 },
        scale: { x: 2, y: 2, z: 1 },
      },
      keyframes: [
        { timeMs: 0, position: { x: 100, y: 200, z: 5 }, rotationDeg: { x: 0, y: 0, z: 0 }, easing: 'linear' },
        { timeMs: 2000, position: { x: 300, y: 200, z: 5 }, rotationDeg: { x: 0, y: 0, z: 90 }, easing: 'linear' },
      ],
    },
    {
      id: 'hand-socket',
      name: 'Right Hand',
      parentId: 'char-root',
      kind: 'group',
      socketName: 'right_hand',
      visible: true,
      startMs: 0,
      endMs: 4000,
      transform: {
        position: { x: 20, y: 0, z: 1 },
        rotationDeg: { x: 0, y: 0, z: 0 },
        scale: { x: 1, y: 1, z: 1 },
      },
      keyframes: [],
    },
    {
      id: 'cup-node',
      name: 'Coffee Cup Node',
      parentId: 'hand-socket',
      kind: 'prop',
      layerId: 'prop-cup',
      visible: true,
      startMs: 0,
      endMs: 4000,
      transform: {
        position: { x: 5, y: 0, z: 1 },
        rotationDeg: { x: 0, y: 0, z: 15 },
        scale: { x: 0.5, y: 0.5, z: 1 },
      },
      keyframes: [],
    },
  ];

  assert.equal(validateSceneGraph(nodes).valid, true);

  // At t=0: parent pos=(100,200), scale=2, rot=0 -> hand at (100+40, 200) -> cup at (140+10, 200) = (150, 200)
  const eval0 = evaluateSceneGraphAtTime(nodes, 0);
  const cup0 = eval0.get('cup-node')!;
  assert.ok(Math.abs(cup0.worldPosition.x - 150) < 0.01);
  assert.ok(Math.abs(cup0.worldPosition.y - 200) < 0.01);
  assert.equal(cup0.worldScale.x, 1); // 2 * 1 * 0.5
  assert.equal(cup0.depth, 2);

  // At t=2000: parent pos=(300,200), scale=2, rot=90deg -> local +x (25 * 2 = 50) rotates to +y (0, +50) -> (300, 250)
  const eval2000 = evaluateSceneGraphAtTime(nodes, 2000);
  const cup2000 = eval2000.get('cup-node')!;
  assert.ok(Math.abs(cup2000.worldPosition.x - 300) < 0.01);
  assert.ok(Math.abs(cup2000.worldPosition.y - 250) < 0.01);
  assert.equal(cup2000.worldRotationDeg.z, 105); // 90 + 15

  const updatedLayers = applySceneGraphToMotionLayers([layer], eval2000);
  assert.ok(Math.abs(updatedLayers[0].x - 300) < 0.01);
  assert.ok(Math.abs(updatedLayers[0].y - 250) < 0.01);
  assert.equal(updatedLayers[0].rotation, 105);

  // Cycle detection catches cyclic parent references
  const cyclic: SceneGraphNode[] = [
    { ...nodes[0], parentId: 'hand-socket' },
    nodes[1],
  ];
  const cycleCheck = validateSceneGraph(cyclic);
  assert.equal(cycleCheck.valid, false);
  assert.ok(cycleCheck.errors.some(e => e.includes('Cycle detected')));
});

test('UniversalProductionOrchestrator executes multiple modalities (2D, 3D, mixed-media) and supports drop-in custom plugins without orchestrator edits', async () => {
  const registry = createDefaultModalityRegistry();
  const supported = registry.listSupportedModalities();
  for (const mod of ['native-2d', 'native-3d', 'procedural', 'ai-image', 'ai-video', 'live-action', 'mixed-media', 'audio-led'] as const) {
    assert.ok(supported.includes(mod), `Expected modality ${mod} to be registered`);
  }

  const baseProject = createMotionProjectByPreset('geo');
  const baseIr = motionProjectToProductionIr(baseProject);
  const scene2d = { ...baseIr.scenes[0], id: 'sc-2d', name: 'Intro 2D', modality: 'native-2d' as const };
  const scene3d = {
    ...baseIr.scenes[0],
    id: 'sc-3d',
    name: 'Product 3D',
    modality: 'native-3d' as const,
    lighting: { preset: 'studio', exposure: 1.1, colorTemperatureK: 5600, contactShadows: true, ambientIntensity: 0.7 },
    layers: [
      makeTestLayer({ id: 'obj-1', name: 'Hero 3D', kind: 'object-3d', threeConfig: { primitive: 'globe' } }) as unknown as typeof baseIr.scenes[0]['layers'][0],
    ],
  };
  const sceneMixed = { ...baseIr.scenes[0], id: 'sc-mixed', name: 'Mixed Media', modality: 'mixed-media' as const };

  const multiIr = { ...baseIr, scenes: [scene2d, scene3d, sceneMixed] };
  const orchestrator = new UniversalProductionOrchestrator(registry);
  const progressEvents: string[] = [];

  const result = await orchestrator.executeProduction(multiIr, {
    onProgress: ev => progressEvents.push(`${ev.sceneId}:${ev.percent}`),
  });

  assert.equal(result.artifacts.length, 3);
  assert.equal(result.pluginAssignments['sc-2d'], 'native-2d-canvas');
  assert.equal(result.pluginAssignments['sc-3d'], 'native-3d-three');
  assert.equal(result.pluginAssignments['sc-mixed'], 'mixed-media-compositor');
  assert.ok(progressEvents.length >= 4);

  // Prove a custom high-priority plugin executes through the exact same orchestrator with zero orchestrator changes
  let cleanupCalled = false;
  const customPlugin: ProductionRendererPlugin = {
    id: 'custom-ai-video-plugin',
    displayName: 'Custom AI Video Plugin',
    supportedModalities: ['ai-video'],
    capabilities: {
      supports3D: false,
      supportsLighting: false,
      supportsCharacterRigging: false,
      supportsGenerativeMedia: true,
      supportsAudioLed: false,
      deterministic: true,
      supportsHeadlessServer: true,
      maxWidth: 3840,
      maxHeight: 2160,
      estimatedCostPerSecondUsd: 0.05,
      priority: 999,
    },
    validateInput: () => ({ valid: true, errors: [] }),
    async execute(ctx: ModalityExecutionContext): Promise<RenderedSceneArtifact> {
      return {
        sceneId: ctx.scene.id,
        pluginId: 'custom-ai-video-plugin',
        modality: ctx.scene.modality,
        frameCount: ctx.timeSamplesMs.length,
        resolvedLayersByTimeMs: ctx.timeSamplesMs.map(timeMs => ({ timeMs, layers: [] })),
        warnings: [],
        provenance: {
          id: `prov-custom-${ctx.scene.id}`,
          stage: 'scene-render',
          actor: 'custom-ai-video-plugin',
          timestamp: new Date().toISOString(),
          summary: 'Executed custom drop-in plugin.',
        },
        retryable: true,
      };
    },
    cleanup() {
      cleanupCalled = true;
    },
  };

  registry.registerPlugin(customPlugin);
  const aiVideoIr = {
    ...baseIr,
    scenes: [{ ...baseIr.scenes[0], id: 'sc-aivid', name: 'AI Shot', modality: 'ai-video' as const }],
  };
  const customResult = await orchestrator.executeProduction(aiVideoIr);
  assert.equal(customResult.pluginAssignments['sc-aivid'], 'custom-ai-video-plugin');
  assert.equal(cleanupCalled, true);
});
