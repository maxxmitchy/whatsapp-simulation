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
  buildAct1BarcodeSpecimenSvg,
  buildAct2LookupPipelineSvg,
  buildAct3ProductRecordSvg,
  buildAct4DownstreamRippleSvg,
  buildAct5DataHygieneSvg,
  buildAct6ConnectedRetailSvg,
  type BarcodeSchematicLayout,
} from './story18BarcodeSchematics';
import type { MotionProject, MotionScene } from './motionTypes';

export const STORY_18_ID = 'story-18-what-happens-barcode-scanned';

const PLATE_URLS = {
  act1: '/assets/motion/showcases/story-18/act1-checkout-laser.jpg',
  act3: '/assets/motion/showcases/story-18/act3-server-ledger.jpg',
  act5: '/assets/motion/showcases/story-18/act5-warehouse-shelves.jpg',
  act6: '/assets/motion/showcases/story-18/act6-connected-retail.jpg',
  gallery: '/assets/motion/showcases/story-18/gallery-keyart.jpg',
} as const;

const STORY_18_STATIC_ASSETS = [
  createStaticImageAsset('story18-plate-act1', 'Act 1 Checkout Optical Laser Plate', PLATE_URLS.act1, 670_000),
  createStaticImageAsset('story18-plate-act3', 'Act 3 Server Database Strata Plate', PLATE_URLS.act3, 648_000),
  createStaticImageAsset('story18-plate-act5', 'Act 5 Architectural Stock Shelving Plate', PLATE_URLS.act5, 735_000),
  createStaticImageAsset('story18-plate-act6', 'Act 6 Connected Optical Conduits Plate', PLATE_URLS.act6, 657_000),
];

const PALETTE = {
  laser: '#f43f5e',
  laserSoft: '#fb7185',
  cyan: '#38bdf8',
  cyanHero: '#06b6d4',
  emerald: '#34d399',
  emeraldHero: '#10b981',
  amber: '#fbbf24',
  inkLight: '#f8fafc',
} as const;

