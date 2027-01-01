import assert from 'node:assert/strict';
import test from 'node:test';
import {
  MOTION_2D_ASSET_REGISTRY,
  MOTION_3D_ASSET_REGISTRY,
  MOTION_ASSET_REGISTRY,
  MOTION_ASSET_TAXONOMY,
  MOTION_LEGACY_ASSET_DEFAULTS,
  getMotionAssetById,
} from './assetRegistry';
import { ILLUSTRATION_CATALOG, drawIllustrationPreset } from './motionCutoutLibrary';
import { drawParametricCharacter } from './motionNativePrimitives';
import { MotionProjectSchema, type MotionCharacterConfig, type MotionLayer, type MotionThreePrimitive } from './motionTypes';
import { MotionIllustrationPresetEnum, MotionThreePrimitiveEnum } from './motionAiTypes';
import { createBalanced2DAssetShowcaseTemplate, createBalanced2DAssetShowcaseVariant, createBlankMotionProject, createGeographicExplainerTemplate, createPaperCutoutDocumentaryTemplate } from './motionTemplates';
import { parseMotionProjects } from './motionProjectStorage';
import { sanitizeMotionProjectForCloud } from './motionAssets';
import { resolveMotionAsset } from './assetResolver';
import { getRegionPolygons, REGION_BOUNDS } from './motionGeoData';
import { getMotionStyleById, resolveMotionStyleId, resolveMotionStyleSpec } from './motionStyles';
import { detectFeaturesRequiringChromium } from '../../../server/motionLimits';
import { assertMotionWebmRendererAvailability } from './motionVideoExporter';


test('phase 4 character rig renders expanded acting, expressions and identity variants at portrait and landscape sizes', () => {
  const poses = ['idle', 'walk', 'point', 'present', 'inspect', 'alert', 'sit', 'run', 'carry', 'collaborate', 'react', 'celebrate', 'worry', 'relieved', 'determined', 'hand-over', 'interact'] as const;
  const expressions = ['neutral', 'curious', 'happy', 'concerned', 'surprised', 'focused', 'confused', 'confident', 'sad', 'relieved', 'determined'] as const;
  for (const [width, height] of [[180, 320], [320, 180]] as const) {
    for (const pose of poses) {
      for (const expression of expressions) {
        const calls: string[] = [];
        const ctx = new Proxy({}, {
          get(_target, property) {
            return (..._args: unknown[]) => { calls.push(String(property)); };
          },
        }) as CanvasRenderingContext2D;
        assert.doesNotThrow(() => drawParametricCharacter(ctx, {
          characterId: 'continuity-hero',
          name: 'Continuity Hero',
          style: 'playful-cartoon',
          pose,
          expression,
          primaryColor: '#2563eb',
          secondaryColor: '#1e293b',
          skinColor: '#a66b48',
          hairColor: '#172554',
          hairStyle: 'curly',
          bodyType: 'broad',
          wardrobe: 'professional',
          identitySeed: 42,
          accentColor: '#facc15',
          prop: 'clipboard',
          cutoutBorder: true,
        }, width, height, 1450), `Failed to render ${pose}/${expression} at ${width}x${height}.`);
        assert.ok(calls.includes('beginPath'), `Expected visible character geometry for ${pose}/${expression}.`);
      }
    }
  }
});

test('character continuity traits survive project schema parsing without changing legacy defaults', () => {
  const project = createBalanced2DAssetShowcaseTemplate('phase-4-character-schema');
  const base = project.scenes[0].layers[0];
  project.scenes[0].layers.push({
    ...base,
    id: 'phase-4-character-layer',
    name: 'Recurring Character',
    kind: 'character',
    characterConfig: {
      characterId: 'story-protagonist',
      name: 'Story Protagonist',
      style: 'playful-cartoon',
      pose: 'hand-over',
      expression: 'determined',
      primaryColor: '#2563eb',
      secondaryColor: '#1e293b',
      hairStyle: 'headwrap',
      bodyType: 'average',
      wardrobe: 'traditional',
      identitySeed: 2026,
    },
  });
  const parsed = MotionProjectSchema.safeParse(project);
  assert.equal(parsed.success, true, parsed.success ? undefined : parsed.error.issues.map(issue => `${issue.path.join('.')}: ${issue.message}`).join('; '));
  if (parsed.success) {
    const config = parsed.data.scenes[0].layers.find(layer => layer.id === 'phase-4-character-layer')?.characterConfig as MotionCharacterConfig | undefined;
    assert.equal(config?.characterId, 'story-protagonist');
    assert.equal(config?.hairStyle, 'headwrap');
    assert.equal(config?.bodyType, 'average');
    assert.equal(config?.wardrobe, 'traditional');
    assert.equal(config?.identitySeed, 2026);
    assert.equal(config?.pose, 'hand-over');
    assert.equal(config?.expression, 'determined');
  }
});

test('motion asset registry mirrors every existing procedural illustration without changing IDs', () => {
  assert.deepEqual(
    MOTION_2D_ASSET_REGISTRY.map(asset => asset.id).sort(),
    ILLUSTRATION_CATALOG.map(asset => asset.id).sort(),
  );
  assert.equal(new Set(MOTION_2D_ASSET_REGISTRY.map(asset => asset.id)).size, MOTION_2D_ASSET_REGISTRY.length);
  assert.ok(MOTION_2D_ASSET_REGISTRY.every(asset => asset.domain === '2d' && asset.renderStrategy === 'canvas-procedural'));
});

test('human illustration family is registered with distinct semantic roles', () => {
  for (const id of ['person-presenter', 'person-worker', 'person-student']) {
    const asset = MOTION_2D_ASSET_REGISTRY.find(item => item.id === id);
    assert.ok(asset, `Expected ${id} to be registered.`);
    assert.equal(asset.category, 'people');
    assert.ok(asset.tags.includes('person'));
    assert.ok(asset.genres.length > 0);
    assert.equal(asset.status, 'available');
    assert.equal(asset.rendererCapabilities.browserCanvas, 'native');
    assert.equal(asset.rendererCapabilities.chromiumExport, 'native');
  }
});

