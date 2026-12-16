import { DEFAULT_MOBILE_PREVIEW_SIZE } from './deviceProfiles';
import { DEFAULT_BROWSER_EXPORT_PROJECT_SETTINGS } from './exportProjectDefaults';
import assert from 'node:assert/strict';
import test from 'node:test';
import { createDefaultWebsiteContent } from './websiteScene';
import {
  BrowserProjectSchema,
  createDefaultBrowserProject,
  parseBrowserProjects,
  mergeBrowserProjects,
  getAutocompleteSuggestions,
  getLiveAutocompleteSuggestions,
  getTypewriterVisibleText,
  createChromeMenuSequence,
} from './browserProject';

test('creates a valid Chrome mobile new-tab project', () => {
  const project = createDefaultBrowserProject('browser-project-1', new Date('2026-12-06T09:00:00.000Z'));
  const parsed = BrowserProjectSchema.safeParse(project);
  assert.equal(parsed.success, true);
  assert.equal(project.type, 'browser');
  assert.equal(project.config.device, 'mobile');
  assert.equal(project.config.previewSize, DEFAULT_MOBILE_PREVIEW_SIZE);
  assert.equal(project.scenes[0].type, 'new-tab');
  assert.equal(project.exportSettings.ratio, '9:20');
});

test('restores default export settings for legacy browser projects', () => {
  const project = createDefaultBrowserProject('legacy-export-settings');
  const { exportSettings: _exportSettings, ...legacyProject } = project;
  const parsed = BrowserProjectSchema.safeParse(legacyProject);
  assert.equal(parsed.success, true);
  if (parsed.success) assert.deepEqual(parsed.data.exportSettings, DEFAULT_BROWSER_EXPORT_PROJECT_SETTINGS);
});

test('round-trips per-project browser export settings without affecting its scenes', () => {
  const project = createDefaultBrowserProject('browser-export-settings');
  project.exportSettings = {
    ...project.exportSettings,
    ratio: '1:1',
    composition: { ...project.exportSettings.composition, layoutMode: 'side-ad' },
  };
  const parsed = BrowserProjectSchema.safeParse(project);
  assert.equal(parsed.success, true);
  if (parsed.success) {
    assert.equal(parsed.data.exportSettings.ratio, '1:1');
    assert.equal(parsed.data.exportSettings.composition.layoutMode, 'side-ad');
    assert.equal(parsed.data.scenes[0].type, 'new-tab');
  }
});

test('defaults old browser projects to Standard when no generic preview size was saved', () => {
  const project = createDefaultBrowserProject('legacy-preview-selection');
  const { previewSize: _previewSize, ...savedBeforePreviewSizes } = project.config;
  const legacyConfig = { ...savedBeforePreviewSizes, deviceModel: 'pixel-9' };
  const parsed = BrowserProjectSchema.safeParse({ ...project, config: legacyConfig });
  assert.equal(parsed.success, true);
  if (parsed.success) assert.equal(parsed.data.config.previewSize, 'standard');
});

test('keeps legacy website scenes readable and supplies safe template defaults', () => {
  const project = createDefaultBrowserProject('legacy-website');
  const legacyWebsite = {
    id: 'legacy-site',
    type: 'website',
    title: 'Legacy website page',
    durationMs: 8_000,
    actions: [],
    content: {
      type: 'website',
      title: 'Legacy page',
      url: 'https://example.com/legacy',
      body: 'Legacy website content stays intact.',
    },
  };
  const parsed = BrowserProjectSchema.safeParse({
    ...project,
    scenes: [...project.scenes, legacyWebsite],
  });
  assert.equal(parsed.success, true);
  if (parsed.success) {
    const website = parsed.data.scenes.find(scene => scene.id === 'legacy-site');
    assert.ok(website?.content.type === 'website');
    if (website?.content.type === 'website') {
      assert.equal(website.content.template, 'news-article');
      assert.equal(website.content.siteName, 'Example website');
      assert.equal(website.content.body, 'Legacy website content stays intact.');
      assert.deepEqual(website.content.sections, []);
      assert.deepEqual(website.content.navigation, []);
    }
  }
});

