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
  type FlagshipShowcaseBuildOptions,
  type FlagshipShowcaseDirector,
} from './flagshipShowcaseDirector';
import {
  buildBlackBoxAct1TailPlacementSvg,
  buildBlackBoxAct2CsmuArmorSvg,
  buildBlackBoxAct3CertificationMatrixSvg,
  buildBlackBoxAct4DualRecordersSvg,
  buildBlackBoxAct5BeaconRecoverySvg,
  buildBlackBoxAct6ReconstructionSvg,
  type BlackBoxSchematicLayout,
} from './storyBlackBoxSchematics';
import type { MotionProject, MotionScene } from './motionTypes';

export const STORY_BLACK_BOX_ID = 'story-22-airplane-black-box';

export const BLACK_BOX_PLATE_URLS = {
  act1: '/assets/motion/showcases/story-black-box/act1-tail-avionics.jpg',
  act2: '/assets/motion/showcases/story-black-box/act2-csmu-armor.jpg',
  act3: '/assets/motion/showcases/story-black-box/act3-impact-fire-test.jpg',
  act5: '/assets/motion/showcases/story-black-box/act5-deep-ocean-beacon.jpg',
  gallery: '/assets/motion/showcases/story-black-box/gallery-keyart.jpg',
} as const;

const STORY_BLACK_BOX_STATIC_ASSETS = [
  createStaticImageAsset('blackbox-plate-act1', 'Act 1 Aft Tail Avionics Bay Plate', BLACK_BOX_PLATE_URLS.act1, 679_000),
  createStaticImageAsset('blackbox-plate-act2', 'Act 2 CSMU Titanium Armor Cutaway Plate', BLACK_BOX_PLATE_URLS.act2, 808_000),
  createStaticImageAsset('blackbox-plate-act3', 'Act 3 Jet-Fuel Furnace Survival Plate', BLACK_BOX_PLATE_URLS.act3, 889_000),
  createStaticImageAsset('blackbox-plate-act5', 'Act 5 Abyssal Seabed ULB Beacon Plate', BLACK_BOX_PLATE_URLS.act5, 833_000),
];

const PALETTE = {
  orange: '#f97316',
  orangeSoft: '#fb923c',
  amber: '#fbbf24',
  cyan: '#22d3ee',
  sky: '#38bdf8',
  emerald: '#34d399',
  emeraldHero: '#10b981',
  inkLight: '#f8fafc',
} as const;

