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
  SAHARA_WAS_GREEN_SEQUENCE_COUNT,
  SAHARA_WAS_GREEN_SEQUENCE_DURATION_SEC,
  SAHARA_WAS_GREEN_TOTAL_DURATION_MS,
} from './saharaWasGreenScene';

export const SAHARA_WAS_GREEN_PROJECT_ID = 'when-the-sahara-was-green-documentary';
export const SAHARA_WAS_GREEN_STORY_ID = 'when-the-sahara-was-green';

export const SAHARA_WAS_GREEN_AUDIO_URLS = {
  score: '/assets/motion/showcases/sahara-was-green/score-sahara-documentary.mp3',
  sfx: '/assets/motion/showcases/sahara-was-green/sfx-sahara-ambience.mp3',
  vo01: '/assets/motion/showcases/sahara-was-green/vo-seq-01.mp3',
  vo02: '/assets/motion/showcases/sahara-was-green/vo-seq-02.mp3',
  vo03: '/assets/motion/showcases/sahara-was-green/vo-seq-03.mp3',
  vo04: '/assets/motion/showcases/sahara-was-green/vo-seq-04.mp3',
  vo05: '/assets/motion/showcases/sahara-was-green/vo-seq-05.mp3',
  vo06: '/assets/motion/showcases/sahara-was-green/vo-seq-06.mp3',
  vo07: '/assets/motion/showcases/sahara-was-green/vo-seq-07.mp3',
  vo08: '/assets/motion/showcases/sahara-was-green/vo-seq-08.mp3',
} as const;

export interface SaharaGraphicCue {
  id: string;
  label: string;
  sublabel?: string;
  startMs: number;
  endMs: number;
  position: 'top-left' | 'bottom-left';
}

export interface SaharaDocumentarySequenceSpec {
  sequenceNumber: number;
  id: string;
  title: string;
  durationSec: number;
  startSec: number;
  endSec: number;
  visualModes: readonly ('3d-reconstruction' | 'scientific-explanation' | 'archaeological-evidence')[];
  narration: {
    audioUrl: string;
    assetId: string;
    fileBytes: number;
    offsetInSequenceMs: number;
    durationMs: number;
    text: string;
  };
  graphics: readonly SaharaGraphicCue[];
}

