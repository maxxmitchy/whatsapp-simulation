import { Download, Film, RefreshCw, Search, Trash2 } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import type { FirebaseSession } from '../services/firebaseRest';
import {
  deletePersistentExport,
  fetchAuthorizedExportThumbnailUrl,
  listPersistentExports,
  triggerAuthorizedExportDownload,
  type ExportStudioName,
  type PersistentExportItem,
} from '../services/exportJobService';

interface MyExportsViewProps {
  session: FirebaseSession | null;
  onRequireSignIn: (reason: string) => void;
  onOpenMotionStudio: () => void;
}

const STUDIO_LABELS: Record<ExportStudioName, string> = {
  motion: 'Motion Studio',
  whatsapp: 'WhatsApp Studio',
  gmail: 'Gmail Studio',
  chrome: 'Google Chrome Studio',
};

function formatFileSize(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatDuration(sec: number): string {
  const total = Math.max(0, Math.round(sec));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export default function MyExportsView({
  session,
  onRequireSignIn,
  onOpenMotionStudio,
}: MyExportsViewProps) {
  const [exportsList, setExportsList] = useState<PersistentExportItem[]>([]);
  const [thumbs, setThumbs] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [studioFilter, setStudioFilter] = useState<'all' | ExportStudioName>('all');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const loadExports = async () => {
    if (!session) return;
    setLoading(true);
    setError(null);
    try {
      const items = await listPersistentExports(session);
      setExportsList(items);
      for (const item of items) {
        if (!item.hasThumbnail) continue;
        void fetchAuthorizedExportThumbnailUrl(session, item.exportId).then(url => {
          if (url) setThumbs(prev => ({ ...prev, [item.exportId]: url }));
        });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load your saved exports.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadExports();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session?.uid]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return exportsList.filter(item => {
      if (studioFilter !== 'all' && item.studio !== studioFilter) return false;
      if (!q) return true;
      return (
        item.projectTitle.toLowerCase().includes(q) ||
        STUDIO_LABELS[item.studio].toLowerCase().includes(q)
      );
    });
  }, [exportsList, search, studioFilter]);

  const handleDownload = async (item: PersistentExportItem) => {
    if (!session) return;
    setBusyId(item.exportId);
    setError(null);
    try {
      await triggerAuthorizedExportDownload(session, item.exportId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Download failed.');
    } finally {
      setBusyId(null);
    }
  };

  const handleConfirmDelete = async (item: PersistentExportItem) => {
    if (!session) return;
    setBusyId(item.exportId);
    setError(null);
    try {
      await deletePersistentExport(session, item.exportId);
      setExportsList(prev => prev.filter(e => e.exportId !== item.exportId));
      setConfirmDeleteId(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete export.');
    } finally {
      setBusyId(null);
    }
  };

  if (!session) {
    return (
      <section className="asset-library">
        <div className="empty-state">
          <Film size={26} />
          <b>Sign in to access My Exports</b>
          <span>Validated MP4 exports are stored privately under your account and persist until you explicitly delete them.</span>
          <button type="button" className="btn primary" onClick={() => onRequireSignIn('Sign in to view and download your saved MP4 exports.')}>
            Sign in
          </button>
        </div>
      </section>
    );
  }

  return (
    <section className="asset-library">
      <div className="section-head">
        <div>
          <h2>My Exports</h2>
          <span>
            {loading
              ? 'Loading validated MP4 library…'
              : `${exportsList.length} saved MP4 export${exportsList.length === 1 ? '' : 's'} · Stored privately until explicitly deleted`}
          </span>
        </div>
        <button type="button" className="btn" onClick={() => void loadExports()} disabled={loading}>
          <RefreshCw size={14} /> Refresh
        </button>
      </div>

      <div className="asset-toolbar">
        <div className="asset-filters">
          {(
            [
              ['all', 'All studios'],
              ['motion', 'Motion Studio'],
              ['whatsapp', 'WhatsApp'],
              ['gmail', 'Gmail'],
              ['chrome', 'Google Chrome'],
            ] as const
          ).map(([value, label]) => (
            <button
              key={value}
              type="button"
              className={studioFilter === value ? 'active' : ''}
              onClick={() => setStudioFilter(value)}
            >
              {label}
            </button>
          ))}
        </div>
        <label className="search-box">
          <Search size={14} />
          <input
            aria-label="Search exports"
            placeholder="Search saved exports"
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
        </label>
      </div>

      {error && (
        <div className="billing-error" role="alert" style={{ marginBottom: 14 }}>
          {error}
        </div>
      )}

      {loading ? (
        <div className="asset-grid">
          {[1, 2, 3].map(i => (
            <article className="asset-card" key={i} aria-hidden="true">
              <div className="asset-preview" style={{ background: '#e2e8f0', minHeight: 150 }} />
              <div className="asset-card-body">
                <div style={{ height: 14, width: '65%', background: '#e2e8f0', borderRadius: 4 }} />
                <div style={{ height: 11, width: '48%', background: '#f1f5f9', borderRadius: 4 }} />
              </div>
            </article>
          ))}
        </div>
      ) : filtered.length ? (
        <div className="asset-grid">
          {filtered.map(item => (
            <article className="asset-card" key={item.exportId}>
              <div
                className="asset-preview"
                style={{ background: '#0f172a', position: 'relative', aspectRatio: '16 / 9', overflow: 'hidden' }}
              >
                {thumbs[item.exportId] ? (
                  <img
                    src={thumbs[item.exportId]}
                    alt={`${item.projectTitle} export thumbnail`}
                    style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                  />
                ) : (
                  <div className="asset-placeholder" style={{ color: '#cbd5e1' }}>
                    <Film size={24} />
                    <span>{item.width}×{item.height} MP4</span>
                  </div>
                )}
              </div>
              <div className="asset-card-body">
                <b>{item.projectTitle}</b>
                <span style={{ fontVariantNumeric: 'tabular-nums' }}>
                  {STUDIO_LABELS[item.studio]} · {item.width}×{item.height} @ {Math.round(item.fps)}fps · {formatDuration(item.durationSec)} · {formatFileSize(item.fileSize)}
                </span>
                <span style={{ fontSize: 11, color: '#64748b' }}>
                  {new Date(item.createdAt).toLocaleString()} · {item.codec.toUpperCase()}
                  {item.audioCodec ? `/${item.audioCodec.toUpperCase()}` : ''} · {item.storageBackend === 'r2' ? 'Cloudflare R2' : 'Private Export Vault'}
                </span>
                <div style={{ display: 'flex', gap: 8, marginTop: 6, flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="btn primary"
                    disabled={busyId === item.exportId}
                    onClick={() => void handleDownload(item)}
                  >
                    <Download size={13} /> {busyId === item.exportId ? 'Preparing…' : 'Download MP4'}
                  </button>
                  {confirmDeleteId === item.exportId ? (
                    <>
                      <button
                        type="button"
                        className="btn"
                        style={{ borderColor: '#dc2626', color: '#dc2626' }}
                        disabled={busyId === item.exportId}
                        onClick={() => void handleConfirmDelete(item)}
                      >
                        Confirm delete
                      </button>
                      <button
                        type="button"
                        className="btn"
                        onClick={() => setConfirmDeleteId(null)}
                      >
                        Cancel
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      className="btn"
                      onClick={() => setConfirmDeleteId(item.exportId)}
                    >
                      <Trash2 size={13} /> Delete
                    </button>
                  )}
                </div>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div className="empty-state">
          <Film size={26} />
          <b>{exportsList.length ? 'No matching exports' : 'No saved MP4 exports yet'}</b>
          <span>
            {exportsList.length
              ? 'Try another search query or studio filter.'
              : 'Export a video from Motion Studio (or any simulation studio) and your validated MP4 will appear here for repeat downloads.'}
          </span>
          <button type="button" className="btn primary" onClick={onOpenMotionStudio}>
            Open Motion Studio
          </button>
        </div>
      )}
    </section>
  );
}
