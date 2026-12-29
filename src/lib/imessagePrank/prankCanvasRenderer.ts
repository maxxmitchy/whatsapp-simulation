import {
  evaluatePrankFrameState,
  type CompiledPrankTimeline,
  type EvaluatedNotification,
  type EvaluatedPhotoPicker,
  type EvaluatedPrankFrameState,
  type KeyboardMode,
  type VisibleThreadMessage,
} from './prankTimeline';
import {
  DEFAULT_PRANK_ENDING,
  DEFAULT_PRANK_REALISM,
  DEFAULT_PRANK_STAGING,
  PRANK_BACKDROP_CATALOG,
  PRANK_FONT_SIZE_CATALOG,
  PRANK_HAND_SKIN_TONES,
  type PrankContact,
  type PrankHandSkinTone,
  type PrankMessageFontSize,
  type PrankReaction,
  type PrankRealismSettings,
  type PrankReelProject,
  type PrankStagingSettings,
} from './prankTypes';

export const PRANK_CANVAS_WIDTH = 1080;
export const PRANK_CANVAS_HEIGHT = 1920;

export type LoadedPrankImageMap = Map<string, HTMLImageElement | HTMLCanvasElement | ImageBitmap>;

const FONT_STACK = '-apple-system, BlinkMacSystemFont, "SF Pro Display", "SF Pro Text", "Segoe UI", Roboto, Helvetica, Arial, sans-serif';

let cachedScreenCanvas: HTMLCanvasElement | null = null;
let cachedScreenCtx: CanvasRenderingContext2D | null = null;

function getOffscreenScreenBuffer(): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } | null {
  if (typeof document === 'undefined') return null;
  if (!cachedScreenCanvas) {
    cachedScreenCanvas = document.createElement('canvas');
    cachedScreenCanvas.width = PRANK_CANVAS_WIDTH;
    cachedScreenCanvas.height = PRANK_CANVAS_HEIGHT;
    cachedScreenCtx = cachedScreenCanvas.getContext('2d');
  }
  if (!cachedScreenCtx) return null;
  return { canvas: cachedScreenCanvas, ctx: cachedScreenCtx };
}

function getFontMetrics(size: PrankMessageFontSize | undefined) {
  return (
    PRANK_FONT_SIZE_CATALOG.find(item => item.id === size) ??
    PRANK_FONT_SIZE_CATALOG.find(item => item.id === 'reels') ??
    PRANK_FONT_SIZE_CATALOG[0]
  );
}

function getSkinTonePalette(tone: PrankHandSkinTone | undefined) {
  return (
    PRANK_HAND_SKIN_TONES.find(item => item.id === tone) ??
    PRANK_HAND_SKIN_TONES[1]
  );
}

function easeOutCubic(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return 1 - Math.pow(1 - c, 3);
}

function easeInOutCubic(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c < 0.5 ? 4 * c * c * c : 1 - Math.pow(-2 * c + 2, 3) / 2;
}

