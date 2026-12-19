import { normalizeMotionCanvasTextureDimensions } from './motionThreeTextures';
import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { drawMotionThreePrimitiveFallback, drawOverEarHeadphonesFallback } from './motionNativePrimitives';
import { MOTION_3D_ASSET_REGISTRY } from './assetRegistry';
import { createBlankMotionProject } from './motionTemplates';
import { MotionProjectSchema } from './motionTypes';
import { getMotionAssetById } from './assetRegistry';
import {
  MOTION_THREE_RENDER_PIXEL_RATIO,
  normalizeMotionThreeRenderTargetSize,
  resolveMotionThreeQualityProfile,
  getAdaptiveMotionThreeQualityProfile,
  createMotionStandardMaterial,
  MOTION_THREE_LIGHTING_PRESETS,
  resolveMotionThreeBloomSettings,
  resolveMotionThreePostProcessingSettings,
  estimateMotionThreeSceneGpuBytes,
  estimateMotionThreeRenderTargetGpuBytes,
  summarizeMotionThreeFrameTimings,
  computeThreeBundleKey,
  resolveMotionThreePrimitiveId,
  MOTION_THREE_HDRI_SLUG_BY_LIGHTING_PRESET,
  getMotionThreeHdriSlugForLightingPreset,
  resolveMotionThreeHdriUrl,
  MOTION_HEADPHONE_MATERIAL_PROFILES,
  resolveMotionThreeContactShadowState,
} from './motionThreeRenderer';
import { evaluateMotionThreeTurntable, resolveMotionThreeCameraPose } from './motionThreeTurntable';

test('Three.js offscreen output remains at exact project pixel dimensions independent of device DPR', () => {
  assert.equal(MOTION_THREE_RENDER_PIXEL_RATIO, 1);
  assert.deepEqual(normalizeMotionThreeRenderTargetSize(1280, 720), { width: 1280, height: 720 });
  assert.deepEqual(normalizeMotionThreeRenderTargetSize(1920, 1080), { width: 1920, height: 1080 });
});

test('Three.js render target dimensions are rounded, bounded and safe for invalid inputs', () => {
  assert.deepEqual(normalizeMotionThreeRenderTargetSize(719.6, 1279.4), { width: 720, height: 1279 });
  assert.deepEqual(normalizeMotionThreeRenderTargetSize(12, 24), { width: 64, height: 64 });
  assert.deepEqual(normalizeMotionThreeRenderTargetSize(Number.NaN, Number.POSITIVE_INFINITY), { width: 64, height: 64 });
  assert.deepEqual(normalizeMotionThreeRenderTargetSize(9000, 9000), { width: 8192, height: 8192 });
});

test('Three.js quality profiles expose predictable geometry and environment budgets', () => {
  const capabilities = {
    softwareRenderer: false,
    maxTextureSize: 8192,
    maxRenderbufferSize: 8192,
    maxSamples: 4,
  };
  assert.deepEqual(resolveMotionThreeQualityProfile('performance', capabilities), {
    id: 'performance',
    terrainSegments: 32,
    sphereWidthSegments: 24,
    sphereHeightSegments: 16,
    environmentMap: false,
  });
  assert.deepEqual(resolveMotionThreeQualityProfile('balanced', capabilities), {
    id: 'balanced',
    terrainSegments: 48,
    sphereWidthSegments: 32,
    sphereHeightSegments: 24,
    environmentMap: true,
  });
  assert.deepEqual(resolveMotionThreeQualityProfile('high', capabilities), {
    id: 'high',
    terrainSegments: 72,
    sphereWidthSegments: 48,
    sphereHeightSegments: 32,
    environmentMap: true,
  });
  assert.deepEqual(resolveMotionThreeQualityProfile('production', capabilities), {
    id: 'production',
    terrainSegments: 96,
    sphereWidthSegments: 64,
    sphereHeightSegments: 48,
    environmentMap: true,
  });
});