test('validates template-driven website sections, uploaded assets and editable navigation', () => {
  const project = createDefaultBrowserProject('templated-website');
  const content = createDefaultWebsiteContent('medication-detail');
  content.url = 'https://www.goodrx.com/furosemide';
  content.sections.push({
    id: 'test-tabs',
    type: 'tabs',
    enabled: true,
    eyebrow: '',
    title: 'Medication information',
    subtitle: '',
    body: '',
    buttonLabel: '',
    buttonUrl: '',
    backgroundColor: '#ffffff',
    textColor: '#202124',
    items: [
      { id: 'drug-info', title: 'Drug Info', description: 'Medication information', price: '', label: '', meta: '', url: '' },
      { id: 'side-effects', title: 'Side Effects', description: 'Side-effect information', price: '', label: '', meta: '', url: '' },
    ],
  });
  content.navigation[0].url = 'https://www.goodrx.com/';
  project.scenes.push({
    id: 'medication-website',
    type: 'website',
    title: 'Furosemide prices',
    durationMs: 12_000,
    scrollBehavior: { enabled: true, durationMs: 10_000, onEnd: 'stop' },
    actions: [],
    content,
  });

  const parsed = BrowserProjectSchema.safeParse(project);
  assert.equal(parsed.success, true);
  if (parsed.success) {
    const website = parsed.data.scenes.find(scene => scene.id === 'medication-website');
    assert.ok(website?.content.type === 'website');
    if (website?.content.type === 'website') {
      assert.equal(website.content.template, 'medication-detail');
      assert.equal(website.content.sections.some(section => section.type === 'tabs'), true);
      assert.equal(website.content.navigation[0].url, 'https://www.goodrx.com/');
      assert.equal(website.content.primaryColor, '#2d7a23');
    }
  }
});

test('creates schema-valid starter content for all nine website templates', () => {
  const templates = [
    'news-article',
    'healthcare-home',
    'medication-detail',
    'ecommerce-home',
    'news-home',
    'saas-landing',
    'blog-editorial',
    'business-services',
    'shopping-product',
  ] as const;
  const project = createDefaultBrowserProject('all-website-templates');
  const scenes = templates.map((template, index) => ({
    id: 'website-template-' + index,
    type: 'website' as const,
    title: template,
    durationMs: 4_000,
    actions: [],
    content: createDefaultWebsiteContent(template),
  }));
  const parsed = BrowserProjectSchema.safeParse({
    ...project,
    scenes: [...project.scenes, ...scenes],
  });

  assert.equal(parsed.success, true);
  assert.equal(scenes.length, 9);
  assert.ok(scenes.every(scene => scene.content.sections.length > 0));
  assert.deepEqual(scenes.map(scene => scene.content.template), templates);
});

test('rejects invalid website section colours', () => {
  const project = createDefaultBrowserProject('invalid-website-theme');
  const content = createDefaultWebsiteContent('news-article');
  content.sections[0].backgroundColor = 'url(javascript:alert(1))';
  project.scenes.push({
    id: 'unsafe-website',
    type: 'website',
    title: 'Unsafe website',
    durationMs: 4_000,
    actions: [],
    content,
  });
  assert.equal(BrowserProjectSchema.safeParse(project).success, false);

  const unknownTemplate = {
    ...createDefaultWebsiteContent('news-article'),
    template: 'unknown-template',
  };
  const baseProject = createDefaultBrowserProject('unknown-website-template');
  const invalidTemplateProject = {
    ...baseProject,
    scenes: [...baseProject.scenes, {
      id: 'unknown-template-page',
      type: 'website',
      title: 'Unknown template',
      durationMs: 4_000,
      actions: [],
      content: unknownTemplate,
    }],
  };
  assert.equal(BrowserProjectSchema.safeParse(invalidTemplateProject).success, false);
});



test('validates timed scene scrolling and preserves legacy scenes without scroll settings', () => {
  const project = createDefaultBrowserProject('timed-scrolling');
  const legacyScene = project.scenes[0];
  assert.equal(BrowserProjectSchema.safeParse(project).success, true);
  assert.equal('scrollBehavior' in legacyScene, false);

  project.scenes.push({
    id: 'scroll-results',
    type: 'search-results',
    title: 'Scrollable search results',
    durationMs: 12_000,
    scrollBehavior: { enabled: true, durationMs: 10_000, onEnd: 'load-more' },
    actions: [],
    content: {
      type: 'search-results',
      query: 'test query',
      activeCategory: 'All',
      aiOverview: { enabled: false, answer: '', expanded: false, sources: [] },
      results: [],
      sections: [],
    },
  });
  assert.equal(BrowserProjectSchema.safeParse(project).success, true);

  const invalidProject = {
    ...project,
    scenes: project.scenes.map(scene => scene.id === 'scroll-results'
      ? { ...scene, scrollBehavior: { enabled: true, durationMs: 500, onEnd: 'load-more' } }
      : scene),
  };
  assert.equal(BrowserProjectSchema.safeParse(invalidProject).success, false);

  const scrollOutlivesScene = {
    ...project,
    scenes: project.scenes.map(scene => scene.id === 'scroll-results'
      ? { ...scene, durationMs: 8_000 }
      : scene),
  };
  assert.equal(BrowserProjectSchema.safeParse(scrollOutlivesScene).success, false);
});

