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
  buildAct1FictionalAlertSvg,
  buildAct2LookalikeBrowserSvg,
  buildAct3SocialEngineeringSvg,
  buildAct4WarningCluesSvg,
  buildAct5DefenseLayersSvg,
  buildAct6RecoveryProtocolSvg,
  type PhishingSchematicLayout,
} from './story17PhishingSchematics';
import type { MotionProject, MotionScene } from './motionTypes';

export const STORY_17_ID = 'story-17-fake-message-steals-password';

const PLATE_URLS = {
  act1: '/assets/motion/showcases/story-17/act1-noir-desk.jpg',
  act3: '/assets/motion/showcases/story-17/act3-urgency-prism.jpg',
  act4: '/assets/motion/showcases/story-17/act4-forensic-loupe.jpg',
  act5: '/assets/motion/showcases/story-17/act5-calm-vault.jpg',
  gallery: '/assets/motion/showcases/story-17/gallery-keyart.jpg',
} as const;

const STORY_17_STATIC_ASSETS = [
  createStaticImageAsset('story17-plate-act1', 'Act 1 Nocturnal Desk Plate', PLATE_URLS.act1, 617_000),
  createStaticImageAsset('story17-plate-act3', 'Act 3 Urgency Prism Plate', PLATE_URLS.act3, 721_000),
  createStaticImageAsset('story17-plate-act4', 'Act 4 Forensic Loupe Plate', PLATE_URLS.act4, 813_000),
  createStaticImageAsset('story17-plate-act5', 'Act 5 Calm Vault Light Plate', PLATE_URLS.act5, 674_000),
];

const PALETTE = {
  crimson: '#f87171',
  crimsonDeep: '#ef4444',
  amber: '#f59e0b',
  emerald: '#34d399',
  emeraldHero: '#10b981',
  sky: '#7dd3fc',
  inkLight: '#f8fafc',
  inkMuted: '#cbd5e1',
} as const;

