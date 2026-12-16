import { CheckCircle2, ChevronDown, ChevronUp, Cloud, Download, Film, FolderOpen, Loader2, RefreshCw, X, XCircle } from 'lucide-react';
import { useState } from 'react';
import type { ClientTrackedExportJob } from '../services/exportJobService';

interface ExportProgressDockProps {
  jobs: ClientTrackedExportJob[];
  onCancel: (localId: string) => void;
  onRetry: (localId: string) => void;
  onDismiss: (localId: string) => void;
  onDownloadExport: (exportId: string) => void;
  onOpenMyExports: () => void;
}

function formatDurationClock(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

function formatEtaLabel(etaSeconds: number | null, phase: ClientTrackedExportJob['phase']): string {
  if (phase === 'completed') return 'Complete';
  if (phase === 'failed') return 'Stopped';
  if (phase === 'cancelled') return 'Cancelled';
  if (etaSeconds === null || !Number.isFinite(etaSeconds)) {
    return 'Calculating estimated time…';
  }
  if (etaSeconds <= 1) return 'Finishing up…';
  if (etaSeconds < 60) return `~${Math.ceil(etaSeconds)}s remaining`;
  const m = Math.floor(etaSeconds / 60);
  const s = Math.ceil(etaSeconds % 60);
  return `~${m}m ${s}s remaining`;
}

function formatBytes(bytes?: number | null): string {
  if (!bytes || bytes <= 0) return '';
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

const STUDIO_LABELS: Record<ClientTrackedExportJob['studio'], string> = {
  motion: 'Motion Studio',
  whatsapp: 'WhatsApp Studio',
  gmail: 'Gmail Studio',
  chrome: 'Google Chrome Studio',
};

const PHASE_LABELS: Record<ClientTrackedExportJob['phase'], string> = {
  preparing: 'Preparing',
  rendering: 'Rendering',
  encoding: 'Encoding',
  uploading: 'Uploading',
  queued: 'Queued',
  converting: 'Encoding MP4',
  validating: 'Validating MP4',
  saving: 'Saving',
  completed: 'Completed',
  failed: 'Failed',
  cancelled: 'Cancelled',
};

export function ExportProgressDock({
  jobs,
  onCancel,
  onRetry,
  onDismiss,
  onDownloadExport,
  onOpenMyExports,
}: ExportProgressDockProps) {
  const [minimized, setMinimized] = useState(false);

  if (jobs.length === 0) return null;

  const activeCount = jobs.filter(
    j => j.phase !== 'completed' && j.phase !== 'failed' && j.phase !== 'cancelled',
  ).length;

  return (
    <aside
      aria-label="Export progress"
      className="fixed right-3 bottom-3 sm:right-5 sm:bottom-5 z-[90] overflow-hidden rounded-xl border border-slate-700 bg-slate-900 text-slate-50 shadow-2xl"
      style={{
        width: minimized ? 268 : 396,
        maxWidth: 'calc(100vw - 24px)',
        fontFamily: 'Plus Jakarta Sans, system-ui, sans-serif',
      }}
    >
      <div className="flex items-center justify-between bg-slate-800 px-3.5 py-2.5 border-b border-slate-700">
        <div className="flex items-center gap-2 min-w-0">
          {activeCount > 0 ? (
            <Loader2 size={15} className="text-sky-400 shrink-0 animate-spin" />
          ) : (
            <Film size={15} className="text-emerald-400 shrink-0" />
          )}
          <strong className="text-[13px] font-bold truncate">
            {activeCount > 0 ? `Exporting (${activeCount} active)` : `Exports (${jobs.length})`}
          </strong>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onOpenMyExports}
            className="min-h-[34px] px-2.5 rounded-md border border-slate-600 text-[11px] font-semibold text-slate-200 hover:bg-slate-700 cursor-pointer whitespace-nowrap"
          >
            My Exports
          </button>
          <button
            type="button"
            aria-label={minimized ? 'Expand export progress' : 'Minimise export progress'}
            onClick={() => setMinimized(v => !v)}
            className="min-h-[34px] min-w-[34px] grid place-items-center text-slate-300 hover:text-white cursor-pointer rounded-md"
          >
            {minimized ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
          </button>
        </div>
      </div>

      {!minimized && (
        <div className="max-h-[55vh] sm:max-h-[380px] overflow-y-auto divide-y divide-slate-800 bg-slate-900">
          {jobs.map(job => {
            const isTerminal = job.phase === 'completed' || job.phase === 'failed' || job.phase === 'cancelled';
            const pct = job.progressPercent;
            const runsOnServer = Boolean(job.serverJobId || job.serverSide);
            return (
              <div key={job.localId} className="p-3.5 grid gap-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-[13px] font-bold text-slate-50 truncate">{job.projectTitle}</div>
                    <div className="text-[11px] text-slate-400 mt-0.5">
                      {STUDIO_LABELS[job.studio]} · {PHASE_LABELS[job.phase]} — {job.stageLabel}
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    {job.phase === 'completed' && <CheckCircle2 size={16} className="text-emerald-400" />}
                    {job.phase === 'failed' && <XCircle size={16} className="text-rose-400" />}
                    {isTerminal && (
                      <button
                        type="button"
                        aria-label="Dismiss export entry"
                        onClick={() => onDismiss(job.localId)}
                        className="min-h-[32px] min-w-[32px] grid place-items-center text-slate-500 hover:text-slate-200 cursor-pointer"
                      >
                        <X size={14} />
                      </button>
                    )}
                  </div>
                </div>

                {!isTerminal && (
                  <div className="h-1.5 bg-slate-800 rounded overflow-hidden">
                    <div
                      className="h-full transition-[width] duration-200"
                      style={{
                        width: pct !== null ? `${Math.min(100, Math.max(2, pct))}%` : '24%',
                        background: job.phase === 'validating' || job.phase === 'saving' ? '#22c55e' : '#38bdf8',
                      }}
                    />
                  </div>
                )}

                <div className="flex justify-between flex-wrap gap-2 text-[11px] text-slate-300 tabular-nums">
                  <span>
                    {pct !== null ? `${pct}%` : 'Measuring…'}
                    {job.framesCompleted && job.totalFrames && job.phase === 'rendering'
                      ? ` · ${job.framesCompleted}/${job.totalFrames} frames`
                      : ''}
                    {job.uploadedBytes && job.totalUploadBytes && job.phase === 'uploading'
                      ? ` · ${formatBytes(job.uploadedBytes)} / ${formatBytes(job.totalUploadBytes)}`
                      : ''}
                    {job.speedLabel ? ` · ${job.speedLabel}` : ''}
                    {job.fileSize ? ` · ${formatBytes(job.fileSize)}` : ''}
                  </span>
                  <span>
                    Elapsed {formatDurationClock(job.elapsedMs)} · {formatEtaLabel(job.etaSeconds, job.phase)}
                  </span>
                </div>

                {!isTerminal && runsOnServer && (
                  <div className="flex items-center gap-1.5 text-[11px] text-sky-300/90">
                    <Cloud size={12} className="shrink-0" />
                    <span>Running on server — safe to switch apps or reload.</span>
                  </div>
                )}

                {job.errorMessage && (
                  <div
                    role="alert"
                    className="text-[11px] text-rose-200 bg-rose-950/60 border border-rose-500/40 rounded-md px-2.5 py-1.5"
                  >
                    {job.errorMessage}
                  </div>
                )}

                <div className="flex items-center flex-wrap gap-2">
                  {!isTerminal && (
                    <button
                      type="button"
                      onClick={() => onCancel(job.localId)}
                      className="min-h-[36px] px-3 rounded-md bg-slate-800 border border-slate-600 text-slate-200 text-[11px] font-semibold cursor-pointer hover:bg-slate-700"
                    >
                      Cancel
                    </button>
                  )}
                  {job.phase === 'failed' && job.canRetry && (
                    <button
                      type="button"
                      onClick={() => onRetry(job.localId)}
                      className="min-h-[36px] px-3 rounded-md bg-blue-600 text-white text-[11px] font-semibold cursor-pointer hover:bg-blue-500 inline-flex items-center gap-1.5"
                    >
                      <RefreshCw size={12} /> Retry
                    </button>
                  )}
                  {job.phase === 'completed' && job.exportId && (
                    <>
                      <button
                        type="button"
                        onClick={() => onDownloadExport(job.exportId!)}
                        className="min-h-[38px] px-3 rounded-md bg-emerald-600 text-white text-[11px] font-bold cursor-pointer hover:bg-emerald-500 inline-flex items-center gap-1.5"
                      >
                        <Download size={12} /> Download MP4
                      </button>
                      <button
                        type="button"
                        onClick={onOpenMyExports}
                        className="min-h-[38px] px-3 rounded-md bg-slate-800 border border-slate-600 text-slate-200 text-[11px] font-semibold cursor-pointer hover:bg-slate-700 inline-flex items-center gap-1.5"
                      >
                        <FolderOpen size={12} /> View in My Exports
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </aside>
  );
}
export default ExportProgressDock;
