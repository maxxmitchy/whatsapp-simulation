import type { ProductionIr } from './engine/productionIr';
import type { MotionAsset, MotionLayer, MotionProject, MotionScene } from './motionTypes';
import { createDefaultCamera, createDefaultShadow } from './motionTypes';
import { createGeographicExplainerTemplate } from './motionTemplates';

export const LAST_BROADCAST_PROJECT_ID = 'the-last-broadcast';
export const LAST_BROADCAST_PROJECT_TITLE = 'The Last Broadcast';
export const LAST_BROADCAST_HOSTED_SCENE_ID = 'a2e1cf05-66d4-4c59-86ac-0b9b4444e8c5';
export const LAST_BROADCAST_SCENE_REVISION = 10;
export const LAST_BROADCAST_BLENDER_VERSION = '5.2.5 LTS';
export const LAST_BROADCAST_BLEND_OBJECT_KEY = 'production-sources/the-last-broadcast/revision-10/scene.blend';
export const LAST_BROADCAST_BLEND_SHA256 = 'fcc778fd0e72d1a3f6ab3c8e471736a44623050a79200a781a5b9737d7cb8340';
export const LAST_BROADCAST_BLEND_BYTE_LENGTH = 17066655;
export const LAST_BROADCAST_FPS = 24;
export const LAST_BROADCAST_WIDTH = 1920;
export const LAST_BROADCAST_HEIGHT = 1080;
export const LAST_BROADCAST_TOTAL_FRAMES = 4320;
export const LAST_BROADCAST_RUNTIME_SECONDS = 180;

export interface LastBroadcastShot {
  id: string;
  index: number;
  camera: string;
  startFrame: number;
  endFrame: number;
}

export interface LastBroadcastCharacterRigContract {
  id: string;
  name: string;
  armature: string;
  boneCount: number;
  boundMeshParts: number;
  meshParts: number;
  status: string;
}

export interface LastBroadcastShotDirection {
  shotId: string;
  title: string;
  setting: string;
  beat: string;
  color: string;
  characters: readonly string[];
  lightingCue: string;
  reviewFocus: string;
}

export interface LastBroadcastInspectedShot {
  shotId: string;
  index: number;
  camera: string;
  cameraFound: boolean;
  startFrame: number;
  endFrame: number;
  frameCount: number;
  previewFrame: number;
  durationSec: number;
  focalLengthMm: number | null;
  sensorWidthMm: number | null;
  clipStart: number | null;
  clipEnd: number | null;
  dofEnabled: boolean;
  dofFocusDistance: number | null;
  location: [number, number, number] | null;
  rotationEulerDeg: [number, number, number] | null;
  animatedKeyframes: number;
  previewFileName: string | null;
  previewSha256: string | null;
  previewByteLength: number | null;
  previewRenderEngine: string | null;
  previewR2Key?: string | null;
  previewUrl?: string | null;
  previewError: string | null;
}

export interface LastBroadcastBlenderInspectionManifest {
  schemaVersion: '1.0.0';
  inspectedAt: string;
  blenderVersion: string;
  sceneName: string;
  source: {
    projectId: string;
    revision: number;
    objectKey: string;
    sha256: string;
    byteLength: number;
    verified: boolean;
  };
  renderSettings: {
    engine: string;
    resolutionX: number;
    resolutionY: number;
    resolutionPercentage: number;
    fps: number;
    frameStart: number;
    frameEnd: number;
    viewTransform: string;
  };
  previewRenderEngine: string | null;
  objectCounts: Record<string, number>;
  totalObjects: number;
  collections: Array<{ name: string; objectCount: number; hideRender: boolean }>;
  armatures: Array<{
    name: string;
    canonical: boolean;
    boneCount: number;
    poseBoneCount: number;
    boundMeshCount: number;
    shapeKeyCount: number;
    actionName: string | null;
    keyframeCount: number;
  }>;
  lights: Array<{
    name: string;
    lightType: string;
    energy: number;
    color: [number, number, number];
    location: [number, number, number];
  }>;
  materialCount: number;
  materials: Array<{ name: string; useNodes: boolean; nodeCount: number }>;
  textureCount: number;
  missingTextures: string[];
  world: {
    name: string | null;
    useNodes: boolean;
    nodeTypes: string[];
  };
  actionCount: number;
  actions: Array<{ name: string; frameRange: [number, number]; keyframeCount: number }>;
  shots: LastBroadcastInspectedShot[];
  all12CamerasPresent: boolean;
  all6CanonicalRigsPresent: boolean;
}

