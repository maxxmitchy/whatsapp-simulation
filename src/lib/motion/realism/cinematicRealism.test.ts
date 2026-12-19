import assert from 'node:assert/strict';
import test from 'node:test';

import { createMotionProjectByPreset } from '../motionProjectStorage';
import { evaluateCameraAtTime } from '../motionTimeline';
import { motionProjectToProductionIr, type CharacterSpec, type ProductionIr } from '../engine/productionIr';
import {
  buildCharacterConditioningDirective,
  validateCharacterContinuity,
} from './characterContinuity';
import {
  compileShotToCameraTracks,
  evaluateLightingConsistency,
  resolveLightingRigForQuality,
} from './cinematographyEngine';
import {
  checkAabbCollision,
  createAabbFromCenter,
  evaluateObjectInteractions,
  stepRigidBodyMotion,
} from './objectInteractionPhysics';

test('Character continuity validates reference images, wardrobe drift, voice lock, and held objects across scenes', () => {
  const baseIr = motionProjectToProductionIr(createMotionProjectByPreset('geo'));
  const drMaya: CharacterSpec = {
    id: 'char-maya',
    name: 'Dr. Maya Lin',
    identitySeed: 'maya-v1-seed-42',
    wardrobe: {
      primaryOutfit: 'white lab coat over navy scrub top',
      paletteHex: ['#ffffff', '#1e3a8a'],
      accessories: ['silver stethoscope'],
    },
    voiceProfile: {
      provider: 'gemini',
      voiceId: 'Kore',
      languageCode: 'en-US',
      speakingRate: 1.0,
    },
    referenceImages: [
      { id: 'ref-face-1', uri: 'https://assets.example.com/maya-face.png', role: 'face', weight: 0.9 },
    ],
    defaultPose: 'standing',
    defaultExpression: 'focused',
  };

  const ir: ProductionIr = {
    ...baseIr,
    characters: [drMaya],
    objects: [
      {
        id: 'obj-beaker',
        name: 'Glass Beaker',
        category: 'scientific',
        dimensionsMeters: { x: 0.12, y: 0.2, z: 0.12 },
        massKg: 0.4,
        restitution: 0.1,
        groundable: true,
        attachableSockets: ['right_hand', 'table_surface'],
      },
    ],
    scenes: [
      {
        ...baseIr.scenes[0],
        id: 's1',
        modality: 'ai-video',
        characterStates: [
          { characterId: 'char-maya', pose: 'speaking', expression: 'warm', facing: 'camera', holdingObjectId: 'obj-beaker' },
        ],
      },
      {
        ...baseIr.scenes[0],
        id: 's2',
        modality: 'native-3d',
        characterStates: [
          { characterId: 'char-maya', pose: 'holding', expression: 'focused', facing: 'right', holdingObjectId: 'obj-beaker' },
        ],
      },
    ],
  };

  const validResult = validateCharacterContinuity(ir);
  assert.equal(validResult.valid, true);
  assert.equal(validResult.issues.length, 0);

  const directive = buildCharacterConditioningDirective(drMaya, ir.scenes[0]);
  assert.ok(directive.promptFragment.includes('maya-v1-seed-42'));
  assert.ok(directive.promptFragment.includes('silver stethoscope'));
  assert.equal(directive.referenceImages.length, 1);

  // Break continuity: remove face ref in ai-video scene & reference unknown held object
  const brokenIr: ProductionIr = {
    ...ir,
    characters: [{ ...drMaya, referenceImages: [] }],
    scenes: [
      {
        ...ir.scenes[0],
        characterStates: [
          { characterId: 'char-maya', pose: 'speaking', expression: 'focused', facing: 'camera', holdingObjectId: 'missing-prop' },
        ],
      },
    ],
  };
  const brokenResult = validateCharacterContinuity(brokenIr);
  assert.equal(brokenResult.valid, false);
  assert.ok(brokenResult.issues.some(i => i.code === 'MISSING_REFERENCE_IMAGE_FOR_GENERATIVE_SCENE'));
  assert.ok(brokenResult.issues.some(i => i.code === 'HOLDING_UNKNOWN_OBJECT'));
});

