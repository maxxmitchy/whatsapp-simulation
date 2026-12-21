/**
 * Bespoke prestige editorial vector schematics for Story #21:
 * "The Accidental Discovery: The Drug That Wasn't Supposed to Do That".
 *
 * HISTORICAL & SCIENTIFIC GUARDRAILS:
 * - Explicitly framed as illustrative medical/historical diagrams, never archival records.
 * - Zero fabricated clinical data values, trial numbers, patient names, or brand logos.
 * - Act 4 signal diagram remains clinical, respectful, and non-sexual.
 */

export type EditorialSchematicLayout = 'landscape' | 'portrait';

/**
 * Act 1 — Coronary Vasculature & Angina Oxygen-Demand Schematic.
 * Clean Vox / Nature Video editorial plate explaining how narrowed coronary vessels
 * restrict oxygen-rich blood flow to heart muscle.
 */
export function buildAct1CoronarySchematicSvg(layout: EditorialSchematicLayout = 'landscape'): string {
  if (layout === 'portrait') {
    return [
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 632 450" width="632" height="450">',
      '  <defs>',
      '    <linearGradient id="a1pBg" x1="0" y1="0" x2="0" y2="1">',
      '      <stop offset="0%" stop-color="#0a1626" stop-opacity="0.90"/>',
      '      <stop offset="100%" stop-color="#060f1c" stop-opacity="0.94"/>',
      '    </linearGradient>',
      '    <linearGradient id="a1pWall" x1="0" y1="0" x2="1" y2="0">',
      '      <stop offset="0%" stop-color="#6b2434"/>',
      '      <stop offset="50%" stop-color="#8c2f42"/>',
      '      <stop offset="100%" stop-color="#5b1e2c"/>',
      '    </linearGradient>',
      '  </defs>',
      '  <rect x="1" y="1" width="630" height="448" rx="6" fill="url(#a1pBg)" stroke="#334c69" stroke-width="1.2"/>',
      '  <line x1="24" y1="48" x2="608" y2="48" stroke="#c98a3a" stroke-opacity="0.45" stroke-width="1"/>',
      '  <text x="24" y="34" fill="#e6be82" font-family="IBM Plex Mono, monospace" font-size="13" font-weight="700" letter-spacing="1.6">FIG. 01 · CORONARY BLOOD FLOW · ILLUSTRATIVE DIAGRAM</text>',
      // Vessel cross-section
      '  <g transform="translate(28, 86)">',
      '    <text x="0" y="16" fill="#94a3b8" font-family="IBM Plex Mono, monospace" font-size="12" font-weight="600" letter-spacing="1.2">CORONARY ARTERY CROSS-SECTION</text>',
      '    <path d="M 0 42 L 576 42 L 576 176 L 0 176 Z" fill="#1b1118" stroke="#475569" stroke-width="1"/>',
      // Upper & lower arterial smooth-muscle walls pinching inward in center
      '    <path d="M 0 42 L 576 42 L 576 68 C 430 68, 360 94, 288 94 C 216 94, 146 68, 0 68 Z" fill="url(#a1pWall)"/>',
      '    <path d="M 0 176 L 576 176 L 576 150 C 430 150, 360 124, 288 124 C 216 124, 146 150, 0 150 Z" fill="url(#a1pWall)"/>',
      // Center flow lines
      '    <path d="M 18 109 L 556 109" stroke="#f87171" stroke-width="2.5" stroke-dasharray="10 8" stroke-linecap="round"/>',
      '    <path d="M 18 92 C 130 92, 220 102, 288 102 C 356 102, 446 92, 556 92" fill="none" stroke="#fca5a5" stroke-opacity="0.65" stroke-width="1.4"/>',
      '    <path d="M 18 126 C 130 126, 220 116, 288 116 C 356 116, 446 126, 556 126" fill="none" stroke="#fca5a5" stroke-opacity="0.65" stroke-width="1.4"/>',
      // Caliper annotation on narrowed lumen
      '    <line x1="288" y1="68" x2="288" y2="150" stroke="#e6be82" stroke-width="1.3" stroke-dasharray="3 3"/>',
      '    <circle cx="288" cy="109" r="24" fill="none" stroke="#e6be82" stroke-width="1.4"/>',
      '    <text x="288" y="210" text-anchor="middle" fill="#f8fafc" font-family="Plus Jakarta Sans, sans-serif" font-size="16" font-weight="700">Restricted Oxygen-Rich Blood Flow</text>',
      '    <text x="288" y="232" text-anchor="middle" fill="#94a3b8" font-family="Plus Jakarta Sans, sans-serif" font-size="13.5">Myocardial oxygen demand exceeds coronary supply -> angina chest pain</text>',
      '  </g>',
      // Bottom editorial hypothesis bar
      '  <line x1="24" y1="354" x2="608" y2="354" stroke="#1e3550" stroke-width="1"/>',
      '  <text x="24" y="384" fill="#7dd3fc" font-family="IBM Plex Mono, monospace" font-size="12" font-weight="700" letter-spacing="1.4">ORIGINAL RESEARCH HYPOTHESIS · LATE 1980s</text>',
      '  <text x="24" y="410" fill="#e2e8f0" font-family="Plus Jakarta Sans, sans-serif" font-size="15.5" font-weight="600">Relax vascular smooth muscle to widen coronary blood vessels.</text>',
      '</svg>',
    ].join('\n');
  }

  return [
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 610 388" width="610" height="388">',
    '  <defs>',
    '    <linearGradient id="a1Bg" x1="0" y1="0" x2="1" y2="1">',
    '      <stop offset="0%" stop-color="#091525" stop-opacity="0.90"/>',
    '      <stop offset="100%" stop-color="#060e1a" stop-opacity="0.94"/>',
    '    </linearGradient>',
    '    <linearGradient id="a1Wall" x1="0" y1="0" x2="1" y2="0">',
    '      <stop offset="0%" stop-color="#6b2434"/>',
    '      <stop offset="50%" stop-color="#943347"/>',
    '      <stop offset="100%" stop-color="#5a1e2b"/>',
    '    </linearGradient>',
    '  </defs>',
    '  <rect x="1" y="1" width="608" height="386" rx="6" fill="url(#a1Bg)" stroke="#2e4663" stroke-width="1.2"/>',
    '  <text x="24" y="34" fill="#e6be82" font-family="IBM Plex Mono, monospace" font-size="12.5" font-weight="700" letter-spacing="1.6">FIG. 01 · CORONARY CIRCULATION · ILLUSTRATIVE</text>',
    '  <line x1="24" y1="48" x2="586" y2="48" stroke="#c98a3a" stroke-opacity="0.45" stroke-width="1"/>',
    // Clean geometric vessel cross-section
    '  <g transform="translate(24, 72)">',
    '    <text x="0" y="14" fill="#94a3b8" font-family="IBM Plex Mono, monospace" font-size="11.5" font-weight="600" letter-spacing="1.2">CORONARY ARTERY LUMEN &amp; VASCULAR SMOOTH MUSCLE</text>',
    '    <rect x="0" y="28" width="562" height="142" fill="#170f17" stroke="#334155" stroke-width="1"/>',
    '    <path d="M 0 28 L 562 28 L 562 56 C 422 56, 354 84, 281 84 C 208 84, 140 56, 0 56 Z" fill="url(#a1Wall)"/>',
    '    <path d="M 0 170 L 562 170 L 562 142 C 422 142, 354 114, 281 114 C 208 114, 140 142, 0 142 Z" fill="url(#a1Wall)"/>',
    // Oxygenated blood flow trajectories
    '    <path d="M 16 99 L 542 99" stroke="#f87171" stroke-width="2.4" stroke-dasharray="10 8" stroke-linecap="round"/>',
    '    <path d="M 16 80 C 128 80, 214 91, 281 91 C 348 91, 434 80, 542 80" fill="none" stroke="#fca5a5" stroke-opacity="0.6" stroke-width="1.3"/>',
    '    <path d="M 16 118 C 128 118, 214 107, 281 107 C 348 107, 434 118, 542 118" fill="none" stroke="#fca5a5" stroke-opacity="0.6" stroke-width="1.3"/>',
    '    <polygon points="548,99 536,93 536,105" fill="#f87171"/>',
    // Focal constriction ring & vertical caliper
    '    <circle cx="281" cy="99" r="24" fill="none" stroke="#e6be82" stroke-width="1.5"/>',
    '    <line x1="281" y1="52" x2="281" y2="146" stroke="#e6be82" stroke-opacity="0.7" stroke-width="1.2" stroke-dasharray="3 3"/>',
    '    <text x="14" y="47" fill="#fecdd3" font-family="IBM Plex Mono, monospace" font-size="11" font-weight="700">SMOOTH MUSCLE WALL</text>',
    '    <text x="322" y="103" fill="#fde68a" font-family="IBM Plex Mono, monospace" font-size="11.5" font-weight="700">CONSTRICTED LUMEN</text>',
    '  </g>',
    // Two-column editorial legend
    '  <line x1="24" y1="274" x2="586" y2="274" stroke="#1e3550" stroke-width="1"/>',
    '  <g transform="translate(24, 294)">',
    '    <text x="0" y="14" fill="#fca5a5" font-family="IBM Plex Mono, monospace" font-size="11.5" font-weight="700" letter-spacing="1.2">THE CLINICAL PROBLEM</text>',
    '    <text x="0" y="38" fill="#f8fafc" font-family="Plus Jakarta Sans, sans-serif" font-size="14.5" font-weight="700">Angina Pectoris</text>',
    '    <text x="0" y="60" fill="#cbd5e1" font-family="Plus Jakarta Sans, sans-serif" font-size="13">Chest pain from reduced coronary</text>',
    '    <text x="0" y="78" fill="#cbd5e1" font-family="Plus Jakarta Sans, sans-serif" font-size="13">oxygen supply to heart muscle.</text>',
    '    <line x1="276" y1="0" x2="276" y2="82" stroke="#1e3550" stroke-width="1"/>',
    '    <text x="296" y="14" fill="#7dd3fc" font-family="IBM Plex Mono, monospace" font-size="11.5" font-weight="700" letter-spacing="1.2">THE TARGET GOAL</text>',
    '    <text x="296" y="38" fill="#f8fafc" font-family="Plus Jakarta Sans, sans-serif" font-size="14.5" font-weight="700">Vasodilation</text>',
    '    <text x="296" y="60" fill="#cbd5e1" font-family="Plus Jakarta Sans, sans-serif" font-size="13">Inhibit an enzyme to relax vessel</text>',
    '    <text x="296" y="78" fill="#cbd5e1" font-family="Plus Jakarta Sans, sans-serif" font-size="13">walls and improve blood flow.</text>',
    '  </g>',
    '</svg>',
  ].join('\n');
}

