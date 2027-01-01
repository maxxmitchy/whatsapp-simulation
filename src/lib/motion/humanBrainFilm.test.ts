import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { MotionProjectSchema } from './motionTypes';
import {
  createHumanBrainMotionProject,
  ensureHumanBrainIntegrity,
  isHumanBrainProject,
  HUMAN_BRAIN_AUDIO_URLS,
  HUMAN_BRAIN_SEQUENCE_SPECS,
} from './humanBrainDirector';

test('THE HUMAN BRAIN: THE UNIVERSE WITHIN compiles to a valid 240-second (8 x 30s) 16:9 Motion Studio 3D neuroscience documentary', () => {
  const project = createHumanBrainMotionProject();
  const parsed = MotionProjectSchema.safeParse(project);
  assert.equal(parsed.success, true, parsed.success ? '' : JSON.stringify(parsed.error.issues, null, 2));

  assert.equal(isHumanBrainProject(project), true);
  assert.equal(project.title, 'THE HUMAN BRAIN: THE UNIVERSE WITHIN');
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
    assert.equal(stageLayer.threeConfig?.primitive, 'human-brain');
    assert.equal(stageLayer.threeConfig?.animationSeed, idx);
    assert.equal(stageLayer.startMs, 0);
    assert.equal(stageLayer.endMs, 30_000);

    // Restrained photographic bloom check (zero neon blowout on biological neural tissue)
    const bloom = stageLayer.threeConfig?.postProcessing?.bloom;
    assert.ok(bloom && bloom.strength <= 0.08 && bloom.threshold >= 0.95);

    // Separate post-production documentary typography present in every sequence
    const graphics = scene.layers.filter(l => l.kind === 'text');
    assert.ok(graphics.length >= 1, `Sequence ${idx + 1} must carry clean post-production documentary typography`);
  });

  // Final 3-line screen title card check in Sequence 08
  const finalScene = project.scenes[7];
  const titleLayer = finalScene.layers.find(
    l => l.kind === 'text' && l.textConfig?.content === 'THE HUMAN BRAIN: THE UNIVERSE WITHIN',
  );
  const subtitleLayer = finalScene.layers.find(
    l =>
      l.kind === 'text' &&
      l.textConfig?.content === 'HOW DOES A BIOLOGICAL ORGAN CREATE THE EXPERIENCE OF BEING HUMAN?',
  );
  const creditLayer = finalScene.layers.find(
    l => l.kind === 'text' && l.textConfig?.content === 'A MOTION STUDIO DOCUMENTARY.',
  );
  assert.ok(titleLayer, 'Sequence 08 must display final title: THE HUMAN BRAIN: THE UNIVERSE WITHIN');
  assert.ok(
    subtitleLayer,
    'Sequence 08 must display final subtitle: HOW DOES A BIOLOGICAL ORGAN CREATE THE EXPERIENCE OF BEING HUMAN?',
  );
  assert.ok(creditLayer, 'Sequence 08 must display final credit: A MOTION STUDIO DOCUMENTARY.');
});

