import type { MotionGltfManifestEntry } from './motionGltfManifest';
import { z } from 'zod';

export type MotionAspectRatio = '16:9' | '9:16' | '1:1' | '4:5' | '21:9' | 'custom';
export type MotionFps = 24 | 25 | 30 | 60;

export type MotionEasingType =
  | 'linear'
  | 'ease-in'
  | 'ease-out'
  | 'ease-in-out'
  | 'cubic-bezier'
  | 'spring'
  | 'stepped';

export type MotionTrackProperty =
  | 'x'
  | 'y'
  | 'width'
  | 'height'
  | 'scaleX'
  | 'scaleY'
  | 'rotation'
  | 'opacity'
  | 'blur'
  | 'pathProgress'
  | 'revealProgress'
  | 'color'
  | 'visible'
  | 'camX'
  | 'camY'
  | 'camZoom'
  | 'camPosX'
  | 'camPosY'
  | 'camPosZ'
  | 'camTargetX'
  | 'camTargetY'
  | 'camTargetZ'
  | 'camFov'
  | 'camOrthoScale';

export type MotionPresetId =
  | 'fade'
  | 'zoom'
  | 'slide'
  | 'pop'
  | 'bounce'
  | 'scale-reveal'
  | 'typewriter'
  | 'word-reveal'
  | 'wipe'
  | 'blur-reveal'
  | 'path-move'
  | 'rotate'
  | 'float'
  | 'ken-burns-in'
  | 'ken-burns-out'
  | 'lower-third-in'
  | 'ticker-scroll'
  | 'camera-pan'
  | 'camera-orbit'
  | 'camera-push-in'
  | 'camera-pull-out';

export type MotionTransitionType =
  | 'none'
  | 'fade'
  | 'wipe-left'
  | 'slide-up'
  | 'zoom-cut'
  | 'page-turn'
  | 'flash-flare'
  | 'iris-wipe'
  | 'whip-pan'
  | 'grid-zoom'
  | 'match-dissolve'
  | 'crossfade';

export type MotionLayerKind =
  | 'text'
  | 'image'
  | 'video'
  | 'shape'
  | 'svg'
  | 'icon'
  | 'map-2d'
  | 'map-3d'
  | 'object-3d'
  | 'path'
  | 'chart'
  | 'counter'
  | 'illustration'
  | 'particles'
  | 'evidence-card'
  | 'stamp'
  | 'character'
  | 'cutaway'
  | 'gauge'
  | 'caliper'
  | 'light-cone'
  | 'environment'
  | 'timeline-ribbon';

export type MotionMaskType =
  | 'none'
  | 'circle'
  | 'rounded'
  | 'torn-paper'
  | 'wipe-left'
  | 'wipe-up';

export type MotionBlendMode = 'source-over' | 'multiply' | 'screen' | 'overlay';

export type MotionSceneBackgroundKind =
  | 'solid'
  | 'gradient'
  | 'paper'
  | 'editorial-red'
  | 'dark-atlas'
  | 'mesh-gradient'
  | 'studio-backdrop'
  | 'blueprint-grid'
  | 'newsroom'
  | 'chalkboard'
  | 'underwater'
  | 'dusk-city'
  | 'cross-section'
  | 'clean-white'
  | 'noir-stage';

export type MotionColorGrade = 'none' | 'cinematic' | 'archival' | 'noir' | 'vibrant' | 'editorial';
export type MotionTextureOverlay = 'none' | 'halftone' | 'crt-scanlines' | 'risograph' | 'film-dust';

export type MotionThreePrimitive =
  | 'terrain-map'
  | 'globe'
  | 'silicon-wafer'
  | 'prism'
  | 'orbital-node'
  | 'product-phone'
  | 'product-headphones-over-ear'
  | 'product-box'
  | 'data-towers'
  | 'cube-cluster'
  | 'camera-lens'
  | 'medical-molecule'
  | 'orbital-satellite'
  | 'architectural-monument'
  | 'industrial-turbine';

export type MotionThreeBehaviorAxis = 'x' | 'y' | 'z';

export type MotionThreeAnimationBehavior =
  | { type: 'orbit'; axis: MotionThreeBehaviorAxis; radius: number; speed: number; phase?: number; seed?: number; startOffsetMs?: number }
  | { type: 'float'; axis: MotionThreeBehaviorAxis; amplitude: number; speed: number; phase?: number; seed?: number; startOffsetMs?: number }
  | { type: 'rotate'; axis: MotionThreeBehaviorAxis; speed: number; phase?: number; seed?: number; startOffsetMs?: number }
  | { type: 'pulse'; amplitude: number; speed: number; phase?: number; seed?: number; startOffsetMs?: number }
  | { type: 'path-follow'; points: Array<[number, number, number]>; durationMs: number; loop?: boolean; startOffsetMs?: number }
  | { type: 'entrance'; startMs?: number; durationMs: number; fromScale?: number; startOffsetMs?: number }
  | { type: 'exit'; startMs: number; durationMs: number; toScale?: number; startOffsetMs?: number }
  | { type: 'explode'; distance: number; speed: number; phase?: number; seed?: number; startOffsetMs?: number }
  | { type: 'hinge'; axis: MotionThreeBehaviorAxis; amplitude: number; speed: number; phase?: number; startOffsetMs?: number }
  | { type: 'slider'; axis: MotionThreeBehaviorAxis; distance: number; speed: number; phase?: number; startOffsetMs?: number }
  | { type: 'gear'; axis: MotionThreeBehaviorAxis; speed: number; ratio?: number; phase?: number; startOffsetMs?: number };

export type MotionThreeRotationEasing = 'linear' | 'ease-in' | 'ease-out' | 'ease-in-out';
export type MotionThreeFramingPreset = 'auto' | 'portrait' | 'landscape' | 'close-up' | 'wide';
export interface MotionThreeTurntableConfig {
  axis: MotionThreeBehaviorAxis; speed: number; easing?: MotionThreeRotationEasing;
  startOffsetMs?: number; durationMs?: number; pauseAtMs?: number; pauseDurationMs?: number;
  paused?: boolean; holdAtEnd?: boolean;
}
export interface MotionThreeCameraConfig {
  orbitEnabled?: boolean; orbitSpeed?: number; radius?: number; elevation?: number;
  targetYOffset?: number; framingPreset?: MotionThreeFramingPreset;
}
export type MotionThreeLightingPreset =
  | 'studio'
  | 'editorial-warm'
  | 'night-radar'
  | 'dramatic-noir'
  | 'cool-tech'
  | 'architectural-daylight'
  | 'scientific-clinical'
  | 'soft-product'
  | 'underwater-caustics'
  | 'sunset-nature'
  | 'industrial-hard';

export type MotionShapeType =
  | 'rect'
  | 'circle'
  | 'ellipse'
  | 'pill'
  | 'dashed-circle'
  | 'line'
  | 'arrow'
  | 'torn-banner'
  | 'hand-circle'
  | 'star'
  | 'triangle'
  | 'callout-box'
  | 'lower-third'
  | 'badge'
  | 'divider'
  | 'progress-bar';

export type MotionParticleStyle =
  | 'rain'
  | 'cash-bills'
  | 'dust'
  | 'data-nodes'
  | 'parachutes'
  | 'snow'
  | 'dust-motes'
  | 'bubbles'
  | 'sparks'
  | 'water-caustics'
  | 'sonar-rings'
  | 'smoke-plume'
  | 'film-dust';

