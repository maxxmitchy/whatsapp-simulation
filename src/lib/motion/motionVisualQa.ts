import { evaluateSceneAtTime } from './motionTimeline';
import { getMotionAssetById, MOTION_LEGACY_ASSET_DEFAULTS } from './assetRegistry';
import { resolveSemanticMotionAsset } from './assetResolver';
import { MOTION_STYLE_LIBRARY } from './motionStyles';
import { resolveMotionCharacterProfile } from './motionCharacterProfiles';
import type { MotionLayer, MotionProject, MotionScene } from './motionTypes';

export interface MotionVisualQaIssue {
  severity: 'error' | 'warning' | 'info';
  code:
    | 'VISUAL_STAGNATION'
    | 'LOW_SCENE_VARIETY'
    | 'WALL_OF_TEXT'
    | 'SAFE_AREA_VIOLATION'
    | 'NARROW_WIDESCREEN_LAYOUT'
    | 'MISSING_BEAT_PROGRESSION'
    | 'FOCAL_COLLISION'
    | 'TEXT_COLLISION'
    | 'TEXT_FOCAL_COLLISION'
    | 'SMALL_FONT_SIZE'
    | 'TEXT_OVERFLOW_ESTIMATE'
    | 'LOW_CONTRAST_TEXT'
    | 'SHORT_TEXT_DURATION'
    | 'UNSUPPORTED_QUANTITATIVE_GRAPHIC'
    | 'REPETITIVE_VISUAL_GRAMMAR'
    | 'HUMAN_STORY_WITHOUT_PEOPLE'
    | 'MAP_LEGIBILITY_RISK'
    | 'OVERLAY_PRIORITY_CONFLICT'
    | 'CHARACTER_IDENTITY_DRIFT'
    | 'CHARACTER_GROUP_STAGING'
    | 'CHARACTER_INTERACTION_INVALID'
    | 'ASSET_RESOLUTION_FAILURE'
    | 'STYLE_METADATA_UNRESOLVED'
    | 'LEGACY_ASSET_DEFAULT_APPLIED'
    | 'REQUIRED_SUBJECT_MISSING'
    | 'SUBJECT_VISIBILITY_FAILURE'
    | 'REQUIRED_SUBJECT_STATIC'
    | 'SEMANTIC_ASSET_MISMATCH'
    | 'VISUAL_ADVISORY';
  sceneId?: string;
  sceneIndex?: number;
  intervalMs?: [number, number];
  layerIds?: string[];
  message: string;
}

export interface MotionSceneVisualQaReport {
  sceneId: string;
  sceneName: string;
  durationMs: number;
  maxStaticGapMs: number;
  stagnantIntervalMs?: [number, number];
  stagnantFocalLayers?: string[];
  visualBeatCount: number;
  dominantKinds: string[];
  hasEnvironmentOrWorld: boolean;
  hasCameraMotion: boolean;
  passed: boolean;
}

export interface MotionProjectVisualQaReport {
  passed: boolean;
  score: number; // 0..100
  summary: string;
  aspectRatio: string;
  maxStaticGapMs: number;
  averageBeatsPerScene: number;
  sceneReports: MotionSceneVisualQaReport[];
  issues: MotionVisualQaIssue[];
}

const DECORATIVE_KINDS = new Set<MotionLayer['kind']>(['particles', 'light-cone']);

interface FocalLayerSnapshot {
  x: number;
  y: number;
  scaleX: number;
  opacity: number;
  pathProgress: number;
  revealProgress: number;
  rotation: number;
}

interface FrameVisualSignature {
  activeIds: string;
  focalState: Map<string, FocalLayerSnapshot>;
}

/**
 * Excludes bottom subtitles/captions and non-focal chrome so swapping captions on a
 * completely frozen visual stage cannot falsely pass Visual Retention QA.
 */
function isSubtitleOrChromeLayer(layer: MotionLayer, projectHeight: number): boolean {
  const lowerId = layer.id.toLowerCase();
  const lowerName = layer.name.toLowerCase();
  if (lowerId.includes('-sub-') || lowerId.endsWith('-sub') || lowerId.includes('caption')) return true;
  if (lowerName.includes('subtitle') || lowerName.includes('caption') || lowerName.includes('watermark') || lowerName.includes('accuracy note')) {
    return true;
  }
  if (layer.kind === 'text' && layer.y > projectHeight * 0.8 && (layer.textConfig?.fontSize ?? 24) <= 28) {
    return true;
  }
  return false;
}

type MotionOverlayRole = 'headline' | 'lower-third' | 'caption' | 'timeline' | 'watermark' | 'hud' | 'generic';

function getMotionOverlayRole(layer: MotionLayer): MotionOverlayRole | null {
  const identity = `${layer.id} ${layer.name}`.toLowerCase();
  if (/watermark|logo-bug|brand-mark/.test(identity)) return 'watermark';
  if (/subtitle|caption|transcript|karaoke/.test(identity)) return 'caption';
  if (/lower[-_ ]?third|speaker[-_ ]?id|name[-_ ]?plate/.test(identity)) return 'lower-third';
  if (/headline|title|chapter[-_ ]?heading|scene[-_ ]?title/.test(identity)) return 'headline';
  if (/timeline|ticker|status[-_ ]?bar|progress[-_ ]?hud/.test(identity) || layer.kind === 'timeline-ribbon') return 'timeline';
  if (/hud|dashboard|status[-_ ]?panel|info[-_ ]?panel/.test(identity)) return 'hud';
  if (layer.kind === 'text') return 'generic';
  return null;
}

const OVERLAY_ROLE_PRIORITY: Record<MotionOverlayRole, number> = {
  headline: 6,
  'lower-third': 5,
  caption: 4,
  timeline: 3,
  hud: 2,
  generic: 1,
  watermark: 0,
};

function hasDistinctTrackValues(layer: MotionLayer, property: string): boolean {
  const track = layer.tracks.find(t => t.property === property && t.keyframes.length >= 2);
  if (!track) return false;
  const first = track.keyframes[0].value;
  if (typeof first !== 'number') return false;
  return track.keyframes.some(k => typeof k.value === 'number' && Math.abs(k.value - first) > 1e-4);
}

function layerHasSubstantivePathAnimation(layer: MotionLayer): boolean {
  if (hasDistinctTrackValues(layer, 'pathProgress')) return true;
  if (layer.kind === 'map-2d') {
    return (layer.mapConfig?.routes?.length ?? 0) > 0;
  }
  if (layer.kind === 'map-3d') {
    return (layer.mapConfig?.routes?.length ?? 0) > 0 || (layer.mapConfig?.pins?.length ?? 0) > 0;
  }
  if (layer.kind === 'path') {
    return (layer.pathConfig?.points?.length ?? 0) >= 2;
  }
  if (layer.kind === 'illustration') {
    return (layer.illustrationConfig?.motionPath?.length ?? 0) >= 2;
  }
  return false;
}

function layerHasSubstantiveRevealAnimation(layer: MotionLayer, localTimeMs: number): boolean {
  if (hasDistinctTrackValues(layer, 'revealProgress')) return true;
  if (layer.kind === 'counter') {
    const from = layer.counterConfig?.from ?? 0;
    const to = layer.counterConfig?.to ?? 0;
    return Math.abs(to - from) > 1e-4;
  }
  // Native animated diagrams/charts only count synthetic reveal progression during their initial draw-in window,
  // NOT indefinitely across a 12s stagnant hold if no explicit revealProgress track is authored.
  if (
    layer.kind === 'chart' ||
    layer.kind === 'timeline-ribbon' ||
    layer.kind === 'gauge' ||
    layer.kind === 'cutaway' ||
    layer.kind === 'caliper'
  ) {
    return localTimeMs <= 3400;
  }
  // NOTE: evidence-card does NOT animate revealProgress; text karaoke on subtitles is excluded upstream.
  return false;
}

/**
 * Strips idle secondaryMotion oscillation (float/breathe/sway) from scene layers so
 * gently bobbing static boxes cannot trick QA into seeing real visual progression.
 */
function stripSecondaryMotion(scene: MotionScene): MotionScene {
  return {
    ...scene,
    layers: scene.layers.map(layer =>
      layer.secondaryMotion ? { ...layer, secondaryMotion: undefined } : layer,
    ),
  };
}

function captureSignature(
  baseScene: MotionScene,
  sceneIndex: number,
  timeMs: number,
  projectHeight: number,
): FrameVisualSignature {
  const frame = evaluateSceneAtTime(baseScene, sceneIndex, timeMs);
  const activeIds: string[] = [];
  const focalState = new Map<string, FocalLayerSnapshot>();

  for (const ev of frame.layers) {
    if (!ev.visible || ev.opacity < 0.08) continue;
    if (DECORATIVE_KINDS.has(ev.layer.kind)) continue;
    if (ev.layer.kind === 'environment') continue;
    if (isSubtitleOrChromeLayer(ev.layer, projectHeight)) continue;

    activeIds.push(ev.layer.id);
    focalState.set(ev.layer.id, {
      x: ev.x,
      y: ev.y,
      scaleX: ev.scaleX,
      opacity: ev.opacity,
      pathProgress: layerHasSubstantivePathAnimation(ev.layer) ? ev.pathProgress : 0,
      revealProgress: layerHasSubstantiveRevealAnimation(ev.layer, ev.localTimeMs) ? ev.revealProgress : 0,
      rotation: ev.rotation,
    });
  }

  return {
    activeIds: activeIds.sort().join('|'),
    focalState,
  };
}

