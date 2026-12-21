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
  buildTrafficAct1PhantomCascadeSvg,
  buildTrafficAct2ClearRoadAuditSvg,
  buildTrafficAct3ReactionCurveSvg,
  buildTrafficAct4SpaceTimeWaveSvg,
  buildTrafficAct5TriggersSvg,
  buildTrafficAct6DampingProtocolSvg,
  type TrafficSchematicLayout,
} from './story11TrafficSchematics';
import type { MotionLayer, MotionProject, MotionScene } from './motionTypes';

export const STORY_11_ID = 'story-11-traffic-without-accident';

export const STORY_11_PLATE_URLS = {
  act1: '/assets/motion/showcases/story-11/act1-dusk-freeway.jpg',
  act3: '/assets/motion/showcases/story-11/act3-brake-cascade.jpg',
  act4: '/assets/motion/showcases/story-11/act4-ring-road.jpg',
  act6: '/assets/motion/showcases/story-11/act6-smooth-flow.jpg',
  gallery: '/assets/motion/showcases/story-11/gallery-keyart.jpg',
} as const;

const STORY_11_STATIC_ASSETS = [
  createStaticImageAsset('story11-plate-act1', 'Act 1 Dusk Expressway Aerial Plate', STORY_11_PLATE_URLS.act1, 1_046_000),
  createStaticImageAsset('story11-plate-act3', 'Act 3 Crimson Brake Cascade Plate', STORY_11_PLATE_URLS.act3, 822_000),
  createStaticImageAsset('story11-plate-act4', 'Act 4 Circular Ring-Road Wave Plate', STORY_11_PLATE_URLS.act4, 1_126_000),
  createStaticImageAsset('story11-plate-act6', 'Act 6 Golden-Hour Laminar Highway Plate', STORY_11_PLATE_URLS.act6, 890_000),
];

const PALETTE = {
  crimson: '#ef4444',
  crimsonSoft: '#f87171',
  amber: '#fbbf24',
  sky: '#38bdf8',
  emerald: '#34d399',
  emeraldHero: '#10b981',
  inkLight: '#f8fafc',
} as const;

const FORBIDDEN_TRAFFIC_ASSETS = ['orbital-satellite', 'jet-727', 'control-tower'];

/**
 * Builds the grounded dark highway corridor + animated vehicle-car convoy cleanly positioned
 * in the dedicated highway band above the subtitle zone and below the schematic/3D zone.
 * Preserves 100% of required visual-recovery physics invariants (moving cars, sequential
 * backward brake-light cascade, and right-to-left backward shockwave arrow).
 */
function buildHighwayConvoyLayers(opts: {
  scenePrefix: string;
  grid: EditorialGrid;
  durationMs: number;
  behavior: 'braking-wave' | 'convoy-flow' | 'smooth-flow';
  laneCount: number;
  roadPreset: 'city-skyline' | 'industrial-grid' | 'mountain-valley';
  accentColor: string;
}): MotionLayer[] {
  const { scenePrefix, grid, durationMs, behavior, laneCount, roadPreset, accentColor } = opts;
  const { portrait, px, py, width } = grid;

  // Dedicated non-overlapping highway deck band (above caption box, below schematic/3D)
  const roadY = portrait ? py(944) : py(504);
  const roadH = portrait ? py(128) : py(112);
  const carY = portrait ? py(948) : py(508);
  const carW = portrait ? px(152) : px(162);
  const carH = portrait ? py(78) : py(72);

  const layers: MotionLayer[] = [
    makeEditorialLayer({
      id: `${scenePrefix}-road-env`,
      name: 'Grounded Highway Corridor Deck',
      kind: 'environment',
      x: Math.round(width / 2),
      y: roadY,
      width,
      height: roadH,
      zIndex: 3,
      opacity: 0.94,
      color: '#1e293b',
      startMs: 0,
      endMs: durationMs,
      environmentConfig: {
        preset: roadPreset,
        timeOfDay: 'dusk',
        skyColor: '#08101c',
        midColor: '#111b2d',
        groundColor: '#111827',
        accentColor,
        roadCorridor: true,
        laneCount,
        ambientMotion: 0.45,
      },
      tracks: [],
    }),
  ];

  // Ordered Lead (rightmost) -> Rear (leftmost) so brakeLightAtMs strictly increases backwards
  const carSpecs = portrait
    ? [
        { startX: px(494), endX: px(608), color: '#e2e8f0', brakeAt: 1600 },
        { startX: px(312), endX: px(426), color: '#94a3b8', brakeAt: 3100 },
        { startX: px(130), endX: px(244), color: '#cbd5e1', brakeAt: 4600 },
      ]
    : [
        { startX: px(840), endX: px(1100), color: '#e2e8f0', brakeAt: 1500 },
        { startX: px(620), endX: px(880), color: '#94a3b8', brakeAt: 2800 },
        { startX: px(400), endX: px(660), color: '#cbd5e1', brakeAt: 4100 },
        { startX: px(180), endX: px(440), color: '#64748b', brakeAt: 5400 },
      ];

  const isBraking = behavior === 'braking-wave';
  carSpecs.forEach((spec, idx) => {
    const midTime = Math.round(durationMs * 0.45);
    const resumeTime = Math.round(durationMs * 0.72);
    const midX = isBraking
      ? Math.round(spec.startX + (spec.endX - spec.startX) * (0.48 - idx * 0.05))
      : Math.round((spec.startX + spec.endX) / 2);
    const holdX = isBraking
      ? Math.round(midX + (spec.endX - spec.startX) * (idx === 0 ? 0.24 : 0.06))
      : Math.round(spec.startX + (spec.endX - spec.startX) * 0.72);

    layers.push(
      makeEditorialLayer({
        id: `${scenePrefix}-car-${idx + 1}`,
        name: `Highway Vehicle ${idx + 1}`,
        kind: 'illustration',
        x: spec.startX,
        y: carY,
        width: carW,
        height: carH,
        zIndex: 8,
        color: spec.color,
        startMs: 0,
        endMs: durationMs,
        illustrationConfig: {
          preset: 'vehicle-car',
          accentColor: spec.color,
          secondaryColor: isBraking ? '#ef4444' : '#38bdf8',
          ...(isBraking ? { brakeLightAtMs: spec.brakeAt } : {}),
        },
        tracks: [
          trackNumber(`${scenePrefix}-car-${idx + 1}-x`, 'x', [
            [0, spec.startX, 'linear'],
            [midTime, midX, 'ease-out'],
            [resumeTime, holdX, isBraking ? 'ease-in-out' : 'linear'],
            [durationMs, spec.endX, 'ease-out'],
          ]),
        ],
      }),
    );
  });

  if (isBraking) {
    layers.push(
      makeEditorialLayer({
        id: `${scenePrefix}-backward-wave`,
        name: 'Backward Brake Shockwave Arrow',
        kind: 'path',
        x: Math.round(width / 2),
        y: portrait ? py(886) : py(456),
        width: portrait ? px(520) : px(920),
        height: 16,
        zIndex: 9,
        color: PALETTE.crimson,
        startMs: 1600,
        endMs: durationMs,
        pathConfig: {
          // Right-to-left (x: 1 -> 0) opposing forward car travel
          points: [
            { x: 1, y: 0.5 },
            { x: 0, y: 0.5 },
          ],
          strokeColor: PALETTE.crimson,
          strokeWidth: 3.2,
          glow: true,
          arrowHead: true,
        },
        tracks: [
          trackNumber(`${scenePrefix}-bw-prog`, 'pathProgress', [
            [1600, 0, 'ease-out'],
            [Math.round(durationMs * 0.65), 0.78, 'ease-in-out'],
            [durationMs - 600, 1, 'ease-out'],
          ]),
        ],
      }),
    );
  } else {
    layers.push(
      makeEditorialLayer({
        id: `${scenePrefix}-forward-flow`,
        name: 'Forward Traffic Flow Vector',
        kind: 'path',
        x: Math.round(width / 2),
        y: portrait ? py(886) : py(456),
        width: portrait ? px(520) : px(920),
        height: 16,
        zIndex: 9,
        color: accentColor,
        startMs: 1600,
        endMs: durationMs,
        pathConfig: {
          // Left-to-right (x: 0 -> 1) aligned with forward convoy velocity
          points: [
            { x: 0, y: 0.5 },
            { x: 1, y: 0.5 },
          ],
          strokeColor: accentColor,
          strokeWidth: 2.8,
          glow: true,
          arrowHead: true,
        },
        tracks: [
          trackNumber(`${scenePrefix}-ff-prog`, 'pathProgress', [
            [1600, 0, 'ease-out'],
            [Math.round(durationMs * 0.55), 0.65, 'linear'],
            [durationMs - 600, 1, 'ease-out'],
          ]),
        ],
      }),
    );
  }

  return layers;
}

