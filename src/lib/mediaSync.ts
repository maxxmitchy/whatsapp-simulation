import type { ChatState, Message } from '../types';
import { isLocalMediaKey } from './localMediaStore';

export interface CollectedMediaKeys {
  r2Keys: string[];
  foreignR2Keys: string[];
  localKeys: string[];
}

function classifyRef(
  ref: string | undefined,
  ownerPrefix: string | null,
  r2Set: Set<string>,
  foreignR2Set: Set<string>,
  localSet: Set<string>,
): void {
  if (!ref) return;
  if (ref.startsWith('users/')) {
    if (ownerPrefix && ref.startsWith(ownerPrefix)) {
      r2Set.add(ref);
    } else {
      foreignR2Set.add(ref);
    }
    return;
  }
  if (isLocalMediaKey(ref)) {
    localSet.add(ref);
  }
}

function collectMessageMediaRefs(
  messages: readonly Message[] | undefined,
  ownerPrefix: string | null,
  r2Set: Set<string>,
  foreignR2Set: Set<string>,
  localSet: Set<string>,
): void {
  if (!messages?.length) return;
  for (const message of messages) {
    classifyRef(message.imageUrl, ownerPrefix, r2Set, foreignR2Set, localSet);
    classifyRef(message.videoUrl, ownerPrefix, r2Set, foreignR2Set, localSet);
    classifyRef(message.videoThumbnailUrl, ownerPrefix, r2Set, foreignR2Set, localSet);
    classifyRef(message.audioUrl, ownerPrefix, r2Set, foreignR2Set, localSet);
    classifyRef(message.fileUrl, ownerPrefix, r2Set, foreignR2Set, localSet);
  }
}

export function collectChatStateMediaKeys(
  state: ChatState,
  ownerUid?: string | null,
): CollectedMediaKeys {
  const ownerPrefix = ownerUid ? `users/${ownerUid}/` : null;
  const r2Set = new Set<string>();
  const foreignR2Set = new Set<string>();
  const localSet = new Set<string>();

  classifyRef(state.config.backgroundVideo, ownerPrefix, r2Set, foreignR2Set, localSet);
  classifyRef(state.config.backgroundImage, ownerPrefix, r2Set, foreignR2Set, localSet);
  classifyRef(state.config.personA.avatar, ownerPrefix, r2Set, foreignR2Set, localSet);
  classifyRef(state.config.personB.avatar, ownerPrefix, r2Set, foreignR2Set, localSet);
  for (const member of state.config.groupMembers ?? []) {
    classifyRef(member.avatar, ownerPrefix, r2Set, foreignR2Set, localSet);
  }

  collectMessageMediaRefs(state.messages, ownerPrefix, r2Set, foreignR2Set, localSet);
  for (const entry of state.config.chatListEntries ?? []) {
    classifyRef(entry.avatar, ownerPrefix, r2Set, foreignR2Set, localSet);
    collectMessageMediaRefs(entry.messages, ownerPrefix, r2Set, foreignR2Set, localSet);
  }

  return {
    r2Keys: [...r2Set],
    foreignR2Keys: [...foreignR2Set],
    localKeys: [...localSet],
  };
}

export function collectWorkspaceMediaKeys(
  states: readonly ChatState[],
  ownerUid?: string | null,
): CollectedMediaKeys {
  const r2Set = new Set<string>();
  const foreignR2Set = new Set<string>();
  const localSet = new Set<string>();

  for (const state of states) {
    const found = collectChatStateMediaKeys(state, ownerUid);
    found.r2Keys.forEach(key => r2Set.add(key));
    found.foreignR2Keys.forEach(key => foreignR2Set.add(key));
    found.localKeys.forEach(key => localSet.add(key));
  }

  return {
    r2Keys: [...r2Set],
    foreignR2Keys: [...foreignR2Set],
    localKeys: [...localSet],
  };
}

function replaceMessageMediaKeys(
  messages: readonly Message[],
  replacements: ReadonlyMap<string, string>,
): { messages: Message[]; changed: boolean } {
  let changed = false;
  const next = messages.map(message => {
    const nextImage = message.imageUrl && replacements.get(message.imageUrl);
    const nextVideo = message.videoUrl && replacements.get(message.videoUrl);
    const nextThumb = message.videoThumbnailUrl && replacements.get(message.videoThumbnailUrl);
    const nextAudio = message.audioUrl && replacements.get(message.audioUrl);
    const nextFile = message.fileUrl && replacements.get(message.fileUrl);
    if (!nextImage && !nextVideo && !nextThumb && !nextAudio && !nextFile) return message;
    changed = true;
    return {
      ...message,
      ...(nextImage ? { imageUrl: nextImage } : {}),
      ...(nextVideo ? { videoUrl: nextVideo } : {}),
      ...(nextThumb ? { videoThumbnailUrl: nextThumb } : {}),
      ...(nextAudio ? { audioUrl: nextAudio } : {}),
      ...(nextFile ? { fileUrl: nextFile } : {}),
    };
  });
  return { messages: changed ? next : (messages as Message[]), changed };
}

export function replaceChatStateMediaKeys(
  state: ChatState,
  replacements: ReadonlyMap<string, string>,
): { state: ChatState; changed: boolean } {
  if (!replacements.size) return { state, changed: false };
  let changed = false;

  const messageResult = replaceMessageMediaKeys(state.messages, replacements);
  if (messageResult.changed) changed = true;

  const nextBgVideo = state.config.backgroundVideo ? replacements.get(state.config.backgroundVideo) : undefined;
  const nextBgImage = state.config.backgroundImage ? replacements.get(state.config.backgroundImage) : undefined;
  if (nextBgVideo || nextBgImage) changed = true;

  let entriesChanged = false;
  const nextEntries = state.config.chatListEntries?.map(entry => {
    if (!entry.messages?.length) return entry;
    const entryRes = replaceMessageMediaKeys(entry.messages, replacements);
    if (!entryRes.changed) return entry;
    entriesChanged = true;
    return { ...entry, messages: entryRes.messages };
  });
  if (entriesChanged) changed = true;

  if (!changed) return { state, changed: false };
  return {
    changed: true,
    state: {
      ...state,
      config: {
        ...state.config,
        ...(nextBgVideo ? { backgroundVideo: nextBgVideo } : {}),
        ...(nextBgImage ? { backgroundImage: nextBgImage } : {}),
        ...(entriesChanged && nextEntries ? { chatListEntries: nextEntries } : {}),
      },
      messages: messageResult.messages,
    },
  };
}

/**
 * Resolve every media key independently so one missing or unavailable asset
 * never blocks all other images, voice notes, videos, or PDFs in the workspace.
 */
export async function resolveMediaBatch(
  keys: readonly string[],
  resolver: (key: string) => Promise<string | null>,
  missingReason = 'Media file could not be loaded.',
): Promise<{ resolved: Record<string, string>; failed: Record<string, string> }> {
  const settled = await Promise.allSettled(
    keys.map(async key => {
      const url = await resolver(key);
      return { key, url };
    }),
  );

  const resolved: Record<string, string> = {};
  const failed: Record<string, string> = {};

  settled.forEach((outcome, index) => {
    const key = keys[index];
    if (outcome.status === 'fulfilled') {
      if (outcome.value.url) {
        resolved[key] = outcome.value.url;
      } else {
        failed[key] = missingReason;
      }
    } else {
      const reason = outcome.reason instanceof Error && outcome.reason.message
        ? outcome.reason.message
        : missingReason;
      failed[key] = reason;
    }
  });

  return { resolved, failed };
}
