import type {
  MotionCaliperConfig,
  MotionCharacterConfig,
  MotionCutawayConfig,
  MotionGaugeConfig,
  MotionLightConeConfig,
  MotionTextureOverlay,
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
  svg = svg.replace(/<(script|foreignObject|iframe|object|embed|audio|video|style)[\s\S]*?<\/\1>/gi, '');
  svg = svg.replace(/<(script|foreignObject|iframe|object|embed|link|meta)[^>]*\/?>/gi, '');
  // Strip inline event handlers (onload, onclick, etc.)
  svg = svg.replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '');
  // Strip javascript: / data:text/html / external http(s) hrefs
  svg = svg.replace(/\s(?:xlink:)?href\s*=\s*(?:"(?:javascript:|https?:|\/\/|data:text\/html)[^"]*"|'(?:javascript:|https?:|\/\/|data:text\/html)[^']*')/gi, '');
  // Ensure xmlns is present for standalone Blob/Image rendering
  if (!/xmlns=/.test(svg)) {
    svg = svg.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"');
  }
  return svg.slice(0, 60_000);
}

/**
 * Reusable parametric 2D Character Rig renderer supporting 4 distinct visual styles,
 * 6 poses, 5 expressions, props, and deterministic breathing/blinking cycles.
 */
export function drawParametricCharacter(
  ctx: CanvasRenderingContext2D,
  cfg: MotionCharacterConfig,
  width: number,
  height: number,
  localTimeMs: number,
): void {
  const sec = localTimeMs / 1000;
  const cx = width * 0.5;
  const breathe = Math.sin(sec * 2.6) * (height * 0.012);
  const walkSwing = cfg.pose === 'walk' ? Math.sin(sec * 6.5) : 0;
  const blinkPhase = sec % 3.8;
  const isBlinking = blinkPhase > 3.62 && blinkPhase < 3.74;
  const skin = cfg.skinColor || (cfg.style === 'documentary-silhouette' ? '#0f172a' : '#f4c7a1');
  const hair = cfg.hairColor || '#1e293b';
  const primary = cfg.primaryColor || '#2563eb';
  const secondary = cfg.secondaryColor || '#1e293b';
  const accent = cfg.accentColor || '#facc15';
  const outline = cfg.style === 'playful-cartoon' ? '#0f172a' : cfg.style === 'minimal-editorial' ? '#1e293b' : 'rgba(15, 23, 42, 0.7)';
  const strokeW = cfg.style === 'playful-cartoon' ? Math.max(3, width * 0.022) : Math.max(2, width * 0.014);

  ctx.save();
  if (cfg.facing === 'left') {
    ctx.translate(width, 0);
    ctx.scale(-1, 1);
  }

  // Optional presenter circular badge backdrop
  if (cfg.style === 'presenter-avatar') {
    const r = Math.min(width, height) * 0.46;
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, height * 0.52, r, 0, Math.PI * 2);
    ctx.fillStyle = secondary;
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = accent;
    ctx.stroke();
    ctx.clip();

    // Shoulders & torso bust
    ctx.fillStyle = primary;
    ctx.beginPath();
    ctx.ellipse(cx, height * 0.94 + breathe, r * 0.74, r * 0.52, 0, 0, Math.PI * 2);
    ctx.fill();
    // Collar V-accent
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(cx - r * 0.16, height * 0.68 + breathe);
    ctx.lineTo(cx, height * 0.8 + breathe);
    ctx.lineTo(cx + r * 0.16, height * 0.68 + breathe);
    ctx.closePath();
    ctx.fill();

    // Head
    const headY = height * 0.44 + breathe * 0.8;
    const headR = r * 0.36;
    ctx.fillStyle = skin;
    ctx.beginPath();
    ctx.arc(cx, headY, headR, 0, Math.PI * 2);
    ctx.fill();
    // Hair cap
    ctx.fillStyle = hair;
    ctx.beginPath();
    ctx.arc(cx, headY - headR * 0.14, headR * 1.04, Math.PI * 1.05, Math.PI * 1.95);
    ctx.closePath();
    ctx.fill();

    drawFaceExpression(ctx, cx, headY, headR, cfg.expression, isBlinking, '#0f172a');
    ctx.restore();

    if (cfg.badgeLabel) {
      drawCharacterBadge(ctx, width, height, cfg.badgeLabel, accent);
    }
    ctx.restore();
    return;
  }

  // Minimalist editorial stick/capsule character (inspired by refs ...7295 & ...7296)
  if (cfg.style === 'minimal-editorial') {
    const headR = Math.min(width, height) * 0.13;
    const headY = height * 0.22 + breathe;
    const neckY = headY + headR + 4;
    const hipY = height * 0.62 + breathe * 0.5;
    const footY = height * 0.88;

    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = primary;
    ctx.lineWidth = Math.max(4, width * 0.045);

    // Legs
    ctx.beginPath();
    ctx.moveTo(cx, hipY);
    ctx.lineTo(cx - width * (0.14 + walkSwing * 0.07), footY);
    ctx.moveTo(cx, hipY);
    ctx.lineTo(cx + width * (0.14 - walkSwing * 0.07), footY);
    ctx.stroke();

    // Torso jacket/body
    ctx.fillStyle = secondary;
    ctx.beginPath();
    ctx.roundRect(cx - width * 0.13, neckY + 4, width * 0.26, hipY - neckY, width * 0.1);
    ctx.fill();
    ctx.strokeStyle = outline;
    ctx.lineWidth = strokeW;
    ctx.stroke();

    // Accent scarf / collar highlight
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.roundRect(cx - width * 0.14, neckY, width * 0.28, height * 0.048, 6);
    ctx.fill();

    // Arms based on pose
    const armY = neckY + height * 0.08;
    ctx.strokeStyle = primary;
    ctx.lineWidth = Math.max(4, width * 0.042);
    ctx.beginPath();
    if (cfg.pose === 'point' || cfg.pose === 'present') {
      ctx.moveTo(cx - width * 0.12, armY);
      ctx.lineTo(cx - width * 0.26, armY + height * 0.14);
      ctx.moveTo(cx + width * 0.12, armY);
      ctx.lineTo(cx + width * 0.34, armY - height * 0.07 + Math.sin(sec * 3) * 5);
    } else if (cfg.pose === 'alert') {
      ctx.moveTo(cx - width * 0.12, armY);
      ctx.lineTo(cx - width * 0.3, armY - height * 0.14);
      ctx.moveTo(cx + width * 0.12, armY);
      ctx.lineTo(cx + width * 0.3, armY - height * 0.14);
    } else {
      ctx.moveTo(cx - width * 0.12, armY);
      ctx.lineTo(cx - width * 0.24, armY + height * 0.16 + walkSwing * 10);
      ctx.moveTo(cx + width * 0.12, armY);
      ctx.lineTo(cx + width * 0.24, armY + height * 0.16 - walkSwing * 10);
    }
    ctx.stroke();

    // Head
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = outline;
    ctx.lineWidth = strokeW * 1.25;
    ctx.beginPath();
    ctx.arc(cx, headY, headR, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Beanie / cap accent
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.arc(cx, headY - headR * 0.25, headR * 0.96, Math.PI, Math.PI * 2);
    ctx.closePath();
    ctx.fill();

    drawFaceExpression(ctx, cx, headY + headR * 0.1, headR * 0.9, cfg.expression, isBlinking, '#0f172a');
    drawCharacterProp(ctx, cfg.prop, cx + width * 0.32, armY + height * 0.04, width * 0.18, accent);
    if (cfg.badgeLabel) drawCharacterBadge(ctx, width, height, cfg.badgeLabel, accent);
    ctx.restore();
    return;
  }

  // Playful 2D Cartoon OR Documentary Silhouette full-body character
  const isSilhouette = cfg.style === 'documentary-silhouette';
  const headR = Math.min(width, height) * 0.155;
  const headY = height * 0.24 + breathe;
  const torsoTop = headY + headR * 0.88;
  const torsoH = height * 0.34;
  const torsoW = width * 0.36;
  const legTop = torsoTop + torsoH - 4;
  const legH = height * 0.28;

  if (cfg.cutoutBorder) {
    ctx.save();
    ctx.shadowColor = 'rgba(15, 23, 42, 0.32)';
    ctx.shadowBlur = 12;
    ctx.shadowOffsetY = 5;
    ctx.fillStyle = '#faf8f5';
    ctx.beginPath();
    ctx.roundRect(cx - torsoW * 0.9, headY - headR - 10, torsoW * 1.8, height * 0.78, 28);
    ctx.fill();
    ctx.restore();
  }

  // Legs
  ctx.fillStyle = isSilhouette ? '#0f172a' : secondary;
  ctx.strokeStyle = outline;
  ctx.lineWidth = strokeW;
  const legW = torsoW * 0.34;
  for (const dir of [-1, 1]) {
    ctx.save();
    ctx.translate(cx + dir * torsoW * 0.22, legTop);
    ctx.rotate(dir * walkSwing * 0.22);
    ctx.beginPath();
    ctx.roundRect(-legW / 2, 0, legW, legH, legW * 0.45);
    ctx.fill();
    if (!isSilhouette) ctx.stroke();
    // Shoe
    ctx.fillStyle = isSilhouette ? '#0f172a' : accent;
    ctx.beginPath();
    ctx.roundRect(-legW * 0.55, legH - 10, legW * 1.45, 14, 7);
    ctx.fill();
    if (!isSilhouette) ctx.stroke();
    ctx.restore();
  }

  // Torso
  ctx.fillStyle = isSilhouette ? '#0f172a' : primary;
  ctx.beginPath();
  ctx.roundRect(cx - torsoW / 2, torsoTop, torsoW, torsoH, torsoW * 0.32);
  ctx.fill();
  if (!isSilhouette) ctx.stroke();

  // Center detail stripe (uniform / jacket / wetsuit)
  if (!isSilhouette) {
    ctx.fillStyle = accent;
    ctx.fillRect(cx - torsoW * 0.08, torsoTop + 6, torsoW * 0.16, torsoH - 12);
  }

  // Arms
  const armW = torsoW * 0.26;
  const armLen = torsoH * 0.88;
  const leftArmAngle = cfg.pose === 'alert' ? -2.2 : 0.22 + walkSwing * 0.2;
  const rightArmAngle =
    cfg.pose === 'point' || cfg.pose === 'present'
      ? -1.25 + Math.sin(sec * 3) * 0.08
      : cfg.pose === 'inspect'
        ? -0.85
        : cfg.pose === 'alert'
          ? 2.2
          : -0.22 - walkSwing * 0.2;

  for (const [side, angle] of [[-1, leftArmAngle], [1, rightArmAngle]] as const) {
    ctx.save();
    ctx.translate(cx + side * (torsoW * 0.46), torsoTop + torsoH * 0.18);
    ctx.rotate(angle);
    ctx.fillStyle = isSilhouette ? '#0f172a' : primary;
    ctx.beginPath();
    ctx.roundRect(-armW / 2, 0, armW, armLen, armW * 0.45);
    ctx.fill();
    if (!isSilhouette) ctx.stroke();
    // Hand
    ctx.fillStyle = isSilhouette ? '#1e293b' : skin;
    ctx.beginPath();
    ctx.arc(0, armLen, armW * 0.52, 0, Math.PI * 2);
    ctx.fill();
    if (!isSilhouette) ctx.stroke();
    ctx.restore();
  }

  // Head
  ctx.fillStyle = isSilhouette ? '#0f172a' : skin;
  ctx.beginPath();
  ctx.arc(cx, headY, headR, 0, Math.PI * 2);
  ctx.fill();
  if (!isSilhouette) ctx.stroke();

  // Hair / helmet / silhouette rim
  ctx.fillStyle = isSilhouette ? '#1e293b' : hair;
  ctx.beginPath();
  ctx.arc(cx, headY - headR * 0.16, headR * 1.03, Math.PI * 1.02, Math.PI * 1.98);
  ctx.closePath();
  ctx.fill();
  if (!isSilhouette) ctx.stroke();

  if (!isSilhouette) {
    drawFaceExpression(ctx, cx, headY + headR * 0.08, headR, cfg.expression, isBlinking, '#0f172a');
  } else {
    // Subtle glowing rim highlight for documentary silhouette
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(cx, headY, headR + 2, -Math.PI * 0.35, Math.PI * 0.35);
    ctx.stroke();
  }

  drawCharacterProp(ctx, cfg.prop, cx + torsoW * 0.85, torsoTop + torsoH * 0.38, width * 0.2, accent);

  if (cfg.badgeLabel) {
    drawCharacterBadge(ctx, width, height, cfg.badgeLabel, accent);
  }
  ctx.restore();
}

