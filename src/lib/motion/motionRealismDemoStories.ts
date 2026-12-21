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
 * GOVERNANCE INVARIANT:
 * This 19.1 MB GLB exceeds the 2 MiB production asset budget and lacks approved runtime
 * verification metadata, so `reviewStatus` MUST remain `'pending'` and `fallbackPolicy`
 * MUST remain `'none'`. The project owner's explicit authorization record is preserved
 * in `ownerApprovalOverride`, while production paths remain fail-closed and interactive
 * viewing uses the approved non-production local review-preview session.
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
    retrievedAt: '2026-12-19T15:00:13.349Z',
    author: 'Heidi Schlehlein',
  }),
  units: 'm',
  unitScale: 1,
  pivot: Object.freeze([0, 0, 0]) as unknown as [number, number, number],
  memoryBudgetBytes: 201_326_592,
  fallbackPrimitive: 'medical-molecule',
  fallbackPolicy: 'none',
  reviewStatus: 'pending',
  ownerApprovalOverride: Object.freeze({
    approvedBy: 'Project owner (explicit approval)',
    approvedAt: '2026-12-21T02:03:00.000Z',
    note: 'Owner-authorized for local QA review and study. Because this 19.1 MB GLB exceeds the 2 MiB production asset budget and lacks approved runtime triangle/texture telemetry, reviewStatus remains pending and production rendering stays fail-closed.',
    outstandingChecks: [
      '19,120,700-byte GLB exceeds the 2 MiB production asset budget.',
      'Scientific anatomy, decoded GPU memory, and target-device performance QA remain pending.',
      'Runtime binary/triangle/texture approval metadata is not yet verified.',
    ],
  }),
});

/**
 * Compatibility alias pointing to the canonical pending manifest with its preserved
 * owner-authorization record. Never marks the oversized NIH mesh production-approved.
 */
export const NIH3D_GLOMERULUS_MANIFEST_OWNER_APPROVED = NIH3D_GLOMERULUS_MANIFEST_PENDING;

export function createKidneyGlomerulusGltfManifest(): MotionGltfManifestEntry {
  return {
    ...NIH3D_GLOMERULUS_MANIFEST_PENDING,
    license: { ...NIH3D_GLOMERULUS_MANIFEST_PENDING.license },
    pivot: [...NIH3D_GLOMERULUS_MANIFEST_PENDING.pivot] as [number, number, number],
    ownerApprovalOverride: NIH3D_GLOMERULUS_MANIFEST_PENDING.ownerApprovalOverride
      ? {
          ...NIH3D_GLOMERULUS_MANIFEST_PENDING.ownerApprovalOverride,
          outstandingChecks: [...NIH3D_GLOMERULUS_MANIFEST_PENDING.ownerApprovalOverride.outstandingChecks],
        }
      : undefined,
  };
}

export interface RealismDemoProjectOptions {
  projectId?: string;
  aspectRatio?: '16:9' | '9:16';
  width?: number;
  height?: number;
  fps?: MotionFps;
}

export const KIDNEY_GLOMERULUS_REALISM_STORY: MotionAiStoryboard = MotionAiStoryboardSchema.parse({
  title: 'Kidney Glomerulus — Scientific Visualization',
  hook: 'Inside the renal corpuscle: how a capillary tuft filters plasma into primary filtrate.',
  aspectRatio: '16:9',
  width: 1280,
  height: 720,
  fps: 30,
  language: 'English',
  primaryStyleId: 'technical-3d-cutaway',
  resolvedStyleName: 'Scientific Clinical 3D & Schematic',
  pacingProfile: 'educational-visual',
  sourceStoryId: 'kidney-glomerulus-realism-v1',
  sourceAccuracyNote:
    'Gross glomerular geometry uses NIH 3D entry 3DPX-023604 v2 (Heidi Schlehlein / Human Reference Atlas, CC BY 4.0) gated behind QA review; microscopic filtration barrier and tubule pathways are presented as explicitly labelled explanatory schematics.',
  productionBible: {
    palette: ['#07111d', '#0f1f33', '#38bdf8', '#f8fafc', '#f43f5e'],
    lighting: 'scientific-clinical neutral studio HDRI with crisp anatomical rim separation',
    cameraMotif: 'Measured clinical orbital inspection paired with clear schematic cross-sections',
    soundDesign: 'Measured clinical ambience with crisp telemetry pings and clean cutaway transitions',
    characters: [],
  },
  usageEstimate: {
    model: 'native-curated-storyboard',
    estimatedCalls: 0,
    estimatedTokens: 0,
    costNotice: 'Built-in curated scientific storyboard; zero LLM API calls required.',
    exportBudgetRatio: 0.28,
  },
  scenes: [
    {
      id: 'glomerulus-gross-overview',
      title: 'Gross Glomerular Architecture',
      kicker: 'RENAL CORPUSCLE · NIH 3D FTU',
      durationMs: 5200,
      archetype: 'hero-hook',
      narration:
        'Each human kidney contains roughly one million nephrons, each anchored by a glomerulus — a dense microvascular tuft enclosed within Bowman’s capsule.',
      captionText: 'A dense capillary tuft inside Bowman’s capsule begins renal filtration.',
      visualDirection:
        'Establish the NIH 3D Glomerulus Functional Tissue Unit under scientific-clinical lighting with a slow orbital sweep.',
      visualModality: 'scientific-visualization',
      cameraMove: 'camera-orbit',
      transition: 'fade',
      requiredAssets: ['nih3d-kidney-glomerulus-ftu'],
    },
    {
      id: 'glomerulus-vascular-poles',
      title: 'Afferent & Efferent Vascular Poles',
      kicker: 'MICROVASCULAR HEMODYNAMICS',
      durationMs: 5000,
      archetype: 'process-flow',
      narration:
        'Blood enters through a wider afferent arteriole and exits via a narrower efferent arteriole, maintaining the hydrostatic pressure required for filtration.',
      captionText: 'Wider afferent inflow and narrower efferent outflow sustain filtration pressure.',
      visualDirection:
        'Frame the vascular pole of the NIH 3D glomerulus with hemodynamic callout cards showing inflow and outflow pressure differentials.',
      visualModality: 'scientific-visualization',
      cameraMove: 'camera-push-in',
      transition: 'crossfade',
      requiredAssets: ['nih3d-kidney-glomerulus-ftu'],
    },
    {
      id: 'glomerulus-capillary-tuft',
      title: 'Capillary Tuft Surface Architecture',
      kicker: 'ANASTOMOSING CAPILLARY LOOPS',
      durationMs: 5000,
      archetype: 'data-telemetry',
      narration:
        'Branching capillary loops multiply the effective filtration surface area across the corpuscle while supporting steady laminar plasma delivery.',
      captionText: 'Anastomosing loops expand total plasma filtration surface area.',
      visualDirection:
        'Inspect the branching capillary loops with a closer clinical orbit and concise quantitative telemetry cards.',
      visualModality: 'scientific-visualization',
      cameraMove: 'camera-orbit',
      transition: 'match-dissolve',
      requiredAssets: ['nih3d-kidney-glomerulus-ftu'],
    },
    {
      id: 'filtration-barrier',
      title: 'Three-Layer Filtration Barrier',
      kicker: 'EXPLANATORY MICROSCOPIC SCHEMATIC',
      durationMs: 6000,
      archetype: 'cutaway-cross-section',
      narration:
        'At microscopic scale, plasma crosses fenestrated endothelium, the negatively charged glomerular basement membrane, and podocyte slit diaphragms — retaining red blood cells and albumin while passing water, glucose, and electrolytes.',
      captionText: 'Endothelium, basement membrane, and podocyte pedicels enforce selective filtration.',
      visualDirection:
        'Switch cleanly to a standalone labelled vector schematic detailing endothelium, basement membrane, podocytes, and selective filtration without faking microscopic detail in the 3D mesh.',
      visualModality: 'illustration',
      cameraMove: 'camera-push-in',
      transition: 'crossfade',
      requiredAssets: [],
    },
    {
      id: 'filtrate-path',
      title: 'Bowman’s Space to Renal Tubule',
      kicker: 'FILTRATE COLLECTION PATHWAY',
      durationMs: 5400,
      archetype: 'process-flow',
      narration:
        'Cell-free ultrafiltrate collects inside Bowman’s space and flows out the urinary pole into the proximal convoluted tubule for regulated reabsorption.',
      captionText: 'Ultrafiltrate exits Bowman’s space into the proximal renal tubule.',
      visualDirection:
        'Pair the Bowman’s space to renal tubule schematic with a compact spatial reference of the NIH 3D glomerulus mesh.',
      visualModality: 'scientific-visualization',
      cameraMove: 'camera-pan',
      transition: 'crossfade',
      requiredAssets: ['nih3d-kidney-glomerulus-ftu'],
    },
    {
      id: 'glomerulus-clinical-summary',
      title: 'Summary & Provenance Attribution',
      kicker: 'HUMAN REFERENCE ATLAS · CC BY 4.0',
      durationMs: 4800,
      archetype: 'cinematic-finale',
      narration:
        'Together, gross glomerular geometry and selective barrier physiology filter roughly 180 liters of plasma daily. 3D reference model by Heidi Schlehlein, Human Reference Atlas, NIH 3D entry 3DPX-023604.',
      captionText: '180 L/day plasma filtration · NIH 3D 3DPX-023604 (CC BY 4.0).',
      visualDirection:
        'Pull back to a balanced hero view of the glomerulus with summary metrics and explicit CC BY 4.0 scientific attribution.',
      visualModality: 'scientific-visualization',
      cameraMove: 'camera-pull-out',
      transition: 'fade',
      requiredAssets: ['nih3d-kidney-glomerulus-ftu'],
    },
  ],
});

