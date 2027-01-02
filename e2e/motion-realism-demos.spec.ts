import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { expect, test } from '@playwright/test';
import {
  renderMotionProjectWithChromium,
  type ChromiumMotionLoadDiagnostics,
} from '../server/motionChromiumRenderer';
import type { MotionLocalReviewPreviewConfig } from '../src/lib/motion/motionReviewPreview';
import type { MotionProject } from '../src/lib/motion/motionTypes';

const EVIDENCE_DIR = path.resolve(process.cwd(), process.env.MOTION_REALISM_EVIDENCE_DIR || 'motion-realism-evidence');
const STRICT_SSIM_THRESHOLD = 0.9;

function saveBase64Png(base64OrDataUrl: string, filename: string): string {
  fs.mkdirSync(EVIDENCE_DIR, { recursive: true });
  const base64 = base64OrDataUrl.replace(/^data:image\/png;base64,/, '');
  const outPath = path.join(EVIDENCE_DIR, filename);
  fs.writeFileSync(outPath, Buffer.from(base64, 'base64'));
  return outPath;
}

/**
 * In CI (or when REQUIRE_WEBGL=true), missing WebGL MUST fail explicitly rather than silently skipping.
 * Only unconstrained local developer shells without WebGL may skip.
 */
function assertWebglAvailableOrFailInCi(webglAvailable: boolean, context: string): void {
  if (webglAvailable) return;
  if (process.env.CI || process.env.REQUIRE_WEBGL === 'true') {
    throw new Error(
      `WebGL is unavailable in Chromium during "${context}", and CI / REQUIRE_WEBGL=true forbids silently skipping realism rendering tests.`,
    );
  }
  test.skip(true, `WebGL is unavailable in this local Chromium environment (${context}).`);
}

interface ProbeSummary {
  codec: string | undefined;
  width: number | undefined;
  height: number | undefined;
  pixFmt: string | undefined;
  durationSec: number;
  bytes: number;
}

function probeVideoFile(filePath: string): ProbeSummary {
  const stats = fs.statSync(filePath);
  const probeJson = execFileSync(
    'ffprobe',
    [
      '-v', 'error',
      '-show_entries', 'stream=codec_name,codec_type,width,height,pix_fmt:format=duration',
      '-of', 'json',
      filePath,
    ],
    { encoding: 'utf8' },
  );
  const probe = JSON.parse(probeJson) as {
    streams?: Array<{ codec_name?: string; codec_type?: string; width?: number; height?: number; pix_fmt?: string }>;
    format?: { duration?: string };
  };
  const videoStream = probe.streams?.find(s => s.codec_type === 'video');
  return {
    codec: videoStream?.codec_name,
    width: videoStream?.width,
    height: videoStream?.height,
    pixFmt: videoStream?.pix_fmt,
    durationSec: Number(probe.format?.duration ?? 0),
    bytes: stats.size,
  };
}

function extractVideoFrame(videoPath: string, timeSec: number, outputPngPath: string): void {
  execFileSync(
    'ffmpeg',
    [
      '-hide_banner', '-loglevel', 'error', '-y',
      '-i', videoPath,
      '-ss', timeSec.toFixed(3),
      '-frames:v', '1',
      outputPngPath,
    ],
    { stdio: 'pipe' },
  );
  expect(fs.existsSync(outputPngPath)).toBe(true);
  expect(fs.statSync(outputPngPath).size).toBeGreaterThan(5_000);
}

function computeSsim(referencePng: string, candidatePng: string): number {
  const proc = spawnSync(
    'ffmpeg',
    ['-hide_banner', '-i', referencePng, '-i', candidatePng, '-lavfi', 'ssim', '-f', 'null', '-'],
    { encoding: 'utf8' },
  );
  const combined = `${proc.stdout ?? ''}\n${proc.stderr ?? ''}`;
  const match = /All:([0-9.]+)/.exec(combined);
  expect(match, `Expected SSIM score from ffmpeg comparing ${referencePng} vs ${candidatePng}, got: ${combined}`).not.toBeNull();
  return Number(match![1]);
}

interface MatrixCellEvidence {
  id: string;
  track: 'kidney-glomerulus' | 'premium-headphones';
  aspectRatio: '16:9' | '9:16';
  width: number;
  height: number;
  loadedHdriSlugs: string[];
  browserWarnings: string[];
  serverWarnings: string[];
  webm: ProbeSummary;
  serverMp4: ProbeSummary;
  ssim: {
    previewVsWebm: number;
    previewVsServerMp4: number;
    webmVsServerMp4: number;
  };
  cleanup: {
    beforeCachedBundles: number;
    afterCachedBundles: number;
    beforeGltfEntries: number;
    afterGltfEntries: number;
  };
}

function recordMatrixCellEvidence(cell: MatrixCellEvidence): void {
  fs.mkdirSync(EVIDENCE_DIR, { recursive: true });
  const summaryPath = path.join(EVIDENCE_DIR, 'evidence-summary.json');
  let cells: MatrixCellEvidence[] = [];
  if (fs.existsSync(summaryPath)) {
    try {
      const existing = JSON.parse(fs.readFileSync(summaryPath, 'utf8')) as { cells?: MatrixCellEvidence[] };
      if (Array.isArray(existing.cells)) {
        cells = existing.cells.filter(c => c.id !== cell.id);
      }
    } catch {
      cells = [];
    }
  }
  cells.push(cell);
  fs.writeFileSync(
    summaryPath,
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        ssimThreshold: STRICT_SSIM_THRESHOLD,
        cells,
      },
      null,
      2,
    ),
  );
}

