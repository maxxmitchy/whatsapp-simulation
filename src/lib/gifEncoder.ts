import * as gifencModule from 'gifenc';

type GifencApi = Pick<typeof gifencModule, 'applyPalette' | 'GIFEncoder' | 'quantize'>;
const gifenc = ((gifencModule as unknown as { default?: GifencApi }).default ?? gifencModule) as GifencApi;
const { applyPalette, GIFEncoder, quantize } = gifenc;

export type ConversationGifEncoder = {
  addFrame(rgba: Uint8Array | Uint8ClampedArray, delayMs: number): void;
  finish(): Uint8Array;
};

export function createConversationGifEncoder(width: number, height: number): ConversationGifEncoder {
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1) {
    throw new Error('GIF dimensions must be positive integers.');
  }

  const gif = GIFEncoder();
  let palette: number[][] | undefined;
  let frameCount = 0;
  let finished = false;

  return {
    addFrame(rgba, delayMs) {
      if (finished) throw new Error('The GIF encoder has already been finished.');
      if (rgba.length !== width * height * 4) {
        throw new Error('GIF frame pixel data does not match the configured dimensions.');
      }
      if (!Number.isFinite(delayMs)) throw new Error('GIF frame delay must be a finite number.');
      if (!palette) palette = quantize(rgba, 256, { format: 'rgb565' });
      const indexed = applyPalette(rgba, palette, 'rgb565');
      gif.writeFrame(indexed, width, height, {
        ...(frameCount === 0 ? { palette, repeat: 0 } : {}),
        delay: Math.max(20, Math.min(65_535, Math.round(delayMs))),
      });
      frameCount += 1;
    },
    finish() {
      if (finished) throw new Error('The GIF encoder has already been finished.');
      if (frameCount === 0) throw new Error('A GIF needs at least one frame.');
      gif.finish();
      finished = true;
      return gif.bytes();
    },
  };
}
