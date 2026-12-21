import { sanitizeSvgMarkup } from './motionNativePrimitives';

export type BarcodeSchematicLayout = 'landscape' | 'portrait';

/**
 * Act 1 — Optical GTIN-13 Barcode Specimen:
 * Shows crisp dark/light optical bars swept by a ruby laser plane resolving into
 * a pure numeric identifier (emphasizing the barcode carries an ID, not the price).
 */
export function buildAct1BarcodeSpecimenSvg(layout: BarcodeSchematicLayout): string {
  const isPortrait = layout === 'portrait';
  const w = isPortrait ? 600 : 640;
  const h = isPortrait ? 360 : 356;

  // Deterministic GTIN-13 bar widths (even index = dark bar, odd index = light gap)
  const bars = [
    2, 2, 2, 4, 2, 6, 2, 2, 4, 2, 2, 6, 4, 2, 2, 4, 2, 2, 2, 2, 2,
    4, 2, 2, 6, 2, 4, 2, 2, 4, 6, 2, 2, 4, 2, 2, 2, 2, 2,
  ];
  const barAreaX = isPortrait ? 78 : 88;
  const barAreaY = isPortrait ? 92 : 90;
  const barH = isPortrait ? 124 : 122;
  const unit = isPortrait ? 4.1 : 4.35;

  const barRects: string[] = [];
  let cursor = barAreaX;
  bars.forEach((units, idx) => {
    const bw = Number((units * unit).toFixed(1));
    if (idx % 2 === 0) {
      const isGuard = idx <= 2 || idx >= bars.length - 3 || (idx >= 18 && idx <= 20);
      barRects.push(
        `<rect x="${cursor.toFixed(1)}" y="${barAreaY}" width="${bw}" height="${isGuard ? barH + 14 : barH}" fill="#090d16"/>`,
      );
    }
    cursor += bw;
  });

  const raw = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">
    <defs>
      <linearGradient id="s18-a1-bg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#0b1322" stop-opacity="0.96"/>
        <stop offset="100%" stop-color="#070b14" stop-opacity="0.98"/>
      </linearGradient>
      <linearGradient id="s18-a1-beam" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0%" stop-color="#f43f5e" stop-opacity="0"/>
        <stop offset="15%" stop-color="#f43f5e" stop-opacity="0.95"/>
        <stop offset="50%" stop-color="#fda4af" stop-opacity="1"/>
        <stop offset="85%" stop-color="#f43f5e" stop-opacity="0.95"/>
        <stop offset="100%" stop-color="#f43f5e" stop-opacity="0"/>
      </linearGradient>
    </defs>

    <rect x="8" y="8" width="${w - 16}" height="${h - 16}" rx="18" fill="url(#s18-a1-bg)" stroke="#1e293b" stroke-width="1.5"/>

    <!-- Top instrumentation bar -->
    <text x="34" y="42" font-family="IBM Plex Mono, monospace" font-size="11.5" font-weight="700" fill="#fb7185" letter-spacing="1.6">OPTICAL SPECIMEN · GTIN-13 IDENTIFIER</text>
    <text x="${w - 34}" y="42" text-anchor="end" font-family="IBM Plex Mono, monospace" font-size="11" font-weight="600" fill="#94a3b8">REFLECTANCE READ</text>
    <line x1="34" y1="56" x2="${w - 34}" y2="56" stroke="#1e293b" stroke-width="1"/>

    <!-- Crisp white matte printed barcode label plate -->
    <rect x="44" y="74" width="${w - 88}" height="174" rx="10" fill="#f8fafc"/>
    ${barRects.join('\n    ')}

    <!-- Ruby optical laser sweep line + reflection glow -->
    <rect x="30" y="${barAreaY + 54}" width="${w - 60}" height="12" fill="#f43f5e" opacity="0.22"/>
    <rect x="30" y="${barAreaY + 58.5}" width="${w - 60}" height="3" fill="url(#s18-a1-beam)"/>

    <!-- Decoded human-readable GTIN digits -->
    <text x="${w / 2}" y="236" text-anchor="middle" font-family="IBM Plex Mono, monospace" font-size="17" font-weight="700" fill="#0f172a" letter-spacing="4.2">0  482910  374128</text>

    <!-- Bottom analytical breakdown -->
    <rect x="34" y="268" width="${Math.round((w - 84) / 2)}" height="62" rx="10" fill="#0f1a2d" stroke="#1e293b" stroke-width="1"/>
    <text x="50" y="292" font-family="IBM Plex Mono, monospace" font-size="10.5" font-weight="700" fill="#38bdf8" letter-spacing="1.2">WHAT THE BARS HOLD</text>
    <text x="50" y="314" font-family="Plus Jakarta Sans, sans-serif" font-size="14" font-weight="600" fill="#f8fafc">A 13-digit product key</text>

    <rect x="${50 + Math.round((w - 84) / 2)}" y="268" width="${Math.round((w - 84) / 2)}" height="62" rx="10" fill="#1b1019" stroke="#f43f5e" stroke-opacity="0.45" stroke-width="1"/>
    <text x="${66 + Math.round((w - 84) / 2)}" y="292" font-family="IBM Plex Mono, monospace" font-size="10.5" font-weight="700" fill="#fb7185" letter-spacing="1.2">NOT STORED IN THE INK</text>
    <text x="${66 + Math.round((w - 84) / 2)}" y="314" font-family="Plus Jakarta Sans, sans-serif" font-size="14" font-weight="600" fill="#f8fafc">Price, tax &amp; stock live off-label</text>
  </svg>`;

  return sanitizeSvgMarkup(raw);
}

/**
 * Act 2 — Three-Stage Pipeline: Optical Pattern -> Numeric ID -> Retail Database Lookup.
 */
export function buildAct2LookupPipelineSvg(layout: BarcodeSchematicLayout): string {
  const isPortrait = layout === 'portrait';
  if (isPortrait) {
    const w = 620;
    const h = 640;
    const raw = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">
      <rect x="8" y="8" width="604" height="624" rx="18" fill="#08101e" fill-opacity="0.96" stroke="#1e293b" stroke-width="1.5"/>
      <text x="34" y="42" font-family="IBM Plex Mono, monospace" font-size="12" font-weight="700" fill="#38bdf8" letter-spacing="1.6">IDENTIFIER LOOKUP PIPELINE · 3 STAGES</text>
      <line x1="34" y1="58" x2="586" y2="58" stroke="#1e293b" stroke-width="1"/>

      <!-- Stage 01 -->
      <rect x="34" y="80" width="552" height="150" rx="14" fill="#0e182a" stroke="#f43f5e" stroke-opacity="0.55" stroke-width="1.4"/>
      <text x="56" y="112" font-family="IBM Plex Mono, monospace" font-size="12" font-weight="700" fill="#fb7185" letter-spacing="1.5">STAGE 01 · OPTICAL PHOTODIODE</text>
      <text x="56" y="144" font-family="Plus Jakarta Sans, sans-serif" font-size="20" font-weight="700" fill="#f8fafc">Dark &amp; Light Reflectance</text>
      <text x="56" y="172" font-family="Plus Jakarta Sans, sans-serif" font-size="14.5" fill="#cbd5e1">Dark bars absorb light; pale gaps reflect back to sensor.</text>
      <text x="56" y="206" font-family="IBM Plex Mono, monospace" font-size="13" font-weight="700" fill="#fda4af">SIGNAL  101  0110011  0011011  01010</text>

      <!-- Connector 1->2 -->
      <line x1="310" y1="230" x2="310" y2="262" stroke="#38bdf8" stroke-width="2.5"/>
      <polygon points="302,254 318,254 310,266" fill="#38bdf8"/>

      <!-- Stage 02 -->
      <rect x="34" y="268" width="552" height="150" rx="14" fill="#0d1b2e" stroke="#38bdf8" stroke-opacity="0.6" stroke-width="1.4"/>
      <text x="56" y="300" font-family="IBM Plex Mono, monospace" font-size="12" font-weight="700" fill="#38bdf8" letter-spacing="1.5">STAGE 02 · DIGIT DECODING</text>
      <text x="56" y="332" font-family="Plus Jakarta Sans, sans-serif" font-size="20" font-weight="700" fill="#f8fafc">Verified Numeric Key</text>
      <text x="56" y="360" font-family="Plus Jakarta Sans, sans-serif" font-size="14.5" fill="#cbd5e1">Scanner validates the final check digit before sending ID.</text>
      <text x="56" y="394" font-family="IBM Plex Mono, monospace" font-size="14" font-weight="700" fill="#7dd3fc">KEY  →  0482910374128  (CHECKSUM OK)</text>

      <!-- Connector 2->3 -->
      <line x1="310" y1="418" x2="310" y2="450" stroke="#34d399" stroke-width="2.5"/>
      <polygon points="302,442 318,442 310,454" fill="#34d399"/>

      <!-- Stage 03 -->
      <rect x="34" y="456" width="552" height="152" rx="14" fill="#091f21" stroke="#10b981" stroke-opacity="0.65" stroke-width="1.4"/>
      <text x="56" y="488" font-family="IBM Plex Mono, monospace" font-size="12" font-weight="700" fill="#34d399" letter-spacing="1.5">STAGE 03 · CATALOG QUERY</text>
      <text x="56" y="520" font-family="Plus Jakarta Sans, sans-serif" font-size="20" font-weight="700" fill="#f8fafc">Retail Database Match</text>
      <text x="56" y="548" font-family="Plus Jakarta Sans, sans-serif" font-size="14.5" fill="#cbd5e1">Checkout till fetches live item name, price, and tax rules.</text>
      <text x="56" y="582" font-family="IBM Plex Mono, monospace" font-size="13.5" font-weight="700" fill="#6ee7b7">RECORD RETURNED TO TILL  ·  &lt; 12 ms</text>
    </svg>`;
    return sanitizeSvgMarkup(raw);
  }

  // Landscape 1140 x 298 — clean 3-column horizontal flow
  const w = 1140;
  const h = 298;
  const raw = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">
    <rect x="6" y="6" width="1128" height="286" rx="18" fill="#08101e" fill-opacity="0.96" stroke="#1e293b" stroke-width="1.5"/>
    <text x="32" y="38" font-family="IBM Plex Mono, monospace" font-size="11.5" font-weight="700" fill="#38bdf8" letter-spacing="1.8">OPTICAL PATTERN  →  NUMERIC IDENTIFIER  →  RETAIL DATABASE</text>
    <text x="1108" y="38" text-anchor="end" font-family="IBM Plex Mono, monospace" font-size="11" font-weight="600" fill="#94a3b8">END-TO-END LATENCY &lt; 12 ms</text>
    <line x1="32" y1="52" x2="1108" y2="52" stroke="#1e293b" stroke-width="1"/>

    <!-- Column 1: Optical Bars -->
    <rect x="32" y="72" width="322" height="196" rx="14" fill="#101828" stroke="#f43f5e" stroke-opacity="0.55" stroke-width="1.4"/>
    <text x="52" y="102" font-family="IBM Plex Mono, monospace" font-size="11" font-weight="700" fill="#fb7185" letter-spacing="1.4">01 / OPTICAL READ</text>
    <text x="52" y="132" font-family="Plus Jakarta Sans, sans-serif" font-size="19" font-weight="700" fill="#f8fafc">Light &amp; Dark Bars</text>
    <text x="52" y="158" font-family="Plus Jakarta Sans, sans-serif" font-size="13.5" fill="#cbd5e1">Photodiode measures reflected</text>
    <text x="52" y="177" font-family="Plus Jakarta Sans, sans-serif" font-size="13.5" fill="#cbd5e1">pulse widths across the label.</text>
    <rect x="52" y="200" width="282" height="46" rx="8" fill="#090d16" stroke="#334155" stroke-width="1"/>
    <text x="193" y="228" text-anchor="middle" font-family="IBM Plex Mono, monospace" font-size="13" font-weight="700" fill="#fda4af">101  0110011  0011011</text>

    <!-- Arrow 1 -> 2 -->
    <line x1="358" y1="170" x2="402" y2="170" stroke="#38bdf8" stroke-width="2.5"/>
    <polygon points="396,162 410,170 396,178" fill="#38bdf8"/>

    <!-- Column 2: Numeric Key -->
    <rect x="410" y="72" width="320" height="196" rx="14" fill="#0d1b2e" stroke="#38bdf8" stroke-opacity="0.6" stroke-width="1.4"/>
    <text x="430" y="102" font-family="IBM Plex Mono, monospace" font-size="11" font-weight="700" fill="#38bdf8" letter-spacing="1.4">02 / IDENTIFIER</text>
    <text x="430" y="132" font-family="Plus Jakarta Sans, sans-serif" font-size="19" font-weight="700" fill="#f8fafc">Decoded Number</text>
    <text x="430" y="158" font-family="Plus Jakarta Sans, sans-serif" font-size="13.5" fill="#cbd5e1">Width ratios become digits and</text>
    <text x="430" y="177" font-family="Plus Jakarta Sans, sans-serif" font-size="13.5" fill="#cbd5e1">verify via the final check digit.</text>
    <rect x="430" y="200" width="280" height="46" rx="8" fill="#071324" stroke="#0284c7" stroke-opacity="0.55" stroke-width="1"/>
    <text x="570" y="228" text-anchor="middle" font-family="IBM Plex Mono, monospace" font-size="14" font-weight="700" fill="#7dd3fc">GTIN  0482910374128</text>

    <!-- Arrow 2 -> 3 -->
    <line x1="734" y1="170" x2="778" y2="170" stroke="#34d399" stroke-width="2.5"/>
    <polygon points="772,162 786,170 772,178" fill="#34d399"/>

    <!-- Column 3: Database Lookup -->
    <rect x="786" y="72" width="322" height="196" rx="14" fill="#091f21" stroke="#10b981" stroke-opacity="0.65" stroke-width="1.4"/>
    <text x="806" y="102" font-family="IBM Plex Mono, monospace" font-size="11" font-weight="700" fill="#34d399" letter-spacing="1.4">03 / DATABASE QUERY</text>
    <text x="806" y="132" font-family="Plus Jakarta Sans, sans-serif" font-size="19" font-weight="700" fill="#f8fafc">Product Record</text>
    <text x="806" y="158" font-family="Plus Jakarta Sans, sans-serif" font-size="13.5" fill="#cbd5e1">Checkout till queries the store</text>
    <text x="806" y="177" font-family="Plus Jakarta Sans, sans-serif" font-size="13.5" fill="#cbd5e1">catalog for live item details.</text>
    <rect x="806" y="200" width="282" height="46" rx="8" fill="#06191a" stroke="#10b981" stroke-opacity="0.55" stroke-width="1"/>
    <text x="947" y="228" text-anchor="middle" font-family="IBM Plex Mono, monospace" font-size="13" font-weight="700" fill="#6ee7b7">MATCH · ADD TO BASKET</text>
  </svg>`;
  return sanitizeSvgMarkup(raw);
}

/**
 * Act 3 — Inside the Product Record:
 * Sectional database record cutaway showing Name/Description, Price/Tax Category, and SKU/Stock Link.
 */
export function buildAct3ProductRecordSvg(layout: BarcodeSchematicLayout): string {
  const isPortrait = layout === 'portrait';
  const w = isPortrait ? 590 : 636;
  const h = isPortrait ? 350 : 346;

  const raw = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">
    <rect x="8" y="8" width="${w - 16}" height="${h - 16}" rx="18" fill="#081221" fill-opacity="0.96" stroke="#1e293b" stroke-width="1.5"/>
    <text x="32" y="40" font-family="IBM Plex Mono, monospace" font-size="11.5" font-weight="700" fill="#38bdf8" letter-spacing="1.6">CATALOG RECORD · KEY 0482910374128</text>
    <text x="${w - 32}" y="40" text-anchor="end" font-family="IBM Plex Mono, monospace" font-size="11" font-weight="600" fill="#34d399">ACTIVE SKU</text>
    <line x1="32" y1="54" x2="${w - 32}" y2="54" stroke="#1e293b" stroke-width="1"/>

    <!-- Stratum 1: Name & Description -->
    <rect x="32" y="72" width="${w - 64}" height="74" rx="12" fill="#0e2238" stroke="#0284c7" stroke-opacity="0.7" stroke-width="1.4"/>
    <rect x="32" y="72" width="7" height="74" rx="3" fill="#38bdf8"/>
    <text x="54" y="98" font-family="IBM Plex Mono, monospace" font-size="11" font-weight="700" fill="#7dd3fc" letter-spacing="1.2">FIELD 01 · NAME &amp; DESCRIPTION</text>
    <text x="54" y="126" font-family="Plus Jakarta Sans, sans-serif" font-size="16" font-weight="700" fill="#f8fafc">Northstar Whole-Bean Roast · 500 g</text>
    <text x="${w - 48}" y="124" text-anchor="end" font-family="IBM Plex Mono, monospace" font-size="11.5" fill="#94a3b8">RECEIPT TEXT</text>

    <!-- Stratum 2: Price & Tax Category -->
    <rect x="32" y="160" width="${w - 64}" height="74" rx="12" fill="#0a2427" stroke="#0d9488" stroke-opacity="0.75" stroke-width="1.4"/>
    <rect x="32" y="160" width="7" height="74" rx="3" fill="#2dd4bf"/>
    <text x="54" y="186" font-family="IBM Plex Mono, monospace" font-size="11" font-weight="700" fill="#5eead4" letter-spacing="1.2">FIELD 02 · LIVE PRICE &amp; TAX RULE</text>
    <text x="54" y="214" font-family="Plus Jakarta Sans, sans-serif" font-size="16" font-weight="700" fill="#f8fafc">$11.40  ·  Standard Grocery Tax Code</text>
    <text x="${w - 48}" y="212" text-anchor="end" font-family="IBM Plex Mono, monospace" font-size="11.5" fill="#5eead4">EDITABLE LIVE</text>

    <!-- Stratum 3: SKU & Inventory Link -->
    <rect x="32" y="248" width="${w - 64}" height="74" rx="12" fill="#131c2e" stroke="#475569" stroke-opacity="0.8" stroke-width="1.4"/>
    <rect x="32" y="248" width="7" height="74" rx="3" fill="#94a3b8"/>
    <text x="54" y="274" font-family="IBM Plex Mono, monospace" font-size="11" font-weight="700" fill="#cbd5e1" letter-spacing="1.2">FIELD 03 · SKU &amp; BRANCH STOCK LINK</text>
    <text x="54" y="302" font-family="Plus Jakarta Sans, sans-serif" font-size="16" font-weight="700" fill="#f8fafc">Branch #04 Ledger · Reorder Threshold: 12</text>
    <text x="${w - 48}" y="300" text-anchor="end" font-family="IBM Plex Mono, monospace" font-size="11.5" fill="#94a3b8">INVENTORY ID</text>
  </svg>`;
  return sanitizeSvgMarkup(raw);
}

