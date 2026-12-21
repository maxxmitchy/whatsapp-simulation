import assert from 'node:assert/strict';
import test from 'node:test';
import { resolveMotionAsset, resolveSemanticMotionAsset } from './assetResolver';
import { motionProjectToProductionIr, productionIrToMotionProject } from './engine/productionIr';
import { compileStoryboardToMotionProject } from './motionProductionCompiler';
import {
  createKidneyGlomerulusRealismProject,
  createPremiumHeadphoneRealismProject,
} from './motionRealismDemoStories';
import { buildCuratedStoryProject } from './motionStoryCatalog';
import {
  createBalanced2DAssetShowcaseTemplate,
  createGeographicExplainerTemplate,
  createPaperCutoutDocumentaryTemplate,
} from './motionTemplates';
import {
  analyzeMotionProjectVisualQa,
  computePixelBufferDelta,
  inspectRenderedFrameContent,
} from './motionVisualQa';
import { normalizeStoryboardPayload } from '../../../server/motionAiDirector';

test('semantic asset resolver maps domain concepts accurately while preserving strict registry contract', () => {
  // Strict resolver contract remains untouched
  const strictMissing = resolveMotionAsset('unregistered-animal');
  assert.equal(strictMissing.reason, 'unknown-asset');
  assert.equal(strictMissing.asset, undefined);

  // Semantic resolver maps natural-language subjects to valid registered presets
  const carRes = resolveSemanticMotionAsset('cars driving on highway traffic jam', { domain: '2d' });
  assert.equal(carRes.resolvedId, 'vehicle-car');
  assert.equal(carRes.matchType, 'alias');

  const trainRes = resolveSemanticMotionAsset('high speed commuter train on railway', { domain: '2d' });
  assert.equal(trainRes.resolvedId, 'vehicle-train');

  const doctorRes = resolveSemanticMotionAsset('hospital physician reviewing clinic chart', { domain: '2d' });
  assert.equal(doctorRes.resolvedId, 'person-doctor');

  // Exclusions prevent forbidden assets from being returned
  const excludedRes = resolveSemanticMotionAsset('orbital satellite space station', {
    excludeIds: ['orbital-satellite'],
  });
  assert.notEqual(excludedRes.resolvedId, 'orbital-satellite');
});