export const SAHARA_WAS_GREEN_SEQUENCE_SPECS: readonly SaharaDocumentarySequenceSpec[] = [
  {
    sequenceNumber: 1,
    id: 'sahara-seq-01',
    title: "Sequence 01 · The Desert That Wasn't Always a Desert",
    durationSec: 30,
    startSec: 0,
    endSec: 30,
    visualModes: ['3d-reconstruction', 'scientific-explanation'],
    narration: {
      audioUrl: SAHARA_WAS_GREEN_AUDIO_URLS.vo01,
      assetId: 'asset-sahara-vo-01',
      fileBytes: 700961,
      offsetInSequenceMs: 350,
      durationMs: 29179,
      text: 'Today, the Sahara stretches across North Africa as an immense landscape of sand and stone. But thousands of years ago, parts of this region looked remarkably different. Beneath the desert lies the story of a greener world, where lakes, rivers, grasslands and wildlife transformed the heart of Africa. Around fourteen thousand five hundred years ago, a remarkable shift began.',
    },
    graphics: [
      {
        id: 'sg01-modern',
        label: 'MODERN SAHARA · NORTH AFRICA',
        sublabel: "WORLD'S LARGEST HOT DESERT",
        startMs: 1800,
        endMs: 11200,
        position: 'top-left',
      },
      {
        id: 'sg01-ahp',
        label: 'AFRICAN HUMID PERIOD · ~14,500 – 5,500 YEARS AGO',
        sublabel: 'ANCIENT LAKES, RIVERS & SAVANNAH MOSAIC',
        startMs: 16500,
        endMs: 28500,
        position: 'bottom-left',
      },
    ],
  },
  {
    sequenceNumber: 2,
    id: 'sahara-seq-02',
    title: 'Sequence 02 · When the Rains Returned',
    durationSec: 30,
    startSec: 30,
    endSec: 60,
    visualModes: ['scientific-explanation', '3d-reconstruction'],
    narration: {
      audioUrl: SAHARA_WAS_GREEN_AUDIO_URLS.vo02,
      assetId: 'asset-sahara-vo-02',
      fileBytes: 652687,
      offsetInSequenceMs: 650,
      durationMs: 27167,
      text: "During a period known as the African Humid Period, changing atmospheric and climatic conditions brought significantly more rainfall to large parts of North Africa. Gradual shifts in Earth's orbit increased northern summer sunlight, strengthening African monsoon systems alongside regional feedbacks. Landscapes that are now extremely dry supported lakes, rivers and wetlands. The Sahara became a mosaic of environments capable of sustaining abundant life.",
    },
    graphics: [
      {
        id: 'sg02-monsoon',
        label: 'ORBITAL INSOLATION & WEST AFRICAN MONSOON',
        sublabel: 'ENHANCED SUMMER SUNLIGHT + VEGETATION & MOISTURE FEEDBACKS',
        startMs: 1800,
        endMs: 13500,
        position: 'top-left',
      },
      {
        id: 'sg02-hydro',
        label: 'ANCIENT SAHARAN PALAEOHYDROLOGY',
        sublabel: 'LAKE MEGA-CHAD · TAMANRASSET PALAEOCHANNEL · WADI HOWAR',
        startMs: 15000,
        endMs: 28500,
        position: 'bottom-left',
      },
    ],
  },
  {
    sequenceNumber: 3,
    id: 'sahara-seq-03',
    title: 'Sequence 03 · A Landscape Full of Life',
    durationSec: 30,
    startSec: 60,
    endSec: 90,
    visualModes: ['3d-reconstruction'],
    narration: {
      audioUrl: SAHARA_WAS_GREEN_AUDIO_URLS.vo03,
      assetId: 'asset-sahara-vo-03',
      fileBytes: 645164,
      offsetInSequenceMs: 650,
      durationMs: 26854,
      text: 'Where water and vegetation became available, wildlife flourished. Elephants moved across grasslands, giraffes fed among trees, and hippos occupied lakes and waterways. Crocodiles and other aquatic animals inhabited suitable wetlands. Flocks of birds rose above reed-lined shallows. This was a diverse African ecosystem, not the empty desert we see in many places today.',
    },
    graphics: [
      {
        id: 'sg03-savannah',
        label: 'EARLY–MID HOLOCENE AFRICAN WILDLIFE',
        sublabel: 'SAVANNAH GRASSLANDS, ACACIA WOODLANDS & LAKESHORES',
        startMs: 1800,
        endMs: 14000,
        position: 'top-left',
      },
      {
        id: 'sg03-wetlands',
        label: 'AQUATIC & WETLAND CORRIDORS',
        sublabel: 'HIPPOPOTAMUS, NILE CROCODILE & WATERBIRD HABITATS',
        startMs: 16000,
        endMs: 28500,
        position: 'bottom-left',
      },
    ],
  },
  {
    sequenceNumber: 4,
    id: 'sahara-seq-04',
    title: 'Sequence 04 · The People of the Green Sahara',
    durationSec: 30,
    startSec: 90,
    endSec: 120,
    visualModes: ['3d-reconstruction', 'archaeological-evidence'],
    narration: {
      audioUrl: SAHARA_WAS_GREEN_AUDIO_URLS.vo04,
      assetId: 'asset-sahara-vo-04',
      fileBytes: 645164,
      offsetInSequenceMs: 650,
      durationMs: 26854,
      text: 'Humans also lived within this changing environment. Communities adapted to the availability of water, wildlife and vegetation. Across different parts of the Sahara, archaeological evidence reveals changing ways of life, including hunting, fishing, gathering and, in later periods, pastoralism. Different groups shaped distinct livelihoods around lakeside camps, seasonal rivers and open pastures.',
    },
    graphics: [
      {
        id: 'sg04-fishers',
        label: 'LAKESIDE HUNTER-FISHER-GATHERERS · ~10,000 – 8,000 YEARS AGO',
        sublabel: 'ARCHAEOLOGICAL SITES SUCH AS GOBERO, NIGER',
        startMs: 1800,
        endMs: 14000,
        position: 'top-left',
      },
      {
        id: 'sg04-pastoral',
        label: 'SAHARAN PASTORALISM · ~7,500 – 5,500 YEARS AGO',
        sublabel: 'DOMESTICATED CATTLE HERDING & SEASONAL MOBILITY',
        startMs: 16000,
        endMs: 28500,
        position: 'bottom-left',
      },
    ],
  },
  {
    sequenceNumber: 5,
    id: 'sahara-seq-05',
    title: 'Sequence 05 · The Stories Written on Rock',
    durationSec: 30,
    startSec: 120,
    endSec: 150,
    visualModes: ['archaeological-evidence', '3d-reconstruction'],
    narration: {
      audioUrl: SAHARA_WAS_GREEN_AUDIO_URLS.vo05,
      assetId: 'asset-sahara-vo-05',
      fileBytes: 702215,
      offsetInSequenceMs: 300,
      durationMs: 29231,
      text: 'The people who inhabited these landscapes left remarkable records. Across the Sahara, ancient rock paintings and engravings depict animals, human activities and changing ways of life. Created across thousands of years and distinct cultural traditions, from wild fauna engravings to pastoral cattle scenes, these images provide valuable clues about the environments and societies that once existed here.',
    },
    graphics: [
      {
        id: 'sg05-archive',
        label: "SAHARAN ROCK ART ARCHIVE · TASSILI N'AJJER & TADRART ACACUS",
        sublabel: 'MULTI-PERIOD ENGRAVINGS & OCHRE PAINTINGS',
        startMs: 1800,
        endMs: 14000,
        position: 'top-left',
      },
      {
        id: 'sg05-chronology',
        label: 'CHANGING ECOSYSTEMS IN STONE',
        sublabel: 'WILD FAUNA TRADITIONS TO LATER PASTORAL CATTLE SCENES',
        startMs: 16000,
        endMs: 28500,
        position: 'bottom-left',
      },
    ],
  },
  {
    sequenceNumber: 6,
    id: 'sahara-seq-06',
    title: 'Sequence 06 · The Rains Begin to Fade',
    durationSec: 30,
    startSec: 150,
    endSec: 180,
    visualModes: ['3d-reconstruction', 'scientific-explanation'],
    narration: {
      audioUrl: SAHARA_WAS_GREEN_AUDIO_URLS.vo06,
      assetId: 'asset-sahara-vo-06',
      fileBytes: 712873,
      offsetInSequenceMs: 150,
      durationMs: 29675,
      text: 'But the climate began to change again. As the seasonal patterns that had supported the humid environment weakened, rainfall declined across much of the region. Lakes contracted, wetlands disappeared in many areas, and vegetation became increasingly limited. Across North Africa, this drying unfolded unevenly over centuries, at different times and rates. The green landscape was gradually transforming.',
    },
    graphics: [
      {
        id: 'sg06-weakening',
        label: 'WEAKENING WEST AFRICAN MONSOON · ~7,000 – 5,000 YEARS AGO',
        sublabel: 'CONTRACTING LAKES & SEASONAL RIVERS',
        startMs: 1800,
        endMs: 15000,
        position: 'top-left',
      },
      {
        id: 'sg06-uneven',
        label: 'GEOGRAPHICALLY UNEVEN ARIDIFICATION',
        sublabel: 'REGIONAL TIMING VARIED ACROSS NORTH AFRICA',
        startMs: 16500,
        endMs: 28500,
        position: 'bottom-left',
      },
    ],
  },
  {
    sequenceNumber: 7,
    id: 'sahara-seq-07',
    title: 'Sequence 07 · The Making of the Modern Sahara',
    durationSec: 30,
    startSec: 180,
    endSec: 210,
    visualModes: ['3d-reconstruction', 'scientific-explanation'],
    narration: {
      audioUrl: SAHARA_WAS_GREEN_AUDIO_URLS.vo07,
      assetId: 'asset-sahara-vo-07',
      fileBytes: 663345,
      offsetInSequenceMs: 650,
      durationMs: 27611,
      text: 'Over thousands of years, increasingly dry conditions reshaped the region. Driven by complex climatic and environmental feedbacks rather than a single sudden event, many former lakes and wetlands disappeared or became much smaller. Grasslands retreated, and desert landscapes expanded. The Sahara became the vast arid region recognised today, although traces of its wetter history remain beneath and across the desert.',
    },
    graphics: [
      {
        id: 'sg07-diatomite',
        label: 'EXPOSED DIATOMITE LAKEBEDS & EXPANDING DUNES',
        sublabel: 'COMPLEX CLIMATIC & VEGETATION FEEDBACKS',
        startMs: 1800,
        endMs: 15500,
        position: 'top-left',
      },
      {
        id: 'sg07-channels',
        label: 'BURIED PALAEOCHANNELS BENEATH THE SAND SEA',
        sublabel: 'ANCIENT DRAINAGE NETWORKS STILL VISIBLE FROM ABOVE',
        startMs: 17000,
        endMs: 28500,
        position: 'bottom-left',
      },
    ],
  },
  {
    sequenceNumber: 8,
    id: 'sahara-seq-08',
    title: 'Sequence 08 · A World Preserved in the Desert',
    durationSec: 30,
    startSec: 210,
    endSec: 240,
    visualModes: ['archaeological-evidence', 'scientific-explanation', '3d-reconstruction'],
    narration: {
      audioUrl: SAHARA_WAS_GREEN_AUDIO_URLS.vo08,
      assetId: 'asset-sahara-vo-08',
      fileBytes: 576200,
      offsetInSequenceMs: 450,
      durationMs: 23980,
      text: "Today, the Sahara still preserves evidence of this remarkable transformation. Ancient shorelines, sediments, fossils and rock art reveal a landscape that once supported extraordinary diversity. The desert is not simply a place of absence. It is an archive of Africa's changing climate, its wildlife and the people who once called it home.",
    },
    graphics: [
      {
        id: 'sg08-radar',
        label: 'ORBITAL SUBSURFACE RADAR · PALAEOHYDROLOGY',
        sublabel: 'ANCIENT RIVERS & LAKEBEDS PRESERVED BENEATH MODERN SAND',
        startMs: 8600,
        endMs: 16800,
        position: 'top-left',
      },
    ],
  },
] as const;

