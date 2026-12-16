import { createDefaultShadow, type MotionLayer, type MotionProject } from './motionTypes';

export type CreativeBlockCategory =
  | 'broadcast'
  | 'explainer'
  | 'social'
  | 'infographics'
  | 'cinematic'
  | 'spatial';

export interface CreativeBlockDefinition {
  id: string;
  label: string;
  description: string;
  category: CreativeBlockCategory;
  buildLayers: (project: MotionProject, sceneDurationMs: number, baseZIndex: number, playheadMs: number) => MotionLayer[];
}

function makeId(prefix: string): string {
  const rand = typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID().slice(0, 8)
    : Math.random().toString(36).slice(2, 10);
  return `${prefix}-${rand}`;
}

function baseLayer(
  project: MotionProject,
  startMs: number,
  endMs: number,
  zIndex: number,
  overrides: Partial<MotionLayer>,
): MotionLayer {
  return {
    id: makeId('blk'),
    name: 'Block Layer',
    kind: 'shape',
    x: Math.round(project.width / 2),
    y: Math.round(project.height / 2),
    width: 320,
    height: 120,
    scaleX: 1,
    scaleY: 1,
    rotation: 0,
    opacity: 1,
    anchorX: 0.5,
    anchorY: 0.5,
    zIndex,
    color: '#ffffff',
    backgroundColor: 'transparent',
    borderColor: 'transparent',
    borderWidth: 0,
    borderRadius: 10,
    shadow: createDefaultShadow(false),
    blur: 0,
    mask: 'none',
    blendMode: 'source-over',
    clipOverflow: false,
    visible: true,
    locked: false,
    startMs,
    endMs,
    tracks: [],
    ...overrides,
  };
}