export interface LastBroadcastSourceStatus {
  source: {
    projectId: string;
    revision: number;
    blenderVersion: string;
    objectKey: string;
    sha256: string;
    byteLength: number;
  };
  runtime: {
    r2Configured: boolean;
    blenderAvailable: boolean;
    blenderVersion: string | null;
    ffmpegAvailable: boolean;
    geminiRequired: false;
  };
  inspection: LastBroadcastBlenderInspectionManifest | null;
  inspectionSource: 'local-cache' | 'r2' | 'none';
}

export const LAST_BROADCAST_CHARACTER_RIGS: readonly LastBroadcastCharacterRigContract[] = [
  { id: 'nnamdi', name: 'Nnamdi', armature: 'ARM_NNAMDI', boneCount: 23, boundMeshParts: 62, meshParts: 62, status: 'blocking-functional-controls' },
  { id: 'adaeze', name: 'Adaeze', armature: 'ARM_ADAEZE', boneCount: 23, boundMeshParts: 31, meshParts: 31, status: 'blocking-functional-controls' },
  { id: 'kene', name: 'Kene', armature: 'ARM_KENE', boneCount: 23, boundMeshParts: 47, meshParts: 47, status: 'blocking-functional-controls' },
  { id: 'nneka', name: 'Nneka', armature: 'ARM_NNEKA', boneCount: 23, boundMeshParts: 52, meshParts: 52, status: 'blocking-functional-controls' },
  { id: 'chika', name: 'Chika', armature: 'ARM_CHIKA', boneCount: 23, boundMeshParts: 47, meshParts: 47, status: 'blocking-functional-controls' },
  { id: 'mama-ugo', name: 'Mama Ugo', armature: 'ARM_MAMA_UGO', boneCount: 23, boundMeshParts: 31, meshParts: 31, status: 'blocking-functional-controls' },
] as const;

export const LAST_BROADCAST_SHOTS: readonly LastBroadcastShot[] = [
  { id: '01_CITY_DAWN', index: 1, camera: 'CAM_01_CITY_DAWN', startFrame: 1, endFrame: 432 },
  { id: '02_RAILWAY', index: 2, camera: 'CAM_02_RAILWAY', startFrame: 433, endFrame: 816 },
  { id: '03_STREET', index: 3, camera: 'CAM_03_STREET', startFrame: 817, endFrame: 1200 },
  { id: '04_HOME_REVEAL', index: 4, camera: 'CAM_04_HOME_REVEAL', startFrame: 1201, endFrame: 1608 },
  { id: '05_KENE_FOOTBALL', index: 5, camera: 'CAM_05_KENE_FOOTBALL', startFrame: 1609, endFrame: 1992 },
  { id: '06_NNEKA_SKETCH', index: 6, camera: 'CAM_06_NNEKA_SKETCH', startFrame: 1993, endFrame: 2376 },
  { id: '07_RADIO_INSERT', index: 7, camera: 'CAM_07_RADIO_INSERT', startFrame: 2377, endFrame: 2808 },
  { id: '08_NNAMDI_ENTERS', index: 8, camera: 'CAM_08_NNAMDI_ENTERS', startFrame: 2809, endFrame: 3216 },
  { id: '09_NOTEBOOK', index: 9, camera: 'CAM_09_NOTEBOOK', startFrame: 3217, endFrame: 3600 },
  { id: '10_STREET_FRIENDS', index: 10, camera: 'CAM_10_STREET_FRIENDS', startFrame: 3601, endFrame: 4008 },
  { id: '11_COURTYARD_RETURN', index: 11, camera: 'CAM_11_COURTYARD_RETURN', startFrame: 4009, endFrame: 4224 },
  { id: '12_FINAL_HOME_HOLD', index: 12, camera: 'CAM_12_FINAL_HOME_HOLD', startFrame: 4225, endFrame: 4320 },
] as const;

