import type {
  MotionCharacterStyle,
  MotionColorGrade,
  MotionEasingType,
  MotionParticleStyle,
  MotionSceneBackgroundKind,
  MotionTextRevealMode,
  MotionTextureOverlay,
  MotionTransitionType,
} from './motionTypes';

export type MotionStyleFamilyId =
  | 'playful-2d-character'
  | 'minimal-object-studio'
  | 'archival-aerial-doc'
  | 'cinematic-illustrated-realism'
  | 'flat-storybook-geometric'
  | 'technical-3d-cutaway'
  | 'flat-vector-cross-section'
  | 'anime-noir-typography'
  | 'atmospheric-documentary'
  | 'stylised-technical-process'
  | 'paper-cutout-documentary';

export interface MotionStyleSpec {
  id: string;
  name: string;
  shortLabel: string;
  referenceSource: string;
  summary: string;
  goodUseCases: string;
  palette: {
    bgPrimary: string;
    bgSecondary: string;
    surface: string;
    surfaceAlt: string;
    textPrimary: string;
    textMuted: string;
    accent: string;
    accentSecondary: string;
    danger: string;
  };
  backgroundKind: MotionSceneBackgroundKind;
  grain: number;
  colorGrade: MotionColorGrade;
  vignette: number;
  letterbox: boolean;
  textureOverlay: MotionTextureOverlay;
  typography: {
    displayFont: string;
    bodyFont: string;
    monoFont: string;
    uppercaseTitles: boolean;
    strokeCaptions: boolean;
  };
  captionMode: MotionTextRevealMode;
  activeWordColor: string;
  activeBoxColor: string;
  cameraLanguage: {
    defaultPreset: 'camera-push-in' | 'camera-pan' | 'camera-pull-out' | 'camera-orbit';
    zoomAmplitude: number;
    parallaxStrength: number;
  };
  transitions: MotionTransitionType[];
  characterStyle: MotionCharacterStyle;
  cutoutBorders: boolean;
  particleStyle: MotionParticleStyle | null;
  animationEasing: MotionEasingType;
  pacing: 'brisk' | 'balanced' | 'measured' | 'dramatic';
  soundDesignCue: string;
  isBlended?: boolean;
  customDirectives?: string;
}