export type MotionTextRevealMode =
  | 'none'
  | 'typewriter'
  | 'word'
  | 'cutout-ransom'
  | 'karaoke'
  | 'selection-box'
  | 'neon-beat'
  | 'redacted-scramble';

export type MotionCharacterStyle =
  | 'playful-cartoon'
  | 'minimal-editorial'
  | 'documentary-silhouette'
  | 'presenter-avatar';

export type MotionCharacterPose = 'idle' | 'walk' | 'point' | 'present' | 'inspect' | 'alert' | 'sit' | 'run' | 'carry' | 'collaborate' | 'react' | 'celebrate' | 'worry' | 'relieved' | 'determined' | 'hand-over' | 'interact';
export type MotionCharacterExpression = 'neutral' | 'curious' | 'happy' | 'concerned' | 'surprised' | 'focused' | 'confused' | 'confident' | 'sad' | 'relieved' | 'determined';

export interface MotionSecondaryMotion {
  type: 'breathe' | 'float' | 'pulse' | 'flicker' | 'sway';
  amplitude: number;
  speed: number;
}

export interface MotionCharacterConfig {
  characterId?: string;
  name?: string;
  /** Shared key and role coordinate a deterministic two-character exchange. */
  interactionGroupId?: string;
  interactionRole?: 'giver' | 'receiver';
  style: MotionCharacterStyle;
  pose: MotionCharacterPose;
  expression: MotionCharacterExpression;
  primaryColor: string;
  secondaryColor: string;
  skinColor?: string;
  hairColor?: string;
  hairStyle?: 'short' | 'curly' | 'long' | 'headwrap' | 'bald';
  bodyType?: 'slim' | 'average' | 'broad';
  wardrobe?: 'casual' | 'professional' | 'workwear' | 'lab-coat' | 'uniform' | 'traditional';
  identitySeed?: number;
  accentColor?: string;
  prop?: 'none' | 'clipboard' | 'flashlight' | 'phone' | 'magnifier' | 'parcel' | 'stethoscope';
  facing?: 'left' | 'right';
  badgeLabel?: string;
  cutoutBorder?: boolean;
}

export interface MotionCutawayStratum {
  label: string;
  sublabel?: string;
  color: string;
  ratio: number; // relative height 0.08..0.6
  pattern?: 'solid' | 'rock' | 'water' | 'circuit' | 'grid' | 'organic';
}

export interface MotionCutawayConfig {
  title?: string;
  subtitle?: string;
  orientation?: 'horizontal' | 'vertical';
  frameStyle?: 'section-box' | 'vessel-hull' | 'device-shell' | 'terrain-slice';
  strata: MotionCutawayStratum[];
  highlightIndex?: number;
  fluidLevel?: number; // 0..1 optional rising/falling liquid fill
  fluidColor?: string;
  callouts?: Array<{ label: string; value?: string; yRatio: number; side?: 'left' | 'right' }>;
  revealAxis?: 'none' | 'left-to-right' | 'top-to-bottom';
}

export interface MotionGaugeConfig {
  variant: 'dial' | 'depth-ruler' | 'resource-bar' | 'flip-calendar' | 'checklist';
  label: string;
  unit?: string;
  min?: number;
  max?: number;
  fromValue?: number;
  toValue?: number;
  accentColor?: string;
  dangerColor?: string;
  trackColor?: string;
  checklistItems?: Array<{ text: string; status: 'done' | 'fail' | 'pending' }>;
}

export interface MotionCaliperConfig {
  measurement: string;
  label?: string;
  orientation: 'horizontal' | 'vertical';
  color: string;
  tickCount?: number;
}

export interface MotionLightConeConfig {
  variant: 'flashlight' | 'vertical-shaft' | 'radial-glow';
  color: string;
  intensity: number; // 0.1..1
  spreadDeg?: number;
  angleDeg?: number;
  flicker?: boolean;
}

export type MotionEnvironmentPreset =
  | 'archival-desk'
  | 'city-skyline'
  | 'coastal-horizon'
  | 'clinical-lab'
  | 'chamber-hall'
  | 'industrial-grid'
  | 'mountain-valley'
  | 'night-storm'
  | 'studio-cyclorama'
  | 'historical-town'
  | 'microscopic-field'
  | 'orbital-space'
  | 'home-interior'
  | 'office-interior'
  | 'isometric-world'
  | 'classroom'
  | 'hospital-room'
  | 'factory-floor'
  | 'rural-landscape'
  | 'underwater-depth'
  | 'abstract-field';

export interface MotionEnvironmentConfig {
  preset: MotionEnvironmentPreset;
  timeOfDay?: 'day' | 'dusk' | 'night' | 'archival' | 'clinical';
  horizonRatio?: number; // 0.3..0.85
  skyColor?: string;
  midColor?: string;
  groundColor?: string;
  accentColor?: string;
  lightShafts?: boolean;
  foregroundFraming?: boolean;
  ambientMotion?: number; // 0..1
  depthPlane?: 'full' | 'far' | 'mid' | 'fore';
  showGrid?: boolean;
  atmosphereDensity?: number; // 0..1
  /** Normalized vertical stage/floor contact line used by grounded props and subjects. */
  stageBaselineY?: number; // 0.5..0.98
}

export interface MotionTimelineEvent {
  date: string;
  label: string;
  detail?: string;
  highlight?: boolean;
}

export interface MotionTimelineRibbonConfig {
  orientation?: 'horizontal' | 'vertical';
  accentColor?: string;
  textColor?: string;
  events: MotionTimelineEvent[];
}

export type MotionMapRegion =
  | 'taiwan-strait'
  | 'pacific-corridor'
  | 'north-america-pnw'
  | 'world'
  | 'africa'
  | 'west-africa'
  | 'europe'
  | 'americas'
  | 'middle-east'
  | 'south-asia';

export type MotionIllustrationPreset =
  | 'jet-727'
  | 'control-tower'
  | 'briefcase'
  | 'cash-stack'
  | 'parachute'
  | 'storm-cloud'
  | 'wafer-chip'
  | 'cargo-ship'
  | 'radar-beacon'
  | 'pushpin'
  | 'masking-tape'
  | 'newspaper-clip'
  | 'document-dossier'
  | 'medical-capsule'
  | 'microscope'
  | 'parliament-dome'
  | 'radio-tower'
  | 'archive-photo'
  | 'vessel-silhouette'
  | 'satellite-orbit'
  | 'gavel-scales'
  | 'neural-network'
  | 'person-presenter'
  | 'person-worker'
  | 'person-student'
  | 'person-doctor'
  | 'person-farmer'
  | 'person-journalist'
  | 'animal-bird'
  | 'animal-elephant'
  | 'animal-fish'
  | 'vehicle-car'
  | 'vehicle-train'
  | 'architecture-house'
  | 'architecture-factory'
  | 'nature-tree'
  | 'nature-mountain'
  | 'nature-wave'
  | 'food-apple'
  | 'food-bowl'
  | 'everyday-book'
  | 'everyday-lamp'
  | 'editorial-megaphone'
  | 'business-storefront'
  | 'business-shopping-bag'
  | 'person-nurse'
  | 'person-child'
  | 'animal-dog'
  | 'animal-lion'
  | 'animal-butterfly'
  | 'science-dna'
  | 'technology-server';

export interface MotionKeyframe {
  id: string;
  timeMs: number;
  value: number | string | boolean;
  easing: MotionEasingType;
  bezier?: [number, number, number, number];
}

export interface AnimationTrack {
  id: string;
  property: MotionTrackProperty;
  keyframes: MotionKeyframe[];
}

