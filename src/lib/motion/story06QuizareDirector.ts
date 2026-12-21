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
  buildQuizareAct1SplitRolesSvg,
  buildQuizareAct2AuthoringDossierSvg,
  buildQuizareAct3SeparationBoundarySvg,
  buildQuizareAct4RevisionLoopSvg,
  buildQuizareAct5GovernanceGatesSvg,
  buildQuizareAct6CredibilityReadoutSvg,
  type QuizareSchematicLayout,
} from './story06QuizareSchematics';
import type { MotionLayer, MotionProject, MotionScene } from './motionTypes';

export const STORY_06_ID = 'story-06-one-challenge-two-independent-people';

export const STORY_06_PLATE_URLS = {
  act1: '/assets/motion/showcases/story-06/act1-split-desks.jpg',
  act2: '/assets/motion/showcases/story-06/act2-creator-studio.jpg',
  act4: '/assets/motion/showcases/story-06/act4-reviewer-desk.jpg',
  act6: '/assets/motion/showcases/story-06/act6-verified-stage.jpg',
  gallery: '/assets/motion/showcases/story-06/gallery-keyart.jpg',
} as const;

const STORY_06_STATIC_ASSETS = [
  createStaticImageAsset('story06-plate-act1', 'Act 1 Split Creator & Reviewer Desks Plate', STORY_06_PLATE_URLS.act1, 700_000),
  createStaticImageAsset('story06-plate-act2', 'Act 2 Creator Authoring Studio Desk Plate', STORY_06_PLATE_URLS.act2, 640_000),
  createStaticImageAsset('story06-plate-act4', 'Act 4 Independent Reviewer Optical Loupe Plate', STORY_06_PLATE_URLS.act4, 745_000),
  createStaticImageAsset('story06-plate-act6', 'Act 6 Verified Knowledge Auditorium Stage Plate', STORY_06_PLATE_URLS.act6, 762_000),
];

const PALETTE = {
  indigo: '#6366f1',
  indigoSoft: '#818cf8',
  teal: '#14b8a6',
  tealSoft: '#2dd4bf',
  brass: '#fbbf24',
  emerald: '#10b981',
  emeraldSoft: '#34d399',
  sky: '#38bdf8',
  inkLight: '#f8fafc',
} as const;

const QUIZARE_SOURCE_ACCURACY_NOTE =
  'Grounded in QUIZARE: independent Creator/Reviewer publishing separation, separate platform safety governance, 5–10s timed participation, proportionate FairPlay without webcam or microphone surveillance, and server-authoritative standings. No real payouts are active; participation is not a licence, qualification, or accredited CPD.';

/**
 * Clean animated architectural hairline vector placed cleanly between the main visual
 * composition and the subtitle zone so every act carries calm, continuous editorial motion.
 */