/**
 * Determines whether two sampled frames represent a genuine on-screen visual progression.
 * Deliberately ignores:
 * - Camera-only Ken Burns drift (zoom/pan on a frozen stage)
 * - Decorative particles and light cones
 * - Subtitle/caption swaps or karaoke highlights
 * - Idle secondaryMotion oscillation (float/breathe/sway)
 * - Unanimated static layers (e.g. static evidence cards or maps with zero routes)
 */
function hasMeaningfulVisualChange(prev: FrameVisualSignature, next: FrameVisualSignature): boolean {
  // 1. Structural change: a real focal visual element entered, exited, or transitioned
  if (prev.activeIds !== next.activeIds) return true;

  // 2. Meaningful keyframed animation progress on focal elements
  for (const [id, curr] of next.focalState.entries()) {
    const before = prev.focalState.get(id);
    if (!before) return true;
    if (
      Math.abs(curr.pathProgress - before.pathProgress) >= 0.08 ||
      Math.abs(curr.revealProgress - before.revealProgress) >= 0.08 ||
      Math.abs(curr.opacity - before.opacity) >= 0.26 ||
      Math.abs(curr.scaleX - before.scaleX) >= 0.1 ||
      Math.abs(curr.rotation - before.rotation) >= 12 ||
      Math.hypot(curr.x - before.x, curr.y - before.y) >= 34
    ) {
      return true;
    }
  }

  return false;
}

function computeBoxIntersectionRatio(
  a: { x: number; y: number; w: number; h: number },
  b: { x: number; y: number; w: number; h: number },
): number {
  const ax1 = a.x - a.w / 2;
  const ay1 = a.y - a.h / 2;
  const ax2 = a.x + a.w / 2;
  const ay2 = a.y + a.h / 2;
  const bx1 = b.x - b.w / 2;
  const by1 = b.y - b.h / 2;
  const bx2 = b.x + b.w / 2;
  const by2 = b.y + b.h / 2;

  const ix = Math.max(0, Math.min(ax2, bx2) - Math.max(ax1, bx1));
  const iy = Math.max(0, Math.min(ay2, by2) - Math.max(ay1, by1));
  const interArea = ix * iy;
  if (interArea <= 0) return 0;
  const minArea = Math.min(Math.max(1, a.w * a.h), Math.max(1, b.w * b.h));
  return interArea / minArea;
}

function sceneVisualGrammarSignature(scene: MotionScene, sceneIndex: number, project: MotionProject): string {
  const frame = evaluateSceneAtTime(scene, sceneIndex, Math.round(scene.durationMs / 2));
  const focal = frame.layers
    .filter(ev =>
      ev.visible &&
      ev.opacity >= 0.2 &&
      !DECORATIVE_KINDS.has(ev.layer.kind) &&
      ev.layer.kind !== 'environment' &&
      ev.layer.kind !== 'text' &&
      ev.layer.kind !== 'shape' &&
      !isSubtitleOrChromeLayer(ev.layer, project.height),
    )
    .sort((a, b) => (b.width * b.height) - (a.width * a.height))
    .slice(0, 5);

  if (focal.length < 2) return '';
  const environmentTokens = scene.layers
    .filter(layer => layer.visible && layer.kind === 'environment' && layer.environmentConfig)
    .map(layer => `environment:${layer.environmentConfig?.preset}`);
  const focalTokens = focal.map(ev => {
    const bounds = rotatedBounds(ev.layer, ev);
    const xBand = Math.max(0, Math.min(3, Math.floor((bounds.x / project.width) * 4)));
    const yBand = Math.max(0, Math.min(3, Math.floor((bounds.y / project.height) * 4)));
    const areaRatio = (bounds.w * bounds.h) / (project.width * project.height);
    const sizeBand = areaRatio >= 0.2 ? 'large' : areaRatio >= 0.06 ? 'medium' : 'small';
    const layer = ev.layer;
    const semantic =
      layer.kind === 'illustration'
        ? `illustration:${layer.illustrationConfig?.preset ?? 'generic'}`
        : layer.kind === 'character'
          ? `character:${layer.characterConfig?.style ?? 'generic'}`
          : layer.kind === 'environment'
            ? `environment:${layer.environmentConfig?.preset ?? 'generic'}`
            : layer.kind === 'map-2d' || layer.kind === 'map-3d'
              ? `map:${layer.mapConfig?.style ?? 'generic'}`
              : layer.kind === 'object-3d'
                ? `object3d:${layer.threeConfig?.primitive ?? 'generic'}`
                : layer.kind === 'chart'
                  ? `chart:${layer.chartConfig?.chartType ?? 'generic'}`
                  : layer.kind;
    return `${semantic}@${xBand}${yBand}:${sizeBand}`;
  });
  return [...focalTokens, ...environmentTokens].sort().join('|');
}

function mapLegibilityIssues(scene: MotionScene): Array<{ layer: MotionLayer; reason: string }> {
  const issues: Array<{ layer: MotionLayer; reason: string }> = [];
  for (const layer of scene.layers) {
    if (!layer.visible || (layer.kind !== 'map-2d' && layer.kind !== 'map-3d') || !layer.mapConfig) continue;
    const cfg = layer.mapConfig;
    const mapWidth = layer.width * Math.abs(layer.scaleX);
    const mapHeight = layer.height * Math.abs(layer.scaleY);
    const pinCount = cfg.pins.length;
    const routeCount = cfg.routes.length;
    const countryLabelCount = cfg.highlightCountries.filter(item => item.label?.trim()).length;
    const hasLongPinLabel = cfg.pins.some(pin => pin.label.trim().length > 24 || (pin.sublabel?.trim().length ?? 0) > 30);
    const denseLabels = pinCount >= 4 || countryLabelCount >= 4;
    const denseRoutes = routeCount >= 3;
    const reasons: string[] = [];
    if ((denseLabels || denseRoutes) && (mapWidth < 480 || mapHeight < 300)) {
      reasons.push(`map canvas is only ${Math.round(mapWidth)}×${Math.round(mapHeight)}px for ${pinCount} pins, ${countryLabelCount} country labels and ${routeCount} routes`);
    }
    if (hasLongPinLabel && mapWidth < 640) {
      reasons.push('long pin labels are likely to be compressed or truncated in the available map width');
    }
    if (pinCount >= 8) {
      reasons.push('eight or more pin badges create a high risk of internal label overlap');
    }
    if (reasons.length > 0) issues.push({ layer, reason: reasons.join('; ') });
  }
  return issues;
}

function sceneHasQuantitativeSourceNote(scene: MotionScene): boolean {
  return scene.layers.some(layer => {
    if (!layer.visible || layer.kind !== 'text' || !layer.textConfig) return false;
    const text = [layer.name, layer.textConfig.content].join(' ');
    return /\b(source|sources|data source|based on|estimate|estimated|illustrative|methodology|reference)\b/i.test(text);
  });
}

function quantitativeGraphicIssues(scene: MotionScene): Array<{ layer: MotionLayer; reason: string }> {
  const hasSourceNote = sceneHasQuantitativeSourceNote(scene);
  const issues: Array<{ layer: MotionLayer; reason: string }> = [];
  for (const layer of scene.layers) {
    if (!layer.visible) continue;
    const reasons: string[] = [];
    if (layer.kind === 'chart' && layer.chartConfig) {
      if (!layer.chartConfig.title?.trim() && !layer.chartConfig.subtitle?.trim()) reasons.push('no clear metric title');
      if (!layer.chartConfig.unit?.trim()) reasons.push('no unit or measurement basis');
      if (layer.chartConfig.data.length === 0) reasons.push('no underlying data points');
    } else if (layer.kind === 'counter' && layer.counterConfig) {
      if (!layer.counterConfig.subtitle?.trim()) reasons.push('no metric label');
      if (!layer.counterConfig.prefix?.trim() && !layer.counterConfig.suffix?.trim()) reasons.push('no unit or measurement basis');
    } else if (
      layer.kind === 'gauge' &&
      layer.gaugeConfig &&
      ['dial', 'depth-ruler', 'resource-bar'].includes(layer.gaugeConfig.variant)
    ) {
      if (!layer.gaugeConfig.label.trim()) reasons.push('no metric label');
      if (!layer.gaugeConfig.unit?.trim()) reasons.push('no unit or measurement basis');
    }
    if (reasons.length > 0) {
      issues.push({ layer, reason: reasons.join(', ') });
    } else if (!hasSourceNote && (
      layer.kind === 'chart' || layer.kind === 'counter' ||
      (layer.kind === 'gauge' && layer.gaugeConfig && ['dial', 'depth-ruler', 'resource-bar'].includes(layer.gaugeConfig.variant))
    )) {
      issues.push({ layer, reason: 'no visible source, estimate, or methodology note in the scene' });
    }
  }
  return issues;
}

const COLLISION_EXEMPT_KINDS = new Set<MotionLayer['kind']>([
  'particles',
  'light-cone',
  'environment',
]);

function isFullFrameBackdrop(
  layer: MotionLayer,
  evaluated: { width: number; height: number; scaleX: number; scaleY: number },
  project: MotionProject,
): boolean {
  const normalizedName = layer.name.toLowerCase();
  const explicitlyBackdrop = /background|backdrop|canvas fill|stage base/.test(normalizedName);
  const coversFrame =
    evaluated.width * Math.abs(evaluated.scaleX) >= project.width * 0.88 &&
    evaluated.height * Math.abs(evaluated.scaleY) >= project.height * 0.72;
  return explicitlyBackdrop || (coversFrame && (layer.kind === 'shape' || layer.kind === 'svg'));
}

