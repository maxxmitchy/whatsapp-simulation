import {
  createDefaultCamera,
  createDefaultShadow,
  type MotionLayer,
  type MotionProject,
  type MotionScene,
} from './motionTypes';

function makeLayer(partial: Partial<MotionLayer> & Pick<MotionLayer, 'id' | 'name' | 'kind'>): MotionLayer {
  return {
    x: 640,
    y: 360,
    width: 320,
    height: 120,
    scaleX: 1,
    scaleY: 1,
    rotation: 0,
    opacity: 1,
    anchorX: 0.5,
    anchorY: 0.5,
    zIndex: 1,
    color: '#ffffff',
    backgroundColor: 'transparent',
    borderColor: 'transparent',
    borderWidth: 0,
    borderRadius: 0,
    shadow: createDefaultShadow(false),
    blur: 0,
    mask: 'none',
    clipOverflow: false,
    visible: true,
    locked: false,
    startMs: 0,
    endMs: 4000,
    tracks: [],
    ...partial,
  };
}

/**
 * Starter Template 1: Geographic & Data-Driven Explainer
 * Inspired by Reference A (Taiwan Strait / $10 Trillion style):
 * 3D terrain & glowing strait beam -> Flat vector map with country highlight & Maryland scale comparison
 * -> Editorial red split-screen with wafer card & 92% chart -> Dark Pacific corridor 3D globe & $10T callout.
 */
