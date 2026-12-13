import test from 'node:test';
import assert from 'node:assert/strict';
import { createDefaultShadow, MotionProjectSchema, type MotionProject } from './motionTypes';
import { MOTION_STYLE_LIBRARY, resolveMotionStyleSpec } from './motionStyles';
import { sanitizeSvgMarkup } from './motionNativePrimitives';
import {
  applyEasing,
  computeAudioTrackGainWithDucking,
  estimateNarrationDurationMs,
  evaluateMotionProjectAtTime,
  getProjectDurationMs,
} from './motionTimeline';
import { computeSafeExportDimensionsClient, type MotionAiBrief } from './motionAiTypes';
import {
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
import { computeSafeMotionExportConfig, detectFeaturesRequiringChromium } from '../../../server/motionLimits';
import {
  generateMotionStoryboardWithGemini,
  reviseMotionProjectWithGemini,
} from '../../../server/motionAiDirector';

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
// 5. All 20 Curated PDF Stories: Schema, Duration, Grounding & Style Override
// ============================================================================

test('All 20 curated PDF stories compile natively to valid 120s MotionProjects with strict Careflux & QUIZARE grounding', () => {
  assert.equal(MOTION_CURATED_STORIES.length, 20);
  const carefluxStories = MOTION_CURATED_STORIES.filter(s => s.category === 'careflux');
  const quizareStories = MOTION_CURATED_STORIES.filter(s => s.category === 'quizare');
  const generalStories = MOTION_CURATED_STORIES.filter(s => s.category === 'general');
  assert.equal(carefluxStories.length, 5);
  assert.equal(quizareStories.length, 3);
  assert.equal(generalStories.length, 12);

  for (const story of MOTION_CURATED_STORIES) {
    const project = buildCuratedStoryProject(story.id);
    const parsed = MotionProjectSchema.safeParse(project);
    assert.ok(parsed.success, `Story ${story.number} (${story.title}) failed schema validation: ${!parsed.success ? parsed.error.message : ''}`);

    const totalMs = getProjectDurationMs(project);
    assert.equal(totalMs, 120_000, `Story ${story.number} must equal 120,000ms (got ${totalMs}ms)`);
    assert.ok(project.scenes.length >= 6 && project.scenes.length <= 10, `Story ${story.number} must have 6–10 scenes`);
    assert.equal(project.width, 720);
    assert.equal(project.height, 1280);
    assert.equal(project.fps, 30);

    // Ensure no blob: URLs exist anywhere in compiled templates
    const serialized = JSON.stringify(project);
    assert.ok(!serialized.includes('blob:'), `Story ${story.number} must not contain blob: URLs`);

    // Ensure frame evaluation succeeds cleanly at start, midpoint, and near end
    for (const sampleMs of [0, 30_000, 60_000, 118_000]) {
      const frame = evaluateMotionProjectAtTime(project, sampleMs);
      assert.ok(frame.activeScene.scene.layers.length >= 2);
    }

    // Verify Restyle-with-AI brief helper preserves sourceStoryId & grounding note
    const brief = buildCuratedStoryBrief(story.id, 'paper-cutout-documentary');
    assert.equal(brief.sourceStoryId, story.id);
    assert.equal(brief.primaryStyleId, 'paper-cutout-documentary');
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

test('General-purpose Gemini director + compiler generates valid, editable, multi-archetype MotionProjects across 5 novel topics', async () => {
  for (const sample of NOVEL_PROMPTS) {
    const mockClient = createMockGeminiDirectorClient(sample.mockTitle, 6) as unknown as NonNullable<
      Parameters<typeof generateMotionStoryboardWithGemini>[1]
    >['client'];
    const { storyboard } = await generateMotionStoryboardWithGemini(sample.brief, {
      client: mockClient,
      model: 'gemini-4-hydrogen',
      bypassCache: true,
    });

    assert.equal(storyboard.title, sample.mockTitle);
    assert.equal(storyboard.scenes.length, 6);

    const { project, warnings } = compileStoryboardToMotionProject(storyboard, {
      prompt: sample.brief.prompt,
      modelUsed: 'gemini-4-hydrogen',
    });

    const parsed = MotionProjectSchema.safeParse(project);
    assert.ok(parsed.success, `${sample.topic} failed schema validation`);
    assert.equal(project.scenes.length, 6);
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

test('analyzeMotionProjectVisualQa passes beat-directed stories and reliably catches artificially stagnant slides', () => {
  // All 20 curated stories must pass cinematic visual QA with zero stagnation errors
  for (const story of MOTION_CURATED_STORIES) {
    const project = buildCuratedStoryProject(story.id);
    const report = analyzeMotionProjectVisualQa(project);
    assert.equal(
      report.passed,
      true,
      `Curated story ${story.number} failed visual QA: ${report.issues.map(i => i.message).join('; ')}`,
    );
    assert.ok(report.maxStaticGapMs <= 4500, `Story ${story.number} exceeded 4.5s static gap (${report.maxStaticGapMs}ms)`);
    assert.ok(report.averageBeatsPerScene >= 2, `Story ${story.number} must have multi-beat progression`);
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
  const mockClient = createMockGeminiDirectorClient(sample.mockTitle, 4) as unknown as NonNullable<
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
  assert.equal(analyzeMotionProjectVisualQa(vertProj).passed, true, '9:16 production must pass visual QA');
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