export interface PremiumHeadphoneRealismBrief {
  title: string;
  productName: string;
  visualModality: 'realistic-3d';
  requiredAssets: readonly ['product-headphones-over-ear'];
  lightingPreset: MotionThreeLightingPreset;
  hdriSlug: string;
  materialProfileIds: readonly string[];
  aspectRatios: readonly ('16:9' | '9:16')[];
}

export const PREMIUM_HEADPHONE_REALISM_BRIEF: Readonly<PremiumHeadphoneRealismBrief> = Object.freeze({
  title: 'Aurelia One — Studio Headphone Commercial',
  productName: 'Aurelia One',
  visualModality: 'realistic-3d',
  requiredAssets: Object.freeze(['product-headphones-over-ear'] as const),
  lightingPreset: 'soft-product',
  hdriSlug: getMotionThreeHdriSlugForLightingPreset('soft-product') ?? 'studio_small_09',
  materialProfileIds: Object.freeze(MOTION_HEADPHONE_MATERIAL_PROFILES.map(profile => profile.id)),
  aspectRatios: Object.freeze(['16:9', '9:16'] as const),
});

export const PREMIUM_HEADPHONE_REALISM_STORY: MotionAiStoryboard = MotionAiStoryboardSchema.parse({
  title: 'Aurelia One — Studio Headphone Commercial',
  hook: 'Precision-machined acoustics sculpted in anodized aluminum, pebbled leather, woven mesh, and satin polymer.',
  aspectRatio: '16:9',
  width: 1280,
  height: 720,
  fps: 30,
  language: 'English',
  primaryStyleId: 'minimal-object-studio',
  resolvedStyleName: 'Luxury 3D Product Studio Commercial',
  pacingProfile: 'cinematic-documentary',
  sourceStoryId: 'premium-headphone-realism-v1',
  sourceAccuracyNote:
    'Rendered with the dedicated procedural over-ear headphone mesh (product-headphones-over-ear), 4 calibrated PBR materials, and studio_small_09 PMREM HDRI lighting.',
  productionBible: {
    palette: ['#070a10', '#1b2434', '#d4a359', '#f8fafc', '#38bdf8'],
    lighting: 'soft-product studio HDRI (studio_small_09) with warm champagne rim highlights and grounded reflections',
    cameraMotif: 'Controlled studio reveal, exact 360-degree turntable, macro material inspection, and elevated packshot',
    soundDesign: 'Minimal luxury room tone, tactile metallic clicks, subtle turntable sweep, and deep studio packshot resolve',
    characters: [],
  },
  usageEstimate: {
    model: 'native-curated-storyboard',
    estimatedCalls: 0,
    estimatedTokens: 0,
    costNotice: 'Built-in curated commercial storyboard; zero LLM API calls required.',
    exportBudgetRatio: 0.24,
  },
  scenes: [
    {
      id: 'headphone-hero-reveal',
      title: 'Studio Silhouette Reveal',
      kicker: 'ACOUSTIC REFERENCE SERIES',
      durationMs: 4800,
      archetype: 'hero-hook',
      narration: 'Meet Aurelia One — closed-back studio headphones engineered for uncolored acoustic precision.',
      captionText: 'Aurelia One. Engineered for uncolored studio precision.',
      visualDirection:
        'Reveal the over-ear headphone silhouette under soft-product HDRI lighting with controlled studio key reflections.',
      visualModality: 'realistic-3d',
      cameraMove: 'camera-push-in',
      transition: 'fade',
      requiredAssets: ['product-headphones-over-ear'],
    },
    {
      id: 'headphone-turntable-360',
      title: '360° Studio Turntable',
      kicker: 'FULL INDUSTRIAL DESIGN INSPECTION',
      durationMs: 6000,
      archetype: 'process-flow',
      narration:
        'A full three-hundred-sixty-degree revolution reveals continuous stitched headband geometry, articulated anodized yokes, and damped acoustic earcups.',
      captionText: '360° silhouette study: stitched arch, articulated yokes, closed-back cups.',
      visualDirection:
        'Execute an exact 360-degree linear turntable revolution over six seconds with timed engineering callouts at 120° and 240°.',
      visualModality: 'realistic-3d',
      cameraMove: 'camera-orbit',
      transition: 'crossfade',
      requiredAssets: ['product-headphones-over-ear'],
    },
    {
      id: 'headphone-macro-materials',
      title: 'Macro Material Study',
      kicker: 'FOUR CALIBRATED PBR MATERIALS',
      durationMs: 5500,
      archetype: 'data-telemetry',
      narration:
        'Four physically calibrated surfaces work in concert: brushed anodized aluminum, pebbled leather earpads, acoustically transparent woven mesh, and matte polymer shells.',
      captionText: 'Anodized metal, pebbled leather, woven acoustic fabric, and matte polymer.',
      visualDirection:
        'Move into a close-up macro camera radius highlighting specular separation across all four calibrated PBR material profiles.',
      visualModality: 'realistic-3d',
      cameraMove: 'camera-orbit',
      transition: 'crossfade',
      requiredAssets: ['product-headphones-over-ear'],
    },
    {
      id: 'headphone-acoustic-profile',
      title: 'Ergonomic Acoustic Profile',
      kicker: 'BALANCED ISOLATION',
      durationMs: 4800,
      archetype: 'comparison-split',
      narration:
        'Contoured over-ear seals isolate studio monitoring while precision gimbal yokes distribute clamping force evenly across long sessions.',
      captionText: 'Contoured over-ear seal and articulated gimbal ergonomics.',
      visualDirection:
        'Low-angle profile framing paired with crisp acoustic isolation and ergonomic engineering callout cards.',
      visualModality: 'realistic-3d',
      cameraMove: 'camera-pan',
      transition: 'match-dissolve',
      requiredAssets: ['product-headphones-over-ear'],
    },
    {
      id: 'headphone-finale-packshot',
      title: 'Studio Packshot Finale',
      kicker: 'REFERENCE STUDIO EDITION',
      durationMs: 4500,
      archetype: 'cinematic-finale',
      narration: 'Aurelia One. Reference Studio Edition — designed for studio precision.',
      captionText: 'Aurelia One — Designed for studio precision.',
      visualDirection:
        'Settle into an elevated hero packshot with warm gold rim highlight and centered luxury wordmark.',
      visualModality: 'realistic-3d',
      cameraMove: 'camera-pull-out',
      transition: 'fade',
      requiredAssets: ['product-headphones-over-ear'],
    },
  ],
});

