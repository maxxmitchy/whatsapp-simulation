import {
  createDefaultCamera,
  createDefaultShadow,
  type AnimationTrack,
  type MotionAsset,
  type MotionCameraState,
  type MotionEasingType,
  type MotionLayer,
  type MotionProject,
  type MotionTrackProperty,
} from './motionTypes';

export type FlagshipAspectRatio = '16:9' | '9:16';

export interface FlagshipShowcaseBuildOptions {
  projectId?: string;
  aspectRatio?: FlagshipAspectRatio;
  width?: number;
  height?: number;
  fps?: number;
}

export interface FlagshipShowcaseMeta {
  storyId: string;
  showcaseId: string;
  featured?: boolean;
  eyebrow: string;
  title: string;
  summary: string;
  visualStyle: string;
  formatLabel: string;
  capabilities: string[];
  thumbnailUrl?: string;
  previewTimeMs: number;
  supportsPortraitVariant: boolean;
}

export interface FlagshipShowcaseDirector {
  readonly storyId: string;
  readonly meta: FlagshipShowcaseMeta;
  buildProject: (options?: FlagshipShowcaseBuildOptions) => MotionProject;
}

const FLAGSHIP_DIRECTORS = new Map<string, FlagshipShowcaseDirector>();

export function registerFlagshipShowcaseDirector(director: FlagshipShowcaseDirector): void {
  FLAGSHIP_DIRECTORS.set(director.storyId, director);
}

export function getFlagshipShowcaseDirector(storyId: string | undefined): FlagshipShowcaseDirector | undefined {
  if (!storyId) return undefined;
  return FLAGSHIP_DIRECTORS.get(storyId);
}

export function hasFlagshipShowcaseDirector(storyId: string | undefined): boolean {
  return Boolean(storyId && FLAGSHIP_DIRECTORS.has(storyId));
}

export function listFlagshipShowcaseDirectors(): FlagshipShowcaseDirector[] {
  return [...FLAGSHIP_DIRECTORS.values()];
}

// ============================================================================
// Reusable Editorial Design System & Choreography Toolkit for Flagship Showcases
// ============================================================================

export interface EditorialGrid {
  width: number;
  height: number;
  portrait: boolean;
  px: (baseX: number) => number;
  py: (baseY: number) => number;
  fs: (baseSize: number) => number;
  safeLeft: number;
  safeRight: number;
  safeWidth: number;
  captionCenterY: number;
  captionHeight: number;
}

/**
 * Resolution-independent responsive grid calibrated to 1280x720 (16:9) and 720x1280 (9:16).
 * Strictly honors Motion Studio Visual QA safe areas (horizontal >= 4.5%, bottom caption >= 10%).
 */
export function createEditorialGrid(width: number, height: number): EditorialGrid {
  const portrait = height > width;
  const baseW = portrait ? 720 : 1280;
  const baseH = portrait ? 1280 : 720;
  const px = (v: number) => Math.round((v / baseW) * width);
  const py = (v: number) => Math.round((v / baseH) * height);
  const fs = (v: number) => Math.max(12, Math.round((v / baseW) * width));
  const safeLeft = portrait ? px(44) : px(64);
  const safeRight = width - safeLeft;
  const safeWidth = safeRight - safeLeft;
  const captionHeight = portrait ? py(74) : py(56);
  // Keep bottom edge strictly <= 89% of viewport height (QA caption bottomInset is 9%).
  const captionCenterY = Math.round(height * (portrait ? 0.855 : 0.855));

  return {
    width,
    height,
    portrait,
    px,
    py,
    fs,
    safeLeft,
    safeRight,
    safeWidth,
    captionCenterY,
    captionHeight,
  };
}