test('validates editable search results and AI Overview content', () => {
  const project = createDefaultBrowserProject('browser-project-2');
  project.scenes.push({
    id: 'results',
    type: 'search-results',
    title: 'Search results',
    durationMs: 8_000,
    actions: [],
    content: {
      type: 'search-results',
      query: 'population of South Korea',
      activeCategory: 'All',
      aiOverview: {
        enabled: true,
        answer: 'South Korea has a population of roughly 51.6 million.',
        expanded: false,
        sources: [{ name: 'Worldometer', url: 'https://www.worldometers.info/' }],
      },
      results: [{
        id: 'result-1',
        siteName: 'Worldometer',
        url: 'https://www.worldometers.info/',
        title: 'South Korea Population',
        snippet: 'Population estimates and demographic data.',
        sponsored: false,
      }],
      sections: [],
    },
  });
  assert.equal(BrowserProjectSchema.safeParse(project).success, true);
});

test('validates configurable, ordered rich search result sections', () => {
  const project = createDefaultBrowserProject('rich-serp');
  project.scenes.push({
    id: 'rich-results',
    type: 'search-results',
    title: 'Rich search results',
    durationMs: 8_000,
    actions: [],
    content: {
      type: 'search-results',
      query: 'magnesium glycinate',
      activeCategory: 'All',
      aiOverview: { enabled: true, answer: '', expanded: false, sources: [] },
      results: [],
      sections: [
        { id: 'paa', type: 'people-also-ask', enabled: true, title: 'People also ask', items: [{ question: 'What is it?', answer: 'A magnesium supplement.' }] },
        { id: 'images', type: 'images', enabled: false, title: 'Images', items: [{ title: 'Bottle', image: 'https://example.com/image.jpg' }] },
        { id: 'videos', type: 'videos', enabled: true, title: 'Short videos', items: [{ title: 'Explainer', thumbnail: 'https://example.com/video.jpg', duration: '0:18' }] },
        { id: 'related', type: 'related-searches', enabled: true, title: 'Related searches', items: [{ query: 'magnesium glycinate benefits' }] },
        { id: 'products', type: 'products', enabled: true, title: 'Products', items: [{ title: 'Capsules', price: '$12' }] },
        { id: 'featured', type: 'featured-snippet', enabled: true, title: 'Featured snippet', items: [{ heading: 'What is it?', text: 'A form of magnesium.' }] },
        { id: 'knowledge', type: 'knowledge-panel', enabled: true, title: 'Knowledge panel', items: [{ heading: 'Magnesium glycinate', description: 'Supplement form' }] },
      ],
    },
  });
  const parsed = BrowserProjectSchema.safeParse(project);
  assert.equal(parsed.success, true);
  if (parsed.success) {
    const rich = parsed.data.scenes.find(item => item.id === 'rich-results');
    assert.ok(rich?.content.type === 'search-results');
    if (rich?.content.type === 'search-results') {
      assert.deepEqual(rich.content.sections.map(section => section.id), ['paa', 'images', 'videos', 'related', 'products', 'featured', 'knowledge']);
      assert.equal(rich.content.sections[1].enabled, false);
    }
  }
});