export function isSaharaWasGreenProject(project: MotionProject | null | undefined): boolean {
  if (!project) return false;
  return (
    project.id === SAHARA_WAS_GREEN_PROJECT_ID ||
    project.title.trim().toUpperCase() === 'WHEN THE SAHARA WAS GREEN'
  );
}

function buildDocumentaryAudioAssets(createdAt: string): MotionAsset[] {
  const entries = [
    {
      id: 'asset-sahara-score',
      name: 'When the Sahara Was Green — African-Inspired Orchestral Score (240s)',
      url: SAHARA_WAS_GREEN_AUDIO_URLS.score,
      size: 3841088,
    },
    {
      id: 'asset-sahara-sfx',
      name: 'When the Sahara Was Green — Desert, Monsoon, Wildlife & Lake Soundscape (240s)',
      url: SAHARA_WAS_GREEN_AUDIO_URLS.sfx,
      size: 3841088,
    },
    ...SAHARA_WAS_GREEN_SEQUENCE_SPECS.map(spec => ({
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
      id: 'track-sahara-score',
      assetId: 'asset-sahara-score',
      name: 'African-Inspired Documentary Score',
      role: 'music',
      src: SAHARA_WAS_GREEN_AUDIO_URLS.score,
      startMs: 0,
      durationMs: SAHARA_WAS_GREEN_TOTAL_DURATION_MS,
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
      id: 'track-sahara-sfx',
      assetId: 'asset-sahara-sfx',
      name: 'Saharan Wind, Monsoon, Wildlife & Water Ambience',
      role: 'sfx',
      src: SAHARA_WAS_GREEN_AUDIO_URLS.sfx,
      startMs: 0,
      durationMs: SAHARA_WAS_GREEN_TOTAL_DURATION_MS,
      trimStartMs: 0,
      volume: 0.48,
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

  for (const spec of SAHARA_WAS_GREEN_SEQUENCE_SPECS) {
    const seqStartMs = spec.startSec * 1000;
    tracks.push({
      id: `track-sahara-vo-0${spec.sequenceNumber}`,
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
  spec: SaharaDocumentarySequenceSpec,
  width: number,
  height: number,
): MotionScene {
  const durationMs = SAHARA_WAS_GREEN_SEQUENCE_DURATION_SEC * 1000; // 30,000ms
  const layers: MotionLayer[] = [
    makeEditorialLayer({
      id: `sahara-stage-seq-0${spec.sequenceNumber}`,
      name: `3D Documentary Stage · ${spec.title}`,
      kind: 'object-3d',
      x: width / 2,
      y: height / 2,
      width,
      height,
      zIndex: 1,
      startMs: 0,
      endMs: durationMs,
      color: '#c98e54',
      threeConfig: {
        primitive: 'sahara-was-green',
        lightingPreset: 'architectural-daylight',
        accentColor: '#e6a85c',
        animationSeed: spec.sequenceNumber - 1,
        spinSpeed: 0,
        postProcessing: {
          bloom: {
            enabled: true,
            strength: 0.05,
            radius: 0.22,
            threshold: 0.96,
          },
          colorGrade: {
            contrast: 1.05,
            saturation: 1.03,
            warmth: 0.04,
            vignette: 0.16,
          },
        },
      },
    }),
  ];

  // Clean BBC Earth / National Geographic documentary lower-thirds & scientific labels
  for (const cue of spec.graphics) {
    const isTop = cue.position === 'top-left';
    const boxW = Math.round(width * 0.52);
    const boxH = Math.round(height * 0.1);
    layers.push(
      makeEditorialLayer({
        id: `sahara-graphic-${cue.id}`,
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
        backgroundColor: 'rgba(20, 14, 10, 0.72)',
        borderRadius: 6,
        shadow: {
          ...createDefaultShadow(true),
          color: 'rgba(8, 5, 3, 0.86)',
          blur: 14,
          offsetY: 2,
        },
        textConfig: {
          content: cue.sublabel ? `${cue.label}\n${cue.sublabel}` : cue.label,
          fontFamily: 'Inter, "Helvetica Neue", Arial, sans-serif',
          fontSize: Math.max(13, Math.round(width * 0.0116)),
          fontWeight: 600,
          lineHeight: 1.42,
          letterSpacing: 1.25,
          align: 'left',
          revealMode: 'none',
          backgroundPadding: 14,
        },
        tracks: [
          fadeInOutTrack(
            `sahara-graphic-fade-${cue.id}`,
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

  // Final screen title card in Sequence 08 (03:52.5 – 04:00.0):
  // Line 1: WHEN THE SAHARA WAS GREEN
  // Line 2: THE FORGOTTEN WORLD BENEATH THE DESERT.
  // Line 3: A MOTION STUDIO DOCUMENTARY.
  if (spec.sequenceNumber === SAHARA_WAS_GREEN_SEQUENCE_COUNT) {
    layers.push(
      makeEditorialLayer({
        id: 'sahara-was-green-end-title',
        name: 'Final Title · WHEN THE SAHARA WAS GREEN',
        kind: 'text',
        x: width / 2,
        y: Math.round(height * 0.24),
        width: Math.round(width * 0.9),
        height: Math.round(height * 0.13),
        zIndex: 20,
        startMs: 22500,
        endMs: durationMs,
        color: '#fdf7ec',
        shadow: {
          ...createDefaultShadow(true),
          color: 'rgba(6, 9, 18, 0.95)',
          blur: 24,
          offsetY: 4,
        },
        textConfig: {
          content: 'WHEN THE SAHARA WAS GREEN',
          fontFamily: 'Georgia, "Times New Roman", serif',
          fontSize: Math.round(width * 0.041),
          fontWeight: 700,
          lineHeight: 1.12,
          letterSpacing: Math.round(width * 0.0056),
          align: 'center',
          revealMode: 'none',
          uppercase: true,
        },
        tracks: [fadeInTrack('sahara-end-title-in', 22500, 24100, 1)],
      }),
      makeEditorialLayer({
        id: 'sahara-was-green-end-subtitle',
        name: 'Final Subtitle · THE FORGOTTEN WORLD BENEATH THE DESERT.',
        kind: 'text',
        x: width / 2,
        y: Math.round(height * 0.345),
        width: Math.round(width * 0.78),
        height: Math.round(height * 0.06),
        zIndex: 21,
        startMs: 23400,
        endMs: durationMs,
        color: '#f2d39c',
        shadow: {
          ...createDefaultShadow(true),
          color: 'rgba(6, 9, 18, 0.92)',
          blur: 16,
          offsetY: 2,
        },
        textConfig: {
          content: 'THE FORGOTTEN WORLD BENEATH THE DESERT.',
          fontFamily: 'Inter, "Helvetica Neue", Arial, sans-serif',
          fontSize: Math.max(14, Math.round(width * 0.0155)),
          fontWeight: 600,
          lineHeight: 1.24,
          letterSpacing: Math.round(width * 0.0038),
          align: 'center',
          revealMode: 'none',
          uppercase: true,
        },
        tracks: [fadeInTrack('sahara-end-subtitle-in', 23400, 25000, 0.96)],
      }),
      makeEditorialLayer({
        id: 'sahara-was-green-end-credit',
        name: 'Final Credit · A MOTION STUDIO DOCUMENTARY.',
        kind: 'text',
        x: width / 2,
        y: Math.round(height * 0.43),
        width: Math.round(width * 0.6),
        height: Math.round(height * 0.055),
        zIndex: 22,
        startMs: 24300,
        endMs: durationMs,
        color: '#d8dee9',
        shadow: {
          ...createDefaultShadow(true),
          color: 'rgba(6, 9, 18, 0.9)',
          blur: 14,
          offsetY: 2,
        },
        textConfig: {
          content: 'A MOTION STUDIO DOCUMENTARY.',
          fontFamily: 'Inter, "Helvetica Neue", Arial, sans-serif',
          fontSize: Math.max(12, Math.round(width * 0.0125)),
          fontWeight: 500,
          lineHeight: 1.2,
          letterSpacing: Math.round(width * 0.0046),
          align: 'center',
          revealMode: 'none',
          uppercase: true,
        },
        tracks: [fadeInTrack('sahara-end-credit-in', 24300, 25900, 0.9)],
      }),
    );
  }

  return {
    id: `scene-sahara-was-green-0${spec.sequenceNumber}`,
    name: spec.title,
    durationMs,
    background: {
      kind: 'solid',
      color: '#1b140d',
    },
    camera: createDefaultCamera(),
    transition: spec.sequenceNumber === 1 ? 'fade' : 'crossfade',
    transitionDurationMs: spec.sequenceNumber === 1 ? 650 : 420,
    layers,
  };
}

export function createSaharaWasGreenMotionProject(
  options: FlagshipShowcaseBuildOptions = {},
): MotionProject {
  const width = options.width ?? 1280;
  const height = options.height ?? 720;
  const fps: MotionFps = options.fps === 30 || options.fps === 60 ? options.fps : 24;
  const now = new Date().toISOString();

  return {
    schemaVersion: 1,
    id: options.projectId ?? SAHARA_WAS_GREEN_PROJECT_ID,
    title: 'WHEN THE SAHARA WAS GREEN',
    aspectRatio: '16:9',
    width,
    height,
    fps,
    assets: buildDocumentaryAudioAssets(now),
    audioTracks: buildDocumentaryAudioTracks(),
    scenes: SAHARA_WAS_GREEN_SEQUENCE_SPECS.map(spec => buildDocumentarySequenceScene(spec, width, height)),
    createdAt: now,
    updatedAt: now,
    revision: 1,
  };
}

export function ensureSaharaWasGreenIntegrity(project: MotionProject): MotionProject {
  if (!isSaharaWasGreenProject(project)) return project;
  const canonical = createSaharaWasGreenMotionProject({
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

export const SAHARA_WAS_GREEN_FLAGSHIP_DIRECTOR: FlagshipShowcaseDirector = {
  storyId: SAHARA_WAS_GREEN_STORY_ID,
  meta: {
    storyId: SAHARA_WAS_GREEN_STORY_ID,
    showcaseId: SAHARA_WAS_GREEN_PROJECT_ID,
    featured: true,
    eyebrow: '3D AFRICAN HISTORY & SCIENCE DOCUMENTARY · 4:00',
    title: 'WHEN THE SAHARA WAS GREEN',
    summary:
      'A 4-minute BBC Earth-style 3D documentary exploring the African Humid Period (~14,500–5,500 years ago), tracing the transformation of golden dunes into paleolakes and savannahs, West African Monsoon dynamics, living African wildlife, lakeside fisher and pastoralist communities, Tassili sandstone rock art, uneven aridification, and buried Saharan rivers revealed from orbit.',
    visualStyle: 'Photorealistic 3D African Natural-History & Archaeological Documentary',
    formatLabel: '16:9 Widescreen · 240s · 24fps',
    capabilities: [
      '8 × 30s Documentary Sequences',
      'Signature Desert-to-Green Transformation',
      'Articulated African Wildlife & Lakeshore',
      'Tassili Rock Art & Subsurface Radar',
    ],
    previewTimeMs: 74000,
    supportsPortraitVariant: false,
  },
  buildProject: createSaharaWasGreenMotionProject,
};

registerFlagshipShowcaseDirector(SAHARA_WAS_GREEN_FLAGSHIP_DIRECTOR);
