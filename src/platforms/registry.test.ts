import test from 'node:test';
import assert from 'node:assert/strict';
import { diagnoseProbableDuplicateProjects } from '../lib/projectLifecycle';
import {
  ACTIVE_PLATFORMS,
  PLANNED_PLATFORMS,
  chromePlatformDescriptor,
  getPlatformDescriptor,
  platformSupportsCapability,
  whatsappPlatformDescriptor,
} from './index';

test('registers WhatsApp, Chrome, and Gmail as active studios and social platforms as planned', () => {
  assert.deepEqual(ACTIVE_PLATFORMS.map(p => p.id), ['whatsapp', 'chrome', 'gmail']);
  assert.deepEqual(PLANNED_PLATFORMS.map(p => p.id), ['facebook', 'snapchat', 'tiktok', 'instagram']);
});

test('exposes accurate capability flags per studio', () => {
  assert.equal(platformSupportsCapability('whatsapp', 'voiceNotes'), true);
  assert.equal(platformSupportsCapability('whatsapp', 'gifExport'), true);
  assert.equal(platformSupportsCapability('whatsapp', 'backgroundVideo'), true);
  assert.equal(platformSupportsCapability('chrome', 'dedicatedChromiumWorker'), true);
  assert.equal(platformSupportsCapability('chrome', 'multiDevice'), true);
  assert.equal(platformSupportsCapability('chrome', 'voiceNotes'), false);
  assert.equal(platformSupportsCapability('gmail', 'mp4Export'), true);
  assert.equal(platformSupportsCapability('gmail', 'sceneTimeline'), true);
  assert.equal(platformSupportsCapability('gmail', 'cloudSync'), true);
  assert.equal(platformSupportsCapability('tiktok', 'pngExport'), false);
});

test('creates untouched starters and detects duplicate starters non-destructively for both active platforms', () => {
  const wa1 = whatsappPlatformDescriptor.createStarterProject!('wa-1');
  const wa2 = whatsappPlatformDescriptor.createStarterProject!('wa-2');
  assert.equal(whatsappPlatformDescriptor.isUntouchedStarter!(wa1), true);
  assert.equal(getPlatformDescriptor('whatsapp').defaultTargetFps, 30);

  const waDuplicates = diagnoseProbableDuplicateProjects(
    [wa1, wa2],
    whatsappPlatformDescriptor.getDuplicateFingerprint!,
  );
  assert.equal(waDuplicates.length, 1);
  assert.equal(waDuplicates[0].duplicateIds.length, 1);

  const ch1 = chromePlatformDescriptor.createStarterProject!('ch-1');
  const ch2 = chromePlatformDescriptor.createStarterProject!('ch-2');
  assert.equal(chromePlatformDescriptor.isUntouchedStarter!(ch1), true);
  assert.equal(getPlatformDescriptor('chrome').defaultTargetFps, 15);

  const chDuplicates = diagnoseProbableDuplicateProjects(
    [ch1, ch2],
    chromePlatformDescriptor.getDuplicateFingerprint!,
  );
  assert.equal(chDuplicates.length, 1);
  assert.equal(chDuplicates[0].duplicateIds.length, 1);
});