test('validates an editable dedicated Google Images scene', () => {
  const project = createDefaultBrowserProject('google-images');
  project.scenes.push({
    id: 'image-search-1',
    type: 'image-search',
    title: 'Images: magnesium glycinate',
    durationMs: 8_000,
    actions: [],
    content: {
      type: 'image-search',
      query: 'magnesium glycinate',
      sponsoredProducts: [{
        id: 'product-1',
        title: "Nature's Field Magnesium Glycinate",
        image: 'users/test-user/image-1.jpg',
        price: '₦33,200.00',
        merchant: 'Apex Pharmalabs',
        shopUrl: 'https://example.com/product',
      }],
      images: [{
        id: 'image-1',
        title: 'Magnesium glycinate bottle',
        source: 'Amazon.com',
        url: 'https://example.com/image',
        image: 'users/test-user/image-2.jpg',
        saved: true,
      }],
    },
  });
  const parsed = BrowserProjectSchema.safeParse(project);
  assert.equal(parsed.success, true);
  if (parsed.success) {
    const images = parsed.data.scenes.find(item => item.id === 'image-search-1');
    assert.ok(images?.content.type === 'image-search');
    if (images?.content.type === 'image-search') {
      assert.equal(images.content.query, 'magnesium glycinate');
      assert.equal(images.content.sponsoredProducts[0].merchant, 'Apex Pharmalabs');
      assert.equal(images.content.images[0].saved, true);
    }
  }
});

test('validates an individual Google Images preview scene and its return destination', () => {
  const project = createDefaultBrowserProject('image-preview');
  project.scenes.push({
    id: 'images-results',
    type: 'image-search',
    title: 'Images: magnesium glycinate',
    durationMs: 10_000,
    scrollBehavior: { enabled: true, durationMs: 10_000, onEnd: 'load-more' },
    actions: [],
    content: {
      type: 'image-search',
      query: 'magnesium glycinate',
      sponsoredProducts: [],
      images: [
        { id: 'image-featured', title: 'Magnesium glycinate bottle', source: 'Passion Health Primary Care', url: 'https://example.com/article', image: 'https://example.com/image.jpg', favicon: 'https://example.com/favicon.ico', saved: false },
        { id: 'image-related', title: 'Related magnesium image', source: 'Another publisher', url: 'https://example.org/page', image: 'https://example.org/image.jpg', saved: true },
      ],
    },
  });
  project.scenes.push({
    id: 'image-preview-1',
    type: 'image-preview',
    title: 'Magnesium glycinate bottle',
    durationMs: 8_000,
    actions: [],
    content: {
      type: 'image-preview',
      query: 'magnesium glycinate',
      originSceneId: 'images-results',
      returnScrollTop: 420,
      returnVisibleImageCount: 24,
      featured: {
        id: 'image-featured',
        title: 'Magnesium glycinate bottle',
        source: 'Passion Health Primary Care',
        url: 'https://example.com/article',
        image: 'https://example.com/image.jpg',
        favicon: 'https://example.com/favicon.ico',
        saved: false,
      },
      relatedImages: [{
        id: 'image-related',
        title: 'Related magnesium image',
        source: 'Another publisher',
        url: 'https://example.org/page',
        image: 'https://example.org/image.jpg',
        saved: true,
      }],
    },
  });
  const parsed = BrowserProjectSchema.safeParse(project);
  assert.equal(parsed.success, true);
  if (parsed.success) {
    const preview = parsed.data.scenes.find(item => item.id === 'image-preview-1');
    assert.ok(preview?.content.type === 'image-preview');
    if (preview?.content.type === 'image-preview') {
      assert.equal(preview.content.originSceneId, 'images-results');
      assert.equal(preview.content.returnScrollTop, 420);
      assert.equal(preview.content.returnVisibleImageCount, 24);
      assert.equal(preview.content.featured.favicon, 'https://example.com/favicon.ico');
      assert.equal(preview.content.relatedImages[0].saved, true);
    }
  }

  const invalid = {
    ...project,
    scenes: project.scenes.map(item => item.id === 'image-preview-1' && item.content.type === 'image-preview'
      ? { ...item, content: { ...item.content, originSceneId: 'missing-images-scene' } }
      : item),
  };
  assert.equal(BrowserProjectSchema.safeParse(invalid).success, false);

  const unrelatedOrigin = {
    ...project,
    scenes: project.scenes.map(item => item.id === 'image-preview-1' && item.content.type === 'image-preview'
      ? { ...item, content: { ...item.content, originSceneId: 'scene-new-tab' } }
      : item),
  };
  assert.equal(BrowserProjectSchema.safeParse(unrelatedOrigin).success, false);
});

