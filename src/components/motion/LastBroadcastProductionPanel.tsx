
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { getFreshIdToken, type FirebaseSession } from '../../services/firebaseRest';
import type { MotionProject } from '../../lib/motion/motionTypes';
import { motionProjectToProductionIr } from '../../lib/motion/engine/productionIr';
import {
  applyLastBroadcastShotManifest,
  isLastBroadcastProject,
  LAST_BROADCAST_SHOTS,
} from '../../lib/motion/lastBroadcastProduction';

type ProductionJobView = {
  job?: { jobId?: string; status?: string; state?: string; [key: string]: unknown };
  progress?: { completedScenes?: number; totalScenes?: number; overallProgressPercent?: number; [key: string]: unknown };
  tasks?: Array<{ taskId?: string; sceneId?: string; status?: string; progressPercent?: number; errorMessage?: string; attempt?: number; maxAttempts?: number; outputArtifactUri?: string; outputSha256?: string }>;
  run?: {
    runId?: string;
    stage?: string;
    finalDownloadUrl?: string | null;
    finalArtifact?: { exportId?: string; sha256?: string; durationSec?: number; width?: number; height?: number; fps?: number; fileSize?: number };
    qaReport?: { passed?: boolean; score?: number };
    sceneQaReports?: Record<string, { passed?: boolean; score?: number; reviewedAt?: string; issues?: Array<{ id: string; severity: string; code: string; message: string; recommendedAction: string }> }>;
    historyCount?: number;
    recentHistory?: Array<{ seq: number; timestamp: string; actor: string; event: string; stage: string; notes?: string }>;
    [key: string]: unknown;
  };
  exportJob?: { status?: string; progress?: number; [key: string]: unknown } | null;
};

type Props = {
  project: MotionProject;
  session: FirebaseSession;
  onClose: () => void;
};

async function request<T>(session: FirebaseSession, path: string, init?: RequestInit): Promise<T> {
  const token = await getFreshIdToken(session);
  let response = await fetch(path, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
  });
  if (response.status === 401) {
    const refreshed = await getFreshIdToken(session, true);
    response = await fetch(path, {
      ...init,
      headers: {
        Authorization: `Bearer ${refreshed}`,
        'Content-Type': 'application/json',
        ...(init?.headers ?? {}),
      },
    });
  }
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(body.message ?? body.error ?? `Production request failed (${response.status}).`);
  return body as T;
}

