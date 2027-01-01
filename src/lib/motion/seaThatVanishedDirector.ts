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
  SEA_THAT_VANISHED_SEQUENCE_COUNT,
  SEA_THAT_VANISHED_SEQUENCE_DURATION_SEC,
  SEA_THAT_VANISHED_TOTAL_DURATION_MS,
} from './seaThatVanishedScene';

export const SEA_THAT_VANISHED_PROJECT_ID = 'the-sea-that-vanished-documentary';
export const SEA_THAT_VANISHED_STORY_ID = 'the-sea-that-vanished';

export const SEA_THAT_VANISHED_AUDIO_URLS = {
  score: '/assets/motion/showcases/sea-that-vanished/score-mediterranean-documentary.mp3',
  sfx: '/assets/motion/showcases/sea-that-vanished/sfx-mediterranean-ambience.mp3',
  vo01: '/assets/motion/showcases/sea-that-vanished/vo-seq-01.mp3',
  vo02: '/assets/motion/showcases/sea-that-vanished/vo-seq-02.mp3',
  vo03: '/assets/motion/showcases/sea-that-vanished/vo-seq-03.mp3',
  vo04: '/assets/motion/showcases/sea-that-vanished/vo-seq-04.mp3',
  vo05: '/assets/motion/showcases/sea-that-vanished/vo-seq-05.mp3',
  vo06: '/assets/motion/showcases/sea-that-vanished/vo-seq-06.mp3',
  vo07: '/assets/motion/showcases/sea-that-vanished/vo-seq-07.mp3',
  vo08: '/assets/motion/showcases/sea-that-vanished/vo-seq-08.mp3',
} as const;

export interface DocumentaryGraphicCue {
  id: string;
  label: string;
  sublabel?: string;
  startMs: number;
  endMs: number;
  position: 'top-left' | 'bottom-left';
}

export interface SeaDocumentarySequenceSpec {
  sequenceNumber: number;
  id: string;
  title: string;
  durationSec: number;
  startSec: number;
  endSec: number;
  visualModes: readonly ('3d-reconstruction' | 'scientific-explanation' | 'field-evidence')[];
  narration: {
    audioUrl: string;
    assetId: string;
    fileBytes: number;
    offsetInSequenceMs: number;
    durationMs: number;
    text: string;
  };
  graphics: readonly DocumentaryGraphicCue[];
}

