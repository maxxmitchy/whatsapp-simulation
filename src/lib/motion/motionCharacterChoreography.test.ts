import assert from 'node:assert/strict';
import test from 'node:test';
import { evaluateCharacterChoreography, evaluatePairedCharacterChoreography } from './motionCharacterChoreography';
import { MOTION_CHARACTER_PROFILES, applyCharacterProfile, resolveMotionCharacterProfile } from './motionCharacterProfiles';
import { drawPairedPropWithGrip, resolveCharacterArmAngles, resolveHeldPropAnchor, resolveInspectMagnifierAnchor, resolveInspectMagnifierRotation } from './motionNativePrimitives';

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
  const recoveryAt2700 = evaluateCharacterChoreography('inspect', 2700);
  const recovery = evaluateCharacterChoreography('inspect', 2850);
  assert.notDeepEqual(approach, inspection);
  assert.notDeepEqual(inspection, recovery);
  assert.ok(recoveryAt2700.propY > inspection.propY + 0.06,
    'the magnifier clears the torso by at least 6% of torso height at the documented 2700ms portrait defect');
  assert.ok(recoveryAt2700.rightArmAngle > 0.4 && recoveryAt2700.rightArmAngle < 0.8,
    'the arm returns to its natural rest angle without overshooting behind the character');
  assert.ok(recovery.propY > inspection.propY + 0.05,
    'the magnifier rises into a clear recovery position instead of hanging low beside the torso');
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


test('inspect magnifier grip point follows the animated hand, including prop rotation', () => {
  for (const timeMs of [250, 1200, 2850]) {
    const frame = evaluateCharacterChoreography('inspect', timeMs);
    const hand = { x: 140 + Math.sin(-frame.rightArmAngle) * 145, y: 210 + Math.cos(frame.rightArmAngle) * 145 };
    const size = 76;
    const anchor = resolveInspectMagnifierAnchor({
      handX: hand.x,
      handY: hand.y,
      size,
      rotation: frame.propRotation,
    });
    const gripX = anchor.x + Math.cos(frame.propRotation) * size * 0.68 - Math.sin(frame.propRotation) * size * 0.56;
    const gripY = anchor.y + Math.sin(frame.propRotation) * size * 0.68 + Math.cos(frame.propRotation) * size * 0.56;
    assert.ok(Math.abs(gripX - hand.x) < 1e-9);
    assert.ok(Math.abs(gripY - hand.y) < 1e-9);
  }
});


test('inspect magnifier lens is placed outside the gripping hand, away from the torso', () => {
  for (const facing of ['left', 'right'] as const) {
    const rotation = resolveInspectMagnifierRotation(0, facing);
    // Lens centre relative to the handle endpoint in local prop coordinates.
    const localLensX = Math.cos(rotation) * -0.68 - Math.sin(rotation) * -0.68;
    const localLensY = Math.sin(rotation) * -0.68 + Math.cos(rotation) * -0.68;
    // The character renderer mirrors the whole rig for left-facing characters.
    const screenLensX = facing === 'left' ? -localLensX : localLensX;
    assert.ok(facing === 'left' ? screenLensX < 0 : screenLensX > 0,
      'the lens must extend away from the torso, not lie along the forearm');
    assert.ok(Math.abs(screenLensX) > 0.5, 'the lens must be visibly separated from the palm');
    assert.ok(Math.abs(localLensY) >= 0.45, 'the handle must have a clear diagonal direction');
  }
});


test('clipboard and phone grip anchors stay attached to the animated hand through prop rotation', () => {
  for (const prop of ['clipboard', 'phone'] as const) {
    for (const rotation of [-0.24, 0, 0.31]) {
      const hand = { x: 238, y: 412 };
      const size = 68;
      const resolved = resolveHeldPropAnchor({
        prop,
        handX: hand.x,
        handY: hand.y,
        size,
        rotation,
      });
      const screenGripX = resolved.anchor.x
        + Math.cos(rotation) * resolved.gripOffset.x
        - Math.sin(rotation) * resolved.gripOffset.y;
      const screenGripY = resolved.anchor.y
        + Math.sin(rotation) * resolved.gripOffset.x
        + Math.cos(rotation) * resolved.gripOffset.y;
      assert.ok(Math.abs(screenGripX - hand.x) < 1e-9, `${prop} grip must meet the hand horizontally`);
      assert.ok(Math.abs(screenGripY - hand.y) < 1e-9, `${prop} grip must meet the hand vertically`);
    }
  }
});

