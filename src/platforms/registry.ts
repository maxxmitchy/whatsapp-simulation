import { chromePlatformDescriptor } from './chromePlatform';
import { gmailPlatformDescriptor } from './gmailPlatform';
import { whatsappPlatformDescriptor } from './whatsappPlatform';
import type {
  ActivePlatformId,
  PlatformCapabilityFlags,
  PlatformId,
  PlatformStatus,
  PlatformStudioDescriptor,
} from './types';

function createPlannedDescriptor(
  id: Exclude<PlatformId, ActivePlatformId>,
  name: string,
  shortName: string,
  category: 'messaging' | 'social',
  description: string,
  supportedSceneTypes: readonly string[],
): PlatformStudioDescriptor<never> {
  return {
    id,
    name,
    shortName,
    category,
    status: 'planned',
    description,
    workspaceRouteView: null,
    localStorageKey: null,
    firestoreCollection: null,
    defaultTargetFps: 30,
    capabilities: {
      pngExport: false,
      gifExport: false,
      webmExport: false,
      mp4Export: false,
      voiceNotes: false,
      audioTrack: false,
      sceneTimeline: false,
      multiDevice: false,
      backgroundVideo: false,
      advertComposition: false,
      cloudSync: false,
      dedicatedChromiumWorker: false,
    },
    supportedSceneTypes,
  };
}

export const PLATFORM_REGISTRY: Readonly<Record<PlatformId, PlatformStudioDescriptor<any>>> = {
  whatsapp: whatsappPlatformDescriptor,
  chrome: chromePlatformDescriptor,
  gmail: gmailPlatformDescriptor,
  facebook: createPlannedDescriptor(
    'facebook',
    'Facebook Feed & Messenger Studio',
    'Facebook',
    'social',
    'Planned modular studio for Facebook posts, comment threads, and Messenger exchanges.',
    ['feed-post', 'comment-thread', 'messenger-chat', 'profile-header'],
  ),
  snapchat: createPlannedDescriptor(
    'snapchat',
    'Snapchat Chat & Story Studio',
    'Snapchat',
    'messaging',
    'Planned modular studio for ephemeral Snapchat chats, typing indicators, and full-bleed stories.',
    ['snap-chat', 'story-frame', 'friend-list'],
  ),
  tiktok: createPlannedDescriptor(
    'tiktok',
    'TikTok Feed & Comments Studio',
    'TikTok',
    'social',
    'Planned modular studio for vertical short-form video feeds, comment drawers, and creator profiles.',
    ['for-you-feed', 'comment-drawer', 'creator-profile', 'direct-message'],
  ),
  instagram: createPlannedDescriptor(
    'instagram',
    'Instagram DM, Feed & Reels Studio',
    'Instagram',
    'social',
    'Planned modular studio for Instagram DMs, feed posts, stories, and Reels overlays.',
    ['dm-thread', 'feed-post', 'story-viewer', 'reels-overlay'],
  ),
};

export const ALL_PLATFORMS: readonly PlatformStudioDescriptor<any>[] = Object.values(PLATFORM_REGISTRY);

export const ACTIVE_PLATFORMS: readonly PlatformStudioDescriptor<any>[] = ALL_PLATFORMS.filter(
  platform => platform.status === 'active',
);

export const PLANNED_PLATFORMS: readonly PlatformStudioDescriptor<any>[] = ALL_PLATFORMS.filter(
  platform => platform.status === 'planned',
);

export function getPlatformDescriptor(id: PlatformId): PlatformStudioDescriptor<any> {
  return PLATFORM_REGISTRY[id];
}

export function listPlatformsByStatus(status: PlatformStatus): PlatformStudioDescriptor<any>[] {
  return ALL_PLATFORMS.filter(platform => platform.status === status);
}

export function platformSupportsCapability(
  id: PlatformId,
  capability: keyof PlatformCapabilityFlags,
): boolean {
  return Boolean(PLATFORM_REGISTRY[id]?.capabilities[capability]);
}
