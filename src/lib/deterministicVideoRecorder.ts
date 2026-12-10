export interface DeterministicTimelineSegment<TFrame = HTMLCanvasElement> {
  sourceFrame: TFrame;
  durationMs: number;
}

export interface DeterministicAudioCue {
  buffer: AudioBuffer;
  startMs: number;
}

export interface DeduplicatedTimelineWindow {
  timestampMs: number;
  durationMs: number;
  stateKey: string;
}

export interface DeterministicVideoRecordOptions {
  segments: DeterministicTimelineSegment<HTMLCanvasElement>[];
  width: number;
  height: number;
  fps: number;
  mimeType: string;
  videoBitsPerSecond: number;
  audioBitsPerSecond?: number;
  audioContext?: AudioContext | null;
  includeAudioTrack?: boolean;
  audioCues?: DeterministicAudioCue[];
  audioLeadInMs?: number;
  hasDynamicBackground?: boolean;
  renderFrame: (
    sourceFrame: HTMLCanvasElement,
    outputCanvas: HTMLCanvasElement,
    outputContext: CanvasRenderingContext2D,
    elapsedMs: number,
  ) => void;
  onProgress?: (fraction: number, elapsedMs: number, totalDurationMs: number) => void;
  shouldCancel?: () => boolean;
  onRecorderCreated?: (recorder: MediaRecorder) => void;
  onPlaybackStart?: () => Promise<void> | void;
}

export interface DeterministicVideoRecordResult {
  blob: Blob;
  renderedFrames: number;
  actualDurationMs: number;
  expectedDurationMs: number;
  canceled: boolean;
}

/**
 * Sum the authored duration of all deterministic timeline segments.
 */
export function getDeterministicTimelineDurationMs<TFrame>(
  segments: ReadonlyArray<DeterministicTimelineSegment<TFrame>>,
): number {
  let total = 0;
  for (const segment of segments) {
    if (Number.isFinite(segment.durationMs) && segment.durationMs > 0) {
      total += segment.durationMs;
    }
  }
  return total;
}

/**
 * Resolve which pre-captured timeline segment should be displayed at elapsedMs.
 */
export function resolveDeterministicSegmentAtTime<TFrame>(
  segments: ReadonlyArray<DeterministicTimelineSegment<TFrame>>,
  elapsedMs: number,
): DeterministicTimelineSegment<TFrame> {
  if (!segments.length) {
    throw new Error('Cannot resolve a video frame from an empty deterministic timeline.');
  }
  const clamped = Math.max(0, elapsedMs);
  let cursor = 0;
  for (let index = 0; index < segments.length; index += 1) {
    const segment = segments[index];
    const duration = Math.max(0, segment.durationMs);
    if (clamped < cursor + duration || index === segments.length - 1) {
      return segment;
    }
    cursor += duration;
  }
  return segments[segments.length - 1];
}

/**
 * Collapse consecutive timestamps that share the same visual state key into
 * single capture windows while preserving exact authored durations.
 */
export function deduplicateTimelineTimestamps(
  timestampsMs: ReadonlyArray<number>,
  totalDurationMs: number,
  getStateKey: (timestampMs: number, index: number) => string,
): DeduplicatedTimelineWindow[] {
  if (!timestampsMs.length) return [];
  const windows: DeduplicatedTimelineWindow[] = [];
  for (let index = 0; index < timestampsMs.length; index += 1) {
    const startMs = Math.max(0, timestampsMs[index]);
    const nextMs = index + 1 < timestampsMs.length
      ? Math.max(startMs, timestampsMs[index + 1])
      : Math.max(startMs, totalDurationMs);
    const stepDurationMs = Math.max(1, nextMs - startMs);
    const stateKey = getStateKey(startMs, index);
    const previous = windows[windows.length - 1];
    if (previous && previous.stateKey === stateKey) {
      previous.durationMs += stepDurationMs;
    } else {
      windows.push({
        timestampMs: startMs,
        durationMs: stepDurationMs,
        stateKey,
      });
    }
  }
  return windows;
}

/**
 * Phase 2 deterministic real-time video encoder.
 *
 * All slow DOM rasterization (html2canvas) MUST complete before calling this
 * function. During MediaRecorder playback, each frame performs only a fast 2D
 * canvas drawImage composite (< 2ms), guaranteeing:
 *   1. Exact authored duration (zero wall-clock stretch from html2canvas).
 *   2. Steady target FPS (30 FPS WhatsApp, 15 FPS Chrome) with micro-pulse
 *      refresh so Chromium never stalls on static holds.
 *   3. Full-duration synchronized audio track when includeAudioTrack is true,
 *      backed by a continuous silent keep-alive AudioNode so Opus/AAC streams
 *      never truncate prematurely after ~1.9s on silent/sparse timelines.
 */
