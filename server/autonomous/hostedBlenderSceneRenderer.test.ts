import assert from 'node:assert/strict';
import test from 'node:test';
import { LAST_BROADCAST_BLEND_SOURCE, readHostedBlenderShotMetadata } from './hostedBlenderSceneRenderer';
const valid = { version: 1, shotId: '07_RADIO_INSERT', index: 7, camera: 'CAM_07_RADIO_INSERT', startFrame: 2377, endFrame: 2808, fps: 24, hostedSceneProjectId: LAST_BROADCAST_BLEND_SOURCE.projectId, hostedSceneRevision: LAST_BROADCAST_BLEND_SOURCE.revision, hostedSceneObjectKey: LAST_BROADCAST_BLEND_SOURCE.objectKey, hostedSceneSha256: LAST_BROADCAST_BLEND_SOURCE.sha256, hostedSceneByteLength: LAST_BROADCAST_BLEND_SOURCE.byteLength };
test('parses pinned Last Broadcast shot metadata', () => { assert.deepEqual(readHostedBlenderShotMetadata('[motion-studio-shot:v1] ' + JSON.stringify(valid)), valid); });
test('leaves ordinary IR scenes on the existing renderer', () => { assert.equal(readHostedBlenderShotMetadata('ordinary notes'), null); assert.equal(readHostedBlenderShotMetadata(undefined), null); });
test('rejects source revision drift and malformed metadata', () => { assert.throws(() => readHostedBlenderShotMetadata('[motion-studio-shot:v1] ' + JSON.stringify({ ...valid, hostedSceneRevision: 11 })), /BLENDER_SHOT_METADATA_SOURCE_MISMATCH/); assert.throws(() => readHostedBlenderShotMetadata('[motion-studio-shot:v1] {bad json}'), /BLENDER_SHOT_METADATA_INVALID_JSON/); });
test('pins the Blender source checksum and byte length', () => { assert.equal(LAST_BROADCAST_BLEND_SOURCE.byteLength, 17066655); assert.match(LAST_BROADCAST_BLEND_SOURCE.sha256, /^[a-f0-9]{64}$/); });
test('rejects shot metadata that drifts from the locked 12-shot manifest', () => {
  assert.throws(() => readHostedBlenderShotMetadata('[motion-studio-shot:v1] ' + JSON.stringify({ ...valid, camera: 'CAM_07_WRONG' })), /BLENDER_SHOT_METADATA_SOURCE_MISMATCH/);
  assert.throws(() => readHostedBlenderShotMetadata('[motion-studio-shot:v1] ' + JSON.stringify({ ...valid, startFrame: 1 })), /BLENDER_SHOT_METADATA_SOURCE_MISMATCH/);
  assert.throws(() => readHostedBlenderShotMetadata('[motion-studio-shot:v1] ' + JSON.stringify(valid), '08_NNAMDI_ENTERS'), /BLENDER_SHOT_METADATA_SOURCE_MISMATCH/);
});
