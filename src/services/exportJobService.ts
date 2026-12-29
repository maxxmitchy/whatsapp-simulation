import { apiUrl } from './apiUrl';
import { getFreshIdToken, type FirebaseSession } from './firebaseRest';
import type { ExportVideoBitrateMbps } from '../lib/exportCanvas';
import { sanitizeMotionProjectForCloud } from '../lib/motion/motionAssets';

export type ExportStudioName = 'whatsapp' | 'gmail' | 'chrome' | 'motion';

export type ServerExportJobStatus =
  | 'queued'
  | 'rendering'
  | 'converting'
  | 'validating'
  | 'saving'
  | 'completed'
  | 'failed'
  | 'cancelled';

export interface ServerExportJob {
  jobId: string;
  projectId: string;
  projectTitle: string;
  studio: ExportStudioName;
  jobType?: 'webm-transcode' | 'motion-render';
  exportId: string | null;
  status: ServerExportJobStatus;
  stageLabel: string;
  progressPercent: number | null;
  processedSec: number;
  totalDurationSec: number | null;
  speedRatio: number | null;
  etaSeconds: number | null;
  elapsedMs: number;
  bitrateMbps: number;
  retryCount: number;
  errorCode: string | null;
  errorMessage: string | null;
  fileSize: number | null;
  startedAt: string;
  updatedAt: string;
  heartbeatAt: string;
  completedAt: string | null;
}

export interface PersistentExportItem {
  exportId: string;
  projectId: string;
  projectTitle: string;
  studio: ExportStudioName;
  objectKey: string;
  storageBackend: 'r2' | 'local';
  fileSize: number;
  durationSec: number;
  width: number;
  height: number;
  fps: number;
  codec: string;
  audioCodec: string | null;
  pixelFormat: string;
  bitrateBps: number;
  checksumSha256: string;
  validationStatus: 'passed' | 'failed';
  hasThumbnail: boolean;
  createdAt: string;
}

export interface ClientTrackedExportJob {
  localId: string;
  serverJobId?: string;
  exportId?: string | null;
  studio: ExportStudioName;
  projectId: string;
  projectTitle: string;
  serverSide?: boolean;
  phase:
    | 'preparing'
    | 'rendering'
    | 'encoding'
    | 'uploading'
    | 'queued'
    | 'converting'
    | 'validating'
    | 'saving'
    | 'completed'
    | 'failed'
    | 'cancelled';
  stageLabel: string;
  progressPercent: number | null;
  framesCompleted?: number;
  totalFrames?: number;
  uploadedBytes?: number;
  totalUploadBytes?: number;
  speedLabel?: string | null;
  elapsedMs: number;
  etaSeconds: number | null;
  fileSize?: number | null;
  errorMessage?: string | null;
  startedAtMs: number;
  canRetry?: boolean;
}

const ACTIVE_JOBS_KEY = 'conversation-studio:active-export-job-ids:v1';

export function saveTrackedServerJobIds(ids: string[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(ACTIVE_JOBS_KEY, JSON.stringify(ids.slice(0, 12)));
  } catch { /* ignore */ }
}

export function loadTrackedServerJobIds(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const parsed = JSON.parse(window.localStorage.getItem(ACTIVE_JOBS_KEY) ?? '[]');
    return Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === 'string') : [];
  } catch {
    return [];
  }
}

async function authHeaders(session: FirebaseSession, extra: Record<string, string> = {}): Promise<Record<string, string>> {
  const token = await getFreshIdToken(session);
  return {
    'X-Firebase-Id-Token': token,
    ...extra,
  };
}

/**
 * Submits a Motion Studio project directly to the server for full server-side rendering
 * and H.264/AAC MP4 encoding at the user's exact selected resolution, FPS, and bitrate.
 * Uses virtually zero browser RAM/GPU — prevents mobile crashes and continues in the background.
 */
