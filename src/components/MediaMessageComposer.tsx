import React, { useEffect, useRef, useState } from 'react';
import { ImagePlus, Mic, Upload, Video, X } from 'lucide-react';
import type { GroupMember, Message, Person } from '../types';
import { extractAudioWaveform } from '../lib/audioWaveform';
import {
  createCompactThumbnailDataUrl,
  extractVideoMetadata,
  formatMediaDuration,
  validateAudioFile,
  validateVideoFile,
} from '../lib/videoMetadata';

export interface StagedVoiceNotePayload {
  file: File;
  sender: 'A' | 'B';
  senderId?: string;
  mimeType: NonNullable<Message['audioMimeType']>;
  duration: number;
  waveform: number[];
  transcript?: string;
}

export interface StagedVideoPayload {
  file: File;
  sender: 'A' | 'B';
  senderId?: string;
  mimeType: NonNullable<Message['videoMimeType']>;
  duration: number;
  width: number;
  height: number;
  thumbnailDataUrl?: string;
  caption: string;
}

export interface MediaMessageComposerProps {
  mode: 'audio' | 'video';
  personA: Person;
  personB: Person;
  groupMembers: GroupMember[];
  busy: boolean;
  onAddVoiceNote: (payload: StagedVoiceNotePayload) => Promise<void>;
  onAddVideoMessage: (payload: StagedVideoPayload) => Promise<void>;
  onClose: () => void;
}

