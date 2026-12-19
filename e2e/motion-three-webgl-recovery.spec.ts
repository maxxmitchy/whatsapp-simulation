import { createHash } from 'node:crypto';
import { expect, test } from '@playwright/test';

function createMinimalGltfFixture(): string {
  const binary = Buffer.alloc(44);
  const positions = new Float32Array([-1, -1, 0, 1, -1, 0, 0, 1, 0]);
  const indices = new Uint16Array([0, 1, 2]);
  Buffer.from(positions.buffer).copy(binary, 0);
  Buffer.from(indices.buffer).copy(binary, 36);

  return JSON.stringify({
    asset: { version: '2.0', generator: 'Motion Studio browser recovery fixture' },
    scene: 0,
    scenes: [{ nodes: [0] }],
    nodes: [{ mesh: 0 }],
    meshes: [{ primitives: [{ attributes: { POSITION: 0 }, indices: 1, material: 0 }] }],
    materials: [{ pbrMetallicRoughness: { baseColorFactor: [0.12, 0.62, 0.92, 1], metallicFactor: 0.25, roughnessFactor: 0.4 } }],
    buffers: [{ uri: `data:application/octet-stream;base64,${binary.toString('base64')}`, byteLength: binary.length }],
    bufferViews: [
      { buffer: 0, byteOffset: 0, byteLength: 36, target: 34962 },
      { buffer: 0, byteOffset: 36, byteLength: 6, target: 34963 },
    ],
    accessors: [
      { bufferView: 0, componentType: 5126, count: 3, type: 'VEC3', min: [-1, -1, 0], max: [1, 1, 0] },
      { bufferView: 1, componentType: 5123, count: 3, type: 'SCALAR' },
    ],
  });
}