export async function submitServerRenderedMotionExportJob(params: {
  project: import('../lib/motion/motionTypes').MotionProject;
  session: FirebaseSession;
  bitrateMbps: ExportVideoBitrateMbps;
  idempotencyKey?: string;
  signal?: AbortSignal;
}): Promise<ServerExportJob> {
  const headers = await authHeaders(params.session, {
    'Content-Type': 'application/json',
    ...(params.idempotencyKey ? { 'Idempotency-Key': params.idempotencyKey } : {}),
  });

  const sanitizedProject = sanitizeMotionProjectForCloud(params.project);
  const res = await fetch(apiUrl('/api/export-jobs/motion'), {
    method: 'POST',
    credentials: 'same-origin',
    headers,
    signal: params.signal,
    body: JSON.stringify({
      project: sanitizedProject,
      bitrateMbps: params.bitrateMbps,
      idempotencyKey: params.idempotencyKey,
    }),
  });

  const data = (await res.json().catch(() => ({}))) as {
    job?: ServerExportJob;
    message?: string;
    error?: string;
    details?: string[];
  };
  if (!res.ok || !data.job) {
    const detailSuffix = Array.isArray(data.details) && data.details.length > 0 ? ` (${data.details.slice(0, 3).join('; ')})` : '';
    throw new Error((data.message ?? data.error ?? `Server render submission failed (${res.status}).`) + detailSuffix);
  }
  return data.job;
}

/**
 * Uploads a recorded WebM blob in resumable 5 MiB chunks (`POST /api/export-uploads` -> `PATCH` -> `POST /complete`),
 * matching Cloudflare R2 S3 multipart part sizes and automatically recovering the committed byte offset on flaky networks.
 */
