import { randomUUID } from 'node:crypto';
import { GoogleAuth } from 'google-auth-library';

type AssetStatus = 'pending' | 'ready';

export type AssetRecord = {
  id: string;
  ownerUid: string;
  bucketKey: string;
  mediaType: string;
  byteSize: number;
  status: AssetStatus;
  createdAt: string;
  projectRefs: string[];
};

type FirestoreDocument = {
  name: string;
  fields?: Record<string, Record<string, unknown>>;
};

function projectId() {
  const value = process.env.FIREBASE_PROJECT_ID || process.env.GOOGLE_CLOUD_PROJECT;
  if (!value) throw new Error('FIREBASE_NOT_CONFIGURED');
  return value;
}

function firestoreBase() {
  const base = process.env.FIRESTORE_EMULATOR_HOST
    ? (process.env.FIRESTORE_EMULATOR_HOST.startsWith('http://') ? process.env.FIRESTORE_EMULATOR_HOST : 'http://' + process.env.FIRESTORE_EMULATOR_HOST)
    : 'https://firestore.googleapis.com';
  return base.replace(/\/+$/, '') + '/v1/projects/' + encodeURIComponent(projectId()) + '/databases/(default)/documents';
}

function userPath(uid: string) {
  return '/users/' + encodeURIComponent(uid);
}

function assetPath(uid: string, assetId: string) {
  return userPath(uid) + '/assets/' + encodeURIComponent(assetId);
}

const googleAuth = new GoogleAuth({ scopes: ['https://www.googleapis.com/auth/datastore'] });

const emulatorTestLocks = new Map<string, Promise<void>>();

function isFirestoreEmulatorTest(): boolean {
  return process.env.NODE_ENV === 'test' &&
    process.env.FIRESTORE_EMULATOR_TRANSACTION_FALLBACK === 'true' &&
    Boolean(process.env.FIRESTORE_EMULATOR_HOST);
}

async function withEmulatorTestLock<T>(uid: string, operation: () => Promise<T>): Promise<T> {
  const previous = emulatorTestLocks.get(uid) ?? Promise.resolve();
  let release!: () => void;
  const current = new Promise<void>(resolve => { release = resolve; });
  emulatorTestLocks.set(uid, current);
  await previous;
  try {
    return await operation();
  } finally {
    release();
    if (emulatorTestLocks.get(uid) === current) emulatorTestLocks.delete(uid);
  }
}

async function firestoreAuthorization() {
  if (process.env.NODE_ENV === 'production' && process.env.FIRESTORE_EMULATOR_HOST) {
    throw new Error('FIRESTORE_EMULATOR_FORBIDDEN_IN_PRODUCTION');
  }
  if (process.env.FIRESTORE_EMULATOR_HOST && process.env.NODE_ENV !== 'production') return 'Bearer owner';
  const client = await googleAuth.getClient();
  const token = await client.getAccessToken();
  if (!token.token) throw new Error('FIRESTORE_SERVICE_IDENTITY_UNAVAILABLE');
  return 'Bearer ' + token.token;
}

async function firestoreRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const authorization = await firestoreAuthorization();
  const response = await fetch(firestoreBase() + path, {
    ...init,
    headers: { Authorization: authorization, 'Content-Type': 'application/json', ...init.headers },
  });
  if (!response.ok) {
    const body = await response.json().catch(() => ({})) as { error?: { message?: string; status?: string } };
    const error = new Error(body.error?.message ?? 'Firestore request failed (' + response.status + ').');
    Object.assign(error, { status: response.status, code: body.error?.status });
    throw error;
  }
  if (response.status === 204 || init.method === 'DELETE') return null as T;
  const body = await response.text();
  return (body ? JSON.parse(body) : null) as T;
}

function encodeAsset(asset: AssetRecord) {
  return {
    ownerUid: { stringValue: asset.ownerUid },
    bucketKey: { stringValue: asset.bucketKey },
    mediaType: { stringValue: asset.mediaType },
    byteSize: { integerValue: String(asset.byteSize) },
    status: { stringValue: asset.status },
    createdAt: { timestampValue: asset.createdAt },
    projectRefs: { arrayValue: { values: asset.projectRefs.map(value => ({ stringValue: value })) } },
  };
}

