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
  GOLDEN_MALI_SEQUENCE_COUNT,
  GOLDEN_MALI_SEQUENCE_DURATION_SEC,
  GOLDEN_MALI_TOTAL_DURATION_MS,
} from './goldenMaliScene';

export const GOLDEN_MALI_PROJECT_ID = 'the-golden-empire-of-mali-documentary';
export const GOLDEN_MALI_STORY_ID = 'the-golden-empire-of-mali';

export const GOLDEN_MALI_AUDIO_URLS = {
  score: '/assets/motion/showcases/golden-mali/score-golden-mali.mp3',
  sfx: '/assets/motion/showcases/golden-mali/sfx-golden-mali-ambience.mp3',
  vo01: '/assets/motion/showcases/golden-mali/vo-seq-01.mp3',
  vo02: '/assets/motion/showcases/golden-mali/vo-seq-02.mp3',
  vo03: '/assets/motion/showcases/golden-mali/vo-seq-03.mp3',
  vo04: '/assets/motion/showcases/golden-mali/vo-seq-04.mp3',
  vo05: '/assets/motion/showcases/golden-mali/vo-seq-05.mp3',
  vo06: '/assets/motion/showcases/golden-mali/vo-seq-06.mp3',
  vo07: '/assets/motion/showcases/golden-mali/vo-seq-07.mp3',
  vo08: '/assets/motion/showcases/golden-mali/vo-seq-08.mp3',
} as const;

export interface GoldenMaliGraphicCue {
  id: string;
  label: string;
  sublabel?: string;
  startMs: number;
  endMs: number;
  position: 'top-left' | 'bottom-left';
}

export interface GoldenMaliSequenceSpec {
  sequenceNumber: number;
  id: string;
  title: string;
  durationSec: number;
  startSec: number;
  endSec: number;
  visualModes: readonly ('3d-metropolis' | 'sahara-caravan' | 'trade-workshop' | 'timbuktu-scholarship' | 'historical-map')[];
  narration: {
    audioUrl: string;
    assetId: string;
    fileBytes: number;
    offsetInSequenceMs: number;
    durationMs: number;
    text: string;
  };
  graphics: readonly GoldenMaliGraphicCue[];
}

