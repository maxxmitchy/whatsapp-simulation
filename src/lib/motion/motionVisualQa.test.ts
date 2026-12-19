import assert from 'node:assert/strict';
import test from 'node:test';
import { analyzeMotionProjectVisualQa } from './motionVisualQa';
import { applyCharacterProfile, resolveMotionCharacterProfile } from './motionCharacterProfiles';
import { createBlankMotionProject, createGeographicExplainerTemplate } from './motionTemplates';
import type { MotionCharacterConfig } from './motionTypes';

function makePair(anchorA: number, anchorB: number, xA = 300, xB = 300) {
  const project = createBlankMotionProject('collision-fixture');
  const base = project.scenes[0].layers[0];
  const layer = (id: string, anchorX: number, x: number) => ({
    ...base,
    id,
    name: id,
    kind: 'illustration' as const,
    x,
    y: 250,
    width: 120,
    height: 100,
    anchorX,
    anchorY: 0.5,
    scaleX: 1,
    scaleY: 1,
    rotation: 0,
    opacity: 1,
    visible: true,
    startMs: 0,
    endMs: 6000,
    tracks: [],
    secondaryMotion: undefined,
  });
  project.scenes[0].layers = [
    layer('left', anchorA, xA),
    layer('right', anchorB, xB),
  ];
  return project;
}

test('visual QA warns about retired style metadata without blocking compiled-scene replay', () => {
  const project = createBlankMotionProject('retired-style-metadata-fixture');
  project.aiMeta = {
    primaryStyleId: 'retired-style-family',
    secondaryStyleId: 'another-retired-style',
  };
  const report = analyzeMotionProjectVisualQa(project);
  const issues = report.issues.filter(issue => issue.code === 'STYLE_METADATA_UNRESOLVED');
  assert.equal(issues.length, 2);
  assert.ok(issues.every(issue => issue.severity === 'warning'));
  assert.ok(issues.every(issue => issue.message.includes('Existing compiled scenes remain renderable')));

  const emptyStyleProject = createBlankMotionProject('empty-style-metadata-fixture');
  emptyStyleProject.aiMeta = { primaryStyleId: '' };
  assert.ok(
    analyzeMotionProjectVisualQa(emptyStyleProject).issues.some(issue =>
      issue.code === 'STYLE_METADATA_UNRESOLVED' && issue.message.includes('primaryStyleId'),
    ),
  );
});

test('visual QA reports unresolved and domain-mismatched registry asset references', () => {
  const project = createBlankMotionProject('asset-resolution-fixture');
  const base = project.scenes[0].layers[0];
  project.scenes[0].layers = [
    {
      ...base,
      id: 'unknown-illustration',
      name: 'Unknown illustration',
      kind: 'illustration',
      illustrationConfig: { preset: 'missing-illustration' as never },
    },
    {
      ...base,
      id: 'wrong-domain-illustration',
      name: '3D asset used as illustration',
      kind: 'illustration',
      illustrationConfig: { preset: 'globe' as never },
    },
    {
      ...base,
      id: 'unknown-object',
      name: 'Unknown 3D object',
      kind: 'object-3d',
      threeConfig: { primitive: 'missing-primitive' as never },
    },
    {
      ...base,
      id: 'empty-illustration-preset',
      name: 'Empty explicit illustration preset',
      kind: 'illustration',
      illustrationConfig: { preset: '' as never },
    },
  ];
  const report = analyzeMotionProjectVisualQa(project);
  const failures = report.issues.filter(issue => issue.code === 'ASSET_RESOLUTION_FAILURE');
  assert.equal(failures.length, 4);
  assert.deepEqual(
    failures.map(issue => issue.layerIds?.[0]).sort(),
    ['unknown-illustration', 'unknown-object', 'wrong-domain-illustration', 'empty-illustration-preset'].sort(),
  );
  assert.ok(failures.every(issue => issue.severity === 'error'));
});

