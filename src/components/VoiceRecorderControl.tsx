import React, { useEffect, useRef, useState } from 'react';
import { ArrowUp, Mic, Pause, Play, Send, Square, Trash2, Lock } from 'lucide-react';
import { extractAudioWaveform } from '../lib/audioWaveform';

type Props = {
  disabled?: boolean;
  onSend: (blob: Blob, durationSeconds: number, waveform: number[]) => Promise<void>;
};

type Mode = 'idle' | 'recording' | 'locked' | 'preview' | 'saving';

const formatTime = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;

export default function VoiceRecorderControl({ disabled = false, onSend }: Props) {
  const [mode, setMode] = useState<Mode>('idle');
  const [seconds, setSeconds] = useState(0);
  const [previewWaveform, setPreviewWaveform] = useState<number[]>([]);
  const [previewUrl, setPreviewUrl] = useState('');
  const [previewPlaying, setPreviewPlaying] = useState(false);
  const [cancelArmed, setCancelArmed] = useState(false);
  const [error, setError] = useState('');
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);
  const blobRef = useRef<Blob | null>(null);
  const startedAtRef = useRef(0);
  const timerRef = useRef<number | null>(null);
  const gestureRef = useRef({ x: 0, y: 0, released: false });
  const startingRef = useRef(false);
  const cancelRef = useRef(false);
  const audioRef = useRef<HTMLAudioElement>(null);

  const cleanupStream = () => {
    streamRef.current?.getTracks().forEach(track => track.stop());
    streamRef.current = null;
    if (timerRef.current !== null) window.clearInterval(timerRef.current);
    timerRef.current = null;
  };

  useEffect(() => () => {
    cleanupStream();
    if (previewUrl) URL.revokeObjectURL(previewUrl);
  }, [previewUrl]);

  const stopRecording = (cancel = false) => {
    cancelRef.current = cancel;
    const recorder = recorderRef.current;
    if (recorder && recorder.state !== 'inactive') recorder.stop();
    else cleanupStream();
  };

  const startRecording = async (event: React.PointerEvent<HTMLElement>) => {
    if (disabled || mode !== 'idle') return;
    event.preventDefault();
    gestureRef.current = { x: event.clientX, y: event.clientY, released: false };
    startingRef.current = true;
    cancelRef.current = false;
    setCancelArmed(false);
    setError('');
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setError('Voice recording is not supported in this browser.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (gestureRef.current.released) {
        stream.getTracks().forEach(track => track.stop());
        setError('Hold the microphone until recording begins.');
        return;
      }
      const mimeType = ['audio/webm;codecs=opus', 'audio/ogg;codecs=opus', 'audio/webm', 'audio/ogg', 'audio/mp4']
        .find(type => MediaRecorder.isTypeSupported(type));
      if (!mimeType) {
        stream.getTracks().forEach(track => track.stop());
        setError('No supported audio recording format was found.');
        return;
      }
      const recorder = new MediaRecorder(stream, { mimeType });
      streamRef.current = stream;
      recorderRef.current = recorder;
      chunksRef.current = [];
      startedAtRef.current = Date.now();
      recorder.ondataavailable = event => { if (event.data.size) chunksRef.current.push(event.data); };
      recorder.onerror = () => { cleanupStream(); recorderRef.current = null; setMode('idle'); setError('Recording failed. Please try again.'); };
      recorder.onstop = async () => {
        cleanupStream();
        recorderRef.current = null;
        const chunks = chunksRef.current;
        if (cancelRef.current || !chunks.length) {
          setMode('idle');
          setSeconds(0);
          return;
        }
        const blob = new Blob(chunks, { type: recorder.mimeType.split(';')[0] || 'audio/webm' });
        blobRef.current = blob;
        const url = URL.createObjectURL(blob);
        setPreviewUrl(url);
        setPreviewWaveform(await extractAudioWaveform(blob, 40));
        setSeconds(Math.max(1, Math.round((Date.now() - startedAtRef.current) / 1000)));
        setMode('preview');
      };
      recorder.start(200);
      setMode('recording');
      setSeconds(0);
      timerRef.current = window.setInterval(() => {
        const elapsed = Math.floor((Date.now() - startedAtRef.current) / 1000);
        setSeconds(elapsed);
      }, 200);
    } catch (cause) {
      cleanupStream();
      setError(cause instanceof Error ? cause.message : 'Microphone access was not available.');
    } finally {
      startingRef.current = false;
    }
  };

  const handlePointerMove = (event: React.PointerEvent<HTMLElement>) => {
    if (mode !== 'recording') return;
    const deltaX = event.clientX - gestureRef.current.x;
    const deltaY = event.clientY - gestureRef.current.y;
    if (deltaX < -75) {
      setCancelArmed(true);
      return;
    }
    if (deltaY < -65) {
      setMode('locked');
      setCancelArmed(false);
    }
  };

  const handlePointerUp = () => {
    if (mode === 'recording') stopRecording(cancelArmed);
    else if (startingRef.current) gestureRef.current.released = true;
  };

  const gestureHandlers = {
    onPointerDown: (event: React.PointerEvent<HTMLDivElement>) => {
      const target = event.target as HTMLElement;
      if (mode !== 'idle' || !target.closest('.wa-hold-mic')) return;
      event.currentTarget.setPointerCapture(event.pointerId);
      void startRecording(event);
    },
    onPointerMove: handlePointerMove,
    onPointerUp: handlePointerUp,
    onPointerCancel: () => { if (startingRef.current) gestureRef.current.released = true; else stopRecording(true); },
  };

  const discardPreview = () => {
    audioRef.current?.pause();
    setPreviewPlaying(false);
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl('');
    blobRef.current = null;
    setSeconds(0);
    setMode('idle');
  };

  const sendPreview = async () => {
    if (!blobRef.current) return;
    setMode('saving');
    try {
      await onSend(blobRef.current, seconds, previewWaveform);
      discardPreview();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The voice note could not be sent.');
      setMode('preview');
    }
  };

  if (mode === 'preview' || mode === 'saving') return (
    <div className="wa-record-control" {...gestureHandlers}>{error && <span className="wa-record-error" role="status">{error}</span>}<div className="wa-record-preview" aria-label="Voice message preview">
      <audio ref={audioRef} src={previewUrl} onEnded={() => setPreviewPlaying(false)}/>
      <div className="wa-record-preview-top"><span>{formatTime(seconds)}</span><div className="wa-record-preview-wave">{previewWaveform.map((height, index) => <i key={index} style={{height:`${Math.max(3, Math.min(32, height))}px`}}/>)}</div></div>
      <div className="wa-record-preview-actions">
        <button type="button" className="wa-record-discard" aria-label="Discard voice note" onClick={discardPreview} disabled={mode === 'saving'}><Trash2 size={18}/></button>
        <button type="button" className="wa-record-preview-play" aria-label={previewPlaying ? 'Pause preview' : 'Play preview'} onClick={() => {
          const audio = audioRef.current;
          if (!audio) return;
          if (audio.paused) void audio.play().then(() => setPreviewPlaying(true)).catch(() => undefined);
          else { audio.pause(); setPreviewPlaying(false); }
        }}>{previewPlaying ? <Pause size={17}/> : <Play size={16} fill="currentColor"/>}</button>
        <button type="button" className="wa-record-send" aria-label="Send voice note" onClick={() => void sendPreview()} disabled={mode === 'saving'}>{mode === 'saving' ? '…' : <Send size={18} fill="currentColor"/>}</button>
      </div>
    </div></div>
  );

  if (mode === 'recording' || mode === 'locked') return (
    <div className="wa-record-control" {...gestureHandlers}><div className={`wa-recording-bar ${cancelArmed ? 'cancel-armed' : ''}`}>
      <span className="wa-recording-indicator"><Mic size={17}/></span>
      <b>{formatTime(seconds)}</b>
      {mode === 'recording' ? <span className="wa-recording-hint">{cancelArmed ? 'Release to cancel' : '‹ Slide to cancel'}</span> : <span className="wa-recording-hint">Recording locked</span>}
      {mode === 'recording' ? <button type="button" className="wa-record-lock" aria-label="Lock recording" onPointerDown={event => event.stopPropagation()} onPointerUp={event => event.stopPropagation()} onClick={() => setMode('locked')}><Lock size={17}/><ArrowUp size={13}/></button> : <button type="button" className="wa-record-stop" aria-label="Stop recording" onClick={() => stopRecording(false)}><Square size={15} fill="currentColor"/></button>}
      {mode === 'locked' && <button type="button" className="wa-record-cancel" aria-label="Cancel recording" onClick={() => stopRecording(true)}><Trash2 size={16}/></button>}
      <button type="button" className="wa-record-hidden-stop" aria-hidden="true" tabIndex={-1}/>
    </div></div>
  );

  return <div className="wa-record-control" {...gestureHandlers}>
    {error && <span className="wa-record-error" role="status">{error}</span>}
    <button type="button" className="chat-mic-button wa-hold-mic" aria-label="Hold to record voice message" title="Hold to record voice message" disabled={disabled}
      onContextMenu={event => event.preventDefault()}>
      <Mic size={19}/>
    </button>
  </div>;
}
