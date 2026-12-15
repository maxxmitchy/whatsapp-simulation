export interface MotionThreeFrameComparison {
  width: number;
  height: number;
  pixelCount: number;
  changedPixels: number;
  changedPixelRatio: number;
  meanAbsoluteError: number;
  maxChannelError: number;
  passed: boolean;
}

export interface MotionThreeFrameComparisonOptions {
  channelTolerance?: number;
  maxMeanAbsoluteError?: number;
  maxChangedPixelRatio?: number;
  transparentAlphaThreshold?: number;
}

/**
 * Compares deterministic RGBA frames. RGB differences under fully transparent pixels
 * are ignored because browsers may leave undefined colour values behind alpha zero.
 */
export function compareMotionThreeFramePixels(
  actual: Uint8Array | Uint8ClampedArray,
  expected: Uint8Array | Uint8ClampedArray,
  width: number,
  height: number,
  options: MotionThreeFrameComparisonOptions = {},
): MotionThreeFrameComparison {
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1) {
    throw new Error('Frame comparison dimensions must be positive integers.');
  }
  const expectedLength = width * height * 4;
  if (actual.length !== expectedLength || expected.length !== expectedLength) {
    throw new Error(`RGBA frame buffers must contain exactly ${expectedLength} bytes.`);
  }

  const finiteOr = (value: number | undefined, fallback: number) => Number.isFinite(value) ? value as number : fallback;
  const channelTolerance = Math.max(0, finiteOr(options.channelTolerance, 2));
  const maxMeanAbsoluteError = Math.max(0, finiteOr(options.maxMeanAbsoluteError, 1.5));
  const maxChangedPixelRatio = Math.min(1, Math.max(0, finiteOr(options.maxChangedPixelRatio, 0.002)));
  const alphaThreshold = Math.min(255, Math.max(0, finiteOr(options.transparentAlphaThreshold, 1)));
  let changedPixels = 0;
  let absoluteError = 0;
  let comparedChannels = 0;
  let maxChannelError = 0;

  for (let offset = 0; offset < expectedLength; offset += 4) {
    const alphaActual = actual[offset + 3];
    const alphaExpected = expected[offset + 3];
    let pixelChanged = false;
    for (let channel = 0; channel < 4; channel += 1) {
      if (channel < 3 && alphaActual < alphaThreshold && alphaExpected < alphaThreshold) continue;
      const error = Math.abs(actual[offset + channel] - expected[offset + channel]);
      absoluteError += error;
      comparedChannels += 1;
      maxChannelError = Math.max(maxChannelError, error);
      if (error > channelTolerance) pixelChanged = true;
    }
    if (pixelChanged) changedPixels += 1;
  }

  const pixelCount = width * height;
  const changedPixelRatio = changedPixels / pixelCount;
  const meanAbsoluteError = comparedChannels ? absoluteError / comparedChannels : 0;
  return {
    width,
    height,
    pixelCount,
    changedPixels,
    changedPixelRatio,
    meanAbsoluteError,
    maxChannelError,
    passed: meanAbsoluteError <= maxMeanAbsoluteError && changedPixelRatio <= maxChangedPixelRatio,
  };
}