export async function recordDeterministicTimelineToWebm(
  options: DeterministicVideoRecordOptions,
): Promise<DeterministicVideoRecordResult> {
  const {
    segments,
    width,
    height,
    fps,
    mimeType,
    videoBitsPerSecond,
    audioBitsPerSecond = 192_000,
    audioContext = null,
    includeAudioTrack = false,
    audioCues = [],
    audioLeadInMs = 0,
    hasDynamicBackground = false,
    renderFrame,
    onProgress,
    shouldCancel,
    onRecorderCreated,
    onPlaybackStart,
  } = options;

  if (!segments.length) {
    throw new Error('Cannot encode a video with zero captured frames.');
  }
  const totalDurationMs = Math.max(250, getDeterministicTimelineDurationMs(segments));
  const safeFps = Math.max(1, Math.min(60, Math.round(fps)));
  const frameIntervalMs = 1000 / safeFps;

  const outputCanvas = document.createElement('canvas');
  outputCanvas.width = width;
  outputCanvas.height = height;
  const outputContext = outputCanvas.getContext('2d', { alpha: false });
  if (!outputContext) {
    throw new Error('Could not create the deterministic video composition canvas.');
  }

  // Paint the first frame before attaching captureStream so frame 0 is never blank.
  renderFrame(segments[0].sourceFrame, outputCanvas, outputContext, 0);

  // Prefer manual frame-push captureStream(0) when CanvasCaptureMediaStreamTrack.requestFrame
  // is supported. This prevents Chromium's internal auto-capture timer from double-capturing
  // frames alongside our explicit loop, which previously saturated the encoder on 4K exports.
  let canvasStream = outputCanvas.captureStream(0);
  let videoTrack = canvasStream.getVideoTracks()[0];
  const supportsManualRequestFrame = Boolean(
    videoTrack && typeof (videoTrack as MediaStreamTrack & { requestFrame?: () => void }).requestFrame === 'function',
  );
  if (!supportsManualRequestFrame) {
    canvasStream.getTracks().forEach(track => track.stop());
    canvasStream = outputCanvas.captureStream(safeFps);
    videoTrack = canvasStream.getVideoTracks()[0];
  }
  if (!videoTrack) {
    canvasStream.getTracks().forEach(track => track.stop());
    throw new Error('The browser could not create a video capture track.');
  }
  const requestTrackFrame = () => {
    const trackWithRequest = videoTrack as MediaStreamTrack & { requestFrame?: () => void };
    if (typeof trackWithRequest.requestFrame === 'function') {
      try {
        trackWithRequest.requestFrame();
      } catch {
        // Ignore if the track has already ended.
      }
    }
  };

  let audioDestination: MediaStreamAudioDestinationNode | null = null;
  let keepAliveSource: ConstantSourceNode | OscillatorNode | null = null;
  let keepAliveGain: GainNode | null = null;
  const scheduledSources: AudioBufferSourceNode[] = [];
  let combinedStream: MediaStream = canvasStream;

  const cleanupStreams = () => {
    for (const source of scheduledSources) {
      try { source.stop(); } catch { /* Already stopped. */ }
      try { source.disconnect(); } catch { /* Already disconnected. */ }
    }
    if (keepAliveSource) {
      try { keepAliveSource.stop(); } catch { /* Already stopped. */ }
      try { keepAliveSource.disconnect(); } catch { /* Already disconnected. */ }
      keepAliveSource = null;
    }
    if (keepAliveGain) {
      try { keepAliveGain.disconnect(); } catch { /* Already disconnected. */ }
      keepAliveGain = null;
    }
    canvasStream.getTracks().forEach(track => track.stop());
    audioDestination?.stream.getTracks().forEach(track => track.stop());
  };

  try {
    if (includeAudioTrack && audioContext) {
      if (audioContext.state === 'suspended') {
        await audioContext.resume().catch(() => undefined);
      }
      audioDestination = audioContext.createMediaStreamDestination();
      // Feed a continuous zero-gain signal into the MediaStreamAudioDestination
      // for the entire duration of recording so Chromium's Opus encoder emits
      // continuous audio packets rather than truncating the audio stream early.
      keepAliveGain = audioContext.createGain();
      keepAliveGain.gain.setValueAtTime(0, audioContext.currentTime);
      keepAliveGain.connect(audioDestination);
      if (typeof audioContext.createConstantSource === 'function') {
        const constant = audioContext.createConstantSource();
        constant.offset.setValueAtTime(0, audioContext.currentTime);
        constant.connect(keepAliveGain);
        constant.start();
        keepAliveSource = constant;
      } else {
        const osc = audioContext.createOscillator();
        osc.frequency.setValueAtTime(440, audioContext.currentTime);
        osc.connect(keepAliveGain);
        osc.start();
        keepAliveSource = osc;
      }

      combinedStream = new MediaStream([
        ...canvasStream.getVideoTracks(),
        ...audioDestination.stream.getAudioTracks(),
      ]);
    }

    const recorderOptions: MediaRecorderOptions = {
      mimeType,
      videoBitsPerSecond,
    };
    if (includeAudioTrack && audioDestination) {
      recorderOptions.audioBitsPerSecond = audioBitsPerSecond;
    }
    const recorder = new MediaRecorder(combinedStream, recorderOptions);
    onRecorderCreated?.(recorder);

    const chunks: Blob[] = [];
    const stoppedPromise = new Promise<Blob>((resolve, reject) => {
      recorder.ondataavailable = event => {
        if (event.data && event.data.size > 0) chunks.push(event.data);
      };
      recorder.onerror = () => {
        reject(new Error('The browser video recorder reported an encoding error.'));
      };
      recorder.onstop = () => {
        const blob = new Blob(chunks, { type: recorder.mimeType || mimeType });
        if (!blob.size) {
          reject(new Error('The video recorder produced no data.'));
        } else {
          resolve(blob);
        }
      };
    });
    void stoppedPromise.catch(() => undefined);

    recorder.start(250);
    const playbackStartedAt = performance.now();

    if (includeAudioTrack && audioContext && audioDestination && audioCues.length > 0) {
      const audioStartBase = audioContext.currentTime + Math.max(0, audioLeadInMs) / 1000;
      for (const cue of audioCues) {
        const source = audioContext.createBufferSource();
        source.buffer = cue.buffer;
        source.connect(audioDestination);
        source.start(audioStartBase + Math.max(0, cue.startMs) / 1000);
        scheduledSources.push(source);
      }
    }

    if (onPlaybackStart) {
      await onPlaybackStart();
    }

    let renderedFrames = 0;
    let canceled = false;
    let lastRenderedSourceFrame: HTMLCanvasElement | null = segments[0].sourceFrame;

    const paintAtElapsed = (elapsedMs: number) => {
      const segment = resolveDeterministicSegmentAtTime(segments, elapsedMs);
      if (hasDynamicBackground || segment.sourceFrame !== lastRenderedSourceFrame) {
        renderFrame(segment.sourceFrame, outputCanvas, outputContext, elapsedMs);
        lastRenderedSourceFrame = segment.sourceFrame;
      }
      // Toggle a 1x1 imperceptible corner pixel difference so Chromium's
      // MediaStreamTrack emits a steady target-FPS cadence even on static holds
      // without re-running expensive shadowBlur recomposition on every tick.
      outputContext.save();
      outputContext.globalCompositeOperation = 'difference';
      outputContext.fillStyle = '#010101';
      outputContext.fillRect(0, 0, 1, 1);
      outputContext.restore();
      requestTrackFrame();
      renderedFrames += 1;
      onProgress?.(Math.min(1, elapsedMs / totalDurationMs), elapsedMs, totalDurationMs);
    };

    paintAtElapsed(0);

    await new Promise<void>(resolve => {
      let frameIndex = 1;
      let timerId: number | null = null;
      const tick = () => {
        if (shouldCancel?.()) {
          canceled = true;
          if (timerId !== null) window.clearTimeout(timerId);
          resolve();
          return;
        }
        const elapsedMs = performance.now() - playbackStartedAt;
        if (elapsedMs >= totalDurationMs) {
          paintAtElapsed(totalDurationMs);
          if (timerId !== null) window.clearTimeout(timerId);
          resolve();
          return;
        }
        paintAtElapsed(elapsedMs);
        const nowAfterPaint = performance.now() - playbackStartedAt;
        frameIndex = Math.max(frameIndex + 1, Math.floor(nowAfterPaint / frameIntervalMs) + 1);
        const nextTargetMs = Math.min(totalDurationMs, frameIndex * frameIntervalMs);
        const delayMs = Math.max(1, nextTargetMs - nowAfterPaint);
        timerId = window.setTimeout(tick, delayMs);
      };
      timerId = window.setTimeout(tick, Math.max(1, frameIntervalMs));
    });

    const actualDurationMs = Math.max(1, performance.now() - playbackStartedAt);
    if (recorder.state !== 'inactive') {
      recorder.stop();
    }
    const blob = await stoppedPromise;
    return {
      blob,
      renderedFrames,
      actualDurationMs,
      expectedDurationMs: totalDurationMs,
      canceled,
    };
  } finally {
    cleanupStreams();
  }
}
