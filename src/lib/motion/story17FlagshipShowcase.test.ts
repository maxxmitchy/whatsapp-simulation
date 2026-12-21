import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import test from 'node:test';
import {
  getFlagshipShowcaseDirector,
  hasFlagshipShowcaseDirector,
  listFlagshipShowcaseDirectors,
} from './flagshipShowcaseDirector';
import { sanitizeSvgMarkup } from './motionNativePrimitives';
import { buildCuratedStoryProject } from './motionStoryCatalog';
import { MotionProjectSchema } from './motionTypes';
import { analyzeMotionProjectVisualQa } from './motionVisualQa';
import { STORY_17_FLAGSHIP_DIRECTOR, STORY_17_ID } from './story17PhishingDirector';

const LEGACY_GENERIC_CUTOUTS = new Set([
  'radar-beacon',
  'document-dossier',
  'neural-network',
  'gavel-scales',
]);

test('Flagship Showcase Director registry resolves Story #17 and exposes gallery key art', () => {
  assert.equal(hasFlagshipShowcaseDirector(STORY_17_ID), true);
  assert.equal(getFlagshipShowcaseDirector(STORY_17_ID), STORY_17_FLAGSHIP_DIRECTOR);
  assert.ok(listFlagshipShowcaseDirectors().some(director => director.storyId === STORY_17_ID));

  const thumbPath = STORY_17_FLAGSHIP_DIRECTOR.meta.thumbnailUrl;
  assert.ok(thumbPath && thumbPath.startsWith('/assets/motion/showcases/story-17/'));
  assert.equal(existsSync(resolve('public', thumbPath.replace(/^\//, ''))), true, 'gallery key art must exist on disk');
});

test('Story #17 Flagship Showcase compiles to broadcast-grade 16:9 and 9:16 masters with bespoke 3D security props, noir art plates, and zero legacy cutouts', () => {
  const expectedDurations = [13000, 14000, 15000, 15000, 12000, 11000, 12000];

  for (const aspectRatio of ['16:9', '9:16'] as const) {
    const project = buildCuratedStoryProject(
      STORY_17_ID,
      `flagship-s17-${aspectRatio.replace(':', 'x')}`,
      undefined,
      aspectRatio,
    );

    const parsed = MotionProjectSchema.safeParse(project);
    assert.equal(parsed.success, true, `${aspectRatio} project must pass MotionProjectSchema`);
    assert.equal(project.scenes.length, 7);
    assert.deepEqual(
      project.scenes.map(scene => scene.durationMs),
      expectedDurations,
      `${aspectRatio} must preserve exact 92-second documentary pacing`,
    );

    // Every registered editorial art plate exists on disk under public/
    assert.ok(project.assets.length >= 4, 'project must register all bespoke editorial art plates');
    for (const asset of project.assets) {
      assert.ok(asset.localUrl?.startsWith('/assets/motion/showcases/story-17/'));
      assert.equal(
        existsSync(resolve('public', asset.localUrl.replace(/^\//, ''))),
        true,
        `missing art plate on disk: ${asset.localUrl}`,
      );
    }

    // Bespoke 3D PBR hero prop placement across the crimson-to-emerald narrative arc
    const scenePrimitives = project.scenes.map(scene =>
      scene.layers
        .filter(layer => layer.kind === 'object-3d')
        .map(layer => layer.threeConfig?.primitive),
    );
    assert.ok(scenePrimitives[0].includes('credential-vault-lock'), `${aspectRatio} Act 1 must anchor credential-vault-lock`);
    assert.ok(scenePrimitives[2].includes('credential-vault-lock'), `${aspectRatio} Act 3 must feature credential-vault-lock`);
    assert.ok(scenePrimitives[4].includes('security-hardware-key'), `${aspectRatio} Act 5 must showcase security-hardware-key`);
    assert.ok(scenePrimitives[5].includes('security-hardware-key'), `${aspectRatio} Act 6 must carry security-hardware-key continuity`);
    assert.ok(scenePrimitives[6].includes('credential-vault-lock'), `${aspectRatio} Act 7 must resolve with verified credential-vault-lock`);

    // Zero legacy generic cutouts and all bespoke SVG schematics survive sanitization
    for (const scene of project.scenes) {
      for (const layer of scene.layers) {
        if (layer.kind === 'illustration') {
          assert.equal(
            LEGACY_GENERIC_CUTOUTS.has(layer.illustrationConfig?.preset ?? ''),
            false,
            `legacy cutout ${layer.illustrationConfig?.preset} should not appear in flagship Story #17`,
          );
        }
        if (layer.kind === 'svg' && layer.svgConfig?.svgMarkup) {
          const sanitized = sanitizeSvgMarkup(layer.svgConfig.svgMarkup);
          assert.ok(sanitized && sanitized.includes('<svg'), `SVG schematic in ${scene.name} must survive sanitizeSvgMarkup`);
        }
      }
    }

    // Visual QA must pass with high broadcast score and zero errors
    const qa = analyzeMotionProjectVisualQa(project);
    assert.equal(qa.passed, true, `${aspectRatio} Visual QA failed: ${qa.issues.map(i => i.message).join(' | ')}`);
    assert.ok(qa.score >= 95, `${aspectRatio} Visual QA score expected >= 95, got ${qa.score}`);
  }
});
