import { sanitizeSvgMarkup } from './motionNativePrimitives';
import { getMotionAssetById } from './assetRegistry';
import { resolveSemanticMotionAsset } from './assetResolver';
import { resolveMotionStyleSpec, type MotionStyleSpec } from './motionStyles';
import { applyMotionPresetToLayer, evaluateLayerAtTime } from './motionTimeline';
import {
  createDefaultCamera,
  createDefaultShadow,
  MotionProjectSchema,
  type AnimationTrack,
  type MotionAspectRatio,
  type MotionCharacterExpression,
  type MotionCharacterPose,
  type MotionEasingType,
  type MotionEnvironmentPreset,
  type MotionIllustrationPreset,
  type MotionKeyframe,
  type MotionLayer,
  type MotionMapPin,
  type MotionMapRegion,
  type MotionMapRoute,
  type MotionParticleStyle,
  type MotionProject,
  type MotionScene,
  type MotionSceneContinuity,
  type MotionSceneSoundCue,
  type MotionThreeAnimationBehavior,
  type MotionThreePrimitive,
  type MotionThreeLightingPreset,
  type MotionTrackProperty,
} from './motionTypes';
import {
  computeSafeExportDimensionsClient,
  type MotionAiScenePlan,
  type MotionAiStoryboard,
  type MotionAiVisualBeat,
  type MotionPacingProfile,
} from './motionAiTypes';
import {
  createKidneyGlomerulusRealismProject,
  createPremiumHeadphoneRealismProject,
} from './motionRealismDemoStories';
import { getFlagshipShowcaseDirector } from './flagshipShowcaseDirector';
import { compileStoryboardToFlagshipEditorialProject } from './flagshipUniversalDirector';
import './story06QuizareDirector';
import './story11TrafficDirector';
import './story12PowerGridDirector';
import './story17PhishingDirector';
import './story18BarcodeDirector';
import './story21AccidentalDiscoveryDirector';
import './storyBlackBoxDirector';
import './lastSparkDirector';
import './museumWokeUpDirector';
import './seaThatVanishedDirector';
import './dinosaursLostEarthDirector';
import './planetThatFrozeDirector';

const MOTION_THREE_LIGHTING_PRESETS = new Set<MotionThreeLightingPreset>([
  'studio', 'editorial-warm', 'night-radar', 'dramatic-noir', 'cool-tech',
  'architectural-daylight', 'scientific-clinical', 'soft-product',
  'underwater-caustics', 'sunset-nature', 'industrial-hard',
]);

function resolveProductionLightingPreset(value: string | undefined): MotionThreeLightingPreset | undefined {
  return value && MOTION_THREE_LIGHTING_PRESETS.has(value as MotionThreeLightingPreset)
    ? value as MotionThreeLightingPreset
    : undefined;
}

const MOTION_PARTICLE_STYLES = new Set<MotionParticleStyle>([
  'rain', 'cash-bills', 'dust', 'data-nodes', 'parachutes', 'snow', 'dust-motes',
  'bubbles', 'sparks', 'water-caustics', 'sonar-rings', 'smoke-plume', 'film-dust',
]);

function resolveProductionParticleStyle(value: string | undefined): MotionParticleStyle | undefined {
  return value && MOTION_PARTICLE_STYLES.has(value as MotionParticleStyle)
    ? value as MotionParticleStyle
    : undefined;
}

let kfCounter = 0;
function uid(prefix: string, idx: number): string {
  return `${prefix}-${idx}-${Math.random().toString(36).slice(2, 6)}`;
}

function mkKf(timeMs: number, value: number | string | boolean, easing: MotionEasingType): MotionKeyframe {
  kfCounter += 1;
  return { id: `kf-${kfCounter}`, timeMs, value, easing };
}

/**
 * Ensures an accent color maintains >= 4.5:1 visual legibility when rendered as text
 * on light paper/white cards or dark cinematic cards.
 */