function buildEditorialFlowHairline(opts: {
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

function buildStory06ScenesForDimensions(width: number, height: number): MotionScene[] {
  const grid = createEditorialGrid(width, height);
  const { portrait, px, py, fs, safeLeft, safeWidth } = grid;
  const layout: QuizareSchematicLayout = portrait ? 'portrait' : 'landscape';

  // ==========================================================================
  // ACT 1 (13.0s) — Trust Starts Before Countdown
  // ==========================================================================
  const s1Dur = 13000;
  const scene1: MotionScene = {
    id: 's1',
    name: '1. Trust Starts Before Countdown',
    durationMs: s1Dur,
    background: { kind: 'noir-stage', color: '#070b14', secondaryColor: '#12182d', grain: 0.022 },
    effects: { vignette: 0.34, colorGrade: 'cinematic' },
    transition: 'fade',
    transitionDurationMs: 500,
    camera: makeDriftCamera('s06-s1-cam', s1Dur, { fromZoom: 1.0, toZoom: 1.032 }),
    notes:
      'A knowledge challenge can look exciting on the day it goes live. But trust is built long before the countdown begins.',
    soundCues: [
      { timeMs: 0, label: 'Quiet architectural studio room tone', kind: 'ambience' },
      { timeMs: 1600, label: 'Crisp wooden desk click', kind: 'click' },
      { timeMs: 6800, label: 'Dual-role verification chime', kind: 'ping' },
    ],
    layers: [
      ...buildArtPlateBackdropLayers({
        scenePrefix: 's06-s1',
        assetId: 'story06-plate-act1',
        src: STORY_06_PLATE_URLS.act1,
        grid,
        durationMs: s1Dur,
        plateOpacity: 0.8,
        scrimColor: 'rgba(7, 11, 20, 0.66)',
        scaleFrom: 1.02,
        scaleTo: 1.08,
      }),
      buildArchivalFootnoteLayer({
        id: 's06-s1-footnote',
        content: 'QUIZARE PUBLISHING ARCHITECTURE · CREATOR ≠ INDEPENDENT REVIEWER',
        grid,
        durationMs: s1Dur,
      }),
      ...buildBorderlessActHeader({
        scenePrefix: 's06-s1',
        kicker: '01 / QUIZARE PUBLISHING',
        title: 'Trust Starts Before Countdown',
        accentColor: PALETTE.indigoSoft,
        grid,
        durationMs: s1Dur,
        x: safeLeft,
        y: portrait ? py(104) : py(66),
        width: portrait ? safeWidth : px(960),
        titleSize: portrait ? 38 : 34,
      }),
      makeEditorialLayer({
        id: 's06-s1-svg',
        name: 'Two-Seat Role Separation Schematic',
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
          svgMarkup: buildQuizareAct1SplitRolesSvg(layout),
          fit: 'contain',
        },
        tracks: [
          fadeInTrack('s06-s1-svg-op', 650, 1500),
          trackNumber('s06-s1-svg-y', 'y', [
            [650, portrait ? py(558) : py(348), 'ease-out'],
            [1600, portrait ? py(540) : py(332), 'ease-out'],
          ]),
        ],
      }),
      buildEditorialFlowHairline({
        id: 's06-s1-flow',
        name: 'Pre-Launch Integrity Signal Line',
        grid,
        durationMs: s1Dur,
        yLandscape: 534,
        yPortrait: 860,
        color: PALETTE.indigoSoft,
      }),
      ...buildCinematicSubtitleLayers(
        's06-s1',
        [
          { startMs: 250, endMs: 4400, text: 'A knowledge challenge can look exciting on the day it goes live.' },
          { startMs: 4500, endMs: 8800, text: 'But real credibility is built long before the first countdown begins.' },
          { startMs: 8900, endMs: 12800, text: 'On QUIZARE, that starts with two independent people in two distinct roles.' },
        ],
        grid,
      ),
    ],
  };

  // ==========================================================================
  // ACT 2 (14.0s) — The Creator Builds With Sources
  // ==========================================================================
  const s2Dur = 14000;
  const scene2: MotionScene = {
    id: 's2',
    name: '2. The Creator Builds With Sources',
    durationMs: s2Dur,
    background: { kind: 'studio-backdrop', color: '#080d1a', secondaryColor: '#161b33', grain: 0.022 },
    effects: { vignette: 0.32, colorGrade: 'cinematic' },
    transition: 'match-dissolve',
    transitionDurationMs: 500,
    camera: makeDriftCamera('s06-s2-cam', s2Dur, { fromZoom: 1.0, toZoom: 1.03 }),
    notes:
      'It starts with the person creating the challenge. They choose the subject, write the description, set the schedule, define the rules, and build the question set. They can attach explanations and references so questions can be checked rather than accepted on appearance alone.',
    soundCues: [
      { timeMs: 0, label: 'Warm editorial study ambience', kind: 'ambience' },
      { timeMs: 2600, label: 'Folio card placement click', kind: 'click' },
      { timeMs: 8200, label: 'Reference citation link ping', kind: 'ping' },
    ],
    layers: [
      ...buildArtPlateBackdropLayers({
        scenePrefix: 's06-s2',
        assetId: 'story06-plate-act2',
        src: STORY_06_PLATE_URLS.act2,
        grid,
        durationMs: s2Dur,
        plateOpacity: 0.78,
        scrimColor: 'rgba(8, 13, 26, 0.68)',
        scaleFrom: 1.02,
        scaleTo: 1.08,
      }),
      buildArchivalFootnoteLayer({
        id: 's06-s2-footnote',
        content: 'STEP 01 · AUTHORING WITH EXPLANATIONS & VERIFIABLE REFERENCES',
        grid,
        durationMs: s2Dur,
      }),
      ...buildBorderlessActHeader({
        scenePrefix: 's06-s2',
        kicker: '02 / CHALLENGE CREATION',
        title: 'The Creator Builds With Sources',
        subtitle: 'Subject, rules, schedule, questions, and attached references—built to be checked, not assumed.',
        accentColor: PALETTE.indigoSoft,
        grid,
        durationMs: s2Dur,
        x: safeLeft,
        y: portrait ? py(104) : py(66),
        width: portrait ? safeWidth : px(468),
        titleSize: portrait ? 38 : 30,
      }),
      makeEditorialLayer({
        id: 's06-s2-svg',
        name: 'Creator Dossier Package Blueprint',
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
          svgMarkup: buildQuizareAct2AuthoringDossierSvg(layout),
          fit: 'contain',
        },
        tracks: [
          fadeInTrack('s06-s2-svg-op', 650, 1500),
          trackNumber('s06-s2-svg-y', 'y', [
            [650, portrait ? py(504) : py(342), 'ease-out'],
            [1600, portrait ? py(486) : py(326), 'ease-out'],
          ]),
        ],
      }),
      makeEditorialLayer({
        id: 's06-s2-3d-dossier',
        name: 'Creator Reference Folio (3D)',
        kind: 'object-3d',
        x: portrait ? px(360) : px(264),
        y: portrait ? py(812) : py(398),
        width: portrait ? px(300) : px(276),
        height: portrait ? py(228) : py(216),
        zIndex: 6,
        color: PALETTE.indigo,
        startMs: 1900,
        endMs: s2Dur,
        threeConfig: {
          primitive: 'editorial-dossier-desk',
          lightingPreset: 'editorial-warm',
          accentColor: PALETTE.indigo,
          turntable: { axis: 'y', speed: 0.24, easing: 'ease-in-out' },
          animationBehaviors: [{ type: 'rotate', axis: 'y', speed: 0.22 }],
          camera: {
            orbitEnabled: false,
            radius: 4.7,
            elevation: 0.72,
            framingPreset: portrait ? 'portrait' : 'landscape',
          },
        },
        tracks: [fadeInTrack('s06-s2-3d-op', 1900, 2900)],
      }),
      buildEditorialFlowHairline({
        id: 's06-s2-flow',
        name: 'Source Citation Linkage Line',
        grid,
        durationMs: s2Dur,
        yLandscape: 534,
        yPortrait: 972,
        color: PALETTE.brass,
      }),
      ...buildCinematicSubtitleLayers(
        's06-s2',
        [
          { startMs: 250, endMs: 3600, text: 'It begins with the creator choosing the subject, schedule, and clear rules.' },
          { startMs: 3700, endMs: 7000, text: 'They craft each question set with structured explanations behind every answer.' },
          { startMs: 7100, endMs: 10500, text: 'Verifiable references are attached directly to the submission package.' },
          { startMs: 10600, endMs: 13800, text: 'That way questions can be checked rather than accepted on appearance alone.' },
        ],
        grid,
      ),
    ],
  };

  // ==========================================================================
  // ACT 3 (13.0s) — Never Self-Approved
  // ==========================================================================
  const s3Dur = 13000;
  const scene3: MotionScene = {
    id: 's3',
    name: '3. Never Self-Approved',
    durationMs: s3Dur,
    background: { kind: 'noir-stage', color: '#090d18', secondaryColor: '#1a111a', grain: 0.022 },
    effects: { vignette: 0.34, colorGrade: 'cinematic' },
    transition: 'fade',
    transitionDurationMs: 500,
    camera: makeDriftCamera('s06-s3-cam', s3Dur, { fromZoom: 1.0, toZoom: 1.028 }),
    notes: 'But the creator should not be the only person deciding whether the questions are ready.',
    soundCues: [
      { timeMs: 0, label: 'Minimalist obsidian studio bed', kind: 'ambience' },
      { timeMs: 3200, label: 'Boundary lock click', kind: 'click' },
      { timeMs: 8400, label: 'Dual-gate confirmation tone', kind: 'ping' },
    ],
    layers: [
      buildAtmosphericDepthLayer({
        scenePrefix: 's06-s3',
        grid,
        durationMs: s3Dur,
        color: PALETTE.brass,
        opacity: 0.2,
      }),
      buildArchivalFootnoteLayer({
        id: 's06-s3-footnote',
        content: 'SEPARATION OF DUTIES · AUTHORING IS LOCKED SEPARATE FROM APPROVAL',
        grid,
        durationMs: s3Dur,
      }),
      ...buildBorderlessActHeader({
        scenePrefix: 's06-s3',
        kicker: '03 / SEPARATION OF DUTIES',
        title: 'Never Self-Approved',
        accentColor: PALETTE.brass,
        grid,
        durationMs: s3Dur,
        x: safeLeft,
        y: portrait ? py(104) : py(68),
        width: portrait ? safeWidth : px(960),
        titleSize: portrait ? 38 : 34,
      }),
      makeEditorialLayer({
        id: 's06-s3-svg',
        name: 'Separation of Duties Comparison Schematic',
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
          svgMarkup: buildQuizareAct3SeparationBoundarySvg(layout),
          fit: 'contain',
        },
        tracks: [
          fadeInTrack('s06-s3-svg-op', 550, 1450),
          trackNumber('s06-s3-svg-y', 'y', [
            [550, portrait ? py(598) : py(358), 'ease-out'],
            [1550, portrait ? py(580) : py(342), 'ease-out'],
          ]),
        ],
      }),
      buildEditorialFlowHairline({
        id: 's06-s3-flow',
        name: 'Role Separation Firewall Vector',
        grid,
        durationMs: s3Dur,
        yLandscape: 526,
        yPortrait: 880,
        color: PALETTE.tealSoft,
      }),
      ...buildCinematicSubtitleLayers(
        's06-s3',
        [
          { startMs: 250, endMs: 4200, text: 'Even careful authors can miss ambiguous phrasing or weak citations in their own drafts.' },
          { startMs: 4300, endMs: 8500, text: 'So the creator is never the sole judge of whether a question set is ready.' },
          { startMs: 8600, endMs: 12800, text: 'QUIZARE separates authoring from independent review by design.' },
        ],
        grid,
      ),
    ],
  };

  // ==========================================================================
  // ACT 4 (15.0s) — Review, Request Changes, Revise
  // ==========================================================================
  const s4Dur = 15000;
  const scene4: MotionScene = {
    id: 's4',
    name: '4. Review, Request Changes, Revise',
    durationMs: s4Dur,
    background: { kind: 'noir-stage', color: '#071118', secondaryColor: '#0c2329', grain: 0.022 },
    effects: { vignette: 0.34, colorGrade: 'cinematic' },
    transition: 'match-dissolve',
    transitionDurationMs: 550,
    camera: makeDriftCamera('s06-s4-cam', s4Dur, { fromZoom: 1.0, toZoom: 1.036 }),
    notes:
      'QUIZARE separates creation from independent review. The creator submits the challenge. A different, assigned reviewer examines the questions for accuracy, sources, clarity, and suitability. If something needs work, the reviewer can request changes. The creator revises and resubmits.',
    soundCues: [
      { timeMs: 0, label: 'Quiet optical inspection studio bed', kind: 'ambience' },
      { timeMs: 3800, label: 'Revision flag click', kind: 'click' },
      { timeMs: 10800, label: 'Clearance approval bell', kind: 'ping' },
    ],
    layers: [
      ...buildArtPlateBackdropLayers({
        scenePrefix: 's06-s4',
        assetId: 'story06-plate-act4',
        src: STORY_06_PLATE_URLS.act4,
        grid,
        durationMs: s4Dur,
        plateOpacity: 0.8,
        scrimColor: 'rgba(6, 16, 22, 0.66)',
        scaleFrom: 1.02,
        scaleTo: 1.09,
      }),
      buildArchivalFootnoteLayer({
        id: 's06-s4-footnote',
        content: 'STEP 02 · INDEPENDENT AUDIT · ACCURACY, SOURCES, CLARITY & SUITABILITY',
        grid,
        durationMs: s4Dur,
      }),
      ...buildBorderlessActHeader({
        scenePrefix: 's06-s4',
        kicker: '04 / INDEPENDENT REVIEW',
        title: 'Review, Request Changes, Revise',
        subtitle: 'An assigned independent reviewer audits every item, requests edits where needed, and verifies the resubmission.',
        accentColor: PALETTE.tealSoft,
        grid,
        durationMs: s4Dur,
        x: safeLeft,
        y: portrait ? py(104) : py(66),
        width: portrait ? safeWidth : px(468),
        titleSize: portrait ? 38 : 30,
      }),
      makeEditorialLayer({
        id: 's06-s4-svg',
        name: 'Independent Review & Revision Loop Schematic',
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
          svgMarkup: buildQuizareAct4RevisionLoopSvg(layout),
          fit: 'contain',
        },
        tracks: [
          fadeInTrack('s06-s4-svg-op', 650, 1500),
          trackNumber('s06-s4-svg-y', 'y', [
            [650, portrait ? py(504) : py(342), 'ease-out'],
            [1600, portrait ? py(486) : py(326), 'ease-out'],
          ]),
        ],
      }),
      makeEditorialLayer({
        id: 's06-s4-3d-loupe',
        name: 'Optical Inspection Loupe & Brass Seal (3D)',
        kind: 'object-3d',
        x: portrait ? px(360) : px(264),
        y: portrait ? py(812) : py(398),
        width: portrait ? px(300) : px(276),
        height: portrait ? py(228) : py(216),
        zIndex: 6,
        color: PALETTE.teal,
        startMs: 1900,
        endMs: s4Dur,
        threeConfig: {
          primitive: 'verification-seal-loupe',
          lightingPreset: 'cool-tech',
          accentColor: PALETTE.teal,
          turntable: { axis: 'y', speed: 0.22, easing: 'ease-in-out' },
          animationBehaviors: [{ type: 'rotate', axis: 'y', speed: 0.2 }],
          camera: {
            orbitEnabled: false,
            radius: 4.8,
            elevation: 0.68,
            framingPreset: portrait ? 'portrait' : 'landscape',
          },
        },
        tracks: [fadeInTrack('s06-s4-3d-op', 1900, 2900)],
      }),
      buildEditorialFlowHairline({
        id: 's06-s4-flow',
        name: 'Audit & Revision Verification Line',
        grid,
        durationMs: s4Dur,
        yLandscape: 534,
        yPortrait: 972,
        color: PALETTE.tealSoft,
      }),
      ...buildCinematicSubtitleLayers(
        's06-s4',
        [
          { startMs: 250, endMs: 3800, text: 'Once the creator submits, a different assigned reviewer takes the desk.' },
          { startMs: 3900, endMs: 7500, text: 'They examine each question for accuracy, sources, clarity, and suitability.' },
          { startMs: 7600, endMs: 11200, text: 'If a wording detail or citation needs work, the reviewer requests changes.' },
          { startMs: 11300, endMs: 14800, text: 'The creator revises and resubmits—until every question stands up to scrutiny.' },
        ],
        grid,
      ),
    ],
  };

  // ==========================================================================
  // ACT 5 (14.0s) — Separate Governance, No Shortcuts
  // ==========================================================================
  const s5Dur = 14000;
  const scene5: MotionScene = {
    id: 's5',
    name: '5. Separate Governance, No Shortcuts',
    durationMs: s5Dur,
    background: { kind: 'studio-backdrop', color: '#070f1b', secondaryColor: '#0d2029', grain: 0.022 },
    effects: { vignette: 0.32, colorGrade: 'cinematic' },
    transition: 'fade',
    transitionDurationMs: 500,
    camera: makeDriftCamera('s06-s5-cam', s5Dur, { fromZoom: 1.0, toZoom: 1.032 }),
    notes:
      'Only after the independent reviewer’s approval does the ordinary publishing workflow move forward. Platform-wide safety and integrity oversight remains a separate responsibility; it is not a shortcut around independent question review.',
    soundCues: [
      { timeMs: 0, label: 'Crisp governance pulse ambience', kind: 'ambience' },
      { timeMs: 4200, label: 'Publishing gate unlock click', kind: 'click' },
      { timeMs: 9600, label: 'Separate oversight tone', kind: 'ping' },
    ],
    layers: [
      buildAtmosphericDepthLayer({
        scenePrefix: 's06-s5',
        grid,
        durationMs: s5Dur,
        color: PALETTE.teal,
        opacity: 0.22,
      }),
      buildArchivalFootnoteLayer({
        id: 's06-s5-footnote',
        content: 'DUAL-TRACK GOVERNANCE · REVIEW GATE + SEPARATE PLATFORM SAFETY',
        grid,
        durationMs: s5Dur,
      }),
      ...buildBorderlessActHeader({
        scenePrefix: 's06-s5',
        kicker: '05 / PUBLISHING GATE',
        title: 'Separate Governance, No Shortcuts',
        subtitle: 'Independent approval unlocks publishing; platform safety oversight remains a distinct safeguard.',
        accentColor: PALETTE.sky,
        grid,
        durationMs: s5Dur,
        x: portrait ? safeLeft : px(740),
        y: portrait ? py(104) : py(66),
        width: portrait ? safeWidth : px(468),
        titleSize: portrait ? 38 : 30,
      }),
      makeEditorialLayer({
        id: 's06-s5-svg',
        name: 'Dual-Track Governance Gates Schematic',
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
          svgMarkup: buildQuizareAct5GovernanceGatesSvg(layout),
          fit: 'contain',
        },
        tracks: [
          fadeInTrack('s06-s5-svg-op', 650, 1500),
          trackNumber('s06-s5-svg-y', 'y', [
            [650, portrait ? py(814) : py(342), 'ease-out'],
            [1600, portrait ? py(796) : py(326), 'ease-out'],
          ]),
        ],
      }),
      makeEditorialLayer({
        id: 's06-s5-3d-seal',
        name: 'Verified Publishing Gate Seal (3D)',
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
          primitive: 'verification-seal-loupe',
          lightingPreset: 'studio',
          accentColor: PALETTE.emerald,
          turntable: { axis: 'y', speed: 0.2, easing: 'ease-in-out' },
          animationBehaviors: [{ type: 'rotate', axis: 'y', speed: 0.2 }],
          camera: {
            orbitEnabled: false,
            radius: 4.8,
            elevation: 0.72,
            framingPreset: portrait ? 'portrait' : 'landscape',
          },
        },
        tracks: [fadeInTrack('s06-s5-3d-op', 1900, 2900)],
      }),
      buildEditorialFlowHairline({
        id: 's06-s5-flow',
        name: 'Governance Clearance Signal Line',
        grid,
        durationMs: s5Dur,
        yLandscape: 534,
        yPortrait: 972,
        color: PALETTE.sky,
      }),
      ...buildCinematicSubtitleLayers(
        's06-s5',
        [
          { startMs: 250, endMs: 3600, text: 'Only after independent reviewer approval does publishing move forward.' },
          { startMs: 3700, endMs: 7000, text: 'Meanwhile, platform-wide safety and integrity oversight runs on a separate track.' },
          { startMs: 7100, endMs: 10500, text: 'Safety governance protects the whole platform—it never shortcuts question review.' },
          { startMs: 10600, endMs: 13800, text: 'Every safeguard keeps its own lane, with clear accountability.' },
        ],
        grid,
      ),
    ],
  };

  // ==========================================================================
  // ACT 6 (14.0s) — Credible Rules, Credible Competition
  // ==========================================================================
  const s6Dur = 14000;
  const scene6: MotionScene = {
    id: 's6',
    name: '6. Credible Rules, Credible Competition',
    durationMs: s6Dur,
    background: { kind: 'studio-backdrop', color: '#071219', secondaryColor: '#0d2622', grain: 0.022 },
    effects: { vignette: 0.3, colorGrade: 'cinematic' },
    transition: 'match-dissolve',
    transitionDurationMs: 550,
    camera: makeDriftCamera('s06-s6-cam', s6Dur, { fromZoom: 1.0, toZoom: 1.03 }),
    notes: 'That distinction matters because a competition is only as credible as the questions and rules behind it.',
    soundCues: [
      { timeMs: 0, label: 'Serene auditorium keynote resonance', kind: 'ambience' },
      { timeMs: 4200, label: '100% reviewed verification chime', kind: 'ping' },
      { timeMs: 10400, label: 'Launch-ready confirmation bell', kind: 'ping' },
    ],
    layers: [
      ...buildArtPlateBackdropLayers({
        scenePrefix: 's06-s6',
        assetId: 'story06-plate-act6',
        src: STORY_06_PLATE_URLS.act6,
        grid,
        durationMs: s6Dur,
        plateOpacity: 0.78,
        scrimColor: 'rgba(6, 16, 22, 0.66)',
        scaleFrom: 1.02,
        scaleTo: 1.08,
      }),
      buildArchivalFootnoteLayer({
        id: 's06-s6-footnote',
        content: 'PRE-LAUNCH VERIFICATION · 100% OF QUESTIONS INDEPENDENTLY REVIEWED',
        grid,
        durationMs: s6Dur,
      }),
      ...buildBorderlessActHeader({
        scenePrefix: 's06-s6',
        kicker: '06 / INTEGRITY FIRST',
        title: 'Credible Rules, Credible Competition',
        accentColor: PALETTE.emeraldSoft,
        grid,
        durationMs: s6Dur,
        x: safeLeft,
        y: portrait ? py(104) : py(68),
        width: portrait ? safeWidth : px(960),
        titleSize: portrait ? 38 : 34,
      }),
      makeEditorialLayer({
        id: 's06-s6-svg',
        name: 'Pre-Publish 100% Reviewed Credibility Readout',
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
          svgMarkup: buildQuizareAct6CredibilityReadoutSvg(layout),
          fit: 'contain',
        },
        tracks: [
          fadeInTrack('s06-s6-svg-op', 550, 1450),
          trackNumber('s06-s6-svg-y', 'y', [
            [550, portrait ? py(598) : py(358), 'ease-out'],
            [1550, portrait ? py(580) : py(342), 'ease-out'],
          ]),
        ],
      }),
      buildEditorialFlowHairline({
        id: 's06-s6-flow',
        name: 'Credibility Readiness Sweep Vector',
        grid,
        durationMs: s6Dur,
        yLandscape: 526,
        yPortrait: 880,
        color: PALETTE.emeraldSoft,
      }),
      ...buildCinematicSubtitleLayers(
        's06-s6',
        [
          { startMs: 250, endMs: 4600, text: 'That separation matters because every competition rests on its questions and rules.' },
          { startMs: 4700, endMs: 9200, text: 'One hundred percent of published items clear an independent review before launch.' },
          { startMs: 9300, endMs: 13800, text: 'When the countdown starts, participants compete on fair, checked ground.' },
        ],
        grid,
      ),
    ],
  };

  // ==========================================================================
  // ACT 7 (13.0s) — Two-Phase Obsidian Museum Finale: Verified Challenges, Clear Scope
  // ==========================================================================
  const s7Dur = 13000;
  const phaseASplit = 6200;
  const scene7: MotionScene = {
    id: 's7',
    name: '7. Verified Knowledge Challenges—Clear Scope',
    durationMs: s7Dur,
    background: { kind: 'noir-stage', color: '#060a12', secondaryColor: '#0e1924', grain: 0.022 },
    effects: { vignette: 0.34, colorGrade: 'cinematic' },
    transition: 'fade',
    transitionDurationMs: 600,
    camera: makeDriftCamera('s06-s7-cam', s7Dur, { fromZoom: 1.03, toZoom: 1.0 }),
    notes:
      'QUIZARE is built around knowledge challenges, participation, and recognition grounded in verified results. It is not a shortcut to a professional licence or qualification, and participation should never be confused with accredited continuing education.',
    soundCues: [
      { timeMs: 0, label: 'Warm obsidian finale chord', kind: 'ambience' },
      { timeMs: 6200, label: 'Closing editorial resolution bell', kind: 'ping' },
    ],
    layers: [
      buildAtmosphericDepthLayer({
        scenePrefix: 's06-s7',
        grid,
        durationMs: s7Dur,
        color: PALETTE.teal,
        opacity: 0.22,
      }),
      buildArchivalFootnoteLayer({
        id: 's06-s7-footnote',
        content: 'QUIZARE · VERIFIED PARTICIPATION · NOT A LICENCE, QUALIFICATION, OR ACCREDITED CPD',
        grid,
        durationMs: s7Dur,
      }),
      // Phase A: Hero 3D Optical Loupe & Brass Verification Seal Turntable
      makeEditorialLayer({
        id: 's06-s7-3d-hero',
        name: 'Verification Loupe & Brass Seal Museum Study (3D)',
        kind: 'object-3d',
        x: Math.round(width / 2),
        y: portrait ? py(470) : py(264),
        width: portrait ? px(420) : px(410),
        height: portrait ? py(330) : py(276),
        zIndex: 6,
        color: PALETTE.emerald,
        startMs: 0,
        endMs: phaseASplit,
        threeConfig: {
          primitive: 'verification-seal-loupe',
          lightingPreset: 'soft-product',
          accentColor: PALETTE.teal,
          turntable: { axis: 'y', speed: 0.24, easing: 'ease-in-out' },
          animationBehaviors: [{ type: 'rotate', axis: 'y', speed: 0.2 }],
          camera: {
            orbitEnabled: false,
            radius: 4.5,
            elevation: 0.7,
            framingPreset: portrait ? 'portrait' : 'landscape',
          },
        },
        tracks: [fadeInOutTrack('s06-s7-3d-op', 0, 900, phaseASplit - 900, phaseASplit, 1)],
      }),
      makeEditorialLayer({
        id: 's06-s7-banner',
        name: 'Finale Governance Architecture Banner',
        kind: 'text',
        x: Math.round(width / 2),
        y: portrait ? py(690) : py(448),
        width: portrait ? safeWidth : px(980),
        height: py(38),
        anchorX: 0.5,
        anchorY: 0.5,
        zIndex: 10,
        color: PALETTE.tealSoft,
        startMs: 700,
        endMs: phaseASplit - 100,
        textConfig: {
          content: 'INDEPENDENT REVIEW  ·  SEPARATE OVERSIGHT  ·  VERIFIED RESULTS',
          fontFamily: '"IBM Plex Mono", monospace',
          fontSize: fs(18),
          fontWeight: 700,
          align: 'center',
          letterSpacing: 1.5,
          lineHeight: 1.25,
          revealMode: 'none',
        },
        tracks: [fadeInOutTrack('s06-s7-b-op', 700, 1500, phaseASplit - 900, phaseASplit - 100, 0.94)],
      }),
      buildEditorialFlowHairline({
        id: 's06-s7-phasea-rule',
        name: 'Phase A Editorial Signal Hairline',
        grid,
        durationMs: phaseASplit,
        yLandscape: 500,
        yPortrait: 760,
        color: PALETTE.tealSoft,
        startMs: 600,
        endMs: phaseASplit - 100,
      }),
      // Phase B: Borderless Closing Thesis Affirming Honest Non-Licensing Scope
      makeEditorialLayer({
        id: 's06-s7-eyebrow',
        name: 'Closing Scope Eyebrow',
        kind: 'text',
        x: Math.round(width / 2),
        y: portrait ? py(364) : py(184),
        width: portrait ? safeWidth : px(920),
        height: py(32),
        anchorX: 0.5,
        anchorY: 0.5,
        zIndex: 10,
        color: PALETTE.emeraldSoft,
        startMs: phaseASplit + 150,
        endMs: s7Dur,
        textConfig: {
          content: 'QUIZARE · VERIFIED KNOWLEDGE CHALLENGES',
          fontFamily: '"IBM Plex Mono", monospace',
          fontSize: fs(17),
          fontWeight: 700,
          align: 'center',
          letterSpacing: 2.0,
          lineHeight: 1.2,
          revealMode: 'none',
        },
        tracks: [fadeInTrack('s06-s7-ey-op', phaseASplit + 150, phaseASplit + 900)],
      }),
      makeEditorialLayer({
        id: 's06-s7-title',
        name: 'Closing Scope Statement',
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
          content: 'Built for verified participation and recognition—never a licence, qualification, or accredited CPD.',
          fontFamily: '"Playfair Display", Georgia, serif',
          fontSize: fs(portrait ? 31 : 38),
          fontWeight: 700,
          align: 'center',
          letterSpacing: -0.4,
          lineHeight: 1.22,
          revealMode: 'none',
        },
        tracks: [
          fadeInTrack('s06-s7-t-op', phaseASplit + 400, phaseASplit + 1300),
          trackNumber('s06-s7-t-y', 'y', [
            [phaseASplit + 400, portrait ? py(564) : py(312), 'ease-out'],
            [phaseASplit + 1500, portrait ? py(546) : py(296), 'ease-out'],
          ]),
        ],
      }),
      makeEditorialLayer({
        id: 's06-s7-rule',
        name: 'Closing Thesis Hairline',
        kind: 'path',
        x: Math.round(width / 2),
        y: portrait ? py(716) : py(404),
        width: portrait ? px(420) : px(820),
        height: 8,
        zIndex: 10,
        color: PALETTE.emerald,
        startMs: phaseASplit + 700,
        endMs: s7Dur,
        pathConfig: {
          points: [
            { x: 0, y: 0.5 },
            { x: 1, y: 0.5 },
          ],
          strokeColor: PALETTE.emerald,
          strokeWidth: 2.2,
          glow: true,
          arrowHead: false,
        },
        tracks: [
          trackNumber('s06-s7-r-p', 'pathProgress', [
            [phaseASplit + 700, 0, 'ease-out'],
            [s7Dur - 600, 1, 'ease-out'],
          ]),
        ],
      }),
      ...buildCinematicSubtitleLayers(
        's06-s7',
        [
          { startMs: 250, endMs: 4300, text: 'QUIZARE is built around knowledge challenges grounded in verified results.' },
          { startMs: 4400, endMs: 8600, text: 'It is never a shortcut to a professional licence or formal qualification.' },
          { startMs: 8700, endMs: 12800, text: 'And participation should never be confused with accredited continuing education.' },
        ],
        grid,
      ),
    ],
  };

  return [scene1, scene2, scene3, scene4, scene5, scene6, scene7];
}

