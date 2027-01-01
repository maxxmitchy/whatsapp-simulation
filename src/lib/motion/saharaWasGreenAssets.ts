import * as THREE from 'three';

export type TrackResource = <T extends THREE.BufferGeometry | THREE.Material | THREE.Texture>(res: T) => T;

// ---------------------------------------------------------------------------
// Deterministic pseudo-random & noise helpers
// ---------------------------------------------------------------------------
function seeded(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function hash2(x: number, y: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

function smoothNoise2(x: number, y: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = hash2(ix, iy);
  const b = hash2(ix + 1, iy);
  const c = hash2(ix, iy + 1);
  const d = hash2(ix + 1, iy + 1);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

function fbm2(x: number, y: number, octaves = 4): number {
  let val = 0;
  let amp = 0.5;
  let freq = 1;
  for (let i = 0; i < octaves; i++) {
    val += smoothNoise2(x * freq, y * freq) * amp;
    freq *= 2.03;
    amp *= 0.5;
  }
  return val;
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

// ---------------------------------------------------------------------------
// Shared Terrain Height Functions (used both for meshes and grounding assets)
// ---------------------------------------------------------------------------
export function getBasinRiverCenterX(z: number): number {
  return Math.sin(z * 0.085 + 0.4) * 7.5 + Math.cos(z * 0.042 - 0.5) * 4.2;
}

export function getBasinHeight(x: number, z: number): number {
  // Natural palaeolake depression centered around (x=2, z=3)
  const dxLake = (x - 2.0) / 17.5;
  const dzLake = (z - 3.0) / 13.5;
  const lakeDist = Math.sqrt(dxLake * dxLake + dzLake * dzLake);
  const lakeDepression = -3.4 * (1 - smoothstep(0.32, 1.18, lakeDist));

  // Meandering ancient palaeochannel (wadi) feeding from north (z < 0) into lake and out south
  const riverX = getBasinRiverCenterX(z);
  const riverDist = Math.abs(x - riverX);
  const riverWidth = 3.2 + 1.4 * Math.sin(z * 0.07 + 1.1);
  const riverCarve = -2.35 * (1 - smoothstep(0.4, riverWidth * 1.45, riverDist));

  // Sculpted Saharan dune waves away from the basin floor
  const bankFactor = smoothstep(0.62, 1.35, lakeDist) * smoothstep(2.4, 7.5, riverDist);
  const dunePhase = x * 0.14 + z * 0.08 + Math.sin(z * 0.09) * 1.6;
  const duneRidge = Math.pow(0.5 + 0.5 * Math.sin(dunePhase), 1.45) * 3.1;
  const secondaryDune = fbm2(x * 0.055 + 4.1, z * 0.055 - 2.3, 4) * 2.8;

  // Gently rising escarpment foothills in the far north (z < -26)
  const northRise = smoothstep(-24, -52, z) * 6.8;

  // Subtle floor undulation
  const micro = (fbm2(x * 0.18, z * 0.18, 3) - 0.5) * 0.45;

  return Math.min(lakeDepression, riverCarve) + (duneRidge + secondaryDune) * bankFactor + northRise + micro;
}

export function getWildlifeTerrainY(x: number, z: number): number {
  // Lake occupies z > 4.5 (and curves closer on the right side)
  const shoreZ = 3.2 + Math.sin(x * 0.11 + 0.4) * 2.4 - (x > 2 ? (x - 2) * 0.16 : 0);
  const distToWater = z - shoreZ;
  if (distToWater > 0) {
    // Gently sloping sandy lakebed below water surface (water level = 0.0)
    return -smoothstep(0, 11, distToWater) * 2.4 + (fbm2(x * 0.2, z * 0.2, 2) - 0.5) * 0.12;
  }
  // Gently rising sunlit African savannah plain behind shoreline
  const inland = -distToWater;
  const rise = smoothstep(0, 26, inland) * 2.9;
  const undulation = (fbm2(x * 0.08 + 7.2, z * 0.08 - 1.9, 3) - 0.45) * 0.85;
  return 0.05 + rise + undulation * smoothstep(0.5, 5.0, inland);
}

export function getHumanTerrainY(x: number, z: number): number {
  // Left/front lake (x < -3, z > 2) grading up onto sunlit pastoral terrace (x > 3, z < 4)
  const shoreLine = -2.5 + Math.sin(z * 0.14) * 1.8 - (z - 3.0) * 0.35;
  const toLand = x - shoreLine;
  if (toLand < 0) {
    return -smoothstep(0, 12, -toLand) * 2.2;
  }
  const terrace = smoothstep(4, 15, toLand) * 2.4;
  const gentleSlope = smoothstep(0, 24, toLand) * 0.8;
  const micro = (fbm2(x * 0.1 + 3.1, z * 0.1 + 5.7, 3) - 0.5) * 0.38;
  return 0.06 + terrace + gentleSlope + micro * smoothstep(0.5, 3.5, toLand);
}

// ---------------------------------------------------------------------------
// Shared Procedural PBR Textures
// ---------------------------------------------------------------------------
function createSandstoneTexture(track: TrackResource): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const w = 512;
  const h = 512;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = w;
  colorCanvas.height = h;
  const ctx = colorCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = w;
  bumpCanvas.height = h;
  const bCtx = bumpCanvas.getContext('2d')!;

  const rand = seeded(4091);

  // Warm Saharan honey-terracotta sandstone base (balanced luminance 155–215)
  ctx.fillStyle = '#c88d59';
  ctx.fillRect(0, 0, w, h);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, w, h);

  // Sedimentary horizontal bedding strata (Tassili n'Ajjer / Ennedi look)
  for (let y = 0; y < h; y += 3) {
    const wave = Math.sin(y * 0.07) * 0.5 + Math.cos(y * 0.19) * 0.3;
    const tone = Math.floor(178 + wave * 28 + (rand() - 0.5) * 18);
    const r = clamp(tone + 26, 130, 238);
    const g = clamp(Math.floor(tone * 0.75 + 14), 95, 200);
    const b = clamp(Math.floor(tone * 0.5 + 8), 65, 155);
    ctx.fillStyle = `rgb(${r},${g},${b})`;
    ctx.fillRect(0, y, w, 3 + Math.floor(rand() * 3));

    const bv = clamp(Math.floor(128 + wave * 48 + (rand() - 0.5) * 28), 35, 225);
    bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
    bCtx.fillRect(0, y, w, 3);
  }

  // Wind-carved horizontal flutes & subtle manganese desert-varnish streaks
  for (let i = 0; i < 65; i++) {
    const x = rand() * w;
    const y = rand() * h;
    const rw = 40 + rand() * 140;
    const rh = 2 + rand() * 6;
    ctx.fillStyle = rand() > 0.5 ? 'rgba(92, 54, 32, 0.16)' : 'rgba(242, 204, 154, 0.18)';
    ctx.fillRect(x, y, rw, rh);
    bCtx.fillStyle = rand() > 0.5 ? 'rgba(50,50,50,0.28)' : 'rgba(215,215,215,0.24)';
    bCtx.fillRect(x, y, rw, rh);
  }

  // Fine vertical mineral fractures & desert patina streaks
  for (let i = 0; i < 26; i++) {
    const x = rand() * w;
    ctx.strokeStyle = 'rgba(72, 42, 26, 0.16)';
    ctx.lineWidth = 1.5 + rand() * 3;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.bezierCurveTo(x + (rand() - 0.5) * 24, h * 0.35, x + (rand() - 0.5) * 24, h * 0.7, x + (rand() - 0.5) * 18, h);
    ctx.stroke();
  }

  const map = track(new THREE.CanvasTexture(colorCanvas));
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  map.needsUpdate = true;

  const bumpMap = track(new THREE.CanvasTexture(bumpCanvas));
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.needsUpdate = true;

  return { map, bumpMap };
}

function createGiraffeHideTexture(track: TrackResource): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const rand = seeded(8821);

  // Warm cream base
  ctx.fillStyle = '#ead7b2';
  ctx.fillRect(0, 0, 256, 256);

  // Reticulated chestnut-amber polygonal patches
  for (let gx = 0; gx < 8; gx++) {
    for (let gy = 0; gy < 8; gy++) {
      const cx = gx * 32 + 16 + (rand() - 0.5) * 6;
      const cy = gy * 32 + 16 + (rand() - 0.5) * 6;
      const r = 10 + rand() * 4.5;
      ctx.fillStyle = rand() > 0.35 ? '#8f4c1e' : '#a85f27';
      ctx.beginPath();
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * Math.PI * 2 + rand() * 0.3;
        const rr = r * (0.82 + rand() * 0.3);
        const px = cx + Math.cos(a) * rr;
        const py = cy + Math.sin(a) * rr;
        if (k === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
    }
  }

  const tex = track(new THREE.CanvasTexture(canvas));
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createCattleHideTexture(track: TrackResource, seedNum: number, pattern: 'piebald-red' | 'ochre-cream' | 'umber-white'): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const rand = seeded(seedNum);

  const base = pattern === 'piebald-red' ? '#efe2cc' : pattern === 'ochre-cream' ? '#a6532c' : '#5c3b28';
  const patch = pattern === 'piebald-red' ? '#8c3b22' : pattern === 'ochre-cream' ? '#ebd9bc' : '#e5d4ba';

  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 256, 256);

  ctx.fillStyle = patch;
  for (let i = 0; i < 12; i++) {
    const x = rand() * 256;
    const y = rand() * 256;
    const rx = 24 + rand() * 44;
    const ry = 18 + rand() * 36;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, rand() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = track(new THREE.CanvasTexture(canvas));
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createRockArtMuralTextures(track: TrackResource): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const w = 2048;
  const h = 1024;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;

  const b = document.createElement('canvas');
  b.width = w;
  b.height = h;
  const bCtx = b.getContext('2d')!;

  const rand = seeded(202655);

  // 1. Warm honey-terracotta Saharan sandstone cliff background (high contrast for both dark engravings and red/white ochre paintings)
  const bgGrad = ctx.createLinearGradient(0, 0, 0, h);
  bgGrad.addColorStop(0.0, '#c68c57');
  bgGrad.addColorStop(0.32, '#d8a46c');
  bgGrad.addColorStop(0.68, '#d29860');
  bgGrad.addColorStop(1.0, '#b57b48');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, w, h);

  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, w, h);

  // Sedimentary horizontal sandstone layers + tactile grain
  for (let y = 0; y < h; y += 4) {
    const wave = Math.sin(y * 0.025) * 0.6 + Math.cos(y * 0.09) * 0.4;
    const alpha = 0.05 + Math.abs(wave) * 0.08;
    ctx.fillStyle = wave > 0 ? `rgba(248, 214, 168, ${alpha})` : `rgba(110, 62, 32, ${alpha})`;
    ctx.fillRect(0, y, w, 4);

    const bv = clamp(Math.floor(128 + wave * 34), 60, 200);
    bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
    bCtx.fillRect(0, y, w, 4);
  }

  // Subtle weathered sandstone mottling
  for (let i = 0; i < 420; i++) {
    const x = rand() * w;
    const y = rand() * h;
    const r = 10 + rand() * 48;
    ctx.fillStyle = rand() > 0.5 ? 'rgba(244, 210, 162, 0.07)' : 'rgba(98, 56, 30, 0.08)';
    ctx.beginPath();
    ctx.ellipse(x, y, r * 1.6, r * 0.65, (rand() - 0.5) * 0.3, 0, Math.PI * 2);
    ctx.fill();
  }

  // Helper to draw a deeply pecked engraving on both albedo & bump maps
  const drawEngravingPath = (drawFn: (g: CanvasRenderingContext2D) => void, lineWidth = 8) => {
    // Dark desert-patina groove shadow
    ctx.save();
    ctx.strokeStyle = 'rgba(62, 32, 16, 0.88)';
    ctx.lineWidth = lineWidth + 3;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    drawFn(ctx);
    ctx.stroke();

    // Pale freshly-pecked sandstone rim highlight
    ctx.strokeStyle = 'rgba(242, 208, 160, 0.55)';
    ctx.lineWidth = Math.max(2, lineWidth * 0.38);
    ctx.translate(2, 2);
    drawFn(ctx);
    ctx.stroke();
    ctx.restore();

    // Recessed engraving in bump map
    bCtx.save();
    bCtx.strokeStyle = '#181818';
    bCtx.lineWidth = lineWidth + 5;
    bCtx.lineCap = 'round';
    bCtx.lineJoin = 'round';
    drawFn(bCtx);
    bCtx.stroke();
    bCtx.restore();
  };

  // =========================================================================
  // ZONE 1 (Left x = 110..760): LARGE WILD FAUNA PERIOD — PECKED ENGRAVINGS
  // Authentic Saharan engravings: reticulated giraffes, elephant, hippo
  // =========================================================================
  const drawEngravedGiraffe = (ox: number, oy: number, scale: number, flip = 1) => {
    drawEngravingPath(g => {
      g.save();
      g.translate(ox, oy);
      g.scale(scale * flip, scale);
      g.beginPath();
      // Back & rump
      g.moveTo(-42, 18);
      g.quadraticCurveTo(-18, -12, 24, -18);
      // Long graceful neck
      g.lineTo(62, -132);
      // Head, muzzle & ossicones
      g.lineTo(94, -130);
      g.lineTo(92, -118);
      g.lineTo(68, -112);
      // Chest
      g.lineTo(42, 12);
      // Front legs
      g.lineTo(46, 108);
      g.moveTo(28, 16);
      g.lineTo(24, 106);
      // Belly
      g.moveTo(28, 16);
      g.quadraticCurveTo(-4, 24, -26, 26);
      // Hind legs
      g.lineTo(-34, 108);
      g.moveTo(-42, 18);
      g.lineTo(-52, 106);
      // Tail
      g.moveTo(-44, 20);
      g.quadraticCurveTo(-64, 46, -58, 72);
      // Ossicones & ear
      g.moveTo(62, -132);
      g.lineTo(58, -148);
      g.moveTo(68, -131);
      g.lineTo(66, -147);
      // Reticulated giraffe body pattern lines (classic Messak / Dabous style)
      g.moveTo(-18, -4);
      g.lineTo(-10, 18);
      g.moveTo(4, -10);
      g.lineTo(10, 16);
      g.moveTo(30, -35);
      g.lineTo(50, -30);
      g.moveTo(40, -68);
      g.lineTo(58, -64);
      g.moveTo(50, -100);
      g.lineTo(66, -96);
      g.restore();
    }, 7);
  };

  drawEngravedGiraffe(255, 515, 1.38, 1);
  drawEngravedGiraffe(430, 560, 0.96, 1);

  // Engraved Saharan Elephant (x = 575, y = 630)
  drawEngravingPath(g => {
    g.save();
    g.translate(585, 620);
    g.scale(1.18, 1.18);
    g.beginPath();
    // Domed head & sloping back
    g.moveTo(-78, 10);
    g.quadraticCurveTo(-55, -56, -4, -52);
    g.quadraticCurveTo(36, -68, 66, -44);
    // Large African ear
    g.moveTo(14, -44);
    g.quadraticCurveTo(-6, -24, 6, 4);
    g.quadraticCurveTo(28, -4, 30, -32);
    // Sweeping trunk
    g.moveTo(66, -44);
    g.quadraticCurveTo(96, -18, 92, 34);
    g.quadraticCurveTo(90, 60, 106, 56);
    g.moveTo(76, 4);
    g.quadraticCurveTo(80, 40, 96, 48);
    // Curved tusks
    g.moveTo(62, -6);
    g.quadraticCurveTo(96, 6, 112, -16);
    g.moveTo(56, 2);
    g.quadraticCurveTo(86, 14, 102, -6);
    // Pillar legs & belly
    g.moveTo(46, 12);
    g.lineTo(48, 84);
    g.lineTo(26, 84);
    g.lineTo(24, 24);
    g.quadraticCurveTo(-12, 30, -40, 22);
    g.lineTo(-42, 84);
    g.lineTo(-64, 84);
    g.lineTo(-68, 14);
    // Tail
    g.moveTo(-78, 10);
    g.quadraticCurveTo(-94, 34, -88, 56);
    g.restore();
  }, 7.5);

  // Engraved Hippopotamus below-left (x = 240, y = 770)
  drawEngravingPath(g => {
    g.save();
    g.translate(230, 775);
    g.scale(0.95, 0.95);
    g.beginPath();
    g.moveTo(-70, 0);
    g.quadraticCurveTo(-45, -42, 22, -36);
    g.quadraticCurveTo(56, -34, 84, -18);
    g.lineTo(90, 6);
    g.lineTo(54, 12);
    g.lineTo(48, 46);
    g.lineTo(26, 46);
    g.lineTo(22, 20);
    g.quadraticCurveTo(-12, 26, -34, 20);
    g.lineTo(-38, 46);
    g.lineTo(-60, 46);
    g.lineTo(-66, 8);
    g.closePath();
    g.restore();
  }, 6.5);

  // =========================================================================
  // ZONE 2 (Center-Left x = 790..1120): ROUND HEAD PERIOD PAINTINGS
  // Graceful red-ochre and kaolin-white elongated figures (Tassili style)
  // =========================================================================
  const drawRoundHeadFigure = (x: number, y: number, s: number, armLift: number) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s, s);
    // Soft weathered red ochre fill
    ctx.fillStyle = 'rgba(146, 44, 24, 0.84)';
    ctx.strokeStyle = 'rgba(244, 232, 206, 0.78)';
    ctx.lineWidth = 4;

    // Characteristic rounded head halo
    ctx.beginPath();
    ctx.arc(0, -108, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Elongated torso
    ctx.beginPath();
    ctx.moveTo(-14, -80);
    ctx.quadraticCurveTo(-22, -30, -12, 16);
    ctx.lineTo(12, 16);
    ctx.quadraticCurveTo(22, -30, 14, -80);
    ctx.closePath();
    ctx.fill();

    // Expressive raised arms
    ctx.strokeStyle = 'rgba(146, 44, 24, 0.86)';
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-14, -72);
    ctx.quadraticCurveTo(-48, -80 - armLift * 18, -56, -112 - armLift * 12);
    ctx.moveTo(14, -72);
    ctx.quadraticCurveTo(46, -68 - armLift * 16, 58, -102 - armLift * 10);
    ctx.stroke();

    // Legs
    ctx.lineWidth = 11;
    ctx.beginPath();
    ctx.moveTo(-8, 14);
    ctx.lineTo(-18, 96);
    ctx.moveTo(8, 14);
    ctx.lineTo(20, 96);
    ctx.stroke();

    // Kaolin white ritual dots & shoulder bands
    ctx.fillStyle = 'rgba(245, 234, 212, 0.84)';
    for (let d = -3; d <= 3; d++) {
      ctx.beginPath();
      ctx.arc(d * 4.5, -56, 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(d * 4, -22, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  };

  drawRoundHeadFigure(885, 515, 1.08, 0.8);
  drawRoundHeadFigure(1005, 540, 0.94, 0.3);
  drawRoundHeadFigure(945, 690, 0.72, 1.0);

  // =========================================================================
  // ZONE 3 (Center-Right & Right x = 1140..1940): PASTORAL / BOVIDIAN PERIOD
  // Iconic Tassili n'Ajjer / Tadrart Acacus polychrome long-horned cattle herd
  // and graceful pastoralists in red ochre, kaolin white, and burnt umber
  // =========================================================================
  const drawPaintedCattle = (
    ox: number,
    oy: number,
    scale: number,
    flip: number,
    bodyColor: string,
    patchColor: string,
  ) => {
    ctx.save();
    ctx.translate(ox, oy);
    ctx.scale(scale * flip, scale);

    // Body silhouette (classic graceful elongated Tassili bovid proportions)
    ctx.fillStyle = bodyColor;
    ctx.beginPath();
    ctx.moveTo(-76, -12);
    ctx.quadraticCurveTo(-48, -42, 10, -34);
    ctx.quadraticCurveTo(48, -32, 68, -42);
    // Neck & head
    ctx.lineTo(94, -54);
    ctx.lineTo(108, -40);
    ctx.lineTo(86, -24);
    ctx.quadraticCurveTo(72, -4, 58, 14);
    // Belly & udder hint
    ctx.quadraticCurveTo(10, 28, -56, 16);
    ctx.quadraticCurveTo(-78, 8, -76, -12);
    ctx.closePath();
    ctx.fill();

    // Piebald mottled hide patches (kaolin white or dark ochre)
    ctx.save();
    ctx.clip();
    ctx.fillStyle = patchColor;
    ctx.beginPath();
    ctx.ellipse(-28, -14, 34, 24, 0.2, 0, Math.PI * 2);
    ctx.ellipse(26, -6, 26, 20, -0.25, 0, Math.PI * 2);
    ctx.ellipse(62, -26, 16, 12, 0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Delicate slender painted legs in walking motion
    ctx.strokeStyle = bodyColor;
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(46, 10);
    ctx.lineTo(58, 72);
    ctx.moveTo(32, 14);
    ctx.lineTo(24, 74);
    ctx.moveTo(-42, 12);
    ctx.lineTo(-34, 74);
    ctx.moveTo(-58, 8);
    ctx.lineTo(-74, 72);
    ctx.stroke();

    // Long curved lyre-shaped African cattle horns (iconic signature!)
    ctx.strokeStyle = 'rgba(246, 236, 214, 0.92)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(88, -50);
    ctx.bezierCurveTo(72, -92, 92, -118, 114, -104);
    ctx.moveTo(94, -48);
    ctx.bezierCurveTo(116, -86, 134, -102, 126, -118);
    ctx.stroke();

    // Tail
    ctx.strokeStyle = bodyColor;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-74, -8);
    ctx.quadraticCurveTo(-94, 22, -88, 48);
    ctx.stroke();

    ctx.restore();
  };

  // Multi-layered herd moving across the sunlit sandstone wall
  drawPaintedCattle(1310, 445, 1.18, 1, 'rgba(138, 38, 22, 0.9)', 'rgba(244, 233, 210, 0.86)');
  drawPaintedCattle(1575, 470, 1.12, 1, 'rgba(242, 230, 206, 0.88)', 'rgba(132, 42, 24, 0.85)');
  drawPaintedCattle(1800, 495, 0.98, -1, 'rgba(98, 40, 24, 0.88)', 'rgba(238, 224, 198, 0.8)');
  drawPaintedCattle(1270, 675, 1.06, 1, 'rgba(156, 52, 26, 0.86)', 'rgba(244, 234, 212, 0.82)');
  drawPaintedCattle(1515, 695, 1.24, 1, 'rgba(84, 34, 22, 0.9)', 'rgba(240, 226, 198, 0.86)');
  drawPaintedCattle(1785, 710, 1.05, 1, 'rgba(146, 46, 24, 0.88)', 'rgba(244, 234, 212, 0.84)');

  // Graceful Pastoralist human figures guiding the cattle herd (red ochre silhouettes)
  const drawPastoralHuman = (x: number, y: number, scale: number, withBow = false) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    ctx.fillStyle = 'rgba(128, 34, 20, 0.9)';
    ctx.strokeStyle = 'rgba(128, 34, 20, 0.9)';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // Head
    ctx.beginPath();
    ctx.arc(0, -68, 9, 0, Math.PI * 2);
    ctx.fill();
    // Slender dynamic torso
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(0, -56);
    ctx.quadraticCurveTo(4, -30, -2, -6);
    ctx.stroke();
    // Striding legs
    ctx.lineWidth = 6.5;
    ctx.beginPath();
    ctx.moveTo(-2, -6);
    ctx.lineTo(-20, 52);
    ctx.moveTo(-2, -6);
    ctx.lineTo(22, 48);
    ctx.stroke();
    // Arms + herding staff or curved bow
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(2, -48);
    ctx.lineTo(26, -34);
    ctx.moveTo(-2, -48);
    ctx.lineTo(-24, -26);
    ctx.stroke();

    ctx.lineWidth = 3;
    if (withBow) {
      ctx.beginPath();
      ctx.arc(28, -36, 26, -Math.PI * 0.45, Math.PI * 0.45);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.moveTo(24, -76);
      ctx.lineTo(30, 44);
      ctx.stroke();
    }
    ctx.restore();
  };

  drawPastoralHuman(1170, 575, 1.05, false);
  drawPastoralHuman(1445, 580, 0.95, true);
  drawPastoralHuman(1685, 595, 1.0, false);

  // Subtle natural weathering flecks over paintings so they feel 6,000+ years old
  for (let i = 0; i < 600; i++) {
    const x = rand() * w;
    const y = rand() * h;
    const r = 1.5 + rand() * 5;
    ctx.fillStyle = `rgba(206, 152, 98, ${0.14 + rand() * 0.2})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Natural vertical rock fissures across the wall
  for (let i = 0; i < 14; i++) {
    const x = 80 + rand() * (w - 160);
    ctx.strokeStyle = 'rgba(58, 30, 15, 0.22)';
    ctx.lineWidth = 2 + rand() * 2.5;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.bezierCurveTo(x + (rand() - 0.5) * 45, h * 0.35, x + (rand() - 0.5) * 45, h * 0.7, x + (rand() - 0.5) * 35, h);
    ctx.stroke();

    bCtx.strokeStyle = 'rgba(30, 30, 30, 0.45)';
    bCtx.lineWidth = 3 + rand() * 3;
    bCtx.beginPath();
    bCtx.moveTo(x, 0);
    bCtx.bezierCurveTo(x + (rand() - 0.5) * 45, h * 0.35, x + (rand() - 0.5) * 45, h * 0.7, x + (rand() - 0.5) * 35, h);
    bCtx.stroke();
  }

  const map = track(new THREE.CanvasTexture(c));
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  map.needsUpdate = true;

  const bumpMap = track(new THREE.CanvasTexture(b));
  bumpMap.needsUpdate = true;

  return { map, bumpMap };
}

// ---------------------------------------------------------------------------
// Custom Shaders (ZERO dFdx/dFdy artifacts, ZERO sin*cos polka-dot grids)
// ---------------------------------------------------------------------------
function createSaharaSkyDome(track: TrackResource): {
  mesh: THREE.Mesh;
  uniforms: Record<string, THREE.IUniform>;
} {
  const uniforms: Record<string, THREE.IUniform> = {
    uZenith: { value: new THREE.Color('#2d6da8') },
    uHorizon: { value: new THREE.Color('#efd3a6') },
    uGround: { value: new THREE.Color('#c8925a') },
    uSunDir: { value: new THREE.Vector3(0.55, 0.38, -0.74).normalize() },
    uSunColor: { value: new THREE.Color('#fff2d4') },
    uCloudCover: { value: 0.28 },
    uCloudTint: { value: new THREE.Color('#fff7ea') },
    uDustHaze: { value: 0.25 },
    uTime: { value: 0 },
  };

  const mat = track(
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms,
      vertexShader: /* glsl */ `
        varying vec3 vWorldDir;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldDir = normalize(position);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uZenith;
        uniform vec3 uHorizon;
        uniform vec3 uGround;
        uniform vec3 uSunDir;
        uniform vec3 uSunColor;
        uniform float uCloudCover;
        uniform vec3 uCloudTint;
        uniform float uDustHaze;
        uniform float uTime;
        varying vec3 vWorldDir;

        float hash(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
        }
        float noise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
            mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
            f.y
          );
        }
        float fbm(vec2 p) {
          float v = 0.0;
          float a = 0.5;
          for (int i = 0; i < 4; i++) {
            v += a * noise(p);
            p *= 2.02;
            a *= 0.5;
          }
          return v;
        }

        void main() {
          vec3 dir = normalize(vWorldDir);
          float h = dir.y;
          vec3 col = mix(uHorizon, uZenith, pow(clamp(h, 0.0, 1.0), 0.58));
          col = mix(uGround, col, smoothstep(-0.18, 0.03, h));

          // Warm Saharan Mie dust band near the horizon
          float hazeBand = exp(-abs(h) * 6.5) * uDustHaze;
          col = mix(col, uHorizon * vec3(1.05, 0.96, 0.84), clamp(hazeBand, 0.0, 0.65));

          // Soft solar glow & core disc
          float sunAmt = max(dot(dir, normalize(uSunDir)), 0.0);
          col += uSunColor * pow(sunAmt, 14.0) * 0.28;
          col += uSunColor * pow(sunAmt, 180.0) * 0.62;

          // Procedural Saharan / Monsoon clouds (pure FBM)
          if (h > 0.02 && uCloudCover > 0.01) {
            vec2 uv = dir.xz / (h + 0.24) * 1.15 + vec2(uTime * 0.012, -uTime * 0.006);
            float n = fbm(uv);
            float cMask = smoothstep(0.66 - uCloudCover * 0.34, 0.88 - uCloudCover * 0.22, n);
            cMask *= smoothstep(0.02, 0.22, h) * smoothstep(0.95, 0.45, h);
            vec3 cloudCol = mix(uCloudTint * 0.86, uCloudTint * 1.06, clamp(sunAmt * 0.7 + 0.3, 0.0, 1.0));
            col = mix(col, cloudCol, cMask * clamp(uCloudCover * 1.1, 0.0, 0.86));
          }

          gl_FragColor = vec4(col, 1.0);
        }
      `,
    }),
  );

  const geo = track(new THREE.SphereGeometry(220, 36, 24));
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  return { mesh, uniforms };
}

function createAfricanWaterMaterial(track: TrackResource): {
  material: THREE.ShaderMaterial;
  uniforms: Record<string, THREE.IUniform>;
} {
  const uniforms: Record<string, THREE.IUniform> = {
    uTime: { value: 0 },
    uShallowColor: { value: new THREE.Color('#2c8b8f') },
    uDeepColor: { value: new THREE.Color('#0f4968') },
    uSkyColor: { value: new THREE.Color('#a8d2eb') },
    uSunDir: { value: new THREE.Vector3(0.45, 0.55, 0.7).normalize() },
    uOpacity: { value: 0.92 },
    uRippleCenter: { value: new THREE.Vector2(999, 999) },
    uRippleStrength: { value: 0.0 },
  };

  const material = track(
    new THREE.ShaderMaterial({
      transparent: true,
      uniforms,
      vertexShader: /* glsl */ `
        uniform float uTime;
        varying vec3 vWorldPos;
        varying vec2 vUv;
        void main() {
          vUv = uv;
          vec4 wp = modelMatrix * vec4(position, 1.0);
          float w1 = sin(wp.x * 0.55 + uTime * 1.35) * 0.04;
          float w2 = cos(wp.z * 0.62 - uTime * 1.12) * 0.035;
          wp.y += w1 + w2;
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform vec3 uShallowColor;
        uniform vec3 uDeepColor;
        uniform vec3 uSkyColor;
        uniform vec3 uSunDir;
        uniform float uOpacity;
        uniform vec2 uRippleCenter;
        uniform float uRippleStrength;
        varying vec3 vWorldPos;
        varying vec2 vUv;

        float hash(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
        }
        float noise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
            mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
            f.y
          );
        }
        float fbm(vec2 p) {
          float v = 0.0;
          float a = 0.5;
          for (int i = 0; i < 4; i++) {
            v += a * noise(p);
            p *= 2.06;
            a *= 0.5;
          }
          return v;
        }

        void main() {
          // Pure FBM water normal perturbation (zero sin*cos grid artifacts)
          vec2 p = vWorldPos.xz * 0.38;
          float h0 = fbm(p + vec2(uTime * 0.22, -uTime * 0.14));
          float hx = fbm(p + vec2(0.18, 0.0) + vec2(uTime * 0.22, -uTime * 0.14));
          float hz = fbm(p + vec2(0.0, 0.18) + vec2(uTime * 0.22, -uTime * 0.14));

          // Concentric drinking / wading ripples when active
          float ring = 0.0;
          if (uRippleStrength > 0.01) {
            float d = length(vWorldPos.xz - uRippleCenter);
            ring = sin(d * 5.2 - uTime * 4.4) * exp(-d * 0.42) * uRippleStrength;
          }

          vec3 N = normalize(vec3((h0 - hx) * 1.45 + ring * 0.25, 1.0, (h0 - hz) * 1.45 + ring * 0.25));
          vec3 V = normalize(cameraPosition - vWorldPos);
          vec3 L = normalize(uSunDir);

          float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.4);
          float depthTint = clamp(fbm(vWorldPos.xz * 0.07), 0.0, 1.0);
          vec3 baseCol = mix(uDeepColor, uShallowColor, 0.42 + depthTint * 0.35);

          vec3 H = normalize(L + V);
          float spec = pow(max(dot(N, H), 0.0), 64.0) * 0.58;
          float broadSpec = pow(max(dot(N, H), 0.0), 12.0) * 0.14;

          vec3 col = mix(baseCol, uSkyColor, clamp(fresnel * 0.72 + 0.08, 0.0, 0.78));
          col += vec3(1.0, 0.94, 0.8) * (spec + broadSpec);
          col += vec3(0.82, 0.94, 0.96) * max(0.0, ring) * 0.32;

          gl_FragColor = vec4(col, uOpacity);
        }
      `,
    }),
  );

  return { material, uniforms };
}

function createVolumetricRayMaterial(track: TrackResource, colorHex: string, opacity: number): THREE.ShaderMaterial {
  return track(
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      uniforms: {
        uColor: { value: new THREE.Color(colorHex) },
        uOpacity: { value: opacity },
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        varying vec3 vNormalView;
        varying vec3 vViewPos;
        void main() {
          vUv = uv;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          vViewPos = -mv.xyz;
          vNormalView = normalize(normalMatrix * normal);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uColor;
        uniform float uOpacity;
        varying vec2 vUv;
        varying vec3 vNormalView;
        varying vec3 vViewPos;
        void main() {
          float edge = pow(max(0.0, abs(dot(normalize(vNormalView), normalize(vViewPos)))), 2.3);
          float axial = smoothstep(0.0, 0.25, vUv.y) * smoothstep(1.0, 0.18, vUv.y);
          float a = edge * axial * uOpacity;
          gl_FragColor = vec4(uColor, a);
        }
      `,
    }),
  );
}

