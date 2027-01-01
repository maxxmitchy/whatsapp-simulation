import * as THREE from 'three';

type TrackResource = <T extends { dispose: () => void }>(res: T) => T;

// =============================================================================
// DETERMINISTIC SEEDED RNG & NOISE HELPERS
// =============================================================================
function makeRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hash3(x: number, y: number, z: number): number {
  const h = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453123;
  return h - Math.floor(h);
}

function valueNoise3(x: number, y: number, z: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fy = y - iy;
  const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const uz = fz * fz * (3 - 2 * fz);

  const n000 = hash3(ix, iy, iz);
  const n100 = hash3(ix + 1, iy, iz);
  const n010 = hash3(ix, iy + 1, iz);
  const n110 = hash3(ix + 1, iy + 1, iz);
  const n001 = hash3(ix, iy, iz + 1);
  const n101 = hash3(ix + 1, iy, iz + 1);
  const n011 = hash3(ix, iy + 1, iz + 1);
  const n111 = hash3(ix + 1, iy + 1, iz + 1);

  const nx00 = n000 + (n100 - n000) * ux;
  const nx10 = n010 + (n110 - n010) * ux;
  const nx01 = n001 + (n101 - n001) * ux;
  const nx11 = n011 + (n111 - n011) * ux;

  const nxy0 = nx00 + (nx10 - nx00) * uy;
  const nxy1 = nx01 + (nx11 - nx01) * uy;

  return nxy0 + (nxy1 - nxy0) * uz;
}

// Domain-warped two-scale ridged gyri/sulci folding field for realistic human cerebral cortex
function corticalGyriField(x: number, y: number, z: number): number {
  const wx = (valueNoise3(x * 1.9 + 3.1, y * 1.9, z * 1.9) - 0.5) * 0.88;
  const wy = (valueNoise3(x * 1.9, y * 1.9 + 7.4, z * 1.9) - 0.5) * 0.88;
  const wz = (valueNoise3(x * 1.9, y * 1.9, z * 1.9 + 11.2) - 0.5) * 0.88;
  const px = x + wx;
  const py = y + wy;
  const pz = z + wz;

  // Primary meandering gyral ribbons
  const waveA = Math.sin(px * 7.6 + Math.cos(py * 6.2 + pz * 5.4) * 2.15);
  const waveB = Math.cos(pz * 7.2 + Math.sin(px * 5.8 - py * 6.4) * 2.05);
  const waveC = Math.sin(py * 8.2 + Math.cos(pz * 6.1 + px * 5.2) * 1.85);
  const primary = waveA * 0.42 + waveB * 0.36 + waveC * 0.22;

  // Secondary finer sulcal branching
  const sec = Math.sin(px * 13.5 - pz * 11.2 + Math.cos(py * 12.0) * 1.4) * 0.18;
  const combined = primary * 0.88 + sec;

  // Sharp narrow inward sulcal crevices, broad rounded convex gyral crowns
  const absC = Math.min(1.0, Math.abs(combined));
  const ridge = Math.pow(absC, 0.52);
  return 1.0 - Math.pow(1.0 - ridge, 2.2); // 0.0 inside deep narrow sulcus, 1.0 on broad gyral crown
}

// =============================================================================
// EXPORTED TYPES & STAGE BUNDLE
// =============================================================================
export interface ConnectomeTract {
  curve: THREE.CatmullRomCurve3;
  tubeMat: THREE.MeshStandardMaterial;
  system: 'cortico-cortical' | 'memory' | 'emotion' | 'sensory' | 'consciousness' | 'cerebellar';
  pulseColor: THREE.Color;
}

export interface ConnectomePulse {
  tractIndex: number;
  phase: number;
  speed: number;
  scale: number;
}

export interface NeuronPulse {
  curve: THREE.CatmullRomCurve3;
  phase: number;
  speed: number;
  isHero: boolean;
}

export interface SynapticVesicleAnim {
  mesh: THREE.Mesh;
  startPos: THREE.Vector3;
  dockPos: THREE.Vector3;
  phase: number;
  isFusing: boolean;
}

export interface SynapticReceptorAnim {
  group: THREE.Group;
  leftLobe: THREE.Mesh;
  rightLobe: THREE.Mesh;
  glowMat: THREE.MeshStandardMaterial;
  pos: THREE.Vector3;
  phase: number;
}

export interface HumanBrainWorldBundle {
  root: THREE.Group;
  // 4 Coordinated Multi-Scale Biological Stages
  portraitBrainStage: THREE.Group;
  neuronStage: THREE.Group;
  synapseStage: THREE.Group;
  sensoryStage: THREE.Group;

  // Stage 1: Human Portrait + Cranium + Complete Anatomically Accurate Brain
  studioBackdropMat: THREE.MeshBasicMaterial;
  humanPortraitGroup: THREE.Group;
  skinMat: THREE.MeshPhysicalMaterial;
  hairMat: THREE.MeshStandardMaterial;
  shirtMat: THREE.MeshStandardMaterial;
  scleraMat: THREE.MeshPhysicalMaterial;
  lipMat: THREE.MeshPhysicalMaterial;
  craniumGroup: THREE.Group;
  craniumMat: THREE.MeshPhysicalMaterial;
  leftEyePivot: THREE.Group;
  rightEyePivot: THREE.Group;
  leftUpperEyelid: THREE.Mesh;
  rightUpperEyelid: THREE.Mesh;
  leftBrow: THREE.Mesh;
  rightBrow: THREE.Mesh;
  mouthGroup: THREE.Group;
  starBackdropGroup: THREE.Group;

  brainRootGroup: THREE.Group;
  leftHemiMesh: THREE.Mesh;
  rightHemiMesh: THREE.Mesh;
  leftHemiMat: THREE.MeshPhysicalMaterial;
  rightHemiMat: THREE.MeshPhysicalMaterial;
  vasculatureGroup: THREE.Group;
  cerebellumGroup: THREE.Group;
  brainstemGroup: THREE.Group;
  subcorticalGroup: THREE.Group;
  hippocampusMat: THREE.MeshPhysicalMaterial;
  amygdalaMat: THREE.MeshPhysicalMaterial;
  thalamusMat: THREE.MeshPhysicalMaterial;
  hypothalamusMat: THREE.MeshPhysicalMaterial;
  corpusCallosumMat: THREE.MeshPhysicalMaterial;
  ventricleMat: THREE.MeshPhysicalMaterial;
  anatomyLabelsGroup: THREE.Group;
  anatomyOuterLabelsGroup: THREE.Group;
  anatomyDeepLabelsGroup: THREE.Group;
  connectomeGroup: THREE.Group;
  connectomeTracts: ConnectomeTract[];
  connectomePulses: ConnectomePulse[];
  connectomePulseInst: THREE.InstancedMesh;
  brainSurfacePulsesInst: THREE.InstancedMesh;
  brainSurfacePulsePoints: THREE.Vector3[];

  // Stage 2: Microscopic Neural Forest
  heroNeuronGroup: THREE.Group;
  heroSomaGlowMat: THREE.MeshStandardMaterial;
  heroAxonCurve: THREE.CatmullRomCurve3;
  myelinNodePositions: THREE.Vector3[];
  actionPotentialRing: THREE.Mesh;
  actionPotentialMat: THREE.MeshBasicMaterial;
  dendriticSpinesInst: THREE.InstancedMesh;
  dendriticSpineBaseMatrices: THREE.Matrix4[];
  dendriticSpinePositions: THREE.Vector3[];
  neuronPulses: NeuronPulse[];
  neuronPulseInst: THREE.InstancedMesh;
  capillaryCellsInst: THREE.InstancedMesh;
  capillaryCurve: THREE.CatmullRomCurve3;
  neuronDustPoints: THREE.Points;

  // Stage 3: Molecular Synaptic Cleft
  presynapticGroup: THREE.Group;
  postsynapticGroup: THREE.Group;
  postsynapticGlowMat: THREE.MeshStandardMaterial;
  synapticVesicles: SynapticVesicleAnim[];
  synapticReceptors: SynapticReceptorAnim[];
  neurotransmitterInst: THREE.InstancedMesh;
  neurotransmitterSeeds: Array<{
    origin: THREE.Vector3;
    target: THREE.Vector3;
    phase: number;
    speed: number;
    driftX: number;
    driftZ: number;
  }>;
  synapseDustPoints: THREE.Points;

  // Stage 4: Sensory Perception & Active Optical Interpretation
  sensoryPathwayGroup: THREE.Group;
  eyeAssemblyGroup: THREE.Group;
  lightRaysInst: THREE.InstancedMesh;
  opticSignalInst: THREE.InstancedMesh;
  opticNerveCurve: THREE.CatmullRomCurve3;
  soundRingsGroup: THREE.Group;
  illusionGroup: THREE.Group;
  illusionTriangleMat: THREE.MeshBasicMaterial;
}

// =============================================================================
// PROCEDURAL BIOLOGICAL TEXTURES (PBR CanvasTexture, SRGBColorSpace)
// =============================================================================
function createCorticalTextures(track: TrackResource): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const w = 1024;
  const h = 1024;
  const colCanvas = document.createElement('canvas');
  colCanvas.width = w;
  colCanvas.height = h;
  const cCtx = colCanvas.getContext('2d')!;

  const bmpCanvas = document.createElement('canvas');
  bmpCanvas.width = w;
  bmpCanvas.height = h;
  const bCtx = bmpCanvas.getContext('2d')!;

  // Rich living cortical rose-flesh grey matter (calibrated to prevent studio highlight blowout)
  cCtx.fillStyle = '#b97b74';
  cCtx.fillRect(0, 0, w, h);
  bCtx.fillStyle = '#888888';
  bCtx.fillRect(0, 0, w, h);

  const rand = makeRng(314159);

  // Organic tissue sub-lobule mottling & translucent pia mater micro-variation
  for (let i = 0; i < 950; i++) {
    const x = rand() * w;
    const y = rand() * h;
    const r = 10 + rand() * 44;
    const warm = rand() > 0.48;
    cCtx.fillStyle = warm ? 'rgba(218, 168, 156, 0.13)' : 'rgba(116, 52, 54, 0.14)';
    cCtx.beginPath();
    cCtx.arc(x, y, r, 0, Math.PI * 2);
    cCtx.fill();

    bCtx.fillStyle = warm ? 'rgba(205, 205, 205, 0.14)' : 'rgba(55, 55, 55, 0.14)';
    bCtx.beginPath();
    bCtx.arc(x, y, r * 0.82, 0, Math.PI * 2);
    bCtx.fill();
  }

  // Delicate branching pial micro-arterioles and venules hugging the cortical surface
  for (let v = 0; v < 92; v++) {
    const isVein = v % 3 === 0;
    let x = rand() * w;
    let y = rand() * h;
    let ang = rand() * Math.PI * 2;
    cCtx.strokeStyle = isVein ? 'rgba(66, 58, 108, 0.36)' : 'rgba(148, 30, 38, 0.44)';
    cCtx.lineWidth = isVein ? 2.1 : 1.5;
    cCtx.lineCap = 'round';
    cCtx.beginPath();
    cCtx.moveTo(x, y);
    for (let s = 0; s < 18; s++) {
      ang += (rand() - 0.5) * 0.58;
      x += Math.cos(ang) * 14;
      y += Math.sin(ang) * 14;
      cCtx.lineTo(x, y);
      if (s % 5 === 3) {
        // Fine capillary tributary fork
        const branchAng = ang + (rand() > 0.5 ? 0.55 : -0.55);
        cCtx.moveTo(x, y);
        cCtx.lineTo(x + Math.cos(branchAng) * 18, y + Math.sin(branchAng) * 18);
        cCtx.moveTo(x, y);
      }
    }
    cCtx.stroke();
  }

  const map = track(new THREE.CanvasTexture(colCanvas));
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(2, 2);
  map.colorSpace = THREE.SRGBColorSpace;

  const bumpMap = track(new THREE.CanvasTexture(bmpCanvas));
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(2, 2);

  return { map, bumpMap };
}

function createStudioCycloramaTexture(track: TrackResource): THREE.CanvasTexture {
  const w = 512;
  const h = 512;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  // Soft editorial BBC Science dark midnight-slate gradient with gentle central studio glow
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0.0, '#07111e');
  grad.addColorStop(0.38, '#102236');
  grad.addColorStop(0.56, '#152b42');
  grad.addColorStop(0.78, '#0c1828');
  grad.addColorStop(1.0, '#050a12');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  const halo = ctx.createRadialGradient(w * 0.5, h * 0.48, 20, w * 0.5, h * 0.48, w * 0.44);
  halo.addColorStop(0.0, 'rgba(56, 108, 148, 0.28)');
  halo.addColorStop(0.55, 'rgba(26, 56, 86, 0.12)');
  halo.addColorStop(1.0, 'rgba(8, 16, 28, 0.0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, w, h);

  const tex = track(new THREE.CanvasTexture(c));
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createCerebellumTextures(track: TrackResource): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const w = 512;
  const h = 512;
  const colCanvas = document.createElement('canvas');
  colCanvas.width = w;
  colCanvas.height = h;
  const cCtx = colCanvas.getContext('2d')!;

  const bmpCanvas = document.createElement('canvas');
  bmpCanvas.width = w;
  bmpCanvas.height = h;
  const bCtx = bmpCanvas.getContext('2d')!;

  cCtx.fillStyle = '#bd8e82';
  cCtx.fillRect(0, 0, w, h);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, w, h);

  // Characteristic tightly packed horizontal cerebellar folia ridges
  for (let y = 0; y < h; y += 6) {
    const wave = Math.sin(y * 0.14) * 2;
    cCtx.fillStyle = '#d4aa9c';
    cCtx.fillRect(0, y, w, 3);
    cCtx.fillStyle = '#7c4c48';
    cCtx.fillRect(0, y + 3, w, 2);

    bCtx.fillStyle = '#d8d8d8';
    bCtx.fillRect(0, y + wave * 0.2, w, 3);
    bCtx.fillStyle = '#363636';
    bCtx.fillRect(0, y + 3.5, w, 2);
  }

  const map = track(new THREE.CanvasTexture(colCanvas));
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(2, 3);
  map.colorSpace = THREE.SRGBColorSpace;

  const bumpMap = track(new THREE.CanvasTexture(bmpCanvas));
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(2, 3);

  return { map, bumpMap };
}