export interface LayerShadow {
  enabled: boolean;
  color: string;
  blur: number;
  offsetX: number;
  offsetY: number;
}

export interface MotionPathPoint {
  x: number;
  y: number;
}

export interface MotionMapPin {
  id: string;
  label: string;
  sublabel?: string;
  lon: number;
  lat: number;
  color: string;
  pulse?: boolean;
  badgeStyle?: 'dark' | 'light' | 'accent';
}

export interface MotionMapRoute {
  id: string;
  label?: string;
  fromLon: number;
  fromLat: number;
  toLon: number;
  toLat: number;
  color: string;
  glow?: boolean;
  dashed?: boolean;
  arcHeight?: number;
  width?: number;
}

export interface MotionChartDatum {
  label: string;
  value: number;
  color: string;
}

export interface MotionLayer {
  id: string;
  name: string;
  kind: MotionLayerKind;
  x: number;
  y: number;
  width: number;
  height: number;
  scaleX: number;
  scaleY: number;
  rotation: number;
  opacity: number;
  anchorX: number;
  anchorY: number;
  zIndex: number;
  color: string;
  backgroundColor: string;
  borderColor: string;
  borderWidth: number;
  borderRadius: number;
  shadow: LayerShadow;
  blur: number;
  mask: MotionMaskType;
  blendMode?: MotionBlendMode;
  clipOverflow: boolean;
  visible: boolean;
  locked: boolean;
  startMs: number;
  endMs: number;
  tracks: AnimationTrack[];
  // Depth & procedural secondary motion extensions (all optional for backward compatibility)
  parallaxDepth?: number; // 0 = pinned HUD/caption, 0.35 = far backdrop, 1 = midground, 1.35 = foreground
  groupId?: string;
  secondaryMotion?: MotionSecondaryMotion;
  // Type-specific configurations
  textConfig?: {
    content: string;
    fontFamily: string;
    fontSize: number;
    fontWeight: number;
    align: 'left' | 'center' | 'right';
    letterSpacing: number;
    lineHeight: number;
    strokeColor?: string;
    strokeWidth?: number;
    highlightColor?: string;
    highlightPadding?: number;
    activeWordColor?: string;
    activeBoxColor?: string;
    revealMode: MotionTextRevealMode;
    uppercase?: boolean;
  };
  shapeConfig?: {
    shapeType: MotionShapeType;
    dashArray?: string;
    fillOpacity?: number;
    accentColor?: string;
    label?: string;
    sublabel?: string;
    progressValue?: number;
  };
  mediaConfig?: {
    assetId?: string;
    src?: string;
    objectKey?: string;
    fit: 'cover' | 'contain';
    cutoutBorder?: boolean;
    caption?: string;
    trimStartMs?: number;
    trimEndMs?: number;
    playbackRate?: number;
    muted?: boolean;
    volume?: number;
    loop?: boolean;
  };
  svgConfig?: {
    svgMarkup: string;
  };
  mapConfig?: {
    region: MotionMapRegion;
    style: 'editorial-flat' | 'dark-radar' | 'satellite-relief' | 'globe-3d';
    highlightCountries: Array<{ code: string; fill: string; stroke?: string; label?: string; showComparison?: string }>;
    pins: MotionMapPin[];
    routes: MotionMapRoute[];
    showGrid?: boolean;
    tiltDeg?: number;
    zoom?: number;
    centerLon?: number;
    centerLat?: number;
  };
  threeConfig?: {
    primitive: MotionThreePrimitive;
    wireframe?: boolean;
    metalness?: number;
    roughness?: number;
    emissiveColor?: string;
    emissiveIntensity?: number;
    depth?: number;
    spinSpeed?: number;
    turntable?: MotionThreeTurntableConfig;
    camera?: MotionThreeCameraConfig;
    lightingPreset?: MotionThreeLightingPreset;
    postProcessing?: {
      bloom?: {
        enabled: boolean;
        strength?: number;
        radius?: number;
        threshold?: number;
      };
      colorGrade?: {
        contrast?: number;
        saturation?: number;
        warmth?: number;
        vignette?: number;
      };
    };
    animationBehaviors?: MotionThreeAnimationBehavior[];
    animationSeed?: number;
    gltfAsset?: MotionGltfManifestEntry;
    gltfAnimationName?: string;
    accentColor?: string;
    label?: string;
  };
  pathConfig?: {
    points: MotionPathPoint[];
    strokeColor: string;
    strokeWidth: number;
    dashed?: boolean;
    glow?: boolean;
    arrowHead?: boolean;
    drawProgress?: number;
    attachedIllustration?: string;
  };
  chartConfig?: {
    chartType: 'bar' | 'line' | 'pie' | 'progress' | 'area' | 'donut' | 'comparison';
    title?: string;
    subtitle?: string;
    data: MotionChartDatum[];
    showValues?: boolean;
    unit?: string;
  };
  counterConfig?: {
    from: number;
    to: number;
    prefix?: string;
    suffix?: string;
    decimals?: number;
    fontSize: number;
    fontFamily?: string;
    subtitle?: string;
    dashedRing?: boolean;
    ringColor?: string;
  };
  illustrationConfig?: {
    preset: MotionIllustrationPreset;
    cutoutBorder?: boolean;
    accentColor?: string;
    secondaryColor?: string;
    label?: string;
    motionPath?: MotionPathPoint[];
    orientToPath?: boolean;
  };
  particlesConfig?: {
    style: MotionParticleStyle;
    count: number;
    speed: number;
    seed: number;
    color: string;
    secondaryColor?: string;
  };
  evidenceConfig?: {
    title: string;
    subtitle: string;
    dateStamp?: string;
    illustrationPreset?: MotionIllustrationPreset;
    assetSrc?: string;
    pinColor: string;
    tapeAngle?: number;
    showRedCircle?: boolean;
  };
  stampConfig?: {
    text: string;
    subtext?: string;
    inkColor: string;
    distressed?: boolean;
  };
  characterConfig?: MotionCharacterConfig;
  cutawayConfig?: MotionCutawayConfig;
  gaugeConfig?: MotionGaugeConfig;
  caliperConfig?: MotionCaliperConfig;
  lightConeConfig?: MotionLightConeConfig;
  environmentConfig?: MotionEnvironmentConfig;
  timelineConfig?: MotionTimelineRibbonConfig;
}

export interface MotionCameraState {
  x: number;
  y: number;
  zoom: number;
  rotation: number;
  posX: number;
  posY: number;
  posZ: number;
  targetX: number;
  targetY: number;
  targetZ: number;
  fov: number;
  projection?: 'perspective' | 'orthographic' | MotionCameraProjection;
  orthoScale?: number;
  tracks: AnimationTrack[];
}

export interface MotionSceneEffects {
  colorGrade?: MotionColorGrade;
  vignette?: number;
  letterbox?: boolean;
  textureOverlay?: MotionTextureOverlay;
}

export interface MotionSceneSoundCue {
  timeMs: number;
  label: string;
  kind: 'riser' | 'impact' | 'whoosh' | 'click' | 'stamp' | 'ambience' | 'ping';
}

