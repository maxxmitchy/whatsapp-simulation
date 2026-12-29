import { MotionProjectSchema, type MotionProject } from './motionTypes';
import {
  createGeographicExplainerTemplate,
  createPaperCutoutDocumentaryTemplate,
} from './motionTemplates';
import { createPremiumHeadphoneRealismProject } from './motionRealismDemoStories';
import {
  createLastBroadcastMotionProject,
  ensureLastBroadcastProjectIntegrity,
  isLastBroadcastProject,
  LAST_BROADCAST_PROJECT_ID,
} from './lastBroadcastProduction';

import { safeGetLocalStorage, safeSetLocalStorage } from '../safeStorage';

export const MOTION_LOCAL_STORAGE_KEY = 'conversation-studio:motion-projects:v1';
const LAST_BROADCAST_IDB_DB = 'conversation-studio-motion';
const LAST_BROADCAST_IDB_STORE = 'featured-projects';
const LAST_BROADCAST_IDB_KEY = LAST_BROADCAST_PROJECT_ID;

function openMotionProjectDatabase(): Promise<IDBDatabase | null> {
  try {
    if (typeof indexedDB === 'undefined') return Promise.resolve(null);
    return new Promise(resolve => {
      try {
        const request = indexedDB.open(LAST_BROADCAST_IDB_DB, 1);
        request.onupgradeneeded = () => {
          const db = request.result;
          if (!db.objectStoreNames.contains(LAST_BROADCAST_IDB_STORE)) db.createObjectStore(LAST_BROADCAST_IDB_STORE);
        };
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => resolve(null);
        request.onblocked = () => resolve(null);
      } catch {
        resolve(null);
      }
    });
  } catch {
    return Promise.resolve(null);
  }
}

export async function loadFeaturedMotionProjects(): Promise<MotionProject[]> {
  const db = await openMotionProjectDatabase();
  if (!db) return [];
  return new Promise(resolve => {
    const request = db.transaction(LAST_BROADCAST_IDB_STORE, 'readonly').objectStore(LAST_BROADCAST_IDB_STORE).get(LAST_BROADCAST_IDB_KEY);
    request.onsuccess = () => {
      const checked = MotionProjectSchema.safeParse(request.result);
      db.close();
      if (!checked.success) {
        resolve([]);
        return;
      }
      resolve([ensureLastBroadcastProjectIntegrity(checked.data as unknown as MotionProject)]);
    };
    request.onerror = () => { db.close(); resolve([]); };
  });
}

export async function saveFeaturedMotionProject(project: MotionProject): Promise<boolean> {
  const db = await openMotionProjectDatabase();
  if (!db) return false;
  return new Promise(resolve => {
    const transaction = db.transaction(LAST_BROADCAST_IDB_STORE, 'readwrite');
    transaction.objectStore(LAST_BROADCAST_IDB_STORE).put(project, LAST_BROADCAST_IDB_KEY);
    transaction.oncomplete = () => { db.close(); resolve(true); };
    transaction.onerror = () => { db.close(); resolve(false); };
    transaction.onabort = () => { db.close(); resolve(false); };
  });
}

export function accountMotionProjectsKey(uid: string): string {
  return `conversation-studio:motion-projects:v1:${uid}`;
}

export function parseMotionProjects(raw: string | null): MotionProject[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    const valid: MotionProject[] = [];
    for (const item of parsed) {
      const checked = MotionProjectSchema.safeParse(item);
      if (checked.success) {
        const project = checked.data as unknown as MotionProject;
        valid.push(isLastBroadcastProject(project) ? ensureLastBroadcastProjectIntegrity(project) : project);
      }
    }
    return valid.sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt));
  } catch {
    return [];
  }
}

/**
 * Guarantees that "The Last Broadcast" (12 locked shots, 1920x1080 @ 24fps) is always
 * present in the Motion Studio project list without duplicating or overwriting user edits.
 */
export function ensureLastBroadcastInProjects(projects: MotionProject[]): MotionProject[] {
  const normalized = projects.map(project =>
    isLastBroadcastProject(project) ? ensureLastBroadcastProjectIntegrity(project) : project,
  );
  const existingLastBroadcast = normalized.filter(isLastBroadcastProject);
  if (existingLastBroadcast.length === 1) return normalized;
  if (existingLastBroadcast.length > 1) {
    // Deduplicate while keeping the most recently edited revision.
    const latest = [...existingLastBroadcast].sort(
      (a, b) => (Date.parse(b.updatedAt) || 0) - (Date.parse(a.updatedAt) || 0) || b.revision - a.revision,
    )[0];
    return [latest, ...normalized.filter(p => !isLastBroadcastProject(p))];
  }
  const featured = createLastBroadcastMotionProject();
  void saveFeaturedMotionProject(featured);
  return [featured, ...normalized];
}