test('Object interaction state machine (grab -> hold -> release -> ground / place) and AABB collisions are deterministic', () => {
  const boxA = createAabbFromCenter({ x: 0, y: 0.5, z: 0 }, { x: 0.5, y: 0.5, z: 0.5 });
  const boxB = createAabbFromCenter({ x: 0.6, y: 0.5, z: 0 }, { x: 0.5, y: 0.5, z: 0.5 });
  const boxC = createAabbFromCenter({ x: 2.0, y: 0.5, z: 0 }, { x: 0.5, y: 0.5, z: 0.5 });
  assert.equal(checkAabbCollision(boxA, boxB), true);
  assert.equal(checkAabbCollision(boxA, boxC), false);

  // Drop rigid body from y=2.5m and confirm it settles grounded at y = groundY + halfHeight = 0.25m
  const settled = stepRigidBodyMotion(
    {
      position: { x: 1, y: 2.5, z: 0 },
      velocity: { x: 0.2, y: 0, z: 0 },
      halfExtents: { x: 0.25, y: 0.25, z: 0.25 },
      restitution: 0.25,
      groundY: 0,
    },
    0.016,
    180,
  );
  assert.equal(settled.grounded, true);
  assert.ok(Math.abs(settled.position.y - 0.25) < 0.001);
  assert.ok(settled.bounces >= 1);

  const actorSockets = {
    maya: { right_hand: { x: 1.2, y: 1.4, z: 0.3 } },
    alex: { right_hand: { x: -1.0, y: 1.4, z: 0.3 } },
  };

  // Valid lifecycle: grab -> hold -> place
  const placed = evaluateObjectInteractions({
    initialPositions: { cup: { x: 0, y: 0.15, z: 0 } },
    actorSocketWorldPositions: actorSockets,
    events: [
      { id: 'e1', timeMs: 200, actorId: 'maya', objectId: 'cup', action: 'grab', socketName: 'right_hand' },
      { id: 'e2', timeMs: 800, actorId: 'maya', objectId: 'cup', action: 'hold', socketName: 'right_hand' },
      { id: 'e3', timeMs: 1500, actorId: 'maya', objectId: 'cup', action: 'place', targetPosition: { x: 2.0, y: 0.85, z: 0.1 } },
    ],
    atTimeMs: 1600,
  });
  assert.equal(placed.issues.length, 0);
  const cupState = placed.states.get('cup')!;
  assert.equal(cupState.holderActorId, null);
  assert.equal(cupState.grounded, true);
  assert.equal(cupState.position.x, 2.0);
  assert.equal(cupState.position.y, 0.85);

  // Release drops cup smoothly onto ground
  const released = evaluateObjectInteractions({
    initialPositions: { cup: { x: 0, y: 0.15, z: 0 } },
    actorSocketWorldPositions: actorSockets,
    events: [
      { id: 'e1', timeMs: 100, actorId: 'maya', objectId: 'cup', action: 'grab', socketName: 'right_hand' },
      { id: 'e2', timeMs: 300, actorId: 'maya', objectId: 'cup', action: 'release' },
    ],
    atTimeMs: 2500,
    groundY: 0,
  });
  assert.equal(released.issues.length, 0);
  assert.equal(released.states.get('cup')!.grounded, true);
  assert.ok(Math.abs(released.states.get('cup')!.position.y - 0.15) < 0.01);

  // Impossible concurrent grab detected
  const conflict = evaluateObjectInteractions({
    initialPositions: { cup: { x: 0, y: 0.15, z: 0 } },
    actorSocketWorldPositions: actorSockets,
    events: [
      { id: 'e1', timeMs: 100, actorId: 'maya', objectId: 'cup', action: 'grab' },
      { id: 'e2', timeMs: 200, actorId: 'alex', objectId: 'cup', action: 'grab' },
    ],
    atTimeMs: 500,
  });
  assert.equal(conflict.issues.length, 1);
  assert.ok(conflict.issues[0].message.includes('already held by "maya"'));
});

test('Cinematography compiler emits real aspect-aware camera tracks (9:16 vs 16:9), DOF, isometric ortho, and lighting consistency checks', () => {
  const shot = {
    id: 'shot-dolly',
    startMs: 0,
    endMs: 3000,
    shotType: 'medium' as const,
    movement: 'dolly-in' as const,
    focalLengthMm: 50,
    depthOfField: { enabled: true, focusDistanceMeters: 4.5, apertureFStop: 2.0 },
    framingRule: 'rule-of-thirds' as const,
  };

  const landscape = compileShotToCameraTracks({ shot, width: 1920, height: 1080 });
  const portrait = compileShotToCameraTracks({ shot, width: 1080, height: 1920 });

  assert.ok(portrait.aspectAdaptationFactor > landscape.aspectAdaptationFactor);
  assert.ok(portrait.camera.posZ > landscape.camera.posZ);
  assert.equal(landscape.depthOfField.enabled, true);
  assert.ok(landscape.depthOfField.cocBlurStrength > 0.5);

  // Evaluate camera tracks across timeline to prove real renderer motion
  const camStart = evaluateCameraAtTime(landscape.camera, 0);
  const camEnd = evaluateCameraAtTime(landscape.camera, 3000);
  assert.ok(camEnd.posZ < camStart.posZ, 'Dolly-in must reduce camera Z distance over time');
  assert.ok(camEnd.zoom > camStart.zoom, 'Dolly-in must increase 2D camera zoom over time');

  // Isometric shot switches to true orthographic projection
  const iso = compileShotToCameraTracks({
    shot: { ...shot, shotType: 'isometric', movement: 'static' },
    width: 1920,
    height: 1080,
  });
  assert.equal(iso.camera.projection, 'orthographic');
  assert.ok((iso.camera.orthoScale ?? 0) > 4);

  // Lighting rig quality scaling & consistency detector
  const resolvedHigh = resolveLightingRigForQuality(
    { preset: 'golden-hour-cinematic', exposure: 1.05, colorTemperatureK: 3900, contactShadows: true, ambientIntensity: 0.6 },
    'high',
  );
  const resolvedDraft = resolveLightingRigForQuality(
    { preset: 'golden-hour-cinematic', exposure: 1.05, colorTemperatureK: 3900, contactShadows: true, ambientIntensity: 0.6 },
    'draft',
  );
  assert.equal(resolvedHigh.baseThreePreset, 'editorial-warm');
  assert.equal(resolvedHigh.shadowMapSize, 2048);
  assert.equal(resolvedDraft.contactShadows, false);
  assert.equal(resolvedDraft.iblEnabled, false);

  const baseIr = motionProjectToProductionIr(createMotionProjectByPreset('geo'));
  const inconsistent = evaluateLightingConsistency([
    { ...baseIr.scenes[0], id: 'a', lighting: { preset: 'studio-clean', exposure: 1.0, colorTemperatureK: 3200, contactShadows: true, ambientIntensity: 0.6 } },
    { ...baseIr.scenes[0], id: 'b', lighting: { preset: 'moonlit-noir', exposure: 2.2, colorTemperatureK: 8200, contactShadows: true, ambientIntensity: 0.3 } },
  ]);
  assert.equal(inconsistent.consistent, false);
  assert.equal(inconsistent.warnings.length, 2);
});
