import assert from 'node:assert/strict';
import test from 'node:test';
import { evaluatePairedCharacterChoreography } from './motionCharacterChoreography';
import { createMotionGoldenVideoProject, MOTION_GOLDEN_VIDEO_FIXTURES, getGoldenVideoFrameTime } from './motionGoldenVideoFixtures';
import { evaluateMotionProjectAtTime } from './motionTimeline';

test('portrait and landscape golden fixtures contain two synchronized characters with deterministic ownership transfer', () => {
  for (const fixture of MOTION_GOLDEN_VIDEO_FIXTURES) {
    assert.equal(fixture.width / fixture.height, fixture.aspectRatio === '16:9' ? 16 / 9 : 9 / 16);
    const project = createMotionGoldenVideoProject(fixture);
    const characterLayers = project.scenes[0].layers.filter(layer => layer.kind === 'character');
    for (const layer of characterLayers) {
      const layerTop = layer.y - layer.height * layer.anchorY;
      const layerBottom = layer.y + layer.height * (1 - layer.anchorY);
      const layerLeft = layer.x - layer.width * layer.anchorX;
      const layerRight = layer.x + layer.width * (1 - layer.anchorX);
      assert.ok(layerTop >= 0, `${fixture.id} ${layer.name} must not extend above the frame`);
      assert.ok(layerBottom <= fixture.height, `${fixture.id} ${layer.name} must not extend below the frame`);
      assert.ok(layerLeft >= 0, `${fixture.id} ${layer.name} must not extend left of the frame`);
      assert.ok(layerRight <= fixture.width, `${fixture.id} ${layer.name} must not extend right of the frame`);
    }
    assert.equal(characterLayers.length, 2, `${fixture.id} must render both interaction participants`);

    const roles = characterLayers.map(layer => layer.characterConfig?.interactionRole).sort();
    assert.deepEqual(roles, ['giver', 'receiver']);
    assert.equal(characterLayers[0].characterConfig?.interactionGroupId, characterLayers[1].characterConfig?.interactionGroupId);
    assert.equal(characterLayers[0].endMs, characterLayers[1].endMs);

    for (const requestedTimeMs of fixture.sampleTimeMs) {
      const frameTimeMs = getGoldenVideoFrameTime(fixture, requestedTimeMs);
      const first = evaluateMotionProjectAtTime(project, frameTimeMs);
      const second = evaluateMotionProjectAtTime(project, frameTimeMs);
      assert.deepEqual(first, second, `${fixture.id} diverged at ${frameTimeMs}ms`);
      const evaluatedCharacters = first.activeScene.layers.filter(layer => layer.layer.kind === 'character');
      assert.equal(evaluatedCharacters.length, 2);
      assert.equal(evaluatedCharacters[0].localTimeMs, evaluatedCharacters[1].localTimeMs);

      const giver = evaluatePairedCharacterChoreography('giver', evaluatedCharacters[0].localTimeMs);
      const receiver = evaluatePairedCharacterChoreography('receiver', evaluatedCharacters[1].localTimeMs);
      assert.equal(giver.emphasis, receiver.emphasis);
      assert.notEqual(giver.propVisible, receiver.propVisible, 'exactly one participant owns the parcel at a time');
      assert.ok(Number.isFinite(giver.leftArmAngle) && Number.isFinite(giver.rightArmAngle));
      assert.ok(Number.isFinite(receiver.leftArmAngle) && Number.isFinite(receiver.rightArmAngle));
    }
  }
});

test('portrait and landscape golden fixtures cover identical CFR interaction beats', () => {
  const landscape = MOTION_GOLDEN_VIDEO_FIXTURES.find(fixture => fixture.aspectRatio === '16:9')!;
  const portrait = MOTION_GOLDEN_VIDEO_FIXTURES.find(fixture => fixture.aspectRatio === '9:16')!;
  assert.deepEqual(landscape.sampleTimeMs, portrait.sampleTimeMs);
  const portraitProject = createMotionGoldenVideoProject(portrait);
  const landscapeProject = createMotionGoldenVideoProject(landscape);
  const portraitActors = portraitProject.scenes[0].layers.filter(layer => layer.kind === 'character');
  const landscapeActors = landscapeProject.scenes[0].layers.filter(layer => layer.kind === 'character');
  assert.ok(portraitActors.every(layer => layer.height / portrait.height > landscapeActors[0].height / landscape.height));
  assert.ok(portraitActors.every(layer => layer.width / portrait.width > landscapeActors[0].width / landscape.width));
  assert.equal(landscape.fps, portrait.fps);
  assert.equal(landscape.durationMs, portrait.durationMs);

  for (const fixture of [landscape, portrait]) {
    const project = createMotionGoldenVideoProject(fixture);
    const giverLayer = project.scenes[0].layers.find(layer => layer.characterConfig?.interactionRole === 'giver')!;
    const receiverLayer = project.scenes[0].layers.find(layer => layer.characterConfig?.interactionRole === 'receiver')!;
    const giverProp = evaluatePairedCharacterChoreography('giver', 1800, { width: giverLayer.width, height: giverLayer.height });
    const receiverProp = evaluatePairedCharacterChoreography('receiver', 1800, { width: receiverLayer.width, height: receiverLayer.height });
    const torsoWidth = (layerWidth: number) => layerWidth * 0.36;
    const giverPropWorldX = giverLayer.x + torsoWidth(giverLayer.width) * giverProp.propX;
    const receiverPropWorldX = receiverLayer.x - torsoWidth(receiverLayer.width) * receiverProp.propX;
    assert.ok(
      Math.abs(giverPropWorldX - receiverPropWorldX) <= fixture.width * 0.03,
      `${fixture.id} parcel anchors must converge at the handoff point`,
    );
    for (const [layer, choreography] of [[giverLayer, giverProp], [receiverLayer, receiverProp]] as const) {
      const torsoH = layer.height * 0.34;
      const armLength = Math.min(torsoH * 0.88, torsoWidth(layer.width) * 1.5);
      const shoulderY = torsoH * 0.18;
      const handY = shoulderY + Math.cos(choreography.rightArmAngle) * armLength;
      const propY = choreography.propY * torsoH;
      assert.ok(Math.abs(handY - propY) <= 5, `${fixture.id} ${layer.characterConfig?.interactionRole} hand must meet the parcel vertically`);
    }
    const samples = fixture.sampleTimeMs.map(requested => {
      const frameTime = getGoldenVideoFrameTime(fixture, requested);
      const frame = evaluateMotionProjectAtTime(project, frameTime);
      const giver = frame.activeScene.layers.find(layer => layer.layer.characterConfig?.interactionRole === 'giver')!;
      const receiver = frame.activeScene.layers.find(layer => layer.layer.characterConfig?.interactionRole === 'receiver')!;
      return {
        giver: evaluatePairedCharacterChoreography('giver', giver.localTimeMs),
        receiver: evaluatePairedCharacterChoreography('receiver', receiver.localTimeMs),
      };
    });
    assert.ok(
      samples.some((sample, index) => index > 0 && JSON.stringify(sample) !== JSON.stringify(samples[0])),
      `${fixture.id} must contain visible paired choreography changes`,
    );
    assert.equal(samples[0].giver.propVisible, true);
    assert.equal(samples[0].receiver.propVisible, false);
    assert.equal(samples[2].giver.propVisible, false);
    assert.equal(samples[2].receiver.propVisible, true);
  }
});
