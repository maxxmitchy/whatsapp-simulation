import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { getFlagshipShowcaseDirector } from './flagshipShowcaseDirector';
import { buildCuratedStoryProject, MOTION_CURATED_STORIES } from './motionStoryCatalog';
import { analyzeMotionProjectVisualQa } from './motionVisualQa';
import { STORY_12_AUDIO_URLS, STORY_12_FLAGSHIP_DIRECTOR, STORY_12_ID, STORY_12_PLATE_URLS } from './story12PowerGridDirector';

const EXPECTED_DURATIONS = [13000, 14000, 14000, 14000, 14000, 14000, 13000];
const LEGACY_CUTOUTS = new Set(['radar-beacon', 'document-dossier', 'neural-network', 'gavel-scales']);

test('Story #12 Flagship Director upgrades existing power grid story in-place without duplicating catalog entries and references existing art plates and voiceover audio', () => {
  const matchingStories = MOTION_CURATED_STORIES.filter(
    story => story.id === STORY_12_ID || /how electricity reaches your socket/i.test(story.title),
  );
  assert.equal(matchingStories.length, 1, 'Story #12 must be upgraded in-place with zero duplicate catalog entries');

  const registered = getFlagshipShowcaseDirector(STORY_12_ID);
  assert.ok(registered, 'Story #12 must be registered in flagshipShowcaseDirector');
  assert.equal(registered?.storyId, STORY_12_FLAGSHIP_DIRECTOR.storyId);
  assert.equal(registered?.meta.showcaseId, 'showcase-how-electricity-reaches-socket');
  assert.equal(registered?.meta.thumbnailUrl, STORY_12_PLATE_URLS.gallery);

  for (const [key, url] of Object.entries(STORY_12_PLATE_URLS)) {
    const onDisk = path.join(process.cwd(), 'public', url.replace(/^\//, ''));
    assert.ok(fs.existsSync(onDisk), `Art plate "${key}" missing on disk at ${onDisk}`);
    assert.ok(fs.statSync(onDisk).size > 40_000, `Art plate "${key}" appears too small: ${onDisk}`);
  }

  for (const [key, url] of Object.entries(STORY_12_AUDIO_URLS)) {
    const onDisk = path.join(process.cwd(), 'public', url.replace(/^\//, ''));
    assert.ok(fs.existsSync(onDisk), `Voiceover/audio asset "${key}" missing on disk at ${onDisk}`);
    assert.ok(fs.statSync(onDisk).size > 50_000, `Voiceover/audio asset "${key}" appears too small: ${onDisk}`);
  }

  const project = buildCuratedStoryProject(STORY_12_ID, 'test-s12-assets', undefined, '16:9');
  assert.ok(project.assets.length >= 12, 'Expected 4 static editorial art plate assets plus 8 bundled audio assets');
  for (const asset of project.assets) {
    assert.ok(asset.localUrl?.startsWith('/assets/motion/showcases/story-12/'), `Unexpected asset path ${asset.localUrl}`);
  }
  const voTracks = project.audioTracks.filter(t => t.role === 'voiceover' && !t.muted);
  const musicTracks = project.audioTracks.filter(t => t.role === 'music' && !t.muted);
  assert.equal(voTracks.length, 7, 'Expected 7 synced act voiceover tracks');
  assert.equal(musicTracks.length, 1, 'Expected 1 auto-ducked ambient documentary score bed');
  assert.equal(musicTracks[0].ducking?.enabled, true, 'Score bed should auto-duck under voiceover');
});

test('Story #12 Flagship Showcase compiles to broadcast-grade 16:9 and 9:16 masters with dedicated 3D power infrastructure props and 100/100 Visual QA', () => {
  for (const aspectRatio of ['16:9', '9:16'] as const) {
    const project = buildCuratedStoryProject(STORY_12_ID, `test-s12-${aspectRatio}`, undefined, aspectRatio);
    assert.equal(project.scenes.length, 7, `${aspectRatio} should have 7 acts`);
    assert.deepEqual(
      project.scenes.map(scene => scene.durationMs),
      EXPECTED_DURATIONS,
      `${aspectRatio} should preserve calibrated 96s total runtime`,
    );
    assert.equal(project.audioTracks.length, 8, `${aspectRatio} should carry 7 voiceover tracks + 1 score bed`);

    const all3dPrimitives = new Set(
      project.scenes.flatMap(scene =>
        scene.layers
          .filter(layer => layer.kind === 'object-3d')
          .map(layer => layer.threeConfig?.primitive),
      ),
    );
    assert.ok(all3dPrimitives.has('industrial-turbine'), `${aspectRatio} must feature industrial-turbine 3D hero prop`);
    assert.ok(all3dPrimitives.has('grid-power-transformer'), `${aspectRatio} must feature grid-power-transformer 3D hero prop`);
    assert.ok(all3dPrimitives.has('domestic-breaker-socket'), `${aspectRatio} must feature domestic-breaker-socket 3D hero prop`);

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