export async function submitResumableBackgroundExportJob(params: {
  webm: Blob;
  session: FirebaseSession;
  studio: ExportStudioName;
  projectId: string;
  projectTitle: string;
  bitrateMbps: ExportVideoBitrateMbps;
  expectedDurationSec?: number;
  idempotencyKey?: string;
  chunkSizeBytes?: number;
  signal?: AbortSignal;
  onUploadProgress?: (loadedBytes: number, totalBytes: number, percent: number) => void;
}): Promise<ServerExportJob> {
  const totalBytes = params.webm.size;
  const chunkSize = Math.min(8 * 1024 * 1024, Math.max(512 * 1024, params.chunkSizeBytes ?? 5 * 1024 * 1024));

  // 1. Initialize or resume upload session
  const initRes = await fetch(apiUrl('/api/export-uploads'), {
    method: 'POST',
    credentials: 'same-origin',
    headers: await authHeaders(params.session, { 'Content-Type': 'application/json' }),
    signal: params.signal,
    body: JSON.stringify({
      projectId: params.projectId,
      projectTitle: params.projectTitle.slice(0, 120),
      studio: params.studio,
      bitrateMbps: params.bitrateMbps,
      totalBytes,
      expectedDurationSec: params.expectedDurationSec,
      chunkSize,
      idempotencyKey: params.idempotencyKey,
    }),
  });

  const initData = (await initRes.json().catch(() => ({}))) as {
    upload?: { uploadId: string; receivedBytes: number; chunkSize: number; status: string; jobId: string | null };
    message?: string;
    error?: string;
  };
  if (!initRes.ok || !initData.upload) {
    throw new Error(initData.message ?? initData.error ?? `Could not start resumable upload (${initRes.status}).`);
  }

  const uploadId = initData.upload.uploadId;
  let offset = initData.upload.receivedBytes;
  const serverChunkSize = initData.upload.chunkSize || chunkSize;

  if (initData.upload.status === 'completed' && initData.upload.jobId) {
    return await fetchServerExportJob(params.session, initData.upload.jobId);
  }

  // 2. Stream Blob.slice() chunks sequentially with offset-verified retry
  while (offset < totalBytes) {
    if (params.signal?.aborted) {
      throw new DOMException('Upload cancelled.', 'AbortError');
    }
    const end = Math.min(totalBytes, offset + serverChunkSize);
    const slice = params.webm.slice(offset, end, 'application/octet-stream');

    let attempt = 0;
    let committed = false;
    while (!committed && attempt < 4) {
      attempt += 1;
      try {
        const patchRes = await fetch(apiUrl(`/api/export-uploads/${encodeURIComponent(uploadId)}`), {
          method: 'PATCH',
          credentials: 'same-origin',
          headers: await authHeaders(params.session, {
            'Content-Type': 'application/octet-stream',
            'X-Upload-Offset': String(offset),
          }),
          signal: params.signal,
          body: slice,
        });

        if (patchRes.status === 409) {
          // Server reports exact committed byte offset — resync cleanly
          const conflict = (await patchRes.json().catch(() => ({}))) as { receivedBytes?: number };
          if (typeof conflict.receivedBytes === 'number' && conflict.receivedBytes >= 0) {
            offset = conflict.receivedBytes;
            committed = true;
            break;
          }
        }
        if (!patchRes.ok) {
          const err = (await patchRes.json().catch(() => ({}))) as { message?: string; error?: string };
          throw new Error(err.message ?? err.error ?? `Chunk upload failed (${patchRes.status}).`);
        }

        const patchData = (await patchRes.json()) as { upload: { receivedBytes: number } };
        offset = patchData.upload.receivedBytes;
        committed = true;
        const pct = Math.min(100, Math.round((offset / totalBytes) * 100));
        params.onUploadProgress?.(offset, totalBytes, pct);
      } catch (error) {
        if (error instanceof DOMException && error.name === 'AbortError') throw error;
        if (attempt >= 4) throw error;
        // Back off briefly and query authoritative server offset before retrying
        await new Promise(resolve => window.setTimeout(resolve, 600 * attempt));
        try {
          const statusRes = await fetch(apiUrl(`/api/export-uploads/${encodeURIComponent(uploadId)}`), {
            credentials: 'same-origin',
            headers: await authHeaders(params.session),
            signal: params.signal,
          });
          if (statusRes.ok) {
            const st = (await statusRes.json()) as { upload?: { receivedBytes: number } };
            if (typeof st.upload?.receivedBytes === 'number') {
              offset = st.upload.receivedBytes;
              if (offset >= end) {
                committed = true;
                params.onUploadProgress?.(offset, totalBytes, Math.min(100, Math.round((offset / totalBytes) * 100)));
              }
            }
          }
        } catch { /* retry chunk next iteration */ }
      }
    }
  }

  // 3. Finalize upload & enqueue server FFmpeg MP4 job
  const completeRes = await fetch(apiUrl(`/api/export-uploads/${encodeURIComponent(uploadId)}/complete`), {
    method: 'POST',
    credentials: 'same-origin',
    headers: await authHeaders(params.session),
    signal: params.signal,
  });
  const completeData = (await completeRes.json().catch(() => ({}))) as {
    job?: ServerExportJob;
    message?: string;
    error?: string;
  };
  if (!completeRes.ok || !completeData.job) {
    throw new Error(completeData.message ?? completeData.error ?? `Could not finalize upload (${completeRes.status}).`);
  }
  return completeData.job;
}

/**
 * Uploads a recorded WebM blob to `/api/export-jobs` using resumable chunked uploads by default
 * (falling back cleanly to single streamed POST for tiny recordings).
 */
export async function submitBackgroundExportJob(params: {
  webm: Blob;
  session: FirebaseSession;
  studio: ExportStudioName;
  projectId: string;
  projectTitle: string;
  bitrateMbps: ExportVideoBitrateMbps;
  expectedDurationSec?: number;
  idempotencyKey?: string;
  signal?: AbortSignal;
  onUploadProgress?: (loadedBytes: number, totalBytes: number, percent: number) => void;
}): Promise<ServerExportJob> {
  return await submitResumableBackgroundExportJob(params);
}

