import { DEFAULT_MOBILE_PREVIEW_SIZE } from '../lib/deviceProfiles';
import { DEFAULT_EXPORT_PROJECT_SETTINGS } from '../lib/exportProjectDefaults';
import { LOCAL_PROJECTS_KEY, type ProjectRecord } from '../lib/projectStorage';
import type { ChatState } from '../types';
import type { PlatformStudioDescriptor } from './types';

export const WHATSAPP_DEFAULT_TITLE = 'The London offer';

export const WHATSAPP_DEMO_STATE: ChatState = {
  config: {
    personA: { name: 'Alex Morgan', avatar: 'A', avatarColor: '#d8e9dc', voiceName: 'Zephyr' },
    personB: { name: 'Jamie Lee', avatar: 'J', avatarColor: '#e8e0f7', voiceName: 'Kore' },
    background: '#edf2ed',
    platform: 'whatsapp',
    previewSize: DEFAULT_MOBILE_PREVIEW_SIZE,
    wpm: 180,
    speedMultiplier: 1,
    soundEnabled: true,
    ttsEnabled: false,
    bubbleOpacity: 0.9,
    isBackgroundVideoActive: false,
  },
  messages: [
    { id: 'demo-1', sender: 'B', text: 'Are we still on for today?', timestamp: '09:41', isRead: true, delayMs: 4200 },
    { id: 'demo-2', sender: 'A', text: "Wouldn't miss it.", timestamp: '09:42', isRead: true, delayMs: 3600 },
    { id: 'demo-3', sender: 'B', text: 'I have something to tell you...', timestamp: '09:42', isRead: true, delayMs: 5100 },
    { id: 'demo-4', sender: 'A', text: "Now I'm curious 👀", timestamp: '09:43', isRead: true, delayMs: 3000 },
    { id: 'demo-5', sender: 'B', text: 'I got the job. The one in London.', timestamp: '09:44', isRead: true, delayMs: 6200 },
  ],
};

export function createWhatsAppStarterProject(id: string, now = new Date()): ProjectRecord {
  const iso = now.toISOString();
  return {
    id,
    title: WHATSAPP_DEFAULT_TITLE,
    state: structuredClone(WHATSAPP_DEMO_STATE),
    exportSettings: DEFAULT_EXPORT_PROJECT_SETTINGS,
    createdAt: iso,
    updatedAt: iso,
    revision: 0,
    origin: 'starter',
  };
}

export function isUntouchedWhatsAppStarter(project: ProjectRecord): boolean {
  if (project.origin === 'starter' && (project.revision ?? 0) === 0) return true;
  if (project.origin && project.origin !== 'starter') return false;
  if (project.title !== WHATSAPP_DEFAULT_TITLE) return false;
  if (project.state.messages.length !== WHATSAPP_DEMO_STATE.messages.length) return false;
  if (project.state.config.personA.name !== WHATSAPP_DEMO_STATE.config.personA.name) return false;
  if (project.state.config.personB.name !== WHATSAPP_DEMO_STATE.config.personB.name) return false;
  return project.state.messages.every((message, index) => message.text === WHATSAPP_DEMO_STATE.messages[index]?.text);
}

export function getWhatsAppDuplicateFingerprint(project: ProjectRecord): string {
  const messagesKey = project.state.messages.map(m => `${m.sender}:${m.text}:${m.timestamp}`).join('|');
  return `whatsapp::${project.title.trim()}::${project.state.config.personA.name}::${project.state.config.personB.name}::${messagesKey}`;
}

export const whatsappPlatformDescriptor: PlatformStudioDescriptor<ProjectRecord> = {
  id: 'whatsapp',
  name: 'WhatsApp Simulation Studio',
  shortName: 'WhatsApp',
  category: 'messaging',
  status: 'active',
  description: 'Interactive messaging conversations with typing cues, voice notes, reactions, calls, and background video.',
  workspaceRouteView: 'editor',
  localStorageKey: LOCAL_PROJECTS_KEY,
  firestoreCollection: 'projects',
  defaultTargetFps: 30,
  capabilities: {
    pngExport: true,
    gifExport: true,
    webmExport: true,
    mp4Export: true,
    voiceNotes: true,
    audioTrack: true,
    sceneTimeline: true,
    multiDevice: false,
    backgroundVideo: true,
    advertComposition: true,
    cloudSync: true,
    dedicatedChromiumWorker: false,
  },
  supportedSceneTypes: ['chat', 'home', 'status', 'calls', 'call-overlay'],
  createStarterProject: createWhatsAppStarterProject,
  isUntouchedStarter: isUntouchedWhatsAppStarter,
  getDuplicateFingerprint: getWhatsAppDuplicateFingerprint,
};
