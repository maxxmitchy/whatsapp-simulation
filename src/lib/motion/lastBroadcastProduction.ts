import type { ProductionIr } from './engine/productionIr';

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
