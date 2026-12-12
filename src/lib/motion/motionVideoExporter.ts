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

function chooseSupportedWebmMime(): string {
  const candidates = [
    'video/webm;codecs=vp9',
    'video/webm;codecs=vp8',
    'video/webm',
  ];
  if (typeof MediaRecorder !== 'undefined' && typeof MediaRecorder.isTypeSupported === 'function') {
    for (const mime of candidates) {
      if (MediaRecorder.isTypeSupported(mime)) return mime;
    }
  }
  return 'video/webm';
}

function projectNeedsThree(project: MotionProject): boolean {
  return project.scenes.some(scene =>
    scene.layers.some(layer => layer.visible && (layer.kind === 'map-3d' || layer.kind === 'object-3d')),
  );
}

/**
 * Deterministic client-side Motion Studio WebM recorder (used for optional local WebM download).
 * Reuses an existing Three.js WebGL context when provided to avoid duplicating GPU memory on mobile.
 */
export async function recordMotionProjectToWebm(
  project: MotionProject,
  options: MotionWebmExportOptions,
): Promise<{ blob: Blob; durationSec: number; totalFrames: number; mimeType: string }> {
  if (typeof MediaRecorder === 'undefined') {
    throw new Error('This browser does not support video recording (MediaRecorder unavailable).');
  }

  const startedAt = performance.now();
  const totalDurationMs = Math.max(500, getProjectDurationMs(project));
  const fps = project.fps;
  const totalFrames = Math.max(2, Math.ceil((totalDurationMs / 1000) * fps));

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

  // Reuse caller's Three.js renderer if supplied so we never hold two WebGL contexts on mobile
  const ownsThree = !options.threeRenderer && projectNeedsThree(project);
  const threeRenderer = options.threeRenderer ?? (ownsThree ? new MotionThreeRenderer() : null);

  const mimeType = chooseSupportedWebmMime();
  const stream = canvas.captureStream(fps);
  const recorder = new MediaRecorder(stream, {
    mimeType,
    videoBitsPerSecond: options.bitrateMbps * 1_000_000,
  });

  const chunks: Blob[] = [];
  recorder.ondataavailable = event => {
    if (event.data && event.data.size > 0) chunks.push(event.data);
  };

  const stoppedPromise = new Promise<Blob>((resolve, reject) => {
    recorder.onstop = () => resolve(new Blob(chunks, { type: mimeType }));
    recorder.onerror = event => reject(new Error(`Recording error: ${String((event as { error?: { message?: string } }).error?.message ?? 'unknown')}`));
  });

  const frameDurationMs = 1000 / fps;
  recorder.start(500);

  try {
    for (let frameIndex = 0; frameIndex < totalFrames; frameIndex += 1) {
      if (options.signal?.aborted) {
        if (recorder.state !== 'inactive') recorder.stop();
        throw new DOMException('Export cancelled by user.', 'AbortError');
      }

      const frameTimeMs = Math.min(totalDurationMs, (frameIndex / fps) * 1000);
      renderMotionFrameToCanvas(ctx, project, frameTimeMs, {
        threeRenderer,
        imageCache: options.imageCache,
        videoCache: options.videoCache,
        showSelectionOverlay: false,
      });

      const track = stream.getVideoTracks()[0] as (MediaStreamTrack & { requestFrame?: () => void }) | undefined;
      track?.requestFrame?.();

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

      const targetElapsed = completed * frameDurationMs;
      const waitMs = Math.max(4, Math.min(frameDurationMs, targetElapsed - (performance.now() - startedAt)));
      await new Promise<void>(resolve => {
        window.setTimeout(resolve, waitMs);
      });
    }

    options.onProgress?.({
      stage: 'encoding',
      framesCompleted: totalFrames,
      totalFrames,
      percent: 100,
      elapsedMs: Math.round(performance.now() - startedAt),
      etaSeconds: 0,
      fpsMeasured: null,
    });

    if (recorder.state !== 'inactive') {
      recorder.stop();
    }
    const blob = await stoppedPromise;
    return {
      blob,
      durationSec: Math.round((totalDurationMs / 1000) * 100) / 100,
      totalFrames,
      mimeType,
    };
  } finally {
    chunks.length = 0;
    stream.getTracks().forEach(t => t.stop());
    if (ownsThree && threeRenderer) {
      threeRenderer.dispose();
    }
  }
}
