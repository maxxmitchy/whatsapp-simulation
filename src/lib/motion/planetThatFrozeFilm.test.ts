import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { MotionProjectSchema } from './motionTypes';
import {
  createPlanetThatFrozeMotionProject,
  ensurePlanetThatFrozeIntegrity,
  isPlanetThatFrozeProject,
  PLANET_THAT_FROZE_AUDIO_URLS,
  PLANET_THAT_FROZE_SEQUENCE_SPECS,
} from './planetThatFrozeDirector';

test('THE PLANET THAT FROZE compiles to a valid 240-second (8 x 30s) 16:9 Motion Studio 3D science documentary', () => {
  const project = createPlanetThatFrozeMotionProject();
  const parsed = MotionProjectSchema.safeParse(project);
  assert.equal(parsed.success, true, parsed.success ? '' : JSON.stringify(parsed.error.issues, null, 2));

  assert.equal(isPlanetThatFrozeProject(project), true);
  assert.equal(project.title, 'THE PLANET THAT FROZE');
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
    assert.equal(stageLayer.threeConfig?.primitive, 'planet-that-froze');
    assert.equal(stageLayer.threeConfig?.animationSeed, idx);
    assert.equal(stageLayer.startMs, 0);
    assert.equal(stageLayer.endMs, 30_000);

    // Restrained photographic bloom check (zero highlight blowout on bright ice sheets)
    const bloom = stageLayer.threeConfig?.postProcessing?.bloom;
    assert.ok(bloom && bloom.strength <= 0.08 && bloom.threshold >= 0.95);

    // Separate post-production documentary typography present in every sequence
    const graphics = scene.layers.filter(l => l.kind === 'text');
    assert.ok(graphics.length >= 1, `Sequence ${idx + 1} must carry clean post-production documentary typography`);
  });

  // Final screen title & subtitle check in Sequence 08
  const finalScene = project.scenes[7];
  const titleLayer = finalScene.layers.find(
    l => l.kind === 'text' && l.textConfig?.content === 'THE PLANET THAT FROZE',
  );
  const subtitleLayer = finalScene.layers.find(
    l => l.kind === 'text' && l.textConfig?.content === 'A MOTION STUDIO DOCUMENTARY',
  );
  assert.ok(titleLayer, 'Sequence 08 must display final screen title: THE PLANET THAT FROZE');
  assert.ok(subtitleLayer, 'Sequence 08 must display final subtitle: A MOTION STUDIO DOCUMENTARY');
});

test('THE PLANET THAT FROZE preserves scientific accuracy, epistemic rigor, and peer-reviewed documentary bible', () => {
  assert.equal(PLANET_THAT_FROZE_SEQUENCE_SPECS.length, 8);

  const seq01Text = PLANET_THAT_FROZE_SEQUENCE_SPECS[0].narration.text;
  assert.ok(
    seq01Text.includes('Long before the dinosaurs, before the rise of complex animals') &&
      seq01Text.includes('Neoproterozoic Era') &&
      seq01Text.includes('Rodinia'),
    'Sequence 01 must establish the Neoproterozoic Era and Rodinia prior to complex animals',
  );

  const seq02Text = PLANET_THAT_FROZE_SEQUENCE_SPECS[1].narration.text;
  assert.ok(
    seq02Text.includes('tropical rock weathering') &&
      seq02Text.includes('greenhouse gas drawdown') &&
      seq02Text.includes('exact balance'),
    'Sequence 02 must explain multiple proposed cooling drivers while respecting active research',
  );

  const seq03Text = PLANET_THAT_FROZE_SEQUENCE_SPECS[2].narration.text;
  assert.ok(
    seq03Text.includes('Ice reflects much more sunlight than dark ocean water') &&
      seq03Text.includes('Cryogenian') &&
      seq03Text.includes('Sturtian') &&
      seq03Text.includes('Marinoan'),
    'Sequence 03 must explain ice-albedo feedback and the Sturtian and Marinoan Cryogenian glaciations',
  );

  const seq04Text = PLANET_THAT_FROZE_SEQUENCE_SPECS[3].narration.text;
  assert.ok(
    seq04Text.includes('Snowball Earth hypothesis') &&
      seq04Text.includes('hard snowball and slushball') &&
      seq04Text.includes('still debate how much open water remained'),
    'Sequence 04 must present the Hard Snowball vs. Slushball scientific debate faithfully',
  );

  const seq05Text = PLANET_THAT_FROZE_SEQUENCE_SPECS[4].narration.text;
  assert.ok(
    seq05Text.includes('Microorganisms') &&
      seq05Text.includes('hydrothermal systems') &&
      seq05Text.includes('single-celled algae, bacteria') &&
      seq05Text.includes('remains uncertain'),
    'Sequence 05 must focus strictly on microbial survival refuges and acknowledge distribution uncertainty',
  );

  const seq06Text = PLANET_THAT_FROZE_SEQUENCE_SPECS[5].narration.text;
  assert.ok(
    seq06Text.includes('carbon dioxide') &&
      seq06Text.includes('atmospheric greenhouse buildup, not volcanic heat itself'),
    'Sequence 06 must clarify that volcanic CO2 greenhouse buildup—not direct lava heat—drove deglaciation',
  );

  const seq07Text = PLANET_THAT_FROZE_SEQUENCE_SPECS[6].narration.text;
  assert.ok(
    seq07Text.includes('cap carbonates') &&
      seq07Text.includes('glacial till') &&
      seq07Text.includes('direct field evidence'),
    'Sequence 07 must document cap carbonates over glacial deposits as direct field evidence',
  );

  const seq08Text = PLANET_THAT_FROZE_SEQUENCE_SPECS[7].narration.text;
  assert.ok(
    seq08Text.includes('complex multicellular organisms') &&
      seq08Text.includes('remains an important scientific question') &&
      !seq08Text.toLowerCase().includes('caused the cambrian explosion'),
    'Sequence 08 must frame links between glaciation and animal diversification cautiously without claiming direct Cambrian explosion causation',
  );

  // Verify the documentary production bible exists and cites peer-reviewed Cryogenian references
  const biblePath = path.join(process.cwd(), 'docs/films/THE_PLANET_THAT_FROZE_BIBLE.md');
  assert.equal(fs.existsSync(biblePath), true, 'Missing Documentary Production Bible');
  const bibleText = fs.readFileSync(biblePath, 'utf8');
  assert.ok(
    bibleText.includes('Sturtian') && bibleText.includes('Marinoan') && bibleText.includes('635'),
    'Bible must document Sturtian, Marinoan, and ~635 Ma Cryogenian chronology',
  );
  assert.ok(
    bibleText.includes('Hoffman') && bibleText.includes('Kirschvink') && bibleText.includes('diamictite'),
    'Bible must cite foundational Snowball Earth peer-reviewed literature and field geology',
  );
});

