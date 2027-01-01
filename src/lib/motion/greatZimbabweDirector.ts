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
  GREAT_ZIMBABWE_SEQUENCE_COUNT,
  GREAT_ZIMBABWE_SEQUENCE_DURATION_SEC,
  GREAT_ZIMBABWE_TOTAL_DURATION_MS,
} from './greatZimbabweScene';

export const GREAT_ZIMBABWE_PROJECT_ID = 'the-rise-and-fall-of-great-zimbabwe-documentary';
export const GREAT_ZIMBABWE_STORY_ID = 'the-rise-and-fall-of-great-zimbabwe';

export const GREAT_ZIMBABWE_AUDIO_URLS = {
  score: '/assets/motion/showcases/great-zimbabwe/score-great-zimbabwe.mp3',
  sfx: '/assets/motion/showcases/great-zimbabwe/sfx-great-zimbabwe-ambience.mp3',
  vo01: '/assets/motion/showcases/great-zimbabwe/vo-seq-01.mp3',
  vo02: '/assets/motion/showcases/great-zimbabwe/vo-seq-02.mp3',
  vo03: '/assets/motion/showcases/great-zimbabwe/vo-seq-03.mp3',
  vo04: '/assets/motion/showcases/great-zimbabwe/vo-seq-04.mp3',
  vo05: '/assets/motion/showcases/great-zimbabwe/vo-seq-05.mp3',
  vo06: '/assets/motion/showcases/great-zimbabwe/vo-seq-06.mp3',
  vo07: '/assets/motion/showcases/great-zimbabwe/vo-seq-07.mp3',
  vo08: '/assets/motion/showcases/great-zimbabwe/vo-seq-08.mp3',
} as const;

export interface GreatZimbabweGraphicCue {
  id: string;
  label: string;
  sublabel?: string;
  startMs: number;
  endMs: number;
  position: 'top-left' | 'bottom-left';
}

export interface GreatZimbabweSequenceSpec {
  sequenceNumber: number;
  id: string;
  title: string;
  durationSec: number;
  startSec: number;
  endSec: number;
  visualModes: readonly ('3d-reconstruction' | 'architectural-study' | 'historical-map' | 'archaeological-evidence')[];
  narration: {
    audioUrl: string;
    assetId: string;
    fileBytes: number;
    offsetInSequenceMs: number;
    durationMs: number;
    text: string;
  };
  graphics: readonly GreatZimbabweGraphicCue[];
}