function buildStory11ScenesForDimensions(width: number, height: number): MotionScene[] {
  const grid = createEditorialGrid(width, height);
  const { portrait, px, py, fs, safeLeft, safeWidth } = grid;
  const layout: TrafficSchematicLayout = portrait ? 'portrait' : 'landscape';

  // ==========================================================================
  // ACT 1 (13.0s) — Crawling on a Clear Road
  // ==========================================================================
  const s1Dur = 13000;
  const scene1: MotionScene = {
    id: 's1',
    name: '1. Crawling on a Clear Road',
    durationMs: s1Dur,
    background: { kind: 'noir-stage', color: '#070b14', secondaryColor: '#1a0c12', grain: 0.024 },
    effects: { vignette: 0.34, colorGrade: 'cinematic' },
    transition: 'fade',
    transitionDurationMs: 500,
    camera: makeDriftCamera('s11-s1-cam', s1Dur, { fromZoom: 1.0, toZoom: 1.032 }),
    notes:
      'You are moving through traffic. The road ahead looks clear. Then the car in front slows down. You brake. The driver behind you brakes harder. A few seconds later, the entire road is crawling.',
    soundCues: [
      { timeMs: 0, label: 'Evening expressway wind & ambient flow', kind: 'ambience' },
      { timeMs: 1500, label: 'Lead brake tap click', kind: 'click' },
      { timeMs: 4100, label: 'Trailing cascade pulse', kind: 'ping' },
      { timeMs: 10800, label: 'Editorial transition sweep', kind: 'whoosh' },
    ],
    productionDirection: {
      requiredSubjects: [
        {
          id: 'highway-cars',
          label: 'Highway vehicles',
          role: 'primary',
          semanticConcept: 'cars driving on highway',
          preferredAssetId: 'vehicle-car',
          mustAnimate: true,
          behavior: 'braking-wave',
          count: 5,
          minAreaRatio: 0.012,
        },
      ],
      environmentSpec: {
        setting: 'multi-lane urban highway',
        groundPlane: 'road',
        roadCorridor: true,
        laneCount: 2,
        required: true,
      },
      visualAcceptance: {
        requireAllPrimarySubjects: true,
        requireSubjectMotion: true,
        forbiddenAssetIds: FORBIDDEN_TRAFFIC_ASSETS,
      },
    },
    layers: [
      ...buildArtPlateBackdropLayers({
        scenePrefix: 's11-s1',
        assetId: 'story11-plate-act1',
        src: STORY_11_PLATE_URLS.act1,
        grid,
        durationMs: s1Dur,
        plateOpacity: 0.82,
        scrimColor: 'rgba(7, 10, 18, 0.64)',
        scaleFrom: 1.02,
        scaleTo: 1.08,
      }),
      buildArchivalFootnoteLayer({
        id: 's11-s1-footnote',
        content: 'TRAFFIC PHYSICS EXPLAINER · PHANTOM CONGESTION DYNAMICS',
        grid,
        durationMs: s1Dur,
      }),
      ...buildBorderlessActHeader({
        scenePrefix: 's11-s1',
        kicker: '01 / THE PHANTOM JAM',
        title: 'Crawling on a Clear Road',
        subtitle: 'One brief brake tap ripples backwards until an unobstructed highway grinds to a halt.',
        accentColor: PALETTE.crimsonSoft,
        grid,
        durationMs: s1Dur,
        x: safeLeft,
        y: portrait ? py(104) : py(66),
        width: portrait ? safeWidth : px(468),
        titleSize: portrait ? 38 : 30,
      }),
      makeEditorialLayer({
        id: 's11-s1-svg',
        name: 'Phantom Jam Amplification Schematic',
        kind: 'svg',
        x: portrait ? px(360) : px(890),
        y: portrait ? py(468) : py(262),
        width: portrait ? px(590) : px(636),
        height: portrait ? py(318) : py(310),
        zIndex: 6,
        color: '#f8fafc',
        startMs: 650,
        endMs: s1Dur,
        svgConfig: {
          svgMarkup: buildTrafficAct1PhantomCascadeSvg(layout),
          fit: 'contain',
        },
        tracks: [
          fadeInTrack('s11-s1-svg-op', 650, 1550),
          trackNumber('s11-s1-svg-y', 'y', [
            [650, portrait ? py(486) : py(278), 'ease-out'],
            [1650, portrait ? py(468) : py(262), 'ease-out'],
          ]),
        ],
      }),
      makeEditorialLayer({
        id: 's11-s1-3d-car',
        name: 'Highway Sedan Brake Study (3D)',
        kind: 'object-3d',
        x: portrait ? px(360) : px(264),
        y: portrait ? py(744) : py(364),
        width: portrait ? px(260) : px(248),
        height: portrait ? py(190) : py(154),
        zIndex: 6,
        color: PALETTE.crimson,
        startMs: 2200,
        endMs: s1Dur,
        threeConfig: {
          primitive: 'highway-sedan-brake',
          lightingPreset: 'dramatic-noir',
          accentColor: PALETTE.crimson,
          turntable: { axis: 'y', speed: 0.22, easing: 'ease-in-out' },
          animationBehaviors: [{ type: 'rotate', axis: 'y', speed: 0.2 }],
          camera: {
            orbitEnabled: false,
            radius: 4.8,
            elevation: 0.65,
            framingPreset: portrait ? 'portrait' : 'landscape',
          },
        },
        tracks: [fadeInTrack('s11-s1-3d-op', 2200, 3200)],
      }),
      ...buildHighwayConvoyLayers({
        scenePrefix: 's11-s1',
        grid,
        durationMs: s1Dur,
        behavior: 'braking-wave',
        laneCount: 2,
        roadPreset: 'city-skyline',
        accentColor: PALETTE.crimson,
      }),
      ...buildCinematicSubtitleLayers(
        's11-s1',
        [
          { startMs: 250, endMs: 3300, text: 'You are cruising down an open highway. The road ahead looks completely clear.' },
          { startMs: 3400, endMs: 6500, text: 'Then the car in front taps its brakes. You brake. The driver behind you brakes harder.' },
          { startMs: 6600, endMs: 9700, text: 'Within seconds, crimson brake lights ripple backwards down the lane.' },
          { startMs: 9800, endMs: 12800, text: 'And the entire highway slows to a crawl without a single obstacle in sight.' },
        ],
        grid,
      ),
    ],
  };

  // ==========================================================================
  // ACT 2 (13.0s) — No Accident. No Roadblock.
  // ==========================================================================
  const s2Dur = 13000;
  const scene2: MotionScene = {
    id: 's2',
    name: '2. No Accident. No Roadblock.',
    durationMs: s2Dur,
    background: { kind: 'studio-backdrop', color: '#070e1a', secondaryColor: '#0e1d30', grain: 0.024 },
    effects: { vignette: 0.32, colorGrade: 'cinematic' },
    transition: 'match-dissolve',
    transitionDurationMs: 500,
    camera: makeDriftCamera('s11-s2-cam', s2Dur, { fromZoom: 1.0, toZoom: 1.028 }),
    notes: 'There may be no accident. No broken-down vehicle. No roadblock. So what caused the jam?',
    soundCues: [
      { timeMs: 0, label: 'Quiet analytical studio bed', kind: 'ambience' },
      { timeMs: 3600, label: 'Checklist audit click', kind: 'click' },
      { timeMs: 8400, label: 'Diagnostic reveal ping', kind: 'ping' },
    ],
    productionDirection: {
      requiredSubjects: [
        {
          id: 'clear-road-cars',
          label: 'Vehicles on clear highway',
          role: 'primary',
          semanticConcept: 'cars on clear road',
          preferredAssetId: 'vehicle-car',
          mustAnimate: true,
          behavior: 'convoy-flow',
          count: 4,
          minAreaRatio: 0.01,
        },
      ],
      environmentSpec: {
        setting: 'clear open highway deck',
        groundPlane: 'road',
        roadCorridor: true,
        laneCount: 1,
        required: true,
      },
      visualAcceptance: {
        requireAllPrimarySubjects: true,
        requireSubjectMotion: true,
        forbiddenAssetIds: FORBIDDEN_TRAFFIC_ASSETS,
      },
    },
    layers: [
      buildAtmosphericDepthLayer({
        scenePrefix: 's11-s2',
        grid,
        durationMs: s2Dur,
        color: PALETTE.sky,
        opacity: 0.22,
      }),
      buildArchivalFootnoteLayer({
        id: 's11-s2-footnote',
        content: 'CORRIDOR FORENSICS · ZERO PHYSICAL OBSTRUCTIONS',
        grid,
        durationMs: s2Dur,
      }),
      ...buildBorderlessActHeader({
        scenePrefix: 's11-s2',
        kicker: '02 / THE PUZZLE',
        title: 'No Accident. No Roadblock.',
        accentColor: PALETTE.sky,
        grid,
        durationMs: s2Dur,
        x: safeLeft,
        y: portrait ? py(104) : py(66),
        width: portrait ? safeWidth : px(880),
        titleSize: portrait ? 38 : 34,
      }),
      makeEditorialLayer({
        id: 's11-s2-svg',
        name: 'Clear Road Obstacle Audit Schematic',
        kind: 'svg',
        x: Math.round(width / 2),
        y: portrait ? py(556) : py(286),
        width: portrait ? px(600) : px(1120),
        height: portrait ? py(472) : py(258),
        zIndex: 6,
        color: '#f8fafc',
        startMs: 550,
        endMs: s2Dur,
        svgConfig: {
          svgMarkup: buildTrafficAct2ClearRoadAuditSvg(layout),
          fit: 'contain',
        },
        tracks: [
          fadeInTrack('s11-s2-svg-op', 550, 1450),
          trackNumber('s11-s2-svg-y', 'y', [
            [550, portrait ? py(574) : py(300), 'ease-out'],
            [1550, portrait ? py(556) : py(286), 'ease-out'],
          ]),
        ],
      }),
      ...buildHighwayConvoyLayers({
        scenePrefix: 's11-s2',
        grid,
        durationMs: s2Dur,
        behavior: 'convoy-flow',
        laneCount: 1,
        roadPreset: 'industrial-grid',
        accentColor: PALETTE.sky,
      }),
      ...buildCinematicSubtitleLayers(
        's11-s2',
        [
          { startMs: 250, endMs: 4200, text: 'When you finally crawl past the slowdown, there is nothing there.' },
          { startMs: 4300, endMs: 8500, text: 'No crash. No stalled vehicle on the shoulder. No closed lane.' },
          { startMs: 8600, endMs: 12800, text: 'So if nothing blocked the asphalt, what brought everyone to a standstill?' },
        ],
        grid,
      ),
    ],
  };

  // ==========================================================================
  // ACT 3 (14.0s) — The Reaction Delay Chain
  // ==========================================================================
  const s3Dur = 14000;
  const scene3: MotionScene = {
    id: 's3',
    name: '3. The Reaction Delay Chain',
    durationMs: s3Dur,
    background: { kind: 'noir-stage', color: '#0c0910', secondaryColor: '#240f15', grain: 0.025 },
    effects: { vignette: 0.35, colorGrade: 'cinematic' },
    transition: 'fade',
    transitionDurationMs: 500,
    camera: makeDriftCamera('s11-s3-cam', s3Dur, { fromZoom: 1.0, toZoom: 1.036 }),
    notes:
      'One explanation is a traffic wave. Every driver reacts to the vehicle ahead, but not instantly. There is a small delay. If one driver slows down, the next may slow down a little more to create a safe gap. The next does the same.',
    soundCues: [
      { timeMs: 0, label: 'Twilight traffic rumble bed', kind: 'ambience' },
      { timeMs: 2800, label: 'Reaction delay telemetry click', kind: 'click' },
      { timeMs: 8200, label: 'Speed-drop cascade ping', kind: 'ping' },
    ],
    productionDirection: {
      requiredSubjects: [
        {
          id: 'reaction-chain-cars',
          label: 'Decelerating vehicle queue',
          role: 'primary',
          semanticConcept: 'cars braking in sequence',
          preferredAssetId: 'vehicle-car',
          mustAnimate: true,
          behavior: 'braking-wave',
          count: 4,
          minAreaRatio: 0.01,
        },
      ],
      environmentSpec: {
        setting: 'instrumented highway lane',
        groundPlane: 'road',
        roadCorridor: true,
        laneCount: 1,
        required: true,
      },
      visualAcceptance: {
        requireAllPrimarySubjects: true,
        requireSubjectMotion: true,
        forbiddenAssetIds: FORBIDDEN_TRAFFIC_ASSETS,
      },
    },
    layers: [
      ...buildArtPlateBackdropLayers({
        scenePrefix: 's11-s3',
        assetId: 'story11-plate-act3',
        src: STORY_11_PLATE_URLS.act3,
        grid,
        durationMs: s3Dur,
        plateOpacity: 0.8,
        scrimColor: 'rgba(10, 7, 12, 0.66)',
        scaleFrom: 1.02,
        scaleTo: 1.08,
      }),
      buildArchivalFootnoteLayer({
        id: 's11-s3-footnote',
        content: 'HUMAN PERCEPTION LAG · OVER-CORRECTION AMPLIFICATION',
        grid,
        durationMs: s3Dur,
      }),
      ...buildBorderlessActHeader({
        scenePrefix: 's11-s3',
        kicker: '03 / REACTION DELAY',
        title: 'Each Driver Brakes a Little Harder',
        subtitle: 'A one-second reaction delay turns a minor 8 km/h dip into a full zero-speed stop nine cars back.',
        accentColor: PALETTE.amber,
        grid,
        durationMs: s3Dur,
        x: safeLeft,
        y: portrait ? py(104) : py(66),
        width: portrait ? safeWidth : px(468),
        titleSize: portrait ? 38 : 30,
      }),
      makeEditorialLayer({
        id: 's11-s3-svg',
        name: 'Queue Speed-Drop Telemetry Curve',
        kind: 'svg',
        x: portrait ? px(360) : px(890),
        y: portrait ? py(468) : py(262),
        width: portrait ? px(590) : px(636),
        height: portrait ? py(318) : py(310),
        zIndex: 6,
        color: '#f8fafc',
        startMs: 650,
        endMs: s3Dur,
        svgConfig: {
          svgMarkup: buildTrafficAct3ReactionCurveSvg(layout),
          fit: 'contain',
        },
        tracks: [
          fadeInTrack('s11-s3-svg-op', 650, 1550),
          trackNumber('s11-s3-svg-y', 'y', [
            [650, portrait ? py(486) : py(278), 'ease-out'],
            [1650, portrait ? py(468) : py(262), 'ease-out'],
          ]),
        ],
      }),
      makeEditorialLayer({
        id: 's11-s3-3d-car',
        name: 'Braking Sedan Telemetry Prop (3D)',
        kind: 'object-3d',
        x: portrait ? px(360) : px(264),
        y: portrait ? py(744) : py(364),
        width: portrait ? px(260) : px(248),
        height: portrait ? py(190) : py(154),
        zIndex: 6,
        color: PALETTE.amber,
        startMs: 2200,
        endMs: s3Dur,
        threeConfig: {
          primitive: 'highway-sedan-brake',
          lightingPreset: 'dramatic-noir',
          accentColor: PALETTE.crimson,
          turntable: { axis: 'y', speed: 0.24, easing: 'ease-in-out' },
          animationBehaviors: [{ type: 'rotate', axis: 'y', speed: 0.2 }],
          camera: {
            orbitEnabled: false,
            radius: 4.7,
            elevation: 0.68,
            framingPreset: portrait ? 'portrait' : 'landscape',
          },
        },
        tracks: [fadeInTrack('s11-s3-3d-op', 2200, 3200)],
      }),
      ...buildHighwayConvoyLayers({
        scenePrefix: 's11-s3',
        grid,
        durationMs: s3Dur,
        behavior: 'braking-wave',
        laneCount: 1,
        roadPreset: 'city-skyline',
        accentColor: PALETTE.crimson,
      }),
      ...buildCinematicSubtitleLayers(
        's11-s3',
        [
          { startMs: 250, endMs: 3600, text: 'The culprit is a traffic wave fueled by tiny human reaction delays.' },
          { startMs: 3700, endMs: 7000, text: 'No driver reacts instantaneously—it takes roughly a second to notice brake lights.' },
          { startMs: 7100, endMs: 10500, text: 'To stay safe, each trailing driver brakes slightly harder than the car ahead.' },
          { startMs: 10600, endMs: 13800, text: 'From 72 km/h down to 45, then 12, until Car 9 comes to a complete standstill.' },
        ],
        grid,
      ),
    ],
  };

  // ==========================================================================
  // ACT 4 (15.0s) — A Wave Travelling Backwards
  // ==========================================================================
  const s4Dur = 15000;
  const scene4: MotionScene = {
    id: 's4',
    name: '4. A Wave Travelling Backwards',
    durationMs: s4Dur,
    background: { kind: 'noir-stage', color: '#070b14', secondaryColor: '#1f0d16', grain: 0.025 },
    effects: { vignette: 0.35, colorGrade: 'cinematic' },
    transition: 'match-dissolve',
    transitionDurationMs: 550,
    camera: makeDriftCamera('s11-s4-cam', s4Dur, { fromZoom: 1.0, toZoom: 1.035 }),
    notes:
      'That small disturbance can grow as it travels backwards through the line of cars. The traffic wave moves in the opposite direction to the vehicles themselves. Drivers at the back may come to a complete stop even though the original driver has already accelerated again.',
    soundCues: [
      { timeMs: 0, label: 'Deep architectural traffic pulse', kind: 'ambience' },
      { timeMs: 3400, label: 'Backward shockwave sweep', kind: 'whoosh' },
      { timeMs: 11200, label: 'Wave velocity marker ping', kind: 'ping' },
    ],
    productionDirection: {
      requiredSubjects: [
        {
          id: 'backward-wave-cars',
          label: 'Vehicles in backward braking wave',
          role: 'primary',
          semanticConcept: 'cars moving forward during backward braking wave',
          preferredAssetId: 'vehicle-car',
          mustAnimate: true,
          behavior: 'braking-wave',
          count: 5,
          minAreaRatio: 0.012,
        },
      ],
      environmentSpec: {
        setting: 'dusk highway traffic wave corridor',
        groundPlane: 'road',
        roadCorridor: true,
        laneCount: 2,
        required: true,
      },
      visualAcceptance: {
        requireAllPrimarySubjects: true,
        requireSubjectMotion: true,
        forbiddenAssetIds: FORBIDDEN_TRAFFIC_ASSETS,
      },
    },
    layers: [
      ...buildArtPlateBackdropLayers({
        scenePrefix: 's11-s4',
        assetId: 'story11-plate-act4',
        src: STORY_11_PLATE_URLS.act4,
        grid,
        durationMs: s4Dur,
        plateOpacity: 0.82,
        scrimColor: 'rgba(7, 10, 18, 0.65)',
        scaleFrom: 1.02,
        scaleTo: 1.09,
      }),
      buildArchivalFootnoteLayer({
        id: 's11-s4-footnote',
        content: 'SUGIYAMA RING-ROAD PHYSICS · BACKWARD SHOCKWAVE PROPAGATION',
        grid,
        durationMs: s4Dur,
      }),
      ...buildBorderlessActHeader({
        scenePrefix: 's11-s4',
        kicker: '04 / BACKWARD PROPAGATION',
        title: 'Cars Go Forward. The Jam Goes Back.',
        subtitle: 'Even after the original driver accelerates away, the brake shockwave travels backward at ~18 km/h.',
        accentColor: PALETTE.crimsonSoft,
        grid,
        durationMs: s4Dur,
        x: safeLeft,
        y: portrait ? py(104) : py(66),
        width: portrait ? safeWidth : px(468),
        titleSize: portrait ? 38 : 30,
      }),
      makeEditorialLayer({
        id: 's11-s4-svg',
        name: 'Space-Time Backward Shockwave Diagram',
        kind: 'svg',
        x: portrait ? px(360) : px(890),
        y: portrait ? py(468) : py(262),
        width: portrait ? px(590) : px(636),
        height: portrait ? py(318) : py(310),
        zIndex: 6,
        color: '#f8fafc',
        startMs: 650,
        endMs: s4Dur,
        svgConfig: {
          svgMarkup: buildTrafficAct4SpaceTimeWaveSvg(layout),
          fit: 'contain',
        },
        tracks: [
          fadeInTrack('s11-s4-svg-op', 650, 1550),
          trackNumber('s11-s4-svg-y', 'y', [
            [650, portrait ? py(486) : py(278), 'ease-out'],
            [1650, portrait ? py(468) : py(262), 'ease-out'],
          ]),
        ],
      }),
      makeEditorialLayer({
        id: 's11-s4-3d-ring',
        name: 'Ring-Road Traffic Wave Diorama (3D)',
        kind: 'object-3d',
        x: portrait ? px(360) : px(264),
        y: portrait ? py(744) : py(364),
        width: portrait ? px(260) : px(248),
        height: portrait ? py(190) : py(154),
        zIndex: 6,
        color: PALETTE.crimson,
        startMs: 2200,
        endMs: s4Dur,
        threeConfig: {
          primitive: 'traffic-wave-ring',
          lightingPreset: 'cool-tech',
          accentColor: PALETTE.crimson,
          turntable: { axis: 'y', speed: 0.24, easing: 'ease-in-out' },
          animationBehaviors: [{ type: 'rotate', axis: 'y', speed: 0.22 }],
          camera: {
            orbitEnabled: false,
            radius: 4.8,
            elevation: 0.72,
            framingPreset: portrait ? 'portrait' : 'landscape',
          },
        },
        tracks: [fadeInTrack('s11-s4-3d-op', 2200, 3200)],
      }),
      ...buildHighwayConvoyLayers({
        scenePrefix: 's11-s4',
        grid,
        durationMs: s4Dur,
        behavior: 'braking-wave',
        laneCount: 2,
        roadPreset: 'city-skyline',
        accentColor: PALETTE.crimson,
      }),
      ...buildCinematicSubtitleLayers(
        's11-s4',
        [
          { startMs: 250, endMs: 3800, text: 'Here is the strangest part: the traffic wave travels opposite to the cars themselves.' },
          { startMs: 3900, endMs: 7500, text: 'Vehicles keep moving forward, while the red zone of standstill rolls backward down the highway.' },
          { startMs: 7600, endMs: 11200, text: 'Drivers far behind hit a complete stop long after the first car has accelerated away.' },
          { startMs: 11300, endMs: 14800, text: 'On a dense ring road, a single shockwave can keep circling indefinitely.' },
        ],
        grid,
      ),
    ],
  };

  // ==========================================================================
  // ACT 5 (14.0s) — What Makes Shockwaves Stronger
  // ==========================================================================
  const s5Dur = 14000;
  const scene5: MotionScene = {
    id: 's5',
    name: '5. What Makes Shockwaves Stronger',
    durationMs: s5Dur,
    background: { kind: 'studio-backdrop', color: '#0a0d17', secondaryColor: '#1f1512', grain: 0.024 },
    effects: { vignette: 0.32, colorGrade: 'cinematic' },
    transition: 'fade',
    transitionDurationMs: 500,
    camera: makeDriftCamera('s11-s5-cam', s5Dur, { fromZoom: 1.0, toZoom: 1.032 }),
    notes:
      'Merging, sudden lane changes, closely spaced vehicles, and uneven speeds can make these waves stronger. On a busy road, several small disturbances can overlap.',
    soundCues: [
      { timeMs: 0, label: 'Busy expressway merge ambience', kind: 'ambience' },
      { timeMs: 4200, label: 'Merge trigger click', kind: 'click' },
      { timeMs: 10400, label: 'Superposition cascade ping', kind: 'ping' },
    ],
    productionDirection: {
      requiredSubjects: [
        {
          id: 'tight-merge-cars',
          label: 'Closely spaced merging cars',
          role: 'primary',
          semanticConcept: 'tailgating and lane-merging cars on highway',
          preferredAssetId: 'vehicle-car',
          mustAnimate: true,
          behavior: 'convoy-flow',
          count: 4,
          minAreaRatio: 0.01,
        },
      ],
      environmentSpec: {
        setting: 'busy commuter expressway merge zone',
        groundPlane: 'road',
        roadCorridor: true,
        laneCount: 2,
        required: true,
      },
      visualAcceptance: {
        requireAllPrimarySubjects: true,
        requireSubjectMotion: true,
        forbiddenAssetIds: FORBIDDEN_TRAFFIC_ASSETS,
      },
    },
    layers: [
      buildAtmosphericDepthLayer({
        scenePrefix: 's11-s5',
        grid,
        durationMs: s5Dur,
        color: PALETTE.amber,
        opacity: 0.22,
      }),
      buildArchivalFootnoteLayer({
        id: 's11-s5-footnote',
        content: 'CRITICAL TRAFFIC DENSITY · TAILGATING & MERGE AMPLIFICATION',
        grid,
        durationMs: s5Dur,
      }),
      ...buildBorderlessActHeader({
        scenePrefix: 's11-s5',
        kicker: '05 / OVERLAPPING TRIGGERS',
        title: 'Why Busy Roads Amplify Every Tap',
        subtitle: 'Tight tailgating removes the safety buffer, while abrupt lane merges stack multiple waves together.',
        accentColor: PALETTE.amber,
        grid,
        durationMs: s5Dur,
        x: safeLeft,
        y: portrait ? py(104) : py(66),
        width: portrait ? safeWidth : px(468),
        titleSize: portrait ? 38 : 30,
      }),
      makeEditorialLayer({
        id: 's11-s5-svg',
        name: 'Shockwave Amplifiers Comparison Schematic',
        kind: 'svg',
        x: portrait ? px(360) : px(890),
        y: portrait ? py(468) : py(262),
        width: portrait ? px(590) : px(636),
        height: portrait ? py(318) : py(310),
        zIndex: 6,
        color: '#f8fafc',
        startMs: 650,
        endMs: s5Dur,
        svgConfig: {
          svgMarkup: buildTrafficAct5TriggersSvg(layout),
          fit: 'contain',
        },
        tracks: [
          fadeInTrack('s11-s5-svg-op', 650, 1550),
          trackNumber('s11-s5-svg-y', 'y', [
            [650, portrait ? py(486) : py(278), 'ease-out'],
            [1650, portrait ? py(468) : py(262), 'ease-out'],
          ]),
        ],
      }),
      makeEditorialLayer({
        id: 's11-s5-3d-ring',
        name: 'Compressed Traffic Ring Model (3D)',
        kind: 'object-3d',
        x: portrait ? px(360) : px(264),
        y: portrait ? py(744) : py(364),
        width: portrait ? px(260) : px(248),
        height: portrait ? py(190) : py(154),
        zIndex: 6,
        color: PALETTE.amber,
        startMs: 2200,
        endMs: s5Dur,
        threeConfig: {
          primitive: 'traffic-wave-ring',
          lightingPreset: 'editorial-warm',
          accentColor: PALETTE.amber,
          turntable: { axis: 'y', speed: 0.22, easing: 'ease-in-out' },
          animationBehaviors: [{ type: 'rotate', axis: 'y', speed: 0.2 }],
          camera: {
            orbitEnabled: false,
            radius: 4.8,
            elevation: 0.7,
            framingPreset: portrait ? 'portrait' : 'landscape',
          },
        },
        tracks: [fadeInTrack('s11-s5-3d-op', 2200, 3200)],
      }),
      ...buildHighwayConvoyLayers({
        scenePrefix: 's11-s5',
        grid,
        durationMs: s5Dur,
        behavior: 'convoy-flow',
        laneCount: 2,
        roadPreset: 'industrial-grid',
        accentColor: PALETTE.amber,
      }),
      ...buildCinematicSubtitleLayers(
        's11-s5',
        [
          { startMs: 250, endMs: 3600, text: 'Once a road reaches critical density, tiny disturbances no longer fade away.' },
          { startMs: 3700, endMs: 7000, text: 'Tight tailgating removes any margin, turning minor lifts off the gas into hard braking.' },
          { startMs: 7100, endMs: 10500, text: 'Abrupt lane changes and merges slice gaps in half across multiple lanes at once.' },
          { startMs: 10600, endMs: 13800, text: 'When several small ripples overlap, the highway locks into stop-and-go waves.' },
        ],
        grid,
      ),
    ],
  };

  // ==========================================================================
  // ACT 6 (14.0s) — Smoother Driving Absorbs the Wave
  // ==========================================================================
  const s6Dur = 14000;
  const scene6: MotionScene = {
    id: 's6',
    name: '6. Smoother Driving Absorbs the Wave',
    durationMs: s6Dur,
    background: { kind: 'studio-backdrop', color: '#071219', secondaryColor: '#0b2523', grain: 0.022 },
    effects: { vignette: 0.3, colorGrade: 'cinematic' },
    transition: 'match-dissolve',
    transitionDurationMs: 550,
    camera: makeDriftCamera('s11-s6-cam', s6Dur, { fromZoom: 1.0, toZoom: 1.03 }),
    notes:
      'Smoother driving can help traffic flow. Keeping a steady speed, leaving space, and avoiding unnecessary braking reduce the shockwaves that spread through a queue.',
    soundCues: [
      { timeMs: 0, label: 'Calm open valley highway ambience', kind: 'ambience' },
      { timeMs: 4600, label: 'Flow stabilization chime', kind: 'ping' },
      { timeMs: 11800, label: 'Laminar equilibrium chord', kind: 'ping' },
    ],
    productionDirection: {
      requiredSubjects: [
        {
          id: 'smooth-flow-cars',
          label: 'Evenly spaced vehicles',
          role: 'primary',
          semanticConcept: 'evenly spaced cars driving smoothly',
          preferredAssetId: 'vehicle-car',
          mustAnimate: true,
          behavior: 'smooth-flow',
          count: 4,
          minAreaRatio: 0.01,
        },
      ],
      environmentSpec: {
        setting: 'open mountain valley highway',
        groundPlane: 'road',
        roadCorridor: true,
        laneCount: 1,
        required: true,
      },
      visualAcceptance: {
        requireAllPrimarySubjects: true,
        requireSubjectMotion: true,
        forbiddenAssetIds: FORBIDDEN_TRAFFIC_ASSETS,
      },
    },
    layers: [
      ...buildArtPlateBackdropLayers({
        scenePrefix: 's11-s6',
        assetId: 'story11-plate-act6',
        src: STORY_11_PLATE_URLS.act6,
        grid,
        durationMs: s6Dur,
        plateOpacity: 0.78,
        scrimColor: 'rgba(6, 16, 22, 0.66)',
        scaleFrom: 1.02,
        scaleTo: 1.08,
      }),
      buildArchivalFootnoteLayer({
        id: 's11-s6-footnote',
        content: 'WAVE ABSORPTION · LAMINAR TRAFFIC FLOW RECOVERY',
        grid,
        durationMs: s6Dur,
      }),
      ...buildBorderlessActHeader({
        scenePrefix: 's11-s6',
        kicker: '06 / DAMPING THE RIPPLE',
        title: 'Smoother Driving Absorbs the Wave',
        accentColor: PALETTE.emerald,
        grid,
        durationMs: s6Dur,
        x: safeLeft,
        y: portrait ? py(104) : py(66),
        width: portrait ? safeWidth : px(920),
        titleSize: portrait ? 38 : 34,
      }),
      makeEditorialLayer({
        id: 's11-s6-svg',
        name: 'Shockwave Damping Protocol Schematic',
        kind: 'svg',
        x: Math.round(width / 2),
        y: portrait ? py(556) : py(286),
        width: portrait ? px(600) : px(1120),
        height: portrait ? py(472) : py(258),
        zIndex: 6,
        color: '#f8fafc',
        startMs: 550,
        endMs: s6Dur,
        svgConfig: {
          svgMarkup: buildTrafficAct6DampingProtocolSvg(layout),
          fit: 'contain',
        },
        tracks: [
          fadeInTrack('s11-s6-svg-op', 550, 1450),
          trackNumber('s11-s6-svg-y', 'y', [
            [550, portrait ? py(574) : py(300), 'ease-out'],
            [1550, portrait ? py(556) : py(286), 'ease-out'],
          ]),
        ],
      }),
      ...buildHighwayConvoyLayers({
        scenePrefix: 's11-s6',
        grid,
        durationMs: s6Dur,
        behavior: 'smooth-flow',
        laneCount: 1,
        roadPreset: 'mountain-valley',
        accentColor: PALETTE.emerald,
      }),
      ...buildCinematicSubtitleLayers(
        's11-s6',
        [
          { startMs: 250, endMs: 3600, text: 'The remarkable fix is that even a handful of calm drivers can damp a jam.' },
          { startMs: 3700, endMs: 7000, text: 'Leaving a generous buffer lets you ease off the gas instead of slamming the brakes.' },
          { startMs: 7100, endMs: 10500, text: 'Cruising at a steady average pace absorbs incoming shockwaves like suspension.' },
          { startMs: 10600, endMs: 13800, text: 'Instead of amplifying every ripple, your gap dissolves the wave behind you.' },
        ],
        grid,
      ),
    ],
  };

  // ==========================================================================
  // ACT 7 (13.0s) — Two-Phase Obsidian Museum Finale: A Pattern of Tiny Reactions
  // ==========================================================================
  const s7Dur = 13000;
  const phaseASplit = 6200;
  const scene7: MotionScene = {
    id: 's7',
    name: '7. A Pattern of Tiny Reactions',
    durationMs: s7Dur,
    background: { kind: 'noir-stage', color: '#060a12', secondaryColor: '#0e1924', grain: 0.022 },
    effects: { vignette: 0.34, colorGrade: 'cinematic' },
    transition: 'fade',
    transitionDurationMs: 600,
    camera: makeDriftCamera('s11-s7-cam', s7Dur, { fromZoom: 1.03, toZoom: 1.0 }),
    notes:
      'Sometimes a traffic jam is a pattern created by hundreds of tiny reactions. The road does not always need an obstacle to stop moving.',
    soundCues: [
      { timeMs: 0, label: 'Warm obsidian finale chord', kind: 'ambience' },
      { timeMs: 6200, label: 'Closing documentary thesis chime', kind: 'ping' },
    ],
    productionDirection: {
      requiredSubjects: [
        {
          id: 'finale-smooth-cars',
          label: 'Smoothly flowing highway vehicles',
          role: 'primary',
          semanticConcept: 'evenly spaced cars driving smoothly at dusk',
          preferredAssetId: 'vehicle-car',
          mustAnimate: true,
          behavior: 'smooth-flow',
          count: 4,
          minAreaRatio: 0.01,
        },
      ],
      environmentSpec: {
        setting: 'wide dusk highway open flow',
        groundPlane: 'road',
        roadCorridor: true,
        laneCount: 2,
        required: true,
      },
      visualAcceptance: {
        requireAllPrimarySubjects: true,
        requireSubjectMotion: true,
        forbiddenAssetIds: FORBIDDEN_TRAFFIC_ASSETS,
      },
    },
    layers: [
      buildAtmosphericDepthLayer({
        scenePrefix: 's11-s7',
        grid,
        durationMs: s7Dur,
        color: PALETTE.emeraldHero,
        opacity: 0.22,
      }),
      buildArchivalFootnoteLayer({
        id: 's11-s7-footnote',
        content: 'MOTION STUDIO FLAGSHIP EDITION · TRAFFIC SCIENCE EXPLAINER',
        grid,
        durationMs: s7Dur,
      }),
      // Phase A: Hero 3D Ring-Road Traffic Wave turntable
      makeEditorialLayer({
        id: 's11-s7-3d-hero',
        name: 'Traffic Wave Ring-Road Museum Model (3D)',
        kind: 'object-3d',
        x: Math.round(width / 2),
        y: portrait ? py(446) : py(224),
        width: portrait ? px(400) : px(390),
        height: portrait ? py(320) : py(260),
        zIndex: 6,
        color: PALETTE.emerald,
        startMs: 0,
        endMs: phaseASplit,
        threeConfig: {
          primitive: 'traffic-wave-ring',
          lightingPreset: 'soft-product',
          accentColor: PALETTE.crimson,
          turntable: { axis: 'y', speed: 0.24, easing: 'ease-in-out' },
          animationBehaviors: [{ type: 'rotate', axis: 'y', speed: 0.2 }],
          camera: {
            orbitEnabled: false,
            radius: 4.6,
            elevation: 0.72,
            framingPreset: portrait ? 'portrait' : 'landscape',
          },
        },
        tracks: [fadeInOutTrack('s11-s7-3d-op', 0, 900, phaseASplit - 900, phaseASplit, 1)],
      }),
      makeEditorialLayer({
        id: 's11-s7-banner',
        name: 'Finale Traffic Physics Banner',
        kind: 'text',
        x: Math.round(width / 2),
        y: portrait ? py(654) : py(392),
        width: portrait ? safeWidth : px(980),
        height: py(38),
        anchorX: 0.5,
        anchorY: 0.5,
        zIndex: 10,
        color: PALETTE.emerald,
        startMs: 800,
        endMs: phaseASplit - 100,
        textConfig: {
          content: 'REACTION DELAY  ·  BACKWARD SHOCKWAVE  ·  SPACE DAMPING',
          fontFamily: '"IBM Plex Mono", monospace',
          fontSize: fs(18),
          fontWeight: 700,
          align: 'center',
          letterSpacing: 1.5,
          lineHeight: 1.25,
          revealMode: 'none',
        },
        tracks: [fadeInOutTrack('s11-s7-b-op', 800, 1600, phaseASplit - 900, phaseASplit - 100, 0.94)],
      }),
      // Phase B: Borderless Closing Documentary Thesis (above the highway convoy band)
      makeEditorialLayer({
        id: 's11-s7-eyebrow',
        name: 'Closing Thesis Eyebrow',
        kind: 'text',
        x: Math.round(width / 2),
        y: portrait ? py(380) : py(162),
        width: portrait ? safeWidth : px(920),
        height: py(32),
        anchorX: 0.5,
        anchorY: 0.5,
        zIndex: 10,
        color: PALETTE.emerald,
        startMs: phaseASplit + 150,
        endMs: s7Dur,
        textConfig: {
          content: 'THE TAKEAWAY · EMERGENT SYSTEM DYNAMICS',
          fontFamily: '"IBM Plex Mono", monospace',
          fontSize: fs(17),
          fontWeight: 700,
          align: 'center',
          letterSpacing: 2.0,
          lineHeight: 1.2,
          revealMode: 'none',
        },
        tracks: [fadeInTrack('s11-s7-ey-op', phaseASplit + 150, phaseASplit + 900)],
      }),
      makeEditorialLayer({
        id: 's11-s7-title',
        name: 'Closing Documentary Thesis',
        kind: 'text',
        x: Math.round(width / 2),
        y: portrait ? py(510) : py(268),
        width: portrait ? safeWidth : px(1020),
        height: py(132),
        anchorX: 0.5,
        anchorY: 0.5,
        zIndex: 10,
        color: PALETTE.inkLight,
        startMs: phaseASplit + 400,
        endMs: s7Dur,
        textConfig: {
          content: 'A road does not need an obstacle to stop moving—only hundreds of tiny reactions.',
          fontFamily: '"Playfair Display", Georgia, serif',
          fontSize: fs(portrait ? 38 : 40),
          fontWeight: 700,
          align: 'center',
          letterSpacing: -0.4,
          lineHeight: 1.2,
          revealMode: 'none',
        },
        tracks: [
          fadeInTrack('s11-s7-t-op', phaseASplit + 400, phaseASplit + 1300),
          trackNumber('s11-s7-t-y', 'y', [
            [phaseASplit + 400, portrait ? py(528) : py(284), 'ease-out'],
            [phaseASplit + 1500, portrait ? py(510) : py(268), 'ease-out'],
          ]),
        ],
      }),
      makeEditorialLayer({
        id: 's11-s7-rule',
        name: 'Closing Thesis Hairline',
        kind: 'path',
        x: Math.round(width / 2),
        y: portrait ? py(636) : py(372),
        width: portrait ? px(420) : px(820),
        height: 8,
        zIndex: 10,
        color: PALETTE.emerald,
        startMs: phaseASplit + 800,
        endMs: s7Dur,
        pathConfig: {
          points: [
            { x: 0, y: 0.5 },
            { x: 1, y: 0.5 },
          ],
          strokeColor: PALETTE.emerald,
          strokeWidth: 2,
          glow: true,
          arrowHead: false,
        },
        tracks: [
          trackNumber('s11-s7-r-p', 'pathProgress', [
            [phaseASplit + 800, 0, 'ease-out'],
            [s7Dur - 600, 1, 'ease-out'],
          ]),
        ],
      }),
      ...buildHighwayConvoyLayers({
        scenePrefix: 's11-s7',
        grid,
        durationMs: s7Dur,
        behavior: 'smooth-flow',
        laneCount: 2,
        roadPreset: 'city-skyline',
        accentColor: PALETTE.emerald,
      }),
      ...buildCinematicSubtitleLayers(
        's11-s7',
        [
          { startMs: 250, endMs: 4300, text: 'Sometimes a traffic jam is not a crash—it is a wave made of human reactions.' },
          { startMs: 4400, endMs: 8600, text: 'Tiny braking delays multiply backward until miles of open road stop moving.' },
          { startMs: 8700, endMs: 12800, text: 'Give the road space and steady pace, and the phantom jam disappears.' },
        ],
        grid,
      ),
    ],
  };

  return [scene1, scene2, scene3, scene4, scene5, scene6, scene7];
}

