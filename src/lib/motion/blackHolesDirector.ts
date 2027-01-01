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
  BLACK_HOLES_SEQUENCE_COUNT,
  BLACK_HOLES_SEQUENCE_DURATION_SEC,
  BLACK_HOLES_TOTAL_DURATION_MS,
} from './blackHolesScene';

export const BLACK_HOLES_PROJECT_ID = 'black-holes-space-time-documentary';
export const BLACK_HOLES_STORY_ID = 'black-holes-where-space-and-time-break-down';

export const BLACK_HOLES_AUDIO_URLS = {
  score: '/assets/motion/showcases/black-holes/score-black-holes.mp3',
  sfx: '/assets/motion/showcases/black-holes/sfx-black-holes-soundscape.mp3',
  vo01: '/assets/motion/showcases/black-holes/vo-seq-01.mp3',
  vo02: '/assets/motion/showcases/black-holes/vo-seq-02.mp3',
  vo03: '/assets/motion/showcases/black-holes/vo-seq-03.mp3',
  vo04: '/assets/motion/showcases/black-holes/vo-seq-04.mp3',
  vo05: '/assets/motion/showcases/black-holes/vo-seq-05.mp3',
  vo06: '/assets/motion/showcases/black-holes/vo-seq-06.mp3',
  vo07: '/assets/motion/showcases/black-holes/vo-seq-07.mp3',
  vo08: '/assets/motion/showcases/black-holes/vo-seq-08.mp3',
} as const;

export const BLACK_HOLES_FINAL_TITLE_LINES = [
  'BLACK HOLES',
  'WHERE SPACE AND TIME BREAK DOWN.',
  "THE UNIVERSE'S MOST EXTREME LABORATORIES.",
  'A MOTION STUDIO ORIGINAL PRODUCTION.',
] as const;

export interface BlackHolesGraphicCue {
  id: string;
  label: string;
  sublabel?: string;
  startMs: number;
  endMs: number;
  position: 'top-left' | 'bottom-left';
}

export interface BlackHolesSequenceSpec {
  sequenceNumber: number;
  id: string;
  title: string;
  durationSec: number;
  startSec: number;
  endSec: number;
  visualModes: readonly (
    | 'ray-traced-black-hole'
    | 'stellar-core-collapse'
    | 'spacetime-analogy'
    | 'event-horizon-approach'
    | 'time-dilation-clocks'
    | 'tidal-spaghettification'
    | 'relativistic-jets'
    | 'eht-vlbi-observations'
    | 'gravitational-waves'
    | 'quantum-gravity-frontier'
  )[];
  narration: {
    audioUrl: string;
    assetId: string;
    fileBytes: number;
    offsetInSequenceMs: number;
    durationMs: number;
    text: string;
  };
  graphics: readonly BlackHolesGraphicCue[];
}

