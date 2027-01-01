import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { MotionProjectSchema } from './motionTypes';
import {
  ALEXANDRIA_AUDIO_URLS,
  ALEXANDRIA_FINAL_TITLE_LINES,
  ALEXANDRIA_FLAGSHIP_DIRECTOR,
  ALEXANDRIA_PROJECT_ID,
  ALEXANDRIA_SEQUENCE_SPECS,
  ALEXANDRIA_STORY_ID,
  createAlexandriaMotionProject,
  ensureAlexandriaIntegrity,
  isAlexandriaProject,
} from './alexandriaDirector';
import {
  ALEXANDRIA_CHARACTER_REGISTRY,
  ALEXANDRIA_HISTORICAL_VIGNETTES,
  evaluateAlexandriaCharacters,
  validateAlexandriaContinuity,
} from './alexandriaCollision';

test('THE LIBRARY OF ALEXANDRIA: THE KNOWLEDGE WE LOST compiles to a valid 240-second (8 x 30s) 16:9 Motion Studio historical documentary', () => {
  const project = createAlexandriaMotionProject();
  const parsed = MotionProjectSchema.safeParse(project);
  assert.equal(parsed.success, true, parsed.success ? '' : JSON.stringify(parsed.error.issues, null, 2));

  assert.equal(isAlexandriaProject(project), true);
  assert.equal(project.id, ALEXANDRIA_PROJECT_ID);
  assert.equal(ALEXANDRIA_FLAGSHIP_DIRECTOR.storyId, ALEXANDRIA_STORY_ID);
  assert.equal(project.title, 'THE LIBRARY OF ALEXANDRIA: THE KNOWLEDGE WE LOST');
  assert.equal(project.aspectRatio, '16:9');
  assert.equal(project.width, 1280);
  assert.equal(project.height, 720);
  assert.equal(project.fps, 24);
  assert.equal(project.scenes.length, 8);

  const totalDurationMs = project.scenes.reduce((sum, s) => sum + s.durationMs, 0);
  assert.equal(totalDurationMs, 240_000, 'Total runtime must be exactly 240,000ms (4 minutes)');

  project.scenes.forEach((scene, idx) => {
    assert.equal(scene.durationMs, 30_000, `Sequence ${idx + 1} must be exactly 30,000ms`);
    const stageLayer = scene.layers.find(l => l.kind === 'object-3d');
    assert.ok(stageLayer, `Sequence ${idx + 1} must contain a primary 3D library-alexandria stage layer`);
    assert.equal(stageLayer.threeConfig?.primitive, 'library-alexandria');
    assert.equal(stageLayer.threeConfig?.animationSeed, idx);
    assert.equal(stageLayer.startMs, 0);
    assert.equal(stageLayer.endMs, 30_000);

    const graphics = scene.layers.filter(l => l.kind === 'text');
    assert.ok(graphics.length >= 1, `Sequence ${idx + 1} must carry clean editorial documentary typography`);
  });

  // Exact 3-line final title card check in Sequence 08
  const finalScene = project.scenes[7];
  for (const expectedLine of ALEXANDRIA_FINAL_TITLE_LINES) {
    const found = finalScene.layers.find(
      l => l.kind === 'text' && l.textConfig?.content === expectedLine,
    );
    assert.ok(found, `Sequence 08 must display exact final title card line: ${expectedLine}`);
  }
  assert.deepEqual(
    [...ALEXANDRIA_FINAL_TITLE_LINES],
    [
      'THE LIBRARY OF ALEXANDRIA',
      'THE KNOWLEDGE WE LOST.',
      'A MOTION STUDIO ORIGINAL PRODUCTION.',
    ],
  );
});

test('THE LIBRARY OF ALEXANDRIA enforces strict chronological separation across scholars and zero collision/grounding/teleportation violations at 24 Hz', () => {
  assert.equal(Object.keys(ALEXANDRIA_CHARACTER_REGISTRY).length, 6);
  assert.equal(ALEXANDRIA_HISTORICAL_VIGNETTES.length, 6);

  const report = validateAlexandriaContinuity();
  assert.ok(report.samplesChecked >= 5760, `Expected >= 5760 24Hz samples, checked ${report.samplesChecked}`);
  assert.ok((report.sweptSegmentsChecked ?? 0) > 0, 'Expected swept-volume collision checks between character samples');
  const scribeOpening = evaluateAlexandriaCharacters(0, 20).find(actor => actor.id === 'CHAR_SCRIBE_002');
  const scribeWorkshop = evaluateAlexandriaCharacters(3, 20).find(actor => actor.id === 'CHAR_SCRIBE_002');
  assert.equal(scribeOpening?.interaction, 'writing-surface');
  assert.equal(scribeWorkshop?.interaction, 'writing-surface');
  assert.equal(scribeOpening?.z, -1.5, 'Scribe must stage at the reading table edge for pen-to-papyrus reach');
  assert.equal(
    report.historicalCoPresenceViolations,
    0,
    'Scholars from different centuries must NEVER appear together in the same meeting or room',
  );
  assert.equal(
    report.passed,
    true,
    `Expected zero collision/continuity violations, found ${report.violations.length}: ${JSON.stringify(report.violations)}`,
  );
  assert.deepEqual(report.violations, []);
});

