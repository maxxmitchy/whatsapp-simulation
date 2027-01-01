import * as THREE from 'three';

export type TrackResource = <T extends THREE.BufferGeometry | THREE.Material | THREE.Texture>(res: T) => T;

export interface AnimatedCitizen {
  group: THREE.Group;
  leftLeg: THREE.Object3D;
  rightLeg: THREE.Object3D;
  leftArm: THREE.Object3D;
  rightArm: THREE.Object3D;
  head: THREE.Object3D;
  torso: THREE.Object3D;
  role: 'walker' | 'builder' | 'artisan' | 'trader' | 'farmer' | 'archaeologist' | 'gathering';
  basePos: THREE.Vector3;
  walkRadius: number;
  walkSpeed: number;
  phase: number;
  facingAngle: number;
  eraMin: number; // 0 = present, 1 = medieval
  carriedProp?: THREE.Object3D;
}

export interface AnimatedCattle {
  group: THREE.Group;
  headGroup: THREE.Object3D;
  legs: THREE.Object3D[];
  basePos: THREE.Vector3;
  phase: number;
  facingAngle: number;
}

export interface AnimatedHut {
  group: THREE.Group;
  roof: THREE.Object3D;
  wall: THREE.Object3D;
  baseY: number;
  distFromCenter: number;
  generationTier: number; // 0 = earliest (11th c), 1 = mid (12-13th c), 2 = peak (14th c)
}

export interface SmokePuff {
  mesh: THREE.Mesh;
  origin: THREE.Vector3;
  phase: number;
  speed: number;
  driftX: number;
  driftZ: number;
}

export interface SailingDhow {
  group: THREE.Group;
  routeIndex: number;
  phase: number;
  speed: number;
}

export interface GreatZimbabweWorldBundle {
  root: THREE.Group;
  cityStage: THREE.Group;
  mapStage: THREE.Group;
  birdStage: THREE.Group;

  // Dynamic shader uniforms
  terrainUniforms: {
    uMedievalMix: { value: number };
    uWaveRadius: { value: number };
    uDryness: { value: number };
    uTime: { value: number };
    uSunDir: { value: THREE.Vector3 };
  };
  skyUniforms: {
    uSunDir: { value: THREE.Vector3 };
    uZenithColor: { value: THREE.Color };
    uHorizonColor: { value: THREE.Color };
    uSunColor: { value: THREE.Color };
    uTime: { value: number };
  };
  mapUniforms: {
    uTime: { value: number };
    uTradePulse: { value: number };
    uShiftMode: { value: number }; // 0 = Seq 05 Indian Ocean trade, 1 = Seq 07 Mutapa/Khami shift
    uSunDir: { value: THREE.Vector3 };
  };

  // Materials whose look transitions between present-day weathered stone & medieval freshly dressed granite
  graniteWallMat: THREE.MeshStandardMaterial;
  graniteChevronMat: THREE.MeshStandardMaterial;
  graniteRuinedCapMat: THREE.MeshStandardMaterial;

  // Groups controlled per sequence / era
  medievalLifeGroup: THREE.Group;
  marketStallsGroup: THREE.Group;
  earlySettlementGroup: THREE.Group;
  constructionCrewGroup: THREE.Group;
  goldsmithCourtyardGroup: THREE.Group;
  modernVisitorsGroup: THREE.Group;
  conicalTowerGroup: THREE.Group;
  greatEnclosureGroup: THREE.Group;
  hillComplexGroup: THREE.Group;
  valleyWallsGroup: THREE.Group;
  tradeBeaconMaterials: THREE.MeshStandardMaterial[];
  shiftBeaconMaterials: THREE.MeshStandardMaterial[];
  forgeGlowLight: THREE.PointLight;
  forgeEmbersMat: THREE.MeshStandardMaterial;

  // Animated actors & props
  huts: AnimatedHut[];
  citizens: AnimatedCitizen[];
  cattle: AnimatedCattle[];
  smokePuffs: SmokePuff[];
  dhows: SailingDhow[];
  flyingBirds: Array<{ group: THREE.Group; leftWing: THREE.Object3D; rightWing: THREE.Object3D; radius: number; height: number; speed: number; phase: number; center: THREE.Vector3 }>;
  zimbabweBirdGroup: THREE.Group;
  birdDustPoints: THREE.Points;
  liftingBlockMesh: THREE.Mesh;
}

// =============================================================================
// DETERMINISTIC RNG & TERRAIN HEIGHT FIELD (Southeastern Zimbabwe Highveld)
// =============================================================================
function makeRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s |= 0;
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Deterministic elevation field for Great Zimbabwe's valley, Great Enclosure plateau,
 * northern Hill Complex granite kopje, and distant surrounding Zimbabwean hills.
 */
export function greatZimbabweHeightAt(x: number, z: number): number {
  // Flat gently graded basin around Great Enclosure (0, 4) and Valley (-24..24, -14..26)
  const valleyDist = Math.hypot(x * 0.85, (z - 4) * 0.92);
  const valleyFlatMask = THREE.MathUtils.smoothstep(valleyDist, 18, 38);

  // Iconic northern Hill Complex granite kopje centered around (-4, -44)
  const hillDx = (x + 4) / 24;
  const hillDz = (z + 44) / 17;
  const hillD2 = hillDx * hillDx + hillDz * hillDz;
  const hillComplex = 13.8 * Math.exp(-hillD2 * 1.15);

  // Secondary granite ridge east-northeast (Mutero / granite whaleback dwalas)
  const ridge1 = 10.5 * Math.exp(-(((x - 42) / 28) ** 2 + ((z + 36) / 24) ** 2));
  const ridge2 = 9.2 * Math.exp(-(((x + 48) / 26) ** 2 + ((z + 18) / 28) ** 2));
  const distantSouth = 7.4 * Math.exp(-(((x - 24) / 36) ** 2 + ((z - 62) / 24) ** 2));
  const distantWest = 8.0 * Math.exp(-(((x + 56) / 28) ** 2 + ((z - 34) / 32) ** 2));

  // Distant panoramic Zimbabwe Highveld & Masvingo kopje mountain rim (eliminates any flat horizon edge)
  const distFromOrigin = Math.hypot(x, z);
  const rimMask = THREE.MathUtils.smoothstep(distFromOrigin, 68, 138);
  const horizonRim =
    rimMask *
    (11.0 +
      7.5 * Math.sin(Math.atan2(z, x) * 5.0 + 0.7) +
      4.5 * Math.cos(Math.atan2(z, x) * 9.0 - 0.4) +
      3.5 * Math.sin(x * 0.045) * Math.cos(z * 0.045));

  // Gentle organic highveld undulations outside the immediate monument floor
  const rolling =
    (Math.sin(x * 0.055) * Math.cos(z * 0.05) * 1.45 +
      Math.sin(x * 0.11 + 1.4) * Math.sin(z * 0.09 - 0.6) * 0.52) *
    valleyFlatMask;

  return Math.max(0, hillComplex + ridge1 + ridge2 + distantSouth + distantWest + horizonRim + rolling);
}

// =============================================================================
// PROCEDURAL HIGH-FIDELITY TEXTURES (Granite Masonry, Chevron, Soapstone, Thatch)
// =============================================================================
function createDryStoneGraniteTextures(
  track: TrackResource,
  withChevronBand: boolean,
): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } {
  const w = 1024;
  const h = 512;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = w;
  colorCanvas.height = h;
  const ctx = colorCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = w;
  bumpCanvas.height = h;
  const bctx = bumpCanvas.getContext('2d')!;

  const rand = makeRng(withChevronBand ? 90421 : 40817);

  // Dark dry-stone shadow joints (no white mortar — deep shadowed crevices!)
  ctx.fillStyle = '#24211c';
  ctx.fillRect(0, 0, w, h);
  bctx.fillStyle = '#181818';
  bctx.fillRect(0, 0, w, h);

  const courses = 22;
  const courseH = h / courses;

  for (let row = 0; row < courses; row++) {
    const y0 = row * courseH;
    const isChevronRow = withChevronBand && (row === 3 || row === 4);

    if (isChevronRow) {
      // Authentic Great Enclosure upper-wall double chevron masonry band
      const zigW = 32;
      const count = Math.ceil(w / zigW);
      for (let i = 0; i < count; i++) {
        const x0 = i * zigW;
        const slopeUp = i % 2 === 0;
        const shade = 148 + Math.round((rand() - 0.5) * 24);
        const warm = 138 + Math.round((rand() - 0.5) * 20);
        const cool = 122 + Math.round((rand() - 0.5) * 18);

        ctx.save();
        ctx.beginPath();
        if (slopeUp) {
          ctx.moveTo(x0 + 1, y0 + courseH - 2);
          ctx.lineTo(x0 + zigW - 1, y0 + 2);
          ctx.lineTo(x0 + zigW + 4, y0 + 8);
          ctx.lineTo(x0 + 6, y0 + courseH + 2);
        } else {
          ctx.moveTo(x0 + 1, y0 + 2);
          ctx.lineTo(x0 + zigW - 1, y0 + courseH - 2);
          ctx.lineTo(x0 + zigW - 6, y0 + courseH + 2);
          ctx.lineTo(x0 - 4, y0 + 8);
        }
        ctx.closePath();
        ctx.fillStyle = `rgb(${shade},${warm},${cool})`;
        ctx.fill();
        ctx.strokeStyle = '#1c1915';
        ctx.lineWidth = 2.2;
        ctx.stroke();
        ctx.restore();

        bctx.save();
        bctx.beginPath();
        if (slopeUp) {
          bctx.moveTo(x0 + 1, y0 + courseH - 2);
          bctx.lineTo(x0 + zigW - 1, y0 + 2);
          bctx.lineTo(x0 + zigW + 4, y0 + 8);
          bctx.lineTo(x0 + 6, y0 + courseH + 2);
        } else {
          bctx.moveTo(x0 + 1, y0 + 2);
          bctx.lineTo(x0 + zigW - 1, y0 + courseH - 2);
          bctx.lineTo(x0 + zigW - 6, y0 + courseH + 2);
          bctx.lineTo(x0 - 4, y0 + 8);
        }
        bctx.closePath();
        bctx.fillStyle = '#e5e5e5';
        bctx.fill();
        bctx.restore();
      }
      continue;
    }

    // Regular Class Q interlocking flat exfoliated granite courses (hand-split weathered Zimbabwe granite)
    let x = -Math.floor(rand() * 44);
    while (x < w) {
      const bw = 30 + Math.floor(rand() * 62);
      const bh = courseH - 2.2;
      const baseGrey = 104 + Math.floor(rand() * 42);
      const warmth = (rand() - 0.42) * 14;
      const r = clampByte(baseGrey + 7 + warmth);
      const g = clampByte(baseGrey + 3 + warmth * 0.72);
      const b = clampByte(baseGrey - 4 + warmth * 0.35);

      const bx = x + 1.3;
      const by = y0 + 1.1;
      const drawW = Math.max(8, bw - 2.5);

      // Hand-split granite face with weathered upper edge & deeper recessed underside
      const grad = ctx.createLinearGradient(bx, by, bx, by + bh);
      grad.addColorStop(0, `rgb(${clampByte(r + 12)},${clampByte(g + 11)},${clampByte(b + 9)})`);
      grad.addColorStop(0.48, `rgb(${r},${g},${b})`);
      grad.addColorStop(1, `rgb(${clampByte(r - 28)},${clampByte(g - 26)},${clampByte(b - 24)})`);
      ctx.fillStyle = grad;
      ctx.fillRect(bx, by, drawW, bh);

      // Subtle horizontal exfoliation cleavage line across dressed granite face
      if (rand() < 0.55) {
        ctx.strokeStyle = 'rgba(26,23,19,0.22)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        const cy = by + bh * (0.35 + rand() * 0.35);
        ctx.moveTo(bx + 2, cy);
        ctx.lineTo(bx + drawW - 2, cy + (rand() - 0.5) * 2.5);
        ctx.stroke();
      }

      // Coarse granite mineral speckle (quartz/feldspar/biotite)
      for (let sp = 0; sp < 14; sp++) {
        const sx = bx + rand() * drawW;
        const sy = by + rand() * bh;
        ctx.fillStyle = rand() > 0.48 ? 'rgba(224,218,204,0.16)' : 'rgba(28,25,22,0.26)';
        ctx.fillRect(sx, sy, 1.8 + rand() * 1.4, 1.2 + rand() * 1.2);
      }

      // Organic Zimbabwe golden-olive & pale sage lichen weathering (more frequent near upper courses)
      const lichenChance = row < 7 ? 0.19 : 0.08;
      if (rand() < lichenChance) {
        ctx.fillStyle = rand() > 0.45 ? 'rgba(154,142,68,0.28)' : 'rgba(116,128,88,0.24)';
        ctx.beginPath();
        ctx.ellipse(bx + drawW * (0.3 + rand() * 0.4), by + bh * 0.5, drawW * 0.22, bh * 0.3, rand() * Math.PI, 0, Math.PI * 2);
        ctx.fill();
      }

      // Vertical rainwater darkening streaks on occasional courses
      if (rand() < 0.09) {
        ctx.fillStyle = 'rgba(28,25,21,0.18)';
        ctx.fillRect(bx + drawW * rand() * 0.7, by, 4 + rand() * 8, bh);
      }

      // Bump height per dressed block
      const bVal = 160 + Math.floor(rand() * 82);
      bctx.fillStyle = `rgb(${bVal},${bVal},${bVal})`;
      bctx.fillRect(bx + 1, by + 1, Math.max(4, drawW - 2), Math.max(4, bh - 2));

      x += bw;
    }
  }

  const map = track(new THREE.CanvasTexture(colorCanvas));
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = 8;

  const bumpMap = track(new THREE.CanvasTexture(bumpCanvas));
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.anisotropy = 8;

  return { map, bumpMap };
}

/**
 * Natural exfoliated Zimbabwean granite kopje rock texture (zero brick courses!)
 * Features coarse quartz/biotite speckle, dark vertical rainwater streaks & bright lichen colonies.
 */
function createNaturalGraniteBoulderTextures(track: TrackResource): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } {
  const w = 512;
  const h = 512;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  const bc = document.createElement('canvas');
  bc.width = w;
  bc.height = h;
  const bctx = bc.getContext('2d')!;
  const rand = makeRng(61849);

  // Base weathered Matopos/Masvingo granite grey-taupe gradient
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, '#8d877c');
  grad.addColorStop(0.5, '#777268');
  grad.addColorStop(1, '#5d584f');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, w, h);

  // Large organic exfoliation color patches
  for (let i = 0; i < 65; i++) {
    const px = rand() * w;
    const py = rand() * h;
    const rx = 26 + rand() * 78;
    const ry = 18 + rand() * 54;
    const v = 86 + Math.floor(rand() * 58);
    ctx.fillStyle = `rgba(${v + 6},${v + 2},${v - 6},0.28)`;
    ctx.beginPath();
    ctx.ellipse(px, py, rx, ry, rand() * Math.PI, 0, Math.PI * 2);
    ctx.fill();

    const bv = 95 + Math.floor(rand() * 90);
    bctx.fillStyle = `rgba(${bv},${bv},${bv},0.34)`;
    bctx.beginPath();
    bctx.ellipse(px, py, rx, ry, rand() * Math.PI, 0, Math.PI * 2);
    bctx.fill();
  }

  // Dark vertical rainwater & cyanobacteria streaks iconic on Zimbabwean granite kopjes
  for (let s = 0; s < 38; s++) {
    const sx = rand() * w;
    const sw = 4 + rand() * 16;
    const sGrad = ctx.createLinearGradient(sx, 0, sx, h);
    sGrad.addColorStop(0, 'rgba(34,31,27,0.34)');
    sGrad.addColorStop(0.65, 'rgba(30,28,24,0.22)');
    sGrad.addColorStop(1, 'rgba(30,28,24,0.0)');
    ctx.fillStyle = sGrad;
    ctx.fillRect(sx, 0, sw, h);
  }

  // Subtle fine-grain golden-olive & sage lichen flecks on sun-baked granite faces (no giant ovals!)
  for (let l = 0; l < 65; l++) {
    const lx = rand() * w;
    const ly = rand() * h * 0.85;
    const lr = 3 + rand() * 8;
    ctx.fillStyle = rand() > 0.45 ? 'rgba(156,144,74,0.20)' : 'rgba(122,134,96,0.18)';
    ctx.beginPath();
    ctx.ellipse(lx, ly, lr, lr * (0.55 + rand() * 0.4), rand() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }

  // Fine mineral grain & fracture fissures
  for (let p = 0; p < 4200; p++) {
    const x = rand() * w;
    const y = rand() * h;
    ctx.fillStyle = rand() > 0.5 ? 'rgba(232,226,214,0.18)' : 'rgba(28,25,21,0.24)';
    ctx.fillRect(x, y, 1.8, 1.8);
    const bv = rand() > 0.5 ? 195 : 65;
    bctx.fillStyle = `rgba(${bv},${bv},${bv},0.3)`;
    bctx.fillRect(x, y, 1.8, 1.8);
  }
  for (let f = 0; f < 18; f++) {
    const x0 = rand() * w;
    const y0 = rand() * h;
    ctx.strokeStyle = 'rgba(24,21,18,0.45)';
    ctx.lineWidth = 1.4 + rand() * 1.6;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.quadraticCurveTo(x0 + (rand() - 0.5) * 90, y0 + (rand() - 0.5) * 60, x0 + (rand() - 0.5) * 140, y0 + (rand() - 0.5) * 90);
    ctx.stroke();

    bctx.strokeStyle = 'rgba(20,20,20,0.7)';
    bctx.lineWidth = 2;
    bctx.stroke();
  }

  const map = track(new THREE.CanvasTexture(c));
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(2, 2);
  map.anisotropy = 8;

  const bumpMap = track(new THREE.CanvasTexture(bc));
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(2, 2);
  bumpMap.anisotropy = 8;

  return { map, bumpMap };
}

/**
 * Mottled African Msasa / Brachystegia leaf-cluster texture so tree canopies have rich botanical texture.
 */
