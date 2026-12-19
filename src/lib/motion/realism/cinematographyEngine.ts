import type {
  AnimationTrack,
  MotionCameraState,
  MotionThreeLightingPreset,
} from '../motionTypes';
import type {
  LightingRigSpec,
  ProductionSceneIr,
  ShotCinematographySpec,
  Vec3,
} from '../engine/productionIr';

export interface CompiledCameraPlan {
  camera: MotionCameraState;
  focalLengthMm: number;
  aspectAdaptationFactor: number;
  depthOfField: {
    enabled: boolean;
    focusDistanceMeters: number;
    apertureFStop: number;
    cocBlurStrength: number;
  };
}

function focalLengthToVerticalFovDeg(focalLengthMm: number, aspect: number): number {
  // Standard 36x24mm full-frame sensor adapted cleanly for portrait vs landscape framing
  const sensorHeightMm = aspect < 1 ? 30 : 24;
  const rad = 2 * Math.atan(sensorHeightMm / (2 * Math.max(14, Math.min(200, focalLengthMm))));
  return Math.max(18, Math.min(95, (rad * 180) / Math.PI));
}

function upsertCameraTrack(
  tracks: AnimationTrack[],
  property: AnimationTrack['property'],
  startMs: number,
  endMs: number,
  startVal: number,
  endVal: number,
  midVal?: number,
): AnimationTrack[] {
  const filtered = tracks.filter(t => t.property !== property);
  const keyframes: AnimationTrack['keyframes'] = midVal !== undefined
    ? [
        { id: `cam-${property}-0`, timeMs: startMs, value: startVal, easing: 'ease-in-out' },
        { id: `cam-${property}-1`, timeMs: Math.round((startMs + endMs) / 2), value: midVal, easing: 'ease-in-out' },
        { id: `cam-${property}-2`, timeMs: endMs, value: endVal, easing: 'ease-in-out' },
      ]
    : [
        { id: `cam-${property}-0`, timeMs: startMs, value: startVal, easing: 'ease-in-out' },
        { id: `cam-${property}-1`, timeMs: endMs, value: endVal, easing: 'ease-in-out' },
      ];
  return [...filtered, { id: `track-cam-${property}`, property, keyframes }];
}

/**
 * Compiles a high-level reusable ShotCinematographySpec into real MotionCameraState tracks
 * that drive both 2D composition cameras and 3D Three.js perspective/orthographic cameras,
 * explicitly adapting distance, headroom, and FOV for portrait (9:16) vs landscape (16:9).
 */
