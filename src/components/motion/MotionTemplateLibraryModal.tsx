import { BookOpen, Film, Play, RotateCcw, Search, ShieldAlert, Sparkles, Trash2, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { MotionIllustrationPreset, MotionProject } from '../../lib/motion/motionTypes';
import { renderMotionFrameToCanvas } from '../../lib/motion/motionCanvasEngine';
import { drawIllustrationPreset, ILLUSTRATION_CATALOG } from '../../lib/motion/motionCutoutLibrary';
import { getProjectDurationMs } from '../../lib/motion/motionTimeline';
import type { MotionAiBrief } from '../../lib/motion/motionAiTypes';
import {
  buildCuratedStoryBrief,
  buildCuratedStoryProject,
  getCuratedStoryDurationSec,
  MOTION_CURATED_STORIES,
  type CuratedStoryCategory,
} from '../../lib/motion/motionStoryCatalog';
import { getMotionStyleById, MOTION_STYLE_LIBRARY } from '../../lib/motion/motionStyles';
import {
  createBlankMotionProject,
  createBalanced2DAssetShowcaseTemplate,
  createGeographicExplainerTemplate,
  createPaperCutoutDocumentaryTemplate,
} from '../../lib/motion/motionTemplates';
import { createPressSendExplainerTemplate } from '../../lib/motion/motionStoryTemplates';
import {
  createKidneyGlomerulusRealismProject,
  createPremiumHeadphoneRealismProject,
} from '../../lib/motion/motionRealismDemoStories';
import { hasFlagshipShowcaseDirector } from '../../lib/motion/flagshipShowcaseDirector';
import { STORY_06_FLAGSHIP_DIRECTOR } from '../../lib/motion/story06QuizareDirector';
import { STORY_11_FLAGSHIP_DIRECTOR } from '../../lib/motion/story11TrafficDirector';
import { STORY_12_FLAGSHIP_DIRECTOR } from '../../lib/motion/story12PowerGridDirector';
import { STORY_17_FLAGSHIP_DIRECTOR } from '../../lib/motion/story17PhishingDirector';
import { STORY_18_FLAGSHIP_DIRECTOR } from '../../lib/motion/story18BarcodeDirector';
import { STORY_21_FLAGSHIP_DIRECTOR } from '../../lib/motion/story21AccidentalDiscoveryDirector';
import { STORY_BLACK_BOX_FLAGSHIP_DIRECTOR } from '../../lib/motion/storyBlackBoxDirector';
import { LAST_SPARK_FLAGSHIP_DIRECTOR } from '../../lib/motion/lastSparkDirector';
import { MUSEUM_WOKE_UP_FLAGSHIP_DIRECTOR } from '../../lib/motion/museumWokeUpDirector';
import { SEA_THAT_VANISHED_FLAGSHIP_DIRECTOR } from '../../lib/motion/seaThatVanishedDirector';
import { DINOSAURS_LOST_EARTH_FLAGSHIP_DIRECTOR } from '../../lib/motion/dinosaursLostEarthDirector';
import { PLANET_THAT_FROZE_FLAGSHIP_DIRECTOR } from '../../lib/motion/planetThatFrozeDirector';
import { SAHARA_WAS_GREEN_FLAGSHIP_DIRECTOR } from '../../lib/motion/saharaWasGreenDirector';
import { GREAT_ZIMBABWE_FLAGSHIP_DIRECTOR } from '../../lib/motion/greatZimbabweDirector';
import { HUMAN_BRAIN_FLAGSHIP_DIRECTOR } from '../../lib/motion/humanBrainDirector';
import { TITANIC_SANK_FLAGSHIP_DIRECTOR } from '../../lib/motion/titanicSankDirector';
import { GOLDEN_MALI_FLAGSHIP_DIRECTOR } from '../../lib/motion/goldenMaliDirector';
import { POMPEII_FLAGSHIP_DIRECTOR } from '../../lib/motion/pompeiiDirector';
import { BLACK_HOLES_FLAGSHIP_DIRECTOR } from '../../lib/motion/blackHolesDirector';
import { ALEXANDRIA_FLAGSHIP_DIRECTOR } from '../../lib/motion/alexandriaDirector';
import {
  createMotionLocalReviewPreviewSession,
  isMotionLocalReviewPreviewAvailable,
  type MotionLocalReviewPreviewSession,
} from '../../lib/motion/motionReviewPreview';

const DELETED_LIBRARY_ITEMS_STORAGE_KEY = 'motion-studio-deleted-library-items-v1';

function loadDeletedLibraryItemIds(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(DELETED_LIBRARY_ITEMS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === 'string') : [];
  } catch {
    return [];
  }
}

function saveDeletedLibraryItemIds(ids: string[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(DELETED_LIBRARY_ITEMS_STORAGE_KEY, JSON.stringify(ids));
  } catch {
    // Ignore storage quota errors in restricted sandboxes
  }
}

function formatDurationSeconds(durationMs: number): string {
  const seconds = durationMs / 1000;
  return Number.isInteger(seconds) ? `${seconds}s` : `${seconds.toFixed(1)}s`;
}

function ShowcaseFramePreview({
  project,
  previewTimeMs,
  width = 480,
  height = 270,
  label,
  className = '',
}: {
  project: MotionProject;
  previewTimeMs: number;
  width?: number;
  height?: number;
  label: string;
  className?: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const target = canvasRef.current;
    const targetCtx = target?.getContext('2d');
    if (!target || !targetCtx) return;

    const offscreen = document.createElement('canvas');
    offscreen.width = project.width;
    offscreen.height = project.height;
    const offscreenCtx = offscreen.getContext('2d');
    if (!offscreenCtx) return;

    try {
      renderMotionFrameToCanvas(offscreenCtx, project, previewTimeMs, {
        showSelectionOverlay: false,
      });
      targetCtx.clearRect(0, 0, target.width, target.height);
      targetCtx.imageSmoothingEnabled = true;
      targetCtx.imageSmoothingQuality = 'high';
      targetCtx.drawImage(offscreen, 0, 0, target.width, target.height);
    } catch {
      targetCtx.fillStyle = '#0f172a';
      targetCtx.fillRect(0, 0, target.width, target.height);
    }
  }, [project, previewTimeMs]);

  return (
    <canvas
      ref={canvasRef}
      width={width}
      height={height}
      role="img"
      aria-label={label}
      className={`ms-showcase-canvas ${className}`.trim()}
    />
  );
}

const ASSET_PREVIEW_IDS: MotionIllustrationPreset[] = [
  'person-doctor', 'person-farmer', 'person-student', 'person-nurse',
  'person-child', 'animal-elephant', 'animal-bird', 'animal-dog',
  'nature-tree', 'nature-mountain', 'vehicle-car',
  'vehicle-train', 'architecture-house', 'food-apple',
  'everyday-book', 'business-storefront',
  'science-dna', 'technology-server', 'editorial-megaphone', 'business-shopping-bag',
];

function MotionAssetPreviewStrip() {
  const canvasRefs = useRef<Array<HTMLCanvasElement | null>>([]);

  useEffect(() => {
    ASSET_PREVIEW_IDS.forEach((id, index) => {
      const canvas = canvasRefs.current[index];
      const context = canvas?.getContext('2d');
      const preset = ILLUSTRATION_CATALOG.find(item => item.id === id);
      if (!canvas || !context || !preset) return;
      context.clearRect(0, 0, canvas.width, canvas.height);
      drawIllustrationPreset(context, id, canvas.width, canvas.height, {
        accentColor: preset.defaultColor,
        secondaryColor: preset.defaultSecondary,
        cutoutBorder: true,
      });
    });
  }, []);

  return (
    <div className="ms-asset-preview-grid" aria-label="Balanced 2D asset previews">
      {ASSET_PREVIEW_IDS.map((id, index) => {
        const preset = ILLUSTRATION_CATALOG.find(item => item.id === id);
        return (
          <div className="ms-asset-preview-item" key={id}>
            <canvas
              ref={element => { canvasRefs.current[index] = element; }}
              width={240}
              height={176}
              role="img"
              aria-label={preset?.name ?? id}
            />
            <span title={preset?.name ?? id}>{preset?.name ?? id}</span>
          </div>
        );
      })}
    </div>
  );
}