function createSoftPlumeMaterial(track: TrackResource, colorHex: string, opacity: number): THREE.ShaderMaterial {
  return track(
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {
        uColor: { value: new THREE.Color(colorHex) },
        uOpacity: { value: opacity },
      },
      vertexShader: /* glsl */ `
        varying vec3 vNormalView;
        varying vec3 vViewPos;
        void main() {
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          vViewPos = -mv.xyz;
          vNormalView = normalize(normalMatrix * normal);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uColor;
        uniform float uOpacity;
        varying vec3 vNormalView;
        varying vec3 vViewPos;
        void main() {
          float soft = pow(max(0.0, abs(dot(normalize(vNormalView), normalize(vViewPos)))), 1.85);
          gl_FragColor = vec4(uColor, soft * uOpacity);
        }
      `,
    }),
  );
}

// ---------------------------------------------------------------------------
// Reusable African Flora & Landscape Builders
// ---------------------------------------------------------------------------
function buildAcaciaTree(
  track: TrackResource,
  barkMat: THREE.Material,
  canopyMat: THREE.Material,
  seedNum: number,
): THREE.Group {
  const rand = seeded(seedNum);
  const g = new THREE.Group();

  const trunkH = 2.4 + rand() * 1.1;
  // Slightly leaning gnarled trunk
  const trunk = new THREE.Mesh(track(new THREE.CylinderGeometry(0.1, 0.2, trunkH, 7)), barkMat);
  trunk.position.y = trunkH * 0.5;
  trunk.rotation.z = (rand() - 0.5) * 0.14;
  g.add(trunk);

  // 4 spreading umbrella limbs tucked cleanly underneath the layered organic canopy
  const limbCount = 4;
  const puffGeo = track(new THREE.IcosahedronGeometry(1.0, 1));
  for (let i = 0; i < limbCount; i++) {
    const angle = (i / limbCount) * Math.PI * 2 + rand() * 0.45;
    const len = 1.35 + rand() * 0.55;
    const limb = new THREE.Mesh(track(new THREE.CylinderGeometry(0.04, 0.08, len, 6)), barkMat);
    limb.position.set(Math.cos(angle) * len * 0.34, trunkH - 0.18 + len * 0.2, Math.sin(angle) * len * 0.34);
    limb.rotation.z = -Math.cos(angle) * 0.96;
    limb.rotation.x = Math.sin(angle) * 0.96;
    g.add(limb);

    // Soft organic flat-topped African Acacia foliage lobe
    const discR = 1.25 + rand() * 0.55;
    const pad = new THREE.Mesh(puffGeo, canopyMat);
    pad.position.set(
      Math.cos(angle) * (1.05 + rand() * 0.45),
      trunkH + 0.52 + (rand() - 0.5) * 0.16,
      Math.sin(angle) * (1.05 + rand() * 0.45),
    );
    pad.scale.set(discR * 1.12, 0.32 + rand() * 0.1, discR * 0.96);
    pad.rotation.y = rand() * Math.PI;
    g.add(pad);
  }

  // Layered central umbrella crown cap
  const crown = new THREE.Mesh(puffGeo, canopyMat);
  crown.position.y = trunkH + 0.64;
  crown.scale.set(1.85, 0.38, 1.68);
  g.add(crown);

  return g;
}