test('visual QA reports explicit legacy defaults for layers without persisted asset IDs', () => {
  const project = createBlankMotionProject('legacy-asset-default-fixture');
  const base = project.scenes[0].layers[0];
  project.scenes[0].layers = [
    {
      ...base,
      id: 'legacy-illustration',
      name: 'Legacy illustration',
      kind: 'illustration',
      illustrationConfig: undefined,
    },
    {
      ...base,
      id: 'legacy-illustration-empty-config',
      name: 'Legacy illustration with partial config',
      kind: 'illustration',
      illustrationConfig: {} as never,
    },
    {
      ...base,
      id: 'legacy-icon',
      name: 'Legacy icon',
      kind: 'icon',
      illustrationConfig: undefined,
    },
    {
      ...base,
      id: 'legacy-object',
      name: 'Legacy 3D object',
      kind: 'object-3d',
      threeConfig: undefined,
    },
    {
      ...base,
      id: 'legacy-map',
      name: 'Legacy 3D map',
      kind: 'map-3d',
      mapConfig: undefined,
    },
  ];
  const report = analyzeMotionProjectVisualQa(project);
  const defaults = report.issues.filter(issue => issue.code === 'LEGACY_ASSET_DEFAULT_APPLIED');
  assert.equal(defaults.length, 5);
  assert.ok(defaults.every(issue => issue.severity === 'warning'));
  assert.ok(defaults.some(issue => issue.message.includes('wafer-chip')));
  assert.ok(defaults.some(issue => issue.message.includes('silicon-wafer')));
  assert.ok(defaults.some(issue => issue.message.includes('terrain-map')));
  assert.equal(report.issues.some(issue => issue.code === 'ASSET_RESOLUTION_FAILURE'), false);
});

test('visual QA reports unknown explicit 3D map styles', () => {
  const project = createBlankMotionProject('invalid-map-style-fixture');
  const geo = createGeographicExplainerTemplate('invalid-map-style-source');
  const mapLayer = geo.scenes.flatMap(scene => scene.layers).find(layer => layer.kind === 'map-3d');
  assert.ok(mapLayer?.mapConfig);
  project.scenes[0].layers = [{
    ...mapLayer,
    mapConfig: { ...mapLayer.mapConfig, style: 'unsupported-map-style' as never },
  }];
  const report = analyzeMotionProjectVisualQa(project);
  const issue = report.issues.find(item => item.code === 'ASSET_RESOLUTION_FAILURE');
  assert.ok(issue);
  assert.match(issue.message, /unknown 3D map style/);
});

test('group staging QA flags distinct characters stacked in identical blocking but permits separated or varied actors', () => {
  const project = createBlankMotionProject('group-staging-fixture');
  const base = project.scenes[0].layers[0];
  const actor = (
    id: string,
    characterId: string,
    x: number,
    pose: 'idle' | 'point' = 'idle',
    startMs = 0,
    endMs = 6000,
  ) => ({
    ...base,
    id,
    name: id,
    kind: 'character' as const,
    x,
    y: 300,
    width: 140,
    height: 190,
    startMs,
    endMs,
    characterConfig: {
      characterId,
      name: characterId,
      style: 'documentary-silhouette' as const,
      pose,
      expression: 'neutral' as const,
      primaryColor: '#0f172a',
      secondaryColor: '#334155',
      facing: 'right' as const,
    },
  });
  project.scenes[0].layers = [
    actor('actor-a', 'person-a', 300),
    actor('actor-b', 'person-b', 304),
  ];
  const stacked = analyzeMotionProjectVisualQa(project);
  const issue = stacked.issues.find(item => item.code === 'CHARACTER_GROUP_STAGING');
  assert.ok(issue, 'Expected a warning for stacked characters with identical acting');
  assert.deepEqual(issue.layerIds, ['actor-a', 'actor-b']);

  project.scenes[0].layers = [
    actor('actor-a', 'person-a', 240),
    actor('actor-b', 'person-b', 520),
  ];
  const separated = analyzeMotionProjectVisualQa(project);
  assert.equal(separated.issues.some(item => item.code === 'CHARACTER_GROUP_STAGING'), false);

  project.scenes[0].layers = [
    actor('actor-a', 'person-a', 300, 'idle'),
    actor('actor-b', 'person-b', 304, 'point'),
  ];
  const varied = analyzeMotionProjectVisualQa(project);
  assert.equal(varied.issues.some(item => item.code === 'CHARACTER_GROUP_STAGING'), false);
  assert.equal(
    varied.issues.some(item => item.code === 'FOCAL_COLLISION'),
    true,
    'different poses must not hide a real overlap between distinct characters',
  );

  project.scenes[0].layers = [
    actor('actor-a', 'person-a', 240),
    actor('actor-b', 'person-b', 520, 'point'),
  ];
  const separatedVaried = analyzeMotionProjectVisualQa(project);
  assert.equal(
    separatedVaried.issues.some(item => item.code === 'FOCAL_COLLISION'),
    false,
    'separated characters may use different poses without producing a collision warning',
  );

  project.scenes[0].layers = [
    actor('actor-a', 'person-a', 180, 'idle'),
    actor('actor-b', 'person-b', 400, 'point'),
    actor('actor-c', 'person-c', 620, 'idle'),
  ];
  const threePersonConversation = analyzeMotionProjectVisualQa(project);
  assert.equal(
    threePersonConversation.issues.some(item => item.code === 'CHARACTER_GROUP_STAGING'),
    false,
    'three distinct conversation participants should not be flagged as identical stacked blocking',
  );
  assert.equal(
    threePersonConversation.issues.some(item => item.code === 'FOCAL_COLLISION'),
    false,
    'three participants with clear spacing should not produce focal collisions',
  );
  assert.deepEqual(
    project.scenes[0].layers.map(layer => layer.characterConfig?.characterId),
    ['person-a', 'person-b', 'person-c'],
    'the group fixture must preserve three distinct character identities',
  );
});

