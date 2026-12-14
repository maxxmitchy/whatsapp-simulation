import type { MotionIllustrationPreset, MotionThreePrimitive } from './motionTypes';
import { ILLUSTRATION_CATALOG } from './motionCutoutLibrary';

export type MotionAssetDomain = '2d' | '3d';
export type MotionAssetCategory =
  | 'people'
  | 'characters'
  | 'animals'
  | 'vehicles'
  | 'architecture'
  | 'nature'
  | 'science'
  | 'everyday-objects'
  | 'historical'
  | 'products'
  | 'geography'
  | 'civic'
  | 'editorial'
  | 'abstract';

export type MotionAssetRenderStrategy = 'canvas-procedural' | 'three-dedicated' | 'three-generic';

export interface MotionAssetDescriptor {
  id: string;
  name: string;
  domain: MotionAssetDomain;
  category: MotionAssetCategory;
  renderStrategy: MotionAssetRenderStrategy;
  tags: readonly string[];
  genres: readonly string[];
  aiSelectable: boolean;
  status: 'available';
}

/**
 * Current renderable inventory only. Planned categories live in MOTION_ASSET_TAXONOMY;
 * they are deliberately not presented as assets until a renderer exists.
 */
export const MOTION_ASSET_TAXONOMY: readonly MotionAssetCategory[] = [
  'people',
  'characters',
  'animals',
  'vehicles',
  'architecture',
  'nature',
  'science',
  'everyday-objects',
  'historical',
  'products',
  'geography',
  'civic',
  'editorial',
  'abstract',
];

const ILLUSTRATION_CATEGORY_MAP: Record<string, MotionAssetCategory> = {
  documentary: 'editorial',
  geography: 'geography',
  scrapbook: 'editorial',
  science: 'science',
  civic: 'civic',
};

const ILLUSTRATION_TAGS: Record<MotionIllustrationPreset, readonly string[]> = {
  'jet-727': ['aircraft', 'aviation', 'transport'],
  'control-tower': ['airport', 'aviation', 'building'],
  briefcase: ['business', 'personal-object'],
  'cash-stack': ['money', 'finance'],
  parachute: ['aviation', 'rescue', 'equipment'],
  'storm-cloud': ['weather', 'atmosphere'],
  'wafer-chip': ['semiconductor', 'technology', 'hardware'],
  'cargo-ship': ['shipping', 'logistics', 'transport'],
  'radar-beacon': ['signal', 'navigation', 'technology'],
  pushpin: ['editorial', 'annotation'],
  'masking-tape': ['editorial', 'scrapbook'],
  'newspaper-clip': ['news', 'editorial', 'print'],
  'document-dossier': ['archive', 'investigation', 'document'],
  'medical-capsule': ['medicine', 'health', 'pharmaceutical'],
  microscope: ['laboratory', 'science', 'research'],
  'parliament-dome': ['government', 'civic', 'architecture'],
  'radio-tower': ['broadcast', 'communications', 'infrastructure'],
  'archive-photo': ['archive', 'editorial', 'landscape'],
  'vessel-silhouette': ['maritime', 'transport', 'security'],
  'satellite-orbit': ['space', 'satellite', 'science'],
  'gavel-scales': ['law', 'justice', 'civic'],
  'neural-network': ['ai', 'computing', 'science'],
};

const THREE_PRIMITIVE_METADATA: Array<{
  id: MotionThreePrimitive;
  name: string;
  category: MotionAssetCategory;
  strategy: MotionAssetRenderStrategy;
  tags: readonly string[];
}> = [
  { id: 'terrain-map', name: 'Terrain Map', category: 'geography', strategy: 'three-generic', tags: ['terrain', 'geography', 'landscape'] },
  { id: 'globe', name: 'Globe', category: 'geography', strategy: 'three-generic', tags: ['earth', 'planet', 'geography'] },
  { id: 'silicon-wafer', name: 'Silicon Wafer', category: 'science', strategy: 'three-dedicated', tags: ['semiconductor', 'technology', 'hardware'] },
  { id: 'prism', name: 'Geometric Prism', category: 'abstract', strategy: 'three-generic', tags: ['geometry', 'light', 'abstract'] },
  { id: 'orbital-node', name: 'Orbital Node', category: 'abstract', strategy: 'three-generic', tags: ['network', 'data', 'abstract'] },
  { id: 'product-phone', name: 'Product Phone', category: 'products', strategy: 'three-dedicated', tags: ['device', 'technology', 'product'] },
  { id: 'product-box', name: 'Product Box', category: 'products', strategy: 'three-dedicated', tags: ['packaging', 'product', 'commerce'] },
  { id: 'data-towers', name: 'Data Towers', category: 'abstract', strategy: 'three-dedicated', tags: ['data', 'analytics', 'technology'] },
  { id: 'cube-cluster', name: 'Cube Cluster', category: 'abstract', strategy: 'three-dedicated', tags: ['geometry', 'modular', 'abstract'] },
  { id: 'camera-lens', name: 'Camera Lens', category: 'products', strategy: 'three-dedicated', tags: ['camera', 'optics', 'product'] },
  { id: 'medical-molecule', name: 'Medical Molecule', category: 'science', strategy: 'three-dedicated', tags: ['molecule', 'medicine', 'biology'] },
  { id: 'orbital-satellite', name: 'Orbital Satellite', category: 'science', strategy: 'three-dedicated', tags: ['space', 'satellite', 'engineering'] },
  { id: 'architectural-monument', name: 'Architectural Monument', category: 'architecture', strategy: 'three-dedicated', tags: ['architecture', 'landmark', 'building'] },
  { id: 'industrial-turbine', name: 'Industrial Turbine', category: 'science', strategy: 'three-dedicated', tags: ['engineering', 'machinery', 'industry'] },
];

const AI_SUPPORTED_THREE_PRIMITIVES = new Set<MotionThreePrimitive>([
  'silicon-wafer',
  'data-towers',
  'product-phone',
  'medical-molecule',
  'orbital-satellite',
  'architectural-monument',
  'industrial-turbine',
]);

export const MOTION_2D_ASSET_REGISTRY: readonly MotionAssetDescriptor[] = ILLUSTRATION_CATALOG.map(item => ({
  id: item.id,
  name: item.name,
  domain: '2d',
  category: ILLUSTRATION_CATEGORY_MAP[item.category],
  renderStrategy: 'canvas-procedural',
  tags: ILLUSTRATION_TAGS[item.id],
  genres: ['documentary', 'educational', 'editorial'],
  aiSelectable: true,
  status: 'available',
}));

export const MOTION_3D_ASSET_REGISTRY: readonly MotionAssetDescriptor[] = THREE_PRIMITIVE_METADATA.map(item => ({
  id: item.id,
  name: item.name,
  domain: '3d',
  category: item.category,
  renderStrategy: item.strategy,
  tags: item.tags,
  genres: ['educational', 'science', 'commercial', 'documentary'],
  aiSelectable: AI_SUPPORTED_THREE_PRIMITIVES.has(item.id),
  status: 'available',
}));

export const MOTION_ASSET_REGISTRY: readonly MotionAssetDescriptor[] = [
  ...MOTION_2D_ASSET_REGISTRY,
  ...MOTION_3D_ASSET_REGISTRY,
];

export function getMotionAssetById(id: string): MotionAssetDescriptor | undefined {
  return MOTION_ASSET_REGISTRY.find(asset => asset.id === id);
}