function buildSandstoneMesa(
  track: TrackResource,
  mat: THREE.Material,
  radiusTop: number,
  radiusBottom: number,
  height: number,
  seedNum: number,
): THREE.Mesh {
  const rand = seeded(seedNum);
  const geo = track(new THREE.CylinderGeometry(radiusTop, radiusBottom, height, 18, 6));
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const a = Math.atan2(z, x);
    const yn = (y + height * 0.5) / height;
    // Stratified Tassili mesa ledges
    const stepLedge = Math.sin(yn * Math.PI * 5.0) * 0.08;
    const angularCrag = 0.85 + 0.22 * Math.sin(a * 3.0 + seedNum) + 0.14 * Math.cos(a * 5.0 - seedNum * 0.7);
    const topFlat = yn > 0.94 ? 0.98 : 1.0 + stepLedge;
    pos.setX(i, x * angularCrag * topFlat);
    pos.setZ(i, z * angularCrag * topFlat);
    if (yn > 0.95) {
      pos.setY(i, height * 0.5 + (rand() - 0.5) * 0.15);
    }
  }
  geo.computeVertexNormals();
  return new THREE.Mesh(geo, mat);
}

// ---------------------------------------------------------------------------
// Articulated Multi-Part African Wildlife Rigs (Sequence 03)
// ---------------------------------------------------------------------------
export interface ElephantRig {
  root: THREE.Group;
  legs: THREE.Group[];
  trunkSegs: THREE.Group[];
  earL: THREE.Mesh;
  earR: THREE.Mesh;
  headGroup: THREE.Group;
  tail: THREE.Mesh;
  baseX: number;
  baseZ: number;
  scale: number;
}

function buildElephantRig(
  track: TrackResource,
  skinMat: THREE.Material,
  tuskMat: THREE.Material,
  scale: number,
): ElephantRig {
  const root = new THREE.Group();
  root.scale.setScalar(scale);

  // Sculpted African elephant torso (slightly higher shoulders & arched back)
  const torso = new THREE.Mesh(track(new THREE.SphereGeometry(1.12, 16, 12)), skinMat);
  torso.scale.set(0.86, 0.92, 1.48);
  torso.position.set(0, 2.15, 0);
  root.add(torso);

  const shoulder = new THREE.Mesh(track(new THREE.SphereGeometry(0.95, 14, 10)), skinMat);
  shoulder.scale.set(0.9, 0.96, 0.92);
  shoulder.position.set(0, 2.28, 0.85);
  root.add(shoulder);

  const rump = new THREE.Mesh(track(new THREE.SphereGeometry(0.92, 14, 10)), skinMat);
  rump.scale.set(0.84, 0.88, 0.95);
  rump.position.set(0, 2.02, -0.95);
  root.add(rump);

  // Head group (domed skull, large African ears, ivory tusks, 5-segment trunk)
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 2.48, 1.62);
  root.add(headGroup);

  const skull = new THREE.Mesh(track(new THREE.SphereGeometry(0.68, 14, 12)), skinMat);
  skull.scale.set(0.94, 1.08, 1.04);
  headGroup.add(skull);

  // Iconic wide African savannah elephant ears
  const earGeo = track(new THREE.CylinderGeometry(0.66, 0.44, 0.08, 10));
  const earL = new THREE.Mesh(earGeo, skinMat);
  earL.rotation.z = Math.PI * 0.5;
  earL.rotation.y = 0.25;
  earL.scale.set(1.22, 1.0, 0.92);
  earL.position.set(0.68, 0.06, -0.12);
  headGroup.add(earL);

  const earR = new THREE.Mesh(earGeo, skinMat);
  earR.rotation.z = Math.PI * 0.5;
  earR.rotation.y = -0.25;
  earR.scale.set(1.22, 1.0, 0.92);
  earR.position.set(-0.68, 0.06, -0.12);
  headGroup.add(earR);

  // Sweeping curved ivory tusks
  const tuskCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0, -0.22, 0.42),
    new THREE.Vector3(0.06, -0.12, 0.88),
    new THREE.Vector3(0.12, 0.16, 1.16),
  ]);
  const tuskGeoL = track(new THREE.TubeGeometry(tuskCurve, 10, 0.075, 7, false));
  const tuskL = new THREE.Mesh(tuskGeoL, tuskMat);
  tuskL.position.set(0.28, -0.24, 0.36);
  headGroup.add(tuskL);

  const tuskR = new THREE.Mesh(tuskGeoL, tuskMat);
  tuskR.scale.x = -1;
  tuskR.position.set(-0.28, -0.24, 0.36);
  headGroup.add(tuskR);

  // 5-segment articulated trunk (can curl gracefully down into water to drink)
  const trunkSegs: THREE.Group[] = [];
  let parentObj: THREE.Object3D = headGroup;
  const radii = [0.22, 0.18, 0.15, 0.12, 0.095];
  const segLen = 0.46;
  for (let i = 0; i < 5; i++) {
    const segGroup = new THREE.Group();
    if (i === 0) {
      segGroup.position.set(0, -0.26, 0.52);
    } else {
      segGroup.position.set(0, -segLen, 0);
    }
    const cyl = new THREE.Mesh(
      track(new THREE.CylinderGeometry(radii[i], radii[Math.min(4, i + 1)] * 0.92, segLen * 1.08, 9)),
      skinMat,
    );
    cyl.position.y = -segLen * 0.5;
    segGroup.add(cyl);
    parentObj.add(segGroup);
    trunkSegs.push(segGroup);
    parentObj = segGroup;
  }

  // 4 Articulated pillar legs (FL, FR, BL, BR)
  const legPositions: [number, number, number][] = [
    [0.52, 1.65, 0.88],
    [-0.52, 1.65, 0.88],
    [0.48, 1.62, -0.92],
    [-0.48, 1.62, -0.92],
  ];
  const legs: THREE.Group[] = [];
  for (const [lx, ly, lz] of legPositions) {
    const leg = new THREE.Group();
    leg.position.set(lx, ly, lz);
    const upper = new THREE.Mesh(track(new THREE.CylinderGeometry(0.28, 0.23, 0.9, 9)), skinMat);
    upper.position.y = -0.45;
    leg.add(upper);
    const lower = new THREE.Mesh(track(new THREE.CylinderGeometry(0.22, 0.24, 0.82, 9)), skinMat);
    lower.position.y = -1.24;
    leg.add(lower);
    root.add(leg);
    legs.push(leg);
  }

  const tail = new THREE.Mesh(track(new THREE.CylinderGeometry(0.045, 0.025, 0.92, 6)), skinMat);
  tail.position.set(0, 1.65, -1.78);
  tail.rotation.x = 0.26;
  root.add(tail);

  return { root, legs, trunkSegs, earL, earR, headGroup, tail, baseX: 0, baseZ: 0, scale };
}

export interface GiraffeRig {
  root: THREE.Group;
  legs: THREE.Group[];
  neckGroup: THREE.Group;
  headGroup: THREE.Group;
  baseX: number;
  baseZ: number;
}

function buildGiraffeRig(track: TrackResource, hideMat: THREE.Material, darkMat: THREE.Material, scale: number): GiraffeRig {
  const root = new THREE.Group();
  root.scale.setScalar(scale);

  // Sloping giraffe torso (high shoulders, lower hindquarters)
  const torso = new THREE.Mesh(track(new THREE.SphereGeometry(0.66, 12, 10)), hideMat);
  torso.scale.set(0.75, 0.86, 1.55);
  torso.position.set(0, 2.38, 0);
  torso.rotation.x = -0.22;
  root.add(torso);

  // Long articulated neck
  const neckGroup = new THREE.Group();
  neckGroup.position.set(0, 2.68, 0.72);
  root.add(neckGroup);

  const neck = new THREE.Mesh(track(new THREE.CylinderGeometry(0.14, 0.28, 2.45, 9)), hideMat);
  neck.position.set(0, 1.15, 0.22);
  neck.rotation.x = 0.18;
  neckGroup.add(neck);

  // Mane ridge
  const mane = new THREE.Mesh(track(new THREE.BoxGeometry(0.05, 2.25, 0.12)), darkMat);
  mane.position.set(0, 1.18, 0.04);
  mane.rotation.x = 0.18;
  neckGroup.add(mane);

  // Delicate giraffe head + ossicones
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 2.32, 0.44);
  neckGroup.add(headGroup);

  const head = new THREE.Mesh(track(new THREE.SphereGeometry(0.22, 10, 8)), hideMat);
  head.scale.set(0.8, 0.75, 1.72);
  head.position.set(0, 0, 0.18);
  headGroup.add(head);

  for (const sx of [-0.08, 0.08]) {
    const ossicone = new THREE.Mesh(track(new THREE.CylinderGeometry(0.02, 0.026, 0.24, 6)), darkMat);
    ossicone.position.set(sx, 0.2, -0.02);
    headGroup.add(ossicone);
  }

  // 4 tall slender legs
  const legPos: [number, number, number][] = [
    [0.28, 2.22, 0.65],
    [-0.28, 2.22, 0.65],
    [0.26, 1.98, -0.68],
    [-0.26, 1.98, -0.68],
  ];
  const legs: THREE.Group[] = [];
  for (const [lx, ly, lz] of legPos) {
    const leg = new THREE.Group();
    leg.position.set(lx, ly, lz);
    const mesh = new THREE.Mesh(track(new THREE.CylinderGeometry(0.11, 0.075, ly, 7)), hideMat);
    mesh.position.y = -ly * 0.5;
    leg.add(mesh);
    root.add(leg);
    legs.push(leg);
  }

  const tail = new THREE.Mesh(track(new THREE.CylinderGeometry(0.03, 0.02, 0.85, 5)), darkMat);
  tail.position.set(0, 1.78, -1.04);
  tail.rotation.x = 0.22;
  root.add(tail);

  return { root, legs, neckGroup, headGroup, baseX: 0, baseZ: 0 };
}

export interface HippoRig {
  root: THREE.Group;
  jaw: THREE.Group;
  legs: THREE.Group[];
  baseX: number;
  baseZ: number;
}

function buildHippoRig(track: TrackResource, skinMat: THREE.Material, innerMouthMat: THREE.Material, scale: number): HippoRig {
  const root = new THREE.Group();
  root.scale.setScalar(scale);

  // Heavy barrel body
  const body = new THREE.Mesh(track(new THREE.SphereGeometry(0.88, 14, 10)), skinMat);
  body.scale.set(0.98, 0.82, 1.62);
  body.position.set(0, 1.1, 0);
  root.add(body);

  // Broad sculpted organic hippo head, rounded cheek jowls & wide nostrils
  const cranium = new THREE.Mesh(track(new THREE.SphereGeometry(0.54, 14, 10)), skinMat);
  cranium.scale.set(1.06, 0.88, 1.12);
  cranium.position.set(0, 1.26, 1.26);
  root.add(cranium);

  const upperSnout = new THREE.Mesh(track(new THREE.SphereGeometry(0.46, 14, 10)), skinMat);
  upperSnout.scale.set(1.08, 0.56, 1.05);
  upperSnout.position.set(0, 1.22, 1.78);
  root.add(upperSnout);

  for (const sx of [-0.24, 0.24]) {
    const nostril = new THREE.Mesh(track(new THREE.SphereGeometry(0.16, 10, 8)), skinMat);
    nostril.scale.set(1.0, 0.72, 1.15);
    nostril.position.set(sx, 1.32, 2.02);
    root.add(nostril);
  }

  for (const sx of [-0.32, 0.32]) {
    const ear = new THREE.Mesh(track(new THREE.SphereGeometry(0.09, 7, 6)), skinMat);
    ear.position.set(sx, 1.64, 1.12);
    root.add(ear);
  }

  // Hinged rounded lower jaw (for expressive open-mouth hippo yawn!)
  const jaw = new THREE.Group();
  jaw.position.set(0, 1.06, 1.46);
  const lowerSnout = new THREE.Mesh(track(new THREE.SphereGeometry(0.4, 12, 8)), skinMat);
  lowerSnout.scale.set(1.02, 0.38, 1.02);
  lowerSnout.position.set(0, -0.06, 0.34);
  jaw.add(lowerSnout);
  const mouth = new THREE.Mesh(track(new THREE.SphereGeometry(0.32, 10, 8)), innerMouthMat);
  mouth.scale.set(0.96, 0.24, 0.92);
  mouth.position.set(0, 0.03, 0.32);
  jaw.add(mouth);
  root.add(jaw);

  const legs: THREE.Group[] = [];
  for (const [lx, lz] of [[0.48, 0.76], [-0.48, 0.76], [0.46, -0.78], [-0.46, -0.78]]) {
    const lg = new THREE.Group();
    lg.position.set(lx, 0.75, lz);
    const cyl = new THREE.Mesh(track(new THREE.CylinderGeometry(0.22, 0.2, 0.78, 8)), skinMat);
    cyl.position.y = -0.36;
    lg.add(cyl);
    root.add(lg);
    legs.push(lg);
  }

  return { root, jaw, legs, baseX: 0, baseZ: 0 };
}

export interface CrocodileRig {
  root: THREE.Group;
  tailSegs: THREE.Group[];
  head: THREE.Group;
  baseX: number;
  baseZ: number;
}