export const SEA_THAT_VANISHED_SEQUENCE_SPECS: readonly SeaDocumentarySequenceSpec[] = [
  {
    sequenceNumber: 1,
    id: 'sea-seq-01',
    title: 'Sequence 01 · The Impossible Question',
    durationSec: 30,
    startSec: 0,
    endSec: 30,
    visualModes: ['3d-reconstruction', 'scientific-explanation'],
    narration: {
      audioUrl: SEA_THAT_VANISHED_AUDIO_URLS.vo01,
      assetId: 'asset-sea-vo-01',
      fileBytes: 605040,
      offsetInSequenceMs: 1400,
      durationMs: 25350,
      text: "What if one of the world's most famous seas almost disappeared? Today, the Mediterranean is one of the world's most recognisable seas. But millions of years ago, this enormous basin experienced a transformation so dramatic that its waters retreated, leaving behind vast deposits of salt. How could an entire sea change so profoundly?",
    },
    graphics: [
      {
        id: 'seq01-loc-modern',
        label: 'MEDITERRANEAN BASIN',
        sublabel: 'PRESENT DAY · DEPTH UP TO 5,267 M',
        startMs: 1800,
        endMs: 10200,
        position: 'top-left',
      },
      {
        id: 'seq01-era-msc',
        label: 'MESSINIAN SALINITY CRISIS',
        sublabel: 'LATE MIOCENE · ~5.96 – 5.33 MILLION YEARS AGO',
        startMs: 13200,
        endMs: 28200,
        position: 'bottom-left',
      },
    ],
  },
  {
    sequenceNumber: 2,
    id: 'sea-seq-02',
    title: 'Sequence 02 · The Connection',
    durationSec: 30,
    startSec: 30,
    endSec: 60,
    visualModes: ['3d-reconstruction', 'scientific-explanation'],
    narration: {
      audioUrl: SEA_THAT_VANISHED_AUDIO_URLS.vo02,
      assetId: 'asset-sea-vo-02',
      fileBytes: 622594,
      offsetInSequenceMs: 1400,
      durationMs: 26080,
      text: 'Earlier in the Miocene, the Mediterranean lost its eastern connection to the Indian Ocean. Its survival depended on narrow western gateways linking it to the Atlantic. As Africa slowly converged with Europe, tectonic uplift and shifting sea levels gradually constricted those marine corridors, turning an open sea into a vulnerable, semi-enclosed basin.',
    },
    graphics: [
      {
        id: 'seq02-gateways',
        label: 'WESTERN ATLANTIC GATEWAYS',
        sublabel: 'ANCESTRAL BETIC & RIFIAN MARINE CORRIDORS',
        startMs: 2200,
        endMs: 14500,
        position: 'top-left',
      },
      {
        id: 'seq02-tectonics',
        label: 'AFRICAN – EURASIAN CONVERGENCE',
        sublabel: 'REGIONAL UPLIFT & SEA-LEVEL RESTRICTION',
        startMs: 15500,
        endMs: 28200,
        position: 'bottom-left',
      },
    ],
  },
  {
    sequenceNumber: 3,
    id: 'sea-seq-03',
    title: 'Sequence 03 · The Evaporation',
    durationSec: 30,
    startSec: 60,
    endSec: 90,
    visualModes: ['3d-reconstruction', 'scientific-explanation'],
    narration: {
      audioUrl: SEA_THAT_VANISHED_AUDIO_URLS.vo03,
      assetId: 'asset-sea-vo-03',
      fileBytes: 639521,
      offsetInSequenceMs: 1200,
      durationMs: 26780,
      text: 'Around five point nine six million years ago, Atlantic inflow became severely restricted. Under a warm, arid climate, evaporation far outpaced rivers and rainfall. Across multiple stages, and differently between western and eastern sub-basins, shorelines retreated, water levels fell, and trapped waters grew increasingly saline, precipitating vast crusts of gypsum and salt.',
    },
    graphics: [
      {
        id: 'seq03-onset',
        label: 'CRISIS ONSET · ~5.96 Ma',
        sublabel: 'NET EVAPORATION EXCEEDS RIVER & RAINFALL INFLOW',
        startMs: 1800,
        endMs: 14500,
        position: 'top-left',
      },
      {
        id: 'seq03-evaporites',
        label: 'MULTI-STAGE EVAPORITE DEPOSITION',
        sublabel: 'CONDITIONS VARIED ACROSS WESTERN & EASTERN SUB-BASINS',
        startMs: 15600,
        endMs: 28400,
        position: 'bottom-left',
      },
    ],
  },
  {
    sequenceNumber: 4,
    id: 'sea-seq-04',
    title: 'Sequence 04 · The World Below',
    durationSec: 30,
    startSec: 90,
    endSec: 120,
    visualModes: ['scientific-explanation', '3d-reconstruction'],
    narration: {
      audioUrl: SEA_THAT_VANISHED_AUDIO_URLS.vo04,
      assetId: 'asset-sea-vo-04',
      fileBytes: 638894,
      offsetInSequenceMs: 1200,
      durationMs: 26750,
      text: "Deep beneath today's Mediterranean seafloor lies a monumental geological archive. Seismic surveys and ocean drilling reveal layered evaporites of gypsum and halite rock salt, exceeding a kilometre in thickness across parts of the deep basins. Between five point five nine and five point five five million years ago, this vast salt giant accumulated on an unprecedented scale.",
    },
    graphics: [
      {
        id: 'seq04-cutaway',
        label: 'SUBSURFACE STRATIGRAPHIC CUTAWAY',
        sublabel: 'PLIO-QUATERNARY OOZE · UPPER EVAPORITES · HALITE · LOWER GYPSUM',
        startMs: 2000,
        endMs: 14800,
        position: 'top-left',
      },
      {
        id: 'seq04-halite',
        label: 'MEDITERRANEAN SALT GIANT · ~5.59 – 5.55 Ma',
        sublabel: 'HALITE & GYPSUM LAYERS > 1 KM THICK (~1 MILLION KM³)',
        startMs: 15800,
        endMs: 28400,
        position: 'bottom-left',
      },
    ],
  },
  {
    sequenceNumber: 5,
    id: 'sea-seq-05',
    title: 'Sequence 05 · The Atlantic Returns',
    durationSec: 30,
    startSec: 120,
    endSec: 150,
    visualModes: ['3d-reconstruction', 'scientific-explanation'],
    narration: {
      audioUrl: SEA_THAT_VANISHED_AUDIO_URLS.vo05,
      assetId: 'asset-sea-vo-05',
      fileBytes: 633879,
      offsetInSequenceMs: 1300,
      durationMs: 26550,
      text: 'Around five point three three million years ago, at the start of the Zanclean age, Atlantic waters reconnected through the Strait of Gibraltar. One prominent geological model proposes a colossal flood carving a deep channel across the sill and refilling the basin within months to a few years. Yet scientists continue to debate the exact speed and magnitude of this reconnection.',
    },
    graphics: [
      {
        id: 'seq05-zanclean',
        label: 'ZANCLEAN RECONNECTION · ~5.33 Ma',
        sublabel: 'ATLANTIC RE-ENTRY VIA THE STRAIT OF GIBRALTAR',
        startMs: 1800,
        endMs: 13800,
        position: 'top-left',
      },
      {
        id: 'seq05-model-note',
        label: 'SCIENTIFIC SCENARIO · RAPID REFLOODING MODEL',
        sublabel: 'EXACT RATE, PATHWAYS & MAGNITUDE REMAIN ACTIVE RESEARCH',
        startMs: 14800,
        endMs: 28400,
        position: 'bottom-left',
      },
    ],
  },
  {
    sequenceNumber: 6,
    id: 'sea-seq-06',
    title: 'Sequence 06 · Life Returns',
    durationSec: 30,
    startSec: 150,
    endSec: 180,
    visualModes: ['3d-reconstruction'],
    narration: {
      audioUrl: SEA_THAT_VANISHED_AUDIO_URLS.vo06,
      assetId: 'asset-sea-vo-06',
      fileBytes: 639521,
      offsetInSequenceMs: 1200,
      durationMs: 26780,
      text: 'As open-ocean exchange returned, normal salinity and deep marine circulation gradually re-established across the basin. During the crisis, extreme salinity had devastated many native marine species while brackish habitats briefly spread. With the Zanclean reconnection, Atlantic ocean life recolonised the Mediterranean, rebuilding rich marine ecosystems across its newly flooded depths.',
    },
    graphics: [
      {
        id: 'seq06-marine',
        label: 'EARLY PLIOCENE MARINE RECOVERY',
        sublabel: 'NORMAL SALINITY & ATLANTIC RECOLONISATION RESTORED',
        startMs: 2400,
        endMs: 16500,
        position: 'top-left',
      },
    ],
  },
  {
    sequenceNumber: 7,
    id: 'sea-seq-07',
    title: 'Sequence 07 · The Evidence',
    durationSec: 30,
    startSec: 180,
    endSec: 210,
    visualModes: ['field-evidence', 'scientific-explanation'],
    narration: {
      audioUrl: SEA_THAT_VANISHED_AUDIO_URLS.vo07,
      assetId: 'asset-sea-vo-07',
      fileBytes: 644537,
      offsetInSequenceMs: 1100,
      durationMs: 26980,
      text: 'We know this extraordinary history from direct physical evidence. Across exposed outcrops in Sicily, southern Spain, and Italy, field geologists examine towering beds of crystalline gypsum, fossil micro-organisms, and ancient erosion surfaces, alongside sediment cores drilled from the seafloor. Separating direct rock observations from scientific models remains essential to reading the crisis accurately.',
    },
    graphics: [
      {
        id: 'seq07-outcrop',
        label: 'PRESENT-DAY FIELD EVIDENCE',
        sublabel: 'EXPOSED MESSINIAN SELENITE GYPSUM · SICILY, SPAIN & ITALY',
        startMs: 2000,
        endMs: 14800,
        position: 'top-left',
      },
      {
        id: 'seq07-method',
        label: 'DIRECT ROCK RECORD & SEAFLOOR CORES',
        sublabel: 'DISTINGUISHING OBSERVATION FROM GEOLOGICAL INTERPRETATION',
        startMs: 15800,
        endMs: 28200,
        position: 'bottom-left',
      },
    ],
  },
  {
    sequenceNumber: 8,
    id: 'sea-seq-08',
    title: 'Sequence 08 · The Sea We Know',
    durationSec: 30,
    startSec: 210,
    endSec: 240,
    visualModes: ['3d-reconstruction'],
    narration: {
      audioUrl: SEA_THAT_VANISHED_AUDIO_URLS.vo08,
      assetId: 'asset-sea-vo-08',
      fileBytes: 412569,
      offsetInSequenceMs: 1600,
      durationMs: 17320,
      text: 'The Mediterranean we know today is not a permanent feature of our planet. Its history is written in the rocks beneath it. Millions of years ago, an extraordinary geological transformation reshaped this basin. And the evidence is still there, waiting to be read.',
    },
    graphics: [
      {
        id: 'seq08-modern',
        label: 'THE MEDITERRANEAN TODAY',
        sublabel: 'A LIVING SEA SHAPED BY DEEP GEOLOGICAL TIME',
        startMs: 1800,
        endMs: 12500,
        position: 'top-left',
      },
    ],
  },
] as const;