export function createGeographicExplainerTemplate(id: string = crypto.randomUUID()): MotionProject {
  const now = new Date().toISOString();

  const scene1: MotionScene = {
    id: 'geo-scene-1',
    name: '1. 3D Strait Relief',
    durationMs: 4500,
    background: { kind: 'dark-atlas', color: '#07131e', secondaryColor: '#0e2438', grain: 0.08 },
    transition: 'none',
    transitionDurationMs: 0,
    camera: {
      ...createDefaultCamera(),
      posX: -1.6,
      posY: 4.8,
      posZ: 7.8,
      targetX: 0.2,
      targetY: 0,
      targetZ: 0,
      fov: 40,
      tracks: [
        {
          id: 'geo-s1-cam-x',
          property: 'camPosX',
          keyframes: [
            { id: 'gs1cx0', timeMs: 0, value: -1.8, easing: 'ease-in-out' },
            { id: 'gs1cx1', timeMs: 4500, value: 1.4, easing: 'ease-in-out' },
          ],
        },
        {
          id: 'geo-s1-cam-z',
          property: 'camPosZ',
          keyframes: [
            { id: 'gs1cz0', timeMs: 0, value: 8.2, easing: 'ease-out' },
            { id: 'gs1cz1', timeMs: 4500, value: 5.8, easing: 'ease-out' },
          ],
        },
      ],
    },
    soundCues: [
      { timeMs: 0, label: 'Deep atlas ocean swell', kind: 'ambience' },
      { timeMs: 650, label: 'Headline kinetic reveal', kind: 'whoosh' },
    ],
    layers: [
      makeLayer({
        id: 'geo-s1-3dmap',
        name: '3D Strait Terrain',
        kind: 'map-3d',
        x: 640,
        y: 360,
        width: 1280,
        height: 720,
        zIndex: 1,
        endMs: 4500,
        mapConfig: {
          region: 'taiwan-strait',
          style: 'satellite-relief',
          highlightCountries: [
            { code: 'TW', fill: '#ef4444', stroke: '#ffffff', label: 'TAIWAN' },
            { code: 'CN', fill: '#1e3a5f', stroke: '#64748b', label: 'MAINLAND' },
          ],
          pins: [
            { id: 'pin-xiamen', label: 'Xiamen', lon: 118.1, lat: 24.48, color: '#38bdf8', pulse: false, badgeStyle: 'dark' },
            { id: 'pin-taipei', label: 'Taipei', sublabel: '100 mi corridor', lon: 121.55, lat: 25.03, color: '#ef4444', pulse: true, badgeStyle: 'accent' },
          ],
          routes: [
            { id: 'route-strait', label: '100 MILES', fromLon: 118.4, fromLat: 24.5, toLon: 120.7, toLat: 24.1, color: '#f97316', glow: true, width: 4 },
          ],
          showGrid: true,
        },
        tracks: [
          {
            id: 'geo-s1-route-prog',
            property: 'pathProgress',
            keyframes: [
              { id: 'gs1rp0', timeMs: 400, value: 0, easing: 'ease-in-out' },
              { id: 'gs1rp1', timeMs: 2800, value: 1, easing: 'ease-in-out' },
            ],
          },
        ],
      }),
      makeLayer({
        id: 'geo-s1-eyebrow',
        name: 'Location Badge',
        kind: 'text',
        x: 640,
        y: 118,
        width: 520,
        height: 44,
        zIndex: 4,
        color: '#f8fafc',
        backgroundColor: 'rgba(15, 23, 42, 0.84)',
        borderColor: '#38bdf8',
        borderWidth: 1.5,
        borderRadius: 6,
        startMs: 300,
        endMs: 4500,
        textConfig: {
          content: 'EAST ASIA MARITIME CHOKEPOINT · 24.1° N',
          fontFamily: 'IBM Plex Mono, monospace',
          fontSize: 16,
          fontWeight: 700,
          align: 'center',
          letterSpacing: 2.2,
          lineHeight: 1.2,
          revealMode: 'typewriter',
        },
        tracks: [
          {
            id: 'gs1-ey-op',
            property: 'opacity',
            keyframes: [
              { id: 'gs1eyo0', timeMs: 300, value: 0, easing: 'ease-out' },
              { id: 'gs1eyo1', timeMs: 750, value: 1, easing: 'ease-out' },
            ],
          },
          {
            id: 'gs1-ey-rev',
            property: 'revealProgress',
            keyframes: [
              { id: 'gs1eyr0', timeMs: 350, value: 0, easing: 'linear' },
              { id: 'gs1eyr1', timeMs: 1700, value: 1, easing: 'linear' },
            ],
          },
        ],
      }),
      makeLayer({
        id: 'geo-s1-title',
        name: 'Hero Headline',
        kind: 'text',
        x: 640,
        y: 572,
        width: 1020,
        height: 110,
        zIndex: 5,
        color: '#ffffff',
        shadow: { enabled: true, color: 'rgba(0, 0, 0, 0.72)', blur: 24, offsetX: 0, offsetY: 6 },
        startMs: 650,
        endMs: 4500,
        textConfig: {
          content: 'THE 100-MILE STRAIT THAT POWERS THE WORLD',
          fontFamily: 'Plus Jakarta Sans, system-ui, sans-serif',
          fontSize: 40,
          fontWeight: 800,
          align: 'center',
          letterSpacing: 0.8,
          lineHeight: 1.12,
          revealMode: 'word',
          highlightColor: 'rgba(220, 38, 38, 0.9)',
          highlightPadding: 14,
        },
        tracks: [
          {
            id: 'gs1-t-y',
            property: 'y',
            keyframes: [
              { id: 'gs1ty0', timeMs: 650, value: 604, easing: 'ease-out' },
              { id: 'gs1ty1', timeMs: 1400, value: 572, easing: 'ease-out' },
            ],
          },
          {
            id: 'gs1-t-rev',
            property: 'revealProgress',
            keyframes: [
              { id: 'gs1tr0', timeMs: 650, value: 0, easing: 'ease-out' },
              { id: 'gs1tr1', timeMs: 2200, value: 1, easing: 'ease-out' },
            ],
          },
        ],
      }),
    ],
  };

  const scene2: MotionScene = {
    id: 'geo-scene-2',
    name: '2. Flat Map & Scale Comparison',
    durationMs: 4000,
    background: { kind: 'solid', color: '#e6ecf2', secondaryColor: '#d4e0eb' },
    transition: 'wipe-left',
    transitionDurationMs: 550,
    camera: {
      ...createDefaultCamera(),
      zoom: 1,
      tracks: [
        {
          id: 'geo-s2-cam-z',
          property: 'camZoom',
          keyframes: [
            { id: 'gs2cz0', timeMs: 0, value: 1.0, easing: 'ease-in-out' },
            { id: 'gs2cz1', timeMs: 4000, value: 1.08, easing: 'ease-in-out' },
          ],
        },
      ],
    },
    soundCues: [
      { timeMs: 0, label: 'Map wipe transition', kind: 'whoosh' },
      { timeMs: 350, label: 'Scale comparison callout', kind: 'ping' },
    ],
    layers: [
      makeLayer({
        id: 'geo-s2-flatmap',
        name: 'Editorial Vector Map',
        kind: 'map-2d',
        x: 880,
        y: 360,
        width: 680,
        height: 580,
        zIndex: 1,
        borderColor: 'rgba(15, 23, 42, 0.22)',
        borderWidth: 2,
        borderRadius: 14,
        shadow: createDefaultShadow(true),
        endMs: 4000,
        mapConfig: {
          region: 'taiwan-strait',
          style: 'editorial-flat',
          highlightCountries: [
            { code: 'CN', fill: '#94a3b8', stroke: '#475569', label: 'CHINA' },
            { code: 'TW', fill: '#dc2626', stroke: '#ffffff', label: 'TAIWAN', showComparison: 'MD_COMPARE' },
          ],
          pins: [
            { id: 'pin-hsinchu', label: 'Hsinchu Science Park', sublabel: 'Foundry Hub', lon: 120.97, lat: 24.8, color: '#dc2626', pulse: true, badgeStyle: 'dark' },
            { id: 'pin-kaohsiung', label: 'Kaohsiung Port', lon: 120.3, lat: 22.62, color: '#0f172a', pulse: false, badgeStyle: 'light' },
          ],
          routes: [
            { id: 'route-supply', fromLon: 118.1, fromLat: 24.48, toLon: 120.97, toLat: 24.8, color: '#dc2626', dashed: true, width: 3 },
          ],
          showGrid: true,
        },
        tracks: [
          {
            id: 'gs2-map-path',
            property: 'pathProgress',
            keyframes: [
              { id: 'gs2mp0', timeMs: 300, value: 0, easing: 'ease-out' },
              { id: 'gs2mp1', timeMs: 2400, value: 1, easing: 'ease-out' },
            ],
          },
        ],
      }),
      makeLayer({
        id: 'geo-s2-card',
        name: 'Scale Callout Box',
        kind: 'text',
        x: 292,
        y: 300,
        width: 410,
        height: 175,
        zIndex: 5,
        color: '#0f172a',
        backgroundColor: 'rgba(255, 255, 255, 0.96)',
        borderColor: '#0f172a',
        borderWidth: 2,
        borderRadius: 10,
        shadow: createDefaultShadow(true),
        startMs: 350,
        endMs: 4000,
        textConfig: {
          content: 'ROUGHLY THE SIZE OF MARYLAND\nYet home to the world’s most advanced semiconductor foundries.',
          fontFamily: 'Plus Jakarta Sans, system-ui, sans-serif',
          fontSize: 20,
          fontWeight: 700,
          align: 'left',
          letterSpacing: 0.2,
          lineHeight: 1.38,
          revealMode: 'none',
        },
        tracks: [
          {
            id: 'gs2-card-x',
            property: 'x',
            keyframes: [
              { id: 'gs2cx0', timeMs: 350, value: 278, easing: 'ease-out' },
              { id: 'gs2cx1', timeMs: 1050, value: 292, easing: 'ease-out' },
            ],
          },
          {
            id: 'gs2-card-op',
            property: 'opacity',
            keyframes: [
              { id: 'gs2co0', timeMs: 350, value: 0, easing: 'ease-out' },
              { id: 'gs2co1', timeMs: 850, value: 1, easing: 'ease-out' },
            ],
          },
        ],
      }),
    ],
  };

  const scene3: MotionScene = {
    id: 'geo-scene-3',
    name: '3. Editorial Data Breakdown',
    durationMs: 3500,
    background: { kind: 'editorial-red', color: '#991b1b', secondaryColor: '#450a0a', grain: 0.14 },
    transition: 'slide-up',
    transitionDurationMs: 450,
    camera: createDefaultCamera(),
    soundCues: [
      { timeMs: 0, label: 'Data breakdown slide-up', kind: 'whoosh' },
      { timeMs: 250, label: '92% counter tick', kind: 'click' },
      { timeMs: 500, label: 'Foundry share chart reveal', kind: 'ping' },
    ],
    layers: [
      makeLayer({
        id: 'geo-s3-wafer',
        name: '3D Silicon Wafer',
        kind: 'object-3d',
        x: 310,
        y: 360,
        width: 440,
        height: 440,
        zIndex: 2,
        color: '#38bdf8',
        endMs: 3500,
        threeConfig: {
          primitive: 'silicon-wafer',
          metalness: 0.85,
          roughness: 0.22,
          emissiveColor: '#0ea5e9',
          emissiveIntensity: 0.35,
          spinSpeed: 0.9,
          lightingPreset: 'editorial-warm',
        },
        tracks: [
          {
            id: 'gs3-w-sc',
            property: 'scaleX',
            keyframes: [
              { id: 'gs3ws0', timeMs: 150, value: 0.72, easing: 'spring' },
              { id: 'gs3ws1', timeMs: 950, value: 1, easing: 'spring' },
            ],
          },
          {
            id: 'gs3-w-scy',
            property: 'scaleY',
            keyframes: [
              { id: 'gs3wsy0', timeMs: 150, value: 0.72, easing: 'spring' },
              { id: 'gs3wsy1', timeMs: 950, value: 1, easing: 'spring' },
            ],
          },
        ],
      }),
      makeLayer({
        id: 'geo-s3-stat',
        name: '92% Stat Counter',
        kind: 'counter',
        x: 865,
        y: 175,
        width: 600,
        height: 150,
        zIndex: 4,
        color: '#fef08a',
        startMs: 200,
        endMs: 3500,
        counterConfig: {
          from: 0,
          to: 92,
          suffix: '%',
          fontSize: 92,
          fontFamily: 'Plus Jakarta Sans, system-ui, sans-serif',
          subtitle: 'OF SUB-10NM ADVANCED LOGIC CHIPS',
        },
        tracks: [
          {
            id: 'gs3-c-rev',
            property: 'revealProgress',
            keyframes: [
              { id: 'gs3cr0', timeMs: 250, value: 0, easing: 'ease-out' },
              { id: 'gs3cr1', timeMs: 1850, value: 1, easing: 'ease-out' },
            ],
          },
        ],
      }),
      makeLayer({
        id: 'geo-s3-chart',
        name: 'Foundry Share Chart',
        kind: 'chart',
        x: 865,
        y: 470,
        width: 620,
        height: 300,
        zIndex: 5,
        color: '#ffffff',
        backgroundColor: 'rgba(15, 23, 42, 0.78)',
        borderColor: 'rgba(255, 255, 255, 0.18)',
        borderWidth: 1.5,
        borderRadius: 12,
        shadow: createDefaultShadow(true),
        startMs: 450,
        endMs: 3500,
        chartConfig: {
          chartType: 'bar',
          title: 'Global Advanced Node Capacity Share',
          subtitle: 'Share of leading-edge manufacturing (%)',
          unit: '%',
          showValues: true,
          data: [
            { label: 'Taiwan', value: 92, color: '#facc15' },
            { label: 'S. Korea', value: 8, color: '#38bdf8' },
            { label: 'Other', value: 2, color: '#94a3b8' },
          ],
        },
        tracks: [
          {
            id: 'gs3-ch-rev',
            property: 'revealProgress',
            keyframes: [
              { id: 'gs3chr0', timeMs: 500, value: 0, easing: 'ease-out' },
              { id: 'gs3chr1', timeMs: 2100, value: 1, easing: 'ease-out' },
            ],
          },
        ],
      }),
      makeLayer({
        id: 'geo-s3-source',
        name: 'Methodology Source Note',
        kind: 'text',
        x: 865,
        y: 650,
        width: 640,
        height: 36,
        zIndex: 6,
        color: '#cbd5e1',
        startMs: 500,
        endMs: 3500,
        textConfig: {
          content: 'Source: Industry semiconductor foundry capacity estimate (illustrative comparison)',
          fontFamily: 'IBM Plex Mono, monospace',
          fontSize: 16,
          fontWeight: 500,
          align: 'center',
          letterSpacing: 0.2,
          lineHeight: 1.2,
          revealMode: 'none',
        },
      }),
    ],
  };

  const scene4: MotionScene = {
    id: 'geo-scene-4',
    name: '4. Pacific Corridor & $10T Impact',
    durationMs: 4000,
    background: { kind: 'dark-atlas', color: '#050b14', secondaryColor: '#0f172a', grain: 0.06 },
    transition: 'fade',
    transitionDurationMs: 550,
    camera: {
      ...createDefaultCamera(),
      posX: 0,
      posY: 1.6,
      posZ: 6.2,
      fov: 42,
      tracks: [
        {
          id: 'geo-s4-orbit',
          property: 'camPosX',
          keyframes: [
            { id: 'gs4ox0', timeMs: 0, value: -1.6, easing: 'ease-in-out' },
            { id: 'gs4ox1', timeMs: 4000, value: 1.8, easing: 'ease-in-out' },
          ],
        },
      ],
    },
    soundCues: [
      { timeMs: 0, label: 'Pacific corridor fade-in', kind: 'riser' },
      { timeMs: 650, label: '$10T global impact counter', kind: 'impact' },
    ],
    layers: [
      makeLayer({
        id: 'geo-s4-globe',
        name: '3D Pacific Globe',
        kind: 'map-3d',
        x: 640,
        y: 360,
        width: 1280,
        height: 720,
        zIndex: 1,
        endMs: 4000,
        mapConfig: {
          region: 'pacific-corridor',
          style: 'globe-3d',
          highlightCountries: [
            { code: 'TW', fill: '#ef4444' },
            { code: 'JP', fill: '#38bdf8' },
            { code: 'US', fill: '#f59e0b' },
          ],
          pins: [
            { id: 'p-tw', label: 'Taiwan', lon: 121.0, lat: 23.7, color: '#ef4444', pulse: true },
            { id: 'p-tyo', label: 'Tokyo', lon: 139.7, lat: 35.7, color: '#38bdf8', pulse: false },
            { id: 'p-sf', label: 'Silicon Valley', lon: -122.1, lat: 37.4, color: '#f59e0b', pulse: true },
          ],
          routes: [
            { id: 'arc-1', fromLon: 121.0, fromLat: 23.7, toLon: 139.7, toLat: 35.7, color: '#38bdf8', glow: true },
            { id: 'arc-2', fromLon: 121.0, fromLat: 23.7, toLon: -122.1, toLat: 37.4, color: '#f97316', glow: true },
            { id: 'arc-3', fromLon: 121.0, fromLat: 23.7, toLon: 127.0, toLat: 37.5, color: '#ef4444', glow: true },
          ],
        },
        tracks: [
          {
            id: 'gs4-g-path',
            property: 'pathProgress',
            keyframes: [
              { id: 'gs4gp0', timeMs: 200, value: 0, easing: 'ease-out' },
              { id: 'gs4gp1', timeMs: 2600, value: 1, easing: 'ease-out' },
            ],
          },
        ],
      }),
      makeLayer({
        id: 'geo-s4-counter',
        name: '$10 Trillion Callout',
        kind: 'counter',
        x: 640,
        y: 360,
        width: 540,
        height: 540,
        zIndex: 5,
        color: '#ffffff',
        startMs: 600,
        endMs: 4000,
        counterConfig: {
          from: 0,
          to: 10,
          prefix: '$',
          suffix: 'T',
          decimals: 1,
          fontSize: 104,
          fontFamily: 'Plus Jakarta Sans, system-ui, sans-serif',
          subtitle: 'ESTIMATED GLOBAL GDP AT STAKE',
          dashedRing: true,
          ringColor: '#f97316',
        },
        tracks: [
          {
            id: 'gs4-c-op',
            property: 'opacity',
            keyframes: [
              { id: 'gs4co0', timeMs: 600, value: 0, easing: 'ease-out' },
              { id: 'gs4co1', timeMs: 1150, value: 1, easing: 'ease-out' },
            ],
          },
          {
            id: 'gs4-c-rev',
            property: 'revealProgress',
            keyframes: [
              { id: 'gs4cr0', timeMs: 650, value: 0, easing: 'ease-out' },
              { id: 'gs4cr1', timeMs: 2400, value: 1, easing: 'ease-out' },
            ],
          },
        ],
      }),
      makeLayer({
        id: 'geo-s4-source',
        name: 'Economic Estimate Source Note',
        kind: 'text',
        x: 640,
        y: 652,
        width: 780,
        height: 36,
        zIndex: 6,
        color: '#cbd5e1',
        startMs: 650,
        endMs: 4000,
        textConfig: {
          content: 'Source: Bloomberg Economics global semiconductor disruption estimate (illustrative)',
          fontFamily: 'IBM Plex Mono, monospace',
          fontSize: 16,
          fontWeight: 500,
          align: 'center',
          letterSpacing: 0.2,
          lineHeight: 1.2,
          revealMode: 'none',
        },
      }),
    ],
  };

  return {
    id,
    title: 'Geographic Explainer · The 100-Mile Strait',
    schemaVersion: 1,
    createdAt: now,
    updatedAt: now,
    revision: 1,
    aspectRatio: '16:9',
    width: 1280,
    height: 720,
    fps: 30,
    templateId: 'geographic-explainer',
    scenes: [scene1, scene2, scene3, scene4],
    assets: [],
    audioTracks: [],
  };
}

