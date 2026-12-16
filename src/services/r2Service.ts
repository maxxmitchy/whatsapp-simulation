import { apiUrl } from './apiUrl';
import { getFreshIdToken } from './firebaseRest';
import type { FirebaseSession } from './firebaseRest';

export type AssetRegistryStatus = 'synced' | 'degraded';

export interface MediaRequestOptions {
  signal?: AbortSignal;
  timeoutMs?: number;
}

export interface R2UploadResult {
  objectKey: string;
  registryStatus: AssetRegistryStatus;
  registryWarning?: string;
}

export interface R2DownloadUrlResult {
  downloadUrl: string;
  expiresIn?: number;
  registryStatus?: AssetRegistryStatus;
  registryWarning?: string;
}

export interface R2ReconcileResult {
  updated: number;
  backfilled?: number;
  skipped?: boolean;
  registryStatus: AssetRegistryStatus;
  registryWarning?: string;
}

type UploadIntent = {
  objectKey: string;
  uploadUrl: string;
  headers: Record<string, string>;
  registryStatus?: AssetRegistryStatus;
  registryWarning?: string;
};

type ConfirmResponse = {
  assetId: string;
  objectKey: string;
  size: number;
  mimeType: string;
  registryStatus?: AssetRegistryStatus;
  registryWarning?: string;
};

export const DEFAULT_MEDIA_REQUEST_TIMEOUT_MS = 15_000;
const UPLOAD_PUT_TIMEOUT_MS = 90_000;

export function isAbortError(error: unknown): boolean {
  return (
    (error instanceof DOMException && error.name === 'AbortError') ||
    (error instanceof Error && error.name === 'AbortError')
  );
}

function createTimedSignal(
  externalSignal?: AbortSignal,
  timeoutMs = DEFAULT_MEDIA_REQUEST_TIMEOUT_MS,
): { signal: AbortSignal; didTimeout: () => boolean; cleanup: () => void } {
  const controller = new AbortController();
  let timedOut = false;

  const onExternalAbort = () => {
    controller.abort(externalSignal?.reason);
  };

  if (externalSignal) {
    if (externalSignal.aborted) {
      controller.abort(externalSignal.reason);
    } else {
      externalSignal.addEventListener('abort', onExternalAbort, { once: true });
    }
  }

  const timer = timeoutMs > 0
    ? setTimeout(() => {
      timedOut = true;
      controller.abort(new Error('Media request timed out.'));
    }, timeoutMs)
    : null;

  return {
    signal: controller.signal,
    didTimeout: () => timedOut,
    cleanup: () => {
      if (timer !== null) clearTimeout(timer);
      if (externalSignal) externalSignal.removeEventListener('abort', onExternalAbort);
    },
  };
}

async function apiRequest<T>(
  path: string,
  session: FirebaseSession,
  init: RequestInit = {},
  options: MediaRequestOptions = {},
): Promise<T> {
  const timeoutMs = options.timeoutMs ?? DEFAULT_MEDIA_REQUEST_TIMEOUT_MS;
  const execute = async (forceRefresh: boolean): Promise<Response> => {
    const token = await getFreshIdToken(session, forceRefresh);
    const timed = createTimedSignal(options.signal, timeoutMs);
    try {
      return await fetch(apiUrl(path), {
        ...init,
        signal: timed.signal,
        headers: {
          Authorization: 'Bearer ' + token,
          'Content-Type': 'application/json',
          ...init.headers,
        },
      });
    } catch (error) {
      if (timed.didTimeout()) {
        throw new Error('Media request timed out. Please retry.');
      }
      throw error;
    } finally {
      timed.cleanup();
    }
  };

  let response = await execute(false);
  if (response.status === 401 && !options.signal?.aborted) {
    response = await execute(true);
  }
  const body = await response.json().catch(() => ({})) as T & { message?: string; error?: string };
  if (!response.ok) throw new Error(body.message ?? body.error ?? 'Media request failed.');
  return body;
}

const MIME_ALIASES: Record<string, string> = {
  'image/jpg': 'image/jpeg',
  'audio/mp3': 'audio/mpeg',
  'audio/x-wav': 'audio/wav',
  'audio/wave': 'audio/wav',
  'audio/x-m4a': 'audio/mp4',
  'audio/m4a': 'audio/mp4',
  'audio/x-aac': 'audio/aac',
  'audio/opus': 'audio/ogg',
};

const EXTENSION_TO_MIME: Record<string, string> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  gif: 'image/gif',
  svg: 'image/svg+xml',
  webm: 'audio/webm',
  ogg: 'audio/ogg',
  oga: 'audio/ogg',
  opus: 'audio/ogg',
  wav: 'audio/wav',
  mp3: 'audio/mpeg',
  m4a: 'audio/mp4',
  aac: 'audio/aac',
  mp4: 'video/mp4',
  m4v: 'video/mp4',
  ogv: 'video/ogg',
  mov: 'video/quicktime',
  pdf: 'application/pdf',
};

