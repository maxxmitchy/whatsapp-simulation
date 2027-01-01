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
  DINOSAURS_LOST_EARTH_SEQUENCE_COUNT,
  DINOSAURS_LOST_EARTH_SEQUENCE_DURATION_SEC,
  DINOSAURS_LOST_EARTH_TOTAL_DURATION_MS,
} from './dinosaursLostEarthScene';

export const DINOSAURS_LOST_EARTH_PROJECT_ID = 'the-day-the-dinosaurs-lost-the-earth-documentary';
export const DINOSAURS_LOST_EARTH_STORY_ID = 'the-day-the-dinosaurs-lost-the-earth';

export const DINOSAURS_LOST_EARTH_AUDIO_URLS = {
  score: '/assets/motion/showcases/dinosaurs-lost-earth/score-chicxulub-documentary.mp3',
  sfx: '/assets/motion/showcases/dinosaurs-lost-earth/sfx-chicxulub-ambience.mp3',
  vo01: '/assets/motion/showcases/dinosaurs-lost-earth/vo-seq-01.mp3',
  vo02: '/assets/motion/showcases/dinosaurs-lost-earth/vo-seq-02.mp3',
  vo03: '/assets/motion/showcases/dinosaurs-lost-earth/vo-seq-03.mp3',
  vo04: '/assets/motion/showcases/dinosaurs-lost-earth/vo-seq-04.mp3',
  vo05: '/assets/motion/showcases/dinosaurs-lost-earth/vo-seq-05.mp3',
  vo06: '/assets/motion/showcases/dinosaurs-lost-earth/vo-seq-06.mp3',
  vo07: '/assets/motion/showcases/dinosaurs-lost-earth/vo-seq-07.mp3',
  vo08: '/assets/motion/showcases/dinosaurs-lost-earth/vo-seq-08.mp3',
} as const;

export interface ChicxulubGraphicCue {
  id: string;
  label: string;
  sublabel?: string;
  startMs: number;
  endMs: number;
  position: 'top-left' | 'bottom-left';
}

export interface DinoDocumentarySequenceSpec {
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
  graphics: readonly ChicxulubGraphicCue[];
}

