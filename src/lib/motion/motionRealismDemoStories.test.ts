import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import test from 'node:test';
import {
  compileStoryboardToMotionProject,
  recompileStoryboardForAspectRatio,
} from './motionProductionCompiler';
import {
  createKidneyGlomerulusGltfManifest,
  createMotionGltfAssetReviewProject,
  createMotionHdriAssetReviewProject,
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
  validateMotionAssetLicenseProvenance,
} from './motionAssetAttribution';
import { assertMotionGltfManifestUsable, MotionGltfAssetCache } from './motionGltfAssets';
import {
  assertMotionHdriManifestUsable,
  findMotionHdriManifestBySlug,
  MOTION_HDRI_INGESTION_MANIFEST,
  validateMotionHdriManifestEntry,
} from './motionHdriManifest';
import {
  createMotionLocalReviewPreviewSession,
  isMotionLocalReviewPreviewAvailable,
  isValidMotionLocalReviewPreviewSession,
  type MotionLocalReviewPreviewSession,
} from './motionReviewPreview';
import { sanitizeSvgMarkup } from './motionNativePrimitives';
import { evaluateMotionThreeTurntable } from './motionThreeTurntable';
import {
  getMotionThreeHdriSlugForLightingPreset,
  MOTION_HEADPHONE_MATERIAL_PROFILES,
} from './motionThreeRenderer';
import { MotionProjectSchema } from './motionTypes';
import { buildCuratedStoryStoryboard } from './motionStoryCatalog';

