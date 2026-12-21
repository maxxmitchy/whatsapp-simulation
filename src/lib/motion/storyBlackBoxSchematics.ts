import { sanitizeSvgMarkup } from './motionNativePrimitives';

export type BlackBoxSchematicLayout = 'landscape' | 'portrait';

/**
 * ACT 1 — Airliner Fuselage Cutaway: Why the "Black Box" Is Bright Orange & Mounted in the Tail
 */
export function buildBlackBoxAct1TailPlacementSvg(layout: BlackBoxSchematicLayout): string {
  const isPortrait = layout === 'portrait';
  const w = isPortrait ? 590 : 636;
  const h = isPortrait ? 356 : 352;

  return sanitizeSvgMarkup(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">
    <defs>
      <linearGradient id="bb-fuselage" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0%" stop-color="#1e293b"/>
        <stop offset="68%" stop-color="#334155"/>
        <stop offset="100%" stop-color="#475569"/>
      </linearGradient>
      <linearGradient id="bb-impact-grad" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0%" stop-color="#ef4444" stop-opacity="0.32"/>
        <stop offset="62%" stop-color="#f59e0b" stop-opacity="0.08"/>
        <stop offset="100%" stop-color="#10b981" stop-opacity="0.22"/>
      </linearGradient>
    </defs>

    <rect x="6" y="6" width="${w - 12}" height="${h - 12}" rx="16" fill="#070e1a" fill-opacity="0.96" stroke="#1e293b" stroke-width="1.4"/>
    <text x="26" y="34" font-family="IBM Plex Mono, monospace" font-size="11" font-weight="700" fill="#fb923c" letter-spacing="1.5">AIRFRAME SURVIVABILITY MAP · AFT EMPENNAGE BAY</text>
    <text x="${w - 26}" y="34" text-anchor="end" font-family="IBM Plex Mono, monospace" font-size="10.5" font-weight="600" fill="#94a3b8">ICAO ANNEX 6</text>
    <line x1="26" y1="46" x2="${w - 26}" y2="46" stroke="#1e293b" stroke-width="1"/>

    <!-- Impact deceleration gradient band -->
    <rect x="28" y="64" width="${w - 56}" height="154" rx="12" fill="url(#bb-impact-grad)" stroke="#1e293b" stroke-width="1"/>

    <!-- Airliner side-profile fuselage silhouette -->
    <g transform="translate(${isPortrait ? 22 : 42}, 76)">
      <!-- Tail vertical stabilizer -->
      <path d="M 430 56 L 478 8 L 502 8 L 490 66 Z" fill="#334155" stroke="#64748b" stroke-width="1.4"/>
      <!-- Main fuselage tube -->
      <path d="M 24 88 C 24 62, 58 50, 108 50 L 434 50 C 472 50, 502 64, 514 78 C 502 92, 472 102, 434 102 L 96 102 C 50 102, 24 98, 24 88 Z" fill="url(#bb-fuselage)" stroke="#94a3b8" stroke-width="1.5"/>
      <!-- Cockpit windshield -->
      <path d="M 42 66 L 68 58 L 76 66 L 54 72 Z" fill="#38bdf8" fill-opacity="0.72"/>
      <!-- Cabin window row -->
      <line x1="104" y1="68" x2="386" y2="68" stroke="#cbd5e1" stroke-width="3" stroke-dasharray="6 9" stroke-opacity="0.55"/>
      <!-- Wing root -->
      <path d="M 218 86 L 294 86 L 272 114 L 204 114 Z" fill="#1e293b" stroke="#64748b" stroke-width="1.2"/>

      <!-- Forward crush absorption zone indicator -->
      <line x1="36" y1="126" x2="290" y2="126" stroke="#f87171" stroke-width="1.5" stroke-dasharray="4 4"/>
      <text x="163" y="140" text-anchor="middle" font-family="IBM Plex Mono, monospace" font-size="10" font-weight="700" fill="#fca5a5" letter-spacing="1">FORWARD FUSELAGE ABSORBS PEAK CRASH ENERGY</text>

      <!-- Aft tail mounting bay highlight -->
      <rect x="412" y="57" width="46" height="34" rx="5" fill="#f97316" fill-opacity="0.22" stroke="#f97316" stroke-width="1.8"/>
      <!-- International Orange FDR + CVR mounted boxes -->
      <rect x="418" y="64" width="16" height="11" rx="2" fill="#f97316" stroke="#fff7ed" stroke-width="1"/>
      <rect x="437" y="64" width="16" height="11" rx="2" fill="#ea580c" stroke="#fff7ed" stroke-width="1"/>
      <rect x="421" y="79" width="28" height="5" rx="2" fill="#e2e8f0"/>

      <!-- Callout line to tail mount -->
      <line x1="435" y1="57" x2="435" y2="30" stroke="#fb923c" stroke-width="1.5"/>
      <circle cx="435" cy="57" r="3.5" fill="#fb923c"/>
      <rect x="268" y="8" width="174" height="24" rx="6" fill="#1c1008" stroke="#f97316" stroke-width="1.2"/>
      <text x="355" y="24" text-anchor="middle" font-family="IBM Plex Mono, monospace" font-size="10" font-weight="700" fill="#fdba74" letter-spacing="0.8">FDR + CVR TAIL RACK</text>
    </g>

    <!-- Bottom three key facts -->
    <g transform="translate(28, 232)">
      <rect x="0" y="0" width="${Math.floor((w - 80) / 3)}" height="94" rx="10" fill="#0d1726" stroke="#f97316" stroke-opacity="0.55" stroke-width="1.2"/>
      <text x="14" y="24" font-family="IBM Plex Mono, monospace" font-size="10" font-weight="700" fill="#fb923c" letter-spacing="1">COLOR SPEC</text>
      <text x="14" y="48" font-family="Plus Jakarta Sans, sans-serif" font-size="14.5" font-weight="700" fill="#f8fafc">International Orange</text>
      <text x="14" y="70" font-family="Plus Jakarta Sans, sans-serif" font-size="11.5" fill="#94a3b8">High-visibility + reflective</text>
      <text x="14" y="85" font-family="Plus Jakarta Sans, sans-serif" font-size="11.5" fill="#94a3b8">bands for debris recovery</text>

      <rect x="${Math.floor((w - 80) / 3) + 12}" y="0" width="${Math.floor((w - 80) / 3)}" height="94" rx="10" fill="#0d1726" stroke="#38bdf8" stroke-opacity="0.55" stroke-width="1.2"/>
      <text x="${Math.floor((w - 80) / 3) + 26}" y="24" font-family="IBM Plex Mono, monospace" font-size="10" font-weight="700" fill="#38bdf8" letter-spacing="1">PLACEMENT</text>
      <text x="${Math.floor((w - 80) / 3) + 26}" y="48" font-family="Plus Jakarta Sans, sans-serif" font-size="14.5" font-weight="700" fill="#f8fafc">Aft Tail Section</text>
      <text x="${Math.floor((w - 80) / 3) + 26}" y="70" font-family="Plus Jakarta Sans, sans-serif" font-size="11.5" fill="#94a3b8">Longest crumple buffer</text>
      <text x="${Math.floor((w - 80) / 3) + 26}" y="85" font-family="Plus Jakarta Sans, sans-serif" font-size="11.5" fill="#94a3b8">ahead of the recorders</text>

      <rect x="${Math.floor((w - 80) / 3) * 2 + 24}" y="0" width="${Math.floor((w - 80) / 3)}" height="94" rx="10" fill="#0d1726" stroke="#10b981" stroke-opacity="0.55" stroke-width="1.2"/>
      <text x="${Math.floor((w - 80) / 3) * 2 + 38}" y="24" font-family="IBM Plex Mono, monospace" font-size="10" font-weight="700" fill="#34d399" letter-spacing="1">STORAGE CORE</text>
      <text x="${Math.floor((w - 80) / 3) * 2 + 38}" y="48" font-family="Plus Jakarta Sans, sans-serif" font-size="14.5" font-weight="700" fill="#f8fafc">Solid-State CSMU</text>
      <text x="${Math.floor((w - 80) / 3) * 2 + 38}" y="70" font-family="Plus Jakarta Sans, sans-serif" font-size="11.5" fill="#94a3b8">Zero moving tape parts;</text>
      <text x="${Math.floor((w - 80) / 3) * 2 + 38}" y="85" font-family="Plus Jakarta Sans, sans-serif" font-size="11.5" fill="#94a3b8">sealed inside armor cylinder</text>
    </g>
  </svg>`);
}

/**
 * ACT 2 — Four Concentric Layers of the Crash-Survivable Memory Unit (CSMU)
 */
export function buildBlackBoxAct2CsmuArmorSvg(layout: BlackBoxSchematicLayout): string {
  const isPortrait = layout === 'portrait';
  const w = isPortrait ? 600 : 1120;
  const h = isPortrait ? 536 : 298;

  if (isPortrait) {
    const layers = [
      { code: 'LAYER 01', title: 'Titanium / Stainless Outer Shell', spec: '6.5 mm machined alloy resists 227 kg steel pin & 3,400 G impact', color: '#94a3b8' },
      { code: 'LAYER 02', title: 'High-Temperature Dry Silica Insulation', spec: '25 mm thermal barrier slows 1,100 °C kerosene furnace heat', color: '#f8fafc' },
      { code: 'LAYER 03', title: 'Inner Stainless Thermal Shield', spec: 'Hermetic moisture seal blocks jet fuel, smoke & abyssal seawater', color: '#fb923c' },
      { code: 'LAYER 04', title: 'Solid-State Flash Memory Stack', spec: 'Shock-potted silicon chips preserve 25+ hrs flight telemetry', color: '#34d399' },
    ];
    return sanitizeSvgMarkup(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">
      <rect x="6" y="6" width="${w - 12}" height="${h - 12}" rx="16" fill="#070e1a" fill-opacity="0.96" stroke="#1e293b" stroke-width="1.4"/>
      <text x="26" y="34" font-family="IBM Plex Mono, monospace" font-size="11" font-weight="700" fill="#fb923c" letter-spacing="1.5">CSMU ARMOR CROSS-SECTION · 4-LAYER VAULT</text>
      <line x1="26" y1="46" x2="${w - 26}" y2="46" stroke="#1e293b" stroke-width="1"/>

      <!-- Concentric cutaway diagram -->
      <g transform="translate(300, 142)">
        <circle cx="0" cy="0" r="78" fill="#1e293b" stroke="#94a3b8" stroke-width="5"/>
        <circle cx="0" cy="0" r="61" fill="#e2e8f0" fill-opacity="0.16" stroke="#e2e8f0" stroke-width="7" stroke-dasharray="10 3"/>
        <circle cx="0" cy="0" r="42" fill="#0f172a" stroke="#f97316" stroke-width="3.5"/>
        <rect x="-24" y="-18" width="48" height="36" rx="5" fill="#064e3b" stroke="#34d399" stroke-width="2"/>
        <rect x="-15" y="-10" width="12" height="20" rx="2" fill="#fbbf24"/>
        <rect x="3" y="-10" width="12" height="20" rx="2" fill="#fbbf24"/>
        <text x="0" y="96" text-anchor="middle" font-family="IBM Plex Mono, monospace" font-size="10" font-weight="700" fill="#cbd5e1" letter-spacing="1.1">CRASH-SURVIVABLE MEMORY UNIT (CSMU)</text>
      </g>

      <!-- Four stacked layer callout rows -->
      ${layers
        .map((layer, idx) => {
          const y = 264 + idx * 64;
          return `
            <rect x="26" y="${y}" width="${w - 52}" height="54" rx="10" fill="#0d1726" stroke="${layer.color}" stroke-opacity="0.58" stroke-width="1.2"/>
            <rect x="26" y="${y}" width="6" height="54" rx="3" fill="${layer.color}"/>
            <text x="44" y="${y + 20}" font-family="IBM Plex Mono, monospace" font-size="10" font-weight="700" fill="${layer.color}" letter-spacing="1.2">${layer.code}</text>
            <text x="116" y="${y + 20}" font-family="Plus Jakarta Sans, sans-serif" font-size="14" font-weight="700" fill="#f8fafc">${layer.title}</text>
            <text x="44" y="${y + 40}" font-family="Plus Jakarta Sans, sans-serif" font-size="11.5" fill="#94a3b8">${layer.spec}</text>
          `;
        })
        .join('\n')}
    </svg>`);
  }

  // Landscape 1120x298
  const layers = [
    { code: '01 · OUTER TITANIUM SHELL', title: '6.5 mm Machined Alloy Armor', spec: 'Deflects 227 kg steel pin drop & 3,400 G deceleration', color: '#94a3b8', cy: 96 },
    { code: '02 · DRY SILICA INSULATION', title: '25 mm High-Temp Thermal Ring', spec: 'Absorbs 1,100 °C jet-fuel furnace heat for 60 minutes', color: '#f8fafc', cy: 146 },
    { code: '03 · STAINLESS HEAT SHIELD', title: 'Hermetic Secondary Enclosure', spec: 'Blocks corrosive smoke, hydraulic fluid & 6,000 m seawater', color: '#fb923c', cy: 196 },
    { code: '04 · SOLID-STATE MEMORY STACK', title: 'Shock-Potted Flash Silicon', spec: 'No moving parts; retains 25+ hrs telemetry after chassis destruction', color: '#34d399', cy: 246 },
  ];

  return sanitizeSvgMarkup(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">
    <rect x="6" y="6" width="${w - 12}" height="${h - 12}" rx="16" fill="#070e1a" fill-opacity="0.96" stroke="#1e293b" stroke-width="1.4"/>
    <text x="28" y="34" font-family="IBM Plex Mono, monospace" font-size="11.5" font-weight="700" fill="#fb923c" letter-spacing="1.6">CRASH-SURVIVABLE MEMORY UNIT (CSMU) · CONCENTRIC ARMOR BLUEPRINT</text>
    <text x="${w - 28}" y="34" text-anchor="end" font-family="IBM Plex Mono, monospace" font-size="11" font-weight="600" fill="#94a3b8">ONLY THE CYLINDER CORE MUST SURVIVE</text>
    <line x1="28" y1="46" x2="${w - 28}" y2="46" stroke="#1e293b" stroke-width="1"/>

    <!-- Left side: Concentric circular cutaway -->
    <g transform="translate(214, 174)">
      <circle cx="0" cy="0" r="98" fill="#1e293b" stroke="#94a3b8" stroke-width="6"/>
      <circle cx="0" cy="0" r="76" fill="#f8fafc" fill-opacity="0.14" stroke="#e2e8f0" stroke-width="9" stroke-dasharray="12 4"/>
      <circle cx="0" cy="0" r="52" fill="#0f172a" stroke="#f97316" stroke-width="4"/>
      <rect x="-30" y="-22" width="60" height="44" rx="6" fill="#064e3b" stroke="#34d399" stroke-width="2.2"/>
      <!-- Gold memory chips -->
      <rect x="-20" y="-13" width="16" height="26" rx="2" fill="#fbbf24"/>
      <rect x="4" y="-13" width="16" height="26" rx="2" fill="#fbbf24"/>
      <line x1="-12" y1="-13" x2="-12" y2="13" stroke="#78350f" stroke-width="1"/>
      <line x1="12" y1="-13" x2="12" y2="13" stroke="#78350f" stroke-width="1"/>

      <!-- Pointer dots on each ring -->
      <circle cx="96" cy="-24" r="4" fill="#94a3b8"/>
      <circle cx="76" cy="-2" r="4" fill="#f8fafc"/>
      <circle cx="52" cy="18" r="4" fill="#fb923c"/>
      <circle cx="30" cy="34" r="4" fill="#34d399"/>

      <!-- Leader lines to right-side spec cards -->
      <polyline points="96,-24 148,-78 186,-78" fill="none" stroke="#94a3b8" stroke-width="1.3" stroke-opacity="0.8"/>
      <polyline points="76,-2 152,-28 186,-28" fill="none" stroke="#e2e8f0" stroke-width="1.3" stroke-opacity="0.8"/>
      <polyline points="52,18 152,22 186,22" fill="none" stroke="#fb923c" stroke-width="1.3" stroke-opacity="0.8"/>
      <polyline points="30,34 148,72 186,72" fill="none" stroke="#34d399" stroke-width="1.3" stroke-opacity="0.8"/>
    </g>

    <!-- Right side: Four engineering layer cards -->
    ${layers
      .map(layer => {
        const y = layer.cy - 22;
        return `
          <rect x="404" y="${y}" width="686" height="44" rx="9" fill="#0d1726" stroke="${layer.color}" stroke-opacity="0.58" stroke-width="1.2"/>
          <rect x="404" y="${y}" width="6" height="44" rx="3" fill="${layer.color}"/>
          <text x="422" y="${y + 17}" font-family="IBM Plex Mono, monospace" font-size="10.5" font-weight="700" fill="${layer.color}" letter-spacing="1.1">${layer.code}</text>
          <text x="652" y="${y + 17}" font-family="Plus Jakarta Sans, sans-serif" font-size="13.5" font-weight="700" fill="#f8fafc">${layer.title}</text>
          <text x="422" y="${y + 35}" font-family="Plus Jakarta Sans, sans-serif" font-size="11.5" fill="#94a3b8">${layer.spec}</text>
        `;
      })
      .join('\n')}
  </svg>`);
}

/**
 * ACT 3 — FAA / EUROCAE ED-112A Certification Torture Gauntlet
 */
export function buildBlackBoxAct3CertificationMatrixSvg(layout: BlackBoxSchematicLayout): string {
  const isPortrait = layout === 'portrait';
  const w = isPortrait ? 590 : 636;
  const h = isPortrait ? 356 : 352;

  const tests = [
    { code: 'IMPACT SHOCK', metric: '3,400 G', detail: 'Air-cannon launch into concrete wall (6.5 ms)', barPct: 100, color: '#f97316' },
    { code: 'PIN PENETRATION', metric: '227 kg', detail: 'Hardened steel pin dropped from 3 meters', barPct: 84, color: '#fbbf24' },
    { code: 'STATIC CRUSH', metric: '2,268 kg', detail: '5,000 lb hydraulic crush on every axis for 5 min', barPct: 90, color: '#fb923c' },
    { code: 'KEROSENE FIRE', metric: '1,100 °C', detail: 'Direct jet-fuel furnace engulfment for 60 minutes', barPct: 96, color: '#ef4444' },
    { code: 'DEEP OCEAN', metric: '6,000 m', detail: 'Abyssal seawater pressure immersion for 30 days', barPct: 88, color: '#22d3ee' },
  ];

  const rowH = 50;
  const startY = 62;
  const barMax = w - 252;

  return sanitizeSvgMarkup(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">
    <rect x="6" y="6" width="${w - 12}" height="${h - 12}" rx="16" fill="#070e1a" fill-opacity="0.96" stroke="#1e293b" stroke-width="1.4"/>
    <text x="26" y="34" font-family="IBM Plex Mono, monospace" font-size="11" font-weight="700" fill="#fb923c" letter-spacing="1.5">CERTIFICATION GAUNTLET · EUROCAE ED-112A / FAA</text>
    <text x="${w - 26}" y="34" text-anchor="end" font-family="IBM Plex Mono, monospace" font-size="10.5" font-weight="700" fill="#34d399">PASS REQUIRED</text>
    <line x1="26" y1="46" x2="${w - 26}" y2="46" stroke="#1e293b" stroke-width="1"/>

    ${tests
      .map((t, idx) => {
        const y = startY + idx * (rowH + 6);
        const bw = Math.round((t.barPct / 100) * barMax);
        return `
          <rect x="24" y="${y}" width="${w - 48}" height="${rowH}" rx="9" fill="#0c1524" stroke="${t.color}" stroke-opacity="0.48" stroke-width="1.1"/>
          <text x="38" y="${y + 19}" font-family="IBM Plex Mono, monospace" font-size="10.5" font-weight="700" fill="${t.color}" letter-spacing="1">${t.code}</text>
          <text x="${w - 38}" y="${y + 21}" text-anchor="end" font-family="IBM Plex Mono, monospace" font-size="15" font-weight="700" fill="#f8fafc">${t.metric}</text>
          <text x="38" y="${y + 39}" font-family="Plus Jakarta Sans, sans-serif" font-size="11.5" fill="#94a3b8">${t.detail}</text>
          <rect x="38" y="${y + 44}" width="${barMax}" height="3" rx="1.5" fill="#1e293b"/>
          <rect x="38" y="${y + 44}" width="${bw}" height="3" rx="1.5" fill="${t.color}"/>
        `;
      })
      .join('\n')}
  </svg>`);
}