/**
 * Starter Template 2: Documentary Paper-Cutout Explainer
 * Inspired by Reference B (D.B. Cooper / November 24th, 1971 style):
 * Paper texture + torn-paper FIG. 01 badge + ransom cutout date + cutout jetliner along flight path
 * -> $200,000 ransom + drifting cash bills & parachutes -> Rainstorm night departure
 * -> Pinned Polaroid evidence board with red yarn strings, hand-drawn circle & "MISSING" stamp.
 */
export function createPaperCutoutDocumentaryTemplate(id: string = crypto.randomUUID()): MotionProject {
  const now = new Date().toISOString();

  const scene1: MotionScene = {
    id: 'doc-scene-1',
    name: '1. Departure · Nov 24, 1971',
    durationMs: 4000,
    background: { kind: 'paper', color: '#e9e1d2', secondaryColor: '#d5cab6', grain: 0.35 },
    transition: 'none',
    transitionDurationMs: 0,
    camera: {
      ...createDefaultCamera(),
      zoom: 1,
      tracks: [
        {
          id: 'doc-s1-cam-z',
          property: 'camZoom',
          keyframes: [
            { id: 'ds1cz0', timeMs: 0, value: 1.0, easing: 'ease-out' },
            { id: 'ds1cz1', timeMs: 4000, value: 1.04, easing: 'ease-out' },
          ],
        },
      ],
    },
    soundCues: [
      { timeMs: 0, label: 'Archival paper grain ambience', kind: 'ambience' },
      { timeMs: 550, label: 'Flight 305 departure', kind: 'whoosh' },
    ],
    layers: [
      makeLayer({
        id: 'doc-s1-tag',
        name: 'Torn Chapter Banner',
        kind: 'shape',
        x: 240,
        y: 84,
        width: 390,
        height: 54,
        zIndex: 2,
        color: '#f8fafc',
        backgroundColor: '#1c1917',
        rotation: -1.5,
        shadow: createDefaultShadow(true),
        endMs: 4000,
        shapeConfig: { shapeType: 'torn-banner' },
      }),
      makeLayer({
        id: 'doc-s1-tag-text',
        name: 'Chapter Code',
        kind: 'text',
        x: 240,
        y: 84,
        width: 360,
        height: 44,
        zIndex: 3,
        color: '#faf5eb',
        rotation: -1.5,
        endMs: 4000,
        textConfig: {
          content: 'FIG. 01 · PORTLAND → SEATTLE',
          fontFamily: 'IBM Plex Mono, monospace',
          fontSize: 16,
          fontWeight: 700,
          align: 'center',
          letterSpacing: 2,
          lineHeight: 1.2,
          revealMode: 'typewriter',
        },
        tracks: [
          {
            id: 'ds1-tag-rev',
            property: 'revealProgress',
            keyframes: [
              { id: 'ds1tr0', timeMs: 100, value: 0, easing: 'linear' },
              { id: 'ds1tr1', timeMs: 1200, value: 1, easing: 'linear' },
            ],
          },
        ],
      }),
      makeLayer({
        id: 'doc-s1-date',
        name: 'Cutout Year Title',
        kind: 'text',
        x: 640,
        y: 225,
        width: 960,
        height: 118,
        zIndex: 4,
        color: '#1c1917',
        startMs: 250,
        endMs: 4000,
        textConfig: {
          content: 'NOVEMBER 24, 1971',
          fontFamily: 'Georgia, serif',
          fontSize: 64,
          fontWeight: 900,
          align: 'center',
          letterSpacing: 4,
          lineHeight: 1.1,
          revealMode: 'cutout-ransom',
          highlightColor: '#fef3c7',
        },
        tracks: [
          {
            id: 'ds1-date-scx',
            property: 'scaleX',
            keyframes: [
              { id: 'ds1dx0', timeMs: 250, value: 0.78, easing: 'spring' },
              { id: 'ds1dx1', timeMs: 1050, value: 1, easing: 'spring' },
            ],
          },
          {
            id: 'ds1-date-scy',
            property: 'scaleY',
            keyframes: [
              { id: 'ds1dy0', timeMs: 250, value: 0.78, easing: 'spring' },
              { id: 'ds1dy1', timeMs: 1050, value: 1, easing: 'spring' },
            ],
          },
        ],
      }),
      makeLayer({
        id: 'doc-s1-tower',
        name: 'Control Tower Cutout',
        kind: 'illustration',
        x: 165,
        y: 535,
        width: 165,
        height: 220,
        zIndex: 3,
        endMs: 4000,
        illustrationConfig: {
          preset: 'control-tower',
          cutoutBorder: true,
          accentColor: '#475569',
          secondaryColor: '#e2e8f0',
        },
        tracks: [
          {
            id: 'ds1-tw-y',
            property: 'y',
            keyframes: [
              { id: 'ds1tw0', timeMs: 0, value: 645, easing: 'ease-out' },
              { id: 'ds1tw1', timeMs: 750, value: 535, easing: 'ease-out' },
            ],
          },
        ],
      }),
      makeLayer({
        id: 'doc-s1-flightpath',
        name: 'Flight Trajectory',
        kind: 'path',
        x: 0,
        y: 0,
        width: 1280,
        height: 720,
        zIndex: 4,
        endMs: 4000,
        pathConfig: {
          points: [
            { x: 420, y: 510 },
            { x: 660, y: 448 },
            { x: 900, y: 392 },
            { x: 1125, y: 342 },
          ],
          strokeColor: '#b91c1c',
          strokeWidth: 4,
          dashed: true,
          arrowHead: true,
        },
        tracks: [
          {
            id: 'ds1-fp-prog',
            property: 'pathProgress',
            keyframes: [
              { id: 'ds1fp0', timeMs: 550, value: 0, easing: 'ease-in-out' },
              { id: 'ds1fp1', timeMs: 3600, value: 1, easing: 'ease-in-out' },
            ],
          },
        ],
      }),
      makeLayer({
        id: 'doc-s1-jet',
        name: 'Flight 305 Tri-Jet',
        kind: 'illustration',
        x: 420,
        y: 510,
        width: 240,
        height: 145,
        zIndex: 6,
        startMs: 550,
        endMs: 4000,
        illustrationConfig: {
          preset: 'jet-727',
          cutoutBorder: true,
          accentColor: '#dc2626',
          secondaryColor: '#f8fafc',
          motionPath: [
            { x: 420, y: 510 },
            { x: 660, y: 448 },
            { x: 900, y: 392 },
            { x: 1125, y: 342 },
          ],
          orientToPath: true,
        },
        tracks: [
          {
            id: 'ds1-jet-path',
            property: 'pathProgress',
            keyframes: [
              { id: 'ds1jp0', timeMs: 550, value: 0, easing: 'ease-in-out' },
              { id: 'ds1jp1', timeMs: 3600, value: 1, easing: 'ease-in-out' },
            ],
          },
        ],
      }),
    ],
  };

  const scene2: MotionScene = {
    id: 'doc-scene-2',
    name: '2. The $200,000 Demand',
    durationMs: 4000,
    background: { kind: 'paper', color: '#ded6c5', secondaryColor: '#c9bea7', grain: 0.38 },
    transition: 'page-turn',
    transitionDurationMs: 550,
    camera: {
      ...createDefaultCamera(),
      zoom: 1,
      tracks: [
        {
          id: 'doc-s2-cam-z',
          property: 'camZoom',
          keyframes: [
            { id: 'ds2cz0', timeMs: 0, value: 1.0, easing: 'ease-out' },
            { id: 'ds2cz1', timeMs: 4000, value: 1.04, easing: 'ease-out' },
          ],
        },
      ],
    },
    soundCues: [
      { timeMs: 0, label: 'Paper page turn', kind: 'whoosh' },
      { timeMs: 250, label: 'Ransom amount tick', kind: 'click' },
    ],
    layers: [
      makeLayer({
        id: 'doc-s2-bills',
        name: 'Drifting Banknotes',
        kind: 'particles',
        x: 640,
        y: 360,
        width: 1280,
        height: 720,
        zIndex: 1,
        endMs: 4000,
        particlesConfig: {
          style: 'cash-bills',
          count: 24,
          speed: 0.9,
          seed: 1971,
          color: '#3f6212',
          secondaryColor: '#d9f99d',
        },
      }),
      makeLayer({
        id: 'doc-s2-ransom',
        name: '$200,000 Counter',
        kind: 'counter',
        x: 640,
        y: 190,
        width: 820,
        height: 170,
        zIndex: 5,
        color: '#1c1917',
        backgroundColor: '#fef9c3',
        borderColor: '#1c1917',
        borderWidth: 3,
        borderRadius: 6,
        rotation: -1.2,
        shadow: createDefaultShadow(true),
        startMs: 200,
        endMs: 4000,
        counterConfig: {
          from: 0,
          to: 200000,
          prefix: '$',
          fontSize: 82,
          fontFamily: 'Georgia, serif',
          subtitle: 'IN UNMARKED TWENTY-DOLLAR BILLS',
        },
        tracks: [
          {
            id: 'ds2-cnt-rev',
            property: 'revealProgress',
            keyframes: [
              { id: 'ds2cr0', timeMs: 250, value: 0, easing: 'ease-out' },
              { id: 'ds2cr1', timeMs: 2100, value: 1, easing: 'ease-out' },
            ],
          },
        ],
      }),
      makeLayer({
        id: 'doc-s2-briefcase',
        name: 'Cutout Briefcase',
        kind: 'illustration',
        x: 330,
        y: 485,
        width: 240,
        height: 195,
        zIndex: 4,
        rotation: -6,
        startMs: 350,
        endMs: 4000,
        illustrationConfig: {
          preset: 'briefcase',
          cutoutBorder: true,
          accentColor: '#5c3a21',
          secondaryColor: '#eab308',
        },
        tracks: [
          {
            id: 'ds2-bc-scx',
            property: 'scaleX',
            keyframes: [
              { id: 'ds2bx0', timeMs: 350, value: 0.4, easing: 'spring' },
              { id: 'ds2bx1', timeMs: 1150, value: 1, easing: 'spring' },
            ],
          },
          {
            id: 'ds2-bc-scy',
            property: 'scaleY',
            keyframes: [
              { id: 'ds2by0', timeMs: 350, value: 0.4, easing: 'spring' },
              { id: 'ds2by1', timeMs: 1150, value: 1, easing: 'spring' },
            ],
          },
        ],
      }),
      makeLayer({
        id: 'doc-s2-cash',
        name: 'Cash Stack Cutout',
        kind: 'illustration',
        x: 640,
        y: 495,
        width: 220,
        height: 155,
        zIndex: 5,
        rotation: 4,
        startMs: 650,
        endMs: 4000,
        illustrationConfig: {
          preset: 'cash-stack',
          cutoutBorder: true,
          accentColor: '#365314',
          secondaryColor: '#ecfccb',
          label: '$20',
        },
        tracks: [
          {
            id: 'ds2-cs-y',
            property: 'y',
            keyframes: [
              { id: 'ds2cy0', timeMs: 650, value: 640, easing: 'spring' },
              { id: 'ds2cy1', timeMs: 1450, value: 495, easing: 'spring' },
            ],
          },
        ],
      }),
      makeLayer({
        id: 'doc-s2-chute',
        name: 'Parachute Cutout',
        kind: 'illustration',
        x: 950,
        y: 470,
        width: 220,
        height: 220,
        zIndex: 5,
        rotation: 8,
        startMs: 950,
        endMs: 4000,
        illustrationConfig: {
          preset: 'parachute',
          cutoutBorder: true,
          accentColor: '#ea580c',
          secondaryColor: '#fef3c7',
        },
        tracks: [
          {
            id: 'ds2-ch-y',
            property: 'y',
            keyframes: [
              { id: 'ds2chy0', timeMs: 950, value: 330, easing: 'ease-out' },
              { id: 'ds2chy1', timeMs: 2200, value: 470, easing: 'ease-out' },
            ],
          },
        ],
      }),
      makeLayer({
        id: 'doc-s2-source',
        name: 'Archival Case Source Note',
        kind: 'text',
        x: 640,
        y: 650,
        width: 720,
        height: 36,
        zIndex: 6,
        color: '#292524',
        startMs: 300,
        endMs: 4000,
        textConfig: {
          content: 'Source: FBI NORJAK Archival Case Summary · November 24, 1971',
          fontFamily: 'IBM Plex Mono, monospace',
          fontSize: 16,
          fontWeight: 600,
          align: 'center',
          letterSpacing: 0.3,
          lineHeight: 1.2,
          revealMode: 'none',
        },
      }),
    ],
  };

  const scene3: MotionScene = {
    id: 'doc-scene-3',
    name: '3. Into the Storm',
    durationMs: 4000,
    background: { kind: 'gradient', color: '#1e293b', secondaryColor: '#0f172a', grain: 0.2 },
    transition: 'fade',
    transitionDurationMs: 450,
    camera: {
      ...createDefaultCamera(),
      zoom: 1,
      tracks: [
        {
          id: 'doc-s3-cam-z',
          property: 'camZoom',
          keyframes: [
            { id: 'ds3cz0', timeMs: 0, value: 1.0, easing: 'ease-in-out' },
            { id: 'ds3cz1', timeMs: 4000, value: 1.05, easing: 'ease-in-out' },
          ],
        },
      ],
    },
    soundCues: [
      { timeMs: 0, label: 'Night storm rain bed', kind: 'ambience' },
      { timeMs: 450, label: 'Teletype altitude log', kind: 'click' },
    ],
    layers: [
      makeLayer({
        id: 'doc-s3-rain',
        name: 'Night Rain',
        kind: 'particles',
        x: 640,
        y: 360,
        width: 1280,
        height: 720,
        zIndex: 2,
        endMs: 4000,
        particlesConfig: {
          style: 'rain',
          count: 65,
          speed: 1.5,
          seed: 305,
          color: '#cbd5e1',
        },
      }),
      makeLayer({
        id: 'doc-s3-cloud1',
        name: 'Storm Cloud Left',
        kind: 'illustration',
        x: 290,
        y: 165,
        width: 310,
        height: 175,
        zIndex: 3,
        endMs: 4000,
        illustrationConfig: { preset: 'storm-cloud', cutoutBorder: true, accentColor: '#94a3b8', secondaryColor: '#475569' },
        tracks: [
          {
            id: 'ds3-c1-x',
            property: 'x',
            keyframes: [
              { id: 'ds3c10', timeMs: 0, value: 250, easing: 'linear' },
              { id: 'ds3c11', timeMs: 4000, value: 340, easing: 'linear' },
            ],
          },
        ],
      }),
      makeLayer({
        id: 'doc-s3-cloud2',
        name: 'Storm Cloud Right',
        kind: 'illustration',
        x: 980,
        y: 190,
        width: 340,
        height: 185,
        zIndex: 3,
        endMs: 4000,
        illustrationConfig: { preset: 'storm-cloud', cutoutBorder: true, accentColor: '#64748b', secondaryColor: '#334155' },
        tracks: [
          {
            id: 'ds3-c2-x',
            property: 'x',
            keyframes: [
              { id: 'ds3c20', timeMs: 0, value: 1030, easing: 'linear' },
              { id: 'ds3c21', timeMs: 4000, value: 930, easing: 'linear' },
            ],
          },
        ],
      }),
      makeLayer({
        id: 'doc-s3-path',
        name: 'Night Vector Trail',
        kind: 'path',
        x: 0,
        y: 0,
        width: 1280,
        height: 720,
        zIndex: 4,
        endMs: 4000,
        pathConfig: {
          points: [
            { x: 110, y: 420 },
            { x: 460, y: 370 },
            { x: 840, y: 395 },
            { x: 1170, y: 350 },
          ],
          strokeColor: '#f8fafc',
          strokeWidth: 3.5,
          dashed: true,
        },
        tracks: [
          {
            id: 'ds3-p-prog',
            property: 'pathProgress',
            keyframes: [
              { id: 'ds3p0', timeMs: 0, value: 0, easing: 'linear' },
              { id: 'ds3p1', timeMs: 3800, value: 1, easing: 'linear' },
            ],
          },
        ],
      }),
      makeLayer({
        id: 'doc-s3-jet',
        name: 'Storm Flight 305',
        kind: 'illustration',
        x: 110,
        y: 420,
        width: 245,
        height: 150,
        zIndex: 6,
        endMs: 4000,
        illustrationConfig: {
          preset: 'jet-727',
          cutoutBorder: true,
          accentColor: '#dc2626',
          secondaryColor: '#f1f5f9',
          motionPath: [
            { x: 110, y: 420 },
            { x: 460, y: 370 },
            { x: 840, y: 395 },
            { x: 1170, y: 350 },
          ],
          orientToPath: true,
        },
        tracks: [
          {
            id: 'ds3-j-prog',
            property: 'pathProgress',
            keyframes: [
              { id: 'ds3j0', timeMs: 0, value: 0, easing: 'linear' },
              { id: 'ds3j1', timeMs: 3800, value: 1, easing: 'linear' },
            ],
          },
        ],
      }),
      makeLayer({
        id: 'doc-s3-caption',
        name: 'Altitude Callout',
        kind: 'text',
        x: 640,
        y: 605,
        width: 820,
        height: 62,
        zIndex: 7,
        color: '#f8fafc',
        backgroundColor: 'rgba(15, 23, 42, 0.85)',
        borderColor: '#dc2626',
        borderWidth: 2,
        borderRadius: 6,
        startMs: 400,
        endMs: 4000,
        textConfig: {
          content: '8:13 PM · 10,000 FEET · AFT AIRSTAIR LOWERED',
          fontFamily: 'IBM Plex Mono, monospace',
          fontSize: 22,
          fontWeight: 700,
          align: 'center',
          letterSpacing: 1.5,
          lineHeight: 1.2,
          revealMode: 'typewriter',
        },
        tracks: [
          {
            id: 'ds3-cap-rev',
            property: 'revealProgress',
            keyframes: [
              { id: 'ds3cr0', timeMs: 450, value: 0, easing: 'linear' },
              { id: 'ds3cr1', timeMs: 2200, value: 1, easing: 'linear' },
            ],
          },
        ],
      }),
    ],
  };

  const scene4: MotionScene = {
    id: 'doc-scene-4',
    name: '4. Evidence Board · Cold Case',
    durationMs: 4000,
    background: { kind: 'paper', color: '#c8b496', secondaryColor: '#b09978', grain: 0.42 },
    transition: 'wipe-left',
    transitionDurationMs: 500,
    camera: {
      ...createDefaultCamera(),
      zoom: 1,
      tracks: [
        {
          id: 'doc-s4-cam-z',
          property: 'camZoom',
          keyframes: [
            { id: 'ds4cz0', timeMs: 0, value: 1.02, easing: 'ease-out' },
            { id: 'ds4cz1', timeMs: 4000, value: 1.0, easing: 'ease-out' },
          ],
        },
      ],
    },
    soundCues: [
      { timeMs: 0, label: 'Evidence board reveal', kind: 'whoosh' },
      { timeMs: 1900, label: 'MISSING ink stamp thud', kind: 'stamp' },
    ],
    layers: [
      makeLayer({
        id: 'doc-s4-yarn1',
        name: 'Red Yarn Connector',
        kind: 'path',
        x: 0,
        y: 0,
        width: 1280,
        height: 720,
        zIndex: 4,
        startMs: 700,
        endMs: 4000,
        pathConfig: {
          points: [
            { x: 270, y: 215 },
            { x: 640, y: 205 },
            { x: 1005, y: 225 },
          ],
          strokeColor: '#b91c1c',
          strokeWidth: 4,
          dashed: false,
          glow: false,
        },
        tracks: [
          {
            id: 'ds4-y1-prog',
            property: 'pathProgress',
            keyframes: [
              { id: 'ds4y0', timeMs: 700, value: 0, easing: 'ease-in-out' },
              { id: 'ds4y1', timeMs: 2100, value: 1, easing: 'ease-in-out' },
            ],
          },
        ],
      }),
      makeLayer({
        id: 'doc-s4-ev1',
        name: 'Evidence Card · Flight 305',
        kind: 'evidence-card',
        x: 270,
        y: 370,
        width: 290,
        height: 350,
        zIndex: 2,
        rotation: -5,
        shadow: createDefaultShadow(true),
        startMs: 100,
        endMs: 4000,
        evidenceConfig: {
          title: 'EXHIBIT A · 727-100',
          subtitle: 'Recovered rear airstair log',
          dateStamp: 'NOV 1971',
          illustrationPreset: 'jet-727',
          pinColor: '#dc2626',
          tapeAngle: -14,
        },
        tracks: [
          {
            id: 'ds4-e1-sc',
            property: 'scaleX',
            keyframes: [
              { id: 'ds4e10', timeMs: 100, value: 0.75, easing: 'spring' },
              { id: 'ds4e11', timeMs: 750, value: 1, easing: 'spring' },
            ],
          },
          {
            id: 'ds4-e1-scy',
            property: 'scaleY',
            keyframes: [
              { id: 'ds4e1y0', timeMs: 100, value: 0.75, easing: 'spring' },
              { id: 'ds4e1y1', timeMs: 750, value: 1, easing: 'spring' },
            ],
          },
        ],
      }),
      makeLayer({
        id: 'doc-s4-ev2',
        name: 'Evidence Card · Ransom Bills',
        kind: 'evidence-card',
        x: 640,
        y: 355,
        width: 300,
        height: 360,
        zIndex: 3,
        rotation: 2.5,
        shadow: createDefaultShadow(true),
        startMs: 350,
        endMs: 4000,
        evidenceConfig: {
          title: 'EXHIBIT B · $5,800 FOUND',
          subtitle: 'Tena Bar riverbank · 1980',
          dateStamp: 'FEB 1980',
          illustrationPreset: 'cash-stack',
          pinColor: '#b91c1c',
          tapeAngle: 12,
          showRedCircle: true,
        },
        tracks: [
          {
            id: 'ds4-e2-sc',
            property: 'scaleX',
            keyframes: [
              { id: 'ds4e20', timeMs: 350, value: 0.75, easing: 'spring' },
              { id: 'ds4e21', timeMs: 1000, value: 1, easing: 'spring' },
            ],
          },
          {
            id: 'ds4-e2-scy',
            property: 'scaleY',
            keyframes: [
              { id: 'ds4e2y0', timeMs: 350, value: 0.75, easing: 'spring' },
              { id: 'ds4e2y1', timeMs: 1000, value: 1, easing: 'spring' },
            ],
          },
        ],
      }),
      makeLayer({
        id: 'doc-s4-ev3',
        name: 'Evidence Card · Parachute',
        kind: 'evidence-card',
        x: 1005,
        y: 375,
        width: 290,
        height: 350,
        zIndex: 2,
        rotation: 5.5,
        shadow: createDefaultShadow(true),
        startMs: 600,
        endMs: 4000,
        evidenceConfig: {
          title: 'EXHIBIT C · CHUTE PACK',
          subtitle: 'No confirmed landing site',
          dateStamp: 'UNSOLVED',
          illustrationPreset: 'parachute',
          pinColor: '#dc2626',
          tapeAngle: -8,
        },
        tracks: [
          {
            id: 'ds4-e3-sc',
            property: 'scaleX',
            keyframes: [
              { id: 'ds4e30', timeMs: 600, value: 0.75, easing: 'spring' },
              { id: 'ds4e31', timeMs: 1250, value: 1, easing: 'spring' },
            ],
          },
          {
            id: 'ds4-e3-scy',
            property: 'scaleY',
            keyframes: [
              { id: 'ds4e3y0', timeMs: 600, value: 0.75, easing: 'spring' },
              { id: 'ds4e3y1', timeMs: 1250, value: 1, easing: 'spring' },
            ],
          },
        ],
      }),
      makeLayer({
        id: 'doc-s4-stamp',
        name: 'MISSING Rubber Stamp',
        kind: 'stamp',
        x: 640,
        y: 590,
        width: 440,
        height: 126,
        zIndex: 8,
        rotation: -7,
        startMs: 1900,
        endMs: 4000,
        stampConfig: {
          text: 'MISSING',
          subtext: 'FBI CASE #NORJAK · UNSOLVED',
          inkColor: '#b91c1c',
          distressed: true,
        },
        tracks: [
          {
            id: 'ds4-st-scx',
            property: 'scaleX',
            keyframes: [
              { id: 'ds4stx0', timeMs: 1900, value: 2.1, easing: 'spring' },
              { id: 'ds4stx1', timeMs: 2400, value: 1, easing: 'spring' },
            ],
          },
          {
            id: 'ds4-st-scy',
            property: 'scaleY',
            keyframes: [
              { id: 'ds4sty0', timeMs: 1900, value: 2.1, easing: 'spring' },
              { id: 'ds4sty1', timeMs: 2400, value: 1, easing: 'spring' },
            ],
          },
          {
            id: 'ds4-st-op',
            property: 'opacity',
            keyframes: [
              { id: 'ds4sto0', timeMs: 1900, value: 0, easing: 'ease-out' },
              { id: 'ds4sto1', timeMs: 2100, value: 0.94, easing: 'ease-out' },
            ],
          },
        ],
      }),
    ],
  };

  return {
    id,
    title: 'Documentary Cutout · Flight 305',
    schemaVersion: 1,
    createdAt: now,
    updatedAt: now,
    revision: 1,
    aspectRatio: '16:9',
    width: 1280,
    height: 720,
    fps: 30,
    templateId: 'paper-cutout-documentary',
    scenes: [scene1, scene2, scene3, scene4],
    assets: [],
    audioTracks: [],
  };
}