/**
 * Act 2 — Borderless Swiss-Grid Compound Specification Plate (UK-92,480).
 */
export function buildAct2CompoundSpecSvg(layout: EditorialSchematicLayout = 'landscape'): string {
  if (layout === 'portrait') {
    return [
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 632 230" width="632" height="230">',
      '  <line x1="0" y1="2" x2="632" y2="2" stroke="#c98a3a" stroke-width="1.6"/>',
      '  <text x="0" y="32" fill="#e6be82" font-family="IBM Plex Mono, monospace" font-size="13" font-weight="700" letter-spacing="1.6">DEVELOPMENT DESIGNATION</text>',
      '  <text x="0" y="76" fill="#f8fafc" font-family="IBM Plex Mono, monospace" font-size="40" font-weight="800" letter-spacing="1">UK-92,480</text>',
      '  <line x1="0" y1="98" x2="632" y2="98" stroke="#253a54" stroke-width="1"/>',
      '  <text x="0" y="128" fill="#94a3b8" font-family="IBM Plex Mono, monospace" font-size="12" font-weight="700" letter-spacing="1.4">INTENDED INDICATION</text>',
      '  <text x="0" y="152" fill="#e2e8f0" font-family="Plus Jakarta Sans, sans-serif" font-size="16" font-weight="600">Cardiovascular / Angina Research</text>',
      '  <text x="330" y="128" fill="#94a3b8" font-family="IBM Plex Mono, monospace" font-size="12" font-weight="700" letter-spacing="1.4">MECHANISM TARGET</text>',
      '  <text x="330" y="152" fill="#7dd3fc" font-family="Plus Jakarta Sans, sans-serif" font-size="16" font-weight="600">Vascular Signalling Enzyme</text>',
      '  <line x1="0" y1="178" x2="632" y2="178" stroke="#253a54" stroke-width="1"/>',
      '  <text x="0" y="206" fill="#94a3b8" font-family="IBM Plex Mono, monospace" font-size="11.5">ABSTRACT MOLECULAR MODEL · NO FABRICATED CHEMICAL STRUCTURE CLAIM</text>',
      '</svg>',
    ].join('\n');
  }

  return [
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 430 290" width="430" height="290">',
    '  <line x1="0" y1="2" x2="430" y2="2" stroke="#c98a3a" stroke-width="1.6"/>',
    '  <text x="0" y="30" fill="#e6be82" font-family="IBM Plex Mono, monospace" font-size="12.5" font-weight="700" letter-spacing="1.6">DEVELOPMENT CODE</text>',
    '  <text x="0" y="76" fill="#f8fafc" font-family="IBM Plex Mono, monospace" font-size="44" font-weight="800" letter-spacing="0.8">UK-92,480</text>',
    '  <line x1="0" y1="98" x2="430" y2="98" stroke="#233852" stroke-width="1"/>',
    '  <text x="0" y="126" fill="#94a3b8" font-family="IBM Plex Mono, monospace" font-size="11.5" font-weight="700" letter-spacing="1.4">PROGRAMME</text>',
    '  <text x="0" y="150" fill="#f1f5f9" font-family="Plus Jakarta Sans, sans-serif" font-size="17" font-weight="600">Pfizer Cardiovascular Research</text>',
    '  <line x1="0" y1="172" x2="430" y2="172" stroke="#233852" stroke-width="1"/>',
    '  <text x="0" y="200" fill="#94a3b8" font-family="IBM Plex Mono, monospace" font-size="11.5" font-weight="700" letter-spacing="1.4">DESIGNED ACTION</text>',
    '  <text x="0" y="224" fill="#7dd3fc" font-family="Plus Jakarta Sans, sans-serif" font-size="17" font-weight="600">Enzyme involved in blood-vessel chemistry</text>',
    '  <line x1="0" y1="250" x2="430" y2="250" stroke="#233852" stroke-width="1"/>',
    '  <text x="0" y="274" fill="#94a3b8" font-family="IBM Plex Mono, monospace" font-size="11">ILLUSTRATIVE COMPOUND STUDY · LATE 1980s</text>',
    '</svg>',
  ].join('\n');
}

