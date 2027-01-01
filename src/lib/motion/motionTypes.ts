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

export type MotionTextRevealMode =
  | 'none'
  | 'typewriter'
  | 'word'
  | 'karaoke'
  | 'selection-box'
  | 'neon-beat'
  | 'cutout-ransom'
  | 'redacted-scramble';

export type MotionColorGrade =
  | 'none'
  | 'cinematic'
  | 'archival'
  | 'noir'
  | 'vibrant'
  | 'editorial';

export type MotionTextureOverlay =
  | 'none'
  | 'halftone'
  | 'crt-scanlines'
  | 'risograph'
  | 'film-dust';

export type MotionShapeType =
  | 'rect'
  | 'pill'
  | 'circle'
  | 'ellipse'
  | 'star'
  | 'triangle'
  | 'callout-box'
  | 'lower-third'
  | 'badge'
  | 'progress-bar'
  | 'divider'
  | 'line'
  | 'arrow'
  | 'dashed-circle'
  | 'torn-banner'
  | 'hand-circle';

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

export type MotionCharacterStyle =
  | 'playful-cartoon'
  | 'minimal-editorial'
  | 'documentary-silhouette'
  | 'presenter-avatar';

export type MotionCharacterPose =
  | 'idle'
  | 'walk'
  | 'point'
  | 'present'
  | 'inspect'
  | 'alert'
  | 'sit'
  | 'run'
  | 'carry'
  | 'collaborate'
  | 'react'
  | 'celebrate'
  | 'worry'
  | 'relieved'
  | 'determined'
  | 'hand-over'
  | 'interact';

export type MotionCharacterExpression =
  | 'neutral'
  | 'curious'
  | 'happy'
  | 'concerned'
  | 'surprised'
  | 'focused'
  | 'confused'
  | 'confident'
  | 'sad'
  | 'relieved'
  | 'determined';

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
  | 'classroom'
  | 'hospital-room'
  | 'factory-floor'
  | 'rural-landscape'
  | 'underwater-depth'
  | 'abstract-field'
  | 'isometric-world';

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

export type MotionMapRegion =
  | 'pacific-corridor'
  | 'north-america-pnw'
  | 'taiwan-strait'
  | 'world'
  | 'africa'
  | 'west-africa'
  | 'europe'
  | 'americas'
  | 'middle-east'
  | 'south-asia';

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
  | 'pharma-amber-vial'
  | 'blue-diamond-tablet'
  | 'security-hardware-key'
  | 'credential-vault-lock'
  | 'optical-barcode-scanner'
  | 'retail-pos-terminal'
  | 'flight-data-recorder'
  | 'underwater-locator-beacon'
  | 'highway-sedan-brake'
  | 'traffic-wave-ring'
  | 'editorial-dossier-desk'
  | 'verification-seal-loupe'
  | 'grid-power-transformer'
  | 'domestic-breaker-socket'
  | 'orbital-satellite'
  | 'architectural-monument'
  | 'industrial-turbine'
  | 'last-spark-cinema'
  | 'museum-woke-up'
  | 'sea-that-vanished'
  | 'dinosaurs-lost-earth'
  | 'planet-that-froze'
  | 'sahara-was-green'
  | 'great-zimbabwe'
  | 'human-brain'
  | 'titanic-sank'
  | 'golden-mali'
  | 'pompeii-forgotten'
  | 'black-holes'
  | 'library-alexandria';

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

export type MotionThreeFramingPreset = 'auto' | 'portrait' | 'landscape' | 'close-up' | 'wide';

export interface MotionThreeTurntableConfig {
  axis: 'x' | 'y' | 'z';
  speed: number;
  easing?: 'linear' | 'ease-in' | 'ease-out' | 'ease-in-out';
  startOffsetMs?: number;
  durationMs?: number;
  pauseAtMs?: number;
  pauseDurationMs?: number;
  paused?: boolean;
  holdAtEnd?: boolean;
}

export interface MotionThreeCameraConfig {
  orbitEnabled?: boolean;
  orbitSpeed?: number;
  radius?: number;
  elevation?: number;
  targetYOffset?: number;
  framingPreset?: MotionThreeFramingPreset;
}

export type MotionThreeBehaviorAxis = 'x' | 'y' | 'z';

