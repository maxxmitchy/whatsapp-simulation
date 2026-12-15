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
): CharacterChoreographyFrame {
  const phase = (Math.max(0, localTimeMs) % 4000) / 4000;
  const reach = smooth(phase / 0.28);
  const transfer = smooth((phase - 0.43) / 0.16);
  const recover = smooth((phase - 0.68) / 0.24);
  // Canvas arms extend downward from the shoulder; a negative angle rotates the forearm inward.
  // The receiver is mirrored by the character renderer, so both participants use the same local angle.
  const reachAngle = -1.08;
  const restAngle = role === 'giver' ? 0.62 : 0.56;
  const arm = lerp(restAngle, reachAngle, reach) + recover * (restAngle - reachAngle);
  return {
    leftArmAngle: 0.58,
    rightArmAngle: arm,
    // Keep both parcel anchors at the inward edge of each torso so the mirrored hands meet.
    propX: 1.0,
    propY: 0.36 - Math.sin(Math.PI * clamp01(phase)) * 0.035,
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
  const t = Math.max(0, localTimeMs) / 1000;
  const phase = (t % 3.6) / 3.6;
  const idle = 0.025 * Math.sin(t * 2.4);
  if (pose === 'carry') {
    const lift = smooth(phase / 0.22) * (1 - smooth((phase - 0.78) / 0.22));
    const step = Math.sin(t * 5.4) * 0.07;
    return { leftArmAngle: 0.72 + step - lift * 0.18, rightArmAngle: 0.88 - step - lift * 0.2, propX: 0.82, propY: 0.34 - lift * 0.14, propRotation: Math.sin(t * 2.7) * 0.035, emphasis: lift };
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
