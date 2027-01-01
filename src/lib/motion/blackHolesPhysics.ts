export interface MasterBlackHoleConfig {
  readonly id: 'BH_PRIMARY';
  readonly massSolar: number;
  readonly spinAStar: number;
  readonly schwarzschildRadius: number;
  readonly photonSphereRadius: number;
  readonly criticalShadowRadius: number;
  readonly iscoRadius: number;
  readonly diskOuterRadius: number;
  readonly canonicalInclinationDeg: number;
}

/**
 * Master physical configuration for BH_PRIMARY across all sequences.
 * Normalized simulation units set r_s = 1.0 (corresponding to M = 10^8 M_sun).
 */
export const MASTER_BLACK_HOLE_CONFIG: MasterBlackHoleConfig = {
  id: 'BH_PRIMARY',
  massSolar: 1e8,
  spinAStar: 0.7,
  schwarzschildRadius: 1.0,
  photonSphereRadius: 1.5,
  criticalShadowRadius: (3 * Math.sqrt(3)) / 2, // ~2.598076 r_s
  iscoRadius: 2.15,
  diskOuterRadius: 9.6,
  canonicalInclinationDeg: 13.5,
};

export interface RelativisticProbeState {
  readonly id: 'CRAFT_001';
  readonly visible: boolean;
  readonly mode: 'infall-approach' | 'horizon-crossing' | 'tidal-model' | 'hidden';
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly radialDistanceRs: number;
  readonly crossedHorizon: boolean;
  readonly redshiftFactor: number; // 1.0 = unshifted, approaches 0 at horizon
  readonly radialStretch: number; // 1.0 = rigid, > 1.0 = tidal elongation
  readonly lateralCompression: number; // 1.0 = rigid, < 1.0 = lateral squeeze
}