export const GREAT_ZIMBABWE_SEQUENCE_SPECS: readonly GreatZimbabweSequenceSpec[] = [
  {
    sequenceNumber: 1,
    id: 'gz-seq-01',
    title: 'Sequence 01 · The City of Stone',
    durationSec: 30,
    startSec: 0,
    endSec: 30,
    visualModes: ['3d-reconstruction', 'architectural-study'],
    narration: {
      audioUrl: GREAT_ZIMBABWE_AUDIO_URLS.vo01,
      assetId: 'asset-gz-vo-01',
      fileBytes: 654568,
      offsetInSequenceMs: 650,
      durationMs: 27246,
      text: 'Across the landscapes of southeastern Africa stands a remarkable monument to a civilisation that flourished centuries ago. Its enormous stone walls were built without mortar, its economy reached distant trading networks, and its society developed one of the most extraordinary architectural achievements in African history. This was Great Zimbabwe.',
    },
    graphics: [
      {
        id: 'gz01-present',
        label: 'GREAT ZIMBABWE · SOUTHEASTERN ZIMBABWE',
        sublabel: 'UNESCO WORLD HERITAGE ARCHAEOLOGICAL MONUMENT',
        startMs: 1800,
        endMs: 11200,
        position: 'top-left',
      },
      {
        id: 'gz01-medieval',
        label: 'DZIMBA-DZA-MABWE · C. 11TH – 15TH CENTURY CE',
        sublabel: 'GREAT ENCLOSURE, CONICAL TOWER & HILL COMPLEX',
        startMs: 15500,
        endMs: 28500,
        position: 'bottom-left',
      },
    ],
  },
  {
    sequenceNumber: 2,
    id: 'gz-seq-02',
    title: 'Sequence 02 · The Birth of a Great Civilisation',
    durationSec: 30,
    startSec: 30,
    endSec: 60,
    visualModes: ['3d-reconstruction'],
    narration: {
      audioUrl: GREAT_ZIMBABWE_AUDIO_URLS.vo02,
      assetId: 'asset-gz-vo-02',
      fileBytes: 640775,
      offsetInSequenceMs: 650,
      durationMs: 26671,
      text: 'Great Zimbabwe did not emerge overnight. Over generations, communities developed a settlement that gradually became a major centre of power. Its inhabitants cultivated crops, raised livestock, worked with local resources and developed increasingly sophisticated forms of construction. By the medieval period, Great Zimbabwe had become an important centre within the wider region.',
    },
    graphics: [
      {
        id: 'gz02-early',
        label: 'EARLY OCCUPATION · C. 11TH – 12TH CENTURY CE',
        sublabel: 'ANCESTRAL SHONA FARMING, CATTLE & DHAKA COMMUNITIES',
        startMs: 1800,
        endMs: 13500,
        position: 'top-left',
      },
      {
        id: 'gz02-growth',
        label: 'MONUMENTAL EXPANSION · C. 13TH – 14TH CENTURY CE',
        sublabel: 'HILL COMPLEX TERRACES & COURSED GRANITE ENCLOSURES',
        startMs: 15500,
        endMs: 28500,
        position: 'bottom-left',
      },
    ],
  },
  {
    sequenceNumber: 3,
    id: 'gz-seq-03',
    title: 'Sequence 03 · The Architecture That Defied Time',
    durationSec: 30,
    startSec: 60,
    endSec: 90,
    visualModes: ['architectural-study', '3d-reconstruction'],
    narration: {
      audioUrl: GREAT_ZIMBABWE_AUDIO_URLS.vo03,
      assetId: 'asset-gz-vo-03',
      fileBytes: 654568,
      offsetInSequenceMs: 650,
      durationMs: 27246,
      text: "Great Zimbabwe's greatest achievement may be written in stone. Its builders constructed monumental walls from carefully selected and arranged granite blocks, without using mortar. The Great Enclosure and Hill Complex demonstrate remarkable knowledge of construction, spatial organisation and craftsmanship. These structures were not accidental arrangements of rock. They were deliberate expressions of a highly organised society.",
    },
    graphics: [
      {
        id: 'gz03-masonry',
        label: 'DRY-STONE GRANITE MASONRY · ZERO MORTAR',
        sublabel: 'EXFOLIATED LOCAL GRANITE · INWARD-BATTERED COURSES',
        startMs: 1600,
        endMs: 11200,
        position: 'top-left',
      },
      {
        id: 'gz03-enclosure',
        label: 'PARALLEL PASSAGE & CONICAL TOWER',
        sublabel: 'GREAT ENCLOSURE · CURVED CHEVRON-FRIEZE OUTER WALL',
        startMs: 12500,
        endMs: 28200,
        position: 'bottom-left',
      },
    ],
  },
  {
    sequenceNumber: 4,
    id: 'gz-seq-04',
    title: 'Sequence 04 · Life Inside the City',
    durationSec: 30,
    startSec: 90,
    endSec: 120,
    visualModes: ['3d-reconstruction'],
    narration: {
      audioUrl: GREAT_ZIMBABWE_AUDIO_URLS.vo04,
      assetId: 'asset-gz-vo-04',
      fileBytes: 654568,
      offsetInSequenceMs: 650,
      durationMs: 27246,
      text: 'Behind these walls was a complex society. People cultivated the land, raised cattle, produced pottery, worked metals and developed specialised crafts. Families and communities occupied the wider settlement, while political authority and social organisation helped sustain this important centre. Great Zimbabwe was not simply a monument. It was a place where people lived, worked, traded and built their future.',
    },
    graphics: [
      {
        id: 'gz04-valley',
        label: 'VALLEY ENCLOSURES & RESIDENTIAL SETTLEMENT',
        sublabel: 'THATCHED DHAKA ROUNDHOUSES, HEARTHS & SPECIALISED CRAFTS',
        startMs: 1800,
        endMs: 14500,
        position: 'top-left',
      },
      {
        id: 'gz04-economy',
        label: 'AGRICULTURE, CATTLE, POTTERY & METALWORKING',
        sublabel: 'A SOPHISTICATED MEDIEVAL SOUTHERN AFRICAN URBAN SOCIETY',
        startMs: 16000,
        endMs: 28500,
        position: 'bottom-left',
      },
    ],
  },
  {
    sequenceNumber: 5,
    id: 'gz-seq-05',
    title: 'Sequence 05 · Gold, Trade and International Connections',
    durationSec: 30,
    startSec: 120,
    endSec: 150,
    visualModes: ['3d-reconstruction', 'historical-map', 'archaeological-evidence'],
    narration: {
      audioUrl: GREAT_ZIMBABWE_AUDIO_URLS.vo05,
      assetId: 'asset-gz-vo-05',
      fileBytes: 654568,
      offsetInSequenceMs: 650,
      durationMs: 27246,
      text: 'Great Zimbabwe was connected to a much wider commercial world. Gold and ivory moved through regional trading networks towards the Indian Ocean coast, where merchants participated in international exchange. Archaeological discoveries, including imported ceramics and other foreign objects, reveal connections with the Swahili trading world and distant markets. Great Zimbabwe was not isolated. It was part of a connected African and Indian Ocean economy.',
    },
    graphics: [
      {
        id: 'gz05-gold',
        label: 'GOLD WORKING, IVORY & IMPORTED CERAMICS',
        sublabel: 'EXCAVATED GLASS BEADS, PERSIAN WARES & CHINESE CELADON',
        startMs: 1400,
        endMs: 12600,
        position: 'top-left',
      },
      {
        id: 'gz05-ocean',
        label: 'SOUTHEASTERN AFRICA & INDIAN OCEAN TRADE NETWORKS',
        sublabel: 'GREAT ZIMBABWE → SOFALA & KILWA KISIWANI → INDIAN OCEAN',
        startMs: 14200,
        endMs: 28500,
        position: 'bottom-left',
      },
    ],
  },
  {
    sequenceNumber: 6,
    id: 'gz-seq-06',
    title: 'Sequence 06 · Power, Culture and the People',
    durationSec: 30,
    startSec: 150,
    endSec: 180,
    visualModes: ['archaeological-evidence', '3d-reconstruction'],
    narration: {
      audioUrl: GREAT_ZIMBABWE_AUDIO_URLS.vo06,
      assetId: 'asset-gz-vo-06',
      fileBytes: 660210,
      offsetInSequenceMs: 600,
      durationMs: 27481,
      text: "Great Zimbabwe was also a centre of political and cultural significance. Its monumental architecture reflected authority, organisation and the power of its ruling institutions. Among its most remarkable artistic achievements were the Zimbabwe Birds, carved from soapstone and associated with the site. Their precise meanings remain debated, but they have become enduring symbols of Zimbabwe's cultural heritage.",
    },
    graphics: [
      {
        id: 'gz06-hill',
        label: 'THE HILL COMPLEX · GRANITE KOPJE ENCLOSURES',
        sublabel: 'MONUMENTAL ARCHITECTURE & CENTRES OF AUTHORITY',
        startMs: 1400,
        endMs: 10000,
        position: 'top-left',
      },
      {
        id: 'gz06-birds',
        label: 'THE ZIMBABWE BIRDS · CARVED SOAPSTONE MONOLITHS',
        sublabel: 'EASTERN ENCLOSURE · INTERPRETATIONS REMAIN SCHOLARLY DEBATE',
        startMs: 11800,
        endMs: 28500,
        position: 'bottom-left',
      },
    ],
  },
  {
    sequenceNumber: 7,
    id: 'gz-seq-07',
    title: 'Sequence 07 · The Transformation of Great Zimbabwe',
    durationSec: 30,
    startSec: 180,
    endSec: 210,
    visualModes: ['3d-reconstruction', 'historical-map'],
    narration: {
      audioUrl: GREAT_ZIMBABWE_AUDIO_URLS.vo07,
      assetId: 'asset-gz-vo-07',
      fileBytes: 660837,
      offsetInSequenceMs: 550,
      durationMs: 27507,
      text: "By the later medieval period, Great Zimbabwe's prominence began to change. Scholars have examined several possible explanations, including shifts in political power, changing trade networks, environmental pressures and the movement of economic activity towards other centres. The precise combination of causes remains debated. What is clear is that Great Zimbabwe did not simply disappear. Its political importance changed as societies and power networks across the region evolved.",
    },
    graphics: [
      {
        id: 'gz07-change',
        label: 'LATE 15TH CENTURY · GRADUAL TRANSFORMATION',
        sublabel: 'MULTIPLE FACTORS DEBATED BY ARCHAEOLOGISTS & HISTORIANS',
        startMs: 1600,
        endMs: 14800,
        position: 'top-left',
      },
      {
        id: 'gz07-centres',
        label: 'SHIFTING REGIONAL POWER CENTRES',
        sublabel: 'RISE OF MUTAPA (NORTH) & KHAMI / TORWA (SOUTHWEST)',
        startMs: 16200,
        endMs: 28500,
        position: 'bottom-left',
      },
    ],
  },
  {
    sequenceNumber: 8,
    id: 'gz-seq-08',
    title: 'Sequence 08 · A Legacy Written in Stone',
    durationSec: 30,
    startSec: 210,
    endSec: 240,
    visualModes: ['archaeological-evidence', '3d-reconstruction'],
    narration: {
      audioUrl: GREAT_ZIMBABWE_AUDIO_URLS.vo08,
      assetId: 'asset-gz-vo-08',
      fileBytes: 596889,
      offsetInSequenceMs: 400,
      durationMs: 24842,
      text: 'Today, the stone walls of Great Zimbabwe continue to tell a remarkable story. They reveal the architectural skill, political organisation, commercial connections and cultural achievements of a medieval African civilisation. Its legacy belongs to Zimbabwe and to the wider history of humanity. Great Zimbabwe is more than an archaeological site. It is a lasting testament to what African societies built, achieved and left behind.',
    },
    graphics: [
      {
        id: 'gz08-present',
        label: 'PRESENT-DAY GREAT ZIMBABWE NATIONAL MONUMENT',
        sublabel: 'ARCHAEOLOGICAL RESEARCH, PRESERVATION & LIVING HERITAGE',
        startMs: 1400,
        endMs: 10200,
        position: 'top-left',
      },
    ],
  },
] as const;

