import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import test from 'node:test';
import { createBlankMotionProject } from '../src/lib/motion/motionTemplates';
import { createDefaultShadow, type MotionProject } from '../src/lib/motion/motionTypes';
import { validateExportedMp4 } from './exportJobs';
import { buildAtempoFilters } from './motionAudioGraph';
import { assertChromiumRendererWebglAvailable, isMotionChromiumAvailable, resolveChromiumExecutablePath } from './motionChromiumRenderer';
import {
  assessMotionProjectLimits,
  detectFeaturesRequiringChromium,
  detectUnresolvableBlobAssets,
  MotionExportValidationError,
} from './motionLimits';
import { renderMotionProjectOnServer } from './motionServerRenderer';

function runFfmpeg(args: string[]): Promise<void> {
  return new Promise((resolvePromise, reject) => {
    const child = spawn(process.env.FFMPEG_PATH ?? 'ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...args], {
      stdio: ['ignore', 'ignore', 'pipe'],
    });
    let stderr = '';
    child.stderr?.on('data', chunk => { stderr += String(chunk); });
    child.once('error', reject);
    child.once('close', code => code === 0 ? resolvePromise() : reject(new Error(`ffmpeg failed (${code}): ${stderr}`)));
  });
}

async function decodeToRawRgb24(inputPath: string, width: number, height: number, seekSec?: number): Promise<Buffer> {
  const args: string[] = [];
  if (typeof seekSec === 'number') args.push('-ss', seekSec.toFixed(3));
  args.push('-i', inputPath, '-vframes', '1', '-vf', `scale=${width}:${height}`, '-f', 'rawvideo', '-pix_fmt', 'rgb24', 'pipe:1');
  return await new Promise<Buffer>((resolveBuf, reject) => {
    const child = spawn(process.env.FFMPEG_PATH ?? 'ffmpeg', ['-hide_banner', '-loglevel', 'error', ...args], {
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    const chunks: Buffer[] = [];
    let stderr = '';
    child.stdout?.on('data', chunk => chunks.push(Buffer.from(chunk)));
    child.stderr?.on('data', chunk => { stderr += String(chunk); });
    child.once('error', reject);
    child.once('close', code => {
      if (code === 0) resolveBuf(Buffer.concat(chunks));
      else reject(new Error(`raw decode failed (${code}): ${stderr}`));
    });
  });
}

function computeMeanAbsolutePixelError(a: Buffer, b: Buffer): number {
  const len = Math.min(a.length, b.length);
  assert.ok(len > 0, 'Decoded RGB frame buffers must be non-empty');
  let sum = 0;
  for (let i = 0; i < len; i += 1) {
    sum += Math.abs(a[i] - b[i]);
  }
  return sum / len;
}

async function generateSyntheticAssets(dir: string): Promise<{
  videoDataUrl: string;
  imageDataUrl: string;
  wavDataUrl: string;
}> {
  const videoPath = join(dir, 'clip.mp4');
  const imagePath = join(dir, 'checker.png');
  const wavPath = join(dir, 'chime.wav');

  // 1.2s moving color test-card video + audible 440 Hz tone
  await runFfmpeg([
    '-f', 'lavfi', '-i', 'testsrc2=size=320x180:rate=24:duration=1.2',
    '-f', 'lavfi', '-i', 'sine=frequency=440:sample_rate=48000:duration=1.2',
    '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-preset', 'ultrafast',
    '-c:a', 'aac', '-b:a', '128k',
    '-movflags', '+faststart',
    videoPath,
  ]);

  // Bright distinctive PNG image
  await runFfmpeg([
    '-f', 'lavfi', '-i', 'smptebars=size=200x140:duration=0.1',
    '-vframes', '1',
    imagePath,
  ]);

  // Short 0.35s 660 Hz WAV tone (will be looped across the full 1.0s timeline)
  await runFfmpeg([
    '-f', 'lavfi', '-i', 'sine=frequency=660:sample_rate=48000:duration=0.35',
    '-c:a', 'pcm_s16le',
    wavPath,
  ]);

  const [videoBuf, imageBuf, wavBuf] = await Promise.all([
    readFile(videoPath),
    readFile(imagePath),
    readFile(wavPath),
  ]);

  return {
    videoDataUrl: `data:video/mp4;base64,${videoBuf.toString('base64')}`,
    imageDataUrl: `data:image/png;base64,${imageBuf.toString('base64')}`,
    wavDataUrl: `data:audio/wav;base64,${wavBuf.toString('base64')}`,
  };
}

function buildMixedMediaProject(assets: {
  videoDataUrl: string;
  imageDataUrl: string;
  wavDataUrl: string;
}): MotionProject {
  const project = createBlankMotionProject('motion-fidelity-test');
  project.width = 640;
  project.height = 360;
  project.fps = 24;
  project.scenes[0].durationMs = 1000;
  project.scenes[0].background = { kind: 'gradient', color: '#10243e', secondaryColor: '#070b14', grain: 0 };

  const baseLayer = project.scenes[0].layers[0];
  baseLayer.x = 320;
  baseLayer.y = 54;
  baseLayer.width = 560;
  baseLayer.height = 68;
  baseLayer.endMs = 1000;
  baseLayer.textConfig = {
    ...(baseLayer.textConfig!),
    content: 'CHROMIUM FIDELITY CHECK',
    fontSize: 28,
  };

  project.scenes[0].layers.push(
    // 1. Real Three.js PBR 3D object
    {
      ...baseLayer,
      id: 'layer-3d-wafer',
      name: '3D Triangular Prism',
      kind: 'object-3d',
      x: 135,
      y: 220,
      width: 220,
      height: 200,
      zIndex: 2,
      startMs: 0,
      endMs: 1000,
      color: '#38bdf8',
      textConfig: undefined,
      threeConfig: {
        primitive: 'prism',
        spinSpeed: 1.4,
        lightingPreset: 'studio',
        accentColor: '#f97316',
        metalness: 0.72,
        roughness: 0.24,
      },
      tracks: [],
    },
    // 2. Real Three.js regional terrain map; exercise browser/export texture parity outside Taiwan.
    {
      ...baseLayer,
      id: 'layer-3d-west-africa',
      name: 'West Africa Terrain',
      kind: 'map-3d',
      x: 480,
      y: 205,
      width: 220,
      height: 170,
      zIndex: 3,
      startMs: 0,
      endMs: 1000,
      textConfig: undefined,
      mapConfig: {
        region: 'west-africa',
        style: 'satellite-relief',
        highlightCountries: [],
        pins: [],
        routes: [],
      },
      tracks: [],
    },
    // 3. Real video clip with trim, playbackRate, looping, and unmuted audio
    {
      ...baseLayer,
      id: 'layer-video-clip',
      name: 'Test Card Clip',
      kind: 'video',
      x: 345,
      y: 220,
      width: 190,
      height: 150,
      zIndex: 3,
      startMs: 0,
      endMs: 1000,
      textConfig: undefined,
      mediaConfig: {
        src: assets.videoDataUrl,
        fit: 'cover',
        trimStartMs: 150,
        playbackRate: 1.5,
        muted: false,
        volume: 0.65,
        loop: true,
      },
      tracks: [],
    },
    // 4. Real uploaded image with cutout border and drop shadow
    {
      ...baseLayer,
      id: 'layer-photo',
      name: 'SMPTE Photo',
      kind: 'image',
      x: 540,
      y: 220,
      width: 150,
      height: 120,
      zIndex: 4,
      startMs: 0,
      endMs: 1000,
      shadow: { ...createDefaultShadow(), enabled: true, blur: 14, offsetY: 6 },
      textConfig: undefined,
      mediaConfig: {
        src: assets.imageDataUrl,
        fit: 'cover',
        cutoutBorder: true,
      },
      tracks: [],
    },
  );

  // 5. Looping WAV audio track
  project.audioTracks = [
    {
      id: 'aud-loop',
      name: 'Looping Chime',
      src: assets.wavDataUrl,
      startMs: 0,
      durationMs: 1000,
      trimStartMs: 0,
      volume: 0.75,
      fadeInMs: 60,
      fadeOutMs: 60,
      muted: false,
      loop: true,
      role: 'music',
    },
  ];

  return project;
}

test('Chromium MP4 export returns an explicit 503 when the renderer cannot initialize WebGL', () => {
  assert.doesNotThrow(() => assertChromiumRendererWebglAvailable(true));
  assert.throws(
    () => assertChromiumRendererWebglAvailable(false),
    (error: unknown) =>
      error instanceof MotionExportValidationError &&
      error.code === 'WEBGL_UNAVAILABLE_ON_RENDERER' &&
      error.status === 503,
  );
});

test('Phase 4: Chromium server renderer produces pixel-accurate MP4 matching browser preview (Three.js 3D + video clip + image + mixed audio)', async () => {
  const available = await isMotionChromiumAvailable();
  assert.equal(available, true, 'Headless Chromium + built dist/index.html must be available for fidelity verification');

  const workDir = await mkdtemp(join(tmpdir(), 'motion-fidelity-'));
  try {
    const assets = await generateSyntheticAssets(workDir);
    const project = buildMixedMediaProject(assets);
    const outputPath = join(workDir, 'exported.mp4');

    const progressUpdates: number[] = [];
    await renderMotionProjectOnServer({
      project,
      userId: 'fidelity-user',
      tempDir: join(workDir, 'job-tmp'),
      outputPath,
      bitrateMbps: 12,
      r2Configured: false,
      isCancelled: () => false,
      onProgress: p => progressUpdates.push(p.percent),
    });

    // 1. Validate container, codecs, resolution, FPS, motion, and REAL non-silent audio
    const validation = await validateExportedMp4(outputPath, {
      expectNonSilentAudio: true,
    });
    assert.ok(validation.durationSec >= 0.85, `Expected duration >= 0.85s, got ${validation.durationSec}`);
    assert.equal(validation.videoCodec, 'h264');
    assert.equal(validation.audioCodec, 'aac');
    assert.equal(validation.pixelFormat, 'yuv420p');
    assert.equal(validation.width, 640);
    assert.equal(validation.height, 360);
    assert.equal(validation.motionDetected, true, 'Exported MP4 must show real frame-to-frame motion');
    assert.ok(
      typeof validation.audioMaxVolumeDb === 'number' && validation.audioMaxVolumeDb > -25,
      `Expected audible mixed audio (> -25 dB), got ${String(validation.audioMaxVolumeDb)} dB`,
    );
    assert.ok(progressUpdates.length >= 2, 'Progress callback should report live frame rendering updates');

    // 2. Verify ZERO temporary PNG/SVG frame files were left on disk
    const jobTmpEntries = await readdir(join(workDir, 'job-tmp')).catch(() => []);
    assert.ok(!jobTmpEntries.includes('svg-frames'), 'Streaming renderer must not create svg-frames directory');

    // 3. Compare direct browser preview PNG at t=250ms & t=750ms against decoded MP4 frames!
    const { chromium } = await import('@playwright/test');
    const execPath = await resolveChromiumExecutablePath();
    assert.ok(execPath, 'Chromium executable must resolve');

    const browser = await chromium.launch({
      executablePath: execPath,
      headless: true,
      args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-webgl', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
    });

    // Spin up tiny static server for dist/ to render the exact browser reference frames
    const http = await import('node:http');
    const fs = await import('node:fs');
    const distRoot = resolve(process.cwd(), 'dist');
    const server = http.createServer((req, res) => {
      const urlPath = new URL(req.url ?? '/', 'http://127.0.0.1').pathname;
      const file = urlPath === '/' ? join(distRoot, 'index.html') : join(distRoot, urlPath.replace(/^\/+/, ''));
      const target = fs.existsSync(file) && !fs.statSync(file).isDirectory() ? file : join(distRoot, 'index.html');
      const mime = target.endsWith('.js') ? 'application/javascript' : target.endsWith('.css') ? 'text/css' : 'text/html';
      res.writeHead(200, { 'Content-Type': mime });
      fs.createReadStream(target).pipe(res);
    });
    await new Promise<void>(r => server.listen(0, '127.0.0.1', () => r()));
    const port = (server.address() as { port: number }).port;

    try {
      const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
      await page.goto(`http://127.0.0.1:${port}/?view=motion-render`, { waitUntil: 'domcontentloaded' });
      await page.waitForFunction(() => (window as unknown as { __MOTION_RENDER_READY__?: boolean }).__MOTION_RENDER_READY__ === true);
      await page.evaluate(async proj => {
        await (window as unknown as { __MOTION_RENDER_LOAD__: (p: MotionProject, m: Record<string, string>) => Promise<unknown> }).__MOTION_RENDER_LOAD__(proj, {});
      }, project);

      for (const sampleMs of [250, 750]) {
        const refBase64 = await page.evaluate(async t => {
          return await (window as unknown as { __MOTION_RENDER_FRAME__: (ms: number) => Promise<string> }).__MOTION_RENDER_FRAME__(t);
        }, sampleMs);
        const refPngPath = join(workDir, `ref_${sampleMs}.png`);
        await writeFile(refPngPath, Buffer.from(refBase64, 'base64'));

        const refRgb = await decodeToRawRgb24(refPngPath, 640, 360);
        const mp4Rgb = await decodeToRawRgb24(outputPath, 640, 360, sampleMs / 1000);
        const mae = computeMeanAbsolutePixelError(refRgb, mp4Rgb);
        assert.ok(
          mae < 18,
          `Browser preview vs exported MP4 MAE at t=${sampleMs}ms was ${mae.toFixed(2)} (expected < 18.0)`,
        );
      }
    } finally {
      await browser.close();
      await new Promise<void>(r => server.close(() => r()));
    }
  } finally {
    await rm(workDir, { recursive: true, force: true });
  }
});

test('Phase 4: Disabling Chromium explicitly rejects 3D/video projects with 422 instead of silently downgrading', async () => {
  const workDir = await mkdtemp(join(tmpdir(), 'motion-reject-'));
  const prevDisable = process.env.DISABLE_CHROMIUM_RENDERER;
  process.env.DISABLE_CHROMIUM_RENDERER = 'true';
  try {
    const assets = await generateSyntheticAssets(workDir);
    const project = buildMixedMediaProject(assets);

    await assert.rejects(
      () =>
        renderMotionProjectOnServer({
          project,
          userId: 'reject-user',
          tempDir: join(workDir, 'tmp'),
          outputPath: join(workDir, 'out.mp4'),
          bitrateMbps: 12,
          r2Configured: false,
          isCancelled: () => false,
        }),
      (err: unknown) => {
        assert.ok(err instanceof MotionExportValidationError, 'Expected MotionExportValidationError');
        assert.equal(err.code, 'UNSUPPORTED_SERVER_RENDER_FEATURES');
        assert.equal(err.status, 422);
        assert.ok((err.details?.length ?? 0) >= 2, 'Should list unsupported 3D/video/shadow reasons');
        return true;
      },
    );
  } finally {
    if (prevDisable === undefined) delete process.env.DISABLE_CHROMIUM_RENDERER;
    else process.env.DISABLE_CHROMIUM_RENDERER = prevDisable;
    await rm(workDir, { recursive: true, force: true });
  }
});

test('Phase 2: Chromium-disabled server rejects procedural illustration layers instead of emitting SVG placeholders', async () => {
  const workDir = await mkdtemp(join(tmpdir(), 'motion-illustration-reject-'));
  const prevDisable = process.env.DISABLE_CHROMIUM_RENDERER;
  process.env.DISABLE_CHROMIUM_RENDERER = 'true';
  try {
    const project = createBlankMotionProject('motion-illustration-reject');
    const illustration = project.scenes[0].layers[0];
    illustration.kind = 'illustration';
    illustration.name = 'Procedural medical illustration';

    const reasons = detectFeaturesRequiringChromium(project);
    assert.ok(
      reasons.some(reason => reason.includes('Native visual primitive') && reason.includes('(illustration)')),
      'Procedural illustration must be classified as Chromium-required',
    );

    await assert.rejects(
      () => renderMotionProjectOnServer({
        project,
        userId: 'illustration-reject-user',
        tempDir: join(workDir, 'tmp'),
        outputPath: join(workDir, 'out.mp4'),
        bitrateMbps: 8,
        r2Configured: false,
        isCancelled: () => false,
      }),
      (err: unknown) => {
        assert.ok(err instanceof MotionExportValidationError);
        assert.equal(err.code, 'UNSUPPORTED_SERVER_RENDER_FEATURES');
        assert.equal(err.status, 422);
        assert.ok(err.details?.some(reason => reason.includes('(illustration)')));
        return true;
      },
    );
  } finally {
    if (prevDisable === undefined) delete process.env.DISABLE_CHROMIUM_RENDERER;
    else process.env.DISABLE_CHROMIUM_RENDERER = prevDisable;
    await rm(workDir, { recursive: true, force: true });
  }
});

test('Phase 4: Pure-2D SVG fallback streams frames via svg_pipe without temp files and mixes looping WAV audio', async () => {
  const workDir = await mkdtemp(join(tmpdir(), 'motion-svg-pipe-'));
  const prevDisable = process.env.DISABLE_CHROMIUM_RENDERER;
  process.env.DISABLE_CHROMIUM_RENDERER = 'true';
  try {
    const wavPath = join(workDir, 'beep.wav');
    await runFfmpeg(['-f', 'lavfi', '-i', 'sine=frequency=520:sample_rate=48000:duration=0.3', '-c:a', 'pcm_s16le', wavPath]);
    const wavDataUrl = `data:audio/wav;base64,${(await readFile(wavPath)).toString('base64')}`;

    const project = createBlankMotionProject('motion-svg-2d');
    project.width = 640;
    project.height = 360;
    project.fps = 24;
    project.scenes[0].durationMs = 1000;
    project.scenes[0].layers[0].endMs = 1000;
    project.scenes[0].layers[0].tracks = [
      {
        id: 't-x',
        property: 'x',
        keyframes: [
          { id: 'k1', timeMs: 0, value: 180, easing: 'linear' },
          { id: 'k2', timeMs: 1000, value: 480, easing: 'linear' },
        ],
      },
    ];
    project.audioTracks = [
      {
        id: 'aud-1',
        name: 'Loop Beep',
        src: wavDataUrl,
        startMs: 0,
        durationMs: 1000,
        trimStartMs: 0,
        volume: 0.9,
        muted: false,
        loop: true,
        role: 'music',
      },
    ];

    const outputPath = join(workDir, 'out-2d.mp4');
    await renderMotionProjectOnServer({
      project,
      userId: 'svg-user',
      tempDir: join(workDir, 'tmp'),
      outputPath,
      bitrateMbps: 8,
      r2Configured: false,
      isCancelled: () => false,
    });

    const validation = await validateExportedMp4(outputPath, { expectNonSilentAudio: true });
    assert.equal(validation.videoCodec, 'h264');
    assert.equal(validation.audioCodec, 'aac');
    assert.equal(validation.motionDetected, true);
    assert.ok(typeof validation.audioMaxVolumeDb === 'number' && validation.audioMaxVolumeDb > -25);

    const tmpEntries = await readdir(join(workDir, 'tmp')).catch(() => []);
    assert.ok(!tmpEntries.includes('svg-frames') && !tmpEntries.includes('svg-batch'), 'No temporary SVG directories should remain on disk');
  } finally {
    if (prevDisable === undefined) delete process.env.DISABLE_CHROMIUM_RENDERER;
    else process.env.DISABLE_CHROMIUM_RENDERER = prevDisable;
    await rm(workDir, { recursive: true, force: true });
  }
});

test('Phase 5: Limits, unsynced blob detection, silent-audio rejection, and atempo chaining enforce hard safety bounds', async () => {
  // 1. Duration > 300s rejected
  const longProj = createBlankMotionProject('too-long');
  longProj.scenes[0].durationMs = 310_000;
  assert.throws(() => assessMotionProjectLimits(longProj), (err: unknown) => {
    assert.ok(err instanceof MotionExportValidationError);
    assert.equal(err.code, 'MOTION_DURATION_EXCEEDS_LIMIT');
    return true;
  });

  // 2. Frame count > 9000 rejected (200s @ 60fps = 12000 frames)
  const highFrames = createBlankMotionProject('too-many-frames');
  highFrames.fps = 60;
  highFrames.scenes[0].durationMs = 200_000;
  assert.throws(() => assessMotionProjectLimits(highFrames), (err: unknown) => {
    assert.ok(err instanceof MotionExportValidationError);
    assert.equal(err.code, 'MOTION_FRAME_COUNT_EXCEEDS_LIMIT');
    return true;
  });

  // 3. Unsynced blob: URLs detected across image, video, and audio
  const blobProj = createBlankMotionProject('blob-only');
  blobProj.scenes[0].layers.push({
    ...blobProj.scenes[0].layers[0],
    id: 'l-vid',
    kind: 'video',
    name: 'Local Video',
    mediaConfig: { src: 'blob:http://localhost:3000/123', fit: 'cover' },
  });
  blobProj.audioTracks.push({
    id: 'a-blob',
    name: 'Local VO',
    src: 'blob:http://localhost:3000/456',
    startMs: 0,
    durationMs: 2000,
    volume: 1,
    muted: false,
  });
  const blobIssues = detectUnresolvableBlobAssets(blobProj);
  assert.equal(blobIssues.length, 2);

  // 4. atempo chaining for extreme playback rates
  assert.deepEqual(buildAtempoFilters(1.0), []);
  assert.deepEqual(buildAtempoFilters(0.25), ['atempo=0.5', 'atempo=0.5000']);
  assert.deepEqual(buildAtempoFilters(4.0), ['atempo=2.0', 'atempo=2.0000']);

  // 5. validateExportedMp4({ expectNonSilentAudio: true }) rejects a silent MP4
  const dir = await mkdtemp(join(tmpdir(), 'silent-check-'));
  try {
    const silentMp4 = join(dir, 'silent.mp4');
    await runFfmpeg([
      '-f', 'lavfi', '-i', 'testsrc2=size=320x180:rate=24:duration=1',
      '-f', 'lavfi', '-i', 'anullsrc=r=48000:cl=stereo:d=1',
      '-t', '1',
      '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-preset', 'ultrafast',
      '-c:a', 'aac', '-b:a', '128k',
      silentMp4,
    ]);
    await assert.rejects(
      () => validateExportedMp4(silentMp4, { expectNonSilentAudio: true }),
      /output audio is silent/i,
    );
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