function buildCrocodileRig(track: TrackResource, scaleMat: THREE.Material, scuteMat: THREE.Material, scale: number): CrocodileRig {
  const root = new THREE.Group();
  root.scale.setScalar(scale);

  // Armored low torso
  const body = new THREE.Mesh(track(new THREE.CylinderGeometry(0.24, 0.26, 1.55, 8)), scaleMat);
  body.rotation.x = Math.PI * 0.5;
  body.scale.set(1.38, 1.0, 0.68);
  body.position.set(0, 0.22, 0);
  root.add(body);

  // Dorsal armored scutes
  for (let i = 0; i < 6; i++) {
    const scute = new THREE.Mesh(track(new THREE.BoxGeometry(0.18, 0.07, 0.16)), scuteMat);
    scute.position.set(0, 0.36, -0.55 + i * 0.22);
    root.add(scute);
  }

  // Tapered crocodile head & jaws
  const head = new THREE.Group();
  head.position.set(0, 0.24, 0.85);
  const snout = new THREE.Mesh(track(new THREE.BoxGeometry(0.36, 0.16, 0.92)), scaleMat);
  snout.position.set(0, 0, 0.42);
  head.add(snout);
  const snoutTip = new THREE.Mesh(track(new THREE.BoxGeometry(0.24, 0.12, 0.38)), scaleMat);
  snoutTip.position.set(0, -0.01, 0.94);
  head.add(snoutTip);
  root.add(head);

  // Splayed legs
  for (const [lx, lz] of [[0.38, 0.44], [-0.38, 0.44], [0.36, -0.46], [-0.36, -0.46]]) {
    const leg = new THREE.Mesh(track(new THREE.BoxGeometry(0.32, 0.11, 0.16)), scaleMat);
    leg.position.set(lx, 0.14, lz);
    leg.rotation.y = lx > 0 ? -0.35 : 0.35;
    root.add(leg);
  }

  // 4-segment articulated sinuous tail
  const tailSegs: THREE.Group[] = [];
  let parent: THREE.Object3D = root;
  const tailLens = [0.56, 0.54, 0.5, 0.46];
  const tailRad = [0.22, 0.17, 0.12, 0.07];
  for (let i = 0; i < 4; i++) {
    const sg = new THREE.Group();
    sg.position.set(0, i === 0 ? 0.2 : 0, i === 0 ? -0.78 : -tailLens[i - 1]);
    const mesh = new THREE.Mesh(track(new THREE.CylinderGeometry(tailRad[i] * 0.72, tailRad[i], tailLens[i] * 1.05, 7)), scaleMat);
    mesh.rotation.x = Math.PI * 0.5;
    mesh.scale.set(1.0, 1.0, 0.85);
    mesh.position.z = -tailLens[i] * 0.5;
    sg.add(mesh);
    parent.add(sg);
    tailSegs.push(sg);
    parent = sg;
  }

  return { root, tailSegs, head, baseX: 0, baseZ: 0 };
}

export interface AntelopeRig {
  root: THREE.Group;
  legs: THREE.Group[];
  neckGroup: THREE.Group;
  baseX: number;
  baseZ: number;
  phase: number;
}

function buildAntelopeRig(track: TrackResource, coatMat: THREE.Material, hornMat: THREE.Material, scale: number): AntelopeRig {
  const root = new THREE.Group();
  root.scale.setScalar(scale);

  const torso = new THREE.Mesh(track(new THREE.SphereGeometry(0.36, 10, 8)), coatMat);
  torso.scale.set(0.76, 0.88, 1.65);
  torso.position.set(0, 0.96, 0);
  root.add(torso);

  const neckGroup = new THREE.Group();
  neckGroup.position.set(0, 1.08, 0.44);
  const neck = new THREE.Mesh(track(new THREE.CylinderGeometry(0.08, 0.13, 0.54, 7)), coatMat);
  neck.position.set(0, 0.22, 0.12);
  neck.rotation.x = 0.42;
  neckGroup.add(neck);
  const head = new THREE.Mesh(track(new THREE.SphereGeometry(0.11, 8, 6)), coatMat);
  head.scale.set(0.8, 0.8, 1.65);
  head.position.set(0, 0.44, 0.28);
  neckGroup.add(head);
  for (const sx of [-0.055, 0.055]) {
    const horn = new THREE.Mesh(track(new THREE.CylinderGeometry(0.012, 0.022, 0.36, 5)), hornMat);
    horn.position.set(sx, 0.62, 0.16);
    horn.rotation.x = -0.35;
    horn.rotation.z = sx > 0 ? -0.18 : 0.18;
    neckGroup.add(horn);
  }
  root.add(neckGroup);

  const legs: THREE.Group[] = [];
  for (const [lx, lz] of [[0.14, 0.38], [-0.14, 0.38], [0.13, -0.4], [-0.13, -0.4]]) {
    const lg = new THREE.Group();
    lg.position.set(lx, 0.86, lz);
    const mesh = new THREE.Mesh(track(new THREE.CylinderGeometry(0.05, 0.032, 0.86, 6)), coatMat);
    mesh.position.y = -0.43;
    lg.add(mesh);
    root.add(lg);
    legs.push(lg);
  }

  return { root, legs, neckGroup, baseX: 0, baseZ: 0, phase: 0 };
}

export interface BirdRig {
  root: THREE.Group;
  wingL: THREE.Mesh;
  wingR: THREE.Mesh;
  orbitRadius: number;
  orbitHeight: number;
  orbitSpeed: number;
  phase: number;
  centerX: number;
  centerZ: number;
}

function buildBirdRig(track: TrackResource, featherMat: THREE.Material, beakMat: THREE.Material): BirdRig {
  const root = new THREE.Group();
  const body = new THREE.Mesh(track(new THREE.ConeGeometry(0.08, 0.44, 6)), featherMat);
  body.rotation.x = Math.PI * 0.5;
  root.add(body);

  const beak = new THREE.Mesh(track(new THREE.ConeGeometry(0.025, 0.16, 5)), beakMat);
  beak.rotation.x = Math.PI * 0.5;
  beak.position.z = 0.28;
  root.add(beak);

  const wingGeo = track(new THREE.BoxGeometry(0.56, 0.02, 0.18));
  wingGeo.translate(0.28, 0, 0);
  const wingL = new THREE.Mesh(wingGeo, featherMat);
  wingL.position.set(0.04, 0.02, 0.02);
  root.add(wingL);

  const wingGeoR = track(new THREE.BoxGeometry(0.56, 0.02, 0.18));
  wingGeoR.translate(-0.28, 0, 0);
  const wingR = new THREE.Mesh(wingGeoR, featherMat);
  wingR.position.set(-0.04, 0.02, 0.02);
  root.add(wingR);

  return {
    root,
    wingL,
    wingR,
    orbitRadius: 8,
    orbitHeight: 6,
    orbitSpeed: 0.4,
    phase: 0,
    centerX: 0,
    centerZ: 0,
  };
}

// ---------------------------------------------------------------------------
// Articulated Domesticated Long-Horned African Cattle & Human Figures (Seq 04 & 05)
// ---------------------------------------------------------------------------
export interface CattleRig {
  root: THREE.Group;
  legs: THREE.Group[];
  headGroup: THREE.Group;
  tail: THREE.Mesh;
  baseX: number;
  baseZ: number;
  phase: number;
}

function buildLongHornedCattleRig(
  track: TrackResource,
  hideMat: THREE.Material,
  hornMat: THREE.Material,
  scale: number,
): CattleRig {
  const root = new THREE.Group();
  root.scale.setScalar(scale);

  const body = new THREE.Mesh(track(new THREE.SphereGeometry(0.56, 12, 10)), hideMat);
  body.scale.set(0.82, 0.88, 1.62);
  body.position.set(0, 1.24, 0);
  root.add(body);

  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.44, 0.88);
  const neck = new THREE.Mesh(track(new THREE.CylinderGeometry(0.18, 0.28, 0.5, 8)), hideMat);
  neck.rotation.x = 0.65;
  neck.position.set(0, -0.02, 0.08);
  headGroup.add(neck);
  const head = new THREE.Mesh(track(new THREE.BoxGeometry(0.28, 0.26, 0.48)), hideMat);
  head.position.set(0, 0.06, 0.34);
  headGroup.add(head);

  // Iconic Saharan sweeping lyre-shaped cattle horns
  const hornCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.1, 0.16, 0.22),
    new THREE.Vector3(0.36, 0.42, 0.2),
    new THREE.Vector3(0.46, 0.78, 0.12),
    new THREE.Vector3(0.32, 0.96, 0.18),
  ]);
  const hornGeoL = track(new THREE.TubeGeometry(hornCurve, 10, 0.032, 6, false));
  const hornL = new THREE.Mesh(hornGeoL, hornMat);
  headGroup.add(hornL);
  const hornR = new THREE.Mesh(hornGeoL, hornMat);
  hornR.scale.x = -1;
  headGroup.add(hornR);
  root.add(headGroup);

  const legs: THREE.Group[] = [];
  for (const [lx, lz] of [[0.24, 0.56], [-0.24, 0.56], [0.22, -0.58], [-0.22, -0.58]]) {
    const lg = new THREE.Group();
    lg.position.set(lx, 1.06, lz);
    const m = new THREE.Mesh(track(new THREE.CylinderGeometry(0.085, 0.06, 1.06, 7)), hideMat);
    m.position.y = -0.53;
    lg.add(m);
    root.add(lg);
    legs.push(lg);
  }

  const tail = new THREE.Mesh(track(new THREE.CylinderGeometry(0.025, 0.018, 0.74, 5)), hideMat);
  tail.position.set(0, 1.0, -0.94);
  tail.rotation.x = 0.22;
  root.add(tail);

  return { root, legs, headGroup, tail, baseX: 0, baseZ: 0, phase: 0 };
}

export interface HumanFigureRig {
  root: THREE.Group;
  armL: THREE.Group;
  armR: THREE.Group;
  legL: THREE.Group;
  legR: THREE.Group;
  head: THREE.Group;
  baseX: number;
  baseZ: number;
  phase: number;
}

function buildHumanFigure(
  track: TrackResource,
  skinMat: THREE.Material,
  garmentMat: THREE.Material,
  options: {
    hasStaff?: boolean;
    hasHarpoon?: boolean;
    isArchaeologist?: boolean;
    shirtMat?: THREE.Material;
    hatMat?: THREE.Material;
    scaleCardMat?: THREE.Material;
    woodMat?: THREE.Material;
  } = {},
): HumanFigureRig {
  const root = new THREE.Group();

  // Legs
  const legMat = options.isArchaeologist ? garmentMat : skinMat;
  const legL = new THREE.Group();
  legL.position.set(0.11, 0.88, 0);
  const legLMesh = new THREE.Mesh(track(new THREE.CylinderGeometry(0.075, 0.055, 0.88, 8)), legMat);
  legLMesh.position.y = -0.44;
  legL.add(legLMesh);
  root.add(legL);

  const legR = new THREE.Group();
  legR.position.set(-0.11, 0.88, 0);
  const legRMesh = new THREE.Mesh(track(new THREE.CylinderGeometry(0.075, 0.055, 0.88, 8)), legMat);
  legRMesh.position.y = -0.44;
  legR.add(legRMesh);
  root.add(legR);

  // Waistcloth or trousers hip
  const hip = new THREE.Mesh(track(new THREE.CylinderGeometry(0.19, 0.21, 0.34, 9)), garmentMat);
  hip.position.y = 0.88;
  root.add(hip);

  // Torso
  const torso = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.18, 0.16, 0.56, 9)),
    options.isArchaeologist && options.shirtMat ? options.shirtMat : skinMat,
  );
  torso.position.y = 1.24;
  root.add(torso);

  // Head
  const head = new THREE.Group();
  head.position.set(0, 1.66, 0);
  const skull = new THREE.Mesh(track(new THREE.SphereGeometry(0.145, 10, 8)), skinMat);
  skull.scale.set(0.92, 1.05, 0.96);
  head.add(skull);

  if (options.isArchaeologist && options.hatMat) {
    const brim = new THREE.Mesh(track(new THREE.CylinderGeometry(0.28, 0.3, 0.03, 14)), options.hatMat);
    brim.position.y = 0.08;
    head.add(brim);
    const crown = new THREE.Mesh(track(new THREE.CylinderGeometry(0.13, 0.16, 0.14, 12)), options.hatMat);
    crown.position.y = 0.16;
    head.add(crown);
  }
  root.add(head);

  // Arms
  const armMat = options.isArchaeologist && options.shirtMat ? options.shirtMat : skinMat;
  const armL = new THREE.Group();
  armL.position.set(0.23, 1.46, 0);
  const armLMesh = new THREE.Mesh(track(new THREE.CylinderGeometry(0.052, 0.044, 0.62, 7)), armMat);
  armLMesh.position.y = -0.3;
  armL.add(armLMesh);
  root.add(armL);

  const armR = new THREE.Group();
  armR.position.set(-0.23, 1.46, 0);
  const armRMesh = new THREE.Mesh(track(new THREE.CylinderGeometry(0.052, 0.044, 0.62, 7)), armMat);
  armRMesh.position.y = -0.3;
  armR.add(armRMesh);
  root.add(armR);

  if (options.hasStaff && options.woodMat) {
    const staff = new THREE.Mesh(track(new THREE.CylinderGeometry(0.022, 0.022, 1.95, 6)), options.woodMat);
    staff.position.set(0, -0.32, 0.12);
    staff.rotation.x = 0.12;
    armR.add(staff);
  }

  if (options.hasHarpoon && options.woodMat) {
    const shaft = new THREE.Mesh(track(new THREE.CylinderGeometry(0.022, 0.022, 2.35, 6)), options.woodMat);
    shaft.rotation.x = Math.PI * 0.42;
    shaft.position.set(0, -0.38, 0.55);
    armR.add(shaft);
  }

  if (options.isArchaeologist && options.scaleCardMat) {
    // Archaeological black-and-white metric scale bar held near the rock art wall
    const card = new THREE.Mesh(track(new THREE.BoxGeometry(0.32, 0.08, 0.012)), options.scaleCardMat);
    card.position.set(0, -0.56, 0.22);
    armL.add(card);

    // Compact camera / field notebook in right hand
    const notebook = new THREE.Mesh(track(new THREE.BoxGeometry(0.18, 0.24, 0.025)), garmentMat);
    notebook.position.set(0, -0.52, 0.18);
    notebook.rotation.x = -0.5;
    armR.add(notebook);
  }

  return { root, armL, armR, legL, legR, head, baseX: 0, baseZ: 0, phase: 0 };
}

// ---------------------------------------------------------------------------
// STAGE 1: SAHARAN BASIN (Seq 01 Transformation, Seq 06 Drying, Seq 07 Dunes, Seq 08 Finale)
// ---------------------------------------------------------------------------
export interface SaharaBasinStage {
  root: THREE.Group;
  terrainUniforms: Record<string, THREE.IUniform>;
  waterMesh: THREE.Mesh;
  waterUniforms: Record<string, THREE.IUniform>;
  acaciaTrees: THREE.Group[];
  reeds: THREE.Group[];
  sandPlumes: THREE.Mesh[];
  birds: BirdRig[];
  distantWildlife: THREE.Group[];
  advancingDunes: THREE.Mesh[];
}