export const DINOSAURS_LOST_EARTH_SEQUENCE_SPECS: readonly DinoDocumentarySequenceSpec[] = [
  {
    sequenceNumber: 1,
    id: 'dino-seq-01',
    title: 'Sequence 01 · A World Before the End',
    durationSec: 30,
    startSec: 0,
    endSec: 30,
    visualModes: ['3d-reconstruction'],
    narration: {
      audioUrl: DINOSAURS_LOST_EARTH_AUDIO_URLS.vo01,
      assetId: 'asset-dino-vo-01',
      fileBytes: 637640,
      offsetInSequenceMs: 1300,
      durationMs: 26650,
      text: 'Sixty-six million years ago, Earth was a very different place. Dinosaurs dominated its landscapes, ancient forests covered vast regions, and life flourished across the oceans. Across warm coastal plains, diverse herds browsed beneath towering conifers while winged reptiles patrolled sunlit skies and vibrant marine ecosystems thrived offshore. But a cosmic visitor was about to transform the history of our planet.',
    },
    graphics: [
      {
        id: 'dino01-era',
        label: 'LATE CRETACEOUS · ~66 MILLION YEARS AGO',
        sublabel: 'WARM COASTAL ECOSYSTEMS PRIOR TO THE K–Pg BOUNDARY',
        startMs: 1800,
        endMs: 12200,
        position: 'top-left',
      },
      {
        id: 'dino01-fauna',
        label: 'NON-AVIAN DINOSAURS, PTEROSAURS & MARINE LIFE',
        sublabel: 'DIVERSE TERRESTRIAL & SHALLOW-SEA ECOSYSTEMS',
        startMs: 14200,
        endMs: 28000,
        position: 'bottom-left',
      },
    ],
  },
  {
    sequenceNumber: 2,
    id: 'dino-seq-02',
    title: 'Sequence 02 · The Approach',
    durationSec: 30,
    startSec: 30,
    endSec: 60,
    visualModes: ['3d-reconstruction', 'scientific-explanation'],
    narration: {
      audioUrl: DINOSAURS_LOST_EARTH_AUDIO_URLS.vo02,
      assetId: 'asset-dino-vo-02',
      fileBytes: 637640,
      offsetInSequenceMs: 1300,
      durationMs: 26650,
      text: "From space, an asteroid approached the planet. Its collision course would bring it into the region of what is now Mexico's Yucatán Peninsula. The impact would leave a geological scar nearly 200 kilometres across. Estimated at roughly ten to fifteen kilometres wide, this dark rocky body crossed interplanetary space at immense speed toward a shallow tropical carbonate sea.",
    },
    graphics: [
      {
        id: 'dino02-impactor',
        label: 'CARBONACEOUS ASTEROID · ~10 – 15 KM WIDE',
        sublabel: 'OBLIQUE COLLISION TRAJECTORY TOWARD EARTH',
        startMs: 2200,
        endMs: 14000,
        position: 'top-left',
      },
      {
        id: 'dino02-target',
        label: 'CHICXULUB TARGET · YUCATÁN PENINSULA, MEXICO',
        sublabel: 'PROJECTED MULTI-RING CRATER DIAMETER ~180 – 200 KM',
        startMs: 15200,
        endMs: 28400,
        position: 'bottom-left',
      },
    ],
  },
  {
    sequenceNumber: 3,
    id: 'dino-seq-03',
    title: 'Sequence 03 · The Collision',
    durationSec: 30,
    startSec: 60,
    endSec: 90,
    visualModes: ['3d-reconstruction', 'scientific-explanation'],
    narration: {
      audioUrl: DINOSAURS_LOST_EARTH_AUDIO_URLS.vo03,
      assetId: 'asset-dino-vo-03',
      fileBytes: 638267,
      offsetInSequenceMs: 1200,
      durationMs: 26680,
      text: "The collision released an extraordinary amount of energy. Rock was vaporised, the Earth's crust was excavated, and enormous quantities of material were blasted into the atmosphere. A massive impact crater began to form. Within minutes, deeply buried rock rebounded upward and collapsed outward, sculpting a colossal central peak ring across the fractured Yucatán shelf.",
    },
    graphics: [
      {
        id: 'dino03-excavation',
        label: 'CHICXULUB IMPACT · ~66.0 Ma',
        sublabel: 'TRANSIENT CAVITY EXCAVATION & CARBONATE VAPORISATION',
        startMs: 2400,
        endMs: 15600,
        position: 'top-left',
      },
      {
        id: 'dino03-peakring',
        label: 'DYNAMIC CRUSTAL REBOUND & PEAK-RING COLLAPSE',
        sublabel: 'CONCENTRIC MULTI-RING IMPACT STRUCTURE (~180 – 200 KM)',
        startMs: 17000,
        endMs: 28500,
        position: 'bottom-left',
      },
    ],
  },
  {
    sequenceNumber: 4,
    id: 'dino-seq-04',
    title: 'Sequence 04 · The Consequences Spread',
    durationSec: 30,
    startSec: 90,
    endSec: 120,
    visualModes: ['3d-reconstruction', 'scientific-explanation'],
    narration: {
      audioUrl: DINOSAURS_LOST_EARTH_AUDIO_URLS.vo04,
      assetId: 'asset-dino-vo-04',
      fileBytes: 637640,
      offsetInSequenceMs: 1300,
      durationMs: 26650,
      text: 'The consequences extended far beyond the impact site. Enormous ocean disturbances affected surrounding coastlines, while material ejected from the collision spread through the atmosphere. The planet was entering an environmental crisis. Intense seismic waves shook surrounding regions, and superheated impact debris rained back toward the surface, triggering regional fires and widespread disruption across land and sea.',
    },
    graphics: [
      {
        id: 'dino04-tsunami',
        label: 'GULF OF MEXICO OCEAN & SEISMIC DISTURBANCES',
        sublabel: 'TSUNAMI PROPAGATION & REGIONAL COASTAL DEPOSITS',
        startMs: 2000,
        endMs: 14200,
        position: 'top-left',
      },
      {
        id: 'dino04-ejecta',
        label: 'GLOBAL BALLISTIC EJECTA & RE-ENTRY DEBRIS',
        sublabel: 'SPHERULE FALLOUT & WIDESPREAD REGIONAL WILDFIRES',
        startMs: 15400,
        endMs: 28400,
        position: 'bottom-left',
      },
    ],
  },
  {
    sequenceNumber: 5,
    id: 'dino-seq-05',
    title: 'Sequence 05 · The World Goes Dark',
    durationSec: 30,
    startSec: 120,
    endSec: 150,
    visualModes: ['3d-reconstruction', 'scientific-explanation'],
    narration: {
      audioUrl: DINOSAURS_LOST_EARTH_AUDIO_URLS.vo05,
      assetId: 'asset-dino-vo-05',
      fileBytes: 638267,
      offsetInSequenceMs: 1200,
      durationMs: 26680,
      text: "Fine particles, soot and sulfate aerosols helped block sunlight and cool the planet. Photosynthesis was disrupted. Plants and microscopic producers struggled, and the effects spread through food webs. The consequences reached ecosystems across the world. Although regional conditions varied and the exact duration of cooling remains actively researched, roughly three-quarters of Earth's species would ultimately vanish.",
    },
    graphics: [
      {
        id: 'dino05-aerosols',
        label: 'STRATOSPHERIC DUST, SOOT & SULFATE AEROSOLS',
        sublabel: 'REDUCED SUNLIGHT & GLOBAL COOLING (EXACT DURATION ACTIVELY RESEARCHED)',
        startMs: 1800,
        endMs: 15200,
        position: 'top-left',
      },
      {
        id: 'dino05-foodweb',
        label: 'PHOTOSYNTHETIC & TROPHIC FOOD-WEB COLLAPSE',
        sublabel: '~75% OF EARTH’S SPECIES LOST · REGIONAL SEVERITY VARIED',
        startMs: 16800,
        endMs: 28500,
        position: 'bottom-left',
      },
    ],
  },
  {
    sequenceNumber: 6,
    id: 'dino-seq-06',
    title: 'Sequence 06 · The Survivors',
    durationSec: 30,
    startSec: 150,
    endSec: 180,
    visualModes: ['3d-reconstruction'],
    narration: {
      audioUrl: DINOSAURS_LOST_EARTH_AUDIO_URLS.vo06,
      assetId: 'asset-dino-vo-06',
      fileBytes: 638267,
      offsetInSequenceMs: 1200,
      durationMs: 26680,
      text: "Not every lineage disappeared. Some organisms survived through a combination of ecological flexibility, habitat and other advantages. Among them were the ancestors of today's birds. They were the surviving dinosaurs, carrying one branch of the dinosaur lineage into the modern world. Alongside burrowing small mammals and freshwater crocodilians, these resilient lineages endured a profoundly altered Earth.",
    },
    graphics: [
      {
        id: 'dino06-survivors',
        label: 'SELECTIVE K–Pg SURVIVAL · ECOLOGICAL FLEXIBILITY',
        sublabel: 'BURROWING MAMMALS, FRESHWATER CROCODILIANS & ANCESTRAL BIRDS',
        startMs: 2000,
        endMs: 14600,
        position: 'top-left',
      },
      {
        id: 'dino06-birds',
        label: 'AVIAN DINOSAURS SURVIVED',
        sublabel: 'MODERN BIRDS ARE LIVING DESCENDANTS OF THEROPOD DINOSAURS',
        startMs: 15800,
        endMs: 28400,
        position: 'bottom-left',
      },
    ],
  },
  {
    sequenceNumber: 7,
    id: 'dino-seq-07',
    title: 'Sequence 07 · The Evidence',
    durationSec: 30,
    startSec: 180,
    endSec: 210,
    visualModes: ['field-evidence', 'scientific-explanation'],
    narration: {
      audioUrl: DINOSAURS_LOST_EARTH_AUDIO_URLS.vo07,
      assetId: 'asset-dino-vo-07',
      fileBytes: 638267,
      offsetInSequenceMs: 1200,
      durationMs: 26680,
      text: 'Millions of years later, scientists uncovered the evidence. An enormous buried crater, unusual minerals and a thin global geological boundary layer connected the impact to the extinction. The story of the catastrophe was preserved in the rocks. Through offshore drilling cores, iridium-rich clay, shocked quartz and seismic imaging, researchers distinguish direct physical evidence from modelled environmental scenarios.',
    },
    graphics: [
      {
        id: 'dino07-drilling',
        label: 'OFFSHORE CHICXULUB DRILLING & SEISMIC IMAGING',
        sublabel: 'DIRECT GEOLOGICAL OBSERVATION OF THE BURIED PEAK RING',
        startMs: 1800,
        endMs: 12500,
        position: 'top-left',
      },
      {
        id: 'dino07-core',
        label: 'GLOBAL K–Pg IRIDIUM BOUNDARY & SHOCKED QUARTZ',
        sublabel: 'DISTINGUISHING DIRECT ROCK EVIDENCE FROM CLIMATE MODELS',
        startMs: 13800,
        endMs: 28400,
        position: 'bottom-left',
      },
    ],
  },
  {
    sequenceNumber: 8,
    id: 'dino-seq-08',
    title: 'Sequence 08 · The World That Followed',
    durationSec: 30,
    startSec: 210,
    endSec: 240,
    visualModes: ['3d-reconstruction'],
    narration: {
      audioUrl: DINOSAURS_LOST_EARTH_AUDIO_URLS.vo08,
      assetId: 'asset-dino-vo-08',
      fileBytes: 477771,
      offsetInSequenceMs: 1400,
      durationMs: 20020,
      text: "The impact ended an ancient chapter of Earth's history. But life continued. Ecosystems changed, survivors diversified, and mammals eventually became dominant in many environments. Today, every bird is a living reminder of the world that survived the impact.",
    },
    graphics: [
      {
        id: 'dino08-modern',
        label: 'EARTH AFTER THE K–Pg EXTINCTION',
        sublabel: 'MAMMALIAN DIVERSIFICATION & THE LIVING AVIAN DINOSAUR LINEAGE',
        startMs: 1800,
        endMs: 13500,
        position: 'top-left',
      },
    ],
  },
] as const;

