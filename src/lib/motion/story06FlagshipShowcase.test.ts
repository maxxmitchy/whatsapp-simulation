import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { getFlagshipShowcaseDirector } from './flagshipShowcaseDirector';
import { buildCuratedStoryProject, MOTION_CURATED_STORIES } from './motionStoryCatalog';
import { analyzeMotionProjectVisualQa } from './motionVisualQa';
import { STORY_06_FLAGSHIP_DIRECTOR, STORY_06_ID, STORY_06_PLATE_URLS } from './story06QuizareDirector';

const EXPECTED_DURATIONS = [13000, 14000, 13000, 15000, 14000, 14000, 13000];
const LEGACY_CUTOUTS = new Set(['radar-beacon', 'document-dossier', 'neural-network', 'gavel-scales']);

test('Story #06 Flagship Director upgrades existing QUIZARE story in-place without duplicating catalog entries and references existing art plates', () => {
  const matchingStories = MOTION_CURATED_STORIES.filter(
    story => story.id === STORY_06_ID || /one challenge\. two independent people/i.test(story.title),
  );
  assert.equal(matchingStories.length, 1, 'Story #06 must be upgraded in-place with zero duplicate catalog entries');

  const registered = getFlagshipShowcaseDirector(STORY_06_ID);
  assert.ok(registered, 'Story #06 must be registered in flagshipShowcaseDirector');
  assert.equal(registered?.storyId, STORY_06_FLAGSHIP_DIRECTOR.storyId);
  assert.equal(registered?.meta.showcaseId, 'showcase-one-challenge-two-independent-people');
  assert.equal(registered?.meta.thumbnailUrl, STORY_06_PLATE_URLS.gallery);

  for (const [key, url] of Object.entries(STORY_06_PLATE_URLS)) {
    const onDisk = path.join(process.cwd(), 'public', url.replace(/^\//, ''));
    assert.ok(fs.existsSync(onDisk), `Art plate "${key}" missing on disk at ${onDisk}`);
    assert.ok(fs.statSync(onDisk).size > 40_000, `Art plate "${key}" appears too small: ${onDisk}`);
  }

  const project = buildCuratedStoryProject(STORY_06_ID, 'test-s06-assets', undefined, '16:9');
  assert.ok(project.assets.length >= 4, 'Expected at least 4 static editorial art plate assets');
  for (const asset of project.assets) {
    assert.ok(asset.localUrl?.startsWith('/assets/motion/showcases/story-06/'), `Unexpected asset path ${asset.localUrl}`);
  }
});

test('Story #06 Flagship Showcase compiles to broadcast-grade 16:9 and 9:16 masters with dedicated 3D QUIZARE governance props and 100/100 Visual QA', () => {
  for (const aspectRatio of ['16:9', '9:16'] as const) {
    const project = buildCuratedStoryProject(STORY_06_ID, `test-s06-${aspectRatio}`, undefined, aspectRatio);
    assert.equal(project.scenes.length, 7, `${aspectRatio} should have 7 acts`);
    assert.deepEqual(
      project.scenes.map(scene => scene.durationMs),
      EXPECTED_DURATIONS,
      `${aspectRatio} should preserve calibrated 96s total runtime`,
    );

    const all3dPrimitives = new Set(
      project.scenes.flatMap(scene =>
        scene.layers
          .filter(layer => layer.kind === 'object-3d')
          .map(layer => layer.threeConfig?.primitive),
      ),
    );
    assert.ok(all3dPrimitives.has('editorial-dossier-desk'), `${aspectRatio} must feature editorial-dossier-desk 3D hero prop`);
    assert.ok(all3dPrimitives.has('verification-seal-loupe'), `${aspectRatio} must feature verification-seal-loupe 3D hero prop`);

    for (const scene of project.scenes) {
      for (const layer of scene.layers) {
        if (layer.kind === 'illustration' && layer.illustrationConfig?.preset) {
          assert.ok(
            !LEGACY_CUTOUTS.has(layer.illustrationConfig.preset),
            `${aspectRatio} ${scene.name} must not use legacy cutout ${layer.illustrationConfig.preset}`,
          );
        }
        if (layer.kind === 'svg') {
          const markup = layer.svgConfig?.svgMarkup ?? '';
          assert.ok(markup.startsWith('<svg'), `${aspectRatio} ${scene.name} SVG must start with <svg`);
          assert.ok(!/<script|<foreignObject|javascript:/i.test(markup), 'SVG must be sanitized');
        }
      }
    }

    const qa = analyzeMotionProjectVisualQa(project);
    assert.equal(
      qa.passed,
      true,
      `${aspectRatio} Visual QA failed: ${qa.issues.map(i => `${i.sceneId ?? 'project'}: ${i.message}`).join(' | ')}`,
    );
    assert.equal(
      qa.issues.length,
      0,
      `${aspectRatio} Visual QA reported issues: ${qa.issues.map(i => `${i.sceneId ?? 'project'} [${i.severity}]: ${i.message}`).join(' | ')}`,
    );
    assert.equal(qa.score, 100, `${aspectRatio} Visual QA score expected 100, got ${qa.score}`);
  }
});
