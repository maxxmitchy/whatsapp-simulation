import { renderPrankOfflineAudioBuffer } from './prankAudioEngine';
import {
  PRANK_CANVAS_HEIGHT,
  PRANK_CANVAS_WIDTH,
  preloadPrankProjectImages,
  renderPrankFrame,
} from './prankCanvasRenderer';
import { compilePrankTimeline } from './prankTimeline';
import type { PrankReelProject } from './prankTypes';
import { apiUrl } from '../../services/apiUrl';

export type PrankExportQuality = '1080p' | '720p';

export type PrankExportProgress = {
  stage: 'preparing' | 'rendering' | 'transcoding' | 'done';
  percent: number;
  label: string;
};

export type PrankExportResult = {
  blob: Blob;
  filename: string;
  mimeType: string;
  format: 'mp4' | 'webm';
  durationSec: number;
  width: number;
  height: number;
};

function sanitizeFilename(title: string): string {
  const slug = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return slug || 'imessage-prank-reel';
}

export async function exportPrankReelVideo(
  project: PrankReelProject,
  options: {
    quality?: PrankExportQuality;
    fps?: number;
    preferMp4?: boolean;
    authToken?: string;
    signal?: AbortSignal;
    onProgress?: (progress: PrankExportProgress) => void;
  } = {},
): Promise<PrankExportResult> {
  if (typeof VideoEncoder === 'undefined') {
    throw new Error('This browser does not support WebCodecs video encoding. Please use Chrome, Edge, or Safari 16.4+.');
  }

  const quality = options.quality ?? '1080p';
  const width = quality === '720p' ? 720 : PRANK_CANVAS_WIDTH;
  const height = quality === '720p' ? 1280 : PRANK_CANVAS_HEIGHT;
  const fps = options.fps ?? 30;
  const preferMp4 = options.preferMp4 !== false;

  options.onProgress?.({ stage: 'preparing', percent: 3, label: 'Loading photos & audio…' });

  const compiled = compilePrankTimeline(project);
  const images = await preloadPrankProjectImages(project);
  if (typeof document !== 'undefined' && document.fonts?.ready) {
    await document.fonts.ready.catch(() => undefined);
  }

  if (options.signal?.aborted) throw new Error('Export cancelled.');

  const audioBuffer = await renderPrankOfflineAudioBuffer(compiled, 48_000).catch(() => null);
  if (options.signal?.aborted) throw new Error('Export cancelled.');

  const {
    AudioBufferSource,
    BufferTarget,
    CanvasSource,
    Mp4OutputFormat,
    Output,
    Quality,
    WebMOutputFormat,
    getFirstEncodableAudioCodec,
    getFirstEncodableVideoCodec,
  } = await import('mediabunny');

  const bitrate = quality === '720p' ? 6_000_000 : 12_000_000;
  const videoQuality = new Quality({ bitrate });

  // Try direct browser H.264/AAC MP4 first (fastest & native Instagram/TikTok format!)
  let formatMode: 'mp4' | 'webm' = 'webm';
  let outputFormat: InstanceType<typeof Mp4OutputFormat> | InstanceType<typeof WebMOutputFormat>;
  let videoCodec: Awaited<ReturnType<typeof getFirstEncodableVideoCodec>> = null;
  let audioCodec: Awaited<ReturnType<typeof getFirstEncodableAudioCodec>> = null;

  if (preferMp4) {
    const mp4Fmt = new Mp4OutputFormat({ fastStart: 'in-memory' });
    const mp4Video = await getFirstEncodableVideoCodec(mp4Fmt.getSupportedVideoCodecs(), {
      width,
      height,
      frameRate: fps,
      quality: videoQuality,
    });
    let mp4Audio: Awaited<ReturnType<typeof getFirstEncodableAudioCodec>> = null;
    if (audioBuffer && typeof AudioEncoder !== 'undefined') {
      mp4Audio = await getFirstEncodableAudioCodec(mp4Fmt.getSupportedAudioCodecs(), {
        numberOfChannels: audioBuffer.numberOfChannels,
        sampleRate: audioBuffer.sampleRate,
        quality: new Quality({ bitrate: 160_000 }),
      });
    }
    if (mp4Video && (!audioBuffer || mp4Audio)) {
      formatMode = 'mp4';
      outputFormat = mp4Fmt;
      videoCodec = mp4Video;
      audioCodec = mp4Audio;
    }
  }

  if (!videoCodec) {
    const webmFmt = new WebMOutputFormat();
    const webmVideo = await getFirstEncodableVideoCodec(webmFmt.getSupportedVideoCodecs(), {
      width,
      height,
      frameRate: fps,
      quality: videoQuality,
    });
    if (!webmVideo) {
      throw new Error('No compatible video codec is available in this browser for 9:16 export.');
    }
    let webmAudio: Awaited<ReturnType<typeof getFirstEncodableAudioCodec>> = null;
    if (audioBuffer && typeof AudioEncoder !== 'undefined') {
      webmAudio = await getFirstEncodableAudioCodec(webmFmt.getSupportedAudioCodecs(), {
        numberOfChannels: audioBuffer.numberOfChannels,
        sampleRate: audioBuffer.sampleRate,
        quality: new Quality({ bitrate: 160_000 }),
      });
    }
    formatMode = 'webm';
    outputFormat = webmFmt;
    videoCodec = webmVideo;
    audioCodec = webmAudio;
  }

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Could not initialize 2D canvas context for 9:16 export.');

  const target = new BufferTarget();
  const output = new Output({ format: outputFormat!, target });
  const videoSource = new CanvasSource(canvas, {
    codec: videoCodec,
    quality: videoQuality,
    latencyMode: 'quality',
    keyFrameInterval: 2,
  });
  output.addVideoTrack(videoSource, { frameRate: fps });

  let audioSource: InstanceType<typeof AudioBufferSource> | null = null;
  if (audioBuffer && audioCodec) {
    audioSource = new AudioBufferSource({
      codec: audioCodec,
      quality: new Quality({ bitrate: 160_000 }),
    });
    output.addAudioTrack(audioSource);
  }

  await output.start();

  const totalFrames = Math.max(2, Math.ceil((compiled.totalDurationMs / 1000) * fps));
  const frameDurationSec = 1 / fps;

  for (let frameIdx = 0; frameIdx < totalFrames; frameIdx += 1) {
    if (options.signal?.aborted) {
      throw new Error('Export cancelled.');
    }
    const timestampSec = frameIdx * frameDurationSec;
    const timeMs = timestampSec * 1000;
    renderPrankFrame(ctx, compiled, timeMs, images);
    await videoSource.add(timestampSec, frameDurationSec, {
      keyFrame: frameIdx % (fps * 2) === 0,
    });

    if (frameIdx % 6 === 0 || frameIdx === totalFrames - 1) {
      const renderRatio = (frameIdx + 1) / totalFrames;
      const maxPct = formatMode === 'mp4' ? 95 : 78;
      options.onProgress?.({
        stage: 'rendering',
        percent: Math.round(8 + renderRatio * (maxPct - 8)),
        label: `Rendering frame ${frameIdx + 1} / ${totalFrames} (${width}×${height})…`,
      });
    }
  }

  videoSource.close();
  if (audioSource && audioBuffer) {
    await audioSource.add(audioBuffer);
    audioSource.close();
  }
  await output.finalize();

  const buffer = target.buffer;
  if (!buffer) throw new Error('Export completed without producing video output.');

  const baseName = sanitizeFilename(project.title);
  const durationSec = compiled.totalDurationMs / 1000;

  if (formatMode === 'mp4') {
    const blob = new Blob([buffer], { type: 'video/mp4' });
    options.onProgress?.({ stage: 'done', percent: 100, label: 'Ready for Instagram Reels & TikTok!' });
    return {
      blob,
      filename: `${baseName}-9x16.mp4`,
      mimeType: 'video/mp4',
      format: 'mp4',
      durationSec,
      width,
      height,
    };
  }

  // If browser encoded WebM and user wants MP4, transcode cleanly via our isolated server FFmpeg endpoint
  const webmBlob = new Blob([buffer], { type: 'video/webm' });
  if (preferMp4) {
    options.onProgress?.({ stage: 'transcoding', percent: 84, label: 'Converting to Instagram/TikTok MP4 (H.264 + AAC)…' });
    try {
      const headers: Record<string, string> = {
        'Content-Type': 'video/webm',
        'X-Export-Bitrate-Mbps': quality === '720p' ? '8' : '12',
      };
      if (options.authToken) {
        headers.Authorization = `Bearer ${options.authToken}`;
      }
      const response = await fetch(apiUrl('/api/imessage-prank/transcode-mp4'), {
        method: 'POST',
        headers,
        body: webmBlob,
        signal: options.signal,
      });
      if (response.ok) {
        const mp4Blob = await response.blob();
        if (mp4Blob.size > 0) {
          options.onProgress?.({ stage: 'done', percent: 100, label: 'Ready for Instagram Reels & TikTok!' });
          return {
            blob: mp4Blob,
            filename: `${baseName}-9x16.mp4`,
            mimeType: 'video/mp4',
            format: 'mp4',
            durationSec,
            width,
            height,
          };
        }
      }
    } catch {
      // Fall back gracefully to WebM if server transcode is unavailable
    }
  }

  options.onProgress?.({ stage: 'done', percent: 100, label: '9:16 Video exported!' });
  return {
    blob: webmBlob,
    filename: `${baseName}-9x16.webm`,
    mimeType: 'video/webm',
    format: 'webm',
    durationSec,
    width,
    height,
  };
}