/**
 * Act 3 — Minimalist Archival Programme Timeline Rail (1986 -> Early 1990s).
 * Strictly zero fabricated clinical numbers or records.
 */
export function buildAct3ProgrammeTimelineSvg(layout: EditorialSchematicLayout = 'landscape'): string {
  if (layout === 'portrait') {
    return [
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 632 250" width="632" height="250">',
      '  <rect x="1" y="1" width="630" height="248" rx="6" fill="#091321" fill-opacity="0.88" stroke="#304661" stroke-width="1.2"/>',
      '  <text x="24" y="34" fill="#cbd5e1" font-family="IBM Plex Mono, monospace" font-size="12.5" font-weight="700" letter-spacing="1.6">ARCHIVAL PROGRAMME CHRONOLOGY</text>',
      '  <line x1="24" y1="50" x2="608" y2="50" stroke="#253a54" stroke-width="1"/>',
      '  <line x1="68" y1="118" x2="564" y2="118" stroke="#475569" stroke-width="2"/>',
      '  <line x1="68" y1="118" x2="420" y2="118" stroke="#c98a3a" stroke-width="2.5"/>',
      // Milestone 1: 1986
      '  <circle cx="96" cy="118" r="8" fill="#0b1626" stroke="#cbd5e1" stroke-width="2.5"/>',
      '  <text x="96" y="92" text-anchor="middle" fill="#cbd5e1" font-family="IBM Plex Mono, monospace" font-size="15" font-weight="800">1986</text>',
      '  <text x="96" y="152" text-anchor="middle" fill="#f1f5f9" font-family="Plus Jakarta Sans, sans-serif" font-size="14" font-weight="700">Sildenafil Research</text>',
      '  <text x="96" y="172" text-anchor="middle" fill="#94a3b8" font-family="Plus Jakarta Sans, sans-serif" font-size="13">Cardiovascular focus begins</text>',
      // Milestone 2: Early 1990s
      '  <circle cx="430" cy="118" r="10" fill="#c98a3a" stroke="#fef3c7" stroke-width="2.5"/>',
      '  <text x="430" y="92" text-anchor="middle" fill="#f3c57c" font-family="IBM Plex Mono, monospace" font-size="15" font-weight="800">EARLY 1990s</text>',
      '  <text x="430" y="152" text-anchor="middle" fill="#f8fafc" font-family="Plus Jakarta Sans, sans-serif" font-size="14" font-weight="700">Angina Results Fall Short</text>',
      '  <text x="430" y="172" text-anchor="middle" fill="#cbd5e1" font-family="Plus Jakarta Sans, sans-serif" font-size="13">Expected breakthrough does not arrive</text>',
      '  <text x="24" y="224" fill="#94a3b8" font-family="IBM Plex Mono, monospace" font-size="11">ILLUSTRATIVE CHRONOLOGY · NO FABRICATED CLINICAL RECORDS OR VALUES</text>',
      '</svg>',
    ].join('\n');
  }

  return [
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 670 250" width="670" height="250">',
    '  <rect x="1" y="1" width="668" height="248" rx="6" fill="#08121f" fill-opacity="0.88" stroke="#2d435d" stroke-width="1.2"/>',
    '  <text x="26" y="34" fill="#cbd5e1" font-family="IBM Plex Mono, monospace" font-size="12.5" font-weight="700" letter-spacing="1.6">ARCHIVAL PROGRAMME CHRONOLOGY · ILLUSTRATIVE</text>',
    '  <line x1="26" y1="50" x2="644" y2="50" stroke="#22354e" stroke-width="1"/>',
    '  <line x1="56" y1="122" x2="614" y2="122" stroke="#334155" stroke-width="2"/>',
    '  <line x1="56" y1="122" x2="450" y2="122" stroke="#c98a3a" stroke-width="2.5"/>',
    // 1986
    '  <circle cx="118" cy="122" r="8" fill="#08121f" stroke="#e2e8f0" stroke-width="2.5"/>',
    '  <text x="118" y="96" text-anchor="middle" fill="#e2e8f0" font-family="IBM Plex Mono, monospace" font-size="15" font-weight="800">1986</text>',
    '  <text x="118" y="156" text-anchor="middle" fill="#f8fafc" font-family="Plus Jakarta Sans, sans-serif" font-size="15" font-weight="700">Sildenafil Research Begins</text>',
    '  <text x="118" y="176" text-anchor="middle" fill="#94a3b8" font-family="Plus Jakarta Sans, sans-serif" font-size="13">Targeted as a cardiovascular treatment</text>',
    // Early 1990s
    '  <circle cx="450" cy="122" r="10" fill="#c98a3a" stroke="#fef3c7" stroke-width="2.5"/>',
    '  <text x="450" y="96" text-anchor="middle" fill="#f3c57c" font-family="IBM Plex Mono, monospace" font-size="15" font-weight="800">EARLY 1990s</text>',
    '  <text x="450" y="156" text-anchor="middle" fill="#f8fafc" font-family="Plus Jakarta Sans, sans-serif" font-size="15" font-weight="700">Angina Programme Disappoints</text>',
    '  <text x="450" y="176" text-anchor="middle" fill="#cbd5e1" font-family="Plus Jakarta Sans, sans-serif" font-size="13">Expected heart breakthrough does not arrive</text>',
    '  <text x="26" y="224" fill="#94a3b8" font-family="IBM Plex Mono, monospace" font-size="11">GROUNDED IN PUBLISHED HISTORICAL TIMELINE · NO INVENTED DATA POINTS</text>',
    '</svg>',
  ].join('\n');
}