function createMsasaFoliageTextures(track: TrackResource): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } {
  const w = 512;
  const h = 512;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  const bc = document.createElement('canvas');
  bc.width = w;
  bc.height = h;
  const bctx = bc.getContext('2d')!;
  const rand = makeRng(88412);

  ctx.fillStyle = '#334822';
  ctx.fillRect(0, 0, w, h);
  bctx.fillStyle = '#484848';
  bctx.fillRect(0, 0, w, h);

  const leafPalette = ['#2d421e', '#3e5726', '#4d662d', '#5c7233', '#6e7b36', '#7b6b34', '#263919'];
  for (let i = 0; i < 4200; i++) {
    const x = rand() * w;
    const y = rand() * h;
    const rx = 4 + rand() * 9;
    const ry = 2 + rand() * 4.5;
    const ang = rand() * Math.PI;
    ctx.fillStyle = leafPalette[Math.floor(rand() * leafPalette.length)];
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, ang, 0, Math.PI * 2);
    ctx.fill();

    const bv = 110 + Math.floor(rand() * 130);
    bctx.fillStyle = `rgb(${bv},${bv},${bv})`;
    bctx.beginPath();
    bctx.ellipse(x, y, rx * 0.9, ry * 0.9, ang, 0, Math.PI * 2);
    bctx.fill();
  }

  const map = track(new THREE.CanvasTexture(c));
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(2, 2);

  const bumpMap = track(new THREE.CanvasTexture(bc));
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(2, 2);

  return { map, bumpMap };
}

/**
 * Sculpts an organically craggy exfoliated Zimbabwean granite kopje boulder geometry.
 */
function createSculptedGraniteBoulderGeo(track: TrackResource, seed: number): THREE.BufferGeometry {
  const geo = track(new THREE.IcosahedronGeometry(1, 3));
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const p1 = seed * 1.37;
  const p2 = seed * 2.91;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);
    // Natural flat-bottomed exfoliation dome with horizontal cleavage ledges & organic crags
    const ridge =
      0.13 * Math.sin(x * 3.1 + p1) * Math.cos(z * 2.8 + p2) +
      0.08 * Math.sin(y * 5.2 + x * 2.1 + p2) +
      0.05 * Math.cos((x + z) * 6.4 + p1);
    const scale = 1.0 + ridge;
    x *= scale;
    z *= scale;
    y = y < -0.25 ? y * 0.62 : y * (0.94 + ridge * 0.7);
    pos.setXYZ(i, x, y, z);
  }
  geo.computeVertexNormals();
  return geo;
}

function createThatchTexture(track: TrackResource): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } {
  const w = 512;
  const h = 512;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  const bc = document.createElement('canvas');
  bc.width = w;
  bc.height = h;
  const bctx = bc.getContext('2d')!;
  const rand = makeRng(33119);

  ctx.fillStyle = '#7e663f';
  ctx.fillRect(0, 0, w, h);
  bctx.fillStyle = '#787878';
  bctx.fillRect(0, 0, w, h);

  // Horizontal layered grass bundles + vertical straw strands
  for (let tier = 0; tier < 10; tier++) {
    const ty = (tier / 10) * h;
    ctx.fillStyle = 'rgba(42,30,16,0.28)';
    ctx.fillRect(0, ty, w, 4);
    bctx.fillStyle = '#2c2c2c';
    bctx.fillRect(0, ty, w, 4);
  }
  for (let i = 0; i < 1800; i++) {
    const x = rand() * w;
    const y = rand() * h;
    const len = 18 + rand() * 44;
    const tone = 112 + Math.floor(rand() * 68);
    ctx.strokeStyle = `rgb(${clampByte(tone + 26)},${clampByte(tone + 6)},${clampByte(tone - 34)})`;
    ctx.lineWidth = 1.2 + rand() * 1.4;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (rand() - 0.5) * 4, y + len);
    ctx.stroke();

    const bv = 130 + Math.floor(rand() * 110);
    bctx.strokeStyle = `rgb(${bv},${bv},${bv})`;
    bctx.lineWidth = 1.2;
    bctx.beginPath();
    bctx.moveTo(x, y);
    bctx.lineTo(x, y + len);
    bctx.stroke();
  }

  const map = track(new THREE.CanvasTexture(c));
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(3, 2);

  const bumpMap = track(new THREE.CanvasTexture(bc));
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(3, 2);

  return { map, bumpMap };
}

function createSoapstoneTextures(track: TrackResource): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } {
  const w = 512;
  const h = 512;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  const bc = document.createElement('canvas');
  bc.width = w;
  bc.height = h;
  const bctx = bc.getContext('2d')!;
  const rand = makeRng(77219);

  // Authentic Zimbabwe steatite (soapstone): warm olive-sage grey with subtle cream veining
  const baseGrad = ctx.createLinearGradient(0, 0, w, h);
  baseGrad.addColorStop(0, '#9e9c89');
  baseGrad.addColorStop(0.5, '#8c8c78');
  baseGrad.addColorStop(1, '#7d7e6c');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, w, h);

  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, w, h);

  // Subtle geological steatite banding & warm museum patina
  for (let i = 0; i < 48; i++) {
    const y = rand() * h;
    ctx.strokeStyle = rand() > 0.5 ? 'rgba(218,212,188,0.14)' : 'rgba(66,68,54,0.16)';
    ctx.lineWidth = 2 + rand() * 8;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(w * 0.33, y + (rand() - 0.5) * 32, w * 0.66, y + (rand() - 0.5) * 32, w, y + (rand() - 0.5) * 18);
    ctx.stroke();
  }

  // Fine hand-carved iron-chisel tool marks across the soapstone surface
  for (let i = 0; i < 650; i++) {
    const x = rand() * w;
    const y = rand() * h;
    const len = 8 + rand() * 18;
    const ang = -0.35 + (rand() - 0.5) * 0.4;
    ctx.strokeStyle = rand() > 0.5 ? 'rgba(225,220,198,0.11)' : 'rgba(52,54,44,0.12)';
    ctx.lineWidth = 1.0;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    ctx.stroke();

    const bv = rand() > 0.5 ? 168 : 102;
    bctx.strokeStyle = `rgb(${bv},${bv},${bv})`;
    bctx.lineWidth = 1.1;
    bctx.beginPath();
    bctx.moveTo(x, y);
    bctx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    bctx.stroke();
  }

  const map = track(new THREE.CanvasTexture(c));
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;

  const bumpMap = track(new THREE.CanvasTexture(bc));
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;

  return { map, bumpMap };
}

function createSoftCircleTexture(track: TrackResource, warmTint = false): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
  if (warmTint) {
    g.addColorStop(0, 'rgba(255,244,218,0.92)');
    g.addColorStop(0.42, 'rgba(248,224,180,0.42)');
    g.addColorStop(1, 'rgba(248,224,180,0.0)');
  } else {
    g.addColorStop(0, 'rgba(232,226,214,0.68)');
    g.addColorStop(0.5, 'rgba(218,212,202,0.28)');
    g.addColorStop(1, 'rgba(218,212,202,0.0)');
  }
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = track(new THREE.CanvasTexture(c));
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function clampByte(n: number): number {
  return Math.max(0, Math.min(255, Math.round(n)));
}

// =============================================================================
// CUSTOM SWEPT CURVED DRY-STONE WALL GEOMETRY (Inward Batter + Rounded Ends)
// =============================================================================
function buildCurvedDryStoneWallGeometry(
  track: TrackResource,
  points: THREE.Vector2[],
  baseThickness: number,
  topThickness: number,
  height: number,
  baseYFn: (x: number, z: number) => number,
  uRepeatScale = 0.14,
): THREE.BufferGeometry {
  const n = points.length;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const arcLen: number[] = [0];
  for (let i = 1; i < n; i++) {
    arcLen.push(arcLen[i - 1] + points[i].distanceTo(points[i - 1]));
  }

  const normals2D: THREE.Vector2[] = [];
  for (let i = 0; i < n; i++) {
    const prev = points[Math.max(0, i - 1)];
    const next = points[Math.min(n - 1, i + 1)];
    const tang = new THREE.Vector2().subVectors(next, prev).normalize();
    normals2D.push(new THREE.Vector2(-tang.y, tang.x));
  }

  // 4 profile vertices per ring: 0=outer-bottom, 1=outer-top, 2=inner-top, 3=inner-bottom
  const addStrip = (
    pA: (i: number) => THREE.Vector3,
    pB: (i: number) => THREE.Vector3,
    v0: number,
    v1: number,
    flip = false,
  ) => {
    const startIdx = positions.length / 3;
    for (let i = 0; i < n; i++) {
      const a = pA(i);
      const b = pB(i);
      const u = arcLen[i] * uRepeatScale;
      positions.push(a.x, a.y, a.z, b.x, b.y, b.z);
      uvs.push(u, v0, u, v1);
    }
    for (let i = 0; i < n - 1; i++) {
      const i0 = startIdx + i * 2;
      const i1 = i0 + 1;
      const i2 = i0 + 2;
      const i3 = i0 + 3;
      if (!flip) {
        indices.push(i0, i2, i1, i1, i2, i3);
      } else {
        indices.push(i0, i1, i2, i1, i3, i2);
      }
    }
  };

  const outerBot = (i: number) => {
    const p = points[i];
    const n2 = normals2D[i];
    const x = p.x + n2.x * (baseThickness * 0.5);
    const z = p.y + n2.y * (baseThickness * 0.5);
    return new THREE.Vector3(x, baseYFn(x, z) - 0.35, z);
  };
  const outerTop = (i: number) => {
    const p = points[i];
    const n2 = normals2D[i];
    const x = p.x + n2.x * (topThickness * 0.5);
    const z = p.y + n2.y * (topThickness * 0.5);
    return new THREE.Vector3(x, baseYFn(p.x, p.y) + height, z);
  };
  const innerTop = (i: number) => {
    const p = points[i];
    const n2 = normals2D[i];
    const x = p.x - n2.x * (topThickness * 0.5);
    const z = p.y - n2.y * (topThickness * 0.5);
    return new THREE.Vector3(x, baseYFn(p.x, p.y) + height, z);
  };
  const innerBot = (i: number) => {
    const p = points[i];
    const n2 = normals2D[i];
    const x = p.x - n2.x * (baseThickness * 0.5);
    const z = p.y - n2.y * (baseThickness * 0.5);
    return new THREE.Vector3(x, baseYFn(x, z) - 0.35, z);
  };

  const vRepeats = Math.max(0.65, height / 4.8);
  addStrip(outerBot, outerTop, 0, vRepeats, false);
  addStrip(outerTop, innerTop, 0, 0.32, false);
  addStrip(innerTop, innerBot, vRepeats, 0, false);

  // End caps for entrance gateways
  const addCap = (idx: number, flip: boolean) => {
    const ob = outerBot(idx);
    const ot = outerTop(idx);
    const it = innerTop(idx);
    const ib = innerBot(idx);
    const s = positions.length / 3;
    positions.push(ob.x, ob.y, ob.z, ot.x, ot.y, ot.z, it.x, it.y, it.z, ib.x, ib.y, ib.z);
    uvs.push(0, 0, 0, vRepeats, 0.4, vRepeats, 0.4, 0);
    if (!flip) {
      indices.push(s, s + 1, s + 2, s, s + 2, s + 3);
    } else {
      indices.push(s, s + 2, s + 1, s, s + 3, s + 2);
    }
  };
  addCap(0, true);
  addCap(n - 1, false);

  const geo = track(new THREE.BufferGeometry());
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

// =============================================================================
// COMPOSITE 5-PART SHONA DHAKA & THATCH ROUNDHOUSE
// =============================================================================
function createDhakaRoundhouse(
  track: TrackResource,
  dhakaMat: THREE.MeshStandardMaterial,
  dhakaTrimMat: THREE.MeshStandardMaterial,
  thatchMat: THREE.MeshStandardMaterial,
  woodMat: THREE.MeshStandardMaterial,
  darkDoorMat: THREE.MeshStandardMaterial,
  radius: number,
  wallHeight: number,
): { group: THREE.Group; wall: THREE.Object3D; roof: THREE.Object3D } {
  const group = new THREE.Group();

  // 1. Raised compacted dhaka clay plinth
  const plinthGeo = track(new THREE.CylinderGeometry(radius * 1.16, radius * 1.24, 0.28, 22));
  const plinth = new THREE.Mesh(plinthGeo, dhakaTrimMat);
  plinth.position.y = 0.14;
  plinth.receiveShadow = true;
  plinth.castShadow = true;
  group.add(plinth);

  // 2. Cylindrical hand-plastered ochre-terracotta dhaka wall
  const wallGroup = new THREE.Group();
  const wallGeo = track(new THREE.CylinderGeometry(radius * 0.96, radius, wallHeight, 22));
  const wall = new THREE.Mesh(wallGeo, dhakaMat);
  wall.position.y = 0.28 + wallHeight * 0.5;
  wall.castShadow = true;
  wall.receiveShadow = true;
  wallGroup.add(wall);

  // Recessed arched-lintel entrance doorway
  const doorGeo = track(new THREE.BoxGeometry(radius * 0.38, wallHeight * 0.68, 0.24));
  const door = new THREE.Mesh(doorGeo, darkDoorMat);
  door.position.set(0, 0.28 + wallHeight * 0.34, radius * 0.93);
  wallGroup.add(door);

  const lintelGeo = track(new THREE.BoxGeometry(radius * 0.5, 0.12, 0.32));
  const lintel = new THREE.Mesh(lintelGeo, woodMat);
  lintel.position.set(0, 0.28 + wallHeight * 0.71, radius * 0.94);
  wallGroup.add(lintel);

  // Veranda timber eaves posts around perimeter
  const postGeo = track(new THREE.CylinderGeometry(0.055, 0.065, wallHeight * 0.96, 7));
  for (let p = 0; p < 8; p++) {
    const a = (p / 8) * Math.PI * 2 + 0.35;
    if (Math.abs(Math.sin(a) - 1) < 0.15) continue;
    const post = new THREE.Mesh(postGeo, woodMat);
    post.position.set(Math.cos(a) * radius * 1.12, 0.28 + wallHeight * 0.48, Math.sin(a) * radius * 1.12);
    post.castShadow = true;
    wallGroup.add(post);
  }
  group.add(wallGroup);

  // 3. Conical woven grass thatch roof with slight authentic concave bell curve & finial
  const roofGroup = new THREE.Group();
  const roofProfile = [
    new THREE.Vector2(radius * 1.38, 0),
    new THREE.Vector2(radius * 1.05, wallHeight * 0.38),
    new THREE.Vector2(radius * 0.58, wallHeight * 0.85),
    new THREE.Vector2(radius * 0.14, wallHeight * 1.24),
    new THREE.Vector2(0.03, wallHeight * 1.34),
  ];
  const roofGeo = track(new THREE.LatheGeometry(roofProfile, 24));
  const roof = new THREE.Mesh(roofGeo, thatchMat);
  roof.position.y = 0.18 + wallHeight * 0.92;
  roof.castShadow = true;
  roof.receiveShadow = true;
  roofGroup.add(roof);

  // Bundled thatch crown finial
  const finialGeo = track(new THREE.CylinderGeometry(0.06, 0.14, 0.34, 10));
  const finial = new THREE.Mesh(finialGeo, woodMat);
  finial.position.y = 0.18 + wallHeight * 2.26;
  roofGroup.add(finial);

  group.add(roofGroup);
  return { group, wall: wallGroup, roof: roofGroup };
}

// =============================================================================
// COMPOSITE ARTICULATED AFRICAN CHARACTER (9-Part Grounded Group)
// =============================================================================
function createAfricanCitizen(
  track: TrackResource,
  skinMat: THREE.MeshStandardMaterial,
  clothMat: THREE.MeshStandardMaterial,
  accentClothMat: THREE.MeshStandardMaterial,
  hairMat: THREE.MeshStandardMaterial,
  propMesh?: THREE.Object3D,
  scale = 1.0,
): {
  group: THREE.Group;
  leftLeg: THREE.Object3D;
  rightLeg: THREE.Object3D;
  leftArm: THREE.Object3D;
  rightArm: THREE.Object3D;
  head: THREE.Object3D;
  torso: THREE.Object3D;
} {
  const group = new THREE.Group();

  // Legs pivoted at hip (y = 0.82)
  const legGeo = track(new THREE.CylinderGeometry(0.072, 0.056, 0.78, 9));
  const leftLeg = new THREE.Group();
  leftLeg.position.set(-0.1, 0.8, 0);
  const lLegMesh = new THREE.Mesh(legGeo, skinMat);
  lLegMesh.position.y = -0.39;
  lLegMesh.castShadow = true;
  leftLeg.add(lLegMesh);

  const rightLeg = new THREE.Group();
  rightLeg.position.set(0.1, 0.8, 0);
  const rLegMesh = new THREE.Mesh(legGeo, skinMat);
  rLegMesh.position.y = -0.39;
  rLegMesh.castShadow = true;
  rightLeg.add(rLegMesh);

  group.add(leftLeg, rightLeg);

  // Torso + woven wrap skirt / shoulder drape
  const torso = new THREE.Group();
  torso.position.y = 0.82;

  const waistWrapGeo = track(new THREE.CylinderGeometry(0.175, 0.215, 0.56, 12));
  const waistWrap = new THREE.Mesh(waistWrapGeo, clothMat);
  waistWrap.position.y = -0.14;
  waistWrap.castShadow = true;
  torso.add(waistWrap);

  const chestGeo = track(new THREE.CylinderGeometry(0.17, 0.145, 0.46, 12));
  const chest = new THREE.Mesh(chestGeo, skinMat);
  chest.position.y = 0.31;
  chest.castShadow = true;
  torso.add(chest);

  // Diagonal woven cloth shoulder sash / tunic wrap
  const sashGeo = track(new THREE.CylinderGeometry(0.184, 0.165, 0.36, 12));
  const sash = new THREE.Mesh(sashGeo, accentClothMat);
  sash.position.set(0, 0.28, 0);
  sash.rotation.z = 0.16;
  sash.castShadow = true;
  torso.add(sash);

  // Neck + sculpted head + natural hairstyle
  const head = new THREE.Group();
  head.position.set(0, 0.62, 0);
  const neckGeo = track(new THREE.CylinderGeometry(0.055, 0.064, 0.11, 8));
  const neck = new THREE.Mesh(neckGeo, skinMat);
  neck.position.y = -0.02;
  head.add(neck);

  const skullGeo = track(new THREE.SphereGeometry(0.128, 12, 10));
  const skull = new THREE.Mesh(skullGeo, skinMat);
  skull.scale.set(0.92, 1.06, 0.96);
  skull.position.y = 0.11;
  skull.castShadow = true;
  head.add(skull);

  const hairGeo = track(new THREE.SphereGeometry(0.132, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.62));
  const hair = new THREE.Mesh(hairGeo, hairMat);
  hair.position.set(0, 0.135, -0.015);
  hair.scale.set(0.96, 1.02, 1.02);
  head.add(hair);
  torso.add(head);

  // Arms pivoted at shoulders
  const armGeo = track(new THREE.CylinderGeometry(0.052, 0.044, 0.56, 8));
  const leftArm = new THREE.Group();
  leftArm.position.set(-0.22, 0.48, 0);
  const lArmMesh = new THREE.Mesh(armGeo, skinMat);
  lArmMesh.position.y = -0.26;
  lArmMesh.castShadow = true;
  leftArm.add(lArmMesh);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.22, 0.48, 0);
  const rArmMesh = new THREE.Mesh(armGeo, skinMat);
  rArmMesh.position.y = -0.26;
  rArmMesh.castShadow = true;
  rightArm.add(rArmMesh);

  if (propMesh) {
    rightArm.add(propMesh);
  }

  torso.add(leftArm, rightArm);
  group.add(torso);
  group.scale.setScalar(scale);

  return { group, leftLeg, rightLeg, leftArm, rightArm, head, torso };
}