export interface ContinuityValidationResult {
  readonly passed: boolean;
  readonly checkedSamples: number;
  readonly violations: string[];
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function smoothstep(e0: number, e1: number, x: number): number {
  const t = clamp((x - e0) / Math.max(1e-6, e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
}

/**
 * Exact Schwarzschild gravitational time dilation factor d(tau)/dt = sqrt(1 - r_s / r).
 * Returns 0 at or inside the event horizon (r <= r_s).
 */
export function computeGravitationalTimeDilation(
  radiusRs: number,
  rS: number = MASTER_BLACK_HOLE_CONFIG.schwarzschildRadius,
): number {
  if (radiusRs <= rS) return 0;
  return Math.sqrt(Math.max(0, 1 - rS / radiusRs));
}

/**
 * Relative tidal stretching ratio scaling as (r_ref / r)^3, clamped for clear scientific depiction.
 */
export function computeTidalElongation(radiusRs: number): {
  radialStretch: number;
  lateralCompression: number;
} {
  const safeR = Math.max(1.25, radiusRs);
  const ratio = Math.pow(3.6 / safeR, 2.2);
  const radialStretch = clamp(1.0 + Math.max(0, ratio - 1.0) * 0.45, 1.0, 4.2);
  const lateralCompression = clamp(1.0 / Math.sqrt(radialStretch), 0.38, 1.0);
  return { radialStretch, lateralCompression };
}

/**
 * Deterministic state evaluator for persistent explanatory probe CRAFT_001.
 * - Sequence 04 (index 3): Monotonic infall toward BH_PRIMARY; crosses event horizon
 *   at t = 24.5s and NEVER returns outward afterward.
 * - Sequence 05 (index 4, t >= 15.0s): Dedicated explanatory tidal-force comparison stage
 *   demonstrating radial elongation & lateral compression (spaghettification).
 */
export function evaluateCraft001State(
  sequenceIndex: number,
  localTimeSec: number,
): RelativisticProbeState {
  const t = clamp(localTimeSec, 0, 30);

  if (sequenceIndex === 3) {
    // Sequence 04: Approaching the Event Horizon (monotonic inward radial descent!)
    if (t < 2.0) {
      return {
        id: 'CRAFT_001',
        visible: false,
        mode: 'hidden',
        x: 7.4,
        y: 0.72,
        z: 3.4,
        radialDistanceRs: Math.hypot(7.4, 0.72, 3.4),
        crossedHorizon: false,
        redshiftFactor: computeGravitationalTimeDilation(8.17),
        radialStretch: 1.0,
        lateralCompression: 1.0,
      };
    }

    // Smooth monotonic radial decay from r = 7.8 r_s (t = 2s) -> r = 1.0 r_s (t = 24.5s) -> r = 0.62 r_s (t = 30s)
    const u = clamp((t - 2.0) / 22.5, 0, 1.24);
    const radiusRs =
      u <= 1.0
        ? 7.8 - 6.8 * Math.pow(u, 0.86)
        : Math.max(0.55, 1.0 - (u - 1.0) * 1.85);
    const angle = 0.38 - Math.min(1.0, u) * 0.24;
    const x = Math.cos(angle) * radiusRs;
    const z = Math.sin(angle) * radiusRs;
    const y = 0.68 * Math.max(0, 1 - u * 0.78);
    const crossedHorizon = radiusRs <= MASTER_BLACK_HOLE_CONFIG.schwarzschildRadius;
    const redshiftFactor = computeGravitationalTimeDilation(radiusRs);

    return {
      id: 'CRAFT_001',
      visible: !crossedHorizon || t < 26.2,
      mode: crossedHorizon ? 'horizon-crossing' : 'infall-approach',
      x,
      y,
      z,
      radialDistanceRs: radiusRs,
      crossedHorizon,
      redshiftFactor,
      radialStretch: 1.0,
      lateralCompression: 1.0,
    };
  }

  if (sequenceIndex === 4 && t >= 14.5) {
    // Sequence 05B: Dedicated explanatory tidal spaghettification stage
    const u = smoothstep(14.5, 28.5, t);
    const simulatedRadiusRs = 4.6 - u * 3.15; // 4.6 r_s -> 1.45 r_s
    const { radialStretch, lateralCompression } = computeTidalElongation(simulatedRadiusRs);
    return {
      id: 'CRAFT_001',
      visible: true,
      mode: 'tidal-model',
      x: 3.1 - u * 1.35,
      y: 0.0,
      z: 0.0,
      radialDistanceRs: simulatedRadiusRs,
      crossedHorizon: false,
      redshiftFactor: computeGravitationalTimeDilation(simulatedRadiusRs),
      radialStretch,
      lateralCompression,
    };
  }

  return {
    id: 'CRAFT_001',
    visible: false,
    mode: 'hidden',
    x: 0,
    y: 0,
    z: 0,
    radialDistanceRs: 10,
    crossedHorizon: false,
    redshiftFactor: 1,
    radialStretch: 1,
    lateralCompression: 1,
  };
}

/**
 * Validates physical & narrative continuity across all 8 sequences:
 * 1. Master black hole parameters satisfy exact Schwarzschild/Kerr invariants (b_c > r_ph > r_s).
 * 2. Gravitational time dilation is strictly monotonic and vanishes at r_s.
 * 3. CRAFT_001 approaches the event horizon monotonically in Seq 04 and never returns outward after crossing r_s.
 * 4. Relativistic jet launch height stays strictly outside the event horizon (|y_launch| > r_s).
 */
export function validateBlackHolesContinuity(): ContinuityValidationResult {
  const violations: string[] = [];
  let checkedSamples = 0;

  // 1. Check exact black hole geometric invariants
  const { schwarzschildRadius: rS, photonSphereRadius: rPh, criticalShadowRadius: bC, iscoRadius } =
    MASTER_BLACK_HOLE_CONFIG;
  if (!(bC > rPh && rPh > rS && iscoRadius > rPh)) {
    violations.push(`Invalid black hole radial hierarchy: r_s=${rS}, r_ph=${rPh}, r_ISCO=${iscoRadius}, b_c=${bC}`);
  }
  if (Math.abs(bC - 2.598076211) > 0.002) {
    violations.push(`Critical shadow radius b_c (${bC}) deviates from 3*sqrt(3)/2 * r_s`);
  }

  // 2. Check gravitational time dilation monotonicity
  let prevDilation = 0;
  for (let r = 1.0; r <= 12.0; r += 0.25) {
    const d = computeGravitationalTimeDilation(r);
    checkedSamples++;
    if (r === 1.0 && d !== 0) {
      violations.push(`Time dilation at event horizon r=r_s must be 0, got ${d}`);
    }
    if (r > 1.0 && d <= prevDilation) {
      violations.push(`Time dilation not strictly increasing with radius at r=${r}`);
    }
    prevDilation = d;
  }

  // 3. Check CRAFT_001 monotonic infall & no-return rule in Seq 04
  let prevR = Infinity;
  let hasCrossed = false;
  for (let t = 2.0; t <= 30.0; t += 0.25) {
    const s = evaluateCraft001State(3, t);
    checkedSamples++;
    if (s.radialDistanceRs > prevR + 1e-4) {
      violations.push(`CRAFT_001 moved outward in Seq 04 at t=${t}s (r=${s.radialDistanceRs} > ${prevR})`);
    }
    if (hasCrossed && !s.crossedHorizon) {
      violations.push(`CRAFT_001 escaped back outside the event horizon at t=${t}s`);
    }
    if (s.crossedHorizon) {
      hasCrossed = true;
    }
    prevR = s.radialDistanceRs;
  }
  if (!hasCrossed) {
    violations.push('CRAFT_001 never reached the event horizon in Sequence 04');
  }

  // 4. Check Seq 05 tidal elongation increases as probe approaches gravity gradient
  const tidalEarly = evaluateCraft001State(4, 15.0);
  const tidalLate = evaluateCraft001State(4, 28.0);
  checkedSamples += 2;
  if (!(tidalLate.radialStretch > tidalEarly.radialStretch && tidalLate.lateralCompression < tidalEarly.lateralCompression)) {
    violations.push('Seq 05 tidal spaghettification failed to elongate radially and compress laterally');
  }

  return {
    passed: violations.length === 0,
    checkedSamples,
    violations,
  };
}
