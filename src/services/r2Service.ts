import { apiUrl } from './apiUrl';
import { getFreshIdToken } from './firebaseRest';
import type { FirebaseSession } from './firebaseRest';

type UploadIntent = {
  objectKey: string;
  uploadUrl: string;
  headers: Record<string, string>;
};

async function apiRequest<T>(path: string, session: FirebaseSession, init: RequestInit = {}): Promise<T> {
  const token = await getFreshIdToken(session);
  const response = await fetch(apiUrl(path), {
    ...init,
    headers: {
      Authorization: 'Bearer ' + token,
      'Content-Type': 'application/json',
      ...init.headers,
    },
  });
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

export async function uploadMediaToR2(
  file: File,
  session: FirebaseSession,
  mimeTypeOverride?: string,
): Promise<string> {
  const mimeType = normalizeR2MimeType(file, mimeTypeOverride);
  if (!ALLOWED_R2_TYPES.has(mimeType)) throw new Error('Choose a supported image, video, audio file or PDF.');
  if (file.size < 1 || file.size > 25 * 1024 * 1024) throw new Error('Media files must be smaller than 25 MB.');

  const intent = await apiRequest<UploadIntent>('/api/assets/upload-url', session, {
    method: 'POST',
    body: JSON.stringify({ filename: file.name, mimeType, size: file.size }),
  });
  let uploaded: Response;
  try {
    uploaded = await fetch(intent.uploadUrl, {
      method: 'PUT',
      headers: intent.headers,
      body: file,
    });
  } catch {
    throw new Error('Could not reach Cloudflare R2 to upload this file. Check R2 CORS settings and network connectivity.');
  }
  if (!uploaded.ok) {
    throw new Error(`The media file could not be uploaded to R2 (HTTP ${uploaded.status}).`);
  }
  await apiRequest('/api/assets/confirm', session, {
    method: 'POST',
    body: JSON.stringify({ objectKey: intent.objectKey, mimeType, size: file.size }),
  });
  return intent.objectKey;
}

export async function uploadImageToR2(file: File, session: FirebaseSession): Promise<string> {
  const mimeType = normalizeR2MimeType(file);
  if (!mimeType.startsWith('image/')) throw new Error('Choose an image file.');
  return uploadMediaToR2(file, session, mimeType);
}

export async function getR2DownloadUrl(objectKey: string, session: FirebaseSession): Promise<string> {
  const query = new URLSearchParams({ key: objectKey });
  const result = await apiRequest<{ downloadUrl: string }>('/api/assets/download-url?' + query.toString(), session);
  return result.downloadUrl;
}

export async function reconcileR2ProjectAssets(projectId: string, objectKeys: string[], session: FirebaseSession): Promise<void> {
  await apiRequest('/api/assets/reconcile', session, {
    method: 'POST',
    body: JSON.stringify({ projectId, objectKeys: [...new Set(objectKeys)], mode: 'finalize' }),
  });
}