export function createBalanced2DAssetShowcaseVariant(
  sourceScenes: MotionScene[],
  width: number,
  height: number,
  aspectRatio: MotionProject['aspectRatio'],
): MotionScene[] {
  if (aspectRatio === '16:9' || aspectRatio === '21:9') {
    const scale = height / 720;
    const itemX = [width * 0.203125, width * 0.5, width * 0.796875];
    return sourceScenes.map(scene => {
      const illustrations = scene.layers.filter(layer => layer.kind === 'illustration');
      return {
        ...scene,
        layers: scene.layers.map(layer => {
          if (layer.id === `${scene.id}-title`) {
            return { ...layer, x: width / 2, y: height * 0.132, width: 1000 * scale, height: 70 * scale,
              textConfig: layer.textConfig ? { ...layer.textConfig, fontSize: Math.round(40 * scale) } : layer.textConfig };
          }
          const illustrationIndex = illustrations.findIndex(item => item.id === layer.id);
          if (illustrationIndex >= 0) {
            return { ...layer, x: itemX[illustrationIndex], y: height * 0.528,
              width: 230 * scale, height: 225 * scale };
          }
          if (layer.id.endsWith('-label')) {
            const itemId = layer.id.slice(scene.id.length + 1, -'-label'.length);
            const illustrationIndex = illustrations.findIndex(item => item.id === `${scene.id}-${itemId}`);
            if (illustrationIndex >= 0) {
              return { ...layer, x: itemX[illustrationIndex], y: height * 0.785,
                width: 280 * scale, height: 48 * scale,
                textConfig: layer.textConfig ? { ...layer.textConfig, fontSize: Math.round(34 * scale) } : layer.textConfig };
            }
          }
          return layer;
        }),
      };
    });
  }

  const layout = aspectRatio === '9:16'
    ? {
        headingY: height * 0.105, headingWidth: width * 0.86, headingHeight: height * 0.059,
        itemX: [width / 2, width / 2, width / 2], itemY: [height * 0.305, height * 0.547, height * 0.789],
        itemWidth: width * 0.347, itemHeight: height * 0.164, labelOffset: height * 0.113,
        labelWidth: width * 0.694, labelHeight: height * 0.042, fontScale: height / 1280,
      }
    : aspectRatio === '1:1'
      ? {
          headingY: height * 0.134, headingWidth: width * 0.834, headingHeight: height * 0.07,
          itemX: [width * 0.296, width * 0.704, width * 0.5], itemY: [height * 0.398, height * 0.398, height * 0.745],
          itemWidth: width * 0.213, itemHeight: height * 0.199, labelOffset: height * 0.134,
          labelWidth: width * 0.361, labelHeight: height * 0.05, fontScale: height / 1080,
        }
      : {
          headingY: height * 0.106, headingWidth: width * 0.88, headingHeight: height * 0.067,
          itemX: [width / 2, width / 2, width / 2], itemY: [height * 0.31, height * 0.565, height * 0.82],
          itemWidth: width * 0.255, itemHeight: height * 0.176, labelOffset: height * 0.12,
          labelWidth: width * 0.694, labelHeight: height * 0.046, fontScale: height / 1080,
        };

  return sourceScenes.map(scene => {
    const heading = scene.layers.find(layer => layer.id === `${scene.id}-title`);
    const illustrations = scene.layers.filter(layer => layer.kind === 'illustration');
    return {
      ...scene,
      layers: scene.layers.map(layer => {
        if (heading && layer.id === heading.id) {
          return { ...layer, x: width / 2, y: layout.headingY, width: layout.headingWidth, height: layout.headingHeight,
            textConfig: layer.textConfig ? { ...layer.textConfig, fontSize: Math.round(40 * layout.fontScale) } : layer.textConfig };
        }
        const illustrationIndex = illustrations.findIndex(item => item.id === layer.id);
        if (illustrationIndex >= 0) {
          return { ...layer, x: layout.itemX[illustrationIndex], y: layout.itemY[illustrationIndex],
            width: layout.itemWidth, height: layout.itemHeight };
        }
        if (layer.id.endsWith('-label')) {
          const itemId = layer.id.slice(scene.id.length + 1, -'-label'.length);
          const illustrationIndex = illustrations.findIndex(item => item.id === `${scene.id}-${itemId}`);
          if (illustrationIndex >= 0) {
            return { ...layer, x: layout.itemX[illustrationIndex], y: layout.itemY[illustrationIndex] + layout.labelOffset,
              width: layout.labelWidth, height: layout.labelHeight,
              textConfig: layer.textConfig ? { ...layer.textConfig, fontSize: Math.round(34 * layout.fontScale) } : layer.textConfig };
          }
        }
        return layer;
      }),
    };
  });
}

