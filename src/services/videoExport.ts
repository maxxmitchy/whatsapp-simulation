import { apiUrl } from './apiUrl';
import { getFreshIdToken, type FirebaseSession } from './firebaseRest';
import type { ExportVideoBitrateMbps } from '../lib/exportCanvas';

export function isValidMp4Payload(bytes: Uint8Array): boolean {
  return (
    bytes.length >= 12 &&
    bytes[4] === 0x66 && // f
    bytes[5] === 0x74 && // t
    bytes[6] === 0x79 && // y
    bytes[7] === 0x70 // p
  );
}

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

  const buffer = await response.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  if (!isValidMp4Payload(bytes)) {
    const contentType = response.headers.get('content-type') ?? 'unknown';
    throw new Error(
      `The server returned an invalid MP4 file (${bytes.length} bytes, type: ${contentType}). WebM remains available as an alternative.`,
    );
  }
  return new Blob([buffer], { type: 'video/mp4' });
}