export default function LastBroadcastProductionPanel({ project, session, onClose }: Props) {
  const [jobs, setJobs] = useState<ProductionJobView[]>([]);
  const [selectedId, setSelectedId] = useState('');
  const [loading, setLoading] = useState(false);
  const [historyChecked, setHistoryChecked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const quotaBlockedRef = useRef(false);
  const eligible = isLastBroadcastProject(project)
    && project.scenes.length === LAST_BROADCAST_SHOTS.length
    && project.fps === 24
    && project.width === 1920
    && project.height === 1080;

  const refresh = useCallback(async (manual = false) => {
    if (!manual) return;
    quotaBlockedRef.current = false;
    try {
      const result = await request<{ jobs?: ProductionJobView[] }>(session, '/api/creative/production/jobs?limit=20');
      const next = result.jobs ?? [];
      setJobs(next);
      setSelectedId(current => current && next.some(item => item.job?.jobId === current)
        ? current
        : next[0]?.job?.jobId ?? '');
      setError('');
      setHistoryChecked(true);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to load production jobs.';
      if (/quota|resource_exhausted|rate.?limit/i.test(message)) quotaBlockedRef.current = true;
      setError(message);
      setHistoryChecked(true);
    } finally {
      setLoading(false);
    }
  }, [session]);

  // Opening the editor must never trigger Firestore history reads. History is opt-in.
  // The local 12-shot manifest below remains available even when cloud quota is exhausted.

  const selected = useMemo(
    () => jobs.find(item => item.job?.jobId === selectedId) ?? jobs[0] ?? null,
    [jobs, selectedId],
  );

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
      // Acceptance is deliberately isolated: only shot 01 is queued, and full-film
      // audio tracks are excluded so unrelated timeline material cannot contaminate
      // the 18-second single-shot QA/export. The authored 12-shot project is untouched.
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
        : 'Full 12-shot production job accepted. Shot progress and review evidence will update below.');
      await refresh();
      if (id) setSelectedId(id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit the production job.');
    } finally {
      setBusy(false);
    }
  };

  const cancel = async () => {
    const id = selected?.job?.jobId;
    if (!id || busy) return;
    setBusy(true);
    setError('');
    try {
      await request(session, `/api/creative/production/jobs/${encodeURIComponent(id)}/cancel`, { method: 'POST', body: '{}' });
      setNotice('Cancellation requested. The worker will stop at its next safe cancellation check.');
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to cancel this job.');
    } finally {
      setBusy(false);
    }
  };

  const approve = async () => {
    const id = selected?.job?.jobId;
    if (!id || busy) return;
    setBusy(true);
    setError('');
    try {
      await request(session, `/api/creative/production/jobs/${encodeURIComponent(id)}/approve`, {
        method: 'POST',
        body: JSON.stringify({ notes: 'Reviewed in Motion Studio.' }),
      });
      setNotice('Final production approved.');
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to approve this production.');
    } finally {
      setBusy(false);
    }
  };

  const completed = selected?.progress?.completedScenes ?? 0;
  const total = selected?.progress?.totalScenes ?? LAST_BROADCAST_SHOTS.length;
  const percent = selected?.progress?.overallProgressPercent ?? (total > 0 ? Math.max(0, Math.min(100, Math.round((Number(completed) / Number(total)) * 100))) : 0);
  const status = String(selected?.job?.status ?? selected?.job?.state ?? selected?.run?.stage ?? 'No run yet');

  return (
    <div className="last-broadcast-production-backdrop" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) onClose(); }}>
      <section className="last-broadcast-production-panel" role="dialog" aria-modal="true" aria-labelledby="last-broadcast-production-title">
        <header className="last-broadcast-production-header">
          <div><span className="motion-eyebrow">DURABLE PRODUCTION · BLENDER 5.2.5</span><h2 id="last-broadcast-production-title">The Last Broadcast</h2><p>12 shots · 4,320 frames · 24 fps · 1920 × 1080</p></div>
          <button type="button" className="motion-btn" onClick={onClose}>Close</button>
        </header>
        <div className="last-broadcast-production-body">
          <div className="last-broadcast-production-summary">
            <div><strong>{status}</strong><span>Selected production status</span></div>
            <div><strong>{completed}/{total}</strong><span>Shots completed</span></div>
            <div><strong>{percent}%</strong><span>Shot completion</span></div>
          </div>
          <div className="last-broadcast-production-progress"><span style={{ width: `${percent}%` }} /></div>
          {!eligible && <p className="last-broadcast-production-warning">This project does not match the locked production contract. Open the 12-scene, 24 fps, 1920 × 1080 “The Last Broadcast” project before dispatch.</p>}
          {error && <p className="last-broadcast-production-warning" role="status">{/quota|resource_exhausted|rate.?limit/i.test(error) ? 'Production history is temporarily unavailable because the Firestore quota is exhausted. Your local 12-shot project manifest remains available below.' : error}</p>}
          {notice && <p className="last-broadcast-production-notice" role="status">{notice}</p>}
          <div className="last-broadcast-production-actions">
            <button type="button" className="motion-btn" onClick={() => void refresh(true)} disabled={loading || busy}>{historyChecked ? 'Retry production history' : 'Load production history'}</button>
            <button type="button" className="motion-btn primary" onClick={() => void submit('first-shot')} disabled={!eligible || busy || loading}>
              {busy ? 'Working…' : 'Run shot 01 acceptance'}
            </button>
            <button type="button" className="motion-btn" onClick={() => void submit('full-production')} disabled={!eligible || busy || loading || !firstShotAccepted}>
              Start 12-shot production
            </button>
            {!firstShotAccepted && <p className="last-broadcast-production-warning">Full production unlocks after shot 01 is rendered, independently QA-passed and approved.</p>}
            {selected && !['completed', 'failed', 'cancelled', 'awaiting-approval', 'approved'].includes(status) && <button type="button" className="motion-btn" onClick={() => void cancel()} disabled={busy}>Cancel run</button>}
            {selected?.run?.stage === 'awaiting-approval' && selected.run.qaReport?.passed && <button type="button" className="motion-btn primary" onClick={() => void approve()} disabled={busy}>Approve final</button>}
          </div>
          <div className="last-broadcast-production-jobs">
            <h3>Production runs</h3>
            {loading ? <p>Loading durable job history…</p> : jobs.length === 0 ? <p>{historyChecked ? 'No production runs are available in the history response.' : 'Production history has not been queried. The local shot manifest is independent of Firestore.'}</p> : jobs.map(item => {
              const id = item.job?.jobId ?? '';
              const itemStatus = String(item.job?.status ?? item.job?.state ?? item.run?.stage ?? 'unknown');
              return <button key={id} type="button" className={`last-broadcast-production-job ${selectedId === id ? 'selected' : ''}`} onClick={() => setSelectedId(id)}>
                <span><strong>{id.slice(0, 12) || 'Production run'}</strong><small>{itemStatus}</small></span>
                <span>{item.progress?.completedScenes ?? 0}/{item.progress?.totalScenes ?? 12}</span>
              </button>;
            })}
          </div>
          <div className="last-broadcast-production-shots"><h3>Project shot manifest · local</h3>{LAST_BROADCAST_SHOTS.map(shot => <div key={shot.id} className="last-broadcast-production-shot"><span>{String(shot.index).padStart(2, '0')} · {shot.id.replace(/^\\d+_/, '').replaceAll('_', ' ')}</span><span>Frames {shot.startFrame}–{shot.endFrame}</span><span>{((shot.endFrame - shot.startFrame + 1) / 24).toFixed(1)}s</span></div>)}</div>
          {selected?.tasks?.length ? <div className="last-broadcast-production-shots"><h3>Shot execution and evidence</h3>{selected.tasks.map(task => {
            const qa = task.sceneId ? selected.run?.sceneQaReports?.[task.sceneId] : undefined;
            return <div key={task.taskId ?? task.sceneId} className="last-broadcast-production-shot-wrap">
              <div className="last-broadcast-production-shot"><span>{task.sceneId ?? 'Scene'}</span><span>{task.status ?? 'queued'}{typeof task.attempt === 'number' ? ` · ${task.attempt}/${task.maxAttempts ?? 3}` : ''}</span><span>{typeof task.progressPercent === 'number' ? `${task.progressPercent}%` : task.errorMessage ?? ''}</span></div>
              {qa && <div className={`last-broadcast-production-shot-evidence ${qa.passed ? 'passed' : 'failed'}`}>
                <strong>Independent shot QA: {qa.passed ? 'Passed' : 'Needs correction'}{typeof qa.score === 'number' ? ` · ${qa.score}/100` : ''}</strong>
                {(qa.issues ?? []).slice(0, 2).map(issue => <small key={issue.id}>{issue.severity.toUpperCase()} · {issue.code}: {issue.message} Suggested: {issue.recommendedAction}</small>)}
              </div>}
              {task.outputArtifactUri && <small className="last-broadcast-production-artifact">Persisted shot artifact · SHA-256 {task.outputSha256?.slice(0, 16) ?? 'recorded'}…</small>}
            </div>;
          })}</div> : null}
          {selected?.run?.finalArtifact && <div className="last-broadcast-production-final-evidence"><strong>Final artifact persisted and verified</strong><span>{selected.run.finalArtifact.width} × {selected.run.finalArtifact.height} · {selected.run.finalArtifact.fps} fps · {selected.run.finalArtifact.durationSec}s</span><small>SHA-256 {selected.run.finalArtifact.sha256?.slice(0, 24) ?? 'recorded'}… · Export {selected.run.finalArtifact.exportId}</small></div>}
          {selected?.run?.recentHistory?.length ? <details className="last-broadcast-production-history"><summary>Audit and recovery history ({selected.run.historyCount ?? selected.run.recentHistory.length})</summary>{selected.run.recentHistory.slice(-12).reverse().map(entry => <div key={`${entry.seq}-${entry.event}`}><strong>{entry.event.replaceAll('-', ' ')}</strong><small>{entry.timestamp} · {entry.actor} · {entry.stage}</small>{entry.notes && <small>{entry.notes}</small>}</div>)}</details> : null}
          {selected?.run?.finalDownloadUrl && <div className="last-broadcast-production-review"><h3>Final review</h3><video src={selected.run.finalDownloadUrl} controls playsInline preload="metadata" /><a href={selected.run.finalDownloadUrl} target="_blank" rel="noreferrer">Open final render</a></div>}
        </div>
      </section>
    </div>
  );
}
