// Pure procedural vector/canvas illustration & paper-cutout renderer for Motion Studio.
// Zero external asset URLs, zero network dependencies, crisp white sticker borders & drop shadows.

export type IllustrationPresetId =
  | 'jet-727'
  | 'control-tower'
  | 'briefcase'
  | 'cash-stack'
  | 'parachute'
  | 'storm-cloud'
  | 'wafer-chip'
  | 'cargo-ship'
  | 'radar-beacon'
  | 'pushpin'
  | 'masking-tape'
  | 'newspaper-clip'
  | 'document-dossier'
  | 'medical-capsule'
  | 'microscope'
  | 'parliament-dome'
  | 'radio-tower'
  | 'archive-photo'
  | 'vessel-silhouette'
  | 'satellite-orbit'
  | 'gavel-scales'
  | 'neural-network';

export const ILLUSTRATION_CATALOG: Array<{
  id: IllustrationPresetId;
  name: string;
  category: 'documentary' | 'geography' | 'scrapbook' | 'science' | 'civic' | 'people';
  defaultColor: string;
  defaultSecondary: string;
}> = [
  { id: 'jet-727', name: 'Tri-Jet 727 Airliner', category: 'documentary', defaultColor: '#dc2626', defaultSecondary: '#f1f5f9' },
  { id: 'control-tower', name: 'Airport Control Tower', category: 'documentary', defaultColor: '#475569', defaultSecondary: '#94a3b8' },
  { id: 'briefcase', name: 'Leather Briefcase', category: 'documentary', defaultColor: '#4a3222', defaultSecondary: '#d97706' },
  { id: 'cash-stack', name: 'Cash Banknote Stack', category: 'documentary', defaultColor: '#3f6212', defaultSecondary: '#d9f99d' },
  { id: 'parachute', name: 'Parachute Canopy', category: 'documentary', defaultColor: '#ea580c', defaultSecondary: '#fef3c7' },
  { id: 'storm-cloud', name: 'Paper Storm Cloud', category: 'scrapbook', defaultColor: '#cbd5e1', defaultSecondary: '#94a3b8' },
  { id: 'wafer-chip', name: 'Silicon Wafer / Chip', category: 'geography', defaultColor: '#0284c7', defaultSecondary: '#38bdf8' },
  { id: 'cargo-ship', name: 'Container Cargo Vessel', category: 'geography', defaultColor: '#b91c1c', defaultSecondary: '#1e293b' },
  { id: 'radar-beacon', name: 'Radar Signal Node', category: 'geography', defaultColor: '#ef4444', defaultSecondary: '#fca5a5' },
  { id: 'pushpin', name: 'Evidence Pushpin', category: 'scrapbook', defaultColor: '#dc2626', defaultSecondary: '#991b1b' },
  { id: 'masking-tape', name: 'Masking Tape Strip', category: 'scrapbook', defaultColor: '#e7dec8', defaultSecondary: '#d6c9ab' },
  { id: 'newspaper-clip', name: 'Newspaper Headline Clip', category: 'scrapbook', defaultColor: '#f5f0e6', defaultSecondary: '#1c1917' },
  { id: 'document-dossier', name: 'Archival Case Dossier', category: 'documentary', defaultColor: '#d97706', defaultSecondary: '#fef3c7' },
  { id: 'medical-capsule', name: 'Pharmaceutical Capsule', category: 'science', defaultColor: '#0284c7', defaultSecondary: '#f8fafc' },
  { id: 'microscope', name: 'Laboratory Microscope', category: 'science', defaultColor: '#0ea5e9', defaultSecondary: '#e2e8f0' },
  { id: 'parliament-dome', name: 'Civic Capitol Dome', category: 'civic', defaultColor: '#d97706', defaultSecondary: '#f1f5f9' },
  { id: 'radio-tower', name: 'Broadcast Signal Tower', category: 'documentary', defaultColor: '#ef4444', defaultSecondary: '#cbd5e1' },
  { id: 'archive-photo', name: 'Archival Print Frame', category: 'scrapbook', defaultColor: '#d6c9ab', defaultSecondary: '#1c1917' },
  { id: 'vessel-silhouette', name: 'Maritime Patrol Vessel', category: 'geography', defaultColor: '#0f172a', defaultSecondary: '#38bdf8' },
  { id: 'satellite-orbit', name: 'Orbital Telemetry Satellite', category: 'science', defaultColor: '#38bdf8', defaultSecondary: '#e2e8f0' },
  { id: 'gavel-scales', name: 'Civic Justice Scales', category: 'civic', defaultColor: '#f59e0b', defaultSecondary: '#fde68a' },
  { id: 'neural-network', name: 'Neural Pathway Web', category: 'science', defaultColor: '#818cf8', defaultSecondary: '#38bdf8' },
  { id: 'person-presenter', name: 'Presenter Character', category: 'people', defaultColor: '#2563eb', defaultSecondary: '#f1c7a5' },
  { id: 'person-worker', name: 'Worker Character', category: 'people', defaultColor: '#f59e0b', defaultSecondary: '#e8b995' },
  { id: 'person-student', name: 'Student Character', category: 'people', defaultColor: '#7c3aed', defaultSecondary: '#d9aa87' },
];