test('phase 3 balanced 2D families are registered with semantic metadata and native renderer paths', () => {
  const expected = ["person-presenter","person-worker","person-student","person-doctor","person-farmer","person-journalist","animal-bird","animal-elephant","animal-fish","vehicle-car","vehicle-train","architecture-house","architecture-factory","nature-tree","nature-mountain","nature-wave","food-apple","food-bowl","everyday-book","everyday-lamp","editorial-megaphone","business-storefront","business-shopping-bag","person-nurse","person-child","animal-dog","animal-lion","animal-butterfly","science-dna","technology-server"] as const;
  for (const id of expected) {
    const asset = MOTION_2D_ASSET_REGISTRY.find(item => item.id === id);
    assert.ok(asset, `Expected ${id} to be registered.`);
    assert.ok(asset.name.length > 2);
    assert.ok(asset.tags.length >= 3);
    assert.ok(asset.genres.length >= 3);
    assert.equal(asset.status, 'available');
    assert.equal(asset.rendererCapabilities.browserCanvas, 'native');
    assert.equal(asset.rendererCapabilities.chromiumExport, 'native');
  }
});

test('every procedural illustration executes visible drawing paths at portrait and landscape sizes', () => {
  assert.equal(ILLUSTRATION_CATALOG.length, 52);
  for (const { id } of ILLUSTRATION_CATALOG) {
    for (const [width, height] of [[180, 320], [320, 180]] as const) {
      const calls: string[] = [];
      const ctx = new Proxy({}, {
        get(_target, property) {
          return (..._args: unknown[]) => { calls.push(String(property)); };
        },
      }) as CanvasRenderingContext2D;
      assert.doesNotThrow(() => drawIllustrationPreset(ctx, id, width, height), `Renderer threw for ${id} at ${width}x${height}.`);
      assert.ok(calls.includes('beginPath'), `Expected ${id} to draw a path.`);
      assert.ok(calls.includes('fill') || calls.includes('stroke') || calls.includes('fillRect'), `Expected ${id} to produce visible drawing operations.`);
    }
  }
});

test('human, wildlife, nature, transport, architecture and object presets retain sticker-cutout silhouettes in portrait and landscape', () => {
  for (const id of ['person-presenter', 'person-worker', 'person-student', 'person-doctor', 'person-farmer', 'person-journalist', 'person-nurse', 'person-child', 'animal-bird', 'animal-elephant', 'animal-fish', 'animal-dog', 'animal-lion', 'animal-butterfly', 'nature-tree', 'nature-mountain', 'nature-wave', 'vehicle-train', 'architecture-house', 'architecture-factory', 'food-apple', 'food-bowl', 'everyday-book', 'everyday-lamp', 'editorial-megaphone', 'business-storefront', 'business-shopping-bag', 'technology-server'] as const) {
    for (const [width, height] of [[180, 320], [320, 180]] as const) {
      let shadowBlur = 0;
      let shadowedStrokeCount = 0;
      const shadowStack: number[] = [];
      const ctx = new Proxy({}, {
        get(_target, property) {
          if (property === 'save') return () => { shadowStack.push(shadowBlur); };
          if (property === 'restore') return () => { shadowBlur = shadowStack.pop() ?? 0; };
          if (property === 'stroke') return () => { if (shadowBlur > 0) shadowedStrokeCount += 1; };
          return (..._args: unknown[]) => undefined;
        },
        set(_target, property, value) {
          if (property === 'shadowBlur') shadowBlur = Number(value);
          return true;
        },
      }) as CanvasRenderingContext2D;
      drawIllustrationPreset(ctx, id, width, height, { cutoutBorder: true });
      assert.ok(
        shadowedStrokeCount > 0,
        `Expected ${id} to draw a real sticker-cutout outline at ${width}x${height}.`,
      );
    }
  }
});

test('compound animal silhouettes outline secondary parts, not only their central body', () => {
  for (const [id, minimumOutlinePasses] of [['animal-dog', 4], ['animal-butterfly', 2]] as const) {
    for (const [width, height] of [[180, 320], [320, 180]] as const) {
      let shadowBlur = 0;
      let outlinedStrokes = 0;
      const shadowStack: number[] = [];
      const ctx = new Proxy({}, {
        get(_target, property) {
          if (property === 'save') return () => { shadowStack.push(shadowBlur); };
          if (property === 'restore') return () => { shadowBlur = shadowStack.pop() ?? 0; };
          if (property === 'stroke') {
            return () => {
              if (shadowBlur > 0) outlinedStrokes += 1;
            };
          }
          return (..._args: unknown[]) => undefined;
        },
        set(_target, property, value) {
          if (property === 'shadowBlur') shadowBlur = Number(value);
          return true;
        },
      }) as CanvasRenderingContext2D;
      drawIllustrationPreset(ctx, id, width, height, { cutoutBorder: true });
      assert.ok(
        outlinedStrokes >= minimumOutlinePasses,
        `Expected ${id} to outline its separate silhouette components at ${width}x${height}; got ${outlinedStrokes} outline passes.`,
      );
    }
  }
});