export const BLACK_HOLES_SEQUENCE_SPECS: readonly BlackHolesSequenceSpec[] = [
  {
    sequenceNumber: 1,
    id: 'bh-seq-01',
    title: 'Sequence 01 · The First Encounter',
    durationSec: 30,
    startSec: 0,
    endSec: 30,
    visualModes: ['ray-traced-black-hole'],
    narration: {
      audioUrl: BLACK_HOLES_AUDIO_URLS.vo01,
      assetId: 'asset-bh-vo-01',
      fileBytes: 635760,
      offsetInSequenceMs: 700,
      durationMs: 26462,
      text: "Across the universe, there are objects so dense that not even light can escape their gravitational pull. They are called black holes. Invisible in themselves, their presence is revealed through the extraordinary effects they produce around them. They challenge our understanding of gravity, space and time, and remain among the universe's greatest scientific mysteries.",
    },
    graphics: [
      {
        id: 'bh01-simulation',
        label: 'GENERAL-RELATIVISTIC RAY-TRACED SIMULATION · SUPERMASSIVE BLACK HOLE',
        sublabel: 'GRAVITATIONAL LENSING BENDS LIGHT FROM THE FLAT ACCRETION DISK OVER TOP & BOTTOM',
        startMs: 3200,
        endMs: 13800,
        position: 'top-left',
      },
      {
        id: 'bh01-doppler',
        label: 'RELATIVISTIC DOPPLER BEAMING & PHOTON RING',
        sublabel: 'APPROACHING PLASMA APPEARS BRIGHTER & BLUER · RECEDING GAS APPEARS DIMMER & REDDER',
        startMs: 16200,
        endMs: 27400,
        position: 'bottom-left',
      },
    ],
  },
  {
    sequenceNumber: 2,
    id: 'bh-seq-02',
    title: 'Sequence 02 · The Death of a Massive Star',
    durationSec: 30,
    startSec: 30,
    endSec: 60,
    visualModes: ['stellar-core-collapse'],
    narration: {
      audioUrl: BLACK_HOLES_AUDIO_URLS.vo02,
      assetId: 'asset-bh-vo-02',
      fileBytes: 606293,
      offsetInSequenceMs: 700,
      durationMs: 25234,
      text: "Some black holes begin with massive stars. For much of a star's life, energy generated through nuclear fusion helps support it against gravity. When the core can no longer sustain that balance, collapse may follow. Depending on the star's final core mass and physical conditions, the remnant can become a neutron star or, in sufficiently extreme cases, a black hole.",
    },
    graphics: [
      {
        id: 'bh02-shells',
        label: 'MASSIVE STAR CUTAWAY · H · He · C · O · Si SHELLS & IRON CORE',
        sublabel: 'OUTWARD FUSION RADIATION PRESSURE (CYAN) BALANCES INWARD GRAVITY (AMBER)',
        startMs: 1400,
        endMs: 13800,
        position: 'top-left',
      },
      {
        id: 'bh02-remnant',
        label: 'CORE COLLAPSE & SUPERNOVA REMNANT',
        sublabel: 'FINAL CORE MASS DETERMINES REMNANT: NEUTRON STAR OR STELLAR-MASS BLACK HOLE',
        startMs: 17400,
        endMs: 28600,
        position: 'bottom-left',
      },
    ],
  },
  {
    sequenceNumber: 3,
    id: 'bh-seq-03',
    title: 'Sequence 03 · Gravity and Curved Spacetime',
    durationSec: 30,
    startSec: 60,
    endSec: 90,
    visualModes: ['spacetime-analogy', 'ray-traced-black-hole'],
    narration: {
      audioUrl: BLACK_HOLES_AUDIO_URLS.vo03,
      assetId: 'asset-bh-vo-03',
      fileBytes: 650179,
      offsetInSequenceMs: 700,
      durationMs: 27063,
      text: "Einstein's general theory of relativity changed our understanding of gravity. Massive objects shape the geometry of spacetime, and black holes represent an extreme example. Their gravity bends the paths of light, distorts the appearance of distant objects and produces phenomena that seem almost impossible. What looks like a hole in space is actually an extraordinary region of curved spacetime.",
    },
    graphics: [
      {
        id: 'bh03-analogy',
        label: 'SIMPLIFIED EXPLANATORY ANALOGY — NOT A LITERAL FABRIC',
        sublabel: 'CURVED SPACETIME DEFLECTS LIGHT PATHS · DISTANT STARS STILL ORBIT NORMALLY',
        startMs: 1200,
        endMs: 14400,
        position: 'top-left',
      },
      {
        id: 'bh03-anatomy',
        label: 'EVENT HORIZON (r_s) VS. BLACK HOLE SHADOW (~2.6 r_s) & PHOTON RING',
        sublabel: 'GRAVITATIONAL LENSING MAKES THE OBSERVED SHADOW LARGER THAN THE EVENT HORIZON',
        startMs: 15800,
        endMs: 28600,
        position: 'bottom-left',
      },
    ],
  },
  {
    sequenceNumber: 4,
    id: 'bh-seq-04',
    title: 'Sequence 04 · The Event Horizon',
    durationSec: 30,
    startSec: 90,
    endSec: 120,
    visualModes: ['event-horizon-approach', 'ray-traced-black-hole'],
    narration: {
      audioUrl: BLACK_HOLES_AUDIO_URLS.vo04,
      assetId: 'asset-bh-vo-04',
      fileBytes: 654568,
      offsetInSequenceMs: 700,
      durationMs: 27246,
      text: 'At the centre of this extraordinary environment lies the event horizon. It is not a solid surface, but a boundary beyond which no light or information can escape to the outside universe. To a distant observer, signals from an approaching object become increasingly delayed and redshifted. For a freely falling observer, crossing the horizon of a sufficiently large black hole need not produce a sudden local warning.',
    },
    graphics: [
      {
        id: 'bh04-probe',
        label: 'HYPOTHETICAL VISUALISATION · CRAFT_001 APPROACHING EVENT HORIZON',
        sublabel: 'NOT A SOLID SURFACE — A CAUSAL BOUNDARY OF NO RETURN FOR LIGHT OR INFORMATION',
        startMs: 2200,
        endMs: 14400,
        position: 'top-left',
      },
      {
        id: 'bh04-redshift',
        label: 'DISTANT OBSERVER VS. FREELY FALLING OBSERVER',
        sublabel: 'OUTGOING SIGNALS STRETCH & REDSHIFT · LARGE HORIZONS HAVE NO SUDDEN LOCAL WALL',
        startMs: 15400,
        endMs: 28600,
        position: 'bottom-left',
      },
    ],
  },
  {
    sequenceNumber: 5,
    id: 'bh-seq-05',
    title: 'Sequence 05 · Time Dilation and Tidal Forces',
    durationSec: 30,
    startSec: 120,
    endSec: 150,
    visualModes: ['time-dilation-clocks', 'tidal-spaghettification'],
    narration: {
      audioUrl: BLACK_HOLES_AUDIO_URLS.vo05,
      assetId: 'asset-bh-vo-05',
      fileBytes: 574946,
      offsetInSequenceMs: 700,
      durationMs: 23928,
      text: 'Gravity affects the passage of time. Near a black hole, clocks can run more slowly relative to clocks far away. This is gravitational time dilation. Gravity also produces tidal forces: the difference in attraction between one part of an object and another. Close enough to a black hole, those forces can stretch an object dramatically, a process known as spaghettification.',
    },
    graphics: [
      {
        id: 'bh05-clocks',
        label: 'GRAVITATIONAL TIME DILATION · CLOCK NEAR HORIZON VS. DISTANT CLOCK',
        sublabel: 'STRONGER SPACETIME CURVATURE SLOWS PROPER TIME RELATIVE TO FAR OBSERVERS',
        startMs: 1200,
        endMs: 14000,
        position: 'top-left',
      },
      {
        id: 'bh05-tidal',
        label: 'TIDAL FORCE EXPLANATORY MODEL · CRAFT_001 (SPAGHETTIFICATION)',
        sublabel: 'STEEP GRAVITY GRADIENT STRETCHES RADIALLY (AMBER) & COMPRESSES LATERALLY (CYAN)',
        startMs: 15200,
        endMs: 28600,
        position: 'bottom-left',
      },
    ],
  },
  {
    sequenceNumber: 6,
    id: 'bh-seq-06',
    title: 'Sequence 06 · Accretion Disks and Relativistic Jets',
    durationSec: 30,
    startSec: 150,
    endSec: 180,
    visualModes: ['relativistic-jets', 'ray-traced-black-hole'],
    narration: {
      audioUrl: BLACK_HOLES_AUDIO_URLS.vo06,
      assetId: 'asset-bh-vo-06',
      fileBytes: 654568,
      offsetInSequenceMs: 700,
      durationMs: 27246,
      text: 'Some black holes are surrounded by vast amounts of hot gas and dust. As this material spirals inward, gravitational energy is converted into heat and radiation, creating some of the brightest environments in the universe. Around certain rotating black holes, powerful magnetic fields help launch jets of particles at speeds approaching that of light. These systems can influence entire galaxies.',
    },
    graphics: [
      {
        id: 'bh06-disk',
        label: 'ACTIVE GALACTIC NUCLEUS · SUPERHEATED ACCRETION DISK',
        sublabel: 'GRAVITATIONAL POTENTIAL ENERGY CONVERTS INTO INTENSE RADIATION OUTSIDE THE HORIZON',
        startMs: 1400,
        endMs: 13200,
        position: 'top-left',
      },
      {
        id: 'bh06-jets',
        label: 'RELATIVISTIC POLAR JETS · HELICAL MAGNETIC LAUNCH OUTSIDE HORIZON',
        sublabel: 'BLANDFORD–ZNAJEK MAGNETOSPHERE ACCELERATES PARTICLES TO NEAR LIGHT SPEED',
        startMs: 14400,
        endMs: 28600,
        position: 'bottom-left',
      },
    ],
  },
  {
    sequenceNumber: 7,
    id: 'bh-seq-07',
    title: 'Sequence 07 · Observing the Invisible',
    durationSec: 30,
    startSec: 180,
    endSec: 210,
    visualModes: ['eht-vlbi-observations', 'gravitational-waves'],
    narration: {
      audioUrl: BLACK_HOLES_AUDIO_URLS.vo07,
      assetId: 'asset-bh-vo-07',
      fileBytes: 650179,
      offsetInSequenceMs: 700,
      durationMs: 27063,
      text: 'For centuries, black holes existed mainly in mathematical theory. Today, astronomers study their environments using powerful observatories. The Event Horizon Telescope revealed the shadow of M87* in 2019 and Sagittarius A* in 2022. Meanwhile, gravitational-wave detectors have measured the ripples produced by merging black holes, opening an entirely new way to observe the universe.',
    },
    graphics: [
      {
        id: 'bh07-eht',
        label: 'EVENT HORIZON TELESCOPE (EHT) · EARTH-SIZED VLBI RADIO ARRAY',
        sublabel: 'OBSERVATIONS: M87* (2019) & SAGITTARIUS A* (2022) — DISTINCT FROM 3D SIMULATIONS',
        startMs: 1200,
        endMs: 17000,
        position: 'top-left',
      },
      {
        id: 'bh07-gw',
        label: 'EXPLANATORY VISUALISATION & SONIFICATION · GW150914 BINARY MERGER',
        sublabel: 'LIGO/VIRGO (DETECTED SEPT 2015 · ANNOUNCED 2016) · QUADRUPOLE SPACETIME STRAIN',
        startMs: 17800,
        endMs: 29200,
        position: 'bottom-left',
      },
    ],
  },
  {
    sequenceNumber: 8,
    id: 'bh-seq-08',
    title: 'Sequence 08 · The Frontiers of Physics',
    durationSec: 30,
    startSec: 210,
    endSec: 240,
    visualModes: ['quantum-gravity-frontier', 'ray-traced-black-hole'],
    narration: {
      audioUrl: BLACK_HOLES_AUDIO_URLS.vo08,
      assetId: 'asset-bh-vo-08',
      fileBytes: 589993,
      offsetInSequenceMs: 650,
      durationMs: 24555,
      text: 'Yet the greatest mysteries remain. What happens to information that crosses an event horizon? How can gravity be reconciled with quantum mechanics? And how did the universe produce supermassive black holes so early in cosmic history? Scientists are still searching for answers. Black holes remind us that the universe is not only stranger than we imagined. It is still waiting to be understood.',
    },
    graphics: [
      {
        id: 'bh08-quantum',
        label: 'THEORETICAL VISUALISATION — UNRESOLVED PHYSICS',
        sublabel: 'INFORMATION PARADOX · QUANTUM GRAVITY · HAWKING RADIATION (THEORETICAL, UNDETECTED)',
        startMs: 1600,
        endMs: 14200,
        position: 'top-left',
      },
    ],
  },
];