export type MotionThreeAnimationBehavior =
  | {
      type: 'orbit';
      axis: MotionThreeBehaviorAxis;
      radius: number;
      speed: number;
      phase?: number;
      startOffsetMs?: number;
      seed?: number;
    }
  | {
      type: 'float';
      axis: MotionThreeBehaviorAxis;
      amplitude: number;
      speed: number;
      phase?: number;
      startOffsetMs?: number;
      seed?: number;
    }
  | {
      type: 'rotate';
      axis: MotionThreeBehaviorAxis;
      speed: number;
      phase?: number;
      startOffsetMs?: number;
      seed?: number;
    }
  | {
      type: 'pulse';
      amplitude: number;
      speed: number;
      phase?: number;
      startOffsetMs?: number;
      seed?: number;
    }
  | {
      type: 'path-follow';
      points: [number, number, number][];
      durationMs: number;
      loop?: boolean;
      startOffsetMs?: number;
      seed?: number;
    }
  | {
      type: 'entrance';
      startMs?: number;
      durationMs: number;
      fromScale?: number;
      startOffsetMs?: number;
      seed?: number;
    }
  | {
      type: 'exit';
      startMs: number;
      durationMs: number;
      toScale?: number;
      startOffsetMs?: number;
      seed?: number;
    }
  | {
      type: 'explode';
      distance: number;
      speed: number;
      phase?: number;
      startOffsetMs?: number;
      seed?: number;
    }
  | {
      type: 'hinge';
      axis: MotionThreeBehaviorAxis;
      amplitude: number;
      speed: number;
      phase?: number;
      startOffsetMs?: number;
      seed?: number;
    }
  | {
      type: 'slider';
      axis: MotionThreeBehaviorAxis;
      distance: number;
      speed: number;
      phase?: number;
      startOffsetMs?: number;
      seed?: number;
    }
  | {
      type: 'gear';
      axis: MotionThreeBehaviorAxis;
      speed: number;
      ratio?: number;
      phase?: number;
      startOffsetMs?: number;
      seed?: number;
    };

export interface MotionPathPoint {
  x: number;
  y: number;
  cx?: number;
  cy?: number;
}

export interface MotionMapPin {
  id: string;
  label: string;
  sublabel?: string;
  lon: number;
  lat: number;
  color: string;
  pulse?: boolean;
  badgeStyle?: 'dot' | 'beacon' | 'flag' | 'pill' | 'editorial' | string;
}

export interface MotionMapRoute {
  id: string;
  fromLon: number;
  fromLat: number;
  toLon: number;
  toLat: number;
  color: string;
  label?: string;
  dashed?: boolean;
  showPlane?: boolean;
  arcHeight?: number;
  glow?: boolean;
  width?: number;
}

export interface LayerShadow {
  enabled: boolean;
  color: string;
  blur: number;
  offsetX: number;
  offsetY: number;
}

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

