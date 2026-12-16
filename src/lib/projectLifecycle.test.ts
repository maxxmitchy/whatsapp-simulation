import test from 'node:test';
import assert from 'node:assert/strict';
import {
  diagnoseProbableDuplicateProjects,
  reconcileProjectLibrary,
  touchProjectRevision,
  type LifecycleStampedProject,
} from './projectLifecycle';

type MockProject = LifecycleStampedProject & {
  content: string;
};

function makeStarter(id = 'starter-1', content = 'default-template'): MockProject {
  return {
    id,
    title: 'The London offer',
    updatedAt: '2026-04-01T10:00:00.000Z',
    createdAt: '2026-04-01T10:00:00.000Z',
    revision: 0,
    origin: 'starter',
    content,
  };
}

function makeUserProject(id: string, title: string, updatedAt: string, revision = 1, content = 'custom'): MockProject {
  return {
    id,
    title,
    updatedAt,
    createdAt: updatedAt,
    revision,
    origin: 'user',
    content,
  };
}

test('suppresses local untouched starter projects when cloud already has projects', () => {
  const localStarter = makeStarter('local-random-starter');
  const cloudProject = makeUserProject('cloud-1', 'Client pitch', '2026-04-01T09:00:00.000Z', 3);

  const result = reconcileProjectLibrary({
    localProjects: [localStarter],
    cloudProjects: [cloudProject],
    isAuthenticated: true,
    createStarter: () => makeStarter('never-created'),
  });

  assert.deepEqual(result.projects.map(p => p.id), ['cloud-1']);
  assert.deepEqual(result.dirtyToUpload, []);
  assert.equal(result.createdStarter, false);
  assert.deepEqual(result.suppressedLocalStarters, ['local-random-starter']);
});

test('suppresses legacy untagged default starters when custom untouched check matches and cloud has projects', () => {
  const legacyLocalStarter: MockProject = {
    id: 'legacy-starter-id',
    title: 'The London offer',
    updatedAt: '2026-04-02T12:00:00.000Z',
    content: 'default-template',
  };
  const cloudProject = makeUserProject('cloud-1', 'My story', '2026-04-01T08:00:00.000Z', 2);

  const result = reconcileProjectLibrary({
    localProjects: [legacyLocalStarter],
    cloudProjects: [cloudProject],
    isAuthenticated: true,
    createStarter: () => makeStarter('unused'),
    isUntouchedStarter: p => p.title === 'The London offer' && p.content === 'default-template',
  });

  assert.deepEqual(result.projects.map(p => p.id), ['cloud-1']);
  assert.deepEqual(result.dirtyToUpload, []);
  assert.deepEqual(result.suppressedLocalStarters, ['legacy-starter-id']);
});

test('creates exactly one starter when both local and cloud are genuinely empty and does not force-upload it', () => {
  const result = reconcileProjectLibrary({
    localProjects: [],
    cloudProjects: [],
    isAuthenticated: true,
    createStarter: () => makeStarter('starter-new'),
  });

  assert.equal(result.projects.length, 1);
  assert.equal(result.projects[0].id, 'starter-new');
  assert.equal(result.projects[0].origin, 'starter');
  assert.equal(result.projects[0].revision, 0);
  assert.equal(result.createdStarter, true);
  assert.deepEqual(result.dirtyToUpload, []);
});

test('never creates duplicate starters across repeated hydration cycles on multiple devices', () => {
  const device1 = reconcileProjectLibrary({
    localProjects: [],
    cloudProjects: [],
    isAuthenticated: true,
    createStarter: () => makeStarter('device-1-starter'),
  });
  const editedOnDevice1 = touchProjectRevision(device1.projects[0], '2026-04-01T11:00:00.000Z');
  assert.equal(editedOnDevice1.origin, 'user');
  assert.equal(editedOnDevice1.revision, 1);

  const device2 = reconcileProjectLibrary({
    localProjects: [],
    cloudProjects: [editedOnDevice1],
    isAuthenticated: true,
    createStarter: () => makeStarter('device-2-starter'),
  });

  assert.equal(device2.projects.length, 1);
  assert.equal(device2.projects[0].id, 'device-1-starter');
  assert.equal(device2.createdStarter, false);
  assert.deepEqual(device2.dirtyToUpload, []);
});

test('preserves user-authored local projects and schedules only dirty ones for cloud upload', () => {
  const localDraft = makeUserProject('local-user-1', 'Offline draft', '2026-04-01T12:00:00.000Z', 1, 'offline-work');
  const cloudProject = makeUserProject('cloud-1', 'Existing cloud', '2026-04-01T10:00:00.000Z', 2, 'cloud-work');

  const result = reconcileProjectLibrary({
    localProjects: [localDraft],
    cloudProjects: [cloudProject],
    isAuthenticated: true,
    createStarter: () => makeStarter('unused'),
  });

  assert.deepEqual(result.projects.map(p => p.id), ['local-user-1', 'cloud-1']);
  assert.deepEqual(result.dirtyToUpload.map(p => p.id), ['local-user-1']);
});

test('resolves same-ID conflicts by revision first, then updatedAt, with cloud winning ties', () => {
  const olderLocal = makeUserProject('shared-1', 'Old title', '2026-04-02T15:00:00.000Z', 1, 'old');
  const newerCloud = makeUserProject('shared-1', 'Newer cloud title', '2026-04-01T09:00:00.000Z', 2, 'new');

  const cloudWins = reconcileProjectLibrary({
    localProjects: [olderLocal],
    cloudProjects: [newerCloud],
    isAuthenticated: true,
    createStarter: () => makeStarter('unused'),
  });
  assert.equal(cloudWins.projects[0].title, 'Newer cloud title');
  assert.deepEqual(cloudWins.dirtyToUpload, []);

  const editedLocal = touchProjectRevision(newerCloud, '2026-04-02T16:00:00.000Z');
  const localWins = reconcileProjectLibrary({
    localProjects: [{ ...editedLocal, title: 'Edited locally' }],
    cloudProjects: [newerCloud],
    isAuthenticated: true,
    createStarter: () => makeStarter('unused'),
  });
  assert.equal(localWins.projects[0].title, 'Edited locally');
  assert.deepEqual(localWins.dirtyToUpload.map(p => p.id), ['shared-1']);
});

test('non-destructively diagnoses probable duplicate projects without deleting any record', () => {
  const list: MockProject[] = [
    makeStarter('dup-1'),
    { ...makeStarter('dup-2'), updatedAt: '2026-04-02T10:00:00.000Z' },
    makeUserProject('unique-1', 'My unique story', '2026-04-03T10:00:00.000Z', 2, 'unique-body'),
  ];
  const groups = diagnoseProbableDuplicateProjects(list, p => `${p.title}::${p.content}`);
  assert.equal(groups.length, 1);
  assert.equal(groups[0].canonicalId, 'dup-2');
  assert.deepEqual(groups[0].duplicateIds, ['dup-1']);
  assert.equal(list.length, 3);
});