function createHumanSkinTextures(track: TrackResource): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const w = 512;
  const h = 512;
  const colCanvas = document.createElement('canvas');
  colCanvas.width = w;
  colCanvas.height = h;
  const cCtx = colCanvas.getContext('2d')!;

  const bmpCanvas = document.createElement('canvas');
  bmpCanvas.width = w;
  bmpCanvas.height = h;
  const bCtx = bmpCanvas.getContext('2d')!;

  // Natural warm portrait skin tone with subtle organic variation
  const grad = cCtx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0.0, '#b57b5b');
  grad.addColorStop(0.48, '#c28868');
  grad.addColorStop(0.75, '#b67a5c');
  grad.addColorStop(1.0, '#9e664b');
  cCtx.fillStyle = grad;
  cCtx.fillRect(0, 0, w, h);

  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, w, h);

  const rand = makeRng(202604);
  for (let i = 0; i < 1600; i++) {
    const x = rand() * w;
    const y = rand() * h;
    const r = 1.2 + rand() * 3.5;
    cCtx.fillStyle = rand() > 0.5 ? 'rgba(218, 165, 134, 0.08)' : 'rgba(128, 74, 52, 0.07)';
    cCtx.beginPath();
    cCtx.arc(x, y, r, 0, Math.PI * 2);
    cCtx.fill();

    bCtx.fillStyle = rand() > 0.5 ? 'rgba(150, 150, 150, 0.14)' : 'rgba(105, 105, 105, 0.14)';
    bCtx.fillRect(x, y, 2, 2);
  }

  const map = track(new THREE.CanvasTexture(colCanvas));
  map.colorSpace = THREE.SRGBColorSpace;
  const bumpMap = track(new THREE.CanvasTexture(bmpCanvas));
  return { map, bumpMap };
}

function createIrisTexture(track: TrackResource): THREE.CanvasTexture {
  const s = 512;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d')!;
  const cx = s / 2;
  const cy = s / 2;

  // Natural warm sclera with subtle peripheral shading
  ctx.fillStyle = '#e8e2d8';
  ctx.fillRect(0, 0, s, s);

  // Realistic human iris proportion on equirectangular sphere UV (crisp white sclera visible around iris!)
  const irisR = 54;
  const irisGrad = ctx.createRadialGradient(cx, cy, 10, cx, cy, irisR);
  irisGrad.addColorStop(0.0, '#0d0907');
  irisGrad.addColorStop(0.32, '#100b08');
  irisGrad.addColorStop(0.38, '#7c502b');
  irisGrad.addColorStop(0.72, '#54341c');
  irisGrad.addColorStop(0.89, '#2a1a10');
  irisGrad.addColorStop(1.0, '#1a1412');
  ctx.fillStyle = irisGrad;
  ctx.beginPath();
  ctx.arc(cx, cy, irisR, 0, Math.PI * 2);
  ctx.fill();

  // Radial iris stroma fibres
  const rand = makeRng(7711);
  for (let i = 0; i < 120; i++) {
    const a = (i / 120) * Math.PI * 2 + (rand() - 0.5) * 0.04;
    ctx.strokeStyle = rand() > 0.4 ? 'rgba(188, 134, 78, 0.38)' : 'rgba(38, 22, 12, 0.42)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * 18, cy + Math.sin(a) * 18);
    ctx.lineTo(cx + Math.cos(a) * (45 + rand() * 7), cy + Math.sin(a) * (45 + rand() * 7));
    ctx.stroke();
  }

  // Deep black pupil + subtle studio key catchlight
  ctx.fillStyle = '#060506';
  ctx.beginPath();
  ctx.arc(cx, cy, 19, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = 'rgba(255, 250, 240, 0.9)';
  ctx.beginPath();
  ctx.ellipse(cx + 12, cy - 12, 7, 5, -0.5, 0, Math.PI * 2);
  ctx.fill();

  const tex = track(new THREE.CanvasTexture(c));
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createBioParticleTexture(track: TrackResource): THREE.CanvasTexture {
  const s = 128;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(s / 2, s / 2, 2, s / 2, s / 2, s / 2);
  grad.addColorStop(0.0, 'rgba(255, 250, 238, 1.0)');
  grad.addColorStop(0.32, 'rgba(235, 224, 200, 0.58)');
  grad.addColorStop(0.7, 'rgba(180, 205, 220, 0.16)');
  grad.addColorStop(1.0, 'rgba(120, 160, 190, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, s, s);
  const tex = track(new THREE.CanvasTexture(c));
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createAnatomicalLabelSprite(
  track: TrackResource,
  title: string,
  subtitle: string,
  accentHex: string,
): THREE.Sprite {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 124;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 512, 124);

  ctx.fillStyle = 'rgba(8, 15, 24, 0.86)';
  ctx.beginPath();
  ctx.roundRect(10, 14, 492, 96, 12);
  ctx.fill();

  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 2.4;
  ctx.stroke();

  ctx.fillStyle = '#f5f1e8';
  ctx.font = '700 28px Plus Jakarta Sans, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(title, 256, 56);

  ctx.fillStyle = accentHex;
  ctx.font = '500 18px Plus Jakarta Sans, system-ui, sans-serif';
  ctx.fillText(subtitle, 256, 88);

  const tex = track(new THREE.CanvasTexture(c));
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = track(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false }));
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(0.94, 0.228, 1);
  return sprite;
}

// =============================================================================
// SCULPTED ANATOMICALLY ACCURATE CEREBRAL HEMISPHERE GEOMETRY
// =============================================================================
function createCerebralHemisphereGeometry(
  track: TrackResource,
  side: -1 | 1, // -1 = Left hemisphere, +1 = Right hemisphere
): THREE.BufferGeometry {
  const geo = track(new THREE.SphereGeometry(1.0, 96, 72));
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(pos.count * 3);
  const col = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const ux = pos.getX(i);
    const uy = pos.getY(i);
    const uz = pos.getZ(i);

    // 1. Base anatomical hemisphere proportions:
    //    Width (medial-lateral): ~0.84 per hemisphere
    //    Height (inferior-superior): ~0.98
    //    Length (anterior +Z frontal pole to posterior -Z occipital pole): ~1.48
    let x = ux * 0.78;
    let y = uy * 0.96;
    let z = uz * 1.46;

    // Flatten medial wall cleanly against the longitudinal fissure (x -> 0)
    const isMedial = ux * side < 0;
    if (isMedial) {
      x = side * (0.032 + Math.abs(ux) * 0.065);
    } else {
      x = side * (0.055 + Math.abs(ux) * 0.86);
    }

    // Frontal lobe (+Z): gently tapered anteriorly and rounded superiorly
    if (uz > 0) {
      const frontTaper = 1.0 - 0.20 * uz * uz;
      x = side * (0.045 + (Math.abs(x) - 0.045) * frontTaper);
      y += uz * 0.04;
    }

    // Occipital lobe (-Z): tapered occipital pole + tentorial concavity for cerebellum!
    if (uz < 0) {
      const occTaper = 1.0 - 0.25 * uz * uz;
      x = side * (0.045 + (Math.abs(x) - 0.045) * occTaper);
      if (uy < 0) {
        y += Math.abs(uz) * Math.abs(uy) * 0.44;
      }
    }

    // Temporal lobe protrusion: unmistakable lateral-inferior lobe
    const tempZone =
      Math.exp(-Math.pow((uz - 0.08) / 0.50, 2)) *
      Math.exp(-Math.pow((uy + 0.36) / 0.33, 2)) *
      (isMedial ? 0.04 : Math.max(0, Math.abs(ux)));
    x += side * tempZone * 0.25;
    y -= tempZone * 0.22;
    z += tempZone * 0.14;

    // Sylvian (lateral) fissure deep cleft separating temporal lobe from frontal/parietal opercula
    const sylvianLine = -0.14 + (uz - 0.25) * -0.26;
    const sylvianDist = Math.abs(uy - sylvianLine);
    const sylvianMask =
      !isMedial && uz > -0.45 && uz < 0.68
        ? Math.exp(-Math.pow(sylvianDist / 0.095, 2)) * Math.max(0, Math.abs(ux) - 0.22)
        : 0;

    // Central sulcus (Rolando) clear oblique groove separating frontal & parietal lobes
    const centralLine = 0.08 - uy * 0.38;
    const centralMask =
      !isMedial && uy > -0.05
        ? Math.exp(-Math.pow((uz - centralLine) / 0.075, 2)) * 0.68
        : 0;

    // Smooth inferior orbital surface elevation (NO hard discontinuity cliff!)
    const orbFlat =
      THREE.MathUtils.smoothstep(uz, -0.05, 0.55) *
      THREE.MathUtils.smoothstep(-uy, 0.18, 0.72);
    y += orbFlat * 0.26;

    // Smooth ventral closure underneath temporal/central base so ventral cortex wraps organically
    if (uy < -0.55) {
      const ventralT = THREE.MathUtils.smoothstep(-uy, 0.55, 1.0);
      y = THREE.MathUtils.lerp(y, -0.68, ventralT * 0.42);
    }

    // 2. High-definition sculpted 3D cerebral gyri & sulci folding
    const gyri = corticalGyriField(x * 1.48, y * 1.48, z * 1.48);
    const foldAmp = isMedial ? 0.045 : 0.098;
    const outwardDirX = isMedial ? -side * 0.28 : ux;
    const disp = (gyri - 0.56) * foldAmp - sylvianMask * 0.155 - centralMask * 0.062;

    x += outwardDirX * disp;
    y += uy * disp;
    z += uz * disp;

    pos.setXYZ(i, x, y, z);

    // 3. Rich anatomical ambient occlusion & deep sulcal shadow baked into vertex colors
    const sulcusDepth = THREE.MathUtils.clamp(gyri - sylvianMask * 0.85 - centralMask * 0.45, 0.0, 1.0);
    const aoCurve = Math.pow(sulcusDepth, 1.15);
    col.setRGB(
      THREE.MathUtils.lerp(0.32, 0.96, aoCurve),
      THREE.MathUtils.lerp(0.14, 0.78, aoCurve),
      THREE.MathUtils.lerp(0.16, 0.74, aoCurve),
    );
    colors[i * 3] = col.r;
    colors[i * 3 + 1] = col.g;
    colors[i * 3 + 2] = col.b;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return geo;
}

// =============================================================================
// SCULPTED ANATOMICAL 3D HUMAN PORTRAIT BUST (Classical Studio Portrait Sculpture)
// =============================================================================
function buildHumanPortraitBust(
  track: TrackResource,
  skinMat: THREE.MeshPhysicalMaterial,
  hairMat: THREE.MeshStandardMaterial,
  shirtMat: THREE.MeshStandardMaterial,
  irisTex: THREE.CanvasTexture,
): {
  humanPortraitGroup: THREE.Group;
  scleraMat: THREE.MeshPhysicalMaterial;
  lipMat: THREE.MeshPhysicalMaterial;
  leftEyePivot: THREE.Group;
  rightEyePivot: THREE.Group;
  leftUpperEyelid: THREE.Mesh;
  rightUpperEyelid: THREE.Mesh;
  leftBrow: THREE.Mesh;
  rightBrow: THREE.Mesh;
  mouthGroup: THREE.Group;
} {
  const humanPortraitGroup = new THREE.Group();

  // 1. Anatomically Sculpted Craniofacial Head Mesh
  const headGeo = track(new THREE.SphereGeometry(1.52, 72, 58));
  const hPos = headGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < hPos.count; i++) {
    const ux = hPos.getX(i) / 1.52;
    const uy = hPos.getY(i) / 1.52;
    const uz = hPos.getZ(i) / 1.52;

    let x = ux * 1.42;
    let y = uy * 1.88;
    let z = uz * 1.64;

    // Cranial vault (posterior-superior anatomical profile)
    if (uy > 0.08) {
      const vault = Math.sin(Math.min(1, uy) * Math.PI * 0.84);
      x *= 1.0 + vault * 0.07;
      z *= 1.0 + vault * 0.08;
    }

    // Taper lower jaw and chin naturally (classic sculptural jawline, not pointy)
    if (uy < 0) {
      const jawT = Math.min(1, Math.abs(uy));
      const jawNarrow = 1.0 - 0.30 * Math.pow(jawT, 1.45);
      x *= jawNarrow;
      if (uz > 0) {
        // Soft anatomical chin prominence + subtle labiomental crease above chin
        const chin = Math.exp(-Math.pow((uy + 0.80) / 0.17, 2)) * Math.exp(-Math.pow(ux / 0.30, 2));
        const crease = Math.exp(-Math.pow((uy + 0.63) / 0.06, 2)) * Math.exp(-Math.pow(ux / 0.24, 2));
        z += chin * 0.20 - crease * 0.06;
        y -= chin * 0.04;
      } else {
        // Suboccipital neck transition
        z *= 1.0 - 0.22 * jawT;
      }
    }

    // Gentle temporal hollowing
    const temple = Math.exp(-Math.pow((uy - 0.20) / 0.22, 2)) * Math.exp(-Math.pow((uz - 0.24) / 0.30, 2)) * Math.pow(Math.abs(ux), 2);
    x *= 1.0 - temple * 0.09;

    // Anterior facial features (cleanly sculpted orbits, brow ridge, cheeks, nose, philtrum)
    if (uz > 0.42) {
      const eyeL = Math.exp(-Math.pow((ux + 0.33) / 0.18, 2) - Math.pow((uy - 0.04) / 0.12, 2));
      const eyeR = Math.exp(-Math.pow((ux - 0.33) / 0.18, 2) - Math.pow((uy - 0.04) / 0.12, 2));
      z -= (eyeL + eyeR) * 0.26;

      // Subtle brow ridge directly above orbits
      const brow = Math.exp(-Math.pow((uy - 0.19) / 0.075, 2)) * Math.exp(-Math.pow(ux / 0.56, 2));
      z += brow * 0.09;

      // Sculpted zygomatic cheekbones
      const cheekL = Math.exp(-Math.pow((ux + 0.45) / 0.24, 2) - Math.pow((uy + 0.15) / 0.17, 2));
      const cheekR = Math.exp(-Math.pow((ux - 0.45) / 0.24, 2) - Math.pow((uy + 0.15) / 0.17, 2));
      z += (cheekL + cheekR) * 0.15;
      x += Math.sign(ux) * (cheekL + cheekR) * 0.07;

      // Sculpted nasal bridge, tip & delicate wings
      const noseBridge =
        Math.exp(-Math.pow(ux / 0.105, 2)) *
        Math.exp(-Math.pow((uy + 0.09) / 0.21, 2)) *
        THREE.MathUtils.smoothstep(uy, -0.32, 0.14);
      const noseTip = Math.exp(-Math.pow(ux / 0.13, 2) - Math.pow((uy + 0.23) / 0.09, 2));
      const alaL = Math.exp(-Math.pow((ux + 0.12) / 0.065, 2) - Math.pow((uy + 0.26) / 0.055, 2));
      const alaR = Math.exp(-Math.pow((ux - 0.12) / 0.065, 2) - Math.pow((uy + 0.26) / 0.055, 2));
      z += noseBridge * 0.25 + noseTip * 0.30 + (alaL + alaR) * 0.11;
      y -= noseTip * 0.03;

      // Subtle upper/lower mouth mound so sculpted lips seat naturally proud of the face
      const mouthMound = Math.exp(-Math.pow(ux / 0.28, 2) - Math.pow((uy + 0.48) / 0.11, 2));
      z += mouthMound * 0.07;
    }

    hPos.setXYZ(i, x, y, z);
  }
  headGeo.computeVertexNormals();
  const headMesh = new THREE.Mesh(headGeo, skinMat);
  headMesh.position.set(0, -0.15, 0.10);
  headMesh.castShadow = true;
  headMesh.receiveShadow = true;
  humanPortraitGroup.add(headMesh);

  // 2. Sculpted Expressive Eyes (Cornea, Sclera, Natural Iris + Sculpted Almond Eyelid Rims)
  const scleraMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xf0ebe2,
      map: irisTex,
      roughness: 0.14,
      metalness: 0.0,
      clearcoat: 0.85,
      clearcoatRoughness: 0.06,
      transparent: true,
      opacity: 1.0,
    }),
  );
  const eyelidMat = skinMat;

  const makeEye = (side: -1 | 1) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.47, -0.08, 1.44);

    const eyeball = new THREE.Mesh(track(new THREE.SphereGeometry(0.185, 24, 20)), scleraMat);
    eyeball.rotation.y = -Math.PI / 2;
    pivot.add(eyeball);

    // Curved upper eyelid shell that blinks smoothly over the cornea
    const lidGeo = track(new THREE.SphereGeometry(0.202, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.56));
    const upperLid = new THREE.Mesh(lidGeo, eyelidMat);
    upperLid.rotation.x = -0.58; // Natural open resting lid
    pivot.add(upperLid);

    // Subtle dark upper lash rim framing the almond opening cleanly
    const lashCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.16, 0.01, 0.12),
      new THREE.Vector3(0.0, 0.075, 0.195),
      new THREE.Vector3(0.16, 0.01, 0.12),
    ]);
    const lashMesh = new THREE.Mesh(track(new THREE.TubeGeometry(lashCurve, 14, 0.014, 6, false)), hairMat);
    pivot.add(lashMesh);

    // Lower eyelid cradle
    const lowerLid = new THREE.Mesh(
      track(new THREE.SphereGeometry(0.198, 20, 10, 0, Math.PI * 2, Math.PI * 0.62, Math.PI * 0.38)),
      eyelidMat,
    );
    lowerLid.rotation.x = 0.24;
    pivot.add(lowerLid);

    humanPortraitGroup.add(pivot);
    return { pivot, upperLid };
  };

  const leftEye = makeEye(-1);
  const rightEye = makeEye(1);

  // 3. Sculpted Curved Eyebrows (cleanly proud of the brow ridge!)
  const makeBrow = (side: -1 | 1) => {
    const browCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-side * 0.24, -0.015, 0.055),
      new THREE.Vector3(-side * 0.06, 0.032, 0.048),
      new THREE.Vector3(side * 0.14, 0.022, -0.015),
      new THREE.Vector3(side * 0.28, -0.042, -0.105),
    ]);
    const browMesh = new THREE.Mesh(track(new THREE.TubeGeometry(browCurve, 16, 0.036, 8, false)), hairMat);
    browMesh.position.set(side * 0.47, 0.20, 1.69);
    humanPortraitGroup.add(browMesh);
    return browMesh;
  };
  const leftBrow = makeBrow(-1);
  const rightBrow = makeBrow(1);

  // 4. Sculpted Natural Lips (seated cleanly proud of the anterior mouth surface!)
  const lipMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0x8a473e,
      roughness: 0.64,
      metalness: 0.0,
      clearcoat: 0.06,
      transparent: true,
      opacity: 1.0,
    }),
  );
  const mouthGroup = new THREE.Group();
  mouthGroup.position.set(0, -1.03, 1.55);

  const upperLipCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.30, -0.025, -0.12),
    new THREE.Vector3(-0.11, 0.048, 0.045),
    new THREE.Vector3(0.0, 0.026, 0.068),
    new THREE.Vector3(0.11, 0.048, 0.045),
    new THREE.Vector3(0.30, -0.025, -0.12),
  ]);
  const upperLip = new THREE.Mesh(track(new THREE.TubeGeometry(upperLipCurve, 22, 0.056, 10, false)), lipMat);
  mouthGroup.add(upperLip);

  const lowerLipCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.27, -0.038, -0.11),
    new THREE.Vector3(-0.10, -0.088, 0.048),
    new THREE.Vector3(0.0, -0.095, 0.065),
    new THREE.Vector3(0.10, -0.088, 0.048),
    new THREE.Vector3(0.27, -0.038, -0.11),
  ]);
  const lowerLip = new THREE.Mesh(track(new THREE.TubeGeometry(lowerLipCurve, 20, 0.064, 10, false)), lipMat);
  mouthGroup.add(lowerLip);
  humanPortraitGroup.add(mouthGroup);

  // 5. Sculpted Ears
  const earGeo = track(new THREE.TorusGeometry(0.24, 0.072, 10, 18, Math.PI * 1.45));
  for (const side of [-1, 1] as const) {
    const ear = new THREE.Mesh(earGeo, skinMat);
    ear.position.set(side * 1.42, -0.22, -0.06);
    ear.rotation.y = side * (Math.PI / 2 - 0.24);
    ear.rotation.z = side * 0.2;
    ear.scale.set(0.82, 1.32, 0.64);
    humanPortraitGroup.add(ear);
  }

  // 6. Sculpted Natural Hair Coiffure (cleanly swept ABOVE the forehead and brows so eyes are 100% open & unobstructed!)
  const hairGeo = track(new THREE.SphereGeometry(1.58, 52, 40, 0, Math.PI * 2, 0, Math.PI * 0.50));
  const hrPos = hairGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < hrPos.count; i++) {
    const hx = hrPos.getX(i);
    const hy = hrPos.getY(i);
    const hz = hrPos.getZ(i);
    const nx = hx / 1.58;
    const ny = hy / 1.58;
    const nz = hz / 1.58;
    const wave = valueNoise3(hx * 3.4, hy * 3.4, hz * 3.4);
    const strand = Math.sin(nx * 18 + ny * 7) * 0.014;
    const s = 1.0 + (wave - 0.5) * 0.05 + strand;
    // Clean high hairline arc on anterior forehead, gently hugging temples and posterior crown
    let yAdj = hy * 1.18 * s;
    let zAdj = hz * 1.12 * s;
    if (nz > 0.12) {
      const frontLift = THREE.MathUtils.smoothstep(nz, 0.12, 0.85) * (1.0 - THREE.MathUtils.smoothstep(ny, 0.45, 0.92));
      yAdj += frontLift * 0.72;
      zAdj -= frontLift * 0.08;
    }
    hrPos.setXYZ(i, hx * 0.98 * s, yAdj, zAdj);
  }
  hairGeo.computeVertexNormals();
  const hairCrown = new THREE.Mesh(hairGeo, hairMat);
  hairCrown.position.set(0, -0.02, -0.01);
  hairCrown.scale.set(0.96, 1.0, 0.98);
  hairCrown.rotation.x = -0.16;
  humanPortraitGroup.add(hairCrown);

  // Subtle side-swept anterior hairline contour high on the upper forehead
  const fringeCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-1.32, 0.55, 0.28),
    new THREE.Vector3(-0.88, 0.98, 0.98),
    new THREE.Vector3(0.0, 1.14, 1.24),
    new THREE.Vector3(0.88, 0.98, 0.98),
    new THREE.Vector3(1.32, 0.55, 0.28),
  ]);
  const fringeMesh = new THREE.Mesh(track(new THREE.TubeGeometry(fringeCurve, 28, 0.11, 10, false)), hairMat);
  fringeMesh.scale.set(1.0, 0.82, 0.68);
  humanPortraitGroup.add(fringeMesh);

  // 7. Anatomical Neck (open-ended so no top cap disc ever shows during translucent skull fade!) & Dark Studio Shoulders
  const neckGeo = track(new THREE.CylinderGeometry(0.66, 0.82, 1.75, 28, 1, true));
  const neck = new THREE.Mesh(neckGeo, skinMat);
  neck.position.set(0, -2.28, -0.18);
  neck.rotation.x = 0.08;
  humanPortraitGroup.add(neck);

  const shoulderProfile = [
    new THREE.Vector2(0.84, 0.36),
    new THREE.Vector2(1.58, 0.14),
    new THREE.Vector2(2.48, -0.26),
    new THREE.Vector2(2.88, -1.25),
    new THREE.Vector2(2.78, -2.45),
  ];
  const shouldersGeo = track(new THREE.LatheGeometry(shoulderProfile, 36));
  shouldersGeo.scale(1.18, 1.0, 0.64);
  const shoulders = new THREE.Mesh(shouldersGeo, shirtMat);
  shoulders.position.set(0, -2.92, -0.26);
  humanPortraitGroup.add(shoulders);

  return {
    humanPortraitGroup,
    scleraMat,
    lipMat,
    leftEyePivot: leftEye.pivot,
    rightEyePivot: rightEye.pivot,
    leftUpperEyelid: leftEye.upperLid,
    rightUpperEyelid: rightEye.upperLid,
    leftBrow,
    rightBrow,
    mouthGroup,
  };
}

