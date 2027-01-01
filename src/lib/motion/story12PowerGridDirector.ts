import {
  buildArchivalFootnoteLayer,
  buildArtPlateBackdropLayers,
  buildAtmosphericDepthLayer,
  buildBorderlessActHeader,
  buildCinematicSubtitleLayers,
  createEditorialGrid,
  createStaticImageAsset,
  fadeInOutTrack,
  fadeInTrack,
  makeDriftCamera,
  makeEditorialLayer,
  registerFlagshipShowcaseDirector,
  trackNumber,
  type EditorialGrid,
  type FlagshipShowcaseBuildOptions,
  type FlagshipShowcaseDirector,
} from './flagshipShowcaseDirector';
import {
  buildPowerAct1SwitchToGridSvg,
  buildPowerAct2GenerationMixSvg,
  buildPowerAct3StepUpPhysicsSvg,
  buildPowerAct4VoltageLadderSvg,
  buildPowerAct5HomeEntrySvg,
  buildPowerAct6GridBalanceSvg,
  type PowerGridSchematicLayout,
} from './story12PowerGridSchematics';
import type { MotionAsset, MotionAudioTrack, MotionLayer, MotionProject, MotionScene } from './motionTypes';

export const STORY_12_ID = 'story-12-how-electricity-reaches-socket';

export const STORY_12_PLATE_URLS = {
  act1: '/assets/motion/showcases/story-12/act1-wall-switch.jpg',
  act2: '/assets/motion/showcases/story-12/act2-transmission-towers.jpg',
  act4: '/assets/motion/showcases/story-12/act4-substation-yard.jpg',
  act6: '/assets/motion/showcases/story-12/act6-grid-control.jpg',
  gallery: '/assets/motion/showcases/story-12/gallery-keyart.jpg',
} as const;

export const STORY_12_AUDIO_URLS = {
  voAct1: '/assets/motion/showcases/story-12/vo-act1.mp3',
  voAct2: '/assets/motion/showcases/story-12/vo-act2.mp3',
  voAct3: '/assets/motion/showcases/story-12/vo-act3.mp3',
  voAct4: '/assets/motion/showcases/story-12/vo-act4.mp3',
  voAct5: '/assets/motion/showcases/story-12/vo-act5.mp3',
  voAct6: '/assets/motion/showcases/story-12/vo-act6.mp3',
  voAct7: '/assets/motion/showcases/story-12/vo-act7.mp3',
  scoreBed: '/assets/motion/showcases/story-12/score-bed.mp3',
} as const;

function createStaticAudioAsset(
  id: string,
  name: string,
  localUrl: string,
  size: number,
  durationSec: number,
): MotionAsset {
  return {
    id,
    name,
    kind: 'audio',
    mimeType: 'audio/mpeg',
    size,
    localUrl,
    durationSec,
    createdAt: '2026-12-29T21:40:00.000Z',
  };
}

const STORY_12_AUDIO_ASSETS: MotionAsset[] = [
  createStaticAudioAsset('story12-vo-act1-asset', 'Act 1 Voiceover — Behind the Wall Switch', STORY_12_AUDIO_URLS.voAct1, 200_109, 12.48),
  createStaticAudioAsset('story12-vo-act2-asset', 'Act 2 Voiceover — Power Station Generation', STORY_12_AUDIO_URLS.voAct2, 215_085, 13.416),
  createStaticAudioAsset('story12-vo-act3-asset', 'Act 3 Voiceover — Why Voltage Is Stepped Up', STORY_12_AUDIO_URLS.voAct3, 215_085, 13.416),
  createStaticAudioAsset('story12-vo-act4-asset', 'Act 4 Voiceover — Substations & Local Transformers', STORY_12_AUDIO_URLS.voAct4, 215_469, 13.44),
  createStaticAudioAsset('story12-vo-act5-asset', 'Act 5 Voiceover — Protection, Meter & Wiring', STORY_12_AUDIO_URLS.voAct5, 215_469, 13.44),
  createStaticAudioAsset('story12-vo-act6-asset', 'Act 6 Voiceover — Real-Time Grid Balance', STORY_12_AUDIO_URLS.voAct6, 215_469, 13.44),
  createStaticAudioAsset('story12-vo-act7-asset', 'Act 7 Voiceover — Simple Switch, Extraordinary Machine', STORY_12_AUDIO_URLS.voAct7, 199_725, 12.456),
  createStaticAudioAsset('story12-score-bed-asset', 'Scientific Ambient Documentary Score Bed', STORY_12_AUDIO_URLS.scoreBed, 1_152_621, 96.024),
];

export const STORY_12_AUDIO_TRACKS: MotionAudioTrack[] = [
  {
    id: 'story12-vo-s1',
    name: 'VO · Act 1: Behind the Wall Switch',
    assetId: 'story12-vo-act1-asset',
    src: STORY_12_AUDIO_URLS.voAct1,
    startMs: 250,
    durationMs: 12480,
    volume: 1.0,
    fadeInMs: 40,
    fadeOutMs: 120,
    muted: false,
    role: 'voiceover',
    bus: 'voiceover',
  },
  {
    id: 'story12-vo-s2',
    name: 'VO · Act 2: Power Station Generation',
    assetId: 'story12-vo-act2-asset',
    src: STORY_12_AUDIO_URLS.voAct2,
    startMs: 13250,
    durationMs: 13416,
    volume: 1.0,
    fadeInMs: 40,
    fadeOutMs: 120,
    muted: false,
    role: 'voiceover',
    bus: 'voiceover',
  },
  {
    id: 'story12-vo-s3',
    name: 'VO · Act 3: Why Voltage Is Stepped Up',
    assetId: 'story12-vo-act3-asset',
    src: STORY_12_AUDIO_URLS.voAct3,
    startMs: 27250,
    durationMs: 13416,
    volume: 1.0,
    fadeInMs: 40,
    fadeOutMs: 120,
    muted: false,
    role: 'voiceover',
    bus: 'voiceover',
  },
  {
    id: 'story12-vo-s4',
    name: 'VO · Act 4: Substations & Local Transformers',
    assetId: 'story12-vo-act4-asset',
    src: STORY_12_AUDIO_URLS.voAct4,
    startMs: 41250,
    durationMs: 13440,
    volume: 1.0,
    fadeInMs: 40,
    fadeOutMs: 120,
    muted: false,
    role: 'voiceover',
    bus: 'voiceover',
  },
  {
    id: 'story12-vo-s5',
    name: 'VO · Act 5: Protection, Meter & Wiring',
    assetId: 'story12-vo-act5-asset',
    src: STORY_12_AUDIO_URLS.voAct5,
    startMs: 55250,
    durationMs: 13440,
    volume: 1.0,
    fadeInMs: 40,
    fadeOutMs: 120,
    muted: false,
    role: 'voiceover',
    bus: 'voiceover',
  },
  {
    id: 'story12-vo-s6',
    name: 'VO · Act 6: Real-Time Grid Balance',
    assetId: 'story12-vo-act6-asset',
    src: STORY_12_AUDIO_URLS.voAct6,
    startMs: 69250,
    durationMs: 13440,
    volume: 1.0,
    fadeInMs: 40,
    fadeOutMs: 120,
    muted: false,
    role: 'voiceover',
    bus: 'voiceover',
  },
  {
    id: 'story12-vo-s7',
    name: 'VO · Act 7: Simple Switch, Extraordinary Machine',
    assetId: 'story12-vo-act7-asset',
    src: STORY_12_AUDIO_URLS.voAct7,
    startMs: 83250,
    durationMs: 12456,
    volume: 1.0,
    fadeInMs: 40,
    fadeOutMs: 160,
    muted: false,
    role: 'voiceover',
    bus: 'voiceover',
  },
  {
    id: 'story12-score-bed',
    name: 'Documentary Score · Scientific Ambient',
    assetId: 'story12-score-bed-asset',
    src: STORY_12_AUDIO_URLS.scoreBed,
    startMs: 0,
    durationMs: 96000,
    volume: 0.28,
    fadeInMs: 1800,
    fadeOutMs: 2800,
    muted: false,
    role: 'music',
    bus: 'music',
    ducking: {
      enabled: true,
      targetGain: 0.34,
      attackMs: 140,
      releaseMs: 320,
    },
  },
];