export const LAST_BROADCAST_SCENE_DIRECTIONS: readonly LastBroadcastShotDirection[] = [
  { shotId: '01_CITY_DAWN', title: 'Enugu at Dawn', setting: '1960s Enugu city skyline at first light', beat: 'Establish the city before the day begins.', color: '#182b35', characters: [], lightingCue: 'Cool-to-amber dawn rim over Enugu hills', reviewFocus: 'Shot-01 acceptance: skyline framing, dawn atmosphere, 432-frame 24fps cadence' },
  { shotId: '02_RAILWAY', title: 'The Railway', setting: 'Period railway station and tracks in Enugu', beat: 'Introduce movement, connection and the world beyond the family home.', color: '#26333b', characters: [], lightingCue: 'Early morning raking sun across rails', reviewFocus: 'Railway perspective, track continuity, smooth camera glide' },
  { shotId: '03_STREET', title: 'The Street', setting: 'A lived-in Enugu residential street in the 1960s', beat: 'Reveal everyday neighbourhood life and the people around the family.', color: '#493b32', characters: ['Mama Ugo', 'Chika'], lightingCue: 'Warm morning equatorial daylight', reviewFocus: 'Period street dressing, figure scale, foot contact' },
  { shotId: '04_HOME_REVEAL', title: 'The Family Home', setting: 'Warm, modest 1960s Nigerian family home', beat: 'Move inside and establish the emotional centre of the story.', color: '#4a352b', characters: ['Adaeze'], lightingCue: 'Sunlit louvered window spill into warm interior', reviewFocus: 'Exterior-to-interior transition, furniture scale, Ada\'s silhouette' },
  { shotId: '05_KENE_FOOTBALL', title: 'Kene Plays Football', setting: 'Open space beside the family neighbourhood', beat: 'Kene plays football; preserve his character identity and wardrobe.', color: '#314333', characters: ['Kene', 'Chika'], lightingCue: 'Bright mid-morning courtyard sun', reviewFocus: 'Kene rig deformation, foot contact, ball trajectory continuity' },
  { shotId: '06_NNEKA_SKETCH', title: 'Nneka Draws', setting: 'Quiet corner of the family home', beat: 'Nneka sketches, revealing her curiosity and inner world.', color: '#403447', characters: ['Nneka'], lightingCue: 'Soft window key across sketching table', reviewFocus: 'Hand/pencil posture, facial expression, notebook prop alignment' },
  { shotId: '07_RADIO_INSERT', title: 'The Radio', setting: 'Close insert of the family radio in the home', beat: 'The radio becomes the story catalyst; hold visual focus on the set.', color: '#382d28', characters: [], lightingCue: 'Warm practical dial glow against shaded wood', reviewFocus: 'Radio dial legibility, shallow DOF focus, broadcast audio cue alignment' },
  { shotId: '08_NNAMDI_ENTERS', title: 'Nnamdi Arrives', setting: 'Family home entrance', beat: 'Nnamdi enters and changes the emotional temperature of the room.', color: '#3c302b', characters: ['Nnamdi', 'Adaeze'], lightingCue: 'Backlit doorway silhouette entering warm room', reviewFocus: 'Doorway framing, Nnamdi posture and wardrobe continuity' },
  { shotId: '09_NOTEBOOK', title: 'The Notebook', setting: 'Family table and notebook insert', beat: 'A close visual beat around the notebook and what it represents.', color: '#463a2c', characters: ['Nnamdi', 'Nneka'], lightingCue: 'Overhead warm table bounce', reviewFocus: 'Page detail clarity, hand framing, editorial hold pacing' },
  { shotId: '10_STREET_FRIENDS', title: 'Friends in the Street', setting: 'Enugu neighbourhood street', beat: 'Return to the street and the community around the children.', color: '#344238', characters: ['Kene', 'Nneka', 'Chika', 'Mama Ugo'], lightingCue: 'Golden late-afternoon street light', reviewFocus: 'Multi-character spacing, eye-lines, continuous street geometry' },
  { shotId: '11_COURTYARD_RETURN', title: 'Courtyard Return', setting: 'Family courtyard in late-day light', beat: 'Bring the story back to the family space for a quiet transition.', color: '#554034', characters: ['Nnamdi', 'Adaeze', 'Kene', 'Nneka'], lightingCue: 'Amber sunset courtyard spill', reviewFocus: 'Ensemble blocking, evening color temperature shift' },
  { shotId: '12_FINAL_HOME_HOLD', title: 'Final Home Hold', setting: 'Family home interior', beat: 'End on a deliberate, contemplative hold; preserve room for the final sound beat.', color: '#302b2b', characters: ['Nnamdi', 'Adaeze', 'Kene', 'Nneka'], lightingCue: 'Quiet dusk interior with warm lamp fill', reviewFocus: '96-frame contemplative hold, clean fade-out headroom for final broadcast beat' },
] as const;

