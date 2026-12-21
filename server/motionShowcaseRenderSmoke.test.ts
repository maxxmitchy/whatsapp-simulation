import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { STORY_06_FLAGSHIP_DIRECTOR } from '../src/lib/motion/story06QuizareDirector';
import { STORY_11_FLAGSHIP_DIRECTOR } from '../src/lib/motion/story11TrafficDirector';
import { STORY_12_FLAGSHIP_DIRECTOR } from '../src/lib/motion/story12PowerGridDirector';
import { STORY_17_FLAGSHIP_DIRECTOR } from '../src/lib/motion/story17PhishingDirector';
import { STORY_18_FLAGSHIP_DIRECTOR } from '../src/lib/motion/story18BarcodeDirector';
import { STORY_21_FLAGSHIP_DIRECTOR } from '../src/lib/motion/story21AccidentalDiscoveryDirector';
import { STORY_BLACK_BOX_FLAGSHIP_DIRECTOR } from '../src/lib/motion/storyBlackBoxDirector';
import type { MotionProject } from '../src/lib/motion/motionTypes';
import { validateExportedMp4 } from './exportJobs';
import { isMotionChromiumAvailable } from './motionChromiumRenderer';
import { renderMotionProjectOnServer } from './motionServerRenderer';

const directors = [
  STORY_06_FLAGSHIP_DIRECTOR,
  STORY_11_FLAGSHIP_DIRECTOR,
  STORY_12_FLAGSHIP_DIRECTOR,
  STORY_17_FLAGSHIP_DIRECTOR,
  STORY_18_FLAGSHIP_DIRECTOR,
  STORY_21_FLAGSHIP_DIRECTOR,
  STORY_BLACK_BOX_FLAGSHIP_DIRECTOR,
];

function createRenderSample(project: MotionProject, width: number, height: number): MotionProject {
  const scene = structuredClone(
    project.scenes.find(candidate => candidate.layers.some(layer => layer.kind === 'object-3d')) ?? project.scenes[0],
  );
  scene.durationMs = 1000;
  scene.transitionDurationMs = 0;
  scene.layers = scene.layers.map(layer => ({
    ...layer,
    startMs: 0,
    endMs: 1000,
  }));
  return {
    ...project,
    width,
    height,
    fps: 24,
    scenes: [scene],
    audioTracks: [],
    audioClips: [],
    audioBuses: [],
  };
}

test('all seven flagship showcases produce valid server-rendered MP4 samples in landscape and portrait', async t => {
  const rendererAvailable = await isMotionChromiumAvailable();
  if (!rendererAvailable) {
    if (process.env.CI === 'true') {
      assert.fail('Headless Chromium and the production dist bundle must be available for showcase render acceptance in CI');
    }
    t.skip('Headless Chromium or the production dist bundle is unavailable in this local environment');
    return;
  }

  const workDir = await mkdtemp(join(tmpdir(), 'motion-showcase-render-'));
  try {
    for (const director of directors) {
      for (const aspectRatio of ['16:9', '9:16'] as const) {
        const portrait = aspectRatio === '9:16';
        const width = portrait ? 360 : 640;
        const height = portrait ? 640 : 360;
        const project = director.buildProject({
          aspectRatio,
          projectId: `showcase-render-smoke-${director.storyId}-${aspectRatio.replace(':', 'x')}`,
        });
        const sample = createRenderSample(project, width, height);
        const safeId = director.storyId.replace(/[^a-z0-9-]/gi, '-');
        const outputPath = join(workDir, `${safeId}-${aspectRatio.replace(':', 'x')}.mp4`);
        const tempDir = join(workDir, `${safeId}-${aspectRatio.replace(':', 'x')}-tmp`);
        const progress: number[] = [];

        await renderMotionProjectOnServer({
          project: sample,
          userId: 'showcase-render-acceptance',
          tempDir,
          outputPath,
          bitrateMbps: 8,
          r2Configured: false,
          isCancelled: () => false,
          onProgress: update => progress.push(update.percent),
        });

        const validation = await validateExportedMp4(outputPath, { expectNonSilentAudio: false });
        assert.equal(validation.videoCodec, 'h264', `${director.storyId} ${aspectRatio} must encode H.264`);
        assert.equal(validation.pixelFormat, 'yuv420p', `${director.storyId} ${aspectRatio} must use yuv420p`);
        assert.equal(validation.width, width, `${director.storyId} ${aspectRatio} width`);
        assert.equal(validation.height, height, `${director.storyId} ${aspectRatio} height`);
        assert.ok(validation.durationSec >= 0.85, `${director.storyId} ${aspectRatio} duration was ${validation.durationSec}s`);
        assert.ok(progress.length >= 1, `${director.storyId} ${aspectRatio} should report render progress`);
      }
    }
  } finally {
    await rm(workDir, { recursive: true, force: true });
  }
});
