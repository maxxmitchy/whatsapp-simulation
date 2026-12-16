export type CanvasRatio = '9:16' | '9:20' | '4:5' | '1:1' | '16:9';
export type ExportResolution = '1080p' | '1440p' | '4k';
export type ExportSafeArea = 'none' | 'instagram-reels' | 'tiktok';
export type ExportImageFormat = 'png' | 'jpeg';
export type ExportVideoBitrateMbps = 8 | 12 | 20 | 30;
export type ExportFrameMode = 'device' | 'screen';
export type ExportHorizontalPosition = 'left' | 'center' | 'right';
export type ExportVerticalPosition = 'top' | 'center' | 'bottom';
export type ExportLayoutMode = 'single-frame' | 'reels-background-ad' | 'bottom-ad' | 'side-ad' | 'custom';
export type ExportMediaFit = 'cover' | 'contain';

export interface ExportRegion {
  x: number;
  y: number;
  width: number;
  height: number;
}

export type CanvasDimensions = {
  width: number;
  height: number;
};

export type FittedFrame = {
  x: number;
  y: number;
  width: number;
  height: number;
};

export interface ExportCompositionSettings {
  frameMode: ExportFrameMode;
  backgroundColor: string;
  backgroundStyle?: 'solid' | 'gradient';
  backgroundGradientEnd?: string;
  paddingPercent?: number;
  scalePercent: number;
  horizontalPosition: ExportHorizontalPosition;
  verticalPosition: ExportVerticalPosition;
  safeArea: ExportSafeArea;
  layoutMode: ExportLayoutMode;
  mainRegion: ExportRegion;
  advertRegion: ExportRegion;
  advertBackgroundColor: string;
  advertHeadline: string;
  advertBody: string;
  advertCta: string;
  advertFit: ExportMediaFit;
}

export const DEFAULT_EXPORT_COMPOSITION: ExportCompositionSettings = {
  frameMode: 'device',
  backgroundColor: '#111827',
  backgroundStyle: 'gradient',
  backgroundGradientEnd: '#1e293b',
  scalePercent: 100,
  horizontalPosition: 'center',
  verticalPosition: 'center',
  safeArea: 'none',
  layoutMode: 'single-frame',
  mainRegion: { x: 0, y: 0.07, width: 0.84, height: 0.69 },
  advertRegion: { x: 0.04, y: 0.79, width: 0.92, height: 0.17 },
  advertBackgroundColor: '#10231d',
  advertHeadline: 'Your advert here',
  advertBody: 'Add an image, video or message to promote your offer.',
  advertCta: 'LEARN MORE',
  advertFit: 'cover',
};

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/** Keep the advert composition appropriate to the selected canvas orientation.
 * An explicitly chosen side-ad layout becomes a bottom banner on portrait and
 * square social canvases; landscape layouts remain side-by-side.
 */
export function getResponsiveExportLayoutMode(
  layoutMode: ExportLayoutMode,
  ratio: CanvasRatio,
): ExportLayoutMode {
  const isPortraitOrSquare = ratio !== '16:9';
  return layoutMode === 'side-ad' && isPortraitOrSquare ? 'bottom-ad' : layoutMode;
}