/**
 * Act 4 — Respectful, Purely Clinical Signal-Inflection Diagram.
 * Strictly clinical, non-sexual, zero humor, zero invented dialogue or patient records.
 */
export function buildAct4ClinicalSignalSvg(layout: EditorialSchematicLayout = 'landscape'): string {
  if (layout === 'portrait') {
    return [
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 632 280" width="632" height="280">',
      '  <rect x="1" y="1" width="630" height="278" rx="6" fill="#081322" fill-opacity="0.90" stroke="#2c435d" stroke-width="1.2"/>',
      '  <text x="24" y="34" fill="#7dd3fc" font-family="IBM Plex Mono, monospace" font-size="12.5" font-weight="700" letter-spacing="1.6">CLINICAL OBSERVATION · EVIDENCE SHIFT</text>',
      '  <line x1="24" y1="50" x2="608" y2="50" stroke="#22354e" stroke-width="1"/>',
      // Three clinical bands
      '  <text x="24" y="88" fill="#94a3b8" font-family="IBM Plex Mono, monospace" font-size="12" font-weight="700">01 · ORIGINAL ENDPOINT</text>',
      '  <text x="24" y="112" fill="#cbd5e1" font-family="Plus Jakarta Sans, sans-serif" font-size="16" font-weight="600">Angina relief did not meet expectations</text>',
      '  <line x1="24" y1="132" x2="608" y2="132" stroke="#1d324a" stroke-width="1"/>',
      '  <text x="24" y="164" fill="#f3c57c" font-family="IBM Plex Mono, monospace" font-size="12" font-weight="700">02 · UNEXPECTED VOLUNTEER REPORT</text>',
      '  <text x="24" y="188" fill="#f8fafc" font-family="Plus Jakarta Sans, sans-serif" font-size="16.5" font-weight="700">Consistent reports of erections in early studies</text>',
      '  <line x1="24" y1="208" x2="608" y2="208" stroke="#1d324a" stroke-width="1"/>',
      '  <text x="24" y="238" fill="#7dd3fc" font-family="IBM Plex Mono, monospace" font-size="12" font-weight="700">03 · SCIENTIFIC RESPONSE</text>',
      '  <text x="24" y="260" fill="#e2e8f0" font-family="Plus Jakarta Sans, sans-serif" font-size="15.5" font-weight="600">Treated as a serious physiological signal worth investigating</text>',
      '</svg>',
    ].join('\n');
  }

  return [
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 510 326" width="510" height="326">',
    '  <rect x="1" y="1" width="508" height="324" rx="6" fill="#081322" fill-opacity="0.90" stroke="#2c435d" stroke-width="1.2"/>',
    '  <text x="24" y="34" fill="#7dd3fc" font-family="IBM Plex Mono, monospace" font-size="12.5" font-weight="700" letter-spacing="1.6">CLINICAL SIGNAL SHIFT · ILLUSTRATIVE</text>',
    '  <line x1="24" y1="50" x2="486" y2="50" stroke="#22354e" stroke-width="1"/>',
    '  <g transform="translate(24, 72)">',
    '    <circle cx="8" cy="14" r="5" fill="#64748b"/>',
    '    <text x="26" y="18" fill="#94a3b8" font-family="IBM Plex Mono, monospace" font-size="11.5" font-weight="700" letter-spacing="1.2">EXPECTED CARDIOVASCULAR ENDPOINT</text>',
    '    <text x="26" y="42" fill="#cbd5e1" font-family="Plus Jakarta Sans, sans-serif" font-size="15" font-weight="600">Limited impact on angina symptoms</text>',
    '    <line x1="8" y1="26" x2="8" y2="86" stroke="#334155" stroke-width="1.5" stroke-dasharray="4 4"/>',
    '    <circle cx="8" cy="96" r="6.5" fill="#c98a3a" stroke="#fef3c7" stroke-width="1.8"/>',
    '    <text x="26" y="100" fill="#f3c57c" font-family="IBM Plex Mono, monospace" font-size="11.5" font-weight="700" letter-spacing="1.2">UNEXPECTED CLINICAL OBSERVATION</text>',
    '    <text x="26" y="124" fill="#f8fafc" font-family="Plus Jakarta Sans, sans-serif" font-size="15.5" font-weight="700">Study volunteers reported erections</text>',
    '    <text x="26" y="144" fill="#cbd5e1" font-family="Plus Jakarta Sans, sans-serif" font-size="13.5">Not an anecdote — a repeatable clinical signal</text>',
    '    <line x1="8" y1="108" x2="8" y2="178" stroke="#38bdf8" stroke-width="1.8"/>',
    '    <circle cx="8" cy="188" r="6.5" fill="#38bdf8" stroke="#e0f2fe" stroke-width="1.8"/>',
    '    <text x="26" y="192" fill="#7dd3fc" font-family="IBM Plex Mono, monospace" font-size="11.5" font-weight="700" letter-spacing="1.2">EVIDENCE-LED SCIENTIFIC INQUIRY</text>',
    '    <text x="26" y="216" fill="#f8fafc" font-family="Plus Jakarta Sans, sans-serif" font-size="15.5" font-weight="700">Researchers examined the underlying biology</text>',
    '  </g>',
    '</svg>',
  ].join('\n');
}