export default function MediaMessageComposer({
  mode,
  personA,
  personB,
  groupMembers,
  busy,
  onAddVoiceNote,
  onAddVideoMessage,
  onClose,
}: MediaMessageComposerProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const thumbInputRef = useRef<HTMLInputElement>(null);

  const [senderValue, setSenderValue] = useState<string>('B'); // Default to incoming (receiver) so incoming uploads are 1 click!
  const [error, setError] = useState<string | null>(null);
  const [processing, setProcessing] = useState(false);

  // Staged audio state
  const [audioFile, setAudioFile] = useState<File | null>(null);
  const [audioPreviewUrl, setAudioPreviewUrl] = useState<string | null>(null);
  const [audioMimeType, setAudioMimeType] = useState<NonNullable<Message['audioMimeType']>>('audio/mpeg');
  const [audioDuration, setAudioDuration] = useState<number>(0);
  const [audioWaveform, setAudioWaveform] = useState<number[]>([]);
  const [transcript, setTranscript] = useState('');

  // Staged video state
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [videoPreviewUrl, setVideoPreviewUrl] = useState<string | null>(null);
  const [videoMimeType, setVideoMimeType] = useState<NonNullable<Message['videoMimeType']>>('video/mp4');
  const [videoDuration, setVideoDuration] = useState<number>(0);
  const [videoDimensions, setVideoDimensions] = useState<{ width: number; height: number }>({ width: 720, height: 1280 });
  const [thumbnailDataUrl, setThumbnailDataUrl] = useState<string | undefined>(undefined);
  const [caption, setCaption] = useState('');

  useEffect(() => {
    return () => {
      if (audioPreviewUrl) URL.revokeObjectURL(audioPreviewUrl);
      if (videoPreviewUrl) URL.revokeObjectURL(videoPreviewUrl);
    };
  }, [audioPreviewUrl, videoPreviewUrl]);

  const resolveSender = (): { sender: 'A' | 'B'; senderId?: string } => {
    if (senderValue === 'A' || senderValue === 'B') return { sender: senderValue };
    return { sender: 'B', senderId: senderValue };
  };

  const handleAudioSelected = async (file?: File) => {
    if (!file) return;
    setError(null);
    const check = validateAudioFile(file);
    if (!check.ok) {
      setError(check.error);
      return;
    }
    setProcessing(true);
    const nextUrl = URL.createObjectURL(file);
    try {
      const detectedDuration = await new Promise<number>((resolve, reject) => {
        const audio = new Audio();
        audio.preload = 'metadata';
        const timeout = window.setTimeout(() => resolve(1), 8_000);
        audio.onloadedmetadata = () => {
          window.clearTimeout(timeout);
          resolve(Number.isFinite(audio.duration) && audio.duration > 0 ? Math.max(1, Math.round(audio.duration)) : 1);
        };
        audio.onerror = () => {
          window.clearTimeout(timeout);
          reject(new Error('This audio file could not be decoded by the browser. Try MP3, WAV, M4A, OGG or WebM.'));
        };
        audio.src = nextUrl;
      });
      const waveform = await extractAudioWaveform(file, 40);
      if (audioPreviewUrl) URL.revokeObjectURL(audioPreviewUrl);
      setAudioFile(file);
      setAudioPreviewUrl(nextUrl);
      setAudioMimeType(check.mimeType);
      setAudioDuration(detectedDuration);
      setAudioWaveform(waveform);
    } catch (err) {
      URL.revokeObjectURL(nextUrl);
      setError(err instanceof Error ? err.message : 'Could not prepare this audio file.');
    } finally {
      setProcessing(false);
    }
  };

  const handleVideoSelected = async (file?: File) => {
    if (!file) return;
    setError(null);
    const check = validateVideoFile(file);
    if (!check.ok) {
      setError(check.error);
      return;
    }
    setProcessing(true);
    const nextUrl = URL.createObjectURL(file);
    try {
      const meta = await extractVideoMetadata(file);
      if (videoPreviewUrl) URL.revokeObjectURL(videoPreviewUrl);
      setVideoFile(file);
      setVideoPreviewUrl(nextUrl);
      setVideoMimeType(check.mimeType);
      setVideoDuration(meta.duration);
      setVideoDimensions({ width: meta.width, height: meta.height });
      setThumbnailDataUrl(meta.thumbnailDataUrl);
    } catch (err) {
      URL.revokeObjectURL(nextUrl);
      setError(err instanceof Error ? err.message : 'Could not prepare this video file.');
    } finally {
      setProcessing(false);
    }
  };

  const handleCustomThumbnail = async (file?: File) => {
    if (!file) return;
    setError(null);
    try {
      const dataUrl = await createCompactThumbnailDataUrl(file);
      setThumbnailDataUrl(dataUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load custom thumbnail.');
    }
  };

  const handleSubmit = async () => {
    setError(null);
    const senderInfo = resolveSender();
    if (mode === 'audio') {
      if (!audioFile) {
        setError('Choose an audio file first.');
        return;
      }
      await onAddVoiceNote({
        file: audioFile,
        ...senderInfo,
        mimeType: audioMimeType,
        duration: audioDuration || 1,
        waveform: audioWaveform,
        transcript: transcript.trim() || undefined,
      });
      onClose();
      return;
    }
    if (!videoFile) {
      setError('Choose a video file first.');
      return;
    }
    await onAddVideoMessage({
      file: videoFile,
      ...senderInfo,
      mimeType: videoMimeType,
      duration: videoDuration || 1,
      width: videoDimensions.width,
      height: videoDimensions.height,
      thumbnailDataUrl,
      caption: caption.trim(),
    });
    onClose();
  };

  return (
    <section
      className="wa-staged-media-composer"
      aria-label={mode === 'audio' ? 'Upload voice note message' : 'Upload video message'}
    >
      <div className="wa-staged-media-head">
        <b>
          {mode === 'audio' ? <Mic size={14} /> : <Video size={14} />}
          {mode === 'audio' ? 'Add voice note (audio file)' : 'Add video message'}
        </b>
        <button type="button" className="wa-staged-media-close" aria-label="Close media uploader" onClick={onClose}>
          <X size={14} />
        </button>
      </div>

      <div className="field">
        <label htmlFor="staged-media-sender">SENDER</label>
        <select
          id="staged-media-sender"
          value={senderValue}
          onChange={event => setSenderValue(event.target.value)}
        >
          <option value="B">{personB.name} (Incoming · Receiver)</option>
          <option value="A">{personA.name} (Outgoing · You)</option>
          {groupMembers.map(member => (
            <option key={member.id} value={member.id}>{member.name} (Incoming · Group)</option>
          ))}
        </select>
      </div>

      <div className="wa-staged-media-pick-row">
        <button
          type="button"
          className="btn"
          disabled={processing || busy}
          onClick={() => fileInputRef.current?.click()}
        >
          <Upload size={13} />
          {processing
            ? 'Analyzing file…'
            : mode === 'audio'
              ? (audioFile ? 'Change audio file' : 'Choose audio file (MP3, WAV, M4A, OGG, WebM)')
              : (videoFile ? 'Change video file' : 'Choose video file (MP4, WebM, MOV)')}
        </button>
        <input
          ref={fileInputRef}
          type="file"
          hidden
          aria-label={mode === 'audio' ? 'Select voice note audio file' : 'Select video message file'}
          accept={mode === 'audio'
            ? 'audio/mpeg,audio/mp3,audio/wav,audio/x-wav,audio/mp4,audio/x-m4a,audio/aac,audio/ogg,audio/webm,.mp3,.wav,.m4a,.aac,.ogg,.webm'
            : 'video/mp4,video/webm,video/ogg,video/quicktime,.mp4,.webm,.ogv,.mov'}
          onChange={event => {
            const chosen = event.target.files?.[0];
            if (mode === 'audio') void handleAudioSelected(chosen);
            else void handleVideoSelected(chosen);
            event.currentTarget.value = '';
          }}
        />
      </div>

      {error && (
        <div className="wa-staged-media-error" role="alert">
          {error}
        </div>
      )}

      {mode === 'audio' && audioPreviewUrl && audioFile && (
        <div className="wa-staged-preview-card">
          <div className="wa-staged-preview-meta">
            <span>{audioFile.name}</span>
            <b>{formatMediaDuration(audioDuration)}</b>
          </div>
          <audio
            className="asset-audio"
            controls
            preload="metadata"
            src={audioPreviewUrl}
            aria-label="Preview uploaded voice note"
          />
          {audioWaveform.length > 0 && (
            <div className="wa-staged-waveform" aria-hidden="true">
              {audioWaveform.map((bar, idx) => (
                <i key={idx} style={{ height: `${Math.max(4, Math.min(22, Math.round(3 + (bar / 32) * 19)))}px` }} />
              ))}
            </div>
          )}
          <div className="field">
            <label htmlFor="staged-audio-transcript">OPTIONAL TRANSCRIPT</label>
            <textarea
              id="staged-audio-transcript"
              rows={2}
              maxLength={5000}
              value={transcript}
              onChange={event => setTranscript(event.target.value)}
              placeholder="Optional transcript shown under the voice note"
            />
          </div>
        </div>
      )}

      {mode === 'video' && videoPreviewUrl && videoFile && (
        <div className="wa-staged-preview-card">
          <div className="wa-staged-preview-meta">
            <span>{videoFile.name}</span>
            <b>{formatMediaDuration(videoDuration)} · {videoDimensions.width}×{videoDimensions.height}</b>
          </div>
          <video
            className="wa-staged-video-preview"
            controls
            playsInline
            preload="metadata"
            poster={thumbnailDataUrl}
            src={videoPreviewUrl}
            aria-label="Preview uploaded video message"
          />
          <div className="wa-staged-thumb-row">
            {thumbnailDataUrl && (
              <img className="wa-staged-thumb-img" src={thumbnailDataUrl} alt="Extracted video thumbnail" />
            )}
            <button
              type="button"
              className="btn"
              onClick={() => thumbInputRef.current?.click()}
            >
              <ImagePlus size={13} /> Custom thumbnail
            </button>
            <input
              ref={thumbInputRef}
              type="file"
              hidden
              aria-label="Upload custom video thumbnail"
              accept="image/jpeg,image/png,image/webp"
              onChange={event => {
                void handleCustomThumbnail(event.target.files?.[0]);
                event.currentTarget.value = '';
              }}
            />
          </div>
          <div className="field">
            <label htmlFor="staged-video-caption">OPTIONAL CAPTION</label>
            <input
              id="staged-video-caption"
              maxLength={300}
              value={caption}
              onChange={event => setCaption(event.target.value)}
              placeholder="Add a caption (optional)"
            />
          </div>
        </div>
      )}

      <div className="wa-staged-media-actions">
        <button type="button" className="btn" onClick={onClose} disabled={busy}>
          Cancel
        </button>
        <button
          type="button"
          className="btn primary"
          disabled={busy || processing || (mode === 'audio' ? !audioFile : !videoFile)}
          onClick={() => void handleSubmit()}
        >
          {busy
            ? 'Saving…'
            : mode === 'audio'
              ? 'Add voice note to chat'
              : 'Add video message to chat'}
        </button>
      </div>
    </section>
  );
}
