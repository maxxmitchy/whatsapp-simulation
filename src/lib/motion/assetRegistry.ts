import type { MotionIllustrationPreset, MotionThreePrimitive } from './motionTypes';
import { ILLUSTRATION_CATALOG } from './motionCutoutLibrary';

/**
 * Explicit legacy defaults retained for schema-v1 projects that predate required
 * visual preset references. Visual QA reports each application; new content should
 * always persist an explicit asset ID.
 */
export const MOTION_LEGACY_ASSET_DEFAULTS = {
  illustration: 'wafer-chip' satisfies MotionIllustrationPreset,
  icon: 'wafer-chip' satisfies MotionIllustrationPreset,
  object3d: 'silicon-wafer' satisfies MotionThreePrimitive,
  map3d: 'terrain-map' satisfies MotionThreePrimitive,
} as const;

export type MotionAssetDomain = '2d' | '3d';
export type MotionAssetCategory =
  | 'people'
  | 'characters'
  | 'animals'
  | 'vehicles'
  | 'architecture'
  | 'nature'
  | 'science'
  | 'medicine'
  | 'technology'
  | 'everyday-objects'
  | 'historical'
  | 'products'
  | 'geography'
  | 'civic'
  | 'editorial'
  | 'business-finance'
  | 'weather'
  | 'communications'
  | 'abstract';

export type MotionAssetRenderStrategy = 'canvas-procedural' | 'three-dedicated' | 'three-generic' | 'three-gltf';
export type MotionAssetLifecycleStatus = 'available' | 'experimental' | 'deprecated';
export type MotionAssetRendererSupport = 'native' | 'approximation' | 'unavailable' | 'unsupported' | 'not-applicable';

export interface MotionAssetRendererCapabilities {
  /** Interactive 2D Canvas renderer used by browser preview. */
  browserCanvas: MotionAssetRendererSupport;
  /** Interactive Three.js renderer used by browser preview. */
  browserThree: MotionAssetRendererSupport;
  /** Explicit outcome when WebGL is unavailable; never imply native 3D fidelity. */
  browserWebglFallback: MotionAssetRendererSupport;
  /** Browser WebM export reuses Canvas 2D and the Three.js renderer. */
  browserWebmExport: MotionAssetRendererSupport;
  /** Chromium server renderer uses the same browser rendering pipeline for MP4 export. */
  chromiumExport: MotionAssetRendererSupport;
  /** Lightweight SVG-only server fallback, which must not fake unsupported assets. */
  svgFallback: MotionAssetRendererSupport;
}

export interface MotionAssetDescriptor {
  id: string;
  name: string;
  domain: MotionAssetDomain;
  category: MotionAssetCategory;
  /** Additional searchable taxonomy memberships; primary category remains stable for saved projects. */
  secondaryCategories?: readonly MotionAssetCategory[];
  renderStrategy: MotionAssetRenderStrategy;
  rendererCapabilities: MotionAssetRendererCapabilities;
  tags: readonly string[];
  genres: readonly string[];
  aiSelectable: boolean;
  /** Semver for the descriptor contract; increment when its meaning or render contract changes. */
  version: string;
  /** Planned assets are intentionally excluded from inventory until implemented. */
  status: MotionAssetLifecycleStatus;
}

/**
 * This is the canonical semantic taxonomy, not an inventory declaration.
 * A category can exist here before a production-ready asset exists for it.
 */
export const MOTION_ASSET_TAXONOMY: readonly MotionAssetCategory[] = [
  'people',
  'characters',
  'animals',
  'vehicles',
  'architecture',
  'nature',
  'science',
  'medicine',
  'technology',
  'everyday-objects',
  'historical',
  'products',
  'geography',
  'civic',
  'editorial',
  'business-finance',
  'weather',
  'communications',
  'abstract',
];