test('persists uploaded image data in configurable SERP image modules', () => {
  const project = createDefaultBrowserProject('local-image-uploads');
  project.scenes.push({
    id: 'local-image-results',
    type: 'search-results',
    title: 'Local image uploads',
    durationMs: 8_000,
    actions: [],
    content: {
      type: 'search-results',
      query: 'magnesium glycinate',
      activeCategory: 'All',
      aiOverview: { enabled: false, answer: '', expanded: false, sources: [] },
      results: [],
      sections: [{
        id: 'images-module',
        type: 'images',
        enabled: true,
        title: 'Images',
        items: [{ title: 'Uploaded bottle image', image: 'data:image/webp;base64,' + 'A'.repeat(6_000), source: 'Local upload' }],
      }],
    },
  });
  const parsed = BrowserProjectSchema.safeParse(project);
  assert.equal(parsed.success, true);
  if (parsed.success) {
    const scene = parsed.data.scenes.find(item => item.id === 'local-image-results');
    assert.ok(scene?.content.type === 'search-results');
    if (scene?.content.type === 'search-results') {
      assert.equal(scene.content.sections[0].items[0].source, 'Local upload');
      assert.ok(scene.content.sections[0].items[0].image.length > 5_000);
    }
  }
});

test('validates a dedicated live search autocomplete scene', () => {
  const project = createDefaultBrowserProject('live-autocomplete');
  project.scenes.push({
    id: 'live-autocomplete-scene',
    type: 'live-search-autocomplete',
    title: 'Live Search Autocomplete: wea',
    durationMs: 4_000,
    actions: [],
    content: {
      type: 'live-search-autocomplete',
      query: 'wea',
      suggestions: ['weather today', 'weather tomorrow'],
    },
  });
  assert.equal(BrowserProjectSchema.safeParse(project).success, true);
});

test('live autocomplete progressively reveals and ranks authored suggestions from the typed query', () => {
  const suggestions = [
    'Peter Obi urges his supporters to have a 24hrs silence for Jos murders',
    'Peter Obi 2027 presidential campaign',
    'New autocomplete suggestion',
    '2027 Nigerian presidential election candidates',
  ];

  assert.deepEqual(
    getLiveAutocompleteSuggestions('P', suggestions, []),
    ['Peter Obi urges his supporters to have a 24hrs silence for Jos murders'],
  );
  assert.equal(getLiveAutocompleteSuggestions('Peter Obi 2027', suggestions, []).length, 3);
  assert.equal(getLiveAutocompleteSuggestions('Peter Obi ', suggestions, []).length, 1);
  assert.equal(getLiveAutocompleteSuggestions('', suggestions, []).length, 0);
});

test('live autocomplete merges duplicate browser suggestions without changing authored values', () => {
  assert.deepEqual(
    getLiveAutocompleteSuggestions('weather tomorrow', ['weather tomorrow', 'weather today'], ['weather tomorrow', 'weather in Lagos']),
    ['weather tomorrow', 'weather today'],
  );
});

test('persists editable autocomplete suggestions in their authored order', () => {
  const project = createDefaultBrowserProject('editable-autocomplete');
  project.scenes.push({
    id: 'autocomplete-editable',
    type: 'live-search-autocomplete',
    title: 'Live Search Autocomplete',
    durationMs: 4_000,
    actions: [],
    content: {
      type: 'live-search-autocomplete',
      query: 'wea',
      suggestions: ['weather tomorrow', 'weather today', 'weather in Lagos'],
    },
  });
  const parsed = BrowserProjectSchema.safeParse(project);
  assert.equal(parsed.success, true);
  if (parsed.success) {
    const scene = parsed.data.scenes.find(item => item.id === 'autocomplete-editable');
    assert.ok(scene);
    if (scene?.content.type === 'live-search-autocomplete') {
      assert.deepEqual(scene.content.suggestions, ['weather tomorrow', 'weather today', 'weather in Lagos']);
    }
  }
});

test('rejects mismatched scene content discriminators', () => {
  const project = createDefaultBrowserProject('browser-project-3');
  project.scenes[0] = {
    ...project.scenes[0],
    content: { type: 'search-home', query: 'test', suggestions: [] },
  } as typeof project.scenes[number];
  assert.equal(BrowserProjectSchema.safeParse(project).success, false);
});

test('rejects duplicate scene IDs and invalid navigation targets', () => {
  const project = createDefaultBrowserProject('browser-project-4');
  project.scenes.push({ ...project.scenes[0], id: project.scenes[0].id });
  assert.equal(BrowserProjectSchema.safeParse(project).success, false);

  const other = createDefaultBrowserProject('browser-project-5');
  other.scenes[0].actions.push({
    id: 'navigate-1',
    type: 'navigate',
    destinationSceneId: 'missing-scene',
    atMs: 500,
  });
  assert.equal(BrowserProjectSchema.safeParse(other).success, false);
});

