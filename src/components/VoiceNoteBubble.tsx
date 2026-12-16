import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Check, CheckCheck, Mic } from 'lucide-react';
import type { Person } from '../types';
import { createFallbackWaveform } from '../lib/audioWaveform';

const SPEEDS = [1, 1.5, 2] as const;
const MAX_CACHED_AUDIO_BUFFERS = 24;

let sharedAudioContext: AudioContext | null = null;
const decodedAudioCache = new Map<string, Promise<AudioBuffer>>();
const activeStopCallbacks = new Set<() => void>();

function getAudioContextConstructor(): typeof AudioContext | undefined {
  if (typeof window === 'undefined') return undefined;
  return window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
}

function getSharedAudioContext(): AudioContext | null {
  const Ctor = getAudioContextConstructor();
  if (!Ctor) return null;
  if (!sharedAudioContext || sharedAudioContext.state === 'closed') {
    sharedAudioContext = new Ctor();
  }
  return sharedAudioContext;
}

/**
 * Unlock Web Audio synchronously inside a user gesture (for example clicking Preview)
 * so timeline voice notes can start accurately when their bubble becomes visible.
 */
export function unlockVoiceNoteAudio(): void {
  const ctx = getSharedAudioContext();
  if (!ctx || ctx.state === 'running') return;
  void ctx.resume().catch(() => undefined);
}

/**
 * Stop every currently playing voice note immediately (used on pause, seek, reset, or project switch).
 */
export function stopAllVoiceNotePlayback(): void {
  activeStopCallbacks.forEach(stop => {
    try {
      stop();
    } catch {
      // Ignore individual cleanup failures.
    }
  });
}

function loadDecodedAudio(url: string): Promise<AudioBuffer> {
  const existing = decodedAudioCache.get(url);
  if (existing) return existing;

  const ctx = getSharedAudioContext();
  if (!ctx) return Promise.reject(new Error('Web Audio is unavailable.'));

  if (decodedAudioCache.size >= MAX_CACHED_AUDIO_BUFFERS) {
    const oldestKey = decodedAudioCache.keys().next().value;
    if (oldestKey) decodedAudioCache.delete(oldestKey);
  }

  const pending = fetch(url)
    .then(response => {
      if (!response.ok) throw new Error('Audio fetch failed.');
      return response.arrayBuffer();
    })
    .then(bytes => ctx.decodeAudioData(bytes.slice(0)))
    .catch(error => {
      decodedAudioCache.delete(url);
      throw error;
    });
  decodedAudioCache.set(url, pending);
  return pending;
}

export interface VoiceNoteSimulationPlayback {
  /** Whether the simulation timeline is currently playing this voice note. */
  active: boolean;
  /** Whether the overall simulation is paused. */
  paused: boolean;
  /** Seconds elapsed since this voice note's audioStartMs (= visibleAtMs). */
  offsetSec: number;
  /** True during offline export capture (renders visual progress without audible output). */
  exporting?: boolean;
}

export interface VoiceNoteBubbleProps {
  audioUrl: string;
  duration?: number;
  sender: 'A' | 'B';
  person: Person;
  timestamp: string;
  isRead: boolean;
  played?: boolean;
  transcript?: string;
  waveform?: number[];
  /** Legacy prop kept for backward compatibility when simulationPlayback is omitted. */
  autoPlay?: boolean;
  /** Authoritative timeline playback state from the simulation clock. */
  simulationPlayback?: VoiceNoteSimulationPlayback;
  onAutoPlayError?: () => void;
  onMediaError?: (reason: string) => void;
  onPlayed?: () => void;
}

const initials = (name: string) =>
  name.trim().split(/\s+/).slice(0, 2).map(part => part[0]?.toUpperCase() ?? '').join('') || '?';

const formatDuration = (seconds: number) => {
  const safe = Number.isFinite(seconds) && seconds > 0 ? Math.round(seconds) : 0;
  return `${Math.floor(safe / 60)}:${String(safe % 60).padStart(2, '0')}`;
};

function PlayTriangleIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="wa-voice-play-icon">
      <path d="M7.5 5.25c0-1.08 1.18-1.74 2.1-1.18l10.2 6.2c.88.53.88 1.83 0 2.36l-10.2 6.2c-.92.56-2.1-.1-2.1-1.18V5.25Z" fill="currentColor" />
    </svg>
  );
}

function PauseBarsIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="wa-voice-pause-icon">
      <rect x="6.5" y="4.5" width="4" height="15" rx="1.4" fill="currentColor" />
      <rect x="13.5" y="4.5" width="4" height="15" rx="1.4" fill="currentColor" />
    </svg>
  );
}

const VoiceNoteBubble = React.memo(function VoiceNoteBubble({
  audioUrl,
  duration,
  sender,
  person,
  timestamp,
  isRead,
  played,
  transcript,
  waveform,
  autoPlay,
  simulationPlayback,
  onAutoPlayError,
  onMediaError,
  onPlayed,
}: VoiceNoteBubbleProps) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const webAudioSourceRef = useRef<AudioBufferSourceNode | null>(null);
  const webAudioRafRef = useRef<number | null>(null);
  const webAudioStartRef = useRef<{ startedAtCtx: number; offset: number; rate: number; duration: number } | null>(null);
  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [measuredDuration, setMeasuredDuration] = useState(duration ?? 0);
  const [speedIndex, setSpeedIndex] = useState(0);
  const [showTranscript, setShowTranscript] = useState(false);

  const onAutoPlayErrorRef = useRef(onAutoPlayError);
  const onMediaErrorRef = useRef(onMediaError);
  const onPlayedRef = useRef(onPlayed);
  const reportedErrorUrlRef = useRef<string | null>(null);
  onAutoPlayErrorRef.current = onAutoPlayError;
  onMediaErrorRef.current = onMediaError;
  onPlayedRef.current = onPlayed;

  const reportMediaError = useCallback((reason: string) => {
    if (reportedErrorUrlRef.current === audioUrl) return;
    reportedErrorUrlRef.current = audioUrl;
    setPlaying(false);
    onMediaErrorRef.current?.(reason);
  }, [audioUrl]);

  useEffect(() => {
    reportedErrorUrlRef.current = null;
  }, [audioUrl]);

  const speed = SPEEDS[speedIndex];
  const bars = useMemo(() => {
    const source = waveform?.length ? waveform : createFallbackWaveform(40, audioUrl.length + (duration ?? 3));
    if (source.length === 40) return source;
    // Keep the rendered WhatsApp waveform at a stable 40 bars for every recording source.
    return Array.from({ length: 40 }, (_, index) => source[Math.min(source.length - 1, Math.floor(index * source.length / 40))] ?? 8);
  }, [waveform, audioUrl, duration]);
  const totalDuration = measuredDuration || duration || 0;
  const mine = sender === 'A';
  const isExportMode = Boolean(simulationPlayback?.exporting);

  const stopWebAudio = useCallback(() => {
    if (webAudioRafRef.current !== null) {
      window.cancelAnimationFrame(webAudioRafRef.current);
      webAudioRafRef.current = null;
    }
    const source = webAudioSourceRef.current;
    if (source) {
      source.onended = null;
      try { source.stop(); } catch { /* Already stopped. */ }
      try { source.disconnect(); } catch { /* Already disconnected. */ }
      webAudioSourceRef.current = null;
    }
    webAudioStartRef.current = null;
  }, []);

  const stopPlayback = useCallback((resetPosition = false) => {
    stopWebAudio();
    const audio = audioRef.current;
    if (audio && !audio.paused) {
      audio.pause();
    }
    if (resetPosition) {
      if (audio) {
        try { audio.currentTime = 0; } catch { /* Ignore metadata race. */ }
      }
      setCurrentTime(0);
    }
    setPlaying(false);
  }, [stopWebAudio]);

  useEffect(() => {
    const stopHandle = () => stopPlayback(false);
    activeStopCallbacks.add(stopHandle);
    return () => {
      activeStopCallbacks.delete(stopHandle);
      stopPlayback(false);
    };
  }, [stopPlayback]);

  useEffect(() => {
    setMeasuredDuration(duration ?? 0);
  }, [duration]);

  useEffect(() => {
    if (audioRef.current) audioRef.current.playbackRate = speed;
    if (webAudioSourceRef.current && webAudioStartRef.current && sharedAudioContext) {
      const state = webAudioStartRef.current;
      const elapsed = Math.max(0, (sharedAudioContext.currentTime - state.startedAtCtx) * state.rate);
      webAudioStartRef.current = {
        ...state,
        startedAtCtx: sharedAudioContext.currentTime,
        offset: Math.min(state.duration, state.offset + elapsed),
        rate: speed,
      };
      webAudioSourceRef.current.playbackRate.value = speed;
    }
  }, [speed]);

  const startWebAudioAt = useCallback(async (offsetSeconds: number, rate: number): Promise<boolean> => {
    const ctx = getSharedAudioContext();
    if (!ctx) return false;
    if (ctx.state !== 'running') {
      try { await ctx.resume(); } catch { return false; }
    }
    if (ctx.state !== 'running') return false;

    const buffer = await loadDecodedAudio(audioUrl);
    if (buffer.duration > 0) setMeasuredDuration(buffer.duration);

    stopWebAudio();
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.value = rate;
    source.connect(ctx.destination);

    const safeOffset = Math.max(0, Math.min(offsetSeconds, Math.max(0, buffer.duration - 0.05)));
    webAudioSourceRef.current = source;
    webAudioStartRef.current = {
      startedAtCtx: ctx.currentTime,
      offset: safeOffset,
      rate,
      duration: buffer.duration,
    };

    const tick = () => {
      const state = webAudioStartRef.current;
      if (!state || !sharedAudioContext) return;
      const position = Math.min(state.duration, state.offset + (sharedAudioContext.currentTime - state.startedAtCtx) * state.rate);
      setCurrentTime(position);
      if (webAudioSourceRef.current === source) {
        webAudioRafRef.current = window.requestAnimationFrame(tick);
      }
    };

    source.onended = () => {
      if (webAudioSourceRef.current !== source) return;
      stopWebAudio();
      setPlaying(false);
      setCurrentTime(0);
    };

    setPlaying(true);
    onPlayedRef.current?.();
    source.start(0, safeOffset);
    webAudioRafRef.current = window.requestAnimationFrame(tick);
    return true;
  }, [audioUrl, stopWebAudio]);

  // Authoritative timeline-driven playback sync (preview & export).
  const simActive = simulationPlayback?.active ?? false;
  const simPaused = simulationPlayback?.paused ?? false;
  const simOffset = simulationPlayback?.offsetSec ?? 0;
  const hasSimulationControl = simulationPlayback !== undefined;
  const wasSimPlayingRef = useRef(false);

  useEffect(() => {
    if (!hasSimulationControl) return;

    if (isExportMode) {
      if (wasSimPlayingRef.current) {
        stopPlayback(false);
        wasSimPlayingRef.current = false;
      }
      if (simActive) {
        setPlaying(true);
        setCurrentTime(Math.min(totalDuration || simOffset, Math.max(0, simOffset)));
      } else {
        setPlaying(false);
        setCurrentTime(0);
      }
      return;
    }

    if (!simActive || simPaused) {
      if (wasSimPlayingRef.current || playing) {
        stopPlayback(!simActive);
        wasSimPlayingRef.current = false;
      }
      if (simActive && simPaused) {
        setCurrentTime(Math.min(totalDuration || simOffset, Math.max(0, simOffset)));
      }
      return;
    }

    // Active and running in live preview simulation.
    if (wasSimPlayingRef.current) {
      // Only re-sync if user scrubbed/jumped noticeably (> 0.45s drift).
      const audio = audioRef.current;
      const actualPos = webAudioStartRef.current && sharedAudioContext
        ? webAudioStartRef.current.offset + (sharedAudioContext.currentTime - webAudioStartRef.current.startedAtCtx) * webAudioStartRef.current.rate
        : (audio?.currentTime ?? currentTime);
      if (Math.abs(actualPos - simOffset) < 0.45) return;
    }

    let cancelled = false;
    wasSimPlayingRef.current = true;

    const startSynced = async () => {
      try {
        const startedViaWebAudio = await startWebAudioAt(simOffset, speed);
        if (cancelled) {
          stopWebAudio();
          return;
        }
        if (startedViaWebAudio) return;
      } catch {
        if (cancelled) return;
      }

      const audio = audioRef.current;
      if (!audio || cancelled) return;
      try {
        audio.currentTime = Math.max(0, simOffset);
        audio.playbackRate = speed;
        await audio.play();
        if (!cancelled) {
          setPlaying(true);
          onPlayedRef.current?.();
        }
      } catch (error) {
        if (cancelled) return;
        const isAutoplayBlock = error instanceof Error && error.name === 'NotAllowedError' && !audio.error;
        if (isAutoplayBlock) onAutoPlayErrorRef.current?.();
        else reportMediaError('Voice note could not be loaded.');
      }
    };

    void startSynced();
    return () => {
      cancelled = true;
    };
  }, [hasSimulationControl, isExportMode, simActive, simPaused, simOffset, speed, totalDuration, startWebAudioAt, stopPlayback, stopWebAudio, reportMediaError]);

  // Legacy autoPlay fallback (only when simulationPlayback prop is not supplied).
  useEffect(() => {
    if (hasSimulationControl || !autoPlay) return;
    let cancelled = false;

    const startTimelinePlayback = async () => {
      try {
        const startedViaWebAudio = await startWebAudioAt(0, speed);
        if (cancelled) {
          stopWebAudio();
          return;
        }
        if (startedViaWebAudio) return;
      } catch {
        if (cancelled) return;
      }

      const audio = audioRef.current;
      if (!audio || cancelled) return;
      audio.currentTime = 0;
      audio.playbackRate = speed;
      try {
        await audio.play();
        if (!cancelled) onPlayedRef.current?.();
      } catch (error) {
        if (cancelled) return;
        const isAutoplayBlock = error instanceof Error && error.name === 'NotAllowedError' && !audio.error;
        if (isAutoplayBlock) onAutoPlayErrorRef.current?.();
        else reportMediaError('Voice note could not be loaded.');
      }
    };

    void startTimelinePlayback();
    return () => {
      cancelled = true;
      stopWebAudio();
      if (audioRef.current && !audioRef.current.paused) {
        audioRef.current.pause();
      }
    };
  }, [hasSimulationControl, autoPlay, audioUrl, speed, startWebAudioAt, stopWebAudio, reportMediaError]);

  const togglePlay = async () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (playing) {
      stopWebAudio();
      if (!audio.paused) audio.pause();
      setPlaying(false);
      return;
    }
    stopAllVoiceNotePlayback();
    unlockVoiceNoteAudio();
    audio.playbackRate = speed;
    try {
      await audio.play();
      setPlaying(true);
      onPlayedRef.current?.();
    } catch (playError) {
      try {
        const started = await startWebAudioAt(currentTime, speed);
        if (!started) {
          const isAutoplayBlock = playError instanceof Error && playError.name === 'NotAllowedError' && !audio.error;
          if (isAutoplayBlock) onAutoPlayErrorRef.current?.();
          else reportMediaError('Voice note could not be loaded.');
        }
      } catch {
        reportMediaError('Voice note could not be loaded.');
      }
    }
  };

  const seek = (event: React.MouseEvent<HTMLDivElement>) => {
    if (isExportMode) return;
    const rect = event.currentTarget.getBoundingClientRect();
    if (!totalDuration || rect.width <= 0) return;
    const ratio = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width));
    const nextPosition = ratio * totalDuration;
    setCurrentTime(nextPosition);
    if (webAudioSourceRef.current) {
      void startWebAudioAt(nextPosition, speed);
    } else if (audioRef.current) {
      audioRef.current.currentTime = nextPosition;
    }
  };

  const progress = totalDuration > 0 ? Math.min(1, Math.max(0, currentTime / totalDuration)) : 0;
  const activeBars = Math.round(progress * bars.length);
  const avatarPhoto = /^https?:|^data:|^blob:/.test(person.avatar || '') ? person.avatar : null;

  const avatarElement = (
    <div
      className="wa-voice-avatar"
      style={avatarPhoto ? undefined : { background: person.avatarColor }}
      aria-hidden="true"
    >
      {avatarPhoto ? (
        <img src={avatarPhoto} alt="" />
      ) : (
        <span className="wa-voice-avatar-initials">{initials(person.name)}</span>
      )}
      <span className={played || playing ? 'wa-voice-mic-badge played' : 'wa-voice-mic-badge'}>
        <Mic className="wa-voice-mic" strokeWidth={2.3} />
      </span>
    </div>
  );

  const playButtonElement = (
    <button
      type="button"
      className="wa-voice-play"
      aria-label={playing ? 'Pause voice note' : 'Play voice note'}
      onClick={() => void togglePlay()}
    >
      {playing ? <PauseBarsIcon /> : <PlayTriangleIcon />}
    </button>
  );

  const waveformElement = (
    <div
      className="wa-voice-waveform"
      role="slider"
      aria-label="Voice note progress"
      aria-valuemin={0}
      aria-valuemax={Math.round(totalDuration)}
      aria-valuenow={Math.round(currentTime)}
      tabIndex={0}
      onClick={seek}
      onKeyDown={event => {
        if (!totalDuration) return;
        if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
          const delta = event.key === 'ArrowRight' ? 2 : -2;
          const next = Math.min(totalDuration, Math.max(0, currentTime + delta));
          setCurrentTime(next);
          if (audioRef.current) audioRef.current.currentTime = next;
        }
      }}
    >
      {bars.map((height, index) => {
        // Map normalized 1..32 amplitudes into balanced 4px..23px WhatsApp waveform bars.
        const barPx = Math.max(4, Math.min(23, Math.round(3 + (height / 32) * 20)));
        return (
          <i
            key={index}
            className={index < activeBars ? 'wa-voice-bar played' : 'wa-voice-bar'}
            style={{ height: `${barPx}px` }}
          />
        );
      })}
      <span
        className={played || playing ? 'wa-voice-progress-dot played' : 'wa-voice-progress-dot'}
        style={{ left: `${progress * 100}%` }}
      />
    </div>
  );

  const metaElement = (
    <div className="wa-voice-meta">
      <span className="wa-voice-duration">
        {formatDuration(playing || currentTime > 0 ? currentTime : totalDuration)}
      </span>
      <span className="wa-voice-time-wrap">
        <span className="wa-voice-timestamp">{timestamp}</span>
        {mine && (
          <span className={isRead ? 'wa-voice-read' : 'wa-voice-sent'} aria-label={isRead ? 'Read' : 'Sent'}>
            {isRead ? <CheckCheck size={12} strokeWidth={2.4} /> : <Check size={12} strokeWidth={2.4} />}
          </span>
        )}
      </span>
    </div>
  );

  return (
    <div className={`wa-voice-note ${mine ? 'mine' : 'theirs'}`}>
      <audio
        className="chat-audio"
        ref={audioRef}
        src={audioUrl}
        preload="metadata"
        onLoadedMetadata={event => {
          const d = event.currentTarget.duration;
          if (Number.isFinite(d) && d > 0) setMeasuredDuration(d);
        }}
        onTimeUpdate={event => setCurrentTime(event.currentTarget.currentTime)}
        onPlay={() => setPlaying(true)}
        onPause={() => {
          if (!webAudioSourceRef.current && !isExportMode) setPlaying(false);
        }}
        onEnded={() => {
          setPlaying(false);
          setCurrentTime(0);
        }}
        onError={() => reportMediaError('Voice note could not be loaded.')}
      />
      <div className="wa-voice-main">
        {avatarElement}
        {playButtonElement}
        {waveformElement}
        {metaElement}
        <button
          type="button"
          className="wa-voice-speed"
          aria-label={`Playback speed ${speed}x; change speed`}
          onClick={() => setSpeedIndex(current => (current + 1) % SPEEDS.length)}
        >
          {speed}x
        </button>
      </div>
      {transcript?.trim() && (
        <div className="wa-voice-transcript">
          <button
            type="button"
            aria-expanded={showTranscript}
            onClick={() => setShowTranscript(value => !value)}
          >
            {showTranscript ? 'Hide transcript' : 'Transcript'}
          </button>
          {showTranscript && <p>{transcript}</p>}
        </div>
      )}
    </div>
  );
});

export default VoiceNoteBubble;