function buildStory17ScenesForDimensions(width: number, height: number): MotionScene[] {
  const grid = createEditorialGrid(width, height);
  const { portrait, px, py, fs, safeLeft, safeWidth } = grid;
  const layout: PhishingSchematicLayout = portrait ? 'portrait' : 'landscape';

  // ==========================================================================
  // ACT 1 (13.0s) — An Urgent Fictional Alert
  // ==========================================================================
  const s1Dur = 13000;
  const scene1: MotionScene = {
    id: 's1',
    name: '1. An Urgent Fictional Alert',
    durationMs: s1Dur,
    background: { kind: 'noir-stage', color: '#090b10', secondaryColor: '#1a0c12', grain: 0.03 },
    effects: { vignette: 0.36, colorGrade: 'noir' },
    transition: 'fade',
    transitionDurationMs: 520,
    camera: makeDriftCamera('s17-s1-cam', s1Dur, { fromZoom: 1.0, toZoom: 1.035 }),
    notes:
      'A message arrives. It says your account needs attention. There is a familiar logo, a warning, and a button that says act now. You tap it because you think the message is real.',
    soundCues: [
      { timeMs: 0, label: 'Quiet midnight room tone', kind: 'ambience' },
      { timeMs: 1100, label: 'Subtle incoming notification chime', kind: 'ping' },
      { timeMs: 5800, label: 'Measured crimson alert pulse', kind: 'click' },
      { timeMs: 9800, label: 'Soft tap transition beat', kind: 'whoosh' },
    ],
    layers: [
      ...buildArtPlateBackdropLayers({
        scenePrefix: 's17-s1',
        assetId: 'story17-plate-act1',
        src: PLATE_URLS.act1,
        grid,
        durationMs: s1Dur,
        plateOpacity: 0.88,
        scrimColor: 'rgba(7, 9, 15, 0.58)',
        scaleFrom: 1.02,
        scaleTo: 1.10,
      }),
      buildArchivalFootnoteLayer({
        id: 's17-s1-footnote',
        content: 'FICTIONAL SPECIMEN · NORTHSTAR MAIL · CYBERSECURITY AWARENESS',
        grid,
        durationMs: s1Dur,
      }),
      ...buildBorderlessActHeader({
        scenePrefix: 's17-s1',
        kicker: '01 / THE LURE',
        title: 'An Urgent Alert',
        subtitle: 'A familiar tone, an urgent warning, and a single button designed to make you tap.',
        accentColor: PALETTE.crimson,
        grid,
        durationMs: s1Dur,
        x: safeLeft,
        y: portrait ? py(118) : py(108),
        width: portrait ? safeWidth : px(460),
        titleSize: portrait ? 44 : 42,
      }),
      // Bespoke Fictional Northstar Alert Specimen SVG with subtle continuous drift
      makeEditorialLayer({
        id: 's17-s1-alert-svg',
        name: 'Fictional Account Alert Specimen',
        kind: 'svg',
        x: portrait ? px(360) : px(890),
        y: portrait ? py(536) : py(314),
        width: portrait ? px(590) : px(636),
        height: portrait ? py(360) : py(356),
        zIndex: 6,
        color: '#f8fafc',
        startMs: 800,
        endMs: s1Dur,
        svgConfig: {
          svgMarkup: buildAct1FictionalAlertSvg(layout),
          fit: 'contain',
        },
        tracks: [
          fadeInTrack('s17-s1-svg-op', 800, 1700),
          trackNumber('s17-s1-svg-y', 'y', [
            [800, portrait ? py(560) : py(336), 'ease-out'],
            [1800, portrait ? py(536) : py(314), 'ease-out'],
            [7200, portrait ? py(530) : py(308), 'ease-in-out'],
            [s1Dur, portrait ? py(536) : py(314), 'ease-in-out'],
          ]),
        ],
      }),
      // 3D Hero Anchor: Architectural Vault Lock tinted crimson warning
      makeEditorialLayer({
        id: 's17-s1-3d-lock',
        name: 'Account Credential Vault Lock (3D)',
        kind: 'object-3d',
        x: portrait ? px(360) : px(270),
        y: portrait ? py(914) : py(460),
        width: portrait ? px(244) : px(246),
        height: portrait ? py(206) : py(214),
        zIndex: 6,
        color: PALETTE.crimsonDeep,
        startMs: 3400,
        endMs: s1Dur,
        threeConfig: {
          primitive: 'credential-vault-lock',
          lightingPreset: 'dramatic-noir',
          accentColor: PALETTE.crimsonDeep,
          turntable: { axis: 'y', speed: 0.22, easing: 'ease-in-out' },
          animationBehaviors: [{ type: 'rotate', axis: 'y', speed: 0.2 }],
          camera: {
            orbitEnabled: false,
            radius: 4.9,
            elevation: 0.65,
            framingPreset: portrait ? 'portrait' : 'landscape',
          },
        },
        tracks: [
          fadeInTrack('s17-s1-lock-op', 3400, 4400),
          trackNumber('s17-s1-lock-s', 'scaleX', [
            [3400, 0.92, 'ease-out'],
            [4600, 1.0, 'ease-out'],
            [9200, 1.04, 'ease-in-out'],
            [s1Dur, 1.0, 'ease-in-out'],
          ]),
        ],
      }),
      // Animated urgency sweep hairline timed across beats 3 -> 4
      makeEditorialLayer({
        id: 's17-s1-sweep',
        name: 'Act 1 Inspection Hairline',
        kind: 'path',
        x: portrait ? px(360) : px(890),
        y: portrait ? py(734) : py(512),
        width: portrait ? px(540) : px(590),
        height: 8,
        zIndex: 7,
        color: PALETTE.crimson,
        startMs: 6400,
        endMs: s1Dur,
        pathConfig: {
          points: [
            { x: 0, y: 0.5 },
            { x: 1, y: 0.5 },
          ],
          strokeColor: PALETTE.crimson,
          strokeWidth: 2,
          glow: true,
          arrowHead: false,
        },
        tracks: [
          trackNumber('s17-s1-sw-p', 'pathProgress', [
            [6400, 0, 'ease-out'],
            [9600, 0.65, 'ease-in-out'],
            [12400, 1, 'ease-out'],
          ]),
        ],
      }),
      // Beat 4 closing editorial cue
      makeEditorialLayer({
        id: 's17-s1-cue',
        name: 'Act 1 Urgency Beat Note',
        kind: 'text',
        x: portrait ? px(360) : px(890),
        y: portrait ? py(762) : py(538),
        width: portrait ? px(560) : px(590),
        height: py(30),
        anchorX: 0.5,
        anchorY: 0.5,
        zIndex: 10,
        color: PALETTE.crimson,
        startMs: 9200,
        endMs: s1Dur,
        textConfig: {
          content: 'FIRST INSTINCT · TAP BEFORE INSPECTING',
          fontFamily: '"IBM Plex Mono", monospace',
          fontSize: fs(16),
          fontWeight: 700,
          align: 'center',
          letterSpacing: 1.8,
          lineHeight: 1.2,
          revealMode: 'none',
        },
        tracks: [fadeInTrack('s17-s1-cue-op', 9200, 10200, 0.92)],
      }),
      ...buildCinematicSubtitleLayers(
        's17-s1',
        [
          { startMs: 250, endMs: 3250, text: 'A message arrives claiming your account needs immediate attention.' },
          { startMs: 3350, endMs: 6600, text: 'There is a familiar logo, a warning, and a button that says act now.' },
          { startMs: 6700, endMs: 9700, text: 'Urgency pushes you to react before pausing to check.' },
          { startMs: 9800, endMs: 12800, text: 'You tap it because the message feels completely real.' },
        ],
        grid,
      ),
    ],
  };

  // ==========================================================================
  // ACT 2 (14.0s) — The Lookalike Sign-In Screen
  // ==========================================================================
  const s2Dur = 14000;
  const scene2: MotionScene = {
    id: 's2',
    name: '2. The Lookalike Sign-In Screen',
    durationMs: s2Dur,
    background: { kind: 'studio-backdrop', color: '#0c1220', secondaryColor: '#05070c', grain: 0.025 },
    effects: { vignette: 0.30, colorGrade: 'cinematic' },
    transition: 'match-dissolve',
    transitionDurationMs: 520,
    camera: makeDriftCamera('s17-s2-cam', s2Dur, { fromZoom: 1.0, toZoom: 1.03 }),
    notes:
      'The page looks convincing. It asks you to sign in. You enter your password. But the page is not the service you expected. It is a fake designed to collect what you typed.',
    soundCues: [
      { timeMs: 0, label: 'Low clinical forensics room tone', kind: 'ambience' },
      { timeMs: 3200, label: 'URL comparison highlight click', kind: 'click' },
      { timeMs: 7400, label: 'Credential diversion alert ping', kind: 'ping' },
      { timeMs: 10800, label: 'Lookalike trap confirmation beat', kind: 'click' },
    ],
    layers: [
      buildAtmosphericDepthLayer({
        scenePrefix: 's17-s2',
        grid,
        durationMs: s2Dur,
        color: '#fca5a5',
        opacity: 0.18,
      }),
      buildArchivalFootnoteLayer({
        id: 's17-s2-footnote',
        content: 'RFC 2606 RESERVED DOMAINS · EXAMPLE.TEST VS EXAMPLE.INVALID',
        grid,
        durationMs: s2Dur,
      }),
      ...buildBorderlessActHeader({
        scenePrefix: 's17-s2',
        kicker: '02 / DECEPTIVE CLONE',
        title: 'The Lookalike Sign-In Screen',
        accentColor: PALETTE.crimson,
        grid,
        durationMs: s2Dur,
        x: safeLeft,
        y: portrait ? py(104) : py(72),
        width: portrait ? safeWidth : px(780),
        titleSize: portrait ? 40 : 36,
      }),
      // Full-width Forensic Browser & URL Diff SVG with live scale breathing
      makeEditorialLayer({
        id: 's17-s2-browser-svg',
        name: 'Official vs Lookalike URL Dissection',
        kind: 'svg',
        x: Math.round(width / 2),
        y: portrait ? py(596) : py(350),
        width: portrait ? px(632) : px(1140),
        height: portrait ? py(660) : py(298),
        zIndex: 6,
        color: '#f8fafc',
        startMs: 500,
        endMs: s2Dur,
        svgConfig: {
          svgMarkup: buildAct2LookalikeBrowserSvg(layout),
          fit: 'contain',
        },
        tracks: [
          fadeInTrack('s17-s2-svg-op', 500, 1400),
          trackNumber('s17-s2-svg-y', 'y', [
            [500, portrait ? py(616) : py(364), 'ease-out'],
            [1500, portrait ? py(596) : py(350), 'ease-out'],
            [7500, portrait ? py(590) : py(345), 'ease-in-out'],
            [s2Dur, portrait ? py(596) : py(350), 'ease-in-out'],
          ]),
        ],
      }),
      // Forensic scan hairline beneath the comparison spanning beats 2 -> 4
      makeEditorialLayer({
        id: 's17-s2-scan-line',
        name: 'URL Character-Diff Indicator Hairline',
        kind: 'path',
        x: Math.round(width / 2),
        y: portrait ? py(952) : py(514),
        width: portrait ? px(560) : px(1080),
        height: 8,
        zIndex: 7,
        color: PALETTE.crimsonDeep,
        startMs: 4200,
        endMs: s2Dur,
        pathConfig: {
          points: [
            { x: 0, y: 0.5 },
            { x: 1, y: 0.5 },
          ],
          strokeColor: PALETTE.crimsonDeep,
          strokeWidth: 2,
          glow: true,
          arrowHead: false,
        },
        tracks: [
          trackNumber('s17-s2-sc-p', 'pathProgress', [
            [4200, 0, 'ease-out'],
            [8200, 0.55, 'ease-in-out'],
            [13200, 1, 'ease-out'],
          ]),
        ],
      }),
      // Staggered forensic verdict readout appearing at beat 3 -> 4
      makeEditorialLayer({
        id: 's17-s2-verdict',
        name: 'Credential Capture Verdict',
        kind: 'text',
        x: Math.round(width / 2),
        y: portrait ? py(988) : py(540),
        width: portrait ? safeWidth : px(980),
        height: py(30),
        anchorX: 0.5,
        anchorY: 0.5,
        zIndex: 10,
        color: PALETTE.crimson,
        startMs: 7600,
        endMs: s2Dur,
        textConfig: {
          content: 'ONE SWAPPED CHARACTER · SAME INTERFACE · WRONG DESTINATION',
          fontFamily: '"IBM Plex Mono", monospace',
          fontSize: fs(16),
          fontWeight: 700,
          align: 'center',
          letterSpacing: 1.6,
          lineHeight: 1.2,
          revealMode: 'none',
        },
        tracks: [
          fadeInTrack('s17-s2-vd-op', 7600, 8600, 0.94),
          trackNumber('s17-s2-vd-y', 'y', [
            [7600, portrait ? py(1002) : py(550), 'ease-out'],
            [8800, portrait ? py(988) : py(540), 'ease-out'],
          ]),
        ],
      }),
      ...buildCinematicSubtitleLayers(
        's17-s2',
        [
          { startMs: 250, endMs: 3600, text: 'The sign-in page looks convincing and asks for your password.' },
          { startMs: 3700, endMs: 7300, text: 'Look closely at the address bar: a single zero replaces a letter.' },
          { startMs: 7400, endMs: 10600, text: 'It is not the real service you expected to reach.' },
          { startMs: 10700, endMs: 13800, text: 'It is a lookalike built specifically to collect what you type.' },
        ],
        grid,
      ),
    ],
  };

  // ==========================================================================
  // ACT 3 (15.0s) — Social Engineering Over Code
  // ==========================================================================
  const s3Dur = 15000;
  const scene3: MotionScene = {
    id: 's3',
    name: '3. Social Engineering Over Code',
    durationMs: s3Dur,
    background: { kind: 'noir-stage', color: '#0a0b10', secondaryColor: '#1a0e12', grain: 0.03 },
    effects: { vignette: 0.36, colorGrade: 'noir' },
    transition: 'fade',
    transitionDurationMs: 520,
    camera: makeDriftCamera('s17-s3-cam', s3Dur, { fromZoom: 1.0, toZoom: 1.032, fromX: -10, toX: 10 }),
    notes:
      'This is phishing: an attempt to trick someone into revealing information or taking an unsafe action. The attacker does not always need to break through sophisticated technology. Sometimes they only need a believable story and catch someone at the wrong moment.',
    soundCues: [
      { timeMs: 0, label: 'Measured timepiece studio ambience', kind: 'ambience' },
      { timeMs: 4000, label: 'Social engineering schematic reveal', kind: 'click' },
      { timeMs: 8800, label: 'Low prism focus tone', kind: 'ping' },
      { timeMs: 12000, label: 'Human factor cadence tick', kind: 'click' },
    ],
    layers: [
      ...buildArtPlateBackdropLayers({
        scenePrefix: 's17-s3',
        assetId: 'story17-plate-act3',
        src: PLATE_URLS.act3,
        grid,
        durationMs: s3Dur,
        plateOpacity: 0.86,
        scrimColor: 'rgba(8, 9, 14, 0.58)',
        scaleFrom: 1.02,
        scaleTo: 1.09,
      }),
      buildArchivalFootnoteLayer({
        id: 's17-s3-footnote',
        content: 'ILLUSTRATIVE EDITORIAL STILL LIFE · HUMAN-FACTOR SECURITY',
        grid,
        durationMs: s3Dur,
      }),
      ...buildBorderlessActHeader({
        scenePrefix: 's17-s3',
        kicker: '03 / WHAT PHISHING IS',
        title: 'Social Engineering',
        subtitle: 'Phishing exploits timing and trust instead of breaking encryption.',
        accentColor: PALETTE.amber,
        grid,
        durationMs: s3Dur,
        x: safeLeft,
        y: portrait ? py(116) : py(108),
        width: portrait ? safeWidth : px(460),
        titleSize: portrait ? 44 : 42,
      }),
      // Bespoke Social Engineering Equation SVG
      makeEditorialLayer({
        id: 's17-s3-equation-svg',
        name: 'Social Engineering vs Encryption Diagram',
        kind: 'svg',
        x: portrait ? px(360) : px(890),
        y: portrait ? py(536) : py(316),
        width: portrait ? px(590) : px(636),
        height: portrait ? py(350) : py(346),
        zIndex: 6,
        color: '#f8fafc',
        startMs: 1000,
        endMs: s3Dur,
        svgConfig: {
          svgMarkup: buildAct3SocialEngineeringSvg(layout),
          fit: 'contain',
        },
        tracks: [
          fadeInTrack('s17-s3-svg-op', 1000, 1900),
          trackNumber('s17-s3-svg-y', 'y', [
            [1000, portrait ? py(558) : py(336), 'ease-out'],
            [2000, portrait ? py(536) : py(316), 'ease-out'],
            [8000, portrait ? py(530) : py(310), 'ease-in-out'],
            [s3Dur, portrait ? py(536) : py(316), 'ease-in-out'],
          ]),
        ],
      }),
      // 3D Hero: Architectural Vault Lock untouched while human channel is targeted
      makeEditorialLayer({
        id: 's17-s3-3d-lock',
        name: 'Untouched Cryptographic Vault (3D)',
        kind: 'object-3d',
        x: portrait ? px(360) : px(270),
        y: portrait ? py(914) : py(460),
        width: portrait ? px(244) : px(246),
        height: portrait ? py(206) : py(214),
        zIndex: 6,
        color: PALETTE.amber,
        startMs: 3200,
        endMs: s3Dur,
        threeConfig: {
          primitive: 'credential-vault-lock',
          lightingPreset: 'editorial-warm',
          accentColor: PALETTE.amber,
          turntable: { axis: 'y', speed: 0.2, easing: 'linear' },
          animationBehaviors: [{ type: 'rotate', axis: 'y', speed: 0.18 }],
          camera: {
            orbitEnabled: false,
            radius: 4.9,
            elevation: 0.72,
            framingPreset: portrait ? 'portrait' : 'landscape',
          },
        },
        tracks: [
          fadeInTrack('s17-s3-lock-op', 3200, 4200),
          trackNumber('s17-s3-lock-s', 'scaleX', [
            [3200, 0.92, 'ease-out'],
            [4400, 1.0, 'ease-out'],
            [10500, 1.04, 'ease-in-out'],
            [s3Dur, 1.0, 'ease-in-out'],
          ]),
        ],
      }),
      // Animated editorial divider hairline progressing through late beats
      makeEditorialLayer({
        id: 's17-s3-rule',
        name: 'Act 3 Human-Factor Hairline',
        kind: 'path',
        x: portrait ? px(360) : px(890),
        y: portrait ? py(734) : py(514),
        width: portrait ? px(540) : px(590),
        height: 8,
        zIndex: 7,
        color: PALETTE.amber,
        startMs: 6800,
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
          trackNumber('s17-s3-r-p', 'pathProgress', [
            [6800, 0, 'ease-out'],
            [10800, 0.65, 'ease-in-out'],
            [14400, 1, 'ease-out'],
          ]),
        ],
      }),
      makeEditorialLayer({
        id: 's17-s3-thesis-cue',
        name: 'Act 3 Human Factor Callout',
        kind: 'text',
        x: portrait ? px(360) : px(890),
        y: portrait ? py(762) : py(540),
        width: portrait ? px(560) : px(590),
        height: py(30),
        anchorX: 0.5,
        anchorY: 0.5,
        zIndex: 10,
        color: PALETTE.amber,
        startMs: 10400,
        endMs: s3Dur,
        textConfig: {
          content: 'BELIEVABLE STORY  ·  WRONG MOMENT  ·  ZERO CODE EXPLOIT',
          fontFamily: '"IBM Plex Mono", monospace',
          fontSize: fs(16),
          fontWeight: 700,
          align: 'center',
          letterSpacing: 1.4,
          lineHeight: 1.2,
          revealMode: 'none',
        },
        tracks: [fadeInTrack('s17-s3-tc-op', 10400, 11500, 0.94)],
      }),
      ...buildCinematicSubtitleLayers(
        's17-s3',
        [
          { startMs: 250, endMs: 3800, text: 'This is phishing: tricking someone into revealing sensitive access.' },
          { startMs: 3900, endMs: 7500, text: 'Attackers do not always need to break through strong encryption.' },
          { startMs: 7600, endMs: 11200, text: 'Often they only need a believable story at a distracted moment.' },
          { startMs: 11300, endMs: 14800, text: 'Timing and trust open doors that code alone cannot.' },
        ],
        grid,
      ),
    ],
  };

  // ==========================================================================
  // ACT 4 (15.0s) — Spot the Subtle Warning Signs
  // ==========================================================================
  const s4Dur = 15000;
  const scene4: MotionScene = {
    id: 's4',
    name: '4. Spot the Subtle Warning Signs',
    durationMs: s4Dur,
    background: { kind: 'studio-backdrop', color: '#0c111a', secondaryColor: '#05070c', grain: 0.025 },
    effects: { vignette: 0.34, colorGrade: 'editorial' },
    transition: 'slide-up',
    transitionDurationMs: 500,
    camera: makeDriftCamera('s17-s4-cam', s4Dur, { fromZoom: 1.0, toZoom: 1.03 }),
    notes:
      'The warning signs can be subtle. The sender address may be unfamiliar. The web address may contain a small spelling change. The message may create pressure by claiming your account will be closed or a payment will fail.',
    soundCues: [
      { timeMs: 0, label: 'Quiet optical inspection room tone', kind: 'ambience' },
      { timeMs: 3200, label: 'Clue 01 inspection tick', kind: 'click' },
      { timeMs: 7200, label: 'Clue 02 character diff tick', kind: 'click' },
      { timeMs: 11000, label: 'Clue 03 urgency signal chime', kind: 'ping' },
    ],
    layers: [
      ...buildArtPlateBackdropLayers({
        scenePrefix: 's17-s4',
        assetId: 'story17-plate-act4',
        src: PLATE_URLS.act4,
        grid,
        durationMs: s4Dur,
        plateOpacity: 0.80,
        scrimColor: 'rgba(7, 10, 16, 0.64)',
        scaleFrom: 1.02,
        scaleTo: 1.09,
      }),
      buildArchivalFootnoteLayer({
        id: 's17-s4-footnote',
        content: 'FORENSIC VERIFICATION · SENDER · DOMAIN · PRESSURE',
        grid,
        durationMs: s4Dur,
      }),
      ...buildBorderlessActHeader({
        scenePrefix: 's17-s4',
        kicker: '04 / INSPECT THE CLUES',
        title: 'Spot the Warning Signs',
        accentColor: PALETTE.amber,
        grid,
        durationMs: s4Dur,
        x: safeLeft,
        y: portrait ? py(108) : py(72),
        width: portrait ? safeWidth : px(760),
        titleSize: portrait ? 42 : 36,
      }),
      // Full-focus Three Subtle Warning Clues Forensic Ledger SVG
      makeEditorialLayer({
        id: 's17-s4-clues-svg',
        name: 'Three Phishing Warning Clues Ledger',
        kind: 'svg',
        x: Math.round(width / 2),
        y: portrait ? py(584) : py(350),
        width: portrait ? px(616) : px(1120),
        height: portrait ? py(536) : py(298),
        zIndex: 6,
        color: '#f8fafc',
        startMs: 600,
        endMs: s4Dur,
        svgConfig: {
          svgMarkup: buildAct4WarningCluesSvg(layout),
          fit: 'contain',
        },
        tracks: [
          fadeInTrack('s17-s4-svg-op', 600, 1500),
          trackNumber('s17-s4-svg-y', 'y', [
            [600, portrait ? py(604) : py(364), 'ease-out'],
            [1600, portrait ? py(584) : py(350), 'ease-out'],
            [8200, portrait ? py(578) : py(345), 'ease-in-out'],
            [s4Dur, portrait ? py(584) : py(350), 'ease-in-out'],
          ]),
        ],
      }),
      // Animated forensic sweep hairline tracking continuously across the three clues
      makeEditorialLayer({
        id: 's17-s4-sweep',
        name: 'Forensic Clue Calibration Hairline',
        kind: 'path',
        x: Math.round(width / 2),
        y: portrait ? py(884) : py(514),
        width: portrait ? px(560) : px(1060),
        height: 8,
        zIndex: 7,
        color: PALETTE.amber,
        startMs: 3200,
        endMs: s4Dur,
        pathConfig: {
          points: [
            { x: 0, y: 0.5 },
            { x: 1, y: 0.5 },
          ],
          strokeColor: PALETTE.amber,
          strokeWidth: 2.2,
          glow: true,
          arrowHead: false,
        },
        tracks: [
          trackNumber('s17-s4-sw-p', 'pathProgress', [
            [3200, 0, 'ease-out'],
            [7200, 0.38, 'ease-in-out'],
            [11200, 0.76, 'ease-in-out'],
            [14400, 1, 'ease-out'],
          ]),
        ],
      }),
      makeEditorialLayer({
        id: 's17-s4-summary-cue',
        name: 'Forensic Stop Rule Note',
        kind: 'text',
        x: Math.round(width / 2),
        y: portrait ? py(920) : py(540),
        width: portrait ? safeWidth : px(980),
        height: py(30),
        anchorX: 0.5,
        anchorY: 0.5,
        zIndex: 10,
        color: PALETTE.amber,
        startMs: 10200,
        endMs: s4Dur,
        textConfig: {
          content: 'ONE SUSPICIOUS DETAIL IS ENOUGH TO STOP',
          fontFamily: '"IBM Plex Mono", monospace',
          fontSize: fs(16),
          fontWeight: 700,
          align: 'center',
          letterSpacing: 1.7,
          lineHeight: 1.2,
          revealMode: 'none',
        },
        tracks: [fadeInTrack('s17-s4-sc-op', 10200, 11400, 0.94)],
      }),
      ...buildCinematicSubtitleLayers(
        's17-s4',
        [
          { startMs: 250, endMs: 3650, text: 'The warning signs are often small enough to miss at a glance.' },
          { startMs: 3750, endMs: 7400, text: 'Check the sender address: it may come from an unfamiliar domain.' },
          { startMs: 7500, endMs: 11200, text: 'Inspect the web address for subtle spelling swaps or extra words.' },
          { startMs: 11300, endMs: 14800, text: 'Question any threat claiming closure or a failed payment.' },
        ],
        grid,
      ),
    ],
  };

  // ==========================================================================
  // ACT 5 (12.0s) — Safer Verification Habits (Color Shift -> Verified Emerald)
  // ==========================================================================
  const s5Dur = 12000;
  const scene5: MotionScene = {
    id: 's5',
    name: '5. Safer Verification Habits',
    durationMs: s5Dur,
    background: { kind: 'studio-backdrop', color: '#071b1f', secondaryColor: '#040c10', grain: 0.02 },
    effects: { vignette: 0.28, colorGrade: 'cinematic' },
    transition: 'match-dissolve',
    transitionDurationMs: 560,
    camera: makeDriftCamera('s17-s5-cam', s5Dur, { fromZoom: 1.0, toZoom: 1.03 }),
    notes:
      'A safer habit is to pause before tapping. Open the service through its official app or type its known address yourself. Do not rely on a link inside an unexpected warning. Use unique passwords and multi-factor authentication where available.',
    soundCues: [
      { timeMs: 0, label: 'Calm emerald studio ambience', kind: 'ambience' },
      { timeMs: 2400, label: 'Hardware security key reveal', kind: 'whoosh' },
      { timeMs: 6800, label: 'Verified multi-factor chime', kind: 'ping' },
    ],
    layers: [
      ...buildArtPlateBackdropLayers({
        scenePrefix: 's17-s5',
        assetId: 'story17-plate-act5',
        src: PLATE_URLS.act5,
        grid,
        durationMs: s5Dur,
        plateOpacity: 0.84,
        scrimColor: 'rgba(5, 18, 22, 0.58)',
        scaleFrom: 1.02,
        scaleTo: 1.08,
      }),
      buildArchivalFootnoteLayer({
        id: 's17-s5-footnote',
        content: 'VERIFIED HABITS · DIRECT ACCESS · MULTI-FACTOR AUTHENTICATION',
        grid,
        durationMs: s5Dur,
      }),
      ...buildBorderlessActHeader({
        scenePrefix: 's17-s5',
        kicker: '05 / DEFEND YOURSELF',
        title: 'Safer Habits',
        subtitle: 'Replace urgent clicks with direct verification and a second factor.',
        accentColor: PALETTE.emerald,
        grid,
        durationMs: s5Dur,
        x: safeLeft,
        y: portrait ? py(114) : py(104),
        width: portrait ? safeWidth : px(460),
        titleSize: portrait ? 44 : 42,
      }),
      // 3D Hero: Precision Hardware Security Key (FIDO2 / MFA)
      makeEditorialLayer({
        id: 's17-s5-3d-key',
        name: 'Hardware Security Key MFA Hero (3D)',
        kind: 'object-3d',
        x: portrait ? px(360) : px(270),
        y: portrait ? py(464) : py(460),
        width: portrait ? px(304) : px(286),
        height: portrait ? py(204) : py(214),
        zIndex: 6,
        color: PALETTE.emeraldHero,
        startMs: 500,
        endMs: s5Dur,
        threeConfig: {
          primitive: 'security-hardware-key',
          lightingPreset: 'soft-product',
          accentColor: PALETTE.emeraldHero,
          turntable: { axis: 'y', speed: 0.26, easing: 'ease-in-out' },
          animationBehaviors: [{ type: 'rotate', axis: 'y', speed: 0.24 }],
          camera: {
            orbitEnabled: false,
            radius: 4.5,
            elevation: 0.72,
            framingPreset: portrait ? 'portrait' : 'landscape',
          },
        },
        tracks: [
          fadeInTrack('s17-s5-key-op', 500, 1400),
          trackNumber('s17-s5-key-s', 'scaleX', [
            [500, 0.92, 'ease-out'],
            [1800, 1.0, 'ease-out'],
            [7200, 1.05, 'ease-in-out'],
            [s5Dur, 1.0, 'ease-in-out'],
          ]),
        ],
      }),
      // Bespoke Three Layered Defense Habits SVG
      makeEditorialLayer({
        id: 's17-s5-habits-svg',
        name: 'Three Layered Verification Habits',
        kind: 'svg',
        x: portrait ? px(360) : px(890),
        y: portrait ? py(768) : py(318),
        width: portrait ? px(590) : px(636),
        height: portrait ? py(352) : py(344),
        zIndex: 6,
        color: '#f8fafc',
        startMs: 1100,
        endMs: s5Dur,
        svgConfig: {
          svgMarkup: buildAct5DefenseLayersSvg(layout),
          fit: 'contain',
        },
        tracks: [
          fadeInTrack('s17-s5-svg-op', 1100, 2000),
          trackNumber('s17-s5-svg-y', 'y', [
            [1100, portrait ? py(788) : py(336), 'ease-out'],
            [2100, portrait ? py(768) : py(318), 'ease-out'],
            [7600, portrait ? py(762) : py(312), 'ease-in-out'],
            [s5Dur, portrait ? py(768) : py(318), 'ease-in-out'],
          ]),
        ],
      }),
      // Animated verified emerald hairline spanning beats 2 -> 3
      makeEditorialLayer({
        id: 's17-s5-rule',
        name: 'Verified Defense Hairline',
        kind: 'path',
        x: portrait ? px(360) : px(890),
        y: portrait ? py(968) : py(512),
        width: portrait ? px(540) : px(590),
        height: 8,
        zIndex: 7,
        color: PALETTE.emerald,
        startMs: 4200,
        endMs: s5Dur,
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
          trackNumber('s17-s5-r-p', 'pathProgress', [
            [4200, 0, 'ease-out'],
            [8200, 0.65, 'ease-in-out'],
            [11400, 1, 'ease-out'],
          ]),
        ],
      }),
      makeEditorialLayer({
        id: 's17-s5-cue',
        name: 'MFA Verification Callout',
        kind: 'text',
        x: portrait ? px(360) : px(890),
        y: portrait ? py(998) : py(540),
        width: portrait ? px(560) : px(590),
        height: py(30),
        anchorX: 0.5,
        anchorY: 0.5,
        zIndex: 10,
        color: PALETTE.emerald,
        startMs: 7800,
        endMs: s5Dur,
        textConfig: {
          content: 'DIRECT ACCESS  ·  UNIQUE PASSWORDS  ·  MFA',
          fontFamily: '"IBM Plex Mono", monospace',
          fontSize: fs(16),
          fontWeight: 700,
          align: 'center',
          letterSpacing: 1.6,
          lineHeight: 1.2,
          revealMode: 'none',
        },
        tracks: [fadeInTrack('s17-s5-c-op', 7800, 8800, 0.94)],
      }),
      ...buildCinematicSubtitleLayers(
        's17-s5',
        [
          { startMs: 250, endMs: 4000, text: 'A safer habit is to pause before tapping any unexpected warning.' },
          { startMs: 4100, endMs: 7900, text: 'Open the official app directly or type its known address yourself.' },
          { startMs: 8000, endMs: 11800, text: 'Use unique passwords and multi-factor authentication wherever available.' },
        ],
        grid,
      ),
    ],
  };

  // ==========================================================================
  // ACT 6 (11.0s) — If You Already Typed It
  // ==========================================================================
  const s6Dur = 11000;
  const scene6: MotionScene = {
    id: 's6',
    name: '6. If You Already Typed It',
    durationMs: s6Dur,
    background: { kind: 'studio-backdrop', color: '#071625', secondaryColor: '#040912', grain: 0.02 },
    effects: { vignette: 0.28, colorGrade: 'cinematic' },
    transition: 'fade',
    transitionDurationMs: 520,
    camera: makeDriftCamera('s17-s6-cam', s6Dur, { fromZoom: 1.0, toZoom: 1.028 }),
    notes:
      'If you have already entered your password on a suspicious page, change it through the real service and review your account security.',
    soundCues: [
      { timeMs: 0, label: 'Calm structured recovery ambience', kind: 'ambience' },
      { timeMs: 2800, label: 'Password reset action beat', kind: 'click' },
      { timeMs: 6800, label: 'Security review confirmation chime', kind: 'ping' },
    ],
    layers: [
      buildAtmosphericDepthLayer({
        scenePrefix: 's17-s6',
        grid,
        durationMs: s6Dur,
        color: '#7dd3fc',
        opacity: 0.2,
      }),
      buildArchivalFootnoteLayer({
        id: 's17-s6-footnote',
        content: 'INCIDENT RECOVERY · ACT CALMLY · USE OFFICIAL CHANNELS',
        grid,
        durationMs: s6Dur,
      }),
      ...buildBorderlessActHeader({
        scenePrefix: 's17-s6',
        kicker: '06 / RECOVERY STEPS',
        title: 'If You Already Typed It',
        subtitle: 'Act quickly through the genuine app to lock down your account.',
        accentColor: PALETTE.sky,
        grid,
        durationMs: s6Dur,
        x: safeLeft,
        y: portrait ? py(114) : py(104),
        width: portrait ? safeWidth : px(460),
        titleSize: portrait ? 42 : 40,
      }),
      // Continuity 3D Hero: Hardware Security Key (Sky-Emerald rim)
      makeEditorialLayer({
        id: 's17-s6-3d-key',
        name: 'Recovery MFA Hardware Key (3D)',
        kind: 'object-3d',
        x: portrait ? px(360) : px(270),
        y: portrait ? py(464) : py(460),
        width: portrait ? px(304) : px(286),
        height: portrait ? py(204) : py(214),
        zIndex: 6,
        color: PALETTE.sky,
        startMs: 500,
        endMs: s6Dur,
        threeConfig: {
          primitive: 'security-hardware-key',
          lightingPreset: 'cool-tech',
          accentColor: PALETTE.sky,
          turntable: { axis: 'y', speed: 0.24, easing: 'ease-in-out' },
          animationBehaviors: [{ type: 'rotate', axis: 'y', speed: 0.22 }],
          camera: {
            orbitEnabled: false,
            radius: 4.5,
            elevation: 0.72,
            framingPreset: portrait ? 'portrait' : 'landscape',
          },
        },
        tracks: [
          fadeInTrack('s17-s6-key-op', 500, 1400),
          trackNumber('s17-s6-key-s', 'scaleX', [
            [500, 0.92, 'ease-out'],
            [1700, 1.0, 'ease-out'],
            [6800, 1.05, 'ease-in-out'],
            [s6Dur, 1.0, 'ease-in-out'],
          ]),
        ],
      }),
      // Bespoke Two-Step Recovery Protocol SVG
      makeEditorialLayer({
        id: 's17-s6-recovery-svg',
        name: 'Two-Step Account Recovery Protocol',
        kind: 'svg',
        x: portrait ? px(360) : px(890),
        y: portrait ? py(768) : py(318),
        width: portrait ? px(590) : px(636),
        height: portrait ? py(342) : py(340),
        zIndex: 6,
        color: '#f8fafc',
        startMs: 900,
        endMs: s6Dur,
        svgConfig: {
          svgMarkup: buildAct6RecoveryProtocolSvg(layout),
          fit: 'contain',
        },
        tracks: [
          fadeInTrack('s17-s6-svg-op', 900, 1800),
          trackNumber('s17-s6-svg-y', 'y', [
            [900, portrait ? py(788) : py(336), 'ease-out'],
            [1900, portrait ? py(768) : py(318), 'ease-out'],
            [7000, portrait ? py(762) : py(312), 'ease-in-out'],
            [s6Dur, portrait ? py(768) : py(318), 'ease-in-out'],
          ]),
        ],
      }),
      // Animated recovery verification hairline progressing across beats 2 -> 3
      makeEditorialLayer({
        id: 's17-s6-rule',
        name: 'Recovery Continuity Hairline',
        kind: 'path',
        x: portrait ? px(360) : px(890),
        y: portrait ? py(966) : py(512),
        width: portrait ? px(540) : px(590),
        height: 8,
        zIndex: 7,
        color: PALETTE.sky,
        startMs: 3800,
        endMs: s6Dur,
        pathConfig: {
          points: [
            { x: 0, y: 0.5 },
            { x: 1, y: 0.5 },
          ],
          strokeColor: PALETTE.sky,
          strokeWidth: 2.2,
          glow: true,
          arrowHead: true,
        },
        tracks: [
          trackNumber('s17-s6-r-p', 'pathProgress', [
            [3800, 0, 'ease-out'],
            [7400, 0.65, 'ease-in-out'],
            [10400, 1, 'ease-out'],
          ]),
        ],
      }),
      makeEditorialLayer({
        id: 's17-s6-cue',
        name: 'Recovery Confirmation Cue',
        kind: 'text',
        x: portrait ? px(360) : px(890),
        y: portrait ? py(996) : py(540),
        width: portrait ? px(560) : px(590),
        height: py(30),
        anchorX: 0.5,
        anchorY: 0.5,
        zIndex: 10,
        color: PALETTE.sky,
        startMs: 6800,
        endMs: s6Dur,
        textConfig: {
          content: 'RESET PASSWORD  ·  REVOKE SESSIONS  ·  ENABLE MFA',
          fontFamily: '"IBM Plex Mono", monospace',
          fontSize: fs(16),
          fontWeight: 700,
          align: 'center',
          letterSpacing: 1.5,
          lineHeight: 1.2,
          revealMode: 'none',
        },
        tracks: [fadeInTrack('s17-s6-c-op', 6800, 7800, 0.94)],
      }),
      ...buildCinematicSubtitleLayers(
        's17-s6',
        [
          { startMs: 250, endMs: 3650, text: 'If you already entered your password on a suspicious page, stay calm.' },
          { startMs: 3750, endMs: 7300, text: 'Change your password immediately through the real official service.' },
          { startMs: 7400, endMs: 10800, text: 'Then review active sign-in sessions and turn on multi-factor security.' },
        ],
        grid,
      ),
    ],
  };

  // ==========================================================================
  // ACT 7 (12.0s) — You Are Allowed to Slow Down (Obsidian Museum Finale)
  // ==========================================================================
  const s7Dur = 12000;
  const scene7: MotionScene = {
    id: 's7',
    name: '7. You Are Allowed to Slow Down',
    durationMs: s7Dur,
    background: { kind: 'noir-stage', color: '#04080e', secondaryColor: '#071d1d', grain: 0.025 },
    effects: { vignette: 0.36, colorGrade: 'cinematic' },
    transition: 'fade',
    transitionDurationMs: 620,
    camera: makeDriftCamera('s17-s7-cam', s7Dur, { fromZoom: 1.03, toZoom: 1.0 }),
    notes: 'Urgency is a tool. You are allowed to slow down.',
    soundCues: [
      { timeMs: 0, label: 'Quiet verified obsidian studio swell', kind: 'ambience' },
      { timeMs: 3600, label: 'Steady emerald lock verification chime', kind: 'ping' },
      { timeMs: 6800, label: 'Understated documentary closing resolve', kind: 'ambience' },
    ],
    layers: [
      buildAtmosphericDepthLayer({
        scenePrefix: 's17-s7',
        grid,
        durationMs: s7Dur,
        color: '#6ee7b7',
        opacity: 0.18,
      }),
      buildArchivalFootnoteLayer({
        id: 's17-s7-footnote',
        content: 'DIGITAL LITERACY · PAUSE · VERIFY DIRECTLY',
        grid,
        durationMs: s7Dur,
      }),
      // PHASE A (0s -> 6.4s): Architectural Vault Lock resolved in calm verified emerald
      makeEditorialLayer({
        id: 's17-s7-3d-lock-verified',
        name: 'Verified Emerald Credential Vault (3D)',
        kind: 'object-3d',
        x: Math.round(width / 2),
        y: portrait ? py(500) : py(286),
        width: portrait ? px(440) : px(460),
        height: portrait ? py(360) : py(330),
        zIndex: 6,
        color: PALETTE.emeraldHero,
        startMs: 0,
        endMs: 6400,
        threeConfig: {
          primitive: 'credential-vault-lock',
          lightingPreset: 'soft-product',
          accentColor: PALETTE.emeraldHero,
          turntable: { axis: 'y', speed: 0.22, easing: 'ease-in-out' },
          animationBehaviors: [{ type: 'rotate', axis: 'y', speed: 0.2 }],
          camera: {
            orbitEnabled: false,
            radius: 4.5,
            elevation: 0.65,
            framingPreset: portrait ? 'portrait' : 'landscape',
          },
        },
        tracks: [
          fadeInOutTrack('s17-s7-lk-op', 0, 950, 5400, 6350, 1),
        ],
      }),
      makeEditorialLayer({
        id: 's17-s7-verified-label',
        name: 'Verified Control Banner',
        kind: 'text',
        x: Math.round(width / 2),
        y: portrait ? py(736) : py(496),
        width: portrait ? safeWidth : px(940),
        height: py(42),
        anchorX: 0.5,
        anchorY: 0.5,
        zIndex: 10,
        color: PALETTE.emerald,
        startMs: 900,
        endMs: 6300,
        textConfig: {
          content: 'CALM VERIFICATION DEFEATS MANUFACTURED URGENCY',
          fontFamily: '"IBM Plex Mono", monospace',
          fontSize: fs(portrait ? 20 : 20),
          fontWeight: 700,
          align: 'center',
          letterSpacing: 1.6,
          lineHeight: 1.25,
          revealMode: 'none',
        },
        tracks: [fadeInOutTrack('s17-s7-vl-op', 900, 1700, 5300, 6250, 0.94)],
      }),
      makeEditorialLayer({
        id: 's17-s7-phase-rule',
        name: 'Verified Emerald Horizon Hairline',
        kind: 'path',
        x: Math.round(width / 2),
        y: portrait ? py(788) : py(540),
        width: portrait ? px(560) : px(920),
        height: 8,
        zIndex: 8,
        color: PALETTE.emeraldHero,
        startMs: 1400,
        endMs: 6300,
        pathConfig: {
          points: [
            { x: 0, y: 0.5 },
            { x: 1, y: 0.5 },
          ],
          strokeColor: PALETTE.emeraldHero,
          strokeWidth: 2,
          glow: true,
          arrowHead: false,
        },
        tracks: [
          trackNumber('s17-s7-pr-p', 'pathProgress', [
            [1400, 0, 'ease-out'],
            [3800, 1, 'ease-out'],
          ]),
          fadeInOutTrack('s17-s7-pr-op', 1400, 1900, 5300, 6250, 0.9),
        ],
      }),

      // PHASE B (6.6s -> 12.0s): Stark Museum-Grade Closing Title Frame
      makeEditorialLayer({
        id: 's17-s7-final-eyebrow',
        name: 'Closing Principle Eyebrow',
        kind: 'text',
        x: Math.round(width / 2),
        y: portrait ? py(426) : py(224),
        width: portrait ? safeWidth : px(920),
        height: py(34),
        anchorX: 0.5,
        anchorY: 0.5,
        zIndex: 10,
        color: PALETTE.emerald,
        startMs: 6600,
        endMs: s7Dur,
        textConfig: {
          content: 'CYBERSECURITY · THE GOLDEN HABIT',
          fontFamily: '"IBM Plex Mono", monospace',
          fontSize: fs(portrait ? 18 : 18),
          fontWeight: 700,
          align: 'center',
          letterSpacing: 2.2,
          lineHeight: 1.2,
          revealMode: 'none',
        },
        tracks: [fadeInTrack('s17-s7-fe-op', 6600, 7400)],
      }),
      makeEditorialLayer({
        id: 's17-s7-final-title',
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
        startMs: 6900,
        endMs: s7Dur,
        textConfig: {
          content: 'Urgency is a tool.\nYou are allowed to slow down.',
          fontFamily: '"Playfair Display", Georgia, serif',
          fontSize: fs(portrait ? 44 : 48),
          fontWeight: 700,
          align: 'center',
          letterSpacing: -0.5,
          lineHeight: 1.18,
          revealMode: 'none',
        },
        tracks: [
          fadeInTrack('s17-s7-ft-op', 6900, 7900),
          trackNumber('s17-s7-ft-y', 'y', [
            [6900, portrait ? py(580) : py(354), 'ease-out'],
            [8100, portrait ? py(562) : py(336), 'ease-out'],
          ]),
        ],
      }),
      makeEditorialLayer({
        id: 's17-s7-final-rule',
        name: 'Closing Thesis Hairline',
        kind: 'path',
        x: Math.round(width / 2),
        y: portrait ? py(682) : py(448),
        width: portrait ? px(420) : px(840),
        height: 8,
        zIndex: 10,
        color: PALETTE.emeraldHero,
        startMs: 7400,
        endMs: s7Dur,
        pathConfig: {
          points: [
            { x: 0, y: 0.5 },
            { x: 1, y: 0.5 },
          ],
          strokeColor: PALETTE.emeraldHero,
          strokeWidth: 2.5,
          glow: true,
          arrowHead: false,
        },
        tracks: [
          trackNumber('s17-s7-fr-p', 'pathProgress', [
            [7400, 0, 'ease-out'],
            [11200, 1, 'ease-out'],
          ]),
        ],
      }),
      ...buildCinematicSubtitleLayers(
        's17-s7',
        [
          { startMs: 300, endMs: 5200, text: 'Every phishing alert depends on pushing you to rush.' },
          { startMs: 5300, endMs: 11700, text: 'Urgency is a tool. You are allowed to slow down.' },
        ],
        grid,
      ),
    ],
  };

  return [scene1, scene2, scene3, scene4, scene5, scene6, scene7];
}