function buildSaharaBasinStage(
  track: TrackResource,
  sandstoneTex: { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture },
): SaharaBasinStage {
  const root = new THREE.Group();

  // High-resolution transformable Saharan terrain (analytical normal lighting, zero dFdx/dFdy)
  const terrainGeo = track(new THREE.PlaneGeometry(140, 140, 150, 150));
  terrainGeo.rotateX(-Math.PI * 0.5);
  const pos = terrainGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    pos.setY(i, getBasinHeight(x, z));
  }
  terrainGeo.computeVertexNormals();

  const terrainUniforms: Record<string, THREE.IUniform> = {
    uGreenWave: { value: 0.0 },
    uWaveCenterZ: { value: -45.0 },
    uDiatomite: { value: 0.0 },
    uDuneCover: { value: 0.0 },
    uWaterLevel: { value: -1.1 },
    uSunDir: { value: new THREE.Vector3(0.55, 0.52, 0.65).normalize() },
    uTime: { value: 0.0 },
  };

  const terrainMat = track(
    new THREE.ShaderMaterial({
      uniforms: terrainUniforms,
      vertexShader: /* glsl */ `
        varying vec3 vWorldPos;
        varying vec3 vNormalW;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          vNormalW = normalize(mat3(modelMatrix) * normal);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uGreenWave;
        uniform float uWaveCenterZ;
        uniform float uDiatomite;
        uniform float uDuneCover;
        uniform float uWaterLevel;
        uniform vec3 uSunDir;
        uniform float uTime;
        varying vec3 vWorldPos;
        varying vec3 vNormalW;

        float hash(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
        }
        float noise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
            mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
            f.y
          );
        }
        float fbm(vec2 p) {
          float v = 0.0;
          float a = 0.5;
          for (int i = 0; i < 4; i++) {
            v += a * noise(p);
            p *= 2.05;
            a *= 0.5;
          }
          return v;
        }

        vec3 lin(vec3 srgb) {
          return pow(max(srgb, vec3(0.0)), vec3(2.2));
        }

        void main() {
          vec2 xz = vWorldPos.xz;
          float y = vWorldPos.y;
          vec3 N = normalize(vNormalW);

          // Procedural wind-rippled golden apricot Saharan sand & ochre bedrock (linear space!)
          float nMacro = fbm(xz * 0.055);
          float nFine = fbm(xz * 0.32);
          float nDetail = fbm(xz * 1.15);
          float ripple = sin(xz.x * 2.6 + xz.y * 1.2 + nMacro * 6.5) * 0.5 + 0.5;

          vec3 goldenSand = mix(lin(vec3(0.80, 0.52, 0.25)), lin(vec3(0.92, 0.68, 0.36)), ripple * 0.42 + nFine * 0.58);
          vec3 shadowSand = lin(vec3(0.62, 0.36, 0.16));
          goldenSand = mix(shadowSand, goldenSand, 0.55 + 0.45 * nDetail);

          vec3 terracottaRock = mix(lin(vec3(0.56, 0.30, 0.16)), lin(vec3(0.72, 0.43, 0.22)), nMacro);
          float slope = 1.0 - clamp(N.y, 0.0, 1.0);
          vec3 desertCol = mix(goldenSand, terracottaRock, smoothstep(0.12, 0.36, slope));

          // Dry palaeochannel / basin floor alluvial silt
          float inBasin = 1.0 - smoothstep(-1.45, 0.35, y);
          vec3 dryWadiMud = mix(lin(vec3(0.66, 0.48, 0.30)), lin(vec3(0.52, 0.36, 0.22)), nFine);
          desertCol = mix(desertCol, dryWadiMud, inBasin * 0.72);

          // Exposed chalky white diatomite paleolake sediments (Seq 06 & Seq 07)
          float crackNoise = abs(noise(xz * 1.55) - 0.5);
          float cracks = 1.0 - smoothstep(0.01, 0.055, crackNoise);
          vec3 diatomiteCol = mix(lin(vec3(0.88, 0.85, 0.75)), lin(vec3(0.50, 0.41, 0.30)), cracks * 0.55);
          float lakeFloorMask = 1.0 - smoothstep(-1.85, -0.35, y);
          desertCol = mix(desertCol, diatomiteCol, lakeFloorMask * uDiatomite);

          // Stepped pale ancient shoreline rings around contracting lake
          float ringDist = abs(y - (-0.52)) * 4.5;
          float ring2 = abs(y - (-1.12)) * 5.0;
          float shoreRing = (exp(-ringDist * ringDist) + exp(-ring2 * ring2)) * uDiatomite * 0.52;
          desertCol = mix(desertCol, lin(vec3(0.88, 0.82, 0.68)), shoreRing);

          // Realistic Sahelian savannah mosaic (lush papyrus-green by water -> olive-gold grassland -> terracotta uplands)
          float riverCenterX = sin(xz.y * 0.085 + 0.4) * 7.5 + cos(xz.y * 0.042 - 0.5) * 4.2;
          float distFromRiver = abs(xz.x - riverCenterX);
          float moisture = clamp((1.0 - smoothstep(2.0, 28.0, distFromRiver)) * 0.82 + (1.0 - smoothstep(-0.8, 5.2, y)) * 0.78, 0.0, 1.0);
          vec3 reedGreen = lin(vec3(0.18, 0.44, 0.14));
          vec3 savannahGrass = mix(lin(vec3(0.32, 0.52, 0.18)), lin(vec3(0.62, 0.58, 0.24)), clamp(nMacro * 1.15 - 0.1, 0.0, 1.0));
          vec3 greenMosaic = mix(savannahGrass, reedGreen, smoothstep(0.42, 0.92, moisture));
          // Keep steep escarpment slopes rich terracotta rock even during humid peak
          greenMosaic = mix(greenMosaic, terracottaRock * 0.92, smoothstep(0.18, 0.42, slope));

          // Spatial wave front sweeping cleanly from north (z = -45) southward (z = +45) as uWaveCenterZ advances!
          float waveProgress = 1.0 - smoothstep(uWaveCenterZ - 14.0, uWaveCenterZ + 12.0, xz.y - nMacro * 10.0);
          float greenMask = clamp(uGreenWave * waveProgress * (0.48 + 0.52 * moisture), 0.0, 1.0);

          vec3 albedo = mix(desertCol, greenMosaic, greenMask);

          // Wet dark alluvial mud rim right along waterline
          float wetEdge = smoothstep(uWaterLevel + 0.55, uWaterLevel - 0.05, y) * smoothstep(-3.6, -2.2, uWaterLevel);
          albedo = mix(albedo, albedo * vec3(0.42, 0.36, 0.28), wetEdge * 0.65);

          // Advancing golden wind-sculpted sand dunes encroaching across basin flanks in Seq 07
          // while preserving a clearly legible winding pale diatomite palaeochannel from orbit/above!
          float channelProtect = smoothstep(2.4, 7.6, distFromRiver);
          float duneMask = smoothstep(-0.85, 1.2, y) * uDuneCover * (0.35 + 0.65 * channelProtect) * smoothstep(0.22, 0.76, nMacro);
          albedo = mix(albedo, goldenSand * 1.06, duneMask * 0.9);

          // Warm African directional sunlight + sky fill
          vec3 L = normalize(uSunDir);
          float NdotL = max(dot(N, L), 0.0);
          vec3 skyFill = lin(vec3(0.54, 0.62, 0.70)) * (0.32 + 0.68 * max(N.y, 0.0));
          vec3 sunLight = lin(vec3(1.0, 0.93, 0.80)) * NdotL * 1.32;
          vec3 col = albedo * (skyFill * 0.58 + sunLight);

          // Subtle Saharan atmospheric aerial perspective
          float dist = length(cameraPosition - vWorldPos);
          float fog = smoothstep(42.0, 148.0, dist);
          vec3 fogCol = mix(lin(vec3(0.89, 0.75, 0.56)), lin(vec3(0.70, 0.82, 0.90)), uGreenWave * 0.72);
          col = mix(col, fogCol, fog * 0.68);

          gl_FragColor = vec4(col, 1.0);
        }
      `,
    }),
  );

  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  root.add(terrainMesh);

  // Shimmering animated water plane for the ancient Saharan lake & meandering river
  const { material: waterMat, uniforms: waterUniforms } = createAfricanWaterMaterial(track);
  const waterGeo = track(new THREE.PlaneGeometry(118, 124, 48, 48));
  waterGeo.rotateX(-Math.PI * 0.5);
  const waterMesh = new THREE.Mesh(waterGeo, waterMat);
  waterMesh.position.y = -3.6;
  root.add(waterMesh);

  // Iconic Tassili n'Ajjer / Ennedi flat-topped sandstone escarpments along the horizon
  const mesaMat = track(
    new THREE.MeshStandardMaterial({
      map: sandstoneTex.map,
      bumpMap: sandstoneTex.bumpMap,
      bumpScale: 0.45,
      roughness: 0.88,
      metalness: 0.02,
      color: new THREE.Color('#dfad7c'),
    }),
  );
  const mesaSpecs: [number, number, number, number, number, number][] = [
    [-38, -46, 8.0, 16.5, 13.5, 101],
    [-16, -52, 10.5, 19.5, 15.0, 202],
    [14, -54, 9.8, 18.5, 14.0, 303],
    [38, -44, 8.5, 16.5, 13.0, 404],
    [-46, -16, 6.5, 13.5, 10.5, 505],
    [47, -18, 7.0, 14.0, 11.0, 606],
  ];
  for (const [mx, mz, rt, rb, mh, seed] of mesaSpecs) {
    const mesa = buildSandstoneMesa(track, mesaMat, rt, rb, mh, seed);
    mesa.position.set(mx, getBasinHeight(mx, mz) + mh * 0.28 - 1.2, mz);
    root.add(mesa);
  }

  // Flat-topped African Acacia groves positioned richly along the riverbanks & savannah terrace
  const barkMat = track(new THREE.MeshStandardMaterial({ color: '#5c402c', roughness: 0.92 }));
  const canopyMat = track(new THREE.MeshStandardMaterial({ color: '#456f2c', roughness: 0.86 }));
  const acaciaTrees: THREE.Group[] = [];
  const randTree = seeded(7104);
  for (let i = 0; i < 86; i++) {
    const z = -28 + randTree() * 48;
    const riverX = getBasinRiverCenterX(z);
    const side = randTree() > 0.5 ? 1 : -1;
    const x = riverX + side * (5.6 + randTree() * 22.0);
    // Keep right-foreground aerial camera sightline clean so no canopy clips the lens
    if (z > 13 && x > 4) continue;
    const y = getBasinHeight(x, z);
    if (y < -0.52 || y > 4.4) continue;
    const tree = buildAcaciaTree(track, barkMat, canopyMat, 900 + i * 17);
    const sc = 0.85 + randTree() * 0.62;
    tree.position.set(x, y - 0.14, z);
    tree.userData = { targetScale: sc, zPos: z };
    tree.scale.setScalar(0.001);
    root.add(tree);
    acaciaTrees.push(tree);
  }

  // Lush shoreline papyrus & reeds along water margins
  const reedMat = track(new THREE.MeshStandardMaterial({ color: '#47782c', roughness: 0.86 }));
  const reeds: THREE.Group[] = [];
  const randReed = seeded(3309);
  const reedBladeGeo = track(new THREE.ConeGeometry(0.11, 1.85, 5));
  for (let i = 0; i < 120; i++) {
    const z = -22 + randReed() * 44;
    const riverX = getBasinRiverCenterX(z);
    const side = randReed() > 0.5 ? 1 : -1;
    const x = riverX + side * (2.6 + randReed() * 14.5);
    const y = getBasinHeight(x, z);
    if (y < -0.92 || y > 0.45) continue;
    const clump = new THREE.Group();
    for (let k = 0; k < 5; k++) {
      const blade = new THREE.Mesh(reedBladeGeo, reedMat);
      blade.position.set((randReed() - 0.5) * 0.6, 0.78, (randReed() - 0.5) * 0.6);
      blade.rotation.set((randReed() - 0.5) * 0.3, 0, (randReed() - 0.5) * 0.3);
      clump.add(blade);
    }
    clump.position.set(x, y, z);
    clump.userData = { targetScale: 0.95 + randReed() * 0.65, zPos: z };
    clump.scale.setScalar(0.001);
    root.add(clump);
    reeds.push(clump);
  }

  // Subtle airborne golden sand haze drifting off dune crests (Seq 01 & Seq 07)
  const sandPlumeMat = createSoftPlumeMaterial(track, '#e6b877', 0.14);
  const sandPlumes: THREE.Mesh[] = [];
  const plumeGeo = track(new THREE.SphereGeometry(1, 14, 10));
  const randPlume = seeded(5512);
  for (let i = 0; i < 12; i++) {
    const mesh = new THREE.Mesh(plumeGeo, sandPlumeMat);
    const x = -32 + randPlume() * 64;
    const z = -20 + randPlume() * 34;
    mesh.position.set(x, getBasinHeight(x, z) + 2.2, z);
    mesh.scale.set(7.5 + randPlume() * 5.0, 1.3 + randPlume() * 0.65, 3.2 + randPlume() * 2.0);
    mesh.userData = { baseX: x, baseZ: z, speed: 1.6 + randPlume() * 1.8, phase: randPlume() * Math.PI * 2 };
    root.add(mesh);
    sandPlumes.push(mesh);
  }

  // Keep advancingDunes array empty — dune encroachment is seamlessly sculpted into the terrain shader so zero bulbous mounds appear!
  const advancingDunes: THREE.Mesh[] = [];

  // Wetland birds soaring over the newly filled Saharan basin
  const featherMat = track(new THREE.MeshStandardMaterial({ color: '#f8f5ec', roughness: 0.7 }));
  const beakMat = track(new THREE.MeshStandardMaterial({ color: '#d4822a', roughness: 0.6 }));
  const birds: BirdRig[] = [];
  const randBird = seeded(1928);
  for (let i = 0; i < 20; i++) {
    const b = buildBirdRig(track, featherMat, beakMat);
    b.centerX = 1.5 + (randBird() - 0.5) * 14;
    b.centerZ = 1.0 + (randBird() - 0.5) * 16;
    b.orbitRadius = 6 + randBird() * 14;
    b.orbitHeight = 2.6 + randBird() * 5.2;
    b.orbitSpeed = 0.28 + randBird() * 0.24;
    b.phase = randBird() * Math.PI * 2;
    b.root.scale.setScalar(0.9 + randBird() * 0.45);
    root.add(b.root);
    birds.push(b);
  }

  // Distant basin elephants positioned strictly on the dry green shoreline terrace (y > -0.45)
  const distEleMat = track(new THREE.MeshStandardMaterial({ color: '#6b6258', roughness: 0.9 }));
  const tuskMat = track(new THREE.MeshStandardMaterial({ color: '#efe5cc', roughness: 0.5 }));
  const distantWildlife: THREE.Group[] = [];
  const herdSpots: [number, number, number][] = [
    [-16.2, 6.2, 0.65],
    [-18.0, 7.6, 0.55],
    [19.5, 4.5, 0.62],
    [21.2, 6.0, 0.50],
    [-14.8, -5.8, 0.58],
  ];
  for (const [hx, hz, sc] of herdSpots) {
    const e = buildElephantRig(track, distEleMat, tuskMat, sc);
    e.root.position.set(hx, Math.max(-0.4, getBasinHeight(hx, hz)), hz);
    e.root.rotation.y = hx < 0 ? 0.95 : -1.15;
    e.root.userData = { baseX: hx, baseZ: hz };
    root.add(e.root);
    distantWildlife.push(e.root);
  }

  return {
    root,
    terrainUniforms,
    waterMesh,
    waterUniforms,
    acaciaTrees,
    reeds,
    sandPlumes,
    birds,
    distantWildlife,
    advancingDunes,
  };
}

// ---------------------------------------------------------------------------
// STAGE 2: 3D NORTH AFRICA PALAEOCLIMATE & RADAR MAP (Seq 02 & Seq 08 Beat 2)
// ---------------------------------------------------------------------------
export interface NorthAfricaMapStage {
  root: THREE.Group;
  mapUniforms: Record<string, THREE.IUniform>;
  oceanUniforms: Record<string, THREE.IUniform>;
  monsoonStreams: THREE.Mesh[];
  rainClouds: THREE.Group;
  rainStreaks: THREE.LineSegments;
  insolationArc: THREE.Mesh;
  palaeoLakes: THREE.Mesh[];
}

