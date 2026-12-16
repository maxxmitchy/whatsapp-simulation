import { DEFAULT_BROWSER_EXPORT_PROJECT_SETTINGS, exportProjectSettingsSchema } from './exportProjectSettings';
import { MOBILE_PREVIEW_SIZE_IDS, DEFAULT_MOBILE_PREVIEW_SIZE } from './deviceProfiles';
import { z } from 'zod';

const browserThemeSchema = z.enum(['light', 'dark', 'system']);
const browserDeviceSchema = z.enum(['mobile', 'desktop']);
const sceneTypeSchema = z.enum(['new-tab', 'search-entry', 'live-search-autocomplete', 'search-home', 'search-results', 'image-search', 'image-preview', 'incognito', 'browser-menu', 'tab-overview', 'history', 'bookmarks', 'website']);

const shortcutSchema = z.object({
  id: z.string().trim().min(1).max(80),
  title: z.string().trim().min(1).max(60),
  url: z.string().trim().max(2_000),
  icon: z.string().max(5_000_000).optional(),
});

const discoverCardSchema = z.object({
  id: z.string().trim().min(1).max(80),
  publisher: z.string().trim().min(1).max(100),
  title: z.string().trim().min(1).max(240),
  description: z.string().max(1_000).default(''),
  image: z.string().max(5_000_000).optional(),
  publishedAt: z.string().max(80).default(''),
});

const searchResultSchema = z.object({
  id: z.string().trim().min(1).max(80),
  siteName: z.string().trim().min(1).max(120),
  url: z.string().trim().min(1).max(2_000),
  title: z.string().trim().min(1).max(300),
  snippet: z.string().max(2_000).default(''),
  favicon: z.string().max(5_000_000).optional(),
  thumbnail: z.string().max(5_000_000).optional(),
  publishedAt: z.string().max(80).optional(),
  sponsored: z.boolean().default(false),
});

const imageSearchProductSchema = z.object({
  id: z.string().trim().min(1).max(80),
  title: z.string().max(240).default(''),
  image: z.string().max(5_000_000).optional(),
  price: z.string().max(100).default(''),
  merchant: z.string().max(160).default(''),
  shopUrl: z.string().max(2_000).default(''),
});

const imageSearchResultSchema = z.object({
  id: z.string().trim().min(1).max(80),
  title: z.string().max(300).default(''),
  source: z.string().max(160).default(''),
  url: z.string().max(2_000).default(''),
  image: z.string().max(5_000_000).optional(),
  favicon: z.string().max(5_000_000).optional(),
  saved: z.boolean().default(false),
});

export const WebsiteTemplateSchema = z.enum([
  'news-article',
  'healthcare-home',
  'medication-detail',
  'ecommerce-home',
  'news-home',
  'saas-landing',
  'blog-editorial',
  'business-services',
  'shopping-product',
]);

export const WebsiteSectionTypeSchema = z.enum([
  'header', 'advertisement', 'hero', 'search', 'breadcrumb', 'category-grid',
  'product-grid', 'product-carousel', 'trust-bar', 'brand-row', 'article-meta',
  'featured-image', 'article-body', 'headline-list', 'latest-news', 'pharmacy-list',
  'price-comparison', 'drug-facts', 'callout', 'services', 'feature-grid', 'pricing',
  'testimonials', 'faq', 'stats', 'about', 'contact', 'author', 'related-articles',
  'product-detail', 'reviews', 'tabs', 'footer',
]);

const websiteItemSchema = z.object({
  id: z.string().trim().min(1).max(80),
  title: z.string().max(240).default(''),
  description: z.string().max(4_000).default(''),
  image: z.string().max(5_000_000).optional(),
  price: z.string().max(120).default(''),
  label: z.string().max(120).default(''),
  meta: z.string().max(240).default(''),
  url: z.string().max(2_000).default(''),
});

