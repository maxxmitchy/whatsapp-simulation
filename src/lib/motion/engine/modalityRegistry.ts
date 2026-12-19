import type { MotionLayer, MotionScene } from '../motionTypes';
import type { ProductionIr, ProductionModality, ProductionSceneIr, ProvenanceEntry } from './productionIr';
import { applySceneGraphToMotionLayers, evaluateSceneGraphAtTime, validateSceneGraph } from './sceneGraph';

export interface RendererCapabilities {
  supports3D: boolean;
  supportsLighting: boolean;
  supportsCharacterRigging: boolean;
  supportsGenerativeMedia: boolean;
  supportsAudioLed: boolean;
  deterministic: boolean;
  supportsHeadlessServer: boolean;
  maxWidth: number;
  maxHeight: number;
  estimatedCostPerSecondUsd: number;
  priority: number;
}

export interface ModalityExecutionContext {
  ir: ProductionIr;
  scene: ProductionSceneIr;
  timeSamplesMs: number[];
  signal?: AbortSignal;
  onProgress?: (progress: { sceneId: string; percent: number; message: string }) => void;
}

export interface RenderedSceneArtifact {
  sceneId: string;
  pluginId: string;
  modality: ProductionModality;
  frameCount: number;
  resolvedLayersByTimeMs: Array<{ timeMs: number; layers: MotionLayer[] }>;
  warnings: string[];
  provenance: ProvenanceEntry;
  retryable: boolean;
}

export interface ProductionRendererPlugin {
  readonly id: string;
  readonly displayName: string;
  readonly supportedModalities: ReadonlyArray<ProductionModality>;
  readonly capabilities: RendererCapabilities;
  validateInput(ctx: ModalityExecutionContext): { valid: boolean; errors: string[] };
  execute(ctx: ModalityExecutionContext): Promise<RenderedSceneArtifact>;
  cleanup?(): Promise<void> | void;
}

export interface ModalitySelectionRequirements {
  modality: ProductionModality;
  require3D?: boolean;
  requireLighting?: boolean;
  requireDeterministic?: boolean;
  requireHeadlessServer?: boolean;
  width?: number;
  height?: number;
  preferredPluginId?: string;
}

export class ModalityRegistry {
  private readonly plugins = new Map<string, ProductionRendererPlugin>();

  constructor(initialPlugins?: ProductionRendererPlugin[]) {
    for (const plugin of initialPlugins ?? []) {
      this.registerPlugin(plugin);
    }
  }

  registerPlugin(plugin: ProductionRendererPlugin): void {
    if (!plugin.id.trim()) {
      throw new Error('Renderer plugin id must be non-empty.');
    }
    if (plugin.supportedModalities.length === 0) {
      throw new Error(`Renderer plugin "${plugin.id}" must support at least one modality.`);
    }
    this.plugins.set(plugin.id, plugin);
  }

  unregisterPlugin(pluginId: string): boolean {
    return this.plugins.delete(pluginId);
  }

  listPlugins(): ProductionRendererPlugin[] {
    return [...this.plugins.values()];
  }

  listSupportedModalities(): ProductionModality[] {
    const set = new Set<ProductionModality>();
    for (const plugin of this.plugins.values()) {
      for (const m of plugin.supportedModalities) set.add(m);
    }
    return [...set];
  }

  /**
   * Capability-driven plugin negotiation: selects the highest-priority registered plugin
   * that satisfies the scene modality and technical requirements.
   */
  selectPlugin(req: ModalitySelectionRequirements): ProductionRendererPlugin {
    if (req.preferredPluginId) {
      const explicit = this.plugins.get(req.preferredPluginId);
      if (explicit && explicit.supportedModalities.includes(req.modality)) {
        return explicit;
      }
    }

    const candidates = [...this.plugins.values()].filter(plugin => {
      if (!plugin.supportedModalities.includes(req.modality)) return false;
      const cap = plugin.capabilities;
      if (req.require3D && !cap.supports3D) return false;
      if (req.requireLighting && !cap.supportsLighting) return false;
      if (req.requireDeterministic && !cap.deterministic) return false;
      if (req.requireHeadlessServer && !cap.supportsHeadlessServer) return false;
      if (req.width && cap.maxWidth < req.width) return false;
      if (req.height && cap.maxHeight < req.height) return false;
      return true;
    });

    if (candidates.length === 0) {
      throw new Error(
        `NO_RENDERER_PLUGIN_FOR_MODALITY: No registered plugin satisfies modality "${req.modality}" with requested constraints.`,
      );
    }

    candidates.sort((a, b) => b.capabilities.priority - a.capabilities.priority);
    return candidates[0];
  }
}

