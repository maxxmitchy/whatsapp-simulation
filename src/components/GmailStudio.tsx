import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { DeviceViewportFrame } from './DeviceViewportFrame';
import { ExportCompositionControls } from './ExportCompositionControls';
import { GmailPhoneScreen, type GmailInteractiveHandlers } from './GmailPhoneScreen';
import {
  DEFAULT_EXPORT_COMPOSITION,
  drawExportComposition,
  getExportCanvasDimensions,
  getExportCaptureScale,
  type CanvasRatio,
  type ExportCompositionSettings,
  type ExportImageFormat,
  type ExportResolution,
  type ExportVideoBitrateMbps,
} from '../lib/exportCanvas';
import {
  DEFAULT_GMAIL_EXPORT_PROJECT_SETTINGS,
  GMAIL_PRESETS,
  createGmailId,
  createGmailPresetProject,
  evaluateGmailTimelineAtTime,
  getGmailTimelineTotalDurationMs,
  type GmailAttachment,
  type GmailCategory,
  type GmailFolder,
  type GmailMessage,
  type GmailPlaybackSnapshot,
  type GmailPresetId,
  type GmailProject,
  type GmailSummaryCard,
  type GmailThread,
  type GmailTimelineAction,
  type GmailTimelineActionType,
} from '../lib/gmailProject';
import {
  formatAttachmentSize,
  sanitizeEmailImageSrc,
  validateGmailAttachmentMeta,
} from '../lib/gmailSanitizer';
import {
  mergeExportProjectSettings,
  type ExportProjectSettingsPatch,
} from '../lib/exportProjectDefaults';
import {
  collectExportSourceSnapshot,
  normalizeExportCloneDOM,
  resolveSceneCaptureViewport,
  waitForSceneRenderReadiness,
} from '../lib/sceneRenderContract';
import {
  deduplicateTimelineTimestamps,
  recordDeterministicTimelineToWebm,
  type DeterministicTimelineSegment,
} from '../lib/deterministicVideoRecorder';
import { convertWebmToMp4, isValidMp4Payload } from '../services/videoExport';
import type { FirebaseSession } from '../services/firebaseRest';
import './gmailStudio.css';

type GmailEditorTab = 'threads' | 'timeline' | 'style' | 'export';

interface GmailStudioProps {
  project: GmailProject;
  onChange: (updater: (current: GmailProject) => GmailProject) => void;
  session: FirebaseSession | null;
  onRequireSignIn?: (reason: string) => void;
}

const ACTION_TYPE_OPTIONS: Array<{ value: GmailTimelineActionType; label: string }> = [
  { value: 'show-inbox', label: 'Show inbox / folder' },
  { value: 'receive-email', label: 'Incoming email notification' },
  { value: 'open-thread', label: 'Open email thread' },
  { value: 'scroll-thread', label: 'Scroll email content' },
  { value: 'expand-details', label: 'Expand sender & security details' },
  { value: 'toggle-star', label: 'Star / unstar thread' },
  { value: 'archive-thread', label: 'Archive thread' },
  { value: 'delete-thread', label: 'Delete thread' },
  { value: 'mark-unread', label: 'Mark as unread' },
  { value: 'apply-label', label: 'Apply custom label' },
  { value: 'open-drawer', label: 'Open navigation drawer' },
  { value: 'switch-category', label: 'Switch inbox category' },
  { value: 'switch-folder', label: 'Switch folder (Sent, Starred, etc.)' },
  { value: 'open-compose', label: 'Open compose screen' },
  { value: 'type-compose', label: 'Type new email (animated)' },
  { value: 'add-attachment', label: 'Attach file in compose' },
  { value: 'reply-thread', label: 'Reply to thread (animated)' },
  { value: 'reply-all', label: 'Reply all (animated)' },
  { value: 'forward-thread', label: 'Forward thread (animated)' },
  { value: 'send-email', label: 'Send email + snackbar' },
  { value: 'open-search', label: 'Open Ask Gmail search' },
  { value: 'type-search', label: 'Type search query (animated)' },
  { value: 'select-bulk', label: 'Multi-select & bulk action' },
];

function formatTimecode(ms: number): string {
  const safe = Math.max(0, ms);
  const totalSeconds = safe / 1000;
  const mins = Math.floor(totalSeconds / 60);
  const secs = (totalSeconds % 60).toFixed(1).padStart(4, '0');
  return `${mins}:${secs}`;
}

function getGmailRecorderMimeType(format: 'webm' | 'mp4', includeAudio: boolean): string {
  if (typeof MediaRecorder === 'undefined') return 'video/webm';
  const webmCandidates = includeAudio
    ? ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp9', 'video/webm;codecs=vp8,opus', 'video/webm;codecs=vp8', 'video/webm']
    : ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'];
  if (format === 'mp4') {
    const mp4Candidates = includeAudio
      ? ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4;codecs=avc1.42E01E', 'video/mp4']
      : ['video/mp4;codecs=avc1.42E01E', 'video/mp4'];
    const nativeMp4 = mp4Candidates.find(type => {
      try {
        return MediaRecorder.isTypeSupported(type);
      } catch {
        return false;
      }
    });
    if (nativeMp4) return nativeMp4;
  }
  return webmCandidates.find(type => {
    try {
      return MediaRecorder.isTypeSupported(type);
    } catch {
      return false;
    }
  }) || 'video/webm';
}

function getGmailActionStartMs(project: GmailProject, actionIndex: number): number {
  let cursor = 0;
  for (let i = 0; i < Math.min(actionIndex, project.timeline.length); i += 1) {
    cursor += Math.max(600, project.timeline[i].durationMs);
  }
  return cursor;
}

function readImageFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!['image/png', 'image/jpeg', 'image/webp', 'image/gif'].includes(file.type)) {
      reject(new Error('Please choose a PNG, JPEG, WebP, or GIF image.'));
      return;
    }
    if (file.size > 4 * 1024 * 1024) {
      reject(new Error('Image must be 4 MB or smaller.'));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const value = typeof reader.result === 'string' ? reader.result : '';
      const safe = sanitizeEmailImageSrc(value);
      if (!safe) reject(new Error('Invalid image file.'));
      else resolve(safe);
    };
    reader.onerror = () => reject(new Error('Could not read the selected image.'));
    reader.readAsDataURL(file);
  });
}

function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

function slugifyTitle(title: string): string {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64) || 'gmail-simulation';
}