export function createPhishingFlagshipProject(
  options: FlagshipShowcaseBuildOptions = {},
): MotionProject {
  const aspectRatio = options.aspectRatio === '9:16' ? '9:16' : '16:9';
  const width = options.width ?? (aspectRatio === '9:16' ? 720 : 1280);
  const height = options.height ?? (aspectRatio === '9:16' ? 1280 : 720);
  const fps = (options.fps === 24 || options.fps === 30 || options.fps === 60 ? options.fps : 30) as 24 | 30 | 60;
  const now = new Date().toISOString();

  const landscapeScenes = buildStory17ScenesForDimensions(1280, 720);
  const portraitScenes = buildStory17ScenesForDimensions(720, 1280);
  const activeScenes =
    aspectRatio === '9:16' && width === 720 && height === 1280
      ? portraitScenes
      : aspectRatio === '16:9' && width === 1280 && height === 720
        ? landscapeScenes
        : buildStory17ScenesForDimensions(width, height);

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
    id: options.projectId || `story-17-phishing-${aspectRatio.replace(':', 'x')}`,
    title: 'How Does a Fake Message Steal a Password?',
    schemaVersion: 1,
    createdAt: now,
    updatedAt: now,
    revision: 1,
    templateId: STORY_17_ID,
    aspectRatio,
    width,
    height,
    fps,
    assets: STORY_17_STATIC_ASSETS.map(asset => ({ ...asset })),
    scenes: activeScenes,
    audioTracks: [],
    aspectVariants: {
      '16:9': { width: aspectRatio === '16:9' ? width : 1280, height: aspectRatio === '16:9' ? height : 720, scenes: landscapeScenes },
      '9:16': { width: aspectRatio === '9:16' ? width : 720, height: aspectRatio === '9:16' ? height : 1280, scenes: portraitScenes },
    },
    aiMeta: {
      prompt: 'How Does a Fake Message Steal a Password?',
      modelUsed: 'flagship-showcase-director',
      sourceStoryId: STORY_17_ID,
      primaryStyleId: 'atmospheric-documentary',
      styleName: 'Prestige Noir Cybersecurity Documentary',
      language: 'English',
      narrationScript: narrationSegments.map(segment => segment.text).join(' '),
      narrationSegments,
      sourceAccuracyNote:
        'Cybersecurity awareness visual using strictly fictional account alerts (Northstar Mail / account.example.test vs acc0unt-alert.example.invalid). Does not impersonate real brands or show actionable attack steps.',
      productionBible: {
        palette: ['#09090b', '#141b29', '#ef4444', '#f59e0b', '#10b981', '#f8fafc'],
        lighting: 'Noir spotlighting with sharp crimson-amber urgency transitioning to calm verified emerald daylight.',
        cameraMotif: 'Measured editorial push-ins onto subtle spelling differences and hardware security details.',
        characters: [],
      },
    },
  };
}