export interface MotionShotDirection {
  id: string;
  startMs: number;
  durationMs: number;
  framing: 'wide' | 'medium' | 'close-up' | 'insert' | 'overhead' | 'split';
  lensMm?: number;
  cameraAngle?: 'eye-level' | 'low' | 'high' | 'overhead' | 'dutch';
  cameraHeight?: 'ground' | 'waist' | 'eye' | 'elevated' | 'aerial';
  movement?: 'static' | 'push-in' | 'pull-out' | 'pan-left' | 'pan-right' | 'tilt-up' | 'tilt-down' | 'orbit' | 'tracking';
  movementSpeed?: 'slow' | 'moderate' | 'fast';
  focusTarget?: string;
  projection?: 'perspective' | 'orthographic';
  orthographicScale?: number;
  assetInstructions?: Array<{ assetId: string; purpose: string; required: boolean }>;
}

export interface MotionCharacterContinuityState {
  characterId: string;
  identitySeed?: number;
  pose?: MotionCharacterPose;
  expression?: MotionCharacterExpression;
  wardrobe?: MotionCharacterConfig['wardrobe'];
  position?: [number, number, number];
  facing?: 'left' | 'right';
}

export interface MotionObjectContinuityState {
  objectId: string;
  assetId?: string;
  position?: [number, number, number];
  rotation?: [number, number, number];
  scale?: [number, number, number];
  visibility?: 'visible' | 'hidden' | 'offscreen';
  condition?: string;
}

export interface MotionWorldState {
  id: string;
  locationId?: string;
  environmentPreset?: MotionEnvironmentPreset;
  timeOfDay?: 'day' | 'dusk' | 'night' | 'archival' | 'clinical';
  weather?: string;
  atmosphere?: string;
  persistentDetails?: string[];
}

export interface MotionSceneContinuity {
  characterStates?: MotionCharacterContinuityState[];
  objectStates?: MotionObjectContinuityState[];
  worldStateId?: string;
  preserveFromPreviousScene?: boolean;
}

export interface MotionCameraProjection {
  type: 'perspective' | 'orthographic';
  orthographicScale?: number;
  near?: number;
  far?: number;
}

export interface MotionAudioClip {
  id: string;
  trackId?: string;
  assetId?: string;
  startMs: number;
  durationMs: number;
  trimStartMs?: number;
  trimEndMs?: number;
  gainDb?: number;
  pan?: number;
  playbackRate?: number;
  busId?: string;
  syncSceneId?: string;
  syncOffsetMs?: number;
}

export type MotionTtsProvider = 'none' | 'openai' | 'google' | 'elevenlabs' | 'custom';

export interface MotionTtsConfig {
  provider: MotionTtsProvider;
  model?: string;
  voiceId?: string;
  language?: string;
  outputFormat?: 'mp3' | 'wav' | 'aac' | 'opus';
  speakingRate?: number;
  instructions?: string;
}

export interface MotionAudioBus {
  id: string;
  name: string;
  role: 'master' | 'music' | 'voiceover' | 'sfx' | 'ambience';
  gainDb?: number;
  muted?: boolean;
  solo?: boolean;
}

export interface MotionSceneProductionDirection {
  locationId?: string;
  continuesLocationFromPrev?: boolean;
  heroObjectId?: string;
  lightingPreset?: string;
  compositionLayout?: string;
  particleSignature?: string;
  shots?: MotionShotDirection[];
  continuity?: MotionSceneContinuity;
  worldState?: MotionWorldState;
}

export interface MotionScene {
  id: string;
  name: string;
  durationMs: number;
  background: {
    kind: MotionSceneBackgroundKind;
    color: string;
    secondaryColor?: string;
    grain?: number;
  };
  effects?: MotionSceneEffects;
  transition: MotionTransitionType;
  transitionDurationMs: number;
  camera: MotionCameraState;
  layers: MotionLayer[];
  notes?: string;
  soundCues?: MotionSceneSoundCue[];
  /** Declarative creative direction retained through compilation for renderer/QA consumers. */
  productionDirection?: MotionSceneProductionDirection;
}

export interface MotionAsset {
  id: string;
  name: string;
  kind: 'image' | 'svg' | 'video' | 'audio';
  mimeType: string;
  size: number;
  objectKey?: string;
  localUrl?: string;
  dataUrl?: string;
  svgMarkup?: string;
  width?: number;
  height?: number;
  durationSec?: number;
  createdAt: string;
}

export interface MotionAudioDuckingConfig {
  enabled: boolean;
  targetGain?: number;
  attackMs?: number;
  releaseMs?: number;
}

export interface MotionAudioTrack {
  id: string;
  name: string;
  assetId?: string;
  src?: string;
  objectKey?: string;
  startMs: number;
  durationMs: number;
  trimStartMs?: number;
  trimEndMs?: number;
  volume: number;
  pan?: number; // -1 (left) .. 0 (center) .. +1 (right)
  playbackRate?: number; // 0.25 .. 4.0
  fadeInMs?: number;
  fadeOutMs?: number;
  muted: boolean;
  loop?: boolean;
  role?: 'music' | 'voiceover' | 'sfx' | 'ambience';
  bus?: 'master' | 'voiceover' | 'music' | 'sfx' | 'ambience';
  busId?: string;
  gainDb?: number;
  ducking?: MotionAudioDuckingConfig;
  duckingDb?: number;
}

export interface MotionNarrationSegment {
  /** Stable scene identity used to keep narration aligned after scene edits. */
  sceneId: string;
  /** Absolute project timeline position in milliseconds. */
  startMs: number;
  /** Intended voiceover window; actual spoken duration may differ after synthesis. */
  durationMs: number;
  text: string;
  language?: string;
}

export interface MotionProjectAiMeta {
  prompt?: string;
  primaryStyleId?: string;
  secondaryStyleId?: string;
  blendWeight?: number;
  customStylePrompt?: string;
  styleName?: string;
  language?: string;
  narrationScript?: string;
  /** Provider-neutral timed voiceover source segments; no audio asset is implied. */
  narrationSegments?: MotionNarrationSegment[];
  sourceStoryId?: string;
  sourceAccuracyNote?: string;
  modelUsed?: string;
  generatedAt?: string;
  productionBible?: {
    palette: string[];
    lighting: string;
    cameraMotif: string;
    characters: Array<{
      id: string;
      name: string;
      role: string;
      style: MotionCharacterStyle;
      primaryColor: string;
      secondaryColor: string;
      accentColor?: string;
      hairStyle?: MotionCharacterConfig['hairStyle'];
      bodyType?: MotionCharacterConfig['bodyType'];
      wardrobe?: MotionCharacterConfig['wardrobe'];
      identitySeed?: number;
      prop?: MotionCharacterConfig['prop'];
    }>;
  };
  revisionHistory?: Array<{
    at: string;
    scope: 'project' | 'scene' | 'layers';
    instruction: string;
    summary: string;
  }>;
}

export interface MotionAspectVariant {
  width: number;
  height: number;
  scenes: MotionScene[];
}

export interface MotionProject {
  id: string;
  title: string;
  schemaVersion: 1;
  createdAt: string;
  updatedAt: string;
  revision: number;
  aspectRatio: MotionAspectRatio;
  width: number;
  height: number;
  fps: MotionFps;
  scenes: MotionScene[];
  assets: MotionAsset[];
  audioTracks: MotionAudioTrack[];
  audioClips?: MotionAudioClip[];
  audioBuses?: MotionAudioBus[];
  worldStates?: MotionWorldState[];
  templateId?: string;
  thumbnailDataUrl?: string;
  aiMeta?: MotionProjectAiMeta;
  ttsConfig?: MotionTtsConfig;
  aspectVariants?: Partial<Record<Exclude<MotionAspectRatio, 'custom'>, MotionAspectVariant>>;
}

