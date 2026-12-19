import type { MotionThreeAnimationBehavior, MotionThreeBehaviorAxis } from './motionTypes';

export interface MotionThreeBehaviorTransform {
  position: [number, number, number];
  rotation: [number, number, number];
  scale: number;
  opacity: number;
  explosionDistance: number;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, Number.isFinite(value) ? value : 0));
}

function deterministicPhase(seed: number, index: number): number {
  let value = (Math.trunc(seed) + index * 0x45d9f3b) | 0;
  value = Math.imul(value ^ (value >>> 16), 0x45d9f3b);
  value = Math.imul(value ^ (value >>> 16), 0x45d9f3b);
  value = (value ^ (value >>> 16)) >>> 0;
  return (value / 0xffffffff) * Math.PI * 2;
}

function axisIndex(axis: MotionThreeBehaviorAxis): number {
  return axis === 'x' ? 0 : axis === 'y' ? 1 : 2;
}

function interpolatePath(
  points: Array<[number, number, number]>,
  progress: number,
): [number, number, number] {
  if (points.length === 0) return [0, 0, 0];
  if (points.length === 1) return [...points[0]];
  const scaled = clamp(progress, 0, 1) * (points.length - 1);
  const index = Math.min(points.length - 2, Math.floor(scaled));
  const local = scaled - index;
  return [0, 1, 2].map(axis =>
    points[index][axis] + (points[index + 1][axis] - points[index][axis]) * local,
  ) as [number, number, number];
}

/**
 * Evaluates serializable 3D motion behaviours as a pure function of timeline time.
 * No wall-clock reads or random values are used, so preview and export stay deterministic.
 */
export function evaluateMotionThreeBehaviors(
  behaviors: readonly MotionThreeAnimationBehavior[] = [],
  timeMs: number,
  seed = 0,
): MotionThreeBehaviorTransform {
  const result: MotionThreeBehaviorTransform = {
    position: [0, 0, 0],
    rotation: [0, 0, 0],
    scale: 1,
    opacity: 1,
    explosionDistance: 0,
  };

  behaviors.slice(0, 8).forEach((behavior, index) => {
    const normalizedTimeMs = Math.max(0, Number.isFinite(timeMs) ? timeMs : 0);
    const startOffsetMs = behavior.startOffsetMs ?? 0;
    if (normalizedTimeMs < startOffsetMs && behavior.type !== 'entrance' && behavior.type !== 'exit') return;
    const behaviorTimeMs = Math.max(0, normalizedTimeMs - startOffsetMs);
    const seconds = behaviorTimeMs / 1000;
    const explicitPhase = 'phase' in behavior ? behavior.phase : undefined;
    const behaviorSeed = 'seed' in behavior ? behavior.seed : undefined;
    const phase = Number.isFinite(explicitPhase)
      ? explicitPhase as number
      : deterministicPhase(behaviorSeed ?? seed, index);
    if (behavior.type === 'orbit') {
      const angle = seconds * clamp(behavior.speed, -20, 20) + phase;
      const radius = clamp(behavior.radius, 0, 1000);
      const axis = behavior.axis;
      const pair = axis === 'x' ? [1, 2] : axis === 'y' ? [0, 2] : [0, 1];
      result.position[pair[0]] += Math.cos(angle) * radius;
      result.position[pair[1]] += Math.sin(angle) * radius;
    } else if (behavior.type === 'float') {
      const axis = axisIndex(behavior.axis);
      result.position[axis] += Math.sin(seconds * clamp(behavior.speed, -20, 20) + phase) *
        clamp(behavior.amplitude, -100, 100);
    } else if (behavior.type === 'rotate') {
      const axis = axisIndex(behavior.axis);
      result.rotation[axis] += seconds * clamp(behavior.speed, -20, 20) + phase;
    } else if (behavior.type === 'pulse') {
      const pulse = Math.sin(seconds * clamp(behavior.speed, -20, 20) + phase);
      result.scale *= 1 + pulse * clamp(behavior.amplitude, 0, 0.8);
    } else if (behavior.type === 'path-follow') {
      const durationMs = Math.max(1, behavior.durationMs);
      const elapsed = behavior.loop ? ((behaviorTimeMs % durationMs) / durationMs) : clamp(behaviorTimeMs / durationMs, 0, 1);
      const position = interpolatePath(behavior.points, elapsed);
      result.position[0] += position[0];
      result.position[1] += position[1];
      result.position[2] += position[2];
    } else if (behavior.type === 'entrance') {
      const startMs = Math.max(0, behavior.startMs ?? 0);
      const durationMs = Math.max(1, behavior.durationMs);
      const progress = clamp((behaviorTimeMs - startMs) / durationMs, 0, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      const fromScale = clamp(behavior.fromScale ?? 0.72, 0.05, 2);
      result.opacity *= eased;
      result.scale *= fromScale + (1 - fromScale) * eased;
    } else if (behavior.type === 'exit') {
      const startMs = Math.max(0, behavior.startMs);
      const durationMs = Math.max(1, behavior.durationMs);
      const progress = clamp((behaviorTimeMs - startMs) / durationMs, 0, 1);
      const toScale = clamp(behavior.toScale ?? 0.82, 0.05, 2);
      result.opacity *= 1 - progress;
      result.scale *= 1 + (toScale - 1) * progress;
    } else if (behavior.type === 'explode') {
      const distance = clamp(behavior.distance, 0, 100);
      const speed = clamp(behavior.speed, -20, 20);
      const progress = 0.5 - 0.5 * Math.cos(seconds * speed + phase);
      result.explosionDistance += distance * progress;
    } else if (behavior.type === 'hinge') {
      result.rotation[axisIndex(behavior.axis)] += Math.sin(seconds * clamp(behavior.speed, -20, 20) + phase) * clamp(behavior.amplitude, -Math.PI, Math.PI);
    } else if (behavior.type === 'slider') {
      result.position[axisIndex(behavior.axis)] += Math.sin(seconds * clamp(behavior.speed, -20, 20) + phase) * clamp(behavior.distance, -100, 100);
    } else if (behavior.type === 'gear') {
      result.rotation[axisIndex(behavior.axis)] += seconds * clamp(behavior.speed, -20, 20) * clamp(behavior.ratio ?? 1, -20, 20) + phase;
    }
  });

  result.scale = clamp(result.scale, 0.1, 5);
  result.opacity = clamp(result.opacity, 0, 1);
  result.explosionDistance = clamp(result.explosionDistance, 0, 100);
  return result;
}
