export type CanvasRatio = '9:16' | '1:1' | '16:9';
export type ExportResolution = '1080p' | '1440p' | '4k';
export type ExportSafeArea = 'none' | 'instagram-reels' | 'tiktok';
export type ExportImageFormat = 'png' | 'jpeg';
export type ExportVideoBitrateMbps = 8 | 12 | 20 | 30;
export type ExportFrameMode = 'device' | 'screen';
export type ExportHorizontalPosition = 'left' | 'center' | 'right';
export type ExportVerticalPosition = 'top' | 'center' | 'bottom';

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
}

export const DEFAULT_EXPORT_COMPOSITION: ExportCompositionSettings = {
  frameMode: 'device',
  backgroundColor: '#f3f6f3',
  scalePercent: 100,
  horizontalPosition: 'center',
  verticalPosition: 'center',
  safeArea: 'none',
};

export function getExportCanvasDimensions(ratio: CanvasRatio, resolution: ExportResolution = '1080p'): CanvasDimensions {
  const shortEdge = resolution === '4k' ? 2160 : resolution === '1440p' ? 1440 : 1080;
  switch (ratio) {
    case '1:1': return { width: shortEdge, height: shortEdge };
    case '16:9': return { width: Math.round(shortEdge * 16 / 9), height: shortEdge };
    case '9:16':
    default: return { width: shortEdge, height: Math.round(shortEdge * 16 / 9) };
  }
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
  const padding = Math.min(canvasWidth, canvasHeight) * (72 / 1080);
  const fitScale = Math.min(
    (canvasWidth - padding * 2) / sourceWidth,
    (canvasHeight - padding * 2) / sourceHeight,
  );
  return Math.max(1, Math.min(5, fitScale * (settings.scalePercent / 100)));
}

export function getSafeAreaInsets(ratio: CanvasRatio, safeArea: ExportSafeArea): { top: number; right: number; bottom: number; left: number } | null {
  if (safeArea === 'none' || ratio !== '9:16') return null;
  if (safeArea === 'instagram-reels') return { top: 0.14, right: 0.06, bottom: 0.35, left: 0.06 };
  return { top: 108 / 1920, right: 120 / 1080, bottom: 356 / 1920, left: 56 / 1080 };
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

  // Keep padding proportional so full-size PNG/WebM and reduced-size GIF exports
  // use the same composition rather than shrinking the GIF a second time.
  const padding = Math.min(canvasWidth, canvasHeight) * (72 / 1080);
  const scalePercent = Math.min(100, Math.max(50, Number.isFinite(settings.scalePercent) ? settings.scalePercent : 100));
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

/** Paint one captured app/browser frame onto a social canvas using shared settings. */
export function drawExportComposition(
  source: HTMLCanvasElement,
  canvas: HTMLCanvasElement,
  context: CanvasRenderingContext2D,
  settings: ExportCompositionSettings = DEFAULT_EXPORT_COMPOSITION,
): FittedFrame {
  const backgroundColor = /^#[0-9a-f]{3}(?:[0-9a-f]{3})?$/i.test(settings.backgroundColor)
    ? settings.backgroundColor
    : DEFAULT_EXPORT_COMPOSITION.backgroundColor;
  context.fillStyle = backgroundColor;
  context.fillRect(0, 0, canvas.width, canvas.height);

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
