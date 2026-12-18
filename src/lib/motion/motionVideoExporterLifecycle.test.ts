import test from 'node:test';
import assert from 'node:assert/strict';
import {
  prepareMotionExportResources,
  withManagedMotionExportThreeRenderer,
  type MotionExportThreePreparer,
} from './motionVideoExporter';
import { createKidneyGlomerulusRealismProject, createPremiumHeadphoneRealismProject } from './motionRealismDemoStories';
import type { MotionThreeEnvironmentPreparationResult } from './motionThreeRenderer';

function createStubThreePreparer(overrides: Partial<MotionExportThreePreparer> = {}): {
  preparer: MotionExportThreePreparer;
  disposedCount: () => number;
  envCalls: () => number;
  gltfCalls: () => number;
} {
  let disposed = 0;
  let envCount = 0;
  let gltfCount = 0;

  const preparer: MotionExportThreePreparer = {
    isAvailable: () => true,
    prepareEnvironmentAssets: async () => {
      envCount += 1;
      return {
        loaded: 1,
        presets: ['soft-product'],
        slugs: ['studio_small_09'],
        rejectedSlugs: [],
        fallbackSlugs: [],
        fallbackUsed: false,
        errors: [],
      };
    },
    prepareGltfAssets: async () => {
      gltfCount += 1;
      return { loaded: 0, errors: [] };
    },
    getGltfLoadErrors: () => [],
    dispose: () => {
      disposed += 1;
    },
    ...overrides,
  };

  return {
    preparer,
    disposedCount: () => disposed,
    envCalls: () => envCount,
    gltfCalls: () => gltfCount,
  };
}

test('prepareMotionExportResources surfaces HDRI failures and procedural fallback honestly in warnings and metadata', async () => {
  const project = createPremiumHeadphoneRealismProject({ aspectRatio: '16:9' });
  const envFailure: MotionThreeEnvironmentPreparationResult = {
    loaded: 0,
    presets: ['soft-product'],
    slugs: [],
    rejectedSlugs: ['studio_small_09'],
    fallbackSlugs: ['studio_small_09'],
    fallbackUsed: true,
    errors: ['HDRI environment "studio_small_09" is not approved for production use (review status: pending). Using procedural studio PMREM fallback.'],
  };
  const stub = createStubThreePreparer({
    prepareEnvironmentAssets: async () => envFailure,
  });

  const result = await prepareMotionExportResources(project, {
    threeRenderer: stub.preparer,
    needsThree: true,
    strictHdri: false,
  });

  assert.deepEqual(result.hdriLoadedSlugs, []);
  assert.equal(result.hdriFallbackUsed, true);
  assert.equal(result.hdriWarnings.length, 1);
  assert.match(result.hdriWarnings[0], /studio_small_09.*pending/i);
  assert.ok(result.warnings.some(w => /HDRI environment notice:/i.test(w)));
});

test('prepareMotionExportResources throws a blocking error when strictHdri is enabled and HDRI preparation falls back', async () => {
  const project = createPremiumHeadphoneRealismProject({ aspectRatio: '16:9' });
  const stub = createStubThreePreparer({
    prepareEnvironmentAssets: async () => ({
      loaded: 0,
      presets: ['soft-product'],
      slugs: [],
      rejectedSlugs: [],
      fallbackSlugs: ['studio_small_09'],
      fallbackUsed: true,
      errors: ['HDRI environment "studio_small_09" failed to load (HTTP 404). Using procedural studio PMREM fallback.'],
    }),
  });

  await assert.rejects(
    () =>
      withManagedMotionExportThreeRenderer(
        { needsThree: true, createRenderer: () => stub.preparer },
        renderer =>
          prepareMotionExportResources(project, {
            threeRenderer: renderer,
            needsThree: true,
            strictHdri: true,
          }),
      ),
    /Strict HDRI export failed/i,
  );
  assert.equal(stub.disposedCount(), 1, 'owned Three.js renderer must be disposed when strict HDRI check fails');
});

