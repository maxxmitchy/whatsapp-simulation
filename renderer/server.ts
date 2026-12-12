import 'dotenv/config';
import express from 'express';
import { chromium, type Browser, type Page } from '@playwright/test';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawn, type ChildProcessWithoutNullStreams } from 'node:child_process';
import { timingSafeEqual } from 'node:crypto';
import { once } from 'node:events';
import { BrowserProjectSchema, BROWSER_PROJECTS_KEY } from '../src/lib/browserProject';
import { getNavigationActionAtTime } from '../src/lib/browserRenderTimeline';
import { z } from 'zod';
import { getMobilePreviewPreset } from '../src/lib/deviceProfiles';
import {
  isWebmPayload,
  MAX_WEBM_EXPORT_BYTES,
  normalizeMp4Bitrate,
  transcodeWebmToMp4,
} from '../server/videoExport';
import { MotionProjectSchema, type MotionProject } from '../src/lib/motion/motionTypes';
import { renderMotionProjectWithChromium } from '../server/motionChromiumRenderer';
import { MotionExportValidationError } from '../server/motionLimits';

const app = express();
const port = Number(process.env.CHROMIUM_RENDERER_PORT ?? 8090);
const secret = process.env.CHROMIUM_RENDERER_TOKEN ?? '';
const appPublicUrl = process.env.APP_PUBLIC_URL ?? '';
const maxDurationMs = 180_000;
const fps = 15;
let renderInProgress = false;

function hasValidRendererAuth(headerValue: string | undefined): boolean {
  if (!secret || !headerValue) return false;
  const expected = Buffer.from('Bearer ' + secret, 'utf8');
  const actual = Buffer.from(headerValue, 'utf8');
  if (expected.length !== actual.length) return false;
  return timingSafeEqual(expected, actual);
}

const renderAdvertPayloadSchema = z.object({
  name: z.string().trim().min(1).max(180),
  kind: z.enum(['image', 'video']),
  mimeType: z.enum(['image/png', 'image/jpeg', 'image/webp', 'video/mp4', 'video/webm', 'video/quicktime']),
  size: z.number().int().min(1).max(25 * 1024 * 1024),
  base64: z.string().min(4).max(36_000_000),
}).superRefine((asset, context) => {
  if (asset.kind === 'image' && !asset.mimeType.startsWith('image/')) {
    context.addIssue({ code: 'custom', path: ['mimeType'], message: 'Image adverts require an image MIME type.' });
  }
  if (asset.kind === 'video' && !asset.mimeType.startsWith('video/')) {
    context.addIssue({ code: 'custom', path: ['mimeType'], message: 'Video adverts require a video MIME type.' });
  }
});

app.use(express.json({ limit: '48mb' }));

function createWebmEncoder(outputPath: string, width: number, height: number): {
  writeFrame: (frame: Buffer) => Promise<void>;
  finish: () => Promise<void>;
  child: ChildProcessWithoutNullStreams;
} {
  const args = [
    '-hide_banner', '-loglevel', 'error', '-y',
    '-f', 'image2pipe', '-vcodec', 'png', '-framerate', String(fps), '-i', 'pipe:0',
    '-vf', `scale=${width}:${height}:force_original_aspect_ratio=decrease,pad=${width}:${height}:(ow-iw)/2:(oh-ih)/2:color=black,fps=${fps}`,
    '-an', '-c:v', 'libvpx-vp9', '-deadline', 'realtime', '-cpu-used', '6',
    '-crf', '20', '-b:v', '0', '-pix_fmt', 'yuv420p',
    '-row-mt', '1', '-threads', '2', '-f', 'webm', outputPath,
  ];
  const child = spawn(process.env.FFMPEG_PATH ?? 'ffmpeg', args, { stdio: ['pipe', 'ignore', 'pipe'] });
  let stderr = '';
  child.stderr?.on('data', chunk => { stderr = (stderr + String(chunk)).slice(-6000); });
  const completed = new Promise<void>((resolve, reject) => {
    child.once('error', reject);
    child.once('close', code => code === 0 ? resolve() : reject(new Error('WEBM_ENCODING_FAILED: ' + stderr)));
  });
  return {
    child,
    async writeFrame(frame) {
      if (!child.stdin.write(frame)) await once(child.stdin, 'drain');
    },
    async finish() {
      child.stdin.end();
      await completed;
    },
  };
}

