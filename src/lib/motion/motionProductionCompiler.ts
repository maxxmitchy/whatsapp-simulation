import { sanitizeSvgMarkup } from './motionNativePrimitives';
import { resolveMotionStyleSpec, type MotionStyleSpec } from './motionStyles';
import { applyMotionPresetToLayer } from './motionTimeline';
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
  type MotionProject,
  type MotionScene,
  type MotionSceneSoundCue,
  type MotionThreePrimitive,
  type MotionTrackProperty,
} from './motionTypes';
import {
  computeSafeExportDimensionsClient,
  type MotionAiScenePlan,
  type MotionAiStoryboard,
  type MotionAiVisualBeat,
  type MotionPacingProfile,
} from './motionAiTypes';

let kfCounter = 0;
function uid(prefix: string, idx: number): string {
  return `${prefix}-${idx}-${Math.random().toString(36).slice(2, 6)}`;
}

function mkKf(timeMs: number, value: number | string | boolean, easing: MotionEasingType): MotionKeyframe {
  kfCounter += 1;
  return { id: `kf-${kfCounter}`, timeMs, value, easing };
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
  const source = (caption.trim().length >= 36 ? caption : narration || caption).replace(/\s+/g, ' ').trim();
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
    return Array.from({ length: beatCount }, () => source.slice(0, 92));
  }
  const perBeat = Math.max(4, Math.ceil(words.length / beatCount));
  const chunks: string[] = [];
  for (let i = 0; i < beatCount; i += 1) {
    const slice = words.slice(i * perBeat, (i + 1) * perBeat);
    if (slice.length) {
      chunks.push(slice.join(' ').slice(0, 92));
    } else {
      chunks.push(chunks[chunks.length - 1] || source.slice(0, 92));
    }
  }
  return chunks;
}

/**
 * Ensures every scene has 3–5 timed visual beats spaced every ~1.8s–3.8s so no scene ever stalls as a static slide.
 */
export function ensureSceneBeats(
  plan: MotionAiScenePlan,
  sceneIdx: number,
  pacingProfile: MotionPacingProfile = 'auto',
): MotionAiVisualBeat[] {
  const dur = Math.max(3000, plan.durationMs);
  if (plan.beats && plan.beats.length >= 2) {
    const sorted = [...plan.beats].sort((a, b) => a.startOffsetMs - b.startOffsetMs);
    // Guarantee coverage if final beat leaves > 4200ms tail gap
    const last = sorted[sorted.length - 1];
    if (dur - last.startOffsetMs > 4400 && !last.holdJustification) {
      const extraStart = Math.min(dur - 1800, last.startOffsetMs + Math.round((dur - last.startOffsetMs) * 0.55));
      sorted.push({
        id: `${plan.id}-b${sorted.length + 1}`,
        startOffsetMs: extraStart,
        durationMs: Math.max(1200, dur - extraStart),
        purpose: 'payoff',
        shotType: 'close-up',
        cameraAction: 'punch-in',
        visualEvent: 'Final visual payoff and key takeaway highlight',
        subjectFocus: plan.title,
        sfxCue: 'chime',
      });
    }
    return sorted;
  }

  const targetBeatLen =
    pacingProfile === 'fast-explainer'
      ? 2300
      : pacingProfile === 'cinematic-documentary' || pacingProfile === 'historical-reconstruction'
        ? 3200
        : 2800;

  const beatCount = Math.max(3, Math.min(5, Math.round(dur / targetBeatLen)));
  const chunks = splitCaptionIntoBeatChunks(plan.captionText, plan.narration, beatCount);
  const purposes: MotionAiVisualBeat['purpose'][] = ['establish', 'escalate', 'reveal', 'detail', 'payoff'];
  const shotMatrix: MotionAiVisualBeat['shotType'][] = ['wide', 'medium', 'insert', 'close-up', 'medium'];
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
      captionChunk: chunks[i],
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

  let curZoom = sceneIdx % 2 === 0 ? 1.0 : 1.04;
  let curX = 0;
  let curY = 0;
  let curPosX = 0;
  let curPosZ = 8;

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

    zoomTrack.keyframes.push({ id: uid(`kf-z-${sceneIdx}`, idx), timeMs: t, value: Number(curZoom.toFixed(3)), easing });
    xTrack.keyframes.push({ id: uid(`kf-x-${sceneIdx}`, idx), timeMs: t, value: Math.round(curX), easing });
    yTrack.keyframes.push({ id: uid(`kf-y-${sceneIdx}`, idx), timeMs: t, value: Math.round(curY), easing });
    posXTrack.keyframes.push({ id: uid(`kf-px-${sceneIdx}`, idx), timeMs: t, value: Number(curPosX.toFixed(2)), easing });
    posZTrack.keyframes.push({ id: uid(`kf-pz-${sceneIdx}`, idx), timeMs: t, value: Number(curPosZ.toFixed(2)), easing });
  });

  // Smooth closing landing keyframe
  const endIdx = beats.length;
  zoomTrack.keyframes.push({ id: uid(`kf-z-${sceneIdx}`, endIdx), timeMs: durationMs, value: Number(Math.min(1.14, curZoom + 0.025).toFixed(3)), easing: 'ease-out' });
  xTrack.keyframes.push({ id: uid(`kf-x-${sceneIdx}`, endIdx), timeMs: durationMs, value: Math.round(curX * 0.65), easing: 'ease-out' });
  yTrack.keyframes.push({ id: uid(`kf-y-${sceneIdx}`, endIdx), timeMs: durationMs, value: Math.round(curY * 0.65), easing: 'ease-out' });
  posXTrack.keyframes.push({ id: uid(`kf-px-${sceneIdx}`, endIdx), timeMs: durationMs, value: Number((curPosX * 0.7).toFixed(2)), easing: 'ease-out' });
  posZTrack.keyframes.push({ id: uid(`kf-pz-${sceneIdx}`, endIdx), timeMs: durationMs, value: Number(Math.max(5.8, curPosZ - 0.35).toFixed(2)), easing: 'ease-out' });

  return [zoomTrack, xTrack, yTrack, posXTrack, posZTrack];
}

