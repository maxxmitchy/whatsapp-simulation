export type CanvasRatio = '9:16' | '1:1' | '16:9';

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

export function getExportCanvasDimensions(ratio: CanvasRatio): CanvasDimensions {
  switch (ratio) {
    case '1:1': return { width: 1080, height: 1080 };
    case '16:9': return { width: 1920, height: 1080 };
    case '9:16':
    default: return { width: 1080, height: 1920 };
  }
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