test('paired prop renderer draws the prop before the foreground ownership grip', () => {
  const calls: string[] = [];
  const ctx = new Proxy({}, {
    get(_target, property) {
      if (property === 'save' || property === 'restore' || property === 'translate' || property === 'rotate'
        || property === 'beginPath' || property === 'ellipse' || property === 'fill' || property === 'stroke'
        || property === 'moveTo' || property === 'quadraticCurveTo') {
        return (..._args: unknown[]) => { calls.push(String(property)); };
      }
      return undefined;
    },
    set(_target, property) {
      calls.push(`set:${String(property)}`);
      return true;
    },
  }) as unknown as CanvasRenderingContext2D;

  drawPairedPropWithGrip(ctx, () => calls.push('prop'), {
    propSize: 96,
    armWidth: 18,
    skin: '#f4c7a1',
    outline: '#1e293b',
    isSilhouette: false,
    anchorX: 240,
    anchorY: 180,
    rotation: 0.12,
  });

  const propIndex = calls.indexOf('prop');
  const palmIndex = calls.indexOf('ellipse');
  const thumbIndex = calls.lastIndexOf('quadraticCurveTo');
  assert.ok(propIndex >= 0, 'the parcel must be drawn');
  assert.ok(palmIndex > propIndex, 'the palm must be drawn over the parcel');
  assert.ok(thumbIndex > palmIndex, 'the thumb must finish the foreground grip');
  assert.equal(calls.at(-1), 'restore', 'the grip transform must be restored');
});



test('paired handoff arm reach lands on the shared parcel anchor in both character rigs', () => {
  const dimensions = { width: 384, height: 489 };
  const torsoWidth = dimensions.width * 0.36;
  const torsoHeight = dimensions.height * 0.34;
  const armLength = Math.min(torsoHeight * 0.88, torsoWidth * 1.5);
  const expectedHorizontal = torsoWidth * (1.48 - 0.46);
  const expectedVertical = Math.sqrt(armLength ** 2 - expectedHorizontal ** 2);
  const expectedAngle = -Math.atan2(expectedHorizontal, expectedVertical);
  const expectedPropY = (expectedVertical + torsoHeight * 0.18) / torsoHeight;

  for (const role of ['giver', 'receiver'] as const) {
    const frame = evaluatePairedCharacterChoreography(role, 1120, dimensions);
    const reach = Math.max(0, Math.min(1, ((1120 / 4000) / 0.28)));
    const smoothReach = reach * reach * (3 - 2 * reach);
    const restAngle = role === 'giver' ? 0.62 : 0.56;
    const expectedArmAngle = restAngle + (expectedAngle - restAngle) * smoothReach;
    assert.ok(Math.abs(frame.rightArmAngle - expectedArmAngle) < 1e-9);
    assert.ok(Math.abs(frame.propX - 1.48) < 1e-9);
    assert.ok(Math.abs(frame.propY - expectedPropY + Math.sin(Math.PI * (1120 / 4000)) * 0.012) < 1e-9);
  }

  const giverAtTransfer = evaluatePairedCharacterChoreography('giver', 2600, dimensions);
  const receiverAtTransfer = evaluatePairedCharacterChoreography('receiver', 2600, dimensions);
  assert.equal(giverAtTransfer.propVisible, false);
  assert.equal(receiverAtTransfer.propVisible, true);
});

test('character choreography sanitizes invalid timeline times and dimensions', () => {
  for (const time of [Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY, -1000]) {
    assert.deepEqual(evaluateCharacterChoreography('inspect', time), evaluateCharacterChoreography('inspect', 0));
    assert.deepEqual(evaluatePairedCharacterChoreography('giver', time), evaluatePairedCharacterChoreography('giver', 0));
  }
  const baseline = evaluatePairedCharacterChoreography('receiver', 1200);
  const invalidDimensions = evaluatePairedCharacterChoreography('receiver', 1200, {
    width: Number.NaN,
    height: Number.POSITIVE_INFINITY,
  });
  assert.deepEqual(invalidDimensions, baseline);
  const extremeDimensions = evaluatePairedCharacterChoreography('giver', 1200, { width: 1e12, height: 1e12 });
  assert.ok(Object.values(extremeDimensions).filter(value => typeof value === 'number').every(Number.isFinite));
});