test('AI Director normalizer auto-infers subject-first visual contracts from natural-language scenes', () => {
  const storyboard = normalizeStoryboardPayload(
    {
      title: 'Why Phantom Traffic Jams Happen',
      hook: 'One brake tap ripples backwards across a crowded highway.',
      narrativeArc: 'Open on highway traffic, explain reaction delay, show backward brake wave.',
      visualDirection: 'Editorial daylight highway explainer with animated vehicles.',
      aspectRatio: '16:9',
      scenes: [
        {
          id: 's1',
          name: 'Highway Braking Wave',
          durationMs: 7000,
          archetype: 'process-flow',
          title: 'One Brake Tap Triggers a Wave',
          narration: 'When one car taps its brakes on a busy highway, trailing drivers brake harder and the wave moves backwards.',
          captionText: 'One brake tap ripples backwards through traffic.',
          environmentPreset: 'city-skyline',
          beats: [
            { id: 'b1', startOffsetMs: 0, durationMs: 3500, captionChunk: 'Cars move forward in a steady line.', subjectFocus: 'highway cars' },
            { id: 'b2', startOffsetMs: 3500, durationMs: 3500, captionChunk: 'Brake lights cascade backwards.', subjectFocus: 'backward brake wave' },
          ],
        },
        {
          id: 's2',
          name: 'Reaction Delay Amplification',
          durationMs: 6500,
          archetype: 'data-telemetry',
          title: 'Reaction Delay Amplifies Every Tap',
          narration: 'Each driver needs nearly a second to react, so braking intensifies down the highway.',
          captionText: 'Delayed reaction forces each trailing car to brake harder.',
          environmentPreset: 'city-skyline',
          beats: [
            { id: 'b3', startOffsetMs: 0, durationMs: 3250, captionChunk: 'Human reaction takes roughly one second.', subjectFocus: 'highway drivers' },
            { id: 'b4', startOffsetMs: 3250, durationMs: 3250, captionChunk: 'Each car slows more than the car ahead.', subjectFocus: 'traffic wave' },
          ],
        },
        {
          id: 's3',
          name: 'Backward Wave Propagation',
          durationMs: 6500,
          archetype: 'process-flow',
          title: 'The Wave Moves Backwards',
          narration: 'Even as cars move forward, the zone of red brake lights travels backwards down the lane.',
          captionText: 'Brake waves propagate backwards while cars drive forward.',
          environmentPreset: 'city-skyline',
          beats: [
            { id: 'b5', startOffsetMs: 0, durationMs: 3250, captionChunk: 'Cars still creep forward.', subjectFocus: 'highway cars' },
            { id: 'b6', startOffsetMs: 3250, durationMs: 3250, captionChunk: 'The red braking zone moves backward.', subjectFocus: 'backward brake wave' },
          ],
        },
        {
          id: 's4',
          name: 'Tight Merging Trigger',
          durationMs: 6500,
          archetype: 'comparison-split',
          title: 'Tight Merges Leave Zero Margin',
          narration: 'When traffic is tightly packed, one abrupt merge forces cars behind to brake.',
          captionText: 'Tight following distance turns small merges into jams.',
          environmentPreset: 'city-skyline',
          beats: [
            { id: 'b7', startOffsetMs: 0, durationMs: 3250, captionChunk: 'Dense lanes leave no buffer.', subjectFocus: 'merging car' },
            { id: 'b8', startOffsetMs: 3250, durationMs: 3250, captionChunk: 'One merge starts a chain reaction.', subjectFocus: 'traffic wave' },
          ],
        },
        {
          id: 's5',
          name: 'Steady Spacing Clears Jams',
          durationMs: 6500,
          archetype: 'cinematic-finale',
          title: 'Smooth Spacing Absorbs Shockwaves',
          narration: 'Leaving a generous buffer space lets cars glide past minor slowdowns without stopping.',
          captionText: 'Steady spacing dissolves phantom traffic waves.',
          environmentPreset: 'city-skyline',
          beats: [
            { id: 'b9', startOffsetMs: 0, durationMs: 3250, captionChunk: 'Extra buffer absorbs sudden taps.', subjectFocus: 'smooth traffic flow' },
            { id: 'b10', startOffsetMs: 3250, durationMs: 3250, captionChunk: 'Highway flow stays smooth.', subjectFocus: 'highway cars' },
          ],
        },
      ],
    },
    {
      prompt: 'Explain why traffic can stop without an accident',
      aspectRatio: '16:9',
      durationSec: 34,
      primaryStyleId: 'stylised-technical-process',
      language: 'en',
      qualityMode: 'balanced',
    } as any,
    'test-model',
  );

  assert.equal(storyboard.scenes.length, 5);
  const scene = storyboard.scenes[0];
  assert.ok((scene.requiredSubjects?.length ?? 0) >= 1, 'normalizer must infer requiredSubjects for highway traffic');
  assert.equal(scene.requiredSubjects?.[0]?.preferredAssetId, 'vehicle-car');
  assert.equal(scene.requiredSubjects?.[0]?.mustAnimate, true);
  assert.equal(scene.environmentSpec?.roadCorridor, true);
  assert.ok(scene.visualAcceptance?.forbiddenAssetIds?.includes('orbital-satellite'));
});