export function getPresetExportRegions(
  layoutMode: Exclude<ExportLayoutMode, 'single-frame' | 'custom'>,
  ratio: CanvasRatio,
): { mainRegion: ExportRegion; advertRegion: ExportRegion } {
  if (layoutMode === 'reels-background-ad') {
    if (ratio === '9:20') {
      return {
        mainRegion: { x: 0.025, y: 0.02, width: 0.95, height: 0.83 },
        advertRegion: { x: 0.04, y: 0.875, width: 0.92, height: 0.095 },
      };
    }
    if (ratio === '9:16') {
      return {
        // Give the browser/device preview most of the portrait canvas. The
        // previous 69% height made the simulated browser look undersized.
        mainRegion: { x: 0.03, y: 0.035, width: 0.94, height: 0.78 },
        advertRegion: { x: 0.04, y: 0.84, width: 0.92, height: 0.12 },
      };
    }
    if (ratio === '4:5') {
      return {
        mainRegion: { x: 0.03, y: 0.03, width: 0.94, height: 0.76 },
        advertRegion: { x: 0.04, y: 0.82, width: 0.92, height: 0.14 },
      };
    }
    if (ratio === '1:1') {
      return {
        mainRegion: { x: 0.03, y: 0.03, width: 0.94, height: 0.74 },
        advertRegion: { x: 0.04, y: 0.80, width: 0.92, height: 0.16 },
      };
    }
    return {
      mainRegion: { x: 0.035, y: 0.04, width: 0.70, height: 0.76 },
      advertRegion: { x: 0.76, y: 0.08, width: 0.20, height: 0.84 },
    };
  }

  if (layoutMode === 'bottom-ad') {
    if (ratio === '9:20') {
      return {
        mainRegion: { x: 0.04, y: 0.025, width: 0.92, height: 0.75 },
        advertRegion: { x: 0.04, y: 0.80, width: 0.92, height: 0.17 },
      };
    }
    return {
      mainRegion: { x: 0.04, y: 0.04, width: 0.92, height: ratio === '9:16' ? 0.65 : ratio === '4:5' ? 0.63 : 0.61 },
      advertRegion: { x: 0.04, y: ratio === '9:16' ? 0.74 : ratio === '4:5' ? 0.72 : 0.70, width: 0.92, height: ratio === '9:16' ? 0.22 : ratio === '4:5' ? 0.24 : 0.26 },
    };
  }

  if (ratio === '9:16' || ratio === '9:20') {
    return {
      mainRegion: { x: 0.035, y: 0.045, width: 0.64, height: 0.91 },
      advertRegion: { x: 0.71, y: 0.045, width: 0.255, height: 0.91 },
    };
  }
  return {
    mainRegion: { x: 0.035, y: 0.04, width: 0.64, height: 0.92 },
    advertRegion: { x: 0.71, y: 0.04, width: 0.255, height: 0.92 },
  };
}

export function getResponsiveExportComposition(settings: ExportCompositionSettings, ratio: CanvasRatio): ExportCompositionSettings {
  const layoutMode = getResponsiveExportLayoutMode(settings.layoutMode, ratio);
  if (layoutMode === settings.layoutMode) return settings;
  const preset = getPresetExportRegions(layoutMode as Exclude<ExportLayoutMode, 'single-frame' | 'custom'>, ratio);
  return { ...settings, layoutMode, mainRegion: preset.mainRegion, advertRegion: preset.advertRegion };
}

export function getExportCanvasDimensions(ratio: CanvasRatio, resolution: ExportResolution = '1080p'): CanvasDimensions {
  const shortEdge = resolution === '4k' ? 2160 : resolution === '1440p' ? 1440 : 1080;
  switch (ratio) {
    case '1:1': return { width: shortEdge, height: shortEdge };
    case '4:5': return { width: shortEdge, height: Math.round(shortEdge * 5 / 4) };
    case '16:9': return { width: Math.round(shortEdge * 16 / 9), height: shortEdge };
    case '9:20': return { width: shortEdge, height: Math.round(shortEdge * 20 / 9) };
    case '9:16':
    default: return { width: shortEdge, height: Math.round(shortEdge * 16 / 9) };
  }
}

export function getSafeAreaInsets(ratio: CanvasRatio, safeArea: ExportSafeArea): { top: number; right: number; bottom: number; left: number } | null {
  if (safeArea === 'none' || ratio !== '9:16') return null;
  if (safeArea === 'instagram-reels') return { top: 0.14, right: 0.06, bottom: 0.35, left: 0.06 };
  return { top: 108 / 1920, right: 120 / 1080, bottom: 356 / 1920, left: 56 / 1080 };
}

