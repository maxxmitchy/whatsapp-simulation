import {
  buildArchivalFootnoteLayer,
  buildArtPlateBackdropLayers,
  buildAtmosphericDepthLayer,
  buildBorderlessActHeader,
  buildCinematicSubtitleLayers,
  createEditorialGrid,
  createStaticImageAsset,
  fadeInOutTrack,
  fadeInTrack,
  makeDriftCamera,
  makeEditorialLayer,
  trackNumber,
  type EditorialGrid,
  type SubtitleCueSpec,
} from './flagshipShowcaseDirector';
import type { MotionAiScenePlan, MotionAiStoryboard } from './motionAiTypes';
import { sanitizeSvgMarkup } from './motionNativePrimitives';
import { resolveMotionStyleSpec } from './motionStyles';
import type { MotionAsset, MotionLayer, MotionProject, MotionScene, MotionThreePrimitive } from './motionTypes';
import {
  buildBlackBoxAct1TailPlacementSvg,
  buildBlackBoxAct2CsmuArmorSvg,
  buildBlackBoxAct3CertificationMatrixSvg,
  buildBlackBoxAct4DualRecordersSvg,
  buildBlackBoxAct5BeaconRecoverySvg,
  buildBlackBoxAct6ReconstructionSvg,
  type BlackBoxSchematicLayout,
} from './storyBlackBoxSchematics';

const SAFE_3D_PRIMITIVES = new Set<MotionThreePrimitive>([
  'silicon-wafer',
  'data-towers',
  'product-phone',
  'product-headphones-over-ear',
  'medical-molecule',
  'pharma-amber-vial',
  'blue-diamond-tablet',
  'security-hardware-key',
  'credential-vault-lock',
  'optical-barcode-scanner',
  'retail-pos-terminal',
  'flight-data-recorder',
  'underwater-locator-beacon',
  'highway-sedan-brake',
  'traffic-wave-ring',
  'editorial-dossier-desk',
  'verification-seal-loupe',
  'grid-power-transformer',
  'domestic-breaker-socket',
  'orbital-satellite',
  'architectural-monument',
  'industrial-turbine',
  'globe',
]);

function escapeXml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function clampText(raw: string, maxLen: number): string {
  const clean = raw.replace(/\s+/g, ' ').trim();
  if (clean.length <= maxLen) return clean;
  const cut = clean.slice(0, maxLen - 1);
  const space = cut.lastIndexOf(' ');
  return `${(space > maxLen * 0.5 ? cut.slice(0, space) : cut).trim()}…`;
}

function splitNarrationIntoCues(scene: MotionAiScenePlan, durationMs: number): SubtitleCueSpec[] {
  const raw = (scene.narration || scene.captionText || scene.title || '').replace(/\s+/g, ' ').trim();
  const sentences = raw
    .split(/(?<=[.!?])\s+/)
    .map(s => s.trim())
    .filter(Boolean);

  const chunks: string[] = [];
  if (sentences.length >= 2) {
    for (const s of sentences) {
      if (chunks.length < 4) {
        chunks.push(clampText(s, 84));
      } else {
        chunks[chunks.length - 1] = clampText(`${chunks[chunks.length - 1]} ${s}`, 92);
      }
    }
  } else if (raw.length > 78) {
    const words = raw.split(' ');
    const mid = Math.ceil(words.length / 2);
    chunks.push(clampText(words.slice(0, mid).join(' '), 84));
    chunks.push(clampText(words.slice(mid).join(' '), 84));
  } else if (raw) {
    chunks.push(raw);
  } else {
    chunks.push(scene.title);
  }

  const usableStart = 250;
  const usableSpan = Math.max(1200, durationMs - 450);
  const slice = Math.floor(usableSpan / chunks.length);
  return chunks.map((text, idx) => ({
    startMs: usableStart + idx * slice,
    endMs: idx === chunks.length - 1 ? durationMs - 200 : usableStart + (idx + 1) * slice - 100,
    text,
  }));
}

export interface ResolvedEditorialPlate {
  id: string;
  name: string;
  src: string;
  byteSize: number;
  scrimColor: string;
  plateOpacity: number;
}

type EditorialPhotoDomain =
  | 'black-box'
  | 'power-energy'
  | 'cyber-tech'
  | 'commerce-systems'
  | 'science-medical'
  | 'transport-urban'
  | 'editorial-civic';