export function createBalanced2DAssetShowcaseTemplate(id: string = crypto.randomUUID()): MotionProject {
  const project = createBlankMotionProject(id);
  const scene = (
    sceneId: string,
    name: string,
    presets: Array<{ id: string; name: string; preset: NonNullable<MotionLayer['illustrationConfig']>['preset']; x: number; accent: string; secondary: string }>,
    background: { color: string; secondaryColor: string },
  ): MotionScene => ({
    id: sceneId,
    name,
    durationMs: 5200,
    background: { kind: 'dark-atlas', ...background, grain: 0.035 },
    transition: 'crossfade',
    transitionDurationMs: 420,
    camera: {
      ...createDefaultCamera(),
      zoom: 1,
      tracks: [
        {
          id: `${sceneId}-cam-z`,
          property: 'camZoom',
          keyframes: [
            { id: `${sceneId}-cz0`, timeMs: 0, value: 1.0, easing: 'ease-in-out' },
            { id: `${sceneId}-cz1`, timeMs: 5200, value: 1.04, easing: 'ease-in-out' },
          ],
        },
      ],
    },
    soundCues: [
      { timeMs: 0, label: `${name} chapter entrance`, kind: 'whoosh' },
      { timeMs: 420, label: 'Illustration triad reveal', kind: 'ping' },
    ],
    layers: [
      makeLayer({
        id: `${sceneId}-title`,
        name: 'Scene Heading',
        kind: 'text',
        x: 640,
        y: 95,
        width: 1000,
        height: 70,
        zIndex: 5,
        endMs: 5200,
        color: '#f8fafc',
        textConfig: {
          content: name.toUpperCase(),
          fontFamily: 'Plus Jakarta Sans, system-ui, sans-serif',
          fontSize: 40,
          fontWeight: 800,
          align: 'center',
          letterSpacing: 2,
          lineHeight: 1.1,
          revealMode: 'word',
        },
        tracks: [
          {
            id: `${sceneId}-title-rev`,
            property: 'revealProgress',
            keyframes: [
              { id: `${sceneId}-tr0`, timeMs: 0, value: 0, easing: 'ease-out' },
              { id: `${sceneId}-tr1`, timeMs: 700, value: 1, easing: 'ease-out' },
            ],
          },
        ],
      }),
      ...presets.flatMap((item, itemIndex) => {
        const enterStart = 180 + itemIndex * 220;
        const enterEnd = enterStart + 520;
        return [
          makeLayer({
            id: `${sceneId}-${item.id}`,
            name: item.name,
            kind: 'illustration',
            x: item.x,
            y: 380,
            width: 230,
            height: 225,
            zIndex: 2,
            endMs: 5200,
            shadow: createDefaultShadow(true),
            illustrationConfig: {
              preset: item.preset,
              cutoutBorder: true,
              accentColor: item.accent,
              secondaryColor: item.secondary,
            },
            tracks: [
              {
                id: `${sceneId}-${item.id}-op`,
                property: 'opacity',
                keyframes: [
                  { id: `${sceneId}-${item.id}-op0`, timeMs: enterStart, value: 0, easing: 'ease-out' },
                  { id: `${sceneId}-${item.id}-op1`, timeMs: enterEnd, value: 1, easing: 'ease-out' },
                ],
              },
              {
                id: `${sceneId}-${item.id}-sx`,
                property: 'scaleX',
                keyframes: [
                  { id: `${sceneId}-${item.id}-sx0`, timeMs: enterStart, value: 0.9, easing: 'ease-out' },
                  { id: `${sceneId}-${item.id}-sx1`, timeMs: enterEnd, value: 1, easing: 'ease-out' },
                ],
              },
              {
                id: `${sceneId}-${item.id}-sy`,
                property: 'scaleY',
                keyframes: [
                  { id: `${sceneId}-${item.id}-sy0`, timeMs: enterStart, value: 0.9, easing: 'ease-out' },
                  { id: `${sceneId}-${item.id}-sy1`, timeMs: enterEnd, value: 1, easing: 'ease-out' },
                ],
              },
            ],
          }),
          makeLayer({
            id: `${sceneId}-${item.id}-label`,
            name: `${item.name} Label`,
            kind: 'text',
            x: item.x,
            y: 565,
            width: 280,
            height: 48,
            zIndex: 4,
            endMs: 5200,
            color: '#f8fafc',
            textConfig: {
              content: item.name.toUpperCase(),
              fontFamily: 'Plus Jakarta Sans, system-ui, sans-serif',
              fontSize: 34,
              fontWeight: 800,
              align: 'center',
              letterSpacing: 1.2,
              lineHeight: 1.1,
              revealMode: 'word',
            },
            tracks: [
              {
                id: `${sceneId}-${item.id}-lbl-op`,
                property: 'opacity',
                keyframes: [
                  { id: `${sceneId}-${item.id}-lo0`, timeMs: enterStart + 140, value: 0, easing: 'ease-out' },
                  { id: `${sceneId}-${item.id}-lo1`, timeMs: enterEnd + 140, value: 1, easing: 'ease-out' },
                ],
              },
            ],
          }),
        ];
      }),
    ],
  });

  project.title = 'Balanced 2D Asset Showcase';
  project.templateId = 'balanced-2d-asset-showcase';
  project.scenes = [
    scene('asset-people', 'People & Professions', [
      { id: 'doctor', name: 'Doctor', preset: 'person-doctor', x: 260, accent: '#0f766e', secondary: '#e8b995' },
      { id: 'farmer', name: 'Farmer', preset: 'person-farmer', x: 640, accent: '#65a30d', secondary: '#c58f68' },
      { id: 'student', name: 'Student', preset: 'person-student', x: 1020, accent: '#7c3aed', secondary: '#d9aa87' },
    ], { color: '#102a43', secondaryColor: '#1e3a5f' }),
    scene('asset-nature', 'Wildlife & Nature', [
      { id: 'elephant', name: 'Elephant', preset: 'animal-elephant', x: 260, accent: '#64748b', secondary: '#cbd5e1' },
      { id: 'tree', name: 'Tree', preset: 'nature-tree', x: 640, accent: '#15803d', secondary: '#86efac' },
      { id: 'bird', name: 'Songbird', preset: 'animal-bird', x: 1020, accent: '#0ea5e9', secondary: '#facc15' },
    ], { color: '#123524', secondaryColor: '#166534' }),
    scene('asset-everyday', 'Everyday Life & Commerce', [
      { id: 'apple', name: 'Apple', preset: 'food-apple', x: 260, accent: '#dc2626', secondary: '#fca5a5' },
      { id: 'book', name: 'Book', preset: 'everyday-book', x: 640, accent: '#7c3aed', secondary: '#c4b5fd' },
      { id: 'store', name: 'Storefront', preset: 'business-storefront', x: 1020, accent: '#0f766e', secondary: '#99f6e4' },
    ], { color: '#312e2b', secondaryColor: '#57534e' }),
    scene('asset-science', 'Science & Technology', [
      { id: 'dna', name: 'DNA', preset: 'science-dna', x: 260, accent: '#0d9488', secondary: '#67e8f9' },
      { id: 'server', name: 'Server Rack', preset: 'technology-server', x: 640, accent: '#334155', secondary: '#38bdf8' },
      { id: 'car', name: 'Passenger Car', preset: 'vehicle-car', x: 1020, accent: '#dc2626', secondary: '#cbd5e1' },
    ], { color: '#101827', secondaryColor: '#263449' }),
  ];
  project.aspectVariants = {
    '9:16': { width: 720, height: 1280, scenes: createBalanced2DAssetShowcaseVariant(project.scenes, 720, 1280, '9:16') },
    '1:1': { width: 1080, height: 1080, scenes: createBalanced2DAssetShowcaseVariant(project.scenes, 1080, 1080, '1:1') },
    '4:5': { width: 864, height: 1080, scenes: createBalanced2DAssetShowcaseVariant(project.scenes, 864, 1080, '4:5') },
    '21:9': { width: 1920, height: 822, scenes: createBalanced2DAssetShowcaseVariant(project.scenes, 1920, 822, '21:9') },
  };
  return project;
}

