import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { MotionProjectSchema } from './motionTypes';
import {
  createGoldenMaliMotionProject,
  ensureGoldenMaliIntegrity,
  isGoldenMaliProject,
  GOLDEN_MALI_AUDIO_URLS,
  GOLDEN_MALI_SEQUENCE_SPECS,
  GOLDEN_MALI_FLAGSHIP_DIRECTOR,
} from './goldenMaliDirector';

test('THE GOLDEN EMPIRE OF MALI compiles to a valid 240-second (8 x 30s) 16:9 Motion Studio 3D African historical documentary', () => {
  const project = createGoldenMaliMotionProject();
  const parsed = MotionProjectSchema.safeParse(project);
  assert.equal(parsed.success, true, parsed.success ? '' : JSON.stringify(parsed.error.issues, null, 2));

  assert.equal(isGoldenMaliProject(project), true);
  assert.equal(GOLDEN_MALI_FLAGSHIP_DIRECTOR.storyId, 'the-golden-empire-of-mali');
  assert.equal(project.title, 'THE GOLDEN EMPIRE OF MALI');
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
    assert.ok(stageLayer, `Sequence ${idx + 1} must contain a primary 3D African historical documentary stage layer`);
    assert.equal(stageLayer.threeConfig?.primitive, 'golden-mali');
    assert.equal(stageLayer.threeConfig?.animationSeed, idx);
    assert.equal(stageLayer.startMs, 0);
    assert.equal(stageLayer.endMs, 30_000);

    // Restrained photographic bloom check (natural golden Sahel sunlight without neon blowout)
    const bloom = stageLayer.threeConfig?.postProcessing?.bloom;
    assert.ok(bloom && bloom.strength <= 0.08 && bloom.threshold >= 0.95);

    // Separate post-production documentary typography present in every sequence
    const graphics = scene.layers.filter(l => l.kind === 'text');
    assert.ok(graphics.length >= 1, `Sequence ${idx + 1} must carry clean post-production documentary typography`);
  });

  // Final 3-line screen title card check in Sequence 08
  const finalScene = project.scenes[7];
  const titleLayer = finalScene.layers.find(
    l => l.kind === 'text' && l.textConfig?.content === 'THE GOLDEN EMPIRE OF MALI',
  );
  const subtitleLayer = finalScene.layers.find(
    l =>
      l.kind === 'text' &&
      l.textConfig?.content === 'THE AFRICAN EMPIRE THAT ASTONISHED THE MEDIEVAL WORLD.',
  );
  const creditLayer = finalScene.layers.find(
    l => l.kind === 'text' && l.textConfig?.content === 'A MOTION STUDIO DOCUMENTARY.',
  );
  assert.ok(titleLayer, 'Sequence 08 must display final title: THE GOLDEN EMPIRE OF MALI');
  assert.ok(
    subtitleLayer,
    'Sequence 08 must display final subtitle: THE AFRICAN EMPIRE THAT ASTONISHED THE MEDIEVAL WORLD.',
  );
  assert.ok(creditLayer, 'Sequence 08 must display final credit: A MOTION STUDIO DOCUMENTARY.');
});

