import {
  createDefaultCamera,
  createDefaultShadow,
  type MotionAsset,
  type MotionAudioTrack,
  type MotionFps,
  type MotionLayer,
  type MotionProject,
  type MotionScene,
} from './motionTypes';
import {
  fadeInOutTrack,
  fadeInTrack,
  makeEditorialLayer,
  registerFlagshipShowcaseDirector,
  type FlagshipShowcaseBuildOptions,
  type FlagshipShowcaseDirector,
} from './flagshipShowcaseDirector';
import {
  MUSEUM_WOKE_UP_SHOT_COUNT,
  MUSEUM_WOKE_UP_SHOT_DURATION_SEC,
  MUSEUM_WOKE_UP_TOTAL_DURATION_MS,
} from './museumWokeUpThreeScene';

export const MUSEUM_WOKE_UP_PROJECT_ID = 'the-museum-that-woke-up-short-film';
export const MUSEUM_WOKE_UP_STORY_ID = 'the-museum-that-woke-up';

export const MUSEUM_WOKE_UP_AUDIO_URLS = {
  score: '/assets/motion/showcases/museum-woke-up/score-museum-adventure.mp3',
  sfx: '/assets/motion/showcases/museum-woke-up/sfx-museum-foley.mp3',
  line01: '/assets/motion/showcases/museum-woke-up/vo-maya-01-button.mp3',
  line02: '/assets/motion/showcases/museum-woke-up/vo-maya-02-likes-us.mp3',
} as const;

export interface MuseumShotSpec {
  shotNumber: number;
  id: string;
  title: string;
  durationSec: number;
  startSec: number;
  endSec: number;
  summary: string;
  dialogueLine?: {
    speaker: string;
    text: string;
    startMs: number;
    endMs: number;
    audioUrl: string;
  };
}

export const MUSEUM_WOKE_UP_CHARACTER_LOCKS = {
  maya: {
    assetId: 'Maya_LockedAsset',
    heightMeters: 1.34,
    description:
      'Curious 10-year-old girl with expressive face, short dark bob hair, bright red zip jacket, dark navy trousers, white-soled sneakers, and teal-and-tan school backpack.',
  },
  bolt: {
    assetId: 'BoltRobot_LockedAsset',
    heightMeters: 0.70,
    description:
      'Friendly museum maintenance robot with compact industrial-yellow and dark gunmetal body, rounded rectangular head, expressive glowing blue eyes, articulated two-claw arms, short weighted mechanical legs, and springy antenna.',
  },
  dinosaur: {
    assetId: 'MechanicalDinosaur_LockedAsset',
    heightMeters: 4.5,
    description:
      'Large articulated mechanical theropod with weathered titanium and gunmetal armor plates, brass hydraulic pistons, spinning bronze spine gears, 5-segment counterbalancing tail, hinged toothed jaw, expressive optical sensors, and chest diagnostic core.',
  },
  environment: {
    assetId: 'NaturalHistoryMuseum_LockedEnvironment',
    description:
      'Single coherent 32m x 44m Beaux-Arts Natural History Museum hall with checkered travertine floor, vaulted columns, glass fossil exhibit cases, control console with depressible red button, central dinosaur plinth, maintenance cart, safety net rack, charging station bay, power locker, and dinosaur bone pile.',
  },
} as const;

