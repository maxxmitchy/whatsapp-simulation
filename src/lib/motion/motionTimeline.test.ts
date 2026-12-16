import assert from 'node:assert/strict';
import test from 'node:test';
import {
  applyCameraPresetToScene,
  applyEasing,
  applyMotionPresetToLayer,
  canvasDeltaToLayerWorldDelta,
  computeAudioTrackGainAtTime,
  computeVideoLayerTimeSec,
  evaluateMotionProjectAtTime,
  getProjectDurationMs,
  getSceneTimeRanges,
  hitTestEvaluatedLayers,
  interpolateColor,
  samplePolylineAtProgress,
} from './motionTimeline';
import { MOTION_CREATIVE_BLOCKS } from './motionCreativeBlocks';
import {
  createBlankMotionProject,
  createGeographicExplainerTemplate,
  createPaperCutoutDocumentaryTemplate,
} from './motionTemplates';
import { MOTION_RESOLUTION_PRESETS, MotionProjectSchema, type MotionPresetId } from './motionTypes';
import { createPressSendExplainerTemplate } from './motionStoryTemplates';
import { assertMotionWebmAudioTrackIntegrity, assertMotionWebmEmbeddedVideoAudioSupport, computeOfflineAudioMixPlan } from './motionVideoExporter';
import { computeThreeBundleKey } from './motionThreeRenderer';


