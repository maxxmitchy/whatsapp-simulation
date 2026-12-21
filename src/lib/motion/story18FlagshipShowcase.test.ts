import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { getFlagshipShowcaseDirector } from './flagshipShowcaseDirector';
import { buildCuratedStoryProject } from './motionStoryCatalog';
import { analyzeMotionProjectVisualQa } from './motionVisualQa';
import { STORY_18_FLAGSHIP_DIRECTOR, STORY_18_ID } from './story18BarcodeDirector';

const EXPECTED_DURATIONS = [13000, 14000, 14000, 15000, 15000, 13000, 12000];
const LEGACY_CUTOUTS = new Set(['radar-beacon', 'document-dossier', 'neural-network', 'gavel-scales']);

test('Story #18 Flagship Director registers in flagship registry and references existing art plates', () => {
  const registered = getFlagshipShowcaseDirector(STORY_18_ID);
  assert.ok(registered, 'Story #18 must be registered in flagshipShowcaseDirector');
  assert.equal(registered?.storyId, STORY_18_FLAGSHIP_DIRECTOR.storyId);

  assert.ok(registered?.meta.thumbnailUrl, 'Story #18 must declare a gallery thumbnailUrl');
  const keyArtPath = path.join(process.cwd(), 'public', registered!.meta.thumbnailUrl!.replace(/^\//, ''));
  assert.ok(fs.existsSync(keyArtPath), `Gallery key art missing at ${keyArtPath}`);

  const project = buildCuratedStoryProject(STORY_18_ID, 'test-s18-assets', undefined, '16:9');
  assert.ok(project.assets.length >= 4, 'Expected at least 4 static editorial art plate assets');
  for (const asset of project.assets) {
    assert.ok(asset.localUrl?.startsWith('/assets/motion/showcases/story-18/'), `Unexpected asset path ${asset.localUrl}`);
    const onDisk = path.join(process.cwd(), 'public', asset.localUrl!.replace(/^\//, ''));
    assert.ok(fs.existsSync(onDisk), `Art plate missing on disk: ${onDisk}`);
  }
});

test('Story #18 Flagship Showcase compiles to broadcast-grade 16:9 and 9:16 masters with dedicated 3D retail props and zero legacy cutouts', () => {
  for (const aspectRatio of ['16:9', '9:16'] as const) {
    const project = buildCuratedStoryProject(STORY_18_ID, `test-s18-${aspectRatio}`, undefined, aspectRatio);
    assert.equal(project.scenes.length, 7, `${aspectRatio} should have 7 acts`);
    assert.deepEqual(
      project.scenes.map(scene => scene.durationMs),
      EXPECTED_DURATIONS,
      `${aspectRatio} should preserve calibrated 96s total runtime`,
    );

    // Check dedicated 3D retail-tech hero props appear cleanly across key acts
    const scenePrimitives = project.scenes.map(scene =>
      scene.layers
        .filter(layer => layer.kind === 'object-3d')
        .map(layer => layer.threeConfig?.primitive),
    );
    assert.ok(scenePrimitives[0].includes('optical-barcode-scanner'), `${aspectRatio} Act 1 must anchor optical-barcode-scanner`);
    assert.ok(scenePrimitives[2].includes('retail-pos-terminal'), `${aspectRatio} Act 3 must feature retail-pos-terminal`);
    assert.ok(scenePrimitives[4].includes('optical-barcode-scanner'), `${aspectRatio} Act 5 must feature optical-barcode-scanner`);
    assert.ok(scenePrimitives[5].includes('retail-pos-terminal'), `${aspectRatio} Act 6 must feature retail-pos-terminal`);
    assert.ok(scenePrimitives[6].includes('retail-pos-terminal'), `${aspectRatio} Act 7 must resolve with verified retail-pos-terminal`);

    // Zero legacy generic cutouts and all inline SVGs must be sanitized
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
      `${aspectRatio} Visual QA failed: ${qa.issues.map(i => i.message).join(' | ')}`,
    );
    assert.ok(qa.score >= 95, `${aspectRatio} Visual QA score expected >= 95, got ${qa.score}`);
  }
});