test('automatic Three.js quality selection uses WebGL capabilities and software-renderer detection', () => {
  assert.equal(resolveMotionThreeQualityProfile('auto', {
    softwareRenderer: true, maxTextureSize: 16384, maxRenderbufferSize: 16384, maxSamples: 8,
  }).id, 'performance');
  assert.equal(resolveMotionThreeQualityProfile('auto', {
    softwareRenderer: false, maxTextureSize: 2048, maxRenderbufferSize: 8192, maxSamples: 8,
  }).id, 'performance');
  assert.equal(resolveMotionThreeQualityProfile('auto', {
    softwareRenderer: false, maxTextureSize: 4096, maxRenderbufferSize: 4096, maxSamples: 4,
  }).id, 'balanced');
  assert.equal(resolveMotionThreeQualityProfile('auto', {
    softwareRenderer: false, maxTextureSize: 8192, maxRenderbufferSize: 8192, maxSamples: 4,
  }).id, 'high');
});

test('explicit Three.js quality selection is stable even on constrained hardware', () => {
  const constrained = {
    softwareRenderer: true,
    maxTextureSize: 1024,
    maxRenderbufferSize: 1024,
    maxSamples: 0,
  };
  assert.equal(resolveMotionThreeQualityProfile('production', constrained).id, 'production');
  assert.equal(resolveMotionThreeQualityProfile('high', constrained).id, 'high');
});

test('automatic preview quality degrades only after sustained slow rendering', () => {
  assert.equal(getAdaptiveMotionThreeQualityProfile('high', 28, 29), 'high');
  assert.equal(getAdaptiveMotionThreeQualityProfile('high', 28, 30), 'balanced');
  assert.equal(getAdaptiveMotionThreeQualityProfile('balanced', 31, 30), 'performance');
  assert.equal(getAdaptiveMotionThreeQualityProfile('performance', 40, 90), 'performance');
});

test('automatic preview quality recovers only after sustained fast rendering and never auto-selects production', () => {
  assert.equal(getAdaptiveMotionThreeQualityProfile('balanced', 10, 119), 'balanced');
  assert.equal(getAdaptiveMotionThreeQualityProfile('balanced', 10, 120), 'high');
  assert.equal(getAdaptiveMotionThreeQualityProfile('high', 9, 120), 'high');
  assert.equal(getAdaptiveMotionThreeQualityProfile('high', Number.NaN, 200), 'high');
  assert.equal(getAdaptiveMotionThreeQualityProfile('high', 10, 0), 'high');
});

test('shared material factory replaces non-finite physical values with safe defaults', () => {
  const material = createMotionStandardMaterial({
    roughness: Number.NaN,
    metalness: Number.POSITIVE_INFINITY,
    envMapIntensity: Number.NaN,
    emissiveIntensity: Number.NaN,
  });
  assert.equal(material.roughness, 0.5);
  assert.equal(material.metalness, 0);
  assert.equal(material.envMapIntensity, 1);
  assert.equal(material.emissiveIntensity, 1);
  material.dispose();
});

test('reusable Three.js lighting registry contains all documented scene families', () => {
  assert.deepEqual(Object.keys(MOTION_THREE_LIGHTING_PRESETS).sort(), [
    'architectural-daylight',
    'cool-tech',
    'dramatic-noir',
    'editorial-warm',
    'industrial-hard',
    'night-radar',
    'scientific-clinical',
    'soft-product',
    'studio',
    'sunset-nature',
    'underwater-caustics',
  ]);
  for (const preset of Object.values(MOTION_THREE_LIGHTING_PRESETS)) {
    assert.ok(preset.keyIntensity > 0);
    assert.ok(preset.fillIntensity >= 0);
    assert.ok(preset.rimIntensity >= 0);
    assert.equal(preset.keyPosition.length, 3);
    assert.equal(preset.rimPosition.length, 3);
  }
});

test('shared standard material factory clamps physical parameters to valid ranges', () => {
  const material = createMotionStandardMaterial({
    roughness: 1.5,
    metalness: -0.5,
    envMapIntensity: -2,
    emissiveIntensity: 12,
  });
  assert.equal(material.roughness, 1);
  assert.equal(material.metalness, 0);
  assert.equal(material.envMapIntensity, 0);
  assert.equal(material.emissiveIntensity, 8);
  material.dispose();
});

