import type { Message } from '../types';

export const SUPPORTED_VIDEO_MIME_TYPES = [
  'video/mp4',
  'video/webm',
  'video/ogg',
  'video/quicktime',
] as const;

export const SUPPORTED_AUDIO_MIME_TYPES = [
  'audio/mpeg',
  'audio/mp3',
  'audio/wav',
  'audio/x-wav',
  'audio/mp4',
  'audio/x-m4a',
  'audio/m4a',
  'audio/aac',
  'audio/webm',
  'audio/ogg',
] as const;

export const MAX_MEDIA_FILE_BYTES = 25 * 1024 * 1024; // 25 MB

const VIDEO_EXT_TO_MIME: Record<string, NonNullable<Message['videoMimeType']>> = {
  mp4: 'video/mp4',
  m4v: 'video/mp4',
  webm: 'video/webm',
  ogv: 'video/ogg',
  ogg: 'video/ogg',
  mov: 'video/quicktime',
};

const AUDIO_EXT_TO_MIME: Record<string, NonNullable<Message['audioMimeType']>> = {
  mp3: 'audio/mpeg',
  wav: 'audio/wav',
  m4a: 'audio/mp4',
  mp4: 'audio/mp4',
  aac: 'audio/aac',
  webm: 'audio/webm',
  ogg: 'audio/ogg',
  oga: 'audio/ogg',
  opus: 'audio/ogg',
};

export function resolveVideoMimeType(file: Pick<File, 'name' | 'type'>): NonNullable<Message['videoMimeType']> | null {
  const baseType = (file.type || '').split(';')[0].trim().toLowerCase();
  if (
    baseType === 'video/mp4' ||
    baseType === 'video/webm' ||
    baseType === 'video/ogg' ||
    baseType === 'video/quicktime'
  ) {
    return baseType;
  }
  const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
  return VIDEO_EXT_TO_MIME[ext] ?? null;
}

export function resolveAudioMimeType(file: Pick<File, 'name' | 'type'>): NonNullable<Message['audioMimeType']> | null {
  const baseType = (file.type || '').split(';')[0].trim().toLowerCase();
  if (baseType === 'audio/mpeg' || baseType === 'audio/mp3') return 'audio/mpeg';
  if (baseType === 'audio/wav' || baseType === 'audio/x-wav' || baseType === 'audio/wave') return 'audio/wav';
  if (baseType === 'audio/mp4' || baseType === 'audio/x-m4a' || baseType === 'audio/m4a') return 'audio/mp4';
  if (baseType === 'audio/aac' || baseType === 'audio/x-aac') return 'audio/aac';
  if (baseType === 'audio/webm') return 'audio/webm';
  if (baseType === 'audio/ogg' || baseType === 'audio/opus') return 'audio/ogg';
  const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
  return AUDIO_EXT_TO_MIME[ext] ?? null;
}

export function validateVideoFile(file: File, maxBytes = MAX_MEDIA_FILE_BYTES): {
  ok: true;
  mimeType: NonNullable<Message['videoMimeType']>;
  error?: undefined;
} | {
  ok: false;
  error: string;
  mimeType?: undefined;
} {
  if (file.size < 1) {
    return { ok: false, error: 'This video file is empty. Choose a valid MP4, WebM, OGG or MOV video.' };
  }
  if (file.size > maxBytes) {
    const mb = Math.round(maxBytes / (1024 * 1024));
    return { ok: false, error: `Videos must be smaller than ${mb} MB.` };
  }
  const mimeType = resolveVideoMimeType(file);
  if (!mimeType) {
    return { ok: false, error: 'Unsupported video format. Choose an MP4, WebM, OGG or MOV file.' };
  }
  return { ok: true, mimeType };
}

export function validateAudioFile(file: File, maxBytes = MAX_MEDIA_FILE_BYTES): {
  ok: true;
  mimeType: NonNullable<Message['audioMimeType']>;
  error?: undefined;
} | {
  ok: false;
  error: string;
  mimeType?: undefined;
} {
  if (file.size < 1) {
    return { ok: false, error: 'This audio file is empty. Choose a valid audio recording.' };
  }
  if (file.size > maxBytes) {
    const mb = Math.round(maxBytes / (1024 * 1024));
    return { ok: false, error: `Audio files must be smaller than ${mb} MB.` };
  }
  const mimeType = resolveAudioMimeType(file);
  if (!mimeType) {
    return { ok: false, error: 'Unsupported audio format. Choose an MP3, WAV, M4A, AAC, OGG or WebM file.' };
  }
  return { ok: true, mimeType };
}

