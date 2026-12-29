import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, ArrowUpLeft, ArrowUpRight, Bookmark, Camera, ChevronDown, ChevronUp, CircleHelp, Clock3, Download, EllipsisVertical, EyeOff, Globe, GripVertical, Grid2X2, Home, List, LoaderCircle, Menu, Mic, MoreVertical, Plus, RotateCw, Search, Settings, Share2, Sparkles, Star, Trash2, Video, Package, X } from 'lucide-react';
import {
  BROWSER_PROJECTS_KEY,
  BrowserProjectSchema,
  createDefaultBrowserProject,
  isUntouchedDefaultBrowserProject,
  parseBrowserProjects,
  getLiveAutocompleteSuggestions,
  getTypewriterVisibleText,
  createDefaultTabOverviewContent,
  createChromeMenuSequence,
  type BrowserProject,
  type BrowserScene,
  type BrowserAction,
} from '../lib/browserProject';
import { reconcileProjectLibrary, touchProjectRevision } from '../lib/projectLifecycle';
import { getCachedFirebaseSession, restoreFirebaseSession, type FirebaseSession } from '../services/firebaseRest';
import { safeGetLocalStorage, safeSetLocalStorage } from '../lib/safeStorage';
import { listCloudBrowserProjects, saveCloudBrowserProject } from '../services/browserFirebase';
import { getR2DownloadUrl, isAbortError, reconcileR2ProjectAssets, uploadImageToR2 } from '../services/r2Service';
import { resolveMediaProgressively } from '../lib/mediaSync';
import { DEFAULT_BROWSER_EXPORT_PROJECT_SETTINGS, mergeExportProjectSettings } from '../lib/exportProjectDefaults';
import type { ExportProjectSettingsPatch } from '../lib/exportProjectDefaults';
import { migrateLocalExportAdvertToCloud, resolveExportAdvertFile, storeExportAdvertFile } from '../lib/exportAssetService';
import { WebsiteSceneEditor, WebsiteScenePreview } from './WebsiteScene';
import { DeviceViewportFrame } from './DeviceViewportFrame';
import { ExportCompositionControls } from './ExportCompositionControls';
import { drawExportComposition, getExportCanvasDimensions, getExportCaptureScale } from '../lib/exportCanvas';
import { getNavigationActionAtTime, getScrollPositionAtTime, getTypedTextAtTime } from '../lib/browserRenderTimeline';
import { BROWSER_VIDEO_CAPTURE_FPS, getBrowserVideoDurationMs, getBrowserVideoSceneFrameAtTime, getBrowserVideoFrameTimestamps, getTimedScrollTop, getSupportedBrowserVideoMimeType } from '../lib/browserVideoExport';
import { deduplicateTimelineTimestamps, recordDeterministicTimelineToWebm, type DeterministicTimelineSegment } from '../lib/deterministicVideoRecorder';
import { convertWebmToMp4 } from '../services/videoExport';
import { renderBrowserProjectWithChromium, type ChromiumRenderAdvertPayload, type ChromiumRenderAdvertSource } from '../services/browserChromiumRenderer';
import { MOBILE_PREVIEW_PRESETS, getMobilePreviewPreset } from '../lib/deviceProfiles';
import { createDefaultWebsiteContent } from '../lib/websiteScene';
import type { WebsiteContent } from '../lib/browserProject';
import { createExportAdvertMediaElement, disposeExportAdvertMediaElement, startExportAdvertVideo, type ExportAdvertAsset, type ExportAdvertMedia } from '../lib/exportAdvertMedia';
import {
  DESKTOP_SCENE_DIMENSIONS,
  collectExportSourceSnapshot,
  measureTextAdvancePx,
  normalizeExportCloneDOM,
  resolveSceneCaptureViewport,
  resolveSceneDimensions,
  waitForSceneRenderReadiness,
} from '../lib/sceneRenderContract';
import { buildCoherentSearchResultsContent } from '../lib/browserSearchPresets';
import { BrandShortcutIcon, ChromeMobileStatusBar, EditorialArtworkThumb } from './BrowserVisuals';
import './browserStudio.css';

const BROWSER_STICKY_HEADER_RULES = [
  { scrollerSelector: '.chrome-screen', headerSelector: '.chrome-mobile-status-bar' },
  { scrollerSelector: '.chrome-screen', headerSelector: '.chrome-topbar' },
  { scrollerSelector: '.chrome-utility-page', headerSelector: '.chrome-utility-header' },
];

const BROWSER_ELLIPSIS_SELECTORS = [
  '.chrome-tab-miniature-history > span > b',
  '.chrome-tab-miniature-sitebar > b',
  '.chrome-tab-miniature-result-list b',
];

const BROWSER_SVG_TEXT_MIRROR_SELECTORS = [
  '.chrome-mode-action-label',
  '.chrome-tab-overview-create-group > span',
  '.chrome-tab-overview-card-title > b',
  '.chrome-tab-overview-footer > span',
  '.chrome-tab-miniature-newtab .chrome-tab-miniature-search',
  '.chrome-tab-miniature-shortcuts > span',
  '.chrome-ai-overview-heading-label',
  '.chrome-ai-overview-source',
  '.chrome-ai-overview-toggle-label',
  '.website-action-button-label',
  '.website-item-link-label',
  '.website-item-label',
  '.website-search-submit-label',
  '.website-category-badge',
  '.website-image-placeholder-mark',
];



/** Stabilise Tab Overview text and thumbnail rows in the exported DOM clone. */
type BrowserActionRuntimeState = {
  sceneId: string;
  executedActions: Set<string>;
  scrollStartPositions: Map<string, number>;
};

function createBrowserActionRuntimeState(sceneId: string): BrowserActionRuntimeState {
  return { sceneId, executedActions: new Set(), scrollStartPositions: new Map() };
}

function applyBrowserActionToDocument(
  action: BrowserAction,
  elapsedMs: number,
  state: BrowserActionRuntimeState,
  strictTarget: boolean,
): void {
  if (action.type === 'navigate' || action.type === 'wait' || elapsedMs < action.atMs) return;

  let target: Element | null = null;
  try {
    target = action.type === 'scroll' && action.target.trim() === 'window'
      ? document.scrollingElement
      : document.querySelector(action.target);
  } catch {
    if (strictTarget) throw new Error('Invalid CSS selector for timeline action: ' + action.target);
    return;
  }
  if (!target && action.type === 'expand' && (action.target.trim() === 'details' || action.target.trim() === 'summary')) {
    target = document.querySelector('.chrome-paa-question, .website-faq-question');
  }
  if (!target) {
    if (strictTarget) throw new Error('Timeline target was not found in the active browser scene: ' + action.target);
    return;
  }

  if (action.type === 'tap') {
    if (state.executedActions.has(action.id)) return;
    const clickable = target as HTMLElement;
    if (typeof clickable.click !== 'function') {
      if (strictTarget) throw new Error('Timeline tap target is not clickable: ' + action.target);
      return;
    }
    state.executedActions.add(action.id);
    clickable.click();
    return;
  }

  if (action.type === 'expand') {
    if (state.executedActions.has(action.id)) return;
    const details = target instanceof HTMLDetailsElement
      ? target
      : target instanceof HTMLElement && target.tagName === 'SUMMARY'
        ? target.parentElement
        : target.closest('details');
    if (details instanceof HTMLDetailsElement) {
      details.open = true;
    } else {
      const toggleButton = target.matches('button[aria-expanded]')
        ? target
        : target.querySelector<HTMLElement>('button[aria-expanded]') ?? target;
      const expanded = toggleButton.getAttribute('aria-expanded');
      if (expanded !== 'true') (toggleButton as HTMLElement).click();
    }
    state.executedActions.add(action.id);
    return;
  }

  if (action.type === 'type') {
    const visibleText = getTypedTextAtTime(action, elapsedMs);
    if (target instanceof HTMLElement && document.activeElement !== target) {
      target.focus({ preventScroll: true });
    }
    if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement) {
      const prototype = target instanceof HTMLInputElement ? HTMLInputElement.prototype : HTMLTextAreaElement.prototype;
      const setter = Object.getOwnPropertyDescriptor(prototype, 'value')?.set;
      if (target.value !== visibleText) {
        setter?.call(target, visibleText);
        target.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText', data: visibleText }));
        target.dispatchEvent(new Event('change', { bubbles: true }));
      }
      return;
    }
    if (target instanceof HTMLElement && target.isContentEditable) {
      if (target.textContent !== visibleText) {
        target.textContent = visibleText;
        target.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText', data: visibleText }));
      }
      return;
    }
    if (strictTarget) throw new Error('Timeline type target must be an input, textarea or contenteditable element: ' + action.target);
    return;
  }

  if (action.type === 'scroll') {
    const scroller = target as HTMLElement;
    const start = state.scrollStartPositions.get(action.id) ?? scroller.scrollTop;
    state.scrollStartPositions.set(action.id, start);
    scroller.scrollTop = getScrollPositionAtTime(
      action,
      start,
      Math.max(0, scroller.scrollHeight - scroller.clientHeight),
      elapsedMs,
    );
  }
}

declare global {
  interface Window {
    __CONVERSATION_STUDIO_SET_RENDER_FRAME__?: (sceneId: string, progress: number) => void;
    __CONVERSATION_STUDIO_APPLY_RENDER_ACTION__?: (sceneId: string, action: BrowserAction, elapsedMs: number) => Promise<void>;
    __CONVERSATION_STUDIO_PREPARE_RENDER_COMPOSITION__?: (advertAsset: ChromiumRenderAdvertPayload | null) => Promise<void>;
    __CONVERSATION_STUDIO_COMPOSE_RENDER_FRAME__?: (screenshotBase64: string, elapsedMs: number, includesDeviceFrame: boolean) => Promise<string>;
  }
}

type EditorTab = 'scenes' | 'content' | 'actions' | 'browser' | 'appearance' | 'export';

const uid = () => crypto.randomUUID();

type CaptureRegion = { x: number; y: number; width: number; height: number };

function hasVisibleScenePixels(canvas: HTMLCanvasElement, region: CaptureRegion, scale: number): boolean {
  const sample = document.createElement('canvas');
  sample.width = 48;
  sample.height = 80;
  const context = sample.getContext('2d', { willReadFrequently: true });
  if (!context) return false;

  const left = Math.max(0, Math.round(region.x * scale));
  const top = Math.max(0, Math.round(region.y * scale));
  const width = Math.min(canvas.width - left, Math.round(region.width * scale));
  const height = Math.min(canvas.height - top, Math.round(region.height * scale));
  if (width < 1 || height < 1) return false;

  context.drawImage(canvas, left, top, width, height, 0, 0, sample.width, sample.height);
  const pixels = context.getImageData(0, 0, sample.width, sample.height).data;
  let visiblePixels = 0;
  for (let index = 0; index < pixels.length; index += 4) {
    if (pixels[index] < 236 || pixels[index + 1] < 236 || pixels[index + 2] < 236) {
      visiblePixels += 1;
      if (visiblePixels >= 8) return true;
    }
  }
  return false;
}

const chromeMenuItems = [
  ['new-tab', 'New tab'], ['incognito', 'New Incognito tab'], ['tab-group', 'Add tab to new group'],
  ['history', 'History'], ['clear', 'Delete browsing data'], ['downloads', 'Downloads'],
  ['bookmarks', 'Bookmarks'], ['recent', 'Recent tabs'], ['gemini', 'Ask Gemini'],
  ['settings', 'Settings'], ['customise', 'Customise new tab page'], ['help', 'Help and feedback'],
  ['default', 'Make Chrome default'],
] as const;

function GoogleWordmark({ doodle = false }: { doodle?: boolean }) {
  return doodle
    ? <div className="browser-doodle" aria-label="Google Doodle">Google</div>
    : <div className="browser-google-logo" aria-label="Google"><span>G</span><span>o</span><span>o</span><span>g</span><span>l</span><span>e</span></div>;
}

function BrowserTabThumbnail({ scene }: { scene?: BrowserScene }) {
  if (!scene) return <div className="chrome-tab-miniature chrome-tab-miniature-empty"><Globe size={22}/><span>Page preview unavailable</span></div>;

  const content = scene.content;
  if (content.type === 'website') {
    const hero = content.sections.find(section => section.enabled && section.type === 'hero');
    const firstCollection = content.sections.find(section => section.enabled && ['product-grid', 'product-carousel', 'category-grid'].includes(section.type));
    return <div className="chrome-tab-miniature chrome-tab-miniature-website">
      <div className="chrome-tab-miniature-sitebar"><b>{content.siteName || scene.title}</b><span>☰</span></div>
      <div className="chrome-tab-miniature-hero" style={{ background: hero?.backgroundColor || '#eef3ef' }}>
        <small>{hero?.eyebrow || content.url}</small>
        <b>{hero?.title || content.title || scene.title}</b>
        <span>{hero?.subtitle || 'Website preview'}</span>
      </div>
      <div className="chrome-tab-miniature-cards">
        {(firstCollection?.items ?? []).slice(0, 3).map(item => <span key={item.id}><i/>{item.title}</span>)}
      </div>
    </div>;
  }

  if (content.type === 'search-results') {
    return <div className="chrome-tab-miniature chrome-tab-miniature-search-results">
      <b className="chrome-tab-miniature-google">Google</b>
      <span className="chrome-tab-miniature-search">{content.query}</span>
      <div className="chrome-tab-miniature-result-list">
        {content.results.slice(0, 3).map(result => <span key={result.id}><b>{result.title}</b><i>{result.snippet}</i></span>)}
      </div>
    </div>;
  }

  if (content.type === 'new-tab' || content.type === 'search-home' || content.type === 'tab-overview') {
    const shortcuts = content.type === 'new-tab' ? content.shortcuts.slice(0, 4) : [
      { id: 'g', title: 'Google' },
      { id: 'y', title: 'YouTube' },
      { id: 'm', title: 'Maps' },
      { id: 'n', title: 'News' },
    ];
    return <div className="chrome-tab-miniature chrome-tab-miniature-newtab">
      <b className="chrome-tab-miniature-google" aria-hidden="true">
        <span style={{ color: '#4285f4' }}>G</span>
        <span style={{ color: '#ea4335' }}>o</span>
        <span style={{ color: '#fbbc05' }}>o</span>
        <span style={{ color: '#4285f4' }}>g</span>
        <span style={{ color: '#34a853' }}>l</span>
        <span style={{ color: '#ea4335' }}>e</span>
      </b>
      <span className="chrome-tab-miniature-search">Search or type URL</span>
      <div className="chrome-tab-miniature-shortcuts">{shortcuts.map(shortcut => <span key={shortcut.id}>{shortcut.title.slice(0, 1)}</span>)}</div>
    </div>;
  }

  if (content.type === 'search-entry' || content.type === 'live-search-autocomplete') {
    const suggestions = content.type === 'search-entry' ? content.history : content.suggestions;
    return <div className="chrome-tab-miniature chrome-tab-miniature-history">
      <b>Search history</b>
      {suggestions.filter(Boolean).slice(0, 4).map((item, index) => <span key={index}><i/><b>{item}</b></span>)}
    </div>;
  }

  if (content.type === 'image-search') {
    return <div className="chrome-tab-miniature chrome-tab-miniature-images">
      <b>Google Images</b>
      <span>{content.query}</span>
      <div>{content.images.slice(0, 4).map(item => <i key={item.id}>{item.title.slice(0, 1)}</i>)}</div>
    </div>;
  }

  if (content.type === 'incognito') {
    return <div className="chrome-tab-miniature chrome-tab-miniature-incognito">
      <EyeOff size={18}/>
      <b>Incognito</b>
      <span>Private browsing</span>
    </div>;
  }

  return <div className="chrome-tab-miniature chrome-tab-miniature-fallback">
    <Globe size={21}/>
    <b>{scene.title}</b>
    <span>{scene.type.replaceAll('-', ' ')}</span>
  </div>;
}

type ImageSearchContent = Extract<BrowserScene['content'], { type: 'image-search' }>;
type ImageSearchProduct = ImageSearchContent['sponsoredProducts'][number];
type ImageSearchResult = ImageSearchContent['images'][number];
type ImagePreviewContent = Extract<BrowserScene['content'], { type: 'image-preview' }>;

function ImageUploadField({ label, value, previewUrl, onChange, onUpload }: {
  label: string;
  value?: string;
  previewUrl?: string;
  onChange: (value?: string) => void;
  onUpload: (file: File) => Promise<string>;
}) {
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  return <div className="browser-form-field browser-image-upload-field">
    <label>{label}</label>
    <div className="browser-image-upload-controls">
      <label className="browser-image-upload-button">
        <Camera size={14}/>
        <span>{uploading ? 'Uploading…' : value ? 'Replace image' : 'Upload image'}</span>
        <input type="file" accept="image/*" disabled={uploading} onChange={event => {
          const file = event.currentTarget.files?.[0];
          event.currentTarget.value = '';
          if (!file) return;
          setUploading(true);
          setError('');
          void onUpload(file).then(onChange).catch(reason => setError(reason instanceof Error ? reason.message : 'Image upload failed.')).finally(() => setUploading(false));
        }}/>
      </label>
      {value && <button type="button" className="browser-image-remove" disabled={uploading} onClick={() => { onChange(undefined); setError(''); }}>Remove</button>}
    </div>
    {previewUrl && <img className="browser-image-upload-preview" src={previewUrl} alt="Uploaded preview"/>}
    {value && !previewUrl && <small className="browser-image-upload-pending">Loading image preview…</small>}
    {error && <small className="browser-image-upload-error" role="alert">{error}</small>}
  </div>;
}

function collectPrivateAssetKeys(value: unknown, ownerPrefix: string): string[] {
  const keys = new Set<string>();
  const visit = (current: unknown) => {
    if (typeof current === 'string') {
      if (current.startsWith(ownerPrefix)) keys.add(current);
      return;
    }
    if (Array.isArray(current)) {
      current.forEach(visit);
      return;
    }
    if (current && typeof current === 'object') Object.values(current as Record<string, unknown>).forEach(visit);
  };
  visit(value);
  return [...keys];
}

function supportsTimedScrolling(type: BrowserScene['type']): boolean {
  return type === 'search-results' || type === 'image-search' || type === 'website';
}

function getSceneScrollBehavior(scene: BrowserScene) {
  return scene.scrollBehavior ?? {
    enabled: supportsTimedScrolling(scene.type),
    durationMs: Math.max(1_000, Math.min(10_000, scene.durationMs)),
    onEnd: scene.type === 'website' ? 'stop' as const : 'load-more' as const,
  };
}

function newScene(type: BrowserScene['type'], title: string): BrowserScene {
  const scrollEnabled = supportsTimedScrolling(type);
  const base = {
    id: uid(),
    title,
    durationMs: scrollEnabled ? 10_000 : 4_000,
    scrollBehavior: { enabled: scrollEnabled, durationMs: 10_000, onEnd: type === 'website' ? 'stop' as const : 'load-more' as const },
    actions: [] as BrowserScene['actions'],
  };
  if (type === 'search-entry') return { ...base, type, content: { type, history: [] } };
  if (type === 'live-search-autocomplete') return { ...base, type, title: 'Live Search Autocomplete', content: { type, query: '', suggestions: [] } };
  if (type === 'search-home') return { ...base, type, content: { type, query: '', suggestions: ['weather today', 'latest technology news', 'population of South Korea'] } };
  if (type === 'image-search') return { ...base, type, title: title || 'Google Images', content: { type, query: '', sponsoredProducts: [], images: [] } };
  if (type === 'image-preview') return {
    ...base,
    type,
    title: title || 'Image preview',
    content: {
      type,
      query: '',
      originSceneId: '',
      returnScrollTop: 0,
      returnVisibleImageCount: 8,
      featured: { id: uid(), title: 'Image result', source: '', url: '', saved: false },
      relatedImages: [],
    },
  };
  if (type === 'incognito') return { ...base, type, content: { type, heading: "You've gone incognito", description: 'Now you can browse privately on this device. Other people who use this device will not see your activity.', details: ['Chrome will not save your browsing history, cookies and site data, or information entered in forms.', 'Your activity might still be visible to websites you visit, your employer or school, or your internet service provider.'] } };
  if (type === 'search-results') {
    return {
      ...base,
      type,
      content: buildCoherentSearchResultsContent('population of South Korea'),
    };
  }
  if (type === 'browser-menu') return { ...base, type, content: { type, items: chromeMenuItems.map(([id, label]) => ({ id, label, enabled: true, separatorAfter: ['tab-group', 'clear', 'recent', 'gemini', 'help'].includes(id) })) } };
  if (type === 'tab-overview') return { ...base, type, title: 'Tab Overview', durationMs: 4_000, content: createDefaultTabOverviewContent() };
  if (type === 'history') return { ...base, type, content: { type, entries: [] } };
  if (type === 'bookmarks') return { ...base, type, content: { type, entries: [] } };
  if (type === 'website') return { ...base, type, content: createDefaultWebsiteContent('news-article') };
  return { ...base, type: 'new-tab', content: { type: 'new-tab', shortcuts: [{ id: uid(), title: 'Add new', url: '' }], discover: [] } };
}


type ChromeUtilityPageName = 'history' | 'downloads' | 'bookmarks' | 'settings' | 'customise' | 'help' | 'clear' | 'default' | 'gemini';