function MotionAssetAtlas() {
  const [expanded, setExpanded] = useState(false);
  const canvasRefs = useRef<Array<HTMLCanvasElement | null>>([]);

  useEffect(() => {
    if (!expanded) return;
    ILLUSTRATION_CATALOG.forEach((preset, index) => {
      const portraitCanvas = canvasRefs.current[index * 2];
      const landscapeCanvas = canvasRefs.current[index * 2 + 1];
      for (const canvas of [portraitCanvas, landscapeCanvas]) {
        const context = canvas?.getContext('2d');
        if (!canvas || !context) continue;
        context.clearRect(0, 0, canvas.width, canvas.height);
        drawIllustrationPreset(context, preset.id, canvas.width, canvas.height, {
          accentColor: preset.defaultColor,
          secondaryColor: preset.defaultSecondary,
          cutoutBorder: true,
        });
      }
    });
  }, [expanded]);

  return (
    <div className="ms-asset-atlas">
      <button
        type="button"
        className="ms-btn ms-btn-ghost"
        aria-expanded={expanded}
        onClick={() => setExpanded(value => !value)}
      >
        {expanded ? 'Hide 52-asset atlas' : 'Inspect all 52 2D assets'}
      </button>
      {expanded && (
        <div className="ms-asset-atlas-content">
          <p className="ms-ai-muted">Featured 20-asset retina strip and complete 52-illustration atlas rendered live by the Canvas compositor.</p>
          <MotionAssetPreviewStrip />
          <div className="ms-asset-atlas-grid" aria-label="All 52 procedural illustrations in portrait and landscape">
            {ILLUSTRATION_CATALOG.map((preset, index) => (
              <article
                className="ms-asset-atlas-card"
                key={preset.id}
                aria-label={`${preset.name}, ${preset.category}, portrait and landscape previews`}
              >
                <div className="ms-asset-atlas-frames">
                  <canvas
                    ref={element => { canvasRefs.current[index * 2] = element; }}
                    width={96}
                    height={144}
                    role="img"
                    aria-label={`${preset.name} portrait preview`}
                  />
                  <canvas
                    ref={element => { canvasRefs.current[index * 2 + 1] = element; }}
                    width={144}
                    height={96}
                    role="img"
                    aria-label={`${preset.name} landscape preview`}
                  />
                </div>
                <span title={preset.name}>{preset.name}</span>
                <small>{preset.category}</small>
              </article>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

interface MotionTemplateLibraryModalProps {
  open: boolean;
  onClose: () => void;
  currentProjectId: string;
  onLoadProject: (project: MotionProject, reviewSession?: MotionLocalReviewPreviewSession | null) => void;
  onRestyleWithAi: (brief: MotionAiBrief) => void;
}

type CategoryFilter = 'showcase' | 'all' | 'starter' | CuratedStoryCategory;

interface ShowcaseEntry {
  id: string;
  featured?: boolean;
  eyebrow: string;
  title: string;
  summary: string;
  visualStyle: string;
  formatLabel: string;
  capabilities: string[];
  previewTimeMs: number;
  thumbnailUrl?: string;
  supportsPortraitVariant?: boolean;
  qaGated?: {
    label: string;
    note: string;
    allowPendingGltfIds: string[];
    allowPendingHdriSlugs: string[];
  };
  build: (projectId: string, aspectRatio?: '16:9' | '9:16') => MotionProject;
}

interface SecondaryStarterItem {
  id: string;
  title: string;
  subtitle: string;
  formatLabel: string;
  visualStyle: string;
  capabilities: string[];
  previewTimeMs: number;
  build: (projectId: string) => MotionProject;
}

const SHOWCASE_ENTRIES: ShowcaseEntry[] = [
  {
    id: 'showcase-aurelia-one',
    featured: true,
    eyebrow: 'FEATURED 3D COMMERCIAL · PRODUCTION READY',
    title: 'Aurelia One — Studio Headphones',
    summary:
      'Complete five-scene studio product commercial featuring the over-ear headphone mesh, four calibrated PBR materials (anodized aluminum, pebbled leather, acoustic mesh, matte polymer), studio_small_09 HDRI lighting, exact 360° turntable, macro detail pass, and final packshot.',
    visualStyle: 'Realistic 3D Studio PBR',
    formatLabel: '16:9 / 9:16',
    capabilities: [
      'Over-ear 3D mesh',
      'studio_small_09 HDRI',
      '4 PBR materials',
      '360° turntable',
      'Macro close-up',
      'Packshot & audio cues',
    ],
    previewTimeMs: 7400,
    supportsPortraitVariant: true,
    build: (id, aspectRatio = '16:9') => createPremiumHeadphoneRealismProject({ projectId: id, aspectRatio }),
  },
  {
    id: ALEXANDRIA_FLAGSHIP_DIRECTOR.meta.showcaseId,
    featured: true,
    eyebrow: ALEXANDRIA_FLAGSHIP_DIRECTOR.meta.eyebrow,
    title: ALEXANDRIA_FLAGSHIP_DIRECTOR.meta.title,
    summary: ALEXANDRIA_FLAGSHIP_DIRECTOR.meta.summary,
    visualStyle: ALEXANDRIA_FLAGSHIP_DIRECTOR.meta.visualStyle,
    formatLabel: ALEXANDRIA_FLAGSHIP_DIRECTOR.meta.formatLabel,
    capabilities: ALEXANDRIA_FLAGSHIP_DIRECTOR.meta.capabilities,
    previewTimeMs: ALEXANDRIA_FLAGSHIP_DIRECTOR.meta.previewTimeMs,
    supportsPortraitVariant: false,
    build: (id) => ALEXANDRIA_FLAGSHIP_DIRECTOR.buildProject({ projectId: id, aspectRatio: '16:9' }),
  },
  {
    id: BLACK_HOLES_FLAGSHIP_DIRECTOR.meta.showcaseId,
    featured: true,
    eyebrow: BLACK_HOLES_FLAGSHIP_DIRECTOR.meta.eyebrow,
    title: BLACK_HOLES_FLAGSHIP_DIRECTOR.meta.title,
    summary: BLACK_HOLES_FLAGSHIP_DIRECTOR.meta.summary,
    visualStyle: BLACK_HOLES_FLAGSHIP_DIRECTOR.meta.visualStyle,
    formatLabel: BLACK_HOLES_FLAGSHIP_DIRECTOR.meta.formatLabel,
    capabilities: BLACK_HOLES_FLAGSHIP_DIRECTOR.meta.capabilities,
    previewTimeMs: BLACK_HOLES_FLAGSHIP_DIRECTOR.meta.previewTimeMs,
    supportsPortraitVariant: false,
    build: (id) => BLACK_HOLES_FLAGSHIP_DIRECTOR.buildProject({ projectId: id, aspectRatio: '16:9' }),
  },
  {
    id: POMPEII_FLAGSHIP_DIRECTOR.meta.showcaseId,
    featured: true,
    eyebrow: POMPEII_FLAGSHIP_DIRECTOR.meta.eyebrow,
    title: POMPEII_FLAGSHIP_DIRECTOR.meta.title,
    summary: POMPEII_FLAGSHIP_DIRECTOR.meta.summary,
    visualStyle: POMPEII_FLAGSHIP_DIRECTOR.meta.visualStyle,
    formatLabel: POMPEII_FLAGSHIP_DIRECTOR.meta.formatLabel,
    capabilities: POMPEII_FLAGSHIP_DIRECTOR.meta.capabilities,
    previewTimeMs: POMPEII_FLAGSHIP_DIRECTOR.meta.previewTimeMs,
    supportsPortraitVariant: false,
    build: (id) => POMPEII_FLAGSHIP_DIRECTOR.buildProject({ projectId: id, aspectRatio: '16:9' }),
  },
  {
    id: GOLDEN_MALI_FLAGSHIP_DIRECTOR.meta.showcaseId,
    featured: true,
    eyebrow: GOLDEN_MALI_FLAGSHIP_DIRECTOR.meta.eyebrow,
    title: GOLDEN_MALI_FLAGSHIP_DIRECTOR.meta.title,
    summary: GOLDEN_MALI_FLAGSHIP_DIRECTOR.meta.summary,
    visualStyle: GOLDEN_MALI_FLAGSHIP_DIRECTOR.meta.visualStyle,
    formatLabel: GOLDEN_MALI_FLAGSHIP_DIRECTOR.meta.formatLabel,
    capabilities: GOLDEN_MALI_FLAGSHIP_DIRECTOR.meta.capabilities,
    previewTimeMs: GOLDEN_MALI_FLAGSHIP_DIRECTOR.meta.previewTimeMs,
    supportsPortraitVariant: false,
    build: (id) => GOLDEN_MALI_FLAGSHIP_DIRECTOR.buildProject({ projectId: id, aspectRatio: '16:9' }),
  },
  {
    id: TITANIC_SANK_FLAGSHIP_DIRECTOR.meta.showcaseId,
    featured: true,
    eyebrow: TITANIC_SANK_FLAGSHIP_DIRECTOR.meta.eyebrow,
    title: TITANIC_SANK_FLAGSHIP_DIRECTOR.meta.title,
    summary: TITANIC_SANK_FLAGSHIP_DIRECTOR.meta.summary,
    visualStyle: TITANIC_SANK_FLAGSHIP_DIRECTOR.meta.visualStyle,
    formatLabel: TITANIC_SANK_FLAGSHIP_DIRECTOR.meta.formatLabel,
    capabilities: TITANIC_SANK_FLAGSHIP_DIRECTOR.meta.capabilities,
    previewTimeMs: TITANIC_SANK_FLAGSHIP_DIRECTOR.meta.previewTimeMs,
    supportsPortraitVariant: false,
    build: (id) => TITANIC_SANK_FLAGSHIP_DIRECTOR.buildProject({ projectId: id, aspectRatio: '16:9' }),
  },
  {
    id: HUMAN_BRAIN_FLAGSHIP_DIRECTOR.meta.showcaseId,
    featured: true,
    eyebrow: HUMAN_BRAIN_FLAGSHIP_DIRECTOR.meta.eyebrow,
    title: HUMAN_BRAIN_FLAGSHIP_DIRECTOR.meta.title,
    summary: HUMAN_BRAIN_FLAGSHIP_DIRECTOR.meta.summary,
    visualStyle: HUMAN_BRAIN_FLAGSHIP_DIRECTOR.meta.visualStyle,
    formatLabel: HUMAN_BRAIN_FLAGSHIP_DIRECTOR.meta.formatLabel,
    capabilities: HUMAN_BRAIN_FLAGSHIP_DIRECTOR.meta.capabilities,
    previewTimeMs: HUMAN_BRAIN_FLAGSHIP_DIRECTOR.meta.previewTimeMs,
    supportsPortraitVariant: false,
    build: (id) => HUMAN_BRAIN_FLAGSHIP_DIRECTOR.buildProject({ projectId: id, aspectRatio: '16:9' }),
  },
  {
    id: GREAT_ZIMBABWE_FLAGSHIP_DIRECTOR.meta.showcaseId,
    featured: true,
    eyebrow: GREAT_ZIMBABWE_FLAGSHIP_DIRECTOR.meta.eyebrow,
    title: GREAT_ZIMBABWE_FLAGSHIP_DIRECTOR.meta.title,
    summary: GREAT_ZIMBABWE_FLAGSHIP_DIRECTOR.meta.summary,
    visualStyle: GREAT_ZIMBABWE_FLAGSHIP_DIRECTOR.meta.visualStyle,
    formatLabel: GREAT_ZIMBABWE_FLAGSHIP_DIRECTOR.meta.formatLabel,
    capabilities: GREAT_ZIMBABWE_FLAGSHIP_DIRECTOR.meta.capabilities,
    previewTimeMs: GREAT_ZIMBABWE_FLAGSHIP_DIRECTOR.meta.previewTimeMs,
    supportsPortraitVariant: false,
    build: (id) => GREAT_ZIMBABWE_FLAGSHIP_DIRECTOR.buildProject({ projectId: id, aspectRatio: '16:9' }),
  },
  {
    id: SAHARA_WAS_GREEN_FLAGSHIP_DIRECTOR.meta.showcaseId,
    featured: true,
    eyebrow: SAHARA_WAS_GREEN_FLAGSHIP_DIRECTOR.meta.eyebrow,
    title: SAHARA_WAS_GREEN_FLAGSHIP_DIRECTOR.meta.title,
    summary: SAHARA_WAS_GREEN_FLAGSHIP_DIRECTOR.meta.summary,
    visualStyle: SAHARA_WAS_GREEN_FLAGSHIP_DIRECTOR.meta.visualStyle,
    formatLabel: SAHARA_WAS_GREEN_FLAGSHIP_DIRECTOR.meta.formatLabel,
    capabilities: SAHARA_WAS_GREEN_FLAGSHIP_DIRECTOR.meta.capabilities,
    previewTimeMs: SAHARA_WAS_GREEN_FLAGSHIP_DIRECTOR.meta.previewTimeMs,
    supportsPortraitVariant: false,
    build: (id) => SAHARA_WAS_GREEN_FLAGSHIP_DIRECTOR.buildProject({ projectId: id, aspectRatio: '16:9' }),
  },
  {
    id: PLANET_THAT_FROZE_FLAGSHIP_DIRECTOR.meta.showcaseId,
    featured: true,
    eyebrow: PLANET_THAT_FROZE_FLAGSHIP_DIRECTOR.meta.eyebrow,
    title: PLANET_THAT_FROZE_FLAGSHIP_DIRECTOR.meta.title,
    summary: PLANET_THAT_FROZE_FLAGSHIP_DIRECTOR.meta.summary,
    visualStyle: PLANET_THAT_FROZE_FLAGSHIP_DIRECTOR.meta.visualStyle,
    formatLabel: PLANET_THAT_FROZE_FLAGSHIP_DIRECTOR.meta.formatLabel,
    capabilities: PLANET_THAT_FROZE_FLAGSHIP_DIRECTOR.meta.capabilities,
    previewTimeMs: PLANET_THAT_FROZE_FLAGSHIP_DIRECTOR.meta.previewTimeMs,
    supportsPortraitVariant: false,
    build: (id) => PLANET_THAT_FROZE_FLAGSHIP_DIRECTOR.buildProject({ projectId: id, aspectRatio: '16:9' }),
  },
  {
    id: DINOSAURS_LOST_EARTH_FLAGSHIP_DIRECTOR.meta.showcaseId,
    featured: true,
    eyebrow: DINOSAURS_LOST_EARTH_FLAGSHIP_DIRECTOR.meta.eyebrow,
    title: DINOSAURS_LOST_EARTH_FLAGSHIP_DIRECTOR.meta.title,
    summary: DINOSAURS_LOST_EARTH_FLAGSHIP_DIRECTOR.meta.summary,
    visualStyle: DINOSAURS_LOST_EARTH_FLAGSHIP_DIRECTOR.meta.visualStyle,
    formatLabel: DINOSAURS_LOST_EARTH_FLAGSHIP_DIRECTOR.meta.formatLabel,
    capabilities: DINOSAURS_LOST_EARTH_FLAGSHIP_DIRECTOR.meta.capabilities,
    previewTimeMs: DINOSAURS_LOST_EARTH_FLAGSHIP_DIRECTOR.meta.previewTimeMs,
    supportsPortraitVariant: false,
    build: (id) => DINOSAURS_LOST_EARTH_FLAGSHIP_DIRECTOR.buildProject({ projectId: id, aspectRatio: '16:9' }),
  },
  {
    id: SEA_THAT_VANISHED_FLAGSHIP_DIRECTOR.meta.showcaseId,
    featured: true,
    eyebrow: SEA_THAT_VANISHED_FLAGSHIP_DIRECTOR.meta.eyebrow,
    title: SEA_THAT_VANISHED_FLAGSHIP_DIRECTOR.meta.title,
    summary: SEA_THAT_VANISHED_FLAGSHIP_DIRECTOR.meta.summary,
    visualStyle: SEA_THAT_VANISHED_FLAGSHIP_DIRECTOR.meta.visualStyle,
    formatLabel: SEA_THAT_VANISHED_FLAGSHIP_DIRECTOR.meta.formatLabel,
    capabilities: SEA_THAT_VANISHED_FLAGSHIP_DIRECTOR.meta.capabilities,
    previewTimeMs: SEA_THAT_VANISHED_FLAGSHIP_DIRECTOR.meta.previewTimeMs,
    supportsPortraitVariant: false,
    build: (id) => SEA_THAT_VANISHED_FLAGSHIP_DIRECTOR.buildProject({ projectId: id, aspectRatio: '16:9' }),
  },
  {
    id: MUSEUM_WOKE_UP_FLAGSHIP_DIRECTOR.meta.showcaseId,
    featured: true,
    eyebrow: MUSEUM_WOKE_UP_FLAGSHIP_DIRECTOR.meta.eyebrow,
    title: MUSEUM_WOKE_UP_FLAGSHIP_DIRECTOR.meta.title,
    summary: MUSEUM_WOKE_UP_FLAGSHIP_DIRECTOR.meta.summary,
    visualStyle: MUSEUM_WOKE_UP_FLAGSHIP_DIRECTOR.meta.visualStyle,
    formatLabel: MUSEUM_WOKE_UP_FLAGSHIP_DIRECTOR.meta.formatLabel,
    capabilities: MUSEUM_WOKE_UP_FLAGSHIP_DIRECTOR.meta.capabilities,
    previewTimeMs: MUSEUM_WOKE_UP_FLAGSHIP_DIRECTOR.meta.previewTimeMs,
    supportsPortraitVariant: false,
    build: (id) => MUSEUM_WOKE_UP_FLAGSHIP_DIRECTOR.buildProject({ projectId: id, aspectRatio: '16:9' }),
  },
  {
    id: LAST_SPARK_FLAGSHIP_DIRECTOR.meta.showcaseId,
    featured: true,
    eyebrow: LAST_SPARK_FLAGSHIP_DIRECTOR.meta.eyebrow,
    title: LAST_SPARK_FLAGSHIP_DIRECTOR.meta.title,
    summary: LAST_SPARK_FLAGSHIP_DIRECTOR.meta.summary,
    visualStyle: LAST_SPARK_FLAGSHIP_DIRECTOR.meta.visualStyle,
    formatLabel: LAST_SPARK_FLAGSHIP_DIRECTOR.meta.formatLabel,
    capabilities: LAST_SPARK_FLAGSHIP_DIRECTOR.meta.capabilities,
    previewTimeMs: LAST_SPARK_FLAGSHIP_DIRECTOR.meta.previewTimeMs,
    supportsPortraitVariant: false,
    build: (id) => LAST_SPARK_FLAGSHIP_DIRECTOR.buildProject({ projectId: id, aspectRatio: '16:9' }),
  },
  {
    id: 'showcase-accidental-discovery',
    eyebrow: STORY_21_FLAGSHIP_DIRECTOR.meta.eyebrow,
    title: STORY_21_FLAGSHIP_DIRECTOR.meta.title,
    summary: STORY_21_FLAGSHIP_DIRECTOR.meta.summary,
    visualStyle: STORY_21_FLAGSHIP_DIRECTOR.meta.visualStyle,
    formatLabel: STORY_21_FLAGSHIP_DIRECTOR.meta.formatLabel,
    capabilities: STORY_21_FLAGSHIP_DIRECTOR.meta.capabilities,
    previewTimeMs: STORY_21_FLAGSHIP_DIRECTOR.meta.previewTimeMs,
    thumbnailUrl: STORY_21_FLAGSHIP_DIRECTOR.meta.thumbnailUrl,
    supportsPortraitVariant: true,
    build: (id, aspectRatio = '16:9') =>
      STORY_21_FLAGSHIP_DIRECTOR.buildProject({ projectId: id, aspectRatio }),
  },
  {
    id: STORY_17_FLAGSHIP_DIRECTOR.meta.showcaseId,
    eyebrow: STORY_17_FLAGSHIP_DIRECTOR.meta.eyebrow,
    title: STORY_17_FLAGSHIP_DIRECTOR.meta.title,
    summary: STORY_17_FLAGSHIP_DIRECTOR.meta.summary,
    visualStyle: STORY_17_FLAGSHIP_DIRECTOR.meta.visualStyle,
    formatLabel: STORY_17_FLAGSHIP_DIRECTOR.meta.formatLabel,
    capabilities: STORY_17_FLAGSHIP_DIRECTOR.meta.capabilities,
    previewTimeMs: STORY_17_FLAGSHIP_DIRECTOR.meta.previewTimeMs,
    thumbnailUrl: STORY_17_FLAGSHIP_DIRECTOR.meta.thumbnailUrl,
    supportsPortraitVariant: true,
    build: (id, aspectRatio = '16:9') =>
      STORY_17_FLAGSHIP_DIRECTOR.buildProject({ projectId: id, aspectRatio }),
  },
  {
    id: STORY_18_FLAGSHIP_DIRECTOR.meta.showcaseId,
    eyebrow: STORY_18_FLAGSHIP_DIRECTOR.meta.eyebrow,
    title: STORY_18_FLAGSHIP_DIRECTOR.meta.title,
    summary: STORY_18_FLAGSHIP_DIRECTOR.meta.summary,
    visualStyle: STORY_18_FLAGSHIP_DIRECTOR.meta.visualStyle,
    formatLabel: STORY_18_FLAGSHIP_DIRECTOR.meta.formatLabel,
    capabilities: STORY_18_FLAGSHIP_DIRECTOR.meta.capabilities,
    previewTimeMs: STORY_18_FLAGSHIP_DIRECTOR.meta.previewTimeMs,
    thumbnailUrl: STORY_18_FLAGSHIP_DIRECTOR.meta.thumbnailUrl,
    supportsPortraitVariant: true,
    build: (id, aspectRatio = '16:9') =>
      STORY_18_FLAGSHIP_DIRECTOR.buildProject({ projectId: id, aspectRatio }),
  },
  {
    id: STORY_BLACK_BOX_FLAGSHIP_DIRECTOR.meta.showcaseId,
    eyebrow: STORY_BLACK_BOX_FLAGSHIP_DIRECTOR.meta.eyebrow,
    title: STORY_BLACK_BOX_FLAGSHIP_DIRECTOR.meta.title,
    summary: STORY_BLACK_BOX_FLAGSHIP_DIRECTOR.meta.summary,
    visualStyle: STORY_BLACK_BOX_FLAGSHIP_DIRECTOR.meta.visualStyle,
    formatLabel: STORY_BLACK_BOX_FLAGSHIP_DIRECTOR.meta.formatLabel,
    capabilities: STORY_BLACK_BOX_FLAGSHIP_DIRECTOR.meta.capabilities,
    previewTimeMs: STORY_BLACK_BOX_FLAGSHIP_DIRECTOR.meta.previewTimeMs,
    thumbnailUrl: STORY_BLACK_BOX_FLAGSHIP_DIRECTOR.meta.thumbnailUrl,
    supportsPortraitVariant: true,
    build: (id, aspectRatio = '16:9') =>
      STORY_BLACK_BOX_FLAGSHIP_DIRECTOR.buildProject({ projectId: id, aspectRatio }),
  },
  {
    id: STORY_11_FLAGSHIP_DIRECTOR.meta.showcaseId,
    eyebrow: STORY_11_FLAGSHIP_DIRECTOR.meta.eyebrow,
    title: STORY_11_FLAGSHIP_DIRECTOR.meta.title,
    summary: STORY_11_FLAGSHIP_DIRECTOR.meta.summary,
    visualStyle: STORY_11_FLAGSHIP_DIRECTOR.meta.visualStyle,
    formatLabel: STORY_11_FLAGSHIP_DIRECTOR.meta.formatLabel,
    capabilities: STORY_11_FLAGSHIP_DIRECTOR.meta.capabilities,
    previewTimeMs: STORY_11_FLAGSHIP_DIRECTOR.meta.previewTimeMs,
    thumbnailUrl: STORY_11_FLAGSHIP_DIRECTOR.meta.thumbnailUrl,
    supportsPortraitVariant: true,
    build: (id, aspectRatio = '16:9') =>
      STORY_11_FLAGSHIP_DIRECTOR.buildProject({ projectId: id, aspectRatio }),
  },
  {
    id: STORY_06_FLAGSHIP_DIRECTOR.meta.showcaseId,
    eyebrow: STORY_06_FLAGSHIP_DIRECTOR.meta.eyebrow,
    title: STORY_06_FLAGSHIP_DIRECTOR.meta.title,
    summary: STORY_06_FLAGSHIP_DIRECTOR.meta.summary,
    visualStyle: STORY_06_FLAGSHIP_DIRECTOR.meta.visualStyle,
    formatLabel: STORY_06_FLAGSHIP_DIRECTOR.meta.formatLabel,
    capabilities: STORY_06_FLAGSHIP_DIRECTOR.meta.capabilities,
    previewTimeMs: STORY_06_FLAGSHIP_DIRECTOR.meta.previewTimeMs,
    thumbnailUrl: STORY_06_FLAGSHIP_DIRECTOR.meta.thumbnailUrl,
    supportsPortraitVariant: true,
    build: (id, aspectRatio = '16:9') =>
      STORY_06_FLAGSHIP_DIRECTOR.buildProject({ projectId: id, aspectRatio }),
  },
  {
    id: STORY_12_FLAGSHIP_DIRECTOR.meta.showcaseId,
    eyebrow: STORY_12_FLAGSHIP_DIRECTOR.meta.eyebrow,
    title: STORY_12_FLAGSHIP_DIRECTOR.meta.title,
    summary: STORY_12_FLAGSHIP_DIRECTOR.meta.summary,
    visualStyle: STORY_12_FLAGSHIP_DIRECTOR.meta.visualStyle,
    formatLabel: STORY_12_FLAGSHIP_DIRECTOR.meta.formatLabel,
    capabilities: STORY_12_FLAGSHIP_DIRECTOR.meta.capabilities,
    previewTimeMs: STORY_12_FLAGSHIP_DIRECTOR.meta.previewTimeMs,
    thumbnailUrl: STORY_12_FLAGSHIP_DIRECTOR.meta.thumbnailUrl,
    supportsPortraitVariant: true,
    build: (id, aspectRatio = '16:9') =>
      STORY_12_FLAGSHIP_DIRECTOR.buildProject({ projectId: id, aspectRatio }),
  },
  {
    id: 'showcase-2d-assets',
    eyebrow: 'ILLUSTRATED 2D LIBRARY · PRODUCTION READY',
    title: 'Balanced 2D Asset Showcase',
    summary:
      'Four animated chapters highlighting Motion Studio’s 52-asset 2D illustration library across people, wildlife, everyday commerce, and science with camera drift, staggered motion, transitions, and sound cues.',
    visualStyle: 'Vector Cutout 2D',
    formatLabel: '16:9 / 9:16',
    capabilities: [
      '52-asset 2D library',
      'Camera drift',
      'Staggered entrances',
      'Multi-aspect layouts',
      'Audio cues',
    ],
    previewTimeMs: 2400,
    supportsPortraitVariant: true,
    build: (id, aspectRatio = '16:9') => {
      const base = createBalanced2DAssetShowcaseTemplate(id);
      if (aspectRatio === '9:16' && base.aspectVariants?.['9:16']) {
        const variant = base.aspectVariants['9:16'];
        return {
          ...base,
          aspectRatio: '9:16',
          width: variant.width,
          height: variant.height,
          scenes: variant.scenes,
        };
      }
      return base;
    },
  },
  {
    id: 'showcase-geo-explainer',
    eyebrow: 'EDITORIAL CARTOGRAPHY · PRODUCTION READY',
    title: 'Geographic Corridor Explainer',
    summary:
      'Four-scene geopolitical and economic explainer combining 3D strait terrain relief, animated vector routes, scale comparisons, silicon wafer graphics, live stat counters, and a 3D Pacific globe.',
    visualStyle: 'Editorial Cartography & 3D',
    formatLabel: '16:9',
    capabilities: [
      '3D terrain & globe',
      'Animated map routes',
      'Scale comparisons',
      'Data charts & counters',
      'Audio cues',
    ],
    previewTimeMs: 6200,
    build: id => createGeographicExplainerTemplate(id),
  },
  {
    id: 'showcase-doc-cutout',
    eyebrow: 'ARCHIVAL DOCUMENTARY · PRODUCTION READY',
    title: 'Documentary Cutout · Flight 305',
    summary:
      'Tactile paper-cutout documentary tracing November 24, 1971 across torn chapter banners, drifting banknotes, storm-rain particles, and a pinned Polaroid evidence board with red yarn and ink stamp.',
    visualStyle: 'Archival Paper Cutout',
    formatLabel: '16:9',
    capabilities: [
      'Paper grain & torn banners',
      'Cutout silhouettes',
      'Storm rain & banknote particles',
      'Evidence board & stamp',
      'Audio cues',
    ],
    previewTimeMs: 14500,
    build: id => createPaperCutoutDocumentaryTemplate(id),
  },
  {
    id: 'showcase-kidney-glomerulus',
    eyebrow: 'SCIENTIFIC VISUALIZATION · QA-GATED',
    title: 'Kidney Glomerulus — Scientific Visualization',
    summary:
      'Six-scene scientific study pairing the NIH 3D Glomerulus FTU mesh with dedicated 2D explanatory schematics for capillary loops, filtration barrier layers, podocyte foot processes, and CC BY 4.0 credit.',
    visualStyle: 'Scientific 3D & Schematics',
    formatLabel: '16:9 / 9:16',
    capabilities: [
      'NIH 3D FTU mesh (QA-gated)',
      'Filtration barrier schematic',
      'Bowman’s space diagram',
      'CC BY 4.0 credit scene',
      'Audio cues',
    ],
    // Preview Scene 4 explanatory schematic so the gallery card renders crisply without bypassing pending 3D GLTF gating.
    previewTimeMs: 18500,
    supportsPortraitVariant: true,
    qaGated: {
      label: 'QA-Gated · Local Review Preview',
      note: '19.1 MB NIH 3D mesh remains pending (exceeds 2 MiB budget & awaits runtime metadata; owner authorization preserved). Production rendering stays fail-closed.',
      allowPendingGltfIds: ['nih3d-kidney-glomerulus-ftu'],
      allowPendingHdriSlugs: ['studio_small_08'],
    },
    build: (id, aspectRatio = '16:9') => createKidneyGlomerulusRealismProject({ projectId: id, aspectRatio }),
  },
];

const SECONDARY_STARTERS: SecondaryStarterItem[] = [
  {
    id: 'starter-press-send',
    title: 'Press Send Pilot (Dedicated Layout)',
    subtitle: 'Hand-tuned vertical explainer tracing a phone message across encrypted relays and network hops.',
    formatLabel: '9:16',
    visualStyle: 'Technical Explainer',
    capabilities: ['Dedicated vertical choreography', 'Multi-hop network diagrams', 'Typed kinetic copy'],
    previewTimeMs: 3200,
    build: id => createPressSendExplainerTemplate(id),
  },
  {
    id: 'starter-blank',
    title: 'Blank Motion Canvas',
    subtitle: 'Clean Motion Studio workspace with starter typography ready for custom scenes and uploaded assets.',
    formatLabel: '16:9',
    visualStyle: 'Custom Canvas',
    capabilities: ['Clean timeline', 'Custom layers & keyframes', '2D + 3D ready'],
    previewTimeMs: 1500,
    build: id => createBlankMotionProject(id),
  },
];

export default function MotionTemplateLibraryModal({
  open,
  onClose,
  currentProjectId,
  onLoadProject,
  onRestyleWithAi,
}: MotionTemplateLibraryModalProps) {
  const [category, setCategory] = useState<CategoryFilter>('showcase');
  const [query, setQuery] = useState('');
  const [styleOverrideId, setStyleOverrideId] = useState<string>('default');
  const [storyAspectRatio, setStoryAspectRatio] = useState<'9:16' | '16:9'>('9:16');
  const [deletedIds, setDeletedIds] = useState<string[]>(() => loadDeletedLibraryItemIds());
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const deletedIdSet = useMemo(() => new Set(deletedIds), [deletedIds]);

  const handleDeleteItem = (itemId: string) => {
    setDeletedIds(prev => {
      if (prev.includes(itemId)) return prev;
      const next = [...prev, itemId];
      saveDeletedLibraryItemIds(next);
      return next;
    });
    setConfirmDeleteId(null);
  };

  const handleRestoreAllDeleted = () => {
    setDeletedIds([]);
    setConfirmDeleteId(null);
    saveDeletedLibraryItemIds([]);
  };

  const localReviewPreviewAvailable = useMemo(() => isMotionLocalReviewPreviewAvailable(), []);

  // Build deterministic preview projects once when the modal opens so counts, durations, and canvas frames are exact.
  const showcasePreviews = useMemo(() => {
    if (!open) return new Map<string, { project: MotionProject; sceneCount: number; durationMs: number }>();
    const map = new Map<string, { project: MotionProject; sceneCount: number; durationMs: number }>();
    for (const entry of SHOWCASE_ENTRIES) {
      const previewProject = entry.build(`preview-${entry.id}`, '16:9');
      map.set(entry.id, {
        project: previewProject,
        sceneCount: previewProject.scenes.length,
        durationMs: getProjectDurationMs(previewProject),
      });
    }
    for (const item of SECONDARY_STARTERS) {
      const previewProject = item.build(`preview-${item.id}`);
      map.set(item.id, {
        project: previewProject,
        sceneCount: previewProject.scenes.length,
        durationMs: getProjectDurationMs(previewProject),
      });
    }
    return map;
  }, [open]);

  const visibleShowcases = useMemo(
    () => SHOWCASE_ENTRIES.filter(item => !deletedIdSet.has(item.id)),
    [deletedIdSet],
  );
  const visibleSecondaryStarters = useMemo(
    () => SECONDARY_STARTERS.filter(item => !deletedIdSet.has(item.id)),
    [deletedIdSet],
  );
  const visibleStories = useMemo(
    () => MOTION_CURATED_STORIES.filter(story => !deletedIdSet.has(story.id)),
    [deletedIdSet],
  );

  const normalizedQuery = query.trim().toLowerCase();

  const filteredShowcase = useMemo(() => {
    if (category !== 'showcase' && category !== 'all') return [];
    if (!normalizedQuery) return visibleShowcases;
    return visibleShowcases.filter(
      item =>
        item.title.toLowerCase().includes(normalizedQuery) ||
        item.summary.toLowerCase().includes(normalizedQuery) ||
        item.visualStyle.toLowerCase().includes(normalizedQuery) ||
        item.capabilities.some(cap => cap.toLowerCase().includes(normalizedQuery)),
    );
  }, [category, normalizedQuery, visibleShowcases]);

  const filteredSecondaryStarters = useMemo(() => {
    if (category !== 'all' && category !== 'starter') return [];
    if (!normalizedQuery) return visibleSecondaryStarters;
    return visibleSecondaryStarters.filter(
      item =>
        item.title.toLowerCase().includes(normalizedQuery) ||
        item.subtitle.toLowerCase().includes(normalizedQuery),
    );
  }, [category, normalizedQuery, visibleSecondaryStarters]);

  const filteredStories = useMemo(() => {
    if (category === 'showcase' || category === 'starter') return [];
    return visibleStories.filter(story => {
      if (category !== 'all' && story.category !== category) return false;
      if (!normalizedQuery) return true;
      return (
        story.title.toLowerCase().includes(normalizedQuery) ||
        story.hook.toLowerCase().includes(normalizedQuery) ||
        story.subCategory.toLowerCase().includes(normalizedQuery) ||
        story.number.includes(normalizedQuery)
      );
    });
  }, [category, normalizedQuery, visibleStories]);

  const featuredShowcase = filteredShowcase.find(entry => entry.featured) ?? null;
  const galleryShowcase = filteredShowcase.filter(entry => !entry.featured);

  const carefluxCount = visibleStories.filter(s => s.category === 'careflux').length;
  const quizareCount = visibleStories.filter(s => s.category === 'quizare').length;
  const generalCount = visibleStories.filter(s => s.category === 'general').length;

  const handleOpenShowcaseEntry = (entry: ShowcaseEntry, aspectRatio: '16:9' | '9:16' = '16:9') => {
    const project = entry.build(currentProjectId, aspectRatio);
    let reviewSession: MotionLocalReviewPreviewSession | null = null;
    if (entry.qaGated && localReviewPreviewAvailable) {
      reviewSession = createMotionLocalReviewPreviewSession({
        purpose: `Production Showcase QA review preview: ${entry.title}`,
        allowPendingGltfIds: entry.qaGated.allowPendingGltfIds,
        allowPendingHdriSlugs: entry.qaGated.allowPendingHdriSlugs,
      });
    }
    onLoadProject(project, reviewSession);
    onClose();
  };

  if (!open) return null;

  return (
    <div className="ms-modal-backdrop" role="dialog" aria-modal="true" aria-label="Motion Studio Production Showcase and Story Library">
      <div className="ms-modal-shell ms-modal-shell--wide">
        <div className="ms-modal-header">
          <div className="ms-modal-title-group">
            <Film size={16} className="ms-accent-icon" />
            <div>
              <h3>Production Showcase &amp; Story Library</h3>
              <p>
                Open any curated production directly as an editable Motion Studio project with composed scenes, motion, transitions, and audio cues.
              </p>
            </div>
          </div>
          <button type="button" className="ms-icon-btn" onClick={onClose} aria-label="Close production showcase">
            <X size={16} />
          </button>
        </div>

        <div className="ms-library-toolbar">
          <div className="ms-library-tabs" role="tablist" aria-label="Library categories">
            {(
              [
                ['showcase', `Showcase (${visibleShowcases.length})`],
                ['all', `All (${visibleShowcases.length + visibleSecondaryStarters.length + visibleStories.length})`],
                ['careflux', `Careflux (${carefluxCount})`],
                ['quizare', `QUIZARE (${quizareCount})`],
                ['general', `General (${generalCount})`],
                ['starter', `Starter & Blank (${visibleSecondaryStarters.length})`],
              ] as Array<[CategoryFilter, string]>
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={category === key}
                className={`ms-tab-pill ${category === key ? 'active' : ''}`}
                onClick={() => setCategory(key)}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="ms-library-controls">
            {deletedIds.length > 0 && (
              <button
                type="button"
                className="ms-btn ms-btn-ghost ms-restore-deleted-btn"
                data-testid="showcase-restore-deleted"
                onClick={handleRestoreAllDeleted}
                title="Restore all deleted showcases and stories"
              >
                <RotateCcw size={12} /> Restore deleted ({deletedIds.length})
              </button>
            )}
            <div className="ms-search-wrap">
              <Search size={13} />
              <input
                className="ms-input"
                value={query}
                onChange={e => setQuery(e.target.value)}
                placeholder="Search productions or styles…"
              />
            </div>
            {(category !== 'showcase' && category !== 'starter') && (
              <>
                <select
                  className="ms-input ms-library-aspect-select"
                  value={storyAspectRatio}
                  onChange={e => setStoryAspectRatio(e.target.value as '9:16' | '16:9')}
                  aria-label="Target aspect ratio for curated stories"
                >
                  <option value="9:16">Format: 9:16 Vertical</option>
                  <option value="16:9">Format: 16:9 Widescreen</option>
                </select>
                <select
                  className="ms-input ms-library-style-select"
                  value={styleOverrideId}
                  onChange={e => setStyleOverrideId(e.target.value)}
                  aria-label="Visual style override for curated stories"
                >
                  <option value="default">Style: Story Recommended</option>
                  {MOTION_STYLE_LIBRARY.map(style => (
                    <option key={style.id} value={style.id}>
                      Override: {style.name}
                    </option>
                  ))}
                </select>
              </>
            )}
          </div>
        </div>

        <div className="ms-modal-body">
          {featuredShowcase && (() => {
            const meta = showcasePreviews.get(featuredShowcase.id);
            return (
              <section className="ms-showcase-hero" aria-label="Featured 3D production showcase">
                <div className="ms-showcase-hero-media">
                  {meta && (
                    <ShowcaseFramePreview
                      project={meta.project}
                      previewTimeMs={featuredShowcase.previewTimeMs}
                      width={640}
                      height={360}
                      label={`${featuredShowcase.title} rendered studio preview`}
                      className="ms-showcase-canvas--hero"
                    />
                  )}
                  {meta && (
                    <div className="ms-showcase-scene-strip" aria-label="Scene progression">
                      {meta.project.scenes.map((scene, index) => (
                        <span key={scene.id}>
                          {String(index + 1).padStart(2, '0')} {scene.name.replace(/^\d+\.\s*/, '')}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div className="ms-showcase-hero-body">
                  <div className="ms-showcase-eyebrow">{featuredShowcase.eyebrow}</div>
                  <h4>{featuredShowcase.title}</h4>
                  {meta && (
                    <div className="ms-showcase-meta-line">
                      <span>{meta.sceneCount} scenes</span>
                      <span aria-hidden="true">·</span>
                      <span>{formatDurationSeconds(meta.durationMs)}</span>
                      <span aria-hidden="true">·</span>
                      <span>{featuredShowcase.formatLabel}</span>
                      <span aria-hidden="true">·</span>
                      <span>{featuredShowcase.visualStyle}</span>
                    </div>
                  )}
                  <p className="ms-showcase-summary">{featuredShowcase.summary}</p>
                  <div className="ms-showcase-capabilities">
                    {featuredShowcase.capabilities.join(' · ')}
                  </div>
                  <div className="ms-template-card-actions">
                    <button
                      type="button"
                      className="ms-btn ms-btn-primary"
                      data-testid="showcase-open-aurelia-16-9"
                      onClick={() => handleOpenShowcaseEntry(featuredShowcase, '16:9')}
                    >
                      <Play size={13} /> Open 16:9 Project
                    </button>
                    <button
                      type="button"
                      className="ms-btn ms-btn-ghost"
                      data-testid="showcase-open-aurelia-9-16"
                      onClick={() => handleOpenShowcaseEntry(featuredShowcase, '9:16')}
                    >
                      Open 9:16 Vertical
                    </button>
                    {confirmDeleteId === featuredShowcase.id ? (
                      <div className="ms-delete-confirm-group">
                        <button
                          type="button"
                          className="ms-btn ms-btn-danger"
                          data-testid={`showcase-confirm-delete-${featuredShowcase.id}`}
                          onClick={() => handleDeleteItem(featuredShowcase.id)}
                        >
                          Confirm Delete
                        </button>
                        <button
                          type="button"
                          className="ms-btn ms-btn-ghost"
                          onClick={() => setConfirmDeleteId(null)}
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        className="ms-btn ms-btn-ghost ms-btn-delete-icon"
                        data-testid={`showcase-delete-${featuredShowcase.id}`}
                        aria-label={`Delete ${featuredShowcase.title}`}
                        title="Delete showcase"
                        onClick={() => setConfirmDeleteId(featuredShowcase.id)}
                      >
                        <Trash2 size={13} /> Delete
                      </button>
                    )}
                  </div>
                </div>
              </section>
            );
          })()}

          {galleryShowcase.length > 0 && (
            <section className="ms-library-group" aria-label="Curated production gallery">
              <div className="ms-ai-section-head">
                <span>Curated Production Gallery</span>
                <span className="ms-ai-muted">2D illustration, cartographic 3D, archival documentary, and scientific visualization</span>
              </div>
              <div className="ms-showcase-grid">
                {galleryShowcase.map(entry => {
                  const meta = showcasePreviews.get(entry.id);
                  return (
                    <article
                      key={entry.id}
                      className={`ms-showcase-card ${entry.qaGated ? 'ms-showcase-card--gated' : ''}`}
                      data-testid={`showcase-card-${entry.id}`}
                    >
                      <div className="ms-showcase-thumb">
                        {entry.thumbnailUrl ? (
                          <img
                            src={entry.thumbnailUrl}
                            alt={`${entry.title} production key art`}
                            className="ms-showcase-canvas ms-showcase-thumb-img"
                            width={480}
                            height={270}
                            loading="lazy"
                            decoding="async"
                          />
                        ) : (
                          meta && (
                            <ShowcaseFramePreview
                              project={meta.project}
                              previewTimeMs={entry.previewTimeMs}
                              width={480}
                              height={270}
                              label={`${entry.title} rendered frame preview`}
                            />
                          )
                        )}
                      </div>

                      <div className="ms-showcase-card-body">
                        <div className="ms-showcase-card-head">
                          <span className={`ms-showcase-eyebrow ${entry.qaGated ? 'ms-showcase-eyebrow--warn' : ''}`}>
                            {entry.eyebrow}
                          </span>
                          {meta && (
                            <span className="ms-showcase-meta-compact">
                              {meta.sceneCount} scenes · {formatDurationSeconds(meta.durationMs)} · {entry.formatLabel}
                            </span>
                          )}
                        </div>

                        <h4>{entry.title}</h4>
                        <div className="ms-showcase-style-line">{entry.visualStyle}</div>
                        <p className="ms-showcase-summary">{entry.summary}</p>
                        <div className="ms-showcase-capabilities">{entry.capabilities.join(' · ')}</div>

                        {entry.qaGated && (
                          <div className="ms-showcase-qa-gate" role="note" aria-label="QA governance status">
                            <div className="ms-showcase-qa-gate-head">
                              <ShieldAlert size={13} aria-hidden="true" />
                              <span>{entry.qaGated.label}</span>
                            </div>
                            <p>{entry.qaGated.note}</p>
                          </div>
                        )}

                        {entry.id === 'showcase-2d-assets' && <MotionAssetAtlas />}

                        <div className="ms-template-card-actions">
                          <button
                            type="button"
                            className={`ms-btn ${entry.qaGated ? 'ms-btn-warn' : 'ms-btn-primary'}`}
                            data-testid={`showcase-open-${entry.id}`}
                            onClick={() => handleOpenShowcaseEntry(entry, '16:9')}
                          >
                            {entry.qaGated
                              ? (localReviewPreviewAvailable ? 'Open Local Review Preview' : 'Open Fail-Closed Project')
                              : 'Open 16:9 Project'}
                          </button>
                          {entry.supportsPortraitVariant && (
                            <button
                              type="button"
                              className="ms-btn ms-btn-ghost"
                              onClick={() => handleOpenShowcaseEntry(entry, '9:16')}
                            >
                              {entry.qaGated ? '9:16 Review Preview' : 'Open 9:16'}
                            </button>
                          )}
                          {confirmDeleteId === entry.id ? (
                            <div className="ms-delete-confirm-group">
                              <button
                                type="button"
                                className="ms-btn ms-btn-danger"
                                data-testid={`showcase-confirm-delete-${entry.id}`}
                                onClick={() => handleDeleteItem(entry.id)}
                              >
                                Delete
                              </button>
                              <button
                                type="button"
                                className="ms-btn ms-btn-ghost"
                                onClick={() => setConfirmDeleteId(null)}
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              className="ms-btn ms-btn-ghost ms-btn-delete-icon"
                              data-testid={`showcase-delete-${entry.id}`}
                              aria-label={`Delete ${entry.title}`}
                              title="Delete showcase"
                              onClick={() => setConfirmDeleteId(entry.id)}
                            >
                              <Trash2 size={13} />
                            </button>
                          )}
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          )}

          {filteredSecondaryStarters.length > 0 && (
            <div className="ms-library-group">
              <div className="ms-ai-section-head">
                <span>Pilot &amp; Blank Workspaces</span>
                <span className="ms-ai-muted">Additional Motion Studio starting points</span>
              </div>
              <div className="ms-template-grid">
                {filteredSecondaryStarters.map(item => {
                  const meta = showcasePreviews.get(item.id);
                  return (
                    <article key={item.id} className="ms-template-card">
                      <div className="ms-template-card-top">
                        <span className="ms-showcase-eyebrow">{item.visualStyle}</span>
                        {meta && (
                          <span className="ms-showcase-meta-compact">
                            {meta.sceneCount} scenes · {formatDurationSeconds(meta.durationMs)} · {item.formatLabel}
                          </span>
                        )}
                      </div>
                      <h4>{item.title}</h4>
                      <p>{item.subtitle}</p>
                      <div className="ms-showcase-capabilities">{item.capabilities.join(' · ')}</div>
                      <div className="ms-template-card-actions">
                        <button
                          type="button"
                          className="ms-btn ms-btn-primary"
                          onClick={() => {
                            onLoadProject(item.build(currentProjectId), null);
                            onClose();
                          }}
                        >
                          Open Workspace
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            </div>
          )}

          {filteredStories.length > 0 && (
            <div className="ms-library-group">
              <div className="ms-ai-section-head">
                <span>
                  <BookOpen size={13} style={{ verticalAlign: '-2px', marginRight: 6 }} />
                  {MOTION_CURATED_STORIES.length}-Story Curated Collection (Native 9:16 &amp; 16:9 · 30fps)
                </span>
                <span className="ms-ai-muted">Natural narration pacing · independent vertical &amp; widescreen layouts</span>
              </div>
              <div className="ms-template-grid">
                {filteredStories.map(story => {
                  const chosenStyleId = styleOverrideId === 'default' ? story.recommendedStyleId : styleOverrideId;
                  const styleSpec = getMotionStyleById(chosenStyleId);
                  const naturalDurationSec = getCuratedStoryDurationSec(story);
                  const isFlagship = hasFlagshipShowcaseDirector(story.id);
                  return (
                    <article key={story.id} className="ms-template-card">
                      <div className="ms-template-card-top">
                        <span className="ms-showcase-eyebrow">
                          {story.number} · {story.subCategory}{isFlagship ? ' · FLAGSHIP' : ''}
                        </span>
                        <span className="ms-showcase-meta-compact">
                          {story.scenes.length} scenes · {naturalDurationSec}s · {storyAspectRatio}
                        </span>
                      </div>
                      <h4>{story.title}</h4>
                      <p>{story.hook}</p>
                      <div className="ms-template-style-row">
                        <div className="ms-style-swatches">
                          {[styleSpec.palette.bgPrimary, styleSpec.palette.accent, styleSpec.palette.accentSecondary, styleSpec.palette.textPrimary].map((hex, i) => (
                            <span key={`${hex}-${i}`} style={{ backgroundColor: hex }} />
                          ))}
                        </div>
                        <span>{styleSpec.name}</span>
                      </div>
                      <div className="ms-template-card-actions">
                        <button
                          type="button"
                          className="ms-btn ms-btn-primary"
                          onClick={() => {
                            const proj = buildCuratedStoryProject(
                              story.id,
                              currentProjectId,
                              styleOverrideId === 'default' ? undefined : styleOverrideId,
                              storyAspectRatio,
                            );
                            onLoadProject(proj, null);
                            onClose();
                          }}
                        >
                          Open {storyAspectRatio}
                        </button>
                        <button
                          type="button"
                          className="ms-btn ms-btn-ghost"
                          onClick={() => {
                            const brief = buildCuratedStoryBrief(
                              story.id,
                              styleOverrideId === 'default' ? undefined : styleOverrideId,
                              storyAspectRatio,
                            );
                            onClose();
                            onRestyleWithAi(brief);
                          }}
                        >
                          <Sparkles size={12} /> Restyle with AI
                        </button>
                        {confirmDeleteId === story.id ? (
                          <div className="ms-delete-confirm-group">
                            <button
                              type="button"
                              className="ms-btn ms-btn-danger"
                              data-testid={`story-confirm-delete-${story.id}`}
                              onClick={() => handleDeleteItem(story.id)}
                            >
                              Delete
                            </button>
                            <button
                              type="button"
                              className="ms-btn ms-btn-ghost"
                              onClick={() => setConfirmDeleteId(null)}
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            className="ms-btn ms-btn-ghost ms-btn-delete-icon"
                            data-testid={`story-delete-${story.id}`}
                            aria-label={`Delete ${story.title}`}
                            title="Delete story"
                            onClick={() => setConfirmDeleteId(story.id)}
                          >
                            <Trash2 size={13} />
                          </button>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            </div>
          )}

          {filteredShowcase.length === 0 && filteredSecondaryStarters.length === 0 && filteredStories.length === 0 && (
            <div className="ms-ai-empty">No productions match “{query}”.</div>
          )}
        </div>
      </div>
    </div>
  );
}