// =============================================================================
// COMPOSITE AFRICAN SANGA CATTLE (6-Part Grounded Model)
// =============================================================================
function createSangaCattle(
  track: TrackResource,
  coatMat: THREE.MeshStandardMaterial,
  hornMat: THREE.MeshStandardMaterial,
): { group: THREE.Group; headGroup: THREE.Object3D; legs: THREE.Object3D[] } {
  const group = new THREE.Group();

  // Body barrel + characteristic Sanga shoulder hump
  const bodyGeo = track(new THREE.CapsuleGeometry(0.36, 0.92, 6, 12));
  const body = new THREE.Mesh(bodyGeo, coatMat);
  body.rotation.z = Math.PI / 2;
  body.position.set(0, 1.02, 0);
  body.castShadow = true;
  group.add(body);

  const humpGeo = track(new THREE.SphereGeometry(0.24, 10, 8));
  const hump = new THREE.Mesh(humpGeo, coatMat);
  hump.scale.set(1.1, 0.95, 0.8);
  hump.position.set(0.32, 1.32, 0);
  group.add(hump);

  // Articulated neck + head + wide lyre-shaped Sanga horns
  const headGroup = new THREE.Group();
  headGroup.position.set(0.62, 1.12, 0);

  const neckGeo = track(new THREE.CylinderGeometry(0.16, 0.23, 0.42, 10));
  const neck = new THREE.Mesh(neckGeo, coatMat);
  neck.rotation.z = -0.68;
  neck.position.set(0.14, 0.08, 0);
  headGroup.add(neck);

  const headGeo = track(new THREE.BoxGeometry(0.38, 0.22, 0.2));
  const head = new THREE.Mesh(headGeo, coatMat);
  head.position.set(0.36, 0.14, 0);
  head.rotation.z = -0.28;
  headGroup.add(head);

  const hornCurveL = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.32, 0.22, 0.07),
    new THREE.Vector3(0.38, 0.42, 0.34),
    new THREE.Vector3(0.46, 0.68, 0.44),
  ]);
  const hornCurveR = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.32, 0.22, -0.07),
    new THREE.Vector3(0.38, 0.42, -0.34),
    new THREE.Vector3(0.46, 0.68, -0.44),
  ]);
  headGroup.add(
    new THREE.Mesh(track(new THREE.TubeGeometry(hornCurveL, 8, 0.032, 6, false)), hornMat),
    new THREE.Mesh(track(new THREE.TubeGeometry(hornCurveR, 8, 0.032, 6, false)), hornMat),
  );
  group.add(headGroup);

  const legGeo = track(new THREE.CylinderGeometry(0.068, 0.052, 0.84, 8));
  const legOffsets: [number, number][] = [
    [0.42, 0.18],
    [0.42, -0.18],
    [-0.42, 0.18],
    [-0.42, -0.18],
  ];
  const legs: THREE.Object3D[] = [];
  for (const [lx, lz] of legOffsets) {
    const legPivot = new THREE.Group();
    legPivot.position.set(lx, 0.84, lz);
    const legMesh = new THREE.Mesh(legGeo, coatMat);
    legMesh.position.y = -0.42;
    legMesh.castShadow = true;
    legPivot.add(legMesh);
    group.add(legPivot);
    legs.push(legPivot);
  }

  return { group, headGroup, legs };
}

// =============================================================================
// COMPOSITE ZIMBABWEAN MSASA / HIGHVELD TREE (Multi-Part Silhouette)
// =============================================================================
function createHighveldTree(
  track: TrackResource,
  barkMat: THREE.MeshStandardMaterial,
  foliageMat: THREE.MeshStandardMaterial,
  seed: number,
  scale = 1.0,
): THREE.Group {
  const rand = makeRng(seed);
  const group = new THREE.Group();

  const trunkH = 2.5 + rand() * 1.15;
  const trunkCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3((rand() - 0.5) * 0.35, trunkH * 0.45, (rand() - 0.5) * 0.35),
    new THREE.Vector3((rand() - 0.5) * 0.45, trunkH, (rand() - 0.5) * 0.45),
  ]);
  const trunk = new THREE.Mesh(track(new THREE.TubeGeometry(trunkCurve, 7, 0.22, 8, false)), barkMat);
  trunk.castShadow = true;
  trunk.receiveShadow = true;
  group.add(trunk);

  // Flared root buttresses grounding the trunk naturally into Highveld earth
  const baseRoot = new THREE.Mesh(track(new THREE.CylinderGeometry(0.24, 0.46, 0.65, 8)), barkMat);
  baseRoot.position.y = 0.28;
  baseRoot.castShadow = true;
  group.add(baseRoot);

  // 9 sculptural overlapping Msasa / Brachystegia flat-topped umbrella foliage clusters
  const canopyOffsets: [number, number, number, number][] = [
    [0.0, trunkH + 0.68, 0.0, 1.85],
    [1.45, trunkH + 0.38, 0.85, 1.48],
    [-1.35, trunkH + 0.44, 0.92, 1.52],
    [0.25, trunkH + 0.34, -1.45, 1.58],
    [-1.25, trunkH + 0.28, -1.05, 1.38],
    [1.25, trunkH + 0.22, -0.95, 1.28],
    [-0.45, trunkH + 0.82, 0.55, 1.26],
    [0.75, trunkH + 0.78, -0.45, 1.22],
    [-1.85, trunkH + 0.14, 0.12, 1.05],
  ];
  for (let i = 0; i < canopyOffsets.length; i++) {
    const [cx, cy, cz, r] = canopyOffsets[i];
    if (i > 0 && i < 6) {
      const boughCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, trunkH * 0.62, 0),
        new THREE.Vector3(cx * 0.52, trunkH * 0.86, cz * 0.52),
        new THREE.Vector3(cx * 0.85, cy - 0.18, cz * 0.85),
      ]);
      const bough = new THREE.Mesh(track(new THREE.TubeGeometry(boughCurve, 5, 0.085, 6, false)), barkMat);
      bough.castShadow = true;
      group.add(bough);
    }
    const crownGeo = track(new THREE.IcosahedronGeometry(r, 2));
    const cPos = crownGeo.attributes.position as THREE.BufferAttribute;
    for (let v = 0; v < cPos.count; v++) {
      const vx = cPos.getX(v);
      const vy = cPos.getY(v);
      const vz = cPos.getZ(v);
      const wobble = 1.0 + 0.18 * Math.sin(vx * 2.4 + i) * Math.cos(vz * 2.3 - seed) + 0.1 * Math.sin(vy * 4.2 + seed);
      cPos.setXYZ(v, vx * wobble, vy * (0.38 + (vy > 0 ? 0.14 : 0.04)) * wobble, vz * wobble);
    }
    crownGeo.computeVertexNormals();
    const crown = new THREE.Mesh(crownGeo, foliageMat);
    crown.position.set(cx, cy, cz);
    crown.rotation.y = rand() * Math.PI * 2;
    crown.castShadow = true;
    crown.receiveShadow = true;
    group.add(crown);
  }

  group.scale.setScalar(scale);
  return group;
}

// =============================================================================
// HERO SCULPTURE — THE SOAPSTONE ZIMBABWE BIRD (Shiri yeZimbabwe Monolith)
// Museum-grade composite steatite sculpture with chevron collar & crocodile relief
// =============================================================================
function createZimbabweBirdMonolith(
  track: TrackResource,
  soapstoneMat: THREE.MeshPhysicalMaterial,
  darkCarvedSoapstoneMat: THREE.MeshPhysicalMaterial,
  scale = 1.0,
): THREE.Group {
  const group = new THREE.Group();

  // 1. Stepped carved granite/steatite base plinth
  const baseSlab = new THREE.Mesh(track(new THREE.CylinderGeometry(0.46, 0.54, 0.18, 16)), darkCarvedSoapstoneMat);
  baseSlab.position.y = 0.09;
  baseSlab.castShadow = true;
  baseSlab.receiveShadow = true;
  group.add(baseSlab);

  // 2. Slightly tapered carved steatite column (1.42m tall)
  const pillarProfile = [
    new THREE.Vector2(0.185, 0.18),
    new THREE.Vector2(0.172, 0.85),
    new THREE.Vector2(0.158, 1.44),
    new THREE.Vector2(0.182, 1.50),
    new THREE.Vector2(0.188, 1.62),
    new THREE.Vector2(0.165, 1.68),
  ];
  const pillar = new THREE.Mesh(track(new THREE.LatheGeometry(pillarProfile, 12)), soapstoneMat);
  pillar.scale.set(0.92, 1.0, 1.12);
  pillar.castShadow = true;
  pillar.receiveShadow = true;
  group.add(pillar);

  // 3. Flush incised double chevron relief band wrapping cleanly around the pillar capital
  const chevronBandGroup = new THREE.Group();
  chevronBandGroup.position.y = 1.56;
  const bandRingTop = new THREE.Mesh(track(new THREE.TorusGeometry(0.184, 0.012, 8, 24)), darkCarvedSoapstoneMat);
  bandRingTop.rotation.x = Math.PI / 2;
  bandRingTop.scale.set(0.92, 1.12, 1.0);
  bandRingTop.position.y = 0.044;
  const bandRingBot = bandRingTop.clone();
  bandRingBot.position.y = -0.044;
  chevronBandGroup.add(bandRingTop, bandRingBot);
  const barGeo = track(new THREE.BoxGeometry(0.056, 0.018, 0.02));
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2;
    const bar = new THREE.Mesh(barGeo, darkCarvedSoapstoneMat);
    bar.position.set(Math.cos(a) * 0.168, i % 2 === 0 ? 0.012 : -0.012, Math.sin(a) * 0.204);
    bar.rotation.y = -a + Math.PI / 2;
    bar.rotation.z = i % 2 === 0 ? 0.58 : -0.58;
    chevronBandGroup.add(bar);
  }
  group.add(chevronBandGroup);

  // 4. Incised medallions (classic circular bosses on side of monolith)
  const bossGeo = track(new THREE.CylinderGeometry(0.044, 0.048, 0.024, 14));
  for (const side of [-1, 1]) {
    const boss = new THREE.Mesh(bossGeo, soapstoneMat);
    boss.rotation.z = Math.PI / 2;
    boss.position.set(side * 0.168, 1.38, 0);
    group.add(boss);
  }

  // 5. Iconic ascending crocodile relief carved along the front face of the column
  const crocGroup = new THREE.Group();
  crocGroup.position.set(0, 0.92, 0.185);
  const crocBody = new THREE.Mesh(track(new THREE.CapsuleGeometry(0.036, 0.42, 4, 8)), darkCarvedSoapstoneMat);
  crocBody.scale.set(1.1, 1.0, 0.52);
  crocGroup.add(crocBody);
  const crocHead = new THREE.Mesh(track(new THREE.ConeGeometry(0.038, 0.14, 6)), darkCarvedSoapstoneMat);
  crocHead.position.y = 0.28;
  crocHead.scale.set(1.0, 1.0, 0.55);
  crocGroup.add(crocHead);
  const crocTail = new THREE.Mesh(track(new THREE.ConeGeometry(0.03, 0.22, 6)), darkCarvedSoapstoneMat);
  crocTail.rotation.x = Math.PI;
  crocTail.position.y = -0.32;
  crocTail.scale.set(0.95, 1.0, 0.5);
  crocGroup.add(crocTail);
  const crocLegGeo = track(new THREE.BoxGeometry(0.11, 0.028, 0.024));
  for (const ly of [0.12, -0.11]) {
    const cl = new THREE.Mesh(crocLegGeo, darkCarvedSoapstoneMat);
    cl.position.y = ly;
    crocGroup.add(cl);
  }
  group.add(crocGroup);

  // 6. THE PERCHED ZIMBABWE BIRD (Sculpted upright Bateleur/Fish-Eagle silhouette)
  const bird = new THREE.Group();
  bird.position.set(0, 1.66, 0);

  // Carved ring & sturdy vertical carved legs gripping the pedestal ring
  const ring = new THREE.Mesh(track(new THREE.TorusGeometry(0.135, 0.034, 8, 18)), soapstoneMat);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.02;
  bird.add(ring);

  const legGeo = track(new THREE.CylinderGeometry(0.036, 0.044, 0.19, 8));
  for (const lx of [-0.062, 0.062]) {
    const leg = new THREE.Mesh(legGeo, soapstoneMat);
    leg.position.set(lx, 0.12, 0.02);
    leg.castShadow = true;
    bird.add(leg);
    // Banded incised talon toes gripping front of ring
    for (let t = -1; t <= 1; t++) {
      const toe = new THREE.Mesh(track(new THREE.BoxGeometry(0.018, 0.022, 0.065)), darkCarvedSoapstoneMat);
      toe.position.set(lx + t * 0.022, 0.032, 0.095);
      bird.add(toe);
    }
  }

  // Broad upright carved torso / breast
  const torsoProfile = [
    new THREE.Vector2(0.095, 0.14),
    new THREE.Vector2(0.148, 0.30),
    new THREE.Vector2(0.162, 0.46),
    new THREE.Vector2(0.142, 0.60),
    new THREE.Vector2(0.092, 0.68),
  ];
  const torso = new THREE.Mesh(track(new THREE.LatheGeometry(torsoProfile, 14)), soapstoneMat);
  torso.scale.set(0.84, 1.0, 1.12);
  torso.position.set(0, 0.02, -0.02);
  torso.castShadow = true;
  bird.add(torso);

  // Folded carved wings flanking torso with raised chevron/ribbed feather bars
  const wingShape = new THREE.Shape();
  wingShape.moveTo(0, 0);
  wingShape.quadraticCurveTo(0.09, 0.12, 0.08, 0.34);
  wingShape.quadraticCurveTo(0.04, 0.48, -0.03, 0.46);
  wingShape.quadraticCurveTo(-0.08, 0.30, -0.05, 0.06);
  wingShape.closePath();
  const wingGeo = track(
    new THREE.ExtrudeGeometry(wingShape, {
      depth: 0.045,
      bevelEnabled: true,
      bevelThickness: 0.016,
      bevelSize: 0.014,
      bevelSegments: 2,
    }),
  );

  for (const side of [-1, 1]) {
    const wing = new THREE.Mesh(wingGeo, soapstoneMat);
    wing.position.set(side * 0.106, 0.15, -0.03);
    wing.rotation.y = side > 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
    wing.rotation.z = side * 0.11;
    wing.scale.set(0.95, 1.02, 0.85);
    wing.castShadow = true;
    bird.add(wing);

    // Incised primary wing feather ribs carved flush along wing surface
    for (let f = 0; f < 4; f++) {
      const rib = new THREE.Mesh(track(new THREE.BoxGeometry(0.014, 0.23 - f * 0.028, 0.018)), darkCarvedSoapstoneMat);
      rib.position.set(side * 0.136, 0.29 + f * 0.018, -0.068 + f * 0.038);
      rib.rotation.x = 0.16;
      bird.add(rib);
    }
  }

  // Carved fan-like tail dropping down behind legs
  const tailGeo = track(new THREE.BoxGeometry(0.15, 0.24, 0.055));
  const tail = new THREE.Mesh(tailGeo, soapstoneMat);
  tail.position.set(0, 0.16, -0.145);
  tail.rotation.x = 0.22;
  tail.castShadow = true;
  bird.add(tail);

  // Carved neck collar rings
  const neckCollar = new THREE.Mesh(track(new THREE.TorusGeometry(0.082, 0.02, 8, 16)), darkCarvedSoapstoneMat);
  neckCollar.rotation.x = Math.PI / 2;
  neckCollar.position.set(0, 0.67, 0.01);
  bird.add(neckCollar);

  // Sculpted eagle head (authentic flat-sided steatite carving with noble rounded crown)
  const headGeo = track(new THREE.SphereGeometry(0.114, 16, 12));
  const head = new THREE.Mesh(headGeo, soapstoneMat);
  head.scale.set(0.80, 0.98, 1.24);
  head.position.set(0, 0.775, 0.035);
  head.castShadow = true;
  bird.add(head);

  // Sculpted Bateleur / Fish-Eagle curved two-part carved steatite beak
  const upperBeak = new THREE.Mesh(track(new THREE.ConeGeometry(0.052, 0.165, 8)), soapstoneMat);
  upperBeak.rotation.x = Math.PI * 0.56;
  upperBeak.scale.set(0.74, 1.0, 0.96);
  upperBeak.position.set(0, 0.76, 0.19);
  bird.add(upperBeak);

  const beakTip = new THREE.Mesh(track(new THREE.ConeGeometry(0.026, 0.078, 7)), darkCarvedSoapstoneMat);
  beakTip.rotation.x = Math.PI * 0.92;
  beakTip.position.set(0, 0.722, 0.245);
  bird.add(beakTip);

  // Carved ring eyes
  const eyeGeo = track(new THREE.TorusGeometry(0.022, 0.008, 6, 12));
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(eyeGeo, darkCarvedSoapstoneMat);
    eye.rotation.y = Math.PI / 2;
    eye.position.set(side * 0.088, 0.795, 0.085);
    bird.add(eye);
  }

  group.add(bird);
  group.scale.setScalar(scale);
  return group;
}

