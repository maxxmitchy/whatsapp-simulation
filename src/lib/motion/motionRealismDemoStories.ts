import { MotionAiStoryboardSchema, type MotionAiStoryboard } from './motionAiTypes';
import {
  buildFiltrationBarrierSchematicSvg,
  buildFiltratePathSchematicSvg,
  type GlomerulusSchematicLayout,
} from './motionGlomerulusSchematics';
import type { MotionGltfManifestEntry } from './motionGltfManifest';
import { createBlankMotionProject } from './motionTemplates';
import {
  MOTION_HEADPHONE_MATERIAL_PROFILES,
  getMotionThreeHdriSlugForLightingPreset,
} from './motionThreeRenderer';
import {
  createDefaultCamera,
  createDefaultShadow,
  MotionProjectSchema,
  type MotionAspectRatio,
  type MotionFps,
  type MotionLayer,
  type MotionProject,
  type MotionScene,
  type MotionThreeLightingPreset,
} from './motionTypes';

/**
 * Canonical pending manifest for the ingested NIH 3D Kidney Glomerulus FTU mesh
 * (`public/assets/motion/models/nih3d-glomerulus/ingestion-manifest.json`).
 *
 * reviewStatus intentionally remains 'pending' and fallbackPolicy remains 'none':
 * production paths must fail closed and never substitute generic primitives.
 */
export const NIH3D_GLOMERULUS_MANIFEST_PENDING: Readonly<MotionGltfManifestEntry> = Object.freeze({
  id: 'nih3d-kidney-glomerulus-ftu',
  version: '2.0.0',
  title: 'Kidney, Glomerulus Functional Tissue Unit (FTU), 3D',
  source: '/assets/motion/models/nih3d-glomerulus/glomerulus-nih3d.glb',
  license: Object.freeze({
    name: 'Creative Commons Attribution 4.0 International',
    spdxId: 'CC-BY-4.0',
    url: 'https://creativecommons.org/licenses/by/4.0/',
    attributionRequired: true,
    attributionText:
      'Heidi Schlehlein / Human Reference Atlas. Kidney, Glomerulus Functional Tissue Unit (FTU), 3D. NIH 3D entry 3DPX-023604, version 2. Licensed under CC BY 4.0. https://3d.nih.gov/entries/3DPX-023604?version=2',
    sourceUrl: 'https://3d.nih.gov/entries/3DPX-023604?version=2',
    sourceRevision: 'bdfd36602bc072ef54bc3c9822a5eb834bd9a2f8',
    retrievedAt: '2026-12-18T16:17:39.616Z',
    author: 'Heidi Schlehlein',
  }),
  units: 'm',
  unitScale: 1,
  pivot: [0, 0, 0] as [number, number, number],
  memoryBudgetBytes: 201326592,
  fallbackPrimitive: 'medical-molecule',
  fallbackPolicy: 'none',
  reviewStatus: 'pending',
});

/**
 * Returns a fresh copy of the canonical pending NIH 3D Glomerulus GLTF manifest.
 *
 * Security invariant: This helper NEVER accepts caller-supplied reviewer metadata
 * and NEVER fabricates an `approved` review record. Local QA/review inspection of
 * this pending asset must use an isolated non-production `MotionLocalReviewPreviewSession`
 * on the renderer without mutating the manifest.
 */
export function createKidneyGlomerulusGltfManifest(): MotionGltfManifestEntry {
  return {
    ...NIH3D_GLOMERULUS_MANIFEST_PENDING,
    license: { ...NIH3D_GLOMERULUS_MANIFEST_PENDING.license },
    pivot: [...NIH3D_GLOMERULUS_MANIFEST_PENDING.pivot] as [number, number, number],
  };
}

/** Draft storyboard for the review-gated NIH glomerulus asset. The model remains pending until scientific review. */
export const KIDNEY_GLOMERULUS_REALISM_STORY: MotionAiStoryboard = MotionAiStoryboardSchema.parse({
  title: 'Inside the Kidney’s Glomerular Filter',
  hook: 'A microscopic filter decides what stays in your blood and what leaves it.',
  logline: 'A scientifically grounded journey through the glomerulus, from blood entry to selective filtration.',
  resolvedStyleName: 'Scientific clinical realism',
  primaryStyleId: 'cinematic-illustrated-realism',
  aspectRatio: '16:9', width: 1920, height: 1080, fps: 30, language: 'en',
  sourceStoryId: 'kidney-glomerulus-realism-v1',
  sourceAccuracyNote: 'The NIH 3D glomerulus model depicts gross glomerular morphology. The filtration barrier and molecular selectivity must be shown as separately labelled explanatory schematics, not falsely implied to be resolved in the 3D mesh. The imported model remains pending scientific and visual review.',
  productionBible: {
    palette: ['#0b1220', '#e8edf2', '#e78d91', '#d95d5d', '#7cc5d8'],
    lighting: 'Cool clinical key light with restrained warm vascular accents and soft volumetric depth.',
    cameraMotif: 'Controlled macro push-ins, slow orbital reveals, and clean match cuts between anatomy and explanatory diagrams.',
    soundDesign: 'Low, calm clinical ambience with subtle fluid movement and restrained transitions.',
    characters: [],
  },
  scenes: [
    { id: 'glomerulus-hook', title: 'The microscopic filter', kicker: 'KIDNEY ANATOMY', durationMs: 5000, archetype: 'hero-hook', narration: 'Deep inside each kidney, tiny structures called glomeruli begin the process of filtering your blood.', captionText: 'The glomerulus: your kidney’s first filter', visualModality: 'scientific-visualization', requiredAssets: ['nih3d-kidney-glomerulus-ftu'], visualDirection: 'Reveal the NIH glomerulus model as the hero subject in a dark clinical studio. Keep the model proportions intact; use restrained labels and a slow macro camera move. No generic molecule or orbital primitive.', animationDirection: 'Slow 3D reveal with a gentle 15-degree orbit and restrained callout fades.', cameraMove: 'camera-push-in', transition: 'none' },
    { id: 'blood-entry', title: 'Blood enters the tuft', kicker: 'AFFERENT ARTERIOLE', durationMs: 5000, archetype: 'cutaway-cross-section', narration: 'Blood arrives through the afferent arteriole and flows into a dense network of tiny capillaries.', captionText: 'Blood enters through the afferent arteriole', visualModality: 'scientific-visualization', use3DVisual: 'none', requiredAssets: ['nih3d-kidney-glomerulus-ftu'], visualDirection: 'Use the reviewed glomerulus mesh for spatial context. Add a clearly labelled animated flow overlay for the afferent arteriole; do not invent hidden anatomy.', animationDirection: 'Trace a single flow path into the capillary tuft, then hold for the label.', cameraMove: 'camera-orbit', transition: 'match-dissolve' },
    { id: 'capillary-tuft', title: 'A web of capillaries', kicker: 'FILTRATION SURFACE', durationMs: 5000, archetype: 'cutaway-cross-section', narration: 'The capillary tuft creates a large surface where water and small dissolved substances can pass into the filtration space.', captionText: 'A dense capillary network creates the filtering surface', visualModality: 'scientific-visualization', use3DVisual: 'none', requiredAssets: ['nih3d-kidney-glomerulus-ftu'], visualDirection: 'Move closer to the capillary tuft in the source model. Use subtle highlights to guide attention without recolouring or reshaping the source anatomy.', animationDirection: 'A slow macro drift across the tuft with one highlighted region at a time.', cameraMove: 'camera-push-in', transition: 'crossfade' },
    { id: 'filtration-barrier', title: 'The selective barrier', kicker: 'EXPLANATORY SCHEMATIC', durationMs: 6000, archetype: 'cutaway-cross-section', narration: 'A specialised filtration barrier, including podocyte structures, helps retain blood cells and most large proteins while allowing water and small solutes through.', captionText: 'Small solutes pass; cells and most large proteins stay', visualModality: 'scientific-visualization', use3DVisual: 'none', requiredAssets: ['nih3d-kidney-glomerulus-ftu'], visualDirection: 'Transition from the 3D organ-scale model to a separate, explicitly labelled educational schematic of the filtration barrier. Do not claim the NIH mesh resolves the molecular slit diaphragm.', animationDirection: 'Show a restrained size-selectivity comparison using clearly labelled particles and a clean cross-section diagram.', cameraMove: 'camera-push-in', transition: 'wipe-left' },
    { id: 'filtrate-path', title: 'Filtrate moves onward', kicker: 'BOWMAN’S SPACE', durationMs: 5000, archetype: 'process-flow', narration: 'The filtered fluid enters Bowman’s space and continues into the renal tubule, where the body adjusts what it keeps and what it releases.', captionText: 'Filtrate continues into the renal tubule', visualModality: 'scientific-visualization', use3DVisual: 'none', requiredAssets: ['nih3d-kidney-glomerulus-ftu'], visualDirection: 'Use a precise process diagram that connects the glomerular filter to the renal tubule. Keep the 3D glomerulus as a small spatial anchor, not a substitute for the full nephron.', animationDirection: 'Follow one continuous flow path from Bowman’s space into the tubule.', cameraMove: 'camera-pull-out', transition: 'match-dissolve' },
    { id: 'glomerulus-close', title: 'Protect the filter', kicker: 'WHY IT MATTERS', durationMs: 5000, archetype: 'cinematic-finale', narration: 'When the glomerular filter is damaged, important proteins can leak into urine. Protecting kidney health means protecting this delicate filtering system.', captionText: 'Protect the filter. Protect kidney function.', visualModality: 'scientific-visualization', use3DVisual: 'none', requiredAssets: ['nih3d-kidney-glomerulus-ftu'], visualDirection: 'Return to the intact glomerulus model with a calm, confident final composition and a concise evidence-led closing statement.', animationDirection: 'Ease out from macro detail to a stable hero view.', cameraMove: 'camera-pull-out', transition: 'fade' },
  ],
  usageEstimate: { model: 'golden-storyboard-template', estimatedCalls: 0, estimatedTokens: 0, costNotice: 'Static review storyboard; no model calls.', exportBudgetRatio: 0.4, exportBudgetNote: 'Asset remains review-gated; production render is intentionally blocked until approval.' },
});

/** The headphone product turntable remains the second realism track and uses the dedicated product mesh plus soft-product HDRI. */
export const PREMIUM_HEADPHONE_REALISM_BRIEF = {
  title: 'Premium Headphones — Material and Form Study',
  storyboardId: 'premium-headphone-realism-v1',
  visualModality: 'realistic-3d' as const,
  requiredAssets: ['product-headphones-over-ear'],
  lightingPreset: 'soft-product' as const,
  hdriSlug: getMotionThreeHdriSlugForLightingPreset('soft-product') ?? 'studio_small_09',
  materialProfiles: MOTION_HEADPHONE_MATERIAL_PROFILES,
  reviewStatus: 'native-procedural-product-asset',
};

