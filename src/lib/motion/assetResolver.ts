import {
  getMotionAssetById,
  MOTION_ASSET_REGISTRY,
  MOTION_ASSET_TAXONOMY,
  type MotionAssetDescriptor,
} from './assetRegistry';

export type MotionAssetResolutionReason =
  | 'resolved'
  | 'unknown-asset'
  | 'fallback-applied'
  | 'fallback-unavailable';

export interface MotionAssetResolution {
  requestedId: string;
  resolvedId?: string;
  asset?: MotionAssetDescriptor;
  fallbackUsed: boolean;
  reason: MotionAssetResolutionReason;
}

/**
 * Resolve only assets that exist in the canonical registry. A fallback is
 * explicit and reported to callers so unsupported AI/project IDs are never
 * silently presented as successful resolutions.
 */
export function resolveMotionAsset(
  requestedId: string,
  fallbackId?: string,
): MotionAssetResolution {
  const requested = getMotionAssetById(requestedId);
  if (requested) {
    return {
      requestedId,
      resolvedId: requested.id,
      asset: requested,
      fallbackUsed: false,
      reason: 'resolved',
    };
  }

  if (!fallbackId) {
    return { requestedId, fallbackUsed: false, reason: 'unknown-asset' };
  }

  const fallback = getMotionAssetById(fallbackId);
  if (!fallback) {
    return { requestedId, fallbackUsed: false, reason: 'fallback-unavailable' };
  }

  return {
    requestedId,
    resolvedId: fallback.id,
    asset: fallback,
    fallbackUsed: true,
    reason: 'fallback-applied',
  };
}

export interface SemanticAssetResolution {
  query: string;
  resolvedId?: string;
  asset?: MotionAssetDescriptor;
  matchType: 'exact' | 'alias' | 'tag-match' | 'unresolved';
  fallbackUsed: boolean;
  diagnostic?: string;
}