function rotatedBounds(layer: MotionLayer, evaluated: {
  x: number; y: number; width: number; height: number;
  scaleX: number; scaleY: number; rotation: number;
}): { x: number; y: number; w: number; h: number } {
  const width = Math.max(1, evaluated.width * Math.abs(evaluated.scaleX));
  const height = Math.max(1, evaluated.height * Math.abs(evaluated.scaleY));
  const radians = (evaluated.rotation * Math.PI) / 180;
  const cos = Math.cos(radians);
  const sin = Math.sin(radians);

  // Match the canvas transform: translate, rotate, scale, then offset by anchor.
  // Keep the signed scale for the centre offset so flipped layers stay aligned.
  const localCenterX = (0.5 - layer.anchorX) * evaluated.width * evaluated.scaleX;
  const localCenterY = (0.5 - layer.anchorY) * evaluated.height * evaluated.scaleY;
  const centerX = evaluated.x + localCenterX * cos - localCenterY * sin;
  const centerY = evaluated.y + localCenterX * sin + localCenterY * cos;
  const absCos = Math.abs(cos);
  const absSin = Math.abs(sin);

  return {
    x: centerX,
    y: centerY,
    w: width * absCos + height * absSin,
    h: width * absSin + height * absCos,
  };
}

function parseColorRgb(raw: string | undefined): { r: number; g: number; b: number; a: number } | null {
  if (!raw) return null;
  const s = raw.trim().toLowerCase();
  if (s === 'transparent' || s === 'none') return { r: 0, g: 0, b: 0, a: 0 };
  const hexMatch = /^#([0-9a-f]{3}|[0-9a-f]{6})$/.exec(s);
  if (hexMatch) {
    const h = hexMatch[1];
    if (h.length === 3) {
      return {
        r: parseInt(h[0] + h[0], 16),
        g: parseInt(h[1] + h[1], 16),
        b: parseInt(h[2] + h[2], 16),
        a: 1,
      };
    }
    return {
      r: parseInt(h.slice(0, 2), 16),
      g: parseInt(h.slice(2, 4), 16),
      b: parseInt(h.slice(4, 6), 16),
      a: 1,
    };
  }
  const rgbaMatch = /^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)(?:\s*,\s*([\d.]+))?\s*\)$/.exec(s);
  if (rgbaMatch) {
    return {
      r: Math.max(0, Math.min(255, Number(rgbaMatch[1]))),
      g: Math.max(0, Math.min(255, Number(rgbaMatch[2]))),
      b: Math.max(0, Math.min(255, Number(rgbaMatch[3]))),
      a: rgbaMatch[4] === undefined ? 1 : Math.max(0, Math.min(1, Number(rgbaMatch[4]))),
    };
  }
  return null;
}