export function createBlankMotionProject(id: string = crypto.randomUUID()): MotionProject {
  const now = new Date().toISOString();
  return {
    id,
    title: 'Untitled Motion Project',
    schemaVersion: 1,
    createdAt: now,
    updatedAt: now,
    revision: 1,
    aspectRatio: '16:9',
    width: 1280,
    height: 720,
    fps: 30,
    templateId: 'blank',
    scenes: [
      {
        id: 'scene-1',
        name: 'Scene 1 · Intro',
        durationMs: 6000,
        background: { kind: 'dark-atlas', color: '#0f172a', secondaryColor: '#1e293b', grain: 0.05 },
        transition: 'none',
        transitionDurationMs: 0,
        camera: createDefaultCamera(),
        layers: [
          makeLayer({
            id: 'blank-title',
            name: 'Headline',
            kind: 'text',
            x: 640,
            y: 330,
            width: 900,
            height: 110,
            zIndex: 2,
            color: '#f8fafc',
            endMs: 6000,
            textConfig: {
              content: 'YOUR STORY IN MOTION',
              fontFamily: 'Plus Jakarta Sans, system-ui, sans-serif',
              fontSize: 56,
              fontWeight: 800,
              align: 'center',
              letterSpacing: 1.2,
              lineHeight: 1.15,
              revealMode: 'word',
            },
            tracks: [
              {
                id: 'bt-rev',
                property: 'revealProgress',
                keyframes: [
                  { id: 'btr0', timeMs: 200, value: 0, easing: 'ease-out' },
                  { id: 'btr1', timeMs: 1800, value: 1, easing: 'ease-out' },
                ],
              },
            ],
          }),
          makeLayer({
            id: 'blank-sub',
            name: 'Subtitle',
            kind: 'text',
            x: 640,
            y: 425,
            width: 700,
            height: 54,
            zIndex: 3,
            color: '#94a3b8',
            startMs: 700,
            endMs: 6000,
            textConfig: {
              content: 'Add maps, 3D scenes, cutouts, charts, and keyframes below.',
              fontFamily: 'Plus Jakarta Sans, system-ui, sans-serif',
              fontSize: 22,
              fontWeight: 500,
              align: 'center',
              letterSpacing: 0.2,
              lineHeight: 1.3,
              revealMode: 'none',
            },
            tracks: [
              {
                id: 'bs-op',
                property: 'opacity',
                keyframes: [
                  { id: 'bso0', timeMs: 700, value: 0, easing: 'ease-out' },
                  { id: 'bs1', timeMs: 1500, value: 1, easing: 'ease-out' },
                ],
              },
            ],
          }),
        ],
      },
    ],
    assets: [],
    audioTracks: [],
  };
}