test('bloom post-processing is opt-in for 3D object layers and clamps unsafe settings', () => {
  const project = createBlankMotionProject('bloom-layer-fixture');
  const layer = project.scenes[0].layers[0];
  layer.kind = 'object-3d';
  layer.threeConfig = {
    primitive: 'product-box',
    postProcessing: { bloom: { enabled: true, strength: 4, radius: -1, threshold: 1.5 } },
  };
  assert.deepEqual(resolveMotionThreeBloomSettings(layer), {
    strength: 2,
    radius: 0,
    threshold: 1,
  });

  layer.threeConfig.postProcessing.bloom.enabled = false;
  assert.equal(resolveMotionThreeBloomSettings(layer), null);

  layer.kind = 'map-3d';
  layer.threeConfig.postProcessing.bloom.enabled = true;
  assert.equal(resolveMotionThreeBloomSettings(layer), null);
});

test('Three.js GPU memory estimation deduplicates shared geometry, materials and textures', () => {
  const scene = new THREE.Scene();
  const geometry = new THREE.BoxGeometry(1, 1, 1);
  const texture = new THREE.DataTexture(new Uint8Array(16), 2, 2);
  const material = new THREE.MeshStandardMaterial({ map: texture });
  scene.add(new THREE.Mesh(geometry, material));
  scene.add(new THREE.Mesh(geometry, material));
  const geometryBytes = Object.values(geometry.attributes).reduce((sum, attribute) => sum + attribute.array.byteLength, 0) +
    (geometry.index?.array.byteLength ?? 0);
  assert.equal(estimateMotionThreeSceneGpuBytes(scene), geometryBytes + 16);
  geometry.dispose();
  texture.dispose();
  material.dispose();
});

test('Three.js frame timing diagnostics report average and p95 from finite samples', () => {
  assert.deepEqual(summarizeMotionThreeFrameTimings([10, 20, 30, 40, 50]), {
    sampleCount: 5,
    averageMs: 30,
    p95Ms: 50,
  });
  assert.deepEqual(summarizeMotionThreeFrameTimings([Number.NaN, -1, Number.POSITIVE_INFINITY]), {
    sampleCount: 0,
    averageMs: 0,
    p95Ms: 0,
  });
});

test('Motion project schema accepts bounded 3D behavior and post-processing settings', () => {
  const project = createBlankMotionProject('three-config-schema');
  const layer = project.scenes[0].layers[0];
  layer.kind = 'object-3d';
  layer.threeConfig = {
    primitive: 'product-box',
    lightingPreset: 'scientific-clinical',
    turntable: { axis: 'z', speed: 1.2, easing: 'ease-in-out', durationMs: 4000, pauseAtMs: 1500, pauseDurationMs: 500, holdAtEnd: true },
    camera: { orbitEnabled: true, orbitSpeed: 0.4, radius: 6, elevation: 1.8, targetYOffset: 0.2, framingPreset: 'portrait' },
    postProcessing: { bloom: { enabled: true, strength: 1.2, radius: 0.4, threshold: 0.8 } },
    animationBehaviors: [
      { type: 'orbit', axis: 'y', radius: 1, speed: 0.5, phase: 0 },
      { type: 'entrance', durationMs: 700, fromScale: 0.72 },
      { type: 'explode', distance: 0.4, speed: 1, phase: 0 },
    ],
  };
  const valid = MotionProjectSchema.safeParse(project);
  assert.equal(valid.success, true, valid.success ? undefined : valid.error.issues.map(issue => issue.path.join('.')).join(', '));

  layer.threeConfig.animationBehaviors = [
    { type: 'pulse', amplitude: 2, speed: 1, phase: 0 },
  ];
  assert.equal(MotionProjectSchema.safeParse(project).success, false);
});