export function isStory12PowerGridProject(project: Pick<MotionProject, 'templateId' | 'title' | 'aiMeta'>): boolean {
  return (
    project.templateId === STORY_12_ID ||
    project.aiMeta?.sourceStoryId === STORY_12_ID ||
    /how electricity reaches your socket/i.test(project.title)
  );
}

/**
 * Attaches the bundled 7-act Charon documentary voiceover & auto-ducked ambient score
 * to existing saved copies of Story 12 that were created before voiceover was added,
 * without overwriting custom user audio tracks.
 */
export function ensureStory12VoiceoverTracks(project: MotionProject): MotionProject {
  if (!isStory12PowerGridProject(project)) return project;
  if (project.audioTracks.length > 0) return project;
  const existingAssetIds = new Set(project.assets.map(asset => asset.id));
  const missingAudioAssets = STORY_12_AUDIO_ASSETS.filter(asset => !existingAssetIds.has(asset.id)).map(asset => ({ ...asset }));
  return {
    ...project,
    assets: [...project.assets, ...missingAudioAssets],
    audioTracks: STORY_12_AUDIO_TRACKS.map(track => ({
      ...track,
      ...(track.ducking ? { ducking: { ...track.ducking } } : {}),
    })),
    aiMeta: project.aiMeta
      ? {
          ...project.aiMeta,
          voiceoverVoice: project.aiMeta.voiceoverVoice ?? 'Charon',
          scoreMood: project.aiMeta.scoreMood ?? 'scientific-ambient',
        }
      : project.aiMeta,
  };
}

const STORY_12_STATIC_ASSETS = [
  createStaticImageAsset('story12-plate-act1', 'Act 1 Minimalist Wall Toggle Switch Plate', STORY_12_PLATE_URLS.act1, 739_000),
  createStaticImageAsset('story12-plate-act2', 'Act 2 High-Voltage Transmission Corridor Plate', STORY_12_PLATE_URLS.act2, 778_000),
  createStaticImageAsset('story12-plate-act4', 'Act 4 High-Voltage Substation Transformer Yard Plate', STORY_12_PLATE_URLS.act4, 995_000),
  createStaticImageAsset('story12-plate-act6', 'Act 6 Illuminated Regional Power Grid Skyline Plate', STORY_12_PLATE_URLS.act6, 1_200_000),
];

const PALETTE = {
  amber: '#f59e0b',
  gold: '#facc15',
  cyan: '#38bdf8',
  cyanDeep: '#0284c7',
  emerald: '#10b981',
  emeraldSoft: '#34d399',
  copper: '#ea580c',
  inkLight: '#f8fafc',
} as const;

const POWER_GRID_SOURCE_ACCURACY_NOTE =
  'Illustrative educational visualisation simplifying a real-world technical, scientific, or civic process. Uses fictional people and safe example destinations.';

/**
 * Clean animated architectural energy hairline placed cleanly between the main visual
 * composition and the subtitle zone so every act carries calm, continuous editorial motion.
 */
function buildPowerFlowHairline(opts: {
  id: string;
  name: string;
  grid: EditorialGrid;
  durationMs: number;
  yLandscape: number;
  yPortrait: number;
  color: string;
  startMs?: number;
  endMs?: number;
}): MotionLayer {
  const { id, name, grid, durationMs, yLandscape, yPortrait, color, startMs = 1400, endMs = durationMs } = opts;
  const { portrait, px, py, width } = grid;
  const midMs = Math.round(startMs + (endMs - startMs) * 0.52);
  const finishMs = Math.max(startMs + 800, endMs - 600);

  return makeEditorialLayer({
    id,
    name,
    kind: 'path',
    x: Math.round(width / 2),
    y: portrait ? py(yPortrait) : py(yLandscape),
    width: portrait ? px(540) : px(1040),
    height: 12,
    zIndex: 8,
    color,
    startMs,
    endMs,
    pathConfig: {
      points: [
        { x: 0, y: 0.5 },
        { x: 1, y: 0.5 },
      ],
      strokeColor: color,
      strokeWidth: 2.4,
      glow: true,
      arrowHead: true,
    },
    tracks: [
      trackNumber(`${id}-prog`, 'pathProgress', [
        [startMs, 0, 'ease-out'],
        [midMs, 0.62, 'linear'],
        [finishMs, 1, 'ease-out'],
      ]),
    ],
  });
}

