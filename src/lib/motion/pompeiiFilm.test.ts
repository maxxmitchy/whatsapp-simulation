import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { MotionProjectSchema } from './motionTypes';
import {
  createPompeiiMotionProject,
  ensurePompeiiIntegrity,
  isPompeiiProject,
  POMPEII_AUDIO_URLS,
  POMPEII_SEQUENCE_SPECS,
  POMPEII_FLAGSHIP_DIRECTOR,
} from './pompeiiDirector';
import {
  POMPEII_CHARACTER_REGISTRY,
  POMPEII_COLLIDERS,
  POMPEII_DOORWAYS,
  validatePompeiiContinuity,
} from './pompeiiCollision';

test('POMPEII: THE CITY THAT TIME FORGOT compiles to a valid 240-second (8 x 30s) 16:9 Motion Studio 3D historical & volcanological documentary', () => {
  const project = createPompeiiMotionProject();
  const parsed = MotionProjectSchema.safeParse(project);
  assert.equal(parsed.success, true, parsed.success ? '' : JSON.stringify(parsed.error.issues, null, 2));

  assert.equal(isPompeiiProject(project), true);
  assert.equal(POMPEII_FLAGSHIP_DIRECTOR.storyId, 'pompeii-the-city-that-time-forgot');
  assert.equal(project.title, 'POMPEII: THE CITY THAT TIME FORGOT');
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
    assert.ok(stageLayer, `Sequence ${idx + 1} must contain a primary 3D Pompeii stage layer`);
    assert.equal(stageLayer.threeConfig?.primitive, 'pompeii-forgotten');
    assert.equal(stageLayer.threeConfig?.animationSeed, idx);
    assert.equal(stageLayer.startMs, 0);
    assert.equal(stageLayer.endMs, 30_000);

    // Restrained photographic bloom check (natural Mediterranean sunlight without glow blowout)
    const bloom = stageLayer.threeConfig?.postProcessing?.bloom;
    assert.ok(bloom && bloom.strength <= 0.08 && bloom.threshold >= 0.95);

    // Separate post-production documentary typography present in every sequence
    const graphics = scene.layers.filter(l => l.kind === 'text');
    assert.ok(graphics.length >= 1, `Sequence ${idx + 1} must carry clean post-production documentary typography`);
  });

  // Exact 3-line final screen title card check in Sequence 08
  const finalScene = project.scenes[7];
  const titleLayer = finalScene.layers.find(
    l => l.kind === 'text' && l.textConfig?.content === 'POMPEII: THE CITY THAT TIME FORGOT',
  );
  const subtitleLayer = finalScene.layers.find(
    l =>
      l.kind === 'text' &&
      l.textConfig?.content === 'A ROMAN WORLD PRESERVED BENEATH THE ASHES.',
  );
  const creditLayer = finalScene.layers.find(
    l => l.kind === 'text' && l.textConfig?.content === 'A MOTION STUDIO ORIGINAL PRODUCTION.',
  );
  assert.ok(titleLayer, 'Sequence 08 must display final title: POMPEII: THE CITY THAT TIME FORGOT');
  assert.ok(
    subtitleLayer,
    'Sequence 08 must display final subtitle: A ROMAN WORLD PRESERVED BENEATH THE ASHES.',
  );
  assert.ok(creditLayer, 'Sequence 08 must display final credit: A MOTION STUDIO ORIGINAL PRODUCTION.');
});

test('POMPEII enforces persistent character identities, open doorway routing, and 0 collision/grounding/teleportation violations at 4 Hz across all 240 seconds', () => {
  assert.equal(Object.keys(POMPEII_CHARACTER_REGISTRY).length, 5);
  assert.equal(POMPEII_DOORWAYS.length, 3);
  assert.ok(POMPEII_COLLIDERS.length >= 20);

  const validation = validatePompeiiContinuity();
  assert.ok(validation.samplesChecked >= 960, 'Validator must sweep all 8 sequences at 4 Hz');
  assert.equal(
    validation.passed,
    true,
    `Expected zero spatial/collision violations, found ${validation.violations.length}: ${JSON.stringify(validation.violations.slice(0, 5))}`,
  );
  assert.deepEqual(validation.violations, []);
});