export function createTrafficWaveFlagshipProject(options: FlagshipShowcaseBuildOptions = {}): MotionProject {
  const aspectRatio = options.aspectRatio === '9:16' ? '9:16' : '16:9';
  const width = options.width ?? (aspectRatio === '9:16' ? 720 : 1280);
  const height = options.height ?? (aspectRatio === '9:16' ? 1280 : 720);
  const fps: 24 | 25 | 30 | 60 =
    options.fps === 24 || options.fps === 25 || options.fps === 30 || options.fps === 60 ? options.fps : 30;
  const now = new Date().toISOString();

  const landscapeScenes = buildStory11ScenesForDimensions(
    aspectRatio === '16:9' ? width : 1280,
    aspectRatio === '16:9' ? height : 720,
  );
  const portraitScenes = buildStory11ScenesForDimensions(
    aspectRatio === '9:16' ? width : 720,
    aspectRatio === '9:16' ? height : 1280,
  );
  const activeScenes =
    aspectRatio === '9:16' && width === 720 && height === 1280
      ? portraitScenes
      : aspectRatio === '16:9' && width === 1280 && height === 720
        ? landscapeScenes
        : buildStory11ScenesForDimensions(width, height);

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
    id: options.projectId || `story-11-traffic-${aspectRatio.replace(':', 'x')}`,
    title: 'Why Can Traffic Stop Without an Accident?',
    schemaVersion: 1,
    createdAt: now,
    updatedAt: now,
    revision: 1,
    templateId: STORY_11_ID,
    aspectRatio,
    width,
    height,
    fps,
    assets: STORY_11_STATIC_ASSETS.map(asset => ({ ...asset })),
    scenes: activeScenes,
    audioTracks: [],
    aspectVariants: {
      '16:9': { width: aspectRatio === '16:9' ? width : 1280, height: aspectRatio === '16:9' ? height : 720, scenes: landscapeScenes },
      '9:16': { width: aspectRatio === '9:16' ? width : 720, height: aspectRatio === '9:16' ? height : 1280, scenes: portraitScenes },
    },
    aiMeta: {
      prompt: 'Why Can Traffic Stop Without an Accident?',
      modelUsed: 'flagship-showcase-director',
      sourceStoryId: STORY_11_ID,
      primaryStyleId: 'technical-3d-cutaway',
      styleName: 'Prestige Traffic Physics Editorial Documentary',
      language: 'English',
      narrationScript: narrationSegments.map(segment => segment.text).join(' '),
      narrationSegments,
      sourceAccuracyNote:
        'Based on Sugiyama ring-road phantom traffic jam experiments and kinematic wave theory showing backward-propagating braking shockwaves.',
      productionBible: {
        palette: ['#070b14', '#0f172a', '#ef4444', '#fbbf24', '#38bdf8', '#10b981', '#f8fafc'],
        lighting: 'Obsidian blue-hour expressway photography with vivid crimson brake-light waves transitioning to golden-hour laminar emerald flow.',
        cameraMotif: 'Measured editorial push-ins pairing live animated highway convoys with 3D traffic physics models and space-time shockwave plots.',
        characters: [],
      },
    },
  };
}