test('turntable axis, easing, pause, resume and hold are deterministic at project timestamps',()=>{
  assert.deepEqual(evaluateMotionThreeTurntable({axis:'x',speed:2},1000),[2,0,0]);
  assert.deepEqual(evaluateMotionThreeTurntable({axis:'y',speed:2},1000),[0,2,0]);
  assert.deepEqual(evaluateMotionThreeTurntable({axis:'z',speed:2},1000),[0,0,2]);
  assert.equal(evaluateMotionThreeTurntable({axis:'y',speed:2,durationMs:2000,easing:'ease-in'},1000)[1],1);
  assert.equal(evaluateMotionThreeTurntable({axis:'y',speed:2,pauseAtMs:1000,pauseDurationMs:500},1250)[1],2);
  assert.equal(evaluateMotionThreeTurntable({axis:'y',speed:2,pauseAtMs:1000,pauseDurationMs:500},2000)[1],3);
  assert.equal(evaluateMotionThreeTurntable({axis:'y',speed:2,durationMs:1000,holdAtEnd:true},5000)[1],2);
  assert.equal(evaluateMotionThreeTurntable({axis:'y',speed:2,paused:true},5000)[1],0);
});
test('camera orbit and framing presets resolve deterministically from project time and aspect',()=>{
  const base:[number,number,number]=[0,2,6], target:[number,number,number]=[0,0,0];
  const first=resolveMotionThreeCameraPose({orbitEnabled:true,orbitSpeed:Math.PI/2,radius:6,elevation:2},0,16/9,base,target,36);
  const quarter=resolveMotionThreeCameraPose({orbitEnabled:true,orbitSpeed:Math.PI/2,radius:6,elevation:2},1000,16/9,base,target,36);
  assert.deepEqual(first.position,[0,2,6]);
  assert.ok(Math.abs(quarter.position[0]-6)<1e-9 && Math.abs(quarter.position[2])<1e-9);
  const portrait=resolveMotionThreeCameraPose({framingPreset:'portrait'},0,9/16,base,target,36);
  const wide=resolveMotionThreeCameraPose({framingPreset:'wide'},0,16/9,base,target,36);
  assert.ok(Math.hypot(...portrait.position)>Math.hypot(...base));
  assert.ok(Math.hypot(...wide.position)>Math.hypot(...base));
  assert.equal(portrait.fov,41);
});
test('unknown and retired 3D primitive identifiers resolve to the registered procedural fallback', () => {
  assert.equal(resolveMotionThreePrimitiveId('product-phone'), 'product-phone');
  assert.equal(resolveMotionThreePrimitiveId('retired-primitive'), 'silicon-wafer');
  assert.equal(resolveMotionThreePrimitiveId(undefined), 'silicon-wafer');
});

test('Motion project schema preserves legacy unknown 3D primitive and lighting identifiers for explicit renderer fallback', () => {
  const project = createBlankMotionProject('legacy-three-config-schema');
  const layer = project.scenes[0].layers[0];
  layer.kind = 'object-3d';
  layer.threeConfig = {
    primitive: 'retired-primitive' as never,
    lightingPreset: 'retired-lighting-rig' as never,
  };
  assert.equal(MotionProjectSchema.safeParse(project).success, true);
});

test('Motion project schema validates GLTF provenance, units, memory budget and fallback metadata', () => {
  const project = createBlankMotionProject('gltf-layer-schema');
  const layer = project.scenes[0].layers[0];
  layer.kind = 'object-3d';
  layer.threeConfig = {
    primitive: 'silicon-wafer',
    gltfAsset: {
      id: 'sample-model',
      version: '1.0.0',
      title: 'Sample Model',
      reviewStatus: 'pending',
      source: 'https://cdn.example.com/sample.glb',
      license: { name: 'CC BY 4.0', attributionRequired: true, attributionText: 'Artist attribution' },
      units: 'cm',
      unitScale: 1,
      pivot: [0, 0, 0],
      memoryBudgetBytes: 16 * 1024 * 1024,
      fallbackPrimitive: 'architectural-monument',
      animationNames: ['Idle'],
    },
    gltfAnimationName: 'Idle',
  };
  assert.equal(MotionProjectSchema.safeParse(project).success, true);
  layer.threeConfig.gltfAsset.license.attributionText = '';
  assert.equal(MotionProjectSchema.safeParse(project).success, false);
});

test('3D bundle identity changes when the GLTF asset version or selected animation changes', () => {
  const project = createBlankMotionProject('gltf-bundle-key');
  const layer = project.scenes[0].layers[0];
  layer.kind = 'object-3d';
  layer.threeConfig = {
    primitive: 'silicon-wafer',
    gltfAsset: {
      id: 'sample-model',
      version: '1.0.0',
      title: 'Sample Model',
      reviewStatus: 'pending',
      source: 'https://cdn.example.com/sample.glb',
      license: { name: 'CC0', attributionRequired: false },
      units: 'm',
      unitScale: 1,
      pivot: [0, 0, 0],
      memoryBudgetBytes: 16 * 1024 * 1024,
      fallbackPrimitive: 'silicon-wafer',
    },
    gltfAnimationName: 'Idle',
  };
  const first = computeThreeBundleKey(layer);
  layer.threeConfig.turntable = { axis: 'x', speed: 1.4 };
  assert.notEqual(computeThreeBundleKey(layer), first, 'turntable settings must invalidate the cached scene bundle');
  layer.threeConfig.turntable = undefined;
  layer.threeConfig.gltfAsset.version = '1.1.0';
  assert.notEqual(computeThreeBundleKey(layer), first);
  layer.threeConfig.gltfAsset.version = '1.0.0';
  layer.threeConfig.gltfAnimationName = 'Walk';
  assert.notEqual(computeThreeBundleKey(layer), first);
});