function ensureReadableAccentHex(hex: string, onLightSurface: boolean): string {
  const m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return onLightSurface ? '#0f172a' : '#f8fafc';
  const raw = m[1].length === 3 ? m[1].split('').map(c => c + c).join('') : m[1];
  let r = parseInt(raw.slice(0, 2), 16);
  let g = parseInt(raw.slice(2, 4), 16);
  let b = parseInt(raw.slice(4, 6), 16);
  const lum = (rr: number, gg: number, bb: number) => {
    const ch = [rr, gg, bb].map(v => {
      const s = v / 255;
      return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2];
  };
  const bgLum = onLightSurface ? 0.62 : 0.10;
  const ratio = (rr: number, gg: number, bb: number) => {
    const l = lum(rr, gg, bb);
    return (Math.max(l, bgLum) + 0.05) / (Math.min(l, bgLum) + 0.05);
  };
  for (let step = 0; step < 14 && ratio(r, g, b) < 4.8; step += 1) {
    if (onLightSurface) {
      r = Math.round(r * 0.76);
      g = Math.round(g * 0.76);
      b = Math.round(b * 0.76);
    } else {
      r = Math.round(r + (255 - r) * 0.28);
      g = Math.round(g + (255 - g) * 0.28);
      b = Math.round(b + (255 - b) * 0.28);
    }
  }
  return `#${[r, g, b].map(v => Math.max(0, Math.min(255, v)).toString(16).padStart(2, '0')).join('')}`;
}

function mkTrack(property: MotionTrackProperty, keyframes: MotionKeyframe[]): AnimationTrack {
  kfCounter += 1;
  return { id: `tr-${property}-${kfCounter}`, property, keyframes };
}

function makeBaseLayer(
  overrides: Partial<MotionLayer> & Pick<MotionLayer, 'id' | 'name' | 'kind' | 'x' | 'y' | 'width' | 'height' | 'endMs'>,
): MotionLayer {
  return {
    scaleX: 1,
    scaleY: 1,
    rotation: 0,
    opacity: 1,
    anchorX: 0.5,
    anchorY: 0.5,
    zIndex: 10,
    color: '#f8fafc',
    backgroundColor: 'transparent',
    borderColor: 'transparent',
    borderWidth: 0,
    borderRadius: 12,
    shadow: createDefaultShadow(false),
    blur: 0,
    mask: 'none',
    blendMode: 'source-over',
    clipOverflow: false,
    visible: true,
    locked: false,
    startMs: 0,
    tracks: [],
    parallaxDepth: 1,
    ...overrides,
  };
}

function isLightBackground(hex: string): boolean {
  const clean = hex.trim().replace(/^#/, '');
  if (clean.length !== 6) return false;
  const r = Number.parseInt(clean.slice(0, 2), 16);
  const g = Number.parseInt(clean.slice(2, 4), 16);
  const b = Number.parseInt(clean.slice(4, 6), 16);
  if (![r, g, b].every(Number.isFinite)) return false;
  return (r * 299 + g * 587 + b * 114) / 1000 > 158;
}

function splitCaptionIntoBeatChunks(caption: string, narration: string, beatCount: number): string[] {
  // A supplied caption is the on-screen copy, even when it is intentionally short.
  // Only fall back to narration when the caption is genuinely absent.
  const source = (caption.trim() || narration || caption).replace(/\s+/g, ' ').trim();
  const sentences = source
    .split(/(?<=[.!?—])\s+/)
    .map(s => s.trim())
    .filter(Boolean);

  if (sentences.length >= beatCount) {
    return Array.from({ length: beatCount }, (_, i) => {
      const start = Math.floor((i * sentences.length) / beatCount);
      const end = Math.max(start + 1, Math.floor(((i + 1) * sentences.length) / beatCount));
      return sentences.slice(start, end).join(' ').slice(0, 96);
    });
  }

  const words = source.split(' ').filter(Boolean);
  if (words.length <= 6) {
    // Never duplicate a short caption across visual beats. Allocate each available
    // word once; beats without a distinct caption remain text-free.
    return Array.from({ length: beatCount }, (_, i) => {
      const start = Math.floor((i * words.length) / beatCount);
      const end = Math.floor(((i + 1) * words.length) / beatCount);
      return words.slice(start, end).join(' ').slice(0, 92);
    });
  }
  const chunks: string[] = [];
  for (let i = 0; i < beatCount; i += 1) {
    const start = Math.floor((i * words.length) / beatCount);
    const end = Math.floor(((i + 1) * words.length) / beatCount);
    chunks.push(words.slice(start, end).join(' ').slice(0, 92));
  }
  return chunks;
}

/**
 * Ensures every scene has timed visual beats spaced every ~2.2s–3.4s so even 12s–20s scenes
 * never stall as a static slide in their middle or final sections.
 */
export function ensureSceneBeats(
  plan: MotionAiScenePlan,
  sceneIdx: number,
  pacingProfile: MotionPacingProfile = 'auto',
): MotionAiVisualBeat[] {
  const dur = Math.max(3000, plan.durationMs);
  const maxBeatSpanMs = pacingProfile === 'fast-explainer' ? 2800 : 3400;
  const purposes: MotionAiVisualBeat['purpose'][] = ['establish', 'escalate', 'reveal', 'detail', 'payoff'];
  const shotMatrix: MotionAiVisualBeat['shotType'][] = ['wide', 'medium', 'insert', 'close-up', 'overhead', 'medium'];
  const camMatrix: MotionAiVisualBeat['cameraAction'][] =
    sceneIdx % 2 === 0
      ? ['push-in', 'pan-right', 'punch-in', 'pan-left', 'settle']
      : ['pull-out', 'pan-left', 'push-in', 'reframe-up', 'settle'];
  const poseMatrix: MotionCharacterPose[] = ['inspect', 'point', 'present', 'alert', 'present'];
  const exprMatrix: MotionCharacterExpression[] = ['curious', 'surprised', 'neutral', 'concerned', 'happy'];
  const sfxMatrix: NonNullable<MotionAiVisualBeat['sfxCue']>[] = [
    'ambient-swell',
    'whoosh',
    'radar-ping',
    'paper-flip',
    'stamp-thud',
  ];

  if (plan.beats && plan.beats.length >= 1) {
    const sorted = [...plan.beats].sort((a, b) => a.startOffsetMs - b.startOffsetMs);
    const densified: MotionAiVisualBeat[] = [];
    for (let i = 0; i < sorted.length; i += 1) {
      const cur = sorted[i];
      const nextStart = i < sorted.length - 1 ? sorted[i + 1].startOffsetMs : dur;
      const span = nextStart - cur.startOffsetMs;
      // The next beat's start is the authoritative boundary. Gemini can return
      // stale/overlapping durationMs values; normalize them before compilation.
      densified.push({ ...cur, durationMs: Math.max(800, span) });
      if (span > maxBeatSpanMs + 400 && !cur.holdJustification) {
        const subdivisions = Math.min(4, Math.ceil(span / maxBeatSpanMs));
        const curCaption = (cur.captionChunk ?? '').replace(/\s+/g, ' ').trim();
        const curWords = curCaption ? curCaption.split(/\s+/).filter(Boolean) : [];
        // Only split the beat's OWN caption if it has enough words to divide cleanly
        // into distinct non-overlapping pieces; NEVER reuse plan.captionText or leave
        // the unsplit full text on beat 0 while repeating its tail on beat 1..k.
        const canSplitCaption = curWords.length >= subdivisions * 4;
        const subChunks = canSplitCaption
          ? splitCaptionIntoBeatChunks(curCaption, '', subdivisions)
          : [curCaption, ...Array.from({ length: subdivisions - 1 }, () => '')];
        densified[densified.length - 1].durationMs = Math.max(1100, Math.round(span / subdivisions));
        densified[densified.length - 1].captionChunk = subChunks[0] ?? '';
        for (let k = 1; k < subdivisions; k += 1) {
          const extraStart = Math.round(cur.startOffsetMs + (span * k) / subdivisions);
          const extraEnd = k === subdivisions - 1 ? nextStart : Math.round(cur.startOffsetMs + (span * (k + 1)) / subdivisions);
          const isTailPayoff = i === sorted.length - 1 && k === subdivisions - 1;
          densified.push({
            id: `${plan.id}-b${densified.length + 1}`,
            startOffsetMs: extraStart,
            durationMs: Math.max(1100, extraEnd - extraStart),
            purpose: isTailPayoff ? 'payoff' : purposes[(i + k) % purposes.length],
            shotType: isTailPayoff ? 'close-up' : shotMatrix[(i + k) % shotMatrix.length],
            cameraAction: isTailPayoff ? 'punch-in' : camMatrix[(i + k) % camMatrix.length],
            visualEvent: isTailPayoff
              ? `Final visual payoff and key takeaway for ${plan.title}`
              : `Escalate visual detail beat for ${plan.title}`,
            subjectFocus: cur.subjectFocus || plan.title,
            captionChunk: subChunks[k] ?? '',
            characterPose: poseMatrix[(i + k) % poseMatrix.length],
            characterExpression: exprMatrix[(i + k) % exprMatrix.length],
            sfxCue: isTailPayoff ? 'chime' : sfxMatrix[(i + k) % sfxMatrix.length],
          });
        }
      }
    }
    return densified;
  }

  const targetBeatLen =
    pacingProfile === 'fast-explainer'
      ? 2300
      : pacingProfile === 'cinematic-documentary' || pacingProfile === 'historical-reconstruction'
        ? 3100
        : 2900;

  const beatCount = Math.max(3, Math.min(8, Math.ceil(dur / targetBeatLen)));
  const chunks = splitCaptionIntoBeatChunks(plan.captionText, plan.narration, beatCount);

  const beats: MotionAiVisualBeat[] = [];
  for (let i = 0; i < beatCount; i += 1) {
    const startOffsetMs = Math.round((i / beatCount) * dur);
    const nextStart = i === beatCount - 1 ? dur : Math.round(((i + 1) / beatCount) * dur);
    const durationMs = Math.max(1000, nextStart - startOffsetMs);
    beats.push({
      id: `${plan.id}-b${i + 1}`,
      startOffsetMs,
      durationMs,
      purpose: i === beatCount - 1 ? 'payoff' : purposes[i % purposes.length],
      shotType: shotMatrix[i % shotMatrix.length],
      cameraAction: camMatrix[i % camMatrix.length],
      visualEvent:
        i === 0
          ? `Establish ${plan.title} world and opening focal frame`
          : i === beatCount - 1
            ? `Resolve ${plan.title} with key proof and visual payoff`
            : `Escalate visual detail beat ${i + 1} for ${plan.archetype}`,
      subjectFocus: plan.title,
      captionChunk: chunks[i] || undefined,
      characterPose: i === 0 ? plan.characterPose || poseMatrix[0] : poseMatrix[i % poseMatrix.length],
      characterExpression: i === 0 ? plan.characterExpression || exprMatrix[0] : exprMatrix[i % exprMatrix.length],
      sfxCue: i === 0 ? 'ambient-swell' : i === beatCount - 1 ? (plan.stampText ? 'stamp-thud' : 'chime') : sfxMatrix[i % sfxMatrix.length],
    });
  }
  return beats;
}

/**
 * Multi-keyframe beat-choreographed camera tracks (push-in, pan, punch-in, reframe, pull-out).
 */
function buildBeatCameraTracks(
  beats: MotionAiVisualBeat[],
  durationMs: number,
  isVertical: boolean,
  style: MotionStyleSpec,
  sceneIdx: number,
): AnimationTrack[] {
  const intensity = style.pacing === 'brisk' ? 1.15 : style.pacing === 'measured' ? 0.88 : 1.0;
  const maxPanX = (isVertical ? 18 : 34) * intensity;
  const maxPanY = (isVertical ? 16 : 18) * intensity;
  const zoomTrack: AnimationTrack = { id: uid(`s${sceneIdx}-cam-zoom`, 1), property: 'camZoom', keyframes: [] };
  const xTrack: AnimationTrack = { id: uid(`s${sceneIdx}-cam-x`, 2), property: 'camX', keyframes: [] };
  const yTrack: AnimationTrack = { id: uid(`s${sceneIdx}-cam-y`, 3), property: 'camY', keyframes: [] };
  const posXTrack: AnimationTrack = { id: uid(`s${sceneIdx}-cam-px`, 4), property: 'camPosX', keyframes: [] };
  const posZTrack: AnimationTrack = { id: uid(`s${sceneIdx}-cam-pz`, 5), property: 'camPosZ', keyframes: [] };
  const hasLensDirection = beats.some(beat => beat.lensMm !== undefined);
  const hasHeightDirection = beats.some(beat => beat.cameraHeight !== undefined || beat.cameraAngle !== undefined);
  const fovTrack: AnimationTrack = { id: uid(`s${sceneIdx}-cam-fov`, 6), property: 'camFov', keyframes: [] };
  const posYTrack: AnimationTrack = { id: uid(`s${sceneIdx}-cam-py`, 7), property: 'camPosY', keyframes: [] };

  let curZoom = sceneIdx % 2 === 0 ? 1.0 : 1.04;
  let curX = 0;
  let curY = 0;
  let curPosX = 0;
  let curPosZ = 8;
  let curPosY = 4.5;
  let curFov = 42;

  beats.forEach((beat, idx) => {
    const t = beat.startOffsetMs;
    const easing: 'ease-in-out' | 'ease-out' | 'spring' =
      beat.cameraAction === 'punch-in' ? 'ease-out' : 'ease-in-out';

    if (idx > 0) {
      switch (beat.cameraAction) {
        case 'push-in':
          curZoom = Math.min(1.13, curZoom + 0.045 * intensity);
          curPosZ = Math.max(6.2, curPosZ - 0.65);
          break;
        case 'punch-in':
          curZoom = Math.min(1.15, curZoom + 0.065 * intensity);
          curPosZ = Math.max(5.8, curPosZ - 0.9);
          break;
        case 'pull-out':
          curZoom = Math.max(0.98, curZoom - 0.05 * intensity);
          curPosZ = Math.min(9.0, curPosZ + 0.75);
          break;
        case 'pan-right':
          curX = Math.min(maxPanX, curX + maxPanX * 0.7);
          curPosX = Math.min(1.4, curPosX + 0.65);
          break;
        case 'pan-left':
          curX = Math.max(-maxPanX, curX - maxPanX * 0.7);
          curPosX = Math.max(-1.4, curPosX - 0.65);
          break;
        case 'reframe-up':
          curY = Math.max(-maxPanY, curY - maxPanY * 0.75);
          curZoom = Math.min(1.1, curZoom + 0.03);
          break;
        case 'reframe-down':
          curY = Math.min(maxPanY, curY + maxPanY * 0.75);
          break;
        case 'settle':
        default:
          curX *= 0.45;
          curY *= 0.45;
          curZoom = Math.max(1.01, Math.min(1.09, curZoom + 0.02));
          break;
      }
    }

    // Honor shotType framing intent (close-up/insert tighter, wide broader, split slight lateral offset)
    if (beat.shotType === 'close-up' || beat.shotType === 'insert') {
      curZoom = Math.min(1.15, Math.max(curZoom, 1.07));
      curPosZ = Math.max(5.8, Math.min(curPosZ, 7.1));
    } else if (beat.shotType === 'wide' && idx === 0) {
      curZoom = Math.min(curZoom, 1.01);
    } else if (beat.shotType === 'split') {
      curX = Math.max(-maxPanX, Math.min(maxPanX, curX + (sceneIdx % 2 === 0 ? 8 : -8)));
    }

    if (beat.cameraHeight || beat.cameraAngle) {
      const heightByDirection: Record<string, number> = {
        ground: 2.8, low: 3.2, waist: 3.8, eye: 4.5, 'eye-level': 4.5,
        elevated: 5.8, high: 6.2, aerial: 7.2, overhead: 8,
      };
      const heightKey = beat.cameraHeight || beat.cameraAngle;
      if (heightKey && heightByDirection[heightKey] !== undefined) curPosY = heightByDirection[heightKey];
    }
    if (beat.lensMm !== undefined) {
      const radians = 2 * Math.atan(36 / (2 * beat.lensMm));
      curFov = Math.max(15, Math.min(120, radians * (180 / Math.PI)));
    }

    zoomTrack.keyframes.push({ id: uid(`kf-z-${sceneIdx}`, idx), timeMs: t, value: Number(curZoom.toFixed(3)), easing });
    xTrack.keyframes.push({ id: uid(`kf-x-${sceneIdx}`, idx), timeMs: t, value: Math.round(curX), easing });
    yTrack.keyframes.push({ id: uid(`kf-y-${sceneIdx}`, idx), timeMs: t, value: Math.round(curY), easing });
    posXTrack.keyframes.push({ id: uid(`kf-px-${sceneIdx}`, idx), timeMs: t, value: Number(curPosX.toFixed(2)), easing });
    posZTrack.keyframes.push({ id: uid(`kf-pz-${sceneIdx}`, idx), timeMs: t, value: Number(curPosZ.toFixed(2)), easing });
    if (hasHeightDirection) posYTrack.keyframes.push({ id: uid(`kf-py-${sceneIdx}`, idx), timeMs: t, value: Number(curPosY.toFixed(2)), easing });
    if (hasLensDirection) fovTrack.keyframes.push({ id: uid(`kf-fov-${sceneIdx}`, idx), timeMs: t, value: Number(curFov.toFixed(2)), easing });
  });

  // Smooth closing landing keyframe
  const endIdx = beats.length;
  zoomTrack.keyframes.push({ id: uid(`kf-z-${sceneIdx}`, endIdx), timeMs: durationMs, value: Number(Math.min(1.14, curZoom + 0.025).toFixed(3)), easing: 'ease-out' });
  xTrack.keyframes.push({ id: uid(`kf-x-${sceneIdx}`, endIdx), timeMs: durationMs, value: Math.round(curX * 0.65), easing: 'ease-out' });
  yTrack.keyframes.push({ id: uid(`kf-y-${sceneIdx}`, endIdx), timeMs: durationMs, value: Math.round(curY * 0.65), easing: 'ease-out' });
  posXTrack.keyframes.push({ id: uid(`kf-px-${sceneIdx}`, endIdx), timeMs: durationMs, value: Number((curPosX * 0.7).toFixed(2)), easing: 'ease-out' });
  posZTrack.keyframes.push({ id: uid(`kf-pz-${sceneIdx}`, endIdx), timeMs: durationMs, value: Number(Math.max(5.8, curPosZ - 0.35).toFixed(2)), easing: 'ease-out' });
  if (hasHeightDirection) posYTrack.keyframes.push({ id: uid(`kf-py-${sceneIdx}`, endIdx), timeMs: durationMs, value: Number(curPosY.toFixed(2)), easing: 'ease-out' });
  if (hasLensDirection) fovTrack.keyframes.push({ id: uid(`kf-fov-${sceneIdx}`, endIdx), timeMs: durationMs, value: Number(curFov.toFixed(2)), easing: 'ease-out' });

  return [zoomTrack, xTrack, yTrack, posXTrack, posZTrack, ...(hasHeightDirection ? [posYTrack] : []), ...(hasLensDirection ? [fovTrack] : [])];
}

function inferEnvironmentPreset(
  plan: MotionAiScenePlan,
  style: MotionStyleSpec,
  contextText: string,
): MotionEnvironmentPreset {
  if (plan.environmentPreset) return plan.environmentPreset;
  const t = contextText.toLowerCase();
  if (/underwater|coral reef|hydrothermal vent|deep sea|marine life|submerged/.test(t)) return 'underwater-depth';
  if (/farm|farmland|agricultur|rural|harvest|pasture|village|crop field/.test(t)) return 'rural-landscape';
  if (/living room|home interior|kitchen|domestic|family home|sofa|household/.test(t)) return 'home-interior';
  if (/office|workplace|meeting room|boardroom|cowork|desk station/.test(t)) return 'office-interior';
  if (/classroom|school|teacher|students|lesson|lecture hall/.test(t)) return 'classroom';
  if (/hospital ward|patient room|bedside|hospital bed|inpatient/.test(t)) return 'hospital-room';
  if (/factory floor|manufactur|assembly line|production plant|industrial workshop/.test(t)) return 'factory-floor';
  if (/abstract|geometry|mathematical concept|conceptual field|pure mathematics/.test(t)) return 'abstract-field';
  if (/alpine|mountain|tunnel|peak|valley|glacier|railway|ridge/.test(t)) return 'mountain-valley';
  if (/subsea|ocean|sea|coast|port|harbor|harbour|cable|ship|maritime|island|water|flood|rain/.test(t)) return 'coastal-horizon';
  if (/cell|mrna|molecul|receptor|immune|microscop|virus|enzyme|protein|neuron|brain|synapse/.test(t)) return 'microscopic-field';
  if (/pharmac|medic|clinic|hospital|lab|diagnos|prescription|dosage|health|patient|batch/.test(t)) return 'clinical-lab';
  if (/orbit|gps|satellit|space|telemetry|rocket|atmosphere/.test(t)) return 'orbital-space';
  if (/parliament|senate|court|constitution|election|civic|judge|law|govern|politic|treaty/.test(t)) return 'chamber-hall';
  if (/electric|grid|power|turbine|solar|barcode|retail|warehouse|energy|biogas|tank|server/.test(t)) return 'industrial-grid';
  if (/storm|lightning|hijack|black box|crash|night|noir|phish|cyber|hack|alert|warning/.test(t)) return 'night-storm';
  if (/archive|dossier|19\d\d|18\d\d|history|expedition|newspaper|case file|evidence|investigat/.test(t)) return 'archival-desk';
  if (/street|traffic|city|urban|downtown|storefront|commute|highway/.test(t)) return 'city-skyline';
  if (style.id === 'minimal-object-studio') return 'studio-cyclorama';
  if (style.id === 'paper-cutout-documentary' || style.id === 'archival-aerial-doc') return 'archival-desk';
  if (style.id === 'atmospheric-documentary') return 'historical-town';
  return 'city-skyline';
}

function inferIllustrationPreset(plan: MotionAiScenePlan, contextText: string): MotionIllustrationPreset {
  const t = contextText.toLowerCase();
  const forbidden = new Set(plan.visualAcceptance?.forbiddenAssetIds ?? []);

  // QR codes and barcodes are optical/data patterns, never semiconductor dies.
  // Apply this domain guard before authored or inferred generic chip keywords so
  // narration such as "modules" or "code" cannot leak a wafer illustration in.
  if (/\bqr\b|\bqr[- ]code\b|\bbarcode\b|finder pattern|data modules/.test(t)) {
    return 'radar-beacon';
  }

  // 1. Honor explicit requiredSubjects first so declared visual subjects always win.
  for (const subject of plan.requiredSubjects ?? []) {
    if (subject.role === 'environment') continue;
    const candidate = subject.preferredAssetId || subject.semanticConcept;
    const resolved = resolveSemanticMotionAsset(candidate, { domain: '2d', excludeIds: [...forbidden] });
    if (resolved.resolvedId) {
      return resolved.resolvedId as MotionIllustrationPreset;
    }
  }

  // 2. Honor explicit authored illustrationPreset unless explicitly forbidden.
  if (plan.illustrationPreset && !forbidden.has(plan.illustrationPreset)) {
    return plan.illustrationPreset;
  }

  // 3. Resolve plan.requiredAssets via semantic resolver before falling back to keywords.
  for (const req of plan.requiredAssets ?? []) {
    const resolved = resolveSemanticMotionAsset(req, { domain: '2d', excludeIds: [...forbidden] });
    if (resolved.resolvedId) {
      return resolved.resolvedId as MotionIllustrationPreset;
    }
  }

  // 4. Concrete domain & everyday subject heuristics (vehicles, transit, people, animals, nature, science)
  if (
    /\b(car|cars|vehicle|vehicles|traffic|highway|freeway|motorway|commuter|braking|brake\s*lights?|tailgat\w*|phantom\s*jam|lane\s*merge)\b/.test(t) &&
    !/\b(plane|aircraft|flight\s*\d+|boeing|727|airport|runway)\b/.test(t) &&
    !forbidden.has('vehicle-car')
  ) {
    return 'vehicle-car';
  }
  if (/\b(train|trains|rail|railway|locomotive|subway|metro)\b/.test(t) && !forbidden.has('vehicle-train')) return 'vehicle-train';
  if (/pharmac|medic|capsule|tablet|dose|mrna|drug|prescription/.test(t)) return 'medical-capsule';
  if (/lab|microscop|cell|immune|diagnos|test|sample/.test(t)) return 'microscope';
  if (/\b(dna|genome|genetic|chromosome)\b/.test(t)) return 'science-dna';
  if (/brain|face|neural|memory|pattern|network|packet|encrypt/.test(t)) return 'neural-network';
  if (/\b(gps|satellit\w*|orbit\w*|outer\s+space|spacecraft|space\s+station)\b/.test(t) && !forbidden.has('satellite-orbit')) return 'satellite-orbit';
  if (/ship|subsea|cable|cargo|ocean|maritime|port|vessel/.test(t)) return 'vessel-silhouette';
  // QR/barcode scenes are optical scanning and document/data patterns,
  // not semiconductor dies. Keep that distinction ahead of chip heuristics.
  if (/qr|barcode|finder pattern|data modules|scan(?:ner|ning)?/.test(t)) return 'radar-beacon';
  if (/chip|silicon|wafer|semiconductor|circuit/.test(t)) return 'wafer-chip';
  if (/\b(plane|aircraft|flight|jet|wing|aerodynam|runway|boeing|727)\b/.test(t) && !forbidden.has('jet-727')) return 'jet-727';
  if (/\b(doctor|physician|clinician|surgeon)\b/.test(t)) return 'person-doctor';
  if (/\b(nurse|caregiver|paramedic)\b/.test(t)) return 'person-nurse';
  if (/\b(student|pupil|school|classroom)\b/.test(t)) return 'person-student';
  if (/\b(farmer|agricultur\w*|harvest|crop)\b/.test(t)) return 'person-farmer';
  if (/\b(tree|forest|woods|canopy)\b/.test(t)) return 'nature-tree';
  if (/\b(mountain|alpine|glacier|peak|ridge)\b/.test(t)) return 'nature-mountain';
  if (/\b(house|home|village|cottage|neighborhood)\b/.test(t)) return 'architecture-house';
  if (/\b(factory|manufactur\w*|assembly\s*line|plant)\b/.test(t)) return 'architecture-factory';
  if (/\b(server|datacenter|data\s*center|cloud\s*rack)\b/.test(t)) return 'technology-server';
  if (/tower|airport|radar|beacon|broadcast|radio|wifi/.test(t) && !forbidden.has('radio-tower')) return 'radio-tower';
  if (/parliament|capitol|congress|govern|civic|state|ministry/.test(t)) return 'parliament-dome';
  if (/fair|rule|review|audit|judge|court|law|integrity|verify/.test(t)) return 'gavel-scales';
  if (/cash|price|cost|money|bank|market|econom/.test(t)) return 'cash-stack';
  if (/storm|rain|flood|weather|cloud|wind/.test(t)) return 'storm-cloud';
  if (/archive|history|19\d\d|tunnel|dossier|evidence|case/.test(t)) return 'document-dossier';
  return 'archive-photo';
}

function infer3DVisual(
  plan: MotionAiScenePlan,
  contextText: string,
  sceneIdx: number,
): MotionThreePrimitive | 'globe-3d' | null {
  const forbidden = new Set(plan.visualAcceptance?.forbiddenAssetIds ?? []);
  // Explicit modality wins over keyword heuristics: never decorate scientific,
  // data-led, photographic, illustrative or typographic scenes with an unrelated 3D primitive.
  if (plan.visualModality && ['photography', 'video-footage', 'scientific-visualization', 'illustration', 'data-visualization', 'typography'].includes(plan.visualModality)) return null;
  if (plan.use3DVisual === 'none') return null;
  if (plan.use3DVisual) {
    return forbidden.has(plan.use3DVisual) ? null : plan.use3DVisual;
  }
  // If scene declares concrete 2D primary subjects (e.g. cars on a highway) or a road corridor,
  // do NOT let keyword heuristics hijack the scene with an unrelated 3D primitive.
  const hasExplicit2dSubject = (plan.requiredSubjects ?? []).some(subject => {
    if (subject.role !== 'primary') return false;
    const res = resolveSemanticMotionAsset(subject.preferredAssetId || subject.semanticConcept);
    return res.asset?.domain === '2d';
  });
  if (hasExplicit2dSubject || plan.environmentSpec?.roadCorridor || plan.environmentSpec?.groundPlane === 'road') {
    return null;
  }

  const t = contextText.toLowerCase();
  if (plan.archetype === 'map-corridor' && (/global|world|continent|subsea|transatlantic|ocean|corridor|trade/.test(t) || sceneIdx % 2 === 1)) {
    return 'globe-3d';
  }
  const pickIfAllowed = (candidate: MotionThreePrimitive): MotionThreePrimitive | null =>
    forbidden.has(candidate) ? null : candidate;

  if (/\b(mrna|molecul\w*|protein|immune|cell|medicine|biolog\w*|chemical|receptor)\b/.test(t)) return pickIfAllowed('medical-molecule');
  // Require outer-space / orbital context — never trigger orbital-satellite on generic words like "leaving space"
  if (/\b(satellit\w*|gps|orbit\w*|outer\s+space|spacecraft|space\s+station|constellation)\b/.test(t)) return pickIfAllowed('orbital-satellite');
  if (/\b(turbine|power|electric\w*|grid|solar|energy|engine|jet|aero\w*|biogas)\b/.test(t)) return pickIfAllowed('industrial-turbine');
  if (/\b(parliament|monument|bridge|tunnel|railway|history|19\d\d|archive|civic)\b/.test(t)) return pickIfAllowed('architectural-monument');
  if (/\b(chip|silicon|wafer|processor|qr|barcode)\b/.test(t)) return pickIfAllowed('silicon-wafer');
  if (/\b(phone|app|apps|tap|message|send|android|mobile|quiz|checkout)\b/.test(t)) return pickIfAllowed('product-phone');
  if (/\b(data|server|cloud|network|market|price|rank|leaderboard)\b/.test(t)) return pickIfAllowed('data-towers');
  return null;
}

interface ResolvedGeoSpec {
  region: MotionMapRegion;
  highlights: Array<{ code: string; label: string; fill: string; stroke: string }>;
  routes: MotionMapRoute[];
  pins: MotionMapPin[];
}

function inferMapGeoContext(plan: MotionAiScenePlan, contextText: string, style: MotionStyleSpec): ResolvedGeoSpec {
  const accent = style.palette.accent;
  const secondary = style.palette.accentSecondary;

  if (plan.mapRegion && (plan.mapRoutes?.length || plan.mapPins?.length || plan.mapHighlights?.length)) {
    return {
      region: plan.mapRegion,
      highlights: (plan.mapHighlights ?? []).map((h, i) => ({
        code: h.code,
        label: h.label,
        fill: h.fill || (i === 0 ? accent : secondary),
        stroke: '#f8fafc',
      })),
      routes: (plan.mapRoutes ?? []).map((r, i) => ({
        id: `route-plan-${i}`,
        fromLon: r.fromLon,
        fromLat: r.fromLat,
        toLon: r.toLon,
        toLat: r.toLat,
        label: r.label || 'CORRIDOR',
        color: r.color || (i === 0 ? accent : secondary),
        dashed: i > 0,
        arcHeight: 48,
      })),
      pins: (plan.mapPins ?? []).map((p, i) => ({
        id: `pin-plan-${i}`,
        lon: p.lon,
        lat: p.lat,
        label: p.label,
        sublabel: p.sublabel,
        color: i === 0 ? accent : secondary,
      })),
    };
  }

  const t = contextText.toLowerCase();
  if (/west africa|nigeria|lagos|abuja|ghana|accra|senegal|dakar|ecowas/.test(t)) {
    return {
      region: 'west-africa',
      highlights: [
        { code: 'NG', label: 'NIGERIA', fill: accent, stroke: '#f8fafc' },
        { code: 'GH', label: 'GHANA', fill: secondary, stroke: '#f8fafc' },
      ],
      routes: [
        { id: 'rt-wa-1', fromLon: 3.38, fromLat: 6.52, toLon: 7.49, toLat: 9.08, label: 'CORRIDOR LINK', color: accent, dashed: false, arcHeight: 42 },
        { id: 'rt-wa-2', fromLon: -0.19, fromLat: 5.56, toLon: 3.38, toLat: 6.52, label: 'COASTAL ROUTE', color: secondary, dashed: true, arcHeight: 36 },
      ],
      pins: [
        { id: 'pn-wa-1', lon: 3.38, lat: 6.52, label: 'LAGOS', sublabel: 'Coastal Hub', color: accent },
        { id: 'pn-wa-2', lon: 7.49, lat: 9.08, label: 'ABUJA', sublabel: 'Central Node', color: secondary },
        { id: 'pn-wa-3', lon: -0.19, lat: 5.56, label: 'ACCRA', sublabel: 'West Link', color: '#38bdf8' },
      ],
    };
  }

  if (/alpine|switzerland|zurich|geneva|europe|london|paris|berlin|italy|milan|spain|lisbon|marseille/.test(t)) {
    return {
      region: 'europe',
      highlights: [
        { code: 'CH', label: 'ALPS', fill: accent, stroke: '#f8fafc' },
        { code: 'FR', label: 'FRANCE', fill: secondary, stroke: '#e2e8f0' },
        { code: 'IT', label: 'ITALY', fill: '#334155', stroke: '#94a3b8' },
      ],
      routes: [
        { id: 'rt-eu-1', fromLon: 2.35, fromLat: 48.86, toLon: 8.54, toLat: 47.37, label: 'ALPINE LINE', color: accent, dashed: false, arcHeight: 44 },
        { id: 'rt-eu-2', fromLon: 8.54, fromLat: 47.37, toLon: 9.19, toLat: 45.46, label: 'TUNNEL PASS', color: secondary, dashed: true, arcHeight: 34 },
      ],
      pins: [
        { id: 'pn-eu-1', lon: 2.35, lat: 48.86, label: 'PARIS', sublabel: 'Origin', color: secondary },
        { id: 'pn-eu-2', lon: 8.54, lat: 47.37, label: 'ALPINE PASS', sublabel: 'Summit Tunnel', color: accent },
        { id: 'pn-eu-3', lon: 9.19, lat: 45.46, label: 'MILAN', sublabel: 'South Portal', color: '#38bdf8' },
      ],
    };
  }

  if (/africa|subsea|fiber|cable|kenya|egypt|south africa|cape town|mediterranean|continent/.test(t)) {
    return {
      region: 'africa',
      highlights: [
        { code: 'NG', label: 'WEST HUB', fill: accent, stroke: '#f8fafc' },
        { code: 'EG', label: 'SUEZ LINK', fill: secondary, stroke: '#f8fafc' },
        { code: 'ZA', label: 'CAPE LANDING', fill: '#0ea5e9', stroke: '#e2e8f0' },
      ],
      routes: [
        { id: 'rt-af-1', fromLon: -9.14, fromLat: 38.72, toLon: 3.38, toLat: 6.52, label: 'ATLANTIC TRUNK', color: accent, dashed: false, arcHeight: 56 },
        { id: 'rt-af-2', fromLon: 3.38, fromLat: 6.52, toLon: 18.42, toLat: -33.92, label: 'SUBSEA SPINE', color: secondary, dashed: false, arcHeight: 48 },
        { id: 'rt-af-3', fromLon: 31.23, fromLat: 30.04, toLon: 39.66, toLat: -4.04, label: 'RED SEA LINK', color: '#38bdf8', dashed: true, arcHeight: 42 },
      ],
      pins: [
        { id: 'pn-af-1', lon: 3.38, lat: 6.52, label: 'LAGOS', sublabel: 'Landing Station', color: accent },
        { id: 'pn-af-2', lon: 31.23, lat: 30.04, label: 'CAIRO', sublabel: 'Northern Gateway', color: secondary },
        { id: 'pn-af-3', lon: 18.42, lat: -33.92, label: 'CAPE TOWN', sublabel: 'South Terminal', color: '#38bdf8' },
      ],
    };
  }

  if (/taiwan|pacific|japan|asia|china|silicon|semiconductor|supply chain/.test(t)) {
    return {
      region: 'pacific-corridor',
      highlights: [
        { code: 'TW', label: 'TAIWAN', fill: accent, stroke: '#f8fafc' },
        { code: 'JP', label: 'JAPAN', fill: secondary, stroke: '#e2e8f0' },
      ],
      routes: [
        { id: 'rt-pc-1', fromLon: 121.5, fromLat: 25.03, toLon: 139.69, toLat: 35.68, label: 'EAST ASIA LINK', color: accent, dashed: false, arcHeight: 46 },
        { id: 'rt-pc-2', fromLon: 121.5, fromLat: 25.03, toLon: 103.82, toLat: 1.35, label: 'STRAIT ROUTE', color: secondary, dashed: true, arcHeight: 40 },
      ],
      pins: [
        { id: 'pn-pc-1', lon: 121.5, lat: 25.03, label: 'HSINCHU', sublabel: 'Fab Cluster', color: accent },
        { id: 'pn-pc-2', lon: 139.69, lat: 35.68, label: 'TOKYO', sublabel: 'Precision Tools', color: secondary },
      ],
    };
  }

  if (/seattle|portland|america|united states|new york|brazil/.test(t)) {
    return {
      region: 'americas',
      highlights: [
        { code: 'US', label: 'UNITED STATES', fill: accent, stroke: '#f8fafc' },
      ],
      routes: [
        { id: 'rt-am-1', fromLon: -122.33, fromLat: 47.61, toLon: -74.01, toLat: 40.71, label: 'TRANS-CONTINENTAL', color: accent, dashed: false, arcHeight: 54 },
      ],
      pins: [
        { id: 'pn-am-1', lon: -122.33, lat: 47.61, label: 'WEST NODE', sublabel: 'Origin', color: accent },
        { id: 'pn-am-2', lon: -74.01, lat: 40.71, label: 'EAST HUB', sublabel: 'Relay', color: secondary },
      ],
    };
  }

  // Global connected corridor (authentic multi-continent relay — never static Paris->NY placeholder)
  return {
    region: plan.mapRegion || 'world',
    highlights: [
      { code: 'UK', label: 'EUROPE', fill: secondary, stroke: '#f8fafc' },
      { code: 'NG', label: 'AFRICA', fill: accent, stroke: '#f8fafc' },
      { code: 'US', label: 'AMERICAS', fill: '#0ea5e9', stroke: '#e2e8f0' },
    ],
    routes: [
      { id: 'rt-wd-1', fromLon: -0.12, fromLat: 51.5, toLon: 3.38, toLat: 6.52, label: 'PRIMARY LINK', color: accent, dashed: false, arcHeight: 50 },
      { id: 'rt-wd-2', fromLon: -0.12, fromLat: 51.5, toLon: -74.01, toLat: 40.71, label: 'ATLANTIC HOP', color: secondary, dashed: false, arcHeight: 58 },
      { id: 'rt-wd-3', fromLon: 3.38, fromLat: 6.52, toLon: 72.88, toLat: 19.07, label: 'EAST RELAY', color: '#38bdf8', dashed: true, arcHeight: 52 },
    ],
    pins: [
      { id: 'pn-wd-1', lon: -74.01, lat: 40.71, label: 'ORIGIN', sublabel: 'Sender Node', color: secondary },
      { id: 'pn-wd-2', lon: -0.12, lat: 51.5, label: 'EXCHANGE', sublabel: 'Core Router', color: '#38bdf8' },
      { id: 'pn-wd-3', lon: 3.38, lat: 6.52, label: 'DESTINATION', sublabel: 'Recipient Hub', color: accent },
    ],
  };
}

function buildBeatTimelineEvents(
  plan: MotionAiScenePlan,
  beats: MotionAiVisualBeat[],
): Array<{ date: string; label: string; highlight?: boolean }> {
  if (plan.timelineEvents && plan.timelineEvents.length >= 2) {
    return plan.timelineEvents;
  }
  if (plan.checklistItems && plan.checklistItems.length >= 2) {
    return plan.checklistItems.slice(0, 4).map((item, i) => ({
      date: `STEP 0${i + 1}`,
      label: item.text.slice(0, 26),
      highlight: item.status === 'done' || i === plan.checklistItems!.length - 1,
    }));
  }
  if (plan.comparisonCards && plan.comparisonCards.length >= 2) {
    return plan.comparisonCards.slice(0, 4).map((c, i) => ({
      date: c.badge?.slice(0, 12) || `STAGE ${i + 1}`,
      label: c.title.slice(0, 26),
      highlight: i === plan.comparisonCards!.length - 1,
    }));
  }
  return beats.slice(0, 4).map((b, i) => ({
    date: `0${i + 1} · ${b.purpose.toUpperCase()}`,
    label: (b.onScreenText || b.subjectFocus || plan.title).slice(0, 26),
    highlight: i === beats.length - 1,
  }));
}

function wordSafeClip(input: string, maxLen: number): string {
  const clean = input.trim().replace(/\s+/g, ' ');
  if (clean.length <= maxLen) return clean;
  const slice = clean.slice(0, maxLen);
  const spaceIdx = slice.lastIndexOf(' ');
  return (spaceIdx > maxLen * 0.5 ? slice.slice(0, spaceIdx) : slice).trim();
}

type TitlePlacementMode = 'editorial-top' | 'lower-third-accent' | 'integrated-left' | 'kinetic-center' | 'minimal-whisper';

function resolveTitlePlacement(
  requestedPlacement: MotionAiScenePlan['titlePlacement'] | undefined,
  plan: MotionAiScenePlan,
  sceneIdx: number,
  totalScenes: number,
  isVertical: boolean,
): TitlePlacementMode {
  // Prevent archetype-specific collisions regardless of requested titlePlacement
  if (
    plan.archetype === 'data-telemetry' ||
    plan.archetype === 'cutaway-cross-section' ||
    plan.archetype === 'comparison-split' ||
    plan.archetype === 'process-flow' ||
    plan.archetype === 'character-explainer'
  ) {
    return 'editorial-top';
  }
  if (requestedPlacement) {
    if (isVertical && requestedPlacement === 'lower-third-accent') return 'editorial-top';
    if (requestedPlacement === 'integrated-left' && isVertical) return 'editorial-top';
    return requestedPlacement;
  }
  if (sceneIdx === 0) return 'kinetic-center';
  if (sceneIdx === totalScenes - 1) return 'editorial-top';
  if (plan.archetype === 'map-corridor') {
    return 'editorial-top';
  }
  const cycle: TitlePlacementMode[] = isVertical
    ? ['editorial-top', 'editorial-top', 'kinetic-center', 'editorial-top']
    : ['integrated-left', 'editorial-top', 'editorial-top', 'editorial-top'];
  return cycle[sceneIdx % cycle.length];
}

/**
 * Adds a beat-evolving character sequence (2–3 pose/expression beats with gentle staging shifts)
 * so characters act through the scene rather than sitting frozen like stickers.
 */
function pushBeatEvolvingCharacter(
  layers: MotionLayer[],
  options: {
    sceneIdx: number;
    beats: MotionAiVisualBeat[];
    dur: number;
    x: number;
    y: number;
    width: number;
    height: number;
    zIndex: number;
    bibleChar: MotionAiStoryboard['productionBible']['characters'][number];
    style: MotionStyleSpec;
    basePose?: MotionCharacterPose;
    baseExpr?: MotionCharacterExpression;
    flipX?: boolean;
    idSeed: number;
  },
): void {
  const { sceneIdx, beats, dur, x, y, width, height, zIndex, bibleChar, style, flipX, idSeed } = options;
  // Align character acting segments to narrative beats and ensure long scenes never hold > 3.8s on one pose
  const usableBeats: Array<Partial<MotionAiVisualBeat> & { startOffsetMs: number; durationMs: number }> =
    beats.length >= 2 ? beats : [{ startOffsetMs: 0, durationMs: dur, purpose: 'establish', visualEvent: '' }];
  const desiredSegments = Math.min(6, Math.max(2, Math.ceil(dur / 3600)));
  const defaultPoses: MotionCharacterPose[] = ['inspect', 'point', 'present', 'alert', 'walk', 'carry', 'celebrate', 'interact'];
  const defaultExprs: MotionCharacterExpression[] = ['curious', 'surprised', 'happy', 'concerned', 'neutral', 'curious'];

  let segStarts: number[] = [];
  if (usableBeats.length >= desiredSegments) {
    for (let s = 0; s < desiredSegments; s += 1) {
      const bIndex = Math.min(usableBeats.length - 1, Math.round((s * usableBeats.length) / desiredSegments));
      const rawStart = s === 0 ? 0 : usableBeats[bIndex].startOffsetMs;
      segStarts.push(Math.max(s === 0 ? 0 : (segStarts[s - 1] ?? 0) + 1200, Math.min(dur - 1000, rawStart)));
    }
    const hasWideGap = segStarts.some((t, i) => ((segStarts[i + 1] ?? dur) - t) > 3800);
    if (hasWideGap) {
      segStarts = Array.from({ length: desiredSegments }, (_, s) => Math.round((s / desiredSegments) * dur));
    }
  } else {
    for (let s = 0; s < desiredSegments; s += 1) {
      segStarts.push(Math.round((s / desiredSegments) * dur));
    }
  }

  for (let s = 0; s < segStarts.length; s += 1) {
    const segStart = segStarts[s];
    const segEnd = s === segStarts.length - 1 ? dur : Math.min(dur, segStarts[s + 1] + 140);
    const beatRef = usableBeats[Math.min(usableBeats.length - 1, s)];
    const pose: MotionCharacterPose =
      (s === 0 ? options.basePose : undefined) || beatRef?.characterPose || defaultPoses[s % defaultPoses.length];
    const expr: MotionCharacterExpression =
      (s === 0 ? options.baseExpr : undefined) || beatRef?.characterExpression || defaultExprs[s % defaultExprs.length];
    const dx = s % 2 === 0 ? 0 : flipX ? -10 : 10;
    const scaleBoost = s % 2 === 1 ? 1.03 : 1.0;

    layers.push(
      makeBaseLayer({
        id: uid(`s${sceneIdx}-char-b${s}`, idSeed + s),
        name: `${bibleChar.name} · Beat ${s + 1} (${pose})`,
        kind: 'character',
        x: x + dx,
        y,
        width,
        height,
        scaleX: scaleBoost,
        scaleY: scaleBoost,
        zIndex: zIndex + s,
        startMs: segStart,
        endMs: Math.min(dur, segEnd),
        parallaxDepth: 1.08,
        shadow: createDefaultShadow(true),
        secondaryMotion: { type: 'breathe', amplitude: 1.8, speed: 1.1 },
        tracks: [
          mkTrack(
            'opacity',
            s === 0
              ? [
                  mkKf(0, 0, 'ease-out'),
                  mkKf(320, 1, 'ease-out'),
                  mkKf(Math.max(400, segEnd - 180), 1, 'linear'),
                  mkKf(Math.min(dur, segEnd), segStarts.length > 1 ? 0 : 1, 'ease-in'),
                ]
              : [
                  mkKf(segStart, 0, 'ease-out'),
                  mkKf(Math.min(dur, segStart + 160), 1, 'ease-out'),
                  mkKf(Math.max(segStart + 220, segEnd - 160), 1, 'linear'),
                  mkKf(Math.min(dur, segEnd), s === segStarts.length - 1 ? 1 : 0, 'ease-in'),
                ],
          ),
          mkTrack('y', [
            mkKf(segStart, y + (s === 0 ? 22 : 8), 'ease-out'),
            mkKf(Math.min(dur, segStart + 360), y, 'ease-out'),
          ]),
        ],
        characterConfig: {
          characterId: bibleChar.id,
          name: bibleChar.name,
          style: style.characterStyle === 'presenter-avatar' ? 'presenter-avatar' : bibleChar.style,
          pose,
          expression: expr,
          primaryColor: bibleChar.primaryColor,
          secondaryColor: bibleChar.secondaryColor,
          accentColor: bibleChar.accentColor || style.palette.accent,
          prop: bibleChar.prop || 'none',
          hairStyle: bibleChar.hairStyle,
          bodyType: bibleChar.bodyType,
          wardrobe: bibleChar.wardrobe,
          identitySeed: bibleChar.identitySeed,
          cutoutBorder: style.cutoutBorders,
          facing: flipX ? 'left' : 'right',
          badgeLabel: s === 0 ? bibleChar.name.slice(0, 16) : undefined,
        },
      }),
    );
  }
}

function normalizeSubtitleCompare(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Strips exact duplicates, substring repetitions, and overlapping suffix/prefix phrases
 * so a subtitle NEVER repeats once, twice, or multiple times within the same scene.
 */
function dedupeSubtitleChunks(rawList: string[]): string[] {
  const result: string[] = [];
  const seenNorms: string[] = [];

  for (const raw of rawList) {
    let candidate = raw.replace(/\s+/g, ' ').trim();
    if (!candidate) continue;

    // If the candidate starts with words that overlap the tail of the previous chunk, trim the overlap
    if (result.length > 0) {
      const prevWords = result[result.length - 1].split(/\s+/);
      const curWords = candidate.split(/\s+/);
      const maxOverlap = Math.min(prevWords.length, curWords.length);
      let overlapLen = 0;
      for (let len = maxOverlap; len >= 2; len -= 1) {
        const prevTail = normalizeSubtitleCompare(prevWords.slice(-len).join(' '));
        const curHead = normalizeSubtitleCompare(curWords.slice(0, len).join(' '));
        if (prevTail && prevTail === curHead) {
          overlapLen = len;
          break;
        }
      }
      if (overlapLen > 0) {
        candidate = curWords.slice(overlapLen).join(' ').trim();
      }
    }

    const norm = normalizeSubtitleCompare(candidate);
    if (!norm) continue;

    // Skip duplicates and containment in either direction. When a later chunk
    // contains an earlier one, keep the more complete wording rather than emitting
    // both versions of the same subtitle content.
    const containedIndex = seenNorms.findIndex(
      prev => prev === norm || (norm.length >= 6 && prev.includes(norm)) || (prev.length >= 6 && norm.includes(prev)),
    );
    if (containedIndex >= 0) {
      if (norm.length > seenNorms[containedIndex].length) {
        result[containedIndex] = candidate;
        seenNorms[containedIndex] = norm;
      }
      continue;
    }

    // Skip if >= 70% of candidate words are an exact subsequence of the immediately preceding chunk
    if (seenNorms.length > 0) {
      const prevWordsSet = new Set(seenNorms[seenNorms.length - 1].split(' '));
      const candWords = norm.split(' ');
      if (candWords.length >= 3) {
        const shared = candWords.filter(w => prevWordsSet.has(w)).length;
        if (shared / candWords.length >= 0.72) continue;
      }
    }

    result.push(candidate);
    seenNorms.push(norm);
  }

  return result;
}

/**
 * Adds beat-timed documentary subtitles: crisp short chunks synced to beats (never a 4-line wall of text
 * and guaranteed never to repeat across frames within a scene).
 */
function pushBeatSubtitles(
  layers: MotionLayer[],
  options: {
    sceneIdx: number;
    beats: MotionAiVisualBeat[];
    plan: MotionAiScenePlan;
    style: MotionStyleSpec;
    lightBg: boolean;
    W: number;
    H: number;
    isVertical: boolean;
  },
): void {
  const { sceneIdx, beats, plan, style, lightBg, W, H, isVertical } = options;
  const dur = plan.durationMs;
  const refScale = Math.min(W, H) / 1080;
  const subW = Math.round(W * (isVertical ? 0.90 : 0.76));
  const subFont = Math.max(Math.round(38 * refScale), isVertical ? Math.round(W * 0.040) : Math.round(H * 0.039));
  // Keep the caption's full animated bounds above the reserved 9% lower band.
  // The per-chunk clamp below accounts for two/three-line captions and the entrance offset.
  const subY = Math.round(H * (isVertical ? 0.855 : 0.845));
  const captionBg =
    style.captionMode === 'selection-box'
      ? 'rgba(10, 15, 28, 0.88)'
      : lightBg
        ? 'rgba(255, 255, 255, 0.95)'
        : 'rgba(2, 6, 23, 0.86)';

  // Use explicit beat captions when supplied; NEVER fall back per-beat to fallbackChunks
  // on empty beats (which caused captions to repeat 2–4x inside a single scene).
  const hasExplicitBeatCaptions = beats.some(b => (b.captionChunk ?? '').trim().length > 0);
  const sourceLines: string[] = hasExplicitBeatCaptions
    ? beats.map(b => (b.captionChunk ?? '').replace(/\s+/g, ' ').trim()).filter(Boolean)
    : splitCaptionIntoBeatChunks(plan.captionText, plan.narration, Math.max(2, Math.min(4, beats.length)));

  // Split overly long cues (> 10 words) cleanly into balanced non-overlapping halves before deduping
  const expandedChunks: string[] = [];
  for (const text of sourceLines) {
    const words = text.split(/\s+/).filter(Boolean);
    if (words.length > 10) {
      const partCount = words.length > 19 ? 3 : 2;
      for (let p = 0; p < partCount; p += 1) {
        const startW = Math.floor((p * words.length) / partCount);
        const endW = Math.floor(((p + 1) * words.length) / partCount);
        const slice = words.slice(startW, endW).join(' ').trim();
        if (slice) expandedChunks.push(slice);
      }
    } else {
      expandedChunks.push(text);
    }
  }

  const deduped = dedupeSubtitleChunks(expandedChunks);
  const chunks = deduped.length > 0 ? deduped : [plan.captionText.trim()].filter(Boolean);
  const wordWeights = chunks.map(c => Math.max(3, c.split(/\s+/).filter(Boolean).length));
  const totalWeight = Math.max(1, wordWeights.reduce((sum, w) => sum + w, 0));
  const resolvedRevealMode = style.captionMode === 'cutout-ransom' ? 'karaoke' : style.captionMode;

  let cursorMs = 0;
  chunks.forEach((chunkText, bIdx) => {
    const isLast = bIdx === chunks.length - 1;
    const shareMs = Math.round((dur * wordWeights[bIdx]) / totalWeight);
    const startMs = cursorMs;
    const endMs = isLast ? dur : Math.min(dur - 400, Math.max(startMs + 650, startMs + shareMs));
    cursorMs = endMs;
    if (endMs - startMs < 400) return;
    const charsPerLine = Math.max(14, Math.floor((subW - 36) / (subFont * 0.56)));
    const estLines = Math.max(1, Math.min(3, Math.ceil(chunkText.length / charsPerLine)));
    const subH = Math.max(isVertical ? 94 : 74, Math.round(estLines * subFont * 1.26 + 26));
    const subSpan = endMs - startMs;
    const safeSubY = Math.min(subY, H - Math.ceil(H * 0.09) - Math.ceil(subH / 2) - 12);

    const subTracks = [
      mkTrack('opacity', [
        mkKf(startMs, 0, 'ease-out'),
        mkKf(Math.min(endMs, startMs + 160), 1, 'ease-out'),
        mkKf(Math.max(startMs + 200, endMs - 120), 1, 'linear'),
        mkKf(endMs, isLast ? 1 : 0, 'ease-in'),
      ]),
      mkTrack('y', [
        mkKf(startMs, safeSubY + 8, 'ease-out'),
        mkKf(Math.min(endMs, startMs + 200), safeSubY, 'ease-out'),
      ]),
    ];

    if (resolvedRevealMode === 'word' || resolvedRevealMode === 'typewriter') {
      subTracks.push(
        mkTrack('revealProgress', [
          mkKf(startMs, 0.2, 'linear'),
          mkKf(Math.min(endMs - 80, startMs + Math.round(subSpan * 0.55)), 1, 'ease-out'),
          mkKf(endMs, 1, 'linear'),
        ]),
      );
    }

    layers.push(
      makeBaseLayer({
        id: uid(`s${sceneIdx}-sub-b${bIdx}`, 80 + bIdx),
        name: `Subtitle · Beat ${bIdx + 1}`,
        kind: 'text',
        x: W / 2,
        y: safeSubY,
        width: subW,
        height: subH,
        zIndex: 44,
        startMs,
        endMs,
        color: lightBg && style.captionMode !== 'selection-box' ? '#0f172a' : '#f8fafc',
        backgroundColor: captionBg,
        borderColor: style.captionMode === 'neon-beat' ? style.palette.accent : 'rgba(148,163,184,0.22)',
        borderWidth: style.captionMode === 'neon-beat' ? 1.5 : 1,
        borderRadius: 14,
        parallaxDepth: 0,
        tracks: subTracks,
        textConfig: {
          content: chunkText,
          fontFamily: style.typography.bodyFont,
          fontSize: subFont,
          fontWeight: 800,
          align: 'center',
          letterSpacing: 0,
          lineHeight: 1.24,
          strokeColor: style.typography.strokeCaptions && !lightBg ? '#020617' : undefined,
          strokeWidth: style.typography.strokeCaptions && !lightBg ? 3 : 0,
          activeWordColor: style.activeWordColor,
          activeBoxColor: style.activeBoxColor,
          revealMode: resolvedRevealMode,
        },
      }),
    );
  });
}

function inferDepthParticleStyle(
  envPreset: MotionEnvironmentPreset,
  contextText: string,
): MotionParticleStyle {
  const lower = contextText.toLowerCase();
  if (/\b(scuba|diver|underwater|subsea|ocean|coral)\b/.test(lower)) return 'bubbles';
  if (envPreset === 'night-storm' || /\b(rain|storm|drain|gutter|flood|monsoon)\b/.test(lower)) return 'rain';
  if (envPreset === 'coastal-horizon' || /\b(harbor|river|coastal|ship|maritime)\b/.test(lower)) return 'water-caustics';
  if (envPreset === 'orbital-space' || envPreset === 'industrial-grid' || /\b(network|packet|fiber|grid|electric|power|signal|gps|satellite|cyber|phish|barcode|qr)\b/.test(lower)) {
    return 'data-nodes';
  }
  if (envPreset === 'historical-town' || envPreset === 'chamber-hall' || /\b(archive|history|case|evidence|documentary)\b/.test(lower)) {
    return 'film-dust';
  }
  if (/\b(solar|energy|fire|jet|engine|turbine|heat|spark)\b/.test(lower)) return 'sparks';
  return 'dust-motes';
}

function pickSecondaryDepthProp(
  primaryPreset: MotionIllustrationPreset,
  contextText: string,
  forbiddenIds: readonly string[] = [],
): MotionIllustrationPreset {
  const lower = contextText.toLowerCase();
  const forbidden = new Set(forbiddenIds);
  const candidates: MotionIllustrationPreset[] = [];
  if (/\b(traffic|highway|freeway|motorway|car|cars|vehicle|vehicles|commuter|braking|tailgat\w*|phantom\s*jam)\b/.test(lower)) {
    candidates.push('vehicle-car', 'nature-tree', 'architecture-house');
  } else if (/\b(pharmacy|medicine|batch|clinical|pharmacist|wellivox|careflux|health)\b/.test(lower)) {
    candidates.push('medical-capsule', 'microscope', 'document-dossier');
  } else if (/\b(quiz|question|fairplay|reviewer|challenge|score|leaderboard)\b/.test(lower)) {
    candidates.push('radar-beacon', 'document-dossier', 'wafer-chip');
  } else if (/\b(message|send|encrypt|network|packet|phone|gps|satellite|qr|barcode|phish)\b/.test(lower)) {
    candidates.push('radar-beacon', 'wafer-chip', 'radio-tower');
  } else if (/\b(power|electric|solar|grid|battery|energy|biogas|food)\b/.test(lower)) {
    candidates.push('radio-tower', 'wafer-chip', 'microscope');
  } else if (/\b(plane|aircraft|flight|jet|boeing|727|runway)\b/.test(lower)) {
    candidates.push('radar-beacon', 'jet-727', 'document-dossier');
  } else if (/\b(rain|storm|city|urban)\b/.test(lower)) {
    candidates.push('storm-cloud', 'architecture-house', 'nature-tree');
  } else {
    candidates.push('wafer-chip', 'radar-beacon', 'microscope', 'document-dossier');
  }
  const allowed = candidates.filter(c => !forbidden.has(c));
  return allowed.find(c => c !== primaryPreset) ?? allowed[0] ?? 'archive-photo';
}

/**
 * Multi-Plane Visual Depth Enrichment:
 * Adds parallax atmospheric depth, animated vector flow arcs, and a collision-free midground
 * visual detail prop entering on Beat 1/2 so every scene feels rich and layered without adding text walls.
 */
function pushVisualDepthLayers(
  layers: MotionLayer[],
  options: {
    sceneIdx: number;
    beats: MotionAiVisualBeat[];
    plan: MotionAiScenePlan;
    style: MotionStyleSpec;
    envPreset: MotionEnvironmentPreset;
    primaryIllPreset: MotionIllustrationPreset;
    contextText: string;
    lightBg: boolean;
    W: number;
    H: number;
    isVertical: boolean;
  },
): void {
  const { sceneIdx, beats, plan, style, envPreset, primaryIllPreset, contextText, lightBg, W, H, isVertical } = options;
  const dur = plan.durationMs;
  const b1 = beats[1]?.startOffsetMs ?? Math.round(dur * 0.3);
  const b2 = beats[2]?.startOffsetMs ?? Math.round(dur * 0.58);

  // 1. Ensure every scene has a subtle domain-matched parallax particle depth plane
  const hasParticles = layers.some(l => l.kind === 'particles');
  if (!hasParticles) {
    const particleStyle = inferDepthParticleStyle(envPreset, contextText);
    layers.push(
      makeBaseLayer({
        id: uid(`s${sceneIdx}-depth-particles`, 191),
        name: `Depth Atmosphere · ${particleStyle}`,
        kind: 'particles',
        x: W / 2,
        y: H / 2,
        width: W,
        height: H,
        zIndex: 3,
        opacity: lightBg ? 0.24 : 0.44,
        endMs: dur,
        parallaxDepth: 0.52,
        particlesConfig: {
          style: particleStyle,
          count: particleStyle === 'sonar-rings' ? 4 : 18,
          speed: style.pacing === 'brisk' ? 1.05 : 0.68,
          seed: 211 + sceneIdx * 43,
          color: lightBg ? style.palette.accent : style.palette.accentSecondary || style.palette.accent,
          secondaryColor: style.palette.accent,
        },
      }),
    );
  }

  // 2. Subtle animated architectural / signal vector curve on background-midground plane (zero words!)
  const hasPath = layers.some(l => l.kind === 'path');
  if (!hasPath && plan.archetype !== 'map-corridor') {
    const pathW = Math.round(W * (isVertical ? 0.78 : 0.56));
    const pathH = Math.round(H * (isVertical ? 0.12 : 0.16));
    const pathY = isVertical ? Math.round(H * 0.52) : Math.round(H * 0.52);
    layers.push(
      makeBaseLayer({
        id: uid(`s${sceneIdx}-depth-arc`, 192),
        name: 'Visual Flow Accent',
        kind: 'path',
        x: W / 2,
        y: pathY,
        width: pathW,
        height: pathH,
        zIndex: 6,
        opacity: lightBg ? 0.28 : 0.36,
        startMs: Math.max(200, Math.round(b1 * 0.5)),
        endMs: dur,
        parallaxDepth: 0.68,
        tracks: [
          mkTrack('pathProgress', [
            mkKf(Math.max(200, Math.round(b1 * 0.5)), 0, 'ease-out'),
            mkKf(Math.min(dur - 400, Math.max(b2, b1 + 1400)), 1, 'ease-in-out'),
          ]),
        ],
        pathConfig: {
          points: [
            { x: 0, y: Math.round(pathH * 0.78) },
            { x: Math.round(pathW * 0.32), y: Math.round(pathH * 0.18) },
            { x: Math.round(pathW * 0.68), y: Math.round(pathH * 0.84) },
            { x: pathW, y: Math.round(pathH * 0.22) },
          ],
          strokeColor: style.palette.accent,
          strokeWidth: 3,
          dashed: true,
          arrowHead: true,
          glow: !lightBg,
        },
      }),
    );
  }

  // 3. Collision-free midground visual prop entering on Beat 1/2 to add concrete multi-plane object detail
  const visualObjectCount = layers.filter(
    l => l.kind === 'illustration' || l.kind === 'object-3d' || l.kind === 'evidence-card' || l.kind === 'svg',
  ).length;
  if (visualObjectCount < 2 && dur >= 5500) {
    const propPreset = pickSecondaryDepthProp(primaryIllPreset, contextText, plan.visualAcceptance?.forbiddenAssetIds);
    const propSize = isVertical ? Math.round(W * 0.19) : Math.round(H * 0.18);
    const propCandidates: Array<{ x: number; y: number }> = isVertical
      ? [
          { x: Math.round(W * 0.82), y: Math.round(H * 0.66) },
          { x: Math.round(W * 0.18), y: Math.round(H * 0.66) },
          { x: Math.round(W * 0.82), y: Math.round(H * 0.25) },
          { x: Math.round(W * 0.18), y: Math.round(H * 0.25) },
          { x: Math.round(W * 0.82), y: Math.round(H * 0.52) },
          { x: Math.round(W * 0.18), y: Math.round(H * 0.52) },
        ]
      : [
          { x: Math.round(W * 0.88), y: Math.round(H * 0.24) },
          { x: Math.round(W * 0.12), y: Math.round(H * 0.72) },
          { x: Math.round(W * 0.88), y: Math.round(H * 0.72) },
          { x: Math.round(W * 0.12), y: Math.round(H * 0.24) },
        ];
    const propSlot = pickCollisionFreeSlot(layers, propCandidates, propSize, propSize, b1, dur, 0, {
      viewportWidth: W,
      viewportHeight: H,
      safeMargin: 22,
    });
    if (propSlot) {
      layers.push(
        applyMotionPresetToLayer(
          makeBaseLayer({
            id: uid(`s${sceneIdx}-depth-prop`, 193),
            name: `Visual Prop · ${propPreset}`,
            kind: 'illustration',
            x: propSlot.x,
            y: propSlot.y,
            width: propSize,
            height: propSize,
            zIndex: 17,
            startMs: b1,
            endMs: dur,
            opacity: 0.96,
            parallaxDepth: 1.18,
            shadow: createDefaultShadow(true),
            secondaryMotion: { type: 'float', amplitude: 5, speed: 0.72 },
            illustrationConfig: {
              preset: propPreset,
              accentColor: style.palette.accent,
              secondaryColor: style.palette.accentSecondary,
              cutoutBorder: style.cutoutBorders,
            },
          }),
          'pop',
        ),
      );
    }
  }
}

function computeRotatedBoundsBox(
  x: number,
  y: number,
  width: number,
  height: number,
  scaleX = 1,
  scaleY = 1,
  rotationDeg = 0,
  anchorX = 0.5,
  anchorY = 0.5,
): { x: number; y: number; w: number; h: number } {
  const w = Math.max(1, width * Math.abs(scaleX));
  const h = Math.max(1, height * Math.abs(scaleY));
  const rad = (rotationDeg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const localCenterX = (0.5 - anchorX) * width * scaleX;
  const localCenterY = (0.5 - anchorY) * height * scaleY;
  return {
    x: x + localCenterX * cos - localCenterY * sin,
    y: y + localCenterX * sin + localCenterY * cos,
    w: w * Math.abs(cos) + h * Math.abs(sin),
    h: w * Math.abs(sin) + h * Math.abs(cos),
  };
}

function boxOverlapRatio(
  a: { x: number; y: number; w: number; h: number },
  b: { x: number; y: number; w: number; h: number },
): number {
  const ix = Math.max(0, Math.min(a.x + a.w / 2, b.x + b.w / 2) - Math.max(a.x - a.w / 2, b.x - b.w / 2));
  const iy = Math.max(0, Math.min(a.y + a.h / 2, b.y + b.h / 2) - Math.max(a.y - a.h / 2, b.y - b.h / 2));
  if (ix <= 0 || iy <= 0) return 0;
  return (ix * iy) / Math.min(Math.max(1, a.w * a.h), Math.max(1, b.w * b.h));
}

export interface CollisionSlotOptions {
  rotation?: number;
  scaleX?: number;
  scaleY?: number;
  anchorX?: number;
  anchorY?: number;
  viewportWidth?: number;
  viewportHeight?: number;
  safeMargin?: number;
}

/**
 * Picks the candidate slot with minimal rotated, scaled, anchor-aware, and time-aware
 * bounding-box overlap against active focal layers in [startMs, endMs].
 */
export function pickCollisionFreeSlot(
  layers: MotionLayer[],
  candidates: Array<{ x: number; y: number }>,
  width: number,
  height: number,
  startMs: number,
  endMs: number,
  maxAllowedScore = Number.POSITIVE_INFINITY,
  options: CollisionSlotOptions = {},
): { x: number; y: number } | null {
  if (!candidates.length) return null;
  const SKIP_KINDS = new Set<MotionLayer['kind']>([
    'environment',
    'particles',
    'light-cone',
    'path',
  ]);
  const activeObstacles = layers.filter(l => {
    if (!l.visible || SKIP_KINDS.has(l.kind)) return false;
    if (l.endMs <= startMs || l.startMs >= endMs) return false;
    const lower = l.name.toLowerCase();
    if (lower.includes('source note')) return false;
    // Exclude full-frame backdrops
    if (
      options.viewportWidth &&
      options.viewportHeight &&
      (l.kind === 'shape' || l.kind === 'svg') &&
      l.width >= options.viewportWidth * 0.88 &&
      l.height >= options.viewportHeight * 0.72
    ) {
      return false;
    }
    return true;
  });

  // Collect representative sample times across [startMs, endMs] plus obstacle keyframe timestamps
  const sampleTimes = new Set<number>([
    startMs,
    Math.round((startMs + endMs) / 2),
    Math.max(startMs, endMs - 50),
  ]);
  const span = Math.max(1, endMs - startMs);
  const step = Math.max(250, Math.round(span / 8));
  for (let t = startMs + step; t < endMs; t += step) sampleTimes.add(t);
  for (const obs of activeObstacles) {
    for (const tr of obs.tracks) {
      if (!['x', 'y', 'width', 'height', 'scaleX', 'scaleY', 'rotation', 'opacity', 'visible'].includes(tr.property)) continue;
      for (const kf of tr.keyframes) {
        if (kf.timeMs >= startMs && kf.timeMs <= endMs) sampleTimes.add(kf.timeMs);
      }
    }
  }
  const sortedTimes = Array.from(sampleTimes).sort((a, b) => a - b);

  // Pre-evaluate obstacle rotated bounds at each sample time
  const obsBoxesByTime = sortedTimes.map(t => {
    const boxes: Array<{ x: number; y: number; w: number; h: number }> = [];
    for (const obs of activeObstacles) {
      const ev = evaluateLayerAtTime(obs, t);
      if (!ev.visible || ev.opacity < 0.25) continue;
      boxes.push(
        computeRotatedBoundsBox(
          ev.x,
          ev.y,
          ev.width,
          ev.height,
          ev.scaleX,
          ev.scaleY,
          ev.rotation,
          obs.anchorX,
          obs.anchorY,
        ),
      );
    }
    return boxes;
  });

  const safeMargin = options.safeMargin ?? 12;
  let best = candidates[0];
  let bestScore = Number.POSITIVE_INFINITY;

  for (const cand of candidates) {
    const candBox = computeRotatedBoundsBox(
      cand.x,
      cand.y,
      width,
      height,
      options.scaleX ?? 1,
      options.scaleY ?? 1,
      options.rotation ?? 0,
      options.anchorX ?? 0.5,
      options.anchorY ?? 0.5,
    );

    // Reject candidates that breach the viewport safe area when dimensions are supplied
    if (options.viewportWidth && options.viewportHeight) {
      if (
        candBox.x - candBox.w / 2 < safeMargin ||
        candBox.x + candBox.w / 2 > options.viewportWidth - safeMargin ||
        candBox.y - candBox.h / 2 < safeMargin ||
        candBox.y + candBox.h / 2 > options.viewportHeight - safeMargin
      ) {
        continue;
      }
    }

    let maxOverlap = 0;
    let totalOverlap = 0;
    for (const boxesAtT of obsBoxesByTime) {
      for (const obsBox of boxesAtT) {
        const ratio = boxOverlapRatio(candBox, obsBox);
        if (ratio > 0) {
          if (ratio > maxOverlap) maxOverlap = ratio;
          totalOverlap += ratio;
        }
      }
    }
    const score = maxOverlap * 10 + totalOverlap / Math.max(1, sortedTimes.length);
    if (score < bestScore) {
      bestScore = score;
      best = cand;
      if (score === 0) break;
    }
  }
  return bestScore <= maxAllowedScore ? best : null;
}

/**
 * Derives a crisp, story-grounded 2–5 word HUD readout when a beat didn't specify explicit `onScreenText`.
 */
function deriveBeatReadoutText(beat: MotionAiVisualBeat, idx: number, plan: MotionAiScenePlan): string {
  const explicit = (beat.onScreenText || '').trim();
  if (explicit.length >= 2) return wordSafeClip(explicit, 34);

  const stageLabel =
    beat.purpose === 'establish'
      ? 'STAGE 01'
      : beat.purpose === 'escalate'
        ? 'KEY FACTOR'
        : beat.purpose === 'reveal'
          ? 'INSIDE VIEW'
          : beat.purpose === 'detail'
            ? 'CLOSER LOOK'
            : 'KEY TAKEAWAY';

  const source = (beat.captionChunk || plan.captionText || plan.title || '').replace(/[—–]+/g, ' ').trim();
  const stopWords = new Set([
    'the', 'a', 'an', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for', 'of', 'with',
    'is', 'are', 'was', 'were', 'be', 'been', 'it', 'its', 'this', 'that', 'these', 'those',
    'they', 'their', 'you', 'your', 'can', 'may', 'will', 'just', 'from', 'into', 'about',
  ]);
  const words = source
    .replace(/[^a-zA-Z0-9%$+\-\s]/g, ' ')
    .split(/\s+/)
    .filter(w => w.length >= 2 && !stopWords.has(w.toLowerCase()));
  const snippet = words.slice(0, 3).join(' ');
  const prefix = `${String(idx + 1).padStart(2, '0')} · `;
  return wordSafeClip(snippet ? `${prefix}${snippet}` : `${prefix}${stageLabel}`, 34);
}

type EditorialLayerRole =
  | 'background'
  | 'decorative'
  | 'caption-hud'
  | 'data-viz'
  | 'character'
  | 'primary-focal'
  | 'supporting';

function classifyEditorialRole(layer: MotionLayer): EditorialLayerRole {
  if (layer.kind === 'environment') return 'background';
  if (layer.kind === 'particles' || layer.kind === 'light-cone') return 'decorative';
  const lower = layer.name.toLowerCase();
  if (
    lower.includes('subtitle') ||
    lower.includes('caption') ||
    lower.includes('source note') ||
    lower.includes('dateline') ||
    lower.includes('scene title') ||
    lower.includes('beat readout')
  ) {
    return 'caption-hud';
  }
  if (
    layer.kind === 'cutaway' ||
    layer.kind === 'chart' ||
    layer.kind === 'timeline-ribbon' ||
    layer.kind === 'counter' ||
    layer.kind === 'gauge' ||
    layer.kind === 'caliper' ||
    layer.kind === 'map-2d' ||
    layer.kind === 'map-3d' ||
    layer.kind === 'path'
  ) {
    return 'data-viz';
  }
  if (layer.kind === 'character') return 'character';
  if (
    layer.kind === 'illustration' ||
    layer.kind === 'evidence-card' ||
    layer.kind === 'image' ||
    layer.kind === 'object-3d' ||
    layer.kind === 'svg' ||
    layer.kind === 'video'
  ) {
    return 'primary-focal';
  }
  return 'supporting';
}

function isTargetScaleCollisionFree(
  target: MotionLayer,
  scaleFactor: number,
  allLayers: MotionLayer[],
  atMs: number,
  W?: number,
  H?: number,
): boolean {
  const ev = evaluateLayerAtTime(target, atMs);
  const scaledBox = computeRotatedBoundsBox(
    ev.x,
    ev.y,
    ev.width,
    ev.height,
    ev.scaleX * scaleFactor,
    ev.scaleY * scaleFactor,
    ev.rotation,
    target.anchorX,
    target.anchorY,
  );
  if (W && H) {
    if (
      scaledBox.x - scaledBox.w / 2 < 8 ||
      scaledBox.x + scaledBox.w / 2 > W - 8 ||
      scaledBox.y - scaledBox.h / 2 < 8 ||
      scaledBox.y + scaledBox.h / 2 > H - 8
    ) {
      return false;
    }
  }
  for (const other of allLayers) {
    if (other.id === target.id || !other.visible) continue;
    if (other.kind === 'environment' || other.kind === 'particles' || other.kind === 'light-cone' || other.kind === 'path') {
      continue;
    }
    if (other.endMs <= atMs || other.startMs >= atMs) continue;
    if (W && H && (other.kind === 'shape' || other.kind === 'svg') && other.width >= W * 0.88 && other.height >= H * 0.72) {
      continue;
    }
    const oEv = evaluateLayerAtTime(other, atMs);
    if (!oEv.visible || oEv.opacity < 0.25) continue;
    const oBox = computeRotatedBoundsBox(
      oEv.x,
      oEv.y,
      oEv.width,
      oEv.height,
      oEv.scaleX,
      oEv.scaleY,
      oEv.rotation,
      other.anchorX,
      other.anchorY,
    );
    const ratio = boxOverlapRatio(scaledBox, oBox);
    const contained =
      (ratio >= 0.98 && scaledBox.w * scaledBox.h > oBox.w * oBox.h) ||
      (ratio >= 0.98 && oBox.w * oBox.h > scaledBox.w * scaledBox.h);
    if (ratio >= 0.3 && !contained) {
      return false;
    }
  }
  return true;
}

/**
 * Beat-synchronized Motion Choreography Engine.
 * Orchestrates progressive data-viz reveals, comparison card spotlight transitions, and
 * editorial framing transitions across ALL focal layer types so scenes evolve meaningfully
 * through opening, middle, and closing beats without static multi-second holds or collisions.
 */
function choreographPrimaryVisualAcrossBeats(
  layers: MotionLayer[],
  beats: MotionAiVisualBeat[],
  dur: number,
  W?: number,
  H?: number,
): void {
  if (dur < 5200) return;

  // Build deterministic beat checkpoints spaced <= 3.6s apart across the scene
  const beatTimes: number[] = beats.length >= 2
    ? beats.map(b => b.startOffsetMs)
    : [0, Math.round(dur * 0.35), Math.round(dur * 0.7)];
  const checkpoints: number[] = [0];
  for (const t of beatTimes) {
    if (t > checkpoints[checkpoints.length - 1] + 1500 && t < dur - 700) {
      checkpoints.push(t);
    }
  }
  // Subdivide any gap > 3.6s so long scenes maintain steady visual cadence
  const denseCheckpoints: number[] = [];
  const allBounds = [...checkpoints, dur];
  for (let i = 0; i < allBounds.length - 1; i += 1) {
    const start = allBounds[i];
    const end = allBounds[i + 1];
    denseCheckpoints.push(start);
    const gap = end - start;
    if (gap > 3600) {
      const steps = Math.ceil(gap / 3200);
      for (let s = 1; s < steps; s += 1) {
        const mid = Math.round(start + (gap * s) / steps);
        if (mid < dur - 650) denseCheckpoints.push(mid);
      }
    }
  }
  const targetFinishMs = Math.round(dur * 0.9);

  // 1. Synchronize progressive data-viz & path tracks across the full beat cadence
  const PROGRESSIVE_REVEAL_KINDS = new Set<MotionLayer['kind']>([
    'cutaway',
    'chart',
    'timeline-ribbon',
    'counter',
    'gauge',
    'caliper',
  ]);
  const PROGRESSIVE_PATH_KINDS = new Set<MotionLayer['kind']>([
    'map-2d',
    'map-3d',
    'path',
    'illustration',
  ]);

  const stretchTrackAcrossBeats = (layer: MotionLayer, property: 'revealProgress' | 'pathProgress') => {
    const track = layer.tracks.find(t => t.property === property && t.keyframes.length >= 2);
    if (!track) return false;
    const firstKf = track.keyframes[0];
    const lastKf = track.keyframes[track.keyframes.length - 1];
    const startVal = Number(firstKf.value);
    const endVal = Number(lastKf.value);
    if (!Number.isFinite(startVal) || !Number.isFinite(endVal) || Math.abs(endVal - startVal) < 0.05) {
      return false;
    }
    const activeStart = Math.max(layer.startMs, firstKf.timeMs);
    const finishMs = Math.max(lastKf.timeMs, Math.min(layer.endMs - 120, targetFinishMs));
    if (finishMs - activeStart < 2000) return true;
    const beatStops = denseCheckpoints.filter(t => t > activeStart + 700 && t < finishMs - 500);
    if (beatStops.length > 0 && lastKf.timeMs < dur * 0.82) {
      const newKfs: MotionKeyframe[] = [{ ...firstKf, timeMs: activeStart }];
      beatStops.forEach((t, idx) => {
        const frac = (idx + 1) / (beatStops.length + 1);
        const val = startVal + (endVal - startVal) * (0.22 + frac * 0.68);
        newKfs.push({
          id: `${track.id}-beat-${idx}`,
          timeMs: t,
          value: Number(val.toFixed(3)),
          easing: 'ease-out',
        });
      });
      newKfs.push({
        ...lastKf,
        timeMs: finishMs,
      });
      track.keyframes = newKfs;
    }
    return true;
  };

  for (const layer of layers) {
    if (!layer.visible) continue;
    if (PROGRESSIVE_REVEAL_KINDS.has(layer.kind)) {
      const stretched = stretchTrackAcrossBeats(layer, 'revealProgress');
      if (!stretched && (layer.kind === 'gauge' || layer.kind === 'caliper')) {
        const startT = layer.startMs;
        const finishT = Math.min(layer.endMs - 120, targetFinishMs);
        if (finishT > startT + 1200) {
          const kfs: MotionKeyframe[] = [mkKf(startT, 0.08, 'ease-out')];
          denseCheckpoints
            .filter(t => t > startT + 700 && t < finishT - 500)
            .forEach((t, idx, arr) => {
              kfs.push(mkKf(t, Number((0.26 + ((idx + 1) / (arr.length + 1)) * 0.64).toFixed(3)), 'ease-out'));
            });
          kfs.push(mkKf(finishT, 1, 'ease-out'));
          layer.tracks.push(mkTrack('revealProgress', kfs));
        }
      }
    }
    if (PROGRESSIVE_PATH_KINDS.has(layer.kind)) {
      stretchTrackAcrossBeats(layer, 'pathProgress');
    }
  }

  // 2. Comparison Card Editorial Spotlight Choreography
  // When comparison-split cards sit side-by-side after entrance, spotlight each card on its narrative beat
  // and synchronize child Compare Title / Compare Detail opacity & scale so inner text stays 100% contained!
  const compareCards = layers.filter(l => l.visible && l.kind === 'shape' && l.name.startsWith('Compare · '));
  if (compareCards.length >= 2 && denseCheckpoints.length >= 2) {
    const lastCardStart = Math.max(...compareCards.map(c => c.startMs));
    const spotlightStart = Math.min(dur - 2600, Math.max(lastCardStart + 900, denseCheckpoints[1] ?? 2600));
    if (dur - spotlightStart >= 2200) {
      const focusSteps = Math.max(compareCards.length, Math.min(4, denseCheckpoints.filter(t => t >= spotlightStart).length + 1));
      const stepSpan = Math.max(1400, Math.floor((dur - spotlightStart - 400) / focusSteps));
      compareCards.forEach((card, cardIdx) => {
        const suffix = card.name.slice('Compare · '.length);
        const childTexts = layers.filter(
          l => l.kind === 'text' && (l.name === `Compare Title · ${suffix}` || l.name === `Compare Detail · ${suffix}`),
        );
        const scaleKfs: MotionKeyframe[] = [mkKf(Math.max(card.startMs, spotlightStart - 250), 1, 'ease-out')];
        const opKfs: MotionKeyframe[] = [
          mkKf(card.startMs, 0, 'ease-out'),
          mkKf(Math.min(dur, card.startMs + 340), 1, 'ease-out'),
          mkKf(Math.max(card.startMs + 400, spotlightStart - 250), 1, 'linear'),
        ];
        for (let s = 0; s < focusSteps; s += 1) {
          const t = Math.min(dur - 350, spotlightStart + s * stepSpan);
          const isFocused = s === focusSteps - 1 ? true : s % compareCards.length === cardIdx;
          const targetScale = isFocused ? 1.0 : 0.91;
          const targetOp = isFocused ? 1.0 : 0.68;
          scaleKfs.push(mkKf(t, targetScale, 'ease-in-out'));
          opKfs.push(mkKf(t, targetOp, 'ease-in-out'));
        }
        scaleKfs.push(mkKf(dur, 1, 'ease-out'));
        opKfs.push(mkKf(dur, 1, 'ease-out'));

        // Replace/append scaleX, scaleY, opacity tracks on parent card
        const upsertTrack = (target: MotionLayer, prop: MotionTrackProperty, kfs: MotionKeyframe[]) => {
          const existingIdx = target.tracks.findIndex(tr => tr.property === prop);
          if (existingIdx >= 0) {
            target.tracks[existingIdx] = mkTrack(prop, kfs);
          } else {
            target.tracks.push(mkTrack(prop, kfs));
          }
        };
        upsertTrack(card, 'scaleX', scaleKfs);
        upsertTrack(card, 'scaleY', scaleKfs.map(k => ({ ...k, id: `${k.id}-y` })));
        upsertTrack(card, 'opacity', opKfs);

        // Synchronize child title & detail layers so they scale & dim identically with their parent card
        for (const child of childTexts) {
          const cStart = child.startMs;
          const childOpKfs: MotionKeyframe[] = [
            mkKf(cStart, 0, 'ease-out'),
            mkKf(Math.min(dur, cStart + 280), 1, 'ease-out'),
            ...opKfs.filter(k => k.timeMs > cStart + 300).map(k => ({ ...k, id: `${k.id}-${child.id}` })),
          ];
          const childScaleKfs = scaleKfs.map(k => ({ ...k, id: `${k.id}-${child.id}` }));
          upsertTrack(child, 'scaleX', childScaleKfs);
          upsertTrack(child, 'scaleY', childScaleKfs.map(k => ({ ...k, id: `${k.id}-y` })));
          upsertTrack(child, 'opacity', childOpKfs);
        }
      });
    }
  }

  // 3. Beat-Synced Editorial Framing for Primary Focal Visuals when a beat window has no structural/progressive change
  const focalLayers = layers.filter(l => {
    if (!l.visible) return false;
    const role = classifyEditorialRole(l);
    return role === 'primary-focal' || role === 'data-viz' || role === 'supporting';
  });

  const windowHasActiveEvent = (wStart: number, wEnd: number): boolean => {
    for (const l of layers) {
      if (!l.visible) continue;
      const role = classifyEditorialRole(l);
      if (role === 'background' || role === 'decorative' || role === 'caption-hud') continue;
      if (l.startMs > wStart + 200 && l.startMs < wEnd - 100) return true;
      if (l.endMs > wStart + 200 && l.endMs < wEnd - 100) return true;
      for (const tr of l.tracks) {
        if (tr.keyframes.length < 2) continue;
        if (tr.property === 'revealProgress' || tr.property === 'pathProgress') {
          const evA = evaluateLayerAtTime(l, wStart + 100);
          const evB = evaluateLayerAtTime(l, wEnd - 100);
          const delta =
            tr.property === 'revealProgress'
              ? Math.abs(evB.revealProgress - evA.revealProgress)
              : Math.abs(evB.pathProgress - evA.pathProgress);
          if (delta >= 0.1) return true;
        }
        if (tr.property === 'scaleX' || tr.property === 'opacity' || tr.property === 'x' || tr.property === 'y') {
          const evA = evaluateLayerAtTime(l, wStart + 100);
          const evB = evaluateLayerAtTime(l, wEnd - 100);
          if (
            Math.abs(evB.scaleX - evA.scaleX) >= 0.085 ||
            Math.abs(evB.opacity - evA.opacity) >= 0.25 ||
            Math.hypot(evB.x - evA.x, evB.y - evA.y) >= 34
          ) {
            return true;
          }
        }
      }
    }
    return false;
  };

  // Prefer primary-focal visuals (illustrations, evidence cards, 3D objects, SVGs, images) for editorial push/pull emphasis
  const emphasisCandidates = focalLayers
    .filter(l => {
      const role = classifyEditorialRole(l);
      if (role !== 'primary-focal' && l.kind !== 'shape') return false;
      if (l.kind === 'shape' && l.name.startsWith('Compare · ')) return false;
      if (l.kind === 'shape' && W && H && l.width >= W * 0.85 && l.height >= H * 0.7) return false;
      return l.endMs - l.startMs >= 3500;
    })
    .sort((a, b) => {
      const aPrimary = classifyEditorialRole(a) === 'primary-focal' ? 1 : 0;
      const bPrimary = classifyEditorialRole(b) === 'primary-focal' ? 1 : 0;
      if (aPrimary !== bPrimary) return bPrimary - aPrimary;
      return b.width * b.height - a.width * a.height;
    });

  if (emphasisCandidates.length > 0 && denseCheckpoints.length >= 2) {
    // Walk continuously across beat checkpoints so consecutive short quiet windows cannot accumulate > 3.2s of stagnation
    const stagnantWindows: Array<{ start: number; end: number }> = [];
    let lastActiveMs = 0;
    for (let i = 0; i < denseCheckpoints.length; i += 1) {
      const wStart = denseCheckpoints[i];
      const wEnd = i + 1 < denseCheckpoints.length ? denseCheckpoints[i + 1] : dur;
      if (windowHasActiveEvent(wStart, wEnd)) {
        lastActiveMs = Math.round((wStart + wEnd) / 2);
      } else if (wEnd - lastActiveMs >= 3200) {
        const cueStart = Math.max(lastActiveMs + 2200, wStart);
        if (cueStart < dur - 900) {
          stagnantWindows.push({ start: cueStart, end: Math.min(dur, cueStart + 1200) });
          lastActiveMs = cueStart + 900;
        }
      }
    }

    if (stagnantWindows.length > 0) {
      const hero = emphasisCandidates[0];
      const existingScaleX = hero.tracks.find(t => t.property === 'scaleX');
      const existingSpanMs =
        existingScaleX && existingScaleX.keyframes.length >= 2
          ? existingScaleX.keyframes[existingScaleX.keyframes.length - 1].timeMs - existingScaleX.keyframes[0].timeMs
          : 0;
      const hasMultiBeatScale = existingSpanMs > 1800;
      if (!hasMultiBeatScale) {
        const baseScaleX = hero.scaleX || 1;
        const baseScaleY = hero.scaleY || 1;
        const introEnd = existingScaleX ? existingScaleX.keyframes[existingScaleX.keyframes.length - 1].timeMs : hero.startMs + 420;
        const kfsX: MotionKeyframe[] = existingScaleX
          ? existingScaleX.keyframes.map(k => ({ ...k }))
          : [mkKf(hero.startMs, baseScaleX, 'ease-out')];
        const kfsY: MotionKeyframe[] = (hero.tracks.find(t => t.property === 'scaleY')?.keyframes ?? [mkKf(hero.startMs, baseScaleY, 'ease-out')]).map(k => ({ ...k }));

        let currentScaleX = Number(kfsX[kfsX.length - 1]?.value ?? baseScaleX);
        let currentScaleY = Number(kfsY[kfsY.length - 1]?.value ?? baseScaleY);
        stagnantWindows.forEach((win, idx) => {
          const prevT = kfsX[kfsX.length - 1]?.timeMs ?? introEnd;
          const holdT = Math.max(prevT + 150, introEnd + 200, win.start);
          const transT = Math.min(hero.endMs - 250, holdT + 850);
          if (transT <= holdT + 120 || transT >= hero.endMs - 200) return;
          // Hold steady prior to beat cue, then execute a crisp editorial framing shift
          const wantTight = idx % 2 === 0;
          const tightSafe = isTargetScaleCollisionFree(hero, 1.13, layers, transT, W, H);
          const factor = wantTight && tightSafe ? 1.13 : 0.87;
          const nextX = Number((baseScaleX * factor).toFixed(3));
          const nextY = Number((baseScaleY * factor).toFixed(3));
          if (holdT > prevT + 100) {
            kfsX.push(mkKf(holdT, currentScaleX, 'linear'));
            kfsY.push(mkKf(holdT, currentScaleY, 'linear'));
          }
          kfsX.push(mkKf(transT, nextX, 'ease-in-out'));
          kfsY.push(mkKf(transT, nextY, 'ease-in-out'));
          currentScaleX = nextX;
          currentScaleY = nextY;
        });

        if (kfsX.length >= 2) {
          kfsX.push(mkKf(hero.endMs, baseScaleX, 'ease-out'));
          kfsY.push(mkKf(hero.endMs, baseScaleY, 'ease-out'));
          const sxIdx = hero.tracks.findIndex(t => t.property === 'scaleX');
          if (sxIdx >= 0) hero.tracks[sxIdx] = mkTrack('scaleX', kfsX);
          else hero.tracks.push(mkTrack('scaleX', kfsX));
          const syIdx = hero.tracks.findIndex(t => t.property === 'scaleY');
          if (syIdx >= 0) hero.tracks[syIdx] = mkTrack('scaleY', kfsY);
          else hero.tracks.push(mkTrack('scaleY', kfsY));
        }
      }
    }
  }
}

/**
 * Renders beat-timed on-screen editorial HUD readouts (honoring Gemini's `beats[].onScreenText` and
 * deriving concise story-grounded beat cues when omitted) in a collision-free slot across ALL beats.
 */
function pushBeatOnScreenCallouts(
  layers: MotionLayer[],
  options: {
    sceneIdx: number;
    beats: MotionAiVisualBeat[];
    plan: MotionAiScenePlan;
    style: MotionStyleSpec;
    lightBg: boolean;
    titlePlacement: TitlePlacementMode;
    hasStampTopRight: boolean;
    W: number;
    H: number;
    isVertical: boolean;
  },
): void {
  const { sceneIdx, beats, plan, style, lightBg, titlePlacement, hasStampTopRight, W, H, isVertical } = options;
  const dur = plan.durationMs;
  if (!beats.length) return;

  const hasAnyExplicit = beats.some(b => (b.onScreenText || '').trim().length >= 2);
  // Emit beat readouts whenever Gemini provided onScreenText OR the scene is long enough (>= 6s) to benefit from chapter telemetry
  if (!hasAnyExplicit && dur < 6000) return;

  const refScale = Math.min(W, H) / 1080;
  const badgeFont = Math.max(Math.round(24 * refScale), isVertical ? 20 : 19);
  const badgeW = isVertical ? Math.round(W * 0.64) : Math.round(W * 0.30);
  const badgeH = isVertical ? 52 : 52;

  const candidates: Array<{ x: number; y: number }> = isVertical
    ? [
        // Keep portrait beat telemetry out of the editorial title/dateline band and
        // the lower-third proof/payoff band. Prefer the open middle field first.
        { x: Math.round(W * 0.5), y: Math.round(H * 0.64) },
        { x: Math.round(W * 0.27), y: Math.round(H * 0.46) },
        { x: Math.round(W * 0.73), y: Math.round(H * 0.46) },
        { x: Math.round(W * 0.5), y: Math.round(H * 0.42) },
        { x: Math.round(W * 0.27), y: Math.round(H * 0.565) },
        { x: Math.round(W * 0.73), y: Math.round(H * 0.565) },
      ]
    : hasStampTopRight || titlePlacement === 'kinetic-center'
      ? [
          { x: Math.round(W * 0.17), y: Math.round(H * 0.76) },
          { x: Math.round(W * 0.22), y: Math.round(H * 0.5) },
          { x: Math.round(W * 0.83), y: Math.round(H * 0.76) },
          { x: Math.round(W * 0.83), y: Math.round(H * 0.5) },
          { x: Math.round(W * 0.5), y: Math.round(H * 0.5) },
        ]
      : [
          { x: Math.round(W * 0.17), y: Math.round(H * 0.76) },
          { x: Math.round(W * 0.22), y: Math.round(H * 0.5) },
          { x: Math.round(W * 0.83), y: Math.round(H * 0.76) },
          { x: Math.round(W * 0.83), y: Math.round(H * 0.5) },
          { x: Math.round(W * 0.5), y: Math.round(H * 0.5) },
        ];

  const slot = pickCollisionFreeSlot(layers, candidates, badgeW, badgeH, 0, dur, 0, {
    viewportWidth: W,
    viewportHeight: H,
    safeMargin: Math.ceil(W * 0.035),
  });
  if (!slot) return;

  // Deduplicate beat readouts AND skip any readout whose words echo the spoken subtitle
  const mergedReadouts: Array<{ text: string; startMs: number; endMs: number; idx: number }> = [];
  const seenLabels = new Set<string>();
  beats.forEach((beat, idx) => {
    // Prefer explicit concise onScreenText; avoid generating noisy auto-prose boxes on beats without explicit tags
    const explicitTag = (beat.onScreenText || '').trim();
    const text = explicitTag
      ? explicitTag.slice(0, 38)
      : idx === 0
        ? deriveBeatReadoutText(beat, idx, plan).trim()
        : '';
    const startMs = beat.startOffsetMs;
    const nextBeat = beats[idx + 1];
    const endMs = nextBeat ? Math.min(dur, nextBeat.startOffsetMs) : dur;
    if (endMs - startMs < 500 || !text) return;

    const norm = normalizeSubtitleCompare(text);
    const captionNorm = normalizeSubtitleCompare(beat.captionChunk || '');
    if (captionNorm && norm) {
      if (captionNorm.includes(norm) && norm.split(' ').length >= 3) return;
      const tagWords = norm.split(' ').filter(w => w.length > 2);
      const capWordSet = new Set(captionNorm.split(' ').filter(w => w.length > 2));
      if (tagWords.length >= 2) {
        const shared = tagWords.filter(w => capWordSet.has(w)).length;
        if (shared / tagWords.length >= 0.65) return;
      }
    }

    const prev = mergedReadouts[mergedReadouts.length - 1];
    if (prev && normalizeSubtitleCompare(prev.text) === norm) {
      prev.endMs = endMs;
      return;
    }
    if (seenLabels.has(norm)) return;
    seenLabels.add(norm);
    mergedReadouts.push({ text, startMs, endMs, idx });
  });

  mergedReadouts.forEach((item, rIdx) => {
    const isLast = rIdx === mergedReadouts.length - 1;
    layers.push(
      makeBaseLayer({
        id: uid(`s${sceneIdx}-hud-b${item.idx}`, 180 + item.idx),
        name: `Beat Readout · ${wordSafeClip(item.text, 24)}`,
        kind: 'text',
        x: slot.x,
        y: slot.y,
        width: badgeW,
        height: badgeH,
        zIndex: 33,
        startMs: item.startMs,
        endMs: item.endMs,
        color: lightBg ? '#0f172a' : '#f8fafc',
        backgroundColor: lightBg ? 'rgba(255, 255, 255, 0.94)' : 'rgba(6, 13, 28, 0.90)',
        borderColor: rIdx % 2 === 0 ? style.palette.accent : style.palette.accentSecondary,
        borderWidth: 1.5,
        borderRadius: 10,
        shadow: createDefaultShadow(true),
        parallaxDepth: 0.12,
        tracks: [
          mkTrack('opacity', [
            mkKf(item.startMs, 0, 'ease-out'),
            mkKf(Math.min(item.endMs, item.startMs + 220), 1, 'ease-out'),
            mkKf(Math.max(item.startMs + 260, item.endMs - 140), 1, 'linear'),
            mkKf(item.endMs, isLast ? 1 : 0, 'ease-in'),
          ]),
          mkTrack('x', [
            mkKf(item.startMs, slot.x + (isVertical ? 0 : 16), 'ease-out'),
            mkKf(Math.min(item.endMs, item.startMs + 260), slot.x, 'ease-out'),
          ]),
        ],
        textConfig: {
          content: item.text.toUpperCase(),
          fontFamily: style.typography.monoFont,
          fontSize: badgeFont,
          fontWeight: 800,
          align: 'center',
          letterSpacing: 0.8,
          lineHeight: 1.15,
          revealMode: 'none',
          uppercase: true,
        },
      }),
    );
  });
}

function buildSceneLayers(
  plan: MotionAiScenePlan,
  beats: MotionAiVisualBeat[],
  sceneIdx: number,
  totalScenes: number,
  storyboard: MotionAiStoryboard,
  style: MotionStyleSpec,
  W: number,
  H: number,
): MotionLayer[] {
  const isVertical = H > W;
  const isWide = !isVertical;
  const dur = plan.durationMs;
  const layers: MotionLayer[] = [];
  const styleLightBg = isLightBackground(style.palette.bgPrimary);

  const contextText = `${storyboard.title} ${storyboard.hook} ${plan.title} ${plan.visualDirection} ${plan.narration}`;
  const isQrOrBarcodeScene = /\bqr\b|\bqr[- ]code\b|\bbarcode\b|finder pattern|data modules/i.test(contextText);
  const envPreset = inferEnvironmentPreset(plan, style, contextText);
  const requestedAssetIds = beats.flatMap(beat => (beat.assetInstructions ?? []).filter(item => item.required).map(item => item.assetId));
  const requestedAssets = requestedAssetIds.map(getMotionAssetById);
  const unresolvedRequiredAsset = requestedAssetIds.find((id, index) => {
    const asset = requestedAssets[index];
    return !asset || asset.status !== 'available' || !asset.aiSelectable;
  });
  if (unresolvedRequiredAsset) {
    throw new Error(`MOTION_ASSET_UNRESOLVED: Required AI-directed asset "${unresolvedRequiredAsset}" is not available for production rendering.`);
  }
  const explicitIllustration = requestedAssets.find(asset => asset?.domain === '2d')?.id as MotionIllustrationPreset | undefined;
  const explicitThreeAsset = requestedAssets.find(asset => asset?.domain === '3d')?.id as MotionThreePrimitive | undefined;
  const illPreset = explicitIllustration || inferIllustrationPreset(plan, contextText);
  const threeVisual = explicitThreeAsset || infer3DVisual(plan, contextText, sceneIdx);
  const titlePlacement = resolveTitlePlacement(
    plan.titlePlacement || (['editorial-top', 'lower-third-accent', 'integrated-left', 'kinetic-center', 'minimal-whisper'].includes(plan.compositionLayout || '')
      ? plan.compositionLayout as NonNullable<MotionAiScenePlan['titlePlacement']>
      : undefined),
    plan,
    sceneIdx,
    totalScenes,
    isVertical,
  );
  const productionLightingPreset = resolveProductionLightingPreset(plan.lightingPreset);
  const productionParticleStyle = resolveProductionParticleStyle(plan.particleSignature);

  const wantsRoadCorridor = Boolean(
    plan.environmentSpec?.roadCorridor ||
    plan.environmentSpec?.groundPlane === 'road' ||
    (plan.requiredSubjects ?? []).some(
      s => s.preferredAssetId === 'vehicle-car' || s.behavior === 'braking-wave' || s.behavior === 'convoy-flow' || s.behavior === 'smooth-flow',
    ),
  );
  const requiresEnvironment = Boolean(plan.environmentSpec?.required || wantsRoadCorridor);

  const skipEnvironment =
    !requiresEnvironment &&
    (plan.archetype === 'map-corridor' ||
      (plan.archetype === 'comparison-split' && (style.backgroundKind === 'paper' || style.id === 'minimal-object-studio')) ||
      (plan.archetype === 'data-telemetry' && (style.backgroundKind === 'editorial-red' || style.backgroundKind === 'cross-section')) ||
      (styleLightBg && (style.backgroundKind === 'clean-white' || style.backgroundKind === 'paper')));

  const DARK_ENV_PRESETS = new Set<MotionEnvironmentPreset>([
    'mountain-valley',
    'coastal-horizon',
    'orbital-space',
    'industrial-grid',
    'clinical-lab',
    'microscopic-field',
    'chamber-hall',
    'historical-town',
    'city-skyline',
    'night-storm',
    'factory-floor',
    'underwater-depth',
    'abstract-field',
  ]);
  const envTimeOfDay: 'day' | 'dusk' | 'night' | 'archival' | 'clinical' =
    plan.timeOfDay ||
    (styleLightBg && !DARK_ENV_PRESETS.has(envPreset)
      ? 'day'
      : style.id === 'anime-noir-typography' || envPreset === 'night-storm'
        ? 'night'
        : sceneIdx % 3 === 1
          ? 'dusk'
          : 'night');

  // Effective per-scene luminance: if a dark procedural world renders behind the scene, force light foreground ink!
  const isDarkRenderedBackdrop =
    !styleLightBg ||
    (!skipEnvironment && (DARK_ENV_PRESETS.has(envPreset) || envTimeOfDay === 'night' || envTimeOfDay === 'dusk'));
  const lightBg = !isDarkRenderedBackdrop;
  const textPrimary = lightBg ? '#0f172a' : '#f8fafc';
  const textMuted = lightBg ? '#475569' : '#cbd5e1';
  const cardBg = lightBg ? 'rgba(248, 250, 252, 0.94)' : 'rgba(10, 16, 30, 0.88)';
  const cardBorder = lightBg ? 'rgba(15, 23, 42, 0.16)' : 'rgba(148, 163, 184, 0.28)';

  // Beat timestamps for crisp staggered choreography
  const b1 = beats[1]?.startOffsetMs ?? Math.round(dur * 0.28);
  const b2 = beats[2]?.startOffsetMs ?? Math.round(dur * 0.56);
  const b3 = beats[beats.length - 1]?.startOffsetMs ?? Math.round(dur * 0.78);

  const getThreeAnimationBehaviors = (layerStartMs: number): MotionThreeAnimationBehavior[] =>
    beats.filter(beat => beat.startOffsetMs >= layerStartMs).flatMap(beat =>
      (beat.threeAnimationBehaviors ?? []).map(behavior => {
        // The beat schema validates tuple coordinates at runtime; align its inferred Zod tuple
        // with the canonical renderer-facing behavior type here.
        const typedBehavior = behavior as unknown as MotionThreeAnimationBehavior;
        return {
          ...typedBehavior,
          startOffsetMs: Math.max(0, beat.startOffsetMs - layerStartMs) + (typedBehavior.startOffsetMs ?? 0),
        };
      }),
    ).slice(0, 8);

  // Asymmetric left/right staging side on 16:9 widescreen (alternates scene-to-scene to avoid repetition)
  const focalRight = isWide && sceneIdx % 2 === 0;
  const stageTop = isVertical ? Math.round(H * 0.085) : Math.round(H * 0.075);
  const stageCenterY = isVertical ? Math.round(H * 0.46) : Math.round(H * 0.47);
  const maxContentW = Math.round(W * (isVertical ? 0.88 : 0.88));
  const titleFont = isVertical ? Math.round(W * 0.054) : Math.round(H * 0.052);
  const roadStageBaselineY = isVertical
    ? plan.archetype === 'data-telemetry' || plan.archetype === 'comparison-split' || Boolean(plan.checklistItems?.length)
      ? Math.round(H * 0.67)
      : Math.round(H * 0.54)
    : plan.archetype === 'data-telemetry' || plan.archetype === 'comparison-split' || Boolean(plan.checklistItems?.length)
      ? Math.round(H * 0.68)
      : Math.round(H * 0.59);

  // 1. Multi-Plane Procedural Environment World (gives every scenic frame real depth & grounded place!)
  if (!skipEnvironment) {
    layers.push(
      makeBaseLayer({
        id: uid(`s${sceneIdx}-env`, 1),
        name: `Environment · ${envPreset}`,
        kind: 'environment',
        x: W / 2,
        y: H / 2,
        width: Math.round(W * 1.12),
        height: Math.round(H * 1.12),
        zIndex: 1,
        opacity: wantsRoadCorridor ? 0.98 : plan.archetype === 'data-telemetry' || plan.archetype === 'cutaway-cross-section' ? 0.58 : 0.94,
        endMs: dur,
        parallaxDepth: wantsRoadCorridor ? 0.14 : 0.28,
        environmentConfig: {
          preset: envPreset,
          skyColor: style.palette.bgPrimary,
          midColor: style.palette.bgSecondary,
          accentColor: style.palette.accent,
          groundColor: wantsRoadCorridor ? '#1e293b' : lightBg ? '#cbd5e1' : '#080e1c',
          timeOfDay: envTimeOfDay,
          atmosphereDensity: style.id === 'atmospheric-documentary' ? 0.65 : 0.42,
          ...(wantsRoadCorridor
            ? {
                roadCorridor: true,
                laneCount: plan.environmentSpec?.laneCount ?? 2,
                stageBaselineY: Number((roadStageBaselineY / Math.max(1, H)).toFixed(3)),
              }
            : {}),
        },
      }),
    );
  }

  // 2. Subtle Atmospheric Particles on Mid/Far Depth Plane
  if (productionParticleStyle || style.particleStyle) {
    const resolvedParticleStyle = productionParticleStyle || style.particleStyle!;
    layers.push(
      makeBaseLayer({
        id: uid(`s${sceneIdx}-particles`, 2),
        name: `Atmosphere · ${resolvedParticleStyle}`,
        kind: 'particles',
        x: W / 2,
        y: H / 2,
        width: W,
        height: H,
        zIndex: 3,
        opacity: 0.62,
        endMs: dur,
        parallaxDepth: 0.46,
        particlesConfig: {
          style: resolvedParticleStyle,
          count: resolvedParticleStyle === 'sonar-rings' ? 5 : 22,
          speed: style.pacing === 'brisk' ? 1.15 : 0.72,
          seed: 101 + sceneIdx * 37,
          color: resolvedParticleStyle === 'bubbles' ? '#e0f2fe' : style.palette.accent,
          secondaryColor: style.palette.accentSecondary,
        },
      }),
    );
  }

  // 3. Subtle Practical / Volumetric Lighting — ONLY when explicitly directed (never indiscriminate giant cones!)
  const lightVariant =
    plan.useLightCone && plan.useLightCone !== 'none'
      ? plan.useLightCone
      : null;

  if (lightVariant && !lightBg) {
    layers.push(
      makeBaseLayer({
        id: uid(`s${sceneIdx}-light`, 3),
        name: `Lighting · ${lightVariant}`,
        kind: 'light-cone',
        x: focalRight ? W * 0.64 : W * 0.46,
        y: stageCenterY - 24,
        width: Math.round(W * 0.78),
        height: Math.round(H * 0.62),
        zIndex: 4,
        blendMode: 'screen',
        endMs: dur,
        parallaxDepth: 0.62,
        lightConeConfig: {
          variant: lightVariant,
          color: style.palette.accent,
          intensity: 0.24,
          flicker: style.id === 'anime-noir-typography',
        },
      }),
    );
  }

  // 4. Non-Slideshow Editorial Title Treatment with dynamic multi-line zero-collision geometry
  const kickerText = (plan.kicker || `ACT ${String(sceneIdx + 1).padStart(2, '0')}`).toUpperCase().slice(0, 38);
  const titleAlign: 'left' | 'center' =
    titlePlacement === 'kinetic-center' || (isVertical && titlePlacement === 'editorial-top') ? 'center' : 'left';
  const titleBoxW =
    titlePlacement === 'integrated-left' && isWide
      ? Math.round(W * 0.36)
      : isVertical
        ? Math.round(W * 0.86)
        : Math.round(W * 0.58);
  const refScale = Math.min(W, H) / 1080;
  const minTitlePx = Math.round((sceneIdx === 0 ? 44 : 38) * refScale);
  const baseTitleFont = Math.max(
    minTitlePx,
    titlePlacement === 'lower-third-accent' ? Math.round(titleFont * 0.82) : titleFont,
  );
  const charWidthFactor = style.typography.uppercaseTitles ? 0.68 : 0.58;
  const approxCharsPerLine = Math.max(12, Math.floor((titleBoxW - 32) / (baseTitleFont * charWidthFactor)));
  const approxLines = Math.max(1, Math.min(3, Math.ceil(plan.title.length / approxCharsPerLine)));
  const resolvedTitleFont = Math.max(minTitlePx, approxLines >= 2 ? Math.round(baseTitleFont * 0.86) : baseTitleFont);
  const titleBlockH = Math.max(isVertical ? 80 : 72, Math.round(approxLines * resolvedTitleFont * 1.24 + 22));

  const titleX =
    titlePlacement === 'kinetic-center'
      ? W / 2
      : titlePlacement === 'integrated-left' && isWide
        ? Math.round(W * 0.24)
        : isVertical
          ? W / 2
          : Math.round(W * 0.33);
  const rawTitleY =
    titlePlacement === 'kinetic-center'
      ? Math.round(H * 0.145)
      : titlePlacement === 'lower-third-accent'
        ? isVertical
          ? Math.round(H * 0.745)
          : Math.round(H * 0.765)
        : titlePlacement === 'integrated-left' && isWide
          ? Math.round(H * 0.32)
          : stageTop + Math.round(titleBlockH / 2) + (isVertical ? 32 : 28);
  // Guarantee generous separation between top safe margin, kicker, and wrapped multi-line title
  const minSafeTitleY = Math.round(titleBlockH / 2) + (isVertical ? 70 : 66);
  const titleY = titlePlacement === 'lower-third-accent' ? rawTitleY : Math.max(rawTitleY, minSafeTitleY);
  const kickerFont = Math.max(Math.round(20 * refScale), isVertical ? 18 : 16);
  const kickerY = Math.max(26, Math.round(titleY - titleBlockH / 2 - (isVertical ? 24 : 24)));
  // Keep titles present cleanly across the scene (never vanish abruptly mid-scene!)
  const titleEndMs = dur;

  // Crisp editorial eyebrow (guaranteed above wrapped title lines with zero overlap and high contrast over any sky/environment)
  layers.push(
    makeBaseLayer({
      id: uid(`s${sceneIdx}-eyebrow`, 4),
      name: 'Editorial Dateline',
      kind: 'text',
      x: titleX,
      y: kickerY,
      width: titleBoxW,
      height: Math.max(28, Math.round(kickerFont * 1.45)),
      zIndex: 35,
      color: ensureReadableAccentHex(style.palette.accent, lightBg),
      backgroundColor: lightBg ? 'rgba(255, 255, 255, 0.88)' : 'rgba(2, 6, 23, 0.76)',
      borderRadius: 6,
      endMs: titleEndMs,
      parallaxDepth: 0.08,
      tracks: [
        mkTrack('opacity', [
          mkKf(0, 0, 'ease-out'),
          mkKf(320, 0.96, 'ease-out'),
          ...(titlePlacement === 'minimal-whisper'
            ? [
                mkKf(Math.max(400, titleEndMs - 360), 0.96, 'linear'),
                mkKf(titleEndMs, 0, 'ease-in'),
              ]
            : []),
        ]),
      ],
      textConfig: {
        content: kickerText,
        fontFamily: style.typography.monoFont,
        fontSize: kickerFont,
        fontWeight: 800,
        align: titleAlign,
        letterSpacing: 1.8,
        lineHeight: 1.15,
        revealMode: 'typewriter',
        uppercase: true,
      },
    }),
  );

  // Scene Title
  layers.push(
    makeBaseLayer({
      id: uid(`s${sceneIdx}-title`, 5),
      name: 'Scene Title',
      kind: 'text',
      x: titleX,
      y: titleY,
      width: titleBoxW,
      height: titleBlockH,
      zIndex: 34,
      color: textPrimary,
      backgroundColor: titlePlacement === 'lower-third-accent' ? (lightBg ? 'rgba(255,255,255,0.88)' : 'rgba(2,6,23,0.74)') : 'transparent',
      borderRadius: 10,
      endMs: titleEndMs,
      parallaxDepth: 0.12,
      tracks: [
        mkTrack('opacity', [
          mkKf(80, 0, 'ease-out'),
          mkKf(420, 1, 'ease-out'),
          ...(titlePlacement === 'minimal-whisper'
            ? [
                mkKf(Math.max(500, titleEndMs - 360), 1, 'linear'),
                mkKf(titleEndMs, 0, 'ease-in'),
              ]
            : []),
        ]),
        mkTrack('y', [
          mkKf(80, titleY + 14, 'ease-out'),
          mkKf(460, titleY, 'ease-out'),
        ]),
      ],
      textConfig: {
        content: plan.title,
        fontFamily: style.typography.displayFont,
        fontSize: resolvedTitleFont,
        fontWeight: 900,
        align: titleAlign,
        letterSpacing: -0.5,
        lineHeight: 1.12,
        strokeColor: !lightBg ? 'rgba(2, 6, 23, 0.88)' : undefined,
        strokeWidth: !lightBg ? 3.5 : 0,
        revealMode: style.id === 'paper-cutout-documentary' && sceneIdx === 0 ? 'cutout-ransom' : 'word',
        uppercase: style.typography.uppercaseTitles,
      },
    }),
  );

  // Resolve recurring character from Production Bible
  const bibleChar = plan.characterId
    ? storyboard.productionBible.characters.find(c => c.id === plan.characterId)
    : storyboard.productionBible.characters[0];

  // 5. Optional custom sanitized inline SVG illustration directed by Gemini
  const cleanSvg = plan.customSvgMarkup ? sanitizeSvgMarkup(plan.customSvgMarkup) : '';
  if (cleanSvg) {
    layers.push(
      applyMotionPresetToLayer(
        makeBaseLayer({
          id: uid(`s${sceneIdx}-svg`, 6),
          name: `Editorial Artwork · ${plan.title.slice(0, 26)}`,
          kind: 'svg',
          x: isWide ? (focalRight ? W * 0.66 : W * 0.34) : W * 0.5,
          y: isVertical ? Math.round(H * 0.43) : Math.round(H * 0.48),
          width: Math.round(W * (isWide ? 0.46 : 0.78)),
          height: Math.round(H * (isWide ? 0.52 : 0.34)),
          zIndex: 14,
          endMs: dur,
          parallaxDepth: 0.95,
          shadow: createDefaultShadow(style.cutoutBorders),
          secondaryMotion: { type: 'float', amplitude: 5, speed: 0.7 },
          svgConfig: { svgMarkup: cleanSvg },
          mediaConfig: { fit: 'contain', cutoutBorder: style.cutoutBorders },
        }),
        'zoom',
      ),
    );
  }

  // 6. Archetype-Specific Multi-Beat Visual Choreography (Independent 16:9 vs 9:16 staging!)
  switch (plan.archetype) {
    case 'map-corridor': {
      const geo = inferMapGeoContext(plan, contextText, style);
      // Use rich 2D vector cartography for regional corridors & paper-atlas stories; reserve 3D globe for intercontinental/global epics
      const isGlobalRegion = geo.region === 'world' || geo.region === 'pacific-corridor' || geo.region === 'africa';
      const useGlobe =
        (plan.use3DVisual === 'globe-3d' || (threeVisual === 'globe-3d' && isGlobalRegion)) &&
        style.id !== 'paper-cutout-documentary';
      // On 16:9 widescreen, always reserve the right column for telemetry/callout cards so they never overlap the map/globe
      const mapHasSidePanel = isWide || Boolean(plan.chartData?.length || plan.timelineEvents?.length || sceneIdx === totalScenes - 1);
      const mapW = Math.round(W * (isWide ? (mapHasSidePanel ? 0.58 : 0.86) : 0.9));
      const mapH = Math.round(H * (isWide ? 0.58 : 0.36));
      const mapX = isWide ? (mapHasSidePanel ? Math.round(W * 0.34) : W / 2) : W / 2;
      const mapY = isWide ? Math.round(H * 0.5) : Math.round(H * 0.41);

      // Beat 0: Establish full-bleed regional 2D vector map or 3D Globe with animated route trace
      layers.push(
        makeBaseLayer({
          id: uid(`s${sceneIdx}-map`, 10),
          name: useGlobe ? `3D Globe · ${geo.region}` : `Geographic Map · ${geo.region}`,
          kind: useGlobe ? 'map-3d' : 'map-2d',
          x: mapX,
          y: mapY,
          width: mapW,
          height: mapH,
          zIndex: 10,
          borderRadius: 18,
          borderColor: 'rgba(148, 163, 184, 0.28)',
          borderWidth: 1.5,
          shadow: createDefaultShadow(true),
          endMs: dur,
          parallaxDepth: 0.85,
          tracks: [
            mkTrack('pathProgress', [
              mkKf(0, 0.04, 'ease-out'),
              mkKf(b1, 0.42, 'ease-in-out'),
              mkKf(b2, 0.82, 'ease-in-out'),
              mkKf(Math.round(dur * 0.94), 1, 'ease-out'),
            ]),
          ],
          mapConfig: {
            style: useGlobe
              ? 'globe-3d'
              : style.id === 'paper-cutout-documentary' || style.id === 'archival-aerial-doc'
                ? 'editorial-flat'
                : 'dark-radar',
            region: geo.region,
            highlightCountries: geo.highlights,
            routes: geo.routes,
            pins: geo.pins,
            showGrid: true,
          },
        }),
      );

      // Beat 1: Only glide a vehicle tracker on 2D regional maps (NEVER fly a ship through space over a 3D globe!)
      if (!useGlobe) {
        const lowerCtx = contextText.toLowerCase();
        const moverPreset: MotionIllustrationPreset =
          /\b(flight|airplane|aircraft|plane|jet|aviation|airline)\b/.test(lowerCtx)
            ? 'jet-727'
            : /\b(fiber|cable|network|packet|reroute|internet|data|signal|radar)\b/.test(lowerCtx)
              ? 'radar-beacon'
              : /\b(ship|vessel|tanker|voyage|harbor|port|maritime)\b/.test(lowerCtx)
                ? 'cargo-ship'
                : 'radar-beacon';
        const p0x = mapX - mapW * 0.28;
        const p0y = mapY + mapH * 0.14;
        const p2x = mapX + mapW * 0.28;
        const p2y = mapY - mapH * 0.12;
        layers.push(
          makeBaseLayer({
            id: uid(`s${sceneIdx}-mover`, 11),
            name: `Corridor Tracker · ${moverPreset}`,
            kind: 'illustration',
            x: p0x,
            y: p0y,
            width: isWide ? 84 : 68,
            height: isWide ? 62 : 52,
            zIndex: 18,
            startMs: Math.max(300, Math.round(b1 * 0.6)),
            endMs: dur,
            parallaxDepth: 1.15,
            shadow: createDefaultShadow(true),
            tracks: [
              mkTrack('pathProgress', [
                mkKf(Math.max(300, Math.round(b1 * 0.6)), 0, 'ease-in-out'),
                mkKf(Math.round(dur * 0.88), 1, 'ease-out'),
              ]),
            ],
            illustrationConfig: {
              preset: moverPreset,
              accentColor: style.palette.accent,
              secondaryColor: style.palette.accentSecondary,
              cutoutBorder: style.cutoutBorders,
              motionPath: [
                { x: p0x, y: p0y },
                { x: mapX, y: mapY - mapH * 0.16 },
                { x: p2x, y: p2y },
              ],
              orientToPath: moverPreset === 'jet-727' || moverPreset === 'cargo-ship',
            },
          }),
        );
      }

      // Beat 1 -> Beat 2: Companion telemetry chart OR timeline ribbon on right (16:9) or lower-mid (9:16)
      const sideX = isWide ? Math.round(W * 0.80) : W * 0.5;
      const sideW = isWide ? Math.round(W * 0.30) : Math.round(W * 0.86);
      if (plan.chartData?.length) {
        layers.push(
          makeBaseLayer({
            id: uid(`s${sceneIdx}-map-chart`, 12),
            name: 'Corridor Telemetry Chart',
            kind: 'chart',
            x: sideX,
            y: isWide ? Math.round(H * 0.44) : Math.round(H * 0.675),
            width: sideW,
            height: isWide ? Math.round(H * 0.34) : Math.round(H * 0.155),
            zIndex: 20,
            startMs: b1,
            endMs: dur,
            color: textPrimary,
            backgroundColor: cardBg,
            borderColor: cardBorder,
            borderWidth: 1.5,
            shadow: createDefaultShadow(true),
            parallaxDepth: 1.05,
            tracks: [
              mkTrack('revealProgress', [
                mkKf(b1, 0.05, 'ease-out'),
                mkKf(Math.min(dur - 400, b3), 1, 'ease-out'),
              ]),
            ],
            chartConfig: {
              chartType: 'bar',
              title: wordSafeClip(plan.metricLabel || 'GLOBAL MESH METRICS', 26),
              data: plan.chartData.slice(0, 4).map((d, i) => ({
                label: wordSafeClip(d.label, 14),
                value: d.value,
                color: d.color || (i % 2 === 0 ? style.palette.accent : style.palette.accentSecondary),
              })),
              showValues: true,
              unit: plan.metricUnit?.trim() || 'Illustrative index (unit not supplied)',
            },
          }),
        );
      } else if (plan.timelineEvents?.length) {
        layers.push(
          makeBaseLayer({
            id: uid(`s${sceneIdx}-map-timeline`, 12),
            name: 'Corridor Milestones',
            kind: 'timeline-ribbon',
            x: sideX,
            y: isWide ? Math.round(H * 0.44) : Math.round(H * 0.675),
            width: sideW,
            height: isWide ? Math.round(H * 0.34) : Math.round(H * 0.145),
            zIndex: 20,
            startMs: b1,
            endMs: dur,
            parallaxDepth: 1.05,
            tracks: [
              mkTrack('revealProgress', [
                mkKf(b1, 0.1, 'ease-out'),
                mkKf(Math.min(dur - 300, b3), 1, 'ease-out'),
              ]),
            ],
            timelineConfig: {
              events: plan.timelineEvents.slice(0, 4),
              orientation: 'horizontal',
              accentColor: style.palette.accent,
              textColor: textPrimary,
            },
          }),
        );
      }

      // Beat 2 / Beat 3: Route Intel / Closing Payoff Card (keeps middle & final seconds visually dynamic!)
      const mapCalloutW = isWide ? sideW : Math.round(W * 0.86);
      const mapCalloutX = isWide ? sideX : W * 0.5;
      const mapCalloutY = isWide
        ? (plan.chartData?.length || plan.timelineEvents?.length ? Math.round(H * 0.715) : Math.round(H * 0.24))
        : (plan.chartData?.length || plan.timelineEvents?.length ? Math.round(H * 0.775) : Math.round(H * 0.72));
      const payoffBeat = beats[beats.length - 1];
      layers.push(
        applyMotionPresetToLayer(
          makeBaseLayer({
            id: uid(`s${sceneIdx}-map-callout`, 13),
            name: sceneIdx === totalScenes - 1 ? 'Closing Network Payoff' : 'Route Intel Callout',
            kind: 'shape',
            x: mapCalloutX,
            y: mapCalloutY,
            width: mapCalloutW,
            height: isWide ? 82 : 66,
            zIndex: 24,
            startMs: b2,
            endMs: dur,
            color: '#f8fafc',
            backgroundColor: 'rgba(8, 15, 30, 0.92)',
            borderColor: style.palette.accent,
            borderWidth: 2,
            borderRadius: 12,
            shadow: createDefaultShadow(true),
            parallaxDepth: 1.2,
            shapeConfig: {
              shapeType: 'lower-third',
              label: wordSafeClip(
                (sceneIdx === totalScenes - 1 ? payoffBeat?.onScreenText || storyboard.title : plan.metricLabel || geo.routes[0]?.label || 'CORRIDOR ACTIVE'),
                26,
              ),
              sublabel: wordSafeClip(
                plan.metricTo !== undefined
                  ? `${plan.metricTo}${plan.metricUnit ?? ''} · ${geo.pins[0]?.label || 'VERIFIED'}`
                  : `${geo.pins.map(p => p.label).slice(0, 3).join(' → ')}`,
                48,
              ),
              accentColor: style.palette.accent,
            },
          }),
          'slide',
        ),
      );

      // Final Beat (Beat 3) Closing Status Pill on Finale so last 3-4 seconds have crisp visual payoff!
      if (b3 > b2 + 600) {
        layers.push(
          applyMotionPresetToLayer(
            makeBaseLayer({
              id: uid(`s${sceneIdx}-map-payoff-b3`, 135),
              name: 'Final Beat Indicator',
              kind: 'shape',
              x: isWide ? mapX : W * 0.5,
              y: isWide ? Math.round(H * 0.725) : Math.round(H * 0.565),
              width: isWide ? Math.round(mapW * 0.56) : Math.round(W * 0.74),
              height: 44,
              zIndex: 25,
              startMs: b3,
              endMs: dur,
              color: '#0f172a',
              backgroundColor: style.palette.accent,
              borderRadius: 8,
              shadow: createDefaultShadow(true),
              parallaxDepth: 1.15,
              shapeConfig: {
                shapeType: 'badge',
                label: wordSafeClip(payoffBeat?.onScreenText || `${geo.routes.length} ACTIVE CORRIDORS VERIFIED`, 34),
                accentColor: style.palette.accent,
              },
            }),
            'pop',
          ),
        );
      }
      break;
    }

    case 'cutaway-cross-section': {
      const strata = plan.cutawayStrata?.length
        ? plan.cutawayStrata
        : [
            { label: 'Outer Shell / Boundary', sublabel: 'Protective housing layer', color: style.palette.surfaceAlt || '#334155', ratio: 0.24, pattern: 'grid' as const },
            { label: 'Active Core / Mechanism', sublabel: 'Operational interior system', color: style.palette.accentSecondary || '#0284c7', ratio: 0.44, pattern: 'circuit' as const },
            { label: 'Structural Substrate', sublabel: 'Load & containment base', color: '#1e293b', ratio: 0.32, pattern: 'rock' as const },
          ];

      const cutW = Math.round(W * (isWide ? 0.56 : 0.88));
      const cutH = Math.round(H * (isWide ? 0.41 : 0.285));
      const cutX = isWide ? (focalRight ? W * 0.62 : W * 0.36) : W * 0.5;
      const cutY = isWide ? Math.round(H * 0.455) : Math.round(H * 0.395);

      // Beat 0 -> Beat 2: Cutaway sweeps open progressively across Beats 0 -> 3
      layers.push(
        makeBaseLayer({
          id: uid(`s${sceneIdx}-cutaway`, 14),
          name: 'Technical Cutaway',
          kind: 'cutaway',
          x: cutX,
          y: cutY,
          width: cutW,
          height: cutH,
          zIndex: 15,
          endMs: dur,
          parallaxDepth: 1.0,
          shadow: createDefaultShadow(true),
          tracks: [
            mkTrack('revealProgress', [
              mkKf(0, 0.14, 'ease-out'),
              mkKf(b1, 0.55, 'ease-in-out'),
              mkKf(b2, 0.88, 'ease-in-out'),
              mkKf(Math.min(dur - 200, b3), 1.0, 'ease-out'),
            ]),
          ],
          cutawayConfig: {
            title: wordSafeClip(plan.title, 36),
            subtitle: 'SECTIONAL BREAKDOWN · ILLUSTRATIVE',
            frameStyle: style.id === 'technical-3d-cutaway' ? 'device-shell' : 'terrain-slice',
            strata,
            highlightIndex: Math.min(strata.length - 1, 1),
            fluidLevel: plan.fluidLevel,
            fluidColor: 'rgba(56, 189, 248, 0.38)',
            revealAxis: 'left-to-right',
            callouts: [
              { label: wordSafeClip(strata[0]?.label || 'Outer Layer', 18), yRatio: 0.22, side: 'right' },
              {
                label: wordSafeClip(strata[strata.length - 1]?.label || 'Core', 18),
                value: plan.caliperMeasurement || (plan.metricTo !== undefined ? `${plan.metricTo}${plan.metricUnit ?? ''}` : undefined),
                yRatio: 0.78,
                side: 'right',
              },
            ],
          },
        }),
      );

      // Beat 1: Companion 3D PBR Object or Precision Gauge enters cleanly separated from cutaway (zero overlap!)
      const compX = isWide ? (focalRight ? W * 0.21 : W * 0.79) : W * 0.28;
      const compY = isWide ? Math.round(H * 0.45) : Math.round(H * 0.635);
      if (threeVisual && threeVisual !== 'globe-3d') {
        layers.push(
          applyMotionPresetToLayer(
            makeBaseLayer({
              id: uid(`s${sceneIdx}-3d-spec`, 15),
              name: `3D Model · ${threeVisual}`,
              kind: 'object-3d',
              x: compX,
              y: compY,
              width: isWide ? Math.round(W * 0.28) : Math.round(W * 0.42),
              height: isWide ? Math.round(H * 0.36) : Math.round(H * 0.16),
              zIndex: 18,
              startMs: b1,
              endMs: dur,
              color: style.palette.accent,
              parallaxDepth: 1.12,
              threeConfig: {
                primitive: threeVisual,
                ...(productionLightingPreset ? { lightingPreset: productionLightingPreset } : {}),
                accentColor: style.palette.accentSecondary,
                spinSpeed: 0.75,
                metalness: 0.68,
                roughness: 0.26,
                animationBehaviors: getThreeAnimationBehaviors(b1),
                animationSeed: sceneIdx + 1,
              },
            }),
            'zoom',
          ),
        );
      } else {
        layers.push(
          applyMotionPresetToLayer(
            makeBaseLayer({
              id: uid(`s${sceneIdx}-cut-gauge`, 15),
              name: 'Telemetry Gauge',
              kind: 'gauge',
              x: compX,
              y: compY,
              width: isWide ? Math.round(W * 0.24) : Math.round(W * 0.4),
              height: isWide ? Math.round(H * 0.30) : Math.round(H * 0.155),
              zIndex: 18,
              startMs: b1,
              endMs: dur,
              parallaxDepth: 1.12,
              tracks: [
                mkTrack('revealProgress', [
                  mkKf(b1, 0.08, 'ease-out'),
                  mkKf(Math.min(dur - 200, b3), 1, 'ease-out'),
                ]),
              ],
              gaugeConfig: {
                variant: 'dial',
                label: wordSafeClip(plan.metricLabel || 'CORE INTEGRITY', 20),
                fromValue: plan.metricFrom ?? 0,
                toValue: plan.metricTo ?? 86,
                unit: plan.metricUnit ?? '%',
                accentColor: style.palette.accent,
                dangerColor: style.palette.danger,
              },
            }),
            'pop',
          ),
        );
      }

      // Beat 2: Precision Caliper locks cleanly above subtitle safe band (zero collision!)
      layers.push(
        applyMotionPresetToLayer(
          makeBaseLayer({
            id: uid(`s${sceneIdx}-caliper`, 16),
            name: 'Dimension Caliper',
            kind: 'caliper',
            x: isWide ? cutX : W * 0.72,
            y: isWide ? Math.round(H * 0.73) : Math.round(H * 0.64),
            width: isWide ? Math.round(cutW * 0.72) : Math.round(W * 0.42),
            height: 48,
            zIndex: 22,
            startMs: b2,
            endMs: dur,
            parallaxDepth: 1.18,
            tracks: [
              mkTrack('revealProgress', [
                mkKf(b2, 0.1, 'ease-out'),
                mkKf(Math.min(dur - 200, b3 + 800), 1, 'ease-out'),
              ]),
            ],
            caliperConfig: {
              measurement: plan.caliperMeasurement || (plan.metricTo ? `${plan.metricTo} ${plan.metricUnit ?? 'mm'}` : 'CROSS-SECTION'),
              label: wordSafeClip(plan.caliperLabel || 'MEASURED PROFILE', 26),
              orientation: 'horizontal',
              color: style.palette.accent,
            },
          }),
          'scale-reveal',
        ),
      );

      // Beat 3: Late-stage verification callout card positioned cleanly between gauge/caliper and subtitle safe band
      if (b3 > b2 + 500) {
        layers.push(
          applyMotionPresetToLayer(
            makeBaseLayer({
              id: uid(`s${sceneIdx}-cut-b3`, 165),
              name: 'Cutaway Stage Readout',
              kind: 'shape',
              x: isWide ? compX : W * 0.5,
              y: isWide ? Math.round(H * 0.73) : Math.round(H * 0.768),
              width: isWide ? Math.round(W * 0.25) : Math.round(W * 0.84),
              height: isWide ? 54 : 44,
              zIndex: 23,
              startMs: b3,
              endMs: dur,
              color: textPrimary,
              backgroundColor: cardBg,
              borderColor: style.palette.accentSecondary,
              borderWidth: 1.5,
              borderRadius: 10,
              shadow: createDefaultShadow(true),
              parallaxDepth: 1.16,
              shapeConfig: {
                shapeType: 'lower-third',
                label: wordSafeClip(beats[beats.length - 1]?.onScreenText || 'DEPTH TRANSITION', 24),
                sublabel: wordSafeClip(beats[beats.length - 1]?.subjectFocus || strata[strata.length - 1]?.label || 'Engineered Core', 36),
                accentColor: style.palette.accentSecondary,
              },
            }),
            'slide',
          ),
        );
      }
      break;
    }

    case 'character-explainer': {
      // Grounded character stage with beat-evolving poses + contextual visual prop/dossier/diagram entering across beats
      const charW = isWide ? Math.round(W * 0.22) : Math.round(W * 0.36);
      const charH = Math.round(charW * 1.44);
      const charX = isWide ? (focalRight ? W * 0.24 : W * 0.76) : W * 0.28;
      const charY = isWide ? Math.round(H * 0.56) : Math.round(H * 0.52);

      if (bibleChar) {
        pushBeatEvolvingCharacter(layers, {
          sceneIdx,
          beats,
          dur,
          x: charX,
          y: charY,
          width: charW,
          height: charH,
          zIndex: 18,
          bibleChar,
          style,
          basePose: plan.characterPose,
          baseExpr: plan.characterExpression,
          flipX: isWide && !focalRight,
          idSeed: 20,
        });
      }

      const panelX = isWide ? (focalRight ? W * 0.64 : W * 0.36) : W * 0.68;
      const panelW = isWide ? Math.round(W * 0.44) : Math.round(W * 0.46);

      // Beat 0..2: Honor Gemini's evidenceCards as pinned documentary exhibits with red yarn when present!
      if (plan.evidenceCards?.length) {
        const evList = plan.evidenceCards.slice(0, 3);
        const evCount = evList.length;
        const evPositions = evList.map((_, idx) => {
          if (isWide) {
            const areaCenter = focalRight ? W * 0.65 : W * 0.35;
            const spread = evCount === 2 ? W * 0.24 : W * 0.21;
            const x =
              evCount === 3
                ? idx < 2
                  ? Math.round(areaCenter + (idx === 0 ? -spread * 0.55 : spread * 0.55))
                  : Math.round(areaCenter)
                : Math.round(areaCenter + (idx === 0 ? -spread * 0.5 : spread * 0.5));
            const y =
              evCount === 3
                ? idx < 2
                  ? Math.round(H * 0.38)
                  : Math.round(H * 0.67)
                : Math.round(H * (idx === 0 ? 0.44 : 0.56));
            return { x, y };
          }
          return {
            x: Math.round(W * 0.69),
            y: Math.round(H * 0.29 + idx * H * 0.175),
          };
        });

        if (evPositions.length >= 2) {
          layers.push(
            makeBaseLayer({
              id: uid(`s${sceneIdx}-char-yarn`, 25),
              name: 'Evidence Yarn Link',
              kind: 'path',
              x: W / 2,
              y: H / 2,
              width: W,
              height: H,
              zIndex: 14,
              startMs: b1,
              endMs: dur,
              color: style.palette.danger,
              parallaxDepth: 1.0,
              tracks: [
                mkTrack('pathProgress', [
                  mkKf(b1, 0, 'ease-out'),
                  mkKf(Math.min(dur - 400, b3), 1, 'ease-in-out'),
                ]),
              ],
              pathConfig: {
                points: evPositions,
                strokeColor: style.palette.danger,
                strokeWidth: 4,
                dashed: false,
                arrowHead: false,
                glow: false,
              },
            }),
          );
        }

        evList.forEach((ev, idx) => {
          const pos = evPositions[idx];
          const startAt = idx === 0 ? 150 : idx === 1 ? b1 : b2;
          layers.push(
            applyMotionPresetToLayer(
              makeBaseLayer({
                id: uid(`s${sceneIdx}-char-ev`, 26 + idx),
                name: `Evidence · ${ev.title}`,
                kind: 'evidence-card',
                x: pos.x,
                y: pos.y,
                width: isWide ? Math.round(W * (evCount === 3 ? 0.21 : 0.23)) : Math.round(W * 0.46),
                height: isWide ? Math.round(H * (evCount === 3 ? 0.25 : 0.34)) : Math.round(H * 0.155),
                rotation: idx === 0 ? -2.4 : idx === 1 ? 2.2 : -1.4,
                zIndex: 17 + idx,
                startMs: startAt,
                endMs: dur,
                shadow: createDefaultShadow(true),
                parallaxDepth: 1.08,
                evidenceConfig: {
                  title: wordSafeClip(ev.title, 24).toUpperCase(),
                  subtitle: wordSafeClip(ev.subtitle, 52),
                  pinColor: idx === evCount - 1 ? style.palette.danger : style.palette.accent,
                  tapeAngle: idx % 2 === 0 ? 12 : -14,
                  showRedCircle: idx === evCount - 1,
                  illustrationPreset: isQrOrBarcodeScene ? 'radar-beacon' : ev.illustrationPreset || explicitIllustration || illPreset,
                },
              }),
              'pop',
            ),
          );
        });
      } else {
        // Beat 0: Featured contextual illustration or evidence artifact alongside character
        if (!cleanSvg) {
          layers.push(
            applyMotionPresetToLayer(
              makeBaseLayer({
                id: uid(`s${sceneIdx}-char-prop`, 24),
                name: `Focal Artifact · ${illPreset}`,
                kind: 'illustration',
                x: panelX,
                y: isWide ? Math.round(H * 0.34) : Math.round(H * 0.35),
                width: isWide ? Math.round(W * 0.26) : Math.round(W * 0.38),
                height: isWide ? Math.round(H * 0.3) : Math.round(H * 0.19),
                zIndex: 15,
                startMs: 180,
                endMs: dur,
                parallaxDepth: 1.0,
                shadow: createDefaultShadow(true),
                secondaryMotion: { type: 'float', amplitude: 5, speed: 0.75 },
                illustrationConfig: {
                  preset: illPreset,
                  accentColor: style.palette.accent,
                  secondaryColor: style.palette.accentSecondary,
                  cutoutBorder: style.cutoutBorders,
                  label: plan.kicker?.slice(0, 18),
                },
              }),
              'pop',
            ),
          );
        }

        // Beat 1 & Beat 2: Staggered evidence / insight cards revealing what the character is pointing at
        const cards = plan.comparisonCards?.length
          ? plan.comparisonCards.slice(0, 2)
          : [
              {
                title: (plan.metricLabel || plan.kicker || 'KEY EVIDENCE').slice(0, 28),
                detail: (beats[1]?.visualEvent || plan.visualDirection).slice(0, 74),
                badge: 'OBSERVED',
              },
              {
                title: 'OPERATIONAL IMPACT',
                detail: (beats[beats.length - 1]?.captionChunk || plan.captionText).slice(0, 74),
                badge: 'VERIFIED',
              },
            ];

        cards.forEach((card, idx) => {
          const cardStart = idx === 0 ? b1 : b2;
          const cardY = isWide
            ? Math.round(H * 0.56) + idx * 88
            : Math.round(H * 0.56) + idx * 108;
          layers.push(
            applyMotionPresetToLayer(
              makeBaseLayer({
                id: uid(`s${sceneIdx}-char-card`, 26 + idx),
                name: `Story Beat Card · ${card.title}`,
                kind: 'shape',
                x: panelX,
                y: cardY,
                width: panelW,
                height: isWide ? 74 : 86,
                zIndex: 20 + idx,
                startMs: cardStart,
                endMs: dur,
                color: textPrimary,
                backgroundColor: cardBg,
                borderColor: idx === 0 ? style.palette.accent : style.palette.accentSecondary,
                borderWidth: 2,
                borderRadius: 12,
                shadow: createDefaultShadow(true),
                parallaxDepth: 1.12,
                shapeConfig: {
                  shapeType: 'lower-third',
                  label: card.title.slice(0, 28),
                  sublabel: card.detail.slice(0, 56),
                  accentColor: idx === 0 ? style.palette.accent : style.palette.accentSecondary,
                },
              }),
              'slide',
            ),
          );
        });
      }
      break;
    }

    case 'comparison-split': {
      const cards = plan.comparisonCards?.length
        ? plan.comparisonCards.slice(0, 3)
        : [
            { title: 'BEFORE / BASELINE', detail: plan.visualDirection.slice(0, 74), badge: 'CASE A', color: style.palette.accentSecondary },
            { title: 'AFTER / SHIFT', detail: plan.captionText.slice(0, 74), badge: 'CASE B', color: style.palette.accent },
          ];
      const count = cards.length;
      const useEvidenceStyle =
        style.id === 'paper-cutout-documentary' ||
        style.id === 'archival-aerial-doc' ||
        Boolean(plan.evidenceCards?.length);

      if (useEvidenceStyle) {
        // Pinned documentary evidence board connected by animated red yarn!
        const evList = plan.evidenceCards?.length
          ? plan.evidenceCards
          : cards.map(c => ({ title: c.title, subtitle: c.detail, illustrationPreset: illPreset }));
        const evCount = Math.min(3, evList.length);
        const positions = evList.slice(0, evCount).map((_, idx) => {
          if (isWide) {
            const spacing = W * (evCount === 2 ? 0.38 : 0.29);
            const startX = W / 2 - ((evCount - 1) * spacing) / 2;
            return { x: Math.round(startX + idx * spacing), y: Math.round(H * (idx % 2 === 0 ? 0.49 : 0.53)) };
          }
          return {
            x: Math.round(W * (idx % 2 === 0 ? 0.33 : 0.67)),
            y: Math.round(H * 0.33 + idx * H * 0.175),
          };
        });

        // Beat 1: Red yarn connecting evidence cards
        if (positions.length >= 2) {
          layers.push(
            makeBaseLayer({
              id: uid(`s${sceneIdx}-yarn`, 30),
              name: 'Evidence Yarn Link',
              kind: 'path',
              x: W / 2,
              y: H / 2,
              width: W,
              height: H,
              zIndex: 13,
              startMs: b1,
              endMs: dur,
              color: style.palette.danger,
              parallaxDepth: 1.0,
              tracks: [
                mkTrack('pathProgress', [
                  mkKf(b1, 0, 'ease-out'),
                  mkKf(Math.min(dur - 400, b3), 1, 'ease-in-out'),
                ]),
              ],
              pathConfig: {
                points: positions,
                strokeColor: style.palette.danger,
                strokeWidth: 4,
                dashed: false,
                arrowHead: false,
                glow: false,
              },
            }),
          );
        }

        evList.slice(0, evCount).forEach((ev, idx) => {
          const pos = positions[idx];
          const startAt = idx === 0 ? 120 : idx === 1 ? b1 : b2;
          layers.push(
            applyMotionPresetToLayer(
              makeBaseLayer({
                id: uid(`s${sceneIdx}-evcard`, 31 + idx),
                name: `Evidence · ${ev.title}`,
                kind: 'evidence-card',
                x: pos.x,
                y: pos.y,
                width: isWide ? Math.round(W * (evCount === 2 ? 0.31 : 0.25)) : Math.round(W * 0.52),
                height: isWide ? Math.round(H * 0.41) : Math.round(H * 0.175),
                rotation: idx === 0 ? -2.8 : idx === 1 ? 2.4 : -1.8,
                zIndex: 16 + idx,
                startMs: startAt,
                endMs: dur,
                shadow: createDefaultShadow(true),
                parallaxDepth: 1.06,
                evidenceConfig: {
                  title: wordSafeClip(ev.title, 26).toUpperCase(),
                  subtitle: wordSafeClip(ev.subtitle, 56),
                  pinColor: idx === evCount - 1 ? style.palette.danger : style.palette.accent,
                  tapeAngle: idx % 2 === 0 ? 12 : -14,
                  showRedCircle: idx === evCount - 1,
                  illustrationPreset: isQrOrBarcodeScene ? 'radar-beacon' : ev.illustrationPreset || illPreset,
                },
              }),
              'pop',
            ),
          );
        });
      } else {
        // Side-by-side 16:9 widescreen columns OR staggered vertical comparison cards in 9:16
        const gap = isWide ? 24 : 16;
        const cardW = isWide
          ? Math.round((maxContentW - gap * (count - 1)) / count)
          : Math.round(W * 0.84);
        const cardH = isWide ? Math.round(H * 0.42) : Math.round(H * (count === 3 ? 0.165 : 0.22));
        const startX = isWide ? Math.round((W - (cardW * count + gap * (count - 1))) / 2 + cardW / 2) : W / 2;
        const startY = isWide ? Math.round(H * 0.46) : Math.round(H * 0.31);
        const cmpTitleFont = Math.max(Math.round(28 * refScale), isWide ? 24 : 26);
        const cmpDetailFont = Math.max(Math.round(24 * refScale), isWide ? 18 : 22);

        cards.forEach((card, idx) => {
          const cx = isWide ? startX + idx * (cardW + gap) : W / 2;
          const cy = isWide ? startY : startY + idx * (cardH + gap);
          const accent = card.color || (idx % 2 === 0 ? style.palette.accent : style.palette.accentSecondary);
          const readableAccent = ensureReadableAccentHex(accent, lightBg);
          const startAt = idx === 0 ? 120 : idx === 1 ? b1 : b2;

          layers.push(
            applyMotionPresetToLayer(
              makeBaseLayer({
                id: uid(`s${sceneIdx}-cmp`, 34 + idx),
                name: `Compare · ${card.title}`,
                kind: 'shape',
                x: cx,
                y: cy,
                width: cardW,
                height: cardH,
                zIndex: 14,
                startMs: startAt,
                endMs: dur,
                color: textPrimary,
                backgroundColor: cardBg,
                borderColor: accent,
                borderWidth: 2,
                borderRadius: 16,
                shadow: createDefaultShadow(true),
                parallaxDepth: 1.0,
                shapeConfig: { shapeType: 'rect', accentColor: accent },
              }),
              'slide',
            ),
          );

          layers.push(
            makeBaseLayer({
              id: uid(`s${sceneIdx}-cmp-t`, 38 + idx),
              name: `Compare Title · ${card.title}`,
              kind: 'text',
              x: cx,
              y: cy - Math.round(cardH * 0.22),
              width: cardW - 44,
              height: Math.max(46, Math.round(cardH * 0.28)),
              zIndex: 16,
              startMs: startAt + 120,
              endMs: dur,
              color: readableAccent,
              parallaxDepth: 1.04,
              textConfig: {
                content: wordSafeClip(card.title, 34),
                fontFamily: style.typography.displayFont,
                fontSize: cmpTitleFont,
                fontWeight: 800,
                align: 'center',
                letterSpacing: -0.2,
                lineHeight: 1.15,
                revealMode: 'word',
              },
            }),
          );

          layers.push(
            makeBaseLayer({
              id: uid(`s${sceneIdx}-cmp-d`, 42 + idx),
              name: `Compare Detail · ${card.title}`,
              kind: 'text',
              x: cx,
              y: cy + Math.round(cardH * 0.14),
              width: cardW - 44,
              height: Math.round(cardH * 0.48),
              zIndex: 16,
              startMs: startAt + 220,
              endMs: dur,
              color: textPrimary,
              parallaxDepth: 1.04,
              textConfig: {
                content: wordSafeClip(card.detail, 84),
                fontFamily: style.typography.bodyFont,
                fontSize: cmpDetailFont,
                fontWeight: 600,
                align: 'center',
                letterSpacing: 0,
                lineHeight: 1.3,
                revealMode: 'word',
              },
            }),
          );
        });

        // Beat 3 Synthesis Callout beneath comparison cards (positioned safely above subtitle zone!)
        if (b3 > b1 + 700) {
          const synthY = isWide ? Math.round(H * 0.735) : Math.round(H * 0.755);
          layers.push(
            applyMotionPresetToLayer(
              makeBaseLayer({
                id: uid(`s${sceneIdx}-cmp-synth`, 45),
                name: 'Comparison Synthesis Callout',
                kind: 'shape',
                x: W / 2,
                y: synthY,
                width: Math.round(W * (isWide ? 0.56 : 0.84)),
                height: isWide ? 54 : 48,
                zIndex: 22,
                startMs: b3,
                endMs: dur,
                color: textPrimary,
                backgroundColor: cardBg,
                borderColor: style.palette.accent,
                borderWidth: 1.5,
                borderRadius: 10,
                shadow: createDefaultShadow(true),
                parallaxDepth: 1.1,
                shapeConfig: {
                  shapeType: 'lower-third',
                  label: wordSafeClip(beats[beats.length - 1]?.onScreenText || 'KEY COMPARISON TAKEAWAY', 28),
                  sublabel: wordSafeClip(beats[beats.length - 1]?.subjectFocus || plan.metricLabel || plan.captionText, 48),
                  accentColor: style.palette.accent,
                },
              }),
              'slide',
            ),
          );
        }
      }
      break;
    }

    case 'process-flow': {
      // Chronological Timeline Ribbon (native visual progression!) + Animated Steps / Illustration
      const events = buildBeatTimelineEvents(plan, beats);
      const ribbonY = isWide ? Math.round(H * 0.34) : Math.round(H * 0.33);
      layers.push(
        makeBaseLayer({
          id: uid(`s${sceneIdx}-timeline`, 46),
          name: 'Chronological Timeline Ribbon',
          kind: 'timeline-ribbon',
          x: W / 2,
          y: ribbonY,
          width: Math.round(W * (isWide ? 0.86 : 0.88)),
          height: isWide ? 128 : 112,
          zIndex: 16,
          endMs: dur,
          parallaxDepth: 0.96,
          tracks: [
            mkTrack('revealProgress', [
              mkKf(0, 0.15, 'ease-out'),
              mkKf(b1, 0.48, 'ease-in-out'),
              mkKf(b2, 0.82, 'ease-in-out'),
              mkKf(Math.round(dur * 0.88), 1, 'ease-out'),
            ]),
          ],
          timelineConfig: {
            events,
            orientation: 'horizontal',
            accentColor: style.palette.accent,
            textColor: textPrimary,
          },
        }),
      );

      // Beat 1: Companion 3D Object OR Procedural Illustration on left/top
      const procVisualX = isWide ? W * 0.27 : W * 0.5;
      const procVisualY = isWide ? Math.round(H * 0.64) : Math.round(H * 0.53);
      if (threeVisual && threeVisual !== 'globe-3d') {
        layers.push(
          applyMotionPresetToLayer(
            makeBaseLayer({
              id: uid(`s${sceneIdx}-proc-3d`, 47),
              name: `3D Process Object · ${threeVisual}`,
              kind: 'object-3d',
              x: procVisualX,
              y: procVisualY,
              width: isWide ? Math.round(W * 0.3) : Math.round(W * 0.54),
              height: isWide ? Math.round(H * 0.34) : Math.round(H * 0.19),
              zIndex: 15,
              startMs: b1,
              endMs: dur,
              color: style.palette.accent,
              parallaxDepth: 1.05,
              threeConfig: {
                primitive: threeVisual,
                ...(productionLightingPreset ? { lightingPreset: productionLightingPreset } : {}),
                accentColor: style.palette.accentSecondary,
                spinSpeed: 0.8,
                metalness: 0.65,
                roughness: 0.28,
                animationBehaviors: getThreeAnimationBehaviors(b1),
                animationSeed: sceneIdx + 1,
              },
            }),
            'zoom',
          ),
        );
      } else if (!cleanSvg) {
        layers.push(
          applyMotionPresetToLayer(
            makeBaseLayer({
              id: uid(`s${sceneIdx}-proc-ill`, 47),
              name: `Process Diagram · ${illPreset}`,
              kind: 'illustration',
              x: procVisualX,
              y: procVisualY,
              width: isWide ? Math.round(W * 0.28) : Math.round(W * 0.48),
              height: isWide ? Math.round(H * 0.32) : Math.round(H * 0.18),
              zIndex: 15,
              startMs: b1,
              endMs: dur,
              parallaxDepth: 1.05,
              shadow: createDefaultShadow(true),
              illustrationConfig: {
                preset: illPreset,
                accentColor: style.palette.accent,
                secondaryColor: style.palette.accentSecondary,
                cutoutBorder: style.cutoutBorders,
              },
            }),
            'pop',
          ),
        );
      }

      // Beat 2: Verification Checklist / Operational Stages Panel
      const items = plan.checklistItems?.length
        ? plan.checklistItems.slice(0, 4)
        : [
            { text: events[0]?.label || 'Stage 1 Initialized', status: 'done' as const },
            { text: events[1]?.label || 'Verification & Routing', status: 'done' as const },
            { text: events[2]?.label || 'Outcome Confirmed', status: 'done' as const },
          ];
      layers.push(
        applyMotionPresetToLayer(
          makeBaseLayer({
            id: uid(`s${sceneIdx}-checklist`, 48),
            name: 'Operational Stages',
            kind: 'gauge',
            x: isWide ? W * 0.68 : W * 0.5,
            y: isWide ? Math.round(H * 0.64) : Math.round(H * 0.71),
            width: isWide ? Math.round(W * 0.44) : Math.round(W * 0.84),
            height: isWide ? Math.round(H * 0.32) : Math.round(H * 0.19),
            zIndex: 18,
            startMs: b2,
            endMs: dur,
            color: textPrimary,
            backgroundColor: cardBg,
            borderColor: cardBorder,
            borderWidth: 1.5,
            shadow: createDefaultShadow(true),
            parallaxDepth: 1.1,
            gaugeConfig: {
              variant: 'checklist',
              label: (plan.kicker || 'PROCESS CHECKLIST').slice(0, 26),
              checklistItems: items,
              accentColor: style.palette.accent,
              dangerColor: style.palette.danger,
            },
          }),
          'slide',
        ),
      );
      break;
    }

    case 'data-telemetry': {
      // Beat 0: Animated Counter inside Dashed Focal Ring (zero overlap with editorial-top title!)
      const hasChart = Boolean(plan.chartData && plan.chartData.length >= 2);
      const hasStrata = Boolean(plan.cutawayStrata && plan.cutawayStrata.length >= 2);
      const chartData = hasChart
        ? plan.chartData!.map((d, i) => ({
            label: wordSafeClip(d.label, 14),
            value: d.value,
            color: d.color || (i % 2 === 0 ? style.palette.accent : style.palette.accentSecondary),
          }))
        : [
            { label: 'Surface', value: 18, color: style.palette.accentSecondary },
            { label: 'Mid-Zone', value: 46, color: style.palette.accent },
            { label: 'Deep Zone', value: 74, color: style.palette.accentSecondary },
            { label: 'Peak', value: Math.max(85, Math.min(100, Math.round(plan.metricTo ?? 94))), color: style.palette.accent },
          ];

      const counterX = isWide ? W * 0.24 : W * 0.5;
      const counterY = isWide ? Math.round(H * 0.49) : Math.round(H * 0.34);
      layers.push(
        makeBaseLayer({
          id: uid(`s${sceneIdx}-counter`, 52),
          name: 'Hero Metric Counter',
          kind: 'counter',
          x: counterX,
          y: counterY,
          width: isWide ? Math.round(W * 0.30) : Math.round(W * 0.70),
          height: isWide ? Math.round(H * 0.38) : Math.round(H * 0.19),
          zIndex: 16,
          color: textPrimary,
          parallaxDepth: 1.04,
          endMs: dur,
          tracks: [
            mkTrack('revealProgress', [
              mkKf(120, 0, 'ease-out'),
              mkKf(b2, 1, 'ease-out'),
            ]),
          ],
          counterConfig: {
            from: plan.metricFrom ?? 0,
            to: plan.metricTo ?? chartData[chartData.length - 1]?.value ?? 92,
            suffix: plan.metricUnit ? ` ${plan.metricUnit.trim()}` : '%',
            decimals: Math.abs((plan.metricTo ?? 0) - (plan.metricFrom ?? 0)) < 10 ? 1 : 0,
            subtitle: wordSafeClip(plan.metricLabel || plan.kicker || 'KEY INDICATOR', 26),
            fontSize: isWide ? 62 : 56,
            ringColor: style.palette.accent,
            dashedRing: true,
          },
        }),
      );

      // Beat 1: Honor cutawayStrata (depth/chamber cutaway!) when Gemini specifies strata instead of fake bar chart!
      if (hasStrata && !hasChart) {
        layers.push(
          makeBaseLayer({
            id: uid(`s${sceneIdx}-tele-strata`, 53),
            name: 'Depth & Telemetry Cutaway',
            kind: 'cutaway',
            x: isWide ? W * 0.65 : W * 0.5,
            y: isWide ? Math.round(H * 0.52) : Math.round(H * 0.585),
            width: isWide ? Math.round(W * 0.46) : Math.round(W * 0.86),
            height: isWide ? Math.round(H * 0.44) : Math.round(H * 0.235),
            zIndex: 15,
            startMs: b1,
            endMs: dur,
            shadow: createDefaultShadow(true),
            parallaxDepth: 1.0,
            tracks: [
              mkTrack('revealProgress', [
                mkKf(b1, 0.12, 'ease-out'),
                mkKf(b2, 0.68, 'ease-in-out'),
                mkKf(Math.min(dur - 300, b3 + 900), 1, 'ease-out'),
              ]),
            ],
            cutawayConfig: {
              title: wordSafeClip(plan.metricLabel || plan.title, 34),
              subtitle: 'DEPTH PROFILE & LIVE TELEMETRY',
              frameStyle: 'terrain-slice',
              strata: plan.cutawayStrata!,
              highlightIndex: plan.cutawayStrata!.length - 1,
              fluidLevel: plan.fluidLevel,
              fluidColor: 'rgba(14, 165, 233, 0.28)',
              revealAxis: 'top-to-bottom',
            },
          }),
        );
      } else {
        // Beat 1: Animated Bar / Line Chart sweeping up on right (16:9) or lower-mid (9:16)
        layers.push(
          makeBaseLayer({
            id: uid(`s${sceneIdx}-chart`, 53),
            name: 'Animated Data Chart',
            kind: 'chart',
            x: isWide ? W * 0.66 : W * 0.5,
            y: isWide ? Math.round(H * 0.52) : Math.round(H * 0.59),
            width: isWide ? Math.round(W * 0.46) : Math.round(W * 0.86),
            height: isWide ? Math.round(H * 0.44) : Math.round(H * 0.23),
            zIndex: 15,
            startMs: b1,
            endMs: dur,
            color: textPrimary,
            backgroundColor: cardBg,
            borderColor: cardBorder,
            borderWidth: 1.5,
            shadow: createDefaultShadow(true),
            parallaxDepth: 1.0,
            tracks: [
              mkTrack('revealProgress', [
                mkKf(b1, 0.05, 'ease-out'),
                mkKf(Math.min(dur - 300, b3), 1, 'ease-out'),
              ]),
            ],
            chartConfig: {
              chartType: sceneIdx % 2 === 0 ? 'bar' : 'line',
              title: wordSafeClip(plan.metricLabel || plan.title, 30),
              data: chartData,
              showValues: true,
              unit: plan.metricUnit || '%',
            },
          }),
        );
      }

      // Beat 2 / Beat 3: Escalating operational payoff card (keeps final 4-5s of telemetry scenes visually dynamic!)
      layers.push(
        applyMotionPresetToLayer(
          makeBaseLayer({
            id: uid(`s${sceneIdx}-tele-payoff`, 54),
            name: 'Telemetry Mechanism Payoff',
            kind: 'shape',
            x: isWide ? counterX : W * 0.5,
            y: isWide ? Math.round(H * 0.745) : Math.round(H * 0.765),
            width: isWide ? Math.round(W * 0.30) : Math.round(W * 0.84),
            height: isWide ? 68 : 54,
            zIndex: 22,
            startMs: b3,
            endMs: dur,
            color: textPrimary,
            backgroundColor: cardBg,
            borderColor: style.palette.accent,
            borderWidth: 2,
            borderRadius: 10,
            shadow: createDefaultShadow(true),
            parallaxDepth: 1.12,
            shapeConfig: {
              shapeType: 'lower-third',
              label: wordSafeClip(beats[beats.length - 1]?.onScreenText || 'SYSTEM VERIFIED', 24),
              sublabel: wordSafeClip(beats[beats.length - 1]?.subjectFocus || plan.captionText, 42),
              accentColor: style.palette.accent,
            },
          }),
          'slide',
        ),
      );
      break;
    }

    case 'cinematic-finale':
    case 'hero-hook':
    default: {
      // High-impact cinematic opening hook or closing payoff — honors globe-3d, counters, and zero-overlap framing!
      const isOpening = plan.archetype === 'hero-hook';
      const wantsHeroGlobe = threeVisual === 'globe-3d' || plan.use3DVisual === 'globe-3d';
      const hasHeroMetric = plan.metricTo !== undefined;
      const heroX = isWide
        ? (wantsHeroGlobe && hasHeroMetric ? Math.round(W * 0.34) : titlePlacement === 'integrated-left' ? W * 0.66 : W * 0.36)
        : W * 0.5;
      const heroY = isWide ? Math.round(H * 0.51) : Math.round(H * 0.44);

      const hasCorridorPrimarySubject = (plan.requiredSubjects ?? []).some(
        subject =>
          subject.role === 'primary' &&
          (subject.behavior === 'braking-wave' ||
            subject.behavior === 'convoy-flow' ||
            subject.behavior === 'smooth-flow' ||
            subject.behavior === 'move-forward'),
      );

      if (hasCorridorPrimarySubject) {
        // Corridor primary subjects are staged cleanly on the grounded road deck below in Step 5c,
        // avoiding generic documentary dossier cards that hide the real moving vehicles.
      } else if (style.id === 'paper-cutout-documentary' || style.id === 'archival-aerial-doc') {
        // Framed archival evidence card + animated cutout prop entering on Beat 1
        layers.push(
          applyMotionPresetToLayer(
            makeBaseLayer({
              id: uid(`s${sceneIdx}-hero-ev`, 60),
              name: 'Hero Archival Frame',
              kind: 'evidence-card',
              x: isWide ? W * 0.34 : W * 0.5,
              y: heroY,
              width: isWide ? Math.round(W * 0.36) : Math.round(W * 0.74),
              height: isWide ? Math.round(H * 0.46) : Math.round(H * 0.29),
              rotation: isOpening ? -2.4 : 1.8,
              zIndex: 15,
              shadow: createDefaultShadow(true),
              endMs: dur,
              parallaxDepth: 1.04,
              evidenceConfig: {
                title: wordSafeClip(plan.title, 28).toUpperCase(),
                subtitle: wordSafeClip(isOpening ? storyboard.hook : plan.captionText, 58),
                pinColor: style.palette.accent,
                tapeAngle: isOpening ? 14 : -12,
                showRedCircle: true,
                illustrationPreset: illPreset,
              },
            }),
            'pop',
          ),
        );

        // Beat 1: Secondary documentary dossier/artifact slides in upper-right cleanly above takeaway callout
        layers.push(
          applyMotionPresetToLayer(
            makeBaseLayer({
              id: uid(`s${sceneIdx}-hero-prop`, 61),
              name: `Secondary Cutout · ${illPreset}`,
              kind: 'illustration',
              x: isWide ? W * 0.73 : W * 0.3,
              y: isWide ? Math.round(H * 0.38) : Math.round(H * 0.65),
              width: isWide ? Math.round(W * 0.22) : Math.round(W * 0.32),
              height: isWide ? Math.round(H * 0.25) : Math.round(H * 0.13),
              rotation: 5,
              zIndex: 19,
              startMs: b1,
              endMs: dur,
              parallaxDepth: 1.16,
              shadow: createDefaultShadow(true),
              secondaryMotion: { type: 'float', amplitude: 4, speed: 0.8 },
              illustrationConfig: {
                preset: illPreset === 'document-dossier' ? 'archive-photo' : 'document-dossier',
                accentColor: style.palette.accent,
                secondaryColor: style.palette.accentSecondary,
                cutoutBorder: true,
              },
            }),
            'slide',
          ),
        );
      } else if (wantsHeroGlobe && !cleanSvg) {
        // Real 3D orbital globe centerpiece (honors Gemini use3DVisual: 'globe-3d'!)
        const geo = inferMapGeoContext(plan, contextText, style);
        layers.push(
          makeBaseLayer({
            id: uid(`s${sceneIdx}-hero-globe`, 62),
            name: 'Hero 3D Earth Globe',
            kind: 'map-3d',
            x: heroX,
            y: isWide ? Math.round(H * 0.52) : Math.round(H * 0.415),
            width: isWide ? Math.round(W * 0.46) : Math.round(W * 0.82),
            height: isWide ? Math.round(H * 0.54) : Math.round(H * 0.30),
            zIndex: 14,
            borderRadius: 18,
            borderColor: 'rgba(148, 163, 184, 0.24)',
            borderWidth: 1,
            shadow: createDefaultShadow(true),
            endMs: dur,
            parallaxDepth: 0.96,
            tracks: [
              mkTrack('pathProgress', [
                mkKf(0, 0.08, 'ease-out'),
                mkKf(b1, 0.48, 'ease-in-out'),
                mkKf(b2, 0.88, 'ease-in-out'),
                mkKf(Math.round(dur * 0.94), 1, 'ease-out'),
              ]),
            ],
            mapConfig: {
              style: 'globe-3d',
              region: geo.region,
              highlightCountries: geo.highlights,
              routes: geo.routes,
              pins: geo.pins,
              showGrid: true,
            },
          }),
        );
      } else if (threeVisual && threeVisual !== 'globe-3d' && !cleanSvg) {
        // Real 3D PBR focal centerpiece (medical-molecule, orbital-satellite, architectural-monument, industrial-turbine, etc.)
        layers.push(
          applyMotionPresetToLayer(
            makeBaseLayer({
              id: uid(`s${sceneIdx}-hero-3d`, 62),
              name: `Hero 3D Centerpiece · ${threeVisual}`,
              kind: 'object-3d',
              x: heroX,
              y: heroY,
              width: isWide ? Math.round(W * 0.42) : Math.round(W * 0.72),
              height: isWide ? Math.round(H * 0.48) : Math.round(H * 0.30),
              zIndex: 15,
              endMs: dur,
              color: style.palette.accent,
              parallaxDepth: 1.06,
              threeConfig: {
                primitive: threeVisual,
                ...(productionLightingPreset ? { lightingPreset: productionLightingPreset } : {}),
                accentColor: style.palette.accentSecondary,
                spinSpeed: 0.7,
                metalness: 0.7,
                roughness: 0.25,
                animationBehaviors: getThreeAnimationBehaviors(0),
                animationSeed: sceneIdx + 1,
              },
            }),
            'zoom',
          ),
        );
      } else if (!cleanSvg) {
        // Bold procedural editorial centerpiece
        layers.push(
          applyMotionPresetToLayer(
            makeBaseLayer({
              id: uid(`s${sceneIdx}-hero-ill`, 63),
              name: `Hero Focal Visual · ${illPreset}`,
              kind: 'illustration',
              x: heroX,
              y: heroY,
              width: isWide ? Math.round(W * 0.36) : Math.round(W * 0.64),
              height: isWide ? Math.round(H * 0.42) : Math.round(H * 0.27),
              zIndex: 15,
              endMs: dur,
              parallaxDepth: 1.04,
              shadow: createDefaultShadow(true),
              secondaryMotion: { type: 'float', amplitude: 6, speed: 0.75 },
              illustrationConfig: {
                preset: illPreset,
                accentColor: style.palette.accent,
                secondaryColor: style.palette.accentSecondary,
                cutoutBorder: style.cutoutBorders,
                label: plan.kicker?.slice(0, 18),
              },
            }),
            'zoom',
          ),
        );
      }

      // Beat 1: Hero Metric Counter when Gemini specifies a headline stat (e.g., 0% -> 98% Subsea Traffic!)
      if (hasHeroMetric) {
        layers.push(
          makeBaseLayer({
            id: uid(`s${sceneIdx}-hero-counter`, 635),
            name: 'Hero Stat Counter',
            kind: 'counter',
            x: isWide ? Math.round(W * 0.72) : Math.round(W * 0.33),
            y: isWide ? Math.round(H * 0.42) : Math.round(H * 0.65),
            width: isWide ? Math.round(W * 0.24) : Math.round(W * 0.46),
            height: isWide ? Math.round(H * 0.30) : Math.round(H * 0.145),
            zIndex: 19,
            startMs: b1,
            endMs: dur,
            color: textPrimary,
            parallaxDepth: 1.08,
            tracks: [
              mkTrack('revealProgress', [
                mkKf(b1, 0, 'ease-out'),
                mkKf(Math.min(dur - 300, b2 + 1200), 1, 'ease-out'),
              ]),
            ],
            counterConfig: {
              from: plan.metricFrom ?? 0,
              to: plan.metricTo!,
              suffix: plan.metricUnit ?? '%',
              decimals: Math.abs((plan.metricTo ?? 0) - (plan.metricFrom ?? 0)) < 10 ? 1 : 0,
              subtitle: wordSafeClip(plan.metricLabel || 'GLOBAL SHARE', 24),
              fontSize: isWide ? 56 : 44,
              ringColor: style.palette.accent,
              dashedRing: true,
            },
          }),
        );
      }

      // Beat 2: Insight / Takeaway Callout cleanly positioned with ZERO overlap with avatar or hero!
      const showHeroChar = Boolean(bibleChar && style.characterStyle !== 'documentary-silhouette');
      const heroCalloutW = isWide ? Math.round(W * (showHeroChar ? 0.28 : 0.32)) : Math.round(W * 0.84);
      const heroCalloutX = isWide
        ? (showHeroChar ? Math.round(W * 0.69) : Math.round(W * 0.74))
        : W * 0.5;
      const heroCalloutY = isWide ? Math.round(H * 0.705) : Math.round(H * 0.765);
      layers.push(
        applyMotionPresetToLayer(
          makeBaseLayer({
            id: uid(`s${sceneIdx}-hero-callout`, 64),
            name: isOpening ? 'Hook Proof Callout' : 'Closing Takeaway Callout',
            kind: 'shape',
            x: heroCalloutX,
            y: heroCalloutY,
            width: heroCalloutW,
            height: isWide ? 74 : 62,
            zIndex: 23,
            startMs: b2,
            endMs: dur,
            color: textPrimary,
            backgroundColor: cardBg,
            borderColor: style.palette.accent,
            borderWidth: 2,
            borderRadius: 12,
            shadow: createDefaultShadow(true),
            parallaxDepth: 1.15,
            shapeConfig: {
              shapeType: 'lower-third',
              label: wordSafeClip(plan.metricLabel || (isOpening ? 'THE REALITY' : 'THE TAKEAWAY'), 28),
              sublabel: wordSafeClip(
                isOpening
                  ? plan.comparisonCards?.[1]?.detail ||
                      beats[2]?.captionChunk ||
                      (storyboard.hook.includes('—') ? storyboard.hook.split('—').slice(1).join(' ').trim() : storyboard.hook)
                  : plan.captionText,
                46,
              ),
              accentColor: style.palette.accent,
            },
          }),
          'slide',
        ),
      );

      // Character cameo enters on Beat 1 in its OWN dedicated non-overlapping corner!
      if (showHeroChar && bibleChar) {
        pushBeatEvolvingCharacter(layers, {
          sceneIdx,
          beats: beats.slice(1),
          dur,
          x: isWide ? Math.round(W * 0.905) : Math.round(W * 0.78),
          y: isWide ? Math.round(H * 0.53) : Math.round(H * 0.64),
          width: isWide ? 118 : 112,
          height: isWide ? 150 : 138,
          zIndex: 25,
          bibleChar,
          style,
          basePose: isOpening ? 'inspect' : 'present',
          baseExpr: isOpening ? 'curious' : 'happy',
          flipX: true,
          idSeed: 66,
        });
      }
      break;
    }
  }

  // 5c. Grounded Multi-Subject Corridor Simulation & Required-Subject Enforcement
  const corridorSubject = (plan.requiredSubjects ?? []).find(
    subject =>
      subject.role === 'primary' &&
      (subject.behavior === 'braking-wave' ||
        subject.behavior === 'convoy-flow' ||
        subject.behavior === 'smooth-flow' ||
        subject.behavior === 'move-forward'),
  );
  if (corridorSubject) {
    const semRes = resolveSemanticMotionAsset(corridorSubject.preferredAssetId || corridorSubject.semanticConcept, {
      domain: '2d',
      excludeIds: plan.visualAcceptance?.forbiddenAssetIds,
    });
    const corridorPreset = (semRes.resolvedId || 'vehicle-car') as MotionIllustrationPreset;
    const isCompactBand =
      plan.archetype === 'data-telemetry' ||
      plan.archetype === 'comparison-split' ||
      Boolean(plan.checklistItems?.length);
    const carCount = Math.max(
      3,
      Math.min(isVertical ? 4 : 5, corridorSubject.count ?? (isVertical ? 4 : 5)),
    );

    // Clear competing abstract evidence cards, redundant single static illustrations, and generic dossiers
    for (let li = layers.length - 1; li >= 0; li -= 1) {
      const candidate = layers[li];
      const isCompetingVisual =
        (candidate.kind === 'evidence-card' && !plan.comparisonCards?.length) ||
        (candidate.kind === 'illustration' && candidate.subjectId !== corridorSubject.id) ||
        (candidate.kind === 'timeline-ribbon' && !plan.timelineEvents?.length);
      if (isCompetingVisual) {
        layers.splice(li, 1);
      }
    }

    const carW = isVertical
      ? Math.round(W * (isCompactBand ? 0.21 : 0.24))
      : Math.round(W * (isCompactBand ? 0.13 : 0.155));
    const carH = Math.round(carW * 0.62);

    // Helper to safely move any layer (and all its y keyframes!) cleanly into the upper band above the road corridor
    const shiftLayerY = (layer: MotionLayer, targetY: number, maxH?: number) => {
      const deltaY = targetY - layer.y;
      layer.y = targetY;
      if (maxH !== undefined) {
        layer.height = Math.min(layer.height, maxH);
      }
      for (const track of layer.tracks) {
        if (track.property === 'y') {
          for (const kf of track.keyframes) {
            if (typeof kf.value === 'number') kf.value = Math.round(kf.value + deltaY);
          }
        }
      }
    };

    // Reposition upper-stage checklists/comparison/charts/evidence cards cleanly above the grounded road corridor
    const roadTopClearanceY = Math.round(roadStageBaselineY - carH * (isCompactBand ? 1.05 : 1.18));
    for (const layer of layers) {
      if (
        layer.kind === 'gauge' ||
        layer.kind === 'chart' ||
        layer.kind === 'counter' ||
        layer.kind === 'evidence-card' ||
        (layer.kind === 'shape' && layer.shapeConfig?.shapeType === 'callout-box')
      ) {
        const maxPanelH = isVertical ? Math.round(H * 0.21) : Math.round(H * 0.235);
        const clampedH = Math.min(layer.height, maxPanelH);
        const minTopSafeY = Math.round(H * (isVertical ? 0.24 : 0.225)) + Math.round(clampedH / 2);
        const maxBottomSafeY = roadTopClearanceY - Math.round(clampedH / 2) - 14;
        const targetCenterY = Math.max(minTopSafeY, Math.min(layer.y, maxBottomSafeY));
        if (layer.y + clampedH / 2 > roadTopClearanceY - 10 || layer.y - clampedH / 2 < Math.round(H * (isVertical ? 0.23 : 0.215))) {
          shiftLayerY(layer, targetCenterY, maxPanelH);
        }
      } else if (layer.kind === 'shape' && layer.shapeConfig?.shapeType === 'lower-third') {
        if (isVertical) {
          shiftLayerY(layer, Math.round(H * 0.775));
        } else {
          // Keep widescreen lower-third cards cleanly above the road deck & completely clear of the 16:9 subtitle band (y >= 0.77*H)
          const otherLayers = layers.filter(other => other.id !== layer.id);
          const upperRightY = Math.round(H * 0.16);
          const aboveRoadY = Math.max(Math.round(H * 0.24), roadTopClearanceY - Math.round(layer.height / 2) - 18);
          const candidates = [
            { x: Math.round(W * 0.79), y: upperRightY },
            { x: Math.round(W * 0.77), y: aboveRoadY },
            { x: Math.round(W * 0.23), y: aboveRoadY },
            { x: Math.round(W * 0.5), y: aboveRoadY },
          ];
          const chosen = pickCollisionFreeSlot(otherLayers, candidates, layer.width, layer.height, layer.startMs, layer.endMs, 0.08, {
            viewportWidth: W,
            viewportHeight: Math.round(H * 0.74),
            safeMargin: 18,
          });
          if (chosen) {
            const dx = chosen.x - layer.x;
            layer.x = chosen.x;
            for (const track of layer.tracks) {
              if (track.property === 'x') {
                for (const kf of track.keyframes) if (typeof kf.value === 'number') kf.value = Math.round(kf.value + dx);
              }
            }
            shiftLayerY(layer, chosen.y);
          } else {
            // If upper stage is already densely occupied by a counter + chart, keep the callout cleanly in top-right compact band
            const targetX = Math.round(W * 0.79);
            const dx = targetX - layer.x;
            layer.x = targetX;
            for (const track of layer.tracks) {
              if (track.property === 'x') {
                for (const kf of track.keyframes) if (typeof kf.value === 'number') kf.value = Math.round(kf.value + dx);
              }
            }
            shiftLayerY(layer, upperRightY, 64);
          }
        }
      }
    }

    const laneUpperY = Math.round(roadStageBaselineY - carH * (isCompactBand ? 0.26 : 0.38));
    const laneLowerY = Math.round(roadStageBaselineY + carH * (isCompactBand ? 0.30 : 0.40));
    const singleLaneY = Math.round(roadStageBaselineY + carH * 0.04);
    const useTwoLanes = (plan.environmentSpec?.laneCount ?? 2) >= 2 && !isCompactBand;

    const fleetColors = ['#2f6f8f', '#d97706', '#0f766e', '#6366f1', '#b45309'];
    const fleetAccents = ['#1e3a5f', '#78350f', '#134e4a', '#312e81', '#7c2d12'];
    const isBrakingWave = corridorSubject.behavior === 'braking-wave';
    const isSmoothFlow = corridorSubject.behavior === 'smooth-flow';
    const isTightMerge =
      corridorSubject.behavior === 'convoy-flow' &&
      /\b(merge|tailgat|closely|trigger|overlap)\b/i.test(contextText);

    // Position fleet from rear (left, index = carCount-1) to lead (right, index = 0)
    const spanLeft = Math.round(W * (isVertical ? 0.14 : 0.14));
    const spanRight = Math.round(W * (isVertical ? 0.84 : 0.84));
    const baseGap = (spanRight - spanLeft) / Math.max(1, carCount - 1);

    for (let cIdx = 0; cIdx < carCount; cIdx += 1) {
      // cIdx 0 is the lead vehicle on the right; higher cIdx are trailing cars to the left
      const spacingFactor = isTightMerge ? 0.72 : isSmoothFlow ? 1.0 : 0.88;
      const startX = Math.round(
        Math.max(
          carW * 0.56,
          Math.min(
            W - carW * 0.56,
            spanRight - cIdx * baseGap * spacingFactor - Math.round(W * 0.08),
          ),
        ),
      );
      const laneY = useTwoLanes
        ? isBrakingWave
          ? laneLowerY
          : cIdx % 2 === 0
            ? laneLowerY
            : laneUpperY
        : singleLaneY;

      const forwardDrift = Math.round(W * (isSmoothFlow ? 0.16 : isBrakingWave ? 0.13 : 0.14));
      const brakeStartMs = isBrakingWave
        ? Math.round(dur * (0.16 + cIdx * 0.13))
        : isTightMerge
          ? Math.round(dur * (0.24 + cIdx * 0.11))
          : isSmoothFlow && cIdx === 0
            ? Math.round(dur * 0.24)
            : undefined;
      const brakeEndMs =
        brakeStartMs !== undefined
          ? Math.min(dur - 400, brakeStartMs + Math.round(dur * (isSmoothFlow ? 0.12 : 0.26)))
          : undefined;

      // Forward-moving trajectory: every vehicle drives left -> right, while braking cars pause/compress
      // sequentially right-to-left (producing a visibly backward-travelling red compression wave!)
      const xKeyframes: MotionKeyframe[] = [];
      if (isBrakingWave && brakeStartMs !== undefined && brakeEndMs !== undefined) {
        const preX = Math.min(W - carW * 0.55, startX + Math.round(forwardDrift * 0.35));
        // Trailing cars compress more sharply (amplified reaction delay!)
        const holdDrift = Math.round(forwardDrift * Math.max(0.04, 0.16 - cIdx * 0.03));
        const brakeX = Math.min(W - carW * 0.52, preX + holdDrift);
        // Lead car accelerates away again while rear cars are still nearly stopped!
        const finalBonus = cIdx === 0 ? Math.round(forwardDrift * 0.85) : Math.round(forwardDrift * Math.max(0.18, 0.62 - cIdx * 0.12));
        const endX = Math.min(W - carW * 0.50, brakeX + finalBonus);
        xKeyframes.push(
          mkKf(0, startX, 'linear'),
          mkKf(brakeStartMs, preX, 'ease-out'),
          mkKf(brakeEndMs, brakeX, 'ease-in-out'),
          mkKf(dur, endX, 'ease-out'),
        );
      } else {
        const midX = Math.min(W - carW * 0.54, startX + Math.round(forwardDrift * 0.52));
        const endX = Math.min(W - carW * 0.50, startX + forwardDrift);
        xKeyframes.push(
          mkKf(0, startX, 'linear'),
          mkKf(Math.round(dur * 0.5), midX, 'ease-in-out'),
          mkKf(dur, endX, 'linear'),
        );
      }

      const tracks: AnimationTrack[] = [mkTrack('x', xKeyframes)];
      // In tight-merge trigger scenes, car #1 executes an abrupt lane change from upper lane into lower lane!
      if (isTightMerge && cIdx === 1) {
        const mergeFromY = Math.round(laneY - carH * 0.72);
        tracks.push(
          mkTrack('y', [
            mkKf(0, mergeFromY, 'ease-out'),
            mkKf(Math.round(dur * 0.28), mergeFromY, 'ease-in-out'),
            mkKf(Math.round(dur * 0.48), laneY, 'ease-in-out'),
            mkKf(dur, laneY, 'linear'),
          ]),
        );
      }

      layers.push(
        makeBaseLayer({
          id: uid(`s${sceneIdx}-subject-car-${cIdx}`, 220 + cIdx),
          name: `${corridorSubject.label} #${cIdx + 1}`,
          kind: 'illustration',
          subjectId: corridorSubject.id,
          x: startX,
          y: isTightMerge && cIdx === 1 ? Math.round(laneY - carH * 0.72) : laneY,
          width: carW,
          height: carH,
          zIndex: 18 + (useTwoLanes && laneY === laneLowerY ? 2 : 0) + cIdx * 0.1,
          opacity: 1,
          startMs: 0,
          endMs: dur,
          parallaxDepth: 1.0,
          tracks,
          illustrationConfig: {
            preset: corridorPreset,
            accentColor: fleetColors[cIdx % fleetColors.length],
            secondaryColor: fleetAccents[cIdx % fleetAccents.length],
            cutoutBorder: style.cutoutBorders,
            groundShadow: true,
            facing: 'right',
            visualState: isSmoothFlow ? 'cruising' : isBrakingWave && cIdx === 0 ? 'accelerating' : 'cruising',
            ...(brakeStartMs !== undefined ? { brakeLightAtMs: brakeStartMs } : {}),
            ...(brakeEndMs !== undefined ? { brakeLightEndMs: brakeEndMs } : {}),
          },
        }),
      );
    }

    // Add an unmistakable, crisp directional cue for braking-wave scenes:
    // Forward vehicle flow arrow (left -> right) + Backward crimson brake-wave propagation arrow (right -> left)
    // NOTE: Path layers use absolute composition coordinates directly in motionCanvasEngine!
    if (isBrakingWave) {
      const waveY = Math.round(roadStageBaselineY - carH * (useTwoLanes ? 1.05 : 0.88));
      const arrowW = Math.round(W * (isVertical ? 0.74 : 0.62));
      const arrowH = Math.round(H * 0.042);
      const waveLeftX = Math.round((W - arrowW) / 2);
      const waveRightX = waveLeftX + arrowW;
      const waveAmp = Math.max(10, Math.round(arrowH * 0.42));
      layers.push(
        makeBaseLayer({
          id: uid(`s${sceneIdx}-backward-wave-arrow`, 241),
          name: 'Backward Brake Shockwave Vector',
          kind: 'path',
          x: W / 2,
          y: waveY,
          width: arrowW,
          height: arrowH,
          zIndex: 23,
          startMs: Math.round(dur * 0.14),
          endMs: dur,
          opacity: 0.96,
          parallaxDepth: 1.0,
          tracks: [
            mkTrack('pathProgress', [
              mkKf(Math.round(dur * 0.14), 0, 'ease-out'),
              mkKf(Math.round(dur * 0.76), 1, 'ease-in-out'),
              mkKf(dur, 1, 'linear'),
            ]),
          ],
          pathConfig: {
            // Draws RIGHT -> LEFT right above the highway lane so the shockwave visibly travels BACKWARDS!
            points: [
              { x: waveRightX, y: waveY },
              { x: Math.round(waveLeftX + arrowW * 0.67), y: waveY - waveAmp },
              { x: Math.round(waveLeftX + arrowW * 0.33), y: waveY + waveAmp },
              { x: waveLeftX, y: waveY },
            ],
            strokeColor: '#ef4444',
            strokeWidth: isVertical ? 6 : 7,
            dashed: false,
            arrowHead: true,
            glow: true,
          },
        }),
      );

      // Crisp forward flow indicator directly beneath the road deck (LEFT -> RIGHT)
      const fwdY = Math.round(roadStageBaselineY + carH * (useTwoLanes ? 1.02 : 0.76));
      const fwdW = Math.round(arrowW * 0.76);
      const fwdLeftX = Math.round((W - fwdW) / 2);
      const fwdRightX = fwdLeftX + fwdW;
      layers.push(
        makeBaseLayer({
          id: uid(`s${sceneIdx}-forward-flow-arrow`, 242),
          name: 'Forward Vehicle Flow Vector',
          kind: 'path',
          x: W / 2,
          y: fwdY,
          width: fwdW,
          height: Math.round(arrowH * 0.6),
          zIndex: 22,
          startMs: 150,
          endMs: dur,
          opacity: 0.9,
          parallaxDepth: 1.0,
          tracks: [
            mkTrack('pathProgress', [
              mkKf(150, 0, 'ease-out'),
              mkKf(Math.round(dur * 0.45), 1, 'ease-out'),
            ]),
          ],
          pathConfig: {
            points: [
              { x: fwdLeftX, y: fwdY },
              { x: fwdRightX, y: fwdY },
            ],
            strokeColor: '#38bdf8',
            strokeWidth: isVertical ? 4 : 5,
            dashed: true,
            arrowHead: true,
            glow: false,
          },
        }),
      );
    }
  }

  // 5d. Universal Required-Subject Enforcement & Forbidden-Asset Guard (all genres)
  const forbiddenAssets = new Set(plan.visualAcceptance?.forbiddenAssetIds ?? []);
  if (forbiddenAssets.size > 0) {
    for (let li = layers.length - 1; li >= 0; li -= 1) {
      const layer = layers[li];
      const layerAssetId =
        layer.illustrationConfig?.preset ||
        layer.threeConfig?.primitive ||
        layer.evidenceConfig?.illustrationPreset;
      if (layerAssetId && forbiddenAssets.has(layerAssetId)) {
        if (layer.kind === 'evidence-card' && layer.evidenceConfig) {
          layer.evidenceConfig = {
            ...layer.evidenceConfig,
            illustrationPreset: illPreset,
          };
        } else {
          layers.splice(li, 1);
        }
      }
    }
  }

  for (let sIdx = 0; sIdx < (plan.requiredSubjects ?? []).length; sIdx += 1) {
    const reqSubject = plan.requiredSubjects![sIdx];
    if (reqSubject.role === 'environment') continue;
    const semRes = resolveSemanticMotionAsset(reqSubject.preferredAssetId || reqSubject.semanticConcept, {
      excludeIds: [...forbiddenAssets],
    });
    const resolvedId = semRes.resolvedId || reqSubject.preferredAssetId;
    const matchingLayers = layers.filter(l => {
      if (!l.visible || l.opacity < 0.2) return false;
      if (l.subjectId === reqSubject.id) return true;
      if (resolvedId && (l.illustrationConfig?.preset === resolvedId || l.threeConfig?.primitive === resolvedId || l.evidenceConfig?.illustrationPreset === resolvedId)) {
        return true;
      }
      if (l.kind === 'character' && /person|doctor|nurse|student|farmer|worker|presenter|character|driver/i.test(reqSubject.semanticConcept)) {
        return true;
      }
      return false;
    });

    if (matchingLayers.length > 0) {
      for (const m of matchingLayers) {
        if (!m.subjectId) m.subjectId = reqSubject.id;
      }
      continue;
    }

    // Subject missing from compiled layers — inject a visible, animated, collision-free primary visual!
    if (semRes.asset?.domain === '2d' && semRes.resolvedId) {
      const subjW = Math.round(W * (isVertical ? 0.34 : 0.22));
      const subjH = Math.round(subjW * 0.72);
      const slot =
        pickCollisionFreeSlot(
          layers,
          isVertical
            ? [
                { x: Math.round(W * 0.5), y: Math.round(H * 0.52) },
                { x: Math.round(W * 0.5), y: Math.round(H * 0.64) },
                { x: Math.round(W * 0.74), y: Math.round(H * 0.58) },
              ]
            : [
                { x: Math.round(W * 0.5), y: Math.round(H * 0.56) },
                { x: Math.round(W * 0.74), y: Math.round(H * 0.56) },
                { x: Math.round(W * 0.26), y: Math.round(H * 0.56) },
              ],
          subjW,
          subjH,
          0,
          dur,
          0,
          { viewportWidth: W, viewportHeight: H, safeMargin: 24 },
        ) ?? { x: Math.round(W * 0.5), y: Math.round(H * 0.56) };

      layers.push(
        applyMotionPresetToLayer(
          makeBaseLayer({
            id: uid(`s${sceneIdx}-req-subj-${sIdx}`, 250 + sIdx),
            name: `Required Subject · ${reqSubject.label}`,
            kind: 'illustration',
            subjectId: reqSubject.id,
            x: slot.x,
            y: slot.y,
            width: subjW,
            height: subjH,
            zIndex: 21,
            startMs: 0,
            endMs: dur,
            opacity: 1,
            parallaxDepth: 1.06,
            shadow: createDefaultShadow(true),
            tracks: reqSubject.mustAnimate
              ? [
                  mkTrack('x', [
                    mkKf(0, Math.max(subjW * 0.55, slot.x - Math.round(W * 0.04)), 'ease-out'),
                    mkKf(dur, Math.min(W - subjW * 0.55, slot.x + Math.round(W * 0.04)), 'ease-in-out'),
                  ]),
                ]
              : [],
            illustrationConfig: {
              preset: semRes.resolvedId as MotionIllustrationPreset,
              accentColor: style.palette.accent,
              secondaryColor: style.palette.accentSecondary,
              cutoutBorder: style.cutoutBorders,
              groundShadow: true,
              facing: 'right',
            },
          }),
          'pop',
        ),
      );
    }
  }

  // 6a. Multi-plane visual depth enrichment (atmospheric parallax particles, vector flow arc & midground visual props)
  pushVisualDepthLayers(layers, {
    sceneIdx,
    beats,
    plan,
    style,
    envPreset,
    primaryIllPreset: illPreset,
    contextText,
    lightBg,
    W,
    H,
    isVertical,
  });

  // 6b. Stretch primary progressive visuals and focal beat choreography across the full beat cadence
  choreographPrimaryVisualAcrossBeats(layers, beats, dur, W, H);

  // 7. Beat 3 Dramatic Impact Stamp (placed via rotation/anchor/time-aware collision-free slot solver!)
  let hasStampTopRight = false;
  if (plan.stampText) {
    const stampW = isWide ? 280 : 210;
    const stampH = isWide ? 64 : 52;
    const stampCandidates: Array<{ x: number; y: number }> = isWide
      ? [
          { x: Math.round(W * 0.82), y: Math.round(H * 0.135) },
          { x: Math.round(W * 0.82), y: Math.round(H * 0.755) },
          { x: Math.round(W * 0.18), y: Math.round(H * 0.755) },
          { x: Math.round(W * 0.5), y: Math.round(H * 0.755) },
        ]
      : [
          { x: Math.round(W * 0.27), y: Math.round(H * 0.705) },
          { x: Math.round(W * 0.74), y: Math.round(H * 0.735) },
          { x: Math.round(W * 0.74), y: Math.round(H * 0.215) },
          { x: Math.round(W * 0.74), y: Math.round(H * 0.088) },
        ];
    const stampSlot = pickCollisionFreeSlot(layers, stampCandidates, stampW, stampH, b3, dur, 0, {
      rotation: -6,
      viewportWidth: W,
      viewportHeight: H,
      safeMargin: 16,
    });
    if (stampSlot) {
      hasStampTopRight = isWide && stampSlot.x > W * 0.65 && stampSlot.y < H * 0.25;
      layers.push(
        applyMotionPresetToLayer(
          makeBaseLayer({
            id: uid(`s${sceneIdx}-stamp`, 72),
            name: `Stamp · ${plan.stampText}`,
            kind: 'stamp',
            x: stampSlot.x,
            y: stampSlot.y,
            width: stampW,
            height: stampH,
            rotation: -6,
            zIndex: 31,
            startMs: b3,
            endMs: dur,
            parallaxDepth: 1.22,
            stampConfig: {
              text: plan.stampText.toUpperCase(),
              inkColor: style.palette.danger,
              distressed: true,
            },
          }),
          'pop',
        ),
      );
    }
  }

  // 7b. Beat-Timed On-Screen HUD Readouts (honors Gemini's beats[].onScreenText across Beats 0..3!)
  pushBeatOnScreenCallouts(layers, {
    sceneIdx,
    beats,
    plan,
    style,
    lightBg,
    titlePlacement,
    hasStampTopRight,
    W,
    H,
    isVertical,
  });

  // 8. Beat-Timed Broadcast / Mobile-Safe Subtitles (short synced chunks, never walls of text!)
  pushBeatSubtitles(layers, {
    sceneIdx,
    beats,
    plan,
    style,
    lightBg,
    W,
    H,
    isVertical,
  });

  // 9. Visible grounding note on the final scene and every scene that presents
  // quantitative graphics. Scene-local notes let visual QA verify context at the
  // exact point where illustrative metrics/charts appear.
  const sceneHasQuantitativeGraphics = Boolean(
    plan.metricLabel?.trim() ||
    plan.chartData?.length ||
    plan.metricFrom !== undefined ||
    plan.metricTo !== undefined
  );
  if (sceneIdx === totalScenes - 1 || sceneHasQuantitativeGraphics) {
    const noteContent = storyboard.sourceAccuracyNote?.trim() || (
      sceneHasQuantitativeGraphics
        ? 'Illustrative values; source and measurement methodology were not supplied.'
        : ''
    );
    const noteFont = Math.max(14, Math.round(20 * refScale));
    const noteH = Math.max(28, Math.round(noteFont * 1.65));
    layers.push(
      makeBaseLayer({
        id: uid(`s${sceneIdx}-note`, 96),
        name: 'Illustrative Source Note',
        kind: 'text',
        x: W / 2,
        y: H - Math.ceil(H * 0.03) - Math.ceil(noteH / 2) - 8,
        width: maxContentW,
        height: noteH,
        zIndex: 46,
        color: lightBg ? '#0f172a' : '#f1f5f9',
        backgroundColor: lightBg ? 'rgba(255, 255, 255, 0.90)' : 'rgba(2, 6, 23, 0.84)',
        borderRadius: 6,
        endMs: dur,
        parallaxDepth: 0,
        textConfig: {
          content: wordSafeClip(noteContent, 86),
          fontFamily: style.typography.monoFont,
          fontSize: noteFont,
          fontWeight: 600,
          align: 'center',
          letterSpacing: 0.25,
          lineHeight: 1.2,
          revealMode: 'none',
        },
      }),
    );
  }

  // Enforce the domain-specific visual constraint at the final layer boundary.
  // Several archetype branches create illustrationConfig directly from other presets,
  // bypassing evidence-card overrides and the initial inference guard.
  if (isQrOrBarcodeScene) {
    for (const layer of layers) {
      if (layer.illustrationConfig) {
        layer.illustrationConfig = {
          ...layer.illustrationConfig,
          preset: 'radar-beacon',
        };
      }
    }
  }

  // Apply authored continuity to concrete render layers, not just QA metadata.
  for (const state of plan.continuity?.characterStates ?? []) {
    for (const layer of layers) {
      if (layer.kind !== 'character' || layer.characterConfig?.characterId !== state.characterId) continue;
      layer.characterConfig = {
        ...layer.characterConfig,
        ...(state.pose ? { pose: state.pose } : {}),
        ...(state.expression ? { expression: state.expression } : {}),
        ...(state.wardrobe ? { wardrobe: state.wardrobe } : {}),
        ...(state.identitySeed !== undefined ? { identitySeed: state.identitySeed } : {}),
        ...(state.facing ? { facing: state.facing } : {}),
      };
      if (state.position) {
        layer.x = Math.max(W * 0.08, Math.min(W * 0.92, W * (0.5 + state.position[0] * 0.25)));
        layer.y = Math.max(H * 0.08, Math.min(H * 0.92, H * (0.5 + state.position[1] * 0.25)));
        layer.parallaxDepth = Math.max(0.2, Math.min(2.5, 1 + state.position[2] * 0.25));
      }
    }
  }
  if (plan.heroObjectId) {
    for (const layer of layers) {
      if (layer.kind === 'object-3d' && !layer.groupId) layer.groupId = plan.heroObjectId;
    }
  }
  for (const state of plan.continuity?.objectStates ?? []) {
    for (const layer of layers) {
      if (layer.kind !== 'object-3d' || (layer.groupId !== state.objectId && layer.id !== state.objectId)) continue;
      if (state.position) {
        layer.x = Math.max(W * 0.08, Math.min(W * 0.92, W * (0.5 + state.position[0] * 0.25)));
        layer.y = Math.max(H * 0.08, Math.min(H * 0.92, H * (0.5 + state.position[1] * 0.25)));
        layer.parallaxDepth = Math.max(0.2, Math.min(2.5, 1 + state.position[2] * 0.25));
      }
      if (state.rotation) layer.rotation = state.rotation[2];
      if (state.scale) {
        layer.scaleX = Math.max(0.1, Math.min(4, state.scale[0]));
        layer.scaleY = Math.max(0.1, Math.min(4, state.scale[1]));
      }
      if (state.visibility) layer.visible = state.visibility === 'visible';
    }
  }

  return layers;
}

/**
 * Compiles a structured MotionAiStoryboard into a complete, 100% native, editable MotionProject v1.
 * Applies beat-driven cinematography, dual-format layout rules, sound cues, and Quality Gate validation.
 */
export function compileStoryboardToMotionProject(
  storyboard: MotionAiStoryboard,
  options: {
    projectId?: string;
    prompt?: string;
    modelUsed?: string;
    styleIntensity?: number;
    flagshipEditorialMode?: boolean;
  } = {},
): { project: MotionProject; warnings: string[] } {
  if (storyboard.sourceStoryId === 'kidney-glomerulus-realism-v1') {
    const aspectRatio = storyboard.aspectRatio === '9:16' || storyboard.height > storyboard.width ? '9:16' : '16:9';
    const rawDemo = createKidneyGlomerulusRealismProject({
      projectId: options.projectId,
      aspectRatio,
      width: storyboard.width,
      height: storyboard.height,
      fps: storyboard.fps,
    });
    const validated = validateAndNormalizeMotionProject(rawDemo);
    return {
      project: validated.project,
      warnings: [
        ...validated.warnings,
        'NIH 3D glomerulus asset (nih3d-kidney-glomerulus-ftu@2.0.0) has reviewStatus "pending" and fallbackPolicy "none"; 3D mesh rendering stays gated until approved.',
      ],
    };
  }

  if (storyboard.sourceStoryId === 'premium-headphone-realism-v1') {
    const aspectRatio = storyboard.aspectRatio === '9:16' || storyboard.height > storyboard.width ? '9:16' : '16:9';
    const rawDemo = createPremiumHeadphoneRealismProject({
      projectId: options.projectId,
      aspectRatio,
      width: storyboard.width,
      height: storyboard.height,
      fps: storyboard.fps,
    });
    return validateAndNormalizeMotionProject(rawDemo);
  }

  const flagshipDirector = storyboard.sourceStoryId
    ? getFlagshipShowcaseDirector(storyboard.sourceStoryId)
    : undefined;
  if (flagshipDirector) {
    const aspectRatio = storyboard.aspectRatio === '9:16' || storyboard.height > storyboard.width ? '9:16' : '16:9';
    const rawFlagship = flagshipDirector.buildProject({
      projectId: options.projectId,
      aspectRatio,
      width: storyboard.width,
      height: storyboard.height,
      fps: storyboard.fps,
    });
    return validateAndNormalizeMotionProject(rawFlagship);
  }

  if (options.flagshipEditorialMode || storyboard.flagshipEditorialMode) {
    const rawUniversalFlagship = compileStoryboardToFlagshipEditorialProject(storyboard, {
      projectId: options.projectId,
      prompt: options.prompt,
      modelUsed: options.modelUsed,
      styleIntensity: options.styleIntensity,
    });
    return validateAndNormalizeMotionProject(rawUniversalFlagship);
  }

  const now = new Date().toISOString();
  const style = resolveMotionStyleSpec({
    primaryStyleId: storyboard.primaryStyleId,
    secondaryStyleId: storyboard.secondaryStyleId,
    blendWeight: storyboard.blendWeight,
    customStylePrompt: storyboard.customStylePrompt,
    styleIntensity: options.styleIntensity,
  });

  const W = storyboard.width;
  const H = storyboard.height;
  const isVertical = H > W;
  const pacingProfile = storyboard.pacingProfile || storyboard.creativeVision?.pacingProfile || 'auto';

  // Resolve explicit same-location continuity before scene construction. Only inherit
  // world identity and environmental direction when the storyboard explicitly requests
  // a continuation; a new location must remain free to establish a different world.
  const resolvedScenePlans: MotionAiScenePlan[] = storyboard.scenes.map((plan, idx, plans) => {
    if (!plan.continuesLocationFromPrev || idx === 0) return plan as MotionAiScenePlan & { continuity?: MotionSceneContinuity };
    const previous = plans[idx - 1];
    return {
      ...plan,
      locationId: plan.locationId || previous.locationId,
      environmentPreset: plan.environmentPreset || previous.environmentPreset || inferEnvironmentPreset(
        previous,
        style,
        `${storyboard.title} ${storyboard.hook} ${previous.title} ${previous.visualDirection} ${previous.narration}`,
      ),
      timeOfDay: plan.timeOfDay || previous.timeOfDay,
      lightingPreset: plan.lightingPreset || previous.lightingPreset,
      particleSignature: plan.particleSignature || previous.particleSignature,
      heroObjectId: plan.heroObjectId || previous.heroObjectId,
      worldState: plan.worldState || previous.worldState,
      continuity: plan.continuity?.preserveFromPreviousScene
        ? ({
            ...previous.continuity,
            ...plan.continuity,
            characterStates: [
              ...(previous.continuity?.characterStates ?? []).filter(oldState =>
                !(plan.continuity?.characterStates ?? []).some(nextState => nextState.characterId === oldState.characterId)),
              ...(plan.continuity.characterStates ?? []),
            ],
            objectStates: [
              ...(previous.continuity?.objectStates ?? []).filter(oldState =>
                !(plan.continuity?.objectStates ?? []).some(nextState => nextState.objectId === oldState.objectId)),
              ...(plan.continuity.objectStates ?? []),
            ],
            worldStateId: plan.continuity.worldStateId || previous.continuity?.worldStateId,
            preserveFromPreviousScene: true,
          } as MotionSceneContinuity)
        : plan.continuity as MotionSceneContinuity | undefined,
    };
  });

  const scenes: MotionScene[] = resolvedScenePlans.map((plan, idx) => {
    const rawTransition =
      idx === 0
        ? 'none'
        : plan.transition && plan.transition !== 'none'
          ? plan.transition
          : style.transitions[idx % style.transitions.length] || 'fade';

    // Deliberate scene-to-scene visual contrast & Production Bible palette integration
    // (mirrors Geographic Explainer & Paper-Cutout Documentary tonal rhythm instead of 5 identical navy backdrops!)
    const biblePalette = storyboard.productionBible.palette.filter(c => /^#[0-9a-fA-F]{6}$/.test(c));
    const brightBibleAccents = biblePalette.filter(hex => {
      const r = parseInt(hex.slice(1, 3), 16) / 255;
      const g = parseInt(hex.slice(3, 5), 16) / 255;
      const b = parseInt(hex.slice(5, 7), 16) / 255;
      const lum = 0.299 * r + 0.587 * g + 0.114 * b;
      const sat = Math.max(r, g, b) - Math.min(r, g, b);
      return lum >= 0.32 && sat >= 0.18;
    });
    const accentOverride = brightBibleAccents[0] || style.palette.accent;
    const secondaryOverride = brightBibleAccents[1] || style.palette.accentSecondary;
    const baseStyleWithBible: MotionStyleSpec = {
      ...style,
      palette: {
        ...style.palette,
        accent: accentOverride,
        accentSecondary: secondaryOverride,
      },
    };

    const useDiagramCanvas =
      plan.visualModality === 'data-visualization' ||
      (plan.visualModality === 'scientific-visualization' && plan.archetype === 'cutaway-cross-section') ||
      (style.id === 'cinematic-illustrated-realism' &&
        (plan.archetype === 'comparison-split' || plan.archetype === 'data-telemetry'));
    const useEditorialEvidenceBoard =
      (plan.archetype === 'comparison-split' || plan.archetype === 'character-explainer') &&
      Boolean(plan.evidenceCards?.length);
    const useEditorialTelemetryContrast =
      plan.archetype === 'data-telemetry' && style.id !== 'minimal-object-studio' && style.id !== 'paper-cutout-documentary';
    const useOrbitalAtlasStage =
      plan.archetype === 'map-corridor' || (plan.archetype === 'hero-hook' && plan.use3DVisual === 'globe-3d');

    const sceneStyle: MotionStyleSpec = useDiagramCanvas
      ? {
          ...baseStyleWithBible,
          backgroundKind: 'clean-white',
          palette: {
            ...baseStyleWithBible.palette,
            bgPrimary: '#ffffff',
            bgSecondary: '#f1f5f9',
            textPrimary: '#0f172a',
            textMuted: '#475569',
          },
          colorGrade: 'none',
          vignette: 0.04,
          particleStyle: null,
        }
      : useEditorialEvidenceBoard
        ? {
            ...baseStyleWithBible,
            backgroundKind: 'paper',
            palette: {
              ...baseStyleWithBible.palette,
              bgPrimary: '#ede4d3',
              bgSecondary: '#d8cab2',
              textPrimary: '#1c1917',
              textMuted: '#57534e',
            },
            colorGrade: 'archival',
            vignette: 0.22,
            particleStyle: 'film-dust',
          }
        : useEditorialTelemetryContrast
          ? {
              ...baseStyleWithBible,
              backgroundKind: idx % 2 === 0 ? 'editorial-red' : 'cross-section',
              palette: {
                ...baseStyleWithBible.palette,
                bgPrimary: idx % 2 === 0 ? '#5c1420' : '#111d2e',
                bgSecondary: idx % 2 === 0 ? '#24070d' : '#060c17',
              },
              vignette: 0.34,
            }
          : useOrbitalAtlasStage
            ? {
                ...baseStyleWithBible,
                backgroundKind: 'dark-atlas',
                palette: {
                  ...baseStyleWithBible.palette,
                  bgPrimary: '#081426',
                  bgSecondary: '#030812',
                },
                vignette: 0.26,
              }
            : baseStyleWithBible;

    const beats = ensureSceneBeats(plan, idx, pacingProfile);
    const layers = buildSceneLayers(plan, beats, idx, storyboard.scenes.length, storyboard, sceneStyle, W, H);
    const camera = createDefaultCamera();
    camera.tracks = buildBeatCameraTracks(beats, plan.durationMs, isVertical, sceneStyle, idx);

    const mapSfxToCueKind = (
      sfx: NonNullable<MotionAiVisualBeat['sfxCue']>,
    ): MotionSceneSoundCue['kind'] => {
      switch (sfx) {
        case 'whoosh':
        case 'paper-flip':
          return 'whoosh';
        case 'stamp-thud':
          return 'stamp';
        case 'bass-hit':
          return 'impact';
        case 'typewriter':
          return 'click';
        case 'radar-ping':
        case 'chime':
          return 'ping';
        case 'ambient-swell':
        default:
          return 'ambience';
      }
    };

    const soundCues: MotionSceneSoundCue[] = beats
      .filter(b => b.sfxCue)
      .map(b => ({
        timeMs: b.startOffsetMs,
        kind: mapSfxToCueKind(b.sfxCue!),
        label: b.visualEvent.slice(0, 64),
      }));

    const beatNotes = beats
      .map((b, bi) => `  B${bi + 1} (${(b.startOffsetMs / 1000).toFixed(1)}s · ${b.shotType}/${b.cameraAction}): ${b.visualEvent}`)
      .join('\n');

    return {
      id: `scene-${idx + 1}-${plan.id.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 20) || 'beat'}`,
      name: plan.title.slice(0, 110),
      durationMs: Math.max(3000, Math.min(60_000, Math.round(plan.durationMs))),
      background: {
        kind: sceneStyle.backgroundKind,
        color: sceneStyle.palette.bgPrimary,
        secondaryColor: sceneStyle.palette.bgSecondary,
        grain: sceneStyle.grain,
      },
      effects: {
        colorGrade: sceneStyle.colorGrade,
        vignette: sceneStyle.vignette,
        letterbox: sceneStyle.letterbox,
        textureOverlay: sceneStyle.textureOverlay,
      },
      transition: rawTransition,
      transitionDurationMs: idx === 0 ? 0 : style.pacing === 'brisk' ? 400 : 620,
      camera: {
        ...camera,
        ...(beats.find(beat => beat.cameraProjection)?.cameraProjection
          ? {
              projection: {
                type: beats.find(beat => beat.cameraProjection)!.cameraProjection!,
                ...(beats.find(beat => beat.orthographicScale)?.orthographicScale !== undefined
                  ? { orthographicScale: beats.find(beat => beat.orthographicScale)!.orthographicScale }
                  : {}),
              },
            }
          : {}),
      },
      layers,
      soundCues,
      productionDirection: {
        ...(plan.locationId ? { locationId: plan.locationId } : {}),
        ...(typeof plan.continuesLocationFromPrev === 'boolean' ? { continuesLocationFromPrev: plan.continuesLocationFromPrev } : {}),
        ...(plan.heroObjectId ? { heroObjectId: plan.heroObjectId } : {}),
        ...(plan.lightingPreset ? { lightingPreset: plan.lightingPreset } : {}),
        ...(plan.compositionLayout ? { compositionLayout: plan.compositionLayout } : {}),
        ...(plan.particleSignature ? { particleSignature: plan.particleSignature } : {}),
        ...(plan.requiredSubjects?.length ? { requiredSubjects: plan.requiredSubjects } : {}),
        ...(plan.environmentSpec ? { environmentSpec: plan.environmentSpec } : {}),
        ...(plan.visualAcceptance ? { visualAcceptance: plan.visualAcceptance } : {}),
        ...(plan.continuity ? { continuity: plan.continuity as unknown as MotionSceneContinuity } : {}),
        ...(plan.worldState ? { worldState: plan.worldState } : {}),
        shots: beats.map((beat, beatIndex) => ({
          id: beat.id || `scene-${idx + 1}-shot-${beatIndex + 1}`,
          startMs: beat.startOffsetMs,
          durationMs: beat.durationMs,
          framing: beat.shotType,
          ...(beat.lensMm !== undefined ? { lensMm: beat.lensMm } : {}),
          ...(beat.cameraAngle ? { cameraAngle: beat.cameraAngle } : {}),
          ...(beat.cameraHeight ? { cameraHeight: beat.cameraHeight } : {}),
          movement: ({
            'push-in': 'push-in',
            'pull-out': 'pull-out',
            'pan-left': 'pan-left',
            'pan-right': 'pan-right',
            'reframe-up': 'tilt-up',
            'reframe-down': 'tilt-down',
            'punch-in': 'push-in',
            settle: 'static',
          } as const)[beat.cameraAction],
          ...(beat.movementSpeed ? { movementSpeed: beat.movementSpeed } : {}),
          ...(beat.focusTarget || beat.subjectFocus ? { focusTarget: (beat.focusTarget || beat.subjectFocus)!.slice(0, 120) } : {}),
          ...(beat.cameraProjection ? { projection: beat.cameraProjection } : {}),
          ...(beat.orthographicScale !== undefined ? { orthographicScale: beat.orthographicScale } : {}),
          ...(beat.assetInstructions?.length ? { assetInstructions: beat.assetInstructions } : {}),
        })),
      },
      notes: `Narration: ${plan.narration}\nVisual Direction: ${plan.visualDirection}\nVisual Beats:\n${beatNotes}`.slice(0, 2400),
    };
  });

  const fullScript = storyboard.scenes
    .map((s, i) => `[Scene ${i + 1}: ${s.title}]\n${s.narration}`)
    .join('\n\n');

  // Preserve narration as provider-neutral, scene-aligned timeline data. This is a
  // synthesis brief, not a fabricated audio asset or an implicit TTS provider choice.
  let narrationCursorMs = 0;
  const narrationSegments = storyboard.scenes.map((sourceScene, sceneIdx) => {
    const compiledScene = scenes[sceneIdx];
    const segment = {
      sceneId: compiledScene.id,
      startMs: narrationCursorMs,
      durationMs: compiledScene.durationMs,
      text: sourceScene.narration.trim(),
      language: storyboard.language,
    };
    narrationCursorMs += compiledScene.durationMs;
    return segment;
  });

  const rawProject: MotionProject = {
    id: options.projectId || `motion-ai-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    title: storyboard.title.slice(0, 118),
    schemaVersion: 1,
    createdAt: now,
    updatedAt: now,
    revision: 1,
    aspectRatio: storyboard.aspectRatio,
    width: W,
    height: H,
    fps: storyboard.fps,
    scenes,
    assets: [],
    audioTracks: [],
    worldStates: Array.from(new Map(
      scenes.flatMap(scene => {
        const worldState = scene.productionDirection?.worldState;
        return worldState ? [[worldState.id, worldState] as const] : [];
      }),
    ).values()),
    templateId: storyboard.sourceStoryId ? `story-${storyboard.sourceStoryId}` : 'ai-generated',
    aiMeta: {
      prompt: options.prompt,
      primaryStyleId: storyboard.primaryStyleId,
      secondaryStyleId: storyboard.secondaryStyleId,
      blendWeight: storyboard.blendWeight,
      customStylePrompt: storyboard.customStylePrompt,
      styleName: storyboard.resolvedStyleName || style.name,
      language: storyboard.language,
      narrationScript: fullScript.slice(0, 24_000),
      narrationSegments,
      sourceStoryId: storyboard.sourceStoryId,
      sourceAccuracyNote: storyboard.sourceAccuracyNote,
      modelUsed: options.modelUsed || 'native-compiler',
      generatedAt: now,
      productionBible: {
        palette: storyboard.productionBible.palette,
        lighting: storyboard.productionBible.lighting,
        cameraMotif: storyboard.productionBible.cameraMotif,
        characters: storyboard.productionBible.characters,
      },
    },
  };

  return validateAndNormalizeMotionProject(rawProject);
}

/**
 * Recompiles any storyboard cleanly for an independent target format (e.g., 9:16 portrait vs 16:9 widescreen)
 * with native cinematography, layout hierarchy, and safe export dimensions — never cropped/stretched.
 */
export function recompileStoryboardForAspectRatio(
  storyboard: MotionAiStoryboard,
  targetAspectRatio: Exclude<MotionAspectRatio, 'custom'>,
  options: {
    projectId?: string;
    prompt?: string;
    modelUsed?: string;
    styleIntensity?: number;
  } = {},
): { project: MotionProject; warnings: string[] } {
  const totalSec = Math.max(15, Math.round(storyboard.scenes.reduce((s, sc) => s + sc.durationMs, 0) / 1000));
  const dims = computeSafeExportDimensionsClient({
    durationSec: totalSec,
    aspectRatio: targetAspectRatio,
    fps: storyboard.fps,
  });
  const adapted: MotionAiStoryboard = {
    ...storyboard,
    aspectRatio: targetAspectRatio,
    width: dims.width,
    height: dims.height,
    fps: dims.fps,
  };
  return compileStoryboardToMotionProject(adapted, options);
}

/**
 * Quality & Validation Gate: validates project JSON against MotionProjectSchema,
 * enforces safe areas, strips unsafe SVG/blob URLs, and verifies export safety budget.
 */
function normalizeEasingLiteral(raw: unknown): 'linear' | 'ease-in' | 'ease-out' | 'ease-in-out' | 'cubic-bezier' | 'spring' | 'stepped' {
  if (raw === 'easeIn') return 'ease-in';
  if (raw === 'easeOut') return 'ease-out';
  if (raw === 'easeInOut') return 'ease-in-out';
  if (
    raw === 'linear' ||
    raw === 'ease-in' ||
    raw === 'ease-out' ||
    raw === 'ease-in-out' ||
    raw === 'cubic-bezier' ||
    raw === 'spring' ||
    raw === 'stepped'
  ) {
    return raw;
  }
  return 'ease-out';
}

export function validateAndNormalizeMotionProject(
  project: MotionProject,
): { project: MotionProject; warnings: string[] } {
  const warnings: string[] = [];
  const safeScenes = project.scenes.map((scene, sIdx) => {
    const dur = Math.max(500, Math.min(120_000, Math.round(scene.durationMs)));
    const safeCamTracks = (scene.camera?.tracks ?? []).map((tr, tIdx) => ({
      ...tr,
      id: tr.id || `cam-tr-${sIdx}-${tIdx}-${tr.property}`,
      keyframes: (tr.keyframes ?? []).map((kf, kIdx) => ({
        ...kf,
        id: kf.id || `cam-kf-${sIdx}-${tIdx}-${kIdx}`,
        easing: normalizeEasingLiteral(kf.easing),
      })),
    }));
    const safeLayers = scene.layers.map((layer, lIdx) => {
      const safePose =
        layer.characterConfig?.pose &&
        ['idle', 'walk', 'point', 'present', 'inspect', 'alert', 'sit', 'run', 'carry', 'collaborate', 'react', 'celebrate', 'worry', 'relieved', 'determined', 'hand-over', 'interact'].includes(layer.characterConfig.pose)
          ? layer.characterConfig.pose
          : 'present';
      const safeTracks = (layer.tracks ?? []).map((tr, tIdx) => ({
        ...tr,
        id: tr.id || `tr-${sIdx}-${lIdx}-${tIdx}-${tr.property}`,
        keyframes: (tr.keyframes ?? []).map((kf, kIdx) => ({
          ...kf,
          id: kf.id || `kf-${sIdx}-${lIdx}-${tIdx}-${kIdx}`,
          easing: normalizeEasingLiteral(kf.easing),
        })),
      }));
      const next: MotionLayer = {
        ...layer,
        startMs: Math.max(0, Math.min(dur - 100, layer.startMs)),
        endMs: Math.max(Math.min(dur, layer.startMs + 200), Math.min(dur, layer.endMs)),
        width: Math.max(1, layer.width),
        height: Math.max(1, layer.height),
        opacity: Math.max(0, Math.min(1, layer.opacity)),
        borderRadius: Math.max(0, Math.min(500, layer.borderRadius)),
        tracks: safeTracks,
        ...(layer.characterConfig ? { characterConfig: { ...layer.characterConfig, pose: safePose } } : {}),
      };
      if (next.kind === 'svg' && next.svgConfig?.svgMarkup) {
        const clean = sanitizeSvgMarkup(next.svgConfig.svgMarkup);
        if (!clean) {
          warnings.push(`Removed invalid SVG markup on layer "${next.name}".`);
          next.svgConfig = undefined;
        } else {
          next.svgConfig = { svgMarkup: clean };
        }
      }
      if (next.mediaConfig?.src?.startsWith('blob:') && !next.mediaConfig.objectKey) {
        warnings.push(`Cleared unresolvable blob URL on layer "${next.name}".`);
        next.mediaConfig = { ...next.mediaConfig, src: undefined };
      }
      return next;
    });
    return {
      ...scene,
      durationMs: dur,
      camera: { ...scene.camera, tracks: safeCamTracks },
      layers: safeLayers,
    };
  });

  const normalized: MotionProject = {
    ...project,
    scenes: safeScenes,
  };

  // Verify export pixel budget headroom (warn if > 90%)
  const totalDurationMs = normalized.scenes.reduce((sum, s) => sum + s.durationMs, 0);
  const totalFrames = Math.ceil((totalDurationMs / 1000) * normalized.fps);
  const maxPixels = 1920 * 1080 * 3600;
  const pixelRatio = (normalized.width * normalized.height * totalFrames) / maxPixels;
  if (pixelRatio > 0.9) {
    warnings.push(
      `Project export pixel load is ${Math.round(pixelRatio * 100)}% of the server ceiling; consider 720p or 24fps for faster MP4 rendering.`,
    );
  }

  const parsed = MotionProjectSchema.safeParse(normalized);
  if (!parsed.success) {
    const issueSummary = parsed.error.issues.slice(0, 3).map(i => `${i.path.join('.')}: ${i.message}`).join('; ');
    throw new Error(`MOTION_QUALITY_GATE_FAILED: ${issueSummary}`);
  }

  return { project: parsed.data as unknown as MotionProject, warnings };
}