test('validates the frame-timed interaction action timeline and one navigation cut per scene', () => {
  const project = createDefaultBrowserProject('frame-timed-actions');
  const source = project.scenes[0];
  const destination = structuredClone(source);
  destination.id = 'destination-scene';
  destination.title = 'Destination page';
  project.scenes.push(destination);
  source.durationMs = 4_000;
  source.actions = [
    { id: 'tap-search', type: 'tap', target: '.chrome-search-pill input', atMs: 0 },
    { id: 'type-query', type: 'type', target: '.chrome-search-entry-bar input', text: 'hello world', atMs: 250, durationMs: 750 },
    { id: 'scroll-page', type: 'scroll', target: '.chrome-screen', offset: 500, atMs: 1_000, durationMs: 1_000 },
    { id: 'wait', type: 'wait', atMs: 2_200, durationMs: 300 },
    { id: 'expand', type: 'expand', target: 'details', atMs: 2_600 },
    { id: 'navigate', type: 'navigate', destinationSceneId: destination.id, atMs: 3_500 },
  ];
  assert.equal(BrowserProjectSchema.safeParse(project).success, true);

  const overlong = structuredClone(project);
  const typeAction = overlong.scenes[0].actions.find(action => action.type === 'type');
  if (typeAction?.type === 'type') typeAction.durationMs = 4_000;
  assert.equal(BrowserProjectSchema.safeParse(overlong).success, false);

  const multipleNavigations = structuredClone(project);
  multipleNavigations.scenes[0].actions.push({
    id: 'second-navigation',
    type: 'navigate',
    destinationSceneId: destination.id,
    atMs: 3_750,
  });
  assert.equal(BrowserProjectSchema.safeParse(multipleNavigations).success, false);
});

test('rejects duplicate action IDs and actions outside the scene duration', () => {
  const project = createDefaultBrowserProject('browser-project-6');
  project.scenes[0].actions = [
    { id: 'tap-1', type: 'tap', target: 'search-field', atMs: 500 },
    { id: 'tap-1', type: 'tap', target: 'lens-button', atMs: 5_000 },
  ];
  assert.equal(BrowserProjectSchema.safeParse(project).success, false);
});

test('parses, deduplicates and sorts saved browser projects', () => {
  const older = createDefaultBrowserProject('same-id', new Date('2026-12-01T00:00:00.000Z'));
  const newer = { ...older, title: 'Updated browser project', updatedAt: '2026-12-05T00:00:00.000Z' };
  const second = createDefaultBrowserProject('second-id', new Date('2026-12-04T00:00:00.000Z'));
  const result = parseBrowserProjects(JSON.stringify([older, newer, second, { broken: true }]));
  assert.equal(result.projects.length, 2);
  assert.equal(result.projects[0].title, 'Updated browser project');
  assert.equal(result.projects[1].id, 'second-id');
  assert.equal(result.skipped, true);
});

test('handles empty, malformed and non-array browser project storage', () => {
  assert.deepEqual(parseBrowserProjects(null), { projects: [], skipped: false });
  assert.deepEqual(parseBrowserProjects('{broken'), { projects: [], skipped: true });
  assert.deepEqual(parseBrowserProjects('{}'), { projects: [], skipped: true });
});


test('merges browser projects by newest update and marks only local-newer records for upload', () => {
  const localNewer = createDefaultBrowserProject('shared', new Date('2026-12-06T10:00:00.000Z'));
  const localOnly = createDefaultBrowserProject('local-only', new Date('2026-12-06T09:00:00.000Z'));
  const cloudOlder = { ...createDefaultBrowserProject('shared', new Date('2026-12-05T10:00:00.000Z')), title: 'Cloud older' };
  const cloudOnly = createDefaultBrowserProject('cloud-only', new Date('2026-12-04T10:00:00.000Z'));
  const result = mergeBrowserProjects([localNewer, localOnly], [cloudOlder, cloudOnly]);
  assert.equal(result.projects.length, 3);
  assert.equal(result.projects[0].title, localNewer.title);
  assert.deepEqual(result.pending.map(project => project.id).sort(), ['local-only', 'shared']);
});

test('does not upload an unchanged or newer cloud browser project', () => {
  const local = createDefaultBrowserProject('same', new Date('2026-12-05T10:00:00.000Z'));
  const cloud = { ...local, title: 'Cloud latest', updatedAt: '2026-12-06T10:00:00.000Z' };
  const result = mergeBrowserProjects([local], [cloud]);
  assert.equal(result.projects[0].title, 'Cloud latest');
  assert.equal(result.pending.length, 0);
});