export interface MotionCameraProjection {
  type: 'perspective' | 'orthographic';
  orthographicScale?: number;
  near?: number;
  far?: number;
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

export interface MotionCharacterConfig {
  style: MotionCharacterStyle;
  pose: MotionCharacterPose;
  expression: MotionCharacterExpression;
  name?: string;
  badgeLabel?: string;
  characterId?: string;
  identitySeed?: number;
  primaryColor: string;
  secondaryColor: string;
  accentColor?: string;
  skinColor?: string;
  hairColor?: string;
  hairStyle?: 'short' | 'curly' | 'long' | 'headwrap' | 'bald';
  bodyType?: 'slim' | 'average' | 'broad';
  wardrobe?: 'casual' | 'professional' | 'workwear' | 'lab-coat' | 'uniform' | 'traditional';
  facing?: 'left' | 'right';
  prop?: 'none' | 'clipboard' | 'flashlight' | 'phone' | 'magnifier' | 'parcel' | 'stethoscope';
  cutoutBorder?: boolean;
  interactionGroupId?: string;
  interactionRole?: 'giver' | 'receiver';
  pairedInteraction?: {
    role: 'giver' | 'receiver';
    partnerId?: string;
    prop?: 'parcel' | 'clipboard' | 'phone' | 'magnifier';
    handoverProgress?: number;
  };
  label?: string;
}

export interface MotionCutawayConfig {
  title?: string;
  subtitle?: string;
  frameStyle?: 'blueprint' | 'editorial' | 'scientific' | 'archival' | 'industrial' | 'vessel-hull' | 'device-shell' | 'terrain-slice';
  revealAxis?: 'horizontal' | 'vertical' | 'radial' | 'top-to-bottom' | 'left-to-right';
  orientation?: 'horizontal' | 'vertical';
  fluidLevel?: number;
  fluidColor?: string;
  highlightIndex?: number;
  callouts?: Array<{
    label: string;
    detail?: string;
    value?: string;
    yRatio?: number;
    side?: 'left' | 'right';
    x?: number;
    y?: number;
    color?: string;
  }>;
  strata: Array<{
    label: string;
    sublabel?: string;
    color: string;
    ratio: number;
    pattern?: 'solid' | 'rock' | 'water' | 'circuit' | 'grid' | 'organic';
  }>;
}

export interface MotionGaugeConfig {
  variant?: 'arc' | 'bar' | 'radial' | 'thermometer' | 'resource-bar' | 'flip-calendar' | 'dial' | 'depth-ruler' | 'checklist';
  label?: string;
  unit?: string;
  min?: number;
  max?: number;
  fromValue?: number;
  toValue?: number;
  accentColor?: string;
  dangerColor?: string;
  trackColor?: string;
  checklistItems?: Array<{
    text: string;
    status: 'done' | 'fail' | 'pending';
  }>;
}

export interface MotionCaliperConfig {
  measurement: string;
  label?: string;
  orientation?: 'horizontal' | 'vertical';
  color?: string;
  tickCount?: number;
}

export interface MotionLightConeConfig {
  variant?: 'flashlight' | 'vertical-shaft' | 'radial-glow';
  color?: string;
  intensity?: number;
  flicker?: boolean;
  spreadDeg?: number;
}

export interface MotionEnvironmentConfig {
  preset: MotionEnvironmentPreset;
  timeOfDay?: 'day' | 'dusk' | 'night' | 'archival' | 'clinical';
  horizonRatio?: number;
  skyColor?: string;
  midColor?: string;
  groundColor?: string;
  accentColor?: string;
  lightShafts?: boolean;
  foregroundFraming?: boolean;
  ambientMotion?: number;
  depthPlane?: 'full' | 'far' | 'mid' | 'fore';
  showGrid?: boolean;
  atmosphereDensity?: number;
  stageBaselineY?: number;
  roadCorridor?: boolean;
  laneCount?: number;
}

export interface MotionTimelineRibbonConfig {
  orientation?: 'horizontal' | 'vertical';
  accentColor?: string;
  textColor?: string;
  events: Array<{
    year?: string;
    date?: string;
    label: string;
    detail?: string;
    active?: boolean;
    highlight?: boolean;
  }>;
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
  parallaxDepth?: number;
  groupId?: string;
  subjectId?: string;
  secondaryMotion?: {
    type: 'breathe' | 'float' | 'pulse' | 'flicker' | 'sway';
    amplitude: number;
    speed: number;
  };
  textConfig?: {
    content: string;
    fontFamily: string;
    fontSize: number;
    fontWeight: number;
    align: 'left' | 'center' | 'right';
    letterSpacing: number;
    lineHeight: number;
    revealMode: MotionTextRevealMode;
    highlightColor?: string;
    highlightTextColor?: string;
    highlightPadding?: number;
    activeWordColor?: string;
    activeBoxColor?: string;
    strokeColor?: string;
    strokeWidth?: number;
    italic?: boolean;
    uppercase?: boolean;
    backgroundPadding?: number;
  };
  shapeConfig?: {
    shapeType: MotionShapeType;
    accentColor?: string;
    label?: string;
    sublabel?: string;
    progress?: number;
    progressValue?: number;
    strokeDash?: number[];
    arrowHead?: boolean;
  };
  mediaConfig?: {
    assetId?: string;
    objectKey?: string;
    src?: string;
    fit?: 'cover' | 'contain' | 'fill';
    trimStartMs?: number;
    trimEndMs?: number;
    playbackRate?: number;
    volume?: number;
    muted?: boolean;
    loop?: boolean;
    cutoutBorder?: boolean;
    caption?: string;
  };
  svgConfig?: {
    assetId?: string;
    svgMarkup?: string;
    fit?: 'contain' | 'cover';
  };
  iconConfig?: {
    iconName: string;
    strokeWidth?: number;
    filled?: boolean;
  };
  mapConfig?: {
    region: MotionMapRegion;
    centerLon?: number;
    centerLat?: number;
    zoom?: number;
    style: 'editorial' | 'editorial-flat' | 'satellite-dark' | 'satellite-relief' | 'dark-radar' | 'blueprint' | 'vintage-atlas' | 'terrain' | 'globe-3d';
    showGrid?: boolean;
    highlightCountries?: Array<{ code: string; label?: string; fill: string; stroke?: string; showComparison?: string }>;
    pins?: MotionMapPin[];
    routes?: MotionMapRoute[];
    elevation?: number;
  };
  threeConfig?: {
    primitive?: MotionThreePrimitive;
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
  };
  chartConfig?: {
    chartType: 'bar' | 'line' | 'pie' | 'donut' | 'area' | 'comparison';
    title?: string;
    subtitle?: string;
    data: Array<{ label: string; value: number; color?: string }>;
    unit?: string;
    showValues?: boolean;
  };
  counterConfig?: {
    from: number;
    to: number;
    prefix?: string;
    suffix?: string;
    decimals?: number;
    fontFamily?: string;
    fontSize?: number;
    subtitle?: string;
    dashedRing?: boolean;
    ringColor?: string;
  };
  illustrationConfig?: {
    preset: MotionIllustrationPreset;
    accentColor?: string;
    secondaryColor?: string;
    cutoutBorder?: boolean;
    label?: string;
    subtitle?: string;
    motionPath?: MotionPathPoint[];
    orientToPath?: boolean;
    visualState?: 'default' | 'cruising' | 'braking' | 'stopped' | 'accelerating';
    brakeLightAtMs?: number;
    brakeLightEndMs?: number;
    groundShadow?: boolean;
    facing?: 'left' | 'right';
  };
  particlesConfig?: {
    style: MotionParticleStyle;
    count: number;
    speed: number;
    size?: number;
    color: string;
    secondaryColor?: string;
    direction?: number;
    seed?: number;
  };
  evidenceConfig?: {
    title: string;
    subtitle?: string;
    dateStamp?: string;
    assetSrc?: string;
    illustrationPreset?: MotionIllustrationPreset;
    showRedCircle?: boolean;
    tapeAngle?: number;
    pinColor?: string;
    inkColor?: string;
  };
  stampConfig?: {
    text: string;
    subtext?: string;
    inkColor?: string;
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

export interface MotionSceneContinuity {
  characterStates?: Array<{
    characterId: string;
    identitySeed?: number;
    pose?: MotionCharacterPose;
    expression?: MotionCharacterExpression;
    wardrobe?: 'casual' | 'professional' | 'workwear' | 'lab-coat' | 'uniform' | 'traditional';
    position?: [number, number, number];
    facing?: 'left' | 'right';
  }>;
  objectStates?: Array<{
    objectId: string;
    assetId?: string;
    position?: [number, number, number];
    rotation?: [number, number, number];
    scale?: [number, number, number];
    visibility?: 'visible' | 'hidden' | 'offscreen';
    condition?: string;
  }>;
  worldStateId?: string;
  preserveFromPreviousScene?: boolean;
}

export type MotionRequiredSubjectBehavior =
  | 'static'
  | 'move-forward'
  | 'braking-wave'
  | 'convoy-flow'
  | 'smooth-flow'
  | 'orbit'
  | 'interact'
  | 'reveal';

export interface MotionRequiredSubjectSpec {
  id: string;
  label: string;
  role: 'primary' | 'supporting' | 'environment';
  semanticConcept: string;
  preferredAssetId?: string;
  continuityEntityId?: string;
  mustAnimate?: boolean;
  behavior?: MotionRequiredSubjectBehavior;
  count?: number;
  minAreaRatio?: number;
}

export interface MotionEnvironmentSpec {
  setting: string;
  groundPlane?: 'none' | 'road' | 'ground' | 'desk' | 'water' | 'space';
  roadCorridor?: boolean;
  laneCount?: number;
  required?: boolean;
}

export interface MotionVisualAcceptanceSpec {
  requireAllPrimarySubjects?: boolean;
  requireSubjectMotion?: boolean;
  forbiddenAssetIds?: string[];
}

export interface MotionSceneProductionDirection {
  locationId?: string;
  continuesLocationFromPrev?: boolean;
  heroObjectId?: string;
  lightingPreset?: string;
  compositionLayout?: string;
  particleSignature?: string;
  requiredSubjects?: MotionRequiredSubjectSpec[];
  environmentSpec?: MotionEnvironmentSpec;
  visualAcceptance?: MotionVisualAcceptanceSpec;
  shots?: Array<{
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
    assetInstructions?: Array<{
      assetId: string;
      purpose: string;
      required: boolean;
    }>;
  }>;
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
  pan?: number;
  playbackRate?: number;
  fadeInMs?: number;
  fadeOutMs?: number;
  muted: boolean;
  loop?: boolean;
  role?: 'music' | 'voiceover' | 'sfx' | 'ambience';
  bus?: 'master' | 'voiceover' | 'music' | 'sfx' | 'ambience';
  busId?: string;
  gainDb?: number;
  ducking?: {
    enabled: boolean;
    targetGain?: number;
    attackMs?: number;
    releaseMs?: number;
  };
  duckingDb?: number;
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

export interface MotionAudioBus {
  id: string;
  name: string;
  role: 'master' | 'music' | 'voiceover' | 'sfx' | 'ambience';
  gainDb?: number;
  muted?: boolean;
  solo?: boolean;
}

export interface MotionTtsConfig {
  provider: 'none' | 'openai' | 'google' | 'elevenlabs' | 'custom';
  model?: string;
  voiceId?: string;
  language?: string;
  outputFormat?: 'mp3' | 'wav' | 'aac' | 'opus';
  speakingRate?: number;
  instructions?: string;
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

export interface MotionAspectVariant {
  width: number;
  height: number;
  scenes: MotionScene[];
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
  narrationSegments?: Array<{
    sceneId: string;
    startMs: number;
    durationMs: number;
    text: string;
    language?: string;
  }>;
  sourceStoryId?: string;
  sourceAccuracyNote?: string;
  modelUsed?: string;
  generatedAt?: string;
  productionBible?: unknown;
  revisionHistory?: Array<{
    at: string;
    scope: 'project' | 'scene' | 'layers';
    instruction: string;
    summary: string;
  }>;
  [key: string]: unknown;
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
  aspectVariants?: {
    '9:16'?: MotionAspectVariant;
    '16:9'?: MotionAspectVariant;
    '1:1'?: MotionAspectVariant;
    '4:5'?: MotionAspectVariant;
    '21:9'?: MotionAspectVariant;
  };
}

export interface MotionResolutionPreset {
  id: string;
  label: string;
  aspectRatio: MotionAspectRatio;
  width: number;
  height: number;
}

export const MOTION_RESOLUTION_PRESETS: readonly MotionResolutionPreset[] = [
  { id: '1080p-16-9', label: '16:9 · 1920×1080 (Full HD)', aspectRatio: '16:9', width: 1920, height: 1080 },
  { id: '720p-16-9', label: '16:9 · 1280×720 (HD)', aspectRatio: '16:9', width: 1280, height: 720 },
  { id: '1080p-9-16', label: '9:16 · 1080×1920 (Reels / Shorts)', aspectRatio: '9:16', width: 1080, height: 1920 },
  { id: '720p-9-16', label: '9:16 · 720×1280 (Portrait HD)', aspectRatio: '9:16', width: 720, height: 1280 },
  { id: '1080p-1-1', label: '1:1 · 1080×1080 (Square)', aspectRatio: '1:1', width: 1080, height: 1080 },
  { id: '1080p-4-5', label: '4:5 · 1080×1350 (Feed Portrait)', aspectRatio: '4:5', width: 1080, height: 1350 },
  { id: 'cinema-21-9', label: '21:9 · 2560×1080 (CinemaScope)', aspectRatio: '21:9', width: 2560, height: 1080 },
];

const LayerShadowSchema = z.object({
  enabled: z.boolean(),
  color: z.string().max(64),
  blur: z.number().min(0).max(120),
  offsetX: z.number().min(-200).max(200),
  offsetY: z.number().min(-200).max(200),
});

const MotionKeyframeSchema = z.object({
  id: z.string().min(1).max(80),
  timeMs: z.number().min(0),
  value: z.union([z.number(), z.string().max(64), z.boolean()]),
  easing: z.enum(['linear', 'ease-in', 'ease-out', 'ease-in-out', 'cubic-bezier', 'spring', 'stepped']),
  bezier: z.tuple([z.number(), z.number(), z.number(), z.number()]).optional(),
});

const AnimationTrackSchema = z.object({
  id: z.string().min(1).max(80),
  property: z.enum([
    'x', 'y', 'width', 'height', 'scaleX', 'scaleY', 'rotation', 'opacity', 'blur',
    'pathProgress', 'revealProgress', 'color', 'visible',
    'camX', 'camY', 'camZoom', 'camPosX', 'camPosY', 'camPosZ',
    'camTargetX', 'camTargetY', 'camTargetZ', 'camFov', 'camOrthoScale',
  ]),
  keyframes: z.array(MotionKeyframeSchema).max(120),
});

const ThreeAxisSchema = z.enum(['x', 'y', 'z']);

export const MotionThreeAnimationBehaviorSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('orbit'),
    axis: ThreeAxisSchema,
    radius: z.number().min(0).max(1000),
    speed: z.number().min(-20).max(20),
    phase: z.number().optional(),
    startOffsetMs: z.number().min(0).max(120_000).optional(),
    seed: z.number().int().optional(),
  }),
  z.object({
    type: z.literal('float'),
    axis: ThreeAxisSchema,
    amplitude: z.number().min(-100).max(100),
    speed: z.number().min(-20).max(20),
    phase: z.number().optional(),
    startOffsetMs: z.number().min(0).max(120_000).optional(),
    seed: z.number().int().optional(),
  }),
  z.object({
    type: z.literal('rotate'),
    axis: ThreeAxisSchema,
    speed: z.number().min(-20).max(20),
    phase: z.number().optional(),
    startOffsetMs: z.number().min(0).max(120_000).optional(),
    seed: z.number().int().optional(),
  }),
  z.object({
    type: z.literal('pulse'),
    amplitude: z.number().min(0).max(0.8),
    speed: z.number().min(-20).max(20),
    phase: z.number().optional(),
    startOffsetMs: z.number().min(0).max(120_000).optional(),
    seed: z.number().int().optional(),
  }),
  z.object({
    type: z.literal('path-follow'),
    points: z.array(z.tuple([z.number(), z.number(), z.number()])).min(2).max(32),
    durationMs: z.number().int().min(1).max(120_000),
    loop: z.boolean().optional(),
    startOffsetMs: z.number().min(0).max(120_000).optional(),
    seed: z.number().int().optional(),
  }),
  z.object({
    type: z.literal('entrance'),
    startMs: z.number().min(0).max(120_000).optional(),
    durationMs: z.number().int().min(1).max(120_000),
    fromScale: z.number().min(0.05).max(2).optional(),
    startOffsetMs: z.number().min(0).max(120_000).optional(),
    seed: z.number().int().optional(),
  }),
  z.object({
    type: z.literal('exit'),
    startMs: z.number().min(0).max(120_000),
    durationMs: z.number().int().min(1).max(120_000),
    toScale: z.number().min(0.05).max(2).optional(),
    startOffsetMs: z.number().min(0).max(120_000).optional(),
    seed: z.number().int().optional(),
  }),
  z.object({
    type: z.literal('explode'),
    distance: z.number().min(0).max(100),
    speed: z.number().min(-20).max(20),
    phase: z.number().optional(),
    startOffsetMs: z.number().min(0).max(120_000).optional(),
    seed: z.number().int().optional(),
  }),
  z.object({
    type: z.literal('hinge'),
    axis: ThreeAxisSchema,
    amplitude: z.number().min(-Math.PI).max(Math.PI),
    speed: z.number().min(-20).max(20),
    phase: z.number().optional(),
    startOffsetMs: z.number().min(0).max(120_000).optional(),
    seed: z.number().int().optional(),
  }),
  z.object({
    type: z.literal('slider'),
    axis: ThreeAxisSchema,
    distance: z.number().min(-100).max(100),
    speed: z.number().min(-20).max(20),
    phase: z.number().optional(),
    startOffsetMs: z.number().min(0).max(120_000).optional(),
    seed: z.number().int().optional(),
  }),
  z.object({
    type: z.literal('gear'),
    axis: ThreeAxisSchema,
    speed: z.number().min(-20).max(20),
    ratio: z.number().min(-20).max(20).optional(),
    phase: z.number().optional(),
    startOffsetMs: z.number().min(0).max(120_000).optional(),
    seed: z.number().int().optional(),
  }),
]);

const MotionGltfManifestSchema = z.object({
  id: z.string().min(1).max(80),
  version: z.string().min(1).max(32),
  title: z.string().min(1).max(120),
  source: z.string().min(1).max(2048),
  license: z.object({
    name: z.string().min(1).max(120),
    url: z.string().max(1024).optional(),
    attributionRequired: z.boolean(),
    attributionText: z.string().max(500).optional(),
    spdxId: z.string().max(80).optional(),
    sourceUrl: z.string().max(1024).optional(),
    sourceRevision: z.string().max(80).optional(),
    retrievedAt: z.string().max(64).optional(),
    author: z.string().max(160).optional(),
  }).refine(
    license => !license.attributionRequired || Boolean(license.attributionText && license.attributionText.trim().length > 0),
    { message: 'Attribution text is required when license requires attribution.' },
  ),
  units: z.enum(['m', 'cm', 'mm']),
  unitScale: z.number().positive().max(1000),
  pivot: z.tuple([z.number(), z.number(), z.number()]),
  expectedBounds: z.object({
    min: z.tuple([z.number(), z.number(), z.number()]),
    max: z.tuple([z.number(), z.number(), z.number()]),
  }).optional(),
  memoryBudgetBytes: z.number().int().min(1024 * 1024).max(256 * 1024 * 1024),
  binarySource: z.string().max(2048).optional(),
  binarySizeBytes: z.number().int().positive().optional(),
  triangleCount: z.number().int().positive().optional(),
  binarySha256: z.string().max(64).optional(),
  textureCount: z.number().int().min(0).max(16).optional(),
  maxTextureDimension: z.number().int().min(0).max(4096).optional(),
  fallbackPrimitive: z.string().min(1).max(80),
  fallbackPolicy: z.enum(['declared-primitive', 'none']).optional(),
  animationNames: z.array(z.string().max(120)).max(32).optional(),
  reviewStatus: z.enum(['pending', 'approved', 'rejected']),
  reviewedBy: z.string().max(120).optional(),
  reviewedAt: z.string().max(64).optional(),
  ownerApprovalOverride: z.object({
    approvedBy: z.string().min(1).max(120),
    approvedAt: z.string().min(1).max(64),
    note: z.string().min(1).max(1000),
    outstandingChecks: z.array(z.string().max(240)).max(24).optional(),
  }).optional(),
}).passthrough();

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

export const MotionRequiredSubjectSpecSchema = z.object({
  id: z.string().min(1).max(80),
  label: z.string().min(1).max(120),
  role: z.enum(['primary', 'supporting', 'environment']).default('primary'),
  semanticConcept: z.string().min(1).max(120),
  preferredAssetId: z.string().max(80).optional(),
  continuityEntityId: z.string().max(80).optional(),
  mustAnimate: z.boolean().optional(),
  behavior: z.enum([
    'static',
    'move-forward',
    'braking-wave',
    'convoy-flow',
    'smooth-flow',
    'orbit',
    'interact',
    'reveal',
  ]).optional(),
  count: z.number().int().min(1).max(12).optional(),
  minAreaRatio: z.number().min(0.001).max(0.8).optional(),
});

export const MotionEnvironmentSpecSchema = z.object({
  setting: z.string().min(1).max(160),
  groundPlane: z.enum(['none', 'road', 'ground', 'desk', 'water', 'space']).optional(),
  roadCorridor: z.boolean().optional(),
  laneCount: z.number().int().min(1).max(4).optional(),
  required: z.boolean().optional(),
});

export const MotionVisualAcceptanceSpecSchema = z.object({
  requireAllPrimarySubjects: z.boolean().optional(),
  requireSubjectMotion: z.boolean().optional(),
  forbiddenAssetIds: z.array(z.string().max(80)).max(16).optional(),
});

export const MotionSceneProductionDirectionSchema = z.object({
  locationId: z.string().max(80).optional(),
  continuesLocationFromPrev: z.boolean().optional(),
  heroObjectId: z.string().max(80).optional(),
  lightingPreset: z.string().max(80).optional(),
  compositionLayout: z.string().max(80).optional(),
  particleSignature: z.string().max(80).optional(),
  requiredSubjects: z.array(MotionRequiredSubjectSpecSchema).max(12).optional(),
  environmentSpec: MotionEnvironmentSpecSchema.optional(),
  visualAcceptance: MotionVisualAcceptanceSpecSchema.optional(),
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