export const MOTION_ASPECT_PRESETS: Record<Exclude<MotionAspectRatio, 'custom'>, { label: string; width: number; height: number }> = {
  '16:9': { label: '16:9 Landscape HD', width: 1280, height: 720 },
  '9:16': { label: '9:16 Vertical', width: 720, height: 1280 },
  '1:1': { label: '1:1 Square', width: 1080, height: 1080 },
  '4:5': { label: '4:5 Portrait', width: 864, height: 1080 },
  '21:9': { label: '21:9 Cinema Wide', width: 1920, height: 822 },
};

export interface MotionResolutionPreset {
  id: string;
  label: string;
  aspectRatio: MotionAspectRatio;
  width: number;
  height: number;
}

export const MOTION_RESOLUTION_PRESETS: MotionResolutionPreset[] = [
  { id: '16:9-720', label: '16:9 HD (1280×720)', aspectRatio: '16:9', width: 1280, height: 720 },
  { id: '16:9-1080', label: '16:9 Full HD (1920×1080)', aspectRatio: '16:9', width: 1920, height: 1080 },
  { id: '9:16-720', label: '9:16 Vertical HD (720×1280)', aspectRatio: '9:16', width: 720, height: 1280 },
  { id: '9:16-1080', label: '9:16 Vertical Full HD (1080×1920)', aspectRatio: '9:16', width: 1080, height: 1920 },
  { id: '1:1-1080', label: '1:1 Square (1080×1080)', aspectRatio: '1:1', width: 1080, height: 1080 },
  { id: '4:5-1080', label: '4:5 Social Portrait (1080×1350)', aspectRatio: '4:5', width: 1080, height: 1350 },
  { id: '21:9-cinema', label: '21:9 Cinema (1920×822)', aspectRatio: '21:9', width: 1920, height: 822 },
];

const KeyframeSchema = z.object({
  id: z.string().min(1).max(80),
  timeMs: z.number().min(0).max(600_000),
  value: z.union([z.number(), z.string(), z.boolean()]),
  easing: z.enum(['linear', 'ease-in', 'ease-out', 'ease-in-out', 'cubic-bezier', 'spring', 'stepped']),
  bezier: z.tuple([z.number(), z.number(), z.number(), z.number()]).optional(),
});

const AnimationTrackSchema = z.object({
  id: z.string().min(1).max(80),
  property: z.enum([
    'x', 'y', 'width', 'height', 'scaleX', 'scaleY', 'rotation', 'opacity',
    'blur', 'pathProgress', 'revealProgress', 'color', 'visible',
    'camX', 'camY', 'camZoom', 'camPosX', 'camPosY', 'camPosZ',
    'camTargetX', 'camTargetY', 'camTargetZ', 'camFov', 'camOrthoScale',
  ]),
  keyframes: z.array(KeyframeSchema).max(120),
});

const LayerShadowSchema = z.object({
  enabled: z.boolean(),
  color: z.string().max(64),
  blur: z.number().min(0).max(120),
  offsetX: z.number().min(-120).max(120),
  offsetY: z.number().min(-120).max(120),
});

export const MotionThreeAnimationBehaviorSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('orbit'), axis: z.enum(['x', 'y', 'z']), radius: z.number().min(0).max(1000), speed: z.number().min(-20).max(20), phase: z.number().optional(), seed: z.number().int().optional(), startOffsetMs: z.number().int().min(0).max(120_000).optional() }),
  z.object({ type: z.literal('float'), axis: z.enum(['x', 'y', 'z']), amplitude: z.number().min(-100).max(100), speed: z.number().min(-20).max(20), phase: z.number().optional(), seed: z.number().int().optional(), startOffsetMs: z.number().int().min(0).max(120_000).optional() }),
  z.object({ type: z.literal('rotate'), axis: z.enum(['x', 'y', 'z']), speed: z.number().min(-20).max(20), phase: z.number().optional(), seed: z.number().int().optional(), startOffsetMs: z.number().int().min(0).max(120_000).optional() }),
  z.object({ type: z.literal('pulse'), amplitude: z.number().min(0).max(0.8), speed: z.number().min(-20).max(20), phase: z.number().optional(), seed: z.number().int().optional(), startOffsetMs: z.number().int().min(0).max(120_000).optional() }),
  z.object({ type: z.literal('path-follow'), points: z.array(z.tuple([z.number(), z.number(), z.number()])).min(1).max(32), durationMs: z.number().int().min(1).max(120_000), loop: z.boolean().optional(), startOffsetMs: z.number().int().min(0).max(120_000).optional() }),
  z.object({ type: z.literal('entrance'), startMs: z.number().min(0).max(120_000).optional(), durationMs: z.number().int().min(1).max(120_000), fromScale: z.number().min(0.05).max(2).optional(), startOffsetMs: z.number().int().min(0).max(120_000).optional() }),
  z.object({ type: z.literal('exit'), startMs: z.number().min(0).max(120_000), durationMs: z.number().int().min(1).max(120_000), toScale: z.number().min(0.05).max(2).optional(), startOffsetMs: z.number().int().min(0).max(120_000).optional() }),
  z.object({ type: z.literal('explode'), distance: z.number().min(0).max(100), speed: z.number().min(-20).max(20), phase: z.number().optional(), seed: z.number().int().optional(), startOffsetMs: z.number().int().min(0).max(120_000).optional() }),
  z.object({ type: z.literal('hinge'), axis: z.enum(['x', 'y', 'z']), amplitude: z.number().min(-Math.PI).max(Math.PI), speed: z.number().min(-20).max(20), phase: z.number().optional(), startOffsetMs: z.number().int().min(0).max(120_000).optional() }),
  z.object({ type: z.literal('slider'), axis: z.enum(['x', 'y', 'z']), distance: z.number().min(-100).max(100), speed: z.number().min(-20).max(20), phase: z.number().optional(), startOffsetMs: z.number().int().min(0).max(120_000).optional() }),
  z.object({ type: z.literal('gear'), axis: z.enum(['x', 'y', 'z']), speed: z.number().min(-20).max(20), ratio: z.number().min(-20).max(20).optional(), phase: z.number().optional(), startOffsetMs: z.number().int().min(0).max(120_000).optional() }),
]);