test('THE GOLDEN EMPIRE OF MALI preserves West African historical accuracy, scholarly nuance, and verbatim narration', () => {
  assert.equal(GOLDEN_MALI_SEQUENCE_SPECS.length, 8);

  const seq01Text = GOLDEN_MALI_SEQUENCE_SPECS[0].narration.text;
  assert.ok(
    seq01Text.includes("Centuries ago, in the heart of West Africa, one of the medieval world's most influential empires rose to prominence.") &&
      seq01Text.includes('This was the Mali Empire, a powerful African civilisation whose influence reached far beyond its borders.'),
    'Sequence 01 must include the opening civilisation hook verbatim',
  );

  const seq02Text = GOLDEN_MALI_SEQUENCE_SPECS[1].narration.text;
  assert.ok(
    seq02Text.includes('political traditions of the Mandé peoples') &&
      seq02Text.includes('Sundiata Keita') &&
      seq02Text.includes('oral history and later written accounts'),
    'Sequence 02 must distinguish Mandé oral traditions from later written accounts',
  );

  const seq03Text = GOLDEN_MALI_SEQUENCE_SPECS[2].narration.text;
  assert.ok(
    seq03Text.includes("Mali's prosperity rested on much more than royal wealth.") &&
      seq03Text.includes('salt from Saharan sources travelled south') &&
      seq03Text.includes('Agricultural products, livestock, textiles and other goods'),
    'Sequence 03 must portray diverse trans-Saharan & regional commerce beyond gold alone',
  );
  assert.ok(
    GOLDEN_MALI_SEQUENCE_SPECS[2].graphics.some(
      g => g.sublabel?.includes('AUTONOMOUS GOLDFIELDS') && g.sublabel?.includes('TAGHAZA'),
    ),
    'Sequence 03 graphics must note autonomous goldfields (Bambuk & Buré) and Taghaza salt',
  );

  const seq04Text = GOLDEN_MALI_SEQUENCE_SPECS[3].narration.text;
  assert.ok(
    seq04Text.includes('Mansa Musa') &&
      seq04Text.includes('In 1324, he undertook a pilgrimage to Mecca'),
    'Sequence 04 must document Mansa Musa and the 1324 pilgrimage accurately',
  );

  const seq05Text = GOLDEN_MALI_SEQUENCE_SPECS[4].narration.text;
  assert.ok(
    seq05Text.includes('Timbuktu developed into an important centre of learning and exchange') &&
      seq05Text.includes('Islamic law, theology and other fields of knowledge'),
    'Sequence 05 must portray Timbuktu scholarship and manuscript traditions with historical depth',
  );

  const seq06Text = GOLDEN_MALI_SEQUENCE_SPECS[5].narration.text;
  assert.ok(
    seq06Text.includes('Farmers produced food, fishermen worked along rivers, artisans developed specialised crafts') &&
      seq06Text.includes('relationships with local leaders and regional institutions'),
    'Sequence 06 must ground Mali in everyday communities and local governance',
  );

  const seq07Text = GOLDEN_MALI_SEQUENCE_SPECS[6].narration.text;
  assert.ok(
    seq07Text.includes('Other powers, particularly Songhai, grew increasingly important.') &&
      seq07Text.includes('Mali did not vanish in a single moment.'),
    'Sequence 07 must depict gradual multi-generational transformation and the rise of Songhai',
  );

  const seq08Text = GOLDEN_MALI_SEQUENCE_SPECS[7].narration.text;
  assert.ok(
    seq08Text.includes('This was not a forgotten civilisation. It was one of the great achievements of medieval humanity.'),
    'Sequence 08 must deliver the closing legacy reflection verbatim',
  );

  // Confirm production bible exists with historical and architectural grounding
  const biblePath = path.resolve(process.cwd(), 'docs/films/THE_GOLDEN_EMPIRE_OF_MALI_BIBLE.md');
  assert.equal(fs.existsSync(biblePath), true, 'Production bible must exist');
  const bible = fs.readFileSync(biblePath, 'utf8');
  assert.ok(
    bible.includes('Sundiata Keita') && bible.includes('Mansa Musa') && bible.includes('Timbuktu') && bible.includes('Songhai'),
    'Production bible must document Sundiata Keita, Mansa Musa, Timbuktu, and Songhai historical context',
  );
});

test('THE GOLDEN EMPIRE OF MALI includes 10 valid, synced, non-overlapping MP3 audio files under 4.5 MB each', () => {
  const project = createGoldenMaliMotionProject();
  assert.equal(project.assets.length, 10);
  assert.equal(project.audioTracks.length, 10);

  for (const [key, url] of Object.entries(GOLDEN_MALI_AUDIO_URLS)) {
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
  const healed = ensureGoldenMaliIntegrity(stripped);
  assert.equal(healed.assets.length, 10);
  assert.equal(healed.audioTracks.length, 10);
});
