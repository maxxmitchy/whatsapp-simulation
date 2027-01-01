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
  TITANIC_SANK_SEQUENCE_COUNT,
  TITANIC_SANK_SEQUENCE_DURATION_SEC,
  TITANIC_SANK_TOTAL_DURATION_MS,
} from './titanicSankScene';

export const TITANIC_SANK_PROJECT_ID = 'the-night-the-titanic-sank-documentary';
export const TITANIC_SANK_STORY_ID = 'the-night-the-titanic-sank';

export const TITANIC_SANK_AUDIO_URLS = {
  score: '/assets/motion/showcases/titanic-sank/score-titanic-sank.mp3',
  sfx: '/assets/motion/showcases/titanic-sank/sfx-titanic-ambience.mp3',
  vo01: '/assets/motion/showcases/titanic-sank/vo-seq-01.mp3',
  vo02: '/assets/motion/showcases/titanic-sank/vo-seq-02.mp3',
  vo03: '/assets/motion/showcases/titanic-sank/vo-seq-03.mp3',
  vo04: '/assets/motion/showcases/titanic-sank/vo-seq-04.mp3',
  vo05: '/assets/motion/showcases/titanic-sank/vo-seq-05.mp3',
  vo06: '/assets/motion/showcases/titanic-sank/vo-seq-06.mp3',
  vo07: '/assets/motion/showcases/titanic-sank/vo-seq-07.mp3',
  vo08: '/assets/motion/showcases/titanic-sank/vo-seq-08.mp3',
} as const;

export interface TitanicSankGraphicCue {
  id: string;
  label: string;
  sublabel?: string;
  startMs: number;
  endMs: number;
  position: 'top-left' | 'bottom-left';
}

export interface TitanicSankSequenceSpec {
  sequenceNumber: number;
  id: string;
  title: string;
  durationSec: number;
  startSec: number;
  endSec: number;
  visualModes: readonly ('3d-maritime' | 'shipyard-engineering' | 'interior-architecture' | 'voyage-cartography' | 'hull-cutaway' | 'deep-ocean-wreck')[];
  narration: {
    audioUrl: string;
    assetId: string;
    fileBytes: number;
    offsetInSequenceMs: number;
    durationMs: number;
    text: string;
  };
  graphics: readonly TitanicSankGraphicCue[];
}

