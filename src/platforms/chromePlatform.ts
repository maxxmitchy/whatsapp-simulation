import {
  BROWSER_PROJECTS_KEY,
  createDefaultBrowserProject,
  isUntouchedDefaultBrowserProject,
  type BrowserProject,
} from '../lib/browserProject';
import type { PlatformStudioDescriptor } from './types';

export function getChromeDuplicateFingerprint(project: BrowserProject): string {
  const scenesKey = project.scenes.map(scene => `${scene.type}:${scene.title}:${scene.durationMs}`).join('|');
  return `chrome::${project.title.trim()}::${project.config.device}::${scenesKey}`;
}

export const chromePlatformDescriptor: PlatformStudioDescriptor<BrowserProject> = {
  id: 'chrome',
  name: 'Google Chrome & Search Studio',
  shortName: 'Google Chrome',
  category: 'browser',
  status: 'active',
  description: 'Multi-scene Chrome mobile and desktop browser simulations including New Tab, live autocomplete, SERP, images, and websites.',
  workspaceRouteView: 'browser-editor',
  localStorageKey: BROWSER_PROJECTS_KEY,
  firestoreCollection: 'browserProjects',
  defaultTargetFps: 15,
  capabilities: {
    pngExport: true,
    gifExport: false,
    webmExport: true,
    mp4Export: true,
    voiceNotes: false,
    audioTrack: false,
    sceneTimeline: true,
    multiDevice: true,
    backgroundVideo: false,
    advertComposition: true,
    cloudSync: true,
    dedicatedChromiumWorker: true,
  },
  supportedSceneTypes: [
    'new-tab',
    'search-entry',
    'live-search-autocomplete',
    'search-results',
    'image-search',
    'image-preview',
    'website',
    'chrome-menu',
    'tab-overview',
    'incognito',
  ],
  createStarterProject: id => createDefaultBrowserProject(id, new Date(), 'starter'),
  isUntouchedStarter: isUntouchedDefaultBrowserProject,
  getDuplicateFingerprint: getChromeDuplicateFingerprint,
};
