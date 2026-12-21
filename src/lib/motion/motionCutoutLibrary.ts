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
  | 'neural-network'
  | 'person-presenter'
  | 'person-worker'
  | 'person-student'
  | 'person-doctor'
  | 'person-farmer'
  | 'person-journalist'
  | 'animal-bird'
  | 'animal-elephant'
  | 'animal-fish'
  | 'vehicle-car'
  | 'vehicle-train'
  | 'architecture-house'
  | 'architecture-factory'
  | 'nature-tree'
  | 'nature-mountain'
  | 'nature-wave'
  | 'food-apple'
  | 'food-bowl'
  | 'everyday-book'
  | 'everyday-lamp'
  | 'editorial-megaphone'
  | 'business-storefront'
  | 'business-shopping-bag'
  | 'person-nurse'
  | 'person-child'
  | 'animal-dog'
  | 'animal-lion'
  | 'animal-butterfly'
  | 'science-dna'
  | 'technology-server';

export const ILLUSTRATION_CATALOG: Array<{
  id: IllustrationPresetId;
  name: string;
  category: 'documentary' | 'geography' | 'scrapbook' | 'science' | 'civic' | 'people' | 'nature' | 'vehicles' | 'architecture' | 'everyday-objects' | 'editorial' | 'business-finance' | 'technology';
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
  { id: 'person-doctor', name: 'Doctor Character', category: 'people', defaultColor: '#0f766e', defaultSecondary: '#e8b995' },
  { id: 'person-farmer', name: 'Farmer Character', category: 'people', defaultColor: '#65a30d', defaultSecondary: '#c58f68' },
  { id: 'person-journalist', name: 'Journalist Character', category: 'people', defaultColor: '#7c3aed', defaultSecondary: '#d9aa87' },
  { id: 'animal-bird', name: 'Songbird', category: 'nature', defaultColor: '#0ea5e9', defaultSecondary: '#facc15' },
  { id: 'animal-elephant', name: 'Elephant', category: 'nature', defaultColor: '#64748b', defaultSecondary: '#cbd5e1' },
  { id: 'animal-fish', name: 'Fish', category: 'nature', defaultColor: '#0891b2', defaultSecondary: '#fbbf24' },
  { id: 'vehicle-car', name: 'Passenger Car', category: 'vehicles', defaultColor: '#dc2626', defaultSecondary: '#cbd5e1' },
  { id: 'vehicle-train', name: 'Passenger Train', category: 'vehicles', defaultColor: '#2563eb', defaultSecondary: '#e2e8f0' },
  { id: 'architecture-house', name: 'Family Home', category: 'architecture', defaultColor: '#b45309', defaultSecondary: '#fef3c7' },
  { id: 'architecture-factory', name: 'Industrial Factory', category: 'architecture', defaultColor: '#475569', defaultSecondary: '#94a3b8' },
  { id: 'nature-tree', name: 'Canopy Tree', category: 'nature', defaultColor: '#15803d', defaultSecondary: '#86efac' },
  { id: 'nature-mountain', name: 'Mountain Range', category: 'nature', defaultColor: '#64748b', defaultSecondary: '#cbd5e1' },
  { id: 'nature-wave', name: 'Ocean Wave', category: 'nature', defaultColor: '#0284c7', defaultSecondary: '#7dd3fc' },
  { id: 'food-apple', name: 'Fresh Apple', category: 'everyday-objects', defaultColor: '#dc2626', defaultSecondary: '#fca5a5' },
  { id: 'food-bowl', name: 'Meal Bowl', category: 'everyday-objects', defaultColor: '#d97706', defaultSecondary: '#fde68a' },
  { id: 'everyday-book', name: 'Hardcover Book', category: 'everyday-objects', defaultColor: '#7c3aed', defaultSecondary: '#c4b5fd' },
  { id: 'everyday-lamp', name: 'Desk Lamp', category: 'everyday-objects', defaultColor: '#ca8a04', defaultSecondary: '#fef08a' },
  { id: 'editorial-megaphone', name: 'Editorial Megaphone', category: 'editorial', defaultColor: '#dc2626', defaultSecondary: '#fecaca' },
  { id: 'business-storefront', name: 'Retail Storefront', category: 'business-finance', defaultColor: '#0f766e', defaultSecondary: '#99f6e4' },
  { id: 'business-shopping-bag', name: 'Shopping Bag', category: 'business-finance', defaultColor: '#7c3aed', defaultSecondary: '#ddd6fe' },
  { id: 'person-nurse', name: 'Nurse Character', category: 'people', defaultColor: '#0e7490', defaultSecondary: '#d7a58a' },
  { id: 'person-child', name: 'Child Character', category: 'people', defaultColor: '#ea580c', defaultSecondary: '#d9aa87' },
  { id: 'animal-dog', name: 'Dog', category: 'nature', defaultColor: '#a16207', defaultSecondary: '#e7c9a5' },
  { id: 'animal-lion', name: 'Lion', category: 'nature', defaultColor: '#d97706', defaultSecondary: '#fcd34d' },
  { id: 'animal-butterfly', name: 'Butterfly', category: 'nature', defaultColor: '#7c3aed', defaultSecondary: '#f0abfc' },
  { id: 'science-dna', name: 'DNA Helix', category: 'science', defaultColor: '#0d9488', defaultSecondary: '#67e8f9' },
  { id: 'technology-server', name: 'Server Rack', category: 'technology', defaultColor: '#334155', defaultSecondary: '#38bdf8' },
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
    visualState?: 'default' | 'cruising' | 'braking' | 'stopped' | 'accelerating';
    groundShadow?: boolean;
    facing?: 'left' | 'right';
    brakeActive?: boolean;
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
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#292524';
      if (options.label) {
        let labelFont = Math.round(height * 0.2);
        const maxLabelWidth = width * 0.78;
        ctx.font = `800 ${labelFont}px Georgia, serif`;
        while (labelFont > 9 && ctx.measureText(options.label).width > maxLabelWidth) {
          labelFont -= 1;
          ctx.font = `800 ${labelFont}px Georgia, serif`;
        }
        ctx.fillText(options.label, cx, height * 0.44, maxLabelWidth);
      } else {
        // Split the editorial slug into two intentional lines so it never
        // escapes the paper tile or collides with neighboring atlas cells.
        ctx.font = `800 ${Math.round(height * 0.15)}px Georgia, serif`;
        ctx.fillText('SPECIAL', cx, height * 0.34, width * 0.8);
        ctx.fillText('EDITION', cx, height * 0.49, width * 0.8);
      }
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
      const drawArms = () => {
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
      };
      ctx.lineCap = 'round';
      ctx.lineWidth = Math.max(12, width * 0.075);
      applyStickerOutline(drawArms, Math.max(8, ctx.lineWidth / 2 + 4));
      drawArms();
      ctx.strokeStyle = skin;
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
      const drawHead = () => {
        ctx.beginPath();
        ctx.arc(headX, headY, headR, 0, Math.PI * 2);
      };
      applyStickerOutline(drawHead, 4);
      drawHead();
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

    case 'person-doctor':
    case 'person-farmer':
    case 'person-journalist': {
      const doctor = preset === 'person-doctor';
      const farmer = preset === 'person-farmer';
      const skin = secondary;
      const headRadius = Math.min(width, height) * 0.115;
      const headY = height * 0.25;

      const drawArms = () => {
        ctx.beginPath();
        ctx.moveTo(width * 0.34, height * 0.59);
        ctx.lineTo(width * 0.2, height * 0.77);
        ctx.moveTo(width * 0.66, height * 0.59);
        ctx.lineTo(width * 0.8, height * 0.76);
      };
      ctx.lineWidth = Math.max(12, width * 0.07);
      ctx.lineCap = 'round';
      applyStickerOutline(drawArms, Math.max(8, ctx.lineWidth / 2 + 4));
      drawArms();
      ctx.strokeStyle = skin;
      ctx.stroke();

      const drawBody = () => {
        ctx.beginPath();
        ctx.moveTo(width * 0.31, height * 0.88);
        ctx.lineTo(width * 0.34, height * 0.55);
        ctx.quadraticCurveTo(cx, height * 0.47, width * 0.66, height * 0.55);
        ctx.lineTo(width * 0.69, height * 0.88);
        ctx.closePath();
      };
      applyStickerOutline(drawBody, 5);
      drawBody();
      ctx.fillStyle = doctor ? '#f8fafc' : farmer ? '#65a30d' : accent;
      ctx.fill();
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 2;
      ctx.stroke();

      if (doctor) {
        // Coat lapels and pocket make the white uniform read as a lab coat.
        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(width * 0.38, height * 0.57);
        ctx.lineTo(width * 0.46, height * 0.68);
        ctx.lineTo(cx, height * 0.61);
        ctx.moveTo(width * 0.62, height * 0.57);
        ctx.lineTo(width * 0.54, height * 0.68);
        ctx.lineTo(cx, height * 0.61);
        ctx.stroke();

        ctx.strokeStyle = '#0f766e';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(cx, height * 0.61);
        ctx.lineTo(cx, height * 0.83);
        ctx.stroke();

        // Stethoscope loop and chest piece.
        ctx.strokeStyle = '#0f766e';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(width * 0.43, height * 0.62);
        ctx.lineTo(width * 0.43, height * 0.72);
        ctx.quadraticCurveTo(width * 0.43, height * 0.79, cx, height * 0.79);
        ctx.quadraticCurveTo(width * 0.57, height * 0.79, width * 0.57, height * 0.72);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(width * 0.57, height * 0.73, width * 0.025, 0, Math.PI * 2);
        ctx.fillStyle = '#0ea5e9';
        ctx.fill();
        ctx.strokeStyle = '#0f766e';
        ctx.lineWidth = 1.5;
        ctx.stroke();

        ctx.fillStyle = '#0ea5e9';
        ctx.fillRect(width * 0.54, height * 0.58, width * 0.09, height * 0.08);
      } else if (farmer) {
        // Small workwear details keep the green outfit distinct without
        // making the character depend on a floating hat for recognition.
        ctx.fillStyle = '#854d0e';
        ctx.fillRect(width * 0.43, height * 0.59, width * 0.14, height * 0.045);
        ctx.strokeStyle = '#d9f99d';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(width * 0.5, height * 0.64);
        ctx.lineTo(width * 0.5, height * 0.86);
        ctx.stroke();
      } else {
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(width * 0.53, height * 0.6, width * 0.1, height * 0.12);
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(width * 0.4, height * 0.6, width * 0.1, height * 0.035);
      }

      ctx.fillStyle = skin;
      ctx.fillRect(cx - width * 0.05, height * 0.36, width * 0.1, height * 0.1);
      const drawFace = () => {
        ctx.beginPath();
        ctx.arc(cx, headY, headRadius, 0, Math.PI * 2);
      };
      applyStickerOutline(drawFace, 4);
      drawFace();
      ctx.fill();
      ctx.strokeStyle = '#7c4a35';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.fillStyle = '#292524';
      ctx.beginPath();
      ctx.arc(cx, headY - headRadius * 0.12, headRadius, Math.PI, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#1f2937';
      ctx.beginPath();
      ctx.arc(cx - headRadius * 0.32, headY, 2.5, 0, Math.PI * 2);
      ctx.arc(cx + headRadius * 0.32, headY, 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#7c4a35';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(cx, headY + headRadius * 0.18, headRadius * 0.25, 0.15, Math.PI - 0.15);
      ctx.stroke();

      if (doctor) {
        // A compact clinical cap sits on the head rather than floating above it.
        ctx.fillStyle = '#f8fafc';
        ctx.beginPath();
        ctx.roundRect(cx - headRadius * 0.78, headY - headRadius * 1.24, headRadius * 1.56, headRadius * 0.3, 2);
        ctx.fill();
        ctx.strokeStyle = '#0f766e';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      } else if (farmer) {
        // Seat the brim across the forehead and overlap the crown with it;
        // the shared silhouette avoids the detached/floating-hat appearance.
        ctx.fillStyle = '#a16207';
        ctx.beginPath();
        ctx.ellipse(cx, headY - headRadius * 0.58, headRadius * 1.95, headRadius * 0.3, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#854d0e';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.beginPath();
        ctx.roundRect(cx - headRadius * 0.78, headY - headRadius * 1.42, headRadius * 1.56, headRadius * 0.9, 5);
        ctx.fill();
        ctx.strokeStyle = '#854d0e';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
      break;
    }
    case 'animal-bird': {
      const birdBody=()=>{ctx.beginPath();ctx.ellipse(cx,height*.52,width*.28,height*.19,-.12,0,Math.PI*2);};
      applyStickerOutline(birdBody,5);birdBody();ctx.fillStyle=accent;ctx.fill();ctx.strokeStyle='#334155';ctx.lineWidth=2;ctx.stroke();
      ctx.fillStyle=secondary;ctx.beginPath();ctx.ellipse(cx-width*.04,height*.49,width*.16,height*.12,-.5,0,Math.PI*2);ctx.fill();
      ctx.fillStyle=accent;ctx.beginPath();ctx.arc(width*.68,height*.34,width*.12,0,Math.PI*2);ctx.fill();
      ctx.fillStyle='#f59e0b';ctx.beginPath();ctx.moveTo(width*.78,height*.34);ctx.lineTo(width*.91,height*.39);ctx.lineTo(width*.78,height*.43);ctx.closePath();ctx.fill();
      const birdLegs=()=>{ctx.beginPath();ctx.moveTo(width*.43,height*.67);ctx.lineTo(width*.41,height*.84);ctx.moveTo(width*.58,height*.67);ctx.lineTo(width*.6,height*.84);};ctx.lineCap='round';ctx.lineWidth=5;applyStickerOutline(birdLegs,6);birdLegs();ctx.strokeStyle=accent;ctx.stroke();ctx.fillStyle='#0f172a';ctx.beginPath();ctx.arc(width*.71,height*.31,3,0,Math.PI*2);ctx.fill();break;
    }
    case 'animal-elephant': {
      const elephantBody=()=>{ctx.beginPath();ctx.ellipse(cx,height*.52,width*.31,height*.24,0,0,Math.PI*2);ctx.arc(width*.68,height*.39,width*.18,0,Math.PI*2);};
      applyStickerOutline(elephantBody,5);elephantBody();ctx.fillStyle=accent;ctx.fill();
      const elephantEar=()=>{ctx.beginPath();ctx.ellipse(width*.56,height*.4,width*.15,height*.2,-.2,0,Math.PI*2);};applyStickerOutline(elephantEar,4);elephantEar();ctx.fillStyle=secondary;ctx.fill();
      const elephantTrunk=()=>{ctx.beginPath();ctx.moveTo(width*.78,height*.48);ctx.quadraticCurveTo(width*.86,height*.66,width*.76,height*.72);};ctx.lineCap='round';ctx.lineWidth=Math.max(12,width*.08);applyStickerOutline(elephantTrunk,Math.max(9,ctx.lineWidth/2+4));elephantTrunk();ctx.strokeStyle=accent;ctx.stroke();
      const elephantLegs=()=>{ctx.beginPath();ctx.rect(width*.34,height*.65,width*.1,height*.2);ctx.rect(width*.58,height*.65,width*.1,height*.2);};applyStickerOutline(elephantLegs,5);elephantLegs();ctx.fillStyle=accent;ctx.fill();break;
    }
    case 'animal-fish': {
      const fishBody=()=>{ctx.beginPath();ctx.ellipse(cx,height*.5,width*.31,height*.2,0,0,Math.PI*2);ctx.moveTo(width*.22,height*.5);ctx.lineTo(width*.05,height*.32);ctx.lineTo(width*.05,height*.68);ctx.closePath();};
      applyStickerOutline(fishBody,5);fishBody();ctx.fillStyle=accent;ctx.fill();
      const fishFin=()=>{ctx.beginPath();ctx.moveTo(cx,height*.34);ctx.lineTo(width*.57,height*.18);ctx.lineTo(width*.65,height*.37);ctx.closePath();};applyStickerOutline(fishFin,4);fishFin();ctx.fillStyle=secondary;ctx.fill();ctx.fillStyle='#0f172a';ctx.beginPath();ctx.arc(width*.72,height*.46,4,0,Math.PI*2);ctx.fill();break;
    }
    case 'vehicle-car': {
      const isBraking =
        Boolean(options.brakeActive) ||
        options.visualState === 'braking' ||
        options.visualState === 'stopped';
      const isStopped = options.visualState === 'stopped';
      const wheelSpin = isStopped ? 0 : ((options.timeMs ?? 0) / 1000) * (isBraking ? 2.2 : 6.2);

      ctx.save();
      if (options.facing === 'left') {
        ctx.translate(width, 0);
        ctx.scale(-1, 1);
      }

      // Ground contact shadow beneath chassis & tires for spatial grounding
      if (options.groundShadow !== false) {
        ctx.save();
        ctx.fillStyle = 'rgba(2, 6, 23, 0.34)';
        ctx.beginPath();
        ctx.ellipse(width * 0.52, height * 0.81, width * 0.43, height * 0.085, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Active crimson brake-light glow aura (behind rear tail light)
      if (isBraking) {
        ctx.save();
        const glowX = width * 0.09;
        const glowY = height * 0.56;
        const glowR = Math.max(width * 0.24, height * 0.34);
        const brakeGlow = ctx.createRadialGradient?.(glowX, glowY, 2, glowX, glowY, glowR);
        if (brakeGlow?.addColorStop) {
          brakeGlow.addColorStop(0, 'rgba(239, 68, 68, 0.92)');
          brakeGlow.addColorStop(0.38, 'rgba(220, 38, 38, 0.48)');
          brakeGlow.addColorStop(1, 'rgba(220, 38, 38, 0)');
          ctx.fillStyle = brakeGlow;
        } else {
          ctx.fillStyle = 'rgba(239, 68, 68, 0.55)';
        }
        ctx.beginPath();
        ctx.arc(glowX, glowY, glowR, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Subtle warm headlight cone ahead of front nose
      ctx.save();
      const headCone = ctx.createLinearGradient?.(width * 0.91, height * 0.57, width * 1.04, height * 0.62);
      if (headCone?.addColorStop) {
        headCone.addColorStop(0, 'rgba(254, 240, 138, 0.45)');
        headCone.addColorStop(1, 'rgba(254, 240, 138, 0)');
        ctx.fillStyle = headCone;
      } else {
        ctx.fillStyle = 'rgba(254, 240, 138, 0.22)';
      }
      ctx.beginPath();
      ctx.moveTo(width * 0.91, height * 0.54);
      ctx.lineTo(width * 1.03, height * 0.47);
      ctx.lineTo(width * 1.03, height * 0.70);
      ctx.lineTo(width * 0.91, height * 0.63);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // Main sculpted car silhouette (facing right: rear on left, hood/headlight on right)
      const body = () => {
        ctx.beginPath();
        ctx.moveTo(width * 0.09, height * 0.67);
        ctx.lineTo(width * 0.10, height * 0.50);
        ctx.quadraticCurveTo(width * 0.13, height * 0.44, width * 0.21, height * 0.43);
        ctx.lineTo(width * 0.33, height * 0.24);
        ctx.quadraticCurveTo(width * 0.48, height * 0.19, width * 0.62, height * 0.24);
        ctx.lineTo(width * 0.76, height * 0.43);
        ctx.quadraticCurveTo(width * 0.90, height * 0.45, width * 0.93, height * 0.54);
        ctx.lineTo(width * 0.93, height * 0.69);
        ctx.quadraticCurveTo(width * 0.93, height * 0.73, width * 0.87, height * 0.73);
        ctx.lineTo(width * 0.14, height * 0.73);
        ctx.quadraticCurveTo(width * 0.09, height * 0.73, width * 0.09, height * 0.67);
        ctx.closePath();
      };
      applyStickerOutline(body, 5);
      body();
      const bodyGrad = ctx.createLinearGradient?.(0, height * 0.22, 0, height * 0.74);
      if (bodyGrad?.addColorStop) {
        bodyGrad.addColorStop(0, accent);
        bodyGrad.addColorStop(0.65, accent);
        bodyGrad.addColorStop(1, '#0f172a');
        ctx.fillStyle = bodyGrad;
      } else {
        ctx.fillStyle = accent;
      }
      ctx.fill();
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = Math.max(1.8, width * 0.014);
      ctx.stroke();

      // Top metallic roof sheen highlight
      ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
      ctx.beginPath();
      ctx.roundRect(width * 0.18, height * 0.47, width * 0.68, height * 0.055, 4);
      ctx.fill();

      // Greenhouse windows (front & rear separated by B-pillar)
      const winGrad = ctx.createLinearGradient?.(0, height * 0.25, 0, height * 0.46);
      if (winGrad?.addColorStop) {
        winGrad.addColorStop(0, '#bae6fd');
        winGrad.addColorStop(1, '#334155');
        ctx.fillStyle = winGrad;
      } else {
        ctx.fillStyle = '#bae6fd';
      }
      ctx.beginPath();
      ctx.moveTo(width * 0.25, height * 0.43);
      ctx.lineTo(width * 0.35, height * 0.28);
      ctx.lineTo(width * 0.50, height * 0.27);
      ctx.lineTo(width * 0.50, height * 0.44);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(width * 0.54, height * 0.27);
      ctx.lineTo(width * 0.61, height * 0.28);
      ctx.lineTo(width * 0.72, height * 0.44);
      ctx.lineTo(width * 0.54, height * 0.44);
      ctx.closePath();
      ctx.fill();

      // Door handle & side character line
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.45)';
      ctx.lineWidth = Math.max(1.2, width * 0.008);
      ctx.beginPath();
      ctx.moveTo(width * 0.16, height * 0.58);
      ctx.lineTo(width * 0.85, height * 0.58);
      ctx.stroke();
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(width * 0.45, height * 0.51, width * 0.065, height * 0.028);

      // Front headlight lamp (right)
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.roundRect(width * 0.86, height * 0.51, width * 0.065, height * 0.095, 3);
      ctx.fill();

      // Rear taillight / glowing crimson brake bar (left)
      ctx.fillStyle = isBraking ? '#ff2d2d' : '#991b1b';
      ctx.beginPath();
      ctx.roundRect(width * 0.088, height * 0.50, width * 0.055, height * 0.115, 3);
      ctx.fill();
      if (isBraking) {
        ctx.fillStyle = '#fecaca';
        ctx.fillRect(width * 0.094, height * 0.525, width * 0.032, height * 0.06);
      }

      // Wheels with sticker outline pass, rubber tire, alloy rim & rotating spokes
      const wheelR = Math.min(width * 0.095, height * 0.16);
      const wheelPositions = [width * 0.26, width * 0.74];
      const carWheels = () => {
        ctx.beginPath();
        for (const wx of wheelPositions) {
          ctx.moveTo(wx + wheelR, height * 0.72);
          ctx.arc(wx, height * 0.72, wheelR, 0, Math.PI * 2);
        }
      };
      applyStickerOutline(carWheels, 5);
      carWheels();
      ctx.fillStyle = '#0f172a';
      ctx.fill();
      for (const wx of wheelPositions) {
        ctx.fillStyle = '#cbd5e1';
        ctx.beginPath();
        ctx.arc(wx, height * 0.72, wheelR * 0.52, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#475569';
        ctx.lineWidth = Math.max(1.2, wheelR * 0.14);
        for (let s = 0; s < 3; s += 1) {
          const ang = wheelSpin + (s * Math.PI) / 3;
          ctx.beginPath();
          ctx.moveTo(wx - Math.cos(ang) * wheelR * 0.44, height * 0.72 - Math.sin(ang) * wheelR * 0.44);
          ctx.lineTo(wx + Math.cos(ang) * wheelR * 0.44, height * 0.72 + Math.sin(ang) * wheelR * 0.44);
          ctx.stroke();
        }
        ctx.fillStyle = '#1e293b';
        ctx.beginPath();
        ctx.arc(wx, height * 0.72, wheelR * 0.18, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
      break;
    }
    case 'vehicle-train': {
      const x=width*.13,y=height*.25,w=width*.74,h=height*.53;
      const trainBody=()=>{ctx.beginPath();ctx.roundRect(x,y,w,h,12);};
      applyStickerOutline(trainBody,5);trainBody();ctx.fillStyle=accent;ctx.fill();ctx.strokeStyle='#1e293b';ctx.lineWidth=3;ctx.stroke();
      for(let i=0;i<4;i++){ctx.fillStyle=secondary;ctx.fillRect(x+width*(.08+i*.17),y+height*.1,width*.12,height*.17);}
      ctx.fillStyle='#0f172a';ctx.fillRect(x+width*.08,y+height*.34,width*.58,height*.08);const trainBogie=()=>{ctx.beginPath();ctx.rect(x+width*.12,y+h,width*.1,height*.07);ctx.rect(x+width*.72,y+h,width*.1,height*.07);};applyStickerOutline(trainBogie,3);trainBogie();ctx.fillStyle='#334155';ctx.fill();break;
    }
    case 'architecture-house': {
      const houseBody=()=>{ctx.beginPath();ctx.rect(width*.2,height*.43,width*.6,height*.43);};
      applyStickerOutline(houseBody,5);houseBody();ctx.fillStyle=secondary;ctx.fill();
      const roof=()=>{ctx.beginPath();ctx.moveTo(width*.12,height*.46);ctx.lineTo(cx,height*.12);ctx.lineTo(width*.88,height*.46);ctx.closePath();};
      applyStickerOutline(roof,5);roof();ctx.fillStyle=accent;ctx.fill();ctx.strokeStyle='#334155';ctx.lineWidth=3;ctx.stroke();
      ctx.fillStyle='#78350f';ctx.fillRect(width*.44,height*.63,width*.14,height*.23);ctx.fillStyle='#93c5fd';ctx.fillRect(width*.27,height*.55,width*.12,height*.12);ctx.fillRect(width*.64,height*.55,width*.12,height*.12);break;
    }
    case 'architecture-factory': {
      const factory=()=>{ctx.beginPath();ctx.moveTo(width*.12,height*.48);ctx.lineTo(width*.3,height*.3);ctx.lineTo(width*.3,height*.48);ctx.lineTo(width*.49,height*.3);ctx.lineTo(width*.49,height*.48);ctx.lineTo(width*.88,height*.48);ctx.lineTo(width*.88,height*.88);ctx.lineTo(width*.12,height*.88);ctx.closePath();};
      applyStickerOutline(factory,5);factory();ctx.fillStyle=accent;ctx.fill();
      ctx.fillRect(width*.68,height*.12,width*.1,height*.36);ctx.fillStyle='#f8fafc';ctx.beginPath();ctx.arc(width*.73,height*.1,width*.07,0,Math.PI*2);ctx.fill();for(let i=0;i<4;i++){ctx.fillStyle='#fef3c7';ctx.fillRect(width*(.2+i*.17),height*.62,width*.1,height*.12);}break;
    }
    case 'nature-tree': {
      const trunk=()=>{ctx.beginPath();ctx.rect(cx-width*.07,height*.48,width*.14,height*.4);};
      applyStickerOutline(trunk,5);trunk();ctx.fillStyle='#854d0e';ctx.fill();
      const canopy=()=>{ctx.beginPath();ctx.arc(width*.5,height*.28,width*.24,0,Math.PI*2);ctx.arc(width*.34,height*.42,width*.18,0,Math.PI*2);ctx.arc(width*.67,height*.42,width*.18,0,Math.PI*2);ctx.arc(width*.5,height*.48,width*.2,0,Math.PI*2);};
      applyStickerOutline(canopy,5);canopy();ctx.fillStyle=accent;ctx.fill();break;
    }
    case 'nature-mountain': {
      const mountain=()=>{ctx.beginPath();ctx.moveTo(width*.04,height*.86);ctx.lineTo(width*.37,height*.2);ctx.lineTo(width*.55,height*.55);ctx.lineTo(width*.72,height*.3);ctx.lineTo(width*.98,height*.86);ctx.closePath();};
      applyStickerOutline(mountain,5);mountain();ctx.fillStyle=accent;ctx.fill();
      ctx.fillStyle=secondary;ctx.beginPath();ctx.moveTo(width*.28,height*.38);ctx.lineTo(width*.37,height*.2);ctx.lineTo(width*.46,height*.39);ctx.closePath();ctx.fill();ctx.fillStyle='#0f766e';ctx.fillRect(width*.04,height*.86,width*.94,height*.07);break;
    }
    case 'nature-wave': {
      const wave=()=>{ctx.beginPath();ctx.moveTo(width*.04,height*.68);ctx.bezierCurveTo(width*.25,height*.35,width*.48,height*.92,width*.72,height*.56);ctx.bezierCurveTo(width*.83,height*.4,width*.92,height*.47,width*.98,height*.4);ctx.lineTo(width*.98,height*.9);ctx.lineTo(width*.04,height*.9);ctx.closePath();};
      applyStickerOutline(wave,5);wave();ctx.fillStyle=accent;ctx.fill();
      ctx.strokeStyle=secondary;ctx.lineWidth=Math.max(5,width*.035);ctx.beginPath();ctx.moveTo(width*.08,height*.66);ctx.bezierCurveTo(width*.28,height*.38,width*.48,height*.82,width*.73,height*.55);ctx.stroke();break;
    }
    case 'food-apple': {
      const apple=()=>{ctx.beginPath();ctx.moveTo(cx,height*.3);ctx.bezierCurveTo(width*.1,height*.1,width*.12,height*.83,cx,height*.88);ctx.bezierCurveTo(width*.88,height*.83,width*.9,height*.1,cx,height*.3);ctx.closePath();};
      applyStickerOutline(apple,5);apple();ctx.fillStyle=accent;ctx.fill();
      const appleLeaf=()=>{ctx.beginPath();ctx.ellipse(width*.61,height*.18,width*.12,height*.06,-.5,0,Math.PI*2);};applyStickerOutline(appleLeaf,3);appleLeaf();ctx.fillStyle='#15803d';ctx.fill();const appleStem=()=>{ctx.beginPath();ctx.moveTo(cx,height*.31);ctx.lineTo(width*.55,height*.12);};ctx.lineCap='round';ctx.lineWidth=7;applyStickerOutline(appleStem,6);appleStem();ctx.strokeStyle='#854d0e';ctx.stroke();break;
    }
    case 'food-bowl': {
      const bowl=()=>{ctx.beginPath();ctx.moveTo(width*.12,height*.48);ctx.quadraticCurveTo(cx,height*.98,width*.88,height*.48);ctx.closePath();};
      applyStickerOutline(bowl,5);ctx.fillStyle=secondary;ctx.beginPath();ctx.ellipse(cx,height*.48,width*.4,height*.15,0,Math.PI,Math.PI*2);ctx.fill();bowl();ctx.fillStyle=accent;ctx.fill();
      ctx.strokeStyle='#78350f';ctx.lineWidth=4;ctx.beginPath();ctx.ellipse(cx,height*.48,width*.4,height*.15,0,0,Math.PI);ctx.stroke();for(let i=0;i<5;i++){ctx.fillStyle=['#16a34a','#dc2626','#facc15'][i%3];ctx.beginPath();ctx.arc(width*(.28+i*.11),height*(.44+(i%2)*.06),width*.045,0,Math.PI*2);ctx.fill();}break;
    }
    case 'everyday-book': {
      const book=()=>{ctx.beginPath();ctx.roundRect(width*.17,height*.14,width*.66,height*.72,8);};
      applyStickerOutline(book,5);book();ctx.fillStyle=accent;ctx.fill();ctx.strokeStyle='#1e293b';ctx.lineWidth=3;ctx.stroke();ctx.fillStyle=secondary;ctx.fillRect(width*.25,height*.22,width*.52,height*.56);ctx.strokeStyle=accent;ctx.lineWidth=3;ctx.strokeRect(width*.3,height*.28,width*.42,height*.44);ctx.fillStyle='#334155';ctx.fillRect(width*.4,height*.45,width*.22,height*.035);break;
    }
    case 'everyday-lamp': {
      const lampStand=()=>{ctx.beginPath();ctx.moveTo(cx,height*.82);ctx.lineTo(cx,height*.5);ctx.lineTo(width*.66,height*.31);};ctx.lineCap='round';ctx.lineWidth=12;applyStickerOutline(lampStand,10);lampStand();ctx.strokeStyle=accent;ctx.stroke();
      const lampShade=()=>{ctx.beginPath();ctx.moveTo(width*.42,height*.32);ctx.lineTo(width*.78,height*.32);ctx.lineTo(width*.7,height*.12);ctx.lineTo(width*.5,height*.12);ctx.closePath();};
      applyStickerOutline(lampShade,5);lampShade();ctx.fillStyle=secondary;ctx.fill();ctx.fillStyle=accent;ctx.fillRect(width*.3,height*.82,width*.4,height*.07);break;
    }
    case 'editorial-megaphone': {
      const megaphone=()=>{ctx.beginPath();ctx.moveTo(width*.16,height*.38);ctx.lineTo(width*.84,height*.16);ctx.lineTo(width*.84,height*.72);ctx.lineTo(width*.16,height*.56);ctx.closePath();};
      applyStickerOutline(megaphone,5);megaphone();ctx.fillStyle=accent;ctx.fill();ctx.strokeStyle='#334155';ctx.lineWidth=3;ctx.stroke();ctx.fillStyle=secondary;ctx.fillRect(width*.2,height*.4,width*.18,height*.14);const megaphoneHandle=()=>{ctx.beginPath();ctx.moveTo(width*.3,height*.57);ctx.lineTo(width*.42,height*.86);ctx.lineTo(width*.55,height*.86);ctx.lineTo(width*.47,height*.6);ctx.closePath();};applyStickerOutline(megaphoneHandle,4);megaphoneHandle();ctx.fillStyle='#475569';ctx.fill();break;
    }
    case 'business-storefront': {
      const storefront=()=>{ctx.beginPath();ctx.rect(width*.12,height*.28,width*.76,height*.58);};
      applyStickerOutline(storefront,5);storefront();ctx.fillStyle=secondary;ctx.fill();ctx.strokeStyle='#334155';ctx.lineWidth=2;ctx.stroke();
      ctx.fillStyle=secondary;ctx.fillRect(width*.15,height*.38,width*.7,height*.48);ctx.fillStyle=accent;ctx.fillRect(width*.12,height*.28,width*.76,height*.16);for(let i=0;i<5;i++){ctx.fillStyle=i%2?'#f8fafc':'#fca5a5';ctx.fillRect(width*(.14+i*.145),height*.28,width*.145,height*.16);}ctx.fillStyle='#0f172a';ctx.fillRect(width*.25,height*.55,width*.2,height*.31);ctx.fillRect(width*.57,height*.55,width*.19,height*.17);break;
    }
    case 'business-shopping-bag': {
      const shoppingBag=()=>{ctx.beginPath();ctx.roundRect(width*.18,height*.35,width*.64,height*.52,10);};
      applyStickerOutline(shoppingBag,5);shoppingBag();ctx.fillStyle=accent;ctx.fill();ctx.strokeStyle='#334155';ctx.lineWidth=3;ctx.stroke();const bagHandle=()=>{ctx.beginPath();ctx.arc(cx,height*.39,width*.17,Math.PI,0);};ctx.lineCap='round';ctx.lineWidth=8;applyStickerOutline(bagHandle,6);bagHandle();ctx.strokeStyle=secondary;ctx.stroke();break;
    }


  
    case 'person-nurse':
    case 'person-child': {
      const child=preset==='person-child', skin=secondary, headR=Math.min(width,height)*(child?.14:.115), headY=height*.25;
      const body=()=>{ctx.beginPath();ctx.moveTo(width*.3,height*.88);ctx.lineTo(width*.34,height*.55);ctx.quadraticCurveTo(cx,height*.47,width*.66,height*.55);ctx.lineTo(width*.7,height*.88);ctx.closePath();};
      const arms=()=>{ctx.beginPath();ctx.moveTo(width*.34,height*.59);ctx.lineTo(width*.18,height*.75);ctx.moveTo(width*.66,height*.59);ctx.lineTo(width*.82,height*.75);};
      ctx.lineWidth=Math.max(12,width*.075);ctx.lineCap='round';applyStickerOutline(arms,Math.max(8,ctx.lineWidth/2+4));arms();ctx.strokeStyle=skin;ctx.stroke();
      applyStickerOutline(body,5);body();ctx.fillStyle=child?accent:'#f8fafc';ctx.fill();ctx.strokeStyle='#334155';ctx.lineWidth=2;ctx.stroke();
      if(!child){ctx.fillStyle='#dc2626';ctx.fillRect(cx-width*.045,height*.62,width*.09,height*.18);ctx.fillRect(cx-width*.09,height*.665,width*.18,height*.07);}
      ctx.fillStyle=skin;ctx.fillRect(cx-width*.05,height*.36,width*.1,height*.1);
      const face=()=>{ctx.beginPath();ctx.arc(cx,headY,headR,0,Math.PI*2);};
      applyStickerOutline(face,4);face();ctx.fill();ctx.strokeStyle='#7c4a35';ctx.stroke();
      ctx.fillStyle='#3f2d27';ctx.beginPath();ctx.arc(cx,headY-headR*.12,headR,Math.PI,Math.PI*2);ctx.fill();ctx.fillStyle='#1f2937';ctx.beginPath();ctx.arc(cx-headR*.32,headY,2.5,0,Math.PI*2);ctx.arc(cx+headR*.32,headY,2.5,0,Math.PI*2);ctx.fill();break;
    }
    case 'animal-dog': {
      const dogBody=()=>{ctx.beginPath();ctx.ellipse(cx,height*.55,width*.28,height*.2,0,0,Math.PI*2);ctx.arc(width*.68,height*.39,width*.16,0,Math.PI*2);};
      applyStickerOutline(dogBody,5);dogBody();ctx.fillStyle=accent;ctx.fill();
      const leftEar=()=>{ctx.beginPath();ctx.ellipse(width*.57,height*.34,width*.08,height*.18,-.45,0,Math.PI*2);};
      const rightEar=()=>{ctx.beginPath();ctx.ellipse(width*.77,height*.34,width*.08,height*.18,.45,0,Math.PI*2);};
      applyStickerOutline(leftEar,3);leftEar();ctx.fillStyle=accent;ctx.fill();
      applyStickerOutline(rightEar,3);rightEar();ctx.fillStyle=accent;ctx.fill();
      const dogLimbs=()=>{ctx.beginPath();ctx.moveTo(width*.36,height*.66);ctx.lineTo(width*.34,height*.84);ctx.moveTo(width*.61,height*.66);ctx.lineTo(width*.63,height*.84);ctx.moveTo(width*.28,height*.5);ctx.quadraticCurveTo(width*.12,height*.35,width*.16,height*.26);};
      ctx.lineCap='round';ctx.lineWidth=10;applyStickerOutline(dogLimbs,8);dogLimbs();ctx.strokeStyle=accent;ctx.lineWidth=10;ctx.stroke();
      ctx.fillStyle='#0f172a';ctx.beginPath();ctx.arc(width*.73,height*.37,3,0,Math.PI*2);ctx.fill();break;
    }
    case 'animal-lion': {
      const lionMane=()=>{ctx.beginPath();ctx.arc(cx,height*.46,width*.34,0,Math.PI*2);};
      applyStickerOutline(lionMane,5);lionMane();ctx.fillStyle=accent;ctx.fill();const lionFace=()=>{ctx.beginPath();ctx.arc(cx,height*.47,width*.22,0,Math.PI*2);};applyStickerOutline(lionFace,4);lionFace();ctx.fillStyle=secondary;ctx.fill();ctx.fillStyle=accent;ctx.beginPath();ctx.arc(cx,height*.51,width*.14,0,Math.PI*2);ctx.fill();
      ctx.fillStyle='#0f172a';ctx.beginPath();ctx.arc(cx-width*.07,height*.44,3,0,Math.PI*2);ctx.arc(cx+width*.07,height*.44,3,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#78350f';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(cx,height*.52);ctx.lineTo(cx,height*.59);ctx.stroke();break;
    }
    case 'animal-butterfly': {
      const butterflyWings=()=>{ctx.beginPath();ctx.ellipse(width*.32,height*.4,width*.22,height*.29,-.5,0,Math.PI*2);ctx.ellipse(width*.68,height*.4,width*.22,height*.29,.5,0,Math.PI*2);ctx.ellipse(width*.34,height*.7,width*.15,height*.17,.5,0,Math.PI*2);ctx.ellipse(width*.66,height*.7,width*.15,height*.17,-.5,0,Math.PI*2);};
      applyStickerOutline(butterflyWings,5);butterflyWings();ctx.fillStyle=accent;ctx.fill();
      const butterflyBody=()=>{ctx.beginPath();ctx.moveTo(cx,height*.28);ctx.lineTo(cx,height*.76);ctx.moveTo(cx,height*.3);ctx.quadraticCurveTo(width*.38,height*.12,width*.34,height*.2);ctx.moveTo(cx,height*.3);ctx.quadraticCurveTo(width*.62,height*.12,width*.66,height*.2);};
      ctx.lineCap='round';ctx.lineWidth=5;applyStickerOutline(butterflyBody,5);butterflyBody();ctx.strokeStyle='#312e81';ctx.lineWidth=5;ctx.stroke();ctx.fillStyle=secondary;
      for(const [x,y] of [[.28,.4],[.72,.4],[.36,.7],[.64,.7]] as const){ctx.beginPath();ctx.arc(width*x,height*y,width*.045,0,Math.PI*2);ctx.fill();}break;
    }
    case 'science-dna': {
      ctx.strokeStyle=accent;ctx.lineWidth=Math.max(5,width*.035);ctx.beginPath();for(let i=0;i<=30;i++){const t=i/30,y=height*(.12+t*.76),x=cx+Math.sin(t*Math.PI*4)*width*.2;if(i===0)ctx.moveTo(x,y);else ctx.lineTo(x,y);}ctx.stroke();
      ctx.strokeStyle=secondary;ctx.beginPath();for(let i=0;i<=30;i++){const t=i/30,y=height*(.12+t*.76),x=cx-Math.sin(t*Math.PI*4)*width*.2;if(i===0)ctx.moveTo(x,y);else ctx.lineTo(x,y);}ctx.stroke();
      for(let i=0;i<9;i++){const t=i/8,y=height*(.14+t*.72),x1=cx+Math.sin(t*Math.PI*4)*width*.2,x2=cx-Math.sin(t*Math.PI*4)*width*.2;ctx.strokeStyle=i%2?secondary:accent;ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(x1,y);ctx.lineTo(x2,y);ctx.stroke();}break;
    }
    case 'technology-server': {
      const serverRack=()=>{ctx.beginPath();ctx.roundRect(width*.25,height*.08,width*.5,height*.84,10);};
      applyStickerOutline(serverRack,5);serverRack();ctx.fillStyle=accent;ctx.fill();ctx.strokeStyle='#0f172a';ctx.lineWidth=3;ctx.stroke();
      for(let i=0;i<4;i++){const y=height*(.16+i*.19);ctx.fillStyle='#0f172a';ctx.fillRect(width*.32,y,width*.36,height*.13);ctx.fillStyle=secondary;ctx.beginPath();ctx.arc(width*.38,y+height*.065,4,0,Math.PI*2);ctx.fill();ctx.fillStyle='#64748b';ctx.fillRect(width*.46,y+height*.045,width*.17,height*.04);}break;
    }

  }

  ctx.restore();
}
