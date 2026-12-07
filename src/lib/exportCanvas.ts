export type CanvasRatio = '9:16' | '1:1' | '16:9';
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
  backgroundColor: '#f3f6f3',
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

export function getPresetExportRegions(
  layoutMode: Exclude<ExportLayoutMode, 'single-frame' | 'custom'>,
  ratio: CanvasRatio,
): { mainRegion: ExportRegion; advertRegion: ExportRegion } {
  if (layoutMode === 'reels-background-ad') {
    if (ratio === '9:16') {
      return {
        mainRegion: { x: 0, y: 0.065, width: 0.84, height: 0.69 },
        advertRegion: { x: 0.04, y: 0.79, width: 0.92, height: 0.17 },
      };
    }
    if (ratio === '1:1') {
      return {
        mainRegion: { x: 0.035, y: 0.035, width: 0.72, height: 0.75 },
        advertRegion: { x: 0.04, y: 0.82, width: 0.92, height: 0.14 },
      };
    }
    return {
      mainRegion: { x: 0.035, y: 0.04, width: 0.70, height: 0.76 },
      advertRegion: { x: 0.76, y: 0.08, width: 0.20, height: 0.84 },
    };
  }

  if (layoutMode === 'bottom-ad') {
    return {
      mainRegion: { x: 0.04, y: 0.04, width: 0.92, height: ratio === '9:16' ? 0.65 : 0.61 },
      advertRegion: { x: 0.04, y: ratio === '9:16' ? 0.74 : 0.70, width: 0.92, height: ratio === '9:16' ? 0.22 : 0.26 },
    };
  }

  if (ratio === '9:16') {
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

export function getExportCanvasDimensions(ratio: CanvasRatio, resolution: ExportResolution = '1080p'): CanvasDimensions {
  const shortEdge = resolution === '4k' ? 2160 : resolution === '1440p' ? 1440 : 1080;
  switch (ratio) {
    case '1:1': return { width: shortEdge, height: shortEdge };
    case '16:9': return { width: Math.round(shortEdge * 16 / 9), height: shortEdge };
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
  const targetWidth = settings.layoutMode === 'single-frame' ? canvasWidth : canvasWidth * settings.mainRegion.width;
  const targetHeight = settings.layoutMode === 'single-frame' ? canvasHeight : canvasHeight * settings.mainRegion.height;
  const padding = Math.min(targetWidth, targetHeight) * (72 / 1080);
  const fitScale = Math.min(
    (targetWidth - padding * 2) / sourceWidth,
    (targetHeight - padding * 2) / sourceHeight,
  );
  return Math.max(1, Math.min(5, fitScale * (settings.scalePercent / 100)));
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
  const x = clamp(Number.isFinite(region.x) ? region.x : 0, 0, 1);
  const y = clamp(Number.isFinite(region.y) ? region.y : 0, 0, 1);
  const width = clamp(Number.isFinite(region.width) ? region.width : 0.1, 0.02, 1 - x);
  const height = clamp(Number.isFinite(region.height) ? region.height : 0.1, 0.02, 1 - y);
  return {
    x: Math.round(x * canvasWidth),
    y: Math.round(y * canvasHeight),
    width: Math.max(1, Math.round(width * canvasWidth)),
    height: Math.max(1, Math.round(height * canvasHeight)),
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
  const scale = Math.min(
    (bounds.width - padding * 2) / sourceWidth,
    (bounds.height - padding * 2) / sourceHeight,
  ) * (clamp(settings.scalePercent, 50, 100) / 100);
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
  const padding = Math.min(canvasWidth, canvasHeight) * (72 / 1080);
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

function drawAdvertCopy(
  context: CanvasRenderingContext2D,
  bounds: FittedFrame,
  settings: ExportCompositionSettings,
): void {
  const { advertHeadline, advertBody, advertCta } = settings;
  if (![advertHeadline, advertBody, advertCta].some(value => value.trim())) return;
  const padding = Math.max(12, Math.round(Math.min(bounds.width, bounds.height) * 0.055));
  const panelHeight = Math.min(bounds.height, Math.max(padding * 2 + 26, bounds.height * (advertCta ? 0.72 : 0.62)));
  const panelY = bounds.y + bounds.height - panelHeight;
  context.save();
  context.fillStyle = 'rgba(7, 19, 15, 0.78)';
  roundedRectPath(context, bounds.x, panelY, bounds.width, panelHeight, Math.max(8, padding * 0.45));
  context.fill();

  let cursorY = panelY + padding;
  const availableWidth = Math.max(1, bounds.width - padding * 2);
  const headlineSize = Math.max(11, Math.min(44, Math.round(Math.min(bounds.width * 0.075, panelHeight * 0.25))));
  const bodySize = Math.max(9, Math.min(24, Math.round(headlineSize * 0.48)));
  const lineHeight = bodySize * 1.35;

  if (advertHeadline.trim()) {
    context.font = `700 ${headlineSize}px Arial, sans-serif`;
    context.fillStyle = '#ffffff';
    context.textBaseline = 'top';
    context.fillText(advertHeadline.trim().slice(0, 100), bounds.x + padding, cursorY, availableWidth);
    cursorY += headlineSize + padding * 0.35;
  }
  if (advertBody.trim() && cursorY + lineHeight < panelY + panelHeight - padding) {
    context.font = `400 ${bodySize}px Arial, sans-serif`;
    context.fillStyle = 'rgba(255,255,255,.86)';
    context.fillText(advertBody.trim().slice(0, 160), bounds.x + padding, cursorY, availableWidth);
    cursorY += lineHeight + padding * 0.35;
  }
  if (advertCta.trim() && cursorY + bodySize < panelY + panelHeight) {
    const ctaWidth = Math.min(availableWidth, Math.max(58, context.measureText(advertCta.trim()).width + padding));
    const ctaHeight = Math.max(18, bodySize * 1.6);
    context.fillStyle = '#b7f1cf';
    roundedRectPath(context, bounds.x + padding, cursorY, ctaWidth, ctaHeight, ctaHeight / 2);
    context.fill();
    context.font = `700 ${Math.max(8, bodySize * 0.68)}px Arial, sans-serif`;
    context.fillStyle = '#123f2d';
    context.textBaseline = 'middle';
    context.fillText(advertCta.trim().slice(0, 42), bounds.x + padding * 1.5, cursorY + ctaHeight / 2, ctaWidth - padding);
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
): FittedFrame {
  const backgroundColor = /^#[0-9a-f]{3}(?:[0-9a-f]{3})?$/i.test(settings.backgroundColor)
    ? settings.backgroundColor
    : DEFAULT_EXPORT_COMPOSITION.backgroundColor;
  const advertBackgroundColor = /^#[0-9a-f]{3}(?:[0-9a-f]{3})?$/i.test(settings.advertBackgroundColor)
    ? settings.advertBackgroundColor
    : '#10231d';
  context.fillStyle = backgroundColor;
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
