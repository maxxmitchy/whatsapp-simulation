import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  getGmailThreadSnippet,
  type GmailAttachment,
  type GmailCategory,
  type GmailFolder,
  type GmailKeyboardKeyPress,
  type GmailMessage,
  type GmailPlaybackSnapshot,
  type GmailProject,
  type GmailSummaryCard,
  type GmailThread,
} from '../lib/gmailProject';
import {
  parseSafeEmailBody,
  sanitizeEmailImageSrc,
  type SafeInlineNode,
} from '../lib/gmailSanitizer';

export interface GmailInteractiveHandlers {
  onOpenDrawer?: () => void;
  onCloseDrawer?: () => void;
  onSelectFolder?: (folder: GmailFolder) => void;
  onSelectCategory?: (category: GmailCategory) => void;
  onOpenThread?: (threadId: string) => void;
  onBackToInbox?: () => void;
  onToggleStar?: (threadId: string) => void;
  onArchiveThread?: (threadId: string) => void;
  onDeleteThread?: (threadId: string) => void;
  onMarkUnread?: (threadId: string) => void;
  onToggleDetails?: (messageId: string) => void;
  onOpenCompose?: (mode?: 'new' | 'reply' | 'reply-all' | 'forward', threadId?: string) => void;
  onOpenSearch?: () => void;
  onSearchQueryChange?: (query: string) => void;
  onToggleSelectThread?: (threadId: string) => void;
}

interface GmailPhoneScreenProps {
  project: GmailProject;
  snapshot: GmailPlaybackSnapshot;
  interactive?: boolean;
  handlers?: GmailInteractiveHandlers;
}

function renderInlineNodes(nodes: SafeInlineNode[], keyPrefix: string) {
  return nodes.map((node, index) => {
    const key = `${keyPrefix}_${index}`;
    switch (node.type) {
      case 'bold':
        return <strong key={key}>{node.text}</strong>;
      case 'italic':
        return <em key={key}>{node.text}</em>;
      case 'underline':
        return <u key={key}>{node.text}</u>;
      case 'code':
        return <code key={key} className="gm-inline-code">{node.text}</code>;
      case 'link':
        return (
          <a
            key={key}
            href={node.href}
            target="_blank"
            rel="noopener noreferrer"
            className="gm-body-link"
            onClick={e => e.preventDefault()}
          >
            {node.label}
          </a>
        );
      case 'text':
      default:
        return <React.Fragment key={key}>{node.text}</React.Fragment>;
    }
  });
}

function SafeEmailBody({ body }: { body: string }) {
  const blocks = useMemo(() => parseSafeEmailBody(body), [body]);
  return (
    <div className="gm-msg-body">
      {blocks.map((block, index) => {
        const key = `blk_${index}`;
        switch (block.type) {
          case 'heading':
            if (block.level === 1) return <h3 key={key} className="gm-body-h1">{renderInlineNodes(block.inlines, key)}</h3>;
            if (block.level === 2) return <h4 key={key} className="gm-body-h2">{renderInlineNodes(block.inlines, key)}</h4>;
            return <h5 key={key} className="gm-body-h3">{renderInlineNodes(block.inlines, key)}</h5>;
          case 'quote':
            return <blockquote key={key} className="gm-body-quote">{renderInlineNodes(block.inlines, key)}</blockquote>;
          case 'divider':
            return <hr key={key} className="gm-body-divider" />;
          case 'list':
            return block.ordered ? (
              <ol key={key} className="gm-body-list ordered">
                {block.items.map((item, idx) => <li key={`${key}_li_${idx}`}>{renderInlineNodes(item, `${key}_${idx}`)}</li>)}
              </ol>
            ) : (
              <ul key={key} className="gm-body-list">
                {block.items.map((item, idx) => <li key={`${key}_li_${idx}`}>{renderInlineNodes(item, `${key}_${idx}`)}</li>)}
              </ul>
            );
          case 'paragraph':
          default:
            return <p key={key} className="gm-body-p">{renderInlineNodes(block.inlines, key)}</p>;
        }
      })}
    </div>
  );
}

function AvatarCircle({
  name,
  letter,
  color,
  src,
  size = 40,
  selected = false,
}: {
  name: string;
  letter?: string;
  color: string;
  src?: string;
  size?: number;
  selected?: boolean;
}) {
  const safeSrc = src ? sanitizeEmailImageSrc(src) : null;
  const initial = (letter || name || 'G').trim().slice(0, 1).toUpperCase();
  if (selected) {
    return (
      <span className="gm-avatar selected" style={{ width: size, height: size }}>
        <svg viewBox="0 0 24 24" width={Math.round(size * 0.54)} height={Math.round(size * 0.54)} fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
          <polyline points="20 6 9 17 4 12" />
        </svg>
      </span>
    );
  }
  return (
    <span
      className="gm-avatar"
      style={{
        width: size,
        height: size,
        backgroundColor: safeSrc ? '#e8eaed' : 'transparent',
      }}
    >
      {safeSrc ? (
        <img src={safeSrc} alt={name} className="gm-avatar-img" />
      ) : (
        <svg
          className="gm-avatar-svg"
          viewBox="0 0 40 40"
          width={size}
          height={size}
          aria-hidden="true"
        >
          <circle cx="20" cy="20" r="20" fill={color} />
          <text
            x="20"
            y="20"
            dy="0.35em"
            textAnchor="middle"
            fill="#ffffff"
            fontSize="17.5"
            fontWeight="600"
            fontFamily="Roboto, Inter, Arial, sans-serif"
          >
            {initial}
          </text>
        </svg>
      )}
    </span>
  );
}

function StarIcon({ filled }: { filled: boolean }) {
  return filled ? (
    <svg viewBox="0 0 24 24" width="20" height="20" fill="#fbbc04" aria-hidden="true">
      <path d="M12 17.27 18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z" />
    </svg>
  ) : (
    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="#5f6368" strokeWidth="1.7" aria-hidden="true">
      <path d="M12 17.27 18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z" />
    </svg>
  );
}

