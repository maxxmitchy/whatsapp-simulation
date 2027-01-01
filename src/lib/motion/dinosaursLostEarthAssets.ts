import * as THREE from 'three';

export type DinoTrackFn = <T extends THREE.BufferGeometry | THREE.Material | THREE.Texture>(res: T) => T;

// =============================================================================
// DETERMINISTIC NOISE & MATH UTILITIES (ZERO-GC HELPERS)
// =============================================================================
export function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * clamp(t, 0, 1);
}

export function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hash2D(ix: number, iz: number): number {
  const h = Math.sin(ix * 127.1 + iz * 311.7) * 43758.5453123;
  return h - Math.floor(h);
}

function valueNoise2D(x: number, z: number): number {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uz = fz * fz * (3 - 2 * fz);
  const a = hash2D(ix, iz);
  const b = hash2D(ix + 1, iz);
  const c = hash2D(ix, iz + 1);
  const d = hash2D(ix + 1, iz + 1);
  return lerp(lerp(a, b, ux), lerp(c, d, ux), uz);
}

export function fbm(x: number, z: number, octaves = 4): number {
  let v = 0;
  let amp = 0.5;
  let freq = 1;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    v += valueNoise2D(x * freq, z * freq) * amp;
    norm += amp;
    amp *= 0.5;
    freq *= 2.04;
  }
  return v / norm;
}

type LonLat = readonly [number, number];

function pointInPolygon(x: number, y: number, poly: readonly LonLat[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i][0];
    const yi = poly[i][1];
    const xj = poly[j][0];
    const yj = poly[j][1];
    const intersect = yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi + 1e-9) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

// =============================================================================
// SHARED RIG INTERFACES
// =============================================================================
export interface ArticulatedDinosaurRig {
  root: THREE.Group;
  kind: 'hadrosaur' | 'ceratopsian';
  torso: THREE.Group;
  neckPivot: THREE.Group;
  headPivot: THREE.Group;
  jawPivot: THREE.Group;
  tailSegs: THREE.Group[];
  legFL: THREE.Group;
  legFR: THREE.Group;
  legBL: THREE.Group;
  legBR: THREE.Group;
  phase: number;
  baseX: number;
  baseZ: number;
  heading: number;
  speed: number;
}

export interface PterosaurRig {
  root: THREE.Group;
  wingL: THREE.Group;
  wingR: THREE.Group;
  orbitRadius: number;
  orbitCenterX: number;
  orbitCenterZ: number;
  baseY: number;
  speed: number;
  phase: number;
}

export interface BirdRig {
  root: THREE.Group;
  wingL: THREE.Group;
  wingR: THREE.Group;
  head: THREE.Group;
  mode: 'soar' | 'forage';
  baseX: number;
  baseY: number;
  baseZ: number;
  radius: number;
  speed: number;
  phase: number;
}

export interface MammalRig {
  root: THREE.Group;
  body: THREE.Group;
  head: THREE.Group;
  tail: THREE.Group;
  legs: THREE.Group[];
  burrowX: number;
  burrowZ: number;
  dirX: number;
  dirZ: number;
  phase: number;
}

export interface CrocodilianRig {
  root: THREE.Group;
  head: THREE.Group;
  tailSegs: THREE.Group[];
  legs: THREE.Group[];
}

export interface DeerRig {
  root: THREE.Group;
  neck: THREE.Group;
  head: THREE.Group;
  legs: THREE.Group[];
}

export interface CretaceousWorldRig {
  group: THREE.Group;
  terrainMesh: THREE.Mesh;
  terrainMat: THREE.MeshStandardMaterial;
  waterMesh: THREE.Mesh;
  waterMat: THREE.MeshPhysicalMaterial;
  waterBasePos: Float32Array;
  foliageMat: THREE.MeshStandardMaterial;
  fernMat: THREE.MeshStandardMaterial;
  dinosaurs: ArticulatedDinosaurRig[];
  pterosaurs: PterosaurRig[];
  marineReptile: THREE.Group;
  marineFish: THREE.InstancedMesh;
  marineFishData: Array<{ x: number; y: number; z: number; speed: number; phase: number; scale: number }>;
  modernBirds: BirdRig[];
  modernDeer: DeerRig;
  ashParticles: THREE.InstancedMesh;
  ashData: Array<{ x: number; y: number; z: number; speed: number; drift: number; phase: number; scale: number }>;
  darknessVeil: THREE.Mesh;
  darknessVeilMat: THREE.MeshBasicMaterial;
  foodWebGroup: THREE.Group;
  foodWebNodes: THREE.Mesh[];
  foodWebLinks: THREE.Mesh[];
}

export interface OrbitalAsteroidRig {
  group: THREE.Group;
  earthMesh: THREE.Mesh;
  cloudsMesh: THREE.Mesh;
  atmosphereMesh: THREE.Mesh;
  asteroidGroup: THREE.Group;
  asteroidMesh: THREE.Mesh;
  trajectoryGroup: THREE.Group;
  targetRing: THREE.Mesh;
  targetRingMat: THREE.MeshBasicMaterial;
  stars: THREE.Points;
}

export interface ImpactCraterRig {
  group: THREE.Group;
  shelfMesh: THREE.Mesh;
  shelfBasePos: Float32Array;
  shelfColors: Float32Array;
  seaMesh: THREE.Mesh;
  seaBasePos: Float32Array;
  bolideGroup: THREE.Group;
  bolidePlasmaMat: THREE.MeshBasicMaterial;
  bolideWakeMat: THREE.MeshBasicMaterial;
  shockRingMesh: THREE.Mesh;
  shockRingMat: THREE.MeshBasicMaterial;
  ejectaCurtainMesh: THREE.Mesh;
  ejectaCurtainBase: Float32Array;
  ejectaCurtainMat: THREE.MeshStandardMaterial;
  vaporPlumeMesh: THREE.Mesh;
  vaporPlumeMat: THREE.MeshBasicMaterial;
  ballisticDebris: THREE.InstancedMesh;
  debrisData: Array<{ angle: number; speed: number; elev: number; scale: number; phase: number }>;
  impactGlowLight: THREE.PointLight;
}

export interface ConsequencesSpreadRig {
  group: THREE.Group;
  gulfTerrain: THREE.Mesh;
  gulfWater: THREE.Mesh;
  gulfWaterBase: Float32Array;
  seismicRingMesh: THREE.Mesh;
  seismicRingMat: THREE.MeshBasicMaterial;
  ejectaArcMesh: THREE.Mesh;
  ejectaArcMat: THREE.MeshBasicMaterial;
  reentryStreaks: THREE.InstancedMesh;
  streakData: Array<{ x0: number; y0: number; z0: number; vx: number; vy: number; vz: number; phase: number; len: number }>;
  emberHaze: THREE.InstancedMesh;
  emberData: Array<{ x: number; y: number; z: number; phase: number; scale: number }>;
}

export interface SurvivorsWetlandRig {
  group: THREE.Group;
  waterMesh: THREE.Mesh;
  waterBasePos: Float32Array;
  mammals: MammalRig[];
  crocodilian: CrocodilianRig;
  birds: BirdRig[];
  pioneerFerns: THREE.Group[];
  sunbeams: THREE.Mesh[];
  sunbeamMat: THREE.MeshBasicMaterial;
}

export interface ScientificEvidenceRig {
  group: THREE.Group;
  rigGroup: THREE.Group;
  drillPipe: THREE.Mesh;
  oceanMesh: THREE.Mesh;
  oceanBasePos: Float32Array;
  seismicCutawayGroup: THREE.Group;
  seismicPulseLight: THREE.PointLight;
  coreShowcaseGroup: THREE.Group;
  coreCylinder: THREE.Group;
  shockedQuartzGroup: THREE.Group;
  scientistA: { root: THREE.Group; head: THREE.Group; armR: THREE.Group };
  scientistB: { root: THREE.Group; head: THREE.Group; armL: THREE.Group };
}

export interface DinosaursLostEarthFilmRig {
  scene: THREE.Scene;
  skyDome: THREE.Mesh;
  skyMat: THREE.ShaderMaterial;
  sunLight: THREE.DirectionalLight;
  fillLight: THREE.DirectionalLight;
  hemiLight: THREE.HemisphereLight;
  cretaceous: CretaceousWorldRig;
  orbital: OrbitalAsteroidRig;
  impact: ImpactCraterRig;
  spread: ConsequencesSpreadRig;
  survivors: SurvivorsWetlandRig;
  evidence: ScientificEvidenceRig;
}

