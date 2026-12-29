import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Archive, ArrowDown, ArrowLeft, ArrowUp, BatteryFull, Camera, Check, CheckCheck, CircleDot, Download, FileImage, Film, FolderOpen, ImagePlus, FileText, LayoutDashboard, Mail, Menu, MessageCircle, Mic, MoreHorizontal, MoreVertical, Pause, Paperclip, Phone, PhoneIncoming, PhoneMissed, PhoneOutgoing, Play, Plus, RotateCcw, Search, Send, Settings2, Signal, Smile, Sparkles, Trash2, Users, Video, Wifi, X } from 'lucide-react';
import { useChat } from './lib/useChat';
import { lazyWithRetry, retryDynamicImport } from './lib/dynamicImport';
const LazyBrowserStudio = lazyWithRetry(() => import('./components/BrowserStudio'));
const LazyGmailStudio = lazyWithRetry(() => import('./components/GmailStudio'));
const LazyMotionStudio = lazyWithRetry(() => import('./components/motion/MotionStudio'));
const LazyImessagePrankStudio = lazyWithRetry(() => import('./components/imessagePrank/ImessagePrankStudio'));
const LazyMotionProjectsSection = lazyWithRetry(() => import('./components/motion/MotionProjectsSection'));
const LazyMyExportsView = lazyWithRetry(() => import('./components/MyExportsView'));
const LazyExportProgressDock = lazyWithRetry(() => import('./components/ExportProgressDock').then(m => ({ default: m.ExportProgressDock })));
const LazyExportCompositionControls = lazyWithRetry(() => import('./components/ExportCompositionControls').then(m => ({ default: m.ExportCompositionControls })));
import { extractAudioWaveform } from './lib/audioWaveform';
import { DeviceViewportFrame } from './components/DeviceViewportFrame';
import { DEFAULT_MOBILE_PREVIEW_SIZE, MOBILE_PREVIEW_PRESETS, getMobilePreviewPreset } from './lib/deviceProfiles';
import VoiceNoteBubble, { stopAllVoiceNotePlayback, unlockVoiceNoteAudio } from './components/VoiceNoteBubble';
import VideoMessageBubble from './components/VideoMessageBubble';
const LazyVoiceRecorderControl = lazyWithRetry(() => import('./components/VoiceRecorderControl'));
const LazyWhatsAppVideoViewer = lazyWithRetry(() => import('./components/WhatsAppVideoViewer'));
const LazyMediaMessageComposer = lazyWithRetry(() => import('./components/MediaMessageComposer'));
import type { StagedVideoPayload, StagedVoiceNotePayload } from './components/MediaMessageComposer';
import type { CallRecord, ChatState, Message, StatusUpdate } from './types';
import type { BrowserProject } from './lib/browserProject';
import type { GmailProject } from './lib/gmailProject';
import type { MotionProject } from './lib/motion/motionTypes';
import type { ClientTrackedExportJob } from './services/exportJobService';
import { accountProjectsKey, LEGACY_PROJECTS_KEY, LOCAL_PROJECTS_KEY, mergeProjectRecords, parseProjectRecords, type ProjectRecord } from './lib/projectStorage';
import { reconcileProjectLibrary, touchProjectRevision } from './lib/projectLifecycle';
import { buildConversationTimeline, buildDeterministicExportSlices, buildMessageAudioSchedule, getTimelineDuration, resolveSimulationStateAtTime, type SimulationFrameState } from './lib/timeline';
import { getLocalMediaObjectUrl, getLocalMediaRecord, isLocalMediaKey, saveLocalMediaBlob } from './lib/localMediaStore';
import { collectChatStateMediaKeys, collectPrioritizedMediaKeys, collectWorkspaceMediaKeys, replaceChatStateMediaKeys, resolveMediaProgressively, summarizeWorkspaceCloudSync, type LocalMediaMigrationEntry } from './lib/mediaSync';
import { createCompactThumbnailDataUrl, extractVideoMetadata, formatMediaDuration, validateAudioFile, validateVideoFile } from './lib/videoMetadata';
import { drawExportComposition, getExportCanvasDimensions, getExportCaptureScale, type ExportCompositionSettings } from './lib/exportCanvas';
import { DEFAULT_EXPORT_PROJECT_SETTINGS, mergeExportProjectSettings } from './lib/exportProjectDefaults';
import type { ExportProjectSettingsPatch } from './lib/exportProjectDefaults';
import { createExportAdvertMediaElement, disposeExportAdvertMediaElement, startExportAdvertVideo, type ExportAdvertAsset, type ExportAdvertMedia } from './lib/exportAdvertMedia';
import { collectExportSourceSnapshot, normalizeExportCloneDOM, resolveSceneCaptureViewport, waitForSceneRenderReadiness } from './lib/sceneRenderContract';
import type { DeterministicTimelineSegment } from './lib/deterministicVideoRecorder';
import { TEMPLATES } from './lib/templates';
import { authenticateWithFirebase, clearFirebaseSession, deleteCloudProject, getCachedFirebaseSession, listCloudProjects, restoreFirebaseSession, saveCloudProject } from './services/firebaseRest';
import type { BillingEntitlement, BillingLedgerEntry, BillingOrderResult, BillingPlan } from './services/billingService';
import type { FirebaseSession } from './services/firebaseRest';
import { getR2DownloadUrlWithMeta, isAbortError, uploadMediaToR2WithMeta } from './services/r2Service';
import { WHATSAPP_DEMO_STATE } from './platforms/whatsappPlatform';
import './whatsappExport.css';

type Project = ProjectRecord;
type View = 'overview' | 'projects' | 'assets' | 'exports' | 'billing' | 'editor' | 'browser-editor' | 'gmail-editor' | 'motion-editor' | 'prank-reel-editor';

const VALID_VIEWS: View[] = ['overview', 'projects', 'assets', 'exports', 'billing', 'editor', 'browser-editor', 'gmail-editor', 'motion-editor', 'prank-reel-editor'];
function readWorkspaceRoute(): { view: View; projectId: string } {
  if (typeof window === 'undefined') return { view: 'overview', projectId: '' };
  const params = new URLSearchParams(window.location.search);
  const candidate = params.get('view') as View | null;
  const view = candidate && VALID_VIEWS.includes(candidate) ? candidate : 'overview';
  return { view, projectId: params.get('project') ?? '' };
}
function writeWorkspaceRoute(view: View, projectId = '', mode: 'push' | 'replace' = 'push') {
  const url = new URL(window.location.href);
  url.pathname = '/';
  url.search = '';
  if (view !== 'overview') url.searchParams.set('view', view);
  if (projectId) url.searchParams.set('project', projectId);
  if (mode === 'push') window.history.pushState({ workspace: true }, '', url);
  else window.history.replaceState({ workspace: true }, '', url);
}
const demoState: ChatState = WHATSAPP_DEMO_STATE;
const LazyReactionEditor = lazyWithRetry(() => import('./components/ReactionUI').then(module => ({ default: module.ReactionEditor })));
const LazyReactionPlayback = lazyWithRetry(() => import('./components/ReactionUI').then(module => ({ default: module.ReactionPlayback })));
const LazyPeopleSettings = lazyWithRetry(() => import('./components/PeopleSettings'));
const LazyWhatsAppKeyboard = lazyWithRetry(() => import('./components/WhatsAppKeyboard'));
const uid = () => crypto.randomUUID();
const createStarterConversationProject = (): Project => {
  const now = new Date().toISOString();
  return {
    id: uid(),
    title: 'The London offer',
    state: demoState,
    exportSettings: DEFAULT_EXPORT_PROJECT_SETTINGS,
    updatedAt: now,
    createdAt: now,
    revision: 0,
    origin: 'starter',
  };
};
const isUntouchedDefaultConversationProject = (project: Project): boolean => {
  if (project.origin === 'starter' && (project.revision ?? 0) === 0) return true;
  if (project.origin && project.origin !== 'starter') return false;
  if (project.title !== 'The London offer') return false;
  if (project.state.messages.length !== demoState.messages.length) return false;
  if (project.state.config.personB.name !== demoState.config.personB.name) return false;
  if (project.state.config.personA.name !== demoState.config.personA.name) return false;
  return project.state.messages.every((message, index) => message.text === demoState.messages[index]?.text);
};
const initials = (name: string) => name.trim().split(/\s+/).slice(0, 2).map(part => part[0]?.toUpperCase() ?? '').join('') || '?';
const dateLabel = (date: string) => new Date(date).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
const formatFileSize = (bytes: number) => bytes < 1024 * 1024 ? Math.max(1, Math.round(bytes / 1024)) + ' KB' : (bytes / (1024 * 1024)).toFixed(1) + ' MB';

async function waitForBackgroundVideoFrame(video: HTMLVideoElement, timeoutMs = 20_000): Promise<void> {
  const hasDrawableFrame = () =>
    video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA &&
    video.videoWidth > 0 &&
    video.videoHeight > 0;

  // Muted background videos are allowed to autoplay, but browser scheduling can
  // leave a newly attached local WebM at HAVE_METADATA until playback is nudged.
  // Resume it before checking readiness so export does not wait on an event that
  // will never arrive while the element is paused.
  if (video.ended) {
    try { video.currentTime = 0; } catch { /* Metadata may still be loading. */ }
  }
  try {
    const playback = video.play();
    void playback?.catch(() => undefined);
  } catch {
    // The readiness wait below will report a useful media error/timeout.
  }

  if (hasDrawableFrame()) return;

  await new Promise<void>((resolve, reject) => {
    let settled = false;
    let pollTimer = 0;
    const timeout = window.setTimeout(() => {
      const state = `readyState=${video.readyState}, networkState=${video.networkState}, dimensions=${video.videoWidth}×${video.videoHeight}, paused=${video.paused}`;
      finish(new Error('The background video did not produce a frame for export within ' + Math.round(timeoutMs / 1000) + ' seconds (' + state + '). Check that the video is playable, then try again.'));
    }, timeoutMs);

    const cleanup = () => {
      window.clearTimeout(timeout);
      if (pollTimer) window.clearInterval(pollTimer);
      video.removeEventListener('loadedmetadata', check);
      video.removeEventListener('loadeddata', check);
      video.removeEventListener('canplay', check);
      video.removeEventListener('playing', check);
      video.removeEventListener('timeupdate', check);
      video.removeEventListener('seeked', check);
      video.removeEventListener('error', failed);
    };
    const finish = (error?: Error) => {
      if (settled) return;
      settled = true;
      cleanup();
      if (error) reject(error);
      else resolve();
    };
    const check = () => {
      if (video.error) {
        finish(new Error(`The background video could not be decoded for export (media error ${video.error.code}).`));
        return;
      }
      if (hasDrawableFrame()) {
        finish();
        return;
      }
      // The interval below also polls readiness. Keep this event callback
      // side-effect-free so simultaneous events cannot create duplicate poll loops.
    };
    const failed = () => {
      const code = video.error?.code;
      finish(new Error(code
        ? `The background video could not be decoded for export (media error ${code}).`
        : 'The background video could not be decoded for export.'));
    };

    video.addEventListener('loadedmetadata', check);
    video.addEventListener('loadeddata', check);
    video.addEventListener('canplay', check);
    video.addEventListener('playing', check);
    video.addEventListener('timeupdate', check);
    video.addEventListener('seeked', check);
    video.addEventListener('error', failed, { once: true });

    if (video.readyState === HTMLMediaElement.HAVE_NOTHING &&
        video.networkState === HTMLMediaElement.NETWORK_EMPTY) {
      video.load();
    }
    check();
    pollTimer = window.setInterval(check, 50);
  });
}

const WHATSAPP_SVG_TEXT_MIRROR_SELECTORS = [
  '.wa-contact-initials',
  '.wa-avatar-initials',
  '.chat-date',
  '.chat-bubble-text',
  '.wa-bubble-time-text',
  '.wa-composer-placeholder',
  '.composer-typing-text',
  '.phone-time',
  '.phone-battery-percent',
  '.wa-kb-key-label',
  '.wa-kb-popup',
  '.wa-kb-suggest-item',
];

async function capturePhoneFrame(
  phone: HTMLElement,
  html2canvas: typeof import('html2canvas')['default'],
  scale: number,
  frameMode: ExportCompositionSettings['frameMode'] = 'device',
): Promise<HTMLCanvasElement> {
  // The live phone is rendered inside DeviceViewportFrame, which scales it to
  // fit the editor panel. Capture a native-size clone to avoid inherited
  // transforms and overflow clipping from the editor's responsive layout.
  await waitForSceneRenderReadiness(phone);
  const sourceWidth = phone.offsetWidth;
  const sourceHeight = phone.offsetHeight;
  if (sourceWidth < 1 || sourceHeight < 1) {
    throw new Error('The WhatsApp phone preview has no measurable export dimensions.');
  }

  const backgroundVideo = phone.querySelector<HTMLVideoElement>('.phone-background-video');
  if (backgroundVideo) await waitForBackgroundVideoFrame(backgroundVideo);
  if (backgroundVideo) {
    const probe = document.createElement('canvas');
    probe.width = 1;
    probe.height = 1;
    const probeContext = probe.getContext('2d');
    if (!probeContext) throw new Error('Could not prepare the background video for export.');
    try {
      probeContext.drawImage(backgroundVideo, 0, 0, 1, 1);
      probeContext.getImageData(0, 0, 1, 1);
    } catch {
      throw new Error('This background video host does not allow secure cross-origin export. Upload the video to private media storage and try again.');
    }
  }
  const bgVideoChildIndex = backgroundVideo ? Array.from(phone.children).indexOf(backgroundVideo) : -1;
  let backgroundVideoDataUrl: string | null = null;
  if (
    backgroundVideo &&
    backgroundVideo.videoWidth > 0 &&
    backgroundVideo.videoHeight > 0 &&
    backgroundVideo.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA
  ) {
    const bgCanvas = document.createElement('canvas');
    bgCanvas.width = Math.max(1, Math.round(sourceWidth * Math.min(2, scale)));
    bgCanvas.height = Math.max(1, Math.round(sourceHeight * Math.min(2, scale)));
    const bgContext = bgCanvas.getContext('2d');
    if (bgContext) {
      const coverScale = Math.max(bgCanvas.width / backgroundVideo.videoWidth, bgCanvas.height / backgroundVideo.videoHeight);
      const srcW = bgCanvas.width / coverScale;
      const srcH = bgCanvas.height / coverScale;
      const srcX = (backgroundVideo.videoWidth - srcW) / 2;
      const srcY = (backgroundVideo.videoHeight - srcH) / 2;
      bgContext.drawImage(backgroundVideo, srcX, srcY, srcW, srcH, 0, 0, bgCanvas.width, bgCanvas.height);
      backgroundVideoDataUrl = bgCanvas.toDataURL('image/jpeg', 0.92);
    }
  }

  const exportSnapshot = collectExportSourceSnapshot(phone, {
    svgTextMirrorSelectors: WHATSAPP_SVG_TEXT_MIRROR_SELECTORS,
  });
  const captureViewport = resolveSceneCaptureViewport(sourceWidth, sourceHeight);
  const sourceCanvases = Array.from(phone.querySelectorAll('canvas'));

  // Capture the live visible phone directly (matching BrowserStudio's proven
  // capture path) so html2canvas preserves every Lucide <svg> icon instead of
  // dropping SVGs cloned into a visibility:hidden offscreen host.
  // Use data-export-live-capture (not data-export-capture-phone) so E2E live
  // background-video locators keep matching the live phone during capture.
  phone.setAttribute('data-export-live-capture', 'true');
  try {
    const captured = await html2canvas(phone, {
      scale,
      backgroundColor: null,
      useCORS: true,
      logging: false,
      windowWidth: captureViewport.width,
      windowHeight: captureViewport.height,
      scrollX: 0,
      scrollY: 0,
      ignoreElements: el => el.className === 'gif-export-result',
      onclone: clonedDocument => {
        const capturePhone = clonedDocument.querySelector<HTMLElement>('[data-export-live-capture="true"]');
        if (capturePhone) {
          normalizeExportCloneDOM({
            sourceRoot: phone,
            cloneRoot: capturePhone,
            clonedDocument,
            sourceWidth,
            sourceHeight,
            frameMode,
            stripFrameBorderInScreenMode: true,
            hideSelectors: [
              '.phone-message-react-trigger',
              '.phone-message-reaction-menu',
              '.wa-emoji-menu',
              '.wa-attachment-menu',
              '.wa-video-viewer-seek-input',
            ],
            svgTextMirrorSelectors: WHATSAPP_SVG_TEXT_MIRROR_SELECTORS,
            snapshot: exportSnapshot,
          });

          // Remove the unclassed position:static <canvas> that html2canvas auto-creates
          // from <video class="phone-background-video"> AFTER path-based DOM normalization,
          // and apply the live video frame as .phone's CSS background so chat UI stays on top.
          if (bgVideoChildIndex >= 0) {
            const clonedBgNode = capturePhone.children[bgVideoChildIndex];
            if (clonedBgNode && (clonedBgNode.tagName === 'CANVAS' || clonedBgNode.tagName === 'VIDEO')) {
              clonedBgNode.remove();
            }
          }
          if (backgroundVideoDataUrl) {
            capturePhone.style.setProperty('background-image', `url("${backgroundVideoDataUrl}")`, 'important');
            capturePhone.style.setProperty('background-size', '100% 100%', 'important');
            capturePhone.style.setProperty('background-position', 'center center', 'important');
            capturePhone.style.setProperty('background-repeat', 'no-repeat', 'important');
          }

          // Preserve layout styling for any <video> (e.g., video viewer or bubble fallback)
          // that html2canvas auto-converted into an unclassed <canvas>.
          capturePhone.querySelectorAll<HTMLCanvasElement>('.wa-video-viewer-stage > canvas').forEach(canvas => {
            canvas.style.setProperty('max-width', '100%', 'important');
            canvas.style.setProperty('max-height', '100%', 'important');
            canvas.style.setProperty('width', 'auto', 'important');
            canvas.style.setProperty('height', 'auto', 'important');
            canvas.style.setProperty('display', 'block', 'important');
            canvas.style.setProperty('border-radius', '4px', 'important');
          });
          capturePhone.querySelectorAll<HTMLCanvasElement>('.wa-video-trigger > canvas').forEach(canvas => {
            canvas.style.setProperty('width', '100%', 'important');
            canvas.style.setProperty('height', '100%', 'important');
            canvas.style.setProperty('display', 'block', 'important');
          });

          const clonedCanvases = capturePhone.querySelectorAll('canvas');
          sourceCanvases.forEach((source, index) => {
            const target = clonedCanvases[index];
            const context = target?.getContext('2d');
            if (target && context && source.width > 0 && source.height > 0) {
              target.width = source.width;
              target.height = source.height;
              context.drawImage(source, 0, 0);
            }
          });
        }
      },
    });
    // Never let an empty clone silently become a valid video frame. A real
    // phone render contains dark UI details (status bar, header, text and/or
    // device bezel); a blank/transparent canvas must stop export immediately.
    const capturedContext = captured.getContext('2d', { willReadFrequently: true });
    if (!capturedContext) throw new Error('Could not validate the captured WhatsApp preview.');
    const sampleWidth = Math.min(captured.width, 160);
    const sampleHeight = Math.min(captured.height, 160);
    const sampleCanvas = document.createElement('canvas');
    sampleCanvas.width = sampleWidth;
    sampleCanvas.height = sampleHeight;
    const sampleContext = sampleCanvas.getContext('2d', { willReadFrequently: true });
    if (!sampleContext) throw new Error('Could not validate the captured WhatsApp preview.');
    sampleContext.drawImage(captured, 0, 0, sampleWidth, sampleHeight);
    const samplePixels = sampleContext.getImageData(0, 0, sampleWidth, sampleHeight).data;
    let foregroundPixels = 0;
    for (let index = 0; index < samplePixels.length; index += 4) {
      if (samplePixels[index + 3] > 0 &&
          (samplePixels[index] < 220 || samplePixels[index + 1] < 220 || samplePixels[index + 2] < 220)) {
        foregroundPixels += 1;
        if (foregroundPixels >= 12) break;
      }
    }
    if (foregroundPixels < 12) {
      throw new Error('The WhatsApp preview could not be captured. The exported video would be blank. Please retry after the preview finishes rendering.');
    }
    return captured;
  } finally {
    phone.removeAttribute('data-export-live-capture');
  }
}