/**
 * Act 5 — PDE5 / cGMP Signalling Pathway Schematic.
 * Nature Video / Vox precision diagram explaining Nitric Oxide -> cGMP -> PDE5 Inhibition.
 */
export function buildAct5Pde5PathwaySchematicSvg(layout: EditorialSchematicLayout = 'landscape'): string {
  if (layout === 'portrait') {
    return [
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 632 410" width="632" height="410">',
      '  <rect x="1" y="1" width="630" height="408" rx="6" fill="#071324" fill-opacity="0.93" stroke="#2c4c6e" stroke-width="1.2"/>',
      '  <text x="24" y="34" fill="#7dd3fc" font-family="IBM Plex Mono, monospace" font-size="12.5" font-weight="700" letter-spacing="1.5">SIMPLIFIED BIOCHEMICAL PATHWAY · PDE5 &amp; cGMP</text>',
      '  <line x1="24" y1="50" x2="608" y2="50" stroke="#1e3c5c" stroke-width="1"/>',
      // Step 1
      '  <g transform="translate(24, 70)">',
      '    <rect x="0" y="0" width="584" height="84" rx="5" fill="#0c1f36" stroke="#38bdf8" stroke-opacity="0.55" stroke-width="1.2"/>',
      '    <text x="18" y="28" fill="#7dd3fc" font-family="IBM Plex Mono, monospace" font-size="12" font-weight="700">01 · NITRIC OXIDE -> cGMP SIGNAL</text>',
      '    <text x="18" y="54" fill="#f8fafc" font-family="Plus Jakarta Sans, sans-serif" font-size="16" font-weight="700">Nitric oxide increases cyclic GMP (cGMP)</text>',
      '    <text x="18" y="74" fill="#cbd5e1" font-family="Plus Jakarta Sans, sans-serif" font-size="13">Signalling molecule triggering smooth-muscle relaxation</text>',
      '  </g>',
      // Step 2: PDE5 Inhibited
      '  <g transform="translate(24, 174)">',
      '    <rect x="0" y="0" width="584" height="92" rx="5" fill="#181220" stroke="#e06c75" stroke-opacity="0.6" stroke-width="1.2"/>',
      '    <text x="18" y="28" fill="#fda4af" font-family="IBM Plex Mono, monospace" font-size="12" font-weight="700">02 · PDE5 ENZYME BREAKDOWN (INHIBITED)</text>',
      '    <text x="18" y="54" fill="#f8fafc" font-family="Plus Jakarta Sans, sans-serif" font-size="16" font-weight="700">Sildenafil blocks PDE5 from breaking down cGMP</text>',
      '    <text x="18" y="76" fill="#cbd5e1" font-family="Plus Jakarta Sans, sans-serif" font-size="13">Breakdown route recedes so active cGMP persists longer</text>',
      '  </g>',
      // Step 3: Preserved Flow
      '  <g transform="translate(24, 286)">',
      '    <rect x="0" y="0" width="584" height="94" rx="5" fill="#0b2434" stroke="#34d399" stroke-opacity="0.65" stroke-width="1.3"/>',
      '    <text x="18" y="28" fill="#6ee7b7" font-family="IBM Plex Mono, monospace" font-size="12" font-weight="700">03 · PRESERVED PHYSIOLOGICAL RESPONSE</text>',
      '    <text x="18" y="54" fill="#f8fafc" font-family="Plus Jakarta Sans, sans-serif" font-size="16.5" font-weight="700">Sustained smooth-muscle relaxation &amp; blood flow</text>',
      '    <text x="18" y="76" fill="#cbd5e1" font-family="Plus Jakarta Sans, sans-serif" font-size="13">Simplified molecular visualisation — not a literal anatomical claim</text>',
      '  </g>',
      '</svg>',
    ].join('\n');
  }

  return [
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 620 426" width="620" height="426">',
    '  <rect x="1" y="1" width="618" height="424" rx="6" fill="#071324" fill-opacity="0.92" stroke="#2c4c6e" stroke-width="1.2"/>',
    '  <text x="24" y="34" fill="#7dd3fc" font-family="IBM Plex Mono, monospace" font-size="12.5" font-weight="700" letter-spacing="1.6">SIMPLIFIED MECHANISM · PDE5 INHIBITION &amp; cGMP</text>',
    '  <line x1="24" y1="50" x2="596" y2="50" stroke="#1e3c5c" stroke-width="1"/>',
    // Stage 1
    '  <g transform="translate(24, 70)">',
    '    <rect x="0" y="0" width="572" height="92" rx="5" fill="#0c1f36" stroke="#38bdf8" stroke-opacity="0.55" stroke-width="1.2"/>',
    '    <text x="18" y="28" fill="#7dd3fc" font-family="IBM Plex Mono, monospace" font-size="12" font-weight="700" letter-spacing="1.2">01 · SIGNALLING CASCADE</text>',
    '    <text x="18" y="54" fill="#f8fafc" font-family="Plus Jakarta Sans, sans-serif" font-size="16.5" font-weight="700">Nitric Oxide Raises Cyclic GMP (cGMP)</text>',
    '    <text x="18" y="76" fill="#cbd5e1" font-family="Plus Jakarta Sans, sans-serif" font-size="13.5">cGMP acts as the intracellular messenger that relaxes vascular smooth muscle.</text>',
    '  </g>',
    // Connector 1->2
    '  <line x1="310" y1="162" x2="310" y2="184" stroke="#38bdf8" stroke-width="2"/>',
    '  <polygon points="310,188 304,178 316,178" fill="#38bdf8"/>',
    // Stage 2
    '  <g transform="translate(24, 190)">',
    '    <rect x="0" y="0" width="572" height="96" rx="5" fill="#181221" stroke="#e06c75" stroke-opacity="0.65" stroke-width="1.2"/>',
    '    <text x="18" y="28" fill="#fda4af" font-family="IBM Plex Mono, monospace" font-size="12" font-weight="700" letter-spacing="1.2">02 · ENZYME INHIBITION</text>',
    '    <text x="18" y="54" fill="#f8fafc" font-family="Plus Jakarta Sans, sans-serif" font-size="16.5" font-weight="700">Sildenafil Inhibits the PDE5 Enzyme</text>',
    '    <text x="18" y="76" fill="#cbd5e1" font-family="Plus Jakarta Sans, sans-serif" font-size="13.5">PDE5 normally degrades cGMP. Inhibiting PDE5 slows that breakdown.</text>',
    '  </g>',
    // Connector 2->3
    '  <line x1="310" y1="286" x2="310" y2="308" stroke="#34d399" stroke-width="2"/>',
    '  <polygon points="310,312 304,302 316,302" fill="#34d399"/>',
    // Stage 3
    '  <g transform="translate(24, 314)">',
    '    <rect x="0" y="0" width="572" height="90" rx="5" fill="#0b2434" stroke="#34d399" stroke-opacity="0.68" stroke-width="1.3"/>',
    '    <text x="18" y="28" fill="#6ee7b7" font-family="IBM Plex Mono, monospace" font-size="12" font-weight="700" letter-spacing="1.2">03 · PRESERVED SIGNAL</text>',
    '    <text x="18" y="54" fill="#f8fafc" font-family="Plus Jakarta Sans, sans-serif" font-size="16.5" font-weight="700">Sustained Smooth-Muscle Relaxation &amp; Blood Flow</text>',
    '    <text x="18" y="76" fill="#cbd5e1" font-family="Plus Jakarta Sans, sans-serif" font-size="13">Simplified scientific visualisation · explanatory model only</text>',
    '  </g>',
    '</svg>',
  ].join('\n');
}