export function drawIllustrationPreset(
  ctx: CanvasRenderingContext2D,
  preset: IllustrationPresetId,
  width: number,
  height: number,
  options: {
    accentColor?: string;
    secondaryColor?: string;
    cutoutBorder?: boolean;
    label?: string;
    timeMs?: number;
  } = {},
): void {
  if (!ILLUSTRATION_CATALOG.some(item => item.id === preset)) {
    throw new Error(`MOTION_ASSET_UNRESOLVED: Unknown 2D illustration preset "${String(preset)}".`);
  }

  const accent = options.accentColor || '#dc2626';
  const secondary = options.secondaryColor || '#f1f5f9';
  const cutout = options.cutoutBorder !== false;
  const cx = width / 2;
  const cy = height / 2;

  ctx.save();

  const applyStickerOutline = (drawPath: () => void, strokePx = Math.max(4, Math.min(width, height) * 0.055)) => {
    if (!cutout) return;
    ctx.save();
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#faf8f5';
    ctx.lineWidth = strokePx * 2;
    ctx.shadowColor = 'rgba(15, 23, 42, 0.28)';
    ctx.shadowBlur = 14;
    ctx.shadowOffsetX = 3;
    ctx.shadowOffsetY = 6;
    drawPath();
    ctx.stroke();
    ctx.restore();
  };

  switch (preset) {
    case 'jet-727': {
      const drawHull = () => {
        ctx.beginPath();
        // Fuselage pointing right
        ctx.moveTo(width * 0.08, height * 0.56);
        ctx.lineTo(width * 0.72, height * 0.44);
        ctx.quadraticCurveTo(width * 0.94, height * 0.43, width * 0.94, height * 0.52);
        ctx.quadraticCurveTo(width * 0.92, height * 0.6, width * 0.72, height * 0.6);
        ctx.lineTo(width * 0.14, height * 0.64);
        // Tail fin
        ctx.lineTo(width * 0.05, height * 0.24);
        ctx.lineTo(width * 0.2, height * 0.24);
        ctx.lineTo(width * 0.3, height * 0.5);
        ctx.closePath();
      };
      applyStickerOutline(drawHull, 5);
      // Main body
      drawHull();
      ctx.fillStyle = secondary;
      ctx.fill();
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 2;
      ctx.stroke();
      // Red airline cheatline & tail accent (Northwest Orient documentary look)
      ctx.beginPath();
      ctx.moveTo(width * 0.065, height * 0.25);
      ctx.lineTo(width * 0.195, height * 0.25);
      ctx.lineTo(width * 0.275, height * 0.49);
      ctx.lineTo(width * 0.13, height * 0.54);
      ctx.closePath();
      ctx.fillStyle = accent;
      ctx.fill();
      // Fuselage stripe
      ctx.beginPath();
      ctx.moveTo(width * 0.18, height * 0.56);
      ctx.lineTo(width * 0.87, height * 0.5);
      ctx.strokeStyle = accent;
      ctx.lineWidth = Math.max(3, height * 0.055);
      ctx.stroke();
      // Cockpit + cabin windows
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.roundRect(width * 0.78, height * 0.46, width * 0.08, height * 0.05, 3);
      ctx.fill();
      for (let i = 0; i < 8; i += 1) {
        ctx.beginPath();
        ctx.arc(width * (0.34 + i * 0.05), height * (0.51 - i * 0.004), Math.max(2, width * 0.011), 0, Math.PI * 2);
        ctx.fill();
      }
      // Swept wing
      ctx.beginPath();
      ctx.moveTo(width * 0.42, height * 0.56);
      ctx.lineTo(width * 0.66, height * 0.55);
      ctx.lineTo(width * 0.46, height * 0.78);
      ctx.lineTo(width * 0.34, height * 0.76);
      ctx.closePath();
      ctx.fillStyle = '#cbd5e1';
      ctx.fill();
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 1.6;
      ctx.stroke();
      break;
    }

    case 'control-tower': {
      const drawTower = () => {
        ctx.beginPath();
        ctx.moveTo(width * 0.34, height * 0.94);
        ctx.lineTo(width * 0.38, height * 0.42);
        ctx.lineTo(width * 0.2, height * 0.36);
        ctx.lineTo(width * 0.24, height * 0.16);
        ctx.lineTo(width * 0.76, height * 0.16);
        ctx.lineTo(width * 0.8, height * 0.36);
        ctx.lineTo(width * 0.62, height * 0.42);
        ctx.lineTo(width * 0.66, height * 0.94);
        ctx.closePath();
      };
      applyStickerOutline(drawTower, 5);
      drawTower();
      ctx.fillStyle = accent;
      ctx.fill();
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 2;
      ctx.stroke();
      // Observation deck glass
      ctx.beginPath();
      ctx.moveTo(width * 0.26, height * 0.2);
      ctx.lineTo(width * 0.74, height * 0.2);
      ctx.lineTo(width * 0.77, height * 0.33);
      ctx.lineTo(width * 0.23, height * 0.33);
      ctx.closePath();
      ctx.fillStyle = '#bae6fd';
      ctx.fill();
      // Mullions
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 2;
      for (const frac of [0.4, 0.5, 0.6]) {
        ctx.beginPath();
        ctx.moveTo(width * frac, height * 0.2);
        ctx.lineTo(width * frac, height * 0.33);
        ctx.stroke();
      }
      // Roof antenna
      ctx.beginPath();
      ctx.moveTo(cx, height * 0.16);
      ctx.lineTo(cx, height * 0.04);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx, height * 0.04, 4, 0, Math.PI * 2);
      ctx.fillStyle = '#ef4444';
      ctx.fill();
      break;
    }

    case 'briefcase': {
      const drawCase = () => {
        ctx.beginPath();
        ctx.roundRect(width * 0.1, height * 0.26, width * 0.8, height * 0.64, 10);
      };
      applyStickerOutline(drawCase, 5);
      // Handle
      ctx.beginPath();
      ctx.roundRect(width * 0.37, height * 0.12, width * 0.26, height * 0.18, 6);
      ctx.strokeStyle = accent;
      ctx.lineWidth = Math.max(6, width * 0.05);
      ctx.stroke();
      drawCase();
      ctx.fillStyle = accent;
      ctx.fill();
      ctx.strokeStyle = '#291a10';
      ctx.lineWidth = 2.5;
      ctx.stroke();
      // Flap line & brass clasps
      ctx.beginPath();
      ctx.moveTo(width * 0.1, height * 0.44);
      ctx.lineTo(width * 0.9, height * 0.44);
      ctx.strokeStyle = '#291a10';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = secondary;
      ctx.fillRect(width * 0.26, height * 0.39, width * 0.08, height * 0.11);
      ctx.fillRect(width * 0.66, height * 0.39, width * 0.08, height * 0.11);
      break;
    }

    case 'cash-stack': {
      const drawBill = () => {
        ctx.beginPath();
        ctx.roundRect(width * 0.08, height * 0.22, width * 0.84, height * 0.56, 6);
      };
      applyStickerOutline(drawBill, 5);
      // Stacked lower bills
      for (let i = 2; i >= 1; i -= 1) {
        ctx.fillStyle = i === 2 ? '#365314' : '#4d7c0f';
        ctx.fillRect(width * 0.08, height * (0.22 + i * 0.07), width * 0.84, height * 0.54);
      }
      drawBill();
      ctx.fillStyle = secondary;
      ctx.fill();
      ctx.strokeStyle = accent;
      ctx.lineWidth = 3;
      ctx.stroke();
      // Inner filigree frame
      ctx.strokeStyle = accent;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(width * 0.14, height * 0.29, width * 0.72, height * 0.42);
      // Currency strap
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(width * 0.42, height * 0.22, width * 0.16, height * 0.56);
      ctx.fillStyle = accent;
      ctx.font = `700 ${Math.round(height * 0.22)}px Georgia, serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(options.label || '$20', cx, cy);
      break;
    }

    case 'parachute': {
      const drawChute = () => {
        ctx.beginPath();
        ctx.arc(cx, height * 0.46, width * 0.38, Math.PI, 0, false);
        ctx.closePath();
      };
      applyStickerOutline(drawChute, 5);
      // Canopy segments
      const segColors = [accent, secondary, accent, secondary, accent];
      const radius = width * 0.38;
      for (let i = 0; i < 5; i += 1) {
        const a0 = Math.PI + (i / 5) * Math.PI;
        const a1 = Math.PI + ((i + 1) / 5) * Math.PI;
        ctx.beginPath();
        ctx.moveTo(cx, height * 0.46);
        ctx.arc(cx, height * 0.46, radius, a0, a1);
        ctx.closePath();
        ctx.fillStyle = segColors[i];
        ctx.fill();
        ctx.strokeStyle = '#1e293b';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
      // Suspension lines
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 1.5;
      for (let i = 0; i <= 4; i += 1) {
        const x0 = cx - radius + (i / 4) * radius * 2;
        ctx.beginPath();
        ctx.moveTo(x0, height * 0.46);
        ctx.lineTo(cx, height * 0.82);
        ctx.stroke();
      }
      // Pack / harness
      ctx.fillStyle = '#334155';
      ctx.beginPath();
      ctx.roundRect(cx - width * 0.08, height * 0.78, width * 0.16, height * 0.16, 4);
      ctx.fill();
      break;
    }

    case 'storm-cloud': {
      const drawCloud = () => {
        ctx.beginPath();
        ctx.moveTo(width * 0.2, height * 0.74);
        ctx.arc(width * 0.26, height * 0.58, height * 0.2, Math.PI * 0.5, Math.PI * 1.45);
        ctx.arc(width * 0.46, height * 0.42, height * 0.26, Math.PI * 1.05, Math.PI * 1.9);
        ctx.arc(width * 0.68, height * 0.52, height * 0.22, Math.PI * 1.2, Math.PI * 0.45);
        ctx.closePath();
      };
      applyStickerOutline(drawCloud, 5);
      drawCloud();
      ctx.fillStyle = accent;
      ctx.fill();
      ctx.strokeStyle = secondary;
      ctx.lineWidth = 2;
      ctx.stroke();
      break;
    }

    case 'wafer-chip': {
      const drawChip = () => {
        ctx.beginPath();
        ctx.roundRect(width * 0.18, height * 0.18, width * 0.64, height * 0.64, 10);
      };
      applyStickerOutline(drawChip, 4);
      // Pins
      ctx.strokeStyle = secondary;
      ctx.lineWidth = 3;
      for (let i = 0; i < 6; i += 1) {
        const p = 0.26 + i * 0.095;
        ctx.beginPath();
        ctx.moveTo(width * p, height * 0.08);
        ctx.lineTo(width * p, height * 0.92);
        ctx.moveTo(width * 0.08, height * p);
        ctx.lineTo(width * 0.92, height * p);
        ctx.stroke();
      }
      drawChip();
      ctx.fillStyle = '#0f172a';
      ctx.fill();
      ctx.strokeStyle = accent;
      ctx.lineWidth = 3;
      ctx.stroke();
      // Die grid
      ctx.fillStyle = accent;
      ctx.fillRect(width * 0.3, height * 0.3, width * 0.4, height * 0.4);
      ctx.fillStyle = '#e0f2fe';
      ctx.font = `700 ${Math.round(height * 0.14)}px monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(options.label || '2nm', cx, cy);
      break;
    }

    case 'cargo-ship': {
      const drawHull = () => {
        ctx.beginPath();
        ctx.moveTo(width * 0.08, height * 0.62);
        ctx.lineTo(width * 0.92, height * 0.62);
        ctx.lineTo(width * 0.84, height * 0.84);
        ctx.lineTo(width * 0.16, height * 0.84);
        ctx.closePath();
      };
      applyStickerOutline(drawHull, 4);
      // Containers
      const boxColors = ['#dc2626', '#2563eb', '#d97706', '#059669', '#475569'];
      for (let i = 0; i < 5; i += 1) {
        ctx.fillStyle = boxColors[i % boxColors.length];
        ctx.fillRect(width * (0.18 + i * 0.115), height * 0.44, width * 0.105, height * 0.18);
        ctx.fillStyle = boxColors[(i + 2) % boxColors.length];
        ctx.fillRect(width * (0.21 + i * 0.115), height * 0.28, width * 0.095, height * 0.15);
      }
      // Bridge
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(width * 0.74, height * 0.22, width * 0.1, height * 0.4);
      drawHull();
      ctx.fillStyle = secondary;
      ctx.fill();
      ctx.fillStyle = accent;
      ctx.fillRect(width * 0.12, height * 0.72, width * 0.76, height * 0.1);
      break;
    }

    case 'radar-beacon': {
      const t = ((options.timeMs ?? 0) % 1600) / 1600;
      const maxR = Math.min(width, height) * 0.46;
      for (let i = 0; i < 3; i += 1) {
        const ringT = (t + i / 3) % 1;
        ctx.beginPath();
        ctx.arc(cx, cy, Math.max(4, ringT * maxR), 0, Math.PI * 2);
        ctx.strokeStyle = accent;
        ctx.globalAlpha = 1 - ringT;
        ctx.lineWidth = 2.5;
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      ctx.beginPath();
      ctx.arc(cx, cy, Math.max(5, maxR * 0.2), 0, Math.PI * 2);
      ctx.fillStyle = accent;
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.5;
      ctx.stroke();
      break;
    }

    case 'pushpin': {
      ctx.beginPath();
      ctx.arc(cx, cy, Math.min(width, height) * 0.36, 0, Math.PI * 2);
      ctx.fillStyle = accent;
      ctx.shadowColor = 'rgba(0,0,0,0.4)';
      ctx.shadowBlur = 8;
      ctx.shadowOffsetY = 4;
      ctx.fill();
      ctx.shadowColor = 'transparent';
      ctx.beginPath();
      ctx.arc(cx - width * 0.08, cy - height * 0.08, Math.min(width, height) * 0.12, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      ctx.fill();
      break;
    }

    case 'masking-tape': {
      ctx.fillStyle = accent;
      ctx.globalAlpha = 0.82;
      ctx.beginPath();
      ctx.moveTo(width * 0.04, height * 0.22);
      ctx.lineTo(width * 0.96, height * 0.18);
      ctx.lineTo(width * 0.93, height * 0.82);
      ctx.lineTo(width * 0.02, height * 0.78);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = secondary;
      ctx.lineWidth = 1;
      ctx.stroke();
      break;
    }

    case 'newspaper-clip': {
      const drawClip = () => {
        ctx.beginPath();
        ctx.moveTo(width * 0.03, height * 0.06);
        ctx.lineTo(width * 0.97, height * 0.04);
        ctx.lineTo(width * 0.95, height * 0.94);
        ctx.lineTo(width * 0.04, height * 0.96);
        ctx.closePath();
      };
      applyStickerOutline(drawClip, 4);
      drawClip();
      ctx.fillStyle = accent;
      ctx.fill();
      ctx.strokeStyle = '#d6d3d1';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = secondary;
      ctx.fillRect(width * 0.1, height * 0.14, width * 0.8, height * 0.05);
      ctx.font = `800 ${Math.round(height * 0.22)}px Georgia, serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(options.label || 'SPECIAL EDITION', cx, height * 0.44);
      ctx.fillStyle = '#78716c';
      for (let i = 0; i < 3; i += 1) {
        ctx.fillRect(width * 0.12, height * (0.64 + i * 0.09), width * (0.76 - i * 0.12), height * 0.04);
      }
      break;
    }

    case 'document-dossier': {
      const drawFolder = () => {
        ctx.beginPath();
        ctx.moveTo(width * 0.08, height * 0.24);
        ctx.lineTo(width * 0.36, height * 0.24);
        ctx.lineTo(width * 0.44, height * 0.32);
        ctx.lineTo(width * 0.92, height * 0.32);
        ctx.lineTo(width * 0.92, height * 0.88);
        ctx.lineTo(width * 0.08, height * 0.88);
        ctx.closePath();
      };
      applyStickerOutline(drawFolder, 5);
      // Peeking inner archival sheet
      ctx.fillStyle = '#faf8f2';
      ctx.fillRect(width * 0.16, height * 0.14, width * 0.68, height * 0.4);
      ctx.fillStyle = '#94a3b8';
      for (let i = 0; i < 3; i += 1) {
        ctx.fillRect(width * 0.22, height * (0.19 + i * 0.05), width * 0.54, height * 0.02);
      }
      drawFolder();
      ctx.fillStyle = accent;
      ctx.fill();
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.35)';
      ctx.lineWidth = 2;
      ctx.stroke();
      // Folder label stamp
      ctx.fillStyle = secondary;
      ctx.fillRect(width * 0.2, height * 0.48, width * 0.6, height * 0.22);
      ctx.fillStyle = '#1c1917';
      ctx.font = `800 ${Math.max(16, Math.round(height * 0.12))}px "IBM Plex Mono", monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(options.label || 'CASE FILE', cx, height * 0.59, width * 0.54);
      break;
    }

    case 'medical-capsule': {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(-0.42);
      const cw = width * 0.72;
      const ch = height * 0.34;
      const r = ch / 2;
      const drawCap = () => {
        ctx.beginPath();
        ctx.roundRect(-cw / 2, -ch / 2, cw, ch, r);
      };
      applyStickerOutline(drawCap, 5);
      // Left colored half
      ctx.save();
      drawCap();
      ctx.clip();
      ctx.fillStyle = accent;
      ctx.fillRect(-cw / 2, -ch / 2, cw / 2, ch);
      ctx.fillStyle = secondary;
      ctx.fillRect(0, -ch / 2, cw / 2, ch);
      // Gloss specular highlight
      ctx.fillStyle = 'rgba(255,255,255,0.34)';
      ctx.beginPath();
      ctx.roundRect(-cw * 0.42, -ch * 0.34, cw * 0.84, ch * 0.22, ch * 0.11);
      ctx.fill();
      ctx.restore();
      drawCap();
      ctx.strokeStyle = 'rgba(15,23,42,0.45)';
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.restore();
      break;
    }

    case 'microscope': {
      const drawBody = () => {
        ctx.beginPath();
        ctx.roundRect(width * 0.2, height * 0.78, width * 0.6, height * 0.12, 8);
      };
      applyStickerOutline(drawBody, 4);
      // C-arm stand
      ctx.strokeStyle = secondary;
      ctx.lineWidth = Math.max(8, width * 0.085);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(width * 0.56, height * 0.52, height * 0.24, -Math.PI * 0.45, Math.PI * 0.45);
      ctx.stroke();
      // Optical tube
      ctx.save();
      ctx.translate(width * 0.44, height * 0.34);
      ctx.rotate(0.28);
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.roundRect(-width * 0.08, -height * 0.22, width * 0.16, height * 0.36, 6);
      ctx.fill();
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(-width * 0.055, -height * 0.27, width * 0.11, height * 0.07);
      ctx.fillRect(-width * 0.05, height * 0.14, width * 0.1, height * 0.08);
      ctx.restore();
      // Stage platform & illuminated specimen glow
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(width * 0.22, height * 0.6, width * 0.38, height * 0.06);
      ctx.fillStyle = 'rgba(56, 189, 248, 0.45)';
      ctx.beginPath();
      ctx.arc(width * 0.41, height * 0.58, width * 0.07, 0, Math.PI * 2);
      ctx.fill();
      // Base
      drawBody();
      ctx.fillStyle = '#0f172a';
      ctx.fill();
      ctx.strokeStyle = accent;
      ctx.lineWidth = 2;
      ctx.stroke();
      break;
    }

    case 'parliament-dome': {
      const drawOutline = () => {
        ctx.beginPath();
        ctx.rect(width * 0.12, height * 0.56, width * 0.76, height * 0.32);
      };
      applyStickerOutline(drawOutline, 5);
      // Spire & dome
      ctx.fillStyle = accent;
      ctx.fillRect(cx - 2, height * 0.1, 4, height * 0.12);
      ctx.beginPath();
      ctx.arc(cx, height * 0.44, width * 0.24, Math.PI, 0);
      ctx.closePath();
      ctx.fillStyle = accent;
      ctx.fill();
      // Drum
      ctx.fillStyle = secondary;
      ctx.fillRect(width * 0.28, height * 0.44, width * 0.44, height * 0.12);
      // Main portico & columns
      drawOutline();
      ctx.fillStyle = secondary;
      ctx.fill();
      ctx.fillStyle = '#1e293b';
      for (let i = 0; i < 6; i += 1) {
        const colX = width * (0.18 + i * 0.12);
        ctx.fillRect(colX, height * 0.6, width * 0.045, height * 0.24);
      }
      // Steps
      ctx.fillStyle = '#334155';
      ctx.fillRect(width * 0.08, height * 0.86, width * 0.84, height * 0.06);
      break;
    }

    case 'radio-tower': {
      const t = ((options.timeMs ?? 0) % 1800) / 1800;
      // Broadcast wave arcs
      for (let i = 0; i < 3; i += 1) {
        const rt = (t + i / 3) % 1;
        const r = Math.min(width, height) * (0.1 + rt * 0.34);
        ctx.save();
        ctx.strokeStyle = secondary;
        ctx.globalAlpha = 1 - rt;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(cx, height * 0.22, r, -Math.PI * 0.25, Math.PI * 0.25);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(cx, height * 0.22, r, Math.PI * 0.75, Math.PI * 1.25);
        ctx.stroke();
        ctx.restore();
      }
      // Lattice truss tower
      ctx.strokeStyle = accent;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(cx, height * 0.2);
      ctx.lineTo(width * 0.3, height * 0.9);
      ctx.moveTo(cx, height * 0.2);
      ctx.lineTo(width * 0.7, height * 0.9);
      ctx.moveTo(width * 0.38, height * 0.52);
      ctx.lineTo(width * 0.62, height * 0.52);
      ctx.moveTo(width * 0.34, height * 0.72);
      ctx.lineTo(width * 0.66, height * 0.72);
      ctx.stroke();
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(cx, height * 0.2, 7, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'archive-photo': {
      const drawFrame = () => {
        ctx.beginPath();
        ctx.rect(width * 0.08, height * 0.08, width * 0.84, height * 0.84);
      };
      applyStickerOutline(drawFrame, 5);
      drawFrame();
      ctx.fillStyle = '#f8f5ec';
      ctx.fill();
      // Sepia archival inset with horizon mountains & sun
      ctx.fillStyle = '#d6c7ae';
      ctx.fillRect(width * 0.14, height * 0.15, width * 0.72, height * 0.54);
      ctx.fillStyle = '#78716c';
      ctx.beginPath();
      ctx.moveTo(width * 0.14, height * 0.69);
      ctx.lineTo(width * 0.38, height * 0.38);
      ctx.lineTo(width * 0.56, height * 0.56);
      ctx.lineTo(width * 0.74, height * 0.34);
      ctx.lineTo(width * 0.86, height * 0.69);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#57534e';
      ctx.font = `700 ${Math.max(16, Math.round(height * 0.1))}px "IBM Plex Mono", monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(options.label || 'ARCHIVE 01', cx, height * 0.8, width * 0.74);
      break;
    }

    case 'vessel-silhouette': {
      const drawVessel = () => {
        ctx.beginPath();
        ctx.moveTo(width * 0.08, height * 0.64);
        ctx.lineTo(width * 0.92, height * 0.64);
        ctx.lineTo(width * 0.8, height * 0.84);
        ctx.lineTo(width * 0.18, height * 0.84);
        ctx.closePath();
      };
      applyStickerOutline(drawVessel, 4);
      // Superstructure & radar mast
      ctx.fillStyle = '#475569';
      ctx.fillRect(width * 0.34, height * 0.42, width * 0.32, height * 0.22);
      ctx.fillStyle = secondary;
      ctx.fillRect(width * 0.4, height * 0.47, width * 0.2, height * 0.06);
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(width * 0.48, height * 0.22, width * 0.04, height * 0.2);
      drawVessel();
      ctx.fillStyle = accent;
      ctx.fill();
      // Waterline shimmer
      ctx.strokeStyle = secondary;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(width * 0.05, height * 0.86);
      ctx.lineTo(width * 0.95, height * 0.86);
      ctx.stroke();
      break;
    }

    case 'satellite-orbit': {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(-0.32);
      // Solar array wings
      ctx.fillStyle = '#0369a1';
      ctx.strokeStyle = accent;
      ctx.lineWidth = 2;
      ctx.fillRect(-width * 0.44, -height * 0.14, width * 0.3, height * 0.28);
      ctx.strokeRect(-width * 0.44, -height * 0.14, width * 0.3, height * 0.28);
      ctx.fillRect(width * 0.14, -height * 0.14, width * 0.3, height * 0.28);
      ctx.strokeRect(width * 0.14, -height * 0.14, width * 0.3, height * 0.28);
      // Gold foil bus
      ctx.fillStyle = secondary;
      ctx.beginPath();
      ctx.roundRect(-width * 0.12, -height * 0.18, width * 0.24, height * 0.36, 6);
      ctx.fill();
      // Dish antenna
      ctx.beginPath();
      ctx.arc(0, height * 0.26, width * 0.09, Math.PI, 0);
      ctx.strokeStyle = '#f8fafc';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.restore();
      break;
    }

    case 'gavel-scales': {
      ctx.strokeStyle = accent;
      ctx.lineWidth = 4;
      // Pillar & crossbar
      ctx.beginPath();
      ctx.moveTo(cx, height * 0.18);
      ctx.lineTo(cx, height * 0.84);
      ctx.moveTo(width * 0.18, height * 0.28);
      ctx.lineTo(width * 0.82, height * 0.28);
      ctx.moveTo(width * 0.3, height * 0.84);
      ctx.lineTo(width * 0.7, height * 0.84);
      ctx.stroke();
      // Left & right pans
      for (const px of [width * 0.22, width * 0.78]) {
        ctx.strokeStyle = secondary;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(px, height * 0.28);
        ctx.lineTo(px - width * 0.1, height * 0.56);
        ctx.moveTo(px, height * 0.28);
        ctx.lineTo(px + width * 0.1, height * 0.56);
        ctx.stroke();
        ctx.fillStyle = accent;
        ctx.beginPath();
        ctx.arc(px, height * 0.56, width * 0.11, 0, Math.PI);
        ctx.fill();
      }
      break;
    }

    case 'neural-network': {
      const pulse = 0.5 + 0.5 * Math.sin(((options.timeMs ?? 0) / 1000) * 3.5);
      const nodes: Array<[number, number]> = [
        [0.18, 0.3], [0.18, 0.7], [0.5, 0.2], [0.5, 0.5], [0.5, 0.8], [0.82, 0.35], [0.82, 0.65],
      ];
      ctx.strokeStyle = accent;
      ctx.lineWidth = 2;
      ctx.globalAlpha = 0.55;
      for (const a of [0, 1]) {
        for (const b of [2, 3, 4]) {
          ctx.beginPath();
          ctx.moveTo(width * nodes[a][0], height * nodes[a][1]);
          ctx.lineTo(width * nodes[b][0], height * nodes[b][1]);
          ctx.stroke();
        }
      }
      for (const a of [2, 3, 4]) {
        for (const b of [5, 6]) {
          ctx.beginPath();
          ctx.moveTo(width * nodes[a][0], height * nodes[a][1]);
          ctx.lineTo(width * nodes[b][0], height * nodes[b][1]);
          ctx.stroke();
        }
      }
      ctx.globalAlpha = 1;
      nodes.forEach(([nx, ny], idx) => {
        ctx.beginPath();
        ctx.arc(width * nx, height * ny, Math.min(width, height) * (idx === 3 ? 0.085 + pulse * 0.02 : 0.065), 0, Math.PI * 2);
        ctx.fillStyle = idx % 2 === 0 ? accent : secondary;
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.stroke();
      });
      break;
    }

    case 'person-presenter':
    case 'person-worker':
    case 'person-student': {
      const isWorker = preset === 'person-worker';
      const isStudent = preset === 'person-student';
      const skin = secondary;
      const jacket = accent;
      const headX = cx;
      const headY = height * 0.25;
      const headR = Math.min(width, height) * 0.115;
      const drawTorso = () => {
        ctx.beginPath();
        ctx.moveTo(width * 0.31, height * 0.88);
        ctx.lineTo(width * 0.34, height * 0.56);
        ctx.quadraticCurveTo(cx, height * 0.45, width * 0.66, height * 0.56);
        ctx.lineTo(width * 0.69, height * 0.88);
        ctx.closePath();
      };
      // Optional backpack gives the student a distinct silhouette.
      if (isStudent) {
        ctx.fillStyle = '#92400e';
        ctx.beginPath();
        ctx.roundRect(width * 0.19, height * 0.58, width * 0.2, height * 0.31, 12);
        ctx.fill();
      }
      // Arms are drawn behind the torso; the presenter gestures, the worker holds a tool.
      ctx.strokeStyle = skin;
      ctx.lineWidth = Math.max(12, width * 0.075);
      ctx.lineCap = 'round';
      ctx.beginPath();
      if (isWorker) {
        ctx.moveTo(width * 0.35, height * 0.59);
        ctx.lineTo(width * 0.2, height * 0.75);
        ctx.lineTo(width * 0.24, height * 0.88);
        ctx.moveTo(width * 0.65, height * 0.59);
        ctx.lineTo(width * 0.79, height * 0.73);
      } else if (isStudent) {
        ctx.moveTo(width * 0.35, height * 0.59);
        ctx.lineTo(width * 0.23, height * 0.76);
        ctx.moveTo(width * 0.65, height * 0.59);
        ctx.lineTo(width * 0.77, height * 0.76);
      } else {
        ctx.moveTo(width * 0.35, height * 0.59);
        ctx.lineTo(width * 0.18, height * 0.47);
        ctx.moveTo(width * 0.65, height * 0.59);
        ctx.lineTo(width * 0.82, height * 0.4);
      }
      ctx.stroke();
      applyStickerOutline(drawTorso, 5);
      drawTorso();
      ctx.fillStyle = jacket;
      ctx.fill();
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 2;
      ctx.stroke();
      // Clothing details distinguish each role without relying on stereotypes.
      if (isWorker) {
        ctx.fillStyle = '#fef3c7';
        ctx.fillRect(width * 0.43, height * 0.58, width * 0.045, height * 0.29);
        ctx.fillRect(width * 0.53, height * 0.58, width * 0.045, height * 0.29);
        ctx.fillStyle = '#334155';
        ctx.fillRect(width * 0.76, height * 0.65, width * 0.035, height * 0.2);
      } else if (isStudent) {
        ctx.fillStyle = '#f8fafc';
        ctx.beginPath();
        ctx.moveTo(cx, height * 0.57);
        ctx.lineTo(width * 0.43, height * 0.68);
        ctx.lineTo(cx, height * 0.79);
        ctx.lineTo(width * 0.57, height * 0.68);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#7c2d12';
        ctx.fillRect(width * 0.42, height * 0.84, width * 0.16, height * 0.035);
      } else {
        ctx.strokeStyle = '#f8fafc';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(cx, height * 0.57);
        ctx.lineTo(cx, height * 0.85);
        ctx.stroke();
        ctx.fillStyle = '#f8fafc';
        ctx.beginPath();
        ctx.moveTo(cx, height * 0.58);
        ctx.lineTo(width * 0.44, height * 0.69);
        ctx.lineTo(cx, height * 0.75);
        ctx.lineTo(width * 0.56, height * 0.69);
        ctx.closePath();
        ctx.fill();
      }
      // Neck and face.
      ctx.fillStyle = skin;
      ctx.fillRect(cx - width * 0.055, height * 0.37, width * 0.11, height * 0.1);
      ctx.beginPath();
      ctx.arc(headX, headY, headR, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#7c4a35';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      // Hair and simple facial features.
      ctx.fillStyle = isWorker ? '#292524' : '#3f2d27';
      ctx.beginPath();
      ctx.arc(headX, headY - headR * 0.1, headR * 1.02, Math.PI * 1.05, Math.PI * 1.95);
      ctx.fill();
      ctx.fillStyle = '#1f2937';
      ctx.beginPath();
      ctx.arc(headX - headR * 0.34, headY, 2.5, 0, Math.PI * 2);
      ctx.arc(headX + headR * 0.34, headY, 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#7c4a35';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(headX, headY + headR * 0.18, headR * 0.25, 0.15, Math.PI - 0.15);
      ctx.stroke();
      if (isWorker) {
        // Safety helmet and brim.
        ctx.fillStyle = '#facc15';
        ctx.beginPath();
        ctx.arc(headX, headY - headR * 0.38, headR * 1.12, Math.PI, 0);
        ctx.fill();
        ctx.fillRect(headX - headR * 1.12, headY - headR * 0.4, headR * 2.24, headR * 0.16);
      } else if (isStudent) {
        // Simple cap, intentionally generic and non-institutional.
        ctx.fillStyle = '#312e81';
        ctx.beginPath();
        ctx.arc(headX, headY - headR * 0.35, headR * 1.02, Math.PI, 0);
        ctx.fill();
        ctx.fillRect(headX - headR * 1.25, headY - headR * 0.25, headR * 2.5, headR * 0.08);
      }
      // Presenter gesture: a small pointer-like cue held in the raised hand.
      if (!isWorker && !isStudent) {
        ctx.strokeStyle = '#f8fafc';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(width * 0.82, height * 0.4);
        ctx.lineTo(width * 0.9, height * 0.27);
        ctx.stroke();
      }
      break;
    }

  }

  ctx.restore();
}
