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
  getLastBroadcastSourceStatus,
  getProductionJobObservability,
  getProductionReadiness,
  getProductionRenderProfiles,
  inspectLastBroadcastBlenderSource,
  listLastBroadcastBenchmarks,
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
} from '../../services/creativeProductionService';

type DrawerTabId = 'render' | 'frames' | 'health' | 'benchmarks';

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
  const [activeTab, setActiveTab] = useState<DrawerTabId>('render');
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

  // Production Observability (strictly manual refresh)
  const [observability, setObservability] = useState<ProductionJobObservabilitySnapshot | null>(null);
  const [observabilityLoading, setObservabilityLoading] = useState(false);
  const [observabilityError, setObservabilityError] = useState('');

  // Unified Verified Shot Frame Viewer selection & badge count
  const [viewerSceneId, setViewerSceneId] = useState<string>(LAST_BROADCAST_SHOTS[0].id);
  const [loadedFrameCount, setLoadedFrameCount] = useState<number | null>(null);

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

  // Strict manual history refresh — zero background polling.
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

  const expectedFramesByScene = useMemo(() => {
    const map: Record<string, number> = {};
    for (const shot of LAST_BROADCAST_SHOTS) {
      map[shot.id] = shot.endFrame - shot.startFrame + 1;
    }
    return map;
  }, []);

  useEffect(() => {
    if (selectedJobScenes.length > 0 && !selectedJobScenes.includes(viewerSceneId)) {
      setViewerSceneId(selectedJobScenes[0]);
    }
  }, [selectedJobScenes, viewerSceneId]);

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
    if (viewerSceneId && map[viewerSceneId]) return map[viewerSceneId];
    if (activeSceneId && map[activeSceneId]) return map[activeSceneId];
    const firstKey = Object.keys(map)[0];
    return firstKey ? map[firstKey] : null;
  }, [selected, viewerSceneId, activeSceneId]);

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

  const resumeVerifiedFrames = async () => {
    const id = selected?.job?.jobId;
    const failedTask = selected?.tasks?.find(task => task.status === 'failed');
    const sceneId = failedTask?.sceneId;
    if (!id || !sceneId || busy || !session || selected?.run?.lastFailureClass !== 'FRAME_STALLED') return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const result = await request<{
        recovery?: { mode?: string; verifiedFrameCount?: number; expectedFrameCount?: number; firstFrameToRender?: number; profileId?: string };
      }>(session, `/api/creative/production/jobs/${encodeURIComponent(id)}/retry`, {
        method: 'POST',
        body: JSON.stringify({ sceneId }),
      });
      const recovery = result.recovery;
      if (recovery?.mode !== 'verified-frame-resume' || !Number.isInteger(recovery.firstFrameToRender)) {
        throw new Error('The server accepted a retry but did not confirm verified-frame recovery. Refresh history before taking any further action.');
      }
      setNotice(`Verified-frame recovery queued: ${recovery.verifiedFrameCount}/${recovery.expectedFrameCount} frames preserved. Rendering resumes at frame ${recovery.firstFrameToRender} (${recovery.profileId ?? 'original profile'}).`);
      await refresh(true);
      setSelectedId(id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to resume from verified frames.');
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

  const openShotInFramesTab = (shotId: string) => {
    setViewerSceneId(shotId);
    setActiveTab('frames');
  };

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

        {/* Persistent top KPI strip & 4-section tab bar */}
        <div className="last-broadcast-drawer-pinned">
          <div className="last-broadcast-production-summary">
            <div><strong>{status}</strong><span>Production state</span></div>
            <div><strong>{completed}/{total}</strong><span>Shots rendered</span></div>
            <div><strong>{percent}%</strong><span>Progress</span></div>
          </div>
          <div className="last-broadcast-production-progress"><span style={{ width: `${percent}%` }} /></div>

          <nav className="last-broadcast-drawer-tabs" role="tablist" aria-label="Production workspace sections">
            {([
              { id: 'render', label: 'Render', badge: jobs.length > 0 ? String(jobs.length) : null },
              { id: 'frames', label: 'Frames', badge: loadedFrameCount !== null ? String(loadedFrameCount) : null },
              { id: 'health', label: 'Health', badge: observability ? formatHealthLabel(observability.overallHealth) : (readiness && !readiness.ready ? 'Setup' : null) },
              { id: 'benchmarks', label: 'Benchmarks', badge: benchmarks.length > 0 ? String(benchmarks.length) : null },
            ] as const).map(tab => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                id={`lb-tab-${tab.id}`}
                aria-selected={activeTab === tab.id}
                aria-controls={`lb-tabpanel-${tab.id}`}
                className={`last-broadcast-drawer-tab ${activeTab === tab.id ? 'active' : ''}`}
                onClick={() => setActiveTab(tab.id)}
              >
                <span>{tab.label}</span>
                {tab.badge && <small>{tab.badge}</small>}
              </button>
            ))}
          </nav>
        </div>

        <div className="last-broadcast-production-body">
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

          {/* TAB 1: RENDER (Profile, Dispatch Actions, 12-Shot Manifest, Durable Runs, Final Review) */}
          {activeTab === 'render' && (
            <div role="tabpanel" id="lb-tabpanel-render" aria-labelledby="lb-tab-render" className="last-broadcast-tab-stack">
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

              <div className="last-broadcast-production-actions">
                <button type="button" className="motion-btn" onClick={() => void refresh(true)} disabled={loading || busy || (readiness !== null && !readiness.firestore.configured)}>
                  {loading ? 'Loading…' : historyChecked ? 'Refresh history' : 'Load production history'}
                </button>
                {selected?.job?.status === 'failed' && selected.run?.lastFailureClass === 'FRAME_STALLED' && selected.tasks?.some(task => task.status === 'failed' && Boolean(task.sceneId)) && (
                  <button type="button" className="motion-btn primary" onClick={() => void resumeVerifiedFrames()} disabled={busy || loading || !session}>
                    {busy ? 'Verifying…' : 'Resume from verified frames'}
                  </button>
                )}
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
                        onClick={() => {
                          setSelectedId(id);
                          setObservability(null);
                          setObservabilityError('');
                        }}
                      >
                        <span><strong>{id.slice(0, 18) || 'Production run'}</strong><small>{itemStatus}{item.run?.renderProfile ? ` · ${item.run.renderProfile}` : ''}</small></span>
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

              {selected?.run?.finalDownloadUrl && (
                <div className="last-broadcast-production-review">
                  <h3>Final review</h3>
                  <video src={selected.run.finalDownloadUrl} controls playsInline preload="metadata" />
                  <a href={selected.run.finalDownloadUrl} target="_blank" rel="noreferrer">Open final render</a>
                </div>
              )}

              <div className="last-broadcast-production-shots">
                <h3>12-Shot Manifest · Click to jump in Motion Studio</h3>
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
                      {task && selected?.job?.jobId && (
                        <div className="last-broadcast-shot-quick-bar">
                          <button
                            type="button"
                            className="motion-btn"
                            onClick={() => openShotInFramesTab(shot.id)}
                          >
                            Inspect verified frames
                          </button>
                        </div>
                      )}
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
            </div>
          )}

          {/* TAB 2: FRAMES (Unified Verified Shot Frame Viewer + Live Frame Telemetry) */}
          {activeTab === 'frames' && (
            <div role="tabpanel" id="lb-tabpanel-frames" aria-labelledby="lb-tab-frames" className="last-broadcast-tab-stack">
              {selected?.job?.jobId ? (
                <>
                  <ShotFrameViewer
                    jobId={selected.job.jobId}
                    sceneOptions={selectedJobScenes}
                    selectedSceneId={viewerSceneId}
                    onSelectSceneId={setViewerSceneId}
                    expectedFramesByScene={expectedFramesByScene}
                    session={session}
                    onRequireSignIn={onRequireSignIn}
                    onLoadedCountChange={setLoadedFrameCount}
                  />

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
                      {selected.run?.lastFailureClass && (
                        <div className="last-broadcast-telemetry-footer">
                          Last failure classification: <code>{selected.run.lastFailureClass}</code>
                        </div>
                      )}
                    </section>
                  )}
                </>
              ) : (
                <section className="last-broadcast-source-card" aria-label="Select production job for frame viewer">
                  <strong>No production run selected</strong>
                  <p className="last-broadcast-production-hint">
                    Load your durable production history first to inspect SHA-256 verified PNG checkpoints and play back rendered frames.
                  </p>
                  <div className="last-broadcast-source-actions">
                    <button
                      type="button"
                      className="motion-btn primary"
                      onClick={() => void refresh(true)}
                      disabled={loading || busy || (readiness !== null && !readiness.firestore.configured)}
                    >
                      {loading ? 'Loading…' : 'Load production history'}
                    </button>
                  </div>
                </section>
              )}
            </div>
          )}

          {/* TAB 3: HEALTH (Hosted Blender Source & Readiness, Worker Observability, Audit History) */}
          {activeTab === 'health' && (
            <div role="tabpanel" id="lb-tabpanel-health" aria-labelledby="lb-tab-health" className="last-broadcast-tab-stack">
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
                      onClick={() => void loadObservability(selected?.job?.jobId)}
                      disabled={observabilityLoading || !selected?.job?.jobId}
                    >
                      {observabilityLoading ? 'Refreshing…' : 'Refresh status'}
                    </button>
                  </div>
                </div>
                {observabilityError && <p className="last-broadcast-production-warning" role="status">{observabilityError}</p>}
                {!selected?.job?.jobId ? (
                  <div className="last-broadcast-tab-stack">
                    <p className="last-broadcast-production-hint">
                      Load production history to inspect durable PostgreSQL worker heartbeats, lease expiry, and subsystem health.
                    </p>
                    <div className="last-broadcast-source-actions">
                      <button
                        type="button"
                        className="motion-btn"
                        onClick={() => void refresh(true)}
                        disabled={loading || busy || (readiness !== null && !readiness.firestore.configured)}
                      >
                        {loading ? 'Loading…' : 'Load production history'}
                      </button>
                    </div>
                  </div>
                ) : observability ? (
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

              {selected?.run?.recentHistory?.length ? (
                <details className="last-broadcast-production-history" open>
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
            </div>
          )}

          {/* TAB 4: BENCHMARKS (Isolated Multi-Frame Benchmark & 13h20 Throughput Analysis) */}
          {activeTab === 'benchmarks' && (
            <div role="tabpanel" id="lb-tabpanel-benchmarks" aria-labelledby="lb-tab-benchmarks" className="last-broadcast-tab-stack">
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
                    className="motion-btn primary"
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
                    No persisted benchmark loaded yet. Run on the Blender 5.2.5 worker host with <code>npm run benchmark:last-broadcast -- --shot 01_CITY_DAWN --mode temporal-sequence --upload-r2</code> or click "Load benchmarks".
                  </p>
                )}
              </section>
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}