test('prepareMotionExportResources respects AbortSignal during SVG preloading and disposes owned WebGL renderer', async () => {
  const project = createKidneyGlomerulusRealismProject({ aspectRatio: '16:9' });
  const controller = new AbortController();
  const stub = createStubThreePreparer();

  await assert.rejects(
    () =>
      withManagedMotionExportThreeRenderer(
        { needsThree: true, createRenderer: () => stub.preparer },
        renderer =>
          prepareMotionExportResources(project, {
            threeRenderer: renderer,
            needsThree: true,
            signal: controller.signal,
            decodeSvgImage: (_markup, _name, decodeOptions) =>
              new Promise((_resolve, reject) => {
                decodeOptions.signal?.addEventListener(
                  'abort',
                  () => {
                    const err = new Error('Motion export aborted.');
                    err.name = 'AbortError';
                    reject(err);
                  },
                  { once: true },
                );
                queueMicrotask(() => controller.abort());
              }),
          }),
      ),
    (err: unknown) => err instanceof Error && err.name === 'AbortError',
  );

  assert.equal(stub.disposedCount(), 1, 'owned renderer must be disposed when aborted during SVG preload');
  assert.equal(stub.envCalls(), 0, 'HDRI preparation must not start after SVG preload abort');
});

test('prepareMotionExportResources respects AbortSignal during HDRI preparation and disposes owned renderer', async () => {
  const project = createPremiumHeadphoneRealismProject({ aspectRatio: '16:9' });
  const controller = new AbortController();
  const stub = createStubThreePreparer({
    prepareEnvironmentAssets: async (_layers, _origin, opts) =>
      new Promise((_resolve, reject) => {
        opts?.signal?.addEventListener(
          'abort',
          () => {
            const err = new Error('HDRI preparation aborted.');
            err.name = 'AbortError';
            reject(err);
          },
          { once: true },
        );
        queueMicrotask(() => controller.abort());
      }),
  });

  await assert.rejects(
    () =>
      withManagedMotionExportThreeRenderer(
        { needsThree: true, createRenderer: () => stub.preparer },
        renderer =>
          prepareMotionExportResources(project, {
            threeRenderer: renderer,
            needsThree: true,
            signal: controller.signal,
          }),
      ),
    (err: unknown) => err instanceof Error && err.name === 'AbortError',
  );

  assert.equal(stub.disposedCount(), 1, 'owned renderer must be disposed when aborted during HDRI preparation');
  assert.equal(stub.gltfCalls(), 0, 'GLTF preparation must not start after HDRI abort');
});

test('prepareMotionExportResources bounds SVG decode wait, records warning on timeout, and never disposes caller-owned renderer', async () => {
  const project = createKidneyGlomerulusRealismProject({ aspectRatio: '16:9' });
  const stub = createStubThreePreparer();

  const result = await withManagedMotionExportThreeRenderer(
    {
      needsThree: true,
      providedRenderer: stub.preparer,
      createRenderer: () => {
        throw new Error('Should not allocate a new renderer when caller supplied one');
      },
    },
    renderer =>
      prepareMotionExportResources(project, {
        threeRenderer: renderer,
        needsThree: true,
        svgDecodeTimeoutMs: 25,
        decodeSvgImage: (_markup, layerName, opts) =>
          new Promise((_resolve, reject) => {
            setTimeout(() => {
              reject(new Error(`Timed out decoding inline SVG layer "${layerName}" after ${opts.timeoutMs}ms.`));
            }, opts.timeoutMs ?? 25);
          }),
      }),
  );

  assert.equal(stub.disposedCount(), 0, 'caller-provided renderer must not be disposed by export helper');
  assert.ok(result.warnings.some(w => /Timed out decoding inline SVG layer/i.test(w)));
});

test('withManagedMotionExportThreeRenderer disposes owned renderer when prepareGltfAssets throws unexpectedly', async () => {
  const project = createKidneyGlomerulusRealismProject({ aspectRatio: '16:9' });
  const stub = createStubThreePreparer({
    prepareGltfAssets: async () => {
      throw new Error('Simulated GPU memory allocation failure');
    },
  });

  await assert.rejects(
    () =>
      withManagedMotionExportThreeRenderer(
        { needsThree: true, createRenderer: () => stub.preparer },
        renderer =>
          prepareMotionExportResources(project, {
            threeRenderer: renderer,
            needsThree: true,
            decodeSvgImage: async () => ({} as HTMLImageElement),
          }),
      ),
    /Simulated GPU memory allocation failure/,
  );

  assert.equal(stub.disposedCount(), 1, 'owned renderer must be disposed on preparation exception');
});