const AttachmentBadge: React.FC<{ attachment: GmailAttachment }> = ({ attachment }) => {
  const colorMap: Record<GmailAttachment['kind'], string> = {
    pdf: '#d93025',
    image: '#1a73e8',
    doc: '#1a73e8',
    sheet: '#188038',
    slide: '#f29900',
    zip: '#5f6368',
    audio: '#9334e6',
    video: '#d93025',
  };
  const labelMap: Record<GmailAttachment['kind'], string> = {
    pdf: 'PDF',
    image: 'IMG',
    doc: 'DOC',
    sheet: 'XLS',
    slide: 'PPT',
    zip: 'ZIP',
    audio: 'MP3',
    video: 'MP4',
  };
  return (
    <div className="gm-attachment-card">
      <span className="gm-attachment-kind" style={{ backgroundColor: colorMap[attachment.kind] }}>
        {labelMap[attachment.kind]}
      </span>
      <div className="gm-attachment-meta">
        <span className="gm-attachment-name">{attachment.name}</span>
        <span className="gm-attachment-size">{attachment.sizeLabel}</span>
      </div>
      <span className="gm-attachment-dl" aria-hidden="true">
        <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M12 3v12m0 0 4-4m-4 4-4-4M4 19h16" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </span>
    </div>
  );
}

function SummaryCardBlock({ card }: { card: GmailSummaryCard }) {
  return (
    <div className={`gm-summary-card kind-${card.kind}`}>
      <div className="gm-summary-card-top">
        <div>
          {card.statusBadge && <span className="gm-summary-badge">{card.statusBadge}</span>}
          <div className="gm-summary-title">{card.title}</div>
          {card.subtitle && <div className="gm-summary-subtitle">{card.subtitle}</div>}
        </div>
        {card.ctaLabel && <span className="gm-summary-cta">{card.ctaLabel}</span>}
      </div>
      {card.code && (
        <div className="gm-summary-code-row">
          <span className="gm-summary-code-label">Verification code</span>
          <strong className="gm-summary-code-val">{card.code}</strong>
        </div>
      )}
      {(card.metaLabel || card.metaValue) && (
        <div className="gm-summary-meta">
          <span>{card.metaLabel}</span>
          <strong>{card.metaValue}</strong>
        </div>
      )}
    </div>
  );
}

function EmptyInboxIllustration() {
  return (
    <div className="gm-empty-state">
      <svg viewBox="0 0 180 140" width="136" height="106" aria-hidden="true">
        <ellipse cx="90" cy="122" rx="52" ry="9" fill="#e2e6ef" />
        <polygon points="74,40 112,35 112,86 74,82" fill="#e53935" />
        <polygon points="96,42 112,35 112,86 96,84" fill="#b71c1c" />
        <line x1="92" y1="14" x2="92" y2="39" stroke="#5c7aa6" strokeWidth="2.4" />
        <polygon points="92,14 134,20 92,29" fill="#ef4444" />
        <polygon points="98,84 128,89 128,116 98,112" fill="#1e88e5" />
        <polygon points="116,91 128,89 128,116 116,114" fill="#1565c0" />
        <polygon points="56,64 96,57 96,118 56,112" fill="#fdd835" />
        <polygon points="79,62 96,57 96,118 79,115" fill="#f9a825" />
      </svg>
      <div className="gm-empty-title">You&apos;ve finished!</div>
      <div className="gm-empty-sub">Nothing in Primary</div>
    </div>
  );
}