function buildBlackBoxScenesForDimensions(width: number, height: number): MotionScene[] {
  const grid = createEditorialGrid(width, height);
  const { portrait, px, py, fs, safeLeft, safeWidth } = grid;
  const layout: BlackBoxSchematicLayout = portrait ? 'portrait' : 'landscape';

  // ==========================================================================
  // ACT 1 (13.0s) — The Orange Vault in the Tail
  // ==========================================================================
  const s1Dur = 13000;
  const scene1: MotionScene = {
    id: 's1',
    name: '1. The Orange Vault in the Tail',
    durationMs: s1Dur,
    background: { kind: 'noir-stage', color: '#070b14', secondaryColor: '#1a110b', grain: 0.025 },
    effects: { vignette: 0.34, colorGrade: 'cinematic' },
    transition: 'fade',
    transitionDurationMs: 500,
    camera: makeDriftCamera('bb-s1-cam', s1Dur, { fromZoom: 1.0, toZoom: 1.035 }),
    notes:
      'First surprise: an airplane black box is not black at all. It is painted vivid International Orange and bolted inside the rear tail section, where the rest of the airframe absorbs crash energy first.',
    soundCues: [
      { timeMs: 0, label: 'Low aerospace hangar room tone', kind: 'ambience' },
      { timeMs: 1200, label: 'Avionics bay latch mechanical click', kind: 'click' },
      { timeMs: 6400, label: 'Subtle telemetry lock ping', kind: 'ping' },
      { timeMs: 9800, label: 'Clean documentary transition sweep', kind: 'whoosh' },
    ],
    layers: [
      ...buildArtPlateBackdropLayers({
        scenePrefix: 'bb-s1',
        assetId: 'blackbox-plate-act1',
        src: BLACK_BOX_PLATE_URLS.act1,
        grid,
        durationMs: s1Dur,
        plateOpacity: 0.84,
        scrimColor: 'rgba(7, 10, 18, 0.62)',
        scaleFrom: 1.02,
        scaleTo: 1.09,
      }),
      buildArchivalFootnoteLayer({
        id: 'bb-s1-footnote',
        content: 'AEROSPACE ENGINEERING EXPLAINER · CRASH-SURVIVABLE FLIGHT RECORDER',
        grid,
        durationMs: s1Dur,
      }),
      ...buildBorderlessActHeader({
        scenePrefix: 'bb-s1',
        kicker: '01 / THE ORANGE VAULT',
        title: 'Not Black. Built in the Tail.',
        subtitle: 'Painted International Orange and mounted in the aft fuselage, where impact forces are lowest.',
        accentColor: PALETTE.orangeSoft,
        grid,
        durationMs: s1Dur,
        x: safeLeft,
        y: portrait ? py(116) : py(104),
        width: portrait ? safeWidth : px(460),
        titleSize: portrait ? 42 : 40,
      }),
      makeEditorialLayer({
        id: 'bb-s1-svg',
        name: 'Airframe Aft Tail Placement Schematic',
        kind: 'svg',
        x: portrait ? px(360) : px(890),
        y: portrait ? py(536) : py(314),
        width: portrait ? px(590) : px(636),
        height: portrait ? py(356) : py(352),
        zIndex: 6,
        color: '#f8fafc',
        startMs: 700,
        endMs: s1Dur,
        svgConfig: {
          svgMarkup: buildBlackBoxAct1TailPlacementSvg(layout),
          fit: 'contain',
        },
        tracks: [
          fadeInTrack('bb-s1-svg-op', 700, 1600),
          trackNumber('bb-s1-svg-y', 'y', [
            [700, portrait ? py(556) : py(334), 'ease-out'],
            [1700, portrait ? py(536) : py(314), 'ease-out'],
            [7000, portrait ? py(530) : py(308), 'ease-in-out'],
            [s1Dur, portrait ? py(536) : py(314), 'ease-in-out'],
          ]),
        ],
      }),
      makeEditorialLayer({
        id: 'bb-s1-3d-fdr',
        name: 'Flight Data Recorder (3D)',
        kind: 'object-3d',
        x: portrait ? px(360) : px(270),
        y: portrait ? py(914) : py(460),
        width: portrait ? px(264) : px(268),
        height: portrait ? py(206) : py(214),
        zIndex: 6,
        color: PALETTE.orange,
        startMs: 2600,
        endMs: s1Dur,
        threeConfig: {
          primitive: 'flight-data-recorder',
          lightingPreset: 'industrial-hard',
          accentColor: PALETTE.orange,
          turntable: { axis: 'y', speed: 0.22, easing: 'ease-in-out' },
          animationBehaviors: [{ type: 'rotate', axis: 'y', speed: 0.2 }],
          camera: {
            orbitEnabled: false,
            radius: 4.8,
            elevation: 0.72,
            framingPreset: portrait ? 'portrait' : 'landscape',
          },
        },
        tracks: [
          fadeInTrack('bb-s1-fdr-op', 2600, 3600),
          trackNumber('bb-s1-fdr-s', 'scaleX', [
            [2600, 0.92, 'ease-out'],
            [4000, 1.0, 'ease-out'],
            [8800, 1.04, 'ease-in-out'],
            [s1Dur, 1.0, 'ease-in-out'],
          ]),
        ],
      }),
      makeEditorialLayer({
        id: 'bb-s1-rule',
        name: 'Act 1 Horizon Hairline',
        kind: 'path',
        x: portrait ? px(360) : px(890),
        y: portrait ? py(734) : py(512),
        width: portrait ? px(540) : px(590),
        height: 8,
        zIndex: 7,
        color: PALETTE.orange,
        startMs: 5400,
        endMs: s1Dur,
        pathConfig: {
          points: [
            { x: 0, y: 0.5 },
            { x: 1, y: 0.5 },
          ],
          strokeColor: PALETTE.orange,
          strokeWidth: 2,
          glow: true,
          arrowHead: false,
        },
        tracks: [
          trackNumber('bb-s1-r-p', 'pathProgress', [
            [5400, 0, 'ease-out'],
            [9200, 0.65, 'ease-in-out'],
            [12400, 1, 'ease-out'],
          ]),
        ],
      }),
      makeEditorialLayer({
        id: 'bb-s1-cue',
        name: 'Act 1 Placement Callout',
        kind: 'text',
        x: portrait ? px(360) : px(890),
        y: portrait ? py(762) : py(538),
        width: portrait ? px(560) : px(590),
        height: py(30),
        anchorX: 0.5,
        anchorY: 0.5,
        zIndex: 10,
        color: PALETTE.orangeSoft,
        startMs: 8600,
        endMs: s1Dur,
        textConfig: {
          content: 'TAIL MOUNTED · INTERNATIONAL ORANGE · REFLECTIVE BANDS',
          fontFamily: '"IBM Plex Mono", monospace',
          fontSize: fs(15.5),
          fontWeight: 700,
          align: 'center',
          letterSpacing: 1.4,
          lineHeight: 1.2,
          revealMode: 'none',
        },
        tracks: [fadeInTrack('bb-s1-cue-op', 8600, 9600, 0.94)],
      }),
      ...buildCinematicSubtitleLayers(
        'bb-s1',
        [
          { startMs: 250, endMs: 3200, text: 'First surprise: an airplane black box is not black at all.' },
          { startMs: 3300, endMs: 6500, text: 'It is coated in vivid International Orange so search teams spot it in wreckage.' },
          { startMs: 6600, endMs: 9700, text: 'Flight recorders are generally installed as far aft as practicable, subject to aircraft design and certification.' },
          { startMs: 9800, endMs: 12800, text: 'Aft placement can improve survivability, but the protected memory unit is designed to preserve the recorded data.' },
        ],
        grid,
      ),
    ],
  };

  // ==========================================================================
  // ACT 2 (14.0s) — Three Protective Barriers Around the CSMU
  // ==========================================================================
  const s2Dur = 14000;
  const scene2: MotionScene = {
    id: 's2',
    name: '2. Three Protective Barriers Around the Memory',
    durationMs: s2Dur,
    background: { kind: 'studio-backdrop', color: '#070d18', secondaryColor: '#121b2b', grain: 0.025 },
    effects: { vignette: 0.32, colorGrade: 'cinematic' },
    transition: 'match-dissolve',
    transitionDurationMs: 550,
    camera: makeDriftCamera('bb-s2-cam', s2Dur, { fromZoom: 1.0, toZoom: 1.03 }),
    notes:
      'The orange recorder chassis may be damaged in a crash. Inside, the Crash-Survivable Memory Unit protects the recorded data with an aluminium memory housing, high-temperature dry-silica insulation, and an outer stainless-steel or titanium shell.',
    soundCues: [
      { timeMs: 0, label: 'Metallic blueprint drafting resonance', kind: 'ambience' },
      { timeMs: 3800, label: 'Concentric armor layer lock click', kind: 'click' },
      { timeMs: 9200, label: 'Memory vault seal ping', kind: 'ping' },
    ],
    layers: [
      ...buildArtPlateBackdropLayers({
        scenePrefix: 'bb-s2',
        assetId: 'blackbox-plate-act2',
        src: BLACK_BOX_PLATE_URLS.act2,
        grid,
        durationMs: s2Dur,
        plateOpacity: 0.72,
        scrimColor: 'rgba(6, 11, 20, 0.72)',
        scaleFrom: 1.03,
        scaleTo: 1.09,
      }),
      buildArchivalFootnoteLayer({
        id: 'bb-s2-footnote',
        content: 'CRASH-SURVIVABLE MEMORY UNIT · MULTI-LAYER THERMAL & IMPACT ARMOR',
        grid,
        durationMs: s2Dur,
      }),
      ...buildBorderlessActHeader({
        scenePrefix: 'bb-s2',
        kicker: '02 / THE INNER FORTRESS',
        title: 'Three Protective Barriers Around the Memory',
        accentColor: PALETTE.orangeSoft,
        grid,
        durationMs: s2Dur,
        x: safeLeft,
        y: portrait ? py(110) : py(72),
        width: portrait ? safeWidth : px(900),
        titleSize: portrait ? 38 : 36,
      }),
      makeEditorialLayer({
        id: 'bb-s2-svg',
        name: 'CSMU Concentric Armor Blueprint',
        kind: 'svg',
        x: Math.round(width / 2),
        y: portrait ? py(584) : py(350),
        width: portrait ? px(600) : px(1120),
        height: portrait ? py(536) : py(298),
        zIndex: 6,
        color: '#f8fafc',
        startMs: 550,
        endMs: s2Dur,
        svgConfig: {
          svgMarkup: buildBlackBoxAct2CsmuArmorSvg(layout),
          fit: 'contain',
        },
        tracks: [
          fadeInTrack('bb-s2-svg-op', 550, 1450),
          trackNumber('bb-s2-svg-y', 'y', [
            [550, portrait ? py(604) : py(364), 'ease-out'],
            [1550, portrait ? py(584) : py(350), 'ease-out'],
            [7600, portrait ? py(578) : py(345), 'ease-in-out'],
            [s2Dur, portrait ? py(584) : py(350), 'ease-in-out'],
          ]),
        ],
      }),
      makeEditorialLayer({
        id: 'bb-s2-rule',
        name: 'Act 2 Progression Hairline',
        kind: 'path',
        x: Math.round(width / 2),
        y: portrait ? py(884) : py(514),
        width: portrait ? px(560) : px(1060),
        height: 8,
        zIndex: 7,
        color: PALETTE.orange,
        startMs: 3600,
        endMs: s2Dur,
        pathConfig: {
          points: [
            { x: 0, y: 0.5 },
            { x: 1, y: 0.5 },
          ],
          strokeColor: PALETTE.orange,
          strokeWidth: 2.2,
          glow: true,
          arrowHead: true,
        },
        tracks: [
          trackNumber('bb-s2-r-p', 'pathProgress', [
            [3600, 0, 'ease-out'],
            [8800, 0.65, 'ease-in-out'],
            [13400, 1, 'ease-out'],
          ]),
        ],
      }),
      makeEditorialLayer({
        id: 'bb-s2-cue',
        name: 'Act 2 Armor Synthesis Note',
        kind: 'text',
        x: Math.round(width / 2),
        y: portrait ? py(920) : py(540),
        width: portrait ? safeWidth : px(980),
        height: py(30),
        anchorX: 0.5,
        anchorY: 0.5,
        zIndex: 10,
        color: PALETTE.emerald,
        startMs: 8400,
        endMs: s2Dur,
        textConfig: {
          content: 'OUTER STEEL / TITANIUM SHELL → DRY SILICA → ALUMINIUM MEMORY HOUSING',
          fontFamily: '"IBM Plex Mono", monospace',
          fontSize: fs(16),
          fontWeight: 700,
          align: 'center',
          letterSpacing: 1.5,
          lineHeight: 1.2,
          revealMode: 'none',
        },
        tracks: [fadeInTrack('bb-s2-cue-op', 8400, 9400, 0.94)],
      }),
      ...buildCinematicSubtitleLayers(
        'bb-s2',
        [
          { startMs: 250, endMs: 3500, text: 'The orange rectangular box itself can tear apart—it is only the outer housing.' },
          { startMs: 3600, endMs: 7000, text: 'The true vault is the cylindrical Crash-Survivable Memory Unit bolted inside.' },
          { startMs: 7100, endMs: 10500, text: 'An outer steel or titanium shell surrounds dry-silica insulation and an aluminium housing for the memory boards.' },
          { startMs: 10600, endMs: 13800, text: 'Inside sit solid-state memory chips with no fragile magnetic tape to snap or melt.' },
        ],
        grid,
      ),
    ],
  };

  // ==========================================================================
  // ACT 3 (14.0s) — Crash-Survivability Certification Tests
  // ==========================================================================
  const s3Dur = 14000;
  const scene3: MotionScene = {
    id: 's3',
    name: '3. Crash-Survivability Certification Tests',
    durationMs: s3Dur,
    background: { kind: 'noir-stage', color: '#0c090a', secondaryColor: '#23100a', grain: 0.025 },
    effects: { vignette: 0.36, colorGrade: 'cinematic' },
    transition: 'fade',
    transitionDurationMs: 500,
    camera: makeDriftCamera('bb-s3-cam', s3Dur, { fromZoom: 1.0, toZoom: 1.04 }),
    notes:
      'For ED-112A-class crash-protected recorders, certification includes a 3,400-g impact shock over 6.5 milliseconds, a 227-kilogram pin drop from 3 metres, a 5,000-pound static crush test, and a high-temperature fire test at 1,100 degrees Celsius for 60 minutes.',
    soundCues: [
      { timeMs: 0, label: 'Low furnace rumble ambience', kind: 'ambience' },
      { timeMs: 2800, label: 'Air-cannon impact thud', kind: 'impact' },
      { timeMs: 7400, label: 'Thermal certification lock chime', kind: 'ping' },
    ],
    layers: [
      ...buildArtPlateBackdropLayers({
        scenePrefix: 'bb-s3',
        assetId: 'blackbox-plate-act3',
        src: BLACK_BOX_PLATE_URLS.act3,
        grid,
        durationMs: s3Dur,
        plateOpacity: 0.82,
        scrimColor: 'rgba(12, 8, 8, 0.64)',
        scaleFrom: 1.02,
        scaleTo: 1.09,
      }),
      buildArchivalFootnoteLayer({
        id: 'bb-s3-footnote',
        content: 'CERTIFICATION PROTOCOL · FAA TSO-C124c & EUROCAE ED-112A',
        grid,
        durationMs: s3Dur,
      }),
      ...buildBorderlessActHeader({
        scenePrefix: 'bb-s3',
        kicker: '03 / THE TORTURE TEST',
        title: '3,400 G and 1,100 °C Fire',
        subtitle: 'Every unit design must survive cannon impacts, steel spikes, crushing loads, and an hour in jet fuel flames.',
        accentColor: PALETTE.amber,
        grid,
        durationMs: s3Dur,
        x: safeLeft,
        y: portrait ? py(116) : py(104),
        width: portrait ? safeWidth : px(460),
        titleSize: portrait ? 42 : 40,
      }),
      makeEditorialLayer({
        id: 'bb-s3-svg',
        name: 'ED-112A Extreme Survival Matrix',
        kind: 'svg',
        x: portrait ? px(360) : px(890),
        y: portrait ? py(536) : py(314),
        width: portrait ? px(590) : px(636),
        height: portrait ? py(356) : py(352),
        zIndex: 6,
        color: '#f8fafc',
        startMs: 650,
        endMs: s3Dur,
        svgConfig: {
          svgMarkup: buildBlackBoxAct3CertificationMatrixSvg(layout),
          fit: 'contain',
        },
        tracks: [
          fadeInTrack('bb-s3-svg-op', 650, 1550),
          trackNumber('bb-s3-svg-y', 'y', [
            [650, portrait ? py(556) : py(334), 'ease-out'],
            [1650, portrait ? py(536) : py(314), 'ease-out'],
            [7400, portrait ? py(530) : py(308), 'ease-in-out'],
            [s3Dur, portrait ? py(536) : py(314), 'ease-in-out'],
          ]),
        ],
      }),
      makeEditorialLayer({
        id: 'bb-s3-3d-fdr',
        name: 'Armored Flight Recorder Under Test (3D)',
        kind: 'object-3d',
        x: portrait ? px(360) : px(270),
        y: portrait ? py(914) : py(460),
        width: portrait ? px(264) : px(268),
        height: portrait ? py(206) : py(214),
        zIndex: 6,
        color: PALETTE.amber,
        startMs: 2400,
        endMs: s3Dur,
        threeConfig: {
          primitive: 'flight-data-recorder',
          lightingPreset: 'dramatic-noir',
          accentColor: PALETTE.amber,
          turntable: { axis: 'y', speed: 0.24, easing: 'ease-in-out' },
          animationBehaviors: [{ type: 'rotate', axis: 'y', speed: 0.22 }],
          camera: {
            orbitEnabled: false,
            radius: 4.7,
            elevation: 0.74,
            framingPreset: portrait ? 'portrait' : 'landscape',
          },
        },
        tracks: [fadeInTrack('bb-s3-3d-op', 2400, 3400)],
      }),
      makeEditorialLayer({
        id: 'bb-s3-rule',
        name: 'Act 3 Thermal Calibration Hairline',
        kind: 'path',
        x: portrait ? px(360) : px(890),
        y: portrait ? py(734) : py(512),
        width: portrait ? px(540) : px(590),
        height: 8,
        zIndex: 7,
        color: PALETTE.amber,
        startMs: 5200,
        endMs: s3Dur,
        pathConfig: {
          points: [
            { x: 0, y: 0.5 },
            { x: 1, y: 0.5 },
          ],
          strokeColor: PALETTE.amber,
          strokeWidth: 2,
          glow: true,
          arrowHead: false,
        },
        tracks: [
          trackNumber('bb-s3-r-p', 'pathProgress', [
            [5200, 0, 'ease-out'],
            [9400, 0.68, 'ease-in-out'],
            [13400, 1, 'ease-out'],
          ]),
        ],
      }),
      makeEditorialLayer({
        id: 'bb-s3-cue',
        name: 'Act 3 Survival Standard Note',
        kind: 'text',
        x: portrait ? px(360) : px(890),
        y: portrait ? py(762) : py(538),
        width: portrait ? px(560) : px(590),
        height: py(30),
        anchorX: 0.5,
        anchorY: 0.5,
        zIndex: 10,
        color: PALETTE.amber,
        startMs: 8800,
        endMs: s3Dur,
        textConfig: {
          content: 'ALL 5 TESTS MUST PASS WITH ZERO DATA LOSS',
          fontFamily: '"IBM Plex Mono", monospace',
          fontSize: fs(15.5),
          fontWeight: 700,
          align: 'center',
          letterSpacing: 1.4,
          lineHeight: 1.2,
          revealMode: 'none',
        },
        tracks: [fadeInTrack('bb-s3-cue-op', 8800, 9800, 0.94)],
      }),
      ...buildCinematicSubtitleLayers(
        'bb-s3',
        [
          { startMs: 250, endMs: 3400, text: 'Impact testing subjects the crash-protected memory unit to 3,400 g for 6.5 milliseconds.' },
          { startMs: 3500, endMs: 6900, text: 'Next comes a 227-kilogram steel spike drop and 5,000 pounds of crushing load.' },
          { startMs: 7000, endMs: 10400, text: 'A separate high-temperature fire test reaches 1,100 degrees Celsius for 60 minutes.' },
          { startMs: 10500, endMs: 13800, text: 'Only when every byte reads back cleanly does the design earn approval to fly.' },
        ],
        grid,
      ),
    ],
  };

  // ==========================================================================
  // ACT 4 (14.0s) — Two Boxes, One Complete Story (FDR + CVR)
  // ==========================================================================
  const s4Dur = 14000;
  const scene4: MotionScene = {
    id: 's4',
    name: '4. Two Boxes, One Complete Story',
    durationMs: s4Dur,
    background: { kind: 'studio-backdrop', color: '#070e1a', secondaryColor: '#0a1c2e', grain: 0.024 },
    effects: { vignette: 0.3, colorGrade: 'cinematic' },
    transition: 'match-dissolve',
    transitionDurationMs: 550,
    camera: makeDriftCamera('bb-s4-cam', s4Dur, { fromZoom: 1.0, toZoom: 1.032 }),
    notes:
      'Commercial airliners carry two separate recorders: the Flight Data Recorder captures over a thousand flight parameters for 25 hours, while the Cockpit Voice Recorder preserves four channels of pilot speech and cockpit alerts.',
    soundCues: [
      { timeMs: 0, label: 'Clean telemetry studio bed', kind: 'ambience' },
      { timeMs: 4200, label: 'Dual-channel sync click', kind: 'click' },
      { timeMs: 9600, label: 'UTC timecode lock ping', kind: 'ping' },
    ],
    layers: [
      buildAtmosphericDepthLayer({
        scenePrefix: 'bb-s4',
        grid,
        durationMs: s4Dur,
        color: PALETTE.sky,
        opacity: 0.22,
      }),
      buildArchivalFootnoteLayer({
        id: 'bb-s4-footnote',
        content: 'DUAL RECORDER TELEMETRY · FLIGHT DATA (FDR) + COCKPIT VOICE (CVR)',
        grid,
        durationMs: s4Dur,
      }),
      ...buildBorderlessActHeader({
        scenePrefix: 'bb-s4',
        kicker: '04 / TWO COMPLEMENTARY BOXES',
        title: 'Numbers Meet Human Voices',
        subtitle: 'One unit records the aircraft’s physics. The other preserves every word, switch, and warning chime.',
        accentColor: PALETTE.sky,
        grid,
        durationMs: s4Dur,
        x: safeLeft,
        y: portrait ? py(116) : py(104),
        width: portrait ? safeWidth : px(460),
        titleSize: portrait ? 42 : 40,
      }),
      makeEditorialLayer({
        id: 'bb-s4-svg',
        name: 'FDR vs CVR Dual Architecture Schematic',
        kind: 'svg',
        x: portrait ? px(360) : px(890),
        y: portrait ? py(536) : py(314),
        width: portrait ? px(590) : px(636),
        height: portrait ? py(356) : py(352),
        zIndex: 6,
        color: '#f8fafc',
        startMs: 650,
        endMs: s4Dur,
        svgConfig: {
          svgMarkup: buildBlackBoxAct4DualRecordersSvg(layout),
          fit: 'contain',
        },
        tracks: [
          fadeInTrack('bb-s4-svg-op', 650, 1550),
          trackNumber('bb-s4-svg-y', 'y', [
            [650, portrait ? py(556) : py(334), 'ease-out'],
            [1650, portrait ? py(536) : py(314), 'ease-out'],
            [7400, portrait ? py(530) : py(308), 'ease-in-out'],
            [s4Dur, portrait ? py(536) : py(314), 'ease-in-out'],
          ]),
        ],
      }),
      makeEditorialLayer({
        id: 'bb-s4-3d-fdr',
        name: 'Flight Data Recorder Unit (3D)',
        kind: 'object-3d',
        x: portrait ? px(360) : px(270),
        y: portrait ? py(914) : py(460),
        width: portrait ? px(264) : px(268),
        height: portrait ? py(206) : py(214),
        zIndex: 6,
        color: PALETTE.sky,
        startMs: 2400,
        endMs: s4Dur,
        threeConfig: {
          primitive: 'flight-data-recorder',
          lightingPreset: 'cool-tech',
          accentColor: PALETTE.sky,
          turntable: { axis: 'y', speed: 0.2, easing: 'ease-in-out' },
          animationBehaviors: [{ type: 'rotate', axis: 'y', speed: 0.18 }],
          camera: {
            orbitEnabled: false,
            radius: 4.8,
            elevation: 0.68,
            framingPreset: portrait ? 'portrait' : 'landscape',
          },
        },
        tracks: [fadeInTrack('bb-s4-3d-op', 2400, 3400)],
      }),
      makeEditorialLayer({
        id: 'bb-s4-rule',
        name: 'Act 4 Sync Hairline',
        kind: 'path',
        x: portrait ? px(360) : px(890),
        y: portrait ? py(734) : py(512),
        width: portrait ? px(540) : px(590),
        height: 8,
        zIndex: 7,
        color: PALETTE.sky,
        startMs: 5200,
        endMs: s4Dur,
        pathConfig: {
          points: [
            { x: 0, y: 0.5 },
            { x: 1, y: 0.5 },
          ],
          strokeColor: PALETTE.sky,
          strokeWidth: 2,
          glow: true,
          arrowHead: false,
        },
        tracks: [
          trackNumber('bb-s4-r-p', 'pathProgress', [
            [5200, 0, 'ease-out'],
            [9600, 0.68, 'ease-in-out'],
            [13400, 1, 'ease-out'],
          ]),
        ],
      }),
      makeEditorialLayer({
        id: 'bb-s4-cue',
        name: 'Act 4 Sync Thesis Note',
        kind: 'text',
        x: portrait ? px(360) : px(890),
        y: portrait ? py(762) : py(538),
        width: portrait ? px(560) : px(590),
        height: py(30),
        anchorX: 0.5,
        anchorY: 0.5,
        zIndex: 10,
        color: PALETTE.sky,
        startMs: 8600,
        endMs: s4Dur,
        textConfig: {
          content: 'FDR = WHAT THE AIRCRAFT DID  ·  CVR = WHAT THE CREW HEARD',
          fontFamily: '"IBM Plex Mono", monospace',
          fontSize: fs(15),
          fontWeight: 700,
          align: 'center',
          letterSpacing: 1.3,
          lineHeight: 1.2,
          revealMode: 'none',
        },
        tracks: [fadeInTrack('bb-s4-cue-op', 8600, 9600, 0.94)],
      }),
      ...buildCinematicSubtitleLayers(
        'bb-s4',
        [
          { startMs: 250, endMs: 3500, text: 'Commercial jets actually carry two armored orange vaults side by side.' },
          { startMs: 3600, endMs: 7000, text: 'The Flight Data Recorder logs over a thousand parameters like altitude and thrust.' },
          { startMs: 7100, endMs: 10500, text: 'The Cockpit Voice Recorder captures crew dialogue, alarms, and even subtle switch clicks.' },
          { startMs: 10600, endMs: 13800, text: 'Synced to the same clock, they reveal both what the plane did and why.' },
        ],
        grid,
      ),
    ],
  };

  // ==========================================================================
  // ACT 5 (15.0s) — Underwater Locator Beacon (ULB)
  // ==========================================================================
  const s5Dur = 15000;
  const scene5: MotionScene = {
    id: 's5',
    name: '5. The Underwater Locator Beacon',
    durationMs: s5Dur,
    background: { kind: 'noir-stage', color: '#030b16', secondaryColor: '#062033', grain: 0.025 },
    effects: { vignette: 0.36, colorGrade: 'cinematic' },
    transition: 'fade',
    transitionDurationMs: 550,
    camera: makeDriftCamera('bb-s5-cam', s5Dur, { fromZoom: 1.0, toZoom: 1.038 }),
    notes:
      'What if a crash happens over open water? An Underwater Locator Beacon is mounted on or beside the crash-protected recorder. Immersion in fresh or salt water activates it, and its 37.5-kilohertz acoustic signal helps underwater search teams locate the recorder.',
    soundCues: [
      { timeMs: 0, label: 'Deep ocean abyssal ambience', kind: 'ambience' },
      { timeMs: 2200, label: '37.5 kHz sonar ping pulse', kind: 'ping' },
      { timeMs: 6200, label: '37.5 kHz sonar ping pulse', kind: 'ping' },
      { timeMs: 10200, label: '37.5 kHz sonar ping pulse', kind: 'ping' },
    ],
    layers: [
      ...buildArtPlateBackdropLayers({
        scenePrefix: 'bb-s5',
        assetId: 'blackbox-plate-act5',
        src: BLACK_BOX_PLATE_URLS.act5,
        grid,
        durationMs: s5Dur,
        plateOpacity: 0.84,
        scrimColor: 'rgba(3, 12, 24, 0.60)',
        scaleFrom: 1.02,
        scaleTo: 1.09,
      }),
      buildArchivalFootnoteLayer({
        id: 'bb-s5-footnote',
        content: 'ABYSSAL RECOVERY SYSTEM · 37.5 kHz UNDERWATER LOCATOR BEACON',
        grid,
        durationMs: s5Dur,
      }),
      ...buildBorderlessActHeader({
        scenePrefix: 'bb-s5',
        kicker: '05 / DEEP-SEA RECOVERY',
        title: 'A Signal Beneath the Surface',
        subtitle: 'Fresh or salt water activates the 37.5 kHz beacon, which can be detected by specialised underwater receivers.',
        accentColor: PALETTE.cyan,
        grid,
        durationMs: s5Dur,
        x: safeLeft,
        y: portrait ? py(116) : py(104),
        width: portrait ? safeWidth : px(460),
        titleSize: portrait ? 42 : 40,
      }),
      makeEditorialLayer({
        id: 'bb-s5-svg',
        name: '37.5 kHz Deep-Sea Sonar Recovery Schematic',
        kind: 'svg',
        x: portrait ? px(360) : px(890),
        y: portrait ? py(536) : py(314),
        width: portrait ? px(590) : px(636),
        height: portrait ? py(356) : py(352),
        zIndex: 6,
        color: '#f8fafc',
        startMs: 650,
        endMs: s5Dur,
        svgConfig: {
          svgMarkup: buildBlackBoxAct5BeaconRecoverySvg(layout),
          fit: 'contain',
        },
        tracks: [
          fadeInTrack('bb-s5-svg-op', 650, 1550),
          trackNumber('bb-s5-svg-y', 'y', [
            [650, portrait ? py(556) : py(334), 'ease-out'],
            [1650, portrait ? py(536) : py(314), 'ease-out'],
            [8000, portrait ? py(530) : py(308), 'ease-in-out'],
            [s5Dur, portrait ? py(536) : py(314), 'ease-in-out'],
          ]),
        ],
      }),
      makeEditorialLayer({
        id: 'bb-s5-3d-ulb',
        name: 'Underwater Locator Beacon (3D)',
        kind: 'object-3d',
        x: portrait ? px(360) : px(270),
        y: portrait ? py(914) : py(460),
        width: portrait ? px(264) : px(268),
        height: portrait ? py(206) : py(214),
        zIndex: 6,
        color: PALETTE.cyan,
        startMs: 2200,
        endMs: s5Dur,
        threeConfig: {
          primitive: 'underwater-locator-beacon',
          lightingPreset: 'underwater-caustics',
          accentColor: PALETTE.cyan,
          turntable: { axis: 'y', speed: 0.24, easing: 'ease-in-out' },
          animationBehaviors: [{ type: 'rotate', axis: 'y', speed: 0.22 }],
          camera: {
            orbitEnabled: false,
            radius: 4.7,
            elevation: 0.7,
            framingPreset: portrait ? 'portrait' : 'landscape',
          },
        },
        tracks: [
          fadeInTrack('bb-s5-ulb-op', 2200, 3200),
          trackNumber('bb-s5-ulb-s', 'scaleX', [
            [2200, 0.92, 'ease-out'],
            [3600, 1.0, 'ease-out'],
            [9200, 1.05, 'ease-in-out'],
            [s5Dur, 1.0, 'ease-in-out'],
          ]),
        ],
      }),
      makeEditorialLayer({
        id: 'bb-s5-rule',
        name: 'Act 5 Sonar Range Hairline',
        kind: 'path',
        x: portrait ? px(360) : px(890),
        y: portrait ? py(734) : py(512),
        width: portrait ? px(540) : px(590),
        height: 8,
        zIndex: 7,
        color: PALETTE.cyan,
        startMs: 5600,
        endMs: s5Dur,
        pathConfig: {
          points: [
            { x: 0, y: 0.5 },
            { x: 1, y: 0.5 },
          ],
          strokeColor: PALETTE.cyan,
          strokeWidth: 2,
          glow: true,
          arrowHead: false,
        },
        tracks: [
          trackNumber('bb-s5-r-p', 'pathProgress', [
            [5600, 0, 'ease-out'],
            [10200, 0.68, 'ease-in-out'],
            [14400, 1, 'ease-out'],
          ]),
        ],
      }),
      makeEditorialLayer({
        id: 'bb-s5-cue',
        name: 'Act 5 Beacon Telemetry Note',
        kind: 'text',
        x: portrait ? px(360) : px(890),
        y: portrait ? py(762) : py(538),
        width: portrait ? px(560) : px(590),
        height: py(30),
        anchorX: 0.5,
        anchorY: 0.5,
        zIndex: 10,
        color: PALETTE.cyan,
        startMs: 9200,
        endMs: s5Dur,
        textConfig: {
          content: '20,000 FT / 6,096 M PRESSURE · 37.5 kHz ULB',
          fontFamily: '"IBM Plex Mono", monospace',
          fontSize: fs(15.5),
          fontWeight: 700,
          align: 'center',
          letterSpacing: 1.4,
          lineHeight: 1.2,
          revealMode: 'none',
        },
        tracks: [fadeInTrack('bb-s5-cue-op', 9200, 10200, 0.94)],
      }),
      ...buildCinematicSubtitleLayers(
        'bb-s5',
        [
          { startMs: 250, endMs: 3700, text: 'If a plane goes down at sea, surviving the impact is only half the mission.' },
          { startMs: 3800, endMs: 7400, text: 'A water-activated Underwater Locator Beacon is mounted on or beside the crash-protected recorder.' },
          { startMs: 7500, endMs: 11100, text: 'Immersion in fresh or salt water activates the beacon, which transmits a 37.5-kilohertz acoustic signal.' },
          { startMs: 11200, endMs: 14800, text: 'At depths approaching 20,000 feet (6,096 metres), specialised underwater receivers can detect the beacon; operating duration varies by beacon standard and model.' },
        ],
        grid,
      ),
    ],
  };

  // ==========================================================================
  // ACT 6 (14.0s) — Reconstructing the Final Minutes
  // ==========================================================================
  const s6Dur = 14000;
  const scene6: MotionScene = {
    id: 's6',
    name: '6. Reconstructing the Final Minutes',
    durationMs: s6Dur,
    background: { kind: 'studio-backdrop', color: '#070f18', secondaryColor: '#0b2220', grain: 0.024 },
    effects: { vignette: 0.32, colorGrade: 'cinematic' },
    transition: 'match-dissolve',
    transitionDurationMs: 550,
    camera: makeDriftCamera('bb-s6-cam', s6Dur, { fromZoom: 1.0, toZoom: 1.032 }),
    notes:
      'Back in a forensic aviation lab, specialists clean the memory board, extract raw flight data, and align every cockpit voice with 3D flight telemetry—turning a tragedy into safety directives that protect millions of future flights.',
    soundCues: [
      { timeMs: 0, label: 'Cleanroom laboratory hum', kind: 'ambience' },
      { timeMs: 4200, label: 'Data readout completion click', kind: 'click' },
      { timeMs: 9600, label: 'Verified directive chime', kind: 'ping' },
    ],
    layers: [
      buildAtmosphericDepthLayer({
        scenePrefix: 'bb-s6',
        grid,
        durationMs: s6Dur,
        color: PALETTE.emeraldHero,
        opacity: 0.22,
      }),
      buildArchivalFootnoteLayer({
        id: 'bb-s6-footnote',
        content: 'INVESTIGATION WORKFLOW · MEMORY EXTRACTION TO SAFETY DIRECTIVES',
        grid,
        durationMs: s6Dur,
      }),
      ...buildBorderlessActHeader({
        scenePrefix: 'bb-s6',
        kicker: '06 / INSIDE THE FORENSIC LAB',
        title: 'From Recovered Chips to Safer Skies',
        accentColor: PALETTE.emerald,
        grid,
        durationMs: s6Dur,
        x: safeLeft,
        y: portrait ? py(110) : py(72),
        width: portrait ? safeWidth : px(900),
        titleSize: portrait ? 38 : 36,
      }),
      makeEditorialLayer({
        id: 'bb-s6-svg',
        name: 'Forensic Aviation Lab Reconstruction Pipeline',
        kind: 'svg',
        x: Math.round(width / 2),
        y: portrait ? py(584) : py(350),
        width: portrait ? px(600) : px(1120),
        height: portrait ? py(536) : py(298),
        zIndex: 6,
        color: '#f8fafc',
        startMs: 550,
        endMs: s6Dur,
        svgConfig: {
          svgMarkup: buildBlackBoxAct6ReconstructionSvg(layout),
          fit: 'contain',
        },
        tracks: [
          fadeInTrack('bb-s6-svg-op', 550, 1450),
          trackNumber('bb-s6-svg-y', 'y', [
            [550, portrait ? py(604) : py(364), 'ease-out'],
            [1550, portrait ? py(584) : py(350), 'ease-out'],
            [7400, portrait ? py(578) : py(345), 'ease-in-out'],
            [s6Dur, portrait ? py(584) : py(350), 'ease-in-out'],
          ]),
        ],
      }),
      makeEditorialLayer({
        id: 'bb-s6-rule',
        name: 'Act 6 Pipeline Hairline',
        kind: 'path',
        x: Math.round(width / 2),
        y: portrait ? py(884) : py(514),
        width: portrait ? px(560) : px(1060),
        height: 8,
        zIndex: 7,
        color: PALETTE.emerald,
        startMs: 3600,
        endMs: s6Dur,
        pathConfig: {
          points: [
            { x: 0, y: 0.5 },
            { x: 1, y: 0.5 },
          ],
          strokeColor: PALETTE.emerald,
          strokeWidth: 2.2,
          glow: true,
          arrowHead: true,
        },
        tracks: [
          trackNumber('bb-s6-r-p', 'pathProgress', [
            [3600, 0, 'ease-out'],
            [8600, 0.65, 'ease-in-out'],
            [13400, 1, 'ease-out'],
          ]),
        ],
      }),
      makeEditorialLayer({
        id: 'bb-s6-cue',
        name: 'Act 6 Safety Loop Note',
        kind: 'text',
        x: Math.round(width / 2),
        y: portrait ? py(920) : py(540),
        width: portrait ? safeWidth : px(980),
        height: py(30),
        anchorX: 0.5,
        anchorY: 0.5,
        zIndex: 10,
        color: PALETTE.emerald,
        startMs: 8400,
        endMs: s6Dur,
        textConfig: {
          content: 'RECOVERED DATA → ROOT CAUSE → GLOBAL AIRWORTHINESS FIXES',
          fontFamily: '"IBM Plex Mono", monospace',
          fontSize: fs(16),
          fontWeight: 700,
          align: 'center',
          letterSpacing: 1.5,
          lineHeight: 1.2,
          revealMode: 'none',
        },
        tracks: [fadeInTrack('bb-s6-cue-op', 8400, 9400, 0.94)],
      }),
      ...buildCinematicSubtitleLayers(
        'bb-s6',
        [
          { startMs: 250, endMs: 3500, text: 'In the forensic lab, recorders pulled from salt water stay wet until ultrasonic cleaning.' },
          { startMs: 3600, endMs: 7000, text: 'Even if the orange shell is charred, technicians extract raw bytes from the intact chips.' },
          { startMs: 7100, endMs: 10500, text: 'Flight parameters sync millisecond-by-millisecond with cockpit voices to rebuild the flight.' },
          { startMs: 10600, endMs: 13800, text: 'Those lessons rewrite avionics software, checklists, and safety rules for every airline.' },
        ],
        grid,
      ),
    ],
  };

  // ==========================================================================
  // ACT 7 (12.0s) — Two-Phase Obsidian Museum Finale: Every Flight Made Safer
  // ==========================================================================
  const s7Dur = 12000;
  const phaseASplit = 6200;
  const scene7: MotionScene = {
    id: 's7',
    name: '7. Every Flight Made Safer',
    durationMs: s7Dur,
    background: { kind: 'noir-stage', color: '#060a12', secondaryColor: '#12151f', grain: 0.022 },
    effects: { vignette: 0.36, colorGrade: 'cinematic' },
    transition: 'fade',
    transitionDurationMs: 600,
    camera: makeDriftCamera('bb-s7-cam', s7Dur, { fromZoom: 1.03, toZoom: 1.0 }),
    notes:
      'An airplane black box does not survive by magic. It relies on aft placement, a steel or titanium shell, dry-silica insulation, solid-state memory, and an underwater locator beacon—built so aviation can keep learning.',
    soundCues: [
      { timeMs: 0, label: 'Warm obsidian finale chord', kind: 'ambience' },
      { timeMs: 6200, label: 'Closing thesis reveal chime', kind: 'ping' },
    ],
    layers: [
      buildAtmosphericDepthLayer({
        scenePrefix: 'bb-s7',
        grid,
        durationMs: s7Dur,
        color: PALETTE.orange,
        opacity: 0.24,
      }),
      buildArchivalFootnoteLayer({
        id: 'bb-s7-footnote',
        content: 'MOTION STUDIO FLAGSHIP EDITION · AEROSPACE SYSTEMS EXPLAINER',
        grid,
        durationMs: s7Dur,
      }),
      // Phase A: Hero 3D Flight Data Recorder turntable
      makeEditorialLayer({
        id: 'bb-s7-3d-hero',
        name: 'Flight Data Recorder Museum Turntable (3D)',
        kind: 'object-3d',
        x: Math.round(width / 2),
        y: portrait ? py(500) : py(286),
        width: portrait ? px(440) : px(460),
        height: portrait ? py(360) : py(330),
        zIndex: 6,
        color: PALETTE.orange,
        startMs: 0,
        endMs: phaseASplit,
        threeConfig: {
          primitive: 'flight-data-recorder',
          lightingPreset: 'soft-product',
          accentColor: PALETTE.orange,
          turntable: { axis: 'y', speed: 0.24, easing: 'ease-in-out' },
          animationBehaviors: [{ type: 'rotate', axis: 'y', speed: 0.22 }],
          camera: {
            orbitEnabled: false,
            radius: 4.5,
            elevation: 0.68,
            framingPreset: portrait ? 'portrait' : 'landscape',
          },
        },
        tracks: [fadeInOutTrack('bb-s7-3d-op', 0, 900, phaseASplit - 900, phaseASplit, 1)],
      }),
      makeEditorialLayer({
        id: 'bb-s7-banner',
        name: 'Finale Engineering Pillar Banner',
        kind: 'text',
        x: Math.round(width / 2),
        y: portrait ? py(736) : py(496),
        width: portrait ? safeWidth : px(980),
        height: py(42),
        anchorX: 0.5,
        anchorY: 0.5,
        zIndex: 10,
        color: PALETTE.orangeSoft,
        startMs: 800,
        endMs: phaseASplit - 100,
        textConfig: {
          content: 'AFT PLACEMENT  ·  CSMU PROTECTION  ·  37.5 kHz BEACON',
          fontFamily: '"IBM Plex Mono", monospace',
          fontSize: fs(19),
          fontWeight: 700,
          align: 'center',
          letterSpacing: 1.5,
          lineHeight: 1.25,
          revealMode: 'none',
        },
        tracks: [fadeInOutTrack('bb-s7-b-op', 800, 1600, phaseASplit - 900, phaseASplit - 100, 0.94)],
      }),
      // Phase B: Borderless Closing Documentary Thesis
      makeEditorialLayer({
        id: 'bb-s7-eyebrow',
        name: 'Closing Thesis Eyebrow',
        kind: 'text',
        x: Math.round(width / 2),
        y: portrait ? py(426) : py(224),
        width: portrait ? safeWidth : px(920),
        height: py(34),
        anchorX: 0.5,
        anchorY: 0.5,
        zIndex: 10,
        color: PALETTE.orangeSoft,
        startMs: phaseASplit + 150,
        endMs: s7Dur,
        textConfig: {
          content: 'THE TAKEAWAY · ENGINEERED TO PRESERVE THE TRUTH',
          fontFamily: '"IBM Plex Mono", monospace',
          fontSize: fs(18),
          fontWeight: 700,
          align: 'center',
          letterSpacing: 2.0,
          lineHeight: 1.2,
          revealMode: 'none',
        },
        tracks: [fadeInTrack('bb-s7-ey-op', phaseASplit + 150, phaseASplit + 900)],
      }),
      makeEditorialLayer({
        id: 'bb-s7-title',
        name: 'Closing Documentary Thesis',
        kind: 'text',
        x: Math.round(width / 2),
        y: portrait ? py(562) : py(336),
        width: portrait ? safeWidth : px(1020),
        height: py(148),
        anchorX: 0.5,
        anchorY: 0.5,
        zIndex: 10,
        color: PALETTE.inkLight,
        startMs: phaseASplit + 400,
        endMs: s7Dur,
        textConfig: {
          content: 'Built to outlast the unimaginable, so every future flight is safer.',
          fontFamily: '"Playfair Display", Georgia, serif',
          fontSize: fs(portrait ? 40 : 44),
          fontWeight: 700,
          align: 'center',
          letterSpacing: -0.4,
          lineHeight: 1.2,
          revealMode: 'none',
        },
        tracks: [
          fadeInTrack('bb-s7-t-op', phaseASplit + 400, phaseASplit + 1300),
          trackNumber('bb-s7-t-y', 'y', [
            [phaseASplit + 400, portrait ? py(580) : py(354), 'ease-out'],
            [phaseASplit + 1500, portrait ? py(562) : py(336), 'ease-out'],
          ]),
        ],
      }),
      makeEditorialLayer({
        id: 'bb-s7-rule',
        name: 'Closing Thesis Hairline',
        kind: 'path',
        x: Math.round(width / 2),
        y: portrait ? py(682) : py(448),
        width: portrait ? px(420) : px(840),
        height: 8,
        zIndex: 10,
        color: PALETTE.orange,
        startMs: phaseASplit + 800,
        endMs: s7Dur,
        pathConfig: {
          points: [
            { x: 0, y: 0.5 },
            { x: 1, y: 0.5 },
          ],
          strokeColor: PALETTE.orange,
          strokeWidth: 2,
          glow: true,
          arrowHead: false,
        },
        tracks: [
          trackNumber('bb-s7-r-p', 'pathProgress', [
            [phaseASplit + 800, 0, 'ease-out'],
            [s7Dur - 600, 1, 'ease-out'],
          ]),
        ],
      }),
      ...buildCinematicSubtitleLayers(
        'bb-s7',
        [
          { startMs: 250, endMs: 3900, text: 'A black box does not survive by luck—it survives by layered physics.' },
          { startMs: 4000, endMs: 7800, text: 'Aft recorder placement, CSMU protection, and the underwater locator beacon all help preserve evidence.' },
          { startMs: 7900, endMs: 11800, text: 'Each recovered chip turns the rarest failure into safer skies for millions.' },
        ],
        grid,
      ),
    ],
  };

  return [scene1, scene2, scene3, scene4, scene5, scene6, scene7];
}