// =============================================================================
// STAGE 1B — TRANSLUCENT FRESNEL GLASS-BONE ANATOMICAL CRANIUM SHELL
// =============================================================================
function buildAnatomicalCranium(
  track: TrackResource,
): { craniumGroup: THREE.Group; craniumMat: THREE.MeshPhysicalMaterial } {
  const craniumGroup = new THREE.Group();
  const craniumMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xcbd8e4,
      emissive: 0x26445c,
      emissiveIntensity: 0.25,
      roughness: 0.22,
      metalness: 0.05,
      clearcoat: 0.9,
      clearcoatRoughness: 0.15,
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
      side: THREE.FrontSide,
    }),
  );

  // Sculpted anatomically contoured translucent neurocranium shell (NO floating brow bars!)
  const vaultGeo = track(new THREE.SphereGeometry(1.48, 52, 40, 0, Math.PI * 2, 0, Math.PI * 0.78));
  const vPos = vaultGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < vPos.count; i++) {
    const x = vPos.getX(i);
    const y = vPos.getY(i);
    const z = vPos.getZ(i);
    const nx = x / 1.48;
    const ny = y / 1.48;
    const nz = z / 1.48;
    // Slight cranial elongation anteriorly-posteriorly + delicate zygomatic taper below
    let sx = x * 0.94;
    let sy = y * 1.04;
    let sz = z * 1.15;
    if (ny < 0 && nz > 0.35) {
      // Delicate recessed orbital indentations on the translucent glass-bone skull
      const orbL = Math.exp(-Math.pow((nx + 0.34) / 0.19, 2) - Math.pow((ny + 0.14) / 0.16, 2));
      const orbR = Math.exp(-Math.pow((nx - 0.34) / 0.19, 2) - Math.pow((ny + 0.14) / 0.16, 2));
      sz -= (orbL + orbR) * 0.22;
    }
    vPos.setXYZ(i, sx, sy, sz);
  }
  vaultGeo.computeVertexNormals();
  const vault = new THREE.Mesh(vaultGeo, craniumMat);
  vault.position.set(0, 0.12, 0.02);
  craniumGroup.add(vault);

  // Delicate anatomical cranial sutures (coronal & sagittal) hugging the vault cleanly
  const sutureMat = track(
    new THREE.MeshBasicMaterial({
      color: 0xaad0e6,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
    }),
  );
  const coronalCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-1.35, 0.22, 0.32),
    new THREE.Vector3(-0.88, 1.24, 0.38),
    new THREE.Vector3(0, 1.62, 0.42),
    new THREE.Vector3(0.88, 1.24, 0.38),
    new THREE.Vector3(1.35, 0.22, 0.32),
  ]);
  craniumGroup.add(new THREE.Mesh(track(new THREE.TubeGeometry(coronalCurve, 28, 0.011, 6, false)), sutureMat));

  const sagittalCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 1.62, 0.42),
    new THREE.Vector3(0, 1.56, -0.35),
    new THREE.Vector3(0, 1.15, -1.24),
    new THREE.Vector3(0, 0.42, -1.62),
  ]);
  craniumGroup.add(new THREE.Mesh(track(new THREE.TubeGeometry(sagittalCurve, 24, 0.01, 6, false)), sutureMat));

  return { craniumGroup, craniumMat };
}

