import { MOBILE_PREVIEW_SIZE_IDS } from './deviceProfiles';
import assert from 'node:assert/strict';
import test from 'node:test';
import { ChatStateSchema, ProjectRecordSchema } from './projectSchema';
import { DEFAULT_EXPORT_PROJECT_SETTINGS } from './exportProjectDefaults';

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

test('migrates legacy chat device models to the Standard preview size', () => {
  const result = ChatStateSchema.safeParse({
    ...validProject,
    config: { ...validProject.config, deviceModel: 'pixel-9' },
  });
  assert.equal(result.success, true);
  if (result.success) assert.equal(result.data.config.previewSize, 'standard');
});

test('accepts a supported generic mobile preview size in conversation projects', () => {
  const result = ChatStateSchema.safeParse({
    ...validProject,
    config: { ...validProject.config, previewSize: 'large' },
  });
  assert.equal(result.success, true);
  if (result.success) assert.equal(result.data.config.previewSize, 'large');
});

test('rejects unsupported mobile preview size identifiers', () => {
  const result = ChatStateSchema.safeParse({
    ...validProject,
    config: { ...validProject.config, previewSize: 'made-up-size' },
  });
  assert.equal(result.success, false);
  assert.deepEqual(MOBILE_PREVIEW_SIZE_IDS, ['compact', 'standard', 'large']);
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


test('validates persisted project envelopes without discarding their conversation state', () => {
  const result = ProjectRecordSchema.safeParse({
    id: 'project-1',
    title: 'A saved conversation',
    state: validProject,
    updatedAt: '2026-12-03T20:00:00.000Z',
  });
  assert.equal(result.success, true);
  if (result.success) {
    assert.deepEqual(result.data.exportSettings, DEFAULT_EXPORT_PROJECT_SETTINGS);
  }
});

test('preserves project export settings in validated conversation records', () => {
  const result = ProjectRecordSchema.safeParse({
    id: 'project-export-settings',
    title: 'A saved conversation',
    state: validProject,
    exportSettings: {
      ratio: '1:1',
      composition: { layoutMode: 'bottom-ad' },
      advertAsset: null,
    },
    updatedAt: '2026-12-03T20:00:00.000Z',
  });
  assert.equal(result.success, true);
  if (result.success) {
    assert.equal(result.data.exportSettings.ratio, '1:1');
    assert.equal(result.data.exportSettings.composition.layoutMode, 'bottom-ad');
  }
});

test('recovers a conversation project with malformed optional export settings', () => {
  const result = ProjectRecordSchema.safeParse({
    id: 'project-export-settings-recovery',
    title: 'Legacy project',
    state: validProject,
    exportSettings: { ratio: 'invalid' },
    updatedAt: '2026-12-03T20:00:00.000Z',
  });
  assert.equal(result.success, true);
  if (result.success) assert.deepEqual(result.data.exportSettings, DEFAULT_EXPORT_PROJECT_SETTINGS);
});

test('rejects persisted records with an invalid conversation payload', () => {
  const result = ProjectRecordSchema.safeParse({
    id: 'project-1',
    title: 'Broken conversation',
    state: { config: {}, messages: [] },
    updatedAt: '2026-12-03T20:00:00.000Z',
  });
  assert.equal(result.success, false);
});


test('accepts a private PDF attachment with bounded metadata', () => {
  const state = {
    ...validProject,
    messages: [{
      ...validProject.messages[0],
      fileUrl: 'users/user-1/document.pdf',
      fileName: 'brief.pdf',
      fileMimeType: 'application/pdf',
      fileSize: 24_000,
    }],
  };
  assert.equal(ChatStateSchema.safeParse(state).success, true);
});

test('rejects unsupported attachment MIME types and oversized PDFs', () => {
  const base = validProject.messages[0];
  assert.equal(ChatStateSchema.safeParse({
    ...validProject,
    messages: [{ ...base, fileUrl: 'users/user-1/file.bin', fileMimeType: 'application/octet-stream' }],
  }).success, false);
  assert.equal(ChatStateSchema.safeParse({
    ...validProject,
    messages: [{ ...base, fileUrl: 'users/user-1/large.pdf', fileMimeType: 'application/pdf', fileSize: 26 * 1024 * 1024 }],
  }).success, false);
});


test('rejects executable URL schemes for PDF attachments', () => {
  const base = validProject.messages[0];
  assert.equal(ChatStateSchema.safeParse({
    ...validProject,
    messages: [{ ...base, fileUrl: 'javascript:alert(1)', fileMimeType: 'application/pdf', fileSize: 100 }],
  }).success, false);
  assert.equal(ChatStateSchema.safeParse({
    ...validProject,
    messages: [{ ...base, fileUrl: 'data:application/pdf;base64,JVBERi0xLjQK', fileMimeType: 'application/pdf', fileSize: 100 }],
  }).success, true);
});


test('persists local media data URLs and scene transition markers', () => {
  const base = validProject.messages[0];
  const result = ChatStateSchema.safeParse({
    ...validProject,
    messages: [{
      ...base,
      imageUrl: 'data:image/jpeg;base64,' + 'A'.repeat(2_100_000),
      videoUrl: 'data:video/mp4;base64,' + 'A'.repeat(2_100_000),
      sceneBreakAfter: true,
    }],
  });
  assert.equal(result.success, true);
});

test('accepts legacy audio messages and validates explicit voice-note metadata', () => {
  const base = validProject.messages[0];
  const legacy = { ...base, audioUrl: 'data:audio/webm;base64,AAAA', duration: 12 };
  assert.equal(ChatStateSchema.safeParse({ ...validProject, messages: [legacy] }).success, true);

  const voiceNote = {
    ...base,
    text: '',
    messageType: 'voice_note',
    audioUrl: 'users/user-1/voice-note.webm',
    audioMimeType: 'audio/webm',
    audioWaveform: [4, 12, 22, 8],
    audioTranscript: 'I will be there shortly.',
    audioPlayed: false,
    duration: 12,
  };
  assert.equal(ChatStateSchema.safeParse({ ...validProject, messages: [voiceNote] }).success, true);
  assert.equal(ChatStateSchema.safeParse({ ...validProject, messages: [{ ...voiceNote, audioUrl: undefined }] }).success, false);
  assert.equal(ChatStateSchema.safeParse({ ...validProject, messages: [{ ...voiceNote, audioWaveform: [33] }] }).success, false);
  assert.equal(ChatStateSchema.safeParse({ ...validProject, messages: [{ ...voiceNote, audioWaveform: Array(81).fill(8) }] }).success, false);
});

test('accepts bounded scene transition timing and rejects unsafe values', () => {
  const base = validProject.messages[0];
  assert.equal(ChatStateSchema.safeParse({ ...validProject, messages: [{ ...base, sceneBreakAfter: true, sceneTransitionMs: 2_400 }] }).success, true);
  assert.equal(ChatStateSchema.safeParse({ ...validProject, messages: [{ ...base, sceneTransitionMs: 100 }] }).success, false);
  assert.equal(ChatStateSchema.safeParse({ ...validProject, messages: [{ ...base, sceneTransitionMs: 5_001 }] }).success, false);
});


test('persists group participants and validates group message senders', () => {
  const state = {
    ...validProject,
    config: {
      ...validProject.config,
      groupName: 'Weekend crew',
      groupMembers: [{ id: 'member-1', name: 'Morgan', avatar: 'M', avatarColor: '#d8e9dc' }],
    },
    messages: [{ ...validProject.messages[0], sender: 'B', senderId: 'member-1', text: 'I can join at five.' }],
  };
  assert.equal(ChatStateSchema.safeParse(state).success, true);
});

test('rejects group messages with unknown senders and duplicate participant IDs', () => {
  const base = {
    ...validProject,
    config: {
      ...validProject.config,
      groupName: 'Weekend crew',
      groupMembers: [{ id: 'member-1', name: 'Morgan', avatar: 'M', avatarColor: '#d8e9dc' }],
    },
  };
  assert.equal(ChatStateSchema.safeParse({
    ...base,
    messages: [{ ...validProject.messages[0], senderId: 'missing-member' }],
  }).success, false);
  assert.equal(ChatStateSchema.safeParse({
    ...base,
    config: {
      ...base.config,
      groupMembers: [
        ...base.config.groupMembers,
        { id: 'member-1', name: 'Taylor', avatar: 'T', avatarColor: '#e8e0f7' },
      ],
    },
  }).success, false);
});


test('persists bounded status updates, call history and notification preferences', () => {
  const state = {
    ...validProject,
    config: {
      ...validProject.config,
      statusUpdates: [{ id: 'status-1', sender: 'A', text: 'A good day by the sea.', createdAt: '2026-12-04T10:00:00.000Z', backgroundColor: '#075e54', viewed: false }],
      callHistory: [
        { id: 'call-1', type: 'voice', direction: 'outgoing', outcome: 'completed', createdAt: '2026-12-04T10:05:00.000Z', durationSeconds: 18 },
        { id: 'call-2', type: 'voice', direction: 'incoming', outcome: 'missed', createdAt: '2026-12-04T10:06:00.000Z', durationSeconds: 0 },
      ],
      notificationsEnabled: false,
    },
  };
  assert.equal(ChatStateSchema.safeParse(state).success, true);
});

test('rejects invalid status senders, unsafe colors and excessive call durations', () => {
  const base = {
    ...validProject,
    config: { ...validProject.config, groupMembers: [{ id: 'member-1', name: 'Morgan', avatar: 'M', avatarColor: '#d8e9dc' }] },
  };
  assert.equal(ChatStateSchema.safeParse({
    ...base,
    config: { ...base.config, statusUpdates: [{ id: 'status-1', sender: 'B', senderId: 'missing', text: 'Hello', createdAt: '2026-12-04', backgroundColor: '#075e54', viewed: false }] },
  }).success, false);
  assert.equal(ChatStateSchema.safeParse({
    ...validProject,
    config: { ...validProject.config, statusUpdates: [{ id: 'status-2', sender: 'A', text: 'Hello', createdAt: '2026-12-04', backgroundColor: 'red', viewed: false }] },
  }).success, false);
  assert.equal(ChatStateSchema.safeParse({
    ...validProject,
    config: { ...validProject.config, callHistory: [{ id: 'call-2', type: 'video', direction: 'outgoing', createdAt: '2026-12-04', durationSeconds: 86_401 }] },
  }).success, false);
});


test('persists bounded WhatsApp chat-list scene settings and custom preview text', () => {
  const result = ChatStateSchema.safeParse({
    ...validProject,
    config: { ...validProject.config, chatListMaxChats: 6, chatListScrollable: false, chatListPreview: 'I will see you there at 8.' },
  });
  assert.equal(result.success, true);
});

test('rejects chat-list counts outside the supported range and oversized preview text', () => {
  assert.equal(ChatStateSchema.safeParse({ ...validProject, config: { ...validProject.config, chatListMaxChats: 0 } }).success, false);
  assert.equal(ChatStateSchema.safeParse({ ...validProject, config: { ...validProject.config, chatListMaxChats: 13 } }).success, false);
  assert.equal(ChatStateSchema.safeParse({ ...validProject, config: { ...validProject.config, chatListPreview: 'x'.repeat(161) } }).success, false);
});


test('accepts optional background video caption and creator handle', () => {
  const result = ChatStateSchema.safeParse({
    ...validProject,
    config: { ...validProject.config, backgroundVideo: 'data:video/mp4;base64,AA==', isBackgroundVideoActive: true, backgroundVideoCaption: 'A short caption', backgroundVideoUsername: 'jamielee' },
  });
  assert.equal(result.success, true);
});

test('rejects background video caption and creator handle beyond their limits', () => {
  assert.equal(ChatStateSchema.safeParse({ ...validProject, config: { ...validProject.config, backgroundVideoCaption: 'x'.repeat(161) } }).success, false);
  assert.equal(ChatStateSchema.safeParse({ ...validProject, config: { ...validProject.config, backgroundVideoUsername: 'x'.repeat(41) } }).success, false);
});


test('persists explicit group mode and configurable chat-list counts and timestamps', () => {
  const result = ChatStateSchema.safeParse({
    ...validProject,
    config: {
      ...validProject.config,
      isGroupChat: true,
      chatListEntries: [{
        id: 'chat-1', name: 'Mabel circle', preview: 'See you soon.', isGroup: true,
        participantNames: ['Mabel', 'Alex', 'Jamie'],
        messages: [
          { id: 'chat-message-1', sender: 'B', text: 'Hello', timestamp: '14:34', isRead: false, delayMs: 3200 },
          { id: 'chat-message-2', sender: 'A', text: 'See you soon.', timestamp: '14:35', isRead: true, delayMs: 3200 },
        ],
        unreadCount: 1,
        lastMessageTime: '14:35',
      }],
    },
  });
  assert.equal(result.success, true);
});

test('accepts independent chat-list unread counts and rejects invalid last-message times', () => {
  const entry = { id: 'chat-1', name: 'Mabel', preview: 'Hello', isGroup: false, messages: [], unreadCount: 1 };
  assert.equal(ChatStateSchema.safeParse({ ...validProject, config: { ...validProject.config, chatListEntries: [entry] } }).success, true);
  assert.equal(ChatStateSchema.safeParse({ ...validProject, config: { ...validProject.config, chatListEntries: [{ ...entry, unreadCount: 0, lastMessageTime: '25:99' }] } }).success, false);
});


test('accepts incoming successful, incoming missed, and outgoing successful call events', () => {
  const base = {
    ...validProject.messages[0],
    id: 'call-event-1',
    eventType: 'call' as const,
    callType: 'voice' as const,
    callDurationSeconds: 23,
    callDisplayMode: 'duration' as const,
  };
  const incoming = { ...base, sender: 'B' as const, callOutcome: 'completed' as const };
  const missed = { ...base, sender: 'B' as const, callOutcome: 'missed' as const, callDurationSeconds: 0 };
  const outgoing = { ...base, sender: 'A' as const, callOutcome: 'completed' as const };
  assert.equal(ChatStateSchema.safeParse({ ...validProject, messages: [incoming] }).success, true);
  assert.equal(ChatStateSchema.safeParse({ ...validProject, messages: [missed] }).success, true);
  assert.equal(ChatStateSchema.safeParse({ ...validProject, messages: [outgoing] }).success, true);
});

test('keeps legacy call events valid and rejects outgoing or video missed calls', () => {
  const base = {
    ...validProject.messages[0],
    id: 'legacy-call',
    eventType: 'call' as const,
    callType: 'voice' as const,
    callDurationSeconds: 12,
  };
  assert.equal(ChatStateSchema.safeParse({ ...validProject, messages: [base] }).success, true);
  assert.equal(ChatStateSchema.safeParse({
    ...validProject,
    messages: [{ ...base, sender: 'A', callOutcome: 'missed' }],
  }).success, false);
  assert.equal(ChatStateSchema.safeParse({
    ...validProject,
    messages: [{ ...base, sender: 'B', callType: 'video', callOutcome: 'missed' }],
  }).success, false);
  assert.equal(ChatStateSchema.safeParse({
    ...validProject,
    messages: [{ ...validProject.messages[0], callOutcome: 'missed' }],
  }).success, false);
});


test('rejects missed call history records unless they are incoming voice calls', () => {
  const invalidRecords = [
    { id: 'missed-outgoing', type: 'voice', direction: 'outgoing', outcome: 'missed', createdAt: '2026-12-04', durationSeconds: 0 },
    { id: 'missed-video', type: 'video', direction: 'incoming', outcome: 'missed', createdAt: '2026-12-04', durationSeconds: 0 },
  ];
  for (const record of invalidRecords) {
    assert.equal(ChatStateSchema.safeParse({
      ...validProject,
      config: { ...validProject.config, callHistory: [record] },
    }).success, false);
  }
});


test('accepts bounded reaction timing and rejects invalid reaction delays', () => {
  const base = validProject.messages[0];
  const incomingReaction = { ...base, sender: 'B', reaction: '❤️', reactionDelayMs: 1_200 };
  assert.equal(ChatStateSchema.safeParse({ ...validProject, messages: [incomingReaction] }).success, true);
  assert.equal(ChatStateSchema.safeParse({ ...validProject, messages: [{ ...incomingReaction, reactionDelayMs: 100 }] }).success, false);
  assert.equal(ChatStateSchema.safeParse({ ...validProject, messages: [{ ...incomingReaction, reactionDelayMs: 6_000 }] }).success, false);
});


test('accepts an independent unread badge override for the current chat', () => {
  const accepted = ChatStateSchema.safeParse({
    ...validProject,
    config: { ...validProject.config, currentChatUnreadCount: 240 },
  });
  assert.equal(accepted.success, true);
  const overLimit = ChatStateSchema.safeParse({
    ...validProject,
    config: { ...validProject.config, currentChatUnreadCount: 1_000 },
  });
  assert.equal(overLimit.success, false);
});

test('allows independent per-chat unread badge counts above the stored message count', () => {
  const chatEntry = {
    id: 'drug-store',
    name: 'DrugStore',
    preview: 'Available in Healthcare',
    isGroup: false,
    messages: [],
    unreadCount: 240,
  };
  const accepted = ChatStateSchema.safeParse({
    ...validProject,
    config: { ...validProject.config, chatListEntries: [chatEntry] },
  });
  assert.equal(accepted.success, true);
  const overLimit = ChatStateSchema.safeParse({
    ...validProject,
    config: { ...validProject.config, chatListEntries: [{ ...chatEntry, unreadCount: 1_000 }] },
  });
  assert.equal(overLimit.success, false);
});