test('secondary silhouette components receive cutout borders across asset families', () => {
  const expectedOutlinePasses = [
    ['animal-bird', 2],
    ['animal-elephant', 4],
    ['animal-fish', 2],
    ['animal-lion', 2],
    ['vehicle-car', 2],
    ['vehicle-train', 2],
    ['everyday-lamp', 2],
    ['food-apple', 3],
    ['business-shopping-bag', 2],
    ['business-storefront', 1],
    ['editorial-megaphone', 2],
  ] as const;

  for (const [id, minimumOutlinePasses] of expectedOutlinePasses) {
    for (const [width, height] of [[180, 320], [320, 180]] as const) {
      let shadowBlur = 0;
      let outlinedStrokes = 0;
      let fills = 0;
      const shadowStack: number[] = [];
      const ctx = new Proxy({}, {
        get(_target, property) {
          if (property === 'save') return () => { shadowStack.push(shadowBlur); };
          if (property === 'restore') return () => { shadowBlur = shadowStack.pop() ?? 0; };
          if (property === 'stroke') return () => { if (shadowBlur > 0) outlinedStrokes += 1; };
          if (property === 'fill') return () => { fills += 1; };
          return (..._args: unknown[]) => undefined;
        },
        set(_target, property, value) {
          if (property === 'shadowBlur') shadowBlur = Number(value);
          return true;
        },
      }) as CanvasRenderingContext2D;

      drawIllustrationPreset(ctx, id, width, height, { cutoutBorder: true });
      assert.ok(
        outlinedStrokes >= minimumOutlinePasses,
        `Expected ${id} to outline its separate silhouette components at ${width}x${height}; got ${outlinedStrokes} outline passes.`,
      );
      if (id === 'business-storefront') {
        assert.ok(fills > 0, 'Expected the storefront outer path to be filled after its outline pass.');
      }
    }
  }
});

