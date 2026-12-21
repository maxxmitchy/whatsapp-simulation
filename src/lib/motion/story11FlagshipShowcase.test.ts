import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { getFlagshipShowcaseDirector } from './flagshipShowcaseDirector';
import { buildCuratedStoryProject, MOTION_CURATED_STORIES } from './motionStoryCatalog';
import { analyzeMotionProjectVisualQa } from './motionVisualQa';
import { STORY_11_FLAGSHIP_DIRECTOR, STORY_11_ID, STORY_11_PLATE_URLS } from './story11TrafficDirector';

const FORBIDDEN_CUTOUTS = new Set(['orbital-satellite', 'jet-727', 'control-tower', 'radar-beacon']);

test('Story #11 Flagship Director upgrades existing story in-place without duplicating catalog entries and references existing art plates', () => {
  const trafficStories = MOTION_CURATED_STORIES.filter(
    story => story.id === STORY_11_ID || /traffic stop without an accident/i.test(story.title),
  );
  assert.equal(trafficStories.length, 1, 'Story #11 must be updated in-place with zero duplicate catalog entries');

  const registered = getFlagshipShowcaseDirector(STORY_11_ID);
  assert.ok(registered, 'Story #11 must be registered in flagshipShowcaseDirector');
  assert.equal(registered?.storyId, STORY_11_FLAGSHIP_DIRECTOR.storyId);
  assert.equal(registered?.meta.showcaseId, 'showcase-traffic-without-accident');
  assert.equal(registered?.meta.thumbnailUrl, STORY_11_PLATE_URLS.gallery);

  for (const [key, url] of Object.entries(STORY_11_PLATE_URLS)) {
    const onDisk = path.join(process.cwd(), 'public', url.replace(/^\//, ''));
    assert.ok(fs.existsSync(onDisk), `Art plate "${key}" missing on disk at ${onDisk}`);
    assert.ok(fs.statSync(onDisk).size > 40_000, `Art plate "${key}" appears too small: ${onDisk}`);
  }

  const project = buildCuratedStoryProject(STORY_11_ID, 'test-s11-assets', undefined, '16:9');
  assert.ok(project.assets.length >= 4, 'Expected at least 4 static editorial art plate assets');
  for (const asset of project.assets) {
    assert.ok(asset.localUrl?.startsWith('/assets/motion/showcases/story-11/'), `Unexpected asset path ${asset.localUrl}`);
  }
});

test('Story #11 Flagship Showcase compiles to broadcast-grade 16:9 and 9:16 masters with dedicated 3D traffic props, animated vehicle convoys, and 100/100 Visual QA', () => {
  for (const aspectRatio of ['16:9', '9:16'] as const) {
    const project = buildCuratedStoryProject(STORY_11_ID, `test-s11-${aspectRatio}`, undefined, aspectRatio);
    assert.equal(project.scenes.length, 7, `${aspectRatio} should have 7 acts`);

    const all3dPrimitives = new Set(
      project.scenes.flatMap(scene =>
        scene.layers
          .filter(layer => layer.kind === 'object-3d')
          .map(layer => layer.threeConfig?.primitive),
      ),
    );
    assert.ok(all3dPrimitives.has('highway-sedan-brake'), `${aspectRatio} must feature highway-sedan-brake 3D hero prop`);
    assert.ok(all3dPrimitives.has('traffic-wave-ring'), `${aspectRatio} must feature traffic-wave-ring 3D diorama prop`);

    for (const scene of project.scenes) {
      const roadEnv = scene.layers.find(layer => layer.kind === 'environment' && layer.environmentConfig?.roadCorridor);
      assert.ok(roadEnv, `${aspectRatio} ${scene.name} must include a grounded roadCorridor environment`);

      const cars = scene.layers.filter(
        layer => layer.kind === 'illustration' && layer.illustrationConfig?.preset === 'vehicle-car',
      );
      assert.ok(cars.length >= 3, `${aspectRatio} ${scene.name} must include >= 3 visible vehicle-car layers`);

      for (const layer of scene.layers) {
        if (layer.kind === 'illustration' && layer.illustrationConfig?.preset) {
          assert.ok(
            !FORBIDDEN_CUTOUTS.has(layer.illustrationConfig.preset),
            `${aspectRatio} ${scene.name} must not use forbidden cutout ${layer.illustrationConfig.preset}`,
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