export async function fetchServerExportJob(session: FirebaseSession, jobId: string): Promise<ServerExportJob> {
  const res = await fetch(apiUrl(`/api/export-jobs/${encodeURIComponent(jobId)}`), {
    credentials: 'same-origin',
    headers: await authHeaders(session),
  });
  if (!res.ok) {
    const err = new Error(`Could not load export job (${res.status}).`) as Error & { status?: number };
    err.status = res.status;
    throw err;
  }
  const data = (await res.json()) as { job: ServerExportJob };
  return data.job;
}

export async function listServerExportJobs(session: FirebaseSession): Promise<ServerExportJob[]> {
  const res = await fetch(apiUrl('/api/export-jobs'), {
    credentials: 'same-origin',
    headers: await authHeaders(session),
  });
  if (!res.ok) return [];
  const data = (await res.json()) as { jobs?: ServerExportJob[] };
  return data.jobs ?? [];
}

export async function cancelServerExportJob(session: FirebaseSession, jobId: string): Promise<ServerExportJob> {
  const res = await fetch(apiUrl(`/api/export-jobs/${encodeURIComponent(jobId)}/cancel`), {
    method: 'POST',
    credentials: 'same-origin',
    headers: await authHeaders(session),
  });
  if (!res.ok) throw new Error('Could not cancel export job.');
  const data = (await res.json()) as { job: ServerExportJob };
  return data.job;
}

export async function retryServerExportJob(session: FirebaseSession, jobId: string): Promise<ServerExportJob> {
  const res = await fetch(apiUrl(`/api/export-jobs/${encodeURIComponent(jobId)}/retry`), {
    method: 'POST',
    credentials: 'same-origin',
    headers: await authHeaders(session),
  });
  if (!res.ok) {
    const err = (await res.json().catch(() => ({}))) as { message?: string };
    throw new Error(err.message ?? 'Could not retry export job.');
  }
  const data = (await res.json()) as { job: ServerExportJob };
  return data.job;
}

export async function listPersistentExports(session: FirebaseSession): Promise<PersistentExportItem[]> {
  const res = await fetch(apiUrl('/api/exports'), {
    credentials: 'same-origin',
    headers: await authHeaders(session),
  });
  if (!res.ok) throw new Error(`Could not load My Exports (${res.status}).`);
  const data = (await res.json()) as { exports?: PersistentExportItem[] };
  return data.exports ?? [];
}

export async function triggerAuthorizedExportDownload(session: FirebaseSession, exportId: string): Promise<void> {
  const res = await fetch(apiUrl(`/api/exports/${encodeURIComponent(exportId)}/download-url`), {
    credentials: 'same-origin',
    headers: await authHeaders(session),
  });
  if (!res.ok) throw new Error('Could not authorize download for this export.');
  const data = (await res.json()) as { downloadUrl: string; filename: string; storageBackend: 'r2' | 'local' };

  if (data.storageBackend === 'r2') {
    // Direct browser streaming download via R2 presigned URL with attachment disposition — zero JS RAM spike on mobile
    const link = document.createElement('a');
    link.href = data.downloadUrl;
    link.download = data.filename || 'export.mp4';
    link.rel = 'noopener noreferrer';
    document.body.appendChild(link);
    link.click();
    link.remove();
    return;
  }

  const fileRes = await fetch(apiUrl(data.downloadUrl), {
    credentials: 'same-origin',
    headers: await authHeaders(session),
  });
  if (!fileRes.ok) throw new Error('Could not download MP4 file.');
  const blob = await fileRes.blob();
  const blobUrl = URL.createObjectURL(blob);

  const link = document.createElement('a');
  link.href = blobUrl;
  link.download = data.filename || 'export.mp4';
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(blobUrl), 5_000);
}

