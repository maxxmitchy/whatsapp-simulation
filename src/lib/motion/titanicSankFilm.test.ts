import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { MotionProjectSchema } from './motionTypes';
import {
  createTitanicSankMotionProject,
  ensureTitanicSankIntegrity,
  isTitanicSankProject,
  TITANIC_SANK_AUDIO_URLS,
  TITANIC_SANK_SEQUENCE_SPECS,
  TITANIC_SANK_FLAGSHIP_DIRECTOR,
} from './titanicSankDirector';

test('THE NIGHT THE TITANIC SANK compiles to a valid 240-second (8 x 30s) 16:9 Motion Studio 3D maritime documentary', () => {
  const project = createTitanicSankMotionProject();
  const parsed = MotionProjectSchema.safeParse(project);
  assert.equal(parsed.success, true, parsed.success ? '' : JSON.stringify(parsed.error.issues, null, 2));

  assert.equal(isTitanicSankProject(project), true);
  assert.equal(TITANIC_SANK_FLAGSHIP_DIRECTOR.storyId, 'the-night-the-titanic-sank');
  assert.equal(project.title, 'THE NIGHT THE TITANIC SANK');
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
    assert.ok(stageLayer, `Sequence ${idx + 1} must contain a primary 3D maritime documentary stage layer`);
    assert.equal(stageLayer.threeConfig?.primitive, 'titanic-sank');
    assert.equal(stageLayer.threeConfig?.animationSeed, idx);
    assert.equal(stageLayer.startMs, 0);
    assert.equal(stageLayer.endMs, 30_000);

    // Restrained photographic bloom check (zero neon blowout on maritime lighting)
    const bloom = stageLayer.threeConfig?.postProcessing?.bloom;
    assert.ok(bloom && bloom.strength <= 0.08 && bloom.threshold >= 0.95);

    // Separate post-production documentary typography present in every sequence
    const graphics = scene.layers.filter(l => l.kind === 'text');
    assert.ok(graphics.length >= 1, `Sequence ${idx + 1} must carry clean post-production documentary typography`);
  });

  // Final 3-line screen title card check in Sequence 08
  const finalScene = project.scenes[7];
  const titleLayer = finalScene.layers.find(
    l => l.kind === 'text' && l.textConfig?.content === 'THE NIGHT THE TITANIC SANK',
  );
  const subtitleLayer = finalScene.layers.find(
    l =>
      l.kind === 'text' &&
      l.textConfig?.content ===
        'AN ENGINEERING TRIUMPH. A HUMAN TRAGEDY. A LEGACY THAT CHANGED MARITIME SAFETY.',
  );
  const creditLayer = finalScene.layers.find(
    l => l.kind === 'text' && l.textConfig?.content === 'A MOTION STUDIO DOCUMENTARY.',
  );
  assert.ok(titleLayer, 'Sequence 08 must display final title: THE NIGHT THE TITANIC SANK');
  assert.ok(
    subtitleLayer,
    'Sequence 08 must display final subtitle: AN ENGINEERING TRIUMPH. A HUMAN TRAGEDY. A LEGACY THAT CHANGED MARITIME SAFETY.',
  );
  assert.ok(creditLayer, 'Sequence 08 must display final credit: A MOTION STUDIO DOCUMENTARY.');
});