function inferEnvironmentPreset(
  plan: MotionAiScenePlan,
  style: MotionStyleSpec,
  contextText: string,
): MotionEnvironmentPreset {
  if (plan.environmentPreset) return plan.environmentPreset;
  const t = contextText.toLowerCase();
  if (/alpine|mountain|tunnel|peak|valley|glacier|railway|ridge/.test(t)) return 'mountain-valley';
  if (/subsea|ocean|sea|coast|port|harbor|harbour|cable|ship|maritime|island|water|flood|rain/.test(t)) return 'coastal-horizon';
  if (/cell|mrna|molecul|receptor|immune|microscop|virus|enzyme|protein|neuron|brain|synapse/.test(t)) return 'microscopic-field';
  if (/pharmac|medic|clinic|hospital|lab|diagnos|prescription|dosage|health|patient|batch/.test(t)) return 'clinical-lab';
  if (/orbit|gps|satellit|space|telemetry|rocket|atmosphere/.test(t)) return 'orbital-space';
  if (/parliament|senate|court|constitution|election|civic|judge|law|govern|politic|treaty/.test(t)) return 'chamber-hall';
  if (/electric|grid|power|turbine|solar|factory|barcode|retail|warehouse|energy|biogas|tank|server/.test(t)) return 'industrial-grid';
  if (/storm|lightning|hijack|black box|crash|night|noir|phish|cyber|hack|alert|warning/.test(t)) return 'night-storm';
  if (/archive|dossier|19\d\d|18\d\d|history|expedition|newspaper|case file|evidence|investigat/.test(t)) return 'archival-desk';
  if (/street|traffic|city|urban|downtown|storefront|commute|highway/.test(t)) return 'city-skyline';
  if (style.id === 'minimal-object-studio') return 'studio-cyclorama';
  if (style.id === 'paper-cutout-documentary' || style.id === 'archival-aerial-doc') return 'archival-desk';
  if (style.id === 'atmospheric-documentary') return 'historical-town';
  return 'city-skyline';
}

function inferIllustrationPreset(plan: MotionAiScenePlan, contextText: string): MotionIllustrationPreset {
  if (plan.illustrationPreset) return plan.illustrationPreset;
  const t = contextText.toLowerCase();
  if (/pharmac|medic|capsule|tablet|dose|mrna|drug|prescription/.test(t)) return 'medical-capsule';
  if (/lab|microscop|cell|immune|diagnos|test|sample/.test(t)) return 'microscope';
  if (/brain|face|neural|memory|pattern|network|packet|encrypt/.test(t)) return 'neural-network';
  if (/gps|satellit|orbit|signal|space/.test(t)) return 'satellite-orbit';
  if (/ship|subsea|cable|cargo|ocean|maritime|port|vessel/.test(t)) return 'vessel-silhouette';
  if (/chip|silicon|wafer|semiconductor|qr|barcode|circuit/.test(t)) return 'wafer-chip';
  if (/plane|aircraft|flight|jet|wing|aerodynam|runway/.test(t)) return 'jet-727';
  if (/tower|airport|radar|beacon|broadcast|radio|wifi/.test(t)) return 'radio-tower';
  if (/parliament|capitol|congress|govern|civic|state|ministry/.test(t)) return 'parliament-dome';
  if (/fair|rule|review|audit|judge|court|law|integrity|verify/.test(t)) return 'gavel-scales';
  if (/cash|price|cost|money|bank|market|econom/.test(t)) return 'cash-stack';
  if (/storm|rain|flood|weather|cloud|wind/.test(t)) return 'storm-cloud';
  if (/archive|history|19\d\d|tunnel|railway|dossier|evidence|case/.test(t)) return 'document-dossier';
  return 'archive-photo';
}