const ILLUSTRATION_CATEGORY_MAP: Record<MotionIllustrationPreset, MotionAssetCategory> = {
  'jet-727': 'vehicles',
  'control-tower': 'architecture',
  briefcase: 'business-finance',
  'cash-stack': 'business-finance',
  parachute: 'vehicles',
  'storm-cloud': 'weather',
  'wafer-chip': 'technology',
  'cargo-ship': 'vehicles',
  'radar-beacon': 'communications',
  pushpin: 'editorial',
  'masking-tape': 'editorial',
  'newspaper-clip': 'editorial',
  'document-dossier': 'historical',
  'medical-capsule': 'medicine',
  microscope: 'science',
  'parliament-dome': 'civic',
  'radio-tower': 'communications',
  'archive-photo': 'historical',
  'vessel-silhouette': 'vehicles',
  'satellite-orbit': 'science',
  'gavel-scales': 'civic',
  'neural-network': 'technology',
  'person-presenter': 'people',
  'person-worker': 'people',
  'person-student': 'people',
  'person-doctor': 'people',
  'person-farmer': 'people',
  'person-journalist': 'people',
  'animal-bird': 'nature',
  'animal-elephant': 'nature',
  'animal-fish': 'nature',
  'vehicle-car': 'vehicles',
  'vehicle-train': 'vehicles',
  'architecture-house': 'architecture',
  'architecture-factory': 'architecture',
  'nature-tree': 'nature',
  'nature-mountain': 'nature',
  'nature-wave': 'nature',
  'food-apple': 'everyday-objects',
  'food-bowl': 'everyday-objects',
  'everyday-book': 'everyday-objects',
  'everyday-lamp': 'everyday-objects',
  'editorial-megaphone': 'editorial',
  'business-storefront': 'business-finance',
  'business-shopping-bag': 'business-finance',
  'person-nurse': 'people',
  'person-child': 'people',
  'animal-dog': 'nature',
  'animal-lion': 'nature',
  'animal-butterfly': 'nature',
  'science-dna': 'science',
  'technology-server': 'technology',
};

const ILLUSTRATION_TAGS: Record<MotionIllustrationPreset, readonly string[]> = {
  'jet-727': ['aircraft', 'aviation', 'transport'],
  'control-tower': ['airport', 'aviation', 'building'],
  briefcase: ['business', 'personal-object', 'work'],
  'cash-stack': ['money', 'finance', 'currency'],
  parachute: ['aviation', 'rescue', 'equipment'],
  'storm-cloud': ['weather', 'atmosphere', 'storm'],
  'wafer-chip': ['semiconductor', 'technology', 'hardware'],
  'cargo-ship': ['shipping', 'logistics', 'transport'],
  'radar-beacon': ['signal', 'navigation', 'technology'],
  pushpin: ['editorial', 'annotation', 'evidence'],
  'masking-tape': ['editorial', 'scrapbook', 'paper'],
  'newspaper-clip': ['news', 'editorial', 'print'],
  'document-dossier': ['archive', 'investigation', 'document'],
  'medical-capsule': ['medicine', 'health', 'pharmaceutical'],
  microscope: ['laboratory', 'science', 'research'],
  'parliament-dome': ['government', 'civic', 'architecture'],
  'radio-tower': ['broadcast', 'communications', 'infrastructure'],
  'archive-photo': ['archive', 'editorial', 'photograph'],
  'vessel-silhouette': ['maritime', 'transport', 'security'],
  'satellite-orbit': ['space', 'satellite', 'science'],
  'gavel-scales': ['law', 'justice', 'civic'],
  'neural-network': ['ai', 'computing', 'science'],
  'person-presenter': ['person', 'presenter', 'explainer', 'speaking'],
  'person-worker': ['person', 'worker', 'occupation', 'safety'],
  'person-student': ['person', 'student', 'education', 'learning'],
  'person-doctor': ['person', 'doctor', 'illustration', 'visual'],
  'person-farmer': ['person', 'farmer', 'illustration', 'visual'],
  'person-journalist': ['person', 'journalist', 'illustration', 'visual'],
  'animal-bird': ['animal', 'bird', 'illustration', 'visual'],
  'animal-elephant': ['animal', 'elephant', 'illustration', 'visual'],
  'animal-fish': ['animal', 'fish', 'illustration', 'visual'],
  'vehicle-car': ['vehicle', 'car', 'illustration', 'visual'],
  'vehicle-train': ['vehicle', 'train', 'illustration', 'visual'],
  'architecture-house': ['architecture', 'house', 'illustration', 'visual'],
  'architecture-factory': ['architecture', 'factory', 'illustration', 'visual'],
  'nature-tree': ['nature', 'tree', 'illustration', 'visual'],
  'nature-mountain': ['nature', 'mountain', 'illustration', 'visual'],
  'nature-wave': ['nature', 'wave', 'illustration', 'visual'],
  'food-apple': ['food', 'apple', 'illustration', 'visual'],
  'food-bowl': ['food', 'bowl', 'illustration', 'visual'],
  'everyday-book': ['everyday', 'book', 'illustration', 'visual'],
  'everyday-lamp': ['everyday', 'lamp', 'illustration', 'visual'],
  'editorial-megaphone': ['editorial', 'megaphone', 'illustration', 'visual'],
  'business-storefront': ['business', 'storefront', 'illustration', 'visual'],
  'business-shopping-bag': ['business', 'shopping-bag', 'illustration', 'visual'],
  'person-nurse': ["person","nurse","healthcare","clinical"],
  'person-child': ["person","child","family","education"],
  'animal-dog': ["animal","dog","canine","pet"],
  'animal-lion': ["animal","lion","wildlife","mammal"],
  'animal-butterfly': ["animal","butterfly","insect","pollinator"],
  'science-dna': ["science","dna","genetics","biology"],
  'technology-server': ["technology","server","datacenter","computing"],
};