export const GOLDEN_MALI_SEQUENCE_SPECS: readonly GoldenMaliSequenceSpec[] = [
  {
    sequenceNumber: 1,
    id: 'gm-seq-01',
    title: 'Sequence 01 · The Empire of Gold',
    durationSec: 30,
    startSec: 0,
    endSec: 30,
    visualModes: ['3d-metropolis', 'sahara-caravan'],
    narration: {
      audioUrl: GOLDEN_MALI_AUDIO_URLS.vo01,
      assetId: 'asset-gm-vo-01',
      fileBytes: 654568,
      offsetInSequenceMs: 700,
      durationMs: 27246,
      text: "Centuries ago, in the heart of West Africa, one of the medieval world's most influential empires rose to prominence. Its wealth travelled across deserts, its merchants connected distant markets, and its cities became centres of commerce, scholarship and culture. This was the Mali Empire, a powerful African civilisation whose influence reached far beyond its borders.",
    },
    graphics: [
      {
        id: 'gm01-metropolis',
        label: 'THE MALI EMPIRE · WESTERN SAHEL & NIGER RIVER',
        sublabel: 'C. 13TH – 16TH CENTURY CE · SUDANO-SAHELIAN EARTHEN ARCHITECTURE',
        startMs: 2200,
        endMs: 10800,
        position: 'top-left',
      },
      {
        id: 'gm01-caravan',
        label: 'TRANS-SAHARAN COMMERCIAL NETWORKS',
        sublabel: 'LINKING WEST AFRICAN CITIES TO NORTH AFRICA & THE MEDITERRANEAN',
        startMs: 16000,
        endMs: 22800,
        position: 'bottom-left',
      },
    ],
  },
  {
    sequenceNumber: 2,
    id: 'gm-seq-02',
    title: 'Sequence 02 · The Rise of Mali',
    durationSec: 30,
    startSec: 30,
    endSec: 60,
    visualModes: ['3d-metropolis', 'historical-map'],
    narration: {
      audioUrl: GOLDEN_MALI_AUDIO_URLS.vo02,
      assetId: 'asset-gm-vo-02',
      fileBytes: 654568,
      offsetInSequenceMs: 700,
      durationMs: 27246,
      text: 'The foundations of Mali were shaped by the political traditions of the Mandé peoples. Its rise is traditionally associated with Sundiata Keita, whose story survives through generations of oral history and later written accounts. During the thirteenth century, a new political power emerged, gradually developing an empire whose authority and commercial influence extended across much of West Africa.',
    },
    graphics: [
      {
        id: 'gm02-mande',
        label: 'MANDÉ POLITICAL TRADITIONS · EPIC OF SUNDIATA',
        sublabel: 'PRESERVED THROUGH ORAL HISTORY (JELIW) & MEDIEVAL ARABIC SOURCES',
        startMs: 1800,
        endMs: 13800,
        position: 'top-left',
      },
      {
        id: 'gm02-expansion',
        label: '13TH-CENTURY EMERGENCE · UPPER NIGER HEARTLAND',
        sublabel: 'GRADUAL EXPANSION OF ALLIANCES & COMMERCIAL INFLUENCE ACROSS THE SAHEL',
        startMs: 15800,
        endMs: 28200,
        position: 'bottom-left',
      },
    ],
  },
  {
    sequenceNumber: 3,
    id: 'gm-seq-03',
    title: 'Sequence 03 · The Kingdom of Gold',
    durationSec: 30,
    startSec: 60,
    endSec: 90,
    visualModes: ['trade-workshop', 'historical-map'],
    narration: {
      audioUrl: GOLDEN_MALI_AUDIO_URLS.vo03,
      assetId: 'asset-gm-vo-03',
      fileBytes: 654568,
      offsetInSequenceMs: 700,
      durationMs: 27246,
      text: "Mali's prosperity rested on much more than royal wealth. West Africa's gold-producing regions supplied an important commodity to long-distance trade, while salt from Saharan sources travelled south. Agricultural products, livestock, textiles and other goods moved through interconnected markets. Merchants linked the Niger region with North Africa, helping make Mali a major force in medieval commerce.",
    },
    graphics: [
      {
        id: 'gm03-gold-salt',
        label: 'GOLD, SALT, COPPER & TEXTILE EXCHANGE',
        sublabel: 'AUTONOMOUS GOLDFIELDS (BAMBUK & BURÉ) · SAHARAN SALT FROM TAGHAZA',
        startMs: 1600,
        endMs: 13400,
        position: 'top-left',
      },
      {
        id: 'gm03-routes',
        label: 'INTERCONNECTED MULTI-ROUTE TRADE NETWORK',
        sublabel: 'DJENNÉ · TIMBUKTU · WALATA · GAO · SIJILMASA · CAIRO',
        startMs: 15200,
        endMs: 28400,
        position: 'bottom-left',
      },
    ],
  },
  {
    sequenceNumber: 4,
    id: 'gm-seq-04',
    title: 'Sequence 04 · Mansa Musa: The Emperor Who Amazed the World',
    durationSec: 30,
    startSec: 90,
    endSec: 120,
    visualModes: ['sahara-caravan'],
    narration: {
      audioUrl: GOLDEN_MALI_AUDIO_URLS.vo04,
      assetId: 'asset-gm-vo-04',
      fileBytes: 654568,
      offsetInSequenceMs: 700,
      durationMs: 27246,
      text: "Among Mali's most famous rulers was Mansa Musa. In 1324, he undertook a pilgrimage to Mecca that attracted extraordinary attention across the Islamic world. Accounts describe a magnificent travelling entourage and remarkable displays of wealth. News of his journey helped introduce Mali's immense resources and political importance to audiences far beyond West Africa.",
    },
    graphics: [
      {
        id: 'gm04-court',
        label: 'MANSA MUSA · RULER OF MALI (C. 1312 – 1337)',
        sublabel: 'DOCUMENTED BY AL-UMARI, IBN KHALDUN & IBN BATTUTA',
        startMs: 1600,
        endMs: 11200,
        position: 'top-left',
      },
      {
        id: 'gm04-hajj',
        label: '1324 PILGRIMAGE TO MECCA · ACROSS THE SAHARA TO CAIRO',
        sublabel: 'INTRODUCING WEST AFRICAN SOVEREIGNTY TO THE MEDIEVAL WORLD',
        startMs: 13000,
        endMs: 28200,
        position: 'bottom-left',
      },
    ],
  },
  {
    sequenceNumber: 5,
    id: 'gm-seq-05',
    title: 'Sequence 05 · Timbuktu: The City of Knowledge',
    durationSec: 30,
    startSec: 120,
    endSec: 150,
    visualModes: ['timbuktu-scholarship'],
    narration: {
      audioUrl: GOLDEN_MALI_AUDIO_URLS.vo05,
      assetId: 'asset-gm-vo-05',
      fileBytes: 654568,
      offsetInSequenceMs: 700,
      durationMs: 27246,
      text: "Across the empire's wider commercial world, Timbuktu developed into an important centre of learning and exchange. Scholars studied Islamic law, theology and other fields of knowledge, while manuscripts circulated through networks of education and commerce. Its intellectual achievements reveal a medieval West Africa connected to wider traditions of scholarship across Africa and the Islamic world.",
    },
    graphics: [
      {
        id: 'gm05-timbuktu',
        label: 'TIMBUKTU · SCHOLARLY & COMMERCIAL CENTRE (14TH–16TH C.)',
        sublabel: 'DJINGUEREBER, SANKORE & MULTI-GENERATIONAL LEARNING NETWORKS',
        startMs: 1800,
        endMs: 13800,
        position: 'top-left',
      },
      {
        id: 'gm05-manuscripts',
        label: 'WEST AFRICAN MANUSCRIPT TRADITION',
        sublabel: 'ISLAMIC LAW, THEOLOGY, ASTRONOMY, MATHEMATICS & CALLIGRAPHY',
        startMs: 15600,
        endMs: 28400,
        position: 'bottom-left',
      },
    ],
  },
  {
    sequenceNumber: 6,
    id: 'gm-seq-06',
    title: 'Sequence 06 · A Civilisation in Motion',
    durationSec: 30,
    startSec: 150,
    endSec: 180,
    visualModes: ['3d-metropolis'],
    narration: {
      audioUrl: GOLDEN_MALI_AUDIO_URLS.vo06,
      assetId: 'asset-gm-vo-06',
      fileBytes: 654568,
      offsetInSequenceMs: 700,
      durationMs: 27246,
      text: 'Beyond its famous rulers and trading centres, Mali was sustained by millions of everyday activities. Farmers produced food, fishermen worked along rivers, artisans developed specialised crafts and merchants connected distant communities. Political authority depended on relationships with local leaders and regional institutions. The empire was a complex network of people, economies and cultures.',
    },
    graphics: [
      {
        id: 'gm06-river',
        label: 'THE NIGER RIVER ECONOMY · FARMERS, FISHERS & BOATMEN',
        sublabel: 'FLOODPLAIN AGRICULTURE, RIVER TRANSPORT & REGIONAL COMMUNITIES',
        startMs: 1600,
        endMs: 14000,
        position: 'top-left',
      },
      {
        id: 'gm06-artisans',
        label: 'SPECIALISED CRAFTS & LOCAL GOVERNANCE',
        sublabel: 'BLACKSMITHS, INDIGO WEAVERS, POTTERS & PROVINCIAL COUNCILS',
        startMs: 15800,
        endMs: 28200,
        position: 'bottom-left',
      },
    ],
  },
  {
    sequenceNumber: 7,
    id: 'gm-seq-07',
    title: 'Sequence 07 · The Transformation of an Empire',
    durationSec: 30,
    startSec: 180,
    endSec: 210,
    visualModes: ['3d-metropolis', 'historical-map'],
    narration: {
      audioUrl: GOLDEN_MALI_AUDIO_URLS.vo07,
      assetId: 'asset-gm-vo-07',
      fileBytes: 654568,
      offsetInSequenceMs: 700,
      durationMs: 27246,
      text: "Like every great empire, Mali eventually faced changing political and economic circumstances. Regional competition, internal struggles and shifts in commercial influence weakened its authority over time. Other powers, particularly Songhai, grew increasingly important. Mali did not vanish in a single moment. Its political influence changed over generations as West Africa's balance of power evolved.",
    },
    graphics: [
      {
        id: 'gm07-shift',
        label: '15TH – 16TH CENTURY · GRADUAL POLITICAL TRANSFORMATION',
        sublabel: 'DYNASTIC STRUGGLES, SHIFTING ROUTES & REGIONAL COMPETITION',
        startMs: 1600,
        endMs: 11200,
        position: 'top-left',
      },
      {
        id: 'gm07-songhai',
        label: 'THE RISE OF SONGHAI & ENDURING MANDEN HEARTLAND',
        sublabel: 'POWER EVOLVING ACROSS GENERATIONS ALONG THE NIGER BEND',
        startMs: 13200,
        endMs: 28400,
        position: 'bottom-left',
      },
    ],
  },
  {
    sequenceNumber: 8,
    id: 'gm-seq-08',
    title: 'Sequence 08 · The Legacy of the Golden Empire',
    durationSec: 30,
    startSec: 210,
    endSec: 240,
    visualModes: ['timbuktu-scholarship', '3d-metropolis'],
    narration: {
      audioUrl: GOLDEN_MALI_AUDIO_URLS.vo08,
      assetId: 'asset-gm-vo-08',
      fileBytes: 624475,
      offsetInSequenceMs: 550,
      durationMs: 25992,
      text: "The Mali Empire helped shape the political, commercial and intellectual history of West Africa. Its merchants connected continents, its scholars contributed to traditions of learning, and its rulers became known far beyond Africa. Centuries later, its legacy remains visible in the region's history, architecture, manuscripts and cultural traditions. This was not a forgotten civilisation. It was one of the great achievements of medieval humanity.",
    },
    graphics: [
      {
        id: 'gm08-heritage',
        label: 'LIVING HERITAGE · TIMBUKTU MANUSCRIPTS & DJENNÉ ARCHITECTURE',
        sublabel: 'UNESCO WORLD HERITAGE · ENDURING WEST AFRICAN SCHOLARSHIP & CRAFT',
        startMs: 1400,
        endMs: 11000,
        position: 'top-left',
      },
    ],
  },
];

