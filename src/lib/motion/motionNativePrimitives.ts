import { evaluateCharacterChoreography, evaluatePairedCharacterChoreography } from './motionCharacterChoreography';
import type { CharacterChoreographyFrame } from './motionCharacterChoreography';
import type { MotionCharacterPose } from './motionTypes';
import type {
  MotionCaliperConfig,
  MotionCharacterConfig,
  MotionCutawayConfig,
  MotionEnvironmentConfig,
  MotionGaugeConfig,
  MotionLightConeConfig,
  MotionTextureOverlay,
  MotionTimelineRibbonConfig,
} from './motionTypes';

/**
 * Strict allowlist SVG sanitizer for AI-directed procedural vector artwork.
 * Strips scripts, event handlers, foreignObject, and external network hrefs so
 * SVG markup can be rendered safely inside canvas preview and server Chromium export.
 */
export function sanitizeSvgMarkup(rawMarkup: string): string {
  if (!rawMarkup || typeof rawMarkup !== 'string') return '';
  let svg = rawMarkup.trim();
  const svgStart = svg.indexOf('<svg');
  const svgEnd = svg.lastIndexOf('</svg>');
  if (svgStart === -1 || svgEnd === -1 || svgEnd < svgStart) {
    return '';
  }
  svg = svg.slice(svgStart, svgEnd + 6);

  // Strip dangerous elements completely
  svg = svg.replace(/<(script|foreignObject|iframe|object|embed|audio|video|style|animate|animateMotion|animateTransform|set)[\s\S]*?<\/\1>/gi, '');
  svg = svg.replace(/<(?:image|script|foreignObject|iframe|object|embed|link|meta|animate|animateMotion|animateTransform|set)\b[^>]*\/?\s*>/gi, '');
  svg = svg.replace(/<(script|foreignObject|iframe|object|embed|link|meta)[^>]*\/?>/gi, '');
  // Strip inline event handlers (onload, onclick, etc.)
  svg = svg.replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '');
  // Keep only local fragment references. Generated vectors must never fetch external images, fonts, CSS or media.
  svg = svg.replace(/\s(?:xlink:)?href\s*=\s*(?:"(?!#)[^"]*"|'(?!#)[^']*'|(?!["'])[^\s>]+)/gi, '');
  svg = svg.replace(/\s(?:src|xml:base|style)\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '');
  svg = svg.replace(/url\
…[1 chars truncated — re-run with head/grep/tail for full output]…
 % 68) / 100); const r = Math.min(width, height) * (0.05 + (i % 3) * 0.035); ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fillStyle = ['rgba(167,139,250,0.13)', 'rgba(56,189,248,0.12)', 'rgba(244,114,182,0.1)'][i % 3]; ctx.fill(); }
      ctx.globalCompositeOperation = 'source-over';
      ctx.strokeStyle = 'rgba(226, 232, 240, 0.16)'; ctx.lineWidth = 2;
      for (let i = 0; i < 5; i += 1) { ctx.beginPath(); ctx.moveTo(width * (0.08 + i * 0.2), height * 0.1); ctx.lineTo(width * (0.2 + i * 0.16), height * 0.9); ctx.stroke(); }
      break;
    }

    case 'industrial-grid':
    case 'historical-town':
    case 'studio-cyclorama':
    default: {
      if (cfg.showGrid !== false && cfg.preset === 'industrial-grid') {
        // Perspective CAD floor grid
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.16)';
        ctx.lineWidth = 1;
        for (let i = -8; i <= 8; i += 1) {
          ctx.beginPath();
          ctx.moveTo(width * 0.5 + i * (width * 0.045), horizonY);
          ctx.lineTo(width * 0.5 + i * (width * 0.16), height);
          ctx.stroke();
        }
        for (let r = 0; r < 7; r += 1) {
          const frac = Math.pow(r / 6, 1.6);
          const gy = horizonY + frac * (height - horizonY);
          ctx.beginPath();
          ctx.moveTo(0, gy);
          ctx.lineTo(width, gy);
          ctx.stroke();
        }
      } else if (cfg.preset === 'historical-town') {
        // Warm sepia/dusk rooftops & distant spires
        ctx.fillStyle = 'rgba(28, 25, 23, 0.52)';
        ctx.beginPath();
        ctx.moveTo(0, height);
        const houses = 9;
        for (let i = 0; i < houses; i += 1) {
          const x0 = (i / houses) * width + drift * 0.4;
          const x1 = ((i + 0.5) / houses) * width + drift * 0.4;
          const x2 = ((i + 1) / houses) * width + drift * 0.4;
          const topY = horizonY - height * (0.08 + (i % 3) * 0.045);
          ctx.lineTo(x0, topY + 26);
          ctx.lineTo(x1, topY);
          ctx.lineTo(x2, topY + 26);
        }
        ctx.lineTo(width, height);
        ctx.closePath();
        ctx.fill();
      } else {
        // Studio cyclorama soft floor curve
        const floorGrad = ctx.createLinearGradient(0, horizonY - 40, 0, height);
        floorGrad.addColorStop(0, 'rgba(15, 23, 42, 0)');
        floorGrad.addColorStop(0.35, 'rgba(15, 23, 42, 0.06)');
        floorGrad.addColorStop(1, 'rgba(15, 23, 42, 0.16)');
        ctx.fillStyle = floorGrad;
        ctx.fillRect(0, horizonY - 40, width, height - horizonY + 40);
      }
      break;
    }
  }

  // Bounded atmospheric haze is applied after set geometry so distant planes
  // recede without washing out the subject layer.
  const haze = Math.max(0, Math.min(1, cfg.atmosphereDensity ?? 0));
  if (haze > 0 && plane !== 'fore') {
    const hazeY = height * (cfg.horizonRatio ?? 0.62);
    const hazeGradient = ctx.createLinearGradient(0, hazeY - height * 0.12, 0, height);
    hazeGradient.addColorStop(0, `rgba(226, 232, 240, ${haze * 0.16})`);
    hazeGradient.addColorStop(1, `rgba(226, 232, 240, ${haze * 0.025})`);
    ctx.fillStyle = hazeGradient;
    ctx.fillRect(0, hazeY - height * 0.12, width, height - hazeY + height * 0.12);
  }

  // Optional stage baseline: a quiet grounded floor cue shared by character
  // and prop layers. It is opt-in to preserve legacy environment compositions.
  if (drawsForeground && typeof cfg.stageBaselineY === 'number') {
    const baseline = Math.max(0.5, Math.min(0.98, cfg.stageBaselineY)) * height;
    const floor = ctx.createLinearGradient(0, baseline - height * 0.035, 0, height);
    floor.addColorStop(0, 'rgba(15, 23, 42, 0)');
    floor.addColorStop(1, 'rgba(15, 23, 42, 0.18)');
    ctx.fillStyle = floor;
    ctx.fillRect(0, baseline - height * 0.035, width, height - baseline + height * 0.035);
    ctx.fillStyle = 'rgba(148, 163, 184, 0.18)';
    ctx.fillRect(0, baseline, width, Math.max(1, height * 0.002));
  }

  // 3. Optional Volumetric Light Shafts
  if (cfg.lightShafts && plane !== 'fore') {
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    for (let i = 0; i < 3; i += 1) {
      const sx = width * (0.15 + i * 0.28) + Math.sin(sec * 0.4 + i) * 18 * motion;
      const shaftGrad = ctx.createLinearGradient(sx, 0, sx + width * 0.14, height * 0.85);
      shaftGrad.addColorStop(0, 'rgba(255, 255, 255, 0.11)');
      shaftGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = shaftGrad;
      ctx.beginPath();
      ctx.moveTo(sx, 0);
      ctx.lineTo(sx + width * 0.08, 0);
      ctx.lineTo(sx + width * 0.24, height * 0.9);
      ctx.lineTo(sx + width * 0.08, height * 0.9);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  // 4. Optional Subtle Foreground Framing Vignette Bars / Depth Corners
  if (cfg.foregroundFraming && drawsForeground) {
    const edgeGrad = ctx.createRadialGradient(
      width * 0.5,
      height * 0.48,
      Math.min(width, height) * 0.36,
      width * 0.5,
      height * 0.5,
      Math.max(width, height) * 0.72,
    );
    edgeGrad.addColorStop(0, 'rgba(0,0,0,0)');
    edgeGrad.addColorStop(1, 'rgba(2, 6, 23, 0.42)');
    ctx.fillStyle = edgeGrad;
    ctx.fillRect(0, 0, width, height);
  }

  ctx.restore();
}

/**
 * Animated Documentary Timeline Ribbon renderer.
 * Draws progressive chronological milestones with glowing nodes, date badges, and concise labels
 * driven deterministically by `revealProgress`.
 */
export function drawTimelineRibbon(
  ctx: CanvasRenderingContext2D,
  cfg: MotionTimelineRibbonConfig,
  width: number,
  height: number,
  revealProgress: number,
  localTimeMs: number,
): void {
  const events = cfg.events.slice(0, 5);
  if (!events.length) return;
  const orientation = cfg.orientation ?? (width >= height ? 'horizontal' : 'vertical');
  const accent = cfg.accentColor || '#f59e0b';
  // Timeline ribbon always renders on dark editorial glass; guarantee bright legible label contrast
  const textColor = '#f1f5f9';
  const prog = Math.max(0.05, Math.min(1, revealProgress));
  const pulse = 0.5 + 0.5 * Math.sin((localTimeMs / 1000) * 4);

  ctx.save();
  // Translucent editorial glass backing
  ctx.fillStyle = 'rgba(11, 17, 30, 0.86)';
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.32)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(0, 0, width, height, 14);
  ctx.fill();
  ctx.stroke();

  if (orientation === 'horizontal') {
    const padX = Math.max(96, Math.round(width * 0.115));
    const axisY = height * 0.48;
    const spanW = Math.max(60, width - padX * 2);
    const maxNodeLabelW = Math.max(100, Math.min(200, Math.floor(spanW / Math.max(1, events.length - 0.55))));

    // Base track
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.30)';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(padX, axisY);
    ctx.lineTo(padX + spanW, axisY);
    ctx.stroke();

    // Active animated sweep track
    ctx.strokeStyle = accent;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(padX, axisY);
    ctx.lineTo(padX + spanW * prog, axisY);
    ctx.stroke();

    events.forEach((ev, idx) => {
      const frac = events.length === 1 ? 0.5 : idx / (events.length - 1);
      if (frac > prog + 0.06) return;
      const nodeAlpha = Math.max(0.15, Math.min(1, (prog - frac + 0.14) / 0.18));
      const nx = padX + frac * spanW;
      ctx.save();
      ctx.globalAlpha = nodeAlpha;

      if (ev.highlight) {
        ctx.beginPath();
        ctx.arc(nx, axisY, 13 + pulse * 5, 0, Math.PI * 2);
        ctx.strokeStyle = accent;
        ctx.lineWidth = 2;
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.arc(nx, axisY, ev.highlight ? 8 : 6, 0, Math.PI * 2);
      ctx.fillStyle = ev.highlight ? accent : '#f8fafc';
      ctx.fill();
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Date pill above axis (broadcast-scaled)
      const dateFont = Math.max(19, Math.min(25, Math.round(height * 0.145)));
      const eventFont = Math.max(20, Math.min(27, Math.round(height * 0.155)));
      const detailFont = Math.max(16, Math.min(20, Math.round(height * 0.115)));
      ctx.fillStyle = ev.highlight ? accent : '#e2e8f0';
      ctx.font = `800 ${dateFont}px "IBM Plex Mono", monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      ctx.fillText(ev.date.slice(0, 16), nx, axisY - 18, maxNodeLabelW);

      // Event label below axis (clamped so edge nodes never clip outside glass backing)
      ctx.fillStyle = textColor;
      ctx.font = `700 ${eventFont}px "Plus Jakarta Sans", system-ui, sans-serif`;
      ctx.textBaseline = 'top';
      ctx.fillText(ev.label.slice(0, 26), nx, axisY + 18, maxNodeLabelW);

      if (ev.detail && height >= 140) {
        ctx.fillStyle = 'rgba(226, 232, 240, 0.9)';
        ctx.font = `600 ${detailFont}px "Plus Jakarta Sans", system-ui, sans-serif`;
        ctx.fillText(ev.detail.slice(0, 28), nx, axisY + 22 + eventFont, maxNodeLabelW);
      }
      ctx.restore();
    });
  } else {
    const padY = 40;
    const axisX = 44;
    const spanH = Math.max(40, height - padY * 2);
    const vDateFont = Math.max(18, Math.min(24, Math.round(width * 0.038)));
    const vLabelFont = Math.max(20, Math.min(26, Math.round(width * 0.044)));

    ctx.strokeStyle = 'rgba(148, 163, 184, 0.28)';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(axisX, padY);
    ctx.lineTo(axisX, padY + spanH);
    ctx.stroke();

    ctx.strokeStyle = accent;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(axisX, padY);
    ctx.lineTo(axisX, padY + spanH * prog);
    ctx.stroke();

    events.forEach((ev, idx) => {
      const frac = events.length === 1 ? 0.5 : idx / (events.length - 1);
      if (frac > prog + 0.06) return;
      const nodeAlpha = Math.max(0.15, Math.min(1, (prog - frac + 0.14) / 0.18));
      const ny = padY + frac * spanH;
      ctx.save();
      ctx.globalAlpha = nodeAlpha;

      ctx.beginPath();
      ctx.arc(axisX, ny, ev.highlight ? 9 : 7, 0, Math.PI * 2);
      ctx.fillStyle = ev.highlight ? accent : '#f8fafc';
      ctx.fill();

      ctx.fillStyle = accent;
      ctx.font = `800 ${vDateFont}px "IBM Plex Mono", monospace`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'bottom';
      ctx.fillText(ev.date.slice(0, 16), axisX + 24, ny - 2, width - axisX - 36);

      ctx.fillStyle = textColor;
      ctx.font = `700 ${vLabelFont}px "Plus Jakarta Sans", system-ui, sans-serif`;
      ctx.textBaseline = 'top';
      ctx.fillText(ev.label.slice(0, 32), axisX + 24, ny + 3, width - axisX - 36);
      ctx.restore();
    });
  }

  ctx.restore();
}


/** Deterministic Canvas 2D silhouette for the over-ear headphones when WebGL is unavailable. */
export function drawOverEarHeadphonesFallback(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  primaryColor = '#38bdf8',
  accentColor = '#f59e0b',
): void {
  const scale = Math.min(width / 420, height / 320) * 0.82;
  const cx = width / 2;
  const cy = height * 0.49;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Headband shell and padded underside.
  ctx.beginPath();
  ctx.moveTo(-112, 42);
  ctx.bezierCurveTo(-126, -160, 126, -160, 112, 42);
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 31;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-112, 38);
  ctx.bezierCurveTo(-118, -134, 118, -134, 112, 38);
  ctx.strokeStyle = primaryColor;
  ctx.lineWidth = 19;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-86, -66);
  ctx.quadraticCurveTo(0, -124, 86, -66);
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 8;
  ctx.stroke();

  for (const side of [-1, 1]) {
    const x = side * 112;
    ctx.fillStyle = accentColor;
    ctx.fillRect(x - 13, 15, 26, 48);
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.roundRect(x - 42, 43, 84, 118, 28);
    ctx.fill();
    ctx.fillStyle = primaryColor;
    ctx.beginPath();
    ctx.roundRect(x - 34, 49, 68, 106, 24);
    ctx.fill();
    ctx.fillStyle = '#111827';
    ctx.beginPath();
    ctx.roundRect(x - 24, 59, 48, 86, 20);
    ctx.fill();
    ctx.strokeStyle = accentColor;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.roundRect(x - 38, 47, 76, 110, 25);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.beginPath();
    ctx.ellipse(x - side * 8, 81, 7, 25, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}


/**
 * Draw a deterministic, explicitly labelled 2D approximation for supported
 * procedural 3D assets when WebGL is unavailable. These are visual stand-ins,
 * never presented as native 3D renders.
 */
export function drawMotionThreePrimitiveFallback(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  primitive: string,
  primaryColor = '#38bdf8',
  accentColor = '#f59e0b',
): boolean {
  const supported = new Set([
    'silicon-wafer', 'data-towers', 'product-phone', 'medical-molecule',
    'orbital-satellite', 'architectural-monument', 'industrial-turbine',
  ]);
  if (!supported.has(primitive) || width <= 0 || height <= 0) return false;

  const scale = Math.min(width / 420, height / 320) * 0.82;
  ctx.save();
  ctx.translate(width / 2, height / 2);
  ctx.scale(scale, scale);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const stroke = (color: string, lineWidth: number) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = lineWidth;
  };
  const fill = (color: string | CanvasGradient | CanvasPattern) => { ctx.fillStyle = color; };

  switch (primitive) {
    case 'product-phone': {
      fill('#0f172a'); ctx.beginPath(); ctx.roundRect(-82, -145, 164, 290, 28); ctx.fill();
      stroke(accentColor, 5); ctx.stroke();
      fill('#071426'); ctx.beginPath(); ctx.roundRect(-70, -128, 140, 256, 20); ctx.fill();
      const gradient = ctx.createLinearGradient(-60, -100, 60, 100);
      gradient.addColorStop(0, primaryColor); gradient.addColorStop(1, '#0f172a');
      fill(gradient); ctx.beginPath(); ctx.roundRect(-60, -92, 120, 184, 12); ctx.fill();
      fill('rgba(255,255,255,0.82)'); ctx.beginPath(); ctx.roundRect(-36, 105, 72, 5, 3); ctx.fill();
      break;
    }
    case 'silicon-wafer': {
      fill('#0b2944'); ctx.beginPath(); ctx.ellipse(0, 0, 148, 112, -0.12, 0, Math.PI * 2); ctx.fill();
      stroke(primaryColor, 5); ctx.stroke();
      ctx.save(); ctx.beginPath(); ctx.ellipse(0, 0, 134, 99, -0.12, 0, Math.PI * 2); ctx.clip();
      for (let x = -128; x <= 128; x += 32) for (let y = -96; y <= 96; y += 32) {
        fill((Math.round((x + y) / 32) % 2) ? '#164e63' : '#1e3a8a');
        ctx.fillRect(x, y, 26, 26);
        stroke('rgba(125,211,252,0.7)', 1.5); ctx.strokeRect(x, y, 26, 26);
      }
      ctx.restore();
      stroke(accentColor, 4); ctx.beginPath(); ctx.ellipse(0, 0, 148, 112, -0.12, 0, Math.PI * 2); ctx.stroke();
      break;
    }
    case 'data-towers': {
      const heights = [92, 150, 112, 196, 138];
      heights.forEach((h, i) => {
        const x = (i - 2) * 58;
        fill('#0f172a'); ctx.beginPath(); ctx.roundRect(x - 18, 94 - h, 36, h, 8); ctx.fill();
        fill(i % 2 ? primaryColor : accentColor); ctx.fillRect(x - 11, 86 - h, 22, h - 16);
        for (let y = 108 - h; y < 72; y += 24) {
          fill('rgba(255,255,255,0.72)'); ctx.fillRect(x - 7, y, 14, 4);
        }
      });
      stroke('rgba(148,163,184,0.8)', 5); ctx.beginPath(); ctx.moveTo(-170, 96); ctx.lineTo(170, 96); ctx.stroke();
      break;
    }
    case 'medical-molecule': {
      const nodes: Array<[number, number]> = [[0,-105],[-92,-40],[92,-40],[-64,76],[64,76],[0,125]];
      stroke('#94a3b8', 15);
      [[0,1],[0,2],[1,3],[2,4],[3,5],[4,5],[1,2],[3,4]].forEach(([a,b]) => {
        ctx.beginPath(); ctx.moveTo(nodes[a][0], nodes[a][1]); ctx.lineTo(nodes[b][0], nodes[b][1]); ctx.stroke();
      });
      nodes.forEach(([x,y],i) => {
        fill(i===0||i===5?accentColor:primaryColor); ctx.beginPath(); ctx.arc(x,y,i===0||i===5?25:20,0,Math.PI*2); ctx.fill();
        stroke('#f8fafc', 4); ctx.stroke();
      });
      break;
    }
    case 'orbital-satellite': {
      fill('#64748b'); ctx.beginPath(); ctx.roundRect(-38,-48,76,96,12); ctx.fill();
      stroke('#e2e8f0', 4); ctx.stroke();
      for (const side of [-1,1]) {
        fill('#123a68'); ctx.fillRect(side*42-(side<0?100:0),-42,100,84);
        stroke(primaryColor, 4); ctx.strokeRect(side*42-(side<0?100:0),-42,100,84);
        for(let i=1;i<4;i++){ctx.beginPath();ctx.moveTo(side*42-(side<0?100:0)+i*25,-42);ctx.lineTo(side*42-(side<0?100:0)+i*25,42);ctx.stroke();}
      }
      stroke(accentColor, 8); ctx.beginPath(); ctx.moveTo(0,-50); ctx.lineTo(0,-112); ctx.stroke();
      ctx.beginPath(); ctx.arc(0,-116,10,0,Math.PI*2); ctx.fillStyle=accentColor; ctx.fill();
      break;
    }
    case 'architectural-monument': {
      fill('#cbd5e1'); ctx.beginPath(); ctx.moveTo(-152,-72); ctx.lineTo(0,-148); ctx.lineTo(152,-72); ctx.closePath(); ctx.fill();
      stroke('#475569', 7); ctx.stroke();
      fill('#e2e8f0'); ctx.fillRect(-140,-64,280,18);
      for(let x=-112;x<=112;x+=56){
        fill('#cbd5e1'); ctx.fillRect(x-15,-45,30,164);
        stroke('#64748b',5); ctx.strokeRect(x-15,-45,30,164);
        fill('#94a3b8'); ctx.fillRect(x-21,-49,42,9); ctx.fillRect(x-21,112,42,10);
      }
      fill('#94a3b8'); ctx.fillRect(-158,124,316,18);
      break;
    }
    case 'industrial-turbine': {
      fill('#334155'); ctx.beginPath(); ctx.arc(0,0,32,0,Math.PI*2); ctx.fill();
      for(let i=0;i<8;i++){
        ctx.save(); ctx.rotate(i*Math.PI/4);
        fill(i%2?primaryColor:accentColor);
        ctx.beginPath(); ctx.moveTo(0,-30); ctx.quadraticCurveTo(18,-86,12,-145);
        ctx.quadraticCurveTo(48,-82,22,-20); ctx.closePath(); ctx.fill();
        ctx.restore();
      }
      fill('#0f172a'); ctx.beginPath(); ctx.arc(0,0,26,0,Math.PI*2); ctx.fill();
      stroke('#e2e8f0',5); ctx.stroke();
      break;
    }
  }

  ctx.restore();
  return true;
}