/** Multi-scene product advertisement storyboard for the dedicated over-ear headphone 3D asset. */
export const PREMIUM_HEADPHONE_REALISM_STORY: MotionAiStoryboard = MotionAiStoryboardSchema.parse({
  title: 'Aurelia One — Studio Acoustic Architecture',
  hook: 'Engineered stillness, machined in anodized aluminum and stitched leather.',
  logline: 'A five-scene luxury product advertisement showcasing hero silhouette, a full 360-degree studio turntable, macro material craftsmanship, acoustic architecture, and a grounded final packshot.',
  resolvedStyleName: 'Soft-product studio commercial realism',
  primaryStyleId: 'cinematic-illustrated-realism',
  aspectRatio: '16:9',
  width: 1280,
  height: 720,
  fps: 30,
  language: 'en',
  sourceStoryId: 'premium-headphone-realism-v1',
  sourceAccuracyNote: 'Uses the dedicated procedural product-headphones-over-ear 3D asset lit with soft-product studio HDRI (studio_small_09.hdr).',
  productionBible: {
    palette: ['#0a0d14', '#1a2232', '#2b3547', '#d4a359', '#f8fafc'],
    lighting: 'Soft-product HDRI studio softbox reflections (studio_small_09) with warm champagne rim light and grounded contact shadows.',
    cameraMotif: 'Controlled three-quarter studio reveals, silky 360-degree product turntable, low-angle silhouette sweeps, and steady macro material orbits.',
    soundDesign: 'Minimalist acoustic sub-bass swell, delicate brushed-metal click, and warm studio room tone.',
    characters: [],
  },
  scenes: [
    {
      id: 'headphone-hero-reveal',
      title: 'AURELIA ONE',
      kicker: 'STUDIO ACOUSTIC ARCHITECTURE',
      durationMs: 4500,
      archetype: 'hero-hook',
      narration: 'Meet Aurelia One. Closed-back studio headphones sculpted for pure acoustic stillness.',
      captionText: 'Sculpted for pure studio stillness.',
      visualModality: 'realistic-3d',
      use3DVisual: 'none',
      requiredAssets: ['product-headphones-over-ear'],
      visualDirection: 'Hero three-quarter studio reveal using product-headphones-over-ear under soft-product HDRI lighting with grounded reflection.',
      animationDirection: 'Smooth scale-in reveal with slow controlled yaw.',
      cameraMove: 'camera-push-in',
      transition: 'none',
    },
    {
      id: 'headphone-turntable-360',
      title: '360° Form Study',
      kicker: 'PRECISION SILHOUETTE',
      durationMs: 6000,
      archetype: 'process-flow',
      narration: 'From every angle, continuous headband geometry meets articulated aluminum yokes and recessed acoustic baffles.',
      captionText: 'Continuous arch · Articulated aluminum yokes · Closed-back acoustics',
      visualModality: 'realistic-3d',
      use3DVisual: 'none',
      requiredAssets: ['product-headphones-over-ear'],
      visualDirection: 'Full 360-degree studio product turntable centered on a dark satin cyclorama with grounded shadows and reflections.',
      animationDirection: 'Silky 360-degree Y-axis turntable revolution with ease-in-out deceleration.',
      cameraMove: 'camera-orbit',
      transition: 'match-dissolve',
    },
    {
      id: 'headphone-macro-materials',
      title: 'Tactile Craftsmanship',
      kicker: 'FOUR CALIBRATED MATERIALS',
      durationMs: 5500,
      archetype: 'cutaway-cross-section',
      narration: 'Anodized brushed metal, pebbled stitched leather, woven acoustic fabric, and satin acoustic polymer tuned for lasting comfort.',
      captionText: 'Brushed metal · Stitched leather · Woven fabric · Acoustic polymer',
      visualModality: 'realistic-3d',
      use3DVisual: 'none',
      requiredAssets: ['product-headphones-over-ear'],
      visualDirection: 'Macro close-up camera focused on earcup medallion, aluminum yoke hinge, leather cushion grain, and woven driver mesh.',
      animationDirection: 'Controlled orbital close-up sweep across specular highlights.',
      cameraMove: 'camera-push-in',
      transition: 'crossfade',
    },
    {
      id: 'headphone-acoustic-profile',
      title: 'Balanced Isolation',
      kicker: 'ERGONOMIC ACOUSTIC PROFILE',
      durationMs: 4800,
      archetype: 'comparison-split',
      narration: 'Plush memory-foam cushions seal gently around the ear while the machined steel-and-aluminum arch distributes clamping force evenly.',
      captionText: 'Memory-foam acoustic seal · Zero-hotspot headband geometry',
      visualModality: 'realistic-3d',
      use3DVisual: 'none',
      requiredAssets: ['product-headphones-over-ear'],
      visualDirection: 'Low-angle sculptural three-quarter profile showing inner acoustic mesh baffle, earcup chamfer, and studio reflection plane.',
      animationDirection: 'Gentle counter-orbit gliding from front profile to inner earcup reveal.',
      cameraMove: 'camera-orbit',
      transition: 'match-dissolve',
    },
    {
      id: 'headphone-finale-packshot',
      title: 'AURELIA ONE',
      kicker: 'REFERENCE STUDIO EDITION',
      durationMs: 4500,
      archetype: 'cinematic-finale',
      narration: 'Aurelia One. Designed for studio precision.',
      captionText: 'Designed for studio precision.',
      visualModality: 'realistic-3d',
      use3DVisual: 'none',
      requiredAssets: ['product-headphones-over-ear'],
      visualDirection: 'Elevated three-quarter commercial packshot with grounded reflection and clean luxury closing typography.',
      animationDirection: 'Calm pull-out settle to iconic hero angle.',
      cameraMove: 'camera-pull-out',
      transition: 'fade',
    },
  ],
  usageEstimate: {
    model: 'golden-storyboard-template',
    estimatedCalls: 0,
    estimatedTokens: 0,
    costNotice: 'Static product demonstration storyboard; no model calls.',
    exportBudgetRatio: 0.4,
    exportBudgetNote: 'Uses native procedural product-headphones-over-ear asset with studio_small_09 HDRI.',
  },
});

export interface RealismDemoProjectOptions {
  projectId?: string;
  aspectRatio?: '16:9' | '9:16';
  width?: number;
  height?: number;
  fps?: MotionFps;
}


/**
 * Minimal, isolated project for inspecting one pending imported GLTF asset.
 * The caller must pass a genuine non-production local-review capability token
 * that allowlists this exact manifest ID before the renderer can load it.
 */
const MOTION_HDRI_REVIEW_PRESETS: Readonly<Record<string, MotionThreeLightingPreset>> = {
  studio_small_09: 'studio',
  studio_small_08: 'scientific-clinical',
  industrial_workshop_foundry: 'industrial-hard',
  kloppenheim_06: 'architectural-daylight',
  photo_studio_loft_hall: 'editorial-warm',
};

/** Build an isolated primitive scene that lets QA inspect one pending HDRI's actual reflections. */
export function createMotionHdriAssetReviewProject(
  slug: string,
  title: string,
  options: RealismDemoProjectOptions = {},
): MotionProject {
  const lightingPreset = MOTION_HDRI_REVIEW_PRESETS[slug];
  if (!lightingPreset) throw new Error(`No approved HDRI review lighting mapping exists for "${slug}".`);
  const aspectRatio = options.aspectRatio ?? '16:9';
  const defaults = aspectRatio === '9:16' ? { width: 720, height: 1280 } : { width: 1280, height: 720 };
  const width = options.width ?? defaults.width;
  const height = options.height ?? defaults.height;
  const project = createBlankMotionProject(options.projectId ?? `hdri-review-${slug}`);
  project.title = `HDRI review: ${title}`;
  project.aspectRatio = aspectRatio;
  project.width = width;
  project.height = height;
  project.fps = options.fps ?? 30;

  const scene = project.scenes[0];
  scene.name = `HDRI review · ${title}`;
  scene.durationMs = 6000;
  scene.layers = [makeLayer({
    id: `hdri-review-${slug}`,
    name: title,
    kind: 'object-3d',
    x: width / 2,
    y: height / 2,
    width: Math.round(Math.min(width * 0.76, height * 0.76)),
    height: Math.round(Math.min(width * 0.76, height * 0.76)),
    zIndex: 1,
    startMs: 0,
    endMs: 6000,
    threeConfig: {
      primitive: slug === 'industrial_workshop_foundry' ? 'industrial-turbine'
        : slug === 'kloppenheim_06' ? 'architectural-monument'
          : slug === 'photo_studio_loft_hall' ? 'product-headphones-over-ear'
            : 'product-phone',
      lightingPreset,
      label: title,
      turntable: { axis: 'y', speed: 0.45, easing: 'linear' },
    },
  })];

  MotionProjectSchema.parse(project);
  return project;
}

export function createMotionGltfAssetReviewProject(
  manifest: MotionGltfManifestEntry,
  options: RealismDemoProjectOptions = {},
): MotionProject {
  const aspectRatio = options.aspectRatio ?? '16:9';
  const defaults = aspectRatio === '9:16' ? { width: 720, height: 1280 } : { width: 1280, height: 720 };
  const width = options.width ?? defaults.width;
  const height = options.height ?? defaults.height;
  const project = createBlankMotionProject(options.projectId ?? `asset-review-${manifest.id}`);
  project.title = `Asset review: ${manifest.title}`;
  project.aspectRatio = aspectRatio;
  project.width = width;
  project.height = height;
  project.fps = options.fps ?? 30;

  const scene = project.scenes[0];
  scene.name = `Review · ${manifest.title}`;
  scene.durationMs = 6000;
  scene.layers = [makeLayer({
    id: `${manifest.id}-review-model`,
    name: manifest.title,
    kind: 'object-3d',
    x: width / 2,
    y: height / 2,
    width: Math.round(Math.min(width * 0.76, height * 0.76)),
    height: Math.round(Math.min(width * 0.76, height * 0.76)),
    zIndex: 1,
    startMs: 0,
    endMs: 6000,
    threeConfig: {
      primitive: manifest.fallbackPrimitive,
      lightingPreset: 'studio',
      gltfAsset: manifest,
      label: manifest.title,
    },
  })];

  MotionProjectSchema.parse(project);
  return project;
}

