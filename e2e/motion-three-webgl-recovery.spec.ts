import { expect, test } from '@playwright/test';

test('Three.js renderer recovers after a real WebGL context loss', async ({ page }) => {
  await page.goto('/');

  const result = await page.evaluate(async () => {
    const { MotionThreeRenderer } = await import('/src/lib/motion/motionThreeRenderer.ts');
    const renderer = new MotionThreeRenderer({ qualityProfile: 'balanced' });
    const canvas = (renderer as unknown as { canvas: HTMLCanvasElement }).canvas;
    const context = canvas.getContext('webgl2') ?? canvas.getContext('webgl');
    const extension = context?.getExtension('WEBGL_lose_context');

    if (!renderer.isAvailable() || !context || !extension) {
      renderer.dispose();
      return { supported: false, initialAvailable: renderer.isAvailable(), lostAvailable: false, restoredAvailable: false };
    }

    const waitForCanvasEvent = (eventName: string) => new Promise<void>((resolve, reject) => {
      const timeout = window.setTimeout(() => reject(new Error(`Timed out waiting for ${eventName}`)), 5000);
      canvas.addEventListener(eventName, () => {
        window.clearTimeout(timeout);
        resolve();
      }, { once: true });
    });

    const initialAvailable = renderer.isAvailable();
    const lostEvent = waitForCanvasEvent('webglcontextlost');
    extension.loseContext();
    await lostEvent;
    const lostAvailable = renderer.isAvailable();

    const restoredEvent = waitForCanvasEvent('webglcontextrestored');
    extension.restoreContext();
    await restoredEvent;
    // The restoration callback rebuilds shared environment resources synchronously.
    const restoredAvailable = renderer.isAvailable();
    const diagnosticsAvailable = renderer.getDiagnostics().available;
    renderer.dispose();

    return { supported: true, initialAvailable, lostAvailable, restoredAvailable, diagnosticsAvailable };
  });

  test.skip(!result.supported, 'This browser/runtime does not expose WebGL or WEBGL_lose_context.');
  expect(result.initialAvailable).toBe(true);
  expect(result.lostAvailable).toBe(false);
  expect(result.restoredAvailable).toBe(true);
  expect(result.diagnosticsAvailable).toBe(true);
});
