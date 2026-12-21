import { drawIllustrationPreset } from './motionCutoutLibrary';
import { MOTION_LEGACY_ASSET_DEFAULTS } from './assetRegistry';
import {
  drawCaliperCallout,
  drawCutawayVisualisation,
  drawEnvironmentLayer,
  drawGaugeVisualisation,
  drawOverEarHeadphonesFallback,
  drawMotionThreePrimitiveFallback,
  drawLightCone,
  drawParametricCharacter,
  drawSceneTextureOverlay,
  drawTimelineRibbon,
  sanitizeSvgMarkup,
} from './motionNativePrimitives';
import { lookupMotionMediaFromCache } from './motionAssets';
import { layoutMapPinLabels } from './motionMapLayout';
import { GEO_POLYGONS, getRegionPolygons, projectLonLatToBox, resolveMapBounds } from './motionGeoData';
import {
  evaluateMotionProjectAtTime,
  type EvaluatedLayer,
  type EvaluatedSceneState,
} from './motionTimeline';
import type { MotionLayer, MotionProject, MotionScene } from './motionTypes';
import type { MotionThreeRenderer } from './motionThreeRenderer';

const inlineSvgImageCache = new Map<string, HTMLImageElement>();

function getOrLoadInlineSvgImage(rawMarkup: string): HTMLImageElement | null {
  if (typeof window === 'undefined' || typeof Image === 'undefined') return null;
  const clean = sanitizeSvgMarkup(rawMarkup);
  if (!clean) return null;
  const existing = inlineSvgImageCache.get(clean);
  if (existing) return existing;
  const img = new Image();
  img.decoding = 'sync';
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(clean)}`;
  if (inlineSvgImageCache.size > 160) {
    const firstKey = inlineSvgImageCache.keys().next().value;
    if (firstKey) inlineSvgImageCache.delete(firstKey);
  }
  inlineSvgImageCache.set(clean, img);
  return img;
}

export interface MotionRendererFallbackDiagnostic {
  code: 'WEBGL_FALLBACK';
  layerId: string;
  layerKind: 'map-3d' | 'object-3d';
  outcome: 'approximation' | 'unavailable';
  message: string;
}

export interface MotionRenderOptions {
  threeRenderer?: MotionThreeRenderer | null;
  imageCache?: Map<string, HTMLImageElement>;
  videoCache?: Map<string, HTMLVideoElement>;
  selectedLayerId?: string | null;
  showSelectionOverlay?: boolean;
  /** Called once per affected layer per render-options lifecycle when WebGL cannot render it. */
  onRendererFallback?: (diagnostic: MotionRendererFallbackDiagnostic) => void;
  reportedRendererFallbackLayerIds?: Set<string>;
}

let cachedNoisePattern: HTMLCanvasElement | null = null;

function getGrainTile(): HTMLCanvasElement {
  if (cachedNoisePattern) return cachedNoisePattern;
  const tile = document.createElement('canvas');
  tile.width = 160;
  tile.height = 160;
  const ctx = tile.getContext('2d');
  if (ctx) {
    const img = ctx.createImageData(160, 160);
    let seed = 1337;
    for (let i = 0; i < img.data.length; i += 4) {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      const v = (seed >>> 24) & 0xff;
      img.data[i] = v;
      img.data[i + 1] = v;
      img.data[i + 2] = v;
      img.data[i + 3] = 26;
    }
    ctx.putImageData(img, 0, 0);
  }
  cachedNoisePattern = tile;
  return tile;
}

function drawSceneBackground(ctx: CanvasRenderingContext2D, scene: MotionScene, width: number, height: number): void {
  const bg = scene.background;
  ctx.save();
  if (bg.kind === 'gradient' || bg.kind === 'editorial-red' || bg.kind === 'dark-atlas' || bg.kind === 'studio-backdrop') {
    const grad = ctx.createRadialGradient(
      width * 0.5,
      height * (bg.kind === 'studio-backdrop' ? 0.32 : 0.42),
      width * 0.05,
      width * 0.5,
      height * 0.5,
      width * 0.78,
    );
    grad.addColorStop(0, bg.color);
    grad.addColorStop(1, bg.secondaryColor || '#090d16');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
  } else if (bg.kind === 'mesh-gradient') {
    ctx.fillStyle = bg.secondaryColor || '#090d16';
    ctx.fillRect(0, 0, width, height);
    const orb1 = ctx.createRadialGradient(width * 0.22, height * 0.28, 10, width * 0.22, height * 0.28, width * 0.55);
    orb1.addColorStop(0, bg.color);
    orb1.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = orb1;
    ctx.fillRect(0, 0, width, height);
    const orb2 = ctx.createRadialGradient(width * 0.8, height * 0.72, 10, width * 0.8, height * 0.72, width * 0.52);
    orb2.addColorStop(0, '#6366f1');
    orb2.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalAlpha = 0.55;
    ctx.fillStyle = orb2;
    ctx.fillRect(0, 0, width, height);
    ctx.globalAlpha = 1;
  } else if (bg.kind === 'blueprint-grid') {
    const grad = ctx.createLinearGradient(0, 0, width, height);
    grad.addColorStop(0, bg.color || '#0c2d57');
    grad.addColorStop(1, bg.secondaryColor || '#071b36');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
    ctx.strokeStyle = 'rgba(125, 211, 252, 0.14)';
    ctx.lineWidth = 1;
    for (let x = 0; x <= width; x += 48) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
      ctx.stroke();
    }
    for (let y = 0; y <= height; y += 48) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
      ctx.stroke();
    }
  } else if (bg.kind === 'newsroom') {
    const grad = ctx.createLinearGradient(0, 0, width, height);
    grad.addColorStop(0, bg.color || '#0b1630');
    grad.addColorStop(0.55, bg.secondaryColor || '#13274f');
    grad.addColorStop(1, '#070e1f');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.16)';
    ctx.lineWidth = 2;
    for (let i = -2; i < 10; i += 1) {
      ctx.beginPath();
      ctx.moveTo(i * 180, 0);
      ctx.lineTo(i * 180 + 260, height);
      ctx.stroke();
    }
  } else if (bg.kind === 'chalkboard') {
    const grad = ctx.createRadialGradient(width * 0.5, height * 0.45, 20, width * 0.5, height * 0.5, width * 0.75);
    grad.addColorStop(0, bg.color || '#1f332b');
    grad.addColorStop(1, bg.secondaryColor || '#121f1a');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
  } else if (bg.kind === 'paper') {
    const grad = ctx.createLinearGradient(0, 0, width, height);
    grad.addColorStop(0, bg.color);
    grad.addColorStop(1, bg.secondaryColor || '#d4c9b4');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
    // Subtle aged paper fibers & vignette
    ctx.strokeStyle = 'rgba(120, 95, 65, 0.08)';
    ctx.lineWidth = 1;
    for (let y = 24; y < height; y += 36) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
      ctx.stroke();
    }
  } else if (bg.kind === 'underwater') {
    const grad = ctx.createLinearGradient(0, 0, 0, height);
    grad.addColorStop(0, bg.color || '#38bdf8');
    grad.addColorStop(0.5, '#0284c7');
    grad.addColorStop(1, bg.secondaryColor || '#0c4a6e');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
    // Surface caustic shimmer rays
    ctx.fillStyle = 'rgba(224, 242, 254, 0.14)';
    for (let i = 0; i < 4; i += 1) {
      const rx = width * (0.12 + i * 0.24);
      ctx.beginPath();
      ctx.moveTo(rx, 0);
      ctx.lineTo(rx + width * 0.11, 0);
      ctx.lineTo(rx - width * 0.06, height);
      ctx.lineTo(rx - width * 0.14, height);
      ctx.closePath();
      ctx.fill();
    }
  } else if (bg.kind === 'dusk-city') {
    const grad = ctx.createLinearGradient(0, 0, 0, height);
    grad.addColorStop(0, bg.color || '#172554');
    grad.addColorStop(0.65, '#1e293b');
    grad.addColorStop(1, bg.secondaryColor || '#090d16');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
    // Layered twilight skyline silhouettes + warm practical windows
    ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
    const cols = 8;
    for (let i = 0; i < cols; i += 1) {
      const bw = width / cols + 10;
      const bh = height * (0.2 + ((i * 19) % 5) * 0.045);
      const bx = i * (width / cols) - 4;
      const by = height - bh;
      ctx.fillRect(bx, by, bw, bh);
      ctx.fillStyle = 'rgba(251, 191, 36, 0.45)';
      for (let wy = by + 16; wy < height - 24; wy += 24) {
        if ((i + Math.floor(wy)) % 3 === 0) {
          ctx.fillRect(bx + 12, wy, 10, 12);
          ctx.fillRect(bx + bw - 26, wy, 10, 12);
        }
      }
      ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
    }
  } else if (bg.kind === 'cross-section') {
    const grad = ctx.createLinearGradient(0, 0, 0, height);
    grad.addColorStop(0, '#0f172a');
    grad.addColorStop(0.24, bg.color || '#292524');
    grad.addColorStop(0.65, '#1c1917');
    grad.addColorStop(1, bg.secondaryColor || '#0c0a09');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
    // Geological / structural horizon bands
    ctx.fillStyle = 'rgba(255, 255, 255, 0.035)';
    for (let band = 1; band <= 4; band += 1) {
      ctx.fillRect(0, height * (0.22 * band), width, 3);
    }
  } else if (bg.kind === 'clean-white') {
    const grad = ctx.createLinearGradient(0, 0, 0, height);
    grad.addColorStop(0, bg.color || '#ffffff');
    grad.addColorStop(1, bg.secondaryColor || '#f1f5f9');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
  } else if (bg.kind === 'noir-stage') {
    const grad = ctx.createRadialGradient(width * 0.5, height * 0.35, 12, width * 0.5, height * 0.5, Math.max(width, height) * 0.72);
    grad.addColorStop(0, bg.secondaryColor || '#1e293b');
    grad.addColorStop(1, bg.color || '#050507');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
  } else {
    ctx.fillStyle = bg.color;
    ctx.fillRect(0, 0, width, height);
  }

  if (bg.kind === 'dark-atlas') {
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.07)';
    ctx.lineWidth = 1;
    for (let x = 0; x <= width; x += 80) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
      ctx.stroke();
    }
    for (let y = 0; y <= height; y += 80) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
      ctx.stroke();
    }
  }

  if ((bg.grain ?? 0) > 0) {
    const pattern = ctx.createPattern(getGrainTile(), 'repeat');
    if (pattern) {
      ctx.globalAlpha = Math.min(0.65, bg.grain ?? 0.2);
      ctx.fillStyle = pattern;
      ctx.fillRect(0, 0, width, height);
    }
  }
  ctx.restore();
}

function wrapTextLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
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
      const test = `${current} ${words[i]}`;
      if (ctx.measureText(test).width <= maxWidth) {
        current = test;
      } else {
        lines.push(current);
        current = words[i];
      }
    }
    lines.push(current);
  }
  return lines;
}

function draw2DMapLayer(
  ctx: CanvasRenderingContext2D,
  evalLayer: EvaluatedLayer,
  w: number,
  h: number,
): void {
  const cfg = evalLayer.layer.mapConfig;
  if (!cfg) return;
  const bounds = resolveMapBounds(cfg.region, cfg.centerLon, cfg.centerLat, cfg.zoom);
  const isDark = cfg.style === 'dark-radar' || cfg.style === 'satellite-relief' || cfg.style === 'globe-3d';

  // Ocean backdrop
  ctx.fillStyle = isDark ? '#081828' : '#cfe2f3';
  ctx.fillRect(0, 0, w, h);

  if (cfg.showGrid) {
    ctx.strokeStyle = isDark ? 'rgba(56, 189, 248, 0.12)' : 'rgba(15, 23, 42, 0.08)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 10; i += 1) {
      ctx.beginPath();
      ctx.moveTo((i / 10) * w, 0);
      ctx.lineTo((i / 10) * w, h);
      ctx.stroke();
    }
    for (let j = 1; j < 6; j += 1) {
      ctx.beginPath();
      ctx.moveTo(0, (j / 6) * h);
      ctx.lineTo(w, (j / 6) * h);
      ctx.stroke();
    }
  }

  const highlightMap = new Map(cfg.highlightCountries.map(item => [item.code, item]));
  const polygons = getRegionPolygons(cfg.region);

  for (const poly of polygons) {
    const hl = highlightMap.get(poly.code);
    for (const ring of poly.rings) {
      ctx.beginPath();
      ring.forEach(([lon, lat], idx) => {
        const pt = projectLonLatToBox(lon, lat, bounds, w, h);
        if (idx === 0) ctx.moveTo(pt.x, pt.y);
        else ctx.lineTo(pt.x, pt.y);
      });
      ctx.closePath();
      ctx.fillStyle = hl?.fill ?? (isDark ? '#1e293b' : '#cbd5e1');
      ctx.fill();
      ctx.strokeStyle = hl?.stroke ?? (isDark ? '#334155' : '#94a3b8');
      ctx.lineWidth = hl ? 2.5 : 1.5;
      ctx.stroke();
    }

    if (hl?.label) {
      const c = projectLonLatToBox(poly.centroid[0], poly.centroid[1], bounds, w, h);
      const countryFont = Math.max(22, Math.min(30, Math.round(Math.min(w, h) * 0.03)));
      ctx.font = `800 ${countryFont}px "Plus Jakarta Sans", system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = isDark ? '#f8fafc' : '#0f172a';
      ctx.fillText(hl.label, c.x, c.y + Math.round(countryFont * 1.5), w * 0.45);
    }

    // Optional scale comparison overlay (e.g. Maryland outline overlaid on Taiwan)
    if (hl?.showComparison && GEO_POLYGONS[hl.showComparison]) {
      const cmp = GEO_POLYGONS[hl.showComparison];
      ctx.save();
      ctx.setLineDash([8, 5]);
      for (const ring of cmp.rings) {
        ctx.beginPath();
        ring.forEach(([lon, lat], idx) => {
          const pt = projectLonLatToBox(lon, lat, bounds, w, h);
          if (idx === 0) ctx.moveTo(pt.x, pt.y);
          else ctx.lineTo(pt.x, pt.y);
        });
        ctx.closePath();
        ctx.fillStyle = 'rgba(250, 204, 21, 0.24)';
        ctx.fill();
        ctx.strokeStyle = '#ca8a04';
        ctx.lineWidth = 3;
        ctx.stroke();
      }
      const c = projectLonLatToBox(cmp.centroid[0], cmp.centroid[1], bounds, w, h);
      ctx.setLineDash([]);
      const scaleFont = Math.max(17, Math.min(22, Math.round(Math.min(w, h) * 0.022)));
      ctx.font = `800 ${scaleFont}px "IBM Plex Mono", monospace`;
      const scaleW = Math.max(168, ctx.measureText('MARYLAND SCALE').width + 24);
      const scaleH = Math.round(scaleFont * 1.8);
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.roundRect(c.x - scaleW / 2, c.y - scaleH - 42, scaleW, scaleH, 6);
      ctx.fill();
      ctx.fillStyle = '#fef08a';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('MARYLAND SCALE', c.x, c.y - scaleH / 2 - 42, scaleW - 14);
      ctx.restore();
    }
  }

  // Animated Routes
  const prog = evalLayer.pathProgress;
  for (const route of cfg.routes) {
    const p0 = projectLonLatToBox(route.fromLon, route.fromLat, bounds, w, h);
    const p2 = projectLonLatToBox(route.toLon, route.toLat, bounds, w, h);
    const p1 = {
      x: (p0.x + p2.x) * 0.5,
      y: (p0.y + p2.y) * 0.5 - (route.arcHeight ?? 58),
    };
    ctx.save();
    if (route.dashed) ctx.setLineDash([10, 7]);
    if (route.glow) {
      ctx.shadowColor = route.color;
      ctx.shadowBlur = 16;
    }
    ctx.strokeStyle = route.color;
    ctx.lineWidth = route.width ?? 3.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    const steps = 40;
    const maxStep = Math.max(1, Math.floor(steps * prog));
    let headX = p0.x;
    let headY = p0.y;
    for (let s = 0; s <= maxStep; s += 1) {
      const t = s / steps;
      const inv = 1 - t;
      const x = inv * inv * p0.x + 2 * inv * t * p1.x + t * t * p2.x;
      const y = inv * inv * p0.y + 2 * inv * t * p1.y + t * t * p2.y;
      if (s === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
      headX = x;
      headY = y;
    }
    ctx.stroke();

    // Moving glowing head dot
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.arc(headX, headY, 6, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.strokeStyle = route.color;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.restore();
  }

  // Pre-measure and collision-resolve every pin badge before drawing any labels.
  const pinLabelFont = Math.max(20, Math.min(28, Math.round(Math.min(w, h) * 0.025)));
  const pinSubFont = Math.max(16, Math.min(21, Math.round(pinLabelFont * 0.78)));
  const padPinX = 14;
  const padPinY = 9;
  const pinLabelLayouts = layoutMapPinLabels(
    cfg.pins.map(pin => {
      const anchor = projectLonLatToBox(pin.lon, pin.lat, bounds, w, h);
      ctx.save();
      ctx.font = `800 ${pinLabelFont}px "Plus Jakarta Sans", system-ui, sans-serif`;
      const labelW = ctx.measureText(pin.label).width;
      let subW = 0;
      if (pin.sublabel) {
        ctx.font = `600 ${pinSubFont}px "IBM Plex Mono", monospace`;
        subW = ctx.measureText(pin.sublabel).width;
      }
      ctx.restore();
      const width = Math.min(w * 0.56, Math.max(labelW, subW) + padPinX * 2);
      const height = pin.sublabel
        ? Math.round(pinLabelFont + pinSubFont + padPinY * 2 + 6)
        : Math.round(pinLabelFont + padPinY * 2);
      return { anchorX: anchor.x, anchorY: anchor.y, width, height };
    }),
    w,
    h,
  );

  // Location Pins & Pulsing Radar Rings
  cfg.pins.forEach((pin, pinIndex) => {
    const pt = projectLonLatToBox(pin.lon, pin.lat, bounds, w, h);
    if (pin.pulse) {
      const t = (evalLayer.localTimeMs % 1600) / 1600;
      for (let i = 0; i < 2; i += 1) {
        const rt = (t + i * 0.5) % 1;
        ctx.save();
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 8 + rt * 38, 0, Math.PI * 2);
        ctx.strokeStyle = pin.color;
        ctx.globalAlpha = 1 - rt;
        ctx.lineWidth = 2.5;
        ctx.stroke();
        ctx.restore();
      }
    }
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, 7, 0, Math.PI * 2);
    ctx.fillStyle = pin.color;
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // Collision-resolved editorial label badge.
    const layout = pinLabelLayouts[pinIndex];
    ctx.save();
    ctx.fillStyle = pin.badgeStyle === 'light' ? 'rgba(255,255,255,0.96)' : pin.badgeStyle === 'accent' ? pin.color : 'rgba(15, 23, 42, 0.94)';
    ctx.beginPath();
    ctx.roundRect(layout.x, layout.y, layout.width, layout.height, 8);
    ctx.fill();
    ctx.fillStyle = pin.badgeStyle === 'light' ? '#0f172a' : '#ffffff';
    ctx.font = `800 ${pinLabelFont}px "Plus Jakarta Sans", system-ui, sans-serif`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(pin.label, layout.x + padPinX, layout.y + padPinY, layout.width - padPinX * 2);
    if (pin.sublabel) {
      ctx.font = `600 ${pinSubFont}px "IBM Plex Mono", monospace`;
      ctx.globalAlpha = 0.88;
      ctx.fillText(pin.sublabel, layout.x + padPinX, layout.y + padPinY + pinLabelFont + 5, layout.width - padPinX * 2);
    }
    ctx.restore();
  });
}

