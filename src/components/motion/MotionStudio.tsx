import {
  Activity,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  Eye,
  EyeOff,
  Film,
  ImagePlus,
  Layers,
  Lock,
  Maximize2,
  Mic,
  Minimize2,
  Music,
  PanelLeft,
  PanelRight,
  Pause,
  Play,
  Plus,
  Redo2,
  RotateCcw,
  Settings2,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Undo2,
  Unlock,
  UserRound,
  Upload,
  Volume2,
  VolumeX,
  Wand2,
  X,
} from 'lucide-react';
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState, type MouseEvent, type PointerEvent } from 'react';
import { renderMotionFrameToCanvas } from '../../lib/motion/motionCanvasEngine';
import {
  MOTION_CREATIVE_BLOCKS,
  type CreativeBlockCategory,
  type CreativeBlockDefinition,
} from '../../lib/motion/motionCreativeBlocks';
import { ILLUSTRATION_CATALOG, type IllustrationPresetId } from '../../lib/motion/motionCutoutLibrary';
import {
  createBlankMotionProject,
  createBalanced2DAssetShowcaseTemplate,
  createGeographicExplainerTemplate,
  createPaperCutoutDocumentaryTemplate,
  createBalanced2DAssetShowcaseVariant,
} from '../../lib/motion/motionTemplates';
import { createPremiumHeadphoneRealismProject } from '../../lib/motion/motionRealismDemoStories';
import { createPressSendExplainerTemplate } from '../../lib/motion/motionStoryTemplates';
import { buildCuratedStoryStoryboard, getCuratedStoryById } from '../../lib/motion/motionStoryCatalog';
import { compileStoryboardToMotionProject } from '../../lib/motion/motionProductionCompiler';
import LastBroadcastProductionPanel from './LastBroadcastProductionPanel';
import QuizareCampaignModal from './QuizareCampaignModal';
import {
  applyBlenderInspectionToLastBroadcastProject,
  isLastBroadcastProject,
  type LastBroadcastBlenderInspectionManifest,
} from '../../lib/motion/lastBroadcastProduction';
import { getLastBroadcastSourceStatus } from '../../services/creativeProductionService';
import type { MotionThreeRenderer } from '../../lib/motion/motionThreeRenderer';
import type { MotionLocalReviewPreviewSession } from '../../lib/motion/motionReviewPreview';
import {
  applyCameraPresetToScene,
  applyMotionPresetToLayer,
  canvasDeltaToLayerWorldDelta,
  computeAudioTrackGainWithDucking,
  computeVideoLayerTimeSec,
  evaluateMotionProjectAtTime,
  getProjectDurationMs,
  getSceneTimeRanges,
  hitTestEvaluatedLayers,
} from '../../lib/motion/motionTimeline';
import {
  createDefaultCamera,
  createDefaultShadow,
  MOTION_RESOLUTION_PRESETS,
  type MotionAspectRatio,
  type MotionAudioTrack,
  type MotionBlendMode,
  type MotionColorGrade,
  type MotionEasingType,
  type MotionFps,
  type MotionLayer,
  type MotionLayerKind,
  type MotionPresetId,
  type MotionProject,
  type MotionScene,
  type MotionShapeType,
  type MotionThreeLightingPreset,
  type MotionThreePrimitive,
  type MotionThreeAnimationBehavior,
  type MotionTrackProperty,
  type MotionTransitionType,
} from '../../lib/motion/motionTypes';
import {
  exportMotionFrameImageBlob,
  recordMotionProjectLocalVideo,
  type MotionExportProgress,
  type MotionLocalVideoFormat,
} from '../../lib/motion/motionVideoExporter';
import { collectMotionProjectAssetCredits, formatMotionAssetCredits, type MotionAssetCredit } from '../../lib/motion/motionAssetAttribution';
import { collectMotionObjectKeys } from '../../lib/motion/motionAssets';
import MotionCharacterCatalog from './MotionCharacterCatalog';
import { applyCharacterProfile } from '../../lib/motion/motionCharacterProfiles';
import { MOTION_SCENE_COMPOSITIONS, applyMotionSceneComposition, type MotionSceneCompositionId } from '../../lib/motion/motionSceneComposition';
import { applyMotionThreeStarterRecommendations, getAvailableMotionThreeStarterAssets } from '../../lib/motion/motionThreeStarterCollection';
import type { ExportVideoBitrateMbps } from '../../lib/exportCanvas';
import { getR2DownloadUrl, isAbortError, uploadMediaToR2WithMeta } from '../../services/r2Service';
import type { FirebaseSession } from '../../services/firebaseRest';
import type { ClientTrackedExportJob } from '../../services/exportJobService';
import type { MotionAiBrief } from '../../lib/motion/motionAiTypes';
import MotionAiModal from './MotionAiModal';
import MotionTemplateLibraryModal from './MotionTemplateLibraryModal';
import { MotionGltfAssetInspector } from './MotionGltfAssetInspector';
import MotionAiReviseDrawer from './MotionAiReviseDrawer';
import MotionProductionRunPanel from './MotionProductionRunPanel';
import MotionVoiceoverStudioModal from './MotionVoiceoverStudioModal';
import './motionStudio.css';

const MotionAssetReviewCenterModal = lazy(() => import('./MotionAssetReviewCenterModal'));

function createDefaultMotionThreeBehavior(type: MotionThreeAnimationBehavior['type']): MotionThreeAnimationBehavior {
  switch (type) {
    case 'orbit': return { type, axis: 'y', radius: 1.2, speed: 0.6, phase: 0 };
    case 'float': return { type, axis: 'y', amplitude: 0.2, speed: 1.2, phase: 0 };
    case 'rotate': return { type, axis: 'y', speed: 0.7, phase: 0 };
    case 'pulse': return { type, amplitude: 0.08, speed: 2, phase: 0 };
    case 'path-follow': return { type, points: [[0, 0, 0], [0.8, 0.2, 0], [0, 0, 0]], durationMs: 3000, loop: true };
    case 'entrance': return { type, startMs: 0, durationMs: 700, fromScale: 0.72 };
    case 'exit': return { type, startMs: 1800, durationMs: 700, toScale: 0.82 };
    case 'explode': return { type, distance: 0.35, speed: 1, phase: 0 };
    default: return { type: 'float', axis: 'y', amplitude: 0.2, speed: 1.2, phase: 0 };
  }
}

interface MotionStudioProps {
  project: MotionProject;
  onChange: (next: MotionProject) => void;
  onBack: () => void;
  session: FirebaseSession | null;
  onRequireSignIn: (reason: string) => void;
  onStartMp4Export: (params: {
    project: MotionProject;
    bitrateMbps: ExportVideoBitrateMbps;
    imageCache: Map<string, HTMLImageElement>;
  }) => Promise<void>;
  activeExportJobs: ClientTrackedExportJob[];
  initialOpenAi?: boolean;
  onConsumedInitialOpenAi?: () => void;
}