test('QR literacy story never assigns semiconductor visuals to QR-code scenes', () => {
  const source = readFileSync(resolve('src/lib/motion/motionStoryCatalog.ts'), 'utf8');
  const start = source.indexOf("'story-13-what-is-inside-a-qr-code': {");
  assert.notEqual(start, -1, 'QR story creative direction must exist');
  const end = source.indexOf("'story-14-how-brain-remembers-a-face': {", start);
  assert.notEqual(end, -1, 'QR story creative direction must have a bounded section');
  const qrDirection = source.slice(start, end);
  assert.doesNotMatch(qrDirection, /silicon-wafer|wafer-chip/,
    'QR story must not reuse the unrelated silicon-die visual');
  assert.match(qrDirection, /s1: \{[^\n]*illustrationPreset: 'radar-beacon'/,
    'QR opening should use a scanner-oriented visual');
  assert.match(qrDirection, /s7: \{[^\n]*illustrationPreset: 'document-dossier'/,
    'QR finale should use a document/link-oriented visual');
});

test('compiled QR story contains no silicon-wafer or semiconductor illustration layers', () => {
  const storyboard = buildCuratedStoryStoryboard('story-13-what-is-inside-a-qr-code', undefined, '16:9');
  const compiled = compileStoryboardToMotionProject(storyboard, {
    projectId: 'qr-code-visual-regression',
  });
  const layers = compiled.project.scenes.flatMap(scene => scene.layers);
  assert.ok(layers.length > 0, 'QR story must compile into editable visual layers');
  assert.ok(
    layers.every(layer => layer.threeConfig?.primitive !== 'silicon-wafer'),
    'QR story must never compile a silicon-wafer 3D layer',
  );
  assert.ok(
    layers.every(layer => layer.illustrationConfig?.preset !== 'wafer-chip'),
    'QR story must never compile a semiconductor wafer-chip illustration',
  );
  assert.ok(
    compiled.project.scenes.some(scene => scene.layers.some(layer => layer.threeConfig?.primitive === 'product-phone')),
    'QR perspective-decoding scene should retain its phone/scanner 3D visual',
  );
});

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

test('production paths strictly reject pending or rejected GLTF and HDRI assets and cannot be bypassed by forged tokens or caller strings', async () => {
  const pendingManifest = createKidneyGlomerulusGltfManifest();
  assert.equal(pendingManifest.reviewStatus, 'pending');
  assert.equal(pendingManifest.reviewedBy, undefined);
  assert.equal(pendingManifest.reviewedAt, undefined);
  assert.equal(pendingManifest.fallbackPolicy, 'none');

  // Production GLTF path rejects pending & rejected manifests
  assert.throws(
    () => assertMotionGltfManifestUsable(pendingManifest),
    /not approved for use \(review status: pending\)/i,
  );
  const rejectedGltf = { ...pendingManifest, reviewStatus: 'rejected' as const };
  assert.throws(
    () => assertMotionGltfManifestUsable(rejectedGltf),
    /not approved for use \(review status: rejected\)/i,
  );

  // Forged plain JSON session objects or cloned objects CANNOT bypass the gate
  const forgedSession = {
    kind: 'motion-local-review-preview-session',
    purpose: 'Forged bypass attempt',
    createdAt: new Date().toISOString(),
    allowPendingGltfIds: [pendingManifest.id],
    allowPendingHdriSlugs: ['studio_small_09', 'studio_small_08'],
  } as unknown as MotionLocalReviewPreviewSession;

  assert.equal(isValidMotionLocalReviewPreviewSession(forgedSession), false);
  assert.throws(
    () => assertMotionGltfManifestUsable(pendingManifest, { localReviewPreview: forgedSession }),
    /not approved for use/i,
  );

  // Production builds unconditionally lock out local review preview
  assert.equal(isMotionLocalReviewPreviewAvailable({ isProdBuild: true }), false);
  assert.equal(isMotionLocalReviewPreviewAvailable({ nodeEnv: 'production' }), false);
  const originalNodeEnv = process.env.NODE_ENV;
  try {
    process.env.NODE_ENV = 'production';
    assert.equal(
      isMotionLocalReviewPreviewAvailable({ nodeEnv: 'test' }),
      false,
      'a test override must never weaken the actual production process environment',
    );
  } finally {
    if (originalNodeEnv === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = originalNodeEnv;
  }
  assert.throws(
    () =>
      createMotionLocalReviewPreviewSession(
        {
          purpose: 'Attempted preview in production build',
          allowPendingGltfIds: [pendingManifest.id],
        },
        { isProdBuild: true },
      ),
    /unavailable in production builds/i,
  );

  // Even a genuine dev/test session is rejected when evaluated under production runtime
  const devSession = createMotionLocalReviewPreviewSession({
    purpose: 'QA inspection of pending NIH glomerulus and studio HDRIs',
    allowPendingGltfIds: [pendingManifest.id],
    allowPendingHdriSlugs: ['studio_small_08', 'studio_small_09'],
  });
  assert.equal(isValidMotionLocalReviewPreviewSession(devSession), true);
  assert.equal(isValidMotionLocalReviewPreviewSession(devSession, { isProdBuild: true }), false);
  assert.equal(isValidMotionLocalReviewPreviewSession({ ...devSession }), false, 'cloned session must not pass WeakSet check');

  assert.throws(
    () => assertMotionGltfManifestUsable(pendingManifest, { localReviewPreview: devSession, runtimeOverride: { isProdBuild: true } }),
    /not approved for use/i,
  );
  // Even with a valid non-production session, REJECTED assets remain blocked
  assert.throws(
    () => assertMotionGltfManifestUsable(rejectedGltf, { localReviewPreview: devSession }),
    /not approved for use \(review status: rejected\)/i,
  );

  // Non-allowlisted pending asset remains blocked even with a valid session
  const otherPendingGltf = { ...pendingManifest, id: 'polyhaven-camera-01' };
  assert.throws(
    () => assertMotionGltfManifestUsable(otherPendingGltf, { localReviewPreview: devSession }),
    /not approved for use/i,
  );

  // Local review preview authorizes the allowlisted pending GLTF WITHOUT mutating the manifest
  const snapshotBefore = JSON.stringify(pendingManifest);
  assert.equal(assertMotionGltfManifestUsable(pendingManifest, { localReviewPreview: devSession }), 'local-review-preview');
  assert.equal(JSON.stringify(pendingManifest), snapshotBefore, 'Local review preview must NEVER mutate manifest');
  assert.equal(pendingManifest.reviewStatus, 'pending');
  assert.equal(pendingManifest.reviewedBy, undefined);
  assert.equal(pendingManifest.reviewedAt, undefined);
  assert.equal(NIH3D_GLOMERULUS_MANIFEST_PENDING.reviewStatus, 'pending');
  assert.deepEqual(validateMotionAssetCommercialRights(pendingManifest), [
    `Asset ${pendingManifest.id} is not approved.`,
  ]);
  assert.deepEqual(validateMotionAssetLicenseProvenance(pendingManifest), []);

  // MotionGltfAssetCache enforces production gate when no session is supplied
  const cache = new MotionGltfAssetCache(64 * 1024 * 1024, async () => {
    throw new Error('Loader must not be called for unapproved asset');
  });
  await assert.rejects(
    () => cache.acquire(pendingManifest, { appOrigin: 'http://127.0.0.1:4173' }),
    /not approved for use/i,
  );
  cache.dispose();

  // Production HDRI enforcement: all ingested HDRIs remain pending and are blocked without local review preview
  const diskHdriManifest = JSON.parse(
    readFileSync(resolve('public/assets/motion/hdri/ingestion-manifest.json'), 'utf8'),
  ) as Array<{ id: string; sha256: string; bytes: number; reviewStatus: string; source: string }>;
  assert.equal(MOTION_HDRI_INGESTION_MANIFEST.length, diskHdriManifest.length);
  for (const diskEntry of diskHdriManifest) {
    assert.equal(diskEntry.reviewStatus, 'pending', `${diskEntry.id} must remain pending on disk`);
    const mirrored = MOTION_HDRI_INGESTION_MANIFEST.find(e => e.id === diskEntry.id);
    assert.ok(mirrored, `Canonical HDRI registry must mirror ${diskEntry.id}`);
    assert.equal(mirrored.sha256, diskEntry.sha256);
    assert.equal(mirrored.bytes, diskEntry.bytes);
    assert.equal(mirrored.reviewStatus, 'pending');
    assert.deepEqual(validateMotionHdriManifestEntry(mirrored), []);
  }

  const studio09 = findMotionHdriManifestBySlug('studio_small_09');
  assert.ok(studio09);
  assert.throws(
    () => assertMotionHdriManifestUsable(studio09, 'studio_small_09'),
    /not approved for production use \(review status: pending\)/i,
  );
  assert.throws(
    () => assertMotionHdriManifestUsable(studio09, 'studio_small_09', { localReviewPreview: forgedSession }),
    /not approved for production use/i,
  );
  assert.throws(
    () => assertMotionHdriManifestUsable(studio09, 'studio_small_09', { localReviewPreview: devSession, runtimeOverride: { isProdBuild: true } }),
    /not approved for production use/i,
  );
  assert.throws(
    () => assertMotionHdriManifestUsable({ ...studio09, reviewStatus: 'rejected' }, 'studio_small_09', { localReviewPreview: devSession }),
    /rejected and cannot be loaded/i,
  );
  const hdriSnapshotBefore = JSON.stringify(studio09);
  const hdriDecision = assertMotionHdriManifestUsable(studio09, 'studio_small_09', { localReviewPreview: devSession });
  assert.equal(hdriDecision.mode, 'local-review-preview');
  assert.equal(JSON.stringify(studio09), hdriSnapshotBefore, 'HDRI local review preview must never mutate manifest');

  // Pending assets are never credited as rendered production content until human-approved
  const kidneyProject = createKidneyGlomerulusRealismProject({ aspectRatio: '16:9' });
  const credits = collectMotionProjectAssetCredits(kidneyProject);
  assert.equal(credits.length, 0);
  assert.match(pendingManifest.license.attributionText ?? '', /Heidi Schlehlein/);
  assert.match(pendingManifest.license.attributionText ?? '', /CC BY 4\.0/);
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

test('generic imported GLTF review project previews the exact pending asset in both aspect ratios', () => {
  const manifest = createKidneyGlomerulusGltfManifest();
  for (const aspectRatio of ['16:9', '9:16'] as const) {
    const project = createMotionGltfAssetReviewProject(manifest, { aspectRatio });
    assert.equal(MotionProjectSchema.safeParse(project).success, true);
    assert.equal(project.scenes.length, 1);
    assert.equal(project.scenes[0].layers.length, 1);
    const model = project.scenes[0].layers[0];
    assert.equal(model.kind, 'object-3d');
    assert.equal(model.threeConfig?.gltfAsset?.id, manifest.id);
    assert.equal(model.threeConfig?.gltfAsset?.version, manifest.version);
    assert.equal(model.threeConfig?.gltfAsset?.reviewStatus, 'pending');
    assert.equal(model.threeConfig?.gltfAsset?.fallbackPolicy, 'none');
    assert.equal(project.aspectRatio, aspectRatio);
  }
});

test('generic HDRI review projects exercise each curated pending environment with its mapped lighting preset', () => {
  const cases = [
    ['industrial_workshop_foundry', 'Industrial Workshop Foundry', 'industrial-hard'],
    ['kloppenheim_06', 'Kloppenheim 06', 'architectural-daylight'],
    ['photo_studio_loft_hall', 'Photo Studio Loft Hall', 'editorial-warm'],
  ] as const;
  for (const [slug, title, expectedPreset] of cases) {
    const project = createMotionHdriAssetReviewProject(slug, title, { aspectRatio: '9:16' });
    assert.equal(MotionProjectSchema.safeParse(project).success, true);
    assert.equal(project.aspectRatio, '9:16');
    assert.equal(project.scenes.length, 1);
    const model = project.scenes[0].layers[0];
    assert.equal(model.kind, 'object-3d');
    assert.equal(model.threeConfig?.lightingPreset, expectedPreset);
    assert.equal(model.threeConfig?.turntable?.speed, 0.45);
  }
  assert.throws(() => createMotionHdriAssetReviewProject('unknown_hdri', 'Unknown HDRI'), /No approved HDRI review lighting mapping/);
});
