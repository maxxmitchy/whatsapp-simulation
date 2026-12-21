/**
 * Bespoke dual-format (landscape 16:9 / portrait 9:16) sanitized SVG schematics for
 * Story #12 ("How Electricity Reaches Your Socket" — Electrical Grid Infrastructure).
 * Every schematic uses crisp engineering hairlines, obsidian translucent telemetry panels,
 * calibrated High-Voltage Amber / Telemetry Cyan / Balanced Emerald / Thermal Crimson
 * color semantics, tabular monospace numerals, and zero scripts or foreignObject tags.
 */

export type PowerGridSchematicLayout = 'landscape' | 'portrait';

const FONT_SANS = "'Plus Jakarta Sans', 'DM Sans', system-ui, sans-serif";
const FONT_MONO = "'IBM Plex Mono', ui-monospace, monospace";

/**
 * ACT 1 — End-to-End 5-Stage Power Grid Journey (Behind the Wall Switch)
 */
export function buildPowerAct1SwitchToGridSvg(layout: PowerGridSchematicLayout): string {
  if (layout === 'portrait') {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 590 340" width="590" height="340">
  <rect x="8" y="8" width="574" height="324" rx="14" fill="#09101e" fill-opacity="0.92" stroke="#334155" stroke-width="1.4"/>
  <text x="28" y="38" fill="#facc15" font-family="${FONT_MONO}" font-size="11.5" font-weight="700" letter-spacing="1.6">THE GRID BEHIND ONE LIGHT SWITCH</text>
  <text x="562" y="38" text-anchor="end" fill="#94a3b8" font-family="${FONT_MONO}" font-size="11">5 CONNECTED STAGES</text>
  <line x1="28" y1="50" x2="562" y2="50" stroke="#1e293b" stroke-width="1"/>

  <!-- Row 1: Generation -> Step-Up -> Substation -->
  <rect x="28" y="68" width="164" height="86" rx="10" fill="#131c30" stroke="#38bdf8" stroke-width="1.4"/>
  <text x="44" y="92" fill="#38bdf8" font-family="${FONT_MONO}" font-size="10.5" font-weight="700">01 · STATION</text>
  <text x="44" y="116" fill="#f8fafc" font-family="${FONT_SANS}" font-size="15" font-weight="700">Power Generation</text>
  <text x="44" y="138" fill="#94a3b8" font-family="${FONT_MONO}" font-size="11">~11–25 kV AC</text>

  <line x1="196" y1="111" x2="210" y2="111" stroke="#facc15" stroke-width="2.2"/>
  <rect x="214" y="68" width="162" height="86" rx="10" fill="#1c1810" stroke="#facc15" stroke-width="1.5"/>
  <text x="230" y="92" fill="#facc15" font-family="${FONT_MONO}" font-size="10.5" font-weight="700">02 · STEP-UP</text>
  <text x="230" y="116" fill="#f8fafc" font-family="${FONT_SANS}" font-size="15" font-weight="700">High-Voltage Grid</text>
  <text x="230" y="138" fill="#fde047" font-family="${FONT_MONO}" font-size="11">132–400 kV Lines</text>

  <line x1="380" y1="111" x2="394" y2="111" stroke="#38bdf8" stroke-width="2.2"/>
  <rect x="398" y="68" width="164" height="86" rx="10" fill="#101d2c" stroke="#38bdf8" stroke-width="1.4"/>
  <text x="414" y="92" fill="#38bdf8" font-family="${FONT_MONO}" font-size="10.5" font-weight="700">03 · SUBSTATION</text>
  <text x="414" y="116" fill="#f8fafc" font-family="${FONT_SANS}" font-size="15" font-weight="700">Regional Step-Down</text>
  <text x="414" y="138" fill="#94a3b8" font-family="${FONT_MONO}" font-size="11">11–33 kV Feeders</text>

  <!-- Connector down -->
  <line x1="480" y1="154" x2="480" y2="176" stroke="#14b8a6" stroke-width="2"/>
  <line x1="480" y1="176" x2="152" y2="176" stroke="#14b8a6" stroke-width="2"/>
  <line x1="152" y1="176" x2="152" y2="192" stroke="#14b8a6" stroke-width="2"/>

  <!-- Row 2: Street Transformer -> Meter & Socket -->
  <rect x="28" y="192" width="252" height="86" rx="10" fill="#0d2226" stroke="#14b8a6" stroke-width="1.5"/>
  <text x="46" y="216" fill="#2dd4bf" font-family="${FONT_MONO}" font-size="10.5" font-weight="700">04 · LOCAL TRANSFORMER</text>
  <text x="46" y="240" fill="#f8fafc" font-family="${FONT_SANS}" font-size="15.5" font-weight="700">Street Distribution</text>
  <text x="46" y="262" fill="#99f6e4" font-family="${FONT_MONO}" font-size="11">230 V / 120 V Domestic</text>

  <line x1="284" y1="235" x2="306" y2="235" stroke="#10b981" stroke-width="2.4"/>
  <polygon points="306,230 315,235 306,240" fill="#10b981"/>

  <rect x="318" y="192" width="244" height="86" rx="10" fill="#0d261f" stroke="#10b981" stroke-width="1.6"/>
  <text x="336" y="216" fill="#34d399" font-family="${FONT_MONO}" font-size="10.5" font-weight="700">05 · YOUR HOME</text>
  <text x="336" y="240" fill="#f8fafc" font-family="${FONT_SANS}" font-size="15.5" font-weight="700">Meter, Panel &amp; Socket</text>
  <text x="336" y="262" fill="#a7f3d0" font-family="${FONT_MONO}" font-size="11">Protected Wall Outlet</text>

  <text x="295" y="310" text-anchor="middle" fill="#cbd5e1" font-family="${FONT_MONO}" font-size="11.5">POWER GENERATED KILOMETRES AWAY ARRIVES IN MILLISECONDS</text>
</svg>`;
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 820 326" width="820" height="326">
  <rect x="8" y="8" width="804" height="310" rx="14" fill="#09101e" fill-opacity="0.92" stroke="#334155" stroke-width="1.4"/>
  <text x="28" y="38" fill="#facc15" font-family="${FONT_MONO}" font-size="12" font-weight="700" letter-spacing="1.6">THE INFRASTRUCTURE CHAIN BEHIND ONE WALL SWITCH</text>
  <text x="792" y="38" text-anchor="end" fill="#94a3b8" font-family="${FONT_MONO}" font-size="11">END-TO-END POWER PATH</text>
  <line x1="28" y1="50" x2="792" y2="50" stroke="#1e293b" stroke-width="1"/>

  <!-- 5-Stage Horizontal Energy Corridor -->
  <rect x="28" y="76" width="134" height="162" rx="10" fill="#131c30" stroke="#38bdf8" stroke-width="1.4"/>
  <text x="42" y="102" fill="#38bdf8" font-family="${FONT_MONO}" font-size="10" font-weight="700">STAGE 01</text>
  <text x="42" y="128" fill="#f8fafc" font-family="${FONT_SANS}" font-size="15" font-weight="700">Power</text>
  <text x="42" y="148" fill="#f8fafc" font-family="${FONT_SANS}" font-size="15" font-weight="700">Station</text>
  <line x1="42" y1="164" x2="148" y2="164" stroke="#1e293b" stroke-width="1"/>
  <text x="42" y="188" fill="#94a3b8" font-family="${FONT_SANS}" font-size="11.5">Turbines &amp;</text>
  <text x="42" y="205" fill="#94a3b8" font-family="${FONT_SANS}" font-size="11.5">generators</text>
  <text x="42" y="226" fill="#7dd3fc" font-family="${FONT_MONO}" font-size="10.5" font-weight="700">~11–25 kV</text>

  <line x1="165" y1="156" x2="180" y2="156" stroke="#facc15" stroke-width="2.2"/>
  <polygon points="180,151 188,156 180,161" fill="#facc15"/>

  <rect x="190" y="76" width="134" height="162" rx="10" fill="#1d180e" stroke="#facc15" stroke-width="1.6"/>
  <text x="204" y="102" fill="#facc15" font-family="${FONT_MONO}" font-size="10" font-weight="700">STAGE 02</text>
  <text x="204" y="128" fill="#f8fafc" font-family="${FONT_SANS}" font-size="15" font-weight="700">Step-Up</text>
  <text x="204" y="148" fill="#f8fafc" font-family="${FONT_SANS}" font-size="15" font-weight="700">Transmission</text>
  <line x1="204" y1="164" x2="310" y2="164" stroke="#3f3210" stroke-width="1"/>
  <text x="204" y="188" fill="#cbd5e1" font-family="${FONT_SANS}" font-size="11.5">Long-distance</text>
  <text x="204" y="205" fill="#cbd5e1" font-family="${FONT_SANS}" font-size="11.5">low-loss grid</text>
  <text x="204" y="226" fill="#fde047" font-family="${FONT_MONO}" font-size="10.5" font-weight="700">132–400 kV</text>

  <line x1="327" y1="156" x2="342" y2="156" stroke="#38bdf8" stroke-width="2.2"/>
  <polygon points="342,151 350,156 342,161" fill="#38bdf8"/>

  <rect x="352" y="76" width="134" height="162" rx="10" fill="#101d2c" stroke="#38bdf8" stroke-width="1.4"/>
  <text x="366" y="102" fill="#38bdf8" font-family="${FONT_MONO}" font-size="10" font-weight="700">STAGE 03</text>
  <text x="366" y="128" fill="#f8fafc" font-family="${FONT_SANS}" font-size="15" font-weight="700">Regional</text>
  <text x="366" y="148" fill="#f8fafc" font-family="${FONT_SANS}" font-size="15" font-weight="700">Substation</text>
  <line x1="366" y1="164" x2="472" y2="164" stroke="#1e293b" stroke-width="1"/>
  <text x="366" y="188" fill="#94a3b8" font-family="${FONT_SANS}" font-size="11.5">Steps voltage</text>
  <text x="366" y="205" fill="#94a3b8" font-family="${FONT_SANS}" font-size="11.5">for districts</text>
  <text x="366" y="226" fill="#7dd3fc" font-family="${FONT_MONO}" font-size="10.5" font-weight="700">11–33 kV</text>

  <line x1="489" y1="156" x2="504" y2="156" stroke="#14b8a6" stroke-width="2.2"/>
  <polygon points="504,151 512,156 504,161" fill="#14b8a6"/>

  <rect x="514" y="76" width="134" height="162" rx="10" fill="#0d2226" stroke="#14b8a6" stroke-width="1.5"/>
  <text x="528" y="102" fill="#2dd4bf" font-family="${FONT_MONO}" font-size="10" font-weight="700">STAGE 04</text>
  <text x="528" y="128" fill="#f8fafc" font-family="${FONT_SANS}" font-size="15" font-weight="700">Local Street</text>
  <text x="528" y="148" fill="#f8fafc" font-family="${FONT_SANS}" font-size="15" font-weight="700">Transformer</text>
  <line x1="528" y1="164" x2="634" y2="164" stroke="#134e4a" stroke-width="1"/>
  <text x="528" y="188" fill="#cbd5e1" font-family="${FONT_SANS}" font-size="11.5">Neighborhood</text>
  <text x="528" y="205" fill="#cbd5e1" font-family="${FONT_SANS}" font-size="11.5">service lines</text>
  <text x="528" y="226" fill="#5eead4" font-family="${FONT_MONO}" font-size="10.5" font-weight="700">230 / 120 V</text>

  <line x1="651" y1="156" x2="666" y2="156" stroke="#10b981" stroke-width="2.2"/>
  <polygon points="666,151 674,156 666,161" fill="#10b981"/>

  <rect x="676" y="76" width="116" height="162" rx="10" fill="#0d261f" stroke="#10b981" stroke-width="1.6"/>
  <text x="688" y="102" fill="#34d399" font-family="${FONT_MONO}" font-size="10" font-weight="700">STAGE 05</text>
  <text x="688" y="128" fill="#f8fafc" font-family="${FONT_SANS}" font-size="15" font-weight="700">Meter &amp;</text>
  <text x="688" y="148" fill="#f8fafc" font-family="${FONT_SANS}" font-size="15" font-weight="700">Socket</text>
  <line x1="688" y1="164" x2="780" y2="164" stroke="#065f46" stroke-width="1"/>
  <text x="688" y="188" fill="#cbd5e1" font-family="${FONT_SANS}" font-size="11.5">Breakers &amp;</text>
  <text x="688" y="205" fill="#cbd5e1" font-family="${FONT_SANS}" font-size="11.5">home wiring</text>
  <text x="688" y="226" fill="#6ee7b7" font-family="${FONT_MONO}" font-size="10.5" font-weight="700">WALL OUTLET</text>

  <!-- Footer -->
  <rect x="28" y="258" width="764" height="38" rx="8" fill="#0f172a" stroke="#1e293b" stroke-width="1"/>
  <text x="410" y="282" text-anchor="middle" fill="#e2e8f0" font-family="${FONT_MONO}" font-size="11.5" font-weight="600">ONE CONTINUOUS SYNCHRONIZED MACHINE CONNECTING GENERATORS TO YOUR WALL</text>
</svg>`;
}

/**
 * ACT 2 — Multi-Source Power Station Generation & Synchronous Grid Entry
 */
export function buildPowerAct2GenerationMixSvg(layout: PowerGridSchematicLayout): string {
  if (layout === 'portrait') {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 590 320" width="590" height="320">
  <rect x="8" y="8" width="574" height="304" rx="14" fill="#0a1220" fill-opacity="0.93" stroke="#1e3a5f" stroke-width="1.5"/>
  <text x="28" y="38" fill="#38bdf8" font-family="${FONT_MONO}" font-size="11.5" font-weight="700" letter-spacing="1.6">STAGE 01 · ELECTRICAL GENERATION</text>
  <text x="562" y="38" text-anchor="end" fill="#facc15" font-family="${FONT_MONO}" font-size="11">50 / 60 Hz GRID BUS</text>
  <line x1="28" y1="50" x2="562" y2="50" stroke="#1e293b" stroke-width="1"/>

  <!-- 4 Energy Sources on left -->
  <rect x="28" y="68" width="184" height="44" rx="8" fill="#111e33" stroke="#38bdf8" stroke-width="1.2"/>
  <text x="44" y="95" fill="#f8fafc" font-family="${FONT_SANS}" font-size="13.5" font-weight="700">Hydro &amp; Wind Turbines</text>

  <rect x="28" y="122" width="184" height="44" rx="8" fill="#1a1810" stroke="#facc15" stroke-width="1.2"/>
  <text x="44" y="149" fill="#f8fafc" font-family="${FONT_SANS}" font-size="13.5" font-weight="700">Solar Photovoltaics</text>

  <rect x="28" y="176" width="184" height="44" rx="8" fill="#1b1518" stroke="#f59e0b" stroke-width="1.2"/>
  <text x="44" y="203" fill="#f8fafc" font-family="${FONT_SANS}" font-size="13.5" font-weight="700">Thermal &amp; Nuclear</text>

  <rect x="28" y="230" width="184" height="44" rx="8" fill="#0e2220" stroke="#10b981" stroke-width="1.2"/>
  <text x="44" y="257" fill="#f8fafc" font-family="${FONT_SANS}" font-size="13.5" font-weight="700">Grid Battery Storage</text>

  <!-- Feed lines into Generator Bus -->
  <line x1="212" y1="90" x2="262" y2="170" stroke="#38bdf8" stroke-width="1.8"/>
  <line x1="212" y1="144" x2="262" y2="170" stroke="#facc15" stroke-width="1.8"/>
  <line x1="212" y1="198" x2="262" y2="170" stroke="#f59e0b" stroke-width="1.8"/>
  <line x1="212" y1="252" x2="262" y2="170" stroke="#10b981" stroke-width="1.8"/>

  <!-- Synchronous Generator Node -->
  <rect x="266" y="110" width="136" height="122" rx="12" fill="#131e36" stroke="#facc15" stroke-width="1.6"/>
  <text x="334" y="142" text-anchor="middle" fill="#facc15" font-family="${FONT_MONO}" font-size="10.5" font-weight="700">GENERATOR</text>
  <text x="334" y="168" text-anchor="middle" fill="#f8fafc" font-family="${FONT_SANS}" font-size="15" font-weight="700">Synchronous</text>
  <text x="334" y="189" text-anchor="middle" fill="#f8fafc" font-family="${FONT_SANS}" font-size="15" font-weight="700">AC Output</text>
  <text x="334" y="216" text-anchor="middle" fill="#94a3b8" font-family="${FONT_MONO}" font-size="11">~11–25 kV</text>

  <line x1="406" y1="170" x2="432" y2="170" stroke="#facc15" stroke-width="2.4"/>
  <polygon points="432,165 441,170 432,175" fill="#facc15"/>

  <!-- Transmission Entry -->
  <rect x="444" y="110" width="118" height="122" rx="12" fill="#1c1810" stroke="#f59e0b" stroke-width="1.5"/>
  <text x="503" y="142" text-anchor="middle" fill="#fbbf24" font-family="${FONT_MONO}" font-size="10.5" font-weight="700">GRID ENTRY</text>
  <text x="503" y="168" text-anchor="middle" fill="#f8fafc" font-family="${FONT_SANS}" font-size="14.5" font-weight="700">Bulk Pylon</text>
  <text x="503" y="189" text-anchor="middle" fill="#f8fafc" font-family="${FONT_SANS}" font-size="14.5" font-weight="700">Corridor</text>
  <text x="503" y="216" text-anchor="middle" fill="#fde047" font-family="${FONT_MONO}" font-size="11">LONG HAUL</text>

  <text x="295" y="298" text-anchor="middle" fill="#cbd5e1" font-family="${FONT_MONO}" font-size="11">DIVERSE ENERGY SOURCES FEED ONE SHARED HIGH-VOLTAGE NETWORK</text>
</svg>`;
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 310" width="640" height="310">
  <rect x="8" y="8" width="624" height="294" rx="14" fill="#0a1220" fill-opacity="0.93" stroke="#1e3a5f" stroke-width="1.5"/>
  <text x="28" y="38" fill="#38bdf8" font-family="${FONT_MONO}" font-size="11.5" font-weight="700" letter-spacing="1.6">STAGE 01 · MULTI-SOURCE GENERATION TO GRID BUS</text>
  <text x="612" y="38" text-anchor="end" fill="#facc15" font-family="${FONT_MONO}" font-size="11">50 / 60 Hz SYNCHRONIZED</text>
  <line x1="28" y1="50" x2="612" y2="50" stroke="#1e293b" stroke-width="1"/>

  <rect x="28" y="68" width="194" height="42" rx="8" fill="#111e33" stroke="#38bdf8" stroke-width="1.2"/>
  <text x="46" y="94" fill="#f8fafc" font-family="${FONT_SANS}" font-size="13.5" font-weight="700">Hydro &amp; Wind Turbines</text>

  <rect x="28" y="120" width="194" height="42" rx="8" fill="#1a1810" stroke="#facc15" stroke-width="1.2"/>
  <text x="46" y="146" fill="#f8fafc" font-family="${FONT_SANS}" font-size="13.5" font-weight="700">Solar Photovoltaics</text>

  <rect x="28" y="172" width="194" height="42" rx="8" fill="#1b1518" stroke="#f59e0b" stroke-width="1.2"/>
  <text x="46" y="198" fill="#f8fafc" font-family="${FONT_SANS}" font-size="13.5" font-weight="700">Thermal &amp; Nuclear Steam</text>

  <rect x="28" y="224" width="194" height="42" rx="8" fill="#0e2220" stroke="#10b981" stroke-width="1.2"/>
  <text x="46" y="250" fill="#f8fafc" font-family="${FONT_SANS}" font-size="13.5" font-weight="700">Utility Battery Storage</text>

  <!-- Feed lines -->
  <line x1="222" y1="89" x2="282" y2="166" stroke="#38bdf8" stroke-width="1.8"/>
  <line x1="222" y1="141" x2="282" y2="166" stroke="#facc15" stroke-width="1.8"/>
  <line x1="222" y1="193" x2="282" y2="166" stroke="#f59e0b" stroke-width="1.8"/>
  <line x1="222" y1="245" x2="282" y2="166" stroke="#10b981" stroke-width="1.8"/>

  <!-- Generator Bus -->
  <rect x="286" y="102" width="150" height="128" rx="12" fill="#131e36" stroke="#facc15" stroke-width="1.6"/>
  <text x="361" y="132" text-anchor="middle" fill="#facc15" font-family="${FONT_MONO}" font-size="10.5" font-weight="700">POWER STATION</text>
  <text x="361" y="160" text-anchor="middle" fill="#f8fafc" font-family="${FONT_SANS}" font-size="16" font-weight="700">Synchronous</text>
  <text x="361" y="182" text-anchor="middle" fill="#f8fafc" font-family="${FONT_SANS}" font-size="16" font-weight="700">AC Generator</text>
  <text x="361" y="212" text-anchor="middle" fill="#94a3b8" font-family="${FONT_MONO}" font-size="11">11–25 kV OUTPUT</text>

  <line x1="440" y1="166" x2="468" y2="166" stroke="#facc15" stroke-width="2.4"/>
  <polygon points="468,161 478,166 468,171" fill="#facc15"/>

  <rect x="482" y="102" width="130" height="128" rx="12" fill="#1c1810" stroke="#f59e0b" stroke-width="1.5"/>
  <text x="547" y="132" text-anchor="middle" fill="#fbbf24" font-family="${FONT_MONO}" font-size="10.5" font-weight="700">TO TRANSMISSION</text>
  <text x="547" y="160" text-anchor="middle" fill="#f8fafc" font-family="${FONT_SANS}" font-size="15.5" font-weight="700">Step-Up</text>
  <text x="547" y="182" text-anchor="middle" fill="#f8fafc" font-family="${FONT_SANS}" font-size="15.5" font-weight="700">Yard</text>
  <text x="547" y="212" text-anchor="middle" fill="#fde047" font-family="${FONT_MONO}" font-size="11">LONG DISTANCE</text>

  <text x="320" y="288" text-anchor="middle" fill="#cbd5e1" font-family="${FONT_MONO}" font-size="11">ELECTRICAL ENERGY ENTERS THE TRANSMISSION NETWORK AT SYNCHRONOUS FREQUENCY</text>
</svg>`;
}

/**
 * ACT 3 — High-Voltage Step-Up Physics (11 kV -> 330 kV & Reduced I²R Thermal Loss)
 */
export function buildPowerAct3StepUpPhysicsSvg(layout: PowerGridSchematicLayout): string {
  if (layout === 'portrait') {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 470" width="600" height="470">
  <rect x="8" y="8" width="584" height="454" rx="14" fill="#09101d" fill-opacity="0.94" stroke="#334155" stroke-width="1.5"/>
  <text x="30" y="42" fill="#facc15" font-family="${FONT_MONO}" font-size="12" font-weight="700" letter-spacing="1.6">TRANSMISSION PHYSICS · WHY STEP UP VOLTAGE</text>
  <line x1="30" y1="56" x2="570" y2="56" stroke="#1e293b" stroke-width="1"/>

  <!-- Step-Up Hero Readout -->
  <rect x="30" y="74" width="540" height="114" rx="12" fill="#131c2e" stroke="#facc15" stroke-width="1.5"/>
  <text x="54" y="104" fill="#94a3b8" font-family="${FONT_MONO}" font-size="11" font-weight="700">TRANSMISSION STEP-UP RATIO (30× VOLTAGE)</text>
  <text x="54" y="152" fill="#f8fafc" font-family="${FONT_MONO}" font-size="34" font-weight="800">11 kV</text>
  <line x1="184" y1="140" x2="254" y2="140" stroke="#facc15" stroke-width="3"/>
  <polygon points="254,133 268,140 254,147" fill="#facc15"/>
  <text x="284" y="152" fill="#facc15" font-family="${FONT_MONO}" font-size="34" font-weight="800">330 kV</text>
  <text x="548" y="148" text-anchor="end" fill="#38bdf8" font-family="${FONT_MONO}" font-size="13" font-weight="700">1/30 CURRENT</text>

  <!-- Equation Proof -->
  <rect x="30" y="204" width="540" height="62" rx="10" fill="#0d1726" stroke="#1e293b" stroke-width="1.2"/>
  <text x="300" y="232" text-anchor="middle" fill="#38bdf8" font-family="${FONT_MONO}" font-size="14" font-weight="700">P = V × I   ·   HEAT LOSS = I² × R</text>
  <text x="300" y="254" text-anchor="middle" fill="#cbd5e1" font-family="${FONT_SANS}" font-size="12.5">Same power at higher voltage requires far less current—slashing cable heating.</text>

  <!-- Comparison Bars -->
  <text x="30" y="302" fill="#fca5a5" font-family="${FONT_MONO}" font-size="11.5" font-weight="700">LOW-VOLTAGE LINE · HIGH CURRENT HEAT LOSS</text>
  <rect x="30" y="314" width="540" height="32" rx="8" fill="#1e293b"/>
  <rect x="30" y="314" width="458" height="32" rx="8" fill="#ef4444"/>
  <text x="556" y="335" text-anchor="end" fill="#fca5a5" font-family="${FONT_MONO}" font-size="13" font-weight="700">HIGH LOSS</text>

  <text x="30" y="378" fill="#6ee7b7" font-family="${FONT_MONO}" font-size="11.5" font-weight="700">HIGH-VOLTAGE LINE · LOW CURRENT HEAT LOSS</text>
  <rect x="30" y="390" width="540" height="32" rx="8" fill="#1e293b"/>
  <rect x="30" y="390" width="98" height="32" rx="8" fill="#10b981"/>
  <text x="556" y="411" text-anchor="end" fill="#34d399" font-family="${FONT_MONO}" font-size="13" font-weight="700">MINIMAL LOSS</text>
</svg>`;
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1120 264" width="1120" height="264">
  <rect x="8" y="8" width="1104" height="248" rx="14" fill="#09101d" fill-opacity="0.94" stroke="#334155" stroke-width="1.5"/>
  <text x="32" y="38" fill="#facc15" font-family="${FONT_MONO}" font-size="12" font-weight="700" letter-spacing="1.6">JOULE HEATING PHYSICS · WHY LONG-DISTANCE LINES STEP UP VOLTAGE</text>
  <text x="1088" y="38" text-anchor="end" fill="#38bdf8" font-family="${FONT_MONO}" font-size="12" font-weight="700">P = V × I  ·  LOSS = I²R</text>
  <line x1="32" y1="50" x2="1088" y2="50" stroke="#1e293b" stroke-width="1"/>

  <!-- Left: 11 kV -> 330 kV Readout -->
  <rect x="32" y="68" width="466" height="164" rx="12" fill="#121b2e" stroke="#facc15" stroke-width="1.5"/>
  <text x="56" y="98" fill="#94a3b8" font-family="${FONT_MONO}" font-size="11" font-weight="700">STEP-UP TRANSFORMER STAGE</text>
  <text x="56" y="150" fill="#f8fafc" font-family="${FONT_MONO}" font-size="36" font-weight="800">11 kV</text>
  <line x1="186" y1="138" x2="256" y2="138" stroke="#facc15" stroke-width="3.2"/>
  <polygon points="256,131 270,138 256,145" fill="#facc15"/>
  <text x="286" y="150" fill="#facc15" font-family="${FONT_MONO}" font-size="36" font-weight="800">330 kV</text>
  <text x="56" y="190" fill="#38bdf8" font-family="${FONT_MONO}" font-size="12.5" font-weight="700">30× HIGHER VOLTAGE  →  1/30 LINE CURRENT</text>
  <text x="56" y="214" fill="#cbd5e1" font-family="${FONT_SANS}" font-size="13">Delivers the same bulk power across hundreds of kilometres cleanly.</text>

  <!-- Right: Thermal Loss Comparison -->
  <rect x="522" y="68" width="566" height="164" rx="12" fill="#0d1626" stroke="#1e293b" stroke-width="1.2"/>
  <text x="546" y="98" fill="#94a3b8" font-family="${FONT_MONO}" font-size="11" font-weight="700">RELATIVE THERMAL ENERGY LOST AS HEAT IN LINES</text>

  <text x="546" y="128" fill="#fca5a5" font-family="${FONT_SANS}" font-size="13.5" font-weight="700">Low-Voltage Transmission (High Current)</text>
  <rect x="546" y="138" width="516" height="24" rx="6" fill="#1e293b"/>
  <rect x="546" y="138" width="438" height="24" rx="6" fill="#ef4444"/>
  <text x="1054" y="155" text-anchor="end" fill="#fca5a5" font-family="${FONT_MONO}" font-size="11.5" font-weight="700">HIGH HEAT</text>

  <text x="546" y="190" fill="#6ee7b7" font-family="${FONT_SANS}" font-size="13.5" font-weight="700">High-Voltage Transmission (Low Current)</text>
  <rect x="546" y="200" width="516" height="24" rx="6" fill="#1e293b"/>
  <rect x="546" y="200" width="92" height="24" rx="6" fill="#10b981"/>
  <text x="1054" y="217" text-anchor="end" fill="#34d399" font-family="${FONT_MONO}" font-size="11.5" font-weight="700">LOW LOSS ✓</text>
</svg>`;
}

/**
 * ACT 4 — Sectional Voltage Step-Down Ladder (Transmission -> Substation -> Street)
 */
export function buildPowerAct4VoltageLadderSvg(layout: PowerGridSchematicLayout): string {
  if (layout === 'portrait') {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 590 320" width="590" height="320">
  <rect x="8" y="8" width="574" height="304" rx="14" fill="#0a1220" fill-opacity="0.93" stroke="#1e3a5f" stroke-width="1.5"/>
  <text x="28" y="38" fill="#38bdf8" font-family="${FONT_MONO}" font-size="11.5" font-weight="700" letter-spacing="1.6">VOLTAGE STEP-DOWN LADDER</text>
  <text x="562" y="38" text-anchor="end" fill="#2dd4bf" font-family="${FONT_MONO}" font-size="11">SAFE DELIVERY</text>
  <line x1="28" y1="50" x2="562" y2="50" stroke="#1e293b" stroke-width="1"/>

  <!-- Stratum 1 -->
  <rect x="28" y="66" width="534" height="68" rx="10" fill="#1d180e" stroke="#facc15" stroke-width="1.5"/>
  <text x="48" y="92" fill="#facc15" font-family="${FONT_MONO}" font-size="11" font-weight="700">TIER 1 · BULK TRANSMISSION CORRIDORS</text>
  <text x="48" y="118" fill="#f8fafc" font-family="${FONT_SANS}" font-size="14" font-weight="700">Long-distance steel pylons carrying bulk power</text>
  <text x="544" y="108" text-anchor="end" fill="#fde047" font-family="${FONT_MONO}" font-size="17" font-weight="800">330 kV</text>

  <!-- Stratum 2 -->
  <rect x="28" y="148" width="534" height="68" rx="10" fill="#0e1e30" stroke="#38bdf8" stroke-width="1.5"/>
  <text x="48" y="174" fill="#38bdf8" font-family="${FONT_MONO}" font-size="11" font-weight="700">TIER 2 · REGIONAL SUBSTATIONS</text>
  <text x="48" y="200" fill="#f8fafc" font-family="${FONT_SANS}" font-size="14" font-weight="700">Step voltage down for urban &amp; town feeders</text>
  <text x="544" y="190" text-anchor="end" fill="#7dd3fc" font-family="${FONT_MONO}" font-size="17" font-weight="800">11–33 kV</text>

  <!-- Stratum 3 -->
  <rect x="28" y="230" width="534" height="68" rx="10" fill="#0c2422" stroke="#10b981" stroke-width="1.6"/>
  <text x="48" y="256" fill="#34d399" font-family="${FONT_MONO}" font-size="11" font-weight="700">TIER 3 · LOCAL TRANSFORMERS &amp; STREET LINES</text>
  <text x="48" y="282" fill="#f8fafc" font-family="${FONT_SANS}" font-size="14" font-weight="700">Safe household voltage delivered to buildings</text>
  <text x="544" y="272" text-anchor="end" fill="#6ee7b7" font-family="${FONT_MONO}" font-size="17" font-weight="800">230/120 V</text>
</svg>`;
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 310" width="640" height="310">
  <rect x="8" y="8" width="624" height="294" rx="14" fill="#0a1220" fill-opacity="0.93" stroke="#1e3a5f" stroke-width="1.5"/>
  <text x="28" y="38" fill="#38bdf8" font-family="${FONT_MONO}" font-size="11.5" font-weight="700" letter-spacing="1.6">SECTIONAL VOLTAGE STEP-DOWN LADDER</text>
  <text x="612" y="38" text-anchor="end" fill="#2dd4bf" font-family="${FONT_MONO}" font-size="11">SUBSTATION → STREET</text>
  <line x1="28" y1="50" x2="612" y2="50" stroke="#1e293b" stroke-width="1"/>

  <rect x="28" y="66" width="584" height="66" rx="10" fill="#1d180e" stroke="#facc15" stroke-width="1.5"/>
  <text x="48" y="92" fill="#facc15" font-family="${FONT_MONO}" font-size="11" font-weight="700">TIER 1 · HIGH-VOLTAGE TRANSMISSION</text>
  <text x="48" y="116" fill="#f8fafc" font-family="${FONT_SANS}" font-size="14" font-weight="700">Cross-country bulk power corridors</text>
  <text x="592" y="106" text-anchor="end" fill="#fde047" font-family="${FONT_MONO}" font-size="18" font-weight="800">330 kV</text>

  <rect x="28" y="146" width="584" height="66" rx="10" fill="#0e1e30" stroke="#38bdf8" stroke-width="1.5"/>
  <text x="48" y="172" fill="#38bdf8" font-family="${FONT_MONO}" font-size="11" font-weight="700">TIER 2 · REGIONAL SUBSTATION TRANSFORMERS</text>
  <text x="48" y="196" fill="#f8fafc" font-family="${FONT_SANS}" font-size="14" font-weight="700">Steps bulk transmission down for district networks</text>
  <text x="592" y="186" text-anchor="end" fill="#7dd3fc" font-family="${FONT_MONO}" font-size="18" font-weight="800">11–33 kV</text>

  <rect x="28" y="226" width="584" height="66" rx="10" fill="#0c2422" stroke="#10b981" stroke-width="1.6"/>
  <text x="48" y="252" fill="#34d399" font-family="${FONT_MONO}" font-size="11" font-weight="700">TIER 3 · LOCAL TRANSFORMER &amp; STREET LINES</text>
  <text x="48" y="276" fill="#f8fafc" font-family="${FONT_SANS}" font-size="14" font-weight="700">Final step-down to safe domestic voltage for homes</text>
  <text x="592" y="266" text-anchor="end" fill="#6ee7b7" font-family="${FONT_MONO}" font-size="18" font-weight="800">230 / 120 V</text>
</svg>`;
}

/**
 * ACT 5 — Property Entry: Protection Gear, Consumption Meter & Building Wiring
 */
export function buildPowerAct5HomeEntrySvg(layout: PowerGridSchematicLayout): string {
  if (layout === 'portrait') {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 590 320" width="590" height="320">
  <rect x="8" y="8" width="574" height="304" rx="14" fill="#0b1220" fill-opacity="0.94" stroke="#334155" stroke-width="1.5"/>
  <text x="28" y="38" fill="#34d399" font-family="${FONT_MONO}" font-size="11.5" font-weight="700" letter-spacing="1.6">AT YOUR PROPERTY · PROTECTION &amp; WIRING</text>
  <line x1="28" y1="50" x2="562" y2="50" stroke="#1e293b" stroke-width="1"/>

  <rect x="28" y="68" width="534" height="62" rx="10" fill="#131e30" stroke="#38bdf8" stroke-width="1.4"/>
  <text x="48" y="92" fill="#38bdf8" font-family="${FONT_MONO}" font-size="10.5" font-weight="700">LAYER 01 · SERVICE ENTRY &amp; ISOLATION</text>
  <text x="48" y="116" fill="#f8fafc" font-family="${FONT_SANS}" font-size="14" font-weight="700">Main service fuse &amp; protective surge relays</text>

  <rect x="28" y="144" width="534" height="62" rx="10" fill="#1b1810" stroke="#facc15" stroke-width="1.5"/>
  <text x="48" y="168" fill="#facc15" font-family="${FONT_MONO}" font-size="10.5" font-weight="700">LAYER 02 · CONSUMPTION METER</text>
  <text x="48" y="192" fill="#f8fafc" font-family="${FONT_SANS}" font-size="14" font-weight="700">Measures kilowatt-hours entering the property</text>

  <rect x="28" y="220" width="534" height="72" rx="10" fill="#0d2420" stroke="#10b981" stroke-width="1.6"/>
  <text x="48" y="246" fill="#34d399" font-family="${FONT_MONO}" font-size="10.5" font-weight="700">LAYER 03 · BREAKER PANEL &amp; BRANCH CIRCUITS</text>
  <text x="48" y="272" fill="#f8fafc" font-family="${FONT_SANS}" font-size="14" font-weight="700">Dedicated breakers protect lighting &amp; wall sockets</text>
</svg>`;
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 310" width="640" height="310">
  <rect x="8" y="8" width="624" height="294" rx="14" fill="#0b1220" fill-opacity="0.94" stroke="#334155" stroke-width="1.5"/>
  <text x="28" y="38" fill="#34d399" font-family="${FONT_MONO}" font-size="11.5" font-weight="700" letter-spacing="1.6">BUILDING ENTRY · LAYERS OF PROTECTION &amp; DISTRIBUTION</text>
  <line x1="28" y1="50" x2="612" y2="50" stroke="#1e293b" stroke-width="1"/>

  <rect x="28" y="68" width="584" height="64" rx="10" fill="#131e30" stroke="#38bdf8" stroke-width="1.4"/>
  <text x="48" y="94" fill="#38bdf8" font-family="${FONT_MONO}" font-size="10.5" font-weight="700">01 · SERVICE LINE &amp; PROTECTION RELAYS</text>
  <text x="48" y="118" fill="#f8fafc" font-family="${FONT_SANS}" font-size="14.5" font-weight="700">Upstream grid breakers &amp; main property service fuse</text>
  <text x="592" y="106" text-anchor="end" fill="#7dd3fc" font-family="${FONT_MONO}" font-size="11.5" font-weight="700">GUARDED ✓</text>

  <rect x="28" y="146" width="584" height="64" rx="10" fill="#1b1810" stroke="#facc15" stroke-width="1.5"/>
  <text x="48" y="172" fill="#facc15" font-family="${FONT_MONO}" font-size="10.5" font-weight="700">02 · ELECTRICITY CONSUMPTION METER</text>
  <text x="48" y="196" fill="#f8fafc" font-family="${FONT_SANS}" font-size="14.5" font-weight="700">Continuously records household energy usage (kWh)</text>
  <text x="592" y="184" text-anchor="end" fill="#fde047" font-family="${FONT_MONO}" font-size="11.5" font-weight="700">METERED ✓</text>

  <rect x="28" y="224" width="584" height="64" rx="10" fill="#0d2420" stroke="#10b981" stroke-width="1.6"/>
  <text x="48" y="250" fill="#34d399" font-family="${FONT_MONO}" font-size="10.5" font-weight="700">03 · BREAKER PANEL &amp; HOME BRANCH WIRING</text>
  <text x="48" y="274" fill="#f8fafc" font-family="${FONT_SANS}" font-size="14.5" font-weight="700">Splits circuits safely to wall sockets, switches &amp; appliances</text>
  <text x="592" y="262" text-anchor="end" fill="#6ee7b7" font-family="${FONT_MONO}" font-size="11.5" font-weight="700">LIVE READY ✓</text>
</svg>`;
}

/**
 * ACT 6 — Real-Time Supply = Demand Grid Balance vs. Fault Isolation
 */
export function buildPowerAct6GridBalanceSvg(layout: PowerGridSchematicLayout): string {
  if (layout === 'portrait') {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 470" width="600" height="470">
  <rect x="8" y="8" width="584" height="454" rx="14" fill="#09111e" fill-opacity="0.93" stroke="#334155" stroke-width="1.5"/>
  <text x="30" y="42" fill="#34d399" font-family="${FONT_MONO}" font-size="12" font-weight="700" letter-spacing="1.6">REAL-TIME GRID STABILITY · SUPPLY = DEMAND</text>
  <line x1="30" y1="56" x2="570" y2="56" stroke="#1e293b" stroke-width="1"/>

  <!-- Card 1: Continuous Balance -->
  <rect x="30" y="76" width="540" height="174" rx="12" fill="#0c221d" stroke="#10b981" stroke-width="1.6"/>
  <text x="52" y="106" fill="#34d399" font-family="${FONT_MONO}" font-size="11.5" font-weight="700">NOMINAL OPERATION · SECOND-BY-SECOND</text>
  <text x="548" y="106" text-anchor="end" fill="#10b981" font-family="${FONT_MONO}" font-size="12" font-weight="700">50 / 60 Hz LOCK</text>
  <text x="52" y="140" fill="#f8fafc" font-family="${FONT_SANS}" font-size="20" font-weight="700">Continuous Supply–Demand Balance</text>
  <text x="52" y="170" fill="#cbd5e1" font-family="${FONT_SANS}" font-size="14">Electricity is consumed the instant it is produced.</text>
  <text x="52" y="194" fill="#cbd5e1" font-family="${FONT_SANS}" font-size="14">Grid operators adjust output continuously to hold</text>
  <text x="52" y="218" fill="#cbd5e1" font-family="${FONT_SANS}" font-size="14">frequency steady across the entire network.</text>

  <!-- Card 2: Fault Isolation -->
  <rect x="30" y="270" width="540" height="168" rx="12" fill="#1f170e" stroke="#f59e0b" stroke-width="1.6"/>
  <text x="52" y="300" fill="#fbbf24" font-family="${FONT_MONO}" font-size="11.5" font-weight="700">CONTINGENCY · INTERCONNECTED RIPPLE</text>
  <text x="548" y="300" text-anchor="end" fill="#f59e0b" font-family="${FONT_MONO}" font-size="12" font-weight="700">PROTECTION TRIP</text>
  <text x="52" y="334" fill="#f8fafc" font-family="${FONT_SANS}" font-size="20" font-weight="700">Local Fault, Wide-Area Impact</text>
  <text x="52" y="364" fill="#fde68a" font-family="${FONT_SANS}" font-size="14">Because lines share load across regions, a single</text>
  <text x="52" y="388" fill="#fde68a" font-family="${FONT_SANS}" font-size="14">damaged line can ripple far beyond the fault—so</text>
  <text x="52" y="412" fill="#fde68a" font-family="${FONT_SANS}" font-size="14">automatic relays trip fast to shield the wider grid.</text>
</svg>`;
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1120 264" width="1120" height="264">
  <rect x="8" y="8" width="1104" height="248" rx="14" fill="#09111e" fill-opacity="0.93" stroke="#334155" stroke-width="1.5"/>
  <text x="32" y="38" fill="#34d399" font-family="${FONT_MONO}" font-size="12" font-weight="700" letter-spacing="1.6">REAL-TIME GRID OPERATION · CONTINUOUS BALANCE &amp; FAULT PROTECTION</text>
  <text x="1088" y="38" text-anchor="end" fill="#facc15" font-family="${FONT_MONO}" font-size="12" font-weight="700">SUPPLY = DEMAND</text>
  <line x1="32" y1="50" x2="1088" y2="50" stroke="#1e293b" stroke-width="1"/>

  <!-- Left Card -->
  <rect x="32" y="68" width="514" height="164" rx="12" fill="#0c221d" stroke="#10b981" stroke-width="1.6"/>
  <text x="54" y="96" fill="#34d399" font-family="${FONT_MONO}" font-size="11.5" font-weight="700">CONTINUOUS BALANCE</text>
  <text x="524" y="96" text-anchor="end" fill="#10b981" font-family="${FONT_MONO}" font-size="12" font-weight="700">STABLE · 50/60 Hz</text>
  <text x="54" y="130" fill="#f8fafc" font-family="${FONT_SANS}" font-size="19" font-weight="700">Used the Moment It Is Produced</text>
  <text x="54" y="162" fill="#cbd5e1" font-family="${FONT_SANS}" font-size="14">Control centers match generation to live demand every</text>
  <text x="54" y="186" fill="#cbd5e1" font-family="${FONT_SANS}" font-size="14">second—ramping plants and reserves as lights switch on.</text>
  <text x="54" y="214" fill="#6ee7b7" font-family="${FONT_MONO}" font-size="11.5" font-weight="700">GENERATION OUTPUT === LIVE CONSUMPTION</text>

  <!-- Right Card -->
  <rect x="574" y="68" width="514" height="164" rx="12" fill="#1f170e" stroke="#f59e0b" stroke-width="1.6"/>
  <text x="596" y="96" fill="#fbbf24" font-family="${FONT_MONO}" font-size="11.5" font-weight="700">INTERCONNECTED RISK</text>
  <text x="1066" y="96" text-anchor="end" fill="#f59e0b" font-family="${FONT_MONO}" font-size="12" font-weight="700">AUTO-ISOLATION</text>
  <text x="596" y="130" fill="#f8fafc" font-family="${FONT_SANS}" font-size="19" font-weight="700">One Line Fault Can Ripple Wide</text>
  <text x="596" y="162" fill="#fde68a" font-family="${FONT_SANS}" font-size="14">A damaged feeder shifts load onto neighboring corridors,</text>
  <text x="596" y="186" fill="#fde68a" font-family="${FONT_SANS}" font-size="14">triggering protective breakers to isolate faults before cascade.</text>
  <text x="596" y="214" fill="#fbbf24" font-family="${FONT_MONO}" font-size="11.5" font-weight="700">PROTECTIVE RELAYS SHIELD WIDER INFRASTRUCTURE</text>
</svg>`;
}