/**
 * Act 6 — Dual-Dossier Research Pivot Diagram flanking the unchanged amber UK-92,480 vial.
 */
export function buildAct6PivotDiagramSvg(layout: EditorialSchematicLayout = 'landscape'): string {
  if (layout === 'portrait') {
    return [
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 632 236" width="632" height="236">',
      '  <g transform="translate(0, 8)">',
      '    <rect x="1" y="1" width="298" height="218" rx="6" fill="#161414" fill-opacity="0.90" stroke="#c98a3a" stroke-opacity="0.6" stroke-width="1.3"/>',
      '    <line x1="18" y1="40" x2="280" y2="40" stroke="#c98a3a" stroke-opacity="0.45" stroke-width="1"/>',
      '    <text x="18" y="28" fill="#e6be82" font-family="IBM Plex Mono, monospace" font-size="11.5" font-weight="700" letter-spacing="1.4">ORIGINAL PROGRAMME</text>',
      '    <text x="18" y="74" fill="#f8fafc" font-family="Plus Jakarta Sans, sans-serif" font-size="18" font-weight="700">Cardiovascular</text>',
      '    <text x="18" y="98" fill="#f8fafc" font-family="Plus Jakarta Sans, sans-serif" font-size="18" font-weight="700">Angina Track</text>',
      '    <text x="18" y="138" fill="#cbd5e1" font-family="Plus Jakarta Sans, sans-serif" font-size="13.5">Developed UK-92,480 to</text>',
      '    <text x="18" y="158" fill="#cbd5e1" font-family="Plus Jakarta Sans, sans-serif" font-size="13.5">relieve coronary chest pain.</text>',
      '    <text x="18" y="198" fill="#e6be82" font-family="IBM Plex Mono, monospace" font-size="11">DOSSIER A · LATE 1980s</text>',
      '  </g>',
      '  <g transform="translate(334, 8)">',
      '    <rect x="1" y="1" width="296" height="218" rx="6" fill="#09172a" fill-opacity="0.92" stroke="#3b82f6" stroke-opacity="0.72" stroke-width="1.4"/>',
      '    <line x1="18" y1="40" x2="278" y2="40" stroke="#3b82f6" stroke-opacity="0.55" stroke-width="1"/>',
      '    <text x="18" y="28" fill="#93c5fd" font-family="IBM Plex Mono, monospace" font-size="11.5" font-weight="700" letter-spacing="1.4">REVISED DIRECTION</text>',
      '    <text x="18" y="74" fill="#f8fafc" font-family="Plus Jakarta Sans, sans-serif" font-size="18" font-weight="700">Erectile Dysfunction</text>',
      '    <text x="18" y="98" fill="#f8fafc" font-family="Plus Jakarta Sans, sans-serif" font-size="18" font-weight="700">Clinical Studies</text>',
      '    <text x="18" y="138" fill="#dbeafe" font-family="Plus Jakarta Sans, sans-serif" font-size="13.5">Same compound — redirected</text>',
      '    <text x="18" y="158" fill="#dbeafe" font-family="Plus Jakarta Sans, sans-serif" font-size="13.5">toward a new clinical question.</text>',
      '    <text x="18" y="198" fill="#93c5fd" font-family="IBM Plex Mono, monospace" font-size="11">DOSSIER B · MID 1990s</text>',
      '  </g>',
      '</svg>',
    ].join('\n');
  }

  return [
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1120 270" width="1120" height="270">',
    // Left archival dossier card (warm tungsten edge)
    '  <g transform="translate(0, 14)">',
    '    <rect x="1" y="1" width="356" height="240" rx="6" fill="#141315" fill-opacity="0.90" stroke="#c98a3a" stroke-opacity="0.62" stroke-width="1.3"/>',
    '    <line x1="22" y1="44" x2="334" y2="44" stroke="#c98a3a" stroke-opacity="0.45" stroke-width="1"/>',
    '    <text x="22" y="30" fill="#e6be82" font-family="IBM Plex Mono, monospace" font-size="12" font-weight="700" letter-spacing="1.5">DOSSIER A · ORIGINAL TARGET</text>',
    '    <text x="22" y="84" fill="#f8fafc" font-family="Plus Jakarta Sans, sans-serif" font-size="22" font-weight="700">Cardiovascular</text>',
    '    <text x="22" y="112" fill="#f8fafc" font-family="Plus Jakarta Sans, sans-serif" font-size="22" font-weight="700">Angina Programme</text>',
    '    <text x="22" y="154" fill="#cbd5e1" font-family="Plus Jakarta Sans, sans-serif" font-size="14.5">Same compound code: UK-92,480</text>',
    '    <text x="22" y="178" fill="#94a3b8" font-family="Plus Jakarta Sans, sans-serif" font-size="13.5">Built to relax coronary blood vessels</text>',
    '    <text x="22" y="220" fill="#e6be82" font-family="IBM Plex Mono, monospace" font-size="11.5">ARCHIVAL TRACK · LATE 1980s</text>',
    '  </g>',
    // Right clinical dossier card (sapphire accent edge)
    '  <g transform="translate(764, 14)">',
    '    <rect x="1" y="1" width="354" height="240" rx="6" fill="#09172b" fill-opacity="0.92" stroke="#3b82f6" stroke-opacity="0.78" stroke-width="1.4"/>',
    '    <line x1="22" y1="44" x2="332" y2="44" stroke="#3b82f6" stroke-opacity="0.55" stroke-width="1"/>',
    '    <text x="22" y="30" fill="#93c5fd" font-family="IBM Plex Mono, monospace" font-size="12" font-weight="700" letter-spacing="1.5">DOSSIER B · CLINICAL PIVOT</text>',
    '    <text x="22" y="84" fill="#f8fafc" font-family="Plus Jakarta Sans, sans-serif" font-size="22" font-weight="700">Erectile Dysfunction</text>',
    '    <text x="22" y="112" fill="#f8fafc" font-family="Plus Jakarta Sans, sans-serif" font-size="22" font-weight="700">Research Programme</text>',
    '    <text x="22" y="154" fill="#dbeafe" font-family="Plus Jakarta Sans, sans-serif" font-size="14.5">Unchanged molecule: sildenafil</text>',
    '    <text x="22" y="178" fill="#93c5fd" font-family="Plus Jakarta Sans, sans-serif" font-size="13.5">New clinical trials follow the biology</text>',
    '    <text x="22" y="220" fill="#60a5fa" font-family="IBM Plex Mono, monospace" font-size="11.5">NEW INDICATION · MID 1990s</text>',
    '  </g>',
    '</svg>',
  ].join('\n');
}

