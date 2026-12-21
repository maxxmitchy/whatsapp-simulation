import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { getFlagshipShowcaseDirector } from './flagshipShowcaseDirector';
import { compileStoryboardToMotionProject } from './motionProductionCompiler';
import type { MotionAiStoryboard } from './motionAiTypes';
import { analyzeMotionProjectVisualQa } from './motionVisualQa';
import {
  BLACK_BOX_PLATE_URLS,
  createBlackBoxFlagshipProject,
  STORY_BLACK_BOX_ID,
} from './storyBlackBoxDirector';

const REQUIRED_ART_PLATES = [
  'public/assets/motion/showcases/story-black-box/act1-tail-avionics.jpg',
  'public/assets/motion/showcases/story-black-box/act2-csmu-armor.jpg',
  'public/assets/motion/showcases/story-black-box/act3-impact-fire-test.jpg',
  'public/assets/motion/showcases/story-black-box/act5-deep-ocean-beacon.jpg',
  'public/assets/motion/showcases/story-black-box/gallery-keyart.jpg',
];

test('Airplane Black Box Flagship Showcase is registered with verified aerospace art plates on disk', () => {
  const director = getFlagshipShowcaseDirector(STORY_BLACK_BOX_ID);
  assert.ok(director, 'STORY_BLACK_BOX_ID must be registered in the flagship showcase registry');
  assert.equal(director.meta.showcaseId, 'showcase-airplane-black-box');
  assert.equal(director.meta.thumbnailUrl, BLACK_BOX_PLATE_URLS.gallery);
  assert.match(director.meta.summary, /three protective barriers/i);
  assert.doesNotMatch(director.meta.summary, /four-layer|kerosene/i);

  for (const relPath of REQUIRED_ART_PLATES) {
    const fullPath = path.resolve(process.cwd(), relPath);
    assert.ok(fs.existsSync(fullPath), `Missing bespoke aerospace art plate: ${relPath}`);
    const stat = fs.statSync(fullPath);
    assert.ok(stat.size > 40_000, `Art plate ${relPath} appears unexpectedly small (${stat.size} bytes)`);
  }
});

test('Airplane Black Box Flagship Showcase compiles 16:9 and 9:16 with bespoke aerospace 3D props and 100/100 Visual QA', () => {
  for (const aspectRatio of ['16:9', '9:16'] as const) {
    const project = createBlackBoxFlagshipProject({ aspectRatio });
    assert.equal(project.scenes.length, 7, `${aspectRatio} project must contain 7 narrative acts`);
    assert.equal(project.templateId, STORY_BLACK_BOX_ID);
    const csmuSvg = project.scenes[1].layers
      .filter(layer => layer.kind === 'svg')
      .map(layer => layer.svgConfig?.svgMarkup ?? '')
      .join(' ');
    assert.match(csmuSvg, /THREE PROTECTIVE BARRIERS/i);
    assert.doesNotMatch(csmuSvg, /4-LAYER|KEROSENE/i);
    assert.doesNotMatch(project.scenes.map(scene => scene.notes ?? '').join(' '), /four layers|kerosene furnace|front of every recorder/i);
    assert.equal(project.aspectRatio, aspectRatio);
    assert.match(project.aiMeta?.sourceAccuracyNote ?? '', /3,400 g impact shock over 6\.5 ms/i);
    assert.match(project.aiMeta?.sourceAccuracyNote ?? '', /1,100 °C high-temperature fire for 60 minutes/i);
    assert.doesNotMatch(project.aiMeta?.sourceAccuracyNote ?? '', /kerosene|four-layer/i);
    assert.ok(project.assets.length >= 4, `${aspectRatio} project must attach static image art plate assets`);

    const scenePrimitives = project.scenes.map(scene =>
      scene.layers
        .filter(layer => layer.kind === 'object-3d')
        .map(layer => layer.threeConfig?.primitive),
    );
    assert.ok(scenePrimitives[0].includes('flight-data-recorder'), `${aspectRatio} Act 1 must feature flight-data-recorder`);
    assert.ok(scenePrimitives[2].includes('flight-data-recorder'), `${aspectRatio} Act 3 must feature flight-data-recorder`);
    assert.ok(scenePrimitives[3].includes('flight-data-recorder'), `${aspectRatio} Act 4 must feature flight-data-recorder`);
    assert.ok(scenePrimitives[4].includes('underwater-locator-beacon'), `${aspectRatio} Act 5 must feature underwater-locator-beacon`);
    assert.ok(scenePrimitives[6].includes('flight-data-recorder'), `${aspectRatio} Act 7 finale must resolve with flight-data-recorder`);

    // Ensure zero legacy generic illustration cutouts or wrong turbine props
    const allLayers = project.scenes.flatMap(s => s.layers);
    assert.equal(
      allLayers.filter(l => l.kind === 'illustration').length,
      0,
      `${aspectRatio} flagship showcase must not use generic vector cutouts`,
    );
    assert.equal(
      allLayers.filter(l => l.kind === 'object-3d' && l.threeConfig?.primitive === 'industrial-turbine').length,
      0,
      `${aspectRatio} flagship showcase must never fall back to industrial-turbine`,
    );

    const qa = analyzeMotionProjectVisualQa(project);
    assert.equal(
      qa.issues.length,
      0,
      `${aspectRatio} Visual QA reported issues: ${qa.issues.map(i => `[${i.sceneId}] ${i.message}`).join('; ')}`,
    );
    assert.equal(qa.score, 100, `${aspectRatio} Visual QA score must be 100/100 (got ${qa.score})`);
  }
});