test('Traffic Without an Accident showcase compiles cleanly in both 16:9 and 9:16 with animated cars, road deck, and backward brake waves', () => {
  for (const aspectRatio of ['16:9', '9:16'] as const) {
    const project = buildCuratedStoryProject('story-11-traffic-without-accident', undefined, undefined, aspectRatio);
    assert.equal(project.aspectRatio, aspectRatio);
    assert.equal(project.scenes.length, 7);

    const qa = analyzeMotionProjectVisualQa(project);
    const errors = qa.issues.filter(i => i.severity === 'error');
    const warnings = qa.issues.filter(i => i.severity === 'warning');
    assert.equal(qa.passed, true, `Traffic ${aspectRatio} must pass Visual QA: ${qa.summary}`);
    assert.equal(errors.length, 0, `Traffic ${aspectRatio} must have zero QA errors: ${JSON.stringify(errors)}`);
    assert.equal(warnings.length, 0, `Traffic ${aspectRatio} must have zero QA warnings: ${JSON.stringify(warnings)}`);
    assert.ok(qa.score >= 95, `Traffic ${aspectRatio} expected score >= 95, got ${qa.score}`);

    const forbiddenAssets = new Set(['orbital-satellite', 'jet-727', 'control-tower', 'radar-beacon']);
    for (const scene of project.scenes) {
      // Every scene has a grounded road corridor environment
      const roadEnv = scene.layers.find(l => l.kind === 'environment' && l.environmentConfig?.roadCorridor);
      assert.ok(roadEnv, `Traffic ${aspectRatio} scene "${scene.name}" must include a grounded roadCorridor environment`);

      // Every scene has >= 3 animated vehicle-car layers
      const cars = scene.layers.filter(l => l.kind === 'illustration' && l.illustrationConfig?.preset === 'vehicle-car');
      assert.ok(cars.length >= 3, `Traffic ${aspectRatio} scene "${scene.name}" must render >= 3 visible cars, found ${cars.length}`);
      assert.ok(
        cars.every(car => car.tracks.some(t => t.property === 'x' && t.keyframes.length >= 2)),
        `Traffic ${aspectRatio} scene "${scene.name}" cars must have animated forward x motion`,
      );

      // Zero off-domain/forbidden assets or generic world maps
      for (const layer of scene.layers) {
        assert.notEqual(layer.kind, 'map-2d', `Traffic ${aspectRatio} scene "${scene.name}" must not regress to generic world map-2d`);
        if (layer.illustrationConfig?.preset) {
          assert.equal(
            forbiddenAssets.has(layer.illustrationConfig.preset),
            false,
            `Traffic ${aspectRatio} scene "${scene.name}" must not contain forbidden preset "${layer.illustrationConfig.preset}"`,
          );
        }
        if (layer.threeConfig?.primitive) {
          assert.equal(
            forbiddenAssets.has(layer.threeConfig.primitive),
            false,
            `Traffic ${aspectRatio} scene "${scene.name}" must not contain forbidden 3D asset "${layer.threeConfig.primitive}"`,
          );
        }
      }

      // Braking-wave scenes cascade brakeLightAtMs backwards (lead -> rear) and include backward shockwave path
      const isBrakingWave = scene.productionDirection?.requiredSubjects?.some(s => s.behavior === 'braking-wave');
      if (isBrakingWave) {
        const brakeTimes = cars
          .map(car => car.illustrationConfig?.brakeLightAtMs)
          .filter((v): v is number => typeof v === 'number');
        assert.ok(brakeTimes.length >= 3, `Traffic ${aspectRatio} braking scene "${scene.name}" must cascade brake lights across cars`);
        for (let idx = 1; idx < brakeTimes.length; idx += 1) {
          assert.ok(
            brakeTimes[idx] > brakeTimes[idx - 1],
            `Traffic ${aspectRatio} scene "${scene.name}" brake lights must cascade sequentially backwards`,
          );
        }
        const waveArrow = scene.layers.find(l => l.kind === 'path' && /backward brake shockwave/i.test(l.name));
        assert.ok(waveArrow?.pathConfig, `Traffic ${aspectRatio} braking scene "${scene.name}" must include a backward brake shockwave arrow`);
        const pts = waveArrow.pathConfig.points;
        assert.ok(pts[0].x > pts[pts.length - 1].x, 'Backward shockwave arrow must draw right-to-left against forward vehicle motion');
      }
    }

    // Production IR round-trip preserves requiredSubjects, environmentSpec, and visualAcceptance
    const ir = motionProjectToProductionIr(project);
    const roundTripped = productionIrToMotionProject(ir);
    assert.equal(roundTripped.scenes.length, project.scenes.length);
    for (let i = 0; i < project.scenes.length; i += 1) {
      assert.deepEqual(
        roundTripped.scenes[i].productionDirection?.requiredSubjects,
        project.scenes[i].productionDirection?.requiredSubjects,
      );
      assert.deepEqual(
        roundTripped.scenes[i].productionDirection?.environmentSpec,
        project.scenes[i].productionDirection?.environmentSpec,
      );
      assert.deepEqual(
        roundTripped.scenes[i].productionDirection?.visualAcceptance,
        project.scenes[i].productionDirection?.visualAcceptance,
      );
    }
  }
});