test('keeps New Tab shortcuts and Discover stories editable and valid', () => {
  const project = createDefaultBrowserProject('new-tab-content');
  const content = project.scenes[0].content;
  assert.equal(content.type, 'new-tab');
  if (content.type !== 'new-tab') return;
  assert.ok(content.shortcuts.length > 0);
  assert.ok(content.discover.length > 0);
  content.shortcuts[0].title = 'Research';
  content.shortcuts[0].url = 'https://example.com/research';
  content.shortcuts[0].icon = 'https://example.com/favicon.ico';
  content.discover[0].title = 'A creator-authored story';
  assert.equal(BrowserProjectSchema.safeParse(project).success, true);
});

test('validates a simulated Incognito browser scene', () => {
  const project = createDefaultBrowserProject('incognito-scene');
  const incognito = {
    id: 'incognito-scene-id', type: 'incognito', title: 'Incognito tab', durationMs: 4_000, actions: [],
    content: { type: 'incognito', heading: "You've gone incognito", description: 'Browse privately on this device.', details: ['History is not saved.'] },
  };
  project.scenes.push(incognito as typeof project.scenes[number]);
  assert.equal(BrowserProjectSchema.safeParse(project).success, true);
});

test('persists the default Chrome tab and validates tab group references', () => {
  const project = createDefaultBrowserProject('tabs-and-groups');
  assert.equal(project.config.tabs.length, 1);
  assert.equal(project.config.activeTabId, project.config.tabs[0].id);
  const invalid = { ...project, config: { ...project.config, tabs: [{ ...project.config.tabs[0], groupId: 'missing-group' }] } };
  assert.equal(BrowserProjectSchema.safeParse(invalid).success, false);
  const valid = { ...project, config: { ...project.config, tabGroups: [{ id: 'group-1', title: 'Research', color: 'blue' as const }], tabs: [{ ...project.config.tabs[0], groupId: 'group-1' }] } };
  assert.equal(BrowserProjectSchema.safeParse(valid).success, true);
});


test('shows all configured autocomplete suggestions without matching the typed query', () => {
  assert.deepEqual(
    getAutocompleteSuggestions(
      ['weather today', 'latest technology news', '   '],
      ['population of South Korea', 'weather forecast'],
    ),
    ['weather today', 'latest technology news', 'population of South Korea', 'weather forecast'],
  );
});

test('keeps autocomplete suggestions independent from arbitrary user-entered text', () => {
  const suggestions = ['weather today', 'latest technology news'];
  assert.deepEqual(getAutocompleteSuggestions(suggestions, []), suggestions);
  assert.deepEqual(getAutocompleteSuggestions(suggestions, ['population of South Korea']), [
    'weather today',
    'latest technology news',
    'population of South Korea',
  ]);
});

test('reveals live autocomplete queries progressively with a stable typewriter cadence', () => {
  const query = 'weather in Lagos!';

  assert.equal(getTypewriterVisibleText(query, 0), '');
  const early = getTypewriterVisibleText(query, 650);
  const later = getTypewriterVisibleText(query, 1_100);

  assert.ok(early.length > 0);
  assert.ok(early.length < query.length);
  assert.ok(later.length >= early.length);
  assert.ok(later.startsWith(early));
  assert.equal(getTypewriterVisibleText(query, 10_000), query);
  assert.equal(getTypewriterVisibleText(query, Number.NaN), '');
});


test('creates a timed Chrome menu scene followed by an exact independent scene duplicate', () => {
  const project = createDefaultBrowserProject('chrome-menu-sequence');
  const original = project.scenes[0];
  const originalSnapshot = structuredClone(original);
  let nextId = 0;
  const sequence = createChromeMenuSequence(original, () => 'menu-test-' + (++nextId));

  assert.equal(sequence.menuScene.type, 'browser-menu');
  assert.equal(sequence.menuScene.durationMs, 2_500);
  assert.equal(sequence.menuScene.menuBackgroundSceneId, original.id);
  assert.equal(sequence.menuScene.menuSequenceId, sequence.sequenceId);
  assert.equal(sequence.returnScene.menuSequenceId, sequence.sequenceId);
  assert.notEqual(sequence.returnScene.id, original.id);
  assert.equal(sequence.returnScene.title, original.title + ' (After Chrome Menu)');
  assert.deepEqual(sequence.returnScene.content, original.content);
  assert.deepEqual(sequence.returnScene.actions, original.actions);
  assert.deepEqual(original, originalSnapshot);

  project.scenes.splice(1, 0, sequence.menuScene, sequence.returnScene);
  assert.equal(BrowserProjectSchema.safeParse(project).success, true);
});

