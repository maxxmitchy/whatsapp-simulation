import React, { useMemo } from 'react';
import { Check, CheckCheck, Video } from 'lucide-react';
import { formatMediaDuration } from '../lib/videoMetadata';

export interface VideoMessageBubbleProps {
  videoUrl: string;
  thumbnailUrl?: string;
  width?: number;
  height?: number;
  duration?: number;
  caption?: string;
  sender: 'A' | 'B';
  timestamp: string;
  isRead: boolean;
  onOpenViewer: () => void;
  onMediaLoad?: () => void;
  onMediaError?: () => void;
  onThumbnailError?: () => void;
}

const VideoMessageBubble = React.memo(function VideoMessageBubble({
  videoUrl,
  thumbnailUrl,
  width,
  height,
  duration,
  caption,
  sender,
  timestamp,
  isRead,
  onOpenViewer,
  onMediaLoad,
  onMediaError,
  onThumbnailError,
}: VideoMessageBubbleProps) {
  const mine = sender === 'A';
  const cleanCaption = caption?.trim() && caption.trim().toLowerCase() !== 'video' ? caption.trim() : '';
  const isRemote = /^https?:\/\//i.test(videoUrl);

  // Preserve natural aspect ratio cleanly without stretching or clipping awkwardly.
  const aspectStyle = useMemo<React.CSSProperties>(() => {
    if (width && height && width > 0 && height > 0) {
      const clampedRatio = Math.min(16 / 9, Math.max(9 / 16, width / height));
      return { aspectRatio: String(clampedRatio) };
    }
    return { aspectRatio: '16 / 10' };
  }, [width, height]);

  return (
    <div className={`wa-video-bubble ${mine ? 'mine' : 'theirs'}`}>
      <button
        type="button"
        className="wa-video-trigger"
        style={aspectStyle}
        aria-label={cleanCaption ? `Play video: ${cleanCaption}` : 'Play video message'}
        onClick={onOpenViewer}
      >
        {thumbnailUrl ? (
          <img
            className="wa-video-poster"
            src={thumbnailUrl}
            alt={cleanCaption || 'Video thumbnail'}
            onLoad={onMediaLoad}
            onError={onThumbnailError}
          />
        ) : (
          <video
            className="wa-video-bubble-media chat-video"
            src={videoUrl}
            muted
            playsInline
            preload="metadata"
            crossOrigin={isRemote ? 'anonymous' : undefined}
            onLoadedMetadata={onMediaLoad}
            onError={onMediaError}
          />
        )}
        <span className="wa-video-scrim" aria-hidden="true" />
        <span className="wa-video-play-circle" aria-hidden="true">
          <svg viewBox="0 0 24 24" className="wa-video-play-triangle">
            <path
              d="M8 5.25c0-1.08 1.18-1.74 2.1-1.18l10.2 6.2c.88.53.88 1.83 0 2.36l-10.2 6.2c-.92.56-2.1-.1-2.1-1.18V5.25Z"
              fill="currentColor"
            />
          </svg>
        </span>
        <span className="wa-video-overlay-bar">
          <span className="wa-video-duration-chip">
            <Video size={11} strokeWidth={2.2} aria-hidden="true" />
            <span>{formatMediaDuration(duration)}</span>
          </span>
          {!cleanCaption && (
            <span className="wa-video-overlay-meta">
              <span>{timestamp}</span>
              {mine && (
                <span className={isRead ? 'wa-video-read' : 'wa-video-sent'} aria-label={isRead ? 'Read' : 'Sent'}>
                  {isRead ? <CheckCheck size={11} strokeWidth={2.4} /> : <Check size={11} strokeWidth={2.4} />}
                </span>
              )}
            </span>
          )}
        </span>
      </button>
      {cleanCaption && (
        <div className="wa-video-caption-row">
          <span className="chat-bubble-text wa-video-caption">{cleanCaption}</span>
          <small className="wa-video-caption-meta">
            <span className="wa-bubble-time-text">{timestamp}</span>
            {mine && (
              <span className={`wa-message-status ${isRead ? 'read' : 'sent'}`} aria-label={isRead ? 'Read' : 'Sent'}>
                {isRead ? <CheckCheck size={11} strokeWidth={2.4} /> : <Check size={11} strokeWidth={2.4} />}
              </span>
            )}
          </small>
        </div>
      )}
    </div>
  );
});

export default VideoMessageBubble;
