import { useCallback, useEffect, useMemo, useState } from 'react';
import { apiUrl } from '../../services/apiUrl';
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
  getProductionReadiness,
  inspectLastBroadcastBlenderSource,
  verifyProductionReadiness,
  type CreativeProductionApiError,
  type ProductionConnectivityVerificationResult,
  type ProductionReadinessStatus,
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
    outputArtifactUri?: string;
    outputSha256?: string;
  }>;
  run?: {
    runId?: string;
    stage?: string;
    errorMessage?: string;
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

  const eligible = isLastBroadcastProject(project)
    && project.scenes.length === LAST_BROADCAST_SHOTS.length
    && project.fps === 24
    && project.width === 1920
    && project.height === 1080;

  // Read-only, zero-Firestore, zero-Gemini source capability, readiness & cached inspection probe.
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
    ]).then(([status, readinessStatus]) => {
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
    });
    return () => { cancelled = true; };
  }, [onInspectionReady]);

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
      setSelectedId(current => current && next.some(item => item.job?.jobId === current)
        ? current
        : next[0]?.job?.jobId ?? '');
      setError('');
      setQuotaInfo(null);
      setHistoryChecked(true);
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
  }, [session, onRequireSignIn]);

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

  const selected = useMemo(
    () => jobs.find(item => item.job?.jobId === selectedId) ?? jobs[0] ?? null,
    [jobs, selectedId],
  );

  const selectedTasksByShot = useMemo(() => {
    const map = new Map<string, NonNullable<ProductionJobView['tasks']>[number]>();
    for (const task of selected?.tasks ?? []) {
      if (task.sceneId) map.set(task.sceneId, task);
    }
    return map;
  }, [selected]);

  const firstShotAccepted = jobs.some(item =>
    item.tasks?.length === 1
    && item.tasks[0]?.sceneId === LAST_BROADCAST_SHOTS[0].id
    && item.tasks[0]?.status === 'completed'
    && item.run?.stage === 'approved'
    && item.run?.qaReport?.passed === true
    && Boolean(item.run?.finalArtifact),
  );

  const submit = async (mode: 'first-shot' | 'full-production') => {
    if (!eligible || busy) return;
    if (!session) {
      onRequireSignIn?.('Sign in to dispatch a durable Blender production run.');
      return;
    }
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
            idempotencyKey: `last-broadcast-${mode === 'first-shot' ? 'acceptance' : 'full'}-rev10-${project.id}-${crypto.randomUUID()}`,
            maxAttemptsPerScene: 3,
          }),
        },
      );
      const id = result.job?.jobId ?? result.run?.runId ?? '';
      setSelectedId(id);
      setNotice(mode === 'first-shot'
        ? 'Shot 01 acceptance job accepted. No other shots have been queued.'
        : 'Full 12-shot production job accepted. Use Refresh History to inspect worker progress.');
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

          <div className="last-broadcast-production-actions">
            <button type="button" className="motion-btn" onClick={() => void refresh(true)} disabled={loading || busy || (readiness !== null && !readiness.firestore.configured)}>
              {loading ? 'Loading…' : historyChecked ? 'Refresh history' : 'Load production history'}
            </button>
            <button type="button" className="motion-btn primary" onClick={() => void submit('first-shot')} disabled={!eligible || busy || loading || (readiness !== null && !readiness.ready)}>
              {busy ? 'Working…' : 'Run Shot 01 Acceptance'}
            </button>
            <button type="button" className="motion-btn" onClick={() => void submit('full-production')} disabled={!eligible || busy || loading || !firstShotAccepted || (readiness !== null && !readiness.ready)}>
              Start 12-Shot Production
            </button>
            {selected && !['completed', 'failed', 'cancelled', 'awaiting-approval', 'approved', 'Local manifest ready'].includes(status) && (
              <button type="button" className="motion-btn" onClick={() => void cancel()} disabled={busy}>Cancel run</button>
            )}
            {selected?.run?.stage === 'awaiting-approval' && selected.run.qaReport?.passed && (
              <button type="button" className="motion-btn primary" onClick={() => void approve()} disabled={busy}>Approve final</button>
            )}
          </div>
          {!firstShotAccepted && (
            <p className="last-broadcast-production-hint">
              12-shot dispatch unlocks only after Shot 01 (01_CITY_DAWN) renders, passes independent QA, and is approved. Manual refresh only — zero background polling.
            </p>
          )}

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
