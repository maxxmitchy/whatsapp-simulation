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

export function buildMp4AuthHeaders(
  token: string,
  bitrateMbps: ExportVideoBitrateMbps,
  targetUrl: string,
  currentHostname = typeof window !== 'undefined' ? window.location.hostname : '',
  mode: 'auto' | 'bearer' | 'custom-only' = 'auto',
): Record<string, string> {
  const baseHeaders: Record<string, string> = {
    'Content-Type': 'video/webm',
    'X-Export-Bitrate-Mbps': String(bitrateMbps),
  };

  if (mode === 'custom-only') {
    return { ...baseHeaders, 'X-Firebase-Id-Token': token };
  }
  if (mode === 'bearer') {
    return { ...baseHeaders, Authorization: `Bearer ${token}`, 'X-Firebase-Id-Token': token };
  }

  let isSameOriginOrRunApp = !/^https?:\/\//i.test(targetUrl);
  if (!isSameOriginOrRunApp) {
    try {
      const parsed = new URL(targetUrl);
      isSameOriginOrRunApp =
        parsed.hostname === currentHostname || parsed.hostname.endsWith('.run.app');
    } catch {
      isSameOriginOrRunApp = false;
    }
  } else if (currentHostname && !currentHostname.endsWith('.run.app')) {
    // Local/self-hosted same-origin servers accept X-Firebase-Id-Token directly.
    isSameOriginOrRunApp = true;
  }

  // On same-origin and *.run.app preview proxies, avoid sending `Authorization: Bearer`
  // with a Firebase JWT because upstream IAM proxies can intercept it and return an HTML
  // interstitial page instead of forwarding the request to Express.
  if (isSameOriginOrRunApp) {
    return { ...baseHeaders, 'X-Firebase-Id-Token': token };
  }
  return { ...baseHeaders, Authorization: `Bearer ${token}`, 'X-Firebase-Id-Token': token };
}

const MP4_CONVERSION_TIMEOUT_MS = 16 * 60 * 1000;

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
  const endpoint = apiUrl('/api/exports/mp4');

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), MP4_CONVERSION_TIMEOUT_MS);
  const sendRequest = (mode: 'auto' | 'bearer' | 'custom-only') =>
    fetch(endpoint, {
      method: 'POST',
      credentials: 'same-origin',
      headers: buildMp4AuthHeaders(token, bitrateMbps, endpoint, undefined, mode),
      body: webm,
      signal: controller.signal,
    });

  try {
    let response = await sendRequest('auto');

    // If a legacy external backend only inspects `Authorization: Bearer`, retry once with Bearer.
    if (response.status === 401 && !endpoint.includes('.run.app') && /^https?:\\/\\//i.test(endpoint)) {
      response = await sendRequest('bearer');
    }

    if (!response.ok) {
      const error = await response.json().catch(() => ({})) as { message?: string; error?: string };
      throw new Error(error.message ?? error.error ?? 'MP4 conversion failed. WebM remains available as an alternative.');
    }

    let buffer = await response.arrayBuffer();
    let bytes = new Uint8Array(buffer);

    // If an upstream proxy returned an HTML page, retry with the Firebase token header only.
    if (!isValidMp4Payload(bytes) && (response.headers.get('content-type') ?? '').includes('text/html')) {
      const retryResponse = await sendRequest('custom-only');
      if (retryResponse.ok) {
        const retryBuffer = await retryResponse.arrayBuffer();
        const retryBytes = new Uint8Array(retryBuffer);
        if (isValidMp4Payload(retryBytes)) {
          buffer = retryBuffer;
          bytes = retryBytes;
        }
      }
    }

    if (!isValidMp4Payload(bytes)) {
      const contentType = response.headers.get('content-type') ?? 'unknown';
      throw new Error(
        `The server returned an invalid MP4 file (${bytes.length} bytes, type: ${contentType}). WebM remains available as an alternative.`,
      );
    }
    return new Blob([buffer], { type: 'video/mp4' });
  } catch (error) {
    if (controller.signal.aborted) {
      throw new Error('MP4 conversion timed out after 16 minutes. Your WebM recording is still available; please retry with a shorter video or lower resolution.');
    }
    throw error;
  } finally {
    clearTimeout(timeout);
  }
  if (!isValidMp4Payload(bytes)) {
    const contentType = response.headers.get('content-type') ?? 'unknown';
    throw new Error(
      `The server returned an invalid MP4 file (${bytes.length} bytes, type: ${contentType}). WebM remains available as an alternative.`,
    );
  }
  return new Blob([buffer], { type: 'video/mp4' });
}