function relativeLuminance(rgb: { r: number; g: number; b: number }): number {
  const chan = [rgb.r, rgb.g, rgb.b].map(v => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * chan[0] + 0.7152 * chan[1] + 0.0722 * chan[2];
}

function contrastRatioRgb(
  fg: { r: number; g: number; b: number },
  bg: { r: number; g: number; b: number },
): number {
  const l1 = relativeLuminance(fg);
  const l2 = relativeLuminance(bg);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

function blendOver(
  fg: { r: number; g: number; b: number; a: number },
  bg: { r: number; g: number; b: number },
): { r: number; g: number; b: number } {
  const a = fg.a;
  return {
    r: fg.r * a + bg.r * (1 - a),
    g: fg.g * a + bg.g * (1 - a),
    b: fg.b * a + bg.b * (1 - a),
  };
}

function resolveEffectiveBackdropColor(
  layer: MotionLayer,
  scene: MotionScene,
): { r: number; g: number; b: number } | null {
  const bgSpec = scene.background;
  let sceneBg =
    parseColorRgb(bgSpec?.color) ??
    { r: 11, g: 18, b: 32, a: 1 };
  const envLayer = scene.layers.find(l => l.visible && l.kind === 'environment' && l.environmentConfig);
  if (envLayer?.environmentConfig) {
    const envColor = parseColorRgb(envLayer.environmentConfig.skyColor || envLayer.environmentConfig.groundColor);
    if (envColor && envColor.a >= 0.8) {
      sceneBg = envColor;
    }
  }
  const ownBg = parseColorRgb(layer.backgroundColor);
  if (ownBg && ownBg.a >= 0.45) {
    return blendOver(ownBg, sceneBg);
  }
  // Check if this text layer sits inside a containing background card
  let bestCardBg: { r: number; g: number; b: number } | null = null;
  let bestZ = -Infinity;
  const textBox = { x: layer.x, y: layer.y, w: layer.width, h: layer.height };
  for (const candidate of scene.layers) {
    if (candidate.id === layer.id || !candidate.visible || candidate.zIndex >= layer.zIndex) continue;
    if (candidate.kind !== 'shape') continue;
    if (candidate.endMs <= layer.startMs || candidate.startMs >= layer.endMs) continue;
    const cBg = parseColorRgb(candidate.backgroundColor);
    if (!cBg || cBg.a < 0.45) continue;
    const ratio = computeBoxIntersectionRatio(textBox, {
      x: candidate.x,
      y: candidate.y,
      w: candidate.width,
      h: candidate.height,
    });
    if (ratio >= 0.85 && candidate.zIndex > bestZ) {
      bestZ = candidate.zIndex;
      bestCardBg = blendOver(cBg, sceneBg);
    }
  }
  if (bestCardBg) return bestCardBg;
  if (ownBg && ownBg.a > 0) return blendOver(ownBg, sceneBg);
  return sceneBg;
}

function estimateWrappedLineCount(content: string, fontSize: number, boxWidth: number): number {
  const usableW = Math.max(40, boxWidth - 20);
  const avgCharW = Math.max(5, fontSize * 0.56);
  const charsPerLine = Math.max(4, Math.floor(usableW / avgCharW));
  let lines = 0;
  for (const rawPara of content.split(/\n/)) {
    const words = rawPara.trim().split(/\s+/).filter(Boolean);
    if (words.length === 0) {
      lines += 1;
      continue;
    }
    let currentLen = 0;
    let paraLines = 1;
    for (const word of words) {
      if (currentLen === 0) {
        currentLen = word.length;
      } else if (currentLen + 1 + word.length <= charsPerLine) {
        currentLen += 1 + word.length;
      } else {
        paraLines += 1;
        currentLen = word.length;
      }
    }
    lines += paraLines;
  }
  return Math.max(1, lines);
}

/**
 * Programmatic Visual Stagnation & Production Craft QA Analyzer.
 * Samples every scene at 500ms intervals to detect static slideshow stalls (>4.5s without genuine
 * focal visual progression), focal bounding-box collisions, text walls, safe-area violations,
 * consecutive layout monotony, and widescreen horizontal collapse.
 */
export function analyzeMotionProjectVisualQa(
  project: MotionProject,
  options: { maxAllowedStaticGapMs?: number; sampleStepMs?: number } = {},
): MotionProjectVisualQaReport {
  const maxAllowedStaticGapMs = options.maxAllowedStaticGapMs ?? 4500;
  const sampleStepMs = options.sampleStepMs ?? 500;
  const issues: MotionVisualQaIssue[] = [];
  const sceneReports: MotionSceneVisualQaReport[] = [];
  const isWide = project.width > project.height;

  let projectMaxGap = 0;
  let totalBeats = 0;
  let prevLayoutSignature = '';
  let prevVisualGrammarSignature = '';

  // Retired style metadata must not block replay of compiled scenes, but it must be visible
  // so future AI revisions can request an explicit alias or migration instead of guessing.
  for (const [field, styleId] of [
    ['primaryStyleId', project.aiMeta?.primaryStyleId],
    ['secondaryStyleId', project.aiMeta?.secondaryStyleId],
  ] as const) {
    if (styleId !== undefined && !MOTION_STYLE_LIBRARY.some(style => style.id === styleId)) {
      issues.push({
        severity: 'warning',
        code: 'STYLE_METADATA_UNRESOLVED',
        message: `Project retains unrecognized ${field} "${styleId}". Existing compiled scenes remain renderable; style-based regeneration requires an explicit compatibility alias or migration.`,
      });
    }
  }

  // Validate registry-backed references and report explicit compatibility defaults
  // used by older schema-v1 projects that did not persist a preset/primitive ID.
  const reportLegacyAssetDefault = (
    sceneId: string,
    sceneIndex: number,
    layerId: string,
    layerName: string,
    assetId: string,
    domain: '2d' | '3d',
  ) => {
    issues.push({
      severity: 'warning',
      code: 'LEGACY_ASSET_DEFAULT_APPLIED',
      sceneId,
      sceneIndex,
      layerIds: [layerId],
      message: `Layer "${layerName}" has no explicit ${domain.toUpperCase()} asset reference; compatibility default "${assetId}" is being used. Save an explicit asset ID to remove this warning.`,
    });
  };

  for (const [sceneIndex, scene] of project.scenes.entries()) {
    for (const layer of scene.layers) {
      if (!layer.visible) continue;
      let requestedId: string | undefined;
      let expectedDomain: '2d' | '3d' | undefined;
      if (layer.kind === 'illustration' || layer.kind === 'icon') {
        requestedId = layer.illustrationConfig?.preset;
        expectedDomain = '2d';
        if (requestedId === undefined) {
          requestedId = MOTION_LEGACY_ASSET_DEFAULTS[layer.kind];
          reportLegacyAssetDefault(scene.id, sceneIndex, layer.id, layer.name, requestedId, '2d');
        }
      } else if (layer.kind === 'evidence-card') {
        requestedId = layer.evidenceConfig?.illustrationPreset;
        expectedDomain = '2d';
      } else if (layer.kind === 'object-3d') {
        requestedId = layer.threeConfig?.primitive;
        expectedDomain = '3d';
        if (requestedId === undefined) {
          requestedId = MOTION_LEGACY_ASSET_DEFAULTS.object3d;
          reportLegacyAssetDefault(scene.id, sceneIndex, layer.id, layer.name, requestedId, '3d');
        }
      } else if (layer.kind === 'map-3d') {
        const mapStyle = layer.mapConfig?.style;
        if (
          mapStyle !== undefined &&
          !['editorial-flat', 'dark-radar', 'satellite-relief', 'globe-3d'].includes(mapStyle)
        ) {
          issues.push({
            severity: 'error',
            code: 'ASSET_RESOLUTION_FAILURE',
            sceneId: scene.id,
            sceneIndex,
            layerIds: [layer.id],
            message: `Layer "${layer.name}" references unknown 3D map style "${String(mapStyle)}".`,
          });
          continue;
        }
        requestedId = mapStyle === 'globe-3d' ? 'globe' : MOTION_LEGACY_ASSET_DEFAULTS.map3d;
        expectedDomain = '3d';
        if (mapStyle === undefined) {
          reportLegacyAssetDefault(scene.id, sceneIndex, layer.id, layer.name, requestedId, '3d');
        }
      }
      if (requestedId === undefined || !expectedDomain) continue;
      const asset = getMotionAssetById(requestedId);
      if (!asset || asset.domain !== expectedDomain) {
        issues.push({
          severity: 'error',
          code: 'ASSET_RESOLUTION_FAILURE',
          sceneId: scene.id,
          sceneIndex,
          layerIds: [layer.id],
          message: `Layer "${layer.name}" references unknown or incompatible ${expectedDomain.toUpperCase()} asset "${requestedId}". Select a registered ${expectedDomain.toUpperCase()} asset; renderer substitutions are not permitted.`,
        });
      }
    }
  }

  // A recurring character ID represents one visual identity across the project.
  // Pose, expression, facing and scene staging may evolve; core design attributes should not.
  const characterIdentity = new Map<string, { signature: string; layerIds: string[]; name: string }>();
  for (const scene of project.scenes) {
    for (const layer of scene.layers) {
      const character = layer.kind === 'character' ? layer.characterConfig : undefined;
      if (!character?.characterId) continue;
      const canonicalProfile = resolveMotionCharacterProfile(character.characterId);
      if (canonicalProfile) {
        const canonical = canonicalProfile.config;
        const canonicalMatches = character.name === canonical.name && character.style === canonical.style &&
          character.primaryColor.toLowerCase() === canonical.primaryColor.toLowerCase() &&
          character.secondaryColor.toLowerCase() === canonical.secondaryColor.toLowerCase() &&
          (character.skinColor ?? '').toLowerCase() === (canonical.skinColor ?? '').toLowerCase() &&
          (character.hairColor ?? '').toLowerCase() === (canonical.hairColor ?? '').toLowerCase() &&
          (character.accentColor ?? '').toLowerCase() === (canonical.accentColor ?? '').toLowerCase() &&
          (character.hairStyle ?? '') === (canonical.hairStyle ?? '') &&
          (character.bodyType ?? '') === (canonical.bodyType ?? '') &&
          (character.wardrobe ?? '') === (canonical.wardrobe ?? '') &&
          (character.identitySeed ?? 0) === (canonical.identitySeed ?? 0);
        if (!canonicalMatches) {
          const existing = characterIdentity.get(character.characterId);
          characterIdentity.set(character.characterId, { signature: '__drift__', layerIds: [...(existing?.layerIds ?? []), layer.id], name: character.name ?? character.characterId });
          continue;
        }
      }
      const signature = JSON.stringify({
        name: character.name ?? '',
        style: character.style,
        primaryColor: character.primaryColor.toLowerCase(),
        secondaryColor: character.secondaryColor.toLowerCase(),
        skinColor: character.skinColor?.toLowerCase() ?? '',
        hairColor: character.hairColor?.toLowerCase() ?? '',
        accentColor: character.accentColor?.toLowerCase() ?? '',
        hairStyle: character.hairStyle ?? '',
        bodyType: character.bodyType ?? '',
        wardrobe: character.wardrobe ?? '',
        identitySeed: character.identitySeed ?? null,
      });
      const existing = characterIdentity.get(character.characterId);
      if (!existing) {
        characterIdentity.set(character.characterId, {
          signature,
          layerIds: [layer.id],
          name: character.name || character.characterId,
        });
      } else {
        existing.layerIds.push(layer.id);
        if (existing.signature !== signature) {
          existing.signature = '__drift__';
        }
      }
    }
  }
  for (const [characterId, identity] of characterIdentity) {
    if (identity.signature === '__drift__') {
      issues.push({
        severity: 'warning',
        code: 'CHARACTER_IDENTITY_DRIFT',
        layerIds: identity.layerIds,
        message: `Recurring character "${identity.name}" (${characterId}) changes core visual identity across layers. Keep style, defining colours, hair, body type, wardrobe and identity seed consistent; vary pose, expression, facing and staging instead.`,
      });
    }
  }

  project.scenes.forEach((scene, sceneIndex) => {
    const characterLayers = scene.layers.filter(
      layer => layer.kind === 'character' && layer.characterConfig?.characterId,
    );
    const interactionGroups = new Map<string, MotionLayer[]>();
    const malformedInteractionLayers: string[] = [];
    for (const layer of characterLayers) {
      const config = layer.characterConfig!;
      const groupId = config.interactionGroupId?.trim();
      if (!groupId && !config.interactionRole) continue;
      if (!groupId || !config.interactionRole) {
        malformedInteractionLayers.push(layer.id);
        continue;
      }
      const members = interactionGroups.get(groupId) ?? [];
      members.push(layer);
      interactionGroups.set(groupId, members);
    }
    if (malformedInteractionLayers.length > 0) {
      issues.push({
        severity: 'warning',
        code: 'CHARACTER_INTERACTION_INVALID',
        sceneId: scene.id,
        sceneIndex,
        layerIds: malformedInteractionLayers,
        message: 'Character interaction metadata must provide both a non-empty interaction group ID and an interaction role.',
      });
    }
    for (const [groupId, members] of interactionGroups) {
      const reasons: string[] = [];
      if (members.length !== 2) {
        reasons.push(`expected exactly two participants, found ${members.length}`);
      } else {
        const [first, second] = members;
        const firstConfig = first.characterConfig!;
        const secondConfig = second.characterConfig!;
        const roles = [firstConfig.interactionRole, secondConfig.interactionRole];
        if (roles.filter(role => role === 'giver').length !== 1 || roles.filter(role => role === 'receiver').length !== 1) {
          reasons.push('expected exactly one giver and one receiver');
        }
        if (firstConfig.characterId === secondConfig.characterId) {
          reasons.push('participants must represent two distinct character identities');
        }
        if ((first.startMs ?? 0) !== (second.startMs ?? 0) || (first.endMs ?? scene.durationMs) !== (second.endMs ?? scene.durationMs)) {
          reasons.push('participants must share the same active interval');
        }
        if (!firstConfig.prop || firstConfig.prop === 'none' || firstConfig.prop !== secondConfig.prop) {
          reasons.push('participants must reference the same non-empty prop');
        }
        const left = first.x <= second.x ? first : second;
        const right = left === first ? second : first;
        if (left.x === right.x || left.characterConfig?.facing !== 'right' || right.characterConfig?.facing !== 'left') {
          reasons.push('participants must be staged on opposite sides and face one another');
        }
      }
      if (reasons.length > 0) {
        issues.push({
          severity: 'warning',
          code: 'CHARACTER_INTERACTION_INVALID',
          sceneId: scene.id,
          sceneIndex,
          layerIds: members.map(layer => layer.id),
          message: `Character interaction "${groupId}" is incomplete: ${reasons.join('; ')}.`,
        });
      }
    }
    const groupStagingPairs: string[] = [];
    for (let i = 0; i < characterLayers.length; i += 1) {
      const a = characterLayers[i];
      const aConfig = a.characterConfig!;
      for (let j = i + 1; j < characterLayers.length; j += 1) {
        const b = characterLayers[j];
        const bConfig = b.characterConfig!;
        if (aConfig.characterId === bConfig.characterId) continue;

        const overlapStart = Math.max(a.startMs ?? 0, b.startMs ?? 0);
        const overlapEnd = Math.min(a.endMs ?? scene.durationMs, b.endMs ?? scene.durationMs);
        if (overlapEnd - overlapStart < 1000) continue;

        const centerDistance = Math.hypot(a.x - b.x, a.y - b.y);
        const stagingThreshold = Math.max(28, Math.min(a.width, a.height, b.width, b.height) * 0.12);
        const sameActing =
          aConfig.pose === bConfig.pose &&
          aConfig.expression === bConfig.expression &&
          aConfig.facing === bConfig.facing;
        if (centerDistance <= stagingThreshold && sameActing) {
          groupStagingPairs.push(a.id, b.id);
        }
      }
    }
    if (groupStagingPairs.length > 0) {
      issues.push({
        severity: 'warning',
        code: 'CHARACTER_GROUP_STAGING',
        sceneId: scene.id,
        sceneIndex,
        layerIds: [...new Set(groupStagingPairs)],
        message: 'Distinct characters occupy nearly the same position and share the same pose/facing for at least one second. Review group blocking so participants have clear, intentional positions and varied actions.',
      });
    }
    const dur = Math.max(500, scene.durationMs);
    const baseScene = stripSecondaryMotion(scene);
    let lastMeaningfulChangeMs = 0;
    let maxStaticGapMs = 0;
    let stagnantStartMs = 0;
    let stagnantEndMs = 0;
    let stagnantFocalLayers: string[] = [];
    let visualBeatCount = 1; // opening beat at t=0
    let prevSig = captureSignature(baseScene, sceneIndex, 0, project.height);

    for (let t = sampleStepMs; t <= dur; t += sampleStepMs) {
      const sampleT = Math.min(dur, t);
      const sig = captureSignature(baseScene, sceneIndex, sampleT, project.height);
      if (hasMeaningfulVisualChange(prevSig, sig)) {
        const gap = sampleT - lastMeaningfulChangeMs;
        if (gap > maxStaticGapMs) {
          maxStaticGapMs = gap;
          stagnantStartMs = lastMeaningfulChangeMs;
          stagnantEndMs = sampleT;
          stagnantFocalLayers = Array.from(prevSig.focalState.keys());
        }
        if (sampleT - lastMeaningfulChangeMs >= 900) {
          visualBeatCount += 1;
        }
        lastMeaningfulChangeMs = sampleT;
        prevSig = sig;
      } else {
        const gap = sampleT - lastMeaningfulChangeMs;
        if (gap > maxStaticGapMs) {
          maxStaticGapMs = gap;
          stagnantStartMs = lastMeaningfulChangeMs;
          stagnantEndMs = sampleT;
          stagnantFocalLayers = Array.from(sig.focalState.keys());
        }
      }
    }

    if (maxStaticGapMs > projectMaxGap) projectMaxGap = maxStaticGapMs;
    totalBeats += visualBeatCount;

    const dominantKinds = Array.from(
      new Set(
        scene.layers
          .filter(l => !DECORATIVE_KINDS.has(l.kind) && l.kind !== 'text' && l.kind !== 'shape')
          .map(l => l.kind),
      ),
    );
    const hasEnvironmentOrWorld = scene.layers.some(
      l => l.kind === 'environment' || l.kind === 'map-2d' || l.kind === 'map-3d' || l.kind === 'object-3d',
    );
    const hasCameraMotion = scene.camera.tracks.some(tr => tr.keyframes.length >= 2);

    // 1. Stagnation check
    let scenePassed = true;
    const stagnantInterval: [number, number] | undefined =
      maxStaticGapMs > 0 ? [stagnantStartMs, stagnantEndMs] : undefined;
    if (dur >= 5500 && maxStaticGapMs > maxAllowedStaticGapMs) {
      scenePassed = false;
      const focalNames = stagnantFocalLayers
        .map(id => scene.layers.find(l => l.id === id)?.name || id)
        .slice(0, 4);
      issues.push({
        severity: 'error',
        code: 'VISUAL_STAGNATION',
        sceneId: scene.id,
        sceneIndex,
        intervalMs: stagnantInterval,
        layerIds: stagnantFocalLayers,
        message: `Scene "${scene.name}" stays visually stagnant for ${(maxStaticGapMs / 1000).toFixed(1)}s [${stagnantStartMs}ms..${stagnantEndMs}ms] (limit ${(maxAllowedStaticGapMs / 1000).toFixed(1)}s)${focalNames.length ? ` · active focal layers: ${focalNames.join(', ')}` : ''}.`,
      });
    }

    // 2. Beat progression check for scenes >= 6s
    if (dur >= 6000 && visualBeatCount < 2) {
      scenePassed = false;
      issues.push({
        severity: 'error',
        code: 'MISSING_BEAT_PROGRESSION',
        sceneId: scene.id,
        sceneIndex,
        message: `Scene "${scene.name}" (${(dur / 1000).toFixed(1)}s) lacks multi-beat visual progression.`,
      });
    }

    // 3. Focal overlap / collision check. Use dense timeline samples plus authored keyframes.
    const reportedPairs = new Set<string>();
    // A 10% scene sampling interval misses short collisions in fast transitions.
    // Sample at 100ms intervals and at authored geometry/visibility keyframes so
    // collision checks align with the moments where the layout actually changes.
    const collisionSampleTimes = new Set<number>([0, dur]);
    for (let sampleMs = 100; sampleMs < dur; sampleMs += 100) {
      collisionSampleTimes.add(sampleMs);
    }
    for (const layer of scene.layers) {
      for (const track of layer.tracks) {
        if (!['x', 'y', 'width', 'height', 'scaleX', 'scaleY', 'rotation', 'opacity', 'visible'].includes(track.property)) continue;
        for (const keyframe of track.keyframes) {
          if (keyframe.timeMs >= 0 && keyframe.timeMs <= dur) {
            collisionSampleTimes.add(keyframe.timeMs);
          }
        }
      }
    }
    const reportedOverlayPairs = new Set<string>();
    for (const sampleTimeMs of Array.from(collisionSampleTimes).sort((a, b) => a - b)) {
      const evalFrame = evaluateSceneAtTime(baseScene, sceneIndex, sampleTimeMs);
      const collidable = evalFrame.layers.filter(ev => {
        if (!ev.visible || ev.opacity < 0.25) return false;
        if (COLLISION_EXEMPT_KINDS.has(ev.layer.kind)) return false;
        // Path primitives draw in absolute composition coordinates rather than
        // through the layer's anchored rectangular transform; their layer box is
        // not a valid collision proxy.
        if (ev.layer.kind === 'path') return false;
        if (isFullFrameBackdrop(ev.layer, ev, project)) return false;
        return true;
      });
      for (let i = 0; i < collidable.length; i += 1) {
        for (let j = i + 1; j < collidable.length; j += 1) {
          const a = collidable[i];
          const b = collidable[j];
          // Pose variants of one character intentionally overlap during cross-fades.
          // They represent a single semantic subject, not two competing focal objects.
          const sameCharacter =
            a.layer.kind === 'character' &&
            b.layer.kind === 'character' &&
            Boolean(a.layer.characterConfig?.characterId) &&
            a.layer.characterConfig?.characterId === b.layer.characterConfig?.characterId;
          if (sameCharacter) continue;
          const pairKey = [a.layer.id, b.layer.id].sort().join('::');
          if (reportedPairs.has(pairKey)) continue;
          const aBounds = rotatedBounds(a.layer, a);
          const bBounds = rotatedBounds(b.layer, b);
          const ratio = computeBoxIntersectionRatio(aBounds, bBounds);
          const aOverlayRole = getMotionOverlayRole(a.layer);
          const bOverlayRole = getMotionOverlayRole(b.layer);
          if (aOverlayRole && bOverlayRole && ratio >= 0.08) {
            const aPriority = OVERLAY_ROLE_PRIORITY[aOverlayRole];
            const bPriority = OVERLAY_ROLE_PRIORITY[bOverlayRole];
            if (aPriority !== bPriority) {
              const overlayPairKey = [a.layer.id, b.layer.id].sort().join('::');
              if (!reportedOverlayPairs.has(overlayPairKey)) {
                reportedOverlayPairs.add(overlayPairKey);
                const lower = aPriority < bPriority ? a : b;
                const higher = aPriority < bPriority ? b : a;
                issues.push({
                  severity: 'warning',
                  code: 'OVERLAY_PRIORITY_CONFLICT',
                  sceneId: scene.id,
                  sceneIndex,
                  layerIds: [higher.layer.id, lower.layer.id],
                  message: `${higher.layer.name} (${aPriority < bPriority ? bOverlayRole : aOverlayRole}) overlaps ${lower.layer.name} (${aPriority < bPriority ? aOverlayRole : bOverlayRole}) in "${scene.name}". Preserve the higher-priority information and reposition, shorten, or suppress the lower-priority overlay during this interval.`,
                });
              }
            }
          }
          // Fully contained layers are commonly intentional (text on cards, icons on badges).
          const aContainsB = ratio >= 0.98 && aBounds.w * aBounds.h > bBounds.w * bBounds.h;
          const bContainsA = ratio >= 0.98 && bBounds.w * bBounds.h > aBounds.w * aBounds.h;
          if (ratio >= 0.34 && !aContainsB && !bContainsA) {
            reportedPairs.add(pairKey);
            const aIsText = a.layer.kind === 'text';
            const bIsText = b.layer.kind === 'text';
            const collisionCode = aIsText && bIsText
              ? 'TEXT_COLLISION'
              : aIsText || bIsText
                ? 'TEXT_FOCAL_COLLISION'
                : 'FOCAL_COLLISION';
            issues.push({
              severity: 'warning',
              code: collisionCode,
              sceneId: scene.id,
              sceneIndex,
              message: `Layers "${a.layer.name}" and "${b.layer.name}" overlap by ${Math.round(ratio * 100)}% in "${scene.name}" (sampled at ${sampleTimeMs}ms).`,
            });
          }
        }
      }
    }

    // 3b. Map labels are rendered inside the map layer, so ordinary layer-box collision QA cannot see internal density.
    for (const item of mapLegibilityIssues(scene)) {
      issues.push({
        severity: 'warning',
        code: 'MAP_LEGIBILITY_RISK',
        sceneId: scene.id,
        sceneIndex,
        layerIds: [item.layer.id],
        message: `Map "${item.layer.name}" in "${scene.name}" has a readability risk: ${item.reason}. Enlarge the map, reduce simultaneous labels/routes, or reveal geographic information progressively.`,
      });
    }

    // Human-centred story beats should not be reduced to documents, dashboards or abstract symbols alone.
    const humanStoryCue = /\b(human cost|civilian|refugee|displacement|diplomac\w*|family|community|people|population|survivor|worker|patient|student|soldier|leader|researcher|doctor|volunteer|participant|negotiat\w*|evacuat\w*|famine|hunger)\b/i;
    const humanStoryText = `${scene.name} ${scene.notes ?? ''}`;
    if (humanStoryCue.test(humanStoryText)) {
      const hasHumanRepresentation = scene.layers.some(layer => {
        if (!layer.visible) return false;
        if (layer.kind === 'character') return true;
        const descriptiveText = [
          layer.name,
          layer.mediaConfig?.caption,
          layer.illustrationConfig?.label,
          layer.evidenceConfig?.title,
          layer.evidenceConfig?.subtitle,
        ].filter(Boolean).join(' ');
        return (layer.kind === 'image' || layer.kind === 'video' || layer.kind === 'illustration' || layer.kind === 'evidence-card') &&
          humanStoryCue.test(descriptiveText);
      });
      if (!hasHumanRepresentation) {
        issues.push({
          severity: 'warning',
          code: 'HUMAN_STORY_WITHOUT_PEOPLE',
          sceneId: scene.id,
          sceneIndex,
          message: `Scene "${scene.name}" describes a human-centred story beat but has no explicit character or contextually identified human visual. Consider respectful, story-appropriate people or group representation without inventing historical likenesses.`,
        });
      }
    }

    // 3c. Required-Subject Presence, Visibility/Scale/Clipping/Occlusion, Animation, and Semantic Mismatch QA
    const pd = scene.productionDirection;
    const requiredSubjects = pd?.requiredSubjects ?? [];
    const forbiddenAssetIds = new Set(pd?.visualAcceptance?.forbiddenAssetIds ?? []);
    const sceneCorpus = `${scene.name} ${scene.notes ?? ''} ${pd?.environmentSpec?.setting ?? ''}`.toLowerCase();
    const isGroundTrafficScene =
      Boolean(pd?.environmentSpec?.roadCorridor || pd?.environmentSpec?.groundPlane === 'road') ||
      (/\b(highway|freeway|motorway|roadway|car|cars|vehicle|vehicles|phantom\s*jam|braking\s*wave|traffic\s+(?:jam|wave|congestion|slowdown))\b/i.test(sceneCorpus) &&
        !/\b(internet|network|data|packet|fiber|subsea|submarine|undersea|cable|mesh|server|airplane|aircraft|boeing|727|flight\s*\d+|airport|runway|satellite|orbit|gps|maritime|shipping)\b/i.test(sceneCorpus));

    // Check explicit forbiddenAssetIds and glaring cross-domain semantic mismatches
    for (const layer of scene.layers) {
      if (!layer.visible || layer.opacity < 0.15) continue;
      const layerAssetId =
        layer.illustrationConfig?.preset ||
        layer.threeConfig?.primitive ||
        layer.evidenceConfig?.illustrationPreset;
      if (layerAssetId && forbiddenAssetIds.has(layerAssetId)) {
        scenePassed = false;
        issues.push({
          severity: 'error',
          code: 'SEMANTIC_ASSET_MISMATCH',
          sceneId: scene.id,
          sceneIndex,
          layerIds: [layer.id],
          message: `Layer "${layer.name}" in "${scene.name}" uses forbidden off-domain asset "${layerAssetId}".`,
        });
      } else if (isGroundTrafficScene) {
        const isWorldMapMismatch = layer.kind === 'map-2d' && layer.mapConfig?.region === 'world';
        const isAerospaceMismatch =
          layerAssetId === 'orbital-satellite' ||
          layerAssetId === 'jet-727' ||
          layerAssetId === 'control-tower';
        if (isWorldMapMismatch || isAerospaceMismatch) {
          scenePassed = false;
          issues.push({
            severity: 'error',
            code: 'SEMANTIC_ASSET_MISMATCH',
            sceneId: scene.id,
            sceneIndex,
            layerIds: [layer.id],
            message: `Ground traffic scene "${scene.name}" contains mismatched aerospace/world-map visual "${layerAssetId || layer.kind}" (${layer.name}).`,
          });
        }
      }
    }

    if (pd?.environmentSpec?.roadCorridor) {
      const hasRoadEnv = scene.layers.some(
        l => l.visible && l.kind === 'environment' && l.environmentConfig?.roadCorridor,
      );
      if (!hasRoadEnv) {
        issues.push({
          severity: 'info',
          code: 'VISUAL_ADVISORY',
          sceneId: scene.id,
          sceneIndex,
          message: `Scene "${scene.name}" declares environmentSpec.roadCorridor but has no active roadCorridor environment layer.`,
        });
      }
    }

    const viewportArea = Math.max(1, project.width * project.height);
    for (const subject of requiredSubjects) {
      if (subject.role === 'environment') continue;
      const sem = resolveSemanticMotionAsset(subject.preferredAssetId || subject.semanticConcept);
      const expectedAssetId = subject.preferredAssetId || sem.resolvedId;
      const matchingLayers = scene.layers.filter(layer => {
        if (!layer.visible) return false;
        if (layer.subjectId === subject.id) return true;
        if (expectedAssetId) {
          if (layer.illustrationConfig?.preset === expectedAssetId) return true;
          if (layer.threeConfig?.primitive === expectedAssetId) return true;
          if (layer.threeConfig?.gltfAsset?.id === expectedAssetId) return true;
          if (layer.evidenceConfig?.illustrationPreset === expectedAssetId) return true;
        }
        if (layer.kind === 'character' && /person|doctor|nurse|student|farmer|worker|presenter|character|driver/i.test(subject.semanticConcept)) {
          return true;
        }
        return false;
      });

      if (matchingLayers.length === 0) {
        if (subject.role === 'primary' || pd?.visualAcceptance?.requireAllPrimarySubjects !== false) {
          scenePassed = false;
          issues.push({
            severity: 'error',
            code: 'REQUIRED_SUBJECT_MISSING',
            sceneId: scene.id,
            sceneIndex,
            message: `Required subject "${subject.label}" (${expectedAssetId || subject.semanticConcept}) is missing from scene "${scene.name}".`,
          });
        }
        continue;
      }

      // Visibility, scale, clipping & occlusion check across sampled timestamps
      const minAreaRatio = subject.minAreaRatio ?? 0.008;
      const subjectCheckTimes = [
        Math.round(dur * 0.15),
        Math.round(dur * 0.45),
        Math.round(dur * 0.75),
      ];
      let visibleInFrameSamples = 0;
      let validScaleSamples = 0;
      let nonOccludedSamples = 0;

      for (const tMs of subjectCheckTimes) {
        const evalFrame = evaluateSceneAtTime(baseScene, sceneIndex, Math.min(dur, Math.max(0, tMs)));
        let sampleHasVisible = false;
        let sampleHasScale = false;
        let sampleHasNonOccluded = false;

        for (const mLayer of matchingLayers) {
          const ev = evalFrame.layers.find(el => el.layer.id === mLayer.id);
          if (!ev || !ev.visible || ev.opacity < 0.2) continue;
          const b = rotatedBounds(mLayer, ev);
          const bLeft = b.x - b.w / 2;
          const bTop = b.y - b.h / 2;
          const bRight = b.x + b.w / 2;
          const bBottom = b.y + b.h / 2;
          const bx1 = Math.max(0, bLeft);
          const by1 = Math.max(0, bTop);
          const bx2 = Math.min(project.width, bRight);
          const by2 = Math.min(project.height, bBottom);
          const clippedW = Math.max(0, bx2 - bx1);
          const clippedH = Math.max(0, by2 - by1);
          const rawArea = Math.max(1, b.w * b.h);
          const visibleArea = clippedW * clippedH;
          const visibleFrac = visibleArea / rawArea;
          if (visibleFrac >= 0.65) {
            sampleHasVisible = true;
          }
          if (visibleArea / viewportArea >= minAreaRatio) {
            sampleHasScale = true;
          }
          // Occlusion check against higher-z opaque non-text/non-background layers
          const occluded = evalFrame.layers.some(other => {
            if (other.layer.id === mLayer.id || !other.visible || other.opacity < 0.85) return false;
            if (other.layer.zIndex <= mLayer.zIndex) return false;
            if (COLLISION_EXEMPT_KINDS.has(other.layer.kind) || other.layer.kind === 'path' || other.layer.kind === 'text') return false;
            if (isFullFrameBackdrop(other.layer, other, project)) return false;
            const ob = rotatedBounds(other.layer, other);
            const ix1 = Math.max(bLeft, ob.x - ob.w / 2);
            const iy1 = Math.max(bTop, ob.y - ob.h / 2);
            const ix2 = Math.min(bRight, ob.x + ob.w / 2);
            const iy2 = Math.min(bBottom, ob.y + ob.h / 2);
            const interArea = Math.max(0, ix2 - ix1) * Math.max(0, iy2 - iy1);
            return interArea / rawArea > 0.75;
          });
          if (!occluded) {
            sampleHasNonOccluded = true;
          }
        }
        if (sampleHasVisible) visibleInFrameSamples += 1;
        if (sampleHasScale) validScaleSamples += 1;
        if (sampleHasNonOccluded) nonOccludedSamples += 1;
      }

      if (visibleInFrameSamples === 0 || validScaleSamples === 0 || nonOccludedSamples === 0) {
        scenePassed = false;
        const reason =
          visibleInFrameSamples === 0
            ? 'off-screen, invisible, or clipped >35%'
            : validScaleSamples === 0
              ? `smaller than minimum legible area (${(minAreaRatio * 100).toFixed(1)}% of frame)`
              : 'occluded >75% by an overlapping foreground layer';
        issues.push({
          severity: 'error',
          code: 'SUBJECT_VISIBILITY_FAILURE',
          sceneId: scene.id,
          sceneIndex,
          layerIds: matchingLayers.map(l => l.id),
          message: `Required subject "${subject.label}" in "${scene.name}" failed visibility check (${reason}).`,
        });
      }

      // Subject animation check when mustAnimate or visualAcceptance.requireSubjectMotion is true
      const mustAnimate = Boolean(subject.mustAnimate || pd?.visualAcceptance?.requireSubjectMotion);
      if (mustAnimate && dur >= 2500) {
        const motionTimes = [
          Math.round(dur * 0.1),
          Math.round(dur * 0.35),
          Math.round(dur * 0.65),
          Math.round(dur * 0.9),
        ];
        let anyLayerAnimated = false;
        for (const mLayer of matchingLayers) {
          if (typeof mLayer.illustrationConfig?.brakeLightAtMs === 'number') {
            anyLayerAnimated = true;
            break;
          }
          if (mLayer.kind === 'object-3d' && ((mLayer.threeConfig?.spinSpeed ?? 0) > 0 || (mLayer.threeConfig?.animationBehaviors?.length ?? 0) > 0 || (mLayer.threeConfig?.turntable != null && !mLayer.threeConfig.turntable.paused && mLayer.threeConfig.turntable.speed !== 0))) {
            anyLayerAnimated = true;
            break;
          }
          const snaps = motionTimes.map(tMs => {
            const ef = evaluateSceneAtTime(baseScene, sceneIndex, Math.min(dur, Math.max(0, tMs)));
            return ef.layers.find(el => el.layer.id === mLayer.id);
          }).filter(Boolean);
          if (snaps.length >= 2) {
            const first = snaps[0]!;
            for (let k = 1; k < snaps.length; k += 1) {
              const cur = snaps[k]!;
              const posDelta = Math.hypot(cur.x - first.x, cur.y - first.y);
              const scaleDelta = Math.abs(cur.scaleX - first.scaleX) + Math.abs(cur.scaleY - first.scaleY);
              const rotDelta = Math.abs(cur.rotation - first.rotation);
              const hasPathAnim = layerHasSubstantivePathAnimation(mLayer);
              const hasRevealAnim = layerHasSubstantiveRevealAnimation(mLayer, cur.localTimeMs);
              const progDelta =
                (hasPathAnim ? Math.abs(cur.pathProgress - first.pathProgress) : 0) +
                (hasRevealAnim ? Math.abs(cur.revealProgress - first.revealProgress) : 0);
              if (posDelta >= 10 || scaleDelta >= 0.04 || rotDelta >= 2 || progDelta >= 0.1) {
                anyLayerAnimated = true;
                break;
              }
            }
          }
          if (anyLayerAnimated) break;
        }
        if (!anyLayerAnimated) {
          scenePassed = false;
          issues.push({
            severity: 'error',
            code: 'REQUIRED_SUBJECT_STATIC',
            sceneId: scene.id,
            sceneIndex,
            layerIds: matchingLayers.map(l => l.id),
            message: `Required subject "${subject.label}" in "${scene.name}" is marked mustAnimate but shows no meaningful position, scale, rotation, or state animation across the scene.`,
          });
        }
      }
    }

    // 4. Quantitative graphics must explain what is measured and where the value comes from.
    for (const item of quantitativeGraphicIssues(scene)) {
      issues.push({
        severity: 'warning',
        code: 'UNSUPPORTED_QUANTITATIVE_GRAPHIC',
        sceneId: scene.id,
        sceneIndex,
        layerIds: [item.layer.id],
        message: `Quantitative graphic "${item.layer.name}" in "${scene.name}" is not adequately explained: ${item.reason}. Add a precise label, unit/basis, and a visible source or methodology note; do not present illustrative values as historical fact.`,
      });
    }

    // 5. Wall-of-text, safe-area & resolution-scaled typography readability checks
    const refScale = Math.min(project.width, project.height) / 1080;
    for (const layer of scene.layers) {
      if (layer.kind === 'text' && layer.textConfig) {
        const content = layer.textConfig.content.trim();
        const contentLen = content.length;
        const lowerName = layer.name.toLowerCase();
        const fontSize = layer.textConfig.fontSize;
        if (contentLen > 165) {
          issues.push({
            severity: 'warning',
            code: 'WALL_OF_TEXT',
            sceneId: scene.id,
            sceneIndex,
            layerIds: [layer.id],
            message: `Text layer "${layer.name}" in "${scene.name}" has ${contentLen} characters; split across shorter beat chunks.`,
          });
        }

        // Resolution-scaled comfortable minimum font sizes (reference 1080px short edge)
        const isSubtitle = lowerName.includes('subtitle') || lowerName.includes('caption');
        const isTitle = lowerName.includes('scene title') || lowerName.includes('main title');
        const isFootnote = lowerName.includes('source note') || lowerName.includes('accuracy note');
        const isHudOrEyebrow = lowerName.includes('dateline') || lowerName.includes('eyebrow') || lowerName.includes('beat readout');
        const minRefPx = isTitle
          ? 36
          : isSubtitle
            ? 28
            : isFootnote
              ? 18
              : isHudOrEyebrow
                ? 19
                : 22;
        const minScaledPx = Math.max(12, Math.round(minRefPx * refScale));
        if (fontSize < minScaledPx) {
          issues.push({
            severity: 'warning',
            code: 'SMALL_FONT_SIZE',
            sceneId: scene.id,
            sceneIndex,
            layerIds: [layer.id],
            message: `Text layer "${layer.name}" in "${scene.name}" uses ${fontSize}px font (below readable minimum ${minScaledPx}px at ${project.width}x${project.height}).`,
          });
        }

        // Estimated text wrap overflow against container height
        const estLines = estimateWrappedLineCount(content, fontSize, layer.width);
        const estHeight = estLines * fontSize * (layer.textConfig.lineHeight || 1.24);
        if (estHeight > layer.height * 1.38 && layer.height > 0) {
          issues.push({
            severity: 'warning',
            code: 'TEXT_OVERFLOW_ESTIMATE',
            sceneId: scene.id,
            sceneIndex,
            layerIds: [layer.id],
            message: `Text layer "${layer.name}" in "${scene.name}" (~${estLines} lines, ~${Math.round(estHeight)}px) likely overflows its ${Math.round(layer.height)}px container.`,
          });
        }

        // Foreground vs effective background contrast check (skip stroked text over dark scenes where stroke guarantees legibility)
        const fgRgb = parseColorRgb(layer.color);
        const bgRgb = resolveEffectiveBackdropColor(layer, scene);
        const hasStrongStroke = Boolean(layer.textConfig.strokeColor && (layer.textConfig.strokeWidth ?? 0) >= 2);
        if (fgRgb && bgRgb && !hasStrongStroke) {
          const cr = contrastRatioRgb(fgRgb, bgRgb);
          const minContrast = fontSize >= Math.round(28 * refScale) ? 3.0 : 3.8;
          if (cr < minContrast) {
            issues.push({
              severity: 'warning',
              code: 'LOW_CONTRAST_TEXT',
              sceneId: scene.id,
              sceneIndex,
              layerIds: [layer.id],
              message: `Text layer "${layer.name}" in "${scene.name}" has low contrast (${cr.toFixed(1)}:1, target >= ${minContrast.toFixed(1)}:1).`,
            });
          }
        }

        // Reading duration check for multi-word captions/callouts
        const activeDurMs = Math.max(0, Math.min(dur, layer.endMs) - Math.max(0, layer.startMs));
        const wordCount = content.split(/\s+/).filter(Boolean).length;
        if (wordCount >= 4 && activeDurMs > 0) {
          const minReadMs = Math.min(2600, Math.max(700, wordCount * 165));
          if (activeDurMs < minReadMs) {
            issues.push({
              severity: 'warning',
              code: 'SHORT_TEXT_DURATION',
              sceneId: scene.id,
              sceneIndex,
              layerIds: [layer.id],
              message: `Text layer "${layer.name}" in "${scene.name}" shows ${wordCount} words for only ${(activeDurMs / 1000).toFixed(2)}s.`,
            });
          }
        }

        // Use the same evaluated, anchor-aware and rotation-aware bounds as
        // collision QA; raw x/y ± width/2 is incorrect for non-centre anchors.
        const textSampleTimes = new Set<number>([0, dur]);
        // Sample between keyframes as well: linear/eased motion can cross a safe
        // boundary without placing a keyframe at the point of violation.
        for (let sampleMs = 100; sampleMs < dur; sampleMs += 100) textSampleTimes.add(sampleMs);
        for (const track of layer.tracks) {
          if (!['x', 'y', 'width', 'height', 'scaleX', 'scaleY', 'rotation', 'opacity', 'visible'].includes(track.property)) continue;
          for (const keyframe of track.keyframes) {
            if (keyframe.timeMs >= 0 && keyframe.timeMs <= dur) textSampleTimes.add(keyframe.timeMs);
          }
        }
        let violatesSafeArea = false;
        const isCaption = /subtitle|caption|transcript|karaoke/i.test(`${layer.id} ${layer.name}`);
        const horizontalInset = project.width * 0.035;
        const topInset = project.height * 0.03;
        const bottomInset = project.height * (isCaption ? 0.09 : 0.03);
        for (const sampleTimeMs of textSampleTimes) {
          const evaluated = evaluateSceneAtTime(baseScene, sceneIndex, sampleTimeMs).layers.find(item => item.layer.id === layer.id);
          if (!evaluated?.visible || evaluated.opacity < 0.08) continue;
          const bounds = rotatedBounds(layer, evaluated);
          const leftEdge = bounds.x - bounds.w / 2;
          const rightEdge = bounds.x + bounds.w / 2;
          const topEdge = bounds.y - bounds.h / 2;
          const bottomEdge = bounds.y + bounds.h / 2;
          if (
            leftEdge < horizontalInset ||
            rightEdge > project.width - horizontalInset ||
            topEdge < topInset ||
            bottomEdge > project.height - bottomInset
          ) {
            violatesSafeArea = true;
            break;
          }
        }
        if (violatesSafeArea) {
          issues.push({
            severity: 'warning',
            code: 'SAFE_AREA_VIOLATION',
            sceneId: scene.id,
            sceneIndex,
            layerIds: [layer.id],
            message: isCaption
              ? `Caption layer "${layer.name}" in "${scene.name}" enters the reserved caption-safe margin or crosses the viewport edge during its active interval.`
              : `Text layer "${layer.name}" in "${scene.name}" enters the text-safe margin or crosses the viewport edge during its active interval.`,
          });
        }
      }
    }

    // 5. Widescreen horizontal utilization check (16:9 shouldn't look like a centered 9:16 strip)
    if (isWide) {
      const wideFrame = evaluateSceneAtTime(baseScene, sceneIndex, Math.round(dur / 2));
      const focalLayers = wideFrame.layers.filter(
        ev =>
          ev.visible &&
          ev.opacity >= 0.08 &&
          !DECORATIVE_KINDS.has(ev.layer.kind) &&
          ev.layer.kind !== 'environment' &&
          !isSubtitleOrChromeLayer(ev.layer, project.height),
      );
      if (focalLayers.length >= 2) {
        const focalBounds = focalLayers.map(ev => rotatedBounds(ev.layer, ev));
        const minLeft = Math.min(...focalBounds.map(bounds => bounds.x - bounds.w / 2));
        const maxRight = Math.max(...focalBounds.map(bounds => bounds.x + bounds.w / 2));
        const horizontalSpanRatio = (maxRight - minLeft) / project.width;
        if (horizontalSpanRatio < 0.45) {
          issues.push({
            severity: 'warning',
            code: 'NARROW_WIDESCREEN_LAYOUT',
            sceneId: scene.id,
            sceneIndex,
            message: `16:9 scene "${scene.name}" only uses ${Math.round(horizontalSpanRatio * 100)}% of horizontal frame width.`,
          });
        }
      }
    }

    // 6. Consecutive compositional monotony check. Compare focal subject families,
    // coarse placement and relative scale, not just the layer-kind inventory.
    const layoutSig = dominantKinds.slice().sort().join('+') || 'text-only';
    if (sceneIndex > 0 && layoutSig === 'text-only' && prevLayoutSignature === 'text-only') {
      issues.push({
        severity: 'warning',
        code: 'LOW_SCENE_VARIETY',
        sceneId: scene.id,
        sceneIndex,
        message: `Consecutive text-only scenes detected at "${scene.name}".`,
      });
    }
    const visualGrammarSig = sceneVisualGrammarSignature(baseScene, sceneIndex, project);
    if (sceneIndex > 0 && visualGrammarSig && visualGrammarSig === prevVisualGrammarSignature) {
      issues.push({
        severity: 'warning',
        code: 'REPETITIVE_VISUAL_GRAMMAR',
        sceneId: scene.id,
        sceneIndex,
        message: `Scene "${scene.name}" repeats the previous scene's focal subject families, placement and scale. Change the shot type, visual subject, environment or composition while preserving the authored narrative.`,
      });
    }
    prevLayoutSignature = layoutSig;
    prevVisualGrammarSignature = visualGrammarSig;

    sceneReports.push({
      sceneId: scene.id,
      sceneName: scene.name,
      durationMs: dur,
      maxStaticGapMs,
      stagnantIntervalMs: stagnantInterval,
      stagnantFocalLayers: stagnantFocalLayers.length ? stagnantFocalLayers : undefined,
      visualBeatCount,
      dominantKinds,
      hasEnvironmentOrWorld,
      hasCameraMotion,
      passed: scenePassed,
    });
  });

  const errorCount = issues.filter(i => i.severity === 'error').length;
  const warningCount = issues.filter(i => i.severity === 'warning').length;
  const avgBeats = project.scenes.length ? Number((totalBeats / project.scenes.length).toFixed(1)) : 0;
  const score = Math.max(0, Math.min(100, 100 - errorCount * 22 - warningCount * 6));
  const passed = errorCount === 0 && score >= 75;

  const summary = passed
    ? `Cinema QA passed (${score}/100) · avg ${avgBeats} visual beats/scene · max static gap ${(projectMaxGap / 1000).toFixed(1)}s.`
    : `Cinema QA flagged ${errorCount} blocking issue(s) and ${warningCount} warning(s) · score ${score}/100.`;

  return {
    passed,
    score,
    summary,
    aspectRatio: project.aspectRatio,
    maxStaticGapMs: projectMaxGap,
    averageBeatsPerScene: avgBeats,
    sceneReports,
    issues,
  };
}

/**
 * Computes real pixel difference ratio (0..1) between two equal-length RGBA buffers.
 * Used during real headless Chromium rendered-frame visual QA checks.
 */
export function computePixelBufferDelta(rgbaA: Uint8Array, rgbaB: Uint8Array, channelThreshold = 14): number {
  const len = Math.min(rgbaA.length, rgbaB.length);
  if (len < 4) return 0;
  const pixelCount = Math.floor(len / 4);
  let changed = 0;
  for (let i = 0; i < pixelCount * 4; i += 4) {
    const dr = Math.abs(rgbaA[i] - rgbaB[i]);
    const dg = Math.abs(rgbaA[i + 1] - rgbaB[i + 1]);
    const db = Math.abs(rgbaA[i + 2] - rgbaB[i + 2]);
    if (dr + dg + db > channelThreshold * 2) {
      changed += 1;
    }
  }
  return changed / Math.max(1, pixelCount);
}

export interface RenderedFrameIntegrity {
  isBlank: boolean;
  uniqueBucketCount: number;
  meanLuminance: number;
  luminanceStdDev: number;
  nonBackgroundRatio: number;
}

/**
 * Inspects an RGBA pixel buffer (or sub-region bounding box) from a real rendered frame
 * to detect blank/uniform frames or empty subject boxes during automated raster QA.
 */
export function inspectRenderedFrameContent(
  rgba: Uint8Array,
  width: number,
  height: number,
  box?: { x: number; y: number; w: number; h: number },
): RenderedFrameIntegrity {
  const x0 = Math.max(0, Math.floor(box?.x ?? 0));
  const y0 = Math.max(0, Math.floor(box?.y ?? 0));
  const x1 = Math.min(width, Math.ceil((box?.x ?? 0) + (box?.w ?? width)));
  const y1 = Math.min(height, Math.ceil((box?.y ?? 0) + (box?.h ?? height)));
  const stepX = Math.max(1, Math.floor((x1 - x0) / 160));
  const stepY = Math.max(1, Math.floor((y1 - y0) / 120));

  const buckets = new Set<number>();
  let count = 0;
  let lumSum = 0;
  let lumSqSum = 0;

  // Sample border reference color from top-left of region
  const refIdx = (y0 * width + x0) * 4;
  const refR = rgba[refIdx] ?? 0;
  const refG = rgba[refIdx + 1] ?? 0;
  const refB = rgba[refIdx + 2] ?? 0;
  let nonBgCount = 0;

  for (let y = y0; y < y1; y += stepY) {
    for (let x = x0; x < x1; x += stepX) {
      const idx = (y * width + x) * 4;
      if (idx + 3 >= rgba.length) continue;
      const r = rgba[idx];
      const g = rgba[idx + 1];
      const b = rgba[idx + 2];
      const lum = 0.299 * r + 0.587 * g + 0.114 * b;
      lumSum += lum;
      lumSqSum += lum * lum;
      buckets.add(((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4));
      if (Math.abs(r - refR) + Math.abs(g - refG) + Math.abs(b - refB) > 28) {
        nonBgCount += 1;
      }
      count += 1;
    }
  }

  if (count === 0) {
    return { isBlank: true, uniqueBucketCount: 0, meanLuminance: 0, luminanceStdDev: 0, nonBackgroundRatio: 0 };
  }
  const meanLuminance = lumSum / count;
  const variance = Math.max(0, lumSqSum / count - meanLuminance * meanLuminance);
  const luminanceStdDev = Math.sqrt(variance);
  const nonBackgroundRatio = nonBgCount / count;
  const isBlank = buckets.size <= 3 || luminanceStdDev < 2.5;
  return {
    isBlank,
    uniqueBucketCount: buckets.size,
    meanLuminance: Number(meanLuminance.toFixed(2)),
    luminanceStdDev: Number(luminanceStdDev.toFixed(2)),
    nonBackgroundRatio: Number(nonBackgroundRatio.toFixed(4)),
  };
}