test('press-send pilot is a schema-valid, fully timed 120-second vertical editable project', () => {
  const pilot = createPressSendExplainerTemplate();
  assert.equal(MotionProjectSchema.safeParse(pilot).success, true);
  assert.equal(pilot.aspectRatio, '9:16');
  assert.equal(pilot.width, 1080);
  assert.equal(pilot.height, 1920);
  assert.equal(pilot.fps, 30);
  assert.equal(pilot.scenes.length, 8);
  assert.equal(getProjectDurationMs(pilot), 120_000);
  assert.ok(pilot.scenes.every(scene => scene.durationMs === 15_000));
  assert.ok(pilot.scenes.every(scene => scene.notes?.includes('VOICEOVER')));
  assert.ok(pilot.scenes.every(scene => scene.layers.length >= 6));
  assert.ok(pilot.scenes.every(scene => scene.layers.every(layer =>
    layer.x - layer.width * layer.anchorX >= 0 &&
    layer.y - layer.height * layer.anchorY >= 0 &&
    layer.x + layer.width * (1 - layer.anchorX) <= pilot.width &&
    layer.y + layer.height * (1 - layer.anchorY) <= pilot.height
  )));
  assert.ok(pilot.scenes.flatMap(scene => scene.layers).every(layer => layer.name.trim().length > 0));
  assert.equal(pilot.assets.length, 0);
  assert.equal(pilot.audioTracks.length, 0);
  assert.match(pilot.scenes[5].notes ?? '', /app's design|app’s design/);
  assert.match(pilot.scenes[7].notes ?? '', /read indicator/i);
});

test('starter templates and blank project pass MotionProjectSchema validation', () => {
  const geo = createGeographicExplainerTemplate();
  const doc = createPaperCutoutDocumentaryTemplate();
  const blank = createBlankMotionProject();

  assert.equal(MotionProjectSchema.safeParse(geo).success, true);
  assert.equal(MotionProjectSchema.safeParse(doc).success, true);
  assert.equal(MotionProjectSchema.safeParse(blank).success, true);

  assert.equal(geo.width, 1280);
  assert.equal(geo.height, 720);
  assert.equal(geo.fps, 30);
  assert.equal(geo.scenes.length, 4);
  assert.equal(getProjectDurationMs(geo), 16000);

  assert.equal(doc.width, 1280);
  assert.equal(doc.height, 720);
  assert.equal(doc.fps, 30);
  assert.equal(doc.scenes.length, 4);
  assert.equal(getProjectDurationMs(doc), 16000);
});

test('evaluateMotionProjectAtTime is strictly deterministic across repeated and out-of-order scrubs', () => {
  const geo = createGeographicExplainerTemplate();
  const sampleTimes = [0, 750, 2100, 4200, 8150, 12400, 15900];

  const firstPass = sampleTimes.map(t => JSON.stringify(evaluateMotionProjectAtTime(geo, t)));
  const reversePass = [...sampleTimes].reverse().map(t => JSON.stringify(evaluateMotionProjectAtTime(geo, t))).reverse();

  assert.deepEqual(firstPass, reversePass);
});

test('easing functions cover linear, ease-in, ease-out, ease-in-out, cubic-bezier, and spring cleanly', () => {
  assert.equal(applyEasing(0, 'linear'), 0);
  assert.equal(applyEasing(0.5, 'linear'), 0.5);
  assert.equal(applyEasing(1, 'linear'), 1);

  assert.ok(applyEasing(0.25, 'ease-in') < 0.25);
  assert.ok(applyEasing(0.25, 'ease-out') > 0.25);
  assert.equal(Math.round(applyEasing(0.5, 'ease-in-out') * 1000) / 1000, 0.5);

  const bez = applyEasing(0.5, 'cubic-bezier', [0.22, 1, 0.36, 1]);
  assert.ok(bez > 0.5 && bez < 1);

  assert.equal(applyEasing(0, 'spring'), 0);
  assert.equal(applyEasing(1, 'spring'), 1);
  const midSpring = applyEasing(0.35, 'spring');
  assert.ok(Number.isFinite(midSpring) && midSpring > 0.5);
});

test('color interpolation, polyline path sampling, and scene ranges work accurately', () => {
  const midColor = interpolateColor('#000000', '#ffffff', 0.5);
  assert.equal(midColor, '#808080');

  const path = [
    { x: 0, y: 0 },
    { x: 100, y: 0 },
    { x: 100, y: 100 },
  ];
  const start = samplePolylineAtProgress(path, 0);
  const mid = samplePolylineAtProgress(path, 0.5);
  const end = samplePolylineAtProgress(path, 1);
  assert.equal(Math.round(start.x), 0);
  assert.equal(Math.round(start.y), 0);
  assert.equal(Math.round(mid.x), 100);
  assert.equal(Math.round(mid.y), 0);
  assert.equal(Math.round(end.x), 100);
  assert.equal(Math.round(end.y), 100);

  const doc = createPaperCutoutDocumentaryTemplate();
  const ranges = getSceneTimeRanges(doc);
  assert.equal(ranges.length, 4);
  assert.equal(ranges[0].startMs, 0);
  assert.equal(ranges[3].endMs, 16000);
});

test('animated counters, typewriter/word reveals, particles, and transitions evaluate across time', () => {
  const geo = createGeographicExplainerTemplate();
  // Scene 4 starts at 12000ms and has the $10.0T counter
  const earlyCounter = evaluateMotionProjectAtTime(geo, 12100).activeScene.layers.find(l => l.layer.kind === 'counter');
  const lateCounter = evaluateMotionProjectAtTime(geo, 15200).activeScene.layers.find(l => l.layer.kind === 'counter');
  assert.ok(earlyCounter && lateCounter);
  assert.ok((lateCounter.counterValue ?? 0) > (earlyCounter.counterValue ?? 0));
  assert.ok((lateCounter.counterText ?? '').includes('10.0'));

  // Scene 1 is 4500ms; scene 2 wipe-left transition (550ms) runs 4500ms..5050ms
  const midTransition = evaluateMotionProjectAtTime(geo, 4750);
  assert.ok(midTransition.outgoingScene !== null);
  assert.equal(midTransition.transitionType, 'wipe-left');
  assert.ok(midTransition.transitionProgress > 0 && midTransition.transitionProgress < 1);

  // Documentary template has deterministic seeded particles in scene 2 (4000ms..8000ms)
  const doc = createPaperCutoutDocumentaryTemplate();
  const frameA = evaluateMotionProjectAtTime(doc, 5500);
  const frameB = evaluateMotionProjectAtTime(doc, 5500);
  const particlesA = frameA.activeScene.layers.find(l => l.layer.kind === 'particles')?.particles ?? [];
  const particlesB = frameB.activeScene.layers.find(l => l.layer.kind === 'particles')?.particles ?? [];
  assert.ok(particlesA.length > 0);
  assert.deepEqual(particlesA, particlesB);
});

test('all motion animation presets and camera presets generate real editable keyframe tracks', () => {
  const blank = createBlankMotionProject();
  const scene = blank.scenes[0];
  const baseLayer = scene.layers[0];

  const layerPresets: MotionPresetId[] = [
    'fade',
    'zoom',
    'slide',
    'pop',
    'bounce',
    'scale-reveal',
    'typewriter',
    'word-reveal',
    'wipe',
    'blur-reveal',
    'path-move',
    'rotate',
    'float',
    'ken-burns-in',
    'ken-burns-out',
    'lower-third-in',
    'ticker-scroll',
  ];

  for (const preset of layerPresets) {
    const updated = applyMotionPresetToLayer(baseLayer, preset);
    assert.ok(updated.tracks.length > 0, `Preset ${preset} should generate real keyframe tracks`);
    assert.ok(updated.tracks.every(t => t.keyframes.length >= 2), `Preset ${preset} tracks should have >=2 keyframes`);
    if (preset === 'typewriter') {
      assert.equal(updated.textConfig?.revealMode, 'typewriter');
    } else if (preset === 'word-reveal') {
      assert.equal(updated.textConfig?.revealMode, 'word');
    }
  }

  const camPush = applyCameraPresetToScene(scene, 'camera-push-in');
  assert.ok(camPush.camera.tracks.some(t => t.property === 'camZoom' && t.keyframes.length >= 2));

  const camPull = applyCameraPresetToScene(scene, 'camera-pull-out');
  assert.ok(camPull.camera.tracks.some(t => t.property === 'camZoom' && t.keyframes.length >= 2));

  const camPan = applyCameraPresetToScene(scene, 'camera-pan');
  assert.ok(camPan.camera.tracks.some(t => t.property === 'camX' && t.keyframes.length >= 2));

  const camOrbit = applyCameraPresetToScene(scene, 'camera-orbit');
  assert.ok(camOrbit.camera.tracks.some(t => t.property === 'camPosX' && t.keyframes.length >= 2));
});

test('universal Creative Blocks, resolution presets, video timing, and audio gain envelopes work deterministically', () => {
  assert.ok(MOTION_RESOLUTION_PRESETS.some(p => p.width === 1920 && p.height === 1080));
  assert.ok(MOTION_RESOLUTION_PRESETS.some(p => p.aspectRatio === '21:9'));
  assert.ok(MOTION_CREATIVE_BLOCKS.length >= 8);

  const blank = createBlankMotionProject();
  blank.aspectRatio = '21:9';
  blank.width = 1920;
  blank.height = 822;
  blank.scenes[0].background.kind = 'mesh-gradient';
  blank.scenes[0].effects = { colorGrade: 'cinematic', vignette: 0.4, letterbox: true };

  let z = 10;
  for (const block of MOTION_CREATIVE_BLOCKS) {
    const layers = block.buildLayers(blank, blank.scenes[0].durationMs, z, 250);
    assert.ok(layers.length >= 1, `Block ${block.id} should generate at least 1 layer`);
    blank.scenes[0].layers.push(...layers);
    z += layers.length + 1;
  }

  const parsed = MotionProjectSchema.safeParse(blank);
  assert.equal(parsed.success, true, parsed.success ? '' : JSON.stringify(parsed.error.issues));

  // Verify video clip time calculation with trim, playbackRate, and loop
  const videoLayer = {
    ...blank.scenes[0].layers[0],
    kind: 'video' as const,
    startMs: 500,
    endMs: 5000,
    mediaConfig: {
      fit: 'cover' as const,
      trimStartMs: 1000,
      trimEndMs: 3000,
      playbackRate: 2,
      loop: true,
    },
  };
  const evalVideo = {
    layer: videoLayer,
    x: 640,
    y: 360,
    width: 640,
    height: 360,
    scaleX: 1,
    scaleY: 1,
    rotation: 0,
    opacity: 1,
    blur: 0,
    color: '#ffffff',
    visible: true,
    pathProgress: 0,
    revealProgress: 1,
    localTimeMs: 750, // 750ms elapsed into layer -> *2 = 1500ms -> 1.0 + 1.5 = 2.5s
    layerDurationMs: 4500,
    sceneLocalTimeMs: 1250,
  };
  assert.equal(Number(computeVideoLayerTimeSec(evalVideo).toFixed(2)), 2.5);

  // Looping beyond trimEndMs wraps back into [1.0s, 3.0s)
  const evalVideoLoop = { ...evalVideo, localTimeMs: 1750, sceneLocalTimeMs: 2250 }; // 1750ms * 2 = 3500ms % 2000ms = 1500ms -> 2.5s
  assert.equal(Number(computeVideoLayerTimeSec(evalVideoLoop).toFixed(2)), 2.5);

  // Verify audio gain envelope (fade in, sustain, fade out, mute, out-of-range)
  const track = {
    id: 'aud-1',
    name: 'Score',
    startMs: 1000,
    durationMs: 4000,
    volume: 0.8,
    fadeInMs: 500,
    fadeOutMs: 1000,
    muted: false,
  };
  assert.equal(computeAudioTrackGainAtTime(track, 500), 0);
  assert.equal(Number(computeAudioTrackGainAtTime(track, 1250).toFixed(2)), 0.4);
  assert.equal(Number(computeAudioTrackGainAtTime(track, 2500).toFixed(2)), 0.8);
  assert.equal(Number(computeAudioTrackGainAtTime(track, 4500).toFixed(2)), 0.4);
  assert.equal(computeAudioTrackGainAtTime({ ...track, muted: true }, 2500), 0);
});

test('hitTestEvaluatedLayers and canvasDeltaToLayerWorldDelta accurately invert rotation, scale, anchor, z-order, and camera parallax', () => {
  const project = createBlankMotionProject('hit-test-proj');
  project.width = 1280;
  project.height = 720;
  const scene = project.scenes[0];
  scene.camera = {
    ...scene.camera,
    x: 40,
    y: -20,
    zoom: 1.5,
    rotation: 15,
    tracks: [],
  };

  const baseLayer = scene.layers[0];
  scene.layers = [
    // Background environment should be skipped by hit-testing
    {
      ...baseLayer,
      id: 'bg-env',
      kind: 'environment',
      x: 640,
      y: 360,
      width: 1280,
      height: 720,
      zIndex: 0,
      parallaxDepth: 0.4,
    },
    // Locked layer on top of everything should be skipped
    {
      ...baseLayer,
      id: 'locked-top',
      kind: 'shape',
      x: 640,
      y: 360,
      width: 400,
      height: 400,
      zIndex: 99,
      locked: true,
    },
    // Rotated, scaled, non-center anchor layer
    {
      ...baseLayer,
      id: 'rotated-card',
      kind: 'shape',
      x: 640,
      y: 360,
      width: 200,
      height: 100,
      anchorX: 0,
      anchorY: 0,
      rotation: 90,
      scaleX: 2,
      scaleY: 0.5,
      zIndex: 5,
      parallaxDepth: 1,
    },
  ];

  const evaluated = evaluateMotionProjectAtTime(project, 500).activeScene;
  // Compute forward-transformed canvas point for local point (100, 50) inside 'rotated-card'
  // Local offset from anchor (0,0) = (100, 50) -> scaled (200, 25) -> rotated +90deg = (-25, 200) -> world (615, 560)
  const worldX = 640 - 25;
  const worldY = 360 + 200;
  // Apply camera transform: T(w/2 - cam.x*d, h/2 - cam.y*d) * S(zoom) * R(cam.rot) * T(-w/2, -h/2)
  const rad = (15 * Math.PI) / 180;
  const dx0 = worldX - 640;
  const dy0 = worldY - 360;
  const rx = dx0 * Math.cos(rad) - dy0 * Math.sin(rad);
  const ry = dx0 * Math.sin(rad) + dy0 * Math.cos(rad);
  const canvasX = 640 - 40 + rx * 1.5;
  const canvasY = 360 - -20 + ry * 1.5;

  const hit = hitTestEvaluatedLayers(evaluated, canvasX, canvasY, 1280, 720);
  assert.ok(hit, 'Expected rotated, scaled, non-center-anchored layer under camera transform to be hit');
  assert.equal(hit.layer.id, 'rotated-card');

  // Outside the rotated rectangle should miss (and not accidentally hit environment or locked layer)
  const miss = hitTestEvaluatedLayers(evaluated, 40, 40, 1280, 720);
  assert.equal(miss, null);

  // Verify canvasDeltaToLayerWorldDelta inverts camera zoom + rotation cleanly
  const delta = canvasDeltaToLayerWorldDelta(150, 0, evaluated.camera, 1);
  // Forward-rotate + scale delta back to canvas space and check exact round-trip
  const backDx = (delta.dx * Math.cos(rad) - delta.dy * Math.sin(rad)) * 1.5;
  const backDy = (delta.dx * Math.sin(rad) + delta.dy * Math.cos(rad)) * 1.5;
  assert.ok(Math.abs(backDx - 150) < 1e-6 && Math.abs(backDy) < 1e-6);
});

test('WebM audio integrity rejects silent output when active audio tracks are expected', () => {
  assert.doesNotThrow(() => assertMotionWebmAudioTrackIntegrity(0, false), 'Explicitly silent projects remain exportable.');
  assert.doesNotThrow(() => assertMotionWebmAudioTrackIntegrity(1, true), 'A project with active audio passes when an audio track is muxed.');
  assert.throws(
    () => assertMotionWebmAudioTrackIntegrity(1, false),
    /active audio tracks but the output contains no audio track/,
  );
  assert.throws(
    () => assertMotionWebmAudioTrackIntegrity(3, false),
    /active audio tracks but the output contains no audio track/,
  );
});

test('computeOfflineAudioMixPlan resolves URLs, clamps fades, filters muted tracks, and computes music ducking windows', () => {
  const project = createBlankMotionProject('audio-plan-test');
  project.assets = [
    {
      id: 'asset-music',
      name: 'bed.wav',
      kind: 'audio',
      mimeType: 'audio/wav',
      size: 1024,
      objectKey: 'users/u1/bed.wav',
      createdAt: new Date().toISOString(),
    },
  ];
  project.audioTracks = [
    {
      id: 'music-1',
      name: 'Music Bed',
      assetId: 'asset-music',
      role: 'music',
      startMs: 0,
      durationMs: 10_000,
      trimStartMs: 500,
      trimEndMs: 4500,
      loop: true,
      volume: 0.7,
      fadeInMs: 8000, // exceeds half duration -> clamped to 5.0s
      fadeOutMs: 1000,
      muted: false,
    },
    {
      id: 'vo-1',
      name: 'Narrator',
      src: 'data:audio/wav;base64,AAAA',
      role: 'voiceover',
      startMs: 2000,
      durationMs: 3500,
      volume: 1.0,
      fadeInMs: 100,
      fadeOutMs: 100,
      muted: false,
    },
    {
      id: 'sfx-muted',
      name: 'Muted Ping',
      src: 'data:audio/wav;base64,BBBB',
      role: 'sfx',
      startMs: 1000,
      durationMs: 500,
      volume: 1.0,
      muted: true,
    },
  ];

  const plan = computeOfflineAudioMixPlan(project, 10, {
    'users/u1/bed.wav': 'https://signed.example.com/bed.wav',
  });

  assert.equal(plan.length, 2, 'Muted track must be excluded');
  const music = plan.find(p => p.trackId === 'music-1')!;
  assert.equal(music.sourceUrl, 'https://signed.example.com/bed.wav');
  assert.equal(music.trimStartSec, 0.5);
  assert.equal(music.trimEndSec, 4.5);
  assert.equal(music.loop, true);
  assert.equal(music.fadeInSec, 5.0, 'fadeInSec must be clamped to half track duration');
  assert.deepEqual(music.duckWindows, [{ startSec: 2, endSec: 5.5 }]);

  const vo = plan.find(p => p.trackId === 'vo-1')!;
  assert.equal(vo.duckWindows.length, 0, 'Voiceover tracks must not self-duck');
});

test('browser WebM rejects potentially audible video layers until embedded audio is supported', () => {
  const project = createBlankMotionProject();
  const baseLayer = {
    ...createGeographicExplainerTemplate().scenes[0].layers[0],
    id: 'video-layer',
    name: 'Interview footage',
    kind: 'video' as const,
    mediaConfig: { fit: 'cover' as const, muted: false, volume: 1 },
  };
  project.scenes[0].layers = [baseLayer];

  assert.throws(
    () => assertMotionWebmEmbeddedVideoAudioSupport(project),
    /Interview footage.*embedded audio.*server MP4 export/i,
  );

  project.scenes[0].layers[0] = {
    ...baseLayer,
    mediaConfig: { ...baseLayer.mediaConfig, muted: true },
  };
  assert.doesNotThrow(() => assertMotionWebmEmbeddedVideoAudioSupport(project));

  project.scenes[0].layers[0] = {
    ...baseLayer,
    visible: false,
  };
  assert.doesNotThrow(() => assertMotionWebmEmbeddedVideoAudioSupport(project));

  project.scenes[0].layers[0] = {
    ...baseLayer,
    mediaConfig: { ...baseLayer.mediaConfig, volume: 0 },
  };
  assert.doesNotThrow(() => assertMotionWebmEmbeddedVideoAudioSupport(project));
});

test('computeThreeBundleKey reflects 3D visual config changes and ignores transform-only edits', () => {
  const geo = createGeographicExplainerTemplate('three-key-test');
  const mapLayer = geo.scenes[0].layers.find(l => l.kind === 'map-3d') ?? {
    ...geo.scenes[0].layers[0],
    id: 'm3d',
    kind: 'map-3d' as const,
    mapConfig: {
      region: 'pacific-corridor' as const,
      style: 'globe-3d' as const,
      highlightCountries: [{ code: 'TW', fill: '#ef4444' }],
      pins: [],
      routes: [],
    },
  };

  const baseKey = computeThreeBundleKey(mapLayer);
  const movedKey = computeThreeBundleKey({ ...mapLayer, x: mapLayer.x + 120, y: mapLayer.y - 40, rotation: 22 });
  assert.equal(movedKey, baseKey, 'Transform-only edits must not invalidate cached Three.js bundle');

  const newRegionKey = computeThreeBundleKey({
    ...mapLayer,
    mapConfig: { ...mapLayer.mapConfig!, region: 'europe' },
  });
  assert.notEqual(newRegionKey, baseKey, 'Map region change must invalidate Three.js bundle key');

  const recoloredHighlightKey = computeThreeBundleKey({
    ...mapLayer,
    mapConfig: {
      ...mapLayer.mapConfig!,
      highlightCountries: [{ code: 'TW', fill: '#22c55e', stroke: '#ffffff', label: 'TAIWAN' }],
    },
  });
  assert.notEqual(recoloredHighlightKey, baseKey, 'Map highlight color edit must invalidate Three.js bundle key');

  const objLayer = {
    ...geo.scenes[0].layers[0],
    id: 'o3d',
    kind: 'object-3d' as const,
    color: '#38bdf8',
    threeConfig: { primitive: 'silicon-wafer' as const, metalness: 0.85, roughness: 0.22, lightingPreset: 'studio' as const },
  };
  const objKeyA = computeThreeBundleKey(objLayer);
  const objKeyRecolored = computeThreeBundleKey({ ...objLayer, color: '#22c55e' });
  assert.notEqual(objKeyRecolored, objKeyA, 'Object 3D color change must invalidate bundle key');
  const objKeyB = computeThreeBundleKey({
    ...objLayer,
    threeConfig: { ...objLayer.threeConfig, lightingPreset: 'night-radar' },
  });
  assert.notEqual(objKeyA, objKeyB, 'Lighting preset change must invalidate 3D object bundle key');
});