export const MUSEUM_WOKE_UP_SHOT_SPECS: readonly MuseumShotSpec[] = [
  {
    shotNumber: 1,
    id: 'museum-shot-01',
    title: 'Shot 01 · The Discovery',
    durationSec: 15,
    startSec: 0,
    endSec: 15,
    summary:
      'Maya explores the grand Natural History Museum hall and discovers small maintenance robot Bolt repairing a display console hatch.',
  },
  {
    shotNumber: 2,
    id: 'museum-shot-02',
    title: 'Shot 02 · The Button',
    durationSec: 15,
    startSec: 15,
    endSec: 30,
    summary:
      'Maya asks what the red button does and visibly depresses it; the museum gallery wakes up and the Mechanical Dinosaur turns its head first before stirring to life.',
    dialogueLine: {
      speaker: 'Maya',
      text: 'What does this button do?',
      startMs: 2000,
      endMs: 4100,
      audioUrl: MUSEUM_WOKE_UP_AUDIO_URLS.line01,
    },
  },
  {
    shotNumber: 3,
    id: 'museum-shot-03',
    title: 'Shot 03 · The Chase',
    durationSec: 15,
    startSec: 30,
    endSec: 45,
    summary:
      'The giant Mechanical Dinosaur steps down off its plinth, crushes a stanchion, roars, and strides down the hall as Maya and Bolt sprint together.',
  },
  {
    shotNumber: 4,
    id: 'museum-shot-04',
    title: 'Shot 04 · The Real Problem',
    durationSec: 15,
    startSec: 45,
    endSec: 60,
    summary:
      'Hiding behind a fossil case, Bolt scans the sparking Dinosaur and discovers it is malfunctioning and limping desperately toward its empty Charging Station.',
  },
  {
    shotNumber: 5,
    id: 'museum-shot-05',
    title: 'Shot 05 · The Plan',
    durationSec: 15,
    startSec: 60,
    endSec: 75,
    summary:
      'Teamwork: Maya grabs a magnetic wrench from the maintenance cart and throws it in a clean arc; Bolt catches it and climbs up the Dinosaur’s mechanical leg.',
  },
  {
    shotNumber: 6,
    id: 'museum-shot-06',
    title: 'Shot 06 · The Escape',
    durationSec: 15,
    startSec: 75,
    endSec: 90,
    summary:
      'The Dinosaur whips its articulated tail knocking Bolt airborne; Maya stretches out a museum exhibit net to catch Bolt as they roll clear of falling glass cases.',
  },
  {
    shotNumber: 7,
    id: 'museum-shot-07',
    title: 'Shot 07 · The Solution',
    durationSec: 15,
    startSec: 90,
    endSec: 105,
    summary:
      'Bolt guides the limping Dinosaur into the Charging Station Bay while Maya retrieves the missing Power Cell and physically pushes it home to restore power.',
  },
  {
    shotNumber: 8,
    id: 'museum-shot-08',
    title: 'Shot 08 · The Twist',
    durationSec: 15,
    startSec: 105,
    endSec: 120,
    summary:
      'The calmed Dinosaur gently nudges Maya’s hand ("I think it likes us.") — then sneezes thunderously, launching Maya and Bolt comically into the dinosaur bone pile.',
    dialogueLine: {
      speaker: 'Maya',
      text: 'I think it likes us.',
      startMs: 4000,
      endMs: 6700,
      audioUrl: MUSEUM_WOKE_UP_AUDIO_URLS.line02,
    },
  },
] as const;

export function isMuseumWokeUpProject(project: MotionProject | null | undefined): boolean {
  if (!project) return false;
  return (
    project.id === MUSEUM_WOKE_UP_PROJECT_ID ||
    project.title.trim().toUpperCase() === 'THE MUSEUM THAT WOKE UP'
  );
}

function buildMuseumAudioAssets(createdAt: string): MotionAsset[] {
  const entries = [
    {
      id: 'asset-museum-score',
      name: 'The Museum That Woke Up — Adventure Score (120s)',
      url: MUSEUM_WOKE_UP_AUDIO_URLS.score,
      size: 2881454,
    },
    {
      id: 'asset-museum-sfx',
      name: 'The Museum That Woke Up — Museum & Dinosaur Foley (120s)',
      url: MUSEUM_WOKE_UP_AUDIO_URLS.sfx,
      size: 2881454,
    },
    {
      id: 'asset-museum-vo-1',
      name: 'Maya Dialogue — Shot 02 ("What does this button do?")',
      url: MUSEUM_WOKE_UP_AUDIO_URLS.line01,
      size: 39541,
    },
    {
      id: 'asset-museum-vo-2',
      name: 'Maya Dialogue — Shot 08 ("I think it likes us.")',
      url: MUSEUM_WOKE_UP_AUDIO_URLS.line02,
      size: 58349,
    },
  ];
  return entries.map(entry => ({
    id: entry.id,
    name: entry.name,
    kind: 'audio',
    mimeType: 'audio/mpeg',
    size: entry.size,
    createdAt,
    localUrl: entry.url,
  }));
}