test('paired character interaction QA requires one giver and receiver, shared timing, a shared prop, and inward staging', () => {
  const project = createBlankMotionProject('paired-interaction-contract');
  const base = project.scenes[0].layers[0];
  const actor = (id: string, role: 'giver' | 'receiver', x: number) => ({
    ...base,
    id,
    name: id,
    kind: 'character' as const,
    x,
    y: 300,
    width: 140,
    height: 190,
    startMs: 500,
    endMs: 4500,
    characterConfig: {
      characterId: id,
      name: id,
      style: 'documentary-silhouette' as const,
      pose: 'hand-over' as const,
      expression: 'focused' as const,
      primaryColor: '#0f172a',
      secondaryColor: '#334155',
      prop: 'parcel' as MotionCharacterConfig['prop'],
      facing: role === 'giver' ? 'right' as const : 'left' as const,
      interactionGroupId: 'parcel-handoff',
      interactionRole: role as MotionCharacterConfig['interactionRole'],
    },
  });
  const giver = actor('giver', 'giver', 260);
  const receiver = actor('receiver', 'receiver', 520);
  project.scenes[0].layers = [giver, receiver];

  const valid = analyzeMotionProjectVisualQa(project);
  assert.equal(valid.issues.some(issue => issue.code === 'CHARACTER_INTERACTION_INVALID'), false);

  receiver.characterConfig.interactionRole = 'giver';
  assert.equal(
    analyzeMotionProjectVisualQa(project).issues.some(issue => issue.code === 'CHARACTER_INTERACTION_INVALID'),
    true,
    'duplicate giver roles must be reported',
  );
  receiver.characterConfig.interactionRole = 'receiver';

  receiver.characterConfig.characterId = giver.characterConfig.characterId;
  assert.equal(
    analyzeMotionProjectVisualQa(project).issues.some(issue => issue.code === 'CHARACTER_INTERACTION_INVALID'),
    true,
    'a handoff between two layers of the same character identity must be reported',
  );
  receiver.characterConfig.characterId = 'receiver';

  receiver.characterConfig.prop = 'phone';
  assert.equal(
    analyzeMotionProjectVisualQa(project).issues.some(issue => issue.code === 'CHARACTER_INTERACTION_INVALID'),
    true,
    'mismatched props must be reported',
  );
  receiver.characterConfig.prop = 'parcel';

  receiver.startMs = 700;
  assert.equal(
    analyzeMotionProjectVisualQa(project).issues.some(issue => issue.code === 'CHARACTER_INTERACTION_INVALID'),
    true,
    'different active intervals must be reported',
  );
  receiver.startMs = 500;

  receiver.characterConfig.facing = 'right';
  assert.equal(
    analyzeMotionProjectVisualQa(project).issues.some(issue => issue.code === 'CHARACTER_INTERACTION_INVALID'),
    true,
    'participants facing the same direction must be reported',
  );
  receiver.characterConfig.facing = 'left';

  project.scenes[0].layers = [giver];
  giver.characterConfig.interactionRole = undefined;
  assert.equal(
    analyzeMotionProjectVisualQa(project).issues.some(issue => issue.code === 'CHARACTER_INTERACTION_INVALID'),
    true,
    'orphaned interaction metadata must be reported',
  );
});