export function getExportCaptureScale(
  sourceWidth: number,
  sourceHeight: number,
  canvasWidth: number,
  canvasHeight: number,
  settings: ExportCompositionSettings = DEFAULT_EXPORT_COMPOSITION,
): number {
  if (![sourceWidth, sourceHeight, canvasWidth, canvasHeight].every(Number.isFinite) ||
    sourceWidth <= 0 || sourceHeight <= 0 || canvasWidth <= 0 || canvasHeight <= 0) {
    throw new Error('Invalid export capture dimensions.');
  }
  const mainBounds = settings.layoutMode === 'single-frame'
    ? null
    : getSafeRegion(settings.mainRegion, canvasWidth, canvasHeight);
  const targetWidth = mainBounds?.width ?? canvasWidth;
  const targetHeight = mainBounds?.height ?? canvasHeight;
  const isPhoneNativeCanvas = settings.layoutMode === 'single-frame'
    && Math.abs(canvasWidth / canvasHeight - 9 / 20) < 0.002;
  const padding = Math.min(targetWidth, targetHeight) * ((isPhoneNativeCanvas ? 24 : 72) / 1080);
  const fitScale = Math.min(
    (targetWidth - padding * 2) / sourceWidth,
    (targetHeight - padding * 2) / sourceHeight,
  );
  // Oversample the final placement slightly. The composed frame is reduced
  // onto the output canvas afterwards, improving text edges and fine UI lines.
  // Keep a hard ceiling because 4K canvas captures can otherwise exhaust RAM.
  return Math.max(1, Math.min(6, fitScale * (settings.scalePercent / 100) * 1.25));
}

/** Fit a source frame inside an export canvas without cropping or distortion. */
export function fitFrameIntoCanvas(
  sourceWidth: number,
  sourceHeight: number,
  canvasWidth: number,
  canvasHeight: number,
  padding = 72,
): FittedFrame {
  if (![sourceWidth, sourceHeight, canvasWidth, canvasHeight, padding].every(Number.isFinite)
    || sourceWidth <= 0 || sourceHeight <= 0 || canvasWidth <= 0 || canvasHeight <= 0
    || padding < 0 || padding * 2 >= canvasWidth || padding * 2 >= canvasHeight) {
    throw new Error('Invalid export canvas dimensions.');
  }
  const scale = Math.min(
    (canvasWidth - padding * 2) / sourceWidth,
    (canvasHeight - padding * 2) / sourceHeight,
  );
  const width = Math.round(sourceWidth * scale);
  const height = Math.round(sourceHeight * scale);
  return {
    x: Math.round((canvasWidth - width) / 2),
    y: Math.round((canvasHeight - height) / 2),
    width,
    height,
  };
}

function getHorizontalOffset(position: ExportHorizontalPosition, canvasWidth: number, frameWidth: number, padding: number): number {
  if (position === 'left') return padding;
  if (position === 'right') return canvasWidth - padding - frameWidth;
  return (canvasWidth - frameWidth) / 2;
}

function getVerticalOffset(position: ExportVerticalPosition, canvasHeight: number, frameHeight: number, padding: number): number {
  if (position === 'top') return padding;
  if (position === 'bottom') return canvasHeight - padding - frameHeight;
  return (canvasHeight - frameHeight) / 2;
}

function getSafeRegion(region: ExportRegion, canvasWidth: number, canvasHeight: number): FittedFrame {
  const x = clamp(Number.isFinite(region.x) ? region.x : 0, 0, 0.98);
  const y = clamp(Number.isFinite(region.y) ? region.y : 0, 0, 0.98);
  const width = clamp(Number.isFinite(region.width) ? region.width : 0.1, 0.02, 1 - x);
  const height = clamp(Number.isFinite(region.height) ? region.height : 0.1, 0.02, 1 - y);
  const left = Math.round(x * canvasWidth);
  const top = Math.round(y * canvasHeight);
  const right = Math.min(canvasWidth, Math.round((x + width) * canvasWidth));
  const bottom = Math.min(canvasHeight, Math.round((y + height) * canvasHeight));
  return {
    x: left,
    y: top,
    width: Math.max(1, right - left),
    height: Math.max(1, bottom - top),
  };
}