export default function GmailStudio({
  project,
  onChange,
  session,
  onRequireSignIn,
}: GmailStudioProps) {
  const [activeTab, setActiveTab] = useState<GmailEditorTab>('threads');
  const [mobilePanelOpen, setMobilePanelOpen] = useState(false);
  useEffect(() => {
    if (!mobilePanelOpen) return;
    const closeOnEscape = (event: KeyboardEvent) => { if (event.key === 'Escape') setMobilePanelOpen(false); };
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [mobilePanelOpen]);
  const [selectedThreadId, setSelectedThreadId] = useState<string>(project.threads[0]?.id ?? '');
  const [selectedActionId, setSelectedActionId] = useState<string>(project.timeline[0]?.id ?? '');
  const [isPlaying, setIsPlaying] = useState(false);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [exportElapsedOverrideMs, setExportElapsedOverrideMs] = useState<number | null>(null);
  const [interactiveOverride, setInteractiveOverride] = useState<Partial<GmailPlaybackSnapshot> | null>(null);
  const [exportBusy, setExportBusy] = useState(false);
  const [exportStatus, setExportStatus] = useState('');
  const [exportError, setExportError] = useState('');
  const [advertPreview, setAdvertPreview] = useState<{ url: string; kind: 'image' | 'video'; name: string } | null>(null);
  const [uploadNotice, setUploadNotice] = useState('');

  const frameCaptureRef = useRef<HTMLDivElement | null>(null);
  const screenCaptureRef = useRef<HTMLDivElement | null>(null);
  const cancelExportRef = useRef(false);

  const totalDurationMs = useMemo(() => getGmailTimelineTotalDurationMs(project), [project]);

  const exportSettings = useMemo(
    () => project.exportSettings ?? DEFAULT_GMAIL_EXPORT_PROJECT_SETTINGS,
    [project.exportSettings],
  );

  // Keep selected thread/action valid when switching projects or presets
  useEffect(() => {
    if (!project.threads.some(t => t.id === selectedThreadId)) {
      setSelectedThreadId(project.threads[0]?.id ?? '');
    }
  }, [project.threads, selectedThreadId]);

  useEffect(() => {
    if (!project.timeline.some(a => a.id === selectedActionId)) {
      setSelectedActionId(project.timeline[0]?.id ?? '');
    }
  }, [project.timeline, selectedActionId]);

  // Reset playback clock when project ID changes
  useEffect(() => {
    setIsPlaying(false);
    setElapsedMs(0);
    setInteractiveOverride(null);
  }, [project.id]);

  // Cleanup local advert blob URL
  useEffect(() => {
    return () => {
      if (advertPreview?.url.startsWith('blob:')) {
        URL.revokeObjectURL(advertPreview.url);
      }
    };
  }, [advertPreview]);

  // Smooth real-time playback loop
  useEffect(() => {
    if (!isPlaying || exportBusy) return;
    setInteractiveOverride(null);
    let rafId = 0;
    let lastTimestamp = performance.now();
    const tick = (now: number) => {
      const delta = Math.max(0, Math.min(100, now - lastTimestamp));
      lastTimestamp = now;
      setElapsedMs(prev => {
        const next = prev + delta;
        if (next >= totalDurationMs) {
          setIsPlaying(false);
          return totalDurationMs;
        }
        return next;
      });
      rafId = window.requestAnimationFrame(tick);
    };
    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [isPlaying, exportBusy, totalDurationMs]);

  const activeClockMs = exportElapsedOverrideMs !== null ? exportElapsedOverrideMs : elapsedMs;

  const evaluatedSnapshot = useMemo(
    () => evaluateGmailTimelineAtTime(project, activeClockMs),
    [project, activeClockMs],
  );

  const effectiveSnapshot = useMemo<GmailPlaybackSnapshot>(() => {
    if (exportElapsedOverrideMs !== null || isPlaying || !interactiveOverride) {
      return evaluatedSnapshot;
    }
    return {
      ...evaluatedSnapshot,
      ...interactiveOverride,
    };
  }, [evaluatedSnapshot, exportElapsedOverrideMs, interactiveOverride, isPlaying]);

  const updateProject = useCallback(
    (updater: (current: GmailProject) => GmailProject) => {
      onChange(current => {
        const updated = updater(current);
        return {
          ...updated,
          revision: (current.revision ?? 0) + 1,
          updatedAt: new Date().toISOString(),
        };
      });
    },
    [onChange],
  );

  const patchExportSettings = useCallback(
    (patch: ExportProjectSettingsPatch) => {
      updateProject(current => ({
        ...current,
        exportSettings: mergeExportProjectSettings(
          current.exportSettings ?? DEFAULT_GMAIL_EXPORT_PROJECT_SETTINGS,
          patch,
        ),
      }));
    },
    [updateProject],
  );

  const selectedThread = useMemo(
    () => project.threads.find(t => t.id === selectedThreadId) ?? project.threads[0] ?? null,
    [project.threads, selectedThreadId],
  );

  const selectedAction = useMemo(
    () => project.timeline.find(a => a.id === selectedActionId) ?? project.timeline[0] ?? null,
    [project.timeline, selectedActionId],
  );

  const interactiveHandlers = useMemo<GmailInteractiveHandlers>(() => ({
    onOpenDrawer: () => setInteractiveOverride(prev => ({ ...(prev ?? {}), drawerOpen: true })),
    onCloseDrawer: () => setInteractiveOverride(prev => ({ ...(prev ?? {}), drawerOpen: false })),
    onSelectFolder: folder => setInteractiveOverride(prev => ({
      ...(prev ?? {}),
      screen: 'inbox',
      activeFolder: folder,
      drawerOpen: false,
      activeThreadId: null,
    })),
    onSelectCategory: category => setInteractiveOverride(prev => ({
      ...(prev ?? {}),
      screen: 'inbox',
      activeFolder: 'inbox',
      activeCategory: category,
      drawerOpen: false,
      activeThreadId: null,
    })),
    onOpenThread: threadId => setInteractiveOverride(prev => ({
      ...(prev ?? {}),
      screen: 'thread',
      activeThreadId: threadId,
      drawerOpen: false,
      expandedDetailsMessageId: null,
      threadScrollPercent: 0,
    })),
    onBackToInbox: () => setInteractiveOverride(prev => ({
      ...(prev ?? {}),
      screen: 'inbox',
      activeThreadId: null,
      compose: null,
      selectedThreadIds: [],
      searchFilterSheet: 'none',
    })),
    onToggleStar: threadId => {
      updateProject(curr => ({
        ...curr,
        threads: curr.threads.map(t => (t.id === threadId ? { ...t, starred: !t.starred } : t)),
      }));
    },
    onArchiveThread: threadId => {
      updateProject(curr => ({
        ...curr,
        threads: curr.threads.map(t => (t.id === threadId ? { ...t, folder: 'all-mail' } : t)),
      }));
      setInteractiveOverride(prev => ({
        ...(prev ?? {}),
        screen: 'inbox',
        activeThreadId: null,
        snackbarText: '1 archived',
      }));
    },
    onDeleteThread: threadId => {
      updateProject(curr => ({
        ...curr,
        threads: curr.threads.map(t => (t.id === threadId ? { ...t, folder: 'bin' } : t)),
      }));
      setInteractiveOverride(prev => ({
        ...(prev ?? {}),
        screen: 'inbox',
        activeThreadId: null,
        snackbarText: '1 deleted',
      }));
    },
    onMarkUnread: threadId => {
      updateProject(curr => ({
        ...curr,
        threads: curr.threads.map(t => (t.id === threadId ? { ...t, unread: true } : t)),
      }));
      setInteractiveOverride(prev => ({
        ...(prev ?? {}),
        screen: 'inbox',
        activeThreadId: null,
        snackbarText: '1 marked as unread',
      }));
    },
    onToggleDetails: messageId => setInteractiveOverride(prev => ({
      ...(prev ?? {}),
      expandedDetailsMessageId: prev?.expandedDetailsMessageId === messageId ? null : messageId,
    })),
    onOpenCompose: (mode = 'new', threadId) => {
      const target = threadId ? project.threads.find(t => t.id === threadId) : null;
      const latest = target?.messages[target.messages.length - 1];
      setInteractiveOverride(prev => ({
        ...(prev ?? {}),
        screen: 'compose',
        drawerOpen: false,
        compose: {
          mode,
          from: project.account.email,
          to: mode === 'new' ? '' : (latest?.senderEmail ?? ''),
          cc: mode === 'reply-all' ? (latest?.cc.join(', ') ?? '') : '',
          bcc: '',
          showCcBcc: mode === 'reply-all',
          subject: target ? `${mode === 'forward' ? 'Fwd: ' : 'Re: '}${target.subject}` : '',
          body: '',
          attachments: [],
          activeField: mode === 'new' ? 'to' : 'body',
          showAttachMenu: false,
          showMoreMenu: false,
          sendingState: 'idle',
        },
      }));
    },
    onOpenSearch: () => setInteractiveOverride(prev => ({
      ...(prev ?? {}),
      screen: 'search',
      searchQuery: '',
      searchFilterSheet: 'none',
    })),
    onSearchQueryChange: query => setInteractiveOverride(prev => ({
      ...(prev ?? {}),
      screen: 'search',
      searchQuery: query,
    })),
    onToggleSelectThread: threadId => setInteractiveOverride(prev => {
      const existing = prev?.selectedThreadIds ?? [];
      const next = existing.includes(threadId)
        ? existing.filter(id => id !== threadId)
        : [...existing, threadId];
      return { ...(prev ?? {}), selectedThreadIds: next };
    }),
  }), [project.account.email, project.threads, updateProject]);

  // =================== THREAD & MESSAGE MUTATORS ===================

  const updateSelectedThread = (updater: (thread: GmailThread) => GmailThread) => {
    if (!selectedThread) return;
    updateProject(curr => ({
      ...curr,
      threads: curr.threads.map(t => (t.id === selectedThread.id ? updater(t) : t)),
    }));
  };

  const addNewThread = () => {
    const newId = createGmailId('thr');
    const newThread: GmailThread = {
      id: newId,
      subject: 'New simulated email thread',
      category: 'primary',
      folder: 'inbox',
      labels: [],
      unread: true,
      starred: false,
      important: false,
      hasDraft: false,
      startsHiddenUntilArrival: false,
      messages: [
        {
          id: createGmailId('msg'),
          senderName: 'Alex Rivera',
          senderEmail: 'alex.rivera@studio.example',
          senderAvatarColor: '#1a73e8',
          senderAvatarText: 'A',
          to: [project.account.email],
          cc: [],
          bcc: [],
          timestampLabel: project.config.statusTime,
          fullDateLabel: `Today, ${project.config.statusTime}`,
          body: 'Hi there,\n\nSharing the latest details for our upcoming launch. Let me know what you think!',
          attachments: [],
          isFromMe: false,
          showUnsubscribe: false,
        },
      ],
    };
    updateProject(curr => ({ ...curr, threads: [newThread, ...curr.threads] }));
    setSelectedThreadId(newId);
  };

  const duplicateSelectedThread = () => {
    if (!selectedThread) return;
    const copyId = createGmailId('thr');
    const copy: GmailThread = {
      ...selectedThread,
      id: copyId,
      subject: `${selectedThread.subject} (Copy)`,
      messages: selectedThread.messages.map(m => ({ ...m, id: createGmailId('msg') })),
    };
    updateProject(curr => ({ ...curr, threads: [copy, ...curr.threads] }));
    setSelectedThreadId(copyId);
  };

  const deleteThread = (threadId: string) => {
    if (project.threads.length <= 1) return;
    updateProject(curr => ({
      ...curr,
      threads: curr.threads.filter(t => t.id !== threadId),
    }));
  };

  const addReplyMessageToThread = () => {
    if (!selectedThread) return;
    const replyMsg: GmailMessage = {
      id: createGmailId('msg'),
      senderName: project.account.displayName,
      senderEmail: project.account.email,
      senderAvatarColor: project.account.avatarColor,
      senderAvatarText: project.account.avatarLetter,
      senderAvatarSrc: project.account.avatarSrc,
      to: [selectedThread.messages[0]?.senderEmail ?? 'recipient@example.com'],
      cc: [],
      bcc: [],
      timestampLabel: 'Now',
      fullDateLabel: `Today, ${project.config.statusTime}`,
      body: 'Thanks for sending this over — confirmed on my side!',
      attachments: [],
      isFromMe: true,
      showUnsubscribe: false,
    };
    updateSelectedThread(t => ({ ...t, messages: [...t.messages, replyMsg] }));
  };

  const updateMessage = (msgId: string, patch: Partial<GmailMessage>) => {
    updateSelectedThread(t => ({
      ...t,
      messages: t.messages.map(m => (m.id === msgId ? { ...m, ...patch } : m)),
    }));
  };

  const appendFormattingToMessage = (msg: GmailMessage, snippet: string) => {
    const separator = msg.body && !msg.body.endsWith('\n') && !msg.body.endsWith(' ') ? ' ' : '';
    updateMessage(msg.id, { body: `${msg.body}${separator}${snippet}` });
  };

  const addSampleAttachmentToMessage = (msg: GmailMessage, file?: File) => {
    if (file) {
      const checked = validateGmailAttachmentMeta({
        name: file.name,
        mimeType: file.type || 'application/pdf',
        sizeBytes: file.size || 1024,
      });
      if (checked.ok === false) {
        setUploadNotice(checked.error);
        return;
      }
      const kind: GmailAttachment['kind'] = checked.mimeType.startsWith('image/')
        ? 'image'
        : checked.mimeType.includes('sheet') || checked.mimeType.includes('excel') || checked.mimeType === 'text/csv'
          ? 'sheet'
          : checked.mimeType.includes('presentation') || checked.mimeType.includes('powerpoint')
            ? 'slide'
            : checked.mimeType.includes('word') || checked.mimeType === 'text/plain'
              ? 'doc'
              : checked.mimeType.includes('zip')
                ? 'zip'
                : checked.mimeType.startsWith('audio/')
                  ? 'audio'
                  : checked.mimeType.startsWith('video/')
                    ? 'video'
                    : 'pdf';
      const att: GmailAttachment = {
        id: createGmailId('att'),
        name: checked.name,
        sizeLabel: formatAttachmentSize(checked.sizeBytes),
        mimeType: checked.mimeType,
        kind,
      };
      setUploadNotice('');
      updateMessage(msg.id, { attachments: [...msg.attachments, att] });
      return;
    }
    const att: GmailAttachment = {
      id: createGmailId('att'),
      name: 'Document-Attachment.pdf',
      sizeLabel: '248 KB',
      mimeType: 'application/pdf',
      kind: 'pdf',
    };
    updateMessage(msg.id, { attachments: [...msg.attachments, att] });
  };

  // =================== TIMELINE MUTATORS ===================

  const addTimelineAction = (type: GmailTimelineActionType = 'open-thread') => {
    const label = ACTION_TYPE_OPTIONS.find(o => o.value === type)?.label ?? 'Action';
    const newAction: GmailTimelineAction = {
      id: createGmailId('act'),
      type,
      label,
      durationMs: type.startsWith('type-') || type.startsWith('reply') || type === 'forward-thread' ? 3200 : 2200,
      threadId: project.threads[0]?.id,
      showKeyboard: true,
    };
    updateProject(curr => ({ ...curr, timeline: [...curr.timeline, newAction] }));
    setSelectedActionId(newAction.id);
  };

  const updateSelectedAction = (patch: Partial<GmailTimelineAction>) => {
    if (!selectedAction) return;
    updateProject(curr => ({
      ...curr,
      timeline: curr.timeline.map(a => (a.id === selectedAction.id ? { ...a, ...patch } : a)),
    }));
  };

  const moveTimelineAction = (index: number, delta: -1 | 1) => {
    const nextIdx = index + delta;
    if (nextIdx < 0 || nextIdx >= project.timeline.length) return;
    updateProject(curr => {
      const next = [...curr.timeline];
      const [moved] = next.splice(index, 1);
      next.splice(nextIdx, 0, moved);
      return { ...curr, timeline: next };
    });
  };

  const deleteTimelineAction = (id: string) => {
    if (project.timeline.length <= 1) return;
    updateProject(curr => ({
      ...curr,
      timeline: curr.timeline.filter(a => a.id !== id),
    }));
  };

  // =================== CAPTURE & EXPORT PIPELINE ===================

  const getCaptureElement = useCallback((): HTMLElement | null => {
    const frameMode = exportSettings.composition.frameMode;
    return frameMode === 'screen' ? screenCaptureRef.current : frameCaptureRef.current;
  }, [exportSettings.composition.frameMode]);

  const loadAdvertCanvasSource = useCallback(async (): Promise<CanvasImageSource | null> => {
    if (!advertPreview) return null;
    if (advertPreview.kind === 'image') {
      return await new Promise<HTMLImageElement | null>(resolve => {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => resolve(img);
        img.onerror = () => resolve(null);
        img.src = advertPreview.url;
      });
    }
    return null;
  }, [advertPreview]);

  const captureCurrentDomToCanvas = useCallback(async (): Promise<HTMLCanvasElement> => {
    const target = getCaptureElement();
    if (!target) {
      throw new Error('The Gmail simulation viewport is not mounted.');
    }
    await waitForSceneRenderReadiness(target);

    const dimensions = getExportCanvasDimensions(exportSettings.ratio, exportSettings.resolution);
    const sourceWidth = Math.max(1, target.offsetWidth || Math.round(target.getBoundingClientRect().width));
    const sourceHeight = Math.max(1, target.offsetHeight || Math.round(target.getBoundingClientRect().height));
    const captureViewport = resolveSceneCaptureViewport(sourceWidth, sourceHeight);
    const scale = getExportCaptureScale(
      sourceWidth,
      sourceHeight,
      dimensions.width,
      dimensions.height,
      exportSettings.composition,
    );

    const ellipsisSelectors = [
      '.gm-row-sender-name',
      '.gm-row-subject',
      '.gm-row-snippet',
      '.gm-notif-subj',
      '.gm-attachment-name',
      '.gm-cat-text small',
    ];
    const svgTextMirrorSelectors = [
      '.gm-status-time',
      '.gm-battery-pill',
      '.gm-search-pill > span',
      '.gm-cat-pill',
      '.gm-quick-chip',
      '.gm-compose-fab > span',
      '.gm-unread-badge',
      '.gm-label-chip',
      '.gm-summary-badge',
      '.gm-summary-cta',
      '.gm-attachment-kind',
      '.gm-reply-pill > span',
      '.gm-quoted-dots',
      '.gm-chip',
      '.gm-snackbar-text',
      '.gm-kb-suggest-item',
      '.gm-kb-key-label',
      '.gm-kb-popup',
    ];
    const snapshot = collectExportSourceSnapshot(target, {
      ellipsisSelectors,
      svgTextMirrorSelectors,
    });

    const { default: html2canvas } = await import('html2canvas');
    const captured = await html2canvas(target, {
      backgroundColor: null,
      scale,
      useCORS: true,
      allowTaint: false,
      logging: false,
      width: sourceWidth,
      height: sourceHeight,
      windowWidth: captureViewport.width,
      windowHeight: captureViewport.height,
      onclone: (clonedDocument, cloneRoot) => {
        normalizeExportCloneDOM({
          sourceRoot: target,
          cloneRoot,
          clonedDocument,
          sourceWidth,
          sourceHeight,
          frameMode: exportSettings.composition.frameMode,
          stripFrameBorderInScreenMode: true,
          freezeAnimations: true,
          ellipsisSelectors,
          svgTextMirrorSelectors,
          snapshot,
        });
      },
    });
    return captured;
  }, [exportSettings.composition, exportSettings.ratio, exportSettings.resolution, getCaptureElement]);

  const handleExportStill = async () => {
    setExportBusy(true);
    setExportError('');
    setExportStatus('Capturing high-resolution Gmail frame…');
    try {
      const sourceCanvas = await captureCurrentDomToCanvas();
      const dimensions = getExportCanvasDimensions(exportSettings.ratio, exportSettings.resolution);
      const outCanvas = document.createElement('canvas');
      outCanvas.width = dimensions.width;
      outCanvas.height = dimensions.height;
      const ctx = outCanvas.getContext('2d');
      if (!ctx) throw new Error('Could not initialize export canvas.');
      const advertMedia = await loadAdvertCanvasSource();
      drawExportComposition(sourceCanvas, outCanvas, ctx, exportSettings.composition, advertMedia);

      const mime = exportSettings.imageFormat === 'jpeg' ? 'image/jpeg' : 'image/png';
      const quality = exportSettings.imageFormat === 'jpeg' ? exportSettings.jpegQuality / 100 : undefined;
      const blob = await new Promise<Blob>((resolve, reject) => {
        outCanvas.toBlob(result => {
          if (result) resolve(result);
          else reject(new Error('Image encoding failed.'));
        }, mime, quality);
      });
      const ext = exportSettings.imageFormat === 'jpeg' ? 'jpg' : 'png';
      downloadBlob(blob, `${slugifyTitle(project.title)}-${exportSettings.ratio.replace(':', 'x')}.${ext}`);
      setExportStatus(`Exported ${dimensions.width}×${dimensions.height} ${ext.toUpperCase()} image.`);
    } catch (error) {
      setExportError(error instanceof Error ? error.message : 'Failed to export image.');
    } finally {
      setExportBusy(false);
    }
  };

  const handleExportVideo = async (format: 'webm' | 'mp4') => {
    const AudioCtor = window.AudioContext || (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    const includeAudio = format === 'mp4' && typeof AudioCtor === 'function';
    const mimeType = getGmailRecorderMimeType(format, includeAudio);
    const requiresServerConversion = format === 'mp4' && !mimeType.toLowerCase().startsWith('video/mp4');

    if (requiresServerConversion && !session) {
      onRequireSignIn?.('Sign in to convert Gmail simulation recordings to MP4, or export WebM directly.');
      return;
    }
    setExportBusy(true);
    setIsPlaying(false);
    setInteractiveOverride(null);
    setExportError('');
    cancelExportRef.current = false;

    const targetFps = 15;
    const frameStepMs = Math.round(1000 / targetFps);
    const dimensions = getExportCanvasDimensions(exportSettings.ratio, exportSettings.resolution);

    let audioCtx: AudioContext | null = null;
    try {
      const timestamps: number[] = [];
      for (let t = 0; t < totalDurationMs; t += frameStepMs) {
        timestamps.push(t);
      }
      if (timestamps.length === 0) timestamps.push(0);

      const windows = deduplicateTimelineTimestamps(timestamps, totalDurationMs, ts => {
        const snap = evaluateGmailTimelineAtTime(project, ts);
        return JSON.stringify({
          screen: snap.screen,
          folder: snap.activeFolder,
          cat: snap.activeCategory,
          drawer: snap.drawerOpen,
          thr: snap.activeThreadId,
          scroll: snap.threadScrollPercent,
          exp: snap.expandedDetailsMessageId,
          unread: snap.unreadCount,
          sel: snap.selectedThreadIds,
          comp: snap.compose ? {
            to: snap.compose.to,
            sub: snap.compose.subject,
            body: snap.compose.body,
            att: snap.compose.attachments.length,
            menu: snap.compose.showAttachMenu,
            st: snap.compose.sendingState,
          } : null,
          q: snap.searchQuery,
          sf: snap.searchFilterSheet,
          notif: snap.notificationBanner ? snap.notificationBanner.threadId : null,
          snack: snap.snackbarText,
          kb: snap.showKeyboard,
          key: snap.activeKeyboardKey
            ? `${snap.activeKeyboardKey.keyId}:${snap.activeKeyboardKey.seq}:${snap.activeKeyboardKey.shifted ? 1 : 0}`
            : null,
          vis: snap.threads.map(t => `${t.id}:${t.folder}:${t.unread}:${t.starred}:${t.startsHiddenUntilArrival}:${t.messages.length}`),
        });
      });

      const segments: DeterministicTimelineSegment<HTMLCanvasElement>[] = [];
      for (let i = 0; i < windows.length; i += 1) {
        if (cancelExportRef.current) throw new Error('Export canceled.');
        const win = windows[i];
        setExportStatus(`Rendering keyframe ${i + 1} of ${windows.length} (${Math.round(((i + 1) / windows.length) * 60)}%)…`);
        setExportElapsedOverrideMs(win.timestampMs);
        await new Promise<void>(resolve => window.requestAnimationFrame(() => window.requestAnimationFrame(() => resolve())));
        const captured = await captureCurrentDomToCanvas();
        segments.push({ sourceFrame: captured, durationMs: win.durationMs });
      }

      setExportElapsedOverrideMs(null);

      const advertMedia = await loadAdvertCanvasSource();
      if (includeAudio && AudioCtor) {
        audioCtx = new AudioCtor();
      }

      setExportStatus(`Encoding ${dimensions.width}×${dimensions.height} ${format.toUpperCase()} video at ${targetFps} FPS…`);
      const recorded = await recordDeterministicTimelineToWebm({
        segments,
        width: dimensions.width,
        height: dimensions.height,
        fps: targetFps,
        mimeType,
        videoBitsPerSecond: exportSettings.videoBitrateMbps * 1_000_000,
        audioContext: audioCtx,
        includeAudioTrack: includeAudio,
        renderFrame: (sourceFrame, outCanvas, outCtx) => {
          drawExportComposition(sourceFrame, outCanvas, outCtx, exportSettings.composition, advertMedia);
        },
        onProgress: fraction => {
          const pct = Math.min(95, 60 + Math.round(fraction * (requiresServerConversion ? 28 : 38)));
          setExportStatus(`Encoding video (${pct}%)…`);
        },
        shouldCancel: () => cancelExportRef.current,
      });

      if (recorded.canceled) {
        setExportStatus('Export canceled.');
        return;
      }

      if (format === 'mp4') {
        if (!requiresServerConversion) {
          const nativeBytes = new Uint8Array(await recorded.blob.arrayBuffer());
          if (isValidMp4Payload(nativeBytes)) {
            const mp4Blob = new Blob([nativeBytes], { type: 'video/mp4' });
            downloadBlob(mp4Blob, `${slugifyTitle(project.title)}-${exportSettings.ratio.replace(':', 'x')}.mp4`);
            setExportStatus(`Exported ${dimensions.width}×${dimensions.height} MP4 (${(mp4Blob.size / (1024 * 1024)).toFixed(2)} MB).`);
            return;
          }
        }
        if (!session) {
          onRequireSignIn?.('Sign in to finish MP4 conversion, or export WebM directly.');
          return;
        }
        setExportStatus('Converting recording to MP4 (H.264 / AAC)…');
        const mp4Blob = await convertWebmToMp4(recorded.blob, session, exportSettings.videoBitrateMbps);
        downloadBlob(mp4Blob, `${slugifyTitle(project.title)}-${exportSettings.ratio.replace(':', 'x')}.mp4`);
        setExportStatus(`Exported ${dimensions.width}×${dimensions.height} MP4 (${(mp4Blob.size / (1024 * 1024)).toFixed(2)} MB).`);
      } else {
        downloadBlob(recorded.blob, `${slugifyTitle(project.title)}-${exportSettings.ratio.replace(':', 'x')}.webm`);
        setExportStatus(`Exported ${dimensions.width}×${dimensions.height} WebM (${(recorded.blob.size / (1024 * 1024)).toFixed(2)} MB).`);
      }
    } catch (error) {
      setExportElapsedOverrideMs(null);
      setExportError(error instanceof Error ? error.message : 'Video export failed.');
    } finally {
      if (audioCtx) {
        await audioCtx.close().catch(() => undefined);
      }
      setExportElapsedOverrideMs(null);
      setExportBusy(false);
    }
  };

  const applyPreset = (presetId: GmailPresetId) => {
    const next = createGmailPresetProject(presetId, project.id, new Date());
    updateProject(() => next);
    setElapsedMs(0);
    setIsPlaying(false);
    setInteractiveOverride(null);
  };

  const handleAdvertFile = (file: File | null) => {
    if (advertPreview?.url.startsWith('blob:')) {
      URL.revokeObjectURL(advertPreview.url);
    }
    if (!file) {
      setAdvertPreview(null);
      return;
    }
    const kind = file.type.startsWith('video/') ? 'video' : 'image';
    setAdvertPreview({ url: URL.createObjectURL(file), kind, name: file.name });
  };

  const deviceRadius = project.config.device === 'samsung-s24-ultra' ? 20 : 38;

  return (
    <div className={`gmail-studio${mobilePanelOpen ? ' mobile-panel-open' : ''}`} data-testid="gmail-studio">
      {/* ================= LEFT EDITOR RAIL ================= */}
      <aside className="gmail-editor-rail" aria-label="Gmail simulation editor">
        <div className="gmail-rail-top">
          <div className="gmail-rail-title-row">
            <input
              type="text"
              className="gmail-title-input"
              aria-label="Gmail simulation title"
              value={project.title}
              maxLength={120}
              onChange={e => updateProject(curr => ({ ...curr, title: e.target.value }))}
            />
          </div>
          <div className="gmail-preset-row">
            <select
              aria-label="Load Gmail scenario template"
              defaultValue=""
              onChange={e => {
                if (e.target.value) {
                  applyPreset(e.target.value as GmailPresetId);
                  e.target.value = '';
                }
              }}
            >
              <option value="">Load scenario template…</option>
              {GMAIL_PRESETS.map(p => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
          </div>
        </div>

        <nav className="gmail-tabs" aria-label="Gmail editor sections">
          {([
            ['threads', 'Inbox'],
            ['timeline', 'Timeline'],
            ['style', 'Account'],
            ['export', 'Export'],
          ] as Array<[GmailEditorTab, string]>).map(([id, label]) => (
            <button
              key={id}
              type="button"
              className={`gmail-tab-btn ${activeTab === id ? 'active' : ''}`}
              aria-controls="gmail-editor-panel"
              aria-expanded={activeTab === id && mobilePanelOpen}
              onClick={() => { setActiveTab(id); setMobilePanelOpen(current => activeTab === id ? !current : true); }}
            >
              {label}
            </button>
          ))}
          <button type="button" className="gmail-mobile-panel-done" onClick={() => setMobilePanelOpen(false)}>Done</button>
        </nav>

        {mobilePanelOpen && <button type="button" className="gmail-mobile-panel-backdrop" aria-label="Close Gmail editor panel" onClick={() => setMobilePanelOpen(false)} />}
        <div className="gmail-rail-body" id="gmail-editor-panel">
          {/* ---------------- TAB 1: INBOX & THREADS ---------------- */}
          {activeTab === 'threads' && (
            <>
              <section className="gmail-section-card">
                <div className="gmail-section-head">
                  <h3>Email threads ({project.threads.length})</h3>
                  <button type="button" className="gmail-btn-xs primary" onClick={addNewThread}>
                    + Add email
                  </button>
                </div>
                <div className="gmail-pill-list">
                  {project.threads.map(thread => (
                    <div
                      key={thread.id}
                      className={`gmail-item-card ${selectedThread?.id === thread.id ? 'active' : ''}`}
                      onClick={() => {
                        setSelectedThreadId(thread.id);
                        setInteractiveOverride({
                          screen: 'thread',
                          activeThreadId: thread.id,
                          drawerOpen: false,
                        });
                      }}
                    >
                      <div className="gmail-item-meta">
                        <strong>{thread.subject}</strong>
                        <small>
                          {thread.messages[0]?.senderName} · {thread.folder}/{thread.category}
                          {thread.startsHiddenUntilArrival ? ' · arrives via timeline' : ''}
                        </small>
                      </div>
                      <div className="gmail-mini-actions" onClick={e => e.stopPropagation()}>
                        <button
                          type="button"
                          className="gmail-btn-xs danger"
                          disabled={project.threads.length <= 1}
                          onClick={() => deleteThread(thread.id)}
                        >
                          Del
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </section>

              {selectedThread && (
                <section className="gmail-section-card">
                  <div className="gmail-section-head">
                    <h3>Edit selected thread</h3>
                    <button type="button" className="gmail-btn-xs" onClick={duplicateSelectedThread}>
                      Duplicate
                    </button>
                  </div>

                  <label className="gmail-field">
                    <span>Subject</span>
                    <input
                      type="text"
                      aria-label="Email subject"
                      value={selectedThread.subject}
                      maxLength={200}
                      onChange={e => updateSelectedThread(t => ({ ...t, subject: e.target.value }))}
                    />
                  </label>

                  <div className="gmail-grid-2">
                    <label className="gmail-field">
                      <span>Category</span>
                      <select
                        value={selectedThread.category}
                        onChange={e => updateSelectedThread(t => ({ ...t, category: e.target.value as GmailCategory }))}
                      >
                        <option value="primary">Primary</option>
                        <option value="promotions">Promotions</option>
                        <option value="social">Social</option>
                        <option value="updates">Updates</option>
                      </select>
                    </label>
                    <label className="gmail-field">
                      <span>Folder</span>
                      <select
                        value={selectedThread.folder}
                        onChange={e => updateSelectedThread(t => ({ ...t, folder: e.target.value as GmailFolder }))}
                      >
                        <option value="inbox">Inbox</option>
                        <option value="sent">Sent</option>
                        <option value="drafts">Drafts</option>
                        <option value="all-mail">Archived (All mail)</option>
                        <option value="spam">Spam</option>
                        <option value="bin">Bin</option>
                      </select>
                    </label>
                  </div>

                  <div className="gmail-grid-2">
                    <label className="gmail-check-row">
                      <input
                        type="checkbox"
                        checked={selectedThread.unread}
                        onChange={e => updateSelectedThread(t => ({ ...t, unread: e.target.checked }))}
                      />
                      Unread
                    </label>
                    <label className="gmail-check-row">
                      <input
                        type="checkbox"
                        checked={selectedThread.starred}
                        onChange={e => updateSelectedThread(t => ({ ...t, starred: e.target.checked }))}
                      />
                      Starred
                    </label>
                  </div>

                  <label className="gmail-check-row">
                    <input
                      type="checkbox"
                      checked={selectedThread.startsHiddenUntilArrival}
                      onChange={e => updateSelectedThread(t => ({ ...t, startsHiddenUntilArrival: e.target.checked }))}
                    />
                    Hidden until &ldquo;Incoming email notification&rdquo; step
                  </label>

                  <label className="gmail-check-row">
                    <input
                      type="checkbox"
                      checked={Boolean(selectedThread.summaryCard)}
                      onChange={e => {
                        if (e.target.checked) {
                          const defaultCard: GmailSummaryCard = {
                            kind: 'order',
                            title: 'Order Confirmation',
                            subtitle: 'Express delivery scheduled',
                            statusBadge: 'Confirmed',
                            metaLabel: 'Reference',
                            metaValue: '#ORD-2026-881',
                            ctaLabel: 'View details',
                          };
                          updateSelectedThread(t => ({ ...t, summaryCard: defaultCard }));
                        } else {
                          updateSelectedThread(t => ({ ...t, summaryCard: undefined }));
                        }
                      }}
                    />
                    Include rich summary card (Order / Verification / Flight)
                  </label>

                  {selectedThread.summaryCard && (
                    <div className="gmail-section-card" style={{ background: '#f9fbfc' }}>
                      <div className="gmail-grid-2">
                        <label className="gmail-field">
                          <span>Card type</span>
                          <select
                            value={selectedThread.summaryCard.kind}
                            onChange={e => updateSelectedThread(t => ({
                              ...t,
                              summaryCard: t.summaryCard ? { ...t.summaryCard, kind: e.target.value as GmailSummaryCard['kind'] } : undefined,
                            }))}
                          >
                            <option value="order">Order</option>
                            <option value="receipt">Receipt</option>
                            <option value="verification">Verification Code</option>
                            <option value="invite">Invite / Offer</option>
                            <option value="flight">Flight</option>
                          </select>
                        </label>
                        <label className="gmail-field">
                          <span>Badge</span>
                          <input
                            type="text"
                            value={selectedThread.summaryCard.statusBadge}
                            onChange={e => updateSelectedThread(t => ({
                              ...t,
                              summaryCard: t.summaryCard ? { ...t.summaryCard, statusBadge: e.target.value } : undefined,
                            }))}
                          />
                        </label>
                      </div>
                      <label className="gmail-field">
                        <span>Card title</span>
                        <input
                          type="text"
                          value={selectedThread.summaryCard.title}
                          onChange={e => updateSelectedThread(t => ({
                            ...t,
                            summaryCard: t.summaryCard ? { ...t.summaryCard, title: e.target.value } : undefined,
                          }))}
                        />
                      </label>
                      {selectedThread.summaryCard.kind === 'verification' && (
                        <label className="gmail-field">
                          <span>Verification code</span>
                          <input
                            type="text"
                            value={selectedThread.summaryCard.code ?? ''}
                            onChange={e => updateSelectedThread(t => ({
                              ...t,
                              summaryCard: t.summaryCard ? { ...t.summaryCard, code: e.target.value } : undefined,
                            }))}
                          />
                        </label>
                      )}
                    </div>
                  )}

                  <div className="gmail-section-head" style={{ marginTop: 4 }}>
                    <h3>Messages ({selectedThread.messages.length})</h3>
                    <button type="button" className="gmail-btn-xs" onClick={addReplyMessageToThread}>
                      + Add reply
                    </button>
                  </div>

                  {selectedThread.messages.map((msg, idx) => (
                    <div key={msg.id} className="gmail-section-card" style={{ background: '#fafbfc' }}>
                      <div className="gmail-section-head">
                        <h3>Message {idx + 1}</h3>
                        {selectedThread.messages.length > 1 && (
                          <button
                            type="button"
                            className="gmail-btn-xs danger"
                            onClick={() => updateSelectedThread(t => ({
                              ...t,
                              messages: t.messages.filter(m => m.id !== msg.id),
                            }))}
                          >
                            Remove
                          </button>
                        )}
                      </div>
                      <div className="gmail-grid-2">
                        <label className="gmail-field">
                          <span>Sender name</span>
                          <input
                            type="text"
                            value={msg.senderName}
                            onChange={e => updateMessage(msg.id, { senderName: e.target.value })}
                          />
                        </label>
                        <label className="gmail-field">
                          <span>Time label</span>
                          <input
                            type="text"
                            value={msg.timestampLabel}
                            onChange={e => updateMessage(msg.id, { timestampLabel: e.target.value })}
                          />
                        </label>
                      </div>
                      <label className="gmail-field">
                        <span>Sender email</span>
                        <input
                          type="email"
                          value={msg.senderEmail}
                          onChange={e => updateMessage(msg.id, { senderEmail: e.target.value })}
                        />
                      </label>
                      <label className="gmail-field">
                        <span>Email body (supports **bold**, *italic*, lists, links)</span>
                        <div className="gmail-format-bar">
                          <button type="button" className="gmail-btn-xs" onClick={() => appendFormattingToMessage(msg, '**bold text**')}>B</button>
                          <button type="button" className="gmail-btn-xs" onClick={() => appendFormattingToMessage(msg, '*italic text*')}>I</button>
                          <button type="button" className="gmail-btn-xs" onClick={() => appendFormattingToMessage(msg, '\n- Bullet point')}>• List</button>
                          <button type="button" className="gmail-btn-xs" onClick={() => appendFormattingToMessage(msg, '[View details](https://example.com)')}>Link</button>
                        </div>
                        <textarea
                          rows={4}
                          aria-label={`Message ${idx + 1} body`}
                          value={msg.body}
                          onChange={e => updateMessage(msg.id, { body: e.target.value })}
                        />
                      </label>

                      <div className="gmail-grid-2">
                        <label className="gmail-btn-xs" style={{ textAlign: 'center', cursor: 'pointer' }}>
                          Inline image
                          <input
                            type="file"
                            accept="image/png,image/jpeg,image/webp,image/gif"
                            hidden
                            onChange={async e => {
                              const file = e.currentTarget.files?.[0];
                              e.currentTarget.value = '';
                              if (!file) return;
                              try {
                                const dataUrl = await readImageFileAsDataUrl(file);
                                updateMessage(msg.id, { inlineImageSrc: dataUrl, inlineImageAlt: file.name });
                                setUploadNotice('');
                              } catch (err) {
                                setUploadNotice(err instanceof Error ? err.message : 'Image upload failed.');
                              }
                            }}
                          />
                        </label>
                        <label className="gmail-btn-xs" style={{ textAlign: 'center', cursor: 'pointer' }}>
                          + Attach file
                          <input
                            type="file"
                            hidden
                            onChange={e => {
                              const file = e.currentTarget.files?.[0];
                              e.currentTarget.value = '';
                              addSampleAttachmentToMessage(msg, file);
                            }}
                          />
                        </label>
                      </div>
                      {msg.inlineImageSrc && (
                        <button
                          type="button"
                          className="gmail-btn-xs danger"
                          onClick={() => updateMessage(msg.id, { inlineImageSrc: undefined })}
                        >
                          Remove inline image
                        </button>
                      )}
                      {msg.attachments.length > 0 && (
                        <div className="gmail-pill-list">
                          {msg.attachments.map(att => (
                            <div key={att.id} className="gmail-item-card" style={{ padding: '6px 8px' }}>
                              <div className="gmail-item-meta">
                                <strong>{att.name}</strong>
                                <small>{att.sizeLabel}</small>
                              </div>
                              <button
                                type="button"
                                className="gmail-btn-xs danger"
                                onClick={() => updateMessage(msg.id, {
                                  attachments: msg.attachments.filter(a => a.id !== att.id),
                                })}
                              >
                                ×
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                  {uploadNotice && <div className="gmail-export-status error">{uploadNotice}</div>}
                </section>
              )}
            </>
          )}

          {/* ---------------- TAB 2: TIMELINE ---------------- */}
          {activeTab === 'timeline' && (
            <>
              <section className="gmail-section-card">
                <div className="gmail-section-head">
                  <h3>Simulation timeline ({formatTimecode(totalDurationMs)})</h3>
                  <button type="button" className="gmail-btn-xs primary" onClick={() => addTimelineAction('open-thread')}>
                    + Add step
                  </button>
                </div>

                <div className="gmail-pill-list">
                  {project.timeline.map((act, index) => (
                    <div
                      key={act.id}
                      className={`gmail-item-card ${selectedAction?.id === act.id ? 'active' : ''}`}
                      onClick={() => {
                        setSelectedActionId(act.id);
                        setIsPlaying(false);
                        setInteractiveOverride(null);
                        setElapsedMs(getGmailActionStartMs(project, index) + Math.round(act.durationMs * 0.65));
                      }}
                    >
                      <div className="gmail-item-meta">
                        <strong>{index + 1}. {act.label}</strong>
                        <small>{act.type} · {(act.durationMs / 1000).toFixed(1)}s</small>
                      </div>
                      <div className="gmail-mini-actions" onClick={e => e.stopPropagation()}>
                        <button type="button" className="gmail-btn-xs" disabled={index === 0} onClick={() => moveTimelineAction(index, -1)}>↑</button>
                        <button type="button" className="gmail-btn-xs" disabled={index === project.timeline.length - 1} onClick={() => moveTimelineAction(index, 1)}>↓</button>
                        <button type="button" className="gmail-btn-xs danger" disabled={project.timeline.length <= 1} onClick={() => deleteTimelineAction(act.id)}>×</button>
                      </div>
                    </div>
                  ))}
                </div>
              </section>

              {selectedAction && (
                <section className="gmail-section-card">
                  <div className="gmail-section-head">
                    <h3>Edit step</h3>
                  </div>

                  <label className="gmail-field">
                    <span>Interaction type</span>
                    <select
                      aria-label="Timeline interaction type"
                      value={selectedAction.type}
                      onChange={e => {
                        const nextType = e.target.value as GmailTimelineActionType;
                        const defaultLabel = ACTION_TYPE_OPTIONS.find(o => o.value === nextType)?.label ?? selectedAction.label;
                        updateSelectedAction({ type: nextType, label: defaultLabel });
                      }}
                    >
                      {ACTION_TYPE_OPTIONS.map(opt => (
                        <option key={opt.value} value={opt.value}>{opt.label}</option>
                      ))}
                    </select>
                  </label>

                  <div className="gmail-grid-2">
                    <label className="gmail-field">
                      <span>Step label</span>
                      <input
                        type="text"
                        value={selectedAction.label}
                        onChange={e => updateSelectedAction({ label: e.target.value })}
                      />
                    </label>
                    <label className="gmail-field">
                      <span>Duration (ms)</span>
                      <input
                        type="number"
                        min={600}
                        max={20000}
                        step={200}
                        value={selectedAction.durationMs}
                        onChange={e => updateSelectedAction({
                          durationMs: Math.max(600, Math.min(20000, Number(e.target.value) || 2000)),
                        })}
                      />
                    </label>
                  </div>

                  {[
                    'receive-email', 'open-thread', 'scroll-thread', 'expand-details',
                    'toggle-star', 'archive-thread', 'delete-thread', 'mark-unread',
                    'apply-label', 'reply-thread', 'reply-all', 'forward-thread', 'send-email',
                  ].includes(selectedAction.type) && (
                    <label className="gmail-field">
                      <span>Target email thread</span>
                      <select
                        value={selectedAction.threadId ?? ''}
                        onChange={e => updateSelectedAction({ threadId: e.target.value || undefined })}
                      >
                        <option value="">Active / first thread</option>
                        {project.threads.map(t => (
                          <option key={t.id} value={t.id}>{t.subject}</option>
                        ))}
                      </select>
                    </label>
                  )}

                  {selectedAction.type === 'switch-category' && (
                    <label className="gmail-field">
                      <span>Target category</span>
                      <select
                        value={selectedAction.category ?? 'promotions'}
                        onChange={e => updateSelectedAction({ category: e.target.value as GmailCategory })}
                      >
                        <option value="primary">Primary</option>
                        <option value="promotions">Promotions</option>
                        <option value="social">Social</option>
                        <option value="updates">Updates</option>
                      </select>
                    </label>
                  )}

                  {selectedAction.type === 'switch-folder' && (
                    <label className="gmail-field">
                      <span>Target folder</span>
                      <select
                        value={selectedAction.folder ?? 'sent'}
                        onChange={e => updateSelectedAction({ folder: e.target.value as GmailFolder })}
                      >
                        <option value="inbox">Inbox</option>
                        <option value="all-inboxes">All inboxes</option>
                        <option value="starred">Starred</option>
                        <option value="sent">Sent</option>
                        <option value="drafts">Drafts</option>
                        <option value="all-mail">All mail</option>
                        <option value="bin">Bin</option>
                      </select>
                    </label>
                  )}

                  {['open-compose', 'type-compose', 'reply-thread', 'reply-all', 'forward-thread'].includes(selectedAction.type) && (
                    <>
                      {['open-compose', 'type-compose', 'forward-thread'].includes(selectedAction.type) && (
                        <label className="gmail-field">
                          <span>To</span>
                          <input
                            type="text"
                            value={selectedAction.toText ?? ''}
                            placeholder="recipient@example.com"
                            onChange={e => updateSelectedAction({ toText: e.target.value })}
                          />
                        </label>
                      )}
                      {['open-compose', 'type-compose'].includes(selectedAction.type) && (
                        <label className="gmail-field">
                          <span>Subject</span>
                          <input
                            type="text"
                            value={selectedAction.subjectText ?? ''}
                            placeholder="Subject line"
                            onChange={e => updateSelectedAction({ subjectText: e.target.value })}
                          />
                        </label>
                      )}
                      <label className="gmail-field">
                        <span>Typed message body</span>
                        <textarea
                          rows={3}
                          value={selectedAction.bodyText ?? ''}
                          placeholder="Text typed progressively during playback..."
                          onChange={e => updateSelectedAction({ bodyText: e.target.value })}
                        />
                      </label>
                    </>
                  )}

                  {selectedAction.type === 'add-attachment' && (
                    <div className="gmail-grid-2">
                      <label className="gmail-field">
                        <span>Filename</span>
                        <input
                          type="text"
                          value={selectedAction.attachmentName ?? 'Proposal-Final.pdf'}
                          onChange={e => updateSelectedAction({ attachmentName: e.target.value })}
                        />
                      </label>
                      <label className="gmail-field">
                        <span>Size label</span>
                        <input
                          type="text"
                          value={selectedAction.attachmentSize ?? '640 KB'}
                          onChange={e => updateSelectedAction({ attachmentSize: e.target.value })}
                        />
                      </label>
                    </div>
                  )}

                  {['open-search', 'type-search'].includes(selectedAction.type) && (
                    <>
                      <label className="gmail-field">
                        <span>Search query</span>
                        <input
                          type="text"
                          value={selectedAction.searchQuery ?? ''}
                          placeholder="e.g. flight, order, invoice"
                          onChange={e => updateSelectedAction({ searchQuery: e.target.value })}
                        />
                      </label>
                      {selectedAction.type === 'open-search' && (
                        <label className="gmail-field">
                          <span>Open filter sheet</span>
                          <select
                            value={selectedAction.searchFilter ?? 'none'}
                            onChange={e => updateSelectedAction({
                              searchFilter: e.target.value as 'none' | 'labels' | 'from' | 'to' | 'attachment',
                            })}
                          >
                            <option value="none">None (Recent searches)</option>
                            <option value="labels">Labels filter</option>
                            <option value="attachment">Attachment filter</option>
                            <option value="from">From filter</option>
                          </select>
                        </label>
                      )}
                    </>
                  )}

                  {selectedAction.type === 'scroll-thread' && (
                    <label className="gmail-field">
                      <span>Scroll depth ({selectedAction.scrollPercent ?? 70}%)</span>
                      <input
                        type="range"
                        min={0}
                        max={100}
                        value={selectedAction.scrollPercent ?? 70}
                        onChange={e => updateSelectedAction({ scrollPercent: Number(e.target.value) })}
                      />
                    </label>
                  )}

                  {selectedAction.type === 'select-bulk' && (
                    <label className="gmail-field">
                      <span>Bulk operation</span>
                      <select
                        value={selectedAction.bulkAction ?? 'select'}
                        onChange={e => updateSelectedAction({
                          bulkAction: e.target.value as 'select' | 'archive' | 'delete' | 'mark-read',
                        })}
                      >
                        <option value="select">Highlight selected rows</option>
                        <option value="archive">Select &amp; archive</option>
                        <option value="delete">Select &amp; delete</option>
                        <option value="mark-read">Select &amp; mark read</option>
                      </select>
                    </label>
                  )}
                </section>
              )}
            </>
          )}

          {/* ---------------- TAB 3: ACCOUNT & STYLE ---------------- */}
          {activeTab === 'style' && (
            <>
              <section className="gmail-section-card">
                <div className="gmail-section-head">
                  <h3>Simulated Gmail account</h3>
                </div>
                <label className="gmail-field">
                  <span>Display name</span>
                  <input
                    type="text"
                    value={project.account.displayName}
                    onChange={e => updateProject(curr => ({
                      ...curr,
                      account: { ...curr.account, displayName: e.target.value },
                    }))}
                  />
                </label>
                <label className="gmail-field">
                  <span>Simulated email address</span>
                  <input
                    type="email"
                    value={project.account.email}
                    onChange={e => updateProject(curr => ({
                      ...curr,
                      account: { ...curr.account, email: e.target.value },
                    }))}
                  />
                </label>
                <div className="gmail-grid-2">
                  <label className="gmail-field">
                    <span>Avatar initial</span>
                    <input
                      type="text"
                      maxLength={2}
                      value={project.account.avatarLetter}
                      onChange={e => updateProject(curr => ({
                        ...curr,
                        account: { ...curr.account, avatarLetter: e.target.value || 'M' },
                      }))}
                    />
                  </label>
                  <label className="gmail-field">
                    <span>Avatar color</span>
                    <input
                      type="color"
                      value={project.account.avatarColor}
                      onChange={e => updateProject(curr => ({
                        ...curr,
                        account: { ...curr.account, avatarColor: e.target.value },
                      }))}
                    />
                  </label>
                </div>
              </section>

              <section className="gmail-section-card">
                <div className="gmail-section-head">
                  <h3>Device &amp; Gmail appearance</h3>
                </div>
                <div className="gmail-grid-2">
                  <label className="gmail-field">
                    <span>Device frame</span>
                    <select
                      value={project.config.device}
                      onChange={e => updateProject(curr => ({
                        ...curr,
                        config: { ...curr.config, device: e.target.value as GmailProject['config']['device'] },
                      }))}
                    >
                      <option value="pixel-9-pro">Pixel 9 Pro</option>
                      <option value="samsung-s24-ultra">Galaxy S24 Ultra</option>
                      <option value="android-phone">Android Flagship</option>
                      <option value="iphone-15-pro">iPhone 15 Pro</option>
                    </select>
                  </label>
                  <label className="gmail-field">
                    <span>Search bar copy</span>
                    <select
                      value={project.config.searchBarStyle}
                      onChange={e => updateProject(curr => ({
                        ...curr,
                        config: { ...curr.config, searchBarStyle: e.target.value as 'search-in-emails' | 'ask-gmail' },
                      }))}
                    >
                      <option value="search-in-emails">Search in emails</option>
                      <option value="ask-gmail">Ask Gmail</option>
                    </select>
                  </label>
                </div>

                <div className="gmail-grid-2">
                  <label className="gmail-field">
                    <span>Status bar time</span>
                    <input
                      type="text"
                      value={project.config.statusTime}
                      onChange={e => updateProject(curr => ({
                        ...curr,
                        config: { ...curr.config, statusTime: e.target.value },
                      }))}
                    />
                  </label>
                  <label className="gmail-field">
                    <span>Battery %</span>
                    <input
                      type="number"
                      min={1}
                      max={100}
                      value={project.config.batteryPercent}
                      onChange={e => updateProject(curr => ({
                        ...curr,
                        config: { ...curr.config, batteryPercent: Math.max(1, Math.min(100, Number(e.target.value) || 85)) },
                      }))}
                    />
                  </label>
                </div>

                <label className="gmail-check-row">
                  <input
                    type="checkbox"
                    checked={project.config.showAndroidNavBar}
                    onChange={e => updateProject(curr => ({
                      ...curr,
                      config: { ...curr.config, showAndroidNavBar: e.target.checked },
                    }))}
                  />
                  Show Android 3-button navigation bar
                </label>

                <label className="gmail-check-row">
                  <input
                    type="checkbox"
                    checked={project.config.showCategorySummaryBanner}
                    onChange={e => updateProject(curr => ({
                      ...curr,
                      config: { ...curr.config, showCategorySummaryBanner: e.target.checked },
                    }))}
                  />
                  Show &ldquo;All updates&rdquo; summary row in Primary
                </label>

                <label className="gmail-check-row">
                  <input
                    type="checkbox"
                    checked={project.config.showKeyboardWhenTyping}
                    onChange={e => updateProject(curr => ({
                      ...curr,
                      config: { ...curr.config, showKeyboardWhenTyping: e.target.checked },
                    }))}
                  />
                  Show on-screen keyboard while typing emails or search
                </label>

                <label className="gmail-check-row">
                  <input
                    type="checkbox"
                    checked={project.config.showBottomChatTab}
                    onChange={e => updateProject(curr => ({
                      ...curr,
                      config: { ...curr.config, showBottomChatTab: e.target.checked },
                    }))}
                  />
                  Show Chat tab between Mail and Meet
                </label>
              </section>
            </>
          )}

          {/* ---------------- TAB 4: EXPORT ---------------- */}
          {activeTab === 'export' && (
            <>
              <section className="gmail-section-card">
                <div className="gmail-section-head">
                  <h3>Export Gmail simulation</h3>
                </div>
                <div className="gmail-export-actions">
                  <button
                    type="button"
                    className="gmail-export-btn primary"
                    disabled={exportBusy}
                    onClick={() => handleExportVideo('mp4')}
                  >
                    {exportBusy ? 'Exporting…' : 'Export MP4 video (H.264)'}
                  </button>
                  <button
                    type="button"
                    className="gmail-export-btn"
                    disabled={exportBusy}
                    onClick={() => handleExportVideo('webm')}
                  >
                    Export WebM video (offline)
                  </button>
                  <button
                    type="button"
                    className="gmail-export-btn"
                    disabled={exportBusy}
                    onClick={handleExportStill}
                  >
                    Export current frame ({exportSettings.imageFormat.toUpperCase()})
                  </button>
                  {exportBusy && (
                    <button
                      type="button"
                      className="gmail-btn-xs danger"
                      onClick={() => { cancelExportRef.current = true; }}
                    >
                      Cancel export
                    </button>
                  )}
                </div>
                {exportStatus && <div className="gmail-export-status" role="status">{exportStatus}</div>}
                {exportError && <div className="gmail-export-status error" role="alert">{exportError}</div>}
              </section>

              <div className="whatsapp-export-settings gmail-export-settings">
                <ExportCompositionControls
                  ratio={exportSettings.ratio}
                  onRatioChange={(ratio: CanvasRatio) => patchExportSettings({ ratio })}
                  settings={exportSettings.composition ?? DEFAULT_EXPORT_COMPOSITION}
                  onSettingsChange={(composition: ExportCompositionSettings) => patchExportSettings({ composition })}
                  resolution={exportSettings.resolution}
                  onResolutionChange={(resolution: ExportResolution) => patchExportSettings({ resolution })}
                  imageFormat={exportSettings.imageFormat}
                  onImageFormatChange={(imageFormat: ExportImageFormat) => patchExportSettings({ imageFormat })}
                  jpegQuality={exportSettings.jpegQuality}
                  onJpegQualityChange={(jpegQuality: number) => patchExportSettings({ jpegQuality })}
                  videoBitrateMbps={exportSettings.videoBitrateMbps}
                  onVideoBitrateChange={(videoBitrateMbps: ExportVideoBitrateMbps) => patchExportSettings({ videoBitrateMbps })}
                  advertAsset={advertPreview}
                  onAdvertAssetChange={handleAdvertFile}
                />
              </div>
            </>
          )}
        </div>
      </aside>

      {/* ================= CENTER / RIGHT LIVE PREVIEW STAGE ================= */}
      <main className="gmail-stage" aria-label="Gmail live preview">
        <div className="gmail-stage-toolbar">
          <div className="gmail-transport-group">
            <button
              type="button"
              className="gmail-btn-xs primary"
              disabled={exportBusy}
              onClick={() => {
                if (elapsedMs >= totalDurationMs) setElapsedMs(0);
                setInteractiveOverride(null);
                setIsPlaying(prev => !prev);
              }}
            >
              {isPlaying ? 'Pause' : 'Play'}
            </button>
            <button
              type="button"
              className="gmail-btn-xs"
              disabled={exportBusy}
              onClick={() => {
                setIsPlaying(false);
                setInteractiveOverride(null);
                setElapsedMs(0);
              }}
            >
              Restart
            </button>
            {interactiveOverride && (
              <button
                type="button"
                className="gmail-btn-xs"
                onClick={() => setInteractiveOverride(null)}
              >
                Sync to timeline
              </button>
            )}
          </div>

          <div className="gmail-scrubber-wrap">
            <input
              type="range"
              aria-label="Gmail timeline scrubber"
              min={0}
              max={totalDurationMs}
              step={50}
              value={Math.min(totalDurationMs, Math.round(activeClockMs))}
              disabled={exportBusy}
              onChange={e => {
                setIsPlaying(false);
                setInteractiveOverride(null);
                setElapsedMs(Number(e.target.value));
              }}
            />
            <span className="gmail-timecode">
              {formatTimecode(activeClockMs)} / {formatTimecode(totalDurationMs)}
            </span>
          </div>

          <span className="gmail-mode-badge">
            {interactiveOverride ? 'Interactive mode' : effectiveSnapshot.activeAction.label}
          </span>
        </div>

        <div className="gmail-stage-canvas">
          <div className="gmail-stage-frame-shell">
            <DeviceViewportFrame previewSize="standard" frameInset={20} fitHeight>
              <div
                ref={frameCaptureRef}
                className="gmail-device-bezel"
                style={{
                  width: 432,
                  height: 944,
                  padding: 10,
                  borderRadius: deviceRadius + 8,
                  background: 'linear-gradient(155deg, #252b33 0%, #101318 100%)',
                  boxShadow: '0 24px 60px rgba(15, 23, 42, 0.28), inset 0 0 0 1.5px rgba(255,255,255,0.12)',
                  boxSizing: 'border-box',
                }}
              >
                <div
                  ref={screenCaptureRef}
                  style={{
                    width: 412,
                    height: 924,
                    borderRadius: deviceRadius,
                    overflow: 'hidden',
                    background: '#e9eef6',
                  }}
                >
                  <GmailPhoneScreen
                    project={project}
                    snapshot={effectiveSnapshot}
                    interactive={!isPlaying && !exportBusy}
                    handlers={interactiveHandlers}
                  />
                </div>
              </div>
            </DeviceViewportFrame>
          </div>
        </div>
      </main>
    </div>
  );
}