test('live asset preview strip uses 20 production-rendered retina thumbnails', async () => {
  const { readFile } = await import('node:fs/promises');
  const source = await readFile(new URL('../../components/motion/MotionTemplateLibraryModal.tsx', import.meta.url), 'utf8');
  const previewList = source.match(/const ASSET_PREVIEW_IDS:[^=]+=[\s\S]*?\];/);
  assert.ok(previewList, 'Expected the live asset preview list.');
  const previewIds = [...previewList[0].matchAll(/'([^']+)'/g)].map(match => match[1]);
  assert.equal(previewIds.length, 20);
  assert.equal(new Set(previewIds).size, 20);
  assert.ok(previewIds.every(id => ILLUSTRATION_CATALOG.some(asset => asset.id === id)));
  assert.match(source, /drawIllustrationPreset\(context, id, canvas\.width, canvas\.height/);
  assert.match(source, /width=\{240\}\s+height=\{176\}/);
  assert.match(source, /function MotionAssetAtlas\(\)/);
  assert.match(source, /<span title=\{preset\?\.name \?\? id\}>\{preset\?\.name \?\? id\}<\/span>/);
  assert.match(source, /aria-label=\{\`\$\{preset\.name\}, \$\{preset\.category\}, portrait and landscape previews\`\}/);
  assert.match(source, /<span title=\{preset\.name\}>\{preset\.name\}<\/span>/);
  assert.match(source, /ILLUSTRATION_CATALOG\.map\(\(preset, index\)/);
  assert.match(source, /width=\{96\}\s+height=\{144\}/);
  assert.match(source, /width=\{144\}\s+height=\{96\}/);
  assert.match(source, /drawIllustrationPreset\(context, preset\.id, canvas\.width, canvas\.height/);
});

test('balanced 2D showcase template contains representative production-renderable sample scenes', () => {
  const project = createBalanced2DAssetShowcaseTemplate('phase-3-asset-showcase');
  assert.equal(project.templateId, 'balanced-2d-asset-showcase');
  assert.equal(project.scenes.length, 4);
  const presets = project.scenes.flatMap(scene => scene.layers
    .filter(layer => layer.kind === 'illustration')
    .map(layer => layer.illustrationConfig?.preset)
    .filter(Boolean));
  assert.deepEqual(presets, [
    'person-doctor', 'person-farmer', 'person-student',
    'animal-elephant', 'nature-tree', 'animal-bird',
    'food-apple', 'everyday-book', 'business-storefront',
    'science-dna', 'technology-server', 'vehicle-car',
  ]);
  assert.ok(project.scenes.every(scene => scene.durationMs === 5200));
  for (const scene of project.scenes) {
    const illustrations = scene.layers.filter(layer => layer.kind === 'illustration');
    const labels = scene.layers.filter(layer => layer.kind === 'text' && layer.name.endsWith(' Label'));
    assert.equal(illustrations.length, 3, `Expected three illustration assets in ${scene.id}.`);
    assert.equal(labels.length, 3, `Expected a visible caption for every asset in ${scene.id}.`);
    assert.ok(illustrations.every(layer => layer.y === 380 && layer.height === 225));
    assert.ok(labels.every(layer =>
      layer.y === 565 && layer.width === 280 && layer.textConfig?.content && layer.textConfig.fontSize === 34,
    ));
    const heading = scene.layers.find(layer => layer.kind === 'text' && layer.name === 'Scene Heading');
    assert.ok(heading?.textConfig?.fontSize === 40, `Expected a mobile-legible heading in ${scene.id}.`);
  }
});

test('balanced 2D showcase ships valid native aspect variants with every layer inside safe canvas bounds', () => {
  const project = createBalanced2DAssetShowcaseTemplate('phase-3-responsive-showcase');
  const parsed = MotionProjectSchema.safeParse(project);
  assert.equal(parsed.success, true, parsed.success ? undefined : parsed.error.issues.map(issue => `${issue.path.join('.')}: ${issue.message}`).join('; '));

  for (const [ratio, width, height] of [
    ['9:16', 720, 1280],
    ['1:1', 1080, 1080],
    ['4:5', 864, 1080],
    ['21:9', 1920, 822],
  ] as const) {
    const variant = project.aspectVariants?.[ratio];
    assert.ok(variant, `Expected a native ${ratio} variant.`);
    assert.equal(variant.width, width);
    assert.equal(variant.height, height);
    assert.equal(variant.scenes.length, 4);
    for (const scene of variant.scenes) {
      for (const layer of scene.layers.filter(item => item.visible)) {
        assert.ok(layer.x - layer.width / 2 >= 32, `${ratio} ${layer.id} exceeds the left safe area.`);
        assert.ok(layer.x + layer.width / 2 <= width - 32, `${ratio} ${layer.id} exceeds the right safe area.`);
        assert.ok(layer.y - layer.height / 2 >= 32, `${ratio} ${layer.id} exceeds the top safe area.`);
        assert.ok(layer.y + layer.height / 2 <= height - 32, `${ratio} ${layer.id} exceeds the bottom safe area.`);
      }
      assert.equal(scene.layers.filter(layer => layer.kind === 'illustration').length, 3);
      assert.equal(scene.layers.filter(layer => layer.kind === 'text' && layer.name.endsWith(' Label')).length, 3);
    }
  }
});

test('balanced 2D showcase layout compiler retains layer identities and adapts portrait and square geometry', () => {
  const project = createBalanced2DAssetShowcaseTemplate('phase-3-layout-identity');
  const vertical = createBalanced2DAssetShowcaseVariant(project.scenes, 720, 1280, '9:16');
  const square = createBalanced2DAssetShowcaseVariant(project.scenes, 1080, 1080, '1:1');
  const wideFullHd = createBalanced2DAssetShowcaseVariant(vertical, 1920, 1080, '16:9');
  const verticalFullHd = createBalanced2DAssetShowcaseVariant(project.scenes, 1080, 1920, '9:16');
  const portraitFourFive = createBalanced2DAssetShowcaseVariant(project.scenes, 1080, 1350, '4:5');
  assert.deepEqual(vertical.map(scene => scene.id), project.scenes.map(scene => scene.id));
  assert.deepEqual(square.map(scene => scene.id), project.scenes.map(scene => scene.id));
  assert.deepEqual(wideFullHd.map(scene => scene.id), project.scenes.map(scene => scene.id));
  assert.deepEqual(verticalFullHd.map(scene => scene.id), project.scenes.map(scene => scene.id));
  assert.deepEqual(portraitFourFive.map(scene => scene.id), project.scenes.map(scene => scene.id));
  for (const [index, scene] of project.scenes.entries()) {
    assert.deepEqual(vertical[index].layers.map(layer => layer.id), scene.layers.map(layer => layer.id));
    assert.deepEqual(square[index].layers.map(layer => layer.id), scene.layers.map(layer => layer.id));
    const verticalX = vertical[index].layers.filter(layer => layer.kind === 'illustration').map(layer => layer.x);
    assert.deepEqual(verticalX, [360, 360, 360]);
    const squareX = square[index].layers.filter(layer => layer.kind === 'illustration').map(layer => layer.x);
    assert.ok(squareX.every((value, position) => Math.abs(value - [320, 760, 540][position]) < 0.5), `Unexpected square illustration positions: ${squareX.join(', ')}`);
    const wideX = wideFullHd[index].layers.filter(layer => layer.kind === 'illustration').map(layer => layer.x);
    assert.deepEqual(wideX, [390, 960, 1530]);
    assert.deepEqual(verticalFullHd[index].layers.filter(layer => layer.kind === 'illustration').map(layer => layer.x), [540, 540, 540]);
    assert.deepEqual(portraitFourFive[index].layers.filter(layer => layer.kind === 'illustration').map(layer => layer.x), [540, 540, 540]);
  }
});

test('cloud sanitization retains every supported responsive showcase variant', () => {
  const project = createBalanced2DAssetShowcaseTemplate('phase-3-cloud-variants');
  const sanitized = sanitizeMotionProjectForCloud(project);
  assert.deepEqual(
    Object.keys(sanitized.aspectVariants ?? {}).sort(),
    ['1:1', '21:9', '4:5', '9:16'].sort(),
  );
  const parsed = MotionProjectSchema.safeParse(sanitized);
  assert.equal(parsed.success, true, parsed.success ? undefined : parsed.error.issues.map(issue => `${issue.path.join('.')}: ${issue.message}`).join('; '));
});

test('motion 3D registry covers the complete typed primitive inventory', () => {
  const expected: MotionThreePrimitive[] = [
    'terrain-map', 'globe', 'silicon-wafer', 'prism', 'orbital-node', 'product-phone',
    'product-headphones-over-ear', 'product-box', 'data-towers', 'cube-cluster', 'camera-lens', 'medical-molecule',
    'pharma-amber-vial', 'blue-diamond-tablet',
    'security-hardware-key', 'credential-vault-lock',
    'optical-barcode-scanner', 'retail-pos-terminal',
    'flight-data-recorder', 'underwater-locator-beacon',
    'highway-sedan-brake', 'traffic-wave-ring',
    'editorial-dossier-desk', 'verification-seal-loupe',
    'grid-power-transformer', 'domestic-breaker-socket',
    'orbital-satellite', 'architectural-monument', 'industrial-turbine',
    'last-spark-cinema', 'museum-woke-up', 'sea-that-vanished', 'dinosaurs-lost-earth', 'planet-that-froze', 'sahara-was-green', 'great-zimbabwe', 'human-brain', 'titanic-sank', 'golden-mali', 'pompeii-forgotten', 'black-holes', 'library-alexandria',
  ];
  assert.deepEqual(MOTION_3D_ASSET_REGISTRY.filter(asset => asset.renderStrategy !== 'three-gltf').map(asset => asset.id).sort(), expected.sort());
  assert.equal(new Set(MOTION_3D_ASSET_REGISTRY.map(asset => asset.id)).size, expected.length + 1);
  assert.ok(MOTION_3D_ASSET_REGISTRY.every(asset => asset.domain === '3d'));
});


test('renderer capability matrix declares native browser and Chromium export paths without false SVG fallback support', () => {
  for (const asset of MOTION_2D_ASSET_REGISTRY) {
    assert.deepEqual(asset.rendererCapabilities, {
      browserCanvas: 'native',
      browserThree: 'unsupported',
      browserWebglFallback: 'not-applicable',
      browserWebmExport: 'native',
      chromiumExport: 'native',
      svgFallback: 'unsupported',
    }, `Unexpected 2D renderer capability declaration for ${asset.id}`);
  }

  for (const asset of MOTION_3D_ASSET_REGISTRY) {
    assert.deepEqual(asset.rendererCapabilities, {
      browserCanvas: 'unsupported',
      browserThree: 'native',
      browserWebglFallback: asset.id === 'terrain-map' || asset.id === 'globe' || asset.id === 'product-headphones-over-ear' || asset.id === 'pharma-amber-vial' || asset.id === 'blue-diamond-tablet' || asset.id === 'security-hardware-key' || asset.id === 'credential-vault-lock' || asset.id === 'optical-barcode-scanner' || asset.id === 'retail-pos-terminal' || asset.id === 'flight-data-recorder' || asset.id === 'underwater-locator-beacon' || asset.id === 'highway-sedan-brake' || asset.id === 'traffic-wave-ring' || asset.id === 'editorial-dossier-desk' || asset.id === 'verification-seal-loupe' || asset.id === 'grid-power-transformer' || asset.id === 'domestic-breaker-socket' || ['silicon-wafer', 'data-towers', 'product-phone', 'medical-molecule', 'orbital-satellite', 'architectural-monument', 'industrial-turbine'].includes(asset.id) ? 'approximation' : 'unavailable',
      browserWebmExport: 'native',
      chromiumExport: 'native',
      svgFallback: 'unsupported',
    }, `Unexpected 3D renderer capability declaration for ${asset.id}`);
  }
});


test('browser WebM export fails closed instead of encoding 3D placeholders without WebGL', () => {
  assert.doesNotThrow(() => assertMotionWebmRendererAvailability(false, false));
  assert.doesNotThrow(() => assertMotionWebmRendererAvailability(true, true));
  assert.throws(
    () => assertMotionWebmRendererAvailability(true, false),
    /WEBGL_UNAVAILABLE_ON_BROWSER_EXPORT/,
  );
});

test('browser WebM export is explicitly covered by every production asset capability contract', () => {
  assert.ok(MOTION_ASSET_REGISTRY.every(asset => asset.rendererCapabilities.browserWebmExport === 'native'));
  assert.ok(MOTION_ASSET_REGISTRY.every(asset => asset.rendererCapabilities.chromiumExport === 'native'));
});

test('legacy asset defaults are centralized and explicitly consumed by renderers', async () => {
  assert.deepEqual(MOTION_LEGACY_ASSET_DEFAULTS, {
    illustration: 'wafer-chip',
    icon: 'wafer-chip',
    object3d: 'silicon-wafer',
    map3d: 'terrain-map',
  });
  const { readFile } = await import('node:fs/promises');
  const canvasSource = await readFile(new URL('./motionCanvasEngine.ts', import.meta.url), 'utf8');
  const threeSource = await readFile(new URL('./motionThreeRenderer.ts', import.meta.url), 'utf8');
  assert.match(canvasSource, /MOTION_LEGACY_ASSET_DEFAULTS\[layer\.kind\]/);
  assert.match(canvasSource, /layer\.illustrationConfig\?\.preset \?\? MOTION_LEGACY_ASSET_DEFAULTS\[layer\.kind\]/);
  assert.match(threeSource, /MOTION_LEGACY_ASSET_DEFAULTS\.object3d/);
  assert.match(threeSource, /MOTION_LEGACY_ASSET_DEFAULTS\.map3d/);
});

test('style resolution preserves the explicit default but rejects unknown primary and secondary IDs', () => {
  assert.equal(resolveMotionStyleId(), 'technical-3d-cutaway');
  assert.equal(resolveMotionStyleId('paper-cutout-documentary'), 'paper-cutout-documentary');
  assert.equal(getMotionStyleById('paper-cutout-documentary').id, 'paper-cutout-documentary');
  assert.throws(
    () => resolveMotionStyleId('unknown-legacy-style'),
    /MOTION_STYLE_UNRESOLVED/,
  );
  assert.throws(
    () => resolveMotionStyleId(''),
    /MOTION_STYLE_UNRESOLVED/,
  );
  assert.throws(
    () => resolveMotionStyleSpec({
      primaryStyleId: 'technical-3d-cutaway',
      secondaryStyleId: 'unknown-secondary-style',
    }),
    /MOTION_STYLE_UNRESOLVED/,
  );
  assert.throws(
    () => resolveMotionStyleSpec({
      primaryStyleId: 'technical-3d-cutaway',
      secondaryStyleId: '',
    }),
    /MOTION_STYLE_UNRESOLVED/,
  );
});

test('registry exposes only known assets and keeps planned taxonomy separate from inventory', () => {
  assert.equal(getMotionAssetById('medical-capsule')?.category, 'medicine');
  assert.equal(getMotionAssetById('not-yet-implemented-animal'), undefined);
  assert.ok(MOTION_ASSET_TAXONOMY.includes('animals'));
  assert.equal(MOTION_ASSET_REGISTRY.some(asset => asset.category === 'animals'), false);
});

test('AI selectability is explicit for current 3D schema support', () => {
  const aiSelectable = MOTION_3D_ASSET_REGISTRY.filter(asset => asset.aiSelectable).map(asset => asset.id).sort();
  assert.deepEqual(aiSelectable, [
    'architectural-monument', 'data-towers', 'industrial-turbine', 'medical-molecule',
    'orbital-satellite', 'product-phone', 'silicon-wafer',
  ].sort());
});

test('AI schema allowlists exactly match registry AI-selectability declarations', () => {
  const aiIllustrations = [...MotionIllustrationPresetEnum.options].sort();
  const registeredIllustrations = MOTION_2D_ASSET_REGISTRY.filter(asset => asset.aiSelectable).map(asset => asset.id).sort();
  assert.deepEqual(registeredIllustrations, aiIllustrations);

  const aiThreePrimitives = [...MotionThreePrimitiveEnum.options].sort();
  const registeredThreePrimitives = MOTION_3D_ASSET_REGISTRY.filter(asset => asset.aiSelectable).map(asset => asset.id).sort();
  assert.deepEqual(registeredThreePrimitives, aiThreePrimitives);
});


test('legacy saved Motion Studio projects preserve their asset IDs, scene timing, and visual content', () => {
  const legacyProjects = [
    createGeographicExplainerTemplate('legacy-geo-project'),
    createPaperCutoutDocumentaryTemplate('legacy-doc-project'),
  ].map(project => JSON.parse(JSON.stringify(project)) as typeof project);
  // Style metadata is not required to replay already-compiled scenes; preserve old content
  // even if its former style ID is no longer in the current style catalog.
  legacyProjects[0].aiMeta = {
    ...legacyProjects[0].aiMeta,
    primaryStyleId: 'legacy-style-id-no-longer-in-catalog',
  };

  const restored = parseMotionProjects(JSON.stringify(legacyProjects));
  assert.equal(restored.length, legacyProjects.length);
  assert.equal(
    restored.find(project => project.id === 'legacy-geo-project')?.aiMeta?.primaryStyleId,
    'legacy-style-id-no-longer-in-catalog',
  );

  for (const original of legacyProjects) {
    const restoredProject = restored.find(project => project.id === original.id);
    assert.ok(restoredProject, `Expected legacy project ${original.id} to load.`);

    assert.deepEqual(
      restoredProject.scenes.map(scene => ({ id: scene.id, durationMs: scene.durationMs })),
      original.scenes.map(scene => ({ id: scene.id, durationMs: scene.durationMs })),
    );

    const getVisualIds = (project: typeof original) => project.scenes.flatMap(scene =>
      scene.layers.flatMap(layer => [
        ...(layer.illustrationConfig?.preset ? [`2d:${layer.illustrationConfig.preset}`] : []),
        ...(layer.evidenceConfig?.illustrationPreset ? [`2d:${layer.evidenceConfig.illustrationPreset}`] : []),
        ...(layer.threeConfig?.primitive ? [`3d:${layer.threeConfig.primitive}`] : []),
      ]),
    );

    assert.deepEqual(getVisualIds(restoredProject), getVisualIds(original));
    for (const visualId of getVisualIds(restoredProject)) {
      const [domain, assetId] = visualId.split(':');
      const resolution = resolveMotionAsset(assetId);
      assert.equal(resolution.resolvedId, assetId, `Expected legacy ${domain} asset ${assetId} to resolve unchanged.`);
      assert.equal(resolution.fallbackUsed, false);
    }
  }
});


test('registry renderer strategies match the actual Canvas and Three.js renderer branches', async () => {
  const { readFile } = await import('node:fs/promises');
  const cutoutSource = await readFile(new URL('./motionCutoutLibrary.ts', import.meta.url), 'utf8');
  const threeSource = await readFile(new URL('./motionThreeRenderer.ts', import.meta.url), 'utf8');

  const canvasRendererIds = [...cutoutSource.matchAll(/case\s+'([^']+)'/g)].map(match => match[1]).sort();
  const registeredCanvasIds = MOTION_2D_ASSET_REGISTRY
    .filter(asset => asset.renderStrategy === 'canvas-procedural')
    .map(asset => asset.id)
    .sort();
  assert.deepEqual(canvasRendererIds, registeredCanvasIds);

  const dedicatedThreeRendererIds = [
    ...threeSource.matchAll(/(?:if|else if)\s*\(cfg\.primitive === '([^']+)'\)/g),
  ].map(match => match[1]).sort();
  const registeredDedicatedThreeIds = MOTION_3D_ASSET_REGISTRY
    .filter(asset => asset.renderStrategy === 'three-dedicated' && !['terrain-map', 'globe'].includes(asset.id))
    .map(asset => asset.id)
    .sort();
  assert.deepEqual(dedicatedThreeRendererIds, registeredDedicatedThreeIds);

  const dedicatedMapIds = MOTION_3D_ASSET_REGISTRY
    .filter(asset => asset.renderStrategy === 'three-dedicated' && ['terrain-map', 'globe'].includes(asset.id))
    .map(asset => asset.id)
    .sort();
  assert.deepEqual(dedicatedMapIds, ['globe', 'terrain-map']);
  assert.match(threeSource, /private buildTerrainBundle\(layer: MotionLayer\)/);
  assert.match(threeSource, /private buildGlobeBundle\(layer: MotionLayer\)/);

  const genericThreeIds = MOTION_3D_ASSET_REGISTRY
    .filter(asset => asset.renderStrategy === 'three-generic')
    .map(asset => asset.id)
    .sort();
  assert.deepEqual(genericThreeIds, ['orbital-node']);
  assert.match(threeSource, /Orbital node retains the shared icosahedral core and orbit treatment/);
  assert.match(threeSource, /cfg\.primitive === 'prism'[\s\S]*?new THREE\.CylinderGeometry\(1\.12, 1\.12, 2\.2, 3, 1, false\)/);
  assert.match(threeSource, /getMotionAssetById\(cfg\.primitive\)[\s\S]*MOTION_ASSET_UNRESOLVED/);
  assert.match(threeSource, /Unknown 3D map style/);
});



test('procedural illustration renderer rejects unknown IDs instead of rendering an empty placeholder', () => {
  assert.throws(
    () => drawIllustrationPreset(
      undefined as unknown as CanvasRenderingContext2D,
      'missing-illustration' as never,
      240,
      180,
    ),
    /MOTION_ASSET_UNRESOLVED/,
  );
});

test('preview reports WebGL fallbacks while browser WebM enforces native WebGL', async () => {
  const { readFile } = await import('node:fs/promises');
  const canvasSource = await readFile(new URL('./motionCanvasEngine.ts', import.meta.url), 'utf8');
  const exportSource = await readFile(new URL('./motionVideoExporter.ts', import.meta.url), 'utf8');
  const studioSource = await readFile(new URL('../../components/motion/MotionStudio.tsx', import.meta.url), 'utf8');

  assert.match(canvasSource, /code: 'WEBGL_FALLBACK'/);
  assert.match(canvasSource, /reportedRendererFallbackLayerIds/);
  assert.match(canvasSource, /outcome: 'approximation' \| 'unavailable'/);
  assert.match(exportSource, /assertMotionWebmRendererAvailability\(needsThree, Boolean\(threeRenderer\?\.isAvailable\(\)\)\)/);
  assert.match(exportSource, /Recheck every frame so a mid-export WebGL context loss cannot become a placeholder video/);
  assert.match(studioSource, /onRendererFallback: diagnostic =>/);
  assert.match(studioSource, /if \(!projectUses3D\)[\s\S]*threeRef\.current\?\.dispose\(\)/);
  assert.match(studioSource, /l\.visible && \(l\.kind === 'map-3d' \|\| l\.kind === 'object-3d'\)/);
});

test('WebGL fallback runtime behavior matches the canonical capability matrix', async () => {
  const { readFile } = await import('node:fs/promises');
  const canvasSource = await readFile(new URL('./motionCanvasEngine.ts', import.meta.url), 'utf8');
  const diagnosticStart = canvasSource.indexOf("code: 'WEBGL_FALLBACK'");
  const mapFallbackStart = canvasSource.indexOf("if (layer.kind === 'map-3d') {", diagnosticStart);
  const pathStart = canvasSource.indexOf("case 'path':", mapFallbackStart);
  assert.ok(mapFallbackStart >= 0 && pathStart > mapFallbackStart);
  const fallbackSource = canvasSource.slice(mapFallbackStart, pathStart);

  assert.match(fallbackSource, /draw2DMapLayer\(ctx, evalLayer, w, h\)/);
  assert.match(fallbackSource, /'2D MAP PREVIEW'/);
  assert.match(fallbackSource, /'3D PREVIEW UNAVAILABLE'/);
  assert.match(fallbackSource, /WebGL is unavailable on this device/);

  assert.equal(getMotionAssetById('terrain-map')?.rendererCapabilities.browserWebglFallback, 'approximation');
  assert.equal(getMotionAssetById('globe')?.rendererCapabilities.browserWebglFallback, 'approximation');
  assert.equal(getMotionAssetById('product-headphones-over-ear')?.rendererCapabilities.browserWebglFallback, 'approximation');
  const approximatedProceduralIds = [
    'silicon-wafer', 'data-towers', 'product-phone', 'medical-molecule',
    'pharma-amber-vial', 'blue-diamond-tablet',
    'security-hardware-key', 'credential-vault-lock',
    'optical-barcode-scanner', 'retail-pos-terminal',
    'flight-data-recorder', 'underwater-locator-beacon',
    'highway-sedan-brake', 'traffic-wave-ring',
    'editorial-dossier-desk', 'verification-seal-loupe',
    'grid-power-transformer', 'domestic-breaker-socket',
    'orbital-satellite', 'architectural-monument', 'industrial-turbine',
  ];
  assert.ok(
    MOTION_3D_ASSET_REGISTRY
      .filter(asset => approximatedProceduralIds.includes(asset.id))
      .every(asset => asset.rendererCapabilities.browserWebglFallback === 'approximation'),
  );
  assert.ok(
    MOTION_3D_ASSET_REGISTRY
      .filter(asset => !['terrain-map', 'globe', 'product-headphones-over-ear', ...approximatedProceduralIds].includes(asset.id))
      .every(asset => asset.rendererCapabilities.browserWebglFallback === 'unavailable'),
    'unimplemented imported or experimental models must not claim a fallback',
  );
});

test('every renderer-only layer kind is rejected by the SVG-only server fallback', () => {
  const project = createBlankMotionProject('svg-fallback-capability-fixture');
  const base = project.scenes[0].layers[0];
  const unsupportedKinds: MotionLayer['kind'][] = [
    'map-3d',
    'object-3d',
    'video',
    'illustration',
    'icon',
    'character',
    'cutaway',
    'gauge',
    'caliper',
    'light-cone',
    'environment',
    'timeline-ribbon',
    'svg',
    'evidence-card',
  ];
  project.scenes[0].layers = unsupportedKinds.map((kind, index) => ({
    ...base,
    id: `unsupported-${kind}-${index}`,
    name: `Unsupported ${kind}`,
    kind,
    visible: true,
    ...(kind === 'svg' ? { svgConfig: { svgMarkup: '<svg xmlns="http://www.w3.org/2000/svg"/>' } } : {}),
    ...(kind === 'evidence-card' ? {
      evidenceConfig: { title: 'Evidence', subtitle: 'Media', illustrationPreset: 'jet-727' } as never,
    } : {}),
  })) as MotionLayer[];

  const reasons = detectFeaturesRequiringChromium(project);
  for (const kind of unsupportedKinds) {
    const needles = [kind.toLowerCase(), kind.replaceAll('-', ' ').toLowerCase()];
    assert.ok(
      reasons.some(reason => needles.some(needle => reason.toLowerCase().includes(needle))),
      `Expected SVG-only fallback to reject renderer-only layer kind "${kind}".`,
    );
  }
});

test('server export capability gate requires Chromium for native 2D and 3D asset layers', () => {
  const geo = createGeographicExplainerTemplate('renderer-gate-3d');
  const threeLayer = geo.scenes.flatMap(scene => scene.layers)
    .find(layer => layer.kind === 'map-3d' || layer.kind === 'object-3d');
  assert.ok(threeLayer, 'Geographic template must contain a real Three.js layer');

  const threeOnly = createBlankMotionProject('renderer-gate-3d-only');
  threeOnly.scenes[0].layers = [{ ...threeLayer, visible: true }];
  assert.ok(
    detectFeaturesRequiringChromium(threeOnly).some(reason => reason.includes('Three.js 3D layer')),
    'Visible Three.js layers must require the Chromium WebGL export path',
  );

  const hiddenThree = createBlankMotionProject('renderer-gate-hidden-3d');
  hiddenThree.scenes[0].layers = [{ ...threeLayer, visible: false }];
  assert.equal(detectFeaturesRequiringChromium(hiddenThree).length, 0);

  const paper = createPaperCutoutDocumentaryTemplate('renderer-gate-2d-only');
  const illustration = paper.scenes.flatMap(scene => scene.layers)
    .find(layer => layer.kind === 'illustration');
  assert.ok(illustration, 'Paper-cutout template must contain a procedural illustration layer');
  const illustrationOnly = createBlankMotionProject('renderer-gate-2d-only-copy');
  illustrationOnly.scenes[0].layers = [{ ...illustration, visible: true }];
  assert.ok(
    detectFeaturesRequiringChromium(illustrationOnly).some(reason => reason.includes('Native visual primitive')),
    'Visible procedural illustration layers must require the Chromium export path',
  );
});

test('interactive preview, headless Chromium and MP4 fidelity checks share the same frame renderer', async () => {
  const { readFile } = await import('node:fs/promises');
  const studioSource = await readFile(new URL('../../components/motion/MotionStudio.tsx', import.meta.url), 'utf8');
  const headlessSource = await readFile(new URL('../../components/motion/MotionHeadlessRenderer.tsx', import.meta.url), 'utf8');
  const chromiumSource = await readFile(new URL('../../../server/motionChromiumRenderer.ts', import.meta.url), 'utf8');
  const fidelitySource = await readFile(new URL('../../../server/motionFidelity.test.ts', import.meta.url), 'utf8');

  assert.match(studioSource, /renderMotionFrameToCanvas\(ctx, project, currentTimeMs/);
  assert.match(headlessSource, /renderMotionFrameToCanvas\(ctx, activeProject, timeMs/);
  assert.match(chromiumSource, /__MOTION_RENDER_FRAME__/);
  assert.match(fidelitySource, /computeMeanAbsolutePixelError/);
  assert.match(fidelitySource, /mae < 18/);
  assert.match(fidelitySource, /Three\.js 3D \+ video clip \+ image \+ mixed audio/);
});

test('Three.js renderer retains bounded cache eviction and explicit GPU resource disposal', async () => {
  const { readFile } = await import('node:fs/promises');
  const threeSource = await readFile(new URL('./motionThreeRenderer.ts', import.meta.url), 'utf8');

  assert.match(threeSource, /this\.bundles\.size >= 24\s*\|\|/);
  assert.match(threeSource, /this\.bundleMemoryBytes \+ bundle\.estimatedGpuBytes > this\.maxBundleMemoryBytes/);
  assert.match(threeSource, /this\.disposeBundle\(oldest\)/);
  assert.match(threeSource, /private disposeBundlesAndEnv\(\)/);
  assert.match(threeSource, /this\.disposeBundle\(bundle\)/);
  assert.match(threeSource, /this\.renderer\.dispose\(\)/);
  assert.match(threeSource, /removeEventListener\('webglcontextlost'/);
  assert.match(threeSource, /removeEventListener\('webglcontextrestored'/);
});

test('3D terrain renderer honors the selected map region for land, route, and marker projection', async () => {
  const { readFile } = await import('node:fs/promises');
  const threeSource = await readFile(new URL('./motionThreeRenderer.ts', import.meta.url), 'utf8');

  for (const region of Object.keys(REGION_BOUNDS) as Array<keyof typeof REGION_BOUNDS>) {
    assert.ok(getRegionPolygons(region).length > 0, `Expected land geometry for map region ${region}.`);
  }

  const terrainStart = threeSource.indexOf('private buildTerrainBundle');
  const globeStart = threeSource.indexOf('private buildGlobeBundle');
  assert.ok(terrainStart >= 0 && globeStart > terrainStart);
  const terrainSource = threeSource.slice(terrainStart, globeStart);
  assert.match(threeSource, /region: layer\.mapConfig\?\.region \?\? 'taiwan-strait'/);
  assert.match(terrainSource, /const region = layer\.mapConfig\?\.region \?\? 'taiwan-strait'/);
  assert.match(terrainSource, /REGION_BOUNDS\[region\]/);
  assert.match(terrainSource, /getRegionPolygons\(region\)/);
  assert.match(terrainSource, /createTerrainAlbedoTexture\(bounds, regionPolygons\)/);
  assert.match(terrainSource, /const routeOrigin = mapToWorld\(route\.fromLon, route\.fromLat/);

  const textureStart = threeSource.indexOf('function createTerrainAlbedoTexture');
  const textureEnd = threeSource.indexOf('function createPhoneScreenTexture', textureStart);
  assert.ok(textureStart >= 0 && textureEnd > textureStart);
  const textureSource = threeSource.slice(textureStart, textureEnd);
  assert.match(textureSource, /regionPolygons\.forEach/);
  assert.match(textureSource, /bounds\.minLon/);
  assert.doesNotMatch(textureSource, /drawPoly\('CN'|drawPoly\('TW'|REGION_BOUNDS\['taiwan-strait'\]/);
  assert.doesNotMatch(terrainSource, /mapToWorld\(121\.1, 24\.3/);
});


test('over-ear headphones retain a deterministic Canvas 2D fallback in portrait and landscape', async () => {
  const { drawOverEarHeadphonesFallback } = await import('./motionNativePrimitives');
  for (const [width, height] of [[180, 320], [320, 180]] as const) {
    const calls: string[] = [];
    const ctx = new Proxy({}, {
      get(_target, property) {
        if (property === 'createLinearGradient') return () => ({ addColorStop: () => undefined });
        if (property === 'createRadialGradient') return () => ({ addColorStop: () => undefined });
        return (..._args: unknown[]) => { calls.push(String(property)); };
      },
      set(_target, property) {
        calls.push(String(property));
        return true;
      },
    }) as CanvasRenderingContext2D;
    assert.doesNotThrow(() => drawOverEarHeadphonesFallback(ctx, width, height));
    assert.ok(calls.includes('bezierCurveTo'));
    assert.ok(calls.includes('roundRect'));
    assert.ok(calls.includes('fill'));
  }
});