// =============================================================================
// STAGE 3 — 3D SOUTHEASTERN AFRICA & INDIAN OCEAN TRADE RELIEF MAP
// =============================================================================
function buildSouthernAfricaTradeMap(
  track: TrackResource,
): {
  mapStage: THREE.Group;
  mapUniforms: GreatZimbabweWorldBundle['mapUniforms'];
  dhows: SailingDhow[];
  tradeBeaconMaterials: THREE.MeshStandardMaterial[];
  shiftBeaconMaterials: THREE.MeshStandardMaterial[];
} {
  const mapStage = new THREE.Group();
  const mapUniforms: GreatZimbabweWorldBundle['mapUniforms'] = {
    uTime: { value: 0 },
    uTradePulse: { value: 0 },
    uShiftMode: { value: 0 },
    uSunDir: { value: new THREE.Vector3(0.52, 0.72, 0.45).normalize() },
  };

  // Sculpted 3D Relief Plane (wide 86x68 so edge-to-edge widescreen framing never shows a black margin)
  // Coastline runs smoothly from SW (-5, +18) through Sofala (+2.8, +2.5), Kilwa (+7.2, -9.5), Mombasa (+8.8, -16.5)
  const mapGeo = track(new THREE.PlaneGeometry(86, 68, 192, 152));
  mapGeo.rotateX(-Math.PI / 2);

  const posAttr = mapGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const z = posAttr.getZ(i);

    // Smooth continuous Southeastern African coastline curve xCoast(z)
    const coastX =
      2.6 +
      Math.sin(z * 0.14 - 0.5) * 2.2 -
      z * 0.34 +
      Math.cos(z * 0.26) * 0.85;

    // Madagascar island across Mozambique Channel (x ~ 13..18, z ~ -4..11)
    const madDx = (x - 15.6 + z * 0.14) / 2.6;
    const madDz = (z - 3.2) / 7.2;
    const madDist = Math.hypot(madDx, madDz);
    // NOTE: THREE.MathUtils.smoothstep takes (value, min, max) with min < max!
    const isMad = 1.0 - THREE.MathUtils.smoothstep(madDist, 0.76, 1.14);

    const landMask = 1.0 - THREE.MathUtils.smoothstep(x, coastX - 1.2, coastX + 0.9);

    // Zimbabwean Central Plateau & Eastern Highlands elevation
    const plateau =
      2.35 * Math.exp(-(((x + 4.8) / 8.5) ** 2 + ((z - 2.2) / 7.0) ** 2)) +
      1.65 * Math.exp(-(((x + 1.4) / 3.2) ** 2 + ((z - 1.5) / 5.5) ** 2)) + // Eastern Highlands
      1.85 * Math.exp(-(((x + 7.0) / 10.0) ** 2 + ((z + 9.0) / 7.0) ** 2)); // East African Rift Highlands

    // Subtle Zambezi & Limpopo river valleys carved into plateau
    const zambeziDist = Math.abs(z + 2.8 - Math.sin(x * 0.22) * 1.1);
    const limpopoDist = Math.abs(z - 7.8 + Math.cos(x * 0.2) * 0.9);
    const riverCarve =
      (Math.exp(-(zambeziDist * zambeziDist) * 1.2) * 0.38 +
        Math.exp(-(limpopoDist * limpopoDist) * 1.2) * 0.32) *
      landMask;

    const micro = Math.sin(x * 0.55) * Math.cos(z * 0.5) * 0.12 + Math.sin(x * 1.1 + z * 0.8) * 0.05;
    const y = Math.max(0, (0.55 + plateau - riverCarve + micro) * landMask) + isMad * (0.95 + micro * 1.4);
    posAttr.setY(i, y);
  }
  mapGeo.computeVertexNormals();

  const mapMat = track(
    new THREE.ShaderMaterial({
      uniforms: mapUniforms,
      vertexShader: /* glsl */ `
        varying vec3 vWorldPos;
        varying vec3 vNormal;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          vNormal = normalize(mat3(modelMatrix) * normal);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform float uTradePulse;
        uniform float uShiftMode;
        uniform vec3 uSunDir;
        varying vec3 vWorldPos;
        varying vec3 vNormal;

        vec3 lin(vec3 c) { return pow(max(c, vec3(0.0)), vec3(2.2)); }

        float hash(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
        }
        float noise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          vec2 u = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
            mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
            u.y
          );
        }

        void main() {
          float h = vWorldPos.y;
          vec2 xz = vWorldPos.xz;
          float n = noise(xz * 0.35) * 0.65 + noise(xz * 1.1) * 0.35;

          // Deep Indian Ocean & turquoise coastal shoals
          vec3 deepOcean = lin(vec3(0.04, 0.16, 0.28));
          vec3 shallowOcean = lin(vec3(0.09, 0.34, 0.44));
          vec3 foamEdge = lin(vec3(0.45, 0.64, 0.68));

          // African continent relief: coastal green -> warm Highveld savannah -> highland granite ochre
          vec3 coastalLow = lin(vec3(0.24, 0.36, 0.20));
          vec3 plateauSav = lin(vec3(0.44, 0.41, 0.24));
          vec3 highlandRock = lin(vec3(0.56, 0.44, 0.30));

          float oceanMask = smoothstep(0.18, 0.04, h);
          float shoalBand = smoothstep(0.45, 0.06, h) * (1.0 - smoothstep(0.05, 0.0, h));

          vec3 landCol = mix(coastalLow, plateauSav, smoothstep(0.35, 1.65, h + n * 0.35));
          landCol = mix(landCol, highlandRock, smoothstep(1.85, 3.2, h + n * 0.3));

          // Subtle Zambezi & Limpopo river shimmer
          float zamb = exp(-pow(xz.y + 2.8 - sin(xz.x * 0.22) * 1.1, 2.0) * 3.2) * step(xz.x, 3.8);
          float limp = exp(-pow(xz.y - 7.8 + cos(xz.x * 0.2) * 0.9, 2.0) * 3.2) * step(xz.x, 1.5);
          float riverMask = clamp(zamb + limp, 0.0, 1.0) * (1.0 - oceanMask);
          landCol = mix(landCol, lin(vec3(0.14, 0.38, 0.50)), riverMask * 0.72);

          // Shimmering ocean wave detail
          float wave = sin(xz.x * 1.8 + uTime * 1.4) * cos(xz.y * 1.5 - uTime * 1.1) * 0.5 + 0.5;
          vec3 oceanCol = mix(deepOcean, shallowOcean, smoothstep(22.0, 3.5, xz.x) * 0.72 + wave * 0.14);
          oceanCol = mix(oceanCol, foamEdge, shoalBand * 0.35);

          vec3 baseCol = mix(landCol, oceanCol, oceanMask);

          // Directional sunlight + soft hemisphere ambient
          vec3 N = normalize(vNormal);
          float diff = max(dot(N, normalize(uSunDir)), 0.0);
          float rim = pow(1.0 - max(dot(N, vec3(0.0, 1.0, 0.0)), 0.0), 2.0);
          vec3 lit = baseCol * (0.34 + 0.88 * diff) + lin(vec3(0.24, 0.32, 0.42)) * rim * 0.18;

          // Subtle gold specular glint on Indian Ocean water
          if (oceanMask > 0.5) {
            vec3 H = normalize(normalize(uSunDir) + vec3(0.0, 0.85, 0.5));
            float spec = pow(max(dot(N, H), 0.0), 38.0) * (0.28 + 0.24 * wave);
            lit += lin(vec3(0.95, 0.82, 0.56)) * spec;
          }

          // Subtle warm cartographic grid lines on ocean
          float gx = smoothstep(0.972, 1.0, abs(sin(xz.x * 0.785)));
          float gz = smoothstep(0.972, 1.0, abs(sin(xz.y * 0.785)));
          lit += lin(vec3(0.55, 0.78, 0.90)) * max(gx, gz) * oceanMask * 0.08;

          // Subtle radial vignette towards far map edges
          float edgeFade = smoothstep(42.0, 29.0, abs(xz.x)) * smoothstep(33.0, 22.0, abs(xz.y));
          lit *= mix(0.52, 1.0, edgeFade);

          gl_FragColor = vec4(lit, 1.0);
        }
      `,
    }),
  );

  const mapMesh = new THREE.Mesh(mapGeo, mapMat);
  mapMesh.receiveShadow = true;
  mapStage.add(mapMesh);

  // Geographic Key Coordinates on Relief Map:
  // Great Zimbabwe (Southeastern Zimbabwe plateau): (-3.8, 3.2, 3.2)
  // Sofala (Mozambique Swahili Coast port): (2.8, 0.65, 2.5)
  // Kilwa Kisiwani (Tanzania Swahili Coast hub): (7.2, 0.65, -9.2)
  // Mombasa / Indian Ocean Corridor: (9.2, 0.65, -16.0)
  // Mutapa (Northern Zimbabwe successor state): (-4.5, 2.6, -2.2)
  // Khami / Torwa (Southwestern Zimbabwe successor state): (-8.6, 2.7, 5.2)

  const tradeBeaconMaterials: THREE.MeshStandardMaterial[] = [];
  const shiftBeaconMaterials: THREE.MeshStandardMaterial[] = [];

  const addCityBeacon = (
    x: number,
    y: number,
    z: number,
    colorHex: number,
    emissiveHex: number,
    radius: number,
    targetList: THREE.MeshStandardMaterial[],
  ) => {
    const mat = track(
      new THREE.MeshStandardMaterial({
        color: colorHex,
        emissive: emissiveHex,
        emissiveIntensity: 0.9,
        roughness: 0.28,
        metalness: 0.6,
      }),
    );
    targetList.push(mat);

    const pin = new THREE.Mesh(track(new THREE.CylinderGeometry(radius * 0.25, radius * 0.55, 0.85, 12)), mat);
    pin.position.set(x, y + 0.42, z);
    mapStage.add(pin);

    const ring = new THREE.Mesh(track(new THREE.TorusGeometry(radius * 1.15, 0.08, 8, 24)), mat);
    ring.rotation.x = Math.PI / 2;
    ring.position.set(x, y + 0.12, z);
    mapStage.add(ring);
  };

  const addMapLabelSprite = (
    text: string,
    subtext: string,
    x: number,
    y: number,
    z: number,
    accentHex: string,
  ) => {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 128;
    const ctx = c.getContext('2d')!;
    ctx.clearRect(0, 0, 512, 128);
    ctx.fillStyle = 'rgba(10, 18, 28, 0.76)';
    ctx.beginPath();
    ctx.roundRect(12, 18, 488, 92, 14);
    ctx.fill();
    ctx.strokeStyle = accentHex;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = '#f8f2e4';
    ctx.font = '700 32px Inter, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(text, 256, 62);
    ctx.fillStyle = accentHex;
    ctx.font = '600 20px Inter, system-ui, sans-serif';
    ctx.fillText(subtext, 256, 94);

    const tex = track(new THREE.CanvasTexture(c));
    tex.colorSpace = THREE.SRGBColorSpace;
    const spriteMat = track(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false }));
    const sprite = new THREE.Sprite(spriteMat);
    sprite.position.set(x, y + 1.9, z);
    sprite.scale.set(5.4, 1.35, 1);
    mapStage.add(sprite);
  };

  // Primary Trade Nodes (Seq 05) — elevated cleanly above plateau relief
  addCityBeacon(-3.8, 3.45, 3.2, 0xffd268, 0xf2a629, 0.72, tradeBeaconMaterials); // Great Zimbabwe
  addCityBeacon(2.8, 0.65, 2.5, 0xffdf88, 0xe89a34, 0.52, tradeBeaconMaterials); // Sofala
  addCityBeacon(7.2, 0.65, -9.2, 0xffdf88, 0xe89a34, 0.56, tradeBeaconMaterials); // Kilwa Kisiwani
  addCityBeacon(9.2, 0.65, -15.8, 0x8be2f0, 0x3bb8d6, 0.48, tradeBeaconMaterials); // Northern Swahili / Indian Ocean Gateway

  addMapLabelSprite('GREAT ZIMBABWE', 'INTERIOR GOLD & IVORY HUB', -3.8, 3.65, 3.2, '#f2c15a');
  addMapLabelSprite('SOFALA', 'SWAHILI COAST PORT', 3.4, 1.0, 2.5, '#f2c15a');
  addMapLabelSprite('KILWA KISIWANI', 'INDIAN OCEAN TRADE LINK', 7.8, 1.0, -9.2, '#78d8e8');

  // Successor Regional Centres (Seq 07 Transformation)
  addCityBeacon(-4.6, 2.95, -2.4, 0x9de69c, 0x4db86a, 0.58, shiftBeaconMaterials); // Mutapa (North)
  addCityBeacon(-8.6, 2.95, 5.1, 0xf5b971, 0xd88332, 0.58, shiftBeaconMaterials); // Khami / Torwa (Southwest)
  addMapLabelSprite('MUTAPA', 'NORTHERN PLATEAU CENTRE', -4.6, 3.15, -2.4, '#8de092');
  addMapLabelSprite('KHAMI / TORWA', 'SOUTHWESTERN CENTRE', -9.4, 3.15, 5.1, '#f2b872');

  // Glowing 3D Arcs: Overland Gold & Ivory Corridors + Maritime Indian Ocean Trade Routes
  const tradeArcMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffd97d,
      emissive: 0xe69c2c,
      emissiveIntensity: 0.78,
      roughness: 0.25,
      metalness: 0.55,
      transparent: true,
      opacity: 0.92,
    }),
  );
  tradeBeaconMaterials.push(tradeArcMat);

  const oceanArcMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x94e8f5,
      emissive: 0x3caac4,
      emissiveIntensity: 0.65,
      roughness: 0.3,
      metalness: 0.4,
      transparent: true,
      opacity: 0.84,
    }),
  );
  tradeBeaconMaterials.push(oceanArcMat);

  const shiftArcMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xc8e89e,
      emissive: 0x67b85a,
      emissiveIntensity: 0.75,
      roughness: 0.3,
      metalness: 0.3,
      transparent: true,
      opacity: 0.0,
    }),
  );
  shiftBeaconMaterials.push(shiftArcMat);

  const overlandRoutes: THREE.Vector3[][] = [
    // Great Zimbabwe -> Sofala (high luminous arch clearing plateau terrain)
    [new THREE.Vector3(-3.8, 3.65, 3.2), new THREE.Vector3(-0.4, 3.55, 2.8), new THREE.Vector3(2.8, 0.85, 2.5)],
    // Great Zimbabwe -> Zambezi corridor -> Swahili coast
    [new THREE.Vector3(-3.8, 3.65, 3.2), new THREE.Vector3(-1.4, 3.6, -1.6), new THREE.Vector3(4.6, 0.85, -3.2)],
  ];
  for (const pts of overlandRoutes) {
    const curve = new THREE.CatmullRomCurve3(pts);
    const tube = new THREE.Mesh(track(new THREE.TubeGeometry(curve, 32, 0.13, 8, false)), tradeArcMat);
    mapStage.add(tube);
  }

  const maritimeRoutes: THREE.Vector3[][] = [
    // Sofala -> Kilwa Kisiwani -> Mombasa -> Indian Ocean (Arabia / India)
    [
      new THREE.Vector3(2.8, 0.45, 2.5),
      new THREE.Vector3(6.8, 0.55, -2.5),
      new THREE.Vector3(7.2, 0.55, -9.2),
      new THREE.Vector3(9.2, 0.55, -15.8),
      new THREE.Vector3(21.5, 0.65, -18.0),
    ],
    // Kilwa -> Open Indian Ocean East (South & East Asian commercial networks)
    [
      new THREE.Vector3(7.2, 0.55, -9.2),
      new THREE.Vector3(15.2, 0.65, -11.5),
      new THREE.Vector3(24.0, 0.65, -13.5),
    ],
    // Sofala -> Madagascar / Southern Channel link
    [
      new THREE.Vector3(2.8, 0.45, 2.5),
      new THREE.Vector3(9.0, 0.55, 1.8),
      new THREE.Vector3(13.8, 0.6, 0.2),
      new THREE.Vector3(23.0, 0.65, -4.5),
    ],
  ];
  for (const pts of maritimeRoutes) {
    const curve = new THREE.CatmullRomCurve3(pts);
    const tube = new THREE.Mesh(track(new THREE.TubeGeometry(curve, 44, 0.095, 8, false)), oceanArcMat);
    mapStage.add(tube);
  }

  // Regional political & trade shift routes for Sequence 07 (Great Zimbabwe -> Mutapa & Khami)
  const shiftRoutes: THREE.Vector3[][] = [
    [new THREE.Vector3(-3.8, 3.65, 3.2), new THREE.Vector3(-4.2, 4.05, 0.4), new THREE.Vector3(-4.6, 3.15, -2.4)],
    [new THREE.Vector3(-3.8, 3.65, 3.2), new THREE.Vector3(-6.2, 4.05, 4.3), new THREE.Vector3(-8.6, 3.15, 5.1)],
  ];
  for (const pts of shiftRoutes) {
    const curve = new THREE.CatmullRomCurve3(pts);
    const tube = new THREE.Mesh(track(new THREE.TubeGeometry(curve, 24, 0.14, 8, false)), shiftArcMat);
    mapStage.add(tube);
  }

  // 4 Sculpted 3D Indian Ocean Lateen-Rigged Dhows gliding along coastal sea lanes
  const hullMat = track(new THREE.MeshStandardMaterial({ color: 0x6b4423, roughness: 0.72, metalness: 0.06 }));
  const sailMat = track(
    new THREE.MeshStandardMaterial({ color: 0xf4ead4, roughness: 0.84, metalness: 0.02, side: THREE.DoubleSide }),
  );
  const dhows: SailingDhow[] = [];
  for (let d = 0; d < 4; d++) {
    const dg = new THREE.Group();
    const hull = new THREE.Mesh(track(new THREE.ConeGeometry(0.32, 1.45, 6)), hullMat);
    hull.rotation.x = Math.PI / 2;
    hull.scale.set(0.85, 1.0, 0.52);
    hull.position.y = 0.16;
    dg.add(hull);

    const mast = new THREE.Mesh(track(new THREE.CylinderGeometry(0.03, 0.04, 1.25, 6)), hullMat);
    mast.position.set(0, 0.72, 0.05);
    mast.rotation.x = 0.12;
    dg.add(mast);

    // Classic triangular Arab/Swahili lateen sail
    const sailShape = new THREE.Shape();
    sailShape.moveTo(0, 0.28);
    sailShape.lineTo(0.88, 0.42);
    sailShape.lineTo(-0.36, 1.38);
    sailShape.closePath();
    const sail = new THREE.Mesh(track(new THREE.ShapeGeometry(sailShape)), sailMat);
    sail.rotation.y = Math.PI * 0.42;
    sail.position.set(0.04, 0.06, 0);
    dg.add(sail);

    dg.scale.setScalar(1.25);
    mapStage.add(dg);
    dhows.push({
      group: dg,
      routeIndex: d % 2,
      phase: d * 0.27,
      speed: 0.065 + (d % 2) * 0.015,
    });
  }

  return { mapStage, mapUniforms, dhows, tradeBeaconMaterials, shiftBeaconMaterials };
}

