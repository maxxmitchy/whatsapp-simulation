export type PersistedExportAssetSource = {
  key: string;
  raw: string | null;
};

export type LocalExportAssetReferenceCollection = {
  assetIds: string[];
  safeToPrune: boolean;
};

const PROJECT_STORAGE_KEYS = new Set([
  'conversation-studio.projects.local.v2',
  'conversation-studio.projects.v1',
  'conversation-studio.browser-projects.v1',
]);
const ACCOUNT_PROJECT_STORAGE_PREFIX = 'conversation-studio.projects.user.';

function collectAssetReferences(value: unknown, ids: Set<string>): void {
  if (!value || typeof value !== 'object') return;
  if (Array.isArray(value)) {
    value.forEach(item => collectAssetReferences(item, ids));
    return;
  }

  const record = value as Record<string, unknown>;
  const storage = record.storage;
  if (storage && typeof storage === 'object' && !Array.isArray(storage)) {
    const assetStorage = storage as Record<string, unknown>;
    if (assetStorage.type === 'local' && typeof assetStorage.assetId === 'string') {
      ids.add(assetStorage.assetId);
    }
    if (assetStorage.type === 'cloud' && typeof assetStorage.localAssetId === 'string') {
      ids.add(assetStorage.localAssetId);
    }
  }

  Object.values(record).forEach(item => collectAssetReferences(item, ids));
}

export function collectLocalExportAssetReferences(
  sources: readonly PersistedExportAssetSource[],
): LocalExportAssetReferenceCollection {
  const ids = new Set<string>();
  let safeToPrune = true;

  for (const source of sources) {
    if (!PROJECT_STORAGE_KEYS.has(source.key) && !source.key.startsWith(ACCOUNT_PROJECT_STORAGE_PREFIX)) continue;
    if (source.raw === null) continue;
    try {
      const parsed: unknown = JSON.parse(source.raw);
      if (!Array.isArray(parsed)) {
        safeToPrune = false;
        continue;
      }
      collectAssetReferences(parsed, ids);
    } catch {
      // Never garbage-collect media when any relevant saved project is unreadable.
      safeToPrune = false;
    }
  }

  return { assetIds: [...ids], safeToPrune };
}

export function collectLocalExportAssetSources(storage: Pick<Storage, 'length' | 'key' | 'getItem'>): PersistedExportAssetSource[] {
  const sources: PersistedExportAssetSource[] = [];
  for (let index = 0; index < storage.length; index += 1) {
    const key = storage.key(index);
    if (!key || (!PROJECT_STORAGE_KEYS.has(key) && !key.startsWith(ACCOUNT_PROJECT_STORAGE_PREFIX))) continue;
    sources.push({ key, raw: storage.getItem(key) });
  }
  return sources;
}
