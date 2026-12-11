import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Pause, Play, Volume2, VolumeX, X } from 'lucide-react';
import { formatMediaDuration } from '../lib/videoMetadata';

export interface WhatsAppVideoViewerProps {
  src: string;
  poster?: string;
  senderName: string;
  timestamp: string;
  caption?: string;
  duration?: number;
  /** When driven by the simulation timeline or export loop. */
  simulationTimeSec?: number;
  simulationPaused?: boolean;
  exporting?: boolean;
  onMediaError?: () => void;
  onClose: () => void;
}

export default function WhatsAppVideoViewer({
  src,
  poster,
  senderName,
  timestamp,
  caption,
  duration,
  simulationTimeSec,
  simulationPaused = false,
  exporting = false,
  onMediaError,
  onClose,
}: WhatsAppVideoViewerProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const reportedErrorSrcRef = useRef<string | null>(null);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(exporting);
  const [currentTime, setCurrentTime] = useState(0);
  const [totalDuration, setTotalDuration] = useState(duration ?? 0);
  const [loadError, setLoadError] = useState<string | null>(null);

  const isTimelineDriven = simulationTimeSec !== undefined;
  const isRemote = /^https?:\/\//i.test(src);

  useEffect(() => {
    reportedErrorSrcRef.current = null;
    setLoadError(null);
  }, [src]);

  // Synchronize playback with authoritative simulation clock or export timestamp.
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    if (exporting && isTimelineDriven) {
      video.muted = true;
      video.pause();
      const target = Number.isFinite(video.duration) && video.duration > 0
        ? Math.min(Math.max(0, simulationTimeSec!), Math.max(0, video.duration - 0.04))
        : Math.max(0, simulationTimeSec!);
      try {
        if (Math.abs(video.currentTime - target) > 0.03) {
          video.currentTime = target;
        }
      } catch {
        // Metadata not yet loaded; loadedmetadata handler will sync.
      }
      setCurrentTime(target);
      setPlaying(true);
      return;
    }

    if (isTimelineDriven) {
      if (simulationPaused) {
        if (!video.paused) video.pause();
        setPlaying(false);
        return;
      }
      const target = Math.max(0, simulationTimeSec!);
      if (Math.abs(video.currentTime - target) > 0.45 && video.readyState >= HTMLMediaElement.HAVE_METADATA) {
        try {
          video.currentTime = Number.isFinite(video.duration) && video.duration > 0
            ? Math.min(target, Math.max(0, video.duration - 0.05))
            : target;
        } catch {
          // Ignore seek race while loading.
        }
      }
      if (video.paused && !video.ended) {
        video.play()
          .then(() => setPlaying(true))
          .catch(() => {
            // Browser blocked unmuted autoplay; retry muted so visual playback always succeeds.
            video.muted = true;
            setMuted(true);
            void video.play().then(() => setPlaying(true)).catch(() => undefined);
          });
      }
      return;
    }

    // Manual interactive open: start playing gently from 0.
    video.play()
      .then(() => setPlaying(true))
      .catch(() => {
        video.muted = true;
        setMuted(true);
        void video.play().then(() => setPlaying(true)).catch(() => undefined);
      });

    return () => {
      video.pause();
    };
  }, [exporting, isTimelineDriven, simulationPaused, simulationTimeSec, src]);

  // Ensure media stops cleanly when viewer unmounts.
  useEffect(() => {
    const video = videoRef.current;
    return () => {
      if (video && !video.paused) video.pause();
    };
  }, []);

  const togglePlay = () => {
    const video = videoRef.current;
    if (!video || exporting) return;
    if (video.paused || video.ended) {
      if (video.ended) video.currentTime = 0;
      void video.play().then(() => setPlaying(true)).catch(() => {
        video.muted = true;
        setMuted(true);
        void video.play().then(() => setPlaying(true)).catch(() => undefined);
      });
    } else {
      video.pause();
      setPlaying(false);
    }
  };

  const toggleMute = () => {
    const video = videoRef.current;
    if (!video) return;
    const nextMuted = !muted;
    video.muted = nextMuted;
    setMuted(nextMuted);
  };

  const handleSeek = (event: React.ChangeEvent<HTMLInputElement>) => {
    const video = videoRef.current;
    const next = Number(event.target.value);
    setCurrentTime(next);
    if (video && Number.isFinite(next)) {
      try {
        video.currentTime = next;
      } catch {
        // Ignore while metadata loads.
      }
    }
  };

  const effectiveDuration = totalDuration || duration || 0;
  const cleanCaption = caption?.trim() && caption.trim().toLowerCase() !== 'video' ? caption.trim() : '';

  return (
    <div
      className="wa-video-viewer"
      role="dialog"
      aria-modal="true"
      aria-label="Full-screen video"
      onMouseDown={event => {
        if (event.target === event.currentTarget && !exporting) onClose();
      }}
    >
      <div className="wa-video-viewer-header">
        <button
          type="button"
          className="wa-video-viewer-back"
          aria-label="Close video"
          onClick={onClose}
        >
          <ArrowLeft size={18} />
        </button>
        <div className="wa-video-viewer-sender">
          <b>{senderName}</b>
          <small>{timestamp}</small>
        </div>
        <button
          type="button"
          className="wa-video-viewer-close"
          aria-label="Close video viewer"
          onClick={onClose}
        >
          <X size={18} />
        </button>
      </div>

      <div className="wa-video-viewer-stage" onClick={togglePlay}>
        {loadError ? (
          <div className="wa-video-viewer-error" role="alert">
            <span>{loadError}</span>
          </div>
        ) : (
          <video
            ref={videoRef}
            className="wa-video-viewer-player"
            src={src}
            poster={poster}
            muted={muted}
            playsInline
            preload="auto"
            crossOrigin={isRemote ? 'anonymous' : undefined}
            onLoadedMetadata={event => {
              const d = event.currentTarget.duration;
              if (Number.isFinite(d) && d > 0) setTotalDuration(d);
              if (exporting && simulationTimeSec !== undefined) {
                try {
                  event.currentTarget.currentTime = Math.min(simulationTimeSec, Math.max(0, d - 0.04));
                } catch {
                  // Ignore.
                }
              }
            }}
            onTimeUpdate={event => {
              if (!exporting) setCurrentTime(event.currentTarget.currentTime);
            }}
            onPlay={() => setPlaying(true)}
            onPause={() => {
              if (!exporting) setPlaying(false);
            }}
            onEnded={() => setPlaying(false)}
            onError={() => {
              if (reportedErrorSrcRef.current !== src) {
                reportedErrorSrcRef.current = src;
                onMediaError?.();
              }
              setLoadError('This video could not be played in this browser.');
            }}
          />
        )}
        {!playing && !loadError && !exporting && (
          <span className="wa-video-viewer-center-play" aria-hidden="true">
            <Play size={26} fill="currentColor" />
          </span>
        )}
      </div>

      <div className="wa-video-viewer-footer" onClick={event => event.stopPropagation()}>
        {cleanCaption && <p className="wa-video-viewer-caption">{cleanCaption}</p>}
        <div className="wa-video-viewer-controls">
          <button
            type="button"
            className="wa-video-viewer-control-btn"
            aria-label={playing ? 'Pause video' : 'Play video'}
            onClick={togglePlay}
          >
            {playing ? <Pause size={15} /> : <Play size={15} />}
          </button>
          <span className="wa-video-viewer-time">{formatMediaDuration(currentTime)}</span>
          <div className="wa-video-viewer-seek-wrap">
            <div className="wa-video-viewer-seek-track" aria-hidden="true">
              <div
                className="wa-video-viewer-seek-fill"
                style={{ width: `${effectiveDuration > 0 ? Math.min(100, Math.max(0, (currentTime / effectiveDuration) * 100)) : 0}%` }}
              />
              <span
                className="wa-video-viewer-seek-thumb"
                style={{ left: `${effectiveDuration > 0 ? Math.min(100, Math.max(0, (currentTime / effectiveDuration) * 100)) : 0}%` }}
              />
            </div>
            <input
              type="range"
              className="wa-video-viewer-seek-input"
              aria-label="Seek video"
              min={0}
              max={Math.max(0.1, effectiveDuration)}
              step={0.1}
              value={Math.min(effectiveDuration || currentTime, currentTime)}
              onChange={handleSeek}
            />
          </div>
          <span className="wa-video-viewer-time">{formatMediaDuration(effectiveDuration)}</span>
          <button
            type="button"
            className="wa-video-viewer-control-btn"
            aria-label={muted ? 'Unmute video' : 'Mute video'}
            onClick={toggleMute}
          >
            {muted ? <VolumeX size={15} /> : <Volume2 size={15} />}
          </button>
        </div>
      </div>
    </div>
  );
}
