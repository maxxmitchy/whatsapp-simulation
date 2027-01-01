import * as THREE from 'three';

export type SeaTrackFn = <T extends THREE.BufferGeometry | THREE.Material | THREE.Texture>(resource: T) => T;

export interface BasinStageRig {
  group: THREE.Group;
  waterMesh: THREE.Mesh;
  waterMat: THREE.MeshPhysicalMaterial;
  waterBasePos: Float32Array;
  saltCrustMesh: THREE.Mesh;
  saltCrustMat: THREE.MeshStandardMaterial;
  saltCrystals: THREE.InstancedMesh;
  saltCrystalData: Array<{ x: number; y: number; z: number; sx: number; sy: number; sz: number; ry: number }>;
  evapMist: THREE.InstancedMesh;
  evapMistData: Array<{ x: number; z: number; phase: number; speed: number; scale: number }>;
  scientificGroup: THREE.Group;
  inflowArrows: THREE.Mesh[];
  inflowArrowCurves: THREE.CatmullRomCurve3[];
  tectonicArrows: THREE.Group[];
  basinRimGlow: THREE.LineLoop;
  basinRimMat: THREE.LineBasicMaterial;
  gibraltarBridge: THREE.Mesh;
}

export interface CutawayStageRig {
  group: THREE.Group;
  waterTop: THREE.Mesh;
  waterTopBase: Float32Array;
  haliteCrystals: THREE.InstancedMesh;
  strataGroups: THREE.Mesh[];
  sliceRevealLight: THREE.PointLight;
  sedimentMotes: THREE.InstancedMesh;
  sedimentMoteData: Array<{ x: number; y: number; z: number; phase: number }>;
}

export interface CascadeStageRig {
  group: THREE.Group;
  atlanticWater: THREE.Mesh;
  cascadeSheet: THREE.Mesh;
  cascadeBasePos: Float32Array;
  cascadeMat: THREE.MeshStandardMaterial;
  medFloodWater: THREE.Mesh;
  medFloodBasePos: Float32Array;
  sprayParticles: THREE.InstancedMesh;
  sprayData: Array<{ u: number; lateral: number; speed: number; scale: number; phase: number }>;
}

export interface UnderwaterStageRig {
  group: THREE.Group;
  causticPlane: THREE.Mesh;
  causticMat: THREE.MeshBasicMaterial;
  godRays: THREE.Mesh[];
  fishSchool: THREE.InstancedMesh;
  fishData: Array<{
    baseX: number;
    baseY: number;
    baseZ: number;
    speed: number;
    phase: number;
    scale: number;
    orbitR: number;
  }>;
  seagrass: THREE.InstancedMesh;
  seagrassData: Array<{ x: number; y: number; z: number; h: number; ry: number; phase: number }>;
  bubbles: THREE.InstancedMesh;
  bubbleData: Array<{ x: number; y: number; z: number; speed: number; scale: number; phase: number }>;
}

export interface FieldEvidenceRig {
  group: THREE.Group;
  geologistA: {
    root: THREE.Group;
    head: THREE.Group;
    rightArm: THREE.Group;
    leftArm: THREE.Group;
  };
  geologistB: {
    root: THREE.Group;
    head: THREE.Group;
    rightArm: THREE.Group;
    leftArm: THREE.Group;
  };
  seleniteCrystals: THREE.InstancedMesh;
  coreTrayGroup: THREE.Group;
  dustMotes: THREE.InstancedMesh;
  dustData: Array<{ x: number; y: number; z: number; speed: number; phase: number }>;
}

export interface OrbitalEarthRig {
  group: THREE.Group;
  earthMesh: THREE.Mesh;
  cloudsMesh: THREE.Mesh;
  atmosphereMesh: THREE.Mesh;
  basinPulseMesh: THREE.Mesh;
  basinPulseMat: THREE.MeshBasicMaterial;
  stars: THREE.Points;
}

export interface SeaThatVanishedFilmRig {
  scene: THREE.Scene;
  skyDome: THREE.Mesh;
  skyMat: THREE.ShaderMaterial;
  sunLight: THREE.DirectionalLight;
  fillLight: THREE.DirectionalLight;
  hemiLight: THREE.HemisphereLight;
  basin: BasinStageRig;
  cutaway: CutawayStageRig;
  cascade: CascadeStageRig;
  underwater: UnderwaterStageRig;
  fieldEvidence: FieldEvidenceRig;
  orbital: OrbitalEarthRig;
}