export function loadLocalMotionProjects(uid?: string): MotionProject[] {
  if (typeof window === 'undefined') return [createLastBroadcastMotionProject()];
  const key = uid ? accountMotionProjectsKey(uid) : MOTION_LOCAL_STORAGE_KEY;
  const stored = parseMotionProjects(safeGetLocalStorage(key));
  if (stored.some(isLastBroadcastProject)) {
    return ensureLastBroadcastInProjects(stored);
  }
  const featured = createLastBroadcastMotionProject();
  void saveFeaturedMotionProject(featured);
  if (stored.length > 0) return [featured, ...stored];
  const defaults = [
    featured,
    createPremiumHeadphoneRealismProject({ aspectRatio: '16:9' }),
    createGeographicExplainerTemplate(),
    createPaperCutoutDocumentaryTemplate(),
  ];
  saveLocalMotionProjects(defaults, uid);
  return defaults;
}

export function saveLocalMotionProjects(projects: MotionProject[], uid?: string): void {
  const featured = projects.find(isLastBroadcastProject);
  if (featured) {
    // Always persist The Last Broadcast in its dedicated IndexedDB record so localStorage
    // quota pressure from unrelated projects can never cause edits to be dropped.
    void saveFeaturedMotionProject(featured);
  }
  if (typeof window === 'undefined') return;
  const key = uid ? accountMotionProjectsKey(uid) : MOTION_LOCAL_STORAGE_KEY;
  if (!safeSetLocalStorage(key, JSON.stringify(projects))) {
    // Strip optional thumbnails and defer the featured project to IndexedDB if localStorage quota is tight.
    const compact = projects
      .filter(p => !isLastBroadcastProject(p))
      .map(p => ({ ...p, thumbnailDataUrl: undefined }));
    safeSetLocalStorage(key, JSON.stringify(compact));
  }
}

export function mergeMotionProjects(local: MotionProject[], cloud: MotionProject[]): MotionProject[] {
  const byId = new Map<string, MotionProject>();
  for (const rawProject of [...local, ...cloud]) {
    const project = isLastBroadcastProject(rawProject)
      ? ensureLastBroadcastProjectIntegrity(rawProject)
      : rawProject;
    const existing = byId.get(project.id);
    if (!existing) {
      byId.set(project.id, project);
      continue;
    }
    const existingTs = Date.parse(existing.updatedAt) || 0;
    const candidateTs = Date.parse(project.updatedAt) || 0;
    if (candidateTs > existingTs || (candidateTs === existingTs && project.revision > existing.revision)) {
      byId.set(project.id, project);
    }
  }
  return [...byId.values()].sort((a, b) => (Date.parse(b.updatedAt) || 0) - (Date.parse(a.updatedAt) || 0));
}

export function createMotionProjectByPreset(preset: 'aurelia' | 'geo' | 'doc' | 'blank' | 'last-broadcast' = 'aurelia'): MotionProject {
  if (preset === 'last-broadcast') return createLastBroadcastMotionProject();
  if (preset === 'aurelia') return createPremiumHeadphoneRealismProject({ aspectRatio: '16:9' });
  if (preset === 'doc') return createPaperCutoutDocumentaryTemplate();
  if (preset === 'blank') {
    const base = createGeographicExplainerTemplate();
    const now = new Date().toISOString();
    return {
      ...base,
      id: `motion-${crypto.randomUUID().slice(0, 10)}`,
      title: 'Untitled Motion Project',
      createdAt: now,
      updatedAt: now,
      revision: 1,
      scenes: [{ ...base.scenes[0], id: `scene-${crypto.randomUUID().slice(0, 8)}`, name: 'Scene 1', durationMs: 6000, layers: [] }],
    };
  }
  return createGeographicExplainerTemplate();
}

export function duplicateMotionProjectRecord(project: MotionProject): MotionProject {
  const now = new Date().toISOString();
  return {
    ...(JSON.parse(JSON.stringify(project)) as MotionProject),
    id: `motion-${crypto.randomUUID().slice(0, 10)}`,
    title: `${project.title} copy`.slice(0, 120),
    createdAt: now,
    updatedAt: now,
    revision: 1,
  };
}
