import { useCallback, useEffect, useMemo, useState } from 'react';
import { apiUrl } from '../../services/apiUrl';
import ShotFrameViewer from './ShotFrameViewer';
import { getFreshIdToken, type FirebaseSession } from '../../services/firebaseRest';
import type { MotionProject } from '../../lib/motion/motionTypes';
import { motionProjectToProductionIr } from '../../lib/motion/engine/productionIr';
import {
  applyLastBroadcastShotManifest,
  getLastBroadcastShotDirection,
  isLastBroadcastProject,
  LAST_BROADCAST_BLEND_BYTE_LENGTH,
  LAST_BROADCAST_BLEND_OBJECT_KEY,
  LAST_BROADCAST_BLEND_SHA256,
  LAST_BROADCAST_CHARACTER_RIGS,
  LAST_BROADCAST_HOSTED_SCENE_ID,
  LAST_BROADCAST_SCENE_REVISION,
  LAST_BROADCAST_SHOTS,
  type LastBroadcastBlenderInspectionManifest,
  type LastBroadcastSourceStatus,
} from '../../lib/motion/lastBroadcastProduction';
import {
  fetchVerifiedShotFrameBlobUrl,
  getLastBroadcastSourceStatus,
  getProductionJobObservability,
  getProductionReadiness,
  getProductionRenderProfiles,
  inspectLastBroadcastBlenderSource,
  listLastBroadcastBenchmarks,
  listVerifiedShotFrames,
  runLastBroadcastBenchmark,
  verifyProductionReadiness,
  type BenchmarkSamplingMode,
  type CreativeProductionApiError,
  type IsolatedRenderBenchmarkReport,
  type ProductionConnectivityVerificationResult,
  type ProductionJobObservabilitySnapshot,
  type ProductionReadinessStatus,
  type RenderProfileDescriptor,
  type RenderProfileId,
  type SceneRenderTelemetrySnapshot,
  type VerifiedShotFramesListResponse,
} from '../../services/creativeProductionService';

type ProductionJobView = {
  job?: { jobId?: string; status?: string; state?: string; errorMessage?: string; [key: string]: unknown };
  progress?: { completedScenes?: number; totalScenes?: number; overallProgressPercent?: number; [key: string]: unknown };
  tasks?: Array<{
    taskId?: string;
    sceneId?: string;
    status?: string;
    progressPercent?: number;
    errorMessage?: string;
    attempt?: number;
    maxAttempts?: number;
    renderFailureCount?: number;
    infraInterruptionCount?: number;
    maxInfraInterruptions?: number;
    lastFailureClass?: string | null;
    outputArtifactUri?: string;
    outputSha256?: string;
  }>;
  run?: {
    runId?: string;
    stage?: string;
    errorMessage?: string;
    renderProfile?: RenderProfileId;
    renderProfileHash?: string;
    frameTelemetry?: Record<string, SceneRenderTelemetrySnapshot>;
    lastFailureClass?: string;
    finalDownloadUrl?: string | null;
    finalArtifact?: { exportId?: string; sha256?: string; durationSec?: number; width?: number; height?: number; fps?: number; fileSize?: number };
    qaReport?: { passed?: boolean; score?: number };
    sceneQaReports?: Record<string, { passed?: boolean; score?: number; reviewedAt?: string; issues?: Array<{ id: string; severity: string; code: string; message: string; recommendedAction: string }> }>;
    historyCount?: number;
    recentHistory?: Array<{ seq: number; timestamp: string; actor: string; event: string; stage: string; notes?: string }>;
    [key: string]: unknown;
  };
  exportJob?: { status?: string; progress?: number; errorMessage?: string | null; [key: string]: unknown } | null;
};

function formatDurationMs(ms: number | null | undefined): string {
  if (typeof ms !== 'number' || !Number.isFinite(ms) || ms <= 0) return '—';
  if (ms < 60_000) return `${(ms / 1000).toFixed(1)}s`;
  const mins = ms / 60_000;
  if (mins < 60) return `${mins.toFixed(1)}m`;
  const hours = Math.floor(mins / 60);
  const remMins = Math.round(mins % 60);
  return `${hours}h ${remMins}m`;
}

function formatHealthLabel(status: string): string {
  switch (status) {
    case 'healthy': return 'Healthy';
    case 'degraded': return 'Degraded';
    case 'stalled': return 'Stalled';
    case 'offline': return 'Offline';
    case 'draining': return 'Draining';
    default: return 'Idle';
  }
}

function formatPhaseLabel(phase: string): string {
  switch (phase) {
    case 'waiting': return 'Waiting';
    case 'reconciling': return 'Reconciling';
    case 'rendering': return 'Rendering';
    case 'uploading': return 'Uploading';
    case 'encoding': return 'Encoding';
    case 'recovering': return 'Recovering';
    case 'draining': return 'Draining';
    case 'failed': return 'Failed';
    case 'offline': return 'Offline';
    default: return phase;
  }
}

type Props = {
  project: MotionProject;
  session: FirebaseSession | null;
  activeSceneId?: string;
  onSelectScene?: (sceneId: string) => void;
  onInspectionReady?: (manifest: LastBroadcastBlenderInspectionManifest) => void;
  onRequireSignIn?: (reason: string) => void;
  onClose: () => void;
};

function buildAuthHeaders(endpoint: string, token: string, extra?: HeadersInit): Record<string, string> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'X-Firebase-Id-Token': token,
  };
  if (!endpoint.startsWith('/') && !/^https?:\/\/[^/]*\.run\.app(\/|$)/i.test(endpoint)) {
    headers.Authorization = `Bearer ${token}`;
  }
  if (extra && typeof extra === 'object' && !Array.isArray(extra) && !(extra instanceof Headers)) {
    Object.assign(headers, extra);
  }
  return headers;
}

async function request<T>(session: FirebaseSession, path: string, init?: RequestInit): Promise<T> {
  const endpoint = apiUrl(path);
  const token = await getFreshIdToken(session);
  let response = await fetch(endpoint, {
    ...init,
    headers: buildAuthHeaders(endpoint, token, init?.headers),
  });
  if (response.status === 401) {
    const refreshed = await getFreshIdToken(session, true);
    response = await fetch(endpoint, {
      ...init,
      headers: buildAuthHeaders(endpoint, refreshed, init?.headers),
    });
  }
  const body = await response.json().catch(() => ({})) as {
    message?: string;
    error?: string;
    subsystem?: string;
    retryAfterSec?: number;
  };
  if (!response.ok) {
    const err = new Error(body.message ?? body.error ?? `Production request failed (${response.status}).`) as CreativeProductionApiError;
    err.status = response.status;
    err.code = body.error;
    err.subsystem = body.subsystem;
    err.retryAfterSec = body.retryAfterSec;
    throw err;
  }
  return body as T;
}

