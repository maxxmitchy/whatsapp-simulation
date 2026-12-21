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
  DEFAULT_PRANK_REALISM,
  type PrankReaction,
  type PrankRealismSettings,
  type PrankContact,
  type PrankReelProject,
} from './prankTypes';

export const PRANK_CANVAS_WIDTH = 1080;
export const PRANK_CANVAS_HEIGHT = 1920;

export type LoadedPrankImageMap = Map<string, HTMLImageElement | HTMLCanvasElement | ImageBitmap>;

const FONT_STACK = '-apple-system, BlinkMacSystemFont, "SF Pro Display", "SF Pro Text", "Segoe UI", Roboto, Helvetica, Arial, sans-serif';

function easeOutCubic(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return 1 - Math.pow(1 - c, 3);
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

  // Battery percentage text inside pill when <= 30% or readable contrast
  if (pct <= 25) {
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `700 18px ${FONT_STACK}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(pct), batX + batW / 2, batY + batH / 2 + 0.5);
  }

  // Battery cap nub
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  drawRoundedRectPath(ctx, batX + batW + 3, batY + 10, 4.5, 10, 2);
  ctx.fill();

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

  if (contact.unreadBadge && project.contact.unreadBadge > 0) {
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
  const avatarImg = images.get(`__contact_avatar__:${contact.name}`) ?? images.get('__contact_avatar__');

  ctx.save();
  ctx.beginPath();
  ctx.arc(avatarCx, avatarCy, avatarR, 0, Math.PI * 2);
  ctx.closePath();
  ctx.clip();
  if (avatarImg) {
    drawImageCover(ctx, avatarImg, avatarCx - avatarR, avatarCy - avatarR, avatarR * 2, avatarR * 2);
  } else {
    const avGrad = ctx.createLinearGradient(avatarCx, avatarCy - avatarR, avatarCx, avatarCy + avatarR);
    avGrad.addColorStop(0, '#9CA3AF');
    avGrad.addColorStop(1, contact.avatarColor || '#5E6472');
    ctx.fillStyle = avGrad;
    ctx.fillRect(avatarCx - avatarR, avatarCy - avatarR, avatarR * 2, avatarR * 2);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `600 40px ${FONT_STACK}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(contact.avatarInitials || contact.name.charAt(0).toUpperCase(), avatarCx, avatarCy + 2);
  }
  ctx.restore();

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
): void {
  const r = Math.min(36, h / 2, w / 2);
  ctx.save();
  ctx.fillStyle = fillColor;
  drawRoundedRectPath(ctx, x, y, w, h, r);
  ctx.fill();

  if (hasTail) {
    ctx.beginPath();
    if (side === 'right') {
      const bx = x + w;
      const by = y + h;
      ctx.moveTo(bx - 16, by - 2);
      ctx.quadraticCurveTo(bx + 2, by + 2, bx + 13, by - 2);
      ctx.quadraticCurveTo(bx + 1, by - 11, bx, by - 26);
      ctx.lineTo(bx - 16, by - 26);
      ctx.closePath();
    } else {
      const bx = x;
      const by = y + h;
      ctx.moveTo(bx + 16, by - 2);
      ctx.quadraticCurveTo(bx - 2, by + 2, bx - 13, by - 2);
      ctx.quadraticCurveTo(bx - 1, by - 11, bx, by - 26);
      ctx.lineTo(bx + 16, by - 26);
      ctx.closePath();
    }
    ctx.fill();
  }
  ctx.restore();
}