function buildNorthAfricaMapStage(track: TrackResource): NorthAfricaMapStage {
  const root = new THREE.Group();

  // Smooth continuous signed-distance continental coastline field (zero jagged sawtooth stair-steps!)
  const sampleAfricaMask = (x: number, z: number): { landFactor: number; elev: number; lakeMask: number; channelMask: number } => {
    const coastNoise = (fbm2(x * 0.24 + 3.1, z * 0.24 - 1.7, 3) - 0.5) * 1.15;

    // 1. Main North & West African continental SDF (> 0 inside land)
    const northCoastZ =
      x < -4
        ? -10.3 + Math.sin((x + 14) * 0.35) * 0.65
        : x < 4
          ? -10.1 + smoothstep(-4, 2, x) * 2.3
          : -7.8 - Math.sin((x - 4) * 0.28) * 0.6;
    const westCoastX =
      z < -3.5
        ? -12.4 - (z + 10.5) * 1.08
        : z < 3.5
          ? -20.1 + smoothstep(0.5, 4.5, z) * 2.2
          : -17.4 + (z - 3.5) * 1.12;
    const redSeaX = 16.5 + (z + 6.5) * 0.42;
    const eastLimitX = z < -6.5 ? 16.5 : redSeaX - 0.65;
    const guineaCoastZ = 9.3 + Math.sin((x + 4) * 0.35) * 0.85;

    const dNorth = z - northCoastZ;
    const dWest = x - westCoastX;
    const dEast = eastLimitX - x;
    const dSouth = 15.2 - z;
    // Smooth Gulf of Guinea coastal bay carving for x < 4.2
    const dGuinea = x < 4.2 ? Math.max(guineaCoastZ - z, (x - 4.2) * -0.95) : 10.0;
    const africaSdf = Math.min(dNorth, dWest, dEast, dSouth, x < 4.2 ? guineaCoastZ - z : 15.2 - z) + coastNoise * 0.7;
    // Blend Gulf of Guinea corner smoothly
    const guineaBlend = smoothstep(2.4, 6.2, x);
    const southEdge = guineaCoastZ * (1 - guineaBlend) + 15.2 * guineaBlend;
    const smoothAfricaSdf = Math.min(dNorth, dWest, dEast, southEdge - z) + coastNoise * 0.72;
    void dGuinea;
    void africaSdf;

    // 2. Smooth organic Iberian / Italian / Balkan & Arabian landmasses across Mediterranean & Red Sea
    const ellipseSdf = (cx: number, cz: number, rx: number, rz: number) =>
      (1.0 - Math.sqrt(Math.pow((x - cx) / rx, 2) + Math.pow((z - cz) / rz, 2))) * Math.min(rx, rz);
    const iberiaSdf = ellipseSdf(-10.5, -13.6, 5.4, 2.2) + coastNoise * 0.45;
    const italySdf = ellipseSdf(4.2, -13.4, 2.4, 2.2) + coastNoise * 0.4;
    const balkansSdf = ellipseSdf(15.5, -13.6, 6.2, 2.2) + coastNoise * 0.45;
    const arabiaSdf = Math.min(x - (redSeaX + 1.85), 26.0 - x, z - -10.5, 10.2 - z) + coastNoise * 0.6;

    const totalSdf = Math.max(smoothAfricaSdf, iberiaSdf, italySdf, balkansSdf, arabiaSdf);
    const landFactor = smoothstep(-0.75, 0.85, totalSdf);

    // Iconic African mountain massifs
    const bump = (cx: number, cz: number, rx: number, rz: number, h: number) => {
      const dx = (x - cx) / rx;
      const dz = (z - cz) / rz;
      return h * Math.exp(-(dx * dx + dz * dz));
    };

    const atlas = bump(-10.5, -8.8, 5.2, 1.8, 2.25);
    const hoggar = bump(-2.5, -2.0, 3.4, 2.8, 2.05);
    const tassili = bump(-0.2, -3.5, 2.8, 2.0, 1.55);
    const tibesti = bump(5.2, -1.2, 2.8, 2.4, 2.35);
    const ennedi = bump(8.6, 1.8, 2.2, 1.9, 1.55);
    const darfur = bump(10.4, 4.2, 2.2, 2.0, 1.45);
    const ethiopia = bump(17.2, 6.8, 3.6, 3.2, 2.5);

    const interiorElev = 0.52 + atlas + hoggar + tassili + tibesti + ennedi + darfur + ethiopia + fbm2(x * 0.16, z * 0.16, 4) * 0.62;
    // Smooth continental shelf tapering cleanly below sea level (y = 0.02)
    const elev = -0.58 * (1 - landFactor) + interiorElev * landFactor;

    // Palaeohydrology (restricted strictly to African continent interior)
    const inAfrica = smoothstep(0.2, 0.9, smoothAfricaSdf);
    const megaChad = Math.exp(-(Math.pow((x - 4.4) / 2.9, 2) + Math.pow((z - 3.6) / 2.3, 2)));
    const megafezzan = Math.exp(-(Math.pow((x - 2.2) / 2.2, 2) + Math.pow((z - -5.2) / 1.5, 2)));
    const chotts = Math.exp(-(Math.pow((x - -1.8) / 2.1, 2) + Math.pow((z - -7.6) / 1.0, 2)));
    const lakeMask = clamp((megaChad + megafezzan * 0.85 + chotts * 0.72) * inAfrica, 0, 1);

    const tamZ = -1.6 + (x + 2.5) * -0.14 + Math.sin(x * 0.35) * 0.65;
    const tamDist = Math.abs(z - tamZ);
    const tamChannel = x < -1.5 && x > -19.8 ? Math.exp(-(tamDist * tamDist) / 0.42) : 0;

    const howarZ = 2.6 - (x - 8.5) * 0.22 + Math.sin(x * 0.5) * 0.35;
    const howarDist = Math.abs(z - howarZ);
    const howarChannel = x > 7.4 && x < 14.4 ? Math.exp(-(howarDist * howarDist) / 0.35) : 0;

    const nileX = 14.2 + Math.sin(z * 0.42) * 0.65;
    const nileDist = Math.abs(x - nileX);
    const nileChannel = z > -8.2 && z < 11.5 ? Math.exp(-(nileDist * nileDist) / 0.32) : 0;

    const channelMask = clamp((tamChannel + howarChannel + nileChannel) * inAfrica, 0, 1);
    return { landFactor, elev, lakeMask, channelMask };
  };

  // Sculpted 3D North Africa relief mesh
  const mapGeo = track(new THREE.PlaneGeometry(52, 32, 180, 120));
  mapGeo.rotateX(-Math.PI * 0.5);
  const pos = mapGeo.attributes.position as THREE.BufferAttribute;
  const hydroAttr = new Float32Array(pos.count * 3); // r=landFactor, g=lakeMask, b=channelMask
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const s = sampleAfricaMask(x, z);
    pos.setY(i, s.elev);
    hydroAttr[i * 3] = s.landFactor;
    hydroAttr[i * 3 + 1] = s.lakeMask;
    hydroAttr[i * 3 + 2] = s.channelMask;
  }
  mapGeo.setAttribute('aHydro', new THREE.BufferAttribute(hydroAttr, 3));
  mapGeo.computeVertexNormals();

  const mapUniforms: Record<string, THREE.IUniform> = {
    uMonsoonGreen: { value: 0.0 },
    uLakeExpand: { value: 0.0 },
    uRadarScan: { value: 0.0 },
    uRadarX: { value: -28.0 },
    uSunDir: { value: new THREE.Vector3(0.42, 0.72, 0.55).normalize() },
    uTime: { value: 0.0 },
  };

  const mapMat = track(
    new THREE.ShaderMaterial({
      uniforms: mapUniforms,
      vertexShader: /* glsl */ `
        attribute vec3 aHydro;
        varying vec3 vWorldPos;
        varying vec3 vNormalW;
        varying vec3 vHydro;
        void main() {
          vHydro = aHydro;
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          vNormalW = normalize(mat3(modelMatrix) * normal);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uMonsoonGreen;
        uniform float uLakeExpand;
        uniform float uRadarScan;
        uniform float uRadarX;
        uniform vec3 uSunDir;
        uniform float uTime;
        varying vec3 vWorldPos;
        varying vec3 vNormalW;
        varying vec3 vHydro;

        float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float noise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
            mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
            f.y
          );
        }
        float fbm(vec2 p) {
          float v = 0.0; float a = 0.5;
          for (int i = 0; i < 4; i++) { v += a * noise(p); p *= 2.04; a *= 0.5; }
          return v;
        }

        vec3 lin(vec3 srgb) {
          return pow(max(srgb, vec3(0.0)), vec3(2.2));
        }

        void main() {
          if (vHydro.r < 0.35) discard;
          vec2 xz = vWorldPos.xz;
          vec3 N = normalize(vNormalW);
          float n = fbm(xz * 0.28);

          // Realistic Saharan desert base: golden ergs + darker rocky hammada/massifs (linear space!)
          vec3 ergSand = mix(lin(vec3(0.80, 0.58, 0.33)), lin(vec3(0.90, 0.72, 0.45)), n);
          vec3 massifRock = lin(vec3(0.46, 0.30, 0.19));
          float rockMask = smoothstep(1.15, 2.35, vWorldPos.y);
          vec3 col = mix(ergSand, massifRock, rockMask * 0.84);

          // Sub-Saharan southern fringe always has light Sahelian warmth
          float latSouth = smoothstep(4.0, 12.0, xz.y);
          col = mix(col, lin(vec3(0.28, 0.46, 0.18)), latSouth * 0.74);

          // Uneven Green Sahara mosaic (strongest in Sahel, Lake Mega-Chad, western & central corridors; drier in northern/eastern massifs)
          float monsoonReach = smoothstep(-9.2, 5.2, xz.y + n * 4.2) * (1.0 - rockMask * 0.62);
          float mosaic = clamp(monsoonReach * uMonsoonGreen + (vHydro.g * 0.6 + vHydro.b * 0.7) * uMonsoonGreen, 0.0, 1.0);
          vec3 savannah = mix(lin(vec3(0.48, 0.54, 0.22)), lin(vec3(0.18, 0.44, 0.16)), clamp(n * 0.6 + vHydro.g * 0.5 + latSouth * 0.4, 0.0, 1.0));
          col = mix(col, savannah, mosaic * 0.88);

          // Ancient Lakes & Rivers expanding during AHP (Seq 02)
          float waterMask = clamp(smoothstep(0.38 - uLakeExpand * 0.24, 0.65 - uLakeExpand * 0.16, vHydro.g) * uLakeExpand
                                + smoothstep(0.35, 0.72, vHydro.b) * uLakeExpand * 0.92, 0.0, 1.0);
          vec3 palaeoWater = mix(lin(vec3(0.08, 0.42, 0.66)), lin(vec3(0.18, 0.66, 0.80)), n);
          col = mix(col, palaeoWater, waterMask * 0.94);

          // Lighting
          float NdotL = max(dot(N, normalize(uSunDir)), 0.0);
          col *= (0.45 + 0.92 * NdotL);

          // Seq 08 Beat 2: Subsurface Orbital Radar Scan illuminating buried palaeochannels beneath modern sand!
          if (uRadarScan > 0.01) {
            float scanLine = exp(-pow((xz.x - uRadarX) * 0.85, 2.0));
            float revealed = smoothstep(uRadarX + 1.2, uRadarX - 2.4, xz.x);
            float buriedHydro = clamp(vHydro.b * 1.15 + smoothstep(0.28, 0.75, vHydro.g) * 0.9, 0.0, 1.0);
            vec3 radarGlow = lin(vec3(0.22, 0.86, 0.98)) * buriedHydro * revealed * uRadarScan * 1.35;
            vec3 scanBeam = lin(vec3(0.98, 0.76, 0.30)) * scanLine * uRadarScan * 0.75;
            col += radarGlow + scanBeam;
          }

          gl_FragColor = vec4(col, 1.0);
        }
      `,
    }),
  );
  const mapMesh = new THREE.Mesh(mapGeo, mapMat);
  root.add(mapMesh);

  // Surrounding Atlantic, Gulf of Guinea, Mediterranean & Red Sea animated ocean plane
  const { material: oceanMat, uniforms: oceanUniforms } = createAfricanWaterMaterial(track);
  oceanUniforms.uDeepColor.value.set('#0a2f4f');
  oceanUniforms.uShallowColor.value.set('#185b7c');
  oceanUniforms.uOpacity.value = 1.0;
  const oceanGeo = track(new THREE.PlaneGeometry(86, 62, 24, 24));
  oceanGeo.rotateX(-Math.PI * 0.5);
  const oceanMesh = new THREE.Mesh(oceanGeo, oceanMat);
  oceanMesh.position.y = 0.02;
  root.add(oceanMesh);

  // Subtle golden Solar Insolation Orbital Arc over the Tropic of Cancer (Seq 02)
  const insolationArc = new THREE.Mesh(
    track(new THREE.TorusGeometry(22, 0.14, 10, 80, Math.PI * 0.86)),
    track(
      new THREE.MeshBasicMaterial({
        color: '#f8cc70',
        transparent: true,
        opacity: 0.58,
      }),
    ),
  );
  insolationArc.position.set(0, 1.5, -2.2);
  insolationArc.rotation.z = Math.PI * 0.07;
  root.add(insolationArc);

  // Curving 3D West African Monsoon Moisture Streams sweeping inland from Atlantic / Gulf of Guinea
  const monsoonStreams: THREE.Mesh[] = [];
  const streamPaths: THREE.Vector3[][] = [
    [new THREE.Vector3(-23, 1.4, 11), new THREE.Vector3(-14, 2.8, 7), new THREE.Vector3(-6, 3.3, 1.5), new THREE.Vector3(2, 2.5, -3.2)],
    [new THREE.Vector3(-18, 1.3, 13), new THREE.Vector3(-8, 2.7, 8.5), new THREE.Vector3(0.5, 3.2, 2.5), new THREE.Vector3(7.5, 2.4, -1.8)],
    [new THREE.Vector3(-11, 1.3, 14), new THREE.Vector3(-2, 2.6, 9.5), new THREE.Vector3(5.2, 3.1, 3.8), new THREE.Vector3(11.5, 2.3, 0.5)],
    [new THREE.Vector3(-24, 1.5, 5), new THREE.Vector3(-16, 2.5, 2), new THREE.Vector3(-8, 2.8, -1.8), new THREE.Vector3(-1, 2.2, -5.2)],
  ];
  for (let i = 0; i < streamPaths.length; i++) {
    const curve = new THREE.CatmullRomCurve3(streamPaths[i]);
    const tubeGeo = track(new THREE.TubeGeometry(curve, 36, 0.24, 8, false));
    const mat = track(
      new THREE.MeshBasicMaterial({
        color: '#88dff2',
        transparent: true,
        opacity: 0.48,
      }),
    );
    const mesh = new THREE.Mesh(tubeGeo, mat);
    mesh.userData = { index: i };
    root.add(mesh);
    monsoonStreams.push(mesh);
  }

  // Monsoon Cloud Clusters & Fine Rain Curtain Streaks
  const rainClouds = new THREE.Group();
  const cloudMat = createSoftPlumeMaterial(track, '#eef4f8', 0.72);
  const puffGeo = track(new THREE.SphereGeometry(1, 12, 9));
  const cloudCenters: [number, number, number][] = [
    [-11, 4.6, 2.2],
    [-4, 5.1, 1.0],
    [3.5, 5.0, 2.4],
    [8.2, 4.8, 2.6],
    [-6.5, 4.7, -2.5],
    [1.8, 4.9, -2.8],
  ];
  const randCloud = seeded(6021);
  for (const [cx, cy, cz] of cloudCenters) {
    for (let k = 0; k < 5; k++) {
      const puff = new THREE.Mesh(puffGeo, cloudMat);
      puff.position.set(cx + (randCloud() - 0.5) * 3.4, cy + (randCloud() - 0.5) * 0.65, cz + (randCloud() - 0.5) * 2.4);
      puff.scale.set(1.9 + randCloud() * 1.4, 0.75 + randCloud() * 0.35, 1.5 + randCloud() * 1.1);
      rainClouds.add(puff);
    }
  }
  root.add(rainClouds);

  // Fine monsoon rain streaks below clouds
  const rainPositions: number[] = [];
  for (const [cx, cy, cz] of cloudCenters) {
    for (let r = 0; r < 18; r++) {
      const rx = cx + (randCloud() - 0.5) * 4.5;
      const rz = cz + (randCloud() - 0.5) * 3.2;
      const topY = cy - 0.6 - randCloud() * 1.2;
      rainPositions.push(rx, topY, rz, rx - 0.2, topY - 1.45, rz - 0.15);
    }
  }
  const rainGeo = track(new THREE.BufferGeometry());
  rainGeo.setAttribute('position', new THREE.Float32BufferAttribute(rainPositions, 3));
  const rainMat = track(new THREE.LineBasicMaterial({ color: '#b7e6f5', transparent: true, opacity: 0.45 }));
  const rainStreaks = new THREE.LineSegments(rainGeo, rainMat);
  root.add(rainStreaks);

  // Extra gleaming 3D water discs over Lake Mega-Chad and Megafezzan for crisp specular highlights
  const palaeoLakes: THREE.Mesh[] = [];
  const lakeHighlightMat = track(
    new THREE.MeshStandardMaterial({
      color: '#2088b8',
      roughness: 0.18,
      metalness: 0.12,
      transparent: true,
      opacity: 0.88,
    }),
  );
  const megaChadDisc = new THREE.Mesh(track(new THREE.CylinderGeometry(2.6, 2.6, 0.08, 24)), lakeHighlightMat);
  megaChadDisc.scale.set(1.12, 1, 0.88);
  megaChadDisc.position.set(4.4, 0.88, 3.6);
  root.add(megaChadDisc);
  palaeoLakes.push(megaChadDisc);

  return {
    root,
    mapUniforms,
    oceanUniforms,
    monsoonStreams,
    rainClouds,
    rainStreaks,
    insolationArc,
    palaeoLakes,
  };
}

// ---------------------------------------------------------------------------
// STAGE 3: LIVING AFRICAN WILDLIFE ECOSYSTEM (Sequence 03 — Signature Moment #2)
// ---------------------------------------------------------------------------
export interface WildlifeEcosystemStage {
  root: THREE.Group;
  waterUniforms: Record<string, THREE.IUniform>;
  elephants: ElephantRig[];
  giraffes: GiraffeRig[];
  hippos: HippoRig[];
  crocodiles: CrocodileRig[];
  antelopes: AntelopeRig[];
  birds: BirdRig[];
}