function makeLayer(partial: Partial<MotionLayer> & Pick<MotionLayer, 'id' | 'name' | 'kind'>): MotionLayer {
  return {
    x: 640,
    y: 360,
    width: 320,
    height: 120,
    scaleX: 1,
    scaleY: 1,
    rotation: 0,
    opacity: 1,
    anchorX: 0.5,
    anchorY: 0.5,
    zIndex: 1,
    color: '#f8fafc',
    backgroundColor: 'transparent',
    borderColor: 'transparent',
    borderWidth: 0,
    borderRadius: 0,
    shadow: createDefaultShadow(false),
    blur: 0,
    mask: 'none',
    clipOverflow: false,
    visible: true,
    locked: false,
    startMs: 0,
    endMs: 5000,
    tracks: [],
    ...partial,
  };
}

function fadeTrack(id: string, inStartMs: number, inEndMs: number, outStartMs?: number, outEndMs?: number) {
  const keyframes: Array<{ id: string; timeMs: number; value: number; easing: 'ease-out' | 'ease-in' }> = [
    { id: `${id}-0`, timeMs: inStartMs, value: 0, easing: 'ease-out' },
    { id: `${id}-1`, timeMs: inEndMs, value: 1, easing: 'ease-out' },
  ];
  if (outStartMs !== undefined && outEndMs !== undefined) {
    keyframes.push(
      { id: `${id}-2`, timeMs: outStartMs, value: 1, easing: 'ease-in' },
      { id: `${id}-3`, timeMs: outEndMs, value: 0, easing: 'ease-in' },
    );
  }
  return { id, property: 'opacity' as const, keyframes };
}

function makeCameraWithZoom(fromZoom: number, toZoom: number, durationMs: number, trackId: string) {
  return {
    ...createDefaultCamera(),
    zoom: fromZoom,
    tracks: [
      {
        id: trackId,
        property: 'camZoom' as const,
        keyframes: [
          { id: `${trackId}-0`, timeMs: 0, value: fromZoom, easing: 'ease-in-out' as const },
          { id: `${trackId}-1`, timeMs: durationMs, value: toZoom, easing: 'ease-in-out' as const },
        ],
      },
    ],
  };
}