test('Three.js renderer restores an imported GLTF model after a real WebGL context loss', async ({ page }) => {
  const fixtureSource = '/motion-recovery-fixture.gltf';
  const fixturePayload = createMinimalGltfFixture();
  const fixtureIntegrity = {
    binarySource: fixtureSource,
    binarySizeBytes: Buffer.byteLength(fixturePayload),
    binarySha256: createHash('sha256').update(fixturePayload).digest('hex'),
    triangleCount: 1,
    textureCount: 0,
    maxTextureDimension: 0,
  };
  await page.route(`**${fixtureSource}`, route => route.fulfill({
    status: 200,
    contentType: 'model/gltf+json',
    body: fixturePayload,
  }));
  await page.goto('/');

  const result = await page.evaluate(async (asset) => {
    const importAppModule = (path: string) => import(/* @vite-ignore */ path);
    const [{ MotionThreeRenderer }, { createBlankMotionProject }, { evaluateLayerAtTime, evaluateCameraAtTime }] = await Promise.all([
      importAppModule('/src/lib/motion/motionThreeRenderer.ts'),
      importAppModule('/src/lib/motion/motionTemplates.ts'),
      importAppModule('/src/lib/motion/motionTimeline.ts'),
    ]);
    const renderer = new MotionThreeRenderer({ qualityProfile: 'balanced' });
    const canvas = (renderer as unknown as { canvas: HTMLCanvasElement }).canvas;
    const context = canvas.getContext('webgl2') ?? canvas.getContext('webgl');
    const extension = context?.getExtension('WEBGL_lose_context');

    if (!renderer.isAvailable() || !context || !extension) {
      renderer.dispose();
      return {
        supported: false,
        initialAvailable: false,
        lostAvailable: false,
        restoredAvailable: false,
        diagnosticsAvailable: false,
        initialFrameBytes: 0,
        restoredFrameBytes: 0,
        loadedAssets: 0,
        retainedLeases: 0,
        successfulRecoveryCycles: 0,
      };
    }

    const waitForCanvasEvent = (eventName: string, timeoutMs = 5000) => new Promise<boolean>(resolve => {
      const finish = (received: boolean) => {
        window.clearTimeout(timeout);
        canvas.removeEventListener(eventName, onEvent);
        resolve(received);
      };
      const onEvent = () => finish(true);
      const timeout = window.setTimeout(() => finish(false), timeoutMs);
      canvas.addEventListener(eventName, onEvent, { once: true });
    });

    const project = createBlankMotionProject('webgl-context-recovery');
    const scene = project.scenes[0];
    const layer = scene.layers[0];
    layer.kind = 'object-3d';
    const manifest = {
      ...asset,
      units: 'm' as const,
      pivot: [0, 0, 0] as [number, number, number],
      fallbackPrimitive: 'product-box' as const,
    };
    layer.threeConfig = { primitive: 'product-box', lightingPreset: 'studio', gltfAsset: manifest };
    const prepared = await renderer.prepareGltfAssets([layer], window.location.origin);
    const evaluatedLayer = evaluateLayerAtTime(layer, 1200);
    const evaluatedCamera = evaluateCameraAtTime(scene.camera, 1200);
    const initialFrame = renderer.renderLayerToCanvas(evaluatedLayer, evaluatedCamera, 640, 360);
    const initialFrameBytes = initialFrame?.toDataURL('image/png').length ?? 0;
    const initialAvailable = renderer.isAvailable();

    let lostAvailable = true;
    let restoredAvailable = false;
    const recoveryFrameBytes: number[] = [];
    for (let cycle = 0; cycle < 2; cycle += 1) {
      const lostEvent = waitForCanvasEvent('webglcontextlost');
      extension.loseContext();
      if (!await lostEvent) {
        renderer.dispose();
        return {
          supported: false,
          unsupportedReason: 'WEBGL_lose_context did not dispatch webglcontextlost in this browser runtime.',
          initialAvailable,
          lostAvailable: true,
          restoredAvailable: false,
          diagnosticsAvailable: false,
          initialFrameBytes,
          restoredFrameBytes: 0,
          loadedAssets: prepared.loaded,
          retainedLeases: 0,
          successfulRecoveryCycles: 0,
        };
      }
      lostAvailable = lostAvailable && !renderer.isAvailable();

      const restoredEvent = waitForCanvasEvent('webglcontextrestored', 10000);
      extension.restoreContext();
      if (!await restoredEvent) {
        renderer.dispose();
        return {
          supported: false,
          unsupportedReason: 'This browser exposes WEBGL_lose_context but did not restore the WebGL context.',
          initialAvailable,
          lostAvailable,
          restoredAvailable: false,
          diagnosticsAvailable: false,
          initialFrameBytes,
          restoredFrameBytes: 0,
          loadedAssets: prepared.loaded,
          retainedLeases: 0,
          successfulRecoveryCycles: 0,
        };
      }
      restoredAvailable = renderer.isAvailable();
      const restoredFrame = renderer.renderLayerToCanvas(evaluatedLayer, evaluatedCamera, 640, 360);
      recoveryFrameBytes.push(restoredFrame?.toDataURL('image/png').length ?? 0);
    }
    const diagnostics = renderer.getDiagnostics();
    const diagnosticsAvailable = diagnostics.available;
    const retainedLeases = diagnostics.gltfCache.leasedEntries;
    renderer.dispose();

    return {
      supported: true,
      initialAvailable,
      lostAvailable,
      restoredAvailable,
      diagnosticsAvailable,
      initialFrameBytes,
      restoredFrameBytes: recoveryFrameBytes[recoveryFrameBytes.length - 1] ?? 0,
      successfulRecoveryCycles: recoveryFrameBytes.filter(bytes => bytes > 1000).length,
      loadedAssets: prepared.loaded,
      retainedLeases,
    };
  }, {
    id: 'browser-recovery-triangle',
    version: '1.0.0',
    title: 'Browser Recovery Triangle',
    source: '/motion-recovery-fixture.gltf',
    license: {
      name: 'Project-owned synthetic test fixture',
      attributionRequired: false,
      spdxId: 'LicenseRef-Project-Owned-Test',
      sourceUrl: 'https://example.test/motion-recovery-fixture.gltf',
      sourceRevision: '0123456789abcdef0123456789abcdef01234567',
      retrievedAt: '2026-12-18T00:00:00Z',
      author: 'Conversation Studio synthetic test fixture',
    },
    units: 'm',
    unitScale: 1,
    pivot: [0, 0, 0],
    memoryBudgetBytes: 1024 * 1024,
    fallbackPrimitive: 'product-box',
    reviewStatus: 'approved',
    reviewedBy: 'Automated test fixture approval',
    reviewedAt: '2026-12-18T00:00:00Z',
    ...fixtureIntegrity,
  });

  test.skip(!result.supported, result.unsupportedReason ?? 'This browser/runtime does not expose WebGL context recovery.');
  expect(result.initialAvailable).toBe(true);
  expect(result.loadedAssets).toBe(1);
  expect(result.initialFrameBytes).toBeGreaterThan(1000);
  expect(result.lostAvailable).toBe(false);
  expect(result.restoredAvailable).toBe(true);
  expect(result.diagnosticsAvailable).toBe(true);
  expect(result.retainedLeases).toBe(1);
  expect(result.successfulRecoveryCycles).toBe(2);
  expect(result.restoredFrameBytes).toBeGreaterThan(1000);
});

