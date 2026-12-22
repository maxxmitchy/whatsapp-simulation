import type { ProductionIr } from './engine/productionIr';
import type { MotionProject, MotionScene } from './motionTypes';
import { createDefaultCamera } from './motionTypes';
import { createGeographicExplainerTemplate } from './motionTemplates';

export const LAST_BROADCAST_PROJECT_TITLE = 'The Last Broadcast';
export const LAST_BROADCAST_HOSTED_SCENE_ID = 'a2e1cf05-66d4-4c59-86ac-0b9b4444e8c5';
export const LAST_BROADCAST_SCENE_REVISION = 10;
export const LAST_BROADCAST_BLEND_OBJECT_KEY = 'production-sources/the-last-broadcast/revision-10/scene.blend';
export const LAST_BROADCAST_BLEND_SHA256 = 'fcc778fd0e72d1a3f6ab3c8e471736a44623050a79200a781a5b9737d7cb8340';
export const LAST_BROADCAST_BLEND_BYTE_LENGTH = 17066655;

export interface LastBroadcastShot {
  id: string;
  index: number;
  camera: string;
  startFrame: number;
  endFrame: number;
}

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


const LAST_BROADCAST_SCENE_DIRECTIONS = [
  { title: 'Enugu at Dawn', setting: '1960s Enugu city skyline at first light', beat: 'Establish the city before the day begins.', color: '#182b35' },
  { title: 'The Railway', setting: 'Period railway station and tracks in Enugu', beat: 'Introduce movement, connection and the world beyond the family home.', color: '#26333b' },
  { title: 'The Street', setting: 'A lived-in Enugu residential street in the 1960s', beat: 'Reveal everyday neighbourhood life and the people around the family.', color: '#493b32' },
  { title: 'The Family Home', setting: 'Warm, modest 1960s Nigerian family home', beat: 'Move inside and establish the emotional centre of the story.', color: '#4a352b' },
  { title: 'Kene Plays Football', setting: 'Open space beside the family neighbourhood', beat: 'Kene plays football; preserve his character identity and wardrobe.', color: '#314333' },
  { title: 'Nneka Draws', setting: 'Quiet corner of the family home', beat: 'Nneka sketches, revealing her curiosity and inner world.', color: '#403447' },
  { title: 'The Radio', setting: 'Close insert of the family radio in the home', beat: 'The radio becomes the story catalyst; hold visual focus on the set.', color: '#382d28' },
  { title: 'Nnamdi Arrives', setting: 'Family home entrance', beat: 'Nnamdi enters and changes the emotional temperature of the room.', color: '#3c302b' },
  { title: 'The Notebook', setting: 'Family table and notebook insert', beat: 'A close visual beat around the notebook and what it represents.', color: '#463a2c' },
  { title: 'Friends in the Street', setting: 'Enugu neighbourhood street', beat: 'Return to the street and the community around the children.', color: '#344238' },
  { title: 'Courtyard Return', setting: 'Family courtyard in late-day light', beat: 'Bring the story back to the family space for a quiet transition.', color: '#554034' },
  { title: 'Final Home Hold', setting: 'Family home interior', beat: 'End on a deliberate, contemplative hold; preserve room for the final sound beat.', color: '#302b2b' },
] as const;

/**
 * Creates the actual editable Motion Studio project shell from the locked
 * production manifest. The hosted Blender scene remains the visual source;
 * these scene records provide the native timeline, editorial notes and
 * shot-to-source binding consumed by the production pipeline.
 */
