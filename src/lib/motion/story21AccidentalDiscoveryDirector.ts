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
  buildAct1CoronarySchematicSvg,
  buildAct2CompoundSpecSvg,
  buildAct3ProgrammeTimelineSvg,
  buildAct4ClinicalSignalSvg,
  buildAct5Pde5PathwaySchematicSvg,
  buildAct6LeftDossierSvg,
  buildAct6RightDossierSvg,
  buildAct7ApprovalProvenanceSvg,
  type EditorialSchematicLayout,
} from './story21AccidentalDiscoverySchematics';
import type { MotionProject, MotionScene } from './motionTypes';

export const STORY_21_ID = 'story-21-the-accidental-discovery';

const PLATE_URLS = {
  act1: '/assets/motion/showcases/story-21/act1-lab-bench.jpg',
  act3: '/assets/motion/showcases/story-21/act3-archival-desk.jpg',
  act4: '/assets/motion/showcases/story-21/act4-clinical-study.jpg',
  act6: '/assets/motion/showcases/story-21/act6-research-pivot.jpg',
  gallery: '/assets/motion/showcases/story-21/gallery-keyart.jpg',
} as const;

const STORY_21_STATIC_ASSETS = [
  createStaticImageAsset('story21-plate-act1', 'Act 1 Laboratory Bench Plate', PLATE_URLS.act1),
  createStaticImageAsset('story21-plate-act3', 'Act 3 Archival Desk Plate', PLATE_URLS.act3),
  createStaticImageAsset('story21-plate-act4', 'Act 4 Clinical Study Plate', PLATE_URLS.act4),
  createStaticImageAsset('story21-plate-act6', 'Act 6 Research Pivot Plate', PLATE_URLS.act6),
];

const PALETTE = {
  amber: '#e6be82',
  amberDeep: '#c98a3a',
  cyan: '#7dd3fc',
  cyanBright: '#38bdf8',
  rose: '#fda4af',
  emerald: '#6ee7b7',
  sapphire: '#60a5fa',
  sapphireHero: '#2b7de9',
  inkLight: '#f8fafc',
  inkMuted: '#cbd5e1',
} as const;