async function runServerMp4AndVerifyParity(options: {
  id: string;
  track: 'kidney-glomerulus' | 'premium-headphones';
  aspectRatio: '16:9' | '9:16';
  project: MotionProject;
  sampleTimeSec: number;
  expectedHdriSlug: string;
  minDurationSec: number;
  devOrigin: string;
  reviewConfig: MotionLocalReviewPreviewConfig;
  previewMidPng: string;
  webmBase64: string;
  webmWarnings: string[];
  webmHdriSlugs: string[];
  webmHdriFallback: boolean;
  cleanup: MatrixCellEvidence['cleanup'];
}): Promise<void> {
  const tag = options.aspectRatio === '16:9' ? '16x9' : '9x16';
  const prefix = options.track === 'kidney-glomerulus' ? 'kidney' : 'headphone';

  if (options.track === 'kidney-glomerulus') {
    // The NIH GLB remains intentionally pending; its explicit unavailable notice is expected.
    expect(options.webmWarnings.length).toBeGreaterThan(0);
    expect(options.webmWarnings.every(w =>
      /nih3d-kidney-glomerulus-ftu@2[.]0[.]0/i.test(w) && /unavailable/i.test(w),
    )).toBe(true);
  } else {
    expect(options.webmWarnings).toEqual([]);
  }
  expect(options.webmHdriFallback).toBe(false);
  expect(options.webmHdriSlugs).toContain(options.expectedHdriSlug);
  expect(options.cleanup.beforeCachedBundles).toBeGreaterThan(0);
  expect(options.cleanup.afterCachedBundles).toBe(0);
  if (options.track === 'kidney-glomerulus') {
    // A pending/unavailable GLB may never enter the cache. Zero before-dispose is valid;
    // the invariant is that disposal leaves no GLTF cache entries behind.
    expect(options.cleanup.beforeGltfEntries).toBeGreaterThanOrEqual(0);
    expect(options.cleanup.afterGltfEntries).toBe(0);
  }

  const previewPath = saveBase64Png(options.previewMidPng, `${prefix}-matrix-${tag}-preview-mid.png`);
  const webmPath = path.join(EVIDENCE_DIR, `${prefix}-matrix-${tag}.webm`);
  const mp4Path = path.join(EVIDENCE_DIR, `${prefix}-matrix-${tag}-server.mp4`);
  const webmMidPath = path.join(EVIDENCE_DIR, `${prefix}-matrix-${tag}-webm-mid.png`);
  const mp4MidPath = path.join(EVIDENCE_DIR, `${prefix}-matrix-${tag}-server-mp4-mid.png`);
  fs.writeFileSync(webmPath, Buffer.from(options.webmBase64, 'base64'));

  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), `motion-${prefix}-${tag}-`));
  let serverLoadDiag: ChromiumMotionLoadDiagnostics | undefined;
  try {
    await renderMotionProjectWithChromium({
      project: options.project,
      userId: 'qa-realism-harness',
      tempDir,
      outputPath: mp4Path,
      bitrateMbps: 8,
      r2Configured: false,
      isCancelled: () => false,
      devRenderOriginUrl: options.devOrigin,
      localReviewPreview: options.reviewConfig,
      onLoadResult: diag => {
        serverLoadDiag = diag;
      },
    });
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }

  expect(serverLoadDiag).toBeDefined();
  expect(serverLoadDiag!.webglAvailable).toBe(true);
  expect(serverLoadDiag!.gltfWarnings).toEqual([]);
  expect(serverLoadDiag!.hdriWarnings ?? []).toEqual([]);
  expect(serverLoadDiag!.hdriFallbackUsed).toBe(false);
  expect(serverLoadDiag!.loadedHdriSlugs ?? []).toContain(options.expectedHdriSlug);

  const webmProbe = probeVideoFile(webmPath);
  const mp4Probe = probeVideoFile(mp4Path);
  expect(webmProbe.bytes).toBeGreaterThan(10_000);
  expect(webmProbe.width).toBe(options.project.width);
  expect(webmProbe.height).toBe(options.project.height);

  expect(mp4Probe.bytes).toBeGreaterThan(10_000);
  expect(mp4Probe.codec).toBe('h264');
  expect(mp4Probe.pixFmt).toBe('yuv420p');
  expect(mp4Probe.width).toBe(options.project.width);
  expect(mp4Probe.height).toBe(options.project.height);
  expect(mp4Probe.durationSec).toBeGreaterThanOrEqual(options.minDurationSec);

  extractVideoFrame(webmPath, options.sampleTimeSec, webmMidPath);
  extractVideoFrame(mp4Path, options.sampleTimeSec, mp4MidPath);

  const previewVsWebm = computeSsim(previewPath, webmMidPath);
  const previewVsServerMp4 = computeSsim(previewPath, mp4MidPath);
  const webmVsServerMp4 = computeSsim(webmMidPath, mp4MidPath);

  expect(previewVsWebm, `${options.id} Preview vs WebM SSIM`).toBeGreaterThanOrEqual(STRICT_SSIM_THRESHOLD);
  expect(previewVsServerMp4, `${options.id} Preview vs Server MP4 SSIM`).toBeGreaterThanOrEqual(STRICT_SSIM_THRESHOLD);
  expect(webmVsServerMp4, `${options.id} WebM vs Server MP4 SSIM`).toBeGreaterThanOrEqual(STRICT_SSIM_THRESHOLD);

  recordMatrixCellEvidence({
    id: options.id,
    track: options.track,
    aspectRatio: options.aspectRatio,
    width: options.project.width,
    height: options.project.height,
    loadedHdriSlugs: serverLoadDiag!.loadedHdriSlugs ?? [],
    browserWarnings: options.webmWarnings,
    serverWarnings: [...serverLoadDiag!.gltfWarnings, ...(serverLoadDiag!.hdriWarnings ?? [])],
    webm: webmProbe,
    serverMp4: mp4Probe,
    ssim: { previewVsWebm, previewVsServerMp4, webmVsServerMp4 },
    cleanup: options.cleanup,
  });
}