function buildSampledSceneLayers(ctx: ModalityExecutionContext): Array<{ timeMs: number; layers: MotionLayer[] }> {
  const samples = ctx.timeSamplesMs.length > 0 ? ctx.timeSamplesMs : [0];
  return samples.map(timeMs => {
    if (ctx.signal?.aborted) {
      throw new Error('RENDER_CANCELLED');
    }
    const evaluatedNodes = evaluateSceneGraphAtTime(ctx.scene.sceneGraph, timeMs);
    const layers = applySceneGraphToMotionLayers(ctx.scene.layers as unknown as MotionLayer[], evaluatedNodes);
    return { timeMs, layers };
  });
}

export class Native2DCanvasRendererPlugin implements ProductionRendererPlugin {
  readonly id = 'native-2d-canvas';
  readonly displayName = 'Native 2D Canvas & Vector Renderer';
  readonly supportedModalities: ReadonlyArray<ProductionModality> = ['native-2d', 'procedural'];
  readonly capabilities: RendererCapabilities = {
    supports3D: false,
    supportsLighting: false,
    supportsCharacterRigging: true,
    supportsGenerativeMedia: false,
    supportsAudioLed: true,
    deterministic: true,
    supportsHeadlessServer: true,
    maxWidth: 3840,
    maxHeight: 3840,
    estimatedCostPerSecondUsd: 0,
    priority: 80,
  };

  validateInput(ctx: ModalityExecutionContext): { valid: boolean; errors: string[] } {
    const graphCheck = validateSceneGraph(ctx.scene.sceneGraph);
    return { valid: graphCheck.valid, errors: graphCheck.errors };
  }

  async execute(ctx: ModalityExecutionContext): Promise<RenderedSceneArtifact> {
    ctx.onProgress?.({ sceneId: ctx.scene.id, percent: 10, message: 'Evaluating 2D scene graph' });
    const resolvedLayersByTimeMs = buildSampledSceneLayers(ctx);
    ctx.onProgress?.({ sceneId: ctx.scene.id, percent: 100, message: '2D scene evaluation complete' });
    return {
      sceneId: ctx.scene.id,
      pluginId: this.id,
      modality: ctx.scene.modality,
      frameCount: resolvedLayersByTimeMs.length,
      resolvedLayersByTimeMs,
      warnings: [],
      provenance: {
        id: `prov-${this.id}-${ctx.scene.id}`,
        stage: 'scene-render',
        actor: this.id,
        timestamp: new Date().toISOString(),
        summary: `Evaluated ${resolvedLayersByTimeMs.length} 2D frame samples for scene "${ctx.scene.name}".`,
      },
      retryable: false,
    };
  }
}

export class Native3DThreeRendererPlugin implements ProductionRendererPlugin {
  readonly id = 'native-3d-three';
  readonly displayName = 'Native 3D Three.js WebGL Renderer';
  readonly supportedModalities: ReadonlyArray<ProductionModality> = ['native-3d', 'procedural'];
  readonly capabilities: RendererCapabilities = {
    supports3D: true,
    supportsLighting: true,
    supportsCharacterRigging: true,
    supportsGenerativeMedia: false,
    supportsAudioLed: false,
    deterministic: true,
    supportsHeadlessServer: true,
    maxWidth: 3840,
    maxHeight: 3840,
    estimatedCostPerSecondUsd: 0.002,
    priority: 95,
  };

  validateInput(ctx: ModalityExecutionContext): { valid: boolean; errors: string[] } {
    const graphCheck = validateSceneGraph(ctx.scene.sceneGraph);
    const errors = [...graphCheck.errors];
    if (!ctx.scene.lighting) {
      errors.push(`3D scene "${ctx.scene.id}" requires a lighting rig specification.`);
    }
    return { valid: errors.length === 0, errors };
  }

