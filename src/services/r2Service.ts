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

export async function uploadMediaToR2(file: File, session: FirebaseSession): Promise<string> {
  const mimeType = file.type.split(';')[0].trim();
  const allowedTypes = [
    'image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/svg+xml',
    'audio/webm', 'audio/ogg', 'audio/wav', 'audio/mpeg', 'audio/mp4',
    'video/mp4', 'video/webm', 'video/quicktime', 'application/pdf',
  ];
  if (!allowedTypes.includes(mimeType)) throw new Error('Choose a supported image, video, audio file or PDF.');
  if (file.size < 1 || file.size > 25 * 1024 * 1024) throw new Error('Media files must be smaller than 25 MB.');

  const intent = await apiRequest<UploadIntent>('/api/assets/upload-url', session, {
    method: 'POST',
    body: JSON.stringify({ filename: file.name, mimeType, size: file.size }),
  });
  const uploaded = await fetch(intent.uploadUrl, {
    method: 'PUT',
    headers: intent.headers,
    body: file,
  });
  if (!uploaded.ok) throw new Error('The media file could not be uploaded to R2.');
  await apiRequest('/api/assets/confirm', session, {
    method: 'POST',
    body: JSON.stringify({ objectKey: intent.objectKey, mimeType, size: file.size }),
  });
  return intent.objectKey;
}

export async function uploadImageToR2(file: File, session: FirebaseSession): Promise<string> {
  if (!file.type.startsWith('image/')) throw new Error('Choose an image file.');
  return uploadMediaToR2(file, session);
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