function buildStory12ScenesForDimensions(width: number, height: number): MotionScene[] {
  const grid = createEditorialGrid(width, height);
  const { portrait, px, py, fs, safeLeft, safeWidth } = grid;
  const layout: PowerGridSchematicLayout = portrait ? 'portrait' : 'landscape';

  // ==========================================================================
  // ACT 1 (13.0s) — Behind the Wall Switch
  // ==========================================================================
  const s1Dur = 13000;
  const scene1: MotionScene = {
    id: 's1',
    name: '1. Behind the Wall Switch',
    durationMs: s1Dur,
    background: { kind: 'noir-stage', color: '#070b14', secondaryColor: '#16141a', grain: 0.022 },
    effects: { vignette: 0.34, colorGrade: 'cinematic' },
    transition: 'fade',
    transitionDurationMs: 500,
    camera: makeDriftCamera('s12-s1-cam', s1Dur, { fromZoom: 1.0, toZoom: 1.032 }),
    notes:
      'You press a switch. A room lights up. It feels like electricity was waiting just behind the wall. But the journey began much earlier—and often far away.',
    soundCues: [
      { timeMs: 0, label: 'Quiet evening interior room tone', kind: 'ambience' },
      { timeMs: 1100, label: 'Crisp brass toggle switch click', kind: 'click' },
      { timeMs: 6400, label: 'Warm 50/60 Hz grid harmonic pulse', kind: 'ping' },
    ],
    layers: [
      ...buildArtPlateBackdropLayers({
        scenePrefix: 's12-s1',
        assetId: 'story12-plate-act1',
        src: STORY_12_PLATE_URLS.act1,
        grid,
        durationMs: s1Dur,
        plateOpacity: 0.8,
        scrimColor: 'rgba(7, 11, 20, 0.66)',
        scaleFrom: 1.02,
        scaleTo: 1.08,
      }),
      buildArchivalFootnoteLayer({
        id: 's12-s1-footnote',
        content: 'ELECTRICAL INFRASTRUCTURE · FROM GENERATING STATION TO WALL SOCKET',
        grid,
        durationMs: s1Dur,
      }),
      ...buildBorderlessActHeader({
        scenePrefix: 's12-s1',
        kicker: '01 / INFRASTRUCTURE',
        title: 'Behind the Wall Switch',
        accentColor: PALETTE.gold,
        grid,
        durationMs: s1Dur,
        x: safeLeft,
        y: portrait ? py(104) : py(66),
        width: portrait ? safeWidth : px(960),
        titleSize: portrait ? 38 : 34,
      }),
      makeEditorialLayer({
        id: 's12-s1-svg',
        name: 'End-to-End Power Corridor Schematic',
        kind: 'svg',
        x: Math.round(width / 2),
        y: portrait ? py(540) : py(332),
        width: portrait ? px(590) : px(820),
        height: portrait ? py(340) : py(326),
        zIndex: 6,
        color: PALETTE.inkLight,
        startMs: 650,
        endMs: s1Dur,
        svgConfig: {
          svgMarkup: buildPowerAct1SwitchToGridSvg(layout),
          fit: 'contain',
        },
        tracks: [
          fadeInTrack('s12-s1-svg-op', 650, 1500),
          trackNumber('s12-s1-svg-y', 'y', [
            [650, portrait ? py(558) : py(348), 'ease-out'],
            [1600, portrait ? py(540) : py(332), 'ease-out'],
          ]),
        ],
      }),
      buildPowerFlowHairline({
        id: 's12-s1-flow',
        name: 'Wall Switch to Grid Signal Line',
        grid,
        durationMs: s1Dur,
        yLandscape: 534,
        yPortrait: 860,
        color: PALETTE.gold,
      }),
      ...buildCinematicSubtitleLayers(
        's12-s1',
        [
          { startMs: 250, endMs: 4200, text: 'You press a switch, and a room lights up in a fraction of a second.' },
          { startMs: 4300, endMs: 8500, text: 'It feels like electricity was waiting quietly right behind the wall.' },
          { startMs: 8600, endMs: 12800, text: 'In reality, that energy began its journey much earlier—and often far away.' },
        ],
        grid,
      ),
    ],
  };

  // ==========================================================================
  // ACT 2 (14.0s) — Power Station Generation
  // ==========================================================================
  const s2Dur = 14000;
  const scene2: MotionScene = {
    id: 's2',
    name: '2. Power Station Generation',
    durationMs: s2Dur,
    background: { kind: 'studio-backdrop', color: '#070e1c', secondaryColor: '#10203a', grain: 0.022 },
    effects: { vignette: 0.32, colorGrade: 'cinematic' },
    transition: 'match-dissolve',
    transitionDurationMs: 500,
    camera: makeDriftCamera('s12-s2-cam', s2Dur, { fromZoom: 1.0, toZoom: 1.032 }),
    notes:
      'Electricity is generated at power stations using different energy sources. The generator produces electrical energy, which enters a network designed to move it across long distances.',
    soundCues: [
      { timeMs: 0, label: 'Deep synchronous turbine hall hum', kind: 'ambience' },
      { timeMs: 2800, label: 'Breaker busbar engagement click', kind: 'click' },
      { timeMs: 8600, label: 'Transmission line energize ping', kind: 'ping' },
    ],
    layers: [
      ...buildArtPlateBackdropLayers({
        scenePrefix: 's12-s2',
        assetId: 'story12-plate-act2',
        src: STORY_12_PLATE_URLS.act2,
        grid,
        durationMs: s2Dur,
        plateOpacity: 0.78,
        scrimColor: 'rgba(7, 14, 28, 0.68)',
        scaleFrom: 1.02,
        scaleTo: 1.08,
      }),
      buildArchivalFootnoteLayer({
        id: 's12-s2-footnote',
        content: 'STAGE 01 · GENERATION · MULTIPLE ENERGY SOURCES FEED ONE SYNCHRONIZED GRID',
        grid,
        durationMs: s2Dur,
      }),
      ...buildBorderlessActHeader({
        scenePrefix: 's12-s2',
        kicker: '02 / POWER GENERATION',
        title: 'Power Station Generation',
        subtitle: 'Turbines and converters turn primary energy into alternating current bound for the grid.',
        accentColor: PALETTE.cyan,
        grid,
        durationMs: s2Dur,
        x: safeLeft,
        y: portrait ? py(104) : py(66),
        width: portrait ? safeWidth : px(468),
        titleSize: portrait ? 38 : 30,
      }),
      makeEditorialLayer({
        id: 's12-s2-svg',
        name: 'Power Station Generation Mix Schematic',
        kind: 'svg',
        x: portrait ? px(360) : px(890),
        y: portrait ? py(486) : py(326),
        width: portrait ? px(590) : px(640),
        height: portrait ? py(320) : py(310),
        zIndex: 6,
        color: PALETTE.inkLight,
        startMs: 650,
        endMs: s2Dur,
        svgConfig: {
          svgMarkup: buildPowerAct2GenerationMixSvg(layout),
          fit: 'contain',
        },
        tracks: [
          fadeInTrack('s12-s2-svg-op', 650, 1500),
          trackNumber('s12-s2-svg-y', 'y', [
            [650, portrait ? py(504) : py(342), 'ease-out'],
            [1600, portrait ? py(486) : py(326), 'ease-out'],
          ]),
        ],
      }),
      makeEditorialLayer({
        id: 's12-s2-3d-turbine',
        name: 'Synchronous Power Generator Turbine (3D)',
        kind: 'object-3d',
        x: portrait ? px(360) : px(264),
        y: portrait ? py(812) : py(398),
        width: portrait ? px(300) : px(276),
        height: portrait ? py(228) : py(216),
        zIndex: 6,
        color: PALETTE.cyan,
        startMs: 1900,
        endMs: s2Dur,
        threeConfig: {
          primitive: 'industrial-turbine',
          lightingPreset: 'cool-tech',
          accentColor: PALETTE.cyan,
          turntable: { axis: 'y', speed: 0.24, easing: 'ease-in-out' },
          animationBehaviors: [{ type: 'rotate', axis: 'y', speed: 0.22 }],
          camera: {
            orbitEnabled: false,
            radius: 4.8,
            elevation: 0.7,
            framingPreset: portrait ? 'portrait' : 'landscape',
          },
        },
        tracks: [fadeInTrack('s12-s2-3d-op', 1900, 2900)],
      }),
      buildPowerFlowHairline({
        id: 's12-s2-flow',
        name: 'Generator to Transmission Signal Line',
        grid,
        durationMs: s2Dur,
        yLandscape: 534,
        yPortrait: 972,
        color: PALETTE.cyan,
      }),
      ...buildCinematicSubtitleLayers(
        's12-s2',
        [
          { startMs: 250, endMs: 4400, text: 'Electricity is generated at power stations using different energy sources.' },
          { startMs: 4500, endMs: 9100, text: 'Hydro, wind, solar, and thermal plants drive generators that produce electrical energy.' },
          { startMs: 9200, endMs: 13800, text: 'From the station yard, power enters a network built to move across long distances.' },
        ],
        grid,
      ),
    ],
  };

  // ==========================================================================
  // ACT 3 (14.0s) — Why Voltage Is Stepped Up
  // ==========================================================================
  const s3Dur = 14000;
  const scene3: MotionScene = {
    id: 's3',
    name: '3. Why Voltage Is Stepped Up',
    durationMs: s3Dur,
    background: { kind: 'noir-stage', color: '#080c17', secondaryColor: '#1a1510', grain: 0.022 },
    effects: { vignette: 0.34, colorGrade: 'cinematic' },
    transition: 'fade',
    transitionDurationMs: 500,
    camera: makeDriftCamera('s12-s3-cam', s3Dur, { fromZoom: 1.0, toZoom: 1.028 }),
    notes:
      'For transmission, voltage is stepped up. Higher voltage allows the same amount of power to travel with lower current, reducing energy lost as heat in the lines.',
    soundCues: [
      { timeMs: 0, label: 'Precision physics telemetry tone', kind: 'ambience' },
      { timeMs: 3600, label: 'Step-up transformer relay click', kind: 'click' },
      { timeMs: 9000, label: 'Thermal efficiency lock chime', kind: 'ping' },
    ],
    layers: [
      buildAtmosphericDepthLayer({
        scenePrefix: 's12-s3',
        grid,
        durationMs: s3Dur,
        color: PALETTE.amber,
        opacity: 0.2,
      }),
      buildArchivalFootnoteLayer({
        id: 's12-s3-footnote',
        content: 'HIGH-VOLTAGE PHYSICS · P = V × I · HIGHER VOLTAGE CUTS I²R THERMAL LINE LOSS',
        grid,
        durationMs: s3Dur,
      }),
      ...buildBorderlessActHeader({
        scenePrefix: 's12-s3',
        kicker: '03 / HIGH-VOLTAGE TRANSMISSION',
        title: 'Why Voltage Is Stepped Up',
        accentColor: PALETTE.gold,
        grid,
        durationMs: s3Dur,
        x: safeLeft,
        y: portrait ? py(104) : py(68),
        width: portrait ? safeWidth : px(960),
        titleSize: portrait ? 38 : 34,
      }),
      makeEditorialLayer({
        id: 's12-s3-svg',
        name: 'Voltage Step-Up & Thermal Loss Physics Schematic',
        kind: 'svg',
        x: Math.round(width / 2),
        y: portrait ? py(580) : py(342),
        width: portrait ? px(600) : px(1120),
        height: portrait ? py(470) : py(264),
        zIndex: 6,
        color: PALETTE.inkLight,
        startMs: 550,
        endMs: s3Dur,
        svgConfig: {
          svgMarkup: buildPowerAct3StepUpPhysicsSvg(layout),
          fit: 'contain',
        },
        tracks: [
          fadeInTrack('s12-s3-svg-op', 550, 1450),
          trackNumber('s12-s3-svg-y', 'y', [
            [550, portrait ? py(598) : py(358), 'ease-out'],
            [1550, portrait ? py(580) : py(342), 'ease-out'],
          ]),
        ],
      }),
      buildPowerFlowHairline({
        id: 's12-s3-flow',
        name: 'High-Voltage Efficiency Sweep Line',
        grid,
        durationMs: s3Dur,
        yLandscape: 526,
        yPortrait: 880,
        color: PALETTE.amber,
      }),
      ...buildCinematicSubtitleLayers(
        's12-s3',
        [
          { startMs: 250, endMs: 4500, text: 'Before power crosses hundreds of kilometres, transformers step the voltage way up.' },
          { startMs: 4600, endMs: 9200, text: 'Higher voltage lets the exact same power travel with far lower electric current.' },
          { startMs: 9300, endMs: 13800, text: 'Lower current dramatically reduces the energy wasted as heat in overhead lines.' },
        ],
        grid,
      ),
    ],
  };

  // ==========================================================================
  // ACT 4 (14.0s) — Substations & Local Transformers
  // ==========================================================================
  const s4Dur = 14000;
  const scene4: MotionScene = {
    id: 's4',
    name: '4. Substations & Local Transformers',
    durationMs: s4Dur,
    background: { kind: 'noir-stage', color: '#07111a', secondaryColor: '#0e2230', grain: 0.022 },
    effects: { vignette: 0.34, colorGrade: 'cinematic' },
    transition: 'match-dissolve',
    transitionDurationMs: 550,
    camera: makeDriftCamera('s12-s4-cam', s4Dur, { fromZoom: 1.0, toZoom: 1.036 }),
    notes:
      'Near the towns and neighbourhoods where electricity is used, substations step the voltage down. Distribution networks carry it through transformers and local lines toward streets, buildings, and homes.',
    soundCues: [
      { timeMs: 0, label: 'Substation yard transformer hum', kind: 'ambience' },
      { timeMs: 3600, label: 'High-voltage switchyard isolator click', kind: 'click' },
      { timeMs: 9800, label: 'Distribution feeder confirmation ping', kind: 'ping' },
    ],
    layers: [
      ...buildArtPlateBackdropLayers({
        scenePrefix: 's12-s4',
        assetId: 'story12-plate-act4',
        src: STORY_12_PLATE_URLS.act4,
        grid,
        durationMs: s4Dur,
        plateOpacity: 0.8,
        scrimColor: 'rgba(6, 15, 24, 0.66)',
        scaleFrom: 1.02,
        scaleTo: 1.09,
      }),
      buildArchivalFootnoteLayer({
        id: 's12-s4-footnote',
        content: 'STAGE 03 · STEPPING DOWN · 330 kV TRANSMISSION → 11–33 kV DISTRICT → 230/120 V STREET',
        grid,
        durationMs: s4Dur,
      }),
      ...buildBorderlessActHeader({
        scenePrefix: 's12-s4',
        kicker: '04 / STEPPING DOWN',
        title: 'Substations & Local Transformers',
        subtitle: 'Regional yards and neighbourhood transformers step bulk voltage safely down for streets and homes.',
        accentColor: PALETTE.cyan,
        grid,
        durationMs: s4Dur,
        x: safeLeft,
        y: portrait ? py(104) : py(66),
        width: portrait ? safeWidth : px(468),
        titleSize: portrait ? 38 : 30,
      }),
      makeEditorialLayer({
        id: 's12-s4-svg',
        name: 'Sectional Voltage Step-Down Ladder Schematic',
        kind: 'svg',
        x: portrait ? px(360) : px(890),
        y: portrait ? py(486) : py(326),
        width: portrait ? px(590) : px(640),
        height: portrait ? py(320) : py(310),
        zIndex: 6,
        color: PALETTE.inkLight,
        startMs: 650,
        endMs: s4Dur,
        svgConfig: {
          svgMarkup: buildPowerAct4VoltageLadderSvg(layout),
          fit: 'contain',
        },
        tracks: [
          fadeInTrack('s12-s4-svg-op', 650, 1500),
          trackNumber('s12-s4-svg-y', 'y', [
            [650, portrait ? py(504) : py(342), 'ease-out'],
            [1600, portrait ? py(486) : py(326), 'ease-out'],
          ]),
        ],
      }),
      makeEditorialLayer({
        id: 's12-s4-3d-transformer',
        name: 'High-Voltage Substation Transformer (3D)',
        kind: 'object-3d',
        x: portrait ? px(360) : px(264),
        y: portrait ? py(812) : py(398),
        width: portrait ? px(300) : px(276),
        height: portrait ? py(228) : py(216),
        zIndex: 6,
        color: PALETTE.amber,
        startMs: 1900,
        endMs: s4Dur,
        threeConfig: {
          primitive: 'grid-power-transformer',
          lightingPreset: 'editorial-warm',
          accentColor: PALETTE.amber,
          turntable: { axis: 'y', speed: 0.22, easing: 'ease-in-out' },
          animationBehaviors: [{ type: 'rotate', axis: 'y', speed: 0.2 }],
          camera: {
            orbitEnabled: false,
            radius: 4.9,
            elevation: 0.68,
            framingPreset: portrait ? 'portrait' : 'landscape',
          },
        },
        tracks: [fadeInTrack('s12-s4-3d-op', 1900, 2900)],
      }),
      buildPowerFlowHairline({
        id: 's12-s4-flow',
        name: 'Step-Down Substation Distribution Line',
        grid,
        durationMs: s4Dur,
        yLandscape: 534,
        yPortrait: 972,
        color: PALETTE.cyan,
      }),
      ...buildCinematicSubtitleLayers(
        's12-s4',
        [
          { startMs: 250, endMs: 4500, text: 'Near the cities and towns where people live, substations step voltage back down.' },
          { startMs: 4600, endMs: 9200, text: 'Distribution lines fan power outward through regional feeders and local transformers.' },
          { startMs: 9300, endMs: 13800, text: 'Step by step, hundreds of thousands of volts become safe household electricity.' },
        ],
        grid,
      ),
    ],
  };

  // ==========================================================================
  // ACT 5 (14.0s) — Protection, Meter & Wiring (Flipped Blocking)
  // ==========================================================================
  const s5Dur = 14000;
  const scene5: MotionScene = {
    id: 's5',
    name: '5. Protection, Meter & Wiring',
    durationMs: s5Dur,
    background: { kind: 'studio-backdrop', color: '#071019', secondaryColor: '#0e2220', grain: 0.022 },
    effects: { vignette: 0.32, colorGrade: 'cinematic' },
    transition: 'fade',
    transitionDurationMs: 500,
    camera: makeDriftCamera('s12-s5-cam', s5Dur, { fromZoom: 1.0, toZoom: 1.032 }),
    notes:
      'By the time electricity reaches your property, the system has passed through several layers of equipment and protection. A meter records consumption, and your building’s wiring distributes power to outlets and appliances.',
    soundCues: [
      { timeMs: 0, label: 'Clean residential panel room tone', kind: 'ambience' },
      { timeMs: 4000, label: 'Circuit breaker latch click', kind: 'click' },
      { timeMs: 9400, label: 'Smart meter verification ping', kind: 'ping' },
    ],
    layers: [
      buildAtmosphericDepthLayer({
        scenePrefix: 's12-s5',
        grid,
        durationMs: s5Dur,
        color: PALETTE.emerald,
        opacity: 0.22,
      }),
      buildArchivalFootnoteLayer({
        id: 's12-s5-footnote',
        content: 'AT YOUR PROPERTY · PROTECTION RELAYS · CONSUMPTION METER · BREAKER PANEL & WIRING',
        grid,
        durationMs: s5Dur,
      }),
      ...buildBorderlessActHeader({
        scenePrefix: 's12-s5',
        kicker: '05 / AT YOUR PROPERTY',
        title: 'Protection, Meter & Wiring',
        subtitle: 'Safety relays, consumption metering, and circuit breakers route power safely to every outlet.',
        accentColor: PALETTE.emeraldSoft,
        grid,
        durationMs: s5Dur,
        x: portrait ? safeLeft : px(740),
        y: portrait ? py(104) : py(66),
        width: portrait ? safeWidth : px(468),
        titleSize: portrait ? 38 : 30,
      }),
      makeEditorialLayer({
        id: 's12-s5-svg',
        name: 'Property Entry, Meter & Breaker Schematic',
        kind: 'svg',
        x: portrait ? px(360) : px(390),
        y: portrait ? py(796) : py(326),
        width: portrait ? px(590) : px(640),
        height: portrait ? py(320) : py(310),
        zIndex: 6,
        color: PALETTE.inkLight,
        startMs: 650,
        endMs: s5Dur,
        svgConfig: {
          svgMarkup: buildPowerAct5HomeEntrySvg(layout),
          fit: 'contain',
        },
        tracks: [
          fadeInTrack('s12-s5-svg-op', 650, 1500),
          trackNumber('s12-s5-svg-y', 'y', [
            [650, portrait ? py(814) : py(342), 'ease-out'],
            [1600, portrait ? py(796) : py(326), 'ease-out'],
          ]),
        ],
      }),
      makeEditorialLayer({
        id: 's12-s5-3d-breaker',
        name: 'Domestic Breaker Panel & Wall Socket (3D)',
        kind: 'object-3d',
        x: portrait ? px(360) : px(976),
        y: portrait ? py(464) : py(398),
        width: portrait ? px(300) : px(276),
        height: portrait ? py(228) : py(216),
        zIndex: 6,
        color: PALETTE.emerald,
        startMs: 1900,
        endMs: s5Dur,
        threeConfig: {
          primitive: 'domestic-breaker-socket',
          lightingPreset: 'studio',
          accentColor: PALETTE.emerald,
          turntable: { axis: 'y', speed: 0.22, easing: 'ease-in-out' },
          animationBehaviors: [{ type: 'rotate', axis: 'y', speed: 0.2 }],
          camera: {
            orbitEnabled: false,
            radius: 4.8,
            elevation: 0.72,
            framingPreset: portrait ? 'portrait' : 'landscape',
          },
        },
        tracks: [fadeInTrack('s12-s5-3d-op', 1900, 2900)],
      }),
      buildPowerFlowHairline({
        id: 's12-s5-flow',
        name: 'Home Protection & Circuit Flow Line',
        grid,
        durationMs: s5Dur,
        yLandscape: 534,
        yPortrait: 972,
        color: PALETTE.emeraldSoft,
      }),
      ...buildCinematicSubtitleLayers(
        's12-s5',
        [
          { startMs: 250, endMs: 4500, text: 'By the time electricity reaches your home, it has cleared multiple layers of protection.' },
          { startMs: 4600, endMs: 9200, text: 'A utility meter records consumption before current enters your main breaker panel.' },
          { startMs: 9300, endMs: 13800, text: 'From there, protected building circuits distribute power to lights, sockets, and appliances.' },
        ],
        grid,
      ),
    ],
  };

  // ==========================================================================
  // ACT 6 (14.0s) — Real-Time Grid Balance
  // ==========================================================================
  const s6Dur = 14000;
  const scene6: MotionScene = {
    id: 's6',
    name: '6. Real-Time Grid Balance',
    durationMs: s6Dur,
    background: { kind: 'studio-backdrop', color: '#07111b', secondaryColor: '#0e2426', grain: 0.022 },
    effects: { vignette: 0.3, colorGrade: 'cinematic' },
    transition: 'match-dissolve',
    transitionDurationMs: 550,
    camera: makeDriftCamera('s12-s6-cam', s6Dur, { fromZoom: 1.0, toZoom: 1.03 }),
    notes:
      'The grid also has to balance supply and demand. Electricity is used as it is produced, so operators constantly work to keep the system stable. A fault or damaged line can affect a much larger area than the place where the problem began.',
    soundCues: [
      { timeMs: 0, label: 'Regional grid control room resonance', kind: 'ambience' },
      { timeMs: 4400, label: '50/60 Hz frequency equilibrium chime', kind: 'ping' },
      { timeMs: 10200, label: 'Protection relay isolation pulse', kind: 'click' },
    ],
    layers: [
      ...buildArtPlateBackdropLayers({
        scenePrefix: 's12-s6',
        assetId: 'story12-plate-act6',
        src: STORY_12_PLATE_URLS.act6,
        grid,
        durationMs: s6Dur,
        plateOpacity: 0.78,
        scrimColor: 'rgba(6, 15, 24, 0.66)',
        scaleFrom: 1.02,
        scaleTo: 1.08,
      }),
      buildArchivalFootnoteLayer({
        id: 's12-s6-footnote',
        content: 'REAL-TIME CONTROL · SUPPLY = DEMAND SECOND BY SECOND · AUTOMATED FAULT PROTECTION',
        grid,
        durationMs: s6Dur,
      }),
      ...buildBorderlessActHeader({
        scenePrefix: 's12-s6',
        kicker: '06 / SUPPLY = DEMAND',
        title: 'Real-Time Grid Balance',
        accentColor: PALETTE.emeraldSoft,
        grid,
        durationMs: s6Dur,
        x: safeLeft,
        y: portrait ? py(104) : py(68),
        width: portrait ? safeWidth : px(960),
        titleSize: portrait ? 38 : 34,
      }),
      makeEditorialLayer({
        id: 's12-s6-svg',
        name: 'Continuous Grid Balance vs Fault Isolation Schematic',
        kind: 'svg',
        x: Math.round(width / 2),
        y: portrait ? py(580) : py(342),
        width: portrait ? px(600) : px(1120),
        height: portrait ? py(470) : py(264),
        zIndex: 6,
        color: PALETTE.inkLight,
        startMs: 550,
        endMs: s6Dur,
        svgConfig: {
          svgMarkup: buildPowerAct6GridBalanceSvg(layout),
          fit: 'contain',
        },
        tracks: [
          fadeInTrack('s12-s6-svg-op', 550, 1450),
          trackNumber('s12-s6-svg-y', 'y', [
            [550, portrait ? py(598) : py(358), 'ease-out'],
            [1550, portrait ? py(580) : py(342), 'ease-out'],
          ]),
        ],
      }),
      buildPowerFlowHairline({
        id: 's12-s6-flow',
        name: 'Grid Equilibrium Frequency Vector',
        grid,
        durationMs: s6Dur,
        yLandscape: 526,
        yPortrait: 880,
        color: PALETTE.emeraldSoft,
      }),
      ...buildCinematicSubtitleLayers(
        's12-s6',
        [
          { startMs: 250, endMs: 4500, text: 'Electricity is used as it is produced, so supply and demand must stay matched.' },
          { startMs: 4600, endMs: 9200, text: 'Grid operators continuously adjust generation to hold frequency and voltage steady.' },
          { startMs: 9300, endMs: 13800, text: 'Because networks are linked, one damaged line can ripple far beyond where it failed.' },
        ],
        grid,
      ),
    ],
  };

  // ==========================================================================
  // ACT 7 (13.0s) — Two-Phase Obsidian Museum Finale: Simple Switch, Extraordinary Machine
  // ==========================================================================
  const s7Dur = 13000;
  const phaseASplit = 6200;
  const scene7: MotionScene = {
    id: 's7',
    name: '7. Simple Switch, Extraordinary Machine',
    durationMs: s7Dur,
    background: { kind: 'noir-stage', color: '#060a12', secondaryColor: '#151824', grain: 0.022 },
    effects: { vignette: 0.34, colorGrade: 'cinematic' },
    transition: 'fade',
    transitionDurationMs: 600,
    camera: makeDriftCamera('s12-s7-cam', s7Dur, { fromZoom: 1.03, toZoom: 1.0 }),
    notes:
      'The switch is simple. The system behind it is one of the most complex machines powering everyday life.',
    soundCues: [
      { timeMs: 0, label: 'Warm obsidian finale chord', kind: 'ambience' },
      { timeMs: 6200, label: 'Golden resolution bell', kind: 'ping' },
    ],
    layers: [
      buildAtmosphericDepthLayer({
        scenePrefix: 's12-s7',
        grid,
        durationMs: s7Dur,
        color: PALETTE.amber,
        opacity: 0.22,
      }),
      buildArchivalFootnoteLayer({
        id: 's12-s7-footnote',
        content: 'THE POWER GRID · GENERATION · TRANSMISSION · DISTRIBUTION · REAL-TIME BALANCE',
        grid,
        durationMs: s7Dur,
      }),
      // Phase A: Hero 3D Power Transformer Museum Study Turntable
      makeEditorialLayer({
        id: 's12-s7-3d-hero',
        name: 'Power Grid Transformer Museum Study (3D)',
        kind: 'object-3d',
        x: Math.round(width / 2),
        y: portrait ? py(470) : py(264),
        width: portrait ? px(420) : px(410),
        height: portrait ? py(330) : py(276),
        zIndex: 6,
        color: PALETTE.amber,
        startMs: 0,
        endMs: phaseASplit,
        threeConfig: {
          primitive: 'grid-power-transformer',
          lightingPreset: 'soft-product',
          accentColor: PALETTE.amber,
          turntable: { axis: 'y', speed: 0.24, easing: 'ease-in-out' },
          animationBehaviors: [{ type: 'rotate', axis: 'y', speed: 0.2 }],
          camera: {
            orbitEnabled: false,
            radius: 4.7,
            elevation: 0.7,
            framingPreset: portrait ? 'portrait' : 'landscape',
          },
        },
        tracks: [fadeInOutTrack('s12-s7-3d-op', 0, 900, phaseASplit - 900, phaseASplit, 1)],
      }),
      makeEditorialLayer({
        id: 's12-s7-banner',
        name: 'Finale Grid Architecture Banner',
        kind: 'text',
        x: Math.round(width / 2),
        y: portrait ? py(690) : py(448),
        width: portrait ? safeWidth : px(980),
        height: py(38),
        anchorX: 0.5,
        anchorY: 0.5,
        zIndex: 10,
        color: PALETTE.gold,
        startMs: 700,
        endMs: phaseASplit - 100,
        textConfig: {
          content: 'GENERATION  ·  HIGH-VOLTAGE GRID  ·  REAL-TIME BALANCE',
          fontFamily: '"IBM Plex Mono", monospace',
          fontSize: fs(18),
          fontWeight: 700,
          align: 'center',
          letterSpacing: 1.5,
          lineHeight: 1.25,
          revealMode: 'none',
        },
        tracks: [fadeInOutTrack('s12-s7-b-op', 700, 1500, phaseASplit - 900, phaseASplit - 100, 0.94)],
      }),
      buildPowerFlowHairline({
        id: 's12-s7-phasea-rule',
        name: 'Phase A Energy Signal Hairline',
        grid,
        durationMs: phaseASplit,
        yLandscape: 500,
        yPortrait: 760,
        color: PALETTE.gold,
        startMs: 600,
        endMs: phaseASplit - 100,
      }),
      // Phase B: Borderless Closing Editorial Thesis
      makeEditorialLayer({
        id: 's12-s7-eyebrow',
        name: 'Closing Infrastructure Eyebrow',
        kind: 'text',
        x: Math.round(width / 2),
        y: portrait ? py(364) : py(184),
        width: portrait ? safeWidth : px(920),
        height: py(32),
        anchorX: 0.5,
        anchorY: 0.5,
        zIndex: 10,
        color: PALETTE.gold,
        startMs: phaseASplit + 150,
        endMs: s7Dur,
        textConfig: {
          content: 'THE POWER GRID · HUMANITY’S LARGEST MACHINE',
          fontFamily: '"IBM Plex Mono", monospace',
          fontSize: fs(17),
          fontWeight: 700,
          align: 'center',
          letterSpacing: 2.0,
          lineHeight: 1.2,
          revealMode: 'none',
        },
        tracks: [fadeInTrack('s12-s7-ey-op', phaseASplit + 150, phaseASplit + 900)],
      }),
      makeEditorialLayer({
        id: 's12-s7-title',
        name: 'Closing Power Grid Statement',
        kind: 'text',
        x: Math.round(width / 2),
        y: portrait ? py(546) : py(296),
        width: portrait ? safeWidth : px(1020),
        height: portrait ? py(270) : py(144),
        anchorX: 0.5,
        anchorY: 0.5,
        zIndex: 10,
        color: PALETTE.inkLight,
        startMs: phaseASplit + 400,
        endMs: s7Dur,
        textConfig: {
          content: 'The switch is simple. The system behind it is one of the most complex machines people use every day.',
          fontFamily: '"Playfair Display", Georgia, serif',
          fontSize: fs(portrait ? 31 : 38),
          fontWeight: 700,
          align: 'center',
          letterSpacing: -0.4,
          lineHeight: 1.22,
          revealMode: 'none',
        },
        tracks: [
          fadeInTrack('s12-s7-t-op', phaseASplit + 400, phaseASplit + 1300),
          trackNumber('s12-s7-t-y', 'y', [
            [phaseASplit + 400, portrait ? py(564) : py(312), 'ease-out'],
            [phaseASplit + 1500, portrait ? py(546) : py(296), 'ease-out'],
          ]),
        ],
      }),
      makeEditorialLayer({
        id: 's12-s7-rule',
        name: 'Closing Thesis Golden Hairline',
        kind: 'path',
        x: Math.round(width / 2),
        y: portrait ? py(716) : py(404),
        width: portrait ? px(420) : px(820),
        height: 8,
        zIndex: 10,
        color: PALETTE.gold,
        startMs: phaseASplit + 700,
        endMs: s7Dur,
        pathConfig: {
          points: [
            { x: 0, y: 0.5 },
            { x: 1, y: 0.5 },
          ],
          strokeColor: PALETTE.gold,
          strokeWidth: 2.2,
          glow: true,
          arrowHead: false,
        },
        tracks: [
          trackNumber('s12-s7-r-p', 'pathProgress', [
            [phaseASplit + 700, 0, 'ease-out'],
            [s7Dur - 600, 1, 'ease-out'],
          ]),
        ],
      }),
      ...buildCinematicSubtitleLayers(
        's12-s7',
        [
          { startMs: 250, endMs: 4300, text: 'From spinning turbines and high-voltage corridors to neighbourhood transformers...' },
          { startMs: 4400, endMs: 8600, text: 'The light switch beside your hand is effortless by design.' },
          { startMs: 8700, endMs: 12800, text: 'Behind it runs one of the most complex machines humanity uses every day.' },
        ],
        grid,
      ),
    ],
  };

  return [scene1, scene2, scene3, scene4, scene5, scene6, scene7];
}