test('THE LIBRARY OF ALEXANDRIA preserves verbatim narration, Mouseion vs. Library distinction, historical nuance, and production bible', () => {
  assert.equal(ALEXANDRIA_SEQUENCE_SPECS.length, 8);

  // Seq 01: Opening hook + explicit historical reconstruction disclosure
  assert.ok(
    ALEXANDRIA_SEQUENCE_SPECS[0].narration.text.includes(
      'On the Mediterranean coast of Egypt stood Alexandria, a city built to connect worlds.',
    ),
  );
  assert.ok(
    ALEXANDRIA_SEQUENCE_SPECS[0].graphics.some(
      g =>
        g.label.includes('HISTORICALLY INFERRED RECONSTRUCTION') &&
        g.sublabel?.includes('EXACT ORIGINAL FLOOR PLAN UNKNOWN'),
    ),
    'Sequence 01 must explicitly label interior architecture as historically inferred reconstruction',
  );

  // Seq 02: Strabo Mouseion vs Library distinction
  assert.ok(
    ALEXANDRIA_SEQUENCE_SPECS[1].narration.text.includes(
      'They supported the Mouseion, a scholarly community within the royal environment, and an associated Library',
    ),
  );
  assert.ok(
    ALEXANDRIA_SEQUENCE_SPECS[1].graphics.some(g => g.label.includes('STRABO, GEOGRAPHY 17.1.8')),
  );

  // Seq 03: Chronologically separated scholarly vignettes (Euclid, Eratosthenes, Callimachus, Aristarchus, Herophilus)
  assert.ok(
    ALEXANDRIA_SEQUENCE_SPECS[2].narration.text.includes(
      'These were different minds, working across generations, within a much wider intellectual tradition.',
    ),
  );
  assert.equal(ALEXANDRIA_SEQUENCE_SPECS[2].graphics.length, 5);

  // Seq 04: Maritime networks & papyrus scroll craft
  assert.ok(
    ALEXANDRIA_SEQUENCE_SPECS[3].narration.text.includes(
      'The Library became an important symbol of an ancient ambition: to gather and organise the written knowledge of many peoples.',
    ),
  );

  // Seq 05: Ancient sciences
  assert.ok(
    ALEXANDRIA_SEQUENCE_SPECS[4].narration.text.includes(
      'their commitment to observation, reasoning and systematic investigation helped shape the long history of scientific thought.',
    ),
  );

  // Seq 06: 48/47 BCE Alexandrian War harbour fire (extent explicitly disputed)
  assert.ok(
    ALEXANDRIA_SEQUENCE_SPECS[5].narration.text.includes(
      'historians still debate how much of the main Library was destroyed.',
    ),
  );
  assert.ok(
    ALEXANDRIA_SEQUENCE_SPECS[5].graphics.some(g => g.label.includes('48/47 BCE') && g.label.includes('EXTENT DISPUTED')),
  );

  // Seq 07: 391 CE Serapeum (McKenzie plan), Hypatia (c. 355–415 CE), and explicit refutation of 641 CE Caliph Umar myth
  assert.ok(
    ALEXANDRIA_SEQUENCE_SPECS[6].narration.text.includes('In 391 CE, the Serapeum') &&
      ALEXANDRIA_SEQUENCE_SPECS[6].narration.text.includes('widely rejected by modern historians as a much later legend.'),
  );
  assert.ok(
    ALEXANDRIA_SEQUENCE_SPECS[6].graphics.some(g => g.label.includes('391 CE') && g.label.includes('McKENZIE')),
  );
  assert.ok(
    ALEXANDRIA_SEQUENCE_SPECS[6].graphics.some(
      g => g.sublabel?.includes('641 CE CALIPH UMAR BURNING STORY: WIDELY REJECTED'),
    ),
  );

  // Seq 08: Modern Bibliotheca Alexandrina & enduring legacy
  assert.ok(
    ALEXANDRIA_SEQUENCE_SPECS[7].narration.text.includes(
      "The Library of Alexandria is remembered not simply for what may have been lost, but for humanity's enduring desire to understand the world.",
    ),
  );
  assert.ok(
    ALEXANDRIA_SEQUENCE_SPECS[7].graphics.some(g => g.label.includes('BIBLIOTHECA ALEXANDRINA')),
  );

  // Production bible exists on disk and cites key scholarly anchors
  const biblePath = path.resolve(process.cwd(), 'docs/films/LIBRARY_OF_ALEXANDRIA_BIBLE.md');
  assert.equal(fs.existsSync(biblePath), true, 'Library of Alexandria production bible must exist');
  const bible = fs.readFileSync(biblePath, 'utf8');
  assert.ok(
    bible.includes('Mouseion') && bible.includes('McKenzie') && bible.includes('391 CE') && bible.includes('641 CE'),
    'Production bible must document Mouseion distinction, McKenzie Serapeum archaeology, 391 CE, and 641 CE historiographical critique',
  );
});

