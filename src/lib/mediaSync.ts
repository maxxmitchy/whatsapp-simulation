import type { ChatState, Message } from '../types';
import { isLocalMediaKey } from './localMediaStore';
import { isAbortError } from '../services/r2Service';

export interface CollectedMediaKeys {
  r2Keys: string[];
  foreignR2Keys: string[];
  localKeys: string[];
}

export interface PrioritizedMediaKeys {
  activeR2Keys: string[];
  backgroundR2Keys: string[];
  activeLocalKeys: string[];
  backgroundLocalKeys: string[];
  foreignR2Keys: string[];
}

export type LocalMediaMigrationStatus =
  | 'pending'
  | 'uploading'
  | 'uploaded'
  | 'failed'
  | 'missing-local'
  | 'synced';

export interface LocalMediaMigrationEntry {
  status: LocalMediaMigrationStatus;
  error?: string;
  objectKey?: string;
}

export type WorkspaceCloudSyncSummaryStatus =
  | 'local'
  | 'connecting'
  | 'saving'
  | 'syncing-media'
  | 'media-failed'
  | 'media-missing'
  | 'registry-degraded'
  | 'error'
  | 'synced';

export interface WorkspaceCloudSyncSummary {
  status: WorkspaceCloudSyncSummaryStatus;
  label: string;
  detail: string;
  pendingLocalCount: number;
  failedLocalCount: number;
  missingLocalCount: number;
  canRetryMedia: boolean;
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

export function collectPrioritizedMediaKeys(
  activeState: ChatState | null | undefined,
  otherStates: readonly ChatState[],
  ownerUid?: string | null,
): PrioritizedMediaKeys {
  const active = activeState
    ? collectChatStateMediaKeys(activeState, ownerUid)
    : { r2Keys: [], foreignR2Keys: [], localKeys: [] };
  const activeR2Set = new Set(active.r2Keys);
  const activeLocalSet = new Set(active.localKeys);
  const foreignR2Set = new Set(active.foreignR2Keys);
  const backgroundR2Set = new Set<string>();
  const backgroundLocalSet = new Set<string>();

  for (const state of otherStates) {
    const found = collectChatStateMediaKeys(state, ownerUid);
    found.r2Keys.forEach(key => {
      if (!activeR2Set.has(key)) backgroundR2Set.add(key);
    });
    found.localKeys.forEach(key => {
      if (!activeLocalSet.has(key)) backgroundLocalSet.add(key);
    });
    found.foreignR2Keys.forEach(key => foreignR2Set.add(key));
  }

  return {
    activeR2Keys: active.r2Keys,
    backgroundR2Keys: [...backgroundR2Set],
    activeLocalKeys: active.localKeys,
    backgroundLocalKeys: [...backgroundLocalSet],
    foreignR2Keys: [...foreignR2Set],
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
  const nextPersonAAvatar = state.config.personA.avatar ? replacements.get(state.config.personA.avatar) : undefined;
  const nextPersonBAvatar = state.config.personB.avatar ? replacements.get(state.config.personB.avatar) : undefined;
  if (nextBgVideo || nextBgImage || nextPersonAAvatar || nextPersonBAvatar) changed = true;

  let groupMembersChanged = false;
  const nextGroupMembers = state.config.groupMembers?.map(member => {
    const nextAvatar = member.avatar ? replacements.get(member.avatar) : undefined;
    if (!nextAvatar) return member;
    groupMembersChanged = true;
    return { ...member, avatar: nextAvatar };
  });
  if (groupMembersChanged) changed = true;

  let entriesChanged = false;
  const nextEntries = state.config.chatListEntries?.map(entry => {
    const nextEntryAvatar = entry.avatar ? replacements.get(entry.avatar) : undefined;
    const entryRes = entry.messages?.length
      ? replaceMessageMediaKeys(entry.messages, replacements)
      : { messages: entry.messages, changed: false };
    if (!nextEntryAvatar && !entryRes.changed) return entry;
    entriesChanged = true;
    return {
      ...entry,
      ...(nextEntryAvatar ? { avatar: nextEntryAvatar } : {}),
      ...(entryRes.changed ? { messages: entryRes.messages } : {}),
    };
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
        ...(nextPersonAAvatar ? { personA: { ...state.config.personA, avatar: nextPersonAAvatar } } : {}),
        ...(nextPersonBAvatar ? { personB: { ...state.config.personB, avatar: nextPersonBAvatar } } : {}),
        ...(groupMembersChanged && nextGroupMembers ? { groupMembers: nextGroupMembers } : {}),
        ...(entriesChanged && nextEntries ? { chatListEntries: nextEntries } : {}),
      },
      messages: messageResult.messages,
    },
  };
}

export interface ProgressiveResolutionOptions {
  missingReason?: string;
  timeoutMs?: number;
  concurrency?: number;
  signal?: AbortSignal;
  onResolved?: (key: string, url: string) => void;
  onFailed?: (key: string, reason: string) => void;
}

/**
 * Resolve every media key independently and progressively: each key delivers
 * its result immediately via callbacks as soon as it settles, with its own
 * timeout and cancellation so one slow or hanging asset never blocks others.
 */
export async function resolveMediaProgressively(
  keys: readonly string[],
  resolver: (key: string, signal: AbortSignal) => Promise<string | null>,
  options: ProgressiveResolutionOptions = {},
): Promise<{ resolved: Record<string, string>; failed: Record<string, string> }> {
  const {
    missingReason = 'Media file could not be loaded.',
    timeoutMs = 15_000,
    concurrency = 6,
    signal: parentSignal,
    onResolved,
    onFailed,
  } = options;

  const resolved: Record<string, string> = {};
  const failed: Record<string, string> = {};
  if (!keys.length || parentSignal?.aborted) {
    return { resolved, failed };
  }

  let cursor = 0;
  const workerCount = Math.min(Math.max(1, concurrency), keys.length);

  const runWorker = async () => {
    while (cursor < keys.length && !parentSignal?.aborted) {
      const key = keys[cursor++];
      const controller = new AbortController();
      let timedOut = false;

      const onParentAbort = () => controller.abort(parentSignal?.reason);
      if (parentSignal) {
        if (parentSignal.aborted) {
          controller.abort(parentSignal.reason);
        } else {
          parentSignal.addEventListener('abort', onParentAbort, { once: true });
        }
      }

      const timer = timeoutMs > 0
        ? setTimeout(() => {
          timedOut = true;
          controller.abort(new Error('Media request timed out.'));
        }, timeoutMs)
        : null;

      try {
        const url = await resolver(key, controller.signal);
        if (parentSignal?.aborted) return;
        if (url) {
          resolved[key] = url;
          onResolved?.(key, url);
        } else {
          failed[key] = missingReason;
          onFailed?.(key, missingReason);
        }
      } catch (error) {
        if (parentSignal?.aborted) return;
        if (timedOut) {
          const reason = 'Media request timed out. Tap Retry to try again.';
          failed[key] = reason;
          onFailed?.(key, reason);
        } else if (!isAbortError(error)) {
          const reason = error instanceof Error && error.message
            ? error.message
            : missingReason;
          failed[key] = reason;
          onFailed?.(key, reason);
        }
      } finally {
        if (timer !== null) clearTimeout(timer);
        if (parentSignal) parentSignal.removeEventListener('abort', onParentAbort);
      }
    }
  };

  await Promise.all(Array.from({ length: workerCount }, () => runWorker()));
  return { resolved, failed };
}

/**
 * Backward-compatible batch wrapper around progressive media resolution.
 */
export async function resolveMediaBatch(
  keys: readonly string[],
  resolver: (key: string) => Promise<string | null>,
  missingReason = 'Media file could not be loaded.',
): Promise<{ resolved: Record<string, string>; failed: Record<string, string> }> {
  return resolveMediaProgressively(keys, key => resolver(key), {
    missingReason,
    timeoutMs: 0,
    concurrency: Math.max(1, keys.length),
  });
}

export function summarizeWorkspaceCloudSync(params: {
  signedIn: boolean;
  cloudReady: boolean;
  syncState: 'local' | 'saving' | 'saved' | 'error';
  localMediaKeys: readonly string[];
  migrationStates: Readonly<Record<string, LocalMediaMigrationEntry>>;
  registryDegradedReason?: string | null;
}): WorkspaceCloudSyncSummary {
  const { signedIn, cloudReady, syncState, localMediaKeys, migrationStates, registryDegradedReason } = params;

  let pendingLocalCount = 0;
  let failedLocalCount = 0;
  let missingLocalCount = 0;

  for (const key of localMediaKeys) {
    const state = migrationStates[key]?.status ?? 'pending';
    if (state === 'failed') failedLocalCount += 1;
    else if (state === 'missing-local') missingLocalCount += 1;
    else if (state !== 'synced') pendingLocalCount += 1;
  }

  if (!signedIn) {
    return {
      status: 'local',
      label: 'Saved locally',
      detail: 'Sign in to back up projects and media across devices.',
      pendingLocalCount,
      failedLocalCount,
      missingLocalCount,
      canRetryMedia: false,
    };
  }

  if (syncState === 'error') {
    return {
      status: 'error',
      label: 'Sync issue',
      detail: 'Cloud project sync needs attention. Your local copy is retained.',
      pendingLocalCount,
      failedLocalCount,
      missingLocalCount,
      canRetryMedia: failedLocalCount > 0,
    };
  }

  if (!cloudReady) {
    return {
      status: 'connecting',
      label: 'Connecting…',
      detail: 'Checking your saved cloud projects…',
      pendingLocalCount,
      failedLocalCount,
      missingLocalCount,
      canRetryMedia: false,
    };
  }

  if (pendingLocalCount > 0) {
    return {
      status: 'syncing-media',
      label: 'Syncing media…',
      detail: `Uploading ${pendingLocalCount} local media file${pendingLocalCount === 1 ? '' : 's'} to cloud storage…`,
      pendingLocalCount,
      failedLocalCount,
      missingLocalCount,
      canRetryMedia: false,
    };
  }

  if (failedLocalCount > 0) {
    return {
      status: 'media-failed',
      label: 'Media sync incomplete',
      detail: `${failedLocalCount} local media file${failedLocalCount === 1 ? '' : 's'} could not be uploaded to R2 yet. Your project text is saved; retry media sync to back up across devices.`,
      pendingLocalCount,
      failedLocalCount,
      missingLocalCount,
      canRetryMedia: true,
    };
  }

  if (missingLocalCount > 0) {
    return {
      status: 'media-missing',
      label: 'Local media missing',
      detail: `${missingLocalCount} media file${missingLocalCount === 1 ? '' : 's'} exist only on another browser or device. Re-upload to restore cloud backup.`,
      pendingLocalCount,
      failedLocalCount,
      missingLocalCount,
      canRetryMedia: false,
    };
  }

  if (syncState === 'saving') {
    return {
      status: 'saving',
      label: 'Syncing…',
      detail: 'Saving project changes to Firebase…',
      pendingLocalCount,
      failedLocalCount,
      missingLocalCount,
      canRetryMedia: false,
    };
  }

  if (registryDegradedReason) {
    return {
      status: 'registry-degraded',
      label: 'Cloud saved · Registry degraded',
      detail: registryDegradedReason,
      pendingLocalCount,
      failedLocalCount,
      missingLocalCount,
      canRetryMedia: false,
    };
  }

  return {
    status: 'synced',
    label: 'Cloud synced',
    detail: 'Your projects and cloud media are up to date.',
    pendingLocalCount,
    failedLocalCount,
    missingLocalCount,
    canRetryMedia: false,
  };
}
