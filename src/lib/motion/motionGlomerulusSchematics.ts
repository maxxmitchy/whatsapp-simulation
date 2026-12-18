/**
 * Scientifically grounded explanatory vector schematics for the Kidney Glomerulus
 * realism demonstration.
 *
 * CRITICAL SCIENTIFIC BOUNDARY:
 * The NIH 3D Glomerulus FTU mesh (3DPX-023604, v2) depicts gross glomerular morphology.
 * Microscopic and physiological mechanisms — including the three-layer filtration barrier,
 * podocyte foot processes (pedicels) with slit diaphragms, selective size/charge filtration,
 * and the Bowman's space to renal tubule pathway — are rendered exclusively in these
 * separately labelled explanatory schematics and are never misrepresented as resolved
 * geometry inside the 3D mesh.
 */

export type GlomerulusSchematicLayout = 'landscape' | 'portrait';

/**
 * Separate, explicitly labelled explanatory schematic of the three-layer glomerular
 * filtration barrier, podocytes (cell body, primary processes, interdigitating pedicels,
 * filtration slits), and selective filtration (retaining erythrocytes and albumin while
 * passing water, urea, electrolytes, and glucose).
 */
export function buildFiltrationBarrierSchematicSvg(layout: GlomerulusSchematicLayout = 'landscape'): string {
  if (layout === 'portrait') {
    return [
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 820" width="640" height="820">',
      '  <defs>',
      '    <linearGradient id="fbBgP" x1="0" y1="0" x2="0" y2="1">',
      '      <stop offset="0%" stop-color="#0d1726"/>',
      '      <stop offset="100%" stop-color="#09111d"/>',
      '    </linearGradient>',
      '    <linearGradient id="lumenGradP" x1="0" y1="0" x2="0" y2="1">',
      '      <stop offset="0%" stop-color="#4c1922"/>',
      '      <stop offset="100%" stop-color="#35111a"/>',
      '    </linearGradient>',
      '    <linearGradient id="gbmGradP" x1="0" y1="0" x2="1" y2="0">',
      '      <stop offset="0%" stop-color="#387788"/>',
      '      <stop offset="50%" stop-color="#5da2b4"/>',
      '      <stop offset="100%" stop-color="#387788"/>',
      '    </linearGradient>',
      '    <linearGradient id="bowmanGradP" x1="0" y1="0" x2="0" y2="1">',
      '      <stop offset="0%" stop-color="#0c2638"/>',
      '      <stop offset="100%" stop-color="#081a28"/>',
      '    </linearGradient>',
      '  </defs>',
      '  <rect x="0" y="0" width="640" height="820" rx="18" fill="url(#fbBgP)" stroke="#23374f" stroke-width="2"/>',
      '  <rect x="20" y="18" width="600" height="36" rx="8" fill="#13253b" stroke="#3b6e8c" stroke-width="1.2"/>',
      '  <text x="36" y="41" fill="#7cc5d8" font-family="IBM Plex Mono, monospace" font-size="13" font-weight="700">EXPLANATORY SCHEMATIC · SEPARATE FROM NIH 3D MESH</text>',
      '  <text x="24" y="82" fill="#f1f5f9" font-family="Plus Jakarta Sans, sans-serif" font-size="22" font-weight="800">Three-Layer Glomerular Filtration Barrier</text>',
      '  <text x="24" y="106" fill="#94a3b8" font-family="Plus Jakarta Sans, sans-serif" font-size="14" font-weight="500">Microscopic cross-section illustrating endothelium, GBM, podocytes &amp; selective filtration</text>',
      // Upper Cross-Section Diagram
      '  <g transform="translate(24, 126)">',
      '    <rect x="0" y="0" width="592" height="340" rx="14" fill="#0b1422" stroke="#1e3148" stroke-width="1.5"/>',
      // Blood Lumen Zone
      '    <rect x="16" y="16" width="560" height="92" rx="10" fill="url(#lumenGradP)"/>',
      '    <text x="28" y="38" fill="#fda4af" font-family="IBM Plex Mono, monospace" font-size="12" font-weight="700">CAPILLARY LUMEN · BLOOD PLASMA (HIGH PRESSURE)</text>',
      // Red blood cells retained
      '    <ellipse cx="105" cy="72" rx="28" ry="15" fill="#dc2626" stroke="#fca5a5" stroke-width="2"/>',
      '    <ellipse cx="105" cy="72" rx="13" ry="6" fill="#991b1b"/>',
      '    <ellipse cx="220" cy="68" rx="26" ry="14" fill="#dc2626" stroke="#fca5a5" stroke-width="2"/>',
      '    <ellipse cx="220" cy="68" rx="12" ry="5.5" fill="#991b1b"/>',
      // Albumin protein molecules (negatively charged, retained)
      '    <circle cx="342" cy="70" r="14" fill="#d97706" stroke="#fde68a" stroke-width="1.8"/>',
      '    <text x="342" y="75" text-anchor="middle" fill="#fffbeb" font-family="IBM Plex Mono, monospace" font-size="11" font-weight="700">Alb-</text>',
      '    <circle cx="432" cy="68" r="14" fill="#d97706" stroke="#fde68a" stroke-width="1.8"/>',
      '    <text x="432" y="73" text-anchor="middle" fill="#fffbeb" font-family="IBM Plex Mono, monospace" font-size="11" font-weight="700">Alb-</text>',
      // Small solutes in lumen ready to pass
      '    <circle cx="496" cy="66" r="5" fill="#7cc5d8"/>',
      '    <circle cx="524" cy="78" r="4.5" fill="#38bdf8"/>',
      '    <circle cx="546" cy="64" r="4.5" fill="#a7f3d0"/>',
      // Layer 1: Fenestrated Endothelium
      '    <g fill="#e78d91" stroke="#fecdd3" stroke-width="1.2">',
      '      <rect x="16" y="114" width="84" height="24" rx="11"/>',
      '      <rect x="118" y="114" width="90" height="24" rx="11"/>',
      '      <rect x="226" y="114" width="90" height="24" rx="11"/>',
      '      <rect x="334" y="114" width="90" height="24" rx="11"/>',
      '      <rect x="442" y="114" width="134" height="24" rx="11"/>',
      '    </g>',
      '    <rect x="24" y="117" width="322" height="18" rx="6" fill="#231218" opacity="0.92"/>',
      '    <text x="32" y="130" fill="#fecdd3" font-family="IBM Plex Mono, monospace" font-size="10.5" font-weight="800">1. FENESTRATED ENDOTHELIUM (PORES ~70–100 nm)</text>',
      // Layer 2: Glomerular Basement Membrane (GBM)
      '    <rect x="16" y="144" width="560" height="28" rx="6" fill="url(#gbmGradP)" stroke="#bae6fd" stroke-width="1.2"/>',
      '    <text x="28" y="162" fill="#061923" font-family="IBM Plex Mono, monospace" font-size="10.5" font-weight="800">2. GLOMERULAR BASEMENT MEMBRANE (GBM · CHARGE &amp; SIZE BARRIER)</text>',
      // Layer 3: Podocytes & Interdigitating Pedicels
      '    <rect x="16" y="178" width="560" height="146" rx="10" fill="url(#bowmanGradP)"/>',
      // Podocyte Pedicels + Slit Diaphragms
      '    <g fill="#e2e8f0" stroke="#94a3b8" stroke-width="1.2">',
      '      <rect x="30" y="178" width="44" height="32" rx="9"/>',
      '      <rect x="92" y="178" width="44" height="32" rx="9"/>',
      '      <rect x="154" y="178" width="44" height="32" rx="9"/>',
      '      <rect x="216" y="178" width="44" height="32" rx="9"/>',
      '      <rect x="278" y="178" width="44" height="32" rx="9"/>',
      '      <rect x="340" y="178" width="44" height="32" rx="9"/>',
      '      <rect x="402" y="178" width="44" height="32" rx="9"/>',
      '      <rect x="464" y="178" width="44" height="32" rx="9"/>',
      '      <rect x="526" y="178" width="38" height="32" rx="9"/>',
      '    </g>',
      // Slit diaphragm dashed links between pedicels
      '    <g stroke="#38bdf8" stroke-width="2" stroke-dasharray="3 2">',
      '      <line x1="74" y1="194" x2="92" y2="194"/>',
      '      <line x1="136" y1="194" x2="154" y2="194"/>',
      '      <line x1="198" y1="194" x2="216" y2="194"/>',
      '      <line x1="260" y1="194" x2="278" y2="194"/>',
      '      <line x1="322" y1="194" x2="340" y2="194"/>',
      '      <line x1="384" y1="194" x2="402" y2="194"/>',
      '      <line x1="446" y1="194" x2="464" y2="194"/>',
      '      <line x1="508" y1="194" x2="526" y2="194"/>',
      '    </g>',
      // Arching Podocyte Cell Body
      '    <path d="M 114 210 C 120 250, 220 264, 296 264 C 372 264, 468 250, 486 210" fill="none" stroke="#cbd5e1" stroke-width="11" stroke-linecap="round"/>',
      '    <ellipse cx="296" cy="264" rx="54" ry="24" fill="#cbd5e1" stroke="#f8fafc" stroke-width="1.5"/>',
      '    <ellipse cx="296" cy="264" rx="22" ry="11" fill="#475569"/>',
      '    <text x="296" y="268" text-anchor="middle" fill="#f8fafc" font-family="IBM Plex Mono, monospace" font-size="10" font-weight="700">PODOCYTE</text>',
      '    <text x="28" y="308" fill="#7cc5d8" font-family="IBM Plex Mono, monospace" font-size="12" font-weight="700">3. PODOCYTE PEDICELS &amp; FILTRATION SLITS -> BOWMAN’S SPACE</text>',
      // Filtered small solutes descending through slits
      '    <g fill="#7cc5d8">',
      '      <circle cx="83" cy="228" r="4.5"/><circle cx="83" cy="252" r="4"/>',
      '      <circle cx="207" cy="234" r="4.5"/><circle cx="393" cy="232" r="4.5"/>',
      '      <circle cx="517" cy="228" r="4.5"/><circle cx="517" cy="256" r="4"/>',
      '    </g>',
      '    <g fill="#a7f3d0">',
      '      <circle cx="145" cy="240" r="4"/><circle cx="455" cy="244" r="4"/>',
      '    </g>',
      '  </g>',
      // Lower Selective Filtration Comparison Cards
      '  <g transform="translate(24, 484)">',
      '    <rect x="0" y="0" width="286" height="310" rx="14" fill="#19131c" stroke="#7f1d1d" stroke-width="1.6"/>',
      '    <text x="18" y="32" fill="#fca5a5" font-family="IBM Plex Mono, monospace" font-size="13" font-weight="800">RETAINED IN BLOOD</text>',
      '    <text x="18" y="54" fill="#cbd5e1" font-family="Plus Jakarta Sans, sans-serif" font-size="13">Blocked by size &amp; negative charge</text>',
      '    <ellipse cx="52" cy="108" rx="26" ry="14" fill="#dc2626" stroke="#fca5a5" stroke-width="1.8"/>',
      '    <text x="92" y="104" fill="#f8fafc" font-family="Plus Jakarta Sans, sans-serif" font-size="15" font-weight="700">Red Blood Cells</text>',
      '    <text x="92" y="124" fill="#94a3b8" font-family="IBM Plex Mono, monospace" font-size="12">~7,500 nm · Cannot cross</text>',
      '    <circle cx="52" cy="186" r="16" fill="#d97706" stroke="#fde68a" stroke-width="1.8"/>',
      '    <text x="52" y="190" text-anchor="middle" fill="#fffbeb" font-family="IBM Plex Mono, monospace" font-size="11" font-weight="700">Alb-</text>',
      '    <text x="92" y="182" fill="#f8fafc" font-family="Plus Jakarta Sans, sans-serif" font-size="15" font-weight="700">Albumin &amp; Proteins</text>',
      '    <text x="92" y="202" fill="#94a3b8" font-family="IBM Plex Mono, monospace" font-size="12">~7 nm · Repelled by GBM</text>',
      '    <rect x="18" y="238" width="250" height="54" rx="8" fill="#2a161d" stroke="#991b1b" stroke-width="1"/>',
      '    <text x="30" y="261" fill="#fecaca" font-family="Plus Jakarta Sans, sans-serif" font-size="12.5" font-weight="700">Healthy barrier keeps cells &amp;</text>',
      '    <text x="30" y="280" fill="#fecaca" font-family="Plus Jakarta Sans, sans-serif" font-size="12.5" font-weight="700">major plasma proteins in circulation.</text>',
      '    <rect x="306" y="0" width="286" height="310" rx="14" fill="#0c1e2c" stroke="#0e7490" stroke-width="1.6"/>',
      '    <text x="324" y="32" fill="#7cc5d8" font-family="IBM Plex Mono, monospace" font-size="13" font-weight="800">FILTERED TO FILTRATE</text>',
      '    <text x="324" y="54" fill="#cbd5e1" font-family="Plus Jakarta Sans, sans-serif" font-size="13">Passes freely through slit barrier</text>',
      '    <circle cx="348" cy="108" r="9" fill="#38bdf8"/>',
      '    <text x="374" y="104" fill="#f8fafc" font-family="Plus Jakarta Sans, sans-serif" font-size="15" font-weight="700">Water (H₂O)</text>',
      '    <text x="374" y="124" fill="#94a3b8" font-family="IBM Plex Mono, monospace" font-size="12">~0.3 nm · Primary solvent</text>',
      '    <circle cx="348" cy="166" r="8" fill="#a7f3d0"/>',
      '    <text x="374" y="162" fill="#f8fafc" font-family="Plus Jakarta Sans, sans-serif" font-size="15" font-weight="700">Urea &amp; Electrolytes</text>',
      '    <text x="374" y="182" fill="#94a3b8" font-family="IBM Plex Mono, monospace" font-size="12">Na⁺, K⁺, Cl⁻, metabolic waste</text>',
      '    <circle cx="348" cy="220" r="8" fill="#c4b5fd"/>',
      '    <text x="374" y="216" fill="#f8fafc" font-family="Plus Jakarta Sans, sans-serif" font-size="15" font-weight="700">Glucose &amp; Amino Acids</text>',
      '    <text x="374" y="236" fill="#94a3b8" font-family="IBM Plex Mono, monospace" font-size="12">Filtered, later reabsorbed</text>',
      '    <rect x="324" y="254" width="250" height="38" rx="8" fill="#0d2c3f" stroke="#0891b2" stroke-width="1"/>',
      '    <text x="336" y="278" fill="#bae6fd" font-family="IBM Plex Mono, monospace" font-size="11.5" font-weight="700">ENTERS BOWMAN’S SPACE -> TUBULE</text>',
      '  </g>',
      '</svg>',
    ].join('\n');
  }

  // Landscape 16:9 clinical scientific plate (1160 x 500)
  return [
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1160 500" width="1160" height="500">',
    '  <defs>',
    '    <linearGradient id="fbBg" x1="0" y1="0" x2="1" y2="1">',
    '      <stop offset="0%" stop-color="#0d1726"/>',
    '      <stop offset="100%" stop-color="#08101c"/>',
    '    </linearGradient>',
    '    <linearGradient id="lumenGrad" x1="0" y1="0" x2="0" y2="1">',
    '      <stop offset="0%" stop-color="#4e1822"/>',
    '      <stop offset="100%" stop-color="#341019"/>',
    '    </linearGradient>',
    '    <linearGradient id="gbmGrad" x1="0" y1="0" x2="1" y2="0">',
    '      <stop offset="0%" stop-color="#357487"/>',
    '      <stop offset="50%" stop-color="#60a8bc"/>',
    '      <stop offset="100%" stop-color="#357487"/>',
    '    </linearGradient>',
    '    <linearGradient id="bowmanGrad" x1="0" y1="0" x2="0" y2="1">',
    '      <stop offset="0%" stop-color="#0d293c"/>',
    '      <stop offset="100%" stop-color="#071826"/>',
    '    </linearGradient>',
    '  </defs>',
    '  <rect x="0" y="0" width="1160" height="500" rx="18" fill="url(#fbBg)" stroke="#23374f" stroke-width="2"/>',
    // Top Scientific Boundary Banner
    '  <rect x="24" y="20" width="612" height="34" rx="8" fill="#13253b" stroke="#3b6e8c" stroke-width="1.2"/>',
    '  <text x="40" y="42" fill="#7cc5d8" font-family="IBM Plex Mono, monospace" font-size="13" font-weight="700">EXPLANATORY SCHEMATIC · MICROSCOPIC BARRIER (NOT RESOLVED IN 3D MESH)</text>',
    '  <rect x="656" y="20" width="480" height="34" rx="8" fill="#111d2f" stroke="#334155" stroke-width="1.2"/>',
    '  <text x="674" y="42" fill="#cbd5e1" font-family="IBM Plex Mono, monospace" font-size="13" font-weight="700">SELECTIVE FILTRATION · SIZE &amp; CHARGE EXCLUSION</text>',
    // Left Panel: Three-Layer Barrier + Podocytes
    '  <g transform="translate(24, 68)">',
    '    <rect x="0" y="0" width="690" height="408" rx="14" fill="#0a1320" stroke="#1e3148" stroke-width="1.5"/>',
    // Capillary Lumen
    '    <rect x="18" y="18" width="654" height="106" rx="10" fill="url(#lumenGrad)"/>',
    '    <text x="32" y="42" fill="#fda4af" font-family="IBM Plex Mono, monospace" font-size="13" font-weight="700">GLOMERULAR CAPILLARY LUMEN · BLOOD FLOW</text>',
    // Red Blood Cells
    '    <ellipse cx="108" cy="84" rx="34" ry="17" fill="#dc2626" stroke="#fca5a5" stroke-width="2"/>',
    '    <ellipse cx="108" cy="84" rx="16" ry="7" fill="#991b1b"/>',
    '    <text x="108" y="88" text-anchor="middle" fill="#fee2e2" font-family="IBM Plex Mono, monospace" font-size="10" font-weight="700">RBC</text>',
    '    <ellipse cx="222" cy="78" rx="32" ry="16" fill="#dc2626" stroke="#fca5a5" stroke-width="2"/>',
    '    <ellipse cx="222" cy="78" rx="15" ry="6.5" fill="#991b1b"/>',
    // Albumin Proteins (negatively charged)
    '    <circle cx="348" cy="82" r="17" fill="#d97706" stroke="#fde68a" stroke-width="2"/>',
    '    <text x="348" y="86" text-anchor="middle" fill="#fffbeb" font-family="IBM Plex Mono, monospace" font-size="11" font-weight="800">Alb-</text>',
    '    <circle cx="436" cy="76" r="17" fill="#d97706" stroke="#fde68a" stroke-width="2"/>',
    '    <text x="436" y="80" text-anchor="middle" fill="#fffbeb" font-family="IBM Plex Mono, monospace" font-size="11" font-weight="800">Alb-</text>',
    // Small solutes in plasma
    '    <circle cx="510" cy="72" r="5.5" fill="#38bdf8"/>',
    '    <circle cx="536" cy="92" r="5" fill="#a7f3d0"/>',
    '    <circle cx="566" cy="76" r="5.5" fill="#38bdf8"/>',
    '    <circle cx="598" cy="94" r="5" fill="#c4b5fd"/>',
    '    <circle cx="628" cy="76" r="5" fill="#38bdf8"/>',
    // Downward filtration flux arrows through fenestrations
    '    <g stroke="#7cc5d8" stroke-width="2" stroke-linecap="round">',
    '      <line x1="127" y1="124" x2="127" y2="262"/>',
    '      <line x1="347" y1="124" x2="347" y2="262"/>',
    '      <line x1="567" y1="124" x2="567" y2="262"/>',
    '    </g>',
    // Layer 1: Fenestrated Endothelium
    '    <g fill="#e78d91" stroke="#fecdd3" stroke-width="1.3">',
    '      <rect x="18" y="132" width="98" height="28" rx="13"/>',
    '      <rect x="138" y="132" width="96" height="28" rx="13"/>',
    '      <rect x="256" y="132" width="80" height="28" rx="13"/>',
    '      <rect x="358" y="132" width="96" height="28" rx="13"/>',
    '      <rect x="476" y="132" width="80" height="28" rx="13"/>',
    '      <rect x="578" y="132" width="94" height="28" rx="13"/>',
    '    </g>',
    '    <rect x="26" y="135" width="374" height="22" rx="6" fill="#231218" opacity="0.92"/>',
    '    <text x="36" y="150" fill="#fecdd3" font-family="IBM Plex Mono, monospace" font-size="11.5" font-weight="800">1. FENESTRATED ENDOTHELIUM · PORES (~70–100 nm)</text>',
    // Layer 2: Glomerular Basement Membrane
    '    <rect x="18" y="168" width="654" height="32" rx="7" fill="url(#gbmGrad)" stroke="#bae6fd" stroke-width="1.3"/>',
    '    <text x="32" y="189" fill="#061923" font-family="IBM Plex Mono, monospace" font-size="11.5" font-weight="800">2. GLOMERULAR BASEMENT MEMBRANE (GBM · NEGATIVELY CHARGED COLLAGEN IV MATRIX)</text>',
    // Layer 3: Podocytes + Pedicels + Slit Diaphragm + Bowman's Space
    '    <rect x="18" y="208" width="654" height="182" rx="10" fill="url(#bowmanGrad)"/>',
    // Interdigitating podocyte foot processes (pedicels)
    '    <g fill="#e2e8f0" stroke="#94a3b8" stroke-width="1.3">',
    '      <rect x="34" y="208" width="52" height="38" rx="10"/>',
    '      <rect x="106" y="208" width="52" height="38" rx="10"/>',
    '      <rect x="178" y="208" width="52" height="38" rx="10"/>',
    '      <rect x="250" y="208" width="52" height="38" rx="10"/>',
    '      <rect x="322" y="208" width="52" height="38" rx="10"/>',
    '      <rect x="394" y="208" width="52" height="38" rx="10"/>',
    '      <rect x="466" y="208" width="52" height="38" rx="10"/>',
    '      <rect x="538" y="208" width="52" height="38" rx="10"/>',
    '      <rect x="610" y="208" width="46" height="38" rx="10"/>',
    '    </g>',
    // Slit diaphragms spanning filtration slits
    '    <g stroke="#38bdf8" stroke-width="2.5" stroke-dasharray="4 3">',
    '      <line x1="86" y1="227" x2="106" y2="227"/>',
    '      <line x1="158" y1="227" x2="178" y2="227"/>',
    '      <line x1="230" y1="227" x2="250" y2="227"/>',
    '      <line x1="302" y1="227" x2="322" y2="227"/>',
    '      <line x1="374" y1="227" x2="394" y2="227"/>',
    '      <line x1="446" y1="227" x2="466" y2="227"/>',
    '      <line x1="518" y1="227" x2="538" y2="227"/>',
    '      <line x1="590" y1="227" x2="610" y2="227"/>',
    '    </g>',
    // Podocyte Primary Processes & Cell Body
    '    <path d="M 132 246 C 148 302, 245 316, 346 316 C 447 316, 540 302, 564 246" fill="none" stroke="#cbd5e1" stroke-width="13" stroke-linecap="round"/>',
    '    <path d="M 276 246 C 288 286, 318 306, 346 310 C 374 306, 404 286, 420 246" fill="none" stroke="#94a3b8" stroke-width="9" stroke-linecap="round"/>',
    '    <ellipse cx="346" cy="314" rx="68" ry="29" fill="#dbe3ec" stroke="#f8fafc" stroke-width="1.6"/>',
    '    <ellipse cx="346" cy="314" rx="28" ry="13" fill="#475569"/>',
    '    <text x="346" y="318" text-anchor="middle" fill="#f8fafc" font-family="IBM Plex Mono, monospace" font-size="11.5" font-weight="800">PODOCYTE</text>',
    '    <text x="32" y="374" fill="#7cc5d8" font-family="IBM Plex Mono, monospace" font-size="12.5" font-weight="700">3. PODOCYTE PEDICELS &amp; SLIT DIAPHRAGMS (~30–40 nm) -> BOWMAN’S SPACE FILTRATE</text>',
    // Filtered small solutes entering Bowman's space
    '    <g fill="#38bdf8">',
    '      <circle cx="96" cy="272" r="5"/><circle cx="96" cy="304" r="4.5"/><circle cx="96" cy="336" r="4.5"/>',
    '      <circle cx="528" cy="276" r="5"/><circle cx="600" cy="296" r="5"/><circle cx="600" cy="332" r="4.5"/>',
    '    </g>',
    '    <g fill="#a7f3d0">',
    '      <circle cx="168" cy="284" r="4.5"/><circle cx="456" cy="286" r="4.5"/>',
    '    </g>',
    '    <g fill="#c4b5fd">',
    '      <circle cx="240" cy="278" r="4.5"/><circle cx="528" cy="318" r="4.5"/>',
    '    </g>',
    '  </g>',
    // Right Panel: Selective Filtration Comparison
    '  <g transform="translate(734, 68)">',
    // Retained Card
    '    <rect x="0" y="0" width="402" height="194" rx="14" fill="#1a121b" stroke="#991b1b" stroke-width="1.6"/>',
    '    <text x="20" y="32" fill="#fca5a5" font-family="IBM Plex Mono, monospace" font-size="13.5" font-weight="800">RETAINED IN BLOODSTREAM</text>',
    '    <text x="20" y="54" fill="#cbd5e1" font-family="Plus Jakarta Sans, sans-serif" font-size="13.5">Too large or negatively repelled by barrier</text>',
    '    <ellipse cx="56" cy="98" rx="28" ry="14" fill="#dc2626" stroke="#fca5a5" stroke-width="1.8"/>',
    '    <text x="100" y="94" fill="#f8fafc" font-family="Plus Jakarta Sans, sans-serif" font-size="16" font-weight="700">Red Blood Cells (Erythrocytes)</text>',
    '    <text x="100" y="114" fill="#94a3b8" font-family="IBM Plex Mono, monospace" font-size="12">~7,500 nm · Physically blocked</text>',
    '    <circle cx="56" cy="154" r="16" fill="#d97706" stroke="#fde68a" stroke-width="1.8"/>',
    '    <text x="56" y="158" text-anchor="middle" fill="#fffbeb" font-family="IBM Plex Mono, monospace" font-size="11" font-weight="800">Alb-</text>',
    '    <text x="100" y="150" fill="#f8fafc" font-family="Plus Jakarta Sans, sans-serif" font-size="16" font-weight="700">Albumin &amp; Large Proteins</text>',
    '    <text x="100" y="170" fill="#94a3b8" font-family="IBM Plex Mono, monospace" font-size="12">~7 nm · Repelled by GBM &amp; slits</text>',
    // Filtered Card
    '    <rect x="0" y="210" width="402" height="198" rx="14" fill="#0b1f2e" stroke="#0e7490" stroke-width="1.6"/>',
    '    <text x="20" y="242" fill="#7cc5d8" font-family="IBM Plex Mono, monospace" font-size="13.5" font-weight="800">PASSES INTO BOWMAN’S SPACE</text>',
    '    <text x="20" y="264" fill="#cbd5e1" font-family="Plus Jakarta Sans, sans-serif" font-size="13.5">Crosses endothelium, GBM &amp; podocyte slits</text>',
    '    <circle cx="44" cy="298" r="8" fill="#38bdf8"/>',
    '    <text x="68" y="303" fill="#f8fafc" font-family="Plus Jakarta Sans, sans-serif" font-size="15.5" font-weight="700">Water (H₂O) &amp; Electrolytes (Na⁺, K⁺)</text>',
    '    <circle cx="44" cy="336" r="8" fill="#a7f3d0"/>',
    '    <text x="68" y="341" fill="#f8fafc" font-family="Plus Jakarta Sans, sans-serif" font-size="15.5" font-weight="700">Urea &amp; Nitrogenous Wastes</text>',
    '    <circle cx="44" cy="374" r="8" fill="#c4b5fd"/>',
    '    <text x="68" y="379" fill="#f8fafc" font-family="Plus Jakarta Sans, sans-serif" font-size="15.5" font-weight="700">Glucose &amp; Small Amino Acids</text>',
    '  </g>',
    '</svg>',
  ].join('\n');
}