const websiteSectionSchema = z.object({
  id: z.string().trim().min(1).max(80),
  type: WebsiteSectionTypeSchema,
  enabled: z.boolean().default(true),
  eyebrow: z.string().max(240).default(''),
  title: z.string().max(500).default(''),
  subtitle: z.string().max(2_000).default(''),
  body: z.string().max(20_000).default(''),
  image: z.string().max(5_000_000).optional(),
  buttonLabel: z.string().max(120).default(''),
  buttonUrl: z.string().max(2_000).default(''),
  backgroundColor: z.string().regex(/^#[0-9a-f]{3}(?:[0-9a-f]{3})?$/i).default('#ffffff'),
  textColor: z.string().regex(/^#[0-9a-f]{3}(?:[0-9a-f]{3})?$/i).default('#202124'),
  items: z.array(websiteItemSchema).max(40).default([]),
});

const websiteNavigationSchema = z.object({
  id: z.string().trim().min(1).max(80),
  label: z.string().max(100).default(''),
  url: z.string().max(2_000).default(''),
});

const websiteSceneContentSchema = z.object({
  type: z.literal('website'),
  title: z.string().max(240).default(''),
  url: z.string().max(2_000).default(''),
  body: z.string().max(20_000).default(''),
  template: WebsiteTemplateSchema.default('news-article'),
  siteName: z.string().max(160).default('Example website'),
  logo: z.string().max(5_000_000).optional(),
  primaryColor: z.string().regex(/^#[0-9a-f]{3}(?:[0-9a-f]{3})?$/i).default('#116d55'),
  accentColor: z.string().regex(/^#[0-9a-f]{3}(?:[0-9a-f]{3})?$/i).default('#e6b900'),
  surfaceColor: z.string().regex(/^#[0-9a-f]{3}(?:[0-9a-f]{3})?$/i).default('#ffffff'),
  navigation: z.array(websiteNavigationSchema).max(20).default([]),
  sections: z.array(websiteSectionSchema).max(40).default([]),
});

export type WebsiteTemplate = z.infer<typeof WebsiteTemplateSchema>;
export type WebsiteSectionType = z.infer<typeof WebsiteSectionTypeSchema>;
export type WebsiteSection = z.infer<typeof websiteSectionSchema>;
export type WebsiteItem = z.infer<typeof websiteItemSchema>;
export type WebsiteContent = z.infer<typeof websiteSceneContentSchema>;

export function createDefaultTabOverviewContent() {
  return {
    type: 'tab-overview' as const,
    layout: 'grid' as const,
    columns: 2,
    showHeading: false,
    heading: '',
    description: '',
    showNewTabButton: true,
    showNewGroupButton: true,
    showViewToggle: true,
    showMenuButton: true,
    showSearch: true,
    showGroupHeaders: true,
    showFavicons: true,
    showTabTitles: true,
    showTabUrls: false,
    showGroupCounts: true,
    showActiveIndicator: true,
    showThumbnails: true,
    showCloseButtons: true,
    showIncognitoBadge: true,
    showFooter: true,
    newTabLabel: 'New tab',
    newGroupLabel: 'New group',
    searchPlaceholder: 'Search your tabs',
    emptyTitle: 'No matching tabs',
    emptyDescription: 'Try another search or create a new tab.',
    cardMinHeight: 190,
    thumbnailHeight: 130,
    cardPadding: 10,
    titleFontSize: 13,
    toolbarHeight: 76,
    searchHeight: 52,
    searchRadius: 28,
    cardRadius: 28,
    cardGap: 16,
    horizontalPadding: 24,
    backgroundColor: '#f8f9fc',
    cardColor: '#e4e5ea',
    activeCardColor: '#eaf1fd',
    accentColor: '#8ab4f8',
    textColor: '#202124',
    searchBackgroundColor: '#e9e9ef',
  };
}
const sceneContentSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('tab-overview'),
    layout: z.enum(['grid', 'list']).default('grid'),
    columns: z.number().int().min(1).max(4).default(2),
    showHeading: z.boolean().default(false),
    heading: z.string().max(120).default(''),
    description: z.string().max(240).default(''),
    showNewTabButton: z.boolean().default(true),
    showNewGroupButton: z.boolean().default(true),
    showViewToggle: z.boolean().default(true),
    showMenuButton: z.boolean().default(true),
    showSearch: z.boolean().default(true),
    showGroupHeaders: z.boolean().default(true),
    showFavicons: z.boolean().default(true),
    showTabTitles: z.boolean().default(true),
    showTabUrls: z.boolean().default(false),
    showGroupCounts: z.boolean().default(true),
    showActiveIndicator: z.boolean().default(true),
    showThumbnails: z.boolean().default(true),
    showCloseButtons: z.boolean().default(true),
    showIncognitoBadge: z.boolean().default(true),
    showFooter: z.boolean().default(true),
    newTabLabel: z.string().max(40).default('New tab'),
    newGroupLabel: z.string().max(40).default('New group'),
    searchPlaceholder: z.string().max(100).default('Search your tabs'),
    emptyTitle: z.string().max(120).default('No matching tabs'),
    emptyDescription: z.string().max(240).default('Try another search or create a new tab.'),
    cardMinHeight: z.number().int().min(100).max(360).default(190),
    thumbnailHeight: z.number().int().min(40).max(240).default(130),
    cardPadding: z.number().int().min(0).max(32).default(10),
    titleFontSize: z.number().int().min(9).max(24).default(13),
    toolbarHeight: z.number().int().min(40).max(120).default(76),
    searchHeight: z.number().int().min(36).max(80).default(52),
    searchRadius: z.number().int().min(0).max(40).default(28),
    cardRadius: z.number().int().min(0).max(40).default(28),
    cardGap: z.number().int().min(0).max(40).default(16),
    horizontalPadding: z.number().int().min(0).max(48).default(24),
    backgroundColor: z.string().regex(/^#[0-9a-f]{6}$/i).default('#f8f9fc'),
    cardColor: z.string().regex(/^#[0-9a-f]{6}$/i).default('#e4e5ea'),
    activeCardColor: z.string().regex(/^#[0-9a-f]{6}$/i).default('#eaf1fd'),
    accentColor: z.string().regex(/^#[0-9a-f]{6}$/i).default('#8ab4f8'),
    textColor: z.string().regex(/^#[0-9a-f]{6}$/i).default('#202124'),
    searchBackgroundColor: z.string().regex(/^#[0-9a-f]{6}$/i).default('#e9e9ef'),
  }),
  z.object({
    type: z.literal('new-tab'),
    shortcuts: z.array(shortcutSchema).max(20).default([]),
    discover: z.array(discoverCardSchema).max(30).default([]),
  }),
  z.object({
    type: z.literal('search-entry'),
    history: z.array(z.string().max(300)).max(50).default([]),
  }),
  z.object({
    type: z.literal('live-search-autocomplete'),
    query: z.string().max(500).default(''),
    suggestions: z.array(z.string().max(300)).max(50).default([]),
  }),
  z.object({
    type: z.literal('search-home'),
    query: z.string().max(500).default(''),
    suggestions: z.array(z.string().max(300)).max(10).default([]),
  }),
  z.object({
    type: z.literal('incognito'),
    heading: z.string().max(120).default("You've gone incognito"),
    description: z.string().max(500).default('Browse privately on this device.'),
    details: z.array(z.string().max(500)).max(5).default([]),
  }),
  z.object({
    type: z.literal('search-results'),
    query: z.string().trim().min(1).max(500),
    activeCategory: z.enum(['AI Mode', 'All', 'Images', 'News', 'Forums', 'Videos', 'Short videos', 'Shopping', 'Maps', 'Books']).default('All'),
    aiOverview: z.object({
      enabled: z.boolean().default(true),
      answer: z.string().max(10_000).default(''),
      expanded: z.boolean().default(false),
      sources: z.array(z.object({ name: z.string().max(120), url: z.string().max(2_000) })).max(20).default([]),
    }).default({ enabled: true, answer: '', expanded: false, sources: [] }),
    results: z.array(searchResultSchema).max(50).default([]),
    sections: z.array(z.object({
      id: z.string().trim().min(1).max(80),
      type: z.enum(['people-also-ask','images','videos','related-searches','products','featured-snippet','knowledge-panel']),
      enabled: z.boolean().default(true),
      title: z.string().max(160).default(''),
      items: z.array(z.record(z.string(), z.string().max(5_000_000))).max(30).default([]),
    })).max(20).default([]),
  }),
  z.object({
    type: z.literal('image-search'),
    query: z.string().max(500).default(''),
    sponsoredProducts: z.array(imageSearchProductSchema).max(50).default([]),
    images: z.array(imageSearchResultSchema).max(100).default([]),
  }),
  z.object({
    type: z.literal('image-preview'),
    query: z.string().max(500).default(''),
    originSceneId: z.string().trim().min(1).max(80),
    returnScrollTop: z.number().int().min(0).max(1_000_000).default(0),
    returnVisibleImageCount: z.number().int().min(1).max(100).default(8),
    featured: imageSearchResultSchema,
    relatedImages: z.array(imageSearchResultSchema).max(100).default([]),
  }),
  z.object({
    type: z.literal('browser-menu'),
    items: z.array(z.object({ id: z.string().max(80), label: z.string().max(100), enabled: z.boolean().default(true), separatorAfter: z.boolean().default(false) })).max(30).default([]),
  }),
  z.object({
    type: z.literal('history'),
    entries: z.array(z.object({ id: z.string().max(80), title: z.string().max(240), url: z.string().max(2_000), visitedAt: z.string().max(80) })).max(100).default([]),
  }),
  z.object({
    type: z.literal('bookmarks'),
    entries: z.array(z.object({ id: z.string().max(80), title: z.string().max(240), url: z.string().max(2_000) })).max(100).default([]),
  }),
  websiteSceneContentSchema,
]);

const timelineTimeSchema = z.number().int().min(0).max(120_000);
const timelineTargetSchema = z.string().trim().min(1).max(256);

export const BrowserActionSchema = z.discriminatedUnion('type', [
  z.object({ id: z.string().min(1).max(80), type: z.literal('tap'), target: timelineTargetSchema, atMs: timelineTimeSchema }),
  z.object({ id: z.string().min(1).max(80), type: z.literal('type'), target: timelineTargetSchema, text: z.string().max(500), atMs: timelineTimeSchema, durationMs: timelineTimeSchema.default(0) }),
  z.object({ id: z.string().min(1).max(80), type: z.literal('wait'), atMs: timelineTimeSchema, durationMs: timelineTimeSchema.min(1) }),
  z.object({ id: z.string().min(1).max(80), type: z.literal('scroll'), target: timelineTargetSchema, atMs: timelineTimeSchema, offset: z.number().int().min(-20_000).max(20_000), durationMs: timelineTimeSchema.default(600) }),
  z.object({ id: z.string().min(1).max(80), type: z.literal('navigate'), destinationSceneId: z.string().min(1).max(80), atMs: timelineTimeSchema }),
  z.object({ id: z.string().min(1).max(80), type: z.literal('expand'), target: timelineTargetSchema, atMs: timelineTimeSchema }),
]);

export const BrowserSceneSchema = z.object({
  id: z.string().trim().min(1).max(80),
  type: sceneTypeSchema,
  title: z.string().trim().min(1).max(120),
  durationMs: z.number().int().min(500).max(120_000).default(4_000),
  menuBackgroundSceneId: z.string().trim().min(1).max(80).optional(),
  tabOverviewSourceSceneId: z.string().trim().min(1).max(80).optional(),
  menuSequenceId: z.string().trim().min(1).max(80).optional(),
  scrollBehavior: z.object({
    enabled: z.boolean().default(false),
    durationMs: z.number().int().min(1_000).max(30_000).default(10_000),
    onEnd: z.enum(['load-more', 'stop']).default('load-more'),
  }).optional(),
  content: sceneContentSchema,
  actions: z.array(BrowserActionSchema).max(100).default([]),
}).superRefine((scene, context) => {
  if (scene.type !== scene.content.type) {
    context.addIssue({ code: 'custom', path: ['content', 'type'], message: 'Scene type must match its content type.' });
  }
  const navigationActions = scene.actions.filter(action => action.type === 'navigate');
  if (navigationActions.length > 1) {
    context.addIssue({ code: 'custom', path: ['actions'], message: 'A scene can contain only one navigation cut.' });
  }
  const actionIds = new Set<string>();
  scene.actions.forEach((action, index) => {
    if (actionIds.has(action.id)) context.addIssue({ code: 'custom', path: ['actions', index, 'id'], message: 'Action IDs must be unique within a scene.' });
    actionIds.add(action.id);
    if (action.atMs > scene.durationMs) context.addIssue({ code: 'custom', path: ['actions', index, 'atMs'], message: 'Action must occur within the scene duration.' });
    if ('durationMs' in action && action.atMs + action.durationMs > scene.durationMs) {
      context.addIssue({ code: 'custom', path: ['actions', index, 'durationMs'], message: 'Action duration must finish within the scene duration.' });
    }
  });
  if (scene.scrollBehavior?.enabled && scene.scrollBehavior.durationMs > scene.durationMs) {
    context.addIssue({ code: 'custom', path: ['scrollBehavior', 'durationMs'], message: 'Scene duration must be at least as long as its enabled scroll duration.' });
  }
});

export const BrowserProjectSchema = z.object({
  id: z.string().trim().min(1).max(128),
  type: z.literal('browser'),
  version: z.literal(1),
  title: z.string().trim().min(1).max(120),
  updatedAt: z.string().min(1).max(40),
  createdAt: z.string().min(1).max(40).optional(),
  revision: z.number().int().min(0).max(1_000_000).optional(),
  origin: z.enum(['starter', 'user', 'imported', 'duplicated']).optional(),
  exportSettings: exportProjectSettingsSchema.catch(DEFAULT_BROWSER_EXPORT_PROJECT_SETTINGS),
  config: z.object({
    browser: z.literal('chrome').default('chrome'),
    device: browserDeviceSchema.default('mobile'),
    previewSize: z.enum(MOBILE_PREVIEW_SIZE_IDS).default(DEFAULT_MOBILE_PREVIEW_SIZE),
    theme: browserThemeSchema.default('light'),
    accountInitial: z.string().trim().min(1).max(2).default('C'),
    showDiscover: z.boolean().default(true),
    showDeviceFrame: z.boolean().default(true),
    tabs: z.array(z.object({ id: z.string().trim().min(1).max(80), sceneId: z.string().trim().min(1).max(80), title: z.string().trim().min(1).max(120), favicon: z.string().max(5_000_000).optional(), groupId: z.string().trim().min(1).max(80).optional(), incognito: z.boolean().optional() })).max(20).default([]),
    tabGroups: z.array(z.object({ id: z.string().trim().min(1).max(80), title: z.string().trim().min(1).max(60), color: z.enum(['grey','blue','red','yellow','green','pink','purple','cyan']).default('grey') })).max(20).default([]),
    activeTabId: z.string().optional(),
    searchSuggestions: z.array(z.string().max(300)).max(50).default([]),
  }),
  scenes: z.array(BrowserSceneSchema).min(1).max(50),
}).superRefine((project, context) => {
  const sceneIds = new Set<string>();
  project.scenes.forEach((scene, index) => {
    if (sceneIds.has(scene.id)) context.addIssue({ code: 'custom', path: ['scenes', index, 'id'], message: 'Scene IDs must be unique.' });
    sceneIds.add(scene.id);
  });
  project.scenes.forEach((scene, index) => {
    scene.actions.forEach((action, actionIndex) => {
      if (action.type === 'navigate' && !sceneIds.has(action.destinationSceneId)) {
        context.addIssue({ code: 'custom', path: ['scenes', index, 'actions', actionIndex, 'destinationSceneId'], message: 'Navigation actions must reference an existing scene.' });
      } else if (action.type === 'navigate' && action.destinationSceneId === scene.id) {
        context.addIssue({ code: 'custom', path: ['scenes', index, 'actions', actionIndex, 'destinationSceneId'], message: 'A scene cannot navigate to itself.' });
      }
    });
    if (scene.content.type === 'image-preview') {
      const originSceneId = scene.content.originSceneId;
      const originScene = project.scenes.find(candidate => candidate.id === originSceneId);
      if (!originScene) {
        context.addIssue({ code: 'custom', path: ['scenes', index, 'content', 'originSceneId'], message: 'Image preview scenes must return to an existing scene.' });
      } else if (originScene.type !== 'image-search') {
        context.addIssue({ code: 'custom', path: ['scenes', index, 'content', 'originSceneId'], message: 'Image preview scenes must return to a Google Images results scene.' });
      }
    }
  });
  const groupIds = new Set(project.config.tabGroups.map(group => group.id));
  project.config.tabs.forEach((tab, index) => {
    if (!sceneIds.has(tab.sceneId)) context.addIssue({ code: 'custom', path: ['config', 'tabs', index, 'sceneId'], message: 'Invalid tab scene.' });
    if (tab.groupId && !groupIds.has(tab.groupId)) context.addIssue({ code: 'custom', path: ['config', 'tabs', index, 'groupId'], message: 'Invalid tab group.' });
  });
});

export type BrowserProject = z.infer<typeof BrowserProjectSchema>;
export type BrowserScene = z.infer<typeof BrowserSceneSchema>;
export type BrowserAction = z.infer<typeof BrowserActionSchema>;

export function createChromeMenuSequence(
  original: BrowserScene,
  createId: () => string,
): { menuScene: BrowserScene; returnScene: BrowserScene; sequenceId: string } {
  const sequenceId = createId();
  const menuScene: BrowserScene = {
    id: createId(),
    type: 'browser-menu',
    title: 'Chrome Menu',
    durationMs: 2_500,
    actions: [],
    menuBackgroundSceneId: original.id,
    menuSequenceId: sequenceId,
    content: {
      type: 'browser-menu',
      items: [
        ['new-tab', 'New tab'], ['incognito', 'New Incognito tab'], ['tab-group', 'Add tab to new group'],
        ['history', 'History'], ['clear', 'Delete browsing data'], ['downloads', 'Downloads'],
        ['bookmarks', 'Bookmarks'], ['recent', 'Recent tabs'], ['gemini', 'Ask Gemini'],
        ['settings', 'Settings'], ['customise', 'Customise new tab page'], ['help', 'Help and feedback'],
        ['default', 'Make Chrome default'],
      ].map(([id, label]) => ({
        id, label, enabled: true,
        separatorAfter: ['tab-group', 'clear', 'recent', 'gemini', 'help'].includes(id),
      })),
    },
  };
  const returnScene: BrowserScene = {
    ...structuredClone(original),
    id: createId(),
    title: original.title + ' (After Chrome Menu)',
    menuSequenceId: sequenceId,
  };
  return { menuScene, returnScene, sequenceId };
}

export const BROWSER_PROJECTS_KEY = 'conversation-studio.browser-projects.v1';

export function createDefaultBrowserProject(
  id: string,
  now = new Date(),
  origin: 'starter' | 'user' = 'user',
): BrowserProject {
  const iso = now.toISOString();
  return {
    id,
    type: 'browser',
    version: 1,
    title: 'Untitled Google Search simulation',
    updatedAt: iso,
    createdAt: iso,
    revision: origin === 'starter' ? 0 : 1,
    origin,
    exportSettings: DEFAULT_BROWSER_EXPORT_PROJECT_SETTINGS,
    config: { browser: 'chrome', device: 'mobile', previewSize: DEFAULT_MOBILE_PREVIEW_SIZE, theme: 'light', accountInitial: 'C', showDiscover: true, showDeviceFrame: true, searchSuggestions: [], tabs: [{ id: 'tab-new-tab', sceneId: 'scene-new-tab', title: 'New Tab', incognito: false }], tabGroups: [], activeTabId: 'tab-new-tab' },
    scenes: [{
      id: 'scene-new-tab',
      type: 'new-tab',
      title: 'Chrome New Tab',
      durationMs: 4_000,
      actions: [],
      content: {
        type: 'new-tab',
        shortcuts: [
          { id: 'shortcut-youtube', title: 'YouTube', url: 'https://youtube.com' },
          { id: 'shortcut-maps', title: 'Maps', url: 'https://maps.google.com' },
          { id: 'shortcut-gmail', title: 'Gmail', url: 'https://mail.google.com' },
        ],
        discover: [
          {
            id: 'discover-featured',
            publisher: 'TechRadar',
            title: 'Next-generation battery tech pushes flagship phones past two full days',
            description: 'Silicon-carbon cells are entering mainstream smartphones with faster thermals and slimmer profiles.',
            publishedAt: '2h',
          },
          {
            id: 'discover-travel',
            publisher: 'National Geographic',
            title: 'How Seoul redesigned its riverfront transit corridors for walkable neighborhoods',
            description: 'Urban planners highlight greenways, night buses, and high-frequency rail links across the metro area.',
            publishedAt: '5h',
          },
          {
            id: 'discover-science',
            publisher: 'Nature Briefing',
            title: 'Evening light habits matter more for sleep depth than bedtime alone',
            description: 'New wearable-study findings trace melatonin timing across 18,000 participants.',
            publishedAt: '1d',
          },
        ],
      },
    }],
  };
}

export function parseBrowserProjects(raw: string | null): { projects: BrowserProject[]; skipped: boolean } {
  if (!raw) return { projects: [], skipped: false };
  try {
    const value: unknown = JSON.parse(raw);
    if (!Array.isArray(value)) return { projects: [], skipped: true };
    const projects = value.flatMap(item => {
      const parsed = BrowserProjectSchema.safeParse(item);
      return parsed.success ? [parsed.data] : [];
    });
    const unique = new Map<string, BrowserProject>();
    for (const project of projects) {
      const existing = unique.get(project.id);
      if (!existing || Date.parse(project.updatedAt) >= Date.parse(existing.updatedAt)) unique.set(project.id, project);
    }
    return { projects: [...unique.values()].sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt)), skipped: unique.size < value.length };
  } catch {
    return { projects: [], skipped: true };
  }
}


export function isUntouchedDefaultBrowserProject(project: BrowserProject): boolean {
  if (project.origin === 'starter' && (project.revision ?? 0) === 0) return true;
  if (project.origin && project.origin !== 'starter') return false;
  if (project.title !== 'Untitled Google Search simulation') return false;
  if (project.scenes.length !== 1) return false;
  const onlyScene = project.scenes[0];
  return (
    onlyScene.id === 'scene-new-tab' &&
    onlyScene.type === 'new-tab' &&
    onlyScene.title === 'Chrome New Tab' &&
    onlyScene.actions.length === 0 &&
    project.config.searchSuggestions.length === 0
  );
}

export function mergeBrowserProjects(
  localProjects: readonly BrowserProject[],
  cloudProjects: readonly BrowserProject[],
): { projects: BrowserProject[]; pending: BrowserProject[] } {
  const merged = new Map<string, BrowserProject>();
  for (const project of cloudProjects) merged.set(project.id, project);
  for (const localProject of localProjects) {
    const cloudProject = merged.get(localProject.id);
    if (!cloudProject && cloudProjects.length > 0 && isUntouchedDefaultBrowserProject(localProject)) {
      continue;
    }
    if (!cloudProject || Date.parse(localProject.updatedAt) > Date.parse(cloudProject.updatedAt)) {
      merged.set(localProject.id, localProject);
    }
  }
  const projects = [...merged.values()].sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt));
  const pending = projects.filter(project => {
    const cloudProject = cloudProjects.find(candidate => candidate.id === project.id);
    if (!cloudProject && isUntouchedDefaultBrowserProject(project)) return false;
    return !cloudProject || Date.parse(project.updatedAt) > Date.parse(cloudProject.updatedAt);
  });
  return { projects, pending };
}

/**
 * Combines scene-specific autocomplete entries with browser-wide suggestions.
 * The authored strings remain the source of truth; the live query only affects
 * relevance and how many suggestions are surfaced as typing progresses.
 */
export function getAutocompleteSuggestions(
  sceneSuggestions: string[],
  browserSuggestions: string[],
): string[] {
  return [...new Set([...sceneSuggestions, ...browserSuggestions].map(item => item.trim()).filter(Boolean))];
}

/**
 * Selects a deterministic, query-aware subset for the live autocomplete scene.
 * Results are progressively revealed as the query grows, briefly contract at
 * word boundaries, and reorder according to the words currently being typed.
 * Keeping this pure makes preview and exported playback frame-stable.
 */
export function getLiveAutocompleteSuggestions(
  query: string,
  sceneSuggestions: string[],
  browserSuggestions: string[],
): string[] {
  const normalizedQuery = query.trim().toLocaleLowerCase();
  if (!normalizedQuery) return [];

  const candidates = getAutocompleteSuggestions(sceneSuggestions, browserSuggestions);
  if (!candidates.length) return [];

  const queryTokens = normalizedQuery.split(/\s+/).filter(token => token.length > 1);
  const ranked = candidates.map((suggestion, index) => {
    const normalizedSuggestion = suggestion.toLocaleLowerCase();
    const suggestionTokens = new Set(normalizedSuggestion.split(/[^\p{L}\p{N}]+/u).filter(Boolean));
    const matchedTokens = queryTokens.reduce((total, token) => total + (suggestionTokens.has(token) || normalizedSuggestion.includes(token) ? 1 : 0), 0);
    const score = matchedTokens * 5
      + (normalizedSuggestion.startsWith(normalizedQuery) ? 12 : 0)
      + (normalizedSuggestion.includes(normalizedQuery) ? 7 : 0);
    return { suggestion, index, score };
  });

  // A trailing space signals the start of a new word: keep the list compact
  // for that beat, then let additional candidates appear as the next word grows.
  const length = normalizedQuery.length;
  const wordCount = queryTokens.length;
  let visibleCount = Math.min(4, Math.max(1, 1 + Math.floor(length / 9) + (wordCount >= 3 ? 1 : 0)));
  if (/\s$/.test(query) && visibleCount > 1) visibleCount -= 1;

  ranked.sort((left, right) => right.score - left.score || left.index - right.index);
  return ranked.slice(0, Math.min(visibleCount, ranked.length)).map(item => item.suggestion);
}

/**
 * Reveals a query progressively during a live-autocomplete scene.
 * The small start delay and deterministic cadence variation make the typing
 * feel human without introducing random playback that changes between renders.
 */
export function getTypewriterVisibleText(value: string, elapsedMs: number): string {
  if (!value || !Number.isFinite(elapsedMs) || elapsedMs <= 0) return '';

  let elapsed = 160;
  let visible = '';
  let characterIndex = 0;

  for (const character of value) {
    const isWhitespace = /\s/.test(character);
    const isPunctuation = /[.,!?;:]/.test(character);
    const cadenceVariation = (characterIndex % 4) * 5;
    elapsed += isWhitespace ? 38 : 62 + cadenceVariation;
    if (isPunctuation) elapsed += 155;
    if (elapsedMs < elapsed) break;

    visible += character;
    characterIndex += 1;
  }

  return visible;
}