export function composeFrameIntoRegion(
  sourceWidth: number,
  sourceHeight: number,
  canvasWidth: number,
  canvasHeight: number,
  region: ExportRegion,
  settings: ExportCompositionSettings = DEFAULT_EXPORT_COMPOSITION,
): FittedFrame {
  if (![sourceWidth, sourceHeight, canvasWidth, canvasHeight].every(Number.isFinite) ||
    sourceWidth <= 0 || sourceHeight <= 0 || canvasWidth <= 0 || canvasHeight <= 0) {
    throw new Error('Invalid export canvas dimensions.');
  }
  const bounds = getSafeRegion(region, canvasWidth, canvasHeight);
  const padding = Math.min(bounds.width, bounds.height) * (settings.frameMode === 'device' ? 0.012 : 0);
  const scalePercent = clamp(Number.isFinite(settings.scalePercent) ? settings.scalePercent : 100, 50, 100);
  const scale = Math.min(
    (bounds.width - padding * 2) / sourceWidth,
    (bounds.height - padding * 2) / sourceHeight,
  ) * (scalePercent / 100);
  const width = Math.max(1, Math.round(sourceWidth * scale));
  const height = Math.max(1, Math.round(sourceHeight * scale));
  return {
    x: Math.round(bounds.x + getHorizontalOffset(settings.horizontalPosition, bounds.width, width, padding)),
    y: Math.round(bounds.y + getVerticalOffset(settings.verticalPosition, bounds.height, height, padding)),
    width,
    height,
  };
}

/** Calculate a no-crop frame placement using the shared export composition controls. */
export function composeFrameIntoCanvas(
  sourceWidth: number,
  sourceHeight: number,
  canvasWidth: number,
  canvasHeight: number,
  settings: ExportCompositionSettings = DEFAULT_EXPORT_COMPOSITION,
): FittedFrame {
  if (![sourceWidth, sourceHeight, canvasWidth, canvasHeight].every(Number.isFinite)
    || sourceWidth <= 0 || sourceHeight <= 0 || canvasWidth <= 0 || canvasHeight <= 0) {
    throw new Error('Invalid export canvas dimensions.');
  }
  const canvasRatio = canvasWidth / canvasHeight;
  const isPhoneNativeCanvas = Math.abs(canvasRatio - 9 / 20) < 0.002;
  // A phone-native canvas should use almost the full screen width. Social
  // canvases keep the larger safe margin needed for platform overlays.
  const customPadding = typeof settings.paddingPercent === 'number' && Number.isFinite(settings.paddingPercent)
    ? Math.min(canvasWidth, canvasHeight) * (clamp(settings.paddingPercent, 0, 20) / 100)
    : null;
  const padding = customPadding !== null
    ? customPadding
    : Math.min(canvasWidth, canvasHeight) * ((isPhoneNativeCanvas ? 24 : 72) / 1080);
  const scalePercent = clamp(Number.isFinite(settings.scalePercent) ? settings.scalePercent : 100, 50, 100);
  const fitScale = Math.min(
    (canvasWidth - padding * 2) / sourceWidth,
    (canvasHeight - padding * 2) / sourceHeight,
  );
  const scale = fitScale * (scalePercent / 100);
  const width = Math.max(1, Math.round(sourceWidth * scale));
  const height = Math.max(1, Math.round(sourceHeight * scale));
  return {
    x: Math.round(getHorizontalOffset(settings.horizontalPosition, canvasWidth, width, padding)),
    y: Math.round(getVerticalOffset(settings.verticalPosition, canvasHeight, height, padding)),
    width,
    height,
  };
}

