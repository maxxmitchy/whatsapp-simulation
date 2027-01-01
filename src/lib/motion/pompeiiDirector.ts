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
  POMPEII_SEQUENCE_COUNT,
  POMPEII_SEQUENCE_DURATION_SEC,
  POMPEII_TOTAL_DURATION_MS,
} from './pompeiiScene';

export const POMPEII_PROJECT_ID = 'pompeii-the-city-that-time-forgot-documentary';
export const POMPEII_STORY_ID = 'pompeii-the-city-that-time-forgot';

export const POMPEII_AUDIO_URLS = {
  score: '/assets/motion/showcases/pompeii-forgotten/score-pompeii.mp3',
  sfx: '/assets/motion/showcases/pompeii-forgotten/sfx-pompeii-ambience.mp3',
  vo01: '/assets/motion/showcases/pompeii-forgotten/vo-seq-01.mp3',
  vo02: '/assets/motion/showcases/pompeii-forgotten/vo-seq-02.mp3',
  vo03: '/assets/motion/showcases/pompeii-forgotten/vo-seq-03.mp3',
  vo04: '/assets/motion/showcases/pompeii-forgotten/vo-seq-04.mp3',
  vo05: '/assets/motion/showcases/pompeii-forgotten/vo-seq-05.mp3',
  vo06: '/assets/motion/showcases/pompeii-forgotten/vo-seq-06.mp3',
  vo07: '/assets/motion/showcases/pompeii-forgotten/vo-seq-07.mp3',
  vo08: '/assets/motion/showcases/pompeii-forgotten/vo-seq-08.mp3',
} as const;

export interface PompeiiGraphicCue {
  id: string;
  label: string;
  sublabel?: string;
  startMs: number;
  endMs: number;
  position: 'top-left' | 'bottom-left';
}

export interface PompeiiSequenceSpec {
  sequenceNumber: number;
  id: string;
  title: string;
  durationSec: number;
  startSec: number;
  endSec: number;
  visualModes: readonly (
    | '3d-roman-city'
    | 'domus-interior'
    | 'pistrinum-bakery'
    | 'civic-public-life'
    | 'volcano-cutaway'
    | 'plinian-eruption'
    | 'pyroclastic-burial'
    | 'modern-excavation'
  )[];
  narration: {
    audioUrl: string;
    assetId: string;
    fileBytes: number;
    offsetInSequenceMs: number;
    durationMs: number;
    text: string;
  };
  graphics: readonly PompeiiGraphicCue[];
}