export function isSeaThatVanishedProject(project: MotionProject | null | undefined): boolean {
  if (!project) return false;
  return (
    project.id === SEA_THAT_VANISHED_PROJECT_ID ||
    project.title.trim().toUpperCase() === 'THE SEA THAT VANISHED'
  );
}

function buildDocumentaryAudioAssets(createdAt: string): MotionAsset[] {
  const entries = [
    {
      id: 'asset-sea-score',
      name: 'The Sea That Vanished — Documentary Score (240s)',
      url: SEA_THAT_VANISHED_AUDIO_URLS.score,
      size: 5761611,
    },
    {
      id: 'asset-sea-sfx',
      name: 'The Sea That Vanished — Natural Soundscape (240s)',
      url: SEA_THAT_VANISHED_AUDIO_URLS.sfx,
      size: 5761611,
    },
    ...SEA_THAT_VANISHED_SEQUENCE_SPECS.map(spec => ({
      id: spec.narration.assetId,
      name: `Narration · ${spec.title}`,
      url: spec.narration.audioUrl,
      size: spec.narration.fileBytes,
    })),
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

function buildDocumentaryAudioTracks(): MotionAudioTrack[] {
  return [
    {
      id: 'track-sea-score',
      assetId: 'asset-sea-score',
      name: 'Restrained Atmospheric Documentary Score',
      role: 'music',
      src: SEA_THAT_VANISHED_AUDIO_URLS.score,
      startMs: 0,
      durationMs: SEA_THAT_VANISHED_TOTAL_DURATION_MS,
      trimStartMs: 0,
      volume: 0.58,
      muted: false,
      fadeInMs: 1600,
      fadeOutMs: 2800,
      ducking: {
        enabled: true,
        targetGain: 0.42,
        attackMs: 240,
        releaseMs: 650,
      },
    },
    {
      id: 'track-sea-sfx',
      assetId: 'asset-sea-sfx',
      name: 'Mediterranean Ocean, Wind, Cascade & Field Ambience',
      role: 'sfx',
      src: SEA_THAT_VANISHED_AUDIO_URLS.sfx,
      startMs: 0,
      durationMs: SEA_THAT_VANISHED_TOTAL_DURATION_MS,
      trimStartMs: 0,
      volume: 0.52,
      muted: false,
      fadeInMs: 1200,
      fadeOutMs: 2200,
      ducking: {
        enabled: true,
        targetGain: 0.58,
        attackMs: 220,
        releaseMs: 520,
      },
    },
    ...SEA_THAT_VANISHED_SEQUENCE_SPECS.map(spec => ({
      id: `track-sea-vo-0${spec.sequenceNumber}`,
      assetId: spec.narration.assetId,
      name: `Narrator · ${spec.title}`,
      role: 'voiceover' as const,
      src: spec.narration.audioUrl,
      startMs: spec.startSec * 1000 + spec.narration.offsetInSequenceMs,
      durationMs: spec.narration.durationMs,
      trimStartMs: 0,
      volume: 1.0,
      muted: false,
      fadeInMs: 60,
      fadeOutMs: 140,
    })),
  ];
}

function buildDocumentarySequenceScene(
  spec: SeaDocumentarySequenceSpec,
  width: number,
  height: number,
): MotionScene {
  const seqIndex = spec.sequenceNumber - 1;
  const durationMs = SEA_THAT_VANISHED_SEQUENCE_DURATION_SEC * 1000;

  const layers: MotionLayer[] = [
    // Primary full-frame photorealistic 3D documentary stage with strictly controlled bloom
    makeEditorialLayer({
      id: `sea-that-vanished-seq-0${spec.sequenceNumber}-3d-stage`,
      name: `${spec.title} (3D Stage)`,
      kind: 'object-3d',
      x: width / 2,
      y: height / 2,
      width,
      height,
      zIndex: 1,
      startMs: 0,
      endMs: durationMs,
      color: '#1b6491',
      threeConfig: {
        primitive: 'sea-that-vanished',
        lightingPreset: 'architectural-daylight',
        accentColor: '#38bdf8',
        animationSeed: seqIndex,
        spinSpeed: 0,
        postProcessing: {
          bloom: {
            enabled: true,
            strength: 0.06,
            radius: 0.24,
            threshold: 0.97,
          },
          colorGrade: {
            contrast: 1.05,
            saturation: 1.02,
            warmth: 0.02,
            vignette: 0.16,
          },
        },
      },
    }),
  ];

  // Refined BBC Earth / NatGeo post-production scientific lower-thirds & era badges
  for (const cue of spec.graphics) {
    const isTop = cue.position === 'top-left';
    const boxWidth = Math.round(width * 0.44);
    const boxX = Math.round(width * 0.045 + boxWidth / 2);
    const titleY = isTop ? Math.round(height * 0.085) : Math.round(height * 0.855);

    layers.push(
      makeEditorialLayer({
        id: `sea-graphic-${cue.id}`,
        name: `Graphic · ${cue.label}`,
        kind: 'text',
        x: boxX,
        y: titleY,
        width: boxWidth,
        height: Math.round(height * (cue.sublabel ? 0.095 : 0.055)),
        zIndex: 12,
        startMs: cue.startMs,
        endMs: cue.endMs,
        color: '#f1f5f9',
        backgroundColor: 'rgba(8, 17, 29, 0.64)',
        borderRadius: 6,
        shadow: {
          ...createDefaultShadow(true),
          color: 'rgba(3, 8, 16, 0.82)',
          blur: 14,
          offsetY: 2,
        },
        textConfig: {
          content: cue.sublabel ? `${cue.label}\n${cue.sublabel}` : cue.label,
          fontFamily: 'Inter, "Helvetica Neue", Arial, sans-serif',
          fontSize: Math.max(13, Math.round(width * 0.0125)),
          fontWeight: 600,
          lineHeight: 1.42,
          letterSpacing: 1.35,
          align: 'left',
          revealMode: 'none',
          backgroundPadding: 14,
        },
        tracks: [
          fadeInOutTrack(
            `sea-graphic-fade-${cue.id}`,
            cue.startMs,
            cue.startMs + 550,
            cue.endMs - 550,
            cue.endMs,
            0.96,
          ),
        ],
      }),
    );
  }

  // Final screen title in Sequence 08 (03:51.5 – 04:00.0):
  // "THE SEA THAT VANISHED" + subtitle "A MOTION STUDIO DOCUMENTARY"
  if (spec.sequenceNumber === SEA_THAT_VANISHED_SEQUENCE_COUNT) {
    layers.push(
      makeEditorialLayer({
        id: 'sea-that-vanished-end-title',
        name: 'Final Title · THE SEA THAT VANISHED',
        kind: 'text',
        x: width / 2,
        y: Math.round(height * 0.22),
        width: Math.round(width * 0.86),
        height: Math.round(height * 0.12),
        zIndex: 20,
        startMs: 21200,
        endMs: durationMs,
        color: '#f8fafc',
        shadow: {
          ...createDefaultShadow(true),
          color: 'rgba(4, 8, 18, 0.92)',
          blur: 24,
          offsetY: 4,
        },
        textConfig: {
          content: 'THE SEA THAT VANISHED',
          fontFamily: 'Georgia, "Times New Roman", serif',
          fontSize: Math.round(width * 0.048),
          fontWeight: 700,
          lineHeight: 1.1,
          letterSpacing: Math.round(width * 0.008),
          align: 'center',
          revealMode: 'none',
          uppercase: true,
        },
        tracks: [fadeInTrack('sea-end-title-in', 21200, 23200, 1)],
      }),
      makeEditorialLayer({
        id: 'sea-that-vanished-end-subtitle',
        name: 'Final Subtitle · A MOTION STUDIO DOCUMENTARY',
        kind: 'text',
        x: width / 2,
        y: Math.round(height * 0.31),
        width: Math.round(width * 0.62),
        height: Math.round(height * 0.06),
        zIndex: 21,
        startMs: 22400,
        endMs: durationMs,
        color: '#cbd5e1',
        shadow: {
          ...createDefaultShadow(true),
          color: 'rgba(4, 8, 18, 0.9)',
          blur: 14,
          offsetY: 2,
        },
        textConfig: {
          content: 'A MOTION STUDIO DOCUMENTARY',
          fontFamily: 'Inter, "Helvetica Neue", Arial, sans-serif',
          fontSize: Math.max(14, Math.round(width * 0.015)),
          fontWeight: 500,
          lineHeight: 1.2,
          letterSpacing: Math.round(width * 0.0048),
          align: 'center',
          revealMode: 'none',
          uppercase: true,
        },
        tracks: [fadeInTrack('sea-end-subtitle-in', 22400, 24200, 0.92)],
      }),
    );
  }

  return {
    id: `scene-sea-that-vanished-0${spec.sequenceNumber}`,
    name: spec.title,
    durationMs,
    background: {
      kind: 'solid',
      color: '#081524',
    },
    camera: createDefaultCamera(),
    transition: spec.sequenceNumber === 1 ? 'fade' : 'crossfade',
    transitionDurationMs: spec.sequenceNumber === 1 ? 650 : 420,
    layers,
  };
}

export function createSeaThatVanishedMotionProject(
  options: FlagshipShowcaseBuildOptions = {},
): MotionProject {
  const width = options.width ?? 1280;
  const height = options.height ?? 720;
  const fps: MotionFps = options.fps === 30 || options.fps === 60 ? options.fps : 24;
  const now = new Date().toISOString();

  return {
    schemaVersion: 1,
    id: options.projectId ?? SEA_THAT_VANISHED_PROJECT_ID,
    title: 'THE SEA THAT VANISHED',
    aspectRatio: '16:9',
    width,
    height,
    fps,
    assets: buildDocumentaryAudioAssets(now),
    audioTracks: buildDocumentaryAudioTracks(),
    scenes: SEA_THAT_VANISHED_SEQUENCE_SPECS.map(spec => buildDocumentarySequenceScene(spec, width, height)),
    createdAt: now,
    updatedAt: now,
    revision: 1,
  };
}

export const SEA_THAT_VANISHED_FLAGSHIP_DIRECTOR: FlagshipShowcaseDirector = {
  storyId: SEA_THAT_VANISHED_STORY_ID,
  meta: {
    storyId: SEA_THAT_VANISHED_STORY_ID,
    showcaseId: SEA_THAT_VANISHED_PROJECT_ID,
    featured: true,
    eyebrow: '3D SCIENCE DOCUMENTARY · 4:00',
    title: 'THE SEA THAT VANISHED',
    summary:
      'A 4-minute BBC Earth-style 3D scientific documentary investigating the Messinian Salinity Crisis (~5.96–5.33 Ma), combining Mediterranean basin reconstructions, subsurface stratigraphy, Zanclean reconnection modeling, underwater recovery, and present-day geological fieldwork.',
    visualStyle: 'Photorealistic 3D Natural-History Documentary · Multi-Mode Scientific Visuals',
    formatLabel: '16:9 Widescreen · 240s · 24fps',
    capabilities: [
      '8 × 30s Documentary Sequences',
      '3D Basin & Stratigraphic Cutaway',
      'Authoritative Narration & Score',
      'Peer-Reviewed Scientific Rigor',
    ],
    previewTimeMs: 98000,
    supportsPortraitVariant: false,
  },
  buildProject: createSeaThatVanishedMotionProject,
};

registerFlagshipShowcaseDirector(SEA_THAT_VANISHED_FLAGSHIP_DIRECTOR);