function decodeAsset(document: FirestoreDocument): AssetRecord | null {
  const fields = document.fields ?? {};
  const id = document.name.split('/').pop();
  const ownerUid = fields.ownerUid?.stringValue;
  const bucketKey = fields.bucketKey?.stringValue;
  const mediaType = fields.mediaType?.stringValue;
  const byteSize = Number(fields.byteSize?.integerValue ?? fields.byteSize?.doubleValue ?? 0);
  const status = fields.status?.stringValue;
  const createdAt = fields.createdAt?.timestampValue;
  const projectRefs = (fields.projectRefs?.arrayValue as { values?: Array<{ stringValue?: string }> } | undefined)?.values ?? [];
  if (!id || typeof ownerUid !== 'string' || typeof bucketKey !== 'string' ||
      typeof mediaType !== 'string' || !Number.isSafeInteger(byteSize) || byteSize < 1 || byteSize > 25 * 1024 * 1024 ||
      !bucketKey.startsWith('users/' + ownerUid + '/') || bucketKey.includes('..') ||
      (status !== 'pending' && status !== 'ready') || typeof createdAt !== 'string') return null;
  return { id, ownerUid, bucketKey, mediaType, byteSize, status, createdAt, projectRefs: projectRefs.flatMap(value => typeof value.stringValue === 'string' ? [value.stringValue] : []) };
}

export function createAssetId() {
  return randomUUID();
}

export async function getAsset(uid: string, assetId: string): Promise<AssetRecord | null> {
  try {
    const document = await firestoreRequest<FirestoreDocument>(assetPath(uid, assetId));
    const asset = decodeAsset(document);
    return asset?.ownerUid === uid ? asset : null;
  } catch (error) {
    if (error instanceof Error && (error as Error & { status?: number }).status === 404) return null;
    throw error;
  }
}

export async function listAssets(uid: string): Promise<AssetRecord[]> {
  let pageToken: string | undefined;
  let pages = 0;
  const assets: AssetRecord[] = [];
  do {
    const params = new URLSearchParams({ pageSize: '1000' });
    if (pageToken) params.set('pageToken', pageToken);
    const result = await firestoreRequest<{ documents?: FirestoreDocument[]; nextPageToken?: string }>(
      userPath(uid) + '/assets?' + params.toString(),
    );
    assets.push(...(result.documents ?? []).flatMap(document => {
      const asset = decodeAsset(document);
      return asset?.ownerUid === uid ? [asset] : [];
    }));
    pageToken = result.nextPageToken;
    pages += 1;
    if (pageToken && pages >= 100) throw new Error('ASSET_REGISTRY_LIMIT_EXCEEDED');
  } while (pageToken);
  return assets;
}

export async function createAssetReferenceClaim(
  uid: string,
  projectIdValue: string,
  objectKeys: string[],
  mode: 'prepare' | 'finalize' = 'prepare',
): Promise<void> {
  if (objectKeys.length > 500) throw new Error('ASSET_REFERENCE_LIMIT_EXCEEDED');
  const path = userPath(uid) + '/private/assetReferences_' + encodeURIComponent(projectIdValue);
  const name = 'projects/' + projectId() + '/databases/(default)/documents' + path;
  const existing = await firestoreRequest<FirestoreDocument>(path).catch(error => {
    if (error instanceof Error && (error as Error & { status?: number }).status === 404) return null;
    throw error;
  });
  const previousKeys = (existing?.fields?.objectKeys?.arrayValue as { values?: Array<{ stringValue?: string }> } | undefined)?.values ?? [];
  const keys = mode === 'prepare'
    ? [...new Set([...previousKeys.flatMap(value => typeof value.stringValue === 'string' ? [value.stringValue] : []), ...objectKeys])]
    : [...new Set(objectKeys)];
  // Firestore's documents.create endpoint rejects a caller-supplied
  // document.name; the document ID is supplied through the documentId query.
  const body = JSON.stringify({
    fields: {
      ownerUid: { stringValue: uid },
      projectId: { stringValue: projectIdValue },
      objectKeys: { arrayValue: { values: keys.map(value => ({ stringValue: value })) } },
      updatedAt: { timestampValue: new Date().toISOString() },
    },
  });

  if (existing) {
    await firestoreRequest(path, { method: 'PATCH', body });
    return;
  }

  // Firestore PATCH updates an existing document; create the first claim through
  // the parent collection endpoint. If another request wins the create race,
  // fall back to PATCH so concurrent sync attempts remain safe.
  try {
    await firestoreRequest(
      userPath(uid) + '/private?documentId=' + encodeURIComponent('assetReferences_' + projectIdValue),
      { method: 'POST', body },
    );
  } catch (error) {
    if (!(error instanceof Error) || (error as Error & { status?: number }).status !== 409) throw error;
    await firestoreRequest(path, { method: 'PATCH', body });
  }
}

