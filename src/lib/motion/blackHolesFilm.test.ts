import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { MotionProjectSchema } from './motionTypes';
import {
  BLACK_HOLES_AUDIO_URLS,
  BLACK_HOLES_FINAL_TITLE_LINES,
  BLACK_HOLES_FLAGSHIP_DIRECTOR,
  BLACK_HOLES_SEQUENCE_SPECS,
  BLACK_HOLES_STORY_ID,
  createBlackHolesMotionProject,
  ensureBlackHolesIntegrity,
  isBlackHolesProject,
} from './blackHolesDirector';
import {
  MASTER_BLACK_HOLE_CONFIG,
  computeGravitationalTimeDilation,
  evaluateCraft001State,
  validateBlackHolesContinuity,
} from './blackHolesPhysics';

test('BLACK HOLES — WHERE SPACE AND TIME BREAK DOWN compiles to a valid 240-second (8 x 30s) 16:9 Motion Studio astrophysics documentary', () => {
  const project = createBlackHolesMotionProject();
  const parsed = MotionProjectSchema.safeParse(project);
  assert.equal(parsed.success, true, parsed.success ? '' : JSON.stringify(parsed.error.issues, null, 2));

  assert.equal(isBlackHolesProject(project), true);
  assert.equal(BLACK_HOLES_FLAGSHIP_DIRECTOR.storyId, BLACK_HOLES_STORY_ID);
  assert.equal(project.title, 'BLACK HOLES — WHERE SPACE AND TIME BREAK DOWN');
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
    assert.ok(stageLayer, `Sequence ${idx + 1} must contain a primary 3D black-holes stage layer`);
    assert.equal(stageLayer.threeConfig?.primitive, 'black-holes');
    assert.equal(stageLayer.threeConfig?.animationSeed, idx);
    assert.equal(stageLayer.startMs, 0);
    assert.equal(stageLayer.endMs, 30_000);

    const graphics = scene.layers.filter(l => l.kind === 'text');
    assert.ok(graphics.length >= 1, `Sequence ${idx + 1} must carry clean post-production documentary typography`);
  });

  // Exact 4-line final screen title card check in Sequence 08
  const finalScene = project.scenes[7];
  for (const expectedLine of BLACK_HOLES_FINAL_TITLE_LINES) {
    const found = finalScene.layers.find(
      l => l.kind === 'text' && l.textConfig?.content === expectedLine,
    );
    assert.ok(found, `Sequence 08 must display exact final title card line: ${expectedLine}`);
  }
  assert.deepEqual(
    [...BLACK_HOLES_FINAL_TITLE_LINES],
    [
      'BLACK HOLES',
      'WHERE SPACE AND TIME BREAK DOWN.',
      "THE UNIVERSE'S MOST EXTREME LABORATORIES.",
      'A MOTION STUDIO ORIGINAL PRODUCTION.',
    ],
  );
});

test('BLACK HOLES enforces exact Schwarzschild invariants, monotonic time dilation, tidal spaghettification, and CRAFT_001 horizon no-return', () => {
  assert.equal(MASTER_BLACK_HOLE_CONFIG.schwarzschildRadius, 1.0);
  assert.equal(MASTER_BLACK_HOLE_CONFIG.photonSphereRadius, 1.5);
  assert.ok(
    Math.abs(MASTER_BLACK_HOLE_CONFIG.criticalShadowRadius - (3 * Math.sqrt(3)) / 2) < 1e-6,
    'Critical shadow radius b_c must match 3*sqrt(3)/2 * r_s (~2.598 r_s)',
  );

  // Gravitational time dilation vanishes at r_s and approaches 1 far away
  assert.equal(computeGravitationalTimeDilation(1.0), 0);
  assert.ok(computeGravitationalTimeDilation(2.0) > 0.7 && computeGravitationalTimeDilation(2.0) < 0.72);
  assert.ok(computeGravitationalTimeDilation(100.0) > 0.99);

  // CRAFT_001 approaches monotonically in Seq 04 and crosses horizon permanently
  const earlyApproach = evaluateCraft001State(3, 4.0);
  const lateInside = evaluateCraft001State(3, 27.0);
  assert.equal(earlyApproach.crossedHorizon, false);
  assert.equal(lateInside.crossedHorizon, true);
  assert.ok(lateInside.radialDistanceRs < MASTER_BLACK_HOLE_CONFIG.schwarzschildRadius);

  const validation = validateBlackHolesContinuity();
  assert.ok(validation.checkedSamples >= 140, 'Continuity validator must sweep dilation, infall, and tidal states');
  assert.equal(
    validation.passed,
    true,
    `Expected zero physics/continuity violations, found ${validation.violations.length}: ${JSON.stringify(validation.violations)}`,
  );
  assert.deepEqual(validation.violations, []);
});