export function buildAct6LeftDossierSvg(): string {
  return [
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 250" width="360" height="250">',
    '  <rect x="1" y="1" width="358" height="248" rx="6" fill="#141315" fill-opacity="0.90" stroke="#c98a3a" stroke-opacity="0.62" stroke-width="1.3"/>',
    '  <line x1="22" y1="44" x2="338" y2="44" stroke="#c98a3a" stroke-opacity="0.45" stroke-width="1"/>',
    '  <text x="22" y="30" fill="#e6be82" font-family="IBM Plex Mono, monospace" font-size="12" font-weight="700" letter-spacing="1.5">DOSSIER A · ORIGINAL TARGET</text>',
    '  <text x="22" y="84" fill="#f8fafc" font-family="Plus Jakarta Sans, sans-serif" font-size="22" font-weight="700">Cardiovascular</text>',
    '  <text x="22" y="112" fill="#f8fafc" font-family="Plus Jakarta Sans, sans-serif" font-size="22" font-weight="700">Angina Programme</text>',
    '  <text x="22" y="156" fill="#cbd5e1" font-family="Plus Jakarta Sans, sans-serif" font-size="14.5">Compound code: UK-92,480</text>',
    '  <text x="22" y="180" fill="#94a3b8" font-family="Plus Jakarta Sans, sans-serif" font-size="13.5">Designed to relax coronary vessels</text>',
    '  <text x="22" y="222" fill="#e6be82" font-family="IBM Plex Mono, monospace" font-size="11.5">ARCHIVAL TRACK · LATE 1980s</text>',
    '</svg>',
  ].join('\n');
}