export const MOTION_STYLE_LIBRARY: MotionStyleSpec[] = [
  {
    id: 'playful-2d-character',
    name: 'Playful 2D Character Explainer',
    shortLabel: 'Playful 2D',
    referenceSource: 'video5834440985437807302_98d550c1.mp4 (720×1280, 16.5s)',
    summary: 'Expressive cartoon characters, bold silhouettes, bright aquatic/vibrant hues, animated bubbles and yellow karaoke captions.',
    goodUseCases: 'Human-scale science, biology, everyday curiosity, friendly explainers.',
    palette: {
      bgPrimary: '#0ea5e9',
      bgSecondary: '#0369a1',
      surface: '#ffffff',
      surfaceAlt: '#e0f2fe',
      textPrimary: '#ffffff',
      textMuted: '#bae6fd',
      accent: '#facc15',
      accentSecondary: '#38bdf8',
      danger: '#ef4444',
    },
    backgroundKind: 'underwater',
    grain: 0.04,
    colorGrade: 'vibrant',
    vignette: 0.12,
    letterbox: false,
    textureOverlay: 'none',
    typography: {
      displayFont: '"Plus Jakarta Sans", system-ui, sans-serif',
      bodyFont: '"Plus Jakarta Sans", system-ui, sans-serif',
      monoFont: '"IBM Plex Mono", monospace',
      uppercaseTitles: false,
      strokeCaptions: true,
    },
    captionMode: 'karaoke',
    activeWordColor: '#facc15',
    activeBoxColor: 'rgba(15, 23, 42, 0.72)',
    cameraLanguage: { defaultPreset: 'camera-push-in', zoomAmplitude: 0.14, parallaxStrength: 0.9 },
    transitions: ['iris-wipe', 'whip-pan', 'zoom-cut', 'fade'],
    characterStyle: 'playful-cartoon',
    cutoutBorders: false,
    particleStyle: 'bubbles',
    animationEasing: 'spring',
    pacing: 'brisk',
    soundDesignCue: 'Upbeat playful marimba/pluck bed with light pop and bubble SFX.',
  },
  {
    id: 'minimal-object-studio',
    name: 'Minimal Object-Led Studio Explainer',
    shortLabel: 'Minimal Studio',
    referenceSource: 'video5834440985437807295_b79191cf.mp4 (720×1280, 53.8s)',
    summary: 'Pure white studio canvas, generous negative space, 2×2 grid zoom openers, stick figures, red curved arrows and crisp labels.',
    goodUseCases: 'Product comparisons, how-it-works explainers, business and consumer journeys.',
    palette: {
      bgPrimary: '#ffffff',
      bgSecondary: '#f1f5f9',
      surface: '#f8fafc',
      surfaceAlt: '#e2e8f0',
      textPrimary: '#0f172a',
      textMuted: '#475569',
      accent: '#dc2626',
      accentSecondary: '#2563eb',
      danger: '#dc2626',
    },
    backgroundKind: 'clean-white',
    grain: 0.02,
    colorGrade: 'none',
    vignette: 0.04,
    letterbox: false,
    textureOverlay: 'none',
    typography: {
      displayFont: '"Plus Jakarta Sans", system-ui, sans-serif',
      bodyFont: '"Plus Jakarta Sans", system-ui, sans-serif',
      monoFont: '"IBM Plex Mono", monospace',
      uppercaseTitles: false,
      strokeCaptions: false,
    },
    captionMode: 'word',
    activeWordColor: '#dc2626',
    activeBoxColor: 'rgba(220, 38, 38, 0.14)',
    cameraLanguage: { defaultPreset: 'camera-push-in', zoomAmplitude: 0.1, parallaxStrength: 0.5 },
    transitions: ['grid-zoom', 'slide-up', 'wipe-left', 'fade'],
    characterStyle: 'minimal-editorial',
    cutoutBorders: true,
    particleStyle: null,
    animationEasing: 'cubic-bezier',
    pacing: 'balanced',
    soundDesignCue: 'Clean percussive clicks, crisp paper swipes, minimal ambient pulse.',
  },
  {
    id: 'archival-aerial-doc',
    name: 'Archival & Aerial Documentary',
    shortLabel: 'Archival / Map',
    referenceSource: 'video5834440985437807294_c407776c.mp4 (720×1280, 63.3s)',
    summary: 'Clean editorial canvas with 2×2 archival cards, vector map routes, live stopwatches, bold statistics and layered cutouts.',
    goodUseCases: 'History, investigations, timelines, geography and real-world infrastructure.',
    palette: {
      bgPrimary: '#f8fafc',
      bgSecondary: '#e2e8f0',
      surface: '#0f172a',
      surfaceAlt: '#1e293b',
      textPrimary: '#0f172a',
      textMuted: '#475569',
      accent: '#e11d48',
      accentSecondary: '#0284c7',
      danger: '#dc2626',
    },
    backgroundKind: 'editorial-red',
    grain: 0.12,
    colorGrade: 'editorial',
    vignette: 0.16,
    letterbox: false,
    textureOverlay: 'none',
    typography: {
      displayFont: '"Plus Jakarta Sans", system-ui, sans-serif',
      bodyFont: '"Plus Jakarta Sans", system-ui, sans-serif',
      monoFont: '"IBM Plex Mono", monospace',
      uppercaseTitles: true,
      strokeCaptions: false,
    },
    captionMode: 'word',
    activeWordColor: '#e11d48',
    activeBoxColor: 'rgba(15, 23, 42, 0.88)',
    cameraLanguage: { defaultPreset: 'camera-pan', zoomAmplitude: 0.12, parallaxStrength: 0.85 },
    transitions: ['grid-zoom', 'wipe-left', 'zoom-cut', 'fade'],
    characterStyle: 'documentary-silhouette',
    cutoutBorders: true,
    particleStyle: 'dust-motes',
    animationEasing: 'ease-out',
    pacing: 'balanced',
    soundDesignCue: 'Measured documentary pulse, shutter clicks, subtle map-ping cues.',
  },
  {
    id: 'cinematic-illustrated-realism',
    name: 'Cinematic Illustrated Realism',
    shortLabel: 'Cinematic Realism',
    referenceSource: 'video5834440985437807296_0aab2f75.mp4 (716×1274, 180.0s)',
    summary: 'Warm practical lighting against cool twilight exteriors, alternating smoothly with crisp scientific diagram breakdowns.',
    goodUseCases: 'Human stories, science-meets-life narratives, climate, health and engineering.',
    palette: {
      bgPrimary: '#172554',
      bgSecondary: '#0f172a',
      surface: '#1e293b',
      surfaceAlt: '#f8fafc',
      textPrimary: '#f8fafc',
      textMuted: '#cbd5e1',
      accent: '#f59e0b',
      accentSecondary: '#38bdf8',
      danger: '#ef4444',
    },
    backgroundKind: 'dusk-city',
    grain: 0.16,
    colorGrade: 'cinematic',
    vignette: 0.34,
    letterbox: false,
    textureOverlay: 'none',
    typography: {
      displayFont: '"Plus Jakarta Sans", system-ui, sans-serif',
      bodyFont: '"Plus Jakarta Sans", system-ui, sans-serif',
      monoFont: '"IBM Plex Mono", monospace',
      uppercaseTitles: false,
      strokeCaptions: true,
    },
    captionMode: 'karaoke',
    activeWordColor: '#fbbf24',
    activeBoxColor: 'rgba(15, 23, 42, 0.78)',
    cameraLanguage: { defaultPreset: 'camera-push-in', zoomAmplitude: 0.16, parallaxStrength: 1.15 },
    transitions: ['match-dissolve', 'fade', 'slide-up'],
    characterStyle: 'minimal-editorial',
    cutoutBorders: false,
    particleStyle: 'snow',
    animationEasing: 'ease-in-out',
    pacing: 'measured',
    soundDesignCue: 'Warm piano & cello documentary underscore with atmospheric wind/room tone.',
  },
  {
    id: 'flat-storybook-geometric',
    name: 'Flat Storybook & Geometric Animation',
    shortLabel: 'Flat Geometric',
    referenceSource: 'PDF Guide ref 5 (video5834440985437807297.mp4 — modelled from written spec)',
    summary: 'Clean geometric shapes, multi-plane storybook landscapes, recurring characters, clear visual metaphors and kinetic text.',
    goodUseCases: 'Conceptual storytelling, systems, journeys, circular economy and education.',
    palette: {
      bgPrimary: '#134e4a',
      bgSecondary: '#0f172a',
      surface: '#1e293b',
      surfaceAlt: '#fef3c7',
      textPrimary: '#f8fafc',
      textMuted: '#a7f3d0',
      accent: '#f97316',
      accentSecondary: '#2dd4bf',
      danger: '#ef4444',
    },
    backgroundKind: 'mesh-gradient',
    grain: 0.08,
    colorGrade: 'vibrant',
    vignette: 0.14,
    letterbox: false,
    textureOverlay: 'risograph',
    typography: {
      displayFont: '"Plus Jakarta Sans", system-ui, sans-serif',
      bodyFont: '"Plus Jakarta Sans", system-ui, sans-serif',
      monoFont: '"IBM Plex Mono", monospace',
      uppercaseTitles: false,
      strokeCaptions: false,
    },
    captionMode: 'word',
    activeWordColor: '#fb923c',
    activeBoxColor: 'rgba(19, 78, 74, 0.84)',
    cameraLanguage: { defaultPreset: 'camera-pan', zoomAmplitude: 0.12, parallaxStrength: 1.0 },
    transitions: ['slide-up', 'iris-wipe', 'wipe-left', 'fade'],
    characterStyle: 'playful-cartoon',
    cutoutBorders: false,
    particleStyle: 'dust-motes',
    animationEasing: 'cubic-bezier',
    pacing: 'balanced',
    soundDesignCue: 'Acoustic plucked synth bed with gentle swoosh transitions.',
  },
  {
    id: 'technical-3d-cutaway',
    name: 'Technical 2.5D/3D Cutaway Explainer',
    shortLabel: 'Technical Cutaway',
    referenceSource: 'video5834440985437807293_52ca6eea.mp4 (720×1280, 46.8s)',
    summary: 'Layered cutaway chambers, depth rulers, frosted dark glass HUD stats, pressure dials, host avatar and Figma-style active-word captions.',
    goodUseCases: 'Engineering, aerospace, hardware, networking, diving, medical devices.',
    palette: {
      bgPrimary: '#0c1d36',
      bgSecondary: '#060e1c',
      surface: 'rgba(15, 23, 42, 0.84)',
      surfaceAlt: '#1e3a5f',
      textPrimary: '#f8fafc',
      textMuted: '#93c5fd',
      accent: '#38bdf8',
      accentSecondary: '#22d3ee',
      danger: '#f43f5e',
    },
    backgroundKind: 'blueprint-grid',
    grain: 0.06,
    colorGrade: 'cinematic',
    vignette: 0.24,
    letterbox: false,
    textureOverlay: 'none',
    typography: {
      displayFont: '"Plus Jakarta Sans", system-ui, sans-serif',
      bodyFont: '"Plus Jakarta Sans", system-ui, sans-serif',
      monoFont: '"IBM Plex Mono", monospace',
      uppercaseTitles: true,
      strokeCaptions: false,
    },
    captionMode: 'selection-box',
    activeWordColor: '#ffffff',
    activeBoxColor: '#2563eb',
    cameraLanguage: { defaultPreset: 'camera-orbit', zoomAmplitude: 0.15, parallaxStrength: 1.05 },
    transitions: ['zoom-cut', 'wipe-left', 'match-dissolve'],
    characterStyle: 'presenter-avatar',
    cutoutBorders: false,
    particleStyle: 'data-nodes',
    animationEasing: 'cubic-bezier',
    pacing: 'balanced',
    soundDesignCue: 'Precision telemetry beeps, subtle low tech hum, crisp mechanical clicks.',
  },
  {
    id: 'flat-vector-cross-section',
    name: 'Flat-Vector Cross-Section Documentary',
    shortLabel: 'Vector Cross-Section',
    referenceSource: 'video5834440985437807300_c6cf98b0.mp4 (720×1280, 124.2s)',
    summary: 'Deep earth & structural strata cross-sections, glowing volumetric flashlight cones, sonar rings, dial gauges, flip calendars and gold lower-thirds.',
    goodUseCases: 'Subsurface systems, drainage, rescues, underground infrastructure, survival stories.',
    palette: {
      bgPrimary: '#1c1917',
      bgSecondary: '#0c0a09',
      surface: '#292524',
      surfaceAlt: '#44403c',
      textPrimary: '#fafaf9',
      textMuted: '#d6d3d1',
      accent: '#f59e0b',
      accentSecondary: '#38bdf8',
      danger: '#ef4444',
    },
    backgroundKind: 'cross-section',
    grain: 0.14,
    colorGrade: 'cinematic',
    vignette: 0.36,
    letterbox: false,
    textureOverlay: 'none',
    typography: {
      displayFont: '"Plus Jakarta Sans", system-ui, sans-serif',
      bodyFont: '"Plus Jakarta Sans", system-ui, sans-serif',
      monoFont: '"IBM Plex Mono", monospace',
      uppercaseTitles: true,
      strokeCaptions: true,
    },
    captionMode: 'karaoke',
    activeWordColor: '#f59e0b',
    activeBoxColor: 'rgba(28, 25, 23, 0.85)',
    cameraLanguage: { defaultPreset: 'camera-push-in', zoomAmplitude: 0.18, parallaxStrength: 1.2 },
    transitions: ['flash-flare', 'fade', 'zoom-cut'],
    characterStyle: 'documentary-silhouette',
    cutoutBorders: false,
    particleStyle: 'sonar-rings',
    animationEasing: 'ease-in-out',
    pacing: 'measured',
    soundDesignCue: 'Deep sub-bass pulse, sonar pings, subtle water echo and flare risers.',
  },
  {
    id: 'anime-noir-typography',
    name: 'Anime-Inspired & Dark Noir Suspense',
    shortLabel: 'Noir / Kinetic',
    referenceSource: 'video5834440985437807298_15d7874e.mp4 (720×1280, 89.1s)',
    summary: 'Letterboxed high-contrast noir framing, floating film dust, countdown timers, flash beats and chromatic neon kinetic dialogue.',
    goodUseCases: 'Cybersecurity, mysteries, cautionary tales, timed competitions and thriller narratives.',
    palette: {
      bgPrimary: '#09090b',
      bgSecondary: '#18181b',
      surface: '#18181b',
      surfaceAlt: '#27272a',
      textPrimary: '#fafafa',
      textMuted: '#a1a1aa',
      accent: '#22d3ee',
      accentSecondary: '#f43f5e',
      danger: '#ef4444',
    },
    backgroundKind: 'noir-stage',
    grain: 0.24,
    colorGrade: 'noir',
    vignette: 0.52,
    letterbox: true,
    textureOverlay: 'film-dust',
    typography: {
      displayFont: '"Plus Jakarta Sans", system-ui, sans-serif',
      bodyFont: '"Plus Jakarta Sans", system-ui, sans-serif',
      monoFont: '"IBM Plex Mono", monospace',
      uppercaseTitles: true,
      strokeCaptions: true,
    },
    captionMode: 'neon-beat',
    activeWordColor: '#22d3ee',
    activeBoxColor: 'rgba(244, 63, 94, 0.24)',
    cameraLanguage: { defaultPreset: 'camera-push-in', zoomAmplitude: 0.2, parallaxStrength: 0.9 },
    transitions: ['flash-flare', 'zoom-cut', 'whip-pan'],
    characterStyle: 'documentary-silhouette',
    cutoutBorders: false,
    particleStyle: 'film-dust',
    animationEasing: 'cubic-bezier',
    pacing: 'dramatic',
    soundDesignCue: 'Tense ticking clock, sub-bass impacts, glitch/flash stingers.',
  },
  {
    id: 'atmospheric-documentary',
    name: 'Atmospheric Documentary Illustration',
    shortLabel: 'Atmospheric Doc',
    referenceSource: 'video5834440985437807299_2a17eed0.mp4 (720×1280, 176.4s)',
    summary: 'Moody illustrated reconstructions, caliper measurements, snowfall/dust, vertical rescue light shafts, retro TV insets and stark impact stamps.',
    goodUseCases: 'Historical reconstructions, disasters, human resilience, serious investigative stories.',
    palette: {
      bgPrimary: '#1e293b',
      bgSecondary: '#0b1120',
      surface: '#1e293b',
      surfaceAlt: '#334155',
      textPrimary: '#f1f5f9',
      textMuted: '#94a3b8',
      accent: '#dc2626',
      accentSecondary: '#f59e0b',
      danger: '#dc2626',
    },
    backgroundKind: 'dusk-city',
    grain: 0.2,
    colorGrade: 'archival',
    vignette: 0.44,
    letterbox: false,
    textureOverlay: 'crt-scanlines',
    typography: {
      displayFont: '"Plus Jakarta Sans", system-ui, sans-serif',
      bodyFont: '"Plus Jakarta Sans", system-ui, sans-serif',
      monoFont: '"IBM Plex Mono", monospace',
      uppercaseTitles: true,
      strokeCaptions: true,
    },
    captionMode: 'word',
    activeWordColor: '#f59e0b',
    activeBoxColor: 'rgba(15, 23, 42, 0.82)',
    cameraLanguage: { defaultPreset: 'camera-pull-out', zoomAmplitude: 0.14, parallaxStrength: 1.25 },
    transitions: ['fade', 'match-dissolve', 'flash-flare'],
    characterStyle: 'documentary-silhouette',
    cutoutBorders: false,
    particleStyle: 'dust-motes',
    animationEasing: 'ease-in-out',
    pacing: 'measured',
    soundDesignCue: 'Sparse melancholic strings, wind/snow ambience, heavy stamp thuds.',
  },
  {
    id: 'stylised-technical-process',
    name: 'Stylised Technical & Process Animation',
    shortLabel: 'Technical Process',
    referenceSource: 'video5834440985437807301_8a1fa50c.mp4 (720×1280, 174.6s)',
    summary: 'Parallax cross-sections, spinning globe arcs, depleting resource bars, animated clocks, caliper callouts and structured multi-stage process flows.',
    goodUseCases: 'Electricity grids, logistics, retail barcodes, pharmacy operations, solar storage.',
    palette: {
      bgPrimary: '#0f172a',
      bgSecondary: '#020617',
      surface: '#1e293b',
      surfaceAlt: '#0f2942',
      textPrimary: '#f8fafc',
      textMuted: '#94a3b8',
      accent: '#10b981',
      accentSecondary: '#38bdf8',
      danger: '#ef4444',
    },
    backgroundKind: 'dark-atlas',
    grain: 0.08,
    colorGrade: 'cinematic',
    vignette: 0.22,
    letterbox: false,
    textureOverlay: 'none',
    typography: {
      displayFont: '"Plus Jakarta Sans", system-ui, sans-serif',
      bodyFont: '"Plus Jakarta Sans", system-ui, sans-serif',
      monoFont: '"IBM Plex Mono", monospace',
      uppercaseTitles: true,
      strokeCaptions: false,
    },
    captionMode: 'karaoke',
    activeWordColor: '#10b981',
    activeBoxColor: 'rgba(15, 23, 42, 0.85)',
    cameraLanguage: { defaultPreset: 'camera-pan', zoomAmplitude: 0.14, parallaxStrength: 1.1 },
    transitions: ['wipe-left', 'zoom-cut', 'fade'],
    characterStyle: 'minimal-editorial',
    cutoutBorders: false,
    particleStyle: 'data-nodes',
    animationEasing: 'ease-out',
    pacing: 'balanced',
    soundDesignCue: 'Crisp rhythmic synth pulse with soft data-node ticks and subtle risers.',
  },
  {
    id: 'paper-cutout-documentary',
    name: 'Paper-Cutout Documentary',
    shortLabel: 'Paper Cutout',
    referenceSource: 'Existing Motion Studio native template (Documentary-Cutout-Flight-305)',
    summary: 'Layered aged paper textures, white-bordered cutout silhouettes, tactile drop shadows, Polaroid evidence cards and stop-motion cadence.',
    goodUseCases: 'Aviation mysteries, historical investigations, archival explainers and editorial journalism.',
    palette: {
      bgPrimary: '#ede4d3',
      bgSecondary: '#d4c5ab',
      surface: '#faf6ed',
      surfaceAlt: '#e7dec8',
      textPrimary: '#1c1917',
      textMuted: '#57534e',
      accent: '#dc2626',
      accentSecondary: '#b45309',
      danger: '#b91c1c',
    },
    backgroundKind: 'paper',
    grain: 0.28,
    colorGrade: 'archival',
    vignette: 0.22,
    letterbox: false,
    textureOverlay: 'risograph',
    typography: {
      displayFont: '"Plus Jakarta Sans", system-ui, sans-serif',
      bodyFont: '"Plus Jakarta Sans", system-ui, sans-serif',
      monoFont: '"IBM Plex Mono", monospace',
      uppercaseTitles: true,
      strokeCaptions: false,
    },
    captionMode: 'cutout-ransom',
    activeWordColor: '#dc2626',
    activeBoxColor: '#faf6ed',
    cameraLanguage: { defaultPreset: 'camera-push-in', zoomAmplitude: 0.12, parallaxStrength: 1.15 },
    transitions: ['page-turn', 'fade', 'slide-up'],
    characterStyle: 'documentary-silhouette',
    cutoutBorders: true,
    particleStyle: 'dust-motes',
    animationEasing: 'stepped',
    pacing: 'measured',
    soundDesignCue: 'Tactile paper flips, typewriter clacks, archival tape hiss and stamp thuds.',
  },
];

