import { MotionProjectSchema, type MotionProject } from './motionTypes';
import {
  createGeographicExplainerTemplate,
  createPaperCutoutDocumentaryTemplate,
} from './motionTemplates';
import { createPremiumHeadphoneRealismProject } from './motionRealismDemoStories';
import { createLastBroadcastMotionProject, isLastBroadcastProject } from './lastBroadcastProduction';

export const MOTION_LOCAL_STORAGE_KEY = 'conversation-studio:motion-projects:v1';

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
      if (checked.success) valid.push(checked.data as unknown as MotionProject);
    }
    return valid.sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt));
  } catch {
    return [];
  }
}

export function loadLocalMotionProjects(uid?: string): MotionProject[] {
  if (typeof window === 'undefined') return [];
  const key = uid ? accountMotionProjectsKey(uid) : MOTION_LOCAL_STORAGE_KEY;
  const stored = parseMotionProjects(window.localStorage.getItem(key));
  if (stored.length > 0) {
    // Ensure the flagship 12-shot production is present for existing as well as new users.
    // Preserve an existing project exactly; never overwrite the user's edits on app startup.
    if (stored.some(isLastBroadcastProject)) return stored;
    const withLastBroadcast = [...stored, createLastBroadcastMotionProject()];
    saveLocalMotionProjects(withLastBroadcast, uid);
    return withLastBroadcast;
  }
  // Seed curated showcase productions on first visit, including the complete 12-shot
  // Last Broadcast project. Project setup is local and does not invoke AI or queue renders.
  const defaults = [
    createLastBroadcastMotionProject(),
    createPremiumHeadphoneRealismProject({ aspectRatio: '16:9' }),
    createGeographicExplainerTemplate(),
    createPaperCutoutDocumentaryTemplate(),
  ];
  saveLocalMotionProjects(defaults, uid);
  return defaults;
}

export function saveLocalMotionProjects(projects: MotionProject[], uid?: string): void {
  if (typeof window === 'undefined') return;
  const key = uid ? accountMotionProjectsKey(uid) : MOTION_LOCAL_STORAGE_KEY;
  try {
    window.localStorage.setItem(key, JSON.stringify(projects));
  } catch {
    // Strip optional thumbnails if storage quota is tight
    const compact = projects.map(p => ({ ...p, thumbnailDataUrl: undefined }));
    try {
      window.localStorage.setItem(key, JSON.stringify(compact));
    } catch {
      // Ignore quota failure; cloud sync remains active if signed in
    }
  }
}

export function mergeMotionProjects(local: MotionProject[], cloud: MotionProject[]): MotionProject[] {
  const byId = new Map<string, MotionProject>();
  for (const project of [...local, ...cloud]) {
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
