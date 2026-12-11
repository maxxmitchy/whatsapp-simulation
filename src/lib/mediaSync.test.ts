import assert from 'node:assert/strict';
import test from 'node:test';
import {
  collectChatStateMediaKeys,
  collectWorkspaceMediaKeys,
  replaceChatStateMediaKeys,
  resolveMediaBatch,
} from './mediaSync';
import { normalizeR2MimeType } from '../services/r2Service';
import type { ChatConfig, ChatState, Message } from '../types';

function makeChatState(
  configOverrides: Partial<ChatConfig> = {},
  messages: Message[] = [],
): ChatState {
  return {
    config: {
      personA: { name: 'Alex Morgan', avatar: 'AM', avatarColor: '#d8e9dc' },
      personB: { name: 'Jamie Lee', avatar: 'JL', avatarColor: '#e8e0f7' },
      platform: 'whatsapp',
      ...configOverrides,
    },
    messages,
  };
}

test('collectChatStateMediaKeys finds owned R2 keys, foreign R2 keys, and local-media keys across all slots', () => {
  const state = makeChatState(
    {
      backgroundVideo: 'local-media:bg-video-1',
      backgroundImage: 'users/uid-1/bg.png',
      personA: { name: 'Alex Morgan', avatar: 'users/uid-1/a.png', avatarColor: '#d8e9dc' },
      personB: { name: 'Jamie Lee', avatar: 'users/other-uid/b.png', avatarColor: '#e8e0f7' },
      chatListEntries: [
        {
          id: 'entry-1',
          name: 'Alex',
          avatar: 'users/uid-1/entry-avatar.png',
          preview: 'Voice',
          isGroup: false,
          lastMessageTime: '10:00',
          unreadCount: 0,
          messages: [
            {
              id: 'entry-msg-1',
              sender: 'B',
              text: '',
              audioUrl: 'local-media:entry-voice',
              timestamp: '10:00',
              isRead: true,
              delayMs: 1000,
            },
          ],
        },
      ],
    },
    [
      {
        id: 'm1',
        sender: 'A',
        text: '',
        imageUrl: 'users/uid-1/img.jpg',
        timestamp: '10:01',
        isRead: true,
        delayMs: 1000,
      },
      {
        id: 'm2',
        sender: 'B',
        text: '',
        videoUrl: 'users/other-uid/foreign-video.mp4',
        videoThumbnailUrl: 'users/uid-1/thumb.png',
        timestamp: '10:02',
        isRead: true,
        delayMs: 1000,
      },
      {
        id: 'm3',
        sender: 'A',
        text: '',
        audioUrl: 'local-media:voice-1',
        timestamp: '10:03',
        isRead: true,
        delayMs: 1000,
      },
    ],
  );

  const collected = collectChatStateMediaKeys(state, 'uid-1');

  assert.deepEqual(collected.r2Keys.sort(), [
    'users/uid-1/a.png',
    'users/uid-1/bg.png',
    'users/uid-1/entry-avatar.png',
    'users/uid-1/img.jpg',
    'users/uid-1/thumb.png',
  ]);
  assert.deepEqual(collected.foreignR2Keys.sort(), [
    'users/other-uid/b.png',
    'users/other-uid/foreign-video.mp4',
  ]);
  assert.deepEqual(collected.localKeys.sort(), [
    'local-media:bg-video-1',
    'local-media:entry-voice',
    'local-media:voice-1',
  ]);
});

test('collectWorkspaceMediaKeys collects backgroundVideo even when messages array is empty', () => {
  const emptyMsgState = makeChatState({
    backgroundVideo: 'users/uid-2/wallpaper.mp4',
  });

  const collected = collectWorkspaceMediaKeys([emptyMsgState], 'uid-2');
  assert.deepEqual(collected.r2Keys, ['users/uid-2/wallpaper.mp4']);
});