/**
 * ACT 4 — Two Boxes, One Complete Story: FDR vs CVR Split Architecture
 */
export function buildBlackBoxAct4DualRecordersSvg(layout: BlackBoxSchematicLayout): string {
  const isPortrait = layout === 'portrait';
  const w = isPortrait ? 590 : 636;
  const h = isPortrait ? 356 : 352;

  const colW = Math.floor((w - 64) / 2);

  return sanitizeSvgMarkup(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">
    <rect x="6" y="6" width="${w - 12}" height="${h - 12}" rx="16" fill="#070e1a" fill-opacity="0.96" stroke="#1e293b" stroke-width="1.4"/>
    <text x="26" y="34" font-family="IBM Plex Mono, monospace" font-size="11" font-weight="700" fill="#38bdf8" letter-spacing="1.5">DUAL-RECORDER ARCHITECTURE · FDR + CVR</text>
    <text x="${w - 26}" y="34" text-anchor="end" font-family="IBM Plex Mono, monospace" font-size="10.5" font-weight="600" fill="#94a3b8">SYNCHRONIZED UTC CLOCK</text>
    <line x1="26" y1="46" x2="${w - 26}" y2="46" stroke="#1e293b" stroke-width="1"/>

    <!-- Left Card: FDR -->
    <rect x="24" y="62" width="${colW}" height="266" rx="12" fill="#0d1726" stroke="#f97316" stroke-opacity="0.65" stroke-width="1.4"/>
    <rect x="24" y="62" width="${colW}" height="34" rx="12" fill="#f97316" fill-opacity="0.16"/>
    <text x="40" y="84" font-family="IBM Plex Mono, monospace" font-size="11" font-weight="700" fill="#fb923c" letter-spacing="1.3">UNIT 01 · FDR</text>
    <text x="40" y="120" font-family="Plus Jakarta Sans, sans-serif" font-size="17" font-weight="700" fill="#f8fafc">Flight Data Recorder</text>
    <text x="40" y="142" font-family="IBM Plex Mono, monospace" font-size="11" font-weight="700" fill="#fdba74">25+ HRS · 1,000+ PARAMETERS</text>
    <line x1="40" y1="156" x2="${24 + colW - 16}" y2="156" stroke="#1e293b" stroke-width="1"/>
    <text x="40" y="180" font-family="Plus Jakarta Sans, sans-serif" font-size="12.5" fill="#cbd5e1">• Altitude, airspeed &amp; heading</text>
    <text x="40" y="204" font-family="Plus Jakarta Sans, sans-serif" font-size="12.5" fill="#cbd5e1">• Pitch, roll &amp; vertical G-load</text>
    <text x="40" y="228" font-family="Plus Jakarta Sans, sans-serif" font-size="12.5" fill="#cbd5e1">• Control-surface &amp; flap angles</text>
    <text x="40" y="252" font-family="Plus Jakarta Sans, sans-serif" font-size="12.5" fill="#cbd5e1">• Engine thrust &amp; fuel flow</text>
    <!-- Mini telemetry waveform -->
    <polyline points="40,302 68,292 94,296 122,276 154,284 184,270 218,282 246,274" fill="none" stroke="#f97316" stroke-width="2"/>

    <!-- Right Card: CVR -->
    <rect x="${40 + colW}" y="62" width="${colW}" height="266" rx="12" fill="#0d1726" stroke="#22d3ee" stroke-opacity="0.65" stroke-width="1.4"/>
    <rect x="${40 + colW}" y="62" width="${colW}" height="34" rx="12" fill="#22d3ee" fill-opacity="0.16"/>
    <text x="${56 + colW}" y="84" font-family="IBM Plex Mono, monospace" font-size="11" font-weight="700" fill="#22d3ee" letter-spacing="1.3">UNIT 02 · CVR</text>
    <text x="${56 + colW}" y="120" font-family="Plus Jakarta Sans, sans-serif" font-size="17" font-weight="700" fill="#f8fafc">Cockpit Voice Recorder</text>
    <text x="${56 + colW}" y="142" font-family="IBM Plex Mono, monospace" font-size="11" font-weight="700" fill="#67e8f9">2–25 HRS · 4 AUDIO CHANNELS</text>
    <line x1="${56 + colW}" y1="156" x2="${40 + colW * 2 - 16}" y2="156" stroke="#1e293b" stroke-width="1"/>
    <text x="${56 + colW}" y="180" font-family="Plus Jakarta Sans, sans-serif" font-size="12.5" fill="#cbd5e1">• Captain &amp; First Officer mics</text>
    <text x="${56 + colW}" y="204" font-family="Plus Jakarta Sans, sans-serif" font-size="12.5" fill="#cbd5e1">• Overhead cockpit area mic</text>
    <text x="${56 + colW}" y="228" font-family="Plus Jakarta Sans, sans-serif" font-size="12.5" fill="#cbd5e1">• ATC radio &amp; crew intercom</text>
    <text x="${56 + colW}" y="252" font-family="Plus Jakarta Sans, sans-serif" font-size="12.5" fill="#cbd5e1">• Switches, alarms &amp; engine hum</text>
    <!-- Mini audio bars -->
    <g transform="translate(${56 + colW}, 274)">
      <rect x="0" y="14" width="6" height="16" rx="2" fill="#22d3ee"/>
      <rect x="12" y="6" width="6" height="24" rx="2" fill="#22d3ee"/>
      <rect x="24" y="10" width="6" height="20" rx="2" fill="#22d3ee"/>
      <rect x="36" y="2" width="6" height="28" rx="2" fill="#38bdf8"/>
      <rect x="48" y="12" width="6" height="18" rx="2" fill="#22d3ee"/>
      <rect x="60" y="4" width="6" height="26" rx="2" fill="#38bdf8"/>
      <rect x="72" y="16" width="6" height="14" rx="2" fill="#22d3ee"/>
      <rect x="84" y="8" width="6" height="22" rx="2" fill="#22d3ee"/>
      <rect x="96" y="12" width="6" height="18" rx="2" fill="#22d3ee"/>
      <rect x="108" y="4" width="6" height="26" rx="2" fill="#38bdf8"/>
      <rect x="120" y="14" width="6" height="16" rx="2" fill="#22d3ee"/>
      <rect x="132" y="9" width="6" height="21" rx="2" fill="#22d3ee"/>
      <rect x="144" y="15" width="6" height="15" rx="2" fill="#22d3ee"/>
    </g>
  </svg>`);
}

/**
 * ACT 5 — 37.5 kHz Deep-Sea Underwater Locator Beacon (ULB) Recovery Schematic
 */
export function buildBlackBoxAct5BeaconRecoverySvg(layout: BlackBoxSchematicLayout): string {
  const isPortrait = layout === 'portrait';
  const w = isPortrait ? 590 : 636;
  const h = isPortrait ? 356 : 352;

  return sanitizeSvgMarkup(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">
    <defs>
      <linearGradient id="bb-ocean-depth" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#082f49" stop-opacity="0.72"/>
        <stop offset="55%" stop-color="#06192c" stop-opacity="0.92"/>
        <stop offset="100%" stop-color="#020814" stop-opacity="0.98"/>
      </linearGradient>
    </defs>

    <rect x="6" y="6" width="${w - 12}" height="${h - 12}" rx="16" fill="#070e1a" fill-opacity="0.96" stroke="#1e293b" stroke-width="1.4"/>
    <text x="26" y="34" font-family="IBM Plex Mono, monospace" font-size="11" font-weight="700" fill="#22d3ee" letter-spacing="1.5">UNDERWATER LOCATOR BEACON (ULB) · 37.5 kHz SONAR</text>
    <text x="${w - 26}" y="34" text-anchor="end" font-family="IBM Plex Mono, monospace" font-size="10.5" font-weight="600" fill="#94a3b8">30-DAY BATTERY</text>
    <line x1="26" y1="46" x2="${w - 26}" y2="46" stroke="#1e293b" stroke-width="1"/>

    <!-- Ocean cross-section frame -->
    <rect x="24" y="60" width="${w - 48}" height="202" rx="12" fill="url(#bb-ocean-depth)" stroke="#0e7490" stroke-opacity="0.55" stroke-width="1.2"/>

    <!-- Surface search vessel -->
    <path d="M 110 78 L 194 78 L 184 90 L 118 90 Z" fill="#cbd5e1"/>
    <rect x="134" y="68" width="26" height="10" rx="2" fill="#94a3b8"/>
    <text x="208" y="84" font-family="IBM Plex Mono, monospace" font-size="10" font-weight="700" fill="#e2e8f0">RECOVERY VESSEL · TOWED PINGER LOCATOR</text>

    <!-- Tow cable & hydrophone sled -->
    <path d="M 176 90 Q 222 132, 268 156" fill="none" stroke="#94a3b8" stroke-width="1.6" stroke-dasharray="4 3"/>
    <rect x="264" y="150" width="28" height="11" rx="4" fill="#fbbf24" stroke="#fef3c7" stroke-width="1"/>
    <text x="302" y="159" font-family="IBM Plex Mono, monospace" font-size="9.5" font-weight="700" fill="#fde68a">HYDROPHONE SLED (2–4 km RANGE)</text>

    <!-- Seabed contour -->
    <path d="M 24 238 Q 140 226, 260 236 T ${w - 24} 230 L ${w - 24} 262 L 24 262 Z" fill="#0f172a" stroke="#334155" stroke-width="1"/>

    <!-- International Orange recorder + beacon on seabed -->
    <g transform="translate(${Math.round(w * 0.62)}, 226)">
      <!-- Acoustic ping rings -->
      <circle cx="0" cy="-4" r="24" fill="none" stroke="#22d3ee" stroke-width="1.8" stroke-opacity="0.85"/>
      <circle cx="0" cy="-4" r="46" fill="none" stroke="#22d3ee" stroke-width="1.5" stroke-opacity="0.58" stroke-dasharray="6 4"/>
      <circle cx="0" cy="-4" r="72" fill="none" stroke="#38bdf8" stroke-width="1.2" stroke-opacity="0.34" stroke-dasharray="8 6"/>
      <!-- Orange box + silver ULB -->
      <rect x="-24" y="-8" width="38" height="18" rx="3" fill="#f97316" stroke="#fff7ed" stroke-width="1"/>
      <rect x="12" y="-3" width="16" height="8" rx="3" fill="#e2e8f0" stroke="#22d3ee" stroke-width="1"/>
      <circle cx="28" cy="1" r="2.8" fill="#22d3ee"/>
    </g>

    <!-- Depth scale ruler on left -->
    <line x1="42" y1="78" x2="42" y2="244" stroke="#38bdf8" stroke-width="1.2" stroke-opacity="0.7"/>
    <text x="50" y="88" font-family="IBM Plex Mono, monospace" font-size="9.5" fill="#7dd3fc">0 m</text>
    <text x="50" y="164" font-family="IBM Plex Mono, monospace" font-size="9.5" fill="#7dd3fc">3,000 m</text>
    <text x="50" y="242" font-family="IBM Plex Mono, monospace" font-size="9.5" fill="#7dd3fc">6,000 m</text>

    <!-- Bottom telemetry strip -->
    <g transform="translate(24, 274)">
      <rect x="0" y="0" width="${Math.floor((w - 64) / 3)}" height="54" rx="9" fill="#0d1726" stroke="#22d3ee" stroke-opacity="0.5" stroke-width="1.1"/>
      <text x="12" y="20" font-family="IBM Plex Mono, monospace" font-size="9.5" font-weight="700" fill="#22d3ee">ACTIVATION</text>
      <text x="12" y="40" font-family="Plus Jakarta Sans, sans-serif" font-size="12.5" font-weight="700" fill="#f8fafc">Saltwater Switch</text>

      <rect x="${Math.floor((w - 64) / 3) + 8}" y="0" width="${Math.floor((w - 64) / 3)}" height="54" rx="9" fill="#0d1726" stroke="#38bdf8" stroke-opacity="0.5" stroke-width="1.1"/>
      <text x="${Math.floor((w - 64) / 3) + 20}" y="20" font-family="IBM Plex Mono, monospace" font-size="9.5" font-weight="700" fill="#38bdf8">ACOUSTIC PULSE</text>
      <text x="${Math.floor((w - 64) / 3) + 20}" y="40" font-family="Plus Jakarta Sans, sans-serif" font-size="12.5" font-weight="700" fill="#f8fafc">37.5 kHz · 1/sec</text>

      <rect x="${Math.floor((w - 64) / 3) * 2 + 16}" y="0" width="${Math.floor((w - 64) / 3)}" height="54" rx="9" fill="#0d1726" stroke="#34d399" stroke-opacity="0.5" stroke-width="1.1"/>
      <text x="${Math.floor((w - 64) / 3) * 2 + 28}" y="20" font-family="IBM Plex Mono, monospace" font-size="9.5" font-weight="700" fill="#34d399">ENDURANCE</text>
      <text x="${Math.floor((w - 64) / 3) * 2 + 28}" y="40" font-family="Plus Jakarta Sans, sans-serif" font-size="12.5" font-weight="700" fill="#f8fafc">30+ Days Live</text>
    </g>
  </svg>`);
}