// =============================================================================
// PROCEDURAL PBR TEXTURES (ZERO 404, HIGH ANISOTROPY, SRGB ALBEDO)
// =============================================================================
function createSkyDomeShader(track: DinoTrackFn): { mesh: THREE.Mesh; mat: THREE.ShaderMaterial } {
  const mat = track(
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        uTop: { value: new THREE.Color('#215284') },
        uHorizon: { value: new THREE.Color('#b9d4e6') },
        uBottom: { value: new THREE.Color('#1d2e3d') },
        uSunDir: { value: new THREE.Vector3(0.55, 0.35, -0.75).normalize() },
        uSunColor: { value: new THREE.Color('#ffe5be') },
        uSunIntensity: { value: 0.34 },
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
        uniform vec3 uTop;
        uniform vec3 uHorizon;
        uniform vec3 uBottom;
        uniform vec3 uSunDir;
        uniform vec3 uSunColor;
        uniform float uSunIntensity;
        varying vec3 vWorldDir;
        void main() {
          vec3 d = normalize(vWorldDir);
          float h = clamp(d.y, -1.0, 1.0);
          vec3 sky = h >= 0.0
            ? mix(uHorizon, uTop, pow(h, 0.55))
            : mix(uHorizon, uBottom, pow(-h, 0.45));
          float sunAmt = max(dot(d, normalize(uSunDir)), 0.0);
          sky += uSunColor * (pow(sunAmt, 10.0) * 0.28 + pow(sunAmt, 140.0) * 0.56) * uSunIntensity;
          if (h > 0.02) {
            vec2 uv = d.xz / (h + 0.18);
            float c1 = sin(uv.x * 1.9 + sin(uv.y * 1.4)) * cos(uv.y * 2.3 - uv.x * 0.7);
            float c2 = sin(uv.x * 4.2 - uv.y * 3.1) * 0.5 + 0.5;
            float cloudMask = smoothstep(0.28, 0.85, c1 * 0.55 + c2 * 0.45) * smoothstep(0.02, 0.24, h) * (1.0 - smoothstep(0.55, 0.92, h));
            vec3 cloudCol = mix(uHorizon * 1.08, uSunColor * 1.04, 0.28 + pow(sunAmt, 3.0) * 0.55);
            sky = mix(sky, cloudCol, cloudMask * 0.34 * clamp(uSunIntensity * 2.2, 0.08, 1.0));
          }
          gl_FragColor = vec4(sky, 1.0);
        }
      `,
    }),
  );
  const mesh = new THREE.Mesh(track(new THREE.SphereGeometry(165, 48, 28)), mat);
  return { mesh, mat };
}

function createWaterRippleBumpTexture(track: DinoTrackFn, seed = 66101): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  const d = img.data;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const v = y / size;
      const w1 = Math.sin((u * 6 + v * 2.5) * Math.PI * 2 + seed) * 0.35;
      const w2 = Math.cos((u * 3 - v * 7) * Math.PI * 2) * 0.25;
      const n = fbm(u * 14 + 3.1, v * 14 + 7.4, 3) * 0.4;
      const val = clamp(Math.round((0.5 + w1 * 0.4 + w2 * 0.35 + (n - 0.2) * 0.7) * 255), 0, 255);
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
  tex.repeat.set(9, 7);
  return tex;
}

function createReptileSkinTexture(
  track: DinoTrackFn,
  baseHex: string,
  mottleHex: string,
  bellyHex: string,
  seed: number,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, baseHex);
  grad.addColorStop(0.55, mottleHex);
  grad.addColorStop(1, bellyHex);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  const rand = mulberry32(seed);
  // Subtle natural countershading stripes & pebbled scales
  for (let i = 0; i < 65; i++) {
    const x = rand() * 256;
    const y = rand() * 170;
    const rx = 6 + rand() * 22;
    const ry = 3 + rand() * 10;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(32, 28, 22, 0.22)' : 'rgba(182, 168, 134, 0.16)';
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, (rand() - 0.5) * 0.6, 0, Math.PI * 2);
    ctx.fill();
  }
  for (let i = 0; i < 420; i++) {
    const x = rand() * 256;
    const y = rand() * 256;
    const r = 1.1 + rand() * 2.1;
    ctx.fillStyle = i % 3 === 0 ? 'rgba(20, 18, 14, 0.18)' : 'rgba(218, 206, 178, 0.10)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = track(new THREE.CanvasTexture(canvas));
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function createBarkTexture(track: DinoTrackFn): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#4f3f30';
  ctx.fillRect(0, 0, 256, 256);
  const rand = mulberry32(4421);
  for (let i = 0; i < 160; i++) {
    const x = rand() * 256;
    const w = 2 + rand() * 5;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(28, 20, 14, 0.35)' : 'rgba(116, 98, 76, 0.22)';
    ctx.fillRect(x, 0, w, 256);
  }
  const tex = track(new THREE.CanvasTexture(canvas));
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function createSoftRadialTexture(
  track: DinoTrackFn,
  innerRgba: string,
  midRgba: string,
  outerRgba: string,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const g = ctx.createRadialGradient(64, 64, 3, 64, 64, 62);
  g.addColorStop(0, innerRgba);
  g.addColorStop(0.45, midRgba);
  g.addColorStop(1, outerRgba);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = track(new THREE.CanvasTexture(canvas));
  return tex;
}

function createRockStrataTexture(
  track: DinoTrackFn,
  baseHex: string,
  aHex: string,
  bHex: string,
  seed = 7701,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 512, 256);
  const rand = mulberry32(seed);
  for (let y = 0; y < 256; y += 3) {
    ctx.fillStyle = Math.sin(y * 0.14) > 0 ? aHex : bHex;
    ctx.globalAlpha = 0.22 + rand() * 0.22;
    ctx.fillRect(0, y, 512, 2 + rand() * 3);
  }
  ctx.globalAlpha = 1;
  const tex = track(new THREE.CanvasTexture(canvas));
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  return tex;
}

// =============================================================================
// CRETACEOUS VALLEY HEIGHTFIELD (SHARED FOR GROUNDING EVERY ANIMAL & TREE!)
// =============================================================================
export function sampleCretaceousGroundY(x: number, z: number): number {
  // Coastal shelf slopes down toward +X / -Z ocean estuary; gentle meadow at x in [-12, 4], z in [-6, 10]
  const coastSlope = smoothstep(5.5, 17.5, x) * -2.6;
  const backRidge = smoothstep(-4.0, -24.0, z) * 4.8 * (1 - smoothstep(4.0, 14.0, x) * 0.7);
  const leftHill = smoothstep(-10.0, -26.0, x) * 5.2;
  const micro = (fbm(x * 0.11 + 4.2, z * 0.11 + 8.7, 4) - 0.5) * 1.15;
  // River channel meandering gently across meadow toward estuary
  const riverZ = 1.8 + Math.sin(x * 0.18) * 1.4;
  const riverDist = Math.abs(z - riverZ);
  const riverCarve = x > -6 && x < 14 ? (1 - smoothstep(0.9, 2.8, riverDist)) * -0.58 : 0;
  return 0.42 + coastSlope + backRidge + leftHill + micro + riverCarve;
}

// =============================================================================
// REALISTIC COMPOSITE 3D DINOSAURS & PREHISTORIC ANIMALS (NO TOYS!)
// =============================================================================
function createTaperedLimb(
  track: DinoTrackFn,
  mat: THREE.Material,
  topR: number,
  midR: number,
  botR: number,
  upperLen: number,
  lowerLen: number,
  withToes = true,
): THREE.Group {
  const pivot = new THREE.Group();
  // Smooth rounded shoulder / hip joint cap so limb blends seamlessly into torso
  const shoulderJoint = new THREE.Mesh(track(new THREE.SphereGeometry(topR * 1.12, 10, 8)), mat);
  shoulderJoint.scale.set(0.95, 1.05, 1.15);
  pivot.add(shoulderJoint);

  const upper = new THREE.Mesh(track(new THREE.CylinderGeometry(topR, midR, upperLen, 12)), mat);
  upper.position.y = -upperLen * 0.5;
  upper.rotation.x = 0.16;
  upper.castShadow = true;
  pivot.add(upper);

  const kneeJoint = new THREE.Mesh(track(new THREE.SphereGeometry(midR * 0.98, 10, 8)), mat);
  kneeJoint.position.set(0, -upperLen * 0.96, -upperLen * 0.08);
  pivot.add(kneeJoint);

  const lower = new THREE.Mesh(track(new THREE.CylinderGeometry(midR * 0.9, botR, lowerLen, 12)), mat);
  lower.position.set(0, -upperLen - lowerLen * 0.42, -upperLen * 0.1);
  lower.rotation.x = -0.14;
  lower.castShadow = true;
  pivot.add(lower);

  if (withToes) {
    const footY = -upperLen - lowerLen * 0.88;
    for (const ang of [-0.32, 0, 0.32]) {
      const toe = new THREE.Mesh(track(new THREE.ConeGeometry(botR * 0.62, botR * 2.4, 7)), mat);
      toe.rotation.x = Math.PI * 0.5;
      toe.rotation.z = ang;
      toe.position.set(Math.sin(ang) * botR * 0.8, footY, botR * 0.9);
      pivot.add(toe);
    }
  }
  return pivot;
}

function buildHadrosaurRig(
  track: DinoTrackFn,
  skinMat: THREE.MeshStandardMaterial,
  eyeMat: THREE.MeshStandardMaterial,
  scale: number,
  phase: number,
  baseX: number,
  baseZ: number,
  heading: number,
  speed: number,
): ArticulatedDinosaurRig {
  const root = new THREE.Group();
  const torso = new THREE.Group();
  torso.position.y = 1.62;
  root.add(torso);

  // Sculpted organic barrel torso using LatheGeometry (authentic Edmontosaurus proportions)
  const bodyPts = [
    new THREE.Vector2(0.05, -1.55),
    new THREE.Vector2(0.42, -1.15),
    new THREE.Vector2(0.74, -0.45),
    new THREE.Vector2(0.82, 0.15),
    new THREE.Vector2(0.68, 0.85),
    new THREE.Vector2(0.44, 1.32),
    new THREE.Vector2(0.18, 1.55),
  ];
  const bodyGeo = track(new THREE.LatheGeometry(bodyPts, 16));
  bodyGeo.rotateX(Math.PI / 2);
  bodyGeo.scale(0.82, 1.06, 1.0);
  const bodyMesh = new THREE.Mesh(bodyGeo, skinMat);
  bodyMesh.castShadow = true;
  bodyMesh.receiveShadow = true;
  torso.add(bodyMesh);

  // Muscular hip haunches
  const hipL = new THREE.Mesh(track(new THREE.SphereGeometry(0.52, 12, 10)), skinMat);
  hipL.scale.set(0.72, 1.12, 1.25);
  hipL.position.set(0.42, -0.1, -0.58);
  const hipR = hipL.clone();
  hipR.position.x = -0.42;
  torso.add(hipL, hipR);

  // Smooth 4-segment muscular counterbalancing tail with overlapping rounded joint spheres
  const tailSegs: THREE.Group[] = [];
  let tailParent: THREE.Object3D = torso;
  const tailLengths = [0.95, 0.88, 0.82, 0.78];
  const tailRadii = [0.46, 0.33, 0.22, 0.12, 0.025];
  for (let i = 0; i < 4; i++) {
    const seg = new THREE.Group();
    seg.position.set(0, i === 0 ? 0.04 : 0, i === 0 ? -1.16 : -tailLengths[i - 1] * 0.82);
    const joint = new THREE.Mesh(track(new THREE.SphereGeometry(tailRadii[i] * 0.96, 10, 8)), skinMat);
    joint.scale.set(0.76, 1.14, 1.05);
    const geo = track(new THREE.CylinderGeometry(tailRadii[i + 1], tailRadii[i], tailLengths[i], 12));
    geo.rotateX(-Math.PI / 2);
    geo.scale(0.76, 1.14, 1);
    const mesh = new THREE.Mesh(geo, skinMat);
    mesh.position.z = -tailLengths[i] * 0.48;
    mesh.castShadow = true;
    seg.add(joint, mesh);
    tailParent.add(seg);
    tailSegs.push(seg);
    tailParent = seg;
  }

  // Smooth S-curved muscular neck + sculpted organic duck-billed Edmontosaurus skull
  const neckPivot = new THREE.Group();
  neckPivot.position.set(0, 0.16, 1.16);
  torso.add(neckPivot);

  const neckBaseJoint = new THREE.Mesh(track(new THREE.SphereGeometry(0.41, 12, 10)), skinMat);
  neckBaseJoint.scale.set(0.84, 1.0, 1.15);
  neckPivot.add(neckBaseJoint);

  const neckLower = new THREE.Mesh(track(new THREE.CapsuleGeometry(0.29, 0.58, 8, 12)), skinMat);
  neckLower.rotation.x = 0.72;
  neckLower.position.set(0, 0.24, 0.34);
  neckLower.castShadow = true;
  neckPivot.add(neckLower);

  const neckUpper = new THREE.Mesh(track(new THREE.CapsuleGeometry(0.21, 0.52, 8, 12)), skinMat);
  neckUpper.rotation.x = 0.3;
  neckUpper.position.set(0, 0.68, 0.64);
  neckUpper.castShadow = true;
  neckPivot.add(neckUpper);

  const headPivot = new THREE.Group();
  headPivot.position.set(0, 1.0, 0.78);
  neckPivot.add(headPivot);

  const craniumPts = [
    new THREE.Vector2(0.02, -0.22),
    new THREE.Vector2(0.18, -0.1),
    new THREE.Vector2(0.21, 0.1),
    new THREE.Vector2(0.16, 0.34),
    new THREE.Vector2(0.14, 0.58),
    new THREE.Vector2(0.17, 0.72),
    new THREE.Vector2(0.04, 0.8),
  ];
  const craniumGeo = track(new THREE.LatheGeometry(craniumPts, 14));
  craniumGeo.rotateX(Math.PI / 2 + 0.14);
  craniumGeo.scale(0.92, 0.82, 1.0);
  const cranium = new THREE.Mesh(craniumGeo, skinMat);
  cranium.position.set(0, 0.04, 0.06);
  cranium.castShadow = true;
  headPivot.add(cranium);

  const jawPivot = new THREE.Group();
  jawPivot.position.set(0, -0.08, 0.12);
  const jaw = new THREE.Mesh(track(new THREE.CapsuleGeometry(0.085, 0.44, 6, 10)), skinMat);
  jaw.rotation.x = Math.PI / 2 + 0.12;
  jaw.scale.set(1.18, 0.68, 1);
  jaw.position.set(0, -0.05, 0.3);
  jawPivot.add(jaw);
  headPivot.add(jawPivot);

  // Small realistic dark eyes tucked beneath brow ridges
  for (const side of [-1, 1]) {
    const brow = new THREE.Mesh(track(new THREE.SphereGeometry(0.06, 8, 6)), skinMat);
    brow.scale.set(0.7, 0.5, 1.6);
    brow.position.set(side * 0.145, 0.11, 0.2);
    const eye = new THREE.Mesh(track(new THREE.SphereGeometry(0.036, 8, 8)), eyeMat);
    eye.position.set(side * 0.16, 0.07, 0.22);
    headPivot.add(brow, eye);
  }

  // Articulated hind legs & smaller browsing forelimbs
  const legBL = createTaperedLimb(track, skinMat, 0.26, 0.17, 0.12, 0.88, 0.86, true);
  legBL.position.set(0.46, -0.14, -0.56);
  const legBR = createTaperedLimb(track, skinMat, 0.26, 0.17, 0.12, 0.88, 0.86, true);
  legBR.position.set(-0.46, -0.14, -0.56);

  const legFL = createTaperedLimb(track, skinMat, 0.16, 0.11, 0.08, 0.68, 0.72, false);
  legFL.position.set(0.38, -0.22, 0.86);
  const legFR = createTaperedLimb(track, skinMat, 0.16, 0.11, 0.08, 0.68, 0.72, false);
  legFR.position.set(-0.38, -0.22, 0.86);

  torso.add(legBL, legBR, legFL, legFR);
  root.scale.setScalar(scale);

  return {
    root,
    kind: 'hadrosaur',
    torso,
    neckPivot,
    headPivot,
    jawPivot,
    tailSegs,
    legFL,
    legFR,
    legBL,
    legBR,
    phase,
    baseX,
    baseZ,
    heading,
    speed,
  };
}

function buildCeratopsianRig(
  track: DinoTrackFn,
  skinMat: THREE.MeshStandardMaterial,
  hornMat: THREE.MeshStandardMaterial,
  eyeMat: THREE.MeshStandardMaterial,
  scale: number,
  phase: number,
  baseX: number,
  baseZ: number,
  heading: number,
  speed: number,
): ArticulatedDinosaurRig {
  const root = new THREE.Group();
  const torso = new THREE.Group();
  torso.position.y = 1.44;
  root.add(torso);

  // Heavy muscular quadrupedal torso
  const bodyPts = [
    new THREE.Vector2(0.06, -1.42),
    new THREE.Vector2(0.55, -0.95),
    new THREE.Vector2(0.92, -0.15),
    new THREE.Vector2(0.88, 0.68),
    new THREE.Vector2(0.58, 1.24),
    new THREE.Vector2(0.24, 1.44),
  ];
  const bodyGeo = track(new THREE.LatheGeometry(bodyPts, 16));
  bodyGeo.rotateX(Math.PI / 2);
  bodyGeo.scale(0.94, 0.98, 1.0);
  const bodyMesh = new THREE.Mesh(bodyGeo, skinMat);
  bodyMesh.castShadow = true;
  bodyMesh.receiveShadow = true;
  torso.add(bodyMesh);

  // Smooth muscular tapering tail (3 overlapping segments with joint spheres — zero staircase step!)
  const tailSegs: THREE.Group[] = [];
  let tailParent: THREE.Object3D = torso;
  const cRadii = [0.44, 0.30, 0.16, 0.035];
  for (let i = 0; i < 3; i++) {
    const seg = new THREE.Group();
    seg.position.set(0, i === 0 ? -0.04 : -0.05, i === 0 ? -1.14 : -0.52);
    const joint = new THREE.Mesh(track(new THREE.SphereGeometry(cRadii[i] * 0.96, 10, 8)), skinMat);
    joint.scale.set(0.92, 0.96, 1.05);
    const g = track(new THREE.CylinderGeometry(cRadii[i + 1], cRadii[i], 0.64, 12));
    g.rotateX(-Math.PI / 2 - 0.1);
    const m = new THREE.Mesh(g, skinMat);
    m.position.z = -0.3;
    m.castShadow = true;
    seg.add(joint, m);
    tailParent.add(seg);
    tailSegs.push(seg);
    tailParent = seg;
  }

  // Heavy muscular neck + scalloped bony frill + curved brow horns + hooked parrot beak
  const neckPivot = new THREE.Group();
  neckPivot.position.set(0, 0.06, 1.18);
  torso.add(neckPivot);

  const neckMesh = new THREE.Mesh(track(new THREE.CapsuleGeometry(0.44, 0.36, 8, 12)), skinMat);
  neckMesh.rotation.x = Math.PI / 2;
  neckMesh.position.z = 0.22;
  neckPivot.add(neckMesh);

  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.06, 0.48);
  neckPivot.add(headPivot);

  // Sculpted bony neck frill with rounded epoccipital bosses around perimeter
  const frillShape = new THREE.Shape();
  frillShape.moveTo(-0.54, -0.14);
  frillShape.quadraticCurveTo(-0.88, 0.48, -0.52, 0.96);
  frillShape.quadraticCurveTo(0, 1.14, 0.52, 0.96);
  frillShape.quadraticCurveTo(0.88, 0.48, 0.54, -0.14);
  frillShape.closePath();
  const frillGeo = track(
    new THREE.ExtrudeGeometry(frillShape, { depth: 0.11, bevelEnabled: true, bevelSize: 0.045, bevelThickness: 0.045 }),
  );
  const frill = new THREE.Mesh(frillGeo, skinMat);
  frill.position.set(0, 0.04, -0.06);
  frill.rotation.x = -0.54;
  frill.castShadow = true;
  headPivot.add(frill);

  for (let b = -4; b <= 4; b++) {
    const ang = (b / 4) * 1.18;
    const boss = new THREE.Mesh(track(new THREE.ConeGeometry(0.055, 0.11, 6)), hornMat);
    boss.position.set(Math.sin(ang) * 0.72, 0.42 + Math.cos(ang) * 0.54, -0.22 - Math.cos(ang) * 0.34);
    boss.rotation.z = -ang;
    boss.rotation.x = -0.54;
    headPivot.add(boss);
  }

  // Sculpted organic ceratopsian skull (LatheGeometry — zero boxy look!) + hooked keratin beak
  const skullPts = [
    new THREE.Vector2(0.04, -0.18),
    new THREE.Vector2(0.32, 0.02),
    new THREE.Vector2(0.35, 0.28),
    new THREE.Vector2(0.28, 0.58),
    new THREE.Vector2(0.18, 0.84),
    new THREE.Vector2(0.05, 1.02),
  ];
  const skullGeo = track(new THREE.LatheGeometry(skullPts, 14));
  skullGeo.rotateX(Math.PI / 2 + 0.12);
  skullGeo.scale(0.86, 0.78, 1.0);
  const skull = new THREE.Mesh(skullGeo, skinMat);
  skull.position.set(0, 0.02, 0.05);
  skull.castShadow = true;

  const beak = new THREE.Mesh(track(new THREE.ConeGeometry(0.17, 0.44, 10)), hornMat);
  beak.rotation.x = Math.PI / 2 + 0.42;
  beak.scale.set(0.82, 1, 1.15);
  beak.position.set(0, -0.14, 0.96);
  headPivot.add(skull, beak);

  // Two curved forward-sweeping brow horns (TubeGeometry!) + nasal horn
  for (const side of [-1, 1]) {
    const hornCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.22, 0.22, 0.34),
      new THREE.Vector3(side * 0.29, 0.34, 0.72),
      new THREE.Vector3(side * 0.26, 0.46, 1.12),
    ]);
    const hGeo = track(new THREE.TubeGeometry(hornCurve, 12, 0.052, 8, false));
    // Taper horn radius smoothly toward tip
    const hPos = hGeo.attributes.position as THREE.BufferAttribute;
    for (let v = 0; v < hPos.count; v++) {
      const vz = hPos.getZ(v);
      const frac = clamp((vz - 0.34) / 0.78, 0, 1);
      const center = hornCurve.getPoint(frac);
      const taper = 1 - frac * 0.88;
      hPos.setXYZ(
        v,
        center.x + (hPos.getX(v) - center.x) * taper,
        center.y + (hPos.getY(v) - center.y) * taper,
        center.z + (hPos.getZ(v) - center.z) * taper,
      );
    }
    hGeo.computeVertexNormals();
    const browHorn = new THREE.Mesh(hGeo, hornMat);
    browHorn.castShadow = true;
    headPivot.add(browHorn);

    const eye = new THREE.Mesh(track(new THREE.SphereGeometry(0.042, 8, 8)), eyeMat);
    eye.position.set(side * 0.28, 0.06, 0.4);
    headPivot.add(eye);
  }
  const nasalHorn = new THREE.Mesh(track(new THREE.ConeGeometry(0.058, 0.34, 10)), hornMat);
  nasalHorn.rotation.x = 0.28;
  nasalHorn.position.set(0, 0.17, 0.86);
  headPivot.add(nasalHorn);

  const jawPivot = new THREE.Group();
  jawPivot.position.set(0, -0.18, 0.22);
  const jaw = new THREE.Mesh(track(new THREE.CapsuleGeometry(0.12, 0.44, 6, 10)), skinMat);
  jaw.rotation.x = Math.PI / 2 + 0.08;
  jaw.scale.set(1.22, 0.72, 1);
  jaw.position.z = 0.3;
  jawPivot.add(jaw);
  headPivot.add(jawPivot);

  // Four stout quadrupedal pillar limbs
  const legBL = createTaperedLimb(track, skinMat, 0.28, 0.2, 0.15, 0.72, 0.76, true);
  legBL.position.set(0.56, -0.12, -0.66);
  const legBR = createTaperedLimb(track, skinMat, 0.28, 0.2, 0.15, 0.72, 0.76, true);
  legBR.position.set(-0.56, -0.12, -0.66);
  const legFL = createTaperedLimb(track, skinMat, 0.26, 0.19, 0.14, 0.68, 0.72, true);
  legFL.position.set(0.58, -0.16, 0.66);
  const legFR = createTaperedLimb(track, skinMat, 0.26, 0.19, 0.14, 0.68, 0.72, true);
  legFR.position.set(-0.58, -0.16, 0.66);
  torso.add(legBL, legBR, legFL, legFR);

  root.scale.setScalar(scale);

  return {
    root,
    kind: 'ceratopsian',
    torso,
    neckPivot,
    headPivot,
    jawPivot,
    tailSegs,
    legFL,
    legFR,
    legBL,
    legBR,
    phase,
    baseX,
    baseZ,
    heading,
    speed,
  };
}

function buildPterosaurRig(
  track: DinoTrackFn,
  bodyMat: THREE.Material,
  wingMat: THREE.Material,
  orbitRadius: number,
  orbitCenterX: number,
  orbitCenterZ: number,
  baseY: number,
  speed: number,
  phase: number,
): PterosaurRig {
  const root = new THREE.Group();
  const body = new THREE.Mesh(track(new THREE.ConeGeometry(0.14, 0.78, 8)), bodyMat);
  body.rotation.x = Math.PI / 2;
  root.add(body);

  // Iconic Pteranodon cranial crest + elongated beak
  const head = new THREE.Mesh(track(new THREE.ConeGeometry(0.08, 0.92, 6)), bodyMat);
  head.rotation.x = Math.PI / 2 - 0.08;
  head.position.set(0, 0.08, 0.68);
  const crest = new THREE.Mesh(track(new THREE.ConeGeometry(0.07, 0.62, 6)), bodyMat);
  crest.rotation.x = -Math.PI / 2 + 0.24;
  crest.position.set(0, 0.18, 0.16);
  root.add(head, crest);

  // Swept aerodynamic membrane wings
  const wingShape = new THREE.Shape();
  wingShape.moveTo(0, 0.18);
  wingShape.lineTo(1.75, -0.08);
  wingShape.lineTo(1.25, -0.44);
  wingShape.quadraticCurveTo(0.52, -0.34, 0, -0.26);
  wingShape.closePath();
  const wingGeoL = track(new THREE.ShapeGeometry(wingShape));
  wingGeoL.rotateX(-Math.PI / 2);

  const wingL = new THREE.Group();
  wingL.position.set(0.08, 0.04, 0.08);
  wingL.add(new THREE.Mesh(wingGeoL, wingMat));

  const wingR = new THREE.Group();
  wingR.position.set(-0.08, 0.04, 0.08);
  const wingRMesh = new THREE.Mesh(wingGeoL, wingMat);
  wingRMesh.scale.x = -1;
  wingR.add(wingRMesh);

  root.add(wingL, wingR);

  return { root, wingL, wingR, orbitRadius, orbitCenterX, orbitCenterZ, baseY, speed, phase };
}

function buildBirdRig(
  track: DinoTrackFn,
  bodyMat: THREE.Material,
  wingMat: THREE.Material,
  beakMat: THREE.Material,
  mode: 'soar' | 'forage',
  baseX: number,
  baseY: number,
  baseZ: number,
  radius: number,
  speed: number,
  phase: number,
  scale = 1,
): BirdRig {
  const root = new THREE.Group();
  const body = new THREE.Mesh(track(new THREE.SphereGeometry(0.16, 10, 8)), bodyMat);
  body.scale.set(0.76, 0.72, 1.55);
  root.add(body);

  const tail = new THREE.Mesh(track(new THREE.ConeGeometry(0.13, 0.32, 6)), wingMat);
  tail.rotation.x = -Math.PI / 2 + 0.14;
  tail.scale.set(1.25, 1, 0.25);
  tail.position.set(0, 0.02, -0.32);
  root.add(tail);

  const head = new THREE.Group();
  head.position.set(0, 0.09, 0.22);
  const skull = new THREE.Mesh(track(new THREE.SphereGeometry(0.088, 8, 8)), bodyMat);
  const beak = new THREE.Mesh(track(new THREE.ConeGeometry(0.028, 0.12, 6)), beakMat);
  beak.rotation.x = Math.PI / 2;
  beak.position.set(0, -0.01, 0.11);
  head.add(skull, beak);
  root.add(head);

  const wShape = new THREE.Shape();
  wShape.moveTo(0, 0.11);
  wShape.quadraticCurveTo(0.32, 0.18, 0.78, -0.04);
  wShape.quadraticCurveTo(0.45, -0.22, 0, -0.14);
  wShape.closePath();
  const wGeo = track(new THREE.ShapeGeometry(wShape));
  wGeo.rotateX(-Math.PI / 2);

  const wingL = new THREE.Group();
  wingL.position.set(0.09, 0.04, 0.04);
  wingL.add(new THREE.Mesh(wGeo, wingMat));

  const wingR = new THREE.Group();
  wingR.position.set(-0.09, 0.04, 0.04);
  const wRMesh = new THREE.Mesh(wGeo, wingMat);
  wRMesh.scale.x = -1;
  wingR.add(wRMesh);

  root.add(wingL, wingR);
  root.scale.setScalar(scale);

  return { root, wingL, wingR, head, mode, baseX, baseY, baseZ, radius, speed, phase };
}

function buildModernDeerRig(track: DinoTrackFn): DeerRig {
  const root = new THREE.Group();
  const coatMat = track(new THREE.MeshStandardMaterial({ color: '#8d6c4d', roughness: 0.88, metalness: 0.01 }));
  const darkMat = track(new THREE.MeshStandardMaterial({ color: '#3b2c20', roughness: 0.85 }));

  const body = new THREE.Mesh(track(new THREE.CapsuleGeometry(0.32, 0.92, 8, 12)), coatMat);
  body.rotation.x = Math.PI / 2;
  body.position.y = 1.15;
  body.castShadow = true;
  root.add(body);

  const neck = new THREE.Group();
  neck.position.set(0, 1.24, 0.54);
  const neckMesh = new THREE.Mesh(track(new THREE.CapsuleGeometry(0.145, 0.56, 8, 12)), coatMat);
  neckMesh.rotation.x = 0.42;
  neckMesh.position.set(0, 0.28, 0.14);
  neck.add(neckMesh);

  const head = new THREE.Group();
  head.position.set(0, 0.6, 0.28);
  const skull = new THREE.Mesh(track(new THREE.SphereGeometry(0.11, 10, 8)), coatMat);
  skull.scale.set(0.85, 0.9, 1.35);
  const muzzle = new THREE.Mesh(track(new THREE.CapsuleGeometry(0.055, 0.16, 6, 10)), coatMat);
  muzzle.rotation.x = Math.PI / 2 + 0.18;
  muzzle.position.set(0, -0.03, 0.18);
  const nose = new THREE.Mesh(track(new THREE.SphereGeometry(0.038, 8, 6)), darkMat);
  nose.position.set(0, -0.05, 0.29);
  head.add(skull, muzzle, nose);
  const antlerMat = track(new THREE.MeshStandardMaterial({ color: '#c8b89b', roughness: 0.68 }));
  for (const s of [-1, 1]) {
    const ear = new THREE.Mesh(track(new THREE.ConeGeometry(0.042, 0.16, 8)), coatMat);
    ear.position.set(s * 0.095, 0.11, -0.03);
    ear.rotation.z = s * -0.52;
    const eye = new THREE.Mesh(track(new THREE.SphereGeometry(0.022, 6, 6)), darkMat);
    eye.position.set(s * 0.088, 0.03, 0.08);
    const beam = new THREE.Mesh(track(new THREE.CylinderGeometry(0.012, 0.018, 0.36, 6)), antlerMat);
    beam.position.set(s * 0.08, 0.24, -0.01);
    beam.rotation.z = s * -0.42;
    beam.rotation.x = -0.25;
    const tine = new THREE.Mesh(track(new THREE.CylinderGeometry(0.008, 0.012, 0.18, 6)), antlerMat);
    tine.position.set(s * 0.15, 0.32, 0.04);
    tine.rotation.x = 0.45;
    head.add(ear, eye, beam, tine);
  }
  neck.add(head);
  root.add(neck);

  const legs: THREE.Group[] = [];
  const legPos: Array<[number, number]> = [
    [0.2, 0.42],
    [-0.2, 0.42],
    [0.2, -0.44],
    [-0.2, -0.44],
  ];
  for (const [lx, lz] of legPos) {
    const lg = new THREE.Group();
    lg.position.set(lx, 1.05, lz);
    const upper = new THREE.Mesh(track(new THREE.CylinderGeometry(0.07, 0.045, 1.04, 8)), coatMat);
    upper.position.y = -0.52;
    const hoof = new THREE.Mesh(track(new THREE.CylinderGeometry(0.045, 0.05, 0.08, 8)), darkMat);
    hoof.position.y = -1.02;
    lg.add(upper, hoof);
    root.add(lg);
    legs.push(lg);
  }

  return { root, neck, head, legs };
}

// =============================================================================
// STAGE 1: LATE CRETACEOUS COASTAL VALLEY & ECOSYSTEM (Seq 01, Seq 05, Seq 08)
// =============================================================================
function buildCretaceousWorldStage(track: DinoTrackFn): CretaceousWorldRig {
  const group = new THREE.Group();
  group.name = 'cretaceous-world-stage';

  // Sculpted high-resolution coastal valley terrain
  const geo = track(new THREE.PlaneGeometry(66, 54, 150, 120));
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(pos.count * 3);
  const colMeadow = new THREE.Color('#4a6636');
  const colForest = new THREE.Color('#334c29');
  const colSand = new THREE.Color('#a89776');
  const colRock = new THREE.Color('#6c6457');
  const colTmp = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const y = sampleCretaceousGroundY(x, z);
    pos.setY(i, y);

    const n = fbm(x * 0.25 + 2.3, z * 0.25 + 5.1, 3);
    if (y < 0.08) {
      colTmp.copy(colSand).lerp(colRock, clamp(-y * 0.35 + n * 0.25, 0, 1));
    } else if (y > 2.4) {
      colTmp.copy(colForest).lerp(colRock, clamp((y - 2.4) / 3.8 + n * 0.2, 0, 1));
    } else {
      colTmp.copy(colMeadow).lerp(colForest, clamp(n * 0.85, 0, 1));
    }
    colors[i * 3] = colTmp.r;
    colors[i * 3 + 1] = colTmp.g;
    colors[i * 3 + 2] = colTmp.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();

  const groundBump = createWaterRippleBumpTexture(track, 9011);
  groundBump.repeat.set(14, 12);
  const terrainMat = track(
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      bumpMap: groundBump,
      bumpScale: 0.14,
      roughness: 0.92,
      metalness: 0.01,
      envMapIntensity: 0.28,
    }),
  );
  const terrainMesh = new THREE.Mesh(geo, terrainMat);
  terrainMesh.receiveShadow = true;
  group.add(terrainMesh);

  // Physically convincing Cretaceous shallow coastal water stretching seamlessly to the horizon
  const waterGeo = track(new THREE.PlaneGeometry(240, 240, 84, 72));
  waterGeo.rotateX(-Math.PI / 2);
  const waterBasePos = new Float32Array((waterGeo.attributes.position as THREE.BufferAttribute).array);
  const waveBump = createWaterRippleBumpTexture(track, 66202);
  waveBump.repeat.set(34, 34);
  const waterMat = track(
    new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#146a87'),
      bumpMap: waveBump,
      bumpScale: 0.08,
      roughness: 0.32,
      metalness: 0.06,
      clearcoat: 0,
      transparent: true,
      opacity: 0.9,
      envMapIntensity: 0.32,
    }),
  );
  const waterMesh = new THREE.Mesh(waterGeo, waterMat);
  waterMesh.position.set(55, -0.05, -18);
  waterMesh.receiveShadow = true;
  group.add(waterMesh);

  // Distant organic coastal mountain range sculpted with multi-octave FBM across the far horizon
  const headlandMat = track(new THREE.MeshStandardMaterial({ color: '#58747c', roughness: 0.96, metalness: 0.01 }));
  const ridgeGeo = track(new THREE.PlaneGeometry(210, 42, 72, 14));
  ridgeGeo.rotateX(-Math.PI / 2);
  const rPos = ridgeGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < rPos.count; i++) {
    const rx = rPos.getX(i);
    const rz = rPos.getZ(i);
    const envZ = Math.max(0, 1 - Math.abs(rz) / 21);
    const envX = Math.max(0, 1 - Math.pow(rx / 105, 4));
    const h = (fbm(rx * 0.045 + 3.1, rz * 0.08 + 1.4, 4) * 14.5 + Math.sin(rx * 0.075) * 2.2) * envZ * envZ * envX;
    rPos.setY(i, Math.max(-0.6, h - 0.6));
  }
  ridgeGeo.computeVertexNormals();
  const ridgeMesh = new THREE.Mesh(ridgeGeo, headlandMat);
  ridgeMesh.position.set(28, 0, -64);
  group.add(ridgeMesh);

  // Lush multi-tiered Late Cretaceous Conifers (smooth-shaded organic foliage boughs)
  const rand = mulberry32(660101);
  const barkTex = createBarkTexture(track);
  const barkMat = track(new THREE.MeshStandardMaterial({ map: barkTex, roughness: 0.92, metalness: 0.01 }));
  const foliageMat = track(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#4d7339'),
      roughness: 0.82,
      metalness: 0.01,
      envMapIntensity: 0.35,
    }),
  );
  const fernMat = track(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#649442'),
      roughness: 0.76,
      side: THREE.DoubleSide,
      envMapIntensity: 0.32,
    }),
  );

  const treePositions: Array<{ x: number; y: number; z: number; h: number; r: number }> = [];
  for (let i = 0; i < 88; i++) {
    const x = -26 + rand() * 34;
    const z = -22 + rand() * 36;
    // Keep foreground wildlife corridor clear for clean documentary framing
    if (x > -8.5 && x < 8.5 && z > -2.5 && z < 12.5) continue;
    const y = sampleCretaceousGroundY(x, z);
    if (y < 0.22) continue;
    treePositions.push({ x, y, z, h: 3.8 + rand() * 5.0, r: 1.05 + rand() * 0.95 });
  }

  const trunkGeo = track(new THREE.CylinderGeometry(0.11, 0.26, 1, 8));
  trunkGeo.translate(0, 0.5, 0);
  // Smooth indexed SphereGeometry sculpted into a natural drooping conifer bough tier
  const canopyGeo = track(new THREE.SphereGeometry(1.06, 14, 10));
  const cPos = canopyGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < cPos.count; i++) {
    const vx = cPos.getX(i);
    const vy = cPos.getY(i);
    const vz = cPos.getZ(i);
    const taper = vy > 0 ? 1 - vy * 0.42 : 1.08;
    const wave = 0.9 + 0.16 * Math.sin(Math.atan2(vz, vx) * 5.0 + vy * 2.5);
    cPos.setXYZ(i, vx * taper * wave, vy * 0.56 + 0.34, vz * taper * wave);
  }
  canopyGeo.computeVertexNormals();

  const trunks = new THREE.InstancedMesh(trunkGeo, barkMat, Math.max(1, treePositions.length));
  const canopyA = new THREE.InstancedMesh(canopyGeo, foliageMat, Math.max(1, treePositions.length));
  const canopyB = new THREE.InstancedMesh(canopyGeo, foliageMat, Math.max(1, treePositions.length));
  const canopyC = new THREE.InstancedMesh(canopyGeo, foliageMat, Math.max(1, treePositions.length));
  trunks.castShadow = true;
  canopyA.castShadow = true;
  canopyB.castShadow = true;

  const dummy = new THREE.Object3D();
  const tint = new THREE.Color();
  treePositions.forEach((tp, idx) => {
    dummy.position.set(tp.x, tp.y - 0.12, tp.z);
    dummy.rotation.set((rand() - 0.5) * 0.06, rand() * Math.PI * 2, (rand() - 0.5) * 0.06);
    dummy.scale.set(tp.r * 0.72, tp.h, tp.r * 0.72);
    dummy.updateMatrix();
    trunks.setMatrixAt(idx, dummy.matrix);

    const tiers = [
      { mesh: canopyA, fy: 0.44, sr: 1.18, sh: 0.34 },
      { mesh: canopyB, fy: 0.67, sr: 0.92, sh: 0.30 },
      { mesh: canopyC, fy: 0.86, sr: 0.64, sh: 0.26 },
    ];
    for (const tier of tiers) {
      dummy.position.set(tp.x, tp.y + tp.h * tier.fy, tp.z);
      dummy.rotation.set(0, rand() * Math.PI * 2, 0);
      dummy.scale.set(tp.r * tier.sr, tp.h * tier.sh, tp.r * tier.sr);
      dummy.updateMatrix();
      tier.mesh.setMatrixAt(idx, dummy.matrix);
      tint.setHSL(0.25 + (rand() - 0.5) * 0.04, 0.34 + rand() * 0.12, 0.34 + rand() * 0.14);
      tier.mesh.setColorAt(idx, tint);
    }
  });
  trunks.instanceMatrix.needsUpdate = true;
  canopyA.instanceMatrix.needsUpdate = true;
  canopyB.instanceMatrix.needsUpdate = true;
  canopyC.instanceMatrix.needsUpdate = true;
  if (canopyA.instanceColor) canopyA.instanceColor.needsUpdate = true;
  if (canopyB.instanceColor) canopyB.instanceColor.needsUpdate = true;
  if (canopyC.instanceColor) canopyC.instanceColor.needsUpdate = true;
  group.add(trunks, canopyA, canopyB, canopyC);

  // Lush arching prehistoric tree-fern fronds scattered across the valley floor
  const frondGeo = track(new THREE.PlaneGeometry(0.54, 1.38, 2, 6));
  const fPos = frondGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < fPos.count; i++) {
    const fy = fPos.getY(i) + 0.69;
    const u = fy / 1.38;
    fPos.setX(i, fPos.getX(i) * Math.sin(u * Math.PI));
    fPos.setY(i, fy * 0.72);
    fPos.setZ(i, u * u * 0.85);
  }
  frondGeo.computeVertexNormals();
  const fernCount = 210;
  const ferns = new THREE.InstancedMesh(frondGeo, fernMat, fernCount);
  let fIdx = 0;
  for (let c = 0; c < 42 && fIdx < fernCount; c++) {
    const cx = -13 + rand() * 21;
    const cz = -9 + rand() * 20;
    const cy = sampleCretaceousGroundY(cx, cz);
    if (cy < 0.12) continue;
    for (let k = 0; k < 5 && fIdx < fernCount; k++) {
      const ang = (k / 5) * Math.PI * 2 + rand() * 0.4;
      dummy.position.set(cx, cy - 0.04, cz);
      dummy.rotation.set(0.24 + rand() * 0.22, ang, 0);
      dummy.scale.setScalar(0.7 + rand() * 0.55);
      dummy.updateMatrix();
      ferns.setMatrixAt(fIdx, dummy.matrix);
      tint.setHSL(0.24 + (rand() - 0.5) * 0.04, 0.42, 0.36 + rand() * 0.12);
      ferns.setColorAt(fIdx, tint);
      fIdx++;
    }
  }
  ferns.count = fIdx;
  ferns.instanceMatrix.needsUpdate = true;
  if (ferns.instanceColor) ferns.instanceColor.needsUpdate = true;
  group.add(ferns);

  // Realistic Articulated Dinosaurs (3 Hadrosaurs + 1 Horned Ceratopsian — cleanly spaced, zero overlap!)
  const hadroTex = createReptileSkinTexture(track, '#6a744e', '#867d58', '#c6ba98', 661);
  const hadroMat = track(
    new THREE.MeshStandardMaterial({
      map: hadroTex,
      bumpMap: hadroTex,
      bumpScale: 0.045,
      roughness: 0.82,
      metalness: 0.02,
      envMapIntensity: 0.34,
    }),
  );
  const ceraTex = createReptileSkinTexture(track, '#7d6650', '#967e62', '#bfb096', 662);
  const ceraMat = track(
    new THREE.MeshStandardMaterial({
      map: ceraTex,
      bumpMap: ceraTex,
      bumpScale: 0.055,
      roughness: 0.84,
      metalness: 0.02,
      envMapIntensity: 0.34,
    }),
  );
  const hornMat = track(new THREE.MeshStandardMaterial({ color: '#ddd1b6', roughness: 0.54, metalness: 0.04 }));
  const eyeMat = track(new THREE.MeshStandardMaterial({ color: '#1a140d', roughness: 0.18, metalness: 0.1 }));

  const dinosaurs: ArticulatedDinosaurRig[] = [
    buildHadrosaurRig(track, hadroMat, eyeMat, 1.04, 0.0, -4.6, 3.8, 0.62, 0.16),
    buildHadrosaurRig(track, hadroMat, eyeMat, 0.94, 1.9, -7.8, 0.8, 0.58, 0.15),
    buildHadrosaurRig(track, hadroMat, eyeMat, 0.72, 3.6, -6.4, 5.5, 0.66, 0.17),
    // Horned ceratopsian cleanly separated in foreground meadow facing 3/4 toward camera (+Z/-X)
    buildCeratopsianRig(track, ceraMat, hornMat, eyeMat, 1.04, 0.8, 2.2, 4.2, -0.58, 0.13),
  ];
  for (const d of dinosaurs) {
    group.add(d.root);
  }

  // Soaring Pterosaurs clearly visible banking over the sunlit coastal valley & bay
  const pteroBodyMat = track(new THREE.MeshStandardMaterial({ color: '#6b5848', roughness: 0.74 }));
  const pteroWingMat = track(
    new THREE.MeshStandardMaterial({
      color: '#968068',
      roughness: 0.7,
      side: THREE.DoubleSide,
    }),
  );
  const pterosaurs: PterosaurRig[] = [
    buildPterosaurRig(track, pteroBodyMat, pteroWingMat, 7.5, 1.5, -2.5, 5.2, 0.32, 0.4),
    buildPterosaurRig(track, pteroBodyMat, pteroWingMat, 9.2, 6.5, -4.5, 6.4, 0.27, 2.1),
    buildPterosaurRig(track, pteroBodyMat, pteroWingMat, 8.0, 12.0, -1.5, 5.6, 0.31, 3.8),
    buildPterosaurRig(track, pteroBodyMat, pteroWingMat, 10.5, 15.5, -5.0, 7.0, 0.24, 5.2),
  ];
  for (const p of pterosaurs) {
    p.root.scale.setScalar(1.22);
    group.add(p.root);
  }

  // Prehistoric coastal marine reptile (graceful surfacing plesiosaur) & shimmering pelagic fish
  const marineReptile = new THREE.Group();
  const marineMat = track(new THREE.MeshStandardMaterial({ color: '#2b5463', roughness: 0.36, metalness: 0.08 }));
  const marineBellyMat = track(new THREE.MeshStandardMaterial({ color: '#7fa3ab', roughness: 0.42 }));
  const mTorso = new THREE.Mesh(track(new THREE.SphereGeometry(0.46, 14, 10)), marineMat);
  mTorso.scale.set(1.0, 0.54, 2.15);
  const mNeck = new THREE.Mesh(track(new THREE.CapsuleGeometry(0.11, 1.65, 8, 10)), marineMat);
  mNeck.rotation.x = Math.PI / 2 - 0.48;
  mNeck.position.set(0, 0.46, 1.45);
  const mHead = new THREE.Mesh(track(new THREE.SphereGeometry(0.13, 10, 8)), marineMat);
  mHead.scale.set(0.85, 0.72, 2.2);
  mHead.rotation.x = 0.08;
  mHead.position.set(0, 0.86, 2.34);
  const mBelly = new THREE.Mesh(track(new THREE.SphereGeometry(0.4, 12, 8)), marineBellyMat);
  mBelly.scale.set(0.92, 0.35, 1.85);
  mBelly.position.y = -0.14;
  marineReptile.add(mTorso, mBelly, mNeck, mHead);
  for (const side of [-1, 1]) {
    for (const fz of [0.38, -0.48]) {
      const flipper = new THREE.Mesh(track(new THREE.SphereGeometry(0.32, 10, 8)), marineMat);
      flipper.scale.set(2.5, 0.14, 0.72);
      flipper.position.set(side * 0.68, -0.02, fz);
      flipper.rotation.y = side * -0.25;
      marineReptile.add(flipper);
    }
  }
  marineReptile.scale.setScalar(1.48);
  marineReptile.position.set(14.5, -0.1, 2.0);
  group.add(marineReptile);

  // Shimmering pelagic fish schooling in shallow estuary
  const fishPts = [
    new THREE.Vector2(0.01, -0.35),
    new THREE.Vector2(0.07, -0.18),
    new THREE.Vector2(0.11, 0.04),
    new THREE.Vector2(0.06, 0.24),
    new THREE.Vector2(0.01, 0.34),
  ];
  const fishGeo = track(new THREE.LatheGeometry(fishPts, 10));
  fishGeo.rotateX(Math.PI / 2);
  fishGeo.scale(0.48, 0.95, 1);
  const fishMat = track(new THREE.MeshStandardMaterial({ color: '#9ed2e6', roughness: 0.28, metalness: 0.38 }));
  const marineFishData: CretaceousWorldRig['marineFishData'] = [];
  for (let i = 0; i < 48; i++) {
    marineFishData.push({
      x: 10.5 + rand() * 14,
      y: -0.18 - rand() * 0.35,
      z: -6 + rand() * 14,
      speed: 0.6 + rand() * 0.5,
      phase: rand() * Math.PI * 2,
      scale: 0.85 + rand() * 0.75,
    });
  }
  const marineFish = new THREE.InstancedMesh(fishGeo, fishMat, marineFishData.length);
  group.add(marineFish);

  // Modern woodland birds & grazing deer (hidden in Seq 01 & Seq 05; visible in Seq 08 modern world!)
  const modBirdBody = track(new THREE.MeshStandardMaterial({ color: '#d8dee6', roughness: 0.72 }));
  const modBirdWing = track(new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.76, side: THREE.DoubleSide }));
  const modBeak = track(new THREE.MeshStandardMaterial({ color: '#d97706', roughness: 0.5 }));
  const modernBirds: BirdRig[] = [];
  for (let i = 0; i < 12; i++) {
    const b = buildBirdRig(
      track,
      modBirdBody,
      modBirdWing,
      modBeak,
      'soar',
      -2 + (rand() - 0.5) * 10,
      4.5 + rand() * 4.5,
      (rand() - 0.5) * 8,
      7.5 + rand() * 6.5,
      0.42 + rand() * 0.25,
      rand() * Math.PI * 2,
      1.15,
    );
    b.root.visible = false;
    group.add(b.root);
    modernBirds.push(b);
  }
  const modernDeer = buildModernDeerRig(track);
  modernDeer.root.visible = false;
  group.add(modernDeer.root);

  // Falling atmospheric impact ash & dust veil (Seq 05: The World Goes Dark)
  const ashTex = createSoftRadialTexture(track, 'rgba(185,180,172,0.58)', 'rgba(140,136,130,0.24)', 'rgba(120,118,114,0)');
  const ashGeo = track(new THREE.PlaneGeometry(0.18, 0.18));
  const ashMat = track(
    new THREE.MeshBasicMaterial({
      map: ashTex,
      transparent: true,
      opacity: 0.65,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  const ashData: CretaceousWorldRig['ashData'] = [];
  for (let i = 0; i < 220; i++) {
    ashData.push({
      x: -14 + rand() * 28,
      y: 0.5 + rand() * 11,
      z: -10 + rand() * 24,
      speed: 0.45 + rand() * 0.65,
      drift: (rand() - 0.5) * 0.8,
      phase: rand() * Math.PI * 2,
      scale: 0.65 + rand() * 1.45,
    });
  }
  const ashParticles = new THREE.InstancedMesh(ashGeo, ashMat, ashData.length);
  ashParticles.visible = false;
  group.add(ashParticles);

  // Overhead stratospheric dust & aerosol cloud deck blocking sunlight in Seq 05
  const veilTex = createSoftRadialTexture(track, 'rgba(22,26,32,0.86)', 'rgba(34,38,44,0.62)', 'rgba(22,26,32,0.0)');
  const darknessVeilMat = track(
    new THREE.MeshBasicMaterial({
      map: veilTex,
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  const darknessVeil = new THREE.Mesh(track(new THREE.PlaneGeometry(80, 65)), darknessVeilMat);
  darknessVeil.rotation.x = Math.PI / 2;
  darknessVeil.position.set(0, 14.5, -4);
  darknessVeil.visible = false;
  group.add(darknessVeil);

  // Clean 3D Scientific Food-Web Collapse Diagram (Seq 05 Beat 3)
  const foodWebGroup = new THREE.Group();
  foodWebGroup.visible = false;
  foodWebGroup.position.set(0, 4.05, 2.0);
  const foodWebNodes: THREE.Mesh[] = [];
  const foodWebLinks: THREE.Mesh[] = [];
  const tierDefs = [
    // Bottom tier: Primary producers (Plants & Marine Phytoplankton)
    { x: -3.2, y: -1.6, col: '#4ade80' },
    { x: 0.0, y: -1.6, col: '#38bdf8' },
    { x: 3.2, y: -1.6, col: '#4ade80' },
    // Middle tier: Herbivores & Small Consumers
    { x: -2.0, y: 0.0, col: '#fbbf24' },
    { x: 2.0, y: 0.0, col: '#fbbf24' },
    // Top tier: Large Apex Non-Avian Dinosaurs & Marine Predators
    { x: 0.0, y: 1.65, col: '#f87171' },
  ];
  for (const td of tierDefs) {
    const nm = track(
      new THREE.MeshStandardMaterial({
        color: td.col,
        emissive: td.col,
        emissiveIntensity: 0.55,
        roughness: 0.35,
        transparent: true,
        opacity: 0.9,
      }),
    );
    const node = new THREE.Mesh(track(new THREE.OctahedronGeometry(0.38, 1)), nm);
    node.position.set(td.x, td.y, 0);
    foodWebGroup.add(node);
    foodWebNodes.push(node);
  }
  const linkPairs: Array<[number, number]> = [
    [0, 3],
    [1, 3],
    [1, 4],
    [2, 4],
    [3, 5],
    [4, 5],
  ];
  for (const [aIdx, bIdx] of linkPairs) {
    const a = tierDefs[aIdx];
    const b = tierDefs[bIdx];
    const curve = new THREE.LineCurve3(new THREE.Vector3(a.x, a.y, 0), new THREE.Vector3(b.x, b.y, 0));
    const lm = track(
      new THREE.MeshBasicMaterial({
        color: '#94a3b8',
        transparent: true,
        opacity: 0.72,
      }),
    );
    const tube = new THREE.Mesh(track(new THREE.TubeGeometry(curve, 6, 0.045, 6, false)), lm);
    foodWebGroup.add(tube);
    foodWebLinks.push(tube);
  }
  group.add(foodWebGroup);

  return {
    group,
    terrainMesh,
    terrainMat,
    waterMesh,
    waterMat,
    waterBasePos,
    foliageMat,
    fernMat,
    dinosaurs,
    pterosaurs,
    marineReptile,
    marineFish,
    marineFishData,
    modernBirds,
    modernDeer,
    ashParticles,
    ashData,
    darknessVeil,
    darknessVeilMat,
    foodWebGroup,
    foodWebNodes,
    foodWebLinks,
  };
}

// =============================================================================
// STAGE 2: ORBITAL EARTH (YUCATÁN & AMERICAS) & CARBONACEOUS ASTEROID (Seq 02 & Seq 08)
// =============================================================================
function createAmericasEarthTexture(track: DinoTrackFn): THREE.CanvasTexture {
  const w = 1536;
  const h = 768;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(w, h);
  const d = img.data;

  // Recognizable Western Hemisphere polygons (North America, Florida, Mexico, Yucatán Peninsula, Central America, Cuba, South America)
  const northAmerica: readonly LonLat[] = [
    [-162, 65], [-135, 68], [-94, 64], [-64, 54], [-68, 44], [-75, 36], [-81, 30], [-80.2, 25.4],
    [-82.2, 26.8], [-83.5, 29.8], [-89.5, 29.4], [-97.2, 26.0], [-97.8, 22.0], [-95.5, 18.6],
    [-91.5, 18.4], [-90.5, 21.1], [-87.0, 21.5], [-87.4, 18.2], [-88.4, 15.8], [-83.5, 14.5],
    [-83.2, 9.6], [-78.0, 8.2], [-80.5, 7.6], [-85.8, 10.6], [-92.5, 14.6], [-105.5, 20.5],
    [-110.0, 24.0], [-115.0, 31.5], [-124.2, 41.5], [-125.0, 50.0], [-145.0, 60.0],
  ];
  const cubaPoly: readonly LonLat[] = [
    [-84.9, 21.9], [-81.5, 23.1], [-75.0, 20.8], [-74.5, 20.0], [-79.8, 21.2], [-84.2, 21.5],
  ];
  const southAmerica: readonly LonLat[] = [
    [-78.0, 9.2], [-70.0, 11.5], [-60.0, 8.5], [-49.5, 0.5], [-35.0, -6.5], [-39.0, -19.5],
    [-53.0, -34.0], [-67.0, -54.0], [-74.5, -48.0], [-71.5, -18.0], [-81.0, -5.0],
  ];
  const europeAfrica: readonly LonLat[] = [
    [-10, 36], [-9, 44], [5, 53], [28, 66], [62, 66], [68, 28], [40, 12], [22, -32], [12, 5], [-16, 15],
  ];

  for (let py = 0; py < h; py++) {
    const lat = 90 - (py / (h - 1)) * 180;
    for (let px = 0; px < w; px++) {
      const lon = -180 + (px / (w - 1)) * 360;
      const nLow = fbm(lon * 0.08 + 2.4, lat * 0.08 + 6.1, 4);
      const nFine = fbm(lon * 0.35 + 14.2, lat * 0.35 + 9.8, 3);

      // Gentle fractal coastline jitter (tighter near Gulf of Mexico / Yucatán so the peninsula silhouette stays crisp!)
      const nearGulf = lon > -106 && lon < -74 && lat > 12 && lat < 33;
      const jScale = nearGulf ? 0.65 : 2.1;
      const jLon = lon + (nFine - 0.5) * jScale;
      const jLat = lat + (nLow - 0.5) * jScale * 0.75;

      const isLand =
        pointInPolygon(jLon, jLat, northAmerica) ||
        pointInPolygon(jLon, jLat, cubaPoly) ||
        pointInPolygon(jLon, jLat, southAmerica) ||
        pointInPolygon(jLon, jLat, europeAfrica);

      let r = 0;
      let g = 0;
      let b = 0;
      const polar = smoothstep(74, 86, Math.abs(lat)) * 0.58;

      if (isLand) {
        const tropical = Math.exp(-Math.pow((lat - 8) / 17, 2));
        const aridSW = Math.exp(-Math.pow((lon + 108) / 10, 2) - Math.pow((lat - 30) / 7, 2));
        const temperate = smoothstep(28, 52, Math.abs(lat));

        r = 56 + nLow * 30 + (nFine - 0.5) * 18;
        g = 86 + nLow * 28 + (nFine - 0.5) * 16;
        b = 46 + nLow * 16 + (nFine - 0.5) * 12;

        // Lush tropical forest (Yucatán, Central America, Amazon)
        r = r * (1 - tropical * 0.45) + (34 + nFine * 18) * (tropical * 0.45);
        g = g * (1 - tropical * 0.45) + (74 + nFine * 22) * (tropical * 0.45);
        b = b * (1 - tropical * 0.45) + (36 + nFine * 14) * (tropical * 0.45);

        // Western dry plateau / desert tones
        r = r * (1 - aridSW * 0.7) + (152 + nLow * 26) * (aridSW * 0.7);
        g = g * (1 - aridSW * 0.7) + (126 + nLow * 22) * (aridSW * 0.7);
        b = b * (1 - aridSW * 0.7) + (88 + nLow * 18) * (aridSW * 0.7);

        // Boreal forest deeper olive
        r = r * (1 - temperate * 0.3) + (42 + nFine * 16) * (temperate * 0.3);
        g = g * (1 - temperate * 0.3) + (64 + nFine * 18) * (temperate * 0.3);
        b = b * (1 - temperate * 0.3) + (42 + nFine * 14) * (temperate * 0.3);
      } else {
        // Shallow turquoise carbonate shelf around Yucatán & Bahamas vs deep blue Gulf/Atlantic
        const yucatanShelf =
          Math.exp(-Math.pow((lon + 89.2) / 4.2, 2) - Math.pow((lat - 21.8) / 2.6, 2)) +
          Math.exp(-Math.pow((lon + 78.0) / 3.8, 2) - Math.pow((lat - 24.0) / 2.5, 2));
        const sh = clamp(yucatanShelf, 0, 1);
        r = 10 + nLow * 9 + sh * 22;
        g = 34 + nLow * 16 + sh * 58;
        b = 72 + nLow * 22 + sh * 48;
      }

      // Muted polar ice cap (zero white highlight blowout behind finale title)
      r = r * (1 - polar) + 148 * polar;
      g = g * (1 - polar) + 164 * polar;
      b = b * (1 - polar) + 184 * polar;

      const idx = (py * w + px) * 4;
      d[idx] = clamp(Math.round(r), 0, 225);
      d[idx + 1] = clamp(Math.round(g), 0, 225);
      d[idx + 2] = clamp(Math.round(b), 0, 225);
      d[idx + 3] = 255;
    }
  }

  ctx.putImageData(img, 0, 0);
  const tex = track(new THREE.CanvasTexture(canvas));
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function createEarthCloudsTexture(track: DinoTrackFn): THREE.CanvasTexture {
  const w = 512;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, w, h);
  const rand = mulberry32(660208);
  for (let i = 0; i < 155; i++) {
    const x = rand() * w;
    const y = rand() * h;
    // Keep Yucatán & Gulf of Mexico (~lon -90, lat 21 -> x ~128, y ~98) gently clear so the target region is crisp
    if (x > 105 && x < 154 && y > 80 && y < 118) continue;
    const rx = 14 + rand() * 40;
    const ry = 4 + rand() * 13;
    const g = ctx.createRadialGradient(x, y, 2, x, y, rx);
    g.addColorStop(0, 'rgba(228, 236, 244, 0.42)');
    g.addColorStop(1, 'rgba(228, 236, 244, 0)');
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

function buildOrbitalAsteroidStage(track: DinoTrackFn): OrbitalAsteroidRig {
  const group = new THREE.Group();
  group.name = 'orbital-asteroid-stage';

  const earthR = 12.0;
  const earthTex = createAmericasEarthTexture(track);
  const earthMat = track(
    new THREE.MeshStandardMaterial({
      map: earthTex,
      roughness: 0.9,
      metalness: 0.02,
      envMapIntensity: 0.12,
    }),
  );
  const earthMesh = new THREE.Mesh(track(new THREE.SphereGeometry(earthR, 64, 48)), earthMat);
  // Orient Yucatán (~89.5°W, 21.3°N) cleanly toward +Z camera!
  // On Three.js SphereGeometry, lon=-90°W sits at +Z when rotation.y = 0!
  earthMesh.rotation.y = (0.5 * Math.PI) / 180;
  earthMesh.rotation.x = (20 * Math.PI) / 180;
  group.add(earthMesh);

  const cloudTex = createEarthCloudsTexture(track);
  const cloudsMesh = new THREE.Mesh(
    track(new THREE.SphereGeometry(earthR + 0.13, 48, 36)),
    track(
      new THREE.MeshStandardMaterial({
        map: cloudTex,
        transparent: true,
        opacity: 0.62,
        roughness: 0.92,
        depthWrite: false,
      }),
    ),
  );
  cloudsMesh.rotation.copy(earthMesh.rotation);
  group.add(cloudsMesh);

  // Subtle Rayleigh blue atmospheric limb halo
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
          float rim = pow(clamp(1.0 - abs(dot(normalize(vNormal), normalize(vViewPos))), 0.0, 1.0), 4.6);
          gl_FragColor = vec4(0.36, 0.72, 1.0, rim * 0.44);
        }
      `,
    }),
  );
  const atmosphereMesh = new THREE.Mesh(track(new THREE.SphereGeometry(earthR + 0.34, 48, 36)), atmosphereMat);
  group.add(atmosphereMesh);

  // Realistic dark carbonaceous chondrite asteroid (~10–15 km irregular cratered body)
  const asteroidGroup = new THREE.Group();
  const astGeo = track(new THREE.IcosahedronGeometry(1.15, 4));
  const aPos = astGeo.attributes.position as THREE.BufferAttribute;
  const craters = [
    new THREE.Vector3(0.6, 0.5, 0.6).normalize(),
    new THREE.Vector3(-0.7, 0.3, 0.4).normalize(),
    new THREE.Vector3(0.2, -0.8, 0.5).normalize(),
    new THREE.Vector3(-0.3, -0.4, -0.8).normalize(),
  ];
  const vTmp = new THREE.Vector3();
  for (let i = 0; i < aPos.count; i++) {
    vTmp.set(aPos.getX(i), aPos.getY(i), aPos.getZ(i));
    const dir = vTmp.clone().normalize();
    // Asymmetric potato-like asteroid elongation + multi-octave regolith roughness
    let r = 1.0 + (fbm(dir.x * 2.4 + 3.1, dir.y * 2.4 + dir.z * 2.1, 4) - 0.5) * 0.48;
    for (const c of craters) {
      const ang = dir.distanceTo(c);
      if (ang < 0.45) {
        const u = ang / 0.45;
        r -= (1 - u * u) * 0.14;
        r += Math.exp(-Math.pow((u - 0.85) / 0.12, 2)) * 0.04;
      }
    }
    aPos.setXYZ(i, dir.x * r * 1.24, dir.y * r * 0.88, dir.z * r * 1.04);
  }
  astGeo.computeVertexNormals();
  const astTex = createRockStrataTexture(track, '#3b3733', '#272422', '#524b44', 6602);
  const astMat = track(
    new THREE.MeshStandardMaterial({
      map: astTex,
      bumpMap: astTex,
      bumpScale: 0.14,
      roughness: 0.94,
      metalness: 0.06,
      envMapIntensity: 0.22,
    }),
  );
  const asteroidMesh = new THREE.Mesh(astGeo, astMat);
  asteroidGroup.add(asteroidMesh);
  group.add(asteroidGroup);

  // Scientific approach trajectory arc & Yucatán target ring
  const trajectoryGroup = new THREE.Group();
  const trajCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(16.0, 6.2, 26.5),
    new THREE.Vector3(9.5, 4.1, 20.8),
    new THREE.Vector3(4.2, 2.0, 15.8),
    new THREE.Vector3(0.2, 0.25, earthR + 0.14),
  ]);
  const trajMat = track(
    new THREE.MeshBasicMaterial({
      color: '#f59e0b',
      transparent: true,
      opacity: 0.62,
    }),
  );
  trajectoryGroup.add(new THREE.Mesh(track(new THREE.TubeGeometry(trajCurve, 48, 0.022, 8, false)), trajMat));

  const targetRingMat = track(
    new THREE.MeshBasicMaterial({
      color: '#fbbf24',
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  const targetRing = new THREE.Mesh(track(new THREE.RingGeometry(0.45, 0.62, 36)), targetRingMat);
  targetRing.position.set(0.18, 0.24, earthR + 0.22);
  trajectoryGroup.add(targetRing);

  const outerRing = new THREE.Mesh(track(new THREE.RingGeometry(0.88, 0.96, 36)), targetRingMat);
  outerRing.position.set(0.18, 0.24, earthR + 0.22);
  trajectoryGroup.add(outerRing);
  group.add(trajectoryGroup);

  // Deep starry backdrop
  const rand = mulberry32(660299);
  const starCount = 460;
  const starPos = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    const theta = rand() * Math.PI * 2;
    const phi = Math.acos(2 * rand() - 1);
    const r = 58 + rand() * 26;
    starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    starPos[i * 3 + 1] = r * Math.cos(phi);
    starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
  }
  const starGeo = track(new THREE.BufferGeometry());
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  const stars = new THREE.Points(
    starGeo,
    track(new THREE.PointsMaterial({ color: '#e2ecf8', size: 0.16, transparent: true, opacity: 0.78 })),
  );
  group.add(stars);

  return {
    group,
    earthMesh,
    cloudsMesh,
    atmosphereMesh,
    asteroidGroup,
    asteroidMesh,
    trajectoryGroup,
    targetRing,
    targetRingMat,
    stars,
  };
}

// =============================================================================
// STAGE 3: CHICXULUB IMPACT PHYSICS & PEAK-RING CRATER EXCAVATION (Seq 03)
// =============================================================================
function buildImpactCraterStage(track: DinoTrackFn): ImpactCraterRig {
  const group = new THREE.Group();
  group.name = 'chicxulub-impact-stage';

  // Dynamic Yucatán carbonate shelf mesh that physically excavates -> central rebounds -> collapses into a peak-ring crater!
  const shelfGeo = track(new THREE.PlaneGeometry(42, 42, 128, 128));
  shelfGeo.rotateX(-Math.PI / 2);
  const sPos = shelfGeo.attributes.position as THREE.BufferAttribute;
  const shelfColors = new Float32Array(sPos.count * 3);
  for (let i = 0; i < sPos.count; i++) {
    const x = sPos.getX(i);
    const z = sPos.getZ(i);
    const y = -0.35 + (fbm(x * 0.18 + 2, z * 0.18 + 5, 3) - 0.5) * 0.35;
    sPos.setY(i, y);
    shelfColors[i * 3] = 0.66;
    shelfColors[i * 3 + 1] = 0.61;
    shelfColors[i * 3 + 2] = 0.50;
  }
  shelfGeo.setAttribute('color', new THREE.BufferAttribute(shelfColors, 3));
  shelfGeo.computeVertexNormals();
  const shelfBasePos = new Float32Array(sPos.array);

  const rockTex = createRockStrataTexture(track, '#9a8e78', '#7d705c', '#b4a892', 6603);
  rockTex.repeat.set(5, 5);
  const shelfMesh = new THREE.Mesh(
    shelfGeo,
    track(
      new THREE.MeshStandardMaterial({
        map: rockTex,
        bumpMap: rockTex,
        bumpScale: 0.25,
        vertexColors: true,
        roughness: 0.9,
        metalness: 0.03,
        envMapIntensity: 0.32,
      }),
    ),
  );
  shelfMesh.receiveShadow = true;
  group.add(shelfMesh);

  // Shallow Yucatán carbonate sea above the shelf
  const seaGeo = track(new THREE.PlaneGeometry(42, 42, 72, 72));
  seaGeo.rotateX(-Math.PI / 2);
  const seaBasePos = new Float32Array((seaGeo.attributes.position as THREE.BufferAttribute).array);
  const seaBump = createWaterRippleBumpTexture(track, 66032);
  const seaMesh = new THREE.Mesh(
    seaGeo,
    track(
      new THREE.MeshPhysicalMaterial({
        color: new THREE.Color('#136b8a'),
        bumpMap: seaBump,
        bumpScale: 0.06,
        roughness: 0.34,
        metalness: 0.06,
        clearcoat: 0,
        transparent: true,
        opacity: 0.84,
        envMapIntensity: 0.3,
      }),
    ),
  );
  seaMesh.position.y = 0.02;
  group.add(seaMesh);

  // Descending oblique atmospheric-entry bolide + ionized plasma bow shock + vapor wake (restrained — NO blown-out fireball)
  const bolideGroup = new THREE.Group();
  const coreMesh = new THREE.Mesh(
    track(new THREE.IcosahedronGeometry(0.68, 2)),
    track(new THREE.MeshStandardMaterial({ color: '#2b2420', emissive: '#a84210', emissiveIntensity: 0.9, roughness: 0.85 })),
  );
  const plasmaTex = createSoftRadialTexture(track, 'rgba(255,228,175,0.9)', 'rgba(245,142,48,0.45)', 'rgba(220,90,20,0)');
  const bolidePlasmaMat = track(
    new THREE.MeshBasicMaterial({
      map: plasmaTex,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  const plasmaDisc = new THREE.Mesh(track(new THREE.PlaneGeometry(3.4, 3.4)), bolidePlasmaMat);
  const bolideWakeMat = track(
    new THREE.MeshBasicMaterial({
      color: '#e8a264',
      transparent: true,
      opacity: 0.48,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  const wakeCone = new THREE.Mesh(track(new THREE.ConeGeometry(1.15, 11.5, 16, 1, true)), bolideWakeMat);
  wakeCone.position.y = 5.8;
  bolideGroup.add(coreMesh, plasmaDisc, wakeCone);
  group.add(bolideGroup);

  // Expanding supersonic atmospheric shock ring
  const shockRingMat = track(
    new THREE.MeshBasicMaterial({
      color: '#dce8f2',
      transparent: true,
      opacity: 0.0,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  const shockRingMesh = new THREE.Mesh(track(new THREE.RingGeometry(0.86, 1.0, 64)), shockRingMat);
  shockRingMesh.rotation.x = -Math.PI / 2;
  shockRingMesh.position.y = 0.25;
  group.add(shockRingMesh);

  // Conical ballistic ejecta curtain excavated upward from the transient cavity
  const curtainGeo = track(new THREE.CylinderGeometry(3.8, 1.2, 4.8, 48, 16, true));
  curtainGeo.translate(0, 2.4, 0);
  const ejectaCurtainBase = new Float32Array((curtainGeo.attributes.position as THREE.BufferAttribute).array);
  const curtainTex = createRockStrataTexture(track, '#544a42', '#3a322c', '#826b54', 66033);
  const ejectaCurtainMat = track(
    new THREE.MeshStandardMaterial({
      map: curtainTex,
      color: '#736558',
      emissive: '#7c3312',
      emissiveIntensity: 0.32,
      roughness: 0.92,
      transparent: true,
      opacity: 0.0,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  const ejectaCurtainMesh = new THREE.Mesh(curtainGeo, ejectaCurtainMat);
  group.add(ejectaCurtainMesh);

  // Towering vaporised carbonate & rock plume rising into the stratosphere
  const plumeTex = createSoftRadialTexture(track, 'rgba(218,162,118,0.68)', 'rgba(110,96,86,0.42)', 'rgba(48,46,48,0)');
  const vaporPlumeMat = track(
    new THREE.MeshBasicMaterial({
      map: plumeTex,
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  const vaporPlumeMesh = new THREE.Mesh(track(new THREE.PlaneGeometry(14, 16)), vaporPlumeMat);
  vaporPlumeMesh.position.set(0, 6.2, 0);
  group.add(vaporPlumeMesh);

  // Ballistic incandescent rock fragments arcing outward
  const rand = mulberry32(660399);
  const debrisGeo = track(new THREE.DodecahedronGeometry(0.14, 0));
  const debrisMat = track(
    new THREE.MeshStandardMaterial({
      color: '#4f4036',
      emissive: '#c25216',
      emissiveIntensity: 0.65,
      roughness: 0.85,
    }),
  );
  const debrisData: ImpactCraterRig['debrisData'] = [];
  for (let i = 0; i < 140; i++) {
    debrisData.push({
      angle: rand() * Math.PI * 2,
      speed: 2.5 + rand() * 5.8,
      elev: 0.55 + rand() * 0.72,
      scale: 0.5 + rand() * 1.4,
      phase: rand() * 0.28,
    });
  }
  const ballisticDebris = new THREE.InstancedMesh(debrisGeo, debrisMat, debrisData.length);
  ballisticDebris.visible = false;
  group.add(ballisticDebris);

  const impactGlowLight = new THREE.PointLight('#ff9a4a', 0, 32, 1.6);
  impactGlowLight.position.set(0, 3.2, 0);
  group.add(impactGlowLight);

  return {
    group,
    shelfMesh,
    shelfBasePos,
    shelfColors,
    seaMesh,
    seaBasePos,
    bolideGroup,
    bolidePlasmaMat,
    bolideWakeMat,
    shockRingMesh,
    shockRingMat,
    ejectaCurtainMesh,
    ejectaCurtainBase,
    ejectaCurtainMat,
    vaporPlumeMesh,
    vaporPlumeMat,
    ballisticDebris,
    debrisData,
    impactGlowLight,
  };
}

// =============================================================================
// STAGE 4: CONSEQUENCES SPREAD — GULF TSUNAMI, STRATOSPHERIC EJECTA & RE-ENTRY (Seq 04)
// =============================================================================
function buildConsequencesSpreadStage(track: DinoTrackFn): ConsequencesSpreadRig {
  const group = new THREE.Group();
  group.name = 'consequences-spread-stage';

  // Proto-Gulf of Mexico basin with surrounding ancient coastal plains (west/north) & Yucatán sill (south-center)
  const tGeo = track(new THREE.PlaneGeometry(52, 42, 128, 100));
  tGeo.rotateX(-Math.PI / 2);
  const tPos = tGeo.attributes.position as THREE.BufferAttribute;
  const tCol = new Float32Array(tPos.count * 3);
  const cLand = new THREE.Color('#5a6b42');
  const cCoast = new THREE.Color('#a49474');
  const cShelf = new THREE.Color('#475c61');
  const cTmp = new THREE.Color();

  for (let i = 0; i < tPos.count; i++) {
    const x = tPos.getX(i);
    const z = tPos.getZ(i);
    // Curved Gulf Coast along north (-Z) and west (-X); Yucatán shelf at (x: 4, z: 9)
    const distFromGulfCenter = Math.hypot((x - 1.5) * 0.78, (z - 1.0) * 0.92);
    const coastMask = smoothstep(10.5, 16.2, distFromGulfCenter);
    const yucatanMask = 1 - smoothstep(3.2, 7.2, Math.hypot(x - 3.5, z - 10.5));
    const n = fbm(x * 0.14 + 3.5, z * 0.14 + 7.2, 4);
    const y = -1.6 + Math.max(coastMask, yucatanMask * 0.85) * (2.6 + n * 1.4) + (n - 0.5) * 0.32;
    tPos.setY(i, y);

    if (y > 0.2) {
      cTmp.copy(cCoast).lerp(cLand, clamp((y - 0.2) / 1.1, 0, 1));
    } else {
      cTmp.copy(cShelf).lerp(cCoast, clamp((y + 1.4) / 1.6, 0, 1));
    }
    tCol[i * 3] = cTmp.r;
    tCol[i * 3 + 1] = cTmp.g;
    tCol[i * 3 + 2] = cTmp.b;
  }
  tGeo.setAttribute('color', new THREE.BufferAttribute(tCol, 3));
  tGeo.computeVertexNormals();
  const gulfTerrain = new THREE.Mesh(
    tGeo,
    track(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0.02, envMapIntensity: 0.3 })),
  );
  gulfTerrain.receiveShadow = true;
  group.add(gulfTerrain);

  // Dynamic Gulf of Mexico ocean water carrying concentric tsunami wave trains
  const wGeo = track(new THREE.PlaneGeometry(46, 36, 110, 88));
  wGeo.rotateX(-Math.PI / 2);
  const gulfWaterBase = new Float32Array((wGeo.attributes.position as THREE.BufferAttribute).array);
  const wBump = createWaterRippleBumpTexture(track, 66041);
  const gulfWater = new THREE.Mesh(
    wGeo,
    track(
      new THREE.MeshPhysicalMaterial({
        color: new THREE.Color('#0f5275'),
        bumpMap: wBump,
        bumpScale: 0.08,
        roughness: 0.34,
        metalness: 0.08,
        clearcoat: 0,
        transparent: true,
        opacity: 0.9,
        envMapIntensity: 0.32,
      }),
    ),
  );
  gulfWater.position.y = 0.05;
  group.add(gulfWater);

  // Concentric seismic wave ring propagating across continental crust
  const seismicRingMat = track(
    new THREE.MeshBasicMaterial({
      color: '#f59e0b',
      transparent: true,
      opacity: 0.0,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  const seismicRingMesh = new THREE.Mesh(track(new THREE.RingGeometry(0.92, 1.0, 64)), seismicRingMat);
  seismicRingMesh.rotation.x = -Math.PI / 2;
  seismicRingMesh.position.set(3.5, 0.55, 9.2);
  group.add(seismicRingMesh);

  // Stratospheric arching ballistic ejecta veil sweeping across horizon
  const arcGeo = track(new THREE.SphereGeometry(22, 42, 24, 0, Math.PI * 2, 0.12, 0.95));
  const arcTex = createSoftRadialTexture(track, 'rgba(195,126,76,0.52)', 'rgba(92,74,64,0.34)', 'rgba(35,34,38,0)');
  const ejectaArcMat = track(
    new THREE.MeshBasicMaterial({
      map: arcTex,
      transparent: true,
      opacity: 0.0,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  const ejectaArcMesh = new THREE.Mesh(arcGeo, ejectaArcMat);
  ejectaArcMesh.position.set(3.5, -6.5, 9.2);
  group.add(ejectaArcMesh);

  // Re-entering glowing impact spherule streaks raining through the dusk sky
  const rand = mulberry32(660488);
  const streakGeo = track(new THREE.CylinderGeometry(0.025, 0.008, 1.8, 6));
  const streakMat = track(
    new THREE.MeshBasicMaterial({
      color: '#ffba6b',
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  const streakData: ConsequencesSpreadRig['streakData'] = [];
  for (let i = 0; i < 85; i++) {
    streakData.push({
      x0: -18 + rand() * 34,
      y0: 12 + rand() * 9,
      z0: -14 + rand() * 20,
      vx: -2.4 - rand() * 1.4,
      vy: -5.2 - rand() * 2.2,
      vz: -1.8 - rand() * 1.2,
      phase: rand(),
      len: 0.7 + rand() * 1.1,
    });
  }
  const reentryStreaks = new THREE.InstancedMesh(streakGeo, streakMat, streakData.length);
  reentryStreaks.visible = false;
  group.add(reentryStreaks);

  // Distant regional wildfire smoke/ember haze puffs along the coast
  const emberTex = createSoftRadialTexture(track, 'rgba(218,112,48,0.44)', 'rgba(84,64,54,0.28)', 'rgba(40,36,36,0)');
  const emberGeo = track(new THREE.PlaneGeometry(3.8, 2.8));
  const emberMat = track(
    new THREE.MeshBasicMaterial({
      map: emberTex,
      transparent: true,
      opacity: 0.65,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  const emberData: ConsequencesSpreadRig['emberData'] = [];
  for (let i = 0; i < 28; i++) {
    const ang = -Math.PI * 0.85 + rand() * Math.PI * 0.85;
    const rad = 12.5 + rand() * 5.5;
    emberData.push({
      x: Math.cos(ang) * rad,
      y: 1.4 + rand() * 1.8,
      z: Math.sin(ang) * rad - 2.0,
      phase: rand() * Math.PI * 2,
      scale: 0.8 + rand() * 1.3,
    });
  }
  const emberHaze = new THREE.InstancedMesh(emberGeo, emberMat, emberData.length);
  emberHaze.visible = false;
  group.add(emberHaze);

  return {
    group,
    gulfTerrain,
    gulfWater,
    gulfWaterBase,
    seismicRingMesh,
    seismicRingMat,
    ejectaArcMesh,
    ejectaArcMat,
    reentryStreaks,
    streakData,
    emberHaze,
    emberData,
  };
}

// =============================================================================
// STAGE 5: SURVIVORS & RECOVERING WETLAND — MAMMALS, CROCODILIAN & BIRDS (Seq 06)
// =============================================================================
function buildSurvivorsWetlandStage(track: DinoTrackFn): SurvivorsWetlandRig {
  const group = new THREE.Group();
  group.name = 'survivors-wetland-stage';

  // Mossy sheltered creek bank & earthen burrow mound
  const gGeo = track(new THREE.PlaneGeometry(34, 28, 96, 80));
  gGeo.rotateX(-Math.PI / 2);
  const gPos = gGeo.attributes.position as THREE.BufferAttribute;
  const gCol = new Float32Array(gPos.count * 3);
  const cSoil = new THREE.Color('#5a4e3f');
  const cMoss = new THREE.Color('#4c6638');
  const cMud = new THREE.Color('#3e3932');
  const cTmp = new THREE.Color();

  for (let i = 0; i < gPos.count; i++) {
    const x = gPos.getX(i);
    const z = gPos.getZ(i);
    // Calm freshwater creek runs across x > 0.5
    const bankSlope = smoothstep(-1.5, 4.5, x) * -1.45;
    const burrowMound = Math.exp(-Math.pow((x + 3.4) / 2.2, 2) - Math.pow((z - 1.2) / 2.0, 2)) * 1.15;
    const n = fbm(x * 0.32 + 2.1, z * 0.32 + 4.8, 4);
    const y = 0.52 + bankSlope + burrowMound + (n - 0.5) * 0.35;
    gPos.setY(i, y);

    if (y < 0.05) {
      cTmp.copy(cMud);
    } else {
      cTmp.copy(cSoil).lerp(cMoss, clamp(n * 0.9, 0, 1));
    }
    gCol[i * 3] = cTmp.r;
    gCol[i * 3 + 1] = cTmp.g;
    gCol[i * 3 + 2] = cTmp.b;
  }
  gGeo.setAttribute('color', new THREE.BufferAttribute(gCol, 3));
  gGeo.computeVertexNormals();
  const ground = new THREE.Mesh(
    gGeo,
    track(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0.01, envMapIntensity: 0.25 })),
  );
  ground.receiveShadow = true;
  group.add(ground);

  // Dark sheltered burrow tunnel entrances beneath fallen gnarled roots
  const burrowDarkMat = track(new THREE.MeshBasicMaterial({ color: '#14110e' }));
  const barkMat = track(new THREE.MeshStandardMaterial({ map: createBarkTexture(track), roughness: 0.92 }));
  const burrowSpots: Array<[number, number]> = [
    [-2.4, 1.3],
    [-3.1, 2.5],
    [-2.8, -0.3],
  ];
  for (const [bx, bz] of burrowSpots) {
    const hole = new THREE.Mesh(track(new THREE.CircleGeometry(0.32, 16)), burrowDarkMat);
    hole.position.set(bx + 0.15, 0.72, bz);
    hole.rotation.y = Math.PI * 0.45;
    group.add(hole);
  }
  // Fallen mossy log arching over the burrow bank
  const fallenLog = new THREE.Mesh(track(new THREE.CylinderGeometry(0.32, 0.42, 5.4, 10)), barkMat);
  fallenLog.rotation.z = Math.PI / 2 - 0.12;
  fallenLog.rotation.y = 0.28;
  fallenLog.position.set(-2.6, 1.18, 0.9);
  fallenLog.castShadow = true;
  group.add(fallenLog);

  // Calm dark freshwater wetland stream
  const wGeo = track(new THREE.PlaneGeometry(24, 28, 48, 48));
  wGeo.rotateX(-Math.PI / 2);
  const waterBasePos = new Float32Array((wGeo.attributes.position as THREE.BufferAttribute).array);
  const waterMesh = new THREE.Mesh(
    wGeo,
    track(
      new THREE.MeshPhysicalMaterial({
        color: new THREE.Color('#1d4048'),
        bumpMap: createWaterRippleBumpTexture(track, 6606),
        bumpScale: 0.04,
        roughness: 0.28,
        metalness: 0.06,
        clearcoat: 0,
        transparent: true,
        opacity: 0.88,
        envMapIntensity: 0.3,
      }),
    ),
  );
  waterMesh.position.set(6.8, -0.02, 0);
  group.add(waterMesh);

  // 3 Articulated Small Early Mammals (Purgatorius / multituberculate-style survivors) emerging from burrows
  const furMat = track(new THREE.MeshStandardMaterial({ color: '#856549', roughness: 0.88 }));
  const earMat = track(new THREE.MeshStandardMaterial({ color: '#a88469', roughness: 0.84 }));
  const mamEyeMat = track(new THREE.MeshStandardMaterial({ color: '#14100c', roughness: 0.12 }));
  const mammals: MammalRig[] = burrowSpots.map(([bx, bz], idx) => {
    const root = new THREE.Group();
    const body = new THREE.Group();
    body.position.y = 0.18;
    const torso = new THREE.Mesh(track(new THREE.SphereGeometry(0.16, 12, 10)), furMat);
    torso.scale.set(0.88, 0.82, 1.55);
    torso.castShadow = true;
    body.add(torso);

    const head = new THREE.Group();
    head.position.set(0, 0.05, 0.23);
    const skullM = new THREE.Mesh(track(new THREE.SphereGeometry(0.09, 10, 8)), furMat);
    const snout = new THREE.Mesh(track(new THREE.ConeGeometry(0.072, 0.2, 8)), furMat);
    snout.rotation.x = Math.PI / 2;
    snout.position.z = 0.11;
    head.add(skullM, snout);
    for (const s of [-1, 1]) {
      const ear = new THREE.Mesh(track(new THREE.SphereGeometry(0.044, 8, 6)), earMat);
      ear.scale.set(0.55, 1.25, 0.85);
      ear.position.set(s * 0.068, 0.08, -0.02);
      const eye = new THREE.Mesh(track(new THREE.SphereGeometry(0.02, 6, 6)), mamEyeMat);
      eye.position.set(s * 0.058, 0.025, 0.07);
      head.add(ear, eye);
    }
    body.add(head);

    const tail = new THREE.Group();
    tail.position.set(0, -0.02, -0.22);
    const tailMesh = new THREE.Mesh(track(new THREE.CylinderGeometry(0.016, 0.028, 0.4, 8)), earMat);
    tailMesh.rotation.x = -Math.PI / 2 + 0.16;
    tailMesh.position.z = -0.18;
    tail.add(tailMesh);
    body.add(tail);

    const legs: THREE.Group[] = [];
    for (const [lx, lz] of [
      [0.09, 0.14],
      [-0.09, 0.14],
      [0.09, -0.14],
      [-0.09, -0.14],
    ]) {
      const lg = new THREE.Group();
      lg.position.set(lx, -0.07, lz);
      const paw = new THREE.Mesh(track(new THREE.CylinderGeometry(0.028, 0.022, 0.15, 6)), furMat);
      paw.position.y = -0.07;
      lg.add(paw);
      body.add(lg);
      legs.push(lg);
    }

    root.add(body);
    root.scale.setScalar(1.55);
    group.add(root);
    return { root, body, head, tail, legs, burrowX: bx, burrowZ: bz, dirX: 1.05, dirZ: (idx - 1) * 0.35, phase: idx * 2.1 };
  });

  // 1 Articulated Freshwater Crocodilian gliding smoothly across the wetland stream
  const crocTex = createReptileSkinTexture(track, '#485b42', '#5c6b4f', '#928f76', 66062);
  const crocMat = track(new THREE.MeshStandardMaterial({ map: crocTex, bumpMap: crocTex, bumpScale: 0.08, roughness: 0.65 }));
  const crocRoot = new THREE.Group();
  const cBody = new THREE.Mesh(track(new THREE.CapsuleGeometry(0.3, 1.4, 8, 12)), crocMat);
  cBody.rotation.x = Math.PI / 2;
  cBody.scale.set(1.24, 0.64, 1);
  crocRoot.add(cBody);

  const crocHead = new THREE.Group();
  crocHead.position.set(0, 0.05, 0.94);
  const cSkull = new THREE.Mesh(track(new THREE.CapsuleGeometry(0.18, 0.56, 8, 10)), crocMat);
  cSkull.rotation.x = Math.PI / 2;
  cSkull.scale.set(1.15, 0.58, 1);
  cSkull.position.z = 0.36;
  const cSnout = new THREE.Mesh(track(new THREE.CapsuleGeometry(0.11, 0.58, 8, 10)), crocMat);
  cSnout.rotation.x = Math.PI / 2;
  cSnout.scale.set(1.08, 0.55, 1);
  cSnout.position.set(0, -0.02, 0.94);
  crocHead.add(cSkull, cSnout);
  for (const s of [-1, 1]) {
    const cEye = new THREE.Mesh(track(new THREE.SphereGeometry(0.042, 8, 6)), mamEyeMat);
    cEye.position.set(s * 0.13, 0.11, 0.38);
    crocHead.add(cEye);
  }
  crocRoot.add(crocHead);

  const crocTailSegs: THREE.Group[] = [];
  let cTailP: THREE.Object3D = crocRoot;
  for (let i = 0; i < 4; i++) {
    const seg = new THREE.Group();
    seg.position.set(0, 0, i === 0 ? -0.82 : -0.48);
    const r0 = 0.23 - i * 0.042;
    const r1 = Math.max(0.04, r0 - 0.042);
    const joint = new THREE.Mesh(track(new THREE.SphereGeometry(r0 * 0.92, 8, 6)), crocMat);
    const g = track(new THREE.CylinderGeometry(r1, r0, 0.56, 10));
    g.rotateX(-Math.PI / 2);
    g.scale(0.86, 0.92, 1);
    const m = new THREE.Mesh(g, crocMat);
    m.position.z = -0.26;
    seg.add(joint, m);
    cTailP.add(seg);
    crocTailSegs.push(seg);
    cTailP = seg;
  }
  const crocLegs: THREE.Group[] = [];
  for (const [lx, lz] of [
    [0.36, 0.44],
    [-0.36, 0.44],
    [0.36, -0.46],
    [-0.36, -0.46],
  ]) {
    const lg = new THREE.Group();
    lg.position.set(lx, -0.06, lz);
    const limb = new THREE.Mesh(track(new THREE.CapsuleGeometry(0.065, 0.26, 6, 8)), crocMat);
    limb.rotation.z = Math.PI / 2;
    limb.position.x = Math.sign(lx) * 0.16;
    lg.add(limb);
    crocRoot.add(lg);
    crocLegs.push(lg);
  }
  crocRoot.position.set(2.8, 0.04, -2.0);
  group.add(crocRoot);
  const crocodilian: CrocodilianRig = { root: crocRoot, head: crocHead, tailSegs: crocTailSegs, legs: crocLegs };

  // 6 Ancestral Crown-Group Birds (Surviving Theropod Dinosaurs!)
  const birdBodyMat = track(new THREE.MeshStandardMaterial({ color: '#9c8c79', roughness: 0.76 }));
  const birdWingMat = track(new THREE.MeshStandardMaterial({ color: '#585048', roughness: 0.78, side: THREE.DoubleSide }));
  const birdBeakMat = track(new THREE.MeshStandardMaterial({ color: '#d4a04a', roughness: 0.52 }));
  const birds: BirdRig[] = [
    buildBirdRig(track, birdBodyMat, birdWingMat, birdBeakMat, 'forage', -0.2, 0.88, 2.5, 0.7, 1.3, 0.0, 0.96),
    buildBirdRig(track, birdBodyMat, birdWingMat, birdBeakMat, 'forage', 0.3, 0.76, -0.6, 0.65, 1.15, 2.1, 0.92),
    buildBirdRig(track, birdBodyMat, birdWingMat, birdBeakMat, 'soar', 1.8, 3.1, -0.5, 4.8, 0.52, 0.4, 1.0),
    buildBirdRig(track, birdBodyMat, birdWingMat, birdBeakMat, 'soar', 2.4, 4.0, -1.5, 5.8, 0.48, 2.4, 0.96),
    buildBirdRig(track, birdBodyMat, birdWingMat, birdBeakMat, 'soar', 1.0, 3.4, 1.2, 4.5, 0.56, 4.2, 0.94),
    buildBirdRig(track, birdBodyMat, birdWingMat, birdBeakMat, 'soar', 3.0, 4.4, 0.2, 5.2, 0.45, 5.3, 0.92),
  ];
  for (const b of birds) group.add(b.root);

  // Unfurling bright-green pioneering fern clusters symbolizing post-K–Pg botanical recovery ("fern spike")
  const fernShootMat = track(
    new THREE.MeshStandardMaterial({ color: '#588c38', roughness: 0.78, side: THREE.DoubleSide }),
  );
  const shootGeo = track(new THREE.PlaneGeometry(0.28, 0.95, 2, 4));
  const sp = shootGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < sp.count; i++) {
    const sy = sp.getY(i) + 0.475;
    const u = sy / 0.95;
    sp.setX(i, sp.getX(i) * Math.sin(u * Math.PI));
    sp.setY(i, sy * 0.88);
    sp.setZ(i, u * u * 0.36);
  }
  shootGeo.computeVertexNormals();
  const pioneerFerns: THREE.Group[] = [];
  const rand = mulberry32(660655);
  for (let c = 0; c < 18; c++) {
    const fg = new THREE.Group();
    const fx = -5.5 + rand() * 5.8;
    const fz = -4.5 + rand() * 9.5;
    fg.position.set(fx, 0.45, fz);
    for (let k = 0; k < 5; k++) {
      const leaf = new THREE.Mesh(shootGeo, fernShootMat);
      leaf.rotation.y = (k / 5) * Math.PI * 2 + rand() * 0.3;
      leaf.rotation.x = 0.25;
      fg.add(leaf);
    }
    group.add(fg);
    pioneerFerns.push(fg);
  }

  // Soft returning golden sunbeams piercing clearing post-impact skies (Beat 3)
  const beamTex = createSoftRadialTexture(track, 'rgba(255,238,195,0.28)', 'rgba(240,224,182,0.12)', 'rgba(240,224,182,0)');
  const sunbeamMat = track(
    new THREE.MeshBasicMaterial({
      map: beamTex,
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  const sunbeams: THREE.Mesh[] = [];
  for (let i = 0; i < 4; i++) {
    const bm = new THREE.Mesh(track(new THREE.PlaneGeometry(3.4, 12.5)), sunbeamMat);
    bm.position.set(-2.5 + i * 2.4, 5.2, -1.8 + (i % 2) * 1.4);
    bm.rotation.z = -0.26;
    bm.rotation.y = 0.2;
    group.add(bm);
    sunbeams.push(bm);
  }

  return {
    group,
    waterMesh,
    waterBasePos,
    mammals,
    crocodilian,
    birds,
    pioneerFerns,
    sunbeams,
    sunbeamMat,
  };
}

// =============================================================================
// STAGE 6: PRESENT-DAY SCIENTIFIC EVIDENCE — DRILLING RIG, SEISMIC CUTAWAY, K-PG CORE & LAB (Seq 07)
// =============================================================================
function buildModernScientist(
  track: DinoTrackFn,
  jacketHex: string,
  pantsHex: string,
  hatHex: string,
): { root: THREE.Group; head: THREE.Group; armR: THREE.Group; armL: THREE.Group } {
  const root = new THREE.Group();
  const jacketMat = track(new THREE.MeshStandardMaterial({ color: jacketHex, roughness: 0.85 }));
  const pantsMat = track(new THREE.MeshStandardMaterial({ color: pantsHex, roughness: 0.88 }));
  const skinMat = track(new THREE.MeshStandardMaterial({ color: '#d8b294', roughness: 0.72 }));
  const hatMat = track(new THREE.MeshStandardMaterial({ color: hatHex, roughness: 0.48 }));
  const bootMat = track(new THREE.MeshStandardMaterial({ color: '#2b241d', roughness: 0.82 }));

  for (const s of [-1, 1]) {
    const leg = new THREE.Mesh(track(new THREE.CylinderGeometry(0.085, 0.072, 0.86, 10)), pantsMat);
    leg.position.set(s * 0.11, 0.46, 0);
    const boot = new THREE.Mesh(track(new THREE.BoxGeometry(0.14, 0.1, 0.24)), bootMat);
    boot.position.set(s * 0.11, 0.05, 0.04);
    root.add(leg, boot);
  }

  const torso = new THREE.Mesh(track(new THREE.CapsuleGeometry(0.185, 0.46, 8, 12)), jacketMat);
  torso.scale.set(1.16, 1, 0.74);
  torso.position.y = 1.18;
  torso.castShadow = true;
  const neckCollar = new THREE.Mesh(track(new THREE.CylinderGeometry(0.068, 0.082, 0.14, 10)), skinMat);
  neckCollar.position.y = 1.51;
  root.add(torso, neckCollar);

  const head = new THREE.Group();
  head.position.set(0, 1.62, 0);
  const skull = new THREE.Mesh(track(new THREE.SphereGeometry(0.125, 12, 10)), skinMat);
  const hardHat = new THREE.Mesh(track(new THREE.SphereGeometry(0.138, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.56)), hatMat);
  hardHat.position.y = 0.025;
  const brim = new THREE.Mesh(track(new THREE.CylinderGeometry(0.16, 0.16, 0.018, 14)), hatMat);
  brim.position.set(0, 0.03, 0.03);
  head.add(skull, hardHat, brim);
  root.add(head);

  const armR = new THREE.Group();
  armR.position.set(0.24, 1.42, 0);
  const aRMesh = new THREE.Mesh(track(new THREE.CylinderGeometry(0.052, 0.046, 0.56, 8)), jacketMat);
  aRMesh.position.y = -0.26;
  const hR = new THREE.Mesh(track(new THREE.SphereGeometry(0.046, 8, 8)), skinMat);
  hR.position.y = -0.56;
  armR.add(aRMesh, hR);

  const armL = new THREE.Group();
  armL.position.set(-0.24, 1.42, 0);
  const aLMesh = new THREE.Mesh(track(new THREE.CylinderGeometry(0.052, 0.046, 0.56, 8)), jacketMat);
  aLMesh.position.y = -0.26;
  const hL = new THREE.Mesh(track(new THREE.SphereGeometry(0.046, 8, 8)), skinMat);
  hL.position.y = -0.56;
  armL.add(aLMesh, hL);

  root.add(armR, armL);
  return { root, head, armR, armL };
}

function buildScientificEvidenceStage(track: DinoTrackFn): ScientificEvidenceRig {
  const group = new THREE.Group();
  group.name = 'scientific-evidence-stage';

  // --- PART A: Offshore Gulf of Mexico Drilling Platform + Buried Chicxulub Peak-Ring Seismic Cutaway ---
  const rigGroup = new THREE.Group();
  const steelMat = track(new THREE.MeshStandardMaterial({ color: '#8f9ba8', roughness: 0.45, metalness: 0.65 }));
  const safetyOrange = track(new THREE.MeshStandardMaterial({ color: '#d96b27', roughness: 0.48, metalness: 0.18 }));
  const deckMat = track(new THREE.MeshStandardMaterial({ color: '#394652', roughness: 0.72, metalness: 0.35 }));

  // Elevated jack-up drilling barge platform above the Gulf surface
  const platformDeck = new THREE.Mesh(track(new THREE.BoxGeometry(4.4, 0.42, 3.0)), deckMat);
  platformDeck.position.set(0, 2.25, 0);
  platformDeck.castShadow = true;
  rigGroup.add(platformDeck);

  // Research cabin & helideck
  const cabin = new THREE.Mesh(track(new THREE.BoxGeometry(1.4, 0.72, 1.8)), safetyOrange);
  cabin.position.set(-1.1, 2.82, -0.1);
  const derrick = new THREE.Mesh(track(new THREE.CylinderGeometry(0.24, 0.68, 3.4, 4)), steelMat);
  derrick.position.set(0.75, 4.15, 0);
  rigGroup.add(cabin, derrick);

  // Three jack-up legs reaching down through the Gulf sea into the carbonate seabed
  for (const [lx, lz] of [
    [-1.7, -1.05],
    [-1.7, 1.05],
    [1.75, 0],
  ]) {
    const leg = new THREE.Mesh(track(new THREE.CylinderGeometry(0.16, 0.16, 7.6, 8)), steelMat);
    leg.position.set(lx, 1.25, lz);
    rigGroup.add(leg);
  }

  // Active rotating scientific drill string boring down into the Chicxulub peak ring!
  const drillPipe = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.055, 0.055, 9.6, 10)),
    track(new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.25, metalness: 0.85 })),
  );
  drillPipe.position.set(0.75, -0.8, 0);
  rigGroup.add(drillPipe);
  group.add(rigGroup);

  // Translucent modern Gulf of Mexico ocean layer above the buried crater cutaway
  const oceanGeo = track(new THREE.PlaneGeometry(24, 14, 48, 32));
  oceanGeo.rotateX(-Math.PI / 2);
  const oceanBasePos = new Float32Array((oceanGeo.attributes.position as THREE.BufferAttribute).array);
  const oceanMesh = new THREE.Mesh(
    oceanGeo,
    track(
      new THREE.MeshPhysicalMaterial({
        color: new THREE.Color('#0f5e88'),
        bumpMap: createWaterRippleBumpTexture(track, 66071),
        bumpScale: 0.05,
        roughness: 0.3,
        metalness: 0.06,
        clearcoat: 0,
        transparent: true,
        opacity: 0.72,
        envMapIntensity: 0.32,
      }),
    ),
  );
  oceanMesh.position.set(0, 0.5, 0);
  group.add(oceanMesh);

  // 3D Subsurface Seismic & Stratigraphic Cutaway showing buried ~180–200 km Chicxulub peak-ring crater
  const seismicCutawayGroup = new THREE.Group();
  const cenoTex = createRockStrataTexture(track, '#b8ad94', '#9e937a', '#cfc5ae', 66072);
  const sueviteTex = createRockStrataTexture(track, '#5e564e', '#463f38', '#7d7266', 66073);
  const granTex = createRockStrataTexture(track, '#434952', '#31363d', '#585f6b', 66074);

  // Post-impact Cenozoic marine limestone sealing the crater flat at top (recessed cleanly in Z to prevent coplanar Z-fighting!)
  const cenoBlock = new THREE.Mesh(
    track(new THREE.BoxGeometry(22, 1.45, 10.82)),
    track(new THREE.MeshStandardMaterial({ map: cenoTex, roughness: 0.86, envMapIntensity: 0.25 })),
  );
  cenoBlock.position.set(0, -1.55, -0.09);
  seismicCutawayGroup.add(cenoBlock);

  // Buried Chicxulub impactite / suevite & peak-ring relief carved across the subsurface cross-section
  const craterGeo = track(new THREE.BoxGeometry(22, 2.5, 11.0, 56, 8, 22));
  const cp = craterGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < cp.count; i++) {
    const x = cp.getX(i);
    const y = cp.getY(i);
    const z = cp.getZ(i);
    const r = Math.hypot(x, z * 1.15);
    // Authentic multi-ring crater profile: sunken bowl (r < 7.8) with inner uplifted peak ring (r ~ 3.2) & raised outer rim (r ~ 8.4)
    const bowl = -1.1 * (1 - smoothstep(4.2, 8.2, r));
    const peakRing = 0.88 * Math.exp(-Math.pow((r - 3.0) / 1.05, 2));
    const rim = 0.42 * Math.exp(-Math.pow((r - 8.5) / 1.15, 2));
    if (y > 0) {
      cp.setY(i, y + bowl + peakRing + rim);
    }
  }
  craterGeo.computeVertexNormals();
  const craterLayer = new THREE.Mesh(
    craterGeo,
    track(new THREE.MeshStandardMaterial({ map: sueviteTex, bumpMap: sueviteTex, bumpScale: 0.16, roughness: 0.88 })),
  );
  craterLayer.position.set(0, -3.52, 0.04);
  seismicCutawayGroup.add(craterLayer);

  // Deep fractured Mesozoic / granitic basement below the impact melt sheet
  const basement = new THREE.Mesh(
    track(new THREE.BoxGeometry(22, 1.9, 10.92)),
    track(new THREE.MeshStandardMaterial({ map: granTex, roughness: 0.92 })),
  );
  basement.position.set(0, -5.68, -0.02);
  seismicCutawayGroup.add(basement);

  // Luminous seismic reflection horizon arcs highlighting the buried peak ring for Beat 1
  const seisLineMat = track(new THREE.LineBasicMaterial({ color: '#38bdf8', transparent: true, opacity: 0.82 }));
  const seisPts: THREE.Vector3[] = [];
  for (let i = -30; i <= 30; i++) {
    const x = (i / 30) * 10.4;
    const r = Math.abs(x);
    const bowl = -1.1 * (1 - smoothstep(4.2, 8.2, r));
    const peakRing = 0.88 * Math.exp(-Math.pow((r - 3.0) / 1.05, 2));
    const rim = 0.42 * Math.exp(-Math.pow((r - 8.5) / 1.15, 2));
    seisPts.push(new THREE.Vector3(x, -2.12 + bowl + peakRing + rim, 5.56));
  }
  seismicCutawayGroup.add(new THREE.Line(track(new THREE.BufferGeometry().setFromPoints(seisPts)), seisLineMat));

  const seismicPulseLight = new THREE.PointLight('#38bdf8', 2.2, 18, 1.5);
  seismicPulseLight.position.set(0, -2.4, 7.6);
  seismicCutawayGroup.add(seismicPulseLight);
  group.add(seismicCutawayGroup);

  // --- PART B: Geological K-Pg Core & Shocked Quartz Inspection Deck (Beats 2 & 3, offset cleanly at x = +36) ---
  const coreShowcaseGroup = new THREE.Group();
  coreShowcaseGroup.position.set(36, 0, 0);

  // Field / core-analysis deck floor & examination table
  const labFloor = new THREE.Mesh(
    track(new THREE.PlaneGeometry(18, 16)),
    track(new THREE.MeshStandardMaterial({ color: '#8f887a', roughness: 0.9 })),
  );
  labFloor.rotation.x = -Math.PI / 2;
  labFloor.receiveShadow = true;
  coreShowcaseGroup.add(labFloor);

  // Back geological outcrop wall showing real K–Pg boundary cliff strata (Cretaceous chalk -> dark thin iridium clay -> Paleogene limestone)
  const cliffBack = new THREE.Group();
  cliffBack.position.set(0, 2.2, -3.2);
  const cretChalk = new THREE.Mesh(
    track(new THREE.BoxGeometry(12, 2.2, 1.2)),
    track(new THREE.MeshStandardMaterial({ map: createRockStrataTexture(track, '#d2cab9', '#bfb6a2', '#e0d9ca', 66075), roughness: 0.9 })),
  );
  cretChalk.position.y = -1.1;
  // Thin razor-sharp dark iridium-enriched K–Pg boundary clay layer!
  const kpgClay = new THREE.Mesh(
    track(new THREE.BoxGeometry(12.04, 0.14, 1.24)),
    track(new THREE.MeshStandardMaterial({ color: '#3b2d26', emissive: '#6e3418', emissiveIntensity: 0.22, roughness: 0.78 })),
  );
  kpgClay.position.y = 0.05;
  const paleoLime = new THREE.Mesh(
    track(new THREE.BoxGeometry(12, 2.2, 1.2)),
    track(new THREE.MeshStandardMaterial({ map: createRockStrataTexture(track, '#b8ae99', '#a39882', '#c8bfa9', 66076), roughness: 0.88 })),
  );
  paleoLime.position.y = 1.22;
  cliffBack.add(cretChalk, kpgClay, paleoLime);
  coreShowcaseGroup.add(cliffBack);

  // Lab inspection table with extracted cylindrical rock core tray + hero horizontal K–Pg boundary core
  const tableMat = track(new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.45, metalness: 0.25 }));
  const tableTop = new THREE.Mesh(track(new THREE.BoxGeometry(2.8, 0.08, 1.35)), tableMat);
  tableTop.position.set(0, 0.95, 0.35);
  coreShowcaseGroup.add(tableTop);
  for (const [tx, tz] of [
    [-1.25, -0.22],
    [1.25, -0.22],
    [-1.25, 0.92],
    [1.25, 0.92],
  ]) {
    const leg = new THREE.Mesh(track(new THREE.CylinderGeometry(0.035, 0.035, 0.95, 8)), steelMat);
    leg.position.set(tx, 0.475, tz);
    coreShowcaseGroup.add(leg);
  }

  // Hero cylindrical geological drill core showing Cretaceous -> thin dark Iridium K-Pg clay -> Paleogene strata
  const coreCylinder = new THREE.Group();
  coreCylinder.position.set(-0.2, 1.12, 0.35);
  const coreTray = new THREE.Mesh(
    track(new THREE.BoxGeometry(2.1, 0.14, 0.62)),
    track(new THREE.MeshStandardMaterial({ color: '#8f6b44', roughness: 0.82 })),
  );
  coreTray.position.y = -0.06;
  coreCylinder.add(coreTray);

  const coreHalfA = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.11, 0.11, 0.86, 16)),
    track(new THREE.MeshStandardMaterial({ color: '#d5cdbc', roughness: 0.82 })),
  );
  coreHalfA.rotation.z = Math.PI / 2;
  coreHalfA.position.x = -0.47;

  const coreBoundaryBand = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.114, 0.114, 0.08, 16)),
    track(new THREE.MeshStandardMaterial({ color: '#382a22', emissive: '#9a4618', emissiveIntensity: 0.35, roughness: 0.68 })),
  );
  coreBoundaryBand.rotation.z = Math.PI / 2;

  const coreHalfB = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.11, 0.11, 0.86, 16)),
    track(new THREE.MeshStandardMaterial({ color: '#b5ab96', roughness: 0.84 })),
  );
  coreHalfB.rotation.z = Math.PI / 2;
  coreHalfB.position.x = 0.47;
  coreCylinder.add(coreHalfA, coreBoundaryBand, coreHalfB);
  coreShowcaseGroup.add(coreCylinder);

  // Rotating microscopic Shocked Quartz crystal mounted cleanly on a specimen stand on the right side of the table
  const quartzPedestal = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.16, 0.2, 0.08, 16)),
    track(new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.4, metalness: 0.6 })),
  );
  quartzPedestal.position.set(1.08, 1.02, 0.42);
  coreShowcaseGroup.add(quartzPedestal);

  const shockedQuartzGroup = new THREE.Group();
  shockedQuartzGroup.position.set(1.08, 1.48, 0.42);
  shockedQuartzGroup.scale.setScalar(0.56);
  const quartzMat = track(
    new THREE.MeshPhysicalMaterial({
      color: '#dce8f5',
      roughness: 0.18,
      metalness: 0.05,
      clearcoat: 0.7,
      transparent: true,
      opacity: 0.78,
      envMapIntensity: 0.55,
    }),
  );
  const quartzBody = new THREE.Mesh(track(new THREE.CylinderGeometry(0.32, 0.32, 0.68, 6)), quartzMat);
  const quartzTipA = new THREE.Mesh(track(new THREE.ConeGeometry(0.32, 0.28, 6)), quartzMat);
  quartzTipA.position.y = 0.48;
  const quartzTipB = new THREE.Mesh(track(new THREE.ConeGeometry(0.32, 0.28, 6)), quartzMat);
  quartzTipB.rotation.x = Math.PI;
  quartzTipB.position.y = -0.48;
  shockedQuartzGroup.add(quartzBody, quartzTipA, quartzTipB);

  // Intersecting microscopic shock lamellae planes inside the quartz crystal
  const pdfMat = track(new THREE.MeshBasicMaterial({ color: '#f59e0b', transparent: true, opacity: 0.68, side: THREE.DoubleSide }));
  for (let i = -2; i <= 2; i++) {
    const lamA = new THREE.Mesh(track(new THREE.PlaneGeometry(0.56, 0.016)), pdfMat);
    lamA.position.set(0, i * 0.11, 0);
    lamA.rotation.z = 0.46;
    const lamB = new THREE.Mesh(track(new THREE.PlaneGeometry(0.56, 0.016)), pdfMat);
    lamB.position.set(0, i * 0.11, 0);
    lamB.rotation.z = -0.46;
    shockedQuartzGroup.add(lamA, lamB);
  }
  coreShowcaseGroup.add(shockedQuartzGroup);

  // Two realistic modern scientists examining the K–Pg core & seismic outcrop (cleanly separated from quartz crystal!)
  const sciA = buildModernScientist(track, '#33526e', '#3c4654', '#eab308');
  sciA.root.position.set(-1.15, 0, -0.62);
  sciA.root.rotation.y = 0.42;
  coreShowcaseGroup.add(sciA.root);

  const sciB = buildModernScientist(track, '#b8a88a', '#4a5568', '#f8fafc');
  sciB.root.position.set(1.55, 0, -0.78);
  sciB.root.rotation.y = -0.58;
  coreShowcaseGroup.add(sciB.root);

  group.add(coreShowcaseGroup);

  return {
    group,
    rigGroup,
    drillPipe,
    oceanMesh,
    oceanBasePos,
    seismicCutawayGroup,
    seismicPulseLight,
    coreShowcaseGroup,
    coreCylinder,
    shockedQuartzGroup,
    scientistA: { root: sciA.root, head: sciA.head, armR: sciA.armR },
    scientistB: { root: sciB.root, head: sciB.head, armL: sciB.armL },
  };
}

// =============================================================================
// MASTER BUILDER FOR ALL 6 DOCUMENTARY STAGES
// =============================================================================
export function buildDinosaursLostEarthFilmRig(scene: THREE.Scene, track: DinoTrackFn): DinosaursLostEarthFilmRig {
  scene.background = new THREE.Color('#0c1f35');
  scene.environmentIntensity = 0.48;

  const { mesh: skyDome, mat: skyMat } = createSkyDomeShader(track);
  scene.add(skyDome);

  const hemiLight = new THREE.HemisphereLight('#a8d2ee', '#5b5241', 0.65);
  scene.add(hemiLight);

  const sunLight = new THREE.DirectionalLight('#fff1d8', 1.82);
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

  const fillLight = new THREE.DirectionalLight('#86b8dc', 0.5);
  fillLight.position.set(-16, 12, -14);
  scene.add(fillLight);

  const cretaceous = buildCretaceousWorldStage(track);
  const orbital = buildOrbitalAsteroidStage(track);
  const impact = buildImpactCraterStage(track);
  const spread = buildConsequencesSpreadStage(track);
  const survivors = buildSurvivorsWetlandStage(track);
  const evidence = buildScientificEvidenceStage(track);

  scene.add(
    cretaceous.group,
    orbital.group,
    impact.group,
    spread.group,
    survivors.group,
    evidence.group,
  );

  return {
    scene,
    skyDome,
    skyMat,
    sunLight,
    fillLight,
    hemiLight,
    cretaceous,
    orbital,
    impact,
    spread,
    survivors,
    evidence,
  };
}
