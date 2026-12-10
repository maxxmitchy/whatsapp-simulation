import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, CheckCheck, Mic, Pause, Play } from 'lucide-react';
import type { Person } from '../types';

type VoiceNoteBubbleProps = {
  audioUrl: string;
  duration?: number;
  sender: 'A' | 'B';
  person: Person;
  timestamp: string;
  isRead?: boolean;
  played?: boolean;
  transcript?: string;
  waveform?: number[];
  onPlayed?: () => void;
  autoPlay?: boolean;
  onAutoPlayError?: () => void;
};

let activeVoiceNoteAudio: HTMLAudioElement | null = null;
let activeBufferedVoiceSource: AudioBufferSourceNode | null = null;
let sharedAudioContext: AudioContext | null = null;
const decodedAudioCache = new Map<string, AudioBuffer>();

function getVoiceNoteAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioContextConstructor = window.AudioContext;
  if (!AudioContextConstructor) return null;
  if (!sharedAudioContext || sharedAudioContext.state === 'closed') {
    sharedAudioContext = new AudioContextConstructor();
  }
  return sharedAudioContext;
}

/** Resume the Web Audio engine synchronously inside the user's Preview click. */
export function unlockVoiceNoteAudio(): void {
  try {
    const context = getVoiceNoteAudioContext();
    if (context && context.state !== 'running') void context.resume().catch(() => undefined);
  } catch {
    // The component will fall back to native media playback if Web Audio is unavailable.
  }
}

const formatTime = (seconds: number) => {
  const safe = Math.max(0, Math.floor(seconds || 0));
  return `${Math.floor(safe / 60)}:${String(safe % 60).padStart(2, '0')}`;
};