function easeOutBack(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  const c1 = 1.35;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(c - 1, 3) + c1 * Math.pow(c - 1, 2);
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function drawImageCover(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement | HTMLCanvasElement | ImageBitmap | undefined,
  x: number,
  y: number,
  w: number,
  h: number,
  zoom = 1,
  fallbackLabel = '',
): void {
  if (!img) {
    const grad = ctx.createLinearGradient(x, y, x + w, y + h);
    grad.addColorStop(0, '#1F2430');
    grad.addColorStop(1, '#12151C');
    ctx.fillStyle = grad;
    ctx.fillRect(x, y, w, h);
    if (fallbackLabel) {
      ctx.fillStyle = '#9CA3AF';
      ctx.font = `600 28px ${FONT_STACK}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(fallbackLabel.slice(0, 36), x + w / 2, y + h / 2);
    }
    return;
  }

  const iw = 'naturalWidth' in img ? img.naturalWidth || img.width : img.width;
  const ih = 'naturalHeight' in img ? img.naturalHeight || img.height : img.height;
  if (!iw || !ih) return;

  const scale = Math.max(w / iw, h / ih) * zoom;
  const dw = iw * scale;
  const dh = ih * scale;
  const dx = x + (w - dw) / 2;
  const dy = y + (h - dh) / 2;
  ctx.drawImage(img, dx, dy, dw, dh);
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
): string[] {
  const paragraphs = text.split('\n');
  const lines: string[] = [];

  for (const paragraph of paragraphs) {
    const words = paragraph.split(/\s+/).filter(Boolean);
    if (words.length === 0) {
      lines.push('');
      continue;
    }
    let current = words[0];
    for (let i = 1; i < words.length; i += 1) {
      const candidate = `${current} ${words[i]}`;
      if (ctx.measureText(candidate).width <= maxWidth) {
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

function resolveContactAvatarImage(
  project: PrankReelProject,
  contact: PrankContact,
  images: LoadedPrankImageMap,
): HTMLImageElement | HTMLCanvasElement | ImageBitmap | undefined {
  const named = images.get(`__contact_avatar__:${contact.name}`);
  if (named) return named;
  if (contact.name === project.contact.name) {
    return images.get('__contact_avatar__');
  }
  return undefined;
}

function drawStatusBar(
  ctx: CanvasRenderingContext2D,
  clockText: string,
  realism: PrankRealismSettings,
): void {
  ctx.save();
  // Time on left
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `600 34px ${FONT_STACK}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(clockText, 78, 56);

  // Subtle iOS Dynamic Island pill centered at top
  if (realism.showDynamicIsland) {
    const diW = 248;
    const diH = 64;
    const diX = (PRANK_CANVAS_WIDTH - diW) / 2;
    const diY = 24;
    ctx.fillStyle = '#050507';
    drawRoundedRectPath(ctx, diX, diY, diW, diH, 32);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.08)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    // Subtle front lens reflection dot inside right side of island
    ctx.fillStyle = '#141B29';
    ctx.beginPath();
    ctx.arc(diX + diW - 42, diY + diH / 2, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(90, 140, 255, 0.25)';
    ctx.beginPath();
    ctx.arc(diX + diW - 45, diY + diH / 2 - 3, 3.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Cellular signal bars (4 bars)
  const sigX = 816;
  const sigBaseY = 68;
  for (let i = 0; i < 4; i += 1) {
    const barH = 12 + i * 5.5;
    ctx.fillStyle = i < 3 ? '#FFFFFF' : 'rgba(255,255,255,0.45)';
    drawRoundedRectPath(ctx, sigX + i * 11, sigBaseY - barH, 7, barH, 2.5);
    ctx.fill();
  }

  // Carrier indicator (Wi-Fi arcs OR 5G/LTE text)
  if (realism.carrierLabel === 'Wi-Fi') {
    const wifiX = 900;
    const wifiY = 66;
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 4.2;
    ctx.lineCap = 'round';
    [10, 18, 26].forEach(radius => {
      ctx.beginPath();
      ctx.arc(wifiX, wifiY, radius, Math.PI * 1.22, Math.PI * 1.78);
      ctx.stroke();
    });
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(wifiX, wifiY - 2, 3.2, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `700 25px ${FONT_STACK}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(realism.carrierLabel, 900, 56);
  }

  // Battery icon with dynamic fill & authentic low-battery red tint
  const batX = 946;
  const batY = 41;
  const batW = 62;
  const batH = 30;
  const pct = Math.max(5, Math.min(100, realism.batteryPercent));
  const fillColor = pct <= 20 ? '#FF3B30' : pct <= 30 ? '#FFCC00' : '#FFFFFF';

  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 3;
  drawRoundedRectPath(ctx, batX, batY, batW, batH, 9);
  ctx.stroke();

  const innerMaxW = batW - 9;
  const fillW = Math.max(8, (innerMaxW * pct) / 100);
  ctx.fillStyle = fillColor;
  drawRoundedRectPath(ctx, batX + 4.5, batY + 4.5, fillW, batH - 9, 4.5);
  ctx.fill();

  if (pct <= 25) {
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `700 18px ${FONT_STACK}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(pct), batX + batW / 2, batY + batH / 2 + 0.5);
  }

  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  drawRoundedRectPath(ctx, batX + batW + 3, batY + 10, 4.5, 10, 2);
  ctx.fill();

  ctx.restore();
}

function drawContactAvatarCircle(
  ctx: CanvasRenderingContext2D,
  project: PrankReelProject,
  contact: PrankContact,
  images: LoadedPrankImageMap,
  cx: number,
  cy: number,
  radius: number,
): void {
  const avatarImg = resolveContactAvatarImage(project, contact, images);
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.closePath();
  ctx.clip();
  if (avatarImg) {
    drawImageCover(ctx, avatarImg, cx - radius, cy - radius, radius * 2, radius * 2);
  } else {
    const avGrad = ctx.createLinearGradient(cx - radius * 0.4, cy - radius, cx + radius * 0.4, cy + radius);
    avGrad.addColorStop(0, '#9DA6B6');
    avGrad.addColorStop(0.55, contact.avatarColor || '#5E6472');
    avGrad.addColorStop(1, '#2D313B');
    ctx.fillStyle = avGrad;
    ctx.fillRect(cx - radius, cy - radius, radius * 2, radius * 2);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `600 ${Math.round(radius * 0.84)}px ${FONT_STACK}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(contact.avatarInitials || contact.name.charAt(0).toUpperCase(), cx, cy + 2);
  }
  ctx.restore();

  // Subtle rim polish
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,0.12)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function drawImessageHeader(
  ctx: CanvasRenderingContext2D,
  project: PrankReelProject,
  images: LoadedPrankImageMap,
  isOverlayMode: boolean,
  contact: PrankContact = project.contact,
): void {
  ctx.save();

  if (!isOverlayMode) {
    ctx.fillStyle = 'rgba(18, 18, 20, 0.96)';
    ctx.fillRect(0, 0, PRANK_CANVAS_WIDTH, 286);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.10)';
    ctx.fillRect(0, 285, PRANK_CANVAS_WIDTH, 1.5);
  } else {
    const grad = ctx.createLinearGradient(0, 0, 0, 330);
    grad.addColorStop(0, 'rgba(0, 0, 0, 0.72)');
    grad.addColorStop(0.75, 'rgba(0, 0, 0, 0.42)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, PRANK_CANVAS_WIDTH, 330);
  }

  // Left back chevron (<) + optional unread count pill
  const backY = 178;
  ctx.strokeStyle = '#0A84FF';
  ctx.lineWidth = 6.5;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(64, backY - 19);
  ctx.lineTo(44, backY);
  ctx.lineTo(64, backY + 19);
  ctx.stroke();

  if (contact.unreadBadge && contact.unreadBadge > 0) {
    const badgeText = String(contact.unreadBadge);
    ctx.font = `600 26px ${FONT_STACK}`;
    const bw = Math.max(58, ctx.measureText(badgeText).width + 28);
    ctx.fillStyle = '#0A84FF';
    drawRoundedRectPath(ctx, 74, backY - 21, bw, 42, 21);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(badgeText, 74 + bw / 2, backY + 1);
  }

  // Center circular contact avatar
  const avatarR = 46;
  const avatarCx = PRANK_CANVAS_WIDTH / 2;
  const avatarCy = 152;
  drawContactAvatarCircle(ctx, project, contact, images, avatarCx, avatarCy, avatarR);

  // Contact Name + subtle > chevron
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `600 30px ${FONT_STACK}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const nameText = contact.name;
  const nameWidth = ctx.measureText(nameText).width;
  ctx.fillText(nameText, avatarCx - 6, 224);

  ctx.strokeStyle = 'rgba(255,255,255,0.45)';
  ctx.lineWidth = 3.2;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const chevX = avatarCx + nameWidth / 2 + 4;
  ctx.beginPath();
  ctx.moveTo(chevX, 217);
  ctx.lineTo(chevX + 8, 224);
  ctx.lineTo(chevX, 231);
  ctx.stroke();

  // Optional subtitle (e.g., "Texas 🇺🇸")
  if (contact.subtitle) {
    ctx.fillStyle = 'rgba(235,235,245,0.68)';
    ctx.font = `500 22px ${FONT_STACK}`;
    ctx.fillText(contact.subtitle, avatarCx, 256);
  }

  // Right FaceTime Video Icon
  const ftX = 978;
  const ftY = 178;
  ctx.strokeStyle = '#0A84FF';
  ctx.lineWidth = 4.2;
  drawRoundedRectPath(ctx, ftX - 24, ftY - 17, 42, 34, 8);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(ftX + 19, ftY - 6);
  ctx.lineTo(ftX + 36, ftY - 15);
  ctx.lineTo(ftX + 36, ftY + 15);
  ctx.lineTo(ftX + 19, ftY + 6);
  ctx.closePath();
  ctx.stroke();

  ctx.restore();
}

function drawBubbleWithTail(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  side: 'left' | 'right',
  fillColor: string,
  hasTail: boolean,
  maxRadius = 40,
): void {
  const r = Math.min(maxRadius, h / 2, w / 2);
  ctx.save();
  ctx.fillStyle = fillColor;
  drawRoundedRectPath(ctx, x, y, w, h, r);
  ctx.fill();

  if (hasTail) {
    ctx.beginPath();
    if (side === 'right') {
      const bx = x + w;
      const by = y + h;
      ctx.moveTo(bx - 18, by - 2);
      ctx.quadraticCurveTo(bx + 2, by + 2, bx + 14, by - 2);
      ctx.quadraticCurveTo(bx + 1, by - 12, bx, by - 28);
      ctx.lineTo(bx - 18, by - 28);
      ctx.closePath();
    } else {
      const bx = x;
      const by = y + h;
      ctx.moveTo(bx + 18, by - 2);
      ctx.quadraticCurveTo(bx - 2, by + 2, bx - 14, by - 2);
      ctx.quadraticCurveTo(bx - 1, by - 12, bx, by - 28);
      ctx.lineTo(bx + 18, by - 28);
      ctx.closePath();
    }
    ctx.fill();
  }
  ctx.restore();
}

function drawTypingIndicator(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  timeMs: number,
  scale = 1,
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  drawBubbleWithTail(ctx, 0, 0, 134, 72, 'left', '#262629', false);
  // Classic iOS small trailing dots at bottom-left
  ctx.fillStyle = '#262629';
  ctx.beginPath();
  ctx.arc(6, 66, 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(-7, 76, 6, 0, Math.PI * 2);
  ctx.fill();

  // Three pulsing dots
  for (let i = 0; i < 3; i += 1) {
    const wave = 0.5 + 0.5 * Math.sin(timeMs / 170 - i * 1.05);
    const alpha = 0.35 + wave * 0.6;
    const dy = -wave * 5;
    ctx.fillStyle = `rgba(216, 216, 224, ${alpha.toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(38 + i * 29, 36 + dy, 9.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

type MeasuredMessageLayout = {
  msg: VisibleThreadMessage;
  width: number;
  height: number;
  lines: string[];
  photoW: number;
  photoH: number;
};

function measureThreadMessages(
  ctx: CanvasRenderingContext2D,
  messages: VisibleThreadMessage[],
  project: PrankReelProject,
): MeasuredMessageLayout[] {
  const fontSpec = getFontMetrics(project.realism?.messageFontSize);
  const maxBubbleTextW = fontSpec.maxWidth;
  const padX = fontSpec.padX;
  const padY = fontSpec.padY;
  const lineH = fontSpec.lineHeight;

  ctx.font = `400 ${fontSpec.px}px ${FONT_STACK}`;
  const photoMap = new Map(project.photos.map(p => [p.id, p]));

  return messages.map(msg => {
    if (msg.kind === 'photo') {
      const asset = msg.photoId ? photoMap.get(msg.photoId) : undefined;
      const ratio = asset?.aspectRatio === '9:16' ? 9 / 16 : asset?.aspectRatio === '1:1' ? 1 : 3 / 4;
      const photoW = asset?.aspectRatio === '9:16' ? 470 : 540;
      const photoH = Math.min(680, Math.max(360, Math.round(photoW / ratio)));
      return {
        msg,
        width: photoW,
        height: photoH,
        lines: [],
        photoW,
        photoH,
      };
    }

    const lines = wrapTextLines(ctx, msg.text ?? '', maxBubbleTextW);
    const widest = lines.reduce((max, line) => Math.max(max, ctx.measureText(line).width), 0);
    const minW = Math.round(fontSpec.px * 2.55);
    const width = Math.max(minW, Math.min(maxBubbleTextW + padX * 2, Math.ceil(widest + padX * 2)));
    const minH = Math.round(lineH + padY * 1.45);
    const height = Math.max(minH, lines.length * lineH + padY * 2 - 6);
    return { msg, width, height, lines, photoW: 0, photoH: 0 };
  });
}

function drawTapbackBadge(
  ctx: CanvasRenderingContext2D,
  reaction: PrankReaction,
  popProgress: number,
  x: number,
  y: number,
  bubbleW: number,
  isMe: boolean,
  badgeScale = 1,
): void {
  if (reaction === 'none' || popProgress <= 0.02) return;
  const pop = easeOutBack(popProgress) * badgeScale;
  const badgeCx = isMe ? x + 14 : x + bubbleW - 14;
  const badgeCy = y - 14;
  const badgeR = 30;
  const badgeFill = reaction === 'heart' ? '#FF2D55' : isMe ? '#2C2C2E' : '#0A84FF';

  ctx.save();
  ctx.translate(badgeCx, badgeCy);
  ctx.scale(pop, pop);

  ctx.shadowColor = 'rgba(0,0,0,0.45)';
  ctx.shadowBlur = 12;
  ctx.shadowOffsetY = 4;
  ctx.fillStyle = badgeFill;
  ctx.beginPath();
  ctx.arc(0, 0, badgeR, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = '#000000';
  ctx.lineWidth = 4;
  ctx.stroke();

  ctx.fillStyle = badgeFill;
  ctx.beginPath();
  ctx.arc(isMe ? -14 : 14, 24, 7.5, 0, Math.PI * 2);
  ctx.fill();

  const glyphMap: Record<Exclude<PrankReaction, 'none'>, string> = {
    haha: 'HA',
    exclamation: '!!',
    question: '?',
    heart: '♥',
    'thumbs-down': '👎',
  };
  ctx.fillStyle = '#FFFFFF';
  ctx.font = reaction === 'haha'
    ? `800 22px ${FONT_STACK}`
    : reaction === 'thumbs-down'
      ? `400 28px ${FONT_STACK}`
      : `800 32px ${FONT_STACK}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(glyphMap[reaction], 0, 1);

  ctx.restore();
}

function drawMessageThread(
  ctx: CanvasRenderingContext2D,
  project: PrankReelProject,
  state: EvaluatedPrankFrameState,
  images: LoadedPrankImageMap,
  areaTop: number,
  areaBottom: number,
): void {
  const fontSpec = getFontMetrics(project.realism?.messageFontSize);
  const scaleFactor = Math.min(1.25, Math.max(1, fontSpec.px / 38));
  const bubbleRadius = Math.round(36 + (fontSpec.px - 35) * 0.35);
  const layouts = measureThreadMessages(ctx, state.messages, project);
  const showTimestampHeader = project.format === 'ios-keyboard';
  const headerBlockH = showTimestampHeader ? 98 : 26;
  const sameSenderGap = Math.round(10 * scaleFactor);
  const switchSenderGap = Math.round(26 * scaleFactor);

  // Smooth scroll height calculation: newly arriving bubble glides smoothly into viewport!
  let totalContentH = headerBlockH;
  layouts.forEach((item, idx) => {
    const prev = layouts[idx - 1];
    const gap = idx === 0 ? 0 : (prev?.msg.sender === item.msg.sender ? sameSenderGap : switchSenderGap);
    const smoothFactor = idx === layouts.length - 1 ? 0.35 + 0.65 * easeOutCubic(item.msg.popProgress) : 1;
    totalContentH += (gap + item.height) * smoothFactor;
  });
  if (state.receiptText) {
    totalContentH += 38;
  }
  if (state.incomingTyping) {
    totalContentH += (layouts.length > 0 ? 24 : 0) + Math.round(86 * scaleFactor);
  }
  totalContentH += 28;

  const viewportH = areaBottom - areaTop;
  const scrollOffset = Math.max(0, totalContentH - viewportH);

  ctx.save();
  ctx.beginPath();
  ctx.rect(0, areaTop, PRANK_CANVAS_WIDTH, viewportH);
  ctx.clip();

  let cursorY = areaTop - scrollOffset;

  if (showTimestampHeader) {
    ctx.fillStyle = '#8E8E93';
    ctx.font = `500 24px ${FONT_STACK}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('iMessage', PRANK_CANVAS_WIDTH / 2, cursorY + 30);
    ctx.font = `600 24px ${FONT_STACK}`;
    ctx.fillText(state.threadTimestampText || project.contact.threadTimestamp || 'Today 11:53 PM', PRANK_CANVAS_WIDTH / 2, cursorY + 64);
    cursorY += headerBlockH;
  } else {
    cursorY += headerBlockH;
  }

  const photoMeta = new Map(project.photos.map(p => [p.id, p]));
  const sideMargin = fontSpec.id === 'jumbo' ? 28 : 34;

  layouts.forEach((item, idx) => {
    const prev = layouts[idx - 1];
    const gap = idx === 0 ? 0 : (prev?.msg.sender === item.msg.sender ? sameSenderGap : switchSenderGap);
    cursorY += gap;

    const isMe = item.msg.sender === 'me';
    const pop = easeOutBack(item.msg.popProgress);
    const alpha = Math.min(1, item.msg.popProgress * 2.2);
    const scale = 0.88 + 0.12 * pop;
    const x = isMe ? PRANK_CANVAS_WIDTH - sideMargin - item.width : sideMargin;
    const y = cursorY;

    if (y + item.height >= areaTop - 90 && y <= areaBottom + 90) {
      ctx.save();
      ctx.globalAlpha = alpha;
      const pivotX = isMe ? x + item.width : x;
      const pivotY = y + item.height;
      ctx.translate(pivotX, pivotY);
      ctx.scale(scale, scale);
      ctx.translate(-pivotX, -pivotY);

      if (item.msg.kind === 'photo') {
        const img = item.msg.photoId ? images.get(item.msg.photoId) : undefined;
        const label = item.msg.photoId ? (photoMeta.get(item.msg.photoId)?.label ?? 'Photo') : 'Photo';
        ctx.save();
        ctx.shadowColor = 'rgba(0,0,0,0.45)';
        ctx.shadowBlur = 24;
        ctx.shadowOffsetY = 8;
        drawRoundedRectPath(ctx, x, y, item.photoW, item.photoH, 34);
        ctx.fillStyle = '#1C1C1E';
        ctx.fill();
        ctx.restore();

        ctx.save();
        drawRoundedRectPath(ctx, x, y, item.photoW, item.photoH, 34);
        ctx.clip();
        drawImageCover(ctx, img, x, y, item.photoW, item.photoH, 1, label);
        ctx.restore();

        ctx.strokeStyle = 'rgba(255,255,255,0.12)';
        ctx.lineWidth = 2;
        drawRoundedRectPath(ctx, x, y, item.photoW, item.photoH, 34);
        ctx.stroke();
      } else {
        const bubbleColor = isMe ? '#0A84FF' : '#262629';
        drawBubbleWithTail(ctx, x, y, item.width, item.height, isMe ? 'right' : 'left', bubbleColor, item.msg.hasTail, bubbleRadius);
        ctx.fillStyle = '#FFFFFF';
        ctx.font = `400 ${fontSpec.px}px ${FONT_STACK}`;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        const textBlockH = item.lines.length * fontSpec.lineHeight;
        const startTextY = y + Math.max(fontSpec.padY - 4, (item.height - textBlockH) / 2 + (fontSpec.lineHeight - fontSpec.px) * 0.25);
        item.lines.forEach((line, lineIdx) => {
          ctx.fillText(line, x + fontSpec.padX, startTextY + lineIdx * fontSpec.lineHeight);
        });
      }

      if (item.msg.reaction !== 'none' && item.msg.reactionPop > 0.02) {
        drawTapbackBadge(ctx, item.msg.reaction, item.msg.reactionPop, x, y, item.width, isMe, Math.min(1.18, scaleFactor));
      }

      ctx.restore();
    }

    cursorY += item.height;
  });

  // Authentic subtle iMessage "Delivered" / "Read HH:MM" receipt under final outgoing message
  if (state.receiptText && layouts.length > 0) {
    ctx.fillStyle = '#8E8E93';
    ctx.font = `600 24px ${FONT_STACK}`;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'top';
    ctx.fillText(state.receiptText, PRANK_CANVAS_WIDTH - sideMargin - 6, cursorY + 8);
    cursorY += 38;
  }

  if (state.incomingTyping) {
    cursorY += layouts.length > 0 ? 24 : 0;
    drawTypingIndicator(ctx, sideMargin + 6, cursorY, state.timeMs, Math.min(1.18, scaleFactor));
  }

  ctx.restore();
}

function drawComposerBar(
  ctx: CanvasRenderingContext2D,
  state: EvaluatedPrankFrameState,
  images: LoadedPrankImageMap,
  topY: number,
): void {
  ctx.save();
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, topY, PRANK_CANVAS_WIDTH, 114);

  const centerY = topY + 57;

  // Left "+" circular button
  const plusCx = 66;
  ctx.fillStyle = state.photoPicker && state.photoPicker.openProgress > 0.15 ? '#0A84FF' : '#2C2C2E';
  ctx.beginPath();
  ctx.arc(plusCx, centerY, 33, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = state.photoPicker && state.photoPicker.openProgress > 0.15 ? '#FFFFFF' : '#AEAEB2';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(plusCx - 14, centerY);
  ctx.lineTo(plusCx + 14, centerY);
  ctx.moveTo(plusCx, centerY - 14);
  ctx.lineTo(plusCx, centerY + 14);
  ctx.stroke();

  // Pill composer field
  const pillX = 122;
  const pillW = 924;
  const pillH = 78;
  const pillY = centerY - pillH / 2;

  ctx.fillStyle = '#0B0B0D';
  ctx.strokeStyle = '#38383A';
  ctx.lineWidth = 2.5;
  drawRoundedRectPath(ctx, pillX, pillY, pillW, pillH, 39);
  ctx.fill();
  ctx.stroke();

  // Photo preview pill inside composer when selected from Recents
  if (state.photoPicker?.selectedPhotoId) {
    const thumbImg = images.get(state.photoPicker.selectedPhotoId);
    const thumbX = pillX + 20;
    const thumbY = pillY + 11;
    const thumbSize = 56;
    ctx.save();
    drawRoundedRectPath(ctx, thumbX, thumbY, thumbSize, thumbSize, 12);
    ctx.clip();
    drawImageCover(ctx, thumbImg, thumbX, thumbY, thumbSize, thumbSize);
    ctx.restore();
    ctx.fillStyle = 'rgba(0,0,0,0.75)';
    ctx.beginPath();
    ctx.arc(thumbX + thumbSize - 2, thumbY + 4, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `700 16px ${FONT_STACK}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('×', thumbX + thumbSize - 2, thumbY + 5);

    ctx.fillStyle = '#8E8E93';
    ctx.font = `400 30px ${FONT_STACK}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('Add comment...', thumbX + thumbSize + 18, centerY + 1);
  } else if (state.composerText.length > 0) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(pillX + 24, pillY + 6, pillW - 108, pillH - 12);
    ctx.clip();

    ctx.fillStyle = '#FFFFFF';
    ctx.font = `400 34px ${FONT_STACK}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    const maxInlineW = pillW - 126;
    const measuredW = ctx.measureText(state.composerText).width;
    const textX = measuredW > maxInlineW ? pillX + 28 - (measuredW - maxInlineW) : pillX + 28;
    ctx.fillText(state.composerText, textX, centerY + 1);

    if (Math.floor(state.timeMs / 480) % 2 === 0 || state.activeKey) {
      ctx.fillStyle = '#0A84FF';
      ctx.fillRect(textX + measuredW + 3, centerY - 21, 3.5, 42);
    }
    ctx.restore();
  } else {
    ctx.fillStyle = '#636366';
    ctx.font = `400 34px ${FONT_STACK}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('iMessage', pillX + 30, centerY + 1);
  }

  // Right side: Send Arrow button OR Dictation Mic
  const sendCx = pillX + pillW - 39;
  if (state.sendButtonActive) {
    const s = state.sendButtonPressed ? 0.88 : 1.0;
    ctx.save();
    ctx.translate(sendCx, centerY);
    ctx.scale(s, s);
    ctx.fillStyle = '#0A84FF';
    ctx.beginPath();
    ctx.arc(0, 0, 29, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(0, 12);
    ctx.lineTo(0, -12);
    ctx.moveTo(-10, -2);
    ctx.lineTo(0, -12);
    ctx.lineTo(10, -2);
    ctx.stroke();
    ctx.restore();
  } else {
    ctx.strokeStyle = '#636366';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    drawRoundedRectPath(ctx, sendCx - 8, centerY - 17, 16, 24, 8);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(sendCx, centerY - 2, 14, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(sendCx, centerY + 12);
    ctx.lineTo(sendCx, centerY + 19);
    ctx.stroke();
  }

  ctx.restore();
}

const QWERTY_ROWS: readonly (readonly string[])[] = [
  ['q', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p'],
  ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l'],
  ['z', 'x', 'c', 'v', 'b', 'n', 'm'],
];

const NUM_ROWS: readonly (readonly string[])[] = [
  ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'],
  ['-', '/', ':', ';', '(', ')', '$', '&', '@', '"'],
  ['.', ',', '?', '!', "'"],
];

function drawIosDarkKeyboard(
  ctx: CanvasRenderingContext2D,
  mode: KeyboardMode,
  suggestions: [string, string, string],
  activeKey: string | null,
  activeKeyPop: number,
  topY: number,
): void {
  ctx.save();
  const kbH = PRANK_CANVAS_HEIGHT - topY;
  ctx.fillStyle = '#1C1C1E';
  ctx.fillRect(0, topY, PRANK_CANVAS_WIDTH, kbH);

  // Dynamic predictive suggestion bar
  const sugH = 74;
  ctx.fillStyle = '#18181A';
  ctx.fillRect(0, topY, PRANK_CANVAS_WIDTH, sugH);
  ctx.fillStyle = '#E5E5EA';
  ctx.font = `400 30px ${FONT_STACK}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  suggestions.forEach((word, idx) => {
    const cx = (PRANK_CANVAS_WIDTH / 3) * (idx + 0.5);
    ctx.fillText(word, cx, topY + sugH / 2);
    if (idx > 0) {
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      ctx.fillRect((PRANK_CANVAS_WIDTH / 3) * idx, topY + 18, 2, sugH - 36);
      ctx.fillStyle = '#E5E5EA';
    }
  });

  const rows = mode === '123' ? NUM_ROWS : QWERTY_ROWS;
  const isShift = mode === 'shift';
  const keyH = 98;
  const rowGap = 18;
  const keyGap = 12;
  const row1Y = topY + sugH + 12;

  let loupeTarget: { x: number; y: number; w: number; h: number; label: string } | null = null;

  const drawKeycap = (
    x: number,
    y: number,
    w: number,
    h: number,
    label: string,
    kind: 'char' | 'func' | 'shift-active',
    isPressed: boolean,
    fontSize = 42,
  ) => {
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    drawRoundedRectPath(ctx, x, y + 3, w, h, 14);
    ctx.fill();

    if (kind === 'shift-active') {
      ctx.fillStyle = '#FFFFFF';
    } else if (kind === 'func') {
      ctx.fillStyle = isPressed ? '#58585C' : '#3A3A3C';
    } else {
      ctx.fillStyle = isPressed ? '#6C6C70' : '#4E4E52';
    }
    drawRoundedRectPath(ctx, x, y, w, h, 14);
    ctx.fill();

    ctx.fillStyle = kind === 'shift-active' ? '#111113' : '#FFFFFF';
    ctx.font = `${kind === 'func' ? '500' : '400'} ${fontSize}px ${FONT_STACK}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, x + w / 2, y + h / 2 + 1);
    ctx.restore();
  };

  // Row 1 (10 keys)
  const r1Pad = 14;
  const r1KeyW = (PRANK_CANVAS_WIDTH - r1Pad * 2 - keyGap * 9) / 10;
  rows[0].forEach((k, idx) => {
    const x = r1Pad + idx * (r1KeyW + keyGap);
    const label = isShift ? k.toUpperCase() : k;
    const pressed = activeKey === k;
    drawKeycap(x, row1Y, r1KeyW, keyH, label, 'char', pressed);
    if (pressed) loupeTarget = { x, y: row1Y, w: r1KeyW, h: keyH, label };
  });

  // Row 2
  const row2Y = row1Y + keyH + rowGap;
  const r2Count = rows[1].length;
  const r2KeyW = r1KeyW;
  const r2TotalW = r2Count * r2KeyW + (r2Count - 1) * keyGap;
  const r2StartX = (PRANK_CANVAS_WIDTH - r2TotalW) / 2;
  rows[1].forEach((k, idx) => {
    const x = r2StartX + idx * (r2KeyW + keyGap);
    const label = isShift ? k.toUpperCase() : k;
    const pressed = activeKey === k;
    drawKeycap(x, row2Y, r2KeyW, keyH, label, 'char', pressed);
    if (pressed) loupeTarget = { x, y: row2Y, w: r2KeyW, h: keyH, label };
  });

  // Row 3
  const row3Y = row2Y + keyH + rowGap;
  const sideFuncW = 128;
  drawKeycap(
    r1Pad,
    row3Y,
    sideFuncW,
    keyH,
    mode === '123' ? '#+=' : '⇧',
    isShift ? 'shift-active' : 'func',
    false,
    mode === '123' ? 32 : 42,
  );
  drawKeycap(
    PRANK_CANVAS_WIDTH - r1Pad - sideFuncW,
    row3Y,
    sideFuncW,
    keyH,
    '⌫',
    'func',
    false,
    38,
  );

  const r3Count = rows[2].length;
  const r3AvailW = PRANK_CANVAS_WIDTH - r1Pad * 2 - sideFuncW * 2 - 44;
  const r3KeyW = (r3AvailW - (r3Count - 1) * keyGap) / r3Count;
  const r3StartX = r1Pad + sideFuncW + 22;
  rows[2].forEach((k, idx) => {
    const x = r3StartX + idx * (r3KeyW + keyGap);
    const label = isShift ? k.toUpperCase() : k;
    const pressed = activeKey === k;
    drawKeycap(x, row3Y, r3KeyW, keyH, label, 'char', pressed);
    if (pressed) loupeTarget = { x, y: row3Y, w: r3KeyW, h: keyH, label };
  });

  // Row 4
  const row4Y = row3Y + keyH + rowGap;
  const numBtnW = 236;
  const retBtnW = 236;
  const spaceW = PRANK_CANVAS_WIDTH - r1Pad * 2 - numBtnW - retBtnW - keyGap * 2;
  drawKeycap(r1Pad, row4Y, numBtnW, keyH, mode === '123' ? 'ABC' : '123', 'func', false, 34);
  drawKeycap(r1Pad + numBtnW + keyGap, row4Y, spaceW, keyH, 'space', 'char', activeKey === 'space', 34);
  drawKeycap(PRANK_CANVAS_WIDTH - r1Pad - retBtnW, row4Y, retBtnW, keyH, 'return', 'func', false, 34);

  // Bottom emoji & dictation icons
  const bottomIconY = row4Y + keyH + 46;
  ctx.save();
  ctx.strokeStyle = '#AEAEB2';
  ctx.fillStyle = '#AEAEB2';
  ctx.lineWidth = 3.5;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const smX = 88;
  ctx.beginPath();
  ctx.arc(smX, bottomIconY, 22, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(smX - 8, bottomIconY - 5, 2.8, 0, Math.PI * 2);
  ctx.arc(smX + 8, bottomIconY - 5, 2.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(smX, bottomIconY + 1, 11, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.stroke();

  const micX = PRANK_CANVAS_WIDTH - 88;
  drawRoundedRectPath(ctx, micX - 9, bottomIconY - 22, 18, 28, 9);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(micX, bottomIconY - 3, 17, 0.12 * Math.PI, 0.88 * Math.PI);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(micX, bottomIconY + 14);
  ctx.lineTo(micX, bottomIconY + 23);
  ctx.moveTo(micX - 10, bottomIconY + 23);
  ctx.lineTo(micX + 10, bottomIconY + 23);
  ctx.stroke();
  ctx.restore();

  // Raised iOS key-press preview loupe directly over active letter key
  if (loupeTarget && activeKeyPop > 0.05) {
    const t = loupeTarget as { x: number; y: number; w: number; h: number; label: string };
    const lw = Math.max(122, t.w + 34);
    const lh = 136;
    const lx = Math.max(8, Math.min(PRANK_CANVAS_WIDTH - lw - 8, t.x + (t.w - lw) / 2));
    const ly = t.y - lh + 10;

    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.6)';
    ctx.shadowBlur = 22;
    ctx.shadowOffsetY = 6;
    ctx.fillStyle = '#6E6E73';
    drawRoundedRectPath(ctx, lx, ly, lw, lh, 22);
    ctx.fill();
    drawRoundedRectPath(ctx, t.x, t.y - 6, t.w, t.h + 6, 14);
    ctx.fill();
    ctx.restore();

    ctx.fillStyle = '#FFFFFF';
    ctx.font = `500 66px ${FONT_STACK}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(t.label, lx + lw / 2, ly + lh / 2 - 4);
  }

  // iOS Home Indicator pill
  ctx.fillStyle = '#FFFFFF';
  drawRoundedRectPath(ctx, (PRANK_CANVAS_WIDTH - 386) / 2, PRANK_CANVAS_HEIGHT - 26, 386, 11, 5.5);
  ctx.fill();

  ctx.restore();
}

function drawRecentsPhotoPicker(
  ctx: CanvasRenderingContext2D,
  picker: EvaluatedPhotoPicker,
  images: LoadedPrankImageMap,
  baseTopY: number,
): void {
  const ease = easeOutCubic(picker.openProgress);
  if (ease <= 0.01) return;

  const drawerH = PRANK_CANVAS_HEIGHT - baseTopY;
  const offsetY = (1 - ease) * drawerH;
  const y0 = baseTopY + offsetY;

  ctx.save();
  ctx.beginPath();
  ctx.rect(0, baseTopY, PRANK_CANVAS_WIDTH, drawerH);
  ctx.clip();

  ctx.fillStyle = '#18181A';
  drawRoundedRectPath(ctx, 0, y0, PRANK_CANVAS_WIDTH, drawerH + 30, 28);
  ctx.fill();

  ctx.fillStyle = 'rgba(255,255,255,0.28)';
  drawRoundedRectPath(ctx, (PRANK_CANVAS_WIDTH - 92) / 2, y0 + 14, 92, 9, 4.5);
  ctx.fill();

  ctx.fillStyle = '#FFFFFF';
  ctx.font = `700 34px ${FONT_STACK}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('Recents', 34, y0 + 68);

  ctx.fillStyle = '#0A84FF';
  ctx.font = `500 32px ${FONT_STACK}`;
  ctx.textAlign = 'right';
  ctx.fillText('All Photos', PRANK_CANVAS_WIDTH - 34, y0 + 68);

  // 3x2 camera roll thumbnail grid (all 6 slots guaranteed non-empty)
  const gridTop = y0 + 108;
  const cols = 3;
  const rows = 2;
  const gap = 6;
  const cellW = (PRANK_CANVAS_WIDTH - gap * (cols - 1)) / cols;
  const cellH = Math.min(256, (drawerH - 148 - gap) / rows);

  // Resolve fallback loaded image so even if a decoy fails network load, no blank "Photo" box ever appears
  const loadedFallbackIds = picker.gridPhotoIds.filter(id => images.has(id));

  for (let idx = 0; idx < 6; idx += 1) {
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    const cx = col * (cellW + gap);
    const cy = gridTop + row * (cellH + gap);
    const photoId = picker.gridPhotoIds[idx];
    const directImg = photoId ? images.get(photoId) : undefined;
    const img = directImg ?? (loadedFallbackIds.length > 0 ? images.get(loadedFallbackIds[idx % loadedFallbackIds.length]) : undefined);
    const isSelected = Boolean(photoId && picker.selectedPhotoId === photoId && idx === picker.gridPhotoIds.indexOf(photoId));

    ctx.save();
    ctx.beginPath();
    ctx.rect(cx, cy, cellW, cellH);
    ctx.clip();
    drawImageCover(ctx, img, cx, cy, cellW, cellH, isSelected ? 1.05 : 1.0, '');
    if (isSelected) {
      ctx.fillStyle = 'rgba(10, 132, 255, 0.16)';
      ctx.fillRect(cx, cy, cellW, cellH);
    }
    ctx.restore();

    if (isSelected) {
      ctx.strokeStyle = '#0A84FF';
      ctx.lineWidth = 6;
      ctx.strokeRect(cx + 3, cy + 3, cellW - 6, cellH - 6);

      const pop = easeOutBack(picker.selectProgress);
      const badgeCx = cx + cellW - 38;
      const badgeCy = cy + cellH - 38;
      ctx.save();
      ctx.translate(badgeCx, badgeCy);
      ctx.scale(pop, pop);
      ctx.fillStyle = '#0A84FF';
      ctx.beginPath();
      ctx.arc(0, 0, 24, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 3.5;
      ctx.stroke();

      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(-10, 1);
      ctx.lineTo(-3, 8);
      ctx.lineTo(11, -8);
      ctx.stroke();
      ctx.restore();
    } else {
      ctx.strokeStyle = 'rgba(255,255,255,0.65)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(cx + cellW - 34, cy + cellH - 34, 18, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  ctx.fillStyle = '#FFFFFF';
  drawRoundedRectPath(ctx, (PRANK_CANVAS_WIDTH - 386) / 2, PRANK_CANVAS_HEIGHT - 26, 386, 11, 5.5);
  ctx.fill();

  ctx.restore();
}

function drawNotificationBanner(ctx: CanvasRenderingContext2D, notif: EvaluatedNotification): void {
  const ease = easeOutCubic(notif.progress);
  if (ease <= 0.01) return;

  const w = 1012;
  const h = 152;
  const x = (PRANK_CANVAS_WIDTH - w) / 2;
  const y = -170 + ease * 284;

  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.55)';
  ctx.shadowBlur = 32;
  ctx.shadowOffsetY = 12;
  ctx.fillStyle = 'rgba(38, 38, 42, 0.96)';
  drawRoundedRectPath(ctx, x, y, w, h, 38);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.14)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();

  const iconX = x + 28;
  const iconY = y + (h - 86) / 2;
  ctx.save();
  const iconGrad = ctx.createLinearGradient(iconX, iconY, iconX + 86, iconY + 86);
  iconGrad.addColorStop(0, '#34C759');
  iconGrad.addColorStop(1, '#0A84FF');
  ctx.fillStyle = iconGrad;
  drawRoundedRectPath(ctx, iconX, iconY, 86, 86, 22);
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `800 42px ${FONT_STACK}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText((notif.app || 'M').charAt(0).toUpperCase(), iconX + 43, iconY + 45);
  ctx.restore();

  const textX = iconX + 110;
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `700 31px ${FONT_STACK}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(notif.title || notif.app, textX, y + 34);

  ctx.fillStyle = 'rgba(235,235,245,0.6)';
  ctx.font = `400 26px ${FONT_STACK}`;
  ctx.textAlign = 'right';
  ctx.fillText('now', x + w - 34, y + 36);

  ctx.fillStyle = 'rgba(255,255,255,0.88)';
  ctx.font = `400 29px ${FONT_STACK}`;
  ctx.textAlign = 'left';
  const maxSubW = w - 180;
  const subLines = wrapTextLines(ctx, notif.subtitle, maxSubW).slice(0, 2);
  subLines.forEach((line, idx) => {
    ctx.fillText(line, textX, y + 76 + idx * 34);
  });
}

function drawHookMontageFrame(
  ctx: CanvasRenderingContext2D,
  state: EvaluatedPrankFrameState,
  images: LoadedPrankImageMap,
  project: PrankReelProject,
): void {
  const img = state.hookPhotoId ? images.get(state.hookPhotoId) : undefined;
  const zoom = 1.015 + state.hookClipProgress * 0.075;
  const photoIndex = Math.max(0, project.hook.photoIds.indexOf(state.hookPhotoId ?? ''));
  const photo = project.photos.find(item => item.id === state.hookPhotoId);
  const clipCount = Math.max(1, project.hook.photoIds.length);
  const edgeFade = Math.min(1, state.hookClipProgress * 7, (1 - state.hookClipProgress) * 7);

  ctx.save();
  ctx.globalAlpha = 0.72 + edgeFade * 0.28;
  drawImageCover(ctx, img, 0, 0, PRANK_CANVAS_WIDTH, PRANK_CANVAS_HEIGHT, zoom, 'Scene visual');

  const vig = ctx.createLinearGradient(0, 0, 0, PRANK_CANVAS_HEIGHT);
  vig.addColorStop(0, 'rgba(0,0,0,0.48)');
  vig.addColorStop(0.32, 'rgba(0,0,0,0.04)');
  vig.addColorStop(0.56, 'rgba(0,0,0,0.10)');
  vig.addColorStop(1, 'rgba(0,0,0,0.78)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, PRANK_CANVAS_WIDTH, PRANK_CANVAS_HEIGHT);

  const kicker = `THE STORY SO FAR  ·  ${String(photoIndex + 1).padStart(2, '0')} / ${String(clipCount).padStart(2, '0')}`;
  ctx.font = `700 25px ${FONT_STACK}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  const kickerW = ctx.measureText(kicker).width + 42;
  ctx.fillStyle = 'rgba(0,0,0,0.58)';
  drawRoundedRectPath(ctx, 54, 104, kickerW, 54, 27);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.fillText(kicker, 76, 131);

  if (state.hookCaption.trim()) {
    const caption = state.hookCaption.trim();
    ctx.font = `800 62px ${FONT_STACK}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.miterLimit = 2;
    const lines = wrapTextLines(ctx, caption, PRANK_CANVAS_WIDTH * 0.82).slice(0, 4);
    const lineH = 78;
    const cardX = 46;
    const cardY = 1190;
    const cardW = PRANK_CANVAS_WIDTH - 92;
    const cardH = 112 + lines.length * lineH;
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.38)';
    ctx.shadowBlur = 28;
    ctx.shadowOffsetY = 10;
    ctx.fillStyle = 'rgba(8,10,14,0.78)';
    drawRoundedRectPath(ctx, cardX, cardY, cardW, cardH, 30);
    ctx.fill();
    ctx.restore();

    ctx.fillStyle = '#FFFFFF';
    lines.forEach((line, idx) => {
      ctx.fillText(line, cardX + 34, cardY + 58 + idx * lineH);
    });

    if (photo?.label) {
      ctx.font = `600 25px ${FONT_STACK}`;
      ctx.fillStyle = 'rgba(219,228,242,0.9)';
      ctx.textAlign = 'left';
      ctx.fillText(photo.label.toUpperCase(), cardX + 34, cardY + cardH - 27);
    }
  }

  const trackX = 54;
  const trackY = PRANK_CANVAS_HEIGHT - 74;
  const trackW = PRANK_CANVAS_WIDTH - 108;
  const gap = 9;
  const segmentW = (trackW - gap * (clipCount - 1)) / clipCount;
  for (let index = 0; index < clipCount; index += 1) {
    const x = trackX + index * (segmentW + gap);
    ctx.fillStyle = index < photoIndex
      ? '#FFFFFF'
      : index === photoIndex
        ? 'rgba(255,255,255,0.96)'
        : 'rgba(255,255,255,0.38)';
    drawRoundedRectPath(ctx, x, trackY, segmentW, 8, 4);
    ctx.fill();
    if (index === photoIndex) {
      ctx.fillStyle = '#0A84FF';
      drawRoundedRectPath(ctx, x, trackY, segmentW * state.hookClipProgress, 8, 4);
      ctx.fill();
    }
  }

  ctx.restore();
}

function drawChatListScreen(
  ctx: CanvasRenderingContext2D,
  project: PrankReelProject,
  state: EvaluatedPrankFrameState,
  images: LoadedPrankImageMap,
  highlightedChatId: string,
  tapPulse = 0,
): void {
  const realism = project.realism ?? DEFAULT_PRANK_REALISM;
  ctx.save();
  ctx.fillStyle = '#08090b';
  ctx.fillRect(0, 0, PRANK_CANVAS_WIDTH, PRANK_CANVAS_HEIGHT);

  drawStatusBar(ctx, state.clockText, realism);

  ctx.fillStyle = '#0A84FF';
  ctx.font = `500 30px ${FONT_STACK}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText('Edit', 48, 174);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = `700 62px ${FONT_STACK}`;
  ctx.fillText('Messages', 48, 258);

  ctx.fillStyle = '#1E1E22';
  drawRoundedRectPath(ctx, 48, 298, 984, 74, 22);
  ctx.fill();
  ctx.fillStyle = '#8E8E93';
  ctx.font = `400 30px ${FONT_STACK}`;
  ctx.fillText('Search', 94, 346);

  // Small search magnifying glass glyph
  ctx.strokeStyle = '#8E8E93';
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.arc(74, 334, 10, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(81, 342);
  ctx.lineTo(88, 349);
  ctx.stroke();

  const contacts: Array<{ id: string; contact: PrankContact }> = [
    { id: 'primary', contact: project.contact },
    ...(project.chatContacts ?? []),
  ];

  contacts.forEach(({ id, contact }, index) => {
    const y = 414 + index * 158;
    const avatarX = 116;
    const avatarY = y + 48;
    const avatarR = 48;
    const isSelected = id === highlightedChatId;

    if (isSelected) {
      const highlightAlpha = 0.24 + tapPulse * 0.24;
      ctx.fillStyle = `rgba(10, 132, 255, ${highlightAlpha.toFixed(2)})`;
      drawRoundedRectPath(ctx, 28, y - 14, 1024, 136, 24);
      ctx.fill();

      // Subtle touch ripple on the row when tapping in
      if (tapPulse > 0.08) {
        const ripR = 32 + tapPulse * 72;
        ctx.fillStyle = `rgba(255, 255, 255, ${(0.18 * (1 - tapPulse * 0.65)).toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(580, y + 52, ripR, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    drawContactAvatarCircle(ctx, project, contact, images, avatarX, avatarY, avatarR);

    // Unread blue dot next to target thread
    if (isSelected) {
      ctx.fillStyle = '#0A84FF';
      ctx.beginPath();
      ctx.arc(46, avatarY, 10, 0, Math.PI * 2);
      ctx.fill();
    }

    const threadMessages = project.beats.filter(
      beat => (beat.chatId ?? 'primary') === id && (beat.kind === 'text' || beat.kind === 'photo'),
    );
    const last = threadMessages[threadMessages.length - 1];
    const preview = last?.kind === 'photo' ? 'Attachment: 1 Photo' : (last?.text ?? 'No messages yet');

    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.font = `600 35px ${FONT_STACK}`;
    ctx.fillText(contact.name, 194, y + 42);

    ctx.fillStyle = '#A1A1AA';
    ctx.font = `400 28px ${FONT_STACK}`;
    ctx.fillText(preview.length > 44 ? preview.slice(0, 41) + '…' : preview, 194, y + 86);

    ctx.fillStyle = '#8E8E93';
    ctx.font = `400 24px ${FONT_STACK}`;
    ctx.textAlign = 'right';
    ctx.fillText(state.clockText, 1010, y + 42);

    ctx.strokeStyle = 'rgba(255,255,255,0.09)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(194, y + 122);
    ctx.lineTo(1030, y + 122);
    ctx.stroke();
  });

  // Home indicator pill
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  drawRoundedRectPath(ctx, (PRANK_CANVAS_WIDTH - 386) / 2, PRANK_CANVAS_HEIGHT - 26, 386, 11, 5.5);
  ctx.fill();
  ctx.restore();
}

function drawChatThreadLayer(
  ctx: CanvasRenderingContext2D,
  project: PrankReelProject,
  state: EvaluatedPrankFrameState,
  images: LoadedPrankImageMap,
  timeMs: number,
): void {
  const isOverlayMode = project.format === 'overlay-bg';
  const realism = project.realism ?? DEFAULT_PRANK_REALISM;

  if (isOverlayMode) {
    const bgImg = state.backgroundPhotoId ? images.get(state.backgroundPhotoId) : undefined;
    const slowZoom = 1.03 + 0.04 * Math.sin(timeMs / 9000);
    drawImageCover(ctx, bgImg, -12, -12, PRANK_CANVAS_WIDTH + 24, PRANK_CANVAS_HEIGHT + 24, slowZoom);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.74)';
    ctx.fillRect(-16, -16, PRANK_CANVAS_WIDTH + 32, PRANK_CANVAS_HEIGHT + 32);
  } else {
    ctx.fillStyle = '#000000';
    ctx.fillRect(-16, -16, PRANK_CANVAS_WIDTH + 32, PRANK_CANVAS_HEIGHT + 32);
  }

  const keyboardVisible = !isOverlayMode && state.keyboardVisible;
  const composerTopY = isOverlayMode ? 1172 : (keyboardVisible ? 1172 : 1740);
  const keyboardTopY = 1286;
  const threadTopY = isOverlayMode ? 310 : 288;
  const threadBottomY = isOverlayMode ? PRANK_CANVAS_HEIGHT - 120 : composerTopY - 6;

  drawMessageThread(ctx, project, state, images, threadTopY, threadBottomY);
  drawImessageHeader(ctx, project, images, isOverlayMode, state.activeContact);
  drawStatusBar(ctx, state.clockText, realism);

  if (!isOverlayMode) {
    drawComposerBar(ctx, state, images, composerTopY);
    if (keyboardVisible) {
      drawIosDarkKeyboard(
        ctx,
        state.keyboardMode,
        state.keyboardSuggestions,
        state.activeKey,
        state.activeKeyPop,
        keyboardTopY,
      );
    }
    if (state.photoPicker) {
      drawRecentsPhotoPicker(ctx, state.photoPicker, images, keyboardTopY);
    }
  } else {
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    drawRoundedRectPath(ctx, (PRANK_CANVAS_WIDTH - 386) / 2, PRANK_CANVAS_HEIGHT - 28, 386, 11, 5.5);
    ctx.fill();
  }
}

function drawIncomingCallEndingScreen(
  ctx: CanvasRenderingContext2D,
  project: PrankReelProject,
  state: EvaluatedPrankFrameState,
  images: LoadedPrankImageMap,
): void {
  const ending = project.ending ?? DEFAULT_PRANK_ENDING;
  const realism = project.realism ?? DEFAULT_PRANK_REALISM;
  const entrance = easeOutCubic(Math.min(1, state.endingProgress / 0.14));
  const callerName = ending.callerName.trim() || state.activeContact.name;
  const callerSub = ending.callerSubtitle.trim() || 'mobile';

  ctx.save();
  // Rich iOS dark mesh call backdrop
  const bg = ctx.createLinearGradient(0, 0, PRANK_CANVAS_WIDTH, PRANK_CANVAS_HEIGHT);
  bg.addColorStop(0, '#101522');
  bg.addColorStop(0.45, '#192234');
  bg.addColorStop(1, '#090B10');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, PRANK_CANVAS_WIDTH, PRANK_CANVAS_HEIGHT);

  // Soft tinted ambient bloom behind caller
  const glow = ctx.createRadialGradient(PRANK_CANVAS_WIDTH / 2, 420, 40, PRANK_CANVAS_WIDTH / 2, 420, 620);
  glow.addColorStop(0, 'rgba(64, 134, 245, 0.28)');
  glow.addColorStop(0.55, 'rgba(24, 34, 58, 0.14)');
  glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, PRANK_CANVAS_WIDTH, PRANK_CANVAS_HEIGHT);

  ctx.globalAlpha = entrance;
  drawStatusBar(ctx, state.clockText, realism);

  // Contact avatar + subtle ringing halo
  const avatarY = 330;
  const pulse = (state.timeMs % 1200) / 1200;
  ctx.strokeStyle = `rgba(255, 255, 255, ${(0.28 * (1 - pulse)).toFixed(2)})`;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(PRANK_CANVAS_WIDTH / 2, avatarY, 96 + pulse * 54, 0, Math.PI * 2);
  ctx.stroke();

  drawContactAvatarCircle(ctx, project, state.activeContact, images, PRANK_CANVAS_WIDTH / 2, avatarY, 92);

  // Subtitle + giant caller name
  ctx.fillStyle = 'rgba(235, 235, 245, 0.76)';
  ctx.font = `500 34px ${FONT_STACK}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(callerSub, PRANK_CANVAS_WIDTH / 2, 488);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = `600 84px ${FONT_STACK}`;
  ctx.fillText(callerName.slice(0, 18), PRANK_CANVAS_WIDTH / 2, 576);

  // Secondary actions row (Remind Me / Message)
  const secY = 1280;
  const leftX = 278;
  const rightX = PRANK_CANVAS_WIDTH - 278;
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 4;

  // Alarm clock icon
  ctx.beginPath();
  ctx.arc(leftX, secY - 38, 22, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(leftX, secY - 48);
  ctx.lineTo(leftX, secY - 37);
  ctx.lineTo(leftX + 9, secY - 32);
  ctx.stroke();
  ctx.font = `500 28px ${FONT_STACK}`;
  ctx.fillText('Remind Me', leftX, secY + 18);

  // Message bubble icon
  drawRoundedRectPath(ctx, rightX - 24, secY - 58, 48, 36, 12);
  ctx.stroke();
  ctx.fillText('Message', rightX, secY + 18);

  // Primary buttons (Decline / Accept)
  const btnY = 1525;
  const btnR = 88;

  // Decline red button
  ctx.fillStyle = '#FF3B30';
  ctx.beginPath();
  ctx.arc(leftX, btnY, btnR, 0, Math.PI * 2);
  ctx.fill();
  // Phone-down handset vector
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 14;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(leftX, btnY + 34, 46, Math.PI * 1.24, Math.PI * 1.76);
  ctx.stroke();
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `500 32px ${FONT_STACK}`;
  ctx.fillText('Decline', leftX, btnY + 132);

  // Accept green button with live radar pulse
  const acceptPulse = (state.timeMs % 900) / 900;
  ctx.strokeStyle = `rgba(52, 199, 89, ${(0.55 * (1 - acceptPulse)).toFixed(2)})`;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(rightX, btnY, btnR + acceptPulse * 46, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = '#34C759';
  ctx.beginPath();
  ctx.arc(rightX, btnY, btnR, 0, Math.PI * 2);
  ctx.fill();
  // Tilted handset accept icon
  ctx.save();
  ctx.translate(rightX, btnY);
  ctx.rotate(-0.62);
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 14;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(0, -28, 44, Math.PI * 0.24, Math.PI * 0.76);
  ctx.stroke();
  ctx.restore();
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `500 32px ${FONT_STACK}`;
  ctx.fillText('Accept', rightX, btnY + 132);

  // Home indicator
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  drawRoundedRectPath(ctx, (PRANK_CANVAS_WIDTH - 386) / 2, PRANK_CANVAS_HEIGHT - 28, 386, 11, 5.5);
  ctx.fill();

  ctx.restore();
}

function drawPart2CliffhangerOverlay(
  ctx: CanvasRenderingContext2D,
  project: PrankReelProject,
  state: EvaluatedPrankFrameState,
): void {
  const ending = project.ending ?? DEFAULT_PRANK_ENDING;
  const fadeIn = easeOutCubic(Math.min(1, state.endingProgress / 0.22));
  const cardPop = 0.9 + 0.1 * easeOutBack(Math.min(1, state.endingProgress / 0.28));
  const headline = ending.cliffhangerText.trim() || 'PART 2? 👀';
  const sub = ending.cliffhangerSubtext.trim() || 'Comment what happens next';

  ctx.save();
  ctx.fillStyle = `rgba(4, 6, 12, ${(0.76 * fadeIn).toFixed(2)})`;
  ctx.fillRect(0, 0, PRANK_CANVAS_WIDTH, PRANK_CANVAS_HEIGHT);

  ctx.globalAlpha = fadeIn;
  ctx.translate(PRANK_CANVAS_WIDTH / 2, PRANK_CANVAS_HEIGHT / 2 - 40);
  ctx.scale(cardPop, cardPop);

  const cardW = 860;
  const cardH = 380;
  ctx.shadowColor = 'rgba(0,0,0,0.65)';
  ctx.shadowBlur = 44;
  ctx.shadowOffsetY = 18;
  ctx.fillStyle = 'rgba(18, 22, 32, 0.94)';
  drawRoundedRectPath(ctx, -cardW / 2, -cardH / 2, cardW, cardH, 38);
  ctx.fill();

  ctx.shadowBlur = 0;
  ctx.strokeStyle = 'rgba(255,255,255,0.16)';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  // Crisp top accent bar
  const barGrad = ctx.createLinearGradient(-140, 0, 140, 0);
  barGrad.addColorStop(0, '#0A84FF');
  barGrad.addColorStop(1, '#5AC8FA');
  ctx.fillStyle = barGrad;
  drawRoundedRectPath(ctx, -110, -cardH / 2 + 28, 220, 8, 4);
  ctx.fill();

  // Headline
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `800 72px ${FONT_STACK}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const lines = wrapTextLines(ctx, headline, cardW - 96).slice(0, 2);
  lines.forEach((line, idx) => {
    const offsetY = lines.length === 1 ? -22 : -56 + idx * 80;
    ctx.fillText(line, 0, offsetY);
  });

  // Subtext
  ctx.fillStyle = 'rgba(220, 228, 240, 0.86)';
  ctx.font = `500 34px ${FONT_STACK}`;
  const subLines = wrapTextLines(ctx, sub, cardW - 110).slice(0, 2);
  subLines.forEach((line, idx) => {
    ctx.fillText(line, 0, 84 + idx * 44);
  });

  ctx.restore();
}

function drawPhoneScreenPass(
  ctx: CanvasRenderingContext2D,
  project: PrankReelProject,
  state: EvaluatedPrankFrameState,
  images: LoadedPrankImageMap,
  timeMs: number,
): void {
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, PRANK_CANVAS_WIDTH, PRANK_CANVAS_HEIGHT);

  if (state.phase === 'hook') {
    drawHookMontageFrame(ctx, state, images, project);
    ctx.restore();
    return;
  }

  // Smooth 3-stage iOS chat-switch navigation transition
  if (state.chatSwitch) {
    const sw = state.chatSwitch;
    if (sw.phase === 'slide-back') {
      const p = easeOutCubic(sw.progress / 0.28);
      drawChatListScreen(ctx, project, state, images, sw.fromChatId, 0);
      ctx.fillStyle = `rgba(0,0,0,${(0.32 * (1 - p)).toFixed(2)})`;
      ctx.fillRect(0, 0, PRANK_CANVAS_WIDTH, PRANK_CANVAS_HEIGHT);

      ctx.save();
      ctx.translate(p * PRANK_CANVAS_WIDTH, 0);
      ctx.shadowColor = 'rgba(0,0,0,0.55)';
      ctx.shadowBlur = 32;
      drawChatThreadLayer(ctx, project, state, images, timeMs);
      ctx.restore();
    } else if (sw.phase === 'inbox-tap') {
      const localP = (sw.progress - 0.28) / 0.44;
      const tapPulse = localP > 0.35 ? easeOutCubic((localP - 0.35) / 0.65) : 0;
      drawChatListScreen(ctx, project, state, images, sw.toChatId, tapPulse);
    } else {
      const p = easeOutCubic((sw.progress - 0.72) / 0.28);
      ctx.save();
      ctx.translate(-90 * p, 0);
      drawChatListScreen(ctx, project, state, images, sw.toChatId, 1);
      ctx.restore();
      ctx.fillStyle = `rgba(0,0,0,${(0.35 * p).toFixed(2)})`;
      ctx.fillRect(0, 0, PRANK_CANVAS_WIDTH, PRANK_CANVAS_HEIGHT);

      ctx.save();
      ctx.translate((1 - p) * PRANK_CANVAS_WIDTH, 0);
      ctx.shadowColor = 'rgba(0,0,0,0.6)';
      ctx.shadowBlur = 34;
      drawChatThreadLayer(ctx, project, state, images, timeMs);
      ctx.restore();
    }

    if (state.notification) {
      drawNotificationBanner(ctx, state.notification);
    }
    ctx.restore();
    return;
  }

  // Dramatic endings
  if (state.phase === 'ending') {
    if (state.endingType === 'incoming-call') {
      // Blend from chat into incoming call smoothly
      if (state.endingProgress < 0.14) {
        drawChatThreadLayer(ctx, project, state, images, timeMs);
      }
      drawIncomingCallEndingScreen(ctx, project, state, images);
      ctx.restore();
      return;
    }

    if (state.endingType === 'part-2-card') {
      drawChatThreadLayer(ctx, project, state, images, timeMs);
      drawPart2CliffhangerOverlay(ctx, project, state);
      ctx.restore();
      return;
    }

    if (state.endingType === 'typing-suspense') {
      drawChatThreadLayer(ctx, project, state, images, timeMs);
      if (state.endingProgress >= 0.52 && state.endingProgress < 0.76) {
        const tensionP = (state.endingProgress - 0.52) / 0.24;
        const vig = ctx.createRadialGradient(
          PRANK_CANVAS_WIDTH / 2,
          PRANK_CANVAS_HEIGHT / 2,
          260,
          PRANK_CANVAS_WIDTH / 2,
          PRANK_CANVAS_HEIGHT / 2,
          1040,
        );
        vig.addColorStop(0, 'rgba(0,0,0,0)');
        vig.addColorStop(1, `rgba(0,0,0,${(0.55 * tensionP).toFixed(2)})`);
        ctx.fillStyle = vig;
        ctx.fillRect(0, 0, PRANK_CANVAS_WIDTH, PRANK_CANVAS_HEIGHT);
      } else if (state.endingProgress >= 0.76) {
        const cutAlpha = easeInOutCubic((state.endingProgress - 0.76) / 0.18);
        ctx.fillStyle = `rgba(0,0,0,${cutAlpha.toFixed(3)})`;
        ctx.fillRect(0, 0, PRANK_CANVAS_WIDTH, PRANK_CANVAS_HEIGHT);
      }
      ctx.restore();
      return;
    }
  }

  // Standard live chat view
  drawChatThreadLayer(ctx, project, state, images, timeMs);

  if (state.showChatList) {
    drawChatListScreen(ctx, project, state, images, state.activeChatId, 0);
  }

  if (state.notification) {
    drawNotificationBanner(ctx, state.notification);
  }

  ctx.restore();
}

function drawStageBackdrop(
  ctx: CanvasRenderingContext2D,
  staging: PrankStagingSettings,
  state: EvaluatedPrankFrameState,
  images: LoadedPrankImageMap,
): void {
  const backdropImg = images.get(`__backdrop__:${staging.backdrop}`);
  ctx.save();
  if (backdropImg) {
    const bgZoom = 1.08 + Math.max(0, state.cameraZoom - 1) * 0.42;
    const parallaxX = -state.cameraPanX * 0.45;
    const parallaxY = -state.cameraPanY * 0.45;
    drawImageCover(
      ctx,
      backdropImg,
      parallaxX - 24,
      parallaxY - 24,
      PRANK_CANVAS_WIDTH + 48,
      PRANK_CANVAS_HEIGHT + 48,
      bgZoom,
    );
  } else {
    const grad = ctx.createRadialGradient(540, 860, 80, 540, 960, 1280);
    grad.addColorStop(0, '#222836');
    grad.addColorStop(0.6, '#10131C');
    grad.addColorStop(1, '#06070B');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, PRANK_CANVAS_WIDTH, PRANK_CANVAS_HEIGHT);
  }

  // Subtle dark cinematic depth vignette so the glowing iPhone OLED pops sharply
  const vig = ctx.createRadialGradient(
    PRANK_CANVAS_WIDTH / 2,
    PRANK_CANVAS_HEIGHT * 0.46,
    240,
    PRANK_CANVAS_WIDTH / 2,
    PRANK_CANVAS_HEIGHT * 0.5,
    1180,
  );
  vig.addColorStop(0, 'rgba(0, 0, 0, 0.10)');
  vig.addColorStop(0.7, 'rgba(0, 0, 0, 0.36)');
  vig.addColorStop(1, 'rgba(0, 0, 0, 0.68)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, PRANK_CANVAS_WIDTH, PRANK_CANVAS_HEIGHT);
  ctx.restore();
}

function drawPovHandBackLayer(
  ctx: CanvasRenderingContext2D,
  phoneX: number,
  phoneY: number,
  phoneW: number,
  phoneH: number,
  skinTone: PrankHandSkinTone,
): void {
  const skin = getSkinTonePalette(skinTone);
  ctx.save();

  // Deep shadow cast by wrist/hand onto the lifestyle backdrop
  ctx.shadowColor = 'rgba(0, 0, 0, 0.58)';
  ctx.shadowBlur = 46;
  ctx.shadowOffsetX = -10;
  ctx.shadowOffsetY = 24;

  // Lower right wrist & palm silhouette cradling bottom-right of iPhone
  const wristGrad = ctx.createLinearGradient(
    phoneX + phoneW * 0.32,
    phoneY + phoneH - 180,
    phoneX + phoneW + 240,
    phoneY + phoneH + 340,
  );
  wristGrad.addColorStop(0, skin.mid);
  wristGrad.addColorStop(0.45, skin.base);
  wristGrad.addColorStop(1, skin.shadow);

  ctx.fillStyle = wristGrad;
  ctx.beginPath();
  ctx.moveTo(phoneX + phoneW * 0.18, phoneY + phoneH - 40);
  ctx.bezierCurveTo(
    phoneX + phoneW * 0.38,
    phoneY + phoneH + 170,
    phoneX + phoneW * 0.65,
    phoneY + phoneH + 340,
    phoneX + phoneW + 320,
    phoneY + phoneH + 420,
  );
  ctx.lineTo(phoneX + phoneW + 380, phoneY + phoneH * 0.48);
  ctx.bezierCurveTo(
    phoneX + phoneW + 170,
    phoneY + phoneH * 0.52,
    phoneX + phoneW + 46,
    phoneY + phoneH * 0.60,
    phoneX + phoneW - 20,
    phoneY + phoneH * 0.68,
  );
  ctx.closePath();
  ctx.fill();

  // Supporting fingers behind the left edge of the iPhone (knuckles peeking out)
  const fingerYs = [0.27, 0.41, 0.55, 0.69];
  fingerYs.forEach((ratio, idx) => {
    const fy = phoneY + phoneH * ratio;
    const protrude = idx === 0 ? 34 : idx === 1 ? 40 : idx === 2 ? 36 : 26;
    const fh = idx === 3 ? 96 : 114;

    const fGrad = ctx.createLinearGradient(phoneX - protrude, fy, phoneX + 24, fy + fh);
    fGrad.addColorStop(0, skin.shadow);
    fGrad.addColorStop(0.42, skin.base);
    fGrad.addColorStop(0.85, skin.mid);
    fGrad.addColorStop(1, skin.shadow);

    ctx.fillStyle = fGrad;
    drawRoundedRectPath(ctx, phoneX - protrude, fy, protrude + 44, fh, 46);
    ctx.fill();
  });

  ctx.restore();
}

function drawPovHandFrontLayer(
  ctx: CanvasRenderingContext2D,
  phoneX: number,
  phoneY: number,
  phoneW: number,
  phoneH: number,
  skinTone: PrankHandSkinTone,
  thumbActivity: number,
): void {
  const skin = getSkinTonePalette(skinTone);
  ctx.save();

  // 1) Left-rail wrapped fingertips (strictly hugging the titanium bezel, never blocking bubbles!)
  const leftTips = [
    { ratio: 0.285, h: 102, reach: 17, angle: 0.05 },
    { ratio: 0.425, h: 108, reach: 20, angle: 0.03 },
    { ratio: 0.565, h: 104, reach: 18, angle: -0.02 },
    { ratio: 0.70, h: 88, reach: 14, angle: -0.06 },
  ];

  leftTips.forEach(tip => {
    const ty = phoneY + phoneH * tip.ratio;
    ctx.save();
    ctx.translate(phoneX, ty + tip.h / 2);
    ctx.rotate(tip.angle);

    // Subtle contact shadow cast onto bezel edge
    ctx.shadowColor = 'rgba(0, 0, 0, 0.52)';
    ctx.shadowBlur = 16;
    ctx.shadowOffsetX = 6;
    ctx.shadowOffsetY = 5;

    const tipGrad = ctx.createLinearGradient(-34, -tip.h / 2, tip.reach, tip.h / 2);
    tipGrad.addColorStop(0, skin.shadow);
    tipGrad.addColorStop(0.32, skin.mid);
    tipGrad.addColorStop(0.72, skin.highlight);
    tipGrad.addColorStop(1, skin.base);

    ctx.fillStyle = tipGrad;
    drawRoundedRectPath(ctx, -38, -tip.h / 2, 38 + tip.reach, tip.h, tip.h * 0.46);
    ctx.fill();

    // Subtle cool OLED screen light rim along inner edge of fingertip
    ctx.shadowBlur = 0;
    const rimGrad = ctx.createLinearGradient(tip.reach - 10, 0, tip.reach + 2, 0);
    rimGrad.addColorStop(0, 'rgba(160, 210, 255, 0)');
    rimGrad.addColorStop(1, 'rgba(160, 210, 255, 0.24)');
    ctx.fillStyle = rimGrad;
    drawRoundedRectPath(ctx, tip.reach - 10, -tip.h * 0.36, 10, tip.h * 0.72, 5);
    ctx.fill();

    ctx.restore();
  });

  // 2) Right-side organic thumb + lower-right palm grip (flexes subtly when typing/sending)
  const flex = easeOutCubic(thumbActivity);
  const thumbAnchorX = phoneX + phoneW + 14;
  const thumbAnchorY = phoneY + phoneH * 0.785;

  ctx.save();
  ctx.translate(thumbAnchorX, thumbAnchorY);
  ctx.rotate(-0.46 - flex * 0.08);
  ctx.translate(-flex * 14, -flex * 8);

  // Soft contact shadow onto the titanium rail and corner glass
  ctx.shadowColor = 'rgba(0, 0, 0, 0.54)';
  ctx.shadowBlur = 28;
  ctx.shadowOffsetX = -10;
  ctx.shadowOffsetY = 8;

  // Sculpted thumb pad & palm base
  const thumbGrad = ctx.createLinearGradient(-56, -86, 150, 120);
  thumbGrad.addColorStop(0, skin.highlight);
  thumbGrad.addColorStop(0.36, skin.base);
  thumbGrad.addColorStop(0.75, skin.mid);
  thumbGrad.addColorStop(1, skin.shadow);

  ctx.fillStyle = thumbGrad;
  ctx.beginPath();
  ctx.moveTo(160, -40);
  ctx.bezierCurveTo(60, -82, -16, -78, -42, -32);
  ctx.bezierCurveTo(-56, -6, -48, 36, -18, 56);
  ctx.bezierCurveTo(22, 82, 84, 118, 185, 190);
  ctx.lineTo(240, 20);
  ctx.closePath();
  ctx.fill();

  // Subtle manicured thumbnail glint near thumb tip
  ctx.shadowBlur = 0;
  ctx.fillStyle = skin.nail;
  ctx.globalAlpha = 0.42;
  ctx.beginPath();
  ctx.ellipse(-26, -18, 14, 22, 0.25, 0, Math.PI * 2);
  ctx.fill();

  // Soft thumb knuckle crease highlight
  ctx.globalAlpha = 0.22;
  ctx.strokeStyle = skin.highlight;
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(22, -34);
  ctx.quadraticCurveTo(34, 4, 24, 34);
  ctx.stroke();

  // Cool OLED screen glow bouncing softly off inner edge of thumb
  ctx.globalAlpha = 1;
  const bounceGrad = ctx.createLinearGradient(-48, -16, -12, -8);
  bounceGrad.addColorStop(0, 'rgba(135, 195, 255, 0.24)');
  bounceGrad.addColorStop(1, 'rgba(135, 195, 255, 0)');
  ctx.fillStyle = bounceGrad;
  ctx.beginPath();
  ctx.ellipse(-34, -6, 16, 42, 0.14, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
  ctx.restore();
}

function drawPhysicalIphoneChassis(
  ctx: CanvasRenderingContext2D,
  screenCanvas: HTMLCanvasElement,
  phoneX: number,
  phoneY: number,
  phoneW: number,
  phoneH: number,
  bezel: number,
  tiltDeg: number,
  isStudioTilt: boolean,
): void {
  const outerR = 76;
  const innerR = Math.max(46, outerR - bezel);
  const screenX = phoneX + bezel;
  const screenY = phoneY + bezel;
  const screenW = phoneW - bezel * 2;
  const screenH = phoneH - bezel * 2;

  ctx.save();

  // Side hardware buttons (left: Action + Vol Up + Vol Down; right: Side Power)
  ctx.fillStyle = '#52555E';
  // Action button
  drawRoundedRectPath(ctx, phoneX - 6, phoneY + 230, 7, 56, 3);
  ctx.fill();
  // Volume Up & Down
  drawRoundedRectPath(ctx, phoneX - 6, phoneY + 322, 7, 102, 3);
  ctx.fill();
  drawRoundedRectPath(ctx, phoneX - 6, phoneY + 448, 7, 102, 3);
  ctx.fill();
  // Right Side Power button
  drawRoundedRectPath(ctx, phoneX + phoneW - 1, phoneY + 360, 7, 142, 3);
  ctx.fill();

  // Multi-layered ambient phone drop shadow
  ctx.save();
  ctx.shadowColor = isStudioTilt ? 'rgba(0, 0, 0, 0.68)' : 'rgba(0, 0, 0, 0.72)';
  ctx.shadowBlur = isStudioTilt ? 74 : 58;
  ctx.shadowOffsetX = isStudioTilt ? 18 : 10;
  ctx.shadowOffsetY = isStudioTilt ? 34 : 22;
  ctx.fillStyle = '#181A20';
  drawRoundedRectPath(ctx, phoneX, phoneY, phoneW, phoneH, outerR);
  ctx.fill();
  ctx.restore();

  // Brushed Natural/Dark Titanium outer metallic frame
  const titaniumGrad = ctx.createLinearGradient(phoneX, phoneY, phoneX + phoneW, phoneY + phoneH);
  titaniumGrad.addColorStop(0, '#6A6E78');
  titaniumGrad.addColorStop(0.18, '#3B3E47');
  titaniumGrad.addColorStop(0.5, '#252830');
  titaniumGrad.addColorStop(0.82, '#4A4E59');
  titaniumGrad.addColorStop(1, '#2D3038');
  ctx.fillStyle = titaniumGrad;
  drawRoundedRectPath(ctx, phoneX, phoneY, phoneW, phoneH, outerR);
  ctx.fill();

  // Inner black OLED bezel ring
  ctx.fillStyle = '#050507';
  drawRoundedRectPath(ctx, phoneX + 6, phoneY + 6, phoneW - 12, phoneH - 12, outerR - 5);
  ctx.fill();

  // Subtle specular metallic outer edge highlight
  ctx.strokeStyle = isStudioTilt ? 'rgba(220, 232, 255, 0.34)' : 'rgba(255, 255, 255, 0.22)';
  ctx.lineWidth = 2.5;
  drawRoundedRectPath(ctx, phoneX + 1.5, phoneY + 1.5, phoneW - 3, phoneH - 3, outerR - 1);
  ctx.stroke();

  // Clip inner OLED screen and blit Pass A crisp 1080x1920 iOS frame
  ctx.save();
  drawRoundedRectPath(ctx, screenX, screenY, screenW, screenH, innerR);
  ctx.clip();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(screenCanvas, 0, 0, PRANK_CANVAS_WIDTH, PRANK_CANVAS_HEIGHT, screenX, screenY, screenW, screenH);

  // Subtle diagonal tempered-glass reflection sheen (shifts delicately with tilt)
  const sheenShift = tiltDeg * 24;
  const glassSheen = ctx.createLinearGradient(
    screenX - 80 + sheenShift,
    screenY,
    screenX + screenW * 0.72 + sheenShift,
    screenY + screenH * 0.52,
  );
  glassSheen.addColorStop(0, 'rgba(255, 255, 255, 0.055)');
  glassSheen.addColorStop(0.28, 'rgba(255, 255, 255, 0.022)');
  glassSheen.addColorStop(0.55, 'rgba(255, 255, 255, 0)');
  glassSheen.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = glassSheen;
  ctx.fillRect(screenX, screenY, screenW, screenH);

  // Top glass rim hairline
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
  ctx.lineWidth = 2;
  drawRoundedRectPath(ctx, screenX + 1, screenY + 1, screenW - 2, screenH - 2, innerR - 1);
  ctx.stroke();
  ctx.restore();

  ctx.restore();
}

export function renderPrankFrame(
  ctx: CanvasRenderingContext2D,
  compiled: CompiledPrankTimeline,
  timeMs: number,
  images: LoadedPrankImageMap,
): EvaluatedPrankFrameState {
  const state = evaluatePrankFrameState(compiled, timeMs);
  const { project } = compiled;
  const staging = project.staging ?? DEFAULT_PRANK_STAGING;

  ctx.save();
  const scaleX = ctx.canvas.width / PRANK_CANVAS_WIDTH;
  const scaleY = ctx.canvas.height / PRANK_CANVAS_HEIGHT;
  ctx.setTransform(scaleX, 0, 0, scaleY, 0, 0);

  const offscreen = getOffscreenScreenBuffer();

  // Pass A: Render crisp 1080x1920 iOS phone screen
  if (offscreen) {
    drawPhoneScreenPass(offscreen.ctx, project, state, images, timeMs);
  } else {
    // Headless fallback if document is unavailable
    drawPhoneScreenPass(ctx, project, state, images, timeMs);
    ctx.restore();
    return state;
  }

  // Pass B: Stage composition (Fullscreen vs POV Hand vs Studio Tilt)
  if (staging.mode === 'fullscreen') {
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, PRANK_CANVAS_WIDTH, PRANK_CANVAS_HEIGHT);

    ctx.save();
    ctx.translate(PRANK_CANVAS_WIDTH / 2 + state.impactShakeX, PRANK_CANVAS_HEIGHT / 2 + state.impactShakeY);
    if (state.cameraTiltDeg !== 0) {
      ctx.rotate((state.cameraTiltDeg * Math.PI) / 180);
    }
    if (state.cameraZoom !== 1) {
      ctx.scale(state.cameraZoom, state.cameraZoom);
    }
    ctx.drawImage(
      offscreen.canvas,
      -PRANK_CANVAS_WIDTH / 2,
      -PRANK_CANVAS_HEIGHT / 2,
      PRANK_CANVAS_WIDTH,
      PRANK_CANVAS_HEIGHT,
    );
    ctx.restore();
    ctx.restore();
    return state;
  }

  // Physical Stage Mode (POV Hand OR Studio Tilt)
  drawStageBackdrop(ctx, staging, state, images);

  const isPovHand = staging.mode === 'pov-hand';
  const bezel = 22;
  const screenW = isPovHand ? 792 : 828;
  const screenH = Math.round((screenW * 16) / 9);
  const phoneW = screenW + bezel * 2;
  const phoneH = screenH + bezel * 2;
  const phoneX = (PRANK_CANVAS_WIDTH - phoneW) / 2;
  const phoneY = isPovHand ? 210 : 196;
  const baseTiltDeg = isPovHand ? -0.8 : -2.1;
  const totalTiltDeg = baseTiltDeg + state.cameraTiltDeg;

  ctx.save();
  const pivotX = PRANK_CANVAS_WIDTH / 2 + state.cameraPanX + state.impactShakeX;
  const pivotY = phoneY + phoneH / 2 + state.cameraPanY + state.impactShakeY;
  ctx.translate(pivotX, pivotY);
  ctx.rotate((totalTiltDeg * Math.PI) / 180);
  ctx.scale(state.cameraZoom, state.cameraZoom);
  ctx.translate(-PRANK_CANVAS_WIDTH / 2, -(phoneY + phoneH / 2));

  // Studio soft ambient floor glow beneath floating titanium iPhone
  if (!isPovHand) {
    const floorGlow = ctx.createRadialGradient(
      PRANK_CANVAS_WIDTH / 2,
      phoneY + phoneH + 56,
      30,
      PRANK_CANVAS_WIDTH / 2,
      phoneY + phoneH + 56,
      390,
    );
    floorGlow.addColorStop(0, 'rgba(10, 132, 255, 0.22)');
    floorGlow.addColorStop(0.55, 'rgba(10, 132, 255, 0.06)');
    floorGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = floorGlow;
    ctx.fillRect(0, phoneY + phoneH - 120, PRANK_CANVAS_WIDTH, 360);
  }

  // Layer 1: Back palm & knuckles behind iPhone chassis
  if (isPovHand) {
    drawPovHandBackLayer(ctx, phoneX, phoneY, phoneW, phoneH, staging.skinTone);
  }

  // Layer 2 & 3: Titanium iPhone chassis + clipped Pass A OLED screen + glass reflection
  drawPhysicalIphoneChassis(
    ctx,
    offscreen.canvas,
    phoneX,
    phoneY,
    phoneW,
    phoneH,
    bezel,
    totalTiltDeg,
    !isPovHand,
  );

  // Layer 4: Foreground fingertips on left rail & reactive right thumb on bottom-right rail
  if (isPovHand) {
    drawPovHandFrontLayer(ctx, phoneX, phoneY, phoneW, phoneH, staging.skinTone, state.thumbActivity);
  }

  ctx.restore();
  ctx.restore();
  return state;
}

export async function preloadPrankProjectImages(
  project: PrankReelProject,
): Promise<LoadedPrankImageMap> {
  const map: LoadedPrankImageMap = new Map();
  if (typeof Image === 'undefined') return map;

  const entries: Array<[string, string]> = [];
  if (project.contact.avatarUrl) entries.push(['__contact_avatar__', project.contact.avatarUrl]);
  for (const item of project.chatContacts ?? []) {
    if (item.contact.avatarUrl) entries.push([`__contact_avatar__:${item.contact.name}`, item.contact.avatarUrl]);
  }
  for (const photo of project.photos) {
    if (photo.imageUrl) entries.push([photo.id, photo.imageUrl]);
  }
  for (const decoy of project.decoyPhotos) {
    if (decoy.imageUrl) entries.push([decoy.id, decoy.imageUrl]);
  }
  // Preload all 4 staging backdrops so switching scenes live and exporting MP4 is instant
  for (const backdrop of PRANK_BACKDROP_CATALOG) {
    entries.push([`__backdrop__:${backdrop.id}`, backdrop.imageUrl]);
  }

  await Promise.all(
    entries.map(
      ([id, url]) =>
        new Promise<void>(resolve => {
          const img = new Image();
          img.crossOrigin = 'anonymous';
          img.onload = () => {
            map.set(id, img);
            resolve();
          };
          img.onerror = () => resolve();
          img.src = url;
        }),
    ),
  );

  return map;
}