const ILLUSTRATION_GENRES: Record<MotionIllustrationPreset, readonly string[]> = {
  'jet-727': ['documentary', 'history', 'travel'],
  'control-tower': ['documentary', 'travel', 'engineering'],
  briefcase: ['business', 'commercial', 'documentary'],
  'cash-stack': ['business', 'finance', 'documentary'],
  parachute: ['documentary', 'history', 'adventure'],
  'storm-cloud': ['nature', 'weather', 'documentary'],
  'wafer-chip': ['technology', 'science', 'business'],
  'cargo-ship': ['documentary', 'business', 'logistics'],
  'radar-beacon': ['documentary', 'technology', 'news'],
  pushpin: ['editorial', 'documentary', 'tutorial'],
  'masking-tape': ['editorial', 'history', 'tutorial'],
  'newspaper-clip': ['news', 'editorial', 'history'],
  'document-dossier': ['history', 'mystery', 'documentary'],
  'medical-capsule': ['medical', 'science', 'education'],
  microscope: ['science', 'medical', 'education'],
  'parliament-dome': ['civic', 'history', 'news'],
  'radio-tower': ['technology', 'documentary', 'news'],
  'archive-photo': ['history', 'documentary', 'editorial'],
  'vessel-silhouette': ['documentary', 'maritime', 'security'],
  'satellite-orbit': ['science', 'technology', 'documentary'],
  'gavel-scales': ['law', 'civic', 'education'],
  'neural-network': ['technology', 'science', 'education'],
  'person-presenter': ['education', 'business', 'documentary', 'tutorial'],
  'person-worker': ['documentary', 'education', 'business', 'engineering'],
  'person-student': ['education', 'tutorial', 'social-impact'],
  'person-doctor': ['documentary', 'education', 'social-impact'],
  'person-farmer': ['documentary', 'education', 'social-impact'],
  'person-journalist': ['documentary', 'education', 'social-impact'],
  'animal-bird': ['nature', 'wildlife', 'documentary'],
  'animal-elephant': ['nature', 'wildlife', 'documentary'],
  'animal-fish': ['nature', 'wildlife', 'documentary'],
  'vehicle-car': ['travel', 'documentary', 'transport'],
  'vehicle-train': ['travel', 'documentary', 'transport'],
  'architecture-house': ['documentary', 'business', 'travel'],
  'architecture-factory': ['documentary', 'business', 'travel'],
  'nature-tree': ['nature', 'wildlife', 'documentary'],
  'nature-mountain': ['nature', 'wildlife', 'documentary'],
  'nature-wave': ['nature', 'wildlife', 'documentary'],
  'food-apple': ['lifestyle', 'education', 'commercial'],
  'food-bowl': ['lifestyle', 'education', 'commercial'],
  'everyday-book': ['lifestyle', 'education', 'commercial'],
  'everyday-lamp': ['lifestyle', 'education', 'commercial'],
  'editorial-megaphone': ['news', 'editorial', 'documentary'],
  'business-storefront': ['business', 'commercial', 'education'],
  'business-shopping-bag': ['business', 'commercial', 'education'],
  'person-nurse': ["medical","education","social-impact"],
  'person-child': ["education","family","social-impact"],
  'animal-dog': ["nature","wildlife","family"],
  'animal-lion': ["nature","wildlife","documentary"],
  'animal-butterfly': ["nature","wildlife","education"],
  'science-dna': ["science","medical","education"],
  'technology-server': ["technology","business","documentary"],
};