export default function LastBroadcastProductionPanel({
  project,
  session,
  activeSceneId,
  onSelectScene,
  onInspectionReady,
  onRequireSignIn,
  onClose,
}: Props) {
  const [jobs, setJobs] = useState<ProductionJobView[]>([]);
  const [selectedId, setSelectedId] = useState('');
  const [loading, setLoading] = useState(false);
  const [historyChecked, setHistoryChecked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [inspecting, setInspecting] = useState(false);
  const [error, setError] = useState('');
  const [quotaInfo, setQuotaInfo] = useState<{ subsystem?: string; retryAfterSec?: number } | null>(null);
  const [notice, setNotice] = useState('');
  const [sourceStatus, setSourceStatus] = useState<LastBroadcastSourceStatus | null>(null);
  const [sourceError, setSourceError] = useState('');
  const [readiness, setReadiness] = useState<ProductionReadinessStatus | null>(null);
  const [verifying, setVerifying] = useState(false);
  const [verification, setVerification] = useState<ProductionConnectivityVerificationResult | null>(null);
  const [renderProfiles, setRenderProfiles] = useState<RenderProfileDescriptor[]>([]);
  const [selectedProfile, setSelectedProfile] = useState<'production' | 'balanced' | 'accelerated' | 'preview'>('production');
  const [benchmarkSamplingMode, setBenchmarkSamplingMode] = useState<BenchmarkSamplingMode>('representative');
  const [benchmarks, setBenchmarks] = useState<IsolatedRenderBenchmarkReport[]>([]);
  const [benchmarksLoading, setBenchmarksLoading] = useState(false);
  const [benchmarkRunning, setBenchmarkRunning] = useState(false);
  const [benchmarkError, setBenchmarkError] = useState('');

  // Production Observability (Workstream 4)
  const [observability, setObservability] = useState<ProductionJobObservabilitySnapshot | null>(null);
  const [observabilityLoading, setObservabilityLoading] = useState(false);
  const [observabilityError, setObservabilityError] = useState('');

  // Verified Shot Frame Viewer (Workstream 3)
  const [viewerSceneId, setViewerSceneId] = useState<string>(LAST_BROADCAST_SHOTS[0].id);
  const [verifiedFrames, setVerifiedFrames] = useState<VerifiedShotFramesListResponse | null>(null);
  const [framesLoading, setFramesLoading] = useState(false);
  const [framesError, setFramesError] = useState('');
  const [selectedFrameIndex, setSelectedFrameIndex] = useState(0);
  const [frameImageUrl, setFrameImageUrl] = useState<string | null>(null);
  const [frameImageLoading, setFrameImageLoading] = useState(false);
  const [frameImageError, setFrameImageError] = useState('');

  const eligible = isLastBroadcastProject(project)
    && project.scenes.length === LAST_BROADCAST_SHOTS.length
    && project.fps === 24
    && project.width === 1920
    && project.height === 1080;

  // Read-only, zero-Firestore, zero-Gemini source capability, readiness, profile catalog & cached inspection probe.
  useEffect(() => {
    let cancelled = false;
    void Promise.all([
      getLastBroadcastSourceStatus().catch(err => {
        if (!cancelled) {
          setSourceError(err instanceof Error ? err.message : 'Unable to probe hosted Blender source status.');
        }
        return null;
      }),
      getProductionReadiness().catch(() => null),
      getProductionRenderProfiles().catch(() => null),
    ]).then(([status, readinessStatus, profileCatalog]) => {
      if (cancelled) return;
      if (status) {
        setSourceStatus(status);
        setSourceError('');
        if (status.inspection) {
          onInspectionReady?.(status.inspection);
        }
      }
      if (readinessStatus) {
        setReadiness(readinessStatus);
      }
      if (profileCatalog?.profiles?.length) {
        setRenderProfiles(profileCatalog.profiles);
      }
    });
    return () => { cancelled = true; };
  }, [onInspectionReady]);

  const loadObservability = useCallback(async (jobIdOverride?: string) => {
    const targetJobId = jobIdOverride ?? selectedId;
    if (!targetJobId) return;
    if (!session) {
      onRequireSignIn?.('Sign in to inspect worker heartbeats and production observability.');
      return;
    }
    setObservabilityLoading(true);
    setObservabilityError('');
    try {
      const token = await getFreshIdToken(session);
      const snapshot = await getProductionJobObservability(targetJobId, token);
      setObservability(snapshot);
    } catch (err) {
      setObservabilityError(err instanceof Error ? err.message : 'Unable to load production observability.');
    } finally {
      setObservabilityLoading(false);
    }
  }, [session, selectedId, onRequireSignIn]);

  const refresh = useCallback(async (manual = false) => {
    if (!manual) return;
    if (!session) {
      onRequireSignIn?.('Sign in to load durable production history and dispatch Blender renders.');
      return;
    }
    setLoading(true);
    try {
      const result = await request<{ jobs?: ProductionJobView[] }>(session, '/api/creative/production/jobs?limit=20');
      const next = result.jobs ?? [];
      setJobs(next);
      const nextSelectedId = selectedId && next.some(item => item.job?.jobId === selectedId)
        ? selectedId
        : next[0]?.job?.jobId ?? '';
      setSelectedId(nextSelectedId);
      setError('');
      setQuotaInfo(null);
      setHistoryChecked(true);
      if (nextSelectedId) {
        void loadObservability(nextSelectedId);
      }
    } catch (err) {
      const apiErr = err as CreativeProductionApiError;
      const message = apiErr instanceof Error ? apiErr.message : 'Unable to load production jobs.';
      setError(message);
      if (apiErr.status === 429 || apiErr.code === 'FIRESTORE_QUOTA_EXHAUSTED' || /quota|resource_exhausted|429/i.test(message)) {
        setQuotaInfo({ subsystem: apiErr.subsystem ?? 'production-history', retryAfterSec: apiErr.retryAfterSec });
      }
      setHistoryChecked(true);
    } finally {
      setLoading(false);
    }
  }, [session, selectedId, onRequireSignIn, loadObservability]);

  const runLiveInspection = async () => {
    if (!session) {
      onRequireSignIn?.('Sign in to trigger Blender 5.2.5 source inspection.');
      return;
    }
    if (inspecting) return;
    setInspecting(true);
    setSourceError('');
    setNotice('');
    try {
      const token = await getFreshIdToken(session);
      const { manifest } = await inspectLastBroadcastBlenderSource(token);
      setSourceStatus(prev => prev ? { ...prev, inspection: manifest, inspectionSource: 'local-cache' } : prev);
      onInspectionReady?.(manifest);
      setNotice(`Verified Blender ${manifest.blenderVersion} source (${manifest.shots.filter(s => Boolean(s.previewSha256)).length}/12 previews extracted).`);
    } catch (err) {
      setSourceError(err instanceof Error ? err.message : 'Live Blender inspection is unavailable in this environment.');
    } finally {
      setInspecting(false);
    }
  };

  const runLiveConnectivityVerify = async () => {
    const dbLabel = readiness?.database?.backend === 'postgres' || readiness?.firestore.backend === 'postgres' ? 'PostgreSQL' : 'Firestore';
    if (!session) {
      onRequireSignIn?.(`Sign in to verify live ${dbLabel} and Cloudflare R2 connectivity.`);
      return;
    }
    if (verifying) return;
    setVerifying(true);
    setError('');
    setNotice('');
    try {
      const token = await getFreshIdToken(session);
      const result = await verifyProductionReadiness(token);
      setVerification(result);
      setReadiness(result.readiness);
      const verifiedLabel = result.database?.backend === 'postgres' ? 'PostgreSQL' : 'Firestore';
      if (result.ok) {
        setNotice(`Verified live ${verifiedLabel} production persistence and Cloudflare R2 access for Revision 10.`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : `Unable to verify ${dbLabel} and R2 connectivity.`);
    } finally {
      setVerifying(false);
    }
  };

  // Opening the editor or drawer NEVER triggers Firestore history reads or auto-polling.
  // History is strictly manual/opt-in. The local 12-shot manifest & Blender source contract remain fully available.

  const loadBenchmarks = useCallback(async () => {
    if (!session) {
      onRequireSignIn?.('Sign in to load persisted isolated render benchmarks.');
      return;
    }
    setBenchmarksLoading(true);
    setBenchmarkError('');
    try {
      const token = await getFreshIdToken(session);
      const result = await listLastBroadcastBenchmarks(token, LAST_BROADCAST_SHOTS[0].id, 6);
      setBenchmarks(result.benchmarks ?? []);
    } catch (err) {
      setBenchmarkError(err instanceof Error ? err.message : 'Unable to load benchmark reports.');
    } finally {
      setBenchmarksLoading(false);
    }
  }, [session, onRequireSignIn]);

  const runIsolatedBenchmark = async () => {
    if (!session) {
      onRequireSignIn?.('Sign in to run an isolated multi-frame benchmark.');
      return;
    }
    if (benchmarkRunning) return;
    setBenchmarkRunning(true);
    setBenchmarkError('');
    setNotice('');
    try {
      const token = await getFreshIdToken(session);
      const { report } = await runLastBroadcastBenchmark(token, {
        shotId: LAST_BROADCAST_SHOTS[0].id,
        profiles: ['production', 'balanced', 'accelerated'],
        samplingMode: benchmarkSamplingMode,
        uploadToR2: true,
      });
      setBenchmarks(prev => [report, ...prev.filter(item => item.benchmarkId !== report.benchmarkId)].slice(0, 6));
      setNotice(`Isolated benchmark complete for ${report.shotId} (${report.samplingMode ?? benchmarkSamplingMode}, frames ${report.sampledFrames.join(', ')}). Active production tasks were untouched.`);
    } catch (err) {
      setBenchmarkError(err instanceof Error ? err.message : 'Unable to execute isolated benchmark on this host.');
    } finally {
      setBenchmarkRunning(false);
    }
  };

  const selected = useMemo(
    () => jobs.find(item => item.job?.jobId === selectedId) ?? jobs[0] ?? null,
    [jobs, selectedId],
  );

  const selectedJobScenes = useMemo(() => {
    const taskScenes = (selected?.tasks ?? [])
      .map(t => t.sceneId)
      .filter((id): id is string => Boolean(id));
    return taskScenes.length > 0 ? taskScenes : LAST_BROADCAST_SHOTS.map(s => s.id);
  }, [selected]);

  useEffect(() => {
    if (selectedJobScenes.length > 0 && !selectedJobScenes.includes(viewerSceneId)) {
      setViewerSceneId(selectedJobScenes[0]);
    }
  }, [selectedJobScenes, viewerSceneId]);

  const loadVerifiedFrames = useCallback(async (sceneOverride?: string) => {
    const jobId = selected?.job?.jobId;
    const targetScene = sceneOverride ?? viewerSceneId;
    if (!jobId || !targetScene) return;
    if (!session) {
      onRequireSignIn?.('Sign in to inspect verified shot frames stored in PostgreSQL and Cloudflare R2.');
      return;
    }
    setFramesLoading(true);
    setFramesError('');
    setFrameImageError('');
    try {
      const token = await getFreshIdToken(session);
      const result = await listVerifiedShotFrames(jobId, targetScene, token);
      setVerifiedFrames(result);
      setSelectedFrameIndex(result.frames.length > 0 ? result.frames.length - 1 : 0);
    } catch (err) {
      setVerifiedFrames(null);
      setFramesError(err instanceof Error ? err.message : 'Unable to load verified shot frames.');
    } finally {
      setFramesLoading(false);
    }
  }, [selected?.job?.jobId, viewerSceneId, session, onRequireSignIn]);

  const activeVerifiedFrame = useMemo(() => {
    if (!verifiedFrames || verifiedFrames.frames.length === 0) return null;
    const clamped = Math.max(0, Math.min(verifiedFrames.frames.length - 1, selectedFrameIndex));
    return verifiedFrames.frames[clamped] ?? null;
  }, [verifiedFrames, selectedFrameIndex]);

  useEffect(() => {
    if (!activeVerifiedFrame || !session) {
      setFrameImageUrl(prev => {
        if (prev) URL.revokeObjectURL(prev);
        return null;
      });
      return;
    }
    let cancelled = false;
    let createdUrl: string | null = null;
    setFrameImageLoading(true);
    setFrameImageError('');
    void (async () => {
      try {
        const token = await getFreshIdToken(session);
        const fetched = await fetchVerifiedShotFrameBlobUrl(activeVerifiedFrame.imageUrl, token);
        if (cancelled) {
          URL.revokeObjectURL(fetched.objectUrl);
          return;
        }
        createdUrl = fetched.objectUrl;
        setFrameImageUrl(prev => {
          if (prev) URL.revokeObjectURL(prev);
          return fetched.objectUrl;
        });
      } catch (err) {
        if (!cancelled) {
          setFrameImageError(err instanceof Error ? err.message : 'Unable to load verified PNG binary from R2.');
        }
      } finally {
        if (!cancelled) setFrameImageLoading(false);
      }
    })();
    return () => {
      cancelled = true;
      if (createdUrl) {
        URL.revokeObjectURL(createdUrl);
      }
    };
  }, [activeVerifiedFrame, session]);

  const selectedTasksByShot = useMemo(() => {
    const map = new Map<string, NonNullable<ProductionJobView['tasks']>[number]>();
    for (const task of selected?.tasks ?? []) {
      if (task.sceneId) map.set(task.sceneId, task);
    }
    return map;
  }, [selected]);

  const activeTelemetry = useMemo(() => {
    const map = selected?.run?.frameTelemetry;
    if (!map) return null;
    if (activeSceneId && map[activeSceneId]) return map[activeSceneId];
    const firstKey = Object.keys(map)[0];
    return firstKey ? map[firstKey] : null;
  }, [selected, activeSceneId]);

  const activeProfileDescriptor = useMemo(
    () => renderProfiles.find(item => item.id === selectedProfile) ?? null,
    [renderProfiles, selectedProfile],
  );

  // Strict production guard: preview renders can NEVER unlock 12-shot production dispatch.
  const firstShotAccepted = jobs.some(item =>
    item.tasks?.length === 1
    && item.tasks[0]?.sceneId === LAST_BROADCAST_SHOTS[0].id
    && item.tasks[0]?.status === 'completed'
    && item.run?.stage === 'approved'
    && item.run?.renderProfile !== 'preview'
    && item.run?.renderProfile !== 'benchmark'
    && item.run?.qaReport?.passed === true
    && Boolean(item.run?.finalArtifact),
  );

  const submit = async (mode: 'first-shot' | 'full-production') => {
    if (!eligible || busy) return;
    if (!session) {
      onRequireSignIn?.('Sign in to dispatch a durable Blender production run.');
      return;
    }
    const profileForJob = mode === 'full-production' && selectedProfile === 'preview'
      ? 'production'
      : selectedProfile;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const manifestIr = applyLastBroadcastShotManifest(motionProjectToProductionIr(project, {
        genre: 'historical cinematic drama',
        targetAudience: 'general audience',
        visualStyle: 'cinematic historical reconstruction',
        preferredModalities: ['native-3d', 'mixed-media'],
      }));
      // Shot 01 acceptance is strictly isolated: only 01_CITY_DAWN is queued, and full-film
      // audio tracks are excluded so unrelated timeline material cannot contaminate the 18s shot QA.
      const ir = mode === 'first-shot'
        ? { ...manifestIr, scenes: [manifestIr.scenes[0]], audioTracks: [] }
        : manifestIr;
      const result = await request<{ job?: { jobId?: string }; run?: { runId?: string } }>(
        session,
        '/api/creative/production/jobs',
        {
          method: 'POST',
          body: JSON.stringify({
            ir,
            idempotencyKey: `last-broadcast-${mode === 'first-shot' ? 'acceptance' : 'full'}-${profileForJob}-rev10-${project.id}-${crypto.randomUUID()}`,
            maxAttemptsPerScene: 3,
            renderProfile: profileForJob,
          }),
        },
      );
      const id = result.job?.jobId ?? result.run?.runId ?? '';
      setSelectedId(id);
      setNotice(mode === 'first-shot'
        ? `Shot 01 job accepted (profile: ${profileForJob}). No other shots have been queued.`
        : `Full 12-shot production job accepted (profile: ${profileForJob}). Use Refresh History to inspect worker progress.`);
      await refresh(true);
      if (id) setSelectedId(id);
    } catch (err) {
      const apiErr = err as CreativeProductionApiError;
      setError(apiErr instanceof Error ? apiErr.message : 'Unable to submit the production job.');
      if (apiErr.status === 429) {
        setQuotaInfo({ subsystem: apiErr.subsystem ?? 'production-history', retryAfterSec: apiErr.retryAfterSec });
      }
    } finally {
      setBusy(false);
    }
  };

  const cancel = async () => {
    const id = selected?.job?.jobId;
    if (!id || busy || !session) return;
    setBusy(true);
    setError('');
    try {
      await request(session, `/api/creative/production/jobs/${encodeURIComponent(id)}/cancel`, { method: 'POST', body: '{}' });
      setNotice('Cancellation requested. The worker will stop at its next safe cancellation check.');
      await refresh(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to cancel this job.');
    } finally {
      setBusy(false);
    }
  };

  const approve = async () => {
    const id = selected?.job?.jobId;
    if (!id || busy || !session) return;
    setBusy(true);
    setError('');
    try {
      await request(session, `/api/creative/production/jobs/${encodeURIComponent(id)}/approve`, {
        method: 'POST',
        body: JSON.stringify({ notes: 'Reviewed in Motion Studio.' }),
      });
      setNotice('Final production approved and locked.');
      await refresh(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to approve this production.');
    } finally {
      setBusy(false);
    }
  };

  const completed = selected?.progress?.completedScenes ?? 0;
  const total = selected?.progress?.totalScenes ?? LAST_BROADCAST_SHOTS.length;
  const percent = selected?.progress?.overallProgressPercent ?? (total > 0 ? Math.max(0, Math.min(100, Math.round((Number(completed) / Number(total)) * 100))) : 0);
  const status = String(selected?.job?.status ?? selected?.job?.state ?? selected?.run?.stage ?? 'Local manifest ready');
  const inspection = sourceStatus?.inspection ?? null;

  return (
    <div className="last-broadcast-production-backdrop" role="presentation">
      <aside className="last-broadcast-production-panel" role="complementary" aria-label="The Last Broadcast Production Drawer">
        <header className="last-broadcast-production-header">
          <div>
            <span className="motion-eyebrow">DURABLE PRODUCTION · BLENDER 5.2.5 · ZERO GEMINI</span>
            <h2 id="last-broadcast-production-title">The Last Broadcast</h2>
            <p>12 shots · 4,320 frames · 24 fps · 1920 × 1080 · Rev {LAST_BROADCAST_SCENE_REVISION}</p>
          </div>
          <button type="button" className="motion-btn" onClick={onClose}>Close</button>
        </header>

        <div className="last-broadcast-production-body">
          <div className="last-broadcast-production-summary">
            <div><strong>{status}</strong><span>Production state</span></div>
            <div><strong>{completed}/{total}</strong><span>Shots rendered</span></div>
            <div><strong>{percent}%</strong><span>Progress</span></div>
          </div>
          <div className="last-broadcast-production-progress"><span style={{ width: `${percent}%` }} /></div>

          {/* Pinned Blender Source & Inspection Provenance */}
          <section className="last-broadcast-source-card" aria-label="Hosted Blender source provenance">
            <div className="last-broadcast-source-head">
              <strong>Hosted Blender Source · Rev {LAST_BROADCAST_SCENE_REVISION}</strong>
              <span className={`last-broadcast-badge ${inspection?.all12CamerasPresent ? 'verified' : 'pending'}`}>
                {inspection?.all12CamerasPresent ? 'Inspected' : 'Awaiting Worker Inspection'}
              </span>
            </div>
            <div className="last-broadcast-source-meta">
              <span>Project ID: <code>{LAST_BROADCAST_HOSTED_SCENE_ID}</code></span>
              <span>R2 Key: <code>{LAST_BROADCAST_BLEND_OBJECT_KEY}</code></span>
              <span>SHA-256: <code>{LAST_BROADCAST_BLEND_SHA256.slice(0, 20)}…</code> ({LAST_BROADCAST_BLEND_BYTE_LENGTH.toLocaleString()} B)</span>
              <span>Rigs: {LAST_BROADCAST_CHARACTER_RIGS.map(r => r.name).join(', ')}</span>
            </div>
            <div className="last-broadcast-runtime-row">
              {readiness?.database?.backend === 'postgres' || readiness?.firestore.backend === 'postgres' ? (
                <span>PostgreSQL: <b>{readiness.database?.configured ?? readiness.firestore.configured ? 'Ready (zero Firestore)' : 'Missing DATABASE_URL'}</b></span>
              ) : (
                <span>Firestore: <b>{readiness?.firestore.configured ? `Ready (${readiness.firestore.credentialsSource})` : 'Not configured'}</b></span>
              )}
              <span>R2: <b>{readiness?.r2.configured ?? sourceStatus?.runtime.r2Configured ? 'Configured' : 'Not configured'}</b></span>
              <span>Blender: <b>{sourceStatus?.runtime.blenderAvailable ? (sourceStatus.runtime.blenderVersion ?? 'Available') : 'Worker required'}</b></span>
              <span>FFmpeg: <b>{sourceStatus?.runtime.ffmpegAvailable ? 'Ready' : 'Unavailable'}</b></span>
              <span>Gemini: <b>Not required</b></span>
            </div>
            {readiness && !readiness.ready && (
              <div className="last-broadcast-production-warning" role="status">
                <strong>Server configuration required before starting a durable production run</strong>
                {readiness.firestore.missingEnvVars.length > 0 && (
                  <div>
                    {readiness.database?.backend === 'postgres' || readiness.firestore.backend === 'postgres'
                      ? 'PostgreSQL missing: '
                      : 'Database missing: '}
                    <code>{readiness.firestore.missingEnvVars.join(', ')}</code>
                  </div>
                )}
                {readiness.r2.missingEnvVars.length > 0 && (
                  <div>Cloudflare R2 missing: <code>{readiness.r2.missingEnvVars.join(', ')}</code></div>
                )}
              </div>
            )}
            {verification && (
              <div className={verification.ok ? 'last-broadcast-production-notice' : 'last-broadcast-production-warning'} role="status">
                <div>
                  {verification.database?.backend === 'postgres' ? 'PostgreSQL' : 'Firestore'}:{' '}
                  {verification.database?.detail ?? verification.firestore.detail}
                </div>
                <div>Cloudflare R2: {verification.r2.detail}</div>
              </div>
            )}
            {inspection && (
              <div className="last-broadcast-source-meta">
                <span>
                  Verified {inspection.totalObjects} objects · {inspection.materialCount} materials · {inspection.lights.length} lights · {inspection.armatures.length} armatures · {inspection.shots.filter(s => Boolean(s.previewSha256)).length}/12 previews
                </span>
              </div>
            )}
            <div className="last-broadcast-source-actions">
              <button
                type="button"
                className="motion-btn"
                onClick={() => void runLiveConnectivityVerify()}
                disabled={verifying || busy}
              >
                {readiness?.database?.backend === 'postgres' || readiness?.firestore.backend === 'postgres'
                  ? (verifying ? 'Verifying PostgreSQL & R2…' : 'Verify PostgreSQL & R2')
                  : (verifying ? 'Verifying Firestore & R2…' : 'Verify Firestore & R2')}
              </button>
              <button
                type="button"
                className="motion-btn"
                onClick={() => void runLiveInspection()}
                disabled={inspecting || busy}
              >
                {inspecting ? 'Inspecting .blend…' : 'Verify & Inspect Blender Source'}
              </button>
            </div>
            {sourceError && <p className="last-broadcast-production-warning" role="status">{sourceError}</p>}
          </section>

          {!eligible && (
            <p className="last-broadcast-production-warning">
              This project does not match the locked production contract (12 scenes, 24 fps, 1920 × 1080).
            </p>
          )}
          {error && (
            <p className="last-broadcast-production-warning" role="status">
              {quotaInfo
                ? `Firestore quota backed off (subsystem: ${quotaInfo.subsystem ?? 'production-history'}${quotaInfo.retryAfterSec ? `, retry in ~${Math.ceil(quotaInfo.retryAfterSec / 60)} min` : ''}). Your local 12-shot project manifest and Motion Studio canvas remain fully usable.`
                : error}
            </p>
          )}
          {notice && <p className="last-broadcast-production-notice" role="status">{notice}</p>}

          {/* Render Profile Selector (Production Default, Balanced CPU, Accelerated Candidate, Preview Validation) */}
          <section className="last-broadcast-profile-card" aria-label="Render profile selection">
            <div className="last-broadcast-section-head">
              <strong>Render Profile</strong>
              <span className="last-broadcast-mono-meta">
                {activeProfileDescriptor
                  ? `${activeProfileDescriptor.width}×${activeProfileDescriptor.height} · ${activeProfileDescriptor.eevee.eeveeSamples ?? 'scene'} samples · #${activeProfileDescriptor.configHash.slice(0, 8)}`
                  : selectedProfile === 'production'
                    ? '1920×1080 · Default'
                    : selectedProfile === 'balanced'
                      ? '1920×1080 · 16 samples'
                      : selectedProfile === 'accelerated'
                        ? '1920×1080 · 8 samples'
                        : '960×540 · Validation'}
              </span>
            </div>
            <div className="last-broadcast-profile-tabs four-col" role="radiogroup" aria-label="Choose render profile">
              {(['production', 'balanced', 'accelerated', 'preview'] as const).map(profileId => (
                <button
                  key={profileId}
                  type="button"
                  role="radio"
                  aria-checked={selectedProfile === profileId}
                  className={`last-broadcast-profile-tab ${selectedProfile === profileId ? 'active' : ''}`}
                  onClick={() => setSelectedProfile(profileId)}
                >
                  <span>
                    {profileId === 'production'
                      ? 'Production'
                      : profileId === 'balanced'
                        ? 'Balanced'
                        : profileId === 'accelerated'
                          ? 'Accelerated'
                          : 'Preview'}
                  </span>
                  <small>
                    {profileId === 'production'
                      ? 'Default'
                      : profileId === 'balanced'
                        ? '16 spp'
                        : profileId === 'accelerated'
                          ? '8 spp Cand.'
                          : 'Non-final'}
                  </small>
                </button>
              ))}
            </div>
            <p className="last-broadcast-production-hint">
              {selectedProfile === 'production'
                ? 'Default approved profile: 1920×1080 @ 24 FPS with original scene Eevee temporal sampling, shadows, and compositing.'
                : selectedProfile === 'balanced'
                  ? 'Opt-in CPU profile: retains 1920×1080 @ 24 FPS, camera framing, and color grading while tuning Eevee samples (16), shadow pool, and volumetrics.'
                  : selectedProfile === 'accelerated'
                    ? '1080p throughput candidate: 8 Eevee samples, compact shadows (128 MB / 0.35×), persistent scene cache, and verified hardware GPU when available. Requires human QA approval.'
                    : 'Validation-only 960×540 render for rapid timing/camera checks. Preview artifacts cannot be approved or unlock 12-shot production.'}
            </p>
          </section>

          {selected && selected.job?.jobId && selected.tasks?.length ? (
            <ShotFrameViewer
              jobId={selected.job.jobId}
              sceneId={activeSceneId && selected.tasks.some(task => task.sceneId === activeSceneId) ? activeSceneId : (selected.tasks[0].sceneId ?? '')}
              session={session}
              active={true}
            />
          ) : null}

          {/* Live Frame Telemetry & Checkpointing Metrics */}
          {activeTelemetry && (
            <section className="last-broadcast-telemetry-card" aria-label="Live frame render telemetry">
              <div className="last-broadcast-section-head">
                <strong>Frame Telemetry · {activeTelemetry.sceneId}</strong>
                <span className="last-broadcast-mono-meta">
                  {activeTelemetry.profileId} · {activeTelemetry.resolution}
                </span>
              </div>
              <div className="last-broadcast-telemetry-grid">
                <div>
                  <span className="last-broadcast-metric-label">Verified Frames</span>
                  <strong className="last-broadcast-metric-val">
                    {activeTelemetry.verifiedFrames}/{activeTelemetry.expectedFrames}
                  </strong>
                  <small>{activeTelemetry.resumedFrames > 0 ? `${activeTelemetry.resumedFrames} resumed` : `${activeTelemetry.renderedInCurrentAttempt} this attempt`}</small>
                </div>
                <div>
                  <span className="last-broadcast-metric-label">Avg Wall / CPU</span>
                  <strong className="last-broadcast-metric-val">
                    {formatDurationMs(activeTelemetry.avgFrameWallMs)} / {formatDurationMs(activeTelemetry.avgFrameCpuMs)}
                  </strong>
                  <small>{activeTelemetry.framesPerMinute ? `${activeTelemetry.framesPerMinute.toFixed(2)} f/min` : 'Awaiting frame'}</small>
                </div>
                <div>
                  <span className="last-broadcast-metric-label">Est. Remaining</span>
                  <strong className="last-broadcast-metric-val">{formatDurationMs(activeTelemetry.estimatedRemainingMs)}</strong>
                  <small>{activeTelemetry.peakRssMb !== null ? `Peak ${activeTelemetry.peakRssMb} MiB` : 'RAM pending'}</small>
                </div>
              </div>
              {selected?.run?.lastFailureClass && (
                <div className="last-broadcast-telemetry-footer">
                  Last failure classification: <code>{selected.run.lastFailureClass}</code>
                </div>
              )}
            </section>
          )}

          {/* Production Observability (Workstream 4: Durable Worker Heartbeats & Real Operational Health) */}
          {selected?.job?.jobId && (
            <section className="last-broadcast-telemetry-card" aria-label="Production worker observability">
              <div className="last-broadcast-section-head">
                <strong>Worker Observability</strong>
                <div className="last-broadcast-inline-actions">
                  {observability && (
                    <span className={`last-broadcast-health-badge ${observability.overallHealth}`}>
                      {formatHealthLabel(observability.overallHealth)}
                    </span>
                  )}
                  <button
                    type="button"
                    className="motion-btn"
                    onClick={() => void loadObservability(selected.job?.jobId)}
                    disabled={observabilityLoading}
                  >
                    {observabilityLoading ? 'Refreshing…' : 'Refresh status'}
                  </button>
                </div>
              </div>
              {observabilityError && <p className="last-broadcast-production-warning" role="status">{observabilityError}</p>}
              {observability ? (
                <>
                  {observability.healthReasons.length > 0 && (
                    <div className="last-broadcast-health-reasons" role="status">
                      {observability.healthReasons.map((reason, idx) => (
                        <div key={idx}>{reason}</div>
                      ))}
                    </div>
                  )}
                  {observability.workers.length > 0 ? (
                    <div className="last-broadcast-worker-list">
                      {observability.workers.slice(0, 3).map(entry => (
                        <div key={entry.worker.workerId} className="last-broadcast-worker-row">
                          <div className="last-broadcast-worker-top">
                            <code>{entry.worker.workerId}</code>
                            <span className={`last-broadcast-health-badge ${entry.healthStatus}`}>
                              {formatHealthLabel(entry.healthStatus)} · {formatPhaseLabel(entry.worker.phase)}
                            </span>
                          </div>
                          <div className="last-broadcast-worker-meta">
                            <span>Host: {entry.worker.hostName}</span>
                            <span>Heartbeat: {Math.round(entry.heartbeatAgeMs / 1000)}s ago</span>
                            <span>Shot: {entry.worker.currentSceneId ?? 'None'}</span>
                            <span>Lease: {entry.leaseRemainingMs !== null ? (entry.leaseRemainingMs > 0 ? formatDurationMs(entry.leaseRemainingMs) : 'Expired') : '—'}</span>
                            <span>Frames: {entry.worker.completedFrames}/{entry.worker.expectedFrames} ({entry.worker.recoveredFrames} rec · {entry.worker.failedFrames} fail)</span>
                            <span>Avg Wall/CPU: {formatDurationMs(entry.worker.avgFrameWallMs)} / {formatDurationMs(entry.worker.avgFrameCpuMs)}</span>
                            <span>ETA: {formatDurationMs(entry.worker.estimatedRemainingMs)}</span>
                            <span>
                              CPU / RAM: {entry.worker.cpuUtilizationPercent !== null ? `${entry.worker.cpuUtilizationPercent.toFixed(0)}%` : '—'} / {entry.worker.memoryRssMb !== null ? `${entry.worker.memoryRssMb} MiB${entry.memoryUsagePercent !== null ? ` (${entry.memoryUsagePercent}%)` : ''}` : '—'}
                            </span>
                          </div>
                          <div className="last-broadcast-subsystems-row">
                            <span>R2: <b>{entry.worker.r2UploadStatus}</b></span>
                            <span>DB: <b>{entry.worker.checkpointStatus}</b></span>
                            <span>Encode: <b>{entry.worker.encodingStatus}</b></span>
                            <span>Final: <b>{entry.worker.finalArtifactStatus}</b></span>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="last-broadcast-production-hint">
                      No durable worker heartbeat recorded in PostgreSQL yet for this job.
                    </p>
                  )}
                </>
              ) : (
                <p className="last-broadcast-production-hint">
                  Click "Refresh status" to inspect worker heartbeats, lease health, interruption counts, and subsystem status.
                </p>
              )}
            </section>
          )}

          {/* Verified Shot Frame Viewer (Workstream 3: Safe Legacy Recovery + Cryptographic PNG Verification) */}
          {selected?.job?.jobId && (
            <section className="last-broadcast-frame-viewer" aria-label="Verified shot frame viewer">
              <div className="last-broadcast-section-head">
                <strong>Verified Shot Frame Viewer</strong>
                <span className="last-broadcast-mono-meta">
                  {verifiedFrames
                    ? `${verifiedFrames.totalVerifiedFrames} verified · ${verifiedFrames.profileId ?? 'unset'}`
                    : 'PostgreSQL + R2 SHA-256 verified'}
                </span>
              </div>
              <div className="last-broadcast-frame-controls">
                <select
                  aria-label="Select shot for verified frame viewer"
                  className="last-broadcast-select"
                  value={viewerSceneId}
                  onChange={e => setViewerSceneId(e.target.value)}
                >
                  {selectedJobScenes.map(sceneId => (
                    <option key={sceneId} value={sceneId}>{sceneId}</option>
                  ))}
                </select>
                <button
                  type="button"
                  className="motion-btn"
                  onClick={() => void loadVerifiedFrames()}
                  disabled={framesLoading}
                >
                  {framesLoading ? 'Loading frames…' : 'Load verified frames'}
                </button>
              </div>
              {framesError && <p className="last-broadcast-production-warning" role="status">{framesError}</p>}
              {verifiedFrames?.recoveredLegacyScope && (
                <p className="last-broadcast-production-notice" role="status">
                  Legacy run scope recovered read-only: {verifiedFrames.recoveryReason}
                </p>
              )}
              {verifiedFrames && verifiedFrames.frames.length === 0 && (
                <p className="last-broadcast-production-hint">
                  No verified frame checkpoints exist yet for {verifiedFrames.sceneId}.
                </p>
              )}
              {verifiedFrames && activeVerifiedFrame && (
                <div className="last-broadcast-frame-stage">
                  <div className="last-broadcast-frame-preview">
                    {frameImageLoading ? (
                      <span className="last-broadcast-mono-meta">Verifying PNG signature and SHA-256…</span>
                    ) : frameImageError ? (
                      <span className="last-broadcast-production-warning">{frameImageError}</span>
                    ) : frameImageUrl ? (
                      <img
                        src={frameImageUrl}
                        alt={`${verifiedFrames.sceneId} verified frame ${activeVerifiedFrame.frameNumber}`}
                      />
                    ) : (
                      <span className="last-broadcast-mono-meta">Select a frame to inspect</span>
                    )}
                  </div>
                  <div className="last-broadcast-frame-nav">
                    <button
                      type="button"
                      className="motion-btn"
                      disabled={selectedFrameIndex <= 0}
                      onClick={() => setSelectedFrameIndex(i => Math.max(0, i - 1))}
                    >
                      Prev
                    </button>
                    <select
                      aria-label="Jump to verified frame"
                      className="last-broadcast-select"
                      value={selectedFrameIndex}
                      onChange={e => setSelectedFrameIndex(Number(e.target.value))}
                    >
                      {verifiedFrames.frames.map((frame, index) => (
                        <option key={frame.frameNumber} value={index}>
                          Frame {String(frame.frameNumber).padStart(4, '0')} ({index + 1}/{verifiedFrames.frames.length})
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      className="motion-btn"
                      disabled={selectedFrameIndex >= verifiedFrames.frames.length - 1}
                      onClick={() => setSelectedFrameIndex(i => Math.min(verifiedFrames.frames.length - 1, i + 1))}
                    >
                      Next
                    </button>
                  </div>
                  <div className="last-broadcast-frame-meta">
                    <span>Frame: <b>#{activeVerifiedFrame.frameNumber}</b></span>
                    <span>Size: <b>{activeVerifiedFrame.width}×{activeVerifiedFrame.height}</b></span>
                    <span>Wall / CPU: <b>{formatDurationMs(activeVerifiedFrame.wallDurationMs)} / {formatDurationMs(activeVerifiedFrame.cpuDurationMs)}</b></span>
                    <span>Attempt: <b>#{activeVerifiedFrame.attempt}</b></span>
                    <span>SHA-256: <code>{activeVerifiedFrame.sha256.slice(0, 16)}…</code></span>
                    <span>Worker: <code>{activeVerifiedFrame.workerId}</code></span>
                  </div>
                </div>
              )}
            </section>
          )}

          <div className="last-broadcast-production-actions">
            <button type="button" className="motion-btn" onClick={() => void refresh(true)} disabled={loading || busy || (readiness !== null && !readiness.firestore.configured)}>
              {loading ? 'Loading…' : historyChecked ? 'Refresh history' : 'Load production history'}
            </button>
            <button type="button" className="motion-btn primary" onClick={() => void submit('first-shot')} disabled={!eligible || busy || loading || (readiness !== null && !readiness.ready)}>
              {busy ? 'Working…' : selectedProfile === 'preview' ? 'Run Shot 01 Preview' : 'Run Shot 01 Acceptance'}
            </button>
            <button type="button" className="motion-btn" onClick={() => void submit('full-production')} disabled={!eligible || busy || loading || !firstShotAccepted || (readiness !== null && !readiness.ready)}>
              Start 12-Shot Production
            </button>
            {selected && !['completed', 'failed', 'cancelled', 'awaiting-approval', 'approved', 'Local manifest ready'].includes(status) && (
              <button type="button" className="motion-btn" onClick={() => void cancel()} disabled={busy}>Cancel run</button>
            )}
            {selected?.run?.stage === 'awaiting-approval' && selected.run.qaReport?.passed && selected.run.renderProfile !== 'preview' && (
              <button type="button" className="motion-btn primary" onClick={() => void approve()} disabled={busy}>Approve final</button>
            )}
          </div>
          {!firstShotAccepted && (
            <p className="last-broadcast-production-hint">
              12-shot dispatch unlocks only after Shot 01 (01_CITY_DAWN) renders on an approved 1080p profile, passes independent QA, and is approved. Manual refresh only — zero background polling.
            </p>
          )}

          {/* Isolated Multi-Frame Benchmark & 13h20 Throughput Comparison */}
          <section className="last-broadcast-benchmark-card" aria-label="Isolated multi-frame render benchmarks">
            <div className="last-broadcast-section-head">
              <strong>Isolated Render Benchmark · Shot 01</strong>
              <span className="last-broadcast-mono-meta">Read-only · Zero task mutation</span>
            </div>
            <div className="last-broadcast-source-actions">
              <select
                aria-label="Benchmark sampling mode"
                className="last-broadcast-select"
                value={benchmarkSamplingMode}
                onChange={e => setBenchmarkSamplingMode(e.target.value as BenchmarkSamplingMode)}
                disabled={benchmarkRunning}
              >
                <option value="representative">Representative (3f)</option>
                <option value="temporal-sequence">Temporal bursts (9f)</option>
                <option value="full-shot">Full shot (432f)</option>
              </select>
              <button
                type="button"
                className="motion-btn"
                onClick={() => void loadBenchmarks()}
                disabled={benchmarksLoading || benchmarkRunning}
              >
                {benchmarksLoading ? 'Loading…' : 'Load benchmarks'}
              </button>
              <button
                type="button"
                className="motion-btn"
                onClick={() => void runIsolatedBenchmark()}
                disabled={benchmarkRunning || busy}
              >
                {benchmarkRunning ? 'Benchmarking…' : 'Run Isolated Benchmark'}
              </button>
            </div>
            {benchmarkError && <p className="last-broadcast-production-warning" role="status">{benchmarkError}</p>}
            {benchmarks.length > 0 ? (
              <div className="last-broadcast-benchmark-table-wrap">
                <div className="last-broadcast-mono-meta">
                  {benchmarks[0].shotId} · {benchmarks[0].samplingMode ?? 'representative'} ({benchmarks[0].sampledFrames.length}f) · {benchmarks[0].hardware.effectiveCpuCores} CPU / {benchmarks[0].hardware.effectiveMemoryMb} MiB ({benchmarks[0].hardware.executionMode})
                </div>
                <table className="last-broadcast-benchmark-table">
                  <thead>
                    <tr>
                      <th>Profile</th>
                      <th>Wall</th>
                      <th>f/min</th>
                      <th>PSNR/SSIM</th>
                      <th>4,320f Est.</th>
                      <th>≤13h20 Workers</th>
                    </tr>
                  </thead>
                  <tbody>
                    {benchmarks[0].profiles.map(row => (
                      <tr key={row.profileId}>
                        <td><code>{row.profileId}</code></td>
                        <td>{formatDurationMs(row.avgWallMs)}</td>
                        <td>{row.framesPerMinute.toFixed(2)}</td>
                        <td>
                          {row.profileId === benchmarks[0].baselineProfileId
                            ? 'Baseline'
                            : row.avgPsnrDb !== null && row.avgSsim !== null
                              ? `${row.avgPsnrDb}dB / ${row.avgSsim.toFixed(3)}${row.temporalConsistency?.flickerWarning ? ' !' : ''}`
                              : '—'}
                        </td>
                        <td>
                          {row.filmProjection
                            ? formatDurationMs(row.filmProjection.singleWorkerProjectedTotalMs)
                            : formatDurationMs(row.estimatedFullShotWallMs * 10)}
                        </td>
                        <td>
                          {row.filmProjection
                            ? row.filmProjection.targetAchievableOnSingleWorker
                              ? '1 (Pass)'
                              : `${row.filmProjection.minimumEquivalentWorkersForTarget} workers`
                            : '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="last-broadcast-production-hint">
                No persisted benchmark loaded yet. Run on the Blender 5.2.5 worker host with <code>npm run benchmark:last-broadcast -- --shot 01_CITY_DAWN --mode temporal-sequence --upload-r2</code> or load stored reports.
              </p>
            )}
          </section>

          {/* Interactive 12-Shot Manifest (always independent of Firestore!) */}
          <div className="last-broadcast-production-shots">
            <h3>12-Shot Manifest · Click any shot to jump in Motion Studio</h3>
            {LAST_BROADCAST_SHOTS.map(shot => {
              const direction = getLastBroadcastShotDirection(shot.id);
              const inspected = inspection?.shots.find(item => item.shotId === shot.id);
              const task = selectedTasksByShot.get(shot.id);
              const qa = selected?.run?.sceneQaReports?.[shot.id];
              const isActive = activeSceneId === shot.id;
              const frameCount = shot.endFrame - shot.startFrame + 1;
              return (
                <div key={shot.id} className={`last-broadcast-shot-card ${isActive ? 'active' : ''}`}>
                  <button
                    type="button"
                    className="last-broadcast-shot-main"
                    onClick={() => onSelectScene?.(shot.id)}
                  >
                    <div className="last-broadcast-shot-thumb" aria-hidden="true">
                      {inspected?.previewUrl && inspected?.previewSha256 ? (
                        <img src={inspected.previewUrl} alt={`${shot.id} preview`} />
                      ) : (
                        <span>{String(shot.index).padStart(2, '0')}</span>
                      )}
                    </div>
                    <div className="last-broadcast-shot-info">
                      <div className="last-broadcast-shot-title-row">
                        <strong>{String(shot.index).padStart(2, '0')} · {direction?.title ?? shot.id}</strong>
                        <span className="last-broadcast-shot-duration">{(frameCount / 24).toFixed(1)}s</span>
                      </div>
                      <small className="last-broadcast-shot-meta">
                        {shot.camera}{inspected?.focalLengthMm ? ` · ${inspected.focalLengthMm}mm` : ''} · Frames {shot.startFrame}–{shot.endFrame}
                      </small>
                      <small className="last-broadcast-shot-status">
                        {task
                          ? `Job: ${task.status ?? 'queued'} (${task.progressPercent ?? 0}% · attempt ${task.attempt ?? 0}/${task.maxAttempts ?? 3})`
                          : inspected?.previewSha256
                            ? `Preview verified (${inspected.previewRenderEngine ?? 'Blender'})`
                            : 'Preview pending Blender inspection'}
                      </small>
                    </div>
                  </button>
                  {task?.errorMessage && (
                    <div className="last-broadcast-production-shot-evidence failed">
                      <small>{task.errorMessage}</small>
                    </div>
                  )}
                  {qa && (
                    <div className={`last-broadcast-production-shot-evidence ${qa.passed ? 'passed' : 'failed'}`}>
                      <strong>Independent QA: {qa.passed ? 'Passed' : 'Needs correction'}{typeof qa.score === 'number' ? ` · ${qa.score}/100` : ''}</strong>
                      {(qa.issues ?? []).slice(0, 2).map(issue => (
                        <small key={issue.id}>{issue.severity.toUpperCase()} · {issue.code}: {issue.message}</small>
                      ))}
                    </div>
                  )}
                  {task?.outputArtifactUri && (
                    <small className="last-broadcast-production-artifact">
                      R2 artifact · SHA-256 {task.outputSha256?.slice(0, 16) ?? 'recorded'}…
                    </small>
                  )}
                </div>
              );
            })}
          </div>

          <div className="last-broadcast-production-jobs">
            <h3>Durable production runs</h3>
            {loading ? (
              <p>Loading durable job history…</p>
            ) : jobs.length === 0 ? (
              <p>
                {historyChecked
                  ? 'No durable production runs found for your account.'
                  : 'Production history has not been queried. Click "Load production history" when needed.'}
              </p>
            ) : (
              jobs.map(item => {
                const id = item.job?.jobId ?? '';
                const itemStatus = String(item.job?.status ?? item.job?.state ?? item.run?.stage ?? 'unknown');
                return (
                  <button
                    key={id}
                    type="button"
                    className={`last-broadcast-production-job ${selectedId === id ? 'selected' : ''}`}
                    onClick={() => setSelectedId(id)}
                  >
                    <span><strong>{id.slice(0, 14) || 'Production run'}</strong><small>{itemStatus}</small></span>
                    <span>{item.progress?.completedScenes ?? 0}/{item.progress?.totalScenes ?? 12}</span>
                  </button>
                );
              })
            )}
          </div>

          {selected?.run?.finalArtifact && (
            <div className="last-broadcast-production-final-evidence">
              <strong>Final artifact persisted and verified</strong>
              <span>{selected.run.finalArtifact.width} × {selected.run.finalArtifact.height} · {selected.run.finalArtifact.fps} fps · {selected.run.finalArtifact.durationSec}s</span>
              <small>SHA-256 {selected.run.finalArtifact.sha256?.slice(0, 24) ?? 'recorded'}… · Export {selected.run.finalArtifact.exportId}</small>
            </div>
          )}

          {selected?.run?.recentHistory?.length ? (
            <details className="last-broadcast-production-history">
              <summary>Audit and recovery history ({selected.run.historyCount ?? selected.run.recentHistory.length})</summary>
              {selected.run.recentHistory.slice(-12).reverse().map(entry => (
                <div key={`${entry.seq}-${entry.event}`}>
                  <strong>{entry.event.replaceAll('-', ' ')}</strong>
                  <small>{entry.timestamp} · {entry.actor} · {entry.stage}</small>
                  {entry.notes && <small>{entry.notes}</small>}
                </div>
              ))}
            </details>
          ) : null}

          {selected?.run?.finalDownloadUrl && (
            <div className="last-broadcast-production-review">
              <h3>Final review</h3>
              <video src={selected.run.finalDownloadUrl} controls playsInline preload="metadata" />
              <a href={selected.run.finalDownloadUrl} target="_blank" rel="noreferrer">Open final render</a>
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}