const MotionGltfManifestSchema = z.object({
  id: z.string().regex(/^[a-z0-9][a-z0-9._-]{1,79}$/),
  version: z.string().regex(/^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/),
  title: z.string().trim().min(1).max(120),
  source: z.string().trim().min(1).max(2048),
  license: z.object({
    name: z.string().trim().min(1).max(120),
    spdxId: z.string().trim().min(1).max(64).optional(),
    url: z.string().url().optional(),
    attributionRequired: z.boolean(),
    attributionText: z.string().max(500).optional(),
    sourceUrl: z.string().url().optional(),
    sourceRevision: z.string().trim().min(1).max(160).optional(),
    retrievedAt: z.string().trim().min(1).max(64).optional(),
    author: z.string().trim().min(1).max(160).optional(),
  }).passthrough(),
  units: z.enum(['m', 'cm', 'mm']),
  unitScale: z.number().positive().max(1000),
  pivot: z.tuple([z.number(), z.number(), z.number()]),
  expectedBounds: z.object({
    min: z.tuple([z.number(), z.number(), z.number()]),
    max: z.tuple([z.number(), z.number(), z.number()]),
  }).optional(),
  memoryBudgetBytes: z.number().int().min(1024 * 1024).max(256 * 1024 * 1024),
  binarySource: z.string().trim().min(1).max(2048).optional(),
  binarySizeBytes: z.number().int().min(1).max(2 * 1024 * 1024).optional(),
  triangleCount: z.number().int().min(1).max(30_000).optional(),
  binarySha256: z.string().regex(/^[a-f0-9]{64}$/i).optional(),
  textureCount: z.number().int().min(0).max(16).optional(),
  maxTextureDimension: z.number().int().min(1).max(4096).optional(),
  fallbackPrimitive: z.enum([
    'terrain-map', 'globe', 'silicon-wafer', 'prism', 'orbital-node', 'product-phone',
    'product-box', 'data-towers', 'cube-cluster', 'camera-lens', 'medical-molecule',
    'orbital-satellite', 'architectural-monument', 'industrial-turbine',
  ]),
  animationNames: z.array(z.string().min(1).max(120)).max(32).optional(),
}).passthrough().superRefine((entry, context) => {
  if (entry.reviewStatus === 'approved') {
    if (!entry.binarySource || entry.binarySizeBytes === undefined || entry.triangleCount === undefined || !entry.binarySha256 || entry.textureCount === undefined || entry.maxTextureDimension === undefined) {
      context.addIssue({ code: z.ZodIssueCode.custom, path: ['binarySizeBytes'], message: 'Approved imported models require verified binary size, triangle count, SHA-256, texture count and maximum texture dimension metadata.' });
    }
  }
  if (entry.license.attributionRequired && !entry.license.attributionText?.trim()) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['license', 'attributionText'],
      message: 'Attribution text is required by this model license.',
    });
  }
  if (entry.expectedBounds) {
    for (let axis = 0; axis < 3; axis += 1) {
      if (entry.expectedBounds.min[axis] >= entry.expectedBounds.max[axis]) {
        context.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['expectedBounds'],
          message: 'Expected bounds must have increasing min/max coordinates.',
        });
        break;
      }
    }
  }
});

const MotionEnvironmentConfigSchema = z.object({
  preset: z.enum([
    'archival-desk', 'city-skyline', 'coastal-horizon', 'clinical-lab', 'chamber-hall',
    'industrial-grid', 'mountain-valley', 'night-storm', 'studio-cyclorama',
    'historical-town', 'microscopic-field', 'orbital-space', 'home-interior', 'office-interior', 'isometric-world',
    'classroom', 'hospital-room', 'factory-floor', 'rural-landscape', 'underwater-depth', 'abstract-field',
  ]),
  timeOfDay: z.enum(['day', 'dusk', 'night', 'archival', 'clinical']).optional(),
  horizonRatio: z.number().min(0.3).max(0.85).optional(),
  skyColor: z.string().max(64).optional(),
  midColor: z.string().max(64).optional(),
  groundColor: z.string().max(64).optional(),
  accentColor: z.string().max(64).optional(),
  lightShafts: z.boolean().optional(),
  foregroundFraming: z.boolean().optional(),
  ambientMotion: z.number().min(0).max(1).optional(),
  depthPlane: z.enum(['full', 'far', 'mid', 'fore']).optional(),
  showGrid: z.boolean().optional(),
  atmosphereDensity: z.number().min(0).max(1).optional(),
  stageBaselineY: z.number().min(0.5).max(0.98).optional(),
}).passthrough();

const MotionThreeConfigSchema = z.object({
  primitive: z.string().min(1).max(80).optional(),
  wireframe: z.boolean().optional(),
  metalness: z.number().optional(),
  roughness: z.number().optional(),
  emissiveColor: z.string().max(64).optional(),
  emissiveIntensity: z.number().optional(),
  depth: z.number().min(0).max(100).optional(),
  spinSpeed: z.number().min(-20).max(20).optional(),
  turntable: z.object({
    axis: z.enum(['x', 'y', 'z']), speed: z.number().min(-20).max(20),
    easing: z.enum(['linear', 'ease-in', 'ease-out', 'ease-in-out']).optional(),
    startOffsetMs: z.number().int().min(0).max(120000).optional(),
    durationMs: z.number().int().min(1).max(120000).optional(),
    pauseAtMs: z.number().int().min(0).max(120000).optional(),
    pauseDurationMs: z.number().int().min(0).max(120000).optional(),
    paused: z.boolean().optional(), holdAtEnd: z.boolean().optional(),
  }).optional(),
  camera: z.object({
    orbitEnabled: z.boolean().optional(), orbitSpeed: z.number().min(-20).max(20).optional(),
    radius: z.number().min(0.5).max(100).optional(), elevation: z.number().min(-50).max(50).optional(),
    targetYOffset: z.number().min(-20).max(20).optional(),
    framingPreset: z.enum(['auto', 'portrait', 'landscape', 'close-up', 'wide']).optional(),
  }).optional(),
  lightingPreset: z.string().max(64).optional(),
  postProcessing: z.object({
    bloom: z.object({
      enabled: z.boolean(),
      strength: z.number().min(0).max(2).optional(),
      radius: z.number().min(0).max(1).optional(),
      threshold: z.number().min(0).max(1).optional(),
    }).optional(),
    colorGrade: z.object({
      contrast: z.number().min(0.5).max(1.5).optional(),
      saturation: z.number().min(0).max(2).optional(),
      warmth: z.number().min(-1).max(1).optional(),
      vignette: z.number().min(0).max(1).optional(),
    }).optional(),
  }).optional(),
  animationBehaviors: z.array(MotionThreeAnimationBehaviorSchema).max(8).optional(),
  animationSeed: z.number().int().optional(),
  gltfAsset: MotionGltfManifestSchema.optional(),
  gltfAnimationName: z.string().max(120).optional(),
  accentColor: z.string().max(64).optional(),
  label: z.string().max(120).optional(),
}).passthrough();

export const MotionLayerSchema = z.object({
  id: z.string().min(1).max(80),
  name: z.string().min(1).max(120),
  kind: z.enum([
    'text', 'image', 'video', 'shape', 'svg', 'icon', 'map-2d', 'map-3d',
    'object-3d', 'path', 'chart', 'counter', 'illustration', 'particles',
    'evidence-card', 'stamp', 'character', 'cutaway', 'gauge', 'caliper', 'light-cone',
    'environment', 'timeline-ribbon',
  ]),
  x: z.number(),
  y: z.number(),
  width: z.number().min(1),
  height: z.number().min(1),
  scaleX: z.number(),
  scaleY: z.number(),
  rotation: z.number(),
  opacity: z.number().min(0).max(1),
  anchorX: z.number().min(0).max(1),
  anchorY: z.number().min(0).max(1),
  zIndex: z.number(),
  color: z.string().max(64),
  backgroundColor: z.string().max(64),
  borderColor: z.string().max(64),
  borderWidth: z.number().min(0).max(64),
  borderRadius: z.number().min(0).max(500),
  shadow: LayerShadowSchema,
  blur: z.number().min(0).max(60),
  mask: z.enum(['none', 'circle', 'rounded', 'torn-paper', 'wipe-left', 'wipe-up']),
  blendMode: z.enum(['source-over', 'multiply', 'screen', 'overlay']).optional(),
  clipOverflow: z.boolean(),
  visible: z.boolean(),
  locked: z.boolean(),
  startMs: z.number().min(0),
  endMs: z.number().min(0),
  tracks: z.array(AnimationTrackSchema).max(32),
  threeConfig: MotionThreeConfigSchema.optional(),
  environmentConfig: MotionEnvironmentConfigSchema.optional(),
  parallaxDepth: z.number().min(0).max(2.5).optional(),
  groupId: z.string().max(80).optional(),
  secondaryMotion: z.object({
    type: z.enum(['breathe', 'float', 'pulse', 'flicker', 'sway']),
    amplitude: z.number().min(0).max(100),
    speed: z.number().min(0.1).max(12),
  }).optional(),
}).passthrough();

