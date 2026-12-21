import test from 'node:test';
import assert from 'node:assert/strict';
import { createDefaultShadow, MotionProjectSchema, type MotionProject } from './motionTypes';
import { MOTION_STYLE_LIBRARY, resolveMotionStyleSpec } from './motionStyles';
import { sanitizeSvgMarkup } from './motionNativePrimitives';
import { MOTION_2D_ASSET_REGISTRY, MOTION_3D_ASSET_REGISTRY } from './assetRegistry';
import {
  applyEasing,
  computeAudioTrackGainWithDucking,
  estimateNarrationDurationMs,
  evaluateMotionProjectAtTime,
  getProjectDurationMs,
} from './motionTimeline';
import {
  computeSafeExportDimensionsClient,
  MotionAiBriefSchema,
  MotionAiStoryboardSchema,
  MotionAiVisualBeatSchema,
  MotionIllustrationPresetEnum,
  MotionThreePrimitiveEnum,
  type MotionAiBrief,
  type MotionAiScenePlan,
  type MotionAiStoryboard,
} from './motionAiTypes';
import {
  ensureSceneBeats,
  compileStoryboardToMotionProject,
  recompileStoryboardForAspectRatio,
  validateAndNormalizeMotionProject,
} from './motionProductionCompiler';
import {
  analyzeMotionProjectVisualQa,
  computePixelBufferDelta,
} from './motionVisualQa';
import {
  buildCuratedStoryBrief,
  buildCuratedStoryProject,
  MOTION_CURATED_STORIES,
} from './motionStoryCatalog';
import fs from 'node:fs';
import { computeSafeMotionExportConfig, detectFeaturesRequiringChromium } from '../../../server/motionLimits';
import {
  generateMotionStoryboardWithGemini,
  normalizeStoryboardPayload,
  reviseMotionProjectWithGemini,
  VALID_ILLUSTRATIONS,
  VALID_3D_VISUALS,
} from '../../../server/motionAiDirector';
import { buildMotionFfmpegAudioArgs, resolveMotionMediaBundle } from '../../../server/motionAudioGraph';
import { resolveChromiumExecutablePath } from '../../../server/motionChromiumRenderer';


test('AI director asset allowlists stay synchronized with the canonical registry', () => {
  const expectedIllustrations = MOTION_2D_ASSET_REGISTRY
    .filter(asset => asset.aiSelectable && asset.status === 'available')
    .map(asset => asset.id)
    .sort();
  const actualIllustrations = [...VALID_ILLUSTRATIONS].sort();

  assert.deepEqual(actualIllustrations, expectedIllustrations);
  assert.ok(actualIllustrations.length >= 52, 'the expanded illustration catalogue remains AI-selectable');
  assert.deepEqual([...MotionIllustrationPresetEnum.options].sort(), expectedIllustrations);

  const expectedThreeDimensional = MOTION_3D_ASSET_REGISTRY
    .filter(asset => asset.aiSelectable && asset.status === 'available')
    .map(asset => asset.id)
    .sort();
  const actualThreeDimensional = [...VALID_3D_VISUALS]
    .filter(id => id !== 'none' && id !== 'globe-3d')
    .sort();

  assert.deepEqual(actualThreeDimensional, expectedThreeDimensional);
  assert.deepEqual([...MotionThreePrimitiveEnum.options].sort(), expectedThreeDimensional);
  assert.equal(VALID_3D_VISUALS.has('globe-3d'), true, 'legacy globe alias remains accepted');
  assert.equal(VALID_3D_VISUALS.has('none'), true, 'explicit no-3D sentinel remains accepted');
});

test('legacy MotionProjects remain valid without additive production-direction metadata', () => {
  const legacyProject = buildCuratedStoryProject('story-01-same-medicine-different-prices');
  for (const scene of legacyProject.scenes) {
    delete scene.productionDirection;
  }
  const parsed = MotionProjectSchema.safeParse(legacyProject);
  assert.ok(parsed.success, `Legacy project must remain schema-compatible: ${!parsed.success ? parsed.error.message : ''}`);
  assert.equal(parsed.data?.scenes.length, legacyProject.scenes.length);
  assert.equal(parsed.data?.scenes[0].productionDirection, undefined);
  assert.equal(parsed.data?.title, legacyProject.title);
  assert.equal(parsed.data?.schemaVersion, 1);
});

test('compiled AI scenes preserve bounded shot and continuity direction for downstream renderer and QA', () => {
  const scenePlan: MotionAiScenePlan = {
    id: 'continuity-contract',
    title: 'Persistent Workshop',
    durationMs: 7000,
    archetype: 'hero-hook',
    narration: 'The engineer returns to the same workshop and inspects the turbine.',
    captionText: 'Inspecting the turbine',
    visualDirection: 'Keep the workshop identity and turbine placement consistent.',
    cameraMove: 'camera-push-in',
    transition: 'fade',
    requiredAssets: [],
    locationId: 'workshop-east',
    continuesLocationFromPrev: true,
    heroObjectId: 'turbine-main',
    characterId: 'engineer',
    lightingPreset: 'industrial-hard',
    compositionLayout: 'rule-of-thirds-left',
    particleSignature: 'sparks',
    use3DVisual: 'industrial-turbine',
    beats: [{
      id: 'turbine-insert',
      startOffsetMs: 0,
      durationMs: 3200,
      purpose: 'detail',
      shotType: 'insert',
      cameraAction: 'push-in',
      visualEvent: 'The camera moves toward the turbine control housing.',
      lensMm: 85,
      cameraAngle: 'low',
      cameraHeight: 'waist',
      movementSpeed: 'slow',
      focusTarget: 'turbine control housing',
      cameraProjection: 'orthographic',
      orthographicScale: 18,
      assetInstructions: [{ assetId: 'industrial-turbine', purpose: 'hero mechanical subject', required: true }],
    }],
    worldState: { id: 'workshop-day', locationId: 'workshop-east', environmentPreset: 'industrial-grid', timeOfDay: 'day', persistentDetails: ['steel workbench', 'overhead gantry'] },
    continuity: {
      preserveFromPreviousScene: true,
      characterStates: [{ characterId: 'engineer', pose: 'inspect', expression: 'focused', position: [0, 0, 0] }],
      objectStates: [{ objectId: 'turbine-main', assetId: 'industrial-turbine', position: [1, 0, 0], visibility: 'visible' }],
      worldStateId: 'workshop-day',
    },
  };
  const storyboard: MotionAiStoryboard = {
    title: 'Workshop Continuity',
    hook: 'A turbine needs careful inspection.',
    resolvedStyleName: 'Technical 3D Cutaway',
    primaryStyleId: 'technical-3d-cutaway',
    aspectRatio: '16:9',
    width: 1280,
    height: 720,
    fps: 30,
    language: 'English',
    productionBible: {
      palette: ['#0f172a', '#38bdf8', '#f59e0b', '#f8fafc'],
      lighting: 'Industrial key light',
      cameraMotif: 'Measured push-ins',
      soundDesign: 'Subtle mechanical ambience',
      characters: [{
        id: 'engineer', name: 'Engineer', role: 'Technician', style: 'minimal-editorial',
        primaryColor: '#334155', secondaryColor: '#94a3b8', identitySeed: 42, wardrobe: 'workwear',
      }],
    },
    scenes: [
      scenePlan,
      { ...scenePlan, id: 's2', locationId: 'workshop-east' },
      { ...scenePlan, id: 's3' },
      { ...scenePlan, id: 's4' },
      { ...scenePlan, id: 's5', archetype: 'cinematic-finale' },
    ],
    usageEstimate: {
      model: 'test',
      estimatedCalls: 1,
      estimatedTokens: 100,
      costNotice: 'test',
      exportBudgetRatio: 0.2,
    },
  };

  const brief = MotionAiBriefSchema.parse({
    prompt: 'Show an engineer inspecting a turbine in a persistent workshop.',
    primaryStyleId: 'technical-3d-cutaway',
    durationSec: 35,
    aspectRatio: '16:9',
    fps: 30,
    language: 'English',
    narrationTone: 'technical',
  });
  const normalizedStoryboard = normalizeStoryboardPayload(
    storyboard as unknown as Record<string, unknown>,
    brief,
    'test-model',
  );
  const compiled = compileStoryboardToMotionProject(normalizedStoryboard);
  const direction = compiled.project.scenes[0].productionDirection;
  assert.equal(direction?.locationId, 'workshop-east');
  assert.equal(direction?.continuesLocationFromPrev, true);
  assert.equal(direction?.heroObjectId, 'turbine-main');
  assert.equal(direction?.lightingPreset, 'industrial-hard');
  assert.equal(direction?.compositionLayout, 'rule-of-thirds-left', 'The production contract preserves the authored composition layout independently of title placement presets');
  assert.equal(direction?.particleSignature, 'sparks', 'The first scene preserves its authored particle signature');
  const compiledProjection = compiled.project.scenes[0].camera.projection;
  assert.equal(typeof compiledProjection === 'object' ? compiledProjection.type : compiledProjection, 'orthographic', 'The selected camera projection must reach the compiled camera');
  assert.equal(typeof compiledProjection === 'object' ? compiledProjection.orthographicScale : compiled.project.scenes[0].camera.orthoScale, 18);
  assert.equal(direction?.worldState?.id, 'workshop-day');
  assert.equal(compiled.project.worldStates?.[0]?.id, 'workshop-day', 'Compiled projects expose deduplicated world-state definitions');
  assert.equal(direction?.continuity?.characterStates?.[0]?.characterId, 'engineer');
  assert.equal(direction?.shots?.[0]?.assetInstructions?.[0]?.assetId, 'industrial-turbine');
  const continuedDirection = compiled.project.scenes[1].productionDirection;
  assert.equal(continuedDirection?.locationId, 'workshop-east', 'A continuing scene must inherit the previous location identity');
  assert.equal(continuedDirection?.heroObjectId, 'turbine-main', 'A continuing scene must retain the hero-object identity');
  assert.equal(continuedDirection?.lightingPreset, 'industrial-hard', 'A continuing scene must inherit lighting when it is not overridden');
  assert.equal(continuedDirection?.particleSignature, 'sparks', 'A continuing scene must inherit its environmental particle signature');
  assert.equal(continuedDirection?.worldState?.id, 'workshop-day', 'A continuing scene must retain its world-state identity');
  assert.equal(continuedDirection?.continuity?.characterStates?.[0]?.characterId, 'engineer', 'A continuing scene must retain character identity and state');
  assert.equal(continuedDirection?.continuity?.objectStates?.[0]?.objectId, 'turbine-main', 'A continuing scene must retain object identity and state');
  assert.deepEqual(direction?.shots?.[0], {
    id: 'turbine-insert',
    startMs: 0,
    durationMs: 2333,
    framing: 'insert',
    lensMm: 85,
    cameraAngle: 'low',
    cameraHeight: 'waist',
    movement: 'push-in',
    movementSpeed: 'slow',
    focusTarget: 'turbine control housing',
    projection: 'orthographic',
    orthographicScale: 18,
    assetInstructions: [{ assetId: 'industrial-turbine', purpose: 'hero mechanical subject', required: true }],
  });
  const compiledLayers = compiled.project.scenes[0].layers;
  assert.ok(
    compiledLayers.some(layer => layer.kind === 'particles' && layer.particlesConfig?.style === 'sparks'),
    'The AI particle signature must select the actual generated particle layer',
  );
  assert.ok(
    compiledLayers.some(layer => layer.kind === 'object-3d' && layer.threeConfig?.lightingPreset === 'industrial-hard'),
    'The AI lighting preset must reach the generated 3D object configuration',
  );
  const continuityObject = compiledLayers.find(layer => layer.kind === 'object-3d' && layer.groupId === 'turbine-main');
  assert.ok(continuityObject, 'The hero object must receive a stable continuity group identity');
  assert.equal(continuityObject?.visible, true);
  assert.ok(
    compiledLayers.some(layer => layer.kind === 'character' && layer.characterConfig?.characterId === 'engineer' && layer.characterConfig?.identitySeed === 42),
    'Character continuity must update the actual generated character rig',
  );
  const cameraTracks = compiled.project.scenes[0].camera.tracks;
  const lensTrack = cameraTracks.find(track => track.property === 'camFov');
  const heightTrack = cameraTracks.find(track => track.property === 'camPosY');
  assert.ok(lensTrack, 'AI lens focal length must compile into a real camera FOV track');
  assert.ok(heightTrack, 'AI camera height must compile into a real camera position track');
  assert.ok(
    Number(lensTrack.keyframes[0].value) < 30,
    'An 85mm lens must produce a narrower field of view than the default camera',
  );
  assert.equal(Number(heightTrack.keyframes[0].value), 3.8, 'Waist-height direction must position the camera at the waist-level preset');
  const narrationSegments = compiled.project.aiMeta?.narrationSegments ?? [];
  assert.equal(narrationSegments.length, compiled.project.scenes.length, 'Every compiled scene must have one provider-neutral narration segment');
  assert.equal(narrationSegments[0].sceneId, compiled.project.scenes[0].id);
  assert.equal(narrationSegments[0].startMs, 0);
  assert.equal(narrationSegments[0].text, scenePlan.narration);
  assert.equal(narrationSegments[0].language, 'English');
  assert.equal(narrationSegments[1].startMs, compiled.project.scenes[0].durationMs, 'Narration segments must align to cumulative project time');
  assert.ok(!compiled.project.audioTracks.some(track => track.role === 'voiceover'), 'A narration brief must not masquerade as a generated audio asset');
  assert.ok(MotionProjectSchema.safeParse(compiled.project).success);
});