test('character continuity QA flags core visual identity drift but permits acting changes', () => {
  const project = createBlankMotionProject('character-continuity-fixture');
  const base = project.scenes[0].layers[0];
  const characterLayer = (id: string, primaryColor: string, pose: 'idle' | 'point') => ({
    ...base,
    id,
    name: `Mara · ${pose}`,
    kind: 'character' as const,
    characterConfig: {
      characterId: 'mara-01',
      name: 'Mara',
      style: 'documentary-silhouette' as const,
      pose,
      expression: pose === 'idle' ? 'neutral' as const : 'concerned' as const,
      primaryColor,
      secondaryColor: '#334155',
      hairStyle: 'short' as const,
      bodyType: 'average' as const,
      wardrobe: 'casual' as const,
      identitySeed: 42,
    },
  });
  project.scenes[0].layers = [
    characterLayer('mara-beat-1', '#0f172a', 'idle'),
    characterLayer('mara-beat-2', '#0f172a', 'point'),
  ];
  const stable = analyzeMotionProjectVisualQa(project);
  assert.equal(stable.issues.some(issue => issue.code === 'CHARACTER_IDENTITY_DRIFT'), false);

  project.scenes[0].layers[1] = characterLayer('mara-beat-2', '#dc2626', 'point');
  const drift = analyzeMotionProjectVisualQa(project);
  const issue = drift.issues.find(item => item.code === 'CHARACTER_IDENTITY_DRIFT');
  assert.ok(issue, 'Expected a warning when one character ID changes defining colours');
  assert.equal(issue.severity, 'warning');
  assert.deepEqual(issue.layerIds, ['mara-beat-1', 'mara-beat-2']);

  const wardrobeVariant = characterLayer('mara-beat-2', '#0f172a', 'point');
  project.scenes[0].layers[1] = {
    ...wardrobeVariant,
    characterConfig: { ...wardrobeVariant.characterConfig, wardrobe: 'professional' },
  };
  const wardrobeDrift = analyzeMotionProjectVisualQa(project);
  assert.equal(wardrobeDrift.issues.some(item => item.code === 'CHARACTER_IDENTITY_DRIFT'), true, 'Expected wardrobe changes to be detected as identity drift.');
});

test('quantitative visual QA flags charts without metric context or source notes', () => {
  const project = createBlankMotionProject('quantitative-qa-fixture');
  const base = project.scenes[0].layers[0];
  project.scenes[0].layers = [{
    ...base,
    id: 'unsupported-chart',
    name: 'War impact chart',
    kind: 'chart',
    chartConfig: {
      chartType: 'bar',
      title: '',
      data: [{ label: 'A', value: 42, color: '#ef4444' }],
      showValues: true,
      unit: '',
    },
  } as typeof base];

  const report = analyzeMotionProjectVisualQa(project);
  assert.equal(report.issues.some(issue => issue.code === 'UNSUPPORTED_QUANTITATIVE_GRAPHIC'), true);

  project.scenes[0].layers[0] = {
    ...project.scenes[0].layers[0],
    chartConfig: {
      chartType: 'bar',
      title: 'Displacement estimate',
      subtitle: 'Illustrative estimate',
      data: [{ label: 'A', value: 42, color: '#ef4444' }],
      showValues: true,
      unit: 'thousand people',
    },
  };
  project.scenes[0].layers.push({
    ...base,
    id: 'source-note',
    name: 'Source note',
    kind: 'text',
    textConfig: {
      content: 'Source: documented archival estimate',
      fontFamily: 'Arial',
      fontSize: 20,
      fontWeight: 500,
      align: 'left',
      letterSpacing: 0,
      lineHeight: 1.2,
      revealMode: 'none',
    },
  });
  const explained = analyzeMotionProjectVisualQa(project);
  assert.equal(explained.issues.some(issue => issue.code === 'UNSUPPORTED_QUANTITATIVE_GRAPHIC'), false);
});