const MotionCameraSchema = z.object({
  x: z.number(),
  y: z.number(),
  zoom: z.number().min(0.1).max(8),
  rotation: z.number(),
  posX: z.number(),
  posY: z.number(),
  posZ: z.number(),
  targetX: z.number(),
  targetY: z.number(),
  targetZ: z.number(),
  fov: z.number().min(15).max(120),
  projection: z.union([
    z.enum(['perspective', 'orthographic']),
    z.object({
      type: z.enum(['perspective', 'orthographic']),
      orthographicScale: z.number().positive().max(100_000).optional(),
      near: z.number().positive().optional(),
      far: z.number().positive().optional(),
    }),
  ]).optional(),
  orthoScale: z.number().min(0.5).max(100).optional(),
  tracks: z.array(AnimationTrackSchema).max(24),
});

export const MotionSceneEffectsSchema = z.object({
  colorGrade: z.enum(['none', 'cinematic', 'archival', 'noir', 'vibrant', 'editorial']).optional(),
  vignette: z.number().min(0).max(1).optional(),
  letterbox: z.boolean().optional(),
  textureOverlay: z.enum(['none', 'halftone', 'crt-scanlines', 'risograph', 'film-dust']).optional(),
}).optional();

const MotionShotDirectionSchema = z.object({
  id: z.string().min(1).max(80),
  startMs: z.number().int().min(0).max(120_000),
  durationMs: z.number().int().min(100).max(120_000),
  framing: z.enum(['wide', 'medium', 'close-up', 'insert', 'overhead', 'split']),
  lensMm: z.number().min(8).max(400).optional(),
  cameraAngle: z.enum(['eye-level', 'low', 'high', 'overhead', 'dutch']).optional(),
  cameraHeight: z.enum(['ground', 'waist', 'eye', 'elevated', 'aerial']).optional(),
  movement: z.enum(['static', 'push-in', 'pull-out', 'pan-left', 'pan-right', 'tilt-up', 'tilt-down', 'orbit', 'tracking']).optional(),
  movementSpeed: z.enum(['slow', 'moderate', 'fast']).optional(),
  focusTarget: z.string().max(120).optional(),
  projection: z.enum(['perspective', 'orthographic']).optional(),
  orthographicScale: z.number().positive().max(100_000).optional(),
  assetInstructions: z.array(z.object({
    assetId: z.string().max(80),
    purpose: z.string().max(180),
    required: z.boolean().default(true),
  })).max(8).optional(),
});

export const MotionSceneProductionDirectionSchema = z.object({
  locationId: z.string().max(80).optional(),
  continuesLocationFromPrev: z.boolean().optional(),
  heroObjectId: z.string().max(80).optional(),
  lightingPreset: z.string().max(80).optional(),
  compositionLayout: z.string().max(80).optional(),
  particleSignature: z.string().max(80).optional(),
  shots: z.array(MotionShotDirectionSchema).max(24).optional(),
  continuity: z.object({
    characterStates: z.array(z.object({
      characterId: z.string().min(1).max(80),
      identitySeed: z.number().int().optional(),
      pose: z.enum(['idle', 'walk', 'point', 'present', 'inspect', 'alert', 'sit', 'run', 'carry', 'collaborate', 'react', 'celebrate', 'worry', 'relieved', 'determined', 'hand-over', 'interact']).optional(),
      expression: z.enum(['neutral', 'curious', 'happy', 'concerned', 'surprised', 'focused', 'confused', 'confident', 'sad', 'relieved', 'determined']).optional(),
      wardrobe: z.enum(['casual', 'professional', 'workwear', 'lab-coat', 'uniform', 'traditional']).optional(),
      position: z.tuple([z.number(), z.number(), z.number()]).optional(),
      facing: z.enum(['left', 'right']).optional(),
    })).max(12).optional(),
    objectStates: z.array(z.object({
      objectId: z.string().min(1).max(80),
      assetId: z.string().max(80).optional(),
      position: z.tuple([z.number(), z.number(), z.number()]).optional(),
      rotation: z.tuple([z.number(), z.number(), z.number()]).optional(),
      scale: z.tuple([z.number(), z.number(), z.number()]).optional(),
      visibility: z.enum(['visible', 'hidden', 'offscreen']).optional(),
      condition: z.string().max(160).optional(),
    })).max(24).optional(),
    worldStateId: z.string().max(80).optional(),
    preserveFromPreviousScene: z.boolean().optional(),
  }).optional(),
  worldState: z.object({
    id: z.string().min(1).max(80),
    locationId: z.string().max(80).optional(),
    environmentPreset: z.enum(['archival-desk','city-skyline','coastal-horizon','clinical-lab','chamber-hall','industrial-grid','mountain-valley','night-storm','studio-cyclorama','historical-town','microscopic-field','orbital-space','home-interior','office-interior','classroom','hospital-room','factory-floor','rural-landscape','underwater-depth','abstract-field','isometric-world']).optional(),
    timeOfDay: z.enum(['day','dusk','night','archival','clinical']).optional(),
    weather: z.string().max(80).optional(),
    atmosphere: z.string().max(160).optional(),
    persistentDetails: z.array(z.string().max(160)).max(24).optional(),
  }).optional(),
});

export const MotionSceneSchema = z.object({
  id: z.string().min(1).max(80),
  name: z.string().min(1).max(120),
  durationMs: z.number().int().min(500).max(120_000),
  background: z.object({
    kind: z.enum([
      'solid', 'gradient', 'paper', 'editorial-red', 'dark-atlas',
      'mesh-gradient', 'studio-backdrop', 'blueprint-grid', 'newsroom', 'chalkboard',
      'underwater', 'dusk-city', 'cross-section', 'clean-white', 'noir-stage',
    ]),
    color: z.string().max(64),
    secondaryColor: z.string().max(64).optional(),
    grain: z.number().min(0).max(1).optional(),
  }),
  effects: MotionSceneEffectsSchema,
  transition: z.enum([
    'none', 'fade', 'wipe-left', 'slide-up', 'zoom-cut', 'page-turn',
    'flash-flare', 'iris-wipe', 'whip-pan', 'grid-zoom', 'match-dissolve', 'crossfade',
  ]),
  transitionDurationMs: z.number().int().min(0).max(3000),
  camera: MotionCameraSchema,
  layers: z.array(MotionLayerSchema).max(80),
  notes: z.string().max(2500).optional(),
  soundCues: z.array(z.object({
    timeMs: z.number().min(0).max(120_000),
    label: z.string().max(120),
    kind: z.enum(['riser', 'impact', 'whoosh', 'click', 'stamp', 'ambience', 'ping']),
  })).max(24).optional(),
  productionDirection: MotionSceneProductionDirectionSchema.optional(),
});

export const MotionAssetSchema = z.object({
  id: z.string().min(1).max(80),
  name: z.string().min(1).max(160),
  kind: z.enum(['image', 'svg', 'video', 'audio']),
  mimeType: z.string().min(1).max(100),
  size: z.number().int().min(0).max(50 * 1024 * 1024),
  objectKey: z.string().max(300).optional(),
  localUrl: z.string().max(400).optional(),
  dataUrl: z.string().max(600_000).optional(),
  svgMarkup: z.string().max(100_000).optional(),
  width: z.number().optional(),
  height: z.number().optional(),
  durationSec: z.number().optional(),
  createdAt: z.string(),
});