function buildStory21ScenesForDimensions(width: number, height: number): MotionScene[] {
  const grid = createEditorialGrid(width, height);
  const { portrait, px, py, fs, safeLeft, safeWidth } = grid;
  const layout: EditorialSchematicLayout = portrait ? 'portrait' : 'landscape';

  // ==========================================================================
  // ACT 1 (12.0s) — The Question Was Angina
  // ==========================================================================
  const s1Dur = 12000;
  const scene1: MotionScene = {
    id: 's1',
    name: '1. The Question Was Angina',
    durationMs: s1Dur,
    background: { kind: 'studio-backdrop', color: '#102033', secondaryColor: '#050b14', grain: 0.03 },
    effects: { vignette: 0.34, colorGrade: 'editorial' },
    transition: 'fade',
    transitionDurationMs: 520,
    camera: makeDriftCamera('s21-s1-cam', s1Dur, { fromZoom: 1.0, toZoom: 1.035 }),
    notes:
      'In the late 1980s, researchers at Pfizer were investigating a new way to treat angina: the chest pain that can happen when the heart does not receive enough oxygen-rich blood.',
    soundCues: [
      { timeMs: 0, label: 'Quiet archival laboratory room tone', kind: 'ambience' },
      { timeMs: 2400, label: 'Coronary diagram hairline reveal', kind: 'whoosh' },
      { timeMs: 6200, label: 'Archival research notebook page turn', kind: 'click' },
    ],
    layers: [
      ...buildArtPlateBackdropLayers({
        scenePrefix: 's21-s1',
        assetId: 'story21-plate-act1',
        src: PLATE_URLS.act1,
        grid,
        durationMs: s1Dur,
        plateOpacity: 0.88,
        scrimColor: 'rgba(6, 13, 24, 0.56)',
        scaleFrom: 1.03,
        scaleTo: 1.11,
      }),
      buildArchivalFootnoteLayer({
        id: 's21-s1-footnote',
        content: 'ILLUSTRATIVE RECONSTRUCTION · NOT ARCHIVAL FOOTAGE',
        grid,
        durationMs: s1Dur,
      }),
      ...buildBorderlessActHeader({
        scenePrefix: 's21-s1',
        kicker: '01 / THE ORIGINAL TARGET',
        title: 'The Question Was Angina',
        subtitle: 'Late 1980s Pfizer research aimed to ease chest pain caused by restricted coronary blood flow.',
        accentColor: PALETTE.amber,
        grid,
        durationMs: s1Dur,
        x: safeLeft,
        y: portrait ? py(118) : py(114),
        width: portrait ? safeWidth : px(460),
        titleSize: portrait ? 44 : 42,
      }),
      // Bespoke Coronary Circulation SVG Schematic
      makeEditorialLayer({
        id: 's21-s1-coronary-svg',
        name: 'Coronary Circulation Schematic',
        kind: 'svg',
        x: portrait ? px(360) : px(906),
        y: portrait ? py(640) : py(334),
        width: portrait ? px(632) : px(610),
        height: portrait ? py(450) : py(388),
        zIndex: 8,
        startMs: 2200,
        endMs: s1Dur,
        svgConfig: { svgMarkup: buildAct1CoronarySchematicSvg(layout) },
        tracks: [
          fadeInTrack('s21-s1-svg-op', 2200, 3200),
          trackNumber('s21-s1-svg-sx', 'scaleX', [
            [2200, 0.94, 'ease-out'],
            [3400, 1.0, 'ease-out'],
          ]),
          trackNumber('s21-s1-svg-sy', 'scaleY', [
            [2200, 0.94, 'ease-out'],
            [3400, 1.0, 'ease-out'],
          ]),
        ],
      }),
      // Animated editorial arterial flow trace beneath the header (Beat 2 -> Beat 3 progression)
      makeEditorialLayer({
        id: 's21-s1-flow-rule',
        name: 'Coronary Oxygen Demand Trace',
        kind: 'path',
        x: portrait ? px(360) : px(294),
        y: portrait ? py(904) : py(430),
        width: portrait ? px(560) : px(452),
        height: 8,
        zIndex: 9,
        color: PALETTE.amber,
        startMs: 3600,
        endMs: s1Dur,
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
          trackNumber('s21-s1-flow-p', 'pathProgress', [
            [3600, 0, 'ease-in-out'],
            [8600, 1, 'ease-in-out'],
          ]),
        ],
      }),
      // Beat 3 -> Beat 4 archival bench anchor note
      makeEditorialLayer({
        id: 's21-s1-bench-note',
        name: 'Archival Programme Anchor',
        kind: 'text',
        x: safeLeft,
        y: portrait ? py(954) : py(486),
        width: portrait ? safeWidth : px(452),
        height: py(72),
        anchorX: 0,
        anchorY: 0.5,
        zIndex: 10,
        color: PALETTE.amber,
        startMs: 6200,
        endMs: s1Dur,
        textConfig: {
          content: 'ORIGINAL GOAL · BETTER CARDIOVASCULAR TREATMENT\nSANDWICH, KENT · LATE 1980s RESEARCH PROGRAMME',
          fontFamily: '"IBM Plex Mono", monospace',
          fontSize: fs(portrait ? 16 : 16),
          fontWeight: 700,
          align: 'left',
          letterSpacing: 1.2,
          lineHeight: 1.48,
          revealMode: 'none',
        },
        tracks: [
          fadeInTrack('s21-s1-bn-op', 6200, 7100),
          trackNumber('s21-s1-bn-x', 'x', [
            [6200, safeLeft - px(24), 'ease-out'],
            [7200, safeLeft, 'ease-out'],
          ]),
        ],
      }),
      // Beat 4 transition sweep path
      makeEditorialLayer({
        id: 's21-s1-transition-rule',
        name: 'Act 1 Closing Hairline',
        kind: 'path',
        x: portrait ? px(360) : px(906),
        y: portrait ? py(1010) : py(552),
        width: portrait ? px(560) : px(610),
        height: 6,
        zIndex: 9,
        color: PALETTE.cyan,
        startMs: 8800,
        endMs: s1Dur,
        pathConfig: {
          points: [
            { x: 0, y: 0.5 },
            { x: 1, y: 0.5 },
          ],
          strokeColor: PALETTE.cyan,
          strokeWidth: 2,
          glow: false,
          arrowHead: false,
        },
        tracks: [
          trackNumber('s21-s1-tr-p', 'pathProgress', [
            [8800, 0, 'ease-out'],
            [11600, 1, 'ease-out'],
          ]),
        ],
      }),
      ...buildCinematicSubtitleLayers(
        's21-s1',
        [
          { startMs: 200, endMs: 3000, text: 'In the late 1980s, researchers were investigating angina.' },
          { startMs: 3100, endMs: 6000, text: 'Chest pain caused when the heart lacks oxygen-rich blood.' },
          { startMs: 6100, endMs: 9000, text: 'Their search was strictly for a better cardiovascular treatment.' },
          { startMs: 9100, endMs: 11800, text: 'The original target was the heart.' },
        ],
        grid,
      ),
    ],
  };

  // ==========================================================================
  // ACT 2 (12.0s) — A Compound Takes Shape (UK-92,480 + 3D Molecule)
  // ==========================================================================
  const s2Dur = 12000;
  const scene2: MotionScene = {
    id: 's2',
    name: '2. A Compound Takes Shape',
    durationMs: s2Dur,
    background: { kind: 'studio-backdrop', color: '#0e223a', secondaryColor: '#050b14', grain: 0.025 },
    effects: { vignette: 0.30, colorGrade: 'cinematic' },
    transition: 'match-dissolve',
    transitionDurationMs: 520,
    camera: makeDriftCamera('s21-s2-cam', s2Dur, { fromZoom: 1.0, toZoom: 1.03 }),
    notes:
      'Their compound, known during development as UK-92,480, was designed to affect an enzyme involved in the chemistry of blood vessels. The hope was a better cardiovascular treatment.',
    soundCues: [
      { timeMs: 0, label: 'Glass vial studio reveal', kind: 'whoosh' },
      { timeMs: 3000, label: 'UK-92,480 specification tick', kind: 'click' },
      { timeMs: 5800, label: 'Molecular orbit harmonic shimmer', kind: 'ping' },
    ],
    layers: [
      buildAtmosphericDepthLayer({
        scenePrefix: 's21-s2',
        grid,
        durationMs: s2Dur,
        color: '#f5d0a9',
        opacity: 0.2,
      }),
      buildArchivalFootnoteLayer({
        id: 's21-s2-footnote',
        content: 'ILLUSTRATIVE 3D COMPOUND & ABSTRACT MOLECULAR MODEL',
        grid,
        durationMs: s2Dur,
      }),
      ...buildBorderlessActHeader({
        scenePrefix: 's21-s2',
        kicker: '02 / UK-92,480',
        title: 'A Compound Takes Shape',
        accentColor: PALETTE.amber,
        grid,
        durationMs: s2Dur,
        x: safeLeft,
        y: portrait ? py(116) : py(112),
        width: portrait ? safeWidth : px(440),
        titleSize: portrait ? 42 : 40,
      }),
      // Bespoke Swiss Compound Spec Plate (Beat 2 -> Beat 4)
      makeEditorialLayer({
        id: 's21-s2-spec-svg',
        name: 'UK-92,480 Specification Plate',
        kind: 'svg',
        x: portrait ? px(360) : px(279),
        y: portrait ? py(896) : py(410),
        width: portrait ? px(632) : px(430),
        height: portrait ? py(230) : py(290),
        zIndex: 8,
        startMs: 2400,
        endMs: s2Dur,
        svgConfig: { svgMarkup: buildAct2CompoundSpecSvg(layout) },
        tracks: [
          fadeInTrack('s21-s2-spec-op', 2400, 3300),
          trackNumber('s21-s2-spec-y', 'y', [
            [2400, portrait ? py(920) : py(430), 'ease-out'],
            [3400, portrait ? py(896) : py(410), 'ease-out'],
          ]),
        ],
      }),
      // 3D Hero #1: Bespoke Borosilicate Amber Research Vial (UK-92,480)
      makeEditorialLayer({
        id: 's21-s2-3d-vial',
        name: 'UK-92,480 Amber Research Vial (3D)',
        kind: 'object-3d',
        x: portrait ? px(360) : px(860),
        y: portrait ? py(510) : py(334),
        width: portrait ? px(280) : px(290),
        height: portrait ? py(400) : py(400),
        zIndex: 6,
        color: '#d97706',
        startMs: 0,
        endMs: s2Dur,
        threeConfig: {
          primitive: 'pharma-amber-vial',
          lightingPreset: 'soft-product',
          accentColor: '#f59e0b',
          turntable: { axis: 'y', speed: 0.28, easing: 'ease-in-out' },
          animationBehaviors: [{ type: 'rotate', axis: 'y', speed: 0.22 }],
          camera: {
            orbitEnabled: false,
            radius: 4.5,
            elevation: 0.75,
            framingPreset: portrait ? 'portrait' : 'landscape',
          },
        },
        tracks: [
          fadeInTrack('s21-s2-vial-op', 0, 750),
          // Smooth choreographed slide left at Beat 3 so the 3D molecular assembly enters with zero overlap
          trackNumber('s21-s2-vial-x', 'x', [
            [0, portrait ? px(360) : px(860), 'ease-in-out'],
            [5200, portrait ? px(360) : px(860), 'ease-in-out'],
            [6400, portrait ? px(194) : px(686), 'ease-in-out'],
            [s2Dur, portrait ? px(194) : px(686), 'ease-in-out'],
          ]),
        ],
      }),
      // 3D Hero #2: Upgraded Molecular Assembly (retains required rotate animationBehavior)
      makeEditorialLayer({
        id: 's21-s2-3d-molecule',
        name: 'Blood-Vessel Signalling Molecular Model (3D)',
        kind: 'object-3d',
        x: portrait ? px(526) : px(1042),
        y: portrait ? py(510) : py(334),
        width: portrait ? px(280) : px(320),
        height: portrait ? py(400) : py(400),
        zIndex: 6,
        color: '#38bdf8',
        startMs: 5600,
        endMs: s2Dur,
        threeConfig: {
          primitive: 'medical-molecule',
          lightingPreset: 'scientific-clinical',
          accentColor: '#f59e0b',
          animationBehaviors: [{ type: 'rotate', axis: 'y', speed: 0.24 }],
          camera: {
            orbitEnabled: true,
            orbitSpeed: 0.14,
            radius: 5.2,
            elevation: 0.9,
            framingPreset: portrait ? 'portrait' : 'landscape',
          },
        },
        tracks: [
          fadeInTrack('s21-s2-mol-op', 5600, 6700),
          trackNumber('s21-s2-mol-sx', 'scaleX', [
            [5600, 0.84, 'ease-out'],
            [6900, 1.0, 'ease-out'],
          ]),
          trackNumber('s21-s2-mol-sy', 'scaleY', [
            [5600, 0.84, 'ease-out'],
            [6900, 1.0, 'ease-out'],
          ]),
        ],
      }),
      // Precision connector hairline tracing from Vial -> Molecular Model across Beat 3 -> Beat 4
      makeEditorialLayer({
        id: 's21-s2-link-path',
        name: 'Compound to Target Connector',
        kind: 'path',
        x: portrait ? px(360) : px(864),
        y: portrait ? py(742) : py(554),
        width: portrait ? px(440) : px(540),
        height: 8,
        zIndex: 9,
        color: PALETTE.cyan,
        startMs: 6800,
        endMs: s2Dur,
        pathConfig: {
          points: [
            { x: 0, y: 0.5 },
            { x: 1, y: 0.5 },
          ],
          strokeColor: PALETTE.cyan,
          strokeWidth: 2,
          glow: true,
          arrowHead: true,
        },
        tracks: [
          trackNumber('s21-s2-link-p', 'pathProgress', [
            [6800, 0, 'ease-out'],
            [11400, 1, 'ease-out'],
          ]),
        ],
      }),
      ...buildCinematicSubtitleLayers(
        's21-s2',
        [
          { startMs: 200, endMs: 3000, text: 'A new research compound took shape: UK-92,480.' },
          { startMs: 3100, endMs: 6000, text: 'Designed to act on an enzyme in blood-vessel chemistry.' },
          { startMs: 6100, endMs: 9000, text: 'Targeting vascular signalling without inventing a claim.' },
          { startMs: 9100, endMs: 11800, text: 'The hope was a breakthrough cardiovascular treatment.' },
        ],
        grid,
      ),
    ],
  };

  // ==========================================================================
  // ACT 3 (9.0s) — The Expected Breakthrough Did Not Arrive
  // ==========================================================================
  const s3Dur = 9000;
  const scene3: MotionScene = {
    id: 's3',
    name: '3. The Expected Breakthrough Did Not Arrive',
    durationMs: s3Dur,
    background: { kind: 'studio-backdrop', color: '#101d2e', secondaryColor: '#060c15', grain: 0.03 },
    effects: { vignette: 0.36, colorGrade: 'archival' },
    transition: 'fade',
    transitionDurationMs: 520,
    camera: makeDriftCamera('s21-s3-cam', s3Dur, { fromZoom: 1.0, toZoom: 1.03, fromX: -12, toX: 12 }),
    notes: 'But the results did not deliver the breakthrough the programme had been built to find.',
    soundCues: [
      { timeMs: 0, label: 'Quiet desk paper rustle', kind: 'click' },
      { timeMs: 3200, label: 'Restrained low tonal drop', kind: 'ambience' },
    ],
    layers: [
      ...buildArtPlateBackdropLayers({
        scenePrefix: 's21-s3',
        assetId: 'story21-plate-act3',
        src: PLATE_URLS.act3,
        grid,
        durationMs: s3Dur,
        plateOpacity: 0.82,
        scrimColor: 'rgba(6, 12, 22, 0.62)',
        panFromX: -18,
        panToX: 18,
        scaleFrom: 1.06,
        scaleTo: 1.11,
      }),
      buildArchivalFootnoteLayer({
        id: 's21-s3-footnote',
        content: 'ILLUSTRATIVE RECONSTRUCTION · NO FABRICATED CLINICAL RECORDS',
        grid,
        durationMs: s3Dur,
      }),
      ...buildBorderlessActHeader({
        scenePrefix: 's21-s3',
        kicker: '03 / THE SETBACK',
        title: 'The Expected Breakthrough Did Not Arrive',
        accentColor: PALETTE.amber,
        grid,
        durationMs: s3Dur,
        x: safeLeft,
        y: portrait ? py(116) : py(114),
        width: portrait ? safeWidth : px(680),
        titleSize: portrait ? 38 : 38,
      }),
      // Bespoke Archival Programme Chronology SVG (1986 -> Early 1990s)
      makeEditorialLayer({
        id: 's21-s3-timeline-svg',
        name: 'Archival Programme Chronology',
        kind: 'svg',
        x: portrait ? px(360) : px(399),
        y: portrait ? py(464) : py(430),
        width: portrait ? px(632) : px(670),
        height: portrait ? py(250) : py(250),
        zIndex: 8,
        startMs: 1600,
        endMs: s3Dur,
        svgConfig: { svgMarkup: buildAct3ProgrammeTimelineSvg(layout) },
        tracks: [
          fadeInTrack('s21-s3-tl-op', 1600, 2600),
          trackNumber('s21-s3-tl-y', 'y', [
            [1600, portrait ? py(492) : py(454), 'ease-out'],
            [2700, portrait ? py(464) : py(430), 'ease-out'],
          ]),
        ],
      }),
      // Animated setback progress hairline
      makeEditorialLayer({
        id: 's21-s3-progress-rule',
        name: 'Chronology Progress Hairline',
        kind: 'path',
        x: portrait ? px(360) : px(399),
        y: portrait ? py(608) : py(568),
        width: portrait ? px(580) : px(670),
        height: 6,
        zIndex: 9,
        color: PALETTE.amberDeep,
        startMs: 2800,
        endMs: s3Dur,
        pathConfig: {
          points: [
            { x: 0, y: 0.5 },
            { x: 1, y: 0.5 },
          ],
          strokeColor: PALETTE.amberDeep,
          strokeWidth: 2,
          glow: false,
          arrowHead: false,
        },
        tracks: [
          trackNumber('s21-s3-pr-p', 'pathProgress', [
            [2800, 0, 'ease-in-out'],
            [6200, 1, 'ease-in-out'],
          ]),
        ],
      }),
      // Recurring 3D Amber Vial — unresolved question under cooler clinical fill
      makeEditorialLayer({
        id: 's21-s3-3d-vial',
        name: 'Unresolved Compound Vial (3D)',
        kind: 'object-3d',
        x: portrait ? px(360) : px(1010),
        y: portrait ? py(822) : py(354),
        width: portrait ? px(340) : px(350),
        height: portrait ? py(360) : py(410),
        zIndex: 7,
        color: '#b45309',
        startMs: 4200,
        endMs: s3Dur,
        threeConfig: {
          primitive: 'pharma-amber-vial',
          lightingPreset: 'scientific-clinical',
          accentColor: '#c98a3a',
          turntable: { axis: 'y', speed: 0.16, easing: 'ease-in-out' },
          camera: {
            orbitEnabled: false,
            radius: 4.7,
            elevation: 0.85,
            framingPreset: portrait ? 'portrait' : 'landscape',
          },
        },
        tracks: [
          fadeInTrack('s21-s3-vial-op', 4200, 5600),
          trackNumber('s21-s3-vial-sx', 'scaleX', [
            [4200, 0.88, 'ease-out'],
            [8400, 1.02, 'ease-out'],
          ]),
          trackNumber('s21-s3-vial-sy', 'scaleY', [
            [4200, 0.88, 'ease-out'],
            [8400, 1.02, 'ease-out'],
          ]),
        ],
      }),
      ...buildCinematicSubtitleLayers(
        's21-s3',
        [
          { startMs: 200, endMs: 3000, text: 'The expected cardiovascular breakthrough did not arrive.' },
          { startMs: 3100, endMs: 6000, text: 'The angina programme was not delivering as hoped.' },
          { startMs: 6100, endMs: 8800, text: 'The future of UK-92,480 remained an open question.' },
        ],
        grid,
      ),
    ],
  };

  // ==========================================================================
  // ACT 4 (13.0s) — The Unexpected Observation (Respectful, Non-Sexual)
  // ==========================================================================
  const s4Dur = 13000;
  const scene4: MotionScene = {
    id: 's4',
    name: '4. The Unexpected Observation',
    durationMs: s4Dur,
    background: { kind: 'studio-backdrop', color: '#0e1d30', secondaryColor: '#050b14', grain: 0.025 },
    effects: { vignette: 0.34, colorGrade: 'editorial' },
    transition: 'crossfade',
    transitionDurationMs: 560,
    camera: makeDriftCamera('s21-s4-cam', s4Dur, { fromZoom: 1.0, toZoom: 1.04 }),
    notes:
      'Then, during early clinical studies, volunteers reported an unexpected effect: erections. It was not a joke, and it was not a ready-made medicine. It was a signal worth investigating.',
    soundCues: [
      { timeMs: 0, label: 'Quiet clinical study room tone', kind: 'ambience' },
      { timeMs: 3400, label: 'Clipboard observation note beat', kind: 'click' },
      { timeMs: 7200, label: 'Measured focus shift chime', kind: 'ping' },
    ],
    layers: [
      ...buildArtPlateBackdropLayers({
        scenePrefix: 's21-s4',
        assetId: 'story21-plate-act4',
        src: PLATE_URLS.act4,
        grid,
        durationMs: s4Dur,
        plateOpacity: 0.86,
        scrimColor: 'rgba(6, 13, 24, 0.56)',
        scaleFrom: 1.02,
        scaleTo: 1.10,
      }),
      buildArchivalFootnoteLayer({
        id: 's21-s4-footnote',
        content: 'RESPECTFUL ILLUSTRATIVE RECONSTRUCTION · ANONYMOUS CLINICAL SETTING',
        grid,
        durationMs: s4Dur,
      }),
      ...buildBorderlessActHeader({
        scenePrefix: 's21-s4',
        kicker: '04 / A DIFFERENT SIGNAL',
        title: 'The Unexpected Observation',
        accentColor: PALETTE.cyan,
        grid,
        durationMs: s4Dur,
        x: safeLeft,
        y: portrait ? py(114) : py(108),
        width: portrait ? safeWidth : px(520),
        titleSize: portrait ? 40 : 38,
      }),
      // Clinical Signal Inflection SVG Plate (strictly clinical, non-sexual)
      makeEditorialLayer({
        id: 's21-s4-signal-svg',
        name: 'Clinical Signal Inflection Diagram',
        kind: 'svg',
        x: portrait ? px(360) : px(319),
        y: portrait ? py(848) : py(402),
        width: portrait ? px(632) : px(510),
        height: portrait ? py(280) : py(326),
        zIndex: 8,
        startMs: 2200,
        endMs: s4Dur,
        svgConfig: { svgMarkup: buildAct4ClinicalSignalSvg(layout) },
        tracks: [
          fadeInTrack('s21-s4-sig-op', 2200, 3300),
          trackNumber('s21-s4-sig-x', 'x', [
            [2200, portrait ? px(360) : px(285), 'ease-out'],
            [3400, portrait ? px(360) : px(319), 'ease-out'],
          ]),
        ],
      }),
      // Animated vertical clinical focus bar sweeping alongside the observation steps
      makeEditorialLayer({
        id: 's21-s4-focus-bar',
        name: 'Signal Progression Hairline',
        kind: 'path',
        x: portrait ? px(52) : px(594),
        y: portrait ? py(848) : py(402),
        width: 8,
        height: portrait ? py(240) : py(300),
        zIndex: 9,
        color: PALETTE.cyanBright,
        startMs: 3600,
        endMs: s4Dur,
        pathConfig: {
          points: [
            { x: 0.5, y: 0 },
            { x: 0.5, y: 1 },
          ],
          strokeColor: PALETTE.cyanBright,
          strokeWidth: 2.5,
          glow: true,
          arrowHead: false,
        },
        tracks: [
          trackNumber('s21-s4-fb-p', 'pathProgress', [
            [3600, 0, 'ease-in-out'],
            [9400, 1, 'ease-in-out'],
          ]),
        ],
      }),
      // Beat 3 -> Beat 4 quiet editorial stance callout placed cleanly in open upper-right negative space
      makeEditorialLayer({
        id: 's21-s4-stance-note',
        name: 'Clinical Stance Callout',
        kind: 'text',
        x: portrait ? safeLeft : px(644),
        y: portrait ? py(334) : py(132),
        width: portrait ? safeWidth : px(556),
        height: py(76),
        anchorX: 0,
        anchorY: 0.5,
        zIndex: 10,
        color: PALETTE.inkLight,
        startMs: 6500,
        endMs: s4Dur,
        textConfig: {
          content: 'Not a joke. Not a ready-made medicine.\nA consistent physiological signal worth investigating.',
          fontFamily: '"Playfair Display", Georgia, serif',
          fontSize: fs(portrait ? 22 : 21),
          fontWeight: 600,
          align: 'left',
          letterSpacing: 0,
          lineHeight: 1.32,
          revealMode: 'none',
          strokeColor: 'rgba(5, 10, 18, 0.85)',
          strokeWidth: 3,
        },
        tracks: [
          fadeInTrack('s21-s4-st-op', 6500, 7600),
          trackNumber('s21-s4-st-y', 'y', [
            [6500, portrait ? py(356) : py(154), 'ease-out'],
            [7700, portrait ? py(334) : py(132), 'ease-out'],
          ]),
        ],
      }),
      // Beat 4 closing inquiry rule leading into biology
      makeEditorialLayer({
        id: 's21-s4-bridge-rule',
        name: 'Inquiry Transition Hairline',
        kind: 'path',
        x: portrait ? px(360) : px(922),
        y: portrait ? py(1012) : py(194),
        width: portrait ? px(560) : px(540),
        height: 6,
        zIndex: 9,
        color: PALETTE.amber,
        startMs: 9600,
        endMs: s4Dur,
        pathConfig: {
          points: [
            { x: 0, y: 0.5 },
            { x: 1, y: 0.5 },
          ],
          strokeColor: PALETTE.amber,
          strokeWidth: 2,
          glow: false,
          arrowHead: false,
        },
        tracks: [
          trackNumber('s21-s4-br-p', 'pathProgress', [
            [9600, 0, 'ease-out'],
            [12600, 1, 'ease-out'],
          ]),
        ],
      }),
      ...buildCinematicSubtitleLayers(
        's21-s4',
        [
          { startMs: 200, endMs: 3200, text: 'In early clinical studies, volunteers reported an unexpected effect.' },
          { startMs: 3300, endMs: 6500, text: 'Reports of erections — a result no one had set out to find.' },
          { startMs: 6600, endMs: 9800, text: 'It was not a joke. It was a signal worth investigating.' },
          { startMs: 9900, endMs: 12800, text: 'Researchers followed the evidence toward a new question.' },
        ],
        grid,
      ),
    ],
  };

  // ==========================================================================
  // ACT 5 (14.0s) — Follow the Biology (3D Molecule + PDE5/cGMP Schematic)
  // ==========================================================================
  const s5Dur = 14000;
  const scene5: MotionScene = {
    id: 's5',
    name: '5. Follow the Biology',
    durationMs: s5Dur,
    background: { kind: 'studio-backdrop', color: '#0b223a', secondaryColor: '#040a14', grain: 0.02 },
    effects: { vignette: 0.28, colorGrade: 'cinematic' },
    transition: 'zoom-cut',
    transitionDurationMs: 480,
    camera: makeDriftCamera('s21-s5-cam', s5Dur, { fromZoom: 1.0, toZoom: 1.03 }),
    notes:
      'The biology offered a plausible explanation. By inhibiting PDE5, sildenafil helps preserve cyclic GMP, a signalling molecule involved in smooth-muscle relaxation and increased blood flow.',
    soundCues: [
      { timeMs: 0, label: 'Molecular studio field ambience', kind: 'ambience' },
      { timeMs: 3600, label: 'cGMP signalling pulse', kind: 'ping' },
      { timeMs: 7200, label: 'PDE5 inhibition lock tone', kind: 'click' },
      { timeMs: 10600, label: 'Preserved vascular signal swell', kind: 'whoosh' },
    ],
    layers: [
      buildAtmosphericDepthLayer({
        scenePrefix: 's21-s5',
        grid,
        durationMs: s5Dur,
        color: '#7dd3fc',
        opacity: 0.22,
      }),
      buildArchivalFootnoteLayer({
        id: 's21-s5-footnote',
        content: 'SIMPLIFIED MOLECULAR VISUALISATION · PDE5 / cGMP PATHWAY',
        grid,
        durationMs: s5Dur,
      }),
      ...buildBorderlessActHeader({
        scenePrefix: 's21-s5',
        kicker: '05 / PDE5 AND cGMP',
        title: 'Follow the Biology',
        accentColor: PALETTE.cyan,
        grid,
        durationMs: s5Dur,
        x: safeLeft,
        y: portrait ? py(110) : py(96),
        width: portrait ? safeWidth : px(480),
        titleSize: portrait ? 40 : 38,
      }),
      // Rotating 3D Molecular Assembly (retains required rotate animationBehavior)
      makeEditorialLayer({
        id: 's21-s5-3d-molecule',
        name: 'PDE5 and cGMP Molecular Assembly (3D)',
        kind: 'object-3d',
        x: portrait ? px(360) : px(304),
        y: portrait ? py(418) : py(402),
        width: portrait ? px(560) : px(470),
        height: portrait ? py(280) : py(334),
        zIndex: 6,
        color: '#2b7de9',
        startMs: 0,
        endMs: s5Dur,
        threeConfig: {
          primitive: 'medical-molecule',
          lightingPreset: 'scientific-clinical',
          accentColor: '#34d399',
          animationBehaviors: [{ type: 'rotate', axis: 'y', speed: 0.22 }],
          camera: {
            orbitEnabled: true,
            orbitSpeed: 0.16,
            radius: portrait ? 4.8 : 4.9,
            elevation: 0.85,
            framingPreset: portrait ? 'portrait' : 'landscape',
          },
        },
        tracks: [
          fadeInTrack('s21-s5-mol-op', 0, 800),
          trackNumber('s21-s5-mol-sx', 'scaleX', [
            [0, 0.88, 'ease-out'],
            [1800, 1.0, 'ease-out'],
            [7000, 1.0, 'ease-in-out'],
            [10600, 1.10, 'ease-in-out'],
          ]),
          trackNumber('s21-s5-mol-sy', 'scaleY', [
            [0, 0.88, 'ease-out'],
            [1800, 1.0, 'ease-out'],
            [7000, 1.0, 'ease-in-out'],
            [10600, 1.10, 'ease-in-out'],
          ]),
        ],
      }),
      // Bespoke 3-Stage PDE5 / cGMP Biochemical Pathway Schematic
      makeEditorialLayer({
        id: 's21-s5-pathway-svg',
        name: 'PDE5 and cGMP Biochemical Pathway',
        kind: 'svg',
        x: portrait ? px(360) : px(906),
        y: portrait ? py(806) : py(340),
        width: portrait ? px(632) : px(620),
        height: portrait ? py(410) : py(426),
        zIndex: 8,
        startMs: 1400,
        endMs: s5Dur,
        svgConfig: { svgMarkup: buildAct5Pde5PathwaySchematicSvg(layout) },
        tracks: [
          fadeInTrack('s21-s5-svg-op', 1400, 2400),
          trackNumber('s21-s5-svg-y', 'y', [
            [1400, portrait ? py(832) : py(364), 'ease-out'],
            [2500, portrait ? py(806) : py(340), 'ease-out'],
          ]),
        ],
      }),
      // Beat 2 (3.5s -> 7.0s): Cyan cGMP signalling highlight line
      makeEditorialLayer({
        id: 's21-s5-cgmp-pulse',
        name: 'cGMP Signal Pulse Path',
        kind: 'path',
        x: portrait ? px(360) : px(906),
        y: portrait ? py(586) : py(112),
        width: portrait ? px(580) : px(616),
        height: 6,
        zIndex: 10,
        color: PALETTE.cyanBright,
        startMs: 3500,
        endMs: s5Dur,
        pathConfig: {
          points: [
            { x: 0, y: 0.5 },
            { x: 1, y: 0.5 },
          ],
          strokeColor: PALETTE.cyanBright,
          strokeWidth: 2.5,
          glow: true,
          arrowHead: false,
        },
        tracks: [
          trackNumber('s21-s5-cgmp-p', 'pathProgress', [
            [3500, 0, 'ease-out'],
            [6900, 1, 'ease-out'],
          ]),
        ],
      }),
      // Beat 3 (7.0s -> 10.5s): Coral PDE5 inhibition indicator
      makeEditorialLayer({
        id: 's21-s5-pde5-pulse',
        name: 'PDE5 Inhibition Trace',
        kind: 'path',
        x: portrait ? px(360) : px(304),
        y: portrait ? py(596) : py(574),
        width: portrait ? px(560) : px(460),
        height: 6,
        zIndex: 10,
        color: PALETTE.rose,
        startMs: 7000,
        endMs: 10800,
        pathConfig: {
          points: [
            { x: 0, y: 0.5 },
            { x: 1, y: 0.5 },
          ],
          strokeColor: PALETTE.rose,
          strokeWidth: 2.5,
          glow: true,
          arrowHead: false,
        },
        tracks: [
          trackNumber('s21-s5-pde5-p', 'pathProgress', [
            [7000, 0, 'ease-out'],
            [10200, 1, 'ease-out'],
          ]),
          fadeInOutTrack('s21-s5-pde5-op', 7000, 7400, 10100, 10800, 1),
        ],
      }),
      // Beat 4 (10.5s -> 14.0s): Emerald preserved-signal confirmation rail
      makeEditorialLayer({
        id: 's21-s5-preserved-pulse',
        name: 'Preserved Signal Trace',
        kind: 'path',
        x: portrait ? px(360) : px(906),
        y: portrait ? py(1024) : py(564),
        width: portrait ? px(580) : px(616),
        height: 6,
        zIndex: 10,
        color: PALETTE.emerald,
        startMs: 10500,
        endMs: s5Dur,
        pathConfig: {
          points: [
            { x: 0, y: 0.5 },
            { x: 1, y: 0.5 },
          ],
          strokeColor: PALETTE.emerald,
          strokeWidth: 3,
          glow: true,
          arrowHead: true,
        },
        tracks: [
          trackNumber('s21-s5-pres-p', 'pathProgress', [
            [10500, 0, 'ease-out'],
            [13600, 1, 'ease-out'],
          ]),
        ],
      }),
      ...buildCinematicSubtitleLayers(
        's21-s5',
        [
          { startMs: 200, endMs: 3500, text: 'The biology offered a plausible explanation.' },
          { startMs: 3600, endMs: 7000, text: 'Cyclic GMP signals smooth-muscle relaxation and blood flow.' },
          { startMs: 7100, endMs: 10500, text: 'Normally, the enzyme PDE5 breaks cyclic GMP down.' },
          { startMs: 10600, endMs: 13800, text: 'By inhibiting PDE5, sildenafil helps preserve the cGMP signal.' },
        ],
        grid,
      ),
    ],
  };

  // ==========================================================================
  // ACT 6 (9.0s) — A New Research Direction (Split Pivot + Same Amber Vial)
  // ==========================================================================
  const s6Dur = 9000;
  const scene6: MotionScene = {
    id: 's6',
    name: '6. A New Research Direction',
    durationMs: s6Dur,
    background: { kind: 'studio-backdrop', color: '#0c1a2e', secondaryColor: '#050a12', grain: 0.025 },
    effects: { vignette: 0.32, colorGrade: 'editorial' },
    transition: 'match-dissolve',
    transitionDurationMs: 520,
    camera: makeDriftCamera('s21-s6-cam', s6Dur, { fromZoom: 1.0, toZoom: 1.03 }),
    notes:
      'The research direction changed. A compound developed in a cardiovascular programme was now being studied for erectile dysfunction.',
    soundCues: [
      { timeMs: 0, label: 'Split studio glide ambience', kind: 'ambience' },
      { timeMs: 3000, label: 'New clinical dossier page turn', kind: 'click' },
      { timeMs: 6000, label: 'Sapphire continuity tone', kind: 'ping' },
    ],
    layers: [
      ...buildArtPlateBackdropLayers({
        scenePrefix: 's21-s6',
        assetId: 'story21-plate-act6',
        src: PLATE_URLS.act6,
        grid,
        durationMs: s6Dur,
        plateOpacity: 0.88,
        scrimColor: 'rgba(6, 12, 22, 0.46)',
        panFromX: -14,
        panToX: 14,
        scaleFrom: 1.04,
        scaleTo: 1.10,
      }),
      buildArchivalFootnoteLayer({
        id: 's21-s6-footnote',
        content: 'SAME COMPOUND · REVISED CLINICAL INDICATION',
        grid,
        durationMs: s6Dur,
      }),
      ...buildBorderlessActHeader({
        scenePrefix: 's21-s6',
        kicker: '06 / THE PIVOT',
        title: 'A New Research Direction',
        accentColor: PALETTE.sapphire,
        grid,
        durationMs: s6Dur,
        x: Math.round(width / 2),
        y: portrait ? py(116) : py(104),
        width: portrait ? safeWidth : px(760),
        align: 'center',
        titleSize: portrait ? 42 : 40,
      }),
      // Left Dossier (Original Cardiovascular Track) — Beat 1
      makeEditorialLayer({
        id: 's21-s6-left-dossier',
        name: 'Original Cardiovascular Dossier',
        kind: 'svg',
        x: portrait ? px(198) : px(244),
        y: portrait ? py(876) : py(402),
        width: portrait ? px(308) : px(360),
        height: portrait ? py(220) : py(250),
        zIndex: 8,
        startMs: 400,
        endMs: s6Dur,
        svgConfig: { svgMarkup: buildAct6LeftDossierSvg() },
        tracks: [
          fadeInTrack('s21-s6-ld-op', 400, 1200),
          trackNumber('s21-s6-ld-x', 'x', [
            [400, portrait ? px(176) : px(214), 'ease-out'],
            [1300, portrait ? px(198) : px(244), 'ease-out'],
          ]),
        ],
      }),
      // Center 3D Unchanged Amber Vial — Continuity Anchor
      makeEditorialLayer({
        id: 's21-s6-3d-vial',
        name: 'Unchanged UK-92,480 Compound Vial (3D)',
        kind: 'object-3d',
        x: Math.round(width / 2),
        y: portrait ? py(496) : py(402),
        width: portrait ? px(330) : px(300),
        height: portrait ? py(370) : py(330),
        zIndex: 7,
        color: '#d97706',
        startMs: 0,
        endMs: s6Dur,
        threeConfig: {
          primitive: 'pharma-amber-vial',
          lightingPreset: 'soft-product',
          accentColor: '#3b82f6',
          turntable: { axis: 'y', speed: 0.24, easing: 'ease-in-out' },
          camera: {
            orbitEnabled: false,
            radius: 4.5,
            elevation: 0.8,
            framingPreset: portrait ? 'portrait' : 'landscape',
          },
        },
        tracks: [
          fadeInTrack('s21-s6-vial-op', 0, 700),
          trackNumber('s21-s6-vial-sx', 'scaleX', [
            [0, 0.92, 'ease-out'],
            [6000, 1.0, 'ease-in-out'],
            [8800, 1.06, 'ease-in-out'],
          ]),
          trackNumber('s21-s6-vial-sy', 'scaleY', [
            [0, 0.92, 'ease-out'],
            [6000, 1.0, 'ease-in-out'],
            [8800, 1.06, 'ease-in-out'],
          ]),
        ],
      }),
      // Right Dossier (Revised Erectile Dysfunction Track) — Beat 2 Entrance
      makeEditorialLayer({
        id: 's21-s6-right-dossier',
        name: 'Revised Clinical Research Dossier',
        kind: 'svg',
        x: portrait ? px(522) : px(1036),
        y: portrait ? py(876) : py(402),
        width: portrait ? px(308) : px(360),
        height: portrait ? py(220) : py(250),
        zIndex: 8,
        startMs: 2800,
        endMs: s6Dur,
        svgConfig: { svgMarkup: buildAct6RightDossierSvg() },
        tracks: [
          fadeInTrack('s21-s6-rd-op', 2800, 3800),
          trackNumber('s21-s6-rd-x', 'x', [
            [2800, portrait ? px(546) : px(1066), 'ease-out'],
            [3900, portrait ? px(522) : px(1036), 'ease-out'],
          ]),
        ],
      }),
      // Beat 3 Animated Sapphire Continuity Connector beneath the pivot stage
      makeEditorialLayer({
        id: 's21-s6-pivot-connector',
        name: 'Research Pivot Continuity Line',
        kind: 'path',
        x: Math.round(width / 2),
        y: portrait ? py(1012) : py(556),
        width: portrait ? px(580) : px(980),
        height: 8,
        zIndex: 9,
        color: PALETTE.sapphire,
        startMs: 4200,
        endMs: s6Dur,
        pathConfig: {
          points: [
            { x: 0, y: 0.5 },
            { x: 1, y: 0.5 },
          ],
          strokeColor: PALETTE.sapphire,
          strokeWidth: 2.5,
          glow: true,
          arrowHead: true,
        },
        tracks: [
          trackNumber('s21-s6-pc-p', 'pathProgress', [
            [4200, 0, 'ease-out'],
            [8500, 1, 'ease-out'],
          ]),
        ],
      }),
      ...buildCinematicSubtitleLayers(
        's21-s6',
        [
          { startMs: 200, endMs: 3000, text: 'The research direction changed.' },
          { startMs: 3100, endMs: 6000, text: 'The cardiovascular compound was now studied for erectile dysfunction.' },
          { startMs: 6100, endMs: 8800, text: 'The same compound. A new clinical question.' },
        ],
        grid,
      ),
    ],
  };

  // ==========================================================================
  // ACT 7 (21.0s) — 27 March 1998 (Regulatory Proof -> Lone 3D Blue Tablet -> Finale)
  // ==========================================================================
  const s7Dur = 21000;
  const scene7: MotionScene = {
    id: 's7',
    name: '7. 27 March 1998',
    durationMs: s7Dur,
    background: { kind: 'noir-stage', color: '#040812', secondaryColor: '#0c1c36', grain: 0.025 },
    effects: { vignette: 0.36, colorGrade: 'cinematic' },
    transition: 'fade',
    transitionDurationMs: 620,
    camera: makeDriftCamera('s21-s7-cam', s7Dur, { fromZoom: 1.0, toZoom: 1.035 }),
    notes:
      'After further clinical testing, the United States approved sildenafil on 27 March 1998. The little blue tablet would become known around the world as Viagra. Its origin is a lesson in discovery: sometimes progress begins when researchers pay attention to a result they were not looking for.',
    soundCues: [
      { timeMs: 0, label: 'Understated obsidian stage swell', kind: 'ambience' },
      { timeMs: 3500, label: '27 March 1998 regulatory milestone beat', kind: 'click' },
      { timeMs: 7000, label: 'Sapphire tablet controlled studio reveal', kind: 'whoosh' },
      { timeMs: 17000, label: 'Confident understated documentary resolve', kind: 'ambience' },
    ],
    layers: [
      buildAtmosphericDepthLayer({
        scenePrefix: 's21-s7',
        grid,
        durationMs: s7Dur,
        color: '#93c5fd',
        opacity: 0.18,
      }),
      buildArchivalFootnoteLayer({
        id: 's21-s7-footnote',
        content: 'UNBRANDED ILLUSTRATIVE RECONSTRUCTION · FDA NDA 20-895',
        grid,
        durationMs: s7Dur,
      }),
      // PHASE A (0s -> 7.2s): Regulatory Provenance & 27 March 1998
      ...buildBorderlessActHeader({
        scenePrefix: 's21-s7-a',
        kicker: '07 / APPROVAL AND AFTERMATH',
        title: 'FDA Approval',
        accentColor: PALETTE.sapphire,
        grid,
        durationMs: s7Dur,
        x: Math.round(width / 2),
        y: portrait ? py(132) : py(104),
        width: portrait ? safeWidth : px(760),
        align: 'center',
        titleSize: portrait ? 44 : 40,
        startMs: 0,
        endMs: 7100,
      }),
      makeEditorialLayer({
        id: 's21-s7-provenance-svg',
        name: '27 March 1998 Regulatory Provenance Plate',
        kind: 'svg',
        x: Math.round(width / 2),
        y: portrait ? py(536) : py(386),
        width: portrait ? px(632) : px(880),
        height: portrait ? py(320) : py(284),
        zIndex: 8,
        startMs: 500,
        endMs: 7200,
        svgConfig: { svgMarkup: buildAct7ApprovalProvenanceSvg(layout) },
        tracks: [
          fadeInOutTrack('s21-s7-prov-op', 500, 1500, 6300, 7150, 1),
          trackNumber('s21-s7-prov-sx', 'scaleX', [
            [500, 0.94, 'ease-out'],
            [3800, 1.0, 'ease-in-out'],
            [6600, 1.02, 'ease-in-out'],
          ]),
          trackNumber('s21-s7-prov-sy', 'scaleY', [
            [500, 0.94, 'ease-out'],
            [3800, 1.0, 'ease-in-out'],
            [6600, 1.02, 'ease-in-out'],
          ]),
        ],
      }),
      makeEditorialLayer({
        id: 's21-s7-date-rule',
        name: 'Approval Milestone Hairline',
        kind: 'path',
        x: Math.round(width / 2),
        y: portrait ? py(736) : py(554),
        width: portrait ? px(560) : px(840),
        height: 6,
        zIndex: 9,
        color: PALETTE.sapphireHero,
        startMs: 2400,
        endMs: 7200,
        pathConfig: {
          points: [
            { x: 0, y: 0.5 },
            { x: 1, y: 0.5 },
          ],
          strokeColor: PALETTE.sapphireHero,
          strokeWidth: 2.5,
          glow: true,
          arrowHead: false,
        },
        tracks: [
          trackNumber('s21-s7-dr-p', 'pathProgress', [
            [2400, 0, 'ease-out'],
            [5900, 1, 'ease-out'],
          ]),
          fadeInOutTrack('s21-s7-dr-op', 2400, 2800, 6400, 7150, 1),
        ],
      }),

      // PHASE B (7.2s -> 16.9s): Lone Unbranded 3D Sapphire Diamond Tablet Reveal
      makeEditorialLayer({
        id: 's21-s7-tablet-kicker',
        name: 'Tablet Reveal Eyebrow',
        kind: 'text',
        x: Math.round(width / 2),
        y: portrait ? py(162) : py(104),
        width: portrait ? safeWidth : px(760),
        height: py(30),
        anchorX: 0.5,
        anchorY: 0.5,
        zIndex: 10,
        color: PALETTE.sapphire,
        startMs: 7200,
        endMs: 16800,
        textConfig: {
          content: 'SILDENAFIL CITRATE · APPROVED 27 MARCH 1998',
          fontFamily: '"IBM Plex Mono", monospace',
          fontSize: fs(portrait ? 16 : 15),
          fontWeight: 700,
          align: 'center',
          letterSpacing: 2.2,
          lineHeight: 1.2,
          revealMode: 'none',
        },
        tracks: [fadeInOutTrack('s21-s7-tk-op', 7200, 8100, 15800, 16750, 0.94)],
      }),
      makeEditorialLayer({
        id: 's21-s7-3d-tablet',
        name: 'Single Unbranded Blue Tablet (3D)',
        kind: 'object-3d',
        x: Math.round(width / 2),
        y: portrait ? py(516) : py(328),
        width: portrait ? px(580) : px(640),
        height: portrait ? py(460) : py(380),
        zIndex: 7,
        color: PALETTE.sapphireHero,
        startMs: 7200,
        endMs: 16900,
        threeConfig: {
          primitive: 'blue-diamond-tablet',
          lightingPreset: 'soft-product',
          accentColor: '#60a5fa',
          turntable: { axis: 'y', speed: 0.32, easing: 'ease-in-out' },
          camera: {
            orbitEnabled: true,
            orbitSpeed: 0.14,
            radius: portrait ? 4.8 : 4.4,
            elevation: 1.15,
            framingPreset: portrait ? 'portrait' : 'landscape',
          },
        },
        tracks: [
          fadeInOutTrack('s21-s7-tab-op', 7200, 8400, 15900, 16850, 1),
          trackNumber('s21-s7-tab-sx', 'scaleX', [
            [7200, 0.84, 'ease-out'],
            [9200, 1.0, 'ease-out'],
            [13800, 1.05, 'ease-in-out'],
            [16800, 0.92, 'ease-in'],
          ]),
          trackNumber('s21-s7-tab-sy', 'scaleY', [
            [7200, 0.84, 'ease-out'],
            [9200, 1.0, 'ease-out'],
            [13800, 1.05, 'ease-in-out'],
            [16800, 0.92, 'ease-in'],
          ]),
        ],
      }),
      makeEditorialLayer({
        id: 's21-s7-orbit-rule',
        name: 'Sapphire Stage Rim Hairline',
        kind: 'path',
        x: Math.round(width / 2),
        y: portrait ? py(792) : py(536),
        width: portrait ? px(480) : px(560),
        height: 6,
        zIndex: 9,
        color: PALETTE.sapphireHero,
        startMs: 10400,
        endMs: 16800,
        pathConfig: {
          points: [
            { x: 0, y: 0.5 },
            { x: 1, y: 0.5 },
          ],
          strokeColor: PALETTE.sapphireHero,
          strokeWidth: 2,
          glow: true,
          arrowHead: false,
        },
        tracks: [
          trackNumber('s21-s7-or-p', 'pathProgress', [
            [10400, 0, 'ease-in-out'],
            [14400, 1, 'ease-in-out'],
          ]),
          fadeInOutTrack('s21-s7-or-op', 10400, 10900, 15800, 16750, 0.9),
        ],
      }),
      makeEditorialLayer({
        id: 's21-s7-tableau-label',
        name: 'Historical Pivot Summary Line',
        kind: 'text',
        x: Math.round(width / 2),
        y: portrait ? py(848) : py(558),
        width: portrait ? safeWidth : px(760),
        height: py(32),
        anchorX: 0.5,
        anchorY: 0.5,
        zIndex: 10,
        color: PALETTE.inkMuted,
        startMs: 13800,
        endMs: 16800,
        textConfig: {
          content: 'FROM CARDIOVASCULAR RESEARCH TO GLOBAL RECOGNITION AS VIAGRA',
          fontFamily: '"IBM Plex Mono", monospace',
          fontSize: fs(portrait ? 16 : 16),
          fontWeight: 700,
          align: 'center',
          letterSpacing: 1.5,
          lineHeight: 1.25,
          revealMode: 'none',
        },
        tracks: [fadeInOutTrack('s21-s7-tl-op', 13800, 14600, 16000, 16750, 0.9)],
      }),

      // PHASE C (17.0s -> 21.0s): Quiet Museum-Grade Closing Title Frame
      makeEditorialLayer({
        id: 's21-s7-final-eyebrow',
        name: 'Closing Lesson Eyebrow',
        kind: 'text',
        x: Math.round(width / 2),
        y: portrait ? py(420) : py(222),
        width: portrait ? safeWidth : px(820),
        height: py(32),
        anchorX: 0.5,
        anchorY: 0.5,
        zIndex: 10,
        color: PALETTE.sapphire,
        startMs: 17000,
        endMs: s7Dur,
        textConfig: {
          content: 'THE ACCIDENTAL DISCOVERY · A LESSON IN EVIDENCE',
          fontFamily: '"IBM Plex Mono", monospace',
          fontSize: fs(portrait ? 16 : 15),
          fontWeight: 700,
          align: 'center',
          letterSpacing: 2.2,
          lineHeight: 1.2,
          revealMode: 'none',
        },
        tracks: [fadeInTrack('s21-s7-fe-op', 17000, 17900)],
      }),
      makeEditorialLayer({
        id: 's21-s7-final-title',
        name: 'Closing Scene Title',
        kind: 'text',
        x: Math.round(width / 2),
        y: portrait ? py(570) : py(332),
        width: portrait ? safeWidth : px(900),
        height: portrait ? py(220) : py(160),
        anchorX: 0.5,
        anchorY: 0.5,
        zIndex: 10,
        color: PALETTE.inkLight,
        startMs: 17150,
        endMs: s7Dur,
        textConfig: {
          content: 'Sometimes progress begins when researchers pay attention to a result they were not looking for.',
          fontFamily: '"Playfair Display", Georgia, serif',
          fontSize: fs(portrait ? 38 : 38),
          fontWeight: 700,
          align: 'center',
          letterSpacing: -0.3,
          lineHeight: 1.24,
          revealMode: 'none',
        },
        tracks: [
          fadeInTrack('s21-s7-ft-op', 17150, 18300),
          trackNumber('s21-s7-ft-y', 'y', [
            [17150, portrait ? py(596) : py(352), 'ease-out'],
            [18500, portrait ? py(570) : py(332), 'ease-out'],
          ]),
        ],
      }),
      makeEditorialLayer({
        id: 's21-s7-final-rule',
        name: 'Closing Sapphire Hairline',
        kind: 'path',
        x: Math.round(width / 2),
        y: portrait ? py(716) : py(448),
        width: portrait ? px(260) : px(300),
        height: 6,
        zIndex: 10,
        color: PALETTE.sapphireHero,
        startMs: 17500,
        endMs: s7Dur,
        pathConfig: {
          points: [
            { x: 0, y: 0.5 },
            { x: 1, y: 0.5 },
          ],
          strokeColor: PALETTE.sapphireHero,
          strokeWidth: 2.5,
          glow: true,
          arrowHead: false,
        },
        tracks: [
          trackNumber('s21-s7-fr-p', 'pathProgress', [
            [17500, 0, 'ease-out'],
            [20400, 1, 'ease-out'],
          ]),
        ],
      }),
      ...buildCinematicSubtitleLayers(
        's21-s7',
        [
          { startMs: 200, endMs: 3500, text: 'After further clinical testing, regulatory review concluded.' },
          { startMs: 3600, endMs: 7000, text: 'On 27 March 1998, the United States approved sildenafil.' },
          { startMs: 7100, endMs: 10500, text: 'The little blue tablet became known worldwide as Viagra.' },
          { startMs: 10600, endMs: 14000, text: 'A medicine born from cardiovascular research found a new purpose.' },
          { startMs: 14100, endMs: 17200, text: 'Its origin remains a lesson in scientific discovery.' },
          { startMs: 17300, endMs: 20800, text: 'Pay attention to what the evidence reveals.' },
        ],
        grid,
      ),
    ],
  };

  return [scene1, scene2, scene3, scene4, scene5, scene6, scene7];
}