const DOMAIN_PLATE_DECKS: Record<EditorialPhotoDomain, ResolvedEditorialPlate[]> = {
  'black-box': [
    {
      id: 'ai-plate-bb-tail',
      name: 'Aft Tail Avionics Bay Plate',
      src: '/assets/motion/showcases/story-black-box/act1-tail-avionics.jpg',
      byteSize: 679_000,
      scrimColor: 'rgba(7, 10, 18, 0.66)',
      plateOpacity: 0.78,
    },
    {
      id: 'ai-plate-bb-armor',
      name: 'CSMU Titanium Armor Cutaway Plate',
      src: '/assets/motion/showcases/story-black-box/act2-csmu-armor.jpg',
      byteSize: 808_000,
      scrimColor: 'rgba(6, 11, 20, 0.72)',
      plateOpacity: 0.74,
    },
    {
      id: 'ai-plate-bb-fire',
      name: 'Jet-Fuel Furnace Survival Plate',
      src: '/assets/motion/showcases/story-black-box/act3-impact-fire-test.jpg',
      byteSize: 889_000,
      scrimColor: 'rgba(12, 8, 8, 0.68)',
      plateOpacity: 0.76,
    },
    {
      id: 'ai-plate-bb-ocean',
      name: 'Abyssal Seabed ULB Beacon Plate',
      src: '/assets/motion/showcases/story-black-box/act5-deep-ocean-beacon.jpg',
      byteSize: 833_000,
      scrimColor: 'rgba(3, 12, 24, 0.66)',
      plateOpacity: 0.8,
    },
  ],
  'power-energy': [
    {
      id: 'ai-plate-pwr-switch',
      name: 'Architectural Wall Switch Plate',
      src: '/assets/motion/showcases/story-12/act1-wall-switch.jpg',
      byteSize: 739_000,
      scrimColor: 'rgba(7, 11, 20, 0.66)',
      plateOpacity: 0.78,
    },
    {
      id: 'ai-plate-pwr-towers',
      name: 'High-Voltage Transmission Corridor Plate',
      src: '/assets/motion/showcases/story-12/act2-transmission-towers.jpg',
      byteSize: 778_000,
      scrimColor: 'rgba(7, 14, 28, 0.68)',
      plateOpacity: 0.78,
    },
    {
      id: 'ai-plate-pwr-substation',
      name: 'High-Voltage Substation Yard Plate',
      src: '/assets/motion/showcases/story-12/act4-substation-yard.jpg',
      byteSize: 995_000,
      scrimColor: 'rgba(6, 15, 24, 0.68)',
      plateOpacity: 0.78,
    },
    {
      id: 'ai-plate-pwr-grid',
      name: 'Illuminated Regional Skyline Grid Plate',
      src: '/assets/motion/showcases/story-12/act6-grid-control.jpg',
      byteSize: 1_200_000,
      scrimColor: 'rgba(6, 15, 24, 0.68)',
      plateOpacity: 0.76,
    },
  ],
  'cyber-tech': [
    {
      id: 'ai-plate-cyber-desk',
      name: 'Noir Digital Studio Desk Plate',
      src: '/assets/motion/showcases/story-17/act1-noir-desk.jpg',
      byteSize: 640_000,
      scrimColor: 'rgba(7, 10, 18, 0.68)',
      plateOpacity: 0.78,
    },
    {
      id: 'ai-plate-cyber-prism',
      name: 'Optical Signal Refraction Plate',
      src: '/assets/motion/showcases/story-17/act3-urgency-prism.jpg',
      byteSize: 650_000,
      scrimColor: 'rgba(8, 12, 22, 0.68)',
      plateOpacity: 0.76,
    },
    {
      id: 'ai-plate-cyber-loupe',
      name: 'Forensic Inspection Optics Plate',
      src: '/assets/motion/showcases/story-17/act4-forensic-loupe.jpg',
      byteSize: 680_000,
      scrimColor: 'rgba(6, 14, 24, 0.68)',
      plateOpacity: 0.76,
    },
    {
      id: 'ai-plate-cyber-vault',
      name: 'Hardware Security Vault Plate',
      src: '/assets/motion/showcases/story-17/act5-calm-vault.jpg',
      byteSize: 660_000,
      scrimColor: 'rgba(6, 15, 22, 0.68)',
      plateOpacity: 0.78,
    },
  ],
  'commerce-systems': [
    {
      id: 'ai-plate-com-laser',
      name: 'Optical Laser Scanner Counter Plate',
      src: '/assets/motion/showcases/story-18/act1-checkout-laser.jpg',
      byteSize: 700_000,
      scrimColor: 'rgba(7, 11, 20, 0.68)',
      plateOpacity: 0.78,
    },
    {
      id: 'ai-plate-com-ledger',
      name: 'Data Center Server Ledger Plate',
      src: '/assets/motion/showcases/story-18/act3-server-ledger.jpg',
      byteSize: 720_000,
      scrimColor: 'rgba(6, 13, 24, 0.68)',
      plateOpacity: 0.78,
    },
    {
      id: 'ai-plate-com-warehouse',
      name: 'Automated Supply Chain Aisles Plate',
      src: '/assets/motion/showcases/story-18/act5-warehouse-shelves.jpg',
      byteSize: 710_000,
      scrimColor: 'rgba(7, 12, 22, 0.68)',
      plateOpacity: 0.78,
    },
    {
      id: 'ai-plate-com-network',
      name: 'Connected Commerce Operations Plate',
      src: '/assets/motion/showcases/story-18/act6-connected-retail.jpg',
      byteSize: 690_000,
      scrimColor: 'rgba(6, 14, 22, 0.68)',
      plateOpacity: 0.78,
    },
  ],
  'science-medical': [
    {
      id: 'ai-plate-sci-lab',
      name: 'Precision Laboratory Glassware Bench Plate',
      src: '/assets/motion/showcases/story-21/act1-lab-bench.jpg',
      byteSize: 710_000,
      scrimColor: 'rgba(7, 12, 22, 0.68)',
      plateOpacity: 0.78,
    },
    {
      id: 'ai-plate-sci-archive',
      name: 'Scientific Archival Desk Study Plate',
      src: '/assets/motion/showcases/story-21/act3-archival-desk.jpg',
      byteSize: 700_000,
      scrimColor: 'rgba(9, 12, 20, 0.68)',
      plateOpacity: 0.76,
    },
    {
      id: 'ai-plate-sci-clinical',
      name: 'Clinical Research Instrumentation Plate',
      src: '/assets/motion/showcases/story-21/act4-clinical-study.jpg',
      byteSize: 720_000,
      scrimColor: 'rgba(6, 14, 24, 0.68)',
      plateOpacity: 0.78,
    },
    {
      id: 'ai-plate-sci-pivot',
      name: 'Molecular Research Breakthrough Plate',
      src: '/assets/motion/showcases/story-21/act6-research-pivot.jpg',
      byteSize: 730_000,
      scrimColor: 'rgba(6, 13, 22, 0.68)',
      plateOpacity: 0.78,
    },
  ],
  'transport-urban': [
    {
      id: 'ai-plate-tr-freeway',
      name: 'Dusk Metropolitan Highway Corridor Plate',
      src: '/assets/motion/showcases/story-11/act1-dusk-freeway.jpg',
      byteSize: 740_000,
      scrimColor: 'rgba(7, 11, 20, 0.66)',
      plateOpacity: 0.78,
    },
    {
      id: 'ai-plate-tr-brake',
      name: 'Night Highway Tail-Light Cascade Plate',
      src: '/assets/motion/showcases/story-11/act3-brake-cascade.jpg',
      byteSize: 760_000,
      scrimColor: 'rgba(10, 9, 18, 0.68)',
      plateOpacity: 0.78,
    },
    {
      id: 'ai-plate-tr-ring',
      name: 'Aerial Ring-Road Physics Track Plate',
      src: '/assets/motion/showcases/story-11/act4-ring-road.jpg',
      byteSize: 750_000,
      scrimColor: 'rgba(6, 14, 22, 0.68)',
      plateOpacity: 0.78,
    },
    {
      id: 'ai-plate-tr-smooth',
      name: 'Smooth Twilight Traffic Flow Plate',
      src: '/assets/motion/showcases/story-11/act6-smooth-flow.jpg',
      byteSize: 730_000,
      scrimColor: 'rgba(6, 15, 22, 0.66)',
      plateOpacity: 0.78,
    },
  ],
  'editorial-civic': [
    {
      id: 'ai-plate-ed-split',
      name: 'Architectural Editorial Desks Plate',
      src: '/assets/motion/showcases/story-06/act1-split-desks.jpg',
      byteSize: 700_000,
      scrimColor: 'rgba(7, 11, 20, 0.66)',
      plateOpacity: 0.78,
    },
    {
      id: 'ai-plate-ed-studio',
      name: 'Warm Creator Study Desk Plate',
      src: '/assets/motion/showcases/story-06/act2-creator-studio.jpg',
      byteSize: 640_000,
      scrimColor: 'rgba(8, 13, 24, 0.68)',
      plateOpacity: 0.78,
    },
    {
      id: 'ai-plate-ed-review',
      name: 'Independent Reviewer Optics Desk Plate',
      src: '/assets/motion/showcases/story-06/act4-reviewer-desk.jpg',
      byteSize: 745_000,
      scrimColor: 'rgba(6, 15, 22, 0.68)',
      plateOpacity: 0.78,
    },
    {
      id: 'ai-plate-ed-stage',
      name: 'Keynote Auditorium Stage Plate',
      src: '/assets/motion/showcases/story-06/act6-verified-stage.jpg',
      byteSize: 762_000,
      scrimColor: 'rgba(6, 14, 22, 0.68)',
      plateOpacity: 0.78,
    },
  ],
};

const BLACK_BOX_DOMAIN_RE =
  /black\s*box|flight[\s-]*data[\s-]*recorder|cockpit[\s-]*voice[\s-]*recorder|flight[\s-]*recorder|\bfdr\b|\bcvr\b|crash[\s-]*surviv|\bcsmu\b|underwater[\s-]*locator[\s-]*beacon|\bulbs?\b/i;

function isBlackBoxTopic(storyboard: MotionAiStoryboard, prompt?: string): boolean {
  const corpus = `${prompt || ''} ${storyboard.title} ${storyboard.hook || ''} ${storyboard.scenes
    .map(s => `${s.title} ${s.visualDirection}`)
    .join(' ')}`;
  return BLACK_BOX_DOMAIN_RE.test(corpus);
}