test('THE NIGHT THE TITANIC SANK preserves maritime engineering accuracy, historical rigour, and verbatim narration', () => {
  assert.equal(TITANIC_SANK_SEQUENCE_SPECS.length, 8);

  const seq01Text = TITANIC_SANK_SEQUENCE_SPECS[0].narration.text;
  assert.ok(
    seq01Text.includes('She was one of the greatest engineering achievements of her age.') &&
      seq01Text.includes('Built in Belfast for the White Star Line, the RMS Titanic') &&
      seq01Text.includes('In April 1912, she began a voyage that would make her name unforgettable.'),
    'Sequence 01 must include the opening maritime achievement hook verbatim',
  );

  const seq02Text = TITANIC_SANK_SEQUENCE_SPECS[1].narration.text;
  assert.ok(
    seq02Text.includes('In Belfast, Harland and Wolff undertook an extraordinary engineering project.') &&
      seq02Text.includes('She was designed to represent the possibilities of modern ocean travel.'),
    'Sequence 02 must portray Belfast construction accurately',
  );
  // Historical distinction between 31 May 1911 hull launch and 10-month fitting-out
  assert.ok(
    TITANIC_SANK_SEQUENCE_SPECS[1].graphics.some(
      g => g.label.includes('31 MAY 1911') && g.label.includes('FITTED OUT'),
    ),
    'Sequence 02 graphics must distinguish hull launch from subsequent fitting-out',
  );

  const seq03Text = TITANIC_SANK_SEQUENCE_SPECS[2].narration.text;
  assert.ok(
    seq03Text.includes('On board, Titanic contained a world of its own.') &&
      seq03Text.includes('engineers, stokers, stewards and countless other crew members'),
    'Sequence 03 must portray all three passenger classes and below-decks crew with dignity',
  );

  const seq04Text = TITANIC_SANK_SEQUENCE_SPECS[3].narration.text;
  assert.ok(
    seq04Text.includes('On 10 April 1912, Titanic departed Southampton for New York.') &&
      seq04Text.includes('Cherbourg and Queenstown') &&
      seq04Text.includes('Messages warning of icebergs reached the ship during the voyage'),
    'Sequence 04 must document the Southampton -> Cherbourg -> Queenstown route and wireless ice warnings',
  );

  const seq05Text = TITANIC_SANK_SEQUENCE_SPECS[4].narration.text;
  assert.ok(
    seq05Text.includes('During the night of 14 April, Titanic struck an iceberg.') &&
      seq05Text.includes('allowing seawater to enter multiple forward compartments.') &&
      seq05Text.includes('Her watertight subdivision had been designed to limit flooding'),
    'Sequence 05 must explain starboard glancing damage and watertight subdivision accurately',
  );

  const seq06Text = TITANIC_SANK_SEQUENCE_SPECS[5].narration.text;
  assert.ok(
    seq06Text.includes('the available lifeboats could accommodate only a fraction of those aboard.') &&
      seq06Text.includes('The evacuation was confused and uneven'),
    'Sequence 06 must describe lifeboat shortfall and uneven evacuation honestly without sensationalism',
  );

  const seq07Text = TITANIC_SANK_SEQUENCE_SPECS[6].narration.text;
  assert.ok(
    seq07Text.includes('Before dawn, Titanic disappeared beneath the Atlantic.') &&
      seq07Text.includes('rescue ship Carpathia made its way to the scene.'),
    'Sequence 07 must depict the loss of the ship and RMS Carpathia rescue with dignity',
  );

  const seq08Text = TITANIC_SANK_SEQUENCE_SPECS[7].narration.text;
  assert.ok(
    seq08Text.includes('The International Convention for the Safety of Life at Sea followed in 1914.') &&
      seq08Text.includes('engineering excellence must always be matched by preparedness, sound decisions and respect for the sea.'),
    'Sequence 08 must deliver the SOLAS 1914 legacy and closing reflection verbatim',
  );

  // Confirm production bible exists with historical and naval architecture grounding
  const biblePath = path.resolve(process.cwd(), 'docs/films/THE_NIGHT_THE_TITANIC_SANK_BIBLE.md');
  assert.equal(fs.existsSync(biblePath), true, 'Production bible must exist');
  const bible = fs.readFileSync(biblePath, 'utf8');
  assert.ok(
    bible.includes('Harland & Wolff') && bible.includes('Carpathia') && bible.includes('SOLAS'),
    'Production bible must document Harland & Wolff engineering, Carpathia rescue, and SOLAS reforms',
  );
});

test('THE NIGHT THE TITANIC SANK includes 10 valid, synced, non-overlapping MP3 audio files under 4.5 MB each', () => {
  const project = createTitanicSankMotionProject();
  assert.equal(project.assets.length, 10);
  assert.equal(project.audioTracks.length, 10);

  for (const [key, url] of Object.entries(TITANIC_SANK_AUDIO_URLS)) {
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
  const healed = ensureTitanicSankIntegrity(stripped);
  assert.equal(healed.assets.length, 10);
  assert.equal(healed.audioTracks.length, 10);
});
