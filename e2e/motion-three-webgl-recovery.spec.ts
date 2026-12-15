import { expect, test } from '@playwright/test';

test('Three.js renderer recovers after a real WebGL context loss', async ({ page }) => {
  await page.goto('/');

  const result = await page.evaluate(async () => {
    const [{ MotionThreeRenderer }, { createBlankMotionProject }, { evaluateLayerAtTime, evaluateCameraAtTime }] = await Promise.all([
      import('/src/lib/motion/motionThreeRenderer.ts'),
      import('/src/lib/motion/motionTemplates.ts'),
      import('/src/lib/motion/motionTimeline.ts'),
    ]);
    const renderer = new MotionThreeRenderer({ qualityProfile: 'balanced' });
    const canvas = (renderer as unknown as { canvas: HTMLCanvasElement }).canvas;
    const context = canvas.getContext('webgl2') ?? canvas.getContext('webgl');
    const extension = context?.getExtension('WEBGL_lose_context');

    if (!renderer.isAvailable() || !context || !extension) {
      renderer.dispose();
      return { supported: false, initialAvailable: renderer.isAvailable(), lostAvailable: false, restoredAvailable: false, diagnosticsAvailable: false, initialFrameBytes: 0, restoredFrameBytes: 0 };
    }

    const waitForCanvasEvent = (eventName: string) => new Promise<void>((resolve, reject) => {
      const timeout = window.setTimeout(() => reject(new Error(`Timed out waiting for ${eventName}`)), 5000);
      canvas.addEventListener(eventName, () => {
        window.clearTimeout(timeout);
        resolve();
      }, { once: true });
    });

    const project = createBlankMotionProject('webgl-context-recovery');
    const scene = project.scenes[0];
    const layer = scene.layers[0];
    layer.kind = 'object-3d';
    layer.threeConfig = { primitive: 'product-box', lightingPreset: 'studio' };
    const evaluatedLayer = evaluateLayerAtTime(layer, 1200);
    const evaluatedCamera = evaluateCameraAtTime(scene.camera, 1200);
    const initialFrame = renderer.renderLayerToCanvas(evaluatedLayer, evaluatedCamera, 640, 360);
    const initialFrameBytes = initialFrame?.toDataURL('image/png').length ?? 0;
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
    const restoredFrame = renderer.renderLayerToCanvas(evaluatedLayer, evaluatedCamera, 640, 360);
    const restoredFrameBytes = restoredFrame?.toDataURL('image/png').length ?? 0;
    const diagnosticsAvailable = renderer.getDiagnostics().available;
    renderer.dispose();

    return { supported: true, initialAvailable, lostAvailable, restoredAvailable, diagnosticsAvailable, initialFrameBytes, restoredFrameBytes };
  });

  test.skip(!result.supported, 'This browser/runtime does not expose WebGL or WEBGL_lose_context.');
  expect(result.initialAvailable).toBe(true);
  expect(result.lostAvailable).toBe(false);
  expect(result.restoredAvailable).toBe(true);
  expect(result.diagnosticsAvailable).toBe(true);
  expect(result.initialFrameBytes).toBeGreaterThan(1000);
  expect(result.restoredFrameBytes).toBeGreaterThan(1000);
});
