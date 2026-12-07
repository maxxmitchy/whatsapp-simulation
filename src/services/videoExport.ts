import { apiUrl } from './apiUrl';
import { getFreshIdToken, type FirebaseSession } from './firebaseRest';
import type { ExportVideoBitrateMbps } from '../lib/exportCanvas';

export async function convertWebmToMp4(
  webm: Blob,
  session: FirebaseSession,
  bitrateMbps: ExportVideoBitrateMbps,
): Promise<Blob> {
  if (webm.type && !webm.type.toLowerCase().startsWith('video/webm')) {
    throw new Error('The intermediate video is not a WebM recording.');
  }
  if (webm.size < 1) throw new Error('The video recording is empty.');
  if (webm.size > 200 * 1024 * 1024) throw new Error('This video is too large for MP4 conversion. Try a shorter video or lower resolution.');

  const token = await getFreshIdToken(session);
  const response = await fetch(apiUrl('/api/exports/mp4'), {
    method: 'POST',
    headers: {
      Authorization: 'Bearer ' + token,
      'Content-Type': 'video/webm',
      'X-Export-Bitrate-Mbps': String(bitrateMbps),
    },
    body: webm,
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({})) as { message?: string; error?: string };
    throw new Error(error.message ?? error.error ?? 'MP4 conversion failed. WebM remains available as an alternative.');
  }
  const mp4 = await response.blob();
  if (!mp4.size || (mp4.type && !mp4.type.includes('video/mp4'))) {
    throw new Error('The server returned an invalid MP4 file.');
  }
  return mp4;
}
