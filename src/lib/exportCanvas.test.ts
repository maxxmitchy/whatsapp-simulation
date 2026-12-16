import assert from 'node:assert/strict';
import test from 'node:test';
import { composeFrameIntoCanvas, composeFrameIntoRegion, fitFrameIntoCanvas, getExportCanvasDimensions, getExportCaptureScale, getPresetExportRegions, getResponsiveExportComposition, getResponsiveExportLayoutMode, getSafeAreaInsets, DEFAULT_EXPORT_COMPOSITION } from './exportCanvas';

test('returns standard portrait, square and landscape export dimensions', () => {
  assert.deepEqual(getExportCanvasDimensions('9:16'), { width: 1080, height: 1920 });
  assert.deepEqual(getExportCanvasDimensions('9:20'), { width: 1080, height: 2400 });
  assert.deepEqual(getExportCanvasDimensions('1:1'), { width: 1080, height: 1080 });
  assert.deepEqual(getExportCanvasDimensions('16:9'), { width: 1920, height: 1080 });
});

test('supports 1080p, 1440p and 4K output for portrait, square and landscape canvases', () => {
  assert.deepEqual(getExportCanvasDimensions('9:16', '1080p'), { width: 1080, height: 1920 });
  assert.deepEqual(getExportCanvasDimensions('9:16', '1440p'), { width: 1440, height: 2560 });
  assert.deepEqual(getExportCanvasDimensions('9:16', '4k'), { width: 2160, height: 3840 });
  assert.deepEqual(getExportCanvasDimensions('9:20', '4k'), { width: 2160, height: 4800 });
  assert.deepEqual(getExportCanvasDimensions('1:1', '4k'), { width: 2160, height: 2160 });
  assert.deepEqual(getExportCanvasDimensions('16:9', '4k'), { width: 3840, height: 2160 });
});

test('calculates a higher source capture scale for high-resolution output', () => {
  const standard = getExportCaptureScale(412, 924, 1080, 1920);
  const high = getExportCaptureScale(412, 924, 1440, 2560);
  const fourK = getExportCaptureScale(412, 924, 2160, 3840);
  assert.ok(high > standard);
  assert.ok(fourK > high);
  assert.ok(fourK <= 6);
});

test('captures phone-native canvases at the same tighter margin used for composition', () => {
  const socialScale = getExportCaptureScale(428, 940, 1080, 1920);
  const phoneNativeScale = getExportCaptureScale(428, 940, 1080, 2400);
  assert.ok(phoneNativeScale > socialScale);
  assert.ok(phoneNativeScale <= 6);
});

test('provides platform safe-area guidance only for portrait social canvases', () => {
  assert.equal(getSafeAreaInsets('9:16', 'none'), null);
  assert.equal(getSafeAreaInsets('1:1', 'instagram-reels'), null);
  assert.equal(getSafeAreaInsets('9:20', 'tiktok'), null);
  assert.deepEqual(getSafeAreaInsets('9:16', 'instagram-reels'), {
    top: 0.14, right: 0.06, bottom: 0.35, left: 0.06,
  });
  const tiktok = getSafeAreaInsets('9:16', 'tiktok');
  assert.ok(tiktok);
  assert.equal(Math.round(tiktok.top * 1920), 108);
  assert.equal(Math.round(tiktok.right * 1080), 120);
  assert.equal(Math.round(tiktok.bottom * 1920), 356);
  assert.equal(Math.round(tiktok.left * 1080), 56);
});

test('fits a phone preview without cropping or distorting its aspect ratio', () => {
  const fitted = fitFrameIntoCanvas(360, 720, 1080, 1920);
  assert.equal(fitted.width / fitted.height, 0.5);
  assert.equal(fitted.x, 96);
  assert.equal(fitted.y, 72);
  assert.ok(fitted.x >= 72 && fitted.y >= 72);
});