export const POMPEII_SEQUENCE_SPECS: readonly PompeiiSequenceSpec[] = [
  {
    sequenceNumber: 1,
    id: 'pm-seq-01',
    title: 'Sequence 01 · A City Alive Before the End',
    durationSec: 30,
    startSec: 0,
    endSec: 30,
    visualModes: ['3d-roman-city'],
    narration: {
      audioUrl: POMPEII_AUDIO_URLS.vo01,
      assetId: 'asset-pm-vo-01',
      fileBytes: 643910,
      offsetInSequenceMs: 700,
      durationMs: 26802,
      text: 'Nearly two thousand years ago, Pompeii was a thriving Roman town near the Bay of Naples. Its streets were filled with merchants, craftsmen, families and travellers. Shops opened, food was prepared and business continued beneath the distant presence of Mount Vesuvius. For its inhabitants, this was simply another day in a familiar world.',
    },
    graphics: [
      {
        id: 'pm01-setting',
        label: 'POMPEII · BAY OF NAPLES, SOUTHERN CAMPANIA (AD 79)',
        sublabel: 'TRADITIONAL AUGUST 24 ACCOUNT · AUTUMN ERUPTION DATE ALSO SUPPORTED BY ARCHAEOLOGY',
        startMs: 1800,
        endMs: 10200,
        position: 'top-left',
      },
      {
        id: 'pm01-household',
        label: 'ILLUSTRATIVE RECONSTRUCTION · COMPOSITE POMPEIAN HOUSEHOLD',
        sublabel: "VIA DELL'ABBONDANZA · TABERNA SHOPFRONT & DAILY ROMAN COMMERCE",
        startMs: 15800,
        endMs: 24200,
        position: 'bottom-left',
      },
    ],
  },
  {
    sequenceNumber: 2,
    id: 'pm-seq-02',
    title: 'Sequence 02 · Inside a Roman Home',
    durationSec: 30,
    startSec: 30,
    endSec: 60,
    visualModes: ['domus-interior'],
    narration: {
      audioUrl: POMPEII_AUDIO_URLS.vo02,
      assetId: 'asset-pm-vo-02',
      fileBytes: 644537,
      offsetInSequenceMs: 700,
      durationMs: 26828,
      text: "Behind Pompeii's painted walls were homes designed around family life, comfort and social status. Some contained elaborate courtyards, decorative paintings and carefully arranged reception spaces. Others were considerably simpler. Kitchens, storage rooms and dining areas supported the routines of everyday life. These homes reveal how Romans organised their domestic world.",
    },
    graphics: [
      {
        id: 'pm02-domus',
        label: 'ROMAN COURTYARD DOMUS · FAUCES, ATRIUM & IMPLUVIUM',
        sublabel: 'ONE TYPOLOGY AMONG MANY — FROM GRAND COURTYARD HOMES TO MODEST SHOP DWELLINGS',
        startMs: 1600,
        endMs: 13200,
        position: 'top-left',
      },
      {
        id: 'pm02-fresco',
        label: 'FOURTH-STYLE POMPEIAN WALL PAINTING & DOMESTIC HEARTH',
        sublabel: 'ILLUSTRATIVE RECONSTRUCTION · COMPOSITE POMPEIAN HOUSEHOLD',
        startMs: 15400,
        endMs: 27800,
        position: 'bottom-left',
      },
    ],
  },
  {
    sequenceNumber: 3,
    id: 'pm-seq-03',
    title: 'Sequence 03 · The Business of Roman Life',
    durationSec: 30,
    startSec: 60,
    endSec: 90,
    visualModes: ['pistrinum-bakery'],
    narration: {
      audioUrl: POMPEII_AUDIO_URLS.vo03,
      assetId: 'asset-pm-vo-03',
      fileBytes: 644537,
      offsetInSequenceMs: 700,
      durationMs: 26828,
      text: "Pompeii's economy depended on thousands of everyday transactions. Bakers prepared bread, merchants sold goods, workshops produced useful objects and taverns served customers. Archaeologists have uncovered ovens, storage containers, shop counters and other evidence of commercial activity. The city was not simply a residential settlement. It was a busy economic environment.",
    },
    graphics: [
      {
        id: 'pm03-pistrinum',
        label: 'ROMAN BAKERY (PISTRINUM) · VOLCANIC BASALT MILL & BRICK OVEN',
        sublabel: 'OVER 30 BAKERIES DOCUMENTED ACROSS EXCAVATED POMPEII',
        startMs: 1600,
        endMs: 13400,
        position: 'top-left',
      },
      {
        id: 'pm03-bread',
        label: 'PANIS QUADRATUS · SEGMENTED ROMAN BREAD & STREET COMMERCE',
        sublabel: 'PRESERVED CARBONISED LOAVES & MASONRY COUNTERS INFORM RECONSTRUCTION',
        startMs: 15800,
        endMs: 28200,
        position: 'bottom-left',
      },
    ],
  },
  {
    sequenceNumber: 4,
    id: 'pm-seq-04',
    title: 'Sequence 04 · Public Life, Baths and Entertainment',
    durationSec: 30,
    startSec: 90,
    endSec: 120,
    visualModes: ['civic-public-life'],
    narration: {
      audioUrl: POMPEII_AUDIO_URLS.vo04,
      assetId: 'asset-pm-vo-04',
      fileBytes: 644537,
      offsetInSequenceMs: 700,
      durationMs: 26828,
      text: 'Life in Pompeii extended beyond the home and workplace. Public spaces were essential to social interaction. Residents gathered in the Forum, visited public baths, attended performances and participated in community activities. These environments were central to Roman urban life, bringing together people from different backgrounds within the same city.',
    },
    graphics: [
      {
        id: 'pm04-forum',
        label: 'THE FORUM & TEMPLE OF JUPITER · CIVIC HEART OF POMPEII',
        sublabel: 'POLITICS, LAW, RELIGION & PUBLIC ASSEMBLY BENEATH MOUNT VESUVIUS',
        startMs: 1400,
        endMs: 9600,
        position: 'top-left',
      },
      {
        id: 'pm04-baths-arena',
        label: 'PUBLIC BATHS (THERMAE) & THE POMPEII AMPHITHEATRE',
        sublabel: 'SHARED SOCIAL INFRASTRUCTURE FOR CITIZENS ACROSS ROMAN SOCIETY',
        startMs: 11200,
        endMs: 28200,
        position: 'bottom-left',
      },
    ],
  },
  {
    sequenceNumber: 5,
    id: 'pm-seq-05',
    title: 'Sequence 05 · The Mountain Above the City',
    durationSec: 30,
    startSec: 120,
    endSec: 150,
    visualModes: ['3d-roman-city', 'volcano-cutaway'],
    narration: {
      audioUrl: POMPEII_AUDIO_URLS.vo05,
      assetId: 'asset-pm-vo-05',
      fileBytes: 644537,
      offsetInSequenceMs: 700,
      durationMs: 26828,
      text: 'Above Pompeii stood Mount Vesuvius, a volcano whose geological history was not fully understood by the people living nearby. Beneath the mountain, volcanic processes were capable of producing a catastrophic eruption. The city continued its routines, unaware of the scale of the geological event that would soon transform its future.',
    },
    graphics: [
      {
        id: 'pm05-vesuvius',
        label: 'SOMMA-VESUVIUS VOLCANIC COMPLEX · FERTILE SLOPES ABOVE POMPEII',
        sublabel: 'CENTURIES OF DORMANCY MASKED ITS EXPLOSIVE GEOLOGICAL HISTORY',
        startMs: 1400,
        endMs: 9400,
        position: 'top-left',
      },
      {
        id: 'pm05-cutaway',
        label: 'SCIENTIFIC CROSS-SECTION · PRESSURISING MAGMA CHAMBER & CONDUIT',
        sublabel: 'VOLATILE-RICH PHONOLITIC MAGMA · SCHEMATIC VOLCANOLOGICAL RECONSTRUCTION',
        startMs: 10800,
        endMs: 22400,
        position: 'bottom-left',
      },
    ],
  },
  {
    sequenceNumber: 6,
    id: 'pm-seq-06',
    title: 'Sequence 06 · The Eruption',
    durationSec: 30,
    startSec: 150,
    endSec: 180,
    visualModes: ['plinian-eruption'],
    narration: {
      audioUrl: POMPEII_AUDIO_URLS.vo06,
      assetId: 'asset-pm-vo-06',
      fileBytes: 644537,
      offsetInSequenceMs: 700,
      durationMs: 26828,
      text: 'Then Vesuvius erupted. An enormous column of volcanic material rose into the atmosphere, while pumice and ash began falling across the surrounding settlements. Visibility deteriorated, roofs accumulated heavy deposits and conditions became increasingly dangerous. The eruption was not a single moment of destruction. It unfolded through changing phases that transformed the entire region.',
    },
    graphics: [
      {
        id: 'pm06-plinian',
        label: 'PHASE 1 · PLINIAN ERUPTION COLUMN & PUMICE LAPILLI FALL (AD 79)',
        sublabel: 'OBSERVED BY PLINY THE YOUNGER · STRATOSPHERIC UMBRELLA-PINE PLUME',
        startMs: 1400,
        endMs: 11200,
        position: 'top-left',
      },
      {
        id: 'pm06-shelter',
        label: 'HOURS OF FALLING PUMICE & PROGRESSIVE ROOF LOADING',
        sublabel: 'ILLUSTRATIVE RECONSTRUCTION · RESIDENTS SEEKING SHELTER AS DAY TURNED TO NIGHT',
        startMs: 13200,
        endMs: 28200,
        position: 'bottom-left',
      },
    ],
  },
  {
    sequenceNumber: 7,
    id: 'pm-seq-07',
    title: 'Sequence 07 · The City Buried',
    durationSec: 30,
    startSec: 180,
    endSec: 210,
    visualModes: ['pyroclastic-burial'],
    narration: {
      audioUrl: POMPEII_AUDIO_URLS.vo07,
      assetId: 'asset-pm-vo-07',
      fileBytes: 644537,
      offsetInSequenceMs: 700,
      durationMs: 26828,
      text: 'As the eruption progressed, deadly pyroclastic density currents devastated Pompeii and nearby settlements. These rapidly moving mixtures of hot gas, ash and volcanic material were among the most destructive hazards of the disaster. Buildings were buried, structures collapsed and the familiar city was transformed. Pompeii disappeared beneath layers of volcanic deposits.',
    },
    graphics: [
      {
        id: 'pm07-roofs',
        label: 'STRUCTURAL COLLAPSE UNDER METRES OF VOLCANIC TEPHRA',
        sublabel: 'HEAVY ACCUMULATED PUMICE OVERWHELMING TERRACOTTA ROOFS',
        startMs: 1400,
        endMs: 11000,
        position: 'top-left',
      },
      {
        id: 'pm07-pdc',
        label: 'PHASE 2 · PYROCLASTIC DENSITY CURRENTS (PDCS)',
        sublabel: 'GROUND-HUGGING SURGES OF SUPERHEATED GAS, ASH & VOLCANIC FRAGMENTS',
        startMs: 12800,
        endMs: 28200,
        position: 'bottom-left',
      },
    ],
  },
  {
    sequenceNumber: 8,
    id: 'pm-seq-08',
    title: 'Sequence 08 · The City That Survived Through Its Ruins',
    durationSec: 30,
    startSec: 210,
    endSec: 240,
    visualModes: ['modern-excavation'],
    narration: {
      audioUrl: POMPEII_AUDIO_URLS.vo08,
      assetId: 'asset-pm-vo-08',
      fileBytes: 596262,
      offsetInSequenceMs: 550,
      durationMs: 24816,
      text: 'Centuries later, excavations began revealing a remarkable archaeological record. Streets, buildings, paintings, objects and traces of everyday life emerged from the volcanic deposits. Pompeii became one of the most important windows into the Roman world. Its story is not only about a city destroyed by a volcano. It is about ordinary human life preserved for generations to rediscover.',
    },
    graphics: [
      {
        id: 'pm08-excavation',
        label: 'PARCO ARCHEOLOGICO DI POMPEI · MODERN EXCAVATION & CONSERVATION',
        sublabel: 'PRESERVED BASALT STREETS, COUNTERS, FRESCOES & STRATIGRAPHIC RECORD',
        startMs: 2400,
        endMs: 14800,
        position: 'top-left',
      },
    ],
  },
];

