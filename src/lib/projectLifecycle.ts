export type ProjectOrigin = 'starter' | 'user' | 'imported' | 'duplicated';

export interface LifecycleStampedProject {
  id: string;
  title: string;
  updatedAt: string;
  createdAt?: string;
  revision?: number;
  origin?: ProjectOrigin;
}

export interface ReconcileProjectLibraryInput<T extends LifecycleStampedProject> {
  localProjects: readonly T[];
  cloudProjects: readonly T[];
  isAuthenticated: boolean;
  createStarter: () => T;
  isUntouchedStarter?: (project: T) => boolean;
}

export interface ReconcileProjectLibraryResult<T extends LifecycleStampedProject> {
  projects: T[];
  dirtyToUpload: T[];
  createdStarter: boolean;
  suppressedLocalStarters: string[];
}

export interface DuplicateProjectGroup {
  fingerprint: string;
  title: string;
  canonicalId: string;
  duplicateIds: string[];
}

export function parseIsoTimestamp(value?: string): number {
  if (!value) return 0;
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

export function compareProjectFreshness(
  candidate: LifecycleStampedProject,
  current: LifecycleStampedProject,
): number {
  const candidateRevision = typeof candidate.revision === 'number' && Number.isFinite(candidate.revision)
    ? candidate.revision
    : null;
  const currentRevision = typeof current.revision === 'number' && Number.isFinite(current.revision)
    ? current.revision
    : null;

  if (candidateRevision !== null && currentRevision !== null && candidateRevision !== currentRevision) {
    return candidateRevision - currentRevision;
  }

  return parseIsoTimestamp(candidate.updatedAt) - parseIsoTimestamp(current.updatedAt);
}

export function deduplicateProjectsById<T extends LifecycleStampedProject>(records: readonly T[]): T[] {
  const byId = new Map<string, T>();
  for (const project of records) {
    const existing = byId.get(project.id);
    if (!existing || compareProjectFreshness(project, existing) >= 0) {
      byId.set(project.id, project);
    }
  }
  return [...byId.values()].sort(
    (left, right) => parseIsoTimestamp(right.updatedAt) - parseIsoTimestamp(left.updatedAt),
  );
}

export function touchProjectRevision<T extends LifecycleStampedProject>(
  project: T,
  now: string = new Date().toISOString(),
): T {
  const currentRevision = typeof project.revision === 'number' && Number.isFinite(project.revision)
    ? project.revision
    : 0;
  return {
    ...project,
    createdAt: project.createdAt ?? project.updatedAt ?? now,
    updatedAt: now,
    revision: currentRevision + 1,
    origin: project.origin === 'starter' ? 'user' : (project.origin ?? 'user'),
  };
}

export function isProjectUntouchedStarter<T extends LifecycleStampedProject>(
  project: T,
  customCheck?: (project: T) => boolean,
): boolean {
  if (project.origin === 'starter' && (project.revision ?? 0) === 0) {
    return true;
  }
  if (project.origin && project.origin !== 'starter') {
    return false;
  }
  return customCheck ? customCheck(project) : false;
}

/**
 * Deterministic single-path reconciliation for both WhatsApp and Google Chrome
 * project libraries.
 *
 * Invariants:
 * 1. Hydration resolves in strict order: Auth -> Local -> Cloud -> Reconcile ->
 *    Starter creation ONLY when the resolved library is genuinely empty.
 * 2. Untouched local starter records are NEVER uploaded or merged on top of an
 *    existing cloud library (prevents duplicate default projects on every new
 *    browser/device/incognito sign-in).
 * 3. Opening or hydrating a project never mutates its revision or updatedAt.
 * 4. Same-ID conflicts prefer higher revision, then newer updatedAt, with cloud
 *    winning ties deterministically.
 */
export function reconcileProjectLibrary<T extends LifecycleStampedProject>({
  localProjects,
  cloudProjects,
  isAuthenticated,
  createStarter,
  isUntouchedStarter,
}: ReconcileProjectLibraryInput<T>): ReconcileProjectLibraryResult<T> {
  const dedupedLocal = deduplicateProjectsById(localProjects);
  const dedupedCloud = deduplicateProjectsById(cloudProjects);
  const cloudById = new Map(dedupedCloud.map(project => [project.id, project]));
  const merged = new Map<string, T>();
  const dirtyToUpload: T[] = [];
  const suppressedLocalStarters: string[] = [];

  for (const cloudProject of dedupedCloud) {
    merged.set(cloudProject.id, cloudProject);
  }

  for (const localProject of dedupedLocal) {
    const cloudMatch = cloudById.get(localProject.id);
    if (cloudMatch) {
      // Cloud wins ties (>= 0 keeps cloud); local wins only when strictly newer.
      if (compareProjectFreshness(localProject, cloudMatch) > 0) {
        merged.set(localProject.id, localProject);
        if (isAuthenticated) {
          dirtyToUpload.push(localProject);
        }
      }
      continue;
    }

    const untouchedStarter = isProjectUntouchedStarter(localProject, isUntouchedStarter);
    if (isAuthenticated && dedupedCloud.length > 0 && untouchedStarter) {
      suppressedLocalStarters.push(localProject.id);
      continue;
    }

    merged.set(localProject.id, localProject);
    if (isAuthenticated && !untouchedStarter) {
      dirtyToUpload.push(localProject);
    }
  }

  let createdStarter = false;
  if (merged.size === 0) {
    const now = new Date().toISOString();
    const starter: T = {
      ...createStarter(),
      createdAt: now,
      updatedAt: now,
      revision: 0,
      origin: 'starter',
    };
    merged.set(starter.id, starter);
    createdStarter = true;
  }

  const projects = [...merged.values()].sort(
    (left, right) => parseIsoTimestamp(right.updatedAt) - parseIsoTimestamp(left.updatedAt),
  );

  return {
    projects,
    dirtyToUpload,
    createdStarter,
    suppressedLocalStarters,
  };
}

/**
 * Non-destructive diagnostic helper that identifies probable auto-generated
 * duplicate projects (for example, legacy repeated starter projects) by
 * grouping projects that share an identical content fingerprint.
 * Never mutates or deletes any project.
 */
export function diagnoseProbableDuplicateProjects<T extends LifecycleStampedProject>(
  projects: readonly T[],
  getFingerprint: (project: T) => string,
): DuplicateProjectGroup[] {
  const groups = new Map<string, T[]>();
  for (const project of projects) {
    const fingerprint = getFingerprint(project);
    const list = groups.get(fingerprint) ?? [];
    list.push(project);
    groups.set(fingerprint, list);
  }

  const duplicates: DuplicateProjectGroup[] = [];
  for (const [fingerprint, items] of groups.entries()) {
    if (items.length < 2) continue;
    const sorted = [...items].sort((left, right) => {
      const revDiff = (right.revision ?? 0) - (left.revision ?? 0);
      if (revDiff !== 0) return revDiff;
      return parseIsoTimestamp(right.updatedAt) - parseIsoTimestamp(left.updatedAt);
    });
    duplicates.push({
      fingerprint,
      title: sorted[0].title,
      canonicalId: sorted[0].id,
      duplicateIds: sorted.slice(1).map(item => item.id),
    });
  }
  return duplicates;
}