const ALLOWED_R2_TYPES = new Set([
  'image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/svg+xml',
  'audio/webm', 'audio/ogg', 'audio/wav', 'audio/mpeg', 'audio/mp4', 'audio/aac',
  'video/mp4', 'video/webm', 'video/ogg', 'video/quicktime', 'application/pdf',
]);

export function normalizeR2MimeType(file: Pick<File, 'name' | 'type'>, mimeTypeOverride?: string): string {
  const raw = (mimeTypeOverride || file.type || '').split(';')[0].trim().toLowerCase();
  if (raw) {
    const normalized = MIME_ALIASES[raw] ?? raw;
    if (ALLOWED_R2_TYPES.has(normalized)) return normalized;
  }
  const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
  return EXTENSION_TO_MIME[ext] ?? raw;
}

export async function uploadMediaToR2WithMeta(
  file: File,
  session: FirebaseSession,
  mimeTypeOverride?: string,
  options: MediaRequestOptions = {},
): Promise<R2UploadResult> {
  const mimeType = normalizeR2MimeType(file, mimeTypeOverride);
  if (!ALLOWED_R2_TYPES.has(mimeType)) throw new Error('Choose a supported image, video, audio file or PDF.');
  if (file.size < 1 || file.size > 25 * 1024 * 1024) throw new Error('Media files must be smaller than 25 MB.');

  const intent = await apiRequest<UploadIntent>('/api/assets/upload-url', session, {
    method: 'POST',
    body: JSON.stringify({ filename: file.name, mimeType, size: file.size }),
  }, options);

  const putTimed = createTimedSignal(options.signal, options.timeoutMs ?? UPLOAD_PUT_TIMEOUT_MS);
  let uploaded: Response;
  try {
    uploaded = await fetch(intent.uploadUrl, {
      method: 'PUT',
      headers: intent.headers,
      body: file,
      signal: putTimed.signal,
    });
  } catch (error) {
    if (putTimed.didTimeout()) {
      throw new Error('Uploading this media file to Cloudflare R2 timed out. Please retry.');
    }
    if (isAbortError(error)) throw error;
    throw new Error('Could not reach Cloudflare R2 to upload this file. Check R2 CORS settings and network connectivity.');
  } finally {
    putTimed.cleanup();
  }
  if (!uploaded.ok) {
    throw new Error(`The media file could not be uploaded to R2 (HTTP ${uploaded.status}).`);
  }

  const confirmed = await apiRequest<ConfirmResponse>('/api/assets/confirm', session, {
    method: 'POST',
    body: JSON.stringify({ objectKey: intent.objectKey, mimeType, size: file.size }),
  }, options);

  const degraded = intent.registryStatus === 'degraded' || confirmed.registryStatus === 'degraded';
  return {
    objectKey: intent.objectKey,
    registryStatus: degraded ? 'degraded' : 'synced',
    registryWarning: confirmed.registryWarning ?? intent.registryWarning,
  };
}

export async function uploadMediaToR2(
  file: File,
  session: FirebaseSession,
  mimeTypeOverride?: string,
  options: MediaRequestOptions = {},
): Promise<string> {
  const result = await uploadMediaToR2WithMeta(file, session, mimeTypeOverride, options);
  return result.objectKey;
}

export async function uploadImageToR2(
  file: File,
  session: FirebaseSession,
  options: MediaRequestOptions = {},
): Promise<string> {
  const mimeType = normalizeR2MimeType(file);
  if (!mimeType.startsWith('image/')) throw new Error('Choose an image file.');
  return uploadMediaToR2(file, session, mimeType, options);
}

export async function getR2DownloadUrlWithMeta(
  objectKey: string,
  session: FirebaseSession,
  options: MediaRequestOptions = {},
): Promise<R2DownloadUrlResult> {
  const query = new URLSearchParams({ key: objectKey });
  return apiRequest<R2DownloadUrlResult>(
    '/api/assets/download-url?' + query.toString(),
    session,
    {},
    options,
  );
}

export async function getR2DownloadUrl(
  objectKey: string,
  session: FirebaseSession,
  options: MediaRequestOptions = {},
): Promise<string> {
  const result = await getR2DownloadUrlWithMeta(objectKey, session, options);
  return result.downloadUrl;
}

export async function reconcileR2ProjectAssets(
  projectId: string,
  objectKeys: string[],
  session: FirebaseSession,
  options: MediaRequestOptions = {},
): Promise<R2ReconcileResult> {
  const result = await apiRequest<Partial<R2ReconcileResult>>('/api/assets/reconcile', session, {
    method: 'POST',
    body: JSON.stringify({ projectId, objectKeys: [...new Set(objectKeys)], mode: 'finalize' }),
  }, options);
  const registryStatus: AssetRegistryStatus = result.registryStatus === 'degraded' || result.skipped
    ? 'degraded'
    : 'synced';
  return {
    updated: result.updated ?? 0,
    backfilled: result.backfilled,
    skipped: result.skipped,
    registryStatus,
    registryWarning: result.registryWarning,
  };
}
