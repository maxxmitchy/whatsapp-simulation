import { mkdir, writeFile } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import { join, resolve } from 'node:path';
import { expect, test } from '@playwright/test';
import type { MotionGoldenVideoFixture } from '../src/lib/motion/motionGoldenVideoFixtures';
import type { MotionProject } from '../src/lib/motion/motionTypes';

function run(command: string, args: string[]): Promise<{ stdout: string; stderr: string }> {
  return new Promise((resolveRun, reject) => {
    const child = spawn(command, args, { stdio: ['ignore', 'pipe', 'pipe'] });
    let stdout = '';
    let stderr = '';
    child.stdout.setEncoding('utf8');
    child.stderr.setEncoding('utf8');
    child.stdout.on('data', chunk => { stdout += chunk; });
    child.stderr.on('data', chunk => { stderr += chunk; });
    child.once('error', reject);
    child.once('close', code => code === 0
      ? resolveRun({ stdout, stderr })
      : reject(new Error(`${command} exited ${code}: ${stderr.slice(-4000)}`)));
  });
}


function runBinary(command: string, args: string[]): Promise<Buffer> {
  return new Promise((resolveBinary, reject) => {
    const child = spawn(command, args, { stdio: ['ignore', 'pipe', 'pipe'] });
    const stdout: Buffer[] = [];
    let stderr = '';
    child.stdout.on('data', chunk => stdout.push(Buffer.from(chunk)));
    child.stderr.setEncoding('utf8');
    child.stderr.on('data', chunk => { stderr += chunk; });
    child.once('error', reject);
    child.once('close', code => code === 0
      ? resolveBinary(Buffer.concat(stdout))
      : reject(new Error(`${command} exited ${code}: ${stderr.slice(-4000)}`)));
  });
}

async function extractFrame(videoPath: string, timeMs: number, outputPath: string, colorRange?: string): Promise<void> {
  const preserveFullRange = colorRange === 'pc' ? ['-vf', 'scale=in_range=pc:out_range=pc'] : [];
  const png = await runBinary('ffmpeg', [
    '-hide_banner', '-loglevel', 'error',
    '-i', videoPath,
    '-ss', (timeMs / 1000).toFixed(6),
    ...preserveFullRange,
    '-frames:v', '1',
    '-f', 'image2pipe', '-vcodec', 'png', 'pipe:1',
  ]);
  if (png.length < 100) throw new Error(`Could not decode a frame at ${timeMs}ms from ${videoPath}`);
  await writeFile(outputPath, png);
}

async function compareImageSsim(referencePath: string, candidatePath: string): Promise<number> {
  const { stderr } = await run('ffmpeg', [
    '-hide_banner',
    '-i', referencePath,
    '-i', candidatePath,
    '-lavfi', 'ssim',
    '-f', 'null', '-',
  ]);
  const match = stderr.match(/All:([0-9.]+)/);
  if (!match) throw new Error('FFmpeg did not return a still-frame SSIM result.');
  return Number(match[1]);
}

async function probeVideo(path: string) {
  const { stdout } = await run('ffprobe', [
    '-v', 'error',
    '-show_entries', 'stream=codec_name,codec_type,width,height,pix_fmt,color_range,duration,start_time:format=duration',
    '-of', 'json',
    path,
  ]);
  const parsed = JSON.parse(stdout) as {
    streams?: Array<{ codec_name?: string; codec_type?: string; width?: number; height?: number; pix_fmt?: string; color_range?: string; duration?: string; start_time?: string }>;
    format?: { duration?: string };
  };
  const video = parsed.streams?.find(stream => stream.codec_type === 'video');
  const audio = parsed.streams?.find(stream => stream.codec_type === 'audio');
  if (!video?.width || !video.height) throw new Error(`No video stream found in ${path}`);
  return {
    codec: video.codec_name,
    width: video.width,
    height: video.height,
    durationSec: Number(parsed.format?.duration),
    pixelFormat: video.pix_fmt,
    colorRange: video.color_range,
    audioCodec: audio?.codec_name ?? null,
    audioDurationSec: audio?.duration ? Number(audio.duration) : null,
    audioStartTimeSec: audio?.start_time ? Number(audio.start_time) : null,
  };
}