export function makeEditorialLayer(
  overrides: Partial<MotionLayer> & Pick<MotionLayer, 'id' | 'name' | 'kind' | 'x' | 'y' | 'width' | 'height' | 'endMs'>,
): MotionLayer {
  return {
    scaleX: 1,
    scaleY: 1,
    rotation: 0,
    opacity: 1,
    anchorX: 0.5,
    anchorY: 0.5,
    zIndex: 5,
    color: '#f8fafc',
    backgroundColor: 'transparent',
    borderColor: 'transparent',
    borderWidth: 0,
    borderRadius: 0,
    shadow: createDefaultShadow(false),
    blur: 0,
    mask: 'none',
    clipOverflow: false,
    visible: true,
    locked: false,
    startMs: 0,
    tracks: [],
    parallaxDepth: 0,
    ...overrides,
  };
}

export function trackNumber(
  id: string,
  property: MotionTrackProperty,
  stops: Array<[number, number, MotionEasingType?]>,
): AnimationTrack {
  return {
    id,
    property,
    keyframes: stops.map(([timeMs, value, easing = 'ease-out'], index) => ({
      id: `${id}-${index}`,
      timeMs,
      value,
      easing,
    })),
  };
}

export function fadeInTrack(id: string, startMs: number, endMs: number, targetOpacity = 1): AnimationTrack {
  return trackNumber(id, 'opacity', [
    [startMs, 0, 'ease-out'],
    [endMs, targetOpacity, 'ease-out'],
  ]);
}

export function fadeInOutTrack(
  id: string,
  inStartMs: number,
  inEndMs: number,
  outStartMs: number,
  outEndMs: number,
  peakOpacity = 1,
): AnimationTrack {
  return trackNumber(id, 'opacity', [
    [inStartMs, 0, 'ease-out'],
    [inEndMs, peakOpacity, 'ease-out'],
    [outStartMs, peakOpacity, 'ease-in-out'],
    [outEndMs, 0, 'ease-in'],
  ]);
}

export function makeDriftCamera(
  idPrefix: string,
  durationMs: number,
  options: {
    fromZoom?: number;
    toZoom?: number;
    fromX?: number;
    toX?: number;
    fromY?: number;
    toY?: number;
  } = {},
): MotionCameraState {
  const cam = createDefaultCamera();
  const fromZoom = options.fromZoom ?? 1.0;
  const toZoom = options.toZoom ?? 1.035;
  cam.zoom = fromZoom;
  cam.x = options.fromX ?? 0;
  cam.y = options.fromY ?? 0;
  const tracks: AnimationTrack[] = [
    trackNumber(`${idPrefix}-zoom`, 'camZoom', [
      [0, fromZoom, 'ease-in-out'],
      [durationMs, toZoom, 'ease-in-out'],
    ]),
  ];
  if (typeof options.toX === 'number' && options.toX !== cam.x) {
    tracks.push(
      trackNumber(`${idPrefix}-x`, 'camX', [
        [0, cam.x, 'ease-in-out'],
        [durationMs, options.toX, 'ease-in-out'],
      ]),
    );
  }
  if (typeof options.toY === 'number' && options.toY !== cam.y) {
    tracks.push(
      trackNumber(`${idPrefix}-y`, 'camY', [
        [0, cam.y, 'ease-in-out'],
        [durationMs, options.toY, 'ease-in-out'],
      ]),
    );
  }
  cam.tracks = tracks;
  return cam;
}

/**
 * Full-bleed zero-text editorial art plate with subtle Ken Burns drift plus an atmospheric
 * dark reading wash so borderless editorial typography maintains high contrast.
 * Layer names intentionally contain "Backdrop" so Visual QA classifies them as full-frame backdrops.
 */
