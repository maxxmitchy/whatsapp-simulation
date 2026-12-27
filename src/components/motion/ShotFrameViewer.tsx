import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { getFreshIdToken, type FirebaseSession } from '../../services/firebaseRest';
import {
  fetchVerifiedShotFrameBlobUrl,
  listVerifiedShotFrames,
  type CreativeProductionApiError,
  type VerifiedShotFramesListResponse,
} from '../../services/creativeProductionService';

const MAX_CACHED_FRAME_URLS = 64;

function formatDurationMs(ms: number | null | undefined): string {
  if (typeof ms !== 'number' || !Number.isFinite(ms) || ms <= 0) return '—';
  if (ms < 60_000) return `${(ms / 1000).toFixed(1)}s`;
  const mins = ms / 60_000;
  if (mins < 60) return `${mins.toFixed(1)}m`;
  const hours = Math.floor(mins / 60);
  const remMins = Math.round(mins % 60);
  return `${hours}h ${remMins}m`;
}

type Props = {
  jobId: string;
  sceneOptions: string[];
  selectedSceneId: string;
  onSelectSceneId: (sceneId: string) => void;
  expectedFramesByScene?: Record<string, number>;
  session: FirebaseSession | null;
  onRequireSignIn?: (reason: string) => void;
  onLoadedCountChange?: (count: number | null) => void;
};

/**
 * Single authoritative Verified Shot Frame Viewer.
 * - Strict manual refresh only (zero background polling).
 * - Uses canonical `/api/creative/production/jobs/:jobId/scenes/:sceneId/frames` endpoints
 *   with safe read-only legacy recovery, R2 path confinement, and SHA-256 + PNG verification.
 * - Supports frame stepping, range scrubbing, and contiguous 12/24 FPS playback with bounded
 *   ObjectURL caching and deterministic cleanup.
 */