test('quantitative visual QA flags unlabeled gauges and counters', () => {
  const project = createBlankMotionProject('quantitative-gauge-qa-fixture');
  const base = project.scenes[0].layers[0];
  project.scenes[0].layers = [{
    ...base,
    id: 'unexplained-gauge',
    name: 'Progress gauge',
    kind: 'gauge',
    gaugeConfig: { variant: 'resource-bar', label: '', min: 0, max: 100, fromValue: 0, toValue: 68 },
  } as typeof base];
  const report = analyzeMotionProjectVisualQa(project);
  assert.equal(report.issues.some(issue => issue.code === 'UNSUPPORTED_QUANTITATIVE_GRAPHIC'), true);
});

test('visual QA detects repeated focal composition across consecutive scenes', () => {
  const project = createBlankMotionProject('visual-grammar-fixture');
  const sourceScene = project.scenes[0];
  const base = sourceScene.layers[0];
  const focal = (id: string, kind: 'illustration' | 'map-2d', x: number, y: number) => ({
    ...base,
    id,
    name: id,
    kind,
    x,
    y,
    width: 220,
    height: 160,
    anchorX: 0.5,
    anchorY: 0.5,
    opacity: 1,
    visible: true,
    startMs: 0,
    endMs: sourceScene.durationMs,
    tracks: [],
    ...(kind === 'illustration' ? { illustrationConfig: { preset: 'briefcase' as const } } : {
      mapConfig: {
        region: 'west-africa' as const,
        style: 'editorial-flat' as const,
        highlightCountries: [],
        pins: [],
        routes: [],
      },
    }),
  });
  sourceScene.layers = [
    focal('hero-object', 'illustration', 320, 300),
    focal('regional-map', 'map-2d', 900, 300),
  ];
  const repeated = {
    ...sourceScene,
    id: 'scene-repeated',
    name: 'Repeated visual beat',
    layers: sourceScene.layers.map(layer => ({ ...layer, id: `repeat-${layer.id}` })),
  };
  project.scenes = [sourceScene, repeated];

  const report = analyzeMotionProjectVisualQa(project);
  assert.equal(report.issues.some(issue => issue.code === 'REPETITIVE_VISUAL_GRAMMAR'), true);
});

test('visual QA flags human-centred scenes without explicit people representation', () => {
  const project = createBlankMotionProject('human-representation-fixture');
  project.scenes[0].name = 'The Human Cost';
  const base = project.scenes[0].layers[0];
  project.scenes[0].layers = [{
    ...base,
    id: 'archive-card',
    name: 'Archive document',
    kind: 'evidence-card',
  }];
  const withoutPeople = analyzeMotionProjectVisualQa(project);
  assert.equal(withoutPeople.issues.some(issue => issue.code === 'HUMAN_STORY_WITHOUT_PEOPLE'), true);

  project.scenes[0].layers.push({
    ...base,
    id: 'civilian-character',
    name: 'Civilian',
    kind: 'character',
    characterConfig: {
      characterId: 'civilian-01',
      name: 'Civilian',
      style: 'minimal-editorial',
      pose: 'idle',
      expression: 'concerned',
      primaryColor: '#64748b',
      secondaryColor: '#1e293b',
      prop: 'none',
      cutoutBorder: false,
      facing: 'right',
    },
  });
  const withPeople = analyzeMotionProjectVisualQa(project);
  assert.equal(withPeople.issues.some(issue => issue.code === 'HUMAN_STORY_WITHOUT_PEOPLE'), false);
});