export function createQuizareTwoPeopleFlagshipProject(options: FlagshipShowcaseBuildOptions = {}): MotionProject {
  const aspectRatio = options.aspectRatio === '9:16' ? '9:16' : '16:9';
  const width = options.width ?? (aspectRatio === '9:16' ? 720 : 1280);
  const height = options.height ?? (aspectRatio === '9:16' ? 1280 : 720);
  const fps: 24 | 25 | 30 | 60 =
    options.fps === 24 || options.fps === 25 || options.fps === 30 || options.fps === 60 ? options.fps : 30;
  const now = new Date().toISOString();

  const landscapeScenes = buildStory06ScenesForDimensions(
    aspectRatio === '16:9' ? width : 1280,
    aspectRatio === '16:9' ? height : 720,
  );
  const portraitScenes = buildStory06ScenesForDimensions(
    aspectRatio === '9:16' ? width : 720,
    aspectRatio === '9:16' ? height : 1280,
  );
  const activeScenes =
    aspectRatio === '9:16' && width === 720 && height === 1280
      ? portraitScenes
      : aspectRatio === '16:9' && width === 1280 && height === 720
        ? landscapeScenes
        : buildStory06ScenesForDimensions(width, height);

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
    id: options.projectId || `story-06-quizare-two-people-${aspectRatio.replace(':', 'x')}`,
    title: 'One Challenge. Two Independent People.',
    schemaVersion: 1,
    createdAt: now,
    updatedAt: now,
    revision: 1,
    templateId: STORY_06_ID,
    aspectRatio,
    width,
    height,
    fps,
    assets: STORY_06_STATIC_ASSETS.map(asset => ({ ...asset })),
    scenes: activeScenes,
    audioTracks: [],
    aspectVariants: {
      '16:9': { width: aspectRatio === '16:9' ? width : 1280, height: aspectRatio === '16:9' ? height : 720, scenes: landscapeScenes },
      '9:16': { width: aspectRatio === '9:16' ? width : 720, height: aspectRatio === '9:16' ? height : 1280, scenes: portraitScenes },
    },
    aiMeta: {
      prompt: 'One Challenge. Two Independent People.',
      modelUsed: 'flagship-showcase-director',
      sourceStoryId: STORY_06_ID,
      primaryStyleId: 'technical-3d-cutaway',
      styleName: 'Prestige QUIZARE Editorial Governance Documentary',
      language: 'English',
      narrationScript: narrationSegments.map(segment => segment.text).join(' '),
      narrationSegments,
      sourceAccuracyNote: QUIZARE_SOURCE_ACCURACY_NOTE,
      productionBible: {
        palette: ['#070b14', '#0f172a', '#6366f1', '#14b8a6', '#fbbf24', '#10b981', '#f8fafc'],
        lighting: 'Architectural dark-slate studio photography pairing cool indigo creator desk lighting with calm teal independent reviewer optics.',
        cameraMotif: 'Measured Keynote editorial push-ins moving cleanly from creator dossier authoring through independent optical review to launch readiness.',
        characters: [],
      },
    },
  };
}