/**
 * Separate, explicitly labelled explanatory process diagram connecting the glomerular
 * filter (Bowman's space) onward into the proximal and renal tubule, keeping the NIH 3D
 * glomerulus strictly as a small spatial anchor rather than substituting for a full nephron.
 */
export function buildFiltratePathSchematicSvg(layout: GlomerulusSchematicLayout = 'landscape'): string {
  if (layout === 'portrait') {
    return [
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 520" width="640" height="520">',
      '  <rect x="0" y="0" width="640" height="520" rx="18" fill="#0b1423" stroke="#223750" stroke-width="2"/>',
      '  <rect x="20" y="18" width="600" height="32" rx="8" fill="#13253b" stroke="#3b6e8c" stroke-width="1.2"/>',
      '  <text x="34" y="39" fill="#7cc5d8" font-family="IBM Plex Mono, monospace" font-size="12.5" font-weight="700">EXPLANATORY PROCESS DIAGRAM · BOWMAN’S SPACE -> RENAL TUBULE</text>',
      // Vertical 3-step physiological pathway
      '  <g transform="translate(28, 72)">',
      '    <rect x="0" y="0" width="584" height="114" rx="12" fill="#102134" stroke="#38bdf8" stroke-width="1.6"/>',
      '    <circle cx="42" cy="57" r="22" fill="#0e7490"/>',
      '    <text x="42" y="63" text-anchor="middle" fill="#f8fafc" font-family="IBM Plex Mono, monospace" font-size="16" font-weight="800">01</text>',
      '    <text x="82" y="42" fill="#f8fafc" font-family="Plus Jakarta Sans, sans-serif" font-size="18" font-weight="800">Bowman’s Capsule &amp; Space</text>',
      '    <text x="82" y="68" fill="#cbd5e1" font-family="Plus Jakarta Sans, sans-serif" font-size="14">Surrounds the capillary tuft and collects cell-free</text>',
      '    <text x="82" y="88" fill="#cbd5e1" font-family="Plus Jakarta Sans, sans-serif" font-size="14">primary filtrate (water, ions, glucose, urea).</text>',
      '    <line x1="292" y1="114" x2="292" y2="146" stroke="#38bdf8" stroke-width="3.5"/>',
      '    <polygon points="292,152 284,138 300,138" fill="#38bdf8"/>',
      '    <rect x="0" y="154" width="584" height="114" rx="12" fill="#102134" stroke="#22d3ee" stroke-width="1.6"/>',
      '    <circle cx="42" cy="211" r="22" fill="#0891b2"/>',
      '    <text x="42" y="217" text-anchor="middle" fill="#f8fafc" font-family="IBM Plex Mono, monospace" font-size="16" font-weight="800">02</text>',
      '    <text x="82" y="196" fill="#f8fafc" font-family="Plus Jakarta Sans, sans-serif" font-size="18" font-weight="800">Proximal Convoluted Tubule</text>',
      '    <text x="82" y="222" fill="#cbd5e1" font-family="Plus Jakarta Sans, sans-serif" font-size="14">Actively reabsorbs glucose, amino acids, and essential</text>',
      '    <text x="82" y="242" fill="#cbd5e1" font-family="Plus Jakarta Sans, sans-serif" font-size="14">water and electrolytes back into peritubular capillaries.</text>',
      '    <line x1="292" y1="268" x2="292" y2="300" stroke="#7cc5d8" stroke-width="3.5"/>',
      '    <polygon points="292,306 284,292 300,292" fill="#7cc5d8"/>',
      '    <rect x="0" y="308" width="584" height="114" rx="12" fill="#102134" stroke="#5eead4" stroke-width="1.6"/>',
      '    <circle cx="42" cy="365" r="22" fill="#0f766e"/>',
      '    <text x="42" y="371" text-anchor="middle" fill="#f8fafc" font-family="IBM Plex Mono, monospace" font-size="16" font-weight="800">03</text>',
      '    <text x="82" y="350" fill="#f8fafc" font-family="Plus Jakarta Sans, sans-serif" font-size="18" font-weight="800">Renal Tubule &amp; Collecting System</text>',
      '    <text x="82" y="376" fill="#cbd5e1" font-family="Plus Jakarta Sans, sans-serif" font-size="14">Fine-tunes fluid balance, electrolytes, and acid-base</text>',
      '    <text x="82" y="396" fill="#cbd5e1" font-family="Plus Jakarta Sans, sans-serif" font-size="14">levels before releasing concentrated waste as urine.</text>',
      '  </g>',
      '</svg>',
    ].join('\n');
  }

  // Landscape schematic panel positioned beside the compact 3D glomerulus spatial anchor (760 x 440)
  return [
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 760 440" width="760" height="440">',
    '  <rect x="0" y="0" width="760" height="440" rx="18" fill="#0b1423" stroke="#223750" stroke-width="2"/>',
    '  <rect x="24" y="20" width="712" height="34" rx="8" fill="#13253b" stroke="#3b6e8c" stroke-width="1.2"/>',
    '  <text x="40" y="42" fill="#7cc5d8" font-family="IBM Plex Mono, monospace" font-size="13" font-weight="700">EXPLANATORY PROCESS DIAGRAM · BOWMAN’S SPACE TO RENAL TUBULE</text>',
    // Schematic flow tube connecting 3 stages horizontally
    '  <path d="M 120 205 C 210 205, 220 205, 290 205 C 380 205, 420 205, 495 205 C 565 205, 595 205, 650 205" fill="none" stroke="#164e63" stroke-width="26" stroke-linecap="round"/>',
    '  <path d="M 120 205 L 650 205" fill="none" stroke="#38bdf8" stroke-width="4" stroke-dasharray="10 8"/>',
    // Stage 1: Bowman's Space
    '  <g transform="translate(24, 82)">',
    '    <rect x="0" y="0" width="218" height="328" rx="14" fill="#0f1f33" stroke="#38bdf8" stroke-width="1.6"/>',
    '    <circle cx="38" cy="38" r="18" fill="#0e7490"/>',
    '    <text x="38" y="43" text-anchor="middle" fill="#f8fafc" font-family="IBM Plex Mono, monospace" font-size="14" font-weight="800">01</text>',
    '    <text x="68" y="34" fill="#7cc5d8" font-family="IBM Plex Mono, monospace" font-size="11.5" font-weight="700">COLLECTION</text>',
    '    <text x="68" y="52" fill="#f8fafc" font-family="Plus Jakarta Sans, sans-serif" font-size="16" font-weight="800">Bowman’s Space</text>',
    // Bowl/capsule icon
    '    <path d="M 48 118 A 60 54 0 1 0 168 118" fill="#0c2f44" stroke="#7cc5d8" stroke-width="3"/>',
    '    <circle cx="108" cy="116" r="24" fill="#7f1d1d" stroke="#e78d91" stroke-width="2.5"/>',
    '    <circle cx="82" cy="154" r="4" fill="#38bdf8"/>',
    '    <circle cx="108" cy="162" r="4" fill="#a7f3d0"/>',
    '    <circle cx="134" cy="154" r="4" fill="#38bdf8"/>',
    '    <text x="18" y="216" fill="#e2e8f0" font-family="Plus Jakarta Sans, sans-serif" font-size="13.5" font-weight="600">Receives cell-free primary</text>',
    '    <text x="18" y="238" fill="#e2e8f0" font-family="Plus Jakarta Sans, sans-serif" font-size="13.5" font-weight="600">filtrate across the capillary</text>',
    '    <text x="18" y="260" fill="#e2e8f0" font-family="Plus Jakarta Sans, sans-serif" font-size="13.5" font-weight="600">tuft filtration barrier.</text>',
    '    <text x="18" y="302" fill="#7cc5d8" font-family="IBM Plex Mono, monospace" font-size="11" font-weight="700">WATER · UREA · GLUCOSE</text>',
    '  </g>',
    // Arrow 1->2
    '  <polygon points="266,246 248,236 248,256" fill="#38bdf8"/>',
    // Stage 2: Proximal Tubule
    '  <g transform="translate(271, 82)">',
    '    <rect x="0" y="0" width="218" height="328" rx="14" fill="#0f1f33" stroke="#22d3ee" stroke-width="1.6"/>',
    '    <circle cx="38" cy="38" r="18" fill="#0891b2"/>',
    '    <text x="38" y="43" text-anchor="middle" fill="#f8fafc" font-family="IBM Plex Mono, monospace" font-size="14" font-weight="800">02</text>',
    '    <text x="68" y="34" fill="#67e8f9" font-family="IBM Plex Mono, monospace" font-size="11.5" font-weight="700">REABSORPTION</text>',
    '    <text x="68" y="52" fill="#f8fafc" font-family="Plus Jakarta Sans, sans-serif" font-size="16" font-weight="800">Proximal Tubule</text>',
    // Winding tubule vector
    '    <path d="M 32 128 C 68 88, 108 168, 144 128 C 162 108, 178 118, 188 134" fill="none" stroke="#22d3ee" stroke-width="14" stroke-linecap="round"/>',
    '    <path d="M 32 128 C 68 88, 108 168, 144 128 C 162 108, 178 118, 188 134" fill="none" stroke="#082f49" stroke-width="6" stroke-linecap="round"/>',
    '    <text x="18" y="216" fill="#e2e8f0" font-family="Plus Jakarta Sans, sans-serif" font-size="13.5" font-weight="600">Reclaims vital glucose,</text>',
    '    <text x="18" y="238" fill="#e2e8f0" font-family="Plus Jakarta Sans, sans-serif" font-size="13.5" font-weight="600">amino acids, water, and</text>',
    '    <text x="18" y="260" fill="#e2e8f0" font-family="Plus Jakarta Sans, sans-serif" font-size="13.5" font-weight="600">ions back into the blood.</text>',
    '    <text x="18" y="302" fill="#67e8f9" font-family="IBM Plex Mono, monospace" font-size="11" font-weight="700">SELECTIVE RECOVERY</text>',
    '  </g>',
    // Arrow 2->3
    '  <polygon points="513,246 495,236 495,256" fill="#5eead4"/>',
    // Stage 3: Renal Tubule Output
    '  <g transform="translate(518, 82)">',
    '    <rect x="0" y="0" width="218" height="328" rx="14" fill="#0f1f33" stroke="#5eead4" stroke-width="1.6"/>',
    '    <circle cx="38" cy="38" r="18" fill="#0f766e"/>',
    '    <text x="38" y="43" text-anchor="middle" fill="#f8fafc" font-family="IBM Plex Mono, monospace" font-size="14" font-weight="800">03</text>',
    '    <text x="68" y="34" fill="#5eead4" font-family="IBM Plex Mono, monospace" font-size="11.5" font-weight="700">REGULATION</text>',
    '    <text x="68" y="52" fill="#f8fafc" font-family="Plus Jakarta Sans, sans-serif" font-size="16" font-weight="800">Renal Tubule</text>',
    // Downstream tubule loop + collecting duct
    '    <path d="M 48 106 L 48 158 C 48 176, 86 176, 86 158 L 86 112 L 154 112 L 154 166" fill="none" stroke="#5eead4" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/>',
    '    <text x="18" y="216" fill="#e2e8f0" font-family="Plus Jakarta Sans, sans-serif" font-size="13.5" font-weight="600">Adjusts final electrolyte</text>',
    '    <text x="18" y="238" fill="#e2e8f0" font-family="Plus Jakarta Sans, sans-serif" font-size="13.5" font-weight="600">and fluid balance; excretes</text>',
    '    <text x="18" y="260" fill="#e2e8f0" font-family="Plus Jakarta Sans, sans-serif" font-size="13.5" font-weight="600">concentrated waste.</text>',
    '    <text x="18" y="302" fill="#5eead4" font-family="IBM Plex Mono, monospace" font-size="11" font-weight="700">HOMEOSTASIS · URINE</text>',
    '  </g>',
    '</svg>',
  ].join('\n');
}
