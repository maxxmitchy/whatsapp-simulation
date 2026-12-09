import type { ExportProjectSettings } from './exportProjectSettings';
import type { ChatState } from '../types';
import { compareProjectFreshness, type ProjectOrigin } from './projectLifecycle';

export type ProjectRecord = {
  id: string;
  title: string;
  state: ChatState;
  exportSettings: ExportProjectSettings;
  updatedAt: string;
  createdAt?: string;
  revision?: number;
  origin?: ProjectOrigin;
};

export const LOCAL_PROJECTS_KEY = 'conversation-studio.projects.local.v2';
export const LEGACY_PROJECTS_KEY = 'conversation-studio.projects.v1';
export const accountProjectsKey = (uid: string) => 'conversation-studio.projects.user.' + uid + '.v2';

function timestampValue(project: ProjectRecord): number {
  const value = Date.parse(project.updatedAt);
  return Number.isFinite(value) ? value : 0;
}

function deduplicateProjects(records: readonly ProjectRecord[]): ProjectRecord[] {
  const byId = new Map<string, ProjectRecord>();
  for (const project of records) {
    const current = byId.get(project.id);
    if (!current || compareProjectFreshness(project, current) >= 0) {
      byId.set(project.id, project);
    }
  }
  return [...byId.values()];
}

export async function parseProjectRecords(raw: string | null): Promise<{ records: ProjectRecord[]; skipped: boolean }> {
  if (!raw) return { records: [], skipped: false };
  try {
    const value: unknown = JSON.parse(raw);
    if (!Array.isArray(value)) return { records: [], skipped: true };
    const { ProjectRecordSchema } = await import('./projectSchema');
    const valid = value.flatMap(record => {
      const parsed = ProjectRecordSchema.safeParse(record);
      return parsed.success ? [parsed.data as ProjectRecord] : [];
    });
    const records = deduplicateProjects(valid);
    return { records, skipped: records.length < value.length };
  } catch {
    return { records: [], skipped: true };
  }
}

export function mergeProjectRecords(
  localRecords: readonly ProjectRecord[],
  accountRecords: readonly ProjectRecord[],
): ProjectRecord[] {
  const merged = new Map(deduplicateProjects(localRecords).map(project => [project.id, project]));
  for (const accountProject of deduplicateProjects(accountRecords)) {
    const localProject = merged.get(accountProject.id);
    if (!localProject || timestampValue(accountProject) >= timestampValue(localProject)) {
      merged.set(accountProject.id, accountProject);
    }
  }
  return [...merged.values()].sort((left, right) => timestampValue(right) - timestampValue(left));
}