/**
 * ACT 6 — Forensic Lab Reconstruction Pipeline: From Recovered Memory to Safer Aviation
 */
export function buildBlackBoxAct6ReconstructionSvg(layout: BlackBoxSchematicLayout): string {
  const isPortrait = layout === 'portrait';
  const w = isPortrait ? 600 : 1120;
  const h = isPortrait ? 536 : 298;

  const stages = [
    {
      step: '01',
      label: 'STABILIZE & CLEAN',
      title: 'Ultrasonic Bath & Drying',
      detail: 'Saltwater boxes stay submerged in freshwater until cleanroom drying prevents corrosion.',
      color: '#38bdf8',
    },
    {
      step: '02',
      label: 'EXTRACT MEMORY',
      title: 'Direct Board Readout',
      detail: 'Even if the orange outer housing melts, cleanroom technicians read the intact flash chips.',
      color: '#fb923c',
    },
    {
      step: '03',
      label: 'TIME-SYNC',
      title: '3D Flight Reconstruction',
      detail: '1,000+ FDR parameters align millisecond-by-millisecond with CVR cockpit audio.',
      color: '#fbbf24',
    },
    {
      step: '04',
      label: 'PREVENT',
      title: 'Global Safety Directives',
      detail: 'Findings update cockpit checklists, avionics software, and airframe standards worldwide.',
      color: '#34d399',
    },
  ];

  if (isPortrait) {
    return sanitizeSvgMarkup(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">
      <rect x="6" y="6" width="${w - 12}" height="${h - 12}" rx="16" fill="#070e1a" fill-opacity="0.96" stroke="#1e293b" stroke-width="1.4"/>
      <text x="26" y="34" font-family="IBM Plex Mono, monospace" font-size="11" font-weight="700" fill="#34d399" letter-spacing="1.5">FORENSIC LAB PIPELINE · DATA TO SAFETY</text>
      <line x1="26" y1="46" x2="${w - 26}" y2="46" stroke="#1e293b" stroke-width="1"/>
      ${stages
        .map((st, idx) => {
          const y = 66 + idx * 112;
          return `
            <rect x="26" y="${y}" width="${w - 52}" height="96" rx="12" fill="#0d1726" stroke="${st.color}" stroke-opacity="0.58" stroke-width="1.3"/>
            <rect x="42" y="${y + 18}" width="38" height="24" rx="6" fill="${st.color}" fill-opacity="0.2"/>
            <text x="61" y="${y + 34}" text-anchor="middle" font-family="IBM Plex Mono, monospace" font-size="11" font-weight="700" fill="${st.color}">${st.step}</text>
            <text x="92" y="${y + 34}" font-family="IBM Plex Mono, monospace" font-size="10.5" font-weight="700" fill="${st.color}" letter-spacing="1.2">${st.label}</text>
            <text x="42" y="${y + 60}" font-family="Plus Jakarta Sans, sans-serif" font-size="16" font-weight="700" fill="#f8fafc">${st.title}</text>
            <text x="42" y="${y + 82}" font-family="Plus Jakarta Sans, sans-serif" font-size="12" fill="#94a3b8">${st.detail}</text>
          `;
        })
        .join('\n')}
    </svg>`);
  }

  const cardW = 248;
  const gap = 22;
  return sanitizeSvgMarkup(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">
    <rect x="6" y="6" width="${w - 12}" height="${h - 12}" rx="16" fill="#070e1a" fill-opacity="0.96" stroke="#1e293b" stroke-width="1.4"/>
    <text x="28" y="34" font-family="IBM Plex Mono, monospace" font-size="11.5" font-weight="700" fill="#34d399" letter-spacing="1.6">FORENSIC AVIATION LAB · FROM RECOVERED CHIPS TO GLOBAL SAFETY DIRECTIVES</text>
    <text x="${w - 28}" y="34" text-anchor="end" font-family="IBM Plex Mono, monospace" font-size="11" font-weight="600" fill="#94a3b8">NTSB / BEA / ICAO PROTOCOL</text>
    <line x1="28" y1="46" x2="${w - 28}" y2="46" stroke="#1e293b" stroke-width="1"/>

    ${stages
      .map((st, idx) => {
        const x = 30 + idx * (cardW + gap);
        const arrow =
          idx < stages.length - 1
            ? `<line x1="${x + cardW + 3}" y1="168" x2="${x + cardW + gap - 4}" y2="168" stroke="#64748b" stroke-width="2"/><polygon points="${x + cardW + gap - 4},163 ${x + cardW + gap},168 ${x + cardW + gap - 4},173" fill="#64748b"/>`
            : '';
        // Split detail into two clean lines
        const words = st.detail.split(' ');
        const mid = Math.ceil(words.length / 2);
        const line1 = words.slice(0, mid).join(' ');
        const line2 = words.slice(mid).join(' ');
        return `
          <rect x="${x}" y="70" width="${cardW}" height="196" rx="13" fill="#0d1726" stroke="${st.color}" stroke-opacity="0.6" stroke-width="1.3"/>
          <rect x="${x}" y="70" width="${cardW}" height="6" rx="3" fill="${st.color}"/>
          <rect x="${x + 18}" y="94" width="38" height="24" rx="6" fill="${st.color}" fill-opacity="0.2"/>
          <text x="${x + 37}" y="110" text-anchor="middle" font-family="IBM Plex Mono, monospace" font-size="11" font-weight="700" fill="${st.color}">${st.step}</text>
          <text x="${x + 66}" y="110" font-family="IBM Plex Mono, monospace" font-size="10" font-weight="700" fill="${st.color}" letter-spacing="1">${st.label}</text>
          <text x="${x + 18}" y="150" font-family="Plus Jakarta Sans, sans-serif" font-size="16" font-weight="700" fill="#f8fafc">${st.title}</text>
          <text x="${x + 18}" y="184" font-family="Plus Jakarta Sans, sans-serif" font-size="12" fill="#94a3b8">${line1}</text>
          <text x="${x + 18}" y="204" font-family="Plus Jakarta Sans, sans-serif" font-size="12" fill="#94a3b8">${line2}</text>
          <line x1="${x + 18}" y1="234" x2="${x + cardW - 18}" y2="234" stroke="#1e293b" stroke-width="1"/>
          <text x="${x + 18}" y="252" font-family="IBM Plex Mono, monospace" font-size="9.5" font-weight="700" fill="${st.color}">STAGE ${st.step} / 04</text>
          ${arrow}
        `;
      })
      .join('\n')}
  </svg>`);
}