export function isPompeiiProject(project: MotionProject | null | undefined): boolean {
  if (!project) return false;
  return (
    project.id === POMPEII_PROJECT_ID ||
    project.title.trim().toUpperCase() === 'POMPEII: THE CITY THAT TIME FORGOT'
  );
}

function buildPompeiiAudioAssets(createdAt: string): MotionAsset[] {
  const entries = [
    {
      id: 'asset-pm-score',
      name: 'Pompeii: The City That Time Forgot — Mediterranean Strings, Lyre & Orchestral Score (240s)',
      url: POMPEII_AUDIO_URLS.score,
      size: 3841088,
    },
    {
      id: 'asset-pm-sfx',
      name: 'Pompeii: The City That Time Forgot — Roman Street, Bakery, Vesuvius & Excavation Soundscape (240s)',
      url: POMPEII_AUDIO_URLS.sfx,
      size: 3841088,
    },
    ...POMPEII_SEQUENCE_SPECS.map(spec => ({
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

function buildPompeiiAudioTracks(): MotionAudioTrack[] {
  const tracks: MotionAudioTrack[] = [
    {
      id: 'track-pm-score',
      assetId: 'asset-pm-score',
      name: 'Mediterranean Strings, Lyre & Orchestral Documentary Score',
      role: 'music',
      src: POMPEII_AUDIO_URLS.score,
      startMs: 0,
      durationMs: POMPEII_TOTAL_DURATION_MS,
      trimStartMs: 0,
      volume: 0.44,
      muted: false,
      fadeInMs: 1600,
      fadeOutMs: 2800,
      ducking: {
        enabled: true,
        targetGain: 0.4,
        attackMs: 240,
        releaseMs: 650,
      },
    },
    {
      id: 'track-pm-sfx',
      assetId: 'asset-pm-sfx',
      name: 'Roman Street, Bakery, Vesuvius Eruption & Excavation Ambience',
      role: 'sfx',
      src: POMPEII_AUDIO_URLS.sfx,
      startMs: 0,
      durationMs: POMPEII_TOTAL_DURATION_MS,
      trimStartMs: 0,
      volume: 0.36,
      muted: false,
      fadeInMs: 1200,
      fadeOutMs: 2400,
      ducking: {
        enabled: true,
        targetGain: 0.52,
        attackMs: 220,
        releaseMs: 520,
      },
    },
  ];

  for (const spec of POMPEII_SEQUENCE_SPECS) {
    const seqStartMs = spec.startSec * 1000;
    tracks.push({
      id: `track-pm-vo-0${spec.sequenceNumber}`,
      assetId: spec.narration.assetId,
      name: `Narrator · Seq 0${spec.sequenceNumber}`,
      role: 'voiceover',
      src: spec.narration.audioUrl,
      startMs: seqStartMs + spec.narration.offsetInSequenceMs,
      durationMs: spec.narration.durationMs,
      trimStartMs: 0,
      volume: 1.0,
      muted: false,
      fadeInMs: 60,
      fadeOutMs: 120,
    });
  }

  return tracks;
}

function buildPompeiiSequenceScene(
  spec: PompeiiSequenceSpec,
  width: number,
  height: number,
): MotionScene {
  const durationMs = POMPEII_SEQUENCE_DURATION_SEC * 1000; // 30,000 ms
  const layers: MotionLayer[] = [
    makeEditorialLayer({
      id: `pm-stage-seq-0${spec.sequenceNumber}`,
      name: `3D Pompeii Stage · ${spec.title}`,
      kind: 'object-3d',
      x: width / 2,
      y: height / 2,
      width,
      height,
      zIndex: 1,
      startMs: 0,
      endMs: durationMs,
      color: '#d8bc94',
      threeConfig: {
        primitive: 'pompeii-forgotten',
        lightingPreset: 'studio',
        accentColor: '#c45b36',
        animationSeed: spec.sequenceNumber - 1,
        spinSpeed: 0,
        postProcessing: {
          bloom: {
            enabled: true,
            strength: 0.055,
            radius: 0.25,
            threshold: 0.96,
          },
          colorGrade: {
            contrast: 1.04,
            saturation: 1.03,
            warmth: 0.04,
            vignette: 0.16,
          },
        },
      },
    }),
  ];

  // Clean BBC / National Geographic historical & volcanological lower-thirds
  for (const cue of spec.graphics) {
    const isTop = cue.position === 'top-left';
    const boxW = Math.round(width * 0.64);
    const boxH = Math.round(height * 0.105);
    layers.push(
      makeEditorialLayer({
        id: `pm-graphic-${cue.id}`,
        name: `Graphic · ${cue.label}`,
        kind: 'text',
        x: Math.round(width * 0.042) + Math.round(boxW / 2),
        y: isTop ? Math.round(height * 0.088) : Math.round(height * 0.858),
        width: boxW,
        height: boxH,
        zIndex: 15,
        startMs: cue.startMs,
        endMs: cue.endMs,
        color: '#f7f1e3',
        backgroundColor: 'rgba(18, 13, 10, 0.82)',
        borderRadius: 6,
        shadow: {
          ...createDefaultShadow(true),
          color: 'rgba(8, 5, 3, 0.9)',
          blur: 14,
          offsetY: 2,
        },
        textConfig: {
          content: cue.sublabel ? `${cue.label}\n${cue.sublabel}` : cue.label,
          fontFamily: 'Inter, "Helvetica Neue", Arial, sans-serif',
          fontSize: Math.max(12, Math.round(width * 0.0108)),
          fontWeight: 600,
          lineHeight: 1.42,
          letterSpacing: 1.05,
          align: 'left',
          revealMode: 'none',
          backgroundPadding: 14,
        },
        tracks: [
          fadeInOutTrack(
            `pm-graphic-fade-${cue.id}`,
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

  // Exact 3-line final documentary title card in Sequence 08 (03:51.5 – 04:00.0):
  // Line 1: POMPEII: THE CITY THAT TIME FORGOT
  // Line 2: A ROMAN WORLD PRESERVED BENEATH THE ASHES.
  // Line 3: A MOTION STUDIO ORIGINAL PRODUCTION.
  if (spec.sequenceNumber === POMPEII_SEQUENCE_COUNT) {
    layers.push(
      makeEditorialLayer({
        id: 'pompeii-end-title',
        name: 'Final Title · POMPEII: THE CITY THAT TIME FORGOT',
        kind: 'text',
        x: width / 2,
        y: Math.round(height * 0.135),
        width: Math.round(width * 0.92),
        height: Math.round(height * 0.115),
        zIndex: 20,
        startMs: 21500,
        endMs: durationMs,
        color: '#fcf7ea',
        shadow: {
          ...createDefaultShadow(true),
          color: 'rgba(10, 6, 4, 0.96)',
          blur: 24,
          offsetY: 4,
        },
        textConfig: {
          content: 'POMPEII: THE CITY THAT TIME FORGOT',
          fontFamily: 'Georgia, "Times New Roman", serif',
          fontSize: Math.round(width * 0.033),
          fontWeight: 700,
          lineHeight: 1.12,
          letterSpacing: Math.round(width * 0.0036),
          align: 'center',
          revealMode: 'none',
          uppercase: true,
        },
        tracks: [fadeInTrack('pm-end-title-in', 21500, 23200, 1)],
      }),
      makeEditorialLayer({
        id: 'pompeii-end-subtitle',
        name: 'Final Subtitle · A ROMAN WORLD PRESERVED BENEATH THE ASHES.',
        kind: 'text',
        x: width / 2,
        y: Math.round(height * 0.218),
        width: Math.round(width * 0.94),
        height: Math.round(height * 0.064),
        zIndex: 21,
        startMs: 22400,
        endMs: durationMs,
        color: '#edd09a',
        shadow: {
          ...createDefaultShadow(true),
          color: 'rgba(10, 6, 4, 0.94)',
          blur: 16,
          offsetY: 2,
        },
        textConfig: {
          content: 'A ROMAN WORLD PRESERVED BENEATH THE ASHES.',
          fontFamily: 'Inter, "Helvetica Neue", Arial, sans-serif',
          fontSize: Math.max(12, Math.round(width * 0.0124)),
          fontWeight: 600,
          lineHeight: 1.24,
          letterSpacing: Math.round(width * 0.0022),
          align: 'center',
          revealMode: 'none',
          uppercase: true,
        },
        tracks: [fadeInTrack('pm-end-subtitle-in', 22400, 24000, 0.96)],
      }),
      makeEditorialLayer({
        id: 'pompeii-end-credit',
        name: 'Final Credit · A MOTION STUDIO ORIGINAL PRODUCTION.',
        kind: 'text',
        x: width / 2,
        y: Math.round(height * 0.282),
        width: Math.round(width * 0.72),
        height: Math.round(height * 0.052),
        zIndex: 22,
        startMs: 23300,
        endMs: durationMs,
        color: '#e0d6c2',
        shadow: {
          ...createDefaultShadow(true),
          color: 'rgba(10, 6, 4, 0.92)',
          blur: 14,
          offsetY: 2,
        },
        textConfig: {
          content: 'A MOTION STUDIO ORIGINAL PRODUCTION.',
          fontFamily: 'Inter, "Helvetica Neue", Arial, sans-serif',
          fontSize: Math.max(12, Math.round(width * 0.0118)),
          fontWeight: 500,
          lineHeight: 1.2,
          letterSpacing: Math.round(width * 0.0038),
          align: 'center',
          revealMode: 'none',
          uppercase: true,
        },
        tracks: [fadeInTrack('pm-end-credit-in', 23300, 24900, 0.9)],
      }),
    );
  }

  return {
    id: `scene-pompeii-0${spec.sequenceNumber}`,
    name: spec.title,
    durationMs,
    background: {
      kind: 'solid',
      color: '#18120e',
    },
    camera: createDefaultCamera(),
    transition: spec.sequenceNumber === 1 ? 'fade' : 'crossfade',
    transitionDurationMs: spec.sequenceNumber === 1 ? 650 : 420,
    layers,
  };
}

export function createPompeiiMotionProject(
  options: FlagshipShowcaseBuildOptions = {},
): MotionProject {
  const width = options.width ?? 1280;
  const height = options.height ?? 720;
  const fps: MotionFps = options.fps === 30 || options.fps === 60 ? options.fps : 24;
  const now = new Date().toISOString();

  return {
    schemaVersion: 1,
    id: options.projectId ?? POMPEII_PROJECT_ID,
    title: 'POMPEII: THE CITY THAT TIME FORGOT',
    aspectRatio: '16:9',
    width,
    height,
    fps,
    assets: buildPompeiiAudioAssets(now),
    audioTracks: buildPompeiiAudioTracks(),
    scenes: POMPEII_SEQUENCE_SPECS.map(spec => buildPompeiiSequenceScene(spec, width, height)),
    createdAt: now,
    updatedAt: now,
    revision: 1,
  };
}

export function ensurePompeiiIntegrity(project: MotionProject): MotionProject {
  if (!isPompeiiProject(project)) return project;
  const canonical = createPompeiiMotionProject({
    projectId: project.id,
    width: project.width,
    height: project.height,
    fps: project.fps,
  });
  const canonicalAssetById = new Map(canonical.assets.map(asset => [asset.id, asset]));
  const canonicalTrackById = new Map(canonical.audioTracks.map(track => [track.id, track]));

  const existingAssetIds = new Set(project.assets.map(a => a.id));
  const mergedAssets: MotionAsset[] = [
    ...project.assets.map(asset => {
      const ref = canonicalAssetById.get(asset.id);
      return ref ? { ...asset, localUrl: ref.localUrl, size: ref.size, mimeType: ref.mimeType } : asset;
    }),
    ...canonical.assets.filter(asset => !existingAssetIds.has(asset.id)),
  ];

  const existingTrackIds = new Set(project.audioTracks.map(t => t.id));
  const mergedTracks: MotionAudioTrack[] = [
    ...project.audioTracks.map(track => {
      const ref = canonicalTrackById.get(track.id);
      if (!ref) return track;
      return {
        ...track,
        src: track.src || ref.src,
        ducking: track.ducking ?? ref.ducking,
      };
    }),
    ...canonical.audioTracks.filter(track => !existingTrackIds.has(track.id)),
  ];

  return {
    ...project,
    assets: mergedAssets,
    audioTracks: mergedTracks,
  };
}

export const POMPEII_FLAGSHIP_DIRECTOR: FlagshipShowcaseDirector = {
  storyId: POMPEII_STORY_ID,
  meta: {
    storyId: POMPEII_STORY_ID,
    showcaseId: POMPEII_PROJECT_ID,
    featured: true,
    eyebrow: '3D ROMAN HISTORY & VOLCANOLOGY DOCUMENTARY · 4:00 · PREMIUM PRODUCTION',
    title: 'POMPEII: THE CITY THAT TIME FORGOT',
    summary:
      'A 4-minute historical and volcanological documentary bringing AD 79 Pompeii vividly to life across one unified Roman cityscape—Via dell’Abbondanza shops, a sunlit frescoed domus, a volcanic-mill bakery, the Forum, public baths, the Amphitheatre, Mount Vesuvius’s Plinian eruption and pyroclastic currents, and modern archaeological rediscovery.',
    visualStyle: 'Photorealistic 3D Roman Historical & Volcanological Documentary',
    formatLabel: '16:9 Widescreen · 240s · 24fps',
    capabilities: [
      '8 × 30s Connected Historical & Volcanological Sequences',
      'Unified Pompeii Master Layout & Collision-Verified Characters',
      'Scientific Mount Vesuvius Cross-Section & Two-Phase Eruption',
      'Burial-to-Modern Archaeological Excavation Transformation',
    ],
    previewTimeMs: 20000,
    supportsPortraitVariant: false,
  },
  buildProject: createPompeiiMotionProject,
};

registerFlagshipShowcaseDirector(POMPEII_FLAGSHIP_DIRECTOR);
