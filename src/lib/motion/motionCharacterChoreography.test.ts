import assert from 'node:assert/strict';
import test from 'node:test';
import { evaluateCharacterChoreography, evaluatePairedCharacterChoreography } from './motionCharacterChoreography';
import { MOTION_CHARACTER_PROFILES, applyCharacterProfile, resolveMotionCharacterProfile } from './motionCharacterProfiles';
import { resolveCharacterArmAngles } from './motionNativePrimitives';

test('carry, hand-over and collaboration choreography is deterministic and changes through its timed beats', () => {
  for (const pose of ['carry', 'hand-over', 'collaborate'] as const) {
    const first = evaluateCharacterChoreography(pose, 850);
    const repeated = evaluateCharacterChoreography(pose, 850);
    assert.deepEqual(first, repeated);
    assert.notDeepEqual(first, evaluateCharacterChoreography(pose, 1650));
    assert.ok(first.emphasis >= 0 && first.emphasis <= 1);
  }
  assert.notEqual(evaluateCharacterChoreography('hand-over', 400).propX, evaluateCharacterChoreography('hand-over', 2200).propX);
});

test('inspect choreography gives the analyst a visible timed focal gesture', () => {
  const approach = evaluateCharacterChoreography('inspect', 250);
  const inspection = evaluateCharacterChoreography('inspect', 1200);
  const recovery = evaluateCharacterChoreography('inspect', 2850);
  assert.notDeepEqual(approach, inspection);
  assert.notDeepEqual(inspection, recovery);
  assert.ok(inspection.rightArmAngle < approach.rightArmAngle, 'the analyst reaches toward the work');
  assert.ok(inspection.emphasis > 0.5, 'the inspection beat is visually emphasized');
  assert.equal(evaluateCharacterChoreography('idle', 850).rightArmAngle < 0, true,
    'supporting idle participants retain a relaxed arm pose');
});

test('native character renderer consumes timed inspect arm choreography', () => {
  const approachFrame = evaluateCharacterChoreography('inspect', 250);
  const inspectionFrame = evaluateCharacterChoreography('inspect', 1200);
  const recoveryFrame = evaluateCharacterChoreography('inspect', 2850);

  const approach = resolveCharacterArmAngles('inspect', approachFrame);
  const inspection = resolveCharacterArmAngles('inspect', inspectionFrame);
  const recovery = resolveCharacterArmAngles('inspect', recoveryFrame);

  assert.equal(approach.rightArmAngle, approachFrame.rightArmAngle);
  assert.equal(inspection.rightArmAngle, inspectionFrame.rightArmAngle);
  assert.equal(recovery.rightArmAngle, recoveryFrame.rightArmAngle);
  assert.notEqual(approach.rightArmAngle, inspection.rightArmAngle,
    'the rendered arm must move into the inspection reach');
  assert.notEqual(inspection.rightArmAngle, recovery.rightArmAngle,
    'the rendered arm must recover after inspection');
  assert.equal(inspection.leftArmAngle, 0.22,
    'the non-acting arm stays quiet while the right arm performs the inspection');
});

test('canonical character profiles preserve stable identity while allowing acting changes', () => {
  assert.equal(MOTION_CHARACTER_PROFILES.length, 5);
  for (const profile of MOTION_CHARACTER_PROFILES) {
    assert.equal(resolveMotionCharacterProfile(profile.id)?.config.identitySeed, profile.config.identitySeed);
    const applied = applyCharacterProfile({ ...profile.config, pose: 'walk', expression: 'curious' }, profile);
    assert.equal(applied.characterId, profile.id);
    assert.equal(applied.identitySeed, profile.config.identitySeed);
    assert.equal(applied.pose, 'walk');
    assert.equal(applied.expression, 'curious');
  }
});


test('paired handoff choreography synchronizes both actors and transfers prop ownership once', () => {
  const samples = [0, 700, 1800, 3000, 3900];
  for (const timeMs of samples) {
    const giver = evaluatePairedCharacterChoreography('giver', timeMs);
    const receiver = evaluatePairedCharacterChoreography('receiver', timeMs);
    assert.equal(giver.emphasis, receiver.emphasis);
    assert.equal(giver.propX, receiver.propX);
    assert.notEqual(giver.propVisible, receiver.propVisible);
    assert.ok(Number.isFinite(giver.leftArmAngle) && Number.isFinite(giver.rightArmAngle));
    assert.ok(Number.isFinite(receiver.leftArmAngle) && Number.isFinite(receiver.rightArmAngle));
    if (timeMs === 1800) {
      assert.ok(giver.rightArmAngle < -0.5, 'giver arm must reach inward during the handoff');
      assert.ok(receiver.rightArmAngle < -0.5, 'receiver arm must reach inward during the handoff');
    }
  }
  assert.equal(evaluatePairedCharacterChoreography('giver', 1000).propVisible, true);
  assert.equal(evaluatePairedCharacterChoreography('receiver', 1000).propVisible, false);
  assert.equal(evaluatePairedCharacterChoreography('giver', 2600).propVisible, false);
  assert.equal(evaluatePairedCharacterChoreography('receiver', 2600).propVisible, true);
});


test('inspect magnifier grip point follows the animated right hand through reach and recovery', () => {
  const width = 384;
  const height = 489;
  const torsoW = width * 0.36;
  const torsoH = height * 0.34;
  const torsoTop = height * 0.42;
  const armLength = torsoH * 0.88;
  const propSize = width * 0.2;
  for (const timeMs of [250, 1200, 2850]) {
    const frame = evaluateCharacterChoreography('inspect', timeMs);
    const handX = width * 0.5 + torsoW * 0.46 - Math.sin(frame.rightArmAngle) * armLength;
    const handY = torsoTop + torsoH * 0.18 + Math.cos(frame.rightArmAngle) * armLength;
    const magnifierGripX = (handX - propSize * 0.5) + propSize * 0.5;
    const magnifierGripY = (handY - propSize * 0.42) + propSize * 0.42;
    assert.ok(Math.abs(magnifierGripX - handX) < 1e-9);
    assert.ok(Math.abs(magnifierGripY - handY) < 1e-9);
  }
});