test('all five core studio showcase productions pass Visual QA and preserve governance contracts', () => {
  const showcases = [
    { name: 'Aurelia One — Studio Headphones', project: createPremiumHeadphoneRealismProject(), minScenes: 5 },
    { name: 'Balanced 2D Asset Showcase', project: createBalanced2DAssetShowcaseTemplate(), minScenes: 4 },
    { name: 'Geographic Corridor Explainer', project: createGeographicExplainerTemplate(), minScenes: 4 },
    { name: 'Documentary Cutout · Flight 305', project: createPaperCutoutDocumentaryTemplate(), minScenes: 4 },
    { name: 'Kidney Glomerulus — Scientific Visualization', project: createKidneyGlomerulusRealismProject(), minScenes: 6 },
  ];

  for (const { name, project, minScenes } of showcases) {
    assert.ok(project.scenes.length >= minScenes, `${name} should have >= ${minScenes} scenes`);
    const qa = analyzeMotionProjectVisualQa(project);
    const errors = qa.issues.filter(i => i.severity === 'error');
    assert.equal(qa.passed, true, `${name} must pass Visual QA: ${qa.summary}`);
    assert.equal(errors.length, 0, `${name} must have zero QA errors: ${JSON.stringify(errors)}`);
    assert.ok(qa.score >= 95, `${name} expected Visual QA score >= 95, got ${qa.score}`);
  }

  // Verify Aurelia One preserves real 3D headphone mesh, turntable/orbit, and studio HDRI
  const aurelia = createPremiumHeadphoneRealismProject();
  const headphone3d = aurelia.scenes
    .flatMap(s => s.layers)
    .filter(l => l.kind === 'object-3d' && l.threeConfig?.primitive === 'product-headphones-over-ear');
  assert.ok(headphone3d.length >= 3, 'Aurelia One must showcase the 3D headphone product across hero/detail/packshot scenes');

  // Verify strict NIH 19.1 MB glomerulus mesh governance stays pending / fail-closed
  const kidney = createKidneyGlomerulusRealismProject();
  const nihLayer = kidney.scenes
    .flatMap(s => s.layers)
    .find(l => l.kind === 'object-3d' && l.threeConfig?.gltfAsset?.id === 'nih3d-kidney-glomerulus-ftu');
  assert.ok(nihLayer?.threeConfig?.gltfAsset, 'NIH glomerulus 3D layer must exist in Kidney showcase');
  assert.equal(nihLayer.threeConfig.gltfAsset.reviewStatus, 'pending', '19.1 MB NIH glomerulus mesh must remain pending until optimized');
  assert.equal(nihLayer.threeConfig.gltfAsset.fallbackPolicy, 'none', 'NIH glomerulus mesh must remain fail-closed in production');
});