export function buildAct6RightDossierSvg(): string {
  return [
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 250" width="360" height="250">',
    '  <rect x="1" y="1" width="358" height="248" rx="6" fill="#09172b" fill-opacity="0.92" stroke="#3b82f6" stroke-opacity="0.78" stroke-width="1.4"/>',
    '  <line x1="22" y1="44" x2="338" y2="44" stroke="#3b82f6" stroke-opacity="0.55" stroke-width="1"/>',
    '  <text x="22" y="30" fill="#93c5fd" font-family="IBM Plex Mono, monospace" font-size="12" font-weight="700" letter-spacing="1.5">DOSSIER B · CLINICAL PIVOT</text>',
    '  <text x="22" y="84" fill="#f8fafc" font-family="Plus Jakarta Sans, sans-serif" font-size="22" font-weight="700">Erectile Dysfunction</text>',
    '  <text x="22" y="112" fill="#f8fafc" font-family="Plus Jakarta Sans, sans-serif" font-size="22" font-weight="700">Clinical Studies</text>',
    '  <text x="22" y="156" fill="#dbeafe" font-family="Plus Jakarta Sans, sans-serif" font-size="14.5">Unchanged molecule: sildenafil</text>',
    '  <text x="22" y="180" fill="#93c5fd" font-family="Plus Jakarta Sans, sans-serif" font-size="13.5">Same compound · new clinical question</text>',
    '  <text x="22" y="222" fill="#60a5fa" font-family="IBM Plex Mono, monospace" font-size="11.5">REVISED INDICATION · MID 1990s</text>',
    '</svg>',
  ].join('\n');
}

/**
 * Act 7 — Museum-Grade Regulatory Provenance & Approval Plate (27 March 1998).
 * Strictly restrained evidence citations without invented document text or brand logos.
 */
export function buildAct7ApprovalProvenanceSvg(layout: EditorialSchematicLayout = 'landscape'): string {
  if (layout === 'portrait') {
    return [
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 632 320" width="632" height="320">',
      '  <rect x="1" y="1" width="630" height="318" rx="6" fill="#07101e" fill-opacity="0.92" stroke="#284569" stroke-width="1.2"/>',
      '  <text x="26" y="36" fill="#60a5fa" font-family="IBM Plex Mono, monospace" font-size="12.5" font-weight="700" letter-spacing="1.8">REGULATORY MILESTONE · UNITED STATES FDA</text>',
      '  <line x1="26" y1="52" x2="606" y2="52" stroke="#2563eb" stroke-opacity="0.55" stroke-width="1"/>',
      '  <text x="26" y="114" fill="#f8fafc" font-family="Playfair Display, Georgia, serif" font-size="52" font-weight="700">27 March 1998</text>',
      '  <text x="26" y="148" fill="#cbd5e1" font-family="Plus Jakarta Sans, sans-serif" font-size="16" font-weight="500">FDA approves sildenafil citrate under NDA 20-895</text>',
      '  <line x1="26" y1="176" x2="606" y2="176" stroke="#1e3550" stroke-width="1"/>',
      '  <text x="26" y="208" fill="#93c5fd" font-family="IBM Plex Mono, monospace" font-size="12" font-weight="700">CLINICAL EVIDENCE</text>',
      '  <text x="26" y="232" fill="#e2e8f0" font-family="Plus Jakarta Sans, sans-serif" font-size="14.5">1998 New England Journal of Medicine clinical trial</text>',
      '  <text x="26" y="266" fill="#93c5fd" font-family="IBM Plex Mono, monospace" font-size="12" font-weight="700">EUROPEAN AUTHORISATION</text>',
      '  <text x="26" y="290" fill="#e2e8f0" font-family="Plus Jakarta Sans, sans-serif" font-size="14.5">European Medicines Agency authorisation followed later in 1998</text>',
      '</svg>',
    ].join('\n');
  }

  return [
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 880 284" width="880" height="284">',
    '  <rect x="1" y="1" width="878" height="282" rx="6" fill="#07101e" fill-opacity="0.92" stroke="#284569" stroke-width="1.2"/>',
    '  <text x="34" y="38" fill="#60a5fa" font-family="IBM Plex Mono, monospace" font-size="13" font-weight="700" letter-spacing="1.8">REGULATORY APPROVAL &amp; HISTORICAL PROVENANCE</text>',
    '  <line x1="34" y1="54" x2="846" y2="54" stroke="#2563eb" stroke-opacity="0.55" stroke-width="1"/>',
    '  <text x="34" y="124" fill="#f8fafc" font-family="Playfair Display, Georgia, serif" font-size="60" font-weight="700">27 March 1998</text>',
    '  <text x="34" y="158" fill="#cbd5e1" font-family="Plus Jakarta Sans, sans-serif" font-size="17" font-weight="500">United States FDA approves sildenafil — known around the world as Viagra</text>',
    '  <line x1="34" y1="186" x2="846" y2="186" stroke="#1e3550" stroke-width="1"/>',
    // Three provenance columns
    '  <text x="34" y="216" fill="#93c5fd" font-family="IBM Plex Mono, monospace" font-size="11.5" font-weight="700" letter-spacing="1.2">FDA REVIEW</text>',
    '  <text x="34" y="242" fill="#e2e8f0" font-family="Plus Jakarta Sans, sans-serif" font-size="14.5" font-weight="600">NDA 20-895 · Regulatory Approval</text>',
    '  <line x1="306" y1="200" x2="306" y2="254" stroke="#1e3550" stroke-width="1"/>',
    '  <text x="328" y="216" fill="#93c5fd" font-family="IBM Plex Mono, monospace" font-size="11.5" font-weight="700" letter-spacing="1.2">PEER-REVIEWED TRIAL</text>',
    '  <text x="328" y="242" fill="#e2e8f0" font-family="Plus Jakarta Sans, sans-serif" font-size="14.5" font-weight="600">1998 New England Journal of Medicine</text>',
    '  <line x1="628" y1="200" x2="628" y2="254" stroke="#1e3550" stroke-width="1"/>',
    '  <text x="650" y="216" fill="#93c5fd" font-family="IBM Plex Mono, monospace" font-size="11.5" font-weight="700" letter-spacing="1.2">EUROPE</text>',
    '  <text x="650" y="242" fill="#e2e8f0" font-family="Plus Jakarta Sans, sans-serif" font-size="14.5" font-weight="600">EMA Authorisation · 1998</text>',
    '</svg>',
  ].join('\n');
}