export const MOTION_CREATIVE_BLOCKS: CreativeBlockDefinition[] = [
  {
    id: 'lower-third',
    label: 'Lower-Third Chyron',
    description: 'Broadcast speaker name & role bar with slide-in animation',
    category: 'broadcast',
    buildLayers: (project, dur, z, playhead) => {
      const start = Math.max(0, Math.min(dur - 800, playhead));
      const w = Math.round(Math.min(540, project.width * 0.56));
      const x = Math.round(w / 2 + project.width * 0.05);
      const y = Math.round(project.height * 0.84);
      return [
        baseLayer(project, start, dur, z, {
          name: 'Lower-Third Bar',
          kind: 'shape',
          x,
          y,
          width: w,
          height: 84,
          backgroundColor: 'rgba(15, 23, 42, 0.92)',
          borderColor: '#38bdf8',
          borderWidth: 0,
          borderRadius: 8,
          shadow: createDefaultShadow(true),
          shapeConfig: {
            shapeType: 'lower-third',
            accentColor: '#ef4444',
            label: 'DR. ELENA VANCE',
            sublabel: 'CHIEF CLIMATE ANALYST · GENEVA',
          },
          tracks: [
            {
              id: makeId('trk'),
              property: 'x',
              keyframes: [
                { id: makeId('kf'), timeMs: start, value: x - 140, easing: 'ease-out' },
                { id: makeId('kf'), timeMs: Math.min(dur, start + 520), value: x, easing: 'ease-out' },
              ],
            },
            {
              id: makeId('trk'),
              property: 'opacity',
              keyframes: [
                { id: makeId('kf'), timeMs: start, value: 0, easing: 'ease-out' },
                { id: makeId('kf'), timeMs: Math.min(dur, start + 420), value: 1, easing: 'ease-out' },
              ],
            },
          ],
        }),
      ];
    },
  },
  {
    id: 'news-ticker',
    label: 'Breaking News Ticker',
    description: 'Full-width newsroom headline bar with live tag',
    category: 'broadcast',
    buildLayers: (project, dur, z, playhead) => {
      const start = Math.max(0, Math.min(dur - 800, playhead));
      const y = Math.round(project.height - 36);
      return [
        baseLayer(project, start, dur, z, {
          name: 'Ticker Strip',
          kind: 'shape',
          x: Math.round(project.width / 2),
          y,
          width: project.width,
          height: 48,
          backgroundColor: '#0f172a',
          borderColor: '#dc2626',
          borderWidth: 2,
          borderRadius: 0,
          shapeConfig: { shapeType: 'rect' },
        }),
        baseLayer(project, start, dur, z + 1, {
          name: 'Breaking Tag',
          kind: 'shape',
          x: 78,
          y,
          width: 128,
          height: 36,
          backgroundColor: '#dc2626',
          color: '#ffffff',
          borderRadius: 4,
          shapeConfig: { shapeType: 'badge', label: 'BREAKING' },
        }),
        baseLayer(project, start, dur, z + 2, {
          name: 'Ticker Headline',
          kind: 'text',
          x: Math.round(project.width * 0.56),
          y,
          width: Math.round(project.width * 0.78),
          height: 38,
          color: '#f8fafc',
          textConfig: {
            content: 'GLOBAL RENEWABLE CAPACITY SURGES 34% YEAR-OVER-YEAR AS STORAGE COSTS DROP',
            fontFamily: 'IBM Plex Mono, monospace',
            fontSize: Math.max(15, Math.round(project.width * 0.014)),
            fontWeight: 700,
            align: 'left',
            letterSpacing: 0.6,
            lineHeight: 1.2,
            revealMode: 'typewriter',
            uppercase: true,
          },
          tracks: [
            {
              id: makeId('trk'),
              property: 'revealProgress',
              keyframes: [
                { id: makeId('kf'), timeMs: start, value: 0, easing: 'linear' },
                { id: makeId('kf'), timeMs: Math.min(dur, start + 2200), value: 1, easing: 'linear' },
              ],
            },
          ],
        }),
      ];
    },
  },
  {
    id: 'chapter-title',
    label: 'Cinematic Chapter Card',
    description: 'Editorial chapter number, divider rule, and bold headline',
    category: 'cinematic',
    buildLayers: (project, dur, z, playhead) => {
      const start = Math.max(0, Math.min(dur - 800, playhead));
      const cx = Math.round(project.width / 2);
      const cy = Math.round(project.height / 2);
      return [
        baseLayer(project, start, dur, z, {
          name: 'Chapter Eyebrow',
          kind: 'text',
          x: cx,
          y: Math.round(cy - 68),
          width: Math.round(project.width * 0.7),
          height: 36,
          color: '#38bdf8',
          textConfig: {
            content: 'CHAPTER 01 · ORIGINS',
            fontFamily: 'IBM Plex Mono, monospace',
            fontSize: 18,
            fontWeight: 700,
            align: 'center',
            letterSpacing: 4,
            lineHeight: 1.2,
            revealMode: 'none',
            uppercase: true,
          },
        }),
        baseLayer(project, start, dur, z + 1, {
          name: 'Chapter Divider',
          kind: 'shape',
          x: cx,
          y: Math.round(cy - 34),
          width: 140,
          height: 4,
          backgroundColor: '#f97316',
          shapeConfig: { shapeType: 'divider' },
          tracks: [
            {
              id: makeId('trk'),
              property: 'scaleX',
              keyframes: [
                { id: makeId('kf'), timeMs: start, value: 0.05, easing: 'ease-out' },
                { id: makeId('kf'), timeMs: Math.min(dur, start + 550), value: 1, easing: 'ease-out' },
              ],
            },
          ],
        }),
        baseLayer(project, start, dur, z + 2, {
          name: 'Chapter Headline',
          kind: 'text',
          x: cx,
          y: Math.round(cy + 26),
          width: Math.round(project.width * 0.82),
          height: 120,
          color: '#f8fafc',
          textConfig: {
            content: 'THE ARCHITECTURE OF MODERN FLIGHT',
            fontFamily: 'Plus Jakarta Sans, system-ui, sans-serif',
            fontSize: Math.max(36, Math.round(project.width * 0.044)),
            fontWeight: 900,
            align: 'center',
            letterSpacing: 0.5,
            lineHeight: 1.08,
            revealMode: 'word',
            uppercase: true,
          },
          tracks: [
            {
              id: makeId('trk'),
              property: 'revealProgress',
              keyframes: [
                { id: makeId('kf'), timeMs: start, value: 0, easing: 'ease-out' },
                { id: makeId('kf'), timeMs: Math.min(dur, start + 1100), value: 1, easing: 'ease-out' },
              ],
            },
          ],
        }),
      ];
    },
  },
  {
    id: 'presentation-bullets',
    label: 'Presentation Key Points',
    description: 'Clean slide header with animated progressive takeaways',
    category: 'explainer',
    buildLayers: (project, dur, z, playhead) => {
      const start = Math.max(0, Math.min(dur - 1200, playhead));
      const leftX = Math.round(project.width * 0.5);
      const w = Math.round(project.width * 0.78);
      const points = [
        '01  Define the core hypothesis with clear visual proof',
        '02  Compare historical benchmarks against live telemetry',
        '03  Summarize actionable takeaways for decision makers',
      ];
      return [
        baseLayer(project, start, dur, z, {
          name: 'Slide Title',
          kind: 'text',
          x: leftX,
          y: Math.round(project.height * 0.2),
          width: w,
          height: 70,
          color: '#f8fafc',
          textConfig: {
            content: 'THREE CORE DRIVERS',
            fontFamily: 'Plus Jakarta Sans, system-ui, sans-serif',
            fontSize: Math.max(30, Math.round(project.width * 0.032)),
            fontWeight: 800,
            align: 'left',
            letterSpacing: 0.4,
            lineHeight: 1.15,
            revealMode: 'none',
          },
        }),
        ...points.map((text, idx) => {
          const itemStart = Math.min(dur - 400, start + idx * 450);
          const itemY = Math.round(project.height * (0.38 + idx * 0.17));
          return baseLayer(project, itemStart, dur, z + 1 + idx, {
            name: `Point ${idx + 1}`,
            kind: 'shape',
            x: leftX,
            y: itemY,
            width: w,
            height: 68,
            backgroundColor: 'rgba(15, 23, 42, 0.86)',
            borderColor: idx === 0 ? '#38bdf8' : '#334155',
            borderWidth: 1.5,
            borderRadius: 10,
            color: '#f8fafc',
            shapeConfig: {
              shapeType: 'callout-box',
              accentColor: idx === 0 ? '#38bdf8' : idx === 1 ? '#f97316' : '#22c55e',
              label: text,
            },
            tracks: [
              {
                id: makeId('trk'),
                property: 'opacity',
                keyframes: [
                  { id: makeId('kf'), timeMs: itemStart, value: 0, easing: 'ease-out' },
                  { id: makeId('kf'), timeMs: Math.min(dur, itemStart + 360), value: 1, easing: 'ease-out' },
                ],
              },
              {
                id: makeId('trk'),
                property: 'y',
                keyframes: [
                  { id: makeId('kf'), timeMs: itemStart, value: itemY + 28, easing: 'ease-out' },
                  { id: makeId('kf'), timeMs: Math.min(dur, itemStart + 360), value: itemY, easing: 'ease-out' },
                ],
              },
            ],
          });
        }),
      ];
    },
  },
  {
    id: 'product-promo-card',
    label: 'Product Showcase & CTA',
    description: '3D product stage with launch headline and pricing badge',
    category: 'social',
    buildLayers: (project, dur, z, playhead) => {
      const start = Math.max(0, Math.min(dur - 800, playhead));
      const isPortrait = project.height > project.width;
      const objX = isPortrait ? Math.round(project.width * 0.5) : Math.round(project.width * 0.32);
      const objY = isPortrait ? Math.round(project.height * 0.38) : Math.round(project.height * 0.5);
      const textX = isPortrait ? Math.round(project.width * 0.5) : Math.round(project.width * 0.68);
      const textY = isPortrait ? Math.round(project.height * 0.68) : Math.round(project.height * 0.44);
      return [
        baseLayer(project, start, dur, z, {
          name: '3D Product Stage',
          kind: 'object-3d',
          x: objX,
          y: objY,
          width: Math.round(Math.min(project.width, project.height) * 0.56),
          height: Math.round(Math.min(project.width, project.height) * 0.56),
          color: '#38bdf8',
          threeConfig: {
            primitive: 'product-phone',
            metalness: 0.85,
            roughness: 0.2,
            spinSpeed: 0.65,
            lightingPreset: 'cool-tech',
            accentColor: '#38bdf8',
          },
        }),
        baseLayer(project, start, dur, z + 1, {
          name: 'Product Headline',
          kind: 'text',
          x: textX,
          y: textY,
          width: Math.round(project.width * (isPortrait ? 0.82 : 0.42)),
          height: 120,
          color: '#f8fafc',
          textConfig: {
            content: 'PRO SERIES X\nENGINEERED FOR SPEED',
            fontFamily: 'Plus Jakarta Sans, system-ui, sans-serif',
            fontSize: Math.max(26, Math.round(project.width * 0.032)),
            fontWeight: 900,
            align: isPortrait ? 'center' : 'left',
            letterSpacing: 0.3,
            lineHeight: 1.12,
            revealMode: 'word',
          },
        }),
        baseLayer(project, Math.min(dur - 400, start + 300), dur, z + 2, {
          name: 'Launch CTA Badge',
          kind: 'shape',
          x: textX,
          y: Math.round(textY + 108),
          width: 240,
          height: 54,
          backgroundColor: '#16a34a',
          color: '#ffffff',
          borderRadius: 10,
          shadow: createDefaultShadow(true),
          shapeConfig: { shapeType: 'badge', label: 'PRE-ORDER · $299' },
        }),
      ];
    },
  },
  {
    id: 'infographic-kpi-dashboard',
    label: 'KPI Ring & Comparison Chart',
    description: 'Animated stat counter paired with multi-series data chart',
    category: 'infographics',
    buildLayers: (project, dur, z, playhead) => {
      const start = Math.max(0, Math.min(dur - 800, playhead));
      const isPortrait = project.height > project.width;
      return [
        baseLayer(project, start, dur, z, {
          name: 'Animated KPI Ring',
          kind: 'counter',
          x: isPortrait ? Math.round(project.width * 0.5) : Math.round(project.width * 0.28),
          y: isPortrait ? Math.round(project.height * 0.3) : Math.round(project.height * 0.5),
          width: 300,
          height: 260,
          color: '#38bdf8',
          backgroundColor: 'rgba(15, 23, 42, 0.84)',
          borderColor: 'rgba(56, 189, 248, 0.35)',
          borderWidth: 1.5,
          borderRadius: 16,
          counterConfig: {
            from: 0,
            to: 94.6,
            suffix: '%',
            decimals: 1,
            fontSize: 64,
            subtitle: 'EFFICIENCY SCORE',
            dashedRing: true,
            ringColor: '#38bdf8',
          },
        }),
        baseLayer(project, start, dur, z + 1, {
          name: 'Data Comparison Chart',
          kind: 'chart',
          x: isPortrait ? Math.round(project.width * 0.5) : Math.round(project.width * 0.68),
          y: isPortrait ? Math.round(project.height * 0.68) : Math.round(project.height * 0.5),
          width: Math.round(project.width * (isPortrait ? 0.86 : 0.48)),
          height: 300,
          backgroundColor: 'rgba(15, 23, 42, 0.88)',
          borderColor: 'rgba(148, 163, 184, 0.3)',
          borderWidth: 1,
          borderRadius: 14,
          chartConfig: {
            chartType: 'comparison',
            title: 'QUARTERLY GROWTH INDEX',
            unit: '%',
            showValues: true,
            data: [
              { label: 'Q1 Baseline', value: 42, color: '#64748b' },
              { label: 'Q2 Expansion', value: 68, color: '#38bdf8' },
              { label: 'Q3 Acceleration', value: 84, color: '#f97316' },
              { label: 'Q4 Peak', value: 96, color: '#22c55e' },
            ],
          },
        }),
      ];
    },
  },
  {
    id: 'data-3d-sculpture',
    label: '3D Data Bar Sculpture',
    description: 'Interactive 3D data towers for financial or tech explainers',
    category: 'spatial',
    buildLayers: (project, dur, z, playhead) => {
      const start = Math.max(0, Math.min(dur - 800, playhead));
      return [
        baseLayer(project, start, dur, z, {
          name: '3D Data Towers',
          kind: 'object-3d',
          x: Math.round(project.width * 0.5),
          y: Math.round(project.height * 0.52),
          width: Math.round(Math.min(project.width, project.height) * 0.64),
          height: Math.round(Math.min(project.width, project.height) * 0.64),
          color: '#38bdf8',
          threeConfig: {
            primitive: 'data-towers',
            metalness: 0.7,
            roughness: 0.25,
            spinSpeed: 0.45,
            lightingPreset: 'studio',
            accentColor: '#f97316',
          },
        }),
      ];
    },
  },
  {
    id: 'progress-milestone-bar',
    label: 'Timeline Progress Bar',
    description: 'Animated horizontal progress & chapter tracker',
    category: 'explainer',
    buildLayers: (project, dur, z, playhead) => {
      const start = Math.max(0, Math.min(dur - 800, playhead));
      return [
        baseLayer(project, start, dur, z, {
          name: 'Milestone Progress',
          kind: 'shape',
          x: Math.round(project.width / 2),
          y: Math.round(project.height * 0.88),
          width: Math.round(project.width * 0.72),
          height: 36,
          backgroundColor: 'rgba(15, 23, 42, 0.85)',
          color: '#38bdf8',
          borderColor: 'rgba(148, 163, 184, 0.35)',
          borderWidth: 1,
          borderRadius: 18,
          shapeConfig: {
            shapeType: 'progress-bar',
            accentColor: '#38bdf8',
            label: 'TIMELINE COMPLETION',
            progressValue: 0.85,
          },
          tracks: [
            {
              id: makeId('trk'),
              property: 'revealProgress',
              keyframes: [
                { id: makeId('kf'), timeMs: start, value: 0, easing: 'ease-in-out' },
                { id: makeId('kf'), timeMs: dur, value: 1, easing: 'ease-in-out' },
              ],
            },
          ],
        }),
      ];
    },
  },
];