export function classifyEditorialPhotoDomain(
  storyboard: MotionAiStoryboard,
  prompt?: string,
): EditorialPhotoDomain {
  if (isBlackBoxTopic(storyboard, prompt)) return 'black-box';
  const corpus = `${prompt || ''} ${storyboard.title} ${storyboard.hook || ''} ${storyboard.scenes
    .map(s => `${s.title} ${s.kicker || ''} ${s.visualDirection}`)
    .join(' ')}`.toLowerCase();

  if (/electric|voltage|power\s*grid|substation|transformer|turbine|solar|wind|nuclear|battery|energy|socket|kilovolt|hydro|fusion|climate/.test(corpus)) {
    return 'power-energy';
  }
  if (/medicine|drug|pharma|clinic|biology|cell|dna|blood|kidney|heart|brain|vaccine|protein|virus|chemist|lab|hospital|patient|pharmacy|health|ocean|vent|deep-sea|ecosystem/.test(corpus)) {
    return 'science-medical';
  }
  if (/traffic|highway|freeway|railway|train|car|vehicle|aviation|aircraft|flight|bridge|tunnel|shipping|port|city|urban|commut|transit|rocket|orbit|space/.test(corpus)) {
    return 'transport-urban';
  }
  if (/password|phish|hack|cyber|encrypt|security|credential|mfa|passkey|malware|firewall|quantum|microchip|silicon|algorithm|ai\b|neural|internet|cable|server|headphone|acoustic|sound\s*wave|noise-cancell/.test(corpus)) {
    return 'cyber-tech';
  }
  if (/barcode|retail|warehouse|inventory|supply\s*chain|checkout|pos|market|economy|bank|currency|payment|trade|factory|manufactur|logistics|ledger|price/.test(corpus)) {
    return 'commerce-systems';
  }
  return 'editorial-civic';
}

function resolveEditorialArtPlate(
  scene: MotionAiScenePlan,
  storyboard: MotionAiStoryboard,
  idx: number,
  totalScenes: number,
  domain: EditorialPhotoDomain,
  usedPlateIds: Set<string>,
): ResolvedEditorialPlate | undefined {
  // Keep clean visual rhythm: obsidian museum finale and one telemetry middle act stay clean atmospheric stages
  const isFinal = idx === totalScenes - 1;
  if (isFinal) return undefined;
  const isCleanTelemetryBreather =
    totalScenes >= 5 &&
    (idx === 2 || (totalScenes >= 7 && idx === 4)) &&
    domain !== 'black-box';
  if (isCleanTelemetryBreather) return undefined;

  const text = `${scene.title} ${scene.kicker || ''} ${scene.visualDirection} ${scene.narration}`.toLowerCase();

  if (domain === 'black-box') {
    const deck = DOMAIN_PLATE_DECKS['black-box'];
    if (/ocean|sea\b|seabed|saltwater|water|beacon|ping|sonar|37\.5|submerg|abyss|hydrophone|depth|6,000|6000/.test(text)) {
      return deck[3];
    }
    if (/fire|flame|furnace|kerosene|1,100|1100|3,400|3400|crush|steel\s*pin|pin\s*drop|certif|torture|cannon|ed-112/.test(text)) {
      return deck[2];
    }
    if (/armor|layer|titanium|silica|insulat|csmu|memory\s*unit|solid.?state|heat\s*shield|cutaway|vault|fortress/.test(text)) {
      return deck[1];
    }
    if (idx === 0 || /tail|orange|aft|empennage|fuselage|cabin|mount|intro|not\s*black/.test(text)) {
      return deck[0];
    }
    return deck[idx % deck.length];
  }

  // Pick a non-repeating curated zero-text plate from the matched domain deck
  const deck = DOMAIN_PLATE_DECKS[domain];
  const unused = deck.find(plate => !usedPlateIds.has(plate.id));
  const chosen = unused ?? deck[idx % deck.length];
  usedPlateIds.add(chosen.id);
  return chosen;
}

function resolveBlackBoxBespokeSchematic(
  scene: MotionAiScenePlan,
  layout: BlackBoxSchematicLayout,
  usedKeys: Set<string>,
): { svgMarkup: string; preferFullWidth: boolean } | undefined {
  if (scene.customSvgMarkup) return undefined;
  const text = `${scene.title} ${scene.kicker || ''} ${scene.visualDirection} ${scene.narration}`.toLowerCase();

  if (!usedKeys.has('beacon') && /ocean|sea|water|beacon|ping|sonar|37\.5|hydrophone|submerg|abyss/.test(text)) {
    usedKeys.add('beacon');
    return { svgMarkup: buildBlackBoxAct5BeaconRecoverySvg(layout), preferFullWidth: false };
  }
  if (!usedKeys.has('cert') && /3,400|3400|1,100|1100|fire|flame|furnace|cannon|crush|pin|certif|torture|ed-112/.test(text)) {
    usedKeys.add('cert');
    return { svgMarkup: buildBlackBoxAct3CertificationMatrixSvg(layout), preferFullWidth: false };
  }
  if (!usedKeys.has('armor') && /armor|layer|titanium|silica|insulat|csmu|fortress|shield|cutaway|vault/.test(text)) {
    usedKeys.add('armor');
    return { svgMarkup: buildBlackBoxAct2CsmuArmorSvg(layout), preferFullWidth: true };
  }
  if (!usedKeys.has('dual') && /\bfdr\b|\bcvr\b|cockpit\s*voice|two\s*box|dual|parameter|audio\s*channel|voice\s*recorder/.test(text)) {
    usedKeys.add('dual');
    return { svgMarkup: buildBlackBoxAct4DualRecordersSvg(layout), preferFullWidth: false };
  }
  if (!usedKeys.has('forensic') && /lab|forensic|reconstruct|investigat|ntsb|clean|directive|safer|extract/.test(text)) {
    usedKeys.add('forensic');
    return { svgMarkup: buildBlackBoxAct6ReconstructionSvg(layout), preferFullWidth: true };
  }
  if (!usedKeys.has('tail') && /tail|orange|aft|empennage|fuselage|mount|not\s*black/.test(text)) {
    usedKeys.add('tail');
    return { svgMarkup: buildBlackBoxAct1TailPlacementSvg(layout), preferFullWidth: false };
  }
  return undefined;
}