function drawTypingIndicator(ctx: CanvasRenderingContext2D, x: number, y: number, timeMs: number): void {
  ctx.save();
  drawBubbleWithTail(ctx, x, y, 134, 72, 'left', '#262629', false);
  // Classic iOS small trailing dots at bottom-left
  ctx.fillStyle = '#262629';
  ctx.beginPath();
  ctx.arc(x + 6, y + 66, 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(x - 7, y + 76, 6, 0, Math.PI * 2);
  ctx.fill();

  // Three pulsing dots
  for (let i = 0; i < 3; i += 1) {
    const wave = 0.5 + 0.5 * Math.sin(timeMs / 170 - i * 1.05);
    const alpha = 0.35 + wave * 0.6;
    const dy = -wave * 5;
    ctx.fillStyle = `rgba(216, 216, 224, ${alpha.toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(x + 38 + i * 29, y + 36 + dy, 9.5, 0, Math.PI * 2);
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
  const maxBubbleTextW = 680;
  const padX = 32;
  const padY = 22;
  const lineH = 44;

  ctx.font = `400 35px ${FONT_STACK}`;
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
    const width = Math.max(94, Math.min(maxBubbleTextW + padX * 2, Math.ceil(widest + padX * 2)));
    const height = Math.max(72, lines.length * lineH + padY * 2 - 4);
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
): void {
  if (reaction === 'none' || popProgress <= 0.02) return;
  const pop = easeOutBack(popProgress);
  // Reaction sits on the opposite upper corner of the bubble just like iOS Messages
  const badgeCx = isMe ? x + 12 : x + bubbleW - 12;
  const badgeCy = y - 14;
  const badgeR = 30;
  const badgeFill = reaction === 'heart' ? '#FF2D55' : isMe ? '#2C2C2E' : '#0A84FF';

  ctx.save();
  ctx.translate(badgeCx, badgeCy);
  ctx.scale(pop, pop);

  // Subtle drop shadow + ring border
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

  // Classic iOS tiny tail dot beneath badge
  ctx.fillStyle = badgeFill;
  ctx.beginPath();
  ctx.arc(isMe ? -14 : 14, 24, 7.5, 0, Math.PI * 2);
  ctx.fill();

  // Glyph inside Tapback circle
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
  const layouts = measureThreadMessages(ctx, state.messages, project);
  const showTimestampHeader = project.format === 'ios-keyboard';
  const headerBlockH = showTimestampHeader ? 98 : 26;

  // Smooth scroll height calculation: newly arriving bubble glides smoothly into viewport!
  let totalContentH = headerBlockH;
  layouts.forEach((item, idx) => {
    const prev = layouts[idx - 1];
    const gap = idx === 0 ? 0 : (prev?.msg.sender === item.msg.sender ? 10 : 26);
    const smoothFactor = idx === layouts.length - 1 ? 0.35 + 0.65 * easeOutCubic(item.msg.popProgress) : 1;
    totalContentH += (gap + item.height) * smoothFactor;
  });
  if (state.receiptText) {
    totalContentH += 34;
  }
  if (state.incomingTyping) {
    totalContentH += (layouts.length > 0 ? 22 : 0) + 84;
  }
  totalContentH += 26;

  const viewportH = areaBottom - areaTop;
  const scrollOffset = Math.max(0, totalContentH - viewportH);

  ctx.save();
  ctx.beginPath();
  ctx.rect(0, areaTop, PRANK_CANVAS_WIDTH, viewportH);
  ctx.clip();

  let cursorY = areaTop - scrollOffset;

  if (showTimestampHeader) {
    ctx.fillStyle = '#8E8E93';
    ctx.font = `500 22px ${FONT_STACK}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('iMessage', PRANK_CANVAS_WIDTH / 2, cursorY + 30);
    ctx.font = `600 22px ${FONT_STACK}`;
    ctx.fillText(project.contact.threadTimestamp || 'Today 11:53 PM', PRANK_CANVAS_WIDTH / 2, cursorY + 62);
    cursorY += headerBlockH;
  } else {
    cursorY += headerBlockH;
  }

  const photoMeta = new Map(project.photos.map(p => [p.id, p]));

  layouts.forEach((item, idx) => {
    const prev = layouts[idx - 1];
    const gap = idx === 0 ? 0 : (prev?.msg.sender === item.msg.sender ? 10 : 26);
    cursorY += gap;

    const isMe = item.msg.sender === 'me';
    const pop = easeOutBack(item.msg.popProgress);
    const alpha = Math.min(1, item.msg.popProgress * 2.2);
    const scale = 0.88 + 0.12 * pop;
    const x = isMe ? PRANK_CANVAS_WIDTH - 36 - item.width : 36;
    const y = cursorY;

    if (y + item.height >= areaTop - 80 && y <= areaBottom + 80) {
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
        drawBubbleWithTail(ctx, x, y, item.width, item.height, isMe ? 'right' : 'left', bubbleColor, item.msg.hasTail);
        ctx.fillStyle = '#FFFFFF';
        ctx.font = `400 35px ${FONT_STACK}`;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        item.lines.forEach((line, lineIdx) => {
          ctx.fillText(line, x + 32, y + 20 + lineIdx * 44);
        });
      }

      if (item.msg.reaction !== 'none' && item.msg.reactionPop > 0.02) {
        drawTapbackBadge(ctx, item.msg.reaction, item.msg.reactionPop, x, y, item.width, isMe);
      }

      ctx.restore();
    }

    cursorY += item.height;
  });

  // Authentic subtle iMessage "Delivered" / "Read HH:MM" receipt under final outgoing message
  if (state.receiptText && layouts.length > 0) {
    ctx.fillStyle = '#8E8E93';
    ctx.font = `600 22px ${FONT_STACK}`;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'top';
    ctx.fillText(state.receiptText, PRANK_CANVAS_WIDTH - 42, cursorY + 8);
    cursorY += 34;
  }

  if (state.incomingTyping) {
    cursorY += layouts.length > 0 ? 22 : 0;
    drawTypingIndicator(ctx, 42, cursorY, state.timeMs);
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
    // Little close badge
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
    ctx.font = `400 33px ${FONT_STACK}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    const maxInlineW = pillW - 126;
    const measuredW = ctx.measureText(state.composerText).width;
    const textX = measuredW > maxInlineW ? pillX + 28 - (measuredW - maxInlineW) : pillX + 28;
    ctx.fillText(state.composerText, textX, centerY + 1);

    // Blinking iOS blue caret
    if (Math.floor(state.timeMs / 480) % 2 === 0 || state.activeKey) {
      ctx.fillStyle = '#0A84FF';
      ctx.fillRect(textX + measuredW + 3, centerY - 21, 3.5, 42);
    }
    ctx.restore();
  } else {
    ctx.fillStyle = '#636366';
    ctx.font = `400 33px ${FONT_STACK}`;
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
    // Subtle iOS audio waveform / mic icon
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
    // Subtle bottom keycap bevel shadow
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
  const r2KeyW = r2Count === 10 ? r1KeyW : r1KeyW;
  const r2TotalW = r2Count * r2KeyW + (r2Count - 1) * keyGap;
  const r2StartX = (PRANK_CANVAS_WIDTH - r2TotalW) / 2;
  rows[1].forEach((k, idx) => {
    const x = r2StartX + idx * (r2KeyW + keyGap);
    const label = isShift ? k.toUpperCase() : k;
    const pressed = activeKey === k;
    drawKeycap(x, row2Y, r2KeyW, keyH, label, 'char', pressed);
    if (pressed) loupeTarget = { x, y: row2Y, w: r2KeyW, h: keyH, label };
  });

  // Row 3 (Shift/#+= + center letters + Backspace)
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

  // Row 4 (123/ABC + Space + Return)
  const row4Y = row3Y + keyH + rowGap;
  const numBtnW = 236;
  const retBtnW = 236;
  const spaceW = PRANK_CANVAS_WIDTH - r1Pad * 2 - numBtnW - retBtnW - keyGap * 2;
  drawKeycap(r1Pad, row4Y, numBtnW, keyH, mode === '123' ? 'ABC' : '123', 'func', false, 34);
  drawKeycap(r1Pad + numBtnW + keyGap, row4Y, spaceW, keyH, 'space', 'char', activeKey === 'space', 34);
  drawKeycap(PRANK_CANVAS_WIDTH - r1Pad - retBtnW, row4Y, retBtnW, keyH, 'return', 'func', false, 34);

  // Bottom emoji (vector smiley) & dictation (vector mic) icons
  const bottomIconY = row4Y + keyH + 46;
  ctx.save();
  ctx.strokeStyle = '#AEAEB2';
  ctx.fillStyle = '#AEAEB2';
  ctx.lineWidth = 3.5;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Left: iOS emoji smiley icon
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

  // Right: iOS dictation mic icon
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

  // Raised iOS key-press preview loupe directly over active letter key!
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
    // Connect smoothly down onto keycap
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

  // Drawer background
  ctx.fillStyle = '#18181A';
  drawRoundedRectPath(ctx, 0, y0, PRANK_CANVAS_WIDTH, drawerH + 30, 28);
  ctx.fill();

  // Top drag grabber pill
  ctx.fillStyle = 'rgba(255,255,255,0.28)';
  drawRoundedRectPath(ctx, (PRANK_CANVAS_WIDTH - 92) / 2, y0 + 14, 92, 9, 4.5);
  ctx.fill();

  // Header: "Recents" left, "All Photos" blue right
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `700 34px ${FONT_STACK}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('Recents', 34, y0 + 68);

  ctx.fillStyle = '#0A84FF';
  ctx.font = `500 32px ${FONT_STACK}`;
  ctx.textAlign = 'right';
  ctx.fillText('All Photos', PRANK_CANVAS_WIDTH - 34, y0 + 68);

  // 3x2 camera roll thumbnail grid
  const gridTop = y0 + 108;
  const cols = 3;
  const rows = 2;
  const gap = 6;
  const cellW = (PRANK_CANVAS_WIDTH - gap * (cols - 1)) / cols;
  const cellH = Math.min(256, (drawerH - 148 - gap) / rows);

  for (let idx = 0; idx < 6; idx += 1) {
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    const cx = col * (cellW + gap);
    const cy = gridTop + row * (cellH + gap);
    const photoId = picker.gridPhotoIds[idx];
    const img = photoId ? images.get(photoId) : undefined;
    const isSelected = Boolean(photoId && picker.selectedPhotoId === photoId);

    ctx.save();
    ctx.beginPath();
    ctx.rect(cx, cy, cellW, cellH);
    ctx.clip();
    drawImageCover(ctx, img, cx, cy, cellW, cellH, isSelected ? 1.04 : 1.0, 'Photo');
    if (isSelected) {
      ctx.fillStyle = 'rgba(10, 132, 255, 0.16)';
      ctx.fillRect(cx, cy, cellW, cellH);
    }
    ctx.restore();

    if (isSelected) {
      ctx.strokeStyle = '#0A84FF';
      ctx.lineWidth = 6;
      ctx.strokeRect(cx + 3, cy + 3, cellW - 6, cellH - 6);

      // Animated iOS blue circular checkmark in bottom-right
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
      // Unselected subtle empty selection circle ring
      ctx.strokeStyle = 'rgba(255,255,255,0.65)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(cx + cellW - 34, cy + cellH - 34, 18, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  // iOS Home Indicator pill on top of drawer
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

  // App icon square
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

  // Notification text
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

  // Keep the photo cinematic while reserving a calm, high-contrast reading area.
  const vig = ctx.createLinearGradient(0, 0, 0, PRANK_CANVAS_HEIGHT);
  vig.addColorStop(0, 'rgba(0,0,0,0.48)');
  vig.addColorStop(0.32, 'rgba(0,0,0,0.04)');
  vig.addColorStop(0.56, 'rgba(0,0,0,0.10)');
  vig.addColorStop(1, 'rgba(0,0,0,0.78)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, PRANK_CANVAS_WIDTH, PRANK_CANVAS_HEIGHT);

  // Small story marker makes each hook image understandable as a distinct beat.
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

  // Caption card is anchored in the lower third, away from faces and platform UI.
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

  // Progress segments communicate that this is a short, deliberate opening montage.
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
  images: LoadedPrankImageMap,
  activeChatId: string,
): void {
  ctx.save();
  ctx.fillStyle = '#08090b';
  ctx.fillRect(0, 0, PRANK_CANVAS_WIDTH, PRANK_CANVAS_HEIGHT);
  ctx.fillStyle = '#0A84FF';
  ctx.font = `500 25px ${FONT_STACK}`;
  ctx.textAlign = 'left';
  ctx.fillText('Edit', 48, 176);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `700 58px ${FONT_STACK}`;
  ctx.fillText('Chats', 48, 260);
  ctx.fillStyle = '#242428';
  drawRoundedRectPath(ctx, 48, 300, 984, 76, 22);
  ctx.fill();
  ctx.fillStyle = '#8E8E93';
  ctx.font = `400 30px ${FONT_STACK}`;
  ctx.fillText('⌕  Search', 78, 349);

  const contacts: Array<{ id: string; contact: PrankContact }> = [
    { id: 'primary', contact: project.contact },
    ...(project.chatContacts ?? []),
  ];
  contacts.forEach(({ id, contact }, index) => {
    const y = 414 + index * 154;
    const avatarX = 112;
    const avatarY = y + 48;
    const avatarR = 48;
    ctx.fillStyle = id === activeChatId ? '#17334c' : '#202126';
    if (id === activeChatId) {
      drawRoundedRectPath(ctx, 34, y - 12, 1012, 132, 18);
      ctx.fill();
    }
    ctx.save();
    ctx.beginPath();
    ctx.arc(avatarX, avatarY, avatarR, 0, Math.PI * 2);
    ctx.clip();
    const avatar = images.get(contact.avatarUrl ? `__contact_avatar__:${contact.name}` : '__contact_avatar__');
    if (avatar) drawImageCover(ctx, avatar, avatarX - avatarR, avatarY - avatarR, avatarR * 2, avatarR * 2);
    else {
      ctx.fillStyle = contact.avatarColor || '#5865A8';
      ctx.fillRect(avatarX - avatarR, avatarY - avatarR, avatarR * 2, avatarR * 2);
      ctx.fillStyle = '#FFFFFF';
      ctx.font = `600 36px ${FONT_STACK}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(contact.avatarInitials || contact.name.slice(0, 1), avatarX, avatarY);
    }
    ctx.restore();

    const threadMessages = project.beats.filter(beat => (beat.chatId ?? 'primary') === id && (beat.kind === 'text' || beat.kind === 'photo'));
    const last = threadMessages[threadMessages.length - 1];
    const preview = last?.kind === 'photo' ? 'Photo' : (last?.text ?? 'No messages yet');
    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.font = `600 34px ${FONT_STACK}`;
    ctx.fillText(contact.name, 192, y + 44);
    ctx.fillStyle = '#A1A1AA';
    ctx.font = `400 25px ${FONT_STACK}`;
    ctx.fillText(preview.length > 48 ? preview.slice(0, 45) + '…' : preview, 192, y + 86);
    ctx.fillStyle = '#77777D';
    ctx.font = `400 22px ${FONT_STACK}`;
    ctx.textAlign = 'right';
    ctx.fillText(contact.threadTimestamp || 'Today', 1012, y + 44);
    ctx.strokeStyle = '#29292D';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(190, y + 120);
    ctx.lineTo(1020, y + 120);
    ctx.stroke();
  });

  ctx.fillStyle = '#8E8E93';
  ctx.font = `500 22px ${FONT_STACK}`;
  ctx.textAlign = 'center';
  ctx.fillText('Messages', PRANK_CANVAS_WIDTH / 2, PRANK_CANVAS_HEIGHT - 70);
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

  ctx.save();
  const scaleX = ctx.canvas.width / PRANK_CANVAS_WIDTH;
  const scaleY = ctx.canvas.height / PRANK_CANVAS_HEIGHT;
  ctx.setTransform(scaleX, 0, 0, scaleY, 0, 0);

  if (state.phase === 'hook') {
    drawHookMontageFrame(ctx, state, images, project);
    ctx.restore();
    return state;
  }

  const isOverlayMode = project.format === 'overlay-bg';
  const realism = project.realism ?? DEFAULT_PRANK_REALISM;

  // Apply subtle shock impact micro-shake when enabled
  if (state.impactShakeX !== 0 || state.impactShakeY !== 0) {
    ctx.translate(state.impactShakeX, state.impactShakeY);
  }

  // Background fill
  if (isOverlayMode) {
    const bgImg = state.backgroundPhotoId ? images.get(state.backgroundPhotoId) : undefined;
    const slowZoom = 1.03 + 0.04 * Math.sin(timeMs / 9000);
    drawImageCover(ctx, bgImg, -12, -12, PRANK_CANVAS_WIDTH + 24, PRANK_CANVAS_HEIGHT + 24, slowZoom);
    // Darkened veil matching Video 2 (~24% brightness so iMessage bubbles pop sharply)
    ctx.fillStyle = 'rgba(0, 0, 0, 0.74)';
    ctx.fillRect(-16, -16, PRANK_CANVAS_WIDTH + 32, PRANK_CANVAS_HEIGHT + 32);
  } else {
    ctx.fillStyle = '#000000';
    ctx.fillRect(-16, -16, PRANK_CANVAS_WIDTH + 32, PRANK_CANVAS_HEIGHT + 32);
  }

  // Thread area
  const keyboardVisible = !isOverlayMode && state.keyboardVisible;
  const composerTopY = isOverlayMode ? 1172 : (keyboardVisible ? 1172 : 1740);
  const keyboardTopY = 1286;
  const threadTopY = isOverlayMode ? 310 : 288;
  const threadBottomY = isOverlayMode ? PRANK_CANVAS_HEIGHT - 120 : composerTopY - 6;

  drawMessageThread(ctx, project, state, images, threadTopY, threadBottomY);

  // Header & status bar on top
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
    // Home indicator at bottom in overlay mode
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    drawRoundedRectPath(ctx, (PRANK_CANVAS_WIDTH - 386) / 2, PRANK_CANVAS_HEIGHT - 28, 386, 11, 5.5);
    ctx.fill();
  }

  // Brief chat-list interstitial makes conversation changes legible in the same phone UI.
  if (state.showChatList) {
    drawChatListScreen(ctx, project, images, state.activeChatId);
  }

  // Optional floating iOS push notification banner
  if (state.notification) {
    drawNotificationBanner(ctx, state.notification);
  }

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