const SEMANTIC_ASSET_ALIAS_RULES: Array<{
  pattern: RegExp;
  assetId: string;
  domain?: '2d' | '3d';
}> = [
  // Road & rail vehicles (specific modes before broad commuter/vehicle patterns)
  {
    pattern: /\b(train|trains|rail|railway|locomotive|subway|metro|tram|transit)\b/i,
    assetId: 'vehicle-train',
    domain: '2d',
  },
  {
    pattern: /\b(car|cars|vehicle|vehicles|automobile|sedan|suv|commuter|traffic|highway|freeway|motorway|roadway|expressway|braking|brake\s*lights?|tailgat\w*|lane\s*merge|phantom\s*jam|shockwave|convoy|aerial-highway|backward-wave|wave-amplifiers|traffic-finale|smooth-habits|road-queue)\b/i,
    assetId: 'vehicle-car',
    domain: '2d',
  },
  // Aviation & maritime
  {
    pattern: /\b(airplane|airliner|aircraft|boeing|jet|727|flight\s*\d+|aviation|plane|runway)\b/i,
    assetId: 'jet-727',
    domain: '2d',
  },
  {
    pattern: /\b(control\s*tower|atc|air\s*traffic\s*control)\b/i,
    assetId: 'control-tower',
    domain: '2d',
  },
  {
    pattern: /\b(cargo\s*ship|container\s*ship|freighter|tanker|shipping\s*vessel)\b/i,
    assetId: 'cargo-ship',
    domain: '2d',
  },
  {
    pattern: /\b(vessel|ship|submarine|ferry|boat|maritime)\b/i,
    assetId: 'vessel-silhouette',
    domain: '2d',
  },
  // People & professions
  {
    pattern: /\b(doctor|physician|clinician|surgeon|pharmacist)\b/i,
    assetId: 'person-doctor',
    domain: '2d',
  },
  {
    pattern: /\b(nurse|caregiver|paramedic|medic)\b/i,
    assetId: 'person-nurse',
    domain: '2d',
  },
  {
    pattern: /\b(student|learner|pupil|graduate|scholar)\b/i,
    assetId: 'person-student',
    domain: '2d',
  },
  {
    pattern: /\b(child|kid|youth|boy|girl)\b/i,
    assetId: 'person-child',
    domain: '2d',
  },
  {
    pattern: /\b(farmer|agricultur\w*|grower|harvest)\b/i,
    assetId: 'person-farmer',
    domain: '2d',
  },
  {
    pattern: /\b(worker|engineer|technician|builder|mechanic|driver|operator)\b/i,
    assetId: 'person-worker',
    domain: '2d',
  },
  {
    pattern: /\b(journalist|reporter|correspondent|investigator)\b/i,
    assetId: 'person-journalist',
    domain: '2d',
  },
  {
    pattern: /\b(presenter|host|speaker|narrator|teacher|educator)\b/i,
    assetId: 'person-presenter',
    domain: '2d',
  },
  // Animals
  {
    pattern: /\b(bird|eagle|hawk|pigeon|sparrow|flock)\b/i,
    assetId: 'animal-bird',
    domain: '2d',
  },
  {
    pattern: /\b(elephant|safari|pachyderm)\b/i,
    assetId: 'animal-elephant',
    domain: '2d',
  },
  {
    pattern: /\b(fish|salmon|tuna|marine\s*life|aquatic)\b/i,
    assetId: 'animal-fish',
    domain: '2d',
  },
  {
    pattern: /\b(dog|puppy|canine|pet)\b/i,
    assetId: 'animal-dog',
    domain: '2d',
  },
  {
    pattern: /\b(lion|predator|wildlife)\b/i,
    assetId: 'animal-lion',
    domain: '2d',
  },
  {
    pattern: /\b(butterfly|pollinator|insect|monarch)\b/i,
    assetId: 'animal-butterfly',
    domain: '2d',
  },
  // Nature & architecture
  {
    pattern: /\b(tree|trees|forest|woods|canopy|oak|pine)\b/i,
    assetId: 'nature-tree',
    domain: '2d',
  },
  {
    pattern: /\b(mountain|peak|alpine|ridge|volcano)\b/i,
    assetId: 'nature-mountain',
    domain: '2d',
  },
  {
    pattern: /\b(ocean\s*wave|sea\s*wave|surf|tsunami|tide|river\s*current)\b/i,
    assetId: 'nature-wave',
    domain: '2d',
  },
  {
    pattern: /\b(house|home|village|cottage|neighborhood|residential)\b/i,
    assetId: 'architecture-house',
    domain: '2d',
  },
  {
    pattern: /\b(factory|plant|refinery|manufactur\w*|industrial\s*building)\b/i,
    assetId: 'architecture-factory',
    domain: '2d',
  },
  {
    pattern: /\b(storefront|shop|pharmacy|bakery|retail\s*store|market\s*stall)\b/i,
    assetId: 'business-storefront',
    domain: '2d',
  },
  // Science, technology & everyday objects
  {
    pattern: /\b(dna|genome|genetic|chromosome|helix)\b/i,
    assetId: 'science-dna',
    domain: '2d',
  },
  {
    pattern: /\b(server|datacenter|data\s*center|cloud\s*rack|mainframe)\b/i,
    assetId: 'technology-server',
    domain: '2d',
  },
  {
    pattern: /\b(chip|semiconductor|wafer|transistor|microchip|silicon|foundry)\b/i,
    assetId: 'wafer-chip',
    domain: '2d',
  },
  {
    pattern: /\b(microscope|laboratory|specimen|biology|cell)\b/i,
    assetId: 'microscope',
    domain: '2d',
  },
  {
    pattern: /\b(medicine|capsule|pill|drug|prescription|vaccine|dose)\b/i,
    assetId: 'medical-capsule',
    domain: '2d',
  },
  {
    pattern: /\b(neural\s*net|artificial\s*intelligence|machine\s*learning|algorithm)\b/i,
    assetId: 'neural-network',
    domain: '2d',
  },
  {
    pattern: /\b(satellite|orbit\w*|outer\s*space|spacecraft|gps\s*constellation)\b/i,
    assetId: 'satellite-orbit',
    domain: '2d',
  },
  {
    pattern: /\b(book|textbook|library|manual|reading)\b/i,
    assetId: 'everyday-book',
    domain: '2d',
  },
  {
    pattern: /\b(lamp|desk\s*lamp|lightbulb|study\s*light)\b/i,
    assetId: 'everyday-lamp',
    domain: '2d',
  },
  {
    pattern: /\b(apple|fruit|produce|nutrition)\b/i,
    assetId: 'food-apple',
    domain: '2d',
  },
  {
    pattern: /\b(bowl|meal|food|soup|dish|cooking)\b/i,
    assetId: 'food-bowl',
    domain: '2d',
  },
  {
    pattern: /\b(megaphone|broadcast|campaign|announcement|rally)\b/i,
    assetId: 'editorial-megaphone',
    domain: '2d',
  },
  {
    pattern: /\b(shopping|retail|bag|ecommerce|order|delivery\s*bag)\b/i,
    assetId: 'business-shopping-bag',
    domain: '2d',
  },
  {
    pattern: /\b(briefcase|ransom|luggage|case)\b/i,
    assetId: 'briefcase',
    domain: '2d',
  },
  {
    pattern: /\b(cash|money|banknote|currency|dollar|budget)\b/i,
    assetId: 'cash-stack',
    domain: '2d',
  },
  {
    pattern: /\b(parachute|skydive|bailout)\b/i,
    assetId: 'parachute',
    domain: '2d',
  },
  {
    pattern: /\b(storm|thunder|lightning|raincloud|hurricane)\b/i,
    assetId: 'storm-cloud',
    domain: '2d',
  },
  {
    pattern: /\b(parliament|capitol|senate|congress|government|legislation)\b/i,
    assetId: 'parliament-dome',
    domain: '2d',
  },
  {
    pattern: /\b(court|law|justice|verdict|gavel|judge|trial)\b/i,
    assetId: 'gavel-scales',
    domain: '2d',
  },
  {
    pattern: /\b(radio|antenna|signal\s*tower|telecom|5g)\b/i,
    assetId: 'radio-tower',
    domain: '2d',
  },
  {
    pattern: /\b(radar|sonar|beacon|tracking\s*dish)\b/i,
    assetId: 'radar-beacon',
    domain: '2d',
  },
  {
    pattern: /\b(newspaper|headline|press|gazette|clipping)\b/i,
    assetId: 'newspaper-clip',
    domain: '2d',
  },
  {
    pattern: /\b(dossier|case\s*file|report|document|archive|memo)\b/i,
    assetId: 'document-dossier',
    domain: '2d',
  },
  // 3D semantic aliases
  {
    pattern: /\b(headphones?|earcup|audio\s*headset|studio\s*monitor)\b/i,
    assetId: 'product-headphones-over-ear',
    domain: '3d',
  },
  {
    pattern: /\b(glomerulus|nephron|kidney|renal\s*corpuscle|podocyte)\b/i,
    assetId: 'medical-kidney-glomerulus',
    domain: '3d',
  },
  {
    pattern: /\b(turbine|jet\s*engine|rotor|propulsion)\b/i,
    assetId: 'industrial-turbine',
    domain: '3d',
  },
  {
    pattern: /\b(molecule|protein|chemical\s*bond|compound)\b/i,
    assetId: 'medical-molecule',
    domain: '3d',
  },
  {
    pattern: /\b(smartphone|mobile\s*phone|handset|app\s*device)\b/i,
    assetId: 'product-phone',
    domain: '3d',
  },
];