export const DEFAULT_MOTION_STYLE_ID: MotionStyleFamilyId = 'technical-3d-cutaway';

/**
 * Explicit compatibility aliases belong here when a persisted legacy style ID
 * is confirmed. Unknown explicit IDs must never silently become another style.
 */
export const MOTION_STYLE_COMPATIBILITY_ALIASES: Readonly<Record<string, MotionStyleFamilyId>> = {
  // Legacy story-catalog IDs retained for saved briefs and curated productions.
  'anime-cinematic-illustration': 'anime-noir-typography',
  'dark-noir-suspense': 'atmospheric-documentary',
  'archival-aerial-montage': 'archival-aerial-doc',
};

export function resolveMotionStyleId(styleId?: string): MotionStyleFamilyId {
  if (styleId === undefined) return DEFAULT_MOTION_STYLE_ID;
  if (MOTION_STYLE_LIBRARY.some(style => style.id === styleId)) {
    return styleId as MotionStyleFamilyId;
  }
  const compatibleId = MOTION_STYLE_COMPATIBILITY_ALIASES[styleId];
  if (compatibleId && MOTION_STYLE_LIBRARY.some(style => style.id === compatibleId)) {
    return compatibleId;
  }
  throw new Error(`MOTION_STYLE_UNRESOLVED: Unknown style ID "${styleId}". Choose a registered Motion Studio style.`);
}

