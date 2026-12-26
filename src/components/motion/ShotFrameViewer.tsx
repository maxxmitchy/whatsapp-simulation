import { useEffect, useMemo, useState } from 'react';
import { apiUrl } from '../../services/apiUrl';
import { getFreshIdToken, type FirebaseSession } from '../../services/firebaseRest';

type FrameRecord = { frameNumber: number; sha256: string; byteLength: number; width: number; height: number; verifiedAt: string };
type FrameManifest = { frames: FrameRecord[]; expectedFrames: number; status: string };

type Props = { jobId: string; sceneId: string; session: FirebaseSession | null; active: boolean };

async function authFetch(session: FirebaseSession, url: string): Promise<Response> {
  let token = await getFreshIdToken(session);
  let response = await fetch(url, { headers: { 'X-Firebase-Id-Token': token, Authorization: `Bearer ${token}` }, cache: 'no-store' });
  if (response.status === 401) {
    token = await getFreshIdToken(session, true);
    response = await fetch(url, { headers: { 'X-Firebase-Id-Token': token, Authorization: `Bearer ${token}` }, cache: 'no-store' });
  }
  if (!response.ok) {
    const body = await response.json().catch(() => ({})) as { error?: string; message?: string };
    throw new Error(body.message ?? body.error ?? `Frame request failed (${response.status}).`);
  }
  return response;
}

export default function ShotFrameViewer({ jobId, sceneId, session, active }: Props) {
  const [manifest, setManifest] = useState<FrameManifest | null>(null);
  const [frameIndex, setFrameIndex] = useState(0);
  const [imageUrl, setImageUrl] = useState('');
  const [playing, setPlaying] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const frames = manifest?.frames ?? [];
  const current = frames[frameIndex];
  const base = `/api/creative/production/jobs/${encodeURIComponent(jobId)}/shots/${encodeURIComponent(sceneId)}/frames`;

  useEffect(() => {
    if (!session || !active) return;
    let cancelled = false;
    const load = async () => {
      try {
        const response = await authFetch(session, apiUrl(base));
        const data = await response.json() as FrameManifest;
        if (!cancelled) {
          setManifest(data);
          setFrameIndex(index => Math.min(index, Math.max(0, data.frames.length - 1)));
          setError('');
        }
      } catch (cause) {
        if (!cancelled) setError(cause instanceof Error ? cause.message : 'Unable to load verified frames.');
      }
    };
    void load();
    const timer = window.setInterval(() => { void load(); }, 20000);
    return () => { cancelled = true; window.clearInterval(timer); };
  }, [session, active, base]);

  useEffect(() => {
    if (!session || !current) { setImageUrl(''); return; }
    let cancelled = false;
    let objectUrl = '';
    setLoading(true);
    void authFetch(session, apiUrl(`${base}/${current.frameNumber}`))
      .then(response => response.blob())
      .then(blob => {
        if (cancelled) return;
        objectUrl = URL.createObjectURL(blob);
        setImageUrl(objectUrl);
      })
      .catch(cause => { if (!cancelled) setError(cause instanceof Error ? cause.message : 'Frame preview unavailable.'); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; if (objectUrl) URL.revokeObjectURL(objectUrl); };
  }, [session, base, current?.frameNumber, current?.sha256]);

  useEffect(() => {
    if (!playing || frames.length < 2) return;
    const timer = window.setInterval(() => {
      setFrameIndex(index => {
        if (index >= frames.length - 1) { setPlaying(false); return index; }
        return index + 1;
      });
    }, 1000 / 12);
    return () => window.clearInterval(timer);
  }, [playing, frames.length]);

  const contiguous = useMemo(() => frames.every((frame, index) => index === 0 || frame.frameNumber === frames[index - 1].frameNumber + 1), [frames]);
  if (!active) return null;

  return (
    <section className="last-broadcast-frame-viewer" aria-label={`Verified frame viewer for ${sceneId}`}>
      <div className="last-broadcast-section-head">
        <strong>Shot frame viewer · {sceneId}</strong>
        <span className="last-broadcast-mono-meta">{frames.length}/{manifest?.expectedFrames ?? '—'} verified</span>
      </div>
      <div className="last-broadcast-frame-stage" style={{ minHeight: 220, aspectRatio: "16 / 9", maxHeight: 520, overflow: "hidden", display: "grid", placeItems: "center", background: "#101318", borderRadius: 12 }}>
        {imageUrl ? <img src={imageUrl} alt={`${sceneId}, verified frame ${current?.frameNumber}`} style={{ display: "block", width: "100%", height: "100%", maxHeight: 520, objectFit: "contain" }} /> : <span>{loading ? 'Loading verified frame…' : 'No verified frame available yet'}</span>}
      </div>
      <div className="last-broadcast-frame-controls" style={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: 8, marginTop: 12 }}>
        <button type="button" className="motion-btn" disabled={!frames.length} onClick={() => { setPlaying(false); setFrameIndex(index => Math.max(0, index - 1)); }}>Previous</button>
        <button type="button" className="motion-btn primary" disabled={frames.length < 2 || !contiguous} onClick={() => setPlaying(value => !value)}>{playing ? 'Pause' : 'Play · 12 FPS'}</button>
        <button type="button" className="motion-btn" disabled={!frames.length} onClick={() => { setPlaying(false); setFrameIndex(index => Math.min(frames.length - 1, index + 1)); }}>Next</button>
        <span>{current ? `Frame ${current.frameNumber}` : 'Waiting for first checkpoint'}</span>
      </div>
      <input aria-label="Verified frame position" type="range" min="0" max={Math.max(0, frames.length - 1)} value={Math.min(frameIndex, Math.max(0, frames.length - 1))} disabled={!frames.length} onChange={event => { setPlaying(false); setFrameIndex(Number(event.target.value)); }} />
      <div className="last-broadcast-mono-meta">{manifest?.status ?? 'Waiting for render'} · {contiguous ? 'Contiguous verified sequence' : 'Frame gaps detected — playback disabled'}</div>
      {error && <p className="last-broadcast-production-warning" role="status">{error}</p>}
    </section>
  );
}