function buildStory18ScenesForDimensions(width: number, height: number): MotionScene[] {
  const grid = createEditorialGrid(width, height);
  const { portrait, px, py, fs, safeLeft, safeWidth } = grid;
  const layout: BarcodeSchematicLayout = portrait ? 'portrait' : 'landscape';

  // ==========================================================================
  // ACT 1 (13.0s) — One Quick Beep at Checkout
  // ==========================================================================
  const s1Dur = 13000;
  const scene1: MotionScene = {
    id: 's1',
    name: '1. One Quick Beep at Checkout',
    durationMs: s1Dur,
    background: { kind: 'noir-stage', color: '#090d16', secondaryColor: '#160d18', grain: 0.025 },
    effects: { vignette: 0.34, colorGrade: 'cinematic' },
    transition: 'fade',
    transitionDurationMs: 500,
    camera: makeDriftCamera('s18-s1-cam', s1Dur, { fromZoom: 1.0, toZoom: 1.035 }),
    notes:
      'A cashier moves a product across a scanner. Beep. The item appears on the screen, the price is added, and the checkout moves on. It looks like the barcode contains the product’s entire story. Usually, it does not.',
    soundCues: [
      { timeMs: 0, label: 'Quiet checkout studio room tone', kind: 'ambience' },
      { timeMs: 1100, label: 'Crisp iconic checkout scanner beep', kind: 'ping' },
      { timeMs: 6200, label: 'Optical laser decode tick', kind: 'click' },
      { timeMs: 9800, label: 'Clean transition whoosh', kind: 'whoosh' },
    ],
    layers: [
      ...buildArtPlateBackdropLayers({
        scenePrefix: 's18-s1',
        assetId: 'story18-plate-act1',
        src: PLATE_URLS.act1,
        grid,
        durationMs: s1Dur,
        plateOpacity: 0.86,
        scrimColor: 'rgba(7, 10, 18, 0.58)',
        scaleFrom: 1.02,
        scaleTo: 1.09,
      }),
      buildArchivalFootnoteLayer({
        id: 's18-s1-footnote',
        content: 'RETAIL SYSTEMS EXPLAINER · GTIN-13 OPTICAL IDENTIFIER',
        grid,
        durationMs: s1Dur,
      }),
      ...buildBorderlessActHeader({
        scenePrefix: 's18-s1',
        kicker: '01 / THE CHECKOUT BEEP',
        title: 'One Quick Beep',
        subtitle: 'It looks like the barcode stores the whole product story. Usually, it does not.',
        accentColor: PALETTE.laserSoft,
        grid,
        durationMs: s1Dur,
        x: safeLeft,
        y: portrait ? py(116) : py(104),
        width: portrait ? safeWidth : px(460),
        titleSize: portrait ? 44 : 42,
      }),
      makeEditorialLayer({
        id: 's18-s1-barcode-svg',
        name: 'GTIN-13 Optical Barcode Specimen',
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
          svgMarkup: buildAct1BarcodeSpecimenSvg(layout),
          fit: 'contain',
        },
        tracks: [
          fadeInTrack('s18-s1-svg-op', 700, 1600),
          trackNumber('s18-s1-svg-y', 'y', [
            [700, portrait ? py(558) : py(334), 'ease-out'],
            [1700, portrait ? py(536) : py(314), 'ease-out'],
            [7200, portrait ? py(530) : py(308), 'ease-in-out'],
            [s1Dur, portrait ? py(536) : py(314), 'ease-in-out'],
          ]),
        ],
      }),
      makeEditorialLayer({
        id: 's18-s1-3d-scanner',
        name: 'Optical Barcode Scanner (3D)',
        kind: 'object-3d',
        x: portrait ? px(360) : px(270),
        y: portrait ? py(914) : py(460),
        width: portrait ? px(264) : px(268),
        height: portrait ? py(206) : py(214),
        zIndex: 6,
        color: PALETTE.laser,
        startMs: 2800,
        endMs: s1Dur,
        threeConfig: {
          primitive: 'optical-barcode-scanner',
          lightingPreset: 'cool-tech',
          accentColor: PALETTE.laser,
          turntable: { axis: 'y', speed: 0.22, easing: 'ease-in-out' },
          animationBehaviors: [{ type: 'rotate', axis: 'y', speed: 0.2 }],
          camera: {
            orbitEnabled: false,
            radius: 4.9,
            elevation: 0.72,
            framingPreset: portrait ? 'portrait' : 'landscape',
          },
        },
        tracks: [
          fadeInTrack('s18-s1-sc-op', 2800, 3800),
          trackNumber('s18-s1-sc-s', 'scaleX', [
            [2800, 0.92, 'ease-out'],
            [4200, 1.0, 'ease-out'],
            [8800, 1.04, 'ease-in-out'],
            [s1Dur, 1.0, 'ease-in-out'],
          ]),
        ],
      }),
      makeEditorialLayer({
        id: 's18-s1-sweep',
        name: 'Optical Laser Calibration Hairline',
        kind: 'path',
        x: portrait ? px(360) : px(890),
        y: portrait ? py(734) : py(512),
        width: portrait ? px(540) : px(590),
        height: 8,
        zIndex: 7,
        color: PALETTE.laser,
        startMs: 5600,
        endMs: s1Dur,
        pathConfig: {
          points: [
            { x: 0, y: 0.5 },
            { x: 1, y: 0.5 },
          ],
          strokeColor: PALETTE.laser,
          strokeWidth: 2,
          glow: true,
          arrowHead: false,
        },
        tracks: [
          trackNumber('s18-s1-sw-p', 'pathProgress', [
            [5600, 0, 'ease-out'],
            [9200, 0.65, 'ease-in-out'],
            [12400, 1, 'ease-out'],
          ]),
        ],
      }),
      makeEditorialLayer({
        id: 's18-s1-cue',
        name: 'Act 1 Identifier Thesis Note',
        kind: 'text',
        x: portrait ? px(360) : px(890),
        y: portrait ? py(762) : py(538),
        width: portrait ? px(560) : px(590),
        height: py(30),
        anchorX: 0.5,
        anchorY: 0.5,
        zIndex: 10,
        color: PALETTE.laserSoft,
        startMs: 8800,
        endMs: s1Dur,
        textConfig: {
          content: 'BARCODE = POINTER  ·  PRICE LIVES IN THE DATABASE',
          fontFamily: '"IBM Plex Mono", monospace',
          fontSize: fs(16),
          fontWeight: 700,
          align: 'center',
          letterSpacing: 1.5,
          lineHeight: 1.2,
          revealMode: 'none',
        },
        tracks: [fadeInTrack('s18-s1-cue-op', 8800, 9800, 0.94)],
      }),
      ...buildCinematicSubtitleLayers(
        's18-s1',
        [
          { startMs: 250, endMs: 3200, text: 'A cashier glides a product across the scanner window. Beep.' },
          { startMs: 3300, endMs: 6500, text: 'The item appears on screen, the price is added, and checkout moves on.' },
          { startMs: 6600, endMs: 9700, text: 'It looks like those black stripes store the entire product story.' },
          { startMs: 9800, endMs: 12800, text: 'In almost every store, the barcode itself holds no price at all.' },
        ],
        grid,
      ),
    ],
  };

  // ==========================================================================
  // ACT 2 (14.0s) — Pattern -> Number -> Database Lookup
  // ==========================================================================
  const s2Dur = 14000;
  const scene2: MotionScene = {
    id: 's2',
    name: '2. Pattern → Number → Database Lookup',
    durationMs: s2Dur,
    background: { kind: 'studio-backdrop', color: '#081222', secondaryColor: '#040812', grain: 0.02 },
    effects: { vignette: 0.28, colorGrade: 'cinematic' },
    transition: 'match-dissolve',
    transitionDurationMs: 500,
    camera: makeDriftCamera('s18-s2-cam', s2Dur, { fromZoom: 1.0, toZoom: 1.03 }),
    notes:
      'A barcode is typically an identifier. The scanner reads the pattern and converts it into a number or code. The checkout system uses that identifier to look up a product record in a database.',
    soundCues: [
      { timeMs: 0, label: 'Clean technical studio ambience', kind: 'ambience' },
      { timeMs: 3400, label: 'Optical digit decode click', kind: 'click' },
      { timeMs: 7400, label: 'Database match ping', kind: 'ping' },
    ],
    layers: [
      buildAtmosphericDepthLayer({
        scenePrefix: 's18-s2',
        grid,
        durationMs: s2Dur,
        color: '#38bdf8',
        opacity: 0.18,
      }),
      buildArchivalFootnoteLayer({
        id: 's18-s2-footnote',
        content: 'IDENTIFIER PIPELINE · PHOTODIODE → CHECKSUM → CATALOG QUERY',
        grid,
        durationMs: s2Dur,
      }),
      ...buildBorderlessActHeader({
        scenePrefix: 's18-s2',
        kicker: '02 / DECODING THE SIGNAL',
        title: 'Pattern to Database Lookup',
        accentColor: PALETTE.cyan,
        grid,
        durationMs: s2Dur,
        x: safeLeft,
        y: portrait ? py(104) : py(72),
        width: portrait ? safeWidth : px(780),
        titleSize: portrait ? 40 : 36,
      }),
      makeEditorialLayer({
        id: 's18-s2-pipeline-svg',
        name: 'Three-Stage Barcode Lookup Pipeline',
        kind: 'svg',
        x: Math.round(width / 2),
        y: portrait ? py(596) : py(350),
        width: portrait ? px(620) : px(1140),
        height: portrait ? py(640) : py(298),
        zIndex: 6,
        color: '#f8fafc',
        startMs: 500,
        endMs: s2Dur,
        svgConfig: {
          svgMarkup: buildAct2LookupPipelineSvg(layout),
          fit: 'contain',
        },
        tracks: [
          fadeInTrack('s18-s2-svg-op', 500, 1400),
          trackNumber('s18-s2-svg-y', 'y', [
            [500, portrait ? py(616) : py(364), 'ease-out'],
            [1500, portrait ? py(596) : py(350), 'ease-out'],
            [7500, portrait ? py(590) : py(345), 'ease-in-out'],
            [s2Dur, portrait ? py(596) : py(350), 'ease-in-out'],
          ]),
        ],
      }),
      makeEditorialLayer({
        id: 's18-s2-scan-line',
        name: 'Pipeline Flow Progression Hairline',
        kind: 'path',
        x: Math.round(width / 2),
        y: portrait ? py(952) : py(514),
        width: portrait ? px(560) : px(1080),
        height: 8,
        zIndex: 7,
        color: PALETTE.cyan,
        startMs: 3600,
        endMs: s2Dur,
        pathConfig: {
          points: [
            { x: 0, y: 0.5 },
            { x: 1, y: 0.5 },
          ],
          strokeColor: PALETTE.cyan,
          strokeWidth: 2.2,
          glow: true,
          arrowHead: true,
        },
        tracks: [
          trackNumber('s18-s2-sc-p', 'pathProgress', [
            [3600, 0, 'ease-out'],
            [8000, 0.58, 'ease-in-out'],
            [13200, 1, 'ease-out'],
          ]),
        ],
      }),
      makeEditorialLayer({
        id: 's18-s2-verdict',
        name: 'Lookup Speed Readout',
        kind: 'text',
        x: Math.round(width / 2),
        y: portrait ? py(988) : py(540),
        width: portrait ? safeWidth : px(980),
        height: py(30),
        anchorX: 0.5,
        anchorY: 0.5,
        zIndex: 10,
        color: PALETTE.cyan,
        startMs: 7600,
        endMs: s2Dur,
        textConfig: {
          content: 'DARK & LIGHT WIDTHS  →  13 DIGITS  →  LIVE CATALOG LOOKUP',
          fontFamily: '"IBM Plex Mono", monospace',
          fontSize: fs(16),
          fontWeight: 700,
          align: 'center',
          letterSpacing: 1.5,
          lineHeight: 1.2,
          revealMode: 'none',
        },
        tracks: [fadeInTrack('s18-s2-vd-op', 7600, 8600, 0.94)],
      }),
      ...buildCinematicSubtitleLayers(
        's18-s2',
        [
          { startMs: 250, endMs: 3600, text: 'A barcode is an identifier made of carefully measured light and dark bars.' },
          { startMs: 3700, endMs: 7300, text: 'The scanner reads reflected light and converts that pattern into a number.' },
          { startMs: 7400, endMs: 10600, text: 'Then the checkout till sends that identifier straight to the store database.' },
          { startMs: 10700, endMs: 13800, text: 'Within milliseconds, the matching product record returns to the screen.' },
        ],
        grid,
      ),
    ],
  };

  // ==========================================================================
  // ACT 3 (14.0s) — Inside the Product Record
  // ==========================================================================
  const s3Dur = 14000;
  const scene3: MotionScene = {
    id: 's3',
    name: '3. Inside the Product Record',
    durationMs: s3Dur,
    background: { kind: 'noir-stage', color: '#07111d', secondaryColor: '#0c1f2e', grain: 0.025 },
    effects: { vignette: 0.32, colorGrade: 'cinematic' },
    transition: 'fade',
    transitionDurationMs: 500,
    camera: makeDriftCamera('s18-s3-cam', s3Dur, { fromZoom: 1.0, toZoom: 1.032 }),
    notes:
      'That record can contain the product name, description, price, tax category, and other information the retailer needs. The checkout then adds the item to the transaction.',
    soundCues: [
      { timeMs: 0, label: 'Quiet server room optical ambience', kind: 'ambience' },
      { timeMs: 3600, label: 'Database field reveal click', kind: 'click' },
      { timeMs: 8400, label: 'Till basket confirmation chime', kind: 'ping' },
    ],
    layers: [
      ...buildArtPlateBackdropLayers({
        scenePrefix: 's18-s3',
        assetId: 'story18-plate-act3',
        src: PLATE_URLS.act3,
        grid,
        durationMs: s3Dur,
        plateOpacity: 0.84,
        scrimColor: 'rgba(6, 14, 24, 0.58)',
        scaleFrom: 1.02,
        scaleTo: 1.09,
      }),
      buildArchivalFootnoteLayer({
        id: 's18-s3-footnote',
        content: 'RETAIL CATALOG RECORD · PRICE · TAX RULE · STOCK LINK',
        grid,
        durationMs: s3Dur,
      }),
      ...buildBorderlessActHeader({
        scenePrefix: 's18-s3',
        kicker: '03 / DATABASE FIELDS',
        title: 'Inside the Record',
        subtitle: 'Name, price, tax rules, and inventory links live centrally—not on the package.',
        accentColor: PALETTE.cyan,
        grid,
        durationMs: s3Dur,
        x: safeLeft,
        y: portrait ? py(114) : py(104),
        width: portrait ? safeWidth : px(460),
        titleSize: portrait ? 44 : 42,
      }),
      makeEditorialLayer({
        id: 's18-s3-record-svg',
        name: 'Retail Database Product Record Strata',
        kind: 'svg',
        x: portrait ? px(360) : px(890),
        y: portrait ? py(536) : py(316),
        width: portrait ? px(590) : px(636),
        height: portrait ? py(350) : py(346),
        zIndex: 6,
        color: '#f8fafc',
        startMs: 900,
        endMs: s3Dur,
        svgConfig: {
          svgMarkup: buildAct3ProductRecordSvg(layout),
          fit: 'contain',
        },
        tracks: [
          fadeInTrack('s18-s3-svg-op', 900, 1800),
          trackNumber('s18-s3-svg-y', 'y', [
            [900, portrait ? py(558) : py(336), 'ease-out'],
            [1900, portrait ? py(536) : py(316), 'ease-out'],
            [7800, portrait ? py(530) : py(310), 'ease-in-out'],
            [s3Dur, portrait ? py(536) : py(316), 'ease-in-out'],
          ]),
        ],
      }),
      makeEditorialLayer({
        id: 's18-s3-3d-pos',
        name: 'Retail POS Checkout Terminal (3D)',
        kind: 'object-3d',
        x: portrait ? px(360) : px(270),
        y: portrait ? py(914) : py(460),
        width: portrait ? px(264) : px(268),
        height: portrait ? py(206) : py(214),
        zIndex: 6,
        color: PALETTE.cyanHero,
        startMs: 2800,
        endMs: s3Dur,
        threeConfig: {
          primitive: 'retail-pos-terminal',
          lightingPreset: 'cool-tech',
          accentColor: PALETTE.cyanHero,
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
          fadeInTrack('s18-s3-pos-op', 2800, 3800),
          trackNumber('s18-s3-pos-s', 'scaleX', [
            [2800, 0.92, 'ease-out'],
            [4200, 1.0, 'ease-out'],
            [9200, 1.04, 'ease-in-out'],
            [s3Dur, 1.0, 'ease-in-out'],
          ]),
        ],
      }),
      makeEditorialLayer({
        id: 's18-s3-rule',
        name: 'Catalog Sync Hairline',
        kind: 'path',
        x: portrait ? px(360) : px(890),
        y: portrait ? py(734) : py(514),
        width: portrait ? px(540) : px(590),
        height: 8,
        zIndex: 7,
        color: PALETTE.cyan,
        startMs: 6000,
        endMs: s3Dur,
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
          trackNumber('s18-s3-r-p', 'pathProgress', [
            [6000, 0, 'ease-out'],
            [9800, 0.65, 'ease-in-out'],
            [13400, 1, 'ease-out'],
          ]),
        ],
      }),
      makeEditorialLayer({
        id: 's18-s3-cue',
        name: 'Central Price Update Note',
        kind: 'text',
        x: portrait ? px(360) : px(890),
        y: portrait ? py(762) : py(540),
        width: portrait ? px(560) : px(590),
        height: py(30),
        anchorX: 0.5,
        anchorY: 0.5,
        zIndex: 10,
        color: PALETTE.cyan,
        startMs: 9200,
        endMs: s3Dur,
        textConfig: {
          content: 'UPDATE THE DATABASE ONCE  ·  EVERY TILL UPDATES INSTANTLY',
          fontFamily: '"IBM Plex Mono", monospace',
          fontSize: fs(15),
          fontWeight: 700,
          align: 'center',
          letterSpacing: 1.3,
          lineHeight: 1.2,
          revealMode: 'none',
        },
        tracks: [fadeInTrack('s18-s3-c-op', 9200, 10200, 0.94)],
      }),
      ...buildCinematicSubtitleLayers(
        's18-s3',
        [
          { startMs: 250, endMs: 3600, text: 'That record stores the product name, description, price, and tax category.' },
          { startMs: 3700, endMs: 7200, text: 'Because pricing lives centrally, stores can run promotions without reprinting labels.' },
          { startMs: 7300, endMs: 10600, text: 'Each record also ties the item directly to its branch stock ledger.' },
          { startMs: 10700, endMs: 13800, text: 'The checkout till adds the verified line item to your transaction.' },
        ],
        grid,
      ),
    ],
  };

  // ==========================================================================
  // ACT 4 (15.0s) — Downstream Updates After Payment
  // ==========================================================================
  const s4Dur = 15000;
  const scene4: MotionScene = {
    id: 's4',
    name: '4. Downstream Updates After Payment',
    durationMs: s4Dur,
    background: { kind: 'studio-backdrop', color: '#071722', secondaryColor: '#040a12', grain: 0.02 },
    effects: { vignette: 0.30, colorGrade: 'cinematic' },
    transition: 'slide-up',
    transitionDurationMs: 500,
    camera: makeDriftCamera('s18-s4-cam', s4Dur, { fromZoom: 1.0, toZoom: 1.03 }),
    notes:
      'After payment is completed, the sale can trigger other updates. The system may reduce the recorded stock quantity, add the transaction to sales reports, and help the store understand which products are moving quickly.',
    soundCues: [
      { timeMs: 0, label: 'Clean telemetry pulse bed', kind: 'ambience' },
      { timeMs: 3400, label: 'Stock decrement tick', kind: 'click' },
      { timeMs: 7800, label: 'Sales ledger commit chime', kind: 'ping' },
      { timeMs: 11400, label: 'Velocity signal pulse', kind: 'click' },
    ],
    layers: [
      buildAtmosphericDepthLayer({
        scenePrefix: 's18-s4',
        grid,
        durationMs: s4Dur,
        color: '#34d399',
        opacity: 0.18,
      }),
      buildArchivalFootnoteLayer({
        id: 's18-s4-footnote',
        content: 'POST-SALE RIPPLE · INVENTORY · REVENUE · DEMAND VELOCITY',
        grid,
        durationMs: s4Dur,
      }),
      ...buildBorderlessActHeader({
        scenePrefix: 's18-s4',
        kicker: '04 / AFTER PAYMENT',
        title: 'Downstream System Updates',
        accentColor: PALETTE.emerald,
        grid,
        durationMs: s4Dur,
        x: safeLeft,
        y: portrait ? py(108) : py(72),
        width: portrait ? safeWidth : px(780),
        titleSize: portrait ? 40 : 36,
      }),
      makeEditorialLayer({
        id: 's18-s4-ripple-svg',
        name: 'Post-Payment Inventory & Velocity Telemetry',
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
          svgMarkup: buildAct4DownstreamRippleSvg(layout),
          fit: 'contain',
        },
        tracks: [
          fadeInTrack('s18-s4-svg-op', 600, 1500),
          trackNumber('s18-s4-svg-y', 'y', [
            [600, portrait ? py(604) : py(364), 'ease-out'],
            [1600, portrait ? py(584) : py(350), 'ease-out'],
            [8200, portrait ? py(578) : py(345), 'ease-in-out'],
            [s4Dur, portrait ? py(584) : py(350), 'ease-in-out'],
          ]),
        ],
      }),
      makeEditorialLayer({
        id: 's18-s4-sweep',
        name: 'Downstream Sync Hairline',
        kind: 'path',
        x: Math.round(width / 2),
        y: portrait ? py(884) : py(514),
        width: portrait ? px(560) : px(1060),
        height: 8,
        zIndex: 7,
        color: PALETTE.emerald,
        startMs: 3200,
        endMs: s4Dur,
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
          trackNumber('s18-s4-sw-p', 'pathProgress', [
            [3200, 0, 'ease-out'],
            [7400, 0.42, 'ease-in-out'],
            [11400, 0.80, 'ease-in-out'],
            [14400, 1, 'ease-out'],
          ]),
        ],
      }),
      makeEditorialLayer({
        id: 's18-s4-cue',
        name: 'Post-Sale Ledger Note',
        kind: 'text',
        x: Math.round(width / 2),
        y: portrait ? py(920) : py(540),
        width: portrait ? safeWidth : px(980),
        height: py(30),
        anchorX: 0.5,
        anchorY: 0.5,
        zIndex: 10,
        color: PALETTE.emerald,
        startMs: 9600,
        endMs: s4Dur,
        textConfig: {
          content: 'STOCK -1  ·  REVENUE LOGGED  ·  REPLENISHMENT INFORMED',
          fontFamily: '"IBM Plex Mono", monospace',
          fontSize: fs(16),
          fontWeight: 700,
          align: 'center',
          letterSpacing: 1.6,
          lineHeight: 1.2,
          revealMode: 'none',
        },
        tracks: [fadeInTrack('s18-s4-c-op', 9600, 10800, 0.94)],
      }),
      ...buildCinematicSubtitleLayers(
        's18-s4',
        [
          { startMs: 250, endMs: 3650, text: 'Once payment clears, a single beep sets off several quiet updates.' },
          { startMs: 3750, endMs: 7400, text: 'Recorded branch inventory steps down from forty-eight units to forty-seven.' },
          { startMs: 7500, endMs: 11200, text: 'The sale enters daily financial reports and tax summaries automatically.' },
          { startMs: 11300, endMs: 14800, text: 'Over time, those scans reveal which products are moving fastest.' },
        ],
        grid,
      ),
    ],
  };

  // ==========================================================================
  // ACT 5 (15.0s) — Why Data Hygiene Still Matters
  // ==========================================================================
  const s5Dur = 15000;
  const scene5: MotionScene = {
    id: 's5',
    name: '5. Why Data Hygiene Still Matters',
    durationMs: s5Dur,
    background: { kind: 'noir-stage', color: '#0a0e16', secondaryColor: '#131b26', grain: 0.025 },
    effects: { vignette: 0.34, colorGrade: 'editorial' },
    transition: 'match-dissolve',
    transitionDurationMs: 520,
    camera: makeDriftCamera('s18-s5-cam', s5Dur, { fromZoom: 1.0, toZoom: 1.032 }),
    notes:
      'But the scanner alone does not know whether a shelf is empty or whether the database is correct. The quality of the result depends on accurate product records, reliable stock processes, and proper handling of returns, damaged goods, and deliveries.',
    soundCues: [
      { timeMs: 0, label: 'Quiet architectural gallery room tone', kind: 'ambience' },
      { timeMs: 3800, label: 'Shelf audit contrast beat', kind: 'click' },
      { timeMs: 9200, label: 'Verified stock process chime', kind: 'ping' },
    ],
    layers: [
      ...buildArtPlateBackdropLayers({
        scenePrefix: 's18-s5',
        assetId: 'story18-plate-act5',
        src: PLATE_URLS.act5,
        grid,
        durationMs: s5Dur,
        plateOpacity: 0.82,
        scrimColor: 'rgba(8, 12, 20, 0.62)',
        scaleFrom: 1.02,
        scaleTo: 1.09,
      }),
      buildArchivalFootnoteLayer({
        id: 's18-s5-footnote',
        content: 'OPERATIONAL REALITY · DELIVERIES · RETURNS · CYCLE COUNTS',
        grid,
        durationMs: s5Dur,
      }),
      ...buildBorderlessActHeader({
        scenePrefix: 's18-s5',
        kicker: '05 / BEYOND THE LASER',
        title: 'Data Hygiene Matters',
        subtitle: 'A scanner cannot see an empty shelf—human stock discipline keeps records true.',
        accentColor: PALETTE.amber,
        grid,
        durationMs: s5Dur,
        x: safeLeft,
        y: portrait ? py(114) : py(104),
        width: portrait ? safeWidth : px(460),
        titleSize: portrait ? 42 : 40,
      }),
      makeEditorialLayer({
        id: 's18-s5-3d-scanner',
        name: 'Optical Scanner Input Limit (3D)',
        kind: 'object-3d',
        x: portrait ? px(360) : px(270),
        y: portrait ? py(464) : py(460),
        width: portrait ? px(284) : px(268),
        height: portrait ? py(204) : py(214),
        zIndex: 6,
        color: PALETTE.amber,
        startMs: 500,
        endMs: s5Dur,
        threeConfig: {
          primitive: 'optical-barcode-scanner',
          lightingPreset: 'editorial-warm',
          accentColor: PALETTE.amber,
          turntable: { axis: 'y', speed: 0.2, easing: 'ease-in-out' },
          animationBehaviors: [{ type: 'rotate', axis: 'y', speed: 0.18 }],
          camera: {
            orbitEnabled: false,
            radius: 4.9,
            elevation: 0.72,
            framingPreset: portrait ? 'portrait' : 'landscape',
          },
        },
        tracks: [
          fadeInTrack('s18-s5-sc-op', 500, 1400),
          trackNumber('s18-s5-sc-s', 'scaleX', [
            [500, 0.92, 'ease-out'],
            [1800, 1.0, 'ease-out'],
            [8600, 1.04, 'ease-in-out'],
            [s5Dur, 1.0, 'ease-in-out'],
          ]),
        ],
      }),
      makeEditorialLayer({
        id: 's18-s5-hygiene-svg',
        name: 'Scanner Limit vs Stock Discipline Comparison',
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
          svgMarkup: buildAct5DataHygieneSvg(layout),
          fit: 'contain',
        },
        tracks: [
          fadeInTrack('s18-s5-svg-op', 1100, 2000),
          trackNumber('s18-s5-svg-y', 'y', [
            [1100, portrait ? py(788) : py(336), 'ease-out'],
            [2100, portrait ? py(768) : py(318), 'ease-out'],
            [8400, portrait ? py(762) : py(312), 'ease-in-out'],
            [s5Dur, portrait ? py(768) : py(318), 'ease-in-out'],
          ]),
        ],
      }),
      makeEditorialLayer({
        id: 's18-s5-rule',
        name: 'Data Integrity Hairline',
        kind: 'path',
        x: portrait ? px(360) : px(890),
        y: portrait ? py(968) : py(512),
        width: portrait ? px(540) : px(590),
        height: 8,
        zIndex: 7,
        color: PALETTE.amber,
        startMs: 4600,
        endMs: s5Dur,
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
          trackNumber('s18-s5-r-p', 'pathProgress', [
            [4600, 0, 'ease-out'],
            [9200, 0.65, 'ease-in-out'],
            [14400, 1, 'ease-out'],
          ]),
        ],
      }),
      makeEditorialLayer({
        id: 's18-s5-cue',
        name: 'Operational Accuracy Note',
        kind: 'text',
        x: portrait ? px(360) : px(890),
        y: portrait ? py(998) : py(540),
        width: portrait ? px(560) : px(590),
        height: py(30),
        anchorX: 0.5,
        anchorY: 0.5,
        zIndex: 10,
        color: PALETTE.amber,
        startMs: 9600,
        endMs: s5Dur,
        textConfig: {
          content: 'CLEAN RECORDS  +  STOCK COUNTS  =  TRUSTWORTHY DATA',
          fontFamily: '"IBM Plex Mono", monospace',
          fontSize: fs(15.5),
          fontWeight: 700,
          align: 'center',
          letterSpacing: 1.4,
          lineHeight: 1.2,
          revealMode: 'none',
        },
        tracks: [fadeInTrack('s18-s5-c-op', 9600, 10800, 0.94)],
      }),
      ...buildCinematicSubtitleLayers(
        's18-s5',
        [
          { startMs: 250, endMs: 3650, text: 'Still, the scanner alone cannot see whether a physical shelf is empty.' },
          { startMs: 3750, endMs: 7400, text: 'Nor can it tell on its own if a product database entry is out of date.' },
          { startMs: 7500, endMs: 11200, text: 'Accuracy depends on reliable stock counts, verified deliveries, and clean records.' },
          { startMs: 11300, endMs: 14800, text: 'Returns and damaged goods must be logged properly to keep numbers real.' },
        ],
        grid,
      ),
    ],
  };

  // ==========================================================================
  // ACT 6 (13.0s) — Connecting Physical & Digital Retail
  // ==========================================================================
  const s6Dur = 13000;
  const scene6: MotionScene = {
    id: 's6',
    name: '6. Connecting Physical & Digital Retail',
    durationMs: s6Dur,
    background: { kind: 'noir-stage', color: '#06131c', secondaryColor: '#051f1e', grain: 0.02 },
    effects: { vignette: 0.30, colorGrade: 'cinematic' },
    transition: 'fade',
    transitionDurationMs: 520,
    camera: makeDriftCamera('s18-s6-cam', s6Dur, { fromZoom: 1.0, toZoom: 1.03 }),
    notes:
      'Modern retail is more than a till and a beep. It is a connection between physical products, identifiers, databases, payments, and inventory operations.',
    soundCues: [
      { timeMs: 0, label: 'Warm emerald-cyan studio ambience', kind: 'ambience' },
      { timeMs: 3600, label: 'Five-node retail convergence click', kind: 'click' },
      { timeMs: 8400, label: 'Receipt confirmation chime', kind: 'ping' },
    ],
    layers: [
      ...buildArtPlateBackdropLayers({
        scenePrefix: 's18-s6',
        assetId: 'story18-plate-act6',
        src: PLATE_URLS.act6,
        grid,
        durationMs: s6Dur,
        plateOpacity: 0.84,
        scrimColor: 'rgba(5, 16, 22, 0.58)',
        scaleFrom: 1.02,
        scaleTo: 1.08,
      }),
      buildArchivalFootnoteLayer({
        id: 's18-s6-footnote',
        content: 'CONNECTED OPERATIONS · PRODUCT · ID · CATALOG · PAYMENT · STOCK',
        grid,
        durationMs: s6Dur,
      }),
      ...buildBorderlessActHeader({
        scenePrefix: 's18-s6',
        kicker: '06 / THE FULL SYSTEM',
        title: 'Connected Retail',
        subtitle: 'Five synchronized layers bridge a physical item to real-time inventory.',
        accentColor: PALETTE.emerald,
        grid,
        durationMs: s6Dur,
        x: safeLeft,
        y: portrait ? py(114) : py(104),
        width: portrait ? safeWidth : px(460),
        titleSize: portrait ? 44 : 42,
      }),
      makeEditorialLayer({
        id: 's18-s6-3d-pos',
        name: 'Connected POS & Receipt Terminal (3D)',
        kind: 'object-3d',
        x: portrait ? px(360) : px(270),
        y: portrait ? py(464) : py(460),
        width: portrait ? px(284) : px(268),
        height: portrait ? py(204) : py(214),
        zIndex: 6,
        color: PALETTE.emeraldHero,
        startMs: 500,
        endMs: s6Dur,
        threeConfig: {
          primitive: 'retail-pos-terminal',
          lightingPreset: 'soft-product',
          accentColor: PALETTE.emeraldHero,
          turntable: { axis: 'y', speed: 0.24, easing: 'ease-in-out' },
          animationBehaviors: [{ type: 'rotate', axis: 'y', speed: 0.22 }],
          camera: {
            orbitEnabled: false,
            radius: 4.8,
            elevation: 0.72,
            framingPreset: portrait ? 'portrait' : 'landscape',
          },
        },
        tracks: [
          fadeInTrack('s18-s6-pos-op', 500, 1400),
          trackNumber('s18-s6-pos-s', 'scaleX', [
            [500, 0.92, 'ease-out'],
            [1800, 1.0, 'ease-out'],
            [7800, 1.04, 'ease-in-out'],
            [s6Dur, 1.0, 'ease-in-out'],
          ]),
        ],
      }),
      makeEditorialLayer({
        id: 's18-s6-topology-svg',
        name: 'Five-Layer Connected Retail Topology',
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
          svgMarkup: buildAct6ConnectedRetailSvg(layout),
          fit: 'contain',
        },
        tracks: [
          fadeInTrack('s18-s6-svg-op', 900, 1800),
          trackNumber('s18-s6-svg-y', 'y', [
            [900, portrait ? py(788) : py(336), 'ease-out'],
            [1900, portrait ? py(768) : py(318), 'ease-out'],
            [7600, portrait ? py(762) : py(312), 'ease-in-out'],
            [s6Dur, portrait ? py(768) : py(318), 'ease-in-out'],
          ]),
        ],
      }),
      makeEditorialLayer({
        id: 's18-s6-rule',
        name: 'Connected Operations Hairline',
        kind: 'path',
        x: portrait ? px(360) : px(890),
        y: portrait ? py(966) : py(512),
        width: portrait ? px(540) : px(590),
        height: 8,
        zIndex: 7,
        color: PALETTE.emerald,
        startMs: 4200,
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
          trackNumber('s18-s6-r-p', 'pathProgress', [
            [4200, 0, 'ease-out'],
            [8400, 0.65, 'ease-in-out'],
            [12400, 1, 'ease-out'],
          ]),
        ],
      }),
      makeEditorialLayer({
        id: 's18-s6-cue',
        name: 'End-to-End Retail Continuity Note',
        kind: 'text',
        x: portrait ? px(360) : px(890),
        y: portrait ? py(996) : py(540),
        width: portrait ? px(560) : px(590),
        height: py(30),
        anchorX: 0.5,
        anchorY: 0.5,
        zIndex: 10,
        color: PALETTE.emerald,
        startMs: 8200,
        endMs: s6Dur,
        textConfig: {
          content: 'PHYSICAL PRODUCT  →  DIGITAL LEDGER  →  RETAIL FLOW',
          fontFamily: '"IBM Plex Mono", monospace',
          fontSize: fs(15.5),
          fontWeight: 700,
          align: 'center',
          letterSpacing: 1.5,
          lineHeight: 1.2,
          revealMode: 'none',
        },
        tracks: [fadeInTrack('s18-s6-c-op', 8200, 9200, 0.94)],
      }),
      ...buildCinematicSubtitleLayers(
        's18-s6',
        [
          { startMs: 250, endMs: 4300, text: 'Modern retail is far more than a register and a quick beep.' },
          { startMs: 4400, endMs: 8600, text: 'It links physical goods, optical identifiers, and central catalog databases.' },
          { startMs: 8700, endMs: 12800, text: 'Payments and branch inventory stay synchronized across every checkout lane.' },
        ],
        grid,
      ),
    ],
  };

  // ==========================================================================
  // ACT 7 (12.0s) — Turning a Code Into a Transaction (Obsidian Museum Finale)
  // ==========================================================================
  const s7Dur = 12000;
  const scene7: MotionScene = {
    id: 's7',
    name: '7. Turning a Code Into a Transaction',
    durationMs: s7Dur,
    background: { kind: 'noir-stage', color: '#040911', secondaryColor: '#071d22', grain: 0.025 },
    effects: { vignette: 0.34, colorGrade: 'cinematic' },
    transition: 'fade',
    transitionDurationMs: 600,
    camera: makeDriftCamera('s18-s7-cam', s7Dur, { fromZoom: 1.03, toZoom: 1.0 }),
    notes: 'The scanner reads a code. The system behind it turns that code into a business transaction.',
    soundCues: [
      { timeMs: 0, label: 'Quiet studio obsidian swell', kind: 'ambience' },
      { timeMs: 3600, label: 'Verified receipt completion chime', kind: 'ping' },
      { timeMs: 6800, label: 'Understated documentary closing resolve', kind: 'ambience' },
    ],
    layers: [
      buildAtmosphericDepthLayer({
        scenePrefix: 's18-s7',
        grid,
        durationMs: s7Dur,
        color: '#6ee7b7',
        opacity: 0.18,
      }),
      buildArchivalFootnoteLayer({
        id: 's18-s7-footnote',
        content: 'RETAIL TECHNOLOGY · CODE TO TRANSACTION',
        grid,
        durationMs: s7Dur,
      }),
      // PHASE A (0s -> 6.4s): Verified Emerald POS Terminal Hero
      makeEditorialLayer({
        id: 's18-s7-3d-pos',
        name: 'Verified Checkout Terminal Finale (3D)',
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
          primitive: 'retail-pos-terminal',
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
        tracks: [fadeInOutTrack('s18-s7-pos-op', 0, 950, 5400, 6350, 1)],
      }),
      makeEditorialLayer({
        id: 's18-s7-verified-banner',
        name: 'Verified Transaction Banner',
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
          content: 'ONE OPTICAL IDENTIFIER · AN ENTIRE CONNECTED RETAIL ENGINE',
          fontFamily: '"IBM Plex Mono", monospace',
          fontSize: fs(20),
          fontWeight: 700,
          align: 'center',
          letterSpacing: 1.5,
          lineHeight: 1.25,
          revealMode: 'none',
        },
        tracks: [fadeInOutTrack('s18-s7-vb-op', 900, 1700, 5300, 6250, 0.94)],
      }),
      makeEditorialLayer({
        id: 's18-s7-phase-rule',
        name: 'Verified Retail Horizon Hairline',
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
          trackNumber('s18-s7-pr-p', 'pathProgress', [
            [1400, 0, 'ease-out'],
            [3800, 1, 'ease-out'],
          ]),
          fadeInOutTrack('s18-s7-pr-op', 1400, 1900, 5300, 6250, 0.9),
        ],
      }),
      // PHASE B (6.6s -> 12.0s): Stark Museum-Grade Closing Title Frame
      makeEditorialLayer({
        id: 's18-s7-final-eyebrow',
        name: 'Closing Retail Principle Eyebrow',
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
          content: 'RETAIL TECHNOLOGY · BEHIND THE BEEP',
          fontFamily: '"IBM Plex Mono", monospace',
          fontSize: fs(18),
          fontWeight: 700,
          align: 'center',
          letterSpacing: 2.2,
          lineHeight: 1.2,
          revealMode: 'none',
        },
        tracks: [fadeInTrack('s18-s7-fe-op', 6600, 7400)],
      }),
      makeEditorialLayer({
        id: 's18-s7-final-title',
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
          content: 'The scanner reads a code.\nThe system turns it into a transaction.',
          fontFamily: '"Playfair Display", Georgia, serif',
          fontSize: fs(portrait ? 42 : 46),
          fontWeight: 700,
          align: 'center',
          letterSpacing: -0.5,
          lineHeight: 1.18,
          revealMode: 'none',
        },
        tracks: [
          fadeInTrack('s18-s7-ft-op', 6900, 7900),
          trackNumber('s18-s7-ft-y', 'y', [
            [6900, portrait ? py(580) : py(354), 'ease-out'],
            [8100, portrait ? py(562) : py(336), 'ease-out'],
          ]),
        ],
      }),
      makeEditorialLayer({
        id: 's18-s7-final-rule',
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
          strokeWidth: 2,
          glow: true,
          arrowHead: false,
        },
        tracks: [
          trackNumber('s18-s7-fr-p', 'pathProgress', [
            [7400, 0, 'ease-out'],
            [10200, 1, 'ease-out'],
          ]),
        ],
      }),
      ...buildCinematicSubtitleLayers(
        's18-s7',
        [
          { startMs: 300, endMs: 6100, text: 'Every scan bridges an everyday product to a live retail ledger.' },
          { startMs: 6700, endMs: 11700, text: 'The scanner reads a code. The system behind it turns that code into a transaction.' },
        ],
        grid,
      ),
    ],
  };

  return [scene1, scene2, scene3, scene4, scene5, scene6, scene7];
}