test('replaceChatStateMediaKeys immutably migrates local-media keys across messages, background, and chat list', () => {
  const original = makeChatState(
    {
      backgroundVideo: 'local-media:bg-1',
      chatListEntries: [
        {
          id: 'entry-1',
          name: 'Sam',
          avatar: 'S',
          preview: 'Hi',
          isGroup: false,
          lastMessageTime: '09:00',
          unreadCount: 0,
          messages: [
            {
              id: 'em-1',
              sender: 'A',
              text: '',
              audioUrl: 'local-media:entry-v1',
              timestamp: '09:00',
              isRead: true,
              delayMs: 1000,
            },
          ],
        },
      ],
    },
    [
      {
        id: 'm1',
        sender: 'A',
        text: '',
        audioUrl: 'local-media:v1',
        timestamp: '09:01',
        isRead: true,
        delayMs: 1000,
      },
      {
        id: 'm2',
        sender: 'B',
        text: 'Hello',
        timestamp: '09:02',
        isRead: true,
        delayMs: 1000,
      },
    ],
  );

  const replacements = new Map<string, string>([
    ['local-media:bg-1', 'users/uid-1/bg-1.mp4'],
    ['local-media:v1', 'users/uid-1/v1.webm'],
    ['local-media:entry-v1', 'users/uid-1/entry-v1.webm'],
  ]);

  const result = replaceChatStateMediaKeys(original, replacements);
  assert.equal(result.changed, true);
  assert.equal(result.state.config.backgroundVideo, 'users/uid-1/bg-1.mp4');
  assert.equal(result.state.messages[0].audioUrl, 'users/uid-1/v1.webm');
  assert.equal(result.state.config.chatListEntries?.[0].messages?.[0].audioUrl, 'users/uid-1/entry-v1.webm');
  assert.equal(original.config.backgroundVideo, 'local-media:bg-1');
  assert.equal(original.messages[0].audioUrl, 'local-media:v1');
});

test('resolveMediaBatch isolates failures so one broken asset never blocks other assets', async () => {
  const keys = ['users/u1/good-image.png', 'users/u1/missing.png', 'users/u1/good-voice.webm', 'users/u1/null-item.png'];

  const { resolved, failed } = await resolveMediaBatch(
    keys,
    async key => {
      if (key.includes('missing')) throw new Error('Asset not found');
      if (key.includes('null-item')) return null;
      return `https://signed.example/${key}`;
    },
    'Unavailable',
  );

  assert.deepEqual(resolved, {
    'users/u1/good-image.png': 'https://signed.example/users/u1/good-image.png',
    'users/u1/good-voice.webm': 'https://signed.example/users/u1/good-voice.webm',
  });
  assert.deepEqual(failed, {
    'users/u1/missing.png': 'Asset not found',
    'users/u1/null-item.png': 'Unavailable',
  });
});

test('normalizeR2MimeType handles browser aliases, codec params, and filename extension fallbacks', () => {
  assert.equal(normalizeR2MimeType({ name: 'voice.m4a', type: 'audio/x-m4a' }), 'audio/mp4');
  assert.equal(normalizeR2MimeType({ name: 'clip.mp3', type: 'audio/mp3' }), 'audio/mpeg');
  assert.equal(normalizeR2MimeType({ name: 'note.webm', type: 'audio/webm;codecs=opus' }), 'audio/webm');
  assert.equal(normalizeR2MimeType({ name: 'note.aac', type: 'audio/x-aac' }), 'audio/aac');
  assert.equal(normalizeR2MimeType({ name: 'photo.jpg', type: 'image/jpg' }), 'image/jpeg');
  assert.equal(normalizeR2MimeType({ name: 'fallback.m4a', type: '' }), 'audio/mp4');
  assert.equal(normalizeR2MimeType({ name: 'fallback.ogv', type: '' }), 'video/ogg');
  assert.equal(
    normalizeR2MimeType({ name: 'recording.webm', type: '' }, 'audio/webm;codecs=opus'),
    'audio/webm',
  );
});