export async function deleteAssetReferenceClaim(uid: string, projectIdValue: string): Promise<void> {
  const path = userPath(uid) + '/private/assetReferences_' + encodeURIComponent(projectIdValue);
  try {
    await firestoreRequest(path, { method: 'DELETE' });
  } catch (error) {
    if (!(error instanceof Error) || (error as Error & { status?: number }).status !== 404) throw error;
  }
}

export async function listAssetReferenceClaims(uid: string): Promise<Array<{ projectId: string; objectKeys: string[] }>> {
  const path = userPath(uid) + '/private';
  const result = await firestoreRequest<{ documents?: FirestoreDocument[] }>(path + '?pageSize=1000');
  return (result.documents ?? []).flatMap(document => {
    const fields = document.fields ?? {};
    const projectIdValue = fields.projectId?.stringValue;
    const ownerUid = fields.ownerUid?.stringValue;
    const objectKeys = (fields.objectKeys?.arrayValue as { values?: Array<{ stringValue?: string }> } | undefined)?.values ?? [];
    if (ownerUid !== uid || typeof projectIdValue !== 'string' || !document.name.includes('/assetReferences_')) return [];
    return [{ projectId: projectIdValue, objectKeys: objectKeys.flatMap(value => typeof value.stringValue === 'string' ? [value.stringValue] : []) }];
  });
}

export async function createAssetReservation(
  asset: AssetRecord,
  quotaBytes: number,
): Promise<{ created: boolean; usedBytes: number }> {
  return withAssetRegistryLock(asset.ownerUid, async () => {
    if (isFirestoreEmulatorTest()) {
      // The Firestore Emulator REST adapter does not reliably support
      // transactional document reads. This fallback is test-only; production
      // always exercises the transactional reservation below.
      await ensurePrivateDocument(asset.ownerUid, 'assetQuota', { revision: { integerValue: '0' } });
      await ensurePrivateDocument(asset.ownerUid, 'assetRegistry', { revision: { integerValue: '0' } });
      const records = await listAssets(asset.ownerUid);
      const usedBytes = records.reduce((total, record) => total + record.byteSize, 0);
      if (usedBytes + asset.byteSize > quotaBytes) return { created: false, usedBytes };
      await saveAsset(asset);
      return { created: true, usedBytes };
    }

    const quotaPath = userPath(asset.ownerUid) + '/private/assetQuota';
    const quotaName = 'projects/' + projectId() + '/databases/(default)/documents' + quotaPath;
    const registryPath = userPath(asset.ownerUid) + '/private/assetRegistry';
    const registryName = 'projects/' + projectId() + '/databases/(default)/documents' + registryPath;
    await ensurePrivateDocument(asset.ownerUid, 'assetQuota', { revision: { integerValue: '0' } });
    await ensurePrivateDocument(asset.ownerUid, 'assetRegistry', { revision: { integerValue: '0' } });

    for (let attempt = 0; attempt < 4; attempt += 1) {
      const started = await firestoreRequest<{ transaction: string }>(':beginTransaction', {
        method: 'POST', body: JSON.stringify({ options: { readWrite: {} } }),
      });
      try {
        const quota = await firestoreRequest<FirestoreDocument>(
          transactionalDocumentPath(quotaPath, started.transaction),
        );
        const registry = await firestoreRequest<FirestoreDocument>(
          transactionalDocumentPath(registryPath, started.transaction),
        );
        const query = await firestoreRequest<Array<{ document?: FirestoreDocument }>>(
          userPath(asset.ownerUid) + ':runQuery',
          {
            method: 'POST',
            body: JSON.stringify({
              structuredQuery: { from: [{ collectionId: 'assets' }] },
              transaction: started.transaction,
            }),
          },
        );
        const records = query.flatMap(item => {
          if (!item.document) return [];
          const decoded = decodeAsset(item.document);
          return decoded?.ownerUid === asset.ownerUid ? [decoded] : [];
        });
        const usedBytes = records.reduce((total, record) => total + record.byteSize, 0);
        if (usedBytes + asset.byteSize > quotaBytes) {
          await firestoreRequest(':rollback', {
            method: 'POST',
            body: JSON.stringify({ transaction: started.transaction }),
          }).catch(() => undefined);
          return { created: false, usedBytes };
        }
        const quotaRevision = Number(quota.fields?.revision?.integerValue ?? 0) + 1;
        const registryRevision = Number(registry.fields?.revision?.integerValue ?? 0) + 1;
        const assetName = 'projects/' + projectId() + '/databases/(default)/documents' + assetPath(asset.ownerUid, asset.id);
        const writes: Array<Record<string, unknown>> = [
          {
            update: { name: quotaName, fields: { revision: { integerValue: String(quotaRevision) } } },
            updateMask: { fieldPaths: ['revision'] },
          },
          {
            update: { name: registryName, fields: { revision: { integerValue: String(registryRevision) } } },
            updateMask: { fieldPaths: ['revision'] },
          },
          {
            update: { name: assetName, fields: encodeAsset(asset) },
            currentDocument: { exists: false },
          },
        ];
        await firestoreRequest(':commit', {
          method: 'POST',
          body: JSON.stringify({ transaction: started.transaction, writes }),
        });
        return { created: true, usedBytes };
      } catch (error) {
        await firestoreRequest(':rollback', {
          method: 'POST',
          body: JSON.stringify({ transaction: started.transaction }),
        }).catch(() => undefined);
        const status = error instanceof Error ? (error as Error & { status?: number }).status : undefined;
        if ((status === 409 || status === 404) && attempt < 3) continue;
        throw error;
      }
    }
    throw new Error('ASSET_QUOTA_RESERVATION_CONFLICT');
  });
}