export function createBlackBoxFlagshipProject(options: FlagshipShowcaseBuildOptions = {}): MotionProject {
  const aspectRatio = options.aspectRatio === '9:16' ? '9:16' : '16:9';
  const width = options.width ?? (aspectRatio === '9:16' ? 720 : 1280);
  const height = options.height ?? (aspectRatio === '9:16' ? 1280 : 720);
  const fps: 24 | 25 | 30 | 60 =
    options.fps === 24 || options.fps === 25 || options.fps === 30 || options.fps === 60 ? options.fps : 30;
  const now = new Date().toISOString();

  const landscapeScenes = buildBlackBoxScenesForDimensions(
    aspectRatio === '16:9' ? width : 1280,
    aspectRatio === '16:9' ? height : 720,
  );
  const portraitScenes = buildBlackBoxScenesForDimensions(
    aspectRatio === '9:16' ? width : 720,
    aspectRatio === '9:16' ? height : 1280,
  );
  const activeScenes =
    aspectRatio === '9:16' && width === 720 && height === 1280
      ? portraitScenes
      : aspectRatio === '16:9' && width === 1280 && height === 720
        ? landscapeScenes
        : buildBlackBoxScenesForDimensions(width, height);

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
    id: options.projectId || `story-black-box-${aspectRatio.replace(':', 'x')}`,
    title: 'How Does an Airplane Black Box Survive a Crash?',
    schemaVersion: 1,
    createdAt: now,
    updatedAt: now,
    revision: 1,
    templateId: STORY_BLACK_BOX_ID,
    aspectRatio,
    width,
    height,
    fps,
    assets: STORY_BLACK_BOX_STATIC_ASSETS.map(asset => ({ ...asset })),
    scenes: activeScenes,
    audioTracks: [],
    aspectVariants: {
      '16:9': { width: aspectRatio === '16:9' ? width : 1280, height: aspectRatio === '16:9' ? height : 720, scenes: landscapeScenes },
      '9:16': { width: aspectRatio === '9:16' ? width : 720, height: aspectRatio === '9:16' ? height : 1280, scenes: portraitScenes },
    },
    aiMeta: {
      prompt: 'How does an airplane black box survive a crash?',
      modelUsed: 'flagship-showcase-director',
      sourceStoryId: STORY_BLACK_BOX_ID,
      primaryStyleId: 'technical-3d-cutaway',
      styleName: 'Prestige Aerospace Engineering Documentary',
      language: 'English',
      narrationScript: narrationSegments.map(segment => segment.text).join(' '),
      narrationSegments,
      sourceAccuracyNote:
        'Based on FAA TSO-C124c and EUROCAE ED-112A crash-survivability requirements. ED-112A references a 3,400 g impact shock over 6.5 ms, a 1,100 °C high-temperature fire for 60 minutes, a 5,000 lb static crush test, a 500 lb pin-penetration test, deep-sea pressure and seawater-immersion tests, and a 37.5 kHz underwater locator beacon. Exact test conditions and installation requirements depend on the applicable recorder standard and aircraft certification.',
      productionBible: {
        palette: ['#070b14', '#0f172a', '#f97316', '#fbbf24', '#22d3ee', '#10b981', '#f8fafc'],
        lighting: 'Obsidian aerospace studio lighting shifting from aft-tail International Orange through furnace amber and abyssal sonar cyan to cleanroom emerald.',
        cameraMotif: 'Measured editorial push-ins following a flight data recorder from tail mounting through titanium armor, certification fire, deep-sea recovery, and forensic reconstruction.',
        characters: [],
      },
    },
  };
}

