import { renderMotionFrameToCanvas } from './motionCanvasEngine';
import { MotionThreeRenderer } from './motionThreeRenderer';
import { getProjectDurationMs } from './motionTimeline';
import type { MotionProject } from './motionTypes';
import type { ExportVideoBitrateMbps } from '../exportCanvas';

export interface MotionExportProgress {
  stage: 'preparing' | 'rendering' | 'encoding';
  framesCompleted: number;
  totalFrames: number;
  percent: number;
  elapsedMs: number;
  etaSeconds: number | null;
  fpsMeasured: number | null;
}

export interface MotionWebmExportOptions {
  bitrateMbps: ExportVideoBitrateMbps;
  imageCache?: Map<string, HTMLImageElement>;
  videoCache?: Map<string, HTMLVideoElement>;
  threeRenderer?: MotionThreeRenderer | null;
  signal?: AbortSignal;
  onProgress?: (progress: MotionExportProgress) => void;
}

function projectNeedsThree(project: MotionProject): boolean {
  return project.scenes.some(scene =>
    scene.layers.some(layer => layer.visible && (layer.kind === 'map-3d' || layer.kind === 'object-3d')),
  );
}

function throwIfAborted(signal?: AbortSignal): void {
  if (signal?.aborted) {
    throw new DOMException('Export cancelled by user.', 'AbortError');
  }
}

/**
 * Offline Motion Studio WebM export using explicit frame timestamps.
 *
 * Each canvas frame is assigned its project-time timestamp and duration by
 * Mediabunny/WebCodecs. Awaiting CanvasSource.add() propagates encoder and
 * muxer backpressure, so frame production cannot outrun the output pipeline.
 */
export async function recordMotionProjectToWebm(
  project: MotionProject,
  options: MotionWebmExportOptions,
): Promise<{ blob: Blob; durationSec: number; totalFrames: number; mimeType: string }> {
  if (typeof VideoEncoder === 'undefined') {
    throw new Error('This browser does not support WebCodecs video encoding. Use the server MP4 export instead.');
  }

  throwIfAborted(options.signal);

  // Keep the encoder out of the initial Motion Studio bundle; load it only for WebM export.
  const {
    BufferTarget,
    CanvasSource,
    Output,
    Quality,
    WebMOutputFormat,
    getFirstEncodableVideoCodec,
  } = await import('mediabunny');

  const startedAt = performance.now();
  const totalDurationMs = Math.max(500, getProjectDurationMs(project));
  const fps = project.fps;
  if (!Number.isFinite(fps) || fps <= 0) {
    throw new Error('The project frame rate is invalid.');
  }

  const totalFrames = Math.max(2, Math.ceil((totalDurationMs / 1000) * fps));
  const frameDurationSec = 1 / fps;
  const durationSec = totalFrames * frameDurationSec;

  options.onProgress?.({
    stage: 'preparing',
    framesCompleted: 0,
    totalFrames,
    percent: 0,
    elapsedMs: 0,
    etaSeconds: null,
    fpsMeasured: null,
  });

  const canvas = document.createElement('canvas');
  canvas.width = project.width;
  canvas.height = project.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not initialize 2D canvas context for Motion Studio export.');
  }

  // Reuse caller's Three.js renderer to avoid allocating a second WebGL context.
  const ownsThree = !options.threeRenderer && projectNeedsThree(project);
  const threeRenderer = options.threeRenderer ?? (ownsThree ? new MotionThreeRenderer() : null);

  const format = new WebMOutputFormat();
  const quality = new Quality({ bitrate: options.bitrateMbps * 1_000_000 });
  const codec = await getFirstEncodableVideoCodec(format.getSupportedVideoCodecs(), {
    width: project.width,
    height: project.height,
    frameRate: fps,
    quality,
  });

  if (!codec) {
    if (ownsThree) threeRenderer?.dispose();
    throw new Error(
      'This browser or device cannot encode a compatible WebM video at this project resolution and frame rate. Use the server MP4 export instead.',
    );
  }

  const target = new BufferTarget();
  const output = new Output({ format, target });
  const videoSource = new CanvasSource(canvas, {
    codec,
    quality,
    latencyMode: 'quality',
    keyFrameInterval: 2,
  });
  output.addVideoTrack(videoSource);

  let outputStarted = false;
  try {
    await output.start();
    outputStarted = true;

    for (let frameIndex = 0; frameIndex < totalFrames; frameIndex += 1) {
      throwIfAborted(options.signal);

      const frameTimeMs = (frameIndex / fps) * 1000;
      renderMotionFrameToCanvas(ctx, project, frameTimeMs, {
        threeRenderer,
        imageCache: options.imageCache,
        videoCache: options.videoCache,
        showSelectionOverlay: false,
      });

      // Explicit timestamps are based only on the project frame index, never wall time.
      await videoSource.add(frameIndex * frameDurationSec, frameDurationSec);
      throwIfAborted(options.signal);

      const elapsedMs = performance.now() - startedAt;
      const completed = frameIndex + 1;
      const pct = Math.min(99, Math.round((completed / totalFrames) * 100));
      const fpsMeasured = elapsedMs > 250 ? completed / (elapsedMs / 1000) : null;
      const remainingFrames = totalFrames - completed;
      const etaSeconds =
        completed >= 6 && fpsMeasured && fpsMeasured > 0.1
          ? Math.max(0, Math.ceil(remainingFrames / fpsMeasured))
          : null;

      if (frameIndex === 0 || completed % Math.max(1, Math.floor(fps / 4)) === 0 || completed === totalFrames) {
        options.onProgress?.({
          stage: 'rendering',
          framesCompleted: completed,
          totalFrames,
          percent: pct,
          elapsedMs: Math.round(elapsedMs),
          etaSeconds,
          fpsMeasured: fpsMeasured ? Math.round(fpsMeasured * 10) / 10 : null,
        });
      }
    }

    throwIfAborted(options.signal);
    videoSource.close();

    options.onProgress?.({
      stage: 'encoding',
      framesCompleted: totalFrames,
      totalFrames,
      percent: 99,
      elapsedMs: Math.round(performance.now() - startedAt),
      etaSeconds: 0,
      fpsMeasured: null,
    });

    await output.finalize();
    const buffer = target.buffer;
    if (!buffer || buffer.byteLength === 0) {
      throw new Error('The WebM encoder completed without producing a video file.');
    }

    const mimeType = await output.getMimeType();
    options.onProgress?.({
      stage: 'encoding',
      framesCompleted: totalFrames,
      totalFrames,
      percent: 100,
      elapsedMs: Math.round(performance.now() - startedAt),
      etaSeconds: 0,
      fpsMeasured: null,
    });

    return {
      blob: new Blob([buffer], { type: mimeType }),
      durationSec: Math.round(durationSec * 1000) / 1000,
      totalFrames,
      mimeType,
    };
  } catch (error) {
    if (outputStarted && output.state !== 'finalized' && output.state !== 'canceled') {
      await output.cancel().catch(() => undefined);
    }
    throw error;
  } finally {
    if (ownsThree) threeRenderer?.dispose();
  }
}