function resolve3DHeroPrimitive(
  scene: MotionAiScenePlan,
  blackBoxContext = false,
): MotionThreePrimitive | undefined {
  const text = `${scene.title} ${scene.visualDirection} ${scene.narration}`.toLowerCase();
  const explicit = scene.use3DVisual;

  // Domain-accurate aerospace override: never fall back to a generic turbine on a Black Box scene
  if (/underwater|beacon|pinger|sonar|37\.5|ocean floor|seabed|abyss|hydrophone|submerg/.test(text)) {
    return 'underwater-locator-beacon';
  }
  if (
    /black\s*box|flight[\s-]*data[\s-]*recorder|cockpit[\s-]*voice|flight[\s-]*recorder|\bcsmu\b|\bfdr\b|\bcvr\b|crash[\s-]*surviv/.test(text) ||
    (blackBoxContext && (!explicit || explicit === 'none' || explicit === 'industrial-turbine'))
  ) {
    return 'flight-data-recorder';
  }

  if (explicit && explicit !== 'none') {
    const mapped = explicit === 'globe-3d' ? 'globe' : explicit;
    if (SAFE_3D_PRIMITIVES.has(mapped as MotionThreePrimitive)) {
      return mapped as MotionThreePrimitive;
    }
  }
  if (/barcode|scanner|laser|gtin|checkout/.test(text)) return 'optical-barcode-scanner';
  if (/pos|receipt|till|register|retail/.test(text)) return 'retail-pos-terminal';
  if (/traffic\s*wave|phantom\s*jam|ring\s*road|shockwave.*traffic|backward.*wave/.test(text)) return 'traffic-wave-ring';
  if (/traffic|highway|freeway|brake\s*light|braking|tailgat|commuter|sedan|car\s*queue/.test(text)) return 'highway-sedan-brake';
  if (/reviewer|independent\s*review|verification\s*seal|loupe|audit|approval\s*gate|governance/.test(text)) return 'verification-seal-loupe';
  if (/dossier|question\s*set|quizare|creator\s*role|citation|reference\s*folio|authoring/.test(text)) return 'editorial-dossier-desk';
  if (/substation|transformer|step-up|step-down|high-voltage|transmission\s*line|power\s*grid|kilovolt/.test(text)) return 'grid-power-transformer';
  if (/wall\s*socket|outlet|breaker\s*panel|circuit\s*breaker|electricity\s*meter|home\s*wiring|light\s*switch/.test(text)) return 'domestic-breaker-socket';
  if (/phish|password|vault|lock|encrypt|credential/.test(text)) return 'credential-vault-lock';
  if (/mfa|passkey|hardware key|two-factor|authentication/.test(text)) return 'security-hardware-key';
  if (/headphone|audio|acoustic|sound\s*wave|noise-cancell|microphone|earcup/.test(text)) return 'product-headphones-over-ear';
  if (/turbine|jet|engine|rotor|generator|hydro/.test(text)) return 'industrial-turbine';
  if (/satellite|gps|orbit|space|signal|radar|antenna/.test(text)) return 'orbital-satellite';
  if (/chip|silicon|processor|microchip|semiconductor|circuit|quantum/.test(text)) return 'silicon-wafer';
  if (/vial|serum|antibiotic|insulin|dosage|prescription|pharmacy/.test(text)) return 'pharma-amber-vial';
  if (/tablet|pill|capsule|oral\s*drug/.test(text)) return 'blue-diamond-tablet';
  if (/molecule|drug|medicine|clinical|cell|blood|vaccine|protein|dna|vent|chemosynthesis|mineral/.test(text)) return 'medical-molecule';
  if (/server|database|cloud|ledger|network|analytics|stock|market|bank/.test(text)) return 'data-towers';
  if (/phone|message|alert|sms|app|mobile/.test(text)) return 'product-phone';
  if (/monument|city|bridge|architecture|railway|tunnel|mountain|history|building/.test(text)) return 'architectural-monument';
  if (/world|global|planet|continent|trade\s*route|earth|ocean|climate/.test(text)) return 'globe';
  return undefined;
}

/**
 * Generates a high-craft, sanitized editorial SVG schematic from ANY scene's structured data
 * (cutawayStrata, comparisonCards, chartData, checklistItems, timelineEvents, or beats).
 */