export const MotionAudioTrackSchema = z.object({
  id: z.string().min(1).max(80),
  name: z.string().min(1).max(160),
  assetId: z.string().max(80).optional(),
  src: z.string().max(600_000).optional(),
  objectKey: z.string().max(300).optional(),
  startMs: z.number().min(0),
  durationMs: z.number().min(100),
  trimStartMs: z.number().min(0).optional(),
  trimEndMs: z.number().min(0).optional(),
  volume: z.number().min(0).max(1.5),
  pan: z.number().min(-1).max(1).optional(),
  playbackRate: z.number().min(0.25).max(4.0).optional(),
  fadeInMs: z.number().min(0).max(30_000).optional(),
  fadeOutMs: z.number().min(0).max(30_000).optional(),
  muted: z.boolean(),
  loop: z.boolean().optional(),
  role: z.enum(['music', 'voiceover', 'sfx', 'ambience']).optional(),
  bus: z.enum(['master', 'voiceover', 'music', 'sfx', 'ambience']).optional(),
  busId: z.string().max(80).optional(),
  gainDb: z.number().min(-60).max(12).optional(),
  ducking: z.object({
    enabled: z.boolean(),
    targetGain: z.number().min(0.05).max(1).optional(),
    attackMs: z.number().min(10).max(2000).optional(),
    releaseMs: z.number().min(10).max(4000).optional(),
  }).optional(),
  duckingDb: z.number().min(-36).max(0).optional(),
});

export const MotionProjectAiMetaSchema = z.object({
  prompt: z.string().max(4000).optional(),
  primaryStyleId: z.string().max(80).optional(),
  secondaryStyleId: z.string().max(80).optional(),
  blendWeight: z.number().min(0).max(1).optional(),
  customStylePrompt: z.string().max(1000).optional(),
  styleName: z.string().max(160).optional(),
  language: z.string().max(40).optional(),
  narrationScript: z.string().max(25_000).optional(),
  narrationSegments: z.array(z.object({
    sceneId: z.string().min(1).max(80),
    startMs: z.number().min(0).max(600_000),
    durationMs: z.number().min(100).max(120_000),
    text: z.string().trim().min(1).max(1200),
    language: z.string().max(40).optional(),
  })).max(40).optional(),
  sourceStoryId: z.string().max(80).optional(),
  sourceAccuracyNote: z.string().max(1000).optional(),
  modelUsed: z.string().max(80).optional(),
  generatedAt: z.string().max(64).optional(),
  productionBible: z.any().optional(),
  revisionHistory: z.array(z.object({
    at: z.string().max(64),
    scope: z.enum(['project', 'scene', 'layers']),
    instruction: z.string().max(1000),
    summary: z.string().max(400),
  })).max(30).optional(),
}).passthrough().optional();

export const MotionAspectVariantSchema = z.object({
  width: z.number().int().min(320).max(3840),
  height: z.number().int().min(320).max(3840),
  scenes: z.array(MotionSceneSchema).min(1).max(40),
});

export const MotionAudioClipSchema = z.object({
  id: z.string().min(1).max(80),
  trackId: z.string().max(80).optional(),
  assetId: z.string().max(80).optional(),
  startMs: z.number().min(0),
  durationMs: z.number().min(1),
  trimStartMs: z.number().min(0).optional(),
  trimEndMs: z.number().min(0).optional(),
  gainDb: z.number().min(-60).max(12).optional(),
  pan: z.number().min(-1).max(1).optional(),
  playbackRate: z.number().min(0.25).max(4).optional(),
  busId: z.string().max(80).optional(),
  syncSceneId: z.string().max(80).optional(),
  syncOffsetMs: z.number().optional(),
});

export const MotionTtsConfigSchema = z.object({
  provider: z.enum(['none', 'openai', 'google', 'elevenlabs', 'custom']),
  model: z.string().max(120).optional(),
  voiceId: z.string().max(120).optional(),
  language: z.string().max(40).optional(),
  outputFormat: z.enum(['mp3', 'wav', 'aac', 'opus']).optional(),
  speakingRate: z.number().min(0.5).max(2).optional(),
  instructions: z.string().max(1000).optional(),
});

export const MotionAudioBusSchema = z.object({
  id: z.string().min(1).max(80),
  name: z.string().min(1).max(100),
  role: z.enum(['master', 'music', 'voiceover', 'sfx', 'ambience']),
  gainDb: z.number().min(-60).max(12).optional(),
  muted: z.boolean().optional(),
  solo: z.boolean().optional(),
});

export const MotionWorldStateSchema = z.object({
  id: z.string().min(1).max(80),
  locationId: z.string().max(80).optional(),
  environmentPreset: z.enum(['archival-desk','city-skyline','coastal-horizon','clinical-lab','chamber-hall','industrial-grid','mountain-valley','night-storm','studio-cyclorama','historical-town','microscopic-field','orbital-space','home-interior','office-interior','classroom','hospital-room','factory-floor','rural-landscape','underwater-depth','abstract-field','isometric-world']).optional(),
  timeOfDay: z.enum(['day','dusk','night','archival','clinical']).optional(),
  weather: z.string().max(80).optional(),
  atmosphere: z.string().max(160).optional(),
  persistentDetails: z.array(z.string().max(160)).max(24).optional(),
});

export const MotionProjectSchema = z.object({
  id: z.string().min(1).max(80),
  title: z.string().trim().min(1).max(120),
  schemaVersion: z.literal(1),
  createdAt: z.string(),
  updatedAt: z.string(),
  revision: z.number().int().min(0),
  aspectRatio: z.enum(['16:9', '9:16', '1:1', '4:5', '21:9', 'custom']),
  width: z.number().int().min(320).max(3840),
  height: z.number().int().min(320).max(3840),
  fps: z.union([z.literal(24), z.literal(25), z.literal(30), z.literal(60)]),
  scenes: z.array(MotionSceneSchema).min(1).max(40),
  assets: z.array(MotionAssetSchema).max(100),
  audioTracks: z.array(MotionAudioTrackSchema).max(48),
  audioClips: z.array(MotionAudioClipSchema).max(128).optional(),
  audioBuses: z.array(MotionAudioBusSchema).max(16).optional(),
  worldStates: z.array(MotionWorldStateSchema).max(40).optional(),
  templateId: z.string().min(1).max(80).optional(),
  thumbnailDataUrl: z.string().max(120_000).optional(),
  aiMeta: MotionProjectAiMetaSchema,
  ttsConfig: MotionTtsConfigSchema.optional(),
  aspectVariants: z.object({
    '9:16': MotionAspectVariantSchema.optional(),
    '16:9': MotionAspectVariantSchema.optional(),
    '1:1': MotionAspectVariantSchema.optional(),
    '4:5': MotionAspectVariantSchema.optional(),
    '21:9': MotionAspectVariantSchema.optional(),
  }).optional(),
});

export function createDefaultCamera(): MotionCameraState {
  return {
    x: 0,
    y: 0,
    zoom: 1,
    rotation: 0,
    posX: 0,
    posY: 4.5,
    posZ: 7.5,
    targetX: 0,
    targetY: 0,
    targetZ: 0,
    fov: 42,
    tracks: [],
  };
}

export function createDefaultShadow(enabled = false): LayerShadow {
  return {
    enabled,
    color: 'rgba(15, 23, 42, 0.35)',
    blur: 18,
    offsetX: 0,
    offsetY: 8,
  };
}