function buildKidneyGlomerulusScenesForDimensions(
  width: number,
  height: number,
  manifest: MotionGltfManifestEntry,
  isReviewPreview: boolean,
): MotionScene[] {
  const portrait = height > width;
  const layout: GlomerulusSchematicLayout = portrait ? 'portrait' : 'landscape';
  const sx = width / (portrait ? 720 : 1280);
  const sy = height / (portrait ? 1280 : 720);
  const px = (v: number) => Math.round(v * sx);
  const py = (v: number) => Math.round(v * sy);
  const fs = (v: number) => Math.max(15, Math.round(v * Math.min(sx, sy)));

  const sourceBadgeLabel = isReviewPreview
    ? 'SOURCE 3D MESH · NIH 3D 3DPX-023604 (REVIEW PREVIEW)'
    : 'SOURCE 3D MESH · NIH 3D 3DPX-023604 (PENDING REVIEW)';

  const makeHeaderLayers = (
    prefix: string,
    kicker: string,
    title: string,
    badge: string,
    caption: string,
    durationMs: number,
    options?: { titleX?: number; titleW?: number; badgeColor?: string },
  ): MotionLayer[] => {
    const leftX = portrait ? px(42) : px(options?.titleX ?? 54);
    const maxW = portrait ? px(636) : px(options?.titleW ?? 500);
    return [
      makeLayer({
        id: `${prefix}-kicker`,
        name: `${prefix} Kicker`,
        kind: 'text',
        x: leftX,
        y: portrait ? py(74) : py(62),
        width: maxW,
        height: py(32),
        anchorX: 0,
        anchorY: 0.5,
        zIndex: 8,
        color: '#7cc5d8',
        parallaxDepth: 0,
        endMs: durationMs,
        textConfig: {
          content: kicker,
          fontFamily: '"IBM Plex Mono", monospace',
          fontSize: fs(portrait ? 17 : 16),
          fontWeight: 700,
          align: 'left',
          letterSpacing: 1.5,
          lineHeight: 1.15,
          revealMode: 'none',
        },
        tracks: [fadeTrack(`${prefix}-kicker-op`, 120, 520)],
      }),
      makeLayer({
        id: `${prefix}-title`,
        name: `${prefix} Title`,
        kind: 'text',
        x: leftX,
        y: portrait ? py(126) : py(112),
        width: maxW,
        height: py(62),
        anchorX: 0,
        anchorY: 0.5,
        zIndex: 8,
        color: '#f1f5f9',
        parallaxDepth: 0,
        endMs: durationMs,
        textConfig: {
          content: title,
          fontFamily: '"Plus Jakarta Sans", system-ui, sans-serif',
          fontSize: fs(portrait ? 38 : 36),
          fontWeight: 800,
          align: 'left',
          letterSpacing: -0.4,
          lineHeight: 1.1,
          revealMode: 'none',
        },
        tracks: [fadeTrack(`${prefix}-title-op`, 180, 620)],
      }),
      makeLayer({
        id: `${prefix}-source-badge`,
        name: `${prefix} Provenance Badge`,
        kind: 'shape',
        x: portrait ? px(360) : px(1226),
        y: portrait ? py(184) : py(62),
        width: portrait ? px(636) : px(468),
        height: py(38),
        anchorX: portrait ? 0.5 : 1,
        anchorY: 0.5,
        zIndex: 9,
        color: options?.badgeColor ?? '#bae6fd',
        backgroundColor: 'rgba(13, 27, 46, 0.9)',
        borderColor: 'rgba(124, 197, 216, 0.45)',
        borderWidth: 1.5,
        borderRadius: 8,
        parallaxDepth: 0,
        endMs: durationMs,
        shapeConfig: {
          shapeType: 'badge',
          label: badge,
        },
        tracks: [fadeTrack(`${prefix}-badge-op`, 260, 720)],
      }),
      makeLayer({
        id: `${prefix}-caption`,
        name: `${prefix} Caption`,
        kind: 'text',
        x: px(portrait ? 360 : 640),
        y: portrait ? py(1124) : py(626),
        width: portrait ? px(636) : px(1060),
        height: py(48),
        anchorX: 0.5,
        anchorY: 0.5,
        zIndex: 10,
        color: '#e8edf2',
        backgroundColor: 'rgba(7, 13, 24, 0.88)',
        borderColor: 'rgba(124, 197, 216, 0.28)',
        borderWidth: 1,
        borderRadius: 10,
        parallaxDepth: 0,
        endMs: durationMs,
        textConfig: {
          content: caption,
          fontFamily: '"Plus Jakarta Sans", system-ui, sans-serif',
          fontSize: fs(portrait ? 22 : 21),
          fontWeight: 600,
          align: 'center',
          letterSpacing: 0,
          lineHeight: 1.25,
          revealMode: 'none',
        },
        tracks: [fadeTrack(`${prefix}-cap-op`, 240, 660)],
      }),
    ];
  };

  // Scene 1: Hero reveal of NIH 3D glomerulus FTU
  const scene1: MotionScene = {
    id: 'glomerulus-hook',
    name: '1. The Microscopic Filter',
    durationMs: 5000,
    background: { kind: 'studio-backdrop', color: '#102038', secondaryColor: '#060c16', grain: 0.04 },
    effects: { vignette: 0.28, colorGrade: 'none' },
    transition: 'none',
    transitionDurationMs: 0,
    camera: makeCameraWithZoom(1.0, 1.045, 5000, 'glom-s1-cam'),
    notes: KIDNEY_GLOMERULUS_REALISM_STORY.scenes[0].narration,
    layers: [
      makeLayer({
        id: 'glom-s1-3d-hero',
        name: 'NIH 3D Glomerulus FTU (Hero)',
        kind: 'object-3d',
        x: portrait ? px(360) : px(785),
        y: portrait ? py(645) : py(366),
        width: portrait ? px(620) : px(760),
        height: portrait ? px(620) : py(510),
        zIndex: 3,
        color: '#e78d91',
        endMs: 5000,
        threeConfig: {
          primitive: 'medical-molecule',
          lightingPreset: 'scientific-clinical',
          gltfAsset: manifest,
          turntable: {
            axis: 'y',
            speed: 0.06,
            easing: 'ease-in-out',
            durationMs: 5000,
            holdAtEnd: true,
          },
          camera: {
            orbitEnabled: true,
            orbitSpeed: 0.055,
            radius: portrait ? 5.1 : 4.7,
            elevation: 0.85,
            targetYOffset: 0,
            framingPreset: portrait ? 'portrait' : 'auto',
          },
          animationBehaviors: [{ type: 'entrance', startMs: 0, durationMs: 900, fromScale: 0.9 }],
        },
      }),
      makeLayer({
        id: 'glom-s1-callout',
        name: 'Gross Morphology Callout',
        kind: 'shape',
        x: portrait ? px(360) : px(285),
        y: portrait ? py(1045) : py(340),
        width: portrait ? px(580) : px(440),
        height: py(108),
        zIndex: 7,
        color: '#e8edf2',
        backgroundColor: 'rgba(11, 20, 34, 0.86)',
        borderColor: 'rgba(124, 197, 216, 0.35)',
        borderWidth: 1.5,
        borderRadius: 12,
        parallaxDepth: 0,
        endMs: 5000,
        shapeConfig: {
          shapeType: 'lower-third',
          accentColor: '#7cc5d8',
          label: 'Glomerular Capillary Tuft',
          sublabel: 'Gross morphology · Human Reference Atlas FTU',
        },
        tracks: [fadeTrack('glom-s1-co-op', 700, 1250)],
      }),
      ...makeHeaderLayers(
        'glom-s1',
        'KIDNEY ANATOMY · NIH 3D FTU',
        'The microscopic filter',
        sourceBadgeLabel,
        'The glomerulus: your kidney’s first filter',
        5000,
      ),
    ],
  };

  // Scene 2: Blood enters via afferent arteriole (3D context + explicitly labelled animated flow overlay)
  const scene2: MotionScene = {
    id: 'blood-entry',
    name: '2. Blood Enters the Tuft',
    durationMs: 5000,
    background: { kind: 'studio-backdrop', color: '#111d32', secondaryColor: '#060c16', grain: 0.04 },
    effects: { vignette: 0.28, colorGrade: 'none' },
    transition: 'match-dissolve',
    transitionDurationMs: 550,
    camera: makeCameraWithZoom(1.0, 1.03, 5000, 'glom-s2-cam'),
    notes: KIDNEY_GLOMERULUS_REALISM_STORY.scenes[1].narration,
    layers: [
      makeLayer({
        id: 'glom-s2-3d-context',
        name: 'NIH 3D Glomerulus FTU (Context)',
        kind: 'object-3d',
        x: portrait ? px(360) : px(760),
        y: portrait ? py(645) : py(366),
        width: portrait ? px(610) : px(740),
        height: portrait ? px(610) : py(500),
        zIndex: 3,
        color: '#e78d91',
        endMs: 5000,
        threeConfig: {
          primitive: 'medical-molecule',
          lightingPreset: 'scientific-clinical',
          gltfAsset: manifest,
          turntable: {
            axis: 'y',
            speed: 0.09,
            easing: 'linear',
          },
          camera: {
            orbitEnabled: true,
            orbitSpeed: 0.11,
            radius: portrait ? 5.2 : 4.8,
            elevation: 0.72,
            targetYOffset: 0,
            framingPreset: portrait ? 'portrait' : 'auto',
          },
        },
      }),
      makeLayer({
        id: 'glom-s2-afferent-path',
        name: 'Afferent Arteriole Flow Overlay',
        kind: 'path',
        x: 0,
        y: 0,
        width,
        height,
        zIndex: 6,
        color: '#ef4444',
        endMs: 5000,
        pathConfig: {
          points: portrait
            ? [
                { x: px(110), y: py(420) },
                { x: px(225), y: py(392) },
                { x: px(330), y: py(404) },
                { x: px(406), y: py(448) },
              ]
            : [
                { x: px(260), y: py(360) },
                { x: px(445), y: py(290) },
                { x: px(645), y: py(236) },
                { x: px(808), y: py(222) },
              ],
          strokeColor: '#ef4444',
          strokeWidth: 7,
          glow: true,
          arrowHead: true,
          dashed: false,
        },
        tracks: [
          {
            id: 'glom-s2-flow-prog',
            property: 'pathProgress',
            keyframes: [
              { id: 'gs2fp0', timeMs: 300, value: 0.05, easing: 'ease-out' },
              { id: 'gs2fp1', timeMs: 2600, value: 1, easing: 'ease-in-out' },
            ],
          },
        ],
      }),
      makeLayer({
        id: 'glom-s2-flow-callout',
        name: 'Afferent Arteriole Label',
        kind: 'shape',
        x: portrait ? px(360) : px(262),
        y: portrait ? py(1045) : py(468),
        width: portrait ? px(580) : px(416),
        height: py(106),
        zIndex: 7,
        color: '#f8fafc',
        backgroundColor: 'rgba(28, 15, 22, 0.9)',
        borderColor: 'rgba(239, 68, 68, 0.55)',
        borderWidth: 1.5,
        borderRadius: 12,
        parallaxDepth: 0,
        endMs: 5000,
        shapeConfig: {
          shapeType: 'lower-third',
          accentColor: '#ef4444',
          label: 'Afferent Arteriole Inflow',
          sublabel: 'Explanatory flow overlay · Enters capillary tuft',
        },
        tracks: [fadeTrack('glom-s2-co-op', 850, 1400)],
      }),
      ...makeHeaderLayers(
        'glom-s2',
        'AFFERENT ARTERIOLE · FLOW OVERLAY',
        'Blood enters the tuft',
        'EXPLANATORY FLOW OVERLAY ON 3D CONTEXT',
        'Blood enters through the afferent arteriole',
        5000,
        { badgeColor: '#fca5a5' },
      ),
    ],
  };

  // Scene 3: Macro capillary tuft inspection (closer camera drift, restrained highlight ring)
  const scene3: MotionScene = {
    id: 'capillary-tuft',
    name: '3. Web of Capillaries',
    durationMs: 5000,
    background: { kind: 'studio-backdrop', color: '#0f1e34', secondaryColor: '#060c16', grain: 0.04 },
    effects: { vignette: 0.3, colorGrade: 'none' },
    transition: 'crossfade',
    transitionDurationMs: 500,
    camera: makeCameraWithZoom(1.02, 1.075, 5000, 'glom-s3-cam'),
    notes: KIDNEY_GLOMERULUS_REALISM_STORY.scenes[2].narration,
    layers: [
      makeLayer({
        id: 'glom-s3-3d-macro',
        name: 'NIH 3D Glomerulus FTU (Macro Tuft)',
        kind: 'object-3d',
        x: portrait ? px(360) : px(740),
        y: portrait ? py(620) : py(362),
        width: portrait ? px(616) : px(780),
        height: portrait ? px(580) : py(508),
        zIndex: 3,
        color: '#e78d91',
        endMs: 5000,
        threeConfig: {
          primitive: 'medical-molecule',
          lightingPreset: 'scientific-clinical',
          gltfAsset: manifest,
          turntable: {
            axis: 'y',
            speed: 0.075,
            easing: 'ease-in-out',
            durationMs: 5000,
            holdAtEnd: true,
          },
          camera: {
            orbitEnabled: true,
            orbitSpeed: 0.09,
            radius: portrait ? 4.95 : 4.85,
            elevation: 0.62,
            targetYOffset: 0,
            framingPreset: 'close-up',
          },
        },
      }),
      makeLayer({
        id: 'glom-s3-focus-ring',
        name: 'Capillary Tuft Attention Ring',
        kind: 'shape',
        x: portrait ? px(360) : px(740),
        y: portrait ? py(640) : py(360),
        width: portrait ? px(260) : px(250),
        height: portrait ? px(260) : px(250),
        zIndex: 5,
        color: '#7cc5d8',
        backgroundColor: 'transparent',
        borderColor: '#7cc5d8',
        borderWidth: 2.5,
        endMs: 5000,
        shapeConfig: { shapeType: 'dashed-circle' },
        tracks: [
          fadeTrack('glom-s3-ring-op', 650, 1250, 4400, 4950),
          {
            id: 'glom-s3-ring-rot',
            property: 'rotation',
            keyframes: [
              { id: 'gs3rr0', timeMs: 0, value: 0, easing: 'linear' },
              { id: 'gs3rr1', timeMs: 5000, value: 24, easing: 'linear' },
            ],
          },
        ],
      }),
      makeLayer({
        id: 'glom-s3-callout',
        name: 'Capillary Surface Callout',
        kind: 'shape',
        x: portrait ? px(360) : px(255),
        y: portrait ? py(1045) : py(356),
        width: portrait ? px(580) : px(400),
        height: py(108),
        zIndex: 7,
        color: '#f8fafc',
        backgroundColor: 'rgba(11, 22, 38, 0.9)',
        borderColor: 'rgba(124, 197, 216, 0.5)',
        borderWidth: 1.5,
        borderRadius: 12,
        parallaxDepth: 0,
        endMs: 5000,
        shapeConfig: {
          shapeType: 'lower-third',
          accentColor: '#7cc5d8',
          label: 'High-Surface Capillary Tuft',
          sublabel: 'Source mesh intact · No anatomical recoloring',
        },
        tracks: [fadeTrack('glom-s3-co-op', 700, 1300)],
      }),
      ...makeHeaderLayers(
        'glom-s3',
        'FILTRATION SURFACE · MACRO VIEW',
        'A web of capillaries',
        sourceBadgeLabel,
        'A dense capillary network creates the filtering surface',
        5000,
      ),
    ],
  };

  // Scene 4: SEPARATE EXPLANATORY SCHEMATIC — Filtration Barrier, Podocytes & Selective Filtration
  // Intentionally contains ZERO object-3d layers to enforce strict boundary from the NIH gross mesh.
  const scene4: MotionScene = {
    id: 'filtration-barrier',
    name: '4. The Selective Barrier (Schematic)',
    durationMs: 6000,
    background: { kind: 'gradient', color: '#0d1a2c', secondaryColor: '#060c16', grain: 0.03 },
    effects: { vignette: 0.2, colorGrade: 'none' },
    transition: 'wipe-left',
    transitionDurationMs: 600,
    camera: makeCameraWithZoom(1.0, 1.02, 6000, 'glom-s4-cam'),
    notes: KIDNEY_GLOMERULUS_REALISM_STORY.scenes[3].narration,
    layers: [
      makeLayer({
        id: 'glom-s4-barrier-schematic',
        name: 'Filtration Barrier & Podocyte Explanatory Schematic',
        kind: 'svg',
        x: px(portrait ? 360 : 640),
        y: portrait ? py(550) : py(334),
        width: portrait ? px(644) : px(1168),
        height: portrait ? py(654) : py(352),
        zIndex: 4,
        mask: 'wipe-left',
        endMs: 6000,
        svgConfig: {
          svgMarkup: buildFiltrationBarrierSchematicSvg(layout),
        },
        tracks: [
          {
            id: 'glom-s4-schematic-reveal',
            property: 'revealProgress',
            keyframes: [
              { id: 'gs4rv0', timeMs: 0, value: 0.12, easing: 'ease-out' },
              { id: 'gs4rv1', timeMs: 1100, value: 1, easing: 'ease-out' },
            ],
          },
          fadeTrack('glom-s4-schematic-op', 0, 450),
        ],
      }),
      makeLayer({
        id: 'glom-s4-beat-podocytes',
        name: 'Podocyte Slit-Diaphragm Beat Callout',
        kind: 'shape',
        x: portrait ? px(360) : px(352),
        y: portrait ? py(932) : py(554),
        width: portrait ? px(636) : px(564),
        height: py(58),
        zIndex: 7,
        color: '#f8fafc',
        backgroundColor: 'rgba(13, 27, 46, 0.92)',
        borderColor: 'rgba(245, 158, 11, 0.55)',
        borderWidth: 1.5,
        borderRadius: 10,
        parallaxDepth: 0,
        startMs: 1700,
        endMs: 6000,
        shapeConfig: {
          shapeType: 'lower-third',
          accentColor: '#f59e0b',
          label: 'Podocytes & Slit Diaphragms (~30–40 nm)',
          sublabel: 'Interdigitating pedicels form the final size-selective gate',
        },
        tracks: [fadeTrack('glom-s4-bp-op', 1700, 2250)],
      }),
      makeLayer({
        id: 'glom-s4-beat-selectivity',
        name: 'Selective Filtration Beat Callout',
        kind: 'shape',
        x: portrait ? px(360) : px(928),
        y: portrait ? py(1014) : py(554),
        width: portrait ? px(636) : px(564),
        height: py(58),
        zIndex: 7,
        color: '#f8fafc',
        backgroundColor: 'rgba(13, 27, 46, 0.92)',
        borderColor: 'rgba(56, 189, 248, 0.55)',
        borderWidth: 1.5,
        borderRadius: 10,
        parallaxDepth: 0,
        startMs: 3600,
        endMs: 6000,
        shapeConfig: {
          shapeType: 'lower-third',
          accentColor: '#38bdf8',
          label: 'Selective Size & Charge Filtration',
          sublabel: 'Water, urea, glucose pass · RBCs & albumin− retained',
        },
        tracks: [fadeTrack('glom-s4-bs-op', 3600, 4150)],
      }),
      ...makeHeaderLayers(
        'glom-s4',
        'EXPLANATORY SCHEMATIC · PODOCYTES & SELECTIVITY',
        'The selective barrier',
        'SEPARATE SCHEMATIC · NOT RESOLVED IN 3D MESH',
        'Small solutes pass; cells and most large proteins stay',
        6000,
        { titleW: 620, badgeColor: '#fde68a' },
      ),
    ],
  };

  // Scene 5: Process Diagram (Bowman's Space -> Proximal Tubule -> Renal Tubule) + Compact 3D Spatial Anchor
  const scene5: MotionScene = {
    id: 'filtrate-path',
    name: '5. Filtrate Moves Onward',
    durationMs: 5000,
    background: { kind: 'gradient', color: '#0d1a2c', secondaryColor: '#060c16', grain: 0.03 },
    effects: { vignette: 0.22, colorGrade: 'none' },
    transition: 'match-dissolve',
    transitionDurationMs: 550,
    camera: makeCameraWithZoom(1.02, 1.0, 5000, 'glom-s5-cam'),
    notes: KIDNEY_GLOMERULUS_REALISM_STORY.scenes[4].narration,
    layers: [
      makeLayer({
        id: 'glom-s5-anchor-frame',
        name: '3D Spatial Anchor Frame',
        kind: 'shape',
        x: portrait ? px(360) : px(236),
        y: portrait ? py(372) : py(370),
        width: portrait ? px(636) : px(360),
        height: portrait ? py(270) : py(394),
        zIndex: 2,
        color: '#7cc5d8',
        backgroundColor: 'rgba(11, 20, 35, 0.85)',
        borderColor: 'rgba(124, 197, 216, 0.35)',
        borderWidth: 1.5,
        borderRadius: 16,
        endMs: 5000,
        shapeConfig: { shapeType: 'rect' },
      }),
      makeLayer({
        id: 'glom-s5-3d-anchor',
        name: 'NIH 3D Glomerulus FTU (Spatial Anchor)',
        kind: 'object-3d',
        x: portrait ? px(208) : px(236),
        y: portrait ? py(374) : py(340),
        width: portrait ? px(250) : px(296),
        height: portrait ? px(220) : py(290),
        zIndex: 3,
        color: '#e78d91',
        endMs: 5000,
        threeConfig: {
          primitive: 'medical-molecule',
          lightingPreset: 'scientific-clinical',
          gltfAsset: manifest,
          turntable: { axis: 'y', speed: 0.07, easing: 'linear' },
          camera: {
            orbitEnabled: false,
            radius: 5.1,
            elevation: 0.8,
            targetYOffset: 0,
            framingPreset: 'auto',
          },
        },
      }),
      makeLayer({
        id: 'glom-s5-anchor-label',
        name: 'Spatial Anchor Label',
        kind: 'text',
        x: portrait ? px(492) : px(236),
        y: portrait ? py(372) : py(522),
        width: portrait ? px(310) : px(340),
        height: py(72),
        zIndex: 5,
        color: '#cbd5e1',
        parallaxDepth: 0,
        endMs: 5000,
        textConfig: {
          content: '3D SPATIAL ANCHOR\nGlomerulus FTU only',
          fontFamily: '"IBM Plex Mono", monospace',
          fontSize: fs(20),
          fontWeight: 700,
          align: portrait ? 'left' : 'center',
          letterSpacing: 0.3,
          lineHeight: 1.3,
          revealMode: 'none',
        },
      }),
      makeLayer({
        id: 'glom-s5-process-schematic',
        name: 'Bowman Space to Renal Tubule Process Diagram',
        kind: 'svg',
        x: portrait ? px(360) : px(846),
        y: portrait ? py(815) : py(370),
        width: portrait ? px(640) : px(764),
        height: portrait ? py(520) : py(398),
        zIndex: 4,
        endMs: 5000,
        svgConfig: {
          svgMarkup: buildFiltratePathSchematicSvg(layout),
        },
        tracks: [fadeTrack('glom-s5-proc-op', 220, 780)],
      }),
      makeLayer({
        id: 'glom-s5-filtrate-flow',
        name: 'Filtrate Flow Path',
        kind: 'path',
        x: 0,
        y: 0,
        width,
        height,
        zIndex: 6,
        color: '#38bdf8',
        endMs: 5000,
        pathConfig: {
          points: portrait
            ? [
                { x: px(360), y: py(510) },
                { x: px(360), y: py(560) },
              ]
            : [
                { x: px(416), y: py(392) },
                { x: px(468), y: py(392) },
              ],
          strokeColor: '#38bdf8',
          strokeWidth: 5,
          glow: true,
          arrowHead: true,
        },
        tracks: [
          {
            id: 'glom-s5-flow-prog',
            property: 'pathProgress',
            keyframes: [
              { id: 'gs5fp0', timeMs: 500, value: 0, easing: 'ease-out' },
              { id: 'gs5fp1', timeMs: 2200, value: 1, easing: 'ease-in-out' },
            ],
          },
        ],
      }),
      ...makeHeaderLayers(
        'glom-s5',
        'BOWMAN’S SPACE · PROCESS DIAGRAM',
        'Filtrate moves onward',
        'SEPARATE PROCESS SCHEMATIC + 3D ANCHOR',
        'Filtrate continues into the renal tubule',
        5000,
      ),
    ],
  };

  // Scene 6: Calm return to intact NIH 3D glomerulus + closing statement + CC BY 4.0 attribution
  const scene6: MotionScene = {
    id: 'glomerulus-close',
    name: '6. Protect the Filter',
    durationMs: 5000,
    background: { kind: 'studio-backdrop', color: '#102038', secondaryColor: '#060c16', grain: 0.04 },
    effects: { vignette: 0.3, colorGrade: 'none' },
    transition: 'fade',
    transitionDurationMs: 650,
    camera: makeCameraWithZoom(1.04, 1.0, 5000, 'glom-s6-cam'),
    notes: KIDNEY_GLOMERULUS_REALISM_STORY.scenes[5].narration,
    layers: [
      makeLayer({
        id: 'glom-s6-3d-finale',
        name: 'NIH 3D Glomerulus FTU (Finale)',
        kind: 'object-3d',
        x: portrait ? px(360) : px(785),
        y: portrait ? py(530) : py(332),
        width: portrait ? px(560) : px(720),
        height: portrait ? px(490) : py(410),
        zIndex: 3,
        color: '#e78d91',
        endMs: 5000,
        threeConfig: {
          primitive: 'medical-molecule',
          lightingPreset: 'scientific-clinical',
          gltfAsset: manifest,
          turntable: {
            axis: 'y',
            speed: 0.045,
            easing: 'ease-out',
            durationMs: 4600,
            holdAtEnd: true,
          },
          camera: {
            orbitEnabled: true,
            orbitSpeed: -0.04,
            radius: portrait ? 5.2 : 4.85,
            elevation: 0.9,
            targetYOffset: 0,
            framingPreset: portrait ? 'portrait' : 'auto',
          },
        },
      }),
      makeLayer({
        id: 'glom-s6-summary',
        name: 'Clinical Closing Statement',
        kind: 'shape',
        x: portrait ? px(360) : px(285),
        y: portrait ? py(896) : py(348),
        width: portrait ? px(600) : px(444),
        height: py(108),
        zIndex: 7,
        color: '#f8fafc',
        backgroundColor: 'rgba(11, 20, 34, 0.88)',
        borderColor: 'rgba(124, 197, 216, 0.4)',
        borderWidth: 1.5,
        borderRadius: 12,
        parallaxDepth: 0,
        endMs: 5000,
        shapeConfig: {
          shapeType: 'lower-third',
          accentColor: '#7cc5d8',
          label: 'Protect Glomerular Integrity',
          sublabel: 'Damage allows vital plasma proteins to leak',
        },
        tracks: [fadeTrack('glom-s6-sum-op', 420, 980)],
      }),
      makeLayer({
        id: 'glom-s6-attribution',
        name: 'CC BY 4.0 Attribution Credit',
        kind: 'text',
        x: px(portrait ? 360 : 640),
        y: portrait ? py(1026) : py(574),
        width: portrait ? px(636) : px(1120),
        height: portrait ? py(58) : py(36),
        zIndex: 9,
        color: '#94a3b8',
        parallaxDepth: 0,
        endMs: 5000,
        textConfig: {
          content: '3D Model: Heidi Schlehlein / Human Reference Atlas · NIH 3D 3DPX-023604 v2 · CC BY 4.0',
          fontFamily: '"IBM Plex Mono", monospace',
          fontSize: fs(19),
          fontWeight: 600,
          align: 'center',
          letterSpacing: 0.1,
          lineHeight: 1.25,
          revealMode: 'none',
        },
        tracks: [fadeTrack('glom-s6-attr-op', 500, 1050)],
      }),
      ...makeHeaderLayers(
        'glom-s6',
        'WHY IT MATTERS · RENAL HEALTH',
        'Protect the filter',
        sourceBadgeLabel,
        'Protect the filter. Protect kidney function.',
        5000,
      ),
    ],
  };

  return [scene1, scene2, scene3, scene4, scene5, scene6];
}

