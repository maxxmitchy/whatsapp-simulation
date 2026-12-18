import { BookOpen, Search, Sparkles, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { MotionIllustrationPreset, MotionProject } from '../../lib/motion/motionTypes';
import { drawIllustrationPreset, ILLUSTRATION_CATALOG } from '../../lib/motion/motionCutoutLibrary';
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
        {expanded ? 'Hide full asset atlas' : 'Review all 52 assets · portrait + landscape'}
      </button>
      {expanded && (
        <div className="ms-asset-atlas-content">
          <p className="ms-ai-muted">Every registered 2D illustration, rendered by the production Canvas renderer in both orientations.</p>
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
  onLoadProject: (project: MotionProject) => void;
  onRestyleWithAi: (brief: MotionAiBrief) => void;
}

type CategoryFilter = 'all' | 'starter' | CuratedStoryCategory;

interface StarterItem {
  id: string;
  title: string;
  subtitle: string;
  badge: string;
  durationLabel: string;
  build: (projectId: string) => MotionProject;
}

const STARTER_ITEMS: StarterItem[] = [
  {
    id: 'realism-premium-headphones',
    title: 'Aurelia One — Premium Headphones Ad',
    subtitle: 'Five-scene soft-product HDRI commercial with 4 PBR materials, 360° studio turntable, macro close-ups, and 16:9 / 9:16 variants.',
    badge: 'REALISM DEMO · SOFT-PRODUCT HDRI',
    durationLabel: '25s',
    build: id => createPremiumHeadphoneRealismProject({ projectId: id, aspectRatio: '16:9' }),
  },
  {
    id: 'realism-kidney-glomerulus',
    title: 'Kidney Glomerulus — Scientific Visualization',
    subtitle: 'Six-scene NIH 3D glomerulus demonstration (pending asset review gate preserved) with separate filtration-barrier, podocyte, and selective-filtration schematics.',
    badge: 'REALISM DEMO · NIH 3D PENDING REVIEW',
    durationLabel: '31s',
    build: id => createKidneyGlomerulusRealismProject({ projectId: id, aspectRatio: '16:9' }),
  },
  {
    id: 'starter-2d-assets',
    title: 'Balanced 2D Asset Showcase',
    subtitle: 'Four sample scenes covering people, wildlife, nature, everyday objects, commerce, science, technology, and transport.',
    badge: 'ASSET LIBRARY · 16:9',
    durationLabel: '21s',
    build: id => createBalanced2DAssetShowcaseTemplate(id),
  },
  {
    id: 'starter-geo',
    title: 'Geographic Corridor Explainer',
    subtitle: 'Animated 2D/3D map routes, vector callouts, and documentary lower thirds.',
    badge: 'STARTER · 16:9',
    durationLabel: '24s',
    build: id => createGeographicExplainerTemplate(id),
  },
  {
    id: 'starter-cutout',
    title: 'Documentary Cutout (Flight 305)',
    subtitle: 'Layered tactile paper-cutout documentary with stepped camera pans and cutout silhouettes.',
    badge: 'STARTER · 9:16',
    durationLabel: '30s',
    build: id => createPaperCutoutDocumentaryTemplate(id),
  },
  {
    id: 'starter-press-send',
    title: 'Press Send Pilot (Dedicated Layout)',
    subtitle: 'Original hand-tuned pilot template tracing a phone message across encrypted relays.',
    badge: 'PILOT · 9:16',
    durationLabel: '120s',
    build: id => createPressSendExplainerTemplate(id),
  },
  {
    id: 'starter-blank',
    title: 'Blank Motion Canvas',
    subtitle: 'Clean empty Motion Studio workspace ready for custom scenes and uploaded assets.',
    badge: 'STARTER · 16:9',
    durationLabel: '8s',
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
  const [category, setCategory] = useState<CategoryFilter>('all');
  const [query, setQuery] = useState('');
  const [styleOverrideId, setStyleOverrideId] = useState<string>('default');
  const [storyAspectRatio, setStoryAspectRatio] = useState<'9:16' | '16:9'>('9:16');

  const normalizedQuery = query.trim().toLowerCase();

  const filteredStarters = useMemo(() => {
    if (category !== 'all' && category !== 'starter') return [];
    if (!normalizedQuery) return STARTER_ITEMS;
    return STARTER_ITEMS.filter(
      item =>
        item.title.toLowerCase().includes(normalizedQuery) ||
        item.subtitle.toLowerCase().includes(normalizedQuery),
    );
  }, [category, normalizedQuery]);

  const filteredStories = useMemo(() => {
    if (category === 'starter') return [];
    return MOTION_CURATED_STORIES.filter(story => {
      if (category !== 'all' && story.category !== category) return false;
      if (!normalizedQuery) return true;
      return (
        story.title.toLowerCase().includes(normalizedQuery) ||
        story.hook.toLowerCase().includes(normalizedQuery) ||
        story.subCategory.toLowerCase().includes(normalizedQuery) ||
        story.number.includes(normalizedQuery)
      );
    });
  }, [category, normalizedQuery]);

  if (!open) return null;

  return (
    <div className="ms-modal-backdrop" role="dialog" aria-modal="true" aria-label="Motion Studio Template & Story Library">
      <div className="ms-modal-shell ms-modal-shell--wide">
        <div className="ms-modal-header">
          <div className="ms-modal-title-group">
            <BookOpen size={16} className="ms-accent-icon" />
            <div>
              <h3>Templates & 20-Story Production Library</h3>
              <p>
                Open any template instantly ($0 native compile) in its recommended or custom visual style, or restyle it with Gemini AI
              </p>
            </div>
          </div>
          <button type="button" className="ms-icon-btn" onClick={onClose} aria-label="Close template library">
            <X size={16} />
          </button>
        </div>

        <div className="ms-library-toolbar">
          <div className="ms-library-tabs">
            {(
              [
                ['all', `All (${STARTER_ITEMS.length + MOTION_CURATED_STORIES.length})`],
                ['starter', `Starter (${STARTER_ITEMS.length})`],
                ['careflux', 'Careflux (5)'],
                ['quizare', 'QUIZARE (3)'],
                ['general', 'General (12)'],
              ] as Array<[CategoryFilter, string]>
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                className={`ms-tab-pill ${category === key ? 'active' : ''}`}
                onClick={() => setCategory(key)}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="ms-library-controls">
            <div className="ms-search-wrap">
              <Search size={13} />
              <input
                className="ms-input"
                value={query}
                onChange={e => setQuery(e.target.value)}
                placeholder="Search stories or topics…"
              />
            </div>
            <select
              className="ms-input ms-library-aspect-select"
              value={storyAspectRatio}
              onChange={e => setStoryAspectRatio(e.target.value as '9:16' | '16:9')}
              aria-label="Target aspect ratio for curated stories"
              title="Open curated stories in independent native 9:16 vertical or 16:9 widescreen layouts"
            >
              <option value="9:16">Format: 9:16 Vertical</option>
              <option value="16:9">Format: 16:9 Widescreen</option>
            </select>
            <select
              className="ms-input ms-library-style-select"
              value={styleOverrideId}
              onChange={e => setStyleOverrideId(e.target.value)}
              title="Compile curated stories using their recommended style or override with any of the 11 visual styles"
            >
              <option value="default">Style: Story Recommended</option>
              {MOTION_STYLE_LIBRARY.map(style => (
                <option key={style.id} value={style.id}>
                  Override: {style.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="ms-modal-body">
          {filteredStarters.length > 0 && (
            <div className="ms-library-group">
              <div className="ms-ai-section-head">
                <span>Built-In Starter Templates</span>
                <span className="ms-ai-muted">Preserved original Motion Studio templates</span>
              </div>
              <div className="ms-template-grid">
                {filteredStarters.map(item => (
                  <article key={item.id} className="ms-template-card">
                    <div className="ms-template-card-top">
                      <span className="ms-template-badge">{item.badge}</span>
                      <span className="ms-ai-muted">{item.durationLabel}</span>
                    </div>
                    {item.id === 'starter-2d-assets' && <MotionAssetPreviewStrip />}
                    {item.id === 'starter-2d-assets' && <MotionAssetAtlas />}
                    <h4>{item.title}</h4>
                    <p>{item.subtitle}</p>
                    <div className="ms-template-card-actions">
                      <button
                        type="button"
                        className="ms-btn ms-btn-primary"
                        onClick={() => {
                          onLoadProject(item.build(currentProjectId));
                          onClose();
                        }}
                      >
                        Open Template ($0)
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            </div>
          )}

          {filteredStories.length > 0 && (
            <div className="ms-library-group">
              <div className="ms-ai-section-head">
                <span>20-Story Curated Collection (Native 9:16 &amp; 16:9 · 30fps)</span>
                <span className="ms-ai-muted">Natural narration pacing · independent vertical &amp; widescreen layouts</span>
              </div>
              <div className="ms-template-grid">
                {filteredStories.map(story => {
                  const chosenStyleId = styleOverrideId === 'default' ? story.recommendedStyleId : styleOverrideId;
                  const styleSpec = getMotionStyleById(chosenStyleId);
                  const naturalDurationSec = getCuratedStoryDurationSec(story);
                  return (
                    <article key={story.id} className="ms-template-card">
                      <div className="ms-template-card-top">
                        <span className="ms-template-badge">
                          {story.number} · {story.subCategory}
                        </span>
                        <span className="ms-ai-muted">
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
                            onLoadProject(proj);
                            onClose();
                          }}
                        >
                          Open {storyAspectRatio} ($0)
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
                      </div>
                    </article>
                  );
                })}
              </div>
            </div>
          )}

          {filteredStarters.length === 0 && filteredStories.length === 0 && (
            <div className="ms-ai-empty">No templates match “{query}”.</div>
          )}
        </div>
      </div>
    </div>
  );
}