const THREE_PRIMITIVE_METADATA: Array<{
  id: MotionThreePrimitive;
  name: string;
  category: MotionAssetCategory;
  strategy: MotionAssetRenderStrategy;
  tags: readonly string[];
  genres: readonly string[];
}> = [
  { id: 'terrain-map', name: 'Terrain Map', category: 'geography', strategy: 'three-dedicated', tags: ['terrain', 'geography', 'landscape'], genres: ['geography', 'travel', 'documentary'] },
  { id: 'globe', name: 'Globe', category: 'geography', strategy: 'three-dedicated', tags: ['earth', 'planet', 'geography'], genres: ['geography', 'science', 'documentary'] },
  { id: 'silicon-wafer', name: 'Silicon Wafer', category: 'technology', strategy: 'three-dedicated', tags: ['semiconductor', 'technology', 'hardware'], genres: ['technology', 'science', 'business'] },
  { id: 'prism', name: 'Geometric Prism', category: 'abstract', strategy: 'three-dedicated', tags: ['geometry', 'light', 'abstract'], genres: ['science', 'education', 'abstract'] },
  { id: 'orbital-node', name: 'Orbital Node', category: 'abstract', strategy: 'three-generic', tags: ['network', 'data', 'abstract'], genres: ['technology', 'business', 'abstract'] },
  { id: 'product-phone', name: 'Product Phone', category: 'products', strategy: 'three-dedicated', tags: ['device', 'technology', 'product'], genres: ['commercial', 'technology', 'tutorial'] },
  { id: 'product-headphones-over-ear', name: 'Over-Ear Headphones', category: 'products', strategy: 'three-dedicated', tags: ['headphones', 'audio', 'wearable', 'consumer-electronics', 'product'], genres: ['commercial', 'technology', 'music', 'tutorial'] },
  { id: 'product-box', name: 'Product Box', category: 'products', strategy: 'three-dedicated', tags: ['packaging', 'product', 'commerce'], genres: ['commercial', 'business', 'tutorial'] },
  { id: 'data-towers', name: 'Data Towers', category: 'abstract', strategy: 'three-dedicated', tags: ['data', 'analytics', 'technology'], genres: ['business', 'technology', 'education'] },
  { id: 'cube-cluster', name: 'Cube Cluster', category: 'abstract', strategy: 'three-dedicated', tags: ['geometry', 'modular', 'abstract'], genres: ['abstract', 'science', 'education'] },
  { id: 'camera-lens', name: 'Camera Lens', category: 'products', strategy: 'three-dedicated', tags: ['camera', 'optics', 'product'], genres: ['commercial', 'technology', 'tutorial'] },
  { id: 'medical-molecule', name: 'Medical Molecule', category: 'medicine', strategy: 'three-dedicated', tags: ['molecule', 'medicine', 'biology'], genres: ['medical', 'science', 'education'] },
  { id: 'pharma-amber-vial', name: 'Amber Research Vial', category: 'medicine', strategy: 'three-dedicated', tags: ['vial', 'glass', 'laboratory', 'medicine', 'compound', 'clinical'], genres: ['medical', 'science', 'documentary'] },
  { id: 'blue-diamond-tablet', name: 'Faceted Blue Tablet', category: 'medicine', strategy: 'three-dedicated', tags: ['tablet', 'medicine', 'pharmaceutical', 'studio', 'product'], genres: ['medical', 'science', 'documentary'] },
  { id: 'security-hardware-key', name: 'Hardware Security Key', category: 'products', strategy: 'three-dedicated', tags: ['security', 'mfa', 'passkey', 'hardware', 'cybersecurity', 'authentication'], genres: ['technology', 'documentary', 'tutorial'] },
  { id: 'credential-vault-lock', name: 'Architectural Vault Lock', category: 'products', strategy: 'three-dedicated', tags: ['lock', 'security', 'vault', 'password', 'cybersecurity', 'privacy'], genres: ['technology', 'documentary', 'tutorial'] },
  { id: 'optical-barcode-scanner', name: 'Optical Barcode Scanner', category: 'products', strategy: 'three-dedicated', tags: ['barcode', 'scanner', 'laser', 'retail', 'checkout', 'optics', 'gtin'], genres: ['technology', 'business', 'documentary'] },
  { id: 'retail-pos-terminal', name: 'Retail POS Terminal', category: 'products', strategy: 'three-dedicated', tags: ['pos', 'checkout', 'retail', 'receipt', 'terminal', 'commerce', 'inventory'], genres: ['business', 'technology', 'documentary'] },
  { id: 'flight-data-recorder', name: 'Flight Data Recorder (Black Box)', category: 'science', strategy: 'three-dedicated', tags: ['black-box', 'flight-recorder', 'aviation', 'aircraft', 'aerospace', 'csmu', 'crash', 'titanium'], genres: ['science', 'technology', 'documentary', 'education'] },
  { id: 'underwater-locator-beacon', name: 'Underwater Locator Beacon (ULB)', category: 'science', strategy: 'three-dedicated', tags: ['beacon', 'pinger', 'sonar', 'underwater', 'ocean', 'aviation', 'black-box', 'acoustic'], genres: ['science', 'technology', 'documentary', 'education'] },
  { id: 'highway-sedan-brake', name: 'Highway Sedan (Braking Study)', category: 'products', strategy: 'three-dedicated', tags: ['car', 'vehicle', 'sedan', 'traffic', 'highway', 'braking', 'brake-lights', 'commuter'], genres: ['science', 'documentary', 'education', 'technology'] },
  { id: 'traffic-wave-ring', name: 'Traffic Wave Ring-Road Model', category: 'science', strategy: 'three-dedicated', tags: ['traffic', 'wave', 'ring-road', 'shockwave', 'phantom-jam', 'physics', 'vehicles', 'highway'], genres: ['science', 'documentary', 'education'] },
  { id: 'editorial-dossier-desk', name: 'Authoring Dossier & Reference Folio', category: 'products', strategy: 'three-dedicated', tags: ['dossier', 'creator', 'question-set', 'sources', 'citations', 'quizare', 'editorial', 'folio'], genres: ['business', 'education', 'documentary'] },
  { id: 'verification-seal-loupe', name: 'Optical Inspection Loupe & Brass Seal', category: 'products', strategy: 'three-dedicated', tags: ['reviewer', 'loupe', 'magnifier', 'verification', 'seal', 'approval', 'governance', 'audit', 'quizare'], genres: ['business', 'education', 'documentary'] },
  { id: 'grid-power-transformer', name: 'High-Voltage Substation Transformer', category: 'science', strategy: 'three-dedicated', tags: ['transformer', 'substation', 'electricity', 'grid', 'high-voltage', 'copper', 'power', 'insulator'], genres: ['science', 'technology', 'documentary', 'education'] },
  { id: 'domestic-breaker-socket', name: 'Breaker Panel & Architectural Wall Socket', category: 'products', strategy: 'three-dedicated', tags: ['socket', 'outlet', 'breaker', 'switch', 'meter', 'electricity', 'home-wiring', 'power'], genres: ['technology', 'documentary', 'education'] },
  { id: 'orbital-satellite', name: 'Orbital Satellite', category: 'science', strategy: 'three-dedicated', tags: ['space', 'satellite', 'engineering'], genres: ['science', 'technology', 'documentary'] },
  { id: 'architectural-monument', name: 'Architectural Monument', category: 'architecture', strategy: 'three-dedicated', tags: ['architecture', 'landmark', 'building'], genres: ['history', 'travel', 'documentary'] },
  { id: 'industrial-turbine', name: 'Industrial Turbine', category: 'science', strategy: 'three-dedicated', tags: ['engineering', 'machinery', 'industry'], genres: ['engineering', 'business', 'education'] },
  { id: 'last-spark-cinema', name: 'The Last Spark 3D Cinema Stage', category: 'architecture', strategy: 'three-dedicated', tags: ['cinema', 'robot', 'pip', 'elias', 'projector', 'short-film', '3d-animation'], genres: ['documentary', 'entertainment', 'history'] },
  { id: 'museum-woke-up', name: 'The Museum That Woke Up 3D Stage', category: 'architecture', strategy: 'three-dedicated', tags: ['museum', 'dinosaur', 'maya', 'bolt', 'robot', 'short-film', '3d-animation'], genres: ['entertainment', 'education', 'history'] },
  { id: 'sea-that-vanished', name: 'The Sea That Vanished 3D Documentary Stage', category: 'science', strategy: 'three-dedicated', tags: ['mediterranean', 'messinian', 'geology', 'salt', 'zanclean', 'documentary', 'ocean', '3d-animation'], genres: ['documentary', 'science', 'education', 'history'] },
  { id: 'dinosaurs-lost-earth', name: 'The Day the Dinosaurs Lost the Earth 3D Documentary Stage', category: 'science', strategy: 'three-dedicated', tags: ['chicxulub', 'dinosaurs', 'cretaceous', 'asteroid', 'extinction', 'paleontology', 'geology', 'documentary', '3d-animation'], genres: ['documentary', 'science', 'education', 'history'] },
  { id: 'planet-that-froze', name: 'The Planet That Froze 3D Documentary Stage', category: 'science', strategy: 'three-dedicated', tags: ['snowball-earth', 'cryogenian', 'glaciation', 'rodinia', 'sturtian', 'marinoan', 'cap-carbonate', 'ediacaran', 'documentary', '3d-animation'], genres: ['documentary', 'science', 'education', 'history'] },
  { id: 'sahara-was-green', name: 'When the Sahara Was Green 3D Documentary Stage', category: 'science', strategy: 'three-dedicated', tags: ['sahara', 'african-humid-period', 'green-sahara', 'africa', 'monsoon', 'mega-chad', 'tassili', 'rock-art', 'wildlife', 'archaeology', 'documentary', '3d-animation'], genres: ['documentary', 'science', 'education', 'history'] },
  { id: 'great-zimbabwe', name: 'The Rise and Fall of Great Zimbabwe 3D Documentary Stage', category: 'architecture', strategy: 'three-dedicated', tags: ['great-zimbabwe', 'zimbabwe', 'africa', 'shona', 'dry-stone', 'great-enclosure', 'conical-tower', 'hill-complex', 'zimbabwe-bird', 'indian-ocean', 'swahili', 'archaeology', 'documentary', '3d-animation'], genres: ['documentary', 'history', 'education'] },
  { id: 'human-brain', name: 'The Human Brain: The Universe Within 3D Neuroscience Stage', category: 'science', strategy: 'three-dedicated', tags: ['brain', 'neuroscience', 'neuron', 'synapse', 'hippocampus', 'amygdala', 'connectome', 'consciousness', 'cortex', 'anatomy', 'biology', 'documentary', '3d-animation'], genres: ['documentary', 'science', 'education'] },
  { id: 'titanic-sank', name: 'The Night the Titanic Sank 3D Maritime Documentary Stage', category: 'architecture', strategy: 'three-dedicated', tags: ['titanic', 'ship', 'maritime', 'atlantic', 'belfast', 'harland-wolff', 'grand-staircase', 'iceberg', 'cutaway', 'lifeboats', 'carpathia', 'solas', 'wreck', 'history', 'documentary', '3d-animation'], genres: ['documentary', 'history', 'education'] },
  { id: 'golden-mali', name: 'The Golden Empire of Mali 3D Historical Documentary Stage', category: 'architecture', strategy: 'three-dedicated', tags: ['mali', 'mansa-musa', 'timbuktu', 'sundiata', 'niger-river', 'djenne', 'sahara', 'trans-saharan', 'gold', 'salt', 'sankore', 'manuscripts', 'sudano-sahelian', 'africa', 'history', 'documentary', '3d-animation'], genres: ['documentary', 'history', 'education'] },
  { id: 'pompeii-forgotten', name: 'Pompeii: The City That Time Forgot 3D Documentary Stage', category: 'architecture', strategy: 'three-dedicated', tags: ['pompeii', 'vesuvius', 'roman', 'domus', 'taberna', 'bakery', 'pistrinum', 'forum', 'baths', 'amphitheatre', 'volcano', 'plinian', 'pyroclastic', 'archaeology', 'italy', 'history', 'documentary', '3d-animation'], genres: ['documentary', 'history', 'science', 'education'] },
  { id: 'black-holes', name: 'Black Holes: Where Space and Time Break Down Ray-Traced Stage', category: 'science', strategy: 'three-dedicated', tags: ['black-hole', 'relativity', 'einstein', 'spacetime', 'event-horizon', 'accretion-disk', 'photon-ring', 'doppler-beaming', 'gravitational-lensing', 'time-dilation', 'spaghettification', 'relativistic-jets', 'eht', 'm87', 'sagittarius-a', 'ligo', 'gravitational-waves', 'quantum-gravity', 'astrophysics', 'cosmology', 'documentary', '3d-animation'], genres: ['documentary', 'science', 'education'] },
  { id: 'library-alexandria', name: 'The Library of Alexandria: The Knowledge We Lost 3D Documentary Stage', category: 'architecture', strategy: 'three-dedicated', tags: ['alexandria', 'library', 'mouseion', 'ptolemaic', 'egypt', 'pharos', 'lighthouse', 'papyrus', 'scrolls', 'euclid', 'eratosthenes', 'callimachus', 'aristarchus', 'herophilus', 'hypatia', 'serapeum', 'bibliotheca-alexandrina', 'hellenistic', 'history', 'science', 'documentary', '3d-animation'], genres: ['documentary', 'history', 'science', 'education'] },
];