test('POMPEII preserves Roman historical & volcanological accuracy, AD 79 dating nuance, composite household labelling, and verbatim narration', () => {
  assert.equal(POMPEII_SEQUENCE_SPECS.length, 8);

  // Seq 01: Opening hook + AD 79 dating debate + Composite household disclosure
  const seq01Text = POMPEII_SEQUENCE_SPECS[0].narration.text;
  assert.ok(
    seq01Text.includes('Nearly two thousand years ago, Pompeii was a thriving Roman town near the Bay of Naples.') &&
      seq01Text.includes('For its inhabitants, this was simply another day in a familiar world.'),
    'Sequence 01 must preserve verbatim opening narration',
  );
  assert.ok(
    POMPEII_SEQUENCE_SPECS[0].graphics.some(
      g => g.label.includes('AD 79') && g.sublabel?.includes('AUTUMN ERUPTION DATE'),
    ),
    'Sequence 01 must note the AD 79 traditional August 24 vs. autumn archaeological dating debate',
  );
  assert.ok(
    POMPEII_SEQUENCE_SPECS[0].graphics.some(g => g.label.includes('ILLUSTRATIVE RECONSTRUCTION')),
    'Sequence 01 must clearly label the composite Roman household as an illustrative reconstruction',
  );

  // Seq 02: Domus vs simpler housing
  const seq02Text = POMPEII_SEQUENCE_SPECS[1].narration.text;
  assert.ok(
    seq02Text.includes('Some contained elaborate courtyards, decorative paintings and carefully arranged reception spaces.') &&
      seq02Text.includes('Others were considerably simpler.'),
    'Sequence 02 must distinguish grand courtyard domus from simpler dwellings verbatim',
  );

  // Seq 03: Commercial economy & bakery
  const seq03Text = POMPEII_SEQUENCE_SPECS[2].narration.text;
  assert.ok(
    seq03Text.includes("Pompeii's economy depended on thousands of everyday transactions.") &&
      seq03Text.includes('Archaeologists have uncovered ovens, storage containers, shop counters'),
    'Sequence 03 must preserve verbatim Roman commercial economy narration',
  );

  // Seq 04: Forum, baths & amphitheatre
  const seq04Text = POMPEII_SEQUENCE_SPECS[3].narration.text;
  assert.ok(
    seq04Text.includes('Residents gathered in the Forum, visited public baths, attended performances'),
    'Sequence 04 must preserve verbatim civic life narration',
  );

  // Seq 05: Mount Vesuvius & scientific cross-section
  const seq05Text = POMPEII_SEQUENCE_SPECS[4].narration.text;
  assert.ok(
    seq05Text.includes('Above Pompeii stood Mount Vesuvius, a volcano whose geological history was not fully understood'),
    'Sequence 05 must preserve verbatim Mount Vesuvius narration',
  );

  // Seq 06: Multi-phase Plinian eruption & pumice fall
  const seq06Text = POMPEII_SEQUENCE_SPECS[5].narration.text;
  assert.ok(
    seq06Text.includes('Then Vesuvius erupted.') &&
      seq06Text.includes('The eruption was not a single moment of destruction. It unfolded through changing phases'),
    'Sequence 06 must distinguish multi-phase Plinian pumice fall verbatim',
  );

  // Seq 07: Pyroclastic density currents (PDCs)
  const seq07Text = POMPEII_SEQUENCE_SPECS[6].narration.text;
  assert.ok(
    seq07Text.includes('deadly pyroclastic density currents devastated Pompeii') &&
      seq07Text.includes('Pompeii disappeared beneath layers of volcanic deposits.'),
    'Sequence 07 must explain pyroclastic density currents accurately verbatim',
  );

  // Seq 08: Excavation & human legacy
  const seq08Text = POMPEII_SEQUENCE_SPECS[7].narration.text;
  assert.ok(
    seq08Text.includes('It is about ordinary human life preserved for generations to rediscover.'),
    'Sequence 08 must deliver the closing rediscovery reflection verbatim',
  );

  // Confirm production bible exists with AD 79 scholarship and volcanological grounding
  const biblePath = path.resolve(process.cwd(), 'docs/films/POMPEII_CITY_TIME_FORGOT_BIBLE.md');
  assert.equal(fs.existsSync(biblePath), true, 'Production bible must exist');
  const bible = fs.readFileSync(biblePath, 'utf8');
  assert.ok(
    bible.includes('Pliny the Younger') &&
      bible.includes('August 24') &&
      bible.includes('pyroclastic density currents') &&
      bible.includes('CHAR_001'),
    'Production bible must document Pliny the Younger, AD 79 dating debate, PDCs, and persistent character IDs',
  );
});

test('POMPEII includes 10 valid, synced, non-overlapping MP3 audio files under 4.5 MB each', () => {
  const project = createPompeiiMotionProject();
  assert.equal(project.assets.length, 10);
  assert.equal(project.audioTracks.length, 10);

  for (const [key, url] of Object.entries(POMPEII_AUDIO_URLS)) {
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
  const healed = ensurePompeiiIntegrity(stripped);
  assert.equal(healed.assets.length, 10);
  assert.equal(healed.audioTracks.length, 10);
});
