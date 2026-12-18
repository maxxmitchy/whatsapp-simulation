import type { MotionCharacterPose } from './motionTypes';

export interface CharacterChoreographyFrame {
  leftArmAngle: number;
  rightArmAngle: number;
  propX: number;
  propY: number;
  propRotation: number;
  emphasis: number;
  propVisible?: boolean;
}

export type CharacterInteractionRole = 'giver' | 'receiver';

/** Both participants sample the same clock so reach, transfer and recovery stay synchronized. */
export function evaluatePairedCharacterChoreography(
  role: CharacterInteractionRole,
  localTimeMs: number,
  dimensions: { width: number; height: number } = { width: 384, height: 489 },
): CharacterChoreographyFrame {
  const safeTimeMs = Number.isFinite(localTimeMs) ? Math.max(0, localTimeMs) : 0;
  const safeWidth = Number.isFinite(dimensions.width) ? Math.min(8192, Math.max(1, dimensions.width)) : 384;
  const safeHeight = Number.isFinite(dimensions.height) ? Math.min(8192, Math.max(1, dimensions.height)) : 489;
  const phase = (safeTimeMs % 4000) / 4000;
  const reach = smooth(phase / 0.28);
  const transfer = smooth((phase - 0.43) / 0.16);
  const recover = smooth((phase - 0.68) / 0.24);
  // Match the hand endpoint to the parcel anchor in the character's local coordinate space.
  // Paired rigs shorten the forearm on tall portrait canvases so it still reaches inward,
  // rather than pointing down past the prop. The receiver is mirrored by the renderer.
  const torsoW = safeWidth * 0.36;
  const torsoH = safeHeight * 0.34;
  const armLength = Math.min(torsoH * 0.88, torsoW * 1.5);
  const propX = 1.48;
  const horizontalReach = torsoW * (propX - 0.46);
  const verticalReach = Math.sqrt(Math.max(0, armLength ** 2 - horizontalReach ** 2));
  const reachAngle = -Math.atan2(horizontalReach, verticalReach);
  const propY = (verticalReach + torsoH * 0.18) / torsoH;
  const restAngle = role === 'giver' ? 0.62 : 0.56;
  const arm = lerp(restAngle, reachAngle, reach) + recover * (restAngle - reachAngle);
  return {
    leftArmAngle: 0.58,
    rightArmAngle: arm,
    propX,
    propY: propY - Math.sin(Math.PI * clamp01(phase)) * 0.012,
    propRotation: lerp(-0.06, 0.06, transfer),
    emphasis: reach * (1 - recover),
    propVisible: role === 'giver' ? phase < 0.52 : phase >= 0.52,
  };
}

const clamp01 = (value: number) => Math.max(0, Math.min(1, value));
const smooth = (value: number) => { const t = clamp01(value); return t * t * (3 - 2 * t); };
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** Deterministic action beats sampled from the layer-local timeline. */
export function evaluateCharacterChoreography(pose: MotionCharacterPose, localTimeMs: number): CharacterChoreographyFrame {
  const safeTimeMs = Number.isFinite(localTimeMs) ? Math.max(0, localTimeMs) : 0;
  const t = safeTimeMs / 1000;
  const phase = (t % 3.6) / 3.6;
  const idle = 0.025 * Math.sin(t * 2.4);
  if (pose === 'carry') {
    const lift = smooth(phase / 0.22) * (1 - smooth((phase - 0.78) / 0.22));
    const step = Math.sin(t * 5.4) * 0.07;
    return { leftArmAngle: 0.72 + step - lift * 0.18, rightArmAngle: 0.88 - step - lift * 0.2, propX: 0.82, propY: 0.34 - lift * 0.14, propRotation: Math.sin(t * 2.7) * 0.035, emphasis: lift };
  }
  if (pose === 'inspect') {
    // A focused analyst repeatedly leans into the work: reach, inspect the prop,
    // then recover. This is intentionally a single-arm focal gesture so group
    // scenes can keep supporting participants visually quiet.
    const reach = smooth(phase / 0.2);
    const hold = smooth((phase - 0.24) / 0.12);
    const recover = smooth((phase - 0.68) / 0.2);
    const gesture = reach * (1 - recover);
    const tap = Math.sin(t * 7.2) * hold * (1 - recover);
    return {
      leftArmAngle: 0.22 + idle,
      rightArmAngle: lerp(0.62, -0.58, gesture) + recover * 0.58,
      propX: 0.85 + gesture * 0.16,
      propY: 0.38 - gesture * 0.075 + tap * 0.018 + recover * 0.06,
      propRotation: tap * 0.12,
      emphasis: gesture,
    };
  }
  if (pose === 'hand-over') {
    const reach = smooth(phase / 0.32);
    const release = smooth((phase - 0.52) / 0.2);
    const returnArm = smooth((phase - 0.78) / 0.18);
    return { leftArmAngle: lerp(0.62, 0.08, reach) + returnArm * 0.54, rightArmAngle: lerp(0.82, 0.18, reach) + returnArm * 0.64, propX: lerp(0.82, 1.08, release), propY: 0.36 - Math.sin(Math.PI * clamp01(phase)) * 0.06, propRotation: lerp(-0.08, 0.08, release), emphasis: reach * (1 - returnArm) };
  }
  if (pose === 'collaborate') {
    const work = 0.5 + 0.5 * Math.sin(t * 3.2);
    const lean = Math.sin(t * 1.6) * 0.035;
    return { leftArmAngle: -0.62 - work * 0.2, rightArmAngle: -0.82 + work * 0.24, propX: 0.88 + lean, propY: 0.42 - work * 0.1, propRotation: Math.sin(t * 3.2) * 0.045, emphasis: work };
  }
  return { leftArmAngle: 0.22 + idle, rightArmAngle: -0.22 - idle, propX: 0.85, propY: 0.38, propRotation: 0, emphasis: 0 };
}