export function compileShotToCameraTracks(params: {
  shot: ShotCinematographySpec;
  width: number;
  height: number;
  subjectPosition?: Vec3;
  baseCamera?: MotionCameraState;
}): CompiledCameraPlan {
  const { shot, width, height } = params;
  const aspect = Math.max(0.35, width / Math.max(1, height));
  const isPortrait = aspect < 0.85;
  // Portrait framing pulls back slightly so full subjects stay inside narrow horizontal margins
  const aspectAdaptationFactor = isPortrait ? 1.28 : 1.0;

  const subject = params.subjectPosition ?? { x: 0, y: 0, z: 0 };
  const base: MotionCameraState = params.baseCamera ?? {
    x: 0,
    y: 0,
    zoom: 1,
    rotation: 0,
    posX: 0,
    posY: 2.2,
    posZ: 7.5,
    targetX: 0,
    targetY: 0,
    targetZ: 0,
    fov: 42,
    projection: 'perspective',
    orthoScale: 6,
    tracks: [],
  };

  let dist = 7.5 * aspectAdaptationFactor;
  let elev = 1.8;
  let lateralOffset = 0;
  let zoomStart = 1.0;
  let projection: 'perspective' | 'orthographic' = 'perspective';
  let orthoScale = 6.5;

  switch (shot.shotType) {
    case 'establishing':
      dist = 13.5 * aspectAdaptationFactor;
      elev = 4.2;
      zoomStart = 0.92;
      break;
    case 'wide':
      dist = 9.5 * aspectAdaptationFactor;
      elev = 2.4;
      zoomStart = 1.0;
      break;
    case 'medium':
      dist = 5.6 * aspectAdaptationFactor;
      elev = 1.6;
      zoomStart = 1.15;
      break;
    case 'close-up':
      dist = 3.1 * aspectAdaptationFactor;
      elev = 1.35;
      zoomStart = 1.38;
      break;
    case 'over-the-shoulder':
      dist = 4.4 * aspectAdaptationFactor;
      elev = 1.65;
      lateralOffset = isPortrait ? 0.9 : 1.6;
      zoomStart = 1.22;
      break;
    case 'tracking':
      dist = 6.2 * aspectAdaptationFactor;
      elev = 1.7;
      zoomStart = 1.08;
      break;
    case 'top-down':
      dist = 0.25;
      elev = 11.0 * aspectAdaptationFactor;
      zoomStart = 1.0;
      break;
    case 'isometric':
      projection = 'orthographic';
      dist = 8.5;
      elev = 8.5;
      lateralOffset = 8.5;
      orthoScale = isPortrait ? 8.2 : 6.2;
      zoomStart = 1.0;
      break;
  }

  // Framing rule offsets (rule-of-thirds shifts target slightly laterally)
  const targetOffsetX = shot.framingRule === 'rule-of-thirds' ? (isPortrait ? 0.25 : 0.65) : 0;
  const targetOffsetY = shot.framingRule === 'headroom-safe' ? 0.25 : 0;

  const startPos: Vec3 = {
    x: subject.x + lateralOffset,
    y: subject.y + elev,
    z: subject.z + dist,
  };
  let endPos: Vec3 = { ...startPos };
  let midPos: Vec3 | undefined;

  const startTarget: Vec3 = {
    x: subject.x + targetOffsetX,
    y: subject.y + targetOffsetY,
    z: subject.z,
  };
  let endTarget: Vec3 = { ...startTarget };
  let zoomEnd = zoomStart;
  let camXStart = 0;
  let camXEnd = 0;
  let camYStart = 0;
  let camYEnd = 0;

  const baseFov = focalLengthToVerticalFovDeg(shot.focalLengthMm, aspect);
  let fovEnd = baseFov;

  switch (shot.movement) {
    case 'dolly-in':
      endPos = { ...startPos, z: subject.z + Math.max(2.0, dist * 0.72) };
      zoomEnd = zoomStart * 1.14;
      break;
    case 'dolly-out':
      endPos = { ...startPos, z: subject.z + dist * 1.32 };
      zoomEnd = Math.max(0.8, zoomStart * 0.88);
      break;
    case 'pan-left':
      endTarget = { ...startTarget, x: startTarget.x - 1.8 };
      camXStart = 28;
      camXEnd = -28;
      break;
    case 'pan-right':
      endTarget = { ...startTarget, x: startTarget.x + 1.8 };
      camXStart = -28;
      camXEnd = 28;
      break;
    case 'tilt-up':
      endTarget = { ...startTarget, y: startTarget.y + 1.4 };
      camYStart = 22;
      camYEnd = -22;
      break;
    case 'tilt-down':
      endTarget = { ...startTarget, y: startTarget.y - 1.4 };
      camYStart = -22;
      camYEnd = 22;
      break;
    case 'zoom-in':
      fovEnd = Math.max(20, baseFov * 0.76);
      zoomEnd = zoomStart * 1.24;
      break;
    case 'zoom-out':
      fovEnd = Math.min(82, baseFov * 1.24);
      zoomEnd = Math.max(0.8, zoomStart * 0.84);
      break;
    case 'orbit': {
      const r = Math.max(3.0, Math.hypot(startPos.x - subject.x, startPos.z - subject.z));
      startPos.x = subject.x - r * 0.65;
      startPos.z = subject.z + r * 0.76;
      midPos = { x: subject.x, y: startPos.y, z: subject.z + r };
      endPos = { x: subject.x + r * 0.65, y: startPos.y, z: subject.z + r * 0.76 };
      break;
    }
    case 'track':
      startPos.x = subject.x - 2.2;
      endPos = { x: subject.x + 2.2, y: startPos.y, z: startPos.z };
      startTarget.x = subject.x - 1.2;
      endTarget = { x: subject.x + 1.2, y: startTarget.y, z: startTarget.z };
      break;
    case 'static':
    default:
      break;
  }

  let tracks = [...base.tracks];
  tracks = upsertCameraTrack(tracks, 'camPosX', shot.startMs, shot.endMs, startPos.x, endPos.x, midPos?.x);
  tracks = upsertCameraTrack(tracks, 'camPosY', shot.startMs, shot.endMs, startPos.y, endPos.y, midPos?.y);
  tracks = upsertCameraTrack(tracks, 'camPosZ', shot.startMs, shot.endMs, startPos.z, endPos.z, midPos?.z);
  tracks = upsertCameraTrack(tracks, 'camTargetX', shot.startMs, shot.endMs, startTarget.x, endTarget.x);
  tracks = upsertCameraTrack(tracks, 'camTargetY', shot.startMs, shot.endMs, startTarget.y, endTarget.y);
  tracks = upsertCameraTrack(tracks, 'camTargetZ', shot.startMs, shot.endMs, startTarget.z, endTarget.z);
  tracks = upsertCameraTrack(tracks, 'camFov', shot.startMs, shot.endMs, baseFov, fovEnd);
  tracks = upsertCameraTrack(tracks, 'camZoom', shot.startMs, shot.endMs, zoomStart, zoomEnd);
  tracks = upsertCameraTrack(tracks, 'camX', shot.startMs, shot.endMs, camXStart, camXEnd);
  tracks = upsertCameraTrack(tracks, 'camY', shot.startMs, shot.endMs, camYStart, camYEnd);
  if (projection === 'orthographic') {
    tracks = upsertCameraTrack(tracks, 'camOrthoScale', shot.startMs, shot.endMs, orthoScale, orthoScale);
  }

  const dofEnabled = Boolean(shot.depthOfField?.enabled);
  const aperture = shot.depthOfField?.apertureFStop ?? 2.8;
  const cocBlurStrength = dofEnabled ? Math.min(1, Math.max(0.05, 2.8 / Math.max(1.2, aperture))) : 0;

  return {
    camera: {
      ...base,
      x: camXStart,
      y: camYStart,
      zoom: zoomStart,
      posX: startPos.x,
      posY: startPos.y,
      posZ: startPos.z,
      targetX: startTarget.x,
      targetY: startTarget.y,
      targetZ: startTarget.z,
      fov: baseFov,
      projection,
      orthoScale,
      tracks,
    },
    focalLengthMm: shot.focalLengthMm,
    aspectAdaptationFactor,
    depthOfField: {
      enabled: dofEnabled,
      focusDistanceMeters: shot.depthOfField?.focusDistanceMeters ?? dist,
      apertureFStop: aperture,
      cocBlurStrength,
    },
  };
}