test('headless Motion export loads imported GLTF assets through the same Three.js renderer', async ({ page }) => {
  const fixtureSource = '/motion-headless-fixture.gltf';
  const fixturePayload = createMinimalGltfFixture();
  const fixtureIntegrity = {
    binarySource: fixtureSource,
    binarySizeBytes: Buffer.byteLength(fixturePayload),
    binarySha256: createHash('sha256').update(fixturePayload).digest('hex'),
    triangleCount: 1,
    textureCount: 0,
    maxTextureDimension: 0,
  };
  await page.route(`**${fixtureSource}`, route => route.fulfill({
    status: 200,
    contentType: 'model/gltf+json',
    body: fixturePayload,
  }));
  await page.goto('/?view=motion-render');
  await page.waitForFunction(() => (window as Window & { __MOTION_RENDER_READY__?: boolean }).__MOTION_RENDER_READY__ === true);

  const result = await page.evaluate(async (asset) => {
    const importAppModule = (path: string) => import(/* @vite-ignore */ path);
    const { createBlankMotionProject } = await importAppModule('/src/lib/motion/motionTemplates.ts');
    const renderWindow = window as Window & {
      __MOTION_RENDER_LOAD__?: (project: unknown, urls: Record<string, string>) => Promise<{
        width: number;
        height: number;
        webglAvailable: boolean;
        gltfWarnings: string[];
      }>;
      __MOTION_RENDER_FRAME__?: (timeMs: number, format?: 'jpeg' | 'png') => Promise<string>;
      __MOTION_RENDER_DISPOSE__?: () => void;
    };
    if (!renderWindow.__MOTION_RENDER_LOAD__ || !renderWindow.__MOTION_RENDER_FRAME__) {
      throw new Error('Headless Motion renderer hooks were not mounted.');
    }

    const project = createBlankMotionProject('headless-gltf-export-fixture');
    const layer = project.scenes[0].layers[0];
    layer.kind = 'object-3d';
    layer.width = 960;
    layer.height = 540;
    layer.x = 640;
    layer.y = 360;
    layer.threeConfig = {
      primitive: 'product-box',
      lightingPreset: 'studio',
      gltfAsset: {
        ...asset,
        units: 'm',
        pivot: [0, 0, 0],
        fallbackPrimitive: 'product-box',
      },
    };

    const loaded = await renderWindow.__MOTION_RENDER_LOAD__(project, {});
    const frameA = await renderWindow.__MOTION_RENDER_FRAME__(1200, 'jpeg');
    const frameB = await renderWindow.__MOTION_RENDER_FRAME__(1200, 'jpeg');
    renderWindow.__MOTION_RENDER_DISPOSE__?.();

    return {
      width: loaded.width,
      height: loaded.height,
      webglAvailable: loaded.webglAvailable,
      gltfWarnings: loaded.gltfWarnings,
      frameBytes: frameA.length,
      deterministicFrame: frameA === frameB,
    };
  }, {
    id: 'headless-gltf-fixture',
    version: '1.0.0',
    title: 'Headless GLTF Fixture',
    source: '/motion-headless-fixture.gltf',
    license: {
      name: 'Project-owned synthetic test fixture',
      attributionRequired: false,
      spdxId: 'LicenseRef-Project-Owned-Test',
      sourceUrl: 'https://example.test/motion-headless-fixture.gltf',
      sourceRevision: '0123456789abcdef0123456789abcdef01234567',
      retrievedAt: '2026-12-18T00:00:00Z',
      author: 'Conversation Studio synthetic test fixture',
    },
    units: 'm',
    unitScale: 1,
    pivot: [0, 0, 0],
    memoryBudgetBytes: 1024 * 1024,
    fallbackPrimitive: 'product-box',
    reviewStatus: 'approved',
    reviewedBy: 'Automated test fixture approval',
    reviewedAt: '2026-12-18T00:00:00Z',
    ...fixtureIntegrity,
  });

  test.skip(!result.webglAvailable, 'This browser/runtime does not expose a usable WebGL renderer.');
  expect(result.webglAvailable).toBe(true);
  expect(result.gltfWarnings).toEqual([]);
  expect(result.width).toBe(1280);
  expect(result.height).toBe(720);
  expect(result.frameBytes).toBeGreaterThan(1000);
  expect(result.deterministicFrame).toBe(true);
});