test('visual QA flags dense map labels in an undersized map composition', () => {
  const project = createBlankMotionProject('map-legibility-fixture');
  const base = project.scenes[0].layers[0];
  project.scenes[0].layers = [{
    ...base,
    id: 'crowded-map',
    name: 'Flight route map',
    kind: 'map-2d',
    width: 300,
    height: 190,
    mapConfig: {
      region: 'west-africa',
      style: 'editorial-flat',
      highlightCountries: [],
      pins: Array.from({ length: 5 }, (_, index) => ({
        id: `pin-${index}`,
        label: `Destination ${index}`,
        lon: -5 + index,
        lat: 5 + index,
        color: '#ef4444',
      })),
      routes: [
        { id: 'route-1', fromLon: -5, fromLat: 5, toLon: -4, toLat: 6, color: '#ef4444' },
        { id: 'route-2', fromLon: -4, fromLat: 6, toLon: -3, toLat: 7, color: '#0ea5e9' },
        { id: 'route-3', fromLon: -3, fromLat: 7, toLon: -2, toLat: 8, color: '#22c55e' },
      ],
    },
  } as typeof base];
  const report = analyzeMotionProjectVisualQa(project);
  assert.equal(report.issues.some(issue => issue.code === 'MAP_LEGIBILITY_RISK'), true);
});

test('overlay QA flags overlapping headline and caption hierarchy', () => {
  const project = makePair(0.5, 0.5, 300, 330);
  project.scenes[0].layers[0].name = 'Chapter Headline';
  project.scenes[0].layers[1].name = 'Subtitle Caption';
  for (const layer of project.scenes[0].layers) {
    layer.kind = 'text';
    layer.textConfig = {
      content: layer.name,
      fontFamily: 'Arial',
      fontSize: 32,
      fontWeight: 700,
      align: 'center',
      letterSpacing: 0,
      lineHeight: 1.2,
      revealMode: 'none',
    };
  }
  const report = analyzeMotionProjectVisualQa(project);
  assert.equal(report.issues.some(issue => issue.code === 'OVERLAY_PRIORITY_CONFLICT'), true);
});

test('collision QA uses anchor-adjusted bounds instead of treating layer positions as centres', () => {
  // The left layer ends at x=300 and the right layer begins at x=300.
  // Their anchors differ, but their rendered rectangles only touch.
  const project = makePair(1, 0);
  const report = analyzeMotionProjectVisualQa(project);
  assert.equal(report.issues.some(issue => issue.code === 'FOCAL_COLLISION'), false);
});

test('collision QA still detects genuine overlap with non-centre anchors', () => {
  const project = makePair(0, 0, 300, 330);
  const report = analyzeMotionProjectVisualQa(project);
  assert.equal(report.issues.some(issue => issue.code === 'FOCAL_COLLISION'), true);
});

test('collision QA excludes path layers whose geometry is not their layer rectangle', () => {
  const project = makePair(0.5, 0.5, 300, 330);
  project.scenes[0].layers[1].kind = 'path';
  const report = analyzeMotionProjectVisualQa(project);
  assert.equal(report.issues.some(issue => issue.code === 'FOCAL_COLLISION'), false);
});

test('collision QA catches a transient overlap between authored position keyframes', () => {
  const project = makePair(0.5, 0.5, 200, 500);
  project.scenes[0].layers[1].tracks = [{
    id: 'move-through',
    property: 'x',
    keyframes: [
      { id: 'start', timeMs: 0, value: 500, easing: 'linear' },
      { id: 'end', timeMs: 3000, value: 200, easing: 'linear' },
    ],
  }];
  const report = analyzeMotionProjectVisualQa(project);
  assert.equal(report.issues.some(issue => issue.code === 'FOCAL_COLLISION'), true);
});

test('safe-area QA respects a text layer anchored from its top edge', () => {
  const project = createBlankMotionProject('safe-area-anchor-fixture');
  const title = project.scenes[0].layers[0];
  title.anchorY = 0;
  title.y = 24;
  title.height = 100;
  title.textConfig = {
    content: 'Anchored headline',
    fontFamily: 'Arial',
    fontSize: 32,
    fontWeight: 700,
    align: 'center',
    letterSpacing: 0,
    lineHeight: 1.1,
    revealMode: 'none',
  };
  const report = analyzeMotionProjectVisualQa(project);
  assert.equal(report.issues.some(issue => issue.code === 'SAFE_AREA_VIOLATION'), false);
});

