import { expect, test } from '@playwright/test';

test('Three.js product rendering preserves logical dimensions at DPR 1, 1.5 and 2', async ({ browser }) => {
  for (const deviceScaleFactor of [1, 1.5, 2]) {
    const context = await browser.newContext({
      viewport: { width: 1280, height: 720 },
      deviceScaleFactor,
    });
    try {
      const page = await context.newPage();
      await page.goto('/');
      const result = await page.evaluate(async () => {
        const importAppModule = (path: string) => import(/* @vite-ignore */ path);
        const [
          { MOTION_GOLDEN_VIDEO_FIXTURES, createMotionGoldenVideoProject, getGoldenVideoFrameTime },
          { renderMotionFrameToCanvas },
          { MotionThreeRenderer },
        ] = await Promise.all([
          importAppModule('/src/lib/motion/motionGoldenVideoFixtures.ts'),
          importAppModule('/src/lib/motion/motionCanvasEngine.ts'),
          importAppModule('/src/lib/motion/motionThreeRenderer.ts'),
        ]);
        const fixture = MOTION_GOLDEN_VIDEO_FIXTURES.find(
          (entry: { id: string }) => entry.id === 'headphones-product-landscape',
        );
        if (!fixture) throw new Error('Landscape headphone fixture is missing.');
        const project = createMotionGoldenVideoProject(fixture);
        const canvas = document.createElement('canvas');
        canvas.width = fixture.width;
        canvas.height = fixture.height;
        const context = canvas.getContext('2d');
        if (!context) throw new Error('Could not create logical project canvas.');
        const renderer = new MotionThreeRenderer({ qualityProfile: 'performance' });
        try {
          if (!renderer.isAvailable()) throw new Error('Three.js WebGL renderer is unavailable in the DPR browser test.');
          const samples = [0, 900, 2700, 5100].map((time: number) => getGoldenVideoFrameTime(fixture, time));
          const diagnostics = [];
          for (const timeMs of samples) {
            renderMotionFrameToCanvas(context, project, timeMs, {
              threeRenderer: renderer,
              showSelectionOverlay: false,
            });
            diagnostics.push(renderer.getDiagnostics());
          }
          return {
            devicePixelRatio: window.devicePixelRatio,
            canvasWidth: canvas.width,
            canvasHeight: canvas.height,
            diagnostics: diagnostics.map((entry: { pixelRatio: number; renderTarget: { width: number; height: number } }) => ({
              pixelRatio: entry.pixelRatio,
              renderTarget: entry.renderTarget,
            })),
          };
        } finally {
          renderer.dispose();
        }
      });
      expect(result.devicePixelRatio).toBe(deviceScaleFactor);
      expect(result.canvasWidth).toBe(1280);
      expect(result.canvasHeight).toBe(720);
      for (const diagnostic of result.diagnostics) {
        expect(diagnostic.pixelRatio).toBe(1);
        expect(diagnostic.renderTarget).toEqual({ width: 1280, height: 720 });
      }
    } finally {
      await context.close();
    }
  }
});
