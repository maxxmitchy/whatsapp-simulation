import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { MotionProjectSchema } from './motionTypes';
import {
  createGreatZimbabweMotionProject,
  ensureGreatZimbabweIntegrity,
  isGreatZimbabweProject,
  GREAT_ZIMBABWE_AUDIO_URLS,
  GREAT_ZIMBABWE_SEQUENCE_SPECS,
} from './greatZimbabweDirector';

test('THE RISE AND FALL OF GREAT ZIMBABWE compiles to a valid 240-second (8 x 30s) 16:9 Motion Studio 3D historical documentary', () => {
  const project = createGreatZimbabweMotionProject();
  const parsed = MotionProjectSchema.safeParse(project);
  assert.equal(parsed.success, true, parsed.success ? '' : JSON.stringify(parsed.error.issues, null, 2));

  assert.equal(isGreatZimbabweProject(project), true);
  assert.equal(project.title, 'THE RISE AND FALL OF GREAT ZIMBABWE');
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
    assert.equal(stageLayer.threeConfig?.primitive, 'great-zimbabwe');
    assert.equal(stageLayer.threeConfig?.animationSeed, idx);
    assert.equal(stageLayer.startMs, 0);
    assert.equal(stageLayer.endMs, 30_000);

    // Restrained photographic bloom check (zero highlight blowout on sun-baked granite masonry)
    const bloom = stageLayer.threeConfig?.postProcessing?.bloom;
    assert.ok(bloom && bloom.strength <= 0.08 && bloom.threshold >= 0.95);

    // Separate post-production documentary typography present in every sequence
    const graphics = scene.layers.filter(l => l.kind === 'text');
    assert.ok(graphics.length >= 1, `Sequence ${idx + 1} must carry clean post-production documentary typography`);
  });

  // Final 3-line screen title card check in Sequence 08
  const finalScene = project.scenes[7];
  const titleLayer = finalScene.layers.find(
    l => l.kind === 'text' && l.textConfig?.content === 'THE RISE AND FALL OF GREAT ZIMBABWE',
  );
  const subtitleLayer = finalScene.layers.find(
    l => l.kind === 'text' && l.textConfig?.content === 'THE STORY OF AN EXTRAORDINARY AFRICAN CIVILISATION.',
  );
  const creditLayer = finalScene.layers.find(
    l => l.kind === 'text' && l.textConfig?.content === 'A MOTION STUDIO DOCUMENTARY.',
  );
  assert.ok(titleLayer, 'Sequence 08 must display final title: THE RISE AND FALL OF GREAT ZIMBABWE');
  assert.ok(subtitleLayer, 'Sequence 08 must display final subtitle: THE STORY OF AN EXTRAORDINARY AFRICAN CIVILISATION.');
  assert.ok(creditLayer, 'Sequence 08 must display final credit: A MOTION STUDIO DOCUMENTARY.');
});

test('THE RISE AND FALL OF GREAT ZIMBABWE preserves African archaeological rigor, historical guardrails, and verbatim brief narration', () => {
  assert.equal(GREAT_ZIMBABWE_SEQUENCE_SPECS.length, 8);

  const seq01Text = GREAT_ZIMBABWE_SEQUENCE_SPECS[0].narration.text;
  assert.ok(
    seq01Text.includes('Across the landscapes of southeastern Africa stands a remarkable monument') &&
      seq01Text.includes('built without mortar') &&
      seq01Text.includes('This was Great Zimbabwe.'),
    'Sequence 01 must include the opening Great Zimbabwe transformation hook verbatim',
  );

  const seq02Text = GREAT_ZIMBABWE_SEQUENCE_SPECS[1].narration.text;
  assert.ok(
    seq02Text.includes('Great Zimbabwe did not emerge overnight.') &&
      seq02Text.includes('Over generations, communities developed a settlement'),
    'Sequence 02 must portray gradual multi-generation indigenous emergence',
  );

  const seq03Text = GREAT_ZIMBABWE_SEQUENCE_SPECS[2].narration.text;
  assert.ok(
    seq03Text.includes("Great Zimbabwe's greatest achievement may be written in stone.") &&
      seq03Text.includes('without using mortar') &&
      seq03Text.includes('Great Enclosure and Hill Complex'),
    'Sequence 03 must accurately describe mortarless dry-stone granite architecture',
  );

  const seq04Text = GREAT_ZIMBABWE_SEQUENCE_SPECS[3].narration.text;
  assert.ok(
    seq04Text.includes('Behind these walls was a complex society.') &&
      seq04Text.includes('cultivated the land, raised cattle, produced pottery, worked metals'),
    'Sequence 04 must depict daily urban life, agriculture, cattle, pottery, and crafts',
  );

  const seq05Text = GREAT_ZIMBABWE_SEQUENCE_SPECS[4].narration.text;
  assert.ok(
    seq05Text.includes('Gold and ivory moved through regional trading networks towards the Indian Ocean coast') &&
      seq05Text.includes('Swahili trading world') &&
      seq05Text.includes('connected African and Indian Ocean economy'),
    'Sequence 05 must portray connected regional, Swahili, and Indian Ocean trade accurately',
  );

  const seq06Text = GREAT_ZIMBABWE_SEQUENCE_SPECS[5].narration.text;
  assert.ok(
    seq06Text.includes('Zimbabwe Birds, carved from soapstone') &&
      seq06Text.includes('Their precise meanings remain debated'),
    'Sequence 06 must present the soapstone Zimbabwe Birds without inventing speculative ritual meanings',
  );

  const seq07Text = GREAT_ZIMBABWE_SEQUENCE_SPECS[6].narration.text;
  assert.ok(
    seq07Text.includes('The precise combination of causes remains debated.') &&
      seq07Text.includes('Great Zimbabwe did not simply disappear.'),
    'Sequence 07 must explain late-15th-century transformation nuances without catastrophic destruction myths',
  );

  const seq08Text = GREAT_ZIMBABWE_SEQUENCE_SPECS[7].narration.text;
  assert.ok(
    seq08Text.includes('Today, the stone walls of Great Zimbabwe continue to tell a remarkable story.') &&
      seq08Text.includes('It is a lasting testament to what African societies built, achieved and left behind.'),
    'Sequence 08 must deliver the closing heritage reflection verbatim',
  );

  // Confirm production bible exists with archaeological and African historical grounding
  const biblePath = path.resolve(process.cwd(), 'docs/films/GREAT_ZIMBABWE_BIBLE.md');
  assert.equal(fs.existsSync(biblePath), true, 'Production bible must exist');
  const bible = fs.readFileSync(biblePath, 'utf8');
  assert.ok(bible.includes('Great Enclosure') && bible.includes('Conical Tower') && bible.includes('Zimbabwe Bird'));
});

test('THE RISE AND FALL OF GREAT ZIMBABWE includes 10 valid, synced, non-overlapping MP3 audio files under 4.5 MB each', () => {
  const project = createGreatZimbabweMotionProject();
  assert.equal(project.assets.length, 10);
  assert.equal(project.audioTracks.length, 10);

  for (const [key, url] of Object.entries(GREAT_ZIMBABWE_AUDIO_URLS)) {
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
  const healed = ensureGreatZimbabweIntegrity(stripped);
  assert.equal(healed.assets.length, 10);
  assert.equal(healed.audioTracks.length, 10);
});