export function getLastBroadcastShotDurationMs(shot: LastBroadcastShot): number {
  const frameCount = shot.endFrame - shot.startFrame + 1;
  return Math.round((frameCount / LAST_BROADCAST_FPS) * 1000);
}

export function getLastBroadcastShotDirection(shotId: string): LastBroadcastShotDirection | null {
  return LAST_BROADCAST_SCENE_DIRECTIONS.find(item => item.shotId === shotId) ?? null;
}

function buildShotMetadataPayload(shot: LastBroadcastShot) {
  return {
    version: 1 as const,
    shotId: shot.id,
    index: shot.index,
    camera: shot.camera,
    startFrame: shot.startFrame,
    endFrame: shot.endFrame,
    fps: LAST_BROADCAST_FPS,
    hostedSceneProjectId: LAST_BROADCAST_HOSTED_SCENE_ID,
    hostedSceneRevision: LAST_BROADCAST_SCENE_REVISION,
    hostedSceneObjectKey: LAST_BROADCAST_BLEND_OBJECT_KEY,
    hostedSceneSha256: LAST_BROADCAST_BLEND_SHA256,
    hostedSceneByteLength: LAST_BROADCAST_BLEND_BYTE_LENGTH,
  };
}

function makeLastBroadcastLayer(
  partial: Partial<MotionLayer> & Pick<MotionLayer, 'id' | 'name' | 'kind'>,
): MotionLayer {
  return {
    x: LAST_BROADCAST_WIDTH / 2,
    y: LAST_BROADCAST_HEIGHT / 2,
    width: LAST_BROADCAST_WIDTH,
    height: LAST_BROADCAST_HEIGHT,
    scaleX: 1,
    scaleY: 1,
    rotation: 0,
    opacity: 1,
    anchorX: 0.5,
    anchorY: 0.5,
    zIndex: 1,
    color: '#ffffff',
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
    endMs: 4000,
    tracks: [],
    ...partial,
  };
}

function buildShotPreviewLayer(
  shot: LastBroadcastShot,
  durationMs: number,
  previewUrl: string,
): MotionLayer {
  return makeLastBroadcastLayer({
    id: `lb-preview-${shot.id}`,
    name: `Blender Preview · ${shot.camera}`,
    kind: 'image',
    x: LAST_BROADCAST_WIDTH / 2,
    y: LAST_BROADCAST_HEIGHT / 2,
    width: LAST_BROADCAST_WIDTH,
    height: LAST_BROADCAST_HEIGHT,
    zIndex: 1,
    startMs: 0,
    endMs: durationMs,
    mediaConfig: {
      assetId: `lb-asset-preview-${shot.id}`,
      src: previewUrl,
      fit: 'cover',
    },
  });
}