test('BLACK HOLES preserves verbatim narration, scientific disclosures, and authentic observational milestones (M87* 2019, Sgr A* 2022, GW150914)', () => {
  assert.equal(BLACK_HOLES_SEQUENCE_SPECS.length, 8);

  // Seq 01: Opening hook
  assert.ok(
    BLACK_HOLES_SEQUENCE_SPECS[0].narration.text.includes(
      'Across the universe, there are objects so dense that not even light can escape their gravitational pull.',
    ),
  );

  // Seq 02: Stellar core collapse -> neutron star or black hole
  assert.ok(
    BLACK_HOLES_SEQUENCE_SPECS[1].narration.text.includes(
      'the remnant can become a neutron star or, in sufficiently extreme cases, a black hole.',
    ),
  );

  // Seq 03: Curved spacetime analogy explicitly labeled + shadow > horizon
  assert.ok(
    BLACK_HOLES_SEQUENCE_SPECS[2].narration.text.includes(
      "Einstein's general theory of relativity changed our understanding of gravity.",
    ),
  );
  assert.ok(
    BLACK_HOLES_SEQUENCE_SPECS[2].graphics.some(g =>
      g.label.includes('SIMPLIFIED EXPLANATORY ANALOGY — NOT A LITERAL FABRIC'),
    ),
    'Sequence 03 must explicitly label the curved spacetime grid as a simplified explanatory analogy',
  );
  assert.ok(
    BLACK_HOLES_SEQUENCE_SPECS[2].graphics.some(g => g.label.includes('BLACK HOLE SHADOW (~2.6 r_s)')),
    'Sequence 03 must distinguish the event horizon (r_s) from the larger lensed shadow (~2.6 r_s)',
  );

  // Seq 04: Event horizon causal boundary & hypothetical probe disclosure
  assert.ok(
    BLACK_HOLES_SEQUENCE_SPECS[3].narration.text.includes(
      'It is not a solid surface, but a boundary beyond which no light or information can escape to the outside universe.',
    ),
  );
  assert.ok(
    BLACK_HOLES_SEQUENCE_SPECS[3].graphics.some(g =>
      g.label.includes('HYPOTHETICAL VISUALISATION · CRAFT_001'),
    ),
  );

  // Seq 05: Time dilation & tidal forces (spaghettification)
  assert.ok(
    BLACK_HOLES_SEQUENCE_SPECS[4].narration.text.includes('This is gravitational time dilation.') &&
      BLACK_HOLES_SEQUENCE_SPECS[4].narration.text.includes('a process known as spaghettification.'),
  );

  // Seq 06: Accretion disk & relativistic polar jets outside horizon
  assert.ok(
    BLACK_HOLES_SEQUENCE_SPECS[5].narration.text.includes(
      'powerful magnetic fields help launch jets of particles at speeds approaching that of light.',
    ),
  );
  assert.ok(
    BLACK_HOLES_SEQUENCE_SPECS[5].graphics.some(g => g.label.includes('OUTSIDE HORIZON')),
  );

  // Seq 07: Authentic EHT (M87* 2019 & Sgr A* 2022) & GW150914 sonification label
  const seq07Text = BLACK_HOLES_SEQUENCE_SPECS[6].narration.text;
  assert.ok(
    seq07Text.includes('M87* in 2019') &&
      seq07Text.includes('Sagittarius A* in 2022') &&
      seq07Text.includes('gravitational-wave detectors'),
  );
  assert.ok(
    BLACK_HOLES_SEQUENCE_SPECS[6].graphics.some(
      g => g.sublabel?.includes('M87* (2019)') && g.sublabel?.includes('SAGITTARIUS A* (2022)'),
    ),
    'Sequence 07 must cite authentic EHT releases: M87* (2019) and Sagittarius A* (2022)',
  );
  assert.ok(
    BLACK_HOLES_SEQUENCE_SPECS[6].graphics.some(g =>
      g.label.includes('EXPLANATORY VISUALISATION & SONIFICATION · GW150914'),
    ),
    'Sequence 07 must label GW150914 visualisations and sonification explicitly',
  );

  // Seq 08: Open frontiers of physics + unresolved theoretical disclaimer
  assert.ok(
    BLACK_HOLES_SEQUENCE_SPECS[7].narration.text.includes(
      'Black holes remind us that the universe is not only stranger than we imagined. It is still waiting to be understood.',
    ),
  );
  assert.ok(
    BLACK_HOLES_SEQUENCE_SPECS[7].graphics.some(g =>
      g.label.includes('THEORETICAL VISUALISATION — UNRESOLVED PHYSICS'),
    ),
    'Sequence 08 must label quantum gravity and information paradox visuals as theoretical / unresolved',
  );

  // Production bible exists on disk
  const biblePath = path.resolve(process.cwd(), 'docs/films/BLACK_HOLES_SPACE_TIME_BIBLE.md');
  assert.equal(fs.existsSync(biblePath), true, 'Black Holes production bible must exist');
  const bible = fs.readFileSync(biblePath, 'utf8');
  assert.ok(
    /M87\\?\*/.test(bible) && /Sagittarius A\\?\*/.test(bible) && bible.includes('GW150914'),
    'Production bible must document M87*, Sagittarius A*, and GW150914 milestones',
  );
});

test('BLACK HOLES includes 10 valid, synced, non-overlapping MP3 audio files under 4.5 MB each', () => {
  const project = createBlackHolesMotionProject();
  assert.equal(project.assets.length, 10);
  assert.equal(project.audioTracks.length, 10);

  for (const [key, url] of Object.entries(BLACK_HOLES_AUDIO_URLS)) {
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
  const healed = ensureBlackHolesIntegrity(stripped);
  assert.equal(healed.assets.length, 10);
  assert.equal(healed.audioTracks.length, 10);
});