function makeLayer(
  overrides: Partial<MotionLayer> & Pick<MotionLayer, 'id' | 'name' | 'kind' | 'x' | 'y' | 'width' | 'height' | 'endMs'>,
): MotionLayer {
  return {
    scaleX: 1,
    scaleY: 1,
    rotation: 0,
    opacity: 1,
    anchorX: 0.5,
    anchorY: 0.5,
    zIndex: 4,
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
    tracks: [],
    ...overrides,
  };
}

function fadeTrack(id: string, startMs: number, endMs: number) {
  return {
    id,
    property: 'opacity' as const,
    keyframes: [
      { id: `${id}-0`, timeMs: startMs, value: 0, easing: 'ease-out' as const },
      { id: `${id}-1`, timeMs: endMs, value: 1, easing: 'ease-out' as const },
    ],
  };
}

function makeCameraWithZoom(fromZoom: number, toZoom: number, durationMs: number, idPrefix: string) {
  const cam = createDefaultCamera();
  cam.zoom = fromZoom;
  cam.tracks = [
    {
      id: `${idPrefix}-zoom`,
      property: 'camZoom',
      keyframes: [
        { id: `${idPrefix}-z0`, timeMs: 0, value: fromZoom, easing: 'ease-in-out' },
        { id: `${idPrefix}-z1`, timeMs: durationMs, value: toZoom, easing: 'ease-in-out' },
      ],
    },
  ];
  return cam;
}