/**
 * Builds the complete, schema-valid 6-scene Kidney Glomerulus Realism Demonstration
 * supporting both landscape (16:9) and portrait (9:16) exports.
 *
 * By default, the NIH 3D glomerulus asset retains `reviewStatus: 'pending'` and
 * `fallbackPolicy: 'none'` (production fail-closed behavior with zero primitive fallback).
 */
export function createKidneyGlomerulusRealismProject(
  options: RealismDemoProjectOptions = {},
): MotionProject {
  const aspectRatio: '16:9' | '9:16' = options.aspectRatio ?? '16:9';
  const defaultDims = aspectRatio === '9:16' ? { width: 720, height: 1280 } : { width: 1280, height: 720 };
  const width = options.width ?? defaultDims.width;
  const height = options.height ?? defaultDims.height;
  const fps: MotionFps = options.fps ?? 30;
  const manifest = createKidneyGlomerulusGltfManifest();

  const scenes = buildKidneyGlomerulusScenesForDimensions(width, height, manifest, false);
  const landscapeScenes = aspectRatio === '16:9'
    ? scenes
    : buildKidneyGlomerulusScenesForDimensions(1280, 720, manifest, false);
  const portraitScenes = aspectRatio === '9:16'
    ? scenes
    : buildKidneyGlomerulusScenesForDimensions(720, 1280, manifest, false);

  const now = '2026-12-18T16:17:39.617Z';
  const project: MotionProject = {
    id: options.projectId ?? (aspectRatio === '9:16' ? 'kidney-glomerulus-realism-portrait' : 'kidney-glomerulus-realism-landscape'),
    title: KIDNEY_GLOMERULUS_REALISM_STORY.title,
    schemaVersion: 1,
    createdAt: now,
    updatedAt: now,
    revision: 1,
    aspectRatio,
    width,
    height,
    fps,
    scenes,
    assets: [],
    audioTracks: [],
    templateId: 'realism-kidney-glomerulus',
    aiMeta: {
      sourceStoryId: KIDNEY_GLOMERULUS_REALISM_STORY.sourceStoryId,
      styleName: KIDNEY_GLOMERULUS_REALISM_STORY.resolvedStyleName,
      primaryStyleId: KIDNEY_GLOMERULUS_REALISM_STORY.primaryStyleId,
      language: 'en',
      narrationScript: KIDNEY_GLOMERULUS_REALISM_STORY.scenes.map(s => s.narration).join(' '),
      sourceAccuracyNote: KIDNEY_GLOMERULUS_REALISM_STORY.sourceAccuracyNote,
      productionBible: {
        palette: KIDNEY_GLOMERULUS_REALISM_STORY.productionBible.palette,
        lighting: KIDNEY_GLOMERULUS_REALISM_STORY.productionBible.lighting,
        cameraMotif: KIDNEY_GLOMERULUS_REALISM_STORY.productionBible.cameraMotif,
        characters: [],
      },
    },
    aspectVariants: {
      '16:9': { width: aspectRatio === '16:9' ? width : 1280, height: aspectRatio === '16:9' ? height : 720, scenes: landscapeScenes },
      '9:16': { width: aspectRatio === '9:16' ? width : 720, height: aspectRatio === '9:16' ? height : 1280, scenes: portraitScenes },
    },
  };

  MotionProjectSchema.parse(project);
  return project;
}