export async function saveAsset(asset: AssetRecord): Promise<void> {
  const name = 'projects/' + projectId() + '/databases/(default)/documents' + assetPath(asset.ownerUid, asset.id);
  await firestoreRequest(assetPath(asset.ownerUid, asset.id), {
    method: 'PATCH', body: JSON.stringify({ name, fields: encodeAsset(asset) }),
  });
}

function transactionalDocumentPath(path: string, transaction: string): string {
  const joiner = path.includes('?') ? '&' : '?';
  return path + joiner + 'transaction=' + encodeURIComponent(transaction);
}

function wait(milliseconds: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, milliseconds));
}

async function ensurePrivateDocument(uid: string, documentId: string, fields: Record<string, unknown>): Promise<void> {
  const collectionPath = userPath(uid) + '/private?documentId=' + encodeURIComponent(documentId);
  const body = JSON.stringify({ fields });
  try {
    await firestoreRequest(collectionPath, { method: 'POST', body });
  } catch (error) {
    if (!(error instanceof Error) || (error as Error & { status?: number }).status !== 409) throw error;
  }
}

export async function withAssetRegistryLock<T>(uid: string, operation: () => Promise<T>): Promise<T> {
  if (isFirestoreEmulatorTest()) return withEmulatorTestLock(uid, operation);

  const lockId = 'assetLifecycleLock';
  const lockPath = userPath(uid) + '/private/' + lockId;
  const lockName = 'projects/' + projectId() + '/databases/(default)/documents' + lockPath;
  const token = randomUUID();
  const leaseMs = 330_000;
  let acquired = false;

  await ensurePrivateDocument(uid, lockId, {
    ownerUid: { stringValue: uid },
    lockToken: { stringValue: '' },
    expiresAtMs: { integerValue: '0' },
  });

  for (let attempt = 0; attempt < 100; attempt += 1) {
    const started = await firestoreRequest<{ transaction: string }>(':beginTransaction', {
      method: 'POST',
      body: JSON.stringify({ options: { readWrite: {} } }),
    });
    try {
      const current = await firestoreRequest<FirestoreDocument>(
        transactionalDocumentPath(lockPath, started.transaction),
      );
      const ownerToken = current.fields?.lockToken?.stringValue ?? '';
      const expiresAtMs = Number(current.fields?.expiresAtMs?.integerValue ?? 0);
      if (ownerToken && expiresAtMs > Date.now()) {
        await firestoreRequest(':rollback', {
          method: 'POST',
          body: JSON.stringify({ transaction: started.transaction }),
        }).catch(() => undefined);
        await wait(75);
        continue;
      }

      await firestoreRequest(':commit', {
        method: 'POST',
        body: JSON.stringify({
          transaction: started.transaction,
          writes: [{
            update: {
              name: lockName,
              fields: {
                ownerUid: { stringValue: uid },
                lockToken: { stringValue: token },
                expiresAtMs: { integerValue: String(Date.now() + leaseMs) },
              },
            },
            updateMask: { fieldPaths: ['ownerUid', 'lockToken', 'expiresAtMs'] },
          }],
        }),
      });
      acquired = true;
      break;
    } catch (error) {
      await firestoreRequest(':rollback', {
        method: 'POST',
        body: JSON.stringify({ transaction: started.transaction }),
      }).catch(() => undefined);
      const status = error instanceof Error ? (error as Error & { status?: number }).status : undefined;
      if (status === 404 || status === 409) {
        await wait(75);
        continue;
      }
      throw error;
    }
  }

  if (!acquired) throw new Error('ASSET_REGISTRY_LOCK_TIMEOUT');

  let result: T | undefined;
  let operationError: unknown;
  try {
    result = await operation();
  } catch (error) {
    operationError = error;
  }

  // Release the lease without changing or swallowing the operation's outcome.
  try {
    const release = await firestoreRequest<{ transaction: string }>(':beginTransaction', {
      method: 'POST',
      body: JSON.stringify({ options: { readWrite: {} } }),
    });
    const current = await firestoreRequest<FirestoreDocument>(
      transactionalDocumentPath(lockPath, release.transaction),
    );
    if (current.fields?.lockToken?.stringValue === token) {
      await firestoreRequest(':commit', {
        method: 'POST',
        body: JSON.stringify({
          transaction: release.transaction,
          writes: [{
            update: {
              name: lockName,
              fields: {
                ownerUid: { stringValue: uid },
                lockToken: { stringValue: '' },
                expiresAtMs: { integerValue: '0' },
              },
            },
            updateMask: { fieldPaths: ['ownerUid', 'lockToken', 'expiresAtMs'] },
          }],
        }),
      });
    } else {
      await firestoreRequest(':rollback', {
        method: 'POST',
        body: JSON.stringify({ transaction: release.transaction }),
      }).catch(() => undefined);
    }
  } catch {
    // The lease expires automatically if release fails.
  }

  if (operationError !== undefined) throw operationError;
  return result as T;
}