async function waitForPaint(page: Page): Promise<void> {
  await page.evaluate(() => new Promise<void>(resolve => {
    requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
  }));
}

app.get('/healthz', (_req, res) => res.json({ ok: true, renderer: 'chromium' }));

app.post(
  '/convert-mp4',
  express.raw({ type: 'video/webm', limit: MAX_WEBM_EXPORT_BYTES }),
  async (req, res): Promise<void> => {
    if (!hasValidRendererAuth(req.header('authorization'))) {
      res.status(401).json({ error: 'UNAUTHORIZED' });
      return;
    }
    if (renderInProgress) {
      res.status(503).json({ error: 'EXPORT_WORKER_BUSY', message: 'Another export is running. Please retry shortly.' });
      return;
    }

    const input = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
    const bitrate = normalizeMp4Bitrate(req.header('x-export-bitrate-mbps'));
    if (!bitrate) {
      res.status(400).json({ error: 'INVALID_VIDEO_BITRATE', message: 'Choose 8, 12, 20 or 30 Mbps.' });
      return;
    }
    if (!isWebmPayload(input)) {
      res.status(400).json({ error: 'INVALID_WEBM_PAYLOAD', message: 'Upload a valid WebM video export.' });
      return;
    }
    if (input.length > MAX_WEBM_EXPORT_BYTES) {
      res.status(413).json({ error: 'VIDEO_EXPORT_TOO_LARGE', message: 'WebM source videos must be 200 MB or smaller.' });
      return;
    }

    renderInProgress = true;
    let converted: Awaited<ReturnType<typeof transcodeWebmToMp4>> | undefined;
    try {
      converted = await transcodeWebmToMp4(input, bitrate);
      res.status(200);
      res.setHeader('Content-Type', 'video/mp4');
      res.setHeader('Content-Length', String(converted.size));
      res.setHeader('Content-Disposition', 'attachment; filename="conversation-studio.mp4"');
      res.download(converted.outputPath, 'conversation-studio.mp4', error => {
        void converted?.cleanup();
        renderInProgress = false;
        if (error && !res.headersSent) {
          res.status(500).json({ error: 'MP4_DOWNLOAD_FAILED', message: 'The converted video could not be downloaded.' });
        }
      });
    } catch (error) {
      await converted?.cleanup();
      renderInProgress = false;
      const code = error instanceof Error ? error.message : '';
      if (code === 'FFMPEG_NOT_INSTALLED' || code === 'FFPROBE_NOT_INSTALLED') {
        res.status(503).json({ error: 'MP4_CONVERTER_UNAVAILABLE', message: 'MP4 conversion is not configured on this worker.' });
      } else if (code === 'FFMPEG_TIMEOUT' || code === 'FFPROBE_TIMEOUT') {
        res.status(504).json({ error: 'MP4_CONVERSION_TIMEOUT', message: 'MP4 conversion or validation took too long.' });
      } else if (code === 'INVALID_WEBM_PAYLOAD') {
        res.status(400).json({ error: 'INVALID_WEBM_PAYLOAD' });
      } else if (code === 'WEBM_EXPORT_TOO_LARGE') {
        res.status(413).json({ error: 'VIDEO_EXPORT_TOO_LARGE', message: 'WebM source videos must be 200 MB or smaller.' });
      } else {
        console.error('MP4 conversion failed', code.slice(0, 1500));
        res.status(500).json({ error: 'MP4_CONVERSION_FAILED', message: 'The video could not be converted to MP4.' });
      }
    }
  },
);

