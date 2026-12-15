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

async function probeVideo(path: string) {
  const { stdout } = await run('ffprobe', [
    '-v', 'error',
    '-show_entries', 'stream=codec_name,codec_type,width,height:format=duration',
    '-of', 'json',
    path,
  ]);
  const parsed = JSON.parse(stdout) as {
    streams?: Array<{ codec_name?: string; codec_type?: string; width?: number; height?: number }>;
    format?: { duration?: string };
  };
  const video = parsed.streams?.find(stream => stream.codec_type === 'video');
  if (!video?.width || !video.height) throw new Error(`No video stream found in ${path}`);
  return {
    codec: video.codec_name,
    width: video.width,
    height: video.height,
    durationSec: Number(parsed.format?.duration),
  };
}

test('paired-character golden fixtures preserve preview, browser WebM and server MP4 export parity @motion-export-parity', async ({ page, request }) => {
  test.skip(process.env.PLAYWRIGHT_FIREBASE_EMULATOR !== 'true', 'Requires the Firebase Auth and Firestore emulators.');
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

  const fixtures = await page.evaluate(async () => {
    const importAppModule = (path: string) => import(/* @vite-ignore */ path);
    const [{ MOTION_GOLDEN_VIDEO_FIXTURES, createMotionGoldenVideoProject, getGoldenVideoFrameTime }, { renderMotionFrameToCanvas }, { recordMotionProjectToWebm }] = await Promise.all([
      importAppModule('/src/lib/motion/motionGoldenVideoFixtures.ts'),
      importAppModule('/src/lib/motion/motionCanvasEngine.ts'),
      importAppModule('/src/lib/motion/motionVideoExporter.ts'),
    ]);
    const results: Array<{ fixture: MotionGoldenVideoFixture; project: MotionProject; webmBase64: string; previewFrames: Array<{ timeMs: number; base64: string }> }> = [];

    for (const fixture of MOTION_GOLDEN_VIDEO_FIXTURES) {
      const project = createMotionGoldenVideoProject(fixture);
      const canvas = document.createElement('canvas');
      canvas.width = fixture.width;
      canvas.height = fixture.height;
      const context = canvas.getContext('2d');
      if (!context) throw new Error('Could not create preview canvas for golden export parity.');
      const previewFrames = [];
      for (const requestedTimeMs of fixture.sampleTimeMs) {
        const timeMs = getGoldenVideoFrameTime(fixture, requestedTimeMs);
        renderMotionFrameToCanvas(context, project, timeMs, { showSelectionOverlay: false });
        previewFrames.push({ timeMs, base64: canvas.toDataURL('image/png').split(',')[1] });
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
  });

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
    expect(webmInfo.durationSec).toBeGreaterThanOrEqual(fixture.durationMs / 1000 - 0.2);
    expect(mp4Info.durationSec).toBeGreaterThanOrEqual(fixture.durationMs / 1000 - 0.2);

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
    await writeFile(join(outputDir, `${fixture.id}-ssim-report.json`), JSON.stringify({
      fixture: { id: fixture.id, aspectRatio: fixture.aspectRatio, width: fixture.width, height: fixture.height, fps: fixture.fps, durationMs: fixture.durationMs },
      webm: webmInfo,
      serverMp4: mp4Info,
      comparison: report.comparison,
      previewFrameCount: result.previewFrames.length,
    }, null, 2));
  }
});