function drawFaceExpression(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  expression: MotionCharacterConfig['expression'],
  isBlinking: boolean,
  inkColor: string,
): void {
  ctx.save();
  ctx.strokeStyle = inkColor;
  ctx.fillStyle = inkColor;
  ctx.lineWidth = Math.max(1.8, r * 0.08);
  ctx.lineCap = 'round';

  const eyeOffsetX = r * 0.32;
  const eyeY = cy - r * 0.08;
  const eyeR = Math.max(2, r * 0.1);

  for (const dir of [-1, 1]) {
    const ex = cx + dir * eyeOffsetX;
    if (isBlinking) {
      ctx.beginPath();
      ctx.moveTo(ex - eyeR, eyeY);
      ctx.lineTo(ex + eyeR, eyeY);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.arc(ex, eyeY, eyeR, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Eyebrows
  const browY = eyeY - r * 0.22;
  if (expression === 'concerned') {
    ctx.beginPath();
    ctx.moveTo(cx - eyeOffsetX - eyeR, browY + 3);
    ctx.lineTo(cx - eyeOffsetX + eyeR, browY - 2);
    ctx.moveTo(cx + eyeOffsetX - eyeR, browY - 2);
    ctx.lineTo(cx + eyeOffsetX + eyeR, browY + 3);
    ctx.stroke();
  } else if (expression === 'curious') {
    ctx.beginPath();
    ctx.moveTo(cx - eyeOffsetX - eyeR, browY);
    ctx.lineTo(cx - eyeOffsetX + eyeR, browY);
    ctx.moveTo(cx + eyeOffsetX - eyeR, browY - 4);
    ctx.lineTo(cx + eyeOffsetX + eyeR, browY - 1);
    ctx.stroke();
  }

  // Mouth
  const mouthY = cy + r * 0.3;
  ctx.beginPath();
  if (expression === 'happy') {
    ctx.arc(cx, mouthY - r * 0.08, r * 0.24, 0.15 * Math.PI, 0.85 * Math.PI);
  } else if (expression === 'concerned') {
    ctx.arc(cx, mouthY + r * 0.16, r * 0.22, 1.15 * Math.PI, 1.85 * Math.PI);
  } else if (expression === 'surprised') {
    ctx.arc(cx, mouthY, r * 0.14, 0, Math.PI * 2);
  } else {
    ctx.moveTo(cx - r * 0.2, mouthY);
    ctx.lineTo(cx + r * 0.2, mouthY);
  }
  ctx.stroke();
  ctx.restore();
}

function drawCharacterProp(
  ctx: CanvasRenderingContext2D,
  prop: MotionCharacterConfig['prop'],
  x: number,
  y: number,
  size: number,
  accent: string,
): void {
  if (!prop || prop === 'none') return;
  ctx.save();
  ctx.translate(x, y);
  if (prop === 'clipboard') {
    ctx.fillStyle = '#fef3c7';
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(-size * 0.4, -size * 0.55, size * 0.8, size * 1.1, 4);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(-size * 0.22, -size * 0.2, size * 0.44, 3);
    ctx.fillRect(-size * 0.22, 0, size * 0.36, 3);
    ctx.fillRect(-size * 0.22, size * 0.2, size * 0.4, 3);
  } else if (prop === 'phone') {
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.roundRect(-size * 0.28, -size * 0.48, size * 0.56, size * 0.96, 6);
    ctx.fill();
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(-size * 0.2, -size * 0.36, size * 0.4, size * 0.72);
  } else if (prop === 'flashlight') {
    ctx.fillStyle = '#334155';
    ctx.fillRect(-size * 0.3, -size * 0.14, size * 0.65, size * 0.28);
    ctx.fillStyle = accent;
    ctx.fillRect(size * 0.3, -size * 0.2, size * 0.18, size * 0.4);
  } else if (prop === 'magnifier') {
    ctx.strokeStyle = accent;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, -size * 0.12, size * 0.32, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(size * 0.22, size * 0.12);
    ctx.lineTo(size * 0.5, size * 0.42);
    ctx.stroke();
  } else if (prop === 'parcel') {
    ctx.fillStyle = '#d97706';
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 2;
    ctx.fillRect(-size * 0.42, -size * 0.35, size * 0.84, size * 0.7);
    ctx.strokeRect(-size * 0.42, -size * 0.35, size * 0.84, size * 0.7);
    ctx.fillStyle = '#fef3c7';
    ctx.fillRect(-size * 0.08, -size * 0.35, size * 0.16, size * 0.7);
  } else if (prop === 'stethoscope') {
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, size * 0.34, 0, Math.PI);
    ctx.stroke();
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.arc(0, size * 0.38, size * 0.14, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawCharacterBadge(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  label: string,
  accent: string,
): void {
  ctx.save();
  const bh = 24;
  const bw = Math.min(width * 0.92, Math.max(82, label.length * 9 + 20));
  const bx = (width - bw) / 2;
  const by = height - bh - 4;
  ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
  ctx.beginPath();
  ctx.roundRect(bx, by, bw, bh, 6);
  ctx.fill();
  ctx.strokeStyle = accent;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#f8fafc';
  ctx.font = '700 11px "IBM Plex Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label.toUpperCase(), width / 2, by + bh / 2);
  ctx.restore();
}

/**
 * Reusable Technical / Scientific Cutaway & Cross-Section Renderer.
 * Supports layered strata/chambers, animated reveal clip, optional fluid fill, and callouts.
 */
export function drawCutawayVisualisation(
  ctx: CanvasRenderingContext2D,
  cfg: MotionCutawayConfig,
  width: number,
  height: number,
  revealProgress: number,
  localTimeMs: number,
): void {
  const pad = 16;
  const headerH = cfg.title ? 46 : 12;
  const boxX = pad;
  const boxY = headerH;
  const boxW = Math.max(40, width - pad * 2);
  const boxH = Math.max(40, height - headerH - pad);

  ctx.save();
  // Outer housing frame
  ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.45)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  const radius = cfg.frameStyle === 'vessel-hull' ? 28 : cfg.frameStyle === 'device-shell' ? 20 : 12;
  ctx.roundRect(0, 0, width, height, radius);
  ctx.fill();
  ctx.stroke();

  if (cfg.title) {
    ctx.fillStyle = '#f8fafc';
    ctx.font = '800 16px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(cfg.title, pad, 20);
    if (cfg.subtitle) {
      ctx.fillStyle = '#94a3b8';
      ctx.font = '600 11px "IBM Plex Mono", monospace';
      ctx.fillText(cfg.subtitle.toUpperCase(), pad, 36);
    }
  }

  // Animated cutaway reveal clip
  ctx.save();
  ctx.beginPath();
  if (cfg.revealAxis === 'left-to-right') {
    ctx.rect(boxX, boxY, boxW * Math.max(0.05, revealProgress), boxH);
  } else if (cfg.revealAxis === 'top-to-bottom') {
    ctx.rect(boxX, boxY, boxW, boxH * Math.max(0.05, revealProgress));
  } else {
    ctx.roundRect(boxX, boxY, boxW, boxH, 8);
  }
  ctx.clip();

  const strata = cfg.strata.length ? cfg.strata : [{ label: 'Core Layer', color: '#334155', ratio: 1 }];
  const totalRatio = strata.reduce((sum, s) => sum + Math.max(0.05, s.ratio), 0);
  const horizontal = cfg.orientation !== 'vertical';

  let cursor = 0;
  strata.forEach((stratum, idx) => {
    const frac = Math.max(0.05, stratum.ratio) / totalRatio;
    const sx = horizontal ? boxX : boxX + cursor * boxW;
    const sy = horizontal ? boxY + cursor * boxH : boxY;
    const sw = horizontal ? boxW : frac * boxW;
    const sh = horizontal ? frac * boxH : boxH;
    cursor += frac;

    ctx.fillStyle = stratum.color;
    ctx.fillRect(sx, sy, sw, sh);

    // Procedural texture per stratum pattern
    ctx.save();
    ctx.globalAlpha = 0.2;
    if (stratum.pattern === 'grid' || stratum.pattern === 'circuit') {
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 1;
      for (let gx = sx + 18; gx < sx + sw; gx += 22) {
        ctx.beginPath();
        ctx.moveTo(gx, sy);
        ctx.lineTo(gx, sy + sh);
        ctx.stroke();
      }
      for (let gy = sy + 16; gy < sy + sh; gy += 22) {
        ctx.beginPath();
        ctx.moveTo(sx, gy);
        ctx.lineTo(sx + sw, gy);
        ctx.stroke();
      }
    } else if (stratum.pattern === 'rock') {
      ctx.fillStyle = '#0f172a';
      for (let i = 0; i < 16; i += 1) {
        const rx = sx + ((i * 53) % Math.max(10, Math.floor(sw)));
        const ry = sy + ((i * 29) % Math.max(8, Math.floor(sh)));
        ctx.fillRect(rx, ry, 10, 4);
      }
    } else if (stratum.pattern === 'water') {
      ctx.strokeStyle = '#bae6fd';
      ctx.lineWidth = 2;
      const waveOff = (localTimeMs / 1000) * 28;
      ctx.beginPath();
      for (let wx = sx; wx <= sx + sw; wx += 12) {
        const wy = sy + sh * 0.35 + Math.sin((wx + waveOff) * 0.05) * 4;
        if (wx === sx) ctx.moveTo(wx, wy);
        else ctx.lineTo(wx, wy);
      }
      ctx.stroke();
    }
    ctx.restore();

    // Highlight active stratum border
    if (cfg.highlightIndex === idx) {
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 3;
      ctx.strokeRect(sx + 2, sy + 2, sw - 4, sh - 4);
    } else {
      ctx.strokeStyle = 'rgba(255,255,255,0.16)';
      ctx.lineWidth = 1;
      ctx.strokeRect(sx, sy, sw, sh);
    }

    // Stratum label
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 12px "IBM Plex Mono", monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(stratum.label, sx + 12, sy + Math.min(sh / 2, 18));
    if (stratum.sublabel && sh >= 38) {
      ctx.fillStyle = 'rgba(241, 245, 249, 0.8)';
      ctx.font = '500 11px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.fillText(stratum.sublabel, sx + 12, sy + 34);
    }
  });

  // Optional rising/falling fluid level animation (e.g., Tham Luang water / stormwater tank)
  if (typeof cfg.fluidLevel === 'number' && cfg.fluidLevel > 0) {
    const level = Math.max(0, Math.min(1, cfg.fluidLevel * revealProgress));
    const fh = boxH * level;
    const fy = boxY + boxH - fh;
    ctx.fillStyle = cfg.fluidColor || 'rgba(56, 189, 248, 0.42)';
    ctx.fillRect(boxX, fy, boxW, fh);
    ctx.strokeStyle = '#bae6fd';
    ctx.lineWidth = 2;
    const phase = (localTimeMs / 1000) * 3.2;
    ctx.beginPath();
    for (let x = boxX; x <= boxX + boxW; x += 10) {
      const y = fy + Math.sin(x * 0.04 + phase) * 3;
      if (x === boxX) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  ctx.restore();

  // Optional precision callout tags
  if (cfg.callouts?.length) {
    for (const c of cfg.callouts) {
      const cy = boxY + Math.max(0.08, Math.min(0.92, c.yRatio)) * boxH;
      const isRight = c.side !== 'left';
      const anchorX = isRight ? boxX + boxW - 10 : boxX + 10;
      const pillW = Math.min(boxW * 0.54, Math.max(96, (c.label.length + (c.value?.length ?? 0)) * 7.5 + 24));
      const px = isRight ? anchorX - pillW : anchorX;
      ctx.fillStyle = 'rgba(2, 6, 23, 0.84)';
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(px, cy - 13, pillW, 26, 6);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#f8fafc';
      ctx.font = '700 11px "IBM Plex Mono", monospace';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(c.value ? `${c.label}: ${c.value}` : c.label, px + 10, cy);
    }
  }
  ctx.restore();
}

/**
 * Reusable Technical Telemetry & Documentary Gauge Renderer:
 * analog pressure/speed dial, depth ruler, depleting resource bar, flip calendar, and checklist.
 */
export function drawGaugeVisualisation(
  ctx: CanvasRenderingContext2D,
  cfg: MotionGaugeConfig,
  width: number,
  height: number,
  revealProgress: number,
): void {
  const min = cfg.min ?? 0;
  const max = cfg.max ?? 100;
  const from = cfg.fromValue ?? min;
  const to = cfg.toValue ?? max * 0.78;
  const current = from + (to - from) * revealProgress;
  const norm = Math.max(0, Math.min(1, (current - min) / Math.max(1e-5, max - min)));
  const accent = cfg.accentColor || '#38bdf8';
  const danger = cfg.dangerColor || '#ef4444';

  ctx.save();
  ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(0, 0, width, height, 12);
  ctx.fill();
  ctx.stroke();

  if (cfg.variant === 'dial') {
    const cx = width / 2;
    const cy = height * 0.56;
    const r = Math.min(width, height) * 0.36;
    const startA = Math.PI * 0.78;
    const endA = Math.PI * 2.22;
    ctx.strokeStyle = cfg.trackColor || 'rgba(148, 163, 184, 0.25)';
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(cx, cy, r, startA, endA);
    ctx.stroke();

    const activeA = startA + (endA - startA) * norm;
    ctx.strokeStyle = norm > 0.82 ? danger : accent;
    ctx.beginPath();
    ctx.arc(cx, cy, r, startA, activeA);
    ctx.stroke();

    // Needle
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(activeA) * (r * 0.78), cy + Math.sin(activeA) * (r * 0.78));
    ctx.stroke();
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.arc(cx, cy, 5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#f8fafc';
    ctx.font = '800 18px "IBM Plex Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${Math.round(current)}${cfg.unit ?? ''}`, cx, cy + r * 0.58);
    ctx.fillStyle = '#94a3b8';
    ctx.font = '700 11px "IBM Plex Mono", monospace';
    ctx.fillText(cfg.label.toUpperCase(), cx, 18);
  } else if (cfg.variant === 'depth-ruler') {
    const topY = 34;
    const botY = height - 22;
    const spanH = Math.max(20, botY - topY);
    ctx.fillStyle = '#94a3b8';
    ctx.font = '700 11px "IBM Plex Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(cfg.label.toUpperCase(), width / 2, 18);

    ctx.strokeStyle = 'rgba(148, 163, 184, 0.45)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(width * 0.34, topY);
    ctx.lineTo(width * 0.34, botY);
    ctx.stroke();

    for (let i = 0; i <= 5; i += 1) {
      const ty = topY + (i / 5) * spanH;
      const val = Math.round(min + (i / 5) * (max - min));
      ctx.beginPath();
      ctx.moveTo(width * 0.24, ty);
      ctx.lineTo(width * 0.42, ty);
      ctx.stroke();
      ctx.fillStyle = '#cbd5e1';
      ctx.font = '600 10px "IBM Plex Mono", monospace';
      ctx.textAlign = 'left';
      ctx.fillText(`${val}${cfg.unit ?? 'm'}`, width * 0.48, ty + 3);
    }

    const markerY = topY + norm * spanH;
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.moveTo(width * 0.14, markerY - 6);
    ctx.lineTo(width * 0.32, markerY);
    ctx.lineTo(width * 0.14, markerY + 6);
    ctx.closePath();
    ctx.fill();
  } else if (cfg.variant === 'resource-bar') {
    ctx.fillStyle = '#f8fafc';
    ctx.font = '800 12px "IBM Plex Mono", monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(cfg.label.toUpperCase(), 14, height * 0.28);
    ctx.textAlign = 'right';
    ctx.fillStyle = norm < 0.25 ? danger : accent;
    ctx.fillText(`${Math.round(current)}${cfg.unit ?? '%'}`, width - 14, height * 0.28);

    const barX = 14;
    const barY = height * 0.54;
    const barW = Math.max(20, width - 28);
    const barH = Math.max(12, height * 0.28);
    ctx.fillStyle = 'rgba(148, 163, 184, 0.22)';
    ctx.beginPath();
    ctx.roundRect(barX, barY, barW, barH, barH / 2);
    ctx.fill();
    ctx.fillStyle = norm < 0.25 ? danger : accent;
    ctx.beginPath();
    ctx.roundRect(barX, barY, Math.max(8, barW * norm), barH, barH / 2);
    ctx.fill();
  } else if (cfg.variant === 'flip-calendar') {
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.roundRect(0, 0, width, height * 0.32, [12, 12, 0, 0]);
    ctx.fill();
    ctx.fillStyle = '#0f172a';
    ctx.font = '800 13px "IBM Plex Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(cfg.label.toUpperCase(), width / 2, height * 0.16);
    ctx.fillStyle = '#f8fafc';
    ctx.font = `900 ${Math.round(height * 0.42)}px "IBM Plex Mono", monospace`;
    ctx.fillText(`${Math.round(current)}`, width / 2, height * 0.67);
    ctx.strokeStyle = 'rgba(255,255,255,0.16)';
    ctx.beginPath();
    ctx.moveTo(10, height * 0.66);
    ctx.lineTo(width - 10, height * 0.66);
    ctx.stroke();
  } else {
    // Checklist card (✗ / ✓)
    ctx.fillStyle = '#f8fafc';
    ctx.font = '800 13px "IBM Plex Mono", monospace';
    ctx.textAlign = 'left';
    ctx.fillText(cfg.label.toUpperCase(), 14, 22);
    const items = cfg.checklistItems ?? [];
    const visibleCount = Math.max(1, Math.ceil(items.length * Math.max(0.25, revealProgress)));
    items.slice(0, visibleCount).forEach((item, idx) => {
      const iy = 44 + idx * 28;
      if (iy > height - 14) return;
      const badgeColor = item.status === 'done' ? '#10b981' : item.status === 'fail' ? danger : '#64748b';
      ctx.fillStyle = badgeColor;
      ctx.beginPath();
      ctx.arc(22, iy, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = '800 10px "IBM Plex Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(item.status === 'done' ? '✓' : item.status === 'fail' ? '✕' : '•', 22, iy + 0.5);
      ctx.fillStyle = '#e2e8f0';
      ctx.font = '600 12px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(item.text, 38, iy);
    });
  }
  ctx.restore();
}

/**
 * Reusable Animated Caliper / Dimension Callout Renderer (e.g., "40 CM", "38 CM").
 */
export function drawCaliperCallout(
  ctx: CanvasRenderingContext2D,
  cfg: MotionCaliperConfig,
  width: number,
  height: number,
  revealProgress: number,
): void {
  const prog = Math.max(0.05, Math.min(1, revealProgress));
  ctx.save();
  ctx.strokeStyle = cfg.color || '#f8fafc';
  ctx.fillStyle = cfg.color || '#f8fafc';
  ctx.lineWidth = 2.5;
  ctx.lineCap = 'round';

  if (cfg.orientation === 'horizontal') {
    const cy = height * 0.58;
    const span = (width - 16) * prog;
    const startX = (width - span) / 2;
    const endX = startX + span;
    ctx.beginPath();
    ctx.moveTo(startX, cy);
    ctx.lineTo(endX, cy);
    ctx.moveTo(startX, cy - 12);
    ctx.lineTo(startX, cy + 12);
    ctx.moveTo(endX, cy - 12);
    ctx.lineTo(endX, cy + 12);
    ctx.stroke();

    const ticks = cfg.tickCount ?? 6;
    ctx.lineWidth = 1.2;
    for (let i = 1; i < ticks; i += 1) {
      const tx = startX + (span * i) / ticks;
      ctx.beginPath();
      ctx.moveTo(tx, cy - 5);
      ctx.lineTo(tx, cy + 5);
      ctx.stroke();
    }

    ctx.font = '800 18px "IBM Plex Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.fillText(cfg.measurement, width / 2, cy - 10);
    if (cfg.label) {
      ctx.font = '600 11px "IBM Plex Mono", monospace';
      ctx.textBaseline = 'top';
      ctx.fillText(cfg.label.toUpperCase(), width / 2, cy + 12);
    }
  } else {
    const cx = width * 0.42;
    const span = (height - 16) * prog;
    const startY = (height - span) / 2;
    const endY = startY + span;
    ctx.beginPath();
    ctx.moveTo(cx, startY);
    ctx.lineTo(cx, endY);
    ctx.moveTo(cx - 12, startY);
    ctx.lineTo(cx + 12, startY);
    ctx.moveTo(cx - 12, endY);
    ctx.lineTo(cx + 12, endY);
    ctx.stroke();

    ctx.font = '800 16px "IBM Plex Mono", monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(cfg.measurement, cx + 16, height / 2 - (cfg.label ? 8 : 0));
    if (cfg.label) {
      ctx.font = '600 10px "IBM Plex Mono", monospace';
      ctx.fillText(cfg.label.toUpperCase(), cx + 16, height / 2 + 10);
    }
  }
  ctx.restore();
}

/**
 * Reusable Volumetric Light Cone, Vertical Rescue Shaft, or Warm Practical Glow.
 */
export function drawLightCone(
  ctx: CanvasRenderingContext2D,
  cfg: MotionLightConeConfig,
  width: number,
  height: number,
  localTimeMs: number,
): void {
  const flicker = cfg.flicker ? 0.88 + 0.12 * Math.sin((localTimeMs / 1000) * 14) : 1;
  const alpha = Math.max(0.08, Math.min(1, cfg.intensity * flicker));
  ctx.save();
  ctx.globalAlpha *= alpha;

  if (cfg.variant === 'radial-glow') {
    const r = Math.min(width, height) * 0.5;
    const grad = ctx.createRadialGradient(width / 2, height / 2, 2, width / 2, height / 2, r);
    grad.addColorStop(0, cfg.color);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
  } else if (cfg.variant === 'vertical-shaft') {
    const grad = ctx.createLinearGradient(0, 0, 0, height);
    grad.addColorStop(0, cfg.color);
    grad.addColorStop(0.75, cfg.color);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(width * 0.32, 0);
    ctx.lineTo(width * 0.68, 0);
    ctx.lineTo(width * 0.96, height);
    ctx.lineTo(width * 0.04, height);
    ctx.closePath();
    ctx.fill();
  } else {
    // Directional flashlight beam originating from left-center
    const grad = ctx.createLinearGradient(0, height / 2, width, height / 2);
    grad.addColorStop(0, cfg.color);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(0, height * 0.44);
    ctx.lineTo(width, 0);
    ctx.lineTo(width, height);
    ctx.lineTo(0, height * 0.56);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

/**
 * Reusable Scene Texture Overlay (halftone, CRT scanlines, risograph, film dust).
 */
export function drawSceneTextureOverlay(
  ctx: CanvasRenderingContext2D,
  overlay: MotionTextureOverlay | undefined,
  width: number,
  height: number,
  localTimeMs: number,
): void {
  if (!overlay || overlay === 'none') return;
  ctx.save();
  if (overlay === 'crt-scanlines') {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.16)';
    for (let y = 0; y < height; y += 5) {
      ctx.fillRect(0, y, width, 2);
    }
  } else if (overlay === 'halftone') {
    ctx.fillStyle = 'rgba(15, 23, 42, 0.08)';
    for (let y = 8; y < height; y += 22) {
      for (let x = 8; x < width; x += 22) {
        ctx.beginPath();
        ctx.arc(x, y, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else if (overlay === 'risograph') {
    ctx.strokeStyle = 'rgba(120, 95, 65, 0.07)';
    ctx.lineWidth = 1;
    for (let y = 12; y < height; y += 16) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
      ctx.stroke();
    }
  } else if (overlay === 'film-dust') {
    const tick = Math.floor(localTimeMs / 120);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
    ctx.fillStyle = 'rgba(255, 255, 255, 0.18)';
    for (let i = 0; i < 14; i += 1) {
      const seed = (tick * 37 + i * 97) % 1000;
      const fx = ((seed * 13) % 100) / 100 * width;
      const fy = ((seed * 29) % 100) / 100 * height;
      if (i % 4 === 0) {
        ctx.beginPath();
        ctx.moveTo(fx, fy);
        ctx.lineTo(fx + 1, fy + 26);
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.arc(fx, fy, 1.6, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  ctx.restore();
}