  async execute(ctx: ModalityExecutionContext): Promise<RenderedSceneArtifact> {
    ctx.onProgress?.({ sceneId: ctx.scene.id, percent: 15, message: 'Preparing 3D lighting & scene graph' });
    const resolvedLayersByTimeMs = buildSampledSceneLayers(ctx).map(sample => ({
      timeMs: sample.timeMs,
      layers: sample.layers.map(layer =>
        layer.kind === 'object-3d'
          ? {
              ...layer,
              threeConfig: {
                primitive: layer.threeConfig?.primitive ?? 'globe',
                ...layer.threeConfig,
                lightingPreset:
                  layer.threeConfig?.lightingPreset ??
                  (ctx.scene.lighting.preset as NonNullable<MotionLayer['threeConfig']>['lightingPreset']),
              },
            }
          : layer,
      ),
    }));
    ctx.onProgress?.({ sceneId: ctx.scene.id, percent: 100, message: '3D scene graph resolved' });
    return {
      sceneId: ctx.scene.id,
      pluginId: this.id,
      modality: ctx.scene.modality,
      frameCount: resolvedLayersByTimeMs.length,
      resolvedLayersByTimeMs,
      warnings: [],
      provenance: {
        id: `prov-${this.id}-${ctx.scene.id}`,
        stage: 'scene-render',
        actor: this.id,
        timestamp: new Date().toISOString(),
        summary: `Prepared ${resolvedLayersByTimeMs.length} 3D WebGL frame samples with lighting "${ctx.scene.lighting.preset}".`,
      },
      retryable: true,
    };
  }
}

export class MixedMediaCompositorPlugin implements ProductionRendererPlugin {
  readonly id = 'mixed-media-compositor';
  readonly displayName = 'Mixed-Media, AI-Media & Live-Action Compositor';
  readonly supportedModalities: ReadonlyArray<ProductionModality> = [
    'mixed-media',
    'ai-image',
    'ai-video',
    'live-action',
  ];
  readonly capabilities: RendererCapabilities = {
    supports3D: true,
    supportsLighting: true,
    supportsCharacterRigging: false,
    supportsGenerativeMedia: true,
    supportsAudioLed: true,
    deterministic: true,
    supportsHeadlessServer: true,
    maxWidth: 3840,
    maxHeight: 3840,
    estimatedCostPerSecondUsd: 0.01,
    priority: 90,
  };

  validateInput(ctx: ModalityExecutionContext): { valid: boolean; errors: string[] } {
    const graphCheck = validateSceneGraph(ctx.scene.sceneGraph);
    return { valid: graphCheck.valid, errors: graphCheck.errors };
  }

  async execute(ctx: ModalityExecutionContext): Promise<RenderedSceneArtifact> {
    ctx.onProgress?.({ sceneId: ctx.scene.id, percent: 20, message: 'Compositing mixed-media & generative layers' });
    const resolvedLayersByTimeMs = buildSampledSceneLayers(ctx);
    ctx.onProgress?.({ sceneId: ctx.scene.id, percent: 100, message: 'Mixed-media composition complete' });
    return {
      sceneId: ctx.scene.id,
      pluginId: this.id,
      modality: ctx.scene.modality,
      frameCount: resolvedLayersByTimeMs.length,
      resolvedLayersByTimeMs,
      warnings: [],
      provenance: {
        id: `prov-${this.id}-${ctx.scene.id}`,
        stage: 'scene-render',
        actor: this.id,
        timestamp: new Date().toISOString(),
        summary: `Composited ${resolvedLayersByTimeMs.length} mixed-media frames for modality "${ctx.scene.modality}".`,
      },
      retryable: true,
    };
  }
}

export class AudioLedRendererPlugin implements ProductionRendererPlugin {
  readonly id = 'audio-led-visual';
  readonly displayName = 'Audio-Led & Waveform Visualization Renderer';
  readonly supportedModalities: ReadonlyArray<ProductionModality> = ['audio-led'];
  readonly capabilities: RendererCapabilities = {
    supports3D: false,
    supportsLighting: false,
    supportsCharacterRigging: false,
    supportsGenerativeMedia: false,
    supportsAudioLed: true,
    deterministic: true,
    supportsHeadlessServer: true,
    maxWidth: 3840,
    maxHeight: 3840,
    estimatedCostPerSecondUsd: 0,
    priority: 75,
  };

  validateInput(ctx: ModalityExecutionContext): { valid: boolean; errors: string[] } {
    const hasAudio = ctx.ir.audioTracks.length > 0;
    return hasAudio
      ? { valid: true, errors: [] }
      : { valid: false, errors: [`Audio-led scene "${ctx.scene.id}" requires at least one audioTrack in ProductionIr.`] };
  }

