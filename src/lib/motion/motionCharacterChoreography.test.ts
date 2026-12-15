import assert from 'node:assert/strict';
import test from 'node:test';
import { evaluateCharacterChoreography } from './motionCharacterChoreography';
import { MOTION_CHARACTER_PROFILES, applyCharacterProfile, resolveMotionCharacterProfile } from './motionCharacterProfiles';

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