test('fits a standard phone viewport on a native 9:20 canvas without side gutters or distortion', () => {
  const canvas = getExportCanvasDimensions('9:20');
  const frame = composeFrameIntoCanvas(412, 924, canvas.width, canvas.height);
  expectFrameWithinCanvas(frame, canvas.width, canvas.height);
  assert.ok(Math.abs(frame.width / frame.height - 412 / 924) < 0.002);
  assert.ok(frame.width / canvas.width > 0.95);
  assert.ok(frame.width / canvas.width > composeFrameIntoCanvas(412, 924, 1080, 1920).width / 1080);
});

test('retains social safe margins on a 9:16 canvas', () => {
  const canvas = getExportCanvasDimensions('9:16');
  const frame = composeFrameIntoCanvas(412, 924, canvas.width, canvas.height);
  assert.ok(frame.x >= 72);
  assert.ok(frame.y >= 72);
  assert.ok(frame.width / canvas.width < 0.9);
});

test('keeps the default composition centred and within the canvas', () => {
  const canvas = getExportCanvasDimensions('9:16');
  const frame = composeFrameIntoCanvas(412, 924, canvas.width, canvas.height);
  assert.equal(frame.x, Math.round((canvas.width - frame.width) / 2));
  assert.equal(frame.y, Math.round((canvas.height - frame.height) / 2));
  assert.ok(frame.x >= 72 && frame.y >= 72);
  assert.ok(frame.x + frame.width <= canvas.width - 72);
  assert.ok(frame.y + frame.height <= canvas.height - 72);
  assert.equal(DEFAULT_EXPORT_COMPOSITION.frameMode, 'device');
  assert.equal(DEFAULT_EXPORT_COMPOSITION.scalePercent, 100);
});

test('supports smaller screen-only frames and vertical positioning', () => {
  const full = composeFrameIntoCanvas(412, 924, 1080, 1920, {
    ...DEFAULT_EXPORT_COMPOSITION,
    frameMode: 'screen',
    scalePercent: 80,
    verticalPosition: 'top',
  });
  const centered = composeFrameIntoCanvas(412, 924, 1080, 1920);
  assert.ok(full.width < centered.width);
  assert.equal(full.y, 72);
});

test('supports horizontal and vertical alignment without cropping', () => {
  const options = {
    ...DEFAULT_EXPORT_COMPOSITION,
    horizontalPosition: 'right' as const,
    verticalPosition: 'bottom' as const,
  };
  const frame = composeFrameIntoCanvas(400, 900, 1080, 1080, options);
  assert.equal(frame.x + frame.width, 1008);
  assert.equal(frame.y + frame.height, 1008);
  assert.ok(frame.x >= 72 && frame.y >= 72);
});

test('clamps scale percent to keep composition inside its canvas', () => {
  const frame = composeFrameIntoCanvas(400, 900, 1080, 1920, {
    ...DEFAULT_EXPORT_COMPOSITION,
    scalePercent: 140,
  });
  assert.ok(frame.x >= 72 && frame.y >= 72);
  assert.ok(frame.x + frame.width <= 1008);
  assert.ok(frame.y + frame.height <= 1848);
});

test('rejects impossible export canvas dimensions', () => {
  assert.throws(() => fitFrameIntoCanvas(0, 720, 1080, 1920), /Invalid export canvas dimensions/);
  assert.throws(() => fitFrameIntoCanvas(360, 720, 100, 100, 50), /Invalid export canvas dimensions/);
});

test('provides a portrait creator-over-advert preset matching the reference content zone', () => {
  const preset = getPresetExportRegions('reels-background-ad', '9:16');
  assert.deepEqual(preset.mainRegion, { x: 0.03, y: 0.035, width: 0.94, height: 0.78 });
  assert.deepEqual(preset.advertRegion, { x: 0.04, y: 0.84, width: 0.92, height: 0.12 });
  assert.ok(preset.mainRegion.x + preset.mainRegion.width <= 0.98);
  assert.ok(preset.mainRegion.y + preset.mainRegion.height < preset.advertRegion.y);
});