export function createBarcodeFlagshipProject(options: FlagshipShowcaseBuildOptions = {}): MotionProject {
  const aspectRatio = options.aspectRatio === '9:16' ? '9:16' : '16:9';
  const width = options.width ?? (aspectRatio === '9:16' ? 720 : 1280);
  const height = options.height ?? (aspectRatio === '9:16' ? 1280 : 720);
  const fps: 24 | 25 | 30 | 60 =
    options.fps === 24 || options.fps === 25 || options.fps === 30 || options.fps === 60 ? options.fps : 30;
  const now = new Date().toISOString();

  const landscapeScenes = buildStory18ScenesForDimensions(
    aspectRatio === '16:9' ? width : 1280,
    aspectRatio === '16:9' ? height : 720,
  );
  const portraitScenes = buildStory18ScenesForDimensions(
    aspectRatio === '9:16' ? width : 720,
    aspectRatio === '9:16' ? height : 1280,
  );
  const activeScenes =
    aspectRatio === '9:16' && width === 720 && height === 1280
      ? portraitScenes
      : aspectRatio === '16:9' && width === 1280 && height === 720
        ? landscapeScenes
        : buildStory18ScenesForDimensions(width, height);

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
    id: options.projectId || `story-18-barcode-${aspectRatio.replace(':', 'x')}`,
    title: 'What Happens When a Barcode Is Scanned?',
    schemaVersion: 1,
    createdAt: now,
    updatedAt: now,
    revision: 1,
    templateId: STORY_18_ID,
    aspectRatio,
    width,
    height,
    fps,
    assets: STORY_18_STATIC_ASSETS.map(asset => ({ ...asset })),
    scenes: activeScenes,
    audioTracks: [],
    aspectVariants: {
      '16:9': { width: aspectRatio === '16:9' ? width : 1280, height: aspectRatio === '16:9' ? height : 720, scenes: landscapeScenes },
      '9:16': { width: aspectRatio === '9:16' ? width : 720, height: aspectRatio === '9:16' ? height : 1280, scenes: portraitScenes },
    },
    aiMeta: {
      prompt: 'What Happens When a Barcode Is Scanned?',
      modelUsed: 'flagship-showcase-director',
      sourceStoryId: STORY_18_ID,
      primaryStyleId: 'stylised-technical-process',
      styleName: 'Prestige Retail-Tech Systems Documentary',
      language: 'English',
      narrationScript: narrationSegments.map(segment => segment.text).join(' '),
      narrationSegments,
      sourceAccuracyNote:
        'General retail systems overview illustrating GTIN-13 optical reflectance decoding, central catalog lookup, and post-payment inventory updates.',
      productionBible: {
        palette: ['#070b14', '#0f172a', '#ef4444', '#22d3ee', '#f59e0b', '#10b981', '#f8fafc'],
        lighting: 'Obsidian optical scanner ruby beam transitioning through cool cyan database telemetry into warm brass operations and verified emerald sync.',
        cameraMotif: 'Measured editorial push-ins following a single checkout scan from laser reflectance to central inventory update.',
        characters: [],
      },
    },
  };
}