function buildMuseumAudioTracks(): MotionAudioTrack[] {
  return [
    {
      id: 'track-museum-score',
      assetId: 'asset-museum-score',
      name: 'Orchestral Adventure Score',
      role: 'music',
      src: MUSEUM_WOKE_UP_AUDIO_URLS.score,
      startMs: 0,
      durationMs: MUSEUM_WOKE_UP_TOTAL_DURATION_MS,
      trimStartMs: 0,
      volume: 0.76,
      muted: false,
      fadeInMs: 800,
      fadeOutMs: 1400,
      ducking: {
        enabled: true,
        targetGain: 0.44,
        attackMs: 180,
        releaseMs: 420,
      },
    },
    {
      id: 'track-museum-sfx',
      assetId: 'asset-museum-sfx',
      name: 'Museum Ambience, Dino Mechanics & Comedy Foley',
      role: 'sfx',
      src: MUSEUM_WOKE_UP_AUDIO_URLS.sfx,
      startMs: 0,
      durationMs: MUSEUM_WOKE_UP_TOTAL_DURATION_MS,
      trimStartMs: 0,
      volume: 0.88,
      muted: false,
      fadeInMs: 400,
      fadeOutMs: 1000,
    },
    {
      id: 'track-museum-vo-01',
      assetId: 'asset-museum-vo-1',
      name: 'Maya — Shot 02 ("What does this button do?")',
      role: 'voiceover',
      src: MUSEUM_WOKE_UP_AUDIO_URLS.line01,
      startMs: 15000 + 2000,
      durationMs: 1750,
      trimStartMs: 0,
      volume: 1.0,
      muted: false,
      fadeInMs: 40,
      fadeOutMs: 100,
    },
    {
      id: 'track-museum-vo-02',
      assetId: 'asset-museum-vo-2',
      name: 'Maya — Shot 08 ("I think it likes us.")',
      role: 'voiceover',
      src: MUSEUM_WOKE_UP_AUDIO_URLS.line02,
      startMs: 105000 + 4000,
      durationMs: 2550,
      trimStartMs: 0,
      volume: 1.0,
      muted: false,
      fadeInMs: 40,
      fadeOutMs: 100,
    },
  ];
}

function buildMuseumShotScene(spec: MuseumShotSpec, width: number, height: number): MotionScene {
  const shotIndex = spec.shotNumber - 1;
  const durationMs = MUSEUM_WOKE_UP_SHOT_DURATION_SEC * 1000;

  const layers: MotionLayer[] = [
    // Primary full-frame 3D animated film stage with RESTRAINED photographic bloom (no highlight blowout!)
    makeEditorialLayer({
      id: `museum-woke-up-shot-0${spec.shotNumber}-3d-stage`,
      name: `${spec.title} (3D Stage)`,
      kind: 'object-3d',
      x: width / 2,
      y: height / 2,
      width,
      height,
      zIndex: 1,
      startMs: 0,
      endMs: durationMs,
      color: '#eab308',
      threeConfig: {
        primitive: 'museum-woke-up',
        lightingPreset: 'editorial-warm',
        accentColor: '#eab308',
        animationSeed: shotIndex,
        spinSpeed: 0,
        postProcessing: {
          bloom: {
            enabled: true,
            strength: 0.08,
            radius: 0.28,
            threshold: 0.97,
          },
          colorGrade: {
            contrast: 1.04,
            saturation: 1.05,
            warmth: 0.04,
            vignette: 0.14,
          },
        },
      },
    }),
  ];

  // Separate post-production subtitle layer (NEVER baked into the 3D scene!)
  if (spec.dialogueLine) {
    const line = spec.dialogueLine;
    layers.push(
      makeEditorialLayer({
        id: `museum-woke-up-shot-0${spec.shotNumber}-subtitle`,
        name: `Subtitle · ${line.speaker}`,
        kind: 'text',
        x: width / 2,
        y: Math.round(height * 0.88),
        width: Math.round(width * 0.68),
        height: Math.round(height * 0.08),
        zIndex: 14,
        startMs: line.startMs,
        endMs: line.endMs,
        color: '#f8fafc',
        backgroundColor: 'rgba(12, 16, 24, 0.62)',
        borderRadius: 10,
        shadow: {
          ...createDefaultShadow(true),
          color: 'rgba(0, 0, 0, 0.85)',
          blur: 12,
          offsetY: 2,
        },
        textConfig: {
          content: `“${line.text}”`,
          fontFamily: 'Georgia, "Times New Roman", serif',
          fontSize: Math.max(20, Math.round(width * 0.022)),
          fontWeight: 500,
          lineHeight: 1.25,
          letterSpacing: 0.35,
          align: 'center',
          revealMode: 'none',
          backgroundPadding: 14,
        },
        tracks: [
          fadeInOutTrack(
            `museum-sub-fade-${spec.shotNumber}`,
            line.startMs,
            line.startMs + 220,
            line.endMs - 260,
            line.endMs,
            0.98,
          ),
        ],
      }),
    );
  }

  // Final comedic end-title overlay in Shot 08: "THE MUSEUM THAT WOKE UP"
  if (spec.shotNumber === MUSEUM_WOKE_UP_SHOT_COUNT) {
    layers.push(
      makeEditorialLayer({
        id: 'museum-woke-up-end-title',
        name: 'Final Title · THE MUSEUM THAT WOKE UP',
        kind: 'text',
        x: width / 2,
        y: Math.round(height * 0.17),
        width: Math.round(width * 0.88),
        height: Math.round(height * 0.14),
        zIndex: 20,
        startMs: 11400,
        endMs: durationMs,
        color: '#fff7e0',
        shadow: {
          ...createDefaultShadow(true),
          color: 'rgba(10, 14, 22, 0.94)',
          blur: 24,
          offsetY: 4,
        },
        textConfig: {
          content: 'THE MUSEUM THAT WOKE UP',
          fontFamily: 'Georgia, "Times New Roman", serif',
          fontSize: Math.round(width * 0.048),
          fontWeight: 700,
          lineHeight: 1.08,
          letterSpacing: Math.round(width * 0.0065),
          align: 'center',
          revealMode: 'none',
          uppercase: true,
        },
        tracks: [fadeInTrack('museum-title-in', 11400, 12800, 1)],
      }),
    );
  }

  return {
    id: `scene-museum-woke-up-0${spec.shotNumber}`,
    name: spec.title,
    durationMs,
    background: {
      kind: 'solid',
      color: '#1d2430',
    },
    camera: createDefaultCamera(),
    transition: spec.shotNumber === 1 ? 'fade' : 'crossfade',
    transitionDurationMs: spec.shotNumber === 1 ? 450 : 280,
    layers,
  };
}