app.post('/render', async (req, res): Promise<void> => {
  if (!hasValidRendererAuth(req.header('authorization'))) {
    res.status(401).json({ error: 'UNAUTHORIZED' });
    return;
  }
  if (renderInProgress) {
    res.status(503).json({ error: 'RENDERER_BUSY', message: 'Another Chromium export is running. Please retry shortly.' });
    return;
  }
  const parsed = BrowserProjectSchema.safeParse(req.body?.project);
  if (!parsed.success) {
    res.status(400).json({ error: 'INVALID_BROWSER_PROJECT' });
    return;
  }
  const project = parsed.data;
  const advertCandidate = req.body?.advertAsset ?? null;
  let advertAsset: z.infer<typeof renderAdvertPayloadSchema> | null = null;
  if (advertCandidate !== null) {
    const parsedAdvert = renderAdvertPayloadSchema.safeParse(advertCandidate);
    if (!parsedAdvert.success) {
      res.status(400).json({ error: 'INVALID_RENDER_ADVERT', message: 'The advert payload is invalid or exceeds the 25 MB limit.' });
      return;
    }
    advertAsset = parsedAdvert.data;
  }
  const expectedAdvert = project.exportSettings.advertAsset;
  if (Boolean(expectedAdvert) !== Boolean(advertAsset)) {
    res.status(400).json({ error: 'RENDER_ADVERT_MISMATCH', message: 'The advert payload must match the advert saved in this browser project.' });
    return;
  }
  if (expectedAdvert && advertAsset) {
    const bytes = Buffer.from(advertAsset.base64, 'base64');
    if (
      advertAsset.name !== expectedAdvert.name ||
      advertAsset.kind !== expectedAdvert.kind ||
      advertAsset.mimeType !== expectedAdvert.mimeType ||
      advertAsset.size !== expectedAdvert.size ||
      bytes.length !== expectedAdvert.size ||
      bytes.toString('base64') !== advertAsset.base64
    ) {
      res.status(400).json({ error: 'RENDER_ADVERT_MISMATCH', message: 'The advert bytes do not match the saved project asset.' });
      return;
    }
  }
  const ratio = req.body?.ratio === '1:1' || req.body?.ratio === '16:9' || req.body?.ratio === '9:20'
    ? req.body.ratio
    : '9:16';
  const resolution = req.body?.resolution === '1440p' || req.body?.resolution === '4k' ? req.body.resolution : '1080p';
  const edge = resolution === '4k' ? 2160 : resolution === '1440p' ? 1440 : 1080;
  const width = ratio === '1:1' ? edge : ratio === '16:9' ? Math.round(edge * 16 / 9) : edge;
  const height = ratio === '1:1' ? edge : ratio === '16:9' ? edge : Math.round(edge * (ratio === '9:20' ? 20 : 16) / 9);
  const durationMs = project.scenes.reduce((sum, scene) => sum + scene.durationMs, 0);
  const frameCount = Math.ceil(durationMs / 1000 * fps);
  if (durationMs <= 0 || durationMs > maxDurationMs || frameCount > 2700) {
    res.status(400).json({ error: 'RENDER_DURATION_UNSUPPORTED', message: 'Chromium exports are limited to 3 minutes.' });
    return;
  }
  if (!appPublicUrl) {
    res.status(503).json({ error: 'APP_PUBLIC_URL_NOT_CONFIGURED' });
    return;
  }
  renderInProgress = true;
  let browser: Browser | undefined;
  let directory = '';
  try {
    const appUrl = new URL(appPublicUrl);
    if (appUrl.protocol !== 'https:' && appUrl.hostname !== 'localhost') throw new Error('APP_PUBLIC_URL_MUST_USE_HTTPS');
    directory = await mkdtemp(join(tmpdir(), 'studio-chromium-render-'));
    browser = await chromium.launch({ headless: true, args: ['--disable-dev-shm-usage', '--no-sandbox'] });
    const preset = getMobilePreviewPreset(project.config.previewSize);
    const mobile = project.config.device === 'mobile';
    const context = await browser.newContext({
      viewport: mobile ? { width: preset.viewportWidth, height: preset.viewportHeight } : { width: 1440, height: 900 },
      deviceScaleFactor: resolution === '4k' ? 4 : resolution === '1440p' ? 3 : 2,
      isMobile: mobile,
      hasTouch: mobile,
    });
    const page = await context.newPage();
    await page.addInitScript(({ key, value }) => {
      localStorage.setItem(key, JSON.stringify([value]));
    }, { key: BROWSER_PROJECTS_KEY, value: project });
    const firstScene = project.scenes[0];
    const targetUrl = new URL('/', appUrl);
    targetUrl.searchParams.set('view', 'browser-editor');
    targetUrl.searchParams.set('project', project.id);
    targetUrl.searchParams.set('scene', firstScene.id);
    targetUrl.searchParams.set('render', '1');
    await page.goto(targetUrl.toString(), { waitUntil: 'networkidle', timeout: 60_000 });
    const includesDeviceFrame = project.config.showDeviceFrame && project.exportSettings.composition.frameMode === 'device';
    const target = page.locator(includesDeviceFrame ? '.browser-device-frame' : '.chrome-screen').first();
    await target.waitFor({ state: 'visible', timeout: 30_000 });
    await page.waitForFunction(() =>
      typeof window.__CONVERSATION_STUDIO_SET_RENDER_FRAME__ === 'function' &&
      typeof window.__CONVERSATION_STUDIO_APPLY_RENDER_ACTION__ === 'function' &&
      typeof window.__CONVERSATION_STUDIO_PREPARE_RENDER_COMPOSITION__ === 'function' &&
      typeof window.__CONVERSATION_STUDIO_COMPOSE_RENDER_FRAME__ === 'function',
      null,
      { timeout: 15_000 },
    );
    await page.evaluate(async asset => {
      await window.__CONVERSATION_STUDIO_PREPARE_RENDER_COMPOSITION__!(asset);
      await document.fonts?.ready;
      await Promise.all(Array.from(document.images).map(image => {
        if (image.complete && image.naturalWidth > 0) return Promise.resolve();
        if (typeof image.decode === 'function') return image.decode().catch(() => undefined);
        return new Promise<void>(resolve => {
          image.addEventListener('load', () => resolve(), { once: true });
          image.addEventListener('error', () => resolve(), { once: true });
        });
      }));
    }, advertAsset);
    await waitForPaint(page);

    const outputPath = join(directory, 'render.webm');
    const encoder = createWebmEncoder(outputPath, width, height);
    let frame = 0;
    const appliedNavigationScenes = new Set<string>();
    const actionsWithPaintedResult = new Set<string>();
    const sceneBoundaries = project.scenes.map((scene, index) => ({
      scene,
      startMs: project.scenes.slice(0, index).reduce((sum, prior) => sum + prior.durationMs, 0),
    }));
    try {
      // Drive one global clock. Per-scene ceil rounding adds extra frames at
      // every scene boundary and slowly stretches the exported video's duration.
      // A single frame index keeps the output exactly on the fixed 15 FPS grid.
      for (let frameIndex = 0; frameIndex < frameCount; frameIndex += 1) {
        const totalElapsedMs = frameIndex * 1000 / fps;
        let active = sceneBoundaries[0];
        for (const boundary of sceneBoundaries) {
          if (boundary.startMs <= totalElapsedMs) active = boundary;
          else break;
        }
        const scene = active.scene;
        const elapsedMs = Math.min(scene.durationMs, Math.max(0, totalElapsedMs - active.startMs));
        const progress = Math.min(100, elapsedMs / Math.max(1, scene.durationMs) * 100);
        const navigation = getNavigationActionAtTime(scene.actions, elapsedMs);
        const displayedSceneId = navigation?.destinationSceneId ?? scene.id;
        const displayedProgress = navigation
          ? Math.min(100, Math.max(0, (elapsedMs - navigation.atMs) / Math.max(1, scene.durationMs - navigation.atMs) * 100))
          : progress;

        // Execute all source-page actions through the navigation timestamp once,
        // before swapping the visible page. Subsequent frames retain the target
        // scene and cannot replay an earlier tap after resetting its runtime.
        if (navigation && !appliedNavigationScenes.has(scene.id)) {
          await page.evaluate(({ sceneId, sceneProgress }) => {
            window.__CONVERSATION_STUDIO_SET_RENDER_FRAME__?.(sceneId, sceneProgress);
          }, { sceneId: scene.id, sceneProgress: Math.min(100, navigation.atMs / Math.max(1, scene.durationMs) * 100) });
          await waitForPaint(page);
          for (const action of [...scene.actions].sort((a, b) => a.atMs - b.atMs)) {
            if (action.type === 'navigate' || action.atMs > navigation.atMs) continue;
            await page.evaluate(async ({ sourceSceneId, renderAction, currentElapsedMs }) => {
              await window.__CONVERSATION_STUDIO_APPLY_RENDER_ACTION__!(sourceSceneId, renderAction, currentElapsedMs);
            }, { sourceSceneId: scene.id, renderAction: action, currentElapsedMs: navigation.atMs });
            const paintKey = scene.id + ':' + action.id;
            if (!actionsWithPaintedResult.has(paintKey) && (
              action.type === 'tap' || action.type === 'expand' || action.type === 'type'
            )) {
              await waitForPaint(page);
              actionsWithPaintedResult.add(paintKey);
            }
          }
          await waitForPaint(page);
          appliedNavigationScenes.add(scene.id);
        } else if (!navigation) {
          await page.evaluate(({ sceneId, sceneProgress }) => {
            window.__CONVERSATION_STUDIO_SET_RENDER_FRAME__?.(sceneId, sceneProgress);
          }, { sceneId: scene.id, sceneProgress: progress });
          await waitForPaint(page);
          for (const action of [...scene.actions].sort((a, b) => a.atMs - b.atMs)) {
            if (action.type === 'navigate' || action.atMs > elapsedMs) continue;
            await page.evaluate(async ({ sourceSceneId, renderAction, currentElapsedMs }) => {
              await window.__CONVERSATION_STUDIO_APPLY_RENDER_ACTION__!(sourceSceneId, renderAction, currentElapsedMs);
            }, { sourceSceneId: scene.id, renderAction: action, currentElapsedMs: elapsedMs });
            const paintKey = scene.id + ':' + action.id;
            if (!actionsWithPaintedResult.has(paintKey) && (
              action.type === 'tap' || action.type === 'expand' || action.type === 'type'
            )) {
              await waitForPaint(page);
              actionsWithPaintedResult.add(paintKey);
            }
          }
          await waitForPaint(page);
        }

        if (navigation) {
          await page.evaluate(({ sceneId, sceneProgress }) => {
            window.__CONVERSATION_STUDIO_SET_RENDER_FRAME__?.(sceneId, sceneProgress);
          }, { sceneId: displayedSceneId, sceneProgress: displayedProgress });
          await waitForPaint(page);
        }

        const screenshot = await target.screenshot({
          type: 'png',
          animations: 'disabled',
          timeout: 15_000,
        });
        const composedBase64 = await page.evaluate(async ({ screenshotBase64, timelineElapsedMs, includesDeviceFrame: withDeviceFrame }) => {
          return window.__CONVERSATION_STUDIO_COMPOSE_RENDER_FRAME__!(screenshotBase64, timelineElapsedMs, withDeviceFrame);
        }, {
          screenshotBase64: screenshot.toString('base64'),
          timelineElapsedMs: totalElapsedMs,
          includesDeviceFrame,
        });
        if (!composedBase64) throw new Error('Chromium frame composition returned an empty image.');
        await encoder.writeFrame(Buffer.from(composedBase64, 'base64'));
        frame += 1;
      }
      if (frame !== frameCount) throw new Error('Chromium did not produce the expected number of video frames.');
      await encoder.finish();
    } catch (error) {
      encoder.child.stdin.destroy();
      encoder.child.kill('SIGKILL');
      throw error;
    }
    res.setHeader('Content-Type', 'video/webm');
    res.setHeader('Content-Disposition', 'attachment; filename="browser-chromium-render.webm"');
    res.sendFile(outputPath, error => {
      void browser?.close();
      void rm(directory, { recursive: true, force: true });
      renderInProgress = false;
      if (error && !res.headersSent) res.status(500).end();
    });
    return;
  } catch (error) {
    await browser?.close().catch(() => undefined);
    if (directory) await rm(directory, { recursive: true, force: true });
    renderInProgress = false;
    res.status(500).json({ error: 'CHROMIUM_RENDER_FAILED', message: error instanceof Error ? error.message : 'Chromium rendering failed.' });
  }
});