test('THE PLANET THAT FROZE audio files exist on disk, stay under 4.5 MB, fit cleanly within every 30s sequence, and self-heal via integrity check', () => {
  const project = createPlanetThatFrozeMotionProject();
  assert.equal(project.audioTracks.length, 10, 'Expected 1 score + 1 soundscape + 8 sequence voiceovers');

  const publicDir = path.join(process.cwd(), 'public');
  for (const [key, url] of Object.entries(PLANET_THAT_FROZE_AUDIO_URLS)) {
    const filePath = path.join(publicDir, url.replace(/^\//, ''));
    assert.equal(fs.existsSync(filePath), true, `Missing generated audio file for ${key}: ${filePath}`);
    const stat = fs.statSync(filePath);
    assert.ok(stat.size > 100_000, `Audio file ${key} appears too small (${stat.size} bytes)`);
    assert.ok(stat.size < 4_500_000, `Audio file ${key} exceeds 4.5 MB snapshot budget (${stat.size} bytes)`);
  }

  const scoreTrack = project.audioTracks.find(t => t.role === 'music');
  const sfxTrack = project.audioTracks.find(t => t.role === 'sfx');
  assert.equal(scoreTrack?.durationMs, 240_000);
  assert.equal(sfxTrack?.durationMs, 240_000);

  const voTracks = project.audioTracks
    .filter(t => t.role === 'voiceover')
    .sort((a, b) => a.startMs - b.startMs);
  assert.equal(voTracks.length, 8);

  voTracks.forEach((track, idx) => {
    const seqStart = idx * 30_000;
    const seqEnd = (idx + 1) * 30_000;
    assert.ok(
      track.startMs >= seqStart && track.startMs + track.durationMs <= seqEnd,
      `Voiceover ${track.id} (${track.startMs}..${track.startMs + track.durationMs}) exceeds Sequence ${idx + 1} (${seqStart}..${seqEnd})`,
    );
    if (idx > 0) {
      const prev = voTracks[idx - 1];
      assert.ok(prev.startMs + prev.durationMs < track.startMs, `Voiceover ${track.id} overlaps previous sequence narration`);
    }
  });

  // Verify ensurePlanetThatFrozeIntegrity repairs missing/corrupted audio tracks
  const corrupted = { ...project, audioTracks: project.audioTracks.slice(0, 3) };
  const repaired = ensurePlanetThatFrozeIntegrity(corrupted);
  assert.equal(repaired.audioTracks.length, 10, 'Integrity helper must restore all 10 documentary audio tracks');
});
