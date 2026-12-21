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
import { STORY_21_FLAGSHIP_DIRECTOR, STORY_21_ID } from './story21AccidentalDiscoveryDirector';

const LEGACY_GENERIC_CUTOUTS = new Set([
  'microscope',
  'medical-capsule',
  'person-doctor',
  'science-dna',
  'clipboard-checklist',
  'molecule-cluster',
]);

test('Flagship Showcase Director registry resolves Story #21 and exposes gallery metadata', () => {
  assert.equal(hasFlagshipShowcaseDirector(STORY_21_ID), true);
  assert.equal(getFlagshipShowcaseDirector(STORY_21_ID), STORY_21_FLAGSHIP_DIRECTOR);
  assert.ok(listFlagshipShowcaseDirectors().some(director => director.storyId === STORY_21_ID));

  const thumbPath = STORY_21_FLAGSHIP_DIRECTOR.meta.thumbnailUrl;
  assert.ok(thumbPath && thumbPath.startsWith('/assets/motion/showcases/story-21/'));
  assert.equal(existsSync(resolve('public', thumbPath.replace(/^\//, ''))), true, 'gallery key art must exist on disk');
});

test('Story #21 Flagship Showcase compiles to broadcast-grade 16:9 and 9:16 masters with bespoke 3D PBR props, editorial art plates, and zero legacy cutouts', () => {
  const expectedDurations = [12000, 12000, 9000, 13000, 14000, 9000, 21000];

  for (const aspectRatio of ['16:9', '9:16'] as const) {
    const project = buildCuratedStoryProject(
      STORY_21_ID,
      `flagship-test-${aspectRatio.replace(':', 'x')}`,
      undefined,
      aspectRatio,
    );

    const parsed = MotionProjectSchema.safeParse(project);
    assert.equal(parsed.success, true, `${aspectRatio} project must pass MotionProjectSchema`);
    assert.equal(project.scenes.length, 7);
    assert.deepEqual(
      project.scenes.map(scene => scene.durationMs),
      expectedDurations,
      `${aspectRatio} must preserve exact 90-second documentary pacing`,
    );

    // Every registered editorial art plate exists on disk under public/
    assert.ok(project.assets.length >= 4, 'project must register all bespoke editorial art plates');
    for (const asset of project.assets) {
      assert.ok(asset.localUrl?.startsWith('/assets/motion/showcases/story-21/'));
      assert.equal(
        existsSync(resolve('public', asset.localUrl.replace(/^\//, ''))),
        true,
        `missing art plate on disk: ${asset.localUrl}`,
      );
    }

    // Bespoke 3D PBR hero prop placement & strict Act 7 exclusivity for the unbranded blue diamond tablet
    const scenePrimitives = project.scenes.map(scene =>
      scene.layers
        .filter(layer => layer.kind === 'object-3d')
        .map(layer => layer.threeConfig?.primitive),
    );
    assert.ok(scenePrimitives[1].includes('pharma-amber-vial'), `${aspectRatio} Act 2 must feature pharma-amber-vial`);
    assert.ok(scenePrimitives[1].includes('medical-molecule'), `${aspectRatio} Act 2 must feature upgraded medical-molecule`);
    assert.ok(scenePrimitives[2].includes('pharma-amber-vial'), `${aspectRatio} Act 3 must retain pharma-amber-vial continuity`);
    assert.ok(scenePrimitives[4].includes('medical-molecule'), `${aspectRatio} Act 5 must feature PDE5/cGMP medical-molecule`);
    assert.ok(scenePrimitives[5].includes('pharma-amber-vial'), `${aspectRatio} Act 6 must anchor pivot with pharma-amber-vial`);
    assert.ok(scenePrimitives[6].includes('blue-diamond-tablet'), `${aspectRatio} Act 7 must reveal unbranded blue-diamond-tablet`);

    for (let i = 0; i < 6; i += 1) {
      assert.equal(
        scenePrimitives[i].includes('blue-diamond-tablet'),
        false,
        `${aspectRatio} Act ${i + 1} must NEVER show the blue diamond tablet before Act 7`,
      );
    }

    // Zero legacy generic cartoon cutouts anywhere in Story #21
    for (const scene of project.scenes) {
      for (const layer of scene.layers) {
        if (layer.kind === 'illustration') {
          assert.equal(
            LEGACY_GENERIC_CUTOUTS.has(layer.illustrationConfig?.preset ?? ''),
            false,
            `legacy cutout ${layer.illustrationConfig?.preset} should not appear in flagship Story #21`,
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