test('Visual QA fails hard when required subjects are missing, off-screen, static, or mismatched', () => {
  const base = buildCuratedStoryProject('story-11-traffic-without-accident', undefined, undefined, '16:9');

  // 1. Missing required subject
  const missingProj = structuredClone(base);
  missingProj.scenes[0].layers = missingProj.scenes[0].layers.filter(
    l => !(l.kind === 'illustration' && l.illustrationConfig?.preset === 'vehicle-car'),
  );
  const missingQa = analyzeMotionProjectVisualQa(missingProj);
  assert.equal(missingQa.passed, false);
  assert.ok(missingQa.issues.some(i => i.severity === 'error' && i.code === 'REQUIRED_SUBJECT_MISSING'));

  // 2. Off-screen / clipped required subject
  const offscreenProj = structuredClone(base);
  for (const layer of offscreenProj.scenes[0].layers) {
    if (layer.kind === 'illustration' && layer.illustrationConfig?.preset === 'vehicle-car') {
      layer.x = -600;
      layer.tracks = [];
    }
  }
  const offscreenQa = analyzeMotionProjectVisualQa(offscreenProj);
  assert.equal(offscreenQa.passed, false);
  assert.ok(offscreenQa.issues.some(i => i.severity === 'error' && i.code === 'SUBJECT_VISIBILITY_FAILURE'));

  // 3. Static mustAnimate required subject (no x/y tracks and no brakeLightAtMs)
  const staticProj = structuredClone(base);
  for (const layer of staticProj.scenes[0].layers) {
    if (layer.kind === 'illustration' && layer.illustrationConfig?.preset === 'vehicle-car') {
      layer.tracks = [];
      delete layer.illustrationConfig.brakeLightAtMs;
    }
  }
  const staticQa = analyzeMotionProjectVisualQa(staticProj);
  assert.equal(staticQa.passed, false);
  assert.ok(staticQa.issues.some(i => i.severity === 'error' && i.code === 'REQUIRED_SUBJECT_STATIC'));

  // 4. Forbidden semantic asset injected into scene
  const forbiddenProj = structuredClone(base);
  forbiddenProj.scenes[0].layers.push({
    ...structuredClone(forbiddenProj.scenes[0].layers[0]),
    id: 'bad-orbital-sat',
    name: 'Forbidden Orbital Satellite',
    kind: 'object-3d',
    x: 420,
    y: 420,
    width: 280,
    height: 280,
    visible: true,
    opacity: 1,
    zIndex: 90,
    tracks: [],
    threeConfig: {
      primitive: 'orbital-satellite',
      accentColor: '#ffffff',
      secondaryColor: '#94a3b8',
    },
  });
  const forbiddenQa = analyzeMotionProjectVisualQa(forbiddenProj);
  assert.equal(forbiddenQa.passed, false);
  assert.ok(forbiddenQa.issues.some(i => i.severity === 'error' && i.code === 'SEMANTIC_ASSET_MISMATCH'));
});

test('raster frame integrity helpers detect blank canvases and real pixel deltas', () => {
  const width = 64;
  const height = 64;
  const solid = new Uint8Array(width * height * 4);
  for (let i = 0; i < width * height * 4; i += 4) {
    solid[i] = 20;
    solid[i + 1] = 30;
    solid[i + 2] = 45;
    solid[i + 3] = 255;
  }
  const blankCheck = inspectRenderedFrameContent(solid, width, height);
  assert.equal(blankCheck.isBlank, true);

  const rich = new Uint8Array(solid);
  for (let y = 12; y < 52; y += 1) {
    for (let x = 10; x < 54; x += 1) {
      const idx = (y * width + x) * 4;
      rich[idx] = (x * 4) % 255;
      rich[idx + 1] = (y * 5) % 255;
      rich[idx + 2] = ((x + y) * 3) % 255;
      rich[idx + 3] = 255;
    }
  }
  const richCheck = inspectRenderedFrameContent(rich, width, height);
  assert.equal(richCheck.isBlank, false);
  assert.ok(richCheck.uniqueBucketCount > 10);
  assert.equal(computePixelBufferDelta(solid, solid), 0);
  assert.ok(computePixelBufferDelta(solid, rich) > 0.3);
});

