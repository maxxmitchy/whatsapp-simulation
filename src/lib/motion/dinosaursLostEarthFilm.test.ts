import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { MotionProjectSchema } from './motionTypes';
import {
  createDinosaursLostEarthMotionProject,
  DINOSAURS_LOST_EARTH_AUDIO_URLS,
  DINOSAURS_LOST_EARTH_SEQUENCE_SPECS,
  isDinosaursLostEarthProject,
} from './dinosaursLostEarthDirector';

test('THE DAY THE DINOSAURS LOST THE EARTH compiles to a valid 240-second (8 x 30s) 16:9 Motion Studio 3D documentary', () => {
  const project = createDinosaursLostEarthMotionProject();
  const parsed = MotionProjectSchema.safeParse(project);
  assert.equal(parsed.success, true, parsed.success ? '' : JSON.stringify(parsed.error.issues, null, 2));

  assert.equal(isDinosaursLostEarthProject(project), true);
  assert.equal(project.title, 'THE DAY THE DINOSAURS LOST THE EARTH');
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
    assert.equal(stageLayer.threeConfig?.primitive, 'dinosaurs-lost-earth');
    assert.equal(stageLayer.threeConfig?.animationSeed, idx);
    assert.equal(stageLayer.startMs, 0);
    assert.equal(stageLayer.endMs, 30_000);

    // Restrained photographic bloom check (zero highlight blowout)
    const bloom = stageLayer.threeConfig?.postProcessing?.bloom;
    assert.ok(bloom && bloom.strength <= 0.08 && bloom.threshold >= 0.95);

    // Separate post-production scientific graphic overlays present in every sequence
    const graphics = scene.layers.filter(l => l.kind === 'text');
    assert.ok(graphics.length >= 1, `Sequence ${idx + 1} must carry clean post-production documentary typography`);
  });

  // Final screen title & subtitle check in Sequence 08
  const finalScene = project.scenes[7];
  const titleLayer = finalScene.layers.find(
    l => l.kind === 'text' && l.textConfig?.content === 'THE DAY THE DINOSAURS LOST THE EARTH',
  );
  const subtitleLayer = finalScene.layers.find(
    l => l.kind === 'text' && l.textConfig?.content === 'A MOTION STUDIO DOCUMENTARY',
  );
  assert.ok(titleLayer, 'Sequence 08 must display final screen title: THE DAY THE DINOSAURS LOST THE EARTH');
  assert.ok(subtitleLayer, 'Sequence 08 must display final subtitle: A MOTION STUDIO DOCUMENTARY');
});

test('THE DAY THE DINOSAURS LOST THE EARTH preserves verbatim narration passages, scientific accuracy, and peer-reviewed bible', () => {
  assert.equal(DINOSAURS_LOST_EARTH_SEQUENCE_SPECS.length, 8);

  const seq01Text = DINOSAURS_LOST_EARTH_SEQUENCE_SPECS[0].narration.text;
  assert.ok(
    seq01Text.includes('Sixty-six million years ago, Earth was a very different place.'),
    'Sequence 01 must open with the exact required documentary line',
  );
  assert.ok(
    seq01Text.includes('But a cosmic visitor was about to transform the history of our planet.'),
    'Sequence 01 must end with the exact cosmic visitor transition',
  );

  const seq02Text = DINOSAURS_LOST_EARTH_SEQUENCE_SPECS[1].narration.text;
  assert.ok(
    seq02Text.includes("Mexico's Yucatán Peninsula") && seq02Text.includes('nearly 200 kilometres across'),
    'Sequence 02 must accurately state Yucatán Peninsula target and ~200 km geological scar',
  );

  const seq03Text = DINOSAURS_LOST_EARTH_SEQUENCE_SPECS[2].narration.text;
  assert.ok(
    seq03Text.includes('The collision released an extraordinary amount of energy.') &&
      seq03Text.includes('peak ring'),
    'Sequence 03 must trace crater excavation and peak-ring rebound/collapse',
  );

  const seq04Text = DINOSAURS_LOST_EARTH_SEQUENCE_SPECS[3].narration.text;
  assert.ok(
    seq04Text.includes('The consequences extended far beyond the impact site.') &&
      seq04Text.includes('regional fires'),
    'Sequence 04 must explain ocean disturbances, seismic waves, ejecta re-entry, and regional fires',
  );

  const seq05Text = DINOSAURS_LOST_EARTH_SEQUENCE_SPECS[4].narration.text;
  assert.ok(
    seq05Text.includes('Fine particles, soot and sulfate aerosols helped block sunlight and cool the planet.') &&
      seq05Text.includes("three-quarters of Earth's species") &&
      seq05Text.includes('actively researched'),
    'Sequence 05 must explain aerosol cooling, food-web collapse, ~75% extinction, and active research on cooling duration',
  );

  const seq06Text = DINOSAURS_LOST_EARTH_SEQUENCE_SPECS[5].narration.text;
  assert.ok(
    seq06Text.includes("ancestors of today's birds") &&
      seq06Text.includes('They were the surviving dinosaurs'),
    'Sequence 06 must explicitly distinguish non-avian extinction from surviving avian dinosaurs (birds)',
  );

  const seq07Text = DINOSAURS_LOST_EARTH_SEQUENCE_SPECS[6].narration.text;
  assert.ok(
    seq07Text.includes('iridium-rich clay') &&
      seq07Text.includes('shocked quartz') &&
      seq07Text.includes('direct physical evidence from modelled environmental scenarios'),
    'Sequence 07 must document direct geological evidence vs. modelled scenarios',
  );

  const seq08Text = DINOSAURS_LOST_EARTH_SEQUENCE_SPECS[7].narration.text;
  assert.ok(
    seq08Text.includes("The impact ended an ancient chapter of Earth's history.") &&
      seq08Text.includes('Today, every bird is a living reminder of the world that survived the impact.'),
    'Sequence 08 must include the exact required closing passage',
  );

  // Verify the documentary production bible exists and cites peer-reviewed K-Pg references
  const biblePath = path.join(process.cwd(), 'docs/films/THE_DAY_THE_DINOSAURS_LOST_THE_EARTH_BIBLE.md');
  assert.equal(fs.existsSync(biblePath), true, 'Missing Documentary Production Bible');
  const bibleText = fs.readFileSync(biblePath, 'utf8');
  assert.ok(bibleText.includes('Chicxulub') && bibleText.includes('66'), 'Bible must document Chicxulub ~66 Ma event');
  assert.ok(
    bibleText.includes('Alvarez') && bibleText.includes('Morgan') && bibleText.includes('theropod'),
    'Bible must cite peer-reviewed sources and explicitly document avian theropod dinosaur survival',
  );
});

test('THE DAY THE DINOSAURS LOST THE EARTH audio files exist on disk and fit cleanly within every 30s sequence without overlap', () => {
  const project = createDinosaursLostEarthMotionProject();
  assert.equal(project.audioTracks.length, 10, 'Expected 1 score + 1 soundscape + 8 sequence voiceovers');

  const publicDir = path.join(process.cwd(), 'public');
  for (const [key, url] of Object.entries(DINOSAURS_LOST_EARTH_AUDIO_URLS)) {
    const filePath = path.join(publicDir, url.replace(/^\//, ''));
    assert.equal(fs.existsSync(filePath), true, `Missing generated audio file for ${key}: ${filePath}`);
    const stat = fs.statSync(filePath);
    assert.ok(stat.size > 50_000, `Audio file ${key} appears too small (${stat.size} bytes)`);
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
});