export function isGreatZimbabweProject(project: MotionProject | null | undefined): boolean {
  if (!project) return false;
  return (
    project.id === GREAT_ZIMBABWE_PROJECT_ID ||
    project.title.trim().toUpperCase() === 'THE RISE AND FALL OF GREAT ZIMBABWE'
  );
}

function buildDocumentaryAudioAssets(createdAt: string): MotionAsset[] {
  const entries = [
    {
      id: 'asset-gz-score',
      name: 'The Rise and Fall of Great Zimbabwe — Mbira & Orchestral Score (240s)',
      url: GREAT_ZIMBABWE_AUDIO_URLS.score,
      size: 3841088,
    },
    {
      id: 'asset-gz-sfx',
      name: 'The Rise and Fall of Great Zimbabwe — Highveld, Masonry, Market & Ocean Soundscape (240s)',
      url: GREAT_ZIMBABWE_AUDIO_URLS.sfx,
      size: 3841088,
    },
    ...GREAT_ZIMBABWE_SEQUENCE_SPECS.map(spec => ({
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
  const tracks: MotionAudioTrack[] = [
    {
      id: 'track-gz-score',
      assetId: 'asset-gz-score',
      name: 'Mbira & Orchestral Documentary Score',
      role: 'music',
      src: GREAT_ZIMBABWE_AUDIO_URLS.score,
      startMs: 0,
      durationMs: GREAT_ZIMBABWE_TOTAL_DURATION_MS,
      trimStartMs: 0,
      volume: 0.54,
      muted: false,
      fadeInMs: 1800,
      fadeOutMs: 2800,
      ducking: {
        enabled: true,
        targetGain: 0.42,
        attackMs: 240,
        releaseMs: 650,
      },
    },
    {
      id: 'track-gz-sfx',
      assetId: 'asset-gz-sfx',
      name: 'Highveld, Stonework, Market & Coastal Ambience',
      role: 'sfx',
      src: GREAT_ZIMBABWE_AUDIO_URLS.sfx,
      startMs: 0,
      durationMs: GREAT_ZIMBABWE_TOTAL_DURATION_MS,
      trimStartMs: 0,
      volume: 0.46,
      muted: false,
      fadeInMs: 1400,
      fadeOutMs: 2400,
      ducking: {
        enabled: true,
        targetGain: 0.55,
        attackMs: 220,
        releaseMs: 520,
      },
    },
  ];

  for (const spec of GREAT_ZIMBABWE_SEQUENCE_SPECS) {
    const seqStartMs = spec.startSec * 1000;
    tracks.push({
      id: `track-gz-vo-0${spec.sequenceNumber}`,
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

function buildDocumentarySequenceScene(
  spec: GreatZimbabweSequenceSpec,
  width: number,
  height: number,
): MotionScene {
  const durationMs = GREAT_ZIMBABWE_SEQUENCE_DURATION_SEC * 1000; // 30,000ms
  const layers: MotionLayer[] = [
    makeEditorialLayer({
      id: `gz-stage-seq-0${spec.sequenceNumber}`,
      name: `3D Historical Documentary Stage · ${spec.title}`,
      kind: 'object-3d',
      x: width / 2,
      y: height / 2,
      width,
      height,
      zIndex: 1,
      startMs: 0,
      endMs: durationMs,
      color: '#c8b99f',
      threeConfig: {
        primitive: 'great-zimbabwe',
        lightingPreset: 'architectural-daylight',
        accentColor: '#e2b15c',
        animationSeed: spec.sequenceNumber - 1,
        spinSpeed: 0,
        postProcessing: {
          bloom: {
            enabled: true,
            strength: 0.04,
            radius: 0.2,
            threshold: 0.96,
          },
          colorGrade: {
            contrast: 1.05,
            saturation: 1.02,
            warmth: 0.05,
            vignette: 0.16,
          },
        },
      },
    }),
  ];

  // Clean BBC / National Geographic documentary lower-thirds & historical annotations
  for (const cue of spec.graphics) {
    const isTop = cue.position === 'top-left';
    const boxW = Math.round(width * 0.54);
    const boxH = Math.round(height * 0.1);
    layers.push(
      makeEditorialLayer({
        id: `gz-graphic-${cue.id}`,
        name: `Graphic · ${cue.label}`,
        kind: 'text',
        x: Math.round(width * 0.042) + Math.round(boxW / 2),
        y: isTop ? Math.round(height * 0.088) : Math.round(height * 0.855),
        width: boxW,
        height: boxH,
        zIndex: 15,
        startMs: cue.startMs,
        endMs: cue.endMs,
        color: '#faf5eb',
        backgroundColor: 'rgba(18, 15, 11, 0.74)',
        borderRadius: 6,
        shadow: {
          ...createDefaultShadow(true),
          color: 'rgba(8, 6, 4, 0.88)',
          blur: 14,
          offsetY: 2,
        },
        textConfig: {
          content: cue.sublabel ? `${cue.label}\n${cue.sublabel}` : cue.label,
          fontFamily: 'Inter, "Helvetica Neue", Arial, sans-serif',
          fontSize: Math.max(13, Math.round(width * 0.0115)),
          fontWeight: 600,
          lineHeight: 1.42,
          letterSpacing: 1.2,
          align: 'left',
          revealMode: 'none',
          backgroundPadding: 14,
        },
        tracks: [
          fadeInOutTrack(
            `gz-graphic-fade-${cue.id}`,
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

  // Final screen title card in Sequence 08 (03:52.2 – 04:00.0):
  // Line 1: THE RISE AND FALL OF GREAT ZIMBABWE
  // Line 2: THE STORY OF AN EXTRAORDINARY AFRICAN CIVILISATION.
  // Line 3: A MOTION STUDIO DOCUMENTARY.
  if (spec.sequenceNumber === GREAT_ZIMBABWE_SEQUENCE_COUNT) {
    layers.push(
      makeEditorialLayer({
        id: 'great-zimbabwe-end-title',
        name: 'Final Title · THE RISE AND FALL OF GREAT ZIMBABWE',
        kind: 'text',
        x: width / 2,
        y: Math.round(height * 0.215),
        width: Math.round(width * 0.92),
        height: Math.round(height * 0.12),
        zIndex: 20,
        startMs: 22200,
        endMs: durationMs,
        color: '#fdf7ec',
        shadow: {
          ...createDefaultShadow(true),
          color: 'rgba(6, 9, 18, 0.96)',
          blur: 24,
          offsetY: 4,
        },
        textConfig: {
          content: 'THE RISE AND FALL OF GREAT ZIMBABWE',
          fontFamily: 'Georgia, "Times New Roman", serif',
          fontSize: Math.round(width * 0.035),
          fontWeight: 700,
          lineHeight: 1.12,
          letterSpacing: Math.round(width * 0.0044),
          align: 'center',
          revealMode: 'none',
          uppercase: true,
        },
        tracks: [fadeInTrack('gz-end-title-in', 22200, 23800, 1)],
      }),
      makeEditorialLayer({
        id: 'great-zimbabwe-end-subtitle',
        name: 'Final Subtitle · THE STORY OF AN EXTRAORDINARY AFRICAN CIVILISATION.',
        kind: 'text',
        x: width / 2,
        y: Math.round(height * 0.315),
        width: Math.round(width * 0.84),
        height: Math.round(height * 0.06),
        zIndex: 21,
        startMs: 23100,
        endMs: durationMs,
        color: '#f2d39c',
        shadow: {
          ...createDefaultShadow(true),
          color: 'rgba(6, 9, 18, 0.94)',
          blur: 16,
          offsetY: 2,
        },
        textConfig: {
          content: 'THE STORY OF AN EXTRAORDINARY AFRICAN CIVILISATION.',
          fontFamily: 'Inter, "Helvetica Neue", Arial, sans-serif',
          fontSize: Math.max(13, Math.round(width * 0.0145)),
          fontWeight: 600,
          lineHeight: 1.24,
          letterSpacing: Math.round(width * 0.0034),
          align: 'center',
          revealMode: 'none',
          uppercase: true,
        },
        tracks: [fadeInTrack('gz-end-subtitle-in', 23100, 24700, 0.96)],
      }),
      makeEditorialLayer({
        id: 'great-zimbabwe-end-credit',
        name: 'Final Credit · A MOTION STUDIO DOCUMENTARY.',
        kind: 'text',
        x: width / 2,
        y: Math.round(height * 0.395),
        width: Math.round(width * 0.62),
        height: Math.round(height * 0.055),
        zIndex: 22,
        startMs: 24000,
        endMs: durationMs,
        color: '#d8dee9',
        shadow: {
          ...createDefaultShadow(true),
          color: 'rgba(6, 9, 18, 0.92)',
          blur: 14,
          offsetY: 2,
        },
        textConfig: {
          content: 'A MOTION STUDIO DOCUMENTARY.',
          fontFamily: 'Inter, "Helvetica Neue", Arial, sans-serif',
          fontSize: Math.max(12, Math.round(width * 0.0122)),
          fontWeight: 500,
          lineHeight: 1.2,
          letterSpacing: Math.round(width * 0.0044),
          align: 'center',
          revealMode: 'none',
          uppercase: true,
        },
        tracks: [fadeInTrack('gz-end-credit-in', 24000, 25600, 0.9)],
      }),
    );
  }

  return {
    id: `scene-great-zimbabwe-0${spec.sequenceNumber}`,
    name: spec.title,
    durationMs,
    background: {
      kind: 'solid',
      color: '#191612',
    },
    camera: createDefaultCamera(),
    transition: spec.sequenceNumber === 1 ? 'fade' : 'crossfade',
    transitionDurationMs: spec.sequenceNumber === 1 ? 650 : 420,
    layers,
  };
}

export function createGreatZimbabweMotionProject(
  options: FlagshipShowcaseBuildOptions = {},
): MotionProject {
  const width = options.width ?? 1280;
  const height = options.height ?? 720;
  const fps: MotionFps = options.fps === 30 || options.fps === 60 ? options.fps : 24;
  const now = new Date().toISOString();

  return {
    schemaVersion: 1,
    id: options.projectId ?? GREAT_ZIMBABWE_PROJECT_ID,
    title: 'THE RISE AND FALL OF GREAT ZIMBABWE',
    aspectRatio: '16:9',
    width,
    height,
    fps,
    assets: buildDocumentaryAudioAssets(now),
    audioTracks: buildDocumentaryAudioTracks(),
    scenes: GREAT_ZIMBABWE_SEQUENCE_SPECS.map(spec => buildDocumentarySequenceScene(spec, width, height)),
    createdAt: now,
    updatedAt: now,
    revision: 1,
  };
}

export function ensureGreatZimbabweIntegrity(project: MotionProject): MotionProject {
  if (!isGreatZimbabweProject(project)) return project;
  const canonical = createGreatZimbabweMotionProject({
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

export const GREAT_ZIMBABWE_FLAGSHIP_DIRECTOR: FlagshipShowcaseDirector = {
  storyId: GREAT_ZIMBABWE_STORY_ID,
  meta: {
    storyId: GREAT_ZIMBABWE_STORY_ID,
    showcaseId: GREAT_ZIMBABWE_PROJECT_ID,
    featured: true,
    eyebrow: '3D AFRICAN HISTORICAL DOCUMENTARY · 4:00',
    title: 'THE RISE AND FALL OF GREAT ZIMBABWE',
    summary:
      'A 4-minute BBC/National Geographic-caliber 3D historical documentary tracing the emergence, dry-stone architectural mastery, vibrant daily urban life, Swahili–Indian Ocean gold and ivory trade, soapstone Zimbabwe Birds, gradual late-medieval transformation, and enduring legacy of Great Zimbabwe.',
    visualStyle: 'Photorealistic 3D Medieval African Historical Documentary',
    formatLabel: '16:9 Widescreen · 240s · 24fps',
    capabilities: [
      '8 × 30s Documentary Sequences',
      'Ruins-to-Living-City Transition',
      'Great Enclosure, Parallel Passage & Conical Tower',
      'Zimbabwe Birds & Indian Ocean Trade Map',
    ],
    previewTimeMs: 74000,
    supportsPortraitVariant: false,
  },
  buildProject: createGreatZimbabweMotionProject,
};

registerFlagshipShowcaseDirector(GREAT_ZIMBABWE_FLAGSHIP_DIRECTOR);
