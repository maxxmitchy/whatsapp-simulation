import { spawn, type ChildProcess } from 'node:child_process';
import { mkdir, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { GEO_POLYGONS, getRegionPolygons, projectLonLatToBox, REGION_BOUNDS } from '../src/lib/motion/motionGeoData';
import {
  evaluateMotionProjectAtTime,
  getProjectDurationMs,
  type EvaluatedLayer,
  type EvaluatedSceneState,
} from '../src/lib/motion/motionTimeline';
import type { MotionAudioTrack, MotionLayer, MotionProject, MotionScene } from '../src/lib/motion/motionTypes';
import { downloadR2ObjectToFile } from './r2';
import type { Mp4BitrateMbps } from './videoExport';

export interface ServerMotionRenderProgress {
  stage: 'rendering' | 'encoding';
  framesCompleted: number;
  totalFrames: number;
  percent: number;
  fpsMeasured: number | null;
  etaSeconds: number | null;
}

export interface RenderMotionProjectOptions {
  project: MotionProject;
  userId: string;
  tempDir: string;
  outputPath: string;
  bitrateMbps: Mp4BitrateMbps;
  r2Configured: boolean;
  isCancelled: () => boolean;
  onSpawnChild?: (child: ChildProcess | null) => void;
  onProgress?: (progress: ServerMotionRenderProgress) => void;
}

function escXml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function safeColor(raw: string | undefined, fallback = '#ffffff'): string {
  if (!raw || typeof raw !== 'string') return fallback;
  const trimmed = raw.trim();
  if (/^#([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(trimmed)) return trimmed;
  if (/^rgba?\(\s*\d+\s*,\s*\d+\s*,\s*\d+(?:\s*,\s*[0-9.]+)?\s*\)$/i.test(trimmed)) return trimmed;
  if (trimmed === 'transparent' || trimmed === 'none') return 'none';
  return fallback;
}

function safeFontFamily(raw: string | undefined): string {
  if (!raw) return 'DejaVu Sans, sans-serif';
  if (/mono/i.test(raw)) return 'DejaVu Sans Mono, monospace';
  if (/serif/i.test(raw)) return 'DejaVu Serif, serif';
  return 'DejaVu Sans, sans-serif';
}

function estimateWrapLines(text: string, maxWidth: number, fontSize: number): string[] {
  const approxCharW = Math.max(5, fontSize * 0.56);
  const maxChars = Math.max(4, Math.floor(maxWidth / approxCharW));
  const paragraphs = text.split('\n');
  const lines: string[] = [];
  for (const para of paragraphs) {
    const words = para.split(/\s+/).filter(Boolean);
    if (!words.length) {
      lines.push('');
      continue;
    }
    let current = words[0];
    for (let i = 1; i < words.length; i += 1) {
      const candidate = `${current} ${words[i]}`;
      if (candidate.length <= maxChars) {
        current = candidate;
      } else {
        lines.push(current);
        current = words[i];
      }
    }
    lines.push(current);
  }
  return lines;
}

function renderBackgroundSvg(scene: MotionScene, width: number, height: number, idPrefix: string): { defs: string; body: string } {
  const bg = scene.background;
  const c1 = safeColor(bg.color, '#0f172a');
  const c2 = safeColor(bg.secondaryColor, '#090d16');
  const gradId = `${idPrefix}_bg`;

  let defs = '';
  let body = '';

  if (bg.kind === 'solid') {
    body = `<rect width="${width}" height="${height}" fill="${c1}"/>`;
  } else if (bg.kind === 'paper') {
    defs = `<linearGradient id="${gradId}" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="${c1}"/><stop offset="100%" stop-color="${c2 === '#090d16' ? '#d4c9b4' : c2}"/></linearGradient>`;
    const lines: string[] = [];
    for (let y = 24; y < height; y += 36) {
      lines.push(`<line x1="0" y1="${y}" x2="${width}" y2="${y}" stroke="rgba(120,95,65,0.08)" stroke-width="1"/>`);
    }
    body = `<rect width="${width}" height="${height}" fill="url(#${gradId})"/>${lines.join('')}`;
  } else if (bg.kind === 'mesh-gradient') {
    defs = `
      <radialGradient id="${gradId}_1" cx="22%" cy="28%" r="55%"><stop offset="0%" stop-color="${c1}"/><stop offset="100%" stop-color="${c1}" stop-opacity="0"/></radialGradient>
      <radialGradient id="${gradId}_2" cx="80%" cy="72%" r="52%"><stop offset="0%" stop-color="#6366f1" stop-opacity="0.55"/><stop offset="100%" stop-color="#6366f1" stop-opacity="0"/></radialGradient>
    `;
    body = `<rect width="${width}" height="${height}" fill="${c2}"/><rect width="${width}" height="${height}" fill="url(#${gradId}_1)"/><rect width="${width}" height="${height}" fill="url(#${gradId}_2)"/>`;
  } else if (bg.kind === 'blueprint-grid') {
    defs = `<linearGradient id="${gradId}" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="${c1}"/><stop offset="100%" stop-color="${c2}"/></linearGradient>`;
    const grid: string[] = [];
    for (let x = 0; x <= width; x += 48) grid.push(`<line x1="${x}" y1="0" x2="${x}" y2="${height}" stroke="rgba(125,211,252,0.14)" stroke-width="1"/>`);
    for (let y = 0; y <= height; y += 48) grid.push(`<line x1="0" y1="${y}" x2="${width}" y2="${y}" stroke="rgba(125,211,252,0.14)" stroke-width="1"/>`);
    body = `<rect width="${width}" height="${height}" fill="url(#${gradId})"/>${grid.join('')}`;
  } else if (bg.kind === 'newsroom') {
    defs = `<linearGradient id="${gradId}" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="${c1}"/><stop offset="55%" stop-color="${c2}"/><stop offset="100%" stop-color="#070e1f"/></linearGradient>`;
    const beams: string[] = [];
    for (let i = -2; i < 10; i += 1) {
      beams.push(`<line x1="${i * 180}" y1="0" x2="${i * 180 + 260}" y2="${height}" stroke="rgba(56,189,248,0.16)" stroke-width="2"/>`);
    }
    body = `<rect width="${width}" height="${height}" fill="url(#${gradId})"/>${beams.join('')}`;
  } else {
    const cy = bg.kind === 'studio-backdrop' ? '32%' : '42%';
    defs = `<radialGradient id="${gradId}" cx="50%" cy="${cy}" r="72%"><stop offset="0%" stop-color="${c1}"/><stop offset="100%" stop-color="${c2}"/></radialGradient>`;
    const extra: string[] = [];
    if (bg.kind === 'dark-atlas') {
      for (let x = 0; x <= width; x += 80) extra.push(`<line x1="${x}" y1="0" x2="${x}" y2="${height}" stroke="rgba(56,189,248,0.07)" stroke-width="1"/>`);
      for (let y = 0; y <= height; y += 80) extra.push(`<line x1="0" y1="${y}" x2="${width}" y2="${y}" stroke="rgba(56,189,248,0.07)" stroke-width="1"/>`);
    }
    body = `<rect width="${width}" height="${height}" fill="url(#${gradId})"/>${extra.join('')}`;
  }

  return { defs, body };
}

function render2DMapSvg(evalLayer: EvaluatedLayer, w: number, h: number): string {
  const cfg = evalLayer.layer.mapConfig;
  if (!cfg) return '';
  const bounds = REGION_BOUNDS[cfg.region] ?? REGION_BOUNDS['world'];
  const isDark = cfg.style === 'dark-radar' || cfg.style === 'satellite-relief' || cfg.style === 'globe-3d';
  const parts: string[] = [];

  parts.push(`<rect width="${w}" height="${h}" fill="${isDark ? '#081828' : '#cfe2f3'}"/>`);

  if (cfg.showGrid) {
    const stroke = isDark ? 'rgba(56,189,248,0.12)' : 'rgba(15,23,42,0.08)';
    for (let i = 1; i < 10; i += 1) {
      const x = ((i / 10) * w).toFixed(1);
      parts.push(`<line x1="${x}" y1="0" x2="${x}" y2="${h}" stroke="${stroke}" stroke-width="1"/>`);
    }
    for (let j = 1; j < 6; j += 1) {
      const y = ((j / 6) * h).toFixed(1);
      parts.push(`<line x1="0" y1="${y}" x2="${w}" y2="${y}" stroke="${stroke}" stroke-width="1"/>`);
    }
  }

  const highlightMap = new Map(cfg.highlightCountries.map(item => [item.code, item]));
  const polygons = getRegionPolygons(cfg.region);

  for (const poly of polygons) {
    const hl = highlightMap.get(poly.code);
    for (const ring of poly.rings) {
      const pts = ring
        .map(([lon, lat]) => {
          const pt = projectLonLatToBox(lon, lat, bounds, w, h);
          return `${pt.x.toFixed(1)},${pt.y.toFixed(1)}`;
        })
        .join(' ');
      parts.push(
        `<polygon points="${pts}" fill="${safeColor(hl?.fill, isDark ? '#1e293b' : '#cbd5e1')}" stroke="${safeColor(hl?.stroke, isDark ? '#334155' : '#94a3b8')}" stroke-width="${hl ? 2.5 : 1.5}"/>`,
      );
    }
    if (hl?.label) {
      const c = projectLonLatToBox(poly.centroid[0], poly.centroid[1], bounds, w, h);
      parts.push(
        `<text x="${c.x.toFixed(1)}" y="${(c.y + 34).toFixed(1)}" font-family="DejaVu Sans, sans-serif" font-size="18" font-weight="bold" fill="${isDark ? '#f8fafc' : '#0f172a'}" text-anchor="middle">${escXml(hl.label)}</text>`,
      );
    }
  }

  // Animated Routes
  const prog = Math.max(0.02, Math.min(1, evalLayer.pathProgress));
  for (const route of cfg.routes) {
    const p0 = projectLonLatToBox(route.fromLon, route.fromLat, bounds, w, h);
    const p2 = projectLonLatToBox(route.toLon, route.toLat, bounds, w, h);
    const p1 = { x: (p0.x + p2.x) * 0.5, y: (p0.y + p2.y) * 0.5 - (route.arcHeight ?? 58) };
    const steps = 28;
    const maxStep = Math.max(1, Math.floor(steps * prog));
    const coords: string[] = [];
    let hx = p0.x;
    let hy = p0.y;
    for (let s = 0; s <= maxStep; s += 1) {
      const t = s / steps;
      const inv = 1 - t;
      hx = inv * inv * p0.x + 2 * inv * t * p1.x + t * t * p2.x;
      hy = inv * inv * p0.y + 2 * inv * t * p1.y + t * t * p2.y;
      coords.push(`${hx.toFixed(1)},${hy.toFixed(1)}`);
    }
    const rColor = safeColor(route.color, '#f97316');
    parts.push(
      `<polyline points="${coords.join(' ')}" fill="none" stroke="${rColor}" stroke-width="${route.width ?? 3.5}" stroke-linecap="round"${route.dashed ? ' stroke-dasharray="10 7"' : ''}/>`,
    );
    parts.push(`<circle cx="${hx.toFixed(1)}" cy="${hy.toFixed(1)}" r="6" fill="#ffffff" stroke="${rColor}" stroke-width="2.5"/>`);
  }

  // Pins with pulsing rings
  for (const pin of cfg.pins) {
    const pt = projectLonLatToBox(pin.lon, pin.lat, bounds, w, h);
    const pColor = safeColor(pin.color, '#ef4444');
    if (pin.pulse) {
      const pulseT = (evalLayer.localTimeMs % 1400) / 1400;
      const pr = (8 + pulseT * 26).toFixed(1);
      const op = Math.max(0.05, (1 - pulseT) * 0.8).toFixed(2);
      parts.push(`<circle cx="${pt.x.toFixed(1)}" cy="${pt.y.toFixed(1)}" r="${pr}" fill="none" stroke="${pColor}" stroke-width="2.5" stroke-opacity="${op}"/>`);
    }
    parts.push(`<circle cx="${pt.x.toFixed(1)}" cy="${pt.y.toFixed(1)}" r="7" fill="${pColor}" stroke="#ffffff" stroke-width="2"/>`);
    if (pin.label) {
      const bw = Math.max(76, pin.label.length * 9 + 20);
      const bx = pt.x + 14;
      const by = pt.y - 16;
      const bgFill = pin.badgeStyle === 'light' ? '#f8fafc' : pin.badgeStyle === 'accent' ? pColor : '#0f172a';
      const txtFill = pin.badgeStyle === 'light' ? '#0f172a' : '#ffffff';
      parts.push(`<rect x="${bx.toFixed(1)}" y="${by.toFixed(1)}" width="${bw}" height="28" rx="6" fill="${bgFill}" fill-opacity="0.92"/>`);
      parts.push(`<text x="${(bx + 10).toFixed(1)}" y="${(by + 19).toFixed(1)}" font-family="DejaVu Sans, sans-serif" font-size="13" font-weight="bold" fill="${txtFill}">${escXml(pin.label)}</text>`);
    }
  }

  return parts.join('');
}

function render3DMapOrObjectSvg(evalLayer: EvaluatedLayer, w: number, h: number, idPrefix: string): { defs: string; body: string } {
  const { layer } = evalLayer;
  const cx = w / 2;
  const cy = h / 2;
  const sec = evalLayer.localTimeMs / 1000;
  const primary = safeColor(evalLayer.color, '#38bdf8');
  const accent = safeColor(layer.threeConfig?.accentColor, '#f97316');

  if (layer.kind === 'map-3d') {
    if (layer.mapConfig?.style === 'globe-3d') {
      const r = Math.min(w, h) * 0.36;
      const gradId = `${idPrefix}_globe`;
      const defs = `
        <radialGradient id="${gradId}" cx="36%" cy="32%" r="68%">
          <stop offset="0%" stop-color="#1e4976"/>
          <stop offset="55%" stop-color="#0d2744"/>
          <stop offset="100%" stop-color="#040d1a"/>
        </radialGradient>
        <clipPath id="${gradId}_clip"><circle cx="${cx}" cy="${cy}" r="${r.toFixed(1)}"/></clipPath>
      `;
      const yawDeg = -110 + sec * 12;
      const landPaths: string[] = [];
      for (const code of ['NA', 'SA', 'EU', 'AF', 'AS', 'AU', 'JP', 'TW', 'PH', 'KR']) {
        const poly = GEO_POLYGONS[code];
        if (!poly) continue;
        for (const ring of poly.rings) {
          const pts: string[] = [];
          for (const [lon, lat] of ring) {
            const radLon = ((lon + yawDeg) * Math.PI) / 180;
            const radLat = (lat * Math.PI) / 180;
            const px = cx + Math.sin(radLon) * Math.cos(radLat) * r;
            const py = cy - Math.sin(radLat) * r;
            pts.push(`${px.toFixed(1)},${py.toFixed(1)}`);
          }
          landPaths.push(
            `<polygon points="${pts.join(' ')}" fill="${code === 'TW' ? '#ef4444' : '#1e3a52'}" stroke="${code === 'TW' ? '#fca5a5' : '#38bdf8'}" stroke-width="${code === 'TW' ? 2 : 1}" fill-opacity="0.88"/>`,
          );
        }
      }
      const prog = Math.max(0.05, Math.min(1, evalLayer.pathProgress));
      const arcEndX = cx - r * 0.45 + r * 0.95 * prog;
      const arcEndY = cy - r * 0.12 - Math.sin(prog * Math.PI) * r * 0.42;
      const body = `
        <rect width="${w}" height="${h}" fill="#050e1c"/>
        <circle cx="${cx}" cy="${cy}" r="${(r * 1.07).toFixed(1)}" fill="none" stroke="#38bdf8" stroke-width="8" stroke-opacity="0.22"/>
        <circle cx="${cx}" cy="${cy}" r="${r.toFixed(1)}" fill="url(#${gradId})"/>
        <g clip-path="url(#${gradId}_clip)">
          ${landPaths.join('')}
          <ellipse cx="${cx}" cy="${cy}" rx="${(r * 0.55).toFixed(1)}" ry="${r.toFixed(1)}" fill="none" stroke="rgba(56,189,248,0.16)" stroke-width="1"/>
          <line x1="${(cx - r).toFixed(1)}" y1="${cy}" x2="${(cx + r).toFixed(1)}" y2="${cy}" stroke="rgba(56,189,248,0.16)" stroke-width="1"/>
        </g>
        <path d="M ${(cx - r * 0.45).toFixed(1)} ${(cy - r * 0.12).toFixed(1)} Q ${cx.toFixed(1)} ${(cy - r * 0.72).toFixed(1)} ${arcEndX.toFixed(1)} ${arcEndY.toFixed(1)}" fill="none" stroke="#f97316" stroke-width="4" stroke-linecap="round"/>
        <circle cx="${arcEndX.toFixed(1)}" cy="${arcEndY.toFixed(1)}" r="7" fill="#ffffff" stroke="#f97316" stroke-width="3"/>
      `;
      return { defs, body };
    }
    // 3D Terrain Map — elevated tilted map perspective
    return {
      defs: '',
      body: `<g transform="translate(0, ${(h * 0.06).toFixed(1)}) scale(1, 0.88)">${render2DMapSvg(evalLayer, w, h)}</g>`,
    };
  }

  // 3D Composite Objects — crisp shaded 3D vector stage with smooth orbital motion
  const prim = layer.threeConfig?.primitive ?? 'silicon-wafer';
  const spin = sec * (layer.threeConfig?.spinSpeed ?? 0.7);
  const cos = Math.cos(spin);
  const sin = Math.sin(spin);
  const r = Math.min(w, h) * 0.36;
  const gId = `${idPrefix}_obj`;
  const defs = `<linearGradient id="${gId}" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="${primary}"/><stop offset="100%" stop-color="#0f172a"/></linearGradient>`;

  if (prim === 'data-towers') {
    const heights = [0.38, 0.58, 0.78, 0.96, 0.68];
    const colors = ['#38bdf8', '#0ea5e9', '#6366f1', '#f97316', '#22c55e'];
    const baseY = h * 0.78;
    const barW = w * 0.11;
    const gap = w * 0.15;
    const startX = cx - gap * 2;
    const bars = heights.map((hf, idx) => {
      const grow = Math.min(1, Math.max(0.15, evalLayer.revealProgress));
      const bh = h * 0.56 * hf * grow;
      const bx = startX + idx * gap + sin * 8;
      const by = baseY - bh;
      return `
        <rect x="${(bx - barW / 2).toFixed(1)}" y="${by.toFixed(1)}" width="${barW.toFixed(1)}" height="${bh.toFixed(1)}" rx="4" fill="${colors[idx]}"/>
        <polygon points="${(bx - barW / 2).toFixed(1)},${by.toFixed(1)} ${(bx - barW / 2 + 12).toFixed(1)},${(by - 10).toFixed(1)} ${(bx + barW / 2 + 12).toFixed(1)},${(by - 10).toFixed(1)} ${(bx + barW / 2).toFixed(1)},${by.toFixed(1)}" fill="#f8fafc" fill-opacity="0.78"/>
        <polygon points="${(bx + barW / 2).toFixed(1)},${by.toFixed(1)} ${(bx + barW / 2 + 12).toFixed(1)},${(by - 10).toFixed(1)} ${(bx + barW / 2 + 12).toFixed(1)},${(baseY - 10).toFixed(1)} ${(bx + barW / 2).toFixed(1)},${baseY.toFixed(1)}" fill="${colors[idx]}" fill-opacity="0.65"/>
      `;
    });
    return {
      defs,
      body: `<polygon points="${(w * 0.08).toFixed(1)},${baseY.toFixed(1)} ${(w * 0.92).toFixed(1)},${baseY.toFixed(1)} ${(w * 0.96).toFixed(1)},${(baseY + 20).toFixed(1)} ${(w * 0.04).toFixed(1)},${(baseY + 20).toFixed(1)}" fill="#1e293b"/>${bars.join('')}`,
    };
  }

  if (prim === 'product-phone') {
    const pw = r * 1.05 * (0.78 + Math.abs(cos) * 0.22);
    const ph = r * 2.05;
    const skewX = (sin * 12).toFixed(1);
    return {
      defs,
      body: `
        <g transform="translate(${cx.toFixed(1)}, ${cy.toFixed(1)}) skewY(${(sin * 4).toFixed(1)})">
          <rect x="${(-pw / 2 - 8 + Number(skewX) * 0.3).toFixed(1)}" y="${(-ph / 2).toFixed(1)}" width="${(pw + 16).toFixed(1)}" height="${ph.toFixed(1)}" rx="24" fill="#334155"/>
          <rect x="${(-pw / 2).toFixed(1)}" y="${(-ph / 2 + 6).toFixed(1)}" width="${pw.toFixed(1)}" height="${(ph - 12).toFixed(1)}" rx="18" fill="url(#${gId})" stroke="#94a3b8" stroke-width="2"/>
          <rect x="${(-pw * 0.16).toFixed(1)}" y="${(-ph / 2 + 16).toFixed(1)}" width="${(pw * 0.32).toFixed(1)}" height="10" rx="5" fill="#020617"/>
          <rect x="${(-pw * 0.36).toFixed(1)}" y="${(-ph * 0.1).toFixed(1)}" width="${(pw * 0.72).toFixed(1)}" height="18" rx="6" fill="rgba(255,255,255,0.22)"/>
          <rect x="${(-pw * 0.36).toFixed(1)}" y="${(ph * 0.08).toFixed(1)}" width="${(pw * 0.5).toFixed(1)}" height="12" rx="4" fill="rgba(255,255,255,0.14)"/>
        </g>
      `,
    };
  }

  if (prim === 'product-box') {
    const bw = r * 1.3;
    const bh = r * 1.45;
    const depth = 24 + sin * 14;
    return {
      defs,
      body: `
        <ellipse cx="${cx}" cy="${(cy + bh * 0.62).toFixed(1)}" rx="${(r * 1.15).toFixed(1)}" ry="${(r * 0.24).toFixed(1)}" fill="#0f172a" stroke="#334155" stroke-width="2"/>
        <rect x="${(cx - bw / 2).toFixed(1)}" y="${(cy - bh / 2).toFixed(1)}" width="${bw.toFixed(1)}" height="${bh.toFixed(1)}" rx="6" fill="url(#${gId})"/>
        <polygon points="${(cx + bw / 2).toFixed(1)},${(cy - bh / 2).toFixed(1)} ${(cx + bw / 2 + depth).toFixed(1)},${(cy - bh / 2 - 16).toFixed(1)} ${(cx + bw / 2 + depth).toFixed(1)},${(cy + bh / 2 - 16).toFixed(1)} ${(cx + bw / 2).toFixed(1)},${(cy + bh / 2).toFixed(1)}" fill="#1e293b"/>
        <polygon points="${(cx - bw / 2).toFixed(1)},${(cy - bh / 2).toFixed(1)} ${(cx - bw / 2 + depth).toFixed(1)},${(cy - bh / 2 - 16).toFixed(1)} ${(cx + bw / 2 + depth).toFixed(1)},${(cy - bh / 2 - 16).toFixed(1)} ${(cx + bw / 2).toFixed(1)},${(cy - bh / 2).toFixed(1)}" fill="#475569"/>
        <rect x="${(cx - bw * 0.28).toFixed(1)}" y="${(cy - 18).toFixed(1)}" width="${(bw * 0.56).toFixed(1)}" height="36" rx="5" fill="${accent}"/>
      `,
    };
  }

  if (prim === 'camera-lens') {
    return {
      defs,
      body: `
        <circle cx="${cx}" cy="${cy}" r="${(r * 1.1).toFixed(1)}" fill="#18181b" stroke="#3f3f46" stroke-width="6"/>
        <circle cx="${cx}" cy="${cy}" r="${(r * 0.92).toFixed(1)}" fill="#09090b" stroke="${accent}" stroke-width="4"/>
        <circle cx="${cx}" cy="${cy}" r="${(r * 0.72).toFixed(1)}" fill="url(#${gId})"/>
        <circle cx="${(cx - r * 0.22 + cos * 6).toFixed(1)}" cy="${(cy - r * 0.22 + sin * 6).toFixed(1)}" r="${(r * 0.16).toFixed(1)}" fill="rgba(255,255,255,0.45)"/>
      `,
    };
  }

  // Default / Silicon Wafer / Prism / Orbital Node / Cube Cluster
  const ry = (r * (0.64 + Math.abs(sin) * 0.14)).toFixed(1);
  return {
    defs,
    body: `
      <ellipse cx="${cx}" cy="${cy}" rx="${(r * 1.14).toFixed(1)}" ry="${(Number(ry) * 1.14).toFixed(1)}" fill="none" stroke="${prim === 'silicon-wafer' ? '#facc15' : primary}" stroke-width="5" transform="rotate(${(sin * 14).toFixed(1)} ${cx} ${cy})"/>
      <ellipse cx="${cx}" cy="${cy}" rx="${r.toFixed(1)}" ry="${ry}" fill="url(#${gId})" stroke="#7dd3fc" stroke-width="2"/>
      <line x1="${(cx - r * 0.7).toFixed(1)}" y1="${cy}" x2="${(cx + r * 0.7).toFixed(1)}" y2="${cy}" stroke="rgba(250,204,21,0.5)" stroke-width="2"/>
      <line x1="${cx}" y1="${(cy - Number(ry) * 0.7).toFixed(1)}" x2="${cx}" y2="${(cy + Number(ry) * 0.7).toFixed(1)}" stroke="rgba(250,204,21,0.5)" stroke-width="2"/>
      <circle cx="${(cx + cos * r * 0.9).toFixed(1)}" cy="${(cy + sin * Number(ry) * 0.9).toFixed(1)}" r="8" fill="#ffffff"/>
    `,
  };
}

function renderChartSvg(evalLayer: EvaluatedLayer, w: number, h: number): string {
  const { layer } = evalLayer;
  const cfg = layer.chartConfig;
  if (!cfg) return '';
  const parts: string[] = [];
  const prog = Math.max(0.05, Math.min(1, evalLayer.revealProgress));
  const txtColor = safeColor(evalLayer.color, '#f8fafc');

  if (layer.backgroundColor && layer.backgroundColor !== 'transparent') {
    parts.push(
      `<rect width="${w}" height="${h}" rx="${layer.borderRadius || 12}" fill="${safeColor(layer.backgroundColor, '#0f172a')}"${layer.borderWidth > 0 ? ` stroke="${safeColor(layer.borderColor, '#334155')}" stroke-width="${layer.borderWidth}"` : ''}/>`,
    );
  }

  const padX = 24;
  let topY = 26;
  if (cfg.title) {
    parts.push(`<text x="${padX}" y="${topY + 16}" font-family="DejaVu Sans, sans-serif" font-size="20" font-weight="bold" fill="${txtColor}">${escXml(cfg.title)}</text>`);
    topY += 32;
  }
  if (cfg.subtitle) {
    parts.push(`<text x="${padX}" y="${topY + 12}" font-family="DejaVu Sans, sans-serif" font-size="13" fill="rgba(226,232,240,0.72)">${escXml(cfg.subtitle)}</text>`);
    topY += 26;
  }

  const plotW = Math.max(40, w - padX * 2);
  const plotH = Math.max(40, h - topY - 38);
  const maxVal = Math.max(1, ...cfg.data.map(d => d.value));

  if (cfg.chartType === 'bar') {
    const count = Math.max(1, cfg.data.length);
    const barGap = 18;
    const barW = Math.max(24, (plotW - barGap * (count - 1)) / count);
    cfg.data.forEach((d, idx) => {
      const bx = padX + idx * (barW + barGap);
      const bh = Math.max(4, (d.value / maxVal) * (plotH - 28) * prog);
      const by = topY + plotH - bh;
      parts.push(`<rect x="${bx.toFixed(1)}" y="${by.toFixed(1)}" width="${barW.toFixed(1)}" height="${bh.toFixed(1)}" rx="6" fill="${safeColor(d.color, '#38bdf8')}"/>`);
      if (cfg.showValues !== false) {
        parts.push(`<text x="${(bx + barW / 2).toFixed(1)}" y="${(by - 8).toFixed(1)}" font-family="DejaVu Sans Mono, monospace" font-size="13" font-weight="bold" fill="${txtColor}" text-anchor="middle">${Math.round(d.value * prog)}${escXml(cfg.unit ?? '')}</text>`);
      }
      parts.push(`<text x="${(bx + barW / 2).toFixed(1)}" y="${(topY + plotH + 18).toFixed(1)}" font-family="DejaVu Sans, sans-serif" font-size="12" fill="${txtColor}" text-anchor="middle">${escXml(d.label)}</text>`);
    });
  } else if (cfg.chartType === 'line' || cfg.chartType === 'area') {
    const pts = cfg.data.map((d, idx) => ({
      x: padX + (idx / Math.max(1, cfg.data.length - 1)) * plotW,
      y: topY + plotH - (d.value / maxVal) * plotH * prog,
      d,
    }));
    const linePts = pts.map(p => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
    const strokeCol = safeColor(cfg.data[0]?.color, '#38bdf8');
    if (cfg.chartType === 'area' && pts.length >= 2) {
      const areaPts = `${pts[0].x.toFixed(1)},${(topY + plotH).toFixed(1)} ${linePts} ${pts[pts.length - 1].x.toFixed(1)},${(topY + plotH).toFixed(1)}`;
      parts.push(`<polygon points="${areaPts}" fill="${strokeCol}" fill-opacity="0.28"/>`);
    }
    parts.push(`<polyline points="${linePts}" fill="none" stroke="${strokeCol}" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round"/>`);
    pts.forEach(p => {
      parts.push(`<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="5" fill="${safeColor(p.d.color, '#38bdf8')}"/>`);
    });
  } else if (cfg.chartType === 'pie' || cfg.chartType === 'donut') {
    const total = Math.max(1, cfg.data.reduce((s, d) => s + d.value, 0));
    const r = Math.min(plotW, plotH) * 0.4;
    const cx = padX + r + 14;
    const cy = topY + plotH / 2;
    let startA = -Math.PI / 2;
    for (const d of cfg.data) {
      const slice = (d.value / total) * Math.PI * 2 * prog;
      if (slice > 0.01) {
        const endA = startA + slice;
        const x1 = cx + Math.cos(startA) * r;
        const y1 = cy + Math.sin(startA) * r;
        const x2 = cx + Math.cos(endA) * r;
        const y2 = cy + Math.sin(endA) * r;
        const largeArc = slice > Math.PI ? 1 : 0;
        parts.push(`<path d="M ${cx.toFixed(1)} ${cy.toFixed(1)} L ${x1.toFixed(1)} ${y1.toFixed(1)} A ${r.toFixed(1)} ${r.toFixed(1)} 0 ${largeArc} 1 ${x2.toFixed(1)} ${y2.toFixed(1)} Z" fill="${safeColor(d.color, '#38bdf8')}"/>`);
      }
      startA += (d.value / total) * Math.PI * 2;
    }
    if (cfg.chartType === 'donut') {
      parts.push(`<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${(r * 0.56).toFixed(1)}" fill="${safeColor(layer.backgroundColor, '#0f172a')}"/>`);
    }
    cfg.data.forEach((d, idx) => {
      const ly = topY + 18 + idx * 28;
      const lx = cx + r + 26;
      parts.push(`<rect x="${lx.toFixed(1)}" y="${ly}" width="14" height="14" fill="${safeColor(d.color, '#38bdf8')}"/>`);
      parts.push(`<text x="${(lx + 22).toFixed(1)}" y="${ly + 12}" font-family="DejaVu Sans, sans-serif" font-size="14" font-weight="bold" fill="${txtColor}">${escXml(`${d.label} (${d.value}${cfg.unit ?? ''})`)}</text>`);
    });
  } else {
    const rowH = Math.min(54, plotH / Math.max(1, cfg.data.length));
    cfg.data.forEach((d, idx) => {
      const ry = topY + idx * rowH;
      const barH = cfg.chartType === 'comparison' ? 16 : 12;
      const fw = Math.max(6, plotW * (d.value / maxVal) * prog);
      parts.push(`<text x="${padX}" y="${ry + 12}" font-family="DejaVu Sans, sans-serif" font-size="13" font-weight="bold" fill="${txtColor}">${escXml(d.label)}</text>`);
      if (cfg.showValues !== false) {
        parts.push(`<text x="${padX + plotW}" y="${ry + 12}" font-family="DejaVu Sans Mono, monospace" font-size="13" font-weight="bold" fill="${txtColor}" text-anchor="end">${Math.round(d.value * prog)}${escXml(cfg.unit ?? '')}</text>`);
      }
      parts.push(`<rect x="${padX}" y="${ry + 18}" width="${plotW}" height="${barH}" rx="6" fill="rgba(255,255,255,0.14)"/>`);
      parts.push(`<rect x="${padX}" y="${ry + 18}" width="${fw.toFixed(1)}" height="${barH}" rx="6" fill="${safeColor(d.color, '#38bdf8')}"/>`);
    });
  }

  return parts.join('');
}

function renderLayerSvg(
  evalLayer: EvaluatedLayer,
  idPrefix: string,
  resolvedMediaHrefMap: Map<string, string>,
): { defs: string; body: string } {
  const { layer, width: w, height: h } = evalLayer;
  let defs = '';
  let content = '';

  switch (layer.kind) {
    case 'text': {
      const cfg = layer.textConfig;
      if (!cfg) break;
      const parts: string[] = [];
      if (layer.backgroundColor && layer.backgroundColor !== 'transparent') {
        parts.push(`<rect width="${w}" height="${h}" rx="${layer.borderRadius}" fill="${safeColor(layer.backgroundColor, '#0f172a')}"/>`);
      }
      if (layer.borderWidth > 0) {
        parts.push(`<rect width="${w}" height="${h}" rx="${layer.borderRadius}" fill="none" stroke="${safeColor(layer.borderColor, '#ffffff')}" stroke-width="${layer.borderWidth}"/>`);
      }
      const text = evalLayer.displayText ?? cfg.content;
      const font = safeFontFamily(cfg.fontFamily);
      const fill = safeColor(evalLayer.color, '#ffffff');
      if (cfg.revealMode === 'cutout-ransom') {
        const chars = text.split('');
        const tileSize = Math.min(cfg.fontSize * 1.15, (w - 24) / Math.max(1, chars.length));
        const totalW = chars.length * tileSize;
        let cx = (w - totalW) / 2 + tileSize / 2;
        const cy = h / 2;
        chars.forEach((ch, idx) => {
          if (ch === ' ') { cx += tileSize * 0.65; return; }
          const tilt = ((idx % 5) - 2) * 2.5;
          const isDark = idx % 3 === 0;
          const tileBg = isDark ? '#1c1917' : safeColor(cfg.highlightColor, '#faf6ed');
          const tileFg = isDark ? '#faf6ed' : fill;
          parts.push(
            `<g transform="translate(${cx.toFixed(1)}, ${cy.toFixed(1)}) rotate(${tilt.toFixed(1)})">` +
              `<rect x="${(-tileSize * 0.45).toFixed(1)}" y="${(-tileSize * 0.56).toFixed(1)}" width="${(tileSize * 0.9).toFixed(1)}" height="${(tileSize * 1.12).toFixed(1)}" fill="${tileBg}"/>` +
              `<text x="0" y="${(tileSize * 0.25).toFixed(1)}" font-family="${font}" font-size="${Math.round(tileSize * 0.76)}" font-weight="bold" fill="${tileFg}" text-anchor="middle">${escXml(ch)}</text>` +
            `</g>`,
          );
          cx += tileSize;
        });
      } else {
        const lines = estimateWrapLines(text, Math.max(60, w - 32), cfg.fontSize);
        const linePx = cfg.fontSize * (cfg.lineHeight || 1.15);
        const startY = h / 2 - ((lines.length - 1) * linePx) / 2 + cfg.fontSize * 0.35;
        const anchor = cfg.align === 'left' ? 'start' : cfg.align === 'right' ? 'end' : 'middle';
        const tx = cfg.align === 'left' ? 18 : cfg.align === 'right' ? w - 18 : w / 2;
        lines.forEach((line, idx) => {
          const ly = startY + idx * linePx;
          if (cfg.highlightColor && line.trim()) {
            const tw = Math.min(w - 16, line.length * cfg.fontSize * 0.58 + 20);
            const hx = cfg.align === 'left' ? tx - 8 : cfg.align === 'right' ? tx - tw + 8 : tx - tw / 2;
            parts.push(`<rect x="${hx.toFixed(1)}" y="${(ly - cfg.fontSize * 0.92).toFixed(1)}" width="${tw.toFixed(1)}" height="${(cfg.fontSize * 1.18).toFixed(1)}" fill="${safeColor(cfg.highlightColor, '#facc15')}"/>`);
          }
          parts.push(
            `<text x="${tx.toFixed(1)}" y="${ly.toFixed(1)}" font-family="${font}" font-size="${cfg.fontSize}" font-weight="${cfg.fontWeight >= 600 ? 'bold' : 'normal'}" fill="${fill}" text-anchor="${anchor}"${cfg.strokeColor && (cfg.strokeWidth ?? 0) > 0 ? ` stroke="${safeColor(cfg.strokeColor, '#000000')}" stroke-width="${cfg.strokeWidth}"` : ''}>${escXml(line)}</text>`,
          );
        });
      }
      content = parts.join('');
      break;
    }

    case 'shape': {
      const cfg = layer.shapeConfig;
      const st = cfg?.shapeType ?? 'rect';
      const fill = layer.backgroundColor !== 'transparent' ? safeColor(layer.backgroundColor, '#0284c7') : safeColor(evalLayer.color, '#0284c7');
      const stroke = layer.borderColor !== 'transparent' ? safeColor(layer.borderColor, '#38bdf8') : 'none';
      const sw = layer.borderWidth > 0 ? layer.borderWidth : 0;

      if (st === 'circle' || st === 'dashed-circle' || st === 'hand-circle') {
        const dash = st === 'dashed-circle' ? ' stroke-dasharray="12 8"' : '';
        const fillAttr = layer.backgroundColor && layer.backgroundColor !== 'transparent' ? fill : 'none';
        content = `<ellipse cx="${(w / 2).toFixed(1)}" cy="${(h / 2).toFixed(1)}" rx="${Math.max(4, w / 2 - 6).toFixed(1)}" ry="${Math.max(4, h / 2 - 6).toFixed(1)}" fill="${fillAttr}" stroke="${safeColor(layer.borderColor, safeColor(evalLayer.color, '#ffffff'))}" stroke-width="${Math.max(2, sw)}"${dash}/>`;
      } else if (st === 'line' || st === 'arrow' || st === 'divider') {
        const endX = (w * evalLayer.revealProgress).toFixed(1);
        const lineW = st === 'divider' ? Math.max(3, h) : Math.max(2, sw);
        const arrowHead = st === 'arrow' && Number(endX) > 16
          ? `<polygon points="${endX},${(h / 2).toFixed(1)} ${(Number(endX) - 14).toFixed(1)},${(h / 2 - 8).toFixed(1)} ${(Number(endX) - 14).toFixed(1)},${(h / 2 + 8).toFixed(1)}" fill="${fill}"/>`
          : '';
        content = `<line x1="0" y1="${(h / 2).toFixed(1)}" x2="${endX}" y2="${(h / 2).toFixed(1)}" stroke="${fill}" stroke-width="${lineW}"/>${arrowHead}`;
      } else if (st === 'triangle') {
        content = `<polygon points="${(w / 2).toFixed(1)},4 ${(w - 4).toFixed(1)},${(h - 4).toFixed(1)} 4,${(h - 4).toFixed(1)}" fill="${fill}"${sw > 0 ? ` stroke="${stroke}" stroke-width="${sw}"` : ''}/>`;
      } else if (st === 'star') {
        const cx = w / 2;
        const cy = h / 2;
        const outerR = Math.min(w, h) * 0.48;
        const innerR = outerR * 0.45;
        const pts: string[] = [];
        for (let i = 0; i < 10; i += 1) {
          const rad = i % 2 === 0 ? outerR : innerR;
          const a = -Math.PI / 2 + (i * Math.PI) / 5;
          pts.push(`${(cx + Math.cos(a) * rad).toFixed(1)},${(cy + Math.sin(a) * rad).toFixed(1)}`);
        }
        content = `<polygon points="${pts.join(' ')}" fill="${fill}"${sw > 0 ? ` stroke="${stroke}" stroke-width="${sw}"` : ''}/>`;
      } else if (st === 'lower-third') {
        const accent = safeColor(cfg?.accentColor, '#ef4444');
        content =
          `<rect width="${w}" height="${h}" rx="${layer.borderRadius || 8}" fill="${fill}"/>` +
          `<rect x="0" y="0" width="8" height="${h}" fill="${accent}"/>` +
          `<text x="22" y="${(h * 0.42).toFixed(1)}" font-family="DejaVu Sans, sans-serif" font-size="22" font-weight="bold" fill="#f8fafc">${escXml(cfg?.label || layer.name)}</text>` +
          (cfg?.sublabel ? `<text x="22" y="${(h * 0.76).toFixed(1)}" font-family="DejaVu Sans Mono, monospace" font-size="13" font-weight="bold" fill="#cbd5e1">${escXml(cfg.sublabel)}</text>` : '');
      } else if (st === 'callout-box') {
        const accent = safeColor(cfg?.accentColor, '#38bdf8');
        content =
          `<rect width="${w}" height="${h}" rx="${layer.borderRadius || 10}" fill="${fill}"${sw > 0 ? ` stroke="${stroke}" stroke-width="${sw}"` : ''}/>` +
          `<rect x="0" y="0" width="6" height="${h}" fill="${accent}"/>` +
          `<text x="22" y="${(h / 2 + 6).toFixed(1)}" font-family="DejaVu Sans, sans-serif" font-size="18" font-weight="bold" fill="${safeColor(evalLayer.color, '#f8fafc')}">${escXml(cfg?.label || layer.name)}</text>`;
      } else if (st === 'badge') {
        content =
          `<rect width="${w}" height="${h}" rx="${layer.borderRadius || 8}" fill="${fill}"${sw > 0 ? ` stroke="${stroke}" stroke-width="${sw}"` : ''}/>` +
          `<text x="${(w / 2).toFixed(1)}" y="${(h / 2 + 6).toFixed(1)}" font-family="DejaVu Sans Mono, monospace" font-size="16" font-weight="bold" fill="${safeColor(evalLayer.color, '#ffffff')}" text-anchor="middle">${escXml(cfg?.label || layer.name)}</text>`;
      } else if (st === 'progress-bar') {
        const frac = Math.max(0.03, Math.min(1, (cfg?.progressValue ?? 1) * evalLayer.revealProgress));
        const innerW = Math.max(12, (w - 8) * frac);
        const accent = safeColor(cfg?.accentColor, safeColor(evalLayer.color, '#38bdf8'));
        content =
          `<rect width="${w}" height="${h}" rx="${(h / 2).toFixed(1)}" fill="${fill}"${sw > 0 ? ` stroke="${stroke}" stroke-width="${sw}"` : ''}/>` +
          `<rect x="4" y="4" width="${innerW.toFixed(1)}" height="${Math.max(6, h - 8)}" rx="${((h - 8) / 2).toFixed(1)}" fill="${accent}"/>` +
          (cfg?.label ? `<text x="${(w / 2).toFixed(1)}" y="${(h / 2 + 4).toFixed(1)}" font-family="DejaVu Sans Mono, monospace" font-size="12" font-weight="bold" fill="#ffffff" text-anchor="middle">${escXml(`${cfg.label} · ${Math.round(frac * 100)}%`)}</text>` : '');
      } else {
        const rx = st === 'pill' ? h / 2 : layer.borderRadius;
        content = `<rect width="${w}" height="${h}" rx="${rx.toFixed(1)}" fill="${fill}"${sw > 0 ? ` stroke="${stroke}" stroke-width="${sw}"` : ''}/>`;
      }
      break;
    }

    case 'map-2d': {
      content = render2DMapSvg(evalLayer, w, h);
      break;
    }

    case 'map-3d':
    case 'object-3d': {
      const rendered = render3DMapOrObjectSvg(evalLayer, w, h, idPrefix);
      defs += rendered.defs;
      content = rendered.body;
      break;
    }

    case 'path': {
      const cfg = layer.pathConfig;
      if (!cfg || cfg.points.length < 2) break;
      const prog = Math.max(0.02, Math.min(1, evalLayer.pathProgress));
      const count = Math.max(2, Math.ceil(cfg.points.length * prog));
      const pts = cfg.points.slice(0, count).map(p => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
      content = `<polyline points="${pts}" fill="none" stroke="${safeColor(cfg.strokeColor, '#f97316')}" stroke-width="${cfg.strokeWidth}" stroke-linecap="round" stroke-linejoin="round"${cfg.dashed ? ' stroke-dasharray="12 9"' : ''}/>`;
      break;
    }

    case 'chart': {
      content = renderChartSvg(evalLayer, w, h);
      break;
    }

    case 'counter': {
      const cfg = layer.counterConfig;
      if (!cfg) break;
      const parts: string[] = [];
      if (layer.backgroundColor && layer.backgroundColor !== 'transparent') {
        parts.push(`<rect width="${w}" height="${h}" rx="${layer.borderRadius}" fill="${safeColor(layer.backgroundColor, '#0f172a')}"${layer.borderWidth > 0 ? ` stroke="${safeColor(layer.borderColor, '#38bdf8')}" stroke-width="${layer.borderWidth}"` : ''}/>`);
      }
      if (cfg.dashedRing) {
        const r = Math.min(w, h) * 0.44;
        const rot = ((evalLayer.localTimeMs / 1000) * 14).toFixed(1);
        parts.push(`<circle cx="${(w / 2).toFixed(1)}" cy="${(h / 2).toFixed(1)}" r="${r.toFixed(1)}" fill="none" stroke="${safeColor(cfg.ringColor, '#f97316')}" stroke-width="4" stroke-dasharray="16 10" transform="rotate(${rot} ${(w / 2).toFixed(1)} ${(h / 2).toFixed(1)})"/>`);
      }
      parts.push(
        `<text x="${(w / 2).toFixed(1)}" y="${(cfg.subtitle ? h * 0.48 : h * 0.56).toFixed(1)}" font-family="${safeFontFamily(cfg.fontFamily)}" font-size="${cfg.fontSize}" font-weight="bold" fill="${safeColor(evalLayer.color, '#facc15')}" text-anchor="middle">${escXml(evalLayer.counterText ?? String(cfg.to))}</text>`,
      );
      if (cfg.subtitle) {
        parts.push(`<text x="${(w / 2).toFixed(1)}" y="${(h * 0.72).toFixed(1)}" font-family="DejaVu Sans Mono, monospace" font-size="15" font-weight="bold" fill="${safeColor(evalLayer.color, '#facc15')}" fill-opacity="0.88" text-anchor="middle">${escXml(cfg.subtitle)}</text>`);
      }
      content = parts.join('');
      break;
    }

    case 'particles': {
      const cfg = layer.particlesConfig;
      const items = evalLayer.particles ?? [];
      if (!cfg) break;
      const parts: string[] = [];
      const col = safeColor(cfg.color, '#38bdf8');
      const secCol = safeColor(cfg.secondaryColor, '#d9f99d');
      for (const p of items) {
        if (cfg.style === 'rain') {
          parts.push(`<line x1="${p.x.toFixed(1)}" y1="${p.y.toFixed(1)}" x2="${p.x.toFixed(1)}" y2="${(p.y + 26 * p.size).toFixed(1)}" stroke="${col}" stroke-width="${(1.6 * p.size).toFixed(1)}" stroke-opacity="${p.opacity.toFixed(2)}"/>`);
        } else if (cfg.style === 'cash-bills') {
          const bw = 38 * p.size;
          const bh = 18 * p.size;
          parts.push(`<rect x="${(-bw / 2).toFixed(1)}" y="${(-bh / 2).toFixed(1)}" width="${bw.toFixed(1)}" height="${bh.toFixed(1)}" fill="${secCol}" stroke="${col}" stroke-width="2" fill-opacity="${p.opacity.toFixed(2)}" transform="translate(${p.x.toFixed(1)}, ${p.y.toFixed(1)}) rotate(${p.rotation.toFixed(1)})"/>`);
        } else {
          parts.push(`<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="${(4 * p.size).toFixed(1)}" fill="${col}" fill-opacity="${p.opacity.toFixed(2)}"/>`);
        }
      }
      content = parts.join('');
      break;
    }

    case 'evidence-card': {
      const cfg = layer.evidenceConfig;
      if (!cfg) break;
      const inset = 18;
      const photoH = h * 0.64;
      content =
        `<rect width="${w}" height="${h}" fill="#faf8f2" stroke="#d6d3d1" stroke-width="2"/>` +
        `<rect x="${inset}" y="${inset + 8}" width="${w - inset * 2}" height="${photoH.toFixed(1)}" fill="#e7e0d2"/>` +
        (cfg.showRedCircle ? `<ellipse cx="${(w / 2).toFixed(1)}" cy="${(inset + 8 + photoH / 2).toFixed(1)}" rx="${(w * 0.36).toFixed(1)}" ry="${(photoH * 0.38).toFixed(1)}" fill="none" stroke="#dc2626" stroke-width="4"/>` : '') +
        `<text x="${inset}" y="${(inset + photoH + 36).toFixed(1)}" font-family="DejaVu Sans Mono, monospace" font-size="15" font-weight="bold" fill="#1c1917">${escXml(cfg.title)}</text>` +
        `<text x="${inset}" y="${(inset + photoH + 58).toFixed(1)}" font-family="DejaVu Sans, sans-serif" font-size="13" fill="#57534e">${escXml(cfg.subtitle)}</text>` +
        `<circle cx="${(w / 2).toFixed(1)}" cy="16" r="10" fill="${safeColor(cfg.pinColor, '#dc2626')}"/>`;
      break;
    }

    case 'stamp': {
      const cfg = layer.stampConfig;
      if (!cfg) break;
      const ink = safeColor(cfg.inkColor, '#dc2626');
      content =
        `<rect x="4" y="4" width="${w - 8}" height="${h - 8}" rx="8" fill="none" stroke="${ink}" stroke-width="6"/>` +
        `<rect x="12" y="12" width="${w - 24}" height="${h - 24}" rx="4" fill="none" stroke="${ink}" stroke-width="2"/>` +
        `<text x="${(w / 2).toFixed(1)}" y="${(cfg.subtext ? h * 0.52 : h * 0.6).toFixed(1)}" font-family="DejaVu Sans Mono, monospace" font-size="${Math.round(h * 0.44)}" font-weight="bold" fill="${ink}" text-anchor="middle">${escXml(cfg.text)}</text>` +
        (cfg.subtext ? `<text x="${(w / 2).toFixed(1)}" y="${(h * 0.82).toFixed(1)}" font-family="DejaVu Sans Mono, monospace" font-size="13" font-weight="bold" fill="${ink}" text-anchor="middle">${escXml(cfg.subtext)}</text>` : '');
      break;
    }

    case 'illustration':
    case 'icon': {
      const cfg = layer.illustrationConfig ?? { preset: 'wafer-chip', cutoutBorder: true };
      const acc = safeColor(cfg.accentColor, safeColor(evalLayer.color, '#dc2626'));
      const sec = safeColor(cfg.secondaryColor, '#f8fafc');
      content =
        (cfg.cutoutBorder ? `<rect x="-6" y="-6" width="${w + 12}" height="${h + 12}" rx="12" fill="#faf8f5"/>` : '') +
        `<rect width="${w}" height="${h}" rx="10" fill="#1e293b" stroke="${acc}" stroke-width="3"/>` +
        `<circle cx="${(w / 2).toFixed(1)}" cy="${(h * 0.42).toFixed(1)}" r="${(Math.min(w, h) * 0.24).toFixed(1)}" fill="${acc}" fill-opacity="0.22" stroke="${acc}" stroke-width="3"/>` +
        `<text x="${(w / 2).toFixed(1)}" y="${(h * 0.78).toFixed(1)}" font-family="DejaVu Sans Mono, monospace" font-size="13" font-weight="bold" fill="${sec}" text-anchor="middle">${escXml((cfg.label || cfg.preset).toUpperCase())}</text>`;
      break;
    }

    case 'image':
    case 'svg':
    case 'video': {
      const href = resolvedMediaHrefMap.get(layer.id);
      if (href) {
        const fit = layer.mediaConfig?.fit === 'contain' ? 'xMidYMid meet' : 'xMidYMid slice';
        content =
          (layer.mediaConfig?.cutoutBorder ? `<rect x="-8" y="-8" width="${w + 16}" height="${h + 16}" fill="#faf8f5"/>` : '') +
          `<image href="${escXml(href)}" width="${w}" height="${h}" preserveAspectRatio="${fit}"/>`;
      } else {
        content =
          `<rect width="${w}" height="${h}" rx="${layer.borderRadius}" fill="#0f172a" stroke="#38bdf8" stroke-width="2"/>` +
          `<text x="${(w / 2).toFixed(1)}" y="${(h / 2 + 5).toFixed(1)}" font-family="DejaVu Sans Mono, monospace" font-size="14" font-weight="bold" fill="#cbd5e1" text-anchor="middle">${escXml(layer.name)}</text>`;
      }
      break;
    }

    default:
      break;
  }

  // Optional clip mask
  let clipAttr = '';
  if (layer.mask !== 'none' || layer.clipOverflow) {
    const clipId = `${idPrefix}_clip`;
    let clipShape = `<rect width="${w}" height="${h}"/>`;
    if (layer.mask === 'circle') {
      clipShape = `<circle cx="${(w / 2).toFixed(1)}" cy="${(h / 2).toFixed(1)}" r="${(Math.min(w, h) / 2).toFixed(1)}"/>`;
    } else if (layer.mask === 'rounded') {
      clipShape = `<rect width="${w}" height="${h}" rx="${Math.max(12, layer.borderRadius)}"/>`;
    } else if (layer.mask === 'wipe-left') {
      clipShape = `<rect width="${(w * evalLayer.revealProgress).toFixed(1)}" height="${h}"/>`;
    } else if (layer.mask === 'wipe-up') {
      const rh = h * evalLayer.revealProgress;
      clipShape = `<rect y="${(h - rh).toFixed(1)}" width="${w}" height="${rh.toFixed(1)}"/>`;
    }
    defs += `<clipPath id="${clipId}">${clipShape}</clipPath>`;
    clipAttr = ` clip-path="url(#${clipId})"`;
  }

  const opacityAttr = evalLayer.opacity < 0.999 ? ` opacity="${evalLayer.opacity.toFixed(3)}"` : '';
  if (layer.kind === 'path') {
    return { defs, body: `<g${opacityAttr}>${content}</g>` };
  }

  const ax = -w * layer.anchorX;
  const ay = -h * layer.anchorY;
  const transform = `translate(${evalLayer.x.toFixed(2)}, ${evalLayer.y.toFixed(2)}) rotate(${evalLayer.rotation.toFixed(2)}) scale(${evalLayer.scaleX.toFixed(3)}, ${evalLayer.scaleY.toFixed(3)}) translate(${ax.toFixed(2)}, ${ay.toFixed(2)})`;
  return {
    defs,
    body: `<g transform="${transform}"${opacityAttr}><g${clipAttr}>${content}</g></g>`,
  };
}

function renderScenePostEffectsSvg(scene: MotionScene, width: number, height: number, idPrefix: string): { defs: string; body: string } {
  const fx = scene.effects;
  if (!fx) return { defs: '', body: '' };
  let defs = '';
  const parts: string[] = [];

  if (fx.colorGrade && fx.colorGrade !== 'none') {
    if (fx.colorGrade === 'cinematic') {
      const gId = `${idPrefix}_cg`;
      defs += `<linearGradient id="${gId}" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#0e7490" stop-opacity="0.18"/><stop offset="100%" stop-color="#ea580c" stop-opacity="0.16"/></linearGradient>`;
      parts.push(`<rect width="${width}" height="${height}" fill="url(#${gId})"/>`);
    } else if (fx.colorGrade === 'archival') {
      parts.push(`<rect width="${width}" height="${height}" fill="rgba(180,140,88,0.22)"/>`);
    } else if (fx.colorGrade === 'noir') {
      parts.push(`<rect width="${width}" height="${height}" fill="rgba(2,6,23,0.24)"/>`);
    }
  }
  if ((fx.vignette ?? 0) > 0.02) {
    const vId = `${idPrefix}_vig`;
    const op = Math.min(0.85, fx.vignette ?? 0.45).toFixed(2);
    defs += `<radialGradient id="${vId}" cx="50%" cy="50%" r="65%"><stop offset="45%" stop-color="#000000" stop-opacity="0"/><stop offset="100%" stop-color="#020617" stop-opacity="${op}"/></radialGradient>`;
    parts.push(`<rect width="${width}" height="${height}" fill="url(#${vId})"/>`);
  }
  if (fx.letterbox) {
    const barH = Math.round(height * 0.09);
    parts.push(`<rect x="0" y="0" width="${width}" height="${barH}" fill="#000000"/>`);
    parts.push(`<rect x="0" y="${height - barH}" width="${width}" height="${barH}" fill="#000000"/>`);
  }
  return { defs, body: parts.join('') };
}

function renderEvaluatedSceneSvg(
  sceneState: EvaluatedSceneState,
  width: number,
  height: number,
  idPrefix: string,
  resolvedMediaHrefMap: Map<string, string>,
): { defs: string; body: string } {
  const bg = renderBackgroundSvg(sceneState.scene, width, height, idPrefix);
  const cam = sceneState.camera;
  const layerDefs: string[] = [bg.defs];
  const layerBodies: string[] = [];

  sceneState.layers.forEach((evalLayer, idx) => {
    if (!evalLayer.visible || evalLayer.opacity <= 0.001) return;
    const rendered = renderLayerSvg(evalLayer, `${idPrefix}_l${idx}`, resolvedMediaHrefMap);
    if (rendered.defs) layerDefs.push(rendered.defs);
    layerBodies.push(rendered.body);
  });

  const fx = renderScenePostEffectsSvg(sceneState.scene, width, height, idPrefix);
  if (fx.defs) layerDefs.push(fx.defs);

  const camTransform = `translate(${(width / 2 - cam.x).toFixed(2)}, ${(height / 2 - cam.y).toFixed(2)}) scale(${cam.zoom.toFixed(4)}) rotate(${cam.rotation.toFixed(2)}) translate(${(-width / 2).toFixed(2)}, ${(-height / 2).toFixed(2)})`;

  return {
    defs: layerDefs.join(''),
    body: `${bg.body}<g transform="${camTransform}">${layerBodies.join('')}</g>${fx.body}`,
  };
}

/**
 * Renders a deterministic single SVG frame for a MotionProject at exact `timeMs`.
 */
export function renderMotionFrameToSvg(
  project: MotionProject,
  timeMs: number,
  resolvedMediaHrefMap: Map<string, string> = new Map(),
): string {
  const width = Math.max(320, Math.floor(project.width / 2) * 2);
  const height = Math.max(320, Math.floor(project.height / 2) * 2);
  const frame = evaluateMotionProjectAtTime(project, timeMs);

  if (!frame.outgoingScene || frame.transitionType === 'none' || frame.transitionProgress >= 0.999) {
    const active = renderEvaluatedSceneSvg(frame.activeScene, width, height, 'a', resolvedMediaHrefMap);
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><defs>${active.defs}</defs>${active.body}</svg>`;
  }

  const outScene = renderEvaluatedSceneSvg(frame.outgoingScene, width, height, 'o', resolvedMediaHrefMap);
  const inScene = renderEvaluatedSceneSvg(frame.activeScene, width, height, 'i', resolvedMediaHrefMap);
  const p = frame.transitionProgress;
  let extraDefs = '';
  let incomingWrap = inScene.body;

  if (frame.transitionType === 'fade') {
    incomingWrap = `<g opacity="${p.toFixed(3)}">${inScene.body}</g>`;
  } else if (frame.transitionType === 'wipe-left' || frame.transitionType === 'page-turn') {
    const edgeX = (width * (1 - p)).toFixed(1);
    extraDefs = `<clipPath id="tr_clip"><rect x="${edgeX}" y="0" width="${(width * p).toFixed(1)}" height="${height}"/></clipPath>`;
    incomingWrap = `<g clip-path="url(#tr_clip)">${inScene.body}</g>`;
  } else if (frame.transitionType === 'slide-up') {
    incomingWrap = `<g transform="translate(0, ${(height * (1 - p)).toFixed(1)})">${inScene.body}</g>`;
  } else if (frame.transitionType === 'zoom-cut') {
    const s = (0.85 + p * 0.15).toFixed(4);
    incomingWrap = `<g opacity="${p.toFixed(3)}" transform="translate(${(width / 2).toFixed(1)}, ${(height / 2).toFixed(1)}) scale(${s}) translate(${(-width / 2).toFixed(1)}, ${(-height / 2).toFixed(1)})">${inScene.body}</g>`;
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><defs>${outScene.defs}${inScene.defs}${extraDefs}</defs>${outScene.body}${incomingWrap}</svg>`;
}

interface ResolvedAudioInput {
  track: MotionAudioTrack;
  filePath: string;
}

function isOwnedUserR2Key(userId: string, objectKey: string): boolean {
  const safeUser = userId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 80);
  if (!safeUser) return false;
  return objectKey.startsWith(`users/${safeUser}/`) && !objectKey.includes('..');
}

async function resolveProjectAudioInputs(
  project: MotionProject,
  userId: string,
  tempDir: string,
  r2Configured: boolean,
): Promise<ResolvedAudioInput[]> {
  const results: ResolvedAudioInput[] = [];
  const audioDir = join(tempDir, 'audio');
  await mkdir(audioDir, { recursive: true });

  for (let i = 0; i < project.audioTracks.length; i += 1) {
    const track = project.audioTracks[i];
    if (track.muted || track.volume <= 0) continue;

    const asset = track.assetId ? project.assets.find(a => a.id === track.assetId) : undefined;
    const dataUrl = track.src?.startsWith('data:audio/')
      ? track.src
      : asset?.dataUrl?.startsWith('data:audio/')
        ? asset.dataUrl
        : null;
    const objectKey = track.objectKey || asset?.objectKey || null;

    const destPath = join(audioDir, `track_${i}.audio`);
    if (dataUrl) {
      const commaIdx = dataUrl.indexOf(',');
      if (commaIdx > 0) {
        const b64 = dataUrl.slice(commaIdx + 1);
        const buf = Buffer.from(b64, 'base64');
        if (buf.length > 32 && buf.length <= 25 * 1024 * 1024) {
          await writeFile(destPath, buf);
          results.push({ track, filePath: destPath });
          continue;
        }
      }
    }
    if (r2Configured && objectKey && isOwnedUserR2Key(userId, objectKey)) {
      const ok = await downloadR2ObjectToFile(objectKey, destPath, 25 * 1024 * 1024);
      if (ok) {
        results.push({ track, filePath: destPath });
      }
    }
  }
  return results;
}

async function resolveProjectImageHrefs(
  project: MotionProject,
  userId: string,
  tempDir: string,
  r2Configured: boolean,
): Promise<Map<string, string>> {
  const map = new Map<string, string>();
  const mediaDir = join(tempDir, 'media');
  await mkdir(mediaDir, { recursive: true });

  for (const scene of project.scenes) {
    for (const layer of scene.layers) {
      if (layer.kind !== 'image' && layer.kind !== 'svg') continue;
      const src = layer.mediaConfig?.src;
      const asset = layer.mediaConfig?.assetId
        ? project.assets.find(a => a.id === layer.mediaConfig?.assetId)
        : undefined;
      if (src && /^data:image\/(png|jpeg|jpg|webp|svg\+xml);base64,/i.test(src)) {
        map.set(layer.id, src);
        continue;
      }
      if (asset?.dataUrl && /^data:image\/(png|jpeg|jpg|webp|svg\+xml);base64,/i.test(asset.dataUrl)) {
        map.set(layer.id, asset.dataUrl);
        continue;
      }
      const objectKey = layer.mediaConfig?.objectKey || asset?.objectKey;
      if (r2Configured && objectKey && isOwnedUserR2Key(userId, objectKey)) {
        const localImg = join(mediaDir, `${layer.id.replace(/[^a-zA-Z0-9_-]/g, '')}.img`);
        const ok = await downloadR2ObjectToFile(objectKey, localImg, 25 * 1024 * 1024);
        if (ok) {
          map.set(layer.id, `file://${localImg}`);
        }
      }
    }
  }
  return map;
}

/**
 * Renders a Motion Studio project completely on the server into a validated H.264/AAC MP4
 * at the user's exact selected resolution, FPS, and bitrate (never silently downgraded).
 */
export async function renderMotionProjectOnServer(options: RenderMotionProjectOptions): Promise<void> {
  const { project, userId, tempDir, outputPath, bitrateMbps, r2Configured, isCancelled, onSpawnChild, onProgress } = options;
  const ffmpeg = process.env.FFMPEG_PATH ?? 'ffmpeg';
  const fps = project.fps;
  const totalDurationMs = Math.max(500, getProjectDurationMs(project));
  const totalDurationSec = totalDurationMs / 1000;
  const totalFrames = Math.max(2, Math.ceil(totalDurationSec * fps));

  const framesDir = join(tempDir, 'svg-frames');
  await mkdir(framesDir, { recursive: true });

  const mediaHrefMap = await resolveProjectImageHrefs(project, userId, tempDir, r2Configured);
  const audioInputs = await resolveProjectAudioInputs(project, userId, tempDir, r2Configured);

  // Step 1: Deterministically generate SVG frames to disk (tiny footprint, zero browser/mobile RAM load)
  const renderStartMs = Date.now();
  const reportEvery = Math.max(1, Math.floor(fps / 3));

  for (let frameIndex = 0; frameIndex < totalFrames; frameIndex += 1) {
    if (isCancelled()) throw new Error('EXPORT_CANCELLED');
    const timeMs = Math.min(totalDurationMs, (frameIndex / fps) * 1000);
    const svg = renderMotionFrameToSvg(project, timeMs, mediaHrefMap);
    const frameFile = join(framesDir, `f_${String(frameIndex).padStart(6, '0')}.svg`);
    await writeFile(frameFile, svg, 'utf8');

    if (frameIndex === 0 || (frameIndex + 1) % reportEvery === 0 || frameIndex === totalFrames - 1) {
      const elapsedSec = Math.max(0.05, (Date.now() - renderStartMs) / 1000);
      const completed = frameIndex + 1;
      const fpsMeasured = completed / elapsedSec;
      const remainingFrames = totalFrames - completed;
      const etaSeconds = completed >= 5 && fpsMeasured > 0 ? Math.ceil(remainingFrames / fpsMeasured) : null;
      const pct = Math.min(60, Math.round((completed / totalFrames) * 60));
      onProgress?.({
        stage: 'rendering',
        framesCompleted: completed,
        totalFrames,
        percent: pct,
        fpsMeasured: Math.round(fpsMeasured * 10) / 10,
        etaSeconds,
      });
    }
  }

  if (isCancelled()) throw new Error('EXPORT_CANCELLED');

  // Step 2: Encode SVG frame sequence + mixed audio tracks directly into H.264/AAC MP4 at exact user bitrate
  const width = Math.max(320, Math.floor(project.width / 2) * 2);
  const height = Math.max(320, Math.floor(project.height / 2) * 2);
  const maxRate = `${Math.round(bitrateMbps * 1.25)}M`;
  const bufSize = `${Math.round(bitrateMbps * 2)}M`;

  const args: string[] = [
    '-hide_banner',
    '-loglevel', 'error',
    '-y',
    '-framerate', String(fps),
    '-c:v', 'librsvg',
    '-i', join(framesDir, 'f_%06d.svg'),
    '-f', 'lavfi',
    '-t', totalDurationSec.toFixed(3),
    '-i', 'anullsrc=r=48000:cl=stereo',
  ];

  // Add user audio track inputs
  for (const item of audioInputs) {
    args.push('-i', item.filePath);
  }

  if (audioInputs.length > 0) {
    const filterChains: string[] = ['[1:a]volume=0.0[a0]'];
    const mixLabels: string[] = ['[a0]'];
    audioInputs.forEach((item, idx) => {
      const inputIndex = idx + 2;
      const label = `[at${idx}]`;
      const trimStartSec = Math.max(0, (item.track.trimStartMs ?? 0) / 1000);
      const trackDurSec = Math.max(0.1, item.track.durationMs / 1000);
      const delayMs = Math.max(0, Math.round(item.track.startMs));
      const vol = Math.max(0, Math.min(1.5, item.track.volume));
      const fadeInSec = Math.max(0, Math.min(trackDurSec * 0.5, (item.track.fadeInMs ?? 0) / 1000));
      const fadeOutSec = Math.max(0, Math.min(trackDurSec * 0.5, (item.track.fadeOutMs ?? 0) / 1000));

      const chainParts = [
        `atrim=start=${trimStartSec.toFixed(3)}:duration=${trackDurSec.toFixed(3)}`,
        'asetpts=PTS-STARTPTS',
        `volume=${vol.toFixed(3)}`,
      ];
      if (fadeInSec > 0.02) chainParts.push(`afade=t=in:st=0:d=${fadeInSec.toFixed(3)}`);
      if (fadeOutSec > 0.02) chainParts.push(`afade=t=out:st=${Math.max(0, trackDurSec - fadeOutSec).toFixed(3)}:d=${fadeOutSec.toFixed(3)}`);
      if (delayMs > 0) chainParts.push(`adelay=${delayMs}|${delayMs}`);
      filterChains.push(`[${inputIndex}:a]${chainParts.join(',')}${label}`);
      mixLabels.push(label);
    });
    filterChains.push(`${mixLabels.join('')}amix=inputs=${mixLabels.length}:duration=first:dropout_transition=0[aout]`);
    args.push('-filter_complex', filterChains.join(';'), '-map', '0:v:0', '-map', '[aout]');
  } else {
    args.push('-map', '0:v:0', '-map', '1:a:0');
  }

  args.push(
    '-t', totalDurationSec.toFixed(3),
    '-vf', `scale=${width}:${height}:flags=lanczos`,
    '-c:v', 'libx264',
    '-preset', 'medium',
    '-profile:v', 'high',
    '-level', '4.1',
    '-pix_fmt', 'yuv420p',
    '-r', String(fps),
    '-b:v', `${bitrateMbps}M`,
    '-maxrate', maxRate,
    '-bufsize', bufSize,
    '-c:a', 'aac',
    '-b:a', '192k',
    '-ar', '48000',
    '-ac', '2',
    '-movflags', '+faststart',
    '-progress', 'pipe:1',
    outputPath,
  );

  const encodeStartMs = Date.now();
  try {
    await new Promise<void>((resolvePromise, reject) => {
      const child = spawn(ffmpeg, args, { stdio: ['ignore', 'pipe', 'pipe'] });
      onSpawnChild?.(child);
      let stdoutBuf = '';
      let stderr = '';
      const timeout = setTimeout(() => {
        child.kill('SIGKILL');
        reject(new Error('FFMPEG_TIMEOUT'));
      }, 15 * 60_000);

      child.stdout?.on('data', chunk => {
        stdoutBuf += String(chunk);
        const lines = stdoutBuf.split(/\r?\n/);
        stdoutBuf = lines.pop() ?? '';
        let outTimeUs: number | null = null;
        let speedRatio: number | null = null;
        let isEnd = false;
        for (const line of lines) {
          const idx = line.indexOf('=');
          if (idx <= 0) continue;
          const k = line.slice(0, idx).trim();
          const v = line.slice(idx + 1).trim();
          if (k === 'out_time_us' || k === 'out_time_ms') {
            const n = Number(v);
            if (Number.isFinite(n) && n >= 0) outTimeUs = n;
          } else if (k === 'speed') {
            const m = v.match(/([0-9]+(?:\.[0-9]+)?)x/i);
            if (m) speedRatio = Number(m[1]);
          } else if (k === 'progress' && v === 'end') {
            isEnd = true;
          }
        }
        if (outTimeUs !== null || isEnd) {
          const outSec = outTimeUs !== null ? outTimeUs / 1_000_000 : totalDurationSec;
          const frac = Math.min(1, Math.max(0, outSec / totalDurationSec));
          const pct = isEnd ? 100 : Math.min(99, 60 + Math.round(frac * 39));
          const remainingMedia = Math.max(0, totalDurationSec - outSec);
          const elapsedMs = Date.now() - encodeStartMs;
          let etaSeconds: number | null = null;
          if (isEnd) etaSeconds = 0;
          else if (speedRatio && speedRatio >= 0.02 && outSec >= 0.3) etaSeconds = Math.ceil(remainingMedia / speedRatio);
          else if (frac >= 0.08 && elapsedMs >= 1000) etaSeconds = Math.max(1, Math.ceil(((elapsedMs / frac) - elapsedMs) / 1000));
          onProgress?.({
            stage: 'encoding',
            framesCompleted: totalFrames,
            totalFrames,
            percent: pct,
            fpsMeasured: speedRatio ? Math.round(speedRatio * fps * 10) / 10 : null,
            etaSeconds,
          });
        }
      });

      child.stderr?.on('data', chunk => {
        stderr = (stderr + String(chunk)).slice(-6_000);
      });
      child.once('error', err => {
        clearTimeout(timeout);
        onSpawnChild?.(null);
        reject(err);
      });
      child.once('close', code => {
        clearTimeout(timeout);
        onSpawnChild?.(null);
        if (isCancelled()) {
          reject(new Error('EXPORT_CANCELLED'));
          return;
        }
        if (code === 0) resolvePromise();
        else reject(new Error(`MOTION_SERVER_ENCODE_FAILED: ${stderr.slice(-1_200)}`));
      });
    });
  } finally {
    // Immediately reclaim SVG frame disk space once MP4 is produced
    await rm(framesDir, { recursive: true, force: true }).catch(() => undefined);
  }
}