export function createMuseumWokeUpMotionProject(
  options: FlagshipShowcaseBuildOptions = {},
): MotionProject {
  const width = options.width ?? 1280;
  const height = options.height ?? 720;
  const fps: MotionFps = options.fps === 30 || options.fps === 60 ? options.fps : 24;
  const now = new Date().toISOString();

  return {
    schemaVersion: 1,
    id: options.projectId ?? MUSEUM_WOKE_UP_PROJECT_ID,
    title: 'THE MUSEUM THAT WOKE UP',
    aspectRatio: '16:9',
    width,
    height,
    fps,
    assets: buildMuseumAudioAssets(now),
    audioTracks: buildMuseumAudioTracks(),
    scenes: MUSEUM_WOKE_UP_SHOT_SPECS.map(spec => buildMuseumShotScene(spec, width, height)),
    createdAt: now,
    updatedAt: now,
    revision: 1,
  };
}

export const MUSEUM_WOKE_UP_FLAGSHIP_DIRECTOR: FlagshipShowcaseDirector = {
  storyId: MUSEUM_WOKE_UP_STORY_ID,
  meta: {
    storyId: MUSEUM_WOKE_UP_STORY_ID,
    showcaseId: MUSEUM_WOKE_UP_PROJECT_ID,
    featured: true,
    eyebrow: '3D ANIMATED SHORT FILM · 2:00',
    title: 'THE MUSEUM THAT WOKE UP',
    summary:
      '8 connected 15-second 3D shots following Maya, maintenance robot Bolt, and a giant Mechanical Dinosaur through a Natural History Museum with full physical interactions, adventure score, and comedic finale.',
    visualStyle: 'Cinematic 3D PBR Adventure · Controlled Photographic Lighting',
    formatLabel: '16:9 Widescreen · 120s · 24fps',
    capabilities: ['3 Locked 3D Character Rigs', '8 × 15s Continuous Shots', 'Physical Object Interactions', 'Score, SFX & Dialogue'],
    previewTimeMs: 96000,
    supportsPortraitVariant: false,
  },
  buildProject: createMuseumWokeUpMotionProject,
};

registerFlagshipShowcaseDirector(MUSEUM_WOKE_UP_FLAGSHIP_DIRECTOR);