test('Three.js GPU memory estimation counts interleaved vertex buffers only once', () => {
  const scene = new THREE.Scene();
  const geometry = new THREE.BufferGeometry();
  const interleaved = new THREE.InterleavedBuffer(new Float32Array(24), 6);
  geometry.setAttribute('position', new THREE.InterleavedBufferAttribute(interleaved, 3, 0));
  geometry.setAttribute('normal', new THREE.InterleavedBufferAttribute(interleaved, 3, 3));
  scene.add(new THREE.Mesh(geometry, new THREE.MeshStandardMaterial()));
  assert.equal(estimateMotionThreeSceneGpuBytes(scene), interleaved.array.byteLength);
  geometry.dispose();
});

test('selective post-processing resolves bloom, colour grade and vignette without enabling effects by default', () => {
  const project = createBlankMotionProject('post-processing-settings');
  const layer = project.scenes[0].layers[0];
  layer.kind = 'object-3d';
  layer.threeConfig = { primitive: 'silicon-wafer' };
  assert.equal(resolveMotionThreePostProcessingSettings(layer).enabled, false);

  layer.threeConfig.postProcessing = {
    colorGrade: { contrast: 1.2, saturation: 0.8, warmth: 0.3, vignette: 0.4 },
  };
  const grade = resolveMotionThreePostProcessingSettings(layer);
  assert.equal(grade.enabled, true);
  assert.equal(grade.bloom, null);
  assert.equal(grade.contrast, 1.2);
  assert.equal(grade.saturation, 0.8);
  assert.equal(grade.warmth, 0.3);
  assert.equal(grade.vignette, 0.4);
  assert.equal(MotionProjectSchema.safeParse(project).success, true);
  layer.threeConfig.postProcessing.colorGrade.contrast = 2;
  assert.equal(MotionProjectSchema.safeParse(project).success, false);
  layer.threeConfig.postProcessing.colorGrade.contrast = 1.2;

  layer.threeConfig.postProcessing.bloom = { enabled: true, strength: 0.7, radius: 0.25, threshold: 0.9 };
  const combined = resolveMotionThreePostProcessingSettings(layer);
  assert.equal(combined.enabled, true);
  assert.equal(combined.bloom?.strength, 0.7);
});

test('colour grading controls clamp invalid and non-finite values to safe renderer ranges', () => {
  const project = createBlankMotionProject('post-processing-clamp');
  const layer = project.scenes[0].layers[0];
  layer.kind = 'object-3d';
  layer.threeConfig = {
    primitive: 'silicon-wafer',
    postProcessing: { colorGrade: { contrast: Number.NaN, saturation: 4, warmth: -4, vignette: 3 } },
  };
  const settings = resolveMotionThreePostProcessingSettings(layer);
  assert.equal(settings.contrast, 1);
  assert.equal(settings.saturation, 2);
  assert.equal(settings.warmth, -1);
  assert.equal(settings.vignette, 1);
});

test('shared Three.js render-target estimates include colour and optional depth buffers', () => {
  assert.equal(estimateMotionThreeRenderTargetGpuBytes(128, 64, 8), 128 * 64 * 8);
  assert.equal(estimateMotionThreeRenderTargetGpuBytes(128, 64, 8, true), 128 * 64 * 12);
  assert.equal(estimateMotionThreeRenderTargetGpuBytes(Number.NaN, 64), 0);
});


test('procedural CanvasTexture dimensions are rounded, bounded and deterministic', () => {
  assert.deepEqual(normalizeMotionCanvasTextureDimensions(1024, 512), { width: 1024, height: 512 });
  assert.deepEqual(normalizeMotionCanvasTextureDimensions(511.6, 255.4), { width: 512, height: 255 });
  assert.deepEqual(normalizeMotionCanvasTextureDimensions(0, -1), { width: 16, height: 16 });
  assert.deepEqual(normalizeMotionCanvasTextureDimensions(9000, Number.NaN), { width: 4096, height: 512 });
});