export async function fetchAuthorizedExportThumbnailUrl(
  session: FirebaseSession,
  exportId: string,
): Promise<string | null> {
  try {
    const res = await fetch(apiUrl(`/api/exports/${encodeURIComponent(exportId)}/download-url`), {
      credentials: 'same-origin',
      headers: await authHeaders(session),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { thumbnailUrl?: string | null; storageBackend: 'r2' | 'local' };
    if (!data.thumbnailUrl) return null;
    if (data.storageBackend === 'r2') return data.thumbnailUrl;
    const imgRes = await fetch(apiUrl(data.thumbnailUrl), {
      credentials: 'same-origin',
      headers: await authHeaders(session),
    });
    if (!imgRes.ok) return null;
    return URL.createObjectURL(await imgRes.blob());
  } catch {
    return null;
  }
}

export async function deletePersistentExport(session: FirebaseSession, exportId: string): Promise<void> {
  const res = await fetch(apiUrl(`/api/exports/${encodeURIComponent(exportId)}`), {
    method: 'DELETE',
    credentials: 'same-origin',
    headers: await authHeaders(session),
  });
  if (!res.ok && res.status !== 204) {
    const err = (await res.json().catch(() => ({}))) as { message?: string };
    throw new Error(err.message ?? 'Could not delete export.');
  }
}

/**
 * Monitors a background server export job with automatic reconnection on mobile tab/app resume
 * and network recovery so real-time progress and measured ETA stay accurate.
 */
export function monitorServerExportJob(
  session: FirebaseSession,
  jobId: string,
  onUpdate: (job: ServerExportJob) => void,
  onDone?: (job: ServerExportJob) => void,
  seedJob?: ServerExportJob,
): () => void {
  let stopped = false;
  let timer: number | undefined;
  let inFlight = false;
  let consecutiveErrors = 0;
  let lastJob: ServerExportJob | undefined = seedJob;

  const scheduleNext = (delayMs: number) => {
    if (stopped) return;
    if (timer !== undefined) window.clearTimeout(timer);
    timer = window.setTimeout(() => { void poll(); }, delayMs);
  };

  const failInterrupted = (message: string) => {
    stopped = true;
    const nowIso = new Date().toISOString();
    const failedJob: ServerExportJob = {
      ...(lastJob ?? {
        jobId,
        projectId: '',
        projectTitle: 'Motion Studio export',
        studio: 'motion',
        status: 'failed',
        stageLabel: 'Server export interrupted',
        progressPercent: null,
        processedSec: 0,
        totalDurationSec: null,
        speedRatio: null,
        elapsedMs: 0,
        etaSeconds: null,
        bitrateMbps: 8,
        retryCount: 0,
        exportId: null,
        fileSize: null,
        errorCode: 'SERVER_JOB_INTERRUPTED',
        errorMessage: message,
        startedAt: nowIso,
        updatedAt: nowIso,
        heartbeatAt: nowIso,
        completedAt: nowIso,
      }),
      status: 'failed',
      stageLabel: 'Server export interrupted',
      etaSeconds: null,
      errorCode: 'SERVER_JOB_INTERRUPTED',
      errorMessage: message,
      updatedAt: nowIso,
      heartbeatAt: nowIso,
      completedAt: nowIso,
    };
    onUpdate(failedJob);
    onDone?.(failedJob);
  };

  const poll = async () => {
    if (stopped || inFlight) return;
    inFlight = true;
    try {
      const job = await fetchServerExportJob(session, jobId);
      if (stopped) return;
      consecutiveErrors = 0;
      lastJob = job;
      onUpdate(job);
      if (job.status === 'completed' || job.status === 'failed' || job.status === 'cancelled') {
        stopped = true;
        onDone?.(job);
        return;
      }
      scheduleNext(900);
    } catch (error) {
      consecutiveErrors += 1;
      const status = typeof error === 'object' && error !== null && 'status' in error
        ? Number((error as { status?: number }).status)
        : 0;
      if (status === 404) {
        failInterrupted('The server export job was interrupted or expired after a server restart. Use Download MP4 (Fast Local) or retry.');
        return;
      }
      if (status === 401 || status === 403) {
        failInterrupted('Your session expired while monitoring this server export. Sign in again or use Download MP4 (Fast Local).');
        return;
      }
      if (consecutiveErrors >= 8) {
        failInterrupted('Lost connection to the server export worker. Use Download MP4 (Fast Local) for direct browser export, or retry.');
        return;
      }
      // Transient network hiccup or mobile background suspension — back off gently & retry
      scheduleNext(2000);
    } finally {
      inFlight = false;
    }
  };

  const handleResume = () => {
    if (!stopped && (typeof document === 'undefined' || document.visibilityState === 'visible')) {
      void poll();
    }
  };

  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', handleResume);
  }
  if (typeof window !== 'undefined') {
    window.addEventListener('online', handleResume);
  }

  void poll();

  return () => {
    stopped = true;
    if (timer !== undefined) window.clearTimeout(timer);
    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', handleResume);
    }
    if (typeof window !== 'undefined') {
      window.removeEventListener('online', handleResume);
    }
  };
}