export function createPowerGridFlagshipProject(options: FlagshipShowcaseBuildOptions = {}): MotionProject {
  const aspectRatio = options.aspectRatio === '9:16' ? '9:16' : '16:9';
  const width = options.width ?? (aspectRatio === '9:16' ? 720 : 1280);
  const height = options.height ?? (aspectRatio === '9:16' ? 1280 : 720);
  const fps: 24 | 25 | 30 | 60 =
    options.fps === 24 || options.fps === 25 || options.fps === 30 || options.fps === 60 ? options.fps : 30;
  const now = new Date().toISOString();

  const landscapeScenes = buildStory12ScenesForDimensions(
    aspectRatio === '16:9' ? width : 1280,
    aspectRatio === '16:9' ? height : 720,
  );
  const portraitScenes = buildStory12ScenesForDimensions(
    aspectRatio === '9:16' ? width : 720,
    aspectRatio === '9:16' ? height : 1280,
  );
  const activeScenes =
    aspectRatio === '9:16' && width === 720 && height === 1280
      ? portraitScenes
      : aspectRatio === '16:9' && width === 1280 && height === 720
        ? landscapeScenes
        : buildStory12ScenesForDimensions(width, height);

  let cursorMs = 0;
  const narrationSegments = activeScenes.map(scene => {
    const seg = {
      sceneId: scene.id,
      startMs: cursorMs,
      durationMs: scene.durationMs,
      text: scene.notes ?? scene.name,
      language: 'English',
    };
    cursorMs += scene.durationMs;
    return seg;
  });

  return {
    id: options.projectId || `story-12-power-grid-${aspectRatio.replace(':', 'x')}`,
    title: 'How Electricity Reaches Your Socket',
    schemaVersion: 1,
    createdAt: now,
    updatedAt: now,
    revision: 1,
    templateId: STORY_12_ID,
    aspectRatio,
    width,
    height,
    fps,
    assets: [
      ...STORY_12_STATIC_ASSETS.map(asset => ({ ...asset })),
      ...STORY_12_AUDIO_ASSETS.map(asset => ({ ...asset })),
    ],
    scenes: activeScenes,
    audioTracks: STORY_12_AUDIO_TRACKS.map(track => ({
      ...track,
      ...(track.ducking ? { ducking: { ...track.ducking } } : {}),
    })),
    aspectVariants: {
      '16:9': { width: aspectRatio === '16:9' ? width : 1280, height: aspectRatio === '16:9' ? height : 720, scenes: landscapeScenes },
      '9:16': { width: aspectRatio === '9:16' ? width : 720, height: aspectRatio === '9:16' ? height : 1280, scenes: portraitScenes },
    },
    aiMeta: {
      prompt: 'How Electricity Reaches Your Socket',
      modelUsed: 'flagship-showcase-director',
      sourceStoryId: STORY_12_ID,
      primaryStyleId: 'technical-3d-cutaway',
      styleName: 'Prestige Electrical Infrastructure Editorial Documentary',
      language: 'English',
      voiceoverVoice: 'Charon',
      scoreMood: 'scientific-ambient',
      narrationScript: narrationSegments.map(segment => segment.text).join(' '),
      narrationSegments,
      sourceAccuracyNote: POWER_GRID_SOURCE_ACCURACY_NOTE,
      productionBible: {
        palette: ['#070b14', '#0e2230', '#facc15', '#f59e0b', '#38bdf8', '#10b981', '#f8fafc'],
        lighting: 'Industrial twilight blue-hour photography illuminated by warm tungsten switch glow, copper coil highlights, and precision cyan telemetry.',
        cameraMotif: 'Measured Keynote editorial push-ins tracing energy from wall toggle and turbine hall across high-voltage towers, substations, and domestic circuit breakers.',
        characters: [],
      },
    },
  };
}