function infer3DVisual(
  plan: MotionAiScenePlan,
  contextText: string,
  sceneIdx: number,
): MotionThreePrimitive | 'globe-3d' | null {
  if (plan.use3DVisual === 'none') return null;
  if (plan.use3DVisual) return plan.use3DVisual;
  const t = contextText.toLowerCase();
  if (plan.archetype === 'map-corridor' && (/global|world|continent|subsea|transatlantic|ocean|corridor|trade/.test(t) || sceneIdx % 2 === 1)) {
    return 'globe-3d';
  }
  if (/mrna|molecul|protein|immune|cell|medicine|biolog|chemical|receptor/.test(t)) return 'medical-molecule';
  if (/satellit|gps|orbit|space|beacon|telemetry/.test(t)) return 'orbital-satellite';
  if (/turbine|power|electric|grid|solar|energy|engine|jet|aero|biogas/.test(t)) return 'industrial-turbine';
  if (/parliament|monument|bridge|tunnel|railway|history|19\d\d|archive|civic/.test(t)) return 'architectural-monument';
  if (/chip|silicon|wafer|processor|qr|barcode/.test(t)) return 'silicon-wafer';
  if (/phone|app|tap|message|send|android|mobile|quiz|checkout/.test(t)) return 'product-phone';
  if (/data|server|cloud|network|market|price|rank|leaderboard/.test(t)) return 'data-towers';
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

type TitlePlacementMode = 'editorial-top' | 'lower-third-accent' | 'integrated-left' | 'kinetic-center' | 'minimal-whisper';

function resolveTitlePlacement(plan: MotionAiScenePlan, sceneIdx: number, totalScenes: number, isVertical: boolean): TitlePlacementMode {
  if (plan.titlePlacement) return plan.titlePlacement;
  if (sceneIdx === 0) return 'kinetic-center';
  if (sceneIdx === totalScenes - 1) return 'editorial-top';
  if (plan.archetype === 'cutaway-cross-section' || (isVertical && plan.archetype === 'comparison-split')) {
    return 'editorial-top';
  }
  if (plan.archetype === 'map-corridor') {
    return isVertical ? 'editorial-top' : 'lower-third-accent';
  }
  const cycle: TitlePlacementMode[] = isVertical
    ? ['editorial-top', 'editorial-top', 'lower-third-accent', 'editorial-top']
    : ['integrated-left', 'lower-third-accent', 'editorial-top', 'editorial-top'];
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
  // Split scene into 2–3 distinct character acting beats (pose + expression + subtle staging shift)
  const segments = Math.min(3, Math.max(2, Math.ceil(beats.length / 2)));
  const poses: MotionCharacterPose[] = [
    options.basePose || beats[0]?.characterPose || 'inspect',
    beats[1]?.characterPose || 'point',
    beats[beats.length - 1]?.characterPose || 'present',
  ];
  const exprs: MotionCharacterExpression[] = [
    options.baseExpr || beats[0]?.characterExpression || 'curious',
    beats[1]?.characterExpression || 'surprised',
    beats[beats.length - 1]?.characterExpression || 'happy',
  ];

  for (let s = 0; s < segments; s += 1) {
    const segStart = Math.round((s / segments) * dur);
    const segEnd = s === segments - 1 ? dur : Math.round(((s + 1) / segments) * dur) + 140;
    const dx = s === 0 ? 0 : s === 1 ? (flipX ? -12 : 12) : 4;
    const scaleBoost = s === 1 ? 1.03 : 1.0;

    layers.push(
      makeBaseLayer({
        id: uid(`s${sceneIdx}-char-b${s}`, idSeed + s),
        name: `${bibleChar.name} · Beat ${s + 1} (${poses[s]})`,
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
                  mkKf(Math.min(dur, segEnd), segments > 1 ? 0 : 1, 'ease-in'),
                ]
              : [
                  mkKf(segStart, 0, 'ease-out'),
                  mkKf(Math.min(dur, segStart + 160), 1, 'ease-out'),
                  mkKf(Math.max(segStart + 220, segEnd - 160), 1, 'linear'),
                  mkKf(Math.min(dur, segEnd), s === segments - 1 ? 1 : 0, 'ease-in'),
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
          pose: poses[s],
          expression: exprs[s],
          primaryColor: bibleChar.primaryColor,
          secondaryColor: bibleChar.secondaryColor,
          accentColor: bibleChar.accentColor || style.palette.accent,
          prop: bibleChar.prop || 'none',
          cutoutBorder: style.cutoutBorders,
          facing: flipX ? 'left' : 'right',
          badgeLabel: s === 0 ? bibleChar.name.slice(0, 16) : undefined,
        },
      }),
    );
  }
}