export interface ExtendedLightingRigProfile {
  id: string;
  baseThreePreset: MotionThreeLightingPreset;
  hdriSlug: string;
  exposure: number;
  colorTemperatureK: number;
  contactShadows: boolean;
  ambientIntensity: number;
  shadowSoftness: number;
}

/**
 * Additive cinematic lighting rigs mapped cleanly onto existing MotionThreeLightingPreset
 * profiles without replacing any existing presets.
 */
export const EXTENDED_LIGHTING_RIGS: Record<string, ExtendedLightingRigProfile> = {
  'golden-hour-cinematic': {
    id: 'golden-hour-cinematic',
    baseThreePreset: 'editorial-warm',
    hdriSlug: 'studio-warm-softbox',
    exposure: 1.08,
    colorTemperatureK: 3900,
    contactShadows: true,
    ambientIntensity: 0.55,
    shadowSoftness: 0.72,
  },
  'moonlit-noir': {
    id: 'moonlit-noir',
    baseThreePreset: 'dramatic-noir',
    hdriSlug: 'studio-dark-rim',
    exposure: 0.88,
    colorTemperatureK: 7600,
    contactShadows: true,
    ambientIntensity: 0.32,
    shadowSoftness: 0.45,
  },
  'biomedical-macro': {
    id: 'biomedical-macro',
    baseThreePreset: 'scientific-clinical',
    hdriSlug: 'studio-clinical-soft',
    exposure: 1.05,
    colorTemperatureK: 6100,
    contactShadows: true,
    ambientIntensity: 0.75,
    shadowSoftness: 0.85,
  },
  'studio-product-specular': {
    id: 'studio-product-specular',
    baseThreePreset: 'soft-product',
    hdriSlug: 'studio-product-neutral',
    exposure: 1.12,
    colorTemperatureK: 5500,
    contactShadows: true,
    ambientIntensity: 0.65,
    shadowSoftness: 0.8,
  },
};

export function resolveLightingRigForQuality(
  rig: LightingRigSpec,
  qualityTier: 'draft' | 'balanced' | 'high' | 'master',
): LightingRigSpec & { baseThreePreset: MotionThreeLightingPreset; shadowMapSize: number; iblEnabled: boolean } {
  const extended = EXTENDED_LIGHTING_RIGS[rig.preset];
  const baseThreePreset = extended?.baseThreePreset ?? (rig.preset as MotionThreeLightingPreset);
  const shadowMapSize = qualityTier === 'draft' ? 512 : qualityTier === 'balanced' ? 1024 : 2048;
  const iblEnabled = qualityTier !== 'draft';
  return {
    ...rig,
    hdriSlug: rig.hdriSlug ?? extended?.hdriSlug,
    baseThreePreset,
    shadowMapSize,
    iblEnabled,
    contactShadows: qualityTier === 'draft' ? false : rig.contactShadows,
  };
}

/**
 * Checks consecutive scenes for jarring exposure or color-temperature jumps.
 */
export function evaluateLightingConsistency(scenes: ProductionSceneIr[]): {
  consistent: boolean;
  warnings: string[];
} {
  const warnings: string[] = [];
  for (let i = 1; i < scenes.length; i += 1) {
    const prev = scenes[i - 1];
    const curr = scenes[i];
    const expDelta = Math.abs(curr.lighting.exposure - prev.lighting.exposure);
    const kelvinDelta = Math.abs(curr.lighting.colorTemperatureK - prev.lighting.colorTemperatureK);
    if (expDelta > 0.65) {
      warnings.push(
        `Large exposure jump (${expDelta.toFixed(2)}) between scenes "${prev.id}" and "${curr.id}".`,
      );
    }
    if (kelvinDelta > 2800) {
      warnings.push(
        `Large color temperature shift (${kelvinDelta}K) between scenes "${prev.id}" and "${curr.id}".`,
      );
    }
  }
  return { consistent: warnings.length === 0, warnings };
}