function buildWildlifeEcosystemStage(
  track: TrackResource,
  sandstoneTex: { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture },
): WildlifeEcosystemStage {
  const root = new THREE.Group();

  // Sculpted sunlit African savannah lakeshore & sandy riverbank terrain
  const geo = track(new THREE.PlaneGeometry(110, 96, 120, 100));
  geo.rotateX(-Math.PI * 0.5);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(pos.count * 3);
  const cSand = new THREE.Color('#d2ad74');
  const cWetMud = new THREE.Color('#7a6242');
  const cGrass = new THREE.Color('#648238');
  const cSavannahGold = new THREE.Color('#9ea24d');
  const cTmp = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const y = getWildlifeTerrainY(x, z);
    pos.setY(i, y);

    const n = fbm2(x * 0.09 + 2.1, z * 0.09 - 4.3, 3);
    if (y < 0.08) {
      cTmp.copy(cWetMud).lerp(cSand, smoothstep(-0.8, 0.12, y));
    } else if (y < 0.52) {
      cTmp.copy(cSand).lerp(cGrass, smoothstep(0.08, 0.52, y));
    } else {
      cTmp.copy(cGrass).lerp(cSavannahGold, clamp(n * 1.15 - 0.12, 0, 1));
    }
    colors[i * 3] = cTmp.r;
    colors[i * 3 + 1] = cTmp.g;
    colors[i * 3 + 2] = cTmp.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();

  const terrainMat = track(
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.92,
      metalness: 0.0,
    }),
  );
  root.add(new THREE.Mesh(geo, terrainMat));

  // Sparkling shallow Saharan lake
  const { material: waterMat, uniforms: waterUniforms } = createAfricanWaterMaterial(track);
  const waterGeo = track(new THREE.PlaneGeometry(110, 56, 48, 32));
  waterGeo.rotateX(-Math.PI * 0.5);
  const water = new THREE.Mesh(waterGeo, waterMat);
  water.position.set(0, 0.0, 20);
  root.add(water);

  // Far horizon Tassili mesas so the wildlife stage shares North African identity!
  const mesaMat = track(
    new THREE.MeshStandardMaterial({
      map: sandstoneTex.map,
      bumpMap: sandstoneTex.bumpMap,
      bumpScale: 0.35,
      color: '#dfa975',
      roughness: 0.9,
    }),
  );
  for (const [mx, mz, rt, rb, mh, sd] of [
    [-28, -42, 7.5, 13, 13, 11],
    [2, -45, 9.5, 15, 14.5, 22],
    [32, -40, 8.0, 13.5, 12.5, 33],
  ] as [number, number, number, number, number, number][]) {
    const m = buildSandstoneMesa(track, mesaMat, rt, rb, mh, sd);
    m.position.set(mx, getWildlifeTerrainY(mx, mz) + mh * 0.42, mz);
    root.add(m);
  }

  // Sculptural flat-topped African Acacia trees (including browsing trees right next to the giraffes!)
  const barkMat = track(new THREE.MeshStandardMaterial({ color: '#5c412d', roughness: 0.92 }));
  const canopyMat = track(new THREE.MeshStandardMaterial({ color: '#476e2e', roughness: 0.84 }));
  const acaciaSpots: [number, number, number][] = [
    [6.6, -4.4, 1.15], // Hero giraffe browsing Acacia
    [13.4, -7.2, 1.05],
    [-14.5, -5.8, 1.18],
    [-8.2, -12.4, 1.12],
    [1.2, -14.8, 1.24],
    [19.5, -3.5, 0.95],
    [-21.0, -10.5, 1.25],
    [11.8, -16.5, 1.15],
    [-3.5, -20.5, 1.3],
    [24.0, -12.2, 1.1],
  ];
  acaciaSpots.forEach(([ax, az, sc], idx) => {
    const tree = buildAcaciaTree(track, barkMat, canopyMat, 3000 + idx * 31);
    tree.position.set(ax, getWildlifeTerrainY(ax, az) - 0.08, az);
    tree.scale.setScalar(sc);
    root.add(tree);
  });

  // Dense shoreline papyrus & reeds along water edge
  const reedMat = track(new THREE.MeshStandardMaterial({ color: '#4f7d32', roughness: 0.86 }));
  const reedGeo = track(new THREE.ConeGeometry(0.065, 1.45, 5));
  const randReed = seeded(4141);
  for (let i = 0; i < 64; i++) {
    const rx = -24 + randReed() * 48;
    const shoreZ = 3.2 + Math.sin(rx * 0.11 + 0.4) * 2.4 - (rx > 2 ? (rx - 2) * 0.16 : 0);
    const rz = shoreZ - 0.8 + randReed() * 2.8;
    const clump = new THREE.Group();
    for (let k = 0; k < 4; k++) {
      const blade = new THREE.Mesh(reedGeo, reedMat);
      blade.position.set((randReed() - 0.5) * 0.4, 0.65, (randReed() - 0.5) * 0.4);
      blade.rotation.set((randReed() - 0.5) * 0.25, 0, (randReed() - 0.5) * 0.25);
      clump.add(blade);
    }
    clump.position.set(rx, getWildlifeTerrainY(rx, rz), rz);
    root.add(clump);
  }

  // 1. FAMILY HERD OF 3 AFRICAN ELEPHANTS (Left-center shoreline)
  const elephantSkinMat = track(new THREE.MeshStandardMaterial({ color: '#786e65', roughness: 0.9 }));
  const tuskMat = track(new THREE.MeshStandardMaterial({ color: '#f2e8cf', roughness: 0.45 }));
  const elephants: ElephantRig[] = [];
  const eleConfigs: [number, number, number, number][] = [
    [-6.2, 2.2, 1.04, 0.25], // Matriarch right at water's edge dipping trunk to drink!
    [-10.4, -0.6, 0.92, 0.48], // Companion adult striding forward
    [-8.6, 1.2, 0.56, 0.36], // Calf walking beside matriarch
  ];
  for (const [ex, ez, sc, rotY] of eleConfigs) {
    const rig = buildElephantRig(track, elephantSkinMat, tuskMat, sc);
    rig.baseX = ex;
    rig.baseZ = ez;
    rig.root.position.set(ex, getWildlifeTerrainY(ex, ez), ez);
    rig.root.rotation.y = rotY;
    root.add(rig.root);
    elephants.push(rig);
  }

  // 2. 3 RETICULATED GIRAFFES BROWSING ACACIA CANOPIES (Center-right plain)
  const giraffeHideTex = createGiraffeHideTexture(track);
  const giraffeMat = track(new THREE.MeshStandardMaterial({ map: giraffeHideTex, roughness: 0.85 }));
  const giraffeDarkMat = track(new THREE.MeshStandardMaterial({ color: '#5c3318', roughness: 0.9 }));
  const giraffes: GiraffeRig[] = [];
  const giraffeConfigs: [number, number, number, number][] = [
    [5.2, -2.5, 1.06, -2.45], // Reaching toward hero Acacia at (6.6, -4.4)
    [8.8, -5.8, 0.98, -1.75],
    [11.8, -4.6, 0.88, -2.6],
  ];
  for (const [gx, gz, sc, rotY] of giraffeConfigs) {
    const rig = buildGiraffeRig(track, giraffeMat, giraffeDarkMat, sc);
    rig.baseX = gx;
    rig.baseZ = gz;
    rig.root.position.set(gx, getWildlifeTerrainY(gx, gz), gz);
    rig.root.rotation.y = rotY;
    root.add(rig.root);
    giraffes.push(rig);
  }

  // 3. 3 HIPPOPOTAMUSES WADING IN SHALLOWS (Center-right water margin)
  const hippoSkinMat = track(new THREE.MeshStandardMaterial({ color: '#695b60', roughness: 0.48 }));
  const hippoMouthMat = track(new THREE.MeshStandardMaterial({ color: '#c46c72', roughness: 0.6 }));
  const hippos: HippoRig[] = [];
  const hippoConfigs: [number, number, number, number][] = [
    [4.4, 5.4, 0.96, -0.55], // Hero wading hippo with animated jaw yawn
    [7.8, 6.2, 0.86, -0.92],
    [1.6, 6.8, 0.78, 0.35],
  ];
  for (const [hx, hz, sc, rotY] of hippoConfigs) {
    const rig = buildHippoRig(track, hippoSkinMat, hippoMouthMat, sc);
    rig.baseX = hx;
    rig.baseZ = hz;
    rig.root.position.set(hx, Math.max(-0.55, getWildlifeTerrainY(hx, hz)), hz);
    rig.root.rotation.y = rotY;
    root.add(rig.root);
    hippos.push(rig);
  }

  // 4. 2 NILE CROCODILES SWIMMING CLEARLY IN SUNLIT FOREGROUND SHALLOWS
  const crocMat = track(new THREE.MeshStandardMaterial({ color: '#4c5c34', roughness: 0.62 }));
  const scuteMat = track(new THREE.MeshStandardMaterial({ color: '#333d20', roughness: 0.78 }));
  const crocodiles: CrocodileRig[] = [];
  const crocConfigs: [number, number, number, number][] = [
    [11.8, 7.6, 1.25, -1.42], // Hero swimming crocodile clearly in front of the right hippo!
    [14.4, 4.6, 1.05, -0.78], // Second crocodile gliding off sandy bank
  ];
  for (const [cx, cz, sc, rotY] of crocConfigs) {
    const rig = buildCrocodileRig(track, crocMat, scuteMat, sc);
    rig.baseX = cx;
    rig.baseZ = cz;
    rig.root.position.set(cx, Math.max(-0.08, getWildlifeTerrainY(cx, cz)), cz);
    rig.root.rotation.y = rotY;
    root.add(rig.root);
    crocodiles.push(rig);
  }

  // 5. 6 GRAZING SAHELIAN ANTELOPE / GAZELLES (Center plain)
  const antMat = track(new THREE.MeshStandardMaterial({ color: '#b8824c', roughness: 0.86 }));
  const hornMat = track(new THREE.MeshStandardMaterial({ color: '#3e332a', roughness: 0.7 }));
  const antelopes: AntelopeRig[] = [];
  const antConfigs: [number, number, number, number][] = [
    [-1.4, -4.8, 0.95, 1.2],
    [0.6, -6.2, 0.9, 0.85],
    [2.2, -5.2, 0.84, 1.45],
    [-3.6, -6.8, 0.92, 0.6],
    [4.2, -9.2, 0.88, -0.8],
    [-0.2, -8.8, 0.86, 1.1],
  ];
  antConfigs.forEach(([ax, az, sc, rotY], idx) => {
    const rig = buildAntelopeRig(track, antMat, hornMat, sc);
    rig.baseX = ax;
    rig.baseZ = az;
    rig.phase = idx * 1.15;
    rig.root.position.set(ax, getWildlifeTerrainY(ax, az), az);
    rig.root.rotation.y = rotY;
    root.add(rig.root);
    antelopes.push(rig);
  });

  // 6. 24 FLAPPING WETLAND BIRDS SOARING WELL ABOVE TREES & WILDLIFE
  const featherMat = track(new THREE.MeshStandardMaterial({ color: '#faf6ee', roughness: 0.68 }));
  const beakMat = track(new THREE.MeshStandardMaterial({ color: '#d9842c', roughness: 0.55 }));
  const birds: BirdRig[] = [];
  const randBird = seeded(7722);
  for (let i = 0; i < 24; i++) {
    const b = buildBirdRig(track, featherMat, beakMat);
    b.centerX = -3 + (randBird() - 0.5) * 20;
    b.centerZ = 2.5 + (randBird() - 0.5) * 12;
    b.orbitRadius = 4.5 + randBird() * 9.5;
    b.orbitHeight = 4.8 + randBird() * 4.5;
    b.orbitSpeed = 0.34 + randBird() * 0.28;
    b.phase = randBird() * Math.PI * 2;
    root.add(b.root);
    birds.push(b);
  }

  return { root, waterUniforms, elephants, giraffes, hippos, crocodiles, antelopes, birds };
}

// ---------------------------------------------------------------------------
// STAGE 4: ANCIENT SAHARAN HUMAN COMMUNITIES (Sequence 04 — Fishers & Pastoralists)
// ---------------------------------------------------------------------------
export interface HumanCommunitiesStage {
  root: THREE.Group;
  waterUniforms: Record<string, THREE.IUniform>;
  canoeGroup: THREE.Group;
  fisherHero: HumanFigureRig;
  trapGatherer: HumanFigureRig;
  pastoralists: HumanFigureRig[];
  cattleHerd: CattleRig[];
  hearthSmoke: THREE.Mesh[];
}

function buildHumanCommunitiesStage(
  track: TrackResource,
  sandstoneTex: { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture },
): HumanCommunitiesStage {
  const root = new THREE.Group();

  // Terrain: Early Holocene lakeside shore on left -> elevated Mid-Holocene pastoral savannah terrace on right
  const geo = track(new THREE.PlaneGeometry(108, 92, 110, 96));
  geo.rotateX(-Math.PI * 0.5);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(pos.count * 3);
  const cSand = new THREE.Color('#d2aa72');
  const cGrass = new THREE.Color('#6a823c');
  const cGold = new THREE.Color('#b09a52');
  const cTmp = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const y = getHumanTerrainY(x, z);
    pos.setY(i, y);
    const n = fbm2(x * 0.1 + 5.1, z * 0.1 - 3.2, 3);
    if (y < 0.35) {
      cTmp.copy(cSand).lerp(cGrass, smoothstep(0.02, 0.38, y));
    } else {
      cTmp.copy(cGrass).lerp(cGold, clamp(smoothstep(0.8, 2.8, y) * 0.65 + n * 0.35, 0, 1));
    }
    colors[i * 3] = cTmp.r;
    colors[i * 3 + 1] = cTmp.g;
    colors[i * 3 + 2] = cTmp.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  root.add(new THREE.Mesh(geo, track(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92 }))));

  // Lakeside water
  const { material: waterMat, uniforms: waterUniforms } = createAfricanWaterMaterial(track);
  const waterGeo = track(new THREE.PlaneGeometry(58, 92, 36, 40));
  waterGeo.rotateX(-Math.PI * 0.5);
  const water = new THREE.Mesh(waterGeo, waterMat);
  water.position.set(-22, 0.0, 0);
  root.add(water);

  // Far sandstone mesas
  const mesaMat = track(
    new THREE.MeshStandardMaterial({ map: sandstoneTex.map, bumpMap: sandstoneTex.bumpMap, bumpScale: 0.35, color: '#dea974', roughness: 0.9 }),
  );
  for (const [mx, mz, rt, rb, mh, sd] of [
    [-16, -38, 8, 13, 12, 71],
    [18, -42, 10, 16, 15, 72],
    [36, -24, 7, 12, 11, 73],
  ] as [number, number, number, number, number, number][]) {
    const m = buildSandstoneMesa(track, mesaMat, rt, rb, mh, sd);
    m.position.set(mx, getHumanTerrainY(mx, mz) + mh * 0.42, mz);
    root.add(m);
  }

  // Acacia trees framing both camps (positioned cleanly outside camera lens sightlines)
  const barkMat = track(new THREE.MeshStandardMaterial({ color: '#5c412d', roughness: 0.92 }));
  const canopyMat = track(new THREE.MeshStandardMaterial({ color: '#4c7031', roughness: 0.84 }));
  for (const [ax, az, sc, sd] of [
    [1.8, -8.5, 1.05, 801],
    [14.2, -9.8, 1.15, 802],
    [22.5, 1.5, 1.08, 803],
    [21.6, 8.8, 0.98, 804],
    [25.5, -6.5, 1.2, 805],
  ] as [number, number, number, number][]) {
    const t = buildAcaciaTree(track, barkMat, canopyMat, sd);
    t.position.set(ax, getHumanTerrainY(ax, az) - 0.08, az);
    t.scale.setScalar(sc);
    root.add(t);
  }

  // --- ZONE A: EARLY HOLOCENE LAKESIDE HUNTER-FISHER-GATHERERS (Gobero-inspired) ---
  const thatchMat = track(new THREE.MeshStandardMaterial({ color: '#b89452', roughness: 0.95 }));
  const darkEntryMat = track(new THREE.MeshStandardMaterial({ color: '#2b1e14', roughness: 0.95 }));
  const potteryMat = track(new THREE.MeshStandardMaterial({ color: '#9c5234', roughness: 0.82 }));
  const woodMat = track(new THREE.MeshStandardMaterial({ color: '#5e3c22', roughness: 0.9 }));

  const buildReedDomeHut = (hx: number, hz: number, radius: number, rotY: number) => {
    const hut = new THREE.Group();
    const dome = new THREE.Mesh(
      track(new THREE.SphereGeometry(radius, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.54)),
      thatchMat,
    );
    dome.scale.set(1.0, 0.86, 1.0);
    hut.add(dome);
    const entry = new THREE.Mesh(track(new THREE.BoxGeometry(radius * 0.45, radius * 0.48, 0.25)), darkEntryMat);
    entry.position.set(0, radius * 0.24, radius * 0.88);
    hut.add(entry);
    // Ceramic storage jars beside hut
    const pot = new THREE.Mesh(track(new THREE.SphereGeometry(0.26, 10, 8)), potteryMat);
    pot.scale.set(1, 1.25, 1);
    pot.position.set(radius + 0.35, 0.28, 0.45);
    hut.add(pot);
    hut.position.set(hx, getHumanTerrainY(hx, hz) - 0.05, hz);
    hut.rotation.y = rotY;
    root.add(hut);
  };

  buildReedDomeHut(0.4, 2.2, 1.55, -1.2);
  buildReedDomeHut(2.2, -1.6, 1.75, -1.5);
  buildReedDomeHut(-0.6, -4.4, 1.45, -1.0);

  // Wooden dugout canoe floating on shallow lake with fisher casting bone-tipped harpoon
  const canoeGroup = new THREE.Group();
  const hull = new THREE.Mesh(track(new THREE.CylinderGeometry(0.42, 0.28, 3.8, 10)), woodMat);
  hull.rotation.z = Math.PI * 0.5;
  hull.scale.set(0.75, 1.0, 1.15);
  hull.position.y = 0.14;
  canoeGroup.add(hull);

  const skinMat = track(new THREE.MeshStandardMaterial({ color: '#4d3020', roughness: 0.78 }));
  const ochreClothMat = track(new THREE.MeshStandardMaterial({ color: '#a8532a', roughness: 0.88 }));
  const creamClothMat = track(new THREE.MeshStandardMaterial({ color: '#d8c298', roughness: 0.88 }));

  const fisherHero = buildHumanFigure(track, skinMat, ochreClothMat, { hasHarpoon: true, woodMat });
  fisherHero.root.position.set(-0.35, 0.22, 0);
  fisherHero.root.rotation.y = -Math.PI * 0.55;
  canoeGroup.add(fisherHero.root);

  canoeGroup.position.set(-6.2, 0.02, 2.8);
  canoeGroup.rotation.y = 0.24;
  root.add(canoeGroup);

  // Second lakeside fisher lifting a woven conical fish trap near shore
  const trapGatherer = buildHumanFigure(track, skinMat, creamClothMat, {});
  trapGatherer.baseX = -2.8;
  trapGatherer.baseZ = 4.4;
  trapGatherer.root.position.set(-2.8, getHumanTerrainY(-2.8, 4.4), 4.4);
  trapGatherer.root.rotation.y = -1.35;
  const fishTrap = new THREE.Mesh(track(new THREE.ConeGeometry(0.32, 0.72, 8, 1, true)), thatchMat);
  fishTrap.position.set(0, -0.58, 0.26);
  fishTrap.rotation.x = 0.45;
  trapGatherer.armL.add(fishTrap);
  root.add(trapGatherer.root);

  // --- ZONE B: MID-HOLOCENE PASTORALISTS & DOMESTICATED LONG-HORNED CATTLE ---
  // Pastoral mat-and-pole shelters on the elevated sunlit terrace (x = 12..21)
  for (const [sx, sz, rotY] of [[15.5, -5.2, -0.5], [19.2, -3.2, -0.9], [17.8, -7.8, -0.2]] as [number, number, number][]) {
    const shelter = new THREE.Group();
    const arch = new THREE.Mesh(
      track(new THREE.CylinderGeometry(1.5, 1.5, 2.6, 12, 1, true, 0, Math.PI)),
      thatchMat,
    );
    arch.rotation.z = Math.PI * 0.5;
    arch.scale.set(1.0, 0.9, 0.85);
    shelter.add(arch);
    shelter.position.set(sx, getHumanTerrainY(sx, sz) - 0.05, sz);
    shelter.rotation.y = rotY;
    root.add(shelter);
  }

  // Stone-ring hearth with soft rising Fresnel smoke plumes
  const stoneMat = track(new THREE.MeshStandardMaterial({ color: '#786858', roughness: 0.92 }));
  const hearthX = 14.0;
  const hearthZ = -1.8;
  const hearthY = getHumanTerrainY(hearthX, hearthZ);
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    const st = new THREE.Mesh(track(new THREE.DodecahedronGeometry(0.16, 0)), stoneMat);
    st.position.set(hearthX + Math.cos(a) * 0.55, hearthY + 0.08, hearthZ + Math.sin(a) * 0.55);
    root.add(st);
  }
  const ember = new THREE.Mesh(
    track(new THREE.SphereGeometry(0.24, 8, 6)),
    track(new THREE.MeshBasicMaterial({ color: '#e86824' })),
  );
  ember.scale.set(1.2, 0.35, 1.2);
  ember.position.set(hearthX, hearthY + 0.06, hearthZ);
  root.add(ember);

  const smokeMat = createSoftPlumeMaterial(track, '#e6ded2', 0.28);
  const puffGeo = track(new THREE.SphereGeometry(0.55, 12, 9));
  const hearthSmoke: THREE.Mesh[] = [];
  for (let i = 0; i < 7; i++) {
    const puff = new THREE.Mesh(puffGeo, smokeMat);
    puff.position.set(hearthX, hearthY + 0.6 + i * 0.72, hearthZ);
    puff.userData = { baseX: hearthX, baseY: hearthY + 0.5, baseZ: hearthZ, offset: i / 7 };
    root.add(puff);
    hearthSmoke.push(puff);
  }

  // Herd of 7 articulated domesticated long-horned African cattle walking across the savannah terrace
  const hornMat = track(new THREE.MeshStandardMaterial({ color: '#ece0c4', roughness: 0.5 }));
  const hideMats = [
    track(new THREE.MeshStandardMaterial({ map: createCattleHideTexture(track, 101, 'piebald-red'), roughness: 0.86 })),
    track(new THREE.MeshStandardMaterial({ map: createCattleHideTexture(track, 202, 'ochre-cream'), roughness: 0.86 })),
    track(new THREE.MeshStandardMaterial({ map: createCattleHideTexture(track, 303, 'umber-white'), roughness: 0.86 })),
  ];
  const cattleHerd: CattleRig[] = [];
  const cattleSpots: [number, number, number, number][] = [
    [10.2, 2.2, 1.02, -0.32],
    [12.4, 3.6, 0.96, -0.25],
    [14.2, 1.5, 1.06, -0.4],
    [16.0, 3.2, 0.94, -0.22],
    [11.4, 5.4, 0.88, -0.38],
    [14.8, 5.0, 1.0, -0.3],
    [17.6, 1.8, 0.92, -0.45],
  ];
  cattleSpots.forEach(([cx, cz, sc, rotY], idx) => {
    const rig = buildLongHornedCattleRig(track, hideMats[idx % hideMats.length], hornMat, sc);
    rig.baseX = cx;
    rig.baseZ = cz;
    rig.phase = idx * 0.95;
    rig.root.position.set(cx, getHumanTerrainY(cx, cz), cz);
    rig.root.rotation.y = rotY;
    root.add(rig.root);
    cattleHerd.push(rig);
  });

  // 3 Articulated Pastoralists guiding the cattle herd
  const pastoralists: HumanFigureRig[] = [];
  const pastConfigs: [number, number, number][] = [
    [9.2, 4.4, -0.2],
    [13.4, -0.6, -0.15],
    [17.2, 4.8, -0.45],
  ];
  pastConfigs.forEach(([px, pz, rotY], idx) => {
    const p = buildHumanFigure(track, skinMat, idx % 2 === 0 ? ochreClothMat : creamClothMat, {
      hasStaff: true,
      woodMat,
    });
    p.baseX = px;
    p.baseZ = pz;
    p.phase = idx * 1.4;
    p.root.position.set(px, getHumanTerrainY(px, pz), pz);
    p.root.rotation.y = rotY;
    root.add(p.root);
    pastoralists.push(p);
  });

  return {
    root,
    waterUniforms,
    canoeGroup,
    fisherHero,
    trapGatherer,
    pastoralists,
    cattleHerd,
    hearthSmoke,
  };
}

