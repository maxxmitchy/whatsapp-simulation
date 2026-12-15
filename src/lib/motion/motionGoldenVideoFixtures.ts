import type { MotionAspectRatio } from './motionTypes';

export interface MotionGoldenVideoFixture {
  id: string;
  title: string;
  aspectRatio: Extract<MotionAspectRatio, '16:9' | '9:16'>;
  width: number;
  height: number;
  fps: 30;
  durationMs: 7200;
  sampleTimeMs: readonly [number, number, number, number];
  action: 'carry' | 'hand-over' | 'collaborate';
}

export const MOTION_GOLDEN_VIDEO_FIXTURES: readonly MotionGoldenVideoFixture[] = [
  { id: 'character-interactions-landscape', title: 'Character interactions · Landscape', aspectRatio: '16:9', width: 1280, height: 720, fps: 30, durationMs: 7200, sampleTimeMs: [0, 900, 2700, 5100], action: 'hand-over' },
  { id: 'character-interactions-portrait', title: 'Character interactions · Portrait', aspectRatio: '9:16', width: 720, height: 1280, fps: 30, durationMs: 7200, sampleTimeMs: [0, 900, 2700, 5100], action: 'collaborate' },
] as const;

/** Frame timestamps are quantized to the exact CFR frame boundary used by both exporters. */
export function getGoldenVideoFrameTime(fixture: MotionGoldenVideoFixture, requestedTimeMs: number): number {
  const frameIndex = Math.max(0, Math.min(Math.ceil(fixture.durationMs * fixture.fps / 1000) - 1, Math.round(requestedTimeMs * fixture.fps / 1000)));
  return (frameIndex / fixture.fps) * 1000;
}
