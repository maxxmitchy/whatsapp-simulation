import assert from 'node:assert/strict';
import test from 'node:test';
import {
  compileStoryboardToMotionProject,
  recompileStoryboardForAspectRatio,
} from './motionProductionCompiler';
import {
  createKidneyGlomerulusGltfManifest,
  createKidneyGlomerulusRealismProject,
  createPremiumHeadphoneRealismProject,
  KIDNEY_GLOMERULUS_REALISM_STORY,
  NIH3D_GLOMERULUS_MANIFEST_PENDING,
  PREMIUM_HEADPHONE_REALISM_BRIEF,
  PREMIUM_HEADPHONE_REALISM_STORY,
} from './motionRealismDemoStories';
import { analyzeMotionProjectVisualQa } from './motionVisualQa';
import {
  collectMotionProjectAssetCredits,
  validateMotionAssetCommercialRights,
} from './motionAssetAttribution';
import { sanitizeSvgMarkup } from './motionNativePrimitives';
import { evaluateMotionThreeTurntable } from './motionThreeTurntable';
import {
  getMotionThreeHdriSlugForLightingPreset,
  MOTION_HEADPHONE_MATERIAL_PROFILES,
} from './motionThreeRenderer';
import { MotionProjectSchema } from './motionTypes';

test('kidney glomerulus realism storyboard compiles as scientific visualization, respects pending review, and never substitutes generic 3D primitives', () => {
  assert.equal(KIDNEY_GLOMERULUS_REALISM_STORY.scenes.length, 6);
  assert.ok(KIDNEY_GLOMERULUS_REALISM_STORY.scenes.every(scene => scene.visualModality === 'scientific-visualization'));
  assert.ok(KIDNEY_GLOMERULUS_REALISM_STORY.scenes.every(scene => scene.requiredAssets.includes('nih3d-kidney-glomerulus-ftu')));
  assert.match(KIDNEY_GLOMERULUS_REALISM_STORY.sourceAccuracyNote ?? '', /separately labelled explanatory schematics/);

  const compiled = compileStoryboardToMotionProject(KIDNEY_GLOMERULUS_REALISM_STORY, {
    projectId: 'kidney-glomerulus-review-demo',
  });
  assert.equal(compiled.project.scenes.length, 6);
  assert.ok(compiled.warnings.some(warning => /pending/i.test(warning) && /fallbackPolicy/i.test(warning)));

  // Every 3D layer MUST point to the real NIH 3D glomerulus asset with reviewStatus='pending' and fallbackPolicy='none'
  const threeLayers = compiled.project.scenes.flatMap(scene => scene.layers.filter(layer => layer.kind === 'object-3d'));
  assert.equal(threeLayers.length, 5, 'Scenes 1, 2, 3, 5, and 6 reference the NIH 3D model; Scene 4 is purely explanatory schematic');
  for (const layer of threeLayers) {
    assert.equal(layer.threeConfig?.gltfAsset?.id, 'nih3d-kidney-glomerulus-ftu');
    assert.equal(layer.threeConfig?.gltfAsset?.reviewStatus, 'pending');
    assert.equal(layer.threeConfig?.gltfAsset?.fallbackPolicy, 'none');
    assert.equal(layer.threeConfig?.lightingPreset, 'scientific-clinical');
  }

  // Pending asset must NOT be credited as rendered content until approved
  assert.deepEqual(collectMotionProjectAssetCredits(compiled.project), []);
});

