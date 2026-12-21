import { sanitizeSvgMarkup } from './motionNativePrimitives';
import { getMotionAssetById } from './assetRegistry';
import { resolveSemanticMotionAsset } from './assetResolver';
import { resolveMotionStyleSpec, type MotionStyleSpec } from './motionStyles';
import { applyMotionPresetToLayer, evaluateLayerAtTime } from './motionTimeline';
import {
  createDefaultCamera,
  createDefaultShadow,
  MotionProjectSchema,
  type AnimationTrack,
  type MotionAspectRatio,
  type MotionCharacterExpression,
  type MotionCharacterPose,
  type MotionEasingType,
  type MotionEnvironmentPreset,
  type MotionIllustrationPreset,
  type MotionKeyframe,
  type MotionLayer,
  type MotionMapPin,
  type MotionMapRegion,
  type MotionMapRoute,
  type MotionParticleStyle,
  type MotionProject,
  type MotionScene,
  type MotionSceneContinuity,
  type MotionSceneSoundCue,
  type MotionThreeAnimationBehavior,
  type MotionThreePrimitive,
  type MotionThreeLightingPreset,
  type MotionTrackProperty,
} from './motionTypes';
import {
  computeSafeExportDimensionsClient,
  type MotionAiScenePlan,
  type MotionAiStoryboard,
  type MotionAiVisualBeat,
  type MotionPacingProfile,
} from './motionAiTypes';
import {
  createKidneyGlomerulusRealismProject,
  createPremiumHeadphoneRealismProject,
} from './motionRealismDemoStories';

const MOTION_THREE_LIGHTING_PRESETS = new Set<MotionThreeLightingPreset>([
  'studio', 'editorial-warm', 'night-radar', 'dramatic-noir', 'cool-tech',
  'architectural-daylight', 'scientific-clinical', 'soft-product',
  'underwater-caustics', 'sunset-nature', 'industrial-hard',
]);

function resolveProductionLightingPreset(value: string | undefined): MotionThreeLightingPreset | undefined {
  return value && MOTION_THREE_LIGHTING_PRESETS.has(value as MotionThreeLightingPreset)
    ? value as MotionThreeLightingPreset
    : undefined;
}