// =============================================================================
// STAGE 2 — MICROSCOPIC NEURAL FOREST (Hero Pyramidal Neuron + Glia + Capillary)
// =============================================================================
function buildMicroscopicNeuronStage(
  track: TrackResource,
  dustTex: THREE.CanvasTexture,
): {
  neuronStage: THREE.Group;
  heroNeuronGroup: THREE.Group;
  heroSomaGlowMat: THREE.MeshStandardMaterial;
  heroAxonCurve: THREE.CatmullRomCurve3;
  myelinNodePositions: THREE.Vector3[];
  actionPotentialRing: THREE.Mesh;
  actionPotentialMat: THREE.MeshBasicMaterial;
  dendriticSpinesInst: THREE.InstancedMesh;
  dendriticSpineBaseMatrices: THREE.Matrix4[];
  dendriticSpinePositions: THREE.Vector3[];
  neuronPulses: NeuronPulse[];
  neuronPulseInst: THREE.InstancedMesh;
  capillaryCellsInst: THREE.InstancedMesh;
  capillaryCurve: THREE.CatmullRomCurve3;
  neuronDustPoints: THREE.Points;
} {
  const neuronStage = new THREE.Group();
  const rand = makeRng(861234);

  // Realistic biological cellular materials (warm pearl-amber-teal bio-microscopy, NOT neon!)
  const somaMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0x4b7ea1,
      emissive: 0x16324a,
      emissiveIntensity: 0.42,
      roughness: 0.36,
      metalness: 0.04,
      clearcoat: 0.48,
      clearcoatRoughness: 0.28,
    }),
  );

  const heroSomaGlowMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffd592,
      emissive: 0xf0a642,
      emissiveIntensity: 0.85,
      roughness: 0.35,
      transparent: true,
      opacity: 0.72,
    }),
  );

  const dendriteMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0x5c8fb0,
      emissive: 0x183852,
      emissiveIntensity: 0.34,
      roughness: 0.42,
      clearcoat: 0.32,
    }),
  );

  const myelinMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xbba88c,
      emissive: 0x241c12,
      emissiveIntensity: 0.14,
      roughness: 0.38,
      metalness: 0.02,
      clearcoat: 0.42,
      clearcoatRoughness: 0.28,
    }),
  );

  const gliaMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0x488874,
      emissive: 0x12332a,
      emissiveIntensity: 0.24,
      roughness: 0.5,
      clearcoat: 0.22,
    }),
  );

  const bgNeuronMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0x2f5b78,
      emissive: 0x0c2130,
      emissiveIntensity: 0.24,
      roughness: 0.48,
      clearcoat: 0.2,
    }),
  );

  const heroNeuronGroup = new THREE.Group();
  neuronStage.add(heroNeuronGroup);

  // 1. Hero Pyramidal Soma (organic pear-shaped sculpted cell body)
  const somaGeo = track(new THREE.SphereGeometry(1.05, 32, 26));
  const sPos = somaGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < sPos.count; i++) {
    const x = sPos.getX(i);
    const y = sPos.getY(i);
    const z = sPos.getZ(i);
    const taper = y > 0 ? 1.0 - y * 0.28 : 1.0 + Math.abs(y) * 0.14;
    const organic = 1.0 + (valueNoise3(x * 2.2, y * 2.2, z * 2.2) - 0.5) * 0.14;
    sPos.setXYZ(i, x * taper * organic, y * 1.28 * organic, z * taper * organic);
  }
  somaGeo.computeVertexNormals();
  const heroSoma = new THREE.Mesh(somaGeo, somaMat);
  heroSoma.position.set(-4.2, 0.4, 0.0);
  heroNeuronGroup.add(heroSoma);

  // Visible warm internal nucleus shimmer
  const nucleus = new THREE.Mesh(track(new THREE.SphereGeometry(0.56, 18, 14)), heroSomaGlowMat);
  nucleus.position.copy(heroSoma.position);
  heroNeuronGroup.add(nucleus);

  // 2. Hero Apical & Basal Dendritic Arbor + Dendritic Spines (150 instanced spines for Seq 04 plasticity!)
  const dendriticSpinePositions: THREE.Vector3[] = [];
  const dendriticSpineBaseMatrices: THREE.Matrix4[] = [];
  const spineDummy = new THREE.Object3D();

  const buildDendriteBranch = (
    origin: THREE.Vector3,
    dir: THREE.Vector3,
    length: number,
    radius: number,
    depth: number,
    collectSpines: boolean,
  ) => {
    const mid = origin
      .clone()
      .addScaledVector(dir, length * 0.5)
      .add(new THREE.Vector3((rand() - 0.5) * 0.45, (rand() - 0.5) * 0.45, (rand() - 0.5) * 0.45));
    const end = origin
      .clone()
      .addScaledVector(dir, length)
      .add(new THREE.Vector3((rand() - 0.5) * 0.7, (rand() - 0.5) * 0.6, (rand() - 0.5) * 0.7));

    const curve = new THREE.CatmullRomCurve3([origin, mid, end]);
    const tubeGeo = track(new THREE.TubeGeometry(curve, 12, radius, 7, false));
    const mesh = new THREE.Mesh(tubeGeo, dendriteMat);
    heroNeuronGroup.add(mesh);

    if (collectSpines && dendriticSpinePositions.length < 150) {
      const count = depth === 1 ? 5 : 4;
      for (let k = 1; k <= count && dendriticSpinePositions.length < 150; k++) {
        const u = k / (count + 1);
        const pt = curve.getPoint(u);
        const offsetDir = new THREE.Vector3(rand() - 0.5, rand() - 0.5, rand() - 0.5).normalize();
        const spinePos = pt.clone().addScaledVector(offsetDir, radius * 1.05);
        spineDummy.position.copy(spinePos);
        spineDummy.lookAt(spinePos.clone().add(offsetDir));
        spineDummy.rotateX(Math.PI / 2);
        const sc = 0.85 + rand() * 0.45;
        spineDummy.scale.set(sc, sc, sc);
        spineDummy.updateMatrix();
        dendriticSpinePositions.push(spinePos);
        dendriticSpineBaseMatrices.push(spineDummy.matrix.clone());
      }
    }

    if (depth > 0) {
      const children = depth === 2 ? 2 : 2;
      for (let c = 0; c < children; c++) {
        const spread = new THREE.Vector3((rand() - 0.5) * 0.85, (rand() - 0.5) * 0.85, (rand() - 0.5) * 0.85);
        const nextDir = dir.clone().add(spread).normalize();
        buildDendriteBranch(end, nextDir, length * 0.72, radius * 0.64, depth - 1, collectSpines);
      }
    }
  };

  const dendriteDirs = [
    new THREE.Vector3(-0.32, 0.92, 0.15), // Apical dendrite rising steeply
    new THREE.Vector3(-0.90, 0.35, 0.25),
    new THREE.Vector3(-0.85, -0.35, -0.32),
    new THREE.Vector3(-0.55, 0.55, -0.65),
    new THREE.Vector3(-0.62, -0.58, 0.48),
    new THREE.Vector3(-0.25, -0.88, -0.22),
  ];
  dendriteDirs.forEach((d, idx) => {
    const start = heroSoma.position.clone().addScaledVector(d.clone().normalize(), 0.82);
    buildDendriteBranch(start, d.clone().normalize(), idx === 0 ? 3.2 : 2.35, idx === 0 ? 0.17 : 0.13, 2, true);
  });

  // Mushroom-shaped dendritic spines (InstancedMesh)
  const spineProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.035, 0.02),
    new THREE.Vector2(0.028, 0.12),
    new THREE.Vector2(0.085, 0.17),
    new THREE.Vector2(0.075, 0.23),
    new THREE.Vector2(0.0, 0.25),
  ];
  const spineGeo = track(new THREE.LatheGeometry(spineProfile, 10));
  const spineMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0x8cc6db,
      emissive: 0x3b728c,
      emissiveIntensity: 0.45,
      roughness: 0.32,
      clearcoat: 0.5,
    }),
  );
  const dendriticSpinesInst = new THREE.InstancedMesh(spineGeo, spineMat, dendriticSpineBaseMatrices.length);
  dendriticSpineBaseMatrices.forEach((m, i) => dendriticSpinesInst.setMatrixAt(i, m));
  dendriticSpinesInst.instanceMatrix.needsUpdate = true;
  dendriticSpinesInst.frustumCulled = false;
  heroNeuronGroup.add(dendriticSpinesInst);

  // 3. Hero Myelinated Axon + Segmented Myelin Sheaths + Nodes of Ranvier + Terminal Boutons
  const heroAxonCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-3.3, 0.25, 0.05),
    new THREE.Vector3(-1.2, 0.12, 0.35),
    new THREE.Vector3(1.2, -0.05, 0.18),
    new THREE.Vector3(3.6, 0.15, -0.22),
    new THREE.Vector3(6.2, -0.10, -0.35),
    new THREE.Vector3(8.4, -0.25, 0.10),
  ]);
  const axonCore = new THREE.Mesh(track(new THREE.TubeGeometry(heroAxonCurve, 64, 0.11, 10, false)), dendriteMat);
  heroNeuronGroup.add(axonCore);

  // 7 Glistening Myelin Sheath Internodes with distinct exposed Nodes of Ranvier
  const myelinNodePositions: THREE.Vector3[] = [];
  const myelinSegments = 7;
  for (let m = 0; m < myelinSegments; m++) {
    const uStart = 0.08 + m * 0.124;
    const uEnd = uStart + 0.098;
    const segPts: THREE.Vector3[] = [];
    for (let s = 0; s <= 6; s++) {
      segPts.push(heroAxonCurve.getPoint(THREE.MathUtils.lerp(uStart, uEnd, s / 6)));
    }
    const segCurve = new THREE.CatmullRomCurve3(segPts);
    const sheath = new THREE.Mesh(track(new THREE.TubeGeometry(segCurve, 12, 0.245, 12, false)), myelinMat);
    heroNeuronGroup.add(sheath);

    // Rounded organic myelin cuffs at both ends
    const capGeo = track(new THREE.SphereGeometry(0.245, 10, 8));
    const capA = new THREE.Mesh(capGeo, myelinMat);
    capA.position.copy(segPts[0]);
    const capB = new THREE.Mesh(capGeo, myelinMat);
    capB.position.copy(segPts[segPts.length - 1]);
    heroNeuronGroup.add(capA, capB);

    // Record exact Node of Ranvier coordinate right between consecutive myelin sheaths
    myelinNodePositions.push(heroAxonCurve.getPoint(Math.min(0.96, uEnd + 0.013)));
  }

  // Axon Terminal Arborization + Presynaptic Boutons at far end
  const termBase = heroAxonCurve.getPoint(1.0);
  const termOffsets = [
    new THREE.Vector3(1.4, 0.85, 0.55),
    new THREE.Vector3(1.75, -0.15, -0.45),
    new THREE.Vector3(1.35, -0.95, 0.35),
    new THREE.Vector3(1.15, 0.35, -0.85),
  ];
  for (const off of termOffsets) {
    const end = termBase.clone().add(off);
    const mid = termBase.clone().addScaledVector(off, 0.5).add(new THREE.Vector3(0, 0.12, 0));
    const c = new THREE.CatmullRomCurve3([termBase, mid, end]);
    heroNeuronGroup.add(new THREE.Mesh(track(new THREE.TubeGeometry(c, 10, 0.065, 7, false)), dendriteMat));
    const bouton = new THREE.Mesh(track(new THREE.SphereGeometry(0.22, 12, 10)), somaMat);
    bouton.position.copy(end);
    heroNeuronGroup.add(bouton);
  }

  // Saltatory Action Potential Depolarization Ring gliding along the hero axon
  const actionPotentialMat = track(
    new THREE.MeshBasicMaterial({
      color: 0xffd268,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  const actionPotentialRing = new THREE.Mesh(track(new THREE.TorusGeometry(0.32, 0.085, 10, 22)), actionPotentialMat);
  heroNeuronGroup.add(actionPotentialRing);

  // 4. Supporting Glial Cells (Astrocytes + Oligodendrocytes) & Cerebral Micro-Capillary
  const capillaryCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-12.5, -3.6, -3.2),
    new THREE.Vector3(-5.0, -3.1, -2.5),
    new THREE.Vector3(2.8, -2.7, -3.4),
    new THREE.Vector3(11.0, -3.3, -2.6),
  ]);
  const capillaryMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xa63c44,
      roughness: 0.35,
      transparent: true,
      opacity: 0.44,
      clearcoat: 0.5,
      depthWrite: false,
    }),
  );
  const capillaryTube = new THREE.Mesh(track(new THREE.TubeGeometry(capillaryCurve, 44, 0.48, 14, false)), capillaryMat);
  neuronStage.add(capillaryTube);

  // Red blood cells drifting calmly through the cerebral capillary
  const rbcGeo = track(new THREE.CylinderGeometry(0.24, 0.24, 0.09, 14));
  const rbcMat = track(new THREE.MeshStandardMaterial({ color: 0xb8222a, roughness: 0.42, metalness: 0.04 }));
  const capillaryCellsInst = new THREE.InstancedMesh(rbcGeo, rbcMat, 14);
  capillaryCellsInst.frustumCulled = false;
  neuronStage.add(capillaryCellsInst);

  // Star-shaped Astrocytes with perivascular endfeet + Oligodendrocyte wrapping hero myelin
  const gliaCoords: Array<{ pos: THREE.Vector3; target: THREE.Vector3; isAstro: boolean }> = [
    { pos: new THREE.Vector3(-2.6, -1.75, -1.8), target: capillaryCurve.getPoint(0.36), isAstro: true },
    { pos: new THREE.Vector3(3.2, -1.55, -2.1), target: capillaryCurve.getPoint(0.64), isAstro: true },
    { pos: new THREE.Vector3(0.4, 2.25, -1.4), target: heroAxonCurve.getPoint(0.34), isAstro: false }, // Oligodendrocyte!
    { pos: new THREE.Vector3(4.2, 2.05, -1.6), target: heroAxonCurve.getPoint(0.62), isAstro: false }, // Oligodendrocyte!
  ];
  for (const g of gliaCoords) {
    const gBody = new THREE.Mesh(track(new THREE.SphereGeometry(0.42, 16, 12)), gliaMat);
    gBody.position.copy(g.pos);
    neuronStage.add(gBody);
    // Primary support process reaching target capillary or myelin sheath
    const mid = g.pos.clone().lerp(g.target, 0.5).add(new THREE.Vector3(0.28, 0.14, 0.18));
    const mainProcess = new THREE.CatmullRomCurve3([g.pos, mid, g.target]);
    neuronStage.add(new THREE.Mesh(track(new THREE.TubeGeometry(mainProcess, 14, 0.058, 7, false)), gliaMat));
    // Organically curving, forked glial processes (NO straight sticks!)
    for (let a = 0; a < 6; a++) {
      const dir = new THREE.Vector3(rand() - 0.5, rand() - 0.5, rand() - 0.5).normalize();
      const len = 1.3 + rand() * 0.85;
      const p1 = g.pos.clone().addScaledVector(dir, len * 0.45).add(new THREE.Vector3((rand() - 0.5) * 0.5, (rand() - 0.5) * 0.5, (rand() - 0.5) * 0.5));
      const tip = g.pos.clone().addScaledVector(dir, len).add(new THREE.Vector3((rand() - 0.5) * 0.7, (rand() - 0.5) * 0.7, (rand() - 0.5) * 0.7));
      const armCurve = new THREE.CatmullRomCurve3([g.pos, p1, tip]);
      neuronStage.add(new THREE.Mesh(track(new THREE.TubeGeometry(armCurve, 12, 0.036, 6, false)), gliaMat));
      // Fine organic terminal fork
      const forkTip = tip.clone().add(new THREE.Vector3((rand() - 0.5) * 0.85, (rand() - 0.5) * 0.85, (rand() - 0.5) * 0.85));
      const forkCurve = new THREE.CatmullRomCurve3([p1, tip.clone().lerp(forkTip, 0.45), forkTip]);
      neuronStage.add(new THREE.Mesh(track(new THREE.TubeGeometry(forkCurve, 8, 0.022, 5, false)), gliaMat));
    }
  }

  // 5. 18 Interconnected Background Cortical Neurons with Organic Curving Branching Dendrites
  const neuronPulses: NeuronPulse[] = [
    { curve: heroAxonCurve, phase: 0.0, speed: 0.36, isHero: true },
    { curve: heroAxonCurve, phase: 0.52, speed: 0.36, isHero: true },
  ];

  const bgPositions: THREE.Vector3[] = [];
  for (let n = 0; n < 18; n++) {
    const angle = (n / 18) * Math.PI * 2 + (rand() - 0.5) * 0.28;
    const rad = 7.4 + (n % 3) * 3.2 + rand() * 2.4;
    const x = Math.cos(angle) * rad * 1.28;
    const y = (rand() - 0.5) * 8.2;
    // Keep camera corridor (z > 0.6) cleanly clear so hero pyramidal neuron is never occluded!
    let z = -3.8 + Math.sin(angle) * rad * 0.65 - (n % 2) * 3.4;
    if (z > 0.4) z = -2.4 - rand() * 4.5;
    const p = new THREE.Vector3(x, y, z);
    bgPositions.push(p);

    const soma = new THREE.Mesh(track(new THREE.SphereGeometry(0.42 + rand() * 0.24, 14, 12)), bgNeuronMat);
    soma.scale.set(0.92, 1.18, 0.92);
    soma.position.copy(p);
    neuronStage.add(soma);

    // 4 sinuous, organically forked dendritic arbors on each background neuron
    for (let d = 0; d < 4; d++) {
      const dir = new THREE.Vector3(rand() - 0.5, rand() - 0.5, rand() - 0.5).normalize();
      const len = 2.4 + rand() * 1.3;
      const p1 = p.clone().addScaledVector(dir, len * 0.42).add(new THREE.Vector3((rand() - 0.5) * 0.75, (rand() - 0.5) * 0.75, (rand() - 0.5) * 0.65));
      const p2 = p.clone().addScaledVector(dir, len * 0.78).add(new THREE.Vector3((rand() - 0.5) * 1.1, (rand() - 0.5) * 1.0, (rand() - 0.5) * 0.9));
      const end = p.clone().addScaledVector(dir, len).add(new THREE.Vector3((rand() - 0.5) * 1.2, (rand() - 0.5) * 1.2, (rand() - 0.5) * 1.0));
      const c = new THREE.CatmullRomCurve3([p, p1, p2, end]);
      neuronStage.add(new THREE.Mesh(track(new THREE.TubeGeometry(c, 12, 0.04, 6, false)), bgNeuronMat));

      // Secondary curved twig fork
      const twigEnd = p2.clone().add(new THREE.Vector3((rand() - 0.5) * 1.5, (rand() - 0.5) * 1.5, (rand() - 0.5) * 1.2));
      const twigMid = p1.clone().lerp(twigEnd, 0.55).add(new THREE.Vector3((rand() - 0.5) * 0.45, (rand() - 0.5) * 0.45, 0));
      const tc = new THREE.CatmullRomCurve3([p1, twigMid, twigEnd]);
      neuronStage.add(new THREE.Mesh(track(new THREE.TubeGeometry(tc, 8, 0.024, 5, false)), bgNeuronMat));
    }
  }

  // Realistic sparse anatomical connections between neighboring neurons (NOT all-to-all!)
  for (let i = 0; i < bgPositions.length; i++) {
    const a = bgPositions[i];
    const b = bgPositions[(i + 3) % bgPositions.length];
    const mid = a.clone().lerp(b, 0.5).add(new THREE.Vector3((rand() - 0.5) * 2.4, (rand() - 0.5) * 2.2, (rand() - 0.5) * 2.2));
    const curve = new THREE.CatmullRomCurve3([a, mid, b]);
    neuronStage.add(new THREE.Mesh(track(new THREE.TubeGeometry(curve, 18, 0.036, 6, false)), bgNeuronMat));
    neuronPulses.push({ curve, phase: rand(), speed: 0.22 + rand() * 0.22, isHero: false });
  }

  // Instanced bioelectrical pulses riding cleanly along neural axons
  const pulseMat = track(
    new THREE.MeshBasicMaterial({
      color: 0xffdf88,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  const neuronPulseInst = new THREE.InstancedMesh(
    track(new THREE.SphereGeometry(0.16, 10, 8)),
    pulseMat,
    neuronPulses.length,
  );
  neuronPulseInst.frustumCulled = false;
  neuronStage.add(neuronPulseInst);

  // Subtle organic extracellular fluid bokeh particles
  const dustCount = 160;
  const dustPos = new Float32Array(dustCount * 3);
  for (let i = 0; i < dustCount; i++) {
    dustPos[i * 3] = (rand() - 0.5) * 26;
    dustPos[i * 3 + 1] = (rand() - 0.5) * 16;
    dustPos[i * 3 + 2] = (rand() - 0.5) * 18;
  }
  const dustGeo = track(new THREE.BufferGeometry());
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  const neuronDustPoints = new THREE.Points(
    dustGeo,
    track(
      new THREE.PointsMaterial({
        size: 0.26,
        map: dustTex,
        transparent: true,
        opacity: 0.34,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        color: 0x9fd0e6,
      }),
    ),
  );
  neuronStage.add(neuronDustPoints);

  return {
    neuronStage,
    heroNeuronGroup,
    heroSomaGlowMat,
    heroAxonCurve,
    myelinNodePositions,
    actionPotentialRing,
    actionPotentialMat,
    dendriticSpinesInst,
    dendriticSpineBaseMatrices,
    dendriticSpinePositions,
    neuronPulses,
    neuronPulseInst,
    capillaryCellsInst,
    capillaryCurve,
    neuronDustPoints,
  };
}

// =============================================================================
// STAGE 3 — HIGH-MAGNIFICATION MOLECULAR SYNAPTIC CLEFT (Seq 03 & Seq 04)
// Realistic narrow synaptic cleft (~20–40nm scale proportion), exocytosis & receptors
// =============================================================================
function buildMolecularSynapseStage(
  track: TrackResource,
  dustTex: THREE.CanvasTexture,
): {
  synapseStage: THREE.Group;
  presynapticGroup: THREE.Group;
  postsynapticGroup: THREE.Group;
  postsynapticGlowMat: THREE.MeshStandardMaterial;
  synapticVesicles: SynapticVesicleAnim[];
  synapticReceptors: SynapticReceptorAnim[];
  neurotransmitterInst: THREE.InstancedMesh;
  neurotransmitterSeeds: HumanBrainWorldBundle['neurotransmitterSeeds'];
  synapseDustPoints: THREE.Points;
} {
  const synapseStage = new THREE.Group();
  const rand = makeRng(449911);

  const preMembraneMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0x457596,
      emissive: 0x102738,
      emissiveIntensity: 0.32,
      roughness: 0.36,
      metalness: 0.04,
      clearcoat: 0.55,
      transparent: true,
      opacity: 0.84,
      side: THREE.DoubleSide,
    }),
  );

  const postMembraneMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0x5c809e,
      emissive: 0x162b40,
      emissiveIntensity: 0.35,
      roughness: 0.34,
      clearcoat: 0.55,
    }),
  );

  const postsynapticGlowMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x8be2f0,
      emissive: 0x4bbcd6,
      emissiveIntensity: 0.4,
      roughness: 0.3,
      transparent: true,
      opacity: 0.65,
    }),
  );

  // 1. Presynaptic Axon Bouton (upper-left curving cleanly into the narrow synaptic cleft)
  const presynapticGroup = new THREE.Group();
  presynapticGroup.position.set(-1.35, 1.45, 0);
  presynapticGroup.rotation.z = -0.58;
  synapseStage.add(presynapticGroup);

  const preProfile = [
    new THREE.Vector2(0.01, -1.12), // Active zone membrane face (flat-convex!)
    new THREE.Vector2(1.15, -1.06),
    new THREE.Vector2(1.68, -0.58),
    new THREE.Vector2(1.55, 0.35),
    new THREE.Vector2(0.95, 1.35),
    new THREE.Vector2(0.68, 2.85),
  ];
  const preGeo = track(new THREE.LatheGeometry(preProfile, 36, 0, Math.PI * 1.55));
  const preBouton = new THREE.Mesh(preGeo, preMembraneMat);
  preBouton.rotation.y = Math.PI * 0.72; // Cutaway faces camera so vesicles & mitochondria inside are clearly visible!
  presynapticGroup.add(preBouton);

  // Intracellular Mitochondrion inside presynaptic terminal (energy for vesicle cycling)
  const mitoMat = track(new THREE.MeshPhysicalMaterial({ color: 0xc26e58, roughness: 0.44, clearcoat: 0.35 }));
  const mito = new THREE.Mesh(track(new THREE.CapsuleGeometry(0.28, 0.72, 8, 14)), mitoMat);
  mito.position.set(-0.35, 0.55, -0.25);
  mito.rotation.set(0.3, 0.2, 0.6);
  presynapticGroup.add(mito);

  // 16 Lipid Synaptic Vesicles inside bouton (6 actively cycle/fuse at the active zone!)
  const vesicleMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xf0be6c,
      emissive: 0x8c5618,
      emissiveIntensity: 0.42,
      roughness: 0.28,
      clearcoat: 0.65,
    }),
  );
  const vesicleGeo = track(new THREE.SphereGeometry(0.19, 16, 12));
  const synapticVesicles: SynapticVesicleAnim[] = [];
  for (let v = 0; v < 16; v++) {
    const isFusing = v < 6;
    const vx = isFusing ? -0.72 + v * 0.29 : (rand() - 0.5) * 1.5;
    const vy = isFusing ? -0.58 - (v % 2) * 0.16 : -0.22 + rand() * 1.05;
    const vz = isFusing ? (v % 2 === 0 ? 0.22 : -0.22) : (rand() - 0.5) * 0.9;
    const mesh = new THREE.Mesh(vesicleGeo, vesicleMat);
    mesh.position.set(vx, vy, vz);
    presynapticGroup.add(mesh);
    synapticVesicles.push({
      mesh,
      startPos: new THREE.Vector3(vx, vy, vz),
      dockPos: new THREE.Vector3(vx * 0.85, -1.06, vz * 0.75),
      phase: v / 6,
      isFusing,
    });
  }

  // 2. Postsynaptic Dendritic Spine Head (lower-right across the narrow realistic cleft!)
  const postsynapticGroup = new THREE.Group();
  postsynapticGroup.position.set(1.25, -1.35, 0);
  postsynapticGroup.rotation.z = -0.58;
  synapseStage.add(postsynapticGroup);

  const postProfile = [
    new THREE.Vector2(0.01, 0.96), // Postsynaptic density face directly across narrow cleft
    new THREE.Vector2(1.22, 0.90),
    new THREE.Vector2(1.78, 0.36),
    new THREE.Vector2(1.48, -0.55),
    new THREE.Vector2(0.86, -1.55),
    new THREE.Vector2(0.68, -2.85),
  ];
  const postGeo = track(new THREE.LatheGeometry(postProfile, 36));
  const postSpine = new THREE.Mesh(postGeo, postMembraneMat);
  postsynapticGroup.add(postSpine);

  // Postsynaptic Density (PSD) inner depolarization luminous plate
  const psdDisk = new THREE.Mesh(track(new THREE.CylinderGeometry(1.18, 1.12, 0.12, 28)), postsynapticGlowMat);
  psdDisk.position.y = 0.84;
  postsynapticGroup.add(psdDisk);

  // 9 Sculpted Transmembrane Ligand-Gated Receptor Channels embedded in the postsynaptic face
  const receptorBaseMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0x5ab8b2,
      emissive: 0x164a4c,
      emissiveIntensity: 0.36,
      roughness: 0.3,
      clearcoat: 0.55,
    }),
  );
  const synapticReceptors: SynapticReceptorAnim[] = [];
  const recCoords: Array<[number, number]> = [
    [-0.78, 0.25],
    [-0.45, -0.35],
    [-0.12, 0.45],
    [0.0, 0.0],
    [0.24, -0.45],
    [0.52, 0.32],
    [0.78, -0.15],
    [-0.55, 0.62],
    [0.48, -0.62],
  ];
  recCoords.forEach(([rx, rz], idx) => {
    const rg = new THREE.Group();
    const ry = 0.94 - (rx * rx + rz * rz) * 0.06;
    rg.position.set(rx, ry, rz);

    const glowMat = track(receptorBaseMat.clone());
    const lobeGeo = track(new THREE.CapsuleGeometry(0.065, 0.18, 6, 8));
    const leftLobe = new THREE.Mesh(lobeGeo, glowMat);
    leftLobe.position.set(-0.055, 0.06, 0);
    leftLobe.rotation.z = 0.16;

    const rightLobe = new THREE.Mesh(lobeGeo, glowMat);
    rightLobe.position.set(0.055, 0.06, 0);
    rightLobe.rotation.z = -0.16;

    const backLobe = new THREE.Mesh(lobeGeo, glowMat);
    backLobe.position.set(0, 0.06, -0.055);
    backLobe.rotation.x = -0.16;

    rg.add(leftLobe, rightLobe, backLobe);
    postsynapticGroup.add(rg);

    // Compute world-space receptor target for neurotransmitter diffusion
    postsynapticGroup.updateMatrixWorld(true);
    const worldPos = rg.getWorldPosition(new THREE.Vector3());
    synapticReceptors.push({
      group: rg,
      leftLobe,
      rightLobe,
      glowMat,
      pos: worldPos,
      phase: idx / recCoords.length,
    });
  });

  // 3. Diffusing Neurotransmitter Molecules across the narrow cleft (90 instanced fine particles)
  const ntCount = 90;
  const ntMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xffd578,
      emissive: 0xe69828,
      emissiveIntensity: 0.72,
      roughness: 0.25,
      clearcoat: 0.5,
    }),
  );
  const neurotransmitterInst = new THREE.InstancedMesh(track(new THREE.SphereGeometry(0.048, 8, 6)), ntMat, ntCount);
  neurotransmitterInst.frustumCulled = false;
  synapseStage.add(neurotransmitterInst);

  presynapticGroup.updateMatrixWorld(true);
  const neurotransmitterSeeds: HumanBrainWorldBundle['neurotransmitterSeeds'] = [];
  for (let i = 0; i < ntCount; i++) {
    const srcVesicle = synapticVesicles[i % 6];
    const origin = srcVesicle.dockPos.clone().applyMatrix4(presynapticGroup.matrixWorld);
    const targetRec = synapticReceptors[i % synapticReceptors.length];
    neurotransmitterSeeds.push({
      origin,
      target: targetRec.pos.clone(),
      phase: rand(),
      speed: 0.34 + rand() * 0.26,
      driftX: (rand() - 0.5) * 0.28,
      driftZ: (rand() - 0.5) * 0.28,
    });
  }

  // Subtle extracellular molecular fluid shimmer
  const sDustCount = 90;
  const sDustPos = new Float32Array(sDustCount * 3);
  for (let i = 0; i < sDustCount; i++) {
    sDustPos[i * 3] = (rand() - 0.5) * 9.5;
    sDustPos[i * 3 + 1] = (rand() - 0.5) * 6.5;
    sDustPos[i * 3 + 2] = (rand() - 0.5) * 6.5;
  }
  const sDustGeo = track(new THREE.BufferGeometry());
  sDustGeo.setAttribute('position', new THREE.BufferAttribute(sDustPos, 3));
  const synapseDustPoints = new THREE.Points(
    sDustGeo,
    track(
      new THREE.PointsMaterial({
        size: 0.16,
        map: dustTex,
        transparent: true,
        opacity: 0.3,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        color: 0xaad8e6,
      }),
    ),
  );
  synapseStage.add(synapseDustPoints);

  return {
    synapseStage,
    presynapticGroup,
    postsynapticGroup,
    postsynapticGlowMat,
    synapticVesicles,
    synapticReceptors,
    neurotransmitterInst,
    neurotransmitterSeeds,
    synapseDustPoints,
  };
}