test('over-ear headphones are a dedicated procedural product asset but remain gated from AI until fallback parity exists', () => {
  const asset = getMotionAssetById('product-headphones-over-ear');
  assert.ok(asset);
  assert.equal(asset.domain, '3d');
  assert.equal(asset.renderStrategy, 'three-dedicated');
  assert.equal(asset.rendererCapabilities.browserThree, 'native');
  assert.equal(asset.rendererCapabilities.browserWebmExport, 'native');
  assert.equal(asset.rendererCapabilities.chromiumExport, 'native');
  assert.equal(asset.rendererCapabilities.browserWebglFallback, 'approximation');
  assert.equal(asset.aiSelectable, false);
  assert.equal(resolveMotionThreePrimitiveId('product-headphones-over-ear'), 'product-headphones-over-ear');

  const project = createBlankMotionProject('headphones-product-asset');
  const layer = project.scenes[0].layers[0];
  layer.kind = 'object-3d';
  layer.threeConfig = { primitive: 'product-headphones-over-ear' };
  assert.equal(MotionProjectSchema.safeParse(project).success, true);
});

test('camera framing remains stable across repeated evaluations using a fixed camera baseline',()=>{
  const base:[number,number,number]=[0,2,6], target:[number,number,number]=[0,0,0];
  const first=resolveMotionThreeCameraPose({framingPreset:'wide'},500,16/9,base,target,36);
  const second=resolveMotionThreeCameraPose({framingPreset:'wide'},1500,16/9,base,target,36);
  assert.deepEqual(second.position,first.position);
  assert.equal(second.fov,first.fov);
});


test('headphone turntable framing avoids the duplicated vertical camera target offset', () => {
  const base: [number, number, number] = [0, 2.2, 6.2];
  const target: [number, number, number] = [0, 0.92, 0];
  const pose = resolveMotionThreeCameraPose({
    orbitEnabled: true,
    orbitSpeed: 0.08,
    radius: 6.2,
    elevation: 2.2,
    targetYOffset: 0,
    framingPreset: 'landscape',
  }, 5100, 16 / 9, base, target, 40);
  assert.equal(pose.target[1], 0.92, 'headphone target must use the renderer base target only once');
  assert.ok(Math.hypot(pose.position[0] - pose.target[0], pose.position[2] - pose.target[2]) > 5.8,
    'landscape framing must retain enough camera distance for the full rotating cups');
});

test('HDRI preset resolution maps soft-product and scientific-clinical deterministically to verified studio HDRIs', () => {
  assert.equal(MOTION_THREE_HDRI_SLUG_BY_LIGHTING_PRESET.studio, undefined,
    'default studio lighting must use the procedural RoomEnvironment while external HDRIs await human approval');
  assert.equal(MOTION_THREE_HDRI_SLUG_BY_LIGHTING_PRESET['soft-product'], 'studio_small_09');
  assert.equal(MOTION_THREE_HDRI_SLUG_BY_LIGHTING_PRESET['scientific-clinical'], 'studio_small_08');
  assert.equal(getMotionThreeHdriSlugForLightingPreset('studio'), null);
  assert.equal(getMotionThreeHdriSlugForLightingPreset('soft-product'), 'studio_small_09');
  assert.equal(getMotionThreeHdriSlugForLightingPreset('scientific-clinical'), 'studio_small_08');
  assert.equal(getMotionThreeHdriSlugForLightingPreset('unknown-preset' as never), null);
  assert.equal(resolveMotionThreeHdriUrl('studio_small_09'), '/assets/motion/hdri/studio_small_09.hdr');
  assert.equal(resolveMotionThreeHdriUrl('studio_small_09', 'http://127.0.0.1:3000'), 'http://127.0.0.1:3000/assets/motion/hdri/studio_small_09.hdr');
});