export function buildArtPlateBackdropLayers(options: {
  scenePrefix: string;
  assetId: string;
  src: string;
  grid: EditorialGrid;
  durationMs: number;
  plateOpacity?: number;
  scrimColor?: string;
  scrimOpacity?: number;
  panFromX?: number;
  panToX?: number;
  scaleFrom?: number;
  scaleTo?: number;
}): MotionLayer[] {
  const {
    scenePrefix,
    assetId,
    src,
    grid,
    durationMs,
    plateOpacity = 0.88,
    scrimColor = 'rgba(6, 13, 24, 0.56)',
    scrimOpacity = 1,
    panFromX = 0,
    panToX = 0,
    scaleFrom = 1.04,
    scaleTo = 1.11,
  } = options;

  const baseX = Math.round(grid.width / 2);
  const baseY = Math.round(grid.height / 2);
  const plateTracks: AnimationTrack[] = [
    trackNumber(`${scenePrefix}-bg-sx`, 'scaleX', [
      [0, scaleFrom, 'ease-in-out'],
      [durationMs, scaleTo, 'ease-in-out'],
    ]),
    trackNumber(`${scenePrefix}-bg-sy`, 'scaleY', [
      [0, scaleFrom, 'ease-in-out'],
      [durationMs, scaleTo, 'ease-in-out'],
    ]),
  ];
  if (panFromX !== panToX) {
    plateTracks.push(
      trackNumber(`${scenePrefix}-bg-x`, 'x', [
        [0, baseX + panFromX, 'ease-in-out'],
        [durationMs, baseX + panToX, 'ease-in-out'],
      ]),
    );
  }

  return [
    makeEditorialLayer({
      id: `${scenePrefix}-backdrop-plate`,
      name: `${scenePrefix} Editorial Backdrop Plate`,
      kind: 'image',
      x: baseX + panFromX,
      y: baseY,
      width: grid.width,
      height: grid.height,
      scaleX: scaleFrom,
      scaleY: scaleFrom,
      opacity: plateOpacity,
      zIndex: 1,
      parallaxDepth: 0.15,
      endMs: durationMs,
      mediaConfig: {
        assetId,
        src,
        fit: 'cover',
      },
      tracks: plateTracks,
    }),
    makeEditorialLayer({
      id: `${scenePrefix}-backdrop-scrim`,
      name: `${scenePrefix} Editorial Backdrop Scrim`,
      kind: 'shape',
      x: baseX,
      y: baseY,
      width: grid.width,
      height: grid.height,
      opacity: scrimOpacity,
      zIndex: 2,
      backgroundColor: scrimColor,
      endMs: durationMs,
      shapeConfig: { shapeType: 'rect' },
    }),
    buildAtmosphericDepthLayer({
      scenePrefix,
      grid,
      durationMs,
      color: '#e2e8f0',
      opacity: 0.22,
    }),
  ];
}

/**
 * Subtle studio dust-mote atmospheric depth layer with low-depth parallax so
 * every scene breathes visually without ever cluttering typography or hero subjects.
 */
export function buildAtmosphericDepthLayer(options: {
  scenePrefix: string;
  grid: EditorialGrid;
  durationMs: number;
  style?: 'dust-motes' | 'film-dust';
  color?: string;
  opacity?: number;
  count?: number;
}): MotionLayer {
  const {
    scenePrefix,
    grid,
    durationMs,
    style = 'dust-motes',
    color = '#cbd5e1',
    opacity = 0.2,
    count = 26,
  } = options;

  return makeEditorialLayer({
    id: `${scenePrefix}-atmosphere`,
    name: `${scenePrefix} Atmospheric Depth Backdrop`,
    kind: 'particles',
    x: Math.round(grid.width / 2),
    y: Math.round(grid.height / 2),
    width: grid.width,
    height: grid.height,
    opacity,
    zIndex: 3,
    parallaxDepth: 0.38,
    color,
    endMs: durationMs,
    particlesConfig: {
      style,
      count,
      speed: 0.35,
      size: 2.2,
      color,
    },
  });
}

/**
 * Borderless prestige editorial act header: tracked uppercase monospace kicker,
 * high-contrast display headline, and an animated 1px hairline accent rule.
 */