export const STORY_18_FLAGSHIP_DIRECTOR: FlagshipShowcaseDirector = {
  storyId: STORY_18_ID,
  meta: {
    storyId: STORY_18_ID,
    showcaseId: 'showcase-barcode-scanned',
    eyebrow: 'RETAIL SYSTEMS DOCUMENTARY · FLAGSHIP EDITION',
    title: 'What Happens When a Barcode Is Scanned?',
    summary:
      'Seven-act prestige retail-tech documentary following a single checkout beep from optical GTIN-13 reflectance through live catalog lookup, central pricing records, post-payment stock deduction, and connected inventory operations.',
    visualStyle: 'Prestige Retail-Tech Editorial · 3D + Optical Schematics',
    formatLabel: '16:9 / 9:16',
    capabilities: [
      '4 bespoke zero-text art plates',
      '3D PBR Optical Scanner & POS Terminal',
      'GTIN-13 & Database Systems Schematics',
      'Native 16:9 & 9:16 Editorial Masters',
    ],
    thumbnailUrl: PLATE_URLS.gallery,
    previewTimeMs: 4600,
    supportsPortraitVariant: true,
  },
  buildProject: createBarcodeFlagshipProject,
};

registerFlagshipShowcaseDirector(STORY_18_FLAGSHIP_DIRECTOR);
