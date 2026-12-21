import { sanitizeSvgMarkup } from './motionNativePrimitives';

export type TrafficSchematicLayout = 'landscape' | 'portrait';

/**
 * ACT 1 — The Phantom Jam Signal: Lead Tap -> Progressive Braking Cascade
 */
export function buildTrafficAct1PhantomCascadeSvg(layout: TrafficSchematicLayout): string {
  const isPortrait = layout === 'portrait';
  const w = isPortrait ? 590 : 636;
  const h = isPortrait ? 318 : 310;

  const steps = [
    { car: 'CAR 1 (LEAD)', speed: '76 km/h', delta: '-4 km/h', note: 'Brief precautionary tap on clear road', color: '#38bdf8', barW: 0.9 },
    { car: 'CAR 2', speed: '61 km/h', delta: '-15 km/h', note: 'Reacts 1.1 s late · brakes harder for margin', color: '#fbbf24', barW: 0.72 },
    { car: 'CAR 3', speed: '38 km/h', delta: '-23 km/h', note: 'Compresses gap · stronger deceleration', color: '#fb923c', barW: 0.45 },
    { car: 'CAR 4+', speed: '4 km/h', delta: 'STANDSTILL', note: 'Full stop · zero obstacle anywhere ahead', color: '#ef4444', barW: 0.08 },
  ];

  const barMax = w - 280;

  return sanitizeSvgMarkup(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">
    <rect x="6" y="6" width="${w - 12}" height="${h - 12}" rx="15" fill="#070e1a" fill-opacity="0.96" stroke="#1e293b" stroke-width="1.4"/>
    <text x="24" y="32" font-family="IBM Plex Mono, monospace" font-size="11" font-weight="700" fill="#f87171" letter-spacing="1.5">PHANTOM TRAFFIC JAM · AMPLIFICATION CHAIN</text>
    <text x="${w - 24}" y="32" text-anchor="end" font-family="IBM Plex Mono, monospace" font-size="10.5" font-weight="700" fill="#94a3b8">0 OBSTACLES</text>
    <line x1="24" y1="44" x2="${w - 24}" y2="44" stroke="#1e293b" stroke-width="1"/>

    ${steps
      .map((st, idx) => {
        const y = 58 + idx * 60;
        const bw = Math.max(16, Math.round(st.barW * barMax));
        return `
          <rect x="22" y="${y}" width="${w - 44}" height="50" rx="9" fill="#0d1726" stroke="${st.color}" stroke-opacity="0.52" stroke-width="1.15"/>
          <text x="36" y="${y + 19}" font-family="IBM Plex Mono, monospace" font-size="10.5" font-weight="700" fill="${st.color}" letter-spacing="1">${st.car}</text>
          <text x="158" y="${y + 19}" font-family="Plus Jakarta Sans, sans-serif" font-size="12" fill="#cbd5e1">${st.note}</text>
          <text x="${w - 36}" y="${y + 20}" text-anchor="end" font-family="IBM Plex Mono, monospace" font-size="13.5" font-weight="700" fill="#f8fafc">${st.speed}</text>
          <rect x="36" y="${y + 32}" width="${barMax}" height="7" rx="3.5" fill="#1e293b"/>
          <rect x="36" y="${y + 32}" width="${bw}" height="7" rx="3.5" fill="${st.color}"/>
          <text x="${w - 36}" y="${y + 39}" text-anchor="end" font-family="IBM Plex Mono, monospace" font-size="10" font-weight="700" fill="${st.color}">${st.delta}</text>
        `;
      })
      .join('\n')}
  </svg>`);
}

/**
 * ACT 2 — Clear Road Audit: Crossing Off Every Physical Obstacle
 */
export function buildTrafficAct2ClearRoadAuditSvg(layout: TrafficSchematicLayout): string {
  const isPortrait = layout === 'portrait';
  const w = isPortrait ? 600 : 1120;
  const h = isPortrait ? 472 : 258;

  const checks = [
    { code: 'CHECK 01', label: 'COLLISION OR ACCIDENT', status: 'NONE DETECTED', detail: 'All lanes remain physically unobstructed ahead of the jam.', color: '#f87171' },
    { code: 'CHECK 02', label: 'STALLED VEHICLE', status: 'NONE DETECTED', detail: 'Shoulder and active travel lanes show zero breakdowns.', color: '#fb923c' },
    { code: 'CHECK 03', label: 'ROADWORK OR LANE CLOSURE', status: 'NONE DETECTED', detail: 'Full highway capacity remains open end-to-end.', color: '#fbbf24' },
  ];

  if (isPortrait) {
    return sanitizeSvgMarkup(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">
      <rect x="6" y="6" width="${w - 12}" height="${h - 12}" rx="15" fill="#070e1a" fill-opacity="0.96" stroke="#1e293b" stroke-width="1.4"/>
      <text x="26" y="34" font-family="IBM Plex Mono, monospace" font-size="11" font-weight="700" fill="#38bdf8" letter-spacing="1.5">CORRIDOR DIAGNOSTIC · OBSTACLE AUDIT</text>
      <text x="${w - 26}" y="34" text-anchor="end" font-family="IBM Plex Mono, monospace" font-size="10.5" font-weight="700" fill="#34d399">ROAD CLEAR</text>
      <line x1="26" y1="46" x2="${w - 26}" y2="46" stroke="#1e293b" stroke-width="1"/>
      ${checks
        .map((c, idx) => {
          const y = 66 + idx * 108;
          return `
            <rect x="26" y="${y}" width="${w - 52}" height="92" rx="11" fill="#0d1726" stroke="${c.color}" stroke-opacity="0.5" stroke-width="1.2"/>
            <text x="44" y="${y + 26}" font-family="IBM Plex Mono, monospace" font-size="10.5" font-weight="700" fill="${c.color}" letter-spacing="1.2">${c.code}</text>
            <text x="${w - 44}" y="${y + 26}" text-anchor="end" font-family="IBM Plex Mono, monospace" font-size="11" font-weight="700" fill="#34d399">${c.status}</text>
            <text x="44" y="${y + 54}" font-family="Plus Jakarta Sans, sans-serif" font-size="16" font-weight="700" fill="#f8fafc">${c.label}</text>
            <text x="44" y="${y + 76}" font-family="Plus Jakarta Sans, sans-serif" font-size="12.5" fill="#94a3b8">${c.detail}</text>
          `;
        })
        .join('\n')}
      <rect x="26" y="394" width="${w - 52}" height="54" rx="10" fill="#171117" stroke="#ef4444" stroke-opacity="0.65" stroke-width="1.3"/>
      <text x="300" y="426" text-anchor="middle" font-family="IBM Plex Mono, monospace" font-size="12.5" font-weight="700" fill="#fca5a5" letter-spacing="1.3">CONCLUSION: THE JAM IS CREATED BY DRIVER DYNAMICS ALONE</text>
    </svg>`);
  }

  const cardW = 336;
  const gap = 24;
  return sanitizeSvgMarkup(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">
    <rect x="6" y="6" width="${w - 12}" height="${h - 12}" rx="15" fill="#070e1a" fill-opacity="0.96" stroke="#1e293b" stroke-width="1.4"/>
    <text x="28" y="34" font-family="IBM Plex Mono, monospace" font-size="11.5" font-weight="700" fill="#38bdf8" letter-spacing="1.6">CORRIDOR DIAGNOSTIC · PHYSICAL OBSTACLE ELIMINATION</text>
    <text x="${w - 28}" y="34" text-anchor="end" font-family="IBM Plex Mono, monospace" font-size="11" font-weight="700" fill="#34d399">STATUS: ROAD CLEAR</text>
    <line x1="28" y1="46" x2="${w - 28}" y2="46" stroke="#1e293b" stroke-width="1"/>

    ${checks
      .map((c, idx) => {
        const x = 32 + idx * (cardW + gap);
        return `
          <rect x="${x}" y="62" width="${cardW}" height="122" rx="11" fill="#0d1726" stroke="${c.color}" stroke-opacity="0.52" stroke-width="1.2"/>
          <text x="${x + 18}" y="86" font-family="IBM Plex Mono, monospace" font-size="10.5" font-weight="700" fill="${c.color}" letter-spacing="1.1">${c.code}</text>
          <text x="${x + cardW - 18}" y="86" text-anchor="end" font-family="IBM Plex Mono, monospace" font-size="10.5" font-weight="700" fill="#34d399">${c.status}</text>
          <text x="${x + 18}" y="118" font-family="Plus Jakarta Sans, sans-serif" font-size="15.5" font-weight="700" fill="#f8fafc">${c.label}</text>
          <text x="${x + 18}" y="144" font-family="Plus Jakarta Sans, sans-serif" font-size="12" fill="#94a3b8">${c.detail.slice(0, 42)}</text>
          <text x="${x + 18}" y="162" font-family="Plus Jakarta Sans, sans-serif" font-size="12" fill="#94a3b8">${c.detail.slice(42).trim()}</text>
        `;
      })
      .join('\n')}

    <rect x="32" y="198" width="${w - 64}" height="42" rx="9" fill="#1b0f14" stroke="#ef4444" stroke-opacity="0.65" stroke-width="1.2"/>
    <text x="${Math.round(w / 2)}" y="223" text-anchor="middle" font-family="IBM Plex Mono, monospace" font-size="12" font-weight="700" fill="#fca5a5" letter-spacing="1.5">ZERO PHYSICAL BLOCKAGES  ·  YET THE QUEUE GRINDS TO A HALT</text>
  </svg>`);
}

/**
 * ACT 3 — Human Reaction Delay Curve: 80 km/h -> 0 km/h Speed Drop Telemetry
 */
export function buildTrafficAct3ReactionCurveSvg(layout: TrafficSchematicLayout): string {
  const isPortrait = layout === 'portrait';
  const w = isPortrait ? 590 : 636;
  const h = isPortrait ? 318 : 310;

  const bars = [
    { label: 'CAR 1', speed: 72, lag: '+0.0 s', color: '#38bdf8' },
    { label: 'CAR 3', speed: 45, lag: '+2.4 s', color: '#fbbf24' },
    { label: 'CAR 6', speed: 12, lag: '+5.8 s', color: '#fb923c' },
    { label: 'CAR 9', speed: 0, lag: '+9.2 s', color: '#ef4444' },
  ];

  const chartL = 74;
  const chartR = w - 42;
  const chartTop = 70;
  const chartBot = h - 68;
  const spanW = chartR - chartL;
  const spanH = chartBot - chartTop;

  const pts = bars.map((b, i) => {
    const x = chartL + Math.round((i / (bars.length - 1)) * spanW);
    const y = chartBot - Math.round((b.speed / 80) * spanH);
    return { ...b, x, y };
  });

  const polylinePts = pts.map(p => `${p.x},${p.y}`).join(' ');

  return sanitizeSvgMarkup(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">
    <defs>
      <linearGradient id="tr-drop-fill" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#ef4444" stop-opacity="0.34"/>
        <stop offset="100%" stop-color="#ef4444" stop-opacity="0.02"/>
      </linearGradient>
    </defs>

    <rect x="6" y="6" width="${w - 12}" height="${h - 12}" rx="15" fill="#070e1a" fill-opacity="0.96" stroke="#1e293b" stroke-width="1.4"/>
    <text x="24" y="32" font-family="IBM Plex Mono, monospace" font-size="11" font-weight="700" fill="#fbbf24" letter-spacing="1.5">REACTION-LAG TELEMETRY · QUEUE SPEED DROP</text>
    <text x="${w - 24}" y="32" text-anchor="end" font-family="IBM Plex Mono, monospace" font-size="10.5" font-weight="700" fill="#f87171">~1.1 s LAG / CAR</text>
    <line x1="24" y1="44" x2="${w - 24}" y2="44" stroke="#1e293b" stroke-width="1"/>

    <!-- Horizontal speed gridlines -->
    ${[80, 60, 40, 20, 0]
      .map(v => {
        const y = chartBot - Math.round((v / 80) * spanH);
        return `
          <line x1="${chartL}" y1="${y}" x2="${chartR}" y2="${y}" stroke="#1e293b" stroke-width="1" stroke-dasharray="${v === 0 ? '' : '4 5'}"/>
          <text x="${chartL - 10}" y="${y + 4}" text-anchor="end" font-family="IBM Plex Mono, monospace" font-size="10" fill="#64748b">${v}</text>
        `;
      })
      .join('\n')}

    <text x="22" y="${chartTop + 14}" font-family="IBM Plex Mono, monospace" font-size="9.5" font-weight="700" fill="#94a3b8">km/h</text>

    <!-- Area under curve -->
    <polygon points="${chartL},${chartBot} ${polylinePts} ${chartR},${chartBot}" fill="url(#tr-drop-fill)"/>
    <!-- Speed drop curve -->
    <polyline points="${polylinePts}" fill="none" stroke="#f87171" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>

    <!-- Nodes + exact labels -->
    ${pts
      .map(p => `
        <circle cx="${p.x}" cy="${p.y}" r="6.5" fill="#070e1a" stroke="${p.color}" stroke-width="3"/>
        <rect x="${p.x - 32}" y="${Math.max(52, p.y - 30)}" width="64" height="20" rx="5" fill="#0f172a" stroke="${p.color}" stroke-width="1"/>
        <text x="${p.x}" y="${Math.max(66, p.y - 16)}" text-anchor="middle" font-family="IBM Plex Mono, monospace" font-size="10.5" font-weight="700" fill="${p.color}">${p.speed} km/h</text>
        <text x="${p.x}" y="${chartBot + 20}" text-anchor="middle" font-family="IBM Plex Mono, monospace" font-size="11" font-weight="700" fill="#e2e8f0">${p.label}</text>
        <text x="${p.x}" y="${chartBot + 36}" text-anchor="middle" font-family="IBM Plex Mono, monospace" font-size="10" fill="#94a3b8">${p.lag}</text>
      `)
      .join('\n')}
  </svg>`);
}