export const STORY_BLACK_BOX_FLAGSHIP_DIRECTOR: FlagshipShowcaseDirector = {
  storyId: STORY_BLACK_BOX_ID,
  meta: {
    storyId: STORY_BLACK_BOX_ID,
    showcaseId: 'showcase-airplane-black-box',
    eyebrow: 'AEROSPACE ENGINEERING DOCUMENTARY · FLAGSHIP EDITION',
    title: 'How Does an Airplane Black Box Survive a Crash?',
    summary:
      'Seven-act prestige aerospace documentary explaining aft recorder placement, three protective barriers around the CSMU (aluminium memory housing, dry-silica insulation and steel/titanium outer shell), ED-112A crash-survivability tests, dual FDR/CVR telemetry, and the 37.5 kHz underwater locator beacon.',
    visualStyle: 'Prestige Aerospace Editorial · 3D PBR + Cutaway Schematics',
    formatLabel: '16:9 / 9:16',
    capabilities: [
      '4 bespoke zero-text aerospace art plates',
      '3D PBR Flight Data Recorder & Deep-Sea ULB',
      'CSMU Armor & ED-112A Certification Schematics',
      'Native 16:9 & 9:16 Editorial Masters',
    ],
    thumbnailUrl: BLACK_BOX_PLATE_URLS.gallery,
    previewTimeMs: 4200,
    supportsPortraitVariant: true,
  },
  buildProject: createBlackBoxFlagshipProject,
};

registerFlagshipShowcaseDirector(STORY_BLACK_BOX_FLAGSHIP_DIRECTOR);
