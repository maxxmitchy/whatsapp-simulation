/**
 * Unified FFmpeg / heavy-render concurrency coordinator shared across ALL studio
 * export endpoints (WhatsApp, Gmail, Chrome synchronous /api/exports/mp4 and
 * Motion/background export workers) so a single container never runs competing
 * high-memory encodes simultaneously.
 */

let activeSlots = 0;
const waiters: Array<() => void> = [];

export function getMaxConcurrentFfmpegJobs(): number {
  const raw = Number(process.env.MAX_CONCURRENT_FFMPEG_JOBS ?? 1);
  return Number.isInteger(raw) && raw >= 1 && raw <= 8 ? raw : 1;
}

export function getActiveFfmpegSlots(): number {
  return activeSlots;
}

/**
 * Non-blocking attempt used by synchronous HTTP transcode routes (/api/exports/mp4)
 * that prefer fast 503 retry responses over holding HTTP sockets indefinitely.
 */
export function tryAcquireFfmpegSlot(): (() => void) | null {
  if (activeSlots >= getMaxConcurrentFfmpegJobs()) return null;
  activeSlots += 1;
  let released = false;
  return () => {
    if (released) return;
    released = true;
    activeSlots = Math.max(0, activeSlots - 1);
    const next = waiters.shift();
    if (next) next();
  };
}

/**
 * Async slot acquisition used by background export workers.
 */
export async function acquireFfmpegSlot(signal?: AbortSignal): Promise<() => void> {
  if (signal?.aborted) throw new Error('EXPORT_CANCELLED');
  const immediate = tryAcquireFfmpegSlot();
  if (immediate) return immediate;

  await new Promise<void>((resolve, reject) => {
    const onWake = () => {
      if (signal) signal.removeEventListener('abort', onAbort);
      resolve();
    };
    const onAbort = () => {
      const idx = waiters.indexOf(onWake);
      if (idx >= 0) waiters.splice(idx, 1);
      reject(new Error('EXPORT_CANCELLED'));
    };
    waiters.push(onWake);
    if (signal) signal.addEventListener('abort', onAbort, { once: true });
  });

  // Re-check loop in case another caller took the slot first
  return acquireFfmpegSlot(signal);
}