function buildPremiumHeadphoneScenesForDimensions(width: number, height: number): MotionScene[] {
  const portrait = height > width;
  const sx = width / (portrait ? 720 : 1280);
  const sy = height / (portrait ? 1280 : 720);
  const px = (v: number) => Math.round(v * sx);
  const py = (v: number) => Math.round(v * sy);
  const fs = (v: number) => Math.max(15, Math.round(v * Math.min(sx, sy)));

  const productColor = '#2b3547';
  const accentGold = '#d4a359';

  // Scene 1: Dramatic hero reveal with soft-product HDRI lighting
  const scene1: MotionScene = {
    id: 'headphone-hero-reveal',
    name: '1. Studio Hero Reveal',
    durationMs: 4500,
    background: { kind: 'studio-backdrop', color: '#1b2434', secondaryColor: '#070a10', grain: 0.03 },
    effects: { vignette: 0.34, colorGrade: 'none' },
    transition: 'none',
    transitionDurationMs: 0,
    camera: makeCameraWithZoom(1.0, 1.035, 4500, 'hp-s1-cam'),
    notes: PREMIUM_HEADPHONE_REALISM_STORY.scenes[0].narration,
    layers: [
      makeLayer({
        id: 'hp-s1-3d-hero',
        name: 'Aurelia One Headphones (Hero)',
        kind: 'object-3d',
        x: portrait ? px(360) : px(845),
        y: portrait ? py(640) : py(362),
        width: portrait ? px(620) : px(740),
        height: portrait ? px(640) : py(560),
        zIndex: 3,
        color: productColor,
        endMs: 4500,
        threeConfig: {
          primitive: 'product-headphones-over-ear',
          lightingPreset: 'soft-product',
          accentColor: accentGold,
          metalness: 0.24,
          roughness: 0.42,
          turntable: {
            axis: 'y',
            speed: 0.24,
            easing: 'ease-out',
            durationMs: 4200,
            holdAtEnd: true,
          },
          camera: {
            orbitEnabled: true,
            orbitSpeed: 0.08,
            radius: portrait ? 6.1 : 5.75,
            elevation: 1.95,
            targetYOffset: 0,
            framingPreset: portrait ? 'portrait' : 'landscape',
          },
          animationBehaviors: [{ type: 'entrance', startMs: 0, durationMs: 850, fromScale: 0.9 }],
        },
      }),
      makeLayer({
        id: 'hp-s1-kicker',
        name: 'Brand Kicker',
        kind: 'text',
        x: portrait ? px(360) : px(72),
        y: portrait ? py(132) : py(228),
        width: portrait ? px(620) : px(460),
        height: py(34),
        anchorX: portrait ? 0.5 : 0,
        anchorY: 0.5,
        zIndex: 7,
        color: accentGold,
        parallaxDepth: 0,
        endMs: 4500,
        textConfig: {
          content: 'STUDIO ACOUSTIC ARCHITECTURE',
          fontFamily: '"IBM Plex Mono", monospace',
          fontSize: fs(portrait ? 18 : 16),
          fontWeight: 700,
          align: portrait ? 'center' : 'left',
          letterSpacing: 2.2,
          lineHeight: 1.2,
          revealMode: 'none',
        },
        tracks: [fadeTrack('hp-s1-k-op', 150, 620)],
      }),
      makeLayer({
        id: 'hp-s1-title',
        name: 'Product Wordmark',
        kind: 'text',
        x: portrait ? px(360) : px(72),
        y: portrait ? py(206) : py(304),
        width: portrait ? px(620) : px(470),
        height: py(88),
        anchorX: portrait ? 0.5 : 0,
        anchorY: 0.5,
        zIndex: 7,
        color: '#f8fafc',
        parallaxDepth: 0,
        endMs: 4500,
        textConfig: {
          content: 'AURELIA ONE',
          fontFamily: '"Plus Jakarta Sans", system-ui, sans-serif',
          fontSize: fs(portrait ? 60 : 58),
          fontWeight: 900,
          align: portrait ? 'center' : 'left',
          letterSpacing: -0.6,
          lineHeight: 1.05,
          revealMode: 'none',
        },
        tracks: [fadeTrack('hp-s1-t-op', 260, 760)],
      }),
      makeLayer({
        id: 'hp-s1-divider',
        name: 'Champagne Hairline Rule',
        kind: 'shape',
        x: portrait ? px(360) : px(152),
        y: portrait ? py(268) : py(366),
        width: px(160),
        height: py(4),
        anchorX: 0.5,
        anchorY: 0.5,
        zIndex: 7,
        color: accentGold,
        backgroundColor: accentGold,
        parallaxDepth: 0,
        endMs: 4500,
        shapeConfig: { shapeType: 'divider' },
        tracks: [
          {
            id: 'hp-s1-div-rev',
            property: 'revealProgress',
            keyframes: [
              { id: 'hs1dr0', timeMs: 360, value: 0, easing: 'ease-out' },
              { id: 'hs1dr1', timeMs: 1100, value: 1, easing: 'ease-out' },
            ],
          },
        ],
      }),
      makeLayer({
        id: 'hp-s1-tagline',
        name: 'Hero Tagline',
        kind: 'text',
        x: portrait ? px(360) : px(72),
        y: portrait ? py(1090) : py(432),
        width: portrait ? px(600) : px(440),
        height: py(72),
        anchorX: portrait ? 0.5 : 0,
        anchorY: 0.5,
        zIndex: 7,
        color: '#cbd5e1',
        parallaxDepth: 0,
        endMs: 4500,
        textConfig: {
          content: 'Sculpted for pure studio stillness.',
          fontFamily: '"Plus Jakarta Sans", system-ui, sans-serif',
          fontSize: fs(portrait ? 26 : 24),
          fontWeight: 600,
          align: portrait ? 'center' : 'left',
          letterSpacing: 0,
          lineHeight: 1.3,
          revealMode: 'none',
        },
        tracks: [fadeTrack('hp-s1-tag-op', 520, 1080)],
      }),
    ],
  };

  // Scene 2: Cinematic Full 360-Degree Product Turntable
  const scene2: MotionScene = {
    id: 'headphone-turntable-360',
    name: '2. 360° Studio Turntable',
    durationMs: 6000,
    background: { kind: 'studio-backdrop', color: '#1d2638', secondaryColor: '#080b12', grain: 0.03 },
    effects: { vignette: 0.32, colorGrade: 'none' },
    transition: 'match-dissolve',
    transitionDurationMs: 550,
    camera: makeCameraWithZoom(1.0, 1.02, 6000, 'hp-s2-cam'),
    notes: PREMIUM_HEADPHONE_REALISM_STORY.scenes[1].narration,
    layers: [
      makeLayer({
        id: 'hp-s2-3d-turntable',
        name: 'Aurelia One 360° Turntable',
        kind: 'object-3d',
        x: px(portrait ? 360 : 640),
        y: portrait ? py(526) : py(298),
        width: portrait ? px(640) : px(900),
        height: portrait ? px(550) : py(420),
        zIndex: 3,
        color: productColor,
        endMs: 6000,
        threeConfig: {
          primitive: 'product-headphones-over-ear',
          lightingPreset: 'soft-product',
          accentColor: accentGold,
          metalness: 0.24,
          roughness: 0.42,
          // Exact 2*PI radians over 6000ms for a smooth, complete 360° studio turntable
          turntable: {
            axis: 'y',
            speed: Number(((Math.PI * 2) / 6).toFixed(4)),
            easing: 'ease-in-out',
            durationMs: 6000,
            holdAtEnd: true,
          },
          camera: {
            orbitEnabled: false,
            radius: portrait ? 6.15 : 5.7,
            elevation: 1.9,
            targetYOffset: 0,
            framingPreset: portrait ? 'portrait' : 'landscape',
          },
        },
      }),
      makeLayer({
        id: 'hp-s2-kicker',
        name: 'Turntable Header',
        kind: 'text',
        x: px(portrait ? 360 : 640),
        y: portrait ? py(104) : py(56),
        width: portrait ? px(620) : px(760),
        height: py(34),
        anchorX: 0.5,
        anchorY: 0.5,
        zIndex: 7,
        color: accentGold,
        parallaxDepth: 0,
        endMs: 6000,
        textConfig: {
          content: '360° FORM STUDY · SOFT-PRODUCT HDRI LIGHTING',
          fontFamily: '"IBM Plex Mono", monospace',
          fontSize: fs(portrait ? 19 : 19),
          fontWeight: 700,
          align: 'center',
          letterSpacing: 1.6,
          lineHeight: 1.2,
          revealMode: 'none',
        },
        tracks: [fadeTrack('hp-s2-k-op', 150, 620)],
      }),
      makeLayer({
        id: 'hp-s2-beat-yokes',
        name: 'Turntable Angle Beat · Yokes',
        kind: 'shape',
        x: portrait ? px(360) : px(390),
        y: portrait ? py(894) : py(554),
        width: portrait ? px(616) : px(468),
        height: py(56),
        zIndex: 7,
        color: '#f8fafc',
        backgroundColor: 'rgba(11, 16, 26, 0.9)',
        borderColor: 'rgba(212, 163, 89, 0.42)',
        borderWidth: 1.2,
        borderRadius: 10,
        parallaxDepth: 0,
        startMs: 1800,
        endMs: 6000,
        shapeConfig: {
          shapeType: 'lower-third',
          accentColor: accentGold,
          label: '120° · Articulated Aluminum Yokes',
          sublabel: 'Brushed anodized joints · Precision gimbal pivot',
        },
        tracks: [fadeTrack('hp-s2-b1-op', 1800, 2350)],
      }),
      makeLayer({
        id: 'hp-s2-beat-rear',
        name: 'Turntable Angle Beat · Acoustics',
        kind: 'shape',
        x: portrait ? px(360) : px(890),
        y: portrait ? py(968) : py(554),
        width: portrait ? px(616) : px(468),
        height: py(56),
        zIndex: 7,
        color: '#f8fafc',
        backgroundColor: 'rgba(11, 16, 26, 0.9)',
        borderColor: 'rgba(148, 163, 184, 0.35)',
        borderWidth: 1.2,
        borderRadius: 10,
        parallaxDepth: 0,
        startMs: 3800,
        endMs: 6000,
        shapeConfig: {
          shapeType: 'lower-third',
          accentColor: '#38bdf8',
          label: '240° · Closed-Back Acoustic Cup',
          sublabel: 'Machined medallion · Satin polymer damping shell',
        },
        tracks: [fadeTrack('hp-s2-b2-op', 3800, 4350)],
      }),
      makeLayer({
        id: 'hp-s2-spec-bar',
        name: '360 Spec Lower Third',
        kind: 'shape',
        x: px(portrait ? 360 : 640),
        y: portrait ? py(1098) : py(638),
        width: portrait ? px(616) : px(968),
        height: py(62),
        zIndex: 8,
        color: '#f8fafc',
        backgroundColor: 'rgba(11, 16, 26, 0.88)',
        borderColor: 'rgba(212, 163, 89, 0.4)',
        borderWidth: 1.5,
        borderRadius: 12,
        parallaxDepth: 0,
        endMs: 6000,
        shapeConfig: {
          shapeType: 'lower-third',
          accentColor: accentGold,
          label: 'Closed-Back Reference Acoustics',
          sublabel: 'Continuous stitched headband · Grounded studio reflections',
        },
        tracks: [fadeTrack('hp-s2-bar-op', 380, 920)],
      }),
    ],
  };

  // Scene 3: Macro Close-Up Material Study (Metal, Leather, Fabric, Polymer)
  const scene3: MotionScene = {
    id: 'headphone-macro-materials',
    name: '3. Macro Material Study',
    durationMs: 5500,
    background: { kind: 'studio-backdrop', color: '#1b2434', secondaryColor: '#070a10', grain: 0.03 },
    effects: { vignette: 0.34, colorGrade: 'none' },
    transition: 'crossfade',
    transitionDurationMs: 500,
    camera: makeCameraWithZoom(1.0, 1.03, 5500, 'hp-s3-cam'),
    notes: PREMIUM_HEADPHONE_REALISM_STORY.scenes[2].narration,
    layers: [
      makeLayer({
        id: 'hp-s3-3d-macro',
        name: 'Aurelia One Macro Material Close-Up',
        kind: 'object-3d',
        x: portrait ? px(360) : px(445),
        y: portrait ? py(505) : py(360),
        width: portrait ? px(640) : px(760),
        height: portrait ? py(610) : py(580),
        zIndex: 3,
        color: productColor,
        endMs: 5500,
        threeConfig: {
          primitive: 'product-headphones-over-ear',
          lightingPreset: 'soft-product',
          accentColor: accentGold,
          metalness: 0.24,
          roughness: 0.42,
          turntable: {
            axis: 'y',
            speed: 0.42,
            easing: 'linear',
          },
          camera: {
            orbitEnabled: true,
            orbitSpeed: 0.34,
            radius: portrait ? 4.48 : 3.95,
            elevation: 0.95,
            targetYOffset: portrait ? 0.12 : -0.2,
            framingPreset: 'close-up',
          },
        },
      }),
      makeLayer({
        id: 'hp-s3-kicker',
        name: 'Materials Header',
        kind: 'text',
        x: portrait ? px(44) : px(860),
        y: portrait ? py(84) : py(132),
        width: portrait ? px(632) : px(370),
        height: py(32),
        anchorX: 0,
        anchorY: 0.5,
        zIndex: 7,
        color: accentGold,
        parallaxDepth: 0,
        endMs: 5500,
        textConfig: {
          content: 'FOUR CALIBRATED MATERIALS',
          fontFamily: '"IBM Plex Mono", monospace',
          fontSize: fs(portrait ? 17 : 15),
          fontWeight: 700,
          align: 'left',
          letterSpacing: 1.6,
          lineHeight: 1.2,
          revealMode: 'none',
        },
        tracks: [fadeTrack('hp-s3-k-op', 150, 560)],
      }),
      makeLayer({
        id: 'hp-s3-title',
        name: 'Materials Title',
        kind: 'text',
        x: portrait ? px(44) : px(860),
        y: portrait ? py(138) : py(184),
        width: portrait ? px(632) : px(370),
        height: py(56),
        anchorX: 0,
        anchorY: 0.5,
        zIndex: 7,
        color: '#f8fafc',
        parallaxDepth: 0,
        endMs: 5500,
        textConfig: {
          content: 'Tactile Craftsmanship',
          fontFamily: '"Plus Jakarta Sans", system-ui, sans-serif',
          fontSize: fs(portrait ? 38 : 34),
          fontWeight: 800,
          align: 'left',
          letterSpacing: -0.4,
          lineHeight: 1.1,
          revealMode: 'none',
        },
        tracks: [fadeTrack('hp-s3-t-op', 220, 680)],
      }),
      ...MOTION_HEADPHONE_MATERIAL_PROFILES.map((mat, index) => {
        const yPos = portrait ? py(856 + index * 92) : py(268 + index * 96);
        const xPos = portrait ? px(360) : px(1045);
        const cardW = portrait ? px(628) : px(370);
        const accentByMat: Record<string, string> = {
          'anodized-metal': accentGold,
          'pebbled-leather': '#94a3b8',
          'woven-fabric': '#64748b',
          'matte-polymer': '#38bdf8',
        };
        return makeLayer({
          id: `hp-s3-mat-${mat.id}`,
          name: `Material Card ${mat.label}`,
          kind: 'shape',
          x: xPos,
          y: yPos,
          width: cardW,
          height: py(76),
          zIndex: 7,
          color: '#f8fafc',
          backgroundColor: 'rgba(13, 19, 30, 0.9)',
          borderColor: 'rgba(148, 163, 184, 0.28)',
          borderWidth: 1.2,
          borderRadius: 10,
          parallaxDepth: 0,
          endMs: 5500,
          shapeConfig: {
            shapeType: 'lower-third',
            accentColor: accentByMat[mat.id] ?? accentGold,
            label: mat.label,
            sublabel: `Metalness ${mat.metalness.toFixed(2)} · Roughness ${mat.roughness.toFixed(2)}`,
          },
          tracks: [fadeTrack(`hp-s3-mat-op-${index}`, 420 + index * 240, 860 + index * 240)],
        });
      }),
    ],
  };

  // Scene 4: Low-Angle Ergonomic & Acoustic Profile Study
  const scene4: MotionScene = {
    id: 'headphone-acoustic-profile',
    name: '4. Acoustic Profile Study',
    durationMs: 4800,
    background: { kind: 'studio-backdrop', color: '#182132', secondaryColor: '#06090f', grain: 0.03 },
    effects: { vignette: 0.34, colorGrade: 'none' },
    transition: 'match-dissolve',
    transitionDurationMs: 520,
    camera: makeCameraWithZoom(1.0, 1.025, 4800, 'hp-s4-cam'),
    notes: PREMIUM_HEADPHONE_REALISM_STORY.scenes[3].narration,
    layers: [
      makeLayer({
        id: 'hp-s4-3d-profile',
        name: 'Aurelia One Low-Angle Acoustic Profile',
        kind: 'object-3d',
        x: portrait ? px(360) : px(835),
        y: portrait ? py(600) : py(360),
        width: portrait ? px(630) : px(740),
        height: portrait ? px(580) : py(560),
        zIndex: 3,
        color: productColor,
        endMs: 4800,
        threeConfig: {
          primitive: 'product-headphones-over-ear',
          lightingPreset: 'soft-product',
          accentColor: accentGold,
          metalness: 0.24,
          roughness: 0.42,
          turntable: {
            axis: 'y',
            speed: -0.26,
            easing: 'ease-in-out',
            durationMs: 4600,
            holdAtEnd: true,
          },
          camera: {
            orbitEnabled: true,
            orbitSpeed: 0.14,
            radius: portrait ? 5.55 : 5.35,
            elevation: 1.15,
            targetYOffset: -0.05,
            framingPreset: portrait ? 'portrait' : 'landscape',
          },
        },
      }),
      makeLayer({
        id: 'hp-s4-kicker',
        name: 'Acoustic Profile Kicker',
        kind: 'text',
        x: portrait ? px(48) : px(68),
        y: portrait ? py(110) : py(184),
        width: portrait ? px(624) : px(390),
        height: py(32),
        anchorX: 0,
        anchorY: 0.5,
        zIndex: 7,
        color: accentGold,
        parallaxDepth: 0,
        endMs: 4800,
        textConfig: {
          content: 'ERGONOMIC ACOUSTIC PROFILE',
          fontFamily: '"IBM Plex Mono", monospace',
          fontSize: fs(portrait ? 17 : 15),
          fontWeight: 700,
          align: 'left',
          letterSpacing: 1.6,
          lineHeight: 1.2,
          revealMode: 'none',
        },
        tracks: [fadeTrack('hp-s4-k-op', 140, 560)],
      }),
      makeLayer({
        id: 'hp-s4-title',
        name: 'Acoustic Profile Title',
        kind: 'text',
        x: portrait ? px(48) : px(68),
        y: portrait ? py(168) : py(244),
        width: portrait ? px(624) : px(390),
        height: py(62),
        anchorX: 0,
        anchorY: 0.5,
        zIndex: 7,
        color: '#f8fafc',
        parallaxDepth: 0,
        endMs: 4800,
        textConfig: {
          content: 'Balanced Isolation',
          fontFamily: '"Plus Jakarta Sans", system-ui, sans-serif',
          fontSize: fs(portrait ? 40 : 38),
          fontWeight: 800,
          align: 'left',
          letterSpacing: -0.4,
          lineHeight: 1.1,
          revealMode: 'none',
        },
        tracks: [fadeTrack('hp-s4-t-op', 220, 680)],
      }),
      makeLayer({
        id: 'hp-s4-card-seal',
        name: 'Acoustic Seal Spec Card',
        kind: 'shape',
        x: portrait ? px(360) : px(262),
        y: portrait ? py(982) : py(364),
        width: portrait ? px(624) : px(388),
        height: py(84),
        zIndex: 7,
        color: '#f8fafc',
        backgroundColor: 'rgba(13, 19, 30, 0.9)',
        borderColor: 'rgba(212, 163, 89, 0.35)',
        borderWidth: 1.2,
        borderRadius: 10,
        parallaxDepth: 0,
        endMs: 4800,
        shapeConfig: {
          shapeType: 'lower-third',
          accentColor: accentGold,
          label: 'Contoured Over-Ear Seal',
          sublabel: 'Pebbled leather cushions · Woven inner driver mesh',
        },
        tracks: [fadeTrack('hp-s4-c1-op', 420, 920)],
      }),
      makeLayer({
        id: 'hp-s4-card-arch',
        name: 'Headband Ergonomics Card',
        kind: 'shape',
        x: portrait ? px(360) : px(262),
        y: portrait ? py(1088) : py(468),
        width: portrait ? px(624) : px(388),
        height: py(84),
        zIndex: 7,
        color: '#f8fafc',
        backgroundColor: 'rgba(13, 19, 30, 0.9)',
        borderColor: 'rgba(148, 163, 184, 0.28)',
        borderWidth: 1.2,
        borderRadius: 10,
        parallaxDepth: 0,
        endMs: 4800,
        shapeConfig: {
          shapeType: 'lower-third',
          accentColor: '#38bdf8',
          label: 'Articulated Gimbal Yokes',
          sublabel: 'Machined anodized arms · Even studio clamping geometry',
        },
        tracks: [fadeTrack('hp-s4-c2-op', 680, 1180)],
      }),
    ],
  };

  // Scene 5: Elevated Studio Packshot Finale
  const scene5: MotionScene = {
    id: 'headphone-finale-packshot',
    name: '5. Studio Packshot Finale',
    durationMs: 4500,
    background: { kind: 'studio-backdrop', color: '#1b2434', secondaryColor: '#070a10', grain: 0.03 },
    effects: { vignette: 0.36, colorGrade: 'none' },
    transition: 'fade',
    transitionDurationMs: 600,
    camera: makeCameraWithZoom(1.03, 1.0, 4500, 'hp-s5-cam'),
    notes: PREMIUM_HEADPHONE_REALISM_STORY.scenes[4].narration,
    layers: [
      makeLayer({
        id: 'hp-s5-3d-packshot',
        name: 'Aurelia One Packshot',
        kind: 'object-3d',
        x: portrait ? px(360) : px(640),
        y: portrait ? py(640) : py(308),
        width: portrait ? px(620) : px(740),
        height: portrait ? px(600) : py(430),
        zIndex: 3,
        color: productColor,
        endMs: 4500,
        threeConfig: {
          primitive: 'product-headphones-over-ear',
          lightingPreset: 'soft-product',
          accentColor: accentGold,
          metalness: 0.24,
          roughness: 0.42,
          turntable: {
            axis: 'y',
            speed: 0.16,
            easing: 'ease-out',
            durationMs: 4200,
            holdAtEnd: true,
          },
          camera: {
            orbitEnabled: true,
            orbitSpeed: -0.07,
            radius: portrait ? 6.1 : 5.75,
            elevation: 2.05,
            targetYOffset: 0,
            framingPreset: portrait ? 'portrait' : 'landscape',
          },
        },
      }),
      makeLayer({
        id: 'hp-s5-kicker',
        name: 'Finale Edition Kicker',
        kind: 'text',
        x: px(portrait ? 360 : 640),
        y: portrait ? py(122) : py(56),
        width: portrait ? px(620) : px(640),
        height: py(32),
        anchorX: 0.5,
        anchorY: 0.5,
        zIndex: 7,
        color: accentGold,
        parallaxDepth: 0,
        endMs: 4500,
        textConfig: {
          content: 'REFERENCE STUDIO EDITION',
          fontFamily: '"IBM Plex Mono", monospace',
          fontSize: fs(portrait ? 19 : 19),
          fontWeight: 700,
          align: 'center',
          letterSpacing: 2.0,
          lineHeight: 1.2,
          revealMode: 'none',
        },
        tracks: [fadeTrack('hp-s5-k-op', 200, 680)],
      }),
      makeLayer({
        id: 'hp-s5-wordmark',
        name: 'Finale Wordmark',
        kind: 'text',
        x: px(portrait ? 360 : 640),
        y: portrait ? py(194) : py(564),
        width: portrait ? px(620) : px(680),
        height: py(58),
        anchorX: 0.5,
        anchorY: 0.5,
        zIndex: 7,
        color: '#f8fafc',
        parallaxDepth: 0,
        endMs: 4500,
        textConfig: {
          content: 'AURELIA ONE',
          fontFamily: '"Plus Jakarta Sans", system-ui, sans-serif',
          fontSize: fs(portrait ? 58 : 46),
          fontWeight: 900,
          align: 'center',
          letterSpacing: 1.4,
          lineHeight: 1.05,
          revealMode: 'none',
        },
        tracks: [fadeTrack('hp-s5-w-op', 280, 780)],
      }),
      makeLayer({
        id: 'hp-s5-closing',
        name: 'Closing Subtitle',
        kind: 'text',
        x: px(portrait ? 360 : 640),
        y: portrait ? py(1110) : py(626),
        width: portrait ? px(600) : px(640),
        height: py(40),
        anchorX: 0.5,
        anchorY: 0.5,
        zIndex: 7,
        color: '#cbd5e1',
        parallaxDepth: 0,
        endMs: 4500,
        textConfig: {
          content: 'Designed for studio precision.',
          fontFamily: '"Plus Jakarta Sans", system-ui, sans-serif',
          fontSize: fs(portrait ? 26 : 22),
          fontWeight: 600,
          align: 'center',
          letterSpacing: 0.2,
          lineHeight: 1.25,
          revealMode: 'none',
        },
        tracks: [fadeTrack('hp-s5-c-op', 460, 1020)],
      }),
    ],
  };

  return [scene1, scene2, scene3, scene4, scene5];
}

