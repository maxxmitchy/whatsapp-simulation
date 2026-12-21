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
  svg = svg.replace(/url\(\s*(['"]?)(?!#)[^)]*\)/gi, 'none');
  svg = svg.replace(/@import[^;]*;?/gi, '');
  // Ensure xmlns is present for standalone Blob/Image rendering
  if (!/xmlns=/.test(svg)) {
    svg = svg.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"');
  }
  return svg.slice(0, 60_000);
}

/**
 * Resolve the rig's arm angles from the evaluated pose and choreography frame.
 * Keep this mapping pure so tests can verify the renderer consumes timed actions.
 */
export function resolveCharacterArmAngles(
  pose: MotionCharacterPose,
  choreography: CharacterChoreographyFrame,
  walkSwing = 0,
): { leftArmAngle: number; rightArmAngle: number } {
  const leftArmAngle =
    pose === 'carry' || pose === 'hand-over' || pose === 'collaborate'
      ? choreography.leftArmAngle
      : pose === 'alert' || pose === 'celebrate'
        ? -2.2
        : pose === 'worry'
          ? -1.1
          : 0.22 + walkSwing * (pose === 'run' ? 0.42 : 0.2);
  const rightArmAngle =
    pose === 'point' || pose === 'present'
      ? -1.25
      : pose === 'inspect' || pose === 'carry' || pose === 'hand-over' || pose === 'collaborate'
        ? choreography.rightArmAngle
        : pose === 'alert' || pose === 'celebrate'
          ? 2.2
          : pose === 'worry'
            ? -1.1
            : -0.22 - walkSwing * (pose === 'run' ? 0.42 : 0.2);
  return { leftArmAngle, rightArmAngle };
}

export function resolveInspectMagnifierRotation(
  choreographyRotation: number,
  facing: MotionCharacterConfig['facing'],
): number {
  // The magnifier lens must sit beyond the gripping hand, away from the torso.
  // Character facing is mirrored by the outer canvas transform, so the local
  // orientation is mirrored too.
  void facing;
  return choreographyRotation + Math.PI / 2;
}

export function resolveHeldPropAnchor(input: {
  prop: 'clipboard' | 'phone';
  handX: number;
  handY: number;
  size: number;
  rotation: number;
}): { anchor: { x: number; y: number }; gripOffset: { x: number; y: number } } {
  const gripOffset = input.prop === 'clipboard'
    ? { x: input.size * 0.3, y: input.size * 0.32 }
    : { x: 0, y: input.size * 0.42 };
  const gripX = Math.cos(input.rotation) * gripOffset.x - Math.sin(input.rotation) * gripOffset.y;
  const gripY = Math.sin(input.rotation) * gripOffset.x + Math.cos(input.rotation) * gripOffset.y;
  return {
    anchor: { x: input.handX - gripX, y: input.handY - gripY },
    gripOffset,
  };
}

export function resolveInspectMagnifierAnchor(input: {
  handX: number;
  handY: number;
  size: number;
  rotation: number;
}): { x: number; y: number } {
  const gripX = Math.cos(input.rotation) * input.size * 0.68 - Math.sin(input.rotation) * input.size * 0.56;
  const gripY = Math.sin(input.rotation) * input.size * 0.68 + Math.cos(input.rotation) * input.size * 0.56;
  return { x: input.handX - gripX, y: input.handY - gripY };
}

/**
 * Reusable parametric 2D Character Rig renderer supporting 4 distinct visual styles,
 * 6 poses, 5 expressions, props, and deterministic breathing/blinking cycles.
 */
export interface PairedPropGripOptions {
  propSize: number;
  armWidth: number;
  skin: string;
  outline: string;
  isSilhouette: boolean;
  anchorX: number;
  anchorY: number;
  rotation: number;
}

/**
 * Draws a paired-interaction prop and its ownership hand as one ordered
 * operation. Keeping the grip in this function makes the foreground layering
 * contract directly testable instead of relying only on choreography metadata.
 */
export function drawPairedPropWithGrip(
  ctx: CanvasRenderingContext2D,
  drawProp: () => void,
  options: PairedPropGripOptions,
): void {
  const { propSize, armWidth, skin, outline, isSilhouette, anchorX, anchorY, rotation } = options;
  ctx.save();
  ctx.translate(anchorX, anchorY);
  ctx.rotate(rotation);
  drawProp();

  // The local negative edge maps to the receiver's inward hand after the
  // character's outer facing transform is applied.
  const gripX = -propSize * 0.29;
  ctx.fillStyle = skin;
  ctx.strokeStyle = outline;
  ctx.lineWidth = Math.max(1.5, armWidth * 0.075);
  ctx.beginPath();
  ctx.ellipse(gripX, 0, armWidth * 0.43, armWidth * 0.52, 0, 0, Math.PI * 2);
  ctx.fill();
  if (!isSilhouette) ctx.stroke();
  if (!isSilhouette) {
    ctx.lineCap = 'round';
    ctx.lineWidth = Math.max(1.35, armWidth * 0.065);
    for (const offset of [-0.2, 0, 0.2]) {
      ctx.beginPath();
      ctx.moveTo(gripX - armWidth * 0.12, offset * armWidth);
      ctx.quadraticCurveTo(gripX + armWidth * 0.12, offset * armWidth - armWidth * 0.04, gripX + armWidth * 0.22, offset * armWidth + armWidth * 0.015);
      ctx.stroke();
    }
    // Thumb crosses the parcel edge, making the ownership contact legible.
    ctx.lineWidth = Math.max(2, armWidth * 0.13);
    ctx.beginPath();
    ctx.moveTo(gripX - armWidth * 0.12, -armWidth * 0.28);
    ctx.quadraticCurveTo(gripX + armWidth * 0.2, -armWidth * 0.46, gripX + armWidth * 0.34, -armWidth * 0.18);
    ctx.stroke();
  }
  ctx.restore();
}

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
  const isMoving = cfg.pose === 'walk' || cfg.pose === 'run';
  const walkSwing = isMoving ? Math.sin(sec * (cfg.pose === 'run' ? 10 : 6.5)) : 0;
  const blinkPhase = sec % 3.8;
  const isBlinking = blinkPhase > 3.62 && blinkPhase < 3.74;
  const fallbackIdentitySeed = Array.from(cfg.characterId ?? '').reduce((hash, character) => ((hash * 31) + character.charCodeAt(0)) >>> 0, 0);
  const identitySeed = Math.abs(Math.trunc(cfg.identitySeed ?? fallbackIdentitySeed));
  const resolvedBodyType = cfg.bodyType ?? (identitySeed % 3 === 0 ? 'slim' : identitySeed % 3 === 1 ? 'average' : 'broad');
  const resolvedHairStyle = cfg.hairStyle ?? (identitySeed % 4 === 0 ? 'curly' : identitySeed % 4 === 1 ? 'short' : identitySeed % 4 === 2 ? 'long' : 'headwrap');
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
    ctx.restore();

    if (cfg.badgeLabel) {
      drawCharacterBadge(ctx, width, height, cfg.badgeLabel, accent);
    }
    return;
  }

  // Minimalist editorial stick/capsule character (inspired by refs ...7295 & ...7296)
  if (cfg.style === 'minimal-editorial') {
    const headR = Math.min(width, height) * 0.13;
    const headY = height * 0.22 + breathe;
    const neckY = headY + headR + 4;
    const hipY = height * 0.62 + breathe * 0.5;
    const footY = height * 0.88;

    // Grounded contact shadow ellipse under character feet
    ctx.save();
    ctx.fillStyle = 'rgba(15, 23, 42, 0.22)';
    ctx.beginPath();
    ctx.ellipse(cx, footY + height * 0.022, width * 0.26, height * 0.032, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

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
    ctx.restore();
    if (cfg.badgeLabel) drawCharacterBadge(ctx, width, height, cfg.badgeLabel, accent);
    return;
  }

  // Playful 2D Cartoon OR Documentary Silhouette full-body character
  const isSilhouette = cfg.style === 'documentary-silhouette';
  const headR = Math.min(width, height) * 0.155;
  const headY = height * 0.24 + breathe;
  const torsoTop = headY + headR * 0.88;
  const torsoH = height * 0.34;
  const bodyWidth = resolvedBodyType === 'slim' ? 0.82 : resolvedBodyType === 'broad' ? 1.2 : 1;
  const torsoW = width * 0.36 * bodyWidth;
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

  // Legs: seated characters use a distinct bent-leg silhouette rather than a standing fallback.
  ctx.fillStyle = isSilhouette ? '#0f172a' : secondary;
  ctx.strokeStyle = outline;
  ctx.lineWidth = strokeW;
  const legW = torsoW * 0.34;
  if (cfg.pose === 'sit') {
    for (const dir of [-1, 1]) {
      ctx.save();
      ctx.translate(cx + dir * torsoW * 0.18, legTop + legH * 0.08);
      ctx.beginPath();
      ctx.roundRect(dir < 0 ? -legW * 0.25 : -legW * 0.75, 0, legW * 1.55, legH * 0.34, legW * 0.4);
      ctx.fill();
      if (!isSilhouette) ctx.stroke();
      ctx.beginPath();
      ctx.roundRect(dir < 0 ? legW * 0.85 : -legW * 0.25, legH * 0.25, legW * 0.34, legH * 0.68, legW * 0.4);
      ctx.fill();
      if (!isSilhouette) ctx.stroke();
      ctx.restore();
    }
  } else for (const dir of [-1, 1]) {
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

  // Wardrobe details are explicit design tokens, not inferred from a character's role.
  if (!isSilhouette) {
    if (cfg.wardrobe === 'lab-coat') {
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath(); ctx.moveTo(cx - torsoW * 0.42, torsoTop + 2); ctx.lineTo(cx - torsoW * 0.12, torsoTop + 8); ctx.lineTo(cx, torsoTop + torsoH * 0.92); ctx.lineTo(cx - torsoW * 0.34, torsoTop + torsoH * 0.88); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(cx + torsoW * 0.42, torsoTop + 2); ctx.lineTo(cx + torsoW * 0.12, torsoTop + 8); ctx.lineTo(cx, torsoTop + torsoH * 0.92); ctx.lineTo(cx + torsoW * 0.34, torsoTop + torsoH * 0.88); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#cbd5e1'; ctx.lineWidth = 1.5; ctx.stroke();
    } else if (cfg.wardrobe === 'professional' || cfg.wardrobe === 'uniform' || cfg.wardrobe === 'traditional') {
      ctx.fillStyle = cfg.wardrobe === 'traditional' ? accent : secondary;
      ctx.beginPath(); ctx.moveTo(cx - torsoW * 0.16, torsoTop + 2); ctx.lineTo(cx, torsoTop + torsoH * 0.28); ctx.lineTo(cx + torsoW * 0.16, torsoTop + 2); ctx.closePath(); ctx.fill();
      ctx.fillStyle = accent; ctx.fillRect(cx - torsoW * 0.035, torsoTop + torsoH * 0.28, torsoW * 0.07, torsoH * 0.55);
    } else if (cfg.wardrobe === 'workwear') {
      ctx.fillStyle = accent; ctx.fillRect(cx - torsoW * 0.43, torsoTop + torsoH * 0.32, torsoW * 0.86, torsoH * 0.12);
      ctx.fillStyle = '#f8fafc'; ctx.fillRect(cx - torsoW * 0.32, torsoTop + torsoH * 0.35, torsoW * 0.12, torsoH * 0.06);
    } else {
      ctx.fillStyle = accent; ctx.fillRect(cx - torsoW * 0.08, torsoTop + 6, torsoW * 0.16, torsoH - 12);
    }
  }

  // Arms
  const armW = torsoW * 0.26;
  const isPairedInteraction = Boolean(cfg.interactionGroupId && cfg.interactionRole);
  const armLen = isPairedInteraction ? Math.min(torsoH * 0.88, torsoW * 1.5) : torsoH * 0.88;
  const choreography = isPairedInteraction
    ? evaluatePairedCharacterChoreography(cfg.interactionRole!, localTimeMs, { width, height })
    : evaluateCharacterChoreography(cfg.pose, localTimeMs);
  const resolvedArmAngles = resolveCharacterArmAngles(cfg.pose, choreography, walkSwing);
  const leftArmAngle = resolvedArmAngles.leftArmAngle;
  const rightArmAngle = cfg.pose === 'point' || cfg.pose === 'present'
    ? resolvedArmAngles.rightArmAngle + Math.sin(sec * 3) * 0.08
    : resolvedArmAngles.rightArmAngle;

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
  if (resolvedHairStyle === 'bald') {
    // No hair shape; retain the stable head silhouette.
  } else if (resolvedHairStyle === 'headwrap') {
    ctx.beginPath(); ctx.ellipse(cx, headY - headR * 0.35, headR * 1.08, headR * 0.42, 0, Math.PI, Math.PI * 2); ctx.fill();
    ctx.fillRect(cx - headR * 1.05, headY - headR * 0.28, headR * 2.1, headR * 0.18);
  } else if (resolvedHairStyle === 'long') {
    ctx.beginPath(); ctx.arc(cx, headY - headR * 0.16, headR * 1.03, Math.PI * 1.02, Math.PI * 1.98); ctx.lineTo(cx + headR * 0.92, headY + headR * 1.2); ctx.lineTo(cx - headR * 0.92, headY + headR * 1.2); ctx.closePath(); ctx.fill();
  } else {
    ctx.beginPath(); ctx.arc(cx, headY - headR * 0.16, headR * 1.03, Math.PI * 1.02, Math.PI * 1.98); ctx.closePath(); ctx.fill();
    if (resolvedHairStyle === 'curly') {
      for (let i = -2; i <= 2; i += 1) { ctx.beginPath(); ctx.arc(cx + i * headR * 0.38, headY - headR * 0.78 - (i % 2 === 0 ? 0 : headR * 0.08), headR * 0.34, 0, Math.PI * 2); ctx.fill(); }
    }
  }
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

  const propSize = width * 0.24;
  let propAnchorX = cx + torsoW * choreography.propX;
  let propAnchorY = torsoTop + torsoH * choreography.propY;
  let inspectHandAnchor: { x: number; y: number } | null = null;
  let heldPropGripAnchor: { x: number; y: number } | null = null;
  let propRotation = choreography.propRotation;
  if (cfg.prop === 'clipboard' || cfg.prop === 'phone') {
    // Clipboard and phone props are hand-held objects, not decorative
    // callouts. Align their grip point to the animated right-hand endpoint.
    const handX = cx + torsoW * 0.46 - Math.sin(rightArmAngle) * armLen;
    const handY = torsoTop + torsoH * 0.18 + Math.cos(rightArmAngle) * armLen;
    const heldAnchor = resolveHeldPropAnchor({
      prop: cfg.prop,
      handX,
      handY,
      size: propSize,
      rotation: propRotation,
    });
    propAnchorX = heldAnchor.anchor.x;
    propAnchorY = heldAnchor.anchor.y;
    heldPropGripAnchor = heldAnchor.gripOffset;
  }
  if (cfg.pose === 'inspect' && cfg.prop === 'magnifier') {
    propRotation = resolveInspectMagnifierRotation(choreography.propRotation, cfg.facing);
    // The magnifier's handle ends at (+0.68s, +0.56s). Place that grip point
    // directly under the analyst's animated right hand, not at a torso-relative
    // decorative offset. This keeps the prop attached through reach and recovery.
    const handX = cx + torsoW * 0.46 - Math.sin(rightArmAngle) * armLen;
    const handY = torsoTop + torsoH * 0.18 + Math.cos(rightArmAngle) * armLen;
    inspectHandAnchor = { x: handX, y: handY };
    const anchor = resolveInspectMagnifierAnchor({
      handX,
      handY,
      size: propSize,
      rotation: propRotation,
    });
    propAnchorX = anchor.x;
    propAnchorY = anchor.y;
  }
  if (isPairedInteraction && choreography.propVisible !== false) {
    drawPairedPropWithGrip(ctx, () => drawCharacterProp(ctx, cfg.prop, 0, 0, propSize, accent), {
      propSize,
      armWidth: armW,
      skin,
      outline,
      isSilhouette,
      anchorX: propAnchorX,
      anchorY: propAnchorY,
      rotation: propRotation,
    });
  } else {
    ctx.save();
    ctx.translate(propAnchorX, propAnchorY);
    ctx.rotate(propRotation);
    if (choreography.propVisible !== false) drawCharacterProp(ctx, cfg.prop, 0, 0, propSize, accent);
    ctx.restore();
  }

  // The prop is rendered after the arm so its handle meets the palm. Draw a
  // deliberate grasp over the handle: a palm pad, curled finger creases and a
  // crossing thumb. A generic circular hand made the tool look attached to the
  // forearm even when the handle endpoint was mathematically correct.
  if (heldPropGripAnchor) {
    ctx.save();
    ctx.translate(propAnchorX, propAnchorY);
    ctx.rotate(propRotation);
    ctx.translate(heldPropGripAnchor.x, heldPropGripAnchor.y);
    ctx.fillStyle = skin;
    ctx.strokeStyle = outline;
    ctx.lineWidth = Math.max(1.5, armW * 0.075);
    ctx.beginPath();
    ctx.ellipse(0, 0, armW * 0.5, armW * 0.48, 0, 0, Math.PI * 2);
    ctx.fill();
    if (!isSilhouette) ctx.stroke();
    if (!isSilhouette) {
      ctx.lineCap = 'round';
      ctx.lineWidth = Math.max(1.35, armW * 0.065);
      for (const offset of [-0.2, 0, 0.2]) {
        ctx.beginPath();
        ctx.moveTo(armW * 0.04, offset * armW);
        ctx.quadraticCurveTo(armW * 0.28, offset * armW - armW * 0.035, armW * 0.38, offset * armW + armW * 0.015);
        ctx.stroke();
      }
      ctx.lineWidth = Math.max(2, armW * 0.13);
      ctx.beginPath();
      ctx.moveTo(-armW * 0.3, -armW * 0.16);
      ctx.quadraticCurveTo(-armW * 0.02, -armW * 0.42, armW * 0.22, -armW * 0.2);
      ctx.stroke();
    }
    ctx.restore();
  }

  if (inspectHandAnchor) {
    ctx.save();
    const gripAngle = propRotation + Math.atan2(0.30, 0.28);
    ctx.translate(inspectHandAnchor.x, inspectHandAnchor.y);
    ctx.rotate(gripAngle);
    ctx.fillStyle = skin;
    ctx.strokeStyle = outline;
    ctx.lineWidth = Math.max(1.5, armW * 0.075);
    ctx.beginPath();
    ctx.ellipse(0, 0, armW * 0.58, armW * 0.48, 0, 0, Math.PI * 2);
    ctx.fill();
    if (!isSilhouette) ctx.stroke();

    if (!isSilhouette) {
      // Three short curved creases make the fingers visibly curl around the grip.
      ctx.lineCap = 'round';
      ctx.lineWidth = Math.max(1.35, armW * 0.065);
      for (const offset of [-0.22, 0, 0.22]) {
        ctx.beginPath();
        ctx.moveTo(armW * 0.08, offset * armW);
        ctx.quadraticCurveTo(armW * 0.34, offset * armW - armW * 0.035, armW * 0.42, offset * armW + armW * 0.015);
        ctx.stroke();
      }
      // Thumb crosses the handle at the palm instead of leaving a bare endpoint.
      ctx.lineWidth = Math.max(2, armW * 0.13);
      ctx.beginPath();
      ctx.moveTo(-armW * 0.3, -armW * 0.16);
      ctx.quadraticCurveTo(-armW * 0.02, -armW * 0.42, armW * 0.22, -armW * 0.2);
      ctx.stroke();
    }
    ctx.restore();
  }
  ctx.restore();

  if (cfg.badgeLabel) {
    drawCharacterBadge(ctx, width, height, cfg.badgeLabel, accent);
  }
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
  const eyeR = Math.max(2, r * (expression === 'focused' || expression === 'determined' ? 0.075 : 0.1));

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
  if (expression === 'concerned' || expression === 'sad' || expression === 'confused') {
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
  if (expression === 'happy' || expression === 'relieved' || expression === 'confident') {
    ctx.arc(cx, mouthY - r * 0.08, r * 0.24, 0.15 * Math.PI, 0.85 * Math.PI);
  } else if (expression === 'concerned' || expression === 'sad') {
    ctx.arc(cx, mouthY + r * 0.16, r * 0.22, 1.15 * Math.PI, 1.85 * Math.PI);
  } else if (expression === 'surprised' || expression === 'confused') {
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
    // Keep the lens and handle visually legible at character-scale exports.
    // The handle terminates at (+0.68s, +0.56s), the exact point aligned to
    // the analyst's palm by resolveInspectMagnifierAnchor.
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = accent;
    ctx.lineWidth = Math.max(4, size * 0.085);
    ctx.beginPath();
    ctx.arc(0, -size * 0.12, size * 0.34, 0, Math.PI * 2);
    ctx.stroke();

    // A subtle inner rim gives the lens a glass-like read without introducing
    // a fill that could obscure the character or the inspection subject.
    ctx.lineWidth = Math.max(1.5, size * 0.025);
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.5)';
    ctx.beginPath();
    ctx.arc(0, -size * 0.12, size * 0.285, 0, Math.PI * 2);
    ctx.stroke();

    // Outline the full stem in dark ink first so it remains distinct from the
    // analyst's forearm at small export sizes, then lay the warm metal core over it.
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = Math.max(7, size * 0.17);
    ctx.beginPath();
    ctx.moveTo(size * 0.18, size * 0.08);
    ctx.lineTo(size * 0.68, size * 0.56);
    ctx.stroke();

    ctx.strokeStyle = accent;
    ctx.lineWidth = Math.max(4, size * 0.095);
    ctx.beginPath();
    ctx.moveTo(size * 0.18, size * 0.08);
    ctx.lineTo(size * 0.68, size * 0.56);
    ctx.stroke();

    // A short ferrule makes the transition into the palm read as a tool grip.
    ctx.strokeStyle = '#fef3c7';
    ctx.lineWidth = Math.max(5, size * 0.12);
    ctx.beginPath();
    ctx.moveTo(size * 0.57, size * 0.455);
    ctx.lineTo(size * 0.72, size * 0.595);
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
  const badgeFont = Math.max(16, Math.min(22, Math.round(width * 0.095)));
  const bh = Math.max(32, badgeFont + 14);
  ctx.font = `800 ${badgeFont}px "IBM Plex Mono", monospace`;
  const textW = ctx.measureText(label.toUpperCase()).width;
  const bw = Math.min(width * 0.96, Math.max(96, textW + 24));
  const bx = (width - bw) / 2;
  const by = height - bh - 4;
  ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
  ctx.beginPath();
  ctx.roundRect(bx, by, bw, bh, 8);
  ctx.fill();
  ctx.strokeStyle = accent;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#f8fafc';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label.toUpperCase(), width / 2, by + bh / 2, bw - 14);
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
  const s = Math.max(1.35, Math.min(2.0, Math.min(width / 540, height / 310) * 1.45));
  const pad = Math.round(18 * Math.min(1.4, s));
  const titleFont = Math.max(24, Math.round(18 * s));
  const subFont = Math.max(17, Math.round(12.5 * s));
  const headerH = cfg.title ? Math.round(titleFont + (cfg.subtitle ? subFont + 28 : 22)) : 14;
  const boxX = pad;
  const boxY = headerH;
  const boxW = Math.max(40, width - pad * 2);
  const boxH = Math.max(40, height - headerH - pad);

  ctx.save();
  // Outer housing frame with subtle bevel highlight
  ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.5)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  const radius = cfg.frameStyle === 'vessel-hull' ? 28 : cfg.frameStyle === 'device-shell' ? 20 : 14;
  ctx.roundRect(0, 0, width, height, radius);
  ctx.fill();
  ctx.stroke();

  if (cfg.title) {
    ctx.fillStyle = '#f8fafc';
    ctx.font = `800 ${titleFont}px "Plus Jakarta Sans", system-ui, sans-serif`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(cfg.title, pad, 14, width - pad * 2);
    if (cfg.subtitle) {
      ctx.fillStyle = '#94a3b8';
      ctx.font = `700 ${subFont}px "IBM Plex Mono", monospace`;
      ctx.fillText(cfg.subtitle.toUpperCase(), pad, 18 + titleFont, width - pad * 2);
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
  const totalRatio = strata.reduce((sum, item) => sum + Math.max(0.05, item.ratio), 0);
  const horizontal = cfg.orientation !== 'vertical';
  const stratumLabelFont = Math.max(20, Math.round(15 * s));
  const stratumSubFont = Math.max(16, Math.round(12 * s));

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

    // Subtle top depth sheen on each stratum
    const sheen = ctx.createLinearGradient(sx, sy, sx, sy + sh);
    sheen.addColorStop(0, 'rgba(255, 255, 255, 0.14)');
    sheen.addColorStop(0.45, 'rgba(255, 255, 255, 0)');
    sheen.addColorStop(1, 'rgba(2, 6, 23, 0.24)');
    ctx.fillStyle = sheen;
    ctx.fillRect(sx, sy, sw, sh);

    // Procedural texture per stratum pattern
    ctx.save();
    ctx.globalAlpha = 0.22;
    if (stratum.pattern === 'grid' || stratum.pattern === 'circuit') {
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 1.25;
      for (let gx = sx + 22; gx < sx + sw; gx += 26) {
        ctx.beginPath();
        ctx.moveTo(gx, sy);
        ctx.lineTo(gx, sy + sh);
        ctx.stroke();
      }
      for (let gy = sy + 20; gy < sy + sh; gy += 26) {
        ctx.beginPath();
        ctx.moveTo(sx, gy);
        ctx.lineTo(sx + sw, gy);
        ctx.stroke();
      }
    } else if (stratum.pattern === 'rock') {
      ctx.fillStyle = '#0f172a';
      for (let i = 0; i < 18; i += 1) {
        const rx = sx + ((i * 53) % Math.max(10, Math.floor(sw)));
        const ry = sy + ((i * 29) % Math.max(8, Math.floor(sh)));
        ctx.fillRect(rx, ry, 12, 5);
      }
    } else if (stratum.pattern === 'water') {
      ctx.strokeStyle = '#bae6fd';
      ctx.lineWidth = 2.5;
      const waveOff = (localTimeMs / 1000) * 32;
      ctx.beginPath();
      for (let wx = sx; wx <= sx + sw; wx += 12) {
        const wy = sy + sh * 0.38 + Math.sin((wx + waveOff) * 0.05) * 5;
        if (wx === sx) ctx.moveTo(wx, wy);
        else ctx.lineTo(wx, wy);
      }
      ctx.stroke();
    }
    ctx.restore();

    // Highlight active stratum border
    if (cfg.highlightIndex === idx) {
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 3.5;
      ctx.strokeRect(sx + 2, sy + 2, sw - 4, sh - 4);
    } else {
      ctx.strokeStyle = 'rgba(255,255,255,0.2)';
      ctx.lineWidth = 1.25;
      ctx.strokeRect(sx, sy, sw, sh);
    }

    // High-contrast stratum label with subtle drop shadow for crisp legibility
    const maxTextW = Math.max(60, sw * (cfg.callouts?.length ? 0.56 : 0.92) - 20);
    ctx.save();
    ctx.shadowColor = 'rgba(2, 6, 23, 0.78)';
    ctx.shadowBlur = 6;
    ctx.shadowOffsetY = 2;
    ctx.fillStyle = '#ffffff';
    ctx.font = `800 ${stratumLabelFont}px "IBM Plex Mono", monospace`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    const hasSub = Boolean(stratum.sublabel && sh >= stratumLabelFont + stratumSubFont + 24);
    const labelY = hasSub ? sy + Math.min(sh * 0.36, stratumLabelFont + 10) : sy + Math.min(sh / 2, stratumLabelFont + 12);
    ctx.fillText(stratum.label, sx + 16, labelY, maxTextW);
    if (hasSub && stratum.sublabel) {
      ctx.fillStyle = 'rgba(248, 250, 252, 0.92)';
      ctx.font = `600 ${stratumSubFont}px "Plus Jakarta Sans", system-ui, sans-serif`;
      ctx.fillText(stratum.sublabel, sx + 16, labelY + stratumLabelFont * 0.95 + 4, maxTextW);
    }
    ctx.restore();
  });

  // Optional rising/falling fluid level animation (e.g., stormwater tank)
  if (typeof cfg.fluidLevel === 'number' && cfg.fluidLevel > 0) {
    const level = Math.max(0, Math.min(1, cfg.fluidLevel * revealProgress));
    const fh = boxH * level;
    const fy = boxY + boxH - fh;
    ctx.fillStyle = cfg.fluidColor || 'rgba(56, 189, 248, 0.44)';
    ctx.fillRect(boxX, fy, boxW, fh);
    ctx.strokeStyle = '#bae6fd';
    ctx.lineWidth = 2.5;
    const phase = (localTimeMs / 1000) * 3.2;
    ctx.beginPath();
    for (let x = boxX; x <= boxX + boxW; x += 10) {
      const y = fy + Math.sin(x * 0.04 + phase) * 3.5;
      if (x === boxX) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  ctx.restore();

  // Precision callout tags (large broadcast-readable pills, word-safe, non-truncating)
  if (cfg.callouts?.length) {
    const baseCalloutFont = Math.max(17, Math.round(13.5 * s));
    const pillH = Math.max(36, baseCalloutFont + 16);
    for (const c of cfg.callouts) {
      const cy = boxY + Math.max(0.12, Math.min(0.88, c.yRatio)) * boxH;
      const isRight = c.side !== 'left';
      const anchorX = isRight ? boxX + boxW - 14 : boxX + 14;
      const cleanLabel = c.label.trim();
      const tagText = c.value ? `${cleanLabel} · ${c.value}` : cleanLabel;
      let fontSize = baseCalloutFont;
      ctx.font = `700 ${fontSize}px "IBM Plex Mono", monospace`;
      const maxPillW = boxW * 0.44;
      let measured = ctx.measureText(tagText).width;
      if (measured + 28 > maxPillW) {
        fontSize = Math.max(15, Math.round(baseCalloutFont * 0.86));
        ctx.font = `700 ${fontSize}px "IBM Plex Mono", monospace`;
        measured = ctx.measureText(tagText).width;
      }
      const pillW = Math.min(maxPillW, Math.max(110, measured + 28));
      const px = isRight ? anchorX - pillW : anchorX;
      ctx.fillStyle = 'rgba(2, 6, 23, 0.92)';
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.82)';
      ctx.lineWidth = 1.75;
      ctx.beginPath();
      ctx.roundRect(px, cy - pillH / 2, pillW, pillH, 8);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#f8fafc';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(tagText, px + pillW / 2, cy, pillW - 18);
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

  const gs = Math.max(1.3, Math.min(1.9, Math.min(width / 260, height / 170) * 1.3));
  const labelFont = Math.max(17, Math.round(13 * gs));
  const valueFont = Math.max(24, Math.round(20 * gs));

  ctx.save();
  ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.42)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(0, 0, width, height, 14);
  ctx.fill();
  ctx.stroke();

  if (cfg.variant === 'dial') {
    const cx = width / 2;
    const cy = height * 0.58;
    const r = Math.min(width, height) * 0.34;
    const startA = Math.PI * 0.78;
    const endA = Math.PI * 2.22;
    ctx.strokeStyle = cfg.trackColor || 'rgba(148, 163, 184, 0.25)';
    ctx.lineWidth = Math.max(10, Math.round(r * 0.16));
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
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(activeA) * (r * 0.76), cy + Math.sin(activeA) * (r * 0.76));
    ctx.stroke();
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.arc(cx, cy, 6, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#f8fafc';
    ctx.font = `900 ${valueFont}px "IBM Plex Mono", monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${Math.round(current)}${cfg.unit ?? ''}`, cx, cy + r * 0.62, width - 24);
    ctx.fillStyle = '#cbd5e1';
    ctx.font = `800 ${labelFont}px "IBM Plex Mono", monospace`;
    ctx.fillText(cfg.label.toUpperCase(), cx, Math.max(20, labelFont * 1.05), width - 24);
  } else if (cfg.variant === 'depth-ruler') {
    const topY = Math.max(42, labelFont * 2.1);
    const botY = height - 22;
    const spanH = Math.max(24, botY - topY);
    ctx.fillStyle = '#cbd5e1';
    ctx.font = `800 ${labelFont}px "IBM Plex Mono", monospace`;
    ctx.textAlign = 'center';
    ctx.fillText(cfg.label.toUpperCase(), width / 2, Math.max(20, labelFont * 1.05), width - 20);

    ctx.strokeStyle = 'rgba(148, 163, 184, 0.5)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(width * 0.32, topY);
    ctx.lineTo(width * 0.32, botY);
    ctx.stroke();

    const tickFont = Math.max(15, Math.round(11.5 * gs));
    for (let i = 0; i <= 5; i += 1) {
      const ty = topY + (i / 5) * spanH;
      const val = Math.round(min + (i / 5) * (max - min));
      ctx.beginPath();
      ctx.moveTo(width * 0.22, ty);
      ctx.lineTo(width * 0.40, ty);
      ctx.stroke();
      ctx.fillStyle = '#e2e8f0';
      ctx.font = `700 ${tickFont}px "IBM Plex Mono", monospace`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(`${val}${cfg.unit ?? 'm'}`, width * 0.46, ty, width * 0.48);
    }

    const markerY = topY + norm * spanH;
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.moveTo(width * 0.12, markerY - 8);
    ctx.lineTo(width * 0.30, markerY);
    ctx.lineTo(width * 0.12, markerY + 8);
    ctx.closePath();
    ctx.fill();
  } else if (cfg.variant === 'resource-bar') {
    const barLabelFont = Math.max(17, Math.min(24, Math.round(height * 0.24)));
    ctx.fillStyle = '#f8fafc';
    ctx.font = `800 ${barLabelFont}px "IBM Plex Mono", monospace`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(cfg.label.toUpperCase(), 18, height * 0.30, width * 0.68);
    ctx.textAlign = 'right';
    ctx.fillStyle = norm < 0.25 ? danger : accent;
    ctx.fillText(`${Math.round(current)}${cfg.unit ?? '%'}`, width - 18, height * 0.30);

    const barX = 18;
    const barY = height * 0.56;
    const barW = Math.max(24, width - 36);
    const barH = Math.max(14, height * 0.26);
    ctx.fillStyle = 'rgba(148, 163, 184, 0.22)';
    ctx.beginPath();
    ctx.roundRect(barX, barY, barW, barH, barH / 2);
    ctx.fill();
    ctx.fillStyle = norm < 0.25 ? danger : accent;
    ctx.beginPath();
    ctx.roundRect(barX, barY, Math.max(10, barW * norm), barH, barH / 2);
    ctx.fill();
  } else if (cfg.variant === 'flip-calendar') {
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.roundRect(0, 0, width, height * 0.32, [14, 14, 0, 0]);
    ctx.fill();
    ctx.fillStyle = '#0f172a';
    ctx.font = `800 ${Math.max(18, labelFont)}px "IBM Plex Mono", monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(cfg.label.toUpperCase(), width / 2, height * 0.16, width - 20);
    ctx.fillStyle = '#f8fafc';
    ctx.font = `900 ${Math.round(height * 0.42)}px "IBM Plex Mono", monospace`;
    ctx.fillText(`${Math.round(current)}`, width / 2, height * 0.67);
    ctx.strokeStyle = 'rgba(255,255,255,0.16)';
    ctx.beginPath();
    ctx.moveTo(10, height * 0.66);
    ctx.lineTo(width - 10, height * 0.66);
    ctx.stroke();
  } else {
    // Checklist card (✗ / ✓) with clear broadcast-readable typography
    const headFont = Math.max(19, labelFont);
    const itemFont = Math.max(18, Math.min(24, Math.round(headFont * 0.95)));
    ctx.fillStyle = '#f8fafc';
    ctx.font = `800 ${headFont}px "IBM Plex Mono", monospace`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(cfg.label.toUpperCase(), 18, 16, width - 36);
    const items = cfg.checklistItems ?? [];
    const visibleCount = Math.max(1, Math.ceil(items.length * Math.max(0.25, revealProgress)));
    const startY = Math.max(54, headFont + 32);
    const availH = Math.max(40, height - startY - 16);
    const rowStep = Math.max(itemFont + 16, Math.min(46, Math.floor(availH / Math.max(1, items.length))));
    items.slice(0, visibleCount).forEach((item, idx) => {
      const iy = startY + idx * rowStep + itemFont * 0.45;
      if (iy > height - 14) return;
      const badgeColor = item.status === 'done' ? '#10b981' : item.status === 'fail' ? danger : '#64748b';
      ctx.fillStyle = badgeColor;
      ctx.beginPath();
      ctx.arc(28, iy, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = '900 14px "IBM Plex Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(item.status === 'done' ? '✓' : item.status === 'fail' ? '✕' : '•', 28, iy + 0.5);
      ctx.fillStyle = '#f1f5f9';
      ctx.font = `700 ${itemFont}px "Plus Jakarta Sans", system-ui, sans-serif`;
      ctx.textAlign = 'left';
      ctx.fillText(item.text, 48, iy, width - 64);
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
  const measFont = Math.max(24, Math.min(36, Math.round(Math.min(width, height) * 0.28)));
  const subFont = Math.max(16, Math.min(22, Math.round(measFont * 0.65)));
  ctx.save();
  ctx.strokeStyle = cfg.color || '#f8fafc';
  ctx.fillStyle = cfg.color || '#f8fafc';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';

  if (cfg.orientation === 'horizontal') {
    const cy = height * 0.56;
    const span = (width - 20) * prog;
    const startX = (width - span) / 2;
    const endX = startX + span;
    ctx.beginPath();
    ctx.moveTo(startX, cy);
    ctx.lineTo(endX, cy);
    ctx.moveTo(startX, cy - 14);
    ctx.lineTo(startX, cy + 14);
    ctx.moveTo(endX, cy - 14);
    ctx.lineTo(endX, cy + 14);
    ctx.stroke();

    const ticks = cfg.tickCount ?? 6;
    ctx.lineWidth = 1.5;
    for (let i = 1; i < ticks; i += 1) {
      const tx = startX + (span * i) / ticks;
      ctx.beginPath();
      ctx.moveTo(tx, cy - 6);
      ctx.lineTo(tx, cy + 6);
      ctx.stroke();
    }

    ctx.font = `800 ${measFont}px "IBM Plex Mono", monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.fillText(cfg.measurement, width / 2, cy - 12, width - 20);
    if (cfg.label) {
      ctx.font = `700 ${subFont}px "IBM Plex Mono", monospace`;
      ctx.textBaseline = 'top';
      ctx.fillText(cfg.label.toUpperCase(), width / 2, cy + 14, width - 20);
    }
  } else {
    const cx = width * 0.34;
    const span = (height - 20) * prog;
    const startY = (height - span) / 2;
    const endY = startY + span;
    ctx.beginPath();
    ctx.moveTo(cx, startY);
    ctx.lineTo(cx, endY);
    ctx.moveTo(cx - 14, startY);
    ctx.lineTo(cx + 14, startY);
    ctx.moveTo(cx - 14, endY);
    ctx.lineTo(cx + 14, endY);
    ctx.stroke();

    ctx.font = `800 ${measFont}px "IBM Plex Mono", monospace`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(cfg.measurement, cx + 18, height / 2 - (cfg.label ? subFont * 0.65 : 0), width - cx - 24);
    if (cfg.label) {
      ctx.font = `700 ${subFont}px "IBM Plex Mono", monospace`;
      ctx.fillText(cfg.label.toUpperCase(), cx + 18, height / 2 + measFont * 0.55, width - cx - 24);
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
  const flicker = cfg.flicker ? 0.9 + 0.1 * Math.sin((localTimeMs / 1000) * 14) : 1;
  // Clamp intensity so atmospheric volumetric light never obscures foreground legibility
  const alpha = Math.max(0.05, Math.min(0.28, cfg.intensity * 0.45 * flicker));
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.globalCompositeOperation = 'screen';

  if (cfg.variant === 'radial-glow') {
    const r = Math.min(width, height) * 0.52;
    const grad = ctx.createRadialGradient(width / 2, height / 2, 2, width / 2, height / 2, r);
    grad.addColorStop(0, cfg.color);
    grad.addColorStop(0.55, 'rgba(56, 189, 248, 0.16)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
  } else if (cfg.variant === 'vertical-shaft') {
    // Soft feathered overhead volumetric spotlight (no hard trapezoid edges)
    ctx.save();
    ctx.translate(width * 0.5, 0);
    ctx.scale(1, Math.max(1, height / Math.max(1, width * 0.72)));
    const r = width * 0.52;
    const grad = ctx.createRadialGradient(0, 0, r * 0.04, 0, r * 0.25, r);
    grad.addColorStop(0, cfg.color);
    grad.addColorStop(0.45, cfg.color);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, r * 0.25, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  } else {
    // Soft directional beam originating from left-center with feathered vertical falloff
    ctx.save();
    ctx.translate(0, height * 0.5);
    ctx.scale(1, Math.max(0.45, height / Math.max(1, width)));
    const r = width * 0.92;
    const grad = ctx.createRadialGradient(0, 0, 4, width * 0.22, 0, r);
    grad.addColorStop(0, cfg.color);
    grad.addColorStop(0.5, cfg.color);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(width * 0.22, 0, r, -Math.PI * 0.35, Math.PI * 0.35);
    ctx.lineTo(0, 0);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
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

/**
 * Multi-plane procedural Cinematic Environment / Scenery renderer.
 * Renders grounded visual worlds (archival desk, city skyline, coastal horizon, clinical lab,
 * parliamentary chamber, mountain valley, night storm, microscopic field, orbital space, etc.)
 * with atmospheric lighting, silhouettes, volumetric light shafts, and gentle live motion.
 */
export function drawEnvironmentLayer(
  ctx: CanvasRenderingContext2D,
  cfg: MotionEnvironmentConfig,
  width: number,
  height: number,
  localTimeMs: number,
): void {
  const sec = localTimeMs / 1000;
  const horizonY = height * (cfg.horizonRatio ?? 0.62);
  const sky = cfg.skyColor || (cfg.timeOfDay === 'day' ? '#bae6fd' : cfg.timeOfDay === 'archival' ? '#e7dcc8' : cfg.timeOfDay === 'clinical' ? '#f1f5f9' : '#0f172a');
  const mid = cfg.midColor || (cfg.timeOfDay === 'day' ? '#334155' : cfg.timeOfDay === 'archival' ? '#a89a82' : '#1e293b');
  const ground = cfg.groundColor || (cfg.timeOfDay === 'archival' ? '#c9baa0' : cfg.timeOfDay === 'clinical' ? '#e2e8f0' : '#090d16');
  const accent = cfg.accentColor || '#f59e0b';
  const motion = cfg.ambientMotion ?? 0.5;
  const drift = Math.sin(sec * 0.45) * 14 * motion;
  const plane = cfg.depthPlane ?? 'full';
  const drawsBackdrop = plane === 'full' || plane === 'far';
  const drawsSet = plane === 'full' || plane === 'mid';
  const drawsForeground = plane === 'full' || plane === 'fore';

  ctx.save();

  // Far plane: atmosphere and ambient light only. Mid/foreground passes remain
  // transparent so the compositor can parallax each plane independently.
  if (drawsBackdrop) {
    const skyGrad = ctx.createLinearGradient(0, 0, 0, height);
    skyGrad.addColorStop(0, sky);
    skyGrad.addColorStop(Math.min(0.88, Math.max(0.25, cfg.horizonRatio ?? 0.62)), mid);
    skyGrad.addColorStop(1, ground);
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, width, height);

    const glowX = width * (0.28 + Math.sin(sec * 0.18) * 0.04 * motion);
    const glowY = height * 0.24;
    const sunGlow = ctx.createRadialGradient(glowX, glowY, 10, glowX, glowY, Math.max(width, height) * 0.58);
    sunGlow.addColorStop(0, cfg.timeOfDay === 'night' ? 'rgba(56, 189, 248, 0.22)' : 'rgba(251, 191, 36, 0.22)');
    sunGlow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = sunGlow;
    ctx.fillRect(0, 0, width, height);
  }

  // Mid plane: preset architecture, set geometry and contextual surfaces.
  if (drawsSet) switch (cfg.preset) {
    case 'isometric-world': {
      // Deterministic 2.5D city blocks: diamond ground plane, extruded building faces,
      // roof planes and lit windows share the same painter path in preview and export.
      const tile = Math.max(28, Math.min(width, height) * 0.075);
      const centerX = width * 0.5;
      const groundY = height * (cfg.stageBaselineY ?? 0.82);
      ctx.fillStyle = cfg.groundColor || '#172b3a';
      ctx.beginPath();
      ctx.moveTo(centerX, groundY - tile * 1.25);
      ctx.lineTo(width * 0.98, groundY);
      ctx.lineTo(centerX, height * 1.02);
      ctx.lineTo(width * 0.02, groundY);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(148, 197, 214, 0.2)';
      ctx.lineWidth = 1;
      for (let row = -5; row <= 5; row += 1) {
        const y = groundY + row * tile * 0.34;
        ctx.beginPath(); ctx.moveTo(width * 0.05, y); ctx.lineTo(width * 0.95, y); ctx.stroke();
      }
      const blocks = Math.max(5, Math.round(width / 170));
      for (let index = 0; index < blocks; index += 1) {
        const x = width * (0.12 + ((index * 37) % 76) / 100);
        const y = height * (0.2 + ((index * 19) % 37) / 100);
        const bw = tile * (0.65 + (index % 3) * 0.2);
        const bh = height * (0.12 + ((index * 11) % 20) / 100);
        const dx = bw * 0.72;
        ctx.fillStyle = index % 2 ? '#31536a' : '#3b6176';
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + dx, y - dx * 0.5); ctx.lineTo(x + dx, y + bh - dx * 0.5); ctx.lineTo(x, y + bh); ctx.closePath(); ctx.fill();
        ctx.fillStyle = index % 2 ? '#1e3a50' : '#27485e';
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - dx, y - dx * 0.5); ctx.lineTo(x - dx, y + bh - dx * 0.5); ctx.lineTo(x, y + bh); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#6f91a2';
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + dx, y - dx * 0.5); ctx.lineTo(x, y - dx); ctx.lineTo(x - dx, y - dx * 0.5); ctx.closePath(); ctx.fill();
        ctx.fillStyle = accent;
        for (let windowIndex = 0; windowIndex < 3; windowIndex += 1) {
          const wx = x - dx * 0.68;
          const wy = y + bh * (0.24 + windowIndex * 0.22);
          ctx.globalAlpha = 0.5 + 0.12 * Math.sin(sec * 1.8 + index + windowIndex);
          ctx.fillRect(wx, wy, Math.max(3, dx * 0.12), Math.max(4, bh * 0.07));
        }
        ctx.globalAlpha = 1;
      }
      break;
    }

    case 'archival-desk': {
      // Warm corkboard/linen texture + subtle architectural rules + desk surface
      ctx.strokeStyle = 'rgba(120, 95, 65, 0.14)';
      ctx.lineWidth = 1;
      for (let x = 32; x < width; x += 64) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, height);
        ctx.stroke();
      }
      for (let y = 32; y < height; y += 64) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
        ctx.stroke();
      }
      // Subtle desk lamp pool from upper-left
      const lamp = ctx.createRadialGradient(width * 0.18, height * 0.14, 12, width * 0.28, height * 0.32, Math.max(width, height) * 0.65);
      lamp.addColorStop(0, 'rgba(254, 243, 199, 0.34)');
      lamp.addColorStop(1, 'rgba(254, 243, 199, 0)');
      ctx.fillStyle = lamp;
      ctx.fillRect(0, 0, width, height);
      // Lower wooden desk plane edge
      ctx.fillStyle = 'rgba(41, 31, 22, 0.22)';
      ctx.fillRect(0, height * 0.84, width, height * 0.16);
      ctx.fillStyle = 'rgba(245, 158, 11, 0.24)';
      ctx.fillRect(0, height * 0.84, width, 3);
      break;
    }

    case 'city-skyline':
    case 'night-storm': {
      // Far horizon haze & drifting clouds
      ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
      for (let i = 0; i < 4; i += 1) {
        const cx = ((width * (0.15 + i * 0.28) + sec * (8 + i * 3) * motion) % (width + 240)) - 120;
        const cy = height * (0.18 + (i % 2) * 0.12);
        ctx.beginPath();
        ctx.ellipse(cx, cy, width * 0.16, height * 0.05, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      // Distant skyline silhouettes
      const farCount = Math.max(10, Math.round(width / 82));
      ctx.fillStyle = 'rgba(15, 23, 42, 0.55)';
      for (let i = 0; i < farCount; i += 1) {
        const bw = width / farCount + 12;
        const bx = i * (width / farCount) - 6 + drift * 0.35;
        const bh = height * (0.16 + ((i * 47) % 19) * 0.011);
        ctx.fillRect(bx, horizonY - bh, bw, bh + height * 0.12);
      }
      // Midground buildings with warm lit window matrices
      const nearCount = Math.max(8, Math.round(width / 110));
      for (let i = 0; i < nearCount; i += 1) {
        const bw = width / nearCount + 16;
        const bx = i * (width / nearCount) - 8 + drift * 0.7;
        const bh = height * (0.2 + ((i * 73 + 11) % 23) * 0.012);
        const by = horizonY + height * 0.04 - bh;
        ctx.fillStyle = '#0b1220';
        ctx.fillRect(bx, by, bw, bh + height * 0.35);
        // Illuminated windows
        ctx.fillStyle = accent;
        const cols = Math.max(2, Math.floor(bw / 22));
        const rows = Math.max(3, Math.floor(bh / 26));
        for (let r = 0; r < rows; r += 1) {
          for (let c = 0; c < cols; c += 1) {
            if (((i * 13 + r * 7 + c * 5) % 5) === 0) {
              ctx.globalAlpha = 0.48 + 0.18 * Math.sin(sec * 2 + r + c);
              ctx.fillRect(bx + 8 + c * 18, by + 12 + r * 22, 8, 10);
            }
          }
        }
        ctx.globalAlpha = 1;
      }
      // Street reflection ground plane
      ctx.fillStyle = ground;
      ctx.fillRect(0, horizonY + height * 0.1, width, height - horizonY);
      break;
    }

    case 'mountain-valley':
    case 'coastal-horizon': {
      // 3 layered mountain / coastline ridges with atmospheric depth separation
      const ridgeColors = ['rgba(30, 41, 59, 0.42)', 'rgba(15, 23, 42, 0.68)', 'rgba(9, 13, 22, 0.88)'];
      ridgeColors.forEach((col, layerIdx) => {
        ctx.fillStyle = col;
        ctx.beginPath();
        const baseY = horizonY + layerIdx * (height * 0.065);
        ctx.moveTo(-40, height);
        ctx.lineTo(-40, baseY);
        const peaks = 7 + layerIdx * 2;
        for (let p = 0; p <= peaks; p += 1) {
          const px = (p / peaks) * (width + 80) - 40 + drift * (0.3 + layerIdx * 0.35);
          const amp = height * (0.14 - layerIdx * 0.028);
          const py = baseY - Math.abs(Math.sin(p * 1.35 + layerIdx * 2.1)) * amp;
          ctx.lineTo(px, py);
        }
        ctx.lineTo(width + 40, height);
        ctx.closePath();
        ctx.fill();
      });
      if (cfg.preset === 'coastal-horizon') {
        // Shimmering ocean plane below horizon
        const waterY = horizonY + height * 0.08;
        const waterGrad = ctx.createLinearGradient(0, waterY, 0, height);
        waterGrad.addColorStop(0, '#0c4a6e');
        waterGrad.addColorStop(1, '#082f49');
        ctx.fillStyle = waterGrad;
        ctx.fillRect(0, waterY, width, height - waterY);
        ctx.strokeStyle = 'rgba(186, 230, 253, 0.22)';
        ctx.lineWidth = 2;
        for (let wRow = 0; wRow < 8; wRow += 1) {
          const wy = waterY + 18 + wRow * ((height - waterY) / 9);
          const wx = width * (0.12 + ((wRow * 31) % 50) / 100) + Math.sin(sec * 1.4 + wRow) * 18;
          ctx.beginPath();
          ctx.moveTo(wx, wy);
          ctx.lineTo(wx + width * 0.18, wy);
          ctx.stroke();
        }
      }
      break;
    }

    case 'clinical-lab': {
      // Clean architectural glass panels, subtle laboratory grid, instrument bench
      ctx.strokeStyle = 'rgba(14, 165, 233, 0.14)';
      ctx.lineWidth = 1.5;
      for (let x = 0; x < width; x += Math.round(width / 6)) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, height * 0.78);
        ctx.stroke();
      }
      // Subtle translucent monitor silhouettes in background
      ctx.fillStyle = 'rgba(14, 165, 233, 0.08)';
      ctx.beginPath();
      ctx.roundRect(width * 0.08, height * 0.16, width * 0.28, height * 0.22, 10);
      ctx.roundRect(width * 0.64, height * 0.18, width * 0.28, height * 0.22, 10);
      ctx.fill();
      // Lab counter plane
      ctx.fillStyle = 'rgba(148, 163, 184, 0.22)';
      ctx.fillRect(0, height * 0.78, width, height * 0.22);
      ctx.fillStyle = accent;
      ctx.globalAlpha = 0.5;
      ctx.fillRect(0, height * 0.78, width, 3);
      ctx.globalAlpha = 1;
      break;
    }

    case 'chamber-hall': {
      // Classical architectural columns & coffered arch lighting
      const colCount = width > height ? 6 : 4;
      for (let i = 0; i < colCount; i += 1) {
        const cx = ((i + 0.5) / colCount) * width + drift * 0.25;
        const cw = Math.max(28, width * 0.045);
        const colGrad = ctx.createLinearGradient(cx - cw / 2, 0, cx + cw / 2, 0);
        colGrad.addColorStop(0, 'rgba(15, 23, 42, 0.55)');
        colGrad.addColorStop(0.5, 'rgba(148, 163, 184, 0.18)');
        colGrad.addColorStop(1, 'rgba(15, 23, 42, 0.65)');
        ctx.fillStyle = colGrad;
        ctx.fillRect(cx - cw / 2, height * 0.08, cw, height * 0.76);
      }
      // Floor reflection plane
      ctx.fillStyle = 'rgba(9, 13, 22, 0.65)';
      ctx.fillRect(0, height * 0.82, width, height * 0.18);
      break;
    }

    case 'microscopic-field': {
      // Organic cellular bokeh spheres drifting gently at multiple depth planes
      for (let i = 0; i < 14; i += 1) {
        const cx = ((i * 193) % 100) / 100 * width + Math.sin(sec * 0.6 + i) * 16 * motion;
        const cy = ((i * 97) % 100) / 100 * height + Math.cos(sec * 0.5 + i * 1.4) * 14 * motion;
        const r = Math.min(width, height) * (0.04 + (i % 4) * 0.032);
        const cellGrad = ctx.createRadialGradient(cx - r * 0.2, cy - r * 0.2, r * 0.1, cx, cy, r);
        cellGrad.addColorStop(0, 'rgba(255, 255, 255, 0.16)');
        cellGrad.addColorStop(0.7, 'rgba(56, 189, 248, 0.12)');
        cellGrad.addColorStop(1, 'rgba(56, 189, 248, 0)');
        ctx.fillStyle = cellGrad;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.12)';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
      break;
    }

    case 'orbital-space': {
      // Starfield + curved luminous planetary limb at bottom
      ctx.fillStyle = '#ffffff';
      for (let i = 0; i < 42; i += 1) {
        const sx = ((i * 173 + 29) % 100) / 100 * width;
        const sy = ((i * 89 + 17) % 72) / 100 * height;
        ctx.globalAlpha = 0.25 + 0.55 * (0.5 + 0.5 * Math.sin(sec * 2 + i));
        ctx.fillRect(sx, sy, i % 5 === 0 ? 2.5 : 1.5, i % 5 === 0 ? 2.5 : 1.5);
      }
      ctx.globalAlpha = 1;
      const limbR = Math.max(width, height) * 1.15;
      const limbGrad = ctx.createRadialGradient(width * 0.5, height + limbR * 0.82, limbR * 0.92, width * 0.5, height + limbR * 0.82, limbR * 1.03);
      limbGrad.addColorStop(0, '#082f49');
      limbGrad.addColorStop(0.82, '#0284c7');
      limbGrad.addColorStop(0.95, 'rgba(56, 189, 248, 0.45)');
      limbGrad.addColorStop(1, 'rgba(56, 189, 248, 0)');
      ctx.fillStyle = limbGrad;
      ctx.beginPath();
      ctx.arc(width * 0.5, height + limbR * 0.82, limbR * 1.03, Math.PI, 0);
      ctx.fill();
      break;
    }

    case 'home-interior': {
      ctx.fillStyle = 'rgba(120, 82, 55, 0.18)';
      ctx.fillRect(width * 0.04, height * 0.08, width * 0.92, height * 0.7);
      // Window and soft daylight.
      ctx.fillStyle = 'rgba(186, 230, 253, 0.24)';
      ctx.fillRect(width * 0.68, height * 0.14, width * 0.22, height * 0.34);
      ctx.strokeStyle = 'rgba(255,255,255,0.28)';
      ctx.lineWidth = Math.max(2, width * 0.003);
      ctx.strokeRect(width * 0.68, height * 0.14, width * 0.22, height * 0.34);
      ctx.beginPath(); ctx.moveTo(width * 0.79, height * 0.14); ctx.lineTo(width * 0.79, height * 0.48); ctx.stroke();
      // Sofa, cushions and low table establish a recognizable domestic scale.
      ctx.fillStyle = 'rgba(71, 55, 49, 0.86)';
      ctx.beginPath(); ctx.roundRect(width * 0.14, height * 0.52, width * 0.4, height * 0.2, 18); ctx.fill();
      ctx.fillStyle = 'rgba(214, 167, 122, 0.72)';
      ctx.beginPath(); ctx.roundRect(width * 0.18, height * 0.49, width * 0.15, height * 0.12, 12); ctx.fill();
      ctx.beginPath(); ctx.roundRect(width * 0.35, height * 0.49, width * 0.15, height * 0.12, 12); ctx.fill();
      ctx.fillStyle = 'rgba(41, 37, 36, 0.8)';
      ctx.fillRect(width * 0.26, height * 0.75, width * 0.26, height * 0.035);
      ctx.fillRect(width * 0.28, height * 0.785, width * 0.018, height * 0.09);
      ctx.fillRect(width * 0.48, height * 0.785, width * 0.018, height * 0.09);
      // Plant silhouette.
      ctx.strokeStyle = 'rgba(22, 101, 52, 0.72)'; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(width * 0.88, height * 0.78); ctx.lineTo(width * 0.88, height * 0.5); ctx.stroke();
      for (let i = 0; i < 4; i += 1) { ctx.beginPath(); ctx.ellipse(width * (0.84 + (i % 2) * 0.08), height * (0.53 + Math.floor(i / 2) * 0.1), width * 0.025, height * 0.065, i % 2 ? 0.7 : -0.7, 0, Math.PI * 2); ctx.fillStyle = 'rgba(34, 139, 84, 0.62)'; ctx.fill(); }
      break;
    }
    case 'office-interior': {
      ctx.fillStyle = 'rgba(148, 163, 184, 0.12)';
      for (let i = 0; i < 4; i += 1) ctx.fillRect(width * (0.08 + i * 0.22), height * 0.12, width * 0.17, height * 0.36);
      ctx.strokeStyle = 'rgba(191, 219, 254, 0.3)'; ctx.lineWidth = 2;
      for (let i = 0; i < 5; i += 1) { const x = width * (0.06 + i * 0.22); ctx.beginPath(); ctx.moveTo(x, height * 0.1); ctx.lineTo(x, height * 0.53); ctx.stroke(); }
      for (let i = 0; i < 3; i += 1) {
        const x = width * (0.12 + i * 0.3);
        ctx.fillStyle = 'rgba(30, 41, 59, 0.88)'; ctx.fillRect(x, height * 0.62, width * 0.2, height * 0.045);
        ctx.fillRect(x + width * 0.025, height * 0.665, width * 0.012, height * 0.17);
        ctx.fillRect(x + width * 0.16, height * 0.665, width * 0.012, height * 0.17);
        ctx.fillStyle = 'rgba(15, 23, 42, 0.9)'; ctx.beginPath(); ctx.roundRect(x + width * 0.055, height * 0.42, width * 0.09, height * 0.13, 5); ctx.fill();
        ctx.fillStyle = 'rgba(96, 165, 250, 0.5)'; ctx.fillRect(x + width * 0.062, height * 0.43, width * 0.076, height * 0.09);
      }
      break;
    }
    case 'classroom': {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
      ctx.beginPath(); ctx.roundRect(width * 0.18, height * 0.14, width * 0.64, height * 0.34, 8); ctx.fill();
      ctx.strokeStyle = 'rgba(226, 232, 240, 0.35)'; ctx.lineWidth = 4; ctx.strokeRect(width * 0.18, height * 0.14, width * 0.64, height * 0.34);
      ctx.strokeStyle = 'rgba(134, 239, 172, 0.65)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(width * 0.27, height * 0.3); ctx.lineTo(width * 0.48, height * 0.23); ctx.lineTo(width * 0.6, height * 0.36); ctx.stroke();
      for (let row = 0; row < 2; row += 1) for (let col = 0; col < 4; col += 1) {
        const x = width * (0.1 + col * 0.21 + row * 0.04); const y = height * (0.62 + row * 0.17);
        ctx.fillStyle = 'rgba(120, 82, 55, 0.78)'; ctx.fillRect(x, y, width * 0.15, height * 0.035);
        ctx.fillRect(x + width * 0.012, y + height * 0.035, width * 0.012, height * 0.1);
        ctx.fillRect(x + width * 0.125, y + height * 0.035, width * 0.012, height * 0.1);
      }
      break;
    }
    case 'hospital-room': {
      ctx.fillStyle = 'rgba(226, 232, 240, 0.34)'; ctx.fillRect(width * 0.12, height * 0.18, width * 0.76, height * 0.52);
      ctx.fillStyle = 'rgba(248, 250, 252, 0.9)'; ctx.beginPath(); ctx.roundRect(width * 0.16, height * 0.54, width * 0.5, height * 0.16, 12); ctx.fill();
      ctx.fillStyle = 'rgba(148, 163, 184, 0.72)'; ctx.fillRect(width * 0.18, height * 0.7, width * 0.025, height * 0.13); ctx.fillRect(width * 0.62, height * 0.7, width * 0.025, height * 0.13);
      ctx.fillStyle = 'rgba(56, 189, 248, 0.3)'; ctx.fillRect(width * 0.2, height * 0.55, width * 0.13, height * 0.08);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.86)'; ctx.beginPath(); ctx.roundRect(width * 0.72, height * 0.28, width * 0.12, height * 0.2, 8); ctx.fill();
      ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(width * 0.74, height * 0.38); ctx.lineTo(width * 0.77, height * 0.38); ctx.lineTo(width * 0.79, height * 0.33); ctx.lineTo(width * 0.81, height * 0.42); ctx.lineTo(width * 0.83, height * 0.38); ctx.stroke();
      break;
    }
    case 'factory-floor': {
      ctx.fillStyle = 'rgba(71, 85, 105, 0.34)'; ctx.fillRect(0, height * 0.12, width, height * 0.06);
      ctx.fillRect(width * 0.08, height * 0.08, width * 0.025, height * 0.7); ctx.fillRect(width * 0.88, height * 0.08, width * 0.025, height * 0.7);
      ctx.strokeStyle = 'rgba(245, 158, 11, 0.45)'; ctx.lineWidth = Math.max(3, width * 0.004);
      ctx.beginPath(); ctx.moveTo(0, height * 0.23); ctx.lineTo(width, height * 0.23); ctx.moveTo(0, height * 0.3); ctx.lineTo(width, height * 0.3); ctx.stroke();
      for (let i = 0; i < 3; i += 1) { const x = width * (0.16 + i * 0.29); ctx.fillStyle = 'rgba(30, 41, 59, 0.86)'; ctx.beginPath(); ctx.roundRect(x, height * 0.48, width * 0.18, height * 0.28, 8); ctx.fill(); ctx.fillStyle = 'rgba(148, 163, 184, 0.42)'; ctx.fillRect(x + width * 0.025, height * 0.52, width * 0.13, height * 0.07); ctx.fillRect(x + width * 0.04, height * 0.76, width * 0.02, height * 0.09); ctx.fillRect(x + width * 0.14, height * 0.76, width * 0.02, height * 0.09); }
      break;
    }
    case 'rural-landscape': {
      for (let i = 0; i < 3; i += 1) { ctx.fillStyle = ['rgba(132, 204, 22, 0.18)', 'rgba(77, 124, 15, 0.28)', 'rgba(54, 83, 20, 0.42)'][i]; ctx.beginPath(); ctx.moveTo(0, height); const base = height * (0.58 + i * 0.11); ctx.lineTo(0, base); for (let j = 0; j <= 8; j += 1) ctx.lineTo(width * j / 8, base - Math.abs(Math.sin(j * 1.1 + i) * height * (0.08 - i * 0.012))); ctx.lineTo(width, height); ctx.closePath(); ctx.fill(); }
      ctx.strokeStyle = 'rgba(54, 83, 20, 0.75)'; ctx.lineWidth = 5;
      for (let i = 0; i < 5; i += 1) { const x = width * (0.1 + i * 0.2); ctx.beginPath(); ctx.moveTo(x, height * 0.78); ctx.lineTo(x, height * 0.52); ctx.stroke(); ctx.beginPath(); ctx.arc(x, height * 0.49, height * 0.07, 0, Math.PI * 2); ctx.fillStyle = 'rgba(77, 124, 15, 0.62)'; ctx.fill(); }
      break;
    }
    case 'underwater-depth': {
      const water = ctx.createLinearGradient(0, 0, 0, height); water.addColorStop(0, 'rgba(34, 211, 238, 0.12)'); water.addColorStop(1, 'rgba(8, 47, 73, 0.62)'); ctx.fillStyle = water; ctx.fillRect(0, 0, width, height);
      ctx.globalCompositeOperation = 'screen';
      for (let i = 0; i < 5; i += 1) { const x = width * (0.08 + i * 0.21); const ray = ctx.createLinearGradient(x, 0, x + width * 0.1, height * 0.82); ray.addColorStop(0, 'rgba(165, 243, 252, 0.16)'); ray.addColorStop(1, 'rgba(165, 243, 252, 0)'); ctx.fillStyle = ray; ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x + width * 0.035, 0); ctx.lineTo(x + width * 0.18, height * 0.82); ctx.lineTo(x + width * 0.1, height * 0.82); ctx.closePath(); ctx.fill(); }
      ctx.globalCompositeOperation = 'source-over';
      for (let i = 0; i < 18; i += 1) { const x = ((i * 173) % 100) / 100 * width; const y = ((i * 97 + sec * 18 * motion) % 100) / 100 * height; ctx.beginPath(); ctx.arc(x, y, 2 + (i % 3), 0, Math.PI * 2); ctx.fillStyle = 'rgba(207, 250, 254, 0.3)'; ctx.fill(); }
      for (let i = 0; i < 4; i += 1) { const x = width * (0.08 + i * 0.27); ctx.strokeStyle = ['#0e7490', '#0f766e', '#155e75', '#0e7490'][i]; ctx.lineWidth = Math.max(5, width * 0.012); ctx.beginPath(); ctx.moveTo(x, height); ctx.bezierCurveTo(x - width * 0.06, height * 0.84, x + width * 0.06, height * 0.72, x, height * 0.58); ctx.stroke(); }
      break;
    }
    case 'abstract-field': {
      ctx.globalCompositeOperation = 'screen';
      for (let i = 0; i < 7; i += 1) { const x = width * (0.12 + ((i * 37) % 76) / 100); const y = height * (0.16 + ((i * 29) % 68) / 100); const r = Math.min(width, height) * (0.05 + (i % 3) * 0.035); ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fillStyle = ['rgba(167,139,250,0.13)', 'rgba(56,189,248,0.12)', 'rgba(244,114,182,0.1)'][i % 3]; ctx.fill(); }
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

  // Optional grounded multi-lane highway / road deck for vehicle & corridor simulations
  if (drawsForeground && cfg.roadCorridor) {
    const rawBaseline = typeof cfg.stageBaselineY === 'number' ? cfg.stageBaselineY : 0.62;
    const normalizedBase = rawBaseline > 1 ? rawBaseline / Math.max(1, height) : rawBaseline;
    const roadCenterY = Math.max(0.38, Math.min(0.84, normalizedBase)) * height;
    const laneCount = Math.max(1, Math.min(4, cfg.laneCount ?? 2));
    const roadH = Math.round(height * (laneCount >= 2 ? 0.21 : 0.145));
    const roadTop = Math.round(roadCenterY - roadH / 2);
    const shoulderH = Math.max(8, Math.round(roadH * 0.12));

    // Upper & lower road verge / concrete shoulders
    ctx.fillStyle = 'rgba(71, 85, 105, 0.72)';
    ctx.fillRect(0, roadTop - shoulderH, width, shoulderH);
    ctx.fillRect(0, roadTop + roadH, width, shoulderH);

    // Subtle metallic highway guardrail along top shoulder
    ctx.strokeStyle = 'rgba(226, 232, 240, 0.45)';
    ctx.lineWidth = Math.max(2, height * 0.003);
    ctx.beginPath();
    ctx.moveTo(0, roadTop - shoulderH * 0.55);
    ctx.lineTo(width, roadTop - shoulderH * 0.55);
    ctx.stroke();

    // Rich dark asphalt road deck gradient
    const roadGrad = ctx.createLinearGradient?.(0, roadTop, 0, roadTop + roadH);
    if (roadGrad?.addColorStop) {
      roadGrad.addColorStop(0, '#1e293b');
      roadGrad.addColorStop(0.5, '#273449');
      roadGrad.addColorStop(1, '#172033');
      ctx.fillStyle = roadGrad;
    } else {
      ctx.fillStyle = '#273449';
    }
    ctx.fillRect(0, roadTop, width, roadH);

    // Solid white outer lane edge markings
    ctx.fillStyle = 'rgba(248, 250, 252, 0.84)';
    const edgeThick = Math.max(2.5, height * 0.0038);
    ctx.fillRect(0, roadTop + edgeThick * 1.4, width, edgeThick);
    ctx.fillRect(0, roadTop + roadH - edgeThick * 2.4, width, edgeThick);

    // Scrolling dashed lane dividers (conveys real forward motion context)
    const dashLen = Math.max(26, Math.round(width * 0.038));
    const dashGap = Math.max(22, Math.round(width * 0.032));
    const dashStep = dashLen + dashGap;
    const scrollOffset = ((sec * 42 * motion) % dashStep);
    ctx.fillStyle = laneCount >= 2 ? 'rgba(250, 204, 21, 0.85)' : 'rgba(248, 250, 252, 0.62)';
    const dividerCount = Math.max(1, laneCount - 1);
    for (let d = 1; d <= dividerCount; d += 1) {
      const divY = roadTop + (roadH * d) / (dividerCount + 1);
      for (let x = -dashStep; x < width + dashStep; x += dashStep) {
        ctx.fillRect(x - scrollOffset, divY - edgeThick * 0.5, dashLen, edgeThick);
      }
    }
  } else if (drawsForeground && typeof cfg.stageBaselineY === 'number') {
    const normalizedBase = cfg.stageBaselineY > 1 ? cfg.stageBaselineY / Math.max(1, height) : cfg.stageBaselineY;
    const baseline = Math.max(0.5, Math.min(0.98, normalizedBase)) * height;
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
    'pharma-amber-vial', 'blue-diamond-tablet',
    'security-hardware-key', 'credential-vault-lock',
    'optical-barcode-scanner', 'retail-pos-terminal',
    'flight-data-recorder', 'underwater-locator-beacon',
    'highway-sedan-brake', 'traffic-wave-ring',
    'editorial-dossier-desk', 'verification-seal-loupe',
    'grid-power-transformer', 'domestic-breaker-socket',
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
      // Sculptural multi-ring molecular fallback with translucent core & orbital guides
      stroke('rgba(56, 189, 248, 0.45)', 2.5);
      ctx.beginPath(); ctx.ellipse(0, 0, 146, 76, -0.45, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(0, 0, 134, 68, 0.55, 0, Math.PI * 2); ctx.stroke();
      const nodes: Array<[number, number, number]> = [[0, 0, 34], [0, -102, 22], [-96, -34, 21], [98, -32, 24], [-68, 78, 19], [72, 76, 22]];
      stroke('#cbd5e1', 9);
      [[0, 1], [0, 2], [0, 3], [0, 4], [0, 5], [2, 4], [3, 5]].forEach(([a, b]) => {
        ctx.beginPath(); ctx.moveTo(nodes[a][0], nodes[a][1]); ctx.lineTo(nodes[b][0], nodes[b][1]); ctx.stroke();
      });
      nodes.forEach(([x, y, r], i) => {
        const grad = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.12, x, y, r);
        grad.addColorStop(0, '#f8fafc');
        grad.addColorStop(0.35, i % 2 === 1 ? accentColor : primaryColor);
        grad.addColorStop(1, '#0c1c33');
        fill(grad);
        ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
        stroke('rgba(248, 250, 252, 0.72)', 2.2); ctx.stroke();
      });
      break;
    }
    case 'pharma-amber-vial': {
      // Studio borosilicate amber research vial fallback (UK-92,480)
      const glow = ctx.createRadialGradient(0, 124, 8, 0, 124, 120);
      glow.addColorStop(0, 'rgba(217, 119, 6, 0.35)');
      glow.addColorStop(1, 'rgba(217, 119, 6, 0)');
      fill(glow); ctx.beginPath(); ctx.ellipse(0, 124, 115, 22, 0, 0, Math.PI * 2); ctx.fill();
      // Glass body
      const bodyGrad = ctx.createLinearGradient(-64, 0, 64, 0);
      bodyGrad.addColorStop(0, '#451a03');
      bodyGrad.addColorStop(0.24, '#b45309');
      bodyGrad.addColorStop(0.5, '#78350f');
      bodyGrad.addColorStop(0.82, '#d97706');
      bodyGrad.addColorStop(1, '#3b1504');
      fill(bodyGrad);
      ctx.beginPath();
      ctx.roundRect(-62, -56, 124, 174, [24, 24, 14, 14]);
      ctx.fill();
      stroke('rgba(253, 186, 116, 0.55)', 2.5); ctx.stroke();
      // Neck
      fill(bodyGrad);
      ctx.beginPath(); ctx.roundRect(-36, -94, 72, 42, 8); ctx.fill();
      // Brushed aluminum crimp cap
      const capGrad = ctx.createLinearGradient(-46, 0, 46, 0);
      capGrad.addColorStop(0, '#64748b');
      capGrad.addColorStop(0.32, '#f1f5f9');
      capGrad.addColorStop(0.68, '#94a3b8');
      capGrad.addColorStop(1, '#475569');
      fill(capGrad);
      ctx.beginPath(); ctx.roundRect(-45, -134, 90, 44, [10, 10, 4, 4]); ctx.fill();
      stroke('rgba(248, 250, 252, 0.65)', 2); ctx.stroke();
      // Archival ivory label band
      fill('#f2ece1');
      ctx.fillRect(-62, -16, 124, 84);
      fill('#0f2238');
      ctx.fillRect(-62, -16, 124, 5);
      fill('#b46924');
      ctx.fillRect(-62, 64, 124, 4);
      fill('#0b1829');
      ctx.font = '800 18px "IBM Plex Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('UK-92,480', 0, 22);
      fill('#475569');
      ctx.font = '700 9px "IBM Plex Mono", monospace';
      ctx.fillText('RESEARCH COMPOUND', 0, 46);
      break;
    }
    case 'blue-diamond-tablet': {
      // Unbranded sculpted sapphire-blue diamond tablet on obsidian plinth
      const pool = ctx.createRadialGradient(0, 74, 10, 0, 74, 148);
      pool.addColorStop(0, 'rgba(37, 99, 235, 0.42)');
      pool.addColorStop(1, 'rgba(37, 99, 235, 0)');
      fill(pool); ctx.beginPath(); ctx.ellipse(0, 74, 146, 36, 0, 0, Math.PI * 2); ctx.fill();
      fill('#081020');
      ctx.beginPath(); ctx.ellipse(0, 82, 134, 28, 0, 0, Math.PI * 2); ctx.fill();
      stroke('rgba(59, 130, 246, 0.72)', 2.2); ctx.stroke();
      // Rounded diamond tablet body
      const tabGrad = ctx.createLinearGradient(-88, -72, 92, 68);
      tabGrad.addColorStop(0, '#60a5fa');
      tabGrad.addColorStop(0.42, '#2563eb');
      tabGrad.addColorStop(1, '#1e3a8a');
      fill(tabGrad);
      ctx.beginPath();
      ctx.moveTo(0, -76);
      ctx.quadraticCurveTo(38, -70, 94, -10);
      ctx.quadraticCurveTo(106, 8, 86, 26);
      ctx.quadraticCurveTo(34, 68, 0, 74);
      ctx.quadraticCurveTo(-34, 68, -86, 26);
      ctx.quadraticCurveTo(-106, 8, -94, -10);
      ctx.quadraticCurveTo(-38, -70, 0, -76);
      ctx.closePath();
      ctx.fill();
      stroke('rgba(191, 219, 254, 0.78)', 3); ctx.stroke();
      break;
    }
    case 'security-hardware-key': {
      // Matte obsidian FIDO2 hardware security key with gold capacitive ring & USB-C tongue
      fill('#080d16'); ctx.beginPath(); ctx.ellipse(0, 96, 138, 22, 0, 0, Math.PI * 2); ctx.fill();
      stroke(accentColor, 2.2); ctx.stroke();
      // Stainless USB-C tongue
      const steelGrad = ctx.createLinearGradient(-158, -32, -88, 32);
      steelGrad.addColorStop(0, '#94a3b8'); steelGrad.addColorStop(0.5, '#f1f5f9'); steelGrad.addColorStop(1, '#64748b');
      fill(steelGrad); ctx.beginPath(); ctx.roundRect(-156, -34, 72, 68, 8); ctx.fill();
      stroke('#e2e8f0', 2); ctx.stroke();
      // Gold pins
      for (let i = -1; i <= 1; i += 1) {
        fill('#e2be72'); ctx.fillRect(-144, i * 16 - 4, 34, 8);
      }
      // Obsidian body
      const bodyGrad = ctx.createLinearGradient(-86, -64, 146, 64);
      bodyGrad.addColorStop(0, '#1e293b'); bodyGrad.addColorStop(0.5, '#0f172a'); bodyGrad.addColorStop(1, '#090d16');
      fill(bodyGrad); ctx.beginPath(); ctx.roundRect(-86, -64, 224, 128, 28); ctx.fill();
      stroke('rgba(148, 163, 184, 0.45)', 2.5); ctx.stroke();
      // Keyring aperture
      fill('#020617'); ctx.beginPath(); ctx.roundRect(96, -28, 22, 56, 11); ctx.fill();
      stroke('rgba(148, 163, 184, 0.5)', 2); ctx.stroke();
      // Gold capacitive ring + emerald LED halo
      stroke(accentColor, 3); ctx.beginPath(); ctx.arc(12, 0, 44, 0, Math.PI * 2); ctx.stroke();
      stroke('#e2be72', 11); ctx.beginPath(); ctx.arc(12, 0, 31, 0, Math.PI * 2); ctx.stroke();
      fill('#0b111c'); ctx.beginPath(); ctx.arc(12, 0, 22, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'credential-vault-lock': {
      // Architectural brushed-titanium padlock with optical core & hardened chrome shackle
      fill('#080d16'); ctx.beginPath(); ctx.ellipse(0, 118, 124, 22, 0, 0, Math.PI * 2); ctx.fill();
      // Hardened chrome U-shackle
      stroke('#cbd5e1', 22);
      ctx.beginPath();
      ctx.moveTo(-48, -32);
      ctx.lineTo(-48, -82);
      ctx.arc(0, -82, 48, Math.PI, 0, false);
      ctx.lineTo(48, -32);
      ctx.stroke();
      stroke('#f8fafc', 6); ctx.stroke();
      // Brushed titanium lock body
      const lockGrad = ctx.createLinearGradient(-96, -34, 96, 102);
      lockGrad.addColorStop(0, '#94a3b8'); lockGrad.addColorStop(0.45, '#475569'); lockGrad.addColorStop(1, '#1e293b');
      fill(lockGrad); ctx.beginPath(); ctx.roundRect(-92, -34, 184, 134, 20); ctx.fill();
      stroke('#cbd5e1', 2.5); ctx.stroke();
      // Recessed matte obsidian faceplate
      fill('#0b111c'); ctx.beginPath(); ctx.roundRect(-72, -16, 144, 98, 12); ctx.fill();
      // Glowing optical cryptographic core
      stroke(accentColor, 6); ctx.beginPath(); ctx.arc(0, 24, 26, 0, Math.PI * 2); ctx.stroke();
      fill(accentColor); ctx.beginPath(); ctx.roundRect(-5, 36, 10, 28, 4); ctx.fill();
      break;
    }
    case 'optical-barcode-scanner': {
      // Industrial obsidian optical scanner emitting a ruby scan fan onto a crisp barcode monolith
      fill('#080d16'); ctx.beginPath(); ctx.ellipse(0, 114, 152, 22, 0, 0, Math.PI * 2); ctx.fill();
      // Matte obsidian scanner housing
      fill('#111827'); ctx.beginPath(); ctx.roundRect(-156, -54, 112, 108, 16); ctx.fill();
      stroke('#475569', 3); ctx.stroke();
      // Brushed titanium optical collar
      fill('#94a3b8'); ctx.beginPath(); ctx.roundRect(-52, -40, 20, 80, 6); ctx.fill();
      // Ruby scan fan beam
      const beamGrad = ctx.createLinearGradient(-32, 0, 74, 0);
      beamGrad.addColorStop(0, 'rgba(244, 63, 94, 0.78)');
      beamGrad.addColorStop(1, 'rgba(244, 63, 94, 0.12)');
      fill(beamGrad);
      ctx.beginPath(); ctx.moveTo(-32, 0); ctx.lineTo(74, -42); ctx.lineTo(74, 42); ctx.closePath(); ctx.fill();
      stroke(accentColor, 4); ctx.beginPath(); ctx.moveTo(-32, 0); ctx.lineTo(76, 0); ctx.stroke();
      // Retail product monolith with GTIN barcode bars
      fill('#0f172a'); ctx.beginPath(); ctx.roundRect(74, -76, 86, 152, 12); ctx.fill();
      stroke('#334155', 3); ctx.stroke();
      fill('#f8fafc'); ctx.beginPath(); ctx.roundRect(86, -42, 62, 84, 5); ctx.fill();
      fill('#090d16');
      for (let i = 0; i < 8; i += 1) {
        const bw = i % 3 === 0 ? 5 : 2.5;
        ctx.fillRect(93 + i * 6.5, -32, bw, 64);
      }
      stroke(accentColor, 2.5); ctx.beginPath(); ctx.moveTo(82, 0); ctx.lineTo(152, 0); ctx.stroke();
      break;
    }
    case 'retail-pos-terminal': {
      // Sleek brushed-aluminum POS display + thermal receipt printer module
      fill('#080d16'); ctx.beginPath(); ctx.ellipse(0, 114, 152, 22, 0, 0, Math.PI * 2); ctx.fill();
      // Brushed aluminum base deck
      fill('#94a3b8'); ctx.beginPath(); ctx.roundRect(-132, 62, 264, 24, 8); ctx.fill();
      // Pedestal neck
      fill('#64748b'); ctx.fillRect(-48, 12, 34, 54);
      // Obsidian display housing + screen
      fill('#0f172a'); ctx.beginPath(); ctx.roundRect(-136, -92, 198, 118, 14); ctx.fill();
      stroke('#cbd5e1', 3); ctx.stroke();
      fill('#071322'); ctx.beginPath(); ctx.roundRect(-124, -80, 174, 94, 8); ctx.fill();
      fill(primaryColor); ctx.fillRect(-110, -64, 72, 10);
      fill('#334155'); ctx.fillRect(-110, -42, 144, 10); ctx.fillRect(-110, -24, 122, 10);
      fill(accentColor); ctx.fillRect(-110, -2, 144, 10);
      // Thermal receipt printer & paper ribbon
      fill('#1e293b'); ctx.beginPath(); ctx.roundRect(76, -8, 66, 72, 10); ctx.fill();
      fill('#f8fafc'); ctx.beginPath(); ctx.roundRect(88, -68, 42, 64, 4); ctx.fill();
      fill('#64748b'); ctx.fillRect(96, -54, 26, 4); ctx.fillRect(96, -42, 22, 4); ctx.fillRect(96, -30, 26, 4);
      fill(accentColor); ctx.fillRect(88, 12, 42, 6);
      break;
    }
    case 'flight-data-recorder': {
      // International Orange aviation Flight Data Recorder + titanium CSMU cylinder + silver ULB
      fill('#080d16'); ctx.beginPath(); ctx.ellipse(0, 114, 158, 22, 0, 0, Math.PI * 2); ctx.fill();
      // Ruggedized International Orange housing
      fill('#ea580c'); ctx.beginPath(); ctx.roundRect(-146, -68, 178, 134, 12); ctx.fill();
      stroke('#fb923c', 3); ctx.stroke();
      // White retro-reflective safety stripes
      fill('#f8fafc'); ctx.fillRect(-114, -68, 20, 134); ctx.fillRect(-26, -68, 20, 134);
      // Brushed titanium CSMU armored cylinder on right
      const tiGrad = ctx.createLinearGradient(36, -54, 36, 44);
      tiGrad.addColorStop(0, '#cbd5e1'); tiGrad.addColorStop(0.5, '#94a3b8'); tiGrad.addColorStop(1, '#475569');
      fill(tiGrad); ctx.beginPath(); ctx.roundRect(32, -52, 118, 92, 22); ctx.fill();
      stroke('#e2e8f0', 2.5); ctx.stroke();
      fill('#ea580c'); ctx.fillRect(80, -52, 18, 92);
      // Lower orange avionics connector deck
      fill('#c2410c'); ctx.beginPath(); ctx.roundRect(32, 36, 118, 30, 6); ctx.fill();
      for (const cx of [56, 90, 124]) {
        fill('#94a3b8'); ctx.beginPath(); ctx.arc(cx, 51, 8, 0, Math.PI * 2); ctx.fill();
        fill('#0f172a'); ctx.beginPath(); ctx.arc(cx, 51, 4.5, 0, Math.PI * 2); ctx.fill();
      }
      // Front-mounted silver Underwater Locator Beacon
      fill('#cbd5e1'); ctx.beginPath(); ctx.roundRect(-102, 4, 86, 30, 14); ctx.fill();
      fill('#334155'); ctx.fillRect(-88, -2, 12, 42); ctx.fillRect(-46, -2, 12, 42);
      break;
    }
    case 'underwater-locator-beacon': {
      // Machined aerospace aluminum 37.5 kHz ULB pinger with concentric cyan sonar rings
      fill('#06101c'); ctx.beginPath(); ctx.ellipse(0, 114, 152, 22, 0, 0, Math.PI * 2); ctx.fill();
      // Concentric acoustic sonar rings
      for (const [idx, r] of [42, 68, 96].entries()) {
        stroke(accentColor, 3 - idx * 0.6);
        ctx.globalAlpha = 0.72 - idx * 0.18;
        ctx.beginPath(); ctx.arc(82, -6, r, -Math.PI * 0.42, Math.PI * 0.42); ctx.stroke();
      }
      ctx.globalAlpha = 1;
      // Aluminum cylindrical pressure housing
      const aluGrad = ctx.createLinearGradient(0, -48, 0, 36);
      aluGrad.addColorStop(0, '#e2e8f0'); aluGrad.addColorStop(0.5, '#94a3b8'); aluGrad.addColorStop(1, '#475569');
      fill(aluGrad); ctx.beginPath(); ctx.roundRect(-124, -44, 186, 76, 18); ctx.fill();
      stroke('#f1f5f9', 2.5); ctx.stroke();
      // International Orange ID stripe
      fill('#ea580c'); ctx.fillRect(-68, -44, 24, 76);
      // Stainless mounting clamp & base
      fill('#334155'); ctx.beginPath(); ctx.roundRect(-12, -50, 32, 108, 6); ctx.fill();
      // Saltwater activation pin on left + transducer cap on right
      fill('#f59e0b'); ctx.beginPath(); ctx.roundRect(-146, -12, 22, 12, 4); ctx.fill();
      fill('#64748b'); ctx.beginPath(); ctx.roundRect(60, -32, 24, 52, 8); ctx.fill();
      break;
    }
    case 'highway-sedan-brake': {
      // Sculpted obsidian twilight highway sedan with glowing crimson rear brake bar
      fill('#090e18'); ctx.beginPath(); ctx.ellipse(0, 108, 162, 24, 0, 0, Math.PI * 2); ctx.fill();
      // Crimson brake light glow reflection behind rear bumper
      const glow = ctx.createRadialGradient(-122, 62, 8, -122, 62, 74);
      glow.addColorStop(0, 'rgba(239, 68, 68, 0.55)'); glow.addColorStop(1, 'rgba(239, 68, 68, 0)');
      fill(glow); ctx.beginPath(); ctx.arc(-122, 62, 74, 0, Math.PI * 2); ctx.fill();
      // Sedan lower body silhouette
      const bodyGrad = ctx.createLinearGradient(0, -14, 0, 62);
      bodyGrad.addColorStop(0, '#475569'); bodyGrad.addColorStop(1, '#1e293b');
      fill(bodyGrad); ctx.beginPath(); ctx.roundRect(-132, -8, 264, 62, 18); ctx.fill();
      stroke('#94a3b8', 2.2); ctx.stroke();
      // Aerodynamic tinted glass canopy
      fill('#0f172a');
      ctx.beginPath(); ctx.moveTo(-78, -8); ctx.lineTo(-44, -54); ctx.lineTo(42, -54); ctx.lineTo(86, -8); ctx.closePath(); ctx.fill();
      stroke('#64748b', 2); ctx.stroke();
      // Glowing crimson rear brake strip + warm front LED headlamp
      fill(accentColor || '#ef4444'); ctx.beginPath(); ctx.roundRect(-136, 4, 16, 20, 4); ctx.fill();
      fill('#fef3c7'); ctx.beginPath(); ctx.roundRect(120, 8, 16, 16, 4); ctx.fill();
      // Wheels with alloy rims
      for (const wx of [-78, 78]) {
        fill('#0f172a'); ctx.beginPath(); ctx.arc(wx, 56, 26, 0, Math.PI * 2); ctx.fill();
        fill('#cbd5e1'); ctx.beginPath(); ctx.arc(wx, 56, 13, 0, Math.PI * 2); ctx.fill();
      }
      break;
    }
    case 'traffic-wave-ring': {
      // Architectural ring-road traffic shockwave diorama
      fill('#070b14'); ctx.beginPath(); ctx.ellipse(0, 110, 158, 24, 0, 0, Math.PI * 2); ctx.fill();
      // Tilted circular asphalt track ellipse
      stroke('#1e293b', 34); ctx.beginPath(); ctx.ellipse(0, 6, 118, 66, 0, 0, Math.PI * 2); ctx.stroke();
      stroke('#64748b', 2); ctx.setLineDash([8, 8]); ctx.beginPath(); ctx.ellipse(0, 6, 118, 66, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);
      // Vehicles around the ring (crimson cluster at top-right arc, silver flow elsewhere)
      const angles = [0.1, 0.34, 0.58, 0.82, 1.35, 2.0, 2.75, 3.55, 4.35, 5.15];
      for (let i = 0; i < angles.length; i++) {
        const a = angles[i];
        const cx = Math.cos(a) * 118;
        const cy = 6 + Math.sin(a) * 66;
        const braking = i < 4;
        fill(braking ? '#ef4444' : '#e2e8f0');
        ctx.beginPath(); ctx.arc(cx, cy, braking ? 8 : 6.5, 0, Math.PI * 2); ctx.fill();
      }
      // Elevated backward shockwave arc
      stroke(accentColor || '#ef4444', 4);
      ctx.beginPath(); ctx.ellipse(0, -14, 122, 68, 0, 0.05, 0.95); ctx.stroke();
      break;
    }
    case 'editorial-dossier-desk': {
      // Sculpted authoring dossier folio with fanned question cards & brass stylus
      fill('#090e18'); ctx.beginPath(); ctx.ellipse(0, 108, 158, 24, 0, 0, Math.PI * 2); ctx.fill();
      // Walnut tray base
      fill('#3b281c'); ctx.beginPath(); ctx.roundRect(-142, 46, 284, 32, 10); ctx.fill();
      stroke('#64748b', 1.8); ctx.stroke();
      // Indigo linen folio & spine
      fill('#1e2648'); ctx.beginPath(); ctx.roundRect(-116, -34, 186, 86, 10); ctx.fill();
      fill(accentColor || '#6366f1'); ctx.beginPath(); ctx.roundRect(-116, -34, 22, 86, 6); ctx.fill();
      // Layered archival question cards
      fill('#f1f5f9'); ctx.beginPath(); ctx.roundRect(-84, -52, 146, 88, 6); ctx.fill();
      stroke('#94a3b8', 1.8); ctx.stroke();
      // Citation lines & indigo tab
      fill(accentColor || '#6366f1'); ctx.beginPath(); ctx.roundRect(56, -34, 16, 22, 4); ctx.fill();
      stroke('#64748b', 3);
      ctx.beginPath(); ctx.moveTo(-64, -26); ctx.lineTo(32, -26); ctx.moveTo(-64, -8); ctx.lineTo(18, -8); ctx.moveTo(-64, 10); ctx.lineTo(28, 10); ctx.stroke();
      // Brushed brass stylus
      fill('#d4af37'); ctx.beginPath(); ctx.roundRect(88, -32, 18, 92, 6); ctx.fill();
      break;
    }
    case 'verification-seal-loupe': {
      // Machined titanium optical inspection loupe + brushed brass verification seal
      fill('#090e18'); ctx.beginPath(); ctx.ellipse(0, 108, 158, 24, 0, 0, Math.PI * 2); ctx.fill();
      // Matte slate inspection base
      fill('#131c2b'); ctx.beginPath(); ctx.roundRect(-140, 48, 280, 28, 10); ctx.fill();
      // Optical loupe (left)
      fill('#334155'); ctx.beginPath(); ctx.roundRect(-108, -18, 96, 72, 16); ctx.fill();
      stroke(accentColor || '#14b8a6', 4); ctx.beginPath(); ctx.ellipse(-60, -18, 48, 18, 0, 0, Math.PI * 2); ctx.stroke();
      const lensGrad = ctx.createRadialGradient(-68, -22, 6, -60, -18, 44);
      lensGrad.addColorStop(0, '#e0f2fe'); lensGrad.addColorStop(1, '#0e7490');
      fill(lensGrad); ctx.beginPath(); ctx.ellipse(-60, -18, 38, 13, 0, 0, Math.PI * 2); ctx.fill();
      // Milled brass verification seal (right)
      fill('#e2b94c'); ctx.beginPath(); ctx.roundRect(38, 22, 74, 30, 8); ctx.fill();
      fill('#d4af37'); ctx.beginPath(); ctx.roundRect(54, -24, 42, 48, 10); ctx.fill();
      fill('#f5d061'); ctx.beginPath(); ctx.roundRect(46, -48, 58, 28, 10); ctx.fill();
      // Emerald verification halo ring
      stroke('#10b981', 3.5); ctx.beginPath(); ctx.ellipse(75, 52, 48, 12, 0, 0, Math.PI * 2); ctx.stroke();
      break;
    }
    case 'grid-power-transformer': {
      // High-voltage substation transformer with wound copper coils & ceramic bushings
      fill('#090e18'); ctx.beginPath(); ctx.ellipse(0, 108, 162, 24, 0, 0, Math.PI * 2); ctx.fill();
      // Steel frame & cooling fins
      fill('#1e293b'); ctx.beginPath(); ctx.roundRect(-124, -18, 248, 104, 10); ctx.fill();
      stroke('#64748b', 2); ctx.stroke();
      for (let i = 0; i < 4; i++) {
        fill('#334155'); ctx.fillRect(-146 + i * 7, -6, 4, 80);
      }
      // Three wound copper coils
      for (const cx of [-68, 0, 68]) {
        const coilGrad = ctx.createLinearGradient(cx - 24, 0, cx + 24, 0);
        coilGrad.addColorStop(0, '#9a3412'); coilGrad.addColorStop(0.5, '#f59e0b'); coilGrad.addColorStop(1, '#9a3412');
        fill(coilGrad); ctx.beginPath(); ctx.roundRect(cx - 24, -4, 48, 74, 8); ctx.fill();
        // Ribbed white ceramic bushings rising above
        fill('#e2e8f0'); ctx.beginPath(); ctx.roundRect(cx - 10, -86, 20, 68, 6); ctx.fill();
        stroke('#94a3b8', 2);
        for (let r = -76; r <= -32; r += 14) { ctx.beginPath(); ctx.moveTo(cx - 14, r); ctx.lineTo(cx + 14, r); ctx.stroke(); }
      }
      // Overhead copper busbar
      fill(accentColor || '#facc15'); ctx.beginPath(); ctx.roundRect(-92, -96, 184, 10, 4); ctx.fill();
      break;
    }
    case 'domestic-breaker-socket': {
      // Architectural breaker panel & brass-trimmed wall outlet
      fill('#090e18'); ctx.beginPath(); ctx.ellipse(0, 108, 158, 24, 0, 0, Math.PI * 2); ctx.fill();
      fill('#18212f'); ctx.beginPath(); ctx.roundRect(-132, -64, 264, 150, 14); ctx.fill();
      stroke('#475569', 2.2); ctx.stroke();
      // 4 breaker toggles (left)
      for (let i = 0; i < 4; i++) {
        const bx = -106 + i * 28;
        fill('#334155'); ctx.beginPath(); ctx.roundRect(bx, -40, 22, 100, 4); ctx.fill();
        fill('#10b981'); ctx.fillRect(bx + 5, -30, 12, 8);
        fill('#e2b94c'); ctx.beginPath(); ctx.roundRect(bx + 4, -6, 14, 28, 3); ctx.fill();
      }
      // Wall socket faceplate & glowing amber ring (right)
      fill('#334155'); ctx.beginPath(); ctx.roundRect(24, -44, 92, 108, 10); ctx.fill();
      fill('#090d16'); ctx.beginPath(); ctx.arc(70, 10, 30, 0, Math.PI * 2); ctx.fill();
      stroke(accentColor || '#facc15', 3.5); ctx.beginPath(); ctx.arc(70, 10, 32, 0, Math.PI * 2); ctx.stroke();
      fill('#e2b94c'); ctx.fillRect(56, 4, 8, 12); ctx.fillRect(76, 4, 8, 12);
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