export const STORY_12_FLAGSHIP_DIRECTOR: FlagshipShowcaseDirector = {
  storyId: STORY_12_ID,
  meta: {
    storyId: STORY_12_ID,
    showcaseId: 'showcase-how-electricity-reaches-socket',
    eyebrow: 'INFRASTRUCTURE · FLAGSHIP EDITION',
    title: 'How Electricity Reaches Your Socket',
    summary:
      'Seven-act prestige engineering documentary with synced documentary voiceover and auto-ducked ambient score tracing electricity from power station turbines and high-voltage step-up physics through regional substations, domestic meters and breaker panels, and real-time grid frequency balance.',
    visualStyle: 'Prestige Industrial Editorial · 3D Transformer, Turbine & Breaker + Synced Voiceover',
    formatLabel: '16:9 / 9:16',
    capabilities: [
      'Synced 7-act documentary voiceover (Charon) & auto-ducked score',
      '4 bespoke zero-text power grid photography plates',
      '3D PBR Substation Transformer, Turbine & Breaker Panel',
      'I²R step-up physics, voltage ladder & 50/60 Hz grid balance',
    ],
    thumbnailUrl: STORY_12_PLATE_URLS.gallery,
    previewTimeMs: 4200,
    supportsPortraitVariant: true,
  },
  buildProject: createPowerGridFlagshipProject,
};

registerFlagshipShowcaseDirector(STORY_12_FLAGSHIP_DIRECTOR);
