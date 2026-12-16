import type { BrowserProject } from '../lib/browserProject';
import type { ExportProjectSettings } from '../lib/exportProjectDefaults';
import { apiUrl } from './apiUrl';
import { getFreshIdToken, type FirebaseSession } from './firebaseRest';

export type ChromiumRenderAdvertSource = {
  url: string;
  name: string;
  kind: 'image' | 'video';
  mimeType: string;
  size: number;
};

export type ChromiumRenderAdvertPayload = {
  name: string;
  kind: 'image' | 'video';
  mimeType: string;
  size: number;
  base64: string;
};

async function encodeAdvertAsset(asset: ChromiumRenderAdvertSource): Promise<ChromiumRenderAdvertPayload> {
  if (!Number.isInteger(asset.size) || asset.size < 1 || asset.size > 25 * 1024 * 1024) {
    throw new Error('Advert assets must be 25 MB or smaller before Chromium rendering.');
  }
  const allowedMimeTypes = new Set([
    'image/png', 'image/jpeg', 'image/webp',
    'video/mp4', 'video/webm', 'video/quicktime',
  ]);
  if (!allowedMimeTypes.has(asset.mimeType) ||
      (asset.kind === 'image' && !asset.mimeType.startsWith('image/')) ||
      (asset.kind === 'video' && !asset.mimeType.startsWith('video/'))) {
    throw new Error('The saved advert has an unsupported media type for Chromium rendering.');
  }

  const response = await fetch(asset.url, { mode: 'cors', signal: AbortSignal.timeout(30_000) });
  if (!response.ok) throw new Error('The saved advert could not be fetched for Chromium rendering.');
  const blob = await response.blob();
  if (blob.size !== asset.size || blob.size > 25 * 1024 * 1024) {
    throw new Error('The fetched advert does not match the saved project asset size.');
  }

  const bytes = new Uint8Array(await blob.arrayBuffer());
  let binary = '';
  const chunkSize = 0x8000;
  for (let offset = 0; offset < bytes.length; offset += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(offset, Math.min(offset + chunkSize, bytes.length)));
  }
  return {
    name: asset.name,
    kind: asset.kind,
    mimeType: asset.mimeType,
    size: bytes.byteLength,
    base64: btoa(binary),
  };
}

export async function renderBrowserProjectWithChromium(
  project: BrowserProject,
  settings: Pick<ExportProjectSettings, 'ratio' | 'resolution'>,
  session: FirebaseSession,
  advertAsset: ChromiumRenderAdvertSource | null = null,
): Promise<Blob> {
  const token = await getFreshIdToken(session);
  const renderProject: BrowserProject = {
    ...project,
    exportSettings: {
      ...project.exportSettings,
      ratio: settings.ratio,
      resolution: settings.resolution,
    },
  };
  const savedAdvert = renderProject.exportSettings.advertAsset;
  if (savedAdvert && !advertAsset) {
    throw new Error('The saved advert is still loading. Wait for it to finish restoring before exporting.');
  }
  if (!savedAdvert && advertAsset) {
    throw new Error('The advert preview does not belong to the current browser project.');
  }
  if (savedAdvert && advertAsset && (
    savedAdvert.name !== advertAsset.name ||
    savedAdvert.kind !== advertAsset.kind ||
    savedAdvert.mimeType !== advertAsset.mimeType ||
    savedAdvert.size !== advertAsset.size
  )) {
    throw new Error('The restored advert asset does not match the current browser project.');
  }

  const encodedAdvert = advertAsset ? await encodeAdvertAsset(advertAsset) : null;
  const response = await fetch(apiUrl('/api/exports/browser-video'), {
    method: 'POST',
    headers: {
      Authorization: 'Bearer ' + token,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      project: renderProject,
      ratio: settings.ratio,
      resolution: settings.resolution,
      advertAsset: encodedAdvert,
    }),
    signal: AbortSignal.timeout(240_000),
  });
  if (!response.ok) {
    const error = await response.json().catch(() => ({})) as { error?: string; message?: string };
    throw new Error(error.message ?? error.error ?? 'Dedicated Chromium rendering failed.');
  }
  const video = await response.blob();
  if (!video.size || (video.type && !video.type.includes('video/webm'))) {
    throw new Error('The Chromium renderer returned an invalid WebM file.');
  }
  return video;
}