// =============================================================================
// STAGE 4 — SACRED EASTERN ENCLOSURE SHRINE FOR THE ZIMBABWE BIRD
// =============================================================================
function buildZimbabweBirdStage(
  track: TrackResource,
  graniteWallMat: THREE.MeshStandardMaterial,
  soapstoneMat: THREE.MeshPhysicalMaterial,
  darkSoapstoneMat: THREE.MeshPhysicalMaterial,
  goldMat: THREE.MeshPhysicalMaterial,
  boulderMat: THREE.MeshStandardMaterial,
  dustTex: THREE.CanvasTexture,
): { birdStage: THREE.Group; zimbabweBirdGroup: THREE.Group; birdDustPoints: THREE.Points } {
  const birdStage = new THREE.Group();

  // Warm compacted granite-sand sanctuary floor
  const floorMat = track(new THREE.MeshStandardMaterial({ color: 0x8b7658, roughness: 0.92, metalness: 0.02 }));
  const floor = new THREE.Mesh(track(new THREE.CircleGeometry(14, 36)), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  birdStage.add(floor);

  // Curved dry-stone Eastern Enclosure backdrop wall weaving between granite boulders
  const arcPts: THREE.Vector2[] = [];
  for (let i = 0; i <= 24; i++) {
    const a = -Math.PI * 0.88 + (i / 24) * Math.PI * 0.96;
    arcPts.push(new THREE.Vector2(Math.cos(a) * 6.2, Math.sin(a) * 5.6 - 0.8));
  }
  const backWallGeo = buildCurvedDryStoneWallGeometry(track, arcPts, 1.35, 0.82, 4.4, () => 0, 0.24);
  const backWall = new THREE.Mesh(backWallGeo, graniteWallMat);
  backWall.castShadow = true;
  backWall.receiveShadow = true;
  birdStage.add(backWall);

  // Deep shadowed charcoal-granite shrine backdrop tors (so the warm carved soapstone Zimbabwe Bird pops in chiaroscuro!)
  const shrineTorMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x3f3c37,
      roughness: 0.94,
      metalness: 0.04,
      bumpMap: boulderMat.bumpMap,
      bumpScale: 0.22,
    }),
  );
  const torSpecs: Array<[number, number, number, number, number, number]> = [
    [-8.6, 2.2, -8.2, 3.0, 3.3, 2.6],
    [8.8, 2.3, -7.8, 3.2, 3.5, 2.8],
    [0.6, 2.5, -10.8, 4.6, 3.8, 3.2],
    [-9.4, 1.5, -1.2, 2.4, 2.2, 2.2],
    [9.4, 1.6, -1.0, 2.4, 2.2, 2.2],
  ];
  torSpecs.forEach(([tx, ty, tz, sx, sy, sz], idx) => {
    const tor = new THREE.Mesh(createSculptedGraniteBoulderGeo(track, 700 + idx * 13), shrineTorMat);
    tor.position.set(tx, ty, tz);
    tor.scale.set(sx, sy, sz);
    tor.castShadow = true;
    tor.receiveShadow = true;
    birdStage.add(tor);
  });

  // Stepped dry-stone pedestal beneath the hero Zimbabwe Bird
  const pedStep1 = new THREE.Mesh(track(new THREE.CylinderGeometry(1.45, 1.62, 0.34, 20)), graniteWallMat);
  pedStep1.position.y = 0.17;
  pedStep1.receiveShadow = true;
  pedStep1.castShadow = true;
  birdStage.add(pedStep1);

  const pedStep2 = new THREE.Mesh(track(new THREE.CylinderGeometry(0.92, 1.04, 0.32, 18)), graniteWallMat);
  pedStep2.position.y = 0.50;
  pedStep2.receiveShadow = true;
  pedStep2.castShadow = true;
  birdStage.add(pedStep2);

  // HERO ZIMBABWE BIRD MONOLITH
  const zimbabweBirdGroup = createZimbabweBirdMonolith(track, soapstoneMat, darkSoapstoneMat, 1.15);
  zimbabweBirdGroup.position.set(0, 0.66, 0);
  birdStage.add(zimbabweBirdGroup);

  // Secondary smaller companion soapstone monolith recessed behind-right (echoing the 8 birds of the site)
  const companionBird = createZimbabweBirdMonolith(track, soapstoneMat, darkSoapstoneMat, 0.78);
  companionBird.position.set(2.55, 0.0, -2.3);
  companionBird.rotation.y = -0.45;
  birdStage.add(companionBird);

  // Carved soapstone shallow bowl & hammered gold foil beads on a side granite slab (historically excavated material culture)
  const artefactSlab = new THREE.Mesh(track(new THREE.CylinderGeometry(0.62, 0.68, 0.24, 12)), boulderMat);
  artefactSlab.position.set(-1.95, 0.12, 0.95);
  artefactSlab.receiveShadow = true;
  birdStage.add(artefactSlab);

  const soapBowlProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.24, 0.01),
    new THREE.Vector2(0.34, 0.11),
    new THREE.Vector2(0.30, 0.12),
    new THREE.Vector2(0.21, 0.04),
    new THREE.Vector2(0.0, 0.03),
  ];
  const soapBowl = new THREE.Mesh(track(new THREE.LatheGeometry(soapBowlProfile, 20)), soapstoneMat);
  soapBowl.position.set(-2.05, 0.24, 0.95);
  soapBowl.castShadow = true;
  birdStage.add(soapBowl);

  // Delicate hammered gold foil beads & spiral ornament
  const goldBeadGeo = track(new THREE.TorusGeometry(0.075, 0.016, 8, 18));
  const goldOrnament = new THREE.Mesh(goldBeadGeo, goldMat);
  goldOrnament.rotation.x = Math.PI / 2;
  goldOrnament.position.set(-1.66, 0.26, 1.05);
  birdStage.add(goldOrnament);

  // Soft sunlit circular bokeh dust motes drifting across the sacred enclosure
  const rand = makeRng(61822);
  const dustCount = 120;
  const dustPositions = new Float32Array(dustCount * 3);
  for (let i = 0; i < dustCount; i++) {
    dustPositions[i * 3] = (rand() - 0.5) * 9.5;
    dustPositions[i * 3 + 1] = 0.5 + rand() * 4.5;
    dustPositions[i * 3 + 2] = (rand() - 0.5) * 8.0;
  }
  const dustGeo = track(new THREE.BufferGeometry());
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPositions, 3));
  const dustMat = track(
    new THREE.PointsMaterial({
      size: 0.14,
      map: dustTex,
      transparent: true,
      opacity: 0.58,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      color: 0xffe4aa,
    }),
  );
  const birdDustPoints = new THREE.Points(dustGeo, dustMat);
  birdStage.add(birdDustPoints);

  return { birdStage, zimbabweBirdGroup, birdDustPoints };
}

