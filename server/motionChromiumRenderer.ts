import { spawn, type ChildProcess } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { once } from 'node:events';
import { createReadStream, existsSync, readdirSync, statSync } from 'node:fs';
import { writeFile } from 'node:fs/promises';
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { extname, join, normalize, resolve } from 'node:path';
import { getProjectDurationMs } from '../src/lib/motion/motionTimeline';
import type { MotionLocalReviewPreviewConfig } from '../src/lib/motion/motionReviewPreview';
import type { MotionProject } from '../src/lib/motion/motionTypes';
import { buildMotionFfmpegAudioArgs, resolveMotionMediaBundle, type ResolvedMediaFile } from './motionAudioGraph';
import { MAX_SERVER_RENDER_TIMEOUT_MS, MotionExportValidationError } from './motionLimits';
import type { Mp4BitrateMbps } from './videoExport';

export interface ChromiumMotionRenderProgress {
  stage: 'rendering' | 'encoding';
  framesCompleted: number;
  totalFrames: number;
  percent: number;
  fpsMeasured: number | null;
  etaSeconds: number | null;
}

export function assertChromiumRendererWebglAvailable(webglAvailable: boolean): void {
  if (!webglAvailable) {
    throw new MotionExportValidationError(
      'WEBGL_UNAVAILABLE_ON_RENDERER',
      '3D WebGL context could not be initialized on the server renderer.',
      503,
    );
  }
}

export interface ChromiumMotionLoadDiagnostics {
  width: number;
  height: number;
  webglAvailable: boolean;
  gltfWarnings: string[];
  hdriWarnings?: string[];
  loadedHdriSlugs?: string[];
  hdriFallbackUsed?: boolean;
  mode?: 'production' | 'local-review-preview';
}

export interface ChromiumMotionRenderMetrics {
  gpuBackend: 'hardware-gpu' | 'swiftshader-software';
  gpuDetectionReason: string;
  browserStartupMs: number;
  appInitMs: number;
  assetLoadMs: number;
  scenePrepMs: number;
  frameProductionMs: number;
  audioPrepMs: number;
  encodingAndMuxingMs: number;
  totalExportMs: number;
  totalFrames: number;
  measuredRenderFps: number;
}

