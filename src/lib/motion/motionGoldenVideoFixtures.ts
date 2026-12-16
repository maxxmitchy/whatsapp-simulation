import { createBlankMotionProject } from './motionTemplates';
import type { MotionAspectRatio, MotionCharacterConfig, MotionProject } from './motionTypes';

export interface MotionGoldenVideoFixture {
  id: string;
  title: string;
  aspectRatio: Extract<MotionAspectRatio, '16:9' | '9:16'>;
  width: number;
  height: number;
  fps: 30;
  durationMs: 7200;
  sampleTimeMs: readonly [number, number, number, number];
  action: 'hand-over' | 'collaborate';
}

export const MOTION_GOLDEN_VIDEO_FIXTURES: readonly MotionGoldenVideoFixture[] = [
  { id: 'character-interactions-landscape', title: 'Character interactions · Landscape', aspectRatio: '16:9', width: 1280, height: 720, fps: 30, durationMs: 7200, sampleTimeMs: [0, 900, 2700, 5100], action: 'hand-over' },
  { id: 'character-interactions-portrait', title: 'Character interactions · Portrait', aspectRatio: '9:16', width: 720, height: 1280, fps: 30, durationMs: 7200, sampleTimeMs: [0, 900, 2700, 5100], action: 'collaborate' },
] as const;

/** Builds the exact paired-character project consumed by preview, WebM and server MP4 renderers. */
export function createMotionGoldenVideoProject(fixture: MotionGoldenVideoFixture): MotionProject {
  const project = createBlankMotionProject(fixture.id);
  project.title = fixture.title;
  project.width = fixture.width;
  project.height = fixture.height;
  project.aspectRatio = fixture.aspectRatio;
  project.fps = fixture.fps;
  project.scenes[0].durationMs = fixture.durationMs;
  project.scenes[0].layers = ['giver', 'receiver'].map((role, index) => {
    const layer = structuredClone(project.scenes[0].layers[0]);
    const interactionRole = role as MotionCharacterConfig['interactionRole'];
    layer.id = `golden-${role}`;
    layer.name = `Golden ${role}`;
    layer.kind = 'character';
    const portrait = fixture.aspectRatio === '9:16';
    layer.x = fixture.width * (index === 0 ? (portrait ? 0.3 : 0.34) : (portrait ? 0.7 : 0.66));
    // Layer position is its center anchor. Portrait staging uses a larger rig so
    // the participants read at mobile size without crossing the frame edges.
    layer.y = fixture.height * 0.5;
    layer.width = fixture.width * (portrait ? 0.38 : 0.3);
    layer.height = fixture.height * (portrait ? 0.9 : 0.68);
    layer.startMs = 0;
    layer.endMs = fixture.durationMs;
    layer.visible = true;
    layer.zIndex = index + 1;
    layer.characterConfig = {
      characterId: `golden-${role}`,
      name: role === 'giver' ? 'Golden Giver' : 'Golden Receiver',
      style: 'playful-cartoon',
      pose: fixture.action,
      expression: 'focused',
      primaryColor: index === 0 ? '#2563eb' : '#0f766e',
      secondaryColor: '#1e293b',
      skinColor: '#a66b48',
      hairColor: '#172554',
      hairStyle: index === 0 ? 'curly' : 'short',
      bodyType: 'average',
      wardrobe: 'professional',
      identitySeed: index === 0 ? 8421 : 8422,
      accentColor: '#f59e0b',
      prop: 'parcel',
      facing: index === 0 ? 'right' : 'left',
      interactionGroupId: 'golden-parcel-handoff',
      interactionRole,
    };
    return layer;
  });
  return project;
}

/** Frame timestamps are quantized to the exact CFR frame boundary used by both exporters. */
export function getGoldenVideoFrameTime(fixture: MotionGoldenVideoFixture, requestedTimeMs: number): number {
  const frameIndex = Math.max(0, Math.min(Math.ceil(fixture.durationMs * fixture.fps / 1000) - 1, Math.round(requestedTimeMs * fixture.fps / 1000)));
  return (frameIndex / fixture.fps) * 1000;
}
