import type { MotionCameraState, MotionScene, MotionSceneEffects, MotionThreeLightingPreset } from './motionTypes';

export type MotionSceneCompositionId =
  | 'studio-product'
  | 'documentary-archive'
  | 'scientific-clinical'
  | 'cinematic-night';

export interface MotionSceneCompositionPreset {
  id: MotionSceneCompositionId;
  label: string;
  description: string;
  background: MotionScene['background'];
  effects: MotionSceneEffects;
  camera: Partial<MotionCameraState>;
  lightingPreset: MotionThreeLightingPreset;
}

const CAMERA_DEFAULTS = {
  x: 0, y: 0, zoom: 1, rotation: 0,
  posX: 0, posY: 4.5, posZ: 7.5,
  targetX: 0, targetY: 0, targetZ: 0, fov: 42,
} satisfies Omit<MotionCameraState, 'tracks'>;

export const MOTION_SCENE_COMPOSITIONS: Readonly<Record<MotionSceneCompositionId, MotionSceneCompositionPreset>> = {
  'studio-product': {
    id: 'studio-product',
    label: 'Studio Product',
    description: 'Clean product stage with restrained contrast and centered framing.',
    background: { kind: 'studio-backdrop', color: '#e8edf2', secondaryColor: '#b8c5d2', grain: 0.04 },
    effects: { colorGrade: 'editorial', vignette: 0.12, textureOverlay: 'none' },
    camera: { zoom: 1.04, posX: 0, posY: 3.4, posZ: 6.8, fov: 38 },
    lightingPreset: 'soft-product',
  },
  'documentary-archive': {
    id: 'documentary-archive',
    label: 'Documentary Archive',
    description: 'Warm archival paper treatment with a measured documentary camera.',
    background: { kind: 'paper', color: '#e9e1d2', secondaryColor: '#cfc2ad', grain: 0.34 },
    effects: { colorGrade: 'archival', vignette: 0.22, textureOverlay: 'film-dust' },
    camera: { zoom: 1, posX: 0, posY: 4.2, posZ: 8.2, fov: 42 },
    lightingPreset: 'editorial-warm',
  },
  'scientific-clinical': {
    id: 'scientific-clinical',
    label: 'Scientific Clinical',
    description: 'Bright clinical field with neutral grading and precise framing.',
    background: { kind: 'clean-white', color: '#f7fafc', secondaryColor: '#dbeafe', grain: 0 },
    effects: { colorGrade: 'none', vignette: 0.04, textureOverlay: 'none' },
    camera: { zoom: 1.02, posX: 0, posY: 3.8, posZ: 7.2, fov: 40 },
    lightingPreset: 'scientific-clinical',
  },
  'cinematic-night': {
    id: 'cinematic-night',
    label: 'Cinematic Night',
    description: 'Deep nocturnal stage with cinematic grade and widescreen emphasis.',
    background: { kind: 'noir-stage', color: '#080f1d', secondaryColor: '#172b45', grain: 0.08 },
    effects: { colorGrade: 'cinematic', vignette: 0.48, letterbox: true, textureOverlay: 'none' },
    camera: { zoom: 1.06, posX: 0, posY: 4.8, posZ: 9.4, fov: 36 },
    lightingPreset: 'dramatic-noir',
  },
};

export function applyMotionSceneComposition(
  scene: MotionScene,
  compositionId: MotionSceneCompositionId,
): MotionScene {
  const preset = MOTION_SCENE_COMPOSITIONS[compositionId];
  return {
    ...scene,
    background: { ...preset.background },
    effects: { ...preset.effects },
    camera: { ...CAMERA_DEFAULTS, ...scene.camera, ...preset.camera, tracks: [...scene.camera.tracks] },
    layers: scene.layers.map(layer => layer.threeConfig
      ? { ...layer, threeConfig: { ...layer.threeConfig, lightingPreset: preset.lightingPreset } }
      : layer),
  };
}

/** Apply the named visual composition to every scene while preserving layer identity and camera tracks. */
export function applyMotionCompositionToProject(
  project: import('./motionTypes').MotionProject,
  compositionId: MotionSceneCompositionId,
): import('./motionTypes').MotionProject {
  return {
    ...project,
    scenes: project.scenes.map(scene => applyMotionSceneComposition(scene, compositionId)),
  };
}

export function listMotionSceneCompositions(): MotionSceneCompositionPreset[] {
  return Object.values(MOTION_SCENE_COMPOSITIONS).map(preset => ({
    ...preset,
    background: { ...preset.background },
    effects: { ...preset.effects },
    camera: { ...preset.camera },
  }));
}
