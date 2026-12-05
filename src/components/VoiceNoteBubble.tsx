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

const formatTime = (seconds: number) => {
  const safe = Math.max(0, Math.floor(seconds || 0));
  return `${Math.floor(safe / 60)}:${String(safe % 60).padStart(2, '0')}`;
};

export default function VoiceNoteBubble({
  audioUrl, duration = 0, sender, person, timestamp, isRead = false, played = false,
  transcript, waveform, onPlayed, autoPlay = false, onAutoPlayError,
}: VoiceNoteBubbleProps) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [actualDuration, setActualDuration] = useState(duration);
  const [speed, setSpeed] = useState<1 | 1.5 | 2>(1);
  const [showTranscript, setShowTranscript] = useState(false);
  const isMine = sender === 'A';
  const bars = useMemo(() => waveform?.length
    ? waveform
    : Array.from({ length:  forty }, (_, index) => 5 + Math.round((Math.abs(Math.sin((index + 3) * 12.9898) * Math.cos(index * 4.17)) * 22))),
  [waveform]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.playbackRate = speed;
  }, [speed]);

  // Auto-start only for the currently revealed preview message. Pausing or
  // resetting the simulator also pauses the recording; manual playback remains intact.
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio || !autoPlay) return;
    let cancelled = false;
    if (activeVoiceNoteAudio && activeVoiceNoteAudio !== audio) activeVoiceNoteAudio.pause();
    activeVoiceNoteAudio = audio;
    audio.currentTime = 0;
    void audio.play().then(() => {
      if (!cancelled) onPlayed?.();
    }).catch(() => {
      if (!cancelled) onAutoPlayError?.();
      if (activeVoiceNoteAudio === audio) activeVoiceNoteAudio = null;
    });
    return () => {
      cancelled = true;
      audio.pause();
      if (activeVoiceNoteAudio === audio) activeVoiceNoteAudio = null;
    };
    // A new autoPlay activation corresponds to the next revealed voice note.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoPlay, audioUrl]);

  const togglePlayback = async () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (audio.paused) {
      try {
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
    const audio = audioRef.current;
    if (!audio || !Number.isFinite(audio.duration) || audio.duration <= 0) return;
    const bounds = event.currentTarget.getBoundingClientRect();
    audio.currentTime = Math.max(0, Math.min(1, (event.clientX - bounds.left) / bounds.width)) * audio.duration;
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
        onPause={event => { setPlaying(false); if (activeVoiceNoteAudio === event.currentTarget) activeVoiceNoteAudio = null; }}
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
              const audio = audioRef.current;
              if (!audio) return;
              if (event.key === 'ArrowRight') audio.currentTime = Math.min(audio.duration || actualDuration, audio.currentTime + 5);
              if (event.key === 'ArrowLeft') audio.currentTime = Math.max(0, audio.currentTime - 5);
            }}>
            {bars.map((height, index) => <i key={index} style={{ height: `${Math.max(3, Math.min(32, height))}px`, opacity: index / bars.length <= progress ? 1 : .38 }} />)}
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