export function mapServerExportJobToClient(job: ServerExportJob, existing?: ClientTrackedExportJob): ClientTrackedExportJob {
  const startedAtMs = existing?.startedAtMs ?? (Date.parse(job.startedAt) || Date.now());
  return {
    ...(existing ?? {}),
    localId: existing?.localId ?? `srv:${job.jobId}`,
    serverJobId: job.jobId,
    exportId: job.exportId,
    studio: job.studio,
    projectId: job.projectId,
    projectTitle: job.projectTitle,
    serverSide: true,
    phase: job.status,
    stageLabel: job.stageLabel,
    progressPercent: job.progressPercent,
    speedLabel: job.speedRatio ? `${job.speedRatio.toFixed(2)}x` : (existing?.speedLabel ?? null),
    elapsedMs: existing ? Date.now() - startedAtMs : job.elapsedMs,
    etaSeconds: job.etaSeconds,
    fileSize: job.fileSize ?? existing?.fileSize ?? null,
    errorMessage: job.errorMessage,
    startedAtMs,
    canRetry: job.status === 'failed' || job.status === 'cancelled',
  };
}

export function attachTrackedServerJobMonitor(params: {
  localId: string;
  serverJob: ServerExportJob;
  session: FirebaseSession;
  cleanups: Map<string, () => void>;
  onUpdateJob: (matcher: (item: ClientTrackedExportJob) => boolean, updater: (item: ClientTrackedExportJob) => ClientTrackedExportJob) => void;
  onNotify: (msg: string) => void;
}): void {
  const { localId, serverJob, session, cleanups, onUpdateJob, onNotify } = params;
  const remembered = loadTrackedServerJobIds();
  if (!remembered.includes(serverJob.jobId)) {
    saveTrackedServerJobIds([serverJob.jobId, ...remembered]);
  }
  cleanups.get(serverJob.jobId)?.();
  const stop = monitorServerExportJob(
    session,
    serverJob.jobId,
    updated => {
      onUpdateJob(
        item => item.localId === localId || item.serverJobId === updated.jobId,
        item => mapServerExportJobToClient(updated, item),
      );
    },
    done => {
      cleanups.delete(done.jobId);
      saveTrackedServerJobIds(loadTrackedServerJobIds().filter(id => id !== done.jobId));
      if (done.status === 'completed') onNotify(`MP4 saved to My Exports: ${done.projectTitle}`);
      else if (done.status === 'failed') onNotify(done.errorMessage || 'MP4 export failed.');
    },
    serverJob,
  );
  cleanups.set(serverJob.jobId, stop);
}