/**
 * Adds beat-timed documentary subtitles: crisp short chunks synced to beats (never a 4-line wall of text!).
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
  const fallbackChunks = splitCaptionIntoBeatChunks(plan.captionText, plan.narration, beats.length);
  const subW = Math.round(W * (isVertical ? 0.86 : 0.62));
  const subH = isVertical ? 96 : 72;
  const subY = isVertical ? Math.round(H * 0.862) : Math.round(H * 0.892);
  const subFont = isVertical ? Math.round(W * 0.036) : Math.round(H * 0.033);
  const captionBg =
    style.captionMode === 'selection-box'
      ? 'rgba(10, 15, 28, 0.78)'
      : lightBg
        ? 'rgba(255, 255, 255, 0.90)'
        : 'rgba(2, 6, 23, 0.74)';

  beats.forEach((beat, bIdx) => {
    const chunkText = (beat.captionChunk || fallbackChunks[bIdx] || plan.captionText).trim();
    if (!chunkText) return;
    const startMs = beat.startOffsetMs;
    const endMs = bIdx === beats.length - 1 ? dur : Math.min(dur, beats[bIdx + 1].startOffsetMs);
    if (endMs - startMs < 400) return;

    layers.push(
      makeBaseLayer({
        id: uid(`s${sceneIdx}-sub-b${bIdx}`, 80 + bIdx),
        name: `Subtitle · Beat ${bIdx + 1}`,
        kind: 'text',
        x: W / 2,
        y: subY,
        width: subW,
        height: subH,
        zIndex: 44,
        startMs,
        endMs,
        color: lightBg && style.captionMode !== 'selection-box' ? '#0f172a' : '#f8fafc',
        backgroundColor: captionBg,
        borderColor: style.captionMode === 'neon-beat' ? style.palette.accent : 'rgba(148,163,184,0.18)',
        borderWidth: style.captionMode === 'neon-beat' ? 1.5 : 1,
        borderRadius: 12,
        parallaxDepth: 0,
        tracks: [
          mkTrack('opacity', [
            mkKf(startMs, 0, 'ease-out'),
            mkKf(Math.min(endMs, startMs + 180), 1, 'ease-out'),
            mkKf(Math.max(startMs + 220, endMs - 140), 1, 'linear'),
            mkKf(endMs, bIdx === beats.length - 1 ? 1 : 0, 'ease-in'),
          ]),
          mkTrack('y', [
            mkKf(startMs, subY + 8, 'ease-out'),
            mkKf(Math.min(endMs, startMs + 220), subY, 'ease-out'),
          ]),
        ],
        textConfig: {
          content: chunkText,
          fontFamily: style.typography.bodyFont,
          fontSize: subFont,
          fontWeight: 700,
          align: 'center',
          letterSpacing: 0,
          lineHeight: 1.28,
          strokeColor: style.typography.strokeCaptions && !lightBg ? '#020617' : undefined,
          strokeWidth: style.typography.strokeCaptions && !lightBg ? 2.5 : 0,
          activeWordColor: style.activeWordColor,
          activeBoxColor: style.activeBoxColor,
          revealMode: style.captionMode === 'cutout-ransom' ? 'karaoke' : style.captionMode,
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
  const envPreset = inferEnvironmentPreset(plan, style, contextText);
  const illPreset = inferIllustrationPreset(plan, contextText);
  const threeVisual = infer3DVisual(plan, contextText, sceneIdx);
  const titlePlacement = resolveTitlePlacement(plan, sceneIdx, totalScenes, isVertical);

  const skipEnvironment =
    plan.archetype === 'map-corridor' ||
    (style.id === 'minimal-object-studio' && plan.archetype === 'comparison-split') ||
    (styleLightBg && style.backgroundKind === 'clean-white');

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

  // Asymmetric left/right staging side on 16:9 widescreen (alternates scene-to-scene to avoid repetition)
  const focalRight = isWide && sceneIdx % 2 === 0;
  const stageTop = isVertical ? Math.round(H * 0.085) : Math.round(H * 0.075);
  const stageCenterY = isVertical ? Math.round(H * 0.46) : Math.round(H * 0.47);
  const maxContentW = Math.round(W * (isVertical ? 0.88 : 0.88));
  const titleFont = isVertical ? Math.round(W * 0.054) : Math.round(H * 0.052);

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
        opacity: plan.archetype === 'data-telemetry' || plan.archetype === 'cutaway-cross-section' ? 0.58 : 0.94,
        endMs: dur,
        parallaxDepth: 0.28,
        environmentConfig: {
          preset: envPreset,
          skyColor: style.palette.bgPrimary,
          midColor: style.palette.bgSecondary,
          accentColor: style.palette.accent,
          groundColor: lightBg ? '#cbd5e1' : '#080e1c',
          timeOfDay: envTimeOfDay,
          atmosphereDensity: style.id === 'atmospheric-documentary' ? 0.65 : 0.42,
        },
      }),
    );
  }

  // 2. Subtle Atmospheric Particles on Mid/Far Depth Plane
  if (style.particleStyle) {
    layers.push(
      makeBaseLayer({
        id: uid(`s${sceneIdx}-particles`, 2),
        name: `Atmosphere · ${style.particleStyle}`,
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
          style: style.particleStyle,
          count: style.particleStyle === 'sonar-rings' ? 5 : 22,
          speed: style.pacing === 'brisk' ? 1.15 : 0.72,
          seed: 101 + sceneIdx * 37,
          color: style.particleStyle === 'bubbles' ? '#e0f2fe' : style.palette.accent,
          secondaryColor: style.palette.accentSecondary,
        },
      }),
    );
  }

  // 3. Practical / Volumetric Lighting
  const lightVariant =
    plan.useLightCone && plan.useLightCone !== 'none'
      ? plan.useLightCone
      : plan.archetype === 'cutaway-cross-section'
        ? 'flashlight'
        : sceneIdx === 0 || sceneIdx === totalScenes - 1
          ? 'vertical-shaft'
          : null;

  if (lightVariant && !lightBg) {
    layers.push(
      makeBaseLayer({
        id: uid(`s${sceneIdx}-light`, 3),
        name: `Lighting · ${lightVariant}`,
        kind: 'light-cone',
        x: focalRight ? W * 0.64 : W * 0.46,
        y: stageCenterY - 24,
        width: Math.round(W * 0.82),
        height: Math.round(H * 0.68),
        zIndex: 4,
        blendMode: 'screen',
        endMs: dur,
        parallaxDepth: 0.62,
        lightConeConfig: {
          variant: lightVariant,
          color: style.palette.accent,
          intensity: 0.36,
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
  const baseTitleFont = titlePlacement === 'lower-third-accent' ? Math.round(titleFont * 0.78) : titleFont;
  const approxCharsPerLine = Math.max(12, Math.floor((titleBoxW - 36) / (baseTitleFont * 0.62)));
  const approxLines = Math.max(1, Math.min(3, Math.ceil(plan.title.length / approxCharsPerLine)));
  const resolvedTitleFont = approxLines >= 2 ? Math.round(baseTitleFont * 0.86) : baseTitleFont;
  const titleBlockH = Math.max(isVertical ? 76 : 64, Math.round(approxLines * resolvedTitleFont * 1.14 + 16));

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
      ? isVertical
        ? Math.round(H * 0.145)
        : Math.round(H * 0.145)
      : titlePlacement === 'lower-third-accent'
        ? isVertical
          ? Math.round(H * 0.745)
          : Math.round(H * 0.765)
        : titlePlacement === 'integrated-left' && isWide
          ? Math.round(H * 0.32)
          : stageTop + Math.round(titleBlockH / 2) + (isVertical ? 28 : 20);
  // Guarantee generous 22px+ separation between kicker and top of wrapped multi-line title
  const minSafeTitleY = Math.round(titleBlockH / 2) + (isVertical ? 64 : 52);
  const titleY = titlePlacement === 'lower-third-accent' ? rawTitleY : Math.max(rawTitleY, minSafeTitleY);
  const kickerY = Math.max(24, Math.round(titleY - titleBlockH / 2 - (isVertical ? 18 : 16)));
  const titleEndMs = titlePlacement === 'minimal-whisper' ? Math.min(dur, Math.max(3600, b2)) : dur;

  // Crisp editorial eyebrow (guaranteed above wrapped title lines with zero overlap)
  layers.push(
    makeBaseLayer({
      id: uid(`s${sceneIdx}-eyebrow`, 4),
      name: 'Editorial Dateline',
      kind: 'text',
      x: titleX,
      y: kickerY,
      width: titleBoxW,
      height: 26,
      zIndex: 35,
      color: style.palette.accent,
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
        fontSize: isVertical ? 14 : 14,
        fontWeight: 800,
        align: titleAlign,
        letterSpacing: 2.2,
        lineHeight: 1.1,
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
  const bibleChar =
    storyboard.productionBible.characters.find(c => c.id === plan.characterId) ??
    storyboard.productionBible.characters[0];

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
      const mapW = Math.round(W * (isWide ? 0.88 : 0.9));
      const mapH = Math.round(H * (isWide ? 0.64 : 0.45));
      const mapY = isWide ? Math.round(H * 0.44) : Math.round(H * 0.47);

      // Beat 0: Establish full-bleed regional 2D vector map or 3D Globe with animated route trace
      layers.push(
        makeBaseLayer({
          id: uid(`s${sceneIdx}-map`, 10),
          name: useGlobe ? `3D Globe · ${geo.region}` : `Geographic Map · ${geo.region}`,
          kind: useGlobe ? 'map-3d' : 'map-2d',
          x: W / 2,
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
              mkKf(Math.round(dur * 0.9), 1, 'ease-out'),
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

      // Beat 1: Animated vehicle / courier illustration gliding along curved route path
      const moverPreset: MotionIllustrationPreset =
        /cable|ship|sea|ocean|port/.test(contextText.toLowerCase())
          ? 'cargo-ship'
          : /satellit|gps|orbit/.test(contextText.toLowerCase())
            ? 'satellite-orbit'
            : /flight|plane|air|jet/.test(contextText.toLowerCase())
              ? 'jet-727'
              : 'radar-beacon';
      const p0x = W * 0.24;
      const p0y = mapY + mapH * 0.14;
      const p2x = W * 0.76;
      const p2y = mapY - mapH * 0.12;
      layers.push(
        makeBaseLayer({
          id: uid(`s${sceneIdx}-mover`, 11),
          name: `Corridor Tracker · ${moverPreset}`,
          kind: 'illustration',
          x: p0x,
          y: p0y,
          width: isWide ? 98 : 80,
          height: isWide ? 72 : 60,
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
              { x: W * 0.5, y: mapY - mapH * 0.18 },
              { x: p2x, y: p2y },
            ],
            orientToPath: moverPreset === 'jet-727' || moverPreset === 'cargo-ship',
          },
        }),
      );

      // Beat 2: Callout / Telemetry card pinned safely inside viewport margins
      const mapCalloutW = isWide ? Math.round(W * 0.28) : Math.round(W * 0.82);
      const mapCalloutX = isWide ? Math.min(W - mapCalloutW / 2 - 40, Math.round(W * 0.78)) : W * 0.5;
      layers.push(
        applyMotionPresetToLayer(
          makeBaseLayer({
            id: uid(`s${sceneIdx}-map-callout`, 12),
            name: 'Route Intel Callout',
            kind: 'shape',
            x: mapCalloutX,
            y: isWide ? Math.round(H * 0.21) : Math.round(H * 0.765),
            width: mapCalloutW,
            height: 76,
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
              label: (plan.metricLabel || geo.routes[0]?.label || 'CORRIDOR ACTIVE').slice(0, 26),
              sublabel:
                plan.metricTo !== undefined
                  ? `${plan.metricTo}${plan.metricUnit ?? ''} · ${geo.pins[0]?.label || 'VERIFIED'}`
                  : `${geo.pins.map(p => p.label).slice(0, 2).join(' → ')}`,
              accentColor: style.palette.accent,
            },
          }),
          'pop',
        ),
      );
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
      const cutH = Math.round(H * (isWide ? 0.45 : 0.34));
      const cutX = isWide ? (focalRight ? W * 0.62 : W * 0.36) : W * 0.5;
      const cutY = isWide ? Math.round(H * 0.5) : Math.round(H * 0.45);

      // Beat 0: Cutaway sweeps open progressively across Beats 0 -> 2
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
              mkKf(0, 0.12, 'ease-out'),
              mkKf(b1, 0.62, 'ease-in-out'),
              mkKf(b2, 1.0, 'ease-out'),
            ]),
          ],
          cutawayConfig: {
            title: plan.title.slice(0, 38),
            subtitle: 'SECTIONAL BREAKDOWN · ILLUSTRATIVE',
            frameStyle: style.id === 'technical-3d-cutaway' ? 'device-shell' : 'terrain-slice',
            strata,
            highlightIndex: 1,
            fluidLevel: plan.fluidLevel,
            fluidColor: 'rgba(56, 189, 248, 0.38)',
            revealAxis: 'left-to-right',
            callouts: [
              { label: strata[0]?.label.slice(0, 18) || 'Surface', yRatio: 0.2, side: 'right' },
              {
                label: strata[1]?.label.slice(0, 18) || 'Core',
                value: plan.metricTo !== undefined ? `${plan.metricTo}${plan.metricUnit ?? ''}` : undefined,
                yRatio: 0.54,
                side: 'right',
              },
            ],
          },
        }),
      );

      // Beat 1: Companion 3D PBR Object or Precision Gauge enters on opposite rule-of-thirds side (16:9) or lower-mid (9:16)
      const compX = isWide ? (focalRight ? W * 0.21 : W * 0.78) : W * 0.29;
      const compY = isWide ? Math.round(H * 0.54) : Math.round(H * 0.69);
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
              height: isWide ? Math.round(H * 0.42) : Math.round(H * 0.21),
              zIndex: 18,
              startMs: b1,
              endMs: dur,
              color: style.palette.accent,
              parallaxDepth: 1.12,
              threeConfig: {
                primitive: threeVisual,
                accentColor: style.palette.accentSecondary,
                spinSpeed: 0.75,
                metalness: 0.68,
                roughness: 0.26,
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
              width: isWide ? Math.round(W * 0.25) : Math.round(W * 0.42),
              height: isWide ? Math.round(H * 0.34) : Math.round(H * 0.19),
              zIndex: 18,
              startMs: b1,
              endMs: dur,
              parallaxDepth: 1.12,
              gaugeConfig: {
                variant: 'dial',
                label: (plan.metricLabel || 'CORE READING').slice(0, 24),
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

      // Beat 2: Precision Caliper locks onto measurement cleanly between cutaway and subtitle safe band
      layers.push(
        applyMotionPresetToLayer(
          makeBaseLayer({
            id: uid(`s${sceneIdx}-caliper`, 16),
            name: 'Dimension Caliper',
            kind: 'caliper',
            x: isWide ? cutX : W * 0.72,
            y: isWide ? Math.round(H * 0.785) : Math.round(H * 0.7),
            width: isWide ? Math.round(cutW * 0.72) : Math.round(W * 0.42),
            height: 54,
            zIndex: 22,
            startMs: b2,
            endMs: dur,
            parallaxDepth: 1.18,
            caliperConfig: {
              measurement: plan.caliperMeasurement || (plan.metricTo ? `${plan.metricTo} ${plan.metricUnit ?? 'mm'}` : 'CROSS-SECTION'),
              label: plan.caliperLabel || 'MEASURED PROFILE',
              orientation: 'horizontal',
              color: style.palette.accent,
            },
          }),
          'scale-reveal',
        ),
      );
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
          ? Math.round(H * 0.62) + idx * 96
          : Math.round(H * 0.56) + idx * 112;
        layers.push(
          applyMotionPresetToLayer(
            makeBaseLayer({
              id: uid(`s${sceneIdx}-char-card`, 26 + idx),
              name: `Story Beat Card · ${card.title}`,
              kind: 'shape',
              x: panelX,
              y: cardY,
              width: panelW,
              height: isWide ? 82 : 90,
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
            const spacing = W * (evCount === 2 ? 0.38 : 0.28);
            const startX = W / 2 - ((evCount - 1) * spacing) / 2;
            return { x: Math.round(startX + idx * spacing), y: Math.round(H * (idx % 2 === 0 ? 0.46 : 0.52)) };
          }
          return {
            x: Math.round(W * (idx % 2 === 0 ? 0.33 : 0.67)),
            y: Math.round(H * 0.31 + idx * H * 0.19),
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
                  mkKf(Math.min(dur - 400, b2 + 400), 1, 'ease-in-out'),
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
                width: isWide ? Math.round(W * (evCount === 2 ? 0.31 : 0.25)) : Math.round(W * 0.54),
                height: isWide ? Math.round(H * 0.44) : Math.round(H * 0.22),
                rotation: idx === 0 ? -3.5 : idx === 1 ? 2.8 : -2,
                zIndex: 16 + idx,
                startMs: startAt,
                endMs: dur,
                shadow: createDefaultShadow(true),
                parallaxDepth: 1.06,
                evidenceConfig: {
                  title: ev.title.slice(0, 28).toUpperCase(),
                  subtitle: ev.subtitle.slice(0, 62),
                  pinColor: idx === evCount - 1 ? style.palette.danger : style.palette.accent,
                  tapeAngle: idx % 2 === 0 ? 12 : -14,
                  showRedCircle: idx === evCount - 1,
                  illustrationPreset: ev.illustrationPreset || illPreset,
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
        const cardH = isWide ? Math.round(H * 0.46) : Math.round(H * (count === 3 ? 0.165 : 0.22));
        const startX = isWide ? Math.round((W - (cardW * count + gap * (count - 1))) / 2 + cardW / 2) : W / 2;
        const startY = isWide ? Math.round(H * 0.49) : Math.round(H * 0.31);

        cards.forEach((card, idx) => {
          const cx = isWide ? startX + idx * (cardW + gap) : W / 2;
          const cy = isWide ? startY : startY + idx * (cardH + gap);
          const accent = card.color || (idx % 2 === 0 ? style.palette.accent : style.palette.accentSecondary);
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
              y: cy - Math.round(cardH * 0.2),
              width: cardW - 32,
              height: 44,
              zIndex: 16,
              startMs: startAt + 120,
              endMs: dur,
              color: accent,
              parallaxDepth: 1.04,
              textConfig: {
                content: card.title,
                fontFamily: style.typography.displayFont,
                fontSize: isWide ? 22 : 20,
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
              y: cy + Math.round(cardH * 0.12),
              width: cardW - 34,
              height: Math.round(cardH * 0.44),
              zIndex: 16,
              startMs: startAt + 220,
              endMs: dur,
              color: textPrimary,
              parallaxDepth: 1.04,
              textConfig: {
                content: card.detail,
                fontFamily: style.typography.bodyFont,
                fontSize: isWide ? 16 : 15,
                fontWeight: 600,
                align: 'center',
                letterSpacing: 0,
                lineHeight: 1.32,
                revealMode: 'word',
              },
            }),
          );
        });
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
                accentColor: style.palette.accentSecondary,
                spinSpeed: 0.8,
                metalness: 0.65,
                roughness: 0.28,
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
      // Beat 0: Animated Counter inside Dashed Focal Ring (Geographic Explainer signature!)
      const hasChart = Boolean(plan.chartData && plan.chartData.length >= 2);
      const chartData = hasChart
        ? plan.chartData!.map((d, i) => ({
            label: d.label.slice(0, 14),
            value: d.value,
            color: d.color || (i % 2 === 0 ? style.palette.accent : style.palette.accentSecondary),
          }))
        : [
            { label: 'Phase 1', value: 28, color: style.palette.accentSecondary },
            { label: 'Phase 2', value: 54, color: style.palette.accent },
            { label: 'Phase 3', value: 78, color: style.palette.accentSecondary },
            { label: 'Peak', value: Math.max(85, Math.min(100, Math.round(plan.metricTo ?? 94))), color: style.palette.accent },
          ];

      const counterX = isWide ? W * 0.27 : W * 0.5;
      const counterY = isWide ? Math.round(H * 0.5) : Math.round(H * 0.34);
      layers.push(
        makeBaseLayer({
          id: uid(`s${sceneIdx}-counter`, 52),
          name: 'Hero Metric Counter',
          kind: 'counter',
          x: counterX,
          y: counterY,
          width: isWide ? Math.round(W * 0.32) : Math.round(W * 0.72),
          height: isWide ? Math.round(H * 0.42) : Math.round(H * 0.21),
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
            suffix: plan.metricUnit ?? '%',
            decimals: 0,
            subtitle: (plan.metricLabel || plan.kicker || 'KEY INDICATOR').slice(0, 28),
            fontSize: isWide ? 68 : 62,
            ringColor: style.palette.accent,
            dashedRing: true,
          },
        }),
      );

      // Beat 1: Animated Bar / Line Chart sweeping up on right (16:9) or lower-mid (9:16)
      layers.push(
        makeBaseLayer({
          id: uid(`s${sceneIdx}-chart`, 53),
          name: 'Animated Data Chart',
          kind: 'chart',
          x: isWide ? W * 0.68 : W * 0.5,
          y: isWide ? Math.round(H * 0.52) : Math.round(H * 0.62),
          width: isWide ? Math.round(W * 0.46) : Math.round(W * 0.86),
          height: isWide ? Math.round(H * 0.46) : Math.round(H * 0.25),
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
            title: (plan.metricLabel || plan.title).slice(0, 32),
            data: chartData,
            showValues: true,
            unit: plan.metricUnit || '%',
          },
        }),
      );
      break;
    }

    case 'cinematic-finale':
    case 'hero-hook':
    default: {
      // High-impact cinematic opening hook or closing payoff — NEVER a bare gauge slide!
      const isOpening = plan.archetype === 'hero-hook';
      const heroX = isWide ? (titlePlacement === 'integrated-left' ? W * 0.67 : W * 0.5) : W * 0.5;
      const heroY = isWide ? Math.round(H * 0.49) : Math.round(H * 0.46);

      if (style.id === 'paper-cutout-documentary' || style.id === 'archival-aerial-doc') {
        // Framed archival evidence card + animated cutout prop entering on Beat 1
        layers.push(
          applyMotionPresetToLayer(
            makeBaseLayer({
              id: uid(`s${sceneIdx}-hero-ev`, 60),
              name: 'Hero Archival Frame',
              kind: 'evidence-card',
              x: isWide ? W * 0.36 : W * 0.5,
              y: heroY,
              width: isWide ? Math.round(W * 0.38) : Math.round(W * 0.76),
              height: isWide ? Math.round(H * 0.48) : Math.round(H * 0.33),
              rotation: isOpening ? -2.4 : 1.8,
              zIndex: 15,
              shadow: createDefaultShadow(true),
              endMs: dur,
              parallaxDepth: 1.04,
              evidenceConfig: {
                title: plan.title.slice(0, 30).toUpperCase(),
                subtitle: (isOpening ? storyboard.hook : plan.captionText).slice(0, 62),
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
              x: isWide ? W * 0.74 : W * 0.75,
              y: isWide ? Math.round(H * 0.39) : Math.round(H * 0.6),
              width: isWide ? Math.round(W * 0.22) : Math.round(W * 0.34),
              height: isWide ? Math.round(H * 0.26) : Math.round(H * 0.15),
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
              width: isWide ? Math.round(W * 0.44) : Math.round(W * 0.74),
              height: isWide ? Math.round(H * 0.5) : Math.round(H * 0.33),
              zIndex: 15,
              endMs: dur,
              color: style.palette.accent,
              parallaxDepth: 1.06,
              threeConfig: {
                primitive: threeVisual,
                accentColor: style.palette.accentSecondary,
                spinSpeed: 0.7,
                metalness: 0.7,
                roughness: 0.25,
              },
            }),
            'zoom',
          ),
        );
      } else if (!cleanSvg) {
        // Bold procedural editorial centerpiece + Beat 1 precision callout
        layers.push(
          applyMotionPresetToLayer(
            makeBaseLayer({
              id: uid(`s${sceneIdx}-hero-ill`, 63),
              name: `Hero Focal Visual · ${illPreset}`,
              kind: 'illustration',
              x: heroX,
              y: heroY,
              width: isWide ? Math.round(W * 0.38) : Math.round(W * 0.68),
              height: isWide ? Math.round(H * 0.44) : Math.round(H * 0.3),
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

      // Beat 2: Insight / Takeaway Callout enters mid-scene safely clamped inside margins & below secondary prop
      const heroCalloutW = isWide ? Math.round(W * 0.32) : Math.round(W * 0.82);
      const heroCalloutRawX = isWide ? (heroX > W * 0.55 ? W * 0.24 : W * 0.76) : W * 0.5;
      const heroCalloutX = Math.max(heroCalloutW / 2 + 36, Math.min(W - heroCalloutW / 2 - 36, Math.round(heroCalloutRawX)));
      layers.push(
        applyMotionPresetToLayer(
          makeBaseLayer({
            id: uid(`s${sceneIdx}-hero-callout`, 64),
            name: isOpening ? 'Hook Proof Callout' : 'Closing Takeaway Callout',
            kind: 'shape',
            x: heroCalloutX,
            y: isWide ? Math.round(H * 0.68) : Math.round(H * 0.75),
            width: heroCalloutW,
            height: 78,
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
              label: (plan.metricLabel || (isOpening ? 'THE QUESTION' : 'THE TAKEAWAY')).slice(0, 26),
              sublabel: (isOpening ? storyboard.hook : plan.captionText).slice(0, 56),
              accentColor: style.palette.accent,
            },
          }),
          'slide',
        ),
      );

      // Character cameo enters on Beat 1 for human presence in hook/finale when appropriate
      if (bibleChar && style.characterStyle !== 'documentary-silhouette') {
        pushBeatEvolvingCharacter(layers, {
          sceneIdx,
          beats: beats.slice(1),
          dur,
          x: isWide ? W * 0.86 : W * 0.82,
          y: isWide ? Math.round(H * 0.62) : Math.round(H * 0.65),
          width: isWide ? 136 : 124,
          height: isWide ? 174 : 156,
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

  // 7. Beat 3 Dramatic Impact Stamp (when directed or on investigative climax scenes)
  if (plan.stampText) {
    layers.push(
      applyMotionPresetToLayer(
        makeBaseLayer({
          id: uid(`s${sceneIdx}-stamp`, 72),
          name: `Stamp · ${plan.stampText}`,
          kind: 'stamp',
          x: isWide ? W * 0.5 : W * 0.5,
          y: isWide ? Math.round(H * 0.24) : Math.round(H * 0.64),
          width: Math.min(maxContentW * 0.62, 320),
          height: 76,
          rotation: -7,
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

  // 9. Clean Muted Footer Attribution Note on Final Scene (when present)
  if (storyboard.sourceAccuracyNote && sceneIdx === totalScenes - 1) {
    layers.push(
      makeBaseLayer({
        id: uid(`s${sceneIdx}-note`, 96),
        name: 'Illustrative Source Note',
        kind: 'text',
        x: W / 2,
        y: H - 22,
        width: maxContentW,
        height: 24,
        zIndex: 46,
        color: textMuted,
        endMs: dur,
        parallaxDepth: 0,
        textConfig: {
          content: storyboard.sourceAccuracyNote.slice(0, 110),
          fontFamily: style.typography.monoFont,
          fontSize: 11,
          fontWeight: 600,
          align: 'center',
          letterSpacing: 0.3,
          lineHeight: 1.2,
          revealMode: 'none',
        },
      }),
    );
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
  } = {},
): { project: MotionProject; warnings: string[] } {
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

  const scenes: MotionScene[] = storyboard.scenes.map((plan, idx) => {
    const rawTransition =
      idx === 0
        ? 'none'
        : plan.transition && plan.transition !== 'none'
          ? plan.transition
          : style.transitions[idx % style.transitions.length] || 'fade';

    // Alternate crisp white-canvas diagram breakdown on cinematic-illustrated-realism
    const useDiagramCanvas =
      style.id === 'cinematic-illustrated-realism' &&
      (plan.archetype === 'comparison-split' || plan.archetype === 'data-telemetry');

    const sceneStyle: MotionStyleSpec = useDiagramCanvas
      ? {
          ...style,
          backgroundKind: 'clean-white',
          palette: {
            ...style.palette,
            bgPrimary: '#ffffff',
            bgSecondary: '#f1f5f9',
            textPrimary: '#0f172a',
            textMuted: '#475569',
          },
          colorGrade: 'none',
          vignette: 0.04,
          particleStyle: null,
        }
      : style;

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
      camera,
      layers,
      soundCues,
      notes: `Narration: ${plan.narration}\nVisual Direction: ${plan.visualDirection}\nVisual Beats:\n${beatNotes}`.slice(0, 2400),
    };
  });

  const fullScript = storyboard.scenes
    .map((s, i) => `[Scene ${i + 1}: ${s.title}]\n${s.narration}`)
    .join('\n\n');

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
        ['idle', 'walk', 'point', 'present', 'inspect', 'alert'].includes(layer.characterConfig.pose)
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