export function createAccidentalDiscoveryFlagshipProject(
  options: FlagshipShowcaseBuildOptions = {},
): MotionProject {
  const aspectRatio = options.aspectRatio === '9:16' ? '9:16' : '16:9';
  const width = options.width ?? (aspectRatio === '9:16' ? 720 : 1280);
  const height = options.height ?? (aspectRatio === '9:16' ? 1280 : 720);
  const fps = (options.fps === 24 || options.fps === 30 || options.fps === 60 ? options.fps : 30) as 24 | 30 | 60;
  const now = new Date().toISOString();

  const landscapeScenes = buildStory21ScenesForDimensions(1280, 720);
  const portraitScenes = buildStory21ScenesForDimensions(720, 1280);
  const activeScenes =
    aspectRatio === '9:16' && width === 720 && height === 1280
      ? portraitScenes
      : aspectRatio === '16:9' && width === 1280 && height === 720
        ? landscapeScenes
        : buildStory21ScenesForDimensions(width, height);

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
    id: options.projectId || `story-21-accidental-discovery-${aspectRatio.replace(':', 'x')}`,
    title: 'The Accidental Discovery: The Drug That Wasn’t Supposed to Do That',
    schemaVersion: 1,
    createdAt: now,
    updatedAt: now,
    revision: 1,
    templateId: STORY_21_ID,
    aspectRatio,
    width,
    height,
    fps,
    assets: STORY_21_STATIC_ASSETS.map(asset => ({ ...asset })),
    scenes: activeScenes,
    audioTracks: [],
    aspectVariants: {
      '16:9': { width: aspectRatio === '16:9' ? width : 1280, height: aspectRatio === '16:9' ? height : 720, scenes: landscapeScenes },
      '9:16': { width: aspectRatio === '9:16' ? width : 720, height: aspectRatio === '9:16' ? height : 1280, scenes: portraitScenes },
    },
    aiMeta: {
      prompt: 'The Accidental Discovery: The Drug That Wasn’t Supposed to Do That',
      modelUsed: 'flagship-showcase-director',
      sourceStoryId: STORY_21_ID,
      primaryStyleId: 'cinematic-illustrated-realism',
      styleName: 'Prestige Editorial Science Documentary',
      language: 'English',
      narrationScript: narrationSegments.map(segment => segment.text).join(' '),
      narrationSegments,
      sourceAccuracyNote:
        'Illustrative historical and scientific reconstruction based on documented Pfizer UK-92,480 clinical research, PDE5/cGMP pharmacology, 27 March 1998 FDA approval (NDA 20-895), 1998 New England Journal of Medicine clinical trial, and 1998 EMA authorisation.',
      productionBible: {
        palette: ['#0a1220', '#162844', '#e6be82', '#38bdf8', '#2b7de9'],
        lighting: 'Warm tungsten archival laboratory lighting transitioning to cool clinical sapphire studio rim light.',
        cameraMotif: 'Slow prestige documentary push-ins and controlled editorial drift.',
        characters: [],
      },
    },
  };
}