function buildUniversalEditorialSchematicSvg(
  scene: MotionAiScenePlan,
  accent: string,
  secondaryAccent: string,
  wide: boolean,
  has3DPair: boolean,
): string {
  const w = wide ? (has3DPair ? 640 : 1120) : 596;
  const h = wide ? (has3DPair ? 316 : 268) : 326;

  // 1. Cutaway Strata Layout
  if (scene.cutawayStrata && scene.cutawayStrata.length > 0) {
    const strata = scene.cutawayStrata.slice(0, 4);
    const rowH = Math.floor((h - 86) / strata.length) - 8;
    const rows = strata.map((item, idx) => {
      const y = 64 + idx * (rowH + 8);
      const col = item.color || (idx % 2 === 0 ? accent : secondaryAccent);
      return `
        <rect x="26" y="${y}" width="${w - 52}" height="${rowH}" rx="10" fill="#0c1728" stroke="${escapeXml(col)}" stroke-opacity="0.58" stroke-width="1.3"/>
        <rect x="26" y="${y}" width="6" height="${rowH}" rx="3" fill="${escapeXml(col)}"/>
        <text x="46" y="${y + Math.min(22, Math.round(rowH * 0.42))}" font-family="IBM Plex Mono, monospace" font-size="10.5" font-weight="700" fill="${escapeXml(col)}" letter-spacing="1.2">LAYER 0${idx + 1}</text>
        <text x="46" y="${y + Math.min(44, Math.round(rowH * 0.78))}" font-family="Plus Jakarta Sans, sans-serif" font-size="15" font-weight="700" fill="#f8fafc">${escapeXml(clampText(item.label, 48))}</text>
        ${item.sublabel ? `<text x="${w - 40}" y="${y + Math.min(44, Math.round(rowH * 0.78))}" text-anchor="end" font-family="Plus Jakarta Sans, sans-serif" font-size="12" fill="#94a3b8">${escapeXml(clampText(item.sublabel, 40))}</text>` : ''}
      `;
    });
    return sanitizeSvgMarkup(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">
      <rect x="6" y="6" width="${w - 12}" height="${h - 12}" rx="16" fill="#07101d" fill-opacity="0.95" stroke="#1e293b" stroke-width="1.4"/>
      <text x="26" y="36" font-family="IBM Plex Mono, monospace" font-size="11" font-weight="700" fill="${escapeXml(accent)}" letter-spacing="1.6">SECTIONAL ARCHITECTURE · ${escapeXml(clampText(scene.kicker || scene.title, 44).toUpperCase())}</text>
      <line x1="26" y1="49" x2="${w - 26}" y2="49" stroke="#1e293b" stroke-width="1"/>
      ${rows.join('\n')}
    </svg>`);
  }

  // 2. Comparison Split Layout
  if (scene.comparisonCards && scene.comparisonCards.length >= 2) {
    const cards = scene.comparisonCards.slice(0, 2);
    const sideBySide = wide && !has3DPair;
    const cardBlocks = cards.map((card, idx) => {
      const col = card.color || (idx === 0 ? accent : secondaryAccent);
      if (sideBySide) {
        const cw = Math.floor((w - 76) / 2);
        const cx = 26 + idx * (cw + 24);
        return `
          <rect x="${cx}" y="68" width="${cw}" height="${h - 92}" rx="13" fill="#0c1626" stroke="${escapeXml(col)}" stroke-opacity="0.65" stroke-width="1.4"/>
          <rect x="${cx}" y="68" width="${cw}" height="4" rx="2" fill="${escapeXml(col)}"/>
          <text x="${cx + 22}" y="102" font-family="IBM Plex Mono, monospace" font-size="11" font-weight="700" fill="${escapeXml(col)}" letter-spacing="1.4">${escapeXml((card.badge || `CASE 0${idx + 1}`).toUpperCase())}</text>
          <text x="${cx + 22}" y="138" font-family="Plus Jakarta Sans, sans-serif" font-size="19" font-weight="700" fill="#f8fafc">${escapeXml(clampText(card.title, 34))}</text>
          <text x="${cx + 22}" y="172" font-family="Plus Jakarta Sans, sans-serif" font-size="13.5" fill="#cbd5e1">${escapeXml(clampText(card.detail, 64))}</text>
        `;
      }
      const ch = Math.floor((h - 88) / 2);
      const cy = 64 + idx * (ch + 12);
      return `
        <rect x="26" y="${cy}" width="${w - 52}" height="${ch}" rx="12" fill="#0c1626" stroke="${escapeXml(col)}" stroke-opacity="0.65" stroke-width="1.4"/>
        <rect x="26" y="${cy}" width="6" height="${ch}" rx="3" fill="${escapeXml(col)}"/>
        <text x="46" y="${cy + 26}" font-family="IBM Plex Mono, monospace" font-size="10.5" font-weight="700" fill="${escapeXml(col)}" letter-spacing="1.4">${escapeXml((card.badge || `CASE 0${idx + 1}`).toUpperCase())}</text>
        <text x="46" y="${cy + 54}" font-family="Plus Jakarta Sans, sans-serif" font-size="17" font-weight="700" fill="#f8fafc">${escapeXml(clampText(card.title, 44))}</text>
        <text x="46" y="${cy + 80}" font-family="Plus Jakarta Sans, sans-serif" font-size="13" fill="#cbd5e1">${escapeXml(clampText(card.detail, 68))}</text>
      `;
    });
    return sanitizeSvgMarkup(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">
      <rect x="6" y="6" width="${w - 12}" height="${h - 12}" rx="16" fill="#07101d" fill-opacity="0.95" stroke="#1e293b" stroke-width="1.4"/>
      <text x="26" y="36" font-family="IBM Plex Mono, monospace" font-size="11" font-weight="700" fill="${escapeXml(accent)}" letter-spacing="1.6">EDITORIAL COMPARISON · ${escapeXml(clampText(scene.title, 44).toUpperCase())}</text>
      <line x1="26" y1="49" x2="${w - 26}" y2="49" stroke="#1e293b" stroke-width="1"/>
      ${cardBlocks.join('\n')}
    </svg>`);
  }

  // 3. Data Telemetry / Chart Layout
  if ((scene.chartData && scene.chartData.length > 0) || typeof scene.metricTo === 'number') {
    const bars = (scene.chartData && scene.chartData.length > 0
      ? scene.chartData.slice(0, 4)
      : [
          { label: scene.metricLabel || 'Primary Metric', value: scene.metricTo ?? 85, color: accent },
          { label: 'Baseline Reference', value: scene.metricFrom ?? 40, color: secondaryAccent },
        ]);
    const maxVal = Math.max(1, ...bars.map(b => Math.abs(b.value)));
    const barWMax = w - 72;
    const rowStep = Math.floor((h - 86) / bars.length);
    const barBlocks = bars.map((bar, idx) => {
      const y = 70 + idx * rowStep;
      const bw = Math.max(48, Math.round((Math.abs(bar.value) / maxVal) * barWMax));
      const col = bar.color || (idx % 2 === 0 ? accent : secondaryAccent);
      return `
        <text x="36" y="${y + 13}" font-family="IBM Plex Mono, monospace" font-size="11" font-weight="700" fill="#e2e8f0" letter-spacing="1">${escapeXml(clampText(bar.label, 38).toUpperCase())}</text>
        <text x="${w - 36}" y="${y + 13}" text-anchor="end" font-family="IBM Plex Mono, monospace" font-size="11.5" font-weight="700" fill="${escapeXml(col)}">${escapeXml(String(bar.value))}${scene.metricUnit ? ` ${escapeXml(scene.metricUnit)}` : ''}</text>
        <rect x="36" y="${y + 22}" width="${barWMax}" height="13" rx="6.5" fill="#132238"/>
        <rect x="36" y="${y + 22}" width="${bw}" height="13" rx="6.5" fill="${escapeXml(col)}"/>
      `;
    });
    return sanitizeSvgMarkup(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">
      <rect x="6" y="6" width="${w - 12}" height="${h - 12}" rx="16" fill="#07101d" fill-opacity="0.95" stroke="#1e293b" stroke-width="1.4"/>
      <text x="36" y="36" font-family="IBM Plex Mono, monospace" font-size="11" font-weight="700" fill="${escapeXml(accent)}" letter-spacing="1.6">TELEMETRY LEDGER · ${escapeXml(clampText(scene.metricLabel || scene.title, 42).toUpperCase())}</text>
      <line x1="36" y1="49" x2="${w - 36}" y2="49" stroke="#1e293b" stroke-width="1"/>
      ${barBlocks.join('\n')}
    </svg>`);
  }

  // 4. Structured Process / Checklist / Timeline / Visual Beats Ledger
  const items: Array<{ code: string; title: string; detail: string; color: string }> = [];
  if (scene.checklistItems?.length) {
    scene.checklistItems.slice(0, 4).forEach((c, idx) => {
      items.push({
        code: `0${idx + 1}`,
        title: clampText(c.text, 56),
        detail: c.status.toUpperCase(),
        color: c.status === 'fail' ? '#f43f5e' : idx % 2 === 0 ? accent : secondaryAccent,
      });
    });
  } else if (scene.timelineEvents?.length) {
    scene.timelineEvents.slice(0, 4).forEach((t, idx) => {
      items.push({
        code: clampText(t.date, 10),
        title: clampText(t.label, 52),
        detail: t.highlight ? 'KEY MILESTONE' : 'TIMELINE',
        color: t.highlight ? accent : secondaryAccent,
      });
    });
  } else if (scene.evidenceCards?.length) {
    scene.evidenceCards.slice(0, 4).forEach((e, idx) => {
      items.push({
        code: `0${idx + 1}`,
        title: clampText(e.title, 44),
        detail: clampText(e.subtitle, 40),
        color: idx % 2 === 0 ? accent : secondaryAccent,
      });
    });
  } else if (scene.beats?.length) {
    scene.beats.slice(0, 3).forEach((b, idx) => {
      items.push({
        code: `0${idx + 1}`,
        title: clampText(b.subjectFocus || b.onScreenText || b.visualEvent, 48),
        detail: clampText(b.visualEvent, 52),
        color: idx % 2 === 0 ? accent : secondaryAccent,
      });
    });
  } else {
    items.push(
      { code: '01', title: clampText(scene.title, 48), detail: clampText(scene.visualDirection, 58), color: accent },
      { code: '02', title: 'Core Mechanism', detail: clampText(scene.captionText || scene.narration, 58), color: secondaryAccent },
    );
  }

  const rowH = Math.min(62, Math.floor((h - 80) / Math.max(1, items.length)) - 8);
  const rows = items.map((item, idx) => {
    const y = 64 + idx * (rowH + 8);
    return `
      <rect x="26" y="${y}" width="${w - 52}" height="${rowH}" rx="10" fill="#0c1626" stroke="${escapeXml(item.color)}" stroke-opacity="0.55" stroke-width="1.2"/>
      <rect x="40" y="${y + Math.round((rowH - 22) / 2)}" width="44" height="22" rx="6" fill="${escapeXml(item.color)}" fill-opacity="0.18"/>
      <text x="62" y="${y + Math.round(rowH / 2) + 4}" text-anchor="middle" font-family="IBM Plex Mono, monospace" font-size="10.5" font-weight="700" fill="${escapeXml(item.color)}">${escapeXml(item.code)}</text>
      <text x="98" y="${y + Math.round(rowH * 0.44)}" font-family="Plus Jakarta Sans, sans-serif" font-size="14.5" font-weight="700" fill="#f8fafc">${escapeXml(item.title)}</text>
      <text x="98" y="${y + Math.round(rowH * 0.80)}" font-family="Plus Jakarta Sans, sans-serif" font-size="12" fill="#94a3b8">${escapeXml(item.detail)}</text>
    `;
  });

  return sanitizeSvgMarkup(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">
    <rect x="6" y="6" width="${w - 12}" height="${h - 12}" rx="16" fill="#07101d" fill-opacity="0.95" stroke="#1e293b" stroke-width="1.4"/>
    <text x="26" y="36" font-family="IBM Plex Mono, monospace" font-size="11" font-weight="700" fill="${escapeXml(accent)}" letter-spacing="1.6">VISUAL BREAKDOWN · ${escapeXml(clampText(scene.kicker || scene.title, 44).toUpperCase())}</text>
    <line x1="26" y1="49" x2="${w - 26}" y2="49" stroke="#1e293b" stroke-width="1"/>
    ${rows.join('\n')}
  </svg>`);
}

function buildEditorialFlowHairline(opts: {
  id: string;
  name: string;
  grid: EditorialGrid;
  durationMs: number;
  yLandscape: number;
  yPortrait: number;
  color: string;
  startMs?: number;
  endMs?: number;
}): MotionLayer {
  const { id, name, grid, durationMs, yLandscape, yPortrait, color, startMs = 1400, endMs = durationMs } = opts;
  const { portrait, px, py, width } = grid;
  const midMs = Math.round(startMs + (endMs - startMs) * 0.52);
  const finishMs = Math.max(startMs + 800, endMs - 600);

  return makeEditorialLayer({
    id,
    name,
    kind: 'path',
    x: Math.round(width / 2),
    y: portrait ? py(yPortrait) : py(yLandscape),
    width: portrait ? px(540) : px(1040),
    height: 12,
    zIndex: 8,
    color,
    startMs,
    endMs,
    pathConfig: {
      points: [
        { x: 0, y: 0.5 },
        { x: 1, y: 0.5 },
      ],
      strokeColor: color,
      strokeWidth: 2.3,
      glow: true,
      arrowHead: true,
    },
    tracks: [
      trackNumber(`${id}-prog`, 'pathProgress', [
        [startMs, 0, 'ease-out'],
        [midMs, 0.62, 'linear'],
        [finishMs, 1, 'ease-out'],
      ]),
    ],
  });
}

function buildFlagshipScenesForDimensions(params: {
  storyboard: MotionAiStoryboard;
  width: number;
  height: number;
  primaryAccent: string;
  secondaryAccent: string;
  finaleAccent: string;
  domain: EditorialPhotoDomain;
  attachedAssetsMap: Map<string, MotionAsset>;
}): MotionScene[] {
  const { storyboard, width, height, primaryAccent, secondaryAccent, finaleAccent, domain, attachedAssetsMap } = params;
  const grid = createEditorialGrid(width, height);
  const { portrait, px, py, fs, safeLeft, safeWidth } = grid;
  const blackBoxContext = domain === 'black-box';
  const usedBlackBoxSchematics = new Set<string>();
  const usedPlateIds = new Set<string>();
  let splitToggleCount = 0;
  let prevWasWide = false;

  return storyboard.scenes.map((plan, idx) => {
    const isFinal = idx === storyboard.scenes.length - 1;
    const durationMs = Math.max(8000, Math.min(20000, plan.durationMs || 13000));
    const accent = isFinal ? finaleAccent : idx % 2 === 0 ? primaryAccent : secondaryAccent;
    const otherAccent = idx % 2 === 0 ? secondaryAccent : primaryAccent;
    const prefix = `fl-s${idx + 1}`;
    const hero3D = resolve3DHeroPrimitive(plan, blackBoxContext);
    const bespokeBlackBoxSchematic =
      blackBoxContext && !isFinal
        ? resolveBlackBoxBespokeSchematic(plan, portrait ? 'portrait' : 'landscape', usedBlackBoxSchematics)
        : undefined;

    // Deliberate flagship visual rhythm: never allow two consecutive wide-only scenes when a 3D hero can create split contrast
    const wantsWide =
      Boolean(bespokeBlackBoxSchematic?.preferFullWidth) ||
      plan.archetype === 'data-telemetry' ||
      plan.archetype === 'comparison-split';
    const preferWide = wantsWide && (!prevWasWide || !hero3D);
    const has3DPair = Boolean(hero3D) && !isFinal && !preferWide;
    const flippedSplit = has3DPair ? splitToggleCount++ % 2 === 1 : false;
    const wideAsymmetric = !isFinal && !has3DPair && prevWasWide;
    prevWasWide = !isFinal && !has3DPair;

    const cues = splitNarrationIntoCues(plan, durationMs);
    const artPlate = resolveEditorialArtPlate(
      plan,
      storyboard,
      idx,
      storyboard.scenes.length,
      domain,
      usedPlateIds,
    );
    if (artPlate && !attachedAssetsMap.has(artPlate.id)) {
      attachedAssetsMap.set(
        artPlate.id,
        createStaticImageAsset(artPlate.id, artPlate.name, artPlate.src, artPlate.byteSize),
      );
    }

    const backdropLayers: MotionLayer[] = artPlate
      ? buildArtPlateBackdropLayers({
          scenePrefix: prefix,
          assetId: artPlate.id,
          src: artPlate.src,
          grid,
          durationMs,
          plateOpacity: artPlate.plateOpacity,
          scrimColor: artPlate.scrimColor,
          scaleFrom: 1.02,
          scaleTo: 1.08,
        })
      : [
          buildAtmosphericDepthLayer({
            scenePrefix: prefix,
            grid,
            durationMs,
            color: accent,
            opacity: 0.22,
          }),
        ];

    const layers: MotionLayer[] = [
      ...backdropLayers,
      buildArchivalFootnoteLayer({
        id: `${prefix}-footnote`,
        content: clampText(`${storyboard.title} · ACT 0${idx + 1}`, 58).toUpperCase(),
        grid,
        durationMs,
      }),
    ];

    if (isFinal) {
      // Two-Phase Obsidian Museum Finale (calibrated for 16:9 and 9:16 with zero overflow)
      const phaseASplit = Math.round(durationMs * 0.48);
      if (hero3D) {
        layers.push(
          makeEditorialLayer({
            id: `${prefix}-finale-3d`,
            name: `${plan.title} Finale Hero (3D)`,
            kind: 'object-3d',
            x: Math.round(width / 2),
            y: portrait ? py(470) : py(264),
            width: portrait ? px(420) : px(410),
            height: portrait ? py(330) : py(276),
            zIndex: 6,
            color: accent,
            startMs: 0,
            endMs: phaseASplit,
            threeConfig: {
              primitive: hero3D,
              lightingPreset: 'soft-product',
              accentColor: accent,
              turntable: { axis: 'y', speed: 0.24, easing: 'ease-in-out' },
              animationBehaviors: [{ type: 'rotate', axis: 'y', speed: 0.2 }],
              camera: {
                orbitEnabled: false,
                radius: 4.6,
                elevation: 0.7,
                framingPreset: portrait ? 'portrait' : 'landscape',
              },
            },
            tracks: [fadeInOutTrack(`${prefix}-f3d-op`, 0, 900, Math.max(1800, phaseASplit - 900), phaseASplit, 1)],
          }),
        );
      } else {
        const finaleSvg =
          (plan.customSvgMarkup ? sanitizeSvgMarkup(plan.customSvgMarkup) : '') ||
          buildUniversalEditorialSchematicSvg(plan, accent, otherAccent, !portrait, false);
        layers.push(
          makeEditorialLayer({
            id: `${prefix}-finale-svg`,
            name: `${plan.title} Finale Visual`,
            kind: 'svg',
            x: Math.round(width / 2),
            y: portrait ? py(470) : py(264),
            width: portrait ? px(580) : px(920),
            height: portrait ? py(330) : py(268),
            zIndex: 6,
            color: '#f8fafc',
            startMs: 0,
            endMs: phaseASplit,
            svgConfig: { svgMarkup: finaleSvg, fit: 'contain' },
            tracks: [fadeInOutTrack(`${prefix}-fsvg-op`, 0, 900, Math.max(1800, phaseASplit - 900), phaseASplit, 1)],
          }),
        );
      }

      layers.push(
        makeEditorialLayer({
          id: `${prefix}-finale-banner`,
          name: 'Finale Synthesis Banner',
          kind: 'text',
          x: Math.round(width / 2),
          y: portrait ? py(690) : py(448),
          width: portrait ? safeWidth : px(960),
          height: py(38),
          anchorX: 0.5,
          anchorY: 0.5,
          zIndex: 10,
          color: accent,
          startMs: 700,
          endMs: Math.max(2100, phaseASplit - 100),
          textConfig: {
            content: clampText(plan.kicker || storyboard.title, 54).toUpperCase(),
            fontFamily: '"IBM Plex Mono", monospace',
            fontSize: fs(18),
            fontWeight: 700,
            align: 'center',
            letterSpacing: 1.5,
            lineHeight: 1.25,
            revealMode: 'none',
          },
          tracks: [fadeInOutTrack(`${prefix}-fb-op`, 700, 1500, Math.max(1900, phaseASplit - 900), Math.max(2000, phaseASplit - 100), 0.94)],
        }),
        buildEditorialFlowHairline({
          id: `${prefix}-phasea-rule`,
          name: 'Phase A Editorial Hairline',
          grid,
          durationMs: phaseASplit,
          yLandscape: 500,
          yPortrait: 760,
          color: accent,
          startMs: 600,
          endMs: Math.max(2000, phaseASplit - 100),
        }),
        makeEditorialLayer({
          id: `${prefix}-finale-eyebrow`,
          name: 'Closing Thesis Eyebrow',
          kind: 'text',
          x: Math.round(width / 2),
          y: portrait ? py(364) : py(184),
          width: portrait ? safeWidth : px(920),
          height: py(32),
          anchorX: 0.5,
          anchorY: 0.5,
          zIndex: 10,
          color: accent,
          startMs: phaseASplit + 150,
          endMs: durationMs,
          textConfig: {
            content: clampText(`TAKEAWAY · ${plan.kicker || storyboard.title}`, 48).toUpperCase(),
            fontFamily: '"IBM Plex Mono", monospace',
            fontSize: fs(17),
            fontWeight: 700,
            align: 'center',
            letterSpacing: 2.0,
            lineHeight: 1.2,
            revealMode: 'none',
          },
          tracks: [fadeInTrack(`${prefix}-fe-op`, phaseASplit + 150, phaseASplit + 900)],
        }),
        makeEditorialLayer({
          id: `${prefix}-finale-title`,
          name: 'Closing Documentary Thesis',
          kind: 'text',
          x: Math.round(width / 2),
          y: portrait ? py(546) : py(296),
          width: portrait ? safeWidth : px(1020),
          height: portrait ? py(270) : py(144),
          anchorX: 0.5,
          anchorY: 0.5,
          zIndex: 10,
          color: '#f8fafc',
          startMs: phaseASplit + 400,
          endMs: durationMs,
          textConfig: {
            content: clampText(plan.captionText || plan.title, 96),
            fontFamily: '"Playfair Display", Georgia, serif',
            fontSize: fs(portrait ? 31 : 38),
            fontWeight: 700,
            align: 'center',
            letterSpacing: -0.4,
            lineHeight: 1.22,
            revealMode: 'none',
          },
          tracks: [
            fadeInTrack(`${prefix}-ft-op`, phaseASplit + 400, phaseASplit + 1300),
            trackNumber(`${prefix}-ft-y`, 'y', [
              [phaseASplit + 400, portrait ? py(564) : py(312), 'ease-out'],
              [phaseASplit + 1500, portrait ? py(546) : py(296), 'ease-out'],
            ]),
          ],
        }),
        makeEditorialLayer({
          id: `${prefix}-finale-rule`,
          name: 'Closing Thesis Hairline',
          kind: 'path',
          x: Math.round(width / 2),
          y: portrait ? py(716) : py(404),
          width: portrait ? px(420) : px(820),
          height: 8,
          zIndex: 10,
          color: accent,
          startMs: phaseASplit + 700,
          endMs: durationMs,
          pathConfig: {
            points: [
              { x: 0, y: 0.5 },
              { x: 1, y: 0.5 },
            ],
            strokeColor: accent,
            strokeWidth: 2.2,
            glow: true,
            arrowHead: false,
          },
          tracks: [
            trackNumber(`${prefix}-fr-p`, 'pathProgress', [
              [phaseASplit + 700, 0, 'ease-out'],
              [durationMs - 600, 1, 'ease-out'],
            ]),
          ],
        }),
        ...buildCinematicSubtitleLayers(prefix, cues, grid),
      );
    } else {
      const kickerLabel = `0${idx + 1} / ${clampText(plan.kicker || plan.archetype.replace(/-/g, ' '), 28).toUpperCase()}`;
      const svgMarkup =
        (plan.customSvgMarkup ? sanitizeSvgMarkup(plan.customSvgMarkup) : '') ||
        bespokeBlackBoxSchematic?.svgMarkup ||
        buildUniversalEditorialSchematicSvg(plan, accent, otherAccent, !portrait, has3DPair);

      if (has3DPair && hero3D) {
        // Alternate Left-3D/Right-SVG vs Right-3D/Left-SVG so consecutive acts never repeat blocking
        layers.push(
          ...buildBorderlessActHeader({
            scenePrefix: prefix,
            kicker: kickerLabel,
            title: clampText(plan.title, 34),
            subtitle: clampText(plan.captionText || plan.visualDirection, 84),
            accentColor: accent,
            grid,
            durationMs,
            x: portrait ? safeLeft : flippedSplit ? px(740) : safeLeft,
            y: portrait ? py(104) : py(66),
            width: portrait ? safeWidth : px(468),
            titleSize: portrait ? 38 : 30,
          }),
          makeEditorialLayer({
            id: `${prefix}-svg`,
            name: `${plan.title} Editorial Schematic`,
            kind: 'svg',
            x: portrait ? px(360) : flippedSplit ? px(390) : px(890),
            y: portrait ? (flippedSplit ? py(796) : py(486)) : py(326),
            width: portrait ? px(590) : px(640),
            height: portrait ? py(320) : py(310),
            zIndex: 6,
            color: '#f8fafc',
            startMs: 650,
            endMs: durationMs,
            svgConfig: { svgMarkup, fit: 'contain' },
            tracks: [
              fadeInTrack(`${prefix}-svg-op`, 650, 1500),
              trackNumber(`${prefix}-svg-y`, 'y', [
                [650, portrait ? (flippedSplit ? py(814) : py(504)) : py(342), 'ease-out'],
                [1600, portrait ? (flippedSplit ? py(796) : py(486)) : py(326), 'ease-out'],
              ]),
            ],
          }),
          makeEditorialLayer({
            id: `${prefix}-3d`,
            name: `${plan.title} Hero Prop (3D)`,
            kind: 'object-3d',
            x: portrait ? px(360) : flippedSplit ? px(976) : px(264),
            y: portrait ? (flippedSplit ? py(464) : py(812)) : py(398),
            width: portrait ? px(300) : px(276),
            height: portrait ? py(228) : py(216),
            zIndex: 6,
            color: accent,
            startMs: 1900,
            endMs: durationMs,
            threeConfig: {
              primitive: hero3D,
              lightingPreset: flippedSplit ? 'editorial-warm' : 'cool-tech',
              accentColor: accent,
              turntable: { axis: 'y', speed: 0.22, easing: 'ease-in-out' },
              animationBehaviors: [{ type: 'rotate', axis: 'y', speed: 0.2 }],
              camera: {
                orbitEnabled: false,
                radius: 4.8,
                elevation: 0.7,
                framingPreset: portrait ? 'portrait' : 'landscape',
              },
            },
            tracks: [fadeInTrack(`${prefix}-3d-op`, 1900, 2900)],
          }),
          buildEditorialFlowHairline({
            id: `${prefix}-flow`,
            name: `${plan.title} Editorial Signal Line`,
            grid,
            durationMs,
            yLandscape: 534,
            yPortrait: 972,
            color: accent,
          }),
        );
      } else {
        layers.push(
          ...buildBorderlessActHeader({
            scenePrefix: prefix,
            kicker: kickerLabel,
            title: clampText(plan.title, 36),
            accentColor: accent,
            grid,
            durationMs,
            x: safeLeft,
            y: portrait ? py(104) : py(68),
            width: portrait ? safeWidth : px(960),
            titleSize: portrait ? 38 : 34,
          }),
          makeEditorialLayer({
            id: `${prefix}-svg`,
            name: `${plan.title} Wide Schematic`,
            kind: 'svg',
            x: portrait ? Math.round(width / 2) : wideAsymmetric ? px(740) : Math.round(width / 2),
            y: portrait ? (wideAsymmetric ? py(640) : py(580)) : wideAsymmetric ? py(362) : py(342),
            width: portrait ? (wideAsymmetric ? px(560) : px(600)) : wideAsymmetric ? px(920) : px(1120),
            height: portrait ? (wideAsymmetric ? py(420) : py(470)) : wideAsymmetric ? py(236) : py(264),
            zIndex: 6,
            color: '#f8fafc',
            startMs: 550,
            endMs: durationMs,
            svgConfig: { svgMarkup, fit: 'contain' },
            tracks: [
              fadeInTrack(`${prefix}-svg-op`, 550, 1450),
              trackNumber(`${prefix}-svg-y`, 'y', [
                [550, portrait ? (wideAsymmetric ? py(658) : py(598)) : wideAsymmetric ? py(378) : py(358), 'ease-out'],
                [1550, portrait ? (wideAsymmetric ? py(640) : py(580)) : wideAsymmetric ? py(362) : py(342), 'ease-out'],
              ]),
            ],
          }),
          buildEditorialFlowHairline({
            id: `${prefix}-flow`,
            name: `${plan.title} Progression Hairline`,
            grid,
            durationMs,
            yLandscape: 526,
            yPortrait: 880,
            color: accent,
          }),
        );
      }

      layers.push(...buildCinematicSubtitleLayers(prefix, cues, grid));
    }

    return {
      id: plan.id || `s${idx + 1}`,
      name: `${idx + 1}. ${plan.title}`,
      durationMs,
      background: {
        kind: idx % 2 === 0 ? 'noir-stage' : 'studio-backdrop',
        color: '#070c16',
        secondaryColor: idx % 2 === 0 ? '#0d1a2c' : '#081b22',
        grain: 0.022,
      },
      effects: { vignette: 0.32, colorGrade: 'cinematic' },
      transition: idx === 0 ? 'fade' : idx % 2 === 0 ? 'match-dissolve' : 'fade',
      transitionDurationMs: 500,
      camera: makeDriftCamera(`${prefix}-cam`, durationMs, {
        fromZoom: isFinal ? 1.03 : 1.0,
        toZoom: isFinal ? 1.0 : 1.032,
      }),
      notes: plan.narration,
      soundCues: [
        { timeMs: 0, label: 'Editorial documentary studio bed', kind: 'ambience' },
        { timeMs: Math.round(durationMs * 0.32), label: 'Schematic focus beat', kind: 'click' },
        { timeMs: Math.round(durationMs * 0.68), label: 'Insight reveal ping', kind: 'ping' },
      ],
      layers,
    };
  });
}

/**
 * Universal Flagship Editorial Documentary compiler:
 * Transforms ANY Gemini-directed MotionAiStoryboard (any prompt, 5–24 scenes, 16:9 or 9:16)
 * into our prestige Vox / Apple Keynote documentary architecture with curated zero-text art plates,
 * alternating 3D + schematic choreography, dual-format aspectVariants, borderless editorial typography,
 * clean cinematic subtitles, and Museum Finale.
 */
export function compileStoryboardToFlagshipEditorialProject(
  storyboard: MotionAiStoryboard,
  options: {
    projectId?: string;
    prompt?: string;
    modelUsed?: string;
    styleIntensity?: number;
  } = {},
): MotionProject {
  const width = storyboard.width;
  const height = storyboard.height;
  const aspectRatio = storyboard.aspectRatio;
  const style = resolveMotionStyleSpec({
    primaryStyleId: storyboard.primaryStyleId,
    secondaryStyleId: storyboard.secondaryStyleId,
    blendWeight: storyboard.blendWeight,
    customStylePrompt: storyboard.customStylePrompt,
    styleIntensity: options.styleIntensity,
  });

  const domain = classifyEditorialPhotoDomain(storyboard, options.prompt);
  const blackBoxContext = domain === 'black-box';
  const palette = storyboard.productionBible?.palette ?? [];
  const primaryAccent = blackBoxContext ? '#f97316' : (palette[1] || style.palette.accent || '#38bdf8');
  const secondaryAccent = blackBoxContext ? '#22d3ee' : (palette[2] || style.palette.accentSecondary || '#10b981');
  const finaleAccent = blackBoxContext ? '#fb923c' : (palette[3] || '#34d399');
  const now = new Date().toISOString();
  const attachedAssetsMap = new Map<string, MotionAsset>();

  const landscapeW = aspectRatio === '16:9' ? width : 1280;
  const landscapeH = aspectRatio === '16:9' ? height : 720;
  const portraitW = aspectRatio === '9:16' ? width : 720;
  const portraitH = aspectRatio === '9:16' ? height : 1280;

  const landscapeScenes = buildFlagshipScenesForDimensions({
    storyboard,
    width: landscapeW,
    height: landscapeH,
    primaryAccent,
    secondaryAccent,
    finaleAccent,
    domain,
    attachedAssetsMap,
  });

  const portraitScenes = buildFlagshipScenesForDimensions({
    storyboard,
    width: portraitW,
    height: portraitH,
    primaryAccent,
    secondaryAccent,
    finaleAccent,
    domain,
    attachedAssetsMap,
  });

  const activeScenes =
    aspectRatio === '16:9'
      ? landscapeScenes
      : aspectRatio === '9:16'
        ? portraitScenes
        : buildFlagshipScenesForDimensions({
            storyboard,
            width,
            height,
            primaryAccent,
            secondaryAccent,
            finaleAccent,
            domain,
            attachedAssetsMap,
          });

  let cursorMs = 0;
  const narrationSegments = activeScenes.map(scene => {
    const seg = {
      sceneId: scene.id,
      startMs: cursorMs,
      durationMs: scene.durationMs,
      text: scene.notes ?? scene.name,
      language: storyboard.language || 'English',
    };
    cursorMs += scene.durationMs;
    return seg;
  });

  return {
    id: options.projectId || `motion-flagship-${Date.now()}`,
    title: storyboard.title,
    schemaVersion: 1,
    createdAt: now,
    updatedAt: now,
    revision: 1,
    ...(storyboard.sourceStoryId ? { templateId: storyboard.sourceStoryId } : {}),
    aspectRatio,
    width,
    height,
    fps: storyboard.fps,
    assets: Array.from(attachedAssetsMap.values()),
    scenes: activeScenes,
    audioTracks: [],
    aspectVariants: {
      '16:9': { width: landscapeW, height: landscapeH, scenes: landscapeScenes },
      '9:16': { width: portraitW, height: portraitH, scenes: portraitScenes },
    },
    aiMeta: {
      prompt: options.prompt || storyboard.hook || storyboard.title,
      modelUsed: options.modelUsed || storyboard.usageEstimate?.model || 'gemini-helium',
      sourceStoryId: storyboard.sourceStoryId,
      primaryStyleId: style.id,
      styleName: `${style.name} · Flagship Editorial`,
      language: storyboard.language || 'English',
      narrationScript: narrationSegments.map(segment => segment.text).join(' '),
      narrationSegments,
      sourceAccuracyNote: storyboard.sourceAccuracyNote,
      productionBible: {
        palette: storyboard.productionBible?.palette ?? ['#070c16', '#0f172a', primaryAccent, secondaryAccent, '#f8fafc'],
        lighting: storyboard.productionBible?.lighting ?? 'Prestige editorial obsidian documentary studio lighting.',
        cameraMotif: storyboard.productionBible?.cameraMotif ?? 'Measured editorial push-ins with clean typographic hierarchy.',
        characters: [],
      },
    },
  };
}