export function isBlackHolesProject(project: MotionProject | null | undefined): boolean {
  if (!project) return false;
  if (project.id === BLACK_HOLES_PROJECT_ID) return true;
  if (project.title.toUpperCase().includes('BLACK HOLES')) return true;
  return project.scenes.some(scene =>
    scene.layers.some(layer => layer.threeConfig?.primitive === 'black-holes'),
  );
}

function buildBlackHolesAudioAssets(now: string): MotionAsset[] {
  const assets: MotionAsset[] = [
    {
      id: 'asset-bh-score',
      name: 'Cosmic Orchestral Documentary Score',
      kind: 'audio',
      mimeType: 'audio/mpeg',
      localUrl: BLACK_HOLES_AUDIO_URLS.score,
      durationSec: 240.039,
      size: 3841088,
      createdAt: now,
    },
    {
      id: 'asset-bh-sfx',
      name: 'Scientific Soundscape & GW150914 Sonification',
      kind: 'audio',
      mimeType: 'audio/mpeg',
      localUrl: BLACK_HOLES_AUDIO_URLS.sfx,
      durationSec: 240.039,
      size: 3841088,
      createdAt: now,
    },
  ];

  for (const spec of BLACK_HOLES_SEQUENCE_SPECS) {
    assets.push({
      id: spec.narration.assetId,
      name: `Documentary Narration · Seq 0${spec.sequenceNumber}`,
      kind: 'audio',
      mimeType: 'audio/mpeg',
      localUrl: spec.narration.audioUrl,
      durationSec: Number((spec.narration.durationMs / 1000).toFixed(3)),
      size: spec.narration.fileBytes,
      createdAt: now,
    });
  }

  return assets;
}