export function isGoldenMaliProject(project: MotionProject | null | undefined): boolean {
  if (!project) return false;
  return (
    project.id === GOLDEN_MALI_PROJECT_ID ||
    project.title.trim().toUpperCase() === 'THE GOLDEN EMPIRE OF MALI'
  );
}

function buildGoldenMaliAudioAssets(createdAt: string): MotionAsset[] {
  const entries = [
    {
      id: 'asset-gm-score',
      name: 'The Golden Empire of Mali — Mandé Kora, Balafon & Orchestral Documentary Score (240s)',
      url: GOLDEN_MALI_AUDIO_URLS.score,
      size: 3841088,
    },
    {
      id: 'asset-gm-sfx',
      name: 'The Golden Empire of Mali — Sahel, Niger River, Marketplace & Sahara Ambience (240s)',
      url: GOLDEN_MALI_AUDIO_URLS.sfx,
      size: 3841088,
    },
    ...GOLDEN_MALI_SEQUENCE_SPECS.map(spec => ({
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

function buildGoldenMaliAudioTracks(): MotionAudioTrack[] {
  const tracks: MotionAudioTrack[] = [
    {
      id: 'track-gm-score',
      assetId: 'asset-gm-score',
      name: 'Mandé Kora, Balafon & Orchestral Documentary Score',
      role: 'music',
      src: GOLDEN_MALI_AUDIO_URLS.score,
      startMs: 0,
      durationMs: GOLDEN_MALI_TOTAL_DURATION_MS,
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
      id: 'track-gm-sfx',
      assetId: 'asset-gm-sfx',
      name: 'Sahel, Niger River, Marketplace & Sahara Ambience',
      role: 'sfx',
      src: GOLDEN_MALI_AUDIO_URLS.sfx,
      startMs: 0,
      durationMs: GOLDEN_MALI_TOTAL_DURATION_MS,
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

  for (const spec of GOLDEN_MALI_SEQUENCE_SPECS) {
    const seqStartMs = spec.startSec * 1000;
    tracks.push({
      id: `track-gm-vo-0${spec.sequenceNumber}`,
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

function buildGoldenMaliSequenceScene(
  spec: GoldenMaliSequenceSpec,
  width: number,
  height: number,
): MotionScene {
  const durationMs = GOLDEN_MALI_SEQUENCE_DURATION_SEC * 1000; // 30,000 ms
  const layers: MotionLayer[] = [
    makeEditorialLayer({
      id: `gm-stage-seq-0${spec.sequenceNumber}`,
      name: `3D Mali Stage · ${spec.title}`,
      kind: 'object-3d',
      x: width / 2,
      y: height / 2,
      width,
      height,
      zIndex: 1,
      startMs: 0,
      endMs: durationMs,
      color: '#d4a87c',
      threeConfig: {
        primitive: 'golden-mali',
        lightingPreset: 'studio',
        accentColor: '#dca83c',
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
            saturation: 1.04,
            warmth: 0.05,
            vignette: 0.16,
          },
        },
      },
    }),
  ];

  // Clean BBC / National Geographic historical lower-thirds
  for (const cue of spec.graphics) {
    const isTop = cue.position === 'top-left';
    const boxW = Math.round(width * 0.6);
    const boxH = Math.round(height * 0.105);
    layers.push(
      makeEditorialLayer({
        id: `gm-graphic-${cue.id}`,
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
        backgroundColor: 'rgba(18, 12, 8, 0.80)',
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
          fontSize: Math.max(13, Math.round(width * 0.011)),
          fontWeight: 600,
          lineHeight: 1.42,
          letterSpacing: 1.1,
          align: 'left',
          revealMode: 'none',
          backgroundPadding: 14,
        },
        tracks: [
          fadeInOutTrack(
            `gm-graphic-fade-${cue.id}`,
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
  // Line 1: THE GOLDEN EMPIRE OF MALI
  // Line 2: THE AFRICAN EMPIRE THAT ASTONISHED THE MEDIEVAL WORLD.
  // Line 3: A MOTION STUDIO DOCUMENTARY.
  if (spec.sequenceNumber === GOLDEN_MALI_SEQUENCE_COUNT) {
    layers.push(
      makeEditorialLayer({
        id: 'golden-mali-end-title',
        name: 'Final Title · THE GOLDEN EMPIRE OF MALI',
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
          color: 'rgba(10, 6, 3, 0.96)',
          blur: 24,
          offsetY: 4,
        },
        textConfig: {
          content: 'THE GOLDEN EMPIRE OF MALI',
          fontFamily: 'Georgia, "Times New Roman", serif',
          fontSize: Math.round(width * 0.036),
          fontWeight: 700,
          lineHeight: 1.12,
          letterSpacing: Math.round(width * 0.0042),
          align: 'center',
          revealMode: 'none',
          uppercase: true,
        },
        tracks: [fadeInTrack('gm-end-title-in', 21500, 23200, 1)],
      }),
      makeEditorialLayer({
        id: 'golden-mali-end-subtitle',
        name: 'Final Subtitle · THE AFRICAN EMPIRE THAT ASTONISHED THE MEDIEVAL WORLD.',
        kind: 'text',
        x: width / 2,
        y: Math.round(height * 0.218),
        width: Math.round(width * 0.94),
        height: Math.round(height * 0.064),
        zIndex: 21,
        startMs: 22400,
        endMs: durationMs,
        color: '#edd08a',
        shadow: {
          ...createDefaultShadow(true),
          color: 'rgba(10, 6, 3, 0.94)',
          blur: 16,
          offsetY: 2,
        },
        textConfig: {
          content: 'THE AFRICAN EMPIRE THAT ASTONISHED THE MEDIEVAL WORLD.',
          fontFamily: 'Inter, "Helvetica Neue", Arial, sans-serif',
          fontSize: Math.max(12, Math.round(width * 0.0124)),
          fontWeight: 600,
          lineHeight: 1.24,
          letterSpacing: Math.round(width * 0.002),
          align: 'center',
          revealMode: 'none',
          uppercase: true,
        },
        tracks: [fadeInTrack('gm-end-subtitle-in', 22400, 24000, 0.96)],
      }),
      makeEditorialLayer({
        id: 'golden-mali-end-credit',
        name: 'Final Credit · A MOTION STUDIO DOCUMENTARY.',
        kind: 'text',
        x: width / 2,
        y: Math.round(height * 0.282),
        width: Math.round(width * 0.62),
        height: Math.round(height * 0.052),
        zIndex: 22,
        startMs: 23300,
        endMs: durationMs,
        color: '#e0d6c2',
        shadow: {
          ...createDefaultShadow(true),
          color: 'rgba(10, 6, 3, 0.92)',
          blur: 14,
          offsetY: 2,
        },
        textConfig: {
          content: 'A MOTION STUDIO DOCUMENTARY.',
          fontFamily: 'Inter, "Helvetica Neue", Arial, sans-serif',
          fontSize: Math.max(12, Math.round(width * 0.0118)),
          fontWeight: 500,
          lineHeight: 1.2,
          letterSpacing: Math.round(width * 0.004),
          align: 'center',
          revealMode: 'none',
          uppercase: true,
        },
        tracks: [fadeInTrack('gm-end-credit-in', 23300, 24900, 0.9)],
      }),
    );
  }

  return {
    id: `scene-golden-mali-0${spec.sequenceNumber}`,
    name: spec.title,
    durationMs,
    background: {
      kind: 'solid',
      color: '#1a120a',
    },
    camera: createDefaultCamera(),
    transition: spec.sequenceNumber === 1 ? 'fade' : 'crossfade',
    transitionDurationMs: spec.sequenceNumber === 1 ? 650 : 420,
    layers,
  };
}

export function createGoldenMaliMotionProject(
  options: FlagshipShowcaseBuildOptions = {},
): MotionProject {
  const width = options.width ?? 1280;
  const height = options.height ?? 720;
  const fps: MotionFps = options.fps === 30 || options.fps === 60 ? options.fps : 24;
  const now = new Date().toISOString();

  return {
    schemaVersion: 1,
    id: options.projectId ?? GOLDEN_MALI_PROJECT_ID,
    title: 'THE GOLDEN EMPIRE OF MALI',
    aspectRatio: '16:9',
    width,
    height,
    fps,
    assets: buildGoldenMaliAudioAssets(now),
    audioTracks: buildGoldenMaliAudioTracks(),
    scenes: GOLDEN_MALI_SEQUENCE_SPECS.map(spec => buildGoldenMaliSequenceScene(spec, width, height)),
    createdAt: now,
    updatedAt: now,
    revision: 1,
  };
}

export function ensureGoldenMaliIntegrity(project: MotionProject): MotionProject {
  if (!isGoldenMaliProject(project)) return project;
  const canonical = createGoldenMaliMotionProject({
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

export const GOLDEN_MALI_FLAGSHIP_DIRECTOR: FlagshipShowcaseDirector = {
  storyId: GOLDEN_MALI_STORY_ID,
  meta: {
    storyId: GOLDEN_MALI_STORY_ID,
    showcaseId: GOLDEN_MALI_PROJECT_ID,
    featured: true,
    eyebrow: '3D AFRICAN HISTORY DOCUMENTARY · 4:00 · PREMIUM PRODUCTION',
    title: 'THE GOLDEN EMPIRE OF MALI',
    summary:
      'A 4-minute African historical documentary reconstructing medieval West Africa at the height of the Mali Empire—monumental Sudano-Sahelian earthen architecture along the Niger River, Mandé diplomacy, trans-Saharan gold and salt corridors, Mansa Musa’s 1324 pilgrimage, Timbuktu’s scholarly manuscript heritage, everyday artisans, and the enduring Sahelian legacy.',
    visualStyle: 'Photorealistic 3D African Historical & Architectural Documentary',
    formatLabel: '16:9 Widescreen · 240s · 24fps',
    capabilities: [
      '8 × 30s Historical & Architectural Sequences',
      'Sudano-Sahelian Earthen Metropolis & Niger River',
      'Trans-Saharan Trade Map & Mansa Musa 1324 Pilgrimage',
      'Timbuktu Scholarly Courtyard & Illuminated Manuscripts',
    ],
    previewTimeMs: 12200,
    supportsPortraitVariant: false,
  },
  buildProject: createGoldenMaliMotionProject,
};

registerFlagshipShowcaseDirector(GOLDEN_MALI_FLAGSHIP_DIRECTOR);