export const STORY_17_FLAGSHIP_DIRECTOR: FlagshipShowcaseDirector = {
  storyId: STORY_17_ID,
  meta: {
    storyId: STORY_17_ID,
    showcaseId: 'showcase-fake-message-password',
    eyebrow: 'NOIR CYBERSECURITY DOCUMENTARY · PRODUCTION READY',
    title: 'How Does a Fake Message Steal a Password?',
    summary:
      'Seven-act prestige noir explainer dissecting how phishing turns urgency into credential theft—pairing bespoke studio art plates, 3D PBR cybersecurity props (architectural vault lock and FIDO2 hardware security key), forensic URL diff diagrams, and calm verification habits.',
    visualStyle: 'Prestige Noir + 3D PBR',
    formatLabel: '16:9 / 9:16',
    capabilities: [
      'Bespoke 3D vault & MFA key',
      'Curated noir art plates',
      'Forensic URL diff SVGs',
      'Borderless typography',
      'Crimson → emerald arc',
      'Native 16:9 & 9:16',
    ],
    thumbnailUrl: PLATE_URLS.gallery,
    previewTimeMs: 16500,
    supportsPortraitVariant: true,
  },
  buildProject: createPhishingFlagshipProject,
};

registerFlagshipShowcaseDirector(STORY_17_FLAGSHIP_DIRECTOR);