function buildKidneyGlomerulusScenesForDimensions(width: number, height: number): MotionScene[] {
  const portrait = height > width;
  const baseW = portrait ? 720 : 1280;
  const baseH = portrait ? 1280 : 720;
  const px = (v: number) => Math.round((v / baseW) * width);
  const py = (v: number) => Math.round((v / baseH) * height);
  const fs = (v: number) => Math.max(12, Math.round((v / baseW) * width));
  const layout: GlomerulusSchematicLayout = portrait ? 'portrait' : 'landscape';

  const cyanAccent = '#38bdf8';
  const arterialRose = '#fb7185';
  const manifestForLayer = () => createKidneyGlomerulusGltfManifest();

  // Scene 1: Gross Glomerular Architecture (NIH 3D FTU)
  const scene1: MotionScene = {
    id: 'glomerulus-gross-overview',
    name: '1. Gross Glomerular Architecture',
    durationMs: 5200,
    background: { kind: 'studio-backdrop', color: '#0f2035', secondaryColor: '#060c16', grain: 0.02 },
    effects: { vignette: 0.28, colorGrade: 'none' },
    transition: 'fade',
    transitionDurationMs: 450,
    camera: makeCameraWithZoom(1.0, 1.03, 5200, 'glom-s1-cam'),
    notes: KIDNEY_GLOMERULUS_REALISM_STORY.scenes[0].narration,
    soundCues: [
      { timeMs: 0, label: 'Clinical studio ambience swell', kind: 'ambience' },
      { timeMs: 320, label: 'Anatomical hero reveal', kind: 'whoosh' },
    ],
    layers: [
      makeLayer({
        id: 'glom-s1-3d-hero',
        name: 'NIH 3D Kidney Glomerulus FTU',
        kind: 'object-3d',
        x: portrait ? px(360) : px(830),
        y: portrait ? py(640) : py(360),
        width: portrait ? px(600) : px(680),
        height: portrait ? py(540) : py(540),
        zIndex: 3,
        color: '#e11d48',
        endMs: 5200,
        threeConfig: {
          primitive: 'medical-molecule',
          lightingPreset: 'scientific-clinical',
          accentColor: cyanAccent,
          gltfAsset: manifestForLayer(),
          turntable: { axis: 'y', speed: 0.34, easing: 'linear' },
          camera: {
            orbitEnabled: true,
            orbitSpeed: 0.14,
            radius: portrait ? 5.6 : 5.2,
            elevation: 1.2,
            framingPreset: portrait ? 'portrait' : 'landscape',
          },
        },
      }),
      makeLayer({
        id: 'glom-s1-kicker',
        name: 'Series Kicker',
        kind: 'text',
        x: portrait ? px(44) : px(64),
        y: portrait ? py(98) : py(166),
        width: portrait ? px(632) : px(410),
        height: py(32),
        anchorX: 0,
        anchorY: 0.5,
        zIndex: 7,
        color: cyanAccent,
        parallaxDepth: 0,
        endMs: 5200,
        textConfig: {
          content: 'RENAL CORPUSCLE · NIH 3D FTU',
          fontFamily: '"IBM Plex Mono", monospace',
          fontSize: fs(portrait ? 17 : 15),
          fontWeight: 700,
          align: 'left',
          letterSpacing: 1.6,
          lineHeight: 1.2,
          revealMode: 'none',
        },
        tracks: [fadeTrack('glom-s1-k-op', 120, 520)],
      }),
      makeLayer({
        id: 'glom-s1-title',
        name: 'Glomerulus Hero Title',
        kind: 'text',
        x: portrait ? px(44) : px(64),
        y: portrait ? py(162) : py(252),
        width: portrait ? px(632) : px(410),
        height: portrait ? py(74) : py(110),
        anchorX: 0,
        anchorY: 0.5,
        zIndex: 7,
        color: '#f8fafc',
        parallaxDepth: 0,
        endMs: 5200,
        textConfig: {
          content: 'Kidney Glomerulus',
          fontFamily: '"Plus Jakarta Sans", system-ui, sans-serif',
          fontSize: fs(portrait ? 48 : 44),
          fontWeight: 800,
          align: 'left',
          letterSpacing: -0.6,
          lineHeight: 1.08,
          revealMode: 'none',
        },
        tracks: [fadeTrack('glom-s1-t-op', 220, 680)],
      }),
      makeLayer({
        id: 'glom-s1-subtitle',
        name: 'Glomerulus Subtitle',
        kind: 'text',
        x: portrait ? px(44) : px(64),
        y: portrait ? py(274) : py(368),
        width: portrait ? px(620) : px(400),
        height: py(96),
        anchorX: 0,
        anchorY: 0.5,
        zIndex: 7,
        color: '#cbd5e1',
        parallaxDepth: 0,
        endMs: 5200,
        textConfig: {
          content: 'Microvascular capillary tuft inside Bowman’s capsule initiating renal plasma filtration.',
          fontFamily: '"Plus Jakarta Sans", system-ui, sans-serif',
          fontSize: fs(portrait ? 22 : 20),
          fontWeight: 500,
          align: 'left',
          letterSpacing: 0,
          lineHeight: 1.35,
          revealMode: 'none',
        },
        tracks: [fadeTrack('glom-s1-sub-op', 420, 920)],
      }),
      makeLayer({
        id: 'glom-s1-spec-card',
        name: 'Gross Specimen Metadata',
        kind: 'shape',
        x: portrait ? px(360) : px(266),
        y: portrait ? py(1090) : py(516),
        width: portrait ? px(628) : px(404),
        height: py(78),
        zIndex: 7,
        color: '#f8fafc',
        backgroundColor: 'rgba(9, 18, 31, 0.9)',
        borderColor: 'rgba(56, 189, 248, 0.35)',
        borderWidth: 1.2,
        borderRadius: 10,
        parallaxDepth: 0,
        endMs: 5200,
        shapeConfig: {
          shapeType: 'lower-third',
          accentColor: cyanAccent,
          label: 'Human Reference Atlas FTU',
          sublabel: 'NIH 3D 3DPX-023604 v2 · Gross anatomical geometry',
        },
        tracks: [fadeTrack('glom-s1-card-op', 640, 1140)],
      }),
    ],
  };

  // Scene 2: Afferent & Efferent Vascular Poles
  const scene2: MotionScene = {
    id: 'glomerulus-vascular-poles',
    name: '2. Vascular Poles & Pressure',
    durationMs: 5000,
    background: { kind: 'studio-backdrop', color: '#102136', secondaryColor: '#060c16', grain: 0.02 },
    effects: { vignette: 0.28, colorGrade: 'none' },
    transition: 'crossfade',
    transitionDurationMs: 480,
    camera: makeCameraWithZoom(1.0, 1.03, 5000, 'glom-s2-cam'),
    notes: KIDNEY_GLOMERULUS_REALISM_STORY.scenes[1].narration,
    soundCues: [
      { timeMs: 180, label: 'Hemodynamic pole focus', kind: 'ping' },
      { timeMs: 760, label: 'Pressure callout beat', kind: 'click' },
    ],
    layers: [
      makeLayer({
        id: 'glom-s2-3d-poles',
        name: 'NIH 3D Glomerulus Vascular Poles',
        kind: 'object-3d',
        x: portrait ? px(360) : px(430),
        y: portrait ? py(530) : py(360),
        width: portrait ? px(610) : px(680),
        height: portrait ? py(520) : py(540),
        zIndex: 3,
        color: '#e11d48',
        endMs: 5000,
        threeConfig: {
          primitive: 'medical-molecule',
          lightingPreset: 'scientific-clinical',
          accentColor: arterialRose,
          gltfAsset: manifestForLayer(),
          turntable: { axis: 'y', speed: 0.42, easing: 'ease-in-out', durationMs: 4600, holdAtEnd: true },
          camera: {
            orbitEnabled: true,
            orbitSpeed: -0.18,
            radius: portrait ? 5.1 : 4.85,
            elevation: 0.9,
            framingPreset: portrait ? 'portrait' : 'landscape',
          },
        },
      }),
      makeLayer({
        id: 'glom-s2-kicker',
        name: 'Vascular Pole Kicker',
        kind: 'text',
        x: portrait ? px(44) : px(816),
        y: portrait ? py(92) : py(148),
        width: portrait ? px(632) : px(400),
        height: py(32),
        anchorX: 0,
        anchorY: 0.5,
        zIndex: 7,
        color: arterialRose,
        parallaxDepth: 0,
        endMs: 5000,
        textConfig: {
          content: 'VASCULAR POLE HEMODYNAMICS',
          fontFamily: '"IBM Plex Mono", monospace',
          fontSize: fs(portrait ? 17 : 15),
          fontWeight: 700,
          align: 'left',
          letterSpacing: 1.6,
          lineHeight: 1.2,
          revealMode: 'none',
        },
        tracks: [fadeTrack('glom-s2-k-op', 140, 520)],
      }),
      makeLayer({
        id: 'glom-s2-title',
        name: 'Vascular Pole Title',
        kind: 'text',
        x: portrait ? px(44) : px(816),
        y: portrait ? py(152) : py(212),
        width: portrait ? px(632) : px(400),
        height: py(66),
        anchorX: 0,
        anchorY: 0.5,
        zIndex: 7,
        color: '#f8fafc',
        parallaxDepth: 0,
        endMs: 5000,
        textConfig: {
          content: 'Hydrostatic Filtration Drive',
          fontFamily: '"Plus Jakarta Sans", system-ui, sans-serif',
          fontSize: fs(portrait ? 38 : 34),
          fontWeight: 800,
          align: 'left',
          letterSpacing: -0.4,
          lineHeight: 1.12,
          revealMode: 'none',
        },
        tracks: [fadeTrack('glom-s2-t-op', 240, 680)],
      }),
      makeLayer({
        id: 'glom-s2-afferent',
        name: 'Afferent Arteriole Card',
        kind: 'shape',
        x: portrait ? px(360) : px(1018),
        y: portrait ? py(942) : py(364),
        width: portrait ? px(628) : px(404),
        height: py(84),
        zIndex: 7,
        color: '#f8fafc',
        backgroundColor: 'rgba(10, 19, 32, 0.9)',
        borderColor: 'rgba(251, 113, 133, 0.36)',
        borderWidth: 1.2,
        borderRadius: 10,
        parallaxDepth: 0,
        endMs: 5000,
        shapeConfig: {
          shapeType: 'lower-third',
          accentColor: arterialRose,
          label: 'Afferent Arteriole Inflow',
          sublabel: 'Wider lumen delivers high-pressure arterial blood',
        },
        tracks: [fadeTrack('glom-s2-c1-op', 420, 900)],
      }),
      makeLayer({
        id: 'glom-s2-efferent',
        name: 'Efferent Arteriole Card',
        kind: 'shape',
        x: portrait ? px(360) : px(1018),
        y: portrait ? py(1056) : py(476),
        width: portrait ? px(628) : px(404),
        height: py(84),
        zIndex: 7,
        color: '#f8fafc',
        backgroundColor: 'rgba(10, 19, 32, 0.9)',
        borderColor: 'rgba(56, 189, 248, 0.34)',
        borderWidth: 1.2,
        borderRadius: 10,
        parallaxDepth: 0,
        endMs: 5000,
        shapeConfig: {
          shapeType: 'lower-third',
          accentColor: cyanAccent,
          label: 'Efferent Arteriole Outflow',
          sublabel: 'Narrower resistance vessel sustains ~55 mmHg capillary pressure',
        },
        tracks: [fadeTrack('glom-s2-c2-op', 720, 1220)],
      }),
    ],
  };

  // Scene 3: Capillary Tuft Orbital Inspection
  const scene3: MotionScene = {
    id: 'glomerulus-capillary-tuft',
    name: '3. Capillary Tuft Inspection',
    durationMs: 5000,
    background: { kind: 'studio-backdrop', color: '#0e1f34', secondaryColor: '#050b14', grain: 0.02 },
    effects: { vignette: 0.28, colorGrade: 'none' },
    transition: 'match-dissolve',
    transitionDurationMs: 480,
    camera: makeCameraWithZoom(1.0, 1.03, 5000, 'glom-s3-cam'),
    notes: KIDNEY_GLOMERULUS_REALISM_STORY.scenes[2].narration,
    soundCues: [
      { timeMs: 120, label: 'Orbital tuft scan', kind: 'whoosh' },
      { timeMs: 920, label: 'Surface telemetry beat', kind: 'ping' },
    ],
    layers: [
      makeLayer({
        id: 'glom-s3-3d-tuft',
        name: 'NIH 3D Glomerulus Capillary Loops',
        kind: 'object-3d',
        x: portrait ? px(360) : px(640),
        y: portrait ? py(570) : py(334),
        width: portrait ? px(610) : px(740),
        height: portrait ? py(510) : py(430),
        zIndex: 3,
        color: '#e11d48',
        endMs: 5000,
        threeConfig: {
          primitive: 'medical-molecule',
          lightingPreset: 'scientific-clinical',
          accentColor: cyanAccent,
          gltfAsset: manifestForLayer(),
          turntable: { axis: 'y', speed: 0.62, easing: 'linear' },
          camera: {
            orbitEnabled: true,
            orbitSpeed: 0.28,
            radius: portrait ? 4.8 : 4.5,
            elevation: 1.35,
            framingPreset: 'close-up',
          },
        },
      }),
      makeLayer({
        id: 'glom-s3-header',
        name: 'Tuft Inspection Kicker',
        kind: 'text',
        x: px(portrait ? 360 : 640),
        y: portrait ? py(98) : py(56),
        width: portrait ? px(620) : px(780),
        height: py(34),
        anchorX: 0.5,
        anchorY: 0.5,
        zIndex: 7,
        color: cyanAccent,
        parallaxDepth: 0,
        endMs: 5000,
        textConfig: {
          content: 'ANASTOMOSING CAPILLARY LOOPS · GROSS MORPHOLOGY',
          fontFamily: '"IBM Plex Mono", monospace',
          fontSize: fs(portrait ? 17 : 16),
          fontWeight: 700,
          align: 'center',
          letterSpacing: 1.5,
          lineHeight: 1.2,
          revealMode: 'none',
        },
        tracks: [fadeTrack('glom-s3-k-op', 120, 520)],
      }),
      makeLayer({
        id: 'glom-s3-metric-left',
        name: 'Nephron Count Card',
        kind: 'shape',
        x: portrait ? px(360) : px(352),
        y: portrait ? py(942) : py(618),
        width: portrait ? px(620) : px(468),
        height: py(76),
        zIndex: 7,
        color: '#f8fafc',
        backgroundColor: 'rgba(10, 19, 32, 0.9)',
        borderColor: 'rgba(56, 189, 248, 0.34)',
        borderWidth: 1.2,
        borderRadius: 10,
        parallaxDepth: 0,
        endMs: 5000,
        shapeConfig: {
          shapeType: 'lower-third',
          accentColor: cyanAccent,
          label: '~1 Million Nephrons / Kidney',
          sublabel: 'Parallel glomerular tufts maximize total plasma clearance',
        },
        tracks: [fadeTrack('glom-s3-m1-op', 420, 900)],
      }),
      makeLayer({
        id: 'glom-s3-metric-right',
        name: 'Filtration Rate Card',
        kind: 'shape',
        x: portrait ? px(360) : px(928),
        y: portrait ? py(1056) : py(618),
        width: portrait ? px(620) : px(468),
        height: py(76),
        zIndex: 7,
        color: '#f8fafc',
        backgroundColor: 'rgba(10, 19, 32, 0.9)',
        borderColor: 'rgba(251, 113, 133, 0.34)',
        borderWidth: 1.2,
        borderRadius: 10,
        parallaxDepth: 0,
        endMs: 5000,
        shapeConfig: {
          shapeType: 'lower-third',
          accentColor: arterialRose,
          label: '~125 mL/min Typical GFR',
          sublabel: 'Continuous hydrostatic filtration across coiled capillary beds',
        },
        tracks: [fadeTrack('glom-s3-m2-op', 660, 1140)],
      }),
    ],
  };

  // Scene 4: Microscopic Filtration Barrier (PURELY EXPLANATORY SCHEMATIC — ZERO 3D LAYERS)
  const scene4: MotionScene = {
    id: 'filtration-barrier',
    name: '4. Filtration Barrier Schematic',
    durationMs: 6000,
    background: { kind: 'studio-backdrop', color: '#0a1626', secondaryColor: '#050b14', grain: 0.015 },
    effects: { vignette: 0.22, colorGrade: 'none' },
    transition: 'crossfade',
    transitionDurationMs: 500,
    camera: makeCameraWithZoom(1.0, 1.015, 6000, 'glom-s4-cam'),
    notes: KIDNEY_GLOMERULUS_REALISM_STORY.scenes[3].narration,
    soundCues: [
      { timeMs: 140, label: 'Schematic cutaway reveal', kind: 'whoosh' },
      { timeMs: 1200, label: 'Selective barrier detail', kind: 'ping' },
    ],
    layers: [
      makeLayer({
        id: 'glom-s4-barrier-schematic',
        name: 'Glomerular Filtration Barrier Schematic',
        kind: 'svg',
        x: px(portrait ? 360 : 640),
        y: portrait ? py(540) : py(326),
        width: portrait ? px(656) : px(1140),
        height: portrait ? py(760) : py(536),
        zIndex: 5,
        color: '#f8fafc',
        parallaxDepth: 0,
        endMs: 6000,
        svgConfig: {
          svgMarkup: buildFiltrationBarrierSchematicSvg(layout),
          fit: 'contain',
        },
        tracks: [
          fadeTrack('glom-s4-svg-op', 120, 620),
          {
            id: 'glom-s4-svg-scale',
            property: 'scaleX',
            keyframes: [
              { id: 'glom-s4-sx0', timeMs: 0, value: 0.985, easing: 'ease-out' },
              { id: 'glom-s4-sx1', timeMs: 5600, value: 1.01, easing: 'ease-in-out' },
            ],
          },
          {
            id: 'glom-s4-svg-scaley',
            property: 'scaleY',
            keyframes: [
              { id: 'glom-s4-sy0', timeMs: 0, value: 0.985, easing: 'ease-out' },
              { id: 'glom-s4-sy1', timeMs: 5600, value: 1.01, easing: 'ease-in-out' },
            ],
          },
        ],
      }),
      makeLayer({
        id: 'glom-s4-beat-charge',
        name: 'Charge Barrier Callout',
        kind: 'shape',
        x: portrait ? px(360) : px(352),
        y: portrait ? py(1018) : py(642),
        width: portrait ? px(620) : px(520),
        height: py(66),
        zIndex: 7,
        color: '#f8fafc',
        backgroundColor: 'rgba(10, 19, 32, 0.92)',
        borderColor: 'rgba(56, 189, 248, 0.36)',
        borderWidth: 1.2,
        borderRadius: 10,
        parallaxDepth: 0,
        startMs: 1600,
        endMs: 6000,
        shapeConfig: {
          shapeType: 'lower-third',
          accentColor: cyanAccent,
          label: 'Fenestrated Endothelium + GBM',
          sublabel: 'Blocks erythrocytes & negatively charged plasma albumin',
        },
        tracks: [fadeTrack('glom-s4-b1-op', 1600, 2150)],
      }),
      makeLayer({
        id: 'glom-s4-beat-podocyte',
        name: 'Podocyte Slit Callout',
        kind: 'shape',
        x: portrait ? px(360) : px(928),
        y: portrait ? py(1110) : py(642),
        width: portrait ? px(620) : px(520),
        height: py(66),
        zIndex: 7,
        color: '#f8fafc',
        backgroundColor: 'rgba(10, 19, 32, 0.92)',
        borderColor: 'rgba(45, 212, 191, 0.36)',
        borderWidth: 1.2,
        borderRadius: 10,
        parallaxDepth: 0,
        startMs: 3400,
        endMs: 6000,
        shapeConfig: {
          shapeType: 'lower-third',
          accentColor: '#2dd4bf',
          label: 'Podocyte Pedicels & Slit Diaphragm',
          sublabel: 'Passes water, electrolytes, urea & glucose to Bowman’s space',
        },
        tracks: [fadeTrack('glom-s4-b2-op', 3400, 3950)],
      }),
    ],
  };

  // Scene 5: Bowman's Space -> Renal Tubule Pathway + Compact 3D Spatial Anchor
  const scene5: MotionScene = {
    id: 'filtrate-path',
    name: '5. Bowman’s Space to Tubule',
    durationMs: 5400,
    background: { kind: 'studio-backdrop', color: '#0c1b2e', secondaryColor: '#050b14', grain: 0.02 },
    effects: { vignette: 0.24, colorGrade: 'none' },
    transition: 'crossfade',
    transitionDurationMs: 480,
    camera: makeCameraWithZoom(1.0, 1.02, 5400, 'glom-s5-cam'),
    notes: KIDNEY_GLOMERULUS_REALISM_STORY.scenes[4].narration,
    soundCues: [
      { timeMs: 180, label: 'Ultrafiltrate pathway flow', kind: 'whoosh' },
      { timeMs: 1050, label: 'Tubule collection cue', kind: 'click' },
    ],
    layers: [
      makeLayer({
        id: 'glom-s5-process-schematic',
        name: 'Bowman Space to Proximal Tubule Diagram',
        kind: 'svg',
        x: portrait ? px(360) : px(468),
        y: portrait ? py(428) : py(360),
        width: portrait ? px(644) : px(836),
        height: portrait ? py(640) : py(560),
        zIndex: 5,
        color: '#f8fafc',
        parallaxDepth: 0,
        endMs: 5400,
        svgConfig: {
          svgMarkup: buildFiltratePathSchematicSvg(layout),
          fit: 'contain',
        },
        tracks: [fadeTrack('glom-s5-svg-op', 140, 620)],
      }),
      makeLayer({
        id: 'glom-s5-3d-anchor',
        name: 'NIH 3D Glomerulus Spatial Anchor',
        kind: 'object-3d',
        x: portrait ? px(360) : px(1062),
        y: portrait ? py(982) : py(360),
        width: portrait ? px(440) : px(320),
        height: portrait ? py(340) : py(340),
        zIndex: 4,
        color: '#e11d48',
        endMs: 5400,
        threeConfig: {
          primitive: 'medical-molecule',
          lightingPreset: 'scientific-clinical',
          accentColor: cyanAccent,
          gltfAsset: manifestForLayer(),
          turntable: { axis: 'y', speed: 0.28, easing: 'linear' },
          camera: {
            orbitEnabled: true,
            orbitSpeed: 0.1,
            radius: 5.8,
            elevation: 1.1,
            framingPreset: 'wide',
          },
        },
      }),
    ],
  };

  // Scene 6: Clinical Summary & Explicit CC BY 4.0 Attribution
  const scene6: MotionScene = {
    id: 'glomerulus-clinical-summary',
    name: '6. Clinical Summary & Attribution',
    durationMs: 4800,
    background: { kind: 'studio-backdrop', color: '#0e1e33', secondaryColor: '#050b14', grain: 0.02 },
    effects: { vignette: 0.28, colorGrade: 'none' },
    transition: 'fade',
    transitionDurationMs: 520,
    camera: makeCameraWithZoom(1.02, 1.0, 4800, 'glom-s6-cam'),
    notes: KIDNEY_GLOMERULUS_REALISM_STORY.scenes[5].narration,
    soundCues: [
      { timeMs: 180, label: 'Clinical summary settle', kind: 'ping' },
    ],
    layers: [
      makeLayer({
        id: 'glom-s6-3d-finale',
        name: 'NIH 3D Glomerulus Summary Hero',
        kind: 'object-3d',
        x: px(portrait ? 360 : 640),
        y: portrait ? py(510) : py(294),
        width: portrait ? px(580) : px(680),
        height: portrait ? py(460) : py(390),
        zIndex: 3,
        color: '#e11d48',
        endMs: 4800,
        threeConfig: {
          primitive: 'medical-molecule',
          lightingPreset: 'scientific-clinical',
          accentColor: cyanAccent,
          gltfAsset: manifestForLayer(),
          turntable: { axis: 'y', speed: 0.22, easing: 'ease-out', durationMs: 4400, holdAtEnd: true },
          camera: {
            orbitEnabled: true,
            orbitSpeed: -0.08,
            radius: portrait ? 5.9 : 5.5,
            elevation: 1.45,
            framingPreset: portrait ? 'portrait' : 'landscape',
          },
        },
      }),
      makeLayer({
        id: 'glom-s6-title',
        name: 'Clinical Summary Title',
        kind: 'text',
        x: px(portrait ? 360 : 640),
        y: portrait ? py(148) : py(546),
        width: portrait ? px(620) : px(860),
        height: portrait ? py(104) : py(56),
        anchorX: 0.5,
        anchorY: 0.5,
        zIndex: 7,
        color: '#f8fafc',
        parallaxDepth: 0,
        endMs: 4800,
        textConfig: {
          content: '180 Liters of Plasma Filtered Daily',
          fontFamily: '"Plus Jakarta Sans", system-ui, sans-serif',
          fontSize: fs(portrait ? 38 : 34),
          fontWeight: 800,
          align: 'center',
          letterSpacing: -0.4,
          lineHeight: 1.15,
          revealMode: 'none',
        },
        tracks: [fadeTrack('glom-s6-t-op', 180, 680)],
      }),
      makeLayer({
        id: 'glom-s6-attribution',
        name: 'CC BY 4.0 Scientific Attribution',
        kind: 'text',
        x: px(portrait ? 360 : 640),
        y: portrait ? py(1096) : py(636),
        width: portrait ? px(628) : px(1060),
        height: py(66),
        anchorX: 0.5,
        anchorY: 0.5,
        zIndex: 7,
        color: '#94a3b8',
        parallaxDepth: 0,
        endMs: 4800,
        textConfig: {
          content:
            '3D Reference Mesh: Heidi Schlehlein / Human Reference Atlas · NIH 3D 3DPX-023604 v2 · CC BY 4.0',
          fontFamily: '"IBM Plex Mono", monospace',
          fontSize: fs(portrait ? 17 : 16),
          fontWeight: 500,
          align: 'center',
          letterSpacing: 0.2,
          lineHeight: 1.35,
          revealMode: 'none',
        },
        tracks: [fadeTrack('glom-s6-attr-op', 360, 880)],
      }),
    ],
  };

  return [scene1, scene2, scene3, scene4, scene5, scene6];
}