/**
 * Builds an honest, editable production slate overlay layer (never a fake illustration)
 * so every one of the 12 shots is immediately legible and editable on the 1920x1080 canvas.
 */
function buildShotSlateLayers(
  shot: LastBroadcastShot,
  direction: LastBroadcastShotDirection,
  durationMs: number,
  inspected?: LastBroadcastInspectedShot | null,
): MotionLayer[] {
  const frameCount = shot.endFrame - shot.startFrame + 1;
  const durationSec = (frameCount / LAST_BROADCAST_FPS).toFixed(1);
  const lensText = inspected?.focalLengthMm ? ` · ${inspected.focalLengthMm}mm` : '';
  const hasRealPreview = Boolean(inspected?.previewUrl && inspected?.previewSha256);
  const statusLine = hasRealPreview
    ? `Blender Rev ${LAST_BROADCAST_SCENE_REVISION} · ${inspected?.previewRenderEngine ?? 'EEVEE'} Preview · Frame ${inspected?.previewFrame}`
    : `Hosted Blender Rev ${LAST_BROADCAST_SCENE_REVISION} · Preview Pending Blender Inspection`;

  const layers: MotionLayer[] = [];

  if (hasRealPreview && inspected?.previewUrl) {
    layers.push(buildShotPreviewLayer(shot, durationMs, inspected.previewUrl));
  }

  // Non-destructive editorial camera slate card (visible when preview is pending)
  if (!hasRealPreview) {
    layers.push(makeLastBroadcastLayer({
      id: `lb-slate-bg-${shot.id}`,
      name: `Shot ${String(shot.index).padStart(2, '0')} Reference Frame`,
      kind: 'shape',
      x: LAST_BROADCAST_WIDTH / 2,
      y: LAST_BROADCAST_HEIGHT / 2,
      width: 1460,
      height: 540,
      opacity: 0.92,
      zIndex: 2,
      startMs: 0,
      endMs: durationMs,
      color: '#0a1018',
      backgroundColor: 'rgba(10, 16, 24, 0.86)',
      borderColor: 'rgba(214, 169, 98, 0.45)',
      borderWidth: 2,
      borderRadius: 20,
      shapeConfig: {
        shapeType: 'rect',
        accentColor: '#e5b96f',
      },
    }));
    layers.push(makeLastBroadcastLayer({
      id: `lb-slate-title-${shot.id}`,
      name: `Slate Title · ${shot.id}`,
      kind: 'text',
      x: LAST_BROADCAST_WIDTH / 2,
      y: 390,
      width: 1320,
      height: 110,
      zIndex: 3,
      startMs: 0,
      endMs: durationMs,
      color: '#f7efe1',
      textConfig: {
        content: `SHOT ${String(shot.index).padStart(2, '0')} · ${direction.title.toUpperCase()}`,
        fontFamily: 'Inter, system-ui, sans-serif',
        fontSize: 54,
        fontWeight: 700,
        align: 'center',
        letterSpacing: 1.5,
        lineHeight: 1.15,
        revealMode: 'none',
      },
    }));
    layers.push(makeLastBroadcastLayer({
      id: `lb-slate-meta-${shot.id}`,
      name: `Camera & Frame Range · ${shot.camera}`,
      kind: 'text',
      x: LAST_BROADCAST_WIDTH / 2,
      y: 515,
      width: 1320,
      height: 90,
      opacity: 0.95,
      zIndex: 4,
      startMs: 0,
      endMs: durationMs,
      color: '#e5b96f',
      textConfig: {
        content: `${shot.camera}${lensText}  ·  Frames ${shot.startFrame}–${shot.endFrame} (${frameCount}f · ${durationSec}s @ 24fps)`,
        fontFamily: 'JetBrains Mono, ui-monospace, monospace',
        fontSize: 28,
        fontWeight: 600,
        align: 'center',
        letterSpacing: 0.4,
        lineHeight: 1.3,
        revealMode: 'none',
      },
    }));
    layers.push(makeLastBroadcastLayer({
      id: `lb-slate-beat-${shot.id}`,
      name: `Editorial Beat · ${shot.id}`,
      kind: 'text',
      x: LAST_BROADCAST_WIDTH / 2,
      y: 650,
      width: 1280,
      height: 160,
      opacity: 0.88,
      zIndex: 5,
      startMs: 0,
      endMs: durationMs,
      color: '#cbd5e1',
      textConfig: {
        content: `${direction.setting} — ${direction.beat}\n${statusLine}`,
        fontFamily: 'Inter, system-ui, sans-serif',
        fontSize: 24,
        fontWeight: 400,
        align: 'center',
        letterSpacing: 0.1,
        lineHeight: 1.45,
        revealMode: 'none',
      },
    }));
  }

  return layers;
}