/**
 * ACT 4 — Space-Time Trajectory Plot: Cars Move Forward (+80 km/h), Wave Moves Backward (-18 km/h)
 */
export function buildTrafficAct4SpaceTimeWaveSvg(layout: TrafficSchematicLayout): string {
  const isPortrait = layout === 'portrait';
  const w = isPortrait ? 590 : 636;
  const h = isPortrait ? 318 : 310;

  const plotL = 62;
  const plotR = w - 34;
  const plotT = 64;
  const plotB = h - 54;

  // 7 vehicle trajectories sloping UP-RIGHT (moving forward in space over time),
  // flattening briefly inside a diagonal crimson shockwave band sloping DOWN-RIGHT (moving backward in space!)
  const carIndices = [0, 1, 2, 3, 4, 5, 6];
  const trajectories = carIndices.map(i => {
    const t0 = plotL + 14 + i * 54;
    const xStart = plotB - 14;
    const tHit = t0 + 78;
    const xHit = plotB - 86 - i * 12;
    const tExit = tHit + 52;
    const xExit = xHit - 6;
    const tEnd = Math.min(plotR - 8, tExit + 110);
    const xEnd = Math.max(plotT + 10, xExit - 92);
    return `
      <path d="M ${t0} ${xStart} L ${tHit} ${xHit} L ${tExit} ${xExit} L ${tEnd} ${xEnd}" fill="none" stroke="#94a3b8" stroke-width="2" stroke-opacity="0.72"/>
      <line x1="${tHit}" y1="${xHit}" x2="${tExit}" y2="${xExit}" stroke="#ef4444" stroke-width="3.6" stroke-linecap="round"/>
    `;
  });

  return sanitizeSvgMarkup(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">
    <rect x="6" y="6" width="${w - 12}" height="${h - 12}" rx="15" fill="#070e1a" fill-opacity="0.96" stroke="#1e293b" stroke-width="1.4"/>
    <text x="24" y="32" font-family="IBM Plex Mono, monospace" font-size="11" font-weight="700" fill="#f87171" letter-spacing="1.5">SPACE–TIME WAVE DIAGRAM · OPPOSITE VELOCITIES</text>
    <text x="${w - 24}" y="32" text-anchor="end" font-family="IBM Plex Mono, monospace" font-size="10.5" font-weight="700" fill="#38bdf8">WAVE: -18 km/h</text>
    <line x1="24" y1="44" x2="${w - 24}" y2="44" stroke="#1e293b" stroke-width="1"/>

    <!-- Plot axes -->
    <rect x="${plotL}" y="${plotT}" width="${plotR - plotL}" height="${plotB - plotT}" rx="8" fill="#0a1322" stroke="#1e293b" stroke-width="1"/>
    <!-- Backward shockwave diagonal corridor -->
    <polygon points="${plotL + 66},${plotB - 72} ${plotR - 94},${plotB - 168} ${plotR - 36},${plotB - 164} ${plotL + 128},${plotB - 76}" fill="#ef4444" fill-opacity="0.16" stroke="#ef4444" stroke-opacity="0.48" stroke-dasharray="5 4"/>

    ${trajectories.join('\n')}

    <!-- Directional annotations -->
    <rect x="${plotL + 14}" y="${plotT + 12}" width="212" height="24" rx="5" fill="#0f172a" stroke="#38bdf8" stroke-width="1"/>
    <text x="${plotL + 120}" y="${plotT + 28}" text-anchor="middle" font-family="IBM Plex Mono, monospace" font-size="10" font-weight="700" fill="#38bdf8">VEHICLES MOVE FORWARD (+80 km/h)</text>

    <rect x="${plotR - 238}" y="${plotB - 38}" width="224" height="24" rx="5" fill="#210b10" stroke="#ef4444" stroke-width="1.2"/>
    <text x="${plotR - 126}" y="${plotB - 22}" text-anchor="middle" font-family="IBM Plex Mono, monospace" font-size="10" font-weight="700" fill="#fca5a5">← JAM WAVE MOVES BACKWARD (-18 km/h)</text>

    <!-- Axis labels -->
    <text x="${Math.round((plotL + plotR) / 2)}" y="${h - 18}" text-anchor="middle" font-family="IBM Plex Mono, monospace" font-size="10.5" font-weight="700" fill="#94a3b8" letter-spacing="1.2">ELAPSED TIME →</text>
    <text x="20" y="${Math.round((plotT + plotB) / 2)}" text-anchor="middle" transform="rotate(-90 20 ${Math.round((plotT + plotB) / 2)})" font-family="IBM Plex Mono, monospace" font-size="10" font-weight="700" fill="#94a3b8" letter-spacing="1.1">ROAD POSITION →</text>
  </svg>`);
}

/**
 * ACT 5 — Shockwave Amplifiers: Tight Tailgating vs. Sudden Lane Merges
 */
export function buildTrafficAct5TriggersSvg(layout: TrafficSchematicLayout): string {
  const isPortrait = layout === 'portrait';
  const w = isPortrait ? 590 : 636;
  const h = isPortrait ? 318 : 310;

  const colW = Math.floor((w - 60) / 2);

  return sanitizeSvgMarkup(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">
    <rect x="6" y="6" width="${w - 12}" height="${h - 12}" rx="15" fill="#070e1a" fill-opacity="0.96" stroke="#1e293b" stroke-width="1.4"/>
    <text x="24" y="32" font-family="IBM Plex Mono, monospace" font-size="11" font-weight="700" fill="#fb923c" letter-spacing="1.5">INSTABILITY AMPLIFIERS · WHY WAVES GROW</text>
    <text x="${w - 24}" y="32" text-anchor="end" font-family="IBM Plex Mono, monospace" font-size="10.5" font-weight="600" fill="#94a3b8">CRITICAL DENSITY</text>
    <line x1="24" y1="44" x2="${w - 24}" y2="44" stroke="#1e293b" stroke-width="1"/>

    <!-- Left Card: Tight Tailgating -->
    <rect x="22" y="58" width="${colW}" height="232" rx="11" fill="#0d1726" stroke="#ef4444" stroke-opacity="0.62" stroke-width="1.3"/>
    <rect x="22" y="58" width="${colW}" height="32" rx="11" fill="#ef4444" fill-opacity="0.16"/>
    <text x="38" y="79" font-family="IBM Plex Mono, monospace" font-size="10.5" font-weight="700" fill="#f87171" letter-spacing="1.2">AMPLIFIER 01 · SPACING</text>
    <text x="38" y="112" font-family="Plus Jakarta Sans, sans-serif" font-size="16.5" font-weight="700" fill="#f8fafc">Tight Tailgating</text>
    <text x="38" y="136" font-family="Plus Jakarta Sans, sans-serif" font-size="12" fill="#cbd5e1">Headways under 1 second leave</text>
    <text x="38" y="154" font-family="Plus Jakarta Sans, sans-serif" font-size="12" fill="#cbd5e1">zero cushion to absorb a tap.</text>
    <!-- Visual tightly packed cars -->
    <rect x="38" y="182" width="52" height="22" rx="5" fill="#475569" stroke="#f87171" stroke-width="1.4"/>
    <rect x="98" y="182" width="52" height="22" rx="5" fill="#475569" stroke="#f87171" stroke-width="1.4"/>
    <rect x="158" y="182" width="52" height="22" rx="5" fill="#475569" stroke="#f87171" stroke-width="1.4"/>
    <line x1="90" y1="193" x2="98" y2="193" stroke="#ef4444" stroke-width="2.5"/>
    <line x1="150" y1="193" x2="158" y2="193" stroke="#ef4444" stroke-width="2.5"/>
    <text x="38" y="232" font-family="IBM Plex Mono, monospace" font-size="10.5" font-weight="700" fill="#fca5a5">BUFFER: &lt; 0.8 s (UNSTABLE)</text>
    <text x="38" y="256" font-family="Plus Jakarta Sans, sans-serif" font-size="11.5" fill="#94a3b8">Every small dip forces hard</text>
    <text x="38" y="272" font-family="Plus Jakarta Sans, sans-serif" font-size="11.5" fill="#94a3b8">emergency braking behind it.</text>

    <!-- Right Card: Sudden Lane Merges -->
    <rect x="${38 + colW}" y="58" width="${colW}" height="232" rx="11" fill="#0d1726" stroke="#fbbf24" stroke-opacity="0.62" stroke-width="1.3"/>
    <rect x="${38 + colW}" y="58" width="${colW}" height="32" rx="11" fill="#fbbf24" fill-opacity="0.16"/>
    <text x="${54 + colW}" y="79" font-family="IBM Plex Mono, monospace" font-size="10.5" font-weight="700" fill="#fbbf24" letter-spacing="1.2">AMPLIFIER 02 · MERGES</text>
    <text x="${54 + colW}" y="112" font-family="Plus Jakarta Sans, sans-serif" font-size="16.5" font-weight="700" fill="#f8fafc">Abrupt Lane Weaves</text>
    <text x="${54 + colW}" y="136" font-family="Plus Jakarta Sans, sans-serif" font-size="12" fill="#cbd5e1">Cutting into a tight gap slices</text>
    <text x="${54 + colW}" y="154" font-family="Plus Jakarta Sans, sans-serif" font-size="12" fill="#cbd5e1">following distance in half instantly.</text>
    <!-- Visual merge arrow diagram -->
    <line x1="${54 + colW}" y1="196" x2="${26 + colW * 2}" y2="196" stroke="#334155" stroke-width="1.5" stroke-dasharray="6 5"/>
    <path d="M ${68 + colW} 174 Q ${128 + colW} 174, ${148 + colW} 206" fill="none" stroke="#fbbf24" stroke-width="2.6"/>
    <polygon points="${148 + colW},206 ${139 + colW},202 ${147 + colW},196" fill="#fbbf24"/>
    <rect x="${152 + colW}" y="198" width="52" height="20" rx="5" fill="#475569" stroke="#fbbf24" stroke-width="1.4"/>
    <text x="${54 + colW}" y="238" font-family="IBM Plex Mono, monospace" font-size="10.5" font-weight="700" fill="#fde68a">SUPERPOSITION CASCADE</text>
    <text x="${54 + colW}" y="260" font-family="Plus Jakarta Sans, sans-serif" font-size="11.5" fill="#94a3b8">Overlapping ripples merge into</text>
    <text x="${54 + colW}" y="276" font-family="Plus Jakarta Sans, sans-serif" font-size="11.5" fill="#94a3b8">miles of stop-and-go standstill.</text>
  </svg>`);
}

