export type ExportAdvertAsset = {
  url: string;
  kind: 'image' | 'video';
  name: string;
};

export type ExportAdvertMedia = HTMLImageElement | HTMLVideoElement | null;

export async function createExportAdvertMediaElement(
  asset: ExportAdvertAsset | null,
  playVideo = false,
): Promise<ExportAdvertMedia> {
  if (!asset) return null;

  if (asset.kind === 'image') {
    const image = new Image();
    image.decoding = 'async';
    // A cross-origin advert drawn onto the export canvas taints it unless it is
    // fetched in CORS mode. Set this before src so the request includes Origin.
    image.crossOrigin = 'anonymous';
    image.src = asset.url;
    try {
      if (typeof image.decode === 'function') await image.decode();
      else await new Promise<void>((resolve, reject) => {
        image.onload = () => resolve();
        image.onerror = () => reject(new Error('The advert image could not be decoded.'));
      });
    } catch {
      throw new Error('The advert image could not be loaded. Check the file and storage CORS settings, then try again.');
    }
    if (!image.naturalWidth || !image.naturalHeight) {
      throw new Error('The advert image is empty or has invalid dimensions.');
    }
    return image;
  }

  const video = document.createElement('video');
  // Video frames are drawn into the same export canvas as images; they must be
  // fetched with CORS enabled or captureStream() will reject the tainted canvas.
  video.crossOrigin = 'anonymous';
  video.src = asset.url;
  video.muted = true;
  video.loop = true;
  video.playsInline = true;
  video.preload = 'auto';

  try {
    await new Promise<void>((resolve, reject) => {
      if (video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA && video.videoWidth > 0) {
        resolve();
        return;
      }
      const timeout = window.setTimeout(() => {
        cleanup();
        reject(new Error('The advert video took too long to load.'));
      }, 15_000);
      const loaded = () => {
        cleanup();
        resolve();
      };
      const failed = () => {
        cleanup();
        reject(new Error('The advert video could not be loaded. Try an MP4 or WebM file.'));
      };
      const cleanup = () => {
        window.clearTimeout(timeout);
        video.removeEventListener('loadeddata', loaded);
        video.removeEventListener('error', failed);
      };
      video.addEventListener('loadeddata', loaded, { once: true });
      video.addEventListener('error', failed, { once: true });
      video.load();
    });

    if (!video.videoWidth || !video.videoHeight) {
      throw new Error('The advert video has invalid dimensions.');
    }

    if (playVideo) {
      await startExportAdvertVideo(video);
    } else {
      video.pause();
      if (video.currentTime !== 0) {
        await new Promise<void>((resolve, reject) => {
          const timeout = window.setTimeout(() => {
            cleanup();
            reject(new Error('The advert video could not seek to its first frame.'));
          }, 5_000);
          const cleanup = () => {
            window.clearTimeout(timeout);
            video.removeEventListener('seeked', seeked);
            video.removeEventListener('error', failed);
          };
          const seeked = () => {
            cleanup();
            resolve();
          };
          const failed = () => {
            cleanup();
            reject(new Error('The advert video could not seek to its first frame.'));
          };
          video.addEventListener('seeked', seeked, { once: true });
          video.addEventListener('error', failed, { once: true });
          video.currentTime = 0;
        });
      }
    }
    return video;
  } catch (error) {
    disposeExportAdvertMediaElement(video);
    if (error instanceof Error) throw error;
    throw new Error('The advert video could not be prepared for export.');
  }
}

export async function startExportAdvertVideo(video: HTMLVideoElement): Promise<void> {
  try {
    await video.play();
    if (typeof video.requestVideoFrameCallback === 'function') {
      await new Promise<void>(resolve => video.requestVideoFrameCallback(() => resolve()));
    } else if (video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA) {
      await new Promise<void>(resolve => video.addEventListener('loadeddata', () => resolve(), { once: true }));
    }
  } catch {
    throw new Error('The advert video could not start. Use a muted MP4 or WebM file.');
  }
}

export function disposeExportAdvertMediaElement(media: ExportAdvertMedia): void {
  if (!(media instanceof HTMLVideoElement)) return;
  media.pause();
  media.removeAttribute('src');
  media.load();
}