export async function deletePendingAssetReservation(uid: string, assetId: string): Promise<boolean> {
  const path = assetPath(uid, assetId);
  const name = 'projects/' + projectId() + '/databases/(default)/documents' + path;

  for (let attempt = 0; attempt < 4; attempt += 1) {
    const started = await firestoreRequest<{ transaction: string }>(':beginTransaction', {
      method: 'POST', body: JSON.stringify({ options: { readWrite: {} } }),
    });
    try {
      const asset = await firestoreRequest<FirestoreDocument>(
        transactionalDocumentPath(path, started.transaction),
      ).catch(error => {
        if (error instanceof Error && (error as Error & { status?: number }).status === 404) return null;
        throw error;
      });
      if (!asset || asset.fields?.status?.stringValue !== 'pending') {
        await firestoreRequest(':rollback', { method: 'POST', body: JSON.stringify({ transaction: started.transaction }) }).catch(() => undefined);
        return false;
      }
      const nextQuota = await firestoreRequest<FirestoreDocument>(
        transactionalDocumentPath(userPath(uid) + '/private/assetQuota', started.transaction),
      ).catch(error => {
        if (error instanceof Error && (error as Error & { status?: number }).status === 404) return null;
        throw error;
      });
      const nextRegistry = await firestoreRequest<FirestoreDocument>(
        transactionalDocumentPath(userPath(uid) + '/private/assetRegistry', started.transaction),
      ).catch(error => {
        if (error instanceof Error && (error as Error & { status?: number }).status === 404) return null;
        throw error;
      });
      const quotaName = 'projects/' + projectId() + '/databases/(default)/documents' + userPath(uid) + '/private/assetQuota';
      const registryName = 'projects/' + projectId() + '/databases/(default)/documents' + userPath(uid) + '/private/assetRegistry';
      const writes: Array<Record<string, unknown>> = [{ delete: name }];
      writes.push({
        update: { name: quotaName, fields: { revision: { integerValue: String(Number(nextQuota?.fields?.revision?.integerValue ?? 0) + 1) } } },
        updateMask: { fieldPaths: ['revision'] },
      });
      writes.push({
        update: { name: registryName, fields: { revision: { integerValue: String(Number(nextRegistry?.fields?.revision?.integerValue ?? 0) + 1) } } },
        updateMask: { fieldPaths: ['revision'] },
      });
      await firestoreRequest(':commit', {
        method: 'POST',
        body: JSON.stringify({ transaction: started.transaction, writes }),
      });
      return true;
    } catch (error) {
      await firestoreRequest(':rollback', { method: 'POST', body: JSON.stringify({ transaction: started.transaction }) }).catch(() => undefined);
      const status = error instanceof Error ? (error as Error & { status?: number }).status : undefined;
      if ((status === 409 || status === 404) && attempt < 3) continue;
      throw error;
    }
  }
  throw new Error('ASSET_REGISTRY_DELETE_CONFLICT');
}

