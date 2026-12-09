import type { FirebaseSession } from '../services/firebaseRest';
import { getR2DownloadUrl, uploadMediaToR2 } from '../services/r2Service';
import {
  deleteLocalExportAsset,
  getLocalExportAsset,
  saveLocalExportAsset,
  pruneLocalExportAssets,
} from './exportAssetDatabase';
import { collectLocalExportAssetReferences, collectLocalExportAssetSources } from './exportAssetReferences';
import type { ExportAdvertAssetReference } from './exportProjectSettings';

export type ResolvedExportAdvertAsset = {
  url: string;
  kind: 'image' | 'video';
  name: string;
  objectUrl: boolean;
};

export const MAX_EXPORT_ADVERT_BYTES = 25 * 1024 * 1024;

const SUPPORTED_ADVERT_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/webp',
  'video/mp4',
  'video/webm',
  'video/quicktime',
]);

export function validateExportAdvertFile(file: File): 'image' | 'video' {
  const mimeType = file.type.split(';')[0].trim().toLowerCase();
  if (!SUPPORTED_ADVERT_TYPES.has(mimeType)) {
    throw new Error('Choose a PNG, JPEG, WebP, MP4, WebM or QuickTime advert file.');
  }
  if (file.size < 1) throw new Error('The selected advert file is empty.');
  if (file.size > MAX_EXPORT_ADVERT_BYTES) {
    throw new Error('Advert files must be 25 MB or smaller.');
  }
  return mimeType.startsWith('video/') ? 'video' : 'image';
}

export async function storeExportAdvertFile(
  file: File,
  session: FirebaseSession | null,
): Promise<{ reference: ExportAdvertAssetReference; preview: ResolvedExportAdvertAsset }> {
  const kind = validateExportAdvertFile(file);
  const id = crypto.randomUUID();
  const mimeType = file.type.split(';')[0].trim().toLowerCase();

  if (session) {
    const objectKey = await uploadMediaToR2(file, session);
    const url = await getR2DownloadUrl(objectKey, session);
    return {
      reference: {
        id,
        name: file.name,
        kind,
        mimeType: mimeType as ExportAdvertAssetReference['mimeType'],
        size: file.size,
        storage: { type: 'cloud', objectKey },
      },
      preview: { url, kind, name: file.name, objectUrl: false },
    };
  }

  await saveLocalExportAsset(id, file, file.name, mimeType);
  const url = URL.createObjectURL(file);
  return {
    reference: {
      id,
      name: file.name,
      kind,
      mimeType: mimeType as ExportAdvertAssetReference['mimeType'],
      size: file.size,
      storage: { type: 'local', assetId: id },
    },
    preview: { url, kind, name: file.name, objectUrl: true },
  };
}

export async function resolveExportAdvertFile(
  reference: ExportAdvertAssetReference | null | undefined,
  session: FirebaseSession | null,
): Promise<ResolvedExportAdvertAsset | null> {
  if (!reference) return null;

  if (reference.storage.type === 'cloud') {
    if (session) {
      try {
        const url = await getR2DownloadUrl(reference.storage.objectKey, session);
        return { url, kind: reference.kind, name: reference.name, objectUrl: false };
      } catch (error) {
        if (!reference.storage.localAssetId) throw error;
      }
    } else if (!reference.storage.localAssetId) {
      throw new Error('Sign in to restore this cloud advert.');
    }

    if (reference.storage.localAssetId) {
      const record = await getLocalExportAsset(reference.storage.localAssetId);
      if (record && record.size === reference.size && record.mimeType === reference.mimeType) {
        const url = URL.createObjectURL(record.blob);
        return { url, kind: reference.kind, name: reference.name, objectUrl: true };
      }
    }
    throw new Error('This cloud advert is temporarily unavailable, and no local fallback copy exists. Reconnect or upload it again.');
  }

  const record = await getLocalExportAsset(reference.storage.assetId);
  if (!record) {
    throw new Error('This advert is saved on another device or is no longer available locally. Upload it again to restore it.');
  }
  if (record.size !== reference.size || record.mimeType !== reference.mimeType) {
    throw new Error('The saved advert file does not match its project metadata. Upload it again.');
  }
  const url = URL.createObjectURL(record.blob);
  return { url, kind: reference.kind, name: reference.name, objectUrl: true };
}

export async function migrateLocalExportAdvertToCloud(
  reference: ExportAdvertAssetReference,
  session: FirebaseSession,
): Promise<ExportAdvertAssetReference> {
  if (reference.storage.type === 'cloud') return reference;
  const record = await getLocalExportAsset(reference.storage.assetId);
  if (!record) throw new Error('A local advert is missing and cannot be migrated. Re-upload it before continuing.');

  const file = new File([record.blob], reference.name, {
    type: reference.mimeType,
    lastModified: Date.now(),
  });
  const objectKey = await uploadMediaToR2(file, session);
  return { ...reference, storage: { type: 'cloud', objectKey, localAssetId: reference.storage.assetId } };
}

export async function removeLocalExportAdvert(reference: ExportAdvertAssetReference | null | undefined): Promise<void> {
  if (reference?.storage.type === 'local') {
    await deleteLocalExportAsset(reference.storage.assetId);
  } else if (reference?.storage.localAssetId) {
    await deleteLocalExportAsset(reference.storage.localAssetId);
  }
}


/**
 * Remove local advert Blobs only after every persisted project store can be
 * read and none of them references the asset. A damaged project record causes
 * cleanup to fail closed so an advert is never deleted merely because its
 * metadata could not be parsed.
 */
export async function pruneUnusedWorkspaceExportAssets(): Promise<number> {
  if (typeof window === 'undefined' || typeof indexedDB === 'undefined') return 0;
  let collection;
  try {
    collection = collectLocalExportAssetReferences(collectLocalExportAssetSources(window.localStorage));
  } catch {
    return 0;
  }
  if (!collection.safeToPrune) return 0;
  return pruneLocalExportAssets(collection.assetIds);
}