export function createLastBroadcastMotionProject(): MotionProject {
  const now = new Date().toISOString();
  const template = createGeographicExplainerTemplate();
  const scenes: MotionScene[] = LAST_BROADCAST_SHOTS.map((shot, index) => {
    const direction = LAST_BROADCAST_SCENE_DIRECTIONS[index];
    const frameCount = shot.endFrame - shot.startFrame + 1;
    const durationMs = Math.round((frameCount / 24) * 1000);
    const metadata = {
      version: 1,
      shotId: shot.id,
      index: shot.index,
      camera: shot.camera,
      startFrame: shot.startFrame,
      endFrame: shot.endFrame,
      fps: 24,
      hostedSceneProjectId: LAST_BROADCAST_HOSTED_SCENE_ID,
      hostedSceneRevision: LAST_BROADCAST_SCENE_REVISION,
      hostedSceneObjectKey: LAST_BROADCAST_BLEND_OBJECT_KEY,
      hostedSceneSha256: LAST_BROADCAST_BLEND_SHA256,
      hostedSceneByteLength: LAST_BROADCAST_BLEND_BYTE_LENGTH,
    };
    return {
      id: shot.id,
      name: direction.title,
      durationMs,
      background: { kind: 'dusk-city', color: direction.color, grain: 0.12 },
      effects: { colorGrade: 'archival', vignette: 0.18, textureOverlay: 'film-dust' },
      transition: index === 0 ? 'none' : 'crossfade',
      transitionDurationMs: index === 0 ? 0 : 450,
      camera: createDefaultCamera(),
      layers: [],
      notes: [
        direction.setting,
        direction.beat,
        'Hosted Blender shot source; do not substitute a generated placeholder render.',
        '[motion-studio-shot:v1] ' + JSON.stringify(metadata),
      ].join('\\n'),
      soundCues: index === 6
        ? [{ timeMs: 0, label: 'Family radio insert — dialogue and broadcast audio pending editorial review', kind: 'ambience' }]
        : [],
      productionDirection: {
        lightingPreset: 'archival-warm',
        compositionLayout: 'cinematic-16:9',
        environmentSpec: { setting: direction.setting, required: true },
        visualAcceptance: { requireAllPrimarySubjects: false, requireSubjectMotion: false },
      },
    };
  });

  const project: MotionProject = {
    ...template,
    id: 'the-last-broadcast',
    title: LAST_BROADCAST_PROJECT_TITLE,
    schemaVersion: 1,
    createdAt: now,
    updatedAt: now,
    revision: 1,
    aspectRatio: '16:9',
    width: 1920,
    height: 1080,
    fps: 24,
    scenes,
    assets: [],
    audioTracks: [],
    audioClips: [],
    audioBuses: [],
    aiMeta: {
      prompt: 'A cinematic historical family drama set in 1960s Enugu, Nigeria. The family story unfolds through the city, railway, neighbourhood, home, children, radio and notebook.',
      styleName: 'Archival cinematic drama',
      language: 'English, Igbo and Nigerian Pidgin — dialogue mix pending editorial approval',
      productionBible: {
        setting: 'Enugu, Nigeria, 1960s',
        characters: ['Nnamdi', 'Adaeze', 'Kene', 'Nneka', 'Chika', 'Mama Ugo'],
        hostedSceneProjectId: LAST_BROADCAST_HOSTED_SCENE_ID,
        hostedSceneRevision: LAST_BROADCAST_SCENE_REVISION,
        sourceObjectKey: LAST_BROADCAST_BLEND_OBJECT_KEY,
        sourceSha256: LAST_BROADCAST_BLEND_SHA256,
        creditGenerationAllowed: false,
        editorialStatus: 'project-shell-created; visual-and-performance-review-pending',
      },
    },
  };
  return project;
}

export function isLastBroadcastProject(project: { id: string; title: string }): boolean {
  return project.id === 'the-last-broadcast' || project.title.trim().toLowerCase() === LAST_BROADCAST_PROJECT_TITLE.toLowerCase();
}

/**
 * Bind the authored 12-shot editorial manifest to the existing Motion Studio IR.
 * Source scene content, layers, camera state and audio remain intact; only scene identity,
 * duration and auditable shot metadata are assigned from the locked 24 fps manifest.
 */
export function applyLastBroadcastShotManifest(ir: ProductionIr): ProductionIr {
  if (ir.renderSettings.fps !== 24) throw new Error('LAST_BROADCAST_REQUIRES_24_FPS');
  if (ir.scenes.length !== LAST_BROADCAST_SHOTS.length) {
    throw new Error(`LAST_BROADCAST_REQUIRES_12_SCENES: received ${ir.scenes.length}`);
  }
  const totalFrames = LAST_BROADCAST_SHOTS.reduce((sum, shot) => sum + shot.endFrame - shot.startFrame + 1, 0);
  if (totalFrames !== 4320) throw new Error('LAST_BROADCAST_MANIFEST_FRAME_TOTAL_INVALID');

  return {
    ...ir,
    title: LAST_BROADCAST_PROJECT_TITLE,
    scenes: ir.scenes.map((scene, index) => {
      const shot = LAST_BROADCAST_SHOTS[index];
      const durationMs = ((shot.endFrame - shot.startFrame + 1) / ir.renderSettings.fps) * 1000;
      const metadata = JSON.stringify({
        version: 1,
        shotId: shot.id,
        index: shot.index,
        camera: shot.camera,
        startFrame: shot.startFrame,
        endFrame: shot.endFrame,
        fps: ir.renderSettings.fps,
        hostedSceneProjectId: LAST_BROADCAST_HOSTED_SCENE_ID,
        hostedSceneRevision: LAST_BROADCAST_SCENE_REVISION,
        hostedSceneObjectKey: LAST_BROADCAST_BLEND_OBJECT_KEY,
        hostedSceneSha256: LAST_BROADCAST_BLEND_SHA256,
        hostedSceneByteLength: LAST_BROADCAST_BLEND_BYTE_LENGTH,
      });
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