  async execute(ctx: ModalityExecutionContext): Promise<RenderedSceneArtifact> {
    const resolvedLayersByTimeMs = buildSampledSceneLayers(ctx);
    return {
      sceneId: ctx.scene.id,
      pluginId: this.id,
      modality: ctx.scene.modality,
      frameCount: resolvedLayersByTimeMs.length,
      resolvedLayersByTimeMs,
      warnings: [],
      provenance: {
        id: `prov-${this.id}-${ctx.scene.id}`,
        stage: 'scene-render',
        actor: this.id,
        timestamp: new Date().toISOString(),
        summary: `Rendered ${resolvedLayersByTimeMs.length} audio-led samples synchronized to ${ctx.ir.audioTracks.length} track(s).`,
      },
      retryable: false,
    };
  }
}

export function createDefaultModalityRegistry(): ModalityRegistry {
  return new ModalityRegistry([
    new Native2DCanvasRendererPlugin(),
    new Native3DThreeRendererPlugin(),
    new MixedMediaCompositorPlugin(),
    new AudioLedRendererPlugin(),
  ]);
}

export interface UniversalOrchestrationResult {
  projectId: string;
  artifacts: RenderedSceneArtifact[];
  pluginAssignments: Record<string, string>;
  provenance: ProvenanceEntry[];
  updatedScenes: MotionScene[];
}

/**
 * Orchestrates multi-modality execution over a single ProductionIr without hardcoding
 * any renderer implementation — new modalities plug in cleanly via ModalityRegistry.
 */
export class UniversalProductionOrchestrator {
  constructor(private readonly registry: ModalityRegistry = createDefaultModalityRegistry()) {}

  async executeProduction(
    ir: ProductionIr,
    options: {
      sampleTimestampsPerScene?: (scene: ProductionSceneIr) => number[];
      signal?: AbortSignal;
      onProgress?: (progress: { sceneId: string; percent: number; message: string }) => void;
    } = {},
  ): Promise<UniversalOrchestrationResult> {
    const artifacts: RenderedSceneArtifact[] = [];
    const pluginAssignments: Record<string, string> = {};
    const provenance: ProvenanceEntry[] = [...ir.provenance];

    for (const scene of ir.scenes) {
      if (options.signal?.aborted) {
        throw new Error('PRODUCTION_ORCHESTRATION_CANCELLED');
      }
      const plugin = this.registry.selectPlugin({
        modality: scene.modality,
        require3D: scene.modality === 'native-3d',
        requireLighting: scene.modality === 'native-3d',
        requireDeterministic: true,
        width: ir.renderSettings.width,
        height: ir.renderSettings.height,
      });

      const ctx: ModalityExecutionContext = {
        ir,
        scene,
        timeSamplesMs: options.sampleTimestampsPerScene
          ? options.sampleTimestampsPerScene(scene)
          : [0, Math.round(scene.durationMs / 2), scene.durationMs],
        signal: options.signal,
        onProgress: options.onProgress,
      };

      const validation = plugin.validateInput(ctx);
      if (!validation.valid) {
        throw new Error(`PLUGIN_INPUT_INVALID (${plugin.id}): ${validation.errors.join('; ')}`);
      }

      try {
        const artifact = await plugin.execute(ctx);
        artifacts.push(artifact);
        pluginAssignments[scene.id] = plugin.id;
        provenance.push(artifact.provenance);
      } finally {
        await plugin.cleanup?.();
      }
    }

    const updatedScenes: MotionScene[] = ir.scenes.map((scene, idx) => ({
      id: scene.id,
      name: scene.name,
      durationMs: scene.durationMs,
      background: scene.background,
      effects: scene.effects,
      camera: scene.camera as unknown as MotionScene['camera'],
      layers: artifacts[idx]?.resolvedLayersByTimeMs[0]?.layers ?? (scene.layers as unknown as MotionLayer[]),
      transition: scene.transition.type,
      transitionDurationMs: scene.transition.durationMs,
      soundCues: scene.soundCues,
      notes: scene.notes,
    }));

    return {
      projectId: ir.projectId,
      artifacts,
      pluginAssignments,
      provenance,
      updatedScenes,
    };
  }
}