function CompactAndroidKeyboard({
  activeKey,
  interactive = false,
}: {
  activeKey: GmailKeyboardKeyPress | null;
  interactive?: boolean;
}) {
  const [manualTap, setManualTap] = useState<GmailKeyboardKeyPress | null>(null);
  const manualTimerRef = useRef<number | null>(null);

  useEffect(() => () => {
    if (manualTimerRef.current !== null) {
      window.clearTimeout(manualTimerRef.current);
    }
  }, []);

  const effectiveKey = activeKey ?? manualTap;
  const isShifted = Boolean(effectiveKey?.shifted);

  const triggerManualTap = (keyId: string, popupLabel: string) => {
    if (!interactive) return;
    if (manualTimerRef.current !== null) window.clearTimeout(manualTimerRef.current);
    setManualTap({ keyId, popupLabel, shifted: false, seq: Date.now() });
    manualTimerRef.current = window.setTimeout(() => {
      setManualTap(null);
      manualTimerRef.current = null;
    }, 180);
  };

  const rows = [
    ['q', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p'],
    ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l'],
    ['⇧', 'z', 'x', 'c', 'v', 'b', 'n', 'm', '⌫'],
  ];

  const renderKey = (
    keyId: string,
    displayLabel: string,
    extraClass = '',
    edgeAlign: 'center' | 'left' | 'right' = 'center',
    popupDefault = '',
  ) => {
    const isPressed = effectiveKey?.keyId === keyId;
    const isShiftActive = keyId === 'shift' && isShifted;
    const popupText = isPressed ? effectiveKey?.popupLabel : '';
    return (
      <span
        key={keyId}
        className={`gm-kb-key ${extraClass} ${isPressed ? 'is-pressed' : ''} ${isShiftActive ? 'is-shifted' : ''}`.trim()}
        data-key-id={keyId}
        data-pressed={isPressed ? 'true' : undefined}
        onClick={() => triggerManualTap(keyId, popupDefault)}
      >
        <span className="gm-kb-key-label">{displayLabel}</span>
        {isPressed && (
          <span className="gm-kb-touch-indicator" aria-hidden="true">
            <span className="gm-kb-touch-dot" />
          </span>
        )}
        {isPressed && popupText && (
          <span className={`gm-kb-popup align-${edgeAlign}`} aria-hidden="true">
            {popupText}
          </span>
        )}
      </span>
    );
  };

  return (
    <div className="gm-keyboard" aria-hidden="true">
      <div className="gm-kb-suggest">
        <span className="gm-kb-suggest-item">Thanks</span>
        <span className="sep" />
        <span className="gm-kb-suggest-item">Sounds good</span>
        <span className="sep" />
        <span className="gm-kb-suggest-item">Please</span>
      </div>
      {rows.map((row, idx) => (
        <div key={idx} className={`gm-kb-row row-${idx}`}>
          {row.map(key => {
            if (key === '⇧') {
              return renderKey('shift', '⇧', 'special', 'left', '');
            }
            if (key === '⌫') {
              return renderKey('backspace', '⌫', 'special', 'right', '');
            }
            const label = isShifted ? key.toUpperCase() : key;
            const align = key === 'q' ? 'left' : key === 'p' ? 'right' : 'center';
            return renderKey(key, label, '', align, label);
          })}
        </div>
      ))}
      <div className="gm-kb-row row-bottom">
        {renderKey('symbols', '?123', 'special wide', 'left', '')}
        {renderKey(',', ',', '', 'center', ',')}
        {renderKey('space', 'English', 'space', 'center', '')}
        {renderKey('.', '.', '', 'center', '.')}
        {renderKey('enter', '↵', 'action', 'right', '')}
      </div>
    </div>
  );
}

function folderLabel(folder: GmailFolder, category: GmailCategory): string {
  if (folder === 'inbox') {
    if (category === 'primary') return 'Primary';
    if (category === 'promotions') return 'Promotions';
    if (category === 'social') return 'Social';
    return 'Updates';
  }
  const map: Record<GmailFolder, string> = {
    inbox: 'Inbox',
    'all-inboxes': 'All inboxes',
    starred: 'Starred',
    snoozed: 'Snoozed',
    important: 'Important',
    purchases: 'Purchases',
    sent: 'Sent',
    scheduled: 'Scheduled',
    outbox: 'Outbox',
    drafts: 'Drafts',
    'all-mail': 'All mail',
    spam: 'Spam',
    bin: 'Bin',
  };
  return map[folder] ?? 'Inbox';
}

function filterThreadsForView(
  threads: GmailThread[],
  folder: GmailFolder,
  category: GmailCategory,
): GmailThread[] {
  const visible = threads.filter(t => !t.startsHiddenUntilArrival);
  switch (folder) {
    case 'inbox':
      return visible.filter(t => t.folder === 'inbox' && t.category === category);
    case 'all-inboxes':
      return visible.filter(t => t.folder === 'inbox');
    case 'starred':
      return visible.filter(t => t.starred && t.folder !== 'bin' && t.folder !== 'spam');
    case 'important':
      return visible.filter(t => t.important && t.folder !== 'bin' && t.folder !== 'spam');
    case 'purchases':
      return visible.filter(t => (t.summaryCard?.kind === 'order' || t.summaryCard?.kind === 'receipt' || t.labels.includes('Receipts')) && t.folder !== 'bin');
    case 'all-mail':
      return visible.filter(t => t.folder !== 'bin' && t.folder !== 'spam');
    default:
      return visible.filter(t => t.folder === folder);
  }
}

export const GmailPhoneScreen: React.FC<GmailPhoneScreenProps> = ({
  project,
  snapshot,
  interactive = false,
  handlers,
}) => {
  const threadScrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = threadScrollRef.current;
    if (!el || snapshot.screen !== 'thread') return;
    const maxScroll = Math.max(0, el.scrollHeight - el.clientHeight);
    el.scrollTop = Math.round((snapshot.threadScrollPercent / 100) * maxScroll);
  }, [snapshot.screen, snapshot.threadScrollPercent, snapshot.activeThreadId]);

  const activeThread = useMemo(
    () => snapshot.threads.find(t => t.id === snapshot.activeThreadId) ?? null,
    [snapshot.threads, snapshot.activeThreadId],
  );

  const visibleInboxThreads = useMemo(
    () => filterThreadsForView(snapshot.threads, snapshot.activeFolder, snapshot.activeCategory),
    [snapshot.threads, snapshot.activeFolder, snapshot.activeCategory],
  );

  const searchMatches = useMemo(() => {
    const q = snapshot.searchQuery.trim().toLowerCase();
    const visible = snapshot.threads.filter(t => !t.startsHiddenUntilArrival && t.folder !== 'bin');
    if (!q) return [];
    return visible.filter(t => {
      const subjectMatch = t.subject.toLowerCase().includes(q);
      const snippetMatch = getGmailThreadSnippet(t).toLowerCase().includes(q);
      const senderMatch = t.messages.some(
        m => m.senderName.toLowerCase().includes(q) || m.senderEmail.toLowerCase().includes(q),
      );
      const labelMatch = t.labels.some(l => l.toLowerCase().includes(q));
      return subjectMatch || snippetMatch || senderMatch || labelMatch;
    });
  }, [snapshot.threads, snapshot.searchQuery]);

  const unreadBadgeLabel = project.config.showUnreadBadgeNumber.trim()
    || (snapshot.unreadCount > 99 ? '99+' : snapshot.unreadCount > 0 ? String(snapshot.unreadCount) : '');

  const showBottomNav = snapshot.screen !== 'compose' && !snapshot.showKeyboard;

  const renderMessageItem = (msg: GmailMessage, thread: GmailThread, isLast: boolean) => {
    const isDetailsExpanded = snapshot.expandedDetailsMessageId === msg.id;
    const safeInlineImage = msg.inlineImageSrc ? sanitizeEmailImageSrc(msg.inlineImageSrc) : null;
    return (
      <article key={msg.id} className={`gm-thread-message ${isLast ? 'latest' : ''}`}>
        <div className="gm-msg-header">
          <AvatarCircle
            name={msg.senderName}
            letter={msg.senderAvatarText}
            color={msg.senderAvatarColor}
            src={msg.senderAvatarSrc}
            size={36}
          />
          <div className="gm-msg-sender-col">
            <div className="gm-msg-sender-line">
              <span className="gm-msg-sender-name">{msg.senderName}</span>
              <span className="gm-msg-time">{msg.timestampLabel}</span>
            </div>
            <button
              type="button"
              className="gm-msg-to-btn"
              onClick={() => interactive && handlers?.onToggleDetails?.(msg.id)}
            >
              <span>to {msg.isFromMe ? msg.to[0]?.split('@')[0] || 'recipient' : 'me'}</span>
              <svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor" aria-hidden="true">
                <path d={isDetailsExpanded ? 'M7 14l5-5 5 5z' : 'M7 10l5 5 5-5z'} />
              </svg>
            </button>
          </div>
          <div className="gm-msg-actions">
            {msg.showUnsubscribe && <span className="gm-unsub-link">Unsubscribe</span>}
            <button
              type="button"
              className="gm-icon-btn sm"
              aria-label="Reply"
              onClick={() => interactive && handlers?.onOpenCompose?.('reply', thread.id)}
            >
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.9">
                <path d="M9 14 4 9l5-5" strokeLinecap="round" strokeLinejoin="round" />
                <path d="M20 20v-7a4 4 0 0 0-4-4H4" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
            <button type="button" className="gm-icon-btn sm" aria-label="More options">
              <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor">
                <circle cx="12" cy="5" r="1.6" />
                <circle cx="12" cy="12" r="1.6" />
                <circle cx="12" cy="19" r="1.6" />
              </svg>
            </button>
          </div>
        </div>

        {isDetailsExpanded && (
          <div className="gm-msg-details-card">
            <div><span className="lbl">From</span><span>{msg.senderName} &lt;{msg.senderEmail}&gt;</span></div>
            <div><span className="lbl">To</span><span>{msg.to.join(', ')}</span></div>
            {msg.cc.length > 0 && <div><span className="lbl">Cc</span><span>{msg.cc.join(', ')}</span></div>}
            <div><span className="lbl">Date</span><span>{msg.fullDateLabel || msg.timestampLabel}</span></div>
            {msg.verifiedDomain && (
              <div className="gm-security-row">
                <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="#188038" strokeWidth="2">
                  <rect x="4" y="11" width="16" height="10" rx="2" />
                  <path d="M8 11V7a4 4 0 0 1 8 0v4" />
                </svg>
                <span>Standard encryption (TLS) · Signed by {msg.verifiedDomain}</span>
              </div>
            )}
          </div>
        )}

        <SafeEmailBody body={msg.body} />

        {safeInlineImage && (
          <div className="gm-inline-image-wrap">
            <img src={safeInlineImage} alt={msg.inlineImageAlt || 'Email attachment image'} className="gm-inline-image" />
          </div>
        )}

        {msg.attachments.length > 0 && (
          <div className="gm-attachments-grid">
            {msg.attachments.map(att => <AttachmentBadge key={att.id} attachment={att} />)}
          </div>
        )}
      </article>
    );
  };

  return (
    <div className="gmail-phone" data-screen={snapshot.screen} data-drawer={snapshot.drawerOpen ? 'open' : 'closed'}>
      {/* Flagship Android Status Bar */}
      <div className="gm-status-bar">
        <div className="gm-status-left">
          <span className="gm-status-time">{project.config.statusTime}</span>
          <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="2" opacity="0.72" aria-hidden="true">
            <rect x="3" y="5" width="18" height="14" rx="2" />
            <path d="m3 7 9 6 9-6" />
          </svg>
        </div>
        <div className="gm-status-right">
          <svg viewBox="0 0 24 24" width="13" height="13" fill="currentColor" opacity="0.82" aria-hidden="true">
            <path d="M12 18.5a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3Zm-4.8-2.9a7 7 0 0 1 9.6 0l1.4-1.4a9 9 0 0 0-12.4 0l1.4 1.4Zm-3-3a11.3 11.3 0 0 1 15.6 0l1.4-1.4a13.3 13.3 0 0 0-18.4 0l1.4 1.4Z" />
          </svg>
          <svg viewBox="0 0 18 14" width="13" height="11" fill="currentColor" opacity="0.82" aria-hidden="true">
            <rect x="1" y="9" width="2.4" height="4" rx="0.8" />
            <rect x="5" y="6.5" width="2.4" height="6.5" rx="0.8" />
            <rect x="9" y="4" width="2.4" height="9" rx="0.8" />
            <rect x="13" y="1.5" width="2.4" height="11.5" rx="0.8" />
          </svg>
          <span className="gm-battery-pill">{project.config.batteryPercent}</span>
        </div>
      </div>

      {/* Incoming Email Heads-up Notification Banner */}
      {snapshot.notificationBanner && (
        <div className="gm-notif-banner" role="status" aria-label="Incoming Gmail notification">
          <div className="gm-notif-icon">
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" aria-hidden="true">
              <path d="M4 6.5V18h3V11l5 3.8L17 11v7h3V6.5L12 12.5 4 6.5Z" fill="#ea4335" />
            </svg>
          </div>
          <div className="gm-notif-copy">
            <div className="gm-notif-top">
              <strong>Gmail</strong>
              <span>· {snapshot.notificationBanner.timeLabel}</span>
            </div>
            <div className="gm-notif-sender">{snapshot.notificationBanner.senderName}</div>
            <div className="gm-notif-subj">{snapshot.notificationBanner.subject}</div>
          </div>
        </div>
      )}

      {/* Main App Viewport */}
      <div className="gm-body-viewport">
        {/* ================= INBOX VIEW ================= */}
        {snapshot.screen === 'inbox' && (
          <div className="gm-inbox-screen">
            {snapshot.selectedThreadIds.length > 0 ? (
              <div className="gm-multiselect-bar">
                <div className="gm-multi-left">
                  <button type="button" className="gm-icon-btn" aria-label="Clear selection" onClick={() => interactive && handlers?.onBackToInbox?.()}>
                    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M19 12H5m0 0 6 6m-6-6 6-6" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </button>
                  <strong>{snapshot.selectedThreadIds.length}</strong>
                </div>
                <div className="gm-multi-actions">
                  <button type="button" className="gm-icon-btn" aria-label="Archive selected">
                    <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="1.9">
                      <rect x="3" y="4" width="18" height="4" rx="1" />
                      <path d="M5 8v11a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8m-9 4h4" />
                    </svg>
                  </button>
                  <button type="button" className="gm-icon-btn" aria-label="Delete selected">
                    <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="1.9">
                      <path d="M3 6h18m-2 0v13a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2" />
                    </svg>
                  </button>
                  <button type="button" className="gm-icon-btn" aria-label="Mark unread">
                    <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="1.9">
                      <rect x="3" y="5" width="18" height="14" rx="2" />
                      <path d="m3 7 9 6 9-6" />
                    </svg>
                  </button>
                </div>
              </div>
            ) : (
              <div className="gm-search-header">
                <button
                  type="button"
                  className="gm-hamburger-btn"
                  aria-label="Open navigation drawer"
                  onClick={() => interactive && handlers?.onOpenDrawer?.()}
                >
                  <svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M4 7h16M4 12h16M4 17h16" strokeLinecap="round" />
                  </svg>
                </button>
                <button
                  type="button"
                  className="gm-search-pill"
                  aria-label="Search in emails"
                  onClick={() => interactive && handlers?.onOpenSearch?.()}
                >
                  <span>{project.config.searchBarStyle === 'ask-gmail' ? 'Ask Gmail' : 'Search in emails'}</span>
                </button>
                <div className="gm-header-avatar">
                  <AvatarCircle
                    name={project.account.displayName}
                    letter={project.account.avatarLetter}
                    color={project.account.avatarColor}
                    src={project.account.avatarSrc}
                    size={32}
                  />
                </div>
              </div>
            )}

            <div className="gm-inbox-scroll">
              <div className="gm-folder-heading">{folderLabel(snapshot.activeFolder, snapshot.activeCategory)}</div>

              {snapshot.activeFolder === 'inbox' && snapshot.activeCategory === 'primary' && project.config.showCategorySummaryBanner && (
                <button
                  type="button"
                  className="gm-category-banner"
                  onClick={() => interactive && handlers?.onSelectCategory?.('updates')}
                >
                  <span className="gm-cat-icon">
                    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="#e37400" strokeWidth="2">
                      <circle cx="12" cy="12" r="9" />
                      <path d="M12 8h.01M12 12v4" strokeLinecap="round" />
                    </svg>
                  </span>
                  <div className="gm-cat-text">
                    <strong>{project.config.categorySummaryLabel}</strong>
                    <small>Workspace Billing, Delivery tracking</small>
                  </div>
                  <span className="gm-cat-pill">{project.config.categorySummaryCount}</span>
                </button>
              )}

              {visibleInboxThreads.length === 0 ? (
                <EmptyInboxIllustration />
              ) : (
                <div className="gm-thread-list">
                  {visibleInboxThreads.map(thread => {
                    const latest = thread.messages[thread.messages.length - 1];
                    const sender = thread.messages[0];
                    const isSelected = snapshot.selectedThreadIds.includes(thread.id);
                    const snippet = getGmailThreadSnippet(thread);
                    const firstAttachment = latest?.attachments[0];
                    return (
                      <div
                        key={thread.id}
                        className={`gm-thread-row ${thread.unread ? 'unread' : ''} ${isSelected ? 'selected' : ''}`}
                      >
                        <button
                          type="button"
                          className="gm-thread-avatar-btn"
                          aria-label={`Select ${sender?.senderName || 'thread'}`}
                          onClick={() => interactive && handlers?.onToggleSelectThread?.(thread.id)}
                        >
                          <AvatarCircle
                            name={sender?.senderName ?? 'G'}
                            letter={sender?.senderAvatarText}
                            color={sender?.senderAvatarColor ?? '#1a73e8'}
                            src={sender?.senderAvatarSrc}
                            size={40}
                            selected={isSelected}
                          />
                        </button>
                        <button
                          type="button"
                          className="gm-thread-main-btn"
                          onClick={() => interactive && handlers?.onOpenThread?.(thread.id)}
                        >
                          <div className="gm-row-top">
                            <span className="gm-row-sender">
                              {thread.hasDraft ? <span className="gm-draft-tag">Draft</span> : null}
                              <span className="gm-row-sender-name">{sender?.senderName ?? 'Sender'}</span>
                              {thread.messages.length > 1 && <span className="gm-thread-count">{thread.messages.length}</span>}
                            </span>
                            <span className="gm-row-date">
                              {latest?.timestampLabel ?? 'Now'}
                              {thread.unread && <span className="gm-unread-dot" aria-hidden="true" />}
                            </span>
                          </div>
                          <div className="gm-row-subject">{thread.subject}</div>
                          <div className="gm-row-snippet">{snippet}</div>
                          {(thread.quickActionChip || firstAttachment) && (
                            <div className="gm-row-chips">
                              {thread.quickActionChip && (
                                <span className="gm-quick-chip">{thread.quickActionChip}</span>
                              )}
                              {thread.quickActionNote && (
                                <span className="gm-quick-note">{thread.quickActionNote}</span>
                              )}
                              {!thread.quickActionChip && firstAttachment && (
                                <span className="gm-attach-mini-chip">
                                  <span className="dot" />
                                  {firstAttachment.name}
                                </span>
                              )}
                            </div>
                          )}
                        </button>
                        <button
                          type="button"
                          className="gm-star-btn"
                          aria-label={thread.starred ? 'Remove star' : 'Add star'}
                          onClick={() => interactive && handlers?.onToggleStar?.(thread.id)}
                        >
                          <StarIcon filled={thread.starred} />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Material 3 Compose Floating Action Button */}
            <button
              type="button"
              className="gm-compose-fab"
              onClick={() => interactive && handlers?.onOpenCompose?.('new')}
            >
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.1">
                <path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5Z" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              <span>Compose</span>
            </button>
          </div>
        )}

        {/* ================= THREAD / READER VIEW ================= */}
        {snapshot.screen === 'thread' && activeThread && (
          <div className="gm-thread-screen">
            <div className="gm-top-toolbar">
              <button type="button" className="gm-icon-btn" aria-label="Back to inbox" onClick={() => interactive && handlers?.onBackToInbox?.()}>
                <svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M19 12H5m0 0 6 6m-6-6 6-6" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </button>
              <div className="gm-toolbar-right">
                <button type="button" className="gm-icon-btn" aria-label="Archive" onClick={() => interactive && handlers?.onArchiveThread?.(activeThread.id)}>
                  <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="1.9">
                    <rect x="3" y="4" width="18" height="4" rx="1" />
                    <path d="M5 8v11a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8m-9 4h4" />
                  </svg>
                </button>
                <button type="button" className="gm-icon-btn" aria-label="Delete" onClick={() => interactive && handlers?.onDeleteThread?.(activeThread.id)}>
                  <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="1.9">
                    <path d="M3 6h18m-2 0v13a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2" />
                  </svg>
                </button>
                <button type="button" className="gm-icon-btn" aria-label="Mark unread" onClick={() => interactive && handlers?.onMarkUnread?.(activeThread.id)}>
                  <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="1.9">
                    <rect x="3" y="5" width="18" height="14" rx="2" />
                    <path d="m3 7 9 6 9-6" />
                  </svg>
                </button>
                <button type="button" className="gm-icon-btn" aria-label="More">
                  <svg viewBox="0 0 24 24" width="19" height="19" fill="currentColor">
                    <circle cx="12" cy="5" r="1.6" />
                    <circle cx="12" cy="12" r="1.6" />
                    <circle cx="12" cy="19" r="1.6" />
                  </svg>
                </button>
              </div>
            </div>

            <div className="gm-thread-scroll" ref={threadScrollRef}>
              <div className="gm-thread-subject-row">
                <h2 className="gm-thread-subject">{activeThread.subject}</h2>
                <button
                  type="button"
                  className="gm-star-btn"
                  aria-label="Toggle star"
                  onClick={() => interactive && handlers?.onToggleStar?.(activeThread.id)}
                >
                  <StarIcon filled={activeThread.starred} />
                </button>
              </div>
              <div className="gm-thread-labels">
                <span className="gm-label-chip">Inbox</span>
                {activeThread.labels.map(label => (
                  <span key={label} className="gm-label-chip custom">{label}</span>
                ))}
              </div>

              {activeThread.summaryCard && <SummaryCardBlock card={activeThread.summaryCard} />}

              <div className="gm-messages-stack">
                {activeThread.messages.map((msg, index) =>
                  renderMessageItem(msg, activeThread, index === activeThread.messages.length - 1),
                )}
              </div>
            </div>

            <div className="gm-reply-bar">
              <button
                type="button"
                className="gm-reply-pill primary"
                onClick={() => interactive && handlers?.onOpenCompose?.('reply', activeThread.id)}
              >
                <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M9 14 4 9l5-5" strokeLinecap="round" strokeLinejoin="round" />
                  <path d="M20 20v-7a4 4 0 0 0-4-4H4" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
                <span>Reply</span>
              </button>
              {(activeThread.messages.some(m => m.cc.length > 0 || m.to.length > 1)) && (
                <button
                  type="button"
                  className="gm-reply-pill"
                  onClick={() => interactive && handlers?.onOpenCompose?.('reply-all', activeThread.id)}
                >
                  <span>Reply all</span>
                </button>
              )}
              <button
                type="button"
                className="gm-reply-pill"
                onClick={() => interactive && handlers?.onOpenCompose?.('forward', activeThread.id)}
              >
                <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="m15 14 5-5-5-5" strokeLinecap="round" strokeLinejoin="round" />
                  <path d="M4 20v-7a4 4 0 0 1 4-4h12" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
                <span>Forward</span>
              </button>
            </div>
          </div>
        )}

        {/* ================= COMPOSE VIEW ================= */}
        {snapshot.screen === 'compose' && snapshot.compose && (
          <div className="gm-compose-screen">
            <div className="gm-top-toolbar">
              <button type="button" className="gm-icon-btn" aria-label="Close compose" onClick={() => interactive && handlers?.onBackToInbox?.()}>
                <svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M19 12H5m0 0 6 6m-6-6 6-6" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </button>
              <div className="gm-toolbar-right">
                <button type="button" className="gm-icon-btn" aria-label="Help me write">
                  <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="1.8">
                    <path d="M12 3l1.5 3.5L17 8l-3.5 1.5L12 13l-1.5-3.5L7 8l3.5-1.5L12 3Z" />
                    <path d="M5 17l6-6 3 3-6 6H5v-3Z" strokeLinejoin="round" />
                  </svg>
                </button>
                <button type="button" className="gm-icon-btn" aria-label="Attach file">
                  <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="1.9">
                    <path d="m21.44 11.05-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48" strokeLinecap="round" />
                  </svg>
                </button>
                <button type="button" className="gm-icon-btn send" aria-label="Send email">
                  <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="m22 2-7 20-4-9-9-4 20-7Z" strokeLinejoin="round" />
                    <path d="M22 2 11 13" strokeLinecap="round" />
                  </svg>
                </button>
                <button type="button" className="gm-icon-btn" aria-label="More options">
                  <svg viewBox="0 0 24 24" width="19" height="19" fill="currentColor">
                    <circle cx="12" cy="5" r="1.6" />
                    <circle cx="12" cy="12" r="1.6" />
                    <circle cx="12" cy="19" r="1.6" />
                  </svg>
                </button>
              </div>
            </div>

            {snapshot.compose.showAttachMenu && (
              <div className="gm-floating-menu">
                <div className="gm-menu-item">
                  <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.9"><rect x="3" y="4" width="18" height="16" rx="2" /><circle cx="8.5" cy="9.5" r="1.5" /><path d="m21 16-5-5-6 6-2.5-2.5L3 19" /></svg>
                  <span>Photos</span>
                </div>
                <div className="gm-menu-item">
                  <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.9"><path d="M4 7h3l2-2h6l2 2h3a1 1 0 0 1 1 1v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a1 1 0 0 1 1-1Z" /><circle cx="12" cy="13" r="3.2" /></svg>
                  <span>Camera</span>
                </div>
                <div className="gm-menu-item active">
                  <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.9"><path d="M6 3h8l4 4v14H6V3Z" /><path d="M14 3v5h4" /></svg>
                  <span>Files</span>
                </div>
                <div className="gm-menu-item">
                  <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.9"><path d="M8.5 4h7l6 10.5L18 20H6l-3.5-5.5L8.5 4Z" strokeLinejoin="round" /></svg>
                  <span>Drive</span>
                </div>
              </div>
            )}

            <div className="gm-compose-fields">
              <div className="gm-compose-row">
                <span className="gm-field-label">From</span>
                <span className="gm-field-value">{snapshot.compose.from}</span>
                <span className="gm-field-chevron" aria-hidden="true">
                  <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="m6 9 6 6 6-6" />
                  </svg>
                </span>
              </div>
              <div className="gm-compose-row">
                <span className="gm-field-label">To</span>
                <span className="gm-field-value">
                  {snapshot.compose.to}
                  {snapshot.compose.activeField === 'to' && <span className="gm-caret" />}
                </span>
                <span className="gm-field-chevron" aria-hidden="true">
                  <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="m6 9 6 6 6-6" />
                  </svg>
                </span>
              </div>
              {snapshot.compose.showCcBcc && (
                <>
                  <div className="gm-compose-row">
                    <span className="gm-field-label">Cc</span>
                    <span className="gm-field-value">{snapshot.compose.cc}</span>
                  </div>
                  {snapshot.compose.bcc && (
                    <div className="gm-compose-row">
                      <span className="gm-field-label">Bcc</span>
                      <span className="gm-field-value">{snapshot.compose.bcc}</span>
                    </div>
                  )}
                </>
              )}
              <div className="gm-compose-row">
                <span className="gm-field-value subject">
                  {snapshot.compose.subject || <span className="gm-placeholder">Subject</span>}
                  {snapshot.compose.activeField === 'subject' && <span className="gm-caret" />}
                </span>
              </div>
              <div className="gm-compose-body-area">
                {snapshot.compose.body ? (
                  <div className="gm-compose-typed">
                    {snapshot.compose.body}
                    {snapshot.compose.activeField === 'body' && snapshot.compose.sendingState === 'idle' && (
                      <span className="gm-caret" />
                    )}
                  </div>
                ) : (
                  <div className="gm-compose-placeholder">
                    <span className="gm-caret" />
                    <span>Compose email</span>
                  </div>
                )}

                {snapshot.compose.attachments.length > 0 && (
                  <div className="gm-attachments-grid compact">
                    {snapshot.compose.attachments.map(att => <AttachmentBadge key={att.id} attachment={att} />)}
                  </div>
                )}

                {snapshot.compose.quotedPreview && (
                  <div className="gm-quoted-preview">
                    <span className="gm-quoted-dots">•••</span>
                    <small>{snapshot.compose.quotedPreview}</small>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* ================= SEARCH VIEW ================= */}
        {snapshot.screen === 'search' && (
          <div className="gm-search-screen">
            <div className="gm-search-top">
              <button type="button" className="gm-icon-btn" aria-label="Back" onClick={() => interactive && handlers?.onBackToInbox?.()}>
                <svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M19 12H5m0 0 6 6m-6-6 6-6" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </button>
              <div className="gm-search-input-box">
                {interactive ? (
                  <input
                    type="text"
                    className="gm-search-native-input"
                    value={snapshot.searchQuery}
                    placeholder="Ask Gmail"
                    aria-label="Search emails"
                    onChange={e => handlers?.onSearchQueryChange?.(e.target.value)}
                  />
                ) : (
                  <span className={snapshot.searchQuery ? 'gm-search-typed' : 'gm-search-placeholder'}>
                    {snapshot.searchQuery || 'Ask Gmail'}
                    {snapshot.showKeyboard && <span className="gm-caret" />}
                  </span>
                )}
              </div>
              <span className="gm-icon-btn" aria-hidden="true">
                <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="2">
                  <rect x="9" y="2" width="6" height="12" rx="3" />
                  <path d="M5 10a7 7 0 0 0 14 0M12 17v5" strokeLinecap="round" />
                </svg>
              </span>
            </div>

            <div className="gm-filter-chips">
              <span className={`gm-chip ${snapshot.searchFilterSheet === 'labels' ? 'active' : ''}`}>Labels ▾</span>
              <span className={`gm-chip ${snapshot.searchFilterSheet === 'from' ? 'active' : ''}`}>From ▾</span>
              <span className={`gm-chip ${snapshot.searchFilterSheet === 'to' ? 'active' : ''}`}>To ▾</span>
              <span className={`gm-chip ${snapshot.searchFilterSheet === 'attachment' ? 'active' : ''}`}>Attachment ▾</span>
            </div>

            <div className="gm-search-body">
              {snapshot.searchQuery.trim() ? (
                <>
                  <div className="gm-search-section-label">
                    Top results ({searchMatches.length})
                  </div>
                  {searchMatches.length === 0 ? (
                    <div className="gm-search-empty">No emails matched &ldquo;{snapshot.searchQuery}&rdquo;</div>
                  ) : (
                    searchMatches.map(thread => {
                      const sender = thread.messages[0];
                      const latest = thread.messages[thread.messages.length - 1];
                      return (
                        <button
                          key={thread.id}
                          type="button"
                          className="gm-search-result-row"
                          onClick={() => interactive && handlers?.onOpenThread?.(thread.id)}
                        >
                          <AvatarCircle
                            name={sender?.senderName ?? 'G'}
                            letter={sender?.senderAvatarText}
                            color={sender?.senderAvatarColor ?? '#1a73e8'}
                            src={sender?.senderAvatarSrc}
                            size={36}
                          />
                          <div className="gm-search-result-text">
                            <div className="gm-row-top">
                              <span className="gm-row-sender">
                                <span className="gm-row-sender-name">{sender?.senderName}</span>
                              </span>
                              <span className="gm-row-date">{latest?.timestampLabel}</span>
                            </div>
                            <div className="gm-row-subject">{thread.subject}</div>
                            <div className="gm-row-snippet">{getGmailThreadSnippet(thread)}</div>
                          </div>
                        </button>
                      );
                    })
                  )}
                </>
              ) : (
                <>
                  <div className="gm-search-section-label">Recent email searches</div>
                  <div className="gm-recent-list">
                    {project.config.recentSearches.map(term => (
                      <button
                        key={term}
                        type="button"
                        className="gm-recent-item"
                        onClick={() => interactive && handlers?.onSearchQueryChange?.(term)}
                      >
                        <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="#5f6368" strokeWidth="1.9">
                          <circle cx="12" cy="12" r="8" />
                          <path d="M12 8v4l2.5 1.5" strokeLinecap="round" />
                        </svg>
                        <span>{term}</span>
                      </button>
                    ))}
                  </div>
                </>
              )}
            </div>

            {snapshot.searchFilterSheet !== 'none' && (
              <div className="gm-filter-sheet">
                <div className="gm-filter-sheet-head">
                  <strong>
                    {snapshot.searchFilterSheet === 'labels' ? 'Labels'
                      : snapshot.searchFilterSheet === 'attachment' ? 'Attachment'
                        : 'From'}
                  </strong>
                  <span>×</span>
                </div>
                {(snapshot.searchFilterSheet === 'attachment'
                  ? ['Has any attachment', 'PDFs', 'Images', 'Documents', 'Spreadsheets']
                  : ['Starred', 'Important', 'Sent', 'Drafts', ...project.config.customLabels]
                ).map(item => (
                  <div key={item} className="gm-filter-option">
                    <span>{item}</span>
                    <span className="gm-checkbox" />
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ================= NAVIGATION DRAWER OVERLAY ================= */}
        {snapshot.drawerOpen && (
          <div className="gm-drawer-backdrop" onClick={() => interactive && handlers?.onCloseDrawer?.()}>
            <aside className="gm-drawer" onClick={e => e.stopPropagation()} aria-label="Gmail folders">
              <div className="gm-drawer-brand">Gmail</div>
              <div className="gm-drawer-divider" />
              <div className="gm-drawer-scroll">
                <button
                  type="button"
                  className={`gm-drawer-item ${snapshot.activeFolder === 'all-inboxes' ? 'active' : ''}`}
                  onClick={() => interactive && handlers?.onSelectFolder?.('all-inboxes')}
                >
                  <span className="ico" aria-hidden="true">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9"><rect x="3" y="4" width="18" height="16" rx="2" /><path d="M3 13h5l2 3h4l2-3h5" /></svg>
                  </span>
                  <span>All inboxes</span>
                </button>
                <div className="gm-drawer-divider" />
                {(['primary', 'promotions', 'social', 'updates'] as GmailCategory[]).map(cat => (
                  <button
                    key={cat}
                    type="button"
                    className={`gm-drawer-item ${snapshot.activeFolder === 'inbox' && snapshot.activeCategory === cat ? 'active' : ''}`}
                    onClick={() => interactive && handlers?.onSelectCategory?.(cat)}
                  >
                    <span className="ico" aria-hidden="true">
                      {cat === 'primary' && <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9"><rect x="3" y="4" width="18" height="16" rx="2" /><path d="M3 14h5l2 2h4l2-2h5" /></svg>}
                      {cat === 'promotions' && <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9"><path d="M20.6 13.4 12.6 21.4a2 2 0 0 1-2.8 0L2 13.6V4h9.6l9 9.4Z" /><circle cx="7.5" cy="8.5" r="1.3" fill="currentColor" stroke="none" /></svg>}
                      {cat === 'social' && <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9"><circle cx="9" cy="8" r="3" /><path d="M3 19a6 6 0 0 1 12 0" /><circle cx="16.5" cy="9" r="2.3" /><path d="M16 14.5a4.5 4.5 0 0 1 5 4.5" /></svg>}
                      {cat === 'updates' && <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9"><circle cx="12" cy="12" r="9" /><path d="M12 11v5M12 8h.01" strokeLinecap="round" /></svg>}
                    </span>
                    <span>{cat[0].toUpperCase() + cat.slice(1)}</span>
                  </button>
                ))}
                <div className="gm-drawer-section">All labels</div>
                {([
                  ['starred', 'Starred'],
                  ['snoozed', 'Snoozed'],
                  ['important', 'Important'],
                  ['purchases', 'Purchases'],
                  ['sent', 'Sent'],
                  ['drafts', 'Drafts'],
                  ['all-mail', 'All mail'],
                  ['spam', 'Spam'],
                  ['bin', 'Bin'],
                ] as Array<[GmailFolder, string]>).map(([folderId, label]) => (
                  <button
                    key={folderId}
                    type="button"
                    className={`gm-drawer-item ${snapshot.activeFolder === folderId ? 'active' : ''}`}
                    onClick={() => interactive && handlers?.onSelectFolder?.(folderId)}
                  >
                    <span className="ico" aria-hidden="true">
                      {folderId === 'starred' && <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9"><path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2L12 17.3 6.4 20.2l1.1-6.2L3 9.6l6.2-.9L12 3Z" /></svg>}
                      {folderId === 'snoozed' && <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9"><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3.5 2" strokeLinecap="round" /></svg>}
                      {folderId === 'important' && <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9"><path d="M4 6h11l5 6-5 6H4l4-6-4-6Z" /></svg>}
                      {folderId === 'purchases' && <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9"><path d="M6 8h12l1 12H5L6 8Z" /><path d="M9 8V6a3 3 0 0 1 6 0v2" /></svg>}
                      {folderId === 'sent' && <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9"><path d="M3 11.5 21 3l-8.5 18-2.3-7.2L3 11.5Z" /></svg>}
                      {folderId === 'drafts' && <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9"><path d="M6 3h8l4 4v14H6V3Z" /><path d="M14 3v5h4" /></svg>}
                      {folderId === 'all-mail' && <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9"><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m3 7 9 6 9-6" /></svg>}
                      {folderId === 'spam' && <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9"><path d="M8.5 3h7L21 8.5v7L15.5 21h-7L3 15.5v-7L8.5 3Z" /><path d="M12 8v5M12 16h.01" strokeLinecap="round" /></svg>}
                      {folderId === 'bin' && <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9"><path d="M4 7h16M9 7V4h6v3M7 7l1 13h8l1-13" /></svg>}
                    </span>
                    <span>{label}</span>
                    {folderId === 'bin' && project.config.binCount > 0 && (
                      <span className="gm-drawer-count">{project.config.binCount}</span>
                    )}
                  </button>
                ))}
                {project.config.customLabels.length > 0 && (
                  <>
                    <div className="gm-drawer-section">Labels</div>
                    {project.config.customLabels.map(label => (
                      <div key={label} className="gm-drawer-item static">
                        <span className="ico" aria-hidden="true">
                          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9"><path d="M4 6h11l5 6-5 6H4V6Z" /></svg>
                        </span>
                        <span>{label}</span>
                      </div>
                    ))}
                  </>
                )}
              </div>
            </aside>
          </div>
        )}

        {/* Snackbar Toast */}
        {snapshot.snackbarText && (
          <div className="gm-snackbar" role="status">
            <span className="gm-snackbar-text">{snapshot.snackbarText}</span>
          </div>
        )}
      </div>

      {/* On-screen Android Keyboard during live typing */}
      {snapshot.showKeyboard && (
        <CompactAndroidKeyboard activeKey={snapshot.activeKeyboardKey} interactive={interactive} />
      )}

      {/* Material 3 Bottom Navigation Bar */}
      {showBottomNav && (
        <div className="gm-bottom-nav">
          <button
            type="button"
            className="gm-nav-tab active"
            aria-label="Mail"
            onClick={() => interactive && handlers?.onBackToInbox?.()}
          >
            <span className="gm-nav-pill">
              <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor">
                <path d="M20 4H4a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2Zm0 4-8 5-8-5V6l8 5 8-5v2Z" />
              </svg>
              {unreadBadgeLabel && <span className="gm-unread-badge">{unreadBadgeLabel}</span>}
            </span>
          </button>
          {project.config.showBottomChatTab && (
            <button type="button" className="gm-nav-tab" aria-label="Chat">
              <span className="gm-nav-pill">
                <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.9">
                  <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
                </svg>
              </span>
            </button>
          )}
          <button type="button" className="gm-nav-tab" aria-label="Meet">
            <span className="gm-nav-pill">
              <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.9">
                <rect x="3" y="6" width="13" height="12" rx="2" />
                <path d="m16 10 5-3v10l-5-3v-4Z" strokeLinejoin="round" />
              </svg>
            </span>
          </button>
        </div>
      )}

      {/* Android 3-Button Navigation Bar */}
      {project.config.showAndroidNavBar && (
        <div className="gm-android-nav" aria-hidden="true">
          <svg viewBox="0 0 20 20" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
            <path d="M5 4.5v11M10 4.5v11M15 4.5v11" />
          </svg>
          <svg viewBox="0 0 20 20" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="1.8">
            <rect x="4" y="4" width="12" height="12" rx="4" />
          </svg>
          <svg viewBox="0 0 20 20" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <path d="M12.5 4.5 7 10l5.5 5.5" />
          </svg>
        </div>
      )}
    </div>
  );
};