export const STORY_21_FLAGSHIP_DIRECTOR: FlagshipShowcaseDirector = {
  storyId: STORY_21_ID,
  meta: {
    storyId: STORY_21_ID,
    showcaseId: 'showcase-accidental-discovery',
    featured: true,
    eyebrow: 'PRESTIGE SCIENCE DOCUMENTARY · PRODUCTION READY',
    title: 'The Accidental Discovery — Sildenafil',
    summary:
      'Seven-act, 90-second prestige editorial documentary combining custom studio art plates, bespoke 3D PBR hero props (UK-92,480 amber vial, PDE5/cGMP molecular assembly, unbranded blue diamond tablet), custom vector diagrams, borderless typography, and native 16:9 / 9:16 choreography.',
    visualStyle: 'Prestige Editorial + 3D PBR',
    formatLabel: '16:9 / 9:16',
    capabilities: [
      'Bespoke 3D PBR props',
      'Curated art plates',
      'Editorial SVG diagrams',
      'Borderless typography',
      '90s · 28-beat master',
      'Native 16:9 & 9:16',
    ],
    thumbnailUrl: PLATE_URLS.gallery,
    previewTimeMs: 18500,
    supportsPortraitVariant: true,
  },
  buildProject: createAccidentalDiscoveryFlagshipProject,
};

registerFlagshipShowcaseDirector(STORY_21_FLAGSHIP_DIRECTOR);