export const STORY_06_FLAGSHIP_DIRECTOR: FlagshipShowcaseDirector = {
  storyId: STORY_06_ID,
  meta: {
    storyId: STORY_06_ID,
    showcaseId: 'showcase-one-challenge-two-independent-people',
    eyebrow: 'QUIZARE GOVERNANCE · FLAGSHIP EDITION',
    title: 'One Challenge. Two Independent People.',
    summary:
      'Seven-act prestige editorial documentary explaining how QUIZARE separates challenge creation from independent review, enforces revision loops before publishing, keeps platform safety independent, and states clear non-licensing scope.',
    visualStyle: 'Prestige Architectural Editorial · 3D Dossier & Loupe + Governance Diagrams',
    formatLabel: '16:9 / 9:16',
    capabilities: [
      '4 bespoke zero-text architectural studio plates',
      '3D PBR Authoring Dossier & Optical Verification Seal',
      'Separation-of-duties & revision-loop schematics',
      '100% reviewed pre-launch credibility audit',
    ],
    thumbnailUrl: STORY_06_PLATE_URLS.gallery,
    previewTimeMs: 4200,
    supportsPortraitVariant: true,
  },
  buildProject: createQuizareTwoPeopleFlagshipProject,
};

registerFlagshipShowcaseDirector(STORY_06_FLAGSHIP_DIRECTOR);