test('collision QA distinguishes text-to-text and text-to-focal collisions', () => {
  const textPair = makePair(0.5, 0.5, 300, 330);
  for (const layer of textPair.scenes[0].layers) {
    layer.kind = 'text';
    layer.textConfig = {
      content: layer.name,
      fontFamily: 'Arial',
      fontSize: 28,
      fontWeight: 700,
      align: 'center',
      letterSpacing: 0,
      lineHeight: 1.2,
      revealMode: 'none',
    };
  }
  const textReport = analyzeMotionProjectVisualQa(textPair);
  assert.equal(textReport.issues.some(issue => issue.code === 'TEXT_COLLISION'), true);

  const mixedPair = makePair(0.5, 0.5, 300, 330);
  mixedPair.scenes[0].layers[0].kind = 'text';
  mixedPair.scenes[0].layers[0].textConfig = {
    content: 'Headline',
    fontFamily: 'Arial',
    fontSize: 28,
    fontWeight: 700,
    align: 'center',
    letterSpacing: 0,
    lineHeight: 1.2,
    revealMode: 'none',
  };
  const mixedReport = analyzeMotionProjectVisualQa(mixedPair);
  assert.equal(mixedReport.issues.some(issue => issue.code === 'TEXT_FOCAL_COLLISION'), true);
});

test('collision QA treats overlapping pose variants of the same character as one subject', () => {
  const project = makePair(0.5, 0.5, 300, 330);
  for (const [index, layer] of project.scenes[0].layers.entries()) {
    layer.kind = 'character';
    layer.characterConfig = {
      characterId: 'same-person',
      name: 'Same Person',
      style: 'minimal-editorial',
      pose: index === 0 ? 'inspect' : 'present',
      expression: 'neutral',
      primaryColor: '#0284c7',
      secondaryColor: '#0f172a',
      prop: 'none',
      cutoutBorder: false,
      facing: 'right',
    };
  }
  const report = analyzeMotionProjectVisualQa(project);
  assert.equal(report.issues.some(issue => issue.code === 'FOCAL_COLLISION'), false);
});


test('canonical character profiles are enforced while acting remains editable', () => {
  const profile = resolveMotionCharacterProfile('documentary-subject');
  assert.ok(profile);
  const project = createBlankMotionProject('canonical-character-profile-fixture');
  const base = project.scenes[0].layers[0];
  const canonical = applyCharacterProfile({
    ...profile.config,
    pose: 'point',
    expression: 'curious',
  }, profile);
  project.scenes[0].layers = [{
    ...base,
    id: 'documentary-subject-scene-1',
    name: 'Documentary subject',
    kind: 'character',
    characterConfig: canonical,
  }];

  const valid = analyzeMotionProjectVisualQa(project);
  assert.equal(valid.issues.some(issue => issue.code === 'CHARACTER_IDENTITY_DRIFT'), false);

  project.scenes[0].layers[0] = {
    ...project.scenes[0].layers[0],
    characterConfig: { ...canonical, wardrobe: 'professional' },
  };
  const drift = analyzeMotionProjectVisualQa(project);
  const issue = drift.issues.find(item => item.code === 'CHARACTER_IDENTITY_DRIFT');
  assert.ok(issue, 'Expected canonical wardrobe drift to be detected');
  assert.deepEqual(issue.layerIds, ['documentary-subject-scene-1']);

  const repaired = applyCharacterProfile(project.scenes[0].layers[0].characterConfig!, profile);
  assert.equal(repaired.wardrobe, profile.config.wardrobe);
  assert.equal(repaired.identitySeed, profile.config.identitySeed);
  assert.equal(repaired.pose, 'point');
  assert.equal(repaired.expression, 'curious');

  for (const [trait, alteredConfig] of [
    ['skin colour', { ...canonical, skinColor: '#f0c8a0' }],
    ['hair colour', { ...canonical, hairColor: '#f0c8a0' }],
    ['accent colour', { ...canonical, accentColor: '#f0c8a0' }],
  ] as const) {
    project.scenes[0].layers[0] = {
      ...project.scenes[0].layers[0],
      characterConfig: alteredConfig,
    };
    const altered = analyzeMotionProjectVisualQa(project);
    assert.equal(
      altered.issues.some(issue => issue.code === 'CHARACTER_IDENTITY_DRIFT'),
      true,
      `Expected canonical ${trait} drift to be detected`,
    );
  }
});