export function resolveChromiumGpuLaunchConfig(env: NodeJS.ProcessEnv = process.env): {
  gpuBackend: 'hardware-gpu' | 'swiftshader-software';
  reason: string;
  args: string[];
} {
  const requested = (env.CHROMIUM_GPU_BACKEND ?? 'auto').trim().toLowerCase();
  const hasDrmDevice = existsSync('/dev/dri/renderD128') || existsSync('/dev/nvidia0');
  const useHardware =
    requested === 'hardware' ||
    (requested === 'auto' && hasDrmDevice && env.DISABLE_HARDWARE_GPU !== 'true');

  const commonArgs = [
    '--no-sandbox',
    '--disable-setuid-sandbox',
    '--disable-dev-shm-usage',
    '--enable-webgl',
    '--ignore-gpu-blocklist',
    '--autoplay-policy=no-user-gesture-required',
  ];

  if (useHardware) {
    return {
      gpuBackend: 'hardware-gpu',
      reason: requested === 'hardware' ? 'Explicit CHROMIUM_GPU_BACKEND=hardware' : 'Detected local GPU render device (/dev/dri or /dev/nvidia0)',
      args: [...commonArgs, '--use-gl=angle', '--use-angle=vulkan', '--enable-features=Vulkan'],
    };
  }

  return {
    gpuBackend: 'swiftshader-software',
    reason: requested === 'swiftshader' ? 'Explicit CHROMIUM_GPU_BACKEND=swiftshader' : 'No local GPU render device detected; deterministic SwiftShader WebGL fallback active',
    args: [...commonArgs, '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  };
}

export interface ChromiumMotionRenderOptions {
  project: MotionProject;
  userId: string;
  tempDir: string;
  outputPath: string;
  bitrateMbps: Mp4BitrateMbps;
  r2Configured: boolean;
  isCancelled: () => boolean;
  onSpawnChild?: (child: ChildProcess | null) => void;
  onProgress?: (progress: ChromiumMotionRenderProgress) => void;
  /** Optional callback receiving the headless renderer load diagnostics (WebGL, GLTF, HDRI). */
  onLoadResult?: (result: ChromiumMotionLoadDiagnostics) => void;
  /** Optional callback receiving separate per-stage export performance timings. */
  onMetrics?: (metrics: ChromiumMotionRenderMetrics) => void;
  /** Optional explicit dist directory override for serving the built SPA locally */
  distDir?: string;
  /**
   * Non-production QA-only origin URL (e.g. local Vite dev server) used for controlled
   * local review-preview rendering tests. Rejected with 403 when NODE_ENV === 'production'.
   */
  devRenderOriginUrl?: string;
  /**
   * Non-production QA-only local review preview scope for pending assets.
   * Rejected with 403 when NODE_ENV === 'production' and unavailable in compiled production builds.
   */
  localReviewPreview?: MotionLocalReviewPreviewConfig;
}

const STATIC_MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.ttf': 'font/ttf',
  '.glb': 'model/gltf-binary',
  '.gltf': 'model/gltf+json',
  '.hdr': 'application/octet-stream',
};

const CHROMIUM_FALLBACK_PATHS = [
  '/ms-playwright/chrome-headless-shell-linux64/chrome-headless-shell',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
  '/usr/bin/google-chrome',
];

async function loadPlaywrightChromium(): Promise<typeof import('@playwright/test').chromium | null> {
  try {
    const mod = await import('@playwright/test');
    return mod.chromium;
  } catch {
    return null;
  }
}

/**
 * Resolves a usable headless Chromium executable on the local host, or `null` if unavailable
 * (or explicitly disabled via `DISABLE_CHROMIUM_RENDERER=true`).
 */
export async function resolveChromiumExecutablePath(): Promise<string | null> {
  if (process.env.DISABLE_CHROMIUM_RENDERER === 'true') return null;

  const envPath = process.env.CHROMIUM_EXECUTABLE_PATH?.trim() || process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH?.trim();
  if (envPath && existsSync(envPath)) return envPath;

  const chromium = await loadPlaywrightChromium();
  if (chromium) {
    try {
      const pwPath = chromium.executablePath();
      if (pwPath && existsSync(pwPath)) return pwPath;
    } catch {
      // Fall through to well-known locations
    }
  }

  const browserRoots = [
    process.env.PLAYWRIGHT_BROWSERS_PATH?.trim(),
    '/ms-playwright',
    '/root/.cache/ms-playwright',
  ].filter((p): p is string => Boolean(p && existsSync(p)));

  for (const root of browserRoots) {
    try {
      const entries = readdirSync(root).sort().reverse();
      for (const entry of entries) {
        if (entry.startsWith('chromium_headless_shell-')) {
          const candidates = [
            join(root, entry, 'chrome-headless-shell-linux64', 'chrome-headless-shell'),
            join(root, entry, 'chrome-linux', 'headless_shell'),
          ];
          for (const candidate of candidates) {
            if (existsSync(candidate)) return candidate;
          }
        } else if (entry.startsWith('chromium-')) {
          const candidates = [
            join(root, entry, 'chrome-linux', 'chrome'),
            join(root, entry, 'chrome-linux64', 'chrome'),
          ];
          for (const candidate of candidates) {
            if (existsSync(candidate)) return candidate;
          }
        }
      }
    } catch {
      // Ignore unreadable browser root
    }
  }

  for (const candidate of CHROMIUM_FALLBACK_PATHS) {
    if (existsSync(candidate)) return candidate;
  }
  return null;
}

export function isRemoteChromiumWorkerConfigured(): boolean {
  if (process.env.DISABLE_CHROMIUM_RENDERER === 'true') return false;
  return Boolean(process.env.CHROMIUM_RENDERER_URL?.trim() && process.env.CHROMIUM_RENDERER_TOKEN?.trim());
}

export async function isMotionChromiumAvailable(distDir = resolve(process.cwd(), 'dist')): Promise<boolean> {
  if (process.env.DISABLE_CHROMIUM_RENDERER === 'true') return false;
  if (isRemoteChromiumWorkerConfigured()) return true;
  const execPath = await resolveChromiumExecutablePath();
  if (!execPath) return false;
  return existsSync(join(distDir, 'index.html')) || Boolean(process.env.APP_PUBLIC_URL?.trim());
}

function serveFileWithRanges(req: IncomingMessage, res: ServerResponse, file: ResolvedMediaFile): void {
  const stats = statSync(file.filePath);
  const total = stats.size;
  const range = req.headers.range;

  res.setHeader('Content-Type', file.mimeType);
  res.setHeader('Accept-Ranges', 'bytes');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Access-Control-Allow-Origin', '*');

  if (range) {
    const match = range.match(/^bytes=(\d*)-(\d*)$/);
    if (!match) {
      res.statusCode = 416;
      res.setHeader('Content-Range', `bytes */${total}`);
      res.end();
      return;
    }
    const start = match[1] ? Number(match[1]) : 0;
    const end = match[2] ? Math.min(total - 1, Number(match[2])) : total - 1;
    if (!Number.isFinite(start) || !Number.isFinite(end) || start > end || start >= total) {
      res.statusCode = 416;
      res.setHeader('Content-Range', `bytes */${total}`);
      res.end();
      return;
    }
    res.statusCode = 206;
    res.setHeader('Content-Range', `bytes ${start}-${end}/${total}`);
    res.setHeader('Content-Length', String(end - start + 1));
    createReadStream(file.filePath, { start, end }).pipe(res);
    return;
  }

  res.statusCode = 200;
  res.setHeader('Content-Length', String(total));
  createReadStream(file.filePath).pipe(res);
}

/**
 * Starts an ephemeral 127.0.0.1 HTTP server that serves:
 * 1) The built Motion Studio frontend from `distDir` (so Chromium renders locally without external network dependency)
 * 2) Token-protected user-owned media files with full `206 Partial Content` Range support for `<video>` seeking.
 */
async function startLocalRenderBridge(
  distDir: string,
  mediaFilesById: Map<string, ResolvedMediaFile>,
  token: string,
): Promise<{ origin: string; close: () => Promise<void> }> {
  const resolvedDist = resolve(distDir);
  const mediaPrefix = `/__motion_media__/${token}/`;

  const server = createServer((req, res) => {
    try {
      const url = new URL(req.url ?? '/', 'http://127.0.0.1');
      const pathname = decodeURIComponent(url.pathname);

      if (pathname.startsWith(mediaPrefix)) {
        const fileId = pathname.slice(mediaPrefix.length);
        const media = mediaFilesById.get(fileId);
        if (!media || !existsSync(media.filePath)) {
          res.statusCode = 404;
          res.end('Not found');
          return;
        }
        serveFileWithRanges(req, res, media);
        return;
      }

      if (existsSync(join(resolvedDist, 'index.html'))) {
        const relPath = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
        const safeRel = normalize(relPath).replace(/^(\.\.(\/|\\|$))+/, '');
        let targetFile = resolve(resolvedDist, safeRel);
        if (!targetFile.startsWith(resolvedDist) || !existsSync(targetFile) || statSync(targetFile).isDirectory()) {
          targetFile = join(resolvedDist, 'index.html');
        }
        const ext = extname(targetFile).toLowerCase();
        res.statusCode = 200;
        res.setHeader('Content-Type', STATIC_MIME[ext] ?? 'application/octet-stream');
        createReadStream(targetFile).pipe(res);
        return;
      }

      res.statusCode = 404;
      res.end('Not found');
    } catch {
      res.statusCode = 500;
      res.end('Bridge error');
    }
  });

  await new Promise<void>((resolveListen, rejectListen) => {
    server.once('error', rejectListen);
    server.listen(0, '127.0.0.1', () => resolveListen());
  });

  const addr = server.address();
  if (!addr || typeof addr === 'string') {
    server.close();
    throw new Error('Could not bind local Chromium render bridge.');
  }

  return {
    origin: `http://127.0.0.1:${addr.port}`,
    close: () => new Promise<void>(resolveClose => server.close(() => resolveClose())),
  };
}

/**
 * Delegates Motion Studio rendering to a dedicated remote Chromium worker (`CHROMIUM_RENDERER_URL/render-motion`)
 * when deployed as a split API + Renderer Cloud Run architecture.
 */
async function renderViaRemoteChromiumWorker(options: ChromiumMotionRenderOptions): Promise<void> {
  const baseUrl = process.env.CHROMIUM_RENDERER_URL!.trim().replace(/\/+$/, '');
  const token = process.env.CHROMIUM_RENDERER_TOKEN!.trim();
  const controller = new AbortController();
  const pollCancel = setInterval(() => {
    if (options.isCancelled()) controller.abort();
  }, 500);
  const timeout = setTimeout(() => controller.abort(), MAX_SERVER_RENDER_TIMEOUT_MS);

  try {
    const response = await fetch(`${baseUrl}/render-motion`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        project: options.project,
        userId: options.userId,
        bitrateMbps: options.bitrateMbps,
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      const errBody = await response.json().catch(() => ({})) as { error?: string; message?: string; details?: string[] };
      if (response.status === 422 || response.status === 400 || response.status === 403) {
        throw new MotionExportValidationError(
          errBody.error ?? 'REMOTE_MOTION_RENDER_REJECTED',
          errBody.message ?? `Remote Chromium renderer rejected project (${response.status}).`,
          response.status,
          errBody.details,
        );
      }
      throw new Error(errBody.message ?? errBody.error ?? `Remote Chromium renderer failed (${response.status}).`);
    }

    const mp4Bytes = Buffer.from(await response.arrayBuffer());
    if (mp4Bytes.length < 1024) {
      throw new Error('Remote Chromium renderer returned an empty MP4 file.');
    }
    await writeFile(options.outputPath, mp4Bytes);
  } finally {
    clearInterval(pollCancel);
    clearTimeout(timeout);
  }
}

/**
 * Renders a Motion Studio project using real headless Chromium (Canvas 2D + Three.js PBR WebGL +
 * deterministic `<video>` frame seeking) piping PNG frames directly into FFmpeg stdin (ZERO temp frame files!)
 * alongside the unified FFmpeg audio mixing graph (audioTracks + unmuted video-layer audio).
 */
export async function renderMotionProjectWithChromium(options: ChromiumMotionRenderOptions): Promise<void> {
  if (process.env.NODE_ENV === 'production' && (options.localReviewPreview || options.devRenderOriginUrl)) {
    throw new MotionExportValidationError(
      'LOCAL_REVIEW_PREVIEW_BLOCKED_IN_PRODUCTION',
      'Local review preview and custom dev render origins are forbidden in production server exports.',
      403,
    );
  }

  if (isRemoteChromiumWorkerConfigured() && !options.distDir && !options.devRenderOriginUrl) {
    await renderViaRemoteChromiumWorker(options);
    return;
  }

  const chromium = await loadPlaywrightChromium();
  const executablePath = await resolveChromiumExecutablePath();
  if (!chromium || !executablePath) {
    throw new MotionExportValidationError(
      'CHROMIUM_RENDERER_UNAVAILABLE',
      'Headless Chromium renderer is not available on this server.',
      503,
    );
  }

  const { project, userId, tempDir, outputPath, bitrateMbps, r2Configured, isCancelled, onSpawnChild, onProgress, onLoadResult } = options;
  const distDir = options.distDir ?? resolve(process.cwd(), 'dist');
  const hasLocalDist = existsSync(join(distDir, 'index.html'));
  const devRenderOriginUrl = options.devRenderOriginUrl?.trim();
  const externalAppUrl = process.env.APP_PUBLIC_URL?.trim();
  if (!devRenderOriginUrl && !hasLocalDist && !externalAppUrl) {
    throw new MotionExportValidationError(
      'MOTION_FRONTEND_BUILD_MISSING',
      'Built Motion Studio bundle (dist/index.html) is unavailable for Chromium rendering.',
      503,
    );
  }

  const fps = project.fps;
  const width = Math.max(320, Math.floor(project.width / 2) * 2);
  const height = Math.max(320, Math.floor(project.height / 2) * 2);
  const totalDurationMs = Math.max(500, getProjectDurationMs(project));
  const totalDurationSec = totalDurationMs / 1000;
  const totalFrames = Math.max(2, Math.ceil(totalDurationSec * fps));

  const exportStartMs = Date.now();
  const assetLoadStartMs = Date.now();
  // 1. Strictly resolve & download all R2/inline images, videos, and audio before launching Chromium
  const mediaBundle = await resolveMotionMediaBundle({
    project,
    userId,
    tempDir,
    r2Configured,
  });
  const assetLoadMs = Date.now() - assetLoadStartMs;

  if (isCancelled()) throw new Error('EXPORT_CANCELLED');

  const bridgeToken = randomBytes(18).toString('hex');
  const bridge = await startLocalRenderBridge(distDir, mediaBundle.mediaFilesById, bridgeToken);

  const mediaUrlMap: Record<string, string> = {};
  for (const [lookupKey, fileId] of mediaBundle.keyToFileId.entries()) {
    mediaUrlMap[lookupKey] = `${bridge.origin}/__motion_media__/${bridgeToken}/${fileId}`;
  }

  let browser: import('@playwright/test').Browser | undefined;
  let ffmpegChild: ChildProcess | undefined;
  const gpuConfig = resolveChromiumGpuLaunchConfig();
  let browserStartupMs = 0;
  let appInitMs = 0;
  let scenePrepMs = 0;
  let audioPrepMs = 0;
  let frameProductionMs = 0;
  let encodingAndMuxingMs = 0;

  try {
    const browserLaunchStartMs = Date.now();
    try {
      browser = await chromium.launch({
        executablePath,
        headless: true,
        args: gpuConfig.args,
      });
    } catch (launchError) {
      if (gpuConfig.gpuBackend === 'hardware-gpu') {
        const fallbackConfig = resolveChromiumGpuLaunchConfig({ ...process.env, CHROMIUM_GPU_BACKEND: 'swiftshader' });
        gpuConfig.gpuBackend = fallbackConfig.gpuBackend;
        gpuConfig.reason = `Hardware GPU launch failed (${launchError instanceof Error ? launchError.message : 'unknown'}); fell back to SwiftShader`;
        browser = await chromium.launch({
          executablePath,
          headless: true,
          args: fallbackConfig.args,
        });
      } else {
        throw launchError;
      }
    }
    browserStartupMs = Date.now() - browserLaunchStartMs;

    const appInitStartMs = Date.now();
    const context = await browser.newContext({
      viewport: { width, height },
      deviceScaleFactor: 1,
    });
    const page = await context.newPage();

    const pageErrors: string[] = [];
    page.on('pageerror', err => pageErrors.push(err.message));

    const renderPageUrl = devRenderOriginUrl
      ? `${devRenderOriginUrl.replace(/\/+$/, '')}/?view=motion-render`
      : hasLocalDist
        ? `${bridge.origin}/?view=motion-render`
        : `${externalAppUrl!.replace(/\/+$/, '')}/?view=motion-render`;

    await page.goto(renderPageUrl, { waitUntil: 'domcontentloaded', timeout: 45_000 });
    await page.waitForFunction(() => window.__MOTION_RENDER_READY__ === true, null, { timeout: 30_000 });
    appInitMs = Date.now() - appInitStartMs;

    const scenePrepStartMs = Date.now();
    const loadResult = await page.evaluate(
      async ({ proj, urls, reviewConfig }) => {
        if (reviewConfig) {
          if (!window.__MOTION_RENDER_LOAD_LOCAL_REVIEW_PREVIEW__) {
            throw new Error('Local review preview hook is unavailable in production builds.');
          }
          return await window.__MOTION_RENDER_LOAD_LOCAL_REVIEW_PREVIEW__(proj, urls, reviewConfig);
        }
        if (!window.__MOTION_RENDER_LOAD__) throw new Error('Headless Motion renderer loader unavailable.');
        return await window.__MOTION_RENDER_LOAD__(proj, urls);
      },
      { proj: project, urls: mediaUrlMap, reviewConfig: options.localReviewPreview ?? null },
    );
    scenePrepMs = Date.now() - scenePrepStartMs;

    onLoadResult?.(loadResult);
    assertChromiumRendererWebglAvailable(loadResult.webglAvailable);

    if (isCancelled()) throw new Error('EXPORT_CANCELLED');

    // 2. Spawn streaming FFmpeg encoder accepting raw PNG frames via stdin + mixed audio graph
    const audioPrepStartMs = Date.now();
    const ffmpeg = process.env.FFMPEG_PATH ?? 'ffmpeg';
    const safeBitrateMbps = Number.isFinite(bitrateMbps) && bitrateMbps > 0 ? bitrateMbps : 6;
    const maxRate = `${Math.round(safeBitrateMbps * 1.25)}M`;
    const bufSize = `${Math.round(safeBitrateMbps * 2)}M`;
    const { inputArgs: audioInputArgs, filterAndMapArgs } = buildMotionFfmpegAudioArgs({
      totalDurationSec,
      audioTrackInputs: mediaBundle.audioTrackInputs,
      videoAudioInputs: mediaBundle.videoAudioInputs,
    });
    audioPrepMs = Date.now() - audioPrepStartMs;
    const startedAtMs = Date.now();

    const renderFrameBuffer = async (frameIndex: number): Promise<Buffer> => {
      const timeMs = Math.min(totalDurationMs, (frameIndex / fps) * 1000);
      const frameBase64 = await page.evaluate(async t => {
        if (!window.__MOTION_RENDER_FRAME__) throw new Error('Headless Motion renderer frame hook unavailable.');
        return await window.__MOTION_RENDER_FRAME__(t, 'jpeg');
      }, timeMs);
      const frameBuf = Buffer.from(frameBase64, 'base64');
      if (frameBuf.length < 64) {
        throw new Error(`Chromium returned an invalid frame at index ${frameIndex}.`);
      }
      return frameBuf;
    };

    // Sniff frame 0 magic bytes (0xFF 0xD8 = JPEG, 0x89 0x50 = PNG) so FFmpeg's image2pipe vcodec always matches
    const firstFrameBuf = await renderFrameBuffer(0);
    const inputVideoCodec = firstFrameBuf[0] === 0xff && firstFrameBuf[1] === 0xd8 ? 'mjpeg' : 'png';

    const args: string[] = [
      '-hide_banner',
      '-loglevel', 'error',
      '-y',
      '-f', 'image2pipe',
      '-vcodec', inputVideoCodec,
      '-framerate', String(fps),
      '-i', 'pipe:0',
      ...audioInputArgs,
      ...filterAndMapArgs,
      '-t', totalDurationSec.toFixed(3),
      // Chromium screenshot frames decode as full-range RGB. Normalize explicitly to limited-range
      // yuv420p before H.264 encoding so FFmpeg versions do not emit legacy yuvj420p output.
      '-vf', `scale=${width}:${height}:flags=lanczos:in_range=pc:out_range=tv,format=yuv420p`,
      '-c:v', 'libx264',
      '-preset', 'veryfast',
      '-profile:v', 'high',
      '-level', '4.1',
      '-pix_fmt', 'yuv420p',
      '-r', String(fps),
      '-b:v', `${safeBitrateMbps}M`,
      '-maxrate', maxRate,
      '-bufsize', bufSize,
      '-c:a', 'aac',
      '-b:a', '192k',
      '-ar', '48000',
      '-ac', '2',
      '-movflags', '+faststart',
      outputPath,
    ];

    const child = spawn(ffmpeg, args, { stdio: ['pipe', 'ignore', 'pipe'] });
    ffmpegChild = child;
    onSpawnChild?.(child);

    let stderr = '';
    let ffmpegExited = false;
    child.stderr?.on('data', chunk => {
      stderr = (stderr + String(chunk)).slice(-6_000);
    });
    child.stdin?.on('error', () => {
      // Handled via exit promise below (prevents unhandled EPIPE crash)
    });

    const timeout = setTimeout(() => {
      child.kill('SIGKILL');
    }, MAX_SERVER_RENDER_TIMEOUT_MS);

    const ffmpegExitPromise = new Promise<void>((resolveExit, rejectExit) => {
      child.once('error', err => {
        ffmpegExited = true;
        clearTimeout(timeout);
        rejectExit(err);
      });
      child.once('close', code => {
        ffmpegExited = true;
        clearTimeout(timeout);
        if (isCancelled()) {
          rejectExit(new Error('EXPORT_CANCELLED'));
        } else if (code === 0) {
          resolveExit();
        } else {
          rejectExit(new Error(`MOTION_CHROMIUM_ENCODE_FAILED: ${stderr.slice(-1_200)}`));
        }
      });
    });

    const reportEvery = Math.max(1, Math.floor(fps / 3));

    for (let frameIndex = 0; frameIndex < totalFrames; frameIndex += 1) {
      if (isCancelled()) {
        child.stdin?.destroy();
        child.kill('SIGKILL');
        throw new Error('EXPORT_CANCELLED');
      }
      if (ffmpegExited) {
        break;
      }

      const frameStartMs = Date.now();
      const frameBuf = frameIndex === 0 ? firstFrameBuf : await renderFrameBuffer(frameIndex);
      frameProductionMs += Date.now() - frameStartMs;

      if (!child.stdin.write(frameBuf)) {
        await Promise.race([
          once(child.stdin, 'drain'),
          ffmpegExitPromise.catch(() => undefined),
        ]);
        if (ffmpegExited) {
          break;
        }
      }

      const completed = frameIndex + 1;
      if (frameIndex === 0 || completed % reportEvery === 0 || completed === totalFrames) {
        const elapsedSec = Math.max(0.05, (Date.now() - startedAtMs) / 1000);
        const fpsMeasured = completed / elapsedSec;
        const remainingFrames = totalFrames - completed;
        const etaSeconds = completed >= 4 && fpsMeasured > 0 ? Math.ceil(remainingFrames / fpsMeasured) : null;
        const pct = Math.min(96, Math.round((completed / totalFrames) * 96));
        onProgress?.({
          stage: 'rendering',
          framesCompleted: completed,
          totalFrames,
          percent: pct,
          fpsMeasured: Math.round(fpsMeasured * 10) / 10,
          etaSeconds,
        });
      }
    }

    onProgress?.({
      stage: 'encoding',
      framesCompleted: totalFrames,
      totalFrames,
      percent: 98,
      fpsMeasured: null,
      etaSeconds: 1,
    });

    const encodeFinalizeStartMs = Date.now();
    child.stdin.end();
    await ffmpegExitPromise;
    encodingAndMuxingMs = Date.now() - encodeFinalizeStartMs;

    const totalExportMs = Date.now() - exportStartMs;
    const measuredRenderFps = frameProductionMs > 0
      ? Number(((totalFrames / frameProductionMs) * 1000).toFixed(2))
      : 0;
    options.onMetrics?.({
      gpuBackend: gpuConfig.gpuBackend,
      gpuDetectionReason: gpuConfig.reason,
      browserStartupMs,
      appInitMs,
      assetLoadMs,
      scenePrepMs,
      frameProductionMs,
      audioPrepMs,
      encodingAndMuxingMs,
      totalExportMs,
      totalFrames,
      measuredRenderFps,
    });

    if (pageErrors.length > 0) {
      // Log non-fatal page errors only if render succeeded; fatal ones already threw from evaluate()
      console.warn('Motion Chromium page warnings:', pageErrors.slice(0, 3).join('; '));
    }

    await page.evaluate(() => window.__MOTION_RENDER_DISPOSE__?.()).catch(() => undefined);
  } catch (error) {
    if (ffmpegChild && !ffmpegChild.killed) {
      ffmpegChild.stdin?.destroy();
      ffmpegChild.kill('SIGKILL');
    }
    throw error;
  } finally {
    onSpawnChild?.(null);
    await browser?.close().catch(() => undefined);
    await bridge.close().catch(() => undefined);
  }
}