export interface ExtractedVideoMetadata {
  duration: number;
  width: number;
  height: number;
  thumbnailDataUrl?: string;
}

export function formatMediaDuration(seconds?: number): string {
  const total = Math.max(0, Math.round(Number.isFinite(seconds) ? (seconds ?? 0) : 0));
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

/**
 * Extract duration, intrinsic dimensions, and a crisp thumbnail frame from a
 * local video Blob/File without playing sound or leaving dangling object URLs.
 */
export async function extractVideoMetadata(
  file: Blob,
  maxThumbWidth = 480,
): Promise<ExtractedVideoMetadata> {
  if (typeof document === 'undefined') {
    return { duration: 1, width: 720, height: 1280 };
  }

  const objectUrl = URL.createObjectURL(file);
  const video = document.createElement('video');
  video.muted = true;
  video.playsInline = true;
  video.preload = 'auto';
  video.src = objectUrl;

  try {
    await new Promise<void>((resolve, reject) => {
      const timeout = window.setTimeout(() => {
        cleanup();
        reject(new Error('Could not read video metadata in time. Make sure the file uses a browser-playable codec (H.264 MP4 or VP8/VP9 WebM).'));
      }, 12_000);
      const cleanup = () => {
        window.clearTimeout(timeout);
        video.removeEventListener('loadeddata', onLoaded);
        video.removeEventListener('loadedmetadata', onMeta);
        video.removeEventListener('error', onError);
      };
      const onMeta = () => {
        if (video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA && video.videoWidth > 0) {
          cleanup();
          resolve();
        }
      };
      const onLoaded = () => {
        cleanup();
        resolve();
      };
      const onError = () => {
        cleanup();
        reject(new Error('This video could not be decoded by the browser. Try an H.264 MP4 or WebM video.'));
      };
      video.addEventListener('loadedmetadata', onMeta);
      video.addEventListener('loadeddata', onLoaded, { once: true });
      video.addEventListener('error', onError, { once: true });
      video.load();
    });

    const duration = Number.isFinite(video.duration) && video.duration > 0
      ? Math.max(1, Math.round(video.duration))
      : 1;
    const width = video.videoWidth > 0 ? video.videoWidth : 720;
    const height = video.videoHeight > 0 ? video.videoHeight : 1280;

    // Seek slightly into the video so black fade-in frames do not produce an empty poster.
    const seekTarget = Number.isFinite(video.duration) && video.duration > 0.35
      ? Math.min(0.4, video.duration * 0.15)
      : 0;
    if (seekTarget > 0) {
      await new Promise<void>(resolve => {
        const timeout = window.setTimeout(() => {
          video.removeEventListener('seeked', done);
          resolve();
        }, 2_000);
        const done = () => {
          window.clearTimeout(timeout);
          resolve();
        };
        video.addEventListener('seeked', done, { once: true });
        try {
          video.currentTime = seekTarget;
        } catch {
          window.clearTimeout(timeout);
          resolve();
        }
      });
    }

    let thumbnailDataUrl: string | undefined;
    if (video.videoWidth > 0 && video.videoHeight > 0) {
      const scale = Math.min(1, maxThumbWidth / video.videoWidth);
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(video.videoWidth * scale));
      canvas.height = Math.max(1, Math.round(video.videoHeight * scale));
      const context = canvas.getContext('2d');
      if (context) {
        context.drawImage(video, 0, 0, canvas.width, canvas.height);
        thumbnailDataUrl = canvas.toDataURL('image/jpeg', 0.84);
      }
    }

    return { duration, width, height, thumbnailDataUrl };
  } finally {
    video.pause();
    video.removeAttribute('src');
    video.load();
    URL.revokeObjectURL(objectUrl);
  }
}

/**
 * Resize and compress a custom thumbnail image file into a compact JPEG data URL
 * so custom video thumbnails stay fast and lightweight in project state.
 */
export async function createCompactThumbnailDataUrl(
  file: File,
  maxWidth = 540,
): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Choose a JPG, PNG or WebP image for the video thumbnail.');
  }
  if (file.size < 1 || file.size > 10 * 1024 * 1024) {
    throw new Error('Thumbnail images must be smaller than 10 MB.');
  }
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.decoding = 'async';
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error('Could not load the selected thumbnail image.'));
      img.src = objectUrl;
    });
    if (!img.naturalWidth || !img.naturalHeight) {
      throw new Error('The selected thumbnail image has invalid dimensions.');
    }
    const scale = Math.min(1, maxWidth / img.naturalWidth);
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Could not process the selected thumbnail image.');
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/jpeg', 0.86);
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
