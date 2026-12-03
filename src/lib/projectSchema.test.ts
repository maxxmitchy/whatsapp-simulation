import assert from 'node:assert/strict';
import test from 'node:test';
import { ChatStateSchema } from './projectSchema';

const validProject = {
  config: {
    personA: { name: 'Alex Morgan', avatar: 'AM', avatarColor: '#d8e9dc' },
    personB: { name: 'Jamie Lee', avatar: 'JL', avatarColor: '#e8e0f7' },
    platform: 'whatsapp',
  },
  messages: [{
    id: 'message-1',
    sender: 'A',
    text: 'Hello there',
    timestamp: '09:41',
    isRead: true,
    delayMs: 4000,
  }],
};

test('accepts a valid conversation project', () => {
  const result = ChatStateSchema.safeParse(validProject);
  assert.equal(result.success, true);
});

test('rejects missing participants and invalid platform values', () => {
  const result = ChatStateSchema.safeParse({
    config: { personA: { name: 'Alex' }, personB: {}, platform: 'unknown' },
    messages: [],
  });
  assert.equal(result.success, false);
});

test('rejects unsupported sender values and excessive message delays', () => {
  const invalid = {
    ...validProject,
    messages: [{ ...validProject.messages[0], sender: 'C', delayMs: 120_000 }],
  };
  assert.equal(ChatStateSchema.safeParse(invalid).success, false);
});

test('rejects projects with more than 500 messages', () => {
  const messages = Array.from({ length: 501 }, (_, index) => ({
    ...validProject.messages[0],
    id: `message-${index}`,
  }));
  assert.equal(ChatStateSchema.safeParse({ ...validProject, messages }).success, false);
});

test('rejects unbounded message content', () => {
  const invalid = {
    ...validProject,
    messages: [{ ...validProject.messages[0], text: 'x'.repeat(10_001) }],
  };
  assert.equal(ChatStateSchema.safeParse(invalid).success, false);
});


test('validates persisted project envelopes without discarding their conversation state', async () => {
  const { ProjectRecordSchema } = await import('./projectSchema');
  const result = ProjectRecordSchema.safeParse({
    id: 'project-1',
    title: 'A saved conversation',
    state: validProject,
    updatedAt: '2026-12-03T20:00:00.000Z',
  });
  assert.equal(result.success, true);
});

test('rejects persisted records with an invalid conversation payload', async () => {
  const { ProjectRecordSchema } = await import('./projectSchema');
  const result = ProjectRecordSchema.safeParse({
    id: 'project-1',
    title: 'Broken conversation',
    state: { config: {}, messages: [] },
    updatedAt: '2026-12-03T20:00:00.000Z',
  });
  assert.equal(result.success, false);
});
