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
  action: 'hand-over' | 'collaborate' | 'group-collaboration' | 'product-turntable';
}

export const MOTION_GOLDEN_VIDEO_FIXTURES: readonly MotionGoldenVideoFixture[] = [
  { id: 'character-interactions-landscape', title: 'Character interactions · Landscape', aspectRatio: '16:9', width: 1280, height: 720, fps: 30, durationMs: 7200, sampleTimeMs: [0, 900, 2700, 5100], action: 'hand-over' },
  { id: 'character-interactions-portrait', title: 'Character interactions · Portrait', aspectRatio: '9:16', width: 720, height: 1280, fps: 30, durationMs: 7200, sampleTimeMs: [0, 900, 2700, 5100], action: 'collaborate' },
  { id: 'three-person-collaboration-landscape', title: 'Three-person collaboration · Landscape', aspectRatio: '16:9', width: 1280, height: 720, fps: 30, durationMs: 7200, sampleTimeMs: [0, 900, 2700, 5100], action: 'group-collaboration' },
  { id: 'three-person-collaboration-portrait', title: 'Three-person collaboration · Portrait', aspectRatio: '9:16', width: 720, height: 1280, fps: 30, durationMs: 7200, sampleTimeMs: [0, 900, 2700, 5100], action: 'group-collaboration' },
  { id: 'headphones-product-landscape', title: 'Over-ear headphones product turntable · Landscape', aspectRatio: '16:9', width: 1280, height: 720, fps: 30, durationMs: 7200, sampleTimeMs: [0, 900, 2700, 5100], action: 'product-turntable' },
  { id: 'headphones-product-portrait', title: 'Over-ear headphones product turntable · Portrait', aspectRatio: '9:16', width: 720, height: 1280, fps: 30, durationMs: 7200, sampleTimeMs: [0, 900, 2700, 5100], action: 'product-turntable' },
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
  if (fixture.action === 'product-turntable') {
    const layer = structuredClone(project.scenes[0].layers[0]);
    layer.id = 'golden-headphones-product';
    layer.name = 'Over-ear studio headphones';
    layer.kind = 'object-3d';
    layer.x = fixture.width * 0.5;
    layer.y = fixture.height * 0.49;
    layer.width = fixture.width * (fixture.aspectRatio === '9:16' ? 0.82 : 0.62);
    // The model's tallest point is the crown of the continuous headband. Give
    // the render viewport additional vertical breathing room so the crown is
    // never cropped during the product turntable's changing camera angle.
    layer.height = fixture.height * (fixture.aspectRatio === '9:16' ? 0.82 : 0.94);
    layer.startMs = 0;
    layer.endMs = fixture.durationMs;
    layer.visible = true;
    layer.zIndex = 2;
    layer.threeConfig = {
      primitive: 'product-headphones-over-ear',
      lightingPreset: 'soft-product',
      metalness: 0.82,
      roughness: 0.24,
      accentColor: '#f59e0b',
      label: 'STUDIO AUDIO',
      animationSeed: 8437,
      turntable: {
        axis: 'y',
        speed: 0.32,
        easing: 'ease-in-out',
        durationMs: fixture.durationMs,
        holdAtEnd: true,
      },
      camera: {
        orbitEnabled: true,
        orbitSpeed: 0.08,
        radius: 6.2,
        elevation: 2.2,
        // The renderer's base target is already y=0.92; do not apply the offset twice.
        targetYOffset: 0,
        framingPreset: fixture.aspectRatio === '9:16' ? 'portrait' : 'landscape',
      },
      animationBehaviors: [
        { type: 'entrance', durationMs: 850, fromScale: 0.84 },
        { type: 'float', axis: 'y', amplitude: 0.035, speed: 0.8, phase: 0.4 },
      ],
    };
    project.scenes[0].layers = [layer];
    return project;
  }
  if (fixture.action === 'group-collaboration') {
    const participants = [
      { id: 'facilitator', name: 'Facilitator', x: 0.18, pose: 'idle' as const, expression: 'confident' as const, facing: 'right' as const, prop: 'clipboard' as const, color: '#2563eb', hairStyle: 'curly' as const },
      { id: 'analyst', name: 'Analyst', x: 0.5, pose: 'inspect' as const, expression: 'focused' as const, facing: 'left' as const, prop: 'magnifier' as const, color: '#0f766e', hairStyle: 'short' as const },
      { id: 'contributor', name: 'Contributor', x: 0.82, pose: 'idle' as const, expression: 'curious' as const, facing: 'left' as const, prop: 'phone' as const, color: '#b45309', hairStyle: 'long' as const },
    ];
    project.scenes[0].layers = participants.map((participant, index) => {
      const layer = structuredClone(project.scenes[0].layers[0]);
      layer.id = `golden-${participant.id}`;
      layer.name = participant.name;
      layer.kind = 'character';
      layer.x = fixture.width * participant.x;
      layer.y = fixture.height * 0.54;
      layer.width = fixture.width * 0.22;
      layer.height = fixture.height * 0.68;
      layer.startMs = 0;
      layer.endMs = fixture.durationMs;
      layer.visible = true;
      layer.zIndex = index + 1;
      layer.characterConfig = {
        characterId: `golden-${participant.id}`,
        name: participant.name,
        style: 'playful-cartoon',
        pose: participant.pose,
        expression: participant.expression,
        primaryColor: participant.color,
        secondaryColor: '#1e293b',
        skinColor: '#a66b48',
        hairColor: '#172554',
        hairStyle: participant.hairStyle,
        bodyType: 'average',
        wardrobe: 'professional',
        identitySeed: 8430 + index,
        accentColor: '#f59e0b',
        prop: participant.prop,
        facing: participant.facing,
      };
      return layer;
    });
    return project;
  }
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
      pose: fixture.action === 'hand-over' ? 'hand-over' : 'collaborate',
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