export default function VoiceNoteBubble({
  audioUrl, duration = 0, sender, person, timestamp, isRead = false, played = false,
  transcript, waveform, onPlayed, autoPlay = false, onAutoPlayError,
}: VoiceNoteBubbleProps) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const autoSourceRef = useRef<AudioBufferSourceNode | null>(null);
  const autoBufferRef = useRef<AudioBuffer | null>(null);
  const autoOffsetRef = useRef(0);
  const autoStartedAtRef = useRef(0);
  const animationFrameRef = useRef<number | null>(null);
  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [actualDuration, setActualDuration] = useState(duration);
  const [speed, setSpeed] = useState<1 | 1.5 | 2>(1);
  const [showTranscript, setShowTranscript] = useState(false);
  const isMine = sender === 'A';
  const bars = useMemo(() => waveform?.length
    ? waveform
    : Array.from({ length: forty }, (_, index) => 5 + Math.round((Math.abs(Math.sin((index + 3) * 12.9898) * Math.cos(index * 4.17)) * 22))),
  [waveform]);

  const stopBufferedPlayback = (preservePosition = true) => {
    const context = sharedAudioContext;
    const source = autoSourceRef.current;
    if (source && context) {
      if (preservePosition && autoBufferRef.current) {
        autoOffsetRef.current = Math.min(
          autoBufferRef.current.duration,
          autoOffsetRef.current + Math.max(0, context.currentTime - autoStartedAtRef.current) * source.playbackRate.value,
        );
      }
      autoSourceRef.current = null;
      if (activeBufferedVoiceSource === source) activeBufferedVoiceSource = null;
      source.onended = null;
      try { source.stop(); } catch { /* already stopped */ }
      source.disconnect();
    }
    if (animationFrameRef.current !== null) cancelAnimationFrame(animationFrameRef.current);
    animationFrameRef.current = null;
    if (!preservePosition) {
      autoOffsetRef.current = 0;
      setCurrentTime(0);
    }
    setPlaying(false);
  };

  const startBufferedPlayback = (buffer: AudioBuffer, offset: number) => {
    const context = getVoiceNoteAudioContext();
    if (!context || context.state !== 'running') throw new Error('Audio playback is not ready yet.');
    stopBufferedPlayback(true);
    if (activeBufferedVoiceSource && activeBufferedVoiceSource !== autoSourceRef.current) {
      try { activeBufferedVoiceSource.stop(); } catch { /* already stopped */ }
    }
    if (activeVoiceNoteAudio) { activeVoiceNoteAudio.pause(); activeVoiceNoteAudio = null; }
    const safeOffset = Math.max(0, Math.min(offset, Math.max(0, buffer.duration - 0.02)));
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.value = speed;
    source.connect(context.destination);
    autoBufferRef.current = buffer;
    autoOffsetRef.current = safeOffset;
    autoStartedAtRef.current = context.currentTime;
    autoSourceRef.current = source;
    activeBufferedVoiceSource = source;
    source.onended = () => {
      if (autoSourceRef.current !== source) return;
      autoSourceRef.current = null;
      if (activeBufferedVoiceSource === source) activeBufferedVoiceSource = null;
      autoOffsetRef.current = 0;
      if (animationFrameRef.current !== null) cancelAnimationFrame(animationFrameRef.current);
      animationFrameRef.current = null;
      setCurrentTime(0);
      setPlaying(false);
    };
    source.start(0, safeOffset);
    setPlaying(true);
    setCurrentTime(safeOffset);

    const updateProgress = () => {
      if (autoSourceRef.current !== source) return;
      const elapsed = safeOffset + Math.max(0, context.currentTime - autoStartedAtRef.current) * source.playbackRate.value;
      if (elapsed >= buffer.duration) {
        stopBufferedPlayback(false);
        return;
      }
      setCurrentTime(elapsed);
      animationFrameRef.current = requestAnimationFrame(updateProgress);
    };
    animationFrameRef.current = requestAnimationFrame(updateProgress);
  };

  useEffect(() => {
    const audio = audioRef.current;
    if (audio) audio.playbackRate = speed;
    if (autoSourceRef.current) autoSourceRef.current.playbackRate.value = speed;
  }, [speed]);

  // The simulator resumes Web Audio from its Preview click. Decoded buffers can then
  // start later on the timeline without being rejected as delayed HTMLMediaElement autoplay.
  useEffect(() => {
    if (!autoPlay) {
      if (autoSourceRef.current) stopBufferedPlayback(true);
      const audio = audioRef.current;
      if (audio && activeVoiceNoteAudio === audio && !audio.paused) {
        autoOffsetRef.current = audio.currentTime;
        audio.pause();
        activeVoiceNoteAudio = null;
      }
      return;
    }
    let cancelled = false;
    const start = async () => {
      try {
        const context = getVoiceNoteAudioContext();
        if (!context) throw new Error('Web Audio is unavailable.');
        if (context.state !== 'running') await context.resume();
        let buffer = decodedAudioCache.get(audioUrl);
        if (!buffer) {
          const response = await fetch(audioUrl);
          if (!response.ok) throw new Error('The voice note could not be downloaded for playback.');
          buffer = await context.decodeAudioData(await response.arrayBuffer());
          decodedAudioCache.set(audioUrl, buffer);
          if (decodedAudioCache.size > 24) decodedAudioCache.delete(decodedAudioCache.keys().next().value as string);
        }
        if (cancelled) return;
        autoBufferRef.current = buffer;
        setActualDuration(buffer.duration);
        startBufferedPlayback(buffer, autoOffsetRef.current);
        onPlayed?.();
      } catch (error) {
        if (cancelled) return;
        const audio = audioRef.current;
        if (audio) {
          try {
            if (activeVoiceNoteAudio && activeVoiceNoteAudio !== audio) activeVoiceNoteAudio.pause();
            activeVoiceNoteAudio = audio;
            await audio.play();
            onPlayed?.();
            return;
          } catch {
            if (activeVoiceNoteAudio === audio) activeVoiceNoteAudio = null;
          }
        }
        console.warn('Automatic voice note playback failed:', error);
        onAutoPlayError?.();
      }
    };
    void start();
    return () => {
      cancelled = true;
      if (autoSourceRef.current) stopBufferedPlayback(true);
      const audio = audioRef.current;
      if (audio && activeVoiceNoteAudio === audio && !audio.paused) {
        autoOffsetRef.current = audio.currentTime;
        audio.pause();
        activeVoiceNoteAudio = null;
      }
    };
    // A new activation corresponds to a newly revealed voice note.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoPlay, audioUrl]);

  useEffect(() => () => {
    stopBufferedPlayback(false);
    const audio = audioRef.current;
    if (audio && activeVoiceNoteAudio === audio) {
      audio.pause();
      activeVoiceNoteAudio = null;
    }
  }, []);

  const togglePlayback = async () => {
    if (autoBufferRef.current) {
      if (autoSourceRef.current) stopBufferedPlayback(true);
      else {
        try {
          const context = getVoiceNoteAudioContext();
          if (context && context.state !== 'running') await context.resume();
          startBufferedPlayback(autoBufferRef.current, autoOffsetRef.current);
          onPlayed?.();
        } catch (error) {
          console.warn('Voice note playback could not resume:', error);
        }
      }
      return;
    }
    const audio = audioRef.current;
    if (!audio) return;
    if (audio.paused) {
      try {
        if (activeBufferedVoiceSource) { try { activeBufferedVoiceSource.stop(); } catch { /* already stopped */ } activeBufferedVoiceSource = null; }
        if (activeVoiceNoteAudio && activeVoiceNoteAudio !== audio) activeVoiceNoteAudio.pause();
        activeVoiceNoteAudio = audio;
        await audio.play();
        onPlayed?.();
      } catch (error) {
        console.warn('Voice note playback was blocked:', error);
      }
    } else {
      audio.pause();
    }
  };

  const seek = (event: React.MouseEvent<HTMLDivElement>) => {
    const bounds = event.currentTarget.getBoundingClientRect();
    const fraction = Math.max(0, Math.min(1, (event.clientX - bounds.left) / bounds.width));
    if (autoBufferRef.current && sharedAudioContext) {
      const nextOffset = fraction * autoBufferRef.current.duration;
      const wasPlaying = Boolean(autoSourceRef.current);
      if (wasPlaying) stopBufferedPlayback(false);
      autoOffsetRef.current = nextOffset;
      setCurrentTime(nextOffset);
      if (wasPlaying) startBufferedPlayback(autoBufferRef.current, nextOffset);
      return;
    }
    const audio = audioRef.current;
    if (!audio || !Number.isFinite(audio.duration) || audio.duration <= 0) return;
    audio.currentTime = fraction * audio.duration;
  };

  const progress = actualDuration > 0 ? Math.min(1, currentTime / actualDuration) : 0;
  const avatar = person.avatar || person.name.slice(0, 1);
  const avatarIsImage = avatar.startsWith('http') || avatar.startsWith('data:') || avatar.startsWith('blob:');

  return (
    <div className={`wa-voice-note ${isMine ? 'mine' : 'theirs'}`}>
      <audio
        className="chat-audio"
        ref={audioRef}
        src={audioUrl}
        preload="metadata"
        crossOrigin="anonymous"
        onPlay={() => setPlaying(true)}
        onPause={event => { if (!autoSourceRef.current) setPlaying(false); if (activeVoiceNoteAudio === event.currentTarget) activeVoiceNoteAudio = null; }}
        onTimeUpdate={event => setCurrentTime(event.currentTarget.currentTime)}
        onLoadedMetadata={event => {
          if (Number.isFinite(event.currentTarget.duration)) setActualDuration(event.currentTarget.duration);
        }}
        onEnded={event => { setPlaying(false); setCurrentTime(0); if (activeVoiceNoteAudio === event.currentTarget) activeVoiceNoteAudio = null; }}
      />
      <div className="wa-voice-main">
        {!isMine && <div className="wa-voice-avatar" style={{ backgroundColor: person.avatarColor }}>
          {avatarIsImage ? <img src={avatar} alt="" referrerPolicy="no-referrer"/> : avatar.slice(0, 2).toUpperCase()}
          <Mic className={played ? "wa-voice-mic played" : "wa-voice-mic"} aria-hidden="true"/>
        </div>}
        <button type="button" className="wa-voice-play" onClick={() => void togglePlayback()} aria-label={playing ? 'Pause voice note' : 'Play voice note'}>
          {playing ? <Pause size={20} fill="currentColor"/> : <Play size={20} fill="currentColor"/>}
        </button>
        <div className="wa-voice-track">
          <div className="wa-voice-waveform" role="slider" aria-label="Voice note playback position" aria-valuemin={0} aria-valuemax={Math.round(actualDuration)} aria-valuenow={Math.round(currentTime)} tabIndex={0}
            onClick={seek}
            onKeyDown={event => {
              if (event.key === 'ArrowRight') {
                if (autoBufferRef.current) {
                  const next = Math.min(autoBufferRef.current.duration, autoOffsetRef.current + 5);
                  const wasPlaying = Boolean(autoSourceRef.current);
                  if (wasPlaying) stopBufferedPlayback(false);
                  autoOffsetRef.current = next;
                  setCurrentTime(next);
                  if (wasPlaying) startBufferedPlayback(autoBufferRef.current, next);
                } else if (audioRef.current) audioRef.current.currentTime = Math.min(audioRef.current.duration || actualDuration, audioRef.current.currentTime + 5);
              }
              if (event.key === 'ArrowLeft') {
                if (autoBufferRef.current) {
                  const next = Math.max(0, autoOffsetRef.current - 5);
                  const wasPlaying = Boolean(autoSourceRef.current);
                  if (wasPlaying) stopBufferedPlayback(false);
                  autoOffsetRef.current = next;
                  setCurrentTime(next);
                  if (wasPlaying) startBufferedPlayback(autoBufferRef.current, next);
                } else if (audioRef.current) audioRef.current.currentTime = Math.max(0, audioRef.current.currentTime - 5);
              }
            }}>
            {bars.map((height, index) => <i key={index} style={{ height: `${Math.max(3, Math.min(32, height))}px`, opacity: index / bars.length <= progress ? 1 : 0.68 }} />)}
            <span className="wa-voice-progress-dot" style={{ left: `${progress * 100}%` }}/>
          </div>
          <div className="wa-voice-meta">
            <span>{playing ? formatTime(currentTime) : formatTime(actualDuration || duration)}</span>
            <span>{timestamp} {isMine && (isRead ? <CheckCheck className="wa-voice-read" size={12}/> : <Check className="wa-voice-read" size={12}/>)}</span>
          </div>
        </div>
        {isMine && <div className="wa-voice-avatar" style={{ backgroundColor: person.avatarColor }}>
          {avatarIsImage ? <img src={avatar} alt="" referrerPolicy="no-referrer"/> : avatar.slice(0, 2).toUpperCase()}
          <Mic className="wa-voice-mic" aria-hidden="true"/>
        </div>}
        <button type="button" className="wa-voice-speed" onClick={() => setSpeed(current => current === 1 ? 1.5 : current === 1.5 ? 2 : 1)} aria-label={`Playback speed ${speed}x; change speed`}>{speed}×</button>
      </div>
      {transcript && <div className="wa-voice-transcript">
        <button type="button" onClick={() => setShowTranscript(value => !value)}>{showTranscript ? 'Hide transcript' : 'View transcript'}</button>
        {showTranscript && <p>{transcript}</p>}
      </div>}
    </div>
  );
}

const forty = 40;