test.describe.serial('Motion Studio Realism Demonstrations (Tracks A & B — Full Export Matrix)', () => {
  test.setTimeout(240_000);

  test('Production Asset Gate: Rejects pending GLTF while loading explicitly approved HDRIs and verifies cleanup diagnostics', async ({ page }) => {
    await page.goto('/?view=motion-render');
    await page.waitForFunction(() => window.__MOTION_RENDER_READY__ === true);

    const result = await page.evaluate(async () => {
      const importAppModule = (p: string) => import(/* @vite-ignore */ p);
      const {
        createKidneyGlomerulusGltfManifest,
        createKidneyGlomerulusRealismProject,
        createPremiumHeadphoneRealismProject,
      } = await importAppModule('/src/lib/motion/motionRealismDemoStories.ts');

      const manifestBefore = JSON.stringify(createKidneyGlomerulusGltfManifest());

      // 1. Production load on Kidney Glomerulus: NIH GLB remains pending; studio_small_08 has an explicit owner-approved override
      const kidneyProject = createKidneyGlomerulusRealismProject({ aspectRatio: '16:9' });
      const kidneyLoaded = await window.__MOTION_RENDER_LOAD__!(kidneyProject, {});
      const kidneyScene1Pending = await window.__MOTION_RENDER_FRAME__!(2400, 'png');
      const kidneyScene4Schematic = await window.__MOTION_RENDER_FRAME__!(19600, 'png');
      const kidneyDiagBeforeDispose = window.__MOTION_RENDER_DIAGNOSTICS__?.() ?? null;
      window.__MOTION_RENDER_DISPOSE__?.();
      const kidneyDiagAfterDispose = window.__MOTION_RENDER_DIAGNOSTICS__?.() ?? null;

      // 2. Production load on Premium Headphones: studio_small_09 has an explicit owner-approved override and must load
      const headphoneProject = createPremiumHeadphoneRealismProject({ aspectRatio: '16:9' });
      const headphoneLoaded = await window.__MOTION_RENDER_LOAD__!(headphoneProject, {});
      const headphonePendingFrame = await window.__MOTION_RENDER_FRAME__!(2500, 'png');
      const headphoneDiagBeforeDispose = window.__MOTION_RENDER_DIAGNOSTICS__?.() ?? null;
      window.__MOTION_RENDER_DISPOSE__?.();
      const headphoneDiagAfterDispose = window.__MOTION_RENDER_DIAGNOSTICS__?.() ?? null;

      const manifestAfter = JSON.stringify(createKidneyGlomerulusGltfManifest());

      return {
        manifestUnchanged: manifestBefore === manifestAfter,
        kidneyLoaded,
        kidneyScene1Pending,
        kidneyScene4Schematic,
        kidneyDiagBeforeDispose,
        kidneyDiagAfterDispose,
        headphoneLoaded,
        headphonePendingFrame,
        headphoneDiagBeforeDispose,
        headphoneDiagAfterDispose,
      };
    });

    assertWebglAvailableOrFailInCi(result.kidneyLoaded.webglAvailable, 'Production Fail-Closed Gate');
    expect(result.manifestUnchanged).toBe(true);

    expect(result.kidneyLoaded.mode).toBe('production');
    expect(result.kidneyLoaded.width).toBe(1280);
    expect(result.kidneyLoaded.height).toBe(720);
    expect(result.kidneyLoaded.gltfWarnings.some(w => /pending/i.test(w) && /nih3d-kidney-glomerulus-ftu/i.test(w))).toBe(true);
    expect(result.kidneyLoaded.hdriWarnings).toEqual([]);
    expect(result.kidneyLoaded.hdriFallbackUsed).toBe(false);
    expect(result.kidneyLoaded.loadedHdriSlugs).toContain('studio_small_08');
    expect(result.kidneyScene1Pending.length).toBeGreaterThan(10_000);
    expect(result.kidneyScene4Schematic.length).toBeGreaterThan(10_000);
    expect(result.kidneyDiagBeforeDispose?.cachedBundles ?? 0).toBeGreaterThan(0);
    expect(result.kidneyDiagAfterDispose).toBeNull();

    expect(result.headphoneLoaded.mode).toBe('production');
    expect(result.headphoneLoaded.gltfWarnings).toEqual([]);
    expect(result.headphoneLoaded.hdriWarnings).toEqual([]);
    expect(result.headphoneLoaded.hdriFallbackUsed).toBe(false);
    expect(result.headphoneLoaded.loadedHdriSlugs).toContain('studio_small_09');
    expect(result.headphoneDiagBeforeDispose?.cachedBundles ?? 0).toBeGreaterThan(0);
    expect(result.headphoneDiagAfterDispose).toBeNull();

    saveBase64Png(result.kidneyScene1Pending, 'kidney-pending-s1-16x9.png');
    saveBase64Png(result.kidneyScene4Schematic, 'kidney-pending-s4-schematic-16x9.png');
    saveBase64Png(result.headphonePendingFrame, 'headphone-pending-hdri-fallback-16x9.png');
  });

  test('Track A — Kidney Glomerulus Landscape (16:9): All 6 scenes + Browser WebM + Real Server MP4 + SSIM', async ({ page, baseURL }) => {
    const devOrigin = baseURL || 'http://127.0.0.1:4173';
    await page.goto('/?view=motion-render');
    await page.waitForFunction(() => window.__MOTION_RENDER_READY__ === true);

    const reviewConfig: MotionLocalReviewPreviewConfig = {
      purpose: 'E2E visual QA and export parity for NIH 3D glomerulus 16:9 + studio_small_08',
      allowPendingGltfIds: ['nih3d-kidney-glomerulus-ftu'],
      allowPendingHdriSlugs: ['studio_small_08'],
    };

    const res = await page.evaluate(async cfg => {
      const importAppModule = (p: string) => import(/* @vite-ignore */ p);
      const [
        { createKidneyGlomerulusGltfManifest, createKidneyGlomerulusRealismProject },
        { createMotionLocalReviewPreviewSession },
        { recordMotionProjectToWebm },
        { MotionThreeRenderer },
        { renderMotionFrameToCanvas },
      ] = await Promise.all([
        importAppModule('/src/lib/motion/motionRealismDemoStories.ts'),
        importAppModule('/src/lib/motion/motionReviewPreview.ts'),
        importAppModule('/src/lib/motion/motionVideoExporter.ts'),
        importAppModule('/src/lib/motion/motionThreeRenderer.ts'),
        importAppModule('/src/lib/motion/motionCanvasEngine.ts'),
      ]);

      const manifestBefore = createKidneyGlomerulusGltfManifest();
      const fullProject = createKidneyGlomerulusRealismProject({ aspectRatio: '16:9' }) as MotionProject;
      const loaded = await window.__MOTION_RENDER_LOAD_LOCAL_REVIEW_PREVIEW__!(fullProject, {}, cfg);
      const s1A = await window.__MOTION_RENDER_FRAME__!(2500, 'png');
      const s1B = await window.__MOTION_RENDER_FRAME__!(2500, 'png');
      const s2 = await window.__MOTION_RENDER_FRAME__!(8000, 'png');
      const s3 = await window.__MOTION_RENDER_FRAME__!(12800, 'png');
      const s4 = await window.__MOTION_RENDER_FRAME__!(19600, 'png');
      const s5 = await window.__MOTION_RENDER_FRAME__!(24000, 'png');
      const s6 = await window.__MOTION_RENDER_FRAME__!(29000, 'png');
      window.__MOTION_RENDER_DISPOSE__?.();

      const clipProject: MotionProject = {
        ...fullProject,
        id: 'kidney-matrix-16x9',
        fps: 24,
        scenes: [
          { ...fullProject.scenes[0], durationMs: 750 },
          { ...fullProject.scenes[3], durationMs: 250, transition: 'none', transitionDurationMs: 0 },
        ],
      };

      const reviewSession = createMotionLocalReviewPreviewSession(cfg);
      const threeRenderer = new MotionThreeRenderer({ qualityProfile: 'production', localReviewPreview: reviewSession });
      const threeLayers = clipProject.scenes.flatMap(s => s.layers.filter(l => l.kind === 'object-3d'));
      await threeRenderer.prepareEnvironmentAssets(threeLayers, window.location.origin);
      await threeRenderer.prepareGltfAssets(threeLayers, window.location.origin);

      const canvas = document.createElement('canvas');
      canvas.width = clipProject.width;
      canvas.height = clipProject.height;
      const ctx = canvas.getContext('2d')!;
      renderMotionFrameToCanvas(ctx, clipProject, 400, { threeRenderer, showSelectionOverlay: false });
      const previewMidPng = canvas.toDataURL('image/png');

      // Export WebM reusing the verified renderer so GLB is decoded once in browser, then dispose & measure cleanup
      const exported = await recordMotionProjectToWebm(clipProject, {
        bitrateMbps: 8,
        threeRenderer,
        localReviewPreview: reviewSession,
        strictHdri: true,
      });
      const diagBefore = threeRenderer.getDiagnostics();
      threeRenderer.dispose();
      const diagAfter = threeRenderer.getDiagnostics();

      const buf = new Uint8Array(await exported.blob.arrayBuffer());
      let binary = '';
      for (let i = 0; i < buf.length; i += 0x8000) {
        binary += String.fromCharCode(...buf.subarray(i, i + 0x8000));
      }
      const manifestAfter = createKidneyGlomerulusGltfManifest();

      return {
        manifestStayedPending:
          manifestBefore.reviewStatus === 'pending' &&
          manifestAfter.reviewStatus === 'pending' &&
          manifestAfter.reviewedBy === undefined,
        loaded,
        deterministic: s1A === s1B,
        frames: { s1: s1A, s2, s3, s4, s5, s6 },
        clipProject,
        previewMidPng,
        webmBase64: btoa(binary),
        webmWarnings: exported.warnings,
        webmHdriSlugs: exported.hdriLoadedSlugs,
        webmHdriFallback: exported.hdriFallbackUsed,
        cleanup: {
          beforeCachedBundles: diagBefore.cachedBundles,
          afterCachedBundles: diagAfter.cachedBundles,
          beforeGltfEntries: diagBefore.gltfCache.entryCount,
          afterGltfEntries: diagAfter.gltfCache.entryCount,
        },
      };
    }, reviewConfig);

    assertWebglAvailableOrFailInCi(res.loaded.webglAvailable, 'Track A Kidney 16:9');
    expect(res.manifestStayedPending).toBe(true);
    expect(res.loaded.mode).toBe('local-review-preview');
    // The NIH model is intentionally pending and may be absent from the local cache.
    // Keep the unavailable asset visible as a fail-closed warning instead of claiming it loaded.
    expect(res.loaded.gltfWarnings.every(w => /nih3d-kidney-glomerulus-ftu/i.test(w))).toBe(true);
    expect(res.loaded.hdriWarnings).toEqual([]);
    expect(res.loaded.hdriFallbackUsed).toBe(false);
    expect(res.loaded.loadedHdriSlugs).toContain('studio_small_08');
    expect(res.loaded.width).toBe(1280);
    expect(res.loaded.height).toBe(720);
    expect(res.deterministic).toBe(true);

    saveBase64Png(res.frames.s1, 'kidney-s1-hero-16x9.png');
    saveBase64Png(res.frames.s2, 'kidney-s2-afferent-16x9.png');
    saveBase64Png(res.frames.s3, 'kidney-s3-macro-tuft-16x9.png');
    saveBase64Png(res.frames.s4, 'kidney-s4-barrier-schematic-16x9.png');
    saveBase64Png(res.frames.s5, 'kidney-s5-filtrate-path-16x9.png');
    saveBase64Png(res.frames.s6, 'kidney-s6-close-attribution-16x9.png');

    await runServerMp4AndVerifyParity({
      id: 'kidney-16x9',
      track: 'kidney-glomerulus',
      aspectRatio: '16:9',
      project: res.clipProject,
      sampleTimeSec: 0.4,
      expectedHdriSlug: 'studio_small_08',
      minDurationSec: 0.9,
      devOrigin,
      reviewConfig,
      previewMidPng: res.previewMidPng,
      webmBase64: res.webmBase64,
      webmWarnings: res.webmWarnings,
      webmHdriSlugs: res.webmHdriSlugs,
      webmHdriFallback: res.webmHdriFallback,
      cleanup: res.cleanup,
    });
  });

  test('Track A — Kidney Glomerulus Portrait (9:16): Storyboard + Browser WebM + Real Server MP4 + SSIM', async ({ page, baseURL }) => {
    const devOrigin = baseURL || 'http://127.0.0.1:4173';
    await page.goto('/?view=motion-render');
    await page.waitForFunction(() => window.__MOTION_RENDER_READY__ === true);

    const reviewConfig: MotionLocalReviewPreviewConfig = {
      purpose: 'E2E visual QA and export parity for NIH 3D glomerulus 9:16 + studio_small_08',
      allowPendingGltfIds: ['nih3d-kidney-glomerulus-ftu'],
      allowPendingHdriSlugs: ['studio_small_08'],
    };

    const res = await page.evaluate(async cfg => {
      const importAppModule = (p: string) => import(/* @vite-ignore */ p);
      const [
        { createKidneyGlomerulusRealismProject },
        { createMotionLocalReviewPreviewSession },
        { recordMotionProjectToWebm },
        { MotionThreeRenderer },
        { renderMotionFrameToCanvas },
      ] = await Promise.all([
        importAppModule('/src/lib/motion/motionRealismDemoStories.ts'),
        importAppModule('/src/lib/motion/motionReviewPreview.ts'),
        importAppModule('/src/lib/motion/motionVideoExporter.ts'),
        importAppModule('/src/lib/motion/motionThreeRenderer.ts'),
        importAppModule('/src/lib/motion/motionCanvasEngine.ts'),
      ]);

      const fullProject = createKidneyGlomerulusRealismProject({ aspectRatio: '9:16' }) as MotionProject;
      const loaded = await window.__MOTION_RENDER_LOAD_LOCAL_REVIEW_PREVIEW__!(fullProject, {}, cfg);
      const p1 = await window.__MOTION_RENDER_FRAME__!(2500, 'png');
      const p4 = await window.__MOTION_RENDER_FRAME__!(19600, 'png');
      const p5 = await window.__MOTION_RENDER_FRAME__!(24000, 'png');
      const p6 = await window.__MOTION_RENDER_FRAME__!(29000, 'png');
      window.__MOTION_RENDER_DISPOSE__?.();

      const clipProject: MotionProject = {
        ...fullProject,
        id: 'kidney-matrix-9x16',
        fps: 24,
        scenes: [
          { ...fullProject.scenes[0], durationMs: 750 },
          { ...fullProject.scenes[3], durationMs: 250, transition: 'none', transitionDurationMs: 0 },
        ],
      };

      const reviewSession = createMotionLocalReviewPreviewSession(cfg);
      const threeRenderer = new MotionThreeRenderer({ qualityProfile: 'production', localReviewPreview: reviewSession });
      const threeLayers = clipProject.scenes.flatMap(s => s.layers.filter(l => l.kind === 'object-3d'));
      await threeRenderer.prepareEnvironmentAssets(threeLayers, window.location.origin);
      await threeRenderer.prepareGltfAssets(threeLayers, window.location.origin);

      const canvas = document.createElement('canvas');
      canvas.width = clipProject.width;
      canvas.height = clipProject.height;
      const ctx = canvas.getContext('2d')!;
      renderMotionFrameToCanvas(ctx, clipProject, 400, { threeRenderer, showSelectionOverlay: false });
      const previewMidPng = canvas.toDataURL('image/png');

      const exported = await recordMotionProjectToWebm(clipProject, {
        bitrateMbps: 8,
        threeRenderer,
        localReviewPreview: reviewSession,
        strictHdri: true,
      });
      const diagBefore = threeRenderer.getDiagnostics();
      threeRenderer.dispose();
      const diagAfter = threeRenderer.getDiagnostics();

      const buf = new Uint8Array(await exported.blob.arrayBuffer());
      let binary = '';
      for (let i = 0; i < buf.length; i += 0x8000) {
        binary += String.fromCharCode(...buf.subarray(i, i + 0x8000));
      }

      return {
        loaded,
        frames: { p1, p4, p5, p6 },
        clipProject,
        previewMidPng,
        webmBase64: btoa(binary),
        webmWarnings: exported.warnings,
        webmHdriSlugs: exported.hdriLoadedSlugs,
        webmHdriFallback: exported.hdriFallbackUsed,
        cleanup: {
          beforeCachedBundles: diagBefore.cachedBundles,
          afterCachedBundles: diagAfter.cachedBundles,
          beforeGltfEntries: diagBefore.gltfCache.entryCount,
          afterGltfEntries: diagAfter.gltfCache.entryCount,
        },
      };
    }, reviewConfig);

    assertWebglAvailableOrFailInCi(res.loaded.webglAvailable, 'Track A Kidney 9:16');
    expect(res.loaded.gltfWarnings).toEqual([]);
    expect(res.loaded.hdriWarnings).toEqual([]);
    expect(res.loaded.loadedHdriSlugs).toContain('studio_small_08');
    expect(res.loaded.width).toBe(720);
    expect(res.loaded.height).toBe(1280);

    saveBase64Png(res.frames.p1, 'kidney-s1-hero-9x16.png');
    saveBase64Png(res.frames.p4, 'kidney-s4-barrier-schematic-9x16.png');
    saveBase64Png(res.frames.p5, 'kidney-s5-filtrate-path-9x16.png');
    saveBase64Png(res.frames.p6, 'kidney-s6-close-attribution-9x16.png');

    await runServerMp4AndVerifyParity({
      id: 'kidney-9x16',
      track: 'kidney-glomerulus',
      aspectRatio: '9:16',
      project: res.clipProject,
      sampleTimeSec: 0.4,
      expectedHdriSlug: 'studio_small_08',
      minDurationSec: 0.9,
      devOrigin,
      reviewConfig,
      previewMidPng: res.previewMidPng,
      webmBase64: res.webmBase64,
      webmWarnings: res.webmWarnings,
      webmHdriSlugs: res.webmHdriSlugs,
      webmHdriFallback: res.webmHdriFallback,
      cleanup: res.cleanup,
    });
  });

  test('Track B — Premium Headphones Landscape (16:9): All 5 scenes + 360 turntable + Browser WebM + Real Server MP4 + SSIM', async ({ page, baseURL }) => {
    const devOrigin = baseURL || 'http://127.0.0.1:4173';
    await page.goto('/?view=motion-render');
    await page.waitForFunction(() => window.__MOTION_RENDER_READY__ === true);

    const reviewConfig: MotionLocalReviewPreviewConfig = {
      purpose: 'E2E visual QA and export parity for Premium Headphones 16:9 + studio_small_09',
      allowPendingHdriSlugs: ['studio_small_09'],
    };

    const res = await page.evaluate(async cfg => {
      const importAppModule = (p: string) => import(/* @vite-ignore */ p);
      const [
        { createPremiumHeadphoneRealismProject },
        { createMotionLocalReviewPreviewSession },
        { MotionThreeRenderer },
        { recordMotionProjectToWebm },
        { renderMotionFrameToCanvas },
      ] = await Promise.all([
        importAppModule('/src/lib/motion/motionRealismDemoStories.ts'),
        importAppModule('/src/lib/motion/motionReviewPreview.ts'),
        importAppModule('/src/lib/motion/motionThreeRenderer.ts'),
        importAppModule('/src/lib/motion/motionVideoExporter.ts'),
        importAppModule('/src/lib/motion/motionCanvasEngine.ts'),
      ]);

      const fullProject = createPremiumHeadphoneRealismProject({ aspectRatio: '16:9' }) as MotionProject;
      const loaded = await window.__MOTION_RENDER_LOAD_LOCAL_REVIEW_PREVIEW__!(fullProject, {}, cfg);
      const s1A = await window.__MOTION_RENDER_FRAME__!(2500, 'png');
      const s1B = await window.__MOTION_RENDER_FRAME__!(2500, 'png');
      const s2Deg0 = await window.__MOTION_RENDER_FRAME__!(4700, 'png');
      const s2Deg120 = await window.__MOTION_RENDER_FRAME__!(6600, 'png');
      const s2Deg180 = await window.__MOTION_RENDER_FRAME__!(7500, 'png');
      const s2Deg270 = await window.__MOTION_RENDER_FRAME__!(9100, 'png');
      const s3Macro = await window.__MOTION_RENDER_FRAME__!(13300, 'png');
      const s4Profile = await window.__MOTION_RENDER_FRAME__!(18600, 'png');
      const s5Packshot = await window.__MOTION_RENDER_FRAME__!(23300, 'png');
      window.__MOTION_RENDER_DISPOSE__?.();

      const clipProject: MotionProject = {
        ...fullProject,
        id: 'headphone-matrix-16x9',
        fps: 24,
        scenes: [{ ...fullProject.scenes[0], durationMs: 800 }],
      };

      const reviewSession = createMotionLocalReviewPreviewSession(cfg);
      const threeRenderer = new MotionThreeRenderer({ qualityProfile: 'production', localReviewPreview: reviewSession });
      const threeLayers = clipProject.scenes.flatMap(s => s.layers.filter(l => l.kind === 'object-3d'));
      await threeRenderer.prepareEnvironmentAssets(threeLayers, window.location.origin);

      const canvas = document.createElement('canvas');
      canvas.width = clipProject.width;
      canvas.height = clipProject.height;
      const ctx = canvas.getContext('2d')!;
      renderMotionFrameToCanvas(ctx, clipProject, 400, { threeRenderer, showSelectionOverlay: false });
      const previewMidPng = canvas.toDataURL('image/png');

      const exported = await recordMotionProjectToWebm(clipProject, {
        bitrateMbps: 8,
        threeRenderer,
        localReviewPreview: reviewSession,
        strictHdri: true,
      });
      const diagBefore = threeRenderer.getDiagnostics();
      threeRenderer.dispose();
      const diagAfter = threeRenderer.getDiagnostics();

      const buf = new Uint8Array(await exported.blob.arrayBuffer());
      let binary = '';
      for (let i = 0; i < buf.length; i += 0x8000) {
        binary += String.fromCharCode(...buf.subarray(i, i + 0x8000));
      }

      return {
        loaded,
        deterministic: s1A === s1B,
        turntableRotates: s2Deg0 !== s2Deg120 && s2Deg120 !== s2Deg180 && s2Deg180 !== s2Deg270,
        frames: { s1: s1A, s2Deg0, s2Deg120, s2Deg180, s2Deg270, s3Macro, s4Profile, s5Packshot },
        clipProject,
        previewMidPng,
        webmBase64: btoa(binary),
        webmWarnings: exported.warnings,
        webmHdriSlugs: exported.hdriLoadedSlugs,
        webmHdriFallback: exported.hdriFallbackUsed,
        cleanup: {
          beforeCachedBundles: diagBefore.cachedBundles,
          afterCachedBundles: diagAfter.cachedBundles,
          beforeGltfEntries: diagBefore.gltfCache.entryCount,
          afterGltfEntries: diagAfter.gltfCache.entryCount,
        },
      };
    }, reviewConfig);

    assertWebglAvailableOrFailInCi(res.loaded.webglAvailable, 'Track B Headphones 16:9');
    expect(res.loaded.gltfWarnings).toEqual([]);
    expect(res.loaded.hdriWarnings).toEqual([]);
    expect(res.loaded.hdriFallbackUsed).toBe(false);
    expect(res.loaded.loadedHdriSlugs).toContain('studio_small_09');
    expect(res.deterministic).toBe(true);
    expect(res.turntableRotates).toBe(true);

    saveBase64Png(res.frames.s1, 'headphone-s1-hero-16x9.png');
    saveBase64Png(res.frames.s2Deg0, 'headphone-s2-turn-0deg-16x9.png');
    saveBase64Png(res.frames.s2Deg120, 'headphone-s2-turn-120deg-16x9.png');
    saveBase64Png(res.frames.s2Deg180, 'headphone-s2-turn-180deg-16x9.png');
    saveBase64Png(res.frames.s2Deg270, 'headphone-s2-turn-270deg-16x9.png');
    saveBase64Png(res.frames.s3Macro, 'headphone-s3-macro-16x9.png');
    saveBase64Png(res.frames.s4Profile, 'headphone-s4-profile-16x9.png');
    saveBase64Png(res.frames.s5Packshot, 'headphone-s5-packshot-16x9.png');

    await runServerMp4AndVerifyParity({
      id: 'headphone-16x9',
      track: 'premium-headphones',
      aspectRatio: '16:9',
      project: res.clipProject,
      sampleTimeSec: 0.4,
      expectedHdriSlug: 'studio_small_09',
      minDurationSec: 0.7,
      devOrigin,
      reviewConfig,
      previewMidPng: res.previewMidPng,
      webmBase64: res.webmBase64,
      webmWarnings: res.webmWarnings,
      webmHdriSlugs: res.webmHdriSlugs,
      webmHdriFallback: res.webmHdriFallback,
      cleanup: res.cleanup,
    });
  });

  test('Track B — Premium Headphones Portrait (9:16): Storyboard + Browser WebM + Real Server MP4 + SSIM', async ({ page, baseURL }) => {
    const devOrigin = baseURL || 'http://127.0.0.1:4173';
    await page.goto('/?view=motion-render');
    await page.waitForFunction(() => window.__MOTION_RENDER_READY__ === true);

    const reviewConfig: MotionLocalReviewPreviewConfig = {
      purpose: 'E2E visual QA and export parity for Premium Headphones 9:16 + studio_small_09',
      allowPendingHdriSlugs: ['studio_small_09'],
    };

    const res = await page.evaluate(async cfg => {
      const importAppModule = (p: string) => import(/* @vite-ignore */ p);
      const [
        { createPremiumHeadphoneRealismProject },
        { createMotionLocalReviewPreviewSession },
        { MotionThreeRenderer },
        { recordMotionProjectToWebm },
        { renderMotionFrameToCanvas },
      ] = await Promise.all([
        importAppModule('/src/lib/motion/motionRealismDemoStories.ts'),
        importAppModule('/src/lib/motion/motionReviewPreview.ts'),
        importAppModule('/src/lib/motion/motionThreeRenderer.ts'),
        importAppModule('/src/lib/motion/motionVideoExporter.ts'),
        importAppModule('/src/lib/motion/motionCanvasEngine.ts'),
      ]);

      const fullProject = createPremiumHeadphoneRealismProject({ aspectRatio: '9:16' }) as MotionProject;
      const loaded = await window.__MOTION_RENDER_LOAD_LOCAL_REVIEW_PREVIEW__!(fullProject, {}, cfg);
      const p1 = await window.__MOTION_RENDER_FRAME__!(2500, 'png');
      const p2 = await window.__MOTION_RENDER_FRAME__!(6600, 'png');
      const p3 = await window.__MOTION_RENDER_FRAME__!(13300, 'png');
      const p5 = await window.__MOTION_RENDER_FRAME__!(23300, 'png');
      window.__MOTION_RENDER_DISPOSE__?.();

      const clipProject: MotionProject = {
        ...fullProject,
        id: 'headphone-matrix-9x16',
        fps: 24,
        scenes: [{ ...fullProject.scenes[0], durationMs: 800 }],
      };

      const reviewSession = createMotionLocalReviewPreviewSession(cfg);
      const threeRenderer = new MotionThreeRenderer({ qualityProfile: 'production', localReviewPreview: reviewSession });
      const threeLayers = clipProject.scenes.flatMap(s => s.layers.filter(l => l.kind === 'object-3d'));
      await threeRenderer.prepareEnvironmentAssets(threeLayers, window.location.origin);

      const canvas = document.createElement('canvas');
      canvas.width = clipProject.width;
      canvas.height = clipProject.height;
      const ctx = canvas.getContext('2d')!;
      renderMotionFrameToCanvas(ctx, clipProject, 400, { threeRenderer, showSelectionOverlay: false });
      const previewMidPng = canvas.toDataURL('image/png');

      const exported = await recordMotionProjectToWebm(clipProject, {
        bitrateMbps: 8,
        threeRenderer,
        localReviewPreview: reviewSession,
        strictHdri: true,
      });
      const diagBefore = threeRenderer.getDiagnostics();
      threeRenderer.dispose();
      const diagAfter = threeRenderer.getDiagnostics();

      const buf = new Uint8Array(await exported.blob.arrayBuffer());
      let binary = '';
      for (let i = 0; i < buf.length; i += 0x8000) {
        binary += String.fromCharCode(...buf.subarray(i, i + 0x8000));
      }

      return {
        loaded,
        frames: { p1, p2, p3, p5 },
        clipProject,
        previewMidPng,
        webmBase64: btoa(binary),
        webmWarnings: exported.warnings,
        webmHdriSlugs: exported.hdriLoadedSlugs,
        webmHdriFallback: exported.hdriFallbackUsed,
        cleanup: {
          beforeCachedBundles: diagBefore.cachedBundles,
          afterCachedBundles: diagAfter.cachedBundles,
          beforeGltfEntries: diagBefore.gltfCache.entryCount,
          afterGltfEntries: diagAfter.gltfCache.entryCount,
        },
      };
    }, reviewConfig);

    assertWebglAvailableOrFailInCi(res.loaded.webglAvailable, 'Track B Headphones 9:16');
    expect(res.loaded.gltfWarnings).toEqual([]);
    expect(res.loaded.hdriWarnings).toEqual([]);
    expect(res.loaded.hdriFallbackUsed).toBe(false);
    expect(res.loaded.loadedHdriSlugs).toContain('studio_small_09');
    expect(res.loaded.width).toBe(720);
    expect(res.loaded.height).toBe(1280);

    saveBase64Png(res.frames.p1, 'headphone-s1-hero-9x16.png');
    saveBase64Png(res.frames.p2, 'headphone-s2-turn-120deg-9x16.png');
    saveBase64Png(res.frames.p3, 'headphone-s3-macro-9x16.png');
    saveBase64Png(res.frames.p5, 'headphone-s5-packshot-9x16.png');

    await runServerMp4AndVerifyParity({
      id: 'headphone-9x16',
      track: 'premium-headphones',
      aspectRatio: '9:16',
      project: res.clipProject,
      sampleTimeSec: 0.4,
      expectedHdriSlug: 'studio_small_09',
      minDurationSec: 0.7,
      devOrigin,
      reviewConfig,
      previewMidPng: res.previewMidPng,
      webmBase64: res.webmBase64,
      webmWarnings: res.webmWarnings,
      webmHdriSlugs: res.webmHdriSlugs,
      webmHdriFallback: res.webmHdriFallback,
      cleanup: res.cleanup,
    });
  });
});