export function createKidneyGlomerulusRealismProject(
  options: RealismDemoProjectOptions = {},
): MotionProject {
  const aspectRatio: '16:9' | '9:16' = options.aspectRatio ?? '16:9';
  const defaultDims = aspectRatio === '9:16' ? { width: 720, height: 1280 } : { width: 1280, height: 720 };
  const width = options.width ?? defaultDims.width;
  const height = options.height ?? defaultDims.height;
  const fps: MotionFps = options.fps ?? 30;

  const scenes = buildKidneyGlomerulusScenesForDimensions(width, height);
  const landscapeScenes = aspectRatio === '16:9' ? scenes : buildKidneyGlomerulusScenesForDimensions(1280, 720);
  const portraitScenes = aspectRatio === '9:16' ? scenes : buildKidneyGlomerulusScenesForDimensions(720, 1280);

  const now = '2026-12-19T15:00:13.350Z';
  let cursorMs = 0;
  const narrationSegments = scenes.map((scene, index) => {
    const seg = {
      sceneId: scene.id,
      startMs: cursorMs,
      durationMs: scene.durationMs,
      text: KIDNEY_GLOMERULUS_REALISM_STORY.scenes[index]?.narration ?? scene.notes ?? scene.name,
      language: 'en',
    };
    cursorMs += scene.durationMs;
    return seg;
  });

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
      narrationSegments,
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

const HDRI_REVIEW_LIGHTING_BY_SLUG: Record<string, MotionThreeLightingPreset> = {
  studio_small_09: 'soft-product',
  studio_small_08: 'scientific-clinical',
  industrial_workshop_foundry: 'industrial-hard',
  kloppenheim_06: 'architectural-daylight',
  photo_studio_loft_hall: 'editorial-warm',
};

export function createMotionGltfAssetReviewProject(
  manifest: MotionGltfManifestEntry,
  options: RealismDemoProjectOptions = {},
): MotionProject {
  const aspectRatio: '16:9' | '9:16' = options.aspectRatio ?? '16:9';
  const defaultDims = aspectRatio === '9:16' ? { width: 720, height: 1280 } : { width: 1280, height: 720 };
  const width = options.width ?? defaultDims.width;
  const height = options.height ?? defaultDims.height;
  const fps: MotionFps = options.fps ?? 30;
  const base = createBlankMotionProject(`GLTF Review · ${manifest.title}`);
  const clonedManifest: MotionGltfManifestEntry = {
    ...manifest,
    license: { ...manifest.license },
    pivot: [...manifest.pivot] as [number, number, number],
  };

  const project: MotionProject = {
    ...base,
    id: options.projectId ?? `gltf-review-${manifest.id}-${aspectRatio.replace(':', 'x')}`,
    aspectRatio,
    width,
    height,
    fps,
    scenes: [
      {
        id: `review-${manifest.id}`,
        name: `Review · ${manifest.title}`,
        durationMs: 6000,
        background: { kind: 'studio-backdrop', color: '#131d2d', secondaryColor: '#060a10', grain: 0.02 },
        effects: { vignette: 0.25, colorGrade: 'none' },
        transition: 'none',
        transitionDurationMs: 0,
        camera: createDefaultCamera(),
        layers: [
          makeLayer({
            id: `review-gltf-${manifest.id}`,
            name: manifest.title,
            kind: 'object-3d',
            x: Math.round(width / 2),
            y: Math.round(height / 2),
            width: Math.round(width * 0.82),
            height: Math.round(height * 0.78),
            zIndex: 3,
            color: '#38bdf8',
            endMs: 6000,
            threeConfig: {
              primitive: manifest.fallbackPrimitive,
              lightingPreset: 'scientific-clinical',
              gltfAsset: clonedManifest,
              turntable: { axis: 'y', speed: 0.45, easing: 'linear' },
              camera: {
                orbitEnabled: true,
                orbitSpeed: 0.15,
                radius: aspectRatio === '9:16' ? 5.6 : 5.1,
                elevation: 1.2,
                framingPreset: aspectRatio === '9:16' ? 'portrait' : 'landscape',
              },
            },
          }),
        ],
      },
    ],
  };
  MotionProjectSchema.parse(project);
  return project;
}

export function createMotionHdriAssetReviewProject(
  hdriSlug: string,
  title: string,
  options: RealismDemoProjectOptions = {},
): MotionProject {
  const lightingPreset = HDRI_REVIEW_LIGHTING_BY_SLUG[hdriSlug];
  if (!lightingPreset) {
    throw new Error(`No approved HDRI review lighting mapping found for slug "${hdriSlug}".`);
  }
  const aspectRatio: '16:9' | '9:16' = options.aspectRatio ?? '16:9';
  const defaultDims = aspectRatio === '9:16' ? { width: 720, height: 1280 } : { width: 1280, height: 720 };
  const width = options.width ?? defaultDims.width;
  const height = options.height ?? defaultDims.height;
  const fps: MotionFps = options.fps ?? 30;
  const base = createBlankMotionProject(`HDRI Review · ${title}`);

  const project: MotionProject = {
    ...base,
    id: options.projectId ?? `hdri-review-${hdriSlug}-${aspectRatio.replace(':', 'x')}`,
    aspectRatio,
    width,
    height,
    fps,
    scenes: [
      {
        id: `review-hdri-${hdriSlug}`,
        name: `HDRI Review · ${title}`,
        durationMs: 6000,
        background: { kind: 'studio-backdrop', color: '#182132', secondaryColor: '#070a10', grain: 0.02 },
        effects: { vignette: 0.28, colorGrade: 'none' },
        transition: 'none',
        transitionDurationMs: 0,
        camera: createDefaultCamera(),
        layers: [
          makeLayer({
            id: `review-hdri-subject-${hdriSlug}`,
            name: `${title} Lighting Calibration Subject`,
            kind: 'object-3d',
            x: Math.round(width / 2),
            y: Math.round(height / 2),
            width: Math.round(width * 0.82),
            height: Math.round(height * 0.78),
            zIndex: 3,
            color: '#1e293b',
            endMs: 6000,
            threeConfig: {
              primitive: 'product-headphones-over-ear',
              lightingPreset,
              accentColor: '#d4a359',
              metalness: 0.26,
              roughness: 0.38,
              turntable: { axis: 'y', speed: 0.45, easing: 'linear' },
              camera: {
                orbitEnabled: true,
                orbitSpeed: 0.14,
                radius: aspectRatio === '9:16' ? 5.7 : 5.2,
                elevation: 1.35,
                framingPreset: aspectRatio === '9:16' ? 'portrait' : 'landscape',
              },
            },
          }),
        ],
      },
    ],
  };
  MotionProjectSchema.parse(project);
  return project;
}

function buildPremiumHeadphoneScenesForDimensions(width: number, height: number): MotionScene[] {
  const portrait = height > width;
  const baseW = portrait ? 720 : 1280;
  const baseH = portrait ? 1280 : 720;
  const px = (v: number) => Math.round((v / baseW) * width);
  const py = (v: number) => Math.round((v / baseH) * height);
  const fs = (v: number) => Math.max(12, Math.round((v / baseW) * width));

  const productColor = '#1a2230';
  const accentGold = '#d4a359';

  // Scene 1: Hero Silhouette & Studio Reveal
  const scene1: MotionScene = {
    id: 'headphone-hero-reveal',
    name: '1. Studio Silhouette Reveal',
    durationMs: 4800,
    background: { kind: 'studio-backdrop', color: '#1b2434', secondaryColor: '#070a10', grain: 0.03 },
    effects: { vignette: 0.35, colorGrade: 'none' },
    transition: 'fade',
    transitionDurationMs: 520,
    camera: makeCameraWithZoom(1.0, 1.03, 4800, 'hp-s1-cam'),
    notes: PREMIUM_HEADPHONE_REALISM_STORY.scenes[0].narration,
    soundCues: [
      { timeMs: 0, label: 'Warm studio room tone', kind: 'ambience' },
      { timeMs: 280, label: 'Silhouette reveal riser', kind: 'riser' },
      { timeMs: 1120, label: 'Title lock impact', kind: 'impact' },
    ],
    layers: [
      makeLayer({
        id: 'hp-s1-3d-hero',
        name: 'Aurelia One Studio Hero',
        kind: 'object-3d',
        x: portrait ? px(360) : px(820),
        y: portrait ? py(690) : py(360),
        width: portrait ? px(620) : px(740),
        height: portrait ? py(580) : py(560),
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
            speed: 0.28,
            easing: 'ease-out',
            durationMs: 4500,
            holdAtEnd: true,
          },
          camera: {
            orbitEnabled: true,
            orbitSpeed: 0.1,
            radius: portrait ? 5.85 : 5.45,
            elevation: 1.45,
            targetYOffset: 0,
            framingPreset: portrait ? 'portrait' : 'landscape',
          },
        },
      }),
      makeLayer({
        id: 'hp-s1-kicker',
        name: 'Hero Kicker',
        kind: 'text',
        x: portrait ? px(48) : px(68),
        y: portrait ? py(118) : py(208),
        width: portrait ? px(624) : px(410),
        height: py(32),
        anchorX: 0,
        anchorY: 0.5,
        zIndex: 7,
        color: accentGold,
        parallaxDepth: 0,
        endMs: 4800,
        textConfig: {
          content: 'ACOUSTIC REFERENCE SERIES',
          fontFamily: '"IBM Plex Mono", monospace',
          fontSize: fs(portrait ? 18 : 16),
          fontWeight: 700,
          align: 'left',
          letterSpacing: 1.8,
          lineHeight: 1.2,
          revealMode: 'none',
        },
        tracks: [fadeTrack('hp-s1-k-op', 140, 560)],
      }),
      makeLayer({
        id: 'hp-s1-title',
        name: 'Aurelia One Title',
        kind: 'text',
        x: portrait ? px(48) : px(68),
        y: portrait ? py(192) : py(286),
        width: portrait ? px(624) : px(420),
        height: py(94),
        anchorX: 0,
        anchorY: 0.5,
        zIndex: 7,
        color: '#f8fafc',
        parallaxDepth: 0,
        endMs: 4800,
        textConfig: {
          content: 'AURELIA ONE',
          fontFamily: '"Plus Jakarta Sans", system-ui, sans-serif',
          fontSize: fs(portrait ? 58 : 54),
          fontWeight: 900,
          align: 'left',
          letterSpacing: 0.8,
          lineHeight: 1.05,
          revealMode: 'none',
        },
        tracks: [fadeTrack('hp-s1-t-op', 260, 740)],
      }),
      makeLayer({
        id: 'hp-s1-subtitle',
        name: 'Hero Subtitle',
        kind: 'text',
        x: portrait ? px(48) : px(68),
        y: portrait ? py(278) : py(386),
        width: portrait ? px(610) : px(400),
        height: py(90),
        anchorX: 0,
        anchorY: 0.5,
        zIndex: 7,
        color: '#cbd5e1',
        parallaxDepth: 0,
        endMs: 4800,
        textConfig: {
          content: 'Closed-back studio monitors sculpted in anodized aluminum and pebbled leather.',
          fontFamily: '"Plus Jakarta Sans", system-ui, sans-serif',
          fontSize: fs(portrait ? 22 : 20),
          fontWeight: 500,
          align: 'left',
          letterSpacing: 0.1,
          lineHeight: 1.35,
          revealMode: 'none',
        },
        tracks: [fadeTrack('hp-s1-sub-op', 480, 980)],
      }),
      makeLayer({
        id: 'hp-s1-spec-pill',
        name: 'Studio Lighting Caption',
        kind: 'shape',
        x: portrait ? px(360) : px(262),
        y: portrait ? py(1118) : py(516),
        width: portrait ? px(624) : px(388),
        height: py(72),
        zIndex: 7,
        color: '#f8fafc',
        backgroundColor: 'rgba(11, 16, 26, 0.88)',
        borderColor: 'rgba(212, 163, 89, 0.36)',
        borderWidth: 1.2,
        borderRadius: 10,
        parallaxDepth: 0,
        endMs: 4800,
        shapeConfig: {
          shapeType: 'lower-third',
          accentColor: accentGold,
          label: 'Studio HDRI · 4-Material PBR',
          sublabel: 'Soft-product studio_small_09 IBL reflections',
        },
        tracks: [fadeTrack('hp-s1-card-op', 720, 1220)],
      }),
    ],
  };

  // Scene 2: Exact 360-Degree Studio Turntable (2π radians over 6000ms)
  const scene2: MotionScene = {
    id: 'headphone-turntable-360',
    name: '2. 360° Studio Turntable',
    durationMs: 6000,
    background: { kind: 'studio-backdrop', color: '#192233', secondaryColor: '#070a10', grain: 0.03 },
    effects: { vignette: 0.34, colorGrade: 'none' },
    transition: 'crossfade',
    transitionDurationMs: 500,
    camera: makeCameraWithZoom(1.0, 1.02, 6000, 'hp-s2-cam'),
    notes: PREMIUM_HEADPHONE_REALISM_STORY.scenes[1].narration,
    soundCues: [
      { timeMs: 120, label: 'Turntable sweep start', kind: 'whoosh' },
      { timeMs: 1800, label: '120° aluminum yoke callout', kind: 'ping' },
      { timeMs: 3800, label: '240° acoustic cup callout', kind: 'ping' },
    ],
    layers: [
      makeLayer({
        id: 'hp-s2-3d-turntable',
        name: 'Aurelia One 360° Turntable',
        kind: 'object-3d',
        x: px(portrait ? 360 : 640),
        y: portrait ? py(482) : py(304),
        width: portrait ? px(630) : px(780),
        height: portrait ? py(530) : py(430),
        zIndex: 3,
        color: productColor,
        endMs: 6000,
        threeConfig: {
          primitive: 'product-headphones-over-ear',
          lightingPreset: 'soft-product',
          accentColor: accentGold,
          metalness: 0.24,
          roughness: 0.42,
          turntable: {
            axis: 'y',
            speed: (Math.PI * 2) / 6,
            easing: 'linear',
            durationMs: 6000,
            holdAtEnd: true,
          },
          camera: {
            orbitEnabled: false,
            orbitSpeed: 0,
            radius: portrait ? 5.65 : 5.3,
            elevation: 1.25,
            targetYOffset: 0,
            framingPreset: portrait ? 'portrait' : 'landscape',
          },
        },
      }),
      makeLayer({
        id: 'hp-s2-kicker',
        name: 'Turntable Kicker',
        kind: 'text',
        x: px(portrait ? 360 : 640),
        y: portrait ? py(98) : py(52),
        width: portrait ? px(620) : px(760),
        height: py(32),
        anchorX: 0.5,
        anchorY: 0.5,
        zIndex: 7,
        color: accentGold,
        parallaxDepth: 0,
        endMs: 6000,
        textConfig: {
          content: '360° STUDIO TURNTABLE · CONTINUOUS SILHOUETTE',
          fontFamily: '"IBM Plex Mono", monospace',
          fontSize: fs(portrait ? 17 : 16),
          fontWeight: 700,
          align: 'center',
          letterSpacing: 1.6,
          lineHeight: 1.2,
          revealMode: 'none',
        },
        tracks: [fadeTrack('hp-s2-k-op', 120, 520)],
      }),
      makeLayer({
        id: 'hp-s2-beat-side',
        name: 'Turntable Angle Beat · Yokes',
        kind: 'shape',
        x: portrait ? px(360) : px(390),
        y: portrait ? py(878) : py(554),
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
    soundCues: [
      { timeMs: 140, label: 'Macro lens focus pull', kind: 'whoosh' },
      { timeMs: 680, label: 'Material swatch cadence', kind: 'click' },
      { timeMs: 1400, label: 'PBR specular highlight chime', kind: 'ping' },
    ],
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
    soundCues: [
      { timeMs: 160, label: 'Low-angle acoustic sweep', kind: 'whoosh' },
      { timeMs: 720, label: 'Ergonomic isolation beat', kind: 'ping' },
    ],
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
    soundCues: [
      { timeMs: 180, label: 'Packshot resolve swell', kind: 'riser' },
      { timeMs: 920, label: 'Aurelia One signature resolve', kind: 'impact' },
    ],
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
  let cursorMs = 0;
  const narrationSegments = scenes.map((scene, index) => {
    const seg = {
      sceneId: scene.id,
      startMs: cursorMs,
      durationMs: scene.durationMs,
      text: PREMIUM_HEADPHONE_REALISM_STORY.scenes[index]?.narration ?? scene.notes ?? scene.name,
      language: 'en',
    };
    cursorMs += scene.durationMs;
    return seg;
  });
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
      narrationSegments,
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