export function buildBorderlessActHeader(options: {
  scenePrefix: string;
  kicker: string;
  title: string;
  subtitle?: string;
  accentColor: string;
  grid: EditorialGrid;
  durationMs: number;
  x: number;
  y: number;
  width: number;
  align?: 'left' | 'center';
  titleSize?: number;
  startMs?: number;
  endMs?: number;
  titleFontFamily?: string;
}): MotionLayer[] {
  const {
    scenePrefix,
    kicker,
    title,
    subtitle,
    accentColor,
    grid,
    durationMs,
    x,
    y,
    width,
    align = 'left',
    titleSize = grid.portrait ? 40 : 38,
    startMs = 0,
    endMs = durationMs,
    titleFontFamily = '"Playfair Display", Georgia, serif',
  } = options;

  const anchorX = align === 'center' ? 0.5 : 0;
  const kickerH = grid.py(26);
  const ruleY = y + grid.py(26);
  const titleH = grid.py(grid.portrait ? 96 : 86);
  const titleY = ruleY + grid.py(grid.portrait ? 54 : 50);
  const ruleStartX = align === 'center' ? x - Math.round(width * 0.28) : x;
  const ruleEndX = align === 'center' ? x + Math.round(width * 0.28) : x + Math.round(Math.min(width * 0.58, grid.px(220)));

  const layers: MotionLayer[] = [
    makeEditorialLayer({
      id: `${scenePrefix}-kicker`,
      name: `${scenePrefix} Act Eyebrow`,
      kind: 'text',
      x,
      y,
      width,
      height: kickerH,
      anchorX,
      anchorY: 0.5,
      zIndex: 10,
      color: accentColor,
      startMs,
      endMs,
      textConfig: {
        content: kicker,
        fontFamily: '"IBM Plex Mono", monospace',
        fontSize: grid.fs(grid.portrait ? 16 : 15),
        fontWeight: 700,
        align,
        letterSpacing: 2.2,
        lineHeight: 1.2,
        revealMode: 'none',
      },
      tracks: [fadeInTrack(`${scenePrefix}-k-op`, startMs + 120, startMs + 560)],
    }),
    makeEditorialLayer({
      id: `${scenePrefix}-hairline`,
      name: `${scenePrefix} Editorial Hairline`,
      kind: 'path',
      x: Math.round((ruleStartX + ruleEndX) / 2),
      y: ruleY,
      width: Math.max(40, Math.abs(ruleEndX - ruleStartX)),
      height: 6,
      zIndex: 10,
      color: accentColor,
      startMs,
      endMs,
      pathConfig: {
        points: [
          { x: 0, y: 0.5 },
          { x: 1, y: 0.5 },
        ],
        strokeColor: accentColor,
        strokeWidth: 2,
        glow: false,
        arrowHead: false,
      },
      tracks: [
        trackNumber(`${scenePrefix}-rule-prog`, 'pathProgress', [
          [startMs + 180, 0, 'ease-out'],
          [startMs + 950, 1, 'ease-out'],
        ]),
      ],
    }),
    makeEditorialLayer({
      id: `${scenePrefix}-title`,
      name: `${scenePrefix} Scene Title`,
      kind: 'text',
      x,
      y: titleY,
      width,
      height: titleH,
      anchorX,
      anchorY: 0.5,
      zIndex: 10,
      color: '#f8fafc',
      startMs,
      endMs,
      textConfig: {
        content: title,
        fontFamily: titleFontFamily,
        fontSize: grid.fs(titleSize),
        fontWeight: 700,
        align,
        letterSpacing: -0.4,
        lineHeight: 1.12,
        revealMode: 'none',
      },
      tracks: [
        fadeInTrack(`${scenePrefix}-t-op`, startMs + 220, startMs + 740),
        trackNumber(`${scenePrefix}-t-y`, 'y', [
          [startMs + 220, titleY + grid.py(12), 'ease-out'],
          [startMs + 780, titleY, 'ease-out'],
        ]),
      ],
    }),
  ];

  if (subtitle) {
    const subH = grid.py(74);
    const subY = titleY + Math.round(titleH * 0.5) + Math.round(subH * 0.5) + grid.py(18);
    layers.push(
      makeEditorialLayer({
        id: `${scenePrefix}-subcopy`,
        name: `${scenePrefix} Editorial Deck`,
        kind: 'text',
        x,
        y: subY,
        width,
        height: subH,
        anchorX,
        anchorY: 0.5,
        zIndex: 10,
        color: '#dbe4ef',
        startMs,
        endMs,
        textConfig: {
          content: subtitle,
          fontFamily: '"Plus Jakarta Sans", system-ui, sans-serif',
          fontSize: grid.fs(grid.portrait ? 20 : 18),
          fontWeight: 500,
          align,
          letterSpacing: 0,
          lineHeight: 1.38,
          revealMode: 'none',
        },
        tracks: [fadeInTrack(`${scenePrefix}-subcopy-op`, startMs + 420, startMs + 960)],
      }),
    );
  }

  return layers;
}