test('normalizes saved side-ad settings for portrait rendering, including existing projects', () => {
  const saved = { ...DEFAULT_EXPORT_COMPOSITION, layoutMode: 'side-ad' as const, mainRegion: { x: 0.035, y: 0.045, width: 0.64, height: 0.91 }, advertRegion: { x: 0.71, y: 0.045, width: 0.255, height: 0.91 } };
  const portrait = getResponsiveExportComposition(saved, '9:16');
  assert.equal(portrait.layoutMode, 'bottom-ad');
  assert.deepEqual(portrait.mainRegion, getPresetExportRegions('bottom-ad', '9:16').mainRegion);
  assert.deepEqual(portrait.advertRegion, getPresetExportRegions('bottom-ad', '9:16').advertRegion);
  assert.equal(getResponsiveExportComposition(saved, '16:9'), saved);
  assert.equal(saved.layoutMode, 'side-ad');
});

test('moves side adverts below the simulation when switching to portrait or square exports', () => {
  for (const ratio of ['9:16', '9:20', '4:5', '1:1'] as const) {
    assert.equal(getResponsiveExportLayoutMode('side-ad', ratio), 'bottom-ad');
  }
  assert.equal(getResponsiveExportLayoutMode('side-ad', '16:9'), 'side-ad');
  assert.equal(getResponsiveExportLayoutMode('bottom-ad', '16:9'), 'bottom-ad');
  assert.equal(getResponsiveExportLayoutMode('custom', '9:16'), 'custom');
  assert.equal(getResponsiveExportLayoutMode('single-frame', '9:16'), 'single-frame');
});

test('provides sensible advert placements for bottom and side layouts on every canvas ratio', () => {
  for (const ratio of ['9:16', '9:20', '1:1', '16:9'] as const) {
    const bottom = getPresetExportRegions('bottom-ad', ratio);
    const side = getPresetExportRegions('side-ad', ratio);
    assert.ok(bottom.mainRegion.y + bottom.mainRegion.height <= bottom.advertRegion.y);
    assert.ok(side.mainRegion.x + side.mainRegion.width <= side.advertRegion.x);
    assert.ok(side.mainRegion.width > 0 && side.advertRegion.width > 0);
  }
});

test('keeps imported custom regions inside the canvas when their values are invalid', () => {
  const frame = composeFrameIntoRegion(400, 800, 1080, 1920, {
    x: 1,
    y: -2,
    width: 2,
    height: Number.NaN,
  }, {
    ...DEFAULT_EXPORT_COMPOSITION,
    layoutMode: 'custom',
    frameMode: 'screen',
  });

  expectFrameWithinCanvas(frame, 1080, 1920);
});

function expectFrameWithinCanvas(frame: { x: number; y: number; width: number; height: number }, width: number, height: number) {
  assert.ok(frame.x >= 0);
  assert.ok(frame.y >= 0);
  assert.ok(frame.width > 0 && frame.height > 0);
  assert.ok(frame.x + frame.width <= width);
  assert.ok(frame.y + frame.height <= height);
}

test('fits main content within a custom region without cropping or distortion', () => {
  const region = { x: 0.05, y: 0.1, width: 0.8, height: 0.65 };
  const frame = composeFrameIntoRegion(412, 924, 1080, 1920, region, {
    ...DEFAULT_EXPORT_COMPOSITION,
    layoutMode: 'custom',
    frameMode: 'screen',
  });
  const regionLeft = 1080 * region.x;
  const regionTop = 1920 * region.y;
  const regionRight = 1080 * (region.x + region.width);
  const regionBottom = 1920 * (region.y + region.height);
  assert.ok(frame.x >= regionLeft);
  assert.ok(frame.y >= regionTop);
  assert.ok(frame.x + frame.width <= regionRight + 1);
  assert.ok(frame.y + frame.height <= regionBottom + 1);
  assert.ok(Math.abs(frame.width / frame.height - 412 / 924) < 0.002);
});

test('captures enough source pixels for the selected main region at higher resolutions', () => {
  const settings = {
    ...DEFAULT_EXPORT_COMPOSITION,
    layoutMode: 'reels-background-ad' as const,
    mainRegion: { x: 0, y: 0.065, width: 0.84, height: 0.69 },
  };
  const standard = getExportCaptureScale(412, 924, 1080, 1920, settings);
  const high = getExportCaptureScale(412, 924, 1440, 2560, settings);
  assert.ok(high > standard);
});