export const TITANIC_SANK_SEQUENCE_SPECS: readonly TitanicSankSequenceSpec[] = [
  {
    sequenceNumber: 1,
    id: 'ts-seq-01',
    title: 'Sequence 01 · The Greatest Ship of Her Time',
    durationSec: 30,
    startSec: 0,
    endSec: 30,
    visualModes: ['3d-maritime', 'interior-architecture'],
    narration: {
      audioUrl: TITANIC_SANK_AUDIO_URLS.vo01,
      assetId: 'asset-ts-vo-01',
      fileBytes: 658956,
      offsetInSequenceMs: 700,
      durationMs: 27429,
      text: 'She was one of the greatest engineering achievements of her age. Built in Belfast for the White Star Line, the RMS Titanic represented a new era of maritime ambition, extraordinary scale and luxury. Thousands of workers had helped bring her into existence. In April 1912, she began a voyage that would make her name unforgettable.',
    },
    graphics: [
      {
        id: 'ts01-specs',
        label: 'RMS TITANIC · OLYMPIC-CLASS OCEAN LINER',
        sublabel: '269.1 M LENGTH (882.5 FT) · 46,328 GROSS TONS · WHITE STAR LINE',
        startMs: 3200,
        endMs: 13200,
        position: 'top-left',
      },
      {
        id: 'ts01-staircase',
        label: 'FIRST-CLASS GRAND STAIRCASE · ENGLISH OAK & GLASS DOME',
        sublabel: 'APRIL 1912 · MAIDEN VOYAGE ACROSS THE NORTH ATLANTIC',
        startMs: 17200,
        endMs: 23000,
        position: 'bottom-left',
      },
    ],
  },
  {
    sequenceNumber: 2,
    id: 'ts-seq-02',
    title: 'Sequence 02 · Building a Maritime Giant',
    durationSec: 30,
    startSec: 30,
    endSec: 60,
    visualModes: ['shipyard-engineering', '3d-maritime'],
    narration: {
      audioUrl: TITANIC_SANK_AUDIO_URLS.vo02,
      assetId: 'asset-ts-vo-02',
      fileBytes: 660837,
      offsetInSequenceMs: 650,
      durationMs: 27507,
      text: "In Belfast, Harland and Wolff undertook an extraordinary engineering project. Titanic's construction required immense steel structures, complex machinery and the work of thousands of skilled labourers. Her hull, engines and passenger spaces came together through years of design and craftsmanship. She was not simply built to carry passengers. She was designed to represent the possibilities of modern ocean travel.",
    },
    graphics: [
      {
        id: 'ts02-belfast',
        label: 'HARLAND & WOLFF SHIPYARD · BELFAST, 1909–1912',
        sublabel: 'ARROL GANTRY · 3 MILLION STEEL RIVETS · TRIPLE-SCREW PROPULSION',
        startMs: 1800,
        endMs: 13800,
        position: 'top-left',
      },
      {
        id: 'ts02-launch-fitout',
        label: 'HULL LAUNCHED 31 MAY 1911 · FITTED OUT OVER 10 MONTHS',
        sublabel: 'MACHINERY, FUNNELS & INTERIORS COMPLETED PRIOR TO APRIL 1912 TRIALS',
        startMs: 16200,
        endMs: 28200,
        position: 'bottom-left',
      },
    ],
  },
  {
    sequenceNumber: 3,
    id: 'ts-seq-03',
    title: 'Sequence 03 · Life Aboard the Titanic',
    durationSec: 30,
    startSec: 60,
    endSec: 90,
    visualModes: ['interior-architecture', '3d-maritime'],
    narration: {
      audioUrl: TITANIC_SANK_AUDIO_URLS.vo03,
      assetId: 'asset-ts-vo-03',
      fileBytes: 653941,
      offsetInSequenceMs: 700,
      durationMs: 27220,
      text: 'On board, Titanic contained a world of its own. First-class passengers enjoyed elaborate interiors and luxurious accommodation. Second-class travellers experienced considerable comfort, while third-class passengers occupied simpler spaces. Beneath these visible worlds, engineers, stokers, stewards and countless other crew members kept the enormous vessel operating across the Atlantic.',
    },
    graphics: [
      {
        id: 'ts03-classes',
        label: 'THREE DISTINCT PASSENGER CLASSES · ~2,224 PEOPLE ABOARD',
        sublabel: 'FIRST, SECOND & THIRD-CLASS ACCOMMODATION ACROSS NINE DECKS',
        startMs: 1600,
        endMs: 11800,
        position: 'top-left',
      },
      {
        id: 'ts03-crew',
        label: 'BELOW DECKS · 29 SCOTCH BOILERS & ~885 CREW MEMBERS',
        sublabel: 'ENGINEERS, STOKERS, STEWARDS & BRIDGE OFFICERS',
        startMs: 13200,
        endMs: 21200,
        position: 'bottom-left',
      },
    ],
  },
  {
    sequenceNumber: 4,
    id: 'ts-seq-04',
    title: 'Sequence 04 · The Voyage into the Atlantic',
    durationSec: 30,
    startSec: 90,
    endSec: 120,
    visualModes: ['voyage-cartography', '3d-maritime'],
    narration: {
      audioUrl: TITANIC_SANK_AUDIO_URLS.vo04,
      assetId: 'asset-ts-vo-04',
      fileBytes: 658956,
      offsetInSequenceMs: 700,
      durationMs: 27429,
      text: 'On 10 April 1912, Titanic departed Southampton for New York. After calling at Cherbourg and Queenstown, she entered the Atlantic. The crossing was part of a thriving transatlantic shipping world, but the northern waters carried a familiar danger: ice. Messages warning of icebergs reached the ship during the voyage, reminding the crew of the risks that accompanied ocean travel.',
    },
    graphics: [
      {
        id: 'ts04-route',
        label: 'MAIDEN VOYAGE · 10–14 APRIL 1912',
        sublabel: 'SOUTHAMPTON → CHERBOURG → QUEENSTOWN (COBH) → NEW YORK',
        startMs: 1400,
        endMs: 15800,
        position: 'top-left',
      },
      {
        id: 'ts04-ice-warnings',
        label: 'NORTH ATLANTIC ICE WARNINGS · 14 APRIL 1912',
        sublabel: 'MARCONI WIRELESS REPORTS OF FIELD ICE & ICEBERGS AHEAD',
        startMs: 17400,
        endMs: 28600,
        position: 'bottom-left',
      },
    ],
  },
  {
    sequenceNumber: 5,
    id: 'ts-seq-05',
    title: 'Sequence 05 · The Collision',
    durationSec: 30,
    startSec: 120,
    endSec: 150,
    visualModes: ['3d-maritime', 'hull-cutaway'],
    narration: {
      audioUrl: TITANIC_SANK_AUDIO_URLS.vo05,
      assetId: 'asset-ts-vo-05',
      fileBytes: 570558,
      offsetInSequenceMs: 900,
      durationMs: 23745,
      text: "During the night of 14 April, Titanic struck an iceberg. The collision damaged sections of the starboard hull, allowing seawater to enter multiple forward compartments. Her watertight subdivision had been designed to limit flooding, but the damage exceeded the ship's capacity to remain afloat. As water spread through the compromised compartments, the bow began to settle.",
    },
    graphics: [
      {
        id: 'ts05-collision',
        label: '14 APRIL 1912 · 23:40 SHIP TIME · 41°43′N 49°56′W',
        sublabel: 'STARBOARD GLANCING CONTACT ALONG FORWARD SUBMERGED HULL PLATING',
        startMs: 1600,
        endMs: 10800,
        position: 'top-left',
      },
      {
        id: 'ts05-flooding',
        label: 'ENGINEERING ANALYSIS · PROGRESSIVE FLOODING',
        sublabel: '6 FORWARD COMPARTMENTS BREACHED · WATER SPILLING OVER E-DECK BULKHEADS',
        startMs: 12400,
        endMs: 28800,
        position: 'bottom-left',
      },
    ],
  },
  {
    sequenceNumber: 6,
    id: 'ts-seq-06',
    title: 'Sequence 06 · The Final Hours',
    durationSec: 30,
    startSec: 150,
    endSec: 180,
    visualModes: ['3d-maritime'],
    narration: {
      audioUrl: TITANIC_SANK_AUDIO_URLS.vo06,
      assetId: 'asset-ts-vo-06',
      fileBytes: 656449,
      offsetInSequenceMs: 700,
      durationMs: 27324,
      text: "As the ship's condition deteriorated, the crew began evacuating passengers. But the available lifeboats could accommodate only a fraction of those aboard. Distress messages were transmitted, and lifeboats entered the freezing darkness. The evacuation was confused and uneven, shaped by limited capacity, communication difficulties and the decisions made under extraordinary pressure. For many, rescue would not come.",
    },
    graphics: [
      {
        id: 'ts06-lifeboats',
        label: 'LIFEBOAT CAPACITY · 20 BOATS FOR ~1,178 PEOPLE',
        sublabel: 'APPROXIMATELY 2,224 PASSENGERS & CREW ABOARD · OUTDATED 1894 REGULATIONS',
        startMs: 2400,
        endMs: 14400,
        position: 'top-left',
      },
      {
        id: 'ts06-distress',
        label: 'MARCONI DISTRESS CALLS · CQD & SOS TRANSMITTED',
        sublabel: 'EVACUATION UNEVEN ACROSS CLASSES & BOAT DECK STATIONS',
        startMs: 16000,
        endMs: 28200,
        position: 'bottom-left',
      },
    ],
  },
  {
    sequenceNumber: 7,
    id: 'ts-seq-07',
    title: 'Sequence 07 · The Sinking and the Rescue',
    durationSec: 30,
    startSec: 180,
    endSec: 210,
    visualModes: ['3d-maritime'],
    narration: {
      audioUrl: TITANIC_SANK_AUDIO_URLS.vo07,
      assetId: 'asset-ts-vo-07',
      fileBytes: 658956,
      offsetInSequenceMs: 700,
      durationMs: 27429,
      text: 'Before dawn, Titanic disappeared beneath the Atlantic. The ship was lost, and thousands of lives were changed forever. In the darkness, survivors waited in lifeboats as the rescue ship Carpathia made its way to the scene. The disaster left a profound mark on the families, communities and nations connected to those aboard.',
    },
    graphics: [
      {
        id: 'ts07-sinking',
        label: '15 APRIL 1912 · 02:20 AM · LOSS OF RMS TITANIC',
        sublabel: 'STRUCTURAL SEPARATION OF HULL · MORE THAN 1,500 LIVES LOST',
        startMs: 2200,
        endMs: 18500,
        position: 'top-left',
      },
      {
        id: 'ts07-carpathia',
        label: 'RMS CARPATHIA RESCUE · DAWN, 15 APRIL 1912',
        sublabel: 'APPROXIMATELY 705 SURVIVORS RECOVERED FROM LIFEBOATS',
        startMs: 21200,
        endMs: 29000,
        position: 'bottom-left',
      },
    ],
  },
  {
    sequenceNumber: 8,
    id: 'ts-seq-08',
    title: 'Sequence 08 · The Legacy That Changed Maritime Safety',
    durationSec: 30,
    startSec: 210,
    endSec: 240,
    visualModes: ['deep-ocean-wreck'],
    narration: {
      audioUrl: TITANIC_SANK_AUDIO_URLS.vo08,
      assetId: 'asset-ts-vo-08',
      fileBytes: 656449,
      offsetInSequenceMs: 500,
      durationMs: 27324,
      text: 'The Titanic disaster forced the maritime world to confront serious failures in safety and preparedness. International reforms strengthened lifeboat requirements, emergency communications and ice surveillance. The International Convention for the Safety of Life at Sea followed in 1914. More than a century later, Titanic remains a powerful reminder that engineering excellence must always be matched by preparedness, sound decisions and respect for the sea.',
    },
    graphics: [
      {
        id: 'ts08-solas',
        label: 'MARITIME SAFETY REFORMS · SOLAS 1914 & ICE PATROL',
        sublabel: 'LIFEBOAT PARITY · 24-HOUR RADIO WATCH · NORTH ATLANTIC ICE SURVEILLANCE',
        startMs: 1200,
        endMs: 10000,
        position: 'top-left',
      },
      {
        id: 'ts08-wreck',
        label: 'RMS TITANIC WRECK · 3,800 METRES BENEATH THE NORTH ATLANTIC',
        sublabel: 'DISCOVERED 1 SEPTEMBER 1985 · WOODS HOLE & IFREMER EXPEDITION',
        startMs: 11800,
        endMs: 21000,
        position: 'bottom-left',
      },
    ],
  },
];