function getImageSize(media: CanvasImageSource): { width: number; height: number } | null {
  const source = media as CanvasImageSource & {
    width?: number; height?: number;
    naturalWidth?: number; naturalHeight?: number;
    videoWidth?: number; videoHeight?: number;
  };
  const width = source.videoWidth || source.naturalWidth || source.width || 0;
  const height = source.videoHeight || source.naturalHeight || source.height || 0;
  return width > 0 && height > 0 ? { width, height } : null;
}

function drawMediaIntoRegion(
  context: CanvasRenderingContext2D,
  media: CanvasImageSource | null,
  bounds: FittedFrame,
  fit: ExportMediaFit,
  backgroundColor: string,
): void {
  context.save();
  context.fillStyle = backgroundColor;
  context.fillRect(bounds.x, bounds.y, bounds.width, bounds.height);
  if (!media) {
    context.restore();
    return;
  }
  const size = getImageSize(media);
  if (!size) {
    context.restore();
    return;
  }
  const scale = fit === 'cover'
    ? Math.max(bounds.width / size.width, bounds.height / size.height)
    : Math.min(bounds.width / size.width, bounds.height / size.height);
  const drawWidth = size.width * scale;
  const drawHeight = size.height * scale;
  const x = bounds.x + (bounds.width - drawWidth) / 2;
  const y = bounds.y + (bounds.height - drawHeight) / 2;
  context.beginPath();
  context.rect(bounds.x, bounds.y, bounds.width, bounds.height);
  context.clip();
  context.drawImage(media, x, y, drawWidth, drawHeight);
  context.restore();
}

function roundedRectPath(context: CanvasRenderingContext2D, x: number, y: number, width: number, height: number, radius: number): void {
  const r = Math.min(radius, width / 2, height / 2);
  context.beginPath();
  context.moveTo(x + r, y);
  context.arcTo(x + width, y, x + width, y + height, r);
  context.arcTo(x + width, y + height, x, y + height, r);
  context.arcTo(x, y + height, x, y, r);
  context.arcTo(x, y, x + width, y, r);
  context.closePath();
}

function wrapAdvertText(
  context: CanvasRenderingContext2D,
  value: string,
  maxWidth: number,
  maxLines: number,
): string[] {
  const words = value.trim().split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? current + ' ' + word : word;
    if (current && context.measureText(candidate).width > maxWidth) {
      lines.push(current);
      current = word;
      if (lines.length === maxLines) break;
    } else {
      current = candidate;
    }
  }

  if (lines.length < maxLines && current) lines.push(current);
  const allWordsUsed = lines.join(' ').split(/\s+/).length >= words.length;
  if (!allWordsUsed && lines.length) {
    let last = lines[lines.length - 1];
    while (last && context.measureText(last + '…').width > maxWidth) {
      last = last.slice(0, -1).trimEnd();
    }
    lines[lines.length - 1] = last ? last + '…' : '…';
  }
  return lines;
}

