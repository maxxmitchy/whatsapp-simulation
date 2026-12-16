export type ActivePlatformId = 'whatsapp' | 'chrome' | 'gmail';
export type PlannedPlatformId = 'facebook' | 'snapchat' | 'tiktok' | 'instagram';
export type PlatformId = ActivePlatformId | PlannedPlatformId;

export type PlatformCategory = 'messaging' | 'browser' | 'social';
export type PlatformStatus = 'active' | 'planned';

export interface PlatformCapabilityFlags {
  pngExport: boolean;
  gifExport: boolean;
  webmExport: boolean;
  mp4Export: boolean;
  voiceNotes: boolean;
  audioTrack: boolean;
  sceneTimeline: boolean;
  multiDevice: boolean;
  backgroundVideo: boolean;
  advertComposition: boolean;
  cloudSync: boolean;
  dedicatedChromiumWorker: boolean;
}

export interface PlatformStudioDescriptor<TProject = unknown> {
  id: PlatformId;
  name: string;
  shortName: string;
  category: PlatformCategory;
  status: PlatformStatus;
  description: string;
  workspaceRouteView: 'editor' | 'browser-editor' | 'gmail-editor' | null;
  localStorageKey: string | null;
  firestoreCollection: string | null;
  defaultTargetFps: number;
  capabilities: PlatformCapabilityFlags;
  supportedSceneTypes: readonly string[];
  createStarterProject?: (id: string) => TProject;
  isUntouchedStarter?: (project: TProject) => boolean;
  getDuplicateFingerprint?: (project: TProject) => string;
}