function drawChartLayer(
  ctx: CanvasRenderingContext2D,
  evalLayer: EvaluatedLayer,
  w: number,
  h: number,
): void {
  const cfg = evalLayer.layer.chartConfig;
  if (!cfg) return;
  const prog = evalLayer.revealProgress;

  // Card background
  if (evalLayer.layer.backgroundColor && evalLayer.layer.backgroundColor !== 'transparent') {
    ctx.fillStyle = evalLayer.layer.backgroundColor;
    ctx.beginPath();
    ctx.roundRect(0, 0, w, h, evalLayer.layer.borderRadius);
    ctx.fill();
  }
  if (evalLayer.layer.borderWidth > 0) {
    ctx.strokeStyle = evalLayer.layer.borderColor;
    ctx.lineWidth = evalLayer.layer.borderWidth;
    ctx.beginPath();
    ctx.roundRect(0, 0, w, h, evalLayer.layer.borderRadius);
    ctx.stroke();
  }

  const padX = Math.max(26, Math.round(w * 0.04));
  const titleFont = Math.max(24, Math.min(36, Math.round(Math.min(w * 0.044, h * 0.092))));
  const subFont = Math.max(17, Math.min(24, Math.round(titleFont * 0.7)));
  const valFont = Math.max(20, Math.min(29, Math.round(Math.min(w * 0.036, h * 0.078))));
  const axisFont = Math.max(17, Math.min(23, Math.round(Math.min(w * 0.028, h * 0.066))));
  const legendFont = Math.max(18, Math.min(24, Math.round(Math.min(w * 0.028, h * 0.068))));

  let topY = Math.max(22, Math.round(h * 0.055));
  if (cfg.title) {
    ctx.fillStyle = evalLayer.color;
    ctx.font = `800 ${titleFont}px "Plus Jakarta Sans", system-ui, sans-serif`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(cfg.title, padX, topY, Math.max(80, w - padX * 2));
    topY += Math.round(titleFont * 1.32);
  }
  if (cfg.subtitle) {
    ctx.fillStyle = 'rgba(226, 232, 240, 0.78)';
    ctx.font = `600 ${subFont}px "Plus Jakarta Sans", system-ui, sans-serif`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(cfg.subtitle, padX, topY, Math.max(80, w - padX * 2));
    topY += Math.round(subFont * 1.48);
  }

  const plotW = w - padX * 2;
  const bottomReserve = Math.max(46, Math.round(axisFont * 2.15));
  const plotH = Math.max(60, h - topY - bottomReserve);
  const maxVal = Math.max(1, ...cfg.data.map(d => d.value));

  if (cfg.chartType === 'bar') {
    const count = Math.max(1, cfg.data.length);
    const barGap = Math.max(14, Math.round(plotW * 0.03));
    const barW = Math.max(28, (plotW - barGap * (count - 1)) / count);
    const valueHeadroom = Math.round(valFont * 1.45);
    cfg.data.forEach((d, idx) => {
      const bx = padX + idx * (barW + barGap);
      const bh = (d.value / maxVal) * Math.max(24, plotH - valueHeadroom) * prog;
      const by = topY + plotH - bh;
      ctx.fillStyle = d.color;
      ctx.beginPath();
      ctx.roundRect(bx, by, barW, Math.max(4, bh), [8, 8, 0, 0]);
      ctx.fill();
      if (cfg.showValues) {
        ctx.fillStyle = '#ffffff';
        ctx.font = `800 ${valFont}px "IBM Plex Mono", monospace`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'bottom';
        ctx.fillText(
          `${Math.round(d.value * prog)}${cfg.unit ?? ''}`,
          bx + barW / 2,
          by - 8,
          barW + barGap * 0.7,
        );
      }
      ctx.fillStyle = 'rgba(241, 245, 249, 0.94)';
      ctx.font = `700 ${axisFont}px "Plus Jakarta Sans", system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillText(d.label, bx + barW / 2, topY + plotH + 10, barW + barGap * 0.75);
    });
  } else if (cfg.chartType === 'line') {
    const pts = cfg.data.map((d, idx) => ({
      x: padX + (idx / Math.max(1, cfg.data.length - 1)) * plotW,
      y: topY + plotH - (d.value / maxVal) * Math.max(24, plotH - 28),
      datum: d,
    }));
    ctx.strokeStyle = cfg.data[0]?.color || '#38bdf8';
    ctx.lineWidth = 4;
    ctx.beginPath();
    const visiblePts = Math.max(1, Math.ceil(pts.length * prog));
    for (let i = 0; i < visiblePts; i += 1) {
      if (i === 0) ctx.moveTo(pts[i].x, pts[i].y);
      else ctx.lineTo(pts[i].x, pts[i].y);
    }
    ctx.stroke();
    const maxPtLabelW = Math.max(52, plotW / Math.max(1, pts.length));
    for (let i = 0; i < visiblePts; i += 1) {
      ctx.beginPath();
      ctx.arc(pts[i].x, pts[i].y, 6.5, 0, Math.PI * 2);
      ctx.fillStyle = pts[i].datum.color;
      ctx.fill();
      ctx.fillStyle = 'rgba(241, 245, 249, 0.92)';
      ctx.font = `700 ${axisFont}px "Plus Jakarta Sans", system-ui, sans-serif`;
      ctx.textAlign = i === 0 ? 'left' : i === pts.length - 1 ? 'right' : 'center';
      ctx.textBaseline = 'top';
      ctx.fillText(pts[i].datum.label, pts[i].x, topY + plotH + 10, maxPtLabelW);
    }
  } else if (cfg.chartType === 'pie' || cfg.chartType === 'donut') {
    const total = Math.max(1, cfg.data.reduce((sum, d) => sum + d.value, 0));
    const r = Math.min(plotW * 0.34, plotH * 0.44);
    const cx = padX + r + 12;
    const cy = topY + plotH / 2;
    let startA = -Math.PI / 2;
    const sweepTotal = Math.PI * 2 * prog;
    let swept = 0;
    for (const d of cfg.data) {
      const slice = (d.value / total) * Math.PI * 2;
      const drawSlice = Math.min(slice, Math.max(0, sweepTotal - swept));
      if (drawSlice > 0) {
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.arc(cx, cy, r, startA, startA + drawSlice);
        ctx.closePath();
        ctx.fillStyle = d.color;
        ctx.fill();
      }
      startA += slice;
      swept += slice;
    }
    if (cfg.chartType === 'donut') {
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.56, 0, Math.PI * 2);
      ctx.fillStyle =
        evalLayer.layer.backgroundColor && evalLayer.layer.backgroundColor !== 'transparent'
          ? evalLayer.layer.backgroundColor
          : '#0f172a';
      ctx.fill();
    }
    // Legend
    const lx = cx + r + 26;
    const legendMaxW = Math.max(80, w - lx - padX - 24);
    const rowStep = Math.max(Math.round(legendFont * 1.55), Math.min(44, Math.floor(plotH / Math.max(1, cfg.data.length))));
    cfg.data.forEach((d, idx) => {
      const ly = topY + 14 + idx * rowStep;
      const swatch = Math.max(14, Math.round(legendFont * 0.75));
      ctx.fillStyle = d.color;
      ctx.beginPath();
      ctx.roundRect(lx, ly + 2, swatch, swatch, 4);
      ctx.fill();
      ctx.fillStyle = evalLayer.color;
      ctx.font = `700 ${legendFont}px "Plus Jakarta Sans", system-ui, sans-serif`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText(`${d.label} (${d.value}${cfg.unit ?? ''})`, lx + swatch + 12, ly, legendMaxW);
    });
  } else if (cfg.chartType === 'area') {
    const pts = cfg.data.map((d, idx) => ({
      x: padX + (idx / Math.max(1, cfg.data.length - 1)) * plotW,
      y: topY + plotH - (d.value / maxVal) * plotH * prog,
      d,
    }));
    if (pts.length >= 2) {
      ctx.beginPath();
      ctx.moveTo(pts[0].x, topY + plotH);
      pts.forEach(p => ctx.lineTo(p.x, p.y));
      ctx.lineTo(pts[pts.length - 1].x, topY + plotH);
      ctx.closePath();
      const grad = ctx.createLinearGradient(0, topY, 0, topY + plotH);
      grad.addColorStop(0, cfg.data[0]?.color || '#38bdf8');
      grad.addColorStop(1, 'rgba(56, 189, 248, 0.04)');
      ctx.globalAlpha = 0.45;
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.globalAlpha = 1;

      ctx.strokeStyle = cfg.data[0]?.color || '#38bdf8';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      pts.forEach((p, idx) => {
        if (idx === 0) ctx.moveTo(p.x, p.y);
        else ctx.lineTo(p.x, p.y);
      });
      ctx.stroke();
      const maxPtLabelW = Math.max(52, plotW / Math.max(1, pts.length));
      pts.forEach((p, idx) => {
        ctx.beginPath();
        ctx.arc(p.x, p.y, 5.5, 0, Math.PI * 2);
        ctx.fillStyle = p.d.color;
        ctx.fill();
        ctx.fillStyle = 'rgba(241, 245, 249, 0.9)';
        ctx.font = `700 ${axisFont}px "Plus Jakarta Sans", system-ui, sans-serif`;
        ctx.textAlign = idx === 0 ? 'left' : idx === pts.length - 1 ? 'right' : 'center';
        ctx.textBaseline = 'top';
        ctx.fillText(p.d.label, p.x, topY + plotH + 10, maxPtLabelW);
      });
    }
  } else {
    // Progress & comparison horizontal bars
    const availableH = Math.max(60, h - topY - 22);
    const rowH = Math.max(48, Math.min(78, availableH / Math.max(1, cfg.data.length)));
    const rowFont = Math.max(18, Math.min(25, Math.round(rowH * 0.36)));
    const trackH = cfg.chartType === 'comparison' ? Math.max(18, Math.round(rowH * 0.28)) : Math.max(14, Math.round(rowH * 0.24));
    const trackOffset = Math.round(rowFont * 1.28);
    cfg.data.forEach((d, idx) => {
      const ry = topY + idx * rowH;
      ctx.fillStyle = evalLayer.color;
      ctx.font = `700 ${rowFont}px "Plus Jakarta Sans", system-ui, sans-serif`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText(d.label, padX, ry, plotW * 0.72);
      if (cfg.showValues !== false) {
        ctx.font = `800 ${rowFont}px "IBM Plex Mono", monospace`;
        ctx.textAlign = 'right';
        ctx.fillText(`${Math.round(d.value * prog)}${cfg.unit ?? ''}`, padX + plotW, ry, plotW * 0.28);
      }
      ctx.fillStyle = 'rgba(255,255,255,0.14)';
      ctx.beginPath();
      ctx.roundRect(padX, ry + trackOffset, plotW, trackH, trackH / 2);
      ctx.fill();
      ctx.fillStyle = d.color;
      ctx.beginPath();
      ctx.roundRect(
        padX,
        ry + trackOffset,
        Math.max(8, plotW * (d.value / maxVal) * prog),
        trackH,
        trackH / 2,
      );
      ctx.fill();
    });
  }
}

function drawRendererFallbackNotice(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  title: string,
  detail?: string,
  compact = false,
): void {
  const boxWidth = compact ? Math.min(width - 16, 148) : Math.min(width - 20, 300);
  const boxHeight = compact ? 24 : 58;
  const x = compact ? 8 : (width - boxWidth) / 2;
  const y = compact ? 8 : (height - boxHeight) / 2;

  ctx.save();
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
  ctx.filter = 'none';
  ctx.shadowColor = 'transparent';
  ctx.shadowBlur = 0;
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = 0;
  ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
  ctx.fillRect(x, y, boxWidth, boxHeight);
  ctx.strokeStyle = 'rgba(251, 191, 36, 0.95)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(x, y, boxWidth, boxHeight);
  ctx.fillStyle = '#fef3c7';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = compact ? '600 10px sans-serif' : '700 12px sans-serif';
  ctx.fillText(title, x + boxWidth / 2, y + (compact ? 12 : 20), boxWidth - 12);
  if (!compact && detail) {
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '10px sans-serif';
    ctx.fillText(detail, x + boxWidth / 2, y + 40, boxWidth - 12);
  }
  ctx.restore();
}

function drawLayerContent(
  ctx: CanvasRenderingContext2D,
  evalLayer: EvaluatedLayer,
  sceneState: EvaluatedSceneState,
  options: MotionRenderOptions,
): void {
  const { layer, width: w, height: h } = evalLayer;

  // Apply mask clip if set
  if (layer.mask !== 'none' || layer.clipOverflow) {
    ctx.beginPath();
    if (layer.mask === 'circle') {
      ctx.arc(w / 2, h / 2, Math.min(w, h) / 2, 0, Math.PI * 2);
    } else if (layer.mask === 'rounded') {
      ctx.roundRect(0, 0, w, h, Math.max(12, layer.borderRadius));
    } else if (layer.mask === 'wipe-left') {
      ctx.rect(0, 0, w * evalLayer.revealProgress, h);
    } else if (layer.mask === 'wipe-up') {
      const rh = h * evalLayer.revealProgress;
      ctx.rect(0, h - rh, w, rh);
    } else {
      ctx.rect(0, 0, w, h);
    }
    ctx.clip();
  }

  switch (layer.kind) {
    case 'text': {
      const cfg = layer.textConfig;
      if (!cfg) break;
      if (layer.backgroundColor && layer.backgroundColor !== 'transparent') {
        ctx.fillStyle = layer.backgroundColor;
        ctx.beginPath();
        ctx.roundRect(0, 0, w, h, layer.borderRadius);
        ctx.fill();
      }
      if (layer.borderWidth > 0) {
        ctx.strokeStyle = layer.borderColor;
        ctx.lineWidth = layer.borderWidth;
        ctx.beginPath();
        ctx.roundRect(0, 0, w, h, layer.borderRadius);
        ctx.stroke();
      }
      const text = evalLayer.displayText ?? cfg.content;
      if (cfg.revealMode === 'cutout-ransom') {
        // Scrapbook cutout letter tiles (Reference B style)
        const chars = text.split('');
        const tileSize = Math.min(cfg.fontSize * 1.15, (w - 24) / Math.max(1, chars.length));
        const totalW = chars.length * tileSize;
        let cx = (w - totalW) / 2 + tileSize / 2;
        const cy = h / 2;
        chars.forEach((ch, idx) => {
          if (ch === ' ') {
            cx += tileSize * 0.65;
            return;
          }
          ctx.save();
          ctx.translate(cx, cy);
          const tilt = ((idx % 5) - 2) * 0.045;
          ctx.rotate(tilt);
          const isDarkTile = idx % 3 === 0;
          ctx.fillStyle = isDarkTile ? '#1c1917' : cfg.highlightColor || '#faf6ed';
          ctx.shadowColor = 'rgba(0,0,0,0.28)';
          ctx.shadowBlur = 8;
          ctx.shadowOffsetY = 3;
          ctx.fillRect(-tileSize * 0.45, -tileSize * 0.56, tileSize * 0.9, tileSize * 1.12);
          ctx.shadowColor = 'transparent';
          ctx.fillStyle = isDarkTile ? '#faf6ed' : '#18181b';
          ctx.font = `900 ${Math.round(tileSize * 0.78)}px ${cfg.fontFamily}`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(ch, 0, 2);
          ctx.restore();
          cx += tileSize;
        });
      } else if (
        cfg.revealMode === 'karaoke' ||
        cfg.revealMode === 'selection-box' ||
        cfg.revealMode === 'neon-beat'
      ) {
        ctx.font = `${cfg.fontWeight} ${cfg.fontSize}px ${cfg.fontFamily}`;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        const lines = wrapTextLines(ctx, text, Math.max(60, w - 36));
        const linePx = cfg.fontSize * cfg.lineHeight;
        const startY = h / 2 - ((lines.length - 1) * linePx) / 2;
        const activeIdx = evalLayer.activeWordIndex ?? 0;
        let globalWordIdx = 0;

        lines.forEach((line, lineIdx) => {
          const words = line.trim().split(/\s+/).filter(Boolean);
          const baseSpaceW = ctx.measureText(' ').width;
          const wordGap = cfg.revealMode === 'selection-box' ? baseSpaceW + 7 : baseSpaceW;
          const totalLineW = words.reduce((acc, word, wi) => acc + ctx.measureText(word).width + (wi > 0 ? wordGap : 0), 0);
          let cursorX = cfg.align === 'left' ? 18 : cfg.align === 'right' ? w - 18 - totalLineW : (w - totalLineW) / 2;
          const ly = startY + lineIdx * linePx;

          words.forEach((word, wi) => {
            if (wi > 0) cursorX += wordGap;
            const ww = ctx.measureText(word).width;
            const isActive = globalWordIdx === activeIdx;
            if (isActive && cfg.revealMode === 'selection-box') {
              ctx.save();
              ctx.fillStyle = cfg.activeBoxColor || '#2563eb';
              ctx.beginPath();
              ctx.roundRect(cursorX - 4, ly - cfg.fontSize * 0.56, ww + 8, cfg.fontSize * 1.12, 6);
              ctx.fill();
              ctx.strokeStyle = '#93c5fd';
              ctx.lineWidth = 1.5;
              ctx.stroke();
              ctx.restore();
            } else if (isActive && cfg.revealMode === 'neon-beat') {
              ctx.save();
              ctx.shadowColor = cfg.activeWordColor || '#22d3ee';
              ctx.shadowBlur = 18;
              ctx.fillStyle = cfg.activeWordColor || '#22d3ee';
              ctx.fillText(word, cursorX, ly);
              ctx.restore();
            }

            if (cfg.strokeColor && (cfg.strokeWidth ?? 0) > 0) {
              ctx.strokeStyle = cfg.strokeColor;
              ctx.lineWidth = cfg.strokeWidth ?? 2;
              ctx.strokeText(word, cursorX, ly);
            }
            ctx.fillStyle = isActive
              ? cfg.activeWordColor || '#facc15'
              : evalLayer.color;
            ctx.fillText(word, cursorX, ly);
            cursorX += ww;
            globalWordIdx += 1;
          });
        });
      } else {
        ctx.font = `${cfg.fontWeight} ${cfg.fontSize}px ${cfg.fontFamily}`;
        ctx.textAlign = cfg.align;
        ctx.textBaseline = 'middle';
        const lines = wrapTextLines(ctx, text, Math.max(60, w - 32));
        const linePx = cfg.fontSize * cfg.lineHeight;
        const startY = h / 2 - ((lines.length - 1) * linePx) / 2;
        const tx = cfg.align === 'left' ? 18 : cfg.align === 'right' ? w - 18 : w / 2;

        lines.forEach((line, idx) => {
          const ly = startY + idx * linePx;
          if (cfg.highlightColor && line.trim()) {
            const tw = ctx.measureText(line).width;
            const pad = cfg.highlightPadding ?? 10;
            const hx = cfg.align === 'left' ? tx - pad / 2 : cfg.align === 'right' ? tx - tw - pad / 2 : tx - tw / 2 - pad;
            ctx.fillStyle = cfg.highlightColor;
            ctx.fillRect(hx, ly - cfg.fontSize * 0.58, tw + pad * 2, cfg.fontSize * 1.18);
          }
          if (cfg.strokeColor && (cfg.strokeWidth ?? 0) > 0) {
            ctx.strokeStyle = cfg.strokeColor;
            ctx.lineWidth = cfg.strokeWidth ?? 2;
            ctx.strokeText(line, tx, ly);
          }
          ctx.fillStyle = evalLayer.color;
          ctx.fillText(line, tx, ly);
        });
      }
      break;
    }

    case 'shape': {
      const cfg = layer.shapeConfig;
      const st = cfg?.shapeType ?? 'rect';
      ctx.fillStyle = layer.backgroundColor !== 'transparent' ? layer.backgroundColor : evalLayer.color;
      ctx.strokeStyle = layer.borderColor !== 'transparent' ? layer.borderColor : evalLayer.color;
      ctx.lineWidth = Math.max(2, layer.borderWidth);

      if (st === 'torn-banner') {
        ctx.beginPath();
        ctx.moveTo(0, 4);
        for (let x = 0; x <= w; x += 18) {
          ctx.lineTo(x, (x / 18) % 2 === 0 ? 0 : 4);
        }
        ctx.lineTo(w - 6, h / 2);
        ctx.lineTo(w, h - 2);
        for (let x = w; x >= 0; x -= 18) {
          ctx.lineTo(x, (x / 18) % 2 === 0 ? h : h - 4);
        }
        ctx.lineTo(6, h / 2);
        ctx.closePath();
        ctx.fill();
      } else if (st === 'circle' || st === 'dashed-circle' || st === 'hand-circle') {
        ctx.beginPath();
        if (st === 'dashed-circle') ctx.setLineDash([12, 8]);
        ctx.ellipse(w / 2, h / 2, w / 2 - 6, h / 2 - 6, 0, 0, Math.PI * 2);
        if (layer.backgroundColor && layer.backgroundColor !== 'transparent') ctx.fill();
        ctx.stroke();
      } else if (st === 'line' || st === 'arrow' || st === 'divider') {
        ctx.beginPath();
        ctx.moveTo(0, h / 2);
        const endX = w * evalLayer.revealProgress;
        ctx.lineTo(endX, h / 2);
        ctx.lineWidth = st === 'divider' ? Math.max(3, h) : Math.max(2, layer.borderWidth);
        ctx.strokeStyle = layer.backgroundColor !== 'transparent' ? layer.backgroundColor : evalLayer.color;
        ctx.stroke();
        if (st === 'arrow' && endX > 16) {
          ctx.fillStyle = ctx.strokeStyle;
          ctx.beginPath();
          ctx.moveTo(endX, h / 2);
          ctx.lineTo(endX - 14, h / 2 - 8);
          ctx.lineTo(endX - 14, h / 2 + 8);
          ctx.closePath();
          ctx.fill();
        }
      } else if (st === 'triangle') {
        ctx.beginPath();
        ctx.moveTo(w / 2, 4);
        ctx.lineTo(w - 4, h - 4);
        ctx.lineTo(4, h - 4);
        ctx.closePath();
        ctx.fill();
        if (layer.borderWidth > 0) ctx.stroke();
      } else if (st === 'star') {
        const cx = w / 2;
        const cy = h / 2;
        const outerR = Math.min(w, h) * 0.48;
        const innerR = outerR * 0.45;
        ctx.beginPath();
        for (let i = 0; i < 10; i += 1) {
          const r = i % 2 === 0 ? outerR : innerR;
          const a = -Math.PI / 2 + (i * Math.PI) / 5;
          const px = cx + Math.cos(a) * r;
          const py = cy + Math.sin(a) * r;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
        if (layer.borderWidth > 0) ctx.stroke();
      } else if (st === 'lower-third') {
        const bgStr = String(layer.backgroundColor !== 'transparent' ? layer.backgroundColor : evalLayer.color || '').toLowerCase();
        const isLightCard =
          bgStr.startsWith('#f') ||
          bgStr.startsWith('#e') ||
          bgStr.startsWith('#d') ||
          bgStr.includes('248, 250') ||
          bgStr.includes('255, 255') ||
          bgStr.includes('243, 239');
        ctx.beginPath();
        ctx.roundRect(0, 0, w, h, layer.borderRadius || 8);
        ctx.fill();
        if (layer.borderWidth > 0) ctx.stroke();
        ctx.fillStyle = cfg?.accentColor || '#ef4444';
        ctx.fillRect(0, 0, 8, h);
        const textMaxW = Math.max(80, w - 42);
        const ltTitleFont = Math.max(24, Math.min(34, Math.round(h * 0.34)));
        const ltSubFont = Math.max(18, Math.min(24, Math.round(h * 0.24)));
        ctx.fillStyle = isLightCard ? '#0f172a' : '#f8fafc';
        ctx.font = `800 ${ltTitleFont}px "Plus Jakarta Sans", system-ui, sans-serif`;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText((cfg?.label || layer.name).slice(0, 38), 24, cfg?.sublabel ? h * 0.35 : h * 0.5, textMaxW);
        if (cfg?.sublabel) {
          ctx.fillStyle = isLightCard ? '#334155' : '#cbd5e1';
          ctx.font = `600 ${ltSubFont}px "IBM Plex Mono", monospace`;
          ctx.fillText(cfg.sublabel.slice(0, 62), 24, h * 0.72, textMaxW);
        }
      } else if (st === 'callout-box') {
        ctx.beginPath();
        ctx.roundRect(0, 0, w, h, layer.borderRadius || 10);
        ctx.fill();
        if (layer.borderWidth > 0) ctx.stroke();
        ctx.fillStyle = cfg?.accentColor || '#38bdf8';
        ctx.fillRect(0, 0, 7, h);
        if (cfg?.label) {
          const calloutFont = Math.max(22, Math.min(32, Math.round(h * 0.36)));
          ctx.fillStyle = evalLayer.color || '#f8fafc';
          ctx.font = `700 ${calloutFont}px "Plus Jakarta Sans", system-ui, sans-serif`;
          ctx.textAlign = 'left';
          ctx.textBaseline = 'middle';
          ctx.fillText(cfg.label, 24, h / 2, Math.max(80, w - 38));
        }
      } else if (st === 'badge') {
        ctx.beginPath();
        ctx.roundRect(0, 0, w, h, layer.borderRadius || 8);
        ctx.fill();
        if (layer.borderWidth > 0) ctx.stroke();
        if (cfg?.label) {
          const badgeFont = Math.max(20, Math.min(28, Math.round(h * 0.44)));
          ctx.fillStyle = evalLayer.color || '#ffffff';
          ctx.font = `800 ${badgeFont}px "IBM Plex Mono", monospace`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(cfg.label, w / 2, h / 2, Math.max(60, w - 24));
        }
      } else if (st === 'progress-bar') {
        ctx.beginPath();
        ctx.roundRect(0, 0, w, h, h / 2);
        ctx.fill();
        if (layer.borderWidth > 0) ctx.stroke();
        const fillFrac = Math.max(0.03, Math.min(1, (cfg?.progressValue ?? 1) * evalLayer.revealProgress));
        ctx.fillStyle = cfg?.accentColor || evalLayer.color || '#38bdf8';
        ctx.beginPath();
        ctx.roundRect(4, 4, Math.max(12, (w - 8) * fillFrac), Math.max(6, h - 8), (h - 8) / 2);
        ctx.fill();
        if (cfg?.label) {
          const progFont = Math.max(18, Math.min(26, Math.round(h * 0.46)));
          ctx.fillStyle = '#ffffff';
          ctx.font = `800 ${progFont}px "IBM Plex Mono", monospace`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(`${cfg.label} · ${Math.round(fillFrac * 100)}%`, w / 2, h / 2, Math.max(60, w - 24));
        }
      } else {
        ctx.beginPath();
        ctx.roundRect(0, 0, w, h, st === 'pill' ? h / 2 : layer.borderRadius);
        ctx.fill();
        if (layer.borderWidth > 0) ctx.stroke();
      }
      break;
    }

    case 'map-2d': {
      draw2DMapLayer(ctx, evalLayer, w, h);
      break;
    }

    case 'map-3d':
    case 'object-3d': {
      const webglCanvas = options.threeRenderer?.isAvailable()
        ? options.threeRenderer.renderLayerToCanvas(evalLayer, sceneState.camera, w, h)
        : null;
      if (webglCanvas) {
        ctx.drawImage(webglCanvas, 0, 0, w, h);
        const gltfAsset = layer.kind === 'object-3d' ? layer.threeConfig?.gltfAsset : undefined;
        if (gltfAsset?.fallbackPolicy === 'none' && options.threeRenderer) {
          const gltfError = options.threeRenderer.getGltfLoadErrorForLayer(layer);
          if (gltfError) {
            drawRendererFallbackNotice(
              ctx,
              w,
              h,
              gltfAsset.reviewStatus === 'pending'
                ? 'ASSET PENDING REVIEW · FALLBACK DISABLED'
                : '3D MODEL UNAVAILABLE · NO PRIMITIVE SUBSTITUTE',
              `${gltfAsset.id}@${gltfAsset.version} (${gltfAsset.reviewStatus ?? 'pending'})`,
              false,
            );
          }
        }
      } else {
        const primitiveId = layer.kind === 'object-3d' ? layer.threeConfig?.primitive : undefined;
        const isHeadphonesFallback = primitiveId === 'product-headphones-over-ear';
        const hasPrimitiveFallback = typeof primitiveId === 'string' && [
          'silicon-wafer', 'data-towers', 'product-phone', 'medical-molecule',
          'pharma-amber-vial', 'blue-diamond-tablet',
          'security-hardware-key', 'credential-vault-lock',
          'optical-barcode-scanner', 'retail-pos-terminal',
          'flight-data-recorder', 'underwater-locator-beacon',
          'highway-sedan-brake', 'traffic-wave-ring',
          'editorial-dossier-desk', 'verification-seal-loupe',
          'grid-power-transformer', 'domestic-breaker-socket',
          'orbital-satellite', 'architectural-monument', 'industrial-turbine',
        ].includes(primitiveId);
        const outcome = layer.kind === 'map-3d' || isHeadphonesFallback || hasPrimitiveFallback ? 'approximation' : 'unavailable';
        if (
          options.onRendererFallback &&
          !options.reportedRendererFallbackLayerIds?.has(layer.id)
        ) {
          options.reportedRendererFallbackLayerIds?.add(layer.id);
          options.onRendererFallback({
            code: 'WEBGL_FALLBACK',
            layerId: layer.id,
            layerKind: layer.kind,
            outcome,
            message: layer.kind === 'map-3d'
              ? 'WebGL is unavailable; the 3D map is being shown as a labelled 2D approximation.'
              : isHeadphonesFallback || hasPrimitiveFallback
                ? 'WebGL is unavailable; this 3D asset is being shown with a labelled 2D approximation.'
                : 'WebGL is unavailable; this 3D object cannot be rendered on this device.',
          });
        }
        if (layer.kind === 'map-3d') {
          // Preserve useful geography context, but label the result as a 2D approximation.
          draw2DMapLayer(ctx, evalLayer, w, h);
          drawRendererFallbackNotice(ctx, w, h, '2D MAP PREVIEW', undefined, true);
        } else if (isHeadphonesFallback) {
          drawOverEarHeadphonesFallback(ctx, w, h, layer.color || '#38bdf8', layer.threeConfig?.accentColor || '#f59e0b');
          drawRendererFallbackNotice(ctx, w, h, '2D HEADPHONES PREVIEW', 'Simplified fallback · WebGL unavailable', true);
        } else if (primitiveId && drawMotionThreePrimitiveFallback(
          ctx, w, h, primitiveId, layer.color || '#38bdf8', layer.threeConfig?.accentColor || '#f59e0b',
        )) {
          drawRendererFallbackNotice(ctx, w, h, '2D 3D-ASSET APPROXIMATION', primitiveId, true);
        } else {
          // Never substitute an unrelated illustration for an arbitrary 3D asset.
          drawRendererFallbackNotice(
            ctx,
            w,
            h,
            '3D PREVIEW UNAVAILABLE',
            'WebGL is unavailable on this device.',
          );
        }
      }
      break;
    }

    case 'path': {
      const cfg = layer.pathConfig;
      if (!cfg || cfg.points.length < 2) break;
      const prog = evalLayer.pathProgress;
      // Compute total length and draw up to prog
      let totalLen = 0;
      const segs: number[] = [];
      for (let i = 0; i < cfg.points.length - 1; i += 1) {
        const len = Math.hypot(cfg.points[i + 1].x - cfg.points[i].x, cfg.points[i + 1].y - cfg.points[i].y);
        segs.push(len);
        totalLen += len;
      }
      const targetLen = totalLen * prog;
      ctx.save();
      ctx.strokeStyle = cfg.strokeColor;
      ctx.lineWidth = cfg.strokeWidth;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      if (cfg.dashed) ctx.setLineDash([12, 9]);
      if (cfg.glow) {
        ctx.shadowColor = cfg.strokeColor;
        ctx.shadowBlur = 14;
      }
      ctx.beginPath();
      ctx.moveTo(cfg.points[0].x, cfg.points[0].y);
      let traversed = 0;
      let endX = cfg.points[0].x;
      let endY = cfg.points[0].y;
      let prevX = endX;
      let prevY = endY;
      for (let i = 0; i < segs.length; i += 1) {
        const p0 = cfg.points[i];
        const p1 = cfg.points[i + 1];
        if (traversed + segs[i] <= targetLen) {
          ctx.lineTo(p1.x, p1.y);
          prevX = p0.x;
          prevY = p0.y;
          endX = p1.x;
          endY = p1.y;
          traversed += segs[i];
        } else {
          const remain = Math.max(0, targetLen - traversed);
          const t = segs[i] > 0 ? remain / segs[i] : 0;
          prevX = p0.x;
          prevY = p0.y;
          endX = p0.x + (p1.x - p0.x) * t;
          endY = p0.y + (p1.y - p0.y) * t;
          ctx.lineTo(endX, endY);
          break;
        }
      }
      ctx.stroke();

      if (cfg.arrowHead && prog > 0.05) {
        const angle = Math.atan2(endY - prevY, endX - prevX);
        ctx.setLineDash([]);
        ctx.fillStyle = cfg.strokeColor;
        ctx.beginPath();
        ctx.moveTo(endX, endY);
        ctx.lineTo(endX - 14 * Math.cos(angle - 0.45), endY - 14 * Math.sin(angle - 0.45));
        ctx.lineTo(endX - 14 * Math.cos(angle + 0.45), endY - 14 * Math.sin(angle + 0.45));
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
      break;
    }

    case 'chart': {
      drawChartLayer(ctx, evalLayer, w, h);
      break;
    }

    case 'counter': {
      const cfg = layer.counterConfig;
      if (!cfg) break;
      if (layer.backgroundColor && layer.backgroundColor !== 'transparent') {
        ctx.fillStyle = layer.backgroundColor;
        ctx.beginPath();
        ctx.roundRect(0, 0, w, h, layer.borderRadius);
        ctx.fill();
      }
      if (layer.borderWidth > 0) {
        ctx.strokeStyle = layer.borderColor;
        ctx.lineWidth = layer.borderWidth;
        ctx.beginPath();
        ctx.roundRect(0, 0, w, h, layer.borderRadius);
        ctx.stroke();
      }
      if (cfg.dashedRing) {
        ctx.save();
        ctx.translate(w / 2, h / 2);
        ctx.rotate((evalLayer.localTimeMs / 1000) * 0.25);
        ctx.beginPath();
        ctx.arc(0, 0, Math.min(w, h) * 0.44, 0, Math.PI * 2);
        ctx.strokeStyle = cfg.ringColor || '#f97316';
        ctx.lineWidth = 4;
        ctx.setLineDash([16, 10]);
        ctx.stroke();
        ctx.restore();
      }
      ctx.fillStyle = evalLayer.color;
      ctx.font = `900 ${cfg.fontSize}px ${cfg.fontFamily || 'Plus Jakarta Sans, system-ui, sans-serif'}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(
        evalLayer.counterText ?? String(cfg.to),
        w / 2,
        cfg.subtitle ? h * 0.42 : h * 0.5,
        Math.max(80, w - 28),
      );
      if (cfg.subtitle) {
        const counterSubFont = Math.max(20, Math.min(30, Math.round(Math.min(h * 0.16, w * 0.075))));
        ctx.font = `800 ${counterSubFont}px "IBM Plex Mono", monospace`;
        ctx.globalAlpha = 0.92;
        ctx.fillText(cfg.subtitle, w / 2, h * 0.7, Math.max(80, w - 32));
      }
      break;
    }

    case 'illustration':
    case 'icon': {
      const cfg = {
        ...(layer.illustrationConfig ?? {}),
        preset: layer.illustrationConfig?.preset ?? MOTION_LEGACY_ASSET_DEFAULTS[layer.kind],
        cutoutBorder: layer.illustrationConfig?.cutoutBorder ?? true,
      };
      const brakeActive =
        cfg.visualState === 'braking' ||
        cfg.visualState === 'stopped' ||
        (typeof cfg.brakeLightAtMs === 'number' &&
          evalLayer.localTimeMs >= cfg.brakeLightAtMs &&
          evalLayer.localTimeMs <= (cfg.brakeLightEndMs ?? Number.POSITIVE_INFINITY));
      drawIllustrationPreset(ctx, cfg.preset, w, h, {
        accentColor: cfg.accentColor || evalLayer.color,
        secondaryColor: cfg.secondaryColor,
        cutoutBorder: cfg.cutoutBorder,
        label: cfg.label,
        timeMs: evalLayer.localTimeMs,
        visualState: cfg.visualState,
        groundShadow: cfg.groundShadow,
        facing: cfg.facing,
        brakeActive,
      });
      break;
    }

    case 'particles': {
      const cfg = layer.particlesConfig;
      const items = evalLayer.particles ?? [];
      if (!cfg) break;
      for (const p of items) {
        ctx.save();
        ctx.globalAlpha = p.opacity;
        ctx.translate(p.x, p.y);
        ctx.rotate((p.rotation * Math.PI) / 180);
        if (cfg.style === 'rain') {
          ctx.strokeStyle = cfg.color;
          ctx.lineWidth = 1.6 * p.size;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(0, 26 * p.size);
          ctx.stroke();
        } else if (cfg.style === 'bubbles') {
          const br = 6 * p.size;
          ctx.strokeStyle = cfg.color;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.arc(0, 0, br, 0, Math.PI * 2);
          ctx.stroke();
          ctx.fillStyle = 'rgba(255,255,255,0.45)';
          ctx.beginPath();
          ctx.arc(-br * 0.3, -br * 0.3, br * 0.25, 0, Math.PI * 2);
          ctx.fill();
        } else if (cfg.style === 'sonar-rings') {
          const ringR = Math.max(8, (p.rotation / 100) * Math.min(w, h) * 0.48);
          ctx.strokeStyle = cfg.color;
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.arc(0, 0, ringR, 0, Math.PI * 2);
          ctx.stroke();
        } else if (cfg.style === 'water-caustics') {
          ctx.fillStyle = cfg.color;
          ctx.beginPath();
          ctx.ellipse(0, 0, 28 * p.size, 8 * p.size, 0.2, 0, Math.PI * 2);
          ctx.fill();
        } else if (cfg.style === 'smoke-plume') {
          ctx.fillStyle = cfg.color;
          ctx.beginPath();
          ctx.arc(0, 0, 18 * p.size, 0, Math.PI * 2);
          ctx.fill();
        } else if (cfg.style === 'sparks') {
          ctx.fillStyle = cfg.color;
          ctx.fillRect(-1.5, -5 * p.size, 3, 10 * p.size);
        } else if (cfg.style === 'cash-bills') {
          const bw = 38 * p.size;
          const bh = 18 * p.size;
          ctx.fillStyle = cfg.secondaryColor || '#d9f99d';
          ctx.strokeStyle = cfg.color;
          ctx.lineWidth = 2;
          ctx.fillRect(-bw / 2, -bh / 2, bw, bh);
          ctx.strokeRect(-bw / 2, -bh / 2, bw, bh);
        } else {
          ctx.beginPath();
          ctx.arc(0, 0, 4 * p.size, 0, Math.PI * 2);
          ctx.fillStyle = cfg.color;
          ctx.fill();
        }
        ctx.restore();
      }
      break;
    }

    case 'evidence-card': {
      const cfg = layer.evidenceConfig;
      if (!cfg) break;
      // Polaroid frame
      ctx.fillStyle = '#faf8f2';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#d6d3d1';
      ctx.lineWidth = 2;
      ctx.strokeRect(0, 0, w, h);

      // Inner photo box
      const inset = 18;
      const photoH = h * 0.58;
      ctx.fillStyle = '#e7e0d2';
      ctx.fillRect(inset, inset + 8, w - inset * 2, photoH);
      if (cfg.illustrationPreset) {
        const slotW = w - inset * 2 - 28;
        const slotH = photoH - 20;
        const drawW = Math.min(slotW, slotH * 1.68);
        const drawH = slotH;
        const offsetX = inset + 14 + (slotW - drawW) / 2;
        ctx.save();
        ctx.translate(offsetX, inset + 18);
        drawIllustrationPreset(ctx, cfg.illustrationPreset, drawW, drawH, {
          cutoutBorder: true,
          groundShadow: true,
          timeMs: evalLayer.localTimeMs,
        });
        ctx.restore();
      }

      // Optional hand-drawn red circle emphasis
      if (cfg.showRedCircle) {
        ctx.save();
        ctx.strokeStyle = '#dc2626';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.ellipse(w / 2, inset + 8 + photoH / 2, w * 0.36, photoH * 0.38, -0.1, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Caption text
      const evTitleFont = Math.max(22, Math.min(30, Math.round(w * 0.068)));
      const evSubFont = Math.max(17, Math.min(23, Math.round(w * 0.05)));
      const evMaxW = Math.max(60, w - inset * 2);
      ctx.fillStyle = '#1c1917';
      ctx.font = `800 ${evTitleFont}px "IBM Plex Mono", monospace`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText(cfg.title, inset, inset + photoH + 22, evMaxW);
      ctx.fillStyle = '#44403c';
      ctx.font = `600 ${evSubFont}px "Plus Jakarta Sans", system-ui, sans-serif`;
      ctx.fillText(cfg.subtitle, inset, inset + photoH + 28 + evTitleFont, evMaxW);

      // Masking tape strip on corner
      ctx.save();
      ctx.translate(w * 0.78, 12);
      ctx.rotate(((cfg.tapeAngle ?? 14) * Math.PI) / 180);
      ctx.fillStyle = 'rgba(232, 222, 198, 0.85)';
      ctx.fillRect(-38, -11, 76, 22);
      ctx.restore();

      // Red pushpin at top center
      ctx.beginPath();
      ctx.arc(w / 2, 16, 10, 0, Math.PI * 2);
      ctx.fillStyle = cfg.pinColor || '#dc2626';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(w / 2 - 3, 13, 3, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      ctx.fill();
      break;
    }

    case 'stamp': {
      const cfg = layer.stampConfig;
      if (!cfg) break;
      ctx.strokeStyle = cfg.inkColor;
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.roundRect(4, 4, w - 8, h - 8, 8);
      ctx.stroke();
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(12, 12, w - 24, h - 24, 4);
      ctx.stroke();
      ctx.fillStyle = cfg.inkColor;
      const innerMaxW = Math.max(40, w - 38);
      let stampFontSize = Math.round(h * (cfg.subtext ? 0.38 : 0.46));
      ctx.font = `900 ${stampFontSize}px "IBM Plex Mono", monospace`;
      const measuredW = ctx.measureText(cfg.text).width;
      if (measuredW > innerMaxW && measuredW > 0) {
        stampFontSize = Math.max(13, Math.floor((stampFontSize * innerMaxW) / measuredW));
        ctx.font = `900 ${stampFontSize}px "IBM Plex Mono", monospace`;
      }
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(cfg.text, w / 2, cfg.subtext ? h * 0.41 : h * 0.5, innerMaxW);
      if (cfg.subtext) {
        const stampSubFont = Math.max(17, Math.min(24, Math.round(h * 0.2)));
        ctx.font = `800 ${stampSubFont}px "IBM Plex Mono", monospace`;
        ctx.fillText(cfg.subtext, w / 2, h * 0.77, innerMaxW);
      }
      break;
    }

    case 'image':
    case 'svg': {
      const cachedImg =
        options.imageCache?.get(layer.id) ??
        lookupMotionMediaFromCache(options.imageCache, layer.mediaConfig);
      const inlineSvgImg =
        !cachedImg && layer.kind === 'svg' && layer.svgConfig?.svgMarkup
          ? getOrLoadInlineSvgImage(layer.svgConfig.svgMarkup)
          : null;
      const img = cachedImg ?? inlineSvgImg;
      if (img && img.complete && img.naturalWidth > 0) {
        if (layer.mediaConfig?.cutoutBorder) {
          ctx.fillStyle = '#faf8f5';
          ctx.fillRect(-8, -8, w + 16, h + 16);
        }
        const fit = layer.mediaConfig?.fit ?? (layer.kind === 'svg' ? 'contain' : 'cover');
        const imgAspect = img.naturalWidth / Math.max(1, img.naturalHeight);
        const boxAspect = w / Math.max(1, h);
        if (fit === 'contain') {
          const drawW = imgAspect > boxAspect ? w : h * imgAspect;
          const drawH = imgAspect > boxAspect ? w / imgAspect : h;
          ctx.drawImage(img, (w - drawW) / 2, (h - drawH) / 2, drawW, drawH);
        } else {
          const sx = imgAspect > boxAspect ? (img.naturalWidth - img.naturalHeight * boxAspect) / 2 : 0;
          const sy = imgAspect > boxAspect ? 0 : (img.naturalHeight - img.naturalWidth / boxAspect) / 2;
          const sw = img.naturalWidth - sx * 2;
          const sh = img.naturalHeight - sy * 2;
          ctx.drawImage(img, sx, sy, sw, sh, 0, 0, w, h);
        }
      } else {
        const hasRef = Boolean(layer.mediaConfig?.objectKey || layer.mediaConfig?.src || layer.mediaConfig?.assetId);
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = hasRef ? '#64748b' : '#475569';
        ctx.lineWidth = 2;
        ctx.setLineDash([8, 6]);
        ctx.strokeRect(3, 3, Math.max(0, w - 6), Math.max(0, h - 6));
        ctx.setLineDash([]);
        ctx.fillStyle = '#cbd5e1';
        const fontSize = Math.max(18, Math.min(28, Math.round(Math.min(w, h) * 0.085)));
        ctx.font = `700 ${fontSize}px "Plus Jakarta Sans", system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const maxLabelW = Math.max(60, w - 28);
        ctx.fillText(layer.name || 'Image Layer', w / 2, h / 2 - fontSize * 0.65, maxLabelW);
        ctx.fillStyle = '#94a3b8';
        ctx.font = `600 ${Math.max(15, Math.round(fontSize * 0.72))}px "IBM Plex Mono", monospace`;
        ctx.fillText(hasRef ? 'MEDIA UNAVAILABLE / LOADING' : 'ATTACH IMAGE IN INSPECTOR', w / 2, h / 2 + fontSize * 0.75, maxLabelW);
      }
      break;
    }

    case 'character': {
      if (layer.characterConfig) {
        drawParametricCharacter(ctx, layer.characterConfig, w, h, evalLayer.localTimeMs);
      }
      break;
    }

    case 'cutaway': {
      if (layer.cutawayConfig) {
        drawCutawayVisualisation(ctx, layer.cutawayConfig, w, h, evalLayer.revealProgress, evalLayer.localTimeMs);
      }
      break;
    }

    case 'gauge': {
      if (layer.gaugeConfig) {
        drawGaugeVisualisation(ctx, layer.gaugeConfig, w, h, evalLayer.revealProgress);
      }
      break;
    }

    case 'caliper': {
      if (layer.caliperConfig) {
        drawCaliperCallout(ctx, layer.caliperConfig, w, h, evalLayer.revealProgress);
      }
      break;
    }

    case 'light-cone': {
      if (layer.lightConeConfig) {
        drawLightCone(ctx, layer.lightConeConfig, w, h, evalLayer.localTimeMs);
      }
      break;
    }

    case 'environment': {
      if (layer.environmentConfig) {
        drawEnvironmentLayer(ctx, layer.environmentConfig, w, h, evalLayer.localTimeMs);
      }
      break;
    }

    case 'timeline-ribbon': {
      if (layer.timelineConfig) {
        drawTimelineRibbon(ctx, layer.timelineConfig, w, h, evalLayer.revealProgress, evalLayer.localTimeMs);
      }
      break;
    }

    case 'video': {
      const video = lookupMotionMediaFromCache(options.videoCache, layer.mediaConfig);
      const hasMediaRef = Boolean(layer.mediaConfig?.objectKey || layer.mediaConfig?.src || layer.mediaConfig?.assetId);
      if (video && video.readyState >= 2 && video.videoWidth > 0 && video.videoHeight > 0) {
        const fit = layer.mediaConfig?.fit ?? 'cover';
        const vidAspect = video.videoWidth / Math.max(1, video.videoHeight);
        const boxAspect = w / Math.max(1, h);
        if (fit === 'contain') {
          const drawW = vidAspect > boxAspect ? w : h * vidAspect;
          const drawH = vidAspect > boxAspect ? w / vidAspect : h;
          ctx.fillStyle = '#020617';
          ctx.fillRect(0, 0, w, h);
          ctx.drawImage(video, (w - drawW) / 2, (h - drawH) / 2, drawW, drawH);
        } else {
          const sx = vidAspect > boxAspect ? (video.videoWidth - video.videoHeight * boxAspect) / 2 : 0;
          const sy = vidAspect > boxAspect ? 0 : (video.videoHeight - video.videoWidth / boxAspect) / 2;
          const sw = video.videoWidth - sx * 2;
          const sh = video.videoHeight - sy * 2;
          ctx.drawImage(video, sx, sy, sw, sh, 0, 0, w, h);
        }
      } else {
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 2;
        ctx.setLineDash([8, 6]);
        ctx.strokeRect(3, 3, Math.max(0, w - 6), Math.max(0, h - 6));
        ctx.setLineDash([]);
        const fontSize = Math.max(18, Math.min(28, Math.round(Math.min(w, h) * 0.08)));
        const maxLabelW = Math.max(60, w - 28);
        ctx.fillStyle = '#e2e8f0';
        ctx.font = `700 ${fontSize}px "IBM Plex Mono", monospace`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(layer.name || 'Video Layer', w / 2, h / 2 - fontSize * 0.65, maxLabelW);
        ctx.fillStyle = '#94a3b8';
        ctx.font = `600 ${Math.max(15, Math.round(fontSize * 0.72))}px "IBM Plex Mono", monospace`;
        ctx.fillText(hasMediaRef ? 'VIDEO UNAVAILABLE / LOADING' : 'UPLOAD VIDEO CLIP IN INSPECTOR', w / 2, h / 2 + fontSize * 0.75, maxLabelW);
      }
      break;
    }

    default:
      break;
  }
}

function drawScenePostEffects(
  ctx: CanvasRenderingContext2D,
  scene: MotionScene,
  width: number,
  height: number,
): void {
  const fx = scene.effects;
  if (!fx) return;
  ctx.save();
  if (fx.colorGrade && fx.colorGrade !== 'none') {
    if (fx.colorGrade === 'cinematic') {
      ctx.globalCompositeOperation = 'soft-light';
      const grad = ctx.createLinearGradient(0, 0, width, height);
      grad.addColorStop(0, 'rgba(14, 116, 144, 0.28)');
      grad.addColorStop(1, 'rgba(234, 88, 12, 0.24)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, width, height);
    } else if (fx.colorGrade === 'archival') {
      ctx.globalCompositeOperation = 'color';
      ctx.fillStyle = 'rgba(180, 140, 88, 0.34)';
      ctx.fillRect(0, 0, width, height);
    } else if (fx.colorGrade === 'noir') {
      ctx.globalCompositeOperation = 'saturation';
      ctx.fillStyle = '#000000';
      ctx.fillRect(0, 0, width, height);
    } else if (fx.colorGrade === 'vibrant') {
      ctx.globalCompositeOperation = 'overlay';
      ctx.fillStyle = 'rgba(56, 189, 248, 0.08)';
      ctx.fillRect(0, 0, width, height);
    } else if (fx.colorGrade === 'editorial') {
      ctx.globalCompositeOperation = 'multiply';
      ctx.fillStyle = 'rgba(248, 244, 236, 0.14)';
      ctx.fillRect(0, 0, width, height);
    }
    ctx.globalCompositeOperation = 'source-over';
  }
  if ((fx.vignette ?? 0) > 0.02) {
    const vig = ctx.createRadialGradient(
      width / 2,
      height / 2,
      Math.min(width, height) * 0.28,
      width / 2,
      height / 2,
      Math.max(width, height) * 0.72,
    );
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, `rgba(2, 6, 23, ${Math.min(0.85, fx.vignette ?? 0.45)})`);
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, width, height);
  }
  if (fx.letterbox) {
    const barH = Math.round(height * 0.09);
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, width, barH);
    ctx.fillRect(0, height - barH, width, barH);
  }
  ctx.restore();
}

function renderEvaluatedScene(
  ctx: CanvasRenderingContext2D,
  sceneState: EvaluatedSceneState,
  width: number,
  height: number,
  options: MotionRenderOptions,
): void {
  drawSceneBackground(ctx, sceneState.scene, width, height);

  const cam = sceneState.camera;

  for (const evalLayer of sceneState.layers) {
    if (!evalLayer.visible || evalLayer.opacity <= 0.001) continue;
    const { layer } = evalLayer;
    const depth = typeof layer.parallaxDepth === 'number' ? layer.parallaxDepth : 1;

    ctx.save();
    // Per-layer depth-aware camera parallax (0 = pinned HUD/caption, 0.35 = far sky, 1.0 = subject, 1.35 = foreground)
    if (depth > 0.001) {
      const layerZoom = 1 + (cam.zoom - 1) * depth;
      ctx.translate(width / 2 - cam.x * depth, height / 2 - cam.y * depth);
      ctx.scale(layerZoom, layerZoom);
      ctx.rotate(((cam.rotation * Math.min(1.2, depth)) * Math.PI) / 180);
      ctx.translate(-width / 2, -height / 2);
    }

    ctx.globalAlpha = evalLayer.opacity;
    if (layer.blendMode && layer.blendMode !== 'source-over') {
      ctx.globalCompositeOperation = layer.blendMode;
    }
    if (evalLayer.blur > 0.2) {
      ctx.filter = `blur(${evalLayer.blur.toFixed(1)}px)`;
    }
    if (layer.shadow.enabled) {
      ctx.shadowColor = layer.shadow.color;
      ctx.shadowBlur = layer.shadow.blur;
      ctx.shadowOffsetX = layer.shadow.offsetX;
      ctx.shadowOffsetY = layer.shadow.offsetY;
    }

    if (layer.kind === 'path') {
      // Path layers use absolute composition coordinates directly
      drawLayerContent(ctx, evalLayer, sceneState, options);
    } else {
      ctx.translate(evalLayer.x, evalLayer.y);
      ctx.rotate((evalLayer.rotation * Math.PI) / 180);
      ctx.scale(evalLayer.scaleX, evalLayer.scaleY);
      ctx.translate(-evalLayer.width * layer.anchorX, -evalLayer.height * layer.anchorY);
      drawLayerContent(ctx, evalLayer, sceneState, options);

      // Selection highlight ONLY in interactive editor preview — NEVER during video export
      if (options.showSelectionOverlay && options.selectedLayerId === layer.id) {
        ctx.globalCompositeOperation = 'source-over';
        ctx.filter = 'none';
        ctx.shadowColor = 'transparent';
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 4]);
        ctx.strokeRect(-2, -2, evalLayer.width + 4, evalLayer.height + 4);
        ctx.setLineDash([]);
      }
    }
    ctx.restore();
  }

  drawSceneTextureOverlay(ctx, sceneState.scene.effects?.textureOverlay, width, height, sceneState.localTimeMs);
  drawScenePostEffects(ctx, sceneState.scene, width, height);
}

let scratchCanvasA: HTMLCanvasElement | null = null;
let scratchCanvasB: HTMLCanvasElement | null = null;

function ensureScratchCanvas(existing: HTMLCanvasElement | null, w: number, h: number): HTMLCanvasElement {
  const canvas = existing ?? document.createElement('canvas');
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
  return canvas;
}

/**
 * Deterministic top-level renderAt(time) canvas compositor.
 * Renders the exact frame at `timeMs` at exact `project.width x project.height`.
 */
export function renderMotionFrameToCanvas(
  ctx: CanvasRenderingContext2D,
  project: MotionProject,
  timeMs: number,
  options: MotionRenderOptions = {},
): void {
  const { width, height } = project;
  if (options.onRendererFallback && !options.reportedRendererFallbackLayerIds) {
    options.reportedRendererFallbackLayerIds = new Set<string>();
  }
  const frame = evaluateMotionProjectAtTime(project, timeMs);

  ctx.clearRect(0, 0, width, height);

  if (!frame.outgoingScene || frame.transitionType === 'none' || frame.transitionProgress >= 0.999) {
    renderEvaluatedScene(ctx, frame.activeScene, width, height, options);
    return;
  }

  // Composite outgoing -> incoming transition deterministically
  scratchCanvasA = ensureScratchCanvas(scratchCanvasA, width, height);
  scratchCanvasB = ensureScratchCanvas(scratchCanvasB, width, height);
  const ctxA = scratchCanvasA.getContext('2d');
  const ctxB = scratchCanvasB.getContext('2d');
  if (!ctxA || !ctxB) {
    renderEvaluatedScene(ctx, frame.activeScene, width, height, options);
    return;
  }

  renderEvaluatedScene(ctxA, frame.outgoingScene, width, height, { ...options, showSelectionOverlay: false });
  renderEvaluatedScene(ctxB, frame.activeScene, width, height, options);

  const p = frame.transitionProgress;
  ctx.drawImage(scratchCanvasA, 0, 0);

  ctx.save();
  if (frame.transitionType === 'fade') {
    ctx.globalAlpha = p;
    ctx.drawImage(scratchCanvasB, 0, 0);
  } else if (frame.transitionType === 'wipe-left') {
    ctx.beginPath();
    ctx.rect(width * (1 - p), 0, width * p, height);
    ctx.clip();
    ctx.drawImage(scratchCanvasB, 0, 0);
  } else if (frame.transitionType === 'slide-up') {
    ctx.drawImage(scratchCanvasB, 0, height * (1 - p));
  } else if (frame.transitionType === 'zoom-cut') {
    const s = 0.85 + p * 0.15;
    ctx.globalAlpha = p;
    ctx.translate(width / 2, height / 2);
    ctx.scale(s, s);
    ctx.translate(-width / 2, -height / 2);
    ctx.drawImage(scratchCanvasB, 0, 0);
  } else if (frame.transitionType === 'page-turn') {
    // Paper-peel horizontal slide with subtle edge shadow
    const edgeX = width * (1 - p);
    ctx.save();
    ctx.beginPath();
    ctx.rect(edgeX, 0, width - edgeX, height);
    ctx.clip();
    ctx.drawImage(scratchCanvasB, 0, 0);
    ctx.restore();
    const grad = ctx.createLinearGradient(edgeX - 24, 0, edgeX + 12, 0);
    grad.addColorStop(0, 'rgba(15, 23, 42, 0)');
    grad.addColorStop(0.7, 'rgba(15, 23, 42, 0.35)');
    grad.addColorStop(1, 'rgba(255, 255, 255, 0.25)');
    ctx.fillStyle = grad;
    ctx.fillRect(edgeX - 24, 0, 36, height);
  } else if (frame.transitionType === 'flash-flare') {
    if (p < 0.5) {
      ctx.drawImage(scratchCanvasA, 0, 0);
    } else {
      ctx.drawImage(scratchCanvasB, 0, 0);
    }
    const flare = 1 - Math.abs(p - 0.5) * 2;
    const grad = ctx.createRadialGradient(width / 2, height / 2, 10, width / 2, height / 2, Math.max(width, height) * 0.7);
    grad.addColorStop(0, `rgba(255, 251, 235, ${Math.min(0.95, flare * 1.1)})`);
    grad.addColorStop(0.55, `rgba(251, 191, 36, ${flare * 0.55})`);
    grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
  } else if (frame.transitionType === 'iris-wipe') {
    const maxR = Math.hypot(width, height) * 0.6;
    ctx.beginPath();
    ctx.arc(width / 2, height / 2, maxR * p, 0, Math.PI * 2);
    ctx.clip();
    ctx.drawImage(scratchCanvasB, 0, 0);
  } else if (frame.transitionType === 'whip-pan') {
    const offset = width * (1 - p);
    ctx.drawImage(scratchCanvasA, -width * p, 0);
    ctx.drawImage(scratchCanvasB, offset, 0);
  } else if (frame.transitionType === 'grid-zoom') {
    // 2×2 overview zooming cleanly into incoming scene
    const s = 0.5 + 0.5 * p;
    ctx.globalAlpha = p;
    ctx.translate(width * 0.5 * (1 - p), height * 0.5 * (1 - p));
    ctx.scale(s, s);
    ctx.drawImage(scratchCanvasB, 0, 0);
  } else if (frame.transitionType === 'match-dissolve') {
    const sOut = 1 + p * 0.08;
    const sIn = 0.94 + p * 0.06;
    ctx.save();
    ctx.globalAlpha = 1 - p;
    ctx.translate(width / 2, height / 2);
    ctx.scale(sOut, sOut);
    ctx.translate(-width / 2, -height / 2);
    ctx.drawImage(scratchCanvasA, 0, 0);
    ctx.restore();
    ctx.globalAlpha = p;
    ctx.translate(width / 2, height / 2);
    ctx.scale(sIn, sIn);
    ctx.translate(-width / 2, -height / 2);
    ctx.drawImage(scratchCanvasB, 0, 0);
  }
  ctx.restore();
}