test('AI visual beats accept bounded, timeline-offset 3D animation behaviors', () => {
  const beat = MotionAiVisualBeatSchema.parse({
    id: 'hero-model-motion',
    startOffsetMs: 2400,
    durationMs: 4200,
    purpose: 'reveal',
    visualEvent: 'A product model rotates into the hero frame.',
    threeAnimationBehaviors: [
      { type: 'rotate', axis: 'y', speed: 0.8, startOffsetMs: 200 },
      { type: 'entrance', durationMs: 700, fromScale: 0.7 },
      { type: 'explode', distance: 0.25, speed: 1.1 },
    ],
  });
  assert.equal(beat.threeAnimationBehaviors?.length, 3);
  assert.equal(beat.threeAnimationBehaviors?.[0].startOffsetMs, 200);
  assert.equal(MotionAiVisualBeatSchema.safeParse({
    ...beat,
    threeAnimationBehaviors: [{ type: 'pulse', amplitude: 1.2, speed: 1 }],
  }).success, false);
});

test('provided storyboard beat durations are normalized to the next beat boundary', () => {
  const plan = {
    id: 'beat-boundary-normalization',
    title: 'Beat boundary test',
    durationMs: 6000,
    archetype: 'hero-hook' as const,
    narration: 'A short explanation with two clear visual moments.',
    captionText: 'Two visual moments',
    visualDirection: 'Two distinct beats with no timeline overlap.',
    cameraMove: 'camera-push-in' as const,
    transition: 'fade' as const,
    requiredAssets: [],
    beats: [
      {
        id: 'beat-one',
        startOffsetMs: 0,
        durationMs: 5800,
        purpose: 'establish' as const,
        shotType: 'wide' as const,
        cameraAction: 'push-in' as const,
        visualEvent: 'Establish the subject',
      },
      {
        id: 'beat-two',
        startOffsetMs: 3000,
        durationMs: 5000,
        purpose: 'payoff' as const,
        shotType: 'close-up' as const,
        cameraAction: 'settle' as const,
        visualEvent: 'Resolve the subject',
      },
    ],
  };
  const beats = ensureSceneBeats(plan, 0);
  assert.equal(beats[0].startOffsetMs, 0);
  assert.equal(beats[0].durationMs, 3000);
  assert.equal(beats[1].startOffsetMs, 3000);
  assert.equal(beats[1].durationMs, 3000);
});

test('generated fallback beats rotate through distinct cinematic shot scales before repeating', () => {
  const plan = {
    id: 'shot-variety-test',
    title: 'A six-beat visual progression',
    durationMs: 18_000,
    archetype: 'hero-hook' as const,
    narration: 'A sequence that should move from context to detail and evidence.',
    captionText: 'A clear progression across six distinct visual moments.',
    visualDirection: 'Vary framing instead of repeating the same composition.',
    cameraMove: 'camera-push-in' as const,
    transition: 'fade' as const,
    requiredAssets: [],
  };
  const beats = ensureSceneBeats(plan, 0);
  assert.deepEqual(
    beats.slice(0, 6).map(beat => beat.shotType),
    ['wide', 'medium', 'insert', 'close-up', 'overhead', 'medium'],
  );
  assert.equal(new Set(beats.slice(0, 5).map(beat => beat.shotType)).size, 5);
});

test('short captions are distributed once instead of repeated across visual beats', () => {
  const plan = {
    id: 'short-caption-test',
    title: 'A short visual story',
    durationMs: 12_000,
    archetype: 'hero-hook' as const,
    narration: 'One clear idea moves forward.',
    captionText: 'One clear idea',
    visualDirection: 'A distinct visual progression across the scene.',
    cameraMove: 'camera-push-in' as const,
    transition: 'fade' as const,
    requiredAssets: [],
  };
  const beats = ensureSceneBeats(plan, 0);
  const captions = beats.map(beat => beat.captionChunk).filter(Boolean);
  assert.ok(captions.length > 1);
  assert.equal(new Set(captions).size, captions.length, 'A subtitle must not be duplicated across beats');
  assert.equal(captions.join(' '), 'One clear idea');
});

// ============================================================================
// 1. Visual Style Engine (11 Reference-Derived Families + Blending + Free-Text)
// ============================================================================

test('MOTION_STYLE_LIBRARY registers all 11 reference-derived visual style families and supports weighted blending', () => {
  assert.equal(MOTION_STYLE_LIBRARY.length, 11);
  const ids = new Set(MOTION_STYLE_LIBRARY.map(s => s.id));
  assert.equal(ids.size, 11);

  const blended = resolveMotionStyleSpec({
    primaryStyleId: 'paper-cutout-documentary',
    secondaryStyleId: 'cinematic-illustrated-realism',
    blendWeight: 0.3,
  });
  assert.ok(blended.name.includes('+'));
  assert.ok(blended.palette.bgPrimary.startsWith('#'));
  assert.ok(blended.palette.accent.startsWith('#'));

  const custom = resolveMotionStyleSpec({
    primaryStyleId: 'technical-3d-cutaway',
    customStylePrompt: 'Warm 1970s architectural blueprint with terracotta accents',
  });
  assert.ok(custom.name.toLowerCase().includes('custom') || custom.summary.toLowerCase().includes('terracotta'));
});

// ============================================================================
// 2. Strict SVG Sanitizer Security Tests
// ============================================================================

test('sanitizeSvgMarkup strips scripts, event handlers, foreignObject, and javascript URIs while keeping valid SVG', () => {
  const malicious = `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" onload="alert(1)">
      <script>alert('xss')</script>
      <foreignObject width="100" height="100"><body onload="evil()">hi</body></foreignObject>
      <a href="javascript:alert(2)"><rect x="10" y="10" width="80" height="80" fill="#38bdf8" onclick="bad()" /></a>
      <circle cx="100" cy="100" r="30" fill="#10b981" />
    </svg>
  `;
  const clean = sanitizeSvgMarkup(malicious);
  assert.ok(clean, 'Expected valid SVG shell to survive sanitization');
  assert.ok(!/<script/i.test(clean));
  assert.ok(!/foreignObject/i.test(clean));
  assert.ok(!/onload=/i.test(clean));
  assert.ok(!/onclick=/i.test(clean));
  assert.ok(!/javascript:/i.test(clean));
  assert.ok(clean.includes('<circle'));
  assert.ok(clean.includes('<rect'));
});

