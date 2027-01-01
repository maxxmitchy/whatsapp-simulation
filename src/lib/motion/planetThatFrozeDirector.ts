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
  PLANET_THAT_FROZE_SEQUENCE_COUNT,
  PLANET_THAT_FROZE_SEQUENCE_DURATION_SEC,
  PLANET_THAT_FROZE_TOTAL_DURATION_MS,
} from './planetThatFrozeScene';

export const PLANET_THAT_FROZE_PROJECT_ID = 'the-planet-that-froze-documentary';
export const PLANET_THAT_FROZE_STORY_ID = 'the-planet-that-froze';

export const PLANET_THAT_FROZE_AUDIO_URLS = {
  score: '/assets/motion/showcases/planet-that-froze/score-snowball-documentary.mp3',
  sfx: '/assets/motion/showcases/planet-that-froze/sfx-snowball-ambience.mp3',
  vo01: '/assets/motion/showcases/planet-that-froze/vo-seq-01.mp3',
  vo02: '/assets/motion/showcases/planet-that-froze/vo-seq-02.mp3',
  vo03: '/assets/motion/showcases/planet-that-froze/vo-seq-03.mp3',
  vo04: '/assets/motion/showcases/planet-that-froze/vo-seq-04.mp3',
  vo05: '/assets/motion/showcases/planet-that-froze/vo-seq-05.mp3',
  vo06: '/assets/motion/showcases/planet-that-froze/vo-seq-06.mp3',
  vo07: '/assets/motion/showcases/planet-that-froze/vo-seq-07.mp3',
  vo08: '/assets/motion/showcases/planet-that-froze/vo-seq-08.mp3',
} as const;

export interface SnowballGraphicCue {
  id: string;
  label: string;
  sublabel?: string;
  startMs: number;
  endMs: number;
  position: 'top-left' | 'bottom-left';
}

export interface SnowballDocumentarySequenceSpec {
  sequenceNumber: number;
  id: string;
  title: string;
  durationSec: number;
  startSec: number;
  endSec: number;
  visualModes: readonly ('3d-reconstruction' | 'scientific-explanation' | 'geological-evidence')[];
  narration: {
    audioUrl: string;
    assetId: string;
    fileBytes: number;
    offsetInSequenceMs: number;
    durationMs: number;
    text: string;
  };
  graphics: readonly SnowballGraphicCue[];
}