/**
 * Semantic concept-to-asset resolver built on top of the canonical registry.
 * Unlike strict `resolveMotionAsset`, this maps natural-language visual concepts
 * and storyboard aliases (e.g. "car", "highway traffic", "doctor") to the best
 * canonical asset without silently returning unrelated presets.
 */
export function resolveSemanticMotionAsset(
  query: string,
  options?: {
    domain?: '2d' | '3d';
    preferredCategory?: MotionAssetDescriptor['category'];
    excludeIds?: readonly string[];
  },
): SemanticAssetResolution {
  const trimmed = query.trim();
  if (!trimmed) {
    return {
      query,
      matchType: 'unresolved',
      fallbackUsed: false,
      diagnostic: 'Empty semantic asset query.',
    };
  }

  const excluded = new Set(options?.excludeIds ?? []);

  // 1. Exact canonical ID match
  const exact = getMotionAssetById(trimmed);
  if (
    exact &&
    !excluded.has(exact.id) &&
    (!options?.domain || exact.domain === options.domain)
  ) {
    return {
      query,
      resolvedId: exact.id,
      asset: exact,
      matchType: 'exact',
      fallbackUsed: false,
    };
  }

  // 2. Curated semantic alias dictionary
  for (const rule of SEMANTIC_ASSET_ALIAS_RULES) {
    if (options?.domain && rule.domain && rule.domain !== options.domain) continue;
    if (!rule.pattern.test(trimmed)) continue;
    const candidate = getMotionAssetById(rule.assetId);
    if (!candidate || excluded.has(candidate.id)) continue;
    if (options?.domain && candidate.domain !== options.domain) continue;
    return {
      query,
      resolvedId: candidate.id,
      asset: candidate,
      matchType: 'alias',
      fallbackUsed: true,
      diagnostic: `Resolved semantic concept "${trimmed}" -> "${candidate.id}" via alias dictionary.`,
    };
  }

  // 3. Weighted token overlap against canonical asset tags, names, and categories
  const tokens = trimmed
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .split(/\s+/)
    .filter(token => token.length >= 3);

  if (tokens.length > 0) {
    let bestAsset: MotionAssetDescriptor | undefined;
    let bestScore = 0;

    for (const asset of MOTION_ASSET_REGISTRY) {
      if (excluded.has(asset.id)) continue;
      if (options?.domain && asset.domain !== options.domain) continue;
      if (asset.status !== 'available' && asset.domain === '2d') continue;

      let score = 0;
      const idTokens = asset.id.toLowerCase().split('-');
      const nameLower = asset.name.toLowerCase();
      const tagSet = new Set(asset.tags.map(t => t.toLowerCase()));

      for (const tok of tokens) {
        if (idTokens.includes(tok)) score += 5;
        if (tagSet.has(tok)) score += 4;
        else if (asset.tags.some(t => t.toLowerCase().includes(tok) || tok.includes(t.toLowerCase()))) score += 2;
        if (nameLower.includes(tok)) score += 2;
      }

      if (options?.preferredCategory && asset.category === options.preferredCategory) {
        score += 2;
      }

      if (score > bestScore) {
        bestScore = score;
        bestAsset = asset;
      }
    }

    if (bestAsset && bestScore >= 4) {
      return {
        query,
        resolvedId: bestAsset.id,
        asset: bestAsset,
        matchType: 'tag-match',
        fallbackUsed: true,
        diagnostic: `Resolved semantic concept "${trimmed}" -> "${bestAsset.id}" via registry tag score (${bestScore}).`,
      };
    }
  }

  return {
    query,
    matchType: 'unresolved',
    fallbackUsed: false,
    diagnostic: `No canonical ${options?.domain ?? '2d/3d'} asset matched semantic concept "${trimmed}".`,
  };
}

