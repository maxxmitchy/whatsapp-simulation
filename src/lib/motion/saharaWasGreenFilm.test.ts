import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { MotionProjectSchema } from './motionTypes';
import {
  createSaharaWasGreenMotionProject,
  ensureSaharaWasGreenIntegrity,
  isSaharaWasGreenProject,
  SAHARA_WAS_GREEN_AUDIO_URLS,
  SAHARA_WAS_GREEN_SEQUENCE_SPECS,
} from './saharaWasGreenDirector';

test('WHEN THE SAHARA WAS GREEN compiles to a valid 240-second (8 x 30s) 16:9 Motion Studio 3D African history & science documentary', () => {
  const project = createSaharaWasGreenMotionProject();
  const parsed = MotionProjectSchema.safeParse(project);
  assert.equal(parsed.success, true, parsed.success ? '' : JSON.stringify(parsed.error.issues, null, 2));

  assert.equal(isSaharaWasGreenProject(project), true);
  assert.equal(project.title, 'WHEN THE SAHARA WAS GREEN');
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
    assert.ok(stageLayer, `Sequence ${idx + 1} must contain a primary 3D documentary stage layer`);
    assert.equal(stageLayer.threeConfig?.primitive, 'sahara-was-green');
    assert.equal(stageLayer.threeConfig?.animationSeed, idx);
    assert.equal(stageLayer.startMs, 0);
    assert.equal(stageLayer.endMs, 30_000);

    // Restrained photographic bloom check (zero highlight blowout on bright Saharan sand)
    const bloom = stageLayer.threeConfig?.postProcessing?.bloom;
    assert.ok(bloom && bloom.strength <= 0.08 && bloom.threshold >= 0.95);

    // Separate post-production documentary typography present in every sequence
    const graphics = scene.layers.filter(l => l.kind === 'text');
    assert.ok(graphics.length >= 1, `Sequence ${idx + 1} must carry clean post-production documentary typography`);
  });

  // Final 3-line screen title card check in Sequence 08
  const finalScene = project.scenes[7];
  const titleLayer = finalScene.layers.find(
    l => l.kind === 'text' && l.textConfig?.content === 'WHEN THE SAHARA WAS GREEN',
  );
  const subtitleLayer = finalScene.layers.find(
    l => l.kind === 'text' && l.textConfig?.content === 'THE FORGOTTEN WORLD BENEATH THE DESERT.',
  );
  const creditLayer = finalScene.layers.find(
    l => l.kind === 'text' && l.textConfig?.content === 'A MOTION STUDIO DOCUMENTARY.',
  );
  assert.ok(titleLayer, 'Sequence 08 must display final title: WHEN THE SAHARA WAS GREEN');
  assert.ok(subtitleLayer, 'Sequence 08 must display final subtitle: THE FORGOTTEN WORLD BENEATH THE DESERT.');
  assert.ok(creditLayer, 'Sequence 08 must display final credit: A MOTION STUDIO DOCUMENTARY.');
});

test('WHEN THE SAHARA WAS GREEN preserves scientific accuracy, African archaeological rigor, and verbatim brief narration', () => {
  assert.equal(SAHARA_WAS_GREEN_SEQUENCE_SPECS.length, 8);

  const seq01Text = SAHARA_WAS_GREEN_SEQUENCE_SPECS[0].narration.text;
  assert.ok(
    seq01Text.includes('Today, the Sahara stretches across North Africa as an immense landscape of sand and stone.') &&
      seq01Text.includes('Beneath the desert lies the story of a greener world'),
    'Sequence 01 must include the opening Sahara transformation hook verbatim',
  );

  const seq02Text = SAHARA_WAS_GREEN_SEQUENCE_SPECS[1].narration.text;
  assert.ok(
    seq02Text.includes('African Humid Period') &&
      seq02Text.includes("Earth's orbit") &&
      seq02Text.includes('regional feedbacks') &&
      seq02Text.includes('mosaic of environments'),
    'Sequence 02 must explain orbital forcing alongside regional feedbacks and depict a realistic mosaic of environments',
  );

  const seq03Text = SAHARA_WAS_GREEN_SEQUENCE_SPECS[2].narration.text;
  assert.ok(
    seq03Text.includes('Elephants moved across grasslands, giraffes fed among trees, and hippos occupied lakes and waterways.') &&
      seq03Text.includes('Crocodiles') &&
      seq03Text.includes('diverse African ecosystem'),
    'Sequence 03 must accurately describe African wildlife habitats',
  );

  const seq04Text = SAHARA_WAS_GREEN_SEQUENCE_SPECS[3].narration.text;
  assert.ok(
    seq04Text.includes('hunting, fishing, gathering and, in later periods, pastoralism') &&
      seq04Text.includes('distinct livelihoods'),
    'Sequence 04 must distinguish lakeside hunter-fisher-gatherers from later pastoralist communities',
  );

  const seq05Text = SAHARA_WAS_GREEN_SEQUENCE_SPECS[4].narration.text;
  assert.ok(
    seq05Text.includes('ancient rock paintings and engravings') &&
      seq05Text.includes('thousands of years and distinct cultural traditions') &&
      seq05Text.includes('wild fauna engravings to pastoral cattle scenes'),
    'Sequence 05 must reflect multi-period Saharan rock art chronology across distinct traditions',
  );

  const seq06Text = SAHARA_WAS_GREEN_SEQUENCE_SPECS[5].narration.text;
  assert.ok(
    seq06Text.includes('Lakes contracted, wetlands disappeared in many areas') &&
      seq06Text.includes('unfolded unevenly over centuries, at different times and rates'),
    'Sequence 06 must describe regionally uneven aridification over centuries',
  );

  const seq07Text = SAHARA_WAS_GREEN_SEQUENCE_SPECS[6].narration.text;
  assert.ok(
    seq07Text.includes('complex climatic and environmental feedbacks rather than a single sudden event') &&
      seq07Text.includes('traces of its wetter history remain beneath and across the desert'),
    'Sequence 07 must emphasize complex feedbacks rather than a single sudden event',
  );

  const seq08Text = SAHARA_WAS_GREEN_SEQUENCE_SPECS[7].narration.text;
  assert.ok(
    seq08Text.includes('The desert is not simply a place of absence.') &&
      seq08Text.includes("It is an archive of Africa's changing climate, its wildlife and the people who once called it home."),
    'Sequence 08 must deliver the closing heritage reflection verbatim',
  );

  // Confirm production bible exists with peer-reviewed scientific & archaeological sources
  const biblePath = path.resolve(process.cwd(), 'docs/films/WHEN_THE_SAHARA_WAS_GREEN_BIBLE.md');
  assert.equal(fs.existsSync(biblePath), true, 'Production bible must exist');
  const bible = fs.readFileSync(biblePath, 'utf8');
  assert.ok(bible.includes('deMenocal') && bible.includes('Kröpelin') && bible.includes('Shanahan') && bible.includes('Sereno'));
});

test('WHEN THE SAHARA WAS GREEN includes 10 valid, synced, non-overlapping MP3 audio files under 4.5 MB each', () => {
  const project = createSaharaWasGreenMotionProject();
  assert.equal(project.assets.length, 10);
  assert.equal(project.audioTracks.length, 10);

  for (const [key, url] of Object.entries(SAHARA_WAS_GREEN_AUDIO_URLS)) {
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
  const healed = ensureSaharaWasGreenIntegrity(stripped);
  assert.equal(healed.assets.length, 10);
  assert.equal(healed.audioTracks.length, 10);
});