export const PLANET_THAT_FROZE_SEQUENCE_SPECS: readonly SnowballDocumentarySequenceSpec[] = [
  {
    sequenceNumber: 1,
    id: 'snowball-seq-01',
    title: 'Sequence 01 · Before the Freeze',
    durationSec: 30,
    startSec: 0,
    endSec: 30,
    visualModes: ['3d-reconstruction', 'scientific-explanation'],
    narration: {
      audioUrl: PLANET_THAT_FROZE_AUDIO_URLS.vo01,
      assetId: 'asset-snowball-vo-01',
      fileBytes: 634506,
      offsetInSequenceMs: 1200,
      durationMs: 26410,
      text: 'Long before the dinosaurs, before the rise of complex animals, Earth experienced one of the most extraordinary climate transformations in its history. Hundreds of millions of years ago, during the Neoproterozoic Era, the planet entered a period of extreme glaciation. Some scientists believe that ice reached almost every corner of the world. Seven hundred and fifty million years ago, landmasses gathered as Rodinia.',
    },
    graphics: [
      {
        id: 'sb01-era',
        label: 'NEOPROTEROZOIC ERA · ~750 MILLION YEARS AGO',
        sublabel: 'BARREN VOLCANIC CONTINENTS & ANCIENT PROTEROZOIC OCEANS',
        startMs: 1800,
        endMs: 14000,
        position: 'top-left',
      },
      {
        id: 'sb01-rodinia',
        label: 'SUPERCONTINENT RODINIA · LOW-LATITUDE ASSEMBLY',
        sublabel: 'PALEOGEOGRAPHIC RECONSTRUCTION PRIOR TO CRYOGENIAN GLACIATION',
        startMs: 19600,
        endMs: 28600,
        position: 'bottom-left',
      },
    ],
  },
  {
    sequenceNumber: 2,
    id: 'snowball-seq-02',
    title: 'Sequence 02 · The Planet Begins to Cool',
    durationSec: 30,
    startSec: 30,
    endSec: 60,
    visualModes: ['scientific-explanation', '3d-reconstruction'],
    narration: {
      audioUrl: PLANET_THAT_FROZE_AUDIO_URLS.vo02,
      assetId: 'asset-snowball-vo-02',
      fileBytes: 634506,
      offsetInSequenceMs: 1200,
      durationMs: 26410,
      text: "The arrangement of Earth's continents was changing. Geological processes altered the movement of carbon between the atmosphere, oceans and rocks. As greenhouse conditions weakened, temperatures fell. Ice began advancing into regions that had once been much warmer. Changing geography, intense tropical rock weathering and greenhouse gas drawdown likely worked together, though researchers continue investigating their exact balance.",
    },
    graphics: [
      {
        id: 'sb02-rift',
        label: 'RODINIA CONTINENTAL BREAKUP · ~750 – 720 Ma',
        sublabel: 'LOW-LATITUDE RIFTING EXPOSED FRESH ROCK TO TROPICAL RAINFALL',
        startMs: 1600,
        endMs: 11200,
        position: 'top-left',
      },
      {
        id: 'sb02-weathering',
        label: 'CHEMICAL WEATHERING & CO₂ DRAWDOWN',
        sublabel: 'MULTIPLE PROPOSED DRIVERS · EXACT BALANCE ACTIVELY RESEARCHED',
        startMs: 13200,
        endMs: 28400,
        position: 'bottom-left',
      },
    ],
  },
  {
    sequenceNumber: 3,
    id: 'snowball-seq-03',
    title: 'Sequence 03 · The Freezing Accelerates',
    durationSec: 30,
    startSec: 60,
    endSec: 90,
    visualModes: ['scientific-explanation', '3d-reconstruction'],
    narration: {
      audioUrl: PLANET_THAT_FROZE_AUDIO_URLS.vo03,
      assetId: 'asset-snowball-vo-03',
      fileBytes: 630117,
      offsetInSequenceMs: 1200,
      durationMs: 26227,
      text: 'Then a powerful feedback began to amplify the cooling. Ice reflects much more sunlight than dark ocean water or exposed land. As the planet became whiter, it absorbed less solar energy. More cooling produced more ice, and more ice produced further cooling. Two major Cryogenian glaciations, the Sturtian and Marinoan, pushed ice toward equatorial latitudes.',
    },
    graphics: [
      {
        id: 'sb03-albedo',
        label: 'ICE-ALBEDO FEEDBACK · SOLAR REFLECTION AMPLIFICATION',
        sublabel: 'BRIGHT ICE REFLECTS SUNLIGHT · DARK OCEAN ABSORBS HEAT',
        startMs: 1600,
        endMs: 15800,
        position: 'top-left',
      },
      {
        id: 'sb03-cryogenian',
        label: 'CRYOGENIAN PERIOD · ~717 – 635 Ma',
        sublabel: 'STURTIAN (~717–660 Ma) & MARINOAN (ENDING ~635 Ma) GLACIATIONS',
        startMs: 17200,
        endMs: 28400,
        position: 'bottom-left',
      },
    ],
  },
  {
    sequenceNumber: 4,
    id: 'snowball-seq-04',
    title: 'Sequence 04 · A World Trapped in Ice',
    durationSec: 30,
    startSec: 90,
    endSec: 120,
    visualModes: ['scientific-explanation', '3d-reconstruction'],
    narration: {
      audioUrl: PLANET_THAT_FROZE_AUDIO_URLS.vo04,
      assetId: 'asset-snowball-vo-04',
      fileBytes: 629490,
      offsetInSequenceMs: 1200,
      durationMs: 26201,
      text: 'At its most extreme, the Snowball Earth hypothesis imagines a planet almost completely encased in ice. But scientists still debate how much open water remained. Some models propose a nearly sealed ocean, while others allow regions where liquid water could persist. Between the hard snowball and slushball models, the true extent of open ocean remains actively investigated.',
    },
    graphics: [
      {
        id: 'sb04-hard',
        label: 'HARD SNOWBALL MODEL · NEAR-GLOBAL ICE COVER',
        sublabel: 'SCIENTIFIC HYPOTHESIS OF EXTREME LOW-LATITUDE GLACIATION',
        startMs: 1500,
        endMs: 9600,
        position: 'top-left',
      },
      {
        id: 'sb04-debate',
        label: 'SCIENTIFIC DEBATE · HARD SNOWBALL VS. SLUSHBALL',
        sublabel: 'PERSISTENT OPEN WATER OR THIN SEA-ICE ZONES REMAIN DEBATED',
        startMs: 10800,
        endMs: 28200,
        position: 'bottom-left',
      },
    ],
  },
  {
    sequenceNumber: 5,
    id: 'snowball-seq-05',
    title: 'Sequence 05 · Life Beneath the Ice',
    durationSec: 30,
    startSec: 120,
    endSec: 150,
    visualModes: ['3d-reconstruction'],
    narration: {
      audioUrl: PLANET_THAT_FROZE_AUDIO_URLS.vo05,
      assetId: 'asset-snowball-vo-05',
      fileBytes: 634506,
      offsetInSequenceMs: 1200,
      durationMs: 26410,
      text: 'Even under extreme conditions, life may have found refuges. Microorganisms could have persisted in sheltered aquatic environments, beneath ice or around hydrothermal systems. The precise distribution of these refuges remains uncertain, but the story of Snowball Earth is also a story of survival. Resilient single-celled algae, bacteria and ancient microbes endured across isolated pockets of liquid water.',
    },
    graphics: [
      {
        id: 'sb05-thinice',
        label: 'SUBGLACIAL MICROBIAL REFUGES · THIN-ICE LEADS',
        sublabel: 'SINGLE-CELLED ALGAE, CYANOBACTERIA & MICROBIAL MATS',
        startMs: 1800,
        endMs: 14200,
        position: 'top-left',
      },
      {
        id: 'sb05-vents',
        label: 'DEEP-OCEAN HYDROTHERMAL VENT ECOSYSTEMS',
        sublabel: 'CHEMOSYNTHETIC MICROBES · REFUGE DISTRIBUTION REMAINS UNCERTAIN',
        startMs: 16200,
        endMs: 28400,
        position: 'bottom-left',
      },
    ],
  },
  {
    sequenceNumber: 6,
    id: 'snowball-seq-06',
    title: 'Sequence 06 · The Planet Begins to Thaw',
    durationSec: 30,
    startSec: 150,
    endSec: 180,
    visualModes: ['3d-reconstruction', 'scientific-explanation'],
    narration: {
      audioUrl: PLANET_THAT_FROZE_AUDIO_URLS.vo06,
      assetId: 'asset-snowball-vo-06',
      fileBytes: 634506,
      offsetInSequenceMs: 1200,
      durationMs: 26410,
      text: 'Volcanoes did not stop erupting beneath the frozen world. Over immense periods, volcanic activity continued releasing carbon dioxide. With some major carbon-removal processes greatly reduced, greenhouse gases could accumulate. Eventually, warming may have pushed the planet towards a dramatic thaw. It was this gradual atmospheric greenhouse buildup, not volcanic heat itself, that finally tipped the global climate.',
    },
    graphics: [
      {
        id: 'sb06-volcano',
        label: 'SUBAERIAL VOLCANIC CO₂ OUTGASSING',
        sublabel: 'WEATHERING CARBON SINKS SUPPRESSED UNDER ICE COVER',
        startMs: 1800,
        endMs: 14800,
        position: 'top-left',
      },
      {
        id: 'sb06-greenhouse',
        label: 'GREENHOUSE ACCUMULATION & EARLY LOW-LATITUDE MELT',
        sublabel: 'ATMOSPHERIC WARMING — NOT DIRECT LAVA HEAT — DROVE DEGLACIATION',
        startMs: 16200,
        endMs: 28400,
        position: 'bottom-left',
      },
    ],
  },
  {
    sequenceNumber: 7,
    id: 'snowball-seq-07',
    title: 'Sequence 07 · The Great Thaw',
    durationSec: 30,
    startSec: 180,
    endSec: 210,
    visualModes: ['3d-reconstruction', 'geological-evidence'],
    narration: {
      audioUrl: PLANET_THAT_FROZE_AUDIO_URLS.vo07,
      assetId: 'asset-snowball-vo-07',
      fileBytes: 634506,
      offsetInSequenceMs: 1200,
      durationMs: 26410,
      text: 'As the ice retreated, the planet entered a radically different climate state. The melting transformed landscapes and oceans. In many places, distinctive carbonate rocks formed above glacial deposits, preserving an extraordinary geological record of the transition. Scientists read these cap carbonates above ancient glacial till as direct field evidence of intense post-glacial warming and rapid rock weathering.',
    },
    graphics: [
      {
        id: 'sb07-thaw',
        label: 'RAPID DEGLACIATION · ICE FRACTURE & MELTWATER SURGE',
        sublabel: 'TRANSITION TO AN OPEN, HIGH-ALKALINITY POST-GLACIAL OCEAN',
        startMs: 1600,
        endMs: 14600,
        position: 'top-left',
      },
      {
        id: 'sb07-capcarb',
        label: 'DIRECT FIELD EVIDENCE · CAP CARBONATES OVER GLACIAL DIAMICTITE',
        sublabel: '~635 Ma MARINOAN CONTACT RECORDING EXTREME POST-GLACIAL WARMING',
        startMs: 22200,
        endMs: 29000,
        position: 'bottom-left',
      },
    ],
  },
  {
    sequenceNumber: 8,
    id: 'snowball-seq-08',
    title: 'Sequence 08 · Life After the Ice',
    durationSec: 30,
    startSec: 210,
    endSec: 240,
    visualModes: ['3d-reconstruction'],
    narration: {
      audioUrl: PLANET_THAT_FROZE_AUDIO_URLS.vo08,
      assetId: 'asset-snowball-vo-08',
      fileBytes: 500341,
      offsetInSequenceMs: 1100,
      durationMs: 20820,
      text: 'Earth had emerged from one of its most extreme climatic episodes. In the geological periods that followed, complex multicellular organisms became increasingly prominent. The connection between global glaciation and the later diversification of animal life remains an important scientific question. The frozen planet had left a lasting mark on the history of life.',
    },
    graphics: [
      {
        id: 'sb08-ediacaran',
        label: 'EDIACARAN PERIOD · ~635 – 539 Ma',
        sublabel: 'SOFT-BODIED MULTICELLULAR LIFE · LINKS TO GLACIATION ACTIVELY STUDIED',
        startMs: 1800,
        endMs: 14800,
        position: 'top-left',
      },
    ],
  },
] as const;