const SEMVER_PATTERN = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-((?:0|[1-9]\d*|\d*[A-Za-z-][0-9A-Za-z-]*)(?:\.(?:0|[1-9]\d*|\d*[A-Za-z-][0-9A-Za-z-]*))*))?(?:\+([0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*))?$/;



export type MotionAssetDiagnosticCode =
  | 'duplicate-id'
  | 'empty-name'
  | 'missing-tags'
  | 'missing-genres'
  | 'unknown-category'
  | 'invalid-version'
  | 'invalid-status'
  | 'missing-renderer-capability'
  | 'invalid-renderer-capability'
  | 'renderer-strategy-mismatch'
  | 'invalid-render-strategy'
  | 'invalid-render-domain';

export interface MotionAssetDiagnostic {
  code: MotionAssetDiagnosticCode;
  assetId: string;
  message: string;
}

export function inspectMotionAssetRegistry(
  registry: readonly MotionAssetDescriptor[] = MOTION_ASSET_REGISTRY,
): MotionAssetDiagnostic[] {
  const diagnostics: MotionAssetDiagnostic[] = [];
  const seenIds = new Set<string>();

  for (const asset of registry) {
    if (seenIds.has(asset.id)) {
      diagnostics.push({
        code: 'duplicate-id',
        assetId: asset.id,
        message: `Asset ID "${asset.id}" is registered more than once.`,
      });
    }
    seenIds.add(asset.id);

    if (!['2d', '3d'].includes(asset.domain)) {
      diagnostics.push({
        code: 'invalid-render-domain',
        assetId: asset.id,
        message: `Asset domain "${String(asset.domain)}" is not supported.`,
      });
    }
    if (!['canvas-procedural', 'three-dedicated', 'three-generic', 'three-gltf'].includes(asset.renderStrategy)) {
      diagnostics.push({
        code: 'invalid-render-strategy',
        assetId: asset.id,
        message: `Render strategy "${String(asset.renderStrategy)}" is not supported.`,
      });
    }

    if (!asset.name.trim()) {
      diagnostics.push({ code: 'empty-name', assetId: asset.id, message: 'Asset name must not be empty.' });
    }
    if (asset.tags.length === 0) {
      diagnostics.push({ code: 'missing-tags', assetId: asset.id, message: 'Asset must have at least one semantic tag.' });
    }
    if (asset.genres.length === 0) {
      diagnostics.push({ code: 'missing-genres', assetId: asset.id, message: 'Asset must declare at least one supported genre.' });
    }
    if (!SEMVER_PATTERN.test(asset.version)) {
      diagnostics.push({ code: 'invalid-version', assetId: asset.id, message: `Asset version "${asset.version}" must use MAJOR.MINOR.PATCH format.` });
    }
    if (!['available', 'experimental', 'deprecated'].includes(asset.status)) {
      diagnostics.push({ code: 'invalid-status', assetId: asset.id, message: `Asset lifecycle status "${asset.status}" is not supported.` });
    }
    const capabilityKeys = [
      'browserCanvas',
      'browserThree',
      'browserWebglFallback',
      'browserWebmExport',
      'chromiumExport',
      'svgFallback',
    ] as const;
    const supportedCapabilityValues: readonly string[] = [
      'native',
      'approximation',
      'unavailable',
      'unsupported',
      'not-applicable',
    ];
    const capabilities = asset.rendererCapabilities as unknown as Record<string, unknown>;
    for (const key of capabilityKeys) {
      const value = capabilities?.[key];
      if (value === undefined || value === null) {
        diagnostics.push({
          code: 'missing-renderer-capability',
          assetId: asset.id,
          message: `Renderer capability "${key}" must be explicitly declared.`,
        });
      } else if (!supportedCapabilityValues.includes(String(value))) {
        diagnostics.push({
          code: 'invalid-renderer-capability',
          assetId: asset.id,
          message: `Renderer capability "${key}" has unsupported value "${String(value)}".`,
        });
      }
    }

    const strategyMismatch =
      asset.renderStrategy === 'canvas-procedural'
        ? capabilities?.browserCanvas !== 'native' ||
          capabilities?.browserThree !== 'unsupported' ||
          capabilities?.browserWebglFallback !== 'not-applicable' ||
          capabilities?.browserWebmExport !== 'native'
        : capabilities?.browserCanvas !== 'unsupported' ||
          capabilities?.browserThree !== 'native' ||
          !['approximation', 'unavailable'].includes(String(capabilities?.browserWebglFallback)) ||
          capabilities?.browserWebmExport !== 'native';
    const domainStrategyMismatch =
      (asset.domain === '2d' && asset.renderStrategy !== 'canvas-procedural') ||
      (asset.domain === '3d' && asset.renderStrategy === 'canvas-procedural');
    if (strategyMismatch || domainStrategyMismatch) {
      diagnostics.push({
        code: 'renderer-strategy-mismatch',
        assetId: asset.id,
        message: `Declared renderer capabilities do not match the "${asset.renderStrategy}" implementation strategy.`,
      });
    }
    if (
      asset.status === 'available' &&
      (capabilities?.chromiumExport !== 'native')
    ) {
      diagnostics.push({
        code: 'renderer-strategy-mismatch',
        assetId: asset.id,
        message: 'Available production assets must declare a native Chromium export path.',
      });
    }

    if (!MOTION_ASSET_TAXONOMY.includes(asset.category)) {
      diagnostics.push({ code: 'unknown-category', assetId: asset.id, message: `Asset category "${asset.category}" is not in the canonical taxonomy.` });
    }
    for (const category of asset.secondaryCategories ?? []) {
      if (!MOTION_ASSET_TAXONOMY.includes(category)) {
        diagnostics.push({ code: 'unknown-category', assetId: asset.id, message: `Secondary asset category "${category}" is not in the canonical taxonomy.` });
      }
    }
  }

  return diagnostics;
}
