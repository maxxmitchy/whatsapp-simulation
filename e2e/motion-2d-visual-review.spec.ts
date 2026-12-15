import { expect, test } from '@playwright/test';

test('capture all 52 procedural 2D illustrations for rendered visual review', async ({ page }) => {
  await page.goto('/');
  const result = await page.evaluate(async () => {
    const importAppModule = (path: string) => import(/* @vite-ignore */ path);
    const { ILLUSTRATION_CATALOG, drawIllustrationPreset } = await importAppModule('/src/lib/motion/motionCutoutLibrary.ts');
    const columns = 8;
    const cellWidth = 160;
    const cellHeight = 180;
    const rows = Math.ceil(ILLUSTRATION_CATALOG.length / columns);
    const canvas = document.createElement('canvas');
    canvas.id = 'motion-2d-asset-review-atlas';
    canvas.width = columns * cellWidth;
    canvas.height = rows * cellHeight;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) throw new Error('2D canvas context unavailable for asset review atlas.');

    const background = [11, 18, 32];
    // Paint the entire atlas, including unused cells in the final row, so
    // transparent canvas pixels never inherit the browser's white page.
    ctx.fillStyle = 'rgb(11, 18, 32)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    const failed: string[] = [];
    for (const [index, asset] of ILLUSTRATION_CATALOG.entries()) {
      const x = (index % columns) * cellWidth;
      const y = Math.floor(index / columns) * cellHeight;
      ctx.fillStyle = 'rgb(11, 18, 32)';
      ctx.fillRect(x, y, cellWidth, cellHeight);
      ctx.save();
      ctx.translate(x + 20, y + 8);
      drawIllustrationPreset(ctx, asset.id, 120, 120, {
        accentColor: asset.defaultColor,
        secondaryColor: asset.defaultSecondary,
        cutoutBorder: true,
        timeMs: 1200,
      });
      ctx.restore();

      ctx.fillStyle = '#f8fafc';
      ctx.font = '600 11px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(asset.id, x + cellWidth / 2, y + 158, cellWidth - 12);

      const pixels = ctx.getImageData(x + 8, y + 4, cellWidth - 16, 132).data;
      let changedPixels = 0;
      for (let offset = 0; offset < pixels.length; offset += 4) {
        if (pixels[offset] !== background[0] || pixels[offset + 1] !== background[1] || pixels[offset + 2] !== background[2]) {
          changedPixels += 1;
        }
      }
      if (changedPixels < 40) failed.push(asset.id);
    }

    document.body.replaceChildren(canvas);
    // The atlas is taller than the default Playwright viewport (7 rows × 180px).
    // Remove browser body margins so a full-page screenshot captures the exact
    // canvas bounds instead of silently truncating the final rows.
    document.documentElement.style.margin = '0';
    document.body.style.margin = '0';
    document.body.style.width = `${canvas.width}px`;
    document.body.style.height = `${canvas.height}px`;
    return {
      assetCount: ILLUSTRATION_CATALOG.length,
      uniqueIds: new Set(ILLUSTRATION_CATALOG.map(asset => asset.id)).size,
      failed,
      width: canvas.width,
      height: canvas.height,
    };
  });

  await page.screenshot({ path: 'test-results/motion-2d-asset-review-atlas.png', fullPage: true });
  expect(result.assetCount).toBe(52);
  expect(result.uniqueIds).toBe(52);
  expect(result.failed).toEqual([]);
  expect(result.width).toBe(1280);
  expect(result.height).toBe(1260);
});

test('capture the balanced 2D showcase at its native 16:9 composition', async ({ page }) => {
  await page.goto('/');
  const result = await page.evaluate(async () => {
    const importAppModule = (path: string) => import(/* @vite-ignore */ path);
    const [{ createBalanced2DAssetShowcaseTemplate }, { renderMotionFrameToCanvas }] = await Promise.all([
      importAppModule('/src/lib/motion/motionTemplates.ts'),
      importAppModule('/src/lib/motion/motionCanvasEngine.ts'),
    ]);
    const project = createBalanced2DAssetShowcaseTemplate('visual-review-16x9');
    const canvas = document.createElement('canvas');
    canvas.id = 'motion-2d-showcase-review';
    canvas.width = project.width;
    canvas.height = project.height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('2D canvas context unavailable for showcase review.');
    renderMotionFrameToCanvas(ctx, project, 2600, { showSelectionOverlay: false });
    document.body.replaceChildren(canvas);
    const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    let visiblePixels = 0;
    for (let offset = 3; offset < pixels.length; offset += 4) {
      if (pixels[offset] > 8) visiblePixels += 1;
    }
    return {
      width: project.width,
      height: project.height,
      aspectRatio: project.aspectRatio,
      sceneCount: project.scenes.length,
      visiblePixels,
    };
  });

  await page.screenshot({ path: 'test-results/motion-2d-showcase-16x9.png' });
  expect(result.aspectRatio).toBe('16:9');
  expect(result.width).toBe(1280);
  expect(result.height).toBe(720);
  expect(result.sceneCount).toBeGreaterThan(1);
  expect(result.visiblePixels).toBeGreaterThan(100_000);
});