export default function App() {
  useEffect(() => { void import('./callEvents.css'); }, []);
  const chat = useChat();
  const [projects, setProjects] = useState<Project[]>([]);
  const [browserProjects, setBrowserProjects] = useState<BrowserProject[]>([]);
  const [browserInitialProjectId, setBrowserInitialProjectId] = useState(() => readWorkspaceRoute().view === 'browser-editor' ? readWorkspaceRoute().projectId : '');
  const [browserProjectMenuId, setBrowserProjectMenuId] = useState<string | null>(null);
  const [gmailProjects, setGmailProjects] = useState<GmailProject[]>([]);
  const [activeGmailId, setActiveGmailId] = useState(() => readWorkspaceRoute().view === 'gmail-editor' ? readWorkspaceRoute().projectId : '');
  const [gmailProjectMenuId, setGmailProjectMenuId] = useState<string | null>(null);
  const gmailSaveTimersRef = useRef<Map<string, number>>(new Map());
  const [motionProjects, setMotionProjects] = useState<MotionProject[]>([]);
  const [activeMotionId, setActiveMotionId] = useState(() => readWorkspaceRoute().view === 'motion-editor' ? readWorkspaceRoute().projectId : '');
  const [motionProjectMenuId, setMotionProjectMenuId] = useState<string | null>(null);
  const motionSaveTimersRef = useRef<Map<string, number>>(new Map());
  const [motionCloudLoaded, setMotionCloudLoaded] = useState(false);
  const [trackedExportJobs, setTrackedExportJobs] = useState<ClientTrackedExportJob[]>([]);
  const exportAbortMapRef = useRef<Map<string, AbortController>>(new Map());
  const exportMonitorCleanupsRef = useRef<Map<string, () => void>>(new Map());
  useEffect(() => () => {
    for (const timer of gmailSaveTimersRef.current.values()) window.clearTimeout(timer);
    gmailSaveTimersRef.current.clear();
    for (const timer of motionSaveTimersRef.current.values()) window.clearTimeout(timer);
    motionSaveTimersRef.current.clear();
    for (const stop of exportMonitorCleanupsRef.current.values()) stop();
    exportMonitorCleanupsRef.current.clear();
    for (const ctrl of exportAbortMapRef.current.values()) ctrl.abort();
    exportAbortMapRef.current.clear();
  }, []);
  const [localWorkspaceProjects, setLocalWorkspaceProjects] = useState<Project[]>([]);
  const [storageKey, setStorageKey] = useState(() => {
    const cached = getCachedFirebaseSession();
    return cached ? accountProjectsKey(cached.uid) : LOCAL_PROJECTS_KEY;
  });
  const [activeId, setActiveId] = useState('');
  const [view, setView] = useState<View>(() => readWorkspaceRoute().view);
  const [whatsappStylesReady, setWhatsappStylesReady] = useState(false);
  const [editorTab, setEditorTab] = useState<'messages' | 'people' | 'chat-list' | 'media' | 'export'>(() => {
    const panel = new URLSearchParams(window.location.search).get('panel');
    return panel === 'people' || panel === 'chat-list' || panel === 'media' || panel === 'export' ? panel : 'messages';
  });
  const [mobileEditorTabOpen, setMobileEditorTabOpen] = useState(false);
  const openEditorTab = (tab: typeof editorTab) => { setEditorTab(tab); setMobileEditorTabOpen(typeof window !== 'undefined' && window.matchMedia('(max-width: 650px)').matches); };
  const [modal, setModal] = useState<'create' | 'ai' | 'status' | null>(null);
  const [choice, setChoice] = useState<'blank' | 'template' | 'ai' | 'import' | 'browser' | 'gmail' | 'motion'>('blank');
  const [templateKey, setTemplateKey] = useState(Object.keys(TEMPLATES)[0] ?? '');
  const [selectedId, setSelectedId] = useState(() => new URLSearchParams(window.location.search).get('message') || 'demo-1');
  const [search, setSearch] = useState('');
  const [projectMenuId, setProjectMenuId] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<{ kind: 'whatsapp'; project: Project } | { kind: 'browser'; project: BrowserProject } | { kind: 'gmail'; project: GmailProject } | { kind: 'motion'; project: MotionProject } | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [toast, setToast] = useState('');
  const [prompt, setPrompt] = useState('');
  const [playing, setPlaying] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [typing, setTyping] = useState(false);
  const [typingSenderName, setTypingSenderName] = useState('');
  const [outgoingDraft, setOutgoingDraft] = useState('');
  const [outgoingTyping, setOutgoingTyping] = useState(false);
  const [sendPulse, setSendPulse] = useState(false);
  const [callScreen, setCallScreen] = useState<'voice' | 'video' | null>(null);
  const [callStartedAt, setCallStartedAt] = useState<number | null>(null);
  const [playbackCallMessageId, setPlaybackCallMessageId] = useState<string | null>(null);
  const [callElapsedSeconds, setCallElapsedSeconds] = useState(0);
  const [callMuted, setCallMuted] = useState(false);
  const [callCameraEnabled, setCallCameraEnabled] = useState(true);
  const [activeStatusId, setActiveStatusId] = useState<string | null>(null);
  const [activeImageViewer, setActiveImageViewer] = useState<{ messageId: string; src: string; alt: string } | null>(null);
  const [manualVideoViewer, setManualVideoViewer] = useState<{ messageId: string; videoKey?: string; posterKey?: string; src: string; poster?: string; senderName: string; timestamp: string; caption?: string; duration?: number } | null>(null);
  const [stagedMediaMode, setStagedMediaMode] = useState<'audio' | 'video' | null>(null);
  const [backgroundVideoError, setBackgroundVideoError] = useState<string | null>(null);
  const [simActive, setSimActive] = useState(false);
  const [simTimeMs, setSimTimeMs] = useState(0);
  const simTimeMsRef = useRef(0);
  const [exportSimFrame, setExportSimFrame] = useState<SimulationFrameState | null>(null);
  const backgroundVideoRef = useRef<HTMLVideoElement>(null);
  const videoThumbInputRef = useRef<HTMLInputElement>(null);
  const [completedImageViewerIds, setCompletedImageViewerIds] = useState<string[]>([]);
  const pendingImageViewerMessageIdRef = useRef<string | null>(null);
  const [statusDraft, setStatusDraft] = useState('');
  const [statusSender, setStatusSender] = useState('A');
  const [statusColor, setStatusColor] = useState('#075e54');
  const [sceneTransitionFor, setSceneTransitionFor] = useState<string | null>(null);
  const [completedSceneTransitions, setCompletedSceneTransitions] = useState<string[]>([]);
  const [phoneScreen, setPhoneScreen] = useState<'chat' | 'home'>('chat');
  const [activePhoneChatId, setActivePhoneChatId] = useState('current');
  const [chatFilter, setChatFilter] = useState<'All' | 'Unread' | 'Groups'>('All');
  const [phoneHomeTab, setPhoneHomeTab] = useState<'Chats' | 'Updates' | 'Communities' | 'Calls'>('Chats');
  const [showArchivedChats, setShowArchivedChats] = useState(false);
  const [homeMenuOpen, setHomeMenuOpen] = useState(false);
  const [phoneSearch, setPhoneSearch] = useState('');
  const [attachmentMenuOpen, setAttachmentMenuOpen] = useState(false);
  const [emojiMenuOpen, setEmojiMenuOpen] = useState(false);
  const [phoneNotification, setPhoneNotification] = useState('');
  const [phoneNotificationSender, setPhoneNotificationSender] = useState('');
  const [visibleCount, setVisibleCount] = useState(5);
  const [reactionPlayback, setReactionPlayback] = useState<{ messageId: string; stage: 'waiting' | 'picker' | 'selected' | 'reacted'; manual?: boolean } | null>(null);
  const [completedReactionIds, setCompletedReactionIds] = useState<Set<string>>(() => new Set());
  const [phoneReactionTarget, setPhoneReactionTarget] = useState<string | null>(null);
  const [speed, setSpeed] = useState(1);
  const [mobileNav, setMobileNav] = useState(false);
  const [hydrated, setHydrated] = useState(false);
  const [cloudReady, setCloudReady] = useState(false);
  const [browserCloudLoaded, setBrowserCloudLoaded] = useState(false);
  const [gmailCloudLoaded, setGmailCloudLoaded] = useState(false);
  const [firebaseSession, setFirebaseSession] = useState<FirebaseSession | null>(() => getCachedFirebaseSession());
  const [authOpen, setAuthOpen] = useState(false);
  const [authMode, setAuthMode] = useState<'signin' | 'signup'>('signin');
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState('');
  const [billingPlans, setBillingPlans] = useState<BillingPlan[]>([]);
  const [billingEntitlement, setBillingEntitlement] = useState<BillingEntitlement | null>(null);
  const [billingLedger, setBillingLedger] = useState<BillingLedgerEntry[]>([]);
  const [billingLoading, setBillingLoading] = useState(false);
  const [billingBusy, setBillingBusy] = useState(false);
  const [billingError, setBillingError] = useState('');
  const [billingNotice, setBillingNotice] = useState('');
  const [billingReference, setBillingReference] = useState('');
  const [billingOrder, setBillingOrder] = useState<BillingOrderResult | null>(null);
  const [billingCustomer, setBillingCustomer] = useState({ firstName: '', lastName: '', mobile: '' });
  useEffect(() => {
    if (!modal && !authOpen && !activeStatusId && !activeImageViewer && !manualVideoViewer && !pendingDelete) return;
    const dialog = document.querySelector<HTMLElement>('[role="dialog"][aria-modal="true"]');
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const getFocusable = () => dialog
      ? Array.from(dialog.querySelectorAll<HTMLElement>('button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])'))
      : [];
    getFocusable()[0]?.focus();

    const handleDialogKeys = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        if (pendingDelete && !deleteBusy) setPendingDelete(null);
        else if (authOpen) setAuthOpen(false);
        else if (manualVideoViewer) setManualVideoViewer(null);
        else if (activeImageViewer) setActiveImageViewer(null);
        else if (activeStatusId) setActiveStatusId(null);
        else setModal(null);
        return;
      }
      if (event.key !== 'Tab') return;
      const focusable = getFocusable();
      if (!focusable.length) {
        event.preventDefault();
        return;
      }
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    window.addEventListener('keydown', handleDialogKeys);
    return () => {
      window.removeEventListener('keydown', handleDialogKeys);
      previousFocus?.focus();
    };
  }, [modal, authOpen, activeStatusId, activeImageViewer, manualVideoViewer, pendingDelete, deleteBusy]);

  useEffect(() => {
    if (window.location.pathname === '/billing/return') {
      const reference = new URLSearchParams(window.location.search).get('reference') ?? '';
      if (/^CS-[A-F0-9]{32}$/.test(reference)) setBillingReference(reference);
      navigate('billing');
      window.history.replaceState({}, '', '/');
    }
  }, []);
  useEffect(() => {
    if (view !== 'billing' || !firebaseSession || !hydrated) return;
    let active = true;
    setBillingLoading(true);
    setBillingError('');
    void import('./services/billingService')
      .then(({ loadBillingCatalog, loadBillingEntitlement, loadBillingLedger }) =>
        Promise.all([loadBillingCatalog(firebaseSession), loadBillingEntitlement(firebaseSession), loadBillingLedger(firebaseSession)]),
      )
      .then(([catalog, entitlement, ledger]) => {
        if (!active) return;
        setBillingPlans(catalog.plans);
        setBillingEntitlement(entitlement);
        setBillingLedger(ledger.entries);
      })
      .catch(error => { if (active) setBillingError(error instanceof Error ? error.message : 'Billing information could not be loaded.'); })
      .finally(() => { if (active) setBillingLoading(false); });
    return () => { active = false; };
  }, [view, firebaseSession, hydrated]);
  useEffect(() => {
    if (!firebaseSession || !hydrated || !billingReference) return;
    let active = true;
    void import('./services/billingService')
      .then(({ loadBillingOrder }) => loadBillingOrder(firebaseSession, billingReference))
      .then(result => {
        if (!active) return;
        setBillingOrder(result);
        if (result.entitlement) setBillingEntitlement(result.entitlement);
        setBillingNotice(result.status === 'paid' ? 'Payment confirmed. Your credits are available.' : 'Payment status: ' + result.status + '.');
      })
      .catch(error => { if (active) setBillingError(error instanceof Error ? error.message : 'Payment status could not be checked.'); });
    return () => { active = false; };
  }, [firebaseSession, hydrated, billingReference]);

  const [aiBusy, setAiBusy] = useState(false);
  const [syncState, setSyncState] = useState<'local' | 'saving' | 'saved' | 'error'>('local');
  const [syncProgress, setSyncProgress] = useState({ phase: 'idle' as 'idle' | 'loading' | 'reconciling' | 'complete' | 'error', completed: 0, total: 0, detail: '' });
  const importRef = useRef<HTMLInputElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const messageImageInputRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const audioInputRef = useRef<HTMLInputElement>(null);
  const videoInputRef = useRef<HTMLInputElement>(null);
  const backgroundVideoInputRef = useRef<HTMLInputElement>(null);
  const [uploadBusy, setUploadBusy] = useState(false);
  const [recording, setRecording] = useState(false);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const recordingStreamRef = useRef<MediaStream | null>(null);
  const [pngBusy, setPngBusy] = useState(false);
  const [gifBusy, setGifBusy] = useState(false);
  const [gifProgress, setGifProgress] = useState(0);
  const [gifUrl, setGifUrl] = useState<string | null>(null);
  const [advertAssetPreview, setAdvertAssetPreview] = useState<ExportAdvertAsset | null>(null);
  const [advertUploadBusy, setAdvertUploadBusy] = useState(false);
  const advertAssetUrlRef = useRef<string | null>(null);
  const migratingAdvertAssetIdsRef = useRef(new Set<string>());
  const [assetFilter, setAssetFilter] = useState<'all' | 'image' | 'video' | 'audio' | 'file'>('all');
  const [assetSearch, setAssetSearch] = useState('');
  const [webmBusy, setWebmBusy] = useState(false);
  const [webmProgress, setWebmProgress] = useState(0);
  const [webmUrl, setWebmUrl] = useState<string | null>(null);
  const [mp4Busy, setMp4Busy] = useState(false);
  const [mp4Url, setMp4Url] = useState<string | null>(null);
  const phoneRef = useRef<HTMLDivElement>(null);
  const phoneMessagesRef = useRef<HTMLDivElement>(null);
  const notificationShownWhileAwayRef = useRef(false);
  const lastNotifiedMessageIdRef = useRef<string | null>(null);
  const [assetUrls, setAssetUrls] = useState<Record<string, string>>({});
  const [assetErrors, setAssetErrors] = useState<Record<string, string>>({});
  const [mediaRetryNonce, setMediaRetryNonce] = useState(0);
  const [localMigrationStates, setLocalMigrationStates] = useState<Record<string, LocalMediaMigrationEntry>>({});
  const [migrationRetryNonce, setMigrationRetryNonce] = useState(0);
  const [registryDegradedReason, setRegistryDegradedReason] = useState<string | null>(null);
  const assetUrlsRef = useRef(assetUrls);
  assetUrlsRef.current = assetUrls;
  const assetErrorsRef = useRef(assetErrors);
  assetErrorsRef.current = assetErrors;
  const localMigrationStatesRef = useRef(localMigrationStates);
  localMigrationStatesRef.current = localMigrationStates;
  const inFlightAssetControllersRef = useRef(new Map<string, AbortController>());
  const retriedSignedUrlKeysRef = useRef(new Set<string>());
  const migratingLocalMediaKeysRef = useRef(new Set<string>());
  useEffect(() => () => {
    if (advertAssetUrlRef.current) URL.revokeObjectURL(advertAssetUrlRef.current);
  }, []);
  useEffect(() => {
    if (view !== 'editor') {
      setWhatsappStylesReady(false);
      return;
    }
    let cancelled = false;
    void Promise.all([
      import('./whatsapp.css'),
      import('./editor-tabs.css'),
      import('./mobileEditor.css'),
      import('./components/WhatsAppKeyboard'),
    ]).then(() => {
      if (!cancelled) setWhatsappStylesReady(true);
    });
    return () => { cancelled = true; };
  }, [view]);
  useEffect(() => {
    let cancelled = false;
    import('./lib/browserProject').then(({ BROWSER_PROJECTS_KEY, parseBrowserProjects }) => {
      if (!cancelled && !firebaseSession) setBrowserProjects(parseBrowserProjects(localStorage.getItem(BROWSER_PROJECTS_KEY)).projects);
    });
    return () => { cancelled = true; };
  }, [view, firebaseSession]);
  useEffect(() => {
    if (!firebaseSession) {
      setBrowserCloudLoaded(true);
      return;
    }
    if (!hydrated) return;
    let cancelled = false;
    setBrowserCloudLoaded(false);
    void (async () => {
      const [{ listCloudBrowserProjects }, { BROWSER_PROJECTS_KEY, mergeBrowserProjects, parseBrowserProjects }] = await Promise.all([
        import('./services/browserFirebase'), import('./lib/browserProject'),
      ]);
      const cloud = await listCloudBrowserProjects(firebaseSession);
      if (cancelled) return;
      const local = parseBrowserProjects(localStorage.getItem(BROWSER_PROJECTS_KEY)).projects;
      const { projects: mergedBrowser } = mergeBrowserProjects(local, cloud);
      setBrowserProjects(mergedBrowser);
    })()
      .catch(error => { if (!cancelled) notify(error instanceof Error ? error.message : 'Browser projects could not be loaded.'); })
      .finally(() => { if (!cancelled) setBrowserCloudLoaded(true); });
    return () => { cancelled = true; };
  }, [firebaseSession, hydrated]);
  useEffect(() => {
    let cancelled = false;
    import('./lib/gmailProject').then(({ GMAIL_PROJECTS_KEY, mergeGmailProjects, parseGmailProjects }) => {
      if (cancelled) return;
      const localProjects = parseGmailProjects(localStorage.getItem(GMAIL_PROJECTS_KEY));
      // Do not let this background storage read overwrite a starter project
      // created by the Gmail-route effect while the same module was loading.
      setGmailProjects(current => localProjects.length
        ? mergeGmailProjects(current, localProjects)
        : current);
    });
    return () => { cancelled = true; };
  }, [firebaseSession]);
  useEffect(() => {
    if (!firebaseSession) {
      setGmailCloudLoaded(true);
      return;
    }
    if (!hydrated) return;
    let cancelled = false;
    setGmailCloudLoaded(false);
    void (async () => {
      const [{ listCloudGmailProjects }, { GMAIL_PROJECTS_KEY, mergeGmailProjects, parseGmailProjects }] = await Promise.all([
        import('./services/gmailFirebase'), import('./lib/gmailProject'),
      ]);
      const cloud = await listCloudGmailProjects(firebaseSession);
      if (cancelled) return;
      // Reconcile against the latest in-memory state, not only the localStorage
      // snapshot captured before the network request. This preserves edits made
      // while cloud hydration was in flight.
      setGmailProjects(current => {
        const local = mergeGmailProjects(
          current,
          parseGmailProjects(localStorage.getItem(GMAIL_PROJECTS_KEY)),
        );
        const merged = mergeGmailProjects(local, cloud);
        localStorage.setItem(GMAIL_PROJECTS_KEY, JSON.stringify(merged));
        return merged;
      });
    })()
      .catch(error => {
        if (!cancelled) notify(error instanceof Error ? `Gmail projects could not be synchronized: ${error.message}` : 'Gmail projects could not be synchronized.');
      })
      .finally(() => { if (!cancelled) setGmailCloudLoaded(true); });
    return () => { cancelled = true; };
  }, [firebaseSession, hydrated]);
  useEffect(() => {
    if (view !== 'gmail-editor') return;
    let cancelled = false;
    void (async () => {
      const { GMAIL_PROJECTS_KEY, createDefaultGmailProject, parseGmailProjects } = await import('./lib/gmailProject');
      if (cancelled) return;
      setGmailProjects(current => {
        const base = current.length ? current : parseGmailProjects(localStorage.getItem(GMAIL_PROJECTS_KEY));
        if (base.length) {
          setActiveGmailId(prev => (prev && base.some(p => p.id === prev) ? prev : base[0].id));
          return base;
        }
        const starter = createDefaultGmailProject();
        localStorage.setItem(GMAIL_PROJECTS_KEY, JSON.stringify([starter]));
        setActiveGmailId(starter.id);
        return [starter];
      });
    })();
    return () => { cancelled = true; };
  }, [view]);
  useEffect(() => {
    let cancelled = false;
    void retryDynamicImport(() => import('./lib/motion/motionProjectStorage'))
      .then(async ({ loadLocalMotionProjects, loadFeaturedMotionProjects, mergeMotionProjects, ensureLastBroadcastInProjects }) => {
        const localProjects = loadLocalMotionProjects(firebaseSession?.uid);
        const featuredProjects = await loadFeaturedMotionProjects();
        if (cancelled) return;
        setMotionProjects(current => {
          const merged = ensureLastBroadcastInProjects(
            mergeMotionProjects(mergeMotionProjects(current, localProjects), featuredProjects),
          );
          if (!activeMotionId && merged.length) {
            const lb = merged.find(p => p.id === 'the-last-broadcast');
            setActiveMotionId(lb ? lb.id : merged[0].id);
          }
          return merged;
        });
      })
      .catch(error => {
        if (cancelled) return;
        console.warn('Motion Studio project hydration deferred after transient module error:', error);
      });
    return () => { cancelled = true; };
  }, [firebaseSession?.uid]);
  useEffect(() => {
    if (!firebaseSession) {
      setMotionCloudLoaded(true);
      return;
    }
    if (!hydrated) return;
    let cancelled = false;
    setMotionCloudLoaded(false);
    void (async () => {
      const [{ listCloudMotionProjects }, { loadLocalMotionProjects, loadFeaturedMotionProjects, mergeMotionProjects, saveLocalMotionProjects, ensureLastBroadcastInProjects }] = await Promise.all([
        retryDynamicImport(() => import('./services/motionFirebase')),
        retryDynamicImport(() => import('./lib/motion/motionProjectStorage')),
      ]);
      const [cloud, featured] = await Promise.all([
        listCloudMotionProjects(firebaseSession),
        loadFeaturedMotionProjects(),
      ]);
      if (cancelled) return;
      setMotionProjects(current => {
        const local = mergeMotionProjects(mergeMotionProjects(current, loadLocalMotionProjects(firebaseSession.uid)), featured);
        const merged = ensureLastBroadcastInProjects(mergeMotionProjects(local, cloud));
        saveLocalMotionProjects(merged, firebaseSession.uid);
        return merged;
      });
    })()
      .catch(error => {
        if (cancelled) return;
        const msg = error instanceof Error ? error.message : '';
        const isQuota = /quota|resource_exhausted|429/i.test(msg);
        notify(
          isQuota
            ? 'Cloud project sync paused due to Firestore quota limits. Local Motion Studio projects (including The Last Broadcast) remain fully editable.'
            : (msg ? `Motion Studio projects could not be synchronized: ${msg}` : 'Motion Studio projects could not be synchronized.'),
        );
      })
      .finally(() => { if (!cancelled) setMotionCloudLoaded(true); });
    return () => { cancelled = true; };
  }, [firebaseSession, hydrated]);
  useEffect(() => {
    if (view !== 'motion-editor') return;
    let cancelled = false;
    void (async () => {
      const { loadLocalMotionProjects, ensureLastBroadcastInProjects } = await retryDynamicImport(
        () => import('./lib/motion/motionProjectStorage'),
      );
      if (cancelled) return;
      setMotionProjects(current => {
        const base = ensureLastBroadcastInProjects(current.length ? current : loadLocalMotionProjects(firebaseSession?.uid));
        if (base.length) {
          setActiveMotionId(prev => (prev && base.some(p => p.id === prev) ? prev : base[0].id));
        }
        return base;
      });
    })().catch(error => {
      if (cancelled) return;
      console.warn('Motion Studio editor project load failed:', error);
    });
    return () => { cancelled = true; };
  }, [view, firebaseSession?.uid]);
  useEffect(() => {
    if (!firebaseSession || !hydrated) return;
    let cancelled = false;
    void import('./services/exportJobService').then(({ reconnectTrackedExportJobs }) =>
      reconnectTrackedExportJobs({
        session: firebaseSession,
        cleanups: exportMonitorCleanupsRef.current,
        isCancelled: () => cancelled,
        onMerge: additions => setTrackedExportJobs(current => {
          const seen = new Set(current.map(item => item.serverJobId).filter(Boolean));
          const fresh = additions.filter(item => !item.serverJobId || !seen.has(item.serverJobId));
          return fresh.length ? [...fresh, ...current] : current;
        }),
        onUpdateJob: (matcher, updater) => setTrackedExportJobs(current => current.map(item => (matcher(item) ? updater(item) : item))),
        onNotify: notify,
      }),
    );
    return () => { cancelled = true; };
  }, [firebaseSession, hydrated]);
  const toastTimer = useRef<number | undefined>(undefined);
  const saveSequence = useRef(0);
  const dirtyProjectIdsRef = useRef(new Set<string>());
  const lastSyncedChatStateRef = useRef<ChatState | null>(null);
  const localAdvertAssetSignature = [...projects, ...localWorkspaceProjects].flatMap(project => {
    const asset = project.exportSettings?.advertAsset;
    if (!asset) return [];
    const localAssetId = asset.storage.type === 'local' ? asset.storage.assetId : asset.storage.localAssetId;
    return localAssetId ? [project.id + ':' + localAssetId] : [];
  }).sort().join('|');
  const previousLocalAdvertAssetSignatureRef = useRef('[]');
  const active = projects.find(project => project.id === activeId);
  const exportSettings = active?.exportSettings ?? DEFAULT_EXPORT_PROJECT_SETTINGS;
  const updateExportSettings = (patch: ExportProjectSettingsPatch) => {
    if (!activeId) return;
    dirtyProjectIdsRef.current.add(activeId);
    setProjects(current => current.map(project => project.id === activeId
      ? touchProjectRevision({ ...project, exportSettings: mergeExportProjectSettings(project.exportSettings, patch) })
      : project));
  };
  const updateExportComposition = (composition: typeof exportSettings.composition) => {
    updateExportSettings({ composition });
  };
  const handleAdvertAssetChange = async (file: File | null) => {
    if (!file) {
      updateExportSettings({ advertAsset: null });
      if (advertAssetUrlRef.current) URL.revokeObjectURL(advertAssetUrlRef.current);
      advertAssetUrlRef.current = null;
      setAdvertAssetPreview(null);
      return;
    }

    setAdvertUploadBusy(true);
    try {
      const { storeExportAdvertFile } = await import('./lib/exportAssetService');
      const stored = await storeExportAdvertFile(file, firebaseSession);
      updateExportSettings({ advertAsset: stored.reference });
      if (advertAssetUrlRef.current) URL.revokeObjectURL(advertAssetUrlRef.current);
      advertAssetUrlRef.current = stored.preview.objectUrl ? stored.preview.url : null;
      setAdvertAssetPreview(stored.preview);
      notify(firebaseSession ? 'Advert saved to your private media library.' : 'Advert saved on this device.');
    } catch (error) {
      notify(error instanceof Error ? error.message : 'The advert could not be saved.');
    } finally {
      setAdvertUploadBusy(false);
    }
  };
  useEffect(() => {
    let cancelled = false;
    const reference = active?.exportSettings?.advertAsset;
    setAdvertAssetPreview(null);
    if (advertAssetUrlRef.current) {
      URL.revokeObjectURL(advertAssetUrlRef.current);
      advertAssetUrlRef.current = null;
    }
    if (!reference || !hydrated) return;
    void import('./lib/exportAssetService').then(({ resolveExportAdvertFile }) => resolveExportAdvertFile(reference, firebaseSession))
      .then(resolved => {
        if (cancelled || !resolved) {
          if (resolved?.objectUrl) URL.revokeObjectURL(resolved.url);
          return;
        }
        advertAssetUrlRef.current = resolved.objectUrl ? resolved.url : null;
        setAdvertAssetPreview(resolved);
      })
      .catch(error => {
        if (!cancelled) notify(error instanceof Error ? error.message : 'The saved advert could not be restored.');
      });
    return () => { cancelled = true; };
  }, [activeId, active?.exportSettings?.advertAsset?.id, active?.exportSettings?.advertAsset?.storage.type, firebaseSession, hydrated]);
  useEffect(() => {
    setActivePhoneChatId('current');
    setCallScreen(null);
    setPlaybackCallMessageId(null);
    setCallElapsedSeconds(0);
    notificationShownWhileAwayRef.current = false;
    lastNotifiedMessageIdRef.current = null;
  }, [activeId]);
  const selected = chat.state.messages.find(message => message.id === selectedId) ?? chat.state.messages[0];
  const personA = chat.state.config.personA;
  const personB = chat.state.config.personB;
  const groupMembers = chat.state.config.groupMembers ?? [];
  const chatListEntries = chat.state.config.chatListEntries ?? [];
  const groupName = chat.state.config.groupName?.trim() || 'Group chat';
  const isGroupChat = chat.state.config.isGroupChat ?? groupMembers.length > 0;
  const statusUpdates = chat.state.config.statusUpdates ?? [];
  const callHistory = chat.state.config.callHistory ?? [];
  const myStatuses = statusUpdates.filter(status => status.sender === 'A' && !status.senderId);
  const otherStatuses = statusUpdates.filter(status => status.sender !== 'A' || Boolean(status.senderId));
  const statusPerson = (status: StatusUpdate) => status.senderId
    ? groupMembers.find(member => member.id === status.senderId) ?? personB
    : status.sender === 'A' ? personA : personB;
  const activeStatus = statusUpdates.find(status => status.id === activeStatusId);
  const activeStatusPerson = activeStatus ? statusPerson(activeStatus) : null;
  const messagePerson = (message: Message) => message.senderId
    ? groupMembers.find(member => member.id === message.senderId) ?? personB
    : message.sender === 'A' ? personA : personB;
  const filtered = useMemo(() => projects.filter(project => project.title.toLowerCase().includes(search.toLowerCase())), [projects, search]);
  const libraryAssets = useMemo(() => projects.flatMap(project => [...project.state.messages.flatMap(message => {
    const assets: { id: string; projectId: string; projectTitle: string; key: string; description: string; kind: 'image' | 'video' | 'audio' | 'file'; size?: number; duration?: number }[] = [];
    if (message.imageUrl) assets.push({
      id: project.id + ':' + message.id + ':image',
      projectId: project.id,
      projectTitle: project.title,
      key: message.imageUrl,
      description: message.text || 'Conversation image',
      kind: 'image',
    });
    if (message.videoUrl) assets.push({
      id: project.id + ':' + message.id + ':video',
      projectId: project.id,
      projectTitle: project.title,
      key: message.videoUrl,
      description: message.text || 'Conversation video',
      kind: 'video',
    });
    if (message.audioUrl) assets.push({
      id: project.id + ':' + message.id + ':audio',
      projectId: project.id,
      projectTitle: project.title,
      key: message.audioUrl,
      description: message.text || 'Voice note',
      kind: 'audio',
      duration: message.duration,
    });
    if (message.fileUrl) assets.push({
      id: project.id + ':' + message.id + ':file',
      projectId: project.id,
      projectTitle: project.title,
      key: message.fileUrl,
      description: message.fileName || 'PDF attachment',
      kind: 'file',
      size: message.fileSize,
    });
    return assets;
  }), ...(project.state.config.backgroundVideo ? [{
    id: project.id + ':background-video',
    projectId: project.id,
    projectTitle: project.title,
    key: project.state.config.backgroundVideo,
    description: project.state.config.backgroundVideoCaption || 'Background video',
    kind: 'video' as const,
  }] : [])]), [projects]);
  const filteredLibraryAssets = useMemo(() => libraryAssets.filter(asset => {
    const matchesType = assetFilter === 'all' || asset.kind === assetFilter;
    const query = assetSearch.trim().toLowerCase();
    const matchesQuery = !query || (asset.projectTitle + ' ' + asset.description).toLowerCase().includes(query);
    return matchesType && matchesQuery;
  }), [libraryAssets, assetFilter, assetSearch]);
  const timeline = useMemo(() => buildConversationTimeline(chat.state.messages, speed), [chat.state.messages, speed]);
  const timelineDurationMs = useMemo(() => getTimelineDuration(timeline), [timeline]);
  const liveSimFrame = useMemo(
    () => (simActive ? resolveSimulationStateAtTime(chat.state.messages, timeline, simTimeMs) : null),
    [simActive, chat.state.messages, timeline, simTimeMs],
  );
  const activeSimFrame = exporting ? exportSimFrame : liveSimFrame;
  const resolveMediaUrl = (ref?: string): string | undefined => {
    if (!ref) return undefined;
    if (ref.startsWith('users/') || isLocalMediaKey(ref)) return assetUrls[ref];
    return ref;
  };
  const getMediaFailureReason = (ref?: string): string | null => {
    if (!ref) return null;
    if (ref.startsWith('users/')) {
      if (!firebaseSession) return 'Sign in to load this private media.';
      if (!ref.startsWith('users/' + firebaseSession.uid + '/')) return 'This media belongs to a different account.';
    }
    if (isLocalMediaKey(ref) && localMigrationStates[ref]?.status === 'missing-local') {
      return localMigrationStates[ref]?.error ?? 'Saved on another device or cleared from browser storage. Re-upload to restore.';
    }
    return assetErrors[ref] ?? null;
  };
  const retryFailedLocalMigrations = () => {
    setLocalMigrationStates(current => {
      let changed = false;
      const next = { ...current };
      for (const key of Object.keys(current)) {
        const entry = current[key];
        if (entry.status === 'failed') {
          next[key] = { status: 'pending' };
          changed = true;
        }
      }
      return changed ? next : current;
    });
    setMigrationRetryNonce(value => value + 1);
  };
  const retryMediaAsset = (ref?: string) => {
    if (!ref) return;
    const activeController = inFlightAssetControllersRef.current.get(ref);
    if (activeController) {
      activeController.abort();
      inFlightAssetControllersRef.current.delete(ref);
    }
    retriedSignedUrlKeysRef.current.delete(ref);
    setAssetErrors(current => {
      if (!(ref in current)) return current;
      const next = { ...current };
      delete next[ref];
      return next;
    });
    setAssetUrls(current => {
      if (!(ref in current)) return current;
      const next = { ...current };
      delete next[ref];
      return next;
    });
    if (isLocalMediaKey(ref)) {
      setLocalMigrationStates(current => {
        if (current[ref]?.status !== 'failed') return current;
        return { ...current, [ref]: { status: 'pending' } };
      });
      setMigrationRetryNonce(value => value + 1);
    }
    setMediaRetryNonce(value => value + 1);
  };
  const handleResolvedMediaError = (
    ref: string | undefined,
    kind: 'image' | 'audio' | 'video' | 'thumbnail' | 'background-video' = 'image',
  ) => {
    if (!ref) return;
    const labels: Record<typeof kind, string> = {
      image: 'Image could not be loaded from cloud storage.',
      audio: 'Voice note could not be loaded from cloud storage.',
      video: 'Video could not be loaded from cloud storage.',
      thumbnail: 'Video thumbnail could not be loaded from cloud storage.',
      'background-video': 'Background video could not be loaded from cloud storage.',
    };
    if (ref.startsWith('users/') && firebaseSession && ref.startsWith('users/' + firebaseSession.uid + '/')) {
      if (!retriedSignedUrlKeysRef.current.has(ref)) {
        retriedSignedUrlKeysRef.current.add(ref);
        const existingController = inFlightAssetControllersRef.current.get(ref);
        if (existingController) {
          existingController.abort();
          inFlightAssetControllersRef.current.delete(ref);
        }
        setAssetUrls(current => {
          if (!(ref in current)) return current;
          const next = { ...current };
          delete next[ref];
          return next;
        });
        setAssetErrors(current => {
          if (!(ref in current)) return current;
          const next = { ...current };
          delete next[ref];
          return next;
        });
        setMediaRetryNonce(value => value + 1);
        return;
      }
      setAssetUrls(current => {
        if (!(ref in current)) return current;
        const next = { ...current };
        delete next[ref];
        return next;
      });
      setAssetErrors(current => ({ ...current, [ref]: labels[kind] }));
      if (kind === 'background-video') setBackgroundVideoError(labels[kind]);
      return;
    }
    if (kind === 'background-video') {
      setBackgroundVideoError('This video format could not be decoded by the browser. Try an MP4 (H.264) or WebM video.');
      return;
    }
    if (isLocalMediaKey(ref)) {
      setAssetUrls(current => {
        if (!(ref in current)) return current;
        const next = { ...current };
        delete next[ref];
        return next;
      });
    }
    setAssetErrors(current => ({ ...current, [ref]: labels[kind] }));
  };
  const backgroundVideoKey = chat.state.config.backgroundVideo ?? '';
  const backgroundVideoSource = resolveMediaUrl(backgroundVideoKey) ?? '';
  const backgroundVideoConfigured = Boolean(chat.state.config.isBackgroundVideoActive && backgroundVideoKey);
  const backgroundVideoLoading = Boolean(backgroundVideoConfigured && (backgroundVideoKey.startsWith('users/') || isLocalMediaKey(backgroundVideoKey)) && !backgroundVideoSource && !getMediaFailureReason(backgroundVideoKey));
  const backgroundVideoActive = Boolean(backgroundVideoConfigured && backgroundVideoSource && !backgroundVideoError);
  const backgroundCaption = chat.state.config.backgroundVideoCaption?.trim() || chat.state.messages.at(-1)?.text || 'A moment from this story';
  const backgroundUsername = chat.state.config.backgroundVideoUsername?.trim() || personB.name.toLowerCase().replace(/\s+/g, '');
  const notify = (message: string) => { setToast(message); if (toastTimer.current) clearTimeout(toastTimer.current); toastTimer.current = window.setTimeout(() => setToast(''), 2300); };

  useEffect(() => {
    let cancelled = false;
    const hydrateWorkspace = async () => {
      const requestedProjectId = readWorkspaceRoute().projectId;
      const initialMessageId = new URLSearchParams(window.location.search).get('message');
      const localResult = await parseProjectRecords(localStorage.getItem(LOCAL_PROJECTS_KEY));
      if (cancelled) return;
      if (localResult.skipped) notify('Some damaged local project records were skipped. Other projects were preserved.');

      let resolvedLocalRecords = localResult.records;
      if (!resolvedLocalRecords.length) {
        const legacy = await parseProjectRecords(localStorage.getItem(LEGACY_PROJECTS_KEY));
        if (cancelled) return;
        if (legacy.records.length) {
          resolvedLocalRecords = legacy.records;
          localStorage.setItem(LOCAL_PROJECTS_KEY, JSON.stringify(legacy.records));
          localStorage.removeItem(LEGACY_PROJECTS_KEY);
          notify('Your previous local projects have been migrated.');
        }
      }

      // Deterministic hydration order:
      // 1. Auth -> 2. Local -> 3. Cloud -> 4. Reconcile -> 5. Create starter ONLY if empty.
      const hadCachedSession = Boolean(getCachedFirebaseSession());
      let session: FirebaseSession | null = null;
      try {
        session = await restoreFirebaseSession();
      } catch {
        clearFirebaseSession();
      }
      if (cancelled) return;

      if (session) {
        const accountResult = await parseProjectRecords(localStorage.getItem(accountProjectsKey(session.uid)));
        if (cancelled) return;
        if (accountResult.skipped) notify('Some damaged account project records were skipped.');
        const combinedCached = mergeProjectRecords(resolvedLocalRecords, accountResult.records);
        setLocalWorkspaceProjects(resolvedLocalRecords);
        setStorageKey(accountProjectsKey(session.uid));
        setProjects(combinedCached);
        if (combinedCached.length) {
          const cachedActive = combinedCached.find(project => project.id === requestedProjectId) ?? combinedCached[0];
          setActiveId(cachedActive.id);
          lastSyncedChatStateRef.current = cachedActive.state;
          chat.setFullState(cachedActive.state);
          setSelectedId(cachedActive.state.messages.some(message => message.id === initialMessageId) ? initialMessageId! : cachedActive.state.messages[0]?.id ?? '');
          setVisibleCount(cachedActive.state.messages.length);
        }
        const validatedSession = session;
        setFirebaseSession(current =>
          current &&
          current.uid === validatedSession.uid &&
          current.idToken === validatedSession.idToken &&
          current.expiresAt === validatedSession.expiresAt
            ? current
            : validatedSession
        );
        setHydrated(true);
        return;
      }

      if (hadCachedSession) {
        notify('Your cloud session expired. Please sign in again.');
      }
      setFirebaseSession(null);
      setStorageKey(LOCAL_PROJECTS_KEY);

      const localReconciliation = reconcileProjectLibrary({
        localProjects: resolvedLocalRecords,
        cloudProjects: [],
        isAuthenticated: false,
        createStarter: createStarterConversationProject,
        isUntouchedStarter: isUntouchedDefaultConversationProject,
      });
      const initialActive = localReconciliation.projects.find(project => project.id === requestedProjectId) ?? localReconciliation.projects[0];
      setProjects(localReconciliation.projects);
      setLocalWorkspaceProjects(localReconciliation.projects);
      if (initialActive) {
        setActiveId(initialActive.id);
        lastSyncedChatStateRef.current = initialActive.state;
        chat.setFullState(initialActive.state);
        setSelectedId(initialActive.state.messages.some(message => message.id === initialMessageId) ? initialMessageId! : initialActive.state.messages[0]?.id ?? '');
        setVisibleCount(initialActive.state.messages.length);
      }
      setHydrated(true);
    };
    void hydrateWorkspace().catch(() => {
      if (!cancelled) {
        setHydrated(true);
        notify('Saved projects could not be fully loaded. Your existing data has not been deleted.');
      }
    });
    return () => { cancelled = true; };
    // Initial local hydration and session restoration are intentionally one-shot.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!hydrated || !activeId || !projects.length) return;
    // Never mutate updatedAt or revision on read-only open/hydration/project switch.
    if (chat.state === lastSyncedChatStateRef.current) return;
    const currentProject = projects.find(project => project.id === activeId);
    if (!currentProject) return;
    lastSyncedChatStateRef.current = chat.state;
    dirtyProjectIdsRef.current.add(activeId);
    setProjects(current => current.map(project => project.id === activeId
      ? touchProjectRevision({ ...project, state: chat.state })
      : project));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chat.state, activeId, hydrated]);

  useEffect(() => {
    if (!hydrated || typeof window === 'undefined') return;
    const handleStorage = (event: StorageEvent) => {
      // Ignore synthetic/iframe storage events (e.g. about:blank html2canvas
      // capture iframes); real cross-tab updates always come from this origin.
      if (!event.url || !event.url.startsWith(window.location.origin)) return;
      if (event.key === storageKey && event.newValue) {
        void parseProjectRecords(event.newValue).then(({ records }) => {
          if (!records.length) return;
          setProjects(current => mergeProjectRecords(current, records));
        });
      }
      if (event.key === 'conversation-studio.browser-projects.v1' && event.newValue) {
        void import('./lib/browserProject').then(({ parseBrowserProjects }) => {
          setBrowserProjects(parseBrowserProjects(event.newValue).projects);
        });
      }
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, [hydrated, storageKey]);

  useEffect(() => {
    if (!firebaseSession || !hydrated) { setCloudReady(false); return; }
    let cancelled = false;
    const reconciliationEpoch = ++saveSequence.current;
    setCloudReady(false);
    setSyncProgress({ phase: 'loading', completed: 0, total: 0, detail: 'Checking your saved projects…' });
    (async () => {
      const cloudProjects = await listCloudProjects(firebaseSession);
      if (cancelled || reconciliationEpoch !== saveSequence.current) return;
      const reconciliation = reconcileProjectLibrary({
        localProjects: projects,
        cloudProjects,
        isAuthenticated: true,
        createStarter: createStarterConversationProject,
        isUntouchedStarter: isUntouchedDefaultConversationProject,
      });
      const merged = reconciliation.projects;
      const pending = reconciliation.dirtyToUpload;
      // Display reconciled cloud + local projects immediately instead of waiting for background local-media uploads.
      const initialPreferred = merged.find(project => project.id === activeId)
        ?? merged.find(project => project.id === readWorkspaceRoute().projectId)
        ?? merged[0];
      setProjects(merged);
      if (initialPreferred) {
        setActiveId(initialPreferred.id);
        lastSyncedChatStateRef.current = initialPreferred.state;
        chat.setFullState(initialPreferred.state);
        setSelectedId(initialPreferred.state.messages[0]?.id ?? '');
        setVisibleCount(initialPreferred.state.messages.length);
      }
      setSyncProgress({
        phase: 'reconciling',
        completed: 0,
        total: pending.length,
        detail: pending.length
          ? `Updating ${pending.length} changed project${pending.length === 1 ? '' : 's'} in the cloud…`
          : 'Your device and cloud library already match.',
      });
      const pendingReplacements = new Map<string, string>();
      const preparedPending: Project[] = [];
      let anyRegistryDegraded = false;
      let lastRegistryWarning: string | null = null;
      for (const project of pending) {
        if (cancelled || reconciliationEpoch !== saveSequence.current) return;
        const localKeys = collectChatStateMediaKeys(project.state, firebaseSession.uid).localKeys;
        for (const localKey of localKeys) {
          if (pendingReplacements.has(localKey) || migratingLocalMediaKeysRef.current.has(localKey)) continue;
          const existingStatus = localMigrationStatesRef.current[localKey]?.status;
          if (existingStatus === 'missing-local' || existingStatus === 'synced') continue;
          migratingLocalMediaKeysRef.current.add(localKey);
          setLocalMigrationStates(current => ({ ...current, [localKey]: { status: 'uploading' } }));
          try {
            const record = await getLocalMediaRecord(localKey);
            if (!record?.blob) {
              setLocalMigrationStates(current => ({
                ...current,
                [localKey]: {
                  status: 'missing-local',
                  error: 'Saved on another device or cleared from browser storage. Re-upload to restore.',
                },
              }));
              continue;
            }
            const file = new File([record.blob], record.name || 'media', {
              type: record.mimeType || record.blob.type || 'application/octet-stream',
              lastModified: Date.now(),
            });
            const uploaded = await uploadMediaToR2WithMeta(file, firebaseSession, record.mimeType);
            if (cancelled) return;
            if (uploaded.registryStatus === 'degraded') {
              anyRegistryDegraded = true;
              lastRegistryWarning = uploaded.registryWarning ?? 'Media uploaded to R2, but server asset-registry synchronization is degraded.';
            }
            const previewUrl = assetUrlsRef.current[localKey] || (await getLocalMediaObjectUrl(localKey)) || URL.createObjectURL(record.blob);
            setAssetUrls(current => ({ ...current, [uploaded.objectKey]: previewUrl }));
            pendingReplacements.set(localKey, uploaded.objectKey);
            setLocalMigrationStates(current => ({
              ...current,
              [localKey]: { status: 'uploaded', objectKey: uploaded.objectKey },
            }));
          } catch (uploadError) {
            const reason = uploadError instanceof Error ? uploadError.message : 'Local media upload failed.';
            setLocalMigrationStates(current => ({
              ...current,
              [localKey]: { status: 'failed', error: reason },
            }));
          } finally {
            migratingLocalMediaKeysRef.current.delete(localKey);
          }
        }
        const replaced = replaceChatStateMediaKeys(project.state, pendingReplacements);
        preparedPending.push(replaced.changed ? touchProjectRevision({ ...project, state: replaced.state }) : project);
      }

      const reconciledMerged = pendingReplacements.size
        ? merged.map(project => {
          const updatedPending = preparedPending.find(candidate => candidate.id === project.id);
          if (updatedPending) return updatedPending;
          const replaced = replaceChatStateMediaKeys(project.state, pendingReplacements);
          return replaced.changed ? touchProjectRevision({ ...project, state: replaced.state }) : project;
        })
        : merged;

      if (pendingReplacements.size) {
        const requestedProjectId = readWorkspaceRoute().projectId;
        const preferred = reconciledMerged.find(project => project.id === activeId)
          ?? reconciledMerged.find(project => project.id === requestedProjectId)
          ?? reconciledMerged[0];
        setProjects(reconciledMerged);
        if (preferred) {
          setActiveId(preferred.id);
          lastSyncedChatStateRef.current = preferred.state;
          chat.setFullState(preferred.state);
          setSelectedId(preferred.state.messages[0]?.id ?? '');
          setVisibleCount(preferred.state.messages.length);
        }
      }
      for (const [index, project] of preparedPending.entries()) {
        if (cancelled || reconciliationEpoch !== saveSequence.current) return;
        const saveResult = await saveCloudProject(firebaseSession, project);
        if (saveResult.registryStatus === 'degraded') {
          anyRegistryDegraded = true;
          lastRegistryWarning = saveResult.registryWarning ?? 'Project saved, but server asset-registry synchronization is degraded.';
        }
        dirtyProjectIdsRef.current.delete(project.id);
        setSyncProgress({ phase: 'reconciling', completed: index + 1, total: preparedPending.length, detail: `Backed up ${index + 1} of ${preparedPending.length} changed projects…` });
      }
      if (cancelled || reconciliationEpoch !== saveSequence.current) return;
      if (pendingReplacements.size) {
        setLocalMigrationStates(current => {
          const next = { ...current };
          for (const [localKey, objectKey] of pendingReplacements.entries()) {
            next[localKey] = { status: 'synced', objectKey };
          }
          return next;
        });
      }
      setRegistryDegradedReason(anyRegistryDegraded ? lastRegistryWarning : null);
      setSyncState('saved');
      setSyncProgress({
        phase: 'complete',
        completed: preparedPending.length,
        total: preparedPending.length,
        detail: preparedPending.length
          ? 'Your projects are up to date on this device and in the cloud.'
          : 'Your cloud library is up to date.',
      });
      setCloudReady(true);
      if (preparedPending.length > 0 && cloudProjects.length > 0) notify('Local and cloud projects have been safely combined.');
      else if (preparedPending.length > 0 && cloudProjects.length === 0) notify('Your local projects are now backed up to Firebase.');
    })().catch(error => {
      if (!cancelled && reconciliationEpoch === saveSequence.current) {
        setSyncState('error');
        setCloudReady(false);
        const reason = error instanceof Error ? error.message : 'Unknown cloud sync error.';
        setSyncProgress(current => ({
          ...current,
          phase: 'error',
          detail: `Cloud sync failed: ${reason} Your locally saved projects are still available.`,
        }));
        console.error('Cloud project sync failed:', error);
        notify(reason);
      }
    });
    return () => { cancelled = true; };
    // Load the remote library once per authenticated session.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [firebaseSession, hydrated]);

  useEffect(() => {
    if (!firebaseSession || !hydrated || !cloudReady || !activeId) return;
    if (!dirtyProjectIdsRef.current.has(activeId)) return;
    const project = projects.find(item => item.id === activeId);
    if (!project) return;
    const snapshot = { ...project, state: chat.state };
    const sequence = ++saveSequence.current;
    setSyncState('saving');
    const timer = window.setTimeout(() => {
      if (sequence !== saveSequence.current) return;
      saveCloudProject(firebaseSession, snapshot)
        .then(result => {
          if (sequence === saveSequence.current) {
            dirtyProjectIdsRef.current.delete(snapshot.id);
            setSyncState('saved');
            if (result.registryStatus === 'degraded') {
              setRegistryDegradedReason(result.registryWarning ?? 'Project saved, but server asset-registry synchronization is degraded.');
            } else {
              setRegistryDegradedReason(null);
            }
            setLocalMigrationStates(current => {
              let changed = false;
              const next = { ...current };
              for (const key of Object.keys(current)) {
                const entry = current[key];
                if (entry.status === 'uploaded') {
                  next[key] = { ...entry, status: 'synced' };
                  changed = true;
                }
              }
              return changed ? next : current;
            });
          }
        })
        .catch(error => {
          if (sequence !== saveSequence.current) return;
          setSyncState('error');
          const reason = error instanceof Error ? error.message : 'Unknown cloud save error.';
          setSyncProgress(current => ({
            ...current,
            phase: 'error',
            detail: `Cloud save failed: ${reason} Your locally saved projects are still available.`,
          }));
          console.error('Cloud project save failed:', error);
          notify(reason);
        });
    }, 800);
    return () => window.clearTimeout(timer);
    // Debounce dirty project writes; read-only opens never trigger cloud writes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chat.state, activeId, firebaseSession, hydrated, cloudReady, active?.title, active?.exportSettings, active?.revision]);

  useEffect(() => () => { if (webmUrl) URL.revokeObjectURL(webmUrl); }, [webmUrl]);
  useEffect(() => () => { if (mp4Url) URL.revokeObjectURL(mp4Url); }, [mp4Url]);
  useEffect(() => () => { if (gifUrl) URL.revokeObjectURL(gifUrl); }, [gifUrl]);
  useEffect(() => () => {
    const recorder = recorderRef.current;
    if (recorder) {
      recorder.onstop = null;
      if (recorder.state !== 'inactive') recorder.stop();
    }
    recordingStreamRef.current?.getTracks().forEach(track => track.stop());
  }, []);

  useEffect(() => {
    if (!firebaseSession || !hydrated || !projects.length) return;
    let cancelled = false;
    const migrateLocalAdverts = async () => {
      for (const project of projects) {
        const reference = project.exportSettings?.advertAsset;
        if (!reference || reference.storage.type !== 'local' || migratingAdvertAssetIdsRef.current.has(reference.id)) continue;
        migratingAdvertAssetIdsRef.current.add(reference.id);
        try {
          const { migrateLocalExportAdvertToCloud } = await import('./lib/exportAssetService');
          const migrated = await migrateLocalExportAdvertToCloud(reference, firebaseSession);
          if (cancelled) return;
          // Update the live project state first. The normal debounced cloud-save
          // effect persists this exact current revision; writing the captured
          // project snapshot here could overwrite edits made during the upload.
          setProjects(current => current.map(item => item.id === project.id
            && item.exportSettings.advertAsset?.id === reference.id
            ? {
              ...item,
              exportSettings: mergeExportProjectSettings(item.exportSettings, { advertAsset: migrated }),
              updatedAt: new Date().toISOString(),
            }
            : item));
          notify('A local advert was migrated to your private cloud media library.');
        } catch (error) {
          if (!cancelled) notify(error instanceof Error ? error.message : 'A local advert could not be migrated to cloud storage.');
        } finally {
          migratingAdvertAssetIdsRef.current.delete(reference.id);
        }
      }
    };
    void migrateLocalAdverts();
    return () => { cancelled = true; };
  }, [projects, firebaseSession, hydrated]);

  useEffect(() => {
    setAssetErrors({});
    setLocalMigrationStates({});
    setRegistryDegradedReason(null);
    retriedSignedUrlKeysRef.current.clear();
    inFlightAssetControllersRef.current.forEach(controller => controller.abort());
    inFlightAssetControllersRef.current.clear();
    return () => {
      inFlightAssetControllersRef.current.forEach(controller => controller.abort());
      inFlightAssetControllersRef.current.clear();
    };
  }, [firebaseSession?.uid]);

  useEffect(() => {
    if (typeof window === 'undefined' || !firebaseSession) return;
    const handleOnline = () => {
      retryFailedLocalMigrations();
      setMediaRetryNonce(value => value + 1);
    };
    window.addEventListener('online', handleOnline);
    return () => window.removeEventListener('online', handleOnline);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [firebaseSession?.uid]);

  useEffect(() => {
    if (!firebaseSession) return;
    const otherStates = view === 'assets'
      ? projects.filter(project => project.id !== activeId).map(project => project.state)
      : [];
    const { activeR2Keys, backgroundR2Keys } = collectPrioritizedMediaKeys(
      chat.state,
      otherStates,
      firebaseSession.uid,
    );
    const orderedKeys = [...activeR2Keys, ...backgroundR2Keys];
    const missing = orderedKeys.filter(
      key =>
        !assetUrlsRef.current[key] &&
        !assetErrorsRef.current[key] &&
        !inFlightAssetControllersRef.current.has(key),
    );
    if (!missing.length) return;
    const batchController = new AbortController();
    missing.forEach(key => inFlightAssetControllersRef.current.set(key, batchController));
    void resolveMediaProgressively(
      missing,
      async (key, signal) => {
        const result = await getR2DownloadUrlWithMeta(key, firebaseSession, { signal });
        if (result.registryStatus === 'degraded' && result.registryWarning) {
          setRegistryDegradedReason(current => current ?? result.registryWarning ?? null);
        }
        return result.downloadUrl;
      },
      {
        signal: batchController.signal,
        missingReason: 'Media file could not be loaded from cloud storage.',
        onResolved: (key, url) => {
          if (inFlightAssetControllersRef.current.get(key) === batchController) {
            inFlightAssetControllersRef.current.delete(key);
          }
          setAssetUrls(current => (current[key] === url ? current : { ...current, [key]: url }));
          setAssetErrors(current => {
            if (!(key in current)) return current;
            const next = { ...current };
            delete next[key];
            return next;
          });
        },
        onFailed: (key, reason) => {
          if (inFlightAssetControllersRef.current.get(key) === batchController) {
            inFlightAssetControllersRef.current.delete(key);
          }
          setAssetErrors(current => (current[key] === reason ? current : { ...current, [key]: reason }));
        },
      },
    ).catch(error => {
      if (!isAbortError(error)) {
        missing.forEach(key => {
          if (inFlightAssetControllersRef.current.get(key) === batchController) {
            inFlightAssetControllersRef.current.delete(key);
          }
        });
      }
    }).finally(() => {
      missing.forEach(key => {
        if (inFlightAssetControllersRef.current.get(key) === batchController) {
          inFlightAssetControllersRef.current.delete(key);
        }
      });
    });
  }, [projects, chat.state, activeId, view, firebaseSession, mediaRetryNonce]);

  // Hydrate persistent local IndexedDB media blobs (local-media:*) progressively into cached object URLs.
  useEffect(() => {
    const otherStates = view === 'assets'
      ? projects.filter(project => project.id !== activeId).map(project => project.state)
      : [];
    const { activeLocalKeys, backgroundLocalKeys } = collectPrioritizedMediaKeys(
      chat.state,
      otherStates,
      firebaseSession?.uid,
    );
    const orderedKeys = [...activeLocalKeys, ...backgroundLocalKeys];
    const missing = orderedKeys.filter(
      key =>
        !assetUrlsRef.current[key] &&
        !assetErrorsRef.current[key] &&
        !inFlightAssetControllersRef.current.has(key),
    );
    if (!missing.length) return;
    const batchController = new AbortController();
    missing.forEach(key => inFlightAssetControllersRef.current.set(key, batchController));
    const missingLocalMessage = 'Saved on another device or cleared from browser storage. Re-upload to restore.';
    void resolveMediaProgressively(
      missing,
      key => getLocalMediaObjectUrl(key),
      {
        signal: batchController.signal,
        missingReason: missingLocalMessage,
        onResolved: (key, url) => {
          if (inFlightAssetControllersRef.current.get(key) === batchController) {
            inFlightAssetControllersRef.current.delete(key);
          }
          setAssetUrls(current => (current[key] === url ? current : { ...current, [key]: url }));
        },
        onFailed: (key, reason) => {
          if (inFlightAssetControllersRef.current.get(key) === batchController) {
            inFlightAssetControllersRef.current.delete(key);
          }
          setAssetErrors(current => (current[key] === reason ? current : { ...current, [key]: reason }));
          setLocalMigrationStates(current => {
            if (current[key]?.status === 'missing-local') return current;
            return { ...current, [key]: { status: 'missing-local', error: reason } };
          });
        },
      },
    ).finally(() => {
      missing.forEach(key => {
        if (inFlightAssetControllersRef.current.get(key) === batchController) {
          inFlightAssetControllersRef.current.delete(key);
        }
      });
    });
  }, [projects, chat.state, activeId, view, firebaseSession?.uid, mediaRetryNonce]);

  // Automatically migrate locally recorded/uploaded media (local-media:*) to R2 once signed in
  // so Firestore cloud projects never reference browser-local IndexedDB keys across devices.
  useEffect(() => {
    if (!firebaseSession || !hydrated || !cloudReady || !projects.length) return;
    let cancelled = false;
    const migrateLocalMessageMedia = async () => {
      const prioritized = collectPrioritizedMediaKeys(
        chat.state,
        projects.filter(project => project.id !== activeId).map(project => project.state),
        firebaseSession.uid,
      );
      const orderedLocalKeys = [...prioritized.activeLocalKeys, ...prioritized.backgroundLocalKeys];
      const candidateKeys = orderedLocalKeys.filter(key => {
        if (migratingLocalMediaKeysRef.current.has(key)) return false;
        const status = localMigrationStatesRef.current[key]?.status;
        return !status || status === 'pending';
      });
      if (!candidateKeys.length) return;

      const replacements = new Map<string, string>();
      for (const localKey of candidateKeys) {
        if (cancelled) return;
        migratingLocalMediaKeysRef.current.add(localKey);
        setLocalMigrationStates(current => ({ ...current, [localKey]: { status: 'uploading' } }));
        try {
          const record = await getLocalMediaRecord(localKey);
          if (!record?.blob) {
            setLocalMigrationStates(current => ({
              ...current,
              [localKey]: {
                status: 'missing-local',
                error: 'Saved on another device or cleared from browser storage. Re-upload to restore.',
              },
            }));
            continue;
          }
          const file = new File([record.blob], record.name || 'media', {
            type: record.mimeType || record.blob.type || 'application/octet-stream',
            lastModified: Date.now(),
          });
          const uploaded = await uploadMediaToR2WithMeta(file, firebaseSession, record.mimeType);
          if (cancelled) return;
          if (uploaded.registryStatus === 'degraded') {
            setRegistryDegradedReason(uploaded.registryWarning ?? 'Media uploaded to R2, but server asset-registry synchronization is degraded.');
          }
          const previewUrl = assetUrlsRef.current[localKey] || (await getLocalMediaObjectUrl(localKey)) || URL.createObjectURL(record.blob);
          setAssetUrls(current => ({ ...current, [uploaded.objectKey]: previewUrl }));
          replacements.set(localKey, uploaded.objectKey);
          setLocalMigrationStates(current => ({
            ...current,
            [localKey]: { status: 'uploaded', objectKey: uploaded.objectKey },
          }));
        } catch (error) {
          const reason = error instanceof Error ? error.message : 'Local media upload failed.';
          setLocalMigrationStates(current => ({
            ...current,
            [localKey]: { status: 'failed', error: reason },
          }));
          console.warn('Local media cloud migration failed for key', localKey, error);
        } finally {
          migratingLocalMediaKeysRef.current.delete(localKey);
        }
      }

      if (cancelled || !replacements.size) return;
      const changedProjects: Project[] = [];
      setProjects(current => current.map(project => {
        const replaced = replaceChatStateMediaKeys(project.state, replacements);
        if (!replaced.changed) return project;
        dirtyProjectIdsRef.current.add(project.id);
        const updatedProject = touchProjectRevision({ ...project, state: replaced.state });
        if (project.id !== activeId) changedProjects.push(updatedProject);
        return updatedProject;
      }));
      const activeReplaced = replaceChatStateMediaKeys(chat.state, replacements);
      if (activeReplaced.changed) {
        lastSyncedChatStateRef.current = activeReplaced.state;
        chat.setFullState(activeReplaced.state);
      }
      for (const backgroundProject of changedProjects) {
        if (cancelled) return;
        try {
          const saveResult = await saveCloudProject(firebaseSession, backgroundProject);
          dirtyProjectIdsRef.current.delete(backgroundProject.id);
          if (saveResult.registryStatus === 'degraded') {
            setRegistryDegradedReason(saveResult.registryWarning ?? 'Project saved, but server asset-registry synchronization is degraded.');
          }
        } catch (error) {
          console.warn('Background migrated project save deferred:', error);
        }
      }
      if (!activeReplaced.changed && !cancelled) {
        setLocalMigrationStates(current => {
          const next = { ...current };
          for (const [localKey, objectKey] of replacements.entries()) {
            next[localKey] = { status: 'synced', objectKey };
          }
          return next;
        });
      }
      notify('Local voice notes and media were synced to your cloud library.');
    };
    void migrateLocalMessageMedia();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projects, chat.state, activeId, firebaseSession, hydrated, cloudReady, migrationRetryNonce]);

  // Keep WhatsApp background video cleanly loaded and synchronized with preview playback.
  useEffect(() => {
    setBackgroundVideoError(null);
  }, [backgroundVideoKey, backgroundVideoSource]);

  useEffect(() => {
    const video = backgroundVideoRef.current;
    if (!video || !backgroundVideoActive || exporting) return;
    if (simActive && !playing) {
      if (!video.paused) video.pause();
      return;
    }
    if (video.paused) {
      void video.play().catch(() => undefined);
    }
  }, [backgroundVideoActive, backgroundVideoSource, simActive, playing, exporting]);

  // Stop any playing voice notes when switching active projects or leaving the editor.
  useEffect(() => {
    stopAllVoiceNotePlayback();
    setPlaying(false);
    setSimActive(false);
    simTimeMsRef.current = 0;
    setSimTimeMs(0);
    setManualVideoViewer(null);
    setActiveImageViewer(null);
  }, [activeId, view]);

  useEffect(() => {
    if (!hydrated) return;
    try {
      if (projects.length) localStorage.setItem(storageKey, JSON.stringify(projects));
      else localStorage.removeItem(storageKey);
    } catch {
      notify('Browser storage is full. Export a backup before continuing.');
    }
  }, [projects, hydrated, storageKey]);

  useEffect(() => {
    if (!hydrated || !firebaseSession) return;
    try {
      if (localWorkspaceProjects.length) localStorage.setItem(LOCAL_PROJECTS_KEY, JSON.stringify(localWorkspaceProjects));
      else localStorage.removeItem(LOCAL_PROJECTS_KEY);
    } catch {
      notify('Local workspace storage is full. Export a backup before continuing.');
    }
  }, [localWorkspaceProjects, hydrated, firebaseSession]);

  useEffect(() => {
    if (!hydrated) return;
    if (!firebaseSession) {
      setLocalWorkspaceProjects(projects);
      return;
    }
    setLocalWorkspaceProjects(current => current.flatMap(localProject => {
      const updated = projects.find(project => project.id === localProject.id);
      return updated ? [updated] : [];
    }));
  }, [projects, firebaseSession, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    if (previousLocalAdvertAssetSignatureRef.current === localAdvertAssetSignature) return;
    previousLocalAdvertAssetSignatureRef.current = localAdvertAssetSignature;
    const timer = window.setTimeout(() => {
      void import('./lib/exportAssetService')
        .then(({ pruneUnusedWorkspaceExportAssets }) => pruneUnusedWorkspaceExportAssets())
        .catch(() => {
          // Cleanup is best-effort; a failure must never affect project persistence or exports.
        });
    }, 400);
    return () => window.clearTimeout(timer);
  }, [hydrated, storageKey, localAdvertAssetSignature]);

  useEffect(() => {
    const container = phoneMessagesRef.current;
    if (!container) return;
    // Defer until React has committed the new message layout. Media dimensions
    // may still change after this pass; the media onLoad handlers below perform
    // a second bottom alignment once the browser knows their intrinsic size.
    const frame = window.requestAnimationFrame(() => {
      container.scrollTop = container.scrollHeight;
    });
    return () => window.cancelAnimationFrame(frame);
  }, [visibleCount, chat.state.messages, typing, outgoingTyping, outgoingDraft]);

  const scrollPhoneConversationToBottom = () => {
    const container = phoneMessagesRef.current;
    if (!container) return;
    window.requestAnimationFrame(() => {
      container.scrollTop = container.scrollHeight;
    });
  };

  // Authoritative single-clock RAF playback loop driven by resolveSimulationStateAtTime.
  // Eliminates premature reactions, premature audio/video playback, and preview/export drift.
  useEffect(() => {
    if (!playing) {
      stopAllVoiceNotePlayback();
      return;
    }
    if (timelineDurationMs <= 0) {
      setPlaying(false);
      return;
    }

    setSimActive(true);
    let rafId = 0;
    let lastTimestamp = performance.now();

    const tick = (now: number) => {
      const deltaMs = Math.min(100, Math.max(0, now - lastTimestamp));
      lastTimestamp = now;
      const next = simTimeMsRef.current + deltaMs;
      if (next >= timelineDurationMs) {
        simTimeMsRef.current = timelineDurationMs;
        setSimTimeMs(timelineDurationMs);
        stopAllVoiceNotePlayback();
        setPlaying(false);
        const finalMessage = chat.state.messages.at(-1);
        setVisibleCount(chat.state.messages.length);
        if (finalMessage?.eventType === 'call') {
          setPhoneScreen('chat');
        } else {
          setPhoneScreen('home');
          setPhoneHomeTab('Chats');
          setSimActive(false);
        }
        return;
      }
      simTimeMsRef.current = next;
      setSimTimeMs(next);
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(rafId);
      stopAllVoiceNotePlayback();
    };
  }, [playing, timelineDurationMs, chat.state.messages]);

  useEffect(() => {
    const container = phoneMessagesRef.current;
    if (!container || !activeSimFrame) return;
    const frame = window.requestAnimationFrame(() => {
      container.scrollTop = container.scrollHeight;
    });
    return () => window.cancelAnimationFrame(frame);
  }, [activeSimFrame?.visibleCount, activeSimFrame?.incomingTyping.active, activeSimFrame?.outgoingTyping.active, activeSimFrame?.outgoingTyping.draft]);

  useEffect(() => {
    const activeScreen = activeSimFrame ? activeSimFrame.phoneScreen : phoneScreen;
    const activeVisible = activeSimFrame ? activeSimFrame.visibleCount : visibleCount;
    const awayFromCurrentChat = (activeScreen === 'home' && phoneHomeTab === 'Chats') || (activeScreen === 'chat' && activePhoneChatId !== 'current');
    if (!awayFromCurrentChat) {
      notificationShownWhileAwayRef.current = false;
      setPhoneNotification('');
      return;
    }
    if (!playing || activeVisible < 1 || chat.state.config.notificationsEnabled === false || notificationShownWhileAwayRef.current) return;
    const message = chat.state.messages[activeVisible - 1];
    if (!message || (message.sender !== 'B' && !message.senderId) || lastNotifiedMessageIdRef.current === message.id) return;

    notificationShownWhileAwayRef.current = true;
    lastNotifiedMessageIdRef.current = message.id;
    const senderName = message.senderId
      ? groupMembers.find(member => member.id === message.senderId)?.name ?? personB.name
      : personB.name;
    setPhoneNotificationSender(senderName);
    setPhoneNotification(message.audioUrl ? 'Voice message' : message.videoUrl ? 'Video message' : message.text || 'New media message');
  }, [activeSimFrame, visibleCount, playing, phoneScreen, phoneHomeTab, activePhoneChatId, chat.state.messages, groupMembers, personB.name, chat.state.config.notificationsEnabled]);
  useEffect(() => {
    if (!phoneNotification) return;
    const timer = window.setTimeout(() => setPhoneNotification(''), 2_500);
    return () => window.clearTimeout(timer);
  }, [phoneNotification]);
  useEffect(() => () => { if (toastTimer.current) clearTimeout(toastTimer.current); }, []);

  const openBrowserProject = (project: BrowserProject) => {
    setBrowserInitialProjectId(project.id);
    setBrowserProjectMenuId(null);
    navigate('browser-editor', project.id);
  };
  const removeBrowserProject = (project: BrowserProject) => {
    setBrowserProjectMenuId(null);
    setPendingDelete({ kind: 'browser', project });
  };
  const openGmailProject = (project: GmailProject) => {
    setActiveGmailId(project.id);
    setGmailProjectMenuId(null);
    navigate('gmail-editor', project.id);
  };
  const createAndOpenGmailProject = async () => {
    const { GMAIL_PROJECTS_KEY, createDefaultGmailProject } = await import('./lib/gmailProject');
    const created = createDefaultGmailProject();
    setGmailProjects(current => {
      const next = [created, ...current];
      localStorage.setItem(GMAIL_PROJECTS_KEY, JSON.stringify(next));
      return next;
    });
    setActiveGmailId(created.id);
    navigate('gmail-editor', created.id);
    notify('Gmail simulation created');
  };
  const updateActiveGmailProject = (updater: (current: GmailProject) => GmailProject) => {
    setGmailProjects(current => {
      const targetId = activeGmailId || current[0]?.id;
      if (!targetId) return current;
      let updatedProject: GmailProject | null = null;
      const next = current.map(item => {
        if (item.id !== targetId) return item;
        updatedProject = updater(item);
        return updatedProject;
      });
      void import('./lib/gmailProject').then(({ GMAIL_PROJECTS_KEY }) => {
        localStorage.setItem(GMAIL_PROJECTS_KEY, JSON.stringify(next));
      });
      if (firebaseSession && updatedProject) {
        const snapshotToSave = updatedProject;
        const saveKey = `${firebaseSession.uid}:${snapshotToSave.id}`;
        const pendingTimer = gmailSaveTimersRef.current.get(saveKey);
        if (pendingTimer !== undefined) window.clearTimeout(pendingTimer);
        const timer = window.setTimeout(() => {
          gmailSaveTimersRef.current.delete(saveKey);
          void import('./services/gmailFirebase')
            .then(({ saveCloudGmailProject }) => saveCloudGmailProject(firebaseSession, snapshotToSave))
            .catch(error => notify(error instanceof Error ? `Could not save Gmail project: ${error.message}` : 'Could not save Gmail project.'));
        }, 800);
        gmailSaveTimersRef.current.set(saveKey, timer);
      }
      return next;
    });
  };
  const removeGmailProject = (project: GmailProject) => {
    setGmailProjectMenuId(null);
    setPendingDelete({ kind: 'gmail', project });
  };
  const [motionOpenAiOnMount, setMotionOpenAiOnMount] = useState(false);
  const openMotionProject = (project: MotionProject) => {
    setMotionOpenAiOnMount(false);
    setActiveMotionId(project.id);
    setMotionProjectMenuId(null);
    navigate('motion-editor', project.id);
  };
  const createAndOpenMotionProject = async (preset: 'aurelia' | 'geo' | 'doc' | 'blank' | 'ai' | 'last-broadcast' = 'aurelia') => {
    if (preset === 'last-broadcast') {
      const existing = motionProjects.find(item => item.id === 'the-last-broadcast');
      if (existing) {
        openMotionProject(existing);
        return;
      }
    }
    const { createMotionProjectByPreset, saveLocalMotionProjects, saveFeaturedMotionProject } = await import('./lib/motion/motionProjectStorage');
    const created = createMotionProjectByPreset(preset === 'ai' ? 'blank' : preset);
    if (preset === 'last-broadcast') {
      void saveFeaturedMotionProject(created);
    }
    setMotionProjects(current => {
      const filtered = preset === 'last-broadcast' ? current.filter(item => item.id !== created.id) : current;
      const next = [created, ...filtered];
      saveLocalMotionProjects(next, firebaseSession?.uid);
      return next;
    });
    if (firebaseSession) {
      if (preset === 'last-broadcast') {
        try {
          const { saveCloudMotionProject } = await import('./services/motionFirebase');
          await saveCloudMotionProject(firebaseSession, created);
          notify('The Last Broadcast saved to your Motion Studio cloud library');
        } catch (error) {
          notify(error instanceof Error ? `The Last Broadcast is saved locally, but cloud sync failed: ${error.message}` : 'The Last Broadcast is saved locally, but cloud sync failed.');
        }
      } else {
        void import('./services/motionFirebase').then(({ saveCloudMotionProject }) => saveCloudMotionProject(firebaseSession, created)).catch(() => undefined);
      }
    }
    setMotionOpenAiOnMount(preset === 'ai');
    setActiveMotionId(created.id);
    navigate('motion-editor', created.id);
    if (preset !== 'last-broadcast') notify(preset === 'ai' ? 'Motion Studio AI director ready' : 'Motion Studio project created');
  };
  const duplicateMotionProject = async (project: MotionProject) => {
    const { duplicateMotionProjectRecord, saveLocalMotionProjects } = await import('./lib/motion/motionProjectStorage');
    const copy = duplicateMotionProjectRecord(project);
    setMotionProjects(current => {
      const next = [copy, ...current];
      saveLocalMotionProjects(next, firebaseSession?.uid);
      return next;
    });
    if (firebaseSession) {
      void import('./services/motionFirebase').then(({ saveCloudMotionProject }) => saveCloudMotionProject(firebaseSession, copy)).catch(() => undefined);
    }
    setMotionProjectMenuId(null);
    openMotionProject(copy);
    notify('Motion project duplicated');
  };
  const updateActiveMotionProject = (nextProject: MotionProject) => {
    setMotionProjects(current => {
      const next = current.some(item => item.id === nextProject.id)
        ? current.map(item => (item.id === nextProject.id ? nextProject : item))
        : [nextProject, ...current];
      void import('./lib/motion/motionProjectStorage').then(({ saveLocalMotionProjects, saveFeaturedMotionProject }) => {
        saveLocalMotionProjects(next, firebaseSession?.uid);
        if (nextProject.id === 'the-last-broadcast') {
          void saveFeaturedMotionProject(nextProject);
        }
      });
      if (firebaseSession) {
        const saveKey = `${firebaseSession.uid}:${nextProject.id}`;
        const pendingTimer = motionSaveTimersRef.current.get(saveKey);
        if (pendingTimer !== undefined) window.clearTimeout(pendingTimer);
        motionSaveTimersRef.current.set(saveKey, window.setTimeout(() => {
          motionSaveTimersRef.current.delete(saveKey);
          void import('./services/motionFirebase')
            .then(({ saveCloudMotionProject }) => saveCloudMotionProject(firebaseSession, nextProject))
            .catch(error => {
              const msg = error instanceof Error ? error.message : '';
              if (!/quota|resource_exhausted|429/i.test(msg)) {
                notify(msg ? `Could not save Motion project: ${msg}` : 'Could not save Motion project.');
              }
            });
        }, 1200));
      }
      return next;
    });
  };
  const removeMotionProject = (project: MotionProject) => {
    setMotionProjectMenuId(null);
    setPendingDelete({ kind: 'motion', project });
  };
  const updateTrackedExportJob = (
    matcher: (item: ClientTrackedExportJob) => boolean,
    updater: (item: ClientTrackedExportJob) => ClientTrackedExportJob,
  ) => setTrackedExportJobs(current => current.map(item => (matcher(item) ? updater(item) : item)));
  const startMotionMp4Export = async (params: {
    project: MotionProject;
    bitrateMbps: import('./lib/exportCanvas').ExportVideoBitrateMbps;
    imageCache: Map<string, HTMLImageElement>;
  }) => {
    if (!firebaseSession) {
      setAuthError('Sign in to export validated H.264/AAC MP4 videos and save them to My Exports.');
      setAuthOpen(true);
      return;
    }
    if (trackedExportJobs.some(job => job.projectId === params.project.id && job.studio === 'motion' && !['completed', 'failed', 'cancelled'].includes(job.phase))) {
      notify('An MP4 export for this project is already running.');
      return;
    }
    const localId = `exp-${uid().slice(0, 10)}`;
    const controller = new AbortController();
    exportAbortMapRef.current.set(localId, controller);
    setTrackedExportJobs(current => [{
      localId, studio: 'motion', projectId: params.project.id, projectTitle: params.project.title,
      phase: 'preparing', stageLabel: 'Preparing Motion Studio renderer…', progressPercent: null,
      elapsedMs: 0, etaSeconds: null, startedAtMs: Date.now(),
    }, ...current]);
    const { executeMotionMp4BackgroundExport } = await import('./services/exportJobService');
    await executeMotionMp4BackgroundExport({
      ...params,
      session: firebaseSession,
      localId,
      controller,
      cleanups: exportMonitorCleanupsRef.current,
      onUpdateJob: updateTrackedExportJob,
      onNotify: notify,
    });
    exportAbortMapRef.current.delete(localId);
  };
  const handleCancelExportJob = (localId: string) => {
    const job = trackedExportJobs.find(item => item.localId === localId);
    if (!job) return;
    exportAbortMapRef.current.get(localId)?.abort();
    exportAbortMapRef.current.delete(localId);
    if (job.serverJobId && firebaseSession) {
      const id = job.serverJobId;
      void import('./services/exportJobService').then(({ cancelServerExportJob, mapServerExportJobToClient }) =>
        cancelServerExportJob(firebaseSession, id).then(updated => updateTrackedExportJob(item => item.localId === localId, item => mapServerExportJobToClient(updated, item))),
      ).catch(() => undefined);
    } else {
      updateTrackedExportJob(item => item.localId === localId, item => ({ ...item, phase: 'cancelled', stageLabel: 'Export cancelled', etaSeconds: null }));
    }
  };
  const handleRetryExportJob = (localId: string) => {
    const job = trackedExportJobs.find(item => item.localId === localId);
    if (!job?.serverJobId || !firebaseSession) return;
    const id = job.serverJobId;
    void import('./services/exportJobService').then(async ({ attachTrackedServerJobMonitor, mapServerExportJobToClient, retryServerExportJob }) => {
      const updated = await retryServerExportJob(firebaseSession, id);
      updateTrackedExportJob(item => item.localId === localId, item => mapServerExportJobToClient(updated, item));
      attachTrackedServerJobMonitor({ localId, serverJob: updated, session: firebaseSession, cleanups: exportMonitorCleanupsRef.current, onUpdateJob: updateTrackedExportJob, onNotify: notify });
    }).catch(error => notify(error instanceof Error ? error.message : 'Could not retry export job.'));
  };
  const handleDismissExportJob = (localId: string) => {
    const job = trackedExportJobs.find(item => item.localId === localId);
    if (job?.serverJobId) {
      exportMonitorCleanupsRef.current.get(job.serverJobId)?.();
      exportMonitorCleanupsRef.current.delete(job.serverJobId);
    }
    setTrackedExportJobs(current => current.filter(item => item.localId !== localId));
  };
  const handleDownloadExportById = (exportId: string) => {
    if (!firebaseSession) { setAuthError('Sign in to download your private MP4 export.'); setAuthOpen(true); return; }
    void import('./services/exportJobService').then(({ triggerAuthorizedExportDownload }) => triggerAuthorizedExportDownload(firebaseSession, exportId)).catch(error => notify(error instanceof Error ? error.message : 'Could not download MP4 export.'));
  };

  const openProject = (project: Project) => {
    setActivePhoneChatId('current');
    setActiveId(project.id);
    lastSyncedChatStateRef.current = project.state;
    chat.setFullState(project.state);
    setSelectedId(project.state.messages[0]?.id ?? '');
    setVisibleCount(project.state.messages.length); setPlaying(false); setPhoneScreen('chat'); navigate('editor', project.id);
  };

  const duplicateProject = (project: Project) => {
    const now = new Date().toISOString();
    const copy: Project = {
      ...project,
      id: uid(),
      title: (project.title + ' copy').slice(0, 120),
      state: {
        ...project.state,
        config: {
          ...project.state.config,
          personA: { ...project.state.config.personA },
          personB: { ...project.state.config.personB },
        },
        messages: project.state.messages.map(message => ({ ...message, id: uid() })),
      },
      createdAt: now,
      updatedAt: now,
      revision: 1,
      origin: 'duplicated',
    };
    dirtyProjectIdsRef.current.add(copy.id);
    setProjects(current => [copy, ...current]);
    setProjectMenuId(null);
    openProject(copy);
    notify('Project duplicated');
  };

  const removeProject = (project: Project) => {
    setProjectMenuId(null);
    setPendingDelete({ kind: 'whatsapp', project });
  };

  const confirmPendingDelete = async () => {
    if (!pendingDelete || deleteBusy) return;
    setDeleteBusy(true);
    try {
      if (pendingDelete.kind === 'motion') {
        const project = pendingDelete.project;
        const [{ saveLocalMotionProjects }, { deleteCloudMotionProject }] = await Promise.all([
          import('./lib/motion/motionProjectStorage'),
          import('./services/motionFirebase'),
        ]);
        if (firebaseSession) {
          try {
            await deleteCloudMotionProject(firebaseSession, project.id);
          } catch (error) {
            notify(error instanceof Error ? error.message : 'Could not delete the cloud Motion project.');
            return;
          }
        }
        setMotionProjects(current => {
          const remaining = current.filter(item => item.id !== project.id);
          saveLocalMotionProjects(remaining, firebaseSession?.uid);
          return remaining;
        });
        if (activeMotionId === project.id) setActiveMotionId('');
        setPendingDelete(null);
        notify('Motion Studio project deleted (saved MP4 exports remain in My Exports)');
        return;
      }

      if (pendingDelete.kind === 'gmail') {
        const project = pendingDelete.project;
        const [{ GMAIL_PROJECTS_KEY, parseGmailProjects }, { deleteCloudGmailProject }] = await Promise.all([
          import('./lib/gmailProject'), import('./services/gmailFirebase'),
        ]);
        if (firebaseSession) {
          try {
            await deleteCloudGmailProject(firebaseSession, project.id);
          } catch (error) {
            notify(error instanceof Error ? error.message : 'Could not delete the cloud Gmail project.');
            return;
          }
        }
        setGmailProjects(current => current.filter(item => item.id !== project.id));
        if (activeGmailId === project.id) setActiveGmailId('');
        const remainingLocal = parseGmailProjects(localStorage.getItem(GMAIL_PROJECTS_KEY)).filter(item => item.id !== project.id);
        if (remainingLocal.length) localStorage.setItem(GMAIL_PROJECTS_KEY, JSON.stringify(remainingLocal));
        else localStorage.removeItem(GMAIL_PROJECTS_KEY);
        setPendingDelete(null);
        notify('Gmail simulation deleted');
        return;
      }

      if (pendingDelete.kind === 'browser') {
        const project = pendingDelete.project;
        const [{ BROWSER_PROJECTS_KEY, parseBrowserProjects }, { deleteCloudBrowserProject }] = await Promise.all([
          import('./lib/browserProject'), import('./services/browserFirebase'),
        ]);
        if (firebaseSession) {
          try {
            await deleteCloudBrowserProject(firebaseSession, project.id);
          } catch (error) {
            notify(error instanceof Error ? error.message : 'Could not delete the cloud browser project.');
            return;
          }
        }
        setBrowserProjects(current => current.filter(item => item.id !== project.id));
        if (browserInitialProjectId === project.id) setBrowserInitialProjectId('');
        const remainingLocal = parseBrowserProjects(localStorage.getItem(BROWSER_PROJECTS_KEY)).projects.filter(item => item.id !== project.id);
        if (remainingLocal.length) localStorage.setItem(BROWSER_PROJECTS_KEY, JSON.stringify(remainingLocal));
        else localStorage.removeItem(BROWSER_PROJECTS_KEY);
        setPendingDelete(null);
        notify('Browser project deleted');
        return;
      }

      const project = pendingDelete.project;
      if (firebaseSession) {
        try {
          await deleteCloudProject(firebaseSession, project.id);
        } catch (error) {
          notify(error instanceof Error ? error.message : 'Could not delete the cloud project.');
          return;
        }
      }
      dirtyProjectIdsRef.current.delete(project.id);
      const remaining = projects.filter(item => item.id !== project.id);
      setProjects(remaining);
      setPendingDelete(null);
      if (activeId === project.id) {
        if (remaining[0]) openProject(remaining[0]);
        else {
          setActiveId('');
          const emptyState = { ...demoState, messages: [] };
          lastSyncedChatStateRef.current = emptyState;
          chat.setFullState(emptyState);
          setSelectedId('');
          setVisibleCount(0);
          setPlaying(false);
          navigate('overview');
        }
      }
      notify('Project deleted');
    } finally {
      setDeleteBusy(false);
    }
  };
  const createProject = (template?: ChatState, templateName?: string) => {
    const id = uid();
    const now = new Date().toISOString();
    const state: ChatState = template
      ? {
          ...template,
          config: {
            ...template.config,
            personA: { ...template.config.personA },
            personB: { ...template.config.personB },
          },
          messages: template.messages.map(message => ({ ...message, id: uid() })),
        }
      : { ...demoState, messages: [] };
    const project: Project = {
      id,
      title: templateName ? templateName + ' template' : 'Untitled conversation',
      state,
      exportSettings: DEFAULT_EXPORT_PROJECT_SETTINGS,
      createdAt: now,
      updatedAt: now,
      revision: 1,
      origin: 'user',
    };
    dirtyProjectIdsRef.current.add(id);
    setProjects(current => [project, ...current]);
    setActivePhoneChatId('current');
    setActiveId(id);
    lastSyncedChatStateRef.current = state;
    chat.setFullState(state);
    setSelectedId(state.messages[0]?.id ?? '');
    setVisibleCount(state.messages.length); setPlaying(false); setPhoneScreen('chat'); setModal(null); navigate('editor', id);
    notify(templateName ? 'Template added to your projects' : 'New project created');
  };
  const addMessage = () => {
    const message: Message = { id: uid(), sender: 'A', text: 'Write your next message...', timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false }), isRead: true, delayMs: 4000 };
    chat.setFullState({ ...chat.state, messages: [...chat.state.messages, message] });
    setSelectedId(message.id); setVisibleCount(chat.state.messages.length + 1); notify('Message added');
  };
  const addCallEvent = (direction: 'incoming' | 'outgoing', outcome: 'completed' | 'missed' = 'completed') => {
    const incoming = direction === 'incoming';
    const missed = incoming && outcome === 'missed';
    const message: Message = {
      id: uid(),
      sender: incoming ? 'B' : 'A',
      text: missed ? 'Missed voice call' : 'Voice call',
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false }),
      isRead: true,
      delayMs: 3_200,
      eventType: 'call',
      callType: 'voice',
      callOutcome: missed ? 'missed' : 'completed',
      callDurationSeconds: missed ? 0 : incoming ? 23 : 36,
      callDisplayMode: 'duration',
    };
    chat.setFullState({ ...chat.state, config: { ...chat.state.config, callHistory: [{ id: message.id, type: 'voice', direction, outcome: missed ? 'missed' : 'completed', createdAt: new Date().toISOString(), durationSeconds: missed ? 0 : message.callDurationSeconds ?? 0 }, ...callHistory].slice(0, 100) }, messages: [...chat.state.messages, message] });
    setSelectedId(message.id);
    setVisibleCount(chat.state.messages.length + 1);
    notify(missed ? 'Incoming missed call added' : incoming ? 'Incoming voice call added' : 'Outgoing voice call added');
  };
  const addChatListEntry = () => {
    if (chatListEntries.length >= 11) { notify('The chat list supports up to 12 chats, including this conversation.'); return; }
    const now = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
    const entryId = uid();
    const messages: Message[] = [
      { id: uid(), sender: 'B', text: 'Hey! Just checking in.', timestamp: now, isRead: true, delayMs: 3200 },
      { id: uid(), sender: 'A', text: 'Good to hear from you.', timestamp: now, isRead: true, delayMs: 2800 },
    ];
    chat.updateConfig({
      chatListEntries: [...chatListEntries, { id: entryId, name: 'New contact', preview: messages.at(-1)?.text ?? 'Start a conversation', isGroup: false, messages, participantNames: ['New contact'], unreadCount: 0, lastMessageTime: now }],
    });
    setPhoneSearch('');
    setChatFilter('All');
    setPhoneHomeTab('Chats');
    setPhoneScreen('home');
    notify('A new independent chat was added to this project.');
  };
  const updateChatListEntry = (id: string, updates: Partial<import('./types').ChatListEntry>) => {
    chat.updateConfig({ chatListEntries: chatListEntries.map(entry => entry.id === id ? { ...entry, ...updates } : entry) });
  };
  const removeChatListEntry = (id: string) => {
    chat.updateConfig({ chatListEntries: chatListEntries.filter(entry => entry.id !== id) });
    if (activePhoneChatId === id) setActivePhoneChatId('current');
  };
  const addGroupMember = () => {
    if (groupMembers.length >= 6) { notify('A group can contain up to 8 participants.'); return; }
    const palette = ['#e8e0f7', '#dcebf5', '#f7e8d8', '#e5e8d2', '#f3dfe5', '#dcece7'];
    const nextMember = { id: uid(), name: 'New participant', avatar: 'NP', avatarColor: palette[groupMembers.length % palette.length] };
    chat.updateConfig({ isGroupChat: true, groupName: chat.state.config.groupName?.trim() || 'New group', groupMembers: [...groupMembers, nextMember] });
    notify('Group participant added');
  };
  const updateGroupMember = (id: string, updates: Partial<import('./types').GroupMember>) => {
    chat.updateConfig({ groupMembers: groupMembers.map(member => member.id === id ? { ...member, ...updates } : member) });
  };
  const openStatusComposer = () => { setStatusDraft(''); setStatusSender('A'); setStatusColor('#075e54'); setModal('status'); };
  const saveStatus = () => {
    const text = statusDraft.trim();
    if (!text) { notify('Write a status update first.'); return; }
    const isBaseParticipant = statusSender === 'A' || statusSender === 'B';
    const status: StatusUpdate = {
      id: uid(),
      sender: statusSender === 'A' ? 'A' : 'B',
      ...(isBaseParticipant ? {} : { senderId: statusSender }),
      text,
      createdAt: new Date().toISOString(),
      backgroundColor: statusColor,
      viewed: false,
    };
    chat.updateConfig({ statusUpdates: [status, ...statusUpdates].slice(0, 50) });
    setModal(null);
    notify('Status update added');
  };
  const openStatus = (id: string) => {
    chat.updateConfig({ statusUpdates: statusUpdates.map(status => status.id === id ? { ...status, viewed: true } : status) });
    setActiveStatusId(id);
  };
  const startCall = (type: 'voice' | 'video') => {
    setCallStartedAt(Date.now());
    setCallMuted(false);
    setCallCameraEnabled(true);
    setCallScreen(type);
  };
  const endCall = () => {
    if (callScreen) {
      const durationSeconds = callStartedAt ? Math.max(1, Math.round((Date.now() - callStartedAt) / 1000)) : 1;
      const record: CallRecord = { id: uid(), type: callScreen, direction: 'outgoing', outcome: 'completed', createdAt: new Date().toISOString(), durationSeconds };
      appendPhoneConversationItem({ id: record.id, sender: 'A', text: `${callScreen === 'video' ? 'Video' : 'Voice'} call · ${formatCallDuration(durationSeconds)}`, timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false }), isRead: true, delayMs: 3_200, eventType: 'call', callType: callScreen, callDurationSeconds: durationSeconds, callDisplayMode: 'calling' }, { callHistory: [record, ...callHistory].slice(0, 100) });
    }
    setCallScreen(null);
    setCallStartedAt(null);
  };
  const removeGroupMember = (id: string) => {
    const remaining = groupMembers.filter(member => member.id !== id);
    chat.setFullState({
      ...chat.state,
      config: { ...chat.state.config, groupName: remaining.length ? chat.state.config.groupName : undefined, groupMembers: remaining, statusUpdates: (chat.state.config.statusUpdates ?? []).map(status => status.senderId === id ? { ...status, sender: 'B', senderId: undefined } : status) },
      messages: chat.state.messages.map(message => message.senderId === id ? { ...message, sender: 'B', senderId: undefined } : message),
    });
    notify('Group participant removed');
  };
  const updateSelected = (updates: Partial<Message>) => {
    if (!selected) return;
    chat.updateMessage(selected.id, updates);
    if (selected.eventType === 'call' && (updates.sender !== undefined || updates.senderId !== undefined || updates.callOutcome !== undefined || updates.callDurationSeconds !== undefined || updates.callType !== undefined)) {
      const sender = updates.sender ?? selected.sender;
      const senderId = Object.prototype.hasOwnProperty.call(updates, 'senderId') ? updates.senderId : selected.senderId;
      const direction = sender === 'A' && !senderId ? 'outgoing' : 'incoming';
      const outcome = updates.callOutcome ?? selected.callOutcome ?? 'completed';
      const durationSeconds = outcome === 'missed' ? 0 : updates.callDurationSeconds ?? selected.callDurationSeconds ?? 0;
      const existing = callHistory.some(record => record.id === selected.id);
      const nextRecord: CallRecord = { id: selected.id, type: updates.callType ?? selected.callType ?? 'voice', direction, outcome, createdAt: new Date().toISOString(), durationSeconds };
      chat.updateConfig({ callHistory: existing ? callHistory.map(record => record.id === selected.id ? nextRecord : record) : [nextRecord, ...callHistory].slice(0, 100) });
    }
  };
  const updatePhoneMessageReaction = (messageId: string, reaction?: string) => {
    const updates = { reaction, reactionDelayMs: reaction ? 900 : undefined };
    if (activePhoneChatId === 'current') {
      chat.updateMessage(messageId, updates);
    } else {
      chat.updateConfig({
        chatListEntries: chatListEntries.map(entry => entry.id === activePhoneChatId
          ? { ...entry, messages: (entry.messages ?? []).map(message => message.id === messageId ? { ...message, ...updates } : message) }
          : entry),
      });
    }
    setPhoneReactionTarget(null);
  };
  const appendPhoneConversationItem = (message: Message, configUpdates: Partial<ChatState['config']> = {}) => {
    if (activePhoneChatId !== 'current') {
      const targetMessages = chatListEntries.find(entry => entry.id === activePhoneChatId)?.messages ?? [];
      chat.updateConfig({ ...configUpdates, chatListEntries: chatListEntries.map(entry => entry.id === activePhoneChatId
        ? { ...entry, preview: message.audioUrl ? 'Voice message' : message.text, lastMessageTime: message.timestamp, messages: [...(entry.messages ?? []), message] }
        : entry) });
      setVisibleCount(targetMessages.length + 1);
      return;
    }
    const messages = [...chat.state.messages, message];
    chat.setFullState({ ...chat.state, config: { ...chat.state.config, ...configUpdates }, messages });
    setSelectedId(message.id);
    setVisibleCount(messages.length);
  };
  const markPhoneVoiceNotePlayed = (messageId: string) => {
    if (activePhoneChatId === 'current') { chat.updateMessage(messageId, { audioPlayed: true, isRead: true }); return; }
    chat.updateConfig({ chatListEntries: chatListEntries.map(entry => {
      if (entry.id !== activePhoneChatId) return entry;
      const messages = (entry.messages ?? []).map(message => message.id === messageId ? { ...message, audioPlayed: true, isRead: true } : message);
      return { ...entry, messages };
    }) });
  };
  const cacheUploadedMediaPreview = (objectKey: string, blob: Blob) => {
    const previewUrl = URL.createObjectURL(blob);
    setAssetUrls(current => ({ ...current, [objectKey]: previewUrl }));
    setAssetErrors(current => {
      if (!(objectKey in current)) return current;
      const next = { ...current };
      delete next[objectKey];
      return next;
    });
  };

  const persistLocalOrCloudMedia = async (file: File, mimeType: string): Promise<string> => {
    if (firebaseSession) {
      const uploaded = await uploadMediaToR2WithMeta(file, firebaseSession, mimeType);
      if (uploaded.registryStatus === 'degraded') {
        setRegistryDegradedReason(uploaded.registryWarning ?? 'Media uploaded to R2, but server asset-registry synchronization is degraded.');
      }
      cacheUploadedMediaPreview(uploaded.objectKey, file);
      return uploaded.objectKey;
    }
    const stored = await saveLocalMediaBlob(file, file.name, mimeType);
    if (isLocalMediaKey(stored.key)) {
      setAssetUrls(current => ({ ...current, [stored.key]: stored.objectUrl }));
    }
    return stored.key;
  };

  const sendPhoneVoiceNote = async (blob: Blob, durationSeconds: number, recordedWaveform: number[]) => {
    if (view !== 'editor') throw new Error('Open a conversation before sending a voice note.');
    if (blob.size > 25 * 1024 * 1024) throw new Error('Voice notes must be smaller than 25 MB.');
    setUploadBusy(true);
    try {
      const mimeType = (blob.type.split(';')[0] || 'audio/webm') as Message['audioMimeType'];
      const extension = ({ 'audio/webm': 'webm', 'audio/ogg': 'ogg', 'audio/mp4': 'm4a', 'audio/mpeg': 'mp3', 'audio/wav': 'wav', 'audio/aac': 'aac' } as const)[mimeType ?? 'audio/webm'];
      const file = new File([blob], 'voice-note-' + Date.now() + '.' + extension, { type: mimeType });
      const audioUrl = await persistLocalOrCloudMedia(file, mimeType ?? 'audio/webm');
      const waveform = recordedWaveform.length ? recordedWaveform : await extractAudioWaveform(blob, 40);
      const message: Message = { id: uid(), sender: 'A', text: '', messageType: 'voice_note', audioUrl, audioMimeType: mimeType, audioWaveform: waveform, duration: Math.max(1, durationSeconds), timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false }), isRead: true, audioPlayed: false, delayMs: 0 };
      appendPhoneConversationItem(message);
      setOutgoingDraft('');
      setPlaying(false);
      setSimActive(false);
      setPhoneScreen('chat');
      notify(firebaseSession ? 'Voice note sent and saved to your media library.' : 'Voice note sent in this conversation.');
    } finally { setUploadBusy(false); }
  };

  const handleAddStagedVoiceNote = async (payload: StagedVoiceNotePayload) => {
    setUploadBusy(true);
    try {
      const audioUrl = await persistLocalOrCloudMedia(payload.file, payload.mimeType);
      const message: Message = {
        id: uid(),
        sender: payload.sender,
        senderId: payload.senderId,
        text: '',
        messageType: 'voice_note',
        audioUrl,
        audioMimeType: payload.mimeType,
        audioWaveform: payload.waveform,
        audioTranscript: payload.transcript,
        duration: Math.max(1, payload.duration),
        audioPlayed: false,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false }),
        isRead: true,
        delayMs: 2_000,
      };
      appendPhoneConversationItem(message);
      setPlaying(false);
      setSimActive(false);
      setPhoneScreen('chat');
      notify(payload.sender === 'A' ? 'Outgoing voice note added to conversation.' : 'Incoming voice note added to conversation.');
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Could not add voice note.');
    } finally {
      setUploadBusy(false);
    }
  };

  const handleAddStagedVideoMessage = async (payload: StagedVideoPayload) => {
    setUploadBusy(true);
    try {
      const videoUrl = await persistLocalOrCloudMedia(payload.file, payload.mimeType);
      const defaultViewerMs = Math.min(12_000, Math.max(2_000, Math.round(payload.duration * 1_000)));
      const message: Message = {
        id: uid(),
        sender: payload.sender,
        senderId: payload.senderId,
        text: payload.caption,
        videoUrl,
        videoThumbnailUrl: payload.thumbnailDataUrl,
        videoWidth: payload.width,
        videoHeight: payload.height,
        videoMimeType: payload.mimeType,
        duration: Math.max(1, payload.duration),
        videoViewerDelayMs: 1_000,
        videoViewerDurationMs: defaultViewerMs,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false }),
        isRead: true,
        delayMs: 2_200,
      };
      appendPhoneConversationItem(message);
      setPlaying(false);
      setSimActive(false);
      setPhoneScreen('chat');
      notify(payload.sender === 'A' ? 'Outgoing video message added.' : 'Incoming video message added.');
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Could not add video message.');
    } finally {
      setUploadBusy(false);
    }
  };

  const replaceSelectedVideoThumbnail = async (file?: File) => {
    if (!file || !selected) return;
    setUploadBusy(true);
    try {
      const videoThumbnailUrl = await createCompactThumbnailDataUrl(file);
      updateSelected({ videoThumbnailUrl });
      notify('Video thumbnail updated.');
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Could not update video thumbnail.');
    } finally {
      setUploadBusy(false);
    }
  };

  const replaceSelectedImage = async (file?: File) => {
    if (!file || !selected) return;
    if (!file.type.startsWith('image/')) { notify('Choose an image file.'); return; }
    if (!firebaseSession && file.size > 3 * 1024 * 1024) { notify('For local preview, choose an image under 3 MB.'); return; }
    setUploadBusy(true);
    try {
      let imageUrl: string;
      if (firebaseSession) {
        const uploaded = await uploadMediaToR2WithMeta(file, firebaseSession, file.type);
        if (uploaded.registryStatus === 'degraded') {
          setRegistryDegradedReason(uploaded.registryWarning ?? 'Image uploaded to R2, but server asset-registry synchronization is degraded.');
        }
        imageUrl = uploaded.objectKey;
        cacheUploadedMediaPreview(imageUrl, file);
      }
      else imageUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => typeof reader.result === 'string' ? resolve(reader.result) : reject(new Error('Could not read this image.'));
        reader.onerror = () => reject(new Error('Could not read this image.'));
        reader.readAsDataURL(file);
      });
      updateSelected({ imageUrl, text: selected.text, imageViewerDelayMs: selected.imageViewerDelayMs ?? 2_000, imageViewerDurationMs: selected.imageViewerDurationMs ?? 1_800 });
      notify('Conversation image replaced.');
    } catch (error) { notify(error instanceof Error ? error.message : 'Image replacement failed.'); }
    finally { setUploadBusy(false); }
  };

  const uploadSelectedImage = async (file?: File) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) { notify('Choose an image file.'); return; }
    if (!firebaseSession) {
      if (file.size > 3 * 1024 * 1024) { notify('For local preview, choose an image under 3 MB. Sign in for larger private uploads.'); return; }
      setUploadBusy(true);
      try {
        const dataUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => typeof reader.result === 'string' ? resolve(reader.result) : reject(new Error('Could not read this image.'));
          reader.onerror = () => reject(new Error('Could not read this image.'));
          reader.readAsDataURL(file);
        });
        appendPhoneConversationItem({ id: uid(), sender: 'A', text: '', imageUrl: dataUrl, imageViewerDelayMs: 2_000, imageViewerDurationMs: 1_800, timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false }), isRead: true, delayMs: 3_200 });
        notify('Image added as a new conversation item.');
      } catch (error) {
        notify(error instanceof Error ? error.message : 'Image upload failed.');
      } finally {
        setUploadBusy(false);
      }
      return;
    }
    setUploadBusy(true);
    try {
      const uploaded = await uploadMediaToR2WithMeta(file, firebaseSession, file.type);
      if (uploaded.registryStatus === 'degraded') {
        setRegistryDegradedReason(uploaded.registryWarning ?? 'Image uploaded to R2, but server asset-registry synchronization is degraded.');
      }
      const objectKey = uploaded.objectKey;
      cacheUploadedMediaPreview(objectKey, file);
      appendPhoneConversationItem({ id: uid(), sender: 'A', text: '', imageUrl: objectKey, imageViewerDelayMs: 2_000, imageViewerDurationMs: 1_800, timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false }), isRead: true, delayMs: 3_200 });
      notify('Image uploaded and added as a new conversation item.');
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Image upload failed.');
    } finally {
      setUploadBusy(false);
    }
  };

  const uploadSelectedVideo = async (file?: File) => {
    if (!file) return;
    if (!selected) { notify('Select a message before attaching a video.'); return; }
    const check = validateVideoFile(file);
    if (!check.ok) { notify(check.error); return; }
    setUploadBusy(true);
    try {
      const [videoUrl, meta] = await Promise.all([
        persistLocalOrCloudMedia(file, check.mimeType),
        extractVideoMetadata(file).catch(() => ({ duration: 1, width: 720, height: 1280, thumbnailDataUrl: undefined })),
      ]);
      const defaultViewerMs = Math.min(12_000, Math.max(2_000, Math.round(meta.duration * 1_000)));
      updateSelected({
        videoUrl,
        videoThumbnailUrl: meta.thumbnailDataUrl,
        videoWidth: meta.width,
        videoHeight: meta.height,
        videoMimeType: check.mimeType,
        duration: meta.duration,
        videoViewerDelayMs: selected.videoViewerDelayMs ?? 1_000,
        videoViewerDurationMs: selected.videoViewerDurationMs ?? defaultViewerMs,
      });
      notify(firebaseSession ? 'Video uploaded securely to your media library.' : 'Video attached and saved on this device.');
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Video attachment failed.');
    } finally {
      setUploadBusy(false);
    }
  };

  const uploadSelectedBackgroundVideo = async (file?: File) => {
    if (!file) return;
    const check = validateVideoFile(file);
    if (!check.ok) { notify(check.error); return; }
    setUploadBusy(true);
    setBackgroundVideoError(null);
    try {
      // Validate browser playability before activating so broken codecs surface immediately.
      await extractVideoMetadata(file, 160);
      const backgroundVideo = await persistLocalOrCloudMedia(file, check.mimeType);
      chat.updateConfig({ backgroundVideo, isBackgroundVideoActive: true });
      notify(firebaseSession ? 'Background video uploaded to private media storage.' : 'Background video added and saved on this device.');
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Background video upload failed.';
      setBackgroundVideoError(msg);
      notify(msg);
    } finally {
      setUploadBusy(false);
    }
  };

  const uploadSelectedAudio = async (file?: File) => {
    if (!file) return;
    if (!selected) { notify('Select a message before attaching a voice note.'); return; }
    const check = validateAudioFile(file);
    if (!check.ok) { notify(check.error); return; }
    setUploadBusy(true);
    try {
      const audioUrl = await persistLocalOrCloudMedia(file, check.mimeType);
      const objectUrl = URL.createObjectURL(file);
      const duration = await new Promise<number>(resolve => {
        const audio = new Audio(); audio.preload = 'metadata';
        const timeout = window.setTimeout(() => { URL.revokeObjectURL(objectUrl); resolve(1); }, 8_000);
        audio.onloadedmetadata = () => { window.clearTimeout(timeout); const value = Number.isFinite(audio.duration) ? Math.max(1, Math.round(audio.duration)) : 1; URL.revokeObjectURL(objectUrl); resolve(value); };
        audio.onerror = () => { window.clearTimeout(timeout); URL.revokeObjectURL(objectUrl); resolve(1); };
        audio.src = objectUrl;
      });
      const waveform = await extractAudioWaveform(file, 40);
      updateSelected({ text: '', messageType: 'voice_note', audioUrl, audioMimeType: check.mimeType, audioWaveform: waveform, duration: duration || selected.duration || 1, audioPlayed: false });
      notify(firebaseSession ? 'Voice note uploaded to your private media library.' : 'Voice note added and saved on this device.');
    } catch (error) { notify(error instanceof Error ? error.message : 'Audio attachment failed.'); }
    finally { setUploadBusy(false); }
  };
  const uploadSelectedFile = async (file?: File) => {
    if (!file) return;
    if (!selected) { notify('Select a message before attaching a PDF.'); return; }
    if (!firebaseSession) {
      setAuthError('Sign in to upload PDF attachments to your private media library.');
      setAuthOpen(true);
      return;
    }
    if (file.type !== 'application/pdf') { notify('Only PDF attachments are supported right now.'); return; }
    setUploadBusy(true);
    try {
      const uploaded = await uploadMediaToR2WithMeta(file, firebaseSession, 'application/pdf');
      if (uploaded.registryStatus === 'degraded') {
        setRegistryDegradedReason(uploaded.registryWarning ?? 'PDF uploaded to R2, but server asset-registry synchronization is degraded.');
      }
      cacheUploadedMediaPreview(uploaded.objectKey, file);
      updateSelected({
        fileUrl: uploaded.objectKey,
        fileName: file.name.slice(0, 200),
        fileMimeType: 'application/pdf',
        fileSize: file.size,
      });
      notify('PDF uploaded securely to your media library.');
    } catch (error) {
      notify(error instanceof Error ? error.message : 'PDF upload failed.');
    } finally {
      setUploadBusy(false);
    }
  };

  const attachLibraryAsset = (asset: (typeof libraryAssets)[number]) => {
    if (!selected || !active) { notify('Open a project and select a message before reusing media.'); return; }
    const ownerPrefix = firebaseSession ? 'users/' + firebaseSession.uid + '/' : '';
    if (asset.key.startsWith('users/') && (!firebaseSession || !asset.key.startsWith(ownerPrefix))) {
      notify('Sign in with the account that owns this private asset to reuse it.');
      return;
    }
    if (asset.kind === 'image') updateSelected({ imageUrl: asset.key });
    else if (asset.kind === 'video') updateSelected({ videoUrl: asset.key });
    else if (asset.kind === 'audio') updateSelected({ text: '', messageType: 'voice_note', audioUrl: asset.key, duration: asset.duration, audioPlayed: false });
    else updateSelected({
      fileUrl: asset.key,
      fileName: asset.description,
      fileMimeType: 'application/pdf',
      fileSize: asset.size,
    });
    navigate('editor');
    notify('Media attached to the selected message.');
  };

  const chooseFileAttachment = () => {
    if (!selected) { notify('Select a message before attaching a PDF.'); return; }
    if (!firebaseSession) {
      setAuthError('Sign in to upload PDF attachments to your private media library.');
      setAuthOpen(true);
      return;
    }
    fileInputRef.current?.click();
  };

  const stopVoiceRecording = () => {
    const recorder = recorderRef.current;
    if (recorder && recorder.state !== 'inactive') recorder.stop();
  };

  const startVoiceRecording = async () => {
    if (view !== 'editor') { notify('Open a conversation before recording a voice note.'); return; }
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      notify('Voice recording is not supported in this browser.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = ['audio/webm;codecs=opus', 'audio/ogg;codecs=opus', 'audio/webm', 'audio/ogg', 'audio/mp4']
        .find(type => MediaRecorder.isTypeSupported(type));
      if (!mimeType) {
        stream.getTracks().forEach(track => track.stop());
        notify('This browser does not support a compatible voice recording format.');
        return;
      }
      const recorder = new MediaRecorder(stream, { mimeType });
      const chunks: BlobPart[] = [];
      const startedAt = Date.now();
      recorder.ondataavailable = event => { if (event.data.size) chunks.push(event.data); };
      recorder.onerror = () => notify('Voice recording failed. Please try again.');
      recorder.onstop = async () => {
        stream.getTracks().forEach(track => track.stop());
        recordingStreamRef.current = null;
        recorderRef.current = null;
        setRecording(false);
        if (!chunks.length) { notify('No audio was captured. Try recording again.'); return; }
        setUploadBusy(true);
        try {
          const normalizedType = recorder.mimeType.split(';')[0] || 'audio/webm';
          const extension = normalizedType === 'audio/ogg' ? 'ogg' : normalizedType === 'audio/mp4' ? 'm4a' : 'webm';
          const blob = new Blob(chunks, { type: normalizedType });
          const file = new File([blob], 'voice-note-' + Date.now() + '.' + extension, { type: normalizedType });
          let audioUrl: string;
          if (firebaseSession) {
            const uploaded = await uploadMediaToR2WithMeta(file, firebaseSession, normalizedType);
            if (uploaded.registryStatus === 'degraded') {
              setRegistryDegradedReason(uploaded.registryWarning ?? 'Voice note uploaded to R2, but server asset-registry synchronization is degraded.');
            }
            audioUrl = uploaded.objectKey;
            cacheUploadedMediaPreview(audioUrl, file);
          } else {
            if (blob.size > 3 * 1024 * 1024) throw new Error('Local voice notes must be under 3 MB. Sign in for private uploads up to 25 MB.');
            audioUrl = await new Promise<string>((resolve, reject) => {
              const reader = new FileReader();
              reader.onload = () => typeof reader.result === 'string' ? resolve(reader.result) : reject(new Error('Could not read this voice note.'));
              reader.onerror = () => reject(new Error('Could not read this voice note.'));
              reader.readAsDataURL(blob);
            });
          }
          const waveform = await extractAudioWaveform(blob, 40);
          const message: Message = {
            id: uid(),
            sender: 'A',
            text: '',
            messageType: 'voice_note',
            audioUrl,
            audioMimeType: normalizedType as Message['audioMimeType'],
            audioWaveform: waveform,
            audioPlayed: false,
            duration: Math.max(1, Math.round((Date.now() - startedAt) / 1000)),
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false }),
            isRead: true,
            delayMs: 0,
          };
          appendPhoneConversationItem(message);
          notify(firebaseSession ? 'Voice note sent and saved to your media library.' : 'Voice note sent as a new conversation message.');
        } catch (error) {
          notify(error instanceof Error ? error.message : 'Voice note upload failed.');
        } finally {
          setUploadBusy(false);
        }
      };
      recorderRef.current = recorder;
      recordingStreamRef.current = stream;
      recorder.start(250);
      setRecording(true);
      notify('Recording started. Stop when your voice note is ready.');
    } catch (error) {
      recordingStreamRef.current?.getTracks().forEach(track => track.stop());
      recordingStreamRef.current = null;
      notify(error instanceof Error ? error.message : 'Microphone access was not available.');
    }
  };

  const moveMessage = (direction: -1 | 1) => {
    if (!selected) return;
    const index = chat.state.messages.findIndex(message => message.id === selected.id);
    const target = index + direction;
    if (target < 0 || target >= chat.state.messages.length) return;
    const messages = [...chat.state.messages]; [messages[index], messages[target]] = [messages[target], messages[index]];
    chat.setFullState({ ...chat.state, messages });
  };
  const downloadJson = () => {
    const blob = new Blob([JSON.stringify(chat.state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob); const anchor = document.createElement('a');
    anchor.href = url; anchor.download = `${(active?.title ?? 'conversation').toLowerCase().replace(/[^a-z0-9]+/g, '-')}.json`;
    anchor.click(); URL.revokeObjectURL(url); notify('Project JSON exported');
  };

  const exportPng = async () => {
    const phone = phoneRef.current;
    if (!phone || pngBusy || webmBusy || mp4Busy || gifBusy) return;
    const previousCount = visibleCount;
    let advertMedia: ExportAdvertMedia = null;
    setPngBusy(true);
    setPlaying(false);
    setVisibleCount(chat.state.messages.length);
    try {
      await Promise.all([import('./whatsapp.css'), import('./components/WhatsAppKeyboard')]);
      const { default: html2canvas } = await import('html2canvas');
      await waitForSceneRenderReadiness(phone);
      const dimensions = getExportCanvasDimensions(exportSettings.ratio, exportSettings.resolution);
      // Rasterise the DOM at a practical density, then upscale into the final
      // composition canvas. Capturing every intermediate video frame at 4K
      // device scale makes background-video exports exceed browser test and
      // real-world rendering timeouts without improving the final layout.
      const captureScale = Math.min(2.25, getExportCaptureScale(
        phone.offsetWidth,
        phone.offsetHeight,
        dimensions.width,
        dimensions.height,
        exportSettings.composition,
      ));
      const frame = await capturePhoneFrame(phone, html2canvas, captureScale, exportSettings.composition.frameMode);
      const canvas = document.createElement('canvas');
      canvas.width = dimensions.width;
      canvas.height = dimensions.height;
      const context = canvas.getContext('2d');
      if (!context) throw new Error('Could not create the export canvas.');
      advertMedia = await createExportAdvertMediaElement(advertAssetPreview, false);
      drawExportComposition(frame, canvas, context, exportSettings.composition, advertMedia);
      const mimeType = exportSettings.imageFormat === 'jpeg' ? 'image/jpeg' : 'image/png';
      const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob(
        result => result ? resolve(result) : reject(new Error('The image could not be encoded.')),
        mimeType,
        exportSettings.imageFormat === 'jpeg' ? exportSettings.jpegQuality / 100 : undefined,
      ));
      const downloadUrl = URL.createObjectURL(blob);
      const extension = exportSettings.imageFormat === 'jpeg' ? 'jpg' : 'png';
      const anchor = document.createElement('a');
      anchor.href = downloadUrl;
      anchor.download = `${(active?.title ?? 'conversation').toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${exportSettings.resolution}.${extension}`;
      anchor.click();
      window.setTimeout(() => URL.revokeObjectURL(downloadUrl), 30_000);
      notify(exportSettings.imageFormat.toUpperCase() + ' export ready · ' + dimensions.width + ' × ' + dimensions.height);
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Image export failed. Please try again.');
    } finally {
      disposeExportAdvertMediaElement(advertMedia);
      setVisibleCount(previousCount);
      setPngBusy(false);
    }
  };
  const seekVideoElementForExport = async (video: HTMLVideoElement, targetSec: number, timeoutMs = 240): Promise<void> => {
    if (!Number.isFinite(targetSec) || targetSec < 0) return;
    if (video.readyState < 1) {
      await new Promise<void>(resolve => {
        const timer = window.setTimeout(resolve, timeoutMs);
        const done = () => { window.clearTimeout(timer); resolve(); };
        video.addEventListener('loadedmetadata', done, { once: true });
        video.addEventListener('loadeddata', done, { once: true });
        video.addEventListener('error', done, { once: true });
      });
    }
    const maxSec = Number.isFinite(video.duration) && video.duration > 0 ? Math.max(0, video.duration - 0.04) : targetSec;
    const clampedSec = Math.min(maxSec, Math.max(0, targetSec));
    if (Math.abs(video.currentTime - clampedSec) < 0.03 && video.readyState >= 2) return;
    await new Promise<void>(resolve => {
      const timer = window.setTimeout(resolve, timeoutMs);
      const done = () => { window.clearTimeout(timer); resolve(); };
      video.addEventListener('seeked', done, { once: true });
      video.addEventListener('error', done, { once: true });
      try {
        video.currentTime = clampedSec;
      } catch {
        done();
      }
    });
  };

  const trimAudioBufferToDuration = (ctx: AudioContext, buffer: AudioBuffer, maxDurationMs?: number): AudioBuffer => {
    if (!maxDurationMs || maxDurationMs <= 0) return buffer;
    const maxFrames = Math.floor((maxDurationMs / 1_000) * buffer.sampleRate);
    if (maxFrames <= 0 || maxFrames >= buffer.length) return buffer;
    const trimmed = ctx.createBuffer(buffer.numberOfChannels, maxFrames, buffer.sampleRate);
    for (let ch = 0; ch < buffer.numberOfChannels; ch += 1) {
      trimmed.getChannelData(ch).set(buffer.getChannelData(ch).subarray(0, maxFrames));
    }
    return trimmed;
  };

  const exportVideo = async (format: 'webm' | 'mp4') => {
    const phone = phoneRef.current;
    if (!phone || !chat.state.messages.length) { notify('Add messages before exporting a video.'); return; }
    if (pngBusy || webmBusy || mp4Busy || gifBusy) return;
    if (typeof MediaRecorder === 'undefined' || typeof HTMLCanvasElement.prototype.captureStream !== 'function') {
      notify('Video recording is not supported in this browser.');
      return;
    }
    const webmMimeType = ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp9', 'video/webm;codecs=vp8,opus', 'video/webm;codecs=vp8', 'video/webm'].find(type => MediaRecorder.isTypeSupported(type));
    const nativeMp4MimeType = ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4;codecs=avc1.42E01E', 'video/mp4'].find(type => MediaRecorder.isTypeSupported(type));
    const mimeType = format === 'mp4' ? (nativeMp4MimeType ?? webmMimeType) : webmMimeType;
    if (!mimeType) { notify(format === 'mp4' ? 'This browser does not support MP4 or WebM video recording.' : 'This browser does not support WebM encoding.'); return; }
    const requiresServerConversion = format === 'mp4' && mimeType.toLowerCase().startsWith('video/webm');
    if (requiresServerConversion && !firebaseSession) { setAuthError('Sign in to create MP4 exports. Your WebM export remains available without an account.'); setAuthOpen(true); return; }

    stopAllVoiceNotePlayback();
    const previousCount = visibleCount;
    const audioSchedule = buildMessageAudioSchedule(chat.state.messages, timeline);
    setWebmBusy(format === 'webm');
    setMp4Busy(format === 'mp4');
    setWebmProgress(0);
    setPlaying(false);
    setManualVideoViewer(null);
    setActiveImageViewer(null);
    setExporting(true);
    setExportSimFrame(resolveSimulationStateAtTime(chat.state.messages, timeline, 0));
    if (webmUrl) URL.revokeObjectURL(webmUrl);
    if (mp4Url) URL.revokeObjectURL(mp4Url);
    setWebmUrl(null);
    setMp4Url(null);

    let recorder: MediaRecorder | null = null;
    let audioContext: AudioContext | null = null;
    let advertMedia: ExportAdvertMedia = null;
    try {
      const needsAudioTrack = audioSchedule.length > 0 || format === 'mp4';
      const audioContextReady = needsAudioTrack
        ? (() => {
            if (typeof window.AudioContext === 'undefined') {
              throw new Error('This browser cannot create the audio track required for this video export.');
            }
            audioContext = new AudioContext();
            return audioContext.resume();
          })()
        : Promise.resolve();

      await Promise.all([import('./whatsapp.css'), import('./components/WhatsAppKeyboard')]);
      const { default: html2canvas } = await import('html2canvas');
      const waitForPaint = () => new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
      const decodedAudio: Array<{ buffer: AudioBuffer; startMs: number }> = [];

      if (audioSchedule.length) {
        await audioContextReady;
        for (const entry of audioSchedule) {
          const sourceUrl = resolveMediaUrl(entry.audioUrl);
          if (!sourceUrl) {
            if (entry.kind === 'video') continue;
            throw new Error('Wait for all voice notes to finish loading before exporting.');
          }
          try {
            const response = await fetch(sourceUrl);
            if (!response.ok) {
              if (entry.kind === 'video') continue;
              throw new Error('A voice note could not be loaded for video export.');
            }
            const rawBuffer = await audioContext!.decodeAudioData(await response.arrayBuffer());
            const buffer = trimAudioBufferToDuration(audioContext!, rawBuffer, entry.durationMs);
            decodedAudio.push({ buffer, startMs: entry.startMs });
          } catch (error) {
            // Videos without an audio track fail decodeAudioData; skip silently while keeping voice notes strict.
            if (entry.kind === 'video') continue;
            throw error instanceof Error ? error : new Error('A voice note could not be decoded for video export.');
          }
        }
      } else if (needsAudioTrack) {
        await audioContextReady;
      }

      await waitForPaint();
      const dimensions = getExportCanvasDimensions(exportSettings.ratio, exportSettings.resolution);
      const captureScale = Math.min(2.25, getExportCaptureScale(
        phone.offsetWidth,
        phone.offsetHeight,
        dimensions.width,
        dimensions.height,
        exportSettings.composition,
      ));
      advertMedia = await createExportAdvertMediaElement(advertAssetPreview, false);

      // Phase 1: Capture every deterministic timeline slice from the single
      // authoritative simulation model so preview & export stay 1:1 synchronized.
      const segments: DeterministicTimelineSegment[] = [];
      const bgVideoEl = phone.querySelector<HTMLVideoElement>('.phone-background-video');
      const hasBackgroundVideo = Boolean(bgVideoEl);
      const slices = buildDeterministicExportSlices(chat.state.messages, timeline, {
        hasBackgroundVideo,
      });

      const leadInMs = 250;
      const initialState = resolveSimulationStateAtTime(chat.state.messages, timeline, 0);
      setExportSimFrame(initialState);
      await waitForPaint();
      if (bgVideoEl) {
        bgVideoEl.pause();
        await seekVideoElementForExport(bgVideoEl, 0, 200);
      }
      const leadFrame = await capturePhoneFrame(phone, html2canvas, captureScale, exportSettings.composition.frameMode);
      segments.push({ sourceFrame: leadFrame, durationMs: leadInMs });

      for (let i = 0; i < slices.length; i += 1) {
        const slice = slices[i];
        setExportSimFrame(slice.state);
        await waitForPaint();

        const liveBgVideo = phone.querySelector<HTMLVideoElement>('.phone-background-video');
        if (liveBgVideo && Number.isFinite(liveBgVideo.duration) && liveBgVideo.duration > 0) {
          liveBgVideo.pause();
          const bgSec = (slice.startMs / 1_000) % liveBgVideo.duration;
          await seekVideoElementForExport(liveBgVideo, bgSec, 180);
        }

        if (slice.state.activeVideoViewer) {
          const viewerVideo = phone.querySelector<HTMLVideoElement>('.wa-video-viewer-player');
          if (viewerVideo) {
            viewerVideo.pause();
            await seekVideoElementForExport(viewerVideo, slice.state.activeVideoViewer.videoTimeSec, 260);
          }
        }

        const frame = await capturePhoneFrame(phone, html2canvas, captureScale, exportSettings.composition.frameMode);
        segments.push({ sourceFrame: frame, durationMs: slice.durationMs });
        setWebmProgress(Math.round(((i + 1) / Math.max(1, slices.length)) * 55));
      }

      // Ensure export stays open until any trailing audio cue finishes cleanly.
      const timelineEndMs = getTimelineDuration(timeline);
      const latestAudioEndMs = decodedAudio.reduce((latest, item) => Math.max(latest, item.startMs + item.buffer.duration * 1_000), 0);
      const trailingHoldMs = Math.max(0, Math.round(latestAudioEndMs - timelineEndMs));
      if (trailingHoldMs > 80 && segments.length) {
        segments.push({ sourceFrame: segments[segments.length - 1].sourceFrame, durationMs: trailingHoldMs });
      }

      // Phase 2: Deterministic real-time 30 FPS encoding using fast 2D drawImage
      // compositing + exact timeline-synced audio cues.
      const { recordDeterministicTimelineToWebm } = await import('./lib/deterministicVideoRecorder');
      const recorded = await recordDeterministicTimelineToWebm({
        segments,
        width: dimensions.width,
        height: dimensions.height,
        fps: 30,
        mimeType,
        videoBitsPerSecond: exportSettings.videoBitrateMbps * 1_000_000,
        audioBitsPerSecond: 192_000,
        audioContext,
        includeAudioTrack: needsAudioTrack,
        audioCues: decodedAudio,
        audioLeadInMs: leadInMs,
        hasDynamicBackground: advertMedia instanceof HTMLVideoElement,
        renderFrame: (sourceFrame, outputCanvas, outputContext) => {
          drawExportComposition(sourceFrame, outputCanvas, outputContext, exportSettings.composition, advertMedia);
        },
        onProgress: fraction => {
          setWebmProgress(Math.min(99, Math.round(55 + fraction * 44)));
        },
        onRecorderCreated: created => {
          recorder = created;
        },
        onPlaybackStart: async () => {
          if (advertMedia instanceof HTMLVideoElement) await startExportAdvertVideo(advertMedia);
        },
      });

      const blob = recorded.blob;
      if (blob.size < 2_048) throw new Error('The video recorder produced an incomplete export. Please try again.');
      const hasAudio = decodedAudio.length > 0;
      if (format === 'mp4') {
        if (requiresServerConversion) {
          if (!firebaseSession) throw new Error('Sign in to finish MP4 conversion.');
          setWebmProgress(100);
          const { convertWebmToMp4 } = await import('./services/videoExport');
          const mp4 = await convertWebmToMp4(blob, firebaseSession, exportSettings.videoBitrateMbps);
          setMp4Url(URL.createObjectURL(mp4));
        } else {
          setMp4Url(URL.createObjectURL(blob));
        }
        setWebmProgress(100);
        notify((hasAudio ? 'MP4 export ready with synchronized audio' : 'MP4 export ready') + ' · ' + dimensions.width + ' × ' + dimensions.height);
      } else {
        setWebmUrl(URL.createObjectURL(blob));
        notify((hasAudio ? 'WebM export ready with synchronized audio' : 'WebM export ready') + ' · ' + dimensions.width + ' × ' + dimensions.height);
      }
    } catch (error) {
      if (recorder && recorder.state !== 'inactive') recorder.stop();
      notify(error instanceof Error ? error.message : (format.toUpperCase() + ' export failed. Please try again.'));
    } finally {
      disposeExportAdvertMediaElement(advertMedia);
      if (audioContext && audioContext.state !== 'closed') await audioContext.close().catch(() => undefined);
      setExportSimFrame(null);
      setVisibleCount(previousCount);
      setReactionPlayback(null);
      setTyping(false);
      setOutgoingDraft('');
      setOutgoingTyping(false);
      setSendPulse(false);
      setCallScreen(null);
      setPlaybackCallMessageId(null);
      setActiveImageViewer(null);
      setExporting(false);
      setPlaying(false);
      setWebmBusy(false);
      setMp4Busy(false);
    }
  };

  const exportGif = async () => {
    const phone = phoneRef.current;
    if (!phone || !chat.state.messages.length) { notify('Add messages before exporting an animated GIF.'); return; }
    let advertMedia: ExportAdvertMedia = null;
    if (pngBusy || webmBusy || mp4Busy || gifBusy || uploadBusy) return;
    if (chat.state.messages.length > 60) {
      notify('GIF export is limited to 60 messages. Split this conversation into shorter scenes.');
      return;
    }

    stopAllVoiceNotePlayback();
    const previousCount = visibleCount;
    setGifBusy(true);
    setGifProgress(0);
    setPlaying(false);
    setManualVideoViewer(null);
    setActiveImageViewer(null);
    setExporting(true);
    setExportSimFrame(resolveSimulationStateAtTime(chat.state.messages, timeline, 0));
    if (gifUrl) URL.revokeObjectURL(gifUrl);
    setGifUrl(null);
    try {
      await Promise.all([import('./whatsapp.css'), import('./components/WhatsAppKeyboard')]);
      const { default: html2canvas } = await import('html2canvas');
      const { createConversationGifEncoder } = await import('./lib/gifEncoder');
      const dimensions = getExportCanvasDimensions(exportSettings.ratio, '1080p');
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(dimensions.width / 3);
      canvas.height = Math.round(dimensions.height / 3);
      const context = canvas.getContext('2d');
      if (!context) throw new Error('Could not create the GIF canvas.');
      const encoder = createConversationGifEncoder(canvas.width, canvas.height);
      const waitForPaint = () => new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));

      await waitForPaint();
      advertMedia = await createExportAdvertMediaElement(advertAssetPreview, false);
      if (advertMedia instanceof HTMLVideoElement) await startExportAdvertVideo(advertMedia);

      const hasBackgroundVideo = Boolean(phone.querySelector('.phone-background-video'));
      const slices = buildDeterministicExportSlices(chat.state.messages, timeline, {
        hasBackgroundVideo,
        maxTypingSteps: 12,
        maxVideoSampleIntervalMs: 320,
        maxAudioSampleIntervalMs: 450,
      });

      const leadFrame = await capturePhoneFrame(phone, html2canvas, 1.5, exportSettings.composition.frameMode);
      drawExportComposition(leadFrame, canvas, context, exportSettings.composition, advertMedia);
      encoder.addFrame(context.getImageData(0, 0, canvas.width, canvas.height).data, 240);
      setGifProgress(5);

      for (let i = 0; i < slices.length; i += 1) {
        const slice = slices[i];
        setExportSimFrame(slice.state);
        await waitForPaint();

        const liveBgVideo = phone.querySelector<HTMLVideoElement>('.phone-background-video');
        if (liveBgVideo && Number.isFinite(liveBgVideo.duration) && liveBgVideo.duration > 0) {
          liveBgVideo.pause();
          await seekVideoElementForExport(liveBgVideo, (slice.startMs / 1_000) % liveBgVideo.duration, 160);
        }
        if (slice.state.activeVideoViewer) {
          const viewerVideo = phone.querySelector<HTMLVideoElement>('.wa-video-viewer-player');
          if (viewerVideo) {
            viewerVideo.pause();
            await seekVideoElementForExport(viewerVideo, slice.state.activeVideoViewer.videoTimeSec, 220);
          }
        }

        const frame = await capturePhoneFrame(phone, html2canvas, 1.5, exportSettings.composition.frameMode);
        drawExportComposition(frame, canvas, context, exportSettings.composition, advertMedia);
        encoder.addFrame(context.getImageData(0, 0, canvas.width, canvas.height).data, Math.max(30, slice.durationMs));
        setGifProgress(5 + Math.round(((i + 1) / Math.max(1, slices.length)) * 94));
      }

      const bytes = encoder.finish();
      const output = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
      const blob = new Blob([output], { type: 'image/gif' });
      setGifUrl(URL.createObjectURL(blob));
      notify('Animated GIF ready · ' + canvas.width + ' × ' + canvas.height + ' · silent');
    } catch (error) {
      notify(error instanceof Error ? error.message : 'GIF export failed. Please try again.');
    } finally {
      disposeExportAdvertMediaElement(advertMedia);
      setExportSimFrame(null);
      setVisibleCount(previousCount);
      setReactionPlayback(null);
      setTyping(false);
      setOutgoingDraft('');
      setOutgoingTyping(false);
      setSendPulse(false);
      setCallScreen(null);
      setPlaybackCallMessageId(null);
      setActiveImageViewer(null);
      setExporting(false);
      setGifBusy(false);
    }
  };

  const importProject = async (file?: File) => {
    if (!file) return;
    try {
      const { ChatStateSchema } = await import('./lib/projectSchema');
      if (file.size > 2 * 1024 * 1024) throw new Error('Project file exceeds the 2 MB limit');
      const raw: unknown = JSON.parse(await file.text());
      const validation = ChatStateSchema.safeParse(raw);
      if (!validation.success) throw new Error('This file is not a valid Conversation Studio project.');
      const parsed: ChatState = validation.data;
      const now = new Date().toISOString();
      const project: Project = { id: uid(), title: (file.name.replace(/\.json$/i, '') || 'Imported project').slice(0, 120), state: parsed, exportSettings: DEFAULT_EXPORT_PROJECT_SETTINGS, createdAt: now, updatedAt: now, revision: 1, origin: 'imported' };
      dirtyProjectIdsRef.current.add(project.id);
      setProjects(current => [project, ...current]); setActiveId(project.id); lastSyncedChatStateRef.current = parsed; chat.setFullState(parsed);
      setSelectedId(parsed.messages[0]?.id ?? ''); setVisibleCount(parsed.messages.length); navigate('editor', project.id); notify('Project imported');
    } catch (error) { notify(error instanceof Error ? error.message : 'Could not import project'); }
  };
  const startCreate = () => {
    if (choice === 'import') { setModal(null); importRef.current?.click(); }
    else if (choice === 'ai') setModal('ai');
    else if (choice === 'browser') { setModal(null); navigate('browser-editor'); }
    else if (choice === 'gmail') { setModal(null); void createAndOpenGmailProject(); }
    else if (choice === 'motion') { setModal(null); void createAndOpenMotionProject('geo'); }
    else if (choice === 'template') {
      const template = TEMPLATES[templateKey];
      if (!template) { notify('Choose a starter template first.'); return; }
      createProject(template, templateKey);
    } else createProject();
  };
  const generateAiDraft = async () => {
    if (!firebaseSession) {
      setModal(null);
      setAuthError('Sign in to generate a conversation with AI.');
      setAuthOpen(true);
      return;
    }
    if (prompt.trim().length < 10) {
      notify('Describe your conversation in at least 10 characters.');
      return;
    }
    setAiBusy(true);
    try {
      const { generateConversationDraft } = await import('./services/aiService');
      const state = await generateConversationDraft(prompt, firebaseSession);
      const now = new Date().toISOString();
      const project: Project = {
        id: uid(),
        title: `AI draft · ${prompt.trim().slice(0, 36)}`,
        state,
        exportSettings: DEFAULT_EXPORT_PROJECT_SETTINGS,
        createdAt: now,
        updatedAt: now,
        revision: 1,
        origin: 'user',
      };
      lastSyncedChatStateRef.current = state;
      dirtyProjectIdsRef.current.add(project.id);
      setProjects(current => [project, ...current]);
      setActiveId(project.id);
      chat.setFullState(state);
      setSelectedId(state.messages[0]?.id ?? '');
      setVisibleCount(state.messages.length);
      setPlaying(false);
      navigate('editor', project.id);
      setModal(null);
      setPrompt('');
      notify('AI draft created. Review and refine it before sharing.');
    } catch (error) {
      const message = error instanceof Error ? error.message : 'AI generation failed.';
      if (/out of AI credits/i.test(message)) {
        setModal(null);
        navigate('billing');
        setBillingError(message);
        notify('You are out of AI credits. Review your plans and credit balance.');
      } else notify(message);
    } finally {
      setAiBusy(false);
    }
  };
  const submitAuth = async () => {
    setAuthBusy(true);
    setAuthError('');
    try {
      const session = await authenticateWithFirebase(authEmail, authPassword, authMode);
      setStorageKey(accountProjectsKey(session.uid));
      setFirebaseSession(session);
      setAuthOpen(false);
      setAuthPassword('');
      notify(authMode === 'signup' ? 'Your studio account is ready.' : 'Welcome back.');
    } catch (error) {
      setAuthError(error instanceof Error ? error.message : 'Could not authenticate.');
    } finally {
      setAuthBusy(false);
    }
  };
  const signOut = () => {
    saveSequence.current += 1;
    dirtyProjectIdsRef.current.clear();
    clearFirebaseSession();
    const localProjects = localWorkspaceProjects.length ? localWorkspaceProjects : [createStarterConversationProject()];
    setProjects(localProjects);
    setActiveId(localProjects[0].id);
    lastSyncedChatStateRef.current = localProjects[0].state;
    chat.setFullState(localProjects[0].state);
    setSelectedId(localProjects[0].state.messages[0]?.id ?? '');
    setVisibleCount(localProjects[0].state.messages.length);
    setPlaying(false);
    setStorageKey(LOCAL_PROJECTS_KEY);
    setFirebaseSession(null);
    setAssetUrls({});
    setCloudReady(false);
    setSyncState('local');
    setSyncProgress({ phase: 'idle', completed: 0, total: 0, detail: '' });
    notify('Signed out. Only your browser-local workspace remains visible.');
  };

  const beginPlanCheckout = async (planId: string) => {
    if (!firebaseSession) { setAuthError('Sign in before purchasing credits.'); setAuthOpen(true); return; }
    if (!billingCustomer.firstName.trim() || !billingCustomer.lastName.trim() || !/^\\+?[0-9]{10,15}$/.test(billingCustomer.mobile.trim())) {
      setBillingError('Enter your first name, last name and a valid mobile number before continuing.');
      return;
    }
    setBillingBusy(true);
    setBillingError('');
    try {
      const { startBillingCheckout } = await import('./services/billingService');
      const checkout = await startBillingCheckout(firebaseSession, { planId, ...billingCustomer });
      setBillingReference(checkout.reference);
      window.location.assign(checkout.redirectUrl);
    } catch (error) {
      setBillingError(error instanceof Error ? error.message : 'Checkout could not be started.');
      setBillingBusy(false);
    }
  };
  const refreshBillingOrder = async () => {
    if (!firebaseSession || !billingReference) return;
    setBillingBusy(true);
    try {
      const { loadBillingOrder } = await import('./services/billingService');
      const result = await loadBillingOrder(firebaseSession, billingReference);
      setBillingOrder(result);
      if (result.entitlement) setBillingEntitlement(result.entitlement);
      setBillingNotice(result.status === 'paid' ? 'Payment confirmed. Your credits are available.' : 'Payment status: ' + result.status + '.');
      setBillingError('');
    } catch (error) {
      setBillingError(error instanceof Error ? error.message : 'Payment status could not be checked.');
    } finally { setBillingBusy(false); }
  };

  const navigate = (next: View, projectId = '') => {
    setView(next);
    if (next === 'browser-editor') setBrowserInitialProjectId(projectId);
    if (next === 'motion-editor' && projectId) setActiveMotionId(projectId);
    writeWorkspaceRoute(next, projectId);
    setMobileNav(false);
  };

  useEffect(() => {
    if (!hydrated || view !== 'editor' || !activeId) return;
    const url = new URL(window.location.href);
    url.searchParams.set('view', 'editor');
    url.searchParams.set('project', activeId);
    url.searchParams.set('panel', editorTab);
    if (selectedId) url.searchParams.set('message', selectedId);
    else url.searchParams.delete('message');
    window.history.replaceState({ workspace: true }, '', url);
  }, [hydrated, view, activeId, editorTab, selectedId]);

  useEffect(() => {
    const restoreRoute = () => {
      const route = readWorkspaceRoute();
      setView(route.view);
      if (route.view === 'browser-editor') setBrowserInitialProjectId(route.projectId);
      if (route.view === 'editor' && route.projectId) {
        const project = projects.find(item => item.id === route.projectId);
        if (project) {
          setActiveId(project.id);
          lastSyncedChatStateRef.current = project.state;
          chat.setFullState(project.state);
          const requestedMessageId = new URLSearchParams(window.location.search).get('message');
          setSelectedId(project.state.messages.some(message => message.id === requestedMessageId) ? requestedMessageId! : project.state.messages[0]?.id ?? '');
          setVisibleCount(project.state.messages.length);
          setPlaying(false);
          setPhoneScreen('chat');
        }
      }
    };
    window.addEventListener('popstate', restoreRoute);
    return () => window.removeEventListener('popstate', restoreRoute);
  }, [projects]);
  const title = active?.title ?? 'Untitled conversation';
  const shown = chat.state.messages.slice(0, visibleCount);
  const formatCallDuration = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
  const chatListMaxChats = Math.max(1, Math.min(12, chat.state.config.chatListMaxChats ?? 12));
  const phoneChatItems = [
    { id: 'current', kind: 'current' as const, groupName: isGroupChat ? groupName : '', person: personB, avatar: personB.avatar, archived: Boolean(chat.state.config.currentChatArchived), participantCount: groupMembers.length + 2, preview: chat.state.config.chatListPreview?.trim() || (chat.state.messages.at(-1)?.audioUrl ? 'Voice message' : chat.state.messages.at(-1)?.imageUrl ? 'Photo' : chat.state.messages.at(-1)?.videoUrl ? 'Video' : chat.state.messages.at(-1)?.fileUrl ? 'Document' : chat.state.messages.at(-1)?.text) || 'Tap to open this conversation', time: chat.state.messages.at(-1)?.timestamp || 'Now', unreadCount: chat.state.config.currentChatUnreadCount ?? chat.state.messages.filter(message => message.sender === 'B' && !message.isRead).length, lastMessageSender: chat.state.messages.at(-1)?.sender, lastMessageRead: chat.state.messages.at(-1)?.isRead, statusRing: chat.state.config.statusUpdates?.find(status => status.sender === 'B')?.viewed === undefined ? 'none' as const : chat.state.config.statusUpdates.find(status => status.sender === 'B')?.viewed ? 'viewed' as const : 'new' as const, active: activePhoneChatId === 'current' },
    ...chatListEntries.map(entry => ({
      id: entry.id,
      kind: 'configured' as const,
      groupName: entry.isGroup ? entry.name : '',
      person: { ...personB, name: entry.name, avatar: entry.avatar || initials(entry.name) },
      avatar: entry.avatar || initials(entry.name), archived: Boolean(entry.archived), statusRing: entry.statusRing ?? 'none',
      participantCount: entry.isGroup ? (entry.participantNames?.length ?? 2) + 1 : 2,
      preview: entry.messages?.at(-1)?.audioUrl ? 'Voice message' : entry.messages?.at(-1)?.text || entry.preview.trim() || 'Tap to open this conversation',
      time: entry.lastMessageTime || entry.messages?.at(-1)?.timestamp || 'Now',
      unreadCount: entry.unreadCount ?? 0,
      lastMessageSender: entry.messages?.at(-1)?.sender, lastMessageRead: entry.messages?.at(-1)?.isRead,
      active: activePhoneChatId === entry.id,
    })),
    ...projects.filter(project => project.id !== activeId).map(project => {
      const members = project.state.config.groupMembers ?? [];
      return { id: project.id, kind: 'project' as const, groupName: (project.state.config.isGroupChat ?? members.length > 0) ? project.state.config.groupName?.trim() || 'Group chat' : '', person: project.state.config.personB, avatar: project.state.config.personB.avatar, archived: false, statusRing: 'none' as const, participantCount: members.length + 2, preview: project.state.config.chatListPreview?.trim() || (project.state.messages.at(-1)?.audioUrl ? 'Voice message' : project.state.messages.at(-1)?.imageUrl ? 'Photo' : project.state.messages.at(-1)?.videoUrl ? 'Video' : project.state.messages.at(-1)?.fileUrl ? 'Document' : project.state.messages.at(-1)?.text) || project.title, time: project.state.messages.at(-1)?.timestamp || dateLabel(project.updatedAt), unreadCount: project.state.messages.filter(message => message.sender === 'B' && !message.isRead).length, lastMessageSender: project.state.messages.at(-1)?.sender, lastMessageRead: project.state.messages.at(-1)?.isRead, active: false };
    }),
  ].filter(item => Boolean(item.archived) === showArchivedChats)
    .filter(item => phoneHomeTab !== 'Communities' || Boolean(item.groupName))
    .filter(item => chatFilter !== 'Groups' || Boolean(item.groupName))
    .filter(item => chatFilter !== 'Unread' || item.unreadCount > 0)
    .filter(item => (item.groupName + ' ' + item.person.name + ' ' + item.preview).toLowerCase().includes(phoneSearch.toLowerCase()))
    .slice(0, chatListMaxChats);
  const activePhoneChatEntry = chatListEntries.find(entry => entry.id === activePhoneChatId);
  const phoneConversationMessages = activePhoneChatEntry?.messages ?? chat.state.messages;
  const effectivePhoneScreen = activeSimFrame ? activeSimFrame.phoneScreen : phoneScreen;
  const effectiveVisibleCount = activeSimFrame ? activeSimFrame.visibleCount : visibleCount;
  const phoneShownMessages = phoneConversationMessages.slice(0, activePhoneChatEntry ? phoneConversationMessages.length : effectiveVisibleCount);
  const effectiveIncomingTyping = activeSimFrame ? activeSimFrame.incomingTyping.active : (typing && (playing || exporting));
  const effectiveIncomingRecordingAudio = activeSimFrame ? activeSimFrame.incomingTyping.isRecordingAudio : false;
  const effectiveTypingSenderName = activeSimFrame?.incomingTyping.active
    ? (activeSimFrame.incomingTyping.senderId
        ? groupMembers.find(member => member.id === activeSimFrame.incomingTyping.senderId)?.name ?? personB.name
        : personB.name)
    : typingSenderName;
  const effectiveOutgoingTyping = activeSimFrame ? activeSimFrame.outgoingTyping.active : outgoingTyping;
  const effectiveOutgoingDraft = activeSimFrame ? activeSimFrame.outgoingTyping.draft : outgoingDraft;
  const effectiveSendPulse = activeSimFrame ? activeSimFrame.outgoingTyping.sendPulse : sendPulse;
  const effectiveCallScreen = activeSimFrame ? (activeSimFrame.activeCall?.callType ?? null) : callScreen;
  const effectiveCallMessageId = activeSimFrame ? (activeSimFrame.activeCall?.messageId ?? null) : playbackCallMessageId;
  const effectiveCallElapsedSeconds = activeSimFrame ? (activeSimFrame.activeCall?.elapsedSeconds ?? 0) : callElapsedSeconds;
  const effectiveImageViewer = (() => {
    if (activeSimFrame) {
      if (!activeSimFrame.activeImageViewerMessageId) return null;
      const msg = chat.state.messages.find(item => item.id === activeSimFrame.activeImageViewerMessageId);
      const src = resolveMediaUrl(msg?.imageUrl);
      if (!msg || !src) return null;
      return { messageId: msg.id, src, alt: msg.text.trim() || 'Shared photo' };
    }
    return activeImageViewer;
  })();
  const effectiveVideoViewer = (() => {
    if (activeSimFrame) {
      if (!activeSimFrame.activeVideoViewer) return null;
      const msg = chat.state.messages.find(item => item.id === activeSimFrame.activeVideoViewer?.messageId);
      const src = resolveMediaUrl(msg?.videoUrl);
      if (!msg || !src) return null;
      return {
        messageId: msg.id,
        videoKey: msg.videoUrl,
        src,
        poster: resolveMediaUrl(msg.videoThumbnailUrl),
        senderName: messagePerson(msg).name,
        timestamp: msg.timestamp,
        caption: msg.text,
        duration: msg.duration,
        simulationTimeSec: activeSimFrame.activeVideoViewer.videoTimeSec,
      };
    }
    if (!manualVideoViewer) return null;
    const liveSrc = resolveMediaUrl(manualVideoViewer.videoKey) ?? manualVideoViewer.src;
    const livePoster = resolveMediaUrl(manualVideoViewer.posterKey) ?? manualVideoViewer.poster;
    return {
      ...manualVideoViewer,
      src: liveSrc,
      poster: livePoster,
      simulationTimeSec: undefined as number | undefined,
    };
  })();
  const phoneConversationName = activePhoneChatEntry?.name ?? (isGroupChat ? groupName : personB.name);
  const phoneConversationIsGroup = activePhoneChatEntry?.isGroup ?? isGroupChat;
  const phoneConversationParticipantCount = activePhoneChatEntry?.isGroup ? (activePhoneChatEntry.participantNames?.length ?? 2) + 1 : groupMembers.length + 2;

  const workspaceLocalMediaKeys = useMemo(
    () => collectWorkspaceMediaKeys([chat.state, ...projects.map(project => project.state)], firebaseSession?.uid).localKeys,
    [chat.state, projects, firebaseSession?.uid],
  );
  const cloudSyncSummary = useMemo(
    () => summarizeWorkspaceCloudSync({
      signedIn: Boolean(firebaseSession),
      cloudReady,
      syncState,
      localMediaKeys: workspaceLocalMediaKeys,
      migrationStates: localMigrationStates,
      registryDegradedReason,
    }),
    [firebaseSession, cloudReady, syncState, workspaceLocalMediaKeys, localMigrationStates, registryDegradedReason],
  );
  const canRetryMediaKey = (ref?: string): boolean => {
    if (!ref) return false;
    if (ref.startsWith('users/')) {
      return Boolean(firebaseSession && ref.startsWith('users/' + firebaseSession.uid + '/'));
    }
    if (isLocalMediaKey(ref)) {
      return localMigrationStates[ref]?.status === 'failed';
    }
    return false;
  };
  const resolvedPersonBAvatar = resolveMediaUrl(personB.avatar) ?? personB.avatar;

  const authPending = !hydrated;
  const statsLoading = !hydrated || (Boolean(firebaseSession) && !cloudReady && projects.length === 0);
  const gmailSectionLoading = !hydrated || (Boolean(firebaseSession) && !gmailCloudLoaded && gmailProjects.length === 0);
  const motionSectionLoading = !hydrated || (Boolean(firebaseSession) && !motionCloudLoaded && motionProjects.length === 0);
  const browserSectionLoading = !hydrated || (Boolean(firebaseSession) && !browserCloudLoaded && browserProjects.length === 0);
  const projectsSectionLoading = !hydrated || (Boolean(firebaseSession) && !cloudReady && projects.length === 0);

  const renderProjectCardSkeletons = (count: number, keyPrefix: string) => (
    <>
      {Array.from({ length: count }, (_, idx) => (
        <article className="project skeleton-card" key={`${keyPrefix}-${idx}`} aria-hidden="true">
          <div className="project-body">
            <div className="project-card-top">
              <span className="skeleton skeleton-card-pill"/>
              <span className="skeleton skeleton-card-dots"/>
            </div>
            <span className="skeleton skeleton-card-title"/>
            <span className="skeleton skeleton-card-title-short"/>
            <div className="skeleton-card-meta">
              <span className="skeleton skeleton-w-sm"/>
              <span className="skeleton skeleton-w-xs"/>
            </div>
            <div className="skeleton-card-foot">
              <span className="skeleton skeleton-card-badge"/>
              <span className="skeleton-card-avatars">
                <span className="skeleton"/>
                <span className="skeleton"/>
              </span>
            </div>
          </div>
        </article>
      ))}
    </>
  );

  const renderAssetCardSkeletons = (count: number) => (
    <div className="asset-grid" aria-busy="true" aria-label="Loading media library">
      {Array.from({ length: count }, (_, idx) => (
        <article className="asset-card skeleton-card" key={`asset-skel-${idx}`} aria-hidden="true">
          <span className="skeleton skeleton-asset-preview"/>
          <div className="asset-card-body">
            <span className="skeleton skeleton-asset-line"/>
            <span className="skeleton skeleton-asset-sub"/>
            <span className="skeleton skeleton-asset-btn"/>
          </div>
        </article>
      ))}
    </div>
  );

  const renderBillingSkeleton = () => (
    <div className="billing-skeleton-stack" aria-busy="true" aria-label="Loading billing and plans">
      <div className="billing-balance" aria-hidden="true">
        <div>
          <span className="skeleton skeleton-billing-eyebrow"/>
          <span className="skeleton skeleton-billing-balance"/>
          <span className="skeleton skeleton-billing-sub"/>
        </div>
        <span className="skeleton skeleton-billing-btn"/>
      </div>
      <div className="billing-grid" aria-hidden="true">
        {Array.from({ length: 3 }, (_, idx) => (
          <article className="billing-card skeleton-card" key={`billing-skel-${idx}`}>
            <span className="skeleton skeleton-billing-eyebrow"/>
            <span className="skeleton skeleton-billing-card-title"/>
            <span className="skeleton skeleton-billing-card-desc"/>
            <span className="skeleton skeleton-billing-card-desc-short"/>
            <span className="skeleton skeleton-billing-price"/>
            <span className="skeleton skeleton-billing-cta"/>
          </article>
        ))}
      </div>
      <div className="billing-ledger" aria-hidden="true">
        <div className="section-head compact"><div><h2>Credit activity</h2><span>Purchases and AI usage recorded against your account</span></div></div>
        {Array.from({ length: 3 }, (_, idx) => (
          <div className="skeleton-ledger-row" key={`ledger-skel-${idx}`}>
            <div className="skeleton-ledger-left">
              <span className="skeleton skeleton-ledger-title"/>
              <span className="skeleton skeleton-ledger-meta"/>
            </div>
            <span className="skeleton skeleton-ledger-amount"/>
          </div>
        ))}
      </div>
    </div>
  );

  return <div className="app-shell">
    <aside className={`sidebar ${mobileNav ? 'sidebar-open' : ''}`}>
      <div className="brand"><div className="brand-mark"><MessageCircle size={19}/></div><div><div className="brand-name">conversation studio</div><div className="brand-sub">CREATE · TELL · SHARE</div></div></div>
      <div className="nav-group"><div className="nav-label">Workspace</div><nav className="nav">
        <button className={view === 'overview' ? 'active' : ''} onClick={() => navigate('overview')}><LayoutDashboard size={17}/><span className="nav-text">Overview</span></button>
        <button className={view === 'projects' ? 'active' : ''} onClick={() => navigate('projects')}><FolderOpen size={17}/><span className="nav-text">My projects</span>{statsLoading ? <span className="skeleton-dark skeleton-count" aria-hidden="true"/> : <span className="nav-count">{projects.length + browserProjects.length + gmailProjects.length + motionProjects.length}</span>}</button>
        <button onClick={() => { setChoice('template'); setModal('create'); }}><Sparkles size={17}/><span className="nav-text">Templates</span></button>
      </nav></div>
      <div className="nav-group"><div className="nav-label">Studio</div><nav className="nav">
        <button className={view === 'assets' ? 'active' : ''} onClick={() => navigate('assets')}><ImagePlus size={17}/><span className="nav-text">Asset library</span>{statsLoading ? <span className="skeleton-dark skeleton-count" aria-hidden="true"/> : <span className="nav-count">{libraryAssets.length}</span>}</button>
        <button className={view === 'exports' ? 'active' : ''} onClick={() => navigate('exports')}><Film size={17}/><span className="nav-text">My Exports</span></button>
        <button className={view === 'editor' ? 'active' : ''} onClick={() => { const target = active ?? projects[0]; if (target) openProject(target); else { setChoice('blank'); setModal('create'); } }}><MessageCircle size={17}/><span className="nav-text">WhatsApp Studio</span></button>
        <button className={view === 'motion-editor' ? 'active' : ''} onClick={() => navigate('motion-editor')}><Video size={17}/><span className="nav-text">Motion Studio</span></button>
        <button className={view === 'prank-reel-editor' ? 'active' : ''} onClick={() => navigate('prank-reel-editor')}><MessageCircle size={17}/><span className="nav-text">Prank Reels</span></button>
        <button className={view === 'browser-editor' ? 'active' : ''} onClick={() => navigate('browser-editor')}><Search size={17}/><span className="nav-text">Google Search</span></button>
        <button className={view === 'gmail-editor' ? 'active' : ''} onClick={() => navigate('gmail-editor')}><Mail size={17}/><span className="nav-text">Gmail Simulation</span></button>
         <button onClick={() => { setChoice('ai'); setModal('create'); }}><Sparkles size={17}/><span className="nav-text">AI assistant</span></button>
        <button className={view === 'billing' ? 'active' : ''} onClick={() => navigate('billing')}><Settings2 size={17}/><span className="nav-text">Plans & credits</span></button>
      </nav></div>
      {authPending ? <div className="skeleton-profile mobile-account-skeleton" aria-hidden="true"><span className="skeleton-dark skeleton-avatar"/><div className="skeleton-profile-lines"><span className="skeleton-dark skeleton-profile-name"/><span className="skeleton-dark skeleton-profile-sub"/></div></div> : <button className="profile profile-action mobile-account-profile" onClick={() => { if (firebaseSession) signOut(); else { setAuthError(''); setAuthOpen(true); } }}><div className="profile-avatar">{firebaseSession ? initials(firebaseSession.email) : 'M'}</div><div><b>{firebaseSession ? firebaseSession.email : 'My workspace'}</b><small>{firebaseSession ? 'Sign out' : 'Sign in / Create account'}</small></div><MoreHorizontal size={17}/></button>}
      {authPending ? <div className="side-bottom" aria-busy="true" aria-label="Loading account status"><div className="usage skeleton-usage" aria-hidden="true"><span className="skeleton-dark skeleton-usage-title"/><span className="skeleton-dark skeleton-usage-copy"/><span className="skeleton-dark skeleton-usage-copy-short"/><span className="skeleton-dark skeleton-usage-meter"/><span className="skeleton-dark skeleton-usage-foot"/></div></div> : <div className="side-bottom"><div className="usage"><strong>{firebaseSession ? 'Cloud workspace' : 'Studio workspace'}</strong><p>{firebaseSession ? 'Your projects sync to your Firebase account.' : 'Sign in to back up projects across devices.'}</p><div className="meter"><span/></div><small>{firebaseSession ? 'Firebase · Connected' : 'Browser storage · Local only'}</small></div></div>}
    </aside>
    {mobileNav && <button className="mobile-nav-backdrop" aria-label="Close navigation" onClick={() => setMobileNav(false)}/>}
    <main className="main-area">
      <header className="topbar"><div className="topbar-left"><button className="mobile-menu" onClick={() => setMobileNav(!mobileNav)} aria-label="Toggle navigation"><Menu size={19}/></button><div className="crumb"><button className="crumb-workspace" onClick={() => navigate('overview')} aria-label="Back to Workspace overview">Workspace</button> <span>/</span> <b>{view === 'editor' ? 'WhatsApp Studio' : view === 'browser-editor' ? 'Google Search Studio' : view === 'gmail-editor' ? 'Gmail Simulation Studio' : view === 'motion-editor' ? 'Motion Studio' : view === 'prank-reel-editor' ? 'iMessage Prank Reels' : view === 'exports' ? 'My Exports' : view === 'projects' ? 'My projects' : view === 'assets' ? 'Asset library' : view === 'billing' ? 'Plans & credits' : 'Overview'}</b></div></div><div className="top-actions"><span className="save-state" role="status" aria-live="polite" aria-busy={authPending} title={cloudSyncSummary.detail} data-cloud-ready={firebaseSession && cloudReady && cloudSyncSummary.status === 'synced' ? 'true' : 'false'}>{authPending ? <><span className="skeleton skeleton-dot" aria-hidden="true"/><span className="skeleton skeleton-inline skeleton-w-sm" aria-hidden="true"/></> : <><span className={cloudSyncSummary.status === 'error' || cloudSyncSummary.status === 'media-failed' || cloudSyncSummary.status === 'media-missing' || cloudSyncSummary.status === 'registry-degraded' ? 'sync-error' : ''}/>{cloudSyncSummary.label}</>}</span>{view !== 'browser-editor' && view !== 'gmail-editor' && view !== 'motion-editor' && view !== 'prank-reel-editor' && view !== 'exports' && <button className="btn" onClick={downloadJson}><Download size={14}/> Export JSON</button>}<button className="btn primary" onClick={() => { setChoice('blank'); setModal('create'); }}><Plus size={15}/> New project</button></div></header>
      {view === 'browser-editor' ? <Suspense fallback={<div className="workspace"><div className="empty-state">Preparing Google Search Studio…</div></div>}><LazyBrowserStudio initialProjectId={browserInitialProjectId}/></Suspense> : view === 'gmail-editor' ? (() => { const activeGmail = gmailProjects.find(p => p.id === activeGmailId) ?? gmailProjects[0]; return activeGmail ? <Suspense fallback={<div className="workspace"><div className="empty-state">Preparing Gmail Simulation Studio…</div></div>}><LazyGmailStudio project={activeGmail} onChange={updateActiveGmailProject} session={firebaseSession} onRequireSignIn={reason => { setAuthError(reason); setAuthOpen(true); }}/></Suspense> : <div className="workspace"><div className="empty-state">Preparing Gmail Simulation Studio…</div></div>; })() : view === 'motion-editor' ? (() => { const activeMotion = motionProjects.find(p => p.id === activeMotionId) ?? motionProjects[0]; return activeMotion ? <Suspense fallback={<div className="workspace"><div className="empty-state">Preparing Motion Studio…</div></div>}><LazyMotionStudio project={activeMotion} onChange={updateActiveMotionProject} onBack={() => navigate('projects')} session={firebaseSession} onRequireSignIn={reason => { setAuthError(reason); setAuthOpen(true); }} onStartMp4Export={startMotionMp4Export} activeExportJobs={trackedExportJobs} initialOpenAi={motionOpenAiOnMount} onConsumedInitialOpenAi={() => setMotionOpenAiOnMount(false)}/></Suspense> : <div className="workspace"><div className="empty-state">Preparing Motion Studio…</div></div>; })() : view === 'prank-reel-editor' ? <Suspense fallback={<div className="workspace"><div className="empty-state">Preparing iMessage Prank Reels Studio…</div></div>}><LazyImessagePrankStudio session={firebaseSession} onRequireSignIn={reason => { setAuthError(reason); setAuthOpen(true); }}/></Suspense> : view === 'exports' ? <div className="workspace"><Suspense fallback={<div className="workspace"><div className="empty-state">Loading My Exports…</div></div>}><LazyMyExportsView session={firebaseSession} onRequireSignIn={reason => { setAuthError(reason); setAuthOpen(true); }} onOpenMotionStudio={() => navigate('motion-editor')}/></Suspense></div> : view !== 'editor' ? <div className="workspace">
        <section className="page-head"><div><div className="eyebrow">YOUR CREATIVE WORKSPACE</div><h1>{view === 'projects' ? 'Your projects' : view === 'assets' ? 'Your media library' : view === 'billing' ? 'Plans & credits' : 'Bring your conversations to life.'}</h1><p>{view === 'projects' ? 'Pick up where you left off, or start something new.' : view === 'assets' ? 'Every image attached to your conversations, collected in one place.' : view === 'billing' ? 'Manage your credit balance and choose the right plan for your next stories.' : 'A creative space for stories, scenes and conversations worth sharing.'}</p></div><div className="head-actions"><button className="btn" onClick={() => { setChoice('template'); setModal('create'); }}>Explore templates</button><button className="btn primary" onClick={() => { setChoice('blank'); setModal('create'); }}><Plus size={15}/> Create project</button></div></section>
        {view === 'billing' ? (
           <section className="billing-panel">
             {authPending ? renderBillingSkeleton() : !firebaseSession ? <div className="empty-state"><b>Sign in to manage your plan</b><span>Your purchases and credit balance are linked to your studio account.</span><button className="btn primary" onClick={() => { setAuthError(''); setAuthOpen(true); }}>Sign in</button></div> : billingLoading ? renderBillingSkeleton() : <>
               <div className="billing-balance"><div><small>AVAILABLE CREDITS</small><strong>{billingEntitlement?.creditsBalance ?? '—'}</strong><span>{billingEntitlement?.activePlanId ? 'Active plan: ' + billingEntitlement.activePlanId : 'No active plan yet'}</span></div><button className="btn" onClick={() => { void import('./services/billingService').then(({ loadBillingEntitlement }) => loadBillingEntitlement(firebaseSession)).then(setBillingEntitlement).catch(error => setBillingError(error instanceof Error ? error.message : 'Balance could not be refreshed.')); }} disabled={billingLoading}>Refresh balance</button></div>
               {billingReference && <div className="billing-status" role="status"><div><b>Recent checkout</b><span>{billingOrder?.status ?? 'Checking payment status'} · {billingReference}</span>{billingNotice && <small>{billingNotice}</small>}</div><button className="btn" onClick={() => void refreshBillingOrder()} disabled={billingBusy}>Check payment</button></div>}
               <div className="billing-customer"><div className="section-head compact"><div><h2>Billing details</h2><span>Used only to create your hosted TransactPay checkout</span></div></div><div className="field-row"><div className="field"><label htmlFor="billing-first-name">FIRST NAME</label><input id="billing-first-name" value={billingCustomer.firstName} onChange={event => setBillingCustomer(current => ({...current,firstName:event.target.value}))} autoComplete="given-name"/></div><div className="field"><label htmlFor="billing-last-name">LAST NAME</label><input id="billing-last-name" value={billingCustomer.lastName} onChange={event => setBillingCustomer(current => ({...current,lastName:event.target.value}))} autoComplete="family-name"/></div><div className="field"><label htmlFor="billing-mobile">MOBILE NUMBER</label><input id="billing-mobile" value={billingCustomer.mobile} onChange={event => setBillingCustomer(current => ({...current,mobile:event.target.value}))} placeholder="+2348012345678" autoComplete="tel"/></div></div></div>
               {billingError && <div className="billing-error" role="alert">{billingError}</div>}
               {billingPlans.length ? <div className="billing-grid">{billingPlans.map(plan => <article className="billing-card" key={plan.id}><div className="eyebrow">{plan.durationDays ? plan.durationDays + ' DAY ACCESS' : 'CREDIT PACK'}</div><h2>{plan.name}</h2><p>{plan.description}</p><strong>{new Intl.NumberFormat('en-NG',{style:'currency',currency:'NGN',maximumFractionDigits:2}).format(plan.amountMinor / 100)}</strong><span>{plan.credits.toLocaleString()} credits</span><button className="btn primary" onClick={() => void beginPlanCheckout(plan.id)} disabled={billingBusy}>{billingBusy ? 'Opening checkout…' : 'Continue to payment'}</button></article>)}</div> : <div className="empty-state"><b>Plans are not available yet</b><span>The payment system is connected. The administrator still needs to configure the approved prices and credit allowances.</span></div>}
               <div className="billing-ledger">
                 <div className="section-head compact"><div><h2>Credit activity</h2><span>Purchases and AI usage recorded against your account</span></div></div>
                 {billingLedger.length ? <div className="billing-ledger-list">{billingLedger.map(entry => <div className="billing-ledger-row" key={entry.id}><div><b>{entry.type === 'purchase' ? 'Credit purchase' : 'AI generation'}</b><small>{new Date(entry.createdAt).toLocaleString()} {entry.reference ? ' · ' + entry.reference : ''} {entry.refunded ? ' · Refunded' : ''}</small></div><strong className={entry.amount < 0 ? 'negative' : 'positive'}>{entry.amount > 0 ? '+' : ''}{entry.amount.toLocaleString()}</strong></div>)}</div> : <div className="billing-ledger-empty">Your credit purchases and AI usage will appear here.</div>}
               </div>
               <p className="billing-footnote">Payments are processed on TransactPay’s hosted checkout. Credits are added only after the server verifies the transaction.</p>
             </>}
           </section>
         ) : view === 'assets' ? (
          <section className="asset-library">
            <div className="section-head"><div><h2>Media library</h2><span>{projectsSectionLoading ? <span className="skeleton skeleton-inline skeleton-w-lg" aria-hidden="true"/> : `${libraryAssets.length} images, videos, voice notes and PDFs across your projects`}</span></div><span>Private project media</span></div>
            <div className="asset-toolbar">
              <div className="asset-filters">
                {([['all','All'],['image','Images'],['video','Videos'],['audio','Voice notes'],['file','PDFs']] as const).map(([value,label]) => <button key={value} className={assetFilter === value ? 'active' : ''} aria-pressed={assetFilter === value} onClick={() => setAssetFilter(value)}>{label}</button>)}
              </div>
              <label className="search-box"><Search size={14}/><input aria-label="Search media" placeholder="Search media" value={assetSearch} onChange={event => setAssetSearch(event.target.value)}/></label>
            </div>
            <div className="asset-target"><div><small>ATTACHMENT TARGET</small><b>{active?.title ?? 'No active project'}</b><span>{selected?.text || selected?.fileName || 'Select a message in the editor'}</span></div><button className="btn" onClick={() => navigate('editor')}>Change target</button></div>
            {projectsSectionLoading ? renderAssetCardSkeletons(4) : filteredLibraryAssets.length ? <div className="asset-grid">{filteredLibraryAssets.map(asset => {
              const source = resolveMediaUrl(asset.key);
              const failure = getMediaFailureReason(asset.key);
              return <article className="asset-card" key={asset.id}>
                <div className="asset-preview">{source ? (asset.kind === 'audio' ? <audio className="asset-audio" src={source} controls preload="metadata" aria-label="Voice note playback" onError={() => handleResolvedMediaError(asset.key, 'audio')}/> : asset.kind === 'video' ? <video className="asset-video" src={source} controls playsInline preload="metadata" aria-label="Conversation video preview" onError={() => handleResolvedMediaError(asset.key, 'video')}/> : asset.kind === 'file' ? <a className="asset-file-preview" href={source} target="_blank" rel="noreferrer"><FileText size={30}/><span>{asset.description}</span><small>Open PDF</small></a> : <img src={source} alt={asset.description} loading="lazy" onError={() => handleResolvedMediaError(asset.key, 'image')}/>) : failure ? <div className="asset-placeholder media-failed" title={failure}>{asset.kind === 'audio' ? <Mic size={22}/> : asset.kind === 'video' ? <Film size={22}/> : asset.kind === 'file' ? <FileText size={22}/> : <ImagePlus size={22}/>}<span>{failure}</span>{canRetryMediaKey(asset.key) && <button type="button" className="media-retry-btn" onClick={() => retryMediaAsset(asset.key)}>Retry</button>}</div> : <div className="asset-placeholder">{asset.kind === 'audio' ? <Mic size={22}/> : asset.kind === 'video' ? <Film size={22}/> : asset.kind === 'file' ? <FileText size={22}/> : <ImagePlus size={22}/>}<span>{firebaseSession || isLocalMediaKey(asset.key) ? 'Loading private media…' : 'Sign in to load private media'}</span></div>}</div>
                <div className="asset-card-body"><b>{asset.projectTitle}</b><span>{asset.kind === 'audio' ? 'Voice note · ' : asset.kind === 'video' ? 'Video · ' : asset.kind === 'file' ? 'PDF · ' : 'Image · '}{asset.description}</span><button className="btn primary" disabled={!selected || !active} onClick={() => attachLibraryAsset(asset)}>Attach to selected message</button><button className="btn" onClick={() => { const project = projects.find(item => item.id === asset.projectId); if (project) openProject(project); }}>Open project <ArrowUp size={12}/></button></div>
              </article>;
            })}</div> : libraryAssets.length ? <div className="empty-state"><Search size={25}/><b>No matching media</b><span>Try another search or switch the media filter.</span><button className="btn" onClick={() => { setAssetSearch(''); setAssetFilter('all'); }}>Clear filters</button></div> : <div className="empty-state"><ImagePlus size={25}/><b>Your asset library is empty</b><span>Images, videos, voice notes and PDFs you attach to conversations will appear here, ready to reuse and review.</span><button className="btn primary" onClick={() => { setChoice('blank'); setModal('create'); }}>Create a project</button></div>}
          </section>
        ) : (
          <>
        {!authPending && firebaseSession && (() => {
          const hasMediaOrRegistryWarning = cloudSyncSummary.status === 'media-failed' || cloudSyncSummary.status === 'media-missing' || cloudSyncSummary.status === 'registry-degraded';
          const effectivePhase = syncProgress.phase === 'error' || hasMediaOrRegistryWarning
            ? 'error'
            : cloudSyncSummary.status === 'syncing-media'
              ? 'reconciling'
              : syncProgress.phase;
          const heading = syncProgress.phase === 'error'
            ? 'Sync needs attention'
            : cloudSyncSummary.status === 'syncing-media'
              ? 'Uploading local media to cloud storage'
              : hasMediaOrRegistryWarning
                ? cloudSyncSummary.label
                : syncProgress.phase === 'complete'
                  ? 'Cloud backup is up to date'
                  : syncProgress.phase === 'reconciling'
                    ? 'Updating your project library'
                    : 'Checking your cloud library';
          const detailText = (hasMediaOrRegistryWarning || cloudSyncSummary.status === 'syncing-media')
            ? cloudSyncSummary.detail
            : (syncProgress.detail || 'Your local projects remain available while cloud sync runs.');
          return <section className={`sync-overview sync-${effectivePhase}`} role="status" aria-live="polite"><div className="sync-overview-copy"><span className="sync-overview-icon">{effectivePhase === 'error' ? '!' : effectivePhase === 'complete' ? '✓' : '↻'}</span><div><b>{heading}</b><span>{detailText}</span></div></div>{syncProgress.phase === 'reconciling' && syncProgress.total > 0 && <div className="sync-overview-progress" aria-label={`Synced ${syncProgress.completed} of ${syncProgress.total} projects`}><div><span>{syncProgress.completed} of {syncProgress.total}</span><b>{Math.round(syncProgress.completed / syncProgress.total * 100)}%</b></div><i><span style={{ width: `${Math.round(syncProgress.completed / syncProgress.total * 100)}%` }}/></i></div>}{syncProgress.phase === 'error' && <button className="btn" onClick={() => setFirebaseSession(current => current ? { ...current } : current)}>Retry sync</button>}{cloudSyncSummary.canRetryMedia && <button className="btn" onClick={retryFailedLocalMigrations}>Retry media sync</button>}</section>;
        })()}
        <section className="stats" aria-busy={statsLoading}>
          <div className="stat"><div className="stat-top">Total projects <span className="stat-icon"><FolderOpen size={15}/></span></div>{statsLoading ? <span className="skeleton skeleton-stat-value" aria-hidden="true"/> : <strong>{(projects.length + browserProjects.length + gmailProjects.length + motionProjects.length).toString().padStart(2, '0')}</strong>}<small>Across all 4 studios</small></div>
          <div className="stat"><div className="stat-top">Conversations <span className="stat-icon"><MessageCircle size={15}/></span></div>{statsLoading ? <span className="skeleton skeleton-stat-value" aria-hidden="true"/> : <strong>{projects.reduce((sum, project) => sum + project.state.messages.length, 0)}</strong>}<small>Across all projects</small></div>
          <div className="stat"><div className="stat-top">Media assets <span className="stat-icon"><ImagePlus size={15}/></span></div>{statsLoading ? <span className="skeleton skeleton-stat-value" aria-hidden="true"/> : <strong>{projects.reduce((sum, project) => sum + project.state.messages.filter(message => message.imageUrl || message.videoUrl || message.audioUrl || message.fileUrl).length + (project.state.config.backgroundVideo ? 1 : 0), 0)}</strong>}<small>Images, videos, voice notes and files</small></div>
          <div className="stat" style={{ cursor: 'pointer' }} onClick={() => navigate('exports')} role="button" tabIndex={0} onKeyDown={event => { if (event.key === 'Enter') navigate('exports'); }}><div className="stat-top">My Exports <span className="stat-icon"><Film size={15}/></span></div><strong>{trackedExportJobs.filter(j => !['completed', 'failed', 'cancelled'].includes(j.phase)).length || 'R2'}</strong><small>Persistent MP4 library →</small></div>
        </section>
        <Suspense fallback={null}>
          <LazyMotionProjectsSection
            projects={motionProjects}
            loading={motionSectionLoading}
            menuProjectId={motionProjectMenuId}
            onToggleMenu={setMotionProjectMenuId}
            onOpen={openMotionProject}
            onCreate={preset => void createAndOpenMotionProject(preset)}
            onDuplicate={project => void duplicateMotionProject(project)}
            onDelete={removeMotionProject}
            dateLabel={dateLabel}
          />
        </Suspense>
        <section className="browser-project-library">
          <div className="section-head"><div><h2>Gmail simulations</h2><span>{gmailSectionLoading ? <span className="skeleton skeleton-inline skeleton-w-lg" aria-hidden="true"/> : `${gmailProjects.length} email simulation${gmailProjects.length === 1 ? '' : 's'} · Interactive Material 3 mobile inbox & MP4 export`}</span></div><button className="btn" onClick={() => void createAndOpenGmailProject()}>New Gmail Simulation <ArrowUp size={13}/></button></div>
          {gmailSectionLoading ? <div className="project-grid" aria-busy="true" aria-label="Loading Gmail simulations">{renderProjectCardSkeletons(2, 'gmail-skel')}</div> : gmailProjects.length ? <div className="project-grid">{gmailProjects.map(project => <article className={`project ${gmailProjectMenuId === project.id ? 'project-menu-open' : ''}`} key={project.id} onClick={() => openGmailProject(project)} tabIndex={0} onKeyDown={event => { if (event.key === 'Enter') openGmailProject(project); }}><div className="project-body"><div className="project-card-top"><span className="project-platform">Gmail · Mobile</span><button className="dots" aria-label="Gmail project options" aria-expanded={gmailProjectMenuId === project.id} onClick={event => { event.stopPropagation(); setGmailProjectMenuId(current => current === project.id ? null : project.id); }}><MoreHorizontal size={17}/></button></div><div className="project-card-title">{project.title}</div>{gmailProjectMenuId === project.id && <div className="project-menu" onClick={event => event.stopPropagation()}><button onClick={() => openGmailProject(project)}>Open project</button><button className="danger" onClick={() => removeGmailProject(project)}>Delete project</button></div>}<div className="project-meta"><span>{project.threads.length} threads · {project.timeline.length} steps</span><span>Edited {dateLabel(project.updatedAt)}</span></div><div className="project-foot"><span className="pill">Gmail simulation</span><span className="people"><i><Mail size={12}/></i></span></div></div></article>)}</div> : <div className="empty-state"><Mail size={25}/><b>No Gmail simulations yet</b><span>Create an interactive mobile Gmail story with incoming email notifications, threads, replies, and MP4 export.</span><button className="btn primary" onClick={() => void createAndOpenGmailProject()}>Create Gmail simulation</button></div>}
        </section>
        <section className="browser-project-library">
          <div className="section-head"><div><h2>Google Search projects</h2><span>{browserSectionLoading ? <span className="skeleton skeleton-inline skeleton-w-lg" aria-hidden="true"/> : `${browserProjects.length} browser simulation${browserProjects.length === 1 ? '' : 's'} · Separate from conversation projects`}</span></div><button className="btn" onClick={() => { setBrowserInitialProjectId(''); navigate('browser-editor'); }}>Open Google Search Studio <ArrowUp size={13}/></button></div>
          {browserSectionLoading ? <div className="project-grid" aria-busy="true" aria-label="Loading Google Search projects">{renderProjectCardSkeletons(2, 'browser-skel')}</div> : browserProjects.length ? <div className="project-grid">{browserProjects.map(project => <article className={`project ${browserProjectMenuId === project.id ? 'project-menu-open' : ''}`} key={project.id} onClick={() => openBrowserProject(project)} tabIndex={0} onKeyDown={event => { if (event.key === 'Enter') openBrowserProject(project); }}><div className="project-body"><div className="project-card-top"><span className="project-platform">Google Search · Chrome</span><button className="dots" aria-label="Browser project options" aria-expanded={browserProjectMenuId === project.id} onClick={event => { event.stopPropagation(); setBrowserProjectMenuId(current => current === project.id ? null : project.id); }}><MoreHorizontal size={17}/></button></div><div className="project-card-title">{project.title}</div>{browserProjectMenuId === project.id && <div className="project-menu" onClick={event => event.stopPropagation()}><button onClick={() => openBrowserProject(project)}>Open project</button><button className="danger" onClick={() => void removeBrowserProject(project)}>Delete project</button></div>}<div className="project-meta"><span>{project.scenes.length} scenes</span><span>Edited {dateLabel(project.updatedAt)}</span></div><div className="project-foot"><span className="pill">Browser simulation</span><span className="people"><i><Search size={12}/></i></span></div></div></article>)}</div> : <div className="empty-state"><Search size={25}/><b>No Google Search projects yet</b><span>Create a Chrome and Google Search simulation. Browser projects stay separate from WhatsApp conversations.</span><button className="btn primary" onClick={() => { setBrowserInitialProjectId(''); navigate('browser-editor'); }}>Create browser project</button></div>}
        </section>
        <div className="section-head"><div><h2>{view === 'projects' ? 'Project library' : 'Recent projects'}</h2><span>{projectsSectionLoading ? <span className="skeleton skeleton-inline skeleton-w-md" aria-hidden="true"/> : view === 'projects' ? `${filtered.length} projects` : 'Your latest creative work'}</span></div><div className="library-tools"><label className="search-box"><Search size={14}/><input aria-label="Search projects" value={search} onChange={event => setSearch(event.target.value)} placeholder="Search projects"/></label><button className="btn" onClick={() => navigate('projects')}>View all <ArrowUp size={13}/></button></div></div>
        <section className="project-grid" aria-busy={projectsSectionLoading}>
          <button className="project create-card" onClick={() => { setChoice('blank'); setModal('create'); }}><div className="create-plus"><Plus size={23}/></div><b>Create a new project</b><span>Start with a blank conversation</span></button>
          {projectsSectionLoading ? renderProjectCardSkeletons(3, 'project-skel') : filtered.map((project, index) => <article className={`project ${projectMenuId === project.id ? 'project-menu-open' : ''}`} key={project.id} onClick={() => openProject(project)} tabIndex={0} onKeyDown={event => { if (event.key === 'Enter') openProject(project); }}>
            <div className="project-body"><div className="project-card-top"><span className="project-platform">{project.state.config.groupMembers?.length ? (project.state.config.groupName?.trim() || 'Group chat') : project.state.config.platform}</span><button className="dots" aria-label="Project options" aria-expanded={projectMenuId === project.id} onClick={event => { event.stopPropagation(); setProjectMenuId(current => current === project.id ? null : project.id); }}><MoreHorizontal size={17}/></button></div><div className="project-card-title">{project.title}</div>{projectMenuId === project.id && <div className="project-menu" onClick={event => event.stopPropagation()}><button onClick={() => duplicateProject(project)}>Duplicate project</button><button className="danger" onClick={() => void removeProject(project)}>Delete project</button></div>}<div className="project-meta"><span>{project.state.messages.length} messages</span><span>Edited {dateLabel(project.updatedAt)}</span></div><div className="project-foot"><span className="pill">Draft</span><span className="people" aria-label={[project.state.config.personA.name, project.state.config.personB.name, ...(project.state.config.groupMembers ?? []).map(member => member.name)].join(', ')}><i>{initials(project.state.config.personA.name)}</i><i>{initials(project.state.config.personB.name)}</i>{(project.state.config.groupMembers ?? []).slice(0, 2).map(member => <i key={member.id}>{initials(member.name)}</i>)}</span></div></div>
          </article>)}
        </section>
        {!projectsSectionLoading && !filtered.length && <div className="empty-state"><FolderOpen size={25}/><b>No projects found</b><span>Try another search or create a new conversation.</span></div>}
          </>
        )}
      </div> : !whatsappStylesReady ? <div className="workspace editor-workspace" role="status" aria-live="polite" aria-label="Preparing WhatsApp editor" style={{display:'grid',placeItems:'center',minHeight:'60vh',background:'#f5f7f5'}}>
        <div style={{width:'min(320px,100%)',display:'grid',gap:12,padding:24,borderRadius:16,background:'#fff',border:'1px solid #e5ece7'}}>
          <div style={{height:12,width:'48%',borderRadius:8,background:'#e7eee9'}}/>
          <div style={{height:34,width:'100%',borderRadius:9,background:'#f0f4f1'}}/>
          <div style={{height:340,width:'100%',borderRadius:18,background:'linear-gradient(90deg,#edf2ee 25%,#f7f9f7 50%,#edf2ee 75%)',backgroundSize:'200% 100%'}}/>
          <div style={{height:10,width:'62%',borderRadius:8,background:'#e7eee9'}}/>
          <span style={{fontSize:12,color:'#718078',textAlign:'center'}}>Preparing conversation simulator…</span>
        </div>
      </div> : <div className="workspace editor-workspace">
        <div className="editor-head"><button className="back" onClick={() => navigate('projects')}><ArrowLeft size={15}/> Projects</button><div className="editor-title"><input aria-label="Project title" maxLength={120} value={title} onChange={event => { if (activeId) dirtyProjectIdsRef.current.add(activeId); setProjects(current => current.map(project => project.id === activeId ? touchProjectRevision({ ...project, title: event.target.value }) : project)); }}/><p title={cloudSyncSummary.detail}>{authPending ? <span className="skeleton skeleton-inline skeleton-w-md" aria-hidden="true"/> : cloudSyncSummary.status === 'synced' ? 'Synced to Firebase' : cloudSyncSummary.label}{!authPending && cloudSyncSummary.canRetryMedia && <> · <button type="button" className="media-retry-btn" onClick={retryFailedLocalMigrations}>Retry media sync</button></>} · Fictional conversation simulation</p></div></div>
        <nav className="editor-tabs" aria-label="Editor sections" role="tablist">
          <button type="button" role="tab" aria-selected={editorTab === 'messages'} className={editorTab === 'messages' ? 'active' : ''} onClick={() => openEditorTab('messages')}><MessageCircle size={15}/> Messages</button>
          <button type="button" role="tab" aria-selected={editorTab === 'people'} className={editorTab === 'people' ? 'active' : ''} onClick={() => openEditorTab('people')}><Users size={15}/> People</button>
          <button type="button" role="tab" aria-selected={editorTab === 'chat-list'} className={editorTab === 'chat-list' ? 'active' : ''} onClick={() => openEditorTab('chat-list')}><Archive size={15}/> Chat list</button>
          <button type="button" role="tab" aria-selected={editorTab === 'media'} className={editorTab === 'media' ? 'active' : ''} onClick={() => openEditorTab('media')}><ImagePlus size={15}/> Media &amp; style</button>
          <button type="button" role="tab" aria-selected={editorTab === 'export'} className={editorTab === 'export' ? 'active' : ''} onClick={() => openEditorTab('export')}><Download size={15}/> Export</button>
        </nav>
        <div className={mobileEditorTabOpen ? "editor-layout mobile-sheet-open" : "editor-layout"}>
          {mobileEditorTabOpen && <button type="button" className="editor-tab-backdrop" aria-label="Close editor settings" onClick={() => setMobileEditorTabOpen(false)}/> }
          <section className="panel messages-panel" hidden={editorTab !== 'messages'}><div className="panel-head"><div><b>Conversation</b><small>{chat.state.messages.length} messages · Select to edit</small></div><button type="button" className="editor-tab-close" aria-label="Close editor tab" onClick={() => setMobileEditorTabOpen(false)}><X size={18}/></button></div><div className="panel-content">
            <div className="timeline-label"><span>Today</span><span>{chat.state.messages.length} items</span></div>
            <div className="message-list">{chat.state.messages.map((message, index) => { const person = messagePerson(message); const thumbRef = message.imageUrl ?? message.videoThumbnailUrl; const thumbnail = resolveMediaUrl(thumbRef); const thumbFailure = getMediaFailureReason(thumbRef); return <button key={message.id} className={`message ${selected?.id === message.id ? 'selected' : ''}`} onClick={() => setSelectedId(message.id)}><div className="msg-avatar" style={{ background: person.avatarColor }}>{initials(person.name)}</div><div className="msg-info"><b>{person.name} <span>· {message.eventType === 'call' ? (message.callOutcome === 'missed' ? 'Missed voice call' : message.callType === 'video' ? 'Video call' : 'Voice call') : message.imageUrl ? 'Image' : message.videoUrl ? 'Video' : message.audioUrl ? 'Voice note' : message.fileUrl ? 'PDF' : 'Text'}</span></b><p>{message.audioUrl ? `Voice message${message.duration ? ` · ${formatMediaDuration(message.duration)}` : ''}` : message.videoUrl ? (message.text || `Video${message.duration ? ` · ${formatMediaDuration(message.duration)}` : ''}`) : message.text || 'Media message'}</p>{thumbRef && <span className="message-media-thumb">{thumbnail ? <img src={thumbnail} alt={message.videoUrl ? 'Video thumbnail' : 'Conversation image thumbnail'} onError={() => handleResolvedMediaError(thumbRef, message.imageUrl ? 'image' : 'thumbnail')}/> : thumbFailure ? 'Media preview unavailable' : 'Loading media preview…'}</span>}</div><span className="msg-time">{message.timestamp}</span><span className="message-index">{index + 1}</span></button>; })}</div>
            <button className="add-message" onClick={addMessage}><Plus size={15}/> Add a message</button>
            <div className="add-media-actions">
              <button type="button" className={stagedMediaMode === 'audio' ? 'active' : ''} onClick={() => setStagedMediaMode(current => current === 'audio' ? null : 'audio')}><Mic size={13}/> + Voice note</button>
              <button type="button" className={stagedMediaMode === 'video' ? 'active' : ''} onClick={() => setStagedMediaMode(current => current === 'video' ? null : 'video')}><Video size={13}/> + Video</button>
            </div>
            {stagedMediaMode && <Suspense fallback={<div className="wa-staged-media-composer">Loading media uploader…</div>}><LazyMediaMessageComposer mode={stagedMediaMode} personA={personA} personB={personB} groupMembers={groupMembers} busy={uploadBusy} onAddVoiceNote={handleAddStagedVoiceNote} onAddVideoMessage={handleAddStagedVideoMessage} onClose={() => setStagedMediaMode(null)}/></Suspense>}
            <div className="add-call-actions"><button type="button" onClick={() => addCallEvent('incoming')}><PhoneIncoming size={13}/> Incoming call</button><button type="button" onClick={() => addCallEvent('incoming', 'missed')}><PhoneMissed size={13}/> Missed call</button><button type="button" onClick={() => addCallEvent('outgoing')}><PhoneOutgoing size={13}/> Outgoing call</button></div>
            {selected && <div className="message-editor"><div className="editor-subhead"><b>Edit selected message</b><div><button onClick={() => moveMessage(-1)} title="Move up" aria-label="Move message up"><ArrowUp size={14}/></button><button onClick={() => moveMessage(1)} title="Move down" aria-label="Move message down"><ArrowDown size={14}/></button><button aria-label="Delete selected message" onClick={() => { chat.removeMessage(selected.id); setSelectedId(chat.state.messages.find(message => message.id !== selected.id)?.id ?? ''); notify('Message removed'); }} title="Delete message"><Trash2 size={14}/></button></div></div>
              <div className="field"><label htmlFor="message-text">MESSAGE TEXT</label><textarea id="message-text" rows={3} value={selected.text} onChange={event => updateSelected({ text: event.target.value })}/></div>
              {selected.audioUrl && <section className="field message-media-editor voice-note-editor" aria-label="Voice note settings"><label className="voice-note-editor-title">VOICE NOTE</label><div className="message-media-preview voice-note-player">{resolveMediaUrl(selected.audioUrl) ? <audio className="asset-audio" controls preload="metadata" aria-label="Voice note audio preview" src={resolveMediaUrl(selected.audioUrl)} onError={() => handleResolvedMediaError(selected.audioUrl, 'audio')}/> : getMediaFailureReason(selected.audioUrl) ? <span className="media-error-inline">{getMediaFailureReason(selected.audioUrl)} {canRetryMediaKey(selected.audioUrl) && <button type="button" className="media-retry-btn" onClick={() => retryMediaAsset(selected.audioUrl)}>Retry</button>}</span> : <span>Loading voice note preview…</span>}</div><div className="message-media-actions voice-note-editor-actions"><button type="button" className="btn" onClick={() => audioInputRef.current?.click()} disabled={uploadBusy}><Mic size={13}/>{uploadBusy ? 'Uploading…' : 'Replace audio'}</button><button type="button" className="btn" onClick={() => { updateSelected({ audioUrl: undefined, audioMimeType: undefined, audioWaveform: undefined, audioTranscript: undefined, audioPlayed: undefined, messageType: undefined, duration: undefined }); notify('Voice note removed from this message.'); }}><Trash2 size={13}/> Remove voice note</button></div><div className="field voice-note-transcript-field"><label htmlFor="audio-transcript">VOICE NOTE TRANSCRIPT</label><textarea id="audio-transcript" rows={3} maxLength={5000} value={selected.audioTranscript ?? ''} onChange={event => updateSelected({ audioTranscript: event.target.value })} placeholder="Optional transcript shown beneath the voice note"/></div><label className="chat-list-scroll-toggle voice-note-played-toggle"><input type="checkbox" checked={Boolean(selected.audioPlayed)} onChange={event => updateSelected({ audioPlayed: event.target.checked })}/> Mark voice note as played</label><small className="voice-note-editor-hint">Playback speed, waveform, transcript visibility and played state are preserved in the project.</small></section>}
              {selected.videoUrl && <section className="field message-media-editor video-message-editor" aria-label="Video attachment settings"><label>VIDEO ATTACHMENT</label><div className="message-media-preview">{resolveMediaUrl(selected.videoUrl) ? <video className="asset-video" controls playsInline preload="metadata" poster={resolveMediaUrl(selected.videoThumbnailUrl)} src={resolveMediaUrl(selected.videoUrl)} onError={() => handleResolvedMediaError(selected.videoUrl, 'video')}/> : getMediaFailureReason(selected.videoUrl) ? <span className="media-error-inline">{getMediaFailureReason(selected.videoUrl)} {canRetryMediaKey(selected.videoUrl) && <button type="button" className="media-retry-btn" onClick={() => retryMediaAsset(selected.videoUrl)}>Retry</button>}</span> : <span>Loading video preview…</span>}</div><div className="message-media-actions"><button type="button" className="btn" onClick={() => videoInputRef.current?.click()} disabled={uploadBusy}><Video size={13}/>{uploadBusy ? 'Uploading…' : 'Replace video'}</button><button type="button" className="btn" onClick={() => videoThumbInputRef.current?.click()} disabled={uploadBusy}><ImagePlus size={13}/> Thumbnail</button><button type="button" className="btn" onClick={() => { updateSelected({ videoUrl: undefined, videoThumbnailUrl: undefined, videoWidth: undefined, videoHeight: undefined, videoMimeType: undefined, videoViewerDelayMs: undefined, videoViewerDurationMs: undefined, duration: undefined }); notify('Video removed from this message.'); }}><Trash2 size={13}/> Remove</button></div><label className="image-viewer-scene-toggle"><input type="checkbox" checked={selected.videoViewerDurationMs !== 0} onChange={event => updateSelected({ videoViewerDelayMs: selected.videoViewerDelayMs ?? 1_000, videoViewerDurationMs: event.target.checked ? Math.min(12_000, Math.max(2_000, Math.round((selected.duration ?? 4) * 1_000))) : 0 })}/> Open full-screen WhatsApp video viewer in preview and export</label>{selected.videoViewerDurationMs !== 0 && <><div className="field image-viewer-duration"><label htmlFor="video-viewer-delay">VIDEO CLICK DELAY · {((selected.videoViewerDelayMs ?? 1_000) / 1000).toFixed(1)}s</label><input id="video-viewer-delay" type="range" min="0" max="5000" step="100" value={selected.videoViewerDelayMs ?? 1_000} onChange={event => updateSelected({ videoViewerDelayMs: Number(event.target.value) })}/><small>Wait after the video bubble appears in chat before opening the video viewer.</small></div><div className="field image-viewer-duration"><label htmlFor="video-viewer-duration">VIDEO PLAY DURATION · {((selected.videoViewerDurationMs ?? Math.min(12_000, Math.max(2_000, Math.round((selected.duration ?? 4) * 1_000)))) / 1000).toFixed(1)}s</label><input id="video-viewer-duration" type="range" min="1000" max="15000" step="500" value={selected.videoViewerDurationMs ?? Math.min(12_000, Math.max(2_000, Math.round((selected.duration ?? 4) * 1_000)))} onChange={event => updateSelected({ videoViewerDurationMs: Number(event.target.value) })}/><small>Plays inside the WhatsApp Video Viewer during preview and video export before continuing.</small></div></>}</section>}
               {selected.imageUrl && <div className="field message-media-editor"><label>IMAGE ATTACHMENT</label><div className="message-media-preview">{resolveMediaUrl(selected.imageUrl) ? <img src={resolveMediaUrl(selected.imageUrl)} alt="Selected conversation attachment" onError={() => handleResolvedMediaError(selected.imageUrl, 'image')}/> : getMediaFailureReason(selected.imageUrl) ? <span className="media-error-inline">{getMediaFailureReason(selected.imageUrl)} {canRetryMediaKey(selected.imageUrl) && <button type="button" className="media-retry-btn" onClick={() => retryMediaAsset(selected.imageUrl)}>Retry</button>}</span> : <span>Loading image preview…</span>}</div><div className="message-media-actions"><button className="btn" onClick={() => messageImageInputRef.current?.click()} disabled={uploadBusy}><ImagePlus size={13}/>{uploadBusy ? 'Uploading…' : 'Replace image'}</button><button className="btn" onClick={() => { updateSelected({ imageUrl: undefined, imageViewerDurationMs: undefined }); notify('Image removed from this message.'); }}><Trash2 size={13}/> Remove image</button></div><label className="image-viewer-scene-toggle"><input type="checkbox" checked={selected.imageViewerDurationMs !== 0} onChange={event => updateSelected({ imageViewerDelayMs: selected.imageViewerDelayMs ?? 2_000, imageViewerDurationMs: event.target.checked ? 1_800 : 0 })}/> Include full-screen image-view scene in preview and export</label>{selected.imageViewerDurationMs !== 0 && <><div className="field image-viewer-duration"><label htmlFor="image-viewer-delay">IMAGE CLICK DELAY · {((selected.imageViewerDelayMs ?? 2_000) / 1000).toFixed(1)}s</label><input id="image-viewer-delay" type="range" min="0" max="5000" step="100" value={selected.imageViewerDelayMs ?? 2_000} onChange={event => updateSelected({ imageViewerDelayMs: Number(event.target.value) })}/><small>Wait after the image appears in chat before opening it. Set to 0s for an immediate click.</small></div><div className="field image-viewer-duration"><label htmlFor="image-viewer-duration">IMAGE VIEW DURATION · {((selected.imageViewerDurationMs ?? 1_800) / 1000).toFixed(1)}s</label><input id="image-viewer-duration" type="range" min="800" max="5000" step="100" value={selected.imageViewerDurationMs ?? 1_800} onChange={event => updateSelected({ imageViewerDurationMs: Number(event.target.value) })}/><small>After the image opens, it stays visible for this duration, then the normal message delay runs before the next message.</small></div></>}</div>}
              <div className="field-row"><div className="field"><label htmlFor="message-sender">SENDER</label><select id="message-sender" value={selected.senderId ?? selected.sender} onChange={event => { const value = event.target.value; updateSelected(value === 'A' || value === 'B' ? { sender: value, senderId: undefined, ...(value === 'A' ? { callOutcome: 'completed' as const } : {}) } : { sender: 'B', senderId: value }); }}><option value="A">{personA.name}</option><option value="B">{personB.name}</option>{groupMembers.map(member => <option key={member.id} value={member.id}>{member.name}</option>)}</select></div><div className="field"><label htmlFor="message-time">TIME</label><input id="message-time" value={selected.timestamp} onChange={event => updateSelected({ timestamp: event.target.value })}/></div></div>
              {selected.eventType === 'call' ? <div className="call-event-editor">
                {(selected.sender !== 'A' || Boolean(selected.senderId)) && <div className="field"><label htmlFor="call-outcome">INCOMING CALL OUTCOME</label><select id="call-outcome" aria-label="Incoming call outcome" value={selected.callOutcome ?? 'completed'} onChange={event => updateSelected({ callOutcome: event.target.value as NonNullable<Message['callOutcome']>, callDurationSeconds: event.target.value === 'missed' ? 0 : Math.max(1, selected.callDurationSeconds || 23) })}><option value="completed">{selected.callType === 'video' ? 'Video call (answered)' : 'Voice call (answered)'}</option>{selected.callType !== 'video' && <option value="missed">Missed voice call</option>}</select><small>Choose whether the contact's call was answered or missed.</small></div>}
                {selected.callOutcome !== 'missed' && <><div className="field"><label htmlFor="call-display-mode">CALL SCREEN STATUS</label><select id="call-display-mode" aria-label="Call screen status" value={selected.callDisplayMode ?? 'duration'} onChange={event => updateSelected({ callDisplayMode: event.target.value as Message['callDisplayMode'] })}><option value="calling">Calling…</option><option value="ringing">Ringing…</option><option value="duration">Live duration counter</option></select><small>Choose what appears beneath the contact name during the simulated call.</small></div>
                <div className="field"><label htmlFor="call-duration">CONNECTED CALL DURATION · {selected.callDurationSeconds ?? 5}s</label><input id="call-duration" aria-label="Connected call duration" type="range" min="1" max="300" step="1" value={selected.callDurationSeconds ?? 5} onChange={event => updateSelected({ callDurationSeconds: Number(event.target.value) })}/><small>The simulated call stays on screen for this duration before its history bubble appears.</small></div></>}
              </div> : <div className="field"><label htmlFor="message-delay">MESSAGE DELAY · {(selected.delayMs / 1000).toFixed(1)}s</label><input id="message-delay" type="range" min="1000" max="12000" step="500" value={selected.delayMs} onChange={event => updateSelected({ delayMs: Number(event.target.value) })}/></div>}
              {selected.eventType !== 'call' && (selected.sender !== 'A' || Boolean(selected.senderId)) && <Suspense fallback={null}><LazyReactionEditor
                reaction={selected.reaction}
                delayMs={selected.reactionDelayMs}
                onChange={reaction => updateSelected({ reaction, reactionDelayMs: reaction ? selected.reactionDelayMs ?? 900 : undefined })}
                onDelayChange={reactionDelayMs => updateSelected({ reactionDelayMs })}
              /></Suspense>}
              <label className="scene-break-toggle"><input aria-label="Return to WhatsApp chat list after this message" type="checkbox" checked={Boolean(selected.sceneBreakAfter)} onChange={event => updateSelected({ sceneBreakAfter: event.target.checked })}/> Return to WhatsApp chat list after this message</label><small className="scene-break-help">Each selected message creates one chat-list visit, then resumes this same conversation. Select multiple messages for repeated visits.</small>
              {selected.sceneBreakAfter && <div className="field scene-transition-duration"><label htmlFor="scene-transition-ms">SCENE TRANSITION · {((selected.sceneTransitionMs ?? 1_100) / 1000).toFixed(1)}s</label><input id="scene-transition-ms" aria-label="Scene transition duration" type="range" min="500" max="5000" step="100" value={selected.sceneTransitionMs ?? 1_100} onChange={event => updateSelected({ sceneTransitionMs: Number(event.target.value) })}/><small>Choose the exact point where the chat list appears. Its display duration is used in preview, WebM and GIF exports.</small></div>}
            </div>}
          </div></section>
          <section className="preview-column"><div className="phone-stage"><DeviceViewportFrame previewSize={chat.state.config.previewSize ?? DEFAULT_MOBILE_PREVIEW_SIZE} frameInset={14} fitHeight><div className={`phone platform-${chat.state.config.platform} preview-${chat.state.config.previewSize ?? DEFAULT_MOBILE_PREVIEW_SIZE}${backgroundVideoActive ? ' has-background-video' : ''}${effectiveCallScreen ? ' in-call' : ''}`} style={{ position: 'relative', width: getMobilePreviewPreset(chat.state.config.previewSize).viewportWidth + 14, height: getMobilePreviewPreset(chat.state.config.previewSize).viewportHeight + 14 }} data-screen={effectivePhoneScreen} ref={phoneRef}>{backgroundVideoActive && <><video ref={backgroundVideoRef} className="phone-background-video" src={backgroundVideoSource} crossOrigin={/^https?:\/\//i.test(backgroundVideoSource) ? 'anonymous' : undefined} autoPlay muted loop playsInline preload="auto" aria-hidden="true" onError={() => handleResolvedMediaError(backgroundVideoKey, 'background-video')}/><div className="phone-video-scrim"/><div className="phone-reels-rail" aria-hidden="true"><span>♡<small>10K</small></span><span>◯<small>45</small></span><span>↗<small>475</small></span><span>▱<small>1,188</small></span></div><div className="phone-reels-caption"><b>@{backgroundUsername}</b><span>{backgroundCaption}</span></div></>}<div className="phone-top"><span className="phone-time">5:37</span><span className="phone-status-icons" aria-label="Mobile network, Wi-Fi and battery"><Signal size={13} strokeWidth={2.4}/><Wifi size={14} strokeWidth={2.2}/><span className="phone-battery-percent">100%</span><BatteryFull size={17} strokeWidth={2}/></span></div>{phoneNotification && chat.state.config.notificationsEnabled !== false && <div className="wa-notification-banner" role="status" style={{ position: 'absolute', top: 28, left: 7, right: 7, zIndex: 8, boxSizing: 'border-box' }}><b>{phoneNotificationSender || phoneConversationName}</b><span>{phoneNotification}</span></div>}{effectivePhoneScreen === 'home' ? <><div className="wa-home-head"><b>WhatsApp</b><div><button aria-label="Open camera or photo picker" title="Camera" onClick={() => imageInputRef.current?.click()}><Camera size={23}/></button><button aria-label="More options" title="More options" onClick={() => setHomeMenuOpen(value => !value)}><MoreVertical size={23}/></button></div>{homeMenuOpen && <div className="wa-home-menu"><button onClick={() => { setShowArchivedChats(true); setHomeMenuOpen(false); }}>Archived chats</button><button onClick={() => { setPhoneSearch(''); setHomeMenuOpen(false); }}>Clear search</button></div>}</div>{phoneHomeTab === 'Chats' || phoneHomeTab === 'Communities' ? <><label className="wa-search"><Search size={22}/><input aria-label="Search chats" placeholder="Ask Meta AI or Search" value={phoneSearch} onChange={event => setPhoneSearch(event.target.value)}/></label>{phoneHomeTab === 'Chats' && <button className={'wa-archived-row' + (showArchivedChats ? ' selected' : '')} onClick={() => setShowArchivedChats(value => !value)}><Archive size={22}/><b>{showArchivedChats ? 'Back to chats' : 'Archived'}</b><span>{showArchivedChats ? <ArrowLeft size={16}/> : (chatListEntries.filter(entry => entry.archived).length + (chat.state.config.currentChatArchived ? 1 : 0) || '')}</span></button>}<div className={"wa-chat-list" + (chat.state.config.chatListScrollable === false ? " no-scroll" : "")} data-chat-count={phoneChatItems.length}>{phoneChatItems.length ? phoneChatItems.map(item => { const resolvedItemAvatar = resolveMediaUrl(item.avatar) ?? item.avatar; return <button className={'wa-chat-row' + (item.active ? ' active' : '')} key={item.id} onClick={() => {
        stopAllVoiceNotePlayback(); setPlaying(false); setSimActive(false); setShowArchivedChats(false);
        if (item.kind === 'project') { const project = projects.find(candidate => candidate.id === item.id); if (project) openProject(project); }
        else { setActivePhoneChatId(item.id); setPhoneScreen('chat'); setVisibleCount(item.kind === 'configured' ? (chatListEntries.find(entry => entry.id === item.id)?.messages?.length ?? 0) : chat.state.messages.length); }
      }}><span className={'wa-avatar' + (item.statusRing === 'new' ? ' status-ring' : item.statusRing === 'viewed' ? ' status-viewed' : '')} style={{ background: item.groupName ? '#e2eee7' : item.person.avatarColor }}>{/^https?:|^data:|^blob:/.test(resolvedItemAvatar || '') ? <img src={resolvedItemAvatar} alt="" onError={() => handleResolvedMediaError(item.avatar, 'image')} /> : item.groupName ? <Users size={22}/> : <span className="wa-avatar-initials">{initials(item.person.name)}</span>}</span><span className="wa-chat-copy"><b>{item.groupName || item.person.name}</b><small>{item.lastMessageSender === 'A' && <span className="wa-preview-ticks">{item.lastMessageRead ? <CheckCheck size={16}/> : <Check size={16}/>}</span>}{item.groupName ? item.participantCount + ' participants · ' : ''}{item.preview}</small></span><span className="wa-chat-meta"><small>{item.time}</small>{item.unreadCount > 0 && <i aria-label={`${item.unreadCount} unread messages`}>{item.unreadCount}</i>}</span></button>; }) : <div className="wa-empty-state">{showArchivedChats ? 'No archived chats yet.' : phoneHomeTab === 'Communities' ? 'Your communities and group conversations will appear here.' : 'No chats match this search.'}</div>}</div></>: phoneHomeTab === 'Updates' ? <div className="wa-status-list"><b className="wa-list-heading">Status</b><div className="wa-status-row-wrap"><button className="wa-status-row" onClick={() => myStatuses.length ? openStatus(myStatuses[0].id) : openStatusComposer()}><span className={`wa-avatar ${myStatuses.length && myStatuses[0].viewed ? 'status-viewed' : 'status-ring'}`} style={{background:personA.avatarColor}}><span className="wa-avatar-initials">{initials(personA.name)}</span></span><span className="wa-chat-copy"><b>My status</b><small>{myStatuses.length ? `${myStatuses.length} updates · ${dateLabel(myStatuses[0].createdAt)}` : 'Tap to add a status update'}</small></span></button><button className="wa-status-add-button" aria-label="Add status update" onClick={openStatusComposer}><Plus size={14}/></button></div><b className="wa-list-heading">Recent updates</b>{otherStatuses.length ? otherStatuses.map(status => { const person = statusPerson(status); return <button key={status.id} className="wa-status-row" onClick={() => openStatus(status.id)}><span className={`wa-avatar ${status.viewed ? 'status-viewed' : 'status-ring'}`} style={{background:person.avatarColor}}><span className="wa-avatar-initials">{initials(person.name)}</span></span><span className="wa-chat-copy"><b>{person.name}</b><small>{dateLabel(status.createdAt)} · {status.text}</small></span></button>; }) : <div className="wa-empty-state">No recent updates yet. Add a status to start the story.</div>}</div> : <div className="wa-call-list"><b className="wa-list-heading">Recent</b>{callHistory.length ? callHistory.map(call => <button key={call.id} className="wa-call-row" onClick={() => startCall(call.type)}><span className="wa-avatar" style={{background:isGroupChat ? '#e2eee7' : personB.avatarColor}}>{call.type === 'video' ? <Video size={15}/> : <Phone size={15}/>}</span><span className="wa-chat-copy"><b>{isGroupChat ? groupName : personB.name}</b><small>{call.outcome === 'missed' ? 'Missed voice call' : `${call.direction === 'outgoing' ? 'Outgoing' : 'Incoming'} ${call.type} call`} · {dateLabel(call.createdAt)}{call.outcome !== 'missed' ? ` · ${formatCallDuration(call.durationSeconds)}` : ''}</small></span>{call.type === 'video' ? <Video size={15}/> : <Phone size={15}/>}</button>) : <div className="wa-empty-state">Your simulated calls will appear here after a call ends.</div>}</div>}<div className="wa-bottom-nav"><button className={phoneHomeTab === 'Chats' ? 'active' : ''} onClick={() => {setPhoneHomeTab('Chats');setShowArchivedChats(false);}}><MessageCircle size={23}/><small>Chats</small>{chat.state.messages.filter(message => message.sender === 'B' && !message.isRead).length > 0 && <i className="wa-nav-badge">99+</i>}</button><button className={phoneHomeTab === 'Updates' ? 'active' : ''} onClick={() => setPhoneHomeTab('Updates')}><CircleDot size={23}/><small>Updates</small>{otherStatuses.some(status => !status.viewed) && <i className="wa-nav-dot"/>}</button><button className={phoneHomeTab === 'Communities' ? 'active' : ''} onClick={() => {setPhoneHomeTab('Communities');setShowArchivedChats(false);}}><Users size={23}/><small>Communities</small></button><button className={phoneHomeTab === 'Calls' ? 'active' : ''} onClick={() => setPhoneHomeTab('Calls')}><Phone size={23}/><small>Calls</small></button></div>{(phoneHomeTab === 'Chats' || phoneHomeTab === 'Communities') && <><button className="wa-ai-fab" aria-label="Open Meta AI assistant" title="Meta AI" onClick={() => {setPrompt('');setModal('ai');}}><Sparkles size={25}/></button><button className="wa-new-chat-fab" aria-label="Create new chat" title="New chat" onClick={addChatListEntry}><Plus size={28}/></button></>}</>: <><div className="chat-head"><button className="wa-back" aria-label="Back to chats" onClick={() => { stopAllVoiceNotePlayback(); setPlaying(false); setSimActive(false); setPhoneHomeTab('Chats'); setPhoneScreen('home'); }}><ArrowLeft size={18}/></button><div className="contact" style={{ background: phoneConversationIsGroup ? '#e2eee7' : personB.avatarColor }}>{phoneConversationIsGroup ? <Users size={14}/> : /^https?:|^data:|^blob:/.test(resolvedPersonBAvatar || '') && activePhoneChatId === 'current' ? <img src={resolvedPersonBAvatar} alt="" className="wa-contact-photo" onError={() => handleResolvedMediaError(personB.avatar, 'image')} /> : <span className="wa-contact-initials">{initials(phoneConversationName)}</span>}</div><div className="wa-contact-copy"><b>{phoneConversationName}</b><small>{effectiveIncomingTyping ? <i className="contact-typing">{phoneConversationIsGroup ? `${effectiveTypingSenderName || personB.name} is ${effectiveIncomingRecordingAudio ? 'recording audio...' : 'typing...'}` : (effectiveIncomingRecordingAudio ? 'recording audio...' : 'typing...')}</i> : phoneConversationIsGroup ? `${phoneConversationParticipantCount} participants` : 'online'}</small></div><div className="chat-head-actions"><button aria-label="Start video call simulation" onClick={() => startCall('video')}><Video size={15}/></button><button aria-label="Start voice call simulation" onClick={() => startCall('voice')}><Phone size={14}/></button><button type="button" aria-label="More chat options" className="chat-head-more"><MoreVertical size={16}/></button></div></div><div className="chat-body" ref={phoneMessagesRef}><div className="chat-date">TODAY</div>{phoneShownMessages.map(message => {
                const imageSource = resolveMediaUrl(message.imageUrl);
                const videoSource = resolveMediaUrl(message.videoUrl);
                const videoThumbSource = resolveMediaUrl(message.videoThumbnailUrl);
                const audioSource = resolveMediaUrl(message.audioUrl);
                const rawSenderPerson = activePhoneChatId !== 'current' && message.sender === 'B' ? { ...personB, name: phoneConversationName, avatar: initials(phoneConversationName), avatarColor: phoneConversationIsGroup ? '#e2eee7' : '#dce9e2' } : messagePerson(message);
                const senderPerson = { ...rawSenderPerson, avatar: resolveMediaUrl(rawSenderPerson.avatar) ?? rawSenderPerson.avatar };
                const isMine = message.sender === 'A' && !message.senderId;
                const reactionStage = activeSimFrame
                  ? (activeSimFrame.reactionStages[message.id] ?? null)
                  : (reactionPlayback?.messageId === message.id ? reactionPlayback.stage : null);
                const showStaticReaction = Boolean(message.reaction && !activeSimFrame && !gifBusy && !webmBusy && !playing);
                const hasMedia = Boolean(message.imageUrl || message.videoUrl);
                const simAudioMatch = activeSimFrame?.activeAudio?.messageId === message.id ? activeSimFrame.activeAudio : null;
                return <div key={message.id} className={message.eventType === 'call' ? `wa-call-event ${isMine ? 'mine' : 'theirs'} ${(message.sender !== 'A' || Boolean(message.senderId)) && message.callOutcome === 'missed' ? 'missed' : ''}` : `chat-bubble ${isMine ? 'mine' : 'theirs'}${hasMedia ? ' has-media' : message.audioUrl ? ' has-audio' : ' text-only'}${message.videoUrl ? ' has-video' : ''}`}>
                  {message.eventType === 'call' ? (() => { const incoming = message.sender !== 'A' || Boolean(message.senderId); const missed = incoming && message.callOutcome === 'missed'; const duration = Math.max(0, message.callDurationSeconds ?? 0); const videoCall = message.callType === 'video'; return <><span className="wa-call-event-icon">{missed ? <PhoneMissed size={17}/> : videoCall ? <Video size={17}/> : incoming ? <PhoneIncoming size={17}/> : <PhoneOutgoing size={17}/>}</span><span className="wa-call-event-copy"><b>{missed ? 'Missed voice call' : videoCall ? 'Video call' : 'Voice call'}</b><span>{missed ? 'Tap to call back' : `${duration} secs`}</span></span><small>{message.timestamp}</small></>; })() : <>{isGroupChat && !isMine && !message.audioUrl && <b className="chat-sender-name">{senderPerson.name}</b>}{!message.audioUrl && !message.videoUrl && message.text && !message.imageUrl && <span className="chat-bubble-text">{message.text}</span>}</>}
                  {message.imageUrl && (imageSource ? <button type="button" className="chat-image-open" aria-label={message.text.trim() ? 'Open image: ' + message.text : 'Open image'} onClick={() => setActiveImageViewer({ messageId: message.id, src: imageSource, alt: message.text.trim() || 'Shared photo' })}><img className="chat-image" crossOrigin={/^https?:\/\//i.test(imageSource) ? 'anonymous' : undefined} src={imageSource} alt={message.text.trim() || 'Shared conversation media'} onLoad={scrollPhoneConversationToBottom} onError={() => handleResolvedMediaError(message.imageUrl, 'image')}/></button> : getMediaFailureReason(message.imageUrl) ? <span className="image-loading media-failed" title={getMediaFailureReason(message.imageUrl) ?? undefined}><span>Image unavailable</span>{canRetryMediaKey(message.imageUrl) && <button type="button" className="media-retry-btn" onClick={() => retryMediaAsset(message.imageUrl)}>Retry</button>}</span> : <span className="image-loading">Loading image…</span>)}
                  {message.imageUrl && message.text.trim() && message.text.trim().toLowerCase() !== 'photo' && <span className="chat-bubble-text chat-image-caption">{message.text}</span>}
                  {message.videoUrl && (videoSource ? <VideoMessageBubble videoUrl={videoSource} thumbnailUrl={videoThumbSource} width={message.videoWidth} height={message.videoHeight} duration={message.duration} caption={message.text} sender={isMine ? 'A' : 'B'} timestamp={message.timestamp} isRead={message.isRead} onOpenViewer={() => setManualVideoViewer({ messageId: message.id, videoKey: message.videoUrl, posterKey: message.videoThumbnailUrl, src: videoSource, poster: videoThumbSource, senderName: senderPerson.name, timestamp: message.timestamp, caption: message.text, duration: message.duration })} onMediaLoad={scrollPhoneConversationToBottom} onMediaError={() => handleResolvedMediaError(message.videoUrl, 'video')} onThumbnailError={() => handleResolvedMediaError(message.videoThumbnailUrl, 'thumbnail')}/> : getMediaFailureReason(message.videoUrl) ? <span className="image-loading media-failed" title={getMediaFailureReason(message.videoUrl) ?? undefined}><span>Video unavailable</span>{canRetryMediaKey(message.videoUrl) && <button type="button" className="media-retry-btn" onClick={() => retryMediaAsset(message.videoUrl)}>Retry</button>}</span> : <span className="image-loading">Loading video…</span>)}
                  {message.audioUrl && (audioSource ? <VoiceNoteBubble audioUrl={audioSource} duration={message.duration} sender={isMine ? 'A' : 'B'} person={senderPerson} timestamp={message.timestamp} isRead={message.isRead} played={message.audioPlayed} transcript={message.audioTranscript} waveform={message.audioWaveform} simulationPlayback={activeSimFrame ? { active: Boolean(simAudioMatch), paused: !playing && !exporting, offsetSec: simAudioMatch?.offsetSec ?? 0, exporting } : undefined} onAutoPlayError={() => notify('Browser blocked automatic audio. Tap the voice note to play it.')} onMediaError={() => handleResolvedMediaError(message.audioUrl, 'audio')} onPlayed={() => { if (!message.audioPlayed) markPhoneVoiceNotePlayed(message.id); }}/> : getMediaFailureReason(message.audioUrl) ? <span className="image-loading media-failed" title={getMediaFailureReason(message.audioUrl) ?? undefined}><span>Voice note unavailable</span>{canRetryMediaKey(message.audioUrl) && <button type="button" className="media-retry-btn" onClick={() => retryMediaAsset(message.audioUrl)}>Retry</button>}</span> : <span className="image-loading">Loading voice note…</span>)}
                  {message.fileUrl && (() => {
                    const fileSource = resolveMediaUrl(message.fileUrl);
                    const fileFailure = getMediaFailureReason(message.fileUrl);
                    return fileSource
                      ? <a className="chat-file" href={fileSource} target="_blank" rel="noreferrer"><FileText size={17}/><span>{message.fileName || 'PDF attachment'}</span><small>{message.fileSize ? formatFileSize(message.fileSize) : 'PDF'}</small></a>
                      : fileFailure
                        ? <span className="image-loading media-failed" title={fileFailure}><span>PDF unavailable</span>{canRetryMediaKey(message.fileUrl) && <button type="button" className="media-retry-btn" onClick={() => retryMediaAsset(message.fileUrl)}>Retry</button>}</span>
                        : <span className="image-loading">Loading PDF attachment…</span>;
                  })()}
                  {!playing && !exporting && message.eventType !== 'call' && !isMine && <button type="button" className="phone-message-react-trigger" aria-label={message.reaction ? 'Change message reaction' : 'React to message'} title={message.reaction ? 'Change reaction' : 'React to message'} onClick={() => setPhoneReactionTarget(current => current === message.id ? null : message.id)}><Smile size={13}/><span>{message.reaction ? 'Change' : 'React'}</span></button>}
                  {!playing && !exporting && phoneReactionTarget === message.id && message.eventType !== 'call' && !isMine && <div className="phone-message-reaction-menu" role="group" aria-label="Choose a reaction">
                    {['❤️', '😂', '👍', '😮', '😢', '🙏'].map(emoji => <button type="button" key={emoji} aria-label={`React with ${emoji}`} aria-pressed={message.reaction === emoji} className={message.reaction === emoji ? 'selected' : ''} onClick={() => updatePhoneMessageReaction(message.id, message.reaction === emoji ? undefined : emoji)}>{emoji}</button>)}
                    {message.reaction && <button type="button" className="remove-reaction" aria-label="Remove reaction" onClick={() => updatePhoneMessageReaction(message.id)}>×</button>}
                  </div>}
                  <Suspense fallback={null}><LazyReactionPlayback reaction={message.reaction} stage={reactionStage} showStatic={showStaticReaction}/></Suspense>
                  {message.eventType !== 'call' && !message.audioUrl && !message.videoUrl && <small><span className="wa-bubble-time-text">{message.duration ? message.duration + 's · ' : ''}{message.timestamp}</span>{isMine ? <span className={`wa-message-status ${message.isRead ? 'read' : 'sent'}`} aria-label={message.isRead ? 'Read' : 'Sent'}>{message.isRead ? <CheckCheck size={11} strokeWidth={2.4}/> : <Check size={11} strokeWidth={2.4}/>}</span> : null}</small>}
                </div>;
              })}{effectiveIncomingTyping && <div className="chat-bubble theirs typing-indicator" aria-label={isGroupChat ? `${effectiveTypingSenderName || personB.name} is typing` : 'Contact is typing'}><i/><i/><i/></div>}{!phoneConversationMessages.length && <div className="phone-empty">This conversation is empty. Add messages in Story settings.</div>}</div><div className="chat-input"><div className="chat-composer-pill"><button className="composer-emoji" aria-label="Open emoji and sticker picker" title="Emoji and stickers" onClick={() => setEmojiMenuOpen(value => !value)}><Smile size={17}/></button><div className="wa-composer-input-slot">{effectiveOutgoingDraft ? <span className="composer-typing"><span className="composer-typing-text">{effectiveOutgoingDraft}</span><i className="composer-caret" aria-hidden="true"/></span> : <span className="wa-composer-placeholder">Message</span>}</div><button aria-label="Open attachments" title="Open attachments" onClick={() => setAttachmentMenuOpen(value => !value)} disabled={uploadBusy}><Paperclip size={17}/></button><button aria-label="Open camera or image picker" title="Add a photo" onClick={() => { setAttachmentMenuOpen(false); imageInputRef.current?.click(); }} disabled={uploadBusy}><Camera size={18}/></button></div>{effectiveOutgoingDraft ? <button className={effectiveSendPulse ? 'composer-send send-pulse' : 'composer-send'} aria-label="Send message" title="Send message"><Send size={15}/></button> : <Suspense fallback={<button className="composer-send" aria-label="Voice note" disabled><Mic size={15}/></button>}><LazyVoiceRecorderControl disabled={uploadBusy} onSend={sendPhoneVoiceNote}/></Suspense>}</div>{effectiveOutgoingTyping && !effectiveCallScreen && <Suspense fallback={null}><LazyWhatsAppKeyboard draft={effectiveOutgoingDraft} sendPulse={effectiveSendPulse} /></Suspense>}{emojiMenuOpen && <div className="wa-emoji-menu" role="dialog" aria-label="Emoji and sticker picker">{['😀','😂','🥰','👍','❤️','🙏','🎉','🔥'].map(emoji => <button key={emoji} onClick={() => { setOutgoingDraft(value => value + emoji); setEmojiMenuOpen(false); }}>{emoji}</button>)}</div>}{attachmentMenuOpen && <div className="wa-attachment-menu" role="dialog" aria-label="Choose an attachment"><button onClick={() => { setAttachmentMenuOpen(false); imageInputRef.current?.click(); }}><ImagePlus size={17}/><span>Photos</span></button><button onClick={() => { setAttachmentMenuOpen(false); videoInputRef.current?.click(); }}><Video size={17}/><span>Videos</span></button><button onClick={() => { setAttachmentMenuOpen(false); chooseFileAttachment(); }}><FileText size={17}/><span>Document (PDF)</span></button></div>}</>}{effectiveCallScreen && <div className="wa-call-overlay" role="dialog" aria-label={effectiveCallScreen === 'video' ? 'Video call simulation' : 'Voice call simulation'}><div className="wa-call-encryption">End-to-end encrypted</div><div className="wa-call-hero"><div className="wa-call-avatar" style={{background:phoneConversationIsGroup ? '#e2eee7' : personB.avatarColor,color:phoneConversationIsGroup ? '#315441' : undefined}}>{phoneConversationIsGroup ? <Users size={34}/> : initials(phoneConversationName)}</div><b>{phoneConversationName}</b><span>{phoneConversationIsGroup ? phoneConversationParticipantCount + ' participants · ' : ''}{effectiveCallMessageId ? (() => { const callMessage = chat.state.messages.find(message => message.id === effectiveCallMessageId); const mode = callMessage?.callDisplayMode ?? 'calling'; return mode === 'duration' ? formatCallDuration(effectiveCallElapsedSeconds) : callMessage?.sender !== 'A' || callMessage?.senderId ? 'Incoming call…' : mode === 'ringing' ? 'Ringing…' : 'Calling…'; })() : effectiveCallScreen === 'video' ? 'Video calling…' : 'Calling…'}</span></div><div className="wa-call-actions"><button type="button" aria-label={callCameraEnabled ? 'Turn camera off' : 'Turn camera on'} className={effectiveCallScreen === 'video' && callCameraEnabled ? 'active' : ''} onClick={() => setCallCameraEnabled(value => !value)}><Video size={20}/></button><button type="button" aria-label={callMuted ? 'Unmute microphone' : 'Mute microphone'} className={callMuted ? 'active' : ''} onClick={() => setCallMuted(value => !value)}><Mic size={20}/></button><button type="button" className="wa-call-end" aria-label="End call simulation" onClick={effectiveCallMessageId ? () => { stopAllVoiceNotePlayback(); setPlaying(false); setSimActive(false); setCallScreen(null); setPlaybackCallMessageId(null); setVisibleCount(c=>c+1); } : endCall}><Phone size={20}/></button></div></div>}{activeStatus && activeStatusPerson && <div className="wa-status-viewer" role="dialog" aria-modal="true" aria-label="Status update" onMouseDown={event => { if (event.target === event.currentTarget) setActiveStatusId(null); }}><div className="wa-status-viewer-top"><span><b>{activeStatusPerson.name}</b><small>{dateLabel(activeStatus.createdAt)}</small></span><button aria-label="Close status viewer" onClick={() => setActiveStatusId(null)}><X size={18}/></button></div><div className="wa-status-viewer-card" style={{background:activeStatus.backgroundColor}}><p>{activeStatus.text}</p></div></div>}{effectiveImageViewer && <div className="wa-image-viewer" role="dialog" aria-modal="true" aria-label="Full-screen image" onMouseDown={event => { if (event.target === event.currentTarget) { if (activeSimFrame) { setPlaying(false); setSimActive(false); } setActiveImageViewer(null); } }}><button type="button" className="wa-image-viewer-close" aria-label="Close image" onClick={() => { if (activeSimFrame) { setPlaying(false); setSimActive(false); } setActiveImageViewer(null); }}><X size={20}/></button><img src={effectiveImageViewer.src} alt={effectiveImageViewer.alt} onClick={event => event.stopPropagation()}/></div>}{effectiveVideoViewer && <Suspense fallback={null}><LazyWhatsAppVideoViewer src={effectiveVideoViewer.src} poster={effectiveVideoViewer.poster} senderName={effectiveVideoViewer.senderName} timestamp={effectiveVideoViewer.timestamp} caption={effectiveVideoViewer.caption} duration={effectiveVideoViewer.duration} simulationTimeSec={effectiveVideoViewer.simulationTimeSec} simulationPaused={simActive && !playing && !exporting} exporting={exporting} onMediaError={() => handleResolvedMediaError(effectiveVideoViewer.videoKey, 'video')} onClose={() => { if (activeSimFrame) { stopAllVoiceNotePlayback(); setPlaying(false); setSimActive(false); } setManualVideoViewer(null); }}/></Suspense>}</div></DeviceViewportFrame></div>
            <div className="preview-controls"><button onClick={() => { stopAllVoiceNotePlayback(); setPlaying(false); setSimActive(true); simTimeMsRef.current = 0; setSimTimeMs(0); setCallScreen(null); setPlaybackCallMessageId(null); setCallElapsedSeconds(0); setPhoneScreen('chat'); setVisibleCount(0); setReactionPlayback(null); setCompletedReactionIds(new Set()); setCompletedSceneTransitions([]); setCompletedImageViewerIds([]); setActiveImageViewer(null); setManualVideoViewer(null); setSceneTransitionFor(null); notify('Preview restarted'); }}><RotateCcw size={13}/> Restart</button><button className="play" onClick={() => { if (!playing) { unlockVoiceNoteAudio(); setManualVideoViewer(null); setActiveImageViewer(null); setPhoneReactionTarget(null); setPhoneScreen('chat'); if (!simActive || simTimeMsRef.current >= timelineDurationMs) { simTimeMsRef.current = 0; setSimTimeMs(0); } setSimActive(true); setPlaying(true); } else { stopAllVoiceNotePlayback(); setPlaying(false); } }}>{playing ? <Pause size={13}/> : <Play size={13}/>} {playing ? 'Pause' : 'Preview'}</button><button onClick={() => setSpeed(current => current === 1 ? 1.5 : current === 1.5 ? 2 : 1)}>{speed}×</button><button onClick={() => { stopAllVoiceNotePlayback(); setPlaying(false); setSimActive(false); if (effectivePhoneScreen === 'chat') { setPhoneHomeTab('Chats'); setPhoneScreen('home'); } else setPhoneScreen('chat'); }}>{effectivePhoneScreen === 'chat' ? 'Chats' : 'Open chat'}</button></div>
            {timelineDurationMs > 0 && <div className="preview-scrubber-row"><span className="preview-scrubber-time">{formatMediaDuration((simActive ? simTimeMs : timelineDurationMs) / 1000)}</span><input type="range" className="preview-scrubber" aria-label="Simulation timeline scrubber" min={0} max={timelineDurationMs} step={50} value={simActive ? Math.min(timelineDurationMs, Math.round(simTimeMs)) : timelineDurationMs} onChange={event => { stopAllVoiceNotePlayback(); setPlaying(false); setManualVideoViewer(null); setActiveImageViewer(null); const nextMs = Number(event.target.value); setSimActive(true); simTimeMsRef.current = nextMs; setSimTimeMs(nextMs); }}/><span className="preview-scrubber-time">{formatMediaDuration(timelineDurationMs / 1000)}</span></div>}
          </section>
          <section className="panel right-panel" hidden={editorTab === 'messages'}><div className="panel-head"><div><b>{editorTab === 'people' ? 'People' : editorTab === 'chat-list' ? 'Chat list' : editorTab === 'media' ? 'Media & style' : 'Export settings'}</b><small>{editorTab === 'people' ? 'Manage participants and conversation behaviour' : editorTab === 'chat-list' ? 'Configure the WhatsApp home screen' : editorTab === 'media' ? 'Manage attachments and visual appearance' : 'Choose your export format and canvas'}</small></div><div className="editor-tab-header-actions"><Settings2 size={16}/><button type="button" className="editor-tab-close" aria-label="Close editor tab" onClick={() => setMobileEditorTabOpen(false)}><X size={18}/></button></div></div><div className="panel-content">
            {editorTab === 'people' && <Suspense fallback={<div className="editor-tab-section people-settings" aria-label="Loading people settings"/>}>
              <LazyPeopleSettings
                personA={personA}
                personB={personB}
                groupMembers={groupMembers}
                isGroupChat={isGroupChat}
                groupName={chat.state.config.groupName}
                notificationsEnabled={chat.state.config.notificationsEnabled}
                currentChatArchived={chat.state.config.currentChatArchived}
                onUpdatePerson={(person, updates) => chat.updatePerson(person, updates)}
                onUpdateConfig={updates => chat.updateConfig(updates)}
                onAddGroupMember={addGroupMember}
                onUpdateGroupMember={updateGroupMember}
                onRemoveGroupMember={removeGroupMember}
              />
            </Suspense>}
            <div className="editor-tab-section" hidden={editorTab !== 'chat-list'}>
<div className="chat-list-settings">
              <div className="section-head compact"><h2>Chat list scene</h2><span>WhatsApp home screen</span></div><label className="chat-list-scroll-toggle"><input type="checkbox" aria-label="Archive current conversation" checked={Boolean(chat.state.config.currentChatArchived)} onChange={event => chat.updateConfig({ currentChatArchived: event.target.checked })}/> Archive current conversation</label>
              <div className="field"><label htmlFor="chat-list-count">CHATS TO SHOW · {chat.state.config.chatListMaxChats ?? 8}</label><input id="chat-list-count" aria-label="Chats to show in chat list" type="range" min="1" max="12" step="1" value={chat.state.config.chatListMaxChats ?? 8} onChange={event => chat.updateConfig({ chatListMaxChats: Number(event.target.value) })}/><small>Includes this conversation and saved project conversations.</small></div>
              <label className="chat-list-scroll-toggle"><input type="checkbox" aria-label="Allow chat list scrolling" checked={chat.state.config.chatListScrollable !== false} onChange={event => chat.updateConfig({ chatListScrollable: event.target.checked })}/> Allow scrolling in the chat list</label>
              <div className="field"><label htmlFor="chat-list-preview">CURRENT CHAT · LAST-MESSAGE PREVIEW</label><textarea id="chat-list-preview" aria-label="Chat list preview text" rows={2} maxLength={160} value={chat.state.config.chatListPreview ?? ''} onChange={event => chat.updateConfig({ chatListPreview: event.target.value })} placeholder="Use the actual last message when empty"/><small>Leave blank to use the latest message in this conversation.</small></div>
              <section className="chat-unread-badge-editor current-chat-unread-editor" aria-label="Unread badge settings for current chat">
                <div className="chat-unread-badge-heading"><div><b>CURRENT CHAT · UNREAD BADGE</b><small>Override the number shown beside the main conversation</small></div><span className="chat-unread-badge-preview">{chat.state.config.currentChatUnreadCount ?? chat.state.messages.filter(message => message.sender === 'B' && !message.isRead).length}</span></div>
                <div className="chat-unread-badge-controls"><input aria-label="Unread message count for current chat" type="number" min="0" max="999" step="1" value={chat.state.config.currentChatUnreadCount ?? chat.state.messages.filter(message => message.sender === 'B' && !message.isRead).length} onChange={event => chat.updateConfig({ currentChatUnreadCount: Math.max(0, Math.min(999, Number(event.target.value) || 0)) })}/><div className="chat-unread-presets" aria-label="Quick unread counts for current chat">{[0, 1, 3, 10, 99, 240].map(count => <button type="button" key={count} className={(chat.state.config.currentChatUnreadCount ?? chat.state.messages.filter(message => message.sender === 'B' && !message.isRead).length) === count ? 'active' : ''} onClick={() => chat.updateConfig({ currentChatUnreadCount: count })}>{count}</button>)}</div></div>
                <small>Set to 0 to hide the badge. This is independent of the conversation's stored messages.</small>
              </section>
              <div className="chat-list-entry-settings">
                <div className="section-head compact"><h3>Other chats</h3><span>{chatListEntries.length}/11</span></div>
                {chatListEntries.map((entry, index) => <div className="chat-list-entry-editor" key={entry.id}>
                  <div className="chat-list-entry-top"><b>Chat {index + 2}</b><button type="button" aria-label={`Remove chat ${index + 2}`} onClick={() => removeChatListEntry(entry.id)}><X size={13}/></button></div>
                  <div className="field"><label htmlFor={`chat-entry-name-${entry.id}`}>{entry.isGroup ? 'GROUP NAME' : 'CONTACT NAME'}</label><input id={`chat-entry-name-${entry.id}`} aria-label={`Chat ${index + 2} contact name`} maxLength={60} value={entry.name} onChange={event => updateChatListEntry(entry.id, { name: event.target.value })}/></div>
                  <div className="field"><label htmlFor={`chat-entry-avatar-${entry.id}`}>PROFILE PHOTO URL</label><input id={`chat-entry-avatar-${entry.id}`} aria-label={`Profile photo URL for ${entry.name}`} maxLength={500} value={entry.avatar ?? ''} onChange={event => updateChatListEntry(entry.id, { avatar: event.target.value.trim() || undefined })} placeholder="https://…"/></div><label className="chat-list-scroll-toggle"><input type="checkbox" aria-label={`Archive chat ${index + 2}`} checked={Boolean(entry.archived)} onChange={event => updateChatListEntry(entry.id, { archived: event.target.checked })}/> Archived</label><div className="field"><label htmlFor={`chat-entry-status-${entry.id}`}>STATUS RING</label><select id={`chat-entry-status-${entry.id}`} aria-label={`Status ring for ${entry.name}`} value={entry.statusRing ?? 'none'} onChange={event => updateChatListEntry(entry.id, { statusRing: event.target.value as 'new' | 'viewed' | 'none' })}><option value="none">No status</option><option value="new">New status · green ring</option><option value="viewed">Viewed status · grey ring</option></select></div><div className="field"><label htmlFor={`chat-entry-preview-${entry.id}`}>LAST MESSAGE PREVIEW</label><textarea id={`chat-entry-preview-${entry.id}`} aria-label={`Chat ${index + 2} last message`} rows={2} maxLength={160} value={entry.preview} onChange={event => updateChatListEntry(entry.id, { preview: event.target.value })}/></div>
                  <div className="field"><label>CONVERSATION MESSAGES · ONE PER LINE</label><textarea rows={4} aria-label={`Messages for ${entry.name}`} value={(entry.messages ?? []).map(message => message.sender + ': ' + message.text).join('\n')} onChange={event => { const lines = event.target.value.split('\n').map(line => line.trim()).filter(Boolean).slice(0, 200); const messages = lines.map((line, messageIndex) => { const match = line.match(/^([AB]):\s*(.*)$/i); const previous = entry.messages?.[messageIndex]; return { id: previous?.id ?? uid(), sender: (match ? match[1].toUpperCase() : messageIndex % 2 === 0 ? 'B' : 'A') as 'A' | 'B', text: match ? match[2] : line, timestamp: previous?.timestamp ?? entry.lastMessageTime ?? '09:41', isRead: true, delayMs: previous?.delayMs ?? 3200 }; }); updateChatListEntry(entry.id, { messages, preview: messages.at(-1)?.text ?? entry.preview }); }}/><small>Prefix a line with “A:” or “B:” to choose who sends it. These messages belong only to this chat.</small></div>
                  <label className="chat-list-scroll-toggle"><input type="checkbox" aria-label={`Chat ${index + 2} is a group chat`} checked={entry.isGroup} onChange={event => updateChatListEntry(entry.id, { isGroup: event.target.checked, participantNames: entry.participantNames?.length ? entry.participantNames : [entry.name] })}/> Group chat</label>
                  {entry.isGroup && <div className="field"><label>GROUP PARTICIPANTS · ONE PER LINE</label><textarea rows={3} aria-label={`Participants for ${entry.name}`} value={(entry.participantNames ?? []).join('\n')} onChange={event => updateChatListEntry(entry.id, { participantNames: event.target.value.split('\n').map(name => name.trim()).filter(Boolean).slice(0, 20) })}/><small>Enter each participant's name. The phone owner is counted separately.</small></div>}
                  <div className="field"><label htmlFor={`chat-entry-message-count-${entry.id}`}>MESSAGES SENT · {(entry.messages ?? []).length}</label><input id={`chat-entry-message-count-${entry.id}`} aria-label={`Message count for ${entry.name}`} type="number" min="0" max="200" value={(entry.messages ?? []).length} onChange={event => { const count = Math.max(0, Math.min(200, Number(event.target.value) || 0)); const messages = [...(entry.messages ?? [])].slice(0, count); while (messages.length < count) { const messageIndex = messages.length; messages.push({ id: uid(), sender: messageIndex % 2 === 0 ? 'B' : 'A', text: `Message ${messageIndex + 1}`, timestamp: entry.lastMessageTime || '09:41', isRead: true, delayMs: 3200 }); } updateChatListEntry(entry.id, { messages, preview: messages.at(-1)?.text ?? entry.preview }); }}/><small>Adjusting this creates or removes conversation items for this chat.</small></div>
                  <section className="chat-unread-badge-editor" aria-label={`Unread badge settings for ${entry.name}`}>
                    <div className="chat-unread-badge-heading"><div><b>UNREAD MESSAGE BADGE</b><small>Choose the number shown beside this chat</small></div><span className="chat-unread-badge-preview">{entry.unreadCount ?? 0}</span></div>
                    <div className="chat-unread-badge-controls"><input id={`chat-entry-unread-${entry.id}`} aria-label={`Unread message count for ${entry.name}`} type="number" min="0" max="999" step="1" value={entry.unreadCount ?? 0} onChange={event => { const unreadCount = Math.max(0, Math.min(999, Number(event.target.value) || 0)); updateChatListEntry(entry.id, { unreadCount }); }}/><div className="chat-unread-presets" aria-label={`Quick unread counts for ${entry.name}`}>{[0, 1, 3, 10, 99, 240].map(count => <button type="button" key={count} className={(entry.unreadCount ?? 0) === count ? 'active' : ''} onClick={() => updateChatListEntry(entry.id, { unreadCount: count })}>{count}</button>)}</div></div>
                    <small>Set to 0 to hide the badge. This count is independent of the messages stored for this conversation.</small>
                  </section>
                  <div className="field"><label htmlFor={`chat-entry-time-${entry.id}`}>LAST MESSAGE TIME</label><input id={`chat-entry-time-${entry.id}`} aria-label={`Last message time for ${entry.name}`} type="time" value={entry.lastMessageTime || entry.messages?.at(-1)?.timestamp || '09:41'} onChange={event => { const lastMessageTime = event.target.value; const messages = entry.messages ?? []; updateChatListEntry(entry.id, { lastMessageTime, messages: messages.map((message, messageIndex) => messageIndex === messages.length - 1 ? { ...message, timestamp: lastMessageTime } : message) }); }}/></div>
                </div>)}
                <button type="button" className="btn group-add-button" onClick={addChatListEntry} disabled={chatListEntries.length >= 11}><Plus size={13}/> Add chat to list</button>
              </div>
            </div>
            </div>
            <div className="editor-tab-section" hidden={editorTab !== 'media'}>
<div className="background-video-settings">
              <div className="section-head compact"><h2>Background video</h2><span>Full-screen motion layer</span></div>
              <p>Keep the video playing behind the chat. The conversation stays inside its protected area while the side rail and caption reveal more of the footage.</p>
              <div className="background-video-actions">
                <button className="btn" onClick={() => backgroundVideoInputRef.current?.click()} disabled={uploadBusy}><Video size={14}/>{uploadBusy ? 'Uploading…' : backgroundVideoKey ? 'Replace video' : 'Choose video'}</button>
                {backgroundVideoKey && <button className="btn" onClick={() => { setBackgroundVideoError(null); chat.updateConfig({ backgroundVideo: undefined, isBackgroundVideoActive: false }); }}>Remove</button>}
              </div>
              {backgroundVideoLoading && <small className="background-video-loading" role="status">{isLocalMediaKey(backgroundVideoKey) ? 'Restoring your local background video…' : firebaseSession ? 'Preparing your private background video…' : 'Sign in with the account that owns this private video to load it.'}</small>}
              {(backgroundVideoError || getMediaFailureReason(backgroundVideoKey)) && <small className="background-video-error" role="alert">{backgroundVideoError || getMediaFailureReason(backgroundVideoKey)}{canRetryMediaKey(backgroundVideoKey) && <> <button type="button" className="media-retry-btn" onClick={() => { setBackgroundVideoError(null); retryMediaAsset(backgroundVideoKey); }}>Retry</button></>}</small>}
              {backgroundVideoKey && <label className="background-video-toggle"><input aria-label="Enable background video" type="checkbox" checked={chat.state.config.isBackgroundVideoActive !== false} onChange={event => chat.updateConfig({ isBackgroundVideoActive: event.target.checked })}/> Play video behind the conversation</label>}
              <div className="field"><label htmlFor="background-video-username">VIDEO CREATOR / HANDLE</label><input id="background-video-username" maxLength={40} value={chat.state.config.backgroundVideoUsername ?? ''} onChange={event => chat.updateConfig({ backgroundVideoUsername: event.target.value })} placeholder={personB.name.toLowerCase().replace(/\\s+/g, '')}/></div>
              <div className="field"><label htmlFor="background-video-caption">VIDEO CAPTION</label><textarea id="background-video-caption" rows={2} maxLength={160} value={chat.state.config.backgroundVideoCaption ?? ''} onChange={event => chat.updateConfig({ backgroundVideoCaption: event.target.value })} placeholder="Use the latest conversation message when empty"/></div>
            </div>
            <div className="style-select-block"><div className="section-head compact"><h2>Messaging style</h2><span>Preview skin</span></div><select aria-label="Messaging style" value={chat.state.config.platform} onChange={event => chat.updateConfig({ platform: event.target.value as ChatState['config']['platform'] })}><option value="whatsapp">WhatsApp</option><option value="instagram">Instagram DM</option><option value="imessage">iMessage</option></select><p>The selected style is reflected in your live preview and exports.</p></div>
            <div className="style-select-block"><div className="section-head compact"><h2>Phone preview size</h2><span>Layout width</span></div><select aria-label="Mobile preview size" value={chat.state.config.previewSize ?? DEFAULT_MOBILE_PREVIEW_SIZE} onChange={event => chat.updateConfig({ previewSize: event.target.value as ChatState['config']['previewSize'] })}>{MOBILE_PREVIEW_PRESETS.map(size => <option key={size.id} value={size.id}>{size.label} · {size.viewportWidth} × {size.viewportHeight}</option>)}</select><p>{getMobilePreviewPreset(chat.state.config.previewSize).description}. {getMobilePreviewPreset(chat.state.config.previewSize).viewportWidth} × {getMobilePreviewPreset(chat.state.config.previewSize).viewportHeight} CSS px.</p><small>This changes the simulated app's responsive layout, not the final export canvas dimensions.</small></div>
            <div><div className="section-head compact"><h2>Add content</h2></div><div className="tool-grid"><button className="tool" onClick={() => { if (!selected) notify('Select a message first.'); else if (!firebaseSession) { setAuthError('Sign in to upload images to your private R2 media library.'); setAuthOpen(true); } else imageInputRef.current?.click(); }} disabled={uploadBusy}><ImagePlus/><b>{uploadBusy ? 'Uploading…' : 'Image'}</b><small>Private R2 media</small></button><button className="tool" onClick={() => { if (!selected) notify('Select a message first.'); else videoInputRef.current?.click(); }} disabled={uploadBusy}><Video/><b>Video</b><small>Attach a phone video</small></button><button className="tool" onClick={() => { if (!selected) notify('Select a message first.'); else audioInputRef.current?.click(); }} disabled={uploadBusy}><Mic/><b>Audio</b><small>Upload a voice note</small></button><button className={recording ? 'tool recording' : 'tool'} onClick={() => recording ? stopVoiceRecording() : void startVoiceRecording()} disabled={uploadBusy}><Mic/><b>{recording ? 'Stop recording' : uploadBusy ? 'Saving media…' : 'Voice note'}</b><small>{recording ? 'Tap to stop and upload' : 'Record an audio message'}</small></button><button className="tool" onClick={chooseFileAttachment} disabled={uploadBusy}><FileText/><b>{uploadBusy ? 'Uploading…' : 'PDF attachment'}</b><small>Private R2 file</small></button></div></div>
            </div>
            <div className="editor-tab-section" hidden={editorTab !== 'export'}>
<div className="whatsapp-export-settings"><div className="section-head compact"><h2>Export settings</h2></div><div className="project-backup"><div className="section-head compact"><h2>Project backup</h2></div><p>Download a JSON copy of this project to keep or import later.</p><button className="btn export-button" onClick={downloadJson}><Download size={14}/> Save project copy (JSON)</button></div>{editorTab === 'export' && <Suspense fallback={null}><LazyExportCompositionControls ratio={exportSettings.ratio} onRatioChange={ratio => updateExportSettings({ ratio })} settings={exportSettings.composition} onSettingsChange={updateExportComposition} resolution={exportSettings.resolution} onResolutionChange={resolution => updateExportSettings({ resolution })} imageFormat={exportSettings.imageFormat} onImageFormatChange={imageFormat => updateExportSettings({ imageFormat })} jpegQuality={exportSettings.jpegQuality} onJpegQualityChange={jpegQuality => updateExportSettings({ jpegQuality })} videoBitrateMbps={exportSettings.videoBitrateMbps} onVideoBitrateChange={videoBitrateMbps => updateExportSettings({ videoBitrateMbps })} advertAsset={advertAssetPreview} onAdvertAssetChange={file => void handleAdvertAssetChange(file)} advertUploadBusy={advertUploadBusy} advertAssetStatus={active?.exportSettings.advertAsset?.storage.type === 'cloud' ? 'Saved to private cloud media' : active?.exportSettings.advertAsset?.storage.type === 'local' ? 'Saved on this device' : undefined}/></Suspense>}<div className="export-actions"><button className="btn primary export-button" onClick={() => void exportPng()} disabled={webmBusy || mp4Busy || pngBusy || gifBusy || uploadBusy || advertUploadBusy || backgroundVideoLoading}>{pngBusy ? 'Rendering image…' : <><FileImage size={14}/> Export {exportSettings.imageFormat.toUpperCase()}</>}</button><button className="btn export-button" onClick={() => void exportVideo('mp4')} disabled={webmBusy || mp4Busy || uploadBusy || advertUploadBusy || pngBusy || gifBusy || backgroundVideoLoading} title="Export H.264/AAC MP4">{mp4Busy ? (webmProgress >= 100 ? 'Converting MP4…' : 'Rendering MP4 ' + webmProgress + '%') : <><Film size={14}/> Export MP4</>}</button><button className="btn export-button" onClick={() => void exportVideo('webm')} disabled={webmBusy || mp4Busy || uploadBusy || advertUploadBusy || pngBusy || gifBusy || backgroundVideoLoading}>{webmBusy ? 'Rendering WebM ' + webmProgress + '%' : <><Film size={14}/> Export WebM</>}</button><button className="btn export-button" onClick={() => void exportGif()} disabled={webmBusy || mp4Busy || uploadBusy || advertUploadBusy || pngBusy || gifBusy || backgroundVideoLoading}>{gifBusy ? 'Rendering GIF ' + gifProgress + '%' : <><ImagePlus size={14}/> Export GIF</>}</button></div>{(webmBusy || mp4Busy || gifBusy) && <div className="export-progress" role="progressbar" aria-label={mp4Busy ? 'MP4 export progress' : webmBusy ? 'WebM export progress' : 'GIF export progress'} aria-valuemin={0} aria-valuemax={100} aria-valuenow={(webmBusy || mp4Busy) ? webmProgress : gifProgress}><span style={{ width: ((webmBusy || mp4Busy) ? webmProgress : gifProgress) + '%' }}/></div>}{mp4Url && <div className="video-export-result"><video src={mp4Url} controls aria-label="MP4 export preview"/><a className="btn" href={mp4Url} download={(active?.title ?? 'conversation').toLowerCase().replace(/[^a-z0-9]+/g, '-') + '-' + exportSettings.resolution + '.mp4'}><Download size={13}/> Download MP4</a></div>}{webmUrl && <div className="video-export-result"><video src={webmUrl} controls aria-label="WebM export preview"/><a className="btn" href={webmUrl} download={(active?.title ?? 'conversation').toLowerCase().replace(/[^a-z0-9]+/g, '-') + '-' + exportSettings.resolution + '.webm'}><Download size={13}/> Download WebM</a></div>}{gifUrl && <div className="gif-export-result"><img src={gifUrl} alt="Animated conversation GIF"/><a className="btn" href={gifUrl} download={(active?.title ?? 'conversation').toLowerCase().replace(/[^a-z0-9]+/g, '-') + '.gif'}><Download size={13}/> Download GIF</a></div>}<div className="hint">This project is a fictional simulation. Keep the simulation context clear when sharing. MP4 uses H.264 video and AAC audio. Sign-in is required for server conversion; WebM source files are limited to 200 MB and conversions are rate-limited. WebM remains available as an alternative; animated GIFs are silent.</div></div></div>
          </div></section>
        </div>
      </div>}
      <footer className="app-footer"><span>© {new Date().getFullYear()} Conversation Studio</span></footer>
    </main>
    <input ref={importRef} type="file" accept="application/json,.json" hidden onChange={event => importProject(event.target.files?.[0])}/>
    <input ref={imageInputRef} type="file" aria-label="Attach image to conversation" accept="image/jpeg,image/png,image/webp,image/gif,image/svg+xml,.svg" hidden onChange={event => { void uploadSelectedImage(event.target.files?.[0]); event.currentTarget.value = ''; }}/>
     <input ref={messageImageInputRef} type="file" aria-label="Replace selected message image" accept="image/jpeg,image/png,image/webp,image/gif,image/svg+xml,.svg" hidden onChange={event => { void replaceSelectedImage(event.target.files?.[0]); event.currentTarget.value = ''; }}/>
    <input ref={videoInputRef} type="file" aria-label="Attach video to selected message" accept="video/mp4,video/webm,video/ogg,video/quicktime,.mp4,.webm,.ogv,.ogg,.mov" hidden onChange={event => { void uploadSelectedVideo(event.target.files?.[0]); event.currentTarget.value = ''; }}/>
    <input ref={videoThumbInputRef} type="file" aria-label="Choose custom video thumbnail" accept="image/jpeg,image/png,image/webp" hidden onChange={event => { void replaceSelectedVideoThumbnail(event.target.files?.[0]); event.currentTarget.value = ''; }}/>
    <input ref={backgroundVideoInputRef} type="file" aria-label="Choose background video" accept="video/mp4,video/webm,video/ogg,video/quicktime,.mp4,.webm,.ogv,.ogg,.mov" hidden onChange={event => { void uploadSelectedBackgroundVideo(event.target.files?.[0]); event.currentTarget.value = ''; }}/>
    <input ref={audioInputRef} type="file" accept="audio/mpeg,audio/mp3,audio/wav,audio/mp4,audio/x-m4a,audio/aac,audio/ogg,audio/webm,.mp3,.wav,.m4a,.aac,.ogg,.webm" hidden onChange={event => { void uploadSelectedAudio(event.target.files?.[0]); event.currentTarget.value = ''; }}/>
    <input ref={fileInputRef} type="file" accept="application/pdf,.pdf" hidden onChange={event => { void uploadSelectedFile(event.target.files?.[0]); event.currentTarget.value = ''; }}/>
    {modal && createPortal(<div className="modal-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) setModal(null); }}><div className="modal" role="dialog" aria-modal="true" aria-labelledby={modal === 'create' ? 'create-dialog-title' : modal === 'status' ? 'status-dialog-title' : 'ai-dialog-title'}><button className="modal-close" aria-label="Close dialog" onClick={() => setModal(null)}><X size={17}/></button>{modal === 'create' ? <><div className="eyebrow">New project</div><h2 id="create-dialog-title">How do you want to begin?</h2><p>Choose a starting point. You can change every detail later.</p><div className="choice-grid">{([['blank','💬','WhatsApp Studio','Start from scratch with a WhatsApp chat simulation.'],['motion','🎬','Motion Studio','Create 2D/3D explainer motion graphics & documentary animations.'],['gmail','✉','Gmail simulation','Create a realistic Material 3 mobile Gmail experience.'],['browser','🌐','Google Search simulation','Create an interactive Chrome browsing experience.'],['ai','✧','Generate with AI','Describe a scene and get a first draft.'],['template','▦','Choose a template','Use a story structure that works.'],['import','⇧','Import a project','Continue from a saved JSON file.']] as const).map(([value, icon, heading, description]) => <button key={value} className={`choice ${choice === value ? 'active' : ''}`} onClick={() => setChoice(value)}><span>{icon}</span><b>{heading}</b><small>{description}</small></button>)}</div>{choice === 'template' && <div className="field" style={{ marginTop: 15 }}><label htmlFor="starter-template">STARTER TEMPLATE</label><select id="starter-template" value={templateKey} onChange={event => setTemplateKey(event.target.value)}>{Object.keys(TEMPLATES).map(name => <option key={name} value={name}>{name}</option>)}</select><small style={{ display: 'block', marginTop: 6, color: 'var(--muted)' }}>Your own editable copy will be created with fresh message IDs.</small></div>}<div className="modal-actions"><button className="btn" onClick={() => setModal(null)}>Cancel</button><button className="btn primary" onClick={startCreate}>Continue <ArrowUp size={14}/></button></div></> : modal === 'status' ? <><div className="eyebrow">WhatsApp status</div><h2 id="status-dialog-title">Create a status update</h2><p>Write a short update and choose which participant shares it.</p><div className="field"><label htmlFor="status-sender">STATUS PARTICIPANT</label><select id="status-sender" aria-label="Status participant" value={statusSender} onChange={event => setStatusSender(event.target.value)}><option value="A">{personA.name}</option><option value="B">{personB.name}</option>{groupMembers.map(member => <option key={member.id} value={member.id}>{member.name}</option>)}</select></div><div className="field"><label htmlFor="status-text">STATUS TEXT</label><textarea id="status-text" rows={4} maxLength={500} value={statusDraft} onChange={event => setStatusDraft(event.target.value)} placeholder="Share a moment, thought or update…"/></div><div className="status-color-picker"><span>BACKGROUND</span>{['#075e54','#4f46e5','#b45309','#7c2d12','#1f2937'].map(color => <button key={color} type="button" aria-label={'Status background ' + color} aria-pressed={statusColor === color} style={{background:color}} onClick={() => setStatusColor(color)}/>)}</div><div className="modal-actions"><button className="btn" onClick={() => setModal(null)}>Cancel</button><button className="btn primary" disabled={!statusDraft.trim()} onClick={saveStatus}>Save status <Check size={14}/></button></div></> : <><div className="eyebrow">AI story assistant</div><h2 id="ai-dialog-title">What's the conversation about?</h2><p>Describe the scene, the people involved, and the feeling you want to create.</p><div className="field"><label htmlFor="ai-prompt">YOUR IDEA</label><textarea id="ai-prompt" rows={5} value={prompt} onChange={event => setPrompt(event.target.value)} placeholder="Two friends discover that one of them has been accepted into their dream university..."/></div><div className="hint">{firebaseSession ? 'AI generation runs on the secure server. Your prompt is validated before a draft enters the editor.' : 'Sign in to use AI generation. Your Gemini API key stays on the server and is never sent to the browser.'}</div><div className="modal-actions"><button className="btn" onClick={() => setModal(null)}>Cancel</button><button className="btn primary" disabled={aiBusy || prompt.trim().length < 10} onClick={() => void generateAiDraft()}>{aiBusy ? 'Generating…' : 'Generate draft'} <Sparkles size={14}/></button></div></>}</div></div>, document.body)}
    {authOpen && createPortal(<div className="modal-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) setAuthOpen(false); }}><div className="modal auth-modal" role="dialog" aria-modal="true" aria-labelledby="auth-dialog-title"><button className="modal-close" aria-label="Close dialog" onClick={() => setAuthOpen(false)}><X size={17}/></button><div className="eyebrow">YOUR CREATIVE WORKSPACE</div><h2 id="auth-dialog-title">{authMode === 'signin' ? 'Welcome back.' : 'Create your studio account.'}</h2><p>Sign in to sync your projects securely with Firebase.</p><form onSubmit={event => { event.preventDefault(); void submitAuth(); }}><div className="field"><label htmlFor="auth-email">EMAIL ADDRESS</label><input id="auth-email" type="email" required autoComplete="email" value={authEmail} onChange={event => setAuthEmail(event.target.value)} placeholder="you@example.com"/></div><div className="field"><label htmlFor="auth-password">PASSWORD</label><input id="auth-password" type="password" required minLength={6} autoComplete={authMode === 'signin' ? 'current-password' : 'new-password'} value={authPassword} onChange={event => setAuthPassword(event.target.value)} placeholder="At least 6 characters"/></div>{authError && <div className="auth-error">{authError}</div>}<div className="modal-actions"><button type="button" className="btn" onClick={() => setAuthOpen(false)}>Cancel</button><button type="submit" className="btn primary" disabled={authBusy}>{authBusy ? 'Please wait…' : authMode === 'signin' ? 'Sign in' : 'Create account'}</button></div></form><button className="auth-switch" onClick={() => { setAuthMode(current => current === 'signin' ? 'signup' : 'signin'); setAuthError(''); }}>{authMode === 'signin' ? 'New here? Create an account' : 'Already registered? Sign in'}</button></div></div>, document.body)}
    {pendingDelete && createPortal(<div className="modal-backdrop" onMouseDown={event => { if (event.target === event.currentTarget && !deleteBusy) setPendingDelete(null); }}><div className="modal delete-confirm-modal" role="dialog" aria-modal="true" aria-labelledby="delete-dialog-title"><button className="modal-close" aria-label="Close dialog" disabled={deleteBusy} onClick={() => setPendingDelete(null)}><X size={17}/></button><div className="eyebrow">Delete project</div><h2 id="delete-dialog-title">Delete &ldquo;{pendingDelete.project.title}&rdquo;?</h2><p>This permanently removes the {pendingDelete.kind === 'browser' ? 'browser simulation' : pendingDelete.kind === 'gmail' ? 'Gmail simulation' : pendingDelete.kind === 'motion' ? 'Motion Studio project (any saved MP4 exports in My Exports will be preserved)' : 'conversation project'} and cannot be undone.</p><div className="modal-actions"><button type="button" className="btn" disabled={deleteBusy} onClick={() => setPendingDelete(null)}>Cancel</button><button type="button" className="btn danger" disabled={deleteBusy} onClick={() => void confirmPendingDelete()}>{deleteBusy ? 'Deleting…' : 'Delete project'}</button></div></div></div>, document.body)}
    {trackedExportJobs.length > 0 && <Suspense fallback={null}><LazyExportProgressDock jobs={trackedExportJobs} onCancel={handleCancelExportJob} onRetry={handleRetryExportJob} onDismiss={handleDismissExportJob} onDownloadExport={handleDownloadExportById} onOpenMyExports={() => navigate('exports')}/></Suspense>}
    {toast && <div className="toast" role="status" aria-live="polite" aria-atomic="true"><Check size={15}/>{toast}</div>}
  </div>;
}
