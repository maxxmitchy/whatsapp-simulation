import assert from 'node:assert/strict';
import test from 'node:test';
import type { ChatState } from '../types';
import {
  accountProjectsKey,
  LOCAL_PROJECTS_KEY,
  mergeProjectRecords,
  parseProjectRecords,
} from './projectStorage';

const state: ChatState = {
  config: {
    personA: { name: 'Alex', avatar: 'A', avatarColor: '#112233' },
    personB: { name: 'Jordan', avatar: 'J', avatarColor: '#445566' },
    platform: 'whatsapp',
  },
  messages: [],
};

const project = (id: string, updatedAt: string, title = id) => ({
  id, title, state, updatedAt,
});

test('uses separate local and account-specific project storage keys', () => {
  assert.notEqual(LOCAL_PROJECTS_KEY, accountProjectsKey('user-a'));
  assert.notEqual(accountProjectsKey('user-a'), accountProjectsKey('user-b'));
});

test('parses valid persisted projects and skips damaged records', () => {
  const parsed = parseProjectRecords(JSON.stringify([
    project('valid', '2026-12-03T12:00:00.000Z'),
    { id: 'broken', title: 'Broken', state: {}, updatedAt: 'today' },
  ]));
  assert.equal(parsed.records.length, 1);
  assert.equal(parsed.records[0].id, 'valid');
  assert.equal(parsed.skipped, true);
});

test('merges local and account projects without allowing stale copies to overwrite newer data', () => {
  const merged = mergeProjectRecords(
    [project('shared', '2026-12-03T12:00:00.000Z', 'Local version'), project('local', '2026-12-02T12:00:00.000Z')],
    [project('shared', '2026-12-03T13:00:00.000Z', 'Account version'), project('cloud', '2026-12-01T12:00:00.000Z')],
  );
  assert.equal(merged.length, 3);
  assert.equal(merged[0].title, 'Account version');
  assert.ok(merged.some(item => item.id === 'local'));
  assert.ok(merged.some(item => item.id === 'cloud'));
});
