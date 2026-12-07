const DATABASE_NAME = 'conversation-studio-export-assets';
const DATABASE_VERSION = 1;
const STORE_NAME = 'assets';

type StoredExportAsset = {
  id: string;
  blob: Blob;
  name: string;
  mimeType: string;
  size: number;
  createdAt: string;
};

let databasePromise: Promise<IDBDatabase> | null = null;

function openDatabase(): Promise<IDBDatabase> {
  if (typeof indexedDB === 'undefined') {
    return Promise.reject(new Error('This browser does not support persistent local media storage. Sign in to store adverts in the cloud.'));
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
    request.onerror = () => reject(request.error ?? new Error('Local media storage request failed.'));
    transaction.oncomplete = () => resolve(result as T);
    transaction.onerror = () => reject(transaction.error ?? new Error('Local media storage transaction failed.'));
    transaction.onabort = () => reject(transaction.error ?? new Error('Local media storage transaction was aborted.'));
  }));
}

export async function saveLocalExportAsset(
  id: string,
  blob: Blob,
  name: string,
  mimeType: string,
): Promise<void> {
  if (blob.size < 1) throw new Error('The selected advert file is empty.');
  const record: StoredExportAsset = {
    id,
    blob,
    name,
    mimeType,
    size: blob.size,
    createdAt: new Date().toISOString(),
  };
  await runTransaction('readwrite', store => store.put(record));
}

export async function getLocalExportAsset(id: string): Promise<StoredExportAsset | null> {
  return runTransaction('readonly', store => store.get(id));
}

export async function deleteLocalExportAsset(id: string): Promise<void> {
  await runTransaction('readwrite', store => store.delete(id));
}

export async function listLocalExportAssetIds(): Promise<string[]> {
  return runTransaction('readonly', store => store.getAllKeys()).then(keys => keys.filter((key): key is string => typeof key === 'string'));
}

export async function pruneLocalExportAssets(referencedIds: readonly string[]): Promise<number> {
  const referenced = new Set(referencedIds);
  const ids = await listLocalExportAssetIds();
  const orphaned = ids.filter(id => !referenced.has(id));
  if (!orphaned.length) return 0;
  await openDatabase().then(database => new Promise<void>((resolve, reject) => {
    const transaction = database.transaction(STORE_NAME, 'readwrite');
    const store = transaction.objectStore(STORE_NAME);
    orphaned.forEach(id => store.delete(id));
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error ?? new Error('Unused local adverts could not be cleaned up.'));
    transaction.onabort = () => reject(transaction.error ?? new Error('Local advert cleanup was aborted.'));
  }));
  return orphaned.length;
}