test('allows legacy scenes without Chrome menu transition metadata', () => {
  const project = createDefaultBrowserProject('legacy-scenes-without-menu-metadata');
  assert.equal(BrowserProjectSchema.safeParse(project).success, true);
});


test('Tab Overview supports extensive editable content settings and backward-compatible defaults', () => {
  const project = createDefaultBrowserProject('tab-overview-editable-settings');
  project.scenes.push({
    id: 'tab-overview-editable',
    type: 'tab-overview',
    title: 'Custom tab overview',
    durationMs: 4_000,
    actions: [],
    content: { type: 'tab-overview' },
  } as typeof project.scenes[number]);

  const parsed = BrowserProjectSchema.safeParse(project);
  assert.equal(parsed.success, true);
  if (parsed.success) {
    const overview = parsed.data.scenes.find(item => item.id === 'tab-overview-editable');
    assert.ok(overview);
    if (overview?.content.type === 'tab-overview') {
      assert.equal(overview.content.layout, 'grid');
      assert.equal(overview.content.columns, 2);
      assert.equal(overview.content.showThumbnails, true);
      assert.equal(overview.content.searchPlaceholder, 'Search your tabs');
      assert.equal(overview.content.cardRadius, 28);
    }
  }
});

test('Tab Overview accepts custom layout, copy, visibility, spacing and palette settings', () => {
  const project = createDefaultBrowserProject('tab-overview-custom-settings');
  project.scenes.push({
    id: 'tab-overview-custom',
    type: 'tab-overview',
    title: 'Editorial tab overview',
    durationMs: 4_000,
    actions: [],
    content: {
      type: 'tab-overview',
      layout: 'list',
      columns: 1,
      showHeading: true,
      heading: 'Your workspaces',
      description: 'Switch between your open research tabs.',
      showThumbnails: false,
      showTabUrls: true,
      showGroupCounts: false,
      showActiveIndicator: false,
      showCloseButtons: false,
      searchPlaceholder: 'Find a workspace',
      emptyTitle: 'Nothing here',
      emptyDescription: 'Open a page to get started.',
      cardMinHeight: 240,
      thumbnailHeight: 90,
      cardPadding: 14,
      titleFontSize: 16,
      toolbarHeight: 88,
      searchHeight: 46,
      searchRadius: 18,
      cardRadius: 12,
      cardGap: 8,
      horizontalPadding: 16,
      backgroundColor: '#101820',
      cardColor: '#243447',
      activeCardColor: '#304b67',
      accentColor: '#00aaff',
      textColor: '#ffffff',
      searchBackgroundColor: '#1b2a38',
    },
  } as typeof project.scenes[number]);

  const parsed = BrowserProjectSchema.safeParse(project);
  assert.equal(parsed.success, true);
  if (parsed.success) {
    const overview = parsed.data.scenes.find(item => item.id === 'tab-overview-custom');
    assert.ok(overview);
    if (overview?.content.type === 'tab-overview') {
      assert.equal(overview.content.layout, 'list');
      assert.equal(overview.content.heading, 'Your workspaces');
      assert.equal(overview.content.showThumbnails, false);
      assert.equal(overview.content.showTabUrls, true);
      assert.equal(overview.content.showGroupCounts, false);
      assert.equal(overview.content.thumbnailHeight, 90);
      assert.equal(overview.content.titleFontSize, 16);
      assert.equal(overview.content.backgroundColor, '#101820');
    }
  }
});

test('validates a dedicated Tab Overview scene without duplicating browser tab state', () => {
  const project = createDefaultBrowserProject('tab-overview-scene');
  const overview = {
    id: 'tab-overview-scene-id',
    type: 'tab-overview',
    title: 'Tab Overview',
    durationMs: 4_000,
    actions: [],
    tabOverviewSourceSceneId: project.scenes[0].id,
    content: { type: 'tab-overview' },
  };
  project.scenes.push(overview as typeof project.scenes[number]);
  assert.equal(BrowserProjectSchema.safeParse(project).success, true);
  assert.equal(project.config.tabs.length, 1);
});