test('Motion golden fixtures preserve preview, browser WebM and server MP4 export parity with visible first frames and synchronized audio @motion-export-parity', async ({ page, request }) => {
  test.skip(process.env.PLAYWRIGHT_FIREBASE_EMULATOR !== 'true', 'Requires the Firebase Auth and Firestore emulators.');
  test.skip(
    process.env.R2_S3_ENDPOINT === 'https://test-account.r2.cloudflarestorage.com',
    'The full E2E suite uses a placeholder R2 endpoint; blocking parity runs separately against local export storage.',
  );
  test.setTimeout(600_000);

  await page.goto('/');
  await page.getByRole('button', { name: /My workspace/ }).click();
  await page.getByRole('button', { name: 'New here? Create an account' }).click();
  const email = `motion-parity-${Date.now()}@example.com`;
  await page.locator('.auth-modal input[type="email"]').fill(email);
  await page.locator('.auth-modal input[type="password"]').fill('MotionParityTest123!');
  await page.getByRole('button', { name: 'Create account', exact: true }).click();
  await expect(page.locator('.save-state')).toHaveAttribute('data-cloud-ready', 'true', { timeout: 30_000 });

  const session = await page.evaluate(() => {
    const value = JSON.parse(sessionStorage.getItem('conversation-studio.firebase-session.v1') || 'null');
    if (!value?.idToken || !value?.uid) throw new Error('Firebase emulator session was not stored.');
    return { idToken: value.idToken as string, uid: value.uid as string };
  });
  const outputDir = resolve('test-results/motion-export-parity');
  await mkdir(outputDir, { recursive: true });

  const fixtureFilter = process.env.MOTION_EXPORT_PARITY_FIXTURE?.trim() || null;
  const fixtures = await page.evaluate(async (fixtureFilter) => {
    const importAppModule = (path: string) => import(/* @vite-ignore */ path);
    const [{ MOTION_GOLDEN_VIDEO_FIXTURES, createMotionGoldenVideoProject, getGoldenVideoFrameTime }, { renderMotionFrameToCanvas }, { recordMotionProjectToWebm }, { MotionThreeRenderer }] = await Promise.all([
      importAppModule('/src/lib/motion/motionGoldenVideoFixtures.ts'),
      importAppModule('/src/lib/motion/motionCanvasEngine.ts'),
      importAppModule('/src/lib/motion/motionVideoExporter.ts'),
      importAppModule('/src/lib/motion/motionThreeRenderer.ts'),
    ]);
    const results: Array<{ fixture: MotionGoldenVideoFixture; project: MotionProject; webmBase64: string; previewFrames: Array<{ timeMs: number; base64: string }> }> = [];
    const selectedFixtures = fixtureFilter
      ? MOTION_GOLDEN_VIDEO_FIXTURES.filter(fixture => fixture.id === fixtureFilter)
      : MOTION_GOLDEN_VIDEO_FIXTURES;
    if (fixtureFilter && selectedFixtures.length === 0) throw new Error(`Unknown MOTION_EXPORT_PARITY_FIXTURE: ${fixtureFilter}`);

    for (const fixture of selectedFixtures) {
      const project = createMotionGoldenVideoProject(fixture);
      const canvas = document.createElement('canvas');
      canvas.width = fixture.width;
      canvas.height = fixture.height;
      const context = canvas.getContext('2d');
      if (!context) throw new Error('Could not create preview canvas for golden export parity.');
      const previewFrames = [];
      const needsThree = project.scenes.some(scene => scene.layers.some(layer =>
        layer.visible && (layer.kind === 'map-3d' || layer.kind === 'object-3d'),
      ));
      const previewThreeRenderer = needsThree ? new MotionThreeRenderer({ qualityProfile: 'production' }) : null;
      try {
        if (needsThree && !previewThreeRenderer?.isAvailable()) {
          throw new Error(`Three.js preview renderer unavailable for ${fixture.id}`);
        }
        for (const requestedTimeMs of fixture.sampleTimeMs) {
          const timeMs = getGoldenVideoFrameTime(fixture, requestedTimeMs);
          renderMotionFrameToCanvas(context, project, timeMs, {
            threeRenderer: previewThreeRenderer,
            showSelectionOverlay: false,
          });
          if (fixture.action === 'product-turntable' && requestedTimeMs === 0) {
            const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
            let brightProductPixels = 0;
            for (let i = 0; i < pixels.length; i += 4) {
              if (pixels[i] > 155 && pixels[i + 1] > 155 && pixels[i + 2] > 155) brightProductPixels += 1;
            }
            if (brightProductPixels < 500) throw new Error(`Product turntable must be visible on its opening frame (${fixture.id}); found ${brightProductPixels} bright pixels.`);
          }
          previewFrames.push({ timeMs, base64: canvas.toDataURL('image/png').split(',')[1] });
        }
      } finally {
        previewThreeRenderer?.dispose();
      }
      const webm = await recordMotionProjectToWebm(project, { bitrateMbps: 12 });
      const bytes = new Uint8Array(await webm.blob.arrayBuffer());
      let binary = '';
      for (let offset = 0; offset < bytes.length; offset += 0x8000) {
        binary += String.fromCharCode(...bytes.subarray(offset, offset + 0x8000));
      }
      results.push({
        fixture,
        project,
        webmBase64: btoa(binary),
        previewFrames,
      });
    }
    return results;
  }, fixtureFilter);

  for (const result of fixtures) {
    const fixture = result.fixture;
    const webmPath = join(outputDir, `${fixture.id}.webm`);
    const mp4Path = join(outputDir, `${fixture.id}-server.mp4`);
    for (const frame of result.previewFrames) {
      await writeFile(join(outputDir, `${fixture.id}-preview-${frame.timeMs}ms.png`), Buffer.from(frame.base64, 'base64'));
    }
    await writeFile(webmPath, Buffer.from(result.webmBase64, 'base64'));

    const createResponse = await request.post('/api/export-jobs/motion', {
      headers: { Authorization: `Bearer ${session.idToken}` },
      data: { project: result.project, bitrateMbps: 12, idempotencyKey: `parity-${fixture.id}-${session.uid}` },
      timeout: 30_000,
    });
    expect(createResponse.status(), await createResponse.text()).toBe(202);
    const created = await createResponse.json() as { job?: { jobId?: string; id?: string } };
    const jobId = created.job?.jobId ?? created.job?.id;
    expect(jobId, 'Server export response must contain a job ID').toBeTruthy();

    let job: { status?: string; exportId?: string; errorMessage?: string } | null = null;
    const deadline = Date.now() + 240_000;
    while (Date.now() < deadline) {
      const statusResponse = await request.get(`/api/export-jobs/${jobId}`, {
        headers: { Authorization: `Bearer ${session.idToken}` },
        timeout: 20_000,
      });
      expect(statusResponse.ok(), await statusResponse.text()).toBe(true);
      const body = await statusResponse.json() as { job?: typeof job };
      job = body.job ?? null;
      if (job?.status === 'completed' || job?.status === 'failed' || job?.status === 'cancelled') break;
      await new Promise(resolve => setTimeout(resolve, 1000));
    }
    expect(job?.status, job?.errorMessage ?? 'Server MP4 render did not finish before the timeout.').toBe('completed');
    expect(job?.exportId).toBeTruthy();

    const download = await request.get(`/api/exports/${job!.exportId}/file`, {
      headers: { Authorization: `Bearer ${session.idToken}` },
      timeout: 60_000,
    });
    expect(download.ok(), await download.text()).toBe(true);
    await writeFile(mp4Path, await download.body());

    const [webmInfo, mp4Info] = await Promise.all([probeVideo(webmPath), probeVideo(mp4Path)]);
    expect(webmInfo.width).toBe(fixture.width);
    expect(webmInfo.height).toBe(fixture.height);
    expect(mp4Info.width).toBe(fixture.width);
    expect(mp4Info.height).toBe(fixture.height);
    expect(mp4Info.pixelFormat).toBe('yuv420p');
    expect(webmInfo.durationSec).toBeGreaterThanOrEqual(fixture.durationMs / 1000 - 0.2);
    expect(mp4Info.durationSec).toBeGreaterThanOrEqual(fixture.durationMs / 1000 - 0.2);
    if (fixture.action === 'product-turntable') {
      expect(['opus', 'vorbis']).toContain(webmInfo.audioCodec);
      expect(mp4Info.audioCodec).toBe('aac');
      expect(Math.abs(webmInfo.audioStartTimeSec ?? 0)).toBeLessThanOrEqual(0.1);
      expect(Math.abs(mp4Info.audioStartTimeSec ?? 0)).toBeLessThanOrEqual(0.1);
      expect(webmInfo.audioDurationSec ?? webmInfo.durationSec).toBeGreaterThanOrEqual(fixture.durationMs / 1000 - 0.25);
      expect(mp4Info.audioDurationSec ?? mp4Info.durationSec).toBeGreaterThanOrEqual(fixture.durationMs / 1000 - 0.25);
    }

    const comparison = await run('node', [
      'scripts/compare-video-fidelity.mjs',
      webmPath,
      mp4Path,
      '--fps=15',
    ]);
    const report = JSON.parse(comparison.stdout) as {
      comparison?: { overallSsim?: number; fifthPercentileFrameSsim?: number; framesCompared?: number };
    };
    expect(report.comparison?.framesCompared ?? 0).toBeGreaterThan(20);
    expect(report.comparison?.overallSsim ?? 0).toBeGreaterThanOrEqual(0.9);
    expect(report.comparison?.fifthPercentileFrameSsim ?? 0).toBeGreaterThanOrEqual(0.82);

    const previewParity: Array<{ timeMs: number; webmSsim: number; serverMp4Ssim: number }> = [];
    for (const frame of result.previewFrames) {
      const previewPath = join(outputDir, `${fixture.id}-preview-${frame.timeMs}ms.png`);
      const webmFramePath = join(outputDir, `${fixture.id}-webm-${frame.timeMs}ms.png`);
      const mp4FramePath = join(outputDir, `${fixture.id}-mp4-${frame.timeMs}ms.png`);
      await Promise.all([
        extractFrame(webmPath, frame.timeMs, webmFramePath, webmInfo.colorRange),
        extractFrame(mp4Path, frame.timeMs, mp4FramePath, mp4Info.colorRange),
      ]);
      const [webmSsim, serverMp4Ssim] = await Promise.all([
        compareImageSsim(previewPath, webmFramePath),
        compareImageSsim(previewPath, mp4FramePath),
      ]);
      expect(webmSsim, `Browser preview vs WebM differs at ${frame.timeMs}ms (${fixture.id})`).toBeGreaterThanOrEqual(0.9);
      expect(serverMp4Ssim, `Browser preview vs server MP4 differs at ${frame.timeMs}ms (${fixture.id})`).toBeGreaterThanOrEqual(0.9);
      previewParity.push({ timeMs: frame.timeMs, webmSsim, serverMp4Ssim });
    }

    await writeFile(join(outputDir, `${fixture.id}-ssim-report.json`), JSON.stringify({
      fixture: { id: fixture.id, aspectRatio: fixture.aspectRatio, width: fixture.width, height: fixture.height, fps: fixture.fps, durationMs: fixture.durationMs },
      webm: webmInfo,
      serverMp4: mp4Info,
      comparison: report.comparison,
      previewParity,
      previewFrameCount: result.previewFrames.length,
    }, null, 2));
  }
});