test('generated SVG sanitization blocks external resources, CSS URLs, embedded images and animated active content', () => {
  const malicious = `<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg" xml:base="https://attacker.example/"><style>@import url(https://attacker.example/a.css);</style><image href="data:image/png;base64,AAAA"/><rect width="80" height="80" style="fill:url(https://attacker.example/paint.svg#x)" fill="url(https://attacker.example/gradient.svg)"/><use href="#safe-symbol"/><animate attributeName="x" from="0" to="100"/></svg>`;
  const clean = sanitizeSvgMarkup(malicious);
  assert.ok(clean.includes('<rect'));
  assert.ok(clean.includes('href="#safe-symbol"'));
  assert.ok(!/https?:\/\/attacker\.example|data:image|url\(|@import|<image|<animate|xml:base|style=/i.test(clean));
});

// ============================================================================
// 3. Timeline Extensions: Stepped Easing, Narration Duration, Audio Ducking
// ============================================================================

test('stepped easing quantizes progress and audio ducking lowers music during voiceover', () => {
  const s1 = applyEasing(0.11, 'stepped');
  const s2 = applyEasing(0.14, 'stepped');
  assert.equal(s1, s2, 'Nearby values within a stepped bucket should quantize identically');
  assert.equal(applyEasing(0, 'stepped'), 0);
  assert.equal(applyEasing(1, 'stepped'), 1);

  const dur = estimateNarrationDurationMs('This is a sample narration sentence with twelve clear words for timing.');
  assert.ok(dur >= 3000 && dur <= 12000);

  const musicTrack = {
    id: 'music-1',
    name: 'Bed',
    src: 'r2://bed.mp3',
    role: 'music' as const,
    startMs: 0,
    durationMs: 30_000,
    volume: 0.5,
    fadeInMs: 0,
    fadeOutMs: 0,
    muted: false,
    duckingDb: -12,
  };
  const voTrack = {
    id: 'vo-1',
    name: 'VO',
    src: 'r2://vo.mp3',
    role: 'voiceover' as const,
    startMs: 5000,
    durationMs: 5000,
    volume: 1,
    fadeInMs: 0,
    fadeOutMs: 0,
    muted: false,
  };
  const unducked = computeAudioTrackGainWithDucking(musicTrack, [musicTrack, voTrack], 2000);
  const ducked = computeAudioTrackGainWithDucking(musicTrack, [musicTrack, voTrack], 7000);
  assert.ok(ducked < unducked * 0.5, `Expected music gain to duck during voiceover (${ducked} < ${unducked})`);
});

// ============================================================================
// 4. Server Export Safety Budget & Chromium Feature Detection
// ============================================================================

test('computeSafeMotionExportConfig keeps 120s 9:16 30fps well under 85% pixel budget and detects new native primitives', () => {
  const clientSafe = computeSafeExportDimensionsClient({ aspectRatio: '9:16', durationSec: 120, fps: 30 });
  const serverSafe = computeSafeMotionExportConfig({ aspectRatio: '9:16', durationSec: 120, fps: 30 });
  assert.equal(clientSafe.width, 720);
  assert.equal(clientSafe.height, 1280);
  assert.ok(clientSafe.budgetUsageRatio <= 0.85, `Expected <= 0.85 budget ratio, got ${clientSafe.budgetUsageRatio}`);
  assert.equal(serverSafe.width, 720);
  assert.equal(serverSafe.height, 1280);

  const sampleProject = buildCuratedStoryProject('story-01-same-medicine-different-prices');
  const features = detectFeaturesRequiringChromium(sampleProject);
  assert.ok(features.length > 0, 'New native primitives/textures should register for Chromium parity rendering');
});

// ============================================================================
// 5. All 21 Curated Stories: Schema, Duration, Grounding & Style Override
// ============================================================================

test('All 21 curated stories compile natively to valid dual-aspect (9:16 + 16:9) MotionProjects with natural pacing & strict grounding', () => {
  assert.equal(MOTION_CURATED_STORIES.length, 21);
  const carefluxStories = MOTION_CURATED_STORIES.filter(s => s.category === 'careflux');
  const quizareStories = MOTION_CURATED_STORIES.filter(s => s.category === 'quizare');
  const generalStories = MOTION_CURATED_STORIES.filter(s => s.category === 'general');
  assert.equal(carefluxStories.length, 5);
  assert.equal(quizareStories.length, 3);
  assert.equal(generalStories.length, 13);

  for (const story of MOTION_CURATED_STORIES) {
    // Structural pacing & anti-repetition checks on story blueprint
    assert.ok(story.scenes.length >= 6 && story.scenes.length <= 10, `Story ${story.number} must have 6–10 scenes`);
    for (let i = 0; i < story.scenes.length; i++) {
      const sc = story.scenes[i];
      assert.ok(sc.environmentPreset, `Story ${story.number} ${sc.id} must specify an environmentPreset`);
      assert.ok(sc.beats && sc.beats.length >= 2, `Story ${story.number} ${sc.id} must define >= 2 timed beats`);
      if (story.id !== 'story-21-the-accidental-discovery') {
        assert.ok(sc.durationMs >= 5500 && sc.durationMs <= 14500, `Story ${story.number} ${sc.id} duration (${sc.durationMs}ms) must be naturally paced`);
      }
      if (i > 0) {
        assert.notEqual(
          sc.archetype,
          story.scenes[i - 1].archetype,
          `Story ${story.number} has consecutive duplicate archetype ${sc.archetype} on ${story.scenes[i - 1].id} -> ${sc.id}`,
        );
      }
    }

    for (const aspectRatio of ['9:16', '16:9'] as const) {
      const project = buildCuratedStoryProject(story.id, undefined, undefined, aspectRatio);
      const parsed = MotionProjectSchema.safeParse(project);
      assert.ok(
        parsed.success,
        `Story ${story.number} (${aspectRatio}) failed schema validation: ${!parsed.success ? parsed.error.message : ''}`,
      );

      const totalMs = getProjectDurationMs(project);
      assert.ok(
        totalMs >= 55_000 && totalMs <= 105_000,
        `Story ${story.number} (${aspectRatio}) should have natural narration-driven duration 55–105s (got ${totalMs}ms)`,
      );
      if (aspectRatio === '9:16') {
        assert.ok(project.width >= 720 && project.height >= 1280 && project.height > project.width, `Story ${story.number} (9:16) expected portrait HD dimensions, got ${project.width}x${project.height}`);
      } else {
        assert.ok(project.width >= 1280 && project.height >= 720 && project.width > project.height, `Story ${story.number} (16:9) expected landscape HD dimensions, got ${project.width}x${project.height}`);
      }
      assert.equal(project.fps, 30);
      assert.ok(project.aspectVariants?.['9:16'] && project.aspectVariants?.['16:9'], `Story ${story.number} must store both independent aspect variants`);

      // Ensure no blob: URLs exist anywhere in compiled templates
      const serialized = JSON.stringify(project);
      assert.ok(!serialized.includes('blob:'), `Story ${story.number} (${aspectRatio}) must not contain blob: URLs`);

      // Ensure frame evaluation succeeds cleanly at start, quarter, midpoint, and near end
      for (const frac of [0, 0.25, 0.5, 0.95]) {
        const frame = evaluateMotionProjectAtTime(project, Math.round(totalMs * frac));
        assert.ok(frame.activeScene.scene.layers.length >= 2);
      }
    }

    // Verify Restyle-with-AI brief helper preserves sourceStoryId & grounding note
    const brief = buildCuratedStoryBrief(story.id, 'paper-cutout-documentary', '16:9');
    assert.equal(brief.sourceStoryId, story.id);
    assert.equal(brief.primaryStyleId, 'paper-cutout-documentary');
    assert.equal(brief.aspectRatio, '16:9');
    assert.ok(brief.prompt.includes(story.title));
  }

  // Domain grounding checks: Careflux / Wellivox Story 05 (Human Pharmacist)
  const story05 = MOTION_CURATED_STORIES.find(s => s.number === '05')!;
  assert.match(story05.fullScript, /qualified human pharmacists/i);
  assert.match(story05.fullScript, /not delegated to autonomous AI/i);
  assert.match(story05.fullScript, /immediate hospital care/i);

  // Domain grounding checks: QUIZARE Stories 06–07
  const story06 = MOTION_CURATED_STORIES.find(s => s.number === '06')!;
  assert.match(story06.fullScript, /independent review/i);
  assert.match(story06.fullScript, /not a shortcut to a professional licence/i);

  const story07 = MOTION_CURATED_STORIES.find(s => s.number === '07')!;
  assert.match(story07.fullScript, /does not rely on webcam or microphone surveillance/i);

  // Verify instant $0 style override works cleanly on any curated story
  const restyled = buildCuratedStoryProject('story-01-same-medicine-different-prices', 'proj-test', 'paper-cutout-documentary');
  assert.equal(restyled.id, 'proj-test');
  assert.equal(restyled.scenes[0].background.kind, 'paper');
  assert.equal(restyled.scenes[0].effects?.textureOverlay, 'risograph');
});

// ============================================================================
// 6. General-Purpose Prompt-to-Video Verification (5 Completely Novel Topics)
// ============================================================================

const NOVEL_PROMPTS: Array<{
  topic: string;
  brief: MotionAiBrief;
  mockTitle: string;
}> = [
  {
    topic: 'Aircraft Black Box',
    mockTitle: 'Inside an Aircraft Black Box',
    brief: {
      prompt: 'Explain how an aircraft flight data recorder survives crashes, why it is painted orange, and how its underwater beacon works.',
      primaryStyleId: 'technical-3d-cutaway',
      durationSec: 60,
      aspectRatio: '9:16',
      fps: 30,
      language: 'English',
      narrationTone: 'technical',
    },
  },
  {
    topic: 'Human Digestive System',
    mockTitle: 'The 9-Meter Journey of a Bite of Food',
    brief: {
      prompt: 'Create a friendly animated science explainer tracing a bite of food from mouth to stomach to intestines.',
      primaryStyleId: 'playful-2d-character',
      durationSec: 60,
      aspectRatio: '9:16',
      fps: 30,
      language: 'English',
      narrationTone: 'friendly',
    },
  },
  {
    topic: 'Abandoned Alpine Railway',
    mockTitle: 'The Forgotten 1912 Alpine Line',
    brief: {
      prompt: 'Documentary about a forgotten high-altitude alpine railway built in 1912 and abandoned after winter avalanches.',
      primaryStyleId: 'paper-cutout-documentary',
      secondaryStyleId: 'atmospheric-documentary',
      blendWeight: 0.3,
      durationSec: 90,
      aspectRatio: '16:9',
      fps: 24,
      language: 'English',
      narrationTone: 'documentary',
    },
  },
  {
    topic: 'Noise-Cancelling Headphones',
    mockTitle: 'How Silence Is Engineered',
    brief: {
      prompt: 'Minimal studio explainer showing how active noise-cancelling headphones invert cabin sound waves.',
      primaryStyleId: 'minimal-object-studio',
      durationSec: 45,
      aspectRatio: '1:1',
      fps: 30,
      language: 'English',
      narrationTone: 'editorial',
    },
  },
  {
    topic: 'Deep-Sea Hydrothermal Vents',
    mockTitle: 'Life Without Sunlight at 3,000 Meters',
    brief: {
      prompt: 'Explore deep-sea hydrothermal vents 3,000 meters down where chemosynthesis powers thriving ocean chimneys.',
      primaryStyleId: 'dark-noir-suspense',
      customStylePrompt: 'Bioluminescent deep-sea editorial cyan accents over volcanic obsidian',
      durationSec: 60,
      aspectRatio: '9:16',
      fps: 30,
      language: 'English',
      narrationTone: 'dramatic',
    },
  },
];

function createMockGeminiDirectorClient(mockTitle: string, sceneCount = 6) {
  const archetypes = [
    'hero-hook',
    'cutaway-cross-section',
    'character-explainer',
    'comparison-split',
    'data-telemetry',
    'cinematic-finale',
  ] as const;

  return {
    models: {
      async generateContent() {
        const scenes = Array.from({ length: sceneCount }, (_, idx) => ({
          id: `s${idx + 1}`,
          title: `${mockTitle} — Beat ${idx + 1}`,
          kicker: `CHAPTER 0${idx + 1}`,
          durationMs: 10_000,
          archetype: archetypes[idx % archetypes.length],
          narration: `Narration segment ${idx + 1} explaining ${mockTitle} with clear visual pacing and concrete facts.`,
          captionText: `${mockTitle}: key insight ${idx + 1}.`,
          visualDirection: `Distinct native composition for beat ${idx + 1} of ${mockTitle}.`,
          cameraMove: idx % 2 === 0 ? 'camera-push-in' : 'camera-pan',
          transition: idx % 2 === 0 ? 'fade' : 'iris-wipe',
          requiredAssets: [`asset-${idx + 1}`],
          characterId: idx === 2 ? 'guide' : undefined,
          characterPose: idx === 2 ? 'present' : undefined,
          characterExpression: idx === 2 ? 'curious' : undefined,
          cutawayStrata:
            idx === 1
              ? [
                  { label: 'Outer Layer', sublabel: 'Protective shell', color: '#0284c7', ratio: 0.35, pattern: 'grid' },
                  { label: 'Core Mechanism', sublabel: 'Primary active assembly', color: '#10b981', ratio: 0.65, pattern: 'circuit' },
                ]
              : undefined,
          comparisonCards:
            idx === 3
              ? [
                  { title: 'Condition A', detail: 'Baseline observation', badge: 'BEFORE', color: '#38bdf8' },
                  { title: 'Condition B', detail: 'Transformed state', badge: 'AFTER', color: '#f59e0b' },
                ]
              : undefined,
          metricLabel: idx === 4 ? 'MEASURED OUTPUT' : undefined,
          metricFrom: idx === 4 ? 0 : undefined,
          metricTo: idx === 4 ? 95 : undefined,
          metricUnit: idx === 4 ? '%' : undefined,
        }));

        return {
          text: JSON.stringify({
            title: mockTitle,
            hook: `Discover the hidden engineering behind ${mockTitle}.`,
            logline: `A visual deep dive into ${mockTitle}.`,
            productionBible: {
              palette: ['#0b1220', '#38bdf8', '#10b981', '#f59e0b', '#f8fafc'],
              lighting: 'Crisp studio directional lighting with high focal contrast.',
              cameraMotif: 'Measured push-ins and clean lateral reveals.',
              soundDesign: 'Subtle tonal pulse and crisp transition cues.',
              characters: [
                {
                  id: 'guide',
                  name: 'Narrator Guide',
                  role: 'Explains each stage clearly',
                  style: 'minimal-editorial',
                  primaryColor: '#38bdf8',
                  secondaryColor: '#0f172a',
                  accentColor: '#f59e0b',
                  prop: 'magnifier',
                },
              ],
            },
            scenes,
          }),
        };
      },
    },
  };
}

test('Gemini storyboard schema accepts up to 24 normalized narrative scenes', async () => {
  const brief = {
    prompt: 'A long-form documentary with distinct narrative developments.',
    primaryStyleId: 'technical-3d-cutaway',
    durationSec: 180,
    aspectRatio: '16:9' as const,
    fps: 30 as const,
    language: 'English',
    narrationTone: 'documentary' as const,
  };
  const client = createMockGeminiDirectorClient('Twenty-Four Scene Story', 15) as unknown as NonNullable<
    Parameters<typeof generateMotionStoryboardWithGemini>[1]
  >['client'];
  const { storyboard } = await generateMotionStoryboardWithGemini(brief, {
    client,
    model: 'gemini-4-hydrogen',
    bypassCache: true,
  });
  const extended = {
    ...storyboard,
    scenes: [
      ...storyboard.scenes,
      ...storyboard.scenes.slice(0, 9).map((scene, index) => ({ ...scene, id: `extended-${index + 1}` })),
    ],
  };
  assert.equal(MotionAiStoryboardSchema.parse(extended).scenes.length, 24);
  assert.equal(storyboard.visualFingerprint?.length, 14);
  assert.ok(typeof storyboard.visualDiversityScore === 'number');
});

test('Gemini storyboard generation rejects fewer scenes than the requested narrative scene count', async () => {
  const brief = {
    prompt: 'Explain how a complex process unfolds over time.',
    primaryStyleId: 'technical-3d-cutaway',
    durationSec: 60,
    aspectRatio: '9:16' as const,
    fps: 30 as const,
    language: 'English',
    narrationTone: 'documentary' as const,
  };
  const underproducedClient = createMockGeminiDirectorClient('Underproduced Story', 4) as unknown as NonNullable<
    Parameters<typeof generateMotionStoryboardWithGemini>[1]
  >['client'];
  await assert.rejects(
    generateMotionStoryboardWithGemini(brief, { client: underproducedClient, model: 'gemini-4-hydrogen', bypassCache: true }),
    /INVALID_STORY_SCENE_COUNT: expected 5 distinct scenes, received 4/,
  );
});

test('General-purpose Gemini director + compiler generates valid, editable, multi-archetype MotionProjects across 5 novel topics', async () => {
  for (const sample of NOVEL_PROMPTS) {
    const requiredScenes = Math.max(5, Math.min(10, Math.round(sample.brief.durationSec / 12))); 
    const mockClient = createMockGeminiDirectorClient(sample.mockTitle, requiredScenes) as unknown as NonNullable<
      Parameters<typeof generateMotionStoryboardWithGemini>[1]
    >['client'];
    const { storyboard } = await generateMotionStoryboardWithGemini(sample.brief, {
      client: mockClient,
      model: 'gemini-4-hydrogen',
      bypassCache: true,
    });

    assert.equal(storyboard.title, sample.mockTitle);
    assert.equal(storyboard.scenes.length, requiredScenes);

    const { project, warnings } = compileStoryboardToMotionProject(storyboard, {
      prompt: sample.brief.prompt,
      modelUsed: 'gemini-4-hydrogen',
    });

    const parsed = MotionProjectSchema.safeParse(project);
    assert.ok(parsed.success, `${sample.topic} failed schema validation`);
    assert.equal(project.scenes.length, requiredScenes);
    assert.equal(project.aiMeta?.prompt, sample.brief.prompt);
    assert.equal(project.aiMeta?.primaryStyleId, sample.brief.primaryStyleId);

    // Ensure non-flattened editable layers exist in every scene (never a single flat image/video)
    for (const scene of project.scenes) {
      assert.ok(scene.layers.length >= 3, `${sample.topic} scene "${scene.name}" should contain multiple editable layers`);
      assert.ok(scene.layers.some(l => l.kind === 'text'), 'Every scene must keep editable typography');
    }

    // Quality Gate normalizer leaves project valid
    const validated = validateAndNormalizeMotionProject(project);
    assert.ok(MotionProjectSchema.safeParse(validated.project).success);
    assert.ok(Array.isArray(warnings));
  }
});

test('reviseMotionProjectWithGemini applies scoped scene edits without mutating other scenes or flattening layers', async () => {
  const baseProject: MotionProject = buildCuratedStoryProject('story-10-how-phone-knows-where-you-are');
  const targetScene = baseProject.scenes[1];
  const untouchedSceneBefore = JSON.stringify(baseProject.scenes[0]);

  const mockReviseClient = {
    models: {
      async generateContent() {
        return {
          text: JSON.stringify({
            summary: 'Tightened pacing on scene 2 and switched transition to whip-pan.',
            scenePatches: [
              {
                sceneId: targetScene.id,
                durationMs: 12_000,
                transition: 'whip-pan',
                secondaryColor: '#f59e0b',
              },
            ],
          }),
        };
      },
    },
  } as unknown as NonNullable<Parameters<typeof reviseMotionProjectWithGemini>[1]>['client'];

  const result = await reviseMotionProjectWithGemini(
    {
      project: baseProject,
      scope: 'scene',
      activeSceneId: targetScene.id,
      instruction: 'Make scene 2 punchier with a whip-pan transition and amber accent.',
    },
    { client: mockReviseClient, model: 'gemini-4-hydrogen' },
  );

  assert.ok(MotionProjectSchema.safeParse(result.project).success);
  assert.equal(result.project.scenes[1].durationMs, 12_000);
  assert.equal(result.project.scenes[1].transition, 'whip-pan');
  assert.equal(result.project.scenes[1].background.secondaryColor, '#f59e0b');
  assert.equal(JSON.stringify(result.project.scenes[0]), untouchedSceneBefore, 'Untouched scene 1 must remain intact');
  assert.ok(result.project.scenes[1].layers.length === targetScene.layers.length, 'Existing editable layers must be preserved');
});

// ============================================================================
// 7. Visual Stagnation Detection, Dual-Format 9:16 vs 16:9, & New Native Primitives
// ============================================================================

test('analyzeMotionProjectVisualQa passes all 42 beat-directed story variants (9:16 + 16:9) and reliably catches artificially stagnant slides', () => {
  // All 21 curated stories in BOTH native 9:16 and 16:9 (42 productions) must pass visual QA with zero errors
  for (const story of MOTION_CURATED_STORIES) {
    for (const aspectRatio of ['9:16', '16:9'] as const) {
      const project = buildCuratedStoryProject(story.id, undefined, undefined, aspectRatio);
      const report = analyzeMotionProjectVisualQa(project);
      assert.equal(
        report.passed,
        true,
        `Curated story ${story.number} (${aspectRatio}) failed visual QA: ${report.issues.map(i => i.message).join('; ')}`,
      );
      assert.ok(
        report.maxStaticGapMs <= 4500,
        `Story ${story.number} (${aspectRatio}) exceeded 4.5s static gap (${report.maxStaticGapMs}ms)`,
      );
      assert.ok(
        report.averageBeatsPerScene >= 2,
        `Story ${story.number} (${aspectRatio}) must have multi-beat progression`,
      );
    }
  }

  // Construct an artificially stagnant 12s static slide (even with ambient particles!) and confirm QA catches it
  const nowIso = '2026-12-13T00:00:00.000Z';
  const stagnantProject: MotionProject = {
    schemaVersion: 1,
    id: 'stagnant-slide-test',
    title: 'Stagnant Slide',
    createdAt: nowIso,
    updatedAt: nowIso,
    revision: 1,
    aspectRatio: '16:9',
    width: 1280,
    height: 720,
    fps: 30,
    assets: [],
    audioTracks: [],
    scenes: [
      {
        id: 'scene-stagnant',
        name: 'Frozen Slide',
        durationMs: 12_000,
        transition: 'none',
        transitionDurationMs: 0,
        background: { kind: 'solid', color: '#0f172a', secondaryColor: '#0f172a' },
        camera: {
          x: 0,
          y: 0,
          zoom: 1,
          rotation: 0,
          posX: 0,
          posY: 0,
          posZ: 7,
          targetX: 0,
          targetY: 0,
          targetZ: 0,
          fov: 42,
          tracks: [],
        },
        layers: [
          {
            id: 'amb-particles',
            name: 'Ambient Dust',
            kind: 'particles',
            visible: true,
            locked: false,
            zIndex: 1,
            startMs: 0,
            endMs: 12_000,
            x: 640,
            y: 360,
            width: 1280,
            height: 720,
            scaleX: 1,
            scaleY: 1,
            rotation: 0,
            opacity: 0.6,
            anchorX: 0.5,
            anchorY: 0.5,
            shadow: createDefaultShadow(false),
            clipOverflow: false,
            blur: 0,
            color: '#38bdf8',
            backgroundColor: 'transparent',
            borderColor: 'transparent',
            borderWidth: 0,
            borderRadius: 0,
            blendMode: 'source-over',
            mask: 'none',
            tracks: [],
            particlesConfig: { style: 'dust', count: 20, speed: 0.6, seed: 7, color: '#38bdf8' },
          },
          {
            id: 'static-title',
            name: 'Static Title',
            kind: 'text',
            visible: true,
            locked: false,
            zIndex: 5,
            startMs: 0,
            endMs: 12_000,
            x: 640,
            y: 360,
            width: 600,
            height: 80,
            scaleX: 1,
            scaleY: 1,
            rotation: 0,
            opacity: 1,
            anchorX: 0.5,
            anchorY: 0.5,
            shadow: createDefaultShadow(false),
            clipOverflow: false,
            blur: 0,
            color: '#f8fafc',
            backgroundColor: 'transparent',
            borderColor: 'transparent',
            borderWidth: 0,
            borderRadius: 0,
            blendMode: 'source-over',
            mask: 'none',
            tracks: [],
            textConfig: {
              content: 'Static slide with no beats',
              fontFamily: 'Plus Jakarta Sans',
              fontSize: 42,
              fontWeight: 700,
              align: 'center',
              letterSpacing: 0,
              lineHeight: 1.2,
              revealMode: 'none',
              uppercase: false,
            },
          },
        ],
      },
    ],
  };

  assert.ok(MotionProjectSchema.safeParse(stagnantProject).success, 'Stagnant slide fixture must be schema-valid');

  const stagnantReport = analyzeMotionProjectVisualQa(stagnantProject);
  assert.equal(stagnantReport.passed, false, 'Stagnant 12s slide with only ambient particles must fail visual QA');
  assert.ok(
    stagnantReport.issues.some(i => i.code === 'VISUAL_STAGNATION'),
    'Stagnant slide must trigger VISUAL_STAGNATION error',
  );

  // Verify pixel delta helper distinguishes identical vs changed RGBA buffers
  const bufA = new Uint8Array([10, 20, 30, 255, 10, 20, 30, 255]);
  const bufB = new Uint8Array([10, 20, 30, 255, 220, 180, 140, 255]);
  assert.equal(computePixelBufferDelta(bufA, bufA), 0);
  assert.equal(computePixelBufferDelta(bufA, bufB), 0.5);
});

test('recompileStoryboardForAspectRatio builds independent native 16:9 and 9:16 cinematography with distinct staging', async () => {
  const sample = NOVEL_PROMPTS[2]; // 16:9 documentary
  const requiredScenes = Math.max(5, Math.min(10, Math.round(sample.brief.durationSec / 12)));
  const mockClient = createMockGeminiDirectorClient(sample.mockTitle, requiredScenes) as unknown as NonNullable<
    Parameters<typeof generateMotionStoryboardWithGemini>[1]
  >['client'];
  const { storyboard } = await generateMotionStoryboardWithGemini(sample.brief, {
    client: mockClient,
    model: 'gemini-4-hydrogen',
    bypassCache: true,
  });

  const { project: wideProj } = recompileStoryboardForAspectRatio(storyboard, '16:9');
  const { project: vertProj } = recompileStoryboardForAspectRatio(storyboard, '9:16');

  assert.ok(MotionProjectSchema.safeParse(wideProj).success, '16:9 project must validate');
  assert.ok(MotionProjectSchema.safeParse(vertProj).success, '9:16 project must validate');
  assert.ok(wideProj.width > wideProj.height, '16:9 dimensions must be landscape');
  assert.ok(vertProj.height > vertProj.width, '9:16 dimensions must be portrait');

  // Verify independent layout & cinematography rather than uniform scaling
  const wideScene0 = wideProj.scenes[0];
  const vertScene0 = vertProj.scenes[0];
  assert.notEqual(
    wideScene0.layers[0]?.width,
    vertScene0.layers[0]?.width,
    'Environment/stage geometry must adapt natively between 16:9 and 9:16',
  );
  assert.ok(wideScene0.camera.tracks.length > 0 && vertScene0.camera.tracks.length > 0, 'Both formats must carry beat camera tracks');

  assert.equal(analyzeMotionProjectVisualQa(wideProj).passed, true, '16:9 production must pass visual QA');
  const vertQa = analyzeMotionProjectVisualQa(vertProj);
  assert.equal(vertQa.passed, true, `9:16 production must pass visual QA: ${vertQa.summary}; ${vertQa.issues.map(issue => `${issue.code}: ${issue.message}`).join(' | ')}`);
});

test('New native primitives (environment, timeline-ribbon, regional maps, new 3D models) validate and trigger Chromium detection', () => {
  const nowIso = '2026-12-13T00:00:00.000Z';
  const richProject: MotionProject = {
    schemaVersion: 1,
    id: 'rich-primitives-test',
    title: 'Rich Native Primitives',
    createdAt: nowIso,
    updatedAt: nowIso,
    revision: 1,
    aspectRatio: '16:9',
    width: 1280,
    height: 720,
    fps: 30,
    assets: [],
    audioTracks: [],
    scenes: [
      {
        id: 'scene-rich',
        name: 'World & Timeline',
        durationMs: 8000,
        transition: 'fade',
        transitionDurationMs: 400,
        background: { kind: 'gradient', color: '#0b1220', secondaryColor: '#1e293b' },
        camera: {
          x: 0,
          y: 0,
          zoom: 1,
          rotation: 0,
          posX: 0,
          posY: 0,
          posZ: 7,
          targetX: 0,
          targetY: 0,
          targetZ: 0,
          fov: 42,
          tracks: [
            {
              id: 'cam-z',
              property: 'camZoom',
              keyframes: [
                { id: 'k1', timeMs: 0, value: 1.0, easing: 'ease-out' },
                { id: 'k2', timeMs: 4000, value: 1.08, easing: 'ease-in-out' },
                { id: 'k3', timeMs: 8000, value: 1.15, easing: 'ease-out' },
              ],
            },
          ],
        },
        layers: [
          {
            id: 'env-1',
            name: 'Coastal Harbor',
            kind: 'environment',
            visible: true,
            locked: false,
            zIndex: 1,
            startMs: 0,
            endMs: 8000,
            x: 640,
            y: 360,
            width: 1280,
            height: 720,
            scaleX: 1,
            scaleY: 1,
            rotation: 0,
            opacity: 1,
            anchorX: 0.5,
            anchorY: 0.5,
            shadow: createDefaultShadow(false),
            clipOverflow: false,
            blur: 0,
            color: '#38bdf8',
            backgroundColor: 'transparent',
            borderColor: 'transparent',
            borderWidth: 0,
            borderRadius: 0,
            blendMode: 'source-over',
            mask: 'none',
            tracks: [],
            environmentConfig: { preset: 'coastal-horizon', timeOfDay: 'dusk', accentColor: '#f59e0b' },
          },
          {
            id: 'timeline-1',
            name: 'Chronology',
            kind: 'timeline-ribbon',
            visible: true,
            locked: false,
            zIndex: 10,
            startMs: 0,
            endMs: 8000,
            x: 640,
            y: 160,
            width: 1080,
            height: 120,
            scaleX: 1,
            scaleY: 1,
            rotation: 0,
            opacity: 1,
            anchorX: 0.5,
            anchorY: 0.5,
            shadow: createDefaultShadow(false),
            clipOverflow: false,
            blur: 0,
            color: '#f8fafc',
            backgroundColor: 'transparent',
            borderColor: 'transparent',
            borderWidth: 0,
            borderRadius: 0,
            blendMode: 'source-over',
            mask: 'none',
            tracks: [
              {
                id: 'tl-rev',
                property: 'revealProgress',
                keyframes: [
                  { id: 'tl1', timeMs: 0, value: 0.1, easing: 'ease-out' },
                  { id: 'tl2', timeMs: 6000, value: 1, easing: 'ease-out' },
                ],
              },
            ],
            timelineConfig: {
              orientation: 'horizontal',
              accentColor: '#f59e0b',
              events: [
                { date: '1960', label: 'Milestone A' },
                { date: '1970', label: 'Milestone B', highlight: true },
              ],
            },
          },
          {
            id: 'map-wa',
            name: 'West Africa Map',
            kind: 'map-2d',
            visible: true,
            locked: false,
            zIndex: 8,
            startMs: 0,
            endMs: 8000,
            x: 420,
            y: 440,
            width: 560,
            height: 360,
            scaleX: 1,
            scaleY: 1,
            rotation: 0,
            opacity: 1,
            anchorX: 0.5,
            anchorY: 0.5,
            shadow: createDefaultShadow(false),
            clipOverflow: false,
            blur: 0,
            color: '#38bdf8',
            backgroundColor: 'transparent',
            borderColor: 'transparent',
            borderWidth: 0,
            borderRadius: 12,
            blendMode: 'source-over',
            mask: 'none',
            tracks: [],
            mapConfig: {
              style: 'dark-radar',
              region: 'west-africa',
              highlightCountries: [{ code: 'NG', fill: '#10b981' }],
              routes: [{ id: 'r1', fromLon: 3.38, fromLat: 6.52, toLon: -0.19, toLat: 5.6, color: '#f59e0b', label: 'LAGOS-ACCRA' }],
              pins: [{ id: 'p1', lon: 3.38, lat: 6.52, label: 'LAGOS', color: '#f59e0b' }],
            },
          },
          {
            id: 'obj-mol',
            name: '3D Molecule',
            kind: 'object-3d',
            visible: true,
            locked: false,
            zIndex: 12,
            startMs: 1500,
            endMs: 8000,
            x: 960,
            y: 440,
            width: 320,
            height: 320,
            scaleX: 1,
            scaleY: 1,
            rotation: 0,
            opacity: 1,
            anchorX: 0.5,
            anchorY: 0.5,
            shadow: createDefaultShadow(false),
            clipOverflow: false,
            blur: 0,
            color: '#38bdf8',
            backgroundColor: 'transparent',
            borderColor: 'transparent',
            borderWidth: 0,
            borderRadius: 0,
            blendMode: 'source-over',
            mask: 'none',
            tracks: [],
            threeConfig: { primitive: 'medical-molecule', accentColor: '#10b981', spinSpeed: 0.7 },
          },
        ],
      },
    ],
  };

  const parsed = MotionProjectSchema.safeParse(richProject);
  assert.ok(parsed.success, `Rich native primitives failed schema validation: ${!parsed.success ? parsed.error.message : ''}`);

  const frame = evaluateMotionProjectAtTime(richProject, 4000);
  assert.equal(frame.activeScene.layers.length, 4);

  const features = detectFeaturesRequiringChromium(richProject);
  assert.ok(features.length >= 2, 'Environment, timeline-ribbon, and 3D primitives should trigger Chromium parity rendering');
});

// ============================================================================
// 8. Adversarial Visual-Retention QA Stagnation & Focal Collision Audit Suite
// ============================================================================

function makeStagnantProbeProject(
  id: string,
  extraLayers: MotionProject['scenes'][0]['layers'],
  cameraTracks: MotionProject['scenes'][0]['camera']['tracks'] = [],
): MotionProject {
  const nowIso = '2026-12-13T00:00:00.000Z';
  return {
    schemaVersion: 1,
    id,
    title: id,
    createdAt: nowIso,
    updatedAt: nowIso,
    revision: 1,
    aspectRatio: '16:9',
    width: 1280,
    height: 720,
    fps: 30,
    assets: [],
    audioTracks: [],
    scenes: [
      {
        id: `${id}-s1`,
        name: 'Stagnant Probe Scene',
        durationMs: 12_000,
        transition: 'none',
        transitionDurationMs: 0,
        background: { kind: 'solid', color: '#0b1220', secondaryColor: '#0b1220' },
        camera: {
          x: 0,
          y: 0,
          zoom: 1,
          rotation: 0,
          posX: 0,
          posY: 0,
          posZ: 7,
          targetX: 0,
          targetY: 0,
          targetZ: 0,
          fov: 42,
          tracks: cameraTracks,
        },
        layers: [
          {
            id: `${id}-title`,
            name: 'Static Title',
            kind: 'text',
            visible: true,
            locked: false,
            zIndex: 10,
            startMs: 0,
            endMs: 12_000,
            x: 640,
            y: 160,
            width: 720,
            height: 70,
            scaleX: 1,
            scaleY: 1,
            rotation: 0,
            opacity: 1,
            anchorX: 0.5,
            anchorY: 0.5,
            shadow: createDefaultShadow(false),
            clipOverflow: false,
            blur: 0,
            color: '#f8fafc',
            backgroundColor: 'transparent',
            borderColor: 'transparent',
            borderWidth: 0,
            borderRadius: 0,
            blendMode: 'source-over',
            mask: 'none',
            tracks: [],
            textConfig: {
              content: 'Frozen Stage Headline',
              fontFamily: 'Plus Jakarta Sans',
              fontSize: 40,
              fontWeight: 700,
              align: 'center',
              letterSpacing: 0,
              lineHeight: 1.2,
              revealMode: 'none',
              uppercase: false,
            },
          },
          ...extraLayers,
        ],
      },
    ],
  };
}

test('Adversarial QA rejects genuinely stagnant 12s footage despite camera drift, particles, subtitles, float motion, or static cards/maps', () => {
  // Probe 1: Camera-only Ken Burns zoom & pan on a frozen slide
  const cameraOnly = makeStagnantProbeProject('probe-camera-only', [], [
    {
      id: 'cam-z',
      property: 'camZoom',
      keyframes: [
        { id: 'k1', timeMs: 0, value: 1.0, easing: 'linear' },
        { id: 'k2', timeMs: 12_000, value: 1.18, easing: 'linear' },
      ],
    },
    {
      id: 'cam-x',
      property: 'camX',
      keyframes: [
        { id: 'kx1', timeMs: 0, value: -30, easing: 'linear' },
        { id: 'kx2', timeMs: 12_000, value: 30, easing: 'linear' },
      ],
    },
  ]);
  const r1 = analyzeMotionProjectVisualQa(cameraOnly);
  assert.equal(r1.passed, false, 'Camera-only Ken Burns drift must NOT pass stagnation QA');
  assert.ok(r1.issues.some(i => i.code === 'VISUAL_STAGNATION'));

  // Probe 2: Ambient particles + volumetric light-cone on frozen slide
  const particlesAndCone = makeStagnantProbeProject('probe-particles-cone', [
    {
      id: 'p1',
      name: 'Particles',
      kind: 'particles',
      visible: true,
      locked: false,
      zIndex: 2,
      startMs: 0,
      endMs: 12_000,
      x: 640,
      y: 360,
      width: 1280,
      height: 720,
      scaleX: 1,
      scaleY: 1,
      rotation: 0,
      opacity: 0.7,
      anchorX: 0.5,
      anchorY: 0.5,
      shadow: createDefaultShadow(false),
      clipOverflow: false,
      blur: 0,
      color: '#38bdf8',
      backgroundColor: 'transparent',
      borderColor: 'transparent',
      borderWidth: 0,
      borderRadius: 0,
      blendMode: 'source-over',
      mask: 'none',
      tracks: [],
      particlesConfig: { style: 'dust', count: 35, speed: 1.2, seed: 3, color: '#38bdf8' },
    },
    {
      id: 'lc1',
      name: 'Light Cone',
      kind: 'light-cone',
      visible: true,
      locked: false,
      zIndex: 3,
      startMs: 0,
      endMs: 12_000,
      x: 640,
      y: 360,
      width: 600,
      height: 600,
      scaleX: 1,
      scaleY: 1,
      rotation: 0,
      opacity: 0.3,
      anchorX: 0.5,
      anchorY: 0.5,
      shadow: createDefaultShadow(false),
      clipOverflow: false,
      blur: 0,
      color: '#38bdf8',
      backgroundColor: 'transparent',
      borderColor: 'transparent',
      borderWidth: 0,
      borderRadius: 0,
      blendMode: 'screen',
      mask: 'none',
      tracks: [],
      lightConeConfig: { variant: 'radial-glow', color: '#38bdf8', intensity: 0.25, spreadDeg: 40 },
    },
  ]);
  const r2 = analyzeMotionProjectVisualQa(particlesAndCone);
  assert.equal(r2.passed, false, 'Ambient particles + light-cone must NOT pass stagnation QA');
  assert.ok(r2.issues.some(i => i.code === 'VISUAL_STAGNATION'));

  // Probe 3: Bottom subtitle swaps every 2s over a completely frozen stage
  const subtitleSwaps = makeStagnantProbeProject(
    'probe-subtitle-swaps',
    Array.from({ length: 6 }, (_, idx) => ({
      id: `sub-${idx}`,
      name: `Subtitle · Beat ${idx + 1}`,
      kind: 'text' as const,
      visible: true,
      locked: false,
      zIndex: 44,
      startMs: idx * 2000,
      endMs: (idx + 1) * 2000,
      x: 640,
      y: 660,
      width: 900,
      height: 64,
      scaleX: 1,
      scaleY: 1,
      rotation: 0,
      opacity: 1,
      anchorX: 0.5,
      anchorY: 0.5,
      shadow: createDefaultShadow(false),
      clipOverflow: false,
      blur: 0,
      color: '#f8fafc',
      backgroundColor: 'rgba(2,6,23,0.8)',
      borderColor: 'transparent',
      borderWidth: 0,
      borderRadius: 8,
      blendMode: 'source-over' as const,
      mask: 'none' as const,
      tracks: [],
      textConfig: {
        content: `Subtitle line ${idx + 1} changing over frozen visual`,
        fontFamily: 'Plus Jakarta Sans',
        fontSize: 22,
        fontWeight: 700,
        align: 'center' as const,
        letterSpacing: 0,
        lineHeight: 1.2,
        revealMode: 'karaoke' as const,
        uppercase: false,
      },
    })),
  );
  const r3 = analyzeMotionProjectVisualQa(subtitleSwaps);
  assert.equal(r3.passed, false, 'Subtitle swaps alone must NOT pass stagnation QA');
  assert.ok(r3.issues.some(i => i.code === 'VISUAL_STAGNATION'));

  // Probe 4: Secondary motion float/breathe oscillation on static box
  const floatOscillation = makeStagnantProbeProject('probe-float-oscillation', [
    {
      id: 'float-box',
      name: 'Floating Shape',
      kind: 'shape',
      visible: true,
      locked: false,
      zIndex: 12,
      startMs: 0,
      endMs: 12_000,
      x: 640,
      y: 400,
      width: 280,
      height: 180,
      scaleX: 1,
      scaleY: 1,
      rotation: 0,
      opacity: 1,
      anchorX: 0.5,
      anchorY: 0.5,
      shadow: createDefaultShadow(false),
      clipOverflow: false,
      blur: 0,
      color: '#38bdf8',
      backgroundColor: '#1e293b',
      borderColor: '#38bdf8',
      borderWidth: 2,
      borderRadius: 12,
      blendMode: 'source-over',
      mask: 'none',
      tracks: [],
      secondaryMotion: { type: 'float', amplitude: 12, speed: 0.8 },
    },
  ]);
  const r4 = analyzeMotionProjectVisualQa(floatOscillation);
  assert.equal(r4.passed, false, 'Secondary-motion float oscillation alone must NOT pass stagnation QA');
  assert.ok(r4.issues.some(i => i.code === 'VISUAL_STAGNATION'));

  // Probe 5: Static evidence-card + zero-route map-2d with no keyframe tracks
  const staticCardsAndMap = makeStagnantProbeProject('probe-static-card-map', [
    {
      id: 'static-map',
      name: 'Static Map',
      kind: 'map-2d',
      visible: true,
      locked: false,
      zIndex: 6,
      startMs: 0,
      endMs: 12_000,
      x: 420,
      y: 400,
      width: 480,
      height: 300,
      scaleX: 1,
      scaleY: 1,
      rotation: 0,
      opacity: 1,
      anchorX: 0.5,
      anchorY: 0.5,
      shadow: createDefaultShadow(false),
      clipOverflow: false,
      blur: 0,
      color: '#38bdf8',
      backgroundColor: 'transparent',
      borderColor: 'transparent',
      borderWidth: 0,
      borderRadius: 10,
      blendMode: 'source-over',
      mask: 'none',
      tracks: [],
      mapConfig: { style: 'dark-radar', region: 'world', highlightCountries: [], routes: [], pins: [] },
    },
    {
      id: 'static-ev',
      name: 'Static Evidence Card',
      kind: 'evidence-card',
      visible: true,
      locked: false,
      zIndex: 8,
      startMs: 0,
      endMs: 12_000,
      x: 920,
      y: 400,
      width: 280,
      height: 180,
      scaleX: 1,
      scaleY: 1,
      rotation: 0,
      opacity: 1,
      anchorX: 0.5,
      anchorY: 0.5,
      shadow: createDefaultShadow(false),
      clipOverflow: false,
      blur: 0,
      color: '#1c1917',
      backgroundColor: '#f5efe2',
      borderColor: '#d6c7ae',
      borderWidth: 1,
      borderRadius: 6,
      blendMode: 'source-over',
      mask: 'none',
      tracks: [],
      evidenceConfig: { title: 'Exhibit A', subtitle: 'Unchanging document', dateStamp: 'FILE 01', pinColor: '#ef4444' },
    },
  ]);
  const r5 = analyzeMotionProjectVisualQa(staticCardsAndMap);
  assert.equal(r5.passed, false, 'Static evidence-card and zero-route map-2d must NOT pass stagnation QA');
  assert.ok(r5.issues.some(i => i.code === 'VISUAL_STAGNATION'));

  // Probe 6: Focal collision check detects overlapping focal layers (title + counter at same position)
  const collidingProject = makeStagnantProbeProject('probe-focal-collision', [
    {
      id: 'colliding-counter',
      name: 'Colliding Counter',
      kind: 'counter',
      visible: true,
      locked: false,
      zIndex: 14,
      startMs: 0,
      endMs: 12_000,
      x: 640,
      y: 160,
      width: 300,
      height: 80,
      scaleX: 1,
      scaleY: 1,
      rotation: 0,
      opacity: 1,
      anchorX: 0.5,
      anchorY: 0.5,
      shadow: createDefaultShadow(false),
      clipOverflow: false,
      blur: 0,
      color: '#38bdf8',
      backgroundColor: '#0f172a',
      borderColor: '#38bdf8',
      borderWidth: 1,
      borderRadius: 10,
      blendMode: 'source-over',
      mask: 'none',
      tracks: [
        {
          id: 'ct-val',
          property: 'opacity',
          keyframes: [{ id: 'ct-kf', timeMs: 0, value: 1, easing: 'linear' }],
        },
      ],
      counterConfig: { from: 0, to: 99, suffix: '%', fontSize: 42, decimals: 0 },
    },
  ]);
  const r6 = analyzeMotionProjectVisualQa(collidingProject);
  assert.ok(
    r6.issues.some(i => ['FOCAL_COLLISION', 'TEXT_FOCAL_COLLISION', 'TEXT_COLLISION'].includes(i.code)),
    'Overlapping focal layers must emit a classified collision warning',
  );
});

// ============================================================================
// 9. Real Gemini Raw Payload Normalization & Chromium Auto-Discovery
// ============================================================================

test('normalizeStoryboardPayload safely normalizes natural Gemini 4 JSON shapes without ZodError and retains all creative fields', () => {
  const rawGeminiLikePayload = {
    title: 'The Hidden Highway Beneath the Ocean',
    hook: '99% of intercontinental internet traffic travels on the seafloor.',
    logline: 'How hair-thin glass fibers connect every continent beneath the ocean.',
    productionBible: {
      palette: {
        primary: '#091526',
        accent: '#00E5FF',
        secondary: '#F59E0B',
        paper: '#EDE4D3',
      },
      lighting: 'Deep ocean rim lighting with warm editorial contrast.',
      cameraMotif: 'Orbital descent into cutaway cross-sections.',
      soundDesign: 'Sub-bass sonar pings and crisp optical clicks.',
      characters: [
        {
          id: 'eng-1',
          name: 'Marcus Vance',
          role: 'Subsea Fiber Engineer',
          style: 'editorial',
          primaryColor: '#00E5FF',
        },
      ],
    },
    scenes: [
      {
        id: 's1',
        title: 'The Satellite Myth',
        kicker: 'CHAPTER 01',
        durationMs: 12_000,
        archetype: 'hook-reveal',
        narration: 'Most people assume satellites carry the internet, yet 99% runs under the sea.',
        captionText: '99% of global data runs on the seafloor.',
        visualDirection: 'Global 3D earth with glowing submarine cable arcs.',
        use3DVisual: 'globe-3d',
        metricLabel: 'SUBSEA SHARE',
        metricFrom: 0,
        metricTo: 99,
        metricUnit: '%',
        useLightCone: false,
        beats: [
          {
            startOffsetMs: 0,
            durationMs: 3000,
            purpose: 'hook',
            shotType: 'establishing',
            cameraAction: 'zoom-in',
            visualEvent: 'Show glowing Earth and orbital satellites',
            onScreenText: 'SATELLITES: < 2%',
            sfxCue: 'sonar',
          },
          {
            startOffsetMs: 3000,
            durationMs: 3500,
            purpose: 'reveal',
            shotType: 'medium-shot',
            cameraAction: 'pan',
            visualEvent: 'Drop down to illuminated ocean floor corridors',
            onScreenText: 'SUBSEA FIBER: 99%',
            sfxCue: 'whoosh',
          },
        ],
      },
      {
        id: 's2',
        title: 'Armor Against the Abyss',
        kicker: 'CHAPTER 02',
        durationMs: 12_000,
        archetype: 'technical-cross-section',
        narration: 'Multiple layers of steel, copper, and polyethylene guard hair-thin glass cores.',
        captionText: 'Seven armor layers shield hair-thin glass.',
        visualDirection: 'Cross section of submarine fiber cable.',
        use3DVisual: 'product-phone',
        beats: [
          {
            id: 'cutaway-establish',
            startOffsetMs: 0,
            durationMs: 6000,
            purpose: 'establish',
            visualEvent: 'Establish the layered subsea cable cross-section.',
          },
          {
            id: 'model-reveal',
            startOffsetMs: 6000,
            durationMs: 6000,
            purpose: 'reveal',
            visualEvent: 'A product model rotates into the cutaway composition.',
            threeAnimationBehaviors: [
              { type: 'rotate', axis: 'y', speed: 0.7 },
              { type: 'entrance', durationMs: 650, fromScale: 0.72 },
            ],
          },
        ],
        cutawayStrata: [
          'Polyethylene Outer Jacket',
          'Galvanized Steel Wire Armor',
          'Copper Power Conductor',
          'Optical Glass Fiber Core',
        ],
        fluidLevel: 82,
      },
      {
        id: 's3',
        title: 'When Anchors Strike',
        kicker: 'CHAPTER 03',
        durationMs: 12_000,
        archetype: 'evidence-board',
        narration: 'Ship anchors and fishing trawlers cause the majority of subsea cable faults.',
        captionText: '70% of faults come from anchors and fishing gear.',
        visualDirection: 'Archival corkboard exhibits with red verification stamp.',
        evidenceCards: [
          { title: 'Ship Anchors', detail: 'Drag across shallow continental shelves', tag: 'EXHIBIT A' },
          { title: 'Fishing Trawlers', detail: 'Bottom nets snag unburied segments', tag: 'EXHIBIT B' },
        ],
        stampText: '70% HUMAN CAUSED',
      },
      {
        id: 's4',
        title: 'The Global Redundant Mesh',
        kicker: 'CHAPTER 04',
        durationMs: 12_000,
        archetype: 'global-map',
        narration: 'Traffic automatically reroutes in under 50 milliseconds across 550+ active cables.',
        captionText: '550+ cables reroute traffic in under 50ms.',
        visualDirection: 'Transatlantic and transpacific subsea corridors.',
        mapRegion: 'world',
        mapHighlights: ['United States', 'United Kingdom', 'Singapore', 'Japan'],
        mapPins: [
          { label: 'New York', lat: 40.71, lon: -74.01 },
          { label: 'London', lat: 51.51, lon: -0.13 },
          { label: 'Singapore', lat: 1.35, lon: 103.82 },
        ],
        mapRoutes: [
          { from: 'New York', to: 'London', label: 'TAT-14 CORRIDOR' },
          { from: 'London', to: 'Singapore', label: 'SEA-ME-WE' },
        ],
        chartData: [
          { label: 'Reroute Latency', value: '50 ms' },
          { label: 'Active Cables', value: '550+' },
          { label: 'Total Length', value: '1.4M km' },
        ],
      },
      {
        id: 's5',
        title: 'The Final Connection',
        kicker: 'CHAPTER 05',
        durationMs: 12_000,
        archetype: 'closing-takeaway',
        narration: 'Subsea fiber networks form the resilient physical foundation of global connectivity.',
        captionText: 'The global internet depends on resilient subsea fiber.',
        visualDirection: 'A final illuminated cable network connecting continents beneath a calm ocean.',
      },
    ],
  };

  const normalized = normalizeStoryboardPayload(
    rawGeminiLikePayload,
    {
      prompt: 'How submarine internet cables work',
      primaryStyleId: 'technical-3d-cutaway',
      durationSec: 48,
      aspectRatio: '16:9',
      fps: 30,
      language: 'English',
      narrationTone: 'documentary',
    },
    'gemini-4-hydrogen',
  );

  assert.ok(normalized.productionBible.palette.includes('#00E5FF'), 'Palette object should normalize to hex array');
  assert.equal(normalized.scenes[0].archetype, 'hero-hook');
  assert.equal(normalized.scenes[1].archetype, 'cutaway-cross-section');
  assert.equal(normalized.scenes[1].cutawayStrata?.length, 4, 'String cutawayStrata must normalize into 4 strata objects');
  assert.equal(normalized.scenes[1].beats?.[1].threeAnimationBehaviors?.length, 2, 'AI normalization must preserve 3D beat behaviors');
  assert.ok(
    (normalized.scenes[1].fluidLevel ?? 0) > 0 && (normalized.scenes[1].fluidLevel ?? 2) <= 1,
    'Percent fluidLevel (82) must normalize to 0..1 ratio',
  );
  assert.equal(normalized.scenes[2].archetype, 'comparison-split');
  assert.equal(normalized.scenes[2].evidenceCards?.[0].subtitle, 'Drag across shallow continental shelves');
  assert.equal(normalized.scenes[3].archetype, 'map-corridor');
  assert.ok(
    normalized.scenes[3].mapHighlights?.some(h => h.code === 'US') &&
      normalized.scenes[3].mapHighlights?.some(h => h.code === 'GB'),
    'Country names in mapHighlights must normalize to ISO codes',
  );
  assert.equal(normalized.scenes[3].mapRoutes?.length, 2, 'City-name mapRoutes must resolve to lon/lat coordinates');
  assert.equal(normalized.scenes[3].chartData?.length, 3, 'Unit-suffixed chartData strings must parse cleanly');

  // Compile to BOTH 16:9 and 9:16 and confirm strict Visual QA passes with 0 errors and 0 focal collisions
  const { project: proj16x9 } = compileStoryboardToMotionProject(normalized);
  const { project: proj9x16 } = recompileStoryboardForAspectRatio(normalized, '9:16');
  const qa16 = analyzeMotionProjectVisualQa(proj16x9);
  const qa9 = analyzeMotionProjectVisualQa(proj9x16);
  const compiled3DLayer = proj16x9.scenes[1].layers.find(layer => layer.kind === 'object-3d');
  const compiledRotate = compiled3DLayer?.threeConfig?.animationBehaviors?.find(behavior => behavior.type === 'rotate');
  assert.ok(compiledRotate, 'Beat-authored 3D motion must reach the compiled 3D layer');
  assert.ok((compiledRotate.startOffsetMs ?? 0) > 0, '3D behavior timing must be offset relative to the layer entrance');

  assert.equal(qa16.passed, true, `Compiled 16:9 failed strict QA: ${qa16.issues.map(i => i.message).join('; ')}`);
  assert.equal(qa9.passed, true, `Compiled 9:16 failed strict QA: ${qa9.issues.map(i => i.message).join('; ')}`);
  assert.equal(qa16.issues.filter(i => i.code === 'FOCAL_COLLISION').length, 0, '16:9 must have 0 focal collisions');
  assert.equal(qa9.issues.filter(i => i.code === 'FOCAL_COLLISION').length, 0, '9:16 must have 0 focal collisions');
});

test('resolveChromiumExecutablePath auto-discovers installed Playwright Chromium without env override', async () => {
  const prev = process.env.CHROMIUM_EXECUTABLE_PATH;
  delete process.env.CHROMIUM_EXECUTABLE_PATH;
  try {
    const resolved = await resolveChromiumExecutablePath();
    assert.ok(resolved && fs.existsSync(resolved), `Expected auto-discovered Chromium binary to exist, got: ${resolved}`);
  } finally {
    if (prev !== undefined) process.env.CHROMIUM_EXECUTABLE_PATH = prev;
  }
});

test('reviseMotionProjectWithGemini rejects non-object JSON, whitelists unexpected LLM enums, and skips revision bump on no-op patches', async () => {
  const baseProject = buildCuratedStoryProject('story-01-same-medicine-different-prices', undefined, undefined, '9:16');
  const firstScene = baseProject.scenes[0];
  const firstTextLayer = firstScene.layers.find(l => l.kind === 'text')!;
  const origRevision = baseProject.revision ?? 0;
  const origHistoryLen = baseProject.aiMeta?.revisionHistory?.length ?? 0;

  type MockReviseClient = NonNullable<Parameters<typeof reviseMotionProjectWithGemini>[1]>['client'];

  // 1. Array JSON must be rejected with INVALID_AI_JSON
  const arrayClient = {
    models: {
      generateContent: async () => ({ text: '["unexpected-array"]' }),
    },
  } as unknown as MockReviseClient;
  await assert.rejects(
    () =>
      reviseMotionProjectWithGemini(
        {
          project: baseProject,
          scope: 'scene',
          activeSceneId: firstScene.id,
          instruction: 'Make title punchier',
        },
        { client: arrayClient, model: 'gemini-2.5-flash' },
      ),
    /INVALID_AI_JSON/,
  );

  // 2. Unexpected enum strings are safely ignored while valid text edits apply cleanly
  const weirdEnumClient = {
    models: {
      generateContent: async () => ({
        text: JSON.stringify({
          summary: 'Updated headline and ignored unsupported enum strings',
          scenePatches: [
            {
              sceneId: firstScene.id,
              transition: 'quantum-hyper-wipe',
              backgroundKind: 'hologram-void',
              colorGrade: 'ultra-neon-99',
              textureOverlay: 'wet-marble',
              layerPatches: [
                {
                  layerId: firstTextLayer.id,
                  textContent: 'Clear Pharmacy Price Comparison',
                  revealMode: 'laser-beam',
                  characterPose: 'backflip',
                  characterExpression: 'telepathic',
                },
              ],
            },
          ],
        }),
      }),
    },
  } as unknown as MockReviseClient;
  const revised = await reviseMotionProjectWithGemini(
    {
      project: baseProject,
      scope: 'scene',
      activeSceneId: firstScene.id,
      instruction: 'Refine opening title',
    },
    { client: weirdEnumClient, model: 'gemini-2.5-flash' },
  );
  assert.equal(MotionProjectSchema.safeParse(revised.project).success, true);
  assert.equal(revised.changedScenes, 1);
  assert.equal(revised.project.revision, origRevision + 1);
  const updatedLayer = revised.project.scenes[0].layers.find(l => l.id === firstTextLayer.id)!;
  assert.equal(updatedLayer.textConfig?.content, 'Clear Pharmacy Price Comparison');
  assert.equal(revised.project.scenes[0].transition, firstScene.transition, 'Invalid transition enum must be ignored');

  // 3. No-op patch (unmatched sceneId) must NOT bump revision or pollute revisionHistory
  const noopClient = {
    models: {
      generateContent: async () => ({
        text: JSON.stringify({
          summary: 'No matching scenes',
          scenePatches: [{ sceneId: 'non-existent-scene-id', name: 'Ignored' }],
        }),
      }),
    },
  } as unknown as MockReviseClient;
  const noopResult = await reviseMotionProjectWithGemini(
    {
      project: baseProject,
      scope: 'scene',
      activeSceneId: firstScene.id,
      instruction: 'Do nothing',
    },
    { client: noopClient, model: 'gemini-2.5-flash' },
  );
  assert.equal(noopResult.changedScenes, 0);
  assert.equal(noopResult.project.revision ?? 0, origRevision);
  assert.equal(noopResult.project.aiMeta?.revisionHistory?.length ?? 0, origHistoryLen);

  // 4. A matching scene patch with no supported/effective fields is also a no-op.
  const emptyPatchClient = {
    models: {
      generateContent: async () => ({
        text: JSON.stringify({
          summary: 'No effective edits',
          scenePatches: [{ sceneId: firstScene.id, unsupportedField: 'ignored' }],
        }),
      }),
    },
  } as unknown as MockReviseClient;
  const emptyPatchResult = await reviseMotionProjectWithGemini(
    {
      project: baseProject,
      scope: 'scene',
      activeSceneId: firstScene.id,
      instruction: 'Make no changes',
    },
    { client: emptyPatchClient, model: 'gemini-2.5-flash' },
  );
  assert.equal(emptyPatchResult.changedScenes, 0);
  assert.equal(emptyPatchResult.project.revision ?? 0, origRevision);
  assert.equal(emptyPatchResult.project.aiMeta?.revisionHistory?.length ?? 0, origHistoryLen);
});

test('buildMotionFfmpegAudioArgs appends alimiter=limit=0.95 after amix to prevent multi-track clipping', () => {
  const built = buildMotionFfmpegAudioArgs({
    totalDurationSec: 8,
    audioTrackInputs: [
      {
        filePath: '/tmp/vo.wav',
        track: {
          id: 't1',
          name: 'VO',
          role: 'voiceover',
          startMs: 0,
          durationMs: 5000,
          volume: 1.0,
          muted: false,
        },
      },
      {
        filePath: '/tmp/music.wav',
        track: {
          id: 't2',
          name: 'Bed',
          role: 'music',
          startMs: 0,
          durationMs: 8000,
          volume: 0.7,
          muted: false,
        },
      },
    ],
    videoAudioInputs: [],
  });

  const fcIdx = built.filterAndMapArgs.indexOf('-filter_complex');
  assert.ok(fcIdx >= 0, 'Expected -filter_complex for multi-track audio');
  const filterGraph = built.filterAndMapArgs[fcIdx + 1];
  assert.match(filterGraph, /amix=inputs=3:duration=first:dropout_transition=0:normalize=0,alimiter=limit=0\.95:attack=5:release=50\[aout\]/);
});

test('Zero repeated or overlapping subtitles within any scene across all 21 curated stories (9:16 + 16:9) and subdivided long beats', () => {
  const norm = (s: string) =>
    s
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();

  for (const story of MOTION_CURATED_STORIES) {
    assert.ok(
      story.scenes.length >= 7 && story.scenes.length <= 10,
      `Curated story ${story.number} should contain 7–10 supported visual scenes (got ${story.scenes.length})`,
    );
    for (const aspectRatio of ['9:16', '16:9'] as const) {
      const project = buildCuratedStoryProject(story.id, undefined, undefined, aspectRatio);
      for (const scene of project.scenes) {
        const subs = scene.layers
          .filter(l => l.kind === 'text' && l.name.startsWith('Subtitle'))
          .sort((a, b) => a.startMs - b.startMs);
        const seen: string[] = [];
        for (const sub of subs) {
          const text = norm(sub.textConfig?.content || '');
          if (!text) continue;
          assert.ok(
            !seen.some(prev => prev === text || (text.length >= 16 && (prev.includes(text) || text.includes(prev)))),
            `Story ${story.number} (${aspectRatio}) scene "${scene.name}" repeated subtitle: "${sub.textConfig?.content}"`,
          );
          seen.push(text);
        }
        assert.ok(
          scene.layers.some(l => l.kind === 'particles'),
          `Story ${story.number} (${aspectRatio}) scene "${scene.name}" should include a parallax atmospheric depth layer`,
        );
      }
    }
  }

  // Stress test long single-beat subdivision (> 8s beat must NEVER repeat its caption)
  const longBeatScene: MotionAiScenePlan = {
    id: 'long-beat',
    title: 'Long Beat Subdivision Check',
    kicker: 'TEST',
    durationMs: 12_000,
    archetype: 'cutaway-cross-section',
    narration: 'Water enters the intake pipe at street level, passes through the coarse debris screen, and channels cleanly toward the underground detention vault.',
    captionText: 'Stormwater passes through the debris screen into the vault.',
    visualDirection: 'Technical cutaway of street gutter and detention vault.',
    cameraMove: 'camera-push-in',
    transition: 'fade',
    requiredAssets: [],
    beats: [
      {
        id: 'b1',
        startOffsetMs: 0,
        durationMs: 9000,
        purpose: 'establish',
        shotType: 'wide',
        cameraAction: 'push-in',
        visualEvent: 'Cutaway reveals the underground pipe network.',
        captionChunk: 'Water enters the street intake and flows through the debris screen.',
      },
      {
        id: 'b2',
        startOffsetMs: 9000,
        durationMs: 3000,
        purpose: 'payoff',
        shotType: 'close-up',
        cameraAction: 'settle',
        visualEvent: 'Detention vault holds peak runoff.',
        captionChunk: 'The underground vault absorbs peak storm runoff safely.',
      },
    ],
  };

  const sb: MotionAiStoryboard = {
    title: 'Stormwater Check',
    hook: 'Where does the rain go?',
    resolvedStyleName: 'Technical 3D Cutaway',
    primaryStyleId: 'technical-3d-cutaway',
    aspectRatio: '9:16',
    width: 1080,
    height: 1920,
    fps: 30,
    language: 'English',
    productionBible: {
      palette: ['#0f172a', '#38bdf8', '#f59e0b', '#f8fafc'],
      lighting: 'Crisp studio light',
      cameraMotif: 'Push-in',
      soundDesign: 'Rain + chimes',
      characters: [],
    },
    scenes: [
      longBeatScene,
      { ...longBeatScene, id: 's2', archetype: 'data-telemetry' },
      { ...longBeatScene, id: 's3', archetype: 'process-flow' },
      { ...longBeatScene, id: 's4', archetype: 'cinematic-finale' },
    ],
    usageEstimate: {
      model: 'test',
      estimatedCalls: 1,
      estimatedTokens: 100,
      costNotice: 'test',
      exportBudgetRatio: 0.2,
    },
  };

  const compiled = compileStoryboardToMotionProject(sb);
  const s0Subs = compiled.project.scenes[0].layers
    .filter(l => l.kind === 'text' && l.name.startsWith('Subtitle'))
    .map(l => norm(l.textConfig?.content || ''));
  assert.equal(new Set(s0Subs).size, s0Subs.length, `Long subdivided beat produced duplicate subtitles: ${JSON.stringify(s0Subs)}`);
});

test('Maximum supported 10-scene cinematic storyboards compile cleanly', () => {
  const archetypes: MotionAiScenePlan['archetype'][] = [
    'hero-hook',
    'character-explainer',
    'cutaway-cross-section',
    'comparison-split',
    'process-flow',
    'data-telemetry',
    'map-corridor',
  ];
  const scenes: MotionAiScenePlan[] = Array.from({ length: 10 }, (_, idx) => ({
    id: `s${idx + 1}`,
    title: `Chapter ${idx + 1} Visual`,
    kicker: `ACT ${idx + 1}`,
    durationMs: 7000,
    archetype: idx === 13 ? 'cinematic-finale' : archetypes[idx % archetypes.length],
    narration: `Distinct visual chapter ${idx + 1} reveals the next concrete stage of the mechanism in detail.`,
    captionText: `Stage ${idx + 1} reveals the next concrete mechanism step.`,
    visualDirection: `Layered diagram and 3D prop for chapter ${idx + 1}.`,
    cameraMove: idx % 2 === 0 ? 'camera-push-in' : 'camera-pan',
    transition: idx === 0 ? 'none' : 'whip-pan',
    requiredAssets: [],
  }));

  const sb: MotionAiStoryboard = {
    title: 'Ten-Scene Cinematic Explainer',
    hook: 'How ten crisp scenes beat dense text slides.',
    resolvedStyleName: 'Technical 3D Cutaway',
    primaryStyleId: 'technical-3d-cutaway',
    aspectRatio: '16:9',
    width: 1280,
    height: 720,
    fps: 30,
    language: 'English',
    productionBible: {
      palette: ['#0f172a', '#38bdf8', '#f59e0b', '#f8fafc'],
      lighting: 'Crisp studio light',
      cameraMotif: 'Dynamic cuts',
      soundDesign: 'Clean pulses',
      characters: [{
        id: 'lead-character',
        name: 'Lead Character',
        role: 'Narrative guide',
        style: 'minimal-editorial',
        primaryColor: '#38bdf8',
        secondaryColor: '#0f172a',
        accentColor: '#f59e0b',
        prop: 'magnifier',
      }],
    },
    scenes,
    usageEstimate: {
      model: 'test',
      estimatedCalls: 4,
      estimatedTokens: 4000,
      costNotice: 'test',
      exportBudgetRatio: 0.4,
    },
  };

  // An explicit but unknown character reference must not silently inherit the first Bible character.
  scenes[0].characterId = 'missing-character-id';
  const parsedSb = MotionAiStoryboardSchema.safeParse(sb);
  assert.ok(parsedSb.success, `10-scene storyboard should pass schema validation: ${!parsedSb.success ? parsedSb.error.message : ''}`);
  const compiled = compileStoryboardToMotionProject(sb);
  assert.equal(
    compiled.project.scenes[0].layers.some(layer => layer.kind === 'character'),
    false,
    'Unknown explicit character IDs must not silently render as another character',
  );
  assert.equal(compiled.project.scenes.length, 10);
  assert.ok(MotionProjectSchema.safeParse(compiled.project).success);
});





test('production contracts accept additive continuity, orthographic camera, audio clips and world states', () => {
  const project = buildCuratedStoryProject('story-01-same-medicine-different-prices');
  project.scenes[0].camera.projection = { type: 'orthographic', orthographicScale: 18, near: 0.1, far: 500 };
  project.scenes[0].productionDirection = {
    locationId: 'pharmacy',
    continuity: {
      preserveFromPreviousScene: true,
      characterStates: [{ characterId: 'presenter', pose: 'present', expression: 'focused', position: [0, 0, 0] }],
      objectStates: [{ objectId: 'medicine-pack', assetId: 'asset-pack', visibility: 'visible', position: [1, 0, 0] }],
      worldStateId: 'pharmacy-day',
    },
    worldState: { id: 'pharmacy-day', locationId: 'pharmacy', timeOfDay: 'day', persistentDetails: ['counter', 'shelf'] },
    shots: [{
      id: 'shot-1', startMs: 0, durationMs: 2000, framing: 'medium',
      projection: 'orthographic', orthographicScale: 18,
      assetInstructions: [{ assetId: 'asset-pack', purpose: 'hero prop', required: true }],
    }],
  };
  project.audioBuses = [{ id: 'music', name: 'Music', role: 'music', gainDb: -6 }];
  project.ttsConfig = { provider: 'elevenlabs', model: 'multilingual-v2', voiceId: 'narrator-en', language: 'en', outputFormat: 'mp3', speakingRate: 1.05 };
  project.audioClips = [{
    id: 'clip-1', startMs: 1000, durationMs: 5000, busId: 'music',
    gainDb: -3, pan: 0, playbackRate: 1, syncSceneId: project.scenes[0].id,
  }];
  project.worldStates = [{ id: 'pharmacy-day', locationId: 'pharmacy', timeOfDay: 'day' }];

  const parsed = MotionProjectSchema.safeParse(project);
  assert.equal(parsed.success, true, parsed.success ? '' : parsed.error.message);
  if (parsed.success) {
    const parsedProjection = parsed.data.scenes[0].camera.projection;
    assert.equal(typeof parsedProjection === 'object' ? parsedProjection.type : parsedProjection, 'orthographic');
    assert.equal(parsed.data.audioClips?.[0].busId, 'music');
    assert.equal(parsed.data.worldStates?.[0].id, 'pharmacy-day');
  }
});

test('AI visual beat contract accepts actionable asset and projection instructions', () => {
  const beat = MotionAiVisualBeatSchema.parse({
    id: 'hero-shot', startOffsetMs: 0, durationMs: 2400, purpose: 'establish',
    visualEvent: 'Establish the hero product on the counter',
    cameraProjection: 'orthographic', orthographicScale: 20,
    continuityCharacterIds: ['presenter'], continuityObjectIds: ['medicine-pack'],
    assetInstructions: [{ assetId: 'medicine-pack', purpose: 'foreground hero object' }],
  });
  assert.equal(beat.cameraProjection, 'orthographic');
  assert.equal(beat.assetInstructions?.[0].assetId, 'medicine-pack');
});


test('FFmpeg audio graph applies clip timing, speed, pan and music ducking around voiceover', () => {
  const built = buildMotionFfmpegAudioArgs({
    totalDurationSec: 12,
    audioTrackInputs: [
      {
        filePath: '/tmp/music.wav',
        track: {
          id: 'music-bed', name: 'Music', role: 'music',
          startMs: 0, durationMs: 12000, volume: 0.7, muted: false,
          duckingDb: -12, pan: -0.25, playbackRate: 1.25,
        },
      },
      {
        filePath: '/tmp/voice.wav',
        track: {
          id: 'voice', name: 'Voice', role: 'voiceover',
          startMs: 3000, durationMs: 4000, volume: 1, muted: false,
        },
      },
    ],
    videoAudioInputs: [],
  });
  const filterGraph = built.filterAndMapArgs[built.filterAndMapArgs.indexOf('-filter_complex') + 1];
  assert.match(filterGraph, /volume='if\(gt\(/);
  assert.match(filterGraph, /between\(t\+0\.000\\,3\.000\\,7\.000\)/);
  assert.match(filterGraph, /pan=stereo\|c0=0\.8315\*c0\|c1=0\.5556\*c1/); // Preserve main's equal-power pan law.
  assert.match(filterGraph, /atempo=1\.250/);
  assert.match(filterGraph, /adelay=3000\|3000/);
});

test('project audio clip and bus contracts preserve scene synchronization and gain controls', () => {
  const project = buildCuratedStoryProject('story-01-same-medicine-different-prices');
  project.audioBuses = [
    { id: 'master', name: 'Master', role: 'master', gainDb: -1 },
    { id: 'music', name: 'Music', role: 'music', gainDb: -6 },
  ];
  project.audioClips = [{
    id: 'music-intro', assetId: 'music-asset', startMs: 0, durationMs: 6000,
    busId: 'music', gainDb: -3, pan: 0.2, playbackRate: 0.9,
    syncSceneId: project.scenes[1].id, syncOffsetMs: 250,
  }];
  project.ttsConfig = { provider: 'elevenlabs', model: 'multilingual-v2', voiceId: 'narrator-en', language: 'en', outputFormat: 'mp3', speakingRate: 1.05 };
  const parsed = MotionProjectSchema.safeParse(project);
  assert.equal(parsed.success, true, parsed.success ? '' : parsed.error.message);
  if (parsed.success) {
    assert.equal(parsed.data.audioClips?.[0].syncSceneId, project.scenes[1].id);
    assert.equal(parsed.data.audioBuses?.find(bus => bus.id === 'music')?.gainDb, -6);
    assert.equal(parsed.data.ttsConfig?.provider, 'elevenlabs');
    assert.equal(parsed.data.ttsConfig?.voiceId, 'narrator-en');
  }
});


test('audio clip resolver uses scene sync offsets, clip gain, bus gain and source-track reuse', async () => {
  const project = buildCuratedStoryProject('story-01-same-medicine-different-prices');
  const wav = Buffer.alloc(44);
  wav.write('RIFF', 0); wav.writeUInt32LE(36, 4); wav.write('WAVE', 8);
  wav.write('fmt ', 12); wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20);
  wav.writeUInt16LE(2, 22); wav.writeUInt32LE(48000, 24);
  wav.writeUInt32LE(192000, 28); wav.writeUInt16LE(4, 32); wav.writeUInt16LE(16, 34);
  wav.write('data', 36); wav.writeUInt32LE(0, 40);
  project.assets = [{
    id: 'audio-asset', name: 'Music bed', kind: 'audio', mimeType: 'audio/wav',
    size: wav.length, dataUrl: `data:audio/wav;base64,${wav.toString('base64')}`,
    createdAt: new Date().toISOString(),
  }];
  project.audioTracks = [{
    id: 'music-track', name: 'Music bed', assetId: 'audio-asset', startMs: 0,
    durationMs: 12000, volume: 0.8, muted: false, role: 'music', busId: 'music',
  }];
  project.audioBuses = [
    { id: 'master', name: 'Master', role: 'master', gainDb: -3 },
    { id: 'music', name: 'Music', role: 'music', gainDb: -6 },
  ];
  project.audioClips = [{
    id: 'scene-two-music', trackId: 'music-track', startMs: 0, durationMs: 3000,
    gainDb: -3, pan: -0.2, playbackRate: 1.5,
    syncSceneId: project.scenes[1].id, syncOffsetMs: 250,
  }];
  const tempDir = `/tmp/motion-audio-${process.pid}-${Date.now()}`;
  try {
    const bundle = await resolveMotionMediaBundle({
      project, userId: 'test-user', tempDir, r2Configured: false,
    });
    assert.equal(bundle.audioTrackInputs.length, 1, 'A clipped source track must not also play as a duplicate legacy track');
    const resolved = bundle.audioTrackInputs[0].track;
    const expectedStart = project.scenes[0].durationMs + 250;
    assert.equal(resolved.startMs, expectedStart);
    assert.equal(resolved.durationMs, 3000);
    assert.equal(resolved.playbackRate, 1.5);
    assert.equal(resolved.pan, -0.2);
    assert.ok(Math.abs(resolved.volume - (0.8 * Math.pow(10, -12 / 20))) < 0.0001);
  } finally {
    await fs.promises.rm(tempDir, { recursive: true, force: true });
  }
});