app.post('/render-motion', async (req, res): Promise<void> => {
  if (!hasValidRendererAuth(req.header('authorization'))) {
    res.status(401).json({ error: 'UNAUTHORIZED' });
    return;
  }
  if (renderInProgress) {
    res.status(503).json({ error: 'RENDERER_BUSY', message: 'Another Chromium export is running. Please retry shortly.' });
    return;
  }
  const parsed = MotionProjectSchema.safeParse(req.body?.project);
  if (!parsed.success) {
    res.status(400).json({ error: 'INVALID_MOTION_PROJECT', message: 'Invalid Motion Studio project payload.' });
    return;
  }
  const userId = typeof req.body?.userId === 'string' && req.body.userId.trim() ? req.body.userId.trim() : '';
  if (!userId) {
    res.status(400).json({ error: 'INVALID_USER_ID', message: 'Authenticated userId is required.' });
    return;
  }
  const bitrateMbps = normalizeMp4Bitrate(req.body?.bitrateMbps) ?? 12;

  renderInProgress = true;
  let directory = '';
  let aborted = false;
  req.on('close', () => {
    if (!res.writableEnded) aborted = true;
  });

  try {
    directory = await mkdtemp(join(tmpdir(), 'studio-motion-chromium-'));
    const outputPath = join(directory, 'motion.mp4');
    const r2Configured = Boolean(
      process.env.R2_BUCKET_NAME &&
      process.env.R2_ACCOUNT_ID &&
      process.env.R2_ACCESS_KEY_ID &&
      process.env.R2_SECRET_ACCESS_KEY,
    );
    await renderMotionProjectWithChromium({
      project: parsed.data as unknown as MotionProject,
      userId,
      tempDir: directory,
      outputPath,
      bitrateMbps,
      r2Configured,
      isCancelled: () => aborted,
    });
    res.setHeader('Content-Type', 'video/mp4');
    res.setHeader('Content-Disposition', 'attachment; filename="motion-studio.mp4"');
    res.sendFile(outputPath, error => {
      void rm(directory, { recursive: true, force: true });
      renderInProgress = false;
      if (error && !res.headersSent) res.status(500).end();
    });
  } catch (error) {
    if (directory) await rm(directory, { recursive: true, force: true }).catch(() => undefined);
    renderInProgress = false;
    if (error instanceof MotionExportValidationError) {
      res.status(error.status).json({ error: error.code, message: error.message, details: error.details });
      return;
    }
    res.status(500).json({
      error: 'MOTION_CHROMIUM_RENDER_FAILED',
      message: error instanceof Error ? error.message : 'Motion Chromium rendering failed.',
    });
  }
});

app.listen(port, '0.0.0.0', () => {
  console.log(`Chromium render worker listening on port ${port}`);
});