export default function ShotFrameViewer({
  jobId,
  sceneOptions,
  selectedSceneId,
  onSelectSceneId,
  expectedFramesByScene,
  session,
  onRequireSignIn,
  onLoadedCountChange,
}: Props) {
  const [manifest, setManifest] = useState<VerifiedShotFramesListResponse | null>(null);
  const [listLoading, setListLoading] = useState(false);
  const [listError, setListError] = useState('');
  const [frameIndex, setFrameIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [playbackFps, setPlaybackFps] = useState<12 | 24>(12);
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [imageLoading, setImageLoading] = useState(false);
  const [imageError, setImageError] = useState('');

  const objectUrlCacheRef = useRef<Map<string, string>>(new Map());

  const revokeAllCachedUrls = useCallback(() => {
    for (const url of objectUrlCacheRef.current.values()) {
      URL.revokeObjectURL(url);
    }
    objectUrlCacheRef.current.clear();
  }, []);

  // Clean up ObjectURLs on unmount or when job/shot changes.
  useEffect(() => {
    setPlaying(false);
    setManifest(null);
    setListError('');
    setImageError('');
    setImageUrl(null);
    setFrameIndex(0);
    onLoadedCountChange?.(null);
    revokeAllCachedUrls();
  }, [jobId, selectedSceneId, revokeAllCachedUrls, onLoadedCountChange]);

  useEffect(() => () => {
    revokeAllCachedUrls();
  }, [revokeAllCachedUrls]);

  const loadFrames = useCallback(async () => {
    if (!jobId || !selectedSceneId) return;
    if (!session) {
      onRequireSignIn?.('Sign in to inspect verified shot frames stored in PostgreSQL and Cloudflare R2.');
      return;
    }
    setPlaying(false);
    setListLoading(true);
    setListError('');
    setImageError('');
    try {
      let token = await getFreshIdToken(session);
      let result: VerifiedShotFramesListResponse;
      try {
        result = await listVerifiedShotFrames(jobId, selectedSceneId, token);
      } catch (err) {
        const apiErr = err as CreativeProductionApiError;
        if (apiErr.status === 401) {
          token = await getFreshIdToken(session, true);
          result = await listVerifiedShotFrames(jobId, selectedSceneId, token);
        } else {
          throw err;
        }
      }
      setManifest(result);
      onLoadedCountChange?.(result.totalVerifiedFrames);
      setFrameIndex(prev => {
        if (result.frames.length === 0) return 0;
        return Math.min(prev, result.frames.length - 1);
      });
    } catch (err) {
      setManifest(null);
      onLoadedCountChange?.(null);
      setListError(err instanceof Error ? err.message : 'Unable to load verified shot frames.');
    } finally {
      setListLoading(false);
    }
  }, [jobId, selectedSceneId, session, onRequireSignIn, onLoadedCountChange]);

  const frames = manifest?.frames ?? [];
  const clampedIndex = frames.length > 0 ? Math.max(0, Math.min(frames.length - 1, frameIndex)) : 0;
  const activeFrame = frames[clampedIndex] ?? null;

  const contiguous = useMemo(
    () => frames.length > 0 && frames.every((frame, idx) => idx === 0 || frame.frameNumber === frames[idx - 1].frameNumber + 1),
    [frames],
  );

  // Fetch the currently selected verified PNG binary (reusing bounded in-memory ObjectURL cache for smooth scrubbing/playback).
  useEffect(() => {
    if (!activeFrame || !session) {
      setImageUrl(null);
      setImageLoading(false);
      return;
    }

    const cacheKey = `${activeFrame.frameNumber}:${activeFrame.sha256}`;
    const cached = objectUrlCacheRef.current.get(cacheKey);
    if (cached) {
      setImageUrl(cached);
      setImageError('');
      setImageLoading(false);
      return;
    }

    let cancelled = false;
    setImageLoading(true);
    setImageError('');

    void (async () => {
      try {
        let token = await getFreshIdToken(session);
        let fetched: { objectUrl: string; sha256: string | null; profileId: string | null };
        try {
          fetched = await fetchVerifiedShotFrameBlobUrl(activeFrame.imageUrl, token);
        } catch (err) {
          const apiErr = err as CreativeProductionApiError;
          if (apiErr.status === 401) {
            token = await getFreshIdToken(session, true);
            fetched = await fetchVerifiedShotFrameBlobUrl(activeFrame.imageUrl, token);
          } else {
            throw err;
          }
        }
        if (cancelled) {
          URL.revokeObjectURL(fetched.objectUrl);
          return;
        }
        const cache = objectUrlCacheRef.current;
        if (cache.size >= MAX_CACHED_FRAME_URLS) {
          const oldestKey = cache.keys().next().value;
          if (oldestKey) {
            const oldestUrl = cache.get(oldestKey);
            if (oldestUrl) URL.revokeObjectURL(oldestUrl);
            cache.delete(oldestKey);
          }
        }
        cache.set(cacheKey, fetched.objectUrl);
        setImageUrl(fetched.objectUrl);
      } catch (err) {
        if (!cancelled) {
          setPlaying(false);
          setImageError(err instanceof Error ? err.message : 'Unable to verify PNG frame from R2.');
        }
      } finally {
        if (!cancelled) setImageLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [activeFrame, session]);

  // Playback timer strictly advances local frame index only when playing contiguous verified frames.
  useEffect(() => {
    if (!playing || frames.length < 2 || !contiguous) return;
    const timer = window.setInterval(() => {
      setFrameIndex(prev => {
        if (prev >= frames.length - 1) {
          setPlaying(false);
          return prev;
        }
        return prev + 1;
      });
    }, Math.round(1000 / playbackFps));
    return () => window.clearInterval(timer);
  }, [playing, frames.length, contiguous, playbackFps]);

  const expectedFrames = expectedFramesByScene?.[selectedSceneId];
  const togglePlay = () => {
    if (frames.length < 2 || !contiguous) return;
    if (!playing && clampedIndex >= frames.length - 1) {
      setFrameIndex(0);
    }
    setPlaying(value => !value);
  };

  return (
    <section className="last-broadcast-frame-viewer" aria-label={`Verified shot frame viewer for ${selectedSceneId}`}>
      <div className="last-broadcast-section-head">
        <strong>Verified Shot Frame Viewer</strong>
        <span className="last-broadcast-mono-meta">
          {manifest
            ? `${manifest.totalVerifiedFrames}${expectedFrames ? `/${expectedFrames}` : ''} verified · ${manifest.profileId ?? 'unset'}${manifest.profileHash ? ` #${manifest.profileHash.slice(0, 8)}` : ''}`
            : 'Manual load · Zero polling'}
        </span>
      </div>

      <div className="last-broadcast-frame-controls">
        <select
          aria-label="Select shot for verified frame viewer"
          className="last-broadcast-select"
          value={selectedSceneId}
          onChange={event => {
            setPlaying(false);
            onSelectSceneId(event.target.value);
          }}
        >
          {sceneOptions.map(sceneId => (
            <option key={sceneId} value={sceneId}>{sceneId}</option>
          ))}
        </select>
        <button
          type="button"
          className="motion-btn primary"
          onClick={() => void loadFrames()}
          disabled={listLoading || !jobId || !selectedSceneId}
        >
          {listLoading ? 'Loading…' : manifest ? 'Refresh frames' : 'Load verified frames'}
        </button>
      </div>

      {listError && <p className="last-broadcast-production-warning" role="status">{listError}</p>}

      {manifest?.recoveredLegacyScope && (
        <p className="last-broadcast-production-notice" role="status">
          Legacy run scope recovered read-only: {manifest.recoveryReason}
        </p>
      )}

      {!manifest && !listLoading && !listError && (
        <p className="last-broadcast-production-hint">
          Click "Load verified frames" to list PostgreSQL checkpoints and inspect SHA-256 verified PNGs directly from Cloudflare R2.
        </p>
      )}

      {manifest && frames.length === 0 && (
        <p className="last-broadcast-production-hint">
          No verified frame checkpoints recorded yet for {manifest.sceneId}.
        </p>
      )}

      {manifest && activeFrame && (
        <div className="last-broadcast-frame-stage">
          <div className="last-broadcast-frame-preview">
            {imageError ? (
              <span className="last-broadcast-production-warning">{imageError}</span>
            ) : imageUrl ? (
              <img
                src={imageUrl}
                alt={`${manifest.sceneId} verified frame ${activeFrame.frameNumber}`}
              />
            ) : (
              <span className="last-broadcast-mono-meta">
                {imageLoading ? 'Verifying PNG signature and SHA-256…' : 'Frame preview unavailable'}
              </span>
            )}
          </div>

          <input
            aria-label="Scrub verified frames"
            className="last-broadcast-frame-scrubber"
            type="range"
            min={0}
            max={Math.max(0, frames.length - 1)}
            value={clampedIndex}
            disabled={frames.length <= 1}
            onChange={event => {
              setPlaying(false);
              setFrameIndex(Number(event.target.value));
            }}
          />

          <div className="last-broadcast-frame-playback-bar">
            <button
              type="button"
              className="motion-btn"
              disabled={clampedIndex <= 0}
              onClick={() => {
                setPlaying(false);
                setFrameIndex(i => Math.max(0, i - 1));
              }}
            >
              Prev
            </button>
            <button
              type="button"
              className="motion-btn primary"
              disabled={frames.length < 2 || !contiguous}
              onClick={togglePlay}
            >
              {playing ? 'Pause' : `Play · ${playbackFps} FPS`}
            </button>
            <button
              type="button"
              className="motion-btn"
              disabled={clampedIndex >= frames.length - 1}
              onClick={() => {
                setPlaying(false);
                setFrameIndex(i => Math.min(frames.length - 1, i + 1));
              }}
            >
              Next
            </button>
            <button
              type="button"
              className="motion-btn"
              disabled={frames.length < 2 || !contiguous}
              onClick={() => setPlaybackFps(fps => (fps === 12 ? 24 : 12))}
              title="Toggle playback rate between 12 FPS and 24 FPS"
            >
              {playbackFps} FPS
            </button>
          </div>

          <div className="last-broadcast-frame-jump-row">
            <select
              aria-label="Jump to verified frame"
              className="last-broadcast-select"
              value={clampedIndex}
              onChange={event => {
                setPlaying(false);
                setFrameIndex(Number(event.target.value));
              }}
            >
              {frames.map((frame, index) => (
                <option key={frame.frameNumber} value={index}>
                  Frame {String(frame.frameNumber).padStart(4, '0')} ({index + 1}/{frames.length})
                </option>
              ))}
            </select>
            <span className="last-broadcast-mono-meta">
              {contiguous ? 'Contiguous sequence' : 'Gaps detected · playback locked'}
            </span>
          </div>

          <div className="last-broadcast-frame-meta">
            <span>Frame: <b>#{activeFrame.frameNumber}</b></span>
            <span>Dimensions: <b>{activeFrame.width}×{activeFrame.height}</b></span>
            <span>Wall / CPU: <b>{formatDurationMs(activeFrame.wallDurationMs)} / {formatDurationMs(activeFrame.cpuDurationMs)}</b></span>
            <span>Attempt: <b>#{activeFrame.attempt}</b></span>
            <span>SHA-256: <code>{activeFrame.sha256.slice(0, 16)}…</code></span>
            <span>Worker: <code>{activeFrame.workerId}</code></span>
          </div>
        </div>
      )}
    </section>
  );
}