// =============================================================================
// MASTER BUILDER: GREAT ZIMBABWE 3D WORLD
// =============================================================================
export function buildGreatZimbabweWorld(track: TrackResource): GreatZimbabweWorldBundle {
  const root = new THREE.Group();
  const cityStage = new THREE.Group();
  root.add(cityStage);

  const rand = makeRng(135077);

  // Shared high-craft textures & PBR materials
  const regularStone = createDryStoneGraniteTextures(track, false);
  const chevronStone = createDryStoneGraniteTextures(track, true);
  const naturalBoulderTex = createNaturalGraniteBoulderTextures(track);
  const msasaFoliageTex = createMsasaFoliageTextures(track);
  const thatchTex = createThatchTexture(track);
  const soapstoneTex = createSoapstoneTextures(track);
  const smokeTex = createSoftCircleTexture(track, false);
  const dustTex = createSoftCircleTexture(track, true);

  const graniteWallMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xd0c9bc,
      map: regularStone.map,
      bumpMap: regularStone.bumpMap,
      bumpScale: 0.22,
      roughness: 0.89,
      metalness: 0.04,
    }),
  );

  const graniteChevronMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xd6cfc2,
      map: chevronStone.map,
      bumpMap: chevronStone.bumpMap,
      bumpScale: 0.24,
      roughness: 0.87,
      metalness: 0.05,
    }),
  );

  const graniteRuinedCapMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xb2ab9c,
      map: regularStone.map,
      bumpMap: regularStone.bumpMap,
      bumpScale: 0.18,
      roughness: 0.92,
      metalness: 0.03,
    }),
  );

  const boulderMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xb5afa3,
      map: naturalBoulderTex.map,
      bumpMap: naturalBoulderTex.bumpMap,
      bumpScale: 0.28,
      roughness: 0.92,
      metalness: 0.04,
    }),
  );

  const dhakaMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xc48c62,
      roughness: 0.9,
      metalness: 0.02,
    }),
  );
  const dhakaTrimMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xa4714c,
      roughness: 0.92,
      metalness: 0.02,
    }),
  );
  const thatchMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xcab07b,
      map: thatchTex.map,
      bumpMap: thatchTex.bumpMap,
      bumpScale: 0.14,
      roughness: 0.94,
      metalness: 0.01,
    }),
  );
  const woodMat = track(new THREE.MeshStandardMaterial({ color: 0x5d4129, roughness: 0.88, metalness: 0.02 }));
  const darkDoorMat = track(new THREE.MeshStandardMaterial({ color: 0x1d140e, roughness: 0.98, metalness: 0.0 }));

  const soapstoneMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xb2b09b,
      map: soapstoneTex.map,
      bumpMap: soapstoneTex.bumpMap,
      bumpScale: 0.06,
      roughness: 0.44,
      metalness: 0.05,
      clearcoat: 0.14,
      clearcoatRoughness: 0.45,
    }),
  );
  const darkSoapstoneMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0x7c7b69,
      map: soapstoneTex.map,
      bumpMap: soapstoneTex.bumpMap,
      bumpScale: 0.08,
      roughness: 0.56,
      metalness: 0.05,
      clearcoat: 0.08,
      clearcoatRoughness: 0.5,
    }),
  );

  const goldMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xf4c243,
      roughness: 0.17,
      metalness: 0.96,
      clearcoat: 0.35,
      clearcoatRoughness: 0.18,
    }),
  );

  // ---------------------------------------------------------------------------
  // 1. VOLUMETRIC GOLDEN-HOUR SKY DOME + SHADOW-RECEIVING HIGHVELD TERRAIN
  // ---------------------------------------------------------------------------
  const skyUniforms: GreatZimbabweWorldBundle['skyUniforms'] = {
    uSunDir: { value: new THREE.Vector3(0.76, 0.34, 0.55).normalize() },
    uZenithColor: { value: new THREE.Color(0x2f649c) },
    uHorizonColor: { value: new THREE.Color(0xe5c496) },
    uSunColor: { value: new THREE.Color(0xffe5ae) },
    uTime: { value: 0 },
  };
  const skyDomeMat = track(
    new THREE.ShaderMaterial({
      uniforms: skyUniforms,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      vertexShader: /* glsl */ `
        varying vec3 vWorldDir;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldDir = normalize(position);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uSunDir;
        uniform vec3 uZenithColor;
        uniform vec3 uHorizonColor;
        uniform vec3 uSunColor;
        uniform float uTime;
        varying vec3 vWorldDir;

        float hash2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123); }
        float noise2(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          vec2 u = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(hash2(i), hash2(i + vec2(1.0, 0.0)), u.x),
            mix(hash2(i + vec2(0.0, 1.0)), hash2(i + vec2(1.0, 1.0)), u.x),
            u.y
          );
        }
        float fbm(vec2 p) {
          float v = 0.0;
          float a = 0.5;
          for (int i = 0; i < 4; i++) {
            v += a * noise2(p);
            p = p * 2.03 + vec2(13.1, 7.7);
            a *= 0.5;
          }
          return v;
        }

        void main() {
          vec3 dir = normalize(vWorldDir);
          float elev = clamp(dir.y, 0.0, 1.0);
          // Smooth atmospheric gradient from warm African horizon haze to crisp cerulean zenith
          vec3 col = mix(uHorizonColor, uZenithColor, pow(elev, 0.55));
          // Soft horizon warm band
          float band = exp(-elev * 7.5);
          col = mix(col, uHorizonColor * 1.12, band * 0.65);

          // Sun corona & golden atmospheric scatter
          vec3 sDir = normalize(uSunDir);
          float sunDot = max(dot(dir, sDir), 0.0);
          col += uSunColor * (pow(sunDot, 10.0) * 0.32 + pow(sunDot, 160.0) * 1.15);

          // Wispy sunlit Highveld cirrus/cumulus cloud strata
          if (dir.y > 0.04) {
            vec2 cloudUv = dir.xz / (dir.y + 0.24) * 1.55 + vec2(uTime * 0.006, -uTime * 0.003);
            float c = fbm(cloudUv);
            float cloudMask = smoothstep(0.50, 0.78, c) * smoothstep(0.04, 0.22, dir.y) * (1.0 - smoothstep(0.65, 0.95, dir.y) * 0.45);
            vec3 cloudCol = mix(vec3(0.96, 0.92, 0.86), uSunColor * 1.1, pow(sunDot, 3.0) * 0.7);
            col = mix(col, cloudCol, cloudMask * 0.44);
          }

          gl_FragColor = vec4(col, 1.0);
        }
      `,
    }),
  );
  const skyDome = new THREE.Mesh(track(new THREE.SphereGeometry(280, 32, 20)), skyDomeMat);
  cityStage.add(skyDome);

  const terrainUniforms: GreatZimbabweWorldBundle['terrainUniforms'] = {
    uMedievalMix: { value: 0 },
    uWaveRadius: { value: 0 },
    uDryness: { value: 0 },
    uTime: { value: 0 },
    uSunDir: { value: new THREE.Vector3(0.76, 0.34, 0.55).normalize() },
  };

  const terrainGeo = track(new THREE.PlaneGeometry(360, 360, 180, 180));
  terrainGeo.rotateX(-Math.PI / 2);
  const tPos = terrainGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < tPos.count; i++) {
    const x = tPos.getX(i);
    const z = tPos.getZ(i);
    tPos.setY(i, greatZimbabweHeightAt(x, z));
  }
  terrainGeo.computeVertexNormals();

  // PBR MeshStandardMaterial with onBeforeCompile so the terrain receives REAL PCFSoftShadowMap shadows
  // AND scene.fog while rendering rich multi-octave savanna grass, Masvingo terracotta earth, granite rock & Seq 01 wave!
  const terrainMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.95,
      metalness: 0.01,
    }),
  );
  terrainMat.onBeforeCompile = shader => {
    shader.uniforms.uMedievalMix = terrainUniforms.uMedievalMix;
    shader.uniforms.uWaveRadius = terrainUniforms.uWaveRadius;
    shader.uniforms.uDryness = terrainUniforms.uDryness;
    shader.uniforms.uTime = terrainUniforms.uTime;

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        /* glsl */ `
        #include <common>
        varying vec3 vGzWorldPos;
        varying vec3 vGzWorldNormal;
        `,
      )
      .replace(
        '#include <worldpos_vertex>',
        /* glsl */ `
        #include <worldpos_vertex>
        vec4 gzWp = modelMatrix * vec4(transformed, 1.0);
        vGzWorldPos = gzWp.xyz;
        vGzWorldNormal = normalize(mat3(modelMatrix) * objectNormal);
        `,
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        /* glsl */ `
        #include <common>
        uniform float uMedievalMix;
        uniform float uWaveRadius;
        uniform float uDryness;
        uniform float uTime;
        varying vec3 vGzWorldPos;
        varying vec3 vGzWorldNormal;

        vec3 gzLin(vec3 c) { return pow(max(c, vec3(0.0)), vec3(2.2)); }
        float gzHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float gzNoise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          vec2 u = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(gzHash(i), gzHash(i + vec2(1.0, 0.0)), u.x),
            mix(gzHash(i + vec2(0.0, 1.0)), gzHash(i + vec2(1.0, 1.0)), u.x),
            u.y
          );
        }
        `,
      )
      .replace(
        '#include <map_fragment>',
        /* glsl */ `
        #include <map_fragment>
        vec2 xz = vGzWorldPos.xz;
        float h = vGzWorldPos.y;
        vec3 wn = normalize(vGzWorldNormal);
        float slope = 1.0 - clamp(wn.y, 0.0, 1.0);

        float n1 = gzNoise(xz * 0.075);
        float n2 = gzNoise(xz * 0.34);
        float n3 = gzNoise(xz * 1.45);
        float n4 = gzNoise(xz * 5.2);
        float macro = n1 * 0.58 + n2 * 0.42;
        float grain = n3 * 0.62 + n4 * 0.38;

        float distFromMonument = length(xz - vec2(0.0, 4.0));
        float waveMask = uWaveRadius > 0.5
          ? smoothstep(uWaveRadius + 6.5, uWaveRadius - 4.0, distFromMonument)
          : uMedievalMix;
        float eraActive = clamp(max(uMedievalMix * 0.2, waveMask * uMedievalMix), 0.0, 1.0);

        // Authentic Masvingo / Zimbabwe Highveld dry-golden & olive-sage savanna grass (photographic, never cartoon green)
        vec3 modernGrass = mix(gzLin(vec3(0.31, 0.34, 0.19)), gzLin(vec3(0.48, 0.43, 0.25)), macro);
        modernGrass *= (0.86 + grain * 0.28);

        vec3 medievalGrass = mix(gzLin(vec3(0.26, 0.36, 0.18)), gzLin(vec3(0.44, 0.44, 0.24)), macro);
        medievalGrass *= (0.85 + grain * 0.30);

        vec3 dryAutumnGrass = mix(gzLin(vec3(0.49, 0.40, 0.23)), gzLin(vec3(0.60, 0.48, 0.29)), macro);
        dryAutumnGrass *= (0.86 + grain * 0.28);

        vec3 grassCol = mix(modernGrass, medievalGrass, eraActive);
        grassCol = mix(grassCol, dryAutumnGrass, uDryness);

        // Compacted red-ochre Masvingo dhaka earth & trampled paths inside enclosures & plazas
        float enclosureFloor = smoothstep(18.2, 13.5, length((xz - vec2(0.0, 4.0)) * vec2(0.95, 1.06)));
        float valleyPlaza = smoothstep(32.0, 17.5, length(xz - vec2(-4.0, 11.0))) * 0.56;
        float hillPath = exp(-pow(xz.x + 3.0 - sin(xz.y * 0.12) * 3.0, 2.0) * 0.11) * smoothstep(8.0, -32.0, xz.y);
        float earthMask = clamp(enclosureFloor * 0.85 + (valleyPlaza + hillPath * 0.7) * (0.24 + 0.76 * eraActive), 0.0, 1.0);

        vec3 dhakaEarth = mix(gzLin(vec3(0.46, 0.32, 0.21)), gzLin(vec3(0.58, 0.43, 0.29)), grain);
        vec3 col = mix(grassCol, dhakaEarth, earthMask * (1.0 - smoothstep(2.2, 6.0, h)));

        // Natural exposed granite bedrock on steep slopes & the Hill Complex
        vec3 graniteRock = mix(gzLin(vec3(0.36, 0.34, 0.31)), gzLin(vec3(0.52, 0.49, 0.44)), grain);
        float rockMask = clamp(smoothstep(0.15, 0.40, slope) + smoothstep(6.0, 11.5, h) * 0.75, 0.0, 1.0);
        col = mix(col, graniteRock, rockMask);

        // Subtle dark ambient occlusion grounding right along the Great Enclosure wall ring
        float wallRingDist = abs(length((xz - vec2(0.0, 4.0)) / vec2(16.4, 13.4)) - 1.0);
        col *= (0.76 + 0.24 * smoothstep(0.02, 0.14, wallRingDist));

        diffuseColor.rgb = col;
        `,
      )
      .replace(
        '#include <emissivemap_fragment>',
        /* glsl */ `
        #include <emissivemap_fragment>
        if (uWaveRadius > 1.0 && uWaveRadius < 78.0) {
          float wDist = length(vGzWorldPos.xz - vec2(0.0, 4.0));
          float ring = exp(-pow((wDist - uWaveRadius) * 0.26, 2.0));
          totalEmissiveRadiance += vec3(0.96, 0.68, 0.24) * ring * 0.65 * uMedievalMix;
        }
        `,
      );
  };

  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.receiveShadow = true;
  cityStage.add(terrainMesh);

  // ---------------------------------------------------------------------------
  // 2. THE GREAT ENCLOSURE (Imba Huru) — Elliptical Dry-Stone Outer Wall,
  //    Chevron Frieze, Monoliths, Parallel Passage & Iconic Conical Tower
  // ---------------------------------------------------------------------------
  const greatEnclosureGroup = new THREE.Group();
  cityStage.add(greatEnclosureGroup);

  const encCenterX = 0;
  const encCenterZ = 4;
  const rx = 16.4;
  const rz = 13.4;

  // Authentic elliptical contour with slight organic asymmetry & 3 narrow doorway gaps
  const ellipsePt = (angle: number, scale = 1.0): THREE.Vector2 => {
    const rMod = 1.0 + 0.055 * Math.cos(angle - 0.6) - 0.03 * Math.sin(angle * 2.0);
    return new THREE.Vector2(
      encCenterX + Math.cos(angle) * rx * scale * rMod,
      encCenterZ + Math.sin(angle) * rz * scale * rMod,
    );
  };

  // Three curved outer-wall arcs separated by authentic narrow rounded entrances (NW, N, W)
  const outerArcs: Array<{ a0: number; a1: number; useChevron: boolean }> = [
    // Main Southeast Monumental Facade (carries the iconic chevron frieze!)
    { a0: -0.25, a1: 2.08, useChevron: true },
    // West / Southwest sweeping arc
    { a0: 2.24, a1: 4.18, useChevron: false },
    // North sweeping arc
    { a0: 4.34, a1: Math.PI * 2 - 0.42, useChevron: false },
  ];

  for (const arc of outerArcs) {
    const segs = 36;
    const pts: THREE.Vector2[] = [];
    for (let i = 0; i <= segs; i++) {
      const a = THREE.MathUtils.lerp(arc.a0, arc.a1, i / segs);
      pts.push(ellipsePt(a, 1.0));
    }
    const wallGeo = buildCurvedDryStoneWallGeometry(
      track,
      pts,
      2.35,
      1.22,
      5.35,
      (x, z) => greatZimbabweHeightAt(x, z),
      0.16,
    );
    const wallMesh = new THREE.Mesh(wallGeo, arc.useChevron ? graniteChevronMat : graniteWallMat);
    wallMesh.castShadow = true;
    wallMesh.receiveShadow = true;
    greatEnclosureGroup.add(wallMesh);
  }

  // Slender vertical granite monoliths spaced along the top crest of the Great Enclosure outer wall
  const monolithGeo = track(new THREE.CylinderGeometry(0.11, 0.17, 1.48, 6));
  const monolithAngles = [0.05, 0.35, 0.65, 0.95, 1.25, 1.55, 1.85, 2.8, 3.55, 4.95, 5.45];
  for (const ang of monolithAngles) {
    const p = ellipsePt(ang, 1.0);
    const mono = new THREE.Mesh(monolithGeo, graniteWallMat);
    mono.position.set(p.x, greatZimbabweHeightAt(p.x, p.y) + 5.85, p.y);
    mono.rotation.y = ang;
    mono.castShadow = true;
    greatEnclosureGroup.add(mono);
  }

  // Inner Parallel Passage Wall (creates the dramatic narrow curved stone corridor!)
  const passagePts: THREE.Vector2[] = [];
  for (let i = 0; i <= 30; i++) {
    const a = THREE.MathUtils.lerp(-0.48, 1.32, i / 30);
    passagePts.push(ellipsePt(a, 0.785));
  }
  const passageWallGeo = buildCurvedDryStoneWallGeometry(
    track,
    passagePts,
    1.55,
    0.88,
    4.65,
    (x, z) => greatZimbabweHeightAt(x, z),
    0.18,
  );
  const passageWall = new THREE.Mesh(passageWallGeo, graniteWallMat);
  passageWall.castShadow = true;
  passageWall.receiveShadow = true;
  greatEnclosureGroup.add(passageWall);

  // Secondary interior dividing walls inside the Great Enclosure
  const innerDivPts: THREE.Vector2[] = [
    new THREE.Vector2(-8.2, 1.2),
    new THREE.Vector2(-4.4, 3.8),
    new THREE.Vector2(-1.6, 8.2),
    new THREE.Vector2(1.8, 10.6),
  ];
  const innerDivWall = new THREE.Mesh(
    buildCurvedDryStoneWallGeometry(track, innerDivPts, 1.25, 0.74, 3.1, (x, z) => greatZimbabweHeightAt(x, z), 0.18),
    graniteWallMat,
  );
  innerDivWall.castShadow = true;
  innerDivWall.receiveShadow = true;
  greatEnclosureGroup.add(innerDivWall);

  // THE ICONIC CONICAL TOWER (solid tapered dry-stone granite cylinder inside SE recess)
  const conicalTowerGroup = new THREE.Group();
  const towerX = 7.4;
  const towerZ = 11.2;
  const towerBaseY = greatZimbabweHeightAt(towerX, towerZ);
  const towerProfile = [
    new THREE.Vector2(2.05, 0.0),
    new THREE.Vector2(1.94, 1.1),
    new THREE.Vector2(1.76, 2.3),
    new THREE.Vector2(1.52, 3.5),
    new THREE.Vector2(1.24, 4.6),
    new THREE.Vector2(1.04, 5.45),
    new THREE.Vector2(0.0, 5.52),
  ];
  const towerGeo = track(new THREE.LatheGeometry(towerProfile, 32));
  // Repeat granite UVs neatly around the Conical Tower
  const tUv = towerGeo.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < tUv.count; i++) {
    tUv.setXY(i, tUv.getX(i) * 3.4, tUv.getY(i) * 1.45);
  }
  const towerMesh = new THREE.Mesh(towerGeo, graniteWallMat);
  towerMesh.position.set(towerX, towerBaseY - 0.12, towerZ);
  towerMesh.castShadow = true;
  towerMesh.receiveShadow = true;
  conicalTowerGroup.add(towerMesh);

  // Smaller companion conical tower beside it (authentically present in Great Enclosure!)
  const smallTowerGeo = track(new THREE.CylinderGeometry(0.68, 0.96, 2.35, 20));
  const smallTower = new THREE.Mesh(smallTowerGeo, graniteWallMat);
  smallTower.position.set(10.6, greatZimbabweHeightAt(10.6, 8.8) + 1.12, 8.8);
  smallTower.castShadow = true;
  smallTower.receiveShadow = true;
  conicalTowerGroup.add(smallTower);

  greatEnclosureGroup.add(conicalTowerGroup);

  // ---------------------------------------------------------------------------
  // 3. THE HILL COMPLEX (Elevated Northern Granite Kopje + Boulder-Integrated Walls)
  // ---------------------------------------------------------------------------
  const hillComplexGroup = new THREE.Group();
  cityStage.add(hillComplexGroup);

  // Monumental sculpted exfoliated granite tors crowning the Hill Complex (authentic kopje crags)
  const hillBoulders: Array<[number, number, number, number, number]> = [
    [-12, -44, 5.8, 4.4, 5.2],
    [-4, -48, 6.8, 5.1, 5.4],
    [5, -45, 6.0, 4.6, 4.9],
    [12, -41, 5.2, 4.0, 4.6],
    [-16, -38, 4.5, 3.4, 4.1],
    [1, -39, 3.9, 2.7, 3.6],
    [-8, -36, 3.6, 2.5, 3.4],
    [-19, -45, 4.2, 3.2, 3.8],
    [16, -45, 4.4, 3.3, 4.0],
  ];
  hillBoulders.forEach(([bx, bz, sx, sy, sz], idx) => {
    const b = new THREE.Mesh(createSculptedGraniteBoulderGeo(track, 100 + idx * 17), boulderMat);
    b.position.set(bx, greatZimbabweHeightAt(bx, bz) + sy * 0.06, bz);
    b.scale.set(sx, sy, sz);
    b.rotation.set(rand() * 0.16, rand() * Math.PI * 2, rand() * 0.16);
    b.castShadow = true;
    b.receiveShadow = true;
    hillComplexGroup.add(b);
  });

  // Western Enclosure cliff-edge monumental curved wall with monoliths on top of the Hill Complex
  const hillWallPts: THREE.Vector2[] = [
    new THREE.Vector2(-15.5, -39.5),
    new THREE.Vector2(-11.2, -35.8),
    new THREE.Vector2(-5.4, -34.2),
    new THREE.Vector2(1.2, -34.8),
    new THREE.Vector2(7.6, -37.2),
    new THREE.Vector2(12.2, -40.5),
  ];
  const hillMainWall = new THREE.Mesh(
    buildCurvedDryStoneWallGeometry(track, hillWallPts, 1.9, 1.05, 4.4, (x, z) => greatZimbabweHeightAt(x, z), 0.16),
    graniteWallMat,
  );
  hillMainWall.castShadow = true;
  hillMainWall.receiveShadow = true;
  hillComplexGroup.add(hillMainWall);

  // Iconic hilltop wall monoliths silhouetted against the African sky
  for (let i = 1; i < hillWallPts.length - 1; i++) {
    const p = hillWallPts[i];
    const m = new THREE.Mesh(monolithGeo, graniteWallMat);
    m.position.set(p.x, greatZimbabweHeightAt(p.x, p.y) + 4.95, p.y);
    m.castShadow = true;
    hillComplexGroup.add(m);
  }

  // Terraced stone retaining walls stepping down the southern slope of the Hill Complex
  const terrace1Pts = [
    new THREE.Vector2(-12.5, -31.0),
    new THREE.Vector2(-5.5, -29.2),
    new THREE.Vector2(2.0, -29.6),
    new THREE.Vector2(8.5, -31.8),
  ];
  const terrace2Pts = [
    new THREE.Vector2(-9.5, -25.8),
    new THREE.Vector2(-3.0, -24.5),
    new THREE.Vector2(3.8, -25.2),
  ];
  hillComplexGroup.add(
    new THREE.Mesh(
      buildCurvedDryStoneWallGeometry(track, terrace1Pts, 1.35, 0.85, 2.5, (x, z) => greatZimbabweHeightAt(x, z), 0.18),
      graniteWallMat,
    ),
    new THREE.Mesh(
      buildCurvedDryStoneWallGeometry(track, terrace2Pts, 1.25, 0.78, 2.0, (x, z) => greatZimbabweHeightAt(x, z), 0.18),
      graniteWallMat,
    ),
  );

  // ---------------------------------------------------------------------------
  // 4. VALLEY ENCLOSURES (Curved Dry-Stone Residential Compounds)
  // ---------------------------------------------------------------------------
  const valleyWallsGroup = new THREE.Group();
  cityStage.add(valleyWallsGroup);

  const valleyArcSpecs: Array<{ cx: number; cz: number; r: number; a0: number; a1: number; h: number }> = [
    // Upper Valley Enclosure (between Great Enclosure & Hill Complex)
    { cx: -6, cz: -15, r: 7.4, a0: -0.3, a1: 2.8, h: 2.45 },
    // East Valley Enclosure (Posselt / Maund Ruin style)
    { cx: 24, cz: -4, r: 8.2, a0: 0.4, a1: 4.5, h: 2.35 },
    // West Valley Compound
    { cx: -24, cz: 8, r: 8.5, a0: -1.4, a1: 2.6, h: 2.2 },
    // South Market Perimeter Wall
    { cx: -4, cz: 25, r: 9.2, a0: 0.2, a1: 2.9, h: 1.95 },
  ];

  for (const va of valleyArcSpecs) {
    const pts: THREE.Vector2[] = [];
    for (let i = 0; i <= 18; i++) {
      const a = THREE.MathUtils.lerp(va.a0, va.a1, i / 18);
      pts.push(new THREE.Vector2(va.cx + Math.cos(a) * va.r, va.cz + Math.sin(a) * va.r));
    }
    const mesh = new THREE.Mesh(
      buildCurvedDryStoneWallGeometry(track, pts, 1.15, 0.7, va.h, (x, z) => greatZimbabweHeightAt(x, z), 0.18),
      graniteWallMat,
    );
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    valleyWallsGroup.add(mesh);
  }

  // ---------------------------------------------------------------------------
  // 5. MEDIEVAL DHAKA & THATCH SETTLEMENT (28 Roundhouses + Hearths + Smoke)
  // ---------------------------------------------------------------------------
  const medievalLifeGroup = new THREE.Group();
  cityStage.add(medievalLifeGroup);

  const earlySettlementGroup = new THREE.Group();
  cityStage.add(earlySettlementGroup);

  const huts: AnimatedHut[] = [];
  const hutSpecs: Array<{ x: number; z: number; r: number; h: number; rot: number; tier: number }> = [
    // Inside Great Enclosure (Elite dhaka dwellings — cleanly positioned clear of gateways)
    { x: -7.8, z: 5.0, r: 2.15, h: 1.72, rot: 0.4, tier: 1 },
    { x: -2.2, z: -2.4, r: 2.05, h: 1.68, rot: 1.2, tier: 1 },
    { x: 3.4, z: 1.2, r: 2.35, h: 1.82, rot: 2.1, tier: 2 },
    { x: -6.2, z: 8.8, r: 1.68, h: 1.52, rot: -0.6, tier: 2 },
    // Hill Complex Western & Eastern terraces (Earliest tier 0!)
    { x: -6.8, z: -38.5, r: 2.1, h: 1.6, rot: 0.2, tier: 0 },
    { x: 1.5, z: -37.2, r: 2.0, h: 1.55, rot: -0.4, tier: 0 },
    { x: -1.8, z: -27.2, r: 1.85, h: 1.5, rot: 0.5, tier: 0 },
    // Upper Valley (between Hill & Great Enclosure)
    { x: -6.2, z: -15.4, r: 2.0, h: 1.55, rot: 0.6, tier: 0 },
    { x: -10.8, z: -13.2, r: 1.75, h: 1.45, rot: 1.4, tier: 0 },
    { x: 3.5, z: -16.8, r: 1.9, h: 1.5, rot: 2.0, tier: 1 },
    { x: 9.8, z: -15.2, r: 1.8, h: 1.45, rot: -0.8, tier: 1 },
    // East Valley Compound
    { x: 23.2, z: -4.2, r: 2.1, h: 1.6, rot: -1.2, tier: 1 },
    { x: 26.8, z: -9.5, r: 1.85, h: 1.5, rot: -0.5, tier: 1 },
    { x: 21.5, z: 3.8, r: 1.95, h: 1.55, rot: -1.8, tier: 2 },
    { x: 26.5, z: 9.2, r: 1.75, h: 1.42, rot: -2.2, tier: 2 },
    { x: 19.8, z: 16.4, r: 1.9, h: 1.5, rot: -2.5, tier: 2 },
    // West Valley Settlement & Artisan Quarter
    { x: -23.5, z: 7.4, r: 2.15, h: 1.65, rot: 0.9, tier: 0 },
    { x: -27.2, z: 1.6, r: 1.85, h: 1.48, rot: 1.5, tier: 1 },
    { x: -21.8, z: -3.4, r: 1.9, h: 1.5, rot: 0.8, tier: 1 },
    { x: -26.5, z: 14.5, r: 1.95, h: 1.55, rot: 0.3, tier: 2 },
    { x: -18.5, z: 20.2, r: 1.85, h: 1.48, rot: 0.1, tier: 2 },
    // South Valley Market & Residential Perimeter
    { x: -9.8, z: 25.4, r: 2.0, h: 1.58, rot: -0.2, tier: 1 },
    { x: -2.4, z: 27.6, r: 2.1, h: 1.62, rot: -0.6, tier: 2 },
    { x: 6.4, z: 25.2, r: 1.9, h: 1.52, rot: -1.0, tier: 2 },
    { x: 17.8, z: 24.6, r: 1.8, h: 1.45, rot: -1.4, tier: 2 },
    { x: -16.8, z: -18.6, r: 1.75, h: 1.42, rot: 1.1, tier: 1 },
    { x: 16.5, z: -19.2, r: 1.8, h: 1.45, rot: -1.5, tier: 2 },
    { x: -30.5, z: -8.5, r: 1.8, h: 1.45, rot: 0.9, tier: 2 },
  ];

  for (const hs of hutSpecs) {
    const built = createDhakaRoundhouse(track, dhakaMat, dhakaTrimMat, thatchMat, woodMat, darkDoorMat, hs.r, hs.h);
    const baseY = greatZimbabweHeightAt(hs.x, hs.z);
    built.group.position.set(hs.x, baseY, hs.z);
    built.group.rotation.y = hs.rot;
    medievalLifeGroup.add(built.group);
    huts.push({
      group: built.group,
      roof: built.roof,
      wall: built.wall,
      baseY,
      distFromCenter: Math.hypot(hs.x, hs.z - 4),
      generationTier: hs.tier,
    });
  }

  // Organic Sorghum & Finger-Millet Plots (contoured tilled soil + 360 instanced slender stalks & grain panicles)
  const cropStalkMat = track(new THREE.MeshStandardMaterial({ color: 0x627332, roughness: 0.9 }));
  const cropPanicleMat = track(new THREE.MeshStandardMaterial({ color: 0xb68b42, roughness: 0.86 }));
  const cropSoilMat = track(new THREE.MeshStandardMaterial({ color: 0x563d28, roughness: 0.98 }));
  const plotLocations: Array<[number, number, number]> = [
    [-26, -16, 0.25],
    [-19, -22, 0.15],
    [17, -23, -0.3],
  ];
  const stalksPerPlot = 120;
  const totalStalks = plotLocations.length * stalksPerPlot;
  const stalkInst = new THREE.InstancedMesh(track(new THREE.CylinderGeometry(0.035, 0.055, 1.05, 5)), cropStalkMat, totalStalks);
  const headInst = new THREE.InstancedMesh(track(new THREE.ConeGeometry(0.085, 0.28, 6)), cropPanicleMat, totalStalks);
  stalkInst.castShadow = true;
  headInst.castShadow = true;
  const cropDummy = new THREE.Object3D();
  let stalkIdx = 0;

  for (const [px, pz, rot] of plotLocations) {
    const soilDisk = new THREE.Mesh(track(new THREE.CylinderGeometry(4.6, 5.1, 0.14, 18)), cropSoilMat);
    soilDisk.scale.set(1.18, 1, 0.78);
    soilDisk.position.set(px, greatZimbabweHeightAt(px, pz) + 0.02, pz);
    soilDisk.rotation.y = rot;
    soilDisk.receiveShadow = true;
    earlySettlementGroup.add(soilDisk);

    const cosR = Math.cos(rot);
    const sinR = Math.sin(rot);
    for (let s = 0; s < stalksPerPlot; s++) {
      const row = Math.floor(s / 24) - 2;
      const col = (s % 24) - 11.5;
      const lx = col * 0.38 + (rand() - 0.5) * 0.22;
      const lz = row * 1.12 + (rand() - 0.5) * 0.35;
      const wx = px + lx * cosR - lz * sinR;
      const wz = pz + lx * sinR + lz * cosR;
      const wy = greatZimbabweHeightAt(wx, wz);
      const hScale = 0.75 + rand() * 0.45;
      const tiltX = (rand() - 0.5) * 0.18;
      const tiltZ = (rand() - 0.5) * 0.18;

      cropDummy.position.set(wx, wy + 0.5 * hScale, wz);
      cropDummy.rotation.set(tiltX, rand() * Math.PI * 2, tiltZ);
      cropDummy.scale.set(1, hScale, 1);
      cropDummy.updateMatrix();
      stalkInst.setMatrixAt(stalkIdx, cropDummy.matrix);

      cropDummy.position.set(wx + tiltZ * 0.2, wy + 1.04 * hScale, wz + tiltX * 0.2);
      cropDummy.scale.set(1, 0.85 + rand() * 0.35, 1);
      cropDummy.updateMatrix();
      headInst.setMatrixAt(stalkIdx, cropDummy.matrix);
      stalkIdx++;
    }
  }
  stalkInst.instanceMatrix.needsUpdate = true;
  headInst.instanceMatrix.needsUpdate = true;
  earlySettlementGroup.add(stalkInst, headInst);

  // Market stalls, woven baskets, graphite-burnished pottery & cooking hearths in Valley Plaza (Seq 01, 04)
  const potBlackMat = track(new THREE.MeshStandardMaterial({ color: 0x2c2623, roughness: 0.36, metalness: 0.14 }));
  const potRedMat = track(new THREE.MeshStandardMaterial({ color: 0x8f432c, roughness: 0.56, metalness: 0.05 }));
  const basketMat = track(new THREE.MeshStandardMaterial({ color: 0xc49c62, roughness: 0.88 }));
  const matWeaveMat = track(new THREE.MeshStandardMaterial({ color: 0xb89660, roughness: 0.94 }));
  const emberMat = track(
    new THREE.MeshStandardMaterial({ color: 0xff6b22, emissive: 0xff4508, emissiveIntensity: 1.5, roughness: 0.7 }),
  );

  const hearthPositions: THREE.Vector3[] = [
    new THREE.Vector3(-4.5, 0, 21.8),
    new THREE.Vector3(-14.2, 0, 14.8),
    new THREE.Vector3(16.8, 0, 13.2),
    new THREE.Vector3(-6.2, 0, -11.4),
    new THREE.Vector3(-1.5, 0, 4.8),
    new THREE.Vector3(21.5, 0, -0.8),
  ];

  const smokePuffs: SmokePuff[] = [];
  const smokeMat = track(
    new THREE.MeshBasicMaterial({
      map: smokeTex,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
      color: 0xeae2d4,
      side: THREE.DoubleSide,
    }),
  );
  const smokeGeo = track(new THREE.PlaneGeometry(1.4, 1.4));

  for (let hIdx = 0; hIdx < hearthPositions.length; hIdx++) {
    const hp = hearthPositions[hIdx];
    hp.y = greatZimbabweHeightAt(hp.x, hp.z);

    // 3-stone African cooking hearth + glowing embers + clay cooking pot
    const hearth = new THREE.Group();
    hearth.position.copy(hp);
    const embers = new THREE.Mesh(track(new THREE.CylinderGeometry(0.42, 0.48, 0.08, 10)), emberMat);
    embers.position.y = 0.04;
    hearth.add(embers);
    for (let s = 0; s < 3; s++) {
      const a = (s / 3) * Math.PI * 2;
      const st = new THREE.Mesh(track(new THREE.DodecahedronGeometry(0.16, 0)), boulderMat);
      st.position.set(Math.cos(a) * 0.36, 0.14, Math.sin(a) * 0.36);
      hearth.add(st);
    }
    const cookPot = new THREE.Mesh(track(new THREE.SphereGeometry(0.24, 10, 8)), potBlackMat);
    cookPot.position.y = 0.32;
    cookPot.scale.set(1, 0.85, 1);
    hearth.add(cookPot);
    medievalLifeGroup.add(hearth);

    // 5 rising drifting smoke puffs per hearth
    for (let p = 0; p < 5; p++) {
      const sm = new THREE.Mesh(smokeGeo, smokeMat);
      sm.position.set(hp.x, hp.y + 0.6 + p * 1.1, hp.z);
      medievalLifeGroup.add(sm);
      smokePuffs.push({
        mesh: sm,
        origin: hp.clone().add(new THREE.Vector3(0, 0.45, 0)),
        phase: (p / 5) + hIdx * 0.17,
        speed: 0.16 + (hIdx % 3) * 0.025,
        driftX: 0.35 + (hIdx % 2) * 0.25,
        driftZ: -0.25,
      });
    }
  }

  // Valley Market & Pottery Exchange Mats (focused near (-6..+4, 19..23) for Sequence 01 & 04)
  const marketStallsGroup = new THREE.Group();
  medievalLifeGroup.add(marketStallsGroup);
  const marketCenters: Array<[number, number]> = [
    [-7.5, 19.6],
    [-2.0, 20.5],
    [3.8, 19.2],
    [-11.8, 16.5],
  ];
  for (let m = 0; m < marketCenters.length; m++) {
    const [mx, mz] = marketCenters[m];
    const my = greatZimbabweHeightAt(mx, mz);
    const stall = new THREE.Group();
    stall.position.set(mx, my, mz);

    // Woven reed trading mat
    const matMesh = new THREE.Mesh(track(new THREE.BoxGeometry(2.6, 0.04, 1.8)), matWeaveMat);
    matMesh.position.y = 0.02;
    matMesh.receiveShadow = true;
    stall.add(matMesh);

    // Timber shade canopy on 4 poles
    for (const [px, pz] of [
      [-1.25, -0.85],
      [1.25, -0.85],
      [-1.25, 0.85],
      [1.25, 0.85],
    ]) {
      const pole = new THREE.Mesh(track(new THREE.CylinderGeometry(0.05, 0.06, 2.2, 6)), woodMat);
      pole.position.set(px, 1.1, pz);
      pole.castShadow = true;
      stall.add(pole);
    }
    const shade = new THREE.Mesh(track(new THREE.BoxGeometry(2.85, 0.1, 2.1)), thatchMat);
    shade.position.set(0, 2.2, 0);
    shade.rotation.x = 0.08;
    shade.castShadow = true;
    stall.add(shade);

    // Burnished pottery vessels & woven grain baskets on the mat
    for (let v = 0; v < 4; v++) {
      const vessel = new THREE.Mesh(
        track(new THREE.SphereGeometry(0.22 + (v % 2) * 0.06, 10, 8)),
        v % 2 === 0 ? potBlackMat : potRedMat,
      );
      vessel.scale.set(1, 0.88, 1);
      vessel.position.set(-0.8 + v * 0.52, 0.22, (v % 2 === 0 ? -0.35 : 0.3));
      vessel.castShadow = true;
      stall.add(vessel);
    }
    const basket = new THREE.Mesh(track(new THREE.CylinderGeometry(0.32, 0.22, 0.34, 12)), basketMat);
    basket.position.set(0.75, 0.2, -0.35);
    stall.add(basket);

    marketStallsGroup.add(stall);
  }

  // ---------------------------------------------------------------------------
  // 6. DRY-STONE CONSTRUCTION WORKSHOP (Southwest Plaza, Sequence 03 Close-Up)
  // ---------------------------------------------------------------------------
  const constructionCrewGroup = new THREE.Group();
  const buildSiteX = -15.5;
  const buildSiteZ = 14.5;
  const buildSiteY = greatZimbabweHeightAt(buildSiteX, buildSiteZ);
  constructionCrewGroup.position.set(buildSiteX, buildSiteY, buildSiteZ);
  cityStage.add(constructionCrewGroup);

  // Half-finished stepped dry-stone granite wall (showing authentic mortarless courses!)
  const demoPts = [
    new THREE.Vector2(-3.8, -1.6),
    new THREE.Vector2(-1.4, -2.4),
    new THREE.Vector2(1.4, -2.5),
    new THREE.Vector2(3.6, -1.5),
  ];
  const demoBaseWall = new THREE.Mesh(
    buildCurvedDryStoneWallGeometry(track, demoPts, 1.35, 1.05, 1.55, () => 0, 0.22),
    graniteWallMat,
  );
  demoBaseWall.castShadow = true;
  demoBaseWall.receiveShadow = true;
  constructionCrewGroup.add(demoBaseWall);

  // Individual freshly dressed granite blocks laid cleanly along the top step + stacked ready beside the wall
  const blockGeo = track(new THREE.BoxGeometry(0.54, 0.18, 0.38));
  for (let b = 0; b < 6; b++) {
    const u = b / 5;
    const bx = THREE.MathUtils.lerp(-2.2, 1.5, u);
    const bz = -2.42 + Math.pow(bx / 3.8, 2) * 0.68;
    const blk = new THREE.Mesh(blockGeo, graniteWallMat);
    blk.position.set(bx, 1.63, bz);
    blk.rotation.y = (u - 0.5) * -0.45;
    blk.castShadow = true;
    constructionCrewGroup.add(blk);
  }
  for (let s = 0; s < 14; s++) {
    const stackBlk = new THREE.Mesh(blockGeo, graniteWallMat);
    stackBlk.position.set(
      -2.4 + (s % 4) * 0.64,
      0.1 + Math.floor(s / 4) * 0.2,
      1.6 + ((s % 2) - 0.5) * 0.45,
    );
    stackBlk.rotation.y = (s % 3) * 0.08;
    stackBlk.castShadow = true;
    constructionCrewGroup.add(stackBlk);
  }

  // Animated granite block currently being seated onto the top course right beside the masons
  const liftingBlockMesh = new THREE.Mesh(blockGeo, graniteWallMat);
  liftingBlockMesh.position.set(2.0, 1.68, -2.15);
  liftingBlockMesh.castShadow = true;
  constructionCrewGroup.add(liftingBlockMesh);

  // ---------------------------------------------------------------------------
  // 7. GOLDSMITH & LONG-DISTANCE TRADE COURTYARD (Sequence 05 First Half)
  // ---------------------------------------------------------------------------
  const goldsmithCourtyardGroup = new THREE.Group();
  const goldX = 12.2;
  const goldZ = 18.8;
  const goldY = greatZimbabweHeightAt(goldX, goldZ);
  goldsmithCourtyardGroup.position.set(goldX, goldY, goldZ);
  cityStage.add(goldsmithCourtyardGroup);

  // Compacted courtyard dais
  const gDais = new THREE.Mesh(track(new THREE.CylinderGeometry(4.4, 4.7, 0.16, 24)), dhakaTrimMat);
  gDais.position.y = 0.08;
  gDais.receiveShadow = true;
  goldsmithCourtyardGroup.add(gDais);

  // Authentic African clay-shaft gold/metal smelting furnace + tuyere + glowing embers
  const furnaceGeo = track(new THREE.CylinderGeometry(0.42, 0.68, 1.38, 16));
  const furnace = new THREE.Mesh(furnaceGeo, dhakaMat);
  furnace.position.set(-1.35, 0.84, -0.75);
  furnace.castShadow = true;
  goldsmithCourtyardGroup.add(furnace);

  const forgeEmbersMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffa436,
      emissive: 0xff5a0c,
      emissiveIntensity: 2.2,
      roughness: 0.4,
    }),
  );
  const crucibleGlow = new THREE.Mesh(track(new THREE.CylinderGeometry(0.32, 0.34, 0.14, 12)), forgeEmbersMat);
  crucibleGlow.position.set(-1.35, 1.50, -0.75);
  goldsmithCourtyardGroup.add(crucibleGlow);

  const forgeGlowLight = new THREE.PointLight(0xff8a30, 3.2, 9.5, 1.8);
  forgeGlowLight.position.set(-1.35, 1.85, -0.55);
  goldsmithCourtyardGroup.add(forgeGlowLight);

  // Hammered gold foil sheets, ingots & delicate gold beads gleaming on a dark stone anvil slab
  const anvilSlab = new THREE.Mesh(track(new THREE.BoxGeometry(1.55, 0.48, 0.92)), boulderMat);
  anvilSlab.position.set(0.35, 0.38, 0.15);
  anvilSlab.castShadow = true;
  anvilSlab.receiveShadow = true;
  goldsmithCourtyardGroup.add(anvilSlab);

  for (let g = 0; g < 6; g++) {
    const ingot = new THREE.Mesh(track(new THREE.BoxGeometry(0.24, 0.06, 0.12)), goldMat);
    ingot.position.set(-0.15 + (g % 3) * 0.28, 0.65 + Math.floor(g / 3) * 0.06, 0.05 + (g % 2) * 0.18);
    ingot.rotation.y = g * 0.22;
    goldsmithCourtyardGroup.add(ingot);
  }
  const goldCoil = new THREE.Mesh(track(new THREE.TorusGeometry(0.14, 0.032, 10, 22)), goldMat);
  goldCoil.rotation.x = Math.PI / 2;
  goldCoil.position.set(0.82, 0.65, 0.16);
  goldsmithCourtyardGroup.add(goldCoil);

  // Carved ivory tusks & imported Swahili / Chinese celadon ceramic bowls on woven trade mat
  const tradeMat = new THREE.Mesh(track(new THREE.BoxGeometry(2.1, 0.04, 1.5)), matWeaveMat);
  tradeMat.position.set(1.85, 0.18, 0.95);
  goldsmithCourtyardGroup.add(tradeMat);

  const ivoryMat = track(new THREE.MeshPhysicalMaterial({ color: 0xf0e4c8, roughness: 0.34, metalness: 0.02, clearcoat: 0.2 }));
  for (let t = 0; t < 2; t++) {
    const tuskCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(1.25, 0.28, 0.62 + t * 0.34),
      new THREE.Vector3(1.85, 0.34, 0.72 + t * 0.36),
      new THREE.Vector3(2.45, 0.52, 0.56 + t * 0.34),
    ]);
    const tusk = new THREE.Mesh(track(new THREE.TubeGeometry(tuskCurve, 12, 0.075 - t * 0.01, 8, false)), ivoryMat);
    tusk.castShadow = true;
    goldsmithCourtyardGroup.add(tusk);
  }

  // Imported pale-jade Chinese celadon ceramic bowl & cobalt glass trade beads
  const celadonMat = track(
    new THREE.MeshPhysicalMaterial({ color: 0x9ec0a8, roughness: 0.16, metalness: 0.04, clearcoat: 0.72 }),
  );
  const celadonBowl = new THREE.Mesh(
    track(
      new THREE.LatheGeometry(
        [
          new THREE.Vector2(0, 0),
          new THREE.Vector2(0.14, 0.01),
          new THREE.Vector2(0.24, 0.14),
          new THREE.Vector2(0.21, 0.14),
          new THREE.Vector2(0.12, 0.03),
          new THREE.Vector2(0, 0.025),
        ],
        18,
      ),
    ),
    celadonMat,
  );
  celadonBowl.position.set(1.85, 0.2, 1.38);
  goldsmithCourtyardGroup.add(celadonBowl);

  const cobaltBeadMat = track(
    new THREE.MeshPhysicalMaterial({ color: 0x2662b8, roughness: 0.12, metalness: 0.08, clearcoat: 0.85 }),
  );
  for (let b = 0; b < 7; b++) {
    const a = (b / 7) * Math.PI * 2;
    const bead = new THREE.Mesh(track(new THREE.SphereGeometry(0.032, 8, 6)), cobaltBeadMat);
    bead.position.set(1.42 + Math.cos(a) * 0.14, 0.23, 1.35 + Math.sin(a) * 0.14);
    goldsmithCourtyardGroup.add(bead);
  }

  // ---------------------------------------------------------------------------
  // 8. ARTICULATED AFRICAN CITIZENS, BUILDERS, ARTISANS & MODERN ARCHAEOLOGISTS
  // ---------------------------------------------------------------------------
  const skinMats = [0x4c2d1b, 0x5c3722, 0x3f2416, 0x673f27].map(hex =>
    track(new THREE.MeshStandardMaterial({ color: hex, roughness: 0.78, metalness: 0.02 })),
  );
  const clothPalette = [0xd8cab0, 0x8f4e32, 0x3b4d63, 0xa87c45, 0x5e4936, 0x7a3a2b, 0xc7a876].map(hex =>
    track(new THREE.MeshStandardMaterial({ color: hex, roughness: 0.9, metalness: 0.02 })),
  );
  const hairMat = track(new THREE.MeshStandardMaterial({ color: 0x191412, roughness: 0.95 }));
  const modernKhakiMat = track(new THREE.MeshStandardMaterial({ color: 0xb5a27d, roughness: 0.86 }));
  const modernOliveMat = track(new THREE.MeshStandardMaterial({ color: 0x4f5c45, roughness: 0.86 }));

  const citizens: AnimatedCitizen[] = [];

  const spawnCitizen = (
    parent: THREE.Group,
    x: number,
    z: number,
    role: AnimatedCitizen['role'],
    walkRadius: number,
    facingAngle: number,
    eraMin: number,
    idx: number,
  ) => {
    const skin = skinMats[idx % skinMats.length];
    const cloth =
      role === 'archaeologist'
        ? idx % 2 === 0
          ? modernKhakiMat
          : modernOliveMat
        : clothPalette[idx % clothPalette.length];
    const accent =
      role === 'archaeologist'
        ? clothPalette[2]
        : clothPalette[(idx + 3) % clothPalette.length];

    let prop: THREE.Object3D | undefined;
    if (role === 'builder') {
      prop = new THREE.Mesh(track(new THREE.BoxGeometry(0.32, 0.14, 0.22)), graniteWallMat);
      prop.position.set(0, -0.45, 0.16);
    } else if (role === 'trader') {
      prop = new THREE.Mesh(track(new THREE.CylinderGeometry(0.18, 0.14, 0.22, 10)), basketMat);
      prop.position.set(0, -0.42, 0.12);
    } else if (role === 'archaeologist') {
      prop = new THREE.Mesh(track(new THREE.BoxGeometry(0.24, 0.32, 0.03)), track(new THREE.MeshStandardMaterial({ color: 0xeae4d6, roughness: 0.8 })));
      prop.position.set(0, -0.42, 0.18);
      prop.rotation.x = -0.6;
    }

    const built = createAfricanCitizen(track, skin, cloth, accent, hairMat, prop, 0.96 + (idx % 3) * 0.05);
    const baseY = greatZimbabweHeightAt(x, z);
    built.group.position.set(x, baseY, z);
    built.group.rotation.y = facingAngle;
    parent.add(built.group);

    citizens.push({
      ...built,
      role,
      basePos: new THREE.Vector3(x, baseY, z),
      walkRadius,
      walkSpeed: 0.45 + (idx % 4) * 0.12,
      phase: idx * 1.37,
      facingAngle,
      eraMin,
      carriedProp: prop,
    });
  };

  // Medieval Valley & Enclosure Walkers, Traders & Artisans (22 characters)
  const medievalCitizens: Array<[number, number, AnimatedCitizen['role'], number, number]> = [
    // Inside Great Enclosure & Plaza
    [-3.5, 6.2, 'walker', 2.8, 0.4],
    [2.4, 7.8, 'walker', 2.2, 2.2],
    [-6.2, 1.5, 'gathering', 0.0, 0.8],
    [-4.8, 2.2, 'gathering', 0.0, -1.8],
    // Valley Market & Residential Plaza (Seq 01 & Seq 04)
    [-8.2, 18.2, 'trader', 0.6, 0.4],
    [-6.6, 18.8, 'trader', 0.5, -2.4],
    [-2.4, 19.2, 'artisan', 0.0, 0.2],
    [-1.2, 19.6, 'walker', 3.4, 1.4],
    [2.8, 18.4, 'trader', 0.5, -0.6],
    [4.4, 18.8, 'walker', 3.0, -1.5],
    [-10.8, 15.8, 'artisan', 0.0, 0.7],
    [-5.4, 21.8, 'walker', 2.8, 0.1],
    [0.8, 22.4, 'walker', 3.2, 2.6],
    [-12.4, 21.0, 'walker', 3.5, 0.8],
    // Farmers near sorghum crops (Seq 02)
    [-23.5, -13.5, 'farmer', 1.8, 0.5],
    [-21.2, -15.2, 'farmer', 1.6, -1.2],
    // Dry-stone Builders at Construction Site (Seq 03)
    [buildSiteX - 1.5, buildSiteZ - 1.4, 'builder', 0.0, 3.0],
    [buildSiteX + 0.6, buildSiteZ - 1.3, 'builder', 0.0, 3.1],
    [buildSiteX + 1.8, buildSiteZ - 0.8, 'builder', 0.0, -2.6],
    [buildSiteX - 0.5, buildSiteZ + 0.9, 'builder', 1.4, 3.1],
    // Goldsmith & Traders at Gold Courtyard (Seq 05)
    [goldX - 0.5, goldZ - 0.4, 'artisan', 0.0, 1.4],
    [goldX + 1.2, goldZ + 0.4, 'trader', 0.0, -1.6],
    // Hill Complex courtyard gathering (Seq 06)
    [-4.5, -36.5, 'gathering', 0.0, 0.4],
    [-2.8, -36.2, 'gathering', 0.0, -0.7],
  ];

  medievalCitizens.forEach(([cx, cz, role, wr, fa], i) => {
    spawnCitizen(medievalLifeGroup, cx, cz, role, wr, fa, 1, i);
  });

  // Modern-day Field Archaeologists & Monument Visitors (Sequence 08 present day)
  const modernVisitorsGroup = new THREE.Group();
  cityStage.add(modernVisitorsGroup);
  const modernPeople: Array<[number, number, number]> = [
    [13.5, 16.5, -2.2],
    [15.2, 15.6, -2.6],
    [6.4, 15.2, -0.4],
    [-3.2, 19.8, 2.9],
  ];
  modernPeople.forEach(([mx, mz, fa], i) => {
    spawnCitizen(modernVisitorsGroup, mx, mz, 'archaeologist', i >= 2 ? 1.8 : 0.0, fa, 0, 40 + i);
  });

  // ---------------------------------------------------------------------------
  // 9. SANGA CATTLE HERD (Grazing in Valley Pastures — Seq 02, 04, 07)
  // ---------------------------------------------------------------------------
  const cattleCoats = [0x6e3a20, 0x3b281e, 0xa87a4e, 0x8a512d].map(hex =>
    track(new THREE.MeshStandardMaterial({ color: hex, roughness: 0.88 })),
  );
  const hornMat = track(new THREE.MeshStandardMaterial({ color: 0xe6dcc4, roughness: 0.62 }));
  const cattle: AnimatedCattle[] = [];
  const cattleCoords: Array<[number, number, number]> = [
    [-24, -6, 0.4],
    [-21, -8, 1.3],
    [-26, -3, -0.7],
    [22, 14, -2.1],
    [25, 11, -1.5],
    [-16, 25, 0.6],
  ];
  cattleCoords.forEach(([cx, cz, fa], idx) => {
    const built = createSangaCattle(track, cattleCoats[idx % cattleCoats.length], hornMat);
    const cy = greatZimbabweHeightAt(cx, cz);
    built.group.position.set(cx, cy, cz);
    built.group.rotation.y = fa;
    medievalLifeGroup.add(built.group);
    cattle.push({
      ...built,
      basePos: new THREE.Vector3(cx, cy, cz),
      phase: idx * 1.4,
      facingAngle: fa,
    });
  });

  // ---------------------------------------------------------------------------
  // 10. INDIGENOUS HIGHVELD MSASA WOODLAND, SAVANNA GRASS TUFTS & GRANITE ROCKS
  // ---------------------------------------------------------------------------
  const barkMat = track(new THREE.MeshStandardMaterial({ color: 0x4f3e30, roughness: 0.95 }));
  const foliageMats = [0x889958, 0x7a8e4c, 0x998e52, 0x6f8446].map(hex =>
    track(
      new THREE.MeshStandardMaterial({
        color: hex,
        map: msasaFoliageTex.map,
        bumpMap: msasaFoliageTex.bumpMap,
        bumpScale: 0.22,
        roughness: 0.91,
        metalness: 0.01,
      }),
    ),
  );

  const treeSpots: Array<[number, number, number]> = [
    [-34, 18, 1.2],
    [-32, -12, 1.15],
    [-29, -28, 1.3],
    [-20, -34, 1.05],
    [20, -32, 1.25],
    [32, -18, 1.3],
    [34, 6, 1.2],
    [31, 22, 1.15],
    [18, 30, 1.1],
    [-14, 33, 1.25],
    [-28, 28, 1.2],
    [28, -28, 1.1],
    [-38, 4, 1.35],
    [39, -6, 1.3],
    [-2, -55, 1.2],
    [14, -50, 1.15],
    [-24, -44, 1.1],
    [24, 34, 1.2],
    // Distant Highveld woodland belt framing the valley & kopje ridges
    [-46, -24, 1.4],
    [-52, -6, 1.35],
    [-48, 22, 1.45],
    [-36, -46, 1.3],
    [38, -42, 1.4],
    [48, -26, 1.45],
    [52, 2, 1.35],
    [46, 28, 1.4],
    [26, -54, 1.3],
    [-18, -58, 1.35],
    [6, -62, 1.4],
    [-42, 38, 1.35],
    [4, 46, 1.3],
    [36, 44, 1.35],
  ];
  treeSpots.forEach(([tx, tz, sc], idx) => {
    const tree = createHighveldTree(track, barkMat, foliageMats[idx % foliageMats.length], 500 + idx * 19, sc);
    tree.position.set(tx, greatZimbabweHeightAt(tx, tz) - 0.12, tz);
    cityStage.add(tree);
  });

  // 340 Instanced Low Organic Savanna Scrub Bushes (textured foliage clusters, zero geometric cones!)
  const bushGeo = track(new THREE.IcosahedronGeometry(0.62, 1));
  const bPos = bushGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < bPos.count; i++) {
    const bx = bPos.getX(i);
    const by = bPos.getY(i);
    const bz = bPos.getZ(i);
    const w = 1.0 + 0.22 * Math.sin(bx * 5.2 + bz * 4.1);
    bPos.setXYZ(i, bx * w, by * 0.42 + 0.14, bz * w);
  }
  bushGeo.computeVertexNormals();
  const bushMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x7e8a4a,
      map: msasaFoliageTex.map,
      bumpMap: msasaFoliageTex.bumpMap,
      bumpScale: 0.18,
      roughness: 0.94,
    }),
  );
  const tuftCount = 340;
  const tuftInst = new THREE.InstancedMesh(bushGeo, bushMat, tuftCount);
  tuftInst.castShadow = true;
  tuftInst.receiveShadow = true;
  const dummy = new THREE.Object3D();
  const tuftColor = new THREE.Color();
  let placedTufts = 0;
  for (let attempt = 0; attempt < 1600 && placedTufts < tuftCount; attempt++) {
    const ang = rand() * Math.PI * 2;
    const rad = 20.5 + Math.pow(rand(), 0.72) * 58;
    const gx = Math.cos(ang) * rad;
    const gz = 4 + Math.sin(ang) * rad;
    const inEnc = Math.hypot(gx / 18.0, (gz - 4) / 15.0) < 1.05;
    const inPlaza = Math.hypot(gx + 4, gz - 19) < 10.5;
    if (inEnc || inPlaza) continue;
    // Avoid spawning directly inside any hut footprint
    let hitsHut = false;
    for (const hs of hutSpecs) {
      if (Math.hypot(gx - hs.x, gz - hs.z) < hs.r + 1.8) {
        hitsHut = true;
        break;
      }
    }
    if (hitsHut) continue;
    const gy = greatZimbabweHeightAt(gx, gz);
    dummy.position.set(gx, gy - 0.02, gz);
    dummy.rotation.set(0, rand() * Math.PI * 2, 0);
    const s = 0.65 + rand() * 1.15;
    dummy.scale.set(s * (0.9 + rand() * 0.45), s * (0.7 + rand() * 0.45), s * (0.9 + rand() * 0.45));
    dummy.updateMatrix();
    tuftInst.setMatrixAt(placedTufts, dummy.matrix);
    tuftColor.setHSL(0.16 + rand() * 0.07, 0.24 + rand() * 0.14, 0.34 + rand() * 0.14);
    tuftInst.setColorAt(placedTufts, tuftColor);
    placedTufts++;
  }
  tuftInst.count = placedTufts;
  tuftInst.instanceMatrix.needsUpdate = true;
  if (tuftInst.instanceColor) tuftInst.instanceColor.needsUpdate = true;
  cityStage.add(tuftInst);

  // 85 Instanced Weathered Field Granite Rocks nestled naturally on kopje slopes & outer ridges
  const fieldRockGeo = createSculptedGraniteBoulderGeo(track, 909);
  const rockCount = 85;
  const rockInst = new THREE.InstancedMesh(fieldRockGeo, boulderMat, rockCount);
  rockInst.castShadow = true;
  rockInst.receiveShadow = true;
  let placedRocks = 0;
  for (let attempt = 0; attempt < 500 && placedRocks < rockCount; attempt++) {
    const ang = rand() * Math.PI * 2;
    const rad = 30.0 + rand() * 48;
    const rx = Math.cos(ang) * rad;
    const rz = -6 + Math.sin(ang) * rad;
    let hitsHut = false;
    for (const hs of hutSpecs) {
      if (Math.hypot(rx - hs.x, rz - hs.z) < hs.r + 3.2) {
        hitsHut = true;
        break;
      }
    }
    if (hitsHut) continue;
    const ry = greatZimbabweHeightAt(rx, rz);
    const rs = 0.45 + Math.pow(rand(), 1.8) * 1.15;
    dummy.position.set(rx, ry + rs * 0.04, rz);
    dummy.rotation.set(rand() * 0.25, rand() * Math.PI * 2, rand() * 0.25);
    dummy.scale.set(rs * (1.0 + rand() * 0.45), rs * (0.48 + rand() * 0.28), rs * (0.9 + rand() * 0.4));
    dummy.updateMatrix();
    rockInst.setMatrixAt(placedRocks, dummy.matrix);
    placedRocks++;
  }
  rockInst.count = placedRocks;
  rockInst.instanceMatrix.needsUpdate = true;
  cityStage.add(rockInst);

  // High-soaring African eagles / swifts circling over the Hill Complex & Great Enclosure
  const birdMat = track(new THREE.MeshStandardMaterial({ color: 0x26211c, roughness: 0.78 }));
  const flyingBirds: GreatZimbabweWorldBundle['flyingBirds'] = [];
  for (let b = 0; b < 7; b++) {
    const bg = new THREE.Group();
    const body = new THREE.Mesh(track(new THREE.ConeGeometry(0.12, 0.56, 6)), birdMat);
    body.rotation.x = Math.PI / 2;
    bg.add(body);
    const wingGeo = track(new THREE.BoxGeometry(0.75, 0.04, 0.24));
    const lw = new THREE.Group();
    const lwm = new THREE.Mesh(wingGeo, birdMat);
    lwm.position.x = -0.37;
    lw.add(lwm);
    const rw = new THREE.Group();
    const rwm = new THREE.Mesh(wingGeo, birdMat);
    rwm.position.x = 0.37;
    rw.add(rwm);
    bg.add(lw, rw);
    cityStage.add(bg);
    flyingBirds.push({
      group: bg,
      leftWing: lw,
      rightWing: rw,
      radius: 16 + (b % 4) * 7.5,
      height: 16 + (b % 3) * 4.5,
      speed: 0.22 + (b % 3) * 0.06,
      phase: b * 0.95,
      center: new THREE.Vector3(0, 0, b % 2 === 0 ? 2 : -26),
    });
  }

  // ---------------------------------------------------------------------------
  // 11. BUILD STAGE 3 (TRADE RELIEF MAP) & STAGE 4 (ZIMBABWE BIRD SHRINE)
  // ---------------------------------------------------------------------------
  const { mapStage, mapUniforms, dhows, tradeBeaconMaterials, shiftBeaconMaterials } =
    buildSouthernAfricaTradeMap(track);
  mapStage.visible = false;
  root.add(mapStage);

  const { birdStage, zimbabweBirdGroup, birdDustPoints } = buildZimbabweBirdStage(
    track,
    graniteWallMat,
    soapstoneMat,
    darkSoapstoneMat,
    goldMat,
    boulderMat,
    dustTex,
  );
  birdStage.visible = false;
  root.add(birdStage);

  return {
    root,
    cityStage,
    mapStage,
    birdStage,
    terrainUniforms,
    skyUniforms,
    mapUniforms,
    graniteWallMat,
    graniteChevronMat,
    graniteRuinedCapMat,
    medievalLifeGroup,
    marketStallsGroup,
    earlySettlementGroup,
    constructionCrewGroup,
    goldsmithCourtyardGroup,
    modernVisitorsGroup,
    conicalTowerGroup,
    greatEnclosureGroup,
    hillComplexGroup,
    valleyWallsGroup,
    tradeBeaconMaterials,
    shiftBeaconMaterials,
    forgeGlowLight,
    forgeEmbersMat,
    huts,
    citizens,
    cattle,
    smokePuffs,
    dhows,
    flyingBirds,
    zimbabweBirdGroup,
    birdDustPoints,
    liftingBlockMesh,
  };
}