export function isPlanetThatFrozeProject(project: MotionProject | null | undefined): boolean {
  if (!project) return false;
  return (
    project.id === PLANET_THAT_FROZE_PROJECT_ID ||
    project.title.trim().toUpperCase() === 'THE PLANET THAT FROZE'
  );
}

function buildDocumentaryAudioAssets(createdAt: string): MotionAsset[] {
  const entries = [
    {
      id: 'asset-snowball-score',
      name: 'The Planet That Froze — Atmospheric Documentary Score (240s)',
      url: PLANET_THAT_FROZE_AUDIO_URLS.score,
      size: 3841088,
    },
    {
      id: 'asset-snowball-sfx',
      name: 'The Planet That Froze — Glacial, Ocean, Volcanic & Thaw Soundscape (240s)',
      url: PLANET_THAT_FROZE_AUDIO_URLS.sfx,
      size: 3841088,
    },
    ...PLANET_THAT_FROZE_SEQUENCE_SPECS.map(spec => ({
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
      id: 'track-snowball-score',
      assetId: 'asset-snowball-score',
      name: 'Atmospheric Documentary Score',
      role: 'music',
      src: PLANET_THAT_FROZE_AUDIO_URLS.score,
      startMs: 0,
      durationMs: PLANET_THAT_FROZE_TOTAL_DURATION_MS,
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
      id: 'track-snowball-sfx',
      assetId: 'asset-snowball-sfx',
      name: 'Glacial, Subglacial, Volcanic & Thaw Ambience',
      role: 'sfx',
      src: PLANET_THAT_FROZE_AUDIO_URLS.sfx,
      startMs: 0,
      durationMs: PLANET_THAT_FROZE_TOTAL_DURATION_MS,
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

  for (const spec of PLANET_THAT_FROZE_SEQUENCE_SPECS) {
    const seqStartMs = spec.startSec * 1000;
    tracks.push({
      id: `track-snowball-vo-0${spec.sequenceNumber}`,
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
  spec: SnowballDocumentarySequenceSpec,
  width: number,
  height: number,
): MotionScene {
  const durationMs = PLANET_THAT_FROZE_SEQUENCE_DURATION_SEC * 1000; // 30,000ms
  const layers: MotionLayer[] = [
    makeEditorialLayer({
      id: `snowball-stage-seq-0${spec.sequenceNumber}`,
      name: `3D Documentary Stage · ${spec.title}`,
      kind: 'object-3d',
      x: width / 2,
      y: height / 2,
      width,
      height,
      zIndex: 1,
      startMs: 0,
      endMs: durationMs,
      color: '#1b5a82',
      threeConfig: {
        primitive: 'planet-that-froze',
        lightingPreset: 'architectural-daylight',
        accentColor: '#38bdf8',
        animationSeed: spec.sequenceNumber - 1,
        spinSpeed: 0,
        postProcessing: {
          bloom: {
            enabled: true,
            strength: 0.05,
            radius: 0.22,
            threshold: 0.97,
          },
          colorGrade: {
            contrast: 1.04,
            saturation: 1.01,
            warmth: 0.0,
            vignette: 0.16,
          },
        },
      },
    }),
  ];

  // Clean BBC Earth / National Geographic post-production scientific graphics
  for (const cue of spec.graphics) {
    const isTop = cue.position === 'top-left';
    const boxW = Math.round(width * 0.49);
    const boxH = Math.round(height * 0.1);
    layers.push(
      makeEditorialLayer({
        id: `snowball-graphic-${cue.id}`,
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
        backgroundColor: 'rgba(7, 17, 30, 0.68)',
        borderRadius: 6,
        shadow: {
          ...createDefaultShadow(true),
          color: 'rgba(3, 8, 16, 0.85)',
          blur: 14,
          offsetY: 2,
        },
        textConfig: {
          content: cue.sublabel ? `${cue.label}\n${cue.sublabel}` : cue.label,
          fontFamily: 'Inter, "Helvetica Neue", Arial, sans-serif',
          fontSize: Math.max(13, Math.round(width * 0.0118)),
          fontWeight: 600,
          lineHeight: 1.42,
          letterSpacing: 1.3,
          align: 'left',
          revealMode: 'none',
          backgroundPadding: 14,
        },
        tracks: [
          fadeInOutTrack(
            `snowball-graphic-fade-${cue.id}`,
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

  // Final screen title in Sequence 08 (03:52.0 – 04:00.0):
  // "THE PLANET THAT FROZE" + subtitle "A MOTION STUDIO DOCUMENTARY"
  if (spec.sequenceNumber === PLANET_THAT_FROZE_SEQUENCE_COUNT) {
    layers.push(
      makeEditorialLayer({
        id: 'planet-that-froze-end-title',
        name: 'Final Title · THE PLANET THAT FROZE',
        kind: 'text',
        x: width / 2,
        y: Math.round(height * 0.21),
        width: Math.round(width * 0.88),
        height: Math.round(height * 0.14),
        zIndex: 20,
        startMs: 22000,
        endMs: durationMs,
        color: '#f8fafc',
        shadow: {
          ...createDefaultShadow(true),
          color: 'rgba(4, 8, 18, 0.94)',
          blur: 24,
          offsetY: 4,
        },
        textConfig: {
          content: 'THE PLANET THAT FROZE',
          fontFamily: 'Georgia, "Times New Roman", serif',
          fontSize: Math.round(width * 0.044),
          fontWeight: 700,
          lineHeight: 1.12,
          letterSpacing: Math.round(width * 0.0068),
          align: 'center',
          revealMode: 'none',
          uppercase: true,
        },
        tracks: [fadeInTrack('snowball-end-title-in', 22000, 23800, 1)],
      }),
      makeEditorialLayer({
        id: 'planet-that-froze-end-subtitle',
        name: 'Final Subtitle · A MOTION STUDIO DOCUMENTARY',
        kind: 'text',
        x: width / 2,
        y: Math.round(height * 0.31),
        width: Math.round(width * 0.62),
        height: Math.round(height * 0.06),
        zIndex: 21,
        startMs: 23000,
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
        tracks: [fadeInTrack('snowball-end-subtitle-in', 23000, 24800, 0.92)],
      }),
    );
  }

  return {
    id: `scene-planet-that-froze-0${spec.sequenceNumber}`,
    name: spec.title,
    durationMs,
    background: {
      kind: 'solid',
      color: '#061423',
    },
    camera: createDefaultCamera(),
    transition: spec.sequenceNumber === 1 ? 'fade' : 'crossfade',
    transitionDurationMs: spec.sequenceNumber === 1 ? 650 : 420,
    layers,
  };
}

export function createPlanetThatFrozeMotionProject(
  options: FlagshipShowcaseBuildOptions = {},
): MotionProject {
  const width = options.width ?? 1280;
  const height = options.height ?? 720;
  const fps: MotionFps = options.fps === 30 || options.fps === 60 ? options.fps : 24;
  const now = new Date().toISOString();

  return {
    schemaVersion: 1,
    id: options.projectId ?? PLANET_THAT_FROZE_PROJECT_ID,
    title: 'THE PLANET THAT FROZE',
    aspectRatio: '16:9',
    width,
    height,
    fps,
    assets: buildDocumentaryAudioAssets(now),
    audioTracks: buildDocumentaryAudioTracks(),
    scenes: PLANET_THAT_FROZE_SEQUENCE_SPECS.map(spec => buildDocumentarySequenceScene(spec, width, height)),
    createdAt: now,
    updatedAt: now,
    revision: 1,
  };
}

export function ensurePlanetThatFrozeIntegrity(project: MotionProject): MotionProject {
  if (!isPlanetThatFrozeProject(project)) return project;
  const canonical = createPlanetThatFrozeMotionProject({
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

export const PLANET_THAT_FROZE_FLAGSHIP_DIRECTOR: FlagshipShowcaseDirector = {
  storyId: PLANET_THAT_FROZE_STORY_ID,
  meta: {
    storyId: PLANET_THAT_FROZE_STORY_ID,
    showcaseId: PLANET_THAT_FROZE_PROJECT_ID,
    featured: true,
    eyebrow: '3D SCIENCE DOCUMENTARY · 4:00',
    title: 'THE PLANET THAT FROZE',
    summary:
      'A 4-minute BBC Earth-style 3D scientific documentary exploring the Neoproterozoic Cryogenian glaciations (~717–635 Ma), tracing Rodinia breakup, ice-albedo feedback, the hard Snowball vs. slushball debate, subglacial microbial refuges, volcanic CO₂ escape, the signature surface-to-ocean Great Thaw, cap carbonate geology, and Ediacaran multicellular life.',
    visualStyle: 'Photorealistic 3D Paleoclimate Documentary · Glacial, Subglacial & Planetary Visuals',
    formatLabel: '16:9 Widescreen · 240s · 24fps',
    capabilities: [
      '8 × 30s Documentary Sequences',
      'Rodinia & Ice-Albedo 3D Globe',
      'Signature Great Thaw Ocean Dive',
      'Cap Carbonate & Ediacaran Sea',
    ],
    previewTimeMs: 185000,
    supportsPortraitVariant: false,
  },
  buildProject: createPlanetThatFrozeMotionProject,
};

registerFlagshipShowcaseDirector(PLANET_THAT_FROZE_FLAGSHIP_DIRECTOR);