test('kidney glomerulus demo strictly separates NIH 3D gross geometry from explanatory schematics for filtration barrier, podocytes, selective filtration, and filtrate path', () => {
  const landscape = createKidneyGlomerulusRealismProject({ aspectRatio: '16:9' });
  const portrait = createKidneyGlomerulusRealismProject({ aspectRatio: '9:16' });

  for (const [label, project] of [['16:9', landscape], ['9:16', portrait]] as const) {
    assert.equal(MotionProjectSchema.safeParse(project).success, true, `${label} passes MotionProjectSchema`);
    assert.ok(project.aspectVariants?.['16:9'], `${label} exposes 16:9 aspect variant`);
    assert.ok(project.aspectVariants?.['9:16'], `${label} exposes 9:16 aspect variant`);

    const qa = analyzeMotionProjectVisualQa(project);
    assert.equal(qa.issues.length, 0, `${label} Visual QA must have zero issues, got: ${qa.issues.map(i => `${i.code}:${i.message}`).join(' | ')}`);
    assert.equal(qa.score, 100, `${label} Visual QA score`);

    // Scene 4: filtration barrier, podocytes, selective filtration — ZERO 3D layers, separate sanitized SVG schematic
    const scene4 = project.scenes[3];
    assert.equal(scene4.id, 'filtration-barrier');
    assert.equal(scene4.layers.filter(layer => layer.kind === 'object-3d').length, 0, 'Scene 4 must not reuse or fake 3D mesh for microscopic barrier');
    const barrierSvgLayer = scene4.layers.find(layer => layer.kind === 'svg');
    assert.ok(barrierSvgLayer?.svgConfig?.svgMarkup, 'Scene 4 must include an explanatory SVG schematic');
    const cleanBarrierSvg = sanitizeSvgMarkup(barrierSvgLayer.svgConfig.svgMarkup);
    assert.ok(cleanBarrierSvg, 'Barrier schematic must survive SVG sanitization');
    assert.match(cleanBarrierSvg, /EXPLANATORY SCHEMATIC/i);
    assert.match(cleanBarrierSvg, /Fenestrated Endothelium/i);
    assert.match(cleanBarrierSvg, /Basement Membrane/i);
    assert.match(cleanBarrierSvg, /Podocyte/i);
    assert.match(cleanBarrierSvg, /Pedicels|Slit Diaphragm/i);
    assert.match(cleanBarrierSvg, /Selective Filtration/i);
    assert.match(cleanBarrierSvg, /Red Blood Cells/i);
    assert.match(cleanBarrierSvg, /Albumin/i);
    assert.match(cleanBarrierSvg, /Water/i);
    assert.match(cleanBarrierSvg, /Glucose/i);

    // Scene 5: separate Bowman's space -> renal tubule process diagram + compact 3D spatial anchor
    const scene5 = project.scenes[4];
    assert.equal(scene5.id, 'filtrate-path');
    const processSvgLayer = scene5.layers.find(layer => layer.kind === 'svg');
    assert.ok(processSvgLayer?.svgConfig?.svgMarkup, 'Scene 5 must include a Bowman space -> renal tubule process schematic');
    const cleanProcessSvg = sanitizeSvgMarkup(processSvgLayer.svgConfig.svgMarkup);
    assert.ok(cleanProcessSvg, 'Filtrate path schematic must survive SVG sanitization');
    assert.match(cleanProcessSvg, /Bowman/i);
    assert.match(cleanProcessSvg, /Renal Tubule|Proximal/i);

    // Scene 6: carries explicit CC BY 4.0 attribution text
    const scene6 = project.scenes[5];
    const attributionLayer = scene6.layers.find(layer => layer.id === 'glom-s6-attribution');
    assert.match(attributionLayer?.textConfig?.content ?? '', /Heidi Schlehlein/);
    assert.match(attributionLayer?.textConfig?.content ?? '', /3DPX-023604/);
    assert.match(attributionLayer?.textConfig?.content ?? '', /CC BY 4\.0/);
  }
});

test('kidney glomerulus local review-preview approval stays strictly in-memory without mutating the pending baseline manifest', () => {
  assert.equal(NIH3D_GLOMERULUS_MANIFEST_PENDING.reviewStatus, 'pending');
  assert.equal(NIH3D_GLOMERULUS_MANIFEST_PENDING.fallbackPolicy, 'none');

  // Invalid review approval metadata fails closed by throwing an explicit validation error
  assert.throws(
    () =>
      createKidneyGlomerulusGltfManifest({
        reviewedBy: '',
        reviewedAt: '2026-12-18T16:20:00.000Z',
        scope: 'local-review-preview-only',
      }),
    /Invalid review-session GLTF approval metadata/i,
  );

  // Valid in-memory review-preview override enables rendering in QA harness & surfaces valid CC BY 4.0 rights
  const reviewProject = createKidneyGlomerulusRealismProject({
    aspectRatio: '16:9',
    reviewSessionApproval: {
      reviewedBy: 'Scientific QA Reviewer',
      reviewedAt: '2026-12-18T16:20:00.000Z',
      scope: 'local-review-preview-only',
    },
  });
  assert.equal(NIH3D_GLOMERULUS_MANIFEST_PENDING.reviewStatus, 'pending', 'Baseline pending manifest must NEVER be mutated');
  const first3d = reviewProject.scenes[0].layers.find(layer => layer.kind === 'object-3d');
  assert.equal(first3d?.threeConfig?.gltfAsset?.reviewStatus, 'approved');
  assert.equal(first3d?.threeConfig?.gltfAsset?.fallbackPolicy, 'none');
  assert.deepEqual(validateMotionAssetCommercialRights(first3d!.threeConfig!.gltfAsset!), []);

  const credits = collectMotionProjectAssetCredits(reviewProject);
  assert.equal(credits.length, 1);
  assert.match(credits[0].creditLine, /Heidi Schlehlein/);
  assert.match(credits[0].creditLine, /CC BY 4\.0/);
});