// ---------------------------------------------------------------------------
// STAGE 5: TASSILI / ACACUS SANDSTONE ROCK-ART SHELTER (Seq 05 — Signature Moment #3 & Seq 08 Beat 1)
// ---------------------------------------------------------------------------
export interface RockArtAlcoveStage {
  root: THREE.Group;
  archaeologist: HumanFigureRig;
  dustMotes: THREE.Points;
  sunShafts: THREE.Mesh[];
}

function buildRockArtAlcoveStage(
  track: TrackResource,
  sandstoneTex: { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture },
): RockArtAlcoveStage {
  const root = new THREE.Group();

  // Warm wind-swept sandy shelter floor extending out to desert vista
  const floorGeo = track(new THREE.PlaneGeometry(80, 64, 48, 40));
  floorGeo.rotateX(-Math.PI * 0.5);
  const fPos = floorGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < fPos.count; i++) {
    const x = fPos.getX(i);
    const z = fPos.getZ(i);
    const outsideDune = smoothstep(5.5, 22.0, z) * Math.sin(x * 0.16 + z * 0.12) * 1.4;
    const micro = (fbm2(x * 0.25, z * 0.25, 3) - 0.5) * 0.18;
    fPos.setY(i, outsideDune + micro * smoothstep(2.0, 8.0, Math.abs(z - 1.5)));
  }
  floorGeo.computeVertexNormals();
  const floorMat = track(new THREE.MeshStandardMaterial({ color: '#d7a46c', roughness: 0.94 }));
  root.add(new THREE.Mesh(floorGeo, floorMat));

  // HERO PAINTED & ENGRAVED SAHARAN SANDSTONE GALLERY WALL (16m wide × 6.2m tall, gently concave)
  const { map: muralMap, bumpMap: muralBump } = createRockArtMuralTextures(track);
  const wallGeo = track(new THREE.PlaneGeometry(16.0, 6.2, 64, 28));
  const wPos = wallGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < wPos.count; i++) {
    const x = wPos.getX(i);
    const y = wPos.getY(i);
    // Gentle natural sandstone rock-shelter curve + subtle organic geological undulation
    const curveZ = (x * x) * 0.022;
    const undul = (fbm2(x * 0.42 + 2.3, y * 0.55 - 1.1, 3) - 0.5) * 0.24;
    wPos.setZ(i, curveZ + undul);
  }
  wallGeo.computeVertexNormals();
  const muralMat = track(
    new THREE.MeshStandardMaterial({
      map: muralMap,
      bumpMap: muralBump,
      bumpScale: 0.16,
      roughness: 0.88,
      metalness: 0.01,
    }),
  );
  const wallMesh = new THREE.Mesh(wallGeo, muralMat);
  wallMesh.position.set(0, 3.05, -2.6);
  root.add(wallMesh);

  // Eroded sandstone overhang roof & flanking rock buttresses framing the shelter
  const rockMat = track(
    new THREE.MeshStandardMaterial({
      map: sandstoneTex.map,
      bumpMap: sandstoneTex.bumpMap,
      bumpScale: 0.42,
      color: '#d9a06b',
      roughness: 0.9,
    }),
  );

  // Sculpted natural overhang lip high above the gallery wall
  const roofGeo = track(new THREE.BoxGeometry(20, 2.8, 7.5, 16, 4, 8));
  const rPos = roofGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < rPos.count; i++) {
    const x = rPos.getX(i);
    const y = rPos.getY(i);
    const z = rPos.getZ(i);
    rPos.setY(i, y + (fbm2(x * 0.28, z * 0.28, 3) - 0.5) * 0.65);
  }
  roofGeo.computeVertexNormals();
  const roofMesh = new THREE.Mesh(roofGeo, rockMat);
  roofMesh.position.set(0, 6.7, -0.4);
  roofMesh.rotation.x = 0.09;
  root.add(roofMesh);

  // Flanking eroded sandstone rock buttresses
  const pillarL = buildSandstoneMesa(track, rockMat, 2.2, 3.1, 7.5, 911);
  pillarL.position.set(-9.2, 3.6, -1.2);
  root.add(pillarL);

  const pillarR = buildSandstoneMesa(track, rockMat, 2.4, 3.4, 7.8, 922);
  pillarR.position.set(9.4, 3.7, -1.0);
  root.add(pillarR);

  // Weathered foreground boulders & archaeological field case on the sandy floor
  for (const [bx, bz, br] of [[-6.2, 1.4, 0.72], [6.4, 0.9, 0.85], [4.6, -1.5, 0.55], [-4.8, -1.6, 0.48]] as [number, number, number][]) {
    const b = new THREE.Mesh(track(new THREE.DodecahedronGeometry(br, 1)), rockMat);
    b.scale.set(1.3, 0.68, 1.0);
    b.position.set(bx, br * 0.34, bz);
    root.add(b);
  }

  // Distant desert sandstone pillars visible outside the shelter
  for (const [mx, mz, rt, rb, mh, sd] of [
    [-18, 28, 4.5, 8.2, 11.5, 951],
    [16, 32, 6.0, 10.5, 13.0, 952],
  ] as [number, number, number, number, number, number][]) {
    const m = buildSandstoneMesa(track, rockMat, rt, rb, mh, sd);
    m.position.set(mx, mh * 0.44, mz);
    root.add(m);
  }

  // Scale card texture (authentic black-and-white archaeological metric scale bar)
  const scCanvas = document.createElement('canvas');
  scCanvas.width = 128;
  scCanvas.height = 32;
  const sCtx = scCanvas.getContext('2d')!;
  for (let i = 0; i < 8; i++) {
    sCtx.fillStyle = i % 2 === 0 ? '#111111' : '#f4f4f4';
    sCtx.fillRect(i * 16, 0, 16, 32);
  }
  const scTex = track(new THREE.CanvasTexture(scCanvas));
  scTex.colorSpace = THREE.SRGBColorSpace;
  const scaleCardMat = track(new THREE.MeshStandardMaterial({ map: scTex, roughness: 0.6 }));

  // Modern Field Archaeologist examining the weathered Pastoral cattle paintings
  const archSkin = track(new THREE.MeshStandardMaterial({ color: '#593826', roughness: 0.78 }));
  const archShirt = track(new THREE.MeshStandardMaterial({ color: '#cfc09e', roughness: 0.88 }));
  const archTrousers = track(new THREE.MeshStandardMaterial({ color: '#7a6b52', roughness: 0.9 }));
  const archHat = track(new THREE.MeshStandardMaterial({ color: '#bfa57c', roughness: 0.86 }));

  const archaeologist = buildHumanFigure(track, archSkin, archTrousers, {
    isArchaeologist: true,
    shirtMat: archShirt,
    hatMat: archHat,
    scaleCardMat,
  });
  archaeologist.baseX = 2.6;
  archaeologist.baseZ = -0.35;
  archaeologist.root.position.set(2.6, 0.02, -0.35);
  archaeologist.root.rotation.y = Math.PI - 0.25; // Facing the decorated rock-art wall!
  root.add(archaeologist.root);

  // Volumetric raking golden sunlight shafts entering the rock shelter
  const rayMat = createVolumetricRayMaterial(track, '#ffe4b0', 0.16);
  const sunShafts: THREE.Mesh[] = [];
  const rayGeo = track(new THREE.CylinderGeometry(0.65, 2.2, 10.5, 16, 1, true));
  for (const [rx, rz] of [[-3.5, 0.8], [0.5, 0.6], [4.2, 0.9]] as [number, number][]) {
    const ray = new THREE.Mesh(rayGeo, rayMat);
    ray.position.set(rx, 3.8, rz);
    ray.rotation.x = 0.42;
    ray.rotation.z = -0.22;
    root.add(ray);
    sunShafts.push(ray);
  }

  // Drifting golden sandstone dust motes with soft circular bokeh texture (zero square pixels!)
  const moteCanvas = document.createElement('canvas');
  moteCanvas.width = 32;
  moteCanvas.height = 32;
  const mCtx = moteCanvas.getContext('2d')!;
  const mGrad = mCtx.createRadialGradient(16, 16, 1, 16, 16, 15);
  mGrad.addColorStop(0.0, 'rgba(255, 244, 214, 1.0)');
  mGrad.addColorStop(0.45, 'rgba(255, 232, 184, 0.55)');
  mGrad.addColorStop(1.0, 'rgba(255, 224, 164, 0.0)');
  mCtx.fillStyle = mGrad;
  mCtx.fillRect(0, 0, 32, 32);
  const moteTex = track(new THREE.CanvasTexture(moteCanvas));

  const moteCount = 140;
  const motePos = new Float32Array(moteCount * 3);
  const randMote = seeded(9912);
  for (let i = 0; i < moteCount; i++) {
    motePos[i * 3] = (randMote() - 0.5) * 14.0;
    motePos[i * 3 + 1] = 0.5 + randMote() * 5.0;
    motePos[i * 3 + 2] = -2.0 + randMote() * 5.5;
  }
  const moteGeo = track(new THREE.BufferGeometry());
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
  const moteMat = track(
    new THREE.PointsMaterial({
      color: '#ffebd0',
      map: moteTex,
      size: 0.14,
      transparent: true,
      opacity: 0.65,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  const dustMotes = new THREE.Points(moteGeo, moteMat);
  root.add(dustMotes);

  return { root, archaeologist, dustMotes, sunShafts };
}

// ---------------------------------------------------------------------------
// Master Film Rig Assembly
// ---------------------------------------------------------------------------
export interface SaharaWasGreenFilmRig {
  root: THREE.Group;
  sky: { mesh: THREE.Mesh; uniforms: Record<string, THREE.IUniform> };
  keyLight: THREE.DirectionalLight;
  hemiLight: THREE.HemisphereLight;
  rimLight: THREE.DirectionalLight;
  basin: SaharaBasinStage;
  africaMap: NorthAfricaMapStage;
  wildlife: WildlifeEcosystemStage;
  humans: HumanCommunitiesStage;
  rockArt: RockArtAlcoveStage;
}

export function buildSaharaWasGreenFilmRig(
  scene: THREE.Scene,
  track: TrackResource,
): SaharaWasGreenFilmRig {
  const root = new THREE.Group();
  scene.add(root);

  const sky = createSaharaSkyDome(track);
  root.add(sky.mesh);

  // Warm African sunlight key (front-angled so terrain, wildlife & rock art are richly sculpted, never backlit silhouettes)
  const keyLight = new THREE.DirectionalLight('#fff0d2', 2.35);
  keyLight.position.set(22, 26, 28);
  root.add(keyLight);

  const hemiLight = new THREE.HemisphereLight('#b8dcff', '#c99762', 1.12);
  root.add(hemiLight);

  const rimLight = new THREE.DirectionalLight('#ffd79c', 0.58);
  rimLight.position.set(-24, 14, -18);
  root.add(rimLight);

  const sandstoneTex = createSandstoneTexture(track);

  const basin = buildSaharaBasinStage(track, sandstoneTex);
  root.add(basin.root);

  const africaMap = buildNorthAfricaMapStage(track);
  root.add(africaMap.root);

  const wildlife = buildWildlifeEcosystemStage(track, sandstoneTex);
  root.add(wildlife.root);

  const humans = buildHumanCommunitiesStage(track, sandstoneTex);
  root.add(humans.root);

  const rockArt = buildRockArtAlcoveStage(track, sandstoneTex);
  root.add(rockArt.root);

  return {
    root,
    sky,
    keyLight,
    hemiLight,
    rimLight,
    basin,
    africaMap,
    wildlife,
    humans,
    rockArt,
  };
}