/**
 * ACT 6 — Fluid Damping Protocol: Three Habits That Absorb Traffic Shockwaves
 */
export function buildTrafficAct6DampingProtocolSvg(layout: TrafficSchematicLayout): string {
  const isPortrait = layout === 'portrait';
  const w = isPortrait ? 600 : 1120;
  const h = isPortrait ? 472 : 258;

  const habits = [
    {
      step: '01',
      label: 'LEAVE SPACE',
      title: 'Hold a 2–3 Second Cushion',
      detail: 'A generous gap acts like a shock absorber so minor dips ahead never reach your brake pedal.',
      color: '#34d399',
    },
    {
      step: '02',
      label: 'STEADY PACE',
      title: 'Glide at Constant Velocity',
      detail: 'Cruising at the lane’s average speed smooths stop-and-go bursts into continuous laminar flow.',
      color: '#38bdf8',
    },
    {
      step: '03',
      label: 'HOLD YOUR LANE',
      title: 'Avoid Sudden Weaves',
      detail: 'Eliminating impulsive lane jumps prevents fresh compression ripples across adjacent lanes.',
      color: '#a78bfa',
    },
  ];

  if (isPortrait) {
    return sanitizeSvgMarkup(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">
      <rect x="6" y="6" width="${w - 12}" height="${h - 12}" rx="15" fill="#070e1a" fill-opacity="0.96" stroke="#1e293b" stroke-width="1.4"/>
      <text x="26" y="34" font-family="IBM Plex Mono, monospace" font-size="11" font-weight="700" fill="#34d399" letter-spacing="1.5">WAVE DAMPING PROTOCOL · SMOOTHER FLOW</text>
      <text x="${w - 26}" y="34" text-anchor="end" font-family="IBM Plex Mono, monospace" font-size="10.5" font-weight="700" fill="#34d399">WAVE DAMPED</text>
      <line x1="26" y1="46" x2="${w - 26}" y2="46" stroke="#1e293b" stroke-width="1"/>
      ${habits
        .map((hb, idx) => {
          const y = 66 + idx * 126;
          return `
            <rect x="26" y="${y}" width="${w - 52}" height="108" rx="11" fill="#0d1726" stroke="${hb.color}" stroke-opacity="0.58" stroke-width="1.3"/>
            <rect x="42" y="${y + 18}" width="36" height="22" rx="5" fill="${hb.color}" fill-opacity="0.2"/>
            <text x="60" y="${y + 33}" text-anchor="middle" font-family="IBM Plex Mono, monospace" font-size="11" font-weight="700" fill="${hb.color}">${hb.step}</text>
            <text x="90" y="${y + 33}" font-family="IBM Plex Mono, monospace" font-size="10.5" font-weight="700" fill="${hb.color}" letter-spacing="1.2">${hb.label}</text>
            <text x="42" y="${y + 62}" font-family="Plus Jakarta Sans, sans-serif" font-size="16" font-weight="700" fill="#f8fafc">${hb.title}</text>
            <text x="42" y="${y + 86}" font-family="Plus Jakarta Sans, sans-serif" font-size="12.5" fill="#94a3b8">${hb.detail.slice(0, 62)}</text>
          `;
        })
        .join('\n')}
    </svg>`);
  }

  const cardW = 336;
  const gap = 24;
  return sanitizeSvgMarkup(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">
    <rect x="6" y="6" width="${w - 12}" height="${h - 12}" rx="15" fill="#070e1a" fill-opacity="0.96" stroke="#1e293b" stroke-width="1.4"/>
    <text x="28" y="34" font-family="IBM Plex Mono, monospace" font-size="11.5" font-weight="700" fill="#34d399" letter-spacing="1.6">SHOCKWAVE DAMPING PROTOCOL · HOW A SINGLE DRIVER STABILIZES A LANE</text>
    <text x="${w - 28}" y="34" text-anchor="end" font-family="IBM Plex Mono, monospace" font-size="11" font-weight="700" fill="#34d399">STATUS: WAVE DAMPED</text>
    <line x1="28" y1="46" x2="${w - 28}" y2="46" stroke="#1e293b" stroke-width="1"/>

    ${habits
      .map((hb, idx) => {
        const x = 32 + idx * (cardW + gap);
        const words = hb.detail.split(' ');
        const mid = Math.ceil(words.length / 2);
        const line1 = words.slice(0, mid).join(' ');
        const line2 = words.slice(mid).join(' ');
        return `
          <rect x="${x}" y="64" width="${cardW}" height="172" rx="12" fill="#0d1726" stroke="${hb.color}" stroke-opacity="0.6" stroke-width="1.3"/>
          <rect x="${x}" y="64" width="${cardW}" height="5" rx="2.5" fill="${hb.color}"/>
          <rect x="${x + 18}" y="84" width="36" height="22" rx="5" fill="${hb.color}" fill-opacity="0.2"/>
          <text x="${x + 36}" y="99" text-anchor="middle" font-family="IBM Plex Mono, monospace" font-size="11" font-weight="700" fill="${hb.color}">${hb.step}</text>
          <text x="${x + 64}" y="99" font-family="IBM Plex Mono, monospace" font-size="10.5" font-weight="700" fill="${hb.color}" letter-spacing="1.1">${hb.label}</text>
          <text x="${x + 18}" y="136" font-family="Plus Jakarta Sans, sans-serif" font-size="16" font-weight="700" fill="#f8fafc">${hb.title}</text>
          <text x="${x + 18}" y="166" font-family="Plus Jakarta Sans, sans-serif" font-size="12" fill="#94a3b8">${line1}</text>
          <text x="${x + 18}" y="186" font-family="Plus Jakarta Sans, sans-serif" font-size="12" fill="#94a3b8">${line2}</text>
          <line x1="${x + 18}" y1="208" x2="${x + cardW - 18}" y2="208" stroke="#1e293b" stroke-width="1"/>
          <text x="${x + 18}" y="224" font-family="IBM Plex Mono, monospace" font-size="9.5" font-weight="700" fill="${hb.color}">DAMPING HABIT ${hb.step} / 03</text>
        `;
      })
      .join('\n')}
  </svg>`);
}
