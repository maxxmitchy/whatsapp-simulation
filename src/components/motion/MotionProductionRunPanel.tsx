import { Activity, AlertCircle, CheckCircle2, Clock3, Loader2, RefreshCw, ShieldCheck, X } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { motionProjectToProductionIr } from '../../lib/motion/engine/productionIr';
import { applyLastBroadcastShotManifest, getLastBroadcastShot, isLastBroadcastProject } from '../../lib/motion/lastBroadcastProduction';
import type { MotionProject } from '../../lib/motion/motionTypes';
import type { FirebaseSession } from '../../services/firebaseRest';
import {
  approveCreativeProductionJob,
  cancelCreativeProductionJob,
  getProductionReadiness,
  listCreativeProductionJobs,
  submitCreativeProductionJob,
  type CreativeProductionApiError,
  type CreativeProductionJobStatus,
  type ProductionReadinessStatus,
} from '../../services/creativeProductionService';

interface MotionProductionRunPanelProps {
  open: boolean;
  onClose: () => void;
  project: MotionProject;
  session: FirebaseSession | null;
  onRequireSignIn: (reason: string) => void;
}

function formatTimestamp(value: string | number): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? 'Unknown time' : date.toLocaleString();
}

function isTerminal(status: string): boolean {
  return status === 'completed' || status === 'failed' || status === 'cancelled';
}