/**
 * Act 4 — Downstream Updates After Payment:
 * Clean editorial telemetry dashboard showing Recorded Stock 48 -> 47 units + 3 downstream system ripples.
 */
export function buildAct4DownstreamRippleSvg(layout: BarcodeSchematicLayout): string {
  const isPortrait = layout === 'portrait';
  if (isPortrait) {
    const w = 616;
    const h = 536;
    const raw = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">
      <rect x="8" y="8" width="600" height="520" rx="18" fill="#081220" fill-opacity="0.96" stroke="#1e293b" stroke-width="1.5"/>
      <text x="34" y="42" font-family="IBM Plex Mono, monospace" font-size="12" font-weight="700" fill="#34d399" letter-spacing="1.6">POST-PAYMENT RIPPLE · LIVE LEDGER</text>
      <line x1="34" y1="58" x2="582" y2="58" stroke="#1e293b" stroke-width="1"/>

      <!-- Hero Counter Card -->
      <rect x="34" y="78" width="548" height="148" rx="14" fill="#0d1d30" stroke="#06b6d4" stroke-opacity="0.55" stroke-width="1.4"/>
      <text x="58" y="108" font-family="IBM Plex Mono, monospace" font-size="11.5" font-weight="700" fill="#7dd3fc" letter-spacing="1.5">RECORDED BRANCH STOCK</text>
      <text x="58" y="168" font-family="Playfair Display, Georgia, serif" font-size="52" font-weight="700" fill="#64748b">48</text>
      <text x="150" y="162" font-family="IBM Plex Mono, monospace" font-size="28" font-weight="700" fill="#38bdf8">→</text>
      <text x="206" y="168" font-family="Playfair Display, Georgia, serif" font-size="56" font-weight="700" fill="#34d399">47</text>
      <text x="282" y="166" font-family="IBM Plex Mono, monospace" font-size="16" font-weight="700" fill="#cbd5e1">UNITS</text>
      <text x="58" y="204" font-family="Plus Jakarta Sans, sans-serif" font-size="14" fill="#cbd5e1">Deducted automatically once payment settles at checkout.</text>

      <!-- 3 Telemetry Progress Bars -->
      <text x="34" y="264" font-family="IBM Plex Mono, monospace" font-size="11.5" font-weight="700" fill="#38bdf8" letter-spacing="1.2">01 · INVENTORY LEDGER (-1 UNIT COMMITTED)</text>
      <rect x="34" y="278" width="548" height="18" rx="9" fill="#132238"/>
      <rect x="34" y="278" width="504" height="18" rx="9" fill="#06b6d4"/>

      <text x="34" y="346" font-family="IBM Plex Mono, monospace" font-size="11.5" font-weight="700" fill="#34d399" letter-spacing="1.2">02 · DAILY SALES REPORT (+$11.40 RECORDED)</text>
      <rect x="34" y="360" width="548" height="18" rx="9" fill="#132238"/>
      <rect x="34" y="360" width="430" height="18" rx="9" fill="#10b981"/>

      <text x="34" y="428" font-family="IBM Plex Mono, monospace" font-size="11.5" font-weight="700" fill="#fbbf24" letter-spacing="1.2">03 · DEMAND VELOCITY &amp; REORDER SIGNAL</text>
      <rect x="34" y="442" width="548" height="18" rx="9" fill="#132238"/>
      <rect x="34" y="442" width="356" height="18" rx="9" fill="#f59e0b"/>

      <text x="34" y="498" font-family="Plus Jakarta Sans, sans-serif" font-size="14" fill="#94a3b8">One completed transaction updates stock, revenue, and forecast models together.</text>
    </svg>`;
    return sanitizeSvgMarkup(raw);
  }

  // Landscape 1120 x 298 — left hero stock counter, right 3 telemetry channels
  const w = 1120;
  const h = 298;
  const raw = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">
    <rect x="6" y="6" width="1108" height="286" rx="18" fill="#081220" fill-opacity="0.96" stroke="#1e293b" stroke-width="1.5"/>
    <text x="32" y="38" font-family="IBM Plex Mono, monospace" font-size="11.5" font-weight="700" fill="#34d399" letter-spacing="1.8">POST-PAYMENT TELEMETRY  ·  DOWNSTREAM SYSTEM UPDATES</text>
    <text x="1088" y="38" text-anchor="end" font-family="IBM Plex Mono, monospace" font-size="11" font-weight="600" fill="#94a3b8">RECEIPT #84192 SETTLED</text>
    <line x1="32" y1="52" x2="1088" y2="52" stroke="#1e293b" stroke-width="1"/>

    <!-- Left Hero Stock Deduction Panel -->
    <rect x="32" y="72" width="394" height="196" rx="14" fill="#0d1d30" stroke="#06b6d4" stroke-opacity="0.6" stroke-width="1.4"/>
    <text x="54" y="104" font-family="IBM Plex Mono, monospace" font-size="11" font-weight="700" fill="#7dd3fc" letter-spacing="1.5">RECORDED BRANCH STOCK</text>
    <text x="54" y="178" font-family="Playfair Display, Georgia, serif" font-size="56" font-weight="700" fill="#64748b">48</text>
    <text x="148" y="172" font-family="IBM Plex Mono, monospace" font-size="28" font-weight="700" fill="#38bdf8">→</text>
    <text x="200" y="178" font-family="Playfair Display, Georgia, serif" font-size="60" font-weight="700" fill="#34d399">47</text>
    <text x="282" y="176" font-family="IBM Plex Mono, monospace" font-size="15" font-weight="700" fill="#cbd5e1">UNITS</text>
    <text x="54" y="218" font-family="Plus Jakarta Sans, sans-serif" font-size="13.5" fill="#cbd5e1">Committed automatically after</text>
    <text x="54" y="238" font-family="Plus Jakarta Sans, sans-serif" font-size="13.5" fill="#cbd5e1">payment clears at the register.</text>

    <!-- Right 3 Downstream System Bars -->
    <rect x="450" y="72" width="638" height="196" rx="14" fill="#0b1524" stroke="#1e293b" stroke-width="1.2"/>

    <text x="476" y="106" font-family="IBM Plex Mono, monospace" font-size="11.5" font-weight="700" fill="#38bdf8" letter-spacing="1.2">01 · INVENTORY DEDUCTION</text>
    <text x="1062" y="106" text-anchor="end" font-family="IBM Plex Mono, monospace" font-size="11.5" font-weight="700" fill="#7dd3fc">-1 UNIT</text>
    <rect x="476" y="116" width="586" height="14" rx="7" fill="#132238"/>
    <rect x="476" y="116" width="540" height="14" rx="7" fill="#06b6d4"/>

    <text x="476" y="164" font-family="IBM Plex Mono, monospace" font-size="11.5" font-weight="700" fill="#34d399" letter-spacing="1.2">02 · SALES LEDGER &amp; TAX REPORT</text>
    <text x="1062" y="164" text-anchor="end" font-family="IBM Plex Mono, monospace" font-size="11.5" font-weight="700" fill="#6ee7b7">+$11.40 LOGGED</text>
    <rect x="476" y="174" width="586" height="14" rx="7" fill="#132238"/>
    <rect x="476" y="174" width="462" height="14" rx="7" fill="#10b981"/>

    <text x="476" y="222" font-family="IBM Plex Mono, monospace" font-size="11.5" font-weight="700" fill="#fbbf24" letter-spacing="1.2">03 · DEMAND VELOCITY &amp; REPLENISHMENT</text>
    <text x="1062" y="222" text-anchor="end" font-family="IBM Plex Mono, monospace" font-size="11.5" font-weight="700" fill="#fcd34d">TREND UPDATED</text>
    <rect x="476" y="232" width="586" height="14" rx="7" fill="#132238"/>
    <rect x="476" y="232" width="380" height="14" rx="7" fill="#f59e0b"/>
  </svg>`;
  return sanitizeSvgMarkup(raw);
}

/**
 * Act 5 — Why Data Hygiene Still Matters:
 * Editorial comparison contrasting optical scanning alone vs disciplined retail inventory operations.
 */
export function buildAct5DataHygieneSvg(layout: BarcodeSchematicLayout): string {
  const isPortrait = layout === 'portrait';
  const w = isPortrait ? 590 : 636;
  const h = isPortrait ? 352 : 344;

  const raw = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">
    <rect x="8" y="8" width="${w - 16}" height="${h - 16}" rx="18" fill="#09111d" fill-opacity="0.96" stroke="#1e293b" stroke-width="1.5"/>
    <text x="32" y="40" font-family="IBM Plex Mono, monospace" font-size="11.5" font-weight="700" fill="#fbbf24" letter-spacing="1.6">REALITY CHECK · HARDWARE VS PROCESS</text>
    <line x1="32" y1="54" x2="${w - 32}" y2="54" stroke="#1e293b" stroke-width="1"/>

    <!-- Top card: Scanner Alone -->
    <rect x="32" y="72" width="${w - 64}" height="114" rx="14" fill="#171722" stroke="#64748b" stroke-opacity="0.65" stroke-width="1.4"/>
    <text x="54" y="100" font-family="IBM Plex Mono, monospace" font-size="11" font-weight="700" fill="#94a3b8" letter-spacing="1.4">LIMITATION · SCANNER ALONE</text>
    <text x="54" y="130" font-family="Plus Jakarta Sans, sans-serif" font-size="18" font-weight="700" fill="#f8fafc">Reads Digits — Cannot See the Shelf</text>
    <text x="54" y="158" font-family="Plus Jakarta Sans, sans-serif" font-size="13.5" fill="#cbd5e1">Cannot detect unlogged damage, missing deliveries, or stale catalog prices.</text>

    <!-- Bottom card: Operational Discipline -->
    <rect x="32" y="204" width="${w - 64}" height="118" rx="14" fill="#08201e" stroke="#10b981" stroke-opacity="0.7" stroke-width="1.5"/>
    <text x="54" y="232" font-family="IBM Plex Mono, monospace" font-size="11" font-weight="700" fill="#34d399" letter-spacing="1.4">RELIABLE DATA · STOCK DISCIPLINE</text>
    <text x="54" y="262" font-family="Plus Jakarta Sans, sans-serif" font-size="18" font-weight="700" fill="#f8fafc">Accurate Records Keep Numbers True</text>
    <text x="54" y="290" font-family="Plus Jakarta Sans, sans-serif" font-size="13.5" fill="#cbd5e1">Verified deliveries, cycle counts, returns, and damage logs close the loop.</text>
  </svg>`;
  return sanitizeSvgMarkup(raw);
}

/**
 * Act 6 — Connected Retail Operations Topology:
 * Five linked nodes from physical product through barcode ID, catalog DB, payment till, and inventory.
 */
export function buildAct6ConnectedRetailSvg(layout: BarcodeSchematicLayout): string {
  const isPortrait = layout === 'portrait';
  const w = isPortrait ? 590 : 636;
  const h = isPortrait ? 342 : 340;

  const nodes = [
    { num: '01', title: 'Physical Product', sub: 'Package on shelf & checkout belt', color: '#f43f5e' },
    { num: '02', title: 'Optical Identifier', sub: 'GTIN barcode decoded to digits', color: '#fb7185' },
    { num: '03', title: 'Catalog Database', sub: 'Name, live price & tax rule lookup', color: '#38bdf8' },
    { num: '04', title: 'Checkout & Payment', sub: 'Till basket, settlement & receipt', color: '#2dd4bf' },
    { num: '05', title: 'Inventory Operations', sub: 'Stock deduction & reorder forecast', color: '#34d399' },
  ];

  const rows = nodes.map((node, idx) => {
    const y = 70 + idx * 50;
    return `
      <rect x="32" y="${y}" width="${w - 64}" height="42" rx="10" fill="#0d1829" stroke="${node.color}" stroke-opacity="0.55" stroke-width="1.2"/>
      <circle cx="56" cy="${y + 21}" r="11" fill="${node.color}" fill-opacity="0.22" stroke="${node.color}" stroke-width="1.4"/>
      <text x="56" y="${y + 25}" text-anchor="middle" font-family="IBM Plex Mono, monospace" font-size="10" font-weight="700" fill="${node.color}">${node.num}</text>
      <text x="80" y="${y + 26}" font-family="Plus Jakarta Sans, sans-serif" font-size="14.5" font-weight="700" fill="#f8fafc">${node.title}</text>
      <text x="${w - 48}" y="${y + 25}" text-anchor="end" font-family="Plus Jakarta Sans, sans-serif" font-size="12.5" fill="#94a3b8">${node.sub}</text>
    `;
  });

  const raw = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">
    <rect x="8" y="8" width="${w - 16}" height="${h - 16}" rx="18" fill="#07111e" fill-opacity="0.96" stroke="#1e293b" stroke-width="1.5"/>
    <text x="32" y="40" font-family="IBM Plex Mono, monospace" font-size="11.5" font-weight="700" fill="#34d399" letter-spacing="1.6">CONNECTED RETAIL SYSTEM · 5 LINKED LAYERS</text>
    <line x1="32" y1="54" x2="${w - 32}" y2="54" stroke="#1e293b" stroke-width="1"/>
    ${rows.join('\n')}
  </svg>`;
  return sanitizeSvgMarkup(raw);
}