test('THE LIBRARY OF ALEXANDRIA stages living composite characters across science, fire and late-antique sequences without misidentifying them', () => {
  const sequence03 = evaluateAlexandriaCharacters(2, 10);
  const sequence05 = evaluateAlexandriaCharacters(4, 18);
  const sequence06 = evaluateAlexandriaCharacters(5, 18);
  const hypatiaWindow = evaluateAlexandriaCharacters(6, 20);
  const outsideHypatiaWindow = evaluateAlexandriaCharacters(6, 12);

  assert.ok(sequence03.some(actor => actor.visible && actor.zone === 'scholarly-demo'));
  assert.ok(sequence05.some(actor => actor.visible && actor.posture === 'writing'));
  assert.ok(sequence06.some(actor => actor.visible && actor.zone === 'fire-scene'));
  assert.ok(hypatiaWindow.some(actor => actor.id === 'CHAR_HYPATIA_006' && actor.visible));
  assert.ok(!outsideHypatiaWindow.some(actor => actor.id === 'CHAR_HYPATIA_006' && actor.visible));
  assert.equal(
    ALEXANDRIA_CHARACTER_REGISTRY.CHAR_HYPATIA_006.displayName,
    'Hypatia of Alexandria (Respectful Historical Reconstruction)',
  );
});

test('THE LIBRARY OF ALEXANDRIA keeps historical graphic plaques legible at native 1280x720 delivery size', () => {
  const project = createAlexandriaMotionProject();
  const openingScene = project.scenes[0];
  const plaques = openingScene.layers.filter(
    layer => layer.kind === 'text' && layer.id.startsWith('alex-graphic-'),
  );

  assert.equal(plaques.length, ALEXANDRIA_SEQUENCE_SPECS[0].graphics.length);
  for (const plaque of plaques) {
    assert.ok(plaque.width >= Math.round(project.width * 0.84), 'Historical plaques must use the expanded readable width');
    assert.ok(plaque.height >= Math.round(project.height * 0.13), 'Historical plaques must provide adequate two-line height');
    assert.ok((plaque.textConfig?.fontSize ?? 0) >= 16, 'Historical plaque text must not fall below 16px');
    assert.equal(plaque.textConfig?.lineHeight, 1.34);
  }
});

test('THE LIBRARY OF ALEXANDRIA includes 10 valid, synced, non-overlapping MP3 audio files under 4.5 MB each', () => {
  const project = createAlexandriaMotionProject();
  assert.equal(project.assets.length, 10);
  assert.equal(project.audioTracks.length, 10);

  for (const [key, url] of Object.entries(ALEXANDRIA_AUDIO_URLS)) {
    const abs = path.resolve(process.cwd(), 'public', url.replace(/^\//, ''));
    assert.equal(fs.existsSync(abs), true, `Missing MP3 asset for ${key}: ${abs}`);
    const stat = fs.statSync(abs);
    assert.ok(stat.size > 100_000, `Audio file ${key} is unexpectedly small (${stat.size} bytes)`);
    assert.ok(stat.size < 4_500_000, `Audio file ${key} exceeds 4.5 MB browser decode safety cap (${stat.size} bytes)`);
  }

  // Verify every voiceover cue fits cleanly inside its 30s sequence window without boundary collision
  const voTracks = project.audioTracks.filter(t => t.role === 'voiceover').sort((a, b) => a.startMs - b.startMs);
  assert.equal(voTracks.length, 8);
  voTracks.forEach((vo, idx) => {
    const seqStart = idx * 30_000;
    const seqEnd = (idx + 1) * 30_000;
    assert.ok(vo.startMs >= seqStart, `VO ${idx + 1} starts before sequence ${idx + 1}`);
    assert.ok(
      vo.startMs + vo.durationMs <= seqEnd,
      `VO ${idx + 1} overflows sequence ${idx + 1}: ends at ${vo.startMs + vo.durationMs}ms > ${seqEnd}ms`,
    );
  });

  // Verify integrity helper heals stripped audio tracks/assets
  const stripped = { ...project, assets: [], audioTracks: [] };
  const healed = ensureAlexandriaIntegrity(stripped);
  assert.equal(healed.assets.length, 10);
  assert.equal(healed.audioTracks.length, 10);
});