test('novel non-traffic prompt with subject-first contract compiles grounded animated subjects generically', () => {
  const storyboard = normalizeStoryboardPayload(
    {
      title: 'How High-Speed Trains Bank Through Curves',
      hook: 'Tilting trains lean into bends to keep passengers steady.',
      narrativeArc: 'Introduce high-speed rail curves and centrifugal balance.',
      visualDirection: 'Clean daylight technical rail explainer.',
      aspectRatio: '16:9',
      scenes: [
        {
          id: 'rail-s1',
          name: 'Express Train Corridor',
          durationMs: 6500,
          archetype: 'process-flow',
          title: 'Leaning Into the Curve',
          narration: 'High-speed trains tilt inward on curved tracks to counteract outward lateral force.',
          captionText: 'Trains tilt inward to balance outward force on curves.',
          environmentPreset: 'mountain-horizon',
          requiredSubjects: [
            {
              id: 'express-trains',
              label: 'High-speed train',
              role: 'primary',
              semanticConcept: 'high speed commuter train',
              mustAnimate: true,
              behavior: 'convoy-flow',
              count: 3,
            },
          ],
          environmentSpec: {
            preset: 'mountain-horizon',
            timeOfDay: 'day',
            roadCorridor: true,
            laneCount: 1,
            required: true,
          },
          visualAcceptance: {
            requireAllPrimarySubjects: true,
            requireSubjectMotion: true,
            forbiddenAssetIds: ['orbital-satellite', 'jet-727'],
          },
          beats: [
            { id: 'rb1', startOffsetMs: 0, durationMs: 3250, captionChunk: 'Express trains enter the bend at full speed.', subjectFocus: 'high-speed train' },
            { id: 'rb2', startOffsetMs: 3250, durationMs: 3250, captionChunk: 'Active tilting keeps passengers balanced.', subjectFocus: 'tilting train' },
          ],
        },
        {
          id: 'rail-s2',
          name: 'Centrifugal Force Balance',
          durationMs: 6500,
          archetype: 'process-flow',
          title: 'Active Suspension Counteracts Force',
          narration: 'Hydraulic actuators lean each train car smoothly into the banked track.',
          captionText: 'Hydraulic actuators tilt each train car through the curve.',
          environmentPreset: 'mountain-horizon',
          requiredSubjects: [
            {
              id: 'express-trains-2',
              label: 'High-speed train',
              role: 'primary',
              semanticConcept: 'high speed commuter train',
              mustAnimate: true,
              behavior: 'smooth-flow',
              count: 3,
            },
          ],
          environmentSpec: {
            preset: 'mountain-horizon',
            timeOfDay: 'day',
            roadCorridor: true,
            laneCount: 1,
            required: true,
          },
          visualAcceptance: {
            requireAllPrimarySubjects: true,
            requireSubjectMotion: true,
            forbiddenAssetIds: ['orbital-satellite', 'jet-727'],
          },
          beats: [
            { id: 'rb3', startOffsetMs: 0, durationMs: 3250, captionChunk: 'Actuators shift the car body inward.', subjectFocus: 'tilting train' },
            { id: 'rb4', startOffsetMs: 3250, durationMs: 3250, captionChunk: 'Coffee cups stay level inside.', subjectFocus: 'smooth ride' },
          ],
        },
        {
          id: 'rail-s3',
          name: 'Wheel Flange Geometry',
          durationMs: 6500,
          archetype: 'process-flow',
          title: 'Conical Wheels Self-Center on Curves',
          narration: 'Tapered steel wheel profiles naturally steer the train around wide bends.',
          captionText: 'Conical steel wheels keep express trains self-centered.',
          environmentPreset: 'mountain-horizon',
          requiredSubjects: [
            {
              id: 'express-trains-3',
              label: 'High-speed train',
              role: 'primary',
              semanticConcept: 'high speed commuter train',
              mustAnimate: true,
              behavior: 'convoy-flow',
              count: 3,
            },
          ],
          environmentSpec: {
            preset: 'mountain-horizon',
            timeOfDay: 'day',
            roadCorridor: true,
            laneCount: 1,
            required: true,
          },
          visualAcceptance: {
            requireAllPrimarySubjects: true,
            requireSubjectMotion: true,
            forbiddenAssetIds: ['orbital-satellite', 'jet-727'],
          },
          beats: [
            { id: 'rb5', startOffsetMs: 0, durationMs: 3250, captionChunk: 'Outer wheels travel a larger radius.', subjectFocus: 'high-speed train' },
            { id: 'rb6', startOffsetMs: 3250, durationMs: 3250, captionChunk: 'Self-centering cuts track wear.', subjectFocus: 'mountain rail' },
          ],
        },
        {
          id: 'rail-s4',
          name: 'Cant Angle Engineering',
          durationMs: 6500,
          archetype: 'process-flow',
          title: 'Banked Rails Share the Lateral Load',
          narration: 'Engineers raise the outer rail so gravity helps pull the train through each curve.',
          captionText: 'Banked rails combine with active tilt for smooth cornering.',
          environmentPreset: 'mountain-horizon',
          requiredSubjects: [
            {
              id: 'express-trains-4',
              label: 'High-speed train',
              role: 'primary',
              semanticConcept: 'high speed commuter train',
              mustAnimate: true,
              behavior: 'smooth-flow',
              count: 3,
            },
          ],
          environmentSpec: {
            preset: 'mountain-horizon',
            timeOfDay: 'dusk',
            roadCorridor: true,
            laneCount: 1,
            required: true,
          },
          visualAcceptance: {
            requireAllPrimarySubjects: true,
            requireSubjectMotion: true,
            forbiddenAssetIds: ['orbital-satellite', 'jet-727'],
          },
          beats: [
            { id: 'rb7', startOffsetMs: 0, durationMs: 3250, captionChunk: 'Outer rail sits slightly higher.', subjectFocus: 'high-speed train' },
            { id: 'rb8', startOffsetMs: 3250, durationMs: 3250, captionChunk: 'Gravity counters outward force.', subjectFocus: 'mountain rail' },
          ],
        },
        {
          id: 'rail-s5',
          name: 'Faster Mountain Corridors',
          durationMs: 6500,
          archetype: 'cinematic-finale',
          title: 'Faster Curves Without New Tunnels',
          narration: 'Tilting trains navigate winding mountain tracks up to thirty percent faster.',
          captionText: 'Tilting trains unlock higher speeds on existing tracks.',
          environmentPreset: 'mountain-horizon',
          requiredSubjects: [
            {
              id: 'express-trains-5',
              label: 'High-speed train',
              role: 'primary',
              semanticConcept: 'high speed commuter train',
              mustAnimate: true,
              behavior: 'smooth-flow',
              count: 3,
            },
          ],
          environmentSpec: {
            preset: 'mountain-horizon',
            timeOfDay: 'golden-hour',
            roadCorridor: true,
            laneCount: 1,
            required: true,
          },
          visualAcceptance: {
            requireAllPrimarySubjects: true,
            requireSubjectMotion: true,
            forbiddenAssetIds: ['orbital-satellite', 'jet-727'],
          },
          beats: [
            { id: 'rb9', startOffsetMs: 0, durationMs: 3250, captionChunk: 'Trains clear bends up to 30% faster.', subjectFocus: 'high-speed train' },
            { id: 'rb10', startOffsetMs: 3250, durationMs: 3250, captionChunk: 'Existing rails handle express service.', subjectFocus: 'mountain rail' },
          ],
        },
      ],
    },
    {
      prompt: 'Explain how high-speed trains bank through curves',
      aspectRatio: '16:9',
      durationSec: 34,
      primaryStyleId: 'editorial-infographic',
      language: 'en',
      qualityMode: 'balanced',
    } as any,
    'test-model',
  );

  const { project } = compileStoryboardToMotionProject(storyboard, {
    prompt: 'Explain how high-speed trains bank through curves',
  });
  const trains = project.scenes[0].layers.filter(
    l => l.kind === 'illustration' && l.illustrationConfig?.preset === 'vehicle-train',
  );
  assert.ok(trains.length >= 3, `Expected >= 3 animated vehicle-train layers, found ${trains.length}`);
  const qa = analyzeMotionProjectVisualQa(project);
  assert.equal(qa.passed, true, `Novel rail prompt must pass Visual QA: ${qa.summary}`);
});