export function getMotionStyleById(styleId?: string): MotionStyleSpec {
  const resolvedId = resolveMotionStyleId(styleId);
  const style = MOTION_STYLE_LIBRARY.find(item => item.id === resolvedId);
  if (!style) {
    throw new Error(`MOTION_STYLE_UNRESOLVED: Registered style "${resolvedId}" has no style definition.`);
  }
  return style;
}

function parseHex(hex: string): [number, number, number] | null {
  const clean = hex.trim().replace(/^#/, '');
  if (clean.length !== 6) return null;
  const r = Number.parseInt(clean.slice(0, 2), 16);
  const g = Number.parseInt(clean.slice(2, 4), 16);
  const b = Number.parseInt(clean.slice(4, 6), 16);
  return [r, g, b].every(Number.isFinite) ? [r, g, b] : null;
}

function mixHex(a: string, b: string, weightB: number): string {
  const pa = parseHex(a);
  const pb = parseHex(b);
  if (!pa || !pb) return weightB >= 0.5 ? b : a;
  const t = Math.max(0, Math.min(1, weightB));
  const r = Math.round(pa[0] + (pb[0] - pa[0]) * t);
  const g = Math.round(pa[1] + (pb[1] - pa[1]) * t);
  const bl = Math.round(pa[2] + (pb[2] - pa[2]) * t);
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${bl.toString(16).padStart(2, '0')}`;
}

/**
 * Intelligently blends two visual styles (e.g. 70% paper-cutout + 30% cinematic realism)
 * and applies any custom free-text style cues by combining real production tokens rather than
 * superficial color filters.
 */
export function resolveMotionStyleSpec(options: {
  primaryStyleId?: string;
  secondaryStyleId?: string;
  blendWeight?: number; // 0..0.5 weight of secondary style (default 0.3)
  customStylePrompt?: string;
  styleIntensity?: number; // 0.5..1.5
}): MotionStyleSpec {
  const primary = getMotionStyleById(options.primaryStyleId);
  const secondaryId = options.secondaryStyleId !== undefined
    ? resolveMotionStyleId(options.secondaryStyleId)
    : undefined;
  const secondary = secondaryId && secondaryId !== primary.id
    ? getMotionStyleById(secondaryId)
    : undefined;
  const w = secondary ? Math.max(0.1, Math.min(0.5, options.blendWeight ?? 0.3)) : 0;
  const intensity = Math.max(0.5, Math.min(1.5, options.styleIntensity ?? 1));

  let resolved: MotionStyleSpec = secondary
    ? {
        ...primary,
        id: `${primary.id}+${secondary.id}`,
        name: `${Math.round((1 - w) * 100)}% ${primary.shortLabel} + ${Math.round(w * 100)}% ${secondary.shortLabel}`,
        shortLabel: `${primary.shortLabel} × ${secondary.shortLabel}`,
        isBlended: true,
        palette: {
          bgPrimary: mixHex(primary.palette.bgPrimary, secondary.palette.bgPrimary, w),
          bgSecondary: mixHex(primary.palette.bgSecondary, secondary.palette.bgSecondary, w),
          surface: mixHex(primary.palette.surface, secondary.palette.surface, w),
          surfaceAlt: mixHex(primary.palette.surfaceAlt, secondary.palette.surfaceAlt, w),
          textPrimary: primary.palette.textPrimary,
          textMuted: mixHex(primary.palette.textMuted, secondary.palette.textMuted, w),
          accent: w >= 0.35 ? secondary.palette.accent : primary.palette.accent,
          accentSecondary: secondary.palette.accent,
          danger: primary.palette.danger,
        },
        grain: Math.min(0.5, (primary.grain * (1 - w) + secondary.grain * w) * intensity),
        vignette: Math.min(0.7, (primary.vignette * (1 - w) + secondary.vignette * w) * intensity),
        letterbox: primary.letterbox || (w >= 0.4 && secondary.letterbox),
        textureOverlay: primary.textureOverlay !== 'none' ? primary.textureOverlay : secondary.textureOverlay,
        transitions: [...new Set([primary.transitions[0], secondary.transitions[0], ...primary.transitions.slice(1)])],
        cutoutBorders: primary.cutoutBorders || (secondary.cutoutBorders && w >= 0.3),
        particleStyle: primary.particleStyle ?? secondary.particleStyle,
        cameraLanguage: {
          defaultPreset: primary.cameraLanguage.defaultPreset,
          zoomAmplitude: Math.min(0.28, (primary.cameraLanguage.zoomAmplitude * (1 - w) + secondary.cameraLanguage.zoomAmplitude * w) * intensity),
          parallaxStrength: Math.min(1.5, (primary.cameraLanguage.parallaxStrength * (1 - w) + secondary.cameraLanguage.parallaxStrength * w) * intensity),
        },
        soundDesignCue: `${primary.soundDesignCue} Blended with: ${secondary.soundDesignCue}`,
      }
    : {
        ...primary,
        grain: Math.min(0.5, primary.grain * intensity),
        vignette: Math.min(0.7, primary.vignette * intensity),
        cameraLanguage: {
          ...primary.cameraLanguage,
          zoomAmplitude: Math.min(0.28, primary.cameraLanguage.zoomAmplitude * intensity),
          parallaxStrength: Math.min(1.5, primary.cameraLanguage.parallaxStrength * intensity),
        },
      };

  const custom = options.customStylePrompt?.trim();
  if (custom) {
    const lower = custom.toLowerCase();
    const nextPalette = { ...resolved.palette };
    let backgroundKind = resolved.backgroundKind;
    let colorGrade = resolved.colorGrade;
    let textureOverlay = resolved.textureOverlay;
    let letterbox = resolved.letterbox;
    let captionMode = resolved.captionMode;
    let particleStyle = resolved.particleStyle;
    let cutoutBorders = resolved.cutoutBorders;
    let animationEasing = resolved.animationEasing;

    if (/\b(dark|noir|moody|midnight|shadow|suspense|thriller)\b/.test(lower)) {
      nextPalette.bgPrimary = '#0b1120';
      nextPalette.bgSecondary = '#020617';
      nextPalette.textPrimary = '#f8fafc';
      colorGrade = 'noir';
      backgroundKind = 'noir-stage';
    } else if (/\b(white|clean|minimal|apple|bright studio|ivory)\b/.test(lower)) {
      nextPalette.bgPrimary = '#ffffff';
      nextPalette.bgSecondary = '#f1f5f9';
      nextPalette.textPrimary = '#0f172a';
      nextPalette.textMuted = '#475569';
      backgroundKind = 'clean-white';
      colorGrade = 'none';
    } else if (/\b(blueprint|schematic|engineering|cad)\b/.test(lower)) {
      nextPalette.bgPrimary = '#0c2d57';
      nextPalette.bgSecondary = '#071b36';
      nextPalette.accent = '#38bdf8';
      backgroundKind = 'blueprint-grid';
    } else if (/\b(paper|cutout|scrapbook|collage|stop[- ]?motion|risograph)\b/.test(lower)) {
      backgroundKind = 'paper';
      cutoutBorders = true;
      textureOverlay = 'risograph';
      animationEasing = 'stepped';
    } else if (/\b(underwater|ocean|marine|sea|aquatic)\b/.test(lower)) {
      backgroundKind = 'underwater';
      particleStyle = 'bubbles';
    } else if (/\b(snow|winter|cold|arctic)\b/.test(lower)) {
      backgroundKind = 'dusk-city';
      particleStyle = 'snow';
    }

    if (/\b(neon|cyber|synthwave|glitch)\b/.test(lower)) {
      nextPalette.accent = '#22d3ee';
      nextPalette.accentSecondary = '#f43f5e';
      captionMode = 'neon-beat';
    }
    if (/\b(letterbox|widescreen|anamorphic|cinema|cinematic)\b/.test(lower)) {
      letterbox = true;
    }
    if (/\b(halftone|comic|pop art)\b/.test(lower)) {
      textureOverlay = 'halftone';
    }
    if (/\b(crt|retro tv|vhs|scanline)\b/.test(lower)) {
      textureOverlay = 'crt-scanlines';
    }
    if (/\b(gold|amber|warm)\b/.test(lower)) {
      nextPalette.accent = '#f59e0b';
    } else if (/\b(emerald|green|eco|bio|nature)\b/.test(lower)) {
      nextPalette.accent = '#10b981';
    } else if (/\b(crimson|red|urgent)\b/.test(lower)) {
      nextPalette.accent = '#ef4444';
    }

    resolved = {
      ...resolved,
      name: `${resolved.shortLabel} · Custom`,
      palette: nextPalette,
      backgroundKind,
      colorGrade,
      textureOverlay,
      letterbox,
      captionMode,
      particleStyle,
      cutoutBorders,
      animationEasing,
      customDirectives: custom,
    };
  }

  return resolved;
}