test('character continuity QA spans separate scenes while allowing pose, expression, and facing changes', () => {
  const project = createBlankMotionProject('cross-scene-character-continuity');
  const firstScene = project.scenes[0];
  firstScene.id = 'scene-arrival';
  firstScene.name = 'Arrival';
  firstScene.durationMs = 4000;
  const base = firstScene.layers[0];
  const firstCharacter = {
    ...base,
    id: 'mara-arrival',
    name: 'Mara arrival',
    kind: 'character' as const,
    characterConfig: {
      characterId: 'mara-01',
      name: 'Mara',
      style: 'playful-cartoon' as const,
      pose: 'idle' as const,
      expression: 'neutral' as const,
      primaryColor: '#2563eb',
      secondaryColor: '#1e293b',
      skinColor: '#a66b48',
      hairColor: '#172554',
      hairStyle: 'curly' as const,
      bodyType: 'average' as const,
      wardrobe: 'professional' as const,
      identitySeed: 8421,
      facing: 'right' as const,
    },
  };
  firstScene.layers = [firstCharacter];

  const secondScene = {
    ...firstScene,
    id: 'scene-conversation',
    name: 'Conversation',
    layers: [{
      ...firstCharacter,
      id: 'mara-conversation',
      name: 'Mara conversation',
      x: 460,
      characterConfig: {
        ...firstCharacter.characterConfig,
        pose: 'point' as const,
        expression: 'confident' as const,
        facing: 'left' as const,
      },
    }],
  };
  project.scenes = [firstScene, secondScene];

  const stable = analyzeMotionProjectVisualQa(project);
  assert.equal(stable.issues.some(issue => issue.code === 'CHARACTER_IDENTITY_DRIFT'), false,
    'The same character must retain identity across scenes while acting and facing evolve');

  project.scenes[1].layers[0] = {
    ...project.scenes[1].layers[0],
    characterConfig: {
      ...project.scenes[1].layers[0].characterConfig!,
      hairStyle: 'headwrap',
    },
  };
  const drift = analyzeMotionProjectVisualQa(project);
  const issue = drift.issues.find(item => item.code === 'CHARACTER_IDENTITY_DRIFT');
  assert.ok(issue, 'A cross-scene hair change must be reported as identity drift');
  assert.deepEqual(issue.layerIds, ['mara-arrival', 'mara-conversation']);
});


test('caption safe-area QA reserves a lower margin and samples interpolated motion', () => {
  const project = createBlankMotionProject('caption-safe-area-fixture');
  const scene = project.scenes[0];
  const base = scene.layers[0];
  const caption = {
    ...base,
    id: 'bottom-caption',
    name: 'Bottom Caption',
    kind: 'text' as const,
    x: project.width / 2,
    y: project.height * 0.94,
    width: project.width * 0.72,
    height: 54,
    startMs: 0,
    endMs: scene.durationMs,
    textConfig: {
      content: 'A readable caption line',
      fontFamily: 'Arial',
      fontSize: 24,
      fontWeight: 500,
      align: 'center' as const,
      letterSpacing: 0,
      lineHeight: 1.2,
      revealMode: 'none' as const,
    },
  };
  scene.layers = [caption];
  const lowerCaption = analyzeMotionProjectVisualQa(project);
  assert.equal(lowerCaption.issues.some(issue => issue.code === 'SAFE_AREA_VIOLATION' && issue.layerIds?.includes('bottom-caption')), true);

  scene.layers[0] = {
    ...caption,
    y: project.height / 2,
    tracks: [{
      id: 'caption-crosses-safe-edge',
      property: 'y',
      keyframes: [
        { id: 'safe-start', timeMs: 0, value: project.height / 2, easing: 'linear' },
        { id: 'safe-end', timeMs: scene.durationMs, value: project.height * 0.94, easing: 'linear' },
      ],
    }],
  };
  const movingCaption = analyzeMotionProjectVisualQa(project);
  assert.equal(movingCaption.issues.some(issue => issue.code === 'SAFE_AREA_VIOLATION' && issue.layerIds?.includes('bottom-caption')), true);
});
