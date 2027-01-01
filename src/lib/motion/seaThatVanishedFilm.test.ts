import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { MotionProjectSchema } from './motionTypes';
import {
  createSeaThatVanishedMotionProject,
  SEA_THAT_VANISHED_AUDIO_URLS,
  SEA_THAT_VANISHED_SEQUENCE_SPECS,
} from './seaThatVanishedDirector';

test('THE SEA THAT VANISHED compiles to a valid 240-second (8 x 30s) 16:9 Motion Studio 3D documentary', () => {
  const project = createSeaThatVanishedMotionProject();
  const parsed = MotionProjectSchema.safeParse(project);
  assert.equal(parsed.success, true, parsed.success ? '' : JSON.stringify(parsed.error.issues, null, 2));

  assert.equal(project.title, 'THE SEA THAT VANISHED');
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
    assert.equal(stageLayer.threeConfig?.primitive, 'sea-that-vanished');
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
    l => l.kind === 'text' && l.textConfig?.content === 'THE SEA THAT VANISHED',
  );
  const subtitleLayer = finalScene.layers.find(
    l => l.kind === 'text' && l.textConfig?.content === 'A MOTION STUDIO DOCUMENTARY',
  );
  assert.ok(titleLayer, 'Sequence 08 must display final screen title: THE SEA THAT VANISHED');
  assert.ok(subtitleLayer, 'Sequence 08 must display final subtitle: A MOTION STUDIO DOCUMENTARY');
});

test('THE SEA THAT VANISHED preserves verbatim opening/closing narration and scientific rigor', () => {
  assert.equal(SEA_THAT_VANISHED_SEQUENCE_SPECS.length, 8);

  const seq01Text = SEA_THAT_VANISHED_SEQUENCE_SPECS[0].narration.text;
  assert.ok(
    seq01Text.includes("What if one of the world's most famous seas almost disappeared?"),
    'Sequence 01 must open with the exact required documentary question',
  );
  assert.ok(
    seq01Text.includes("Today, the Mediterranean is one of the world's most recognisable seas."),
    'Sequence 01 must include the exact required opening passage',
  );
  assert.ok(
    seq01Text.includes('How could an entire sea change so profoundly?'),
    'Sequence 01 must conclude with the exact opening hook question',
  );

  const seq02Text = SEA_THAT_VANISHED_SEQUENCE_SPECS[1].narration.text;
  assert.ok(
    seq02Text.includes('Indian Ocean') && seq02Text.includes('Atlantic'),
    'Sequence 02 must reference the prior Miocene Indian Ocean closure and narrow Atlantic gateways',
  );

  const seq03Text = SEA_THAT_VANISHED_SEQUENCE_SPECS[2].narration.text;
  assert.ok(
    seq03Text.includes('five point nine six million') && seq03Text.includes('western and eastern sub-basins'),
    'Sequence 03 must accurately state ~5.96 Ma onset and multi-stage sub-basin variation',
  );

  const seq05Text = SEA_THAT_VANISHED_SEQUENCE_SPECS[4].narration.text;
  assert.ok(
    seq05Text.includes('five point three three million') && seq05Text.includes('continue to debate'),
    'Sequence 05 must frame the Zanclean megaflood as a prominent scientific model with active debate',
  );

  const seq08Text = SEA_THAT_VANISHED_SEQUENCE_SPECS[7].narration.text;
  assert.ok(
    seq08Text.includes('The Mediterranean we know today is not a permanent feature of our planet.'),
    'Sequence 08 must include the exact closing passage',
  );
  assert.ok(
    seq08Text.includes('And the evidence is still there, waiting to be read.'),
    'Sequence 08 must end with the exact required closing line',
  );

  // Verify the documentary bible exists and contains peer-reviewed MSC references
  const biblePath = path.join(process.cwd(), 'docs/films/THE_SEA_THAT_VANISHED_DOCUMENTARY_BIBLE.md');
  assert.equal(fs.existsSync(biblePath), true, 'Missing Documentary Production Bible');
  const bibleText = fs.readFileSync(biblePath, 'utf8');
  assert.ok(bibleText.includes('5.96') && bibleText.includes('5.33'), 'Bible must document MSC 5.96–5.33 Ma bounds');
  assert.ok(bibleText.includes('Krijgsman') && bibleText.includes('Garcia-Castellanos'), 'Bible must cite peer-reviewed sources');
});

test('THE SEA THAT VANISHED audio files exist on disk and fit cleanly within every 30s sequence without overlap', () => {
  const project = createSeaThatVanishedMotionProject();
  assert.equal(project.audioTracks.length, 10, 'Expected 1 score + 1 soundscape + 8 sequence voiceovers');

  const publicDir = path.join(process.cwd(), 'public');
  for (const [key, url] of Object.entries(SEA_THAT_VANISHED_AUDIO_URLS)) {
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
