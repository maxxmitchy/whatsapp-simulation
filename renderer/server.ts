import 'dotenv/config';
import express from 'express';
import { chromium, type Browser, type Page } from '@playwright/test';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawn } from 'node:child_process';
import { BrowserProjectSchema, BROWSER_PROJECTS_KEY } from '../src/lib/browserProject';
import { getMobilePreviewPreset } from '../src/lib/deviceProfiles';

const app = express();
const port = Number(process.env.CHROMIUM_RENDERER_PORT ?? 8090);
const secret = process.env.CHROMIUM_RENDERER_TOKEN ?? '';
const appPublicUrl = process.env.APP_PUBLIC_URL ?? '';
const maxDurationMs = 180_000;
const fps = 15;
let renderInProgress = false;

app.use(express.json({ limit: '30mb' }));

function encodeWebm(directory: string, outputPath: string, width: number, height: number): Promise<void> {
  return new Promise((resolve, reject) => {
    const args = [
      '-hide_banner', '-loglevel', 'error', '-y',
      '-framerate', String(fps),
      '-i', join(directory, 'frame-%06d.png'),
      '-vf', `scale=${width}:${height}:force_original_aspect_ratio=decrease,pad=${width}:${height}:(ow-iw)/2:(oh-ih)/2:color=black,fps=${fps}`,
      '-an', '-c:v', 'libvpx-vp9', '-deadline', 'good', '-cpu-used', '4',
      '-crf', '20', '-b:v', '0', '-pix_fmt', 'yuv420p',
      '-row-mt', '1', '-threads', '2', '-f', 'webm', outputPath,
    ];
    const child = spawn(process.env.FFMPEG_PATH ?? 'ffmpeg', args, { stdio: ['ignore', 'ignore', 'pipe'] });
    let stderr = '';
    child.stderr?.on('data', chunk => { stderr = (stderr + String(chunk)).slice(-6000); });
    child.once('error', reject);
    child.once('close', code => code === 0 ? resolve() : reject(new Error('WEBM_ENCODING_FAILED: ' + stderr)));
  });
}

async function waitForPaint(page: Page): Promise<void> {
  await page.evaluate(() => new Promise<void>(resolve => {
    requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
  }));
}

app.get('/healthz', (_req, res) => res.json({ ok: true, renderer: 'chromium' }));

app.post('/render', async (req, res): Promise<void> => {
  if (!secret || req.header('authorization') !== 'Bearer ' + secret) {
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
  const ratio = req.body?.ratio === '1:1' || req.body?.ratio === '16:9' ? req.body.ratio : '9:16';
  const resolution = req.body?.resolution === '1440p' || req.body?.resolution === '4k' ? req.body.resolution : '1080p';
  const edge = resolution === '4k' ? 2160 : resolution === '1440p' ? 1440 : 1080;
  const width = ratio === '1:1' ? edge : ratio === '16:9' ? Math.round(edge * 16 / 9) : edge;
  const height = ratio === '1:1' ? edge : ratio === '16:9' ? edge : Math.round(edge * 16 / 9);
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
    const target = page.locator('.browser-device-frame').first();
    await target.waitFor({ state: 'visible', timeout: 30_000 });
    await page.waitForFunction(() => typeof window.__CONVERSATION_STUDIO_SET_RENDER_FRAME__ === 'function' && typeof window.__CONVERSATION_STUDIO_COMPOSE_RENDER_FRAME__ === 'function', null, { timeout: 15_000 });
    let frame = 0;
    for (const scene of project.scenes) {
      const framesForScene = Math.max(1, Math.ceil(scene.durationMs / 1000 * fps));
      for (let index = 0; index < framesForScene; index += 1) {
        const progress = Math.min(100, index / Math.max(1, framesForScene - 1) * 100);
        await page.evaluate(({ sceneId, sceneProgress }) => {
          window.__CONVERSATION_STUDIO_SET_RENDER_FRAME__?.(sceneId, sceneProgress);
        }, { sceneId: scene.id, sceneProgress: progress });
        await waitForPaint(page);
        const screenshot = await target.screenshot({
          type: 'png',
          animations: 'disabled',
          timeout: 15_000,
        });
        const composedBase64 = await page.evaluate(async screenshotBase64 => {
          return window.__CONVERSATION_STUDIO_COMPOSE_RENDER_FRAME__!(screenshotBase64);
        }, screenshot.toString('base64'));
        if (!composedBase64) throw new Error('Chromium frame composition returned an empty image.');
        await writeFile(
          join(directory, `frame-${String(frame + 1).padStart(6, '0')}.png`),
          Buffer.from(composedBase64, 'base64'),
        );
        frame += 1;
      }
    }
    const outputPath = join(directory, 'render.webm');
    await encodeWebm(directory, outputPath, width, height);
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

app.listen(port, '0.0.0.0', () => {
  console.log(`Chromium render worker listening on port ${port}`);
});