/**
 * Creates the editable Motion Studio project from the locked 12-shot production
 * manifest. Works offline with zero Gemini or Firestore dependencies.
 * When a verified Blender inspection manifest is supplied, attaches real Blender
 * preview frames as native image assets/layers bound to each camera/frame range.
 */
export function createLastBroadcastMotionProject(
  inspection?: LastBroadcastBlenderInspectionManifest | null,
): MotionProject {
  const now = new Date().toISOString();
  const template = createGeographicExplainerTemplate();
  const assets: MotionAsset[] = [];

  const scenes: MotionScene[] = LAST_BROADCAST_SHOTS.map((shot, index) => {
    const direction = LAST_BROADCAST_SCENE_DIRECTIONS[index];
    const durationMs = getLastBroadcastShotDurationMs(shot);
    const inspectedShot = inspection?.shots.find(item => item.shotId === shot.id) ?? null;
    const metadata = buildShotMetadataPayload(shot);

    if (inspectedShot?.previewUrl && inspectedShot?.previewSha256) {
      assets.push({
        id: `lb-asset-preview-${shot.id}`,
        name: `${shot.id} (${shot.camera})`,
        kind: 'image',
        mimeType: 'image/png',
        size: inspectedShot.previewByteLength ?? 0,
        localUrl: inspectedShot.previewUrl,
        width: 960,
        height: 540,
        createdAt: inspection?.inspectedAt ?? now,
      });
    }

    const inspectionSummaryLine = inspectedShot?.cameraFound
      ? `Verified Blender camera ${shot.camera}: lens=${inspectedShot.focalLengthMm ?? 'n/a'}mm, previewFrame=${inspectedShot.previewFrame}, previewSha256=${inspectedShot.previewSha256 ?? 'pending'}.`
      : 'Hosted Blender shot source; do not substitute a generated placeholder render.';

    return {
      id: shot.id,
      name: direction.title,
      durationMs,
      background: { kind: 'dusk-city', color: direction.color, grain: 0.12 },
      effects: { colorGrade: 'archival', vignette: 0.18, textureOverlay: 'film-dust' },
      transition: index === 0 ? 'none' : 'crossfade',
      transitionDurationMs: index === 0 ? 0 : 450,
      camera: createDefaultCamera(),
      layers: buildShotSlateLayers(shot, direction, durationMs, inspectedShot),
      notes: [
        direction.setting,
        direction.beat,
        `Lighting: ${direction.lightingCue}`,
        `Review focus: ${direction.reviewFocus}`,
        inspectionSummaryLine,
        '[motion-studio-shot:v1] ' + JSON.stringify(metadata),
      ].join('\n'),
      soundCues: index === 6
        ? [{ timeMs: 0, label: 'Family radio insert — dialogue and broadcast audio pending editorial review', kind: 'ambience' }]
        : index === 11
          ? [{ timeMs: 0, label: 'Final contemplative hold — preserve room for closing broadcast beat', kind: 'ambience' }]
          : [],
      productionDirection: {
        lightingPreset: 'archival-warm',
        compositionLayout: 'cinematic-16:9',
        environmentSpec: { setting: direction.setting, required: true },
        visualAcceptance: { requireAllPrimarySubjects: false, requireSubjectMotion: false },
      },
    };
  });

  return {
    ...template,
    id: LAST_BROADCAST_PROJECT_ID,
    title: LAST_BROADCAST_PROJECT_TITLE,
    schemaVersion: 1,
    createdAt: now,
    updatedAt: now,
    revision: 1,
    aspectRatio: '16:9',
    width: LAST_BROADCAST_WIDTH,
    height: LAST_BROADCAST_HEIGHT,
    fps: LAST_BROADCAST_FPS,
    scenes,
    assets,
    audioTracks: [],
    audioClips: [],
    audioBuses: [],
    aiMeta: {
      prompt: 'A cinematic historical family drama set in 1960s Enugu, Nigeria. The family story unfolds through the city, railway, neighbourhood, home, children, radio and notebook.',
      styleName: 'Archival cinematic drama',
      language: 'English, Igbo and Nigerian Pidgin',
      productionBible: {
        setting: 'Enugu, Nigeria, 1960s',
        characters: LAST_BROADCAST_CHARACTER_RIGS.map(rig => rig.name),
        characterRigs: LAST_BROADCAST_CHARACTER_RIGS,
        hostedSceneProjectId: LAST_BROADCAST_HOSTED_SCENE_ID,
        hostedSceneRevision: LAST_BROADCAST_SCENE_REVISION,
        blenderVersion: inspection?.blenderVersion ?? LAST_BROADCAST_BLENDER_VERSION,
        sourceObjectKey: LAST_BROADCAST_BLEND_OBJECT_KEY,
        sourceSha256: LAST_BROADCAST_BLEND_SHA256,
        sourceByteLength: LAST_BROADCAST_BLEND_BYTE_LENGTH,
        creditGenerationAllowed: false,
        geminiRequired: false,
        inspectionVerifiedAt: inspection?.inspectedAt ?? null,
        editorialStatus: inspection?.all12CamerasPresent
          ? 'blender-inspected-12-shots-ready'
          : 'project-ready-awaiting-blender-preview-inspection',
      },
    },
  };
}