export default function MotionProductionRunPanel({ open, onClose, project, session, onRequireSignIn }: MotionProductionRunPanelProps) {
  const [jobs, setJobs] = useState<CreativeProductionJobStatus[]>([]);
  const [loading, setLoading] = useState(false);
  const [historyLoaded, setHistoryLoaded] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [actingJobId, setActingJobId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [quotaPaused, setQuotaPaused] = useState(false);
  const [readiness, setReadiness] = useState<ProductionReadinessStatus | null>(null);
  const idempotencyKeyRef = useRef<string | null>(null);
  const signInPromptedRef = useRef(false);

  useEffect(() => { idempotencyKeyRef.current = null; }, [project.id]);

  const refresh = useCallback(async () => {
    if (!session?.idToken) return;
    setLoading(true);
    try {
      const result = await listCreativeProductionJobs(session.idToken, 15);
      setJobs(result.jobs);
      setError(null);
      setQuotaPaused(false);
      setHistoryLoaded(true);
    } catch (cause) {
      const apiErr = cause as CreativeProductionApiError;
      const msg = apiErr instanceof Error ? apiErr.message : 'Could not load production history.';
      setError(msg);
      if (apiErr.status === 429 || apiErr.code === 'FIRESTORE_QUOTA_EXHAUSTED' || /quota|resource_exhausted|429/i.test(msg)) {
        setQuotaPaused(true);
      }
      setHistoryLoaded(true);
    } finally {
      setLoading(false);
    }
  }, [session?.idToken]);

  // Probe server Firestore/R2 readiness without touching Firestore quota.
  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    void getProductionReadiness()
      .then(status => { if (!cancelled) setReadiness(status); })
      .catch(() => undefined);
    return () => { cancelled = true; };
  }, [open]);

  // Do NOT hammer Firestore with aggressive 5-second background polling.
  // Fetch once when opened (only when Firestore checkpoints are configured); schedule a gentle 20s refresh only while active jobs run.
  useEffect(() => {
    if (!open) { signInPromptedRef.current = false; return; }
    if (!session?.idToken) {
      if (!signInPromptedRef.current) {
        signInPromptedRef.current = true;
        onRequireSignIn('Sign in to run and recover durable Motion Studio productions.');
      }
      return;
    }
    signInPromptedRef.current = false;
    if (readiness && !readiness.firestore.configured) return;
    if (!historyLoaded && !quotaPaused) {
      void refresh();
    }
  }, [open, session?.idToken, historyLoaded, quotaPaused, readiness, refresh, onRequireSignIn]);

  const hasActiveJob = jobs.some(item => !isTerminal(item.job.status));

  useEffect(() => {
    if (!open || !session?.idToken || !hasActiveJob || quotaPaused) return;
    const timer = window.setTimeout(() => { void refresh(); }, 20_000);
    return () => window.clearTimeout(timer);
  }, [open, session?.idToken, hasActiveJob, quotaPaused, jobs, refresh]);

  const handleSubmit = async () => {
    if (!session?.idToken) {
      onRequireSignIn('Sign in to start a durable production run.');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const baseIr = motionProjectToProductionIr(project);
      const ir = isLastBroadcastProject(project) ? applyLastBroadcastShotManifest(baseIr) : baseIr;
      const idempotencyKey = idempotencyKeyRef.current ?? `motion-studio:${project.id}:${crypto.randomUUID()}`;
      idempotencyKeyRef.current = idempotencyKey;
      await submitCreativeProductionJob({ ir, idempotencyKey, maxAttemptsPerScene: 3 }, session.idToken);
      idempotencyKeyRef.current = null;
      await refresh();
    } catch (cause) {
      const status = (cause as { status?: number })?.status;
      if (status === 400 || status === 422) idempotencyKeyRef.current = null;
      setError(cause instanceof Error ? cause.message : 'Production submission failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancel = async (jobId: string) => {
    if (!session?.idToken) return;
    setActingJobId(jobId);
    setError(null);
    try {
      await cancelCreativeProductionJob(jobId, session.idToken);
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not cancel this production.');
    } finally {
      setActingJobId(null);
    }
  };

  const handleApprove = async (jobId: string) => {
    if (!session?.idToken) return;
    setActingJobId(jobId);
    setError(null);
    try {
      await approveCreativeProductionJob(jobId, session.idToken, 'Approved in Motion Studio.');
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not approve this production.');
    } finally {
      setActingJobId(null);
    }
  };

  if (!open) return null;

  return (
    <div className="motion-production-overlay" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) onClose(); }}>
      <section className="motion-production-panel" role="dialog" aria-modal="true" aria-labelledby="motion-production-title">
        <header className="motion-production-header">
          <div>
            <div className="motion-production-eyebrow"><Activity size={13} /> DURABLE PRODUCTION</div>
            <h2 id="motion-production-title">Production runs</h2>
            <p>Recoverable scene workers, export status and approval history.</p>
          </div>
          <button type="button" className="motion-production-icon-button" aria-label="Close production runs" onClick={onClose}><X size={18} /></button>
        </header>

        <div className="motion-production-toolbar">
          <button type="button" className="motion-production-primary" disabled={submitting || !project.scenes.length || (readiness !== null && !readiness.ready)} onClick={() => void handleSubmit()}>
            {submitting ? <Loader2 size={14} className="motion-production-spin" /> : <Activity size={14} />}
            {submitting ? 'Submitting…' : 'Run current project'}
          </button>
          <button type="button" className="motion-production-secondary" disabled={loading || (readiness !== null && !readiness.firestore.configured)} onClick={() => void refresh()}>
            {loading ? <Loader2 size={14} className="motion-production-spin" /> : <RefreshCw size={14} />} Refresh
          </button>
          <span className="motion-production-poll-note">
            <Clock3 size={12} /> {quotaPaused ? 'Paused on Firestore quota' : hasActiveJob ? 'Active run · refreshes every 20s' : 'Manual refresh (idle)'}
          </span>
        </div>

        {readiness && !readiness.ready && (
          <div className="motion-production-error" role="status">
            <AlertCircle size={15} />
            <div>
              <strong>{readiness.summary}</strong>
              {readiness.firestore.missingEnvVars.length > 0 && (
                <div>Firestore checkpoints: set <code>{readiness.firestore.missingEnvVars.join(', ')}</code></div>
              )}
              {readiness.r2.missingEnvVars.length > 0 && (
                <div>Cloudflare R2: set <code>{readiness.r2.missingEnvVars.join(', ')}</code></div>
              )}
            </div>
          </div>
        )}
        {error && <div className="motion-production-error" role="alert"><AlertCircle size={15} /> {error}</div>}

        <div className="motion-production-list">
          {jobs.length === 0 && !loading ? (
            <div className="motion-production-empty">
              <Activity size={26} />
              <strong>No production runs yet</strong>
              <span>Start the current project to create durable scene checkpoints and a recoverable final export.</span>
            </div>
          ) : jobs.map(item => {
            const status = item.job.status;
            const reason = item.job.errorMessage || item.run.errorMessage || item.tasks.find(task => task.errorMessage)?.errorMessage;
            return (
              <article className="motion-production-job" key={item.job.jobId}>
                <div className="motion-production-job-top">
                  <div>
                    <strong>{item.job.projectId}</strong>
                    <span className={`motion-production-status motion-production-status--${status}`}>{status.replace('-', ' ')}</span>
                  </div>
                  <small>{formatTimestamp(item.job.updatedAtMs)}</small>
                </div>
                <div className="motion-production-stage">Pipeline stage: <b>{item.run.stage.replaceAll('-', ' ')}</b></div>
                <div className="motion-production-progress-track"><span style={{ width: `${Math.max(0, Math.min(100, item.progress.overallProgressPercent))}%` }} /></div>
                <div className="motion-production-progress-label">
                  <span>{item.progress.completedScenes}/{item.progress.totalScenes} scenes complete</span>
                  <b>{item.progress.overallProgressPercent}%</b>
                </div>
                {reason && <div className="motion-production-error motion-production-error--inline"><AlertCircle size={14} /> {reason}</div>}
                {item.exportJob && <div className="motion-production-export">Final export: <b>{item.exportJob.status}</b>{item.exportJob.errorMessage ? ` · ${item.exportJob.errorMessage}` : ''}</div>}
                {item.run.finalDownloadUrl && <a className="motion-production-download" href={item.run.finalDownloadUrl} target="_blank" rel="noreferrer">Open final export</a>}

                <div className="motion-production-task-list">
                  {item.tasks.map(task => (
                    <div className="motion-production-task" key={task.taskId}>
                      <div className="motion-production-task-line">
                        <span>{task.sceneIndex + 1}. {getLastBroadcastShot(task.sceneId) ? `${getLastBroadcastShot(task.sceneId)!.id.replace(/^\d+_/, '').replaceAll('_', ' ')} · frames ${getLastBroadcastShot(task.sceneId)!.startFrame}–${getLastBroadcastShot(task.sceneId)!.endFrame}` : task.sceneId}</span>
                        <b>{task.status} · attempt {task.attempt}/{task.maxAttempts}</b>
                      </div>
                      {item.run.sceneQaReports?.[task.sceneId] && <div className={`motion-production-export ${item.run.sceneQaReports[task.sceneId].passed ? '' : 'motion-production-error--inline'}`}>
                        Shot QA: <b>{item.run.sceneQaReports[task.sceneId].passed ? 'passed' : 'needs correction'}</b> · score {item.run.sceneQaReports[task.sceneId].score}/100
                        {item.run.sceneQaReports[task.sceneId].issues.slice(0, 3).map(issue => <div key={issue.id}><small>{issue.severity.toUpperCase()} · {issue.code}: {issue.message} Suggested: {issue.recommendedAction}</small></div>)}
                      </div>}
                      {task.attemptHistory?.length ? (
                        <div className="motion-production-attempts" aria-label={`Attempt history for ${task.sceneId}`}>
                          {task.attemptHistory.map(attempt => (
                            <span key={`${task.taskId}-${attempt.attempt}`} title={`${attempt.workerId} · ${formatTimestamp(attempt.startedAtMs)}${attempt.errorMessage ? ` · ${attempt.errorMessage}` : ''}`}>
                              #{attempt.attempt} {attempt.status}
                            </span>
                          ))}
                        </div>
                      ) : null}
                    </div>
                  ))}
                </div>

                {item.run.recentHistory.length > 0 && (
                  <details className="motion-production-history">
                    <summary>Recovery and audit history ({item.run.historyCount})</summary>
                    <ol>
                      {item.run.recentHistory.slice(-12).reverse().map(entry => (
                        <li key={`${entry.seq}-${entry.event}`}>
                          <span>{entry.event.replaceAll('-', ' ')}</span>
                          <small>{formatTimestamp(entry.timestamp)} · {entry.actor}</small>
                          {entry.notes && <small>{entry.notes}</small>}
                        </li>
                      ))}
                    </ol>
                  </details>
                )}

                <div className="motion-production-job-actions">
                  {!isTerminal(status) && <button type="button" className="motion-production-secondary" disabled={actingJobId === item.job.jobId} onClick={() => void handleCancel(item.job.jobId)}>{actingJobId === item.job.jobId ? 'Working…' : 'Cancel run'}</button>}
                  {item.run.stage === 'awaiting-approval' && item.run.finalArtifact && <button type="button" className="motion-production-approve" disabled={actingJobId === item.job.jobId} onClick={() => void handleApprove(item.job.jobId)}><ShieldCheck size={14} /> Approve final</button>}
                  {item.run.stage === 'approved' && <span className="motion-production-approved"><CheckCircle2 size={14} /> Approved and locked</span>}
                </div>
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
}