function formatTimecode(ms: number): string {
  const safe = Math.max(0, ms);
  const totalSec = Math.floor(safe / 1000);
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  const cs = Math.floor((safe % 1000) / 10);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(cs).padStart(2, '0')}`;
}

function createNewLayer(kind: MotionLayerKind, project: MotionProject, sceneDurationMs: number, zIndex: number): MotionLayer {
  const id = `layer-${crypto.randomUUID().slice(0, 8)}`;
  const cx = Math.round(project.width / 2);
  const cy = Math.round(project.height / 2);
  const base: MotionLayer = {
    id,
    name: `New ${kind}`,
    kind,
    x: cx,
    y: cy,
    width: 340,
    height: 120,
    scaleX: 1,
    scaleY: 1,
    rotation: 0,
    opacity: 1,
    anchorX: 0.5,
    anchorY: 0.5,
    zIndex,
    color: '#ffffff',
    backgroundColor: 'transparent',
    borderColor: 'transparent',
    borderWidth: 0,
    borderRadius: 8,
    shadow: createDefaultShadow(false),
    blur: 0,
    mask: 'none',
    clipOverflow: false,
    visible: true,
    locked: false,
    startMs: 0,
    endMs: sceneDurationMs,
    tracks: [],
  };

  switch (kind) {
    case 'text':
      return {
        ...base,
        name: 'Text Headline',
        width: 680,
        height: 96,
        textConfig: {
          content: 'NEW HEADLINE',
          fontFamily: 'Plus Jakarta Sans, system-ui, sans-serif',
          fontSize: 42,
          fontWeight: 800,
          align: 'center',
          letterSpacing: 0.5,
          lineHeight: 1.15,
          revealMode: 'word',
        },
      };
    case 'shape':
      return {
        ...base,
        name: 'Accent Shape',
        width: 260,
        height: 110,
        backgroundColor: '#0284c7',
        borderColor: '#38bdf8',
        borderWidth: 2,
        shapeConfig: { shapeType: 'rect', accentColor: '#38bdf8', label: 'CALLOUT', sublabel: 'Subtitle' },
      };
    case 'video':
      return {
        ...base,
        name: 'Video Clip',
        width: Math.round(project.width * 0.65),
        height: Math.round(project.height * 0.65),
        backgroundColor: '#0f172a',
        borderColor: '#334155',
        borderWidth: 2,
        borderRadius: 12,
        mediaConfig: {
          fit: 'cover',
          trimStartMs: 0,
          playbackRate: 1,
          muted: true,
          volume: 1,
          loop: true,
        },
      };
    case 'map-2d':
      return {
        ...base,
        name: '2D Editorial Map',
        width: project.width,
        height: project.height,
        mapConfig: {
          region: 'taiwan-strait',
          style: 'editorial-flat',
          highlightCountries: [{ code: 'TW', fill: '#dc2626', stroke: '#ffffff', label: 'TAIWAN' }],
          pins: [{ id: 'p1', label: 'Taipei', lon: 121.55, lat: 25.03, color: '#dc2626', pulse: true, badgeStyle: 'dark' }],
          routes: [{ id: 'r1', fromLon: 118.1, fromLat: 24.48, toLon: 121.55, toLat: 25.03, color: '#dc2626', dashed: true }],
          showGrid: true,
        },
      };
    case 'map-3d':
      return {
        ...base,
        name: '3D Globe / Terrain',
        width: project.width,
        height: project.height,
        mapConfig: {
          region: 'pacific-corridor',
          style: 'globe-3d',
          highlightCountries: [{ code: 'TW', fill: '#ef4444' }],
          pins: [],
          routes: [{ id: 'arc-1', fromLon: 121, fromLat: 23.7, toLon: -122.1, toLat: 37.4, color: '#f97316', glow: true }],
        },
      };
    case 'object-3d':
      return {
        ...base,
        name: '3D Silicon Wafer',
        width: 360,
        height: 360,
        color: '#38bdf8',
        threeConfig: { primitive: 'silicon-wafer', metalness: 0.85, roughness: 0.22, spinSpeed: 0.8, lightingPreset: 'studio' },
      };
    case 'chart':
      return {
        ...base,
        name: 'Animated Bar Chart',
        width: 540,
        height: 280,
        backgroundColor: 'rgba(15, 23, 42, 0.85)',
        borderColor: 'rgba(148, 163, 184, 0.3)',
        borderWidth: 1,
        chartConfig: {
          chartType: 'bar',
          title: 'Key Metric Comparison',
          unit: '%',
          showValues: true,
          data: [
            { label: 'Region A', value: 78, color: '#38bdf8' },
            { label: 'Region B', value: 45, color: '#f97316' },
            { label: 'Region C', value: 24, color: '#22c55e' },
          ],
        },
      };
    case 'counter':
      return {
        ...base,
        name: 'Numeric Counter',
        width: 440,
        height: 180,
        color: '#facc15',
        counterConfig: { from: 0, to: 100, prefix: '$', suffix: 'M', fontSize: 78, subtitle: 'TOTAL VALUE', dashedRing: false },
      };
    case 'illustration':
      return {
        ...base,
        name: 'Cutout Illustration',
        width: 220,
        height: 160,
        illustrationConfig: { preset: 'jet-727', cutoutBorder: true, accentColor: '#dc2626', secondaryColor: '#f8fafc' },
      };
    case 'path':
      return {
        ...base,
        name: 'Animated Path',
        x: 0,
        y: 0,
        width: project.width,
        height: project.height,
        pathConfig: {
          points: [
            { x: Math.round(project.width * 0.18), y: Math.round(project.height * 0.65) },
            { x: Math.round(project.width * 0.5), y: Math.round(project.height * 0.42) },
            { x: Math.round(project.width * 0.82), y: Math.round(project.height * 0.35) },
          ],
          strokeColor: '#f97316',
          strokeWidth: 4,
          dashed: true,
          arrowHead: true,
        },
      };
    case 'particles':
      return {
        ...base,
        name: 'Particle Layer',
        width: project.width,
        height: project.height,
        particlesConfig: { style: 'cash-bills', count: 24, speed: 1, seed: 42, color: '#3f6212', secondaryColor: '#d9f99d' },
      };
    case 'evidence-card':
      return {
        ...base,
        name: 'Evidence Card',
        width: 280,
        height: 340,
        rotation: -3,
        shadow: createDefaultShadow(true),
        evidenceConfig: {
          title: 'EXHIBIT 01',
          subtitle: 'Documentary archive card',
          illustrationPreset: 'briefcase',
          pinColor: '#dc2626',
          tapeAngle: 12,
          showRedCircle: false,
        },
      };
    case 'stamp':
      return {
        ...base,
        name: 'Rubber Stamp',
        width: 380,
        height: 112,
        rotation: -6,
        stampConfig: { text: 'CLASSIFIED', subtext: 'ARCHIVE COPY', inkColor: '#dc2626', distressed: true },
      };
    default:
      return base;
  }
}

const LAYER_PRESETS: Array<{ id: MotionPresetId; label: string }> = [
  { id: 'fade', label: 'Fade' },
  { id: 'zoom', label: 'Zoom' },
  { id: 'slide', label: 'Slide' },
  { id: 'pop', label: 'Pop' },
  { id: 'bounce', label: 'Bounce' },
  { id: 'scale-reveal', label: 'Scale Reveal' },
  { id: 'typewriter', label: 'Typewriter' },
  { id: 'word-reveal', label: 'Word Reveal' },
  { id: 'wipe', label: 'Wipe' },
  { id: 'blur-reveal', label: 'Blur Reveal' },
  { id: 'path-move', label: 'Path Move' },
  { id: 'rotate', label: 'Rotate' },
  { id: 'float', label: 'Float' },
  { id: 'ken-burns-in', label: 'Ken Burns In' },
  { id: 'ken-burns-out', label: 'Ken Burns Out' },
  { id: 'lower-third-in', label: 'Lower-Third In' },
  { id: 'ticker-scroll', label: 'Ticker Scroll' },
];

type DockTab = 'scenes' | 'layers' | 'blocks' | 'assets' | 'audio' | 'characters';
type MobilePanel = 'scenes' | 'layers' | 'blocks' | 'assets' | 'audio' | 'characters' | 'inspector' | 'timeline';

export default function MotionStudio({
  project,
  onChange,
  onBack,
  session,
  onRequireSignIn,
  onStartMp4Export,
  activeExportJobs,
  initialOpenAi,
  onConsumedInitialOpenAi,
}: MotionStudioProps) {
  const [dockTab, setDockTab] = useState<DockTab>('layers');
  const [mobilePanel, setMobilePanel] = useState<MobilePanel>('layers');
  const [blockCategory, setBlockCategory] = useState<'all' | CreativeBlockCategory>('all');
  const [currentTimeMs, setCurrentTimeMs] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [previewScope, setPreviewScope] = useState<'project' | 'scene'>('project');
  const [selectedLayerId, setSelectedLayerId] = useState<string | null>(project.scenes[0]?.layers[0]?.id ?? null);
  const [assetSearch, setAssetSearch] = useState('');
  const [bitrateMbps, setBitrateMbps] = useState<ExportVideoBitrateMbps>(12);
  const [webmExportBusy, setWebmExportBusy] = useState(false);
  const [localExportFormat, setLocalExportFormat] = useState<MotionLocalVideoFormat | null>(null);
  const [frameSnapshotBusy, setFrameSnapshotBusy] = useState(false);
  const [webmExportProgress, setWebmExportProgress] = useState<MotionExportProgress | null>(null);
  const [webmExportNotice, setWebmExportNotice] = useState<{ type: 'error' | 'warning'; text: string } | null>(null);
  const [readyLocalExport, setReadyLocalExport] = useState<{
    url: string;
    filename: string;
    label: string;
    sizeBytes: number;
  } | null>(null);
  const readyLocalExportUrlRef = useRef<string | null>(null);
  const [exportAssetCredits, setExportAssetCredits] = useState<MotionAssetCredit[]>([]);
  const [kfProperty, setKfProperty] = useState<MotionTrackProperty>('x');
  const [kfEasing, setKfEasing] = useState<MotionEasingType>('ease-out');
  const [aiModalOpen, setAiModalOpen] = useState(Boolean(initialOpenAi));
  const [aiInitialBrief, setAiInitialBrief] = useState<Partial<MotionAiBrief> | null>(null);
  const [templateLibraryOpen, setTemplateLibraryOpen] = useState(false);
  const [assetReviewOpen, setAssetReviewOpen] = useState(false);
  const [reviseDrawerOpen, setReviseDrawerOpen] = useState(false);
  const [productionPanelOpen, setProductionPanelOpen] = useState(false);
  const [quizareCampaignOpen, setQuizareCampaignOpen] = useState(false);
  const [voiceoverModalOpen, setVoiceoverModalOpen] = useState(false);
  const [toolsMenuOpen, setToolsMenuOpen] = useState(false);
  const [exportMenuOpen, setExportMenuOpen] = useState(false);
  const [showDock, setShowDock] = useState(true);
  const [showInspector, setShowInspector] = useState(true);
  const [focusMode, setFocusMode] = useState(false);
  const toolsMenuRef = useRef<HTMLDivElement | null>(null);
  const exportMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!toolsMenuOpen && !exportMenuOpen) return;
    const handleClickOutside = (event: globalThis.MouseEvent) => {
      if (toolsMenuOpen && toolsMenuRef.current && !toolsMenuRef.current.contains(event.target as Node)) {
        setToolsMenuOpen(false);
      }
      if (exportMenuOpen && exportMenuRef.current && !exportMenuRef.current.contains(event.target as Node)) {
        setExportMenuOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setToolsMenuOpen(false);
        setExportMenuOpen(false);
      }
    };
    window.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [toolsMenuOpen, exportMenuOpen]);

  // Undo / Redo history stacks
  const [undoStack, setUndoStack] = useState<MotionProject[]>([]);
  const [redoStack, setRedoStack] = useState<MotionProject[]>([]);

  useEffect(() => {
    if (initialOpenAi) {
      setAiModalOpen(true);
      onConsumedInitialOpenAi?.();
    }
  }, [initialOpenAi, onConsumedInitialOpenAi]);

  const [resolvedAssetUrls, setResolvedAssetUrls] = useState<Record<string, string>>({});
  const [assetSyncStatus, setAssetSyncStatus] = useState<Record<string, 'uploading' | 'synced' | 'local-only' | 'loading' | 'error'>>({});
  const [assetUploadError, setAssetUploadError] = useState<string | null>(null);
  const [mediaRevision, setMediaRevision] = useState(0);
  const [localReviewPreviewSession, setLocalReviewPreviewSession] = useState<MotionLocalReviewPreviewSession | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const threeRef = useRef<MotionThreeRenderer | null>(null);
  const rendererFallbacksRef = useRef<Set<string>>(new Set());
  const imageCacheRef = useRef<Map<string, HTMLImageElement>>(new Map());
  const videoCacheRef = useRef<Map<string, HTMLVideoElement>>(new Map());
  const audioPlayersRef = useRef<Map<string, HTMLAudioElement>>(new Map());
  const ownedObjectUrlsRef = useRef<Set<string>>(new Set());
  const inFlightKeysRef = useRef<Map<string, AbortController>>(new Map());
  const refreshedKeysRef = useRef<Set<string>>(new Set());
  const webmExportAbortRef = useRef<AbortController | null>(null);
  const projectRef = useRef<MotionProject>(project);
  projectRef.current = project;
  const dragRef = useRef<{
    layerId: string;
    sceneId: string;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    preDragProject: MotionProject;
    moved: boolean;
    pointerId: number;
    parallaxDepth: number;
  } | null>(null);
  const assetInputRef = useRef<HTMLInputElement | null>(null);
  const audioInputRef = useRef<HTMLInputElement | null>(null);

  const sceneRanges = useMemo(() => getSceneTimeRanges(project), [project]);
  const totalDurationMs = useMemo(() => getProjectDurationMs(project), [project]);

  const evaluatedFrame = useMemo(
    () => evaluateMotionProjectAtTime(project, currentTimeMs),
    [project, currentTimeMs],
  );
  const activeScene = evaluatedFrame.activeScene.scene;
  const activeSceneRange = sceneRanges[evaluatedFrame.activeScene.sceneIndex] ?? sceneRanges[0];
  const selectedLayer = useMemo(
    () => activeScene.layers.find(l => l.id === selectedLayerId) ?? null,
    [activeScene, selectedLayerId],
  );
  const threeDiagnostics = selectedLayer?.kind === 'object-3d'
    ? threeRef.current?.getDiagnostics() ?? null
    : null;

  const resolvedAssetUrlsRef = useRef(resolvedAssetUrls);
  resolvedAssetUrlsRef.current = resolvedAssetUrls;
  useEffect(() => {
    rendererFallbacksRef.current.clear();
  }, [project.id]);

  const isLastBroadcast = isLastBroadcastProject(project);
  const handleSelectShotScene = useCallback((sceneId: string) => {
    const range = sceneRanges.find(r => r.sceneId === sceneId);
    if (!range) return;
    setIsPlaying(false);
    setCurrentTimeMs(range.startMs);
    const targetScene = projectRef.current.scenes.find(s => s.id === sceneId);
    setSelectedLayerId(targetScene?.layers[0]?.id ?? null);
  }, [sceneRanges]);

  const handleLastBroadcastInspectionReady = useCallback((manifest: LastBroadcastBlenderInspectionManifest) => {
    if (!isLastBroadcastProject(projectRef.current)) return;
    const hasVerifiedPreviews = manifest.shots.some(s => Boolean(s.previewUrl && s.previewSha256));
    if (!hasVerifiedPreviews) return;
    const currentStatus = (projectRef.current.aiMeta?.productionBible as { inspectionVerifiedAt?: string } | undefined)?.inspectionVerifiedAt;
    if (currentStatus === manifest.inspectedAt && projectRef.current.assets.some(a => a.id.startsWith('lb-asset-preview-'))) return;
    onChange(applyBlenderInspectionToLastBroadcastProject(projectRef.current, manifest));
  }, [onChange]);

  // Hydrate verified Blender previews when The Last Broadcast opens (zero Firestore, zero Gemini).
  useEffect(() => {
    if (!isLastBroadcast) return;
    let cancelled = false;
    void getLastBroadcastSourceStatus()
      .then(status => {
        if (!cancelled && status.inspection) {
          handleLastBroadcastInspectionReady(status.inspection);
        }
      })
      .catch(() => undefined);
    return () => { cancelled = true; };
  }, [isLastBroadcast, project.id, handleLastBroadcastInspectionReady]);

  const projectUses3D = useMemo(
    () => project.scenes.some(s => s.layers.some(l => l.visible && (l.kind === 'map-3d' || l.kind === 'object-3d'))),
    [project.scenes],
  );

  // Recreate the renderer when the scoped local-review capability changes.
  // This keeps ordinary editing fail-closed while allowing the explicit QA preview
  // session to load only its allowlisted pending GLTF/HDRI assets.
  useEffect(() => {
    threeRef.current?.dispose();
    threeRef.current = null;
    if (!projectUses3D) return;

    let cancelled = false;
    void import('../../lib/motion/motionThreeRenderer').then(({ MotionThreeRenderer }) => {
      if (cancelled) return;
      threeRef.current = new MotionThreeRenderer({
        localReviewPreview: localReviewPreviewSession,
      });
      setMediaRevision(r => r + 1);
    });
    return () => {
      cancelled = true;
      threeRef.current?.dispose();
      threeRef.current = null;
    };
  }, [projectUses3D, localReviewPreviewSession]);

  useEffect(() => {
    const renderer = threeRef.current;
    if (!renderer) return;
    const threeLayers = project.scenes.flatMap(scene =>
      scene.layers.filter(layer => layer.visible && (layer.kind === 'map-3d' || layer.kind === 'object-3d')),
    );
    const gltfLayers = threeLayers.filter(layer => layer.kind === 'object-3d' && layer.threeConfig?.gltfAsset);
    let cancelled = false;
    void Promise.all([
      renderer.prepareEnvironmentAssets(threeLayers),
      renderer.prepareGltfAssets(gltfLayers),
    ]).then(([envResult, gltfResult]) => {
      if (!cancelled) {
        if (envResult.loaded > 0 || gltfResult.loaded > 0) setMediaRevision(revision => revision + 1);
        const noticeParts: string[] = [];
        if (gltfResult.errors.length > 0) {
          const hasNoFallback = gltfLayers.some(layer => layer.threeConfig?.gltfAsset?.fallbackPolicy === 'none');
          noticeParts.push(
            hasNoFallback
              ? `Imported 3D asset awaiting review approval (visual fallback disabled): ${gltfResult.errors.join(' · ')}`
              : `Some 3D models are using their procedural fallback: ${gltfResult.errors.join(' · ')}`,
          );
        }
        if (envResult.errors.length > 0) {
          noticeParts.push(`HDRI lighting notice: ${envResult.errors.join(' · ')}`);
        }
        if (noticeParts.length > 0) {
          setWebmExportNotice({
            type: 'warning',
            text: noticeParts.join(' | '),
          });
        } else {
          // Asset-gate notices belong to the project currently being inspected.
          // Clear an old HDRI/GLTF warning after switching to a project whose
          // visible 3D assets prepared cleanly; preserve unrelated export errors.
          setWebmExportNotice(current =>
            current?.type === 'warning' &&
            (current.text.includes('HDRI lighting notice:') ||
              current.text.includes('Imported 3D asset awaiting review approval') ||
              current.text.includes('Some 3D models are using their procedural fallback'))
              ? null
              : current,
          );
        }
      }
    });
    return () => {
      cancelled = true;
    };
  }, [project.scenes, projectUses3D, mediaRevision]);

  useEffect(() => () => {
    webmExportAbortRef.current?.abort();
    webmExportAbortRef.current = null;
    if (readyLocalExportUrlRef.current) {
      URL.revokeObjectURL(readyLocalExportUrlRef.current);
      readyLocalExportUrlRef.current = null;
    }
    threeRef.current?.dispose();
    threeRef.current = null;
  }, []);

  // Abort all in-flight R2 URL requests on unmount or session change
  useEffect(() => {
    const controllers = inFlightKeysRef.current;
    return () => {
      for (const ctrl of controllers.values()) ctrl.abort();
      controllers.clear();
    };
  }, [session?.uid]);

  // Helper to resolve a single R2 objectKey independently without blocking other assets
  const resolveSingleObjectKey = useCallback(
    async (objectKey: string, forceRefresh = false) => {
      if (!session) return;
      if (!forceRefresh && (resolvedAssetUrlsRef.current[objectKey] || inFlightKeysRef.current.has(objectKey))) {
        return;
      }
      if (forceRefresh) {
        inFlightKeysRef.current.get(objectKey)?.abort();
      }
      const controller = new AbortController();
      inFlightKeysRef.current.set(objectKey, controller);
      setAssetSyncStatus(prev => ({ ...prev, [objectKey]: 'loading' }));
      try {
        const downloadUrl = await getR2DownloadUrl(objectKey, session, { signal: controller.signal });
        if (controller.signal.aborted) return;
        setResolvedAssetUrls(prev => {
          const previousUrl = prev[objectKey];
          if (previousUrl && previousUrl !== downloadUrl && ownedObjectUrlsRef.current.has(previousUrl)) {
            URL.revokeObjectURL(previousUrl);
            ownedObjectUrlsRef.current.delete(previousUrl);
          }
          return { ...prev, [objectKey]: downloadUrl };
        });
        setAssetSyncStatus(prev => ({ ...prev, [objectKey]: 'synced' }));
      } catch (error) {
        if (isAbortError(error) || controller.signal.aborted) return;
        setAssetSyncStatus(prev => ({ ...prev, [objectKey]: 'error' }));
      } finally {
        if (inFlightKeysRef.current.get(objectKey) === controller) {
          inFlightKeysRef.current.delete(objectKey);
        }
      }
    },
    [session],
  );

  // Progressively hydrate all durable R2 objectKeys referenced in this Motion project
  const projectObjectKeys = useMemo(() => collectMotionObjectKeys(project), [project]);
  useEffect(() => {
    if (!session || projectObjectKeys.length === 0) return;
    for (const objectKey of projectObjectKeys) {
      if (!resolvedAssetUrlsRef.current[objectKey] && !inFlightKeysRef.current.has(objectKey)) {
        void resolveSingleObjectKey(objectKey, false);
      }
    }
  }, [session, projectObjectKeys, resolveSingleObjectKey]);

  // Preload image & video assets into multi-key caches for deterministic canvas rendering
  useEffect(() => {
    const registerImage = (keys: Array<string | undefined>, url: string, objectKey?: string) => {
      const validKeys = keys.filter((k): k is string => Boolean(k));
      if (!url || validKeys.length === 0) return;
      const existing = imageCacheRef.current.get(url);
      if (existing) {
        for (const k of validKeys) imageCacheRef.current.set(k, existing);
        return;
      }
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => setMediaRevision(r => r + 1);
      img.onerror = () => {
        if (objectKey && session && !refreshedKeysRef.current.has(objectKey)) {
          refreshedKeysRef.current.add(objectKey);
          imageCacheRef.current.delete(url);
          void resolveSingleObjectKey(objectKey, true);
        }
      };
      img.src = url;
      imageCacheRef.current.set(url, img);
      for (const k of validKeys) imageCacheRef.current.set(k, img);
    };

    const registerVideo = (keys: Array<string | undefined>, url: string, objectKey?: string) => {
      const validKeys = keys.filter((k): k is string => Boolean(k));
      if (!url || validKeys.length === 0) return;
      const existing = videoCacheRef.current.get(url);
      if (existing) {
        for (const k of validKeys) videoCacheRef.current.set(k, existing);
        return;
      }
      const vid = document.createElement('video');
      vid.crossOrigin = 'anonymous';
      vid.muted = true;
      vid.playsInline = true;
      vid.preload = 'auto';
      vid.onloadeddata = () => setMediaRevision(r => r + 1);
      vid.onerror = () => {
        if (objectKey && session && !refreshedKeysRef.current.has(objectKey)) {
          refreshedKeysRef.current.add(objectKey);
          videoCacheRef.current.delete(url);
          void resolveSingleObjectKey(objectKey, true);
        }
      };
      vid.src = url;
      vid.load();
      videoCacheRef.current.set(url, vid);
      for (const k of validKeys) videoCacheRef.current.set(k, vid);
    };

    const assetById = new Map(project.assets.map(a => [a.id, a]));
    for (const asset of project.assets) {
      const url = (asset.objectKey ? resolvedAssetUrls[asset.objectKey] : undefined) || asset.localUrl || asset.dataUrl;
      if (!url) continue;
      if (asset.kind === 'image' || asset.kind === 'svg') {
        registerImage([asset.objectKey, asset.id, url, asset.localUrl, asset.dataUrl], url, asset.objectKey);
      } else if (asset.kind === 'video') {
        registerVideo([asset.objectKey, asset.id, url, asset.localUrl], url, asset.objectKey);
      }
    }
    for (const scene of project.scenes) {
      for (const layer of scene.layers) {
        if (!layer.mediaConfig) continue;
        const linked = layer.mediaConfig.assetId ? assetById.get(layer.mediaConfig.assetId) : undefined;
        const objectKey = layer.mediaConfig.objectKey || linked?.objectKey;
        const url =
          (objectKey ? resolvedAssetUrls[objectKey] : undefined) ||
          layer.mediaConfig.src ||
          linked?.localUrl ||
          linked?.dataUrl;
        if (!url) continue;
        if (layer.kind === 'image' || layer.kind === 'svg') {
          registerImage([objectKey, layer.mediaConfig.assetId, layer.mediaConfig.src, url], url, objectKey);
        } else if (layer.kind === 'video') {
          registerVideo([objectKey, layer.mediaConfig.assetId, layer.mediaConfig.src, url], url, objectKey);
        }
      }
    }
  }, [project.assets, project.scenes, resolvedAssetUrls, session, resolveSingleObjectKey]);

  // Dispose cached audio/video/image elements and revoke owned blob: URLs on unmount
  useEffect(() => {
    const audioMap = audioPlayersRef.current;
    const videoMap = videoCacheRef.current;
    const imageMap = imageCacheRef.current;
    const blobUrls = ownedObjectUrlsRef.current;
    return () => {
      for (const el of audioMap.values()) {
        el.pause();
        el.src = '';
      }
      audioMap.clear();

      const seenVideos = new Set<HTMLVideoElement>();
      for (const vid of videoMap.values()) {
        if (seenVideos.has(vid)) continue;
        seenVideos.add(vid);
        vid.pause();
        vid.removeAttribute('src');
        vid.load();
      }
      videoMap.clear();
      imageMap.clear();

      for (const url of blobUrls) {
        URL.revokeObjectURL(url);
      }
      blobUrls.clear();
    };
  }, []);

  // Synchronize HTMLAudioElements with playhead during preview playback
  useEffect(() => {
    const players = audioPlayersRef.current;
    const activeIds = new Set(project.audioTracks.map(t => t.id));
    for (const [id, el] of players.entries()) {
      if (!activeIds.has(id)) {
        el.pause();
        players.delete(id);
      }
    }

    for (const track of project.audioTracks) {
      const asset = track.assetId ? project.assets.find(a => a.id === track.assetId) : undefined;
      const objectKey = track.objectKey || asset?.objectKey;
      const src =
        (objectKey ? resolvedAssetUrls[objectKey] : undefined) ||
        track.src ||
        asset?.localUrl ||
        asset?.dataUrl;
      if (!src) continue;

      let el = players.get(track.id);
      if (!el) {
        el = new Audio();
        el.crossOrigin = 'anonymous';
        el.preload = 'auto';
        el.dataset.motionSrc = src;
        el.src = src;
        el.onerror = () => {
          if (objectKey && session && !refreshedKeysRef.current.has(objectKey)) {
            refreshedKeysRef.current.add(objectKey);
            void resolveSingleObjectKey(objectKey, true);
          }
        };
        players.set(track.id, el);
      } else if (el.dataset.motionSrc !== src) {
        el.dataset.motionSrc = src;
        el.src = src;
      }

      const gain = computeAudioTrackGainWithDucking(track, project.audioTracks, currentTimeMs);
      const isActiveWindow =
        isPlaying &&
        !track.muted &&
        currentTimeMs >= track.startMs &&
        currentTimeMs < track.startMs + track.durationMs;

      if (!isActiveWindow) {
        if (!el.paused) el.pause();
        continue;
      }

      const trimStartSec = (track.trimStartMs ?? 0) / 1000;
      const trimEndSec = track.trimEndMs && track.trimEndMs > (track.trimStartMs ?? 0) ? track.trimEndMs / 1000 : null;
      const clipSpanSec = trimEndSec ? Math.max(0.05, trimEndSec - trimStartSec) : null;
      let desiredSec = trimStartSec + (currentTimeMs - track.startMs) / 1000;
      if (track.loop && clipSpanSec) {
        desiredSec = trimStartSec + (((currentTimeMs - track.startMs) / 1000) % clipSpanSec);
      } else if (track.loop && Number.isFinite(el.duration) && el.duration > 0.1) {
        desiredSec = desiredSec % el.duration;
      }
      el.loop = Boolean(track.loop);
      el.volume = Math.max(0, Math.min(1, gain));
      if (!el.seeking && Math.abs((el.currentTime || 0) - desiredSec) > 0.25 && Number.isFinite(desiredSec)) {
        try {
          el.currentTime = desiredSec;
        } catch {
          // Ignore seek before metadata ready
        }
      }
      if (el.paused) {
        el.play().catch(() => undefined);
      }
    }
  }, [isPlaying, currentTimeMs, project.audioTracks, project.assets, resolvedAssetUrls, session, resolveSingleObjectKey]);

  // Deterministic renderAt(time) whenever project, time, media, or selection changes
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (canvas.width !== project.width || canvas.height !== project.height) {
      canvas.width = project.width;
      canvas.height = project.height;
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const activeVideos = new Set<HTMLVideoElement>();
    // Synchronize any active video layers to deterministic timeline position & respect mute/volume
    for (const evalLayer of evaluatedFrame.activeScene.layers) {
      if (evalLayer.layer.kind !== 'video' || !evalLayer.visible) continue;
      const cfg = evalLayer.layer.mediaConfig;
      const vid =
        (cfg?.objectKey ? videoCacheRef.current.get(cfg.objectKey) : undefined) ||
        (cfg?.assetId ? videoCacheRef.current.get(cfg.assetId) : undefined) ||
        (cfg?.src ? videoCacheRef.current.get(cfg.src) : undefined);
      if (!vid || vid.readyState < 1) continue;
      activeVideos.add(vid);
      const targetSec = computeVideoLayerTimeSec(evalLayer);
      vid.playbackRate = Math.max(0.25, Math.min(4, cfg?.playbackRate ?? 1));
      const shouldPlayAudio = isPlaying && !(cfg?.muted ?? false);
      vid.muted = !shouldPlayAudio;
      vid.volume = Math.max(0, Math.min(1, cfg?.volume ?? 1));
      if (!vid.seeking && Math.abs(vid.currentTime - targetSec) > (isPlaying ? 0.18 : 0.04)) {
        try {
          vid.currentTime = targetSec;
        } catch {
          // Ignore seek error while buffering
        }
      }
      if (isPlaying) {
        if (vid.paused) vid.play().catch(() => undefined);
      } else if (!vid.paused) {
        vid.pause();
      }
    }
    // Pause any video elements not currently visible on the active frame
    for (const vid of new Set<HTMLVideoElement>(videoCacheRef.current.values())) {
      if (!activeVideos.has(vid) && !vid.paused) {
        vid.pause();
      }
    }

    renderMotionFrameToCanvas(ctx, project, currentTimeMs, {
      threeRenderer: threeRef.current,
      imageCache: imageCacheRef.current,
      videoCache: videoCacheRef.current,
      selectedLayerId,
      showSelectionOverlay: !isPlaying,
      reportedRendererFallbackLayerIds: rendererFallbacksRef.current,
      onRendererFallback: diagnostic => {
        console.warn(`[Motion Studio] ${diagnostic.code}: ${diagnostic.message}`, diagnostic);
      },
    });
  }, [project, currentTimeMs, selectedLayerId, isPlaying, evaluatedFrame, mediaRevision]);

  // Controlled playback loop anchored to absolute wall-clock delta without drift accumulation
  useEffect(() => {
    if (!isPlaying) return;
    const minMs = previewScope === 'scene' ? activeSceneRange.startMs : 0;
    const maxMs = previewScope === 'scene' ? activeSceneRange.endMs : totalDurationMs;
    const startOriginWall = performance.now();
    const startOriginTime = currentTimeMs >= maxMs - 20 ? minMs : currentTimeMs;
    let raf = 0;

    const tick = (now: number) => {
      const next = startOriginTime + (now - startOriginWall);
      if (next >= maxMs) {
        setCurrentTimeMs(maxMs);
        setIsPlaying(false);
        return;
      }
      setCurrentTimeMs(next);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isPlaying, previewScope, activeSceneRange.startMs, activeSceneRange.endMs, totalDurationMs]);

  const commitChange = useCallback(
    (updater: (prev: MotionProject) => MotionProject) => {
      const current = projectRef.current;
      setUndoStack(stack => [...stack.slice(-49), current]);
      setRedoStack([]);
      const updated = updater(current);
      onChange({
        ...updated,
        updatedAt: new Date().toISOString(),
        revision: (updated.revision ?? 0) + 1,
      });
    },
    [onChange],
  );

  const handleUndo = useCallback(() => {
    setUndoStack(stack => {
      if (!stack.length) return stack;
      const prev = stack[stack.length - 1];
      setRedoStack(r => [...r.slice(-49), projectRef.current]);
      onChange(prev);
      return stack.slice(0, -1);
    });
  }, [onChange]);

  const handleRedo = useCallback(() => {
    setRedoStack(stack => {
      if (!stack.length) return stack;
      const next = stack[stack.length - 1];
      setUndoStack(u => [...u.slice(-49), projectRef.current]);
      onChange(next);
      return stack.slice(0, -1);
    });
  }, [onChange]);

  // Global keyboard shortcuts: Undo (Ctrl/Cmd+Z), Redo (Ctrl/Cmd+Shift+Z / Ctrl+Y), Delete selected layer, Space play/pause
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (aiModalOpen || templateLibraryOpen || assetReviewOpen) return;
      const target = e.target as HTMLElement | null;
      const isEditable =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);

      const mod = e.metaKey || e.ctrlKey;
      if (mod && !isEditable && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) {
          handleRedo();
        } else {
          handleUndo();
        }
        return;
      }
      if (mod && !isEditable && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        handleRedo();
        return;
      }
      if (!isEditable && (e.key === 'Delete' || e.key === 'Backspace') && selectedLayerId) {
        const scene = activeScene;
        const targetLayer = scene.layers.find(l => l.id === selectedLayerId);
        if (targetLayer && !targetLayer.locked) {
          e.preventDefault();
          commitChange(prev => ({
            ...prev,
            scenes: prev.scenes.map(s =>
              s.id === scene.id
                ? { ...s, layers: s.layers.filter(l => l.id !== selectedLayerId) }
                : s,
            ),
          }));
          setSelectedLayerId(null);
        }
        return;
      }
      if (
        !isEditable &&
        e.code === 'Space' &&
        target?.tagName !== 'BUTTON' &&
        target?.tagName !== 'A'
      ) {
        e.preventDefault();
        setIsPlaying(p => !p);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [aiModalOpen, templateLibraryOpen, assetReviewOpen, handleUndo, handleRedo, selectedLayerId, activeScene, commitChange]);

  const updateActiveScene = (updater: (scene: MotionScene) => MotionScene) => {
    commitChange(prev => ({
      ...prev,
      scenes: prev.scenes.map(s => (s.id === activeScene.id ? updater(s) : s)),
    }));
  };

  const updateSelectedLayer = (updater: (layer: MotionLayer) => MotionLayer) => {
    if (!selectedLayerId) return;
    updateActiveScene(scene => ({
      ...scene,
      layers: scene.layers.map(l => (l.id === selectedLayerId ? updater(l) : l)),
    }));
  };

  const activeResolutionPresetId = useMemo(() => {
    if (project.aspectRatio === 'custom') return 'custom';
    const match = MOTION_RESOLUTION_PRESETS.find(
      p => p.width === project.width && p.height === project.height && p.aspectRatio === project.aspectRatio,
    );
    return match ? match.id : 'custom';
  }, [project.aspectRatio, project.width, project.height]);

  const handleResolutionPresetChange = (presetId: string) => {
    if (presetId === 'custom') {
      commitChange(prev => ({ ...prev, aspectRatio: 'custom' as MotionAspectRatio }));
      return;
    }
    const preset = MOTION_RESOLUTION_PRESETS.find(p => p.id === presetId);
    if (!preset) return;
    commitChange(prev => {
      const supportedRatios: MotionAspectRatio[] = ['16:9', '9:16', '1:1', '4:5', '21:9'];
      const prevRatio = supportedRatios.includes(prev.aspectRatio) ? prev.aspectRatio : null;
      const nextRatio = preset.aspectRatio as Exclude<MotionAspectRatio, 'custom'>;
      const nextVariants = { ...(prev.aspectVariants ?? {}) };

      if (prevRatio) {
        nextVariants[prevRatio] = {
          width: prev.width,
          height: prev.height,
          scenes: structuredClone(prev.scenes),
        };
      }

      const isShowcase = prev.templateId === 'balanced-2d-asset-showcase';
      let nextScenes = prev.scenes;

      if (isShowcase) {
        if (nextRatio === prevRatio) {
          const scaleX = preset.width / prev.width;
          const scaleY = preset.height / prev.height;
          const scale = Math.min(scaleX, scaleY);
          nextScenes = prev.scenes.map(scene => ({
            ...scene,
            layers: scene.layers.map(layer => ({
              ...layer,
              x: Math.round(preset.width / 2 + (layer.x - prev.width / 2) * scaleX),
              y: Math.round(preset.height / 2 + (layer.y - prev.height / 2) * scaleY),
              width: Math.max(1, Math.round(layer.width * scale)),
              height: Math.max(1, Math.round(layer.height * scale)),
              ...(layer.textConfig ? {
                textConfig: { ...layer.textConfig, fontSize: Math.max(12, Math.round(layer.textConfig.fontSize * scale)) },
              } : {}),
            })),
          }));
        } else {
          const storedVariant = nextVariants[nextRatio];
          if (storedVariant?.scenes.length) {
            const scaleX = preset.width / storedVariant.width;
            const scaleY = preset.height / storedVariant.height;
            const scale = Math.min(scaleX, scaleY);
            nextScenes = storedVariant.scenes.map(scene => ({
              ...scene,
              layers: scene.layers.map(layer => ({
                ...layer,
                x: Math.round(preset.width / 2 + (layer.x - storedVariant.width / 2) * scaleX),
                y: Math.round(preset.height / 2 + (layer.y - storedVariant.height / 2) * scaleY),
                width: Math.max(1, Math.round(layer.width * scale)),
                height: Math.max(1, Math.round(layer.height * scale)),
                ...(layer.textConfig ? {
                  textConfig: { ...layer.textConfig, fontSize: Math.max(12, Math.round(layer.textConfig.fontSize * scale)) },
                } : {}),
              })),
            }));
          } else {
            nextScenes = createBalanced2DAssetShowcaseVariant(prev.scenes, preset.width, preset.height, nextRatio);
          }
        }
        nextVariants[nextRatio] = {
          width: preset.width,
          height: preset.height,
          scenes: structuredClone(nextScenes),
        };
      } else if (nextRatio !== prevRatio) {
        const storedVariant = nextVariants[nextRatio];
        if (storedVariant && storedVariant.scenes.length > 0) {
          nextScenes = structuredClone(storedVariant.scenes);
        } else {
          // If project originated from a curated story, compile its native target layout on demand.
          const storyId = prev.templateId ?? prev.aiMeta?.sourceStoryId;
          if (storyId && (nextRatio === '9:16' || nextRatio === '16:9') && getCuratedStoryById(storyId)) {
            const sb = buildCuratedStoryStoryboard(storyId, prev.aiMeta?.primaryStyleId, nextRatio);
            sb.width = preset.width;
            sb.height = preset.height;
            const compiled = compileStoryboardToMotionProject(sb, {
              projectId: prev.id,
              prompt: prev.aiMeta?.prompt,
              modelUsed: prev.aiMeta?.modelUsed ?? 'native-curated-story',
            });
            nextScenes = compiled.project.scenes;
            nextVariants[nextRatio] = {
              width: preset.width,
              height: preset.height,
              scenes: structuredClone(compiled.project.scenes),
            };
          }
        }
      }

      return {
        ...prev,
        aspectRatio: preset.aspectRatio,
        width: preset.width,
        height: preset.height,
        scenes: nextScenes,
        aspectVariants: Object.keys(nextVariants).length > 0 ? nextVariants : prev.aspectVariants,
      };
    });
  };

  const handleInsertCreativeBlock = (block: CreativeBlockDefinition) => {
    const maxZ = activeScene.layers.reduce((m, l) => Math.max(m, l.zIndex), 0);
    const localMs = Math.round(evaluatedFrame.activeScene.localTimeMs);
    const created = block.buildLayers(project, activeScene.durationMs, maxZ + 1, localMs);
    if (created.length === 0) return;
    updateActiveScene(scene => ({ ...scene, layers: [...scene.layers, ...created] }));
    setSelectedLayerId(created[created.length - 1].id);
    setDockTab('layers');
    setMobilePanel('inspector');
  };

  const updateAudioTrack = (trackId: string, updater: (track: MotionAudioTrack) => MotionAudioTrack) => {
    commitChange(prev => ({
      ...prev,
      audioTracks: prev.audioTracks.map(t => (t.id === trackId ? updater(t) : t)),
    }));
  };

  const deleteAudioTrack = (trackId: string) => {
    commitChange(prev => ({
      ...prev,
      audioTracks: prev.audioTracks.filter(t => t.id !== trackId),
    }));
  };

  const handleAddScene = () => {
    const newScene: MotionScene = {
      id: `scene-${crypto.randomUUID().slice(0, 8)}`,
      name: `Scene ${project.scenes.length + 1}`,
      durationMs: 4000,
      background: { kind: 'dark-atlas', color: '#0f172a', secondaryColor: '#1e293b', grain: 0.08 },
      transition: 'fade',
      transitionDurationMs: 450,
      camera: createDefaultCamera(),
      layers: [createNewLayer('text', project, 4000, 1)],
    };
    commitChange(prev => ({ ...prev, scenes: [...prev.scenes, newScene] }));
    setCurrentTimeMs(totalDurationMs + 10);
    setSelectedLayerId(newScene.layers[0].id);
  };

  const handleDuplicateScene = (sceneId: string) => {
    const src = project.scenes.find(s => s.id === sceneId);
    if (!src) return;
    const copy: MotionScene = {
      ...structuredClone(src),
      id: `scene-${crypto.randomUUID().slice(0, 8)}`,
      name: `${src.name} (Copy)`,
      layers: src.layers.map(l => ({ ...structuredClone(l), id: `layer-${crypto.randomUUID().slice(0, 8)}` })),
    };
    commitChange(prev => ({ ...prev, scenes: [...prev.scenes, copy] }));
  };

  const handleDeleteScene = (sceneId: string) => {
    if (project.scenes.length <= 1) return;
    commitChange(prev => ({ ...prev, scenes: prev.scenes.filter(s => s.id !== sceneId) }));
    setCurrentTimeMs(0);
  };

  const handleMoveScene = (index: number, delta: -1 | 1) => {
    const nextIdx = index + delta;
    if (nextIdx < 0 || nextIdx >= project.scenes.length) return;
    commitChange(prev => {
      const copy = [...prev.scenes];
      const [moved] = copy.splice(index, 1);
      copy.splice(nextIdx, 0, moved);
      return { ...prev, scenes: copy };
    });
  };

  const handleAddLayer = (kind: MotionLayerKind) => {
    const maxZ = activeScene.layers.reduce((m, l) => Math.max(m, l.zIndex), 0);
    const layer = createNewLayer(kind, project, activeScene.durationMs, maxZ + 1);
    updateActiveScene(scene => ({ ...scene, layers: [...scene.layers, layer] }));
    setSelectedLayerId(layer.id);
    setDockTab('layers');
  };

  const handleInsertIllustration = (presetId: IllustrationPresetId, name: string, color: string, secondary: string) => {
    const maxZ = activeScene.layers.reduce((m, l) => Math.max(m, l.zIndex), 0);
    const layer = createNewLayer('illustration', project, activeScene.durationMs, maxZ + 1);
    layer.name = name;
    layer.illustrationConfig = {
      preset: presetId,
      cutoutBorder: true,
      accentColor: color,
      secondaryColor: secondary,
    };
    updateActiveScene(scene => ({ ...scene, layers: [...scene.layers, layer] }));
    setSelectedLayerId(layer.id);
  };

  const handleAssetUpload = async (file?: File) => {
    if (!file) return;
    setAssetUploadError(null);
    const mime = file.type || 'application/octet-stream';
    const isImage = mime.startsWith('image/');
    const isVideo = mime.startsWith('video/');
    const isAudio = mime.startsWith('audio/');
    if (!isImage && !isVideo && !isAudio) {
      setAssetUploadError('Unsupported file type. Choose PNG, JPG, WebP, SVG, MP4, WebM, WAV, MP3, OGG, or M4A.');
      return;
    }
    if (file.size > 25 * 1024 * 1024) {
      setAssetUploadError('Media files must be 25 MB or smaller for cloud storage and server MP4 export.');
      return;
    }

    const kind = mime === 'image/svg+xml' ? 'svg' : isImage ? 'image' : isVideo ? 'video' : 'audio';
    const localUrl = URL.createObjectURL(file);
    ownedObjectUrlsRef.current.add(localUrl);
    const assetId = `asset-${crypto.randomUUID().slice(0, 8)}`;
    const maxZ = activeScene.layers.reduce((m, l) => Math.max(m, l.zIndex), 0);
    const createdLayerId = kind !== 'audio' ? `layer-${crypto.randomUUID().slice(0, 8)}` : null;
    const createdTrackId = kind === 'audio' ? `aud-${crypto.randomUUID().slice(0, 8)}` : null;

    if (kind === 'image' || kind === 'svg') {
      const layer = createNewLayer('image', project, activeScene.durationMs, maxZ + 1);
      layer.id = createdLayerId!;
      layer.name = file.name.replace(/\.[^.]+$/, '').slice(0, 60);
      layer.width = Math.round(project.width * 0.45);
      layer.height = Math.round(project.height * 0.45);
      layer.mediaConfig = { assetId, src: localUrl, fit: 'cover', cutoutBorder: false };
      commitChange(prev => ({
        ...prev,
        assets: [
          {
            id: assetId,
            name: file.name.slice(0, 120),
            kind,
            mimeType: mime,
            size: file.size,
            localUrl,
            createdAt: new Date().toISOString(),
          },
          ...prev.assets,
        ],
        scenes: prev.scenes.map(s => (s.id === activeScene.id ? { ...s, layers: [...s.layers, layer] } : s)),
      }));
      setSelectedLayerId(layer.id);
    } else if (kind === 'video') {
      const layer = createNewLayer('video', project, activeScene.durationMs, maxZ + 1);
      layer.id = createdLayerId!;
      layer.name = file.name.replace(/\.[^.]+$/, '').slice(0, 60);
      layer.mediaConfig = {
        assetId,
        src: localUrl,
        fit: 'cover',
        trimStartMs: 0,
        playbackRate: 1,
        muted: false,
        volume: 1,
        loop: true,
      };
      commitChange(prev => ({
        ...prev,
        assets: [
          {
            id: assetId,
            name: file.name.slice(0, 120),
            kind,
            mimeType: mime,
            size: file.size,
            localUrl,
            createdAt: new Date().toISOString(),
          },
          ...prev.assets,
        ],
        scenes: prev.scenes.map(s => (s.id === activeScene.id ? { ...s, layers: [...s.layers, layer] } : s)),
      }));
      setSelectedLayerId(layer.id);
    } else if (kind === 'audio') {
      commitChange(prev => ({
        ...prev,
        assets: [
          {
            id: assetId,
            name: file.name.slice(0, 120),
            kind,
            mimeType: mime,
            size: file.size,
            localUrl,
            createdAt: new Date().toISOString(),
          },
          ...prev.assets,
        ],
        audioTracks: [
          ...prev.audioTracks,
          {
            id: createdTrackId!,
            name: file.name.replace(/\.[^.]+$/, '').slice(0, 80),
            assetId,
            src: localUrl,
            startMs: Math.round(currentTimeMs),
            durationMs: Math.max(1000, totalDurationMs - Math.round(currentTimeMs)),
            trimStartMs: 0,
            volume: 0.85,
            fadeInMs: 400,
            fadeOutMs: 600,
            muted: false,
            loop: false,
            role: 'music',
          },
        ],
      }));
      setDockTab('audio');
      setMobilePanel('audio');
    }

    if (!session) {
      setAssetSyncStatus(prev => ({ ...prev, [assetId]: 'local-only' }));
      return;
    }

    setAssetSyncStatus(prev => ({ ...prev, [assetId]: 'uploading' }));
    try {
      const uploaded = await uploadMediaToR2WithMeta(file, session);
      const objectKey = uploaded.objectKey;
      // Keep the instant local blob URL bound to the durable objectKey in memory so preview never flickers
      setResolvedAssetUrls(prev => ({ ...prev, [objectKey]: localUrl }));
      setAssetSyncStatus(prev => ({ ...prev, [assetId]: 'synced', [objectKey]: 'synced' }));

      // Patch the latest project state so edits made during upload are never lost
      const latest = projectRef.current;
      onChange({
        ...latest,
        updatedAt: new Date().toISOString(),
        revision: (latest.revision ?? 0) + 1,
        assets: latest.assets.map(a =>
          a.id === assetId ? { ...a, objectKey, dataUrl: undefined, localUrl: undefined } : a,
        ),
        scenes: latest.scenes.map(scene => ({
          ...scene,
          layers: scene.layers.map(l =>
            l.mediaConfig?.assetId === assetId
              ? { ...l, mediaConfig: { ...l.mediaConfig, objectKey, src: undefined } }
              : l,
          ),
        })),
        audioTracks: latest.audioTracks.map(t =>
          t.assetId === assetId ? { ...t, objectKey, src: undefined } : t,
        ),
      });
    } catch (error) {
      setAssetSyncStatus(prev => ({ ...prev, [assetId]: 'error' }));
      setAssetUploadError(
        error instanceof Error
          ? `Cloud upload failed for "${file.name}": ${error.message}`
          : `Cloud upload failed for "${file.name}".`,
      );
    }
  };

  const handleAddKeyframeAtPlayhead = () => {
    if (!selectedLayer) return;
    const localMs = Math.round(evaluatedFrame.activeScene.localTimeMs);
    const evalLayer = evaluatedFrame.activeScene.layers.find(l => l.layer.id === selectedLayer.id);
    const currentValue: number | string =
      kfProperty === 'color'
        ? (evalLayer?.color ?? selectedLayer.color)
        : kfProperty === 'x'
          ? Math.round(evalLayer?.x ?? selectedLayer.x)
          : kfProperty === 'y'
            ? Math.round(evalLayer?.y ?? selectedLayer.y)
            : kfProperty === 'scaleX'
              ? Number((evalLayer?.scaleX ?? selectedLayer.scaleX).toFixed(2))
              : kfProperty === 'scaleY'
                ? Number((evalLayer?.scaleY ?? selectedLayer.scaleY).toFixed(2))
                : kfProperty === 'rotation'
                  ? Math.round(evalLayer?.rotation ?? selectedLayer.rotation)
                  : kfProperty === 'opacity'
                    ? Number((evalLayer?.opacity ?? selectedLayer.opacity).toFixed(2))
                    : kfProperty === 'blur'
                      ? Number((evalLayer?.blur ?? selectedLayer.blur).toFixed(1))
                      : kfProperty === 'pathProgress'
                        ? Number((evalLayer?.pathProgress ?? 0).toFixed(2))
                        : Number((evalLayer?.revealProgress ?? 1).toFixed(2));

    updateSelectedLayer(layer => {
      const existing = layer.tracks.find(t => t.property === kfProperty);
      const nextKf = {
        id: `kf-${crypto.randomUUID().slice(0, 8)}`,
        timeMs: localMs,
        value: currentValue,
        easing: kfEasing,
      };
      if (existing) {
        const filtered = existing.keyframes.filter(k => Math.abs(k.timeMs - localMs) > 25);
        return {
          ...layer,
          tracks: layer.tracks.map(t =>
            t.id === existing.id
              ? { ...t, keyframes: [...filtered, nextKf].sort((a, b) => a.timeMs - b.timeMs) }
              : t,
          ),
        };
      }
      return {
        ...layer,
        tracks: [...layer.tracks, { id: `trk-${crypto.randomUUID().slice(0, 8)}`, property: kfProperty, keyframes: [nextKf] }],
      };
    });
  };

  // Interactive canvas hit-test & drag repositioning (camera/rotation/scale/anchor-aware + single-entry undo)
  const handleCanvasPointerDown = (e: PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const px = ((e.clientX - rect.left) / rect.width) * project.width;
    const py = ((e.clientY - rect.top) / rect.height) * project.height;

    const hit = hitTestEvaluatedLayers(
      evaluatedFrame.activeScene,
      px,
      py,
      project.width,
      project.height,
    );

    if (hit) {
      setSelectedLayerId(hit.layer.id);
      dragRef.current = {
        layerId: hit.layer.id,
        sceneId: activeScene.id,
        startX: px,
        startY: py,
        origX: hit.layer.x,
        origY: hit.layer.y,
        preDragProject: projectRef.current,
        moved: false,
        pointerId: e.pointerId,
        parallaxDepth: typeof hit.layer.parallaxDepth === 'number' ? hit.layer.parallaxDepth : 1,
      };
      try {
        canvas.setPointerCapture(e.pointerId);
      } catch {
        // Ignore if pointer capture is unavailable in synthetic tests
      }
    } else {
      setSelectedLayerId(null);
    }
  };

  const handleCanvasPointerMove = (e: PointerEvent<HTMLCanvasElement>) => {
    const drag = dragRef.current;
    const canvas = canvasRef.current;
    if (!drag || !canvas) return;
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const px = ((e.clientX - rect.left) / rect.width) * project.width;
    const py = ((e.clientY - rect.top) / rect.height) * project.height;
    const worldDelta = canvasDeltaToLayerWorldDelta(
      px - drag.startX,
      py - drag.startY,
      evaluatedFrame.activeScene.camera,
      drag.parallaxDepth,
    );
    const nextX = Math.round(drag.origX + worldDelta.dx);
    const nextY = Math.round(drag.origY + worldDelta.dy);
    if (nextX !== drag.origX || nextY !== drag.origY) {
      drag.moved = true;
    }
    const latest = projectRef.current;
    onChange({
      ...latest,
      scenes: latest.scenes.map(scene =>
        scene.id !== drag.sceneId
          ? scene
          : {
              ...scene,
              layers: scene.layers.map(l => (l.id === drag.layerId ? { ...l, x: nextX, y: nextY } : l)),
            },
      ),
    });
  };

  const handleCanvasPointerUp = (e: PointerEvent<HTMLCanvasElement>) => {
    const drag = dragRef.current;
    const canvas = canvasRef.current;
    dragRef.current = null;
    if (!drag) return;
    if (canvas) {
      try {
        if (canvas.hasPointerCapture(e.pointerId)) {
          canvas.releasePointerCapture(e.pointerId);
        }
      } catch {
        // Ignore
      }
    }
    if (drag.moved) {
      setUndoStack(stack => [...stack.slice(-49), drag.preDragProject]);
      setRedoStack([]);
      const latest = projectRef.current;
      onChange({
        ...latest,
        updatedAt: new Date().toISOString(),
        revision: (latest.revision ?? 0) + 1,
      });
    }
  };

  const handleCanvasPointerCancel = (e: PointerEvent<HTMLCanvasElement>) => {
    const drag = dragRef.current;
    const canvas = canvasRef.current;
    dragRef.current = null;
    if (!drag) return;
    if (canvas) {
      try {
        if (canvas.hasPointerCapture(e.pointerId)) {
          canvas.releasePointerCapture(e.pointerId);
        }
      } catch {
        // Ignore
      }
    }
    if (drag.moved) {
      onChange(drag.preDragProject);
    }
  };

  const handleTimelineScrub = (e: MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const frac = Math.min(1, Math.max(0, (e.clientX - rect.left) / Math.max(1, rect.width)));
    setIsPlaying(false);
    setCurrentTimeMs(Math.round(frac * totalDurationMs));
  };

  const handleFrameStep = (dir: -1 | 1) => {
    setIsPlaying(false);
    const stepMs = 1000 / project.fps;
    setCurrentTimeMs(t => Math.min(totalDurationMs, Math.max(0, Math.round(t + dir * stepMs))));
  };

  const handleLoadStarterTemplate = (template: 'aurelia' | 'balanced-2d' | 'geo' | 'cutout' | 'blank' | 'press-send') => {
    const next =
      template === 'aurelia'
        ? createPremiumHeadphoneRealismProject({ projectId: project.id, aspectRatio: '16:9' })
        : template === 'balanced-2d'
          ? createBalanced2DAssetShowcaseTemplate(project.id)
          : template === 'press-send'
            ? createPressSendExplainerTemplate(project.id)
            : template === 'geo'
              ? createGeographicExplainerTemplate(project.id)
              : template === 'cutout'
                ? createPaperCutoutDocumentaryTemplate(project.id)
                : createBlankMotionProject(project.id);
    setLocalReviewPreviewSession(null);
    commitChange(() => next);
    setCurrentTimeMs(0);
    setSelectedLayerId(next.scenes[0]?.layers[0]?.id ?? null);
  };

  const handleApplyMotionProject = (
    nextProject: MotionProject,
    reviewSession: MotionLocalReviewPreviewSession | null = null,
  ) => {
    const preserved: MotionProject = {
      ...nextProject,
      id: project.id,
      updatedAt: new Date().toISOString(),
    };
    setLocalReviewPreviewSession(reviewSession);
    setIsPlaying(false);
    commitChange(() => preserved);
    setCurrentTimeMs(0);
    setSelectedLayerId(preserved.scenes[0]?.layers[0]?.id ?? null);
  };

  const clearReadyLocalExport = useCallback(() => {
    if (readyLocalExportUrlRef.current) {
      URL.revokeObjectURL(readyLocalExportUrlRef.current);
      readyLocalExportUrlRef.current = null;
    }
    setReadyLocalExport(null);
  }, []);

  const publishReadyLocalExport = useCallback((blob: Blob, filename: string, label: string) => {
    if (readyLocalExportUrlRef.current) {
      URL.revokeObjectURL(readyLocalExportUrlRef.current);
    }
    const url = URL.createObjectURL(blob);
    readyLocalExportUrlRef.current = url;
    setReadyLocalExport({ url, filename, label, sizeBytes: blob.size });

    // Trigger immediate download; keep the persistent Save link mounted in case the browser/iframe
    // blocked the programmatic click after an async render.
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.rel = 'noopener';
    document.body.appendChild(a);
    a.click();
    a.remove();
  }, []);

  const handleExportMp4Click = async () => {
    setExportMenuOpen(false);
    setExportAssetCredits(collectMotionProjectAssetCredits(project));
    if (!session) {
      onRequireSignIn('Sign in to convert and save validated MP4 exports to your private export library.');
      return;
    }
    setIsPlaying(false);
    await onStartMp4Export({
      project,
      bitrateMbps,
      imageCache: imageCacheRef.current,
    });
  };

  const handleCancelWebmExport = () => {
    webmExportAbortRef.current?.abort();
  };

  const handleExportLocalVideo = async (container: MotionLocalVideoFormat) => {
    if (webmExportBusy) return;
    const formatUpper = container === 'mp4' ? 'MP4' : 'WebM';
    setExportMenuOpen(false);
    setIsPlaying(false);
    setWebmExportBusy(true);
    setLocalExportFormat(container);
    setWebmExportNotice(null);
    setExportAssetCredits([]);
    const controller = new AbortController();
    webmExportAbortRef.current = controller;
    try {
      const result = await recordMotionProjectLocalVideo(project, {
        container,
        bitrateMbps,
        imageCache: imageCacheRef.current,
        videoCache: videoCacheRef.current,
        resolvedAssetUrls: resolvedAssetUrlsRef.current,
        signal: controller.signal,
        onProgress: setWebmExportProgress,
        onAttributionCredits: setExportAssetCredits,
      });
      const baseName = project.title.replace(/[^a-zA-Z0-9_-]+/g, '-').slice(0, 50) || 'motion-video';
      const filename = `${baseName}.${container}`;
      publishReadyLocalExport(result.blob, filename, `${formatUpper} (${result.durationSec.toFixed(1)}s)`);
      if (result.warnings.length > 0) {
        setWebmExportNotice({
          type: 'warning',
          text: `${formatUpper} exported with warnings: ${result.warnings.join(' · ')}`,
        });
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        // User-initiated cancel or component unmount — do not show an error alert
      } else {
        const message = err instanceof Error ? err.message : `Local ${formatUpper} export failed.`;
        setWebmExportNotice({ type: 'error', text: message });
      }
    } finally {
      if (webmExportAbortRef.current === controller) {
        webmExportAbortRef.current = null;
      }
      setWebmExportBusy(false);
      setLocalExportFormat(null);
      setWebmExportProgress(null);
    }
  };

  const handleExportWebmOffline = async () => {
    await handleExportLocalVideo('webm');
  };

  const handleExportFrameSnapshot = async (format: 'webp' | 'png') => {
    if (frameSnapshotBusy) return;
    setExportMenuOpen(false);
    setIsPlaying(false);
    setFrameSnapshotBusy(true);
    setWebmExportNotice(null);
    try {
      const result = await exportMotionFrameImageBlob(project, currentTimeMs, {
        format,
        imageCache: imageCacheRef.current,
        videoCache: videoCacheRef.current,
        threeRenderer: threeRef.current,
      });
      const baseName = project.title.replace(/[^a-zA-Z0-9_-]+/g, '-').slice(0, 50) || 'motion-frame';
      const filename = `${baseName}-frame.${result.extension}`;
      publishReadyLocalExport(result.blob, filename, `${result.extension.toUpperCase()} Frame`);
    } catch (err) {
      const message = err instanceof Error ? err.message : `Could not export ${format.toUpperCase()} frame.`;
      setWebmExportNotice({ type: 'error', text: message });
    } finally {
      setFrameSnapshotBusy(false);
    }
  };

  const isThisProjectExporting = activeExportJobs.some(
    j =>
      j.projectId === project.id &&
      j.phase !== 'completed' &&
      j.phase !== 'failed' &&
      j.phase !== 'cancelled',
  );

  const filteredCatalog = useMemo(() => {
    const q = assetSearch.trim().toLowerCase();
    return ILLUSTRATION_CATALOG.filter(
      item => !q || item.name.toLowerCase().includes(q) || item.category.includes(q),
    );
  }, [assetSearch]);

  const filteredBlocks = useMemo(() => {
    if (blockCategory === 'all') return MOTION_CREATIVE_BLOCKS;
    return MOTION_CREATIVE_BLOCKS.filter(b => b.category === blockCategory);
  }, [blockCategory]);

  const voiceoverTrackCount = useMemo(
    () => project.audioTracks.filter(t => t.role === 'voiceover' && !t.muted).length,
    [project.audioTracks],
  );
  const activeAspectLabel = project.height > project.width ? '9:16' : project.width === project.height ? '1:1' : '16:9';

  return (
    <div className="motion-studio-root" data-testid="motion-studio">
      {/* Decluttered Top Toolbar */}
      <header className="motion-toolbar">
        <div className="motion-toolbar-group">
          <button type="button" className="motion-btn" onClick={onBack}>
            <ArrowLeft size={14} /> Projects
          </button>
          <input
            aria-label="Motion project title"
            className="motion-title-input"
            maxLength={120}
            value={project.title}
            onChange={e => commitChange(prev => ({ ...prev, title: e.target.value }))}
          />
          <button type="button" className="motion-btn icon-only" title="Undo" aria-label="Undo" disabled={!undoStack.length} onClick={handleUndo}>
            <Undo2 size={14} />
          </button>
          <button type="button" className="motion-btn icon-only" title="Redo" aria-label="Redo" disabled={!redoStack.length} onClick={handleRedo}>
            <Redo2 size={14} />
          </button>
          <span className="motion-toolbar-divider" aria-hidden="true" />
          <button
            type="button"
            className="motion-btn primary"
            data-testid="motion-create-ai-btn"
            onClick={() => {
              setAiInitialBrief(null);
              setAiModalOpen(true);
            }}
          >
            <Sparkles size={13} /> Create with AI
          </button>
          <button
            type="button"
            className="motion-btn"
            data-testid="motion-templates-library-btn"
            onClick={() => setTemplateLibraryOpen(true)}
          >
            <BookOpen size={13} /> Library
          </button>
          <button
            type="button"
            className={`motion-btn ${voiceoverModalOpen ? 'primary' : ''}`}
            data-testid="motion-voiceover-btn"
            title="Generate synced Gemini voiceover narration and auto-ducked documentary score"
            onClick={() => setVoiceoverModalOpen(true)}
          >
            <Mic size={13} /> Voiceover
            {voiceoverTrackCount > 0 && (
              <span className="motion-btn-badge" aria-label={`${voiceoverTrackCount} voiceover tracks`}>
                {voiceoverTrackCount}
              </span>
            )}
          </button>
          <button
            type="button"
            className={`motion-btn ${reviseDrawerOpen ? 'primary' : ''}`}
            data-testid="motion-ai-revise-btn"
            onClick={() => setReviseDrawerOpen(open => !open)}
          >
            <Wand2 size={13} /> Revise
          </button>
        </div>

        {/* Deterministic Playback Transport */}
        <div className="motion-toolbar-group">
          <button type="button" className="motion-btn icon-only" title="Restart" aria-label="Restart" onClick={() => { setIsPlaying(false); setCurrentTimeMs(previewScope === 'scene' ? activeSceneRange.startMs : 0); }}>
            <RotateCcw size={13} />
          </button>
          <button type="button" className="motion-btn icon-only" title="Previous frame" aria-label="Previous frame" onClick={() => handleFrameStep(-1)}>
            <ChevronLeft size={14} />
          </button>
          <button type="button" className="motion-btn primary" onClick={() => setIsPlaying(p => !p)}>
            {isPlaying ? <><Pause size={13} /> Pause</> : <><Play size={13} /> Play</>}
          </button>
          <button type="button" className="motion-btn icon-only" title="Next frame" aria-label="Next frame" onClick={() => handleFrameStep(1)}>
            <ChevronRight size={14} />
          </button>
          <span className="motion-timecode" data-testid="motion-timecode">
            {formatTimecode(currentTimeMs)} / {formatTimecode(totalDurationMs)}
          </span>
        </div>

        {/* Workspace Layout, Format & Tools Popover, Export */}
        <div className="motion-toolbar-group">
          <div className="motion-panel-toggles" role="group" aria-label="Workspace layout controls">
            <button
              type="button"
              className={`motion-btn icon-only ${showDock && !focusMode ? 'active-subtle' : ''}`}
              title={showDock && !focusMode ? 'Hide left panel' : 'Show left panel'}
              aria-label="Toggle left panel"
              onClick={() => {
                if (focusMode) {
                  setFocusMode(false);
                  setShowDock(true);
                } else {
                  setShowDock(v => !v);
                }
              }}
            >
              <PanelLeft size={14} />
            </button>
            <button
              type="button"
              className={`motion-btn icon-only ${showInspector && !focusMode ? 'active-subtle' : ''}`}
              title={showInspector && !focusMode ? 'Hide right inspector' : 'Show right inspector'}
              aria-label="Toggle right inspector"
              onClick={() => {
                if (focusMode) {
                  setFocusMode(false);
                  setShowInspector(true);
                } else {
                  setShowInspector(v => !v);
                }
              }}
            >
              <PanelRight size={14} />
            </button>
            <button
              type="button"
              className={`motion-btn ${focusMode ? 'primary' : ''}`}
              data-testid="motion-focus-mode-btn"
              title={focusMode ? 'Exit Focus Mode' : 'Focus Mode — expand canvas stage'}
              onClick={() => setFocusMode(f => !f)}
            >
              {focusMode ? <Minimize2 size={13} /> : <Maximize2 size={13} />}
              <span>{focusMode ? 'Exit Focus' : 'Focus'}</span>
            </button>
          </div>

          <div className="motion-tools-anchor" ref={toolsMenuRef}>
            <button
              type="button"
              className={`motion-btn ${toolsMenuOpen ? 'primary' : ''}`}
              data-testid="motion-tools-menu-btn"
              aria-expanded={toolsMenuOpen}
              aria-haspopup="dialog"
              onClick={() => setToolsMenuOpen(o => !o)}
              title="Format, quality, preview scope, and studio tools"
            >
              <Settings2 size={13} />
              <span>{activeAspectLabel} · {project.fps}fps</span>
            </button>

            {toolsMenuOpen && (
              <div className="motion-tools-popover" role="dialog" aria-label="Format and Studio Tools">
                <div className="motion-tools-popover-section">
                  <div className="motion-tools-popover-title">Canvas &amp; Playback</div>
                  <div className="motion-tools-field">
                    <label htmlFor="motion-res-select">Format &amp; Resolution</label>
                    <select
                      id="motion-res-select"
                      aria-label="Canvas resolution preset"
                      className="motion-select full"
                      value={activeResolutionPresetId}
                      onChange={e => handleResolutionPresetChange(e.target.value)}
                    >
                      {MOTION_RESOLUTION_PRESETS.map(p => (
                        <option key={p.id} value={p.id}>
                          {p.label}
                        </option>
                      ))}
                      <option value="custom">Custom ({project.width}×{project.height})</option>
                    </select>
                  </div>
                  <div className="motion-tools-row">
                    <div className="motion-tools-field">
                      <label htmlFor="motion-fps-select">Frame Rate</label>
                      <select
                        id="motion-fps-select"
                        aria-label="Frame rate"
                        className="motion-select full"
                        value={project.fps}
                        onChange={e => commitChange(prev => ({ ...prev, fps: Number(e.target.value) as MotionFps }))}
                      >
                        <option value={24}>24 fps</option>
                        <option value={25}>25 fps</option>
                        <option value={30}>30 fps</option>
                        <option value={60}>60 fps</option>
                      </select>
                    </div>
                    <div className="motion-tools-field">
                      <label htmlFor="motion-bitrate-select">MP4 Bitrate</label>
                      <select
                        id="motion-bitrate-select"
                        aria-label="MP4 Bitrate"
                        className="motion-select full"
                        value={bitrateMbps}
                        onChange={e => setBitrateMbps(Number(e.target.value) as ExportVideoBitrateMbps)}
                      >
                        <option value={8}>8 Mbps</option>
                        <option value={12}>12 Mbps</option>
                        <option value={20}>20 Mbps</option>
                        <option value={30}>30 Mbps</option>
                      </select>
                    </div>
                  </div>
                  <div className="motion-tools-field">
                    <label htmlFor="motion-scope-select">Preview Scope</label>
                    <select
                      id="motion-scope-select"
                      aria-label="Preview scope"
                      className="motion-select full"
                      value={previewScope}
                      onChange={e => setPreviewScope(e.target.value as 'project' | 'scene')}
                    >
                      <option value="project">Full Project</option>
                      <option value="scene">Active Scene Only</option>
                    </select>
                  </div>
                </div>

                <div className="motion-tools-popover-section">
                  <div className="motion-tools-popover-title">Quick Starter Templates</div>
                  <select
                    aria-label="Load showcase or starter project"
                    className="motion-select full"
                    value=""
                    onChange={e => {
                      const value = e.target.value;
                      if (
                        value === 'aurelia' ||
                        value === 'balanced-2d' ||
                        value === 'geo' ||
                        value === 'cutout' ||
                        value === 'blank' ||
                        value === 'press-send'
                      ) {
                        handleLoadStarterTemplate(value);
                        setToolsMenuOpen(false);
                      }
                    }}
                  >
                    <option value="">Load starter preset…</option>
                    <option value="aurelia">Aurelia One — Studio Headphones (3D Commercial)</option>
                    <option value="balanced-2d">Balanced 2D Asset Showcase</option>
                    <option value="geo">Geographic Corridor Explainer (3D + Maps)</option>
                    <option value="cutout">Documentary Cutout · Flight 305</option>
                    <option value="press-send">What Happens When You Press Send? · Pilot</option>
                    <option value="blank">Blank Composition</option>
                  </select>
                </div>

                <div className="motion-tools-popover-section">
                  <div className="motion-tools-popover-title">Studio &amp; Export Utilities</div>
                  <div className="motion-tools-actions">
                    <button
                      type="button"
                      className="motion-btn full-justify"
                      data-testid="motion-asset-review-center-btn"
                      onClick={() => {
                        setToolsMenuOpen(false);
                        setAssetReviewOpen(true);
                      }}
                    >
                      <ShieldCheck size={13} /> Asset Review Center
                    </button>
                    <button
                      type="button"
                      className="motion-btn full-justify"
                      data-testid="last-broadcast-production-btn"
                      onClick={() => {
                        setToolsMenuOpen(false);
                        if (!isLastBroadcast && !session) {
                          onRequireSignIn('Sign in to view and manage durable production runs.');
                          return;
                        }
                        setProductionPanelOpen(true);
                      }}
                    >
                      <Activity size={13} /> {isLastBroadcast ? 'Production Drawer (12 Shots)' : 'Durable Production Runs'}
                    </button>
                    <button
                      type="button"
                      className="motion-btn full-justify"
                      disabled={webmExportBusy}
                      onClick={() => {
                        setToolsMenuOpen(false);
                        void handleExportWebmOffline();
                      }}
                      title="Fast local browser WebM export with mixed multi-track audio"
                    >
                      <Download size={13} /> {webmExportBusy && localExportFormat === 'webm' ? `WebM ${webmExportProgress?.percent ?? 0}%` : 'Offline WebM Export'}
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>

          {isLastBroadcast && (
            <button
              type="button"
              className={`motion-btn ${productionPanelOpen ? 'primary' : ''}`}
              onClick={() => setProductionPanelOpen(prev => !prev)}
              title="Toggle non-obscuring 12-shot production drawer"
            >
              <Activity size={13} /> Production
            </button>
          )}

          {webmExportBusy && (
            <button
              type="button"
              className="motion-btn danger"
              onClick={handleCancelWebmExport}
              title="Cancel local video export"
            >
              <X size={13} /> Cancel {localExportFormat === 'mp4' ? 'MP4' : 'WebM'} ({webmExportProgress?.percent ?? 0}%)
            </button>
          )}

          <button
            type="button"
            className={`motion-btn ${quizareCampaignOpen ? 'primary' : ''}`}
            onClick={() => setQuizareCampaignOpen(true)}
            title="Open QUIZARE Three-Film Global Campaign Screening Room"
          >
            <Sparkles size={13} /> QUIZARE Campaign
          </button>

          <div className="motion-tools-anchor" ref={exportMenuRef}>
            <button
              type="button"
              className="motion-btn accent"
              data-testid="motion-export-menu-btn"
              aria-expanded={exportMenuOpen}
              aria-haspopup="dialog"
              onClick={() => setExportMenuOpen(o => !o)}
              title="Download MP4, WebM, or WebP/PNG frame"
            >
              <Download size={13} />{' '}
              {webmExportBusy
                ? `${localExportFormat === 'mp4' ? 'MP4' : 'WebM'} ${webmExportProgress?.percent ?? 0}%`
                : isThisProjectExporting
                  ? 'Exporting…'
                  : 'Download'}
            </button>

            {exportMenuOpen && (
              <div className="motion-tools-popover" role="dialog" aria-label="Download and export simulation">
                <div className="motion-tools-popover-section">
                  <div className="motion-tools-popover-title">Fast Direct Download (In Browser)</div>
                  <div className="motion-tools-actions">
                    <button
                      type="button"
                      className="motion-btn primary full-justify"
                      disabled={webmExportBusy}
                      data-testid="motion-export-local-mp4-btn"
                      onClick={() => void handleExportLocalVideo('mp4')}
                      title="Fast local H.264/AAC MP4 rendered directly in your browser (no server queue)"
                    >
                      <Film size={13} /> Download MP4 (Fast Local)
                    </button>
                    <button
                      type="button"
                      className="motion-btn full-justify"
                      disabled={webmExportBusy}
                      data-testid="motion-export-local-webm-btn"
                      onClick={() => void handleExportLocalVideo('webm')}
                      title="Fast local WebM video rendered directly in your browser"
                    >
                      <Download size={13} /> Download WebM (Fast Local)
                    </button>
                    <button
                      type="button"
                      className="motion-btn full-justify"
                      disabled={frameSnapshotBusy}
                      data-testid="motion-export-frame-webp-btn"
                      onClick={() => void handleExportFrameSnapshot('webp')}
                      title="Download current canvas frame immediately as a WebP image"
                    >
                      <ImagePlus size={13} /> {frameSnapshotBusy ? 'Capturing…' : 'Download Frame (.webp)'}
                    </button>
                    <button
                      type="button"
                      className="motion-btn full-justify"
                      disabled={frameSnapshotBusy}
                      data-testid="motion-export-frame-png-btn"
                      onClick={() => void handleExportFrameSnapshot('png')}
                      title="Download current canvas frame immediately as a lossless PNG image"
                    >
                      <ImagePlus size={13} /> {frameSnapshotBusy ? 'Capturing…' : 'Download Frame (.png)'}
                    </button>
                  </div>
                </div>

                <div className="motion-tools-popover-section">
                  <div className="motion-tools-popover-title">Cloud Server Render</div>
                  <div className="motion-tools-actions">
                    <button
                      type="button"
                      className="motion-btn full-justify"
                      disabled={isThisProjectExporting}
                      data-testid="motion-export-server-mp4-btn"
                      onClick={() => void handleExportMp4Click()}
                      title="Render H.264/AAC MP4 on the server and save to My Exports"
                    >
                      <Film size={13} /> {isThisProjectExporting ? 'Server MP4 Running…' : 'Server MP4 (My Exports)'}
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </header>

      {productionPanelOpen && isLastBroadcast && (
        <LastBroadcastProductionPanel
          project={project}
          session={session}
          activeSceneId={activeScene.id}
          onSelectScene={handleSelectShotScene}
          onInspectionReady={handleLastBroadcastInspectionReady}
          onRequireSignIn={onRequireSignIn}
          onClose={() => setProductionPanelOpen(false)}
        />
      )}

      {quizareCampaignOpen && (
        <QuizareCampaignModal onClose={() => setQuizareCampaignOpen(false)} />
      )}

      {/* Mobile Panel Switcher (visible <= 860px) */}
      <nav className="motion-mobile-tabs" aria-label="Motion Studio mobile workspace panels">
        {(
          [
            { id: 'layers', label: 'Layers', icon: Layers },
            { id: 'blocks', label: 'Blocks', icon: Sparkles },
            { id: 'scenes', label: 'Scenes', icon: Film },
            { id: 'audio', label: 'Audio', icon: Music },
            { id: 'characters', label: 'People', icon: UserRound },
            { id: 'inspector', label: 'Inspect', icon: SlidersHorizontal },
            { id: 'timeline', label: 'Timeline', icon: Play },
          ] as const
        ).map(tab => {
          const Icon = tab.icon;
          const active = mobilePanel === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              className={active ? 'active' : ''}
              onClick={() => {
                setMobilePanel(tab.id);
                if (tab.id === 'scenes' || tab.id === 'layers' || tab.id === 'blocks' || tab.id === 'audio' || tab.id === 'characters') {
                  setDockTab(tab.id);
                }
              }}
            >
              <Icon size={14} />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Main 3-Column Studio Body */}
      <div
        className={`motion-body mobile-panel-${mobilePanel}${focusMode ? ' focus-mode' : ''}${!showDock ? ' hide-dock' : ''}${!showInspector ? ' hide-inspector' : ''}`}
      >
        {/* Left Dock: Scenes | Layers | Blocks | Assets | Audio */}
        <aside className="motion-dock">
          <div className="motion-dock-tabs">
            <button type="button" className={dockTab === 'scenes' ? 'active' : ''} onClick={() => setDockTab('scenes')}>
              Scenes ({project.scenes.length})
            </button>
            <button type="button" className={dockTab === 'layers' ? 'active' : ''} onClick={() => setDockTab('layers')}>
              Layers ({activeScene.layers.length})
            </button>
            <button type="button" className={dockTab === 'blocks' ? 'active' : ''} onClick={() => setDockTab('blocks')}>
              Blocks
            </button>
            <button type="button" className={dockTab === 'assets' ? 'active' : ''} onClick={() => setDockTab('assets')}>
              Media
            </button>
            <button type="button" className={dockTab === 'audio' ? 'active' : ''} onClick={() => setDockTab('audio')}>
              Audio ({project.audioTracks.length})
            </button>
          </div>

          <div className="motion-panel-scroll">
            {dockTab === 'characters' && (
              <MotionCharacterCatalog
                canUse={selectedLayer?.kind === 'character'}
                onUse={profile => updateSelectedLayer(layer => layer.kind === 'character' && layer.characterConfig ? ({ ...layer, characterConfig: applyCharacterProfile({ ...layer.characterConfig, pose: layer.characterConfig.pose, expression: layer.characterConfig.expression }, profile) }) : layer)}
              />
            )}
            {dockTab === 'scenes' && (
              <>
                <div className="motion-section-title">
                  <span>Project Scenes</span>
                  <button type="button" className="motion-btn" onClick={handleAddScene}>
                    <Plus size={12} /> Add Scene
                  </button>
                </div>
                <div className="motion-list">
                  {project.scenes.map((scene, idx) => {
                    const range = sceneRanges[idx];
                    return (
                      <div
                        key={scene.id}
                        className={`motion-list-row ${scene.id === activeScene.id ? 'selected' : ''}`}
                        onClick={() => {
                          setIsPlaying(false);
                          setCurrentTimeMs(range.startMs + 50);
                          setSelectedLayerId(null);
                        }}
                      >
                        <div className="motion-list-row-main">
                          <b>{scene.name}</b>
                          <small>{(scene.durationMs / 1000).toFixed(1)}s · {scene.layers.length} layers · {scene.transition}</small>
                        </div>
                        <div className="motion-row-actions" onClick={e => e.stopPropagation()}>
                          <button type="button" className="motion-icon-btn" title="Move up" onClick={() => handleMoveScene(idx, -1)}><ArrowUp size={12} /></button>
                          <button type="button" className="motion-icon-btn" title="Move down" onClick={() => handleMoveScene(idx, 1)}><ArrowDown size={12} /></button>
                          <button type="button" className="motion-icon-btn" title="Duplicate scene" onClick={() => handleDuplicateScene(scene.id)}><Copy size={12} /></button>
                          <button type="button" className="motion-icon-btn" title="Delete scene" disabled={project.scenes.length <= 1} onClick={() => handleDeleteScene(scene.id)}><Trash2 size={12} /></button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            )}

            {dockTab === 'layers' && (
              <>
                <div className="motion-section-title">
                  <span>Add Layer</span>
                </div>
                <div className="motion-add-grid">
                  <button type="button" onClick={() => handleAddLayer('text')}>+ Text</button>
                  <button type="button" onClick={() => handleAddLayer('shape')}>+ Shape / UI</button>
                  <button type="button" onClick={() => handleAddLayer('video')}>+ Video Clip</button>
                  <button type="button" onClick={() => handleAddLayer('object-3d')}>+ 3D Object</button>
                  <button type="button" onClick={() => handleAddLayer('map-2d')}>+ 2D Map</button>
                  <button type="button" onClick={() => handleAddLayer('map-3d')}>+ 3D Globe</button>
                  <button type="button" onClick={() => handleAddLayer('chart')}>+ Data Chart</button>
                  <button type="button" onClick={() => handleAddLayer('counter')}>+ Counter</button>
                  <button type="button" onClick={() => handleAddLayer('illustration')}>+ Cutout</button>
                  <button type="button" onClick={() => handleAddLayer('path')}>+ Motion Path</button>
                  <button type="button" onClick={() => handleAddLayer('evidence-card')}>+ Evidence Card</button>
                  <button type="button" onClick={() => handleAddLayer('stamp')}>+ Stamp</button>
                  <button type="button" onClick={() => handleAddLayer('particles')}>+ Particles</button>
                </div>

                <div className="motion-section-title" style={{ marginTop: 4 }}>
                  <span>Scene Layers (Z-Order)</span>
                  <button type="button" className="motion-btn" onClick={() => setSelectedLayerId(null)}>Scene Props</button>
                </div>
                <div className="motion-list">
                  {[...activeScene.layers]
                    .sort((a, b) => b.zIndex - a.zIndex)
                    .map(layer => (
                      <div
                        key={layer.id}
                        className={`motion-list-row ${selectedLayerId === layer.id ? 'selected' : ''}`}
                        onClick={() => setSelectedLayerId(layer.id)}
                      >
                        <div className="motion-list-row-main">
                          <b>{layer.name}</b>
                          <small>{layer.kind} · {layer.tracks.length} tracks</small>
                        </div>
                        <div className="motion-row-actions" onClick={e => e.stopPropagation()}>
                          <button
                            type="button"
                            className="motion-icon-btn"
                            title={layer.visible ? 'Hide' : 'Show'}
                            onClick={() =>
                              updateActiveScene(s => ({
                                ...s,
                                layers: s.layers.map(l => (l.id === layer.id ? { ...l, visible: !l.visible } : l)),
                              }))
                            }
                          >
                            {layer.visible ? <Eye size={12} /> : <EyeOff size={12} />}
                          </button>
                          <button
                            type="button"
                            className="motion-icon-btn"
                            title={layer.locked ? 'Unlock' : 'Lock'}
                            onClick={() =>
                              updateActiveScene(s => ({
                                ...s,
                                layers: s.layers.map(l => (l.id === layer.id ? { ...l, locked: !l.locked } : l)),
                              }))
                            }
                          >
                            {layer.locked ? <Lock size={12} /> : <Unlock size={12} />}
                          </button>
                          <button
                            type="button"
                            className="motion-icon-btn"
                            title="Bring forward"
                            onClick={() =>
                              updateActiveScene(s => ({
                                ...s,
                                layers: s.layers.map(l => (l.id === layer.id ? { ...l, zIndex: l.zIndex + 1 } : l)),
                              }))
                            }
                          >
                            <ArrowUp size={12} />
                          </button>
                          <button
                            type="button"
                            className="motion-icon-btn"
                            title="Duplicate"
                            onClick={() => {
                              const dup: MotionLayer = {
                                ...structuredClone(layer),
                                id: `layer-${crypto.randomUUID().slice(0, 8)}`,
                                name: `${layer.name} Copy`,
                                x: layer.x + 24,
                                y: layer.y + 24,
                                zIndex: layer.zIndex + 1,
                              };
                              updateActiveScene(s => ({ ...s, layers: [...s.layers, dup] }));
                              setSelectedLayerId(dup.id);
                            }}
                          >
                            <Copy size={12} />
                          </button>
                          <button
                            type="button"
                            className="motion-icon-btn"
                            title="Delete"
                            onClick={() => {
                              updateActiveScene(s => ({ ...s, layers: s.layers.filter(l => l.id !== layer.id) }));
                              if (selectedLayerId === layer.id) setSelectedLayerId(null);
                            }}
                          >
                            <Trash2 size={12} />
                          </button>
                        </div>
                      </div>
                    ))}
                </div>
              </>
            )}

            {dockTab === 'blocks' && (
              <>
                <div className="motion-section-title">
                  <span>Reusable Creative Blocks</span>
                </div>
                <div className="motion-preset-grid">
                  {(['all', 'broadcast', 'explainer', 'social', 'infographics', 'cinematic', 'spatial'] as const).map(cat => (
                    <button
                      key={cat}
                      type="button"
                      className={`motion-preset-btn ${blockCategory === cat ? 'active' : ''}`}
                      onClick={() => setBlockCategory(cat)}
                    >
                      {cat === 'all' ? 'All' : cat.charAt(0).toUpperCase() + cat.slice(1)}
                    </button>
                  ))}
                </div>
                <div className="motion-list">
                  {filteredBlocks.map(block => (
                    <div
                      key={block.id}
                      className="motion-block-card"
                      onClick={() => handleInsertCreativeBlock(block)}
                    >
                      <div className="motion-list-row-main">
                        <b>{block.label}</b>
                        <small>{block.description}</small>
                      </div>
                      <button type="button" className="motion-btn primary" onClick={e => { e.stopPropagation(); handleInsertCreativeBlock(block); }}>
                        <Plus size={12} /> Insert
                      </button>
                    </div>
                  ))}
                </div>
              </>
            )}

            {dockTab === 'assets' && (
              <>
                <div className="motion-section-title">
                  <span>Upload Image / Video / Audio</span>
                  <button type="button" className="motion-btn primary" onClick={() => assetInputRef.current?.click()}>
                    <Upload size={12} /> Upload
                  </button>
                  <input
                    ref={assetInputRef}
                    type="file"
                    hidden
                    accept="image/png,image/jpeg,image/webp,image/svg+xml,video/mp4,video/webm,audio/wav,audio/mpeg,audio/ogg,audio/mp4"
                    onChange={e => {
                      void handleAssetUpload(e.target.files?.[0]);
                      e.target.value = '';
                    }}
                  />
                </div>
                <div className="motion-field">
                  <input
                    placeholder="Search built-in cutouts & assets…"
                    value={assetSearch}
                    onChange={e => setAssetSearch(e.target.value)}
                  />
                </div>

                {!session && (
                  <div className="motion-empty-hint">
                    Sign in to save uploaded images, videos, and audio to Cloudflare R2 for reload, cross-device sync, and server MP4 export. Local uploads remain available only for this session.
                  </div>
                )}
                {assetUploadError && (
                  <div className="motion-empty-hint" role="alert">
                    {assetUploadError}
                  </div>
                )}

                {project.assets.length > 0 && (
                  <>
                    <div className="motion-section-title"><span>Uploaded Media ({project.assets.length})</span></div>
                    <div className="motion-list">
                      {project.assets.map(asset => {
                        const status = asset.objectKey
                          ? (assetSyncStatus[asset.objectKey] ?? (resolvedAssetUrls[asset.objectKey] ? 'synced' : session ? 'loading' : 'local-only'))
                          : (assetSyncStatus[asset.id] ?? (asset.dataUrl ? 'synced' : 'local-only'));
                        const statusLabel =
                          status === 'uploading'
                            ? 'Uploading to R2…'
                            : status === 'loading'
                              ? 'Loading from R2…'
                              : status === 'synced'
                                ? 'Cloud R2'
                                : status === 'error'
                                  ? 'Sync failed'
                                  : 'Local session only';
                        return (
                          <div key={asset.id} className="motion-list-row">
                            <div className="motion-list-row-main">
                              <b>{asset.name}</b>
                              <small>{asset.kind.toUpperCase()} · {Math.max(1, Math.round(asset.size / 1024))} KB · {statusLabel}</small>
                            </div>
                            {status === 'error' && asset.objectKey && session && (
                              <button
                                type="button"
                                className="motion-btn"
                                onClick={() => void resolveSingleObjectKey(asset.objectKey!, true)}
                              >
                                Retry
                              </button>
                            )}
                            <button
                              type="button"
                              className="motion-icon-btn"
                              title="Remove asset"
                              onClick={() => {
                                if (asset.localUrl && ownedObjectUrlsRef.current.has(asset.localUrl)) {
                                  URL.revokeObjectURL(asset.localUrl);
                                  ownedObjectUrlsRef.current.delete(asset.localUrl);
                                }
                                commitChange(prev => ({ ...prev, assets: prev.assets.filter(a => a.id !== asset.id) }));
                              }}
                            >
                              <Trash2 size={12} />
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </>
                )}

                <div className="motion-section-title"><span>Cutout & Vector Library</span></div>
                <div className="motion-list">
                  {filteredCatalog.map(item => (
                    <div
                      key={item.id}
                      className="motion-list-row"
                      onClick={() => handleInsertIllustration(item.id, item.name, item.defaultColor, item.defaultSecondary)}
                    >
                      <div className="motion-list-row-main">
                        <b>{item.name}</b>
                        <small>{item.category} · Click to insert</small>
                      </div>
                      <Plus size={13} />
                    </div>
                  ))}
                </div>
              </>
            )}

            {dockTab === 'audio' && (
              <>
                <div className="motion-section-title">
                  <span>Multi-Track Audio Mixer</span>
                  <div className="motion-row-actions">
                    <button
                      type="button"
                      className="motion-btn primary"
                      title="Generate synced Gemini voiceover and ducked documentary score"
                      onClick={() => setVoiceoverModalOpen(true)}
                    >
                      <Mic size={12} /> Voiceover
                    </button>
                    <button type="button" className="motion-btn" onClick={() => audioInputRef.current?.click()}>
                      <Upload size={12} /> Upload
                    </button>
                  </div>
                  <input
                    ref={audioInputRef}
                    type="file"
                    hidden
                    accept="audio/wav,audio/mpeg,audio/ogg,audio/mp4,audio/aac,audio/webm"
                    onChange={e => {
                      void handleAssetUpload(e.target.files?.[0]);
                      e.target.value = '';
                    }}
                  />
                </div>
                {project.audioTracks.length === 0 ? (
                  <div className="motion-empty-hint">
                    Generate synced Gemini voiceover narration + an auto-ducked ambient documentary score in one click, or upload your own WAV/MP3/M4A clips.
                  </div>
                ) : (
                  <div className="motion-list">
                    {project.audioTracks.map(track => (
                      <div key={track.id} className="motion-audio-card">
                        <div className="motion-audio-card-head">
                          <b>{track.name}</b>
                          <div className="motion-row-actions">
                            <button
                              type="button"
                              className="motion-icon-btn"
                              title={track.muted ? 'Unmute' : 'Mute'}
                              onClick={() => updateAudioTrack(track.id, t => ({ ...t, muted: !t.muted }))}
                            >
                              {track.muted ? <VolumeX size={13} /> : <Volume2 size={13} />}
                            </button>
                            <button
                              type="button"
                              className="motion-icon-btn"
                              title="Delete track"
                              onClick={() => deleteAudioTrack(track.id)}
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        </div>
                        <div className="motion-field-grid">
                          <div className="motion-field">
                            <label>Role</label>
                            <select
                              value={track.role ?? 'music'}
                              onChange={e =>
                                updateAudioTrack(track.id, t => ({
                                  ...t,
                                  role: e.target.value as 'music' | 'voiceover' | 'sfx',
                                }))
                              }
                            >
                              <option value="music">Music</option>
                              <option value="voiceover">Voiceover</option>
                              <option value="sfx">SFX</option>
                            </select>
                          </div>
                          <div className="motion-field">
                            <label>Volume ({Math.round(track.volume * 100)}%)</label>
                            <input
                              type="range"
                              min={0}
                              max={1.5}
                              step={0.05}
                              value={track.volume}
                              onChange={e => updateAudioTrack(track.id, t => ({ ...t, volume: Number(e.target.value) }))}
                            />
                          </div>
                          <div className="motion-field">
                            <label>Start (ms)</label>
                            <input
                              type="number"
                              min={0}
                              step={100}
                              value={Math.round(track.startMs)}
                              onChange={e => updateAudioTrack(track.id, t => ({ ...t, startMs: Math.max(0, Number(e.target.value)) }))}
                            />
                          </div>
                          <div className="motion-field">
                            <label>Duration (ms)</label>
                            <input
                              type="number"
                              min={200}
                              step={200}
                              value={Math.round(track.durationMs)}
                              onChange={e => updateAudioTrack(track.id, t => ({ ...t, durationMs: Math.max(200, Number(e.target.value)) }))}
                            />
                          </div>
                          <div className="motion-field">
                            <label>Fade In (ms)</label>
                            <input
                              type="number"
                              min={0}
                              max={10000}
                              step={100}
                              value={Math.round(track.fadeInMs ?? 0)}
                              onChange={e => updateAudioTrack(track.id, t => ({ ...t, fadeInMs: Math.max(0, Number(e.target.value)) }))}
                            />
                          </div>
                          <div className="motion-field">
                            <label>Fade Out (ms)</label>
                            <input
                              type="number"
                              min={0}
                              max={10000}
                              step={100}
                              value={Math.round(track.fadeOutMs ?? 0)}
                              onChange={e => updateAudioTrack(track.id, t => ({ ...t, fadeOutMs: Math.max(0, Number(e.target.value)) }))}
                            />
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>
        </aside>

        {/* Center Composition Stage */}
        <section className="motion-stage" aria-label="Motion composition canvas">
          {webmExportBusy && webmExportProgress && (
            <div
              className="motion-export-notice motion-export-notice--warning"
              role="status"
              data-testid="motion-local-export-progress"
            >
              <span>
                Exporting {localExportFormat === 'mp4' ? 'MP4' : 'WebM'}: {webmExportProgress.percent}% (
                {webmExportProgress.framesCompleted}/{webmExportProgress.totalFrames} frames
                {webmExportProgress.fpsMeasured ? ` · ${webmExportProgress.fpsMeasured} fps` : ''}
                {webmExportProgress.etaSeconds !== null ? ` · ~${webmExportProgress.etaSeconds}s left` : ''})
              </span>
              <button
                type="button"
                className="motion-btn danger"
                onClick={handleCancelWebmExport}
              >
                <X size={12} /> Cancel
              </button>
            </div>
          )}
          {readyLocalExport && !webmExportBusy && (
            <div
              className="motion-export-notice motion-export-notice--warning"
              role="status"
              data-testid="motion-local-export-ready"
            >
              <span>
                Ready: <strong>{readyLocalExport.filename}</strong> ({readyLocalExport.label} ·{' '}
                {readyLocalExport.sizeBytes < 1024 * 1024
                  ? `${Math.max(1, Math.round(readyLocalExport.sizeBytes / 1024))} KB`
                  : `${(readyLocalExport.sizeBytes / (1024 * 1024)).toFixed(1)} MB`}
                )
              </span>
              <div className="flex items-center gap-2">
                <a
                  href={readyLocalExport.url}
                  download={readyLocalExport.filename}
                  className="motion-btn primary"
                  data-testid="motion-local-export-save-link"
                >
                  <Download size={13} /> Save file
                </a>
                <button
                  type="button"
                  className="motion-icon-btn"
                  aria-label="Dismiss ready download"
                  onClick={clearReadyLocalExport}
                >
                  <X size={14} />
                </button>
              </div>
            </div>
          )}
          {webmExportNotice && (
            <div
              className={`motion-export-notice motion-export-notice--${webmExportNotice.type}`}
              role={webmExportNotice.type === 'error' ? 'alert' : 'status'}
            >
              <span>{webmExportNotice.text}</span>
              <button
                type="button"
                className="motion-icon-btn"
                aria-label="Dismiss export notice"
                onClick={() => { setWebmExportNotice(null); setExportAssetCredits([]); }}
              >
                <X size={14} />
              </button>
            </div>
          )}
          {exportAssetCredits.length > 0 && (
            <div className="motion-export-credits" role="status" aria-label="Export asset attribution">
              <strong>Asset attribution</strong>
              <ul>
                {formatMotionAssetCredits(exportAssetCredits).map((credit, index) => <li key={`${index}-${credit}`}>{credit}</li>)}
              </ul>
            </div>
          )}
          {localReviewPreviewSession && (
            <div
              className="motion-review-preview-banner"
              role="status"
              data-testid="motion-local-review-preview-banner"
            >
              <div className="motion-review-preview-banner-text">
                <ShieldAlert size={15} aria-hidden="true" />
                <span>
                  <strong>QA-Gated · Local Review Preview</strong>{' '}
                  Allowlisted pending asset(s):{' '}
                  {[
                    ...localReviewPreviewSession.allowPendingGltfIds,
                    ...localReviewPreviewSession.allowPendingHdriSlugs,
                  ].join(', ') || 'none'}
                  . Production rendering and export remain fail-closed until full QA approval.
                </span>
              </div>
              <div className="motion-review-preview-banner-actions">
                <button
                  type="button"
                  className="motion-btn"
                  onClick={() => setAssetReviewOpen(true)}
                >
                  Inspect Asset QA
                </button>
                <button
                  type="button"
                  className="motion-btn"
                  onClick={() => setLocalReviewPreviewSession(null)}
                >
                  Exit Local Preview
                </button>
              </div>
            </div>
          )}
          <div className="motion-canvas-shell">
            <canvas
              ref={canvasRef}
              width={project.width}
              height={project.height}
              onPointerDown={handleCanvasPointerDown}
              onPointerMove={handleCanvasPointerMove}
              onPointerUp={handleCanvasPointerUp}
              onPointerCancel={handleCanvasPointerCancel}
            />
          </div>
          <div className="motion-stage-meta">
            {project.width}×{project.height} · {project.fps}fps · {activeScene.name}
          </div>
        </section>

        {/* Right Context-Sensitive Inspector */}
        <aside className="motion-inspector">
          <div className="motion-panel-scroll">
            {selectedLayer ? (
              <>
                <div className="motion-section-title">
                  <span>Layer Inspector · {selectedLayer.kind}</span>
                </div>
                <div className="motion-field">
                  <label>Name</label>
                  <input
                    value={selectedLayer.name}
                    onChange={e => updateSelectedLayer(l => ({ ...l, name: e.target.value }))}
                  />
                </div>

                {/* Transform */}
                <div className="motion-field-grid">
                  <div className="motion-field">
                    <label>X</label>
                    <input type="number" value={Math.round(selectedLayer.x)} onChange={e => updateSelectedLayer(l => ({ ...l, x: Number(e.target.value) }))} />
                  </div>
                  <div className="motion-field">
                    <label>Y</label>
                    <input type="number" value={Math.round(selectedLayer.y)} onChange={e => updateSelectedLayer(l => ({ ...l, y: Number(e.target.value) }))} />
                  </div>
                  <div className="motion-field">
                    <label>Width</label>
                    <input type="number" min={10} value={Math.round(selectedLayer.width)} onChange={e => updateSelectedLayer(l => ({ ...l, width: Math.max(10, Number(e.target.value)) }))} />
                  </div>
                  <div className="motion-field">
                    <label>Height</label>
                    <input type="number" min={10} value={Math.round(selectedLayer.height)} onChange={e => updateSelectedLayer(l => ({ ...l, height: Math.max(10, Number(e.target.value)) }))} />
                  </div>
                  <div className="motion-field">
                    <label>Scale</label>
                    <input type="number" step={0.05} value={selectedLayer.scaleX} onChange={e => { const v = Number(e.target.value); updateSelectedLayer(l => ({ ...l, scaleX: v, scaleY: v })); }} />
                  </div>
                  <div className="motion-field">
                    <label>Rotation (°)</label>
                    <input type="number" value={Math.round(selectedLayer.rotation)} onChange={e => updateSelectedLayer(l => ({ ...l, rotation: Number(e.target.value) }))} />
                  </div>
                  <div className="motion-field">
                    <label>Opacity</label>
                    <input type="range" min={0} max={1} step={0.05} value={selectedLayer.opacity} onChange={e => updateSelectedLayer(l => ({ ...l, opacity: Number(e.target.value) }))} />
                  </div>
                  <div className="motion-field">
                    <label>Blur (px)</label>
                    <input type="number" min={0} max={40} value={selectedLayer.blur} onChange={e => updateSelectedLayer(l => ({ ...l, blur: Math.max(0, Number(e.target.value)) }))} />
                  </div>
                  <div className="motion-field">
                    <label>Start (ms)</label>
                    <input type="number" min={0} max={activeScene.durationMs} step={100} value={selectedLayer.startMs} onChange={e => updateSelectedLayer(l => ({ ...l, startMs: Math.max(0, Number(e.target.value)) }))} />
                  </div>
                  <div className="motion-field">
                    <label>End (ms)</label>
                    <input type="number" min={100} max={activeScene.durationMs} step={100} value={selectedLayer.endMs} onChange={e => updateSelectedLayer(l => ({ ...l, endMs: Math.max(l.startMs + 100, Number(e.target.value)) }))} />
                  </div>
                </div>

                {/* Appearance */}
                <div className="motion-field-grid">
                  <div className="motion-field">
                    <label>Color</label>
                    <input type="color" value={selectedLayer.color.startsWith('#') ? selectedLayer.color : '#ffffff'} onChange={e => updateSelectedLayer(l => ({ ...l, color: e.target.value }))} />
                  </div>
                  <div className="motion-field">
                    <label>Background</label>
                    <input
                      type="color"
                      value={selectedLayer.backgroundColor.startsWith('#') ? selectedLayer.backgroundColor : '#0f172a'}
                      onChange={e => updateSelectedLayer(l => ({ ...l, backgroundColor: e.target.value }))}
                    />
                  </div>
                  <div className="motion-field">
                    <label>Mask</label>
                    <select value={selectedLayer.mask} onChange={e => updateSelectedLayer(l => ({ ...l, mask: e.target.value as MotionLayer['mask'] }))}>
                      <option value="none">None</option>
                      <option value="rounded">Rounded</option>
                      <option value="circle">Circle</option>
                      <option value="wipe-left">Wipe Left</option>
                      <option value="wipe-up">Wipe Up</option>
                    </select>
                  </div>
                  <div className="motion-field">
                    <label>Blend Mode</label>
                    <select
                      value={selectedLayer.blendMode ?? 'source-over'}
                      onChange={e => updateSelectedLayer(l => ({ ...l, blendMode: e.target.value as MotionBlendMode }))}
                    >
                      <option value="source-over">Normal</option>
                      <option value="multiply">Multiply</option>
                      <option value="screen">Screen</option>
                      <option value="overlay">Overlay</option>
                    </select>
                  </div>
                </div>

                {selectedLayer.kind === 'object-3d' && (
                  <>
                    {threeDiagnostics && (
                      <div className="motion-hint" aria-label="Three.js renderer diagnostics">
                        <b>3D Diagnostics · {threeDiagnostics.qualityProfile}</b>
                        {threeDiagnostics.renderer && (
                          <span>
                            {threeDiagnostics.renderer.drawCalls} draw calls · {threeDiagnostics.renderer.triangles.toLocaleString()} triangles
                          </span>
                        )}
                        <span>
                          Bundle cache: {(threeDiagnostics.estimatedBundleGpuBytes / (1024 * 1024)).toFixed(1)} / {(threeDiagnostics.bundleGpuBudgetBytes / (1024 * 1024)).toFixed(0)} MiB
                        </span>
                        <span>
                          Shared targets: {(threeDiagnostics.sharedGpuBytes / (1024 * 1024)).toFixed(1)} MiB · PMREM {(threeDiagnostics.pmremGpuBytes / (1024 * 1024)).toFixed(1)} · effects {(threeDiagnostics.postProcessingGpuBytes / (1024 * 1024)).toFixed(1)}
                        </span>
                        <span>
                          GLTF cache: {(threeDiagnostics.gltfCache.usedBytes / (1024 * 1024)).toFixed(1)} / {(threeDiagnostics.gltfCache.maxBytes / (1024 * 1024)).toFixed(0)} MiB · {threeDiagnostics.gltfCache.loadErrors} load errors
                        </span>
                        <span>
                          Render submit avg / p95: {threeDiagnostics.frameTiming.averageMs.toFixed(1)} / {threeDiagnostics.frameTiming.p95Ms.toFixed(1)} ms
                        </span>
                      </div>
                    )}
                    <div className="motion-section-title"><span>3D Rendering & Motion</span></div>
                    <div className="motion-section-title"><span>Turntable</span></div>
                    {(() => {
                      const turntable = selectedLayer.threeConfig?.turntable ?? { axis:'y' as const, speed:selectedLayer.threeConfig?.spinSpeed ?? 0.7, easing:'linear' as const, durationMs:6000, pauseAtMs:0, pauseDurationMs:0 };
                      const camera = selectedLayer.threeConfig?.camera ?? {};
                      const updateThree = (patch: Partial<NonNullable<MotionLayer['threeConfig']>>) => updateSelectedLayer(l => ({...l,threeConfig:{...(l.threeConfig ?? {primitive:'silicon-wafer' as MotionThreePrimitive}),...patch}}));
                      return <>
                        <div className="motion-field-grid">
                          <div className="motion-field"><label>Rotation Axis</label><select value={turntable.axis} onChange={e=>updateThree({turntable:{...turntable,axis:e.target.value as 'x'|'y'|'z'}})}><option value="x">X · Pitch</option><option value="y">Y · Yaw</option><option value="z">Z · Roll</option></select></div>
                          <div className="motion-field"><label>Rotation Speed (rad/s)</label><input type="number" min={-20} max={20} step={0.1} value={turntable.speed} onChange={e=>updateThree({turntable:{...turntable,speed:Math.max(-20,Math.min(20,Number(e.target.value)))}})}/></div>
                          <div className="motion-field"><label>Rotation Easing</label><select value={turntable.easing??'linear'} onChange={e=>updateThree({turntable:{...turntable,easing:e.target.value as NonNullable<typeof turntable.easing>}})}><option value="linear">Linear</option><option value="ease-in">Ease In</option><option value="ease-out">Ease Out</option><option value="ease-in-out">Ease In / Out</option></select></div>
                          <div className="motion-field"><label>Duration (ms)</label><input type="number" min={100} max={120000} step={100} value={turntable.durationMs??6000} onChange={e=>updateThree({turntable:{...turntable,durationMs:Math.max(100,Math.min(120000,Number(e.target.value)))}})}/></div>
                          <div className="motion-field"><label>Pause At (ms)</label><input type="number" min={0} max={120000} step={100} value={turntable.pauseAtMs??0} onChange={e=>updateThree({turntable:{...turntable,pauseAtMs:Math.max(0,Number(e.target.value))}})}/></div>
                          <div className="motion-field"><label>Pause Duration (ms)</label><input type="number" min={0} max={120000} step={100} value={turntable.pauseDurationMs??0} onChange={e=>updateThree({turntable:{...turntable,pauseDurationMs:Math.max(0,Number(e.target.value))}})}/></div>
                        </div>
                        <div className="motion-field-grid">
                          <label className="motion-field"><span>Pause Rotation</span><input type="checkbox" checked={Boolean(turntable.paused)} onChange={e=>updateThree({turntable:{...turntable,paused:e.target.checked}})}/></label>
                          <label className="motion-field"><span>Hold at End</span><input type="checkbox" checked={Boolean(turntable.holdAtEnd)} onChange={e=>updateThree({turntable:{...turntable,holdAtEnd:e.target.checked}})}/></label>
                        </div>
                        <div className="motion-section-title"><span>Camera Orbit & Framing</span></div>
                        <div className="motion-field-grid">
                          <label className="motion-field"><span>Enable Camera Orbit</span><input type="checkbox" checked={Boolean(camera.orbitEnabled)} onChange={e=>updateThree({camera:{...camera,orbitEnabled:e.target.checked}})}/></label>
                          <div className="motion-field"><label>Orbit Speed (rad/s)</label><input type="number" min={-20} max={20} step={0.05} value={camera.orbitSpeed??0.35} onChange={e=>updateThree({camera:{...camera,orbitSpeed:Math.max(-20,Math.min(20,Number(e.target.value)))}})}/></div>
                          <div className="motion-field"><label>Camera Radius</label><input type="number" min={0.5} max={100} step={0.1} value={camera.radius??5.4} onChange={e=>updateThree({camera:{...camera,radius:Math.max(0.5,Math.min(100,Number(e.target.value)))}})}/></div>
                          <div className="motion-field"><label>Elevation</label><input type="number" min={-50} max={50} step={0.1} value={camera.elevation??1.8} onChange={e=>updateThree({camera:{...camera,elevation:Math.max(-50,Math.min(50,Number(e.target.value)))}})}/></div>
                          <div className="motion-field"><label>Target Y Offset</label><input type="number" min={-20} max={20} step={0.1} value={camera.targetYOffset??0} onChange={e=>updateThree({camera:{...camera,targetYOffset:Math.max(-20,Math.min(20,Number(e.target.value)))}})}/></div>
                          <div className="motion-field"><label>Framing Preset</label><select value={camera.framingPreset??'auto'} onChange={e=>updateThree({camera:{...camera,framingPreset:e.target.value as NonNullable<typeof camera.framingPreset>}})}><option value="auto">Auto</option><option value="portrait">Portrait</option><option value="landscape">Landscape</option><option value="close-up">Close-up</option><option value="wide">Wide</option></select></div>
                        </div>
                      </>;
                    })()}

                    <div className="motion-field">
                      <label>Lighting Rig</label>
                      <select
                        value={selectedLayer.threeConfig?.lightingPreset ?? 'studio'}
                        onChange={e => updateSelectedLayer(l => ({
                          ...l,
                          threeConfig: {
                            ...(l.threeConfig ?? { primitive: 'silicon-wafer' as MotionThreePrimitive }),
                            lightingPreset: e.target.value as MotionThreeLightingPreset,
                          },
                        }))}
                      >
                        <option value="studio">Product Studio</option>
                        <option value="editorial-warm">Editorial Warm</option>
                        <option value="night-radar">Night Radar</option>
                        <option value="dramatic-noir">Dramatic Noir</option>
                        <option value="cool-tech">Cool Tech</option>
                        <option value="architectural-daylight">Architectural Daylight</option>
                        <option value="scientific-clinical">Scientific Clinical</option>
                        <option value="soft-product">Soft Product</option>
                        <option value="underwater-caustics">Underwater Caustics</option>
                        <option value="sunset-nature">Sunset Nature</option>
                        <option value="industrial-hard">Industrial Hard</option>
                      </select>
                    </div>
                    <div className="motion-field">
                      <label>Selective Bloom</label>
                      <input
                        type="checkbox"
                        checked={Boolean(selectedLayer.threeConfig?.postProcessing?.bloom?.enabled)}
                        onChange={e => updateSelectedLayer(l => ({
                          ...l,
                          threeConfig: {
                            ...(l.threeConfig ?? { primitive: 'silicon-wafer' as MotionThreePrimitive }),
                            postProcessing: {
                              ...l.threeConfig?.postProcessing,
                              bloom: {
                                enabled: e.target.checked,
                                strength: l.threeConfig?.postProcessing?.bloom?.strength ?? 0.45,
                                radius: l.threeConfig?.postProcessing?.bloom?.radius ?? 0.35,
                                threshold: l.threeConfig?.postProcessing?.bloom?.threshold ?? 0.82,
                              },
                            },
                          },
                        }))}
                      />
                    </div>
                    {selectedLayer.threeConfig?.postProcessing?.bloom?.enabled && (
                      <div className="motion-field">
                        <label>Bloom Strength</label>
                        <input
                          type="range"
                          min={0}
                          max={2}
                          step={0.05}
                          value={selectedLayer.threeConfig.postProcessing.bloom.strength ?? 0.45}
                          onChange={e => updateSelectedLayer(l => ({
                            ...l,
                            threeConfig: {
                              ...(l.threeConfig ?? { primitive: 'silicon-wafer' as MotionThreePrimitive }),
                              postProcessing: {
                                ...l.threeConfig?.postProcessing,
                                bloom: {
                                  enabled: true,
                                  strength: Number(e.target.value),
                                  radius: l.threeConfig?.postProcessing?.bloom?.radius ?? 0.35,
                                  threshold: l.threeConfig?.postProcessing?.bloom?.threshold ?? 0.82,
                                },
                              },
                            },
                          }))}
                        />
                      </div>
                    )}
                    {selectedLayer.threeConfig?.postProcessing?.bloom?.enabled && (
                      <div className="motion-field-grid">
                        <div className="motion-field">
                          <label>Bloom Radius</label>
                          <input type="range" min={0} max={1} step={0.05}
                            value={selectedLayer.threeConfig.postProcessing.bloom.radius ?? 0.35}
                            onChange={e => updateSelectedLayer(l => ({
                              ...l,
                              threeConfig: {
                                ...(l.threeConfig ?? { primitive: 'silicon-wafer' as MotionThreePrimitive }),
                                postProcessing: {
                                  ...l.threeConfig?.postProcessing,
                                  bloom: {
                                    enabled: true,
                                    strength: l.threeConfig?.postProcessing?.bloom?.strength ?? 0.45,
                                    radius: Number(e.target.value),
                                    threshold: l.threeConfig?.postProcessing?.bloom?.threshold ?? 0.82,
                                  },
                                },
                              },
                            }))}
                          />
                        </div>
                        <div className="motion-field">
                          <label>Bloom Threshold</label>
                          <input type="range" min={0} max={1} step={0.05}
                            value={selectedLayer.threeConfig.postProcessing.bloom.threshold ?? 0.82}
                            onChange={e => updateSelectedLayer(l => ({
                              ...l,
                              threeConfig: {
                                ...(l.threeConfig ?? { primitive: 'silicon-wafer' as MotionThreePrimitive }),
                                postProcessing: {
                                  ...l.threeConfig?.postProcessing,
                                  bloom: {
                                    enabled: true,
                                    strength: l.threeConfig?.postProcessing?.bloom?.strength ?? 0.45,
                                    radius: l.threeConfig?.postProcessing?.bloom?.radius ?? 0.35,
                                    threshold: Number(e.target.value),
                                  },
                                },
                              },
                            }))}
                          />
                        </div>
                      </div>
                    )}
                    <div className="motion-section-title"><span>Colour Grade & Vignette</span></div>
                    <div className="motion-field-grid">
                      <div className="motion-field">
                        <label>Contrast</label>
                        <input type="range" min={0.5} max={1.5} step={0.05}
                          value={selectedLayer.threeConfig?.postProcessing?.colorGrade?.contrast ?? 1}
                          onChange={e => updateSelectedLayer(l => ({
                            ...l,
                            threeConfig: {
                              ...(l.threeConfig ?? { primitive: 'silicon-wafer' as MotionThreePrimitive }),
                              postProcessing: {
                                ...l.threeConfig?.postProcessing,
                                colorGrade: { ...l.threeConfig?.postProcessing?.colorGrade, contrast: Number(e.target.value) },
                              },
                            },
                          }))}
                        />
                      </div>
                      <div className="motion-field">
                        <label>Saturation</label>
                        <input type="range" min={0} max={2} step={0.05}
                          value={selectedLayer.threeConfig?.postProcessing?.colorGrade?.saturation ?? 1}
                          onChange={e => updateSelectedLayer(l => ({
                            ...l,
                            threeConfig: {
                              ...(l.threeConfig ?? { primitive: 'silicon-wafer' as MotionThreePrimitive }),
                              postProcessing: {
                                ...l.threeConfig?.postProcessing,
                                colorGrade: { ...l.threeConfig?.postProcessing?.colorGrade, saturation: Number(e.target.value) },
                              },
                            },
                          }))}
                        />
                      </div>
                      <div className="motion-field">
                        <label>Warmth</label>
                        <input type="range" min={-1} max={1} step={0.05}
                          value={selectedLayer.threeConfig?.postProcessing?.colorGrade?.warmth ?? 0}
                          onChange={e => updateSelectedLayer(l => ({
                            ...l,
                            threeConfig: {
                              ...(l.threeConfig ?? { primitive: 'silicon-wafer' as MotionThreePrimitive }),
                              postProcessing: {
                                ...l.threeConfig?.postProcessing,
                                colorGrade: { ...l.threeConfig?.postProcessing?.colorGrade, warmth: Number(e.target.value) },
                              },
                            },
                          }))}
                        />
                      </div>
                      <div className="motion-field">
                        <label>Vignette</label>
                        <input type="range" min={0} max={1} step={0.05}
                          value={selectedLayer.threeConfig?.postProcessing?.colorGrade?.vignette ?? 0}
                          onChange={e => updateSelectedLayer(l => ({
                            ...l,
                            threeConfig: {
                              ...(l.threeConfig ?? { primitive: 'silicon-wafer' as MotionThreePrimitive }),
                              postProcessing: {
                                ...l.threeConfig?.postProcessing,
                                colorGrade: { ...l.threeConfig?.postProcessing?.colorGrade, vignette: Number(e.target.value) },
                              },
                            },
                          }))}
                        />
                      </div>
                    </div>
                    <MotionGltfAssetInspector
                      layer={selectedLayer}
                      loadErrors={threeRef.current?.getGltfLoadErrors() ?? []}
                      animationNames={selectedLayer.threeConfig?.gltfAsset
                        ? threeRef.current?.getGltfAnimationNames(selectedLayer.threeConfig.gltfAsset.id, selectedLayer.threeConfig.gltfAsset.version) ?? selectedLayer.threeConfig.gltfAsset.animationNames ?? []
                        : []}
                      onChange={updateSelectedLayer}
                      onRetry={() => {
                        const manifest = selectedLayer.threeConfig?.gltfAsset;
                        const renderer = threeRef.current;
                        if (!manifest || !renderer) return;
                        renderer.retryGltfAsset(manifest.id, manifest.version);
                        void renderer.prepareGltfAssets([selectedLayer]).then(result => {
                          if (result.loaded > 0) setMediaRevision(revision => revision + 1);
                          if (result.errors.length > 0) {
                            setWebmExportNotice({ type: 'warning', text: result.errors.join(' · ') });
                          }
                        });
                      }}
                    />

                    <div className="motion-field">
                      <label>Add Animation Behaviour</label>
                      <select
                        value=""
                        onChange={e => {
                          if (!e.target.value) return;
                          const behavior = createDefaultMotionThreeBehavior(e.target.value as MotionThreeAnimationBehavior['type']);
                          updateSelectedLayer(l => ({
                            ...l,
                            threeConfig: {
                              ...(l.threeConfig ?? { primitive: 'silicon-wafer' as MotionThreePrimitive }),
                              animationBehaviors: [...(l.threeConfig?.animationBehaviors ?? []), behavior].slice(0, 8),
                            },
                          }));
                        }}
                      >
                        <option value="">Choose behaviour…</option>
                        <option value="orbit">Orbit</option>
                        <option value="float">Float</option>
                        <option value="rotate">Mechanical Rotation</option>
                        <option value="pulse">Pulse</option>
                        <option value="path-follow">Path Follow</option>
                        <option value="entrance">Entrance</option>
                        <option value="exit">Exit</option>
                        <option value="explode">Exploded View</option>
                      </select>
                    </div>
                    {(selectedLayer.threeConfig?.animationBehaviors ?? []).map((behavior, index) => (
                      <div className="motion-field-grid" key={`${selectedLayer.id}-three-behavior-${index}`}>
                        <div className="motion-field">
                          <label>{behavior.type}</label>
                          <button
                            type="button"
                            className="motion-btn"
                            onClick={() => updateSelectedLayer(l => ({
                              ...l,
                              threeConfig: {
                                ...(l.threeConfig ?? { primitive: 'silicon-wafer' as MotionThreePrimitive }),
                                animationBehaviors: (l.threeConfig?.animationBehaviors ?? []).filter((_, itemIndex) => itemIndex !== index),
                              },
                            }))}
                          >
                            Remove
                          </button>
                        </div>
                        {'speed' in behavior && (
                          <div className="motion-field">
                            <label>Speed</label>
                            <input
                              type="number"
                              min={-20}
                              max={20}
                              step={0.1}
                              value={behavior.speed}
                              onChange={e => updateSelectedLayer(l => ({
                                ...l,
                                threeConfig: {
                                  ...(l.threeConfig ?? { primitive: 'silicon-wafer' as MotionThreePrimitive }),
                                  animationBehaviors: (l.threeConfig?.animationBehaviors ?? []).map((item, itemIndex) =>
                                    itemIndex === index && 'speed' in item ? { ...item, speed: Number(e.target.value) } : item),
                                },
                              }))}
                            />
                          </div>
                        )}
                        {'amplitude' in behavior && (
                          <div className="motion-field">
                            <label>Amplitude</label>
                            <input
                              type="number"
                              min={behavior.type === 'float' ? -100 : 0}
                              max={behavior.type === 'pulse' ? 0.8 : 100}
                              step={0.05}
                              value={behavior.amplitude}
                              onChange={e => updateSelectedLayer(l => ({
                                ...l,
                                threeConfig: {
                                  ...(l.threeConfig ?? { primitive: 'silicon-wafer' as MotionThreePrimitive }),
                                  animationBehaviors: (l.threeConfig?.animationBehaviors ?? []).map((item, itemIndex) =>
                                    itemIndex === index && 'amplitude' in item ? { ...item, amplitude: Number(e.target.value) } : item),
                                },
                              }))}
                            />
                          </div>
                        )}
                        {'radius' in behavior && (
                          <div className="motion-field">
                            <label>Orbit Radius</label>
                            <input
                              type="number"
                              min={0}
                              max={100}
                              step={0.1}
                              value={behavior.radius}
                              onChange={e => updateSelectedLayer(l => ({
                                ...l,
                                threeConfig: {
                                  ...(l.threeConfig ?? { primitive: 'silicon-wafer' as MotionThreePrimitive }),
                                  animationBehaviors: (l.threeConfig?.animationBehaviors ?? []).map((item, itemIndex) =>
                                    itemIndex === index && 'radius' in item ? { ...item, radius: Number(e.target.value) } : item),
                                },
                              }))}
                            />
                          </div>
                        )}
                        {'distance' in behavior && (
                          <div className="motion-field">
                            <label>Explosion Distance</label>
                            <input
                              type="number"
                              min={0}
                              max={100}
                              step={0.05}
                              value={behavior.distance}
                              onChange={e => updateSelectedLayer(l => ({
                                ...l,
                                threeConfig: {
                                  ...(l.threeConfig ?? { primitive: 'silicon-wafer' as MotionThreePrimitive }),
                                  animationBehaviors: (l.threeConfig?.animationBehaviors ?? []).map((item, itemIndex) =>
                                    itemIndex === index && 'distance' in item ? { ...item, distance: Number(e.target.value) } : item),
                                },
                              }))}
                            />
                          </div>
                        )}
                        {'durationMs' in behavior && (
                          <div className="motion-field">
                            <label>Duration (ms)</label>
                            <input
                              type="number"
                              min={100}
                              max={120000}
                              step={100}
                              value={behavior.durationMs}
                              onChange={e => updateSelectedLayer(l => ({
                                ...l,
                                threeConfig: {
                                  ...(l.threeConfig ?? { primitive: 'silicon-wafer' as MotionThreePrimitive }),
                                  animationBehaviors: (l.threeConfig?.animationBehaviors ?? []).map((item, itemIndex) =>
                                    itemIndex === index && 'durationMs' in item ? { ...item, durationMs: Math.max(100, Number(e.target.value)) } : item),
                                },
                              }))}
                            />
                          </div>
                        )}
                      </div>
                    ))}
                  </>
                )}

                {/* Type-specific settings */}
                {selectedLayer.textConfig && (
                  <>
                    <div className="motion-section-title"><span>Typography</span></div>
                    <div className="motion-field">
                      <label>Text Content</label>
                      <textarea
                        rows={3}
                        value={selectedLayer.textConfig.content}
                        onChange={e =>
                          updateSelectedLayer(l => ({
                            ...l,
                            textConfig: l.textConfig ? { ...l.textConfig, content: e.target.value } : l.textConfig,
                          }))
                        }
                      />
                    </div>
                    <div className="motion-field-grid">
                      <div className="motion-field">
                        <label>Font Size</label>
                        <input
                          type="number"
                          min={10}
                          max={200}
                          value={selectedLayer.textConfig.fontSize}
                          onChange={e =>
                            updateSelectedLayer(l => ({
                              ...l,
                              textConfig: l.textConfig ? { ...l.textConfig, fontSize: Number(e.target.value) } : l.textConfig,
                            }))
                          }
                        />
                      </div>
                      <div className="motion-field">
                        <label>Text Reveal</label>
                        <select
                          value={selectedLayer.textConfig.revealMode}
                          onChange={e =>
                            updateSelectedLayer(l => ({
                              ...l,
                              textConfig: l.textConfig
                                ? { ...l.textConfig, revealMode: e.target.value as NonNullable<MotionLayer['textConfig']>['revealMode'] }
                                : l.textConfig,
                            }))
                          }
                        >
                          <option value="none">Static</option>
                          <option value="typewriter">Typewriter</option>
                          <option value="word">Word Reveal</option>
                          <option value="cutout-ransom">Cutout Ransom</option>
                        </select>
                      </div>
                    </div>
                  </>
                )}

                {selectedLayer.mapConfig && (
                  <>
                    <div className="motion-section-title"><span>Map Configuration</span></div>
                    <div className="motion-field-grid">
                      <div className="motion-field">
                        <label>Region</label>
                        <select
                          value={selectedLayer.mapConfig.region}
                          onChange={e =>
                            updateSelectedLayer(l => ({
                              ...l,
                              mapConfig: l.mapConfig ? { ...l.mapConfig, region: e.target.value as NonNullable<MotionLayer['mapConfig']>['region'] } : l.mapConfig,
                            }))
                          }
                        >
                          <option value="taiwan-strait">Taiwan Strait</option>
                          <option value="pacific-corridor">Pacific Corridor</option>
                          <option value="world">World</option>
                        </select>
                      </div>
                      <div className="motion-field">
                        <label>Style</label>
                        <select
                          value={selectedLayer.mapConfig.style}
                          onChange={e =>
                            updateSelectedLayer(l => ({
                              ...l,
                              mapConfig: l.mapConfig ? { ...l.mapConfig, style: e.target.value as NonNullable<MotionLayer['mapConfig']>['style'] } : l.mapConfig,
                            }))
                          }
                        >
                          <option value="editorial-flat">Editorial Flat</option>
                          <option value="dark-radar">Dark Radar</option>
                          <option value="satellite-relief">3D Relief Terrain</option>
                          <option value="globe-3d">3D Orbital Globe</option>
                        </select>
                      </div>
                    </div>
                  </>
                )}

                {selectedLayer.counterConfig && (
                  <>
                    <div className="motion-section-title"><span>Animated Counter</span></div>
                    <div className="motion-field-grid">
                      <div className="motion-field">
                        <label>From</label>
                        <input type="number" value={selectedLayer.counterConfig.from} onChange={e => updateSelectedLayer(l => ({ ...l, counterConfig: l.counterConfig ? { ...l.counterConfig, from: Number(e.target.value) } : l.counterConfig }))} />
                      </div>
                      <div className="motion-field">
                        <label>To</label>
                        <input type="number" value={selectedLayer.counterConfig.to} onChange={e => updateSelectedLayer(l => ({ ...l, counterConfig: l.counterConfig ? { ...l.counterConfig, to: Number(e.target.value) } : l.counterConfig }))} />
                      </div>
                      <div className="motion-field">
                        <label>Prefix</label>
                        <input value={selectedLayer.counterConfig.prefix ?? ''} onChange={e => updateSelectedLayer(l => ({ ...l, counterConfig: l.counterConfig ? { ...l.counterConfig, prefix: e.target.value } : l.counterConfig }))} />
                      </div>
                      <div className="motion-field">
                        <label>Suffix</label>
                        <input value={selectedLayer.counterConfig.suffix ?? ''} onChange={e => updateSelectedLayer(l => ({ ...l, counterConfig: l.counterConfig ? { ...l.counterConfig, suffix: e.target.value } : l.counterConfig }))} />
                      </div>
                    </div>
                  </>
                )}

                {selectedLayer.shapeConfig && (
                  <>
                    <div className="motion-section-title"><span>Shape &amp; Graphic Overlay</span></div>
                    <div className="motion-field-grid">
                      <div className="motion-field">
                        <label>Shape Type</label>
                        <select
                          value={selectedLayer.shapeConfig.shapeType}
                          onChange={e =>
                            updateSelectedLayer(l => ({
                              ...l,
                              shapeConfig: l.shapeConfig
                                ? { ...l.shapeConfig, shapeType: e.target.value as MotionShapeType }
                                : l.shapeConfig,
                            }))
                          }
                        >
                          <option value="rect">Rectangle</option>
                          <option value="pill">Pill</option>
                          <option value="circle">Circle</option>
                          <option value="ellipse">Ellipse</option>
                          <option value="star">Star</option>
                          <option value="triangle">Triangle</option>
                          <option value="callout-box">Callout Box</option>
                          <option value="lower-third">Lower-Third Chyron</option>
                          <option value="badge">Badge / Tag</option>
                          <option value="progress-bar">Progress Bar</option>
                          <option value="divider">Divider Line</option>
                          <option value="line">Line</option>
                          <option value="arrow">Arrow</option>
                          <option value="dashed-circle">Dashed Circle</option>
                          <option value="torn-banner">Torn Banner</option>
                          <option value="hand-circle">Hand-Drawn Circle</option>
                        </select>
                      </div>
                      <div className="motion-field">
                        <label>Accent Color</label>
                        <input
                          type="color"
                          value={selectedLayer.shapeConfig.accentColor?.startsWith('#') ? selectedLayer.shapeConfig.accentColor : '#38bdf8'}
                          onChange={e =>
                            updateSelectedLayer(l => ({
                              ...l,
                              shapeConfig: l.shapeConfig ? { ...l.shapeConfig, accentColor: e.target.value } : l.shapeConfig,
                            }))
                          }
                        />
                      </div>
                      <div className="motion-field">
                        <label>Label</label>
                        <input
                          value={selectedLayer.shapeConfig.label ?? ''}
                          onChange={e =>
                            updateSelectedLayer(l => ({
                              ...l,
                              shapeConfig: l.shapeConfig ? { ...l.shapeConfig, label: e.target.value } : l.shapeConfig,
                            }))
                          }
                        />
                      </div>
                      <div className="motion-field">
                        <label>Sublabel</label>
                        <input
                          value={selectedLayer.shapeConfig.sublabel ?? ''}
                          onChange={e =>
                            updateSelectedLayer(l => ({
                              ...l,
                              shapeConfig: l.shapeConfig ? { ...l.shapeConfig, sublabel: e.target.value } : l.shapeConfig,
                            }))
                          }
                        />
                      </div>
                    </div>
                  </>
                )}

                {selectedLayer.threeConfig && (
                  <>
                    <div className="motion-section-title"><span>3D Object &amp; Lighting</span></div>
                    <div className="motion-field-grid">
                      <div className="motion-field">
                        <label>3D Model</label>
                        <select
                          value={selectedLayer.threeConfig.primitive}
                          onChange={e => {
                            const primitive = e.target.value as MotionThreePrimitive;
                            updateSelectedLayer(l => ({
                              ...l,
                              threeConfig: l.threeConfig
                                ? applyMotionThreeStarterRecommendations(l.threeConfig, primitive)
                                : l.threeConfig,
                            }));
                          }}
                        >
                          {getAvailableMotionThreeStarterAssets().map(asset => (
                            <option key={asset.id} value={asset.id}>{asset.title}</option>
                          ))}
                          {![...getAvailableMotionThreeStarterAssets()].some(asset => asset.id === selectedLayer.threeConfig.primitive) && (
                            <option value={selectedLayer.threeConfig.primitive}>{selectedLayer.threeConfig.primitive} · Existing project asset</option>
                          )}
                          <option value="data-towers">3D Data Towers</option>
                          <option value="cube-cluster">Geometric Cube Cluster</option>
                          <option value="orbital-node">Orbital Node</option>
                        </select>
                      </div>
                      <div className="motion-field">
                        <label>Lighting Rig</label>
                        <select
                          value={selectedLayer.threeConfig.lightingPreset ?? 'studio'}
                          onChange={e =>
                            updateSelectedLayer(l => ({
                              ...l,
                              threeConfig: l.threeConfig
                                ? { ...l.threeConfig, lightingPreset: e.target.value as MotionThreeLightingPreset }
                                : l.threeConfig,
                            }))
                          }
                        >
                          <option value="studio">Studio Softbox</option>
                          <option value="editorial-warm">Editorial Warm</option>
                          <option value="night-radar">Night Radar</option>
                          <option value="dramatic-noir">Dramatic Noir</option>
                          <option value="cool-tech">Cool Tech Rim</option>
                          <option value="architectural-daylight">Architectural Daylight</option>
                          <option value="scientific-clinical">Scientific Clinical</option>
                          <option value="soft-product">Soft Product</option>
                          <option value="underwater-caustics">Underwater Caustics</option>
                          <option value="sunset-nature">Sunset Nature</option>
                          <option value="industrial-hard">Industrial Hard</option>
                        </select>
                      </div>
                      <div className="motion-field">
                        <label>Spin Speed</label>
                        <input
                          type="number"
                          step={0.1}
                          min={-4}
                          max={4}
                          value={selectedLayer.threeConfig.spinSpeed ?? 0.6}
                          onChange={e =>
                            updateSelectedLayer(l => ({
                              ...l,
                              threeConfig: l.threeConfig ? { ...l.threeConfig, spinSpeed: Number(e.target.value) } : l.threeConfig,
                            }))
                          }
                        />
                      </div>
                      <div className="motion-field">
                        <label>Accent Color</label>
                        <input
                          type="color"
                          value={selectedLayer.threeConfig.accentColor?.startsWith('#') ? selectedLayer.threeConfig.accentColor : '#38bdf8'}
                          onChange={e =>
                            updateSelectedLayer(l => ({
                              ...l,
                              threeConfig: l.threeConfig ? { ...l.threeConfig, accentColor: e.target.value } : l.threeConfig,
                            }))
                          }
                        />
                      </div>
                    </div>
                  </>
                )}

                {(selectedLayer.kind === 'image' || selectedLayer.kind === 'video') && selectedLayer.mediaConfig && (
                  <>
                    <div className="motion-section-title">
                      <span>{selectedLayer.kind === 'video' ? 'Video Clip Controls' : 'Image Media'}</span>
                      <button type="button" className="motion-btn" onClick={() => assetInputRef.current?.click()}>
                        <Upload size={11} /> Replace
                      </button>
                    </div>
                    <div className="motion-field-grid">
                      <div className="motion-field">
                        <label>Fit</label>
                        <select
                          value={selectedLayer.mediaConfig.fit}
                          onChange={e =>
                            updateSelectedLayer(l => ({
                              ...l,
                              mediaConfig: l.mediaConfig
                                ? { ...l.mediaConfig, fit: e.target.value as 'cover' | 'contain' }
                                : l.mediaConfig,
                            }))
                          }
                        >
                          <option value="cover">Cover (Crop)</option>
                          <option value="contain">Contain (Fit)</option>
                        </select>
                      </div>
                      {selectedLayer.kind === 'video' && (
                        <>
                          <div className="motion-field">
                            <label>Speed (×)</label>
                            <input
                              type="number"
                              min={0.25}
                              max={4}
                              step={0.25}
                              value={selectedLayer.mediaConfig.playbackRate ?? 1}
                              onChange={e =>
                                updateSelectedLayer(l => ({
                                  ...l,
                                  mediaConfig: l.mediaConfig
                                    ? { ...l.mediaConfig, playbackRate: Math.max(0.25, Number(e.target.value)) }
                                    : l.mediaConfig,
                                }))
                              }
                            />
                          </div>
                          <div className="motion-field">
                            <label>Trim Start (ms)</label>
                            <input
                              type="number"
                              min={0}
                              step={100}
                              value={selectedLayer.mediaConfig.trimStartMs ?? 0}
                              onChange={e =>
                                updateSelectedLayer(l => ({
                                  ...l,
                                  mediaConfig: l.mediaConfig
                                    ? { ...l.mediaConfig, trimStartMs: Math.max(0, Number(e.target.value)) }
                                    : l.mediaConfig,
                                }))
                              }
                            />
                          </div>
                          <div className="motion-field">
                            <label>Trim End (ms)</label>
                            <input
                              type="number"
                              min={0}
                              step={100}
                              value={selectedLayer.mediaConfig.trimEndMs ?? 0}
                              onChange={e =>
                                updateSelectedLayer(l => ({
                                  ...l,
                                  mediaConfig: l.mediaConfig
                                    ? {
                                        ...l.mediaConfig,
                                        trimEndMs: Number(e.target.value) > 0 ? Number(e.target.value) : undefined,
                                      }
                                    : l.mediaConfig,
                                }))
                              }
                            />
                          </div>
                        </>
                      )}
                    </div>
                  </>
                )}

                {selectedLayer.chartConfig && (
                  <>
                    <div className="motion-section-title">
                      <span>Chart Data</span>
                      <button
                        type="button"
                        className="motion-btn"
                        onClick={() =>
                          updateSelectedLayer(l => ({
                            ...l,
                            chartConfig: l.chartConfig
                              ? {
                                  ...l.chartConfig,
                                  data: [
                                    ...l.chartConfig.data,
                                    { label: `Item ${l.chartConfig.data.length + 1}`, value: 50, color: '#38bdf8' },
                                  ],
                                }
                              : l.chartConfig,
                          }))
                        }
                      >
                        <Plus size={11} /> Row
                      </button>
                    </div>
                    <div className="motion-field">
                      <label>Chart Type</label>
                      <select
                        value={selectedLayer.chartConfig.chartType}
                        onChange={e =>
                          updateSelectedLayer(l => ({
                            ...l,
                            chartConfig: l.chartConfig ? { ...l.chartConfig, chartType: e.target.value as NonNullable<MotionLayer['chartConfig']>['chartType'] } : l.chartConfig,
                          }))
                        }
                      >
                        <option value="bar">Bar Chart</option>
                        <option value="line">Line Chart</option>
                        <option value="area">Area Chart</option>
                        <option value="pie">Pie Chart</option>
                        <option value="donut">Donut Chart</option>
                        <option value="progress">Progress Bars</option>
                        <option value="comparison">Comparison Bars</option>
                      </select>
                    </div>
                    {selectedLayer.chartConfig.data.map((d, idx) => (
                      <div key={idx} className="motion-field-grid">
                        <div className="motion-field">
                          <input
                            value={d.label}
                            onChange={e =>
                              updateSelectedLayer(l => ({
                                ...l,
                                chartConfig: l.chartConfig
                                  ? {
                                      ...l.chartConfig,
                                      data: l.chartConfig.data.map((item, i) => (i === idx ? { ...item, label: e.target.value } : item)),
                                    }
                                  : l.chartConfig,
                              }))
                            }
                          />
                        </div>
                        <div className="motion-field">
                          <input
                            type="number"
                            value={d.value}
                            onChange={e =>
                              updateSelectedLayer(l => ({
                                ...l,
                                chartConfig: l.chartConfig
                                  ? {
                                      ...l.chartConfig,
                                      data: l.chartConfig.data.map((item, i) => (i === idx ? { ...item, value: Number(e.target.value) } : item)),
                                    }
                                  : l.chartConfig,
                              }))
                            }
                          />
                        </div>
                      </div>
                    ))}
                  </>
                )}

                {/* Motion Presets */}
                <div className="motion-section-title"><span>Apply Motion Preset (Generates Keyframes)</span></div>
                <div className="motion-preset-grid">
                  {LAYER_PRESETS.map(p => (
                    <button
                      key={p.id}
                      type="button"
                      className="motion-preset-btn"
                      onClick={() => updateSelectedLayer(l => applyMotionPresetToLayer(l, p.id))}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>

                {/* Keyframe Editor */}
                <div className="motion-section-title"><span>Keyframes ({selectedLayer.tracks.reduce((n, t) => n + t.keyframes.length, 0)})</span></div>
                <div className="motion-field-grid">
                  <div className="motion-field">
                    <label>Property</label>
                    <select value={kfProperty} onChange={e => setKfProperty(e.target.value as MotionTrackProperty)}>
                      <option value="x">Position X</option>
                      <option value="y">Position Y</option>
                      <option value="scaleX">Scale X</option>
                      <option value="scaleY">Scale Y</option>
                      <option value="rotation">Rotation</option>
                      <option value="opacity">Opacity</option>
                      <option value="blur">Blur</option>
                      <option value="pathProgress">Path Progress</option>
                      <option value="revealProgress">Reveal Progress</option>
                      <option value="color">Color</option>
                    </select>
                  </div>
                  <div className="motion-field">
                    <label>Easing</label>
                    <select value={kfEasing} onChange={e => setKfEasing(e.target.value as MotionEasingType)}>
                      <option value="linear">Linear</option>
                      <option value="ease-in">Ease In</option>
                      <option value="ease-out">Ease Out</option>
                      <option value="ease-in-out">Ease In-Out</option>
                      <option value="cubic-bezier">Cubic Bézier</option>
                      <option value="spring">Spring</option>
                    </select>
                  </div>
                </div>
                <button type="button" className="motion-btn primary" onClick={handleAddKeyframeAtPlayhead}>
                  <Plus size={12} /> Add Keyframe at {formatTimecode(evaluatedFrame.activeScene.localTimeMs)}
                </button>
                {selectedLayer.tracks.map(track => (
                  <div key={track.id} style={{ fontSize: 11, background: '#131d33', padding: 6, borderRadius: 6, border: '1px solid #1e293b' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                      <strong style={{ color: '#38bdf8' }}>{track.property}</strong>
                      <button
                        type="button"
                        className="motion-icon-btn"
                        title="Remove track"
                        onClick={() => updateSelectedLayer(l => ({ ...l, tracks: l.tracks.filter(t => t.id !== track.id) }))}
                      >
                        <Trash2 size={11} />
                      </button>
                    </div>
                    {track.keyframes.map(kf => (
                      <div key={kf.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 4, padding: '2px 0', fontVariantNumeric: 'tabular-nums' }}>
                        <button
                          type="button"
                          style={{ background: 'none', border: 'none', color: '#facc15', fontSize: 11, cursor: 'pointer', padding: 0 }}
                          onClick={() => setCurrentTimeMs(activeSceneRange.startMs + kf.timeMs)}
                        >
                          ◆ {(kf.timeMs / 1000).toFixed(2)}s
                        </button>
                        <span>{String(kf.value)} ({kf.easing})</span>
                        <button
                          type="button"
                          className="motion-icon-btn"
                          onClick={() =>
                            updateSelectedLayer(l => ({
                              ...l,
                              tracks: l.tracks
                                .map(t => (t.id === track.id ? { ...t, keyframes: t.keyframes.filter(k => k.id !== kf.id) } : t))
                                .filter(t => t.keyframes.length > 0),
                            }))
                          }
                        >
                          <Trash2 size={10} />
                        </button>
                      </div>
                    ))}
                  </div>
                ))}
              </>
            ) : (
              <>
                <div className="motion-section-title"><span>Scene &amp; Camera Inspector</span></div>
                <div className="motion-field">
                  <label>Scene Name</label>
                  <input value={activeScene.name} onChange={e => updateActiveScene(s => ({ ...s, name: e.target.value }))} />
                </div>
                <div className="motion-field">
                  <label>Scene Composition</label>
                  <select
                    defaultValue=""
                    onChange={e => {
                      const compositionId = e.target.value as MotionSceneCompositionId;
                      if (compositionId in MOTION_SCENE_COMPOSITIONS) {
                        updateActiveScene(scene => applyMotionSceneComposition(scene, compositionId));
                      }
                      e.currentTarget.value = "";
                    }}
                  >
                    <option value="">Apply a composition preset…</option>
                    {Object.values(MOTION_SCENE_COMPOSITIONS).map(preset => (
                      <option key={preset.id} value={preset.id}>{preset.label}</option>
                    ))}
                  </select>
                  <small className="motion-hint">Applies a coordinated background, colour grade and camera framing. You can refine each setting afterwards.</small>
                </div>
                <div className="motion-field-grid">
                  <div className="motion-field">
                    <label>Duration (ms)</label>
                    <input
                      type="number"
                      min={1000}
                      max={60000}
                      step={500}
                      value={activeScene.durationMs}
                      onChange={e => updateActiveScene(s => ({ ...s, durationMs: Math.max(1000, Number(e.target.value)) }))}
                    />
                  </div>
                  <div className="motion-field">
                    <label>Transition</label>
                    <select
                      value={activeScene.transition}
                      onChange={e => updateActiveScene(s => ({ ...s, transition: e.target.value as MotionTransitionType }))}
                    >
                      <option value="none">Cut (None)</option>
                      <option value="fade">Crossfade</option>
                      <option value="wipe-left">Wipe Left</option>
                      <option value="slide-up">Slide Up</option>
                      <option value="zoom-cut">Zoom Cut</option>
                      <option value="page-turn">Paper Peel</option>
                    </select>
                  </div>
                  <div className="motion-field">
                    <label>Background Style</label>
                    <select
                      value={activeScene.background.kind}
                      onChange={e =>
                        updateActiveScene(s => ({
                          ...s,
                          background: { ...s.background, kind: e.target.value as MotionScene['background']['kind'] },
                        }))
                      }
                    >
                      <option value="dark-atlas">Dark Atlas</option>
                      <option value="paper">Textured Paper</option>
                      <option value="editorial-red">Editorial Red</option>
                      <option value="mesh-gradient">Mesh Gradient</option>
                      <option value="studio-backdrop">Studio Backdrop</option>
                      <option value="blueprint-grid">Blueprint Grid</option>
                      <option value="newsroom">Broadcast Newsroom</option>
                      <option value="chalkboard">Chalkboard</option>
                      <option value="gradient">Radial Gradient</option>
                      <option value="solid">Solid Color</option>
                    </select>
                  </div>
                  <div className="motion-field">
                    <label>Primary Color</label>
                    <input
                      type="color"
                      value={activeScene.background.color.startsWith('#') ? activeScene.background.color : '#0f172a'}
                      onChange={e => updateActiveScene(s => ({ ...s, background: { ...s.background, color: e.target.value } }))}
                    />
                  </div>
                  <div className="motion-field">
                    <label>Secondary Color</label>
                    <input
                      type="color"
                      value={activeScene.background.secondaryColor?.startsWith('#') ? activeScene.background.secondaryColor : '#1e293b'}
                      onChange={e => updateActiveScene(s => ({ ...s, background: { ...s.background, secondaryColor: e.target.value } }))}
                    />
                  </div>
                </div>

                <div className="motion-section-title"><span>Color Grade &amp; Post-Effects</span></div>
                <div className="motion-field-grid">
                  <div className="motion-field">
                    <label>Color Grade</label>
                    <select
                      value={activeScene.effects?.colorGrade ?? 'none'}
                      onChange={e =>
                        updateActiveScene(s => ({
                          ...s,
                          effects: { ...(s.effects ?? {}), colorGrade: e.target.value as MotionColorGrade },
                        }))
                      }
                    >
                      <option value="none">Natural (None)</option>
                      <option value="cinematic">Cinematic Teal/Amber</option>
                      <option value="archival">Archival Warm</option>
                      <option value="noir">High-Contrast Noir</option>
                      <option value="vibrant">Social Vibrant</option>
                      <option value="editorial">Cool Editorial</option>
                    </select>
                  </div>
                  <div className="motion-field">
                    <label>Vignette ({Math.round((activeScene.effects?.vignette ?? 0) * 100)}%)</label>
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.05}
                      value={activeScene.effects?.vignette ?? 0}
                      onChange={e =>
                        updateActiveScene(s => ({
                          ...s,
                          effects: { ...(s.effects ?? {}), vignette: Number(e.target.value) },
                        }))
                      }
                    />
                  </div>
                  <div className="motion-field">
                    <label>Cinema Letterbox</label>
                    <button
                      type="button"
                      className={`motion-btn ${activeScene.effects?.letterbox ? 'primary' : ''}`}
                      onClick={() =>
                        updateActiveScene(s => ({
                          ...s,
                          effects: { ...(s.effects ?? {}), letterbox: !s.effects?.letterbox },
                        }))
                      }
                    >
                      {activeScene.effects?.letterbox ? '2.39:1 Bars ON' : 'Bars OFF'}
                    </button>
                  </div>
                </div>

                {project.aspectRatio === 'custom' && (
                  <div className="motion-field-grid">
                    <div className="motion-field">
                      <label>Canvas Width</label>
                      <input type="number" min={320} max={3840} step={2} value={project.width} onChange={e => commitChange(p => ({ ...p, width: Math.max(320, Math.round(Number(e.target.value) / 2) * 2) }))} />
                    </div>
                    <div className="motion-field">
                      <label>Canvas Height</label>
                      <input type="number" min={320} max={3840} step={2} value={project.height} onChange={e => commitChange(p => ({ ...p, height: Math.max(320, Math.round(Number(e.target.value) / 2) * 2) }))} />
                    </div>
                  </div>
                )}

                <div className="motion-section-title"><span>Camera Motion Presets</span></div>
                <div className="motion-preset-grid">
                  {(['camera-pan', 'camera-orbit', 'camera-push-in', 'camera-pull-out'] as const).map(preset => (
                    <button
                      key={preset}
                      type="button"
                      className="motion-preset-btn"
                      onClick={() => updateActiveScene(s => applyCameraPresetToScene(s, preset))}
                    >
                      {preset.replace('camera-', 'Cam ')}
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>
        </aside>
      </div>

      {/* Bottom Interactive Multi-Track Timeline */}
      <section className={`motion-timeline ${mobilePanel === 'timeline' ? 'mobile-visible' : ''}`} aria-label="Motion Studio timeline">
        <div className="motion-timeline-header">
          <span>Timeline · Click or scrub ruler to inspect any frame deterministically (`renderAt`)</span>
          <span style={{ fontVariantNumeric: 'tabular-nums' }}>
            {project.scenes.length} scenes · {activeScene.layers.length} layers · {project.audioTracks.length} audio · {(totalDurationMs / 1000).toFixed(1)}s
          </span>
        </div>

        <div className="motion-timeline-body">
          {/* Ruler Row */}
          <div className="motion-timeline-row">
            <div className="motion-timeline-label">Time Ruler</div>
            <div className="motion-timeline-lane motion-ruler-lane" onClick={handleTimelineScrub}>
              <div
                className="motion-playhead"
                style={{ left: `${totalDurationMs > 0 ? (currentTimeMs / totalDurationMs) * 100 : 0}%` }}
              />
              {Array.from({ length: Math.min(20, Math.max(4, Math.ceil(totalDurationMs / 1000))) + 1 }).map((_, idx, arr) => {
                const pct = (idx / Math.max(1, arr.length - 1)) * 100;
                const sec = ((pct / 100) * totalDurationMs) / 1000;
                return (
                  <span
                    key={idx}
                    style={{
                      position: 'absolute',
                      left: `${pct}%`,
                      top: 4,
                      transform: 'translateX(-50%)',
                      fontSize: 10,
                      color: '#94a3b8',
                      fontFamily: 'IBM Plex Mono, monospace',
                      pointerEvents: 'none',
                    }}
                  >
                    {sec.toFixed(1)}s
                  </span>
                );
              })}
            </div>
          </div>

          {/* Scenes Track */}
          <div className="motion-timeline-row">
            <div className="motion-timeline-label">Scenes</div>
            <div className="motion-timeline-lane" onClick={handleTimelineScrub}>
              <div className="motion-playhead" style={{ left: `${totalDurationMs > 0 ? (currentTimeMs / totalDurationMs) * 100 : 0}%` }} />
              {sceneRanges.map((range, idx) => (
                <div
                  key={range.sceneId}
                  className={`motion-scene-block ${range.sceneId === activeScene.id ? 'active' : ''}`}
                  style={{
                    left: `${(range.startMs / Math.max(1, totalDurationMs)) * 100}%`,
                    width: `${(range.durationMs / Math.max(1, totalDurationMs)) * 100}%`,
                  }}
                >
                  {project.scenes[idx].name}
                </div>
              ))}
            </div>
          </div>

          {/* Camera Keyframes Track */}
          <div className="motion-timeline-row">
            <div className="motion-timeline-label">Camera ({activeScene.camera.tracks.length})</div>
            <div className="motion-timeline-lane" onClick={handleTimelineScrub}>
              <div className="motion-playhead" style={{ left: `${totalDurationMs > 0 ? (currentTimeMs / totalDurationMs) * 100 : 0}%` }} />
              {activeScene.camera.tracks.flatMap(t =>
                t.keyframes.map(kf => (
                  <div
                    key={kf.id}
                    className="motion-keyframe-diamond"
                    title={`Camera ${t.property} @ ${(kf.timeMs / 1000).toFixed(2)}s`}
                    style={{
                      left: `${((activeSceneRange.startMs + kf.timeMs) / Math.max(1, totalDurationMs)) * 100}%`,
                      background: '#38bdf8',
                    }}
                    onClick={e => {
                      e.stopPropagation();
                      setCurrentTimeMs(activeSceneRange.startMs + kf.timeMs);
                    }}
                  />
                )),
              )}
            </div>
          </div>

          {/* Audio Tracks */}
          {project.audioTracks.map(track => (
            <div key={track.id} className="motion-timeline-row">
              <div
                className="motion-timeline-label"
                style={{ cursor: 'pointer', color: track.muted ? '#64748b' : '#34d399' }}
                onClick={() => {
                  setDockTab('audio');
                  setMobilePanel('audio');
                }}
              >
                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>♪ {track.name}</span>
              </div>
              <div className="motion-timeline-lane" onClick={handleTimelineScrub}>
                <div className="motion-playhead" style={{ left: `${totalDurationMs > 0 ? (currentTimeMs / totalDurationMs) * 100 : 0}%` }} />
                <div
                  className={`motion-audio-bar ${track.muted ? 'muted' : ''}`}
                  style={{
                    left: `${(track.startMs / Math.max(1, totalDurationMs)) * 100}%`,
                    width: `${(Math.min(track.durationMs, totalDurationMs - track.startMs) / Math.max(1, totalDurationMs)) * 100}%`,
                  }}
                >
                  {track.role ?? 'music'} · {Math.round(track.volume * 100)}%
                </div>
              </div>
            </div>
          ))}

          {/* Active Scene Layer Tracks */}
          {activeScene.layers.map(layer => (
            <div key={layer.id} className="motion-timeline-row">
              <div
                className="motion-timeline-label"
                style={{ cursor: 'pointer', color: selectedLayerId === layer.id ? '#38bdf8' : '#cbd5e1' }}
                onClick={() => setSelectedLayerId(layer.id)}
              >
                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{layer.name}</span>
              </div>
              <div className="motion-timeline-lane" onClick={handleTimelineScrub}>
                <div className="motion-playhead" style={{ left: `${totalDurationMs > 0 ? (currentTimeMs / totalDurationMs) * 100 : 0}%` }} />
                <div
                  className={`motion-layer-bar ${selectedLayerId === layer.id ? 'selected' : ''}`}
                  style={{
                    left: `${((activeSceneRange.startMs + layer.startMs) / Math.max(1, totalDurationMs)) * 100}%`,
                    width: `${(Math.max(100, layer.endMs - layer.startMs) / Math.max(1, totalDurationMs)) * 100}%`,
                  }}
                  onClick={e => {
                    e.stopPropagation();
                    setSelectedLayerId(layer.id);
                  }}
                />
                {layer.tracks.flatMap(track =>
                  track.keyframes.map(kf => (
                    <div
                      key={kf.id}
                      className="motion-keyframe-diamond"
                      title={`${layer.name} · ${track.property} = ${String(kf.value)} @ ${(kf.timeMs / 1000).toFixed(2)}s`}
                      style={{
                        left: `${((activeSceneRange.startMs + kf.timeMs) / Math.max(1, totalDurationMs)) * 100}%`,
                      }}
                      onClick={e => {
                        e.stopPropagation();
                        setSelectedLayerId(layer.id);
                        setCurrentTimeMs(activeSceneRange.startMs + kf.timeMs);
                      }}
                    />
                  )),
                )}
              </div>
            </div>
          ))}
        </div>
      </section>

      <MotionAiReviseDrawer
        open={reviseDrawerOpen}
        onClose={() => setReviseDrawerOpen(false)}
        project={project}
        activeScene={activeScene}
        selectedLayer={selectedLayer}
        session={session}
        onRequireSignIn={onRequireSignIn}
        onCommitRevision={nextProject => {
          commitChange(() => ({ ...nextProject, id: project.id, updatedAt: new Date().toISOString() }));
        }}
      />

      <MotionProductionRunPanel
        open={productionPanelOpen && !isLastBroadcast}
        onClose={() => setProductionPanelOpen(false)}
        project={project}
        session={session}
        onRequireSignIn={onRequireSignIn}
      />

      <MotionAiModal
        open={aiModalOpen}
        onClose={() => setAiModalOpen(false)}
        session={session}
        onRequireSignIn={onRequireSignIn}
        onApplyProject={handleApplyMotionProject}
        initialBrief={aiInitialBrief}
      />

      <MotionTemplateLibraryModal
        open={templateLibraryOpen}
        onClose={() => setTemplateLibraryOpen(false)}
        currentProjectId={project.id}
        onLoadProject={handleApplyMotionProject}
        onRestyleWithAi={brief => {
          setAiInitialBrief(brief);
          setAiModalOpen(true);
        }}
      />

      <MotionVoiceoverStudioModal
        open={voiceoverModalOpen}
        onClose={() => setVoiceoverModalOpen(false)}
        project={project}
        session={session}
        onRequireSignIn={onRequireSignIn}
        onApplyProject={nextProject => {
          commitChange(() => ({ ...nextProject, id: project.id, updatedAt: new Date().toISOString() }));
          setMediaRevision(r => r + 1);
        }}
      />

      {assetReviewOpen && (
        <Suspense fallback={null}>
          <MotionAssetReviewCenterModal
            open={assetReviewOpen}
            onClose={() => setAssetReviewOpen(false)}
            onLoadDemoProject={handleApplyMotionProject}
          />
        </Suspense>
      )}
    </div>
  );
}