export const STORY_11_FLAGSHIP_DIRECTOR: FlagshipShowcaseDirector = {
  storyId: STORY_11_ID,
  meta: {
    storyId: STORY_11_ID,
    showcaseId: 'showcase-traffic-without-accident',
    eyebrow: 'TRAFFIC PHYSICS DOCUMENTARY · FLAGSHIP EDITION',
    title: 'Why Can Traffic Stop Without an Accident?',
    summary:
      'Seven-act prestige physics documentary revealing how a single precautionary brake tap triggers human reaction-delay cascades, backward-moving shockwaves on open highways, and how calm spacing restores laminar flow.',
    visualStyle: 'Prestige Traffic Physics Editorial · Live Convoy + 3D + Space–Time Plots',
    formatLabel: '16:9 / 9:16',
    capabilities: [
      '4 bespoke zero-text expressway art plates',
      '3D PBR Braking Sedan & Ring-Road Wave Model',
      'Live animated highway convoys & backward brake waves',
      'Space–Time trajectory & damping schematics',
    ],
    thumbnailUrl: STORY_11_PLATE_URLS.gallery,
    previewTimeMs: 4200,
    supportsPortraitVariant: true,
  },
  buildProject: createTrafficWaveFlagshipProject,
};

registerFlagshipShowcaseDirector(STORY_11_FLAGSHIP_DIRECTOR);