function ChromeUtilityPage({ page, project, scenes, bookmarks, onBack, onOpenScene, onOpenSettings, onSetTheme, onSetDiscover, onSetDeviceFrame, onSetAccountInitial, onClearData, onBookmark, onToast, defaultBrowser, onSetDefaultBrowser, historyCleared }: {
  page: ChromeUtilityPageName;
  project: BrowserProject;
  scenes: BrowserScene[];
  bookmarks: { title: string; url: string }[];
  onBack: () => void;
  onOpenScene: (sceneId: string) => void;
  onOpenSettings: () => void;
  onSetTheme: (theme: BrowserProject['config']['theme']) => void;
  onSetDiscover: (enabled: boolean) => void;
  onSetDeviceFrame: (enabled: boolean) => void;
  onSetAccountInitial: (value: string) => void;
  onClearData: () => void;
  onBookmark: () => void;
  onToast: (message: string) => void;
  defaultBrowser: boolean;
  onSetDefaultBrowser: () => void;
  historyCleared: boolean;
}) {
  const [query, setQuery] = useState('');
  const [geminiAnswer, setGeminiAnswer] = useState('');
  const [historyRange, setHistoryRange] = useState('All time');
  const historyScenes = historyCleared ? [] : [...scenes].reverse().filter(item => !item.menuSequenceId && ['search-results', 'image-search', 'search-home', 'website'].includes(item.type));
  const sceneUrl = (item: BrowserScene) => item.content.type === 'website' ? item.content.url : item.content.type === 'search-results' ? 'google.com/search?q=' + encodeURIComponent(item.content.query) : item.content.type === 'image-search' ? 'google.com/search?tbm=isch&q=' + encodeURIComponent(item.content.query) : 'google.com';
  const pageTitle: Record<ChromeUtilityPageName, string> = {
    history: 'History', downloads: 'Downloads', bookmarks: 'Bookmarks', settings: 'Settings',
    customise: 'Customise Chrome', help: 'Help and feedback', clear: 'Delete browsing data',
    default: 'Make Chrome default', gemini: 'Ask Gemini',
  };
  return <section className="chrome-utility-page" aria-label={pageTitle[page]}>
    <header className="chrome-utility-header"><button aria-label="Back to previous page" onClick={onBack}><ArrowLeft size={19}/></button><h2>{pageTitle[page]}</h2><button aria-label="Close page" onClick={onBack}><X size={18}/></button></header>
    {page === 'history' && <>
      <div className="chrome-utility-intro"><Clock3 size={23}/><div><b>History</b><p>Pages you've visited in this simulation appear here.</p></div></div>
      <div className="chrome-utility-toolbar"><select aria-label="History date range" value={historyRange} onChange={event => setHistoryRange(event.target.value)}><option>All time</option><option>Today</option><option>Last 7 days</option></select><button onClick={() => onToast('History search is ready for this simulation.') }><Search size={15}/> Search history</button></div>
      {historyScenes.length ? <div className="chrome-utility-list">{historyScenes.map(item => <button key={item.id} onClick={() => onOpenScene(item.id)}><span className="chrome-utility-favicon"><Globe size={17}/></span><span><b>{item.title}</b><small>{sceneUrl(item)}</small><small>Today · {item.type.replaceAll('-', ' ')}</small></span><ArrowRight size={15}/></button>)}</div> : <div className="chrome-utility-empty"><Clock3 size={35}/><b>No history yet</b><p>When you browse, your history will appear here.</p></div>}
      <button className="chrome-utility-text-action" onClick={() => onToast('History is stored only in this browser simulation.')}>Learn more about history</button>
    </>}
    {page === 'downloads' && <><div className="chrome-utility-intro"><Download size={23}/><div><b>Downloads</b><p>Files downloaded in this simulated browser.</p></div></div><div className="chrome-utility-empty"><Download size={38}/><b>No downloads yet</b><p>Your downloaded files will appear here. Downloads are simulated and won't be saved to your device.</p></div><div className="chrome-utility-info"><b>Download location</b><span>Downloads folder · Simulation only</span></div></>}
    {page === 'bookmarks' && <><div className="chrome-utility-intro"><Bookmark size={23}/><div><b>Bookmarks</b><p>Save pages to find them again later.</p></div></div><div className="chrome-utility-toolbar"><button onClick={onBookmark}><Plus size={15}/> Bookmark current page</button><button onClick={() => onToast('Bookmark folders can be organised in a future refinement.')}>Organise</button></div>{bookmarks.length ? <div className="chrome-utility-list">{bookmarks.map((item,index) => <button key={item.url + index} onClick={() => onToast('Bookmark selected: ' + item.title)}><span className="chrome-utility-favicon"><Star size={16}/></span><span><b>{item.title}</b><small>{item.url}</small></span><ArrowRight size={15}/></button>)}</div> : <div className="chrome-utility-empty"><Bookmark size={38}/><b>No bookmarks yet</b><p>Save a page using the star in Chrome's menu. It will show up here.</p></div>}</>}
    {page === 'settings' && <><div className="chrome-utility-intro"><Settings size={23}/><div><b>Chrome settings</b><p>Manage the appearance and behaviour of this simulated browser.</p></div></div><div className="chrome-utility-settings"><label><span><b>Theme</b><small>Choose how Chrome looks</small></span><select aria-label="Chrome theme" value={project.config.theme} onChange={event => onSetTheme(event.target.value as BrowserProject['config']['theme'])}><option value="light">Light</option><option value="dark">Dark</option><option value="system">System</option></select></label><label><span><b>Account profile</b><small>Initial shown in the browser toolbar</small></span><input aria-label="Chrome account initial" maxLength={2} value={project.config.accountInitial} onChange={event => onSetAccountInitial(event.target.value)}/></label><label><span><b>Show Discover feed</b><small>Show personalised stories on New Tab</small></span><input aria-label="Show Discover feed" type="checkbox" checked={project.config.showDiscover} onChange={event => onSetDiscover(event.target.checked)}/></label><label><span><b>Show device frame</b><small>Display the device bezel around the preview</small></span><input aria-label="Show device frame" type="checkbox" checked={project.config.showDeviceFrame} onChange={event => onSetDeviceFrame(event.target.checked)}/></label></div><button className="chrome-utility-text-action" onClick={onOpenSettings}>Open advanced browser editor settings</button></>}
    {page === 'customise' && <><div className="chrome-utility-intro"><Sparkles size={23}/><div><b>Make Chrome yours</b><p>Personalise your New Tab page.</p></div></div><div className="chrome-customise-preview"><GoogleWordmark/><span>Search Google or type a URL</span><div><i/><i/><i/></div><small>New Tab preview</small></div><div className="chrome-utility-settings"><label><span><b>Colour theme</b><small>Choose your browser colour</small></span><select aria-label="Customise theme" value={project.config.theme} onChange={event => onSetTheme(event.target.value as BrowserProject['config']['theme'])}><option value="light">Light</option><option value="dark">Dark</option><option value="system">System</option></select></label><label><span><b>Discover feed</b><small>Show stories below your shortcuts</small></span><input aria-label="Customise Discover feed" type="checkbox" checked={project.config.showDiscover} onChange={event => onSetDiscover(event.target.checked)}/></label><label><span><b>Device frame</b><small>Show the phone frame in the preview</small></span><input aria-label="Customise device frame" type="checkbox" checked={project.config.showDeviceFrame} onChange={event => onSetDeviceFrame(event.target.checked)}/></label></div></>}
    {page === 'help' && <><div className="chrome-utility-intro"><CircleHelp size={23}/><div><b>How can we help?</b><p>Help and support for this Chrome simulation.</p></div></div><div className="chrome-help-search"><Search size={17}/><input aria-label="Search help" placeholder="Describe your issue" value={query} onChange={event => setQuery(event.target.value)}/></div><div className="chrome-utility-list chrome-help-list">{['Browse safely with Chrome','Manage your browsing history','Customise your New Tab page','Manage downloads and bookmarks','About this Chrome simulation'].filter(item => !query || item.toLowerCase().includes(query.toLowerCase())).map(item => <button key={item} onClick={() => onToast(item + ' · Help article opened in this simulation.')}><span className="chrome-utility-favicon"><CircleHelp size={17}/></span><span><b>{item}</b><small>Chrome Help</small></span><ArrowRight size={15}/></button>)}</div><button className="chrome-utility-text-action" onClick={() => onToast('Feedback form opened in this simulation.')}>Send feedback</button></>}
    {page === 'clear' && <><div className="chrome-utility-intro"><Trash2 size={23}/><div><b>Delete browsing data</b><p>Choose what to clear from this simulated browser.</p></div></div><div className="chrome-clear-range"><label htmlFor="clear-range">Time range</label><select id="clear-range"><option>Last hour</option><option>Last 24 hours</option><option>Last 7 days</option><option>Last 4 weeks</option><option>All time</option></select></div><div className="chrome-utility-settings chrome-clear-options"><label><span><b>Browsing history</b><small>Clear pages visited in this simulation</small></span><input type="checkbox" defaultChecked/></label><label><span><b>Cookies and site data</b><small>Simulated site preferences and sessions</small></span><input type="checkbox" defaultChecked/></label><label><span><b>Cached images and files</b><small>Temporary simulated browser data</small></span><input type="checkbox" defaultChecked/></label></div><button className="chrome-utility-primary" onClick={onClearData}>Delete data</button></>}
    {page === 'default' && <><div className="chrome-utility-empty"><Globe size={42}/><b>{defaultBrowser ? 'Chrome is your default browser' : 'Make Chrome your default browser'}</b><p>{defaultBrowser ? 'This simulation is set as the default browser experience.' : 'Set this simulated Chrome experience as the default for this project.'}</p><button className="chrome-utility-primary" onClick={onSetDefaultBrowser}>{defaultBrowser ? 'Default browser set' : 'Set as default'}</button></div><div className="chrome-utility-info"><b>About this setting</b><span>This changes the simulation state only. It does not change your device's operating system settings.</span></div></>}
    {page === 'gemini' && <><div className="chrome-gemini-heading"><span><Sparkles size={24}/></span><h3>Hello, how can I help?</h3><p>Ask Gemini about something you're curious about.</p></div><form className="chrome-gemini-compose" onSubmit={event => { event.preventDefault(); if (query.trim()) setGeminiAnswer('This is a simulated Gemini response to: ' + query.trim() + '. You can customise this screen as part of your browser scene.'); }}><textarea aria-label="Ask Gemini" placeholder="Enter a prompt here" value={query} onChange={event => setQuery(event.target.value)}/><button type="submit" aria-label="Send prompt" disabled={!query.trim()}><ArrowRight size={18}/></button></form>{geminiAnswer && <div className="chrome-gemini-answer"><Sparkles size={16}/><p>{geminiAnswer}</p></div>}<div className="chrome-gemini-suggestions"><button onClick={() => setQuery('Help me plan my day')}>Help me plan my day</button><button onClick={() => setQuery('Explain a complex topic simply')}>Explain a complex topic</button></div></>}
  </section>;
}

export default function BrowserStudio({ initialProjectId = '' }: { initialProjectId?: string }) {
  const [projects, setProjects] = useState<BrowserProject[]>([]);
  const [projectId, setProjectId] = useState(() => new URLSearchParams(window.location.search).get('project') || initialProjectId);
  const [activeSceneId, setActiveSceneId] = useState(() => new URLSearchParams(window.location.search).get('scene') || '');
  const [pageHistory, setPageHistory] = useState<{ tabId: string; sceneIds: string[]; index: number }>({ tabId: '', sceneIds: [], index: -1 });
  const [pageReloadKey, setPageReloadKey] = useState(0);
  const [addressDraft, setAddressDraft] = useState<string | null>(null);
  // Kept for existing navigation/reset handlers; the omnibox itself stays visible.
  const [, setAddressEditing] = useState(false);
  const [websiteLoading, setWebsiteLoading] = useState(false);
  const [draggedSceneId, setDraggedSceneId] = useState<string | null>(null);
  const [mobilePanelOpen, setMobilePanelOpen] = useState(false);
  useEffect(() => {
    if (!mobilePanelOpen) return;
    const closeOnEscape = (event: KeyboardEvent) => { if (event.key === 'Escape') setMobilePanelOpen(false); };
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [mobilePanelOpen]);
  const [tab, setTab] = useState<EditorTab>(() => {
    const value = new URLSearchParams(window.location.search).get('panel');
    return value === 'content' || value === 'browser' || value === 'actions' ? value : 'scenes';
  });
  const [menuOpen, setMenuOpen] = useState(false);
  const [tabSwitcherOpen, setTabSwitcherOpen] = useState(false);
  const [tabOverviewQuery, setTabOverviewQuery] = useState('');
  const [tabOverviewLayout, setTabOverviewLayout] = useState<'grid' | 'list'>('grid');
  const [chromePage, setChromePage] = useState<ChromeUtilityPageName | null>(null);
  const [chromeBookmarks, setChromeBookmarks] = useState<{ title: string; url: string }[]>([]);
  const [defaultBrowser, setDefaultBrowser] = useState(false);
  const [historyCleared, setHistoryCleared] = useState(false);
  const [searchDraft, setSearchDraft] = useState('');
  const [resultsQueryDraft, setResultsQueryDraft] = useState<string | null>(null);
  const [chromeSearchOpen, setChromeSearchOpen] = useState(false);
  useEffect(() => { setResultsQueryDraft(null); }, [activeSceneId]);
  const [openPaaKeys, setOpenPaaKeys] = useState<Set<string>>(() => new Set());
  const searchInputRef = useRef<HTMLInputElement>(null);
  const [playing, setPlaying] = useState(false);
  const [sceneProgress, setSceneProgress] = useState(() => {
    const value = Number(new URLSearchParams(window.location.search).get('progress') ?? 0);
    return Number.isFinite(value) ? Math.max(0, Math.min(100, value)) : 0;
  });
  const renderMode = new URLSearchParams(window.location.search).get('render') === '1';
  const [showSaved, setShowSaved] = useState(false);
  const [toast, setToast] = useState('');
  const [advertAssetPreview, setAdvertAssetPreview] = useState<ExportAdvertAsset | null>(null);
  const [advertUploadBusy, setAdvertUploadBusy] = useState(false);
  const advertAssetUrlRef = useRef<string | null>(null);
  const migratingAdvertAssetIdsRef = useRef(new Set<string>());
  const [exportBusy, setExportBusy] = useState(false);
  const [isVideoExporting, setIsVideoExporting] = useState(false);
  const [videoExportProgress, setVideoExportProgress] = useState(0);
  const [videoExportStatus, setVideoExportStatus] = useState('');
  const cancelVideoExportRef = useRef(false);
  const [firebaseSession, setFirebaseSession] = useState<FirebaseSession | null>(() => (renderMode ? null : getCachedFirebaseSession()));
  const [cloudReady, setCloudReady] = useState(false);
  const [syncState, setSyncState] = useState<'local' | 'syncing' | 'saved' | 'error'>(() => (!renderMode && getCachedFirebaseSession() ? 'syncing' : 'local'));
  const [cloudSyncBlocked, setCloudSyncBlocked] = useState(false);
  const [assetUrls, setAssetUrls] = useState<Record<string, string>>({});
  const [visibleImageCount, setVisibleImageCount] = useState(8);
  const [visibleOrganicResultCount, setVisibleOrganicResultCount] = useState(8);
  const [visibleRelatedImageCount, setVisibleRelatedImageCount] = useState(8);
  const imageGridSentinelRef = useRef<HTMLDivElement>(null);
  const organicResultsSentinelRef = useRef<HTMLDivElement>(null);
  const relatedImagesSentinelRef = useRef<HTMLDivElement>(null);
  const previewScrollContainerRef = useRef<HTMLDivElement>(null);
  const previewDragRef = useRef<{ pointerId: number; startY: number; startScrollTop: number; scroller: HTMLElement; dragging: boolean } | null>(null);
  const playbackElapsedRef = useRef(0);
  const videoRecorderRef = useRef<MediaRecorder | null>(null);
  const actionRuntimeRef = useRef<BrowserActionRuntimeState>(createBrowserActionRuntimeState(''));
  const lastRenderSceneIdRef = useRef<string | null>(null);
  const renderAdvertMediaRef = useRef<ExportAdvertMedia>(null);
  const renderAdvertObjectUrlRef = useRef<string | null>(null);
  useEffect(() => () => {
    if (advertAssetUrlRef.current) URL.revokeObjectURL(advertAssetUrlRef.current);
  }, []);
  const websiteLoadingTimerRef = useRef<number | null>(null);
  const pageScrollPositionsRef = useRef<Record<string, number>>({});
  const pendingPageScrollRestoreRef = useRef<{ tabId: string; sceneId: string; scrollTop: number } | null>(null);
  const pendingImageSearchRestoreRef = useRef<{ sceneId: string; scrollTop: number; visibleCount: number } | null>(null);
  const preserveImageSearchPositionRef = useRef(false);

  useEffect(() => () => {
    if (websiteLoadingTimerRef.current !== null) {
      window.clearTimeout(websiteLoadingTimerRef.current);
      websiteLoadingTimerRef.current = null;
    }
  }, []);

  const dirtyProjectIdsRef = useRef(new Set<string>());
  const saveEpochRef = useRef(0);

  useEffect(() => {
    let cancelled = false;
    const initialise = async () => {
      // Deterministic hydration order: Auth -> Local -> Cloud -> Reconcile -> Starter only if empty.
      const saved = parseBrowserProjects(safeGetLocalStorage(BROWSER_PROJECTS_KEY));
      if (saved.skipped) setToast('Some invalid browser projects were skipped.');
      let session: FirebaseSession | null = null;
      let cloudProjects: BrowserProject[] = [];
      try {
        session = renderMode ? null : await restoreFirebaseSession();
        if (cancelled) return;
        if (session) {
          const validatedSession = session;
          setFirebaseSession(current =>
            current &&
            current.uid === validatedSession.uid &&
            current.idToken === validatedSession.idToken &&
            current.expiresAt === validatedSession.expiresAt
              ? current
              : validatedSession
          );
          setSyncState('syncing');
          cloudProjects = await listCloudBrowserProjects(validatedSession);
          if (cancelled) return;
        } else {
          setFirebaseSession(null);
          setSyncState('local');
        }
      } catch (error) {
        if (!cancelled) {
          setSyncState('error');
          setToast(error instanceof Error ? error.message : 'Cloud browser projects could not be loaded. Local projects remain available.');
        }
      }
      if (cancelled) return;

      const reconciliation = reconcileProjectLibrary({
        localProjects: saved.projects,
        cloudProjects,
        isAuthenticated: Boolean(session),
        createStarter: () => createDefaultBrowserProject(uid(), new Date(), 'starter'),
        isUntouchedStarter: isUntouchedDefaultBrowserProject,
      });

      let merged = reconciliation.projects;
      if (session && reconciliation.dirtyToUpload.length) {
        try {
          for (const item of reconciliation.dirtyToUpload) {
            if (cancelled) return;
            await saveCloudBrowserProject(session, item);
          }
          if (!cancelled) setSyncState('saved');
        } catch (error) {
          if (!cancelled) {
            setSyncState('error');
            setToast(error instanceof Error ? error.message : 'Cloud browser projects could not be uploaded. Local projects remain available.');
          }
        }
      } else if (session) {
        setSyncState('saved');
      }
      if (cancelled) return;

      merged = merged.map(item => {
        if (item.config.tabs.length && item.config.activeTabId) return item;
        const firstScene = item.scenes[0];
        const firstTab = { id: uid(), sceneId: firstScene.id, title: firstScene.title || 'New Tab', incognito: firstScene.type === 'incognito' };
        const tabs = item.config.tabs.length ? item.config.tabs : [firstTab];
        return { ...item, config: { ...item.config, tabs, tabGroups: item.config.tabGroups, activeTabId: item.config.activeTabId || tabs[0].id } };
      });
      setProjects(merged);
      const params = new URLSearchParams(window.location.search);
      const requestedProjectId = params.get('project') || initialProjectId;
      const selected = merged.find(item => item.id === requestedProjectId) ?? merged[0];
      const requestedSceneId = params.get('scene') || selected.config.tabs.find(item => item.id === selected.config.activeTabId)?.sceneId;
      setProjectId(selected.id);
      setActiveSceneId(selected.scenes.some(item => item.id === requestedSceneId) ? requestedSceneId! : selected.scenes[0].id);
      setCloudReady(true);
    };
    void initialise();
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (!renderMode) return;
    window.__CONVERSATION_STUDIO_SET_RENDER_FRAME__ = (sceneId: string, progress: number) => {
      const normalizedProgress = Math.max(0, Math.min(100, progress));
      const selectedProject = projects.find(item => item.id === projectId);
      const selectedScene = selectedProject?.scenes.find(item => item.id === sceneId);
      setPlaying(false);
      setActiveSceneId(sceneId);
      setSceneProgress(normalizedProgress);

      // Preserve overlays and input state during a scene's action timeline.
      // They are reset only at scene boundaries, so a scheduled tap remains
      // visible in every subsequent frame instead of being immediately closed.
      if (lastRenderSceneIdRef.current !== sceneId) {
        lastRenderSceneIdRef.current = sceneId;
        actionRuntimeRef.current = createBrowserActionRuntimeState(sceneId);
        setChromeSearchOpen(false);
        setChromePage(null);
        setMenuOpen(false);
        setTabSwitcherOpen(false);
        setAddressDraft(null);
        setOpenPaaKeys(new Set());
      }

      // The export renderer supplies deterministic scene progress rather than
      // starting the interactive Preview timer. Keep every result module in the
      // render tree and map progress to the same eased scroll used by Preview.
      setVisibleImageCount(100);
      setVisibleOrganicResultCount(50);
      setVisibleRelatedImageCount(100);
      if (!selectedScene) return;

      const behavior = getSceneScrollBehavior(selectedScene);
      const scrollDuration = Math.max(1, Math.min(behavior.durationMs, selectedScene.durationMs));
      const elapsed = normalizedProgress / 100 * scrollDuration;
      window.requestAnimationFrame(() => window.requestAnimationFrame(() => {
        const viewport = previewScrollContainerRef.current;
        if (!viewport) return;
        const scrollContainer = selectedScene.type === 'image-search'
          ? viewport.querySelector<HTMLElement>('.chrome-image-search') ?? viewport
          : viewport;
        if (behavior.enabled && supportsTimedScrolling(selectedScene.type)) {
          scrollContainer.scrollTop = getTimedScrollTop(
            scrollContainer.scrollHeight,
            scrollContainer.clientHeight,
            elapsed,
            scrollDuration,
          );
        } else {
          scrollContainer.scrollTop = 0;
        }
      }));
    };
    window.__CONVERSATION_STUDIO_APPLY_RENDER_ACTION__ = async (sceneId, action, elapsedMs) => {
      if (actionRuntimeRef.current.sceneId !== sceneId) {
        actionRuntimeRef.current = createBrowserActionRuntimeState(sceneId);
      }
      applyBrowserActionToDocument(action, elapsedMs, actionRuntimeRef.current, true);
    };
    return () => {
      delete window.__CONVERSATION_STUDIO_SET_RENDER_FRAME__;
      delete window.__CONVERSATION_STUDIO_APPLY_RENDER_ACTION__;
    };
  }, [renderMode, projects, projectId]);

  // Re-entering Google Search Studio from the workspace navigation should
  // return to the scene list, even when the currently loaded project was last
  // left on another editor panel.
  useEffect(() => {
    if (!initialProjectId) {
      setTab('scenes');
      setChromePage(null);
      setMenuOpen(false);
      setTabSwitcherOpen(false);
      setChromeSearchOpen(false);
    }
  }, [initialProjectId]);

  useEffect(() => {
    if (!projects.length || !cloudReady) return;
    if (!safeSetLocalStorage(BROWSER_PROJECTS_KEY, JSON.stringify(projects))) {
      setToast('Browser storage is unavailable or full. Export a backup before continuing.');
    }
  }, [projects, cloudReady]);

  const localAdvertAssetSignature = projects.flatMap(item => {
    const asset = item.exportSettings?.advertAsset;
    if (!asset) return [];
    const localAssetId = asset.storage.type === 'local' ? asset.storage.assetId : asset.storage.localAssetId;
    return localAssetId ? [item.id + ':' + localAssetId] : [];
  }).sort().join('|');

  useEffect(() => {
    if (!cloudReady) return;
    if (previousLocalAdvertAssetSignatureRef.current === localAdvertAssetSignature) return;
    previousLocalAdvertAssetSignatureRef.current = localAdvertAssetSignature;
    const timer = window.setTimeout(() => {
      void import('../lib/exportAssetService')
        .then(({ pruneUnusedWorkspaceExportAssets }) => pruneUnusedWorkspaceExportAssets())
        .catch(() => {
          // Cleanup is best-effort; a failure must never affect browser project persistence.
        });
    }, 400);
    return () => window.clearTimeout(timer);
  }, [cloudReady, localAdvertAssetSignature]);

  useEffect(() => {
    if (!cloudReady || !projectId) return;
    const url = new URL(window.location.href);
    url.pathname = '/';
    url.searchParams.set('view', 'browser-editor');
    url.searchParams.set('project', projectId);
    if (activeSceneId) url.searchParams.set('scene', activeSceneId);
    else url.searchParams.delete('scene');
    url.searchParams.set('panel', tab);
    if (chromePage) url.searchParams.set('browserPage', chromePage);
    else url.searchParams.delete('browserPage');
    window.history.replaceState({ workspace: true }, '', url);
  }, [cloudReady, projectId, activeSceneId, tab, chromePage]);

  useEffect(() => {
    const restoreBrowserLocation = () => {
      const params = new URLSearchParams(window.location.search);
      const nextProjectId = params.get('project') || '';
      const nextSceneId = params.get('scene') || '';
      const nextPanel = params.get('panel');
      const nextPage = params.get('browserPage') as ChromeUtilityPageName | null;
      if (nextProjectId && projects.some(item => item.id === nextProjectId)) setProjectId(nextProjectId);
      const targetProject = projects.find(item => item.id === nextProjectId);
      if (targetProject && targetProject.scenes.some(item => item.id === nextSceneId)) setActiveSceneId(nextSceneId);
      if (nextPanel === 'scenes' || nextPanel === 'content' || nextPanel === 'browser' || nextPanel === 'actions') setTab(nextPanel);
      setChromePage(nextPage && ['history','downloads','bookmarks','settings','customise','help','clear','default','gemini'].includes(nextPage) ? nextPage : null);
    };
    window.addEventListener('popstate', restoreBrowserLocation);
    return () => window.removeEventListener('popstate', restoreBrowserLocation);
  }, [projects]);

  useEffect(() => {
    if (!cloudReady || typeof window === 'undefined') return;
    const onStorage = (event: StorageEvent) => {
      if (!event.url || !event.url.startsWith(window.location.origin)) return;
      if (event.key !== BROWSER_PROJECTS_KEY || !event.newValue) return;
      const parsed = parseBrowserProjects(event.newValue);
      if (!parsed.projects.length) return;
      setProjects(current => {
        const byId = new Map<string, BrowserProject>(current.map(item => [item.id, item]));
        for (const remote of parsed.projects) {
          const existing = byId.get(remote.id);
          if (!existing || Date.parse(remote.updatedAt) > Date.parse(existing.updatedAt)) {
            byId.set(remote.id, remote);
          }
        }
        return [...byId.values()].sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt));
      });
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [cloudReady]);

  useEffect(() => {
    if (!firebaseSession || !cloudReady || cloudSyncBlocked || !projects.length) return;
    const dirtyProjects = projects.filter(item => dirtyProjectIdsRef.current.has(item.id));
    if (!dirtyProjects.length) return;
    const epoch = ++saveEpochRef.current;
    const timer = window.setTimeout(() => {
      if (epoch !== saveEpochRef.current) return;
      setSyncState('syncing');
      let registryWarning: string | undefined;
      Promise.all(dirtyProjects.map(async dirtyProject => {
        await saveCloudBrowserProject(firebaseSession, dirtyProject);
        const objectKeys = collectPrivateAssetKeys(dirtyProject, 'users/' + firebaseSession.uid + '/');
        const reconcile = await reconcileR2ProjectAssets(dirtyProject.id, objectKeys, firebaseSession);
        if (reconcile.registryStatus === 'degraded' && reconcile.registryWarning) {
          registryWarning = reconcile.registryWarning;
        }
        if (epoch === saveEpochRef.current) {
          dirtyProjectIdsRef.current.delete(dirtyProject.id);
        }
      }))
        .then(() => {
          if (epoch === saveEpochRef.current) {
            setSyncState('saved');
            if (registryWarning) setToast(registryWarning);
          }
        })
        .catch(error => {
          if (epoch !== saveEpochRef.current) return;
          setSyncState('error');
          setToast(error instanceof Error ? error.message : 'Cloud save failed. Your local copy is still available.');
        });
    }, 900);
    return () => window.clearTimeout(timer);
  }, [projects, firebaseSession, cloudReady, cloudSyncBlocked]);

  const previousLocalAdvertAssetSignatureRef = useRef('[]');
  const project = projects.find(item => item.id === projectId);
  const exportSettings = project?.exportSettings ?? DEFAULT_BROWSER_EXPORT_PROJECT_SETTINGS;
  const scene = project?.scenes.find(item => item.id === activeSceneId) ?? project?.scenes[0];
  useEffect(() => {
    if (scene?.content.type === 'tab-overview') setTabOverviewLayout(scene.content.layout);
  }, [scene?.id]);

  useEffect(() => {
    const activeTabId = project?.config.activeTabId;
    if (!activeTabId || !scene) return;
    setPageHistory(current => current.tabId === activeTabId && current.sceneIds.length
      ? current
      : { tabId: activeTabId, sceneIds: [scene.id], index: 0 });
  }, [project?.id, project?.config.activeTabId, scene?.id]);
  const scrollBehavior = scene ? getSceneScrollBehavior(scene) : null;
  useEffect(() => {
    let cancelled = false;
    const reference = project?.exportSettings?.advertAsset;
    setAdvertAssetPreview(null);
    if (advertAssetUrlRef.current) {
      URL.revokeObjectURL(advertAssetUrlRef.current);
      advertAssetUrlRef.current = null;
    }
    if (!reference || !cloudReady) return;
    void resolveExportAdvertFile(reference, firebaseSession)
      .then(resolved => {
        if (cancelled || !resolved) {
          if (resolved?.objectUrl) URL.revokeObjectURL(resolved.url);
          return;
        }
        advertAssetUrlRef.current = resolved.objectUrl ? resolved.url : null;
        setAdvertAssetPreview(resolved);
      })
      .catch(error => {
        if (!cancelled) setToast(error instanceof Error ? error.message : 'The saved advert could not be restored.');
      });
    return () => { cancelled = true; };
  }, [projectId, project?.exportSettings?.advertAsset?.id, project?.exportSettings?.advertAsset?.storage.type, firebaseSession, cloudReady]);

  useEffect(() => {
    if (!firebaseSession || !cloudReady || !projects.length) return;
    let cancelled = false;
    const migrate = async () => {
      for (const item of projects) {
        const reference = item.exportSettings?.advertAsset;
        if (!reference || reference.storage.type !== 'local' || migratingAdvertAssetIdsRef.current.has(reference.id)) continue;
        migratingAdvertAssetIdsRef.current.add(reference.id);
        try {
          const migrated = await migrateLocalExportAdvertToCloud(reference, firebaseSession);
          if (cancelled) return;
          setProjects(current => current.map(candidate => candidate.id === item.id
            && candidate.exportSettings.advertAsset?.id === reference.id
            ? { ...candidate, exportSettings: mergeExportProjectSettings(candidate.exportSettings, { advertAsset: migrated }), updatedAt: new Date().toISOString() }
            : candidate));
          setToast('A local advert was migrated to your private cloud media library.');
        } catch (error) {
          if (!cancelled) setToast(error instanceof Error ? error.message : 'A local advert could not be migrated to cloud storage.');
        } finally {
          migratingAdvertAssetIdsRef.current.delete(reference.id);
        }
      }
    };
    void migrate();
    return () => { cancelled = true; };
  }, [projects, firebaseSession, cloudReady]);
  const resolveImageSource = (value?: string) => value?.startsWith('users/') ? assetUrls[value] ?? '' : value ?? '';
  const uploadBrowserImage = async (file: File): Promise<string> => {
    if (!file.type.startsWith('image/')) throw new Error('Choose an image file.');
    if (firebaseSession) {
      const objectKey = await uploadImageToR2(file, firebaseSession);
      const previewUrl = await getR2DownloadUrl(objectKey, firebaseSession).catch(() => URL.createObjectURL(file));
      setAssetUrls(current => ({ ...current, [objectKey]: previewUrl }));
      return objectKey;
    }
    if (file.size > 3 * 1024 * 1024) throw new Error('For local projects, choose an image under 3 MB or sign in for private uploads.');
    return new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => typeof reader.result === 'string' ? resolve(reader.result) : reject(new Error('Could not read this image.'));
      reader.onerror = () => reject(new Error('Could not read this image.'));
      reader.readAsDataURL(file);
    });
  };
  const failedBrowserAssetKeysRef = useRef(new Set<string>());
  const browserAssetUrlsRef = useRef(assetUrls);
  browserAssetUrlsRef.current = assetUrls;
  const inFlightBrowserAssetsRef = useRef(new Map<string, AbortController>());
  useEffect(() => {
    failedBrowserAssetKeysRef.current.clear();
    inFlightBrowserAssetsRef.current.forEach(controller => controller.abort());
    inFlightBrowserAssetsRef.current.clear();
    return () => {
      inFlightBrowserAssetsRef.current.forEach(controller => controller.abort());
      inFlightBrowserAssetsRef.current.clear();
    };
  }, [firebaseSession?.uid]);
  useEffect(() => {
    if (!firebaseSession || !cloudReady || !projects.length) return;
    const ownerPrefix = 'users/' + firebaseSession.uid + '/';
    const orderedProjects = project
      ? [project, ...projects.filter(item => item.id !== project.id)]
      : projects;
    const uniqueKeys: string[] = [];
    const seen = new Set<string>();
    orderedProjects.forEach(item => {
      collectPrivateAssetKeys(item, ownerPrefix).forEach(key => {
        if (!seen.has(key)) {
          seen.add(key);
          uniqueKeys.push(key);
        }
      });
    });
    const missing = uniqueKeys.filter(
      key =>
        !browserAssetUrlsRef.current[key] &&
        !failedBrowserAssetKeysRef.current.has(key) &&
        !inFlightBrowserAssetsRef.current.has(key),
    );
    if (!missing.length) return;
    const batchController = new AbortController();
    missing.forEach(key => inFlightBrowserAssetsRef.current.set(key, batchController));
    void resolveMediaProgressively(
      missing,
      (key, signal) => getR2DownloadUrl(key, firebaseSession, { signal }),
      {
        signal: batchController.signal,
        missingReason: 'Could not load an uploaded image.',
        onResolved: (key, url) => {
          inFlightBrowserAssetsRef.current.delete(key);
          setAssetUrls(current => (current[key] === url ? current : { ...current, [key]: url }));
        },
        onFailed: (key, reason) => {
          inFlightBrowserAssetsRef.current.delete(key);
          failedBrowserAssetKeysRef.current.add(key);
          setToast(reason);
        },
      },
    ).catch(error => {
      if (!isAbortError(error)) {
        missing.forEach(key => inFlightBrowserAssetsRef.current.delete(key));
      }
    }).finally(() => {
      missing.forEach(key => {
        if (inFlightBrowserAssetsRef.current.get(key) === batchController) {
          inFlightBrowserAssetsRef.current.delete(key);
        }
      });
    });
  }, [projects, project, firebaseSession, cloudReady]);

  useEffect(() => {
    setVisibleOrganicResultCount(8);
    setVisibleRelatedImageCount(8);
    setOpenPaaKeys(new Set());
    playbackElapsedRef.current = 0;

    const pendingRestore = pendingImageSearchRestoreRef.current;
    if (scene?.id && pendingRestore?.sceneId === scene.id) {
      setVisibleImageCount(pendingRestore.visibleCount);
      const frame = window.requestAnimationFrame(() => {
        const imageScroller = previewScrollContainerRef.current?.querySelector<HTMLElement>('.chrome-image-search');
        if (imageScroller) imageScroller.scrollTop = pendingRestore.scrollTop;
        pendingImageSearchRestoreRef.current = null;
      });
      return () => window.cancelAnimationFrame(frame);
    }

    const pendingPageRestore = pendingPageScrollRestoreRef.current;
    if (
      scene?.content.type === 'website' &&
      pendingPageRestore?.sceneId === scene.id &&
      pendingPageRestore.tabId === project?.config.activeTabId
    ) {
      const frame = window.requestAnimationFrame(() => {
        const websiteScroller = previewScrollContainerRef.current;
        if (websiteScroller) websiteScroller.scrollTop = pendingPageRestore.scrollTop;
        pendingPageScrollRestoreRef.current = null;
      });
      return () => window.cancelAnimationFrame(frame);
    }

    if (pendingPageRestore && pendingPageRestore.sceneId !== scene?.id) {
      pendingPageScrollRestoreRef.current = null;
    }

    if (preserveImageSearchPositionRef.current) {
      preserveImageSearchPositionRef.current = false;
      return;
    }

    setVisibleImageCount(8);
    if (previewScrollContainerRef.current) {
      previewScrollContainerRef.current.scrollTop = 0;
      const imageScroller = previewScrollContainerRef.current.querySelector<HTMLElement>('.chrome-image-search');
      if (imageScroller) imageScroller.scrollTop = 0;
    }
  }, [scene?.id, project?.config.activeTabId]);

  useEffect(() => {
    if (scene?.content.type !== 'image-search' || scrollBehavior?.onEnd !== 'load-more' || visibleImageCount >= scene.content.images.length) return;
    const sentinel = imageGridSentinelRef.current;
    if (!sentinel || typeof IntersectionObserver === 'undefined') return;
    const imagePageScroller = sentinel.closest('.chrome-image-search');
    const totalImages = scene.content.images.length;
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) {
        setVisibleImageCount(current => Math.min(current + 8, totalImages));
      }
    }, { root: imagePageScroller, rootMargin: '320px 0px' });
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [scene?.id, scene?.content.type === 'image-search' ? scene.content.images.length : 0, visibleImageCount, scrollBehavior?.onEnd]);

  useEffect(() => {
    if (scene?.content.type !== 'image-preview' || visibleRelatedImageCount >= scene.content.relatedImages.length) return;
    const sentinel = relatedImagesSentinelRef.current;
    const pageScroller = sentinel?.closest('.chrome-image-preview');
    if (!sentinel || !pageScroller || typeof IntersectionObserver === 'undefined') return;
    const totalImages = scene.content.relatedImages.length;
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) {
        setVisibleRelatedImageCount(current => Math.min(current + 8, totalImages));
      }
    }, { root: pageScroller, rootMargin: '320px 0px' });
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [scene?.id, scene?.content.type === 'image-preview' ? scene.content.relatedImages.length : 0, visibleRelatedImageCount]);

  useEffect(() => {
    if (scene?.content.type !== 'search-results' || scrollBehavior?.onEnd !== 'load-more' || visibleOrganicResultCount >= scene.content.results.length) return;
    const sentinel = organicResultsSentinelRef.current;
    const scroller = previewScrollContainerRef.current;
    if (!sentinel || !scroller || typeof IntersectionObserver === 'undefined') return;
    const totalResults = scene.content.results.length;
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) {
        setVisibleOrganicResultCount(current => Math.min(current + 8, totalResults));
      }
    }, { root: scroller, rootMargin: '260px 0px' });
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [scene?.id, scene?.content.type === 'search-results' ? scene.content.results.length : 0, visibleOrganicResultCount, scrollBehavior?.onEnd]);

  useEffect(() => {
    if (!playing || !scene) return;

    if (actionRuntimeRef.current.sceneId !== scene.id) {
      actionRuntimeRef.current = createBrowserActionRuntimeState(scene.id);
    }
    const duration = Math.max(1, scene.durationMs);
    const shouldScroll = Boolean(scrollBehavior?.enabled && supportsTimedScrolling(scene.type));
    const scrollDuration = shouldScroll
      ? Math.max(1, Math.min(scrollBehavior!.durationMs, duration))
      : duration;
    const screen = previewScrollContainerRef.current;
    const scrollContainer = !shouldScroll
      ? null
      : scene.type === 'image-search'
        ? screen?.querySelector<HTMLElement>('.chrome-image-search') ?? null
        : screen;
    let animationFrame = 0;
    let previousTimestamp: number | null = null;
    let lastProgressUpdate = 0;
    let completed = false;

    const advancePlayback = (timestamp: number) => {
      if (previousTimestamp === null) previousTimestamp = timestamp;
      const delta = Math.max(0, timestamp - previousTimestamp);
      previousTimestamp = timestamp;

      const elapsed = Math.min(duration, playbackElapsedRef.current + delta);
      playbackElapsedRef.current = elapsed;

      const navigation = getNavigationActionAtTime(scene.actions, elapsed);
      const actionDeadline = navigation?.atMs ?? elapsed;
      for (const action of [...scene.actions].sort((a, b) => a.atMs - b.atMs)) {
        if (action.type === 'navigate' || action.atMs > actionDeadline) continue;
        applyBrowserActionToDocument(action, actionDeadline, actionRuntimeRef.current, false);
      }
      if (navigation) {
        const destination = project?.scenes.find(item => item.id === navigation.destinationSceneId);
        if (destination) {
          playbackElapsedRef.current = 0;
          setSceneProgress(0);
          setActiveSceneId(destination.id);
          setProjects(current => current.map(item => item.id !== projectId ? item : ({
            ...item,
            updatedAt: new Date().toISOString(),
            config: {
              ...item.config,
              tabs: item.config.tabs.map(tabItem => tabItem.id === item.config.activeTabId
                ? { ...tabItem, sceneId: destination.id, title: destination.title }
                : tabItem),
            },
          })));
        }
        return;
      }

      if (scrollContainer) {
        // Always apply the clamped position. If a tab is backgrounded or a
        // frame is delayed past scrollDuration, the next frame must still
        // finish at the bottom instead of leaving the page partially scrolled.
        scrollContainer.scrollTop = getTimedScrollTop(
          scrollContainer.scrollHeight,
          scrollContainer.clientHeight,
          elapsed,
          scrollDuration,
        );
      }

      if (elapsed - lastProgressUpdate >= 33 || elapsed >= duration) {
        setSceneProgress((elapsed / duration) * 100);
        lastProgressUpdate = elapsed;
      }

      if (elapsed < duration) {
        animationFrame = window.requestAnimationFrame(advancePlayback);
        return;
      }

      if (completed) return;
      completed = true;
      const sceneIndex = (project?.scenes ?? []).findIndex(item => item.id === scene.id);
      const nextScene = project?.scenes[sceneIndex + 1];

      if (nextScene) {
        playbackElapsedRef.current = 0;
        setSceneProgress(0);
        setActiveSceneId(nextScene.id);
      } else {
        setSceneProgress(100);
        setPlaying(false);
      }
    };

    animationFrame = window.requestAnimationFrame(advancePlayback);
    return () => window.cancelAnimationFrame(animationFrame);
  }, [playing, scene?.id, scene?.type, scene?.durationMs, scrollBehavior?.enabled, scrollBehavior?.durationMs, project?.scenes]);

  const updateProject = (updater: (current: BrowserProject) => BrowserProject) => {
    if (projectId) dirtyProjectIdsRef.current.add(projectId);
    setProjects(current => current.map(item => item.id === projectId ? touchProjectRevision(updater(item)) : item));
  };
  const updateExportSettings = (patch: ExportProjectSettingsPatch) => {
    if (!projectId) return;
    updateProject(current => ({
      ...current,
      exportSettings: mergeExportProjectSettings(current.exportSettings, patch),
      updatedAt: new Date().toISOString(),
    }));
  };
  const handleAdvertAssetChange = async (file: File | null) => {
    if (exportBusy || isVideoExporting || advertUploadBusy) return;
    if (!file) {
      updateExportSettings({ advertAsset: null });
      if (advertAssetUrlRef.current) URL.revokeObjectURL(advertAssetUrlRef.current);
      advertAssetUrlRef.current = null;
      setAdvertAssetPreview(null);
      setToast('Advert removed from this project.');
      return;
    }

    setAdvertUploadBusy(true);
    try {
      const stored = await storeExportAdvertFile(file, firebaseSession);
      updateExportSettings({ advertAsset: stored.reference });
      if (advertAssetUrlRef.current) URL.revokeObjectURL(advertAssetUrlRef.current);
      advertAssetUrlRef.current = stored.preview.objectUrl ? stored.preview.url : null;
      setAdvertAssetPreview(stored.preview);
      setToast(firebaseSession ? 'Advert saved to your private media library.' : 'Advert saved on this device.');
    } catch (error) {
      setToast(error instanceof Error ? error.message : 'The advert could not be saved.');
    } finally {
      setAdvertUploadBusy(false);
    }
  };

  const updateScene = (updater: (current: BrowserScene) => BrowserScene) => {
    if (!scene) return;
    updateProject(current => ({ ...current, updatedAt: new Date().toISOString(), scenes: current.scenes.map(item => item.id === scene.id ? updater(item) : item) }));
  };
  const updateTabOverview = (patch: Partial<Extract<BrowserScene['content'], { type: 'tab-overview' }>>) => {
    updateScene(current => current.content.type === 'tab-overview'
      ? { ...current, content: { ...current.content, ...patch } }
      : current);
  };
  const addTimelineAction = (type: BrowserAction['type']) => {
    if (!scene) return;
    if (type === 'navigate' && scene.actions.some(action => action.type === 'navigate')) {
      setToast('This scene already has a navigation cut. Remove it before adding another.');
      return;
    }
    const atMs = 0;
    const durationMs = Math.min(1_000, scene.durationMs);
    let nextAction: BrowserAction;
    const id = uid();
    if (type === 'tap') nextAction = { id, type, target: 'input[aria-label="Search Google or type URL"]', atMs };
    else if (type === 'type') nextAction = {
      id, type, target: '.chrome-search-entry-bar input',
      text: 'Search Google', atMs, durationMs,
    };
    else if (type === 'wait') nextAction = { id, type, atMs, durationMs: Math.max(1, durationMs) };
    else if (type === 'scroll') nextAction = { id, type, target: '.chrome-screen', offset: 600, atMs, durationMs: Math.max(1, durationMs) };
    else if (type === 'expand') nextAction = { id, type, target: 'details', atMs };
    else {
      const destination = project?.scenes.find(item => item.id !== scene.id);
      if (!destination) {
        setToast('Add another scene before creating a navigation action.');
        return;
      }
      nextAction = { id, type, destinationSceneId: destination.id, atMs };
    }
    updateScene(current => ({ ...current, actions: [...current.actions, nextAction].sort((a, b) => a.atMs - b.atMs) }));
  };
  const updateTimelineAction = (actionId: string, updater: (action: BrowserAction) => BrowserAction) => updateScene(current => ({
    ...current,
    actions: current.actions.map(action => action.id === actionId ? updater(action) : action),
  }));
  const removeTimelineAction = (actionId: string) => updateScene(current => ({
    ...current,
    actions: current.actions.filter(action => action.id !== actionId),
  }));
  const updateScrollBehavior = (patch: Partial<NonNullable<BrowserScene['scrollBehavior']>>) => updateScene(current => {
    const next = { ...getSceneScrollBehavior(current), ...patch };
    return {
      ...current,
      scrollBehavior: next,
      durationMs: next.enabled ? Math.max(current.durationMs, next.durationMs) : current.durationMs,
    };
  });
  const updateSearchSectionItem = (sectionId: string, itemIndex: number, patch: Record<string, string>) => updateScene(current => current.content.type === 'search-results'
    ? { ...current, content: { ...current.content, sections: current.content.sections.map(section => section.id === sectionId
      ? { ...section, items: section.items.map((item, index) => index === itemIndex ? { ...item, ...patch } : item) }
      : section) } }
    : current);
  const addSearchSectionItem = (sectionId: string, sectionType: string) => updateScene(current => {
    if (current.content.type !== 'search-results') return current;
    return { ...current, content: { ...current.content, sections: current.content.sections.map(section => {
      if (section.id !== sectionId || section.items.length >= 30) return section;
      const nextItem: Record<string, string> = sectionType === 'images'
        ? { title: 'New image result', image: '', source: 'Website' }
        : sectionType === 'videos'
          ? { title: 'New short video', thumbnail: '', duration: '0:30', source: 'YouTube' }
          : { title: 'New product', image: '', price: '', source: 'Store' };
      return { ...section, items: [...section.items, nextItem] };
    }) } };
  });
  const removeSearchSectionItem = (sectionId: string, itemIndex: number) => updateScene(current => current.content.type === 'search-results'
    ? { ...current, content: { ...current.content, sections: current.content.sections.map(section => section.id === sectionId
      ? { ...section, items: section.items.filter((_item, index) => index !== itemIndex) }
      : section) } }
    : current);
  const moveSearchSectionItem = (sectionId: string, itemIndex: number, direction: -1 | 1) => updateScene(current => current.content.type === 'search-results'
    ? { ...current, content: { ...current.content, sections: current.content.sections.map(section => {
      if (section.id !== sectionId) return section;
      const items = [...section.items];
      const destination = itemIndex + direction;
      if (destination < 0 || destination >= items.length) return section;
      [items[itemIndex], items[destination]] = [items[destination], items[itemIndex]];
      return { ...section, items };
    }) } }
    : current);

  const updateImageSearchProduct = (productId: string, patch: Partial<ImageSearchProduct>) => updateScene(current => current.content.type === 'image-search'
    ? { ...current, content: { ...current.content, sponsoredProducts: current.content.sponsoredProducts.map(item => item.id === productId ? { ...item, ...patch } : item) } }
    : current);
  const updateImageSearchResult = (imageId: string, patch: Partial<ImageSearchResult>) => updateScene(current => current.content.type === 'image-search'
    ? { ...current, content: { ...current.content, images: current.content.images.map(item => item.id === imageId ? { ...item, ...patch } : item) } }
    : current);
  const updateImagePreviewImage = (imageId: string, patch: Partial<ImageSearchResult>) => {
    if (scene?.content.type !== 'image-preview') return;
    const originSceneId = scene.content.originSceneId;
    updateProject(current => ({
      ...current,
      updatedAt: new Date().toISOString(),
      scenes: current.scenes.map(item => {
        if (item.id === scene.id && item.content.type === 'image-preview') {
          const content = item.content;
          return {
            ...item,
            content: {
              ...content,
              featured: content.featured.id === imageId ? { ...content.featured, ...patch } : content.featured,
              relatedImages: content.relatedImages.map(image => image.id === imageId ? { ...image, ...patch } : image),
            },
          };
        }
        if (item.id === originSceneId && item.content.type === 'image-search') {
          return {
            ...item,
            content: {
              ...item.content,
              images: item.content.images.map(image => image.id === imageId ? { ...image, ...patch } : image),
            },
          };
        }
        return item;
      }),
    }));
  };
  const moveImageSearchItem = (collection: 'images' | 'sponsoredProducts', itemId: string, direction: -1 | 1) => updateScene(current => {
    if (current.content.type !== 'image-search') return current;
    if (collection === 'images') {
      const items = [...current.content.images];
      const from = items.findIndex(item => item.id === itemId);
      const to = from + direction;
      if (from < 0 || to < 0 || to >= items.length) return current;
      [items[from], items[to]] = [items[to], items[from]];
      return { ...current, content: { ...current.content, images: items } };
    }
    const items = [...current.content.sponsoredProducts];
    const from = items.findIndex(item => item.id === itemId);
    const to = from + direction;
    if (from < 0 || to < 0 || to >= items.length) return current;
    [items[from], items[to]] = [items[to], items[from]];
    return { ...current, content: { ...current.content, sponsoredProducts: items } };
  });

  const beginWebsiteNavigation = () => {
    if (websiteLoadingTimerRef.current !== null) {
      window.clearTimeout(websiteLoadingTimerRef.current);
    }
    setWebsiteLoading(true);
    websiteLoadingTimerRef.current = window.setTimeout(() => {
      setWebsiteLoading(false);
      websiteLoadingTimerRef.current = null;
    }, 560);
  };

  const showSceneInPreview = (sceneId: string, recordHistory = true) => {
    const selected = project?.scenes.find(item => item.id === sceneId);
    if (!selected) return;
    const activeTabId = project?.config.activeTabId ?? '';
    if (recordHistory && scene?.id) {
      pageScrollPositionsRef.current[activeTabId + ':' + scene.id] = previewScrollContainerRef.current?.scrollTop ?? 0;
    }
    if (selected.content.type === 'website') beginWebsiteNavigation();
    setAddressEditing(false);
    const location = new URL(window.location.href);
    location.searchParams.set('view', 'browser-editor');
    location.searchParams.set('project', projectId);
    location.searchParams.set('scene', selected.id);
    location.searchParams.set('panel', 'content');
    window.history.pushState({ workspace: true }, '', location);
    setActiveSceneId(selected.id);
    if (recordHistory) {
      const activeTabId = project?.config.activeTabId ?? '';
      setPageHistory(current => {
        const base = current.tabId === activeTabId ? current : { tabId: activeTabId, sceneIds: [], index: -1 };
        if (base.sceneIds[base.index] === selected.id) return base;
        const sceneIds = [...base.sceneIds.slice(0, base.index + 1), selected.id];
        return { tabId: activeTabId, sceneIds, index: sceneIds.length - 1 };
      });
    }
    setChromeSearchOpen(false);
    setChromePage(null);
    setMenuOpen(false);
    setTabSwitcherOpen(false);
    setPlaying(false);
    setSceneProgress(0);
    updateProject(current => ({
      ...current,
      updatedAt: new Date().toISOString(),
      config: {
        ...current.config,
        tabs: current.config.tabs.map(item => item.id === current.config.activeTabId
          ? { ...item, sceneId: selected.id, title: selected.title }
          : item)
      }
    }));
  };
  const navigatePageHistory = (direction: -1 | 1) => {
    const activeTabId = project?.config.activeTabId ?? '';
    if (pageHistory.tabId !== activeTabId) return;
    const nextIndex = pageHistory.index + direction;
    const nextSceneId = pageHistory.sceneIds[nextIndex];
    if (!nextSceneId) return;

    if (scene?.id) {
      pageScrollPositionsRef.current[activeTabId + ':' + scene.id] = previewScrollContainerRef.current?.scrollTop ?? 0;
    }
    const destination = project?.scenes.find(item => item.id === nextSceneId);
    if (destination?.content.type === 'website') {
      pendingPageScrollRestoreRef.current = {
        tabId: activeTabId,
        sceneId: nextSceneId,
        scrollTop: pageScrollPositionsRef.current[activeTabId + ':' + nextSceneId] ?? 0,
      };
    } else {
      pendingPageScrollRestoreRef.current = null;
    }

    setPageHistory(current => ({ ...current, index: nextIndex }));
    showSceneInPreview(nextSceneId, false);
    setMenuOpen(false);
    setChromePage(null);
  };
  const reloadWebsitePage = () => {
    if (scene?.content.type === 'website') beginWebsiteNavigation();
    setAddressEditing(false);
    if (previewScrollContainerRef.current) previewScrollContainerRef.current.scrollTop = 0;
    previewScrollContainerRef.current?.querySelectorAll<HTMLElement>('.chrome-image-search,.chrome-image-preview').forEach(element => { element.scrollTop = 0; });
    setPageReloadKey(value => value + 1);
    setMenuOpen(false);
    setToast('Current simulated page reloaded.');
  };
  const selectScene = (sceneId: string) => {
    showSceneInPreview(sceneId);
    setTab('content');
  };
  const addShortcut = () => {
    updateScene(current => current.content.type === 'new-tab' && current.content.shortcuts.length < 20
      ? { ...current, content: { ...current.content, shortcuts: [...current.content.shortcuts, { id: uid(), title: 'New shortcut', url: 'https://example.com' }] } }
      : current);
  };
  const moveShortcut = (shortcutId: string, direction: -1 | 1) => {
    updateScene(current => {
      if (current.content.type !== 'new-tab') return current;
      const shortcuts = [...current.content.shortcuts];
      const from = shortcuts.findIndex(item => item.id === shortcutId);
      const to = from + direction;
      if (from < 0 || to < 0 || to >= shortcuts.length) return current;
      [shortcuts[from], shortcuts[to]] = [shortcuts[to], shortcuts[from]];
      return { ...current, content: { ...current.content, shortcuts } };
    });
  };
  const removeShortcut = (shortcutId: string) => {
    updateScene(current => current.content.type === 'new-tab'
      ? { ...current, content: { ...current.content, shortcuts: current.content.shortcuts.filter(item => item.id !== shortcutId) } }
      : current);
  };
  const addDiscoverCard = () => {
    updateScene(current => current.content.type === 'new-tab' && current.content.discover.length < 30
      ? { ...current, content: { ...current.content, discover: [...current.content.discover, { id: uid(), publisher: 'Publisher', title: 'A new Discover story', description: 'Add a short description for this story.', publishedAt: 'Just now' }] } }
      : current);
  };
  const removeDiscoverCard = (cardId: string) => {
    updateScene(current => current.content.type === 'new-tab'
      ? { ...current, content: { ...current.content, discover: current.content.discover.filter(item => item.id !== cardId) } }
      : current);
  };
  const navigateWebsite = (rawUrl: string, title: string) => {
    if (!scene || scene.content.type !== 'website' || !rawUrl.trim()) return;
    let destination: URL;
    try {
      const needsProtocol = !rawUrl.startsWith('https://') && !rawUrl.startsWith('http://') && !rawUrl.startsWith('/') && !rawUrl.startsWith('#');
      destination = new URL(needsProtocol ? 'https://' + rawUrl : rawUrl, scene.content.url || 'https://example.com/');
    } catch {
      setToast('Enter a valid website address.');
      return;
    }
    if (!['http:', 'https:'].includes(destination.protocol)) {
      setToast('Only web addresses can be opened in this browser simulation.');
      return;
    }
    const destinationUrl = destination.toString();
    const matchingScene = project?.scenes.find(item => {
      if (item.content.type !== 'website') return false;
      try {
        const candidateNeedsProtocol = !item.content.url.startsWith('https://') && !item.content.url.startsWith('http://');
        const candidate = new URL(candidateNeedsProtocol ? 'https://' + item.content.url : item.content.url);
        return candidate.origin === destination.origin && candidate.pathname === destination.pathname && candidate.search === destination.search;
      } catch {
        return false;
      }
    });
    if (matchingScene) {
      showSceneInPreview(matchingScene.id);
      return;
    }
    const nextScene = newScene('website', title || destination.hostname);
    if (nextScene.content.type === 'website') {
      nextScene.title = title || destination.hostname;
      nextScene.content = { ...scene.content, title: title || destination.hostname, url: destinationUrl };
    }
    navigateActiveTab(nextScene);
  };

  const openShortcut = (shortcut: { title: string; url: string }) => {
    if (!shortcut.url.trim()) { setTab('content'); setToast('Add a web address to this shortcut first.'); return; }
    const url = /^https?:\/\//i.test(shortcut.url) ? shortcut.url : 'https://' + shortcut.url;
    const next = newScene('website', shortcut.title || 'Website');
    if (next.content.type === 'website') { next.content.url = url; next.content.title = shortcut.title || url; }
    navigateActiveTab(next);
  };

  const navigateActiveTab = (next: BrowserScene) => {
    const activeTabId = project?.config.activeTabId ?? '';
    if (scene?.id) {
      pageScrollPositionsRef.current[activeTabId + ':' + scene.id] = previewScrollContainerRef.current?.scrollTop ?? 0;
    }
    if (next.content.type === 'website') beginWebsiteNavigation();
    setAddressEditing(false);
    setPageHistory(current => {
      const base = current.tabId === activeTabId ? current : { tabId: activeTabId, sceneIds: [], index: -1 };
      const sceneIds = [...base.sceneIds.slice(0, base.index + 1), next.id];
      return { tabId: activeTabId, sceneIds, index: sceneIds.length - 1 };
    });
    setChromePage(null);
    setHistoryCleared(false);
    updateProject(current => ({ ...current, updatedAt: new Date().toISOString(), scenes: [...current.scenes, next], config: { ...current.config, tabs: current.config.tabs.map(item => item.id === current.config.activeTabId ? { ...item, sceneId: next.id, title: next.title } : item) } }));
    setActiveSceneId(next.id); setTab('content'); setChromeSearchOpen(false); setTabSwitcherOpen(false); setMenuOpen(false);
  };
  const openImageSearchScene = (sourceItems?: Array<Record<string, string>>) => {
    const sourceContent = scene?.content.type === 'search-results' ? scene.content : undefined;
    const query = sourceContent?.query || searchDraft.trim();
    const imageItems = sourceItems ?? sourceContent?.sections.find(section => section.type === 'images')?.items ?? [];
    const productItems = sourceContent?.sections.find(section => section.type === 'products')?.items ?? [];
    const next = newScene('image-search', 'Images: ' + (query || 'Search'));
    if (next.content.type === 'image-search') {
      next.content.query = query;
      next.content.images = imageItems.slice(0, 100).map(item => ({
        id: uid(),
        title: item.title || 'Image result',
        source: item.source || '',
        url: item.url || item.link || '',
        image: item.image || undefined,
        favicon: item.favicon || undefined,
        saved: false,
      }));
      next.content.sponsoredProducts = productItems.slice(0, 50).map(item => ({
        id: uid(),
        title: item.title || 'Sponsored product',
        image: item.image || undefined,
        price: item.price || '',
        merchant: item.merchant || item.source || '',
        shopUrl: item.shopUrl || item.url || '',
      }));
    }
    navigateActiveTab(next);
  };

  const openImagePreview = (image: ImageSearchResult) => {
    if (!scene || !project) return;

    if (scene.content.type === 'image-preview') {
      const current = scene.content;
      if (current.featured.id === image.id) return;
      const relatedImages = current.relatedImages.filter(item => item.id !== image.id);
      relatedImages.push(current.featured);
      updateScene(item => item.content.type === 'image-preview'
        ? { ...item, title: image.title || 'Image preview', content: { ...item.content, featured: image, relatedImages } }
        : item);
      setVisibleRelatedImageCount(8);
      const page = previewScrollContainerRef.current?.querySelector<HTMLElement>('.chrome-image-preview');
      if (page) page.scrollTop = 0;
      return;
    }

    if (scene.content.type !== 'image-search') return;
    const returnScrollTop = previewScrollContainerRef.current?.querySelector<HTMLElement>('.chrome-image-search')?.scrollTop ?? 0;
    const relatedImages = scene.content.images.filter(item => item.id !== image.id);
    const content: ImagePreviewContent = {
      type: 'image-preview',
      query: scene.content.query,
      originSceneId: scene.id,
      returnScrollTop,
      returnVisibleImageCount: visibleImageCount,
      featured: image,
      relatedImages,
    };
    const existing = project.scenes.find(item => item.type === 'image-preview' && item.content.type === 'image-preview' && item.content.originSceneId === scene.id);
    preserveImageSearchPositionRef.current = true;
    if (existing) {
      updateProject(current => ({
        ...current,
        updatedAt: new Date().toISOString(),
        scenes: current.scenes.map(item => item.id === existing.id
          ? { ...item, title: image.title || 'Image preview', content }
          : item),
      }));
      showSceneInPreview(existing.id);
      setVisibleRelatedImageCount(8);
      return;
    }
    if (project.scenes.length >= 50) {
      preserveImageSearchPositionRef.current = false;
      setToast('This project has reached its 50-scene limit. Remove an unused scene before opening an image preview.');
      return;
    }
    const next = newScene('image-preview', image.title || 'Image preview');
    next.content = content;
    navigateActiveTab(next);
    setVisibleRelatedImageCount(8);
  };
  const closeImagePreview = () => {
    if (scene?.content.type !== 'image-preview') return;
    pendingImageSearchRestoreRef.current = {
      sceneId: scene.content.originSceneId,
      scrollTop: scene.content.returnScrollTop,
      visibleCount: scene.content.returnVisibleImageCount,
    };
    showSceneInPreview(scene.content.originSceneId);
  };
  const normalizeExternalUrl = (value?: string) => {
    const trimmed = value?.trim();
    if (!trimmed) return '';
    return trimmed.startsWith('http://') || trimmed.startsWith('https://') ? trimmed : 'https://' + trimmed;
  };
  const shareImagePreview = async (image: ImageSearchResult) => {
    const shareUrl = normalizeExternalUrl(image.url) || window.location.href;
    const shareData = { title: image.title || 'Image', text: image.source ? image.title + ' · ' + image.source : image.title, url: shareUrl };
    if (navigator.share) {
      try {
        await navigator.share(shareData);
      } catch (error) {
        if (!(error instanceof DOMException && error.name === 'AbortError')) setToast('Could not open the share sheet.');
      }
      return;
    }
    if (navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(shareUrl);
        setToast('Image link copied to clipboard.');
      } catch {
        setToast('Sharing is not available in this browser.');
      }
      return;
    }
    setToast('Sharing is not available in this browser.');
  };
  const createBrowserTab = (type: 'new-tab' | 'incognito' = 'new-tab', groupId?: string, keepSwitcherOpen = false, keepOverviewOpen = false) => {
    if (project.config.tabs.length >= 20) { setToast('Chrome simulation supports up to 20 tabs.'); return; }
    setChromePage(null);
    setChromeSearchOpen(false);
    const title = type === 'incognito' ? 'Incognito' : 'New Tab';
    const next = newScene(type, title);
    const tabItem = { id: uid(), sceneId: next.id, title, ...(groupId ? { groupId } : {}), incognito: type === 'incognito' };
    updateProject(current => ({ ...current, updatedAt: new Date().toISOString(), scenes: [...current.scenes, next], config: { ...current.config, tabs: [...current.config.tabs, tabItem], activeTabId: tabItem.id } }));
    if (!keepOverviewOpen) setActiveSceneId(next.id); setTab('content'); setMenuOpen(false); setChromeSearchOpen(false); setTabSwitcherOpen(keepSwitcherOpen);
  };
  const activateBrowserTab = (tabId: string) => {
    const selected = project.config.tabs.find(item => item.id === tabId); if (!selected) return;
    setChromePage(null);
    setChromeSearchOpen(false);
    setActiveSceneId(selected.sceneId);
    setTabSwitcherOpen(false);
    setMenuOpen(false);
    setTab('content');
    updateProject(current => ({
      ...current,
      updatedAt: new Date().toISOString(),
      config: {
        ...current.config,
        activeTabId: tabId,
        tabs: current.config.tabs.map(item => item.id === tabId
          ? { ...item, title: selected.title, sceneId: selected.sceneId }
          : item),
      },
    }));
  };
  const closeBrowserTab = (tabId: string) => {
    if (project.config.tabs.length <= 1) { setToast('Keep at least one tab open.'); return; }
    const index = project.config.tabs.findIndex(item => item.id === tabId);
    const tabs = project.config.tabs.filter(item => item.id !== tabId);
    const next = project.config.activeTabId === tabId ? tabs[Math.max(0,index-1)] : tabs.find(item => item.id === project.config.activeTabId) ?? tabs[0];
    updateProject(current => ({ ...current, updatedAt: new Date().toISOString(), config: { ...current.config, tabs, activeTabId: next.id } }));
    if (project.config.activeTabId === tabId) setActiveSceneId(next.sceneId);
  };
  const createTabGroup = () => {
    const active = project.config.tabs.find(item => item.id === project.config.activeTabId); if (!active) return;
    const group = { id: uid(), title: 'New group', color: 'blue' as const };
    updateProject(current => ({ ...current, updatedAt: new Date().toISOString(), config: { ...current.config, tabGroups: [...current.config.tabGroups, group], tabs: current.config.tabs.map(item => item.id === active.id ? { ...item, groupId: group.id } : item) } }));
    setChromePage(null); setTabSwitcherOpen(scene?.type === 'tab-overview' ? false : true); setMenuOpen(false);
  };
  const updateTabGroup = (groupId: string, title: string, color: 'grey' | 'blue' | 'red' | 'yellow' | 'green' | 'pink' | 'purple' | 'cyan') => updateProject(current => ({ ...current, config: { ...current.config, tabGroups: current.config.tabGroups.map(group => group.id === groupId ? { ...group, title, color } : group) } }));
  const removeTabGroup = (groupId: string) => updateProject(current => ({ ...current, config: { ...current.config, tabGroups: current.config.tabGroups.filter(group => group.id !== groupId), tabs: current.config.tabs.map(item => item.groupId === groupId ? { ...item, groupId: undefined } : item) } }));
  const moveTabToGroup = (tabId: string, groupId?: string) => updateProject(current => ({ ...current, config: { ...current.config, tabs: current.config.tabs.map(item => item.id === tabId ? { ...item, groupId } : item) } }));
  const openTabOverviewScene = () => {
    if (!scene || !project) return;
    if (scene.type === 'tab-overview') {
      setTabOverviewQuery('');
      return;
    }
    const existing = project.scenes.find(item =>
      item.type === 'tab-overview' && item.tabOverviewSourceSceneId === scene.id
    );
    if (existing) {
      setActiveSceneId(existing.id);
      setTab('content');
      setTabOverviewQuery('');
      setTabSwitcherOpen(false);
      setChromePage(null);
      setMenuOpen(false);
      setSceneProgress(0);
      return;
    }
    const overview = {
      id: uid(),
      type: 'tab-overview' as const,
      title: 'Tab Overview',
      durationMs: 4_000,
      actions: [] as BrowserScene['actions'],
      tabOverviewSourceSceneId: scene.id,
      content: createDefaultTabOverviewContent(),
    };
    updateProject(current => {
      const index = current.scenes.findIndex(item => item.id === scene.id);
      if (index < 0) return current;
      const scenes = [...current.scenes];
      scenes.splice(index + 1, 0, overview);
      return { ...current, updatedAt: new Date().toISOString(), scenes };
    });
    setActiveSceneId(overview.id);
    setTab('content');
    setTabOverviewQuery('');
    setTabSwitcherOpen(false);
    setChromeSearchOpen(false);
    setChromePage(null);
    setMenuOpen(false);
    setSceneProgress(0);
  };
  const openChromeMenuScene = () => {
    if (!scene || !project || scene.type === 'browser-menu') return;
    const existingMenu = project.scenes.find(item => item.type === 'browser-menu'
      && (item.menuBackgroundSceneId === scene.id || (!!scene.menuSequenceId && item.menuSequenceId === scene.menuSequenceId)));
    if (existingMenu) {
      setActiveSceneId(existingMenu.id);
      setTab('content');
      setMenuOpen(false);
      setSceneProgress(0);
      return;
    }
    const { menuScene, returnScene } = createChromeMenuSequence(scene, uid);
    updateProject(current => {
      const index = current.scenes.findIndex(item => item.id === scene.id);
      if (index < 0) return current;
      const scenes = [...current.scenes];
      scenes.splice(index + 1, 0, menuScene, returnScene);
      return { ...current, updatedAt: new Date().toISOString(), scenes };
    });
    setActiveSceneId(menuScene.id);
    setTab('content');
    setChromeSearchOpen(false);
    setChromePage(null);
    setMenuOpen(false);
    setTabSwitcherOpen(false);
    setSceneProgress(0);
  };
  const addScene = (type: BrowserScene['type']) => {
    const title = type === 'new-tab' ? 'Chrome New Tab' : type === 'search-entry' ? 'Search History' : type === 'live-search-autocomplete' ? 'Live Search Autocomplete' : type === 'search-home' ? 'Google Search' : type === 'search-results' ? 'Search Results' : type === 'image-search' ? 'Google Images' : type === 'incognito' ? 'Incognito tab' : type === 'browser-menu' ? 'Chrome Menu' : type === 'tab-overview' ? 'Tab Overview' : type === 'history' ? 'History' : type === 'bookmarks' ? 'Bookmarks' : 'Website';
    const next = newScene(type, title);
    const activeTabId = project?.config.activeTabId ?? '';
    if (scene?.id) pageScrollPositionsRef.current[activeTabId + ':' + scene.id] = previewScrollContainerRef.current?.scrollTop ?? 0;
    if (next.content.type === 'website') beginWebsiteNavigation();
    setAddressEditing(false);
    setPageHistory(current => {
      const base = current.tabId === activeTabId
        ? current
        : { tabId: activeTabId, sceneIds: scene ? [scene.id] : [], index: scene ? 0 : -1 };
      const sceneIds = [...base.sceneIds.slice(0, base.index + 1), next.id];
      return { tabId: activeTabId, sceneIds, index: sceneIds.length - 1 };
    });
    updateProject(current => ({
      ...current,
      updatedAt: new Date().toISOString(),
      scenes: [...current.scenes, next],
      config: {
        ...current.config,
        tabs: current.config.tabs.map(item => item.id === current.config.activeTabId
          ? { ...item, sceneId: next.id, title: next.title }
          : item)
      }
    }));
    setActiveSceneId(next.id);
    setChromeSearchOpen(false);
    setChromePage(null);
    setMenuOpen(false);
    setTabSwitcherOpen(false);
    setTab('content');
  };
  const createProject = () => {
    const now = new Date();
    const next: BrowserProject = {
      ...createDefaultBrowserProject(uid(), now),
      title: 'Untitled Google Search simulation',
      revision: 1,
      origin: 'user',
    };
    dirtyProjectIdsRef.current.add(next.id);
    setProjects(current => [next, ...current]);
    setProjectId(next.id);
    setActiveSceneId(next.scenes[0].id);
    setShowSaved(false);
    setTab('scenes');
  };
  const openProject = (id: string) => {
    const next = projects.find(item => item.id === id);
    if (!next) return;
    setProjectId(id);
    setActiveSceneId(next.scenes[0].id);
    setShowSaved(false);
    setTab('scenes');
  };
  const submitSearch = (query = searchDraft) => {
    const clean = query.trim();
    if (!clean) return;
    setChromeSearchOpen(false);
    setResultsQueryDraft(null);
    const existing = project?.scenes.find(item => item.type === 'search-results' && item.content.type === 'search-results' && item.content.query.toLocaleLowerCase() === clean.toLocaleLowerCase());
    if (existing) { selectScene(existing.id); setSearchDraft(clean); return; }

    const next = newScene('search-results', 'Results: ' + clean);
    next.content = buildCoherentSearchResultsContent(clean);
    navigateActiveTab(next);
    setSearchDraft(clean);
    setTab('content');
  };
  const activeContent = scene?.content;
  const organicResults = activeContent?.type === 'search-results' ? <>
    <div className="chrome-organic-results">
      {(scrollBehavior?.onEnd === 'load-more' ? activeContent.results.slice(0, visibleOrganicResultCount) : activeContent.results).map(result => {
        const thumbnail = result.thumbnail ? resolveImageSource(result.thumbnail) : undefined;
        return <article key={result.id}>
          <div className="chrome-result-site">
            {result.favicon && resolveImageSource(result.favicon)
              ? <img src={resolveImageSource(result.favicon)} alt=""/>
              : <Globe size={17}/>}
            <span>{result.siteName}<small>{result.url}</small></span>
            <button aria-label={'Options for '+result.title} onClick={()=>setToast('Result options: '+result.title)}><MoreVertical size={15}/></button>
          </div>
          <a href="#simulated-result" onClick={event => { event.preventDefault(); addScene('website'); }}>{result.title}</a>
          <div className={thumbnail ? 'chrome-organic-result-snippet has-thumbnail' : 'chrome-organic-result-snippet'}>
            <p>{result.snippet}</p>
            {thumbnail && <img className="chrome-organic-thumbnail" src={thumbnail} alt={result.title || 'Search result thumbnail'}/>}
          </div>
        </article>;
      })}
    </div>
    {scrollBehavior?.onEnd === 'load-more' && visibleOrganicResultCount < activeContent.results.length && <div className="chrome-organic-results-sentinel" ref={organicResultsSentinelRef}>Loading more results…</div>}
  </> : null;

  const moveScene = (sourceId: string, targetId: string) => {
    if (!sourceId || sourceId === targetId) return;
    updateProject(current => {
      const source = current.scenes.find(item => item.id === sourceId);
      const target = current.scenes.find(item => item.id === targetId);
      if (!source || !target) return current;
      const groupId = source.menuSequenceId;
      const moving = groupId ? current.scenes.filter(item => item.menuSequenceId === groupId) : [source];
      if (target.menuSequenceId && target.menuSequenceId === groupId) return current;
      const movingIds = new Set(moving.map(item => item.id));
      const targetGroup = target.menuSequenceId
        ? current.scenes.filter(item => item.menuSequenceId === target.menuSequenceId)
        : [target];
      const targetFirst = targetGroup.reduce((first, item) => current.scenes.indexOf(item) < current.scenes.indexOf(first) ? item : first);
      const remaining = current.scenes.filter(item => !movingIds.has(item.id));
      const insertionIndex = remaining.findIndex(item => item.id === targetFirst.id);
      if (insertionIndex < 0) return current;
      const scenes = [...remaining];
      scenes.splice(insertionIndex, 0, ...moving);
      return { ...current, updatedAt: new Date().toISOString(), scenes };
    });
  };
  const removeScene = (sceneId: string) => {
    if (project.scenes.length <= 1) { setToast('A simulation must keep at least one scene.'); return; }
    const selected = project.scenes.find(item => item.id === sceneId);
    const removedIds = new Set([
      sceneId,
      ...(selected?.menuSequenceId ? project.scenes.filter(item => item.menuSequenceId === selected.menuSequenceId).map(item => item.id) : []),
      ...project.scenes.filter(item => item.menuBackgroundSceneId === sceneId).flatMap(menu => [
        menu.id,
        ...project.scenes.filter(item => item.menuSequenceId && item.menuSequenceId === menu.menuSequenceId).map(item => item.id),
      ]),
      ...project.scenes.filter(item => item.tabOverviewSourceSceneId === sceneId).map(item => item.id),
      ...project.scenes.filter(item => item.content.type === 'image-preview' && item.content.originSceneId === sceneId).map(item => item.id),
    ]);
    const remaining = project.scenes.filter(item => !removedIds.has(item.id));
    const fallback = remaining[Math.max(0, project.scenes.findIndex(item => item.id === sceneId) - 1)] ?? remaining[0];
    const deletingActive = removedIds.has(activeSceneId);
    updateProject(current => ({ ...current, updatedAt: new Date().toISOString(), scenes: current.scenes.filter(item => !removedIds.has(item.id)).map(item => ({ ...item, actions: item.actions.filter(action => action.type !== 'navigate' || !removedIds.has(action.destinationSceneId)) })), config: { ...current.config, tabs: current.config.tabs.map(item => removedIds.has(item.sceneId) ? { ...item, sceneId: fallback.id, title: fallback.title } : item) } }));
    if (deletingActive) { setActiveSceneId(fallback.id); setPlaying(false); setSceneProgress(0); setChromePage(null); setChromeSearchOpen(false); }
    setToast('Scene deleted.');
  };
  const addSearchHistoryItem = () => updateScene(current => current.content.type === 'search-entry' && current.content.history.length < 50 ? ({ ...current, content: { ...current.content, history: [...current.content.history, 'New search history item'] } }) : current);
   const updateSearchHistoryItem = (index: number, value: string) => updateScene(current => current.content.type === 'search-entry' ? ({ ...current, content: { ...current.content, history: current.content.history.map((item, itemIndex) => itemIndex === index ? value : item) } }) : current);
   const removeSearchHistoryItem = (index: number) => updateScene(current => current.content.type === 'search-entry' ? ({ ...current, content: { ...current.content, history: current.content.history.filter((_, itemIndex) => itemIndex !== index) } }) : current);
   const moveSearchHistoryItem = (index: number, direction: -1 | 1) => updateScene(current => { if (current.content.type !== 'search-entry') return current; const next = [...current.content.history]; const target = index + direction; if (target < 0 || target >= next.length) return current; [next[index], next[target]] = [next[target], next[index]]; return { ...current, content: { ...current.content, history: next } }; });
   const handleSearchDraftChange = (value: string) => {
    setSearchDraft(value);

    // Typing in the search-history overlay should filter the configured
    // suggestions in place. Creating/navigating to the dedicated autocomplete
    // scene on every keystroke steals focus and makes the search editor unusable.
    if (scene?.type !== 'live-search-autocomplete' || scene.content.type !== 'live-search-autocomplete') return;

    updateScene(current => current.content.type === 'live-search-autocomplete'
      ? {
          ...current,
          title: value.trim()
            ? 'Live Search Autocomplete: ' + value.slice(0, 32)
            : 'Live Search Autocomplete',
          content: { ...current.content, query: value },
        }
      : current);
  };
  const addAutocompleteSuggestion = () => updateScene(current => current.content.type === 'live-search-autocomplete' && current.content.suggestions.length < 50 ? ({ ...current, content: { ...current.content, suggestions: [...current.content.suggestions, 'New autocomplete suggestion'] } }) : current);
  const updateAutocompleteSuggestion = (index: number, value: string) => updateScene(current => current.content.type === 'live-search-autocomplete' ? ({ ...current, content: { ...current.content, suggestions: current.content.suggestions.map((item, itemIndex) => itemIndex === index ? value : item) } }) : current);
  const removeAutocompleteSuggestion = (index: number) => updateScene(current => current.content.type === 'live-search-autocomplete' ? ({ ...current, content: { ...current.content, suggestions: current.content.suggestions.filter((_, itemIndex) => itemIndex !== index) } }) : current);
  const moveAutocompleteSuggestion = (index: number, direction: -1 | 1) => updateScene(current => { if (current.content.type !== 'live-search-autocomplete') return current; const next = [...current.content.suggestions]; const target = index + direction; if (target < 0 || target >= next.length) return current; [next[index], next[target]] = [next[target], next[index]]; return { ...current, content: { ...current.content, suggestions: next } }; });
   const openSearchEntry = () => {
    const existing = project.scenes.find(item => item.type === 'search-entry' && item.content.type === 'search-entry');
    const next = existing ?? newScene('search-entry', 'Search History');
    updateProject(current => ({
      ...current,
      updatedAt: new Date().toISOString(),
      scenes: existing ? current.scenes : [...current.scenes, next],
      config: {
        ...current.config,
        tabs: current.config.tabs.map(item => item.id === current.config.activeTabId
          ? { ...item, sceneId: next.id, title: next.title }
          : item)
      }
    }));
    setActiveSceneId(next.id);
    setTab('content');
    setSearchDraft('');
    setChromeSearchOpen(true);
    setChromePage(null);
    setMenuOpen(false);
    setTabSwitcherOpen(false);
    setPlaying(false);
    setSceneProgress(0);
  };
   const addSearchSuggestion = () => updateProject(current => current.config.searchSuggestions.length < 50 ? ({ ...current, updatedAt: new Date().toISOString(), config: { ...current.config, searchSuggestions: [...current.config.searchSuggestions, 'New search suggestion'] } }) : current);
  const updateSearchSuggestion = (index: number, value: string) => updateProject(current => ({ ...current, updatedAt: new Date().toISOString(), config: { ...current.config, searchSuggestions: current.config.searchSuggestions.map((item, itemIndex) => itemIndex === index ? value : item) } }));
  const removeSearchSuggestion = (index: number) => updateProject(current => ({ ...current, updatedAt: new Date().toISOString(), config: { ...current.config, searchSuggestions: current.config.searchSuggestions.filter((_, itemIndex) => itemIndex !== index) } }));
  const moveSearchSuggestion = (index: number, direction: -1 | 1) => updateProject(current => { const next = [...current.config.searchSuggestions]; const target = index + direction; if (target < 0 || target >= next.length) return current; [next[index], next[target]] = [next[target], next[index]]; return { ...current, updatedAt: new Date().toISOString(), config: { ...current.config, searchSuggestions: next } }; });
  const selectSearchSuggestion = (value: string) => { setSearchDraft(value); submitSearch(value); };
  const visibleSearchSuggestions = (project?.config.searchSuggestions ?? []).filter(item => item.trim() && (!searchDraft.trim() || item.toLocaleLowerCase().includes(searchDraft.trim().toLocaleLowerCase())));
  const leaveChromeMenuScene = () => {
    if (scene?.type !== 'browser-menu' || !scene.menuSequenceId || !project) return;
    const returnScene = project.scenes.find(item => item.menuSequenceId === scene.menuSequenceId && item.id !== scene.id);
    if (!returnScene) return;
    setActiveSceneId(returnScene.id);
    updateProject(current => ({
      ...current,
      config: {
        ...current.config,
        tabs: current.config.tabs.map(item => item.id === current.config.activeTabId
          ? { ...item, sceneId: returnScene.id }
          : item),
      },
    }));
  };
  const openChromePage = (page: ChromeUtilityPageName) => {
    setChromeSearchOpen(false);
    setChromePage(page);
    setMenuOpen(false);
    setTabSwitcherOpen(false);

    // The menu is its own timeline scene. Once a menu item is selected, return
    // the browser to the paired duplicate page so the menu cannot remain as an
    // invisible pointer-blocking overlay behind the utility screen.
    if (scene?.type === 'browser-menu' && scene.menuSequenceId) {
      const returnScene = project?.scenes.find(item => item.menuSequenceId === scene.menuSequenceId && item.id !== scene.id);
      if (returnScene) {
        setActiveSceneId(returnScene.id);
        updateProject(current => ({
          ...current,
          config: {
            ...current.config,
            tabs: current.config.tabs.map(item => item.id === current.config.activeTabId
              ? { ...item, sceneId: returnScene.id }
              : item),
          },
        }));
      }
    }
  };
  const currentPageUrl = !scene ? 'https://www.google.com/' : scene.content.type === 'website' ? scene.content.url : scene.content.type === 'search-results' ? 'https://www.google.com/search?q=' + encodeURIComponent(scene.content.query) : 'https://www.google.com/';
  const resetPreviewScrollPosition = () => {
    const screen = previewScrollContainerRef.current;
    screen?.scrollTo({ top: 0, left: 0, behavior: 'auto' });
    screen?.querySelectorAll<HTMLElement>('.chrome-image-search,.chrome-image-preview').forEach(element => {
      element.scrollTop = 0;
    });
  };
  const createAdvertMediaElement = (playVideo: boolean) => createExportAdvertMediaElement(advertAssetPreview, playVideo);

  const exportProjectVideo = async (format: 'webm' | 'mp4') => {
    const screen = previewScrollContainerRef.current;
    if (!screen || exportBusy) return;
    if (format === 'mp4' && !firebaseSession) {
      setToast('Sign in to convert the browser recording to MP4. You can export WebM without an account.');
      return;
    }
    let totalDurationMs: number;
    try {
      totalDurationMs = getBrowserVideoDurationMs(project.scenes);
    } catch (error) {
      setToast(error instanceof Error ? error.message : 'The simulation has no valid scenes to export.');
      return;
    }

    const mimeType = getSupportedBrowserVideoMimeType(type => MediaRecorder.isTypeSupported(type), format === 'mp4');
    if (!mimeType) {
      setToast('This browser does not provide a supported WebM video encoder.');
      return;
    }

    const originalSceneId = scene.id;
    const originalScrollTop = screen.scrollTop;
    const originalImageSearchScroll = screen.querySelector<HTMLElement>('.chrome-image-search')?.scrollTop ?? 0;
    const originalImagePreviewScroll = screen.querySelector<HTMLElement>('.chrome-image-preview')?.scrollTop ?? 0;
    const orderedScenes = [...project.scenes];
    const dimensions = getExportCanvasDimensions(exportSettings.ratio, exportSettings.resolution);

    setExportBusy(true);
    setIsVideoExporting(true);
    setVideoExportProgress(0);
    setVideoExportStatus('Preparing the simulation…');
    cancelVideoExportRef.current = false;
    setPlaying(false);
    playbackElapsedRef.current = 0;
    setSceneProgress(0);
    setActiveSceneId(orderedScenes[0].id);

    let recorder: MediaRecorder | null = null;
    let audioContext: AudioContext | null = null;
    let advertMedia: HTMLImageElement | HTMLVideoElement | null = null;
    let chromiumFallbackReason = '';
    let captureTarget: HTMLElement | null = null;
    let captureScreenRegion: CaptureRegion | null = null;

    // Create/resume AudioContext synchronously inside the export click gesture
    // when exporting MP4 so local fallback recordings receive a continuous
    // full-duration AAC audio track without blocking on user activation.
    const includeLocalMp4Audio = format === 'mp4' && typeof window.AudioContext !== 'undefined';
    const localAudioContextReady = includeLocalMp4Audio
      ? (() => {
          audioContext = new AudioContext();
          return audioContext.resume().catch(() => undefined);
        })()
      : Promise.resolve();

    const waitForPaint = () => new Promise<void>(resolve => {
      window.requestAnimationFrame(() => window.requestAnimationFrame(() => resolve()));
    });
    let localExportSceneId = '';
    const preparedNavigationScenes = new Set<string>();
    const setLocalExportSceneFrame = async (sceneId: string, progress: number) => {
      const renderScene = orderedScenes.find(item => item.id === sceneId);
      if (!renderScene) throw new Error('A video timeline action points to a scene that no longer exists.');

      if (localExportSceneId !== sceneId) {
        localExportSceneId = sceneId;
        actionRuntimeRef.current = createBrowserActionRuntimeState(sceneId);
        setChromeSearchOpen(false);
        setChromePage(null);
        setMenuOpen(false);
        setTabSwitcherOpen(false);
        setAddressDraft(null);
        setOpenPaaKeys(new Set());
      }

      setPlaying(false);
      setActiveSceneId(sceneId);
      setSceneProgress(Math.max(0, Math.min(100, progress)));
      setVisibleImageCount(100);
      setVisibleOrganicResultCount(50);
      setVisibleRelatedImageCount(100);
      await waitForPaint();

      const behavior = getSceneScrollBehavior(renderScene);
      const scrollContainer = renderScene.type === 'image-search'
        ? screen.querySelector<HTMLElement>('.chrome-image-search') ?? screen
        : screen;
      if (behavior.enabled && supportsTimedScrolling(renderScene.type)) {
        const scrollDuration = Math.max(1, Math.min(behavior.durationMs, renderScene.durationMs));
        scrollContainer.scrollTop = getTimedScrollTop(
          scrollContainer.scrollHeight,
          scrollContainer.clientHeight,
          Math.max(0, Math.min(100, progress)) / 100 * scrollDuration,
          scrollDuration,
        );
      } else {
        scrollContainer.scrollTop = 0;
      }
    };
    // Sort each scene's actions once for the whole export. This function is
    // called for every frame, so allocating and sorting the same action list
    // repeatedly adds avoidable work to the capture hot path.
    const orderedActionsByScene = new Map(
      orderedScenes.map(scene => [scene.id, [...scene.actions].sort((a, b) => a.atMs - b.atMs)]),
    );
    const applyLocalExportSceneActions = async (renderScene: BrowserScene, elapsedMs: number) => {
      let appliedAction = false;
      for (const action of orderedActionsByScene.get(renderScene.id) ?? []) {
        if (action.type === 'navigate' || action.atMs > elapsedMs) continue;
        applyBrowserActionToDocument(action, elapsedMs, actionRuntimeRef.current, true);
        appliedAction = true;
      }

      // setLocalExportSceneFrame already waits for the scene's React update and
      // paint. Only wait again when direct DOM actions changed the page; frames
      // with no due actions can proceed straight to html2canvas capture.
      if (appliedAction) await waitForPaint();
    };
    const renderLocalExportFrame = async (timelineElapsedMs: number): Promise<number> => {
      const frame = getBrowserVideoSceneFrameAtTime(orderedScenes, timelineElapsedMs);
      const renderScene = frame.scene;
      const navigation = getNavigationActionAtTime(renderScene.actions, frame.sceneElapsedMs);

      if (navigation) {
        if (!preparedNavigationScenes.has(renderScene.id)) {
          const navigationProgress = navigation.atMs / Math.max(1, renderScene.durationMs) * 100;
          await setLocalExportSceneFrame(renderScene.id, navigationProgress);
          await applyLocalExportSceneActions(renderScene, navigation.atMs);
          preparedNavigationScenes.add(renderScene.id);
        }

        const destination = orderedScenes.find(item => item.id === navigation.destinationSceneId);
        if (!destination) throw new Error('A video navigation action points to a missing scene.');
        const destinationProgress = Math.min(100, Math.max(0,
          (frame.sceneElapsedMs - navigation.atMs) / Math.max(1, renderScene.durationMs - navigation.atMs) * 100,
        ));
        await setLocalExportSceneFrame(destination.id, destinationProgress);
      } else {
        await setLocalExportSceneFrame(renderScene.id, frame.progress);
        await applyLocalExportSceneActions(renderScene, frame.sceneElapsedMs);
      }

      return frame.sceneIndex;
    };
    const downloadBlob = (blob: Blob, filename: string) => {
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      link.style.display = 'none';
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
    };

    try {
      const savedAdvertReference = project.exportSettings.advertAsset;
      if (savedAdvertReference && !advertAssetPreview) {
        throw new Error('The saved advert is still being restored. Wait for the advert preview to load before exporting.');
      }

      // Use dedicated Chromium for every authenticated export, including
      // separate advert layouts and projects with a saved image/video advert.
      // The worker captures the native phone viewport and composes the advert
      // into each frame; the local renderer remains the guest/offline fallback.
      // This is a runtime capability, not a Vite build-time flag. The main
      // server exposes only whether both private worker settings are present;
      // its URL and shared token are never sent to the browser.
      const dedicatedChromiumEnabled = window.__APP_CONFIG__?.chromiumRendererEnabled === true;
      if (firebaseSession && dedicatedChromiumEnabled) {
        let chromiumWebm: Blob | null = null;
        try {
          const advertReference = project.exportSettings.advertAsset;
          const chromiumAdvertAsset: ChromiumRenderAdvertSource | null =
            advertReference && advertAssetPreview
              ? {
                  url: advertAssetPreview.url,
                  name: advertAssetPreview.name,
                  kind: advertAssetPreview.kind,
                  mimeType: advertReference.mimeType,
                  size: advertReference.size,
                }
              : null;
          setVideoExportStatus('Rendering scenes and advert composition in Chromium…');
          chromiumWebm = await renderBrowserProjectWithChromium(
            project,
            exportSettings,
            firebaseSession,
            chromiumAdvertAsset,
          );
        } catch (rendererError) {
          chromiumFallbackReason = rendererError instanceof Error ? rendererError.message : 'Dedicated Chromium is unavailable.';
          setVideoExportStatus('Dedicated Chromium unavailable · switching to local browser capture…');
        }

        if (chromiumWebm) {
          let finalBlob = chromiumWebm;
          let extension = 'webm';
          if (format === 'mp4') {
            setVideoExportStatus('Converting Chromium recording to MP4…');
            try {
              finalBlob = await convertWebmToMp4(chromiumWebm, firebaseSession, exportSettings.videoBitrateMbps);
              extension = 'mp4';
            } catch (conversionError) {
              const webmFilename = project.title.toLowerCase().replace(/[^a-z0-9]+/g, '-') + '-simulation-' + exportSettings.resolution + '.webm';
              downloadBlob(chromiumWebm, webmFilename);
              const detail = conversionError instanceof Error ? conversionError.message : 'MP4 conversion failed.';
              throw new Error(detail + ' Your WebM recording has been downloaded as a fallback.');
            }
          }
          const filename = project.title.toLowerCase().replace(/[^a-z0-9]+/g, '-') + '-simulation-' + exportSettings.resolution + '.' + extension;
          downloadBlob(finalBlob, filename);
          setVideoExportProgress(100);
          setVideoExportStatus('Export complete');
          setToast('Dedicated Chromium video exported · ' + orderedScenes.length + ' scenes · ' + dimensions.width + ' × ' + dimensions.height);
          return;
        }
      }

      if (typeof MediaRecorder === 'undefined' || typeof HTMLCanvasElement.prototype.captureStream !== 'function') {
        throw new Error(chromiumFallbackReason
          ? 'Dedicated Chromium is unavailable and this browser does not support local video recording.'
          : 'Video recording is not supported by this browser. Try a current version of Chrome, Edge or Firefox.');
      }

      await waitForPaint();
      resetPreviewScrollPosition();
      if (document.fonts?.ready) await document.fonts.ready;
      advertMedia = await createAdvertMediaElement(false);

      const deviceFrame = screen.closest<HTMLElement>('.browser-device-frame');
      const captureDevice = exportSettings.composition.frameMode === 'device' && project.config.showDeviceFrame && deviceFrame;
      const target = captureDevice ? deviceFrame : screen;
      if (!target || target.offsetWidth < 1 || target.offsetHeight < 1) {
        throw new Error('The browser preview is not ready for video capture.');
      }
      captureTarget = target;
      captureTarget.setAttribute('data-export-capture-target', 'true');
      screen.setAttribute('data-export-capture-screen', 'true');

      await waitForSceneRenderReadiness(target);
      const frameDims = resolveSceneDimensions(
        project.config.device,
        project.config.previewSize,
        Boolean(captureDevice),
        16,
      );
      const sourceWidth = captureDevice ? frameDims.deviceWidth : frameDims.viewportWidth;
      const sourceHeight = captureDevice ? frameDims.deviceHeight : frameDims.viewportHeight;

      // Capture the browser at a practical device-pixel density, then let the
      // composition canvas scale it to the requested output resolution. Rendering
      // every DOM frame at 4K made html2canvas take hundreds of milliseconds per
      // frame, which produced 1–2 FPS recordings despite a 15 FPS stream.
      const captureScale = Math.min(2.25, getExportCaptureScale(
        sourceWidth,
        sourceHeight,
        dimensions.width,
        dimensions.height,
        exportSettings.composition,
      ));
      const { default: html2canvas } = await import('html2canvas');
      let lastReadySceneIndex = -1;
      const captureSceneCanvas = async (sceneIndex: number): Promise<HTMLCanvasElement> => {
        if (sceneIndex !== lastReadySceneIndex) {
          await waitForSceneRenderReadiness(target, { fontTimeoutMs: 400, imageTimeoutMs: 1_200 });
          lastReadySceneIndex = sceneIndex;
        }
        const exportSnapshot = collectExportSourceSnapshot(target, {
          stickyHeaderRules: BROWSER_STICKY_HEADER_RULES,
          ellipsisSelectors: BROWSER_ELLIPSIS_SELECTORS,
          svgTextMirrorSelectors: BROWSER_SVG_TEXT_MIRROR_SELECTORS,
        });
        const captureViewport = resolveSceneCaptureViewport(sourceWidth, sourceHeight);
        const source = await html2canvas(target, {
          scale: captureScale,
          backgroundColor: null,
          useCORS: true,
          logging: false,
          windowWidth: captureViewport.width,
          windowHeight: captureViewport.height,
          scrollX: 0,
          scrollY: 0,
          onclone: clonedDocument => {
            const renderSurface = clonedDocument.querySelector<HTMLElement>('.browser-studio');
            if (!renderSurface) {
              throw new Error('The browser export render surface is missing from the cloned document.');
            }
            renderSurface.classList.add('browser-studio-render-surface', 'browser-studio-export-capture');
            const clonedTarget = clonedDocument.querySelector<HTMLElement>('[data-export-capture-target="true"]');
            const clonedScreen = clonedDocument.querySelector<HTMLElement>('[data-export-capture-screen="true"]');
            if (clonedTarget) {
              normalizeExportCloneDOM({
                sourceRoot: target,
                cloneRoot: clonedTarget,
                clonedDocument,
                sourceWidth,
                sourceHeight,
                frameMode: exportSettings.composition.frameMode,
                stripFrameBorderInScreenMode: false,
                ellipsisSelectors: BROWSER_ELLIPSIS_SELECTORS,
                svgTextMirrorSelectors: BROWSER_SVG_TEXT_MIRROR_SELECTORS,
                stickyHeaderRules: BROWSER_STICKY_HEADER_RULES,
                snapshot: exportSnapshot,
              });
            }

            if (clonedTarget && clonedScreen) {
              const targetBounds = clonedTarget.getBoundingClientRect();
              const screenBounds = clonedScreen.getBoundingClientRect();
              captureScreenRegion = {
                x: screenBounds.left - targetBounds.left,
                y: screenBounds.top - targetBounds.top,
                width: screenBounds.width,
                height: screenBounds.height,
              };
            }
          },
        });
        const visibleRegion = captureScreenRegion ?? {
          x: 0,
          y: 0,
          width: screen.clientWidth || screen.offsetWidth,
          height: screen.clientHeight || screen.offsetHeight,
        };
        if (!hasVisibleScenePixels(source, visibleRegion, captureScale)) {
          throw new Error('The browser scene was captured as a blank frame. No video was exported. Please retry after the preview finishes rendering.');
        }
        return source;
      };

      // Phase 1: Deduplicate consecutive identical timestamps across static
      // holds while capturing every scene boundary, typed autocomplete step,
      // timed scroll step, and action change offline before MediaRecorder starts.
      const captureSampleFps = 12;
      const frameTimestamps = getBrowserVideoFrameTimestamps(orderedScenes, captureSampleFps);
      const getTimelineVisualKey = (elapsedMs: number): string => {
        const frame = getBrowserVideoSceneFrameAtTime(orderedScenes, elapsedMs);
        const renderScene = frame.scene;
        const navigation = getNavigationActionAtTime(renderScene.actions, frame.sceneElapsedMs);
        const displayedScene = navigation
          ? orderedScenes.find(item => item.id === navigation.destinationSceneId) ?? renderScene
          : renderScene;
        const displayedElapsedMs = navigation
          ? Math.max(0, frame.sceneElapsedMs - navigation.atMs)
          : frame.sceneElapsedMs;

        const parts: string[] = [renderScene.id, displayedScene.id];
        if (displayedScene.content.type === 'live-search-autocomplete') {
          const typed = getTypewriterVisibleText(displayedScene.content.query, displayedElapsedMs);
          parts.push(`auto:${typed}:${typed.length < displayedScene.content.query.length ? 1 : 0}`);
        }
        const scrollBehavior = getSceneScrollBehavior(displayedScene);
        if (scrollBehavior.enabled && supportsTimedScrolling(displayedScene.type)) {
          const scrollDuration = Math.max(1, Math.min(scrollBehavior.durationMs, displayedScene.durationMs));
          const scrollSteps = Math.min(18, Math.max(8, Math.round(scrollDuration / 550)));
          const quantized = Math.round(Math.min(1, Math.max(0, displayedElapsedMs / scrollDuration)) * scrollSteps);
          parts.push(`tscroll:${quantized}`);
        }
        for (const action of orderedActionsByScene.get(renderScene.id) ?? []) {
          if (action.type === 'navigate') continue;
          if (frame.sceneElapsedMs < action.atMs) {
            parts.push(`a:${action.id}:0`);
          } else if (action.durationMs && action.durationMs > 0) {
            const actionProgress = Math.min(1, Math.max(0, (frame.sceneElapsedMs - action.atMs) / action.durationMs));
            parts.push(`a:${action.id}:${Math.round(actionProgress * 18)}`);
          } else {
            parts.push(`a:${action.id}:1`);
          }
        }
        return parts.join('|');
      };

      const captureWindows = deduplicateTimelineTimestamps(
        frameTimestamps,
        totalDurationMs,
        elapsedMs => getTimelineVisualKey(elapsedMs),
      );
      const segments: DeterministicTimelineSegment[] = [];
      setVideoExportStatus('Capturing scenes · 0%');
      setVideoExportProgress(0);

      for (let windowIndex = 0; windowIndex < captureWindows.length && !cancelVideoExportRef.current; windowIndex += 1) {
        const win = captureWindows[windowIndex];
        const currentSceneIndex = await renderLocalExportFrame(win.timestampMs);
        const capturedCanvas = await captureSceneCanvas(currentSceneIndex);
        segments.push({
          sourceFrame: capturedCanvas,
          durationMs: win.durationMs,
        });
        const captureFraction = (windowIndex + 1) / Math.max(1, captureWindows.length);
        setVideoExportProgress(Math.round(captureFraction * 55));
        setVideoExportStatus('Capturing scene ' + (currentSceneIndex + 1) + ' of ' + orderedScenes.length + '…');
      }

      setPlaying(false);
      if (cancelVideoExportRef.current) {
        setToast('Video export canceled.');
        setVideoExportStatus('Export canceled');
        return;
      }

      if (includeLocalMp4Audio) await localAudioContextReady;
      const encodeFps = Math.max(30, BROWSER_VIDEO_CAPTURE_FPS);
      setVideoExportStatus('Encoding deterministic ' + encodeFps + ' FPS video…');

      // Phase 2: Play back the pre-captured segments at exact authored duration
      // and steady 30 FPS using fast drawImage compositing (zero html2canvas
      // stalls during MediaRecorder encoding).
      const recorded = await recordDeterministicTimelineToWebm({
        segments,
        width: dimensions.width,
        height: dimensions.height,
        fps: encodeFps,
        mimeType,
        videoBitsPerSecond: exportSettings.videoBitrateMbps * 1_000_000,
        audioContext,
        includeAudioTrack: includeLocalMp4Audio,
        hasDynamicBackground: advertMedia instanceof HTMLVideoElement,
        renderFrame: (sourceFrame, targetCanvas, targetContext) => {
          drawExportComposition(sourceFrame, targetCanvas, targetContext, exportSettings.composition, advertMedia, exportSettings.ratio);
        },
        onProgress: (fraction, elapsedMs) => {
          setVideoExportProgress(Math.min(99, Math.round(55 + fraction * 44)));
          setVideoExportStatus('Encoding video · ' + Math.round(elapsedMs / 1000) + 's / ' + Math.round(totalDurationMs / 1000) + 's');
        },
        shouldCancel: () => cancelVideoExportRef.current,
        onRecorderCreated: created => {
          recorder = created;
          videoRecorderRef.current = created;
        },
        onPlaybackStart: async () => {
          if (advertMedia instanceof HTMLVideoElement) await startExportAdvertVideo(advertMedia);
        },
      });

      if (recorded.canceled || cancelVideoExportRef.current) {
        setToast('Video export canceled.');
        setVideoExportStatus('Export canceled');
        return;
      }
      const webmBlob = recorded.blob;

      let finalBlob = webmBlob;
      let extension = 'webm';
      if (format === 'mp4') {
        setVideoExportStatus('Converting WebM to MP4…');
        try {
          finalBlob = await convertWebmToMp4(webmBlob, firebaseSession!, exportSettings.videoBitrateMbps);
          extension = 'mp4';
        } catch (error) {
          downloadBlob(webmBlob, project.title.toLowerCase().replace(/[^a-z0-9]+/g, '-') + '-simulation-' + exportSettings.resolution + '.webm');
          throw new Error((error instanceof Error ? error.message : 'MP4 conversion failed.') + ' The WebM recording has been downloaded instead.');
        }
      }

      const filename = project.title.toLowerCase().replace(/[^a-z0-9]+/g, '-') + '-simulation-' + exportSettings.resolution + '.' + extension;
      downloadBlob(finalBlob, filename);
      setVideoExportProgress(100);
      setVideoExportStatus('Export complete');
      setToast('Full simulation video exported · ' + orderedScenes.length + ' scenes · ' + dimensions.width + ' × ' + dimensions.height + (chromiumFallbackReason ? ' · Local browser capture used because dedicated Chromium was unavailable.' : ''));
    } catch (error) {
      setVideoExportStatus('Export failed');
      setToast(error instanceof Error ? error.message : 'The simulation video could not be exported.');
    } finally {
      setPlaying(false);
      playbackElapsedRef.current = 0;
      setSceneProgress(0);
      setActiveSceneId(originalSceneId);
      window.requestAnimationFrame(() => {
        screen.scrollTop = originalScrollTop;
        const imageSearchScroller = screen.querySelector<HTMLElement>('.chrome-image-search');
        const imagePreviewScroller = screen.querySelector<HTMLElement>('.chrome-image-preview');
        if (imageSearchScroller) imageSearchScroller.scrollTop = originalImageSearchScroll;
        if (imagePreviewScroller) imagePreviewScroller.scrollTop = originalImagePreviewScroll;
      });
      if (recorder && recorder.state !== 'inactive') {
        try {
          recorder.stop();
        } catch {
          // The recording already failed; there is no pending promise to resolve here.
        }
      }
      if (audioContext && audioContext.state !== 'closed') {
        await audioContext.close().catch(() => undefined);
      }
      disposeExportAdvertMediaElement(advertMedia);
      captureTarget?.removeAttribute('data-export-capture-target');
      screen.removeAttribute('data-export-capture-screen');
      videoRecorderRef.current = null;
      setIsVideoExporting(false);
      setExportBusy(false);
    }
  };

  const exportCurrentScenePng = async () => {
    const screen = previewScrollContainerRef.current;
    if (!screen || exportBusy) return;
    let advertMedia: ExportAdvertMedia = null;
    const deviceFrame = screen.closest<HTMLElement>('.browser-device-frame');
    const captureDevice = exportSettings.composition.frameMode === 'device' && project.config.showDeviceFrame && deviceFrame;
    const target = captureDevice ? deviceFrame : screen;
    if (!target || target.offsetWidth < 1 || target.offsetHeight < 1) {
      setToast('The browser preview is not ready for image capture.');
      return;
    }
    setExportBusy(true);
    target.setAttribute('data-export-capture-target', 'true');
    screen.setAttribute('data-export-capture-screen', 'true');
    try {
      // Wait until the current scene, web fonts, and images have completed layout.
      await waitForSceneRenderReadiness(target);
      const { default: html2canvas } = await import('html2canvas');
      const dimensions = getExportCanvasDimensions(exportSettings.ratio, exportSettings.resolution);
      const frameDims = resolveSceneDimensions(
        project.config.device,
        project.config.previewSize,
        Boolean(captureDevice),
        16,
      );
      const sourceWidth = captureDevice ? frameDims.deviceWidth : frameDims.viewportWidth;
      const sourceHeight = captureDevice ? frameDims.deviceHeight : frameDims.viewportHeight;
      // Match the stable Chromium video path: rasterise at a bounded device
      // density, then scale once into the final composition canvas.
      const captureScale = Math.min(2.25, getExportCaptureScale(
        sourceWidth,
        sourceHeight,
        dimensions.width,
        dimensions.height,
        exportSettings.composition,
      ));
      const exportSnapshot = collectExportSourceSnapshot(target, {
        stickyHeaderRules: BROWSER_STICKY_HEADER_RULES,
        ellipsisSelectors: BROWSER_ELLIPSIS_SELECTORS,
        svgTextMirrorSelectors: BROWSER_SVG_TEXT_MIRROR_SELECTORS,
      });
      const captureViewport = resolveSceneCaptureViewport(sourceWidth, sourceHeight);
      let captureScreenRegion: CaptureRegion | null = null;
      const source = await html2canvas(target, {
        scale: captureScale,
        backgroundColor: null,
        useCORS: true,
        logging: false,
        windowWidth: captureViewport.width,
        windowHeight: captureViewport.height,
        scrollX: 0,
        scrollY: 0,
        onclone: clonedDocument => {
          const renderSurface = clonedDocument.querySelector<HTMLElement>('.browser-studio');
          if (!renderSurface) {
            throw new Error('The browser export render surface is missing from the cloned document.');
          }
          renderSurface.classList.add('browser-studio-render-surface', 'browser-studio-export-capture');
          const clonedTarget = clonedDocument.querySelector<HTMLElement>('[data-export-capture-target="true"]');
          const clonedScreen = clonedDocument.querySelector<HTMLElement>('[data-export-capture-screen="true"]');
          if (clonedTarget) {
            normalizeExportCloneDOM({
              sourceRoot: target,
              cloneRoot: clonedTarget,
              clonedDocument,
              sourceWidth,
              sourceHeight,
              frameMode: exportSettings.composition.frameMode,
              stripFrameBorderInScreenMode: false,
              ellipsisSelectors: BROWSER_ELLIPSIS_SELECTORS,
              svgTextMirrorSelectors: BROWSER_SVG_TEXT_MIRROR_SELECTORS,
              stickyHeaderRules: BROWSER_STICKY_HEADER_RULES,
              snapshot: exportSnapshot,
            });
          }

          if (clonedTarget && clonedScreen) {
            const targetBounds = clonedTarget.getBoundingClientRect();
            const screenBounds = clonedScreen.getBoundingClientRect();
            captureScreenRegion = {
              x: screenBounds.left - targetBounds.left,
              y: screenBounds.top - targetBounds.top,
              width: screenBounds.width,
              height: screenBounds.height,
            };
          }
        },
      });
      const visibleRegion = captureScreenRegion ?? {
        x: 0,
        y: 0,
        width: screen.clientWidth || screen.offsetWidth,
        height: screen.clientHeight || screen.offsetHeight,
      };
      if (!hasVisibleScenePixels(source, visibleRegion, captureScale)) {
        throw new Error('The browser scene was captured as a blank image. No PNG was exported. Please retry after the preview finishes rendering.');
      }
      const canvas = document.createElement('canvas');
      canvas.width = dimensions.width;
      canvas.height = dimensions.height;
      const context = canvas.getContext('2d');
      if (!context) throw new Error('Could not create the export canvas.');
      advertMedia = await createAdvertMediaElement(false);
      drawExportComposition(source, canvas, context, exportSettings.composition, advertMedia, exportSettings.ratio);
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
      anchor.download = project.title.toLowerCase().replace(/[^a-z0-9]+/g, '-') + '-scene-' + exportSettings.resolution + '.' + extension;
      anchor.click();
      window.setTimeout(() => URL.revokeObjectURL(downloadUrl), 30_000);
      setToast('Scene ' + exportSettings.imageFormat.toUpperCase() + ' exported · ' + dimensions.width + ' × ' + dimensions.height);
    } catch (error) {
      setToast(error instanceof Error ? error.message : 'Scene image export failed.');
    } finally {
      target.removeAttribute('data-export-capture-target');
      screen.removeAttribute('data-export-capture-screen');
      disposeExportAdvertMediaElement(advertMedia);
      setExportBusy(false);
    }
  };

  const saveCurrentBookmark = () => {
    const sourceScene = scene?.type === 'browser-menu' && scene.menuBackgroundSceneId
      ? project?.scenes.find(item => item.id === scene.menuBackgroundSceneId) ?? scene
      : scene;
    const title = sourceScene?.title || 'New Tab';
    const url = !sourceScene ? 'https://www.google.com/'
      : sourceScene.content.type === 'website' ? sourceScene.content.url
      : sourceScene.content.type === 'search-results' ? 'https://www.google.com/search?q=' + encodeURIComponent(sourceScene.content.query)
      : 'https://www.google.com/';
    setChromeBookmarks(current => current.some(item => item.url === url) ? current : [...current, { title, url }]);
    setToast('Bookmark saved: ' + title);
  };
  useEffect(() => {
    previewScrollContainerRef.current?.scrollTo({ top: 0, left: 0, behavior: 'auto' });
  }, [scene?.id, chromePage, chromeSearchOpen, menuOpen, tabSwitcherOpen]);

  const isDark = project?.config.theme === 'dark';
  const sortedScenes = useMemo(() => project?.scenes ?? [], [project?.scenes]);

  useEffect(() => {
    if (!renderMode) return;
    window.__CONVERSATION_STUDIO_PREPARE_RENDER_COMPOSITION__ = async advertAsset => {
      disposeExportAdvertMediaElement(renderAdvertMediaRef.current);
      renderAdvertMediaRef.current = null;
      if (renderAdvertObjectUrlRef.current) {
        URL.revokeObjectURL(renderAdvertObjectUrlRef.current);
        renderAdvertObjectUrlRef.current = null;
      }
      if (!advertAsset) return;

      const binary = atob(advertAsset.base64);
      const bytes = new Uint8Array(binary.length);
      for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
      const mediaBlob = new Blob([bytes], { type: advertAsset.mimeType });
      const objectUrl = URL.createObjectURL(mediaBlob);
      renderAdvertObjectUrlRef.current = objectUrl;

      if (advertAsset.kind === 'image') {
        const image = new Image();
        image.decoding = 'async';
        image.src = objectUrl;
        await image.decode();
        if (!image.naturalWidth || !image.naturalHeight) throw new Error('The Chromium advert image has invalid dimensions.');
        renderAdvertMediaRef.current = image;
        return;
      }

      const video = document.createElement('video');
      video.src = objectUrl;
      video.muted = true;
      video.loop = true;
      video.playsInline = true;
      video.preload = 'auto';
      await new Promise<void>((resolve, reject) => {
        const timeout = window.setTimeout(() => {
          cleanup();
          reject(new Error('The Chromium advert video took too long to load.'));
        }, 20_000);
        const cleanup = () => {
          window.clearTimeout(timeout);
          video.removeEventListener('loadeddata', loaded);
          video.removeEventListener('error', failed);
        };
        const loaded = () => {
          cleanup();
          resolve();
        };
        const failed = () => {
          cleanup();
          reject(new Error('Chromium could not decode the advert video. Use MP4 or WebM.'));
        };
        video.addEventListener('loadeddata', loaded, { once: true });
        video.addEventListener('error', failed, { once: true });
        video.load();
      });
      if (!video.videoWidth || !video.videoHeight || !Number.isFinite(video.duration)) {
        throw new Error('The Chromium advert video has invalid media metadata.');
      }
      renderAdvertMediaRef.current = video;
    };

    window.__CONVERSATION_STUDIO_COMPOSE_RENDER_FRAME__ = async (screenshotBase64, elapsedMs, includesDeviceFrame) => {
      const image = new Image();
      image.src = 'data:image/png;base64,' + screenshotBase64;
      await image.decode();
      const source = document.createElement('canvas');
      source.width = image.naturalWidth;
      source.height = image.naturalHeight;
      const sourceContext = source.getContext('2d');
      if (!sourceContext) throw new Error('Could not prepare Chromium screenshot composition.');
      sourceContext.drawImage(image, 0, 0);

      // Validate the browser pixels before drawing any advert or background.
      // Device mode crops validation to the phone display; screen mode validates
      // the entire screenshot because the device bezel is intentionally absent.
      let screenRegion = { x: 0, y: 0, width: source.width, height: source.height };
      if (includesDeviceFrame) {
        const device = document.querySelector<HTMLElement>('.browser-device-frame');
        const phoneScreen = device?.querySelector<HTMLElement>('.chrome-screen');
        if (!device || !phoneScreen) throw new Error('Chromium could not locate the captured phone viewport.');
        const deviceBounds = device.getBoundingClientRect();
        const screenBounds = phoneScreen.getBoundingClientRect();
        const scaleX = image.naturalWidth / Math.max(1, deviceBounds.width);
        const scaleY = image.naturalHeight / Math.max(1, deviceBounds.height);
        screenRegion = {
          x: Math.max(0, Math.round((screenBounds.left - deviceBounds.left) * scaleX)),
          y: Math.max(0, Math.round((screenBounds.top - deviceBounds.top) * scaleY)),
          width: Math.max(1, Math.min(source.width, Math.round(screenBounds.width * scaleX))),
          height: Math.max(1, Math.min(source.height, Math.round(screenBounds.height * scaleY))),
        };
      }
      const screenLeft = screenRegion.x;
      const screenTop = screenRegion.y;
      const screenWidth = Math.max(1, Math.min(source.width - screenLeft, screenRegion.width));
      const screenHeight = Math.max(1, Math.min(source.height - screenTop, screenRegion.height));
      const sample = document.createElement('canvas');
      sample.width = 48;
      sample.height = 80;
      const sampleContext = sample.getContext('2d', { willReadFrequently: true });
      if (!sampleContext || screenWidth < 1 || screenHeight < 1) {
        throw new Error('Chromium could not validate the captured phone viewport.');
      }
      sampleContext.drawImage(source, screenLeft, screenTop, screenWidth, screenHeight, 0, 0, sample.width, sample.height);
      const samplePixels = sampleContext.getImageData(0, 0, sample.width, sample.height).data;
      let foregroundPixels = 0;
      for (let pixel = 0; pixel < samplePixels.length; pixel += 4) {
        if (samplePixels[pixel] < 236 || samplePixels[pixel + 1] < 236 || samplePixels[pixel + 2] < 236) {
          foregroundPixels += 1;
          if (foregroundPixels >= 8) break;
        }
      }
      if (foregroundPixels < 8) {
        throw new Error('Chromium captured a blank phone viewport. The advert was not composed and no video frame was accepted.');
      }

      const outputSize = getExportCanvasDimensions(exportSettings.ratio, exportSettings.resolution);
      const output = document.createElement('canvas');
      output.width = outputSize.width;
      output.height = outputSize.height;
      const outputContext = output.getContext('2d');
      if (!outputContext) throw new Error('Could not prepare final Chromium export frame.');

      const advertMedia = renderAdvertMediaRef.current;
      if (advertMedia instanceof HTMLVideoElement) {
        const videoDuration = advertMedia.duration;
        const targetTime = videoDuration > 0
          ? Math.min(Math.max(0, videoDuration - 0.001), (Math.max(0, elapsedMs) / 1000) % videoDuration)
          : 0;
        if (Math.abs(advertMedia.currentTime - targetTime) > 0.025) {
          await new Promise<void>((resolve, reject) => {
            const timeout = window.setTimeout(() => {
              cleanup();
              reject(new Error('Chromium could not seek the advert video to the requested export frame.'));
            }, 5_000);
            const cleanup = () => {
              window.clearTimeout(timeout);
              advertMedia.removeEventListener('seeked', seeked);
              advertMedia.removeEventListener('error', failed);
            };
            const seeked = () => {
              cleanup();
              resolve();
            };
            const failed = () => {
              cleanup();
              reject(new Error('Chromium failed while decoding an advert video frame.'));
            };
            advertMedia.addEventListener('seeked', seeked, { once: true });
            advertMedia.addEventListener('error', failed, { once: true });
            advertMedia.currentTime = targetTime;
          });
        }
        // The video is intentionally paused and sampled by seeking. Waiting for
        // requestVideoFrameCallback here can block forever when no new playback
        // frame is submitted (for example, at the first frame at time zero).
        await new Promise<void>(resolve => window.requestAnimationFrame(() => window.requestAnimationFrame(() => resolve())));
      }

      const compositionSettings = project?.config.showDeviceFrame
        ? exportSettings.composition
        : { ...exportSettings.composition, frameMode: 'screen' as const };
      drawExportComposition(source, output, outputContext, compositionSettings, advertMedia, exportSettings.ratio);
      return output.toDataURL('image/png').split(',')[1] ?? '';
    };

    return () => {
      delete window.__CONVERSATION_STUDIO_PREPARE_RENDER_COMPOSITION__;
      delete window.__CONVERSATION_STUDIO_COMPOSE_RENDER_FRAME__;
      disposeExportAdvertMediaElement(renderAdvertMediaRef.current);
      renderAdvertMediaRef.current = null;
      if (renderAdvertObjectUrlRef.current) {
        URL.revokeObjectURL(renderAdvertObjectUrlRef.current);
        renderAdvertObjectUrlRef.current = null;
      }
    };
  }, [renderMode, exportSettings]);

  if (!project || !scene) return <section className={`browser-studio${mobilePanelOpen ? ' mobile-panel-open' : ''}`}><div className="browser-studio-empty">Preparing browser studio…</div></section>;

  // Tab Overview is a real scene with its own editable content. Its source-scene
  // reference is navigation context only; resolving it here replaces the overview
  // with the source page (commonly Chrome New Tab) before the renderer can display it.
  const previewScene = scene.type === 'browser-menu' && scene.menuBackgroundSceneId
    ? project.scenes.find(item => item.id === scene.menuBackgroundSceneId) ?? scene
    : scene;
  const previewContent = previewScene.content;
  const tabOverviewContent = previewContent.type === 'tab-overview' ? previewContent : null;
  const liveAutocompleteQuery = previewContent.type === 'live-search-autocomplete'
    ? (playing || sceneProgress > 0
      ? getTypewriterVisibleText(previewContent.query, (sceneProgress / 100) * previewScene.durationMs)
      : previewContent.query)
    : '';
  const showLiveAutocompleteCaret = previewContent.type === 'live-search-autocomplete'
    && (playing || sceneProgress > 0)
    && liveAutocompleteQuery.length < previewContent.query.length;
  const liveAutocompleteSuggestions = previewContent.type === 'live-search-autocomplete'
    ? getLiveAutocompleteSuggestions(
        liveAutocompleteQuery,
        previewContent.suggestions,
        project.config.searchSuggestions,
      )
    : [];

  return <section className={renderMode ? 'browser-studio browser-studio-render-surface' : 'browser-studio'} data-render-surface={renderMode ? 'true' : undefined}>
    <header className="browser-studio-header">
      <div className="browser-studio-title">
        <button className="browser-icon-button" aria-label="Show saved browser simulations" onClick={() => setShowSaved(value => !value)}><ArrowLeft size={17}/></button>
        <div><span>GOOGLE SEARCH STUDIO</span><input aria-label="Browser project title" value={project.title} maxLength={120} onChange={event => updateProject(current => ({ ...current, title: event.target.value, updatedAt: new Date().toISOString() }))}/></div>
      </div>
      <div className="browser-studio-actions">
        <span className="browser-save-indicator"><i/> {syncState === 'syncing' ? 'Syncing…' : syncState === 'saved' ? 'Saved to account' : syncState === 'error' ? 'Local copy · sync issue' : 'Saved locally'}</span>
        <button className="browser-secondary-button" disabled={exportBusy} onClick={() => {
          if (playing) {
            setPlaying(false);
            return;
          }
          if (sceneProgress >= 100) {
            playbackElapsedRef.current = 0;
            actionRuntimeRef.current = createBrowserActionRuntimeState(scene.id);
            setSceneProgress(0);
            resetPreviewScrollPosition();
          } else if (sceneProgress === 0) {
            playbackElapsedRef.current = 0;
            resetPreviewScrollPosition();
          }
          setPlaying(true);
        }}>{playing ? 'Pause' : 'Preview'} <span>▶</span></button>
        <button className="browser-primary-button" onClick={() => { const blob = new Blob([JSON.stringify(project, null, 2)], { type: 'application/json' }); const url = URL.createObjectURL(blob); const anchor = document.createElement('a'); anchor.href = url; anchor.download = project.title.toLowerCase().replace(/[^a-z0-9]+/g, '-') + '.json'; anchor.click(); URL.revokeObjectURL(url); }}>Export JSON</button>
      </div>
    </header>

    {showSaved ? <div className="browser-saved-panel">
      <div className="browser-panel-heading"><div><h2>Browser simulations</h2><p>{!cloudReady ? <span className="skeleton skeleton-inline skeleton-w-lg" aria-hidden="true"/> : firebaseSession ? "Your browser simulations · synced to your account" : "Your locally saved Google Search projects"}</p></div><button className="browser-primary-button" onClick={createProject}><Plus size={15}/> New simulation</button></div>
      <div className="browser-saved-grid">{projects.map(item => <button key={item.id} className={item.id === projectId ? 'browser-saved-card active' : 'browser-saved-card'} onClick={() => openProject(item.id)}><span className="browser-saved-icon"><Globe size={20}/></span><b>{item.title}</b><small>{item.scenes.length} scenes · Updated {new Date(item.updatedAt).toLocaleDateString()}</small></button>)}</div>
    </div> : <>
      <nav className="browser-editor-tabs" aria-label="Browser editor sections">
        {([['scenes','Scenes'],['content','Content'],['actions','Timeline'],['browser','Browser'],['appearance','Appearance'],['export','Export']] as const).map(([id,label]) => <button key={id} className={tab === id ? 'active' : ''} aria-controls="browser-editor-panel" aria-expanded={tab === id && mobilePanelOpen} onClick={() => { setTab(id); setMobilePanelOpen(current => tab === id ? !current : true); }}>{label}</button>)}
      </nav>
      <div className={`browser-editor-layout${mobilePanelOpen ? ' mobile-panel-open' : ''}`}>
        {mobilePanelOpen && <button type="button" className="browser-mobile-panel-backdrop" aria-label="Dismiss editor backdrop" onClick={() => setMobilePanelOpen(false)} />}
        <aside className="browser-editor-panel" id="browser-editor-panel">
          <button type="button" className="browser-mobile-panel-close" aria-label="Close editor modal" onClick={() => setMobilePanelOpen(false)}><X size={18}/></button>
          {tab === 'scenes' && <>
            <div className="browser-panel-heading"><div><h2>Scenes</h2><p>{project.scenes.length} scenes in this simulation</p></div><button className="browser-icon-button" aria-label="Add scene" onClick={() => addScene('search-results')}><Plus size={17}/></button></div>
            <div className="browser-scene-list">{sortedScenes.map((item,index) => <div key={item.id} data-scene-id={item.id} role="button" tabIndex={0} draggable onDragStart={event => { setDraggedSceneId(item.id); event.dataTransfer.effectAllowed = 'move'; event.dataTransfer.setData('text/plain', item.id); }} onDragOver={event => { event.preventDefault(); event.dataTransfer.dropEffect = 'move'; }} onDrop={event => { event.preventDefault(); const sourceId = draggedSceneId || event.dataTransfer.getData('text/plain'); moveScene(sourceId,item.id); setDraggedSceneId(null); }} onDragEnd={() => setDraggedSceneId(null)} className={`${item.id === scene.id ? 'browser-scene-row active' : 'browser-scene-row'}${draggedSceneId === item.id ? ' dragging' : ''}`} onClick={() => selectScene(item.id)} onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); selectScene(item.id); } }}><span className="browser-scene-drag-handle" aria-hidden="true"><GripVertical size={15}/></span><span>{String(index + 1).padStart(2,'0')}</span><div><b>{item.title}</b><small>{item.type.replaceAll('-', ' ')}</small></div><span className="browser-scene-actions"><button type="button" aria-label={`Move scene ${item.title} up`} disabled={index === 0} onClick={event => { event.stopPropagation(); moveScene(item.id,project.scenes[index - 1]?.id ?? item.id); }}><ArrowUp size={13}/></button><button type="button" aria-label={`Move scene ${item.title} down`} disabled={index === project.scenes.length - 1} onClick={event => { event.stopPropagation(); moveScene(item.id,project.scenes[index + 1]?.id ?? item.id); }}><ArrowDown size={13}/></button><button type="button" aria-label={`Delete scene ${item.title}`} disabled={project.scenes.length <= 1} onClick={event => { event.stopPropagation(); removeScene(item.id); }}><Trash2 size={14}/></button></span></div>)}</div>
            <div className="browser-add-scene"><label>ADD A SCENE</label>{(['new-tab','search-entry','live-search-autocomplete','search-home','search-results','image-search','browser-menu','tab-overview','history','bookmarks','website'] as const).map(type => <button key={type} onClick={() => addScene(type)}><Plus size={13}/>{type.replaceAll('-', ' ')}</button>)}</div>
          </>}
          {tab === 'content' && <>
            <div className="browser-panel-heading"><div><h2>Scene content</h2><p>Edit the selected browser screen</p></div></div>
            <div className="browser-form-field"><label>SCENE TITLE</label><input value={scene.title} onChange={event => updateScene(current => ({ ...current, title: event.target.value }))}/></div>
            <div className="browser-form-field"><label>SCENE DURATION · {(scene.durationMs/1000).toFixed(1)}s</label><input type="range" min={scrollBehavior?.enabled ? scrollBehavior.durationMs : 500} max="30000" step="500" value={scene.durationMs} onChange={event => updateScene(current => ({ ...current, durationMs: Number(event.target.value) }))}/></div>
            
{activeContent?.type === 'tab-overview' && <>
              <section className="browser-content-section">
                <div className="browser-content-section-head">
                  <div><b>OPEN TABS & THUMBNAILS</b><small>Edit tab names, favicon images, order, and the scene shown in each thumbnail.</small></div>
                  <button type="button" className="browser-mini-button" disabled={project.config.tabs.length >= 20} onClick={() => createBrowserTab('new-tab', undefined, false, true)}><Plus size={13}/> Add tab</button>
                </div>
                {project.config.tabs.map((tabItem, index) => {
                  const linkedScene = project.scenes.find(candidate => candidate.id === tabItem.sceneId);
                  return <div className="browser-edit-item" key={tabItem.id}>
                    <div className="browser-edit-item-head">
                      <b>Tab {index + 1}</b>
                      <div className="browser-edit-item-actions">
                        <button type="button" className="browser-order-button" aria-label={"Move tab " + tabItem.title + " up"} disabled={index === 0} onClick={() => updateProject(current => {
                          const tabs = [...current.config.tabs];
                          [tabs[index - 1], tabs[index]] = [tabs[index], tabs[index - 1]];
                          return { ...current, updatedAt: new Date().toISOString(), config: { ...current.config, tabs } };
                        })}><ArrowUp size={12}/></button>
                        <button type="button" className="browser-order-button" aria-label={"Move tab " + tabItem.title + " down"} disabled={index === project.config.tabs.length - 1} onClick={() => updateProject(current => {
                          const tabs = [...current.config.tabs];
                          [tabs[index], tabs[index + 1]] = [tabs[index + 1], tabs[index]];
                          return { ...current, updatedAt: new Date().toISOString(), config: { ...current.config, tabs } };
                        })}><ArrowDown size={12}/></button>
                        <button type="button" className="browser-remove-button" aria-label={"Close tab " + tabItem.title} disabled={project.config.tabs.length <= 1} onClick={() => updateProject(current => {
                          if (current.config.tabs.length <= 1) return current;
                          const tabs = current.config.tabs.filter(item => item.id !== tabItem.id);
                          const nextActive = current.config.activeTabId === tabItem.id
                            ? tabs[Math.max(0, index - 1)] ?? tabs[0]
                            : tabs.find(item => item.id === current.config.activeTabId) ?? tabs[0];
                          return { ...current, updatedAt: new Date().toISOString(), config: { ...current.config, tabs, activeTabId: nextActive.id } };
                        })}><Trash2 size={13}/></button>
                      </div>
                    </div>
                    <div className="browser-form-field"><label>TAB TITLE</label><input aria-label={"Tab title " + (index + 1)} maxLength={120} value={tabItem.title} onChange={event => updateProject(current => ({ ...current, updatedAt: new Date().toISOString(), config: { ...current.config, tabs: current.config.tabs.map(item => item.id === tabItem.id ? { ...item, title: event.target.value || 'Untitled tab' } : item) } }))}/></div>
                    <div className="browser-form-field"><label>THUMBNAIL CONTENT / SCENE</label><select aria-label={"Tab scene " + (index + 1)} value={tabItem.sceneId} onChange={event => updateProject(current => ({ ...current, updatedAt: new Date().toISOString(), config: { ...current.config, tabs: current.config.tabs.map(item => item.id === tabItem.id ? { ...item, sceneId: event.target.value } : item) } }))}>{project.scenes.filter(candidate => candidate.type !== 'tab-overview' && candidate.type !== 'browser-menu').map(candidate => <option key={candidate.id} value={candidate.id}>{candidate.title} · {candidate.type.replaceAll('-', ' ')}</option>)}</select><small>Choose the scene whose content should appear inside this tab card.</small></div>
                    <ImageUploadField label="TAB FAVICON" value={tabItem.favicon} previewUrl={resolveImageSource(tabItem.favicon)} onUpload={uploadBrowserImage} onChange={favicon => updateProject(current => ({ ...current, updatedAt: new Date().toISOString(), config: { ...current.config, tabs: current.config.tabs.map(item => item.id === tabItem.id ? { ...item, favicon } : item) } }))}/>
                    {linkedScene && <div className="browser-edit-item-hint"><span>Thumbnail source: {linkedScene.title}</span><button type="button" className="browser-mini-button" onClick={() => { setActiveSceneId(linkedScene.id); setTab('content'); setSceneProgress(0); }}>Edit thumbnail scene</button></div>}
                  </div>;
                })}
              </section>
              <section className="browser-content-section">
                <div className="browser-content-section-head"><div><b>LAYOUT & STRUCTURE</b><small>Control the overall composition of the tab switcher</small></div></div>
                <div className="browser-form-field"><label>DEFAULT VIEW</label><select value={activeContent.layout} onChange={event => { const layout = event.target.value as 'grid' | 'list'; setTabOverviewLayout(layout); updateTabOverview({ layout }); }}><option value="grid">Grid cards</option><option value="list">Compact list</option></select></div>
                <div className="browser-form-field"><label>GRID COLUMNS · {activeContent.columns}</label><input type="range" min="1" max="4" step="1" value={activeContent.columns} disabled={activeContent.layout !== 'grid'} onChange={event => updateTabOverview({ columns: Number(event.target.value) })}/></div>
                <div className="browser-form-field"><label>CARD MINIMUM HEIGHT · {activeContent.cardMinHeight}px</label><input type="range" min="100" max="360" step="10" value={activeContent.cardMinHeight} onChange={event => updateTabOverview({ cardMinHeight: Number(event.target.value) })}/></div>
                <div className="browser-form-field"><label>THUMBNAIL HEIGHT · {activeContent.thumbnailHeight}px</label><input type="range" min="40" max="240" step="10" value={activeContent.thumbnailHeight} onChange={event => updateTabOverview({ thumbnailHeight: Number(event.target.value) })}/></div>
                <div className="browser-form-field"><label>CARD CONTENT PADDING · {activeContent.cardPadding}px</label><input type="range" min="0" max="32" step="2" value={activeContent.cardPadding} onChange={event => updateTabOverview({ cardPadding: Number(event.target.value) })}/></div>
                <div className="browser-form-field"><label>TAB TITLE SIZE · {activeContent.titleFontSize}px</label><input type="range" min="9" max="24" step="1" value={activeContent.titleFontSize} onChange={event => updateTabOverview({ titleFontSize: Number(event.target.value) })}/></div>
                <div className="browser-form-field"><label>TOOLBAR HEIGHT · {activeContent.toolbarHeight}px</label><input type="range" min="40" max="120" step="2" value={activeContent.toolbarHeight} onChange={event => updateTabOverview({ toolbarHeight: Number(event.target.value) })}/></div>
                <div className="browser-form-field"><label>SEARCH HEIGHT · {activeContent.searchHeight}px</label><input type="range" min="36" max="80" step="2" value={activeContent.searchHeight} onChange={event => updateTabOverview({ searchHeight: Number(event.target.value) })}/></div>
                <div className="browser-form-field"><label>SEARCH CORNER RADIUS · {activeContent.searchRadius}px</label><input type="range" min="0" max="40" step="2" value={activeContent.searchRadius} onChange={event => updateTabOverview({ searchRadius: Number(event.target.value) })}/></div>
                <div className="browser-form-field"><label>CARD SPACING · {activeContent.cardGap}px</label><input type="range" min="0" max="40" step="2" value={activeContent.cardGap} onChange={event => updateTabOverview({ cardGap: Number(event.target.value) })}/></div>
                <div className="browser-form-field"><label>HORIZONTAL PADDING · {activeContent.horizontalPadding}px</label><input type="range" min="0" max="48" step="2" value={activeContent.horizontalPadding} onChange={event => updateTabOverview({ horizontalPadding: Number(event.target.value) })}/></div>
                <div className="browser-form-field"><label>CARD CORNER RADIUS · {activeContent.cardRadius}px</label><input type="range" min="0" max="40" step="2" value={activeContent.cardRadius} onChange={event => updateTabOverview({ cardRadius: Number(event.target.value) })}/></div>
              </section>
              <section className="browser-content-section">
                <div className="browser-content-section-head"><div><b>HEADER & COPY</b><small>Customize the labels and supporting text</small></div></div>
                <label className="browser-toggle"><input type="checkbox" checked={activeContent.showHeading} onChange={event => updateTabOverview({ showHeading: event.target.checked })}/> Show custom heading</label>
                {activeContent.showHeading && <>
                  <div className="browser-form-field"><label>HEADING</label><input maxLength={120} value={activeContent.heading} onChange={event => updateTabOverview({ heading: event.target.value })}/></div>
                  <div className="browser-form-field"><label>DESCRIPTION</label><textarea rows={2} maxLength={240} value={activeContent.description} onChange={event => updateTabOverview({ description: event.target.value })}/></div>
                </>}
                <div className="browser-form-field"><label>NEW TAB LABEL</label><input maxLength={40} value={activeContent.newTabLabel} onChange={event => updateTabOverview({ newTabLabel: event.target.value })}/></div>
                <div className="browser-form-field"><label>NEW GROUP LABEL</label><input maxLength={40} value={activeContent.newGroupLabel} onChange={event => updateTabOverview({ newGroupLabel: event.target.value })}/></div>
                <div className="browser-form-field"><label>SEARCH PLACEHOLDER</label><input maxLength={100} value={activeContent.searchPlaceholder} onChange={event => updateTabOverview({ searchPlaceholder: event.target.value })}/></div>
                <div className="browser-form-field"><label>EMPTY STATE TITLE</label><input maxLength={120} value={activeContent.emptyTitle} onChange={event => updateTabOverview({ emptyTitle: event.target.value })}/></div>
                <div className="browser-form-field"><label>EMPTY STATE DESCRIPTION</label><textarea rows={2} maxLength={240} value={activeContent.emptyDescription} onChange={event => updateTabOverview({ emptyDescription: event.target.value })}/></div>
              </section>
              <section className="browser-content-section">
                <div className="browser-content-section-head"><div><b>VISIBLE ELEMENTS</b><small>Choose exactly which controls and tab details appear</small></div></div>
                {([
                  ['showNewTabButton','New tab button'],['showNewGroupButton','New group button'],['showViewToggle','Grid/list switcher'],['showMenuButton','Options menu'],['showSearch','Search field'],['showGroupHeaders','Tab group headings'],['showGroupCounts','Group tab counts'],['showTabTitles','Tab titles'],['showFavicons','Tab favicons'],['showTabUrls','Website URLs'],['showThumbnails','Page thumbnails'],['showCloseButtons','Close buttons'],['showIncognitoBadge','Incognito label'],['showActiveIndicator','Active tab highlight'],['showFooter','Tab count footer'],
                ] as const).map(([key,label]) => <label className="browser-toggle" key={key}><input type="checkbox" checked={activeContent[key]} onChange={event => { updateTabOverview({ [key]: event.target.checked } as Partial<Extract<BrowserScene['content'], { type: 'tab-overview' }>>); if (key === 'showSearch' && !event.target.checked) setTabOverviewQuery(''); }}/>{label}</label>)}
              </section>
              <section className="browser-content-section">
                <div className="browser-content-section-head"><div><b>COLORS</b><small>Set the palette for this Tab Overview scene only</small></div></div>
                {([
                  ['backgroundColor','Screen background'],['cardColor','Tab card'],['activeCardColor','Active tab card'],['accentColor','Selection accent'],['textColor','Text'],['searchBackgroundColor','Search field'],
                ] as const).map(([key,label]) => <div className="browser-form-field browser-color-field" key={key}><label>{label.toUpperCase()}</label><div><input type="color" aria-label={label} value={activeContent[key]} onChange={event => updateTabOverview({ [key]: event.target.value } as Partial<Extract<BrowserScene['content'], { type: 'tab-overview' }>>)}/><input aria-label={label + ' hex value'} value={activeContent[key]} maxLength={7} onChange={event => { if (/^#[0-9a-f]{6}$/i.test(event.target.value)) updateTabOverview({ [key]: event.target.value }); }}/></div></div>)}
              </section>
            </>}
            {(scene.type === 'search-results' || scene.type === 'image-search' || scene.type === 'website') && scrollBehavior && <section className="browser-content-section browser-scroll-settings">
              <div className="browser-content-section-head"><div><b>AUTOMATED SCROLL</b><small>Control how long the page scrolls during Preview</small></div></div>
              <label className="browser-toggle"><input type="checkbox" checked={scrollBehavior.enabled} onChange={event => updateScrollBehavior({ enabled: event.target.checked })}/> Enable automatic scrolling</label>
              <div className="browser-form-field"><label>SCROLL DURATION · {(scrollBehavior.durationMs/1000).toFixed(0)}s</label><input type="range" min="1000" max="30000" step="1000" value={scrollBehavior.durationMs} disabled={!scrollBehavior.enabled} onChange={event => updateScrollBehavior({ durationMs: Number(event.target.value) })}/><small>Scrolling runs for the full selected duration. {scene.type === 'website' ? 'Website pages stop naturally at the bottom.' : 'If results reach the bottom first, they can continue loading until the duration finishes.'}</small></div>
              {scene.type !== 'website' && <div className="browser-form-field"><label>WHEN THE PAGE REACHES THE BOTTOM</label><select value={scrollBehavior.onEnd} disabled={!scrollBehavior.enabled} onChange={event => updateScrollBehavior({ onEnd: event.target.value as 'load-more' | 'stop' })}><option value="load-more">Continue loading more results</option><option value="stop">Stop at the bottom</option></select></div>}
            </section>}
            {activeContent?.type === 'search-entry' && <section className="browser-content-section"><div className="browser-content-section-head"><div><b>SEARCH HISTORY</b><small>{activeContent.history.length} of 50 entries · shown before typing</small></div><button className="browser-mini-button" onClick={addSearchHistoryItem} disabled={activeContent.history.length >= 50}><Plus size={13}/> Add history item</button></div>{activeContent.history.map((item,index) => <div className="browser-edit-item" key={`search-history-${index}`}><div className="browser-edit-item-head"><b>History item {index + 1}</b><div className="browser-edit-item-actions"><button className="browser-order-button" aria-label={`Move history item ${index + 1} up`} disabled={index === 0} onClick={() => moveSearchHistoryItem(index,-1)}><ArrowUp size={12}/></button><button className="browser-order-button" aria-label={`Move history item ${index + 1} down`} disabled={index === activeContent.history.length - 1} onClick={() => moveSearchHistoryItem(index,1)}><ArrowDown size={12}/></button><button className="browser-remove-button" aria-label={`Remove history item ${index + 1}`} onClick={() => removeSearchHistoryItem(index)}><Trash2 size={13}/></button></div></div><div className="browser-form-field"><label>SEARCH TEXT</label><input aria-label={`Search history item ${index + 1}`} maxLength={300} value={item} onChange={event => updateSearchHistoryItem(index,event.target.value)}/></div></div>)}</section>}
             {activeContent?.type === 'live-search-autocomplete' && <>
              <div className="browser-form-field"><label>SEARCH QUERY</label><input value={activeContent.query} onChange={event => updateScene(current => current.content.type === 'live-search-autocomplete' ? ({ ...current, content: { ...current.content, query: event.target.value } }) : current)}/></div>
              <section className="browser-content-section"><div className="browser-content-section-head"><div><b>AUTOCOMPLETE SUGGESTIONS</b><small>{activeContent.suggestions.length} of 50 suggestions · shown in this scene</small></div><button className="browser-mini-button" onClick={addAutocompleteSuggestion} disabled={activeContent.suggestions.length >= 50}><Plus size={13}/> Add suggestion</button></div>{activeContent.suggestions.map((item,index) => <div className="browser-edit-item" key={`autocomplete-${index}`}><div className="browser-edit-item-head"><b>Suggestion {index + 1}</b><div className="browser-edit-item-actions"><button className="browser-order-button" aria-label={`Move autocomplete suggestion ${index + 1} up`} disabled={index === 0} onClick={() => moveAutocompleteSuggestion(index,-1)}><ArrowUp size={12}/></button><button className="browser-order-button" aria-label={`Move autocomplete suggestion ${index + 1} down`} disabled={index === activeContent.suggestions.length - 1} onClick={() => moveAutocompleteSuggestion(index,1)}><ArrowDown size={12}/></button><button className="browser-remove-button" aria-label={`Remove autocomplete suggestion ${index + 1}`} onClick={() => removeAutocompleteSuggestion(index)}><Trash2 size={13}/></button></div></div><div className="browser-form-field"><label>SUGGESTION TEXT</label><input aria-label={`Autocomplete suggestion ${index + 1}`} maxLength={300} value={item} onChange={event => updateAutocompleteSuggestion(index,event.target.value)}/></div></div>)}</section>
            </>}
             {activeContent?.type === 'search-home' && <div className="browser-form-field"><label>SEARCH QUERY</label><input value={activeContent.query} onChange={event => updateScene(current => current.content.type === 'search-home' ? ({ ...current, content: { ...current.content, query: event.target.value } }) : current)}/></div>}
            {activeContent?.type === 'search-results' && <>
              <div className="browser-form-field"><label>SEARCH QUERY</label><input value={activeContent.query} onChange={event => updateScene(current => current.content.type === 'search-results' ? ({ ...current, content: { ...current.content, query: event.target.value } }) : current)}/></div>
              <div className="browser-form-field"><label>AI OVERVIEW</label><textarea rows={5} value={activeContent.aiOverview.answer} onChange={event => updateScene(current => current.content.type === 'search-results' ? ({ ...current, content: { ...current.content, aiOverview: { ...current.content.aiOverview, answer: event.target.value } } }) : current)}/></div>              <label className="browser-toggle"><input type="checkbox" checked={activeContent.aiOverview.enabled} onChange={event => updateScene(current => current.content.type === 'search-results' ? ({ ...current, content: { ...current.content, aiOverview: { ...current.content.aiOverview, enabled: event.target.checked } } }) : current)}/> Show AI Overview</label>

              <section className="browser-content-section"><div className="browser-content-section-head"><div><b>ORGANIC SEARCH RESULTS</b><small>{activeContent.results.length} of 50 · each result is editable</small></div><button className="browser-mini-button" disabled={activeContent.results.length>=50} onClick={()=>updateScene(current=>current.content.type==='search-results'&&current.content.results.length<50?({...current,content:{...current.content,results:[...current.content.results,{id:uid(),siteName:'Website',url:'https://example.com',title:'New search result',snippet:'Write a search result description.',sponsored:false}]}}):current)}><Plus size={13}/> Add result</button></div>
                 {activeContent.results.map((result,index)=><div className="browser-edit-item" key={result.id}><div className="browser-edit-item-head"><b>Result {index+1}</b><button className="browser-remove-button" disabled={activeContent.results.length<=1} onClick={()=>updateScene(current=>current.content.type==='search-results'?({...current,content:{...current.content,results:current.content.results.filter(item=>item.id!==result.id)}}):current)}><Trash2 size={13}/></button></div>
                   {([['SITE NAME','siteName'],['WEBSITE URL','url'],['RESULT TITLE','title']] as const).map(([label,key])=><div className="browser-form-field" key={key}><label>{label}</label><input value={result[key]||''} onChange={event=>updateScene(current=>current.content.type==='search-results'?({...current,content:{...current.content,results:current.content.results.map(item=>item.id===result.id?{...item,[key]:event.target.value||undefined}:item)}}):current)}/></div>)}
                   <ImageUploadField label="FAVICON" value={result.favicon} previewUrl={resolveImageSource(result.favicon)} onUpload={uploadBrowserImage} onChange={value=>updateScene(current=>current.content.type==='search-results'?({...current,content:{...current.content,results:current.content.results.map(item=>item.id===result.id?{...item,favicon:value}:item)}}):current)}/>
                   <ImageUploadField label="RESULT THUMBNAIL" value={result.thumbnail} previewUrl={resolveImageSource(result.thumbnail)} onUpload={uploadBrowserImage} onChange={value=>updateScene(current=>current.content.type==='search-results'?({...current,content:{...current.content,results:current.content.results.map(item=>item.id===result.id?{...item,thumbnail:value}:item)}}):current)}/>
                   <div className="browser-form-field"><label>DESCRIPTION / SNIPPET</label><textarea rows={3} value={result.snippet} onChange={event=>updateScene(current=>current.content.type==='search-results'?({...current,content:{...current.content,results:current.content.results.map(item=>item.id===result.id?{...item,snippet:event.target.value}:item)}}):current)}/></div>
                   <label className="browser-toggle"><input type="checkbox" checked={result.sponsored} onChange={event=>updateScene(current=>current.content.type==='search-results'?({...current,content:{...current.content,results:current.content.results.map(item=>item.id===result.id?{...item,sponsored:event.target.checked}:item)}}):current)}/> Sponsored result</label>
                 </div>)}
               </section>
                        <section className="browser-content-section">
                <div className="browser-content-section-head"><div><b>RESULT PAGE SECTIONS</b><small>{activeContent.sections.length} modules · saved in display order</small></div><button className="browser-mini-button" onClick={() => updateScene(current => current.content.type === 'search-results' && current.content.sections.length < 20 ? ({...current,content:{...current.content,sections:[...current.content.sections,{id:uid(),type:'people-also-ask',enabled:true,title:'People also ask',items:[{question:'Add a question',answer:'Add an answer'}]}]}}) : current)} disabled={activeContent.sections.length>=20}><Plus size={13}/> Add module</button></div>
                {activeContent.sections.map((section,index)=><div className="browser-edit-item" key={section.id}>
                  <div className="browser-edit-item-head"><b>{index+1}. {section.title||section.type}</b><div className="browser-edit-item-actions"><button className="browser-order-button" disabled={index===0} onClick={()=>updateScene(current=>current.content.type==='search-results'?({...current,content:{...current.content,sections:current.content.sections.map((item,i,a)=>i===index?a[index-1]:i===index-1?a[index]:item)}}):current)}><ArrowUp size={12}/></button><button className="browser-order-button" disabled={index===activeContent.sections.length-1} onClick={()=>updateScene(current=>current.content.type==='search-results'?({...current,content:{...current.content,sections:current.content.sections.map((item,i,a)=>i===index?a[index+1]:i===index+1?a[index]:item)}}):current)}><ArrowDown size={12}/></button><button className="browser-remove-button" onClick={()=>updateScene(current=>current.content.type==='search-results'?({...current,content:{...current.content,sections:current.content.sections.filter(item=>item.id!==section.id)}}):current)}><Trash2 size={13}/></button></div></div>
                  <label className="browser-toggle"><input type="checkbox" checked={section.enabled} onChange={event=>updateScene(current=>current.content.type==='search-results'?({...current,content:{...current.content,sections:current.content.sections.map(item=>item.id===section.id?{...item,enabled:event.target.checked}:item)}}):current)}/> Show module</label>
                  <div className="browser-form-field"><label>MODULE TYPE</label><select value={section.type} onChange={event=>updateScene(current=>current.content.type==='search-results'?({...current,content:{...current.content,sections:current.content.sections.map(item=>item.id===section.id?{...item,type:event.target.value as typeof item.type}:item)}}):current)}>{[['people-also-ask','People also ask'],['images','Images'],['videos','Short videos'],['related-searches','Related searches'],['products','Products'],['featured-snippet','Featured snippet'],['knowledge-panel','Knowledge panel']].map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></div>
                  <div className="browser-form-field"><label>MODULE TITLE</label><input value={section.title} onChange={event=>updateScene(current=>current.content.type==='search-results'?({...current,content:{...current.content,sections:current.content.sections.map(item=>item.id===section.id?{...item,title:event.target.value}:item)}}):current)}/></div>
                   {(['images','videos','products'].includes(section.type) ? <>
                    <div className="browser-content-section-head"><div><b>{section.type === 'images' ? 'IMAGE CARDS' : section.type === 'videos' ? 'VIDEO CARDS' : 'PRODUCT CARDS'}</b><small>{section.items.length} of 30 cards · editable and reorderable</small></div><button className="browser-mini-button" disabled={section.items.length>=30} onClick={()=>addSearchSectionItem(section.id,section.type)}><Plus size={13}/> Add card</button></div>
                    <div className="browser-serp-image-editors">{section.items.map((item,itemIndex) => {
                    const field = section.type === 'videos' ? 'thumbnail' : 'image';
                    return <div className="browser-edit-item" key={section.id+'-item-'+itemIndex}>
                      <div className="browser-edit-item-head"><b>{section.type === 'images' ? 'Image' : section.type === 'videos' ? 'Video' : 'Product'} {itemIndex+1}</b><div className="browser-edit-item-actions"><button className="browser-order-button" aria-label="Move card up" disabled={itemIndex===0} onClick={()=>moveSearchSectionItem(section.id,itemIndex,-1)}><ArrowUp size={12}/></button><button className="browser-order-button" aria-label="Move card down" disabled={itemIndex===section.items.length-1} onClick={()=>moveSearchSectionItem(section.id,itemIndex,1)}><ArrowDown size={12}/></button><button className="browser-remove-button" aria-label="Remove card" onClick={()=>removeSearchSectionItem(section.id,itemIndex)}><Trash2 size={13}/></button></div></div>
                      <ImageUploadField label={section.type === 'videos' ? 'VIDEO THUMBNAIL' : 'CARD IMAGE'} value={item[field]} previewUrl={resolveImageSource(item[field])} onUpload={uploadBrowserImage} onChange={value=>updateSearchSectionItem(section.id,itemIndex,{[field]:value||''})}/>
                      <div className="browser-form-field"><label>TITLE</label><input value={item.title||''} onChange={event=>updateSearchSectionItem(section.id,itemIndex,{title:event.target.value})}/></div>
                      <div className="browser-form-field"><label>{section.type === 'products' ? 'MERCHANT' : 'SOURCE'}</label><input value={item.source||''} onChange={event=>updateSearchSectionItem(section.id,itemIndex,{source:event.target.value})}/></div>
                      {section.type === 'videos' && <div className="browser-form-field"><label>DURATION</label><input value={item.duration||''} onChange={event=>updateSearchSectionItem(section.id,itemIndex,{duration:event.target.value})}/></div>}
                      {section.type === 'products' && <div className="browser-form-field"><label>PRICE</label><input value={item.price||''} onChange={event=>updateSearchSectionItem(section.id,itemIndex,{price:event.target.value})}/></div>}
                    </div>;
                  })}</div>
                  </> : null)}
                  {section.type === 'knowledge-panel' && <div className="browser-serp-image-editors">{section.items.map((item,itemIndex)=><div className="browser-edit-item" key={section.id+'-knowledge-'+itemIndex}>
                    <b>Knowledge panel image</b>
                    <ImageUploadField label="PANEL IMAGE" value={item.image} previewUrl={resolveImageSource(item.image)} onUpload={uploadBrowserImage} onChange={value=>updateSearchSectionItem(section.id,itemIndex,{image:value||''})}/>
                    <div className="browser-form-field"><label>HEADING</label><input value={item.heading||''} onChange={event=>updateSearchSectionItem(section.id,itemIndex,{heading:event.target.value})}/></div>
                    <div className="browser-form-field"><label>DESCRIPTION</label><textarea rows={2} value={item.description||''} onChange={event=>updateSearchSectionItem(section.id,itemIndex,{description:event.target.value})}/></div>
                  </div>)}</div>}
                  {!['images','videos','products','knowledge-panel'].includes(section.type) && <div className="browser-form-field"><label>ITEMS (JSON ARRAY)</label><textarea rows={5} defaultValue={JSON.stringify(section.items,null,2)} key={section.id+JSON.stringify(section.items)} onBlur={event=>{try{const items=JSON.parse(event.currentTarget.value);if(!Array.isArray(items)||items.some(item=>!item||typeof item!=='object'||Array.isArray(item)||Object.values(item).some(value=>typeof value!=='string')))throw new Error();updateScene(current=>current.content.type==='search-results'?({...current,content:{...current.content,sections:current.content.sections.map(item=>item.id===section.id?{...item,items}:item)}}):current)}catch{setToast('Invalid JSON. Use an array of objects with text values.')}}}/></div>}
                </div>)}
              </section>
  </>}

            {activeContent?.type === 'image-search' && <>
              <div className="browser-form-field"><label>SEARCH QUERY</label><input maxLength={500} value={activeContent.query} onChange={event=>updateScene(current=>current.content.type==='image-search'?({...current,content:{...current.content,query:event.target.value}}):current)}/></div>
              <section className="browser-content-section">
                <div className="browser-content-section-head"><div><b>SPONSORED PRODUCTS</b><small>{activeContent.sponsoredProducts.length} of 50 product cards · horizontal carousel</small></div><button className="browser-mini-button" disabled={activeContent.sponsoredProducts.length>=50} onClick={()=>updateScene(current=>current.content.type==='image-search'&&current.content.sponsoredProducts.length<50?({...current,content:{...current.content,sponsoredProducts:[...current.content.sponsoredProducts,{id:uid(),title:'New sponsored product',price:'',merchant:'Store',shopUrl:''}]}}):current)}><Plus size={13}/> Add product</button></div>
                {activeContent.sponsoredProducts.map((item,index)=><div className="browser-edit-item" key={item.id}>
                  <div className="browser-edit-item-head"><b>Product {index+1}</b><div className="browser-edit-item-actions"><button className="browser-order-button" disabled={index===0} onClick={()=>moveImageSearchItem('sponsoredProducts',item.id,-1)}><ArrowUp size={12}/></button><button className="browser-order-button" disabled={index===activeContent.sponsoredProducts.length-1} onClick={()=>moveImageSearchItem('sponsoredProducts',item.id,1)}><ArrowDown size={12}/></button><button className="browser-remove-button" onClick={()=>updateScene(current=>current.content.type==='image-search'?({...current,content:{...current.content,sponsoredProducts:current.content.sponsoredProducts.filter(product=>product.id!==item.id)}}):current)}><Trash2 size={13}/></button></div></div>
                  <ImageUploadField label="PRODUCT IMAGE" value={item.image} previewUrl={resolveImageSource(item.image)} onUpload={uploadBrowserImage} onChange={value=>updateImageSearchProduct(item.id,{image:value})}/>
                  <div className="browser-form-field"><label>PRODUCT NAME</label><input value={item.title} onChange={event=>updateImageSearchProduct(item.id,{title:event.target.value})}/></div>
                  <div className="browser-form-field"><label>PRICE</label><input value={item.price} onChange={event=>updateImageSearchProduct(item.id,{price:event.target.value})}/></div>
                  <div className="browser-form-field"><label>MERCHANT / STORE</label><input value={item.merchant} onChange={event=>updateImageSearchProduct(item.id,{merchant:event.target.value})}/></div>
                  <div className="browser-form-field"><label>SHOP NOW URL</label><input value={item.shopUrl} onChange={event=>updateImageSearchProduct(item.id,{shopUrl:event.target.value})}/></div>
                </div>)}
              </section>
              <section className="browser-content-section">
                <div className="browser-content-section-head"><div><b>IMAGE RESULTS</b><small>{activeContent.images.length} of 100 image cards · masonry order</small></div><button className="browser-mini-button" disabled={activeContent.images.length>=100} onClick={()=>updateScene(current=>current.content.type==='image-search'&&current.content.images.length<100?({...current,content:{...current.content,images:[...current.content.images,{id:uid(),title:'New image result',source:'Website',url:'',saved:false}]}}):current)}><Plus size={13}/> Add image</button></div>
                {activeContent.images.map((item,index)=><div className="browser-edit-item" key={item.id}>
                  <div className="browser-edit-item-head"><b>Image {index+1}</b><div className="browser-edit-item-actions"><button className="browser-order-button" disabled={index===0} onClick={()=>moveImageSearchItem('images',item.id,-1)}><ArrowUp size={12}/></button><button className="browser-order-button" disabled={index===activeContent.images.length-1} onClick={()=>moveImageSearchItem('images',item.id,1)}><ArrowDown size={12}/></button><button className="browser-remove-button" onClick={()=>updateScene(current=>current.content.type==='image-search'?({...current,content:{...current.content,images:current.content.images.filter(image=>image.id!==item.id)}}):current)}><Trash2 size={13}/></button></div></div>
                  <ImageUploadField label="IMAGE FILE" value={item.image} previewUrl={resolveImageSource(item.image)} onUpload={uploadBrowserImage} onChange={value=>updateImageSearchResult(item.id,{image:value})}/>
                  <ImageUploadField label="WEBSITE FAVICON (OPTIONAL)" value={item.favicon} previewUrl={resolveImageSource(item.favicon)} onUpload={uploadBrowserImage} onChange={value=>updateImageSearchResult(item.id,{favicon:value})}/>
                  <div className="browser-form-field"><label>IMAGE TITLE / CAPTION</label><input value={item.title} onChange={event=>updateImageSearchResult(item.id,{title:event.target.value})}/></div>
                  <div className="browser-form-field"><label>SOURCE / WEBSITE</label><input value={item.source} onChange={event=>updateImageSearchResult(item.id,{source:event.target.value})}/></div>
                  <div className="browser-form-field"><label>IMAGE LINK</label><input value={item.url} onChange={event=>updateImageSearchResult(item.id,{url:event.target.value})}/></div>
                  <label className="browser-toggle"><input type="checkbox" checked={item.saved} onChange={event=>updateImageSearchResult(item.id,{saved:event.target.checked})}/> Saved / bookmarked</label>
                </div>)}
              </section>
            </>}
            {activeContent?.type === 'website' && <WebsiteSceneEditor
              value={activeContent}
              resolveImageSource={resolveImageSource}
              onUpload={uploadBrowserImage}
              onChange={websiteContent => updateScene(current => current.content.type === 'website' ? { ...current, content: websiteContent } : current)}
            />}
            {activeContent?.type === 'image-preview' && <>
              <section className="browser-content-section">
                <div className="browser-content-section-head"><div><b>FEATURED IMAGE</b><small>Selected image and original source details</small></div></div>
                <ImageUploadField label="FEATURED IMAGE FILE" value={activeContent.featured.image} previewUrl={resolveImageSource(activeContent.featured.image)} onUpload={uploadBrowserImage} onChange={value=>updateImagePreviewImage(activeContent.featured.id,{image:value})}/>
                <ImageUploadField label="WEBSITE FAVICON" value={activeContent.featured.favicon} previewUrl={resolveImageSource(activeContent.featured.favicon)} onUpload={uploadBrowserImage} onChange={value=>updateImagePreviewImage(activeContent.featured.id,{favicon:value})}/>
                <div className="browser-form-field"><label>IMAGE TITLE</label><input value={activeContent.featured.title} onChange={event=>updateImagePreviewImage(activeContent.featured.id,{title:event.target.value})}/></div>
                <div className="browser-form-field"><label>PUBLISHER / WEBSITE</label><input value={activeContent.featured.source} onChange={event=>updateImagePreviewImage(activeContent.featured.id,{source:event.target.value})}/></div>
                <div className="browser-form-field"><label>ORIGINAL WEBPAGE URL</label><input value={activeContent.featured.url} onChange={event=>updateImagePreviewImage(activeContent.featured.id,{url:event.target.value})}/></div>
                <label className="browser-toggle"><input type="checkbox" checked={activeContent.featured.saved} onChange={event=>updateImagePreviewImage(activeContent.featured.id,{saved:event.target.checked})}/> Saved / bookmarked</label>
              </section>
              <section className="browser-content-section">
                <div className="browser-content-section-head"><div><b>RELATED IMAGES</b><small>{activeContent.relatedImages.length} related images · displayed in a two-column masonry grid</small></div></div>
                <p className="browser-content-note">Related images are drawn from the originating Google Images scene. Add, remove or edit them in that scene's Images editor.</p>
              </section>
            </>}
            {activeContent?.type === 'new-tab' && <>
              <section className="browser-content-section">
                <div className="browser-content-section-head"><div><b>SHORTCUTS</b><small>{activeContent.shortcuts.length} of 20 shortcuts</small></div><button className="browser-mini-button" onClick={addShortcut} disabled={activeContent.shortcuts.length >= 20}><Plus size={13}/> Add shortcut</button></div>
                {activeContent.shortcuts.map((shortcut, index) => <div className="browser-edit-item" key={shortcut.id}>
                  <div className="browser-edit-item-head"><b>Shortcut {index + 1}</b><div className="browser-edit-item-actions"><button className="browser-order-button" aria-label={`Move shortcut ${index + 1} up`} disabled={index === 0} onClick={() => moveShortcut(shortcut.id, -1)}><ArrowUp size={12}/></button><button className="browser-order-button" aria-label={`Move shortcut ${index + 1} down`} disabled={index === activeContent.shortcuts.length - 1} onClick={() => moveShortcut(shortcut.id, 1)}><ArrowDown size={12}/></button><button className="browser-remove-button" aria-label={`Remove shortcut ${index + 1}`} onClick={() => removeShortcut(shortcut.id)}><Trash2 size={13}/></button></div></div>
                  <div className="browser-form-field"><label>TITLE</label><input aria-label={`Shortcut title ${index + 1}`} maxLength={60} value={shortcut.title} onChange={event => updateScene(current => current.content.type === 'new-tab' ? { ...current, content: { ...current.content, shortcuts: current.content.shortcuts.map(item => item.id === shortcut.id ? { ...item, title: event.target.value } : item) } } : current)}/></div>
                  <div className="browser-form-field"><label>WEB ADDRESS</label><input aria-label={`Shortcut URL ${index + 1}`} maxLength={2000} value={shortcut.url} onChange={event => updateScene(current => current.content.type === 'new-tab' ? { ...current, content: { ...current.content, shortcuts: current.content.shortcuts.map(item => item.id === shortcut.id ? { ...item, url: event.target.value } : item) } } : current)}/></div>
                  <ImageUploadField label="SHORTCUT ICON (OPTIONAL)" value={shortcut.icon} previewUrl={resolveImageSource(shortcut.icon)} onUpload={uploadBrowserImage} onChange={value => updateScene(current => current.content.type === 'new-tab' ? { ...current, content: { ...current.content, shortcuts: current.content.shortcuts.map(item => item.id === shortcut.id ? { ...item, icon: value } : item) } } : current)}/>
                </div>)}
              </section>
              <section className="browser-content-section">
                <div className="browser-content-section-head"><div><b>DISCOVER FEED</b><small>{activeContent.discover.length} of 30 stories</small></div><button className="browser-mini-button" onClick={addDiscoverCard} disabled={activeContent.discover.length >= 30}><Plus size={13}/> Add story</button></div>
                {activeContent.discover.map((card, index) => <div className="browser-edit-item" key={card.id}>
                  <div className="browser-edit-item-head"><b>Story {index + 1}</b><button className="browser-remove-button" aria-label={`Remove Discover story ${index + 1}`} onClick={() => removeDiscoverCard(card.id)}><Trash2 size={13}/></button></div>
                  <div className="browser-form-field"><label>PUBLISHER</label><input aria-label={`Discover publisher ${index + 1}`} maxLength={100} value={card.publisher} onChange={event => updateScene(current => current.content.type === 'new-tab' ? { ...current, content: { ...current.content, discover: current.content.discover.map(item => item.id === card.id ? { ...item, publisher: event.target.value } : item) } } : current)}/></div>
                  <div className="browser-form-field"><label>STORY TITLE</label><input aria-label={`Discover title ${index + 1}`} maxLength={240} value={card.title} onChange={event => updateScene(current => current.content.type === 'new-tab' ? { ...current, content: { ...current.content, discover: current.content.discover.map(item => item.id === card.id ? { ...item, title: event.target.value } : item) } } : current)}/></div>
                  <div className="browser-form-field"><label>DESCRIPTION</label><textarea rows={2} maxLength={1000} aria-label={`Discover description ${index + 1}`} value={card.description} onChange={event => updateScene(current => current.content.type === 'new-tab' ? { ...current, content: { ...current.content, discover: current.content.discover.map(item => item.id === card.id ? { ...item, description: event.target.value } : item) } } : current)}/></div>
                  <ImageUploadField label="STORY IMAGE (OPTIONAL)" value={card.image} previewUrl={resolveImageSource(card.image)} onUpload={uploadBrowserImage} onChange={value => updateScene(current => current.content.type === 'new-tab' ? { ...current, content: { ...current.content, discover: current.content.discover.map(item => item.id === card.id ? { ...item, image: value } : item) } } : current)}/>
                  <div className="browser-form-field"><label>DATE LABEL</label><input aria-label={`Discover date ${index + 1}`} maxLength={80} value={card.publishedAt} onChange={event => updateScene(current => current.content.type === 'new-tab' ? { ...current, content: { ...current.content, discover: current.content.discover.map(item => item.id === card.id ? { ...item, publishedAt: event.target.value } : item) } } : current)}/></div>
                </div>)}
              </section>
            </>}
          </>}
          {tab === 'actions' && <>
            <div className="browser-panel-heading"><div><h2>Scene timeline</h2><p>{scene.actions.length} actions · { (scene.durationMs / 1000).toFixed(1) } second scene</p></div></div>
            <div className="browser-content-note">
              Actions are timed from the start of this scene. Targets are CSS selectors inside the phone screen. The renderer replays them against fixed 15 FPS frame timestamps.
            </div>
            <div className="browser-add-scene browser-timeline-add">
              <label>ADD TIMELINE ACTION</label>
              {(['tap','type','scroll','expand','wait','navigate'] as const).map(type => <button key={type} onClick={() => addTimelineAction(type)}><Plus size={13}/>{type}</button>)}
            </div>
            {scene.actions.length === 0
              ? <div className="browser-content-note">No interaction steps yet. Add a tap, typing, scroll, expand, wait or navigation action to animate this scene.</div>
              : <section className="browser-content-section browser-timeline-list">
                <div className="browser-content-section-head"><div><b>ORDERED ACTIONS</b><small>Actions are sorted by their timestamp when rendered.</small></div></div>
                {[...scene.actions].sort((a,b) => a.atMs - b.atMs).map((action,index) => <div className="browser-edit-item browser-timeline-item" key={action.id}>
                  <div className="browser-edit-item-head">
                    <b>{String(index + 1).padStart(2,'0')} · {action.type.toUpperCase()}</b>
                    <div className="browser-edit-item-actions">
                      <button type="button" className="browser-remove-button" aria-label={`Remove timeline action ${index + 1}`} onClick={() => removeTimelineAction(action.id)}><Trash2 size={13}/></button>
                    </div>
                  </div>
                  <div className="browser-form-field">
                    <label>START TIME · ms</label>
                    <input aria-label={`Timeline action ${index + 1} start time`} type="number" min="0" max={scene.durationMs} step="50" value={action.atMs} onChange={event => {
                      const latestStart = action.type === 'wait' ? Math.max(0, scene.durationMs - 1) : scene.durationMs;
                      const atMs = Math.max(0, Math.min(latestStart, Number(event.target.value) || 0));
                      updateTimelineAction(action.id,current => current.type === 'navigate' || current.type === 'tap' || current.type === 'expand'
                        ? { ...current, atMs }
                        : { ...current, atMs, durationMs: Math.min(current.durationMs, Math.max(0, scene.durationMs - atMs)) });
                    }}/>
                  </div>
                  {action.type === 'tap' || action.type === 'expand' || action.type === 'scroll' || action.type === 'type' ? <div className="browser-form-field">
                    <label>CSS TARGET</label>
                    <input aria-label={`Timeline action ${index + 1} CSS target`} value={action.target} onChange={event => updateTimelineAction(action.id,current => current.type === 'tap' || current.type === 'expand' || current.type === 'scroll' || current.type === 'type' ? { ...current, target: event.target.value } : current)}/>
                    <small>Examples: .chrome-search-pill, input[aria-label="Search Google or type URL"], .chrome-screen</small>
                  </div> : null}
                  {action.type === 'type' && <>
                    <div className="browser-form-field"><label>TEXT TO TYPE</label><textarea aria-label={`Timeline action ${index + 1} text`} rows={2} maxLength={500} value={action.text} onChange={event => updateTimelineAction(action.id,current => current.type === 'type' ? { ...current, text: event.target.value } : current)}/></div>
                    <div className="browser-form-field"><label>TYPE DURATION · ms</label><input aria-label={`Timeline action ${index + 1} duration`} type="number" min="0" max={Math.max(0,scene.durationMs-action.atMs)} step="50" value={action.durationMs} onChange={event => updateTimelineAction(action.id,current => current.type === 'type' ? { ...current, durationMs: Math.max(0,Math.min(scene.durationMs-current.atMs,Number(event.target.value)||0)) } : current)}/></div>
                  </>}
                  {action.type === 'scroll' && <>
                    <div className="browser-form-field"><label>SCROLL TO · px</label><input aria-label={`Timeline action ${index + 1} scroll offset`} type="number" min="-20000" max="20000" step="25" value={action.offset} onChange={event => updateTimelineAction(action.id,current => current.type === 'scroll' ? { ...current, offset: Number(event.target.value)||0 } : current)}/></div>
                    <div className="browser-form-field"><label>SCROLL DURATION · ms</label><input aria-label={`Timeline action ${index + 1} duration`} type="number" min="0" max={Math.max(0,scene.durationMs-action.atMs)} step="50" value={action.durationMs} onChange={event => updateTimelineAction(action.id,current => current.type === 'scroll' ? { ...current, durationMs: Math.max(0,Math.min(scene.durationMs-current.atMs,Number(event.target.value)||0)) } : current)}/></div>
                  </>}
                  {action.type === 'wait' && <div className="browser-form-field"><label>WAIT DURATION · ms</label><input aria-label={`Timeline action ${index + 1} duration`} type="number" min="1" max={Math.max(1,scene.durationMs-action.atMs)} step="50" value={action.durationMs} onChange={event => updateTimelineAction(action.id,current => current.type === 'wait' ? { ...current, durationMs: Math.max(1,Math.min(scene.durationMs-current.atMs,Number(event.target.value)||1)) } : current)}/></div>}
                  {action.type === 'navigate' && <div className="browser-form-field"><label>DESTINATION SCENE</label><select aria-label={`Timeline action ${index + 1} destination`} value={action.destinationSceneId} onChange={event => updateTimelineAction(action.id,current => current.type === 'navigate' ? { ...current, destinationSceneId: event.target.value } : current)}>{project.scenes.filter(item => item.id !== scene.id).map(item => <option key={item.id} value={item.id}>{item.title}</option>)}</select><small>At this time, the browser cuts to the selected scene for the remainder of the current scene's duration.</small></div>}
                </div>)}
              </section>}
          </>}
          {tab === 'browser' && <>
            <div className="browser-panel-heading"><div><h2>Browser</h2><p>Chrome environment settings</p></div></div>
            <div className="browser-form-field"><label>DEVICE PREVIEW</label><select value={project.config.device} onChange={event => updateProject(current => ({ ...current, config: { ...current.config, device: event.target.value as BrowserProject['config']['device'] } }))}><option value="mobile">Mobile</option><option value="desktop">Desktop</option></select></div>
            {project.config.device === 'mobile' && <div className="browser-form-field"><label>PHONE PREVIEW SIZE</label><select aria-label="Mobile preview size" value={project.config.previewSize} onChange={event => updateProject(current => ({ ...current, config: { ...current.config, previewSize: event.target.value as BrowserProject['config']['previewSize'] } }))}>{MOBILE_PREVIEW_PRESETS.map(size => <option key={size.id} value={size.id}>{size.label} · {size.viewportWidth} × {size.viewportHeight}</option>)}</select><small>{getMobilePreviewPreset(project.config.previewSize).description}. This is a layout preset, not a hardware emulator.</small></div>}
            <div className="browser-form-field"><label>ACCOUNT INITIAL</label><input maxLength={2} value={project.config.accountInitial} onChange={event => updateProject(current => ({ ...current, config: { ...current.config, accountInitial: event.target.value || 'C' } }))}/></div>
            <label className="browser-toggle"><input type="checkbox" checked={project.config.showDiscover} onChange={event => updateProject(current => ({ ...current, config: { ...current.config, showDiscover: event.target.checked } }))}/> Show Discover feed</label>
            <section className="browser-content-section browser-search-suggestion-editor"><div className="browser-content-section-head"><div><b>SEARCH SUGGESTIONS</b><small>{project.config.searchSuggestions.length} of 50 · controls the search-entry and autocomplete lists</small></div><button className="browser-mini-button" onClick={addSearchSuggestion} disabled={project.config.searchSuggestions.length >= 50}><Plus size={13}/> Add suggestion</button></div>{project.config.searchSuggestions.map((item,index) => <div className="browser-edit-item" key={`search-suggestion-${index}`}><div className="browser-edit-item-head"><b>Suggestion {index + 1}</b><div className="browser-edit-item-actions"><button className="browser-order-button" aria-label={`Move search suggestion ${index + 1} up`} disabled={index === 0} onClick={() => moveSearchSuggestion(index,-1)}><ArrowUp size={12}/></button><button className="browser-order-button" aria-label={`Move search suggestion ${index + 1} down`} disabled={index === project.config.searchSuggestions.length - 1} onClick={() => moveSearchSuggestion(index,1)}><ArrowDown size={12}/></button><button className="browser-remove-button" aria-label={`Remove search suggestion ${index + 1}`} onClick={() => removeSearchSuggestion(index)}><Trash2 size={13}/></button></div></div><div className="browser-form-field"><label>QUERY TEXT</label><input aria-label={`Search suggestion ${index + 1}`} maxLength={300} value={item} onChange={event => updateSearchSuggestion(index,event.target.value)}/></div></div>)}</section>
          </>}
          {tab === 'appearance' && <>
            <div className="browser-panel-heading"><div><h2>Appearance</h2><p>Control the browser's visual style</p></div></div>
            <div className="browser-form-field"><label>THEME</label><select value={project.config.theme} onChange={event => updateProject(current => ({ ...current, config: { ...current.config, theme: event.target.value as BrowserProject['config']['theme'] } }))}><option value="light">Light</option><option value="dark">Dark</option><option value="system">System (light preview)</option></select></div>
            <label className="browser-toggle"><input type="checkbox" checked={project.config.showDeviceFrame} onChange={event => updateProject(current => ({ ...current, config: { ...current.config, showDeviceFrame: event.target.checked } }))}/> Show device frame</label>
          </>}
          {tab === 'export' && <>
            <div className="browser-panel-heading"><div><h2>Export</h2><p>Save the current browser scene for social content</p></div></div>
            <ExportCompositionControls ratio={exportSettings.ratio} onRatioChange={ratio => updateExportSettings({ ratio })} settings={exportSettings.composition} onSettingsChange={composition => updateExportSettings({ composition })} resolution={exportSettings.resolution} onResolutionChange={resolution => updateExportSettings({ resolution })} imageFormat={exportSettings.imageFormat} onImageFormatChange={imageFormat => updateExportSettings({ imageFormat })} jpegQuality={exportSettings.jpegQuality} onJpegQualityChange={jpegQuality => updateExportSettings({ jpegQuality })} videoBitrateMbps={exportSettings.videoBitrateMbps} onVideoBitrateChange={videoBitrateMbps => updateExportSettings({ videoBitrateMbps })} showVideoControls={true} advertAsset={advertAssetPreview} onAdvertAssetChange={file => void handleAdvertAssetChange(file)} advertUploadBusy={advertUploadBusy} advertAssetStatus={project?.exportSettings.advertAsset?.storage.type === 'cloud' ? 'Saved to private cloud media' : project?.exportSettings.advertAsset?.storage.type === 'local' ? 'Saved on this device' : undefined}/>
            <div className="browser-export-card browser-video-export-card">
              <b>Full simulation video</b>
              <p>Record every scene in order using the actual Preview playback, including typewriter effects, automatic scrolling and scene transitions. Output: {BROWSER_VIDEO_CAPTURE_FPS} FPS WebM, composed with the settings above.</p>
              {isVideoExporting ? <>
                <div className="browser-video-export-progress" role="progressbar" aria-label="Video export progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(videoExportProgress)}><span style={{ width: videoExportProgress + '%' }}/></div>
                <div className="browser-video-export-status" role="status"><LoaderCircle size={14}/><span>{videoExportStatus || 'Preparing video…'}</span><button type="button" onClick={() => { cancelVideoExportRef.current = true; setVideoExportStatus('Stopping export…'); }}>Cancel</button></div>
              </> : <>
                <button className="browser-primary-button" disabled={exportBusy || playing} onClick={() => void exportProjectVideo('webm')}><Video size={14}/> Export full video · WebM</button>
                <button className="browser-secondary-button" disabled={exportBusy || playing || !cloudReady || !firebaseSession} onClick={() => void exportProjectVideo('mp4')}><Video size={14}/> Export full video · MP4</button>
                {!cloudReady ? <small><span className="skeleton skeleton-inline skeleton-w-lg" aria-hidden="true"/></small> : !firebaseSession && <small>WebM exports directly in your browser. MP4 conversion is available after signing in.</small>}
                {playing && <small>Stop Preview before starting an export so the recording begins at the first scene.</small>}
              </>}
            </div>
            <div className="browser-export-card"><b>Current scene image</b><p>Export just the visible Chrome scene as a PNG or JPEG using the selected canvas resolution and composition.</p><button className="browser-primary-button" disabled={exportBusy} onClick={() => void exportCurrentScenePng()}><Download size={14}/> {exportBusy && !isVideoExporting ? 'Rendering ' + exportSettings.imageFormat.toUpperCase() + '…' : 'Export scene ' + exportSettings.imageFormat.toUpperCase()}</button></div>
            <div className="browser-export-card"><b>Project backup</b><p>Download an editable JSON copy of every scene and its content.</p><button className="browser-secondary-button" onClick={() => { const blob = new Blob([JSON.stringify(project, null, 2)], { type: 'application/json' }); const url = URL.createObjectURL(blob); const anchor = document.createElement('a'); anchor.href = url; anchor.download = project.title.toLowerCase().replace(/[^a-z0-9]+/g, '-') + '.json'; anchor.click(); URL.revokeObjectURL(url); }}><Download size={14}/> Export JSON</button></div>
          </>}
        </aside>

        <div className="browser-preview-area">
          <div className="browser-preview-toolbar"><span>LIVE PREVIEW</span><span>{project.config.device === 'mobile' ? `${getMobilePreviewPreset(project.config.previewSize).label} · ${getMobilePreviewPreset(project.config.previewSize).viewportWidth} × ${getMobilePreviewPreset(project.config.previewSize).viewportHeight} CSS px` : 'Desktop · 16:9'}</span></div>
          <DeviceViewportFrame enabled={project.config.device === 'mobile' && !renderMode} previewSize={project.config.previewSize} frameInset={project.config.showDeviceFrame ? 16 : 0}>
            <div className={`browser-device-frame ${project.config.device === 'mobile' ? 'mobile' : 'desktop'} ${project.config.showDeviceFrame ? '' : 'no-frame'}`} style={project.config.device === 'mobile' ? { width: getMobilePreviewPreset(project.config.previewSize).viewportWidth + (project.config.showDeviceFrame ? 16 : 0), height: getMobilePreviewPreset(project.config.previewSize).viewportHeight + (project.config.showDeviceFrame ? 16 : 0) } : undefined}>
            <div data-scene-id={scene.id} className={`${isDark ? 'chrome-screen dark' : 'chrome-screen'}${scene.type === 'tab-overview' ? ' tab-overview-active' : ''}${previewScene.type === 'website' ? ' website-scrollable' : ''}`} style={project.config.device === 'mobile' ? { width: getMobilePreviewPreset(project.config.previewSize).viewportWidth, height: getMobilePreviewPreset(project.config.previewSize).viewportHeight, minHeight: 0, maxHeight: 'none' } : { height: DESKTOP_SCENE_DIMENSIONS.height, minHeight: DESKTOP_SCENE_DIMENSIONS.height, maxHeight: DESKTOP_SCENE_DIMENSIONS.height }} ref={previewScrollContainerRef}
              onPointerDown={event => {
                // Native wheel and touch scrolling remain untouched. This handler only adds
                // mouse drag-to-scroll for non-interactive areas of the preview.
                if (event.pointerType !== 'mouse' || event.button !== 0) return;
                const target = event.target instanceof Element ? event.target : null;
                if (!target) return;
                if (target.closest('button,a,input,textarea,select,summary,[role="button"],.chrome-image-product-carousel,.chrome-result-categories')) return;

                const nestedScroller = target.closest('.chrome-image-search,.chrome-image-preview,.chrome-menu-overlay') as HTMLElement | null;
                const scroller = nestedScroller ?? event.currentTarget;
                if (scroller.scrollHeight <= scroller.clientHeight) return;

                previewDragRef.current = {
                  pointerId: event.pointerId,
                  startY: event.clientY,
                  startScrollTop: scroller.scrollTop,
                  scroller,
                  dragging: false,
                };
              }}
              onPointerMove={event => {
                const drag = previewDragRef.current;
                if (!drag || drag.pointerId !== event.pointerId) return;

                const distance = drag.startY - event.clientY;
                if (!drag.dragging && Math.abs(distance) < 5) return;

                if (!drag.dragging) {
                  drag.dragging = true;
                  event.currentTarget.setPointerCapture(event.pointerId);
                  event.currentTarget.classList.add('is-dragging');
                }

                drag.scroller.scrollTop = drag.startScrollTop + distance;
                event.preventDefault();
              }}
              onPointerUp={event => {
                if (previewDragRef.current?.pointerId === event.pointerId) {
                  previewDragRef.current = null;
                  event.currentTarget.classList.remove('is-dragging');
                }
              }}
              onPointerCancel={() => {
                previewDragRef.current = null;
                previewScrollContainerRef.current?.classList.remove('is-dragging');
              }}
              onLostPointerCapture={() => {
                previewDragRef.current = null;
                previewScrollContainerRef.current?.classList.remove('is-dragging');
              }}>
              {project.config.device === 'mobile' && <ChromeMobileStatusBar dark={project.config.theme === 'dark'} />}
              <div className="chrome-topbar">
                <button aria-label="Home" onClick={() => { const home = project.scenes.find(item => item.type === 'new-tab'); if (home) showSceneInPreview(home.id); }}><Home size={20}/></button>
                {previewScene.type === 'website' && previewContent?.type === 'website' ? <>
                  <div className="website-browser-navigation">
                    <button type="button" aria-label="Back" disabled={pageHistory.tabId !== project.config.activeTabId || pageHistory.index <= 0} onClick={() => navigatePageHistory(-1)}><ArrowLeft size={15}/></button>
                    <button type="button" aria-label="Forward" disabled={pageHistory.tabId !== project.config.activeTabId || pageHistory.index >= pageHistory.sceneIds.length - 1} onClick={() => navigatePageHistory(1)}><ArrowRight size={15}/></button>
                    <button type="button" aria-label="Reload" onClick={reloadWebsitePage}><RotateCw size={14}/></button>
                  </div>
                  <form className="website-address-edit" onSubmit={event => {
                    event.preventDefault();
                    const address = (addressDraft ?? previewContent.url ?? '').trim();
                    if (address) navigateWebsite(address, '');
                    setAddressDraft(null);
                  }}>
                    <Globe size={13}/>
                    <input
                      aria-label="Website address"
                      value={addressDraft ?? previewContent.url ?? ''}
                      placeholder="Search or enter web address"
                      onChange={event => setAddressDraft(event.target.value)}
                      onKeyDown={event => {
                        if (event.key === 'Escape') {
                          event.preventDefault();
                          setAddressDraft('');
                          event.currentTarget.blur();
                        }
                      }}
                    />
                  </form>
                </> : previewScene.type === 'image-preview' && previewContent?.type === 'image-preview' ? <>
                  <div className="chrome-address-chip"><Globe size={13}/><span>google.com/search?tbm=isch&amp;q={previewContent.query}</span></div>
                  <button aria-label="New tab" onClick={()=>createBrowserTab('new-tab')}><Plus size={20}/></button>
                </> : <>
                  <div className="chrome-top-spacer"/>
                  {previewScene.type !== 'search-results' && previewScene.type !== 'image-search' && (
                    <span className="chrome-account" role="img" aria-label={`Profile ${project.config.accountInitial}`}><svg className="chrome-account-initial-svg" viewBox="0 0 30 30" aria-hidden="true" focusable="false"><text x="15" y="15" textAnchor="middle" dominantBaseline="central">{project.config.accountInitial}</text></svg></span>
                  )}
                </>}
                <button aria-label="Tabs" onClick={openTabOverviewScene} className="chrome-tab-count"><span className="chrome-tab-count-outline" aria-hidden="true"><svg className="chrome-tab-count-svg" viewBox="0 0 27 25" focusable="false"><text x="13.5" y="12.5" textAnchor="middle" dominantBaseline="central">{project.config.tabs.length}</text></svg></span></button>
                <button aria-label="Chrome menu" onClick={openChromeMenuScene}><MoreVertical size={21}/></button>
              </div>
              {websiteLoading && previewScene.type === 'website' && <div className="chrome-website-loading" role="status" aria-label="Loading website"><span/></div>}

              {(chromeSearchOpen || previewScene.type === 'search-entry') ? <section className="chrome-search-entry" aria-label="Search suggestions"><form className="chrome-search-entry-bar" onSubmit={event => { event.preventDefault(); submitSearch(searchDraft); }}><button type="button" aria-label="New search" onClick={() => { setSearchDraft(''); searchInputRef.current?.focus(); }}><Plus size={23}/></button><input ref={searchInputRef} autoFocus aria-label="Search Google or type URL" placeholder="Search Google or type URL" value={searchDraft} onChange={event => handleSearchDraftChange(event.target.value)}/>{searchDraft && <button type="button" aria-label="Clear search" onClick={() => { setSearchDraft(''); searchInputRef.current?.focus(); }}><X size={21}/></button>}<button type="button" aria-label="Search with Lens" onClick={() => setToast('Google Lens is simulated in this preview.')}><Camera size={24}/></button></form><div className="chrome-search-suggestion-list">{(searchDraft.trim() ? visibleSearchSuggestions : previewScene?.content.type === 'search-entry' ? previewScene.content.history.filter(item => item.trim()) : []).length ? (searchDraft.trim() ? visibleSearchSuggestions : previewScene?.content.type === 'search-entry' ? previewScene.content.history.filter(item => item.trim()) : []).map((suggestion,index) => { const query = searchDraft.trim(); const matchIndex = query ? suggestion.toLocaleLowerCase().indexOf(query.toLocaleLowerCase()) : -1; return <div className="chrome-search-suggestion" key={`${suggestion}-${index}`}><span className="chrome-search-suggestion-icon">{query ? <Search size={20}/> : <Clock3 size={20}/>}</span><button className="chrome-search-suggestion-text" onClick={() => { setSearchDraft(suggestion); searchInputRef.current?.focus(); }}>{matchIndex >= 0 ? <>{suggestion.slice(0,matchIndex)}<b>{suggestion.slice(matchIndex,matchIndex+query.length)}</b>{suggestion.slice(matchIndex+query.length)}</> : suggestion}</button><button className="chrome-search-suggestion-insert" aria-label={`Insert ${suggestion}`} onClick={() => { setSearchDraft(suggestion); searchInputRef.current?.focus(); }}><ArrowUpLeft size={23}/></button></div>; }) : <div className="chrome-search-suggestion-empty">{searchDraft.trim() ? 'No matching autocomplete suggestions. Add them in the Browser settings.' : 'No search history yet. Add history items in this scene’s Content panel.'}</div>}</div></section> : chromePage ? <ChromeUtilityPage page={chromePage} project={project} scenes={project.scenes} bookmarks={chromeBookmarks} onBack={() => {
          // Utility pages sit on top of the current tab; dismissing one should
          // reveal that same page, not navigate the tab's browsing history.
          setChromePage(null);
          setMenuOpen(false);
          setTabSwitcherOpen(false);
          setChromeSearchOpen(false);
        }} onOpenScene={sceneId => selectScene(sceneId)} onOpenSettings={() => { setChromePage(null); setTab('browser'); }} onSetTheme={theme => updateProject(current => ({ ...current, config: { ...current.config, theme } }))} onSetDiscover={showDiscover => updateProject(current => ({ ...current, config: { ...current.config, showDiscover } }))} onSetDeviceFrame={showDeviceFrame => updateProject(current => ({ ...current, config: { ...current.config, showDeviceFrame } }))} onSetAccountInitial={accountInitial => updateProject(current => ({ ...current, config: { ...current.config, accountInitial: accountInitial || 'C' } }))} onClearData={() => { setChromeBookmarks([]); setHistoryCleared(true); setChromePage(null); setToast('Browsing data cleared in this simulation.'); }} onBookmark={saveCurrentBookmark} onToast={setToast} defaultBrowser={defaultBrowser} onSetDefaultBrowser={() => setDefaultBrowser(true)} historyCleared={historyCleared}/> : scene.type === 'tab-overview' && tabOverviewContent ? <section className="chrome-tab-overview" aria-label="Chrome Tab Overview" style={{ backgroundColor: tabOverviewContent.backgroundColor, color: tabOverviewContent.textColor }}>
                {tabOverviewContent.showHeading && <header className="chrome-tab-overview-heading"><h1>{tabOverviewContent.heading}</h1>{tabOverviewContent.description && <p>{tabOverviewContent.description}</p>}</header>}
                <div className="chrome-tab-overview-toolbar" style={{ height: tabOverviewContent.toolbarHeight, flexBasis: tabOverviewContent.toolbarHeight }}>
                  {(tabOverviewContent.showNewTabButton || tabOverviewContent.showNewGroupButton) && <div className="chrome-tab-overview-primary-actions">
                    {tabOverviewContent.showNewTabButton && <button type="button" className="chrome-tab-overview-new" aria-label="Create new tab" title={tabOverviewContent.newTabLabel} onClick={() => {
                      const activeGroupId = project.config.tabs.find(item => item.id === project.config.activeTabId)?.groupId;
                      createBrowserTab('new-tab', activeGroupId);
                    }}><Plus size={29}/>{tabOverviewContent.newTabLabel !== 'New tab' && <span className="chrome-tab-overview-new-label">{tabOverviewContent.newTabLabel}</span>}</button>}
                    {tabOverviewContent.showNewGroupButton && <button type="button" className="chrome-tab-overview-create-group" title={tabOverviewContent.newGroupLabel} onClick={createTabGroup}><Plus size={15}/><span>{tabOverviewContent.newGroupLabel}</span></button>}
                  </div>}
                  {tabOverviewContent.showViewToggle && <div className="chrome-tab-overview-view-toggle" role="group" aria-label="Tab layout">
                    <button type="button" aria-label="Grid view" aria-pressed={tabOverviewLayout === 'grid'} className={tabOverviewLayout === 'grid' ? 'active' : ''} onClick={() => { setTabOverviewLayout('grid'); updateTabOverview({ layout: 'grid' }); }}><Grid2X2 size={23}/></button>
                    <button type="button" aria-label="List view" aria-pressed={tabOverviewLayout === 'list'} className={tabOverviewLayout === 'list' ? 'active' : ''} onClick={() => { setTabOverviewLayout('list'); updateTabOverview({ layout: 'list' }); }}><List size={23}/></button>
                  </div>}
                  {tabOverviewContent.showMenuButton && <button type="button" className="chrome-tab-overview-menu" aria-label="Tab overview options" onClick={() => setToast('Tab overview options')}><MoreVertical size={22}/></button>}
                </div>
                {tabOverviewContent.showSearch && <label className="chrome-tab-overview-search" style={{ backgroundColor: tabOverviewContent.searchBackgroundColor, height: tabOverviewContent.searchHeight, flexBasis: tabOverviewContent.searchHeight, borderRadius: tabOverviewContent.searchRadius }}><Search size={19}/><input aria-label="Search your tabs" placeholder={tabOverviewContent.searchPlaceholder} value={tabOverviewQuery} onChange={event => setTabOverviewQuery(event.target.value)}/>{tabOverviewQuery && <button type="button" aria-label="Clear tab search" onClick={() => setTabOverviewQuery('')}><X size={16}/></button>}</label>}
                <div className={tabOverviewLayout === 'grid' ? 'chrome-tab-overview-tabs grid' : 'chrome-tab-overview-tabs list'} style={{ gridTemplateColumns: tabOverviewLayout === 'grid' ? 'repeat(' + tabOverviewContent.columns + ', minmax(0, 1fr))' : undefined, gap: tabOverviewContent.cardGap, paddingLeft: tabOverviewContent.horizontalPadding, paddingRight: tabOverviewContent.horizontalPadding }}>
                  {project.config.tabGroups.map(group => {
                    const groupTabs = project.config.tabs.filter(item => item.groupId === group.id);
                    const filteredTabs = groupTabs.filter(item => {
                      const target = project.scenes.find(s => s.id === item.sceneId);
                      const url = target?.content.type === 'website' ? target.content.url : '';
                      return (item.title + ' ' + url).toLocaleLowerCase().includes(tabOverviewQuery.trim().toLocaleLowerCase());
                    });
                    return filteredTabs.length ? <section className="chrome-tab-overview-group" key={group.id}>
                      <header style={{ display: tabOverviewContent.showGroupHeaders ? undefined : 'none' }}>
                        <span className={'chrome-group-dot ' + group.color}/>
                        <input aria-label={'Group name ' + group.title} value={group.title} maxLength={60} onChange={event => updateTabGroup(group.id, event.target.value, group.color)}/>
                        <select aria-label={'Group color ' + group.title} value={group.color} onChange={event => updateTabGroup(group.id, group.title, event.target.value as typeof group.color)}>
                          <option value="grey">Grey</option><option value="blue">Blue</option><option value="red">Red</option><option value="yellow">Yellow</option><option value="green">Green</option><option value="pink">Pink</option><option value="purple">Purple</option><option value="cyan">Cyan</option>
                        </select>
                        {tabOverviewContent.showGroupCounts && <small>{filteredTabs.length} tabs</small>}
                        <button type="button" aria-label={'Remove group ' + group.title} onClick={() => removeTabGroup(group.id)}><Trash2 size={14}/></button>
                      </header>
                      {filteredTabs.map(item => <article key={item.id} className={'chrome-tab-overview-card ' + (item.id === project.config.activeTabId ? 'active' : '')} style={{ minHeight: tabOverviewLayout === 'list' ? 68 : tabOverviewContent.cardMinHeight, borderRadius: tabOverviewContent.cardRadius, backgroundColor: item.id === project.config.activeTabId ? tabOverviewContent.activeCardColor : tabOverviewContent.cardColor, borderColor: item.id === project.config.activeTabId && tabOverviewContent.showActiveIndicator ? tabOverviewContent.accentColor : 'transparent' }}>
                        <button type="button" className="chrome-tab-overview-open" style={{ padding: tabOverviewContent.cardPadding }} onClick={() => activateBrowserTab(item.id)}>
                          <span className="chrome-tab-overview-card-title">{tabOverviewContent.showFavicons && <span className="chrome-tab-overview-favicon">{item.incognito ? <EyeOff size={15}/> : item.favicon && resolveImageSource(item.favicon) ? <img src={resolveImageSource(item.favicon)} alt="" /> : <Globe size={15}/>}</span>}{tabOverviewContent.showTabTitles && <b style={{ fontSize: tabOverviewContent.titleFontSize }}>{item.title}</b>}{item.incognito && tabOverviewContent.showIncognitoBadge && <small>Incognito</small>}</span>
                          {tabOverviewContent.showTabUrls && (() => { const tabScene = project.scenes.find(candidate => candidate.id === item.sceneId); return tabScene?.content.type === 'website' ? <small className="chrome-tab-overview-card-url">{tabScene.content.url}</small> : null; })()}
                          {tabOverviewContent.showThumbnails && <span className="chrome-tab-overview-thumbnail" style={{ minHeight: tabOverviewContent.thumbnailHeight, height: tabOverviewContent.thumbnailHeight }}><BrowserTabThumbnail scene={project.scenes.find(candidate => candidate.id === item.sceneId)}/></span>}
                        </button>
                        {tabOverviewContent.showCloseButtons && <button type="button" className="chrome-tab-overview-close" aria-label={'Close ' + item.title} onClick={() => closeBrowserTab(item.id)}><X size={18}/></button>}
                      </article>)}
                    </section> : null;
                  })}
                  {project.config.tabs.filter(item => !item.groupId).filter(item => {
                    const target = project.scenes.find(s => s.id === item.sceneId);
                    const url = target?.content.type === 'website' ? target.content.url : '';
                    return (item.title + ' ' + url).toLocaleLowerCase().includes(tabOverviewQuery.trim().toLocaleLowerCase());
                  }).map(item => <article key={item.id} className={'chrome-tab-overview-card ' + (item.id === project.config.activeTabId ? 'active' : '')} style={{ minHeight: tabOverviewLayout === 'list' ? 68 : tabOverviewContent.cardMinHeight, borderRadius: tabOverviewContent.cardRadius, backgroundColor: item.id === project.config.activeTabId ? tabOverviewContent.activeCardColor : tabOverviewContent.cardColor, borderColor: item.id === project.config.activeTabId && tabOverviewContent.showActiveIndicator ? tabOverviewContent.accentColor : 'transparent' }}>
                    <button type="button" className="chrome-tab-overview-open" style={{ padding: tabOverviewContent.cardPadding }} onClick={() => activateBrowserTab(item.id)}>
                      <span className="chrome-tab-overview-card-title">{tabOverviewContent.showFavicons && <span className="chrome-tab-overview-favicon">{item.incognito ? <EyeOff size={15}/> : item.favicon && resolveImageSource(item.favicon) ? <img src={resolveImageSource(item.favicon)} alt="" /> : <Globe size={15}/>}</span>}{tabOverviewContent.showTabTitles && <b style={{ fontSize: tabOverviewContent.titleFontSize }}>{item.title}</b>}{item.incognito && tabOverviewContent.showIncognitoBadge && <small>Incognito</small>}</span>
                      {tabOverviewContent.showTabUrls && (() => { const tabScene = project.scenes.find(candidate => candidate.id === item.sceneId); return tabScene?.content.type === 'website' ? <small className="chrome-tab-overview-card-url">{tabScene.content.url}</small> : null; })()}
                      {tabOverviewContent.showThumbnails && <span className="chrome-tab-overview-thumbnail" style={{ minHeight: tabOverviewContent.thumbnailHeight, height: tabOverviewContent.thumbnailHeight }}><BrowserTabThumbnail scene={project.scenes.find(candidate => candidate.id === item.sceneId)}/></span>}
                    </button>
                    {tabOverviewContent.showCloseButtons && <button type="button" className="chrome-tab-overview-close" aria-label={'Close ' + item.title} onClick={() => closeBrowserTab(item.id)}><X size={18}/></button>}
                  </article>)}
                  {project.config.tabs.filter(item => {
                    const target = project.scenes.find(s => s.id === item.sceneId);
                    const url = target?.content.type === 'website' ? target.content.url : '';
                    return (item.title + ' ' + url).toLocaleLowerCase().includes(tabOverviewQuery.trim().toLocaleLowerCase());
                  }).length === 0 && <div className="chrome-tab-overview-empty"><Globe size={26}/><b>{tabOverviewContent.emptyTitle}</b><span>{tabOverviewContent.emptyDescription}</span></div>}
                </div>
                {tabOverviewContent.showFooter && <footer className="chrome-tab-overview-footer" style={{ backgroundColor: tabOverviewContent.backgroundColor, color: tabOverviewContent.textColor }}><span>{project.config.tabs.length} {project.config.tabs.length === 1 ? 'tab' : 'tabs'}</span></footer>}
              </section> : (previewScene.type === 'new-tab' ? <div className="chrome-new-tab">
                <GoogleWordmark/>
                <form className="chrome-search-pill" onSubmit={event => { event.preventDefault(); submitSearch(searchDraft); }}><button type="button" className="chrome-search-icon" aria-label="Open search" onClick={openSearchEntry}><Search size={20}/></button><input aria-label="Search Google or type URL" placeholder="Search Google or type URL" value={searchDraft} onClick={openSearchEntry} readOnly onChange={event => setSearchDraft(event.target.value)}/><button type="button" className="chrome-lens-button" aria-label="Search with Lens" onClick={() => setToast('Google Lens is simulated in this preview.')}><Camera size={19}/></button></form>
                <div className="chrome-mode-pills"><button type="button" onClick={() => addScene('search-home')}><span className="chrome-mode-action-icon"><Sparkles size={18}/></span><span className="chrome-mode-action-label">AI Mode</span></button><button type="button" onClick={() => addScene('incognito')}><span className="chrome-mode-action-icon"><svg className="chrome-incognito-action-icon" viewBox="0 0 18 18" aria-hidden="true" focusable="false"><circle cx="9" cy="9" r="6.4" fill="none" stroke="currentColor" strokeWidth="1.8"/><circle cx="9" cy="9" r="2.1" fill="currentColor"/></svg></span><span className="chrome-mode-action-label">Incognito</span></button></div>
                <div className="chrome-shortcut-grid">{(previewContent?.type === 'new-tab' ? previewContent.shortcuts : []).map(shortcut => <button key={shortcut.id} onClick={() => openShortcut(shortcut)}><span className="chrome-shortcut-icon">{shortcut.icon ? <img src={resolveImageSource(shortcut.icon)} alt=""/> : <BrandShortcutIcon label={shortcut.title} url={shortcut.url}/>}</span><small>{shortcut.title}</small></button>)}<button className="chrome-add-shortcut" onClick={() => { setTab('content'); setToast('Add and edit shortcuts in the Content panel.'); }}><span className="chrome-shortcut-icon"><Plus size={21}/></span><small>Add shortcut</small></button></div>
                {project.config.showDiscover && previewContent?.type === 'new-tab' && <div className="chrome-discover-feed"><div className="chrome-discover-heading"><b>Discover</b><button aria-label="Discover feed options" onClick={() => setToast('Discover feed settings are available in the Browser panel.')}><MoreVertical size={17}/></button></div>{previewContent.discover.map(card => <article className="chrome-discover-card" key={card.id}><div className="chrome-discover-copy"><div className="chrome-discover-card-meta"><small>{card.publisher}{card.publishedAt ? ' · ' + card.publishedAt : ''}</small><span className="chrome-discover-card-actions"><button aria-label={`Share ${card.title}`} onClick={() => setToast('Share story: ' + card.title)}><Share2 size={13}/></button><button aria-label={`More options for ${card.title}`} onClick={() => setToast('More story options: ' + card.title)}><MoreVertical size={13}/></button></span></div><b>{card.title}</b><p>{card.description}</p></div>{card.image && resolveImageSource(card.image) ? <img className="chrome-discover-thumbnail" src={resolveImageSource(card.image)} alt=""/> : <div className="chrome-discover-image"><EditorialArtworkThumb title={card.title} subtitle={card.publisher} aspect="square"/></div>}</article>)}</div>}
              </div> : previewScene.type === 'search-home' ? <div className="chrome-search-home">
                <GoogleWordmark/>
                <form onSubmit={event => { event.preventDefault(); submitSearch(previewContent?.type === 'search-home' ? previewContent.query : searchDraft); }}><Search size={17}/><input aria-label="Google search query" value={previewContent?.type === 'search-home' ? previewContent.query : searchDraft} onChange={event => { const value = event.target.value; setSearchDraft(value); updateScene(current => current.content.type === 'search-home' ? ({ ...current, content: { ...current.content, query: value } }) : current); }} placeholder="Search Google or type a URL"/><Mic size={18}/></form>
                {previewContent?.type === 'search-home' && project.config.searchSuggestions.length > 0 && <div className="chrome-suggestions">{project.config.searchSuggestions.filter(item => item.trim()).map(item => <button key={item} onClick={() => submitSearch(item)}><Search size={14}/>{item}</button>)}</div>}
                <div className="chrome-search-actions"><button onClick={() => submitSearch(previewContent?.type === 'search-home' ? previewContent.query : searchDraft)}>Google Search</button><button onClick={() => submitSearch(previewContent?.type === 'search-home' ? previewContent.query : searchDraft)}>I'm Feeling Lucky</button></div>
              </div>  : previewScene.type === 'live-search-autocomplete' && previewContent?.type === 'live-search-autocomplete' ? <section className={`chrome-search-entry chrome-live-autocomplete${showLiveAutocompleteCaret ? ' is-typing' : ''}`}><form className="chrome-search-entry-bar" onSubmit={event => { event.preventDefault(); setPlaying(false); submitSearch(previewContent.query); }}><button type="button" aria-label="Back to search history" onClick={() => { const history = project.scenes.find(item => item.type === 'search-entry'); if (history) selectScene(history.id); }}><ArrowLeft size={20}/></button><div className="chrome-autocomplete-input-wrap"><input aria-label="Search Google or type URL" placeholder="Search Google or type URL" autoFocus value={liveAutocompleteQuery} readOnly={playing} onChange={event => { playbackElapsedRef.current = 0; setSceneProgress(0); handleSearchDraftChange(event.target.value); }}/>{showLiveAutocompleteCaret && <span className="chrome-typewriter-caret" aria-hidden="true" style={{ left: `min(calc(100% - 2px), ${measureTextAdvancePx(liveAutocompleteQuery, '400 15px Arial, Helvetica, sans-serif')}px)` }}/>}</div>{previewContent.query && <button type="button" aria-label="Clear search" onClick={() => { setPlaying(false); playbackElapsedRef.current = 0; setSceneProgress(0); setSearchDraft(''); handleSearchDraftChange(''); }}><X size={20}/></button>}<Mic size={21}/></form><div className="chrome-search-suggestion-list">{liveAutocompleteSuggestions.length ? liveAutocompleteSuggestions.map((suggestion,index) => <div className="chrome-search-suggestion" key={suggestion}><span className="chrome-search-suggestion-icon"><Search size={19}/></span><button className="chrome-search-suggestion-text" onClick={() => { setPlaying(false); playbackElapsedRef.current = 0; setSceneProgress(0); setSearchDraft(suggestion); submitSearch(suggestion); }}>{suggestion}</button><button className="chrome-search-suggestion-insert" aria-label={'Use '+suggestion} onClick={() => { setPlaying(false); playbackElapsedRef.current = 0; setSceneProgress(0); setSearchDraft(suggestion); handleSearchDraftChange(suggestion); }}><ArrowUpLeft size={21}/></button></div>) : <div className="chrome-search-suggestion-empty">{'No autocomplete suggestions yet. Add them in this scene’s Content panel or Browser settings.'}</div>}</div></section> : previewScene.type === 'search-results' && previewContent?.type === 'search-results' ? <div className="chrome-results">
                <div className="chrome-results-brand"><GoogleWordmark/><span className="chrome-results-account" role="img" aria-label={`Profile ${project.config.accountInitial}`}><svg className="chrome-results-account-initial-svg" viewBox="0 0 30 30" aria-hidden="true" focusable="false"><text x="15" y="15" textAnchor="middle" dominantBaseline="central">{project.config.accountInitial}</text></svg></span></div>
                <form className="chrome-results-search" onSubmit={event => { event.preventDefault(); const nextQuery = (resultsQueryDraft ?? previewContent.query).trim(); setResultsQueryDraft(null); submitSearch(nextQuery); }}><Search size={18}/><input aria-label="Search results query" value={(playing || isVideoExporting) ? previewContent.query : (resultsQueryDraft ?? previewContent.query)} onChange={event => setResultsQueryDraft(event.target.value)} onBlur={() => setResultsQueryDraft(null)}/><button type="button" aria-label="Clear search" onClick={() => setResultsQueryDraft('')}><X size={17}/></button><Mic size={18}/></form>
                <div className="chrome-result-categories">{['AI Mode','All','Images','News','Forums','Short videos','Shopping','Maps','Books'].map(item => <button key={item} className={previewContent.activeCategory === item ? 'active' : ''} onClick={() => item === 'Images' ? openImageSearchScene() : updateScene(current => current.content.type === 'search-results' ? ({ ...current, content: { ...current.content, activeCategory: item as typeof current.content.activeCategory } }) : current)}>{item}</button>)}</div>
                {previewContent.aiOverview.enabled && <section className="chrome-ai-overview"><div className="chrome-ai-overview-heading"><Sparkles size={17} aria-hidden="true"/><span className="chrome-ai-overview-heading-label">AI Overview</span></div><p className="chrome-ai-overview-answer">{previewContent.aiOverview.answer}</p>{previewContent.aiOverview.sources.length > 0 && <div className="chrome-ai-overview-sources">{previewContent.aiOverview.sources.map(source => <small key={source.url} className="chrome-ai-overview-source">{source.name}</small>)}</div>}<button type="button" className={`chrome-ai-overview-toggle${previewContent.aiOverview.expanded ? ' expanded' : ''}`} onClick={() => updateScene(current => current.content.type === 'search-results' ? ({ ...current, content: { ...current.content, aiOverview: { ...current.content.aiOverview, expanded: !current.content.aiOverview.expanded } } }) : current)}><span className="chrome-ai-overview-toggle-label">{previewContent.aiOverview.expanded ? 'Show less' : 'Show more'}</span>{previewContent.aiOverview.expanded ? <ChevronUp size={16} className="chrome-ai-overview-toggle-icon" aria-hidden="true"/> : <ChevronDown size={16} className="chrome-ai-overview-toggle-icon" aria-hidden="true"/>}</button></section>}
                {previewContent.sections.filter(section=>section.enabled).map(section=><div className="chrome-serp-module-wrap" key={section.id}><section className={'chrome-serp-section chrome-serp-'+section.type}><h3>{section.title}</h3>
                  {section.type==='people-also-ask'&&section.items.map((item,index)=>{
                    const paaKey = `${section.id}:${index}`;
                    const isOpen = openPaaKeys.has(paaKey);
                    return <div className="chrome-paa-item" key={index}>
                      <button
                        type="button"
                        className={`chrome-paa-question${isOpen ? ' open' : ''}`}
                        aria-expanded={isOpen}
                        onClick={() => setOpenPaaKeys(current => {
                          const next = new Set(current);
                          if (next.has(paaKey)) next.delete(paaKey);
                          else next.add(paaKey);
                          return next;
                        })}
                      >
                        <span>{item.question||'Question'}</span>
                        <ChevronDown size={17} aria-hidden="true"/>
                      </button>
                      {isOpen && <p className="chrome-paa-answer">{item.answer||''}</p>}
                    </div>;
                  })}
                  {section.type==='images'&&<>
                    <div className="chrome-serp-image-grid">{section.items.slice(0,4).map((item,index)=><article key={index}>
                      <button type="button" onClick={()=>openImageSearchScene(section.items)} aria-label={'Open image results for '+(item.title||'image')}>{item.image && resolveImageSource(item.image) ? <img src={resolveImageSource(item.image)} alt={item.title||''}/> : <div className="chrome-serp-placeholder-image"><EditorialArtworkThumb title={item.title||previewContent.query} subtitle={item.source} theme={item.theme} aspect="landscape"/></div>}</button>
                      <b>{item.title||'Image result'}</b><small>{item.source||''}</small>
                    </article>)}</div>
                    <button className="chrome-serp-more" onClick={()=>openImageSearchScene(section.items)}>More images <ArrowRight size={14}/></button>
                  </>}
                  {section.type==='videos'&&<>
                    <div className="chrome-serp-carousel">{section.items.map((item,index)=><article key={index}>{item.thumbnail && resolveImageSource(item.thumbnail) ? <img src={resolveImageSource(item.thumbnail)} alt={item.title||''}/>:<div className="chrome-serp-placeholder-image"><EditorialArtworkThumb title={item.title||previewContent.query} subtitle={item.channel||item.source} theme={item.theme} badge={item.duration||'0:48'} aspect="portrait"/></div>}<b>{item.title||'Video result'}</b><small>{item.channel||item.source||'Video'} · {item.duration||'0:48'}</small></article>)}</div>
                    <button className="chrome-serp-more" onClick={()=>{setTab('content');setToast('Edit the Short videos module in the Content panel.')}}>More short videos <ArrowRight size={14}/></button>
                  </>}
                  {section.type==='related-searches'&&<div className="chrome-serp-related">{section.items.map((item,index)=><div key={index}><Search size={15}/><span>{item.text||item.query||item.title||'Related search'}</span><ArrowUpLeft size={15}/></div>)}</div>}
                  {section.type==='products'&&<div className="chrome-serp-carousel">{section.items.map((item,index)=><article key={index}>{item.image && resolveImageSource(item.image) ? <img src={resolveImageSource(item.image)} alt={item.title||''}/>:<div className="chrome-serp-placeholder-image"><EditorialArtworkThumb title={item.title||previewContent.query} subtitle={item.source} theme={item.theme} aspect="square"/></div>}<b>{item.title||'Product result'}</b><small>{item.price||''} {item.source||''}</small></article>)}</div>}
                  {section.type==='featured-snippet'&&section.items.map((item,index)=><div className="chrome-serp-featured" key={index}><b>{item.heading||''}</b><p>{item.text||''}</p></div>)}
                  {section.type==='knowledge-panel'&&section.items.map((item,index)=><div className="chrome-serp-knowledge" key={index}>{item.image && resolveImageSource(item.image) && <img src={resolveImageSource(item.image)} alt=""/>}<b>{item.heading||''}</b><p>{item.description||''}</p></div>)}
                </section>{section.type==='images' && previewContent.sections.find(item=>item.enabled&&item.type==='images')?.id===section.id && organicResults}</div>)}
                {!previewContent.sections.some(section=>section.enabled&&section.type==='images') && organicResults}
              </div>  : previewScene.type === 'image-search' && previewContent?.type === 'image-search' ? <div className="chrome-image-search">
                <div className="chrome-image-search-brand"><GoogleWordmark doodle/><span className="chrome-results-account" role="img" aria-label={`Profile ${project.config.accountInitial}`}><svg className="chrome-results-account-initial-svg" viewBox="0 0 30 30" aria-hidden="true" focusable="false"><text x="15" y="15" textAnchor="middle" dominantBaseline="central">{project.config.accountInitial}</text></svg></span></div>
                <form className="chrome-results-search" onSubmit={event=>{event.preventDefault();const query=previewContent.query.trim();if(query) { updateProject(current=>({...current,updatedAt:new Date().toISOString(),scenes:current.scenes.map(item=>item.id===previewScene.id?{...item,title:'Images: '+query}:item)})); setToast('Image search query updated. Update the image cards in Content to match it.'); }}}><Search size={18}/><input aria-label="Google Images search query" value={previewContent.query} onChange={event=>updateScene(current=>current.content.type==='image-search'?({...current,content:{...current.content,query:event.target.value}}):current)} placeholder="Search images"/>{previewContent.query && <button type="button" aria-label="Clear search" onClick={()=>updateScene(current=>current.content.type==='image-search'?({...current,content:{...current.content,query:''}}):current)}><X size={17}/></button>}<Mic size={18}/></form>
                <div className="chrome-result-categories">{['AI Mode','All','Images','News','Forums','Short videos'].map(item=><button key={item} className={item==='Images'?'active':''} onClick={()=>{if(item!=='Images')submitSearch(previewContent.query)}}>{item}</button>)}</div>
                <section className="chrome-image-sponsored">
                  <div className="chrome-image-section-heading"><h3>Sponsored Products</h3><button aria-label="Sponsored product options" onClick={()=>setToast('Sponsored product options')}><MoreVertical size={16}/></button></div>
                  {previewContent.sponsoredProducts.length ? <div className="chrome-image-product-carousel">{previewContent.sponsoredProducts.map(product=><article key={product.id}>
                    <div className="chrome-image-product-photo">{product.image && resolveImageSource(product.image) ? <img src={resolveImageSource(product.image)} alt={product.title}/> : <div className="chrome-image-product-placeholder"><Camera size={25}/></div>}</div>
                    <b>{product.title||'Sponsored product'}</b><strong>{product.price}</strong><small>{product.merchant}</small>
                    {normalizeExternalUrl(product.shopUrl) ? <a href={normalizeExternalUrl(product.shopUrl)} target="_blank" rel="noreferrer">Shop now</a> : <button onClick={()=>setToast('Add a valid http(s) Shop Now URL in the Sponsored Products editor.')}>Shop now</button>}
                  </article>)}</div> : <div className="chrome-image-empty">Add sponsored product cards in the Content panel.</div>}
                </section>
                <section className="chrome-image-results">
                  <div className="chrome-image-grid">{(scrollBehavior?.onEnd === 'load-more' ? previewContent.images.slice(0,visibleImageCount) : previewContent.images).map(imageItem=><article className="chrome-image-card" key={imageItem.id}>
                    <button type="button" className="chrome-image-card-photo" onClick={()=>openImagePreview(imageItem)} aria-label={'Preview '+imageItem.title}>
                      {imageItem.image && resolveImageSource(imageItem.image) ? <img loading="lazy" src={resolveImageSource(imageItem.image)} alt={imageItem.title}/> : <div className="chrome-image-placeholder"><EditorialArtworkThumb title={imageItem.title||previewContent.query} subtitle={imageItem.source} aspect="landscape"/></div>}
                    </button>
                    <div className="chrome-image-card-meta"><div><b>{imageItem.title||'Image result'}</b><small>{imageItem.source}</small></div><button className={imageItem.saved?'saved':''} aria-label={imageItem.saved?'Remove saved image':'Save image'} onClick={()=>updateImageSearchResult(imageItem.id,{saved:!imageItem.saved})}><Bookmark size={17}/></button></div>
                  </article>)}</div>
                  {previewContent.images.length===0 && <div className="chrome-image-empty">No image results yet. Add image cards in the Content panel.</div>}
                  {scrollBehavior?.onEnd === 'load-more' && <div className="chrome-image-grid-sentinel" ref={imageGridSentinelRef}>{visibleImageCount<previewContent.images.length ? <span>Loading more images…</span> : previewContent.images.length>8 ? <span>You've reached the end of these image results.</span> : null}</div>}
                </section>

              </div>: previewScene.type === 'image-preview' && previewContent?.type === 'image-preview' ? <div className="chrome-image-preview">
                <header className="chrome-image-preview-source">
                  <div className="chrome-image-preview-favicon">
                    {previewContent.featured.favicon && resolveImageSource(previewContent.featured.favicon)
                      ? <img src={resolveImageSource(previewContent.featured.favicon)} alt=""/>
                      : <Globe size={19}/>}
                  </div>
                  <div className="chrome-image-preview-publisher">
                    <b>{previewContent.featured.source || 'Image source'}</b>
                    <small>{previewContent.featured.url || 'Source website not provided'}</small>
                  </div>
                  <button type="button" aria-label="More image source options" onClick={()=>setToast('Image source options')}><MoreVertical size={19}/></button>
                  <button type="button" aria-label="Close image preview" onClick={closeImagePreview}><X size={21}/></button>
                </header>
                <section className="chrome-image-preview-featured">
                  <div className="chrome-image-preview-photo">
                    {previewContent.featured.image && resolveImageSource(previewContent.featured.image)
                      ? <img src={resolveImageSource(previewContent.featured.image)} alt={previewContent.featured.title || 'Selected image'}/>
                      : <div className="chrome-image-placeholder"><EditorialArtworkThumb title={previewContent.featured.title||previewContent.query} subtitle={previewContent.featured.source} aspect="landscape"/></div>}
                    <button type="button" aria-label="Search image with Google Lens" onClick={()=>setToast('Google Lens visual search is simulated in this preview.')}><Camera size={18}/></button>
                  </div>
                  <h2>{previewContent.featured.title || 'Image result'}</h2>
                  <div className="chrome-image-preview-actions">
                    {normalizeExternalUrl(previewContent.featured.url)
                      ? <a className="chrome-image-preview-visit" href={normalizeExternalUrl(previewContent.featured.url)} target="_blank" rel="noreferrer">Visit <ArrowUpRight size={15}/></a>
                      : <button className="chrome-image-preview-visit" type="button" onClick={()=>setToast('Add the original webpage URL to this image in the Images editor.')}>Visit <ArrowUpRight size={15}/></button>}
                    <button type="button" aria-label="Share image" onClick={()=>{void shareImagePreview(previewContent.featured);}}><Share2 size={18}/> Share</button>
                    <button type="button" className={previewContent.featured.saved?'saved':''} aria-label={previewContent.featured.saved?'Remove saved image':'Save image'} onClick={()=>updateImagePreviewImage(previewContent.featured.id,{saved:!previewContent.featured.saved})}><Bookmark size={18}/> {previewContent.featured.saved?'Saved':'Save'}</button>
                  </div>
                </section>
                <section className="chrome-image-preview-related">
                  <h3>Related images</h3>
                  <div className="chrome-image-preview-grid">
                    {previewContent.relatedImages.slice(0,visibleRelatedImageCount).map(relatedImage=><article className="chrome-image-preview-card" key={relatedImage.id}>
                      <button type="button" className="chrome-image-preview-card-photo" onClick={()=>openImagePreview(relatedImage)} aria-label={'Preview '+relatedImage.title}>
                        {relatedImage.image && resolveImageSource(relatedImage.image)
                          ? <img loading="lazy" src={resolveImageSource(relatedImage.image)} alt={relatedImage.title}/>
                          : <div className="chrome-image-placeholder"><EditorialArtworkThumb title={relatedImage.title||previewContent.query} subtitle={relatedImage.source} aspect="landscape"/></div>}
                      </button>
                      <div className="chrome-image-preview-card-meta">
                        <div><b>{relatedImage.title || 'Related image'}</b><small>{relatedImage.source}</small></div>
                        <button type="button" className={relatedImage.saved?'saved':''} aria-label={relatedImage.saved?'Remove saved image':'Save image'} onClick={()=>updateImagePreviewImage(relatedImage.id,{saved:!relatedImage.saved})}><Bookmark size={16}/></button>
                      </div>
                    </article>)}
                  </div>
                  {previewContent.relatedImages.length===0 && <div className="chrome-image-empty">No related images have been added to this search.</div>}
                  {visibleRelatedImageCount<previewContent.relatedImages.length && <div className="chrome-image-grid-sentinel" ref={relatedImagesSentinelRef}>Loading more related images…</div>}
                </section>
              </div> : previewScene.type === 'website' && previewContent?.type === 'website' ? <div key={previewScene.id + '-' + pageReloadKey} style={{ display: 'contents' }}><WebsiteScenePreview content={previewContent} resolveImageSource={resolveImageSource} onNavigate={navigateWebsite} onSearch={query => submitSearch(query)} onToast={setToast}/></div> : previewScene.type === 'incognito' && previewContent?.type === 'incognito' ? <div className="chrome-incognito-scene"><div className="chrome-incognito-icon"><EyeOff size={35}/></div><h2>{previewContent.heading}</h2><p>{previewContent.description}</p><div className="chrome-incognito-details">{previewContent.details.map((detail,index) => <div key={index}><b>{index + 1}</b><span>{detail}</span></div>)}</div><button onClick={() => { const home = project.scenes.find(item => item.type === 'new-tab'); if (home) showSceneInPreview(home.id); }}>Back to New Tab</button></div> : <div className="chrome-placeholder-scene"><Globe size={28}/><h3>{previewScene.title}</h3><p>This browser scene is ready for content and interaction design in the next implementation stage.</p></div>)}

              {tabSwitcherOpen && scene.type !== 'tab-overview' && <div className="chrome-tab-switcher" role="dialog" aria-label="Open tabs">
                <header><b>{project.config.tabs.length} tabs</b><button aria-label="Close tab switcher" onClick={() => setTabSwitcherOpen(false)}><X size={18}/></button></header>
                <div className="chrome-tab-switcher-actions"><button aria-label="Create new tab" onClick={() => {
                  const groupId = project.config.tabGroups.find(group => group.id === project.config.tabs.find(item => item.id === project.config.activeTabId)?.groupId)?.id;
                  createBrowserTab('new-tab', groupId, true);
                }}><Plus size={15}/> New tab</button><button onClick={createTabGroup}><Plus size={15}/> New group</button></div>
                {project.config.tabGroups.map(group => <section className="chrome-tab-group" key={group.id}><div className="chrome-tab-group-heading"><span className={'chrome-group-dot '+group.color}/><input aria-label={'Group name '+group.title} value={group.title} maxLength={60} onChange={event => updateTabGroup(group.id,event.target.value,group.color)}/><select aria-label={'Group color '+group.title} value={group.color} onChange={event => updateTabGroup(group.id,group.title,event.target.value as typeof group.color)}><option value="grey">Grey</option><option value="blue">Blue</option><option value="red">Red</option><option value="yellow">Yellow</option><option value="green">Green</option><option value="pink">Pink</option><option value="purple">Purple</option><option value="cyan">Cyan</option></select><button aria-label={'Remove group '+group.title} onClick={() => removeTabGroup(group.id)}><Trash2 size={14}/></button></div>{project.config.tabs.filter(item => item.groupId === group.id).map(item => <div className={'chrome-tab-card '+(item.id === project.config.activeTabId ? 'active' : '')} key={item.id}><button className="chrome-tab-card-open" onClick={() => activateBrowserTab(item.id)}><span>{item.incognito ? <EyeOff size={16}/> : <Globe size={16}/>}</span><b>{item.title}</b></button><button onClick={() => moveTabToGroup(item.id,undefined)}>Ungroup</button><button aria-label={'Close '+item.title} onClick={() => closeBrowserTab(item.id)}><X size={15}/></button></div>)}</section>)}
                <section className="chrome-tab-list">{project.config.tabs.filter(item => !item.groupId).map(item => <div className={'chrome-tab-card '+(item.id === project.config.activeTabId ? 'active' : '')} key={item.id}><button className="chrome-tab-card-open" onClick={() => activateBrowserTab(item.id)}><span>{item.incognito ? <EyeOff size={16}/> : <Globe size={16}/>}</span><b>{item.title}</b></button>{project.config.tabGroups.map(group => <button key={group.id} aria-label={'Move '+item.title+' to '+group.title} onClick={() => moveTabToGroup(item.id,group.id)}><span className={'chrome-group-dot '+group.color}/></button>)}<button aria-label={'Close '+item.title} onClick={() => closeBrowserTab(item.id)}><X size={15}/></button></div>)}</section>
              </div>}
              {(menuOpen || scene.type === 'browser-menu') && <div className="chrome-menu-overlay" onMouseDown={event => { if (event.target === event.currentTarget) setMenuOpen(false); }}><div className="chrome-menu-toolbar"><button aria-label="Back" disabled={pageHistory.tabId !== project.config.activeTabId || pageHistory.index <= 0} onClick={() => navigatePageHistory(-1)}><ArrowLeft size={20}/></button><button aria-label="Forward" disabled={pageHistory.tabId !== project.config.activeTabId || pageHistory.index >= pageHistory.sceneIds.length - 1} onClick={() => navigatePageHistory(1)}><ArrowRight size={20}/></button><button aria-label="Bookmark" onClick={() => { leaveChromeMenuScene(); saveCurrentBookmark(); setMenuOpen(false); }}><Star size={20}/></button><button aria-label="Downloads" onClick={() => openChromePage('downloads')}><Download size={20}/></button><button aria-label="Reload" onClick={reloadWebsitePage}><RotateCw size={18}/></button></div>{chromeMenuItems.map(([id,label]) => <button key={id} className="chrome-menu-item" onClick={() => { leaveChromeMenuScene(); setMenuOpen(false); if (id === 'new-tab') createBrowserTab('new-tab'); else if (id === 'incognito') createBrowserTab('incognito'); else if (id === 'tab-group') { if (project.config.tabGroups.length) createBrowserTab('new-tab',project.config.tabGroups[0].id); else { const groupId = uid(); const next = newScene('new-tab','New Tab'); const tabItem = { id: uid(), sceneId: next.id, title: 'New Tab', groupId, incognito: false }; updateProject(current => ({ ...current, scenes: [...current.scenes,next], config: { ...current.config, tabGroups: [...current.config.tabGroups,{id:groupId,title:'New group',color:'blue'}], tabs: [...current.config.tabs,tabItem], activeTabId: tabItem.id } })); setChromePage(null); setActiveSceneId(next.id); } } else if (id === 'history') openChromePage('history'); else if (id === 'bookmarks') openChromePage('bookmarks'); else if (id === 'downloads') openChromePage('downloads'); else if (id === 'recent') { setChromePage(null); setTabSwitcherOpen(true); } else if (id === 'gemini') openChromePage('gemini'); else if (id === 'customise') openChromePage('customise'); else if (id === 'settings') openChromePage('settings'); else if (id === 'clear') openChromePage('clear'); else if (id === 'help') openChromePage('help'); else if (id === 'default') openChromePage('default'); }}><span>{id === 'new-tab' || id === 'tab-group' ? <Plus/> : id === 'incognito' ? <EyeOff/> : id === 'history' ? <Clock3/> : id === 'downloads' ? <Download/> : id === 'bookmarks' ? <Bookmark/> : id === 'settings' ? <Settings/> : id === 'help' ? <CircleHelp/> : id === 'clear' ? <Trash2/> : id === 'gemini' ? <Sparkles/> : id === 'recent' ? <Menu/> : <Globe/>}</span>{label}</button>)}</div>}
            </div>
          </div>
          </DeviceViewportFrame>
          {playing && <div className="browser-playback"><div><span style={{ width: sceneProgress + '%' }}/></div><small>Playing: {scene.title}</small><button disabled={isVideoExporting} onClick={() => { setPlaying(false); setSceneProgress(0); playbackElapsedRef.current = 0; actionRuntimeRef.current = createBrowserActionRuntimeState(scene.id); resetPreviewScrollPosition(); }}>Stop</button></div>}
          <div className="browser-preview-hint">This is a fictional browser simulation. Search results and websites are creator-authored.</div>
        </div>
      </div>
    </>}
    {toast && <div className="browser-toast" role="status">{toast}<button aria-label="Dismiss notification" onClick={() => setToast('')}><X size={13}/></button></div>}
  </section>;
}