function drawAdvertCopy(
  context: CanvasRenderingContext2D,
  bounds: FittedFrame,
  settings: ExportCompositionSettings,
): void {
  const headline = settings.advertHeadline.trim();
  const body = settings.advertBody.trim();
  const cta = settings.advertCta.trim();
  if (!headline && !body && !cta) return;

  const padding = Math.max(10, Math.round(Math.min(bounds.width, bounds.height) * 0.055));
  const panelHeight = Math.min(bounds.height, Math.max(padding * 2 + 26, bounds.height * (cta ? 0.74 : 0.64)));
  const panelY = bounds.y + bounds.height - panelHeight;
  const radius = Math.max(8, padding * 0.45);
  const availableWidth = Math.max(1, bounds.width - padding * 2);
  const headlineSize = Math.max(11, Math.min(44, Math.round(Math.min(bounds.width * 0.075, panelHeight * 0.25))));
  const bodySize = Math.max(9, Math.min(24, Math.round(headlineSize * 0.48)));
  const headlineLineHeight = headlineSize * 1.12;
  const bodyLineHeight = bodySize * 1.32;
  const ctaHeight = cta ? Math.max(20, Math.round(bodySize * 1.65)) : 0;
  const verticalGap = Math.max(4, Math.round(padding * 0.28));
  const innerHeight = Math.max(1, panelHeight - padding * 2);
  const ctaSpace = cta ? ctaHeight + verticalGap : 0;

  context.save();
  context.fillStyle = 'rgba(7, 19, 15, 0.82)';
  roundedRectPath(context, bounds.x, panelY, bounds.width, panelHeight, radius);
  context.fill();
  context.textBaseline = 'top';

  let cursorY = panelY + padding;
  if (headline) context.font = `700 ${headlineSize}px Arial, sans-serif`;
  const headlineLines = headline ? wrapAdvertText(context, headline, availableWidth, 2) : [];
  if (headlineLines.length) {
    context.font = `700 ${headlineSize}px Arial, sans-serif`;
    context.fillStyle = '#ffffff';
    const maxHeadlineHeight = Math.max(0, innerHeight - ctaSpace);
    const visibleHeadlineLines = headlineLines.slice(0, Math.max(1, Math.floor(maxHeadlineHeight / headlineLineHeight)));
    for (const line of visibleHeadlineLines) {
      context.fillText(line, bounds.x + padding, cursorY, availableWidth);
      cursorY += headlineLineHeight;
    }
    cursorY += verticalGap;
  }

  if (body && cursorY < panelY + panelHeight - padding - ctaSpace) {
    context.font = `400 ${bodySize}px Arial, sans-serif`;
    context.fillStyle = 'rgba(255,255,255,.88)';
    const remainingHeight = panelY + panelHeight - padding - ctaSpace - cursorY;
    const maxBodyLines = Math.max(1, Math.min(3, Math.floor(remainingHeight / bodyLineHeight)));
    const bodyLines = wrapAdvertText(context, body, availableWidth, maxBodyLines);
    for (const line of bodyLines) {
      if (cursorY + bodyLineHeight > panelY + panelHeight - padding - ctaSpace + 1) break;
      context.fillText(line, bounds.x + padding, cursorY, availableWidth);
      cursorY += bodyLineHeight;
    }
  }

  if (cta) {
    const fontSize = Math.max(8, Math.round(bodySize * 0.7));
    context.font = `700 ${fontSize}px Arial, sans-serif`;
    const ctaWidth = Math.min(availableWidth, Math.max(58, context.measureText(cta.slice(0, 42)).width + padding));
    const ctaX = bounds.x + padding;
    const ctaY = panelY + panelHeight - padding - ctaHeight;
    context.fillStyle = '#b7f1cf';
    roundedRectPath(context, ctaX, ctaY, ctaWidth, ctaHeight, ctaHeight / 2);
    context.fill();
    context.fillStyle = '#123f2d';
    context.textBaseline = 'middle';
    context.fillText(cta.slice(0, 42), ctaX + padding * 0.5, ctaY + ctaHeight / 2, ctaWidth - padding);
  }
  context.restore();
}

