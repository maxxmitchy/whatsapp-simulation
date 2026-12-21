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

interface ResolvedEditorialPlate {
  id: string;
  name: string;
  src: string;
  byteSize: number;
  scrimColor: string;
  plateOpacity: number;
}

const BLACK_BOX_DOMAIN_RE =
  /black\s*box|flight[\s-]*data[\s-]*recorder|cockpit[\s-]*voice[\s-]*recorder|flight[\s-]*recorder|\bfdr\b|\bcvr\b|crash[\s-]*surviv|\bcsmu\b|underwater[\s-]*locator[\s-]*beacon|\bulbs?\b/i;

function isBlackBoxTopic(storyboard: MotionAiStoryboard, prompt?: string): boolean {
  const corpus = `${prompt || ''} ${storyboard.title} ${storyboard.hook || ''} ${storyboard.scenes
    .map(s => `${s.title} ${s.visualDirection}`)
    .join(' ')}`;
  return BLACK_BOX_DOMAIN_RE.test(corpus);
}

function resolveEditorialArtPlate(
  scene: MotionAiScenePlan,
  storyboard: MotionAiStoryboard,
  idx: number,
  prompt?: string,
): ResolvedEditorialPlate | undefined {
  if (!isBlackBoxTopic(storyboard, prompt)) return undefined;
  const text = `${scene.title} ${scene.kicker || ''} ${scene.visualDirection} ${scene.narration}`.toLowerCase();
  if (/ocean|sea\b|seabed|saltwater|water|beacon|ping|sonar|37\.5|submerg|abyss|hydrophone|depth|6,000|6000/.test(text)) {
    return {
      id: 'ai-bb-plate-ocean',
      name: 'Abyssal Seabed ULB Beacon Plate',
      src: '/assets/motion/showcases/story-black-box/act5-deep-ocean-beacon.jpg',
      byteSize: 833_000,
      scrimColor: 'rgba(3, 12, 24, 0.64)',
      plateOpacity: 0.8,
    };
  }
  if (/fire|flame|furnace|kerosene|1,100|1100|3,400|3400|crush|steel\s*pin|pin\s*drop|certif|torture|cannon|ed-112/.test(text)) {
    return {
      id: 'ai-bb-plate-fire',
      name: 'Jet-Fuel Furnace Survival Plate',
      src: '/assets/motion/showcases/story-black-box/act3-impact-fire-test.jpg',
      byteSize: 889_000,
      scrimColor: 'rgba(12, 8, 8, 0.66)',
      plateOpacity: 0.78,
    };
  }
  if (/armor|layer|titanium|silica|insulat|csmu|memory\s*unit|solid.?state|heat\s*shield|cutaway|vault|fortress/.test(text)) {
    return {
      id: 'ai-bb-plate-armor',
      name: 'CSMU Titanium Armor Cutaway Plate',
      src: '/assets/motion/showcases/story-black-box/act2-csmu-armor.jpg',
      byteSize: 808_000,
      scrimColor: 'rgba(6, 11, 20, 0.72)',
      plateOpacity: 0.72,
    };
  }
  if (idx === 0 || /tail|orange|aft|empennage|fuselage|cabin|mount|intro|not\s*black/.test(text)) {
    return {
      id: 'ai-bb-plate-tail',
      name: 'Aft Tail Avionics Bay Plate',
      src: '/assets/motion/showcases/story-black-box/act1-tail-avionics.jpg',
      byteSize: 679_000,
      scrimColor: 'rgba(7, 10, 18, 0.64)',
      plateOpacity: 0.8,
    };
  }
  return {
    id: 'ai-bb-plate-keyart',
    name: 'Flight Data Recorder Studio Keyart Plate',
    src: '/assets/motion/showcases/story-black-box/gallery-keyart.jpg',
    byteSize: 697_000,
    scrimColor: 'rgba(7, 10, 18, 0.70)',
    plateOpacity: 0.74,
  };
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
  if (/turbine|jet|engine|rotor/.test(text)) return 'industrial-turbine';
  if (/satellite|gps|orbit|space|signal|radar/.test(text)) return 'orbital-satellite';
  if (/chip|silicon|processor|microchip|semiconductor|circuit/.test(text)) return 'silicon-wafer';
  if (/molecule|drug|medicine|clinical|cell|blood|vaccine|protein/.test(text)) return 'medical-molecule';
  if (/server|database|cloud|ledger|network|analytics|stock|market/.test(text)) return 'data-towers';
  if (/phone|message|alert|sms|app|mobile/.test(text)) return 'product-phone';
  if (/headphone|audio|acoustic|sound|noise-cancell/.test(text)) return 'product-headphones-over-ear';
  if (/monument|city|bridge|architecture|railway|history|building/.test(text)) return 'architectural-monument';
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
  const w = wide ? (has3DPair ? 636 : 1120) : 596;
  const h = wide ? (has3DPair ? 344 : 298) : 356;

  // 1. Cutaway Strata Layout
  if (scene.cutawayStrata && scene.cutawayStrata.length > 0) {
    const strata = scene.cutawayStrata.slice(0, 4);
    const rowH = Math.floor((h - 92) / strata.length) - 10;
    const rows = strata.map((item, idx) => {
      const y = 68 + idx * (rowH + 10);
      const col = item.color || (idx % 2 === 0 ? accent : secondaryAccent);
      return `
        <rect x="28" y="${y}" width="${w - 56}" height="${rowH}" rx="11" fill="#0d1829" stroke="${escapeXml(col)}" stroke-opacity="0.6" stroke-width="1.3"/>
        <rect x="28" y="${y}" width="7" height="${rowH}" rx="3" fill="${escapeXml(col)}"/>
        <text x="48" y="${y + Math.min(26, Math.round(rowH * 0.42))}" font-family="IBM Plex Mono, monospace" font-size="11" font-weight="700" fill="${escapeXml(col)}" letter-spacing="1.2">LAYER 0${idx + 1}</text>
        <text x="48" y="${y + Math.min(50, Math.round(rowH * 0.78))}" font-family="Plus Jakarta Sans, sans-serif" font-size="15.5" font-weight="700" fill="#f8fafc">${escapeXml(clampText(item.label, 48))}</text>
        ${item.sublabel ? `<text x="${w - 42}" y="${y + Math.min(50, Math.round(rowH * 0.78))}" text-anchor="end" font-family="Plus Jakarta Sans, sans-serif" font-size="12.5" fill="#94a3b8">${escapeXml(clampText(item.sublabel, 42))}</text>` : ''}
      `;
    });
    return sanitizeSvgMarkup(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">
      <rect x="6" y="6" width="${w - 12}" height="${h - 12}" rx="16" fill="#07101d" fill-opacity="0.96" stroke="#1e293b" stroke-width="1.4"/>
      <text x="28" y="38" font-family="IBM Plex Mono, monospace" font-size="11.5" font-weight="700" fill="${escapeXml(accent)}" letter-spacing="1.6">SECTIONAL ARCHITECTURE · ${escapeXml(clampText(scene.kicker || scene.title, 44).toUpperCase())}</text>
      <line x1="28" y1="52" x2="${w - 28}" y2="52" stroke="#1e293b" stroke-width="1"/>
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
        const cw = Math.floor((w - 80) / 2);
        const cx = 28 + idx * (cw + 24);
        return `
          <rect x="${cx}" y="72" width="${cw}" height="${h - 100}" rx="14" fill="#0c1626" stroke="${escapeXml(col)}" stroke-opacity="0.65" stroke-width="1.4"/>
          <text x="${cx + 22}" y="106" font-family="IBM Plex Mono, monospace" font-size="11.5" font-weight="700" fill="${escapeXml(col)}" letter-spacing="1.4">${escapeXml((card.badge || `CASE 0${idx + 1}`).toUpperCase())}</text>
          <text x="${cx + 22}" y="146" font-family="Plus Jakarta Sans, sans-serif" font-size="20" font-weight="700" fill="#f8fafc">${escapeXml(clampText(card.title, 34))}</text>
          <text x="${cx + 22}" y="182" font-family="Plus Jakarta Sans, sans-serif" font-size="14" fill="#cbd5e1">${escapeXml(clampText(card.detail, 64))}</text>
        `;
      }
      const ch = Math.floor((h - 94) / 2);
      const cy = 68 + idx * (ch + 14);
      return `
        <rect x="28" y="${cy}" width="${w - 56}" height="${ch}" rx="12" fill="#0c1626" stroke="${escapeXml(col)}" stroke-opacity="0.65" stroke-width="1.4"/>
        <text x="48" y="${cy + 28}" font-family="IBM Plex Mono, monospace" font-size="11" font-weight="700" fill="${escapeXml(col)}" letter-spacing="1.4">${escapeXml((card.badge || `CASE 0${idx + 1}`).toUpperCase())}</text>
        <text x="48" y="${cy + 58}" font-family="Plus Jakarta Sans, sans-serif" font-size="18" font-weight="700" fill="#f8fafc">${escapeXml(clampText(card.title, 44))}</text>
        <text x="48" y="${cy + 86}" font-family="Plus Jakarta Sans, sans-serif" font-size="13.5" fill="#cbd5e1">${escapeXml(clampText(card.detail, 68))}</text>
      `;
    });
    return sanitizeSvgMarkup(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">
      <rect x="6" y="6" width="${w - 12}" height="${h - 12}" rx="16" fill="#07101d" fill-opacity="0.96" stroke="#1e293b" stroke-width="1.4"/>
      <text x="28" y="38" font-family="IBM Plex Mono, monospace" font-size="11.5" font-weight="700" fill="${escapeXml(accent)}" letter-spacing="1.6">EDITORIAL COMPARISON · ${escapeXml(clampText(scene.title, 44).toUpperCase())}</text>
      <line x1="28" y1="52" x2="${w - 28}" y2="52" stroke="#1e293b" stroke-width="1"/>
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
    const barWMax = w - 80;
    const rowStep = Math.floor((h - 92) / bars.length);
    const barBlocks = bars.map((bar, idx) => {
      const y = 76 + idx * rowStep;
      const bw = Math.max(48, Math.round((Math.abs(bar.value) / maxVal) * barWMax));
      const col = bar.color || (idx % 2 === 0 ? accent : secondaryAccent);
      return `
        <text x="36" y="${y + 14}" font-family="IBM Plex Mono, monospace" font-size="11.5" font-weight="700" fill="#e2e8f0" letter-spacing="1">${escapeXml(clampText(bar.label, 38).toUpperCase())}</text>
        <text x="${w - 36}" y="${y + 14}" text-anchor="end" font-family="IBM Plex Mono, monospace" font-size="12" font-weight="700" fill="${escapeXml(col)}">${escapeXml(String(bar.value))}${scene.metricUnit ? ` ${escapeXml(scene.metricUnit)}` : ''}</text>
        <rect x="36" y="${y + 24}" width="${barWMax}" height="14" rx="7" fill="#132238"/>
        <rect x="36" y="${y + 24}" width="${bw}" height="14" rx="7" fill="${escapeXml(col)}"/>
      `;
    });
    return sanitizeSvgMarkup(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">
      <rect x="6" y="6" width="${w - 12}" height="${h - 12}" rx="16" fill="#07101d" fill-opacity="0.96" stroke="#1e293b" stroke-width="1.4"/>
      <text x="36" y="38" font-family="IBM Plex Mono, monospace" font-size="11.5" font-weight="700" fill="${escapeXml(accent)}" letter-spacing="1.6">TELEMETRY LEDGER · ${escapeXml(clampText(scene.metricLabel || scene.title, 42).toUpperCase())}</text>
      <line x1="36" y1="52" x2="${w - 36}" y2="52" stroke="#1e293b" stroke-width="1"/>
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
    scene.beats.slice(0, 4).forEach((b, idx) => {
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
      { code: '02', title: 'Key Mechanism', detail: clampText(scene.captionText || scene.narration, 58), color: secondaryAccent },
    );
  }

  const rowH = Math.min(64, Math.floor((h - 86) / Math.max(1, items.length)) - 8);
  const rows = items.map((item, idx) => {
    const y = 68 + idx * (rowH + 8);
    return `
      <rect x="28" y="${y}" width="${w - 56}" height="${rowH}" rx="11" fill="#0c1626" stroke="${escapeXml(item.color)}" stroke-opacity="0.55" stroke-width="1.2"/>
      <rect x="42" y="${y + Math.round((rowH - 24) / 2)}" width="44" height="24" rx="6" fill="${escapeXml(item.color)}" fill-opacity="0.18"/>
      <text x="64" y="${y + Math.round(rowH / 2) + 4}" text-anchor="middle" font-family="IBM Plex Mono, monospace" font-size="11" font-weight="700" fill="${escapeXml(item.color)}">${escapeXml(item.code)}</text>
      <text x="100" y="${y + Math.round(rowH * 0.44)}" font-family="Plus Jakarta Sans, sans-serif" font-size="15" font-weight="700" fill="#f8fafc">${escapeXml(item.title)}</text>
      <text x="100" y="${y + Math.round(rowH * 0.80)}" font-family="Plus Jakarta Sans, sans-serif" font-size="12.5" fill="#94a3b8">${escapeXml(item.detail)}</text>
    `;
  });

  return sanitizeSvgMarkup(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">
    <rect x="6" y="6" width="${w - 12}" height="${h - 12}" rx="16" fill="#07101d" fill-opacity="0.96" stroke="#1e293b" stroke-width="1.4"/>
    <text x="28" y="38" font-family="IBM Plex Mono, monospace" font-size="11.5" font-weight="700" fill="${escapeXml(accent)}" letter-spacing="1.6">VISUAL BREAKDOWN · ${escapeXml(clampText(scene.kicker || scene.title, 44).toUpperCase())}</text>
    <line x1="28" y1="52" x2="${w - 28}" y2="52" stroke="#1e293b" stroke-width="1"/>
    ${rows.join('\n')}
  </svg>`);
}

/**
 * Universal Flagship Editorial Documentary compiler:
 * Transforms ANY Gemini-directed MotionAiStoryboard (any prompt, 5–24 scenes, 16:9 or 9:16)
 * into our prestige Vox / Apple Keynote documentary architecture with borderless editorial typography,
 * clean cinematic subtitles, calibrated 3D PBR hero props, bespoke SVG schematics, and Museum Finale.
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
  const grid = createEditorialGrid(width, height);
  const { portrait, px, py, fs, safeLeft, safeWidth } = grid;
  const style = resolveMotionStyleSpec({
    primaryStyleId: storyboard.primaryStyleId,
    secondaryStyleId: storyboard.secondaryStyleId,
    blendWeight: storyboard.blendWeight,
    customStylePrompt: storyboard.customStylePrompt,
    styleIntensity: options.styleIntensity,
  });

  const blackBoxContext = isBlackBoxTopic(storyboard, options.prompt);
  const palette = storyboard.productionBible?.palette ?? [];
  const primaryAccent = blackBoxContext ? '#f97316' : (palette[1] || style.palette.accent || '#38bdf8');
  const secondaryAccent = blackBoxContext ? '#22d3ee' : (palette[2] || style.palette.accentSecondary || '#10b981');
  const finaleAccent = blackBoxContext ? '#fb923c' : (palette[3] || '#34d399');
  const now = new Date().toISOString();
  const attachedAssetsMap = new Map<string, MotionAsset>();
  const usedBlackBoxSchematics = new Set<string>();

  const scenes: MotionScene[] = storyboard.scenes.map((plan, idx) => {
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
    const has3DPair = Boolean(hero3D) && !isFinal && !bespokeBlackBoxSchematic?.preferFullWidth;
    const cues = splitNarrationIntoCues(plan, durationMs);
    const artPlate = !isFinal ? resolveEditorialArtPlate(plan, storyboard, idx, options.prompt) : undefined;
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
            opacity: 0.2,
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
      // Two-Phase Obsidian Museum Finale
      const phaseASplit = Math.round(durationMs * 0.52);
      if (hero3D) {
        layers.push(
          makeEditorialLayer({
            id: `${prefix}-finale-3d`,
            name: `${plan.title} Finale Hero (3D)`,
            kind: 'object-3d',
            x: Math.round(width / 2),
            y: portrait ? py(500) : py(286),
            width: portrait ? px(440) : px(460),
            height: portrait ? py(360) : py(330),
            zIndex: 6,
            color: accent,
            startMs: 0,
            endMs: phaseASplit,
            threeConfig: {
              primitive: hero3D,
              lightingPreset: 'soft-product',
              accentColor: accent,
              turntable: { axis: 'y', speed: 0.22, easing: 'ease-in-out' },
              animationBehaviors: [{ type: 'rotate', axis: 'y', speed: 0.2 }],
              camera: {
                orbitEnabled: false,
                radius: 4.6,
                elevation: 0.68,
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
            y: portrait ? py(500) : py(286),
            width: portrait ? px(580) : px(940),
            height: portrait ? py(340) : py(280),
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
          y: portrait ? py(736) : py(496),
          width: portrait ? safeWidth : px(940),
          height: py(42),
          anchorX: 0.5,
          anchorY: 0.5,
          zIndex: 10,
          color: accent,
          startMs: 800,
          endMs: Math.max(2200, phaseASplit - 100),
          textConfig: {
            content: clampText(plan.kicker || storyboard.title, 54).toUpperCase(),
            fontFamily: '"IBM Plex Mono", monospace',
            fontSize: fs(20),
            fontWeight: 700,
            align: 'center',
            letterSpacing: 1.5,
            lineHeight: 1.25,
            revealMode: 'none',
          },
          tracks: [fadeInOutTrack(`${prefix}-fb-op`, 800, 1600, Math.max(2000, phaseASplit - 900), Math.max(2100, phaseASplit - 100), 0.94)],
        }),
        makeEditorialLayer({
          id: `${prefix}-finale-eyebrow`,
          name: 'Closing Thesis Eyebrow',
          kind: 'text',
          x: Math.round(width / 2),
          y: portrait ? py(426) : py(224),
          width: portrait ? safeWidth : px(920),
          height: py(34),
          anchorX: 0.5,
          anchorY: 0.5,
          zIndex: 10,
          color: accent,
          startMs: phaseASplit + 150,
          endMs: durationMs,
          textConfig: {
            content: clampText(`TAKEAWAY · ${plan.kicker || storyboard.title}`, 48).toUpperCase(),
            fontFamily: '"IBM Plex Mono", monospace',
            fontSize: fs(18),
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
          y: portrait ? py(562) : py(336),
          width: portrait ? safeWidth : px(1020),
          height: py(148),
          anchorX: 0.5,
          anchorY: 0.5,
          zIndex: 10,
          color: '#f8fafc',
          startMs: phaseASplit + 400,
          endMs: durationMs,
          textConfig: {
            content: clampText(plan.captionText || plan.title, 76),
            fontFamily: '"Playfair Display", Georgia, serif',
            fontSize: fs(portrait ? 40 : 44),
            fontWeight: 700,
            align: 'center',
            letterSpacing: -0.4,
            lineHeight: 1.2,
            revealMode: 'none',
          },
          tracks: [
            fadeInTrack(`${prefix}-ft-op`, phaseASplit + 400, phaseASplit + 1300),
            trackNumber(`${prefix}-ft-y`, 'y', [
              [phaseASplit + 400, portrait ? py(580) : py(354), 'ease-out'],
              [phaseASplit + 1500, portrait ? py(562) : py(336), 'ease-out'],
            ]),
          ],
        }),
        makeEditorialLayer({
          id: `${prefix}-finale-rule`,
          name: 'Closing Thesis Hairline',
          kind: 'path',
          x: Math.round(width / 2),
          y: portrait ? py(682) : py(448),
          width: portrait ? px(420) : px(840),
          height: 8,
          zIndex: 10,
          color: accent,
          startMs: phaseASplit + 800,
          endMs: durationMs,
          pathConfig: {
            points: [
              { x: 0, y: 0.5 },
              { x: 1, y: 0.5 },
            ],
            strokeColor: accent,
            strokeWidth: 2,
            glow: true,
            arrowHead: false,
          },
          tracks: [
            trackNumber(`${prefix}-fr-p`, 'pathProgress', [
              [phaseASplit + 800, 0, 'ease-out'],
              [durationMs - 600, 1, 'ease-out'],
            ]),
          ],
        }),
        ...buildCinematicSubtitleLayers(prefix, cues, grid),
      );
    } else {
      // Standard Flagship Editorial Act (split 3D+Schematic or Full-Width Schematic)
      const kickerLabel = `0${idx + 1} / ${clampText(plan.kicker || plan.archetype.replace(/-/g, ' '), 28).toUpperCase()}`;
      layers.push(
        ...buildBorderlessActHeader({
          scenePrefix: prefix,
          kicker: kickerLabel,
          title: clampText(plan.title, 34),
          subtitle: has3DPair ? clampText(plan.captionText || plan.visualDirection, 84) : undefined,
          accentColor: accent,
          grid,
          durationMs,
          x: safeLeft,
          y: portrait ? py(110) : has3DPair ? py(104) : py(72),
          width: portrait ? safeWidth : has3DPair ? px(460) : px(820),
          titleSize: portrait ? 40 : has3DPair ? 40 : 36,
        }),
      );

      const svgMarkup =
        (plan.customSvgMarkup ? sanitizeSvgMarkup(plan.customSvgMarkup) : '') ||
        bespokeBlackBoxSchematic?.svgMarkup ||
        buildUniversalEditorialSchematicSvg(plan, accent, otherAccent, !portrait, has3DPair);

      if (has3DPair && hero3D) {
        layers.push(
          makeEditorialLayer({
            id: `${prefix}-svg`,
            name: `${plan.title} Editorial Schematic`,
            kind: 'svg',
            x: portrait ? px(360) : px(890),
            y: portrait ? py(536) : py(316),
            width: portrait ? px(590) : px(636),
            height: portrait ? py(350) : py(344),
            zIndex: 6,
            color: '#f8fafc',
            startMs: 700,
            endMs: durationMs,
            svgConfig: { svgMarkup, fit: 'contain' },
            tracks: [
              fadeInTrack(`${prefix}-svg-op`, 700, 1600),
              trackNumber(`${prefix}-svg-y`, 'y', [
                [700, portrait ? py(556) : py(334), 'ease-out'],
                [1700, portrait ? py(536) : py(316), 'ease-out'],
                [Math.round(durationMs * 0.55), portrait ? py(530) : py(310), 'ease-in-out'],
                [durationMs, portrait ? py(536) : py(316), 'ease-in-out'],
              ]),
            ],
          }),
          makeEditorialLayer({
            id: `${prefix}-3d`,
            name: `${plan.title} Hero Prop (3D)`,
            kind: 'object-3d',
            x: portrait ? px(360) : px(270),
            y: portrait ? py(914) : py(460),
            width: portrait ? px(264) : px(264),
            height: portrait ? py(206) : py(214),
            zIndex: 6,
            color: accent,
            startMs: 2400,
            endMs: durationMs,
            threeConfig: {
              primitive: hero3D,
              lightingPreset: 'cool-tech',
              accentColor: accent,
              turntable: { axis: 'y', speed: 0.22, easing: 'ease-in-out' },
              animationBehaviors: [{ type: 'rotate', axis: 'y', speed: 0.2 }],
              camera: {
                orbitEnabled: false,
                radius: 4.8,
                elevation: 0.72,
                framingPreset: portrait ? 'portrait' : 'landscape',
              },
            },
            tracks: [
              fadeInTrack(`${prefix}-3d-op`, 2400, 3400),
              trackNumber(`${prefix}-3d-s`, 'scaleX', [
                [2400, 0.92, 'ease-out'],
                [3800, 1.0, 'ease-out'],
                [Math.round(durationMs * 0.7), 1.04, 'ease-in-out'],
                [durationMs, 1.0, 'ease-in-out'],
              ]),
            ],
          }),
          makeEditorialLayer({
            id: `${prefix}-rule`,
            name: `${plan.title} Editorial Hairline`,
            kind: 'path',
            x: portrait ? px(360) : px(890),
            y: portrait ? py(734) : py(512),
            width: portrait ? px(540) : px(590),
            height: 8,
            zIndex: 7,
            color: accent,
            startMs: Math.round(durationMs * 0.42),
            endMs: durationMs,
            pathConfig: {
              points: [
                { x: 0, y: 0.5 },
                { x: 1, y: 0.5 },
              ],
              strokeColor: accent,
              strokeWidth: 2,
              glow: true,
              arrowHead: false,
            },
            tracks: [
              trackNumber(`${prefix}-r-p`, 'pathProgress', [
                [Math.round(durationMs * 0.42), 0, 'ease-out'],
                [Math.round(durationMs * 0.72), 0.65, 'ease-in-out'],
                [durationMs - 500, 1, 'ease-out'],
              ]),
            ],
          }),
          makeEditorialLayer({
            id: `${prefix}-cue`,
            name: `${plan.title} Key Insight Note`,
            kind: 'text',
            x: portrait ? px(360) : px(890),
            y: portrait ? py(762) : py(540),
            width: portrait ? px(560) : px(590),
            height: py(30),
            anchorX: 0.5,
            anchorY: 0.5,
            zIndex: 10,
            color: accent,
            startMs: Math.round(durationMs * 0.66),
            endMs: durationMs,
            textConfig: {
              content: clampText(plan.beats?.[plan.beats.length - 1]?.onScreenText || plan.kicker || plan.title, 52).toUpperCase(),
              fontFamily: '"IBM Plex Mono", monospace',
              fontSize: fs(15.5),
              fontWeight: 700,
              align: 'center',
              letterSpacing: 1.4,
              lineHeight: 1.2,
              revealMode: 'none',
            },
            tracks: [fadeInTrack(`${prefix}-c-op`, Math.round(durationMs * 0.66), Math.round(durationMs * 0.74), 0.94)],
          }),
        );
      } else {
        layers.push(
          makeEditorialLayer({
            id: `${prefix}-svg`,
            name: `${plan.title} Full-Width Schematic`,
            kind: 'svg',
            x: Math.round(width / 2),
            y: portrait ? py(584) : py(350),
            width: portrait ? px(600) : px(1120),
            height: portrait ? py(536) : py(298),
            zIndex: 6,
            color: '#f8fafc',
            startMs: 550,
            endMs: durationMs,
            svgConfig: { svgMarkup, fit: 'contain' },
            tracks: [
              fadeInTrack(`${prefix}-svg-op`, 550, 1450),
              trackNumber(`${prefix}-svg-y`, 'y', [
                [550, portrait ? py(604) : py(364), 'ease-out'],
                [1550, portrait ? py(584) : py(350), 'ease-out'],
                [Math.round(durationMs * 0.55), portrait ? py(578) : py(345), 'ease-in-out'],
                [durationMs, portrait ? py(584) : py(350), 'ease-in-out'],
              ]),
            ],
          }),
          makeEditorialLayer({
            id: `${prefix}-rule`,
            name: `${plan.title} Progression Hairline`,
            kind: 'path',
            x: Math.round(width / 2),
            y: portrait ? py(884) : py(514),
            width: portrait ? px(560) : px(1060),
            height: 8,
            zIndex: 7,
            color: accent,
            startMs: Math.round(durationMs * 0.28),
            endMs: durationMs,
            pathConfig: {
              points: [
                { x: 0, y: 0.5 },
                { x: 1, y: 0.5 },
              ],
              strokeColor: accent,
              strokeWidth: 2.2,
              glow: true,
              arrowHead: true,
            },
            tracks: [
              trackNumber(`${prefix}-r-p`, 'pathProgress', [
                [Math.round(durationMs * 0.28), 0, 'ease-out'],
                [Math.round(durationMs * 0.62), 0.62, 'ease-in-out'],
                [durationMs - 500, 1, 'ease-out'],
              ]),
            ],
          }),
          makeEditorialLayer({
            id: `${prefix}-cue`,
            name: `${plan.title} Editorial Callout`,
            kind: 'text',
            x: Math.round(width / 2),
            y: portrait ? py(920) : py(540),
            width: portrait ? safeWidth : px(980),
            height: py(30),
            anchorX: 0.5,
            anchorY: 0.5,
            zIndex: 10,
            color: accent,
            startMs: Math.round(durationMs * 0.62),
            endMs: durationMs,
            textConfig: {
              content: clampText(plan.beats?.[plan.beats.length - 1]?.onScreenText || plan.kicker || plan.title, 58).toUpperCase(),
              fontFamily: '"IBM Plex Mono", monospace',
              fontSize: fs(16),
              fontWeight: 700,
              align: 'center',
              letterSpacing: 1.5,
              lineHeight: 1.2,
              revealMode: 'none',
            },
            tracks: [fadeInTrack(`${prefix}-c-op`, Math.round(durationMs * 0.62), Math.round(durationMs * 0.72), 0.94)],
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
        grain: 0.025,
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

  let cursorMs = 0;
  const narrationSegments = scenes.map(scene => {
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
    scenes,
    audioTracks: [],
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