test('headphone PBR material profiles preserve distinct physical roughness and metalness separation across metal, leather, fabric, and polymer', () => {
  const byId = new Map(MOTION_HEADPHONE_MATERIAL_PROFILES.map(profile => [profile.id, profile]));
  const metal = byId.get('anodized-metal');
  const leather = byId.get('pebbled-leather');
  const fabric = byId.get('woven-fabric');
  const polymer = byId.get('matte-polymer');
  assert.ok(metal && leather && fabric && polymer);
  assert.ok(metal.metalness >= 0.8 && metal.roughness <= 0.35, 'anodized metal must be high-metalness specular');
  assert.ok(leather.metalness <= 0.1 && leather.roughness >= 0.45 && leather.roughness <= 0.8, 'pebbled leather must sit in satin-sheen range');
  assert.ok(fabric.metalness <= 0.05 && fabric.roughness >= 0.85, 'woven acoustic fabric must remain matte diffuse');
  assert.ok(polymer.metalness <= 0.3 && polymer.roughness >= 0.35 && polymer.roughness <= 0.55, 'acoustic polymer must sit in satin-matte dielectric range');
  assert.ok(metal.metalness > polymer.metalness && polymer.roughness < leather.roughness && leather.roughness < fabric.roughness, 'four headphone materials must maintain distinct PBR response ordering');
});


test('all AI-selectable procedural 3D assets declare and draw a deterministic 2D WebGL approximation', () => {
  const supported = [
    'silicon-wafer', 'data-towers', 'product-phone', 'medical-molecule',
    'orbital-satellite', 'architectural-monument', 'industrial-turbine',
  ];
  const calls: string[] = [];
  const gradient = { addColorStop: (..._args: unknown[]) => { calls.push('gradient-stop'); } };
  const ctx = new Proxy({}, {
    get(_target, property) {
      if (property === 'createLinearGradient' || property === 'createRadialGradient') return () => gradient;
      if (typeof property === 'string') return (..._args: unknown[]) => { calls.push(property); };
      return undefined;
    },
    set(_target, property) { calls.push('set:' + String(property)); return true; },
  }) as unknown as CanvasRenderingContext2D;

  for (const primitive of supported) {
    const descriptor = MOTION_3D_ASSET_REGISTRY.find(asset => asset.id === primitive);
    assert.equal(descriptor?.aiSelectable, true, primitive + ' remains AI-selectable');
    assert.equal(descriptor?.rendererCapabilities.browserWebglFallback, 'approximation');
    assert.equal(drawMotionThreePrimitiveFallback(ctx, 420, 320, primitive), true);
  }
  assert.equal(drawMotionThreePrimitiveFallback(ctx, 420, 320, 'nih3d-kidney-glomerulus-ftu'), false);
  assert.equal(drawMotionThreePrimitiveFallback(ctx, 0, 320, 'product-phone'), false);
  const headphones = getMotionAssetById('product-headphones-over-ear');
  assert.equal(headphones?.rendererCapabilities.browserWebglFallback, 'approximation');
  assert.equal(headphones?.aiSelectable, false, 'headphones stay gated until full rotation and orientation review');
  drawOverEarHeadphonesFallback(ctx, 420, 320);
  assert.ok(calls.length > 0, 'procedural 3D approximations and the headphone fallback must issue actual Canvas drawing operations');
});


test('generic 3D contact shadows stay grounded, soften with elevation and remain numerically bounded', () => {
  const grounded = resolveMotionThreeContactShadowState(1, 1, 0);
  assert.deepEqual(grounded, { scale: 1, opacity: 0.42, visible: true });

  const elevated = resolveMotionThreeContactShadowState(1, 1, 2);
  assert.ok(elevated.opacity < grounded.opacity, 'a raised object must cast a softer contact shadow');
  assert.ok(elevated.scale > grounded.scale, 'a raised object must cast a broader contact shadow');
  assert.equal(elevated.visible, true);

  const hidden = resolveMotionThreeContactShadowState(1, 0, 0);
  assert.equal(hidden.opacity, 0);
  assert.equal(hidden.visible, false);

  const malformed = resolveMotionThreeContactShadowState(Number.NaN, Number.POSITIVE_INFINITY, Number.NaN);
  assert.ok(Number.isFinite(malformed.scale));
  assert.ok(Number.isFinite(malformed.opacity));
  assert.ok(malformed.scale >= 0.55 && malformed.scale <= 4);
  assert.ok(malformed.opacity >= 0 && malformed.opacity <= 0.42);
});