function buildBlackHolesAudioTracks(): MotionAudioTrack[] {
  const tracks: MotionAudioTrack[] = [
    {
      id: 'track-bh-score',
      assetId: 'asset-bh-score',
      name: 'Cosmic Orchestral Documentary Score',
      src: BLACK_HOLES_AUDIO_URLS.score,
      role: 'music',
      startMs: 0,
      durationMs: BLACK_HOLES_TOTAL_DURATION_MS,
      trimStartMs: 0,
      volume: 0.44,
      muted: false,
      fadeInMs: 1200,
      fadeOutMs: 2600,
      ducking: {
        enabled: true,
        targetGain: 0.36,
        attackMs: 180,
        releaseMs: 420,
      },
    },
    {
      id: 'track-bh-sfx',
      assetId: 'asset-bh-sfx',
      name: 'Scientific Soundscape & GW150914 Sonification',
      src: BLACK_HOLES_AUDIO_URLS.sfx,
      role: 'sfx',
      startMs: 0,
      durationMs: BLACK_HOLES_TOTAL_DURATION_MS,
      trimStartMs: 0,
      volume: 0.56,
      muted: false,
      fadeInMs: 900,
      fadeOutMs: 1800,
      ducking: {
        enabled: true,
        targetGain: 0.52,
        attackMs: 140,
        releaseMs: 360,
      },
    },
  ];

  for (const spec of BLACK_HOLES_SEQUENCE_SPECS) {
    tracks.push({
      id: `track-bh-vo-0${spec.sequenceNumber}`,
      assetId: spec.narration.assetId,
      name: `Narration · ${spec.title}`,
      src: spec.narration.audioUrl,
      role: 'voiceover',
      startMs: spec.startSec * 1000 + spec.narration.offsetInSequenceMs,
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

function buildBlackHolesSequenceScene(
  spec: BlackHolesSequenceSpec,
  width: number,
  height: number,
): MotionScene {
  const durationMs = BLACK_HOLES_SEQUENCE_DURATION_SEC * 1000; // 30,000 ms
  const layers: MotionLayer[] = [
    makeEditorialLayer({
      id: `bh-stage-seq-0${spec.sequenceNumber}`,
      name: `Ray-Traced Relativistic Stage · ${spec.title}`,
      kind: 'object-3d',
      x: width / 2,
      y: height / 2,
      width,
      height,
      zIndex: 1,
      startMs: 0,
      endMs: durationMs,
      color: '#0a0f1d',
      threeConfig: {
        primitive: 'black-holes',
        lightingPreset: 'studio',
        accentColor: '#5eaaff',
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
            warmth: 0.0,
            vignette: 0.14,
          },
        },
      },
    }),
  ];

  // Clean, understated BBC Horizon / NOVA scientific graphic overlays
  for (const cue of spec.graphics) {
    const isTop = cue.position === 'top-left';
    const boxW = Math.round(width * 0.68);
    const boxH = Math.round(height * 0.102);
    layers.push(
      makeEditorialLayer({
        id: `bh-graphic-${cue.id}`,
        name: `Graphic · ${cue.label}`,
        kind: 'text',
        x: Math.round(width * 0.038) + Math.round(boxW / 2),
        y: isTop ? Math.round(height * 0.084) : Math.round(height * 0.862),
        width: boxW,
        height: boxH,
        zIndex: 15,
        startMs: cue.startMs,
        endMs: cue.endMs,
        color: '#f2f6fc',
        backgroundColor: 'rgba(6, 10, 18, 0.82)',
        borderRadius: 6,
        shadow: {
          ...createDefaultShadow(true),
          color: 'rgba(2, 4, 10, 0.94)',
          blur: 14,
          offsetY: 2,
        },
        textConfig: {
          content: cue.sublabel ? `${cue.label}\n${cue.sublabel}` : cue.label,
          fontFamily: 'Inter, "Helvetica Neue", Arial, sans-serif',
          fontSize: Math.max(12, Math.round(width * 0.0105)),
          fontWeight: 600,
          lineHeight: 1.42,
          letterSpacing: 1.05,
          align: 'left',
          revealMode: 'none',
          backgroundPadding: 14,
        },
        tracks: [
          fadeInOutTrack(
            `bh-graphic-fade-${cue.id}`,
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

  // Exact 4-Line Final Documentary Title Card in Sequence 08 (03:50.5 – 04:00.0):
  // Line 1: BLACK HOLES
  // Line 2: WHERE SPACE AND TIME BREAK DOWN.
  // Line 3: THE UNIVERSE'S MOST EXTREME LABORATORIES.
  // Line 4: A MOTION STUDIO ORIGINAL PRODUCTION.
  if (spec.sequenceNumber === BLACK_HOLES_SEQUENCE_COUNT) {
    layers.push(
      makeEditorialLayer({
        id: 'black-holes-end-title-1',
        name: `Final Title Line 1 · ${BLACK_HOLES_FINAL_TITLE_LINES[0]}`,
        kind: 'text',
        x: width / 2,
        y: Math.round(height * 0.115),
        width: Math.round(width * 0.88),
        height: Math.round(height * 0.105),
        zIndex: 20,
        startMs: 20500,
        endMs: durationMs,
        color: '#ffffff',
        shadow: {
          ...createDefaultShadow(true),
          color: 'rgba(2, 4, 10, 0.96)',
          blur: 24,
          offsetY: 4,
        },
        textConfig: {
          content: BLACK_HOLES_FINAL_TITLE_LINES[0],
          fontFamily: 'Georgia, "Times New Roman", serif',
          fontSize: Math.round(width * 0.042),
          fontWeight: 700,
          lineHeight: 1.08,
          letterSpacing: Math.round(width * 0.0075),
          align: 'center',
          revealMode: 'none',
          uppercase: true,
        },
        tracks: [fadeInTrack('bh-end-line1-in', 20500, 22200, 1)],
      }),
      makeEditorialLayer({
        id: 'black-holes-end-title-2',
        name: `Final Title Line 2 · ${BLACK_HOLES_FINAL_TITLE_LINES[1]}`,
        kind: 'text',
        x: width / 2,
        y: Math.round(height * 0.198),
        width: Math.round(width * 0.92),
        height: Math.round(height * 0.056),
        zIndex: 21,
        startMs: 21400,
        endMs: durationMs,
        color: '#f2c88b',
        shadow: {
          ...createDefaultShadow(true),
          color: 'rgba(2, 4, 10, 0.94)',
          blur: 16,
          offsetY: 2,
        },
        textConfig: {
          content: BLACK_HOLES_FINAL_TITLE_LINES[1],
          fontFamily: 'Inter, "Helvetica Neue", Arial, sans-serif',
          fontSize: Math.max(13, Math.round(width * 0.0138)),
          fontWeight: 600,
          lineHeight: 1.2,
          letterSpacing: Math.round(width * 0.0028),
          align: 'center',
          revealMode: 'none',
          uppercase: true,
        },
        tracks: [fadeInTrack('bh-end-line2-in', 21400, 23000, 0.98)],
      }),
      makeEditorialLayer({
        id: 'black-holes-end-title-3',
        name: `Final Title Line 3 · ${BLACK_HOLES_FINAL_TITLE_LINES[2]}`,
        kind: 'text',
        x: width / 2,
        y: Math.round(height * 0.256),
        width: Math.round(width * 0.92),
        height: Math.round(height * 0.054),
        zIndex: 22,
        startMs: 22300,
        endMs: durationMs,
        color: '#b8d7f5',
        shadow: {
          ...createDefaultShadow(true),
          color: 'rgba(2, 4, 10, 0.94)',
          blur: 16,
          offsetY: 2,
        },
        textConfig: {
          content: BLACK_HOLES_FINAL_TITLE_LINES[2],
          fontFamily: 'Inter, "Helvetica Neue", Arial, sans-serif',
          fontSize: Math.max(12, Math.round(width * 0.0124)),
          fontWeight: 500,
          lineHeight: 1.2,
          letterSpacing: Math.round(width * 0.0024),
          align: 'center',
          revealMode: 'none',
          uppercase: true,
        },
        tracks: [fadeInTrack('bh-end-line3-in', 22300, 23900, 0.94)],
      }),
      makeEditorialLayer({
        id: 'black-holes-end-title-4',
        name: `Final Title Line 4 · ${BLACK_HOLES_FINAL_TITLE_LINES[3]}`,
        kind: 'text',
        x: width / 2,
        y: Math.round(height * 0.314),
        width: Math.round(width * 0.78),
        height: Math.round(height * 0.048),
        zIndex: 23,
        startMs: 23200,
        endMs: durationMs,
        color: '#d8dee9',
        shadow: {
          ...createDefaultShadow(true),
          color: 'rgba(2, 4, 10, 0.92)',
          blur: 14,
          offsetY: 2,
        },
        textConfig: {
          content: BLACK_HOLES_FINAL_TITLE_LINES[3],
          fontFamily: 'Inter, "Helvetica Neue", Arial, sans-serif',
          fontSize: Math.max(11, Math.round(width * 0.0112)),
          fontWeight: 500,
          lineHeight: 1.2,
          letterSpacing: Math.round(width * 0.0036),
          align: 'center',
          revealMode: 'none',
          uppercase: true,
        },
        tracks: [fadeInTrack('bh-end-line4-in', 23200, 24800, 0.9)],
      }),
    );
  }

  return {
    id: `scene-black-holes-0${spec.sequenceNumber}`,
    name: spec.title,
    durationMs,
    background: {
      kind: 'solid',
      color: '#03050a',
    },
    camera: createDefaultCamera(),
    transition: spec.sequenceNumber === 1 ? 'fade' : 'crossfade',
    transitionDurationMs: spec.sequenceNumber === 1 ? 650 : 420,
    layers,
  };
}

export function createBlackHolesMotionProject(
  options: FlagshipShowcaseBuildOptions = {},
): MotionProject {
  const width = options.width ?? 1280;
  const height = options.height ?? 720;
  const fps: MotionFps = options.fps === 30 || options.fps === 60 ? options.fps : 24;
  const now = new Date().toISOString();

  return {
    schemaVersion: 1,
    id: options.projectId ?? BLACK_HOLES_PROJECT_ID,
    title: 'BLACK HOLES — WHERE SPACE AND TIME BREAK DOWN',
    aspectRatio: '16:9',
    width,
    height,
    fps,
    assets: buildBlackHolesAudioAssets(now),
    audioTracks: buildBlackHolesAudioTracks(),
    scenes: BLACK_HOLES_SEQUENCE_SPECS.map(spec => buildBlackHolesSequenceScene(spec, width, height)),
    createdAt: now,
    updatedAt: now,
    revision: 1,
  };
}

export function ensureBlackHolesIntegrity(project: MotionProject): MotionProject {
  if (!isBlackHolesProject(project)) return project;
  const canonical = createBlackHolesMotionProject({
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

export const BLACK_HOLES_FLAGSHIP_DIRECTOR: FlagshipShowcaseDirector = {
  storyId: BLACK_HOLES_STORY_ID,
  meta: {
    storyId: BLACK_HOLES_STORY_ID,
    showcaseId: BLACK_HOLES_PROJECT_ID,
    featured: true,
    eyebrow: 'GENERAL RELATIVITY & ASTROPHYSICS DOCUMENTARY · 4:00 · RAY-TRACED BENCHMARK',
    title: 'BLACK HOLES — WHERE SPACE AND TIME BREAK DOWN',
    summary:
      'A 4-minute flagship scientific visualization documentary featuring real GLSL gravitational ray tracing of a black hole shadow, photon ring, and Doppler-beamed accretion disk—journeying through stellar core collapse, Einstein’s curved spacetime, the event horizon, gravitational time dilation, relativistic jets, Event Horizon Telescope observations (M87* 2019 & Sgr A* 2022), LIGO gravitational waves (GW150914), and the open frontiers of quantum gravity.',
    visualStyle: 'Physically Ray-Traced Relativistic Astrophysics Documentary',
    formatLabel: '16:9 Widescreen · 240s · 24fps',
    capabilities: [
      'Real GLSL Schwarzschild/Kerr Null-Geodesic Ray Tracing',
      '8 × 30s Connected Astrophysics & Observational Sequences',
      'EHT (M87* 2019 & Sgr A* 2022) & GW150914 Merger Visualisation',
      'Verified Relativistic Time Dilation, Tidal Forces & Jet Physics',
    ],
    previewTimeMs: 16000,
    supportsPortraitVariant: false,
  },
  buildProject: createBlackHolesMotionProject,
};

registerFlagshipShowcaseDirector(BLACK_HOLES_FLAGSHIP_DIRECTOR);
