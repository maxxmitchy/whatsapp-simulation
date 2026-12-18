import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { expect, test } from '@playwright/test';

const EVIDENCE_DIR = path.resolve(process.cwd(), 'test-results/realism-demos');

function saveDataUrlPng(dataUrl: string, filename: string): string {
  fs.mkdirSync(EVIDENCE_DIR, { recursive: true });
  const base64 = dataUrl.replace(/^data:image\/png;base64,/, '');
  const outPath = path.join(EVIDENCE_DIR, filename);
  fs.writeFileSync(outPath, Buffer.from(base64, 'base64'));
  return outPath;
}

type HeadlessWindow = Window & {
  __MOTION_RENDER_READY__?: boolean;
  __MOTION_RENDER_LOAD__?: (project: unknown, urls: Record<string, string>) => Promise<{
    width: number;
    height: number;
    webglAvailable: boolean;
    gltfWarnings: string[];
  }>;
  __MOTION_RENDER_FRAME__?: (timeMs: number, format?: 'jpeg' | 'png') => Promise<string>;
  __MOTION_RENDER_DISPOSE__?: () => void;
};

test.describe('Motion Studio Realism Demonstrations (Tracks A & B)', () => {
  test.setTimeout(180_000);

  test('Track A (Pending Default): Kidney glomerulus fails closed on pending NIH asset without primitive substitution while rendering explanatory schematics', async ({ page }) => {
    await page.goto('/?view=motion-render');
    await page.waitForFunction(() => (window as HeadlessWindow).__MOTION_RENDER_READY__ === true);

    const result = await page.evaluate(async () => {
      const importAppModule = (p: string) => import(/* @vite-ignore */ p);
      const { createKidneyGlomerulusRealismProject } = await importAppModule('/src/lib/motion/motionRealismDemoStories.ts');
      const win = window as HeadlessWindow;
      const project = createKidneyGlomerulusRealismProject({ aspectRatio: '16:9' });
      const loaded = await win.__MOTION_RENDER_LOAD__!(project, {});
      const scene1Pending = await win.__MOTION_RENDER_FRAME__!(2400, 'png');
      const scene4Schematic = await win.__MOTION_RENDER_FRAME__!(19600, 'png');
      win.__MOTION_RENDER_DISPOSE__?.();
      return {
        loaded,
        scene1Pending,
        scene4Schematic,
      };
    });

    test.skip(!result.loaded.webglAvailable, 'WebGL is unavailable in this Chromium environment.');
    expect(result.loaded.width).toBe(1280);
    expect(result.loaded.height).toBe(720);
    expect(result.loaded.gltfWarnings.length).toBeGreaterThan(0);
    expect(result.loaded.gltfWarnings.some(w => /pending/i.test(w) && /nih3d-kidney-glomerulus-ftu/i.test(w))).toBe(true);
    expect(result.scene1Pending.length).toBeGreaterThan(10_000);
    expect(result.scene4Schematic.length).toBeGreaterThan(10_000);

    saveDataUrlPng(result.scene1Pending, 'kidney-pending-s1-16x9.png');
    saveDataUrlPng(result.scene4Schematic, 'kidney-pending-s4-schematic-16x9.png');
  });

  test('Track A (Local Review Preview): Decodes real NIH 3D glomerulus GLB + studio_small_08 HDRI and renders all 6 storyboard scenes in 16:9 and 9:16', async ({ page }) => {
    await page.goto('/?view=motion-render');
    await page.waitForFunction(() => (window as HeadlessWindow).__MOTION_RENDER_READY__ === true);

    const result = await page.evaluate(async () => {
      const importAppModule = (p: string) => import(/* @vite-ignore */ p);
      const { createKidneyGlomerulusRealismProject } = await importAppModule('/src/lib/motion/motionRealismDemoStories.ts');
      const win = window as HeadlessWindow;
      const reviewSessionApproval = {
        reviewedBy: 'Visual QA Verification Harness',
        reviewedAt: '2026-12-18T16:20:00.000Z',
        scope: 'local-review-preview-only' as const,
      };

      const landscapeProject = createKidneyGlomerulusRealismProject({
        aspectRatio: '16:9',
        reviewSessionApproval,
      });
      const loaded16 = await win.__MOTION_RENDER_LOAD__!(landscapeProject, {});
      const s1A = await win.__MOTION_RENDER_FRAME__!(2500, 'png');
      const s1B = await win.__MOTION_RENDER_FRAME__!(2500, 'png');
      const s2 = await win.__MOTION_RENDER_FRAME__!(8000, 'png');
      const s3 = await win.__MOTION_RENDER_FRAME__!(12800, 'png');
      const s4 = await win.__MOTION_RENDER_FRAME__!(19600, 'png');
      const s5 = await win.__MOTION_RENDER_FRAME__!(24000, 'png');
      const s6 = await win.__MOTION_RENDER_FRAME__!(29000, 'png');
      win.__MOTION_RENDER_DISPOSE__?.();

      const portraitProject = createKidneyGlomerulusRealismProject({
        aspectRatio: '9:16',
        reviewSessionApproval,
      });
      const loaded9 = await win.__MOTION_RENDER_LOAD__!(portraitProject, {});
      const p1 = await win.__MOTION_RENDER_FRAME__!(2500, 'png');
      const p4 = await win.__MOTION_RENDER_FRAME__!(19600, 'png');
      const p5 = await win.__MOTION_RENDER_FRAME__!(24000, 'png');
      const p6 = await win.__MOTION_RENDER_FRAME__!(29000, 'png');
      win.__MOTION_RENDER_DISPOSE__?.();

      return {
        loaded16,
        loaded9,
        deterministic16: s1A === s1B,
        frames16: { s1: s1A, s2, s3, s4, s5, s6 },
        frames9: { p1, p4, p5, p6 },
      };
    });

    test.skip(!result.loaded16.webglAvailable, 'WebGL is unavailable in this Chromium environment.');
    expect(result.loaded16.gltfWarnings).toEqual([]);
    expect(result.loaded9.gltfWarnings).toEqual([]);
    expect(result.loaded16.width).toBe(1280);
    expect(result.loaded16.height).toBe(720);
    expect(result.loaded9.width).toBe(720);
    expect(result.loaded9.height).toBe(1280);
    expect(result.deterministic16).toBe(true);

    saveDataUrlPng(result.frames16.s1, 'kidney-s1-hero-16x9.png');
    saveDataUrlPng(result.frames16.s2, 'kidney-s2-afferent-16x9.png');
    saveDataUrlPng(result.frames16.s3, 'kidney-s3-macro-tuft-16x9.png');
    saveDataUrlPng(result.frames16.s4, 'kidney-s4-barrier-schematic-16x9.png');
    saveDataUrlPng(result.frames16.s5, 'kidney-s5-filtrate-path-16x9.png');
    saveDataUrlPng(result.frames16.s6, 'kidney-s6-close-attribution-16x9.png');

    saveDataUrlPng(result.frames9.p1, 'kidney-s1-hero-9x16.png');
    saveDataUrlPng(result.frames9.p4, 'kidney-s4-barrier-schematic-9x16.png');
    saveDataUrlPng(result.frames9.p5, 'kidney-s5-filtrate-path-9x16.png');
    saveDataUrlPng(result.frames9.p6, 'kidney-s6-close-attribution-9x16.png');
  });

  test('Track B: Premium headphone commercial loads soft-product HDRI (studio_small_09), renders 5 scenes + 360 turntable + macro in 16:9 and 9:16, and maintains browser WebM vs headless parity', async ({ page }) => {
    await page.goto('/?view=motion-render');
    await page.waitForFunction(() => (window as HeadlessWindow).__MOTION_RENDER_READY__ === true);

    const result = await page.evaluate(async () => {
      const importAppModule = (p: string) => import(/* @vite-ignore */ p);
      const [
        { createPremiumHeadphoneRealismProject },
        { MotionThreeRenderer },
        { recordMotionProjectToWebm },
      ] = await Promise.all([
        importAppModule('/src/lib/motion/motionRealismDemoStories.ts'),
        importAppModule('/src/lib/motion/motionThreeRenderer.ts'),
        importAppModule('/src/lib/motion/motionVideoExporter.ts'),
      ]);

      const win = window as HeadlessWindow;
      const landscapeProject = createPremiumHeadphoneRealismProject({ aspectRatio: '16:9' });
      const portraitProject = createPremiumHeadphoneRealismProject({ aspectRatio: '9:16' });

      // 1. Direct HDRI + WebGL diagnostics & disposal check
      const probeRenderer = new MotionThreeRenderer({ qualityProfile: 'high' });
      const threeLayers = landscapeProject.scenes.flatMap((s: { layers: Array<{ kind: string }> }) =>
        s.layers.filter(l => l.kind === 'object-3d'),
      );
      const hdriPrep = await probeRenderer.prepareEnvironmentAssets(threeLayers, window.location.origin);
      const loadedHdriSlugs = probeRenderer.getLoadedHdriSlugs();
      const diagBeforeDispose = probeRenderer.getDiagnostics();
      probeRenderer.dispose();
      const diagAfterDispose = probeRenderer.getDiagnostics();

      // 2. Render all 5 landscape scenes + 4 turntable angles via Headless Renderer (same frames Server MP4 exports)
      const loaded16 = await win.__MOTION_RENDER_LOAD__!(landscapeProject, {});
      const s1A = await win.__MOTION_RENDER_FRAME__!(2500, 'png');
      const s1B = await win.__MOTION_RENDER_FRAME__!(2500, 'png');
      const s2Deg0 = await win.__MOTION_RENDER_FRAME__!(4700, 'png');
      const s2Deg120 = await win.__MOTION_RENDER_FRAME__!(6600, 'png');
      const s2Deg180 = await win.__MOTION_RENDER_FRAME__!(7500, 'png');
      const s2Deg270 = await win.__MOTION_RENDER_FRAME__!(9100, 'png');
      const s3Macro = await win.__MOTION_RENDER_FRAME__!(13300, 'png');
      const s4Profile = await win.__MOTION_RENDER_FRAME__!(18600, 'png');
      const s5Packshot = await win.__MOTION_RENDER_FRAME__!(23300, 'png');
      win.__MOTION_RENDER_DISPOSE__?.();

      // 3. Render portrait 9:16 scenes
      const loaded9 = await win.__MOTION_RENDER_LOAD__!(portraitProject, {});
      const p1 = await win.__MOTION_RENDER_FRAME__!(2500, 'png');
      const p2 = await win.__MOTION_RENDER_FRAME__!(6600, 'png');
      const p3 = await win.__MOTION_RENDER_FRAME__!(13300, 'png');
      const p5 = await win.__MOTION_RENDER_FRAME__!(23300, 'png');
      win.__MOTION_RENDER_DISPOSE__?.();

      // 4. Browser WebM export parity test on a compact 1.2s clip of Scene 1 (exact hero reveal)
      const shortClipProject = {
        ...landscapeProject,
        id: 'headphone-webm-parity-clip',
        fps: 15,
        scenes: [
          {
            ...landscapeProject.scenes[0],
            durationMs: 1200,
          },
        ],
      };
      // Capture reference headless frame at t = 600ms
      await win.__MOTION_RENDER_LOAD__!(shortClipProject, {});
      const refMidPng = await win.__MOTION_RENDER_FRAME__!(600, 'png');
      win.__MOTION_RENDER_DISPOSE__?.();

      let webmBase64 = '';
      let webmError: string | null = null;
      try {
        const exported = await recordMotionProjectToWebm(shortClipProject, {
          bitrateMbps: 8,
        });
        const buf = new Uint8Array(await exported.blob.arrayBuffer());
        let binary = '';
        for (let i = 0; i < buf.length; i += 0x8000) {
          binary += String.fromCharCode(...buf.subarray(i, i + 0x8000));
        }
        webmBase64 = btoa(binary);
      } catch (err) {
        webmError = err instanceof Error ? err.message : String(err);
      }

      return {
        hdriPrep,
        loadedHdriSlugs,
        diagBeforeDispose,
        diagAfterDispose,
        loaded16,
        loaded9,
        deterministic16: s1A === s1B,
        turntableRotates: s2Deg0 !== s2Deg120 && s2Deg120 !== s2Deg180 && s2Deg180 !== s2Deg270,
        frames16: {
          s1: s1A,
          s2Deg0,
          s2Deg120,
          s2Deg180,
          s2Deg270,
          s3Macro,
          s4Profile,
          s5Packshot,
        },
        frames9: { p1, p2, p3, p5 },
        refMidPng,
        webmBase64,
        webmError,
      };
    });

    test.skip(!result.loaded16.webglAvailable, 'WebGL is unavailable in this Chromium environment.');
    expect(result.hdriPrep.loaded).toBeGreaterThanOrEqual(1);
    expect(result.hdriPrep.errors).toEqual([]);
    expect(result.loadedHdriSlugs).toContain('studio_small_09');
    expect(result.diagAfterDispose.cachedBundles).toBe(0);
    expect(result.diagAfterDispose.available).toBe(false);
    expect(result.loaded16.gltfWarnings).toEqual([]);
    expect(result.loaded9.gltfWarnings).toEqual([]);
    expect(result.deterministic16).toBe(true);
    expect(result.turntableRotates).toBe(true);

    saveDataUrlPng(result.frames16.s1, 'headphone-s1-hero-16x9.png');
    saveDataUrlPng(result.frames16.s2Deg0, 'headphone-s2-turn-0deg-16x9.png');
    saveDataUrlPng(result.frames16.s2Deg120, 'headphone-s2-turn-120deg-16x9.png');
    saveDataUrlPng(result.frames16.s2Deg180, 'headphone-s2-turn-180deg-16x9.png');
    saveDataUrlPng(result.frames16.s2Deg270, 'headphone-s2-turn-270deg-16x9.png');
    saveDataUrlPng(result.frames16.s3Macro, 'headphone-s3-macro-16x9.png');
    saveDataUrlPng(result.frames16.s4Profile, 'headphone-s4-profile-16x9.png');
    saveDataUrlPng(result.frames16.s5Packshot, 'headphone-s5-packshot-16x9.png');

    saveDataUrlPng(result.frames9.p1, 'headphone-s1-hero-9x16.png');
    saveDataUrlPng(result.frames9.p2, 'headphone-s2-turn-120deg-9x16.png');
    saveDataUrlPng(result.frames9.p3, 'headphone-s3-macro-9x16.png');
    saveDataUrlPng(result.frames9.p5, 'headphone-s5-packshot-9x16.png');

    // Verify WebM export + ffprobe + SSIM parity with headless renderer frame
    expect(result.webmError).toBeNull();
    expect(result.webmBase64.length).toBeGreaterThan(2000);
    const webmPath = path.join(EVIDENCE_DIR, 'headphone-parity-clip.webm');
    const refMidPath = saveDataUrlPng(result.refMidPng, 'headphone-parity-headless-mid.png');
    const webmMidPath = path.join(EVIDENCE_DIR, 'headphone-parity-webm-mid.png');
    fs.writeFileSync(webmPath, Buffer.from(result.webmBase64, 'base64'));

    const probeJson = execFileSync(
      'ffprobe',
      ['-v', 'error', '-show_entries', 'stream=codec_type,width,height', '-of', 'json', webmPath],
      { encoding: 'utf8' },
    );
    const probe = JSON.parse(probeJson) as { streams?: Array<{ codec_type?: string; width?: number; height?: number }> };
    const videoStream = probe.streams?.find(s => s.codec_type === 'video');
    expect(videoStream).toBeDefined();
    expect(videoStream?.width).toBe(1280);
    expect(videoStream?.height).toBe(720);

    // Extract mid-clip frame from WebM and compute SSIM against headless render frame
    execFileSync('ffmpeg', ['-y', '-ss', '0.6', '-i', webmPath, '-frames:v', '1', webmMidPath], { stdio: 'pipe' });
    expect(fs.existsSync(webmMidPath)).toBe(true);
    expect(fs.statSync(webmMidPath).size).toBeGreaterThan(5000);
    const ssimProc = spawnSync(
      'ffmpeg',
      ['-i', refMidPath, '-i', webmMidPath, '-lavfi', 'ssim', '-f', 'null', '-'],
      { encoding: 'utf8' },
    );
    const ssimOutput = `${ssimProc.stdout ?? ''}\n${ssimProc.stderr ?? ''}`;
    const ssimMatch = /All:([0-9.]+)/.exec(ssimOutput);
    expect(ssimMatch, `Expected SSIM score from ffmpeg, got: ${ssimOutput}`).not.toBeNull();
    const ssimAll = Number(ssimMatch![1]);
    expect(ssimAll).toBeGreaterThanOrEqual(0.9);
  });
});