/**
 * Builds the complete, schema-valid 5-scene Premium Headphone Product Advertisement
 * supporting both landscape (16:9) and portrait (9:16) exports with soft-product HDRI IBL,
 * 4-material PBR response, full 360-degree turntable, macro material study, and grounded reflections.
 */
export function createPremiumHeadphoneRealismProject(
  options: RealismDemoProjectOptions = {},
): MotionProject {
  const aspectRatio: '16:9' | '9:16' = options.aspectRatio ?? '16:9';
  const defaultDims = aspectRatio === '9:16' ? { width: 720, height: 1280 } : { width: 1280, height: 720 };
  const width = options.width ?? defaultDims.width;
  const height = options.height ?? defaultDims.height;
  const fps: MotionFps = options.fps ?? 30;

  const scenes = buildPremiumHeadphoneScenesForDimensions(width, height);
  const landscapeScenes = aspectRatio === '16:9' ? scenes : buildPremiumHeadphoneScenesForDimensions(1280, 720);
  const portraitScenes = aspectRatio === '9:16' ? scenes : buildPremiumHeadphoneScenesForDimensions(720, 1280);

  const now = '2026-12-18T16:17:39.617Z';
  const project: MotionProject = {
    id: options.projectId ?? (aspectRatio === '9:16' ? 'premium-headphone-realism-portrait' : 'premium-headphone-realism-landscape'),
    title: PREMIUM_HEADPHONE_REALISM_STORY.title,
    schemaVersion: 1,
    createdAt: now,
    updatedAt: now,
    revision: 1,
    aspectRatio,
    width,
    height,
    fps,
    scenes,
    assets: [],
    audioTracks: [],
    templateId: 'realism-premium-headphones',
    aiMeta: {
      sourceStoryId: PREMIUM_HEADPHONE_REALISM_STORY.sourceStoryId,
      styleName: PREMIUM_HEADPHONE_REALISM_STORY.resolvedStyleName,
      primaryStyleId: PREMIUM_HEADPHONE_REALISM_STORY.primaryStyleId,
      language: 'en',
      narrationScript: PREMIUM_HEADPHONE_REALISM_STORY.scenes.map(s => s.narration).join(' '),
      sourceAccuracyNote: PREMIUM_HEADPHONE_REALISM_STORY.sourceAccuracyNote,
      productionBible: {
        palette: PREMIUM_HEADPHONE_REALISM_STORY.productionBible.palette,
        lighting: PREMIUM_HEADPHONE_REALISM_STORY.productionBible.lighting,
        cameraMotif: PREMIUM_HEADPHONE_REALISM_STORY.productionBible.cameraMotif,
        characters: [],
      },
    },
    aspectVariants: {
      '16:9': { width: aspectRatio === '16:9' ? width : 1280, height: aspectRatio === '16:9' ? height : 720, scenes: landscapeScenes },
      '9:16': { width: aspectRatio === '9:16' ? width : 720, height: aspectRatio === '9:16' ? height : 1280, scenes: portraitScenes },
    },
  };

  MotionProjectSchema.parse(project);
  return project;
}