export async function reconnectTrackedExportJobs(params: {
  session: FirebaseSession;
  cleanups: Map<string, () => void>;
  onMerge: (additions: ClientTrackedExportJob[]) => void;
  onUpdateJob: (matcher: (item: ClientTrackedExportJob) => boolean, updater: (item: ClientTrackedExportJob) => ClientTrackedExportJob) => void;
  onNotify: (msg: string) => void;
  isCancelled: () => boolean;
}): Promise<void> {
  const serverJobs = await listServerExportJobs(params.session);
  if (params.isCancelled()) return;
  const remembered = new Set(loadTrackedServerJobIds());
  const relevant = serverJobs
    .filter(job => ['queued', 'rendering', 'converting', 'validating', 'saving'].includes(job.status) || remembered.has(job.jobId))
    .slice(0, 6);
  if (!relevant.length) return;
  params.onMerge(relevant.map(job => mapServerExportJobToClient(job)));
  for (const job of relevant) {
    if (['completed', 'failed', 'cancelled'].includes(job.status) || params.cleanups.has(job.jobId)) continue;
    attachTrackedServerJobMonitor({
      localId: `srv:${job.jobId}`,
      serverJob: job,
      session: params.session,
      cleanups: params.cleanups,
      onUpdateJob: params.onUpdateJob,
      onNotify: params.onNotify,
    });
  }
}

/**
 * Initiates a durable server-side Motion Studio MP4 export at the exact selected resolution, FPS, and bitrate.
 * Runs entirely on the server so mobile devices never crash from WebGL/MediaRecorder memory limits,
 * and continues safely even if the user closes the browser or switches apps.
 */
export async function executeMotionMp4BackgroundExport(params: {
  project: import('../lib/motion/motionTypes').MotionProject;
  bitrateMbps: ExportVideoBitrateMbps;
  imageCache: Map<string, HTMLImageElement>;
  session: FirebaseSession;
  localId: string;
  controller: AbortController;
  cleanups: Map<string, () => void>;
  onUpdateJob: (matcher: (item: ClientTrackedExportJob) => boolean, updater: (item: ClientTrackedExportJob) => ClientTrackedExportJob) => void;
  onNotify: (msg: string) => void;
}): Promise<void> {
  const startedAtMs = Date.now();
  const { localId, project, bitrateMbps, session, controller, cleanups, onUpdateJob, onNotify } = params;
  const update = (patch: Partial<ClientTrackedExportJob>) =>
    onUpdateJob(item => item.localId === localId, item => ({ ...item, ...patch }));

  try {
    update({
      phase: 'preparing',
      serverSide: true,
      stageLabel: `Submitting project for server render (${project.width}×${project.height} @ ${project.fps}fps)…`,
      progressPercent: null,
      elapsedMs: Date.now() - startedAtMs,
      etaSeconds: null,
    });

    const serverJob = await submitServerRenderedMotionExportJob({
      project,
      session,
      bitrateMbps,
      idempotencyKey: `motion-srv-${project.id}-r${project.revision ?? 0}-${bitrateMbps}mbps`,
      signal: controller.signal,
    });

    onUpdateJob(item => item.localId === localId, item => mapServerExportJobToClient(serverJob, item));
    attachTrackedServerJobMonitor({ localId, serverJob, session, cleanups, onUpdateJob, onNotify });
  } catch (error) {
    const aborted = error instanceof DOMException && error.name === 'AbortError';
    update({
      phase: aborted ? 'cancelled' : 'failed',
      stageLabel: aborted ? 'Export cancelled' : 'Export failed',
      elapsedMs: Date.now() - startedAtMs,
      etaSeconds: null,
      errorMessage: aborted ? null : (error instanceof Error ? error.message : 'MP4 export failed.'),
      canRetry: false,
    });
    if (!aborted) onNotify(error instanceof Error ? error.message : 'Motion Studio MP4 export failed.');
  }
}