const AI_SUPPORTED_THREE_PRIMITIVES = new Set<MotionThreePrimitive>([
  'silicon-wafer',
  'data-towers',
  'product-phone',
  'medical-molecule',
  'orbital-satellite',
  'architectural-monument',
  'industrial-turbine',
]);

export const MOTION_2D_ASSET_REGISTRY: readonly MotionAssetDescriptor[] = ILLUSTRATION_CATALOG.map(item => ({
  id: item.id,
  name: item.name,
  domain: '2d',
  category: ILLUSTRATION_CATEGORY_MAP[item.id],
  ...(item.id.startsWith('animal-') ? { secondaryCategories: ['animals'] as const } : {}),
  renderStrategy: 'canvas-procedural',
  rendererCapabilities: {
    browserCanvas: 'native',
    browserThree: 'unsupported',
    browserWebglFallback: 'not-applicable',
    browserWebmExport: 'native',
    chromiumExport: 'native',
    svgFallback: 'unsupported',
  },
  tags: ILLUSTRATION_TAGS[item.id],
  genres: ILLUSTRATION_GENRES[item.id],
  aiSelectable: true,
  version: '1.0.0',
  status: 'available',
}));

export const MOTION_3D_ASSET_REGISTRY: readonly MotionAssetDescriptor[] = [
  ...THREE_PRIMITIVE_METADATA.map(item => ({
    id: item.id,
    name: item.name,
    domain: '3d',
    category: item.category,
    renderStrategy: item.strategy,
    rendererCapabilities: {
      browserCanvas: 'unsupported',
      browserThree: 'native',
      browserWebglFallback: item.id === 'terrain-map' || item.id === 'globe' || item.id === 'product-headphones-over-ear' || item.id === 'pharma-amber-vial' || item.id === 'blue-diamond-tablet' || item.id === 'security-hardware-key' || item.id === 'credential-vault-lock' || item.id === 'optical-barcode-scanner' || item.id === 'retail-pos-terminal' || item.id === 'flight-data-recorder' || item.id === 'underwater-locator-beacon' || item.id === 'highway-sedan-brake' || item.id === 'traffic-wave-ring' || item.id === 'editorial-dossier-desk' || item.id === 'verification-seal-loupe' || item.id === 'grid-power-transformer' || item.id === 'domestic-breaker-socket' || AI_SUPPORTED_THREE_PRIMITIVES.has(item.id) ? 'approximation' : 'unavailable',
      browserWebmExport: 'native',
      chromiumExport: 'native',
      svgFallback: 'unsupported',
    },
    tags: item.tags,
    genres: item.genres,
    aiSelectable: AI_SUPPORTED_THREE_PRIMITIVES.has(item.id),
    version: '1.0.0',
    status: 'available',
  } satisfies MotionAssetDescriptor)),
  {
    id: 'nih3d-kidney-glomerulus-ftu',
    name: 'Kidney Glomerulus Functional Tissue Unit (NIH 3D)',
    domain: '3d',
    category: 'medicine',
    renderStrategy: 'three-gltf',
    rendererCapabilities: {
      browserCanvas: 'unsupported',
      browserThree: 'native',
      browserWebglFallback: 'unavailable',
      browserWebmExport: 'native',
      chromiumExport: 'native',
      svgFallback: 'unsupported',
    },
    tags: ['kidney', 'glomerulus', 'podocyte', 'capillary-tuft', 'arteriole', 'anatomy', 'scientific-model'],
    genres: ['medical', 'science', 'education', 'documentary'],
    aiSelectable: false,
    version: '2.0.0',
    status: 'experimental',
  } satisfies MotionAssetDescriptor,
];

export const MOTION_ASSET_REGISTRY: readonly MotionAssetDescriptor[] = [
  ...MOTION_2D_ASSET_REGISTRY,
  ...MOTION_3D_ASSET_REGISTRY,
];

export function getMotionAssetById(id: string): MotionAssetDescriptor | undefined {
  return MOTION_ASSET_REGISTRY.find(asset => asset.id === id);
}

/** Search a taxonomy category without changing an asset's stable primary category. */
export function getMotionAssetsByCategory(category: MotionAssetCategory): readonly MotionAssetDescriptor[] {
  return MOTION_ASSET_REGISTRY.filter(asset => asset.category === category || asset.secondaryCategories?.includes(category));
}