const MOTION_PARTICLE_STYLES = new Set<MotionParticleStyle>([
  'rain', 'cash-bills', 'dust', 'data-nodes', 'parachutes', 'snow', 'dust-motes',
…[1 chars truncated — re-run with head/grep/tail for full output]…
lan.particleSignature || previous.particleSignature,
      heroObjectId: plan.heroObjectId || previous.heroObjectId,
      worldState: plan.worldState || previous.worldState,
      continuity: plan.continuity?.preserveFromPreviousScene
        ? ({
            ...previous.continuity,
            ...plan.continuity,
            characterStates: [
              ...(previous.continuity?.characterStates ?? []).filter(oldState =>
                !(plan.continuity?.characterStates ?? []).some(nextState => nextState.characterId === oldState.characterId)),
              ...(plan.continuity.characterStates ?? []),
            ],
            objectStates: [
              ...(previous.continuity?.objectStates ?? []).filter(oldState =>
                !(plan.continuity?.objectStates ?? []).some(nextState => nextState.objectId === oldState.objectId)),
              ...(plan.continuity.objectStates ?? []),
            ],
            worldStateId: plan.continuity.worldStateId || previous.continuity?.worldStateId,
            preserveFromPreviousScene: true,
          } as MotionSceneContinuity)
        : plan.continuity as MotionSceneContinuity | undefined,
    };
  });

  const scenes: MotionScene[] = resolvedScenePlans.map((plan, idx) => {
    const rawTransition =
      idx === 0
        ? 'none'
        : plan.transition && plan.transition !== 'none'
          ? plan.transition
          : style.transitions[idx % style.transitions.length] || 'fade';

    // Deliberate scene-to-scene visual contrast & Production Bible palette integration
    // (mirrors Geographic Explainer & Paper-Cutout Documentary tonal rhythm instead of 5 identical navy backdrops!)
    const biblePalette = storyboard.productionBible.palette.filter(c => /^#[0-9a-fA-F]{6}$/.test(c));
    const brightBibleAccents = biblePalette.filter(hex => {
      const r = parseInt(hex.slice(1, 3), 16) / 255;
      const g = parseInt(hex.slice(3, 5), 16) / 255;
      const b = parseInt(hex.slice(5, 7), 16) / 255;
      const lum = 0.299 * r + 0.587 * g + 0.114 * b;
      const sat = Math.max(r, g, b) - Math.min(r, g, b);
      return lum >= 0.32 && sat >= 0.18;
    });
    const accentOverride = brightBibleAccents[0] || style.palette.accent;
    const secondaryOverride = brightBibleAccents[1] || style.palette.accentSecondary;
    const baseStyleWithBible: MotionStyleSpec = {
      ...style,
      palette: {
        ...style.palette,
        accent: accentOverride,
        accentSecondary: secondaryOverride,
      },
    };

    const useDiagramCanvas =
      plan.visualModality === 'data-visualization' ||
      (plan.visualModality === 'scientific-visualization' && plan.archetype === 'cutaway-cross-section') ||
      (style.id === 'cinematic-illustrated-realism' &&
        (plan.archetype === 'comparison-split' || plan.archetype === 'data-telemetry'));
    const useEditorialEvidenceBoard =
      (plan.archetype === 'comparison-split' || plan.archetype === 'character-explainer') &&
      Boolean(plan.evidenceCards?.length);
    const useEditorialTelemetryContrast =
      plan.archetype === 'data-telemetry' && style.id !== 'minimal-object-studio' && style.id !== 'paper-cutout-documentary';
    const useOrbitalAtlasStage =
      plan.archetype === 'map-corridor' || (plan.archetype === 'hero-hook' && plan.use3DVisual === 'globe-3d');

    const sceneStyle: MotionStyleSpec = useDiagramCanvas
      ? {
          ...baseStyleWithBible,
          backgroundKind: 'clean-white',
          palette: {
            ...baseStyleWithBible.palette,
            bgPrimary: '#ffffff',
            bgSecondary: '#f1f5f9',
            textPrimary: '#0f172a',
            textMuted: '#475569',
          },
          colorGrade: 'none',
          vignette: 0.04,
          particleStyle: null,
        }
      : useEditorialEvidenceBoard
        ? {
            ...baseStyleWithBible,
            backgroundKind: 'paper',
            palette: {
              ...baseStyleWithBible.palette,
              bgPrimary: '#ede4d3',
              bgSecondary: '#d8cab2',
              textPrimary: '#1c1917',
              textMuted: '#57534e',
            },
            colorGrade: 'archival',
            vignette: 0.22,
            particleStyle: 'film-dust',
          }
        : useEditorialTelemetryContrast
          ? {
              ...baseStyleWithBible,
              backgroundKind: idx % 2 === 0 ? 'editorial-red' : 'cross-section',
              palette: {
                ...baseStyleWithBible.palette,
                bgPrimary: idx % 2 === 0 ? '#5c1420' : '#111d2e',
                bgSecondary: idx % 2 === 0 ? '#24070d' : '#060c17',
              },
              vignette: 0.34,
            }
          : useOrbitalAtlasStage
            ? {
                ...baseStyleWithBible,
                backgroundKind: 'dark-atlas',
                palette: {
                  ...baseStyleWithBible.palette,
                  bgPrimary: '#081426',
                  bgSecondary: '#030812',
                },
                vignette: 0.26,
              }
            : baseStyleWithBible;

    const beats = ensureSceneBeats(plan, idx, pacingProfile);
    const layers = buildSceneLayers(plan, beats, idx, storyboard.scenes.length, storyboard, sceneStyle, W, H);
    const camera = createDefaultCamera();
    camera.tracks = buildBeatCameraTracks(beats, plan.durationMs, isVertical, sceneStyle, idx);

    const mapSfxToCueKind = (
      sfx: NonNullable<MotionAiVisualBeat['sfxCue']>,
    ): MotionSceneSoundCue['kind'] => {
      switch (sfx) {
        case 'whoosh':
        case 'paper-flip':
          return 'whoosh';
        case 'stamp-thud':
          return 'stamp';
        case 'bass-hit':
          return 'impact';
        case 'typewriter':
          return 'click';
        case 'radar-ping':
        case 'chime':
          return 'ping';
        case 'ambient-swell':
        default:
          return 'ambience';
      }
    };

    const soundCues: MotionSceneSoundCue[] = beats
      .filter(b => b.sfxCue)
      .map(b => ({
        timeMs: b.startOffsetMs,
        kind: mapSfxToCueKind(b.sfxCue!),
        label: b.visualEvent.slice(0, 64),
      }));

    const beatNotes = beats
      .map((b, bi) => `  B${bi + 1} (${(b.startOffsetMs / 1000).toFixed(1)}s · ${b.shotType}/${b.cameraAction}): ${b.visualEvent}`)
      .join('\n');

    return {
      id: `scene-${idx + 1}-${plan.id.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 20) || 'beat'}`,
      name: plan.title.slice(0, 110),
      durationMs: Math.max(3000, Math.min(60_000, Math.round(plan.durationMs))),
      background: {
        kind: sceneStyle.backgroundKind,
        color: sceneStyle.palette.bgPrimary,
        secondaryColor: sceneStyle.palette.bgSecondary,
        grain: sceneStyle.grain,
      },
      effects: {
        colorGrade: sceneStyle.colorGrade,
        vignette: sceneStyle.vignette,
        letterbox: sceneStyle.letterbox,
        textureOverlay: sceneStyle.textureOverlay,
      },
      transition: rawTransition,
      transitionDurationMs: idx === 0 ? 0 : style.pacing === 'brisk' ? 400 : 620,
      camera: {
        ...camera,
        ...(beats.find(beat => beat.cameraProjection)?.cameraProjection
          ? {
              projection: {
                type: beats.find(beat => beat.cameraProjection)!.cameraProjection!,
                ...(beats.find(beat => beat.orthographicScale)?.orthographicScale !== undefined
                  ? { orthographicScale: beats.find(beat => beat.orthographicScale)!.orthographicScale }
                  : {}),
              },
            }
          : {}),
      },
      layers,
      soundCues,
      productionDirection: {
        ...(plan.locationId ? { locationId: plan.locationId } : {}),
        ...(typeof plan.continuesLocationFromPrev === 'boolean' ? { continuesLocationFromPrev: plan.continuesLocationFromPrev } : {}),
        ...(plan.heroObjectId ? { heroObjectId: plan.heroObjectId } : {}),
        ...(plan.lightingPreset ? { lightingPreset: plan.lightingPreset } : {}),
        ...(plan.compositionLayout ? { compositionLayout: plan.compositionLayout } : {}),
        ...(plan.particleSignature ? { particleSignature: plan.particleSignature } : {}),
        ...(plan.requiredSubjects?.length ? { requiredSubjects: plan.requiredSubjects } : {}),
        ...(plan.environmentSpec ? { environmentSpec: plan.environmentSpec } : {}),
        ...(plan.visualAcceptance ? { visualAcceptance: plan.visualAcceptance } : {}),
        ...(plan.continuity ? { continuity: plan.continuity as unknown as MotionSceneContinuity } : {}),
        ...(plan.worldState ? { worldState: plan.worldState } : {}),
        shots: beats.map((beat, beatIndex) => ({
          id: beat.id || `scene-${idx + 1}-shot-${beatIndex + 1}`,
          startMs: beat.startOffsetMs,
          durationMs: beat.durationMs,
          framing: beat.shotType,
          ...(beat.lensMm !== undefined ? { lensMm: beat.lensMm } : {}),
          ...(beat.cameraAngle ? { cameraAngle: beat.cameraAngle } : {}),
          ...(beat.cameraHeight ? { cameraHeight: beat.cameraHeight } : {}),
          movement: ({
            'push-in': 'push-in',
            'pull-out': 'pull-out',
            'pan-left': 'pan-left',
            'pan-right': 'pan-right',
            'reframe-up': 'tilt-up',
            'reframe-down': 'tilt-down',
            'punch-in': 'push-in',
            settle: 'static',
          } as const)[beat.cameraAction],
          ...(beat.movementSpeed ? { movementSpeed: beat.movementSpeed } : {}),
          ...(beat.focusTarget || beat.subjectFocus ? { focusTarget: (beat.focusTarget || beat.subjectFocus)!.slice(0, 120) } : {}),
          ...(beat.cameraProjection ? { projection: beat.cameraProjection } : {}),
          ...(beat.orthographicScale !== undefined ? { orthographicScale: beat.orthographicScale } : {}),
          ...(beat.assetInstructions?.length ? { assetInstructions: beat.assetInstructions } : {}),
        })),
      },
      notes: `Narration: ${plan.narration}\nVisual Direction: ${plan.visualDirection}\nVisual Beats:\n${beatNotes}`.slice(0, 2400),
    };
  });

  const fullScript = storyboard.scenes
    .map((s, i) => `[Scene ${i + 1}: ${s.title}]\n${s.narration}`)
    .join('\n\n');

  // Preserve narration as provider-neutral, scene-aligned timeline data. This is a
  // synthesis brief, not a fabricated audio asset or an implicit TTS provider choice.
  let narrationCursorMs = 0;
  const narrationSegments = storyboard.scenes.map((sourceScene, sceneIdx) => {
    const compiledScene = scenes[sceneIdx];
    const segment = {
      sceneId: compiledScene.id,
      startMs: narrationCursorMs,
      durationMs: compiledScene.durationMs,
      text: sourceScene.narration.trim(),
      language: storyboard.language,
    };
    narrationCursorMs += compiledScene.durationMs;
    return segment;
  });

  const rawProject: MotionProject = {
    id: options.projectId || `motion-ai-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    title: storyboard.title.slice(0, 118),
    schemaVersion: 1,
    createdAt: now,
    updatedAt: now,
    revision: 1,
    aspectRatio: storyboard.aspectRatio,
    width: W,
    height: H,
    fps: storyboard.fps,
    scenes,
    assets: [],
    audioTracks: [],
    worldStates: Array.from(new Map(
      scenes.flatMap(scene => {
        const worldState = scene.productionDirection?.worldState;
        return worldState ? [[worldState.id, worldState] as const] : [];
      }),
    ).values()),
    templateId: storyboard.sourceStoryId ? `story-${storyboard.sourceStoryId}` : 'ai-generated',
    aiMeta: {
      prompt: options.prompt,
      primaryStyleId: storyboard.primaryStyleId,
      secondaryStyleId: storyboard.secondaryStyleId,
      blendWeight: storyboard.blendWeight,
      customStylePrompt: storyboard.customStylePrompt,
      styleName: storyboard.resolvedStyleName || style.name,
      language: storyboard.language,
      narrationScript: fullScript.slice(0, 24_000),
      narrationSegments,
      sourceStoryId: storyboard.sourceStoryId,
      sourceAccuracyNote: storyboard.sourceAccuracyNote,
      modelUsed: options.modelUsed || 'native-compiler',
      generatedAt: now,
      productionBible: {
        palette: storyboard.productionBible.palette,
        lighting: storyboard.productionBible.lighting,
        cameraMotif: storyboard.productionBible.cameraMotif,
        characters: storyboard.productionBible.characters,
      },
    },
  };

  return validateAndNormalizeMotionProject(rawProject);
}

/**
 * Recompiles any storyboard cleanly for an independent target format (e.g., 9:16 portrait vs 16:9 widescreen)
 * with native cinematography, layout hierarchy, and safe export dimensions — never cropped/stretched.
 */
export function recompileStoryboardForAspectRatio(
  storyboard: MotionAiStoryboard,
  targetAspectRatio: Exclude<MotionAspectRatio, 'custom'>,
  options: {
    projectId?: string;
    prompt?: string;
    modelUsed?: string;
    styleIntensity?: number;
  } = {},
): { project: MotionProject; warnings: string[] } {
  const totalSec = Math.max(15, Math.round(storyboard.scenes.reduce((s, sc) => s + sc.durationMs, 0) / 1000));
  const dims = computeSafeExportDimensionsClient({
    durationSec: totalSec,
    aspectRatio: targetAspectRatio,
    fps: storyboard.fps,
  });
  const adapted: MotionAiStoryboard = {
    ...storyboard,
    aspectRatio: targetAspectRatio,
    width: dims.width,
    height: dims.height,
    fps: dims.fps,
  };
  return compileStoryboardToMotionProject(adapted, options);
}

/**
 * Quality & Validation Gate: validates project JSON against MotionProjectSchema,
 * enforces safe areas, strips unsafe SVG/blob URLs, and verifies export safety budget.
 */
function normalizeEasingLiteral(raw: unknown): 'linear' | 'ease-in' | 'ease-out' | 'ease-in-out' | 'cubic-bezier' | 'spring' | 'stepped' {
  if (raw === 'easeIn') return 'ease-in';
  if (raw === 'easeOut') return 'ease-out';
  if (raw === 'easeInOut') return 'ease-in-out';
  if (
    raw === 'linear' ||
    raw === 'ease-in' ||
    raw === 'ease-out' ||
    raw === 'ease-in-out' ||
    raw === 'cubic-bezier' ||
    raw === 'spring' ||
    raw === 'stepped'
  ) {
    return raw;
  }
  return 'ease-out';
}

export function validateAndNormalizeMotionProject(
  project: MotionProject,
): { project: MotionProject; warnings: string[] } {
  const warnings: string[] = [];
  const safeScenes = project.scenes.map((scene, sIdx) => {
    const dur = Math.max(500, Math.min(120_000, Math.round(scene.durationMs)));
    const safeCamTracks = (scene.camera?.tracks ?? []).map((tr, tIdx) => ({
      ...tr,
      id: tr.id || `cam-tr-${sIdx}-${tIdx}-${tr.property}`,
      keyframes: (tr.keyframes ?? []).map((kf, kIdx) => ({
        ...kf,
        id: kf.id || `cam-kf-${sIdx}-${tIdx}-${kIdx}`,
        easing: normalizeEasingLiteral(kf.easing),
      })),
    }));
    const safeLayers = scene.layers.map((layer, lIdx) => {
      const safePose =
        layer.characterConfig?.pose &&
        ['idle', 'walk', 'point', 'present', 'inspect', 'alert', 'sit', 'run', 'carry', 'collaborate', 'react', 'celebrate', 'worry', 'relieved', 'determined', 'hand-over', 'interact'].includes(layer.characterConfig.pose)
          ? layer.characterConfig.pose
          : 'present';
      const safeTracks = (layer.tracks ?? []).map((tr, tIdx) => ({
        ...tr,
        id: tr.id || `tr-${sIdx}-${lIdx}-${tIdx}-${tr.property}`,
        keyframes: (tr.keyframes ?? []).map((kf, kIdx) => ({
          ...kf,
          id: kf.id || `kf-${sIdx}-${lIdx}-${tIdx}-${kIdx}`,
          easing: normalizeEasingLiteral(kf.easing),
        })),
      }));
      const next: MotionLayer = {
        ...layer,
        startMs: Math.max(0, Math.min(dur - 100, layer.startMs)),
        endMs: Math.max(Math.min(dur, layer.startMs + 200), Math.min(dur, layer.endMs)),
        width: Math.max(1, layer.width),
        height: Math.max(1, layer.height),
        opacity: Math.max(0, Math.min(1, layer.opacity)),
        borderRadius: Math.max(0, Math.min(500, layer.borderRadius)),
        tracks: safeTracks,
        ...(layer.characterConfig ? { characterConfig: { ...layer.characterConfig, pose: safePose } } : {}),
      };
      if (next.kind === 'svg' && next.svgConfig?.svgMarkup) {
        const clean = sanitizeSvgMarkup(next.svgConfig.svgMarkup);
        if (!clean) {
          warnings.push(`Removed invalid SVG markup on layer "${next.name}".`);
          next.svgConfig = undefined;
        } else {
          next.svgConfig = { svgMarkup: clean };
        }
      }
      if (next.mediaConfig?.src?.startsWith('blob:') && !next.mediaConfig.objectKey) {
        warnings.push(`Cleared unresolvable blob URL on layer "${next.name}".`);
        next.mediaConfig = { ...next.mediaConfig, src: undefined };
      }
      return next;
    });
    return {
      ...scene,
      durationMs: dur,
      camera: { ...scene.camera, tracks: safeCamTracks },
      layers: safeLayers,
    };
  });

  const normalized: MotionProject = {
    ...project,
    scenes: safeScenes,
  };

  // Verify export pixel budget headroom (warn if > 90%)
  const totalDurationMs = normalized.scenes.reduce((sum, s) => sum + s.durationMs, 0);
  const totalFrames = Math.ceil((totalDurationMs / 1000) * normalized.fps);
  const maxPixels = 1920 * 1080 * 3600;
  const pixelRatio = (normalized.width * normalized.height * totalFrames) / maxPixels;
  if (pixelRatio > 0.9) {
    warnings.push(
      `Project export pixel load is ${Math.round(pixelRatio * 100)}% of the server ceiling; consider 720p or 24fps for faster MP4 rendering.`,
    );
  }

  const parsed = MotionProjectSchema.safeParse(normalized);
  if (!parsed.success) {
    const issueSummary = parsed.error.issues.slice(0, 3).map(i => `${i.path.join('.')}: ${i.message}`).join('; ');
    throw new Error(`MOTION_QUALITY_GATE_FAILED: ${issueSummary}`);
  }

  return { project: parsed.data as unknown as MotionProject, warnings };
}
