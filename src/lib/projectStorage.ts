import type { ChatState } from '../types';
import { ProjectRecordSchema } from './projectSchema';

export type ProjectRecord = {
  id: string;
  title: string;
  state: ChatState;
  updatedAt: string;
};

export const LOCAL_PROJECTS_KEY = 'conversation-studio.projects.local.v2';
export const LEGACY_PROJECTS_KEY = 'conversation-studio.projects.v1';
export const accountProjectsKey = (uid: string) => 'conversation-studio.projects.user.' + uid + '.v2';

export function parseProjectRecords(raw: string | null): { records: ProjectRecord[]; skipped: boolean } {
  if (!raw) return { records: [], skipped: false };
  try {
    const value: unknown = JSON.parse(raw);
    if (!Array.isArray(value)) return { records: [], skipped: true };
    const records = value.flatMap(record => {
      const parsed = ProjectRecordSchema.safeParse(record);
      return parsed.success ? [parsed.data as ProjectRecord] : [];
    });
    return { records, skipped: records.length < value.length };
  } catch {
    return { records: [], skipped: true };
  }
}

export function mergeProjectRecords(
  localRecords: readonly ProjectRecord[],
  accountRecords: readonly ProjectRecord[],
): ProjectRecord[] {
  const merged = new Map(localRecords.map(project => [project.id, project]));
  for (const accountProject of accountRecords) {
    const localProject = merged.get(accountProject.id);
    if (!localProject || Date.parse(accountProject.updatedAt) >= Date.parse(localProject.updatedAt)) {
      merged.set(accountProject.id, accountProject);
    }
  }
  return [...merged.values()].sort((left, right) => Date.parse(right.updatedAt) - Date.parse(left.updatedAt));
}