/**
 * Non-destructively merges verified Blender inspection previews & camera metadata
 * into an existing user-editable Last Broadcast project without overwriting any
 * user-added layers, annotations, or audio edits.
 */
export function applyBlenderInspectionToLastBroadcastProject(
  project: MotionProject,
  inspection: LastBroadcastBlenderInspectionManifest,
): MotionProject {
  if (!isLastBroadcastProject(project)) return project;

  const existingAssets = new Map(project.assets.map(asset => [asset.id, asset]));
  for (const shot of LAST_BROADCAST_SHOTS) {
    const inspected = inspection.shots.find(item => item.shotId === shot.id);
    if (inspected?.previewUrl && inspected?.previewSha256) {
      const assetId = `lb-asset-preview-${shot.id}`;
      existingAssets.set(assetId, {
        id: assetId,
        name: `${shot.id} (${shot.camera})`,
        kind: 'image',
        mimeType: 'image/png',
        size: inspected.previewByteLength ?? 0,
        localUrl: inspected.previewUrl,
        width: 960,
        height: 540,
        createdAt: inspection.inspectedAt,
      });
    }
  }

  const nextScenes = project.scenes.map(scene => {
    const shot = getLastBroadcastShot(scene.id);
    if (!shot) return scene;
    const inspected = inspection.shots.find(item => item.shotId === shot.id);
    if (!inspected?.previewUrl || !inspected?.previewSha256) return scene;

    // Preserve ALL user layers; only replace/remove auto-generated slate placeholder layers
    // and upsert the verified Blender preview image layer at zIndex 1.
    const userLayers = scene.layers.filter(layer => !layer.id.startsWith('lb-slate-') && layer.id !== `lb-preview-${shot.id}`);
    const previewLayer = buildShotPreviewLayer(shot, scene.durationMs, inspected.previewUrl);
    return {
      ...scene,
      layers: [previewLayer, ...userLayers],
    };
  });

  return {
    ...project,
    assets: Array.from(existingAssets.values()),
    scenes: nextScenes,
    aiMeta: {
      ...(project.aiMeta ?? {}),
      productionBible: {
        ...((project.aiMeta?.productionBible as Record<string, unknown> | undefined) ?? {}),
        blenderVersion: inspection.blenderVersion,
        inspectionVerifiedAt: inspection.inspectedAt,
        all12CamerasPresent: inspection.all12CamerasPresent,
        all6CanonicalRigsPresent: inspection.all6CanonicalRigsPresent,
        editorialStatus: 'blender-inspected-12-shots-ready',
      },
    },
  };
}