// =============================================================================
// STAGE 4 — SENSORY TRANSDUCTION & ACTIVE PERCEPTION (Sequence 06)
// =============================================================================
function buildSensoryPerceptionStage(
  track: TrackResource,
  irisTex: THREE.CanvasTexture,
): {
  sensoryStage: THREE.Group;
  sensoryPathwayGroup: THREE.Group;
  eyeAssemblyGroup: THREE.Group;
  lightRaysInst: THREE.InstancedMesh;
  opticSignalInst: THREE.InstancedMesh;
  opticNerveCurve: THREE.CatmullRomCurve3;
  soundRingsGroup: THREE.Group;
  illusionGroup: THREE.Group;
  illusionTriangleMat: THREE.MeshBasicMaterial;
} {
  const sensoryStage = new THREE.Group();
  const sensoryPathwayGroup = new THREE.Group();
  sensoryStage.add(sensoryPathwayGroup);

  const eyeAssemblyGroup = new THREE.Group();
  eyeAssemblyGroup.position.set(-2.4, 0.25, 0);
  sensoryPathwayGroup.add(eyeAssemblyGroup);

  // 1. True Camera-Facing Cutaway Anatomical Human Eye (Sclera, Choroid/Retina, Cornea, Iris, Crystalline Lens & Optic Nerve)
  // phiStart = 0.82*PI, phiLength = 1.36*PI cleanly slices open the front +Z camera-facing hemisphere!
  const scleraCutMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0x8f9ca8,
      roughness: 0.56,
      clearcoat: 0.18,
      side: THREE.DoubleSide,
    }),
  );
  const eyeShell = new THREE.Mesh(
    track(new THREE.SphereGeometry(1.18, 36, 28, Math.PI * 0.82, Math.PI * 1.36)),
    scleraCutMat,
  );
  eyeAssemblyGroup.add(eyeShell);

  // Inner retinal lining (deep terracotta-amber photoreceptor bed clearly visible inside the cutaway!)
  const retinaMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xb84e3c,
      emissive: 0x3b120c,
      emissiveIntensity: 0.34,
      roughness: 0.58,
      side: THREE.BackSide,
    }),
  );
  const retina = new THREE.Mesh(
    track(new THREE.SphereGeometry(1.10, 30, 22, Math.PI * 0.84, Math.PI * 1.32)),
    retinaMat,
  );
  eyeAssemblyGroup.add(retina);

  // Subtle dark-navy vitreous interior shading rim + anterior translucent cornea & crystalline lens
  const corneaMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0x88d4ec,
      emissive: 0x164254,
      emissiveIntensity: 0.26,
      roughness: 0.12,
      clearcoat: 0.9,
      transparent: true,
      opacity: 0.44,
      depthWrite: false,
    }),
  );
  const cornea = new THREE.Mesh(track(new THREE.SphereGeometry(0.68, 22, 16)), corneaMat);
  cornea.position.set(-0.92, 0, 0);
  cornea.scale.set(0.62, 0.98, 0.98);
  eyeAssemblyGroup.add(cornea);

  const irisDisk = new THREE.Mesh(
    track(new THREE.CircleGeometry(0.56, 28)),
    track(new THREE.MeshStandardMaterial({ map: irisTex, roughness: 0.38, side: THREE.DoubleSide })),
  );
  irisDisk.position.set(-1.02, 0, 0);
  irisDisk.rotation.y = -Math.PI / 2;
  eyeAssemblyGroup.add(irisDisk);

  const lensMesh = new THREE.Mesh(track(new THREE.SphereGeometry(0.44, 20, 16)), corneaMat);
  lensMesh.position.set(-0.62, 0, 0);
  lensMesh.scale.set(0.40, 0.98, 0.98);
  eyeAssemblyGroup.add(lensMesh);

  // Optic nerve carrying transduced electrical signals posteriorly toward thalamus & visual cortex
  const opticNerveCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-1.26, 0.25, 0),
    new THREE.Vector3(0.45, 0.18, -0.18),
    new THREE.Vector3(2.45, 0.35, -0.32),
    new THREE.Vector3(4.65, 0.55, -0.12),
  ]);
  const opticNerveMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xa68964,
      emissive: 0x261b0e,
      emissiveIntensity: 0.16,
      roughness: 0.52,
      clearcoat: 0.16,
    }),
  );
  const opticNerve = new THREE.Mesh(track(new THREE.TubeGeometry(opticNerveCurve, 34, 0.24, 14, false)), opticNerveMat);
  sensoryPathwayGroup.add(opticNerve);

  // Animated photon light rays refracting through cornea/lens onto the retina
  const rayMat = track(
    new THREE.MeshBasicMaterial({
      color: 0xffe08a,
      transparent: true,
      opacity: 0.88,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  const lightRaysInst = new THREE.InstancedMesh(track(new THREE.SphereGeometry(0.068, 8, 6)), rayMat, 24);
  lightRaysInst.frustumCulled = false;
  sensoryPathwayGroup.add(lightRaysInst);

  // Transduced neural spikes racing down the optic nerve
  const spikeMat = track(
    new THREE.MeshBasicMaterial({
      color: 0x7ce4f2,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  const opticSignalInst = new THREE.InstancedMesh(track(new THREE.SphereGeometry(0.11, 10, 8)), spikeMat, 14);
  opticSignalInst.frustumCulled = false;
  sensoryPathwayGroup.add(opticSignalInst);

  // 2. Concentric Acoustic Sound-Wave Rings + Spiral Cochlea (Auditory Sensory Pathway)
  const soundRingsGroup = new THREE.Group();
  soundRingsGroup.position.set(-2.6, -2.05, 0.4);
  sensoryPathwayGroup.add(soundRingsGroup);
  const waveRingMat = track(
    new THREE.MeshBasicMaterial({
      color: 0x7ecce6,
      transparent: true,
      opacity: 0.52,
      side: THREE.DoubleSide,
    }),
  );
  for (let r = 0; r < 5; r++) {
    const ring = new THREE.Mesh(track(new THREE.TorusGeometry(0.32 + r * 0.22, 0.018, 8, 28, Math.PI * 0.85)), waveRingMat);
    ring.rotation.z = -Math.PI * 0.42;
    ring.position.x = -r * 0.24;
    soundRingsGroup.add(ring);
  }
  // Sculpted spiral cochlea (warm muted pearlescent-ochre, zero blowout)
  const cochleaMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0x9c826c,
      emissive: 0x221810,
      emissiveIntensity: 0.14,
      roughness: 0.50,
      clearcoat: 0.20,
    }),
  );
  const cochleaPts: THREE.Vector3[] = [];
  for (let i = 0; i <= 36; i++) {
    const u = i / 36;
    const a = u * Math.PI * 4.4;
    const rad = 0.46 * (1 - u * 0.72);
    cochleaPts.push(new THREE.Vector3(0.55 + Math.cos(a) * rad, Math.sin(a) * rad, u * 0.22));
  }
  const cochlea = new THREE.Mesh(
    track(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(cochleaPts), 36, 0.072, 8, false)),
    cochleaMat,
  );
  soundRingsGroup.add(cochlea);

  // 3. Active Perception Demonstration — Kanizsa Illusory Contours (clean standalone editorial plate!)
  const illusionGroup = new THREE.Group();
  illusionGroup.position.set(3.2, 0.15, 0.2);
  sensoryStage.add(illusionGroup);

  // Subtle dark-slate circular editorial card framing the Kanizsa figure cleanly
  const plateMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x102134,
      roughness: 0.85,
      metalness: 0.04,
    }),
  );
  const plate = new THREE.Mesh(track(new THREE.CircleGeometry(1.62, 48)), plateMat);
  plate.position.z = -0.08;
  illusionGroup.add(plate);

  const plateRim = new THREE.Mesh(
    track(new THREE.RingGeometry(1.60, 1.64, 48)),
    track(new THREE.MeshBasicMaterial({ color: 0x426d8e, transparent: true, opacity: 0.55 })),
  );
  plateRim.position.z = -0.06;
  illusionGroup.add(plateRim);

  // Crisp slate-silver Pac-Man inducers with exact 60-degree wedge cutouts pointing at the triangle's center!
  const inducerMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x7ba4c4,
      emissive: 0x162b40,
      emissiveIntensity: 0.28,
      roughness: 0.44,
      side: THREE.DoubleSide,
    }),
  );
  const triRadius = 0.94;
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * Math.PI * 2 + Math.PI / 2;
    const px = Math.cos(a) * triRadius;
    const py = Math.sin(a) * triRadius;
    const toCenter = a + Math.PI;
    const pacmanShape = new THREE.Shape();
    pacmanShape.moveTo(0, 0);
    pacmanShape.absarc(0, 0, 0.34, toCenter + Math.PI / 6, toCenter - Math.PI / 6 + Math.PI * 2, false);
    pacmanShape.closePath();
    const inducer = new THREE.Mesh(track(new THREE.ShapeGeometry(pacmanShape, 32)), inducerMat);
    inducer.position.set(px, py, 0);
    illusionGroup.add(inducer);
  }

  // Subtle translucent illusory triangle contour illuminating as top-down cortical interpretation resolves it
  const triShape = new THREE.Shape();
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * Math.PI * 2 + Math.PI / 2;
    const px = Math.cos(a) * triRadius;
    const py = Math.sin(a) * triRadius;
    if (k === 0) triShape.moveTo(px, py);
    else triShape.lineTo(px, py);
  }
  triShape.closePath();
  const illusionTriangleMat = track(
    new THREE.MeshBasicMaterial({
      color: 0xd8f2fa,
      transparent: true,
      opacity: 0.0,
      side: THREE.DoubleSide,
    }),
  );
  const illusionTriangle = new THREE.Mesh(track(new THREE.ShapeGeometry(triShape)), illusionTriangleMat);
  illusionTriangle.position.z = 0.05;
  illusionGroup.add(illusionTriangle);

  return {
    sensoryStage,
    sensoryPathwayGroup,
    eyeAssemblyGroup,
    lightRaysInst,
    opticSignalInst,
    opticNerveCurve,
    soundRingsGroup,
    illusionGroup,
    illusionTriangleMat,
  };
}