test('THE HUMAN BRAIN: THE UNIVERSE WITHIN preserves neuroscientific accuracy, epistemic humility, and verbatim brief narration', () => {
  assert.equal(HUMAN_BRAIN_SEQUENCE_SPECS.length, 8);

  const seq01Text = HUMAN_BRAIN_SEQUENCE_SPECS[0].narration.text;
  assert.ok(
    seq01Text.includes("Every thought you've ever had, every memory you carry") &&
      seq01Text.includes('weighs roughly one and a half kilograms') &&
      seq01Text.includes('Welcome to the universe within.'),
    'Sequence 01 must include the opening neuroscience hook verbatim',
  );

  const seq02Text = HUMAN_BRAIN_SEQUENCE_SPECS[1].narration.text;
  assert.ok(
    seq02Text.includes('The brain is a remarkable network of specialised structures.') &&
      seq02Text.includes('Yet no single structure works alone. The brain operates through interconnected systems.'),
    'Sequence 02 must emphasize interconnected neural systems without phrenological claims',
  );

  const seq03Text = HUMAN_BRAIN_SEQUENCE_SPECS[2].narration.text;
  assert.ok(
    seq03Text.includes('At the heart of the brain are specialised cells called neurons.') &&
      seq03Text.includes('When a nerve impulse reaches a synapse, chemical messengers can carry the signal to another cell.'),
    'Sequence 03 must accurately describe electrical impulses and chemical synaptic transmission',
  );

  const seq04Text = HUMAN_BRAIN_SEQUENCE_SPECS[3].narration.text;
  assert.ok(
    seq04Text.includes('The hippocampal formation plays an important role in forming many new memories.') &&
      seq04Text.includes('Through processes such as synaptic plasticity, connections between neurons can change.') &&
      seq04Text.includes('memory consolidation helps stabilise and reorganise what we have learned.'),
    'Sequence 04 must explain hippocampal encoding, synaptic plasticity, and consolidation accurately',
  );

  const seq05Text = HUMAN_BRAIN_SEQUENCE_SPECS[4].narration.text;
  assert.ok(
    seq05Text.includes('complex interactions between brain networks, bodily signals, memories and the environment.') &&
      seq05Text.includes('The amygdala contributes to processing emotionally significant information, while prefrontal networks help regulate behaviour and decisions.'),
    'Sequence 05 must portray emotion as distributed brain-body networks without single-chemical myths',
  );

  const seq06Text = HUMAN_BRAIN_SEQUENCE_SPECS[5].narration.text;
  assert.ok(
    seq06Text.includes('Light, sound, touch, smell and taste activate specialised sensory systems.') &&
      seq06Text.includes('What you experience is not simply a recording. It is the result of extraordinary biological interpretation.'),
    'Sequence 06 must describe active biological sensory interpretation accurately',
  );

  const seq07Text = HUMAN_BRAIN_SEQUENCE_SPECS[6].narration.text;
  assert.ok(
    seq07Text.includes('How does electrical and chemical activity inside the brain become a conscious experience?') &&
      seq07Text.includes("the relationship between neural activity and subjective experience remains one of science's deepest questions."),
    'Sequence 07 must maintain scientific epistemic humility on consciousness',
  );

  const seq08Text = HUMAN_BRAIN_SEQUENCE_SPECS[7].narration.text;
  assert.ok(
    seq08Text.includes('Inside this extraordinary organ are the biological foundations of everything from movement and memory to imagination and self-awareness.') &&
      seq08Text.includes('Perhaps the most extraordinary thing about the universe within is that it allows us to wonder about the universe beyond.'),
    'Sequence 08 must deliver the closing reflection verbatim',
  );

  // Confirm production bible exists with anatomical and scientific grounding
  const biblePath = path.resolve(process.cwd(), 'docs/films/THE_HUMAN_BRAIN_BIBLE.md');
  assert.equal(fs.existsSync(biblePath), true, 'Production bible must exist');
  const bible = fs.readFileSync(biblePath, 'utf8');
  assert.ok(
    bible.includes('Hippocampal') && bible.includes('Synaptic') && bible.includes('Consciousness'),
    'Production bible must document neuroanatomy, synaptic physiology, and consciousness',
  );
});

test('THE HUMAN BRAIN: THE UNIVERSE WITHIN includes 10 valid, synced, non-overlapping MP3 audio files under 4.5 MB each', () => {
  const project = createHumanBrainMotionProject();
  assert.equal(project.assets.length, 10);
  assert.equal(project.audioTracks.length, 10);

  for (const [key, url] of Object.entries(HUMAN_BRAIN_AUDIO_URLS)) {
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
  const healed = ensureHumanBrainIntegrity(stripped);
  assert.equal(healed.assets.length, 10);
  assert.equal(healed.audioTracks.length, 10);
});