export function isDinosaursLostEarthProject(project: MotionProject | null | undefined): boolean {
  if (!project) return false;
  return (
    project.id === DINOSAURS_LOST_EARTH_PROJECT_ID ||
    project.title.trim().toUpperCase() === 'THE DAY THE DINOSAURS LOST THE EARTH'
  );
}

function buildDocumentaryAudioAssets(createdAt: string): MotionAsset[] {
  const entries = [
    {
      id: 'asset-dino-score',
      name: 'The Day the Dinosaurs Lost the Earth — Documentary Score (240s)',
      url: DINOSAURS_LOST_EARTH_AUDIO_URLS.score,
      size: 3841088,
    },
    {
      id: 'asset-dino-sfx',
      name: 'The Day the Dinosaurs Lost the Earth — Environmental Soundscape (240s)',
      url: DINOSAURS_LOST_EARTH_AUDIO_URLS.sfx,
      size: 3841088,
    },
    ...DINOSAURS_LOST_EARTH_SEQUENCE_SPECS.map(spec => ({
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
      id: 'track-dino-score',
      assetId: 'asset-dino-score',
      name: 'Orchestral Documentary Score',
      role: 'music',
      src: DINOSAURS_LOST_EARTH_AUDIO_URLS.score,
      startMs: 0,
      durationMs: DINOSAURS_LOST_EARTH_TOTAL_DURATION_MS,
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
      id: 'track-dino-sfx',
      assetId: 'asset-dino-sfx',
      name: 'Prehistoric, Impact, Ocean & Field Soundscape',
      role: 'sfx',
      src: DINOSAURS_LOST_EARTH_AUDIO_URLS.sfx,
      startMs: 0,
      durationMs: DINOSAURS_LOST_EARTH_TOTAL_DURATION_MS,
      trimStartMs: 0,
      volume: 0.5,
      muted: false,
      fadeInMs: 1400,
      fadeOutMs: 2400,
      ducking: {
        enabled: true,
        targetGain: 0.56,
        attackMs: 220,
        releaseMs: 520,
      },
    },
  ];

  for (const spec of DINOSAURS_LOST_EARTH_SEQUENCE_SPECS) {
    const seqStartMs = spec.startSec * 1000;
    tracks.push({
      id: `track-dino-vo-0${spec.sequenceNumber}`,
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
      fadeOutMs: 140,
    });
  }

  return tracks;
}

function buildDocumentarySequenceScene(
  spec: DinoDocumentarySequenceSpec,
  width: number,
  height: number,
): MotionScene {
  const durationMs = DINOSAURS_LOST_EARTH_SEQUENCE_DURATION_SEC * 1000; // 30,000ms
  const layers: MotionLayer[] = [
    makeEditorialLayer({
      id: `dino-stage-seq-0${spec.sequenceNumber}`,
      name: `3D Documentary Stage · ${spec.title}`,
      kind: 'object-3d',
      x: width / 2,
      y: height / 2,
      width,
      height,
      zIndex: 1,
      startMs: 0,
      endMs: durationMs,
      color: '#4a6636',
      threeConfig: {
        primitive: 'dinosaurs-lost-earth',
        lightingPreset: 'architectural-daylight',
        accentColor: '#f59e0b',
        animationSeed: spec.sequenceNumber - 1,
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

  // Clean BBC Earth / National Geographic post-production scientific graphics
  for (const cue of spec.graphics) {
    const isTop = cue.position === 'top-left';
    const boxW = Math.round(width * 0.48);
    const boxH = Math.round(height * 0.1);
    layers.push(
      makeEditorialLayer({
        id: `dino-graphic-${cue.id}`,
        name: `Graphic · ${cue.label}`,
        kind: 'text',
        x: Math.round(width * 0.045) + Math.round(boxW / 2),
        y: isTop ? Math.round(height * 0.088) : Math.round(height * 0.855),
        width: boxW,
        height: boxH,
        zIndex: 15,
        startMs: cue.startMs,
        endMs: cue.endMs,
        color: '#f1f5f9',
        backgroundColor: 'rgba(8, 17, 29, 0.66)',
        borderRadius: 6,
        shadow: {
          ...createDefaultShadow(true),
          color: 'rgba(3, 8, 16, 0.84)',
          blur: 14,
          offsetY: 2,
        },
        textConfig: {
          content: cue.sublabel ? `${cue.label}\n${cue.sublabel}` : cue.label,
          fontFamily: 'Inter, "Helvetica Neue", Arial, sans-serif',
          fontSize: Math.max(13, Math.round(width * 0.012)),
          fontWeight: 600,
          lineHeight: 1.42,
          letterSpacing: 1.3,
          align: 'left',
          revealMode: 'none',
          backgroundPadding: 14,
        },
        tracks: [
          fadeInOutTrack(
            `dino-graphic-fade-${cue.id}`,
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
  // "THE DAY THE DINOSAURS LOST THE EARTH" + subtitle "A MOTION STUDIO DOCUMENTARY"
  if (spec.sequenceNumber === DINOSAURS_LOST_EARTH_SEQUENCE_COUNT) {
    layers.push(
      makeEditorialLayer({
        id: 'dinosaurs-lost-earth-end-title',
        name: 'Final Title · THE DAY THE DINOSAURS LOST THE EARTH',
        kind: 'text',
        x: width / 2,
        y: Math.round(height * 0.21),
        width: Math.round(width * 0.9),
        height: Math.round(height * 0.14),
        zIndex: 20,
        startMs: 21500,
        endMs: durationMs,
        color: '#f8fafc',
        shadow: {
          ...createDefaultShadow(true),
          color: 'rgba(4, 8, 18, 0.94)',
          blur: 24,
          offsetY: 4,
        },
        textConfig: {
          content: 'THE DAY THE DINOSAURS LOST THE EARTH',
          fontFamily: 'Georgia, "Times New Roman", serif',
          fontSize: Math.round(width * 0.036),
          fontWeight: 700,
          lineHeight: 1.12,
          letterSpacing: Math.round(width * 0.0052),
          align: 'center',
          revealMode: 'none',
          uppercase: true,
        },
        tracks: [fadeInTrack('dino-end-title-in', 21500, 23400, 1)],
      }),
      makeEditorialLayer({
        id: 'dinosaurs-lost-earth-end-subtitle',
        name: 'Final Subtitle · A MOTION STUDIO DOCUMENTARY',
        kind: 'text',
        x: width / 2,
        y: Math.round(height * 0.305),
        width: Math.round(width * 0.62),
        height: Math.round(height * 0.06),
        zIndex: 21,
        startMs: 22600,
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
          fontSize: Math.max(14, Math.round(width * 0.0145)),
          fontWeight: 500,
          lineHeight: 1.2,
          letterSpacing: Math.round(width * 0.0048),
          align: 'center',
          revealMode: 'none',
          uppercase: true,
        },
        tracks: [fadeInTrack('dino-end-subtitle-in', 22600, 24400, 0.92)],
      }),
    );
  }

  return {
    id: `scene-dinosaurs-lost-earth-0${spec.sequenceNumber}`,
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

export function createDinosaursLostEarthMotionProject(
  options: FlagshipShowcaseBuildOptions = {},
): MotionProject {
  const width = options.width ?? 1280;
  const height = options.height ?? 720;
  const fps: MotionFps = options.fps === 30 || options.fps === 60 ? options.fps : 24;
  const now = new Date().toISOString();

  return {
    schemaVersion: 1,
    id: options.projectId ?? DINOSAURS_LOST_EARTH_PROJECT_ID,
    title: 'THE DAY THE DINOSAURS LOST THE EARTH',
    aspectRatio: '16:9',
    width,
    height,
    fps,
    assets: buildDocumentaryAudioAssets(now),
    audioTracks: buildDocumentaryAudioTracks(),
    scenes: DINOSAURS_LOST_EARTH_SEQUENCE_SPECS.map(spec => buildDocumentarySequenceScene(spec, width, height)),
    createdAt: now,
    updatedAt: now,
    revision: 1,
  };
}

export function ensureDinosaursLostEarthIntegrity(project: MotionProject): MotionProject {
  if (!isDinosaursLostEarthProject(project)) return project;
  const canonical = createDinosaursLostEarthMotionProject({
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

export const DINOSAURS_LOST_EARTH_FLAGSHIP_DIRECTOR: FlagshipShowcaseDirector = {
  storyId: DINOSAURS_LOST_EARTH_STORY_ID,
  meta: {
    storyId: DINOSAURS_LOST_EARTH_STORY_ID,
    showcaseId: DINOSAURS_LOST_EARTH_PROJECT_ID,
    featured: true,
    eyebrow: '3D SCIENCE DOCUMENTARY · 4:00',
    title: 'THE DAY THE DINOSAURS LOST THE EARTH',
    summary:
      'A 4-minute BBC Earth-style 3D scientific documentary investigating the Chicxulub asteroid impact (~66 Ma) and the Cretaceous–Paleogene mass extinction, tracing the physical chain from impact and peak-ring excavation to global cooling, avian dinosaur survival, offshore drilling evidence, and ecological recovery.',
    visualStyle: 'Photorealistic 3D Natural-History Documentary · Multi-Mode Scientific Visuals',
    formatLabel: '16:9 Widescreen · 240s · 24fps',
    capabilities: [
      '8 × 30s Documentary Sequences',
      'Articulated 3D Cretaceous Fauna',
      'Chicxulub Peak-Ring & K–Pg Lab',
      'Authoritative Narration & Score',
    ],
    previewTimeMs: 14000,
    supportsPortraitVariant: false,
  },
  buildProject: createDinosaursLostEarthMotionProject,
};

registerFlagshipShowcaseDirector(DINOSAURS_LOST_EARTH_FLAGSHIP_DIRECTOR);
