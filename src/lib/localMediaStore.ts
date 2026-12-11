const DATABASE_NAME = 'conversation-studio-local-media';
const DATABASE_VERSION = 1;
const STORE_NAME = 'media';

export const LOCAL_MEDIA_PREFIX = 'local-media:';

export interface StoredLocalMedia {
  id: string;
  blob: Blob;
  name: string;
  mimeType: string;
  size: number;
  createdAt: string;
}

let databasePromise: Promise<IDBDatabase> | null = null;
const activeObjectUrls = new Map<string, string>();

export function isLocalMediaKey(value?: string | null): value is string {
  return typeof value === 'string' && value.startsWith(LOCAL_MEDIA_PREFIX) && value.length > LOCAL_MEDIA_PREFIX.length;
}

function generateMediaId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

function openDatabase(): Promise<IDBDatabase> {
  if (typeof indexedDB === 'undefined') {
    return Promise.reject(new Error('Persistent local media storage is unavailable in this browser.'));
  }
  if (databasePromise) return databasePromise;

  databasePromise = new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE_NAME, DATABASE_VERSION);
    request.onupgradeneeded = () => {
      const database = request.result;
      if (!database.objectStoreNames.contains(STORE_NAME)) {
        database.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => {
      databasePromise = null;
      reject(request.error ?? new Error('Local media storage could not be opened.'));
    };
    request.onblocked = () => {
      databasePromise = null;
      reject(new Error('Local media storage is busy in another tab. Close the other tab and try again.'));
    };
  });
  return databasePromise;
}

function runTransaction<T>(
  mode: IDBTransactionMode,
  operation: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  return openDatabase().then(database => new Promise<T>((resolve, reject) => {
    const transaction = database.transaction(STORE_NAME, mode);
    const request = operation(transaction.objectStore(STORE_NAME));
    let result: T | undefined;
    request.onsuccess = () => { result = request.result; };
    request.onerror = () => reject(request.error ?? new Error('Local media request failed.'));
    transaction.oncomplete = () => resolve(result as T);
    transaction.onerror = () => reject(transaction.error ?? new Error('Local media transaction failed.'));
    transaction.onabort = () => reject(transaction.error ?? new Error('Local media transaction aborted.'));
  }));
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => (typeof reader.result === 'string'
      ? resolve(reader.result)
      : reject(new Error('Could not read the selected media file.')));
    reader.onerror = () => reject(new Error('Could not read the selected media file.'));
    reader.readAsDataURL(blob);
  });
}

/**
 * Persist a locally uploaded audio/video blob in IndexedDB and return a short
 * stable `local-media:<id>` key that can safely live inside localStorage project JSON
 * without hitting quota limits. Falls back to Data URL only when IndexedDB is absent.
 */
export async function saveLocalMediaBlob(
  blob: Blob,
  name: string,
  mimeType: string,
): Promise<{ key: string; objectUrl: string }> {
  if (blob.size < 1) {
    throw new Error('The selected media file is empty.');
  }
  const id = generateMediaId();
  const key = `${LOCAL_MEDIA_PREFIX}${id}`;
  try {
    const record: StoredLocalMedia = {
      id,
      blob,
      name: name.slice(0, 160),
      mimeType,
      size: blob.size,
      createdAt: new Date().toISOString(),
    };
    await runTransaction('readwrite', store => store.put(record));
    const objectUrl = URL.createObjectURL(blob);
    activeObjectUrls.set(key, objectUrl);
    return { key, objectUrl };
  } catch {
    if (blob.size > 1_500_000) {
      throw new Error('This browser blocked local media storage for large files. Try a smaller file or sign in for cloud storage.');
    }
    const dataUrl = await blobToDataUrl(blob);
    return { key: dataUrl, objectUrl: dataUrl };
  }
}

export async function getLocalMediaObjectUrl(key: string): Promise<string | null> {
  if (!isLocalMediaKey(key)) return null;
  const cached = activeObjectUrls.get(key);
  if (cached) return cached;
  const id = key.slice(LOCAL_MEDIA_PREFIX.length);
  try {
    const record = await runTransaction<StoredLocalMedia | undefined>('readonly', store => store.get(id));
    if (!record?.blob) return null;
    const objectUrl = URL.createObjectURL(record.blob);
    activeObjectUrls.set(key, objectUrl);
    return objectUrl;
  } catch {
    return null;
  }
}

export async function getLocalMediaRecord(key: string): Promise<StoredLocalMedia | null> {
  if (!isLocalMediaKey(key)) return null;
  const id = key.slice(LOCAL_MEDIA_PREFIX.length);
  try {
    const record = await runTransaction<StoredLocalMedia | undefined>('readonly', store => store.get(id));
    return record?.blob ? record : null;
  } catch {
    return null;
  }
}

export async function getLocalMediaBlob(key: string): Promise<Blob | null> {
  const record = await getLocalMediaRecord(key);
  return record?.blob ?? null;
}

export function revokeLocalMediaUrl(key: string): void {
  const cached = activeObjectUrls.get(key);
  if (cached) {
    URL.revokeObjectURL(cached);
    activeObjectUrls.delete(key);
  }
}

export async function deleteLocalMediaBlob(key: string): Promise<void> {
  revokeLocalMediaUrl(key);
  if (!isLocalMediaKey(key)) return;
  const id = key.slice(LOCAL_MEDIA_PREFIX.length);
  try {
    await runTransaction('readwrite', store => store.delete(id));
  } catch {
    // Ignore deletion errors if storage is unavailable.
  }
}