test('Universal AI Director compiles custom Black Box prompts with flight-data-recorder, underwater-locator-beacon, and aerospace art plates', () => {
  const aiStoryboard: MotionAiStoryboard = {
    title: 'How Does an Airplane Black Box Survive the Crash?',
    hook: 'Inside the orange titanium vault engineered to outlast fire, impact, and the deep ocean.',
    resolvedStyleName: 'Technical 3D Cutaway',
    primaryStyleId: 'technical-3d-cutaway',
    aspectRatio: '16:9',
    width: 1280,
    height: 720,
    fps: 30,
    language: 'English',
    flagshipEditorialMode: true,
    productionBible: {
      palette: ['#070b14', '#f97316', '#22d3ee', '#fb923c', '#f8fafc'],
      lighting: 'Obsidian aerospace documentary lighting',
      cameraMotif: 'Measured editorial push-ins',
      soundDesign: 'Aerospace hangar ambience, impact thud, and 37.5 kHz sonar pings',
      characters: [],
    },
    usageEstimate: {
      model: 'gemini-helium',
      estimatedCalls: 1,
      estimatedTokens: 3000,
      costNotice: 'Standard single-pass storyboard generation',
      exportBudgetRatio: 0.25,
    },
    scenes: [
      {
        id: 's1',
        title: 'Why the Black Box Is Bright Orange in the Tail',
        kicker: 'AFT TAIL PLACEMENT',
        archetype: 'hero-hook',
        durationMs: 12000,
        narration: 'Flight data recorders are painted International Orange and bolted in the rear tail section to reduce crash forces.',
        visualDirection: 'Airliner tail avionics bay with bright orange flight recorder.',
        use3DVisual: 'industrial-turbine', // Even if an LLM suggests turbine, compiler must override to flight-data-recorder!
        captionText: 'Often mounted as far aft as practicable; installation varies by aircraft.',
        cameraMove: 'camera-push-in',
        transition: 'fade',
        requiredAssets: [],
      },
      {
        id: 's2',
        title: 'Three Protective Barriers Around the CSMU',
        kicker: 'CSMU CUTAWAY',
        archetype: 'cutaway-cross-section',
        durationMs: 13000,
        narration: 'The Crash-Survivable Memory Unit protects its solid-state memory with an aluminium housing, dry-silica insulation, and an outer steel or titanium shell.',
        visualDirection: 'Cross-section of the armored titanium memory cylinder.',
        captionText: 'Outer shell + dry-silica insulation + aluminium memory housing.',
        cameraMove: 'camera-pan',
        transition: 'fade',
        requiredAssets: [],
      },
      {
        id: 's3',
        title: '3,400 G Impact and 1,100 °C High-Temperature Fire Test',
        kicker: 'CERTIFICATION GAUNTLET',
        archetype: 'data-telemetry',
        durationMs: 13000,
        narration: 'ED-112A-class crash-protected memory units are tested for a 3,400 g impact over 6.5 milliseconds and a 1,100 degree Celsius high-temperature fire for 60 minutes.',
        visualDirection: 'Flight recorder surviving extreme fire and crush certification.',
        captionText: '3,400 g impact shock · 1,100 °C fire test · 60 minutes.',
        cameraMove: 'camera-push-in',
        transition: 'fade',
        requiredAssets: [],
      },
      {
        id: 's4',
        title: 'The 37.5 kHz Deep-Sea Locator Beacon',
        kicker: 'OCEAN RECOVERY',
        archetype: 'process-flow',
        durationMs: 13000,
        narration: 'Immersion in fresh or salt water activates the Underwater Locator Beacon, which transmits a 37.5 kilohertz acoustic signal to help locate the recorder.',
        visualDirection: 'Deep ocean floor sonar waves radiating from underwater locator beacon.',
        captionText: '37.5 kHz beacon · designed for deep-sea recovery.',
        cameraMove: 'camera-pan',
        transition: 'fade',
        requiredAssets: [],
      },
      {
        id: 's5',
        title: 'Turning Crash Data Into Safer Aviation',
        kicker: 'THE TAKEAWAY',
        archetype: 'cinematic-finale',
        durationMs: 11000,
        narration: 'By preserving the final minutes of flight data and cockpit voices, every black box makes future flights safer.',
        visualDirection: 'Studio turntable of the intact orange flight data recorder.',
        captionText: 'Engineered to survive the unthinkable so aviation never stops learning.',
        cameraMove: 'camera-pull-out',
        transition: 'fade',
        requiredAssets: [],
      },
    ],
  };

  const { project } = compileStoryboardToMotionProject(aiStoryboard, {
    prompt: 'how does an airplane black box survive the crash?',
    flagshipEditorialMode: true,
  });

  assert.equal(project.scenes.length, 5);
  assert.ok(project.assets.length >= 3, 'Universal AI Black Box project must attach bespoke aerospace art plates');
  assert.ok(
    project.assets.every(a => a.localUrl?.includes('/assets/motion/showcases/story-black-box/')),
    'Attached art plates must come from the bespoke Black Box studio set',
  );

  const threePrimitives = project.scenes.flatMap(s =>
    s.layers.filter(l => l.kind === 'object-3d').map(l => l.threeConfig?.primitive),
  );
  assert.ok(threePrimitives.includes('flight-data-recorder'), 'AI Black Box video must use 3D flight-data-recorder');
  assert.ok(threePrimitives.includes('underwater-locator-beacon'), 'AI Black Box video must use 3D underwater-locator-beacon');
  assert.ok(!threePrimitives.includes('industrial-turbine'), 'AI Black Box video must NEVER use industrial-turbine');

  const qa = analyzeMotionProjectVisualQa(project);
  assert.equal(
    qa.issues.length,
    0,
    `Universal AI Black Box Visual QA reported issues: ${qa.issues.map(i => `[${i.sceneId}] ${i.message}`).join('; ')}`,
  );
  assert.equal(qa.score, 100, `Universal AI Black Box Visual QA score must be 100/100 (got ${qa.score})`);
});
