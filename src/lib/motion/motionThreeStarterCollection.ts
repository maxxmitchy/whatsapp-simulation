import {
  MOTION_ASSET_REGISTRY,
  type MotionAssetDescriptor,
} from './assetRegistry';
import type { MotionLayer, MotionThreeLightingPreset, MotionThreePrimitive } from './motionTypes';

export interface MotionThreeStarterAsset {
  id: MotionThreePrimitive;
  title: string;
  description: string;
  collection: 'product' | 'science' | 'geography' | 'architecture' | 'industry' | 'abstract';
  recommendedLighting: MotionThreeLightingPreset;
  recommendedFraming: 'auto' | 'portrait' | 'landscape' | 'close-up' | 'wide';
}

export const MOTION_THREE_STARTER_COLLECTION: readonly MotionThreeStarterAsset[] = [
  { id: 'product-phone', title: 'Product Phone', description: 'A clean device hero asset for product explainers and launch visuals.', collection: 'product', recommendedLighting: 'soft-product', recommendedFraming: 'portrait' },
  { id: 'product-headphones-over-ear', title: 'Over-Ear Headphones', description: 'Dedicated headphone model for product showcases and turntable scenes.', collection: 'product', recommendedLighting: 'soft-product', recommendedFraming: 'landscape' },
  { id: 'product-box', title: 'Product Box', description: 'Packaging primitive for commerce, unboxing and product composition.', collection: 'product', recommendedLighting: 'soft-product', recommendedFraming: 'portrait' },
  { id: 'camera-lens', title: 'Camera Lens', description: 'Optical product asset for photography and technology stories.', collection: 'product', recommendedLighting: 'studio', recommendedFraming: 'close-up' },
  { id: 'medical-molecule', title: 'Medical Molecule', description: 'Molecular visual for scientific and healthcare education.', collection: 'science', recommendedLighting: 'scientific-clinical', recommendedFraming: 'close-up' },
  { id: 'silicon-wafer', title: 'Silicon Wafer', description: 'Semiconductor visual for computing and manufacturing explainers.', collection: 'science', recommendedLighting: 'cool-tech', recommendedFraming: 'close-up' },
  { id: 'globe', title: 'Globe', description: 'Global context asset for geographic and international stories.', collection: 'geography', recommendedLighting: 'architectural-daylight', recommendedFraming: 'wide' },
  { id: 'terrain-map', title: 'Terrain Map', description: 'Relief terrain for location, route and geographic storytelling.', collection: 'geography', recommendedLighting: 'architectural-daylight', recommendedFraming: 'wide' },
  { id: 'architectural-monument', title: 'Architectural Monument', description: 'Built-environment asset for history and place-based explainers.', collection: 'architecture', recommendedLighting: 'architectural-daylight', recommendedFraming: 'wide' },
  { id: 'industrial-turbine', title: 'Industrial Turbine', description: 'Engineering machinery asset for industrial and energy stories.', collection: 'industry', recommendedLighting: 'industrial-hard', recommendedFraming: 'landscape' },
  { id: 'orbital-satellite', title: 'Orbital Satellite', description: 'Space infrastructure asset for science and technology stories.', collection: 'science', recommendedLighting: 'cool-tech', recommendedFraming: 'wide' },
  { id: 'prism', title: 'Geometric Prism', description: 'Light and geometry primitive for abstract educational visuals.', collection: 'abstract', recommendedLighting: 'dramatic-noir', recommendedFraming: 'close-up' },
];

/** Return starter assets only when their renderer descriptor is production-available. */
export function getAvailableMotionThreeStarterAssets(): Array<MotionThreeStarterAsset & { descriptor: MotionAssetDescriptor }> {
  return MOTION_THREE_STARTER_COLLECTION.flatMap(asset => {
    const descriptor = MOTION_ASSET_REGISTRY.find(item => item.id === asset.id && item.domain === '3d');
    return descriptor?.status === 'available' ? [{ ...asset, descriptor }] : [];
  });
}

/** AI intake may select only assets explicitly cleared by the canonical registry. */
export function getAiSelectableMotionThreeStarterAssets(): Array<MotionThreeStarterAsset & { descriptor: MotionAssetDescriptor }> {
  return getAvailableMotionThreeStarterAssets().filter(item => item.descriptor.aiSelectable);
}

export function getMotionThreeStarterAsset(id: string): MotionThreeStarterAsset | undefined {
  return MOTION_THREE_STARTER_COLLECTION.find(asset => asset.id === id);
}


/** Resolve only renderer-available starter assets before applying editor recommendations. */
export function getAvailableMotionThreeStarterAsset(id: string): MotionThreeStarterAsset | undefined {
  return getAvailableMotionThreeStarterAssets().find(asset => asset.id === id);
}


/** Apply curated starter defaults without discarding unrelated or user-authored 3D settings. */
export function applyMotionThreeStarterRecommendations(
  config: NonNullable<MotionLayer['threeConfig']>,
  primitive: MotionThreePrimitive,
): NonNullable<MotionLayer['threeConfig']> {
  const starter = getAvailableMotionThreeStarterAsset(primitive);
  if (!starter) return { ...config, primitive };
  return {
    ...config,
    primitive,
    lightingPreset: starter.recommendedLighting,
    camera: {
      ...config.camera,
      framingPreset: starter.recommendedFraming,
    },
  };
}