export async function deleteAssetRecord(uid: string, assetId: string): Promise<void> {
  try {
    await firestoreRequest(assetPath(uid, assetId), { method: 'DELETE' });
  } catch (error) {
    if (!(error instanceof Error) || (error as Error & { status?: number }).status !== 404) throw error;
  }
}

export async function listAllAssets(): Promise<AssetRecord[]> {
  const pageSize = 1000;
  const assets: AssetRecord[] = [];
  let cursor: string | undefined;
  let pages = 0;
  while (true) {
    const structuredQuery: Record<string, unknown> = {
      from: [{ collectionId: 'assets', allDescendants: true }],
      orderBy: [{ field: { fieldPath: '__name__' }, direction: 'ASCENDING' }],
      limit: pageSize,
    };
    if (cursor) structuredQuery.startAt = { values: [{ referenceValue: cursor }], before: false };
    const result = await firestoreRequest<Array<{ document?: FirestoreDocument }>>(':runQuery', {
      method: 'POST',
      body: JSON.stringify({ structuredQuery }),
    });
    const documents = result.flatMap(item => item.document ? [item.document] : []);
    for (const document of documents) {
      const asset = decodeAsset(document);
      if (asset) {
        const segments = document.name.split('/');
        const usersIndex = segments.lastIndexOf('users');
        if (usersIndex >= 0 && segments[usersIndex + 1] === asset.ownerUid &&
            segments[usersIndex + 2] === 'assets' && segments[usersIndex + 3] === asset.id) {
          assets.push(asset);
        }
      }
    }
    if (documents.length < pageSize) break;
    cursor = documents[documents.length - 1].name;
    pages += 1;
    if (pages >= 1000) throw new Error('ASSET_REGISTRY_SCAN_LIMIT_EXCEEDED');
  }
  return assets;
}

const USER_PROJECT_COLLECTIONS = ['projects', 'browserProjects', 'gmailProjects', 'motionProjects'] as const;

export async function listProjectPayloads(uid: string): Promise<Array<{ id: string; payloadJson: string }>> {
  const projects: Array<{ id: string; payloadJson: string }> = [];
  for (const collectionName of USER_PROJECT_COLLECTIONS) {
    let pageToken: string | undefined;
    let pages = 0;
    do {
      const params = new URLSearchParams({ pageSize: '1000' });
      if (pageToken) params.set('pageToken', pageToken);
      const result = await firestoreRequest<{ documents?: FirestoreDocument[]; nextPageToken?: string }>(
        userPath(uid) + '/' + collectionName + '?' + params.toString(),
      );
      for (const document of result.documents ?? []) {
        const id = document.name.split('/').pop();
        const payloadJson = document.fields?.payloadJson?.stringValue;
        if (id && typeof payloadJson === 'string') projects.push({ id, payloadJson });
      }
      pageToken = result.nextPageToken;
      pages += 1;
      if (pageToken && pages >= 100) throw new Error('PROJECT_REGISTRY_LIMIT_EXCEEDED');
    } while (pageToken);
  }
  return projects;
}
