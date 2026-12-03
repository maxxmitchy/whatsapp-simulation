import { getFreshIdToken } from './firebaseRest';
import type { FirebaseSession } from './firebaseRest';

type UploadIntent = {
  objectKey: string;
  uploadUrl: string;
  headers: Record<string, string>;
};

async function apiRequest<T>(path: string, session: FirebaseSession, init: RequestInit = {}): Promise<T> {
  const token = await getFreshIdToken(session);
  const response = await fetch(path, {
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

export async function uploadImageToR2(file: File, session: FirebaseSession): Promise<string> {
  const allowedTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
  if (!allowedTypes.includes(file.type)) throw new Error('Choose a JPEG, PNG, WebP or GIF image.');
  if (file.size < 1 || file.size > 25 * 1024 * 1024) throw new Error('Images must be smaller than 25 MB.');

  const intent = await apiRequest<UploadIntent>('/api/assets/upload-url', session, {
    method: 'POST',
    body: JSON.stringify({ filename: file.name, mimeType: file.type, size: file.size }),
  });
  const uploaded = await fetch(intent.uploadUrl, {
    method: 'PUT',
    headers: intent.headers,
    body: file,
  });
  if (!uploaded.ok) throw new Error('The image could not be uploaded to R2.');
  await apiRequest('/api/assets/confirm', session, {
    method: 'POST',
    body: JSON.stringify({ objectKey: intent.objectKey, mimeType: file.type, size: file.size }),
  });
  return intent.objectKey;
}

export async function getR2DownloadUrl(objectKey: string, session: FirebaseSession): Promise<string> {
  const query = new URLSearchParams({ key: objectKey });
  const result = await apiRequest<{ downloadUrl: string }>('/api/assets/download-url?' + query.toString(), session);
  return result.downloadUrl;
}