/**
 * Ensures an existing saved Last Broadcast project retains all 12 canonical scenes
 * (upgrading legacy empty-layer shells with non-destructive slates if untouched)
 * without ever overwriting user edits.
 */
export function ensureLastBroadcastProjectIntegrity(project: MotionProject): MotionProject {
  if (!isLastBroadcastProject(project)) return project;
  const fresh = createLastBroadcastMotionProject();
  const byId = new Map(project.scenes.map(scene => [scene.id, scene]));
  let changed = false;

  const mergedScenes = fresh.scenes.map(canonicalScene => {
    const existing = byId.get(canonicalScene.id);
    if (!existing) {
      changed = true;
      return canonicalScene;
    }
    // Upgrade legacy 0-layer shell scenes to include editable shot slate reference
    if (existing.layers.length === 0 && canonicalScene.layers.length > 0) {
      changed = true;
      return {
        ...existing,
        layers: canonicalScene.layers,
      };
    }
    return existing;
  });

  if (!changed && project.scenes.length === LAST_BROADCAST_SHOTS.length) return project;
  return {
    ...project,
    id: LAST_BROADCAST_PROJECT_ID,
    width: project.width || LAST_BROADCAST_WIDTH,
    height: project.height || LAST_BROADCAST_HEIGHT,
    fps: project.fps || LAST_BROADCAST_FPS,
    scenes: mergedScenes,
  };
}

export function isLastBroadcastProject(project: { id: string; title: string }): boolean {
  return project.id === LAST_BROADCAST_PROJECT_ID || project.title.trim().toLowerCase() === LAST_BROADCAST_PROJECT_TITLE.toLowerCase();
}

/**
 * Bind the authored 12-shot editorial manifest to the existing Motion Studio IR.
 * Source scene content, layers, camera state and audio remain intact; only scene identity,
 * duration and auditable shot metadata are assigned from the locked 24 fps manifest.
 */
export function applyLastBroadcastShotManifest(ir: ProductionIr): ProductionIr {
  if (ir.renderSettings.fps !== LAST_BROADCAST_FPS) throw new Error('LAST_BROADCAST_REQUIRES_24_FPS');
  if (ir.scenes.length !== LAST_BROADCAST_SHOTS.length) {
    throw new Error(`LAST_BROADCAST_REQUIRES_12_SCENES: received ${ir.scenes.length}`);
  }
  const totalFrames = LAST_BROADCAST_SHOTS.reduce((sum, shot) => sum + shot.endFrame - shot.startFrame + 1, 0);
  if (totalFrames !== LAST_BROADCAST_TOTAL_FRAMES) throw new Error('LAST_BROADCAST_MANIFEST_FRAME_TOTAL_INVALID');

  return {
    ...ir,
    title: LAST_BROADCAST_PROJECT_TITLE,
    scenes: ir.scenes.map((scene, index) => {
      const shot = LAST_BROADCAST_SHOTS[index];
      const durationMs = ((shot.endFrame - shot.startFrame + 1) / ir.renderSettings.fps) * 1000;
      const metadata = JSON.stringify(buildShotMetadataPayload(shot));
      return {
        ...scene,
        id: shot.id,
        name: shot.id.replace(/^\d+_/, '').replaceAll('_', ' '),
        durationMs,
        notes: [scene.notes, `[motion-studio-shot:v1] ${metadata}`].filter(Boolean).join('\n'),
      };
    }),
  };
}

export function getLastBroadcastShot(sceneId: string): LastBroadcastShot | null {
  return LAST_BROADCAST_SHOTS.find(shot => shot.id === sceneId) ?? null;
}