// =============================================================================
// MASTER BUILDER: THE HUMAN BRAIN — COMPLETE MULTI-SCALE 3D BIOLOGICAL WORLD
// =============================================================================
export function buildHumanBrainWorld(track: TrackResource): HumanBrainWorldBundle {
  const root = new THREE.Group();
  const portraitBrainStage = new THREE.Group();
  root.add(portraitBrainStage);

  const rand = makeRng(2026086);

  // Shared high-craft biological textures
  const corticalTex = createCorticalTextures(track);
  const cerebellumTex = createCerebellumTextures(track);
  const skinTex = createHumanSkinTextures(track);
  const irisTex = createIrisTexture(track);
  const dustTex = createBioParticleTexture(track);
  const studioCycloTex = createStudioCycloramaTexture(track);

  // BBC Science Editorial Dark-Slate Studio Cyclorama Dome (eliminates flat black void!)
  const studioBackdropMat = track(
    new THREE.MeshBasicMaterial({
      map: studioCycloTex,
      color: 0xffffff,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
    }),
  );
  const studioDome = new THREE.Mesh(track(new THREE.SphereGeometry(56, 32, 24)), studioBackdropMat);
  root.add(studioDome);

  // ---------------------------------------------------------------------------
  // 1. HUMAN PORTRAIT BUST + TRANSLUCENT CRANIUM (Seq 01, 04, 05, 07, 08)
  // ---------------------------------------------------------------------------
  const skinMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xb88168,
      map: skinTex.map,
      bumpMap: skinTex.bumpMap,
      bumpScale: 0.014,
      roughness: 0.68,
      metalness: 0.01,
      sheen: 0.22,
      sheenRoughness: 0.72,
      sheenColor: new THREE.Color(0xd99b7c),
      transparent: true,
      opacity: 1.0,
    }),
  );
  const hairMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x1d1816,
      roughness: 0.9,
      metalness: 0.02,
      transparent: true,
      opacity: 1.0,
    }),
  );
  const shirtMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x1b2430,
      roughness: 0.88,
      metalness: 0.02,
      transparent: true,
      opacity: 1.0,
    }),
  );

  const portrait = buildHumanPortraitBust(track, skinMat, hairMat, shirtMat, irisTex);
  portraitBrainStage.add(portrait.humanPortraitGroup);

  const { craniumGroup, craniumMat } = buildAnatomicalCranium(track);
  craniumGroup.position.set(0, 0.22, -0.02);
  portraitBrainStage.add(craniumGroup);

  // Subtle distant night-sky starfield for Seq 07/08 ("wonder about the universe beyond")
  const starBackdropGroup = new THREE.Group();
  const starCount = 240;
  const starPos = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    const theta = rand() * Math.PI * 2;
    const phi = Math.acos(2 * rand() - 1);
    const r = 24 + rand() * 14;
    starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    starPos[i * 3 + 1] = r * Math.cos(phi);
    starPos[i * 3 + 2] = -Math.abs(r * Math.sin(phi) * Math.sin(theta)) - 6;
  }
  const starGeo = track(new THREE.BufferGeometry());
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  const starPoints = new THREE.Points(
    starGeo,
    track(
      new THREE.PointsMaterial({
        size: 0.24,
        map: dustTex,
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        color: 0xe6effa,
      }),
    ),
  );
  starBackdropGroup.add(starPoints);
  starBackdropGroup.visible = false;
  portraitBrainStage.add(starBackdropGroup);

  // ---------------------------------------------------------------------------
  // 2. COMPLETE ANATOMICALLY ACCURATE 3D HUMAN BRAIN (Seated inside Cranium!)
  // ---------------------------------------------------------------------------
  const brainRootGroup = new THREE.Group();
  brainRootGroup.position.set(0, 0.34, -0.04);
  brainRootGroup.scale.setScalar(0.84);
  portraitBrainStage.add(brainRootGroup);

  const leftHemiMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xeadcd8,
      vertexColors: true,
      map: corticalTex.map,
      bumpMap: corticalTex.bumpMap,
      bumpScale: 0.068,
      roughness: 0.48,
      metalness: 0.02,
      clearcoat: 0.26,
      clearcoatRoughness: 0.38,
      transparent: true,
      opacity: 1.0,
    }),
  );

  const rightHemiMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xeadcd8,
      vertexColors: true,
      map: corticalTex.map,
      bumpMap: corticalTex.bumpMap,
      bumpScale: 0.068,
      roughness: 0.48,
      metalness: 0.02,
      clearcoat: 0.26,
      clearcoatRoughness: 0.38,
      transparent: true,
      opacity: 1.0,
    }),
  );

  const leftHemiGeo = createCerebralHemisphereGeometry(track, -1);
  const rightHemiGeo = createCerebralHemisphereGeometry(track, 1);

  const leftHemiMesh = new THREE.Mesh(leftHemiGeo, leftHemiMat);
  leftHemiMesh.castShadow = true;
  leftHemiMesh.receiveShadow = true;
  brainRootGroup.add(leftHemiMesh);

  const rightHemiMesh = new THREE.Mesh(rightHemiGeo, rightHemiMat);
  rightHemiMesh.castShadow = true;
  rightHemiMesh.receiveShadow = true;
  brainRootGroup.add(rightHemiMesh);

  // Superior Sagittal Sinus tucked cleanly inside the longitudinal interhemispheric fissure (zero floating tubes!)
  // Delicate lateral pial vessels are baked seamlessly into the 1024x1024 cortical texture.
  const vasculatureGroup = new THREE.Group();
  brainRootGroup.add(vasculatureGroup);
  const veinMat = track(new THREE.MeshPhysicalMaterial({ color: 0x3b486e, roughness: 0.42, clearcoat: 0.32 }));

  const sinusCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.28, 1.24),
    new THREE.Vector3(0, 0.84, 0.68),
    new THREE.Vector3(0, 0.90, -0.14),
    new THREE.Vector3(0, 0.56, -1.04),
    new THREE.Vector3(0, 0.04, -1.32),
  ]);
  vasculatureGroup.add(new THREE.Mesh(track(new THREE.TubeGeometry(sinusCurve, 32, 0.019, 7, false)), veinMat));

  // Cerebellum — Paired bilateral hemispheres with sculpted 3D horizontal folia tucked snugly beneath occipital lobes!
  const cerebellumGroup = new THREE.Group();
  cerebellumGroup.position.set(0, -0.66, -0.72);
  brainRootGroup.add(cerebellumGroup);

  const cerebellumMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xa66f66,
      map: cerebellumTex.map,
      bumpMap: cerebellumTex.bumpMap,
      bumpScale: 0.085,
      roughness: 0.56,
      clearcoat: 0.16,
    }),
  );
  const cerebLobeGeo = track(new THREE.SphereGeometry(0.46, 36, 28));
  const cPos = cerebLobeGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < cPos.count; i++) {
    const cx = cPos.getX(i);
    const cy = cPos.getY(i);
    const cz = cPos.getZ(i);
    const folia = 1.0 + Math.sin(cy * 44.0) * 0.032;
    cPos.setXYZ(i, cx * 1.06 * folia, cy * 0.74, cz * 0.88 * folia);
  }
  cerebLobeGeo.computeVertexNormals();
  const cerebL = new THREE.Mesh(cerebLobeGeo, cerebellumMat);
  cerebL.position.set(-0.35, 0, 0);
  cerebL.rotation.y = 0.22;
  const cerebR = new THREE.Mesh(cerebLobeGeo, cerebellumMat);
  cerebR.position.set(0.35, 0, 0);
  cerebR.rotation.y = -0.22;
  const vermis = new THREE.Mesh(track(new THREE.SphereGeometry(0.30, 18, 14)), cerebellumMat);
  vermis.scale.set(0.65, 0.82, 0.9);
  vermis.position.set(0, 0.02, -0.02);
  cerebellumGroup.add(cerebL, cerebR, vermis);

  // Brainstem — Sculpted anatomical Midbrain -> Bulging Pons -> Tapered Medulla Oblongata (warm rose-ivory, never blown out!)
  const brainstemGroup = new THREE.Group();
  brainRootGroup.add(brainstemGroup);
  const stemMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xb48e82,
      roughness: 0.56,
      metalness: 0.02,
      clearcoat: 0.16,
    }),
  );
  const stemCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -0.18, -0.12), // Midbrain
    new THREE.Vector3(0, -0.62, -0.20), // Pons
    new THREE.Vector3(0, -1.08, -0.34), // Medulla
    new THREE.Vector3(0, -1.58, -0.44), // Upper spinal cord taper
  ]);
  const stemTube = new THREE.Mesh(track(new THREE.TubeGeometry(stemCurve, 26, 0.205, 16, false)), stemMat);
  brainstemGroup.add(stemTube);

  // Distinct anterior bulge of the Pons with subtle transverse pontine contour
  const pons = new THREE.Mesh(track(new THREE.SphereGeometry(0.31, 22, 16)), stemMat);
  pons.scale.set(1.14, 0.90, 0.94);
  pons.position.set(0, -0.60, -0.10);
  brainstemGroup.add(pons);

  // ---------------------------------------------------------------------------
  // 3. DEEP SUBCORTICAL & LIMBIC ANATOMY (Exact Medial Neuroanatomical Placement)
  // ---------------------------------------------------------------------------
  const subcorticalGroup = new THREE.Group();
  brainRootGroup.add(subcorticalGroup);

  const corpusCallosumMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xa69078,
      emissive: 0x241a12,
      emissiveIntensity: 0.12,
      roughness: 0.54,
      clearcoat: 0.14,
    }),
  );
  const ventricleMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0x7ac0d8,
      emissive: 0x1a485e,
      emissiveIntensity: 0.28,
      roughness: 0.2,
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
    }),
  );
  const thalamusMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xdca56c,
      emissive: 0x4a2e10,
      emissiveIntensity: 0.24,
      roughness: 0.38,
      clearcoat: 0.32,
    }),
  );
  const hypothalamusMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xd88868,
      emissive: 0x4c2416,
      emissiveIntensity: 0.25,
      roughness: 0.4,
    }),
  );
  const hippocampusMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0x62b89e,
      emissive: 0x164a3e,
      emissiveIntensity: 0.32,
      roughness: 0.34,
      clearcoat: 0.42,
    }),
  );
  const amygdalaMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xd96b5e,
      emissive: 0x521c16,
      emissiveIntensity: 0.34,
      roughness: 0.34,
      clearcoat: 0.4,
    }),
  );

  // Corpus Callosum (C-shaped white-matter arch bridging hemispheres)
  const ccCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.08, 0.62), // Genu (anterior)
    new THREE.Vector3(0, 0.34, 0.34),
    new THREE.Vector3(0, 0.38, -0.14), // Body
    new THREE.Vector3(0, 0.20, -0.58), // Splenium (posterior)
  ]);
  const ccGeo = track(new THREE.TubeGeometry(ccCurve, 28, 0.14, 12, false));
  ccGeo.scale(1.65, 0.72, 1.0);
  subcorticalGroup.add(new THREE.Mesh(ccGeo, corpusCallosumMat));

  // Paired Lateral Ventricles + Thalamus + Hippocampus & Fornix + Amygdala
  for (const side of [-1, 1] as const) {
    // Lateral ventricle C-horn
    const ventCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.16, 0.18, 0.56),
      new THREE.Vector3(side * 0.18, 0.24, -0.16),
      new THREE.Vector3(side * 0.28, -0.02, -0.52),
      new THREE.Vector3(side * 0.36, -0.24, 0.08),
    ]);
    subcorticalGroup.add(new THREE.Mesh(track(new THREE.TubeGeometry(ventCurve, 22, 0.068, 8, false)), ventricleMat));

    // Thalamus (paired ovoid deep sensory/motor relay hubs)
    const thal = new THREE.Mesh(track(new THREE.SphereGeometry(0.20, 18, 14)), thalamusMat);
    thal.scale.set(0.78, 0.85, 1.32);
    thal.position.set(side * 0.18, -0.02, -0.08);
    subcorticalGroup.add(thal);

    // Hippocampal Formation + Fornix (signature C-shaped medial temporal arch!)
    const hippoCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.44, -0.34, 0.22), // Hippocampal head
      new THREE.Vector3(side * 0.46, -0.26, -0.22), // Body
      new THREE.Vector3(side * 0.34, 0.04, -0.44), // Tail curving into crus of fornix
      new THREE.Vector3(side * 0.12, 0.20, -0.06), // Body of fornix under corpus callosum
      new THREE.Vector3(side * 0.08, -0.08, 0.24), // Column of fornix toward mammillary body
    ]);
    subcorticalGroup.add(new THREE.Mesh(track(new THREE.TubeGeometry(hippoCurve, 28, 0.072, 10, false)), hippocampusMat));

    // Amygdala (almond-shaped nucleus seated immediately anterior to hippocampal head!)
    const amyg = new THREE.Mesh(track(new THREE.SphereGeometry(0.11, 14, 12)), amygdalaMat);
    amyg.scale.set(0.88, 0.92, 1.15);
    amyg.position.set(side * 0.42, -0.34, 0.38);
    subcorticalGroup.add(amyg);
  }

  // Hypothalamus & Pituitary Stalk (anterior-inferior to thalamus)
  const hypothal = new THREE.Mesh(track(new THREE.ConeGeometry(0.14, 0.24, 12)), hypothalamusMat);
  hypothal.rotation.x = Math.PI;
  hypothal.position.set(0, -0.26, 0.18);
  subcorticalGroup.add(hypothal);

  // ---------------------------------------------------------------------------
  // 4. ANATOMICAL LEADER CALLOUTS (Cleanly split between Outer Cortex & Deep Subcortical Phases in Seq 02!)
  // ---------------------------------------------------------------------------
  const anatomyLabelsGroup = new THREE.Group();
  anatomyLabelsGroup.visible = false;
  brainRootGroup.add(anatomyLabelsGroup);

  const anatomyOuterLabelsGroup = new THREE.Group();
  const anatomyDeepLabelsGroup = new THREE.Group();
  anatomyLabelsGroup.add(anatomyOuterLabelsGroup);
  anatomyLabelsGroup.add(anatomyDeepLabelsGroup);

  type LabelSpec = {
    title: string;
    sub: string;
    anchor: [number, number, number];
    pos: [number, number, number];
    accent: string;
  };

  const outerLabelSpecs: LabelSpec[] = [
    { title: 'FRONTAL LOBE', sub: 'REASONING & VOLUNTARY ACTION', anchor: [0.46, 0.44, 1.05], pos: [0.35, 0.46, 1.98], accent: '#8ad4e8' },
    { title: 'PARIETAL LOBE', sub: 'SENSORY & SPATIAL INTEGRATION', anchor: [0.54, 0.78, -0.15], pos: [0.68, 0.98, -1.08], accent: '#9cd6b8' },
    { title: 'OCCIPITAL LOBE', sub: 'VISUAL CORTICAL PROCESSING', anchor: [0.40, 0.18, -1.24], pos: [0.58, 0.38, -1.86], accent: '#e8c27c' },
    { title: 'TEMPORAL LOBE', sub: 'AUDITORY, LANGUAGE & MEMORY', anchor: [0.85, -0.20, 0.16], pos: [1.34, -0.52, 0.96], accent: '#e8a27c' },
    { title: 'CEREBELLUM', sub: 'MOVEMENT & COORDINATION', anchor: [0.42, -0.66, -0.90], pos: [0.76, -0.96, -1.52], accent: '#d89a94' },
  ];

  const deepLabelSpecs: LabelSpec[] = [
    { title: 'CORPUS CALLOSUM', sub: 'INTERHEMISPHERIC WHITE MATTER', anchor: [0.04, 0.36, 0.12], pos: [0.16, 0.96, 0.16], accent: '#e8d4b4' },
    { title: 'THALAMUS', sub: 'CENTRAL SENSORY RELAY', anchor: [0.18, 0.02, -0.08], pos: [1.32, 0.44, -0.35], accent: '#f2c478' },
    { title: 'HIPPOCAMPUS', sub: 'MEMORY FORMATION & NAVIGATION', anchor: [0.46, -0.28, -0.06], pos: [1.36, -0.38, -0.18], accent: '#78e0be' },
    { title: 'BRAINSTEM', sub: 'BREATHING, HEART & AROUSAL', anchor: [0.08, -1.12, -0.32], pos: [1.18, -1.10, -0.44], accent: '#d4c6b0' },
  ];

  const leaderLineMat = track(
    new THREE.LineBasicMaterial({ color: 0xdce8f0, transparent: true, opacity: 0.62 }),
  );
  const attachLabels = (targetGroup: THREE.Group, specs: LabelSpec[]) => {
    for (const ls of specs) {
      const sprite = createAnatomicalLabelSprite(track, ls.title, ls.sub, ls.accent);
      sprite.position.set(ls.pos[0], ls.pos[1], ls.pos[2]);
      targetGroup.add(sprite);

      const lineGeo = track(
        new THREE.BufferGeometry().setFromPoints([
          new THREE.Vector3(...ls.anchor),
          new THREE.Vector3(...ls.pos),
        ]),
      );
      targetGroup.add(new THREE.Line(lineGeo, leaderLineMat));
    }
  };
  attachLabels(anatomyOuterLabelsGroup, outerLabelSpecs);
  attachLabels(anatomyDeepLabelsGroup, deepLabelSpecs);

  // ---------------------------------------------------------------------------
  // 5. DISTRIBUTED WHITE-MATTER FUNCTIONAL CONNECTOME (Seq 02, 04, 05, 06, 07)
  // ---------------------------------------------------------------------------
  const connectomeGroup = new THREE.Group();
  brainRootGroup.add(connectomeGroup);

  const tractDefs: Array<{
    pts: [number, number, number][];
    system: ConnectomeTract['system'];
    hex: number;
  }> = [
    // Frontoparietal / Superior Longitudinal Fasciculus (Consciousness & Executive)
    { pts: [[-0.52, 0.32, 0.96], [-0.58, 0.56, 0.18], [-0.52, 0.42, -0.78]], system: 'consciousness', hex: 0x7ad6ee },
    { pts: [[0.52, 0.32, 0.96], [0.58, 0.56, 0.18], [0.52, 0.42, -0.78]], system: 'consciousness', hex: 0x7ad6ee },
    // Default Mode / Cingulum Arch (Prefrontal <-> Posterior Cingulate <-> Precuneus)
    { pts: [[-0.18, 0.32, 1.05], [-0.16, 0.62, 0.18], [-0.18, 0.54, -0.74]], system: 'consciousness', hex: 0xa0e4d8 },
    { pts: [[0.18, 0.32, 1.05], [0.16, 0.62, 0.18], [0.18, 0.54, -0.74]], system: 'consciousness', hex: 0xa0e4d8 },
    // Interhemispheric Commissural Corpus Callosum Bridges (Left <-> Right Integration)
    { pts: [[-0.68, 0.32, 0.78], [0, 0.24, 0.56], [0.68, 0.32, 0.78]], system: 'cortico-cortical', hex: 0xf2d28a },
    { pts: [[-0.74, 0.48, 0.08], [0, 0.38, 0.04], [0.74, 0.48, 0.08]], system: 'cortico-cortical', hex: 0xf2d28a },
    { pts: [[-0.64, 0.36, -0.74], [0, 0.24, -0.56], [0.64, 0.36, -0.74]], system: 'cortico-cortical', hex: 0xf2d28a },
    // Thalamocortical Radiations (Thalamus <-> Distributed Cortex)
    { pts: [[-0.18, 0.02, -0.06], [-0.42, 0.34, 0.58], [-0.48, 0.38, 1.08]], system: 'consciousness', hex: 0xf4cf86 },
    { pts: [[0.18, 0.02, -0.06], [0.42, 0.34, 0.58], [0.48, 0.38, 1.08]], system: 'consciousness', hex: 0xf4cf86 },
    { pts: [[-0.18, 0.02, -0.06], [-0.52, 0.58, -0.18], [-0.46, 0.72, -0.52]], system: 'consciousness', hex: 0x8ad8f0 },
    { pts: [[0.18, 0.02, -0.06], [0.52, 0.58, -0.18], [0.46, 0.72, -0.52]], system: 'consciousness', hex: 0x8ad8f0 },
    // Hippocampal <-> Neocortical Memory Consolidation Loops (Seq 04)
    { pts: [[-0.44, -0.28, 0.08], [-0.62, 0.14, 0.48], [-0.36, 0.44, 0.96]], system: 'memory', hex: 0x6ae2ba },
    { pts: [[0.44, -0.28, 0.08], [0.62, 0.14, 0.48], [0.36, 0.44, 0.96]], system: 'memory', hex: 0x6ae2ba },
    { pts: [[-0.44, -0.26, -0.18], [-0.58, 0.28, -0.58], [-0.28, 0.52, -0.86]], system: 'memory', hex: 0x88eed0 },
    { pts: [[0.44, -0.26, -0.18], [0.58, 0.28, -0.58], [0.28, 0.52, -0.86]], system: 'memory', hex: 0x88eed0 },
    // Amygdala <-> Prefrontal <-> Hypothalamus <-> Autonomic Emotional Circuitry (Seq 05)
    { pts: [[-0.42, -0.34, 0.38], [-0.34, -0.12, 0.82], [-0.22, 0.18, 1.18]], system: 'emotion', hex: 0xf0826c },
    { pts: [[0.42, -0.34, 0.38], [0.34, -0.12, 0.82], [0.22, 0.18, 1.18]], system: 'emotion', hex: 0xf0826c },
    { pts: [[-0.42, -0.34, 0.38], [-0.14, -0.26, 0.22], [0.0, -0.68, -0.18], [0.0, -1.28, -0.36]], system: 'emotion', hex: 0xffa66e },
    { pts: [[0.42, -0.34, 0.38], [0.14, -0.26, 0.22], [0.0, -0.68, -0.18], [0.0, -1.28, -0.36]], system: 'emotion', hex: 0xffa66e },
    // Sensory Pathways: Optic Radiation (Thalamus -> Occipital V1) + Auditory + Somatosensory (Seq 06)
    { pts: [[0.0, -0.26, 0.92], [0.18, -0.08, -0.08], [0.46, 0.12, -0.68], [0.34, 0.18, -1.24]], system: 'sensory', hex: 0xffd678 },
    { pts: [[0.0, -0.26, 0.92], [-0.18, -0.08, -0.08], [-0.46, 0.12, -0.68], [-0.34, 0.18, -1.24]], system: 'sensory', hex: 0xffd678 },
    { pts: [[-0.18, -0.02, -0.08], [-0.72, -0.16, 0.04], [-0.78, -0.12, -0.16]], system: 'sensory', hex: 0x76d6f0 },
    { pts: [[0.18, -0.02, -0.08], [0.72, -0.16, 0.04], [0.78, -0.12, -0.16]], system: 'sensory', hex: 0x76d6f0 },
    // Cerebellar <-> Thalamus <-> Motor Cortex Loop
    { pts: [[-0.36, -0.68, -0.74], [-0.12, -0.46, -0.24], [-0.18, 0.02, -0.08], [-0.42, 0.72, 0.12]], system: 'cerebellar', hex: 0xdca8e8 },
    { pts: [[0.36, -0.68, -0.74], [0.12, -0.46, -0.24], [0.18, 0.02, -0.08], [0.42, 0.72, 0.12]], system: 'cerebellar', hex: 0xdca8e8 },
  ];

  const connectomeTracts: ConnectomeTract[] = [];
  const connectomePulses: ConnectomePulse[] = [];

  tractDefs.forEach((td, tIdx) => {
    const curve = new THREE.CatmullRomCurve3(td.pts.map(p => new THREE.Vector3(p[0], p[1], p[2])));
    const tubeMat = track(
      new THREE.MeshStandardMaterial({
        color: td.hex,
        emissive: td.hex,
        emissiveIntensity: 0.45,
        roughness: 0.35,
        transparent: true,
        opacity: 0.0,
        depthWrite: false,
      }),
    );
    const tube = new THREE.Mesh(track(new THREE.TubeGeometry(curve, 24, 0.017, 6, false)), tubeMat);
    connectomeGroup.add(tube);
    connectomeTracts.push({ curve, tubeMat, system: td.system, pulseColor: new THREE.Color(td.hex) });

    // 3 traveling signal pulses per white-matter tract (75 total)
    for (let k = 0; k < 3; k++) {
      connectomePulses.push({
        tractIndex: tIdx,
        phase: (k / 3) + rand() * 0.18,
        speed: 0.24 + (tIdx % 4) * 0.06,
        scale: 0.85 + rand() * 0.35,
      });
    }
  });

  const connectomePulseInst = new THREE.InstancedMesh(
    track(new THREE.SphereGeometry(0.044, 8, 6)),
    track(
      new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.92,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    ),
    connectomePulses.length,
  );
  connectomePulseInst.frustumCulled = false;
  connectomeGroup.add(connectomePulseInst);

  // Subtle cortical surface bioelectrical shimmer points (sampled directly on actual hemisphere vertices!)
  const brainSurfacePulsePoints: THREE.Vector3[] = [];
  const leftPosAttr = leftHemiGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < 64; i++) {
    const vIdx = Math.floor(rand() * leftPosAttr.count);
    const sx = leftPosAttr.getX(vIdx) * (i % 2 === 0 ? 1 : -1);
    const sy = leftPosAttr.getY(vIdx);
    const sz = leftPosAttr.getZ(vIdx);
    brainSurfacePulsePoints.push(new THREE.Vector3(sx * 1.015, sy * 1.015, sz * 1.015));
  }
  const brainSurfacePulsesInst = new THREE.InstancedMesh(
    track(new THREE.SphereGeometry(0.028, 7, 6)),
    track(
      new THREE.MeshBasicMaterial({
        color: 0xffdfa0,
        transparent: true,
        opacity: 0.78,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    ),
    brainSurfacePulsePoints.length,
  );
  brainSurfacePulsesInst.frustumCulled = false;
  brainRootGroup.add(brainSurfacePulsesInst);

  // ---------------------------------------------------------------------------
  // 6. BUILD STAGE 2 (NEURONS), STAGE 3 (SYNAPSE), AND STAGE 4 (SENSORY)
  // ---------------------------------------------------------------------------
  const neuronBuilt = buildMicroscopicNeuronStage(track, dustTex);
  neuronBuilt.neuronStage.visible = false;
  root.add(neuronBuilt.neuronStage);

  const synapseBuilt = buildMolecularSynapseStage(track, dustTex);
  synapseBuilt.synapseStage.visible = false;
  root.add(synapseBuilt.synapseStage);

  const sensoryBuilt = buildSensoryPerceptionStage(track, irisTex);
  sensoryBuilt.sensoryStage.visible = false;
  root.add(sensoryBuilt.sensoryStage);

  return {
    root,
    studioBackdropMat,
    portraitBrainStage,
    ...neuronBuilt,
    ...synapseBuilt,
    ...sensoryBuilt,
    ...portrait,
    skinMat,
    hairMat,
    shirtMat,
    craniumGroup,
    craniumMat,
    starBackdropGroup,
    brainRootGroup,
    leftHemiMesh,
    rightHemiMesh,
    leftHemiMat,
    rightHemiMat,
    vasculatureGroup,
    cerebellumGroup,
    brainstemGroup,
    subcorticalGroup,
    hippocampusMat,
    amygdalaMat,
    thalamusMat,
    hypothalamusMat,
    corpusCallosumMat,
    ventricleMat,
    anatomyLabelsGroup,
    anatomyOuterLabelsGroup,
    anatomyDeepLabelsGroup,
    connectomeGroup,
    connectomeTracts,
    connectomePulses,
    connectomePulseInst,
    brainSurfacePulsesInst,
    brainSurfacePulsePoints,
  };
}