test('kidney glomerulus storyboard recompiles cleanly to 9:16 portrait format', () => {
  const portraitCompiled = recompileStoryboardForAspectRatio(KIDNEY_GLOMERULUS_REALISM_STORY, '9:16', {
    projectId: 'kidney-portrait-export',
  });
  assert.equal(portraitCompiled.project.aspectRatio, '9:16');
  assert.ok(portraitCompiled.project.height > portraitCompiled.project.width);
  assert.equal(portraitCompiled.project.scenes.length, 6);
  assert.equal(analyzeMotionProjectVisualQa(portraitCompiled.project).score, 100);
});

test('premium headphone realism brief and 5-scene commercial project use dedicated asset, soft-product HDRI, 4 PBR materials, 360 turntable, macro close-up, and pass Visual QA in 16:9 and 9:16', () => {
  assert.equal(PREMIUM_HEADPHONE_REALISM_BRIEF.visualModality, 'realistic-3d');
  assert.deepEqual(PREMIUM_HEADPHONE_REALISM_BRIEF.requiredAssets, ['product-headphones-over-ear']);
  assert.equal(PREMIUM_HEADPHONE_REALISM_BRIEF.lightingPreset, 'soft-product');
  assert.equal(PREMIUM_HEADPHONE_REALISM_BRIEF.hdriSlug, 'studio_small_09');
  assert.equal(getMotionThreeHdriSlugForLightingPreset('soft-product'), 'studio_small_09');
  assert.deepEqual(
    MOTION_HEADPHONE_MATERIAL_PROFILES.map(profile => profile.id),
    ['anodized-metal', 'pebbled-leather', 'woven-fabric', 'matte-polymer'],
  );

  const compiledLandscape = compileStoryboardToMotionProject(PREMIUM_HEADPHONE_REALISM_STORY, {
    projectId: 'headphone-commercial-16x9',
  });
  const compiledPortrait = recompileStoryboardForAspectRatio(PREMIUM_HEADPHONE_REALISM_STORY, '9:16', {
    projectId: 'headphone-commercial-9x16',
  });
  const directLandscape = createPremiumHeadphoneRealismProject({ aspectRatio: '16:9' });
  const directPortrait = createPremiumHeadphoneRealismProject({ aspectRatio: '9:16' });

  for (const [label, project] of [
    ['compiled-16:9', compiledLandscape.project],
    ['compiled-9:16', compiledPortrait.project],
    ['direct-16:9', directLandscape],
    ['direct-9:16', directPortrait],
  ] as const) {
    assert.equal(MotionProjectSchema.safeParse(project).success, true, `${label} passes schema`);
    assert.equal(project.scenes.length, 5, `${label} has 5 commercial scenes`);
    const qa = analyzeMotionProjectVisualQa(project);
    assert.equal(qa.issues.length, 0, `${label} Visual QA must have zero issues, got: ${qa.issues.map(i => `${i.code}:${i.message}`).join(' | ')}`);
    assert.equal(qa.score, 100, `${label} Visual QA score`);

    const threeLayers = project.scenes.flatMap(scene => scene.layers.filter(layer => layer.kind === 'object-3d'));
    assert.equal(threeLayers.length, 5);
    for (const layer of threeLayers) {
      assert.equal(layer.threeConfig?.primitive, 'product-headphones-over-ear');
      assert.equal(layer.threeConfig?.lightingPreset, 'soft-product');
    }

    // Scene 2: exact 360° (2*PI) turntable revolution over 6000ms
    const turntableScene = project.scenes[1];
    assert.equal(turntableScene.id, 'headphone-turntable-360');
    const turntableLayer = turntableScene.layers.find(layer => layer.kind === 'object-3d');
    const endAngles = evaluateMotionThreeTurntable(turntableLayer?.threeConfig?.turntable, turntableScene.durationMs);
    assert.ok(
      Math.abs(endAngles[1] - Math.PI * 2) < 0.01,
      `${label} turntable should complete full 360° (2π) revolution, got ${endAngles[1]} rad`,
    );

    // Scene 3: macro close-up material study
    const macroScene = project.scenes[2];
    assert.equal(macroScene.id, 'headphone-macro-materials');
    const macroLayer = macroScene.layers.find(layer => layer.kind === 'object-3d');
    assert.equal(macroLayer?.threeConfig?.camera?.framingPreset, 'close-up');
    assert.ok((macroLayer?.threeConfig?.camera?.radius ?? 99) <= 4.5, `${label} macro camera radius must be close-up`);
  }
});