/** Paint a captured scene and an optional advert asset onto one social canvas. */
export function drawExportComposition(
  source: HTMLCanvasElement,
  canvas: HTMLCanvasElement,
  context: CanvasRenderingContext2D,
  settings: ExportCompositionSettings = DEFAULT_EXPORT_COMPOSITION,
  advertMedia: CanvasImageSource | null = null,
  ratio?: CanvasRatio,
): FittedFrame {
  const canvasRatio = ratio ?? (canvas.width / canvas.height > 1.2 ? '16:9' : canvas.width / canvas.height > 0.9 ? '1:1' : canvas.width / canvas.height > 0.77 ? '4:5' : canvas.width / canvas.height > 0.55 ? '9:16' : '9:20');
  settings = getResponsiveExportComposition(settings, canvasRatio);
  const backgroundColor = /^#[0-9a-f]{3}(?:[0-9a-f]{3})?$/i.test(settings.backgroundColor)
    ? settings.backgroundColor
    : DEFAULT_EXPORT_COMPOSITION.backgroundColor;
  const advertBackgroundColor = /^#[0-9a-f]{3}(?:[0-9a-f]{3})?$/i.test(settings.advertBackgroundColor)
    ? settings.advertBackgroundColor
    : '#10231d';
  if (settings.backgroundStyle === 'gradient' && settings.backgroundGradientEnd && /^#[0-9a-f]{3}(?:[0-9a-f]{3})?$/i.test(settings.backgroundGradientEnd)) {
    const gradient = context.createLinearGradient(0, 0, canvas.width, canvas.height);
    gradient.addColorStop(0, backgroundColor);
    gradient.addColorStop(1, settings.backgroundGradientEnd);
    context.fillStyle = gradient;
  } else {
    context.fillStyle = backgroundColor;
  }
  context.fillRect(0, 0, canvas.width, canvas.height);

  if (settings.layoutMode === 'single-frame') {
    const frame = composeFrameIntoCanvas(source.width, source.height, canvas.width, canvas.height, settings);
    context.save();
    if (settings.frameMode === 'device') {
      context.shadowColor = 'rgba(15, 35, 25, 0.18)';
      context.shadowBlur = Math.max(6, Math.round(Math.min(canvas.width, canvas.height) * 0.026));
      context.shadowOffsetY = Math.max(2, Math.round(Math.min(canvas.width, canvas.height) * 0.011));
    }
    context.drawImage(source, frame.x, frame.y, frame.width, frame.height);
    context.restore();
    return frame;
  }

  if (settings.layoutMode === 'reels-background-ad') {
    drawMediaIntoRegion(context, advertMedia, { x: 0, y: 0, width: canvas.width, height: canvas.height }, settings.advertFit, settings.advertBackgroundColor);
  }

  const advertBounds = getSafeRegion(settings.advertRegion, canvas.width, canvas.height);
  if (settings.layoutMode !== 'reels-background-ad') {
    drawMediaIntoRegion(context, advertMedia, advertBounds, settings.advertFit, advertBackgroundColor);
  }
  drawAdvertCopy(context, advertBounds, settings);

  const mainFrame = composeFrameIntoRegion(
    source.width, source.height, canvas.width, canvas.height,
    settings.mainRegion, settings,
  );
  const radius = Math.max(8, Math.round(Math.min(mainFrame.width, mainFrame.height) * 0.018));
  context.save();
  if (settings.frameMode === 'device') {
    context.shadowColor = 'rgba(0, 0, 0, 0.32)';
    context.shadowBlur = Math.max(8, Math.round(Math.min(mainFrame.width, mainFrame.height) * 0.035));
    context.shadowOffsetY = Math.max(3, Math.round(Math.min(mainFrame.width, mainFrame.height) * 0.012));
  }
  roundedRectPath(context, mainFrame.x, mainFrame.y, mainFrame.width, mainFrame.height, radius);
  context.clip();
  context.drawImage(source, mainFrame.x, mainFrame.y, mainFrame.width, mainFrame.height);
  context.restore();
  context.save();
  context.strokeStyle = settings.frameMode === 'device' ? 'rgba(255,255,255,.92)' : 'rgba(18,35,27,.22)';
  context.lineWidth = Math.max(1, Math.min(canvas.width, canvas.height) * 0.0015);
  roundedRectPath(context, mainFrame.x, mainFrame.y, mainFrame.width, mainFrame.height, radius);
  context.stroke();
  context.restore();
  return mainFrame;
}