// Deterministic PRNG for procedural geology, salt crystals, fish & vegetation
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function smoothstep(e0: number, e1: number, x: number): number {
  const t = clamp((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
}

// Smooth 2D value noise for realistic terrain ridges & rock strata
function hash2(ix: number, iz: number): number {
  const n = Math.sin(ix * 127.1 + iz * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

function noise2D(x: number, z: number): number {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uz = fz * fz * (3 - 2 * fz);
  const a = hash2(ix, iz);
  const b = hash2(ix + 1, iz);
  const c = hash2(ix, iz + 1);
  const d = hash2(ix + 1, iz + 1);
  return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
}

function fbm(x: number, z: number, octaves = 4): number {
  let value = 0;
  let amp = 0.5;
  let freq = 1;
  for (let i = 0; i < octaves; i++) {
    value += amp * noise2D(x * freq, z * freq);
    freq *= 2.04;
    amp *= 0.48;
  }
  return value;
}

// Point-in-polygon helper for accurate Mediterranean geographic land/sea mask
type LonLat = readonly [number, number];

function pointInPolygon(lon: number, lat: number, poly: readonly LonLat[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i][0];
    const yi = poly[i][1];
    const xj = poly[j][0];
    const yj = poly[j][1];
    const intersect = yi > lat !== yj > lat && lon < ((xj - xi) * (lat - yi)) / (yj - yi + 1e-9) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function distToSegment(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
  const dx = bx - ax;
  const dy = by - ay;
  const l2 = dx * dx + dy * dy;
  if (l2 === 0) return Math.hypot(px - ax, py - ay);
  const t = clamp(((px - ax) * dx + (py - ay) * dy) / l2, 0, 1);
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

function signedDistPolygon(lon: number, lat: number, poly: readonly LonLat[]): number {
  let minD = 999;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const d = distToSegment(lon, lat, poly[j][0], poly[j][1], poly[i][0], poly[i][1]);
    if (d < minD) minD = d;
  }
  return pointInPolygon(lon, lat, poly) ? minD : -minD;
}

// Geographically recognizable Mediterranean basin landmasses (lon -11..38, lat 28..48)
const EUROPE_MAIN: readonly LonLat[] = [
  [-12, 49], [-10, 43.2], [-9.2, 38.7], [-8.8, 37.0], [-6.2, 36.4], [-5.5, 36.05], // Iberia + Gibraltar N
  [-3.8, 36.7], [-1.8, 37.1], [0.2, 38.8], [1.8, 41.2], [3.2, 42.4], // Spain Mediterranean coast
  [4.8, 43.4], [7.2, 43.7], [8.8, 44.4], [10.3, 43.8], [11.9, 42.1], [13.8, 40.9], // France & West Italy
  [15.8, 38.1], [16.6, 38.9], [18.4, 40.1], [16.1, 41.9], [13.8, 43.5], [12.3, 45.4], // Italy boot & Adriatic
  [13.6, 45.6], [15.4, 43.8], [18.2, 42.5], [19.6, 40.5], [21.3, 37.4], [22.8, 36.6], // Dalmatia & Greece
  [23.8, 38.0], [23.0, 40.5], [26.2, 40.7], [29.0, 41.2], [36.0, 41.4], // Aegean & Black Sea south
  [41.0, 41.0], [41.0, 49.0],
];

const ANATOLIA_LEVANT: readonly LonLat[] = [
  [26.2, 40.2], [27.0, 38.3], [27.8, 36.7], [30.6, 36.6], [33.8, 36.1], [36.0, 36.8], // West & South Anatolia
  [35.8, 35.1], [35.1, 33.1], [34.4, 31.3], [32.4, 31.1], [33.2, 28.0], [41.0, 28.0], [41.0, 41.5], [29.0, 41.3],
];

const NORTH_AFRICA: readonly LonLat[] = [
  [-12.0, 27.0], [-12.0, 33.6], [-9.2, 33.5], [-6.2, 35.3], [-5.4, 35.82], // Morocco Atlantic + Gibraltar S
  [-3.2, 35.2], [-0.8, 35.7], [2.5, 36.7], [6.8, 37.0], [9.6, 37.2], [11.0, 36.9], // Algeria & Tunisia north
  [10.8, 34.4], [11.6, 33.1], [15.1, 32.1], [19.4, 30.8], [20.5, 32.6], [23.2, 32.5], // Gulf of Sidra & Cyrenaica
  [26.8, 31.5], [29.9, 31.2], [31.5, 31.5], [32.6, 31.1], [33.4, 27.0],
];

const ISLANDS: readonly (readonly LonLat[])[] = [
  // Sicily
  [[12.5, 38.0], [15.6, 38.2], [15.1, 36.7], [13.5, 37.2]],
  // Sardinia
  [[8.3, 41.2], [9.8, 41.1], [9.6, 39.0], [8.4, 39.1]],
  // Corsica
  [[8.6, 42.9], [9.5, 42.8], [9.3, 41.4], [8.7, 41.5]],
  // Crete
  [[23.6, 35.5], [26.2, 35.3], [26.0, 35.0], [23.6, 35.15]],
  // Cyprus
  [[32.3, 35.1], [34.4, 35.5], [33.9, 34.7], [32.4, 34.7]],
  // Mallorca
  [[2.4, 39.9], [3.4, 39.7], [3.1, 39.3], [2.4, 39.5]],
];

/**
 * Computes realistic elevation (meters scaled into scene units: sea level = 0,
 * deep abyssal basin = -1.85, mountain belts up to +2.3) for any lon/lat in the Mediterranean.
 */
export function sampleMediterraneanElevation(lon: number, lat: number): {
  elev: number;
  isLand: boolean;
  isAtlantic: boolean;
  coastDist: number;
} {
  // Subtle fractal coastline micro-detail so coastlines look organic & geological (never straight polygon edges!)
  const coastJitter = (fbm(lon * 1.15 + 3.7, lat * 1.15 + 9.2, 3) - 0.5) * 0.42;
  const fineJitter = (fbm(lon * 2.8 + 14.1, lat * 2.8 + 5.4, 2) - 0.5) * 0.14;

  let maxLandSigned = Math.max(
    signedDistPolygon(lon, lat, EUROPE_MAIN),
    signedDistPolygon(lon, lat, ANATOLIA_LEVANT),
    signedDistPolygon(lon, lat, NORTH_AFRICA),
  );
  for (const isl of ISLANDS) {
    maxLandSigned = Math.max(maxLandSigned, signedDistPolygon(lon, lat, isl));
  }

  // Carve crisp Strait of Gibraltar channel (~lon -6.0..-5.1, lat 35.85..36.05)
  const gibraltarBand =
    smoothstep(-6.7, -5.75, lon) *
    (1 - smoothstep(-5.15, -4.3, lon)) *
    Math.exp(-Math.pow((lat - 35.93) / 0.28, 2));
  if (gibraltarBand > 0.32) {
    maxLandSigned = Math.min(maxLandSigned, -0.45 * gibraltarBand);
  }

  const organicSigned = maxLandSigned + (coastJitter + fineJitter) * (1 - gibraltarBand * 0.85);
  const isAtlantic = lon < -5.85;
  const isLand = organicSigned >= 0;

  const n1 = fbm(lon * 0.32 + 5.1, lat * 0.32 + 2.3, 4);
  const n2 = fbm(lon * 0.95 + 12.4, lat * 0.95 + 9.2, 3);
  const ridge = 1 - Math.abs(fbm(lon * 0.68 + 1.9, lat * 0.68 + 7.3, 3) * 2 - 1);

  // Smooth continuous transition right across the shoreline (zero sawtooth cliff jumps!)
  const landBlend = smoothstep(-0.32, 0.32, organicSigned);

  // Land elevation — realistic elongated mountain belts (Alps arc, Atlas chain, Betics, Apennines, Taurus)
  const inland = smoothstep(0.0, 2.3, Math.max(0, organicSigned));
  const alpsArcLat = 45.6 + Math.sin(clamp((lon - 5.5) / 9.5, 0, Math.PI)) * 1.1;
  const alpsBoost =
    smoothstep(4.5, 7.2, lon) *
    (1 - smoothstep(13.5, 16.5, lon)) *
    Math.exp(-Math.pow((lat - alpsArcLat) / 1.15, 2)) *
    (0.68 + ridge * 0.62);
  const atlasBoost = Math.exp(-Math.pow((lon + 3.5) / 5.5, 2) - Math.pow((lat - 33.4) / 1.4, 2)) * (0.62 + ridge * 0.45);
  const beticBoost = Math.exp(-Math.pow((lon + 3.6) / 2.4, 2) - Math.pow((lat - 37.3) / 0.9, 2)) * (0.48 + ridge * 0.34);
  const apennineBoost = Math.exp(-Math.pow((lon - 13.5) / 1.8, 2) - Math.pow((lat - 42.3) / 2.6, 2)) * (0.48 + ridge * 0.34);
  const taurusBoost = Math.exp(-Math.pow((lon - 32.5) / 4.5, 2) - Math.pow((lat - 37.6) / 1.2, 2)) * (0.58 + ridge * 0.42);
  const landElev =
    0.04 +
    inland * (0.28 + n1 * 0.56 + ridge * 0.28) +
    (n2 - 0.48) * 0.2 * inland +
    alpsBoost +
    atlasBoost +
    beticBoost +
    apennineBoost +
    taurusBoost;

  // Seafloor bathymetry
  const seaDepthFactor = smoothstep(0.0, 2.5, Math.max(0, -organicSigned));
  const sicilySill = Math.exp(-Math.pow((lon - 12.2) / 2.4, 2) - Math.pow((lat - 37.0) / 1.8, 2));
  const westBasin = Math.exp(-Math.pow((lon - 4.8) / 5.4, 2) - Math.pow((lat - 39.2) / 2.4, 2));
  const eastBasin = Math.exp(-Math.pow((lon - 20.5) / 7.2, 2) - Math.pow((lat - 34.8) / 2.6, 2));
  const gibraltarSill = Math.exp(-Math.pow((lon + 5.5) / 1.4, 2) - Math.pow((lat - 35.95) / 0.9, 2));

  let depth = 0.08 + seaDepthFactor * (0.88 + westBasin * 0.62 + eastBasin * 0.74);
  depth *= 1 - sicilySill * 0.48;
  depth *= 1 - gibraltarSill * 0.74;
  if (isAtlantic) {
    depth = 0.4 + smoothstep(-5.85, -10.5, lon) * 1.15;
  }
  depth += (n2 - 0.5) * 0.12;
  const seaElev = -clamp(depth, 0.04, 1.82);

  const elev = seaElev * (1 - landBlend) + landElev * landBlend;
  return { elev, isLand, isAtlantic, coastDist: organicSigned };
}

export function lonLatToBasinXZ(lon: number, lat: number): { x: number; z: number } {
  // Maps lon [-11..38] -> x [-24..24], lat [28..48] -> z [12..-12]
  const u = (lon - -11) / (38 - -11);
  const v = (lat - 28) / (48 - 28);
  return {
    x: (u - 0.5) * 48,
    z: (0.5 - v) * 24,
  };
}

function createSkyDomeShader(track: SeaTrackFn): { mesh: THREE.Mesh; mat: THREE.ShaderMaterial } {
  const mat = track(
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        uZenith: { value: new THREE.Color('#1c4678') },
        uHorizon: { value: new THREE.Color('#9ec4df') },
        uGround: { value: new THREE.Color('#162c44') },
        uSunDir: { value: new THREE.Vector3(0.45, 0.42, -0.78).normalize() },
        uSunColor: { value: new THREE.Color('#fff1d4') },
        uSunGlow: { value: 0.35 },
      },
      vertexShader: `
        varying vec3 vWorldDir;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldDir = normalize(position);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 uZenith;
        uniform vec3 uHorizon;
        uniform vec3 uGround;
        uniform vec3 uSunDir;
        uniform vec3 uSunColor;
        uniform float uSunGlow;
        varying vec3 vWorldDir;
        void main() {
          vec3 d = normalize(vWorldDir);
          float h = d.y;
          vec3 col = h >= 0.0
            ? mix(uHorizon, uZenith, pow(clamp(h, 0.0, 1.0), 0.58))
            : mix(uHorizon, uGround, pow(clamp(-h, 0.0, 1.0), 0.45));
          float sunAmt = max(dot(d, normalize(uSunDir)), 0.0);
          col += uSunColor * pow(sunAmt, 24.0) * (0.28 * uSunGlow);
          col += uSunColor * pow(sunAmt, 180.0) * (0.45 * uSunGlow);
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    }),
  );
  const geo = track(new THREE.SphereGeometry(95, 40, 28));
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'documentary-sky-dome';
  return { mesh, mat };
}

function createMediterraneanTextures(track: SeaTrackFn): {
  albedo: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
} {
  const w = 1024;
  const h = 512;
  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = w;
  albedoCanvas.height = h;
  const aCtx = albedoCanvas.getContext('2d')!;
  const aImg = aCtx.createImageData(w, h);
  const aData = aImg.data;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = w;
  bumpCanvas.height = h;
  const bCtx = bumpCanvas.getContext('2d')!;
  const bImg = bCtx.createImageData(w, h);
  const bData = bImg.data;

  for (let py = 0; py < h; py++) {
    const v = 1 - py / (h - 1);
    const lat = 28 + v * 20;
    for (let px = 0; px < w; px++) {
      const u = px / (w - 1);
      const lon = -11 + u * 49;
      const sample = sampleMediterraneanElevation(lon, lat);

      // Multi-scale satellite geology detail (erosion ridges, scrub vegetation grain, desert dune ripples)
      const nMed = fbm(lon * 0.85 + 3.1, lat * 0.85 + 1.7, 4);
      const nFine = fbm(lon * 3.4 + 19.3, lat * 3.4 + 7.8, 3);
      const ridgeMicro = 1 - Math.abs(fbm(lon * 1.9 + 6.2, lat * 1.9 + 11.4, 3) * 2 - 1);
      const duneWave = Math.sin(lon * 5.2 + lat * 2.1 + nMed * 4.5) * 0.5 + 0.5;

      let r = 0;
      let g = 0;
      let b = 0;
      let bumpVal = 128;

      if (sample.elev > -0.02) {
        const aridity = smoothstep(38.8, 32.2, lat) * (lon > -7.5 ? 1 : 0.45);
        const highland = smoothstep(0.45, 1.75, sample.elev);
        const snow = smoothstep(1.55, 2.05, sample.elev) * smoothstep(42.5, 45.2, lat);

        // Realistic dark olive-maquis / forest Mediterranean vegetation + warm karst limestone
        let lr = 66 + nMed * 36 + (nFine - 0.5) * 28;
        let lg = 78 + nMed * 32 + (nFine - 0.5) * 24;
        let lb = 50 + nMed * 22 + (nFine - 0.5) * 18;

        // Exposed calcareous rocky slopes on ridges
        const rockPatch = smoothstep(0.54, 0.82, ridgeMicro) * (0.4 + highland * 0.6);
        lr = lr * (1 - rockPatch) + (132 + nFine * 28) * rockPatch;
        lg = lg * (1 - rockPatch) + (122 + nFine * 24) * rockPatch;
        lb = lb * (1 - rockPatch) + (104 + nFine * 22) * rockPatch;

        // Sahara & North African ochre sandstone with subtle dune ripples
        const saharaR = 166 + nMed * 32 + duneWave * 16 + (nFine - 0.5) * 22;
        const saharaG = 134 + nMed * 26 + duneWave * 12 + (nFine - 0.5) * 18;
        const saharaB = 92 + nMed * 20 + duneWave * 8 + (nFine - 0.5) * 14;
        lr = lr * (1 - aridity) + saharaR * aridity;
        lg = lg * (1 - aridity) + saharaG * aridity;
        lb = lb * (1 - aridity) + saharaB * aridity;

        // Alpine / Atlas dark mountain granite shadows + restrained snow peaks
        lr = lr * (1 - highland * 0.48) + (102 + ridgeMicro * 36) * (highland * 0.48);
        lg = lg * (1 - highland * 0.48) + (96 + ridgeMicro * 34) * (highland * 0.48);
        lb = lb * (1 - highland * 0.48) + (88 + ridgeMicro * 32) * (highland * 0.48);

        lr = lr * (1 - snow) + 210 * snow;
        lg = lg * (1 - snow) + 214 * snow;
        lb = lb * (1 - snow) + 218 * snow;

        // Natural sun-warmed coastal cliffs & beach rim
        const coast = 1 - smoothstep(0.0, 0.36, Math.max(0, sample.coastDist));
        lr = lr * (1 - coast * 0.42) + (176 + nFine * 18) * (coast * 0.42);
        lg = lg * (1 - coast * 0.42) + (160 + nFine * 16) * (coast * 0.42);
        lb = lb * (1 - coast * 0.42) + (130 + nFine * 14) * (coast * 0.42);

        r = lr;
        g = lg;
        b = lb;
        bumpVal = 110 + ridgeMicro * 95 + (nFine - 0.5) * 55 + aridity * duneWave * 28;
      } else {
        // Submarine bathymetry / exposed Miocene evaporite basin floor
        const depthT = clamp(-sample.elev / 1.7, 0, 1);
        const saltTex = fbm(lon * 2.4 + 8.4, lat * 2.4 + 4.1, 4);
        const shelfRim = 1 - smoothstep(0.02, 0.48, -sample.elev);
        if (sample.isAtlantic) {
          r = 26 + nMed * 16;
          g = 48 + nMed * 20;
          b = 70 + nMed * 24;
          bumpVal = 100 + nFine * 45;
        } else {
          // Terraced sandstone shelf -> layered mineral cream/buff evaporite plains
          r = 136 + depthT * 46 + shelfRim * 22 + (saltTex - 0.5) * 34;
          g = 128 + depthT * 42 + shelfRim * 18 + (saltTex - 0.5) * 28;
          b = 110 + depthT * 40 + shelfRim * 12 + (saltTex - 0.5) * 24;
          bumpVal = 95 + saltTex * 85 + (nFine - 0.5) * 45;
        }
      }

      const idx = (py * w + px) * 4;
      aData[idx] = clamp(Math.round(r), 0, 228);
      aData[idx + 1] = clamp(Math.round(g), 0, 228);
      aData[idx + 2] = clamp(Math.round(b), 0, 228);
      aData[idx + 3] = 255;

      const bv = clamp(Math.round(bumpVal), 0, 255);
      bData[idx] = bv;
      bData[idx + 1] = bv;
      bData[idx + 2] = bv;
      bData[idx + 3] = 255;
    }
  }

  aCtx.putImageData(aImg, 0, 0);
  bCtx.putImageData(bImg, 0, 0);

  const albedo = track(new THREE.CanvasTexture(albedoCanvas));
  albedo.colorSpace = THREE.SRGBColorSpace;
  albedo.anisotropy = 8;

  const bump = track(new THREE.CanvasTexture(bumpCanvas));
  bump.anisotropy = 8;
  return { albedo, bump };
}

function createOceanWaveBumpTexture(track: SeaTrackFn): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  const d = img.data;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = (x / size) * Math.PI * 2;
      const v = (y / size) * Math.PI * 2;
      const w1 = Math.sin(u * 14 + Math.cos(v * 9) * 1.4) * 0.35;
      const w2 = Math.cos(v * 18 - Math.sin(u * 11) * 1.2) * 0.3;
      const w3 = Math.sin((u + v) * 26) * 0.18 + Math.cos((u * 2 - v) * 32) * 0.12;
      const val = clamp(Math.round(128 + (w1 + w2 + w3) * 120), 0, 255);
      const idx = (y * size + x) * 4;
      d[idx] = val;
      d[idx + 1] = val;
      d[idx + 2] = val;
      d[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = track(new THREE.CanvasTexture(canvas));
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(14, 8);
  tex.anisotropy = 8;
  return tex;
}

function createPolygonalSaltTexture(track: SeaTrackFn): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#c8bea9';
  ctx.fillRect(0, 0, size, size);

  const rand = mulberry32(596001);
  // Rich natural mineral silt & salt crust patches (warm cream, dusty ochre, pale halite)
  for (let i = 0; i < 640; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const rad = 6 + rand() * 32;
    const grad = ctx.createRadialGradient(x, y, 1, x, y, rad);
    grad.addColorStop(0, i % 2 === 0 ? 'rgba(164, 146, 118, 0.28)' : 'rgba(222, 214, 198, 0.26)');
    grad.addColorStop(1, 'rgba(200, 190, 172, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }

  // Organic polygonal halite pressure-ridge cells
  const pts: Array<[number, number]> = [];
  const grid = 10;
  const cell = size / grid;
  for (let gy = 0; gy < grid; gy++) {
    for (let gx = 0; gx < grid; gx++) {
      pts.push([gx * cell + (0.2 + rand() * 0.6) * cell, gy * cell + (0.2 + rand() * 0.6) * cell]);
    }
  }
  ctx.strokeStyle = 'rgba(128, 112, 88, 0.42)';
  ctx.lineWidth = 1.6;
  for (let i = 0; i < pts.length; i++) {
    for (let j = i + 1; j < pts.length; j++) {
      const d = Math.hypot(pts[i][0] - pts[j][0], pts[i][1] - pts[j][1]);
      if (d < cell * 1.42) {
        const mx = (pts[i][0] + pts[j][0]) * 0.5;
        const my = (pts[i][1] + pts[j][1]) * 0.5;
        const nx = -(pts[j][1] - pts[i][1]) * 0.22;
        const ny = (pts[j][0] - pts[i][0]) * 0.22;
        ctx.beginPath();
        ctx.moveTo(mx - nx, my - ny);
        ctx.lineTo(mx + nx, my + ny);
        ctx.stroke();
      }
    }
  }

  const tex = track(new THREE.CanvasTexture(canvas));
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(11, 6);
  tex.anisotropy = 8;
  return tex;
}

// =============================================================================
// 1. MEDITERRANEAN BASIN & PALEOGEOGRAPHIC STAGE (Seq 01, 02, 03, 08a)
// =============================================================================
function buildMediterraneanBasinStage(track: SeaTrackFn): BasinStageRig {
  const group = new THREE.Group();
  group.name = 'mediterranean-basin-stage';

  const segX = 240;
  const segZ = 140;
  const terrainGeo = track(new THREE.PlaneGeometry(48, 24, segX, segZ));
  terrainGeo.rotateX(-Math.PI / 2);
  const posAttr = terrainGeo.attributes.position as THREE.BufferAttribute;

  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const z = posAttr.getZ(i);
    const u = x / 48 + 0.5;
    const v = 0.5 - z / 24;
    const lon = -11 + u * 49;
    const lat = 28 + v * 20;
    const s = sampleMediterraneanElevation(lon, lat);
    posAttr.setY(i, s.elev);
  }
  terrainGeo.computeVertexNormals();

  const { albedo: terrainAlbedo, bump: terrainBump } = createMediterraneanTextures(track);
  const terrainMat = track(
    new THREE.MeshStandardMaterial({
      map: terrainAlbedo,
      bumpMap: terrainBump,
      bumpScale: 0.32,
      roughness: 0.9,
      metalness: 0.02,
      envMapIntensity: 0.34,
    }),
  );
  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.receiveShadow = true;
  terrainMesh.castShadow = true;
  group.add(terrainMesh);

  // Dynamic ocean / brine surface with realistic wind-rippled bumpMap (NO artificial studio hotspot!)
  const waterGeo = track(new THREE.PlaneGeometry(48, 24, 128, 72));
  waterGeo.rotateX(-Math.PI / 2);
  const waterBasePos = new Float32Array((waterGeo.attributes.position as THREE.BufferAttribute).array);
  const waterBump = createOceanWaveBumpTexture(track);
  const waterMat = track(
    new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#0c446b'),
      bumpMap: waterBump,
      bumpScale: 0.085,
      roughness: 0.34,
      metalness: 0.14,
      clearcoat: 0.0,
      transparent: true,
      opacity: 0.92,
      envMapIntensity: 0.32,
    }),
  );
  const waterMesh = new THREE.Mesh(waterGeo, waterMat);
  waterMesh.position.y = 0.0;
  waterMesh.receiveShadow = true;
  group.add(waterMesh);

  // Polygonal halite salt crust sheet nested organically in the basin floor
  const saltTex = createPolygonalSaltTexture(track);
  const saltGeo = track(new THREE.PlaneGeometry(36, 15, 96, 48));
  saltGeo.rotateX(-Math.PI / 2);
  const sPos = saltGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < sPos.count; i++) {
    const x = sPos.getX(i) + 4.5;
    const z = sPos.getZ(i) + 1.0;
    const u = x / 48 + 0.5;
    const v = 0.5 - z / 24;
    const lon = -11 + u * 49;
    const lat = 28 + v * 20;
    const sample = sampleMediterraneanElevation(lon, lat);
    const y = sample.isLand || sample.isAtlantic ? sample.elev - 0.65 : sample.elev + 0.035;
    sPos.setY(i, y);
  }
  saltGeo.computeVertexNormals();
  const saltCrustMat = track(
    new THREE.MeshStandardMaterial({
      map: saltTex,
      bumpMap: saltTex,
      bumpScale: 0.14,
      color: new THREE.Color('#d8cebc'),
      roughness: 0.72,
      metalness: 0.02,
      transparent: true,
      opacity: 0.0,
      envMapIntensity: 0.36,
    }),
  );
  const saltCrustMesh = new THREE.Mesh(saltGeo, saltCrustMat);
  saltCrustMesh.position.set(4.5, 0, 1.0);
  group.add(saltCrustMesh);

  // Low, flat organic evaporite salt-crust mounds (NOT tall geometric pyramids!)
  const rand = mulberry32(596303);
  const crystalGeo = track(new THREE.CylinderGeometry(0.16, 0.24, 0.045, 7));
  const crystalMat = track(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#d5cab6'),
      roughness: 0.68,
      metalness: 0.03,
      envMapIntensity: 0.35,
    }),
  );
  const saltCrystalData: BasinStageRig['saltCrystalData'] = [];
  for (let i = 0; i < 180; i++) {
    const lon = -1.5 + rand() * 28;
    const lat = 33.4 + rand() * 7.8;
    const s = sampleMediterraneanElevation(lon, lat);
    if (s.isLand || s.isAtlantic || s.elev > -0.45) continue;
    const { x, z } = lonLatToBasinXZ(lon, lat);
    saltCrystalData.push({
      x,
      y: s.elev + 0.02,
      z,
      sx: 0.9 + rand() * 2.2,
      sy: 0.4 + rand() * 0.7,
      sz: 0.9 + rand() * 2.2,
      ry: rand() * Math.PI * 2,
    });
  }
  const saltCrystals = new THREE.InstancedMesh(crystalGeo, crystalMat, Math.max(1, saltCrystalData.length));
  saltCrystals.visible = false;
  group.add(saltCrystals);

  // Subtle evaporating moisture / heat-shimmer mist puffs over shrinking brine pools (Seq 03)
  const mistGeo = track(new THREE.PlaneGeometry(1.9, 1.1));
  const mistTexCanvas = document.createElement('canvas');
  mistTexCanvas.width = 128;
  mistTexCanvas.height = 128;
  const mctx = mistTexCanvas.getContext('2d')!;
  const mGrad = mctx.createRadialGradient(64, 64, 6, 64, 64, 60);
  mGrad.addColorStop(0, 'rgba(244, 238, 224, 0.32)');
  mGrad.addColorStop(0.5, 'rgba(232, 224, 206, 0.12)');
  mGrad.addColorStop(1, 'rgba(232, 224, 206, 0)');
  mctx.fillStyle = mGrad;
  mctx.fillRect(0, 0, 128, 128);
  const mistTex = track(new THREE.CanvasTexture(mistTexCanvas));
  const mistMat = track(
    new THREE.MeshBasicMaterial({
      map: mistTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.45,
      side: THREE.DoubleSide,
    }),
  );
  const evapMistData: BasinStageRig['evapMistData'] = [];
  for (let i = 0; i < 64; i++) {
    const lon = -1.5 + rand() * 24;
    const lat = 34.0 + rand() * 6.8;
    const s = sampleMediterraneanElevation(lon, lat);
    if (s.isLand) continue;
    const { x, z } = lonLatToBasinXZ(lon, lat);
    evapMistData.push({ x, z, phase: rand() * Math.PI * 2, speed: 0.25 + rand() * 0.35, scale: 0.8 + rand() * 1.4 });
  }
  const evapMist = new THREE.InstancedMesh(mistGeo, mistMat, Math.max(1, evapMistData.length));
  evapMist.visible = false;
  group.add(evapMist);

  // Uplifting rocky limestone ridge that physically constricts the western gateway in Seq 02
  const sillGeo = track(new THREE.BoxGeometry(1.4, 0.9, 1.8, 12, 6, 12));
  const sillPos = sillGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < sillPos.count; i++) {
    const sx = sillPos.getX(i);
    const sy = sillPos.getY(i);
    const sz = sillPos.getZ(i);
    const ridgeNoise = (fbm(sx * 2.1 + 4, sz * 2.1 + 7, 3) - 0.5) * 0.26;
    sillPos.setY(i, sy + ridgeNoise);
  }
  sillGeo.computeVertexNormals();
  const sillMat = track(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#9a896e'),
      roughness: 0.9,
      metalness: 0.02,
    }),
  );
  const gibraltarBridge = new THREE.Mesh(sillGeo, sillMat);
  const gibXZ = lonLatToBasinXZ(-5.5, 35.93);
  gibraltarBridge.position.set(gibXZ.x, -0.78, gibXZ.z);
  group.add(gibraltarBridge);

  // Scientific Explanation Overlays (Atlantic inflow streams, African-Eurasian tectonic vectors, basin outline)
  const scientificGroup = new THREE.Group();
  scientificGroup.name = 'scientific-map-overlays';
  group.add(scientificGroup);

  // 3 paleogeographic western gateway streamlines (Betic corridor N, Gibraltar central, Rifian corridor S)
  const streamDefs: Array<Array<[number, number]>> = [
    [[-10.2, 37.3], [-7.4, 37.4], [-4.4, 37.2], [-1.2, 37.6], [3.5, 38.6], [8.0, 39.2]],
    [[-10.5, 35.9], [-7.5, 35.92], [-5.5, 35.93], [-2.8, 36.1], [2.2, 37.4], [9.5, 38.1]],
    [[-10.2, 34.4], [-7.2, 34.3], [-4.6, 34.4], [-1.8, 35.1], [2.8, 36.8], [8.8, 37.5]],
  ];

  const inflowArrows: THREE.Mesh[] = [];
  const inflowArrowCurves: THREE.CatmullRomCurve3[] = [];
  const arrowConeGeo = track(new THREE.ConeGeometry(0.18, 0.52, 12));
  arrowConeGeo.rotateX(Math.PI / 2);

  for (let sIdx = 0; sIdx < streamDefs.length; sIdx++) {
    const pts = streamDefs[sIdx].map(([lon, lat]) => {
      const { x, z } = lonLatToBasinXZ(lon, lat);
      return new THREE.Vector3(x, 0.36 + (sIdx === 1 ? 0.06 : 0), z);
    });
    const curve = new THREE.CatmullRomCurve3(pts);
    inflowArrowCurves.push(curve);
    const tubeGeo = track(new THREE.TubeGeometry(curve, 48, sIdx === 1 ? 0.075 : 0.055, 8, false));
    const tubeMat = track(
      new THREE.MeshStandardMaterial({
        color: sIdx === 1 ? '#38bdf8' : '#7dd3fc',
        emissive: sIdx === 1 ? '#0284c7' : '#0369a1',
        emissiveIntensity: 0.72,
        roughness: 0.3,
        transparent: true,
        opacity: 0.85,
      }),
    );
    scientificGroup.add(new THREE.Mesh(tubeGeo, tubeMat));

    for (let k = 0; k < 3; k++) {
      const cone = new THREE.Mesh(arrowConeGeo, tubeMat);
      scientificGroup.add(cone);
      inflowArrows.push(cone);
    }
  }

  // African -> Eurasian northward tectonic convergence arrows (amber-terracotta)
  const tectonicArrows: THREE.Group[] = [];
  const tecMat = track(
    new THREE.MeshStandardMaterial({
      color: '#e67e22',
      emissive: '#9a3412',
      emissiveIntensity: 0.65,
      roughness: 0.4,
    }),
  );
  const tecPositions: Array<[number, number, number]> = [
    [-6.2, 32.8, -0.15],
    [-2.0, 33.4, -0.08],
    [3.2, 33.8, -0.05],
    [9.4, 34.0, -0.12],
    [16.8, 30.6, -0.18],
  ];
  const shaftGeo = track(new THREE.CylinderGeometry(0.08, 0.08, 1.35, 10));
  shaftGeo.rotateX(Math.PI / 2);
  const headGeo = track(new THREE.ConeGeometry(0.24, 0.58, 12));
  headGeo.rotateX(-Math.PI / 2);
  for (const [lon, lat, yaw] of tecPositions) {
    const g = new THREE.Group();
    const shaft = new THREE.Mesh(shaftGeo, tecMat);
    const head = new THREE.Mesh(headGeo, tecMat);
    head.position.z = -0.9;
    g.add(shaft, head);
    const { x, z } = lonLatToBasinXZ(lon, lat);
    g.position.set(x, 0.85, z);
    g.rotation.y = yaw;
    scientificGroup.add(g);
    tectonicArrows.push(g);
  }

  // Subtle luminous basin contour line (highlights the Mediterranean basin footprint in Seq 01 & Seq 08)
  const rimCoords: Array<[number, number]> = [
    [-5.4, 36.0], [-2.0, 36.9], [1.5, 41.1], [6.5, 43.5], [10.0, 44.0], [13.5, 41.2],
    [16.5, 38.6], [20.5, 39.2], [24.2, 37.8], [29.5, 36.6], [35.2, 36.4], [34.5, 31.8],
    [29.5, 31.4], [22.0, 32.6], [15.5, 32.2], [11.0, 36.2], [5.0, 36.9], [-1.0, 35.8],
  ];
  const rimPts = rimCoords.map(([lon, lat]) => {
    const { x, z } = lonLatToBasinXZ(lon, lat);
    return new THREE.Vector3(x, 0.22, z);
  });
  const rimGeo = track(new THREE.BufferGeometry().setFromPoints(rimPts));
  const basinRimMat = track(
    new THREE.LineBasicMaterial({
      color: '#7dd3fc',
      transparent: true,
      opacity: 0.0,
    }),
  );
  const basinRimGlow = new THREE.LineLoop(rimGeo, basinRimMat);
  group.add(basinRimGlow);

  return {
    group,
    waterMesh,
    waterMat,
    waterBasePos,
    saltCrustMesh,
    saltCrustMat,
    saltCrystals,
    saltCrystalData,
    evapMist,
    evapMistData,
    scientificGroup,
    inflowArrows,
    inflowArrowCurves,
    tectonicArrows,
    basinRimGlow,
    basinRimMat,
    gibraltarBridge,
  };
}

// =============================================================================
// 2. GEOLOGICAL 3D STRATIGRAPHIC CUTAWAY STAGE (Seq 04)
// =============================================================================
function createStrataTexture(
  track: SeaTrackFn,
  baseHex: string,
  bandHexA: string,
  bandHexB: string,
  crystalline = false,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 512, 256);

  const rand = mulberry32(baseHex.charCodeAt(1) * 997 + (crystalline ? 77 : 13));
  for (let y = 0; y < 256; y += 4) {
    const wave = Math.sin(y * 0.11) * 0.5 + 0.5;
    ctx.fillStyle = wave > 0.5 ? bandHexA : bandHexB;
    ctx.globalAlpha = 0.22 + rand() * 0.25;
    ctx.fillRect(0, y, 512, 2 + rand() * 4);
  }
  ctx.globalAlpha = 1;

  if (crystalline) {
    for (let i = 0; i < 240; i++) {
      const x = rand() * 512;
      const y = rand() * 256;
      const s = 4 + rand() * 14;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(244, 240, 232, 0.22)' : 'rgba(182, 168, 148, 0.18)';
      ctx.fillRect(x, y, s, s * (0.6 + rand() * 0.8));
    }
  }

  const tex = track(new THREE.CanvasTexture(canvas));
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  return tex;
}

function buildGeologicalCutawayStage(track: SeaTrackFn): CutawayStageRig {
  const group = new THREE.Group();
  group.name = 'geological-cutaway-stage';

  const blockW = 16;
  const blockD = 9.5;

  // 5 realistic geological layers stacked from abyssal basement up to Plio-Quaternary seafloor:
  const layerDefs = [
    { name: 'tortonian-marl', y: -4.1, h: 1.6, base: '#454a52', a: '#353a42', b: '#5a606a', rough: 0.92, crystal: false },
    { name: 'primary-lower-gypsum', y: -2.7, h: 1.2, base: '#b9aa8f', a: '#a39377', b: '#cfc2a8', rough: 0.72, crystal: true },
    { name: 'halite-salt-giant', y: -1.1, h: 2.0, base: '#d9d2c5', a: '#c4bab0', b: '#e8e2d6', rough: 0.34, crystal: true },
    { name: 'upper-evaporites', y: 0.35, h: 0.9, base: '#aa9678', a: '#8e7c61', b: '#c2ae8f', rough: 0.8, crystal: false },
    { name: 'zanclean-pelagic-ooze', y: 1.2, h: 0.8, base: '#8c9491', a: '#78807d', b: '#a5aba8', rough: 0.88, crystal: false },
  ];

  const strataGroups: THREE.Mesh[] = [];
  for (const def of layerDefs) {
    const geo = track(new THREE.BoxGeometry(blockW, def.h, blockD, 32, 6, 18));
    // Sculpt subtle geological bedding undulations so the cutaway reads like real rock strata, not flat boxes
    const p = geo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i);
      const y = p.getY(i);
      const z = p.getZ(i);
      const undulation = Math.sin(x * 0.36 + z * 0.25) * 0.14 + Math.cos(x * 0.85) * 0.05;
      const topRelief =
        def.name === 'zanclean-pelagic-ooze' && y > 0
          ? (fbm(x * 0.35 + 2, z * 0.35 + 5, 3) - 0.5) * 0.45
          : 0;
      p.setY(i, y + undulation + topRelief);
    }
    geo.computeVertexNormals();

    const tex = createStrataTexture(track, def.base, def.a, def.b, def.crystal);
    const mat = track(
      new THREE.MeshStandardMaterial({
        map: tex,
        bumpMap: tex,
        bumpScale: def.crystal ? 0.16 : 0.22,
        roughness: def.rough,
        metalness: def.crystal ? 0.05 : 0.02,
        envMapIntensity: def.crystal ? 0.48 : 0.32,
      }),
    );
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.y = def.y;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
    strataGroups.push(mesh);
  }

  // Subtle recessed crystalline halite facets nestled flush inside the Salt Giant stratum (NOT protruding cubes!)
  const rand = mulberry32(559004);
  const cubeGeo = track(new THREE.OctahedronGeometry(0.11, 0));
  const cubeMat = track(
    new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#d8cec0'),
      roughness: 0.28,
      metalness: 0.04,
      clearcoat: 0.45,
      clearcoatRoughness: 0.28,
      transparent: true,
      opacity: 0.72,
      envMapIntensity: 0.45,
    }),
  );
  const haliteCrystals = new THREE.InstancedMesh(cubeGeo, cubeMat, 160);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < 160; i++) {
    const x = (rand() - 0.5) * (blockW - 0.9);
    const y = -1.85 + rand() * 1.55 + Math.sin(x * 0.36 + 1.2) * 0.14;
    const z = blockD * 0.5 - 0.01 + rand() * 0.04;
    dummy.position.set(x, y, z);
    dummy.rotation.set(rand() * Math.PI, rand() * Math.PI, rand() * Math.PI);
    const sc = 0.55 + rand() * 1.05;
    dummy.scale.set(sc * 1.4, sc * 0.85, sc * 0.35);
    dummy.updateMatrix();
    haliteCrystals.setMatrixAt(i, dummy.matrix);
  }
  haliteCrystals.instanceMatrix.needsUpdate = true;
  group.add(haliteCrystals);

  // Translucent Mediterranean ocean volume resting atop the seafloor
  const waterBoxGeo = track(new THREE.BoxGeometry(blockW - 0.04, 2.8, blockD - 0.04));
  const waterVolMat = track(
    new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#0c4f7a'),
      roughness: 0.14,
      metalness: 0.04,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  const waterVol = new THREE.Mesh(waterBoxGeo, waterVolMat);
  waterVol.position.y = 2.95;
  group.add(waterVol);

  // Animated shimmering ocean top surface
  const waterTopGeo = track(new THREE.PlaneGeometry(blockW, blockD, 44, 28));
  waterTopGeo.rotateX(-Math.PI / 2);
  const waterTopBase = new Float32Array((waterTopGeo.attributes.position as THREE.BufferAttribute).array);
  const waterTopMat = track(
    new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#136a9c'),
      roughness: 0.15,
      metalness: 0.06,
      clearcoat: 0.8,
      transparent: true,
      opacity: 0.78,
    }),
  );
  const waterTop = new THREE.Mesh(waterTopGeo, waterTopMat);
  waterTop.position.y = 4.35;
  group.add(waterTop);

  // Subtle depth/scale ruler posts on left cutaway edge
  const rulerMat = track(new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.5, metalness: 0.3 }));
  const post = new THREE.Mesh(track(new THREE.CylinderGeometry(0.025, 0.025, 6.2, 8)), rulerMat);
  post.position.set(-blockW * 0.5 - 0.35, -1.0, blockD * 0.5 + 0.1);
  group.add(post);
  for (let tick = 0; tick <= 5; tick++) {
    const tBar = new THREE.Mesh(track(new THREE.BoxGeometry(0.28, 0.03, 0.03)), rulerMat);
    tBar.position.set(-blockW * 0.5 - 0.22, -3.8 + tick * 1.15, blockD * 0.5 + 0.1);
    group.add(tBar);
  }

  // Warm geological inspection light raking across the Salt Giant layer
  const sliceRevealLight = new THREE.PointLight('#ffdcb0', 2.4, 22, 1.5);
  sliceRevealLight.position.set(2.5, -0.8, 7.6);
  group.add(sliceRevealLight);

  // Floating abyssal marine sediment motes in the upper ocean volume
  const moteGeo = track(new THREE.SphereGeometry(0.03, 6, 6));
  const moteMat = track(new THREE.MeshBasicMaterial({ color: '#bae6fd', transparent: true, opacity: 0.45 }));
  const sedimentMoteData: CutawayStageRig['sedimentMoteData'] = [];
  for (let i = 0; i < 65; i++) {
    sedimentMoteData.push({
      x: (rand() - 0.5) * 14.5,
      y: 1.8 + rand() * 2.4,
      z: (rand() - 0.5) * 8.2,
      phase: rand() * Math.PI * 2,
    });
  }
  const sedimentMotes = new THREE.InstancedMesh(moteGeo, moteMat, sedimentMoteData.length);
  group.add(sedimentMotes);

  return {
    group,
    waterTop,
    waterTopBase,
    haliteCrystals,
    strataGroups,
    sliceRevealLight,
    sedimentMotes,
    sedimentMoteData,
  };
}

// =============================================================================
// 3. ZANCLEAN ATLANTIC RECONNECTION CASCADE STAGE (Seq 05)
// =============================================================================
function createCascadeWaterTexture(track: SeaTrackFn): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 512, 0);
  grad.addColorStop(0, '#0e4c73');
  grad.addColorStop(0.35, '#1d7aa6');
  grad.addColorStop(0.65, '#72b6d4');
  grad.addColorStop(0.85, '#cde4ef');
  grad.addColorStop(1, '#267da8');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  const rand = mulberry32(533005);
  // Longitudinal foaming streaks rushing along the canyon channel
  for (let i = 0; i < 240; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    const len = 36 + rand() * 110;
    const h = 2 + rand() * 5;
    ctx.fillStyle = i % 3 === 0 ? 'rgba(235, 245, 250, 0.42)' : 'rgba(130, 194, 222, 0.26)';
    ctx.fillRect(x, y, len, h);
  }
  const tex = track(new THREE.CanvasTexture(canvas));
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.anisotropy = 8;
  return tex;
}

function buildZancleanCascadeStage(track: SeaTrackFn): CascadeStageRig {
  const group = new THREE.Group();
  group.name = 'zanclean-cascade-stage';

  // Sculpted Gibraltar canyon terrain: high Atlantic plateau (west, x < -5) plunging through rocky gorge into deep Mediterranean salt basin (east, x > 4)
  const geo = track(new THREE.PlaneGeometry(44, 26, 128, 72));
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(pos.count * 3);
  const colRock = new THREE.Color('#7c6e5b');
  const colLimestone = new THREE.Color('#b4a287');
  const colSaltBasin = new THREE.Color('#d2c8b6');
  const colTmp = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const n1 = fbm(x * 0.16 + 3.2, z * 0.16 + 8.1, 4);
    const n2 = fbm(x * 0.55 + 1.4, z * 0.55 + 4.7, 3);

    // Channel centerline winds subtly
    const channelCenterZ = Math.sin(x * 0.14) * 1.1;
    const distFromChannel = Math.abs(z - channelCenterZ);
    const channelHalfW = x < -4 ? 3.2 : x < 5 ? 2.1 + smoothstep(-4, 5, x) * 2.2 : 4.3 + smoothstep(5, 18, x) * 7.5;
    const canyonWall = smoothstep(channelHalfW * 0.55, channelHalfW * 1.55, distFromChannel);

    // Floor drops from Atlantic sill (+2.2 at x=-12) down incised ramp to deep Mediterranean floor (-4.2 at x=+8..20)
    const floorProfile = 2.2 - smoothstep(-7.5, 6.5, x) * 6.4;
    const cliffHeight = canyonWall * (4.4 + n1 * 2.4 + (x < 4 ? 1.6 : 0.4));
    const y = floorProfile + cliffHeight + (n2 - 0.5) * 0.45;
    pos.setY(i, y);

    const isBasinFloor = x > 5 && canyonWall < 0.35;
    if (isBasinFloor) {
      colTmp.copy(colSaltBasin).lerp(colLimestone, n2 * 0.35);
    } else {
      colTmp.copy(colRock).lerp(colLimestone, clamp((y + 1) / 6.5, 0, 1) * 0.7 + n1 * 0.25);
    }
    colors[i * 3] = colTmp.r;
    colors[i * 3 + 1] = colTmp.g;
    colors[i * 3 + 2] = colTmp.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();

  const canyonRockTex = createStrataTexture(track, '#92826c', '#6e604e', '#b3a38a', false);
  canyonRockTex.repeat.set(5, 4);
  const canyonMat = track(
    new THREE.MeshStandardMaterial({
      map: canyonRockTex,
      bumpMap: canyonRockTex,
      bumpScale: 0.42,
      vertexColors: true,
      roughness: 0.92,
      metalness: 0.02,
      envMapIntensity: 0.34,
    }),
  );
  const canyonMesh = new THREE.Mesh(geo, canyonMat);
  canyonMesh.receiveShadow = true;
  canyonMesh.castShadow = true;
  group.add(canyonMesh);

  // High Atlantic reservoir (west side)
  const atlanticGeo = track(new THREE.PlaneGeometry(16, 18, 28, 24));
  atlanticGeo.rotateX(-Math.PI / 2);
  const atlanticMat = track(
    new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#0c4c78'),
      roughness: 0.24,
      metalness: 0.1,
      envMapIntensity: 0.4,
    }),
  );
  const atlanticWater = new THREE.Mesh(atlanticGeo, atlanticMat);
  atlanticWater.position.set(-14.5, 3.05, 0);
  group.add(atlanticWater);

  // Plunging, foaming Zanclean cascade water sheet flowing down the incised channel
  const cascadeGeo = track(new THREE.PlaneGeometry(18, 5.4, 72, 24));
  cascadeGeo.rotateX(-Math.PI / 2);
  const cPos = cascadeGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < cPos.count; i++) {
    const lx = cPos.getX(i); // -9..+9 -> world x -8..+10
    const lz = cPos.getZ(i);
    const wx = lx + 1.0;
    const u = (lx + 9) / 18;
    const y = 3.05 - smoothstep(0.08, 0.94, u) * 7.85 + Math.sin(u * Math.PI * 5) * 0.12;
    const zCurve = Math.sin(wx * 0.14) * 1.1;
    const widthScale = 0.78 + smoothstep(0.35, 1.0, u) * 1.05;
    cPos.setXYZ(i, wx, y, lz * widthScale + zCurve);
  }
  cascadeGeo.computeVertexNormals();
  const cascadeBasePos = new Float32Array(cPos.array);

  const cascadeTex = createCascadeWaterTexture(track);
  const cascadeMat = track(
    new THREE.MeshStandardMaterial({
      map: cascadeTex,
      bumpMap: cascadeTex,
      bumpScale: 0.18,
      color: new THREE.Color('#9cd0e4'),
      roughness: 0.28,
      metalness: 0.08,
      transparent: true,
      opacity: 0.93,
      envMapIntensity: 0.45,
    }),
  );
  const cascadeSheet = new THREE.Mesh(cascadeGeo, cascadeMat);
  group.add(cascadeSheet);

  // Expanding Mediterranean flood basin water (east side, rises during sequence)
  const medFloodGeo = track(new THREE.PlaneGeometry(22, 22, 48, 48));
  medFloodGeo.rotateX(-Math.PI / 2);
  const medFloodBasePos = new Float32Array((medFloodGeo.attributes.position as THREE.BufferAttribute).array);
  const medFloodMat = track(
    new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#136996'),
      roughness: 0.26,
      metalness: 0.08,
      transparent: true,
      opacity: 0.92,
      envMapIntensity: 0.4,
    }),
  );
  const medFloodWater = new THREE.Mesh(medFloodGeo, medFloodMat);
  medFloodWater.position.set(11.5, -3.7, 0);
  group.add(medFloodWater);

  // Soft alpha-feathered hydraulic mist & spray plumes (NO solid snowballs!)
  const rand = mulberry32(533999);
  const sprayCanvas = document.createElement('canvas');
  sprayCanvas.width = 128;
  sprayCanvas.height = 128;
  const spCtx = sprayCanvas.getContext('2d')!;
  const spGrad = spCtx.createRadialGradient(64, 64, 4, 64, 64, 60);
  spGrad.addColorStop(0, 'rgba(232, 245, 252, 0.52)');
  spGrad.addColorStop(0.45, 'rgba(205, 232, 245, 0.24)');
  spGrad.addColorStop(1, 'rgba(185, 220, 240, 0)');
  spCtx.fillStyle = spGrad;
  spCtx.fillRect(0, 0, 128, 128);
  const sprayTex = track(new THREE.CanvasTexture(sprayCanvas));
  const sprayGeo = track(new THREE.PlaneGeometry(2.1, 1.35));
  const sprayMat = track(
    new THREE.MeshBasicMaterial({
      map: sprayTex,
      transparent: true,
      opacity: 0.52,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  const sprayData: CascadeStageRig['sprayData'] = [];
  for (let i = 0; i < 110; i++) {
    sprayData.push({
      u: rand(),
      lateral: (rand() - 0.5) * 4.2,
      speed: 0.24 + rand() * 0.32,
      scale: 0.65 + rand() * 1.45,
      phase: rand() * Math.PI * 2,
    });
  }
  const sprayParticles = new THREE.InstancedMesh(sprayGeo, sprayMat, sprayData.length);
  group.add(sprayParticles);

  return {
    group,
    atlanticWater,
    cascadeSheet,
    cascadeBasePos,
    cascadeMat,
    medFloodWater,
    medFloodBasePos,
    sprayParticles,
    sprayData,
  };
}

// =============================================================================
// 4. UNDERWATER MARINE RECOVERY STAGE (Seq 06)
// =============================================================================
function createCausticTexture(track: SeaTrackFn): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, size, size);

  ctx.strokeStyle = 'rgba(130, 224, 245, 0.34)';
  ctx.lineWidth = 3;
  const rand = mulberry32(600606);
  for (let i = 0; i < 75; i++) {
    const cx = rand() * size;
    const cy = rand() * size;
    const rx = 18 + rand() * 44;
    const ry = 12 + rand() * 34;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, rand() * Math.PI, 0, Math.PI * 2);
    ctx.stroke();
  }
  const tex = track(new THREE.CanvasTexture(canvas));
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  return tex;
}

function buildUnderwaterRecoveryStage(track: SeaTrackFn): UnderwaterStageRig {
  const group = new THREE.Group();
  group.name = 'underwater-recovery-stage';

  // Sculpted sandy Mediterranean seabed + terraced rocky limestone reef shelves
  const floorGeo = track(new THREE.PlaneGeometry(34, 28, 84, 68));
  floorGeo.rotateX(-Math.PI / 2);
  const fPos = floorGeo.attributes.position as THREE.BufferAttribute;
  const fCol = new Float32Array(fPos.count * 3);
  const cSand = new THREE.Color('#7f9490');
  const cRock = new THREE.Color('#4a6164');
  const cTmp = new THREE.Color();

  for (let i = 0; i < fPos.count; i++) {
    const x = fPos.getX(i);
    const z = fPos.getZ(i);
    const n1 = fbm(x * 0.18 + 2.0, z * 0.18 + 6.0, 4);
    const ridgeLeft = Math.exp(-Math.pow((x + 6.5) / 4.2, 2) - Math.pow((z + 2.0) / 5.5, 2)) * 2.4;
    const ridgeRight = Math.exp(-Math.pow((x - 7.0) / 4.6, 2) - Math.pow((z - 1.5) / 5.0, 2)) * 2.1;
    const y = -3.8 + n1 * 1.45 + ridgeLeft + ridgeRight;
    fPos.setY(i, y);

    const rockMix = clamp((y + 3.0) / 2.2, 0, 1);
    cTmp.copy(cSand).lerp(cRock, rockMix);
    fCol[i * 3] = cTmp.r;
    fCol[i * 3 + 1] = cTmp.g;
    fCol[i * 3 + 2] = cTmp.b;
  }
  floorGeo.setAttribute('color', new THREE.BufferAttribute(fCol, 3));
  floorGeo.computeVertexNormals();

  const floorMat = track(
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.9,
      metalness: 0.02,
    }),
  );
  const floorMesh = new THREE.Mesh(floorGeo, floorMat);
  floorMesh.receiveShadow = true;
  group.add(floorMesh);

  // Subtle animated caustic light overlay gliding over the seabed
  const causticTex = createCausticTexture(track);
  const causticMat = track(
    new THREE.MeshBasicMaterial({
      map: causticTex,
      transparent: true,
      opacity: 0.28,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  const causticPlane = new THREE.Mesh(track(new THREE.PlaneGeometry(32, 26)), causticMat);
  causticPlane.rotation.x = -Math.PI / 2;
  causticPlane.position.y = -2.4;
  group.add(causticPlane);

  // Sunlit ocean surface ceiling above
  const surfaceMat = track(
    new THREE.MeshBasicMaterial({
      color: new THREE.Color('#4faed1'),
      transparent: true,
      opacity: 0.36,
      side: THREE.DoubleSide,
    }),
  );
  const surfacePlane = new THREE.Mesh(track(new THREE.PlaneGeometry(46, 46)), surfaceMat);
  surfacePlane.rotation.x = Math.PI / 2;
  surfacePlane.position.y = 7.6;
  group.add(surfacePlane);

  // Soft alpha-feathered volumetric underwater sunbeams (ZERO hard diagonal edges!)
  const godRays: THREE.Mesh[] = [];
  const rayCanvas = document.createElement('canvas');
  rayCanvas.width = 128;
  rayCanvas.height = 256;
  const rCtx = rayCanvas.getContext('2d')!;
  const rHGrad = rCtx.createLinearGradient(0, 0, 128, 0);
  rHGrad.addColorStop(0, 'rgba(130, 224, 245, 0)');
  rHGrad.addColorStop(0.5, 'rgba(150, 232, 248, 0.34)');
  rHGrad.addColorStop(1, 'rgba(130, 224, 245, 0)');
  rCtx.fillStyle = rHGrad;
  rCtx.fillRect(0, 0, 128, 256);
  const rVGrad = rCtx.createLinearGradient(0, 0, 0, 256);
  rVGrad.addColorStop(0, 'rgba(0,0,0,1)');
  rVGrad.addColorStop(0.75, 'rgba(0,0,0,0.45)');
  rVGrad.addColorStop(1, 'rgba(0,0,0,0)');
  rCtx.globalCompositeOperation = 'destination-in';
  rCtx.fillStyle = rVGrad;
  rCtx.fillRect(0, 0, 128, 256);
  const rayTex = track(new THREE.CanvasTexture(rayCanvas));

  const rayGeo = track(new THREE.PlaneGeometry(4.4, 14.0));
  const rayMat = track(
    new THREE.MeshBasicMaterial({
      map: rayTex,
      transparent: true,
      opacity: 0.48,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  const rayPos: Array<[number, number, number]> = [
    [-5.2, 2.5, -4.5],
    [-0.8, 2.8, -3.2],
    [3.8, 2.4, -5.0],
    [-2.4, 2.4, 0.5],
    [2.6, 2.6, 1.2],
  ];
  for (const [rx, ry, rz] of rayPos) {
    const ray = new THREE.Mesh(rayGeo, rayMat);
    ray.position.set(rx, ry, rz);
    ray.rotation.z = -0.22;
    group.add(ray);
    godRays.push(ray);
  }

  // Gently tapered organic Mediterranean seagrass blades (Posidonia oceanica style)
  const rand = mulberry32(600888);
  const bladeGeo = track(new THREE.PlaneGeometry(0.085, 1.25, 1, 6));
  const bPos = bladeGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < bPos.count; i++) {
    const y = bPos.getY(i) + 0.625; // 0..1.25
    const t = y / 1.25;
    bPos.setX(i, bPos.getX(i) * (1 - t * 0.72));
    bPos.setY(i, y);
    bPos.setZ(i, Math.pow(t, 2) * 0.22); // graceful organic curve
  }
  bladeGeo.computeVertexNormals();
  const bladeMat = track(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#275b49'),
      roughness: 0.76,
      side: THREE.DoubleSide,
    }),
  );
  const seagrassData: UnderwaterStageRig['seagrassData'] = [];
  for (let i = 0; i < 360; i++) {
    const cluster = i % 18;
    const cx = ((cluster % 6) - 2.5) * 3.2 + (rand() - 0.5) * 1.8;
    const cz = (Math.floor(cluster / 6) - 1.0) * 3.6 + (rand() - 0.5) * 1.8;
    const x = cx + (rand() - 0.5) * 1.2;
    const z = cz + (rand() - 0.5) * 1.2;
    const n1 = fbm(x * 0.18 + 2.0, z * 0.18 + 6.0, 4);
    const y = -3.8 + n1 * 1.45;
    seagrassData.push({
      x,
      y: y - 0.08,
      z,
      h: 0.6 + rand() * 0.85,
      ry: rand() * Math.PI * 2,
      phase: rand() * Math.PI * 2,
    });
  }
  const seagrass = new THREE.InstancedMesh(bladeGeo, bladeMat, seagrassData.length);
  group.add(seagrass);

  // Smooth 3D sculpted fusiform pelagic fish (LatheGeometry body — organic, sleek & sunlit, NOT flat cardboard!)
  const profile: THREE.Vector2[] = [
    new THREE.Vector2(0.0, 0.26), // pointed snout
    new THREE.Vector2(0.042, 0.18),
    new THREE.Vector2(0.068, 0.08), // broad dorsal/belly
    new THREE.Vector2(0.056, -0.05),
    new THREE.Vector2(0.022, -0.17), // narrow caudal peduncle
    new THREE.Vector2(0.072, -0.26), // swept crescent tail fluke
    new THREE.Vector2(0.0, -0.22),
  ];
  const fishGeo = track(new THREE.LatheGeometry(profile, 14));
  // Orient swimming nose along +X and laterally compress for a sleek natural pelagic fish body
  fishGeo.rotateZ(-Math.PI / 2);
  fishGeo.scale(1.0, 1.15, 0.42);
  // Natural dorsal-dark / silver-belly countershading via vertex colors
  const fp = fishGeo.attributes.position as THREE.BufferAttribute;
  const fCols = new Float32Array(fp.count * 3);
  const cBack = new THREE.Color('#2d5c78');
  const cBelly = new THREE.Color('#c2dce8');
  const cMix = new THREE.Color();
  for (let i = 0; i < fp.count; i++) {
    const ny = clamp((fp.getY(i) + 0.07) / 0.14, 0, 1);
    cMix.copy(cBelly).lerp(cBack, ny);
    fCols[i * 3] = cMix.r;
    fCols[i * 3 + 1] = cMix.g;
    fCols[i * 3 + 2] = cMix.b;
  }
  fishGeo.setAttribute('color', new THREE.BufferAttribute(fCols, 3));
  fishGeo.computeVertexNormals();

  const fishMat = track(
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.28,
      metalness: 0.48,
      envMapIntensity: 0.65,
    }),
  );
  const fishData: UnderwaterStageRig['fishData'] = [];
  for (let i = 0; i < 120; i++) {
    const school = i < 65 ? 0 : 1;
    fishData.push({
      baseX: (school === 0 ? -1.4 : 3.0) + (rand() - 0.5) * 6.8,
      baseY: (school === 0 ? 0.4 : -0.7) + (rand() - 0.5) * 2.4,
      baseZ: (school === 0 ? -1.8 : 1.2) + (rand() - 0.5) * 5.2,
      speed: 0.42 + rand() * 0.22,
      phase: (school === 0 ? 0.0 : 2.1) + (rand() - 0.5) * 1.1,
      scale: 0.52 + rand() * 0.36,
      orbitR: 2.6 + rand() * 2.2,
    });
  }
  const fishSchool = new THREE.InstancedMesh(fishGeo, fishMat, fishData.length);
  group.add(fishSchool);

  // Delicate rising underwater bubbles & marine snow
  const bubbleGeo = track(new THREE.SphereGeometry(0.045, 8, 8));
  const bubbleMat = track(
    new THREE.MeshStandardMaterial({
      color: '#d4f1fa',
      roughness: 0.1,
      metalness: 0.1,
      transparent: true,
      opacity: 0.55,
    }),
  );
  const bubbleData: UnderwaterStageRig['bubbleData'] = [];
  for (let i = 0; i < 95; i++) {
    bubbleData.push({
      x: (rand() - 0.5) * 18,
      y: -3.2 + rand() * 9.5,
      z: (rand() - 0.5) * 14,
      speed: 0.28 + rand() * 0.42,
      scale: 0.45 + rand() * 1.15,
      phase: rand() * Math.PI * 2,
    });
  }
  const bubbles = new THREE.InstancedMesh(bubbleGeo, bubbleMat, bubbleData.length);
  group.add(bubbles);

  return {
    group,
    causticPlane,
    causticMat,
    godRays,
    fishSchool,
    fishData,
    seagrass,
    seagrassData,
    bubbles,
    bubbleData,
  };
}

// =============================================================================
// 5. PRESENT-DAY FIELD EVIDENCE OUTCROP & MODERN GEOLOGISTS (Seq 07)
// =============================================================================
function buildFieldGeologistRig(
  track: SeaTrackFn,
  shirtHex: string,
  vestHex: string | null,
  trouserHex: string,
  hatHex: string,
  holdingHammer: boolean,
): FieldEvidenceRig['geologistA'] {
  const root = new THREE.Group();

  const skinMat = track(new THREE.MeshStandardMaterial({ color: '#d7a887', roughness: 0.68 }));
  const shirtMat = track(new THREE.MeshStandardMaterial({ color: shirtHex, roughness: 0.85 }));
  const trouserMat = track(new THREE.MeshStandardMaterial({ color: trouserHex, roughness: 0.88 }));
  const bootMat = track(new THREE.MeshStandardMaterial({ color: '#4a3728', roughness: 0.9 }));
  const hatMat = track(new THREE.MeshStandardMaterial({ color: hatHex, roughness: 0.86 }));
  const hairMat = track(new THREE.MeshStandardMaterial({ color: '#382a20', roughness: 0.85 }));

  // Boots + realistic legs
  for (const side of [-1, 1]) {
    const leg = new THREE.Mesh(track(new THREE.CylinderGeometry(0.085, 0.072, 0.78, 12)), trouserMat);
    leg.position.set(side * 0.11, 0.46, 0);
    leg.castShadow = true;
    root.add(leg);

    const boot = new THREE.Mesh(track(new THREE.BoxGeometry(0.11, 0.11, 0.24)), bootMat);
    boot.position.set(side * 0.11, 0.06, 0.04);
    boot.castShadow = true;
    root.add(boot);
  }

  // Torso + optional field vest
  const torso = new THREE.Mesh(track(new THREE.CylinderGeometry(0.19, 0.16, 0.56, 14)), shirtMat);
  torso.scale.set(1.15, 1, 0.72);
  torso.position.set(0, 1.12, 0);
  torso.castShadow = true;
  root.add(torso);

  if (vestHex) {
    const vestMat = track(new THREE.MeshStandardMaterial({ color: vestHex, roughness: 0.86 }));
    const vest = new THREE.Mesh(track(new THREE.CylinderGeometry(0.205, 0.175, 0.48, 14)), vestMat);
    vest.scale.set(1.16, 1, 0.76);
    vest.position.set(0, 1.13, 0);
    root.add(vest);
  }

  // Head + natural field hat
  const head = new THREE.Group();
  head.position.set(0, 1.48, 0);
  const skull = new THREE.Mesh(track(new THREE.SphereGeometry(0.125, 16, 14)), skinMat);
  skull.scale.set(0.92, 1.08, 0.96);
  skull.castShadow = true;
  head.add(skull);

  const hair = new THREE.Mesh(track(new THREE.SphereGeometry(0.128, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.62)), hairMat);
  hair.position.set(0, 0.02, -0.02);
  head.add(hair);

  const hatCrown = new THREE.Mesh(track(new THREE.CylinderGeometry(0.115, 0.132, 0.095, 16)), hatMat);
  hatCrown.position.y = 0.095;
  const hatBrim = new THREE.Mesh(track(new THREE.CylinderGeometry(0.23, 0.24, 0.015, 20)), hatMat);
  hatBrim.position.y = 0.055;
  head.add(hatCrown, hatBrim);
  root.add(head);

  // Articulated arms
  const rightArm = new THREE.Group();
  rightArm.position.set(-0.24, 1.34, 0);
  const rUpper = new THREE.Mesh(track(new THREE.CylinderGeometry(0.055, 0.048, 0.52, 10)), shirtMat);
  rUpper.position.y = -0.24;
  const rHand = new THREE.Mesh(track(new THREE.SphereGeometry(0.048, 10, 10)), skinMat);
  rHand.position.y = -0.52;
  rightArm.add(rUpper, rHand);

  if (holdingHammer) {
    // Steel geological rock hammer (Estwing-style)
    const handle = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.016, 0.018, 0.32, 8)),
      track(new THREE.MeshStandardMaterial({ color: '#1d4ed8', roughness: 0.65 })),
    );
    handle.rotation.x = Math.PI / 2;
    handle.position.set(0, -0.52, 0.14);
    const steelMat = track(new THREE.MeshStandardMaterial({ color: '#94a3b8', metalness: 0.82, roughness: 0.26 }));
    const headBar = new THREE.Mesh(track(new THREE.BoxGeometry(0.036, 0.04, 0.18)), steelMat);
    headBar.rotation.y = Math.PI / 2;
    headBar.position.set(0, -0.52, 0.29);
    rightArm.add(handle, headBar);
  }
  root.add(rightArm);

  const leftArm = new THREE.Group();
  leftArm.position.set(0.24, 1.34, 0);
  const lUpper = new THREE.Mesh(track(new THREE.CylinderGeometry(0.055, 0.048, 0.52, 10)), shirtMat);
  lUpper.position.y = -0.24;
  const lHand = new THREE.Mesh(track(new THREE.SphereGeometry(0.048, 10, 10)), skinMat);
  lHand.position.y = -0.52;
  leftArm.add(lUpper, lHand);

  if (holdingHammer) {
    // Translucent gypsum hand sample held in left hand
    const sample = new THREE.Mesh(
      track(new THREE.DodecahedronGeometry(0.075, 0)),
      track(
        new THREE.MeshPhysicalMaterial({
          color: '#e8e0cf',
          roughness: 0.22,
          clearcoat: 0.8,
          transparent: true,
          opacity: 0.9,
        }),
      ),
    );
    sample.position.set(0, -0.52, 0.08);
    leftArm.add(sample);
  } else {
    // Open field stratigraphy notebook
    const book = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.24, 0.02, 0.18)),
      track(new THREE.MeshStandardMaterial({ color: '#e5dec9', roughness: 0.9 })),
    );
    book.position.set(0, -0.52, 0.12);
    leftArm.add(book);
  }
  root.add(leftArm);

  return { root, head, rightArm, leftArm };
}

function buildFieldEvidenceStage(track: SeaTrackFn): FieldEvidenceRig {
  const group = new THREE.Group();
  group.name = 'field-evidence-outcrop-stage';

  // Sunlit dry Mediterranean rocky hillside ground
  const groundGeo = track(new THREE.PlaneGeometry(36, 28, 64, 48));
  groundGeo.rotateX(-Math.PI / 2);
  const gPos = groundGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < gPos.count; i++) {
    const x = gPos.getX(i);
    const z = gPos.getZ(i);
    // Flat working terrace near z = -1..4, rising cliff wall behind z < -2.2
    const cliffSlope = smoothstep(-1.6, -7.2, z) * 6.8;
    const hillNoise = (fbm(x * 0.22 + 3.0, z * 0.22 + 1.5, 4) - 0.45) * 0.65;
    gPos.setY(i, cliffSlope + hillNoise * (z < -1.5 ? 1.8 : 0.35));
  }
  groundGeo.computeVertexNormals();
  const groundMat = track(
    new THREE.MeshStandardMaterial({
      map: createStrataTexture(track, '#b8a282', '#9d8768', '#ccb999', false),
      roughness: 0.92,
      metalness: 0.02,
    }),
  );
  const groundMesh = new THREE.Mesh(groundGeo, groundMat);
  groundMesh.receiveShadow = true;
  group.add(groundMesh);

  // Towering exposed Sicilian/Sorbas Messinian gypsum & marl cliff strata beds
  const cliffBeds = [
    { y: 0.75, h: 1.4, z: -2.9, base: '#c4b59c', a: '#ae9e84', b: '#dad0bc', crystal: true },
    { y: 2.05, h: 1.1, z: -3.25, base: '#9e8d73', a: '#84745c', b: '#b3a388', crystal: false },
    { y: 3.3, h: 1.45, z: -3.55, base: '#cfc3ad', a: '#b8aa90', b: '#e2d9c8', crystal: true },
    { y: 4.5, h: 1.05, z: -3.95, base: '#9b896f', a: '#837259', b: '#b09e84', crystal: false },
  ];
  for (const bed of cliffBeds) {
    const geo = track(new THREE.BoxGeometry(19, bed.h, 2.4, 38, 6, 6));
    const p = geo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i);
      const y = p.getY(i);
      const z = p.getZ(i);
      const ledge = (fbm(x * 0.38 + bed.y, y * 0.9 + z, 3) - 0.5) * 0.52;
      p.setZ(i, z + ledge);
      p.setY(i, y + Math.sin(x * 0.25) * 0.14);
    }
    geo.computeVertexNormals();
    const tex = createStrataTexture(track, bed.base, bed.a, bed.b, bed.crystal);
    const mat = track(
      new THREE.MeshStandardMaterial({
        map: tex,
        bumpMap: tex,
        bumpScale: bed.crystal ? 0.32 : 0.4,
        roughness: bed.crystal ? 0.68 : 0.92,
        metalness: bed.crystal ? 0.04 : 0.01,
        envMapIntensity: 0.34,
      }),
    );
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(0, bed.y, bed.z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  }

  // Natural recessed selenite gypsum crystalline ledges & veins embedded cleanly in cliff bedding planes (NOT chalk tubes!)
  const rand = mulberry32(700707);
  const seleniteGeo = track(new THREE.OctahedronGeometry(0.16, 0));
  const seleniteMat = track(
    new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#dad0be'),
      roughness: 0.32,
      metalness: 0.04,
      clearcoat: 0.48,
      transparent: true,
      opacity: 0.84,
      envMapIntensity: 0.42,
    }),
  );
  const seleniteCrystals = new THREE.InstancedMesh(seleniteGeo, seleniteMat, 95);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < 95; i++) {
    const row = i % 2 === 0 ? 0.92 : 3.25;
    const x = (rand() - 0.5) * 14.5;
    const y = row + (rand() - 0.5) * 0.55;
    const z = (row < 2 ? -1.78 : -2.4) + (rand() - 0.5) * 0.14;
    dummy.position.set(x, y, z);
    dummy.rotation.set((rand() - 0.5) * 0.5, rand() * Math.PI, (rand() - 0.5) * 0.6);
    const sc = 0.5 + rand() * 0.95;
    dummy.scale.set(sc * 1.4, sc * 0.65, sc * 0.42);
    dummy.updateMatrix();
    seleniteCrystals.setMatrixAt(i, dummy.matrix);
  }
  seleniteCrystals.instanceMatrix.needsUpdate = true;
  group.add(seleniteCrystals);

  // Sparse Mediterranean dry olive-green scrub bushes & talus boulders
  const scrubMat = track(new THREE.MeshStandardMaterial({ color: '#586944', roughness: 0.92 }));
  const boulderMat = track(new THREE.MeshStandardMaterial({ color: '#b4a38a', roughness: 0.88 }));
  for (let i = 0; i < 18; i++) {
    const sx = (i < 9 ? -7.5 : 5.5) + (rand() - 0.5) * 5.2;
    const sz = -0.8 + rand() * 5.5;
    const bush = new THREE.Mesh(track(new THREE.DodecahedronGeometry(0.32 + rand() * 0.28, 1)), scrubMat);
    bush.position.set(sx, 0.22, sz);
    bush.scale.set(1.25, 0.72, 1.15);
    bush.castShadow = true;
    group.add(bush);
  }
  for (let i = 0; i < 14; i++) {
    const bx = (rand() - 0.5) * 14;
    const bz = -1.4 + rand() * 4.5;
    if (Math.abs(bx) < 2.2 && bz < 2.2) continue;
    const rock = new THREE.Mesh(track(new THREE.DodecahedronGeometry(0.24 + rand() * 0.34, 0)), boulderMat);
    rock.position.set(bx, 0.14, bz);
    rock.rotation.set(rand(), rand(), rand());
    rock.castShadow = true;
    group.add(rock);
  }

  // Geologist 1 (examining the selenite outcrop directly with hammer & crystal sample)
  const geologistA = buildFieldGeologistRig(track, '#4c6678', '#b79f77', '#3f4b56', '#c6b492', true);
  geologistA.root.position.set(-1.35, 0.02, -0.75);
  geologistA.root.rotation.y = Math.PI * 0.92;
  group.add(geologistA.root);

  // Geologist 2 (examining extracted seafloor sediment core tray on portable field table)
  const geologistB = buildFieldGeologistRig(track, '#3b5266', null, '#8f7d63', '#475569', false);
  geologistB.root.position.set(1.55, 0.02, 0.35);
  geologistB.root.rotation.y = -Math.PI * 0.28;
  group.add(geologistB.root);

  // Portable aluminum field table + deep-sea cylindrical sediment core tray
  const coreTrayGroup = new THREE.Group();
  coreTrayGroup.position.set(0.72, 0.02, 0.78);
  const legMat = track(new THREE.MeshStandardMaterial({ color: '#94a3b8', metalness: 0.7, roughness: 0.35 }));
  const tableTop = new THREE.Mesh(
    track(new THREE.BoxGeometry(1.18, 0.05, 0.68)),
    track(new THREE.MeshStandardMaterial({ color: '#cbd5e1', metalness: 0.35, roughness: 0.5 })),
  );
  tableTop.position.y = 0.78;
  tableTop.castShadow = true;
  coreTrayGroup.add(tableTop);
  for (const lx of [-0.52, 0.52]) {
    for (const lz of [-0.28, 0.28]) {
      const tLeg = new THREE.Mesh(track(new THREE.CylinderGeometry(0.018, 0.018, 0.78, 8)), legMat);
      tLeg.position.set(lx, 0.39, lz);
      coreTrayGroup.add(tLeg);
    }
  }
  // 3 banded cylindrical sediment core samples resting inside wooden core box
  const box = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.92, 0.08, 0.42)),
    track(new THREE.MeshStandardMaterial({ color: '#8a6b48', roughness: 0.85 })),
  );
  box.position.set(0, 0.84, 0);
  coreTrayGroup.add(box);
  const coreTex = createStrataTexture(track, '#d2c7b4', '#9e8f75', '#e6dfd0', true);
  const coreMat = track(new THREE.MeshStandardMaterial({ map: coreTex, roughness: 0.52 }));
  for (let c = -1; c <= 1; c++) {
    const core = new THREE.Mesh(track(new THREE.CylinderGeometry(0.048, 0.048, 0.84, 14)), coreMat);
    core.rotation.z = Math.PI / 2;
    core.position.set(0, 0.88, c * 0.12);
    coreTrayGroup.add(core);
  }
  group.add(coreTrayGroup);

  // Distant glimpse of modern Mediterranean blue horizon behind right side
  const seaBackdrop = new THREE.Mesh(
    track(new THREE.PlaneGeometry(52, 16)),
    track(new THREE.MeshStandardMaterial({ color: '#1b5f88', roughness: 0.25, metalness: 0.08 })),
  );
  seaBackdrop.rotation.x = -Math.PI / 2;
  seaBackdrop.position.set(14, -1.6, -18);
  group.add(seaBackdrop);

  // Subtle sunlit airborne gypsum dust motes
  const dustGeo = track(new THREE.SphereGeometry(0.018, 6, 6));
  const dustMat = track(new THREE.MeshBasicMaterial({ color: '#f3e7cf', transparent: true, opacity: 0.42 }));
  const dustData: FieldEvidenceRig['dustData'] = [];
  for (let i = 0; i < 48; i++) {
    dustData.push({
      x: (rand() - 0.5) * 9,
      y: 0.4 + rand() * 3.4,
      z: -1.8 + rand() * 4.5,
      speed: 0.16 + rand() * 0.24,
      phase: rand() * Math.PI * 2,
    });
  }
  const dustMotes = new THREE.InstancedMesh(dustGeo, dustMat, dustData.length);
  group.add(dustMotes);

  return {
    group,
    geologistA,
    geologistB,
    seleniteCrystals,
    coreTrayGroup,
    dustMotes,
    dustData,
  };
}

// =============================================================================
// 6. HIGH-ORBIT EARTH GLOBE STAGE (Seq 08 Finale — Satellite-Shaded 2048x1024 Earth)
// =============================================================================
function createEarthOrbitalTexture(track: SeaTrackFn): THREE.CanvasTexture {
  const w = 1536;
  const h = 768;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(w, h);
  const d = img.data;

  // Broad continents outside the high-res Mediterranean box
  const eurasiaOuter: readonly LonLat[] = [
    [-10, 36], [-9.5, 43.2], [-2.5, 48.2], [5, 53.5], [16, 59], [30, 68], [72, 72], [135, 68],
    [142, 42], [118, 22], [88, 12], [65, 24], [48, 29], [38, 36], [28, 36.5],
  ];
  const africaOuter: readonly LonLat[] = [
    [-17, 15], [-16.5, 27], [-11, 33.5], [34, 30], [42, 12], [51, 10], [40, -14],
    [28, -34], [17, -30], [9, 4], [-10, 5],
  ];
  const arabiaPoly: readonly LonLat[] = [
    [34.5, 31.2], [38, 35.5], [48, 29.8], [59, 22], [44, 12.6], [35, 27],
  ];
  const americasPoly: readonly LonLat[] = [
    [-125, 60], [-60, 54], [-76, 25], [-98, 16], [-78, 8], [-50, -8], [-66, -48], [-118, 26],
  ];

  for (let py = 0; py < h; py++) {
    const lat = 90 - (py / (h - 1)) * 180;
    for (let px = 0; px < w; px++) {
      const lon = -180 + (px / (w - 1)) * 360;
      const nLow = fbm(lon * 0.08 + 4.1, lat * 0.08 + 2.3, 4);
      const nFine = fbm(lon * 0.35 + 11.7, lat * 0.35 + 7.2, 3);
      const inMedBox = lon >= -11 && lon <= 38 && lat >= 28 && lat <= 48;

      let isLand = false;
      let elev = 0.2;
      if (inMedBox) {
        const s = sampleMediterraneanElevation(lon, lat);
        isLand = s.elev > -0.02;
        elev = s.elev;
      } else {
        const jitLon = lon + (nLow - 0.5) * 3.8;
        const jitLat = lat + (nFine - 0.5) * 2.6;
        isLand =
          pointInPolygon(jitLon, jitLat, eurasiaOuter) ||
          pointInPolygon(jitLon, jitLat, africaOuter) ||
          pointInPolygon(jitLon, jitLat, arabiaPoly) ||
          pointInPolygon(jitLon, jitLat, americasPoly);
        elev = isLand ? 0.25 + nLow * 0.85 : -1.0;
      }

      let r = 0;
      let g = 0;
      let b = 0;
      const polar = smoothstep(74, 86, Math.abs(lat)) * 0.62;

      if (isLand) {
        // Authentic satellite biome shading: Sahara/Arabia golden ochre -> Mediterranean olive -> Northern forest -> Alpine snow
        const desertBand =
          Math.exp(-Math.pow((lat - 24.5) / 11.5, 2)) * smoothstep(-18, -8, lon) * (1 - smoothstep(56, 68, lon));
        const forest = smoothstep(37, 52, lat);
        const highland = smoothstep(0.65, 1.4, elev);

        r = 72 + nLow * 36 + (nFine - 0.5) * 24;
        g = 90 + nLow * 32 + (nFine - 0.5) * 20;
        b = 58 + nLow * 20 + (nFine - 0.5) * 14;

        // Forest deep olive-green in northern Europe
        r = r * (1 - forest * 0.45) + (46 + nFine * 22) * (forest * 0.45);
        g = g * (1 - forest * 0.45) + (68 + nFine * 24) * (forest * 0.45);
        b = b * (1 - forest * 0.45) + (44 + nFine * 16) * (forest * 0.45);

        // Sahara & Arabian sandstone desert
        r = r * (1 - desertBand) + (182 + nLow * 34 + (nFine - 0.5) * 22) * desertBand;
        g = g * (1 - desertBand) + (148 + nLow * 28 + (nFine - 0.5) * 18) * desertBand;
        b = b * (1 - desertBand) + (104 + nLow * 22 + (nFine - 0.5) * 14) * desertBand;

        // Mountain ridges
        r = r * (1 - highland * 0.45) + (128 + nFine * 30) * (highland * 0.45);
        g = g * (1 - highland * 0.45) + (122 + nFine * 28) * (highland * 0.45);
        b = b * (1 - highland * 0.45) + (114 + nFine * 26) * (highland * 0.45);
      } else {
        // Deep realistic orbital ocean bathymetry
        const shallow = inMedBox ? 1 - smoothstep(0.05, 0.9, -elev) : 0;
        r = 10 + nLow * 10 + shallow * 16;
        g = 34 + nLow * 18 + shallow * 38;
        b = 68 + nLow * 26 + shallow * 46;
      }

      // Subtle muted polar sea-ice blend (never blows out highlights behind title)
      r = r * (1 - polar) + 152 * polar;
      g = g * (1 - polar) + 168 * polar;
      b = b * (1 - polar) + 186 * polar;

      const idx = (py * w + px) * 4;
      d[idx] = clamp(Math.round(r), 0, 230);
      d[idx + 1] = clamp(Math.round(g), 0, 230);
      d[idx + 2] = clamp(Math.round(b), 0, 230);
      d[idx + 3] = 255;
    }
  }

  ctx.putImageData(img, 0, 0);
  const tex = track(new THREE.CanvasTexture(canvas));
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function createEarthCloudTexture(track: SeaTrackFn): THREE.CanvasTexture {
  const w = 512;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, w, h);

  const rand = mulberry32(800808);
  for (let i = 0; i < 160; i++) {
    const x = rand() * w;
    const y = rand() * h;
    // Keep the Mediterranean region (~lon 0..30, lat 30..44 -> x ~256..300, y ~65..90) gently clear so the basin is unmistakable!
    if (x > 245 && x < 312 && y > 58 && y < 98) continue;
    const rx = 14 + rand() * 44;
    const ry = 4 + rand() * 14;
    const g = ctx.createRadialGradient(x, y, 2, x, y, rx);
    g.addColorStop(0, 'rgba(232, 238, 245, 0.44)');
    g.addColorStop(1, 'rgba(232, 238, 245, 0)');
    ctx.fillStyle = g;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1, ry / rx);
    ctx.beginPath();
    ctx.arc(0, 0, rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  const tex = track(new THREE.CanvasTexture(canvas));
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildOrbitalEarthStage(track: SeaTrackFn): OrbitalEarthRig {
  const group = new THREE.Group();
  group.name = 'orbital-earth-stage';

  const earthR = 12.0;
  const earthTex = createEarthOrbitalTexture(track);
  const earthMat = track(
    new THREE.MeshStandardMaterial({
      map: earthTex,
      roughness: 0.9,
      metalness: 0.02,
      envMapIntensity: 0.12,
    }),
  );
  const earthMesh = new THREE.Mesh(track(new THREE.SphereGeometry(earthR, 64, 48)), earthMat);
  // Rotate so Mediterranean (~16°E, ~36°N) sits cleanly in the sunlit lower-center of the orbital frame
  earthMesh.rotation.y = -Math.PI * 0.5 - (16 * Math.PI) / 180;
  earthMesh.rotation.x = (24 * Math.PI) / 180;
  group.add(earthMesh);

  const cloudTex = createEarthCloudTexture(track);
  const cloudsMesh = new THREE.Mesh(
    track(new THREE.SphereGeometry(earthR + 0.12, 48, 36)),
    track(
      new THREE.MeshStandardMaterial({
        map: cloudTex,
        transparent: true,
        opacity: 0.65,
        roughness: 0.9,
        depthWrite: false,
      }),
    ),
  );
  cloudsMesh.rotation.copy(earthMesh.rotation);
  group.add(cloudsMesh);

  // Subtle Rayleigh atmospheric blue limb halo
  const atmosphereMat = track(
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: `
        varying vec3 vNormal;
        varying vec3 vViewPos;
        void main() {
          vNormal = normalize(normalMatrix * normal);
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          vViewPos = -mv.xyz;
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: `
        varying vec3 vNormal;
        varying vec3 vViewPos;
        void main() {
          float rim = pow(clamp(1.0 - abs(dot(normalize(vNormal), normalize(vViewPos))), 0.0, 1.0), 3.4);
          gl_FragColor = vec4(0.32, 0.68, 0.98, rim * 0.62);
        }
      `,
    }),
  );
  const atmosphereMesh = new THREE.Mesh(track(new THREE.SphereGeometry(earthR + 0.55, 48, 36)), atmosphereMat);
  group.add(atmosphereMesh);

  // Subtle luminous pale-aqua basin highlight ring on the Mediterranean surface
  const basinPulseMat = track(
    new THREE.MeshBasicMaterial({
      color: '#7dd3fc',
      transparent: true,
      opacity: 0.0,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  const basinPulseMesh = new THREE.Mesh(track(new THREE.RingGeometry(0.95, 1.25, 36)), basinPulseMat);
  basinPulseMesh.position.set(0.15, 0.2, earthR + 0.16);
  basinPulseMesh.scale.set(1.75, 0.72, 1);
  group.add(basinPulseMesh);

  // Quiet realistic starfield
  const rand = mulberry32(990008);
  const starCount = 420;
  const starPos = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    const theta = rand() * Math.PI * 2;
    const phi = Math.acos(2 * rand() - 1);
    const r = 56 + rand() * 24;
    starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    starPos[i * 3 + 1] = r * Math.cos(phi);
    starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
  }
  const starGeo = track(new THREE.BufferGeometry());
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  const starMat = track(new THREE.PointsMaterial({ color: '#e2ecf8', size: 0.16, transparent: true, opacity: 0.75 }));
  const stars = new THREE.Points(starGeo, starMat);
  group.add(stars);

  return {
    group,
    earthMesh,
    cloudsMesh,
    atmosphereMesh,
    basinPulseMesh,
    basinPulseMat,
    stars,
  };
}

// =============================================================================
// MASTER BUILDER FOR ALL 6 DOCUMENTARY STAGES
// =============================================================================
export function buildSeaThatVanishedFilmRig(scene: THREE.Scene, track: SeaTrackFn): SeaThatVanishedFilmRig {
  scene.background = new THREE.Color('#0c1e34');
  scene.environmentIntensity = 0.52;

  const { mesh: skyDome, mat: skyMat } = createSkyDomeShader(track);
  scene.add(skyDome);

  // Natural photographic sunlight + sky fill (carefully calibrated — zero blowout!)
  const hemiLight = new THREE.HemisphereLight('#a8d0eb', '#5d5342', 0.65);
  scene.add(hemiLight);

  const sunLight = new THREE.DirectionalLight('#fff2dc', 1.85);
  sunLight.position.set(18, 24, 14);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(1024, 1024);
  sunLight.shadow.camera.left = -26;
  sunLight.shadow.camera.right = 26;
  sunLight.shadow.camera.top = 18;
  sunLight.shadow.camera.bottom = -18;
  sunLight.shadow.camera.near = 2;
  sunLight.shadow.camera.far = 70;
  sunLight.shadow.bias = -0.0005;
  scene.add(sunLight);

  const fillLight = new THREE.DirectionalLight('#84b5d8', 0.52);
  fillLight.position.set(-16, 12, -14);
  scene.add(fillLight);

  const basin = buildMediterraneanBasinStage(track);
  const cutaway = buildGeologicalCutawayStage(track);
  const cascade = buildZancleanCascadeStage(track);
  const underwater = buildUnderwaterRecoveryStage(track);
  const fieldEvidence = buildFieldEvidenceStage(track);
  const orbital = buildOrbitalEarthStage(track);

  scene.add(basin.group, cutaway.group, cascade.group, underwater.group, fieldEvidence.group, orbital.group);

  return {
    scene,
    skyDome,
    skyMat,
    sunLight,
    fillLight,
    hemiLight,
    basin,
    cutaway,
    cascade,
    underwater,
    fieldEvidence,
    orbital,
  };
}