export function isTitanicSankProject(project: MotionProject | null | undefined): boolean {
  if (!project) return false;
  return (
    project.id === TITANIC_SANK_PROJECT_ID ||
    project.title.trim().toUpperCase() === 'THE NIGHT THE TITANIC SANK'
  );
}

function buildTitanicSankAudioAssets(createdAt: string): MotionAsset[] {
  const entries = [
    {
      id: 'asset-ts-score',
      name: 'The Night the Titanic Sank — Orchestral Historical Documentary Score (240s)',
      url: TITANIC_SANK_AUDIO_URLS.score,
      size: 3841088,
    },
    {
      id: 'asset-ts-sfx',
      name: 'The Night the Titanic Sank — Maritime Ocean, Shipyard & Abyssal Soundscape (240s)',
      url: TITANIC_SANK_AUDIO_URLS.sfx,
      size: 3841088,
    },
    ...TITANIC_SANK_SEQUENCE_SPECS.map(spec => ({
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

function buildTitanicSankAudioTracks(): MotionAudioTrack[] {
  const tracks: MotionAudioTrack[] = [
    {
      id: 'track-ts-score',
      assetId: 'asset-ts-score',
      name: 'Orchestral Maritime Documentary Score',
      role: 'music',
      src: TITANIC_SANK_AUDIO_URLS.score,
      startMs: 0,
      durationMs: TITANIC_SANK_TOTAL_DURATION_MS,
      trimStartMs: 0,
      volume: 0.48,
      muted: false,
      fadeInMs: 1800,
      fadeOutMs: 2800,
      ducking: {
        enabled: true,
        targetGain: 0.4,
        attackMs: 240,
        releaseMs: 650,
      },
    },
    {
      id: 'track-ts-sfx',
      assetId: 'asset-ts-sfx',
      name: 'North Atlantic Ocean, Shipyard & Maritime Soundscape',
      role: 'sfx',
      src: TITANIC_SANK_AUDIO_URLS.sfx,
      startMs: 0,
      durationMs: TITANIC_SANK_TOTAL_DURATION_MS,
      trimStartMs: 0,
      volume: 0.44,
      muted: false,
      fadeInMs: 1400,
      fadeOutMs: 2400,
      ducking: {
        enabled: true,
        targetGain: 0.52,
        attackMs: 220,
        releaseMs: 520,
      },
    },
  ];

  for (const spec of TITANIC_SANK_SEQUENCE_SPECS) {
    const seqStartMs = spec.startSec * 1000;
    tracks.push({
      id: `track-ts-vo-0${spec.sequenceNumber}`,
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

function buildTitanicSankSequenceScene(
  spec: TitanicSankSequenceSpec,
  width: number,
  height: number,
): MotionScene {
  const durationMs = TITANIC_SANK_SEQUENCE_DURATION_SEC * 1000; // 30,000 ms
  const layers: MotionLayer[] = [
    makeEditorialLayer({
      id: `ts-stage-seq-0${spec.sequenceNumber}`,
      name: `3D Maritime Stage · ${spec.title}`,
      kind: 'object-3d',
      x: width / 2,
      y: height / 2,
      width,
      height,
      zIndex: 1,
      startMs: 0,
      endMs: durationMs,
      color: '#c58e42',
      threeConfig: {
        primitive: 'titanic-sank',
        lightingPreset: 'studio',
        accentColor: '#d9b56c',
        animationSeed: spec.sequenceNumber - 1,
        spinSpeed: 0,
        postProcessing: {
          bloom: {
            enabled: true,
            strength: 0.06,
            radius: 0.24,
            threshold: 0.96,
          },
          colorGrade: {
            contrast: 1.04,
            saturation: 1.02,
            warmth: spec.sequenceNumber <= 3 ? 0.04 : -0.02,
            vignette: 0.18,
          },
        },
      },
    }),
  ];

  // Clean BBC / National Geographic historical lower-thirds
  for (const cue of spec.graphics) {
    const isTop = cue.position === 'top-left';
    const boxW = Math.round(width * 0.58);
    const boxH = Math.round(height * 0.105);
    layers.push(
      makeEditorialLayer({
        id: `ts-graphic-${cue.id}`,
        name: `Graphic · ${cue.label}`,
        kind: 'text',
        x: Math.round(width * 0.042) + Math.round(boxW / 2),
        y: isTop ? Math.round(height * 0.088) : Math.round(height * 0.858),
        width: boxW,
        height: boxH,
        zIndex: 15,
        startMs: cue.startMs,
        endMs: cue.endMs,
        color: '#f4f0e6',
        backgroundColor: 'rgba(8, 14, 24, 0.78)',
        borderRadius: 6,
        shadow: {
          ...createDefaultShadow(true),
          color: 'rgba(4, 8, 14, 0.9)',
          blur: 14,
          offsetY: 2,
        },
        textConfig: {
          content: cue.sublabel ? `${cue.label}\n${cue.sublabel}` : cue.label,
          fontFamily: 'Inter, "Helvetica Neue", Arial, sans-serif',
          fontSize: Math.max(13, Math.round(width * 0.0112)),
          fontWeight: 600,
          lineHeight: 1.42,
          letterSpacing: 1.15,
          align: 'left',
          revealMode: 'none',
          backgroundPadding: 14,
        },
        tracks: [
          fadeInOutTrack(
            `ts-graphic-fade-${cue.id}`,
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

  // Final 3-line documentary title card in Sequence 08 (03:52.2 – 04:00.0):
  // Line 1: THE NIGHT THE TITANIC SANK
  // Line 2: AN ENGINEERING TRIUMPH. A HUMAN TRAGEDY. A LEGACY THAT CHANGED MARITIME SAFETY.
  // Line 3: A MOTION STUDIO DOCUMENTARY.
  if (spec.sequenceNumber === TITANIC_SANK_SEQUENCE_COUNT) {
    layers.push(
      makeEditorialLayer({
        id: 'titanic-sank-end-title',
        name: 'Final Title · THE NIGHT THE TITANIC SANK',
        kind: 'text',
        x: width / 2,
        y: Math.round(height * 0.135),
        width: Math.round(width * 0.92),
        height: Math.round(height * 0.115),
        zIndex: 20,
        startMs: 22200,
        endMs: durationMs,
        color: '#f8f4ec',
        shadow: {
          ...createDefaultShadow(true),
          color: 'rgba(3, 8, 16, 0.96)',
          blur: 24,
          offsetY: 4,
        },
        textConfig: {
          content: 'THE NIGHT THE TITANIC SANK',
          fontFamily: 'Georgia, "Times New Roman", serif',
          fontSize: Math.round(width * 0.036),
          fontWeight: 700,
          lineHeight: 1.12,
          letterSpacing: Math.round(width * 0.0042),
          align: 'center',
          revealMode: 'none',
          uppercase: true,
        },
        tracks: [fadeInTrack('ts-end-title-in', 22200, 23800, 1)],
      }),
      makeEditorialLayer({
        id: 'titanic-sank-end-subtitle',
        name: 'Final Subtitle · AN ENGINEERING TRIUMPH. A HUMAN TRAGEDY. A LEGACY THAT CHANGED MARITIME SAFETY.',
        kind: 'text',
        x: width / 2,
        y: Math.round(height * 0.218),
        width: Math.round(width * 0.94),
        height: Math.round(height * 0.064),
        zIndex: 21,
        startMs: 23100,
        endMs: durationMs,
        color: '#dfbe78',
        shadow: {
          ...createDefaultShadow(true),
          color: 'rgba(3, 8, 16, 0.94)',
          blur: 16,
          offsetY: 2,
        },
        textConfig: {
          content: 'AN ENGINEERING TRIUMPH. A HUMAN TRAGEDY. A LEGACY THAT CHANGED MARITIME SAFETY.',
          fontFamily: 'Inter, "Helvetica Neue", Arial, sans-serif',
          fontSize: Math.max(12, Math.round(width * 0.012)),
          fontWeight: 600,
          lineHeight: 1.24,
          letterSpacing: Math.round(width * 0.002),
          align: 'center',
          revealMode: 'none',
          uppercase: true,
        },
        tracks: [fadeInTrack('ts-end-subtitle-in', 23100, 24700, 0.96)],
      }),
      makeEditorialLayer({
        id: 'titanic-sank-end-credit',
        name: 'Final Credit · A MOTION STUDIO DOCUMENTARY.',
        kind: 'text',
        x: width / 2,
        y: Math.round(height * 0.282),
        width: Math.round(width * 0.62),
        height: Math.round(height * 0.052),
        zIndex: 22,
        startMs: 24000,
        endMs: durationMs,
        color: '#cde0ee',
        shadow: {
          ...createDefaultShadow(true),
          color: 'rgba(3, 8, 16, 0.92)',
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
        tracks: [fadeInTrack('ts-end-credit-in', 24000, 25600, 0.9)],
      }),
    );
  }

  return {
    id: `scene-titanic-sank-0${spec.sequenceNumber}`,
    name: spec.title,
    durationMs,
    background: {
      kind: 'solid',
      color: '#07101c',
    },
    camera: createDefaultCamera(),
    transition: spec.sequenceNumber === 1 ? 'fade' : 'crossfade',
    transitionDurationMs: spec.sequenceNumber === 1 ? 650 : 420,
    layers,
  };
}

export function createTitanicSankMotionProject(
  options: FlagshipShowcaseBuildOptions = {},
): MotionProject {
  const width = options.width ?? 1280;
  const height = options.height ?? 720;
  const fps: MotionFps = options.fps === 30 || options.fps === 60 ? options.fps : 24;
  const now = new Date().toISOString();

  return {
    schemaVersion: 1,
    id: options.projectId ?? TITANIC_SANK_PROJECT_ID,
    title: 'THE NIGHT THE TITANIC SANK',
    aspectRatio: '16:9',
    width,
    height,
    fps,
    assets: buildTitanicSankAudioAssets(now),
    audioTracks: buildTitanicSankAudioTracks(),
    scenes: TITANIC_SANK_SEQUENCE_SPECS.map(spec => buildTitanicSankSequenceScene(spec, width, height)),
    createdAt: now,
    updatedAt: now,
    revision: 1,
  };
}

export function ensureTitanicSankIntegrity(project: MotionProject): MotionProject {
  if (!isTitanicSankProject(project)) return project;
  const canonical = createTitanicSankMotionProject({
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

export const TITANIC_SANK_FLAGSHIP_DIRECTOR: FlagshipShowcaseDirector = {
  storyId: TITANIC_SANK_STORY_ID,
  meta: {
    storyId: TITANIC_SANK_STORY_ID,
    showcaseId: TITANIC_SANK_PROJECT_ID,
    featured: true,
    eyebrow: '3D MARITIME & HISTORICAL DOCUMENTARY · 4:00 · GRAND FINALE',
    title: 'THE NIGHT THE TITANIC SANK',
    summary:
      'The grand finale 4-minute historical & maritime engineering documentary reconstructing RMS Titanic from the Harland & Wolff Belfast shipyard and Grand Staircase across the North Atlantic to the 16-compartment flooding cutaway, dignified evacuation, restrained sinking, RMS Carpathia rescue, SOLAS 1914 reforms, and the 3,800m deep-ocean wreck.',
    visualStyle: 'Photorealistic 3D Maritime Engineering & Historical Documentary',
    formatLabel: '16:9 Widescreen · 240s · 24fps',
    capabilities: [
      '8 × 30s Historical & Maritime Sequences',
      'Master 4-Funnel RMS Titanic & Triple-Screw Hull',
      'Grand Staircase, Boiler Room & 16-Compartment Cutaway',
      'Dignified Evacuation, Carpathia Rescue & 3,800m Wreck',
    ],
    previewTimeMs: 4800,
    supportsPortraitVariant: false,
  },
  buildProject: createTitanicSankMotionProject,
};

registerFlagshipShowcaseDirector(TITANIC_SANK_FLAGSHIP_DIRECTOR);