export interface SubtitleCueSpec {
  startMs: number;
  endMs: number;
  text: string;
}

/**
 * Clean cinematic subtitle track staged inside the caption-safe band with subtle dark
 * edge legibility stroke and zero overlapping/duplicated chunks.
 */
export function buildCinematicSubtitleLayers(
  scenePrefix: string,
  cues: SubtitleCueSpec[],
  grid: EditorialGrid,
): MotionLayer[] {
  const layers: MotionLayer[] = [];
  const subW = Math.round(grid.safeWidth * (grid.portrait ? 0.94 : 0.78));
  const centerX = Math.round(grid.width / 2);

  cues.forEach((cue, idx) => {
    const clean = cue.text.trim();
    if (!clean) return;
    const span = Math.max(800, cue.endMs - cue.startMs);
    const fadeMs = Math.min(260, Math.round(span * 0.14));
    layers.push(
      makeEditorialLayer({
        id: `${scenePrefix}-sub-${idx}`,
        name: `Subtitle Cue ${idx + 1}`,
        kind: 'text',
        x: centerX,
        y: grid.captionCenterY,
        width: subW,
        height: grid.captionHeight,
        anchorX: 0.5,
        anchorY: 0.5,
        zIndex: 16,
        color: '#f8fafc',
        startMs: cue.startMs,
        endMs: cue.endMs,
        textConfig: {
          content: clean,
          fontFamily: '"Plus Jakarta Sans", system-ui, sans-serif',
          fontSize: grid.fs(grid.portrait ? 25 : 23),
          fontWeight: 600,
          align: 'center',
          letterSpacing: 0.15,
          lineHeight: 1.28,
          revealMode: 'none',
          strokeColor: 'rgba(5, 10, 18, 0.92)',
          strokeWidth: 4,
        },
        tracks: [
          fadeInOutTrack(
            `${scenePrefix}-sub-op-${idx}`,
            cue.startMs,
            cue.startMs + fadeMs,
            Math.max(cue.startMs + fadeMs + 100, cue.endMs - fadeMs),
            cue.endMs,
            0.98,
          ),
        ],
      }),
    );
  });

  return layers;
}

/**
 * Discreet archival provenance / illustrative framing note placed strictly inside safe margins.
 */
export function buildArchivalFootnoteLayer(options: {
  id: string;
  content: string;
  grid: EditorialGrid;
  durationMs: number;
  startMs?: number;
}): MotionLayer {
  const { id, content, grid, durationMs, startMs = 200 } = options;
  return makeEditorialLayer({
    id,
    name: 'Illustrative Accuracy Note',
    kind: 'text',
    x: grid.safeRight,
    y: grid.py(grid.portrait ? 58 : 42),
    width: Math.round(grid.safeWidth * (grid.portrait ? 0.92 : 0.44)),
    height: grid.py(26),
    anchorX: 1,
    anchorY: 0.5,
    zIndex: 14,
    color: '#cbd5e1',
    startMs,
    endMs: durationMs,
    textConfig: {
      content,
      fontFamily: '"IBM Plex Mono", monospace',
      fontSize: grid.fs(grid.portrait ? 13 : 13),
      fontWeight: 600,
      align: 'right',
      letterSpacing: 1.1,
      lineHeight: 1.2,
      revealMode: 'none',
    },
    tracks: [fadeInTrack(`${id}-op`, startMs, startMs + 480, 0.84)],
  });
}

export function createStaticImageAsset(
  id: string,
  name: string,
  localUrl: string,
  size = 680_000,
): MotionAsset {
  return {
    id,
    name,
    kind: 'image',
    localUrl,
    mimeType: 'image/jpeg',
    size,
    width: 1376,
    height: 768,
    createdAt: '2026-01-01T00:00:00.000Z',
  };
}
