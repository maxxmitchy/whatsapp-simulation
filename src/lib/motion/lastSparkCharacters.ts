import * as THREE from 'three';

export type TrackResourceFn = <T extends THREE.BufferGeometry | THREE.Material | THREE.Texture>(resource: T) => T;

export type PipMood = 'curious' | 'eager' | 'startled' | 'sad' | 'determined' | 'happy' | 'fading';

export interface PipFaceState {
  mood: PipMood;
  blink: number; // 0 = open, 1 = closed
  gazeX: number; // -1..1
  gazeY: number; // -1..1
  power: number; // 0..1
}

export interface PipRobotRig {
  root: THREE.Group;
  pelvis: THREE.Group;
  torso: THREE.Group;
  neck: THREE.Group;
  headGroup: THREE.Group;
  antenna: THREE.Group;
  leftHip: THREE.Group;
  leftKnee: THREE.Group;
  rightHip: THREE.Group;
  rightKnee: THREE.Group;
  leftShoulder: THREE.Group;
  leftElbow: THREE.Group;
  leftClaw: THREE.Group;
  rightShoulder: THREE.Group;
  rightElbow: THREE.Group;
  rightClaw: THREE.Group;
  chestCoreMat: THREE.MeshStandardMaterial;
  chestCoreLight: THREE.PointLight;
  chestDustMat: THREE.MeshStandardMaterial;
  antennaTipMat: THREE.MeshStandardMaterial;
  batteryBarMats: THREE.MeshStandardMaterial[];
  faceCanvas: HTMLCanvasElement;
  faceCtx: CanvasRenderingContext2D | null;
  faceTexture: THREE.CanvasTexture;
  lastFaceKey: string;
}

export type EliasMood = 'weary' | 'skeptical' | 'curious' | 'focused' | 'amazed' | 'emotional' | 'peaceful';

export interface EliasFaceState {
  mood: EliasMood;
  blink: number;
  gazeX: number;
  gazeY: number;
  tears: number; // 0..1
}

export interface MrEliasRig {
  root: THREE.Group;
  pelvis: THREE.Group;
  spine: THREE.Group;
  chest: THREE.Group;
  neck: THREE.Group;
  headGroup: THREE.Group;
  leftHip: THREE.Group;
  leftKnee: THREE.Group;
  leftFoot: THREE.Group;
  rightHip: THREE.Group;
  rightKnee: THREE.Group;
  rightFoot: THREE.Group;
  leftShoulder: THREE.Group;
  leftElbow: THREE.Group;
  leftHand: THREE.Group;
  rightShoulder: THREE.Group;
  rightElbow: THREE.Group;
  rightHand: THREE.Group;
  leftBrow: THREE.Mesh;
  rightBrow: THREE.Mesh;
  leftPupil: THREE.Mesh;
  rightPupil: THREE.Mesh;
  leftEyelid: THREE.Mesh;
  rightEyelid: THREE.Mesh;
  mouthMesh: THREE.Mesh;
  leftTear: THREE.Mesh;
  rightTear: THREE.Mesh;
}

function createCanvas(width: number, height: number): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D | null } {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  return { canvas, ctx };
}

/**
 * High-resolution battered steel & weathered paint canvas texture for Pip's chassis.
 */
function createWeatheredMetalTexture(track: TrackResourceFn): THREE.CanvasTexture {
  const { canvas, ctx } = createCanvas(512, 512);
  if (ctx) {
    // Warm ochre-mustard painted chassis base
    const grad = ctx.createLinearGradient(0, 0, 512, 512);
    grad.addColorStop(0, '#d69936');
    grad.addColorStop(0.5, '#be8124');
    grad.addColorStop(1, '#9c651b');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 512);

    // Subtle panel seams
    ctx.strokeStyle = 'rgba(34, 24, 14, 0.55)';
    ctx.lineWidth = 4;
    ctx.strokeRect(18, 18, 476, 476);
    ctx.beginPath();
    ctx.moveTo(18, 256);
    ctx.lineTo(494, 256);
    ctx.stroke();

    // Deterministic brushed scratches & chipped metallic edges
    for (let i = 0; i < 180; i++) {
      const x = ((i * 73) % 480) + 16;
      const y = ((i * 137) % 480) + 16;
      const len = 8 + (i % 26);
      const angle = ((i * 19) % 100) * 0.031;
      ctx.strokeStyle = i % 3 === 0 ? 'rgba(226, 232, 240, 0.32)' : 'rgba(42, 27, 15, 0.28)';
      ctx.lineWidth = i % 5 === 0 ? 2 : 1;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + Math.cos(angle) * len, y + Math.sin(angle) * len);
      ctx.stroke();
    }

    // Rust & oil grime around corners and rivets
    for (let i = 0; i < 42; i++) {
      const rx = ((i * 97) % 460) + 26;
      const ry = ((i * 151) % 460) + 26;
      const r = 6 + (i % 18);
      const rg = ctx.createRadialGradient(rx, ry, 1, rx, ry, r);
      rg.addColorStop(0, 'rgba(72, 34, 14, 0.36)');
      rg.addColorStop(1, 'rgba(72, 34, 14, 0)');
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.arc(rx, ry, r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Corner rivets
    const rivets: Array<[number, number]> = [
      [34, 34], [478, 34], [34, 478], [478, 478],
      [34, 240], [478, 240], [34, 272], [478, 272],
    ];
    for (const [rx, ry] of rivets) {
      ctx.fillStyle = '#52412e';
      ctx.beginPath();
      ctx.arc(rx, ry, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#e6c387';
      ctx.beginPath();
      ctx.arc(rx - 1.5, ry - 1.5, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const tex = track(new THREE.CanvasTexture(canvas));
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Engraved brass chest inscription plaque on Pip's torso:
 * "Property of Elias Cinema. Built by Anna."
 * High-contrast typography legible in Shot 07–08 macro close-up.
 */
function createPipInscriptionTexture(track: TrackResourceFn): THREE.CanvasTexture {
  const { canvas, ctx } = createCanvas(1024, 512);
  if (ctx) {
    // Rich antique brushed bronze-brass plate (high contrast under golden light)
    const grad = ctx.createLinearGradient(0, 0, 1024, 512);
    grad.addColorStop(0, '#9c7330');
    grad.addColorStop(0.5, '#be9347');
    grad.addColorStop(1, '#7c5820');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1024, 512);

    // Fine horizontal brushed brass grain
    for (let y = 0; y < 512; y += 3) {
      ctx.fillStyle = y % 6 === 0 ? 'rgba(255,244,214,0.06)' : 'rgba(34,20,6,0.09)';
      ctx.fillRect(0, y, 1024, 1.5);
    }

    // Art-Deco recessed frame
    ctx.strokeStyle = '#261704';
    ctx.lineWidth = 16;
    ctx.strokeRect(24, 24, 976, 464);
    ctx.strokeStyle = '#e5c176';
    ctx.lineWidth = 3;
    ctx.strokeRect(42, 42, 940, 428);

    // Corner rivets
    for (const [sx, sy] of [[68, 68], [956, 68], [68, 444], [956, 444]]) {
      ctx.fillStyle = '#332008';
      ctx.beginPath();
      ctx.arc(sx, sy, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#d9b162';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(sx - 9, sy - 6);
      ctx.lineTo(sx + 9, sy + 6);
      ctx.stroke();
    }

    // Crisp deep etched lettering
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    ctx.font = '700 56px Georgia, "Times New Roman", serif';
    ctx.fillStyle = 'rgba(255, 232, 178, 0.35)';
    ctx.fillText('Property of Elias Cinema.', 514, 172);
    ctx.fillStyle = '#120a02';
    ctx.fillText('Property of Elias Cinema.', 512, 169);

    ctx.strokeStyle = '#231404';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(185, 248);
    ctx.lineTo(475, 248);
    ctx.moveTo(549, 248);
    ctx.lineTo(839, 248);
    ctx.stroke();
    ctx.fillStyle = '#1c1003';
    ctx.font = '700 34px Georgia, serif';
    ctx.fillText('✦', 512, 250);

    ctx.font = 'italic 700 88px Georgia, "Times New Roman", serif';
    ctx.fillStyle = 'rgba(255, 234, 184, 0.38)';
    ctx.fillText('Built by Anna.', 514, 348);
    ctx.fillStyle = '#0f0801';
    ctx.fillText('Built by Anna.', 512, 344);
  }
  const tex = track(new THREE.CanvasTexture(canvas));
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Grime/dust overlay texture that covers Pip's chest plaque until Elias wipes it away in Shot 07.
 */
function createGrimeOverlayTexture(track: TrackResourceFn): THREE.CanvasTexture {
  const { canvas, ctx } = createCanvas(256, 128);
  if (ctx) {
    ctx.fillStyle = '#3c3128';
    ctx.fillRect(0, 0, 256, 128);
    for (let i = 0; i < 160; i++) {
      const x = (i * 47) % 256;
      const y = (i * 29) % 128;
      const r = 4 + (i % 16);
      ctx.fillStyle = i % 2 === 0 ? 'rgba(84, 68, 54, 0.45)' : 'rgba(26, 20, 16, 0.5)';
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const tex = track(new THREE.CanvasTexture(canvas));
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Woven dark charcoal-navy wool herringbone texture for Mr. Elias's overcoat.
 */
function createOvercoatFabricTexture(track: TrackResourceFn): THREE.CanvasTexture {
  const { canvas, ctx } = createCanvas(256, 256);
  if (ctx) {
    ctx.fillStyle = '#1e2636';
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = 'rgba(130, 148, 178, 0.14)';
    ctx.lineWidth = 1.5;
    for (let y = 0; y < 256; y += 8) {
      for (let x = 0; x < 256; x += 16) {
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + 8, y + 6);
        ctx.lineTo(x + 16, y);
        ctx.stroke();
      }
    }
    // Slight dusty wear near hem
    const dust = ctx.createLinearGradient(0, 170, 0, 256);
    dust.addColorStop(0, 'rgba(120, 108, 96, 0)');
    dust.addColorStop(1, 'rgba(120, 108, 96, 0.18)');
    ctx.fillStyle = dust;
    ctx.fillRect(0, 170, 256, 86);
  }
  const tex = track(new THREE.CanvasTexture(canvas));
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Redraws Pip's expressive LED blue eyes onto the head visor canvas texture.
 */
export function updatePipFace(rig: PipRobotRig, state: PipFaceState): void {
  const qBlink = Math.round(THREE.MathUtils.clamp(state.blink, 0, 1) * 16);
  const qGx = Math.round(THREE.MathUtils.clamp(state.gazeX, -1, 1) * 12);
  const qGy = Math.round(THREE.MathUtils.clamp(state.gazeY, -1, 1) * 12);
  const qPow = Math.round(THREE.MathUtils.clamp(state.power, 0, 1) * 20);
  const key = `${state.mood}|${qBlink}|${qGx}|${qGy}|${qPow}`;
  if (key === rig.lastFaceKey) return;
  rig.lastFaceKey = key;

  const ctx = rig.faceCtx;
  if (!ctx) return;

  const w = rig.faceCanvas.width;
  const h = rig.faceCanvas.height;
  const power = THREE.MathUtils.clamp(state.power, 0.08, 1);
  const blink = THREE.MathUtils.clamp(state.blink, 0, 1);
  const gx = THREE.MathUtils.clamp(state.gazeX, -1, 1) * 22;
  const gy = -THREE.MathUtils.clamp(state.gazeY, -1, 1) * 16;

  // Deep obsidian-blue visor glass
  ctx.fillStyle = '#040a14';
  ctx.fillRect(0, 0, w, h);

  // Subtle CRT scanlines
  ctx.fillStyle = 'rgba(56, 189, 248, 0.04)';
  for (let y = 0; y < h; y += 6) {
    ctx.fillRect(0, y, w, 2);
  }

  const eyeCenters = [
    { x: w * 0.31 + gx, y: h * 0.52 + gy, side: -1 },
    { x: w * 0.69 + gx, y: h * 0.52 + gy, side: 1 },
  ];

  const baseRadiusX = state.mood === 'startled' ? 68 : state.mood === 'eager' ? 64 : 60;
  const baseRadiusY = (state.mood === 'startled' ? 74 : state.mood === 'fading' ? 46 : 64) * Math.max(0.08, 1 - blink * 0.92);

  for (const eye of eyeCenters) {
    // Outer soft cyan bloom
    const glow = ctx.createRadialGradient(eye.x, eye.y, 10, eye.x, eye.y, 106);
    glow.addColorStop(0, `rgba(96, 224, 255, ${0.55 * power})`);
    glow.addColorStop(0.55, `rgba(14, 165, 233, ${0.22 * power})`);
    glow.addColorStop(1, 'rgba(14, 165, 233, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(eye.x, eye.y, 106, 0, Math.PI * 2);
    ctx.fill();

    // Glowing LED iris oval
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(eye.x, eye.y, baseRadiusX, baseRadiusY, 0, 0, Math.PI * 2);
    ctx.clip();

    const irisGrad = ctx.createRadialGradient(eye.x - 10, eye.y - 12, 8, eye.x, eye.y, baseRadiusX + 10);
    irisGrad.addColorStop(0, `rgba(224, 249, 255, ${power})`);
    irisGrad.addColorStop(0.45, `rgba(56, 206, 255, ${0.95 * power})`);
    irisGrad.addColorStop(1, `rgba(2, 132, 199, ${0.88 * power})`);
    ctx.fillStyle = irisGrad;
    ctx.fillRect(eye.x - 80, eye.y - 80, 160, 160);

    // Expressive dark aperture ring + catchlight
    ctx.strokeStyle = `rgba(3, 105, 161, ${0.5 * power})`;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(eye.x, eye.y, baseRadiusX * 0.56, 0, Math.PI * 2);
    ctx.stroke();

    // Crisp bright specular catchlights (gives soulful Pixar-like life)
    if (blink < 0.7) {
      ctx.fillStyle = `rgba(255, 255, 255, ${0.92 * power})`;
      ctx.beginPath();
      ctx.arc(eye.x - 18, eye.y - 18, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(eye.x + 14, eye.y + 14, 5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Mood-driven sculpted upper/lower eyelid masks
    ctx.fillStyle = '#040a14';
    if (state.mood === 'sad' || state.mood === 'fading') {
      // Drooping outer eyelids for tender vulnerability
      ctx.beginPath();
      ctx.moveTo(eye.x - 85, eye.y - 85);
      ctx.lineTo(eye.x + 85, eye.y - 85);
      if (eye.side < 0) {
        ctx.lineTo(eye.x + 85, eye.y - 42);
        ctx.lineTo(eye.x - 85, eye.y + (state.mood === 'fading' ? 8 : -8));
      } else {
        ctx.lineTo(eye.x + 85, eye.y + (state.mood === 'fading' ? 8 : -8));
        ctx.lineTo(eye.x - 85, eye.y - 42);
      }
      ctx.closePath();
      ctx.fill();
    } else if (state.mood === 'determined') {
      // Focused inward brow slant
      ctx.beginPath();
      ctx.moveTo(eye.x - 85, eye.y - 85);
      ctx.lineTo(eye.x + 85, eye.y - 85);
      if (eye.side < 0) {
        ctx.lineTo(eye.x + 85, eye.y - 10);
        ctx.lineTo(eye.x - 85, eye.y - 46);
      } else {
        ctx.lineTo(eye.x + 85, eye.y - 46);
        ctx.lineTo(eye.x - 85, eye.y - 10);
      }
      ctx.closePath();
      ctx.fill();
    } else if (state.mood === 'happy' || state.mood === 'eager') {
      // Smiling upward cheek curve at bottom of eye
      ctx.beginPath();
      ctx.ellipse(eye.x, eye.y + 72, 76, 42, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (state.mood === 'curious' && eye.side > 0) {
      // Slight quizzical tilt on one eye
      ctx.beginPath();
      ctx.rect(eye.x - 80, eye.y - 85, 160, 26);
      ctx.fill();
    }

    ctx.restore();
  }

  // Subtle visor glass reflection sheen
  const sheen = ctx.createLinearGradient(0, 0, w * 0.4, h * 0.6);
  sheen.addColorStop(0, 'rgba(255,255,255,0.12)');
  sheen.addColorStop(0.5, 'rgba(255,255,255,0.02)');
  sheen.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, w, h);

  rig.faceTexture.needsUpdate = true;
}

/**
 * Reusable locked 3D character asset: PIP
 * Tiny battered maintenance robot (~0.66m tall) with expressive blue LED eyes,
 * short articulated mechanical legs, arms with pincer claws, flickering blue chest light,
 * and engraved brass chest inscription ("Property of Elias Cinema. Built by Anna.").
 */
export function createPipRobotRig(track: TrackResourceFn): PipRobotRig {
  const root = new THREE.Group();
  root.name = 'PipRobot_LockedAsset';

  const weatheredTex = createWeatheredMetalTexture(track);
  const inscriptionTex = createPipInscriptionTexture(track);
  const grimeTex = createGrimeOverlayTexture(track);

  const chassisMat = track(new THREE.MeshStandardMaterial({
    map: weatheredTex,
    roughness: 0.54,
    metalness: 0.44,
  }));
  const darkMetalMat = track(new THREE.MeshStandardMaterial({
    color: new THREE.Color('#252f3f'),
    roughness: 0.36,
    metalness: 0.84,
  }));
  const brushedSteelMat = track(new THREE.MeshStandardMaterial({
    color: new THREE.Color('#8e9aad'),
    roughness: 0.32,
    metalness: 0.88,
  }));
  const copperMat = track(new THREE.MeshStandardMaterial({
    color: new THREE.Color('#b8682c'),
    roughness: 0.28,
    metalness: 0.88,
  }));
  const rubberMat = track(new THREE.MeshStandardMaterial({
    color: new THREE.Color('#131720'),
    roughness: 0.88,
    metalness: 0.05,
  }));
  const chestCoreMat = track(new THREE.MeshStandardMaterial({
    color: new THREE.Color('#7dd3fc'),
    emissive: new THREE.Color('#38bdf8'),
    emissiveIntensity: 2.2,
    roughness: 0.16,
    metalness: 0.1,
  }));
  const antennaTipMat = track(new THREE.MeshStandardMaterial({
    color: new THREE.Color('#38bdf8'),
    emissive: new THREE.Color('#0ea5e9'),
    emissiveIntensity: 1.5,
    roughness: 0.2,
  }));
  const inscriptionMat = track(new THREE.MeshStandardMaterial({
    map: inscriptionTex,
    roughness: 0.34,
    metalness: 0.78,
  }));
  const chestDustMat = track(new THREE.MeshStandardMaterial({
    map: grimeTex,
    roughness: 0.94,
    metalness: 0.04,
    transparent: true,
    opacity: 0.92,
    depthWrite: false,
  }));

  // Pelvis sits at Y = 0.23 above ground (legs are 0.23m total so feet rest flush at Y = 0)
  const pelvis = new THREE.Group();
  pelvis.position.set(0, 0.23, 0);
  root.add(pelvis);

  const pelvisMesh = new THREE.Mesh(track(new THREE.BoxGeometry(0.24, 0.065, 0.18)), darkMetalMat);
  pelvisMesh.castShadow = true;
  pelvis.add(pelvisMesh);

  // Helper to build each articulated short mechanical leg
  const buildLeg = (side: -1 | 1) => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.095, -0.015, 0);
    pelvis.add(hip);

    const hipJoint = new THREE.Mesh(track(new THREE.CylinderGeometry(0.032, 0.032, 0.06, 16)), copperMat);
    hipJoint.rotation.z = Math.PI / 2;
    hip.add(hipJoint);

    const upperLeg = new THREE.Mesh(track(new THREE.CylinderGeometry(0.024, 0.02, 0.11, 14)), darkMetalMat);
    upperLeg.position.y = -0.055;
    upperLeg.castShadow = true;
    hip.add(upperLeg);

    // Hydraulic side strut
    const piston = new THREE.Mesh(track(new THREE.CylinderGeometry(0.009, 0.009, 0.095, 10)), brushedSteelMat);
    piston.position.set(side * 0.026, -0.055, 0.012);
    hip.add(piston);

    const knee = new THREE.Group();
    knee.position.set(0, -0.11, 0);
    hip.add(knee);

    const kneeCap = new THREE.Mesh(track(new THREE.SphereGeometry(0.027, 14, 12)), copperMat);
    knee.add(kneeCap);

    const lowerLeg = new THREE.Mesh(track(new THREE.CylinderGeometry(0.02, 0.025, 0.095, 14)), darkMetalMat);
    lowerLeg.position.y = -0.048;
    lowerLeg.castShadow = true;
    knee.add(lowerLeg);

    // Grounded sturdy mechanical foot pad
    const footPad = new THREE.Mesh(track(new THREE.BoxGeometry(0.088, 0.028, 0.145)), rubberMat);
    footPad.position.set(0, -0.095, 0.024);
    footPad.castShadow = true;
    footPad.receiveShadow = true;
    knee.add(footPad);

    const toeGuard = new THREE.Mesh(track(new THREE.BoxGeometry(0.074, 0.022, 0.065)), chassisMat);
    toeGuard.position.set(0, -0.082, 0.052);
    knee.add(toeGuard);

    return { hip, knee };
  };

  const leftLeg = buildLeg(-1);
  const rightLeg = buildLeg(1);

  // Torso (compact battered boxy chest housing)
  const torso = new THREE.Group();
  torso.position.set(0, 0.035, 0);
  pelvis.add(torso);

  const mainBody = new THREE.Mesh(track(new THREE.BoxGeometry(0.32, 0.25, 0.23)), chassisMat);
  mainBody.position.y = 0.125;
  mainBody.castShadow = true;
  mainBody.receiveShadow = true;
  torso.add(mainBody);

  // Protective corner bumpers
  const bumperMat = darkMetalMat;
  for (const sx of [-1, 1]) {
    const rail = new THREE.Mesh(track(new THREE.BoxGeometry(0.026, 0.255, 0.238)), bumperMat);
    rail.position.set(sx * 0.155, 0.125, 0);
    torso.add(rail);
  }

  // Flickering circular blue chest core (upper front torso)
  const coreRing = new THREE.Mesh(track(new THREE.TorusGeometry(0.044, 0.011, 14, 28)), brushedSteelMat);
  coreRing.position.set(0, 0.195, 0.118);
  torso.add(coreRing);

  const coreLens = new THREE.Mesh(track(new THREE.CylinderGeometry(0.038, 0.038, 0.016, 24)), chestCoreMat);
  coreLens.rotation.x = Math.PI / 2;
  coreLens.position.set(0, 0.195, 0.115);
  torso.add(coreLens);

  const chestCoreLight = new THREE.PointLight(0x38bdf8, 1.35, 3.4, 1.8);
  chestCoreLight.position.set(0, 0.195, 0.21);
  torso.add(chestCoreLight);

  // Engraved brass chest inscription plate ("Property of Elias Cinema. Built by Anna.")
  const plaqueGeo = track(new THREE.PlaneGeometry(0.24, 0.115));
  const plaqueMesh = new THREE.Mesh(plaqueGeo, inscriptionMat);
  plaqueMesh.position.set(0, 0.075, 0.117);
  torso.add(plaqueMesh);

  // Removable grime layer over the brass inscription (wiped clean by Elias in Shot 07)
  const dustOverlay = new THREE.Mesh(track(new THREE.PlaneGeometry(0.244, 0.119)), chestDustMat);
  dustOverlay.position.set(0, 0.075, 0.119);
  torso.add(dustOverlay);

  // Rear battery pack with 3 charge bars
  const backpack = new THREE.Mesh(track(new THREE.BoxGeometry(0.22, 0.19, 0.08)), darkMetalMat);
  backpack.position.set(0, 0.13, -0.145);
  backpack.castShadow = true;
  torso.add(backpack);

  const batteryBarMats: THREE.MeshStandardMaterial[] = [];
  for (let i = 0; i < 3; i++) {
    const barMat = track(new THREE.MeshStandardMaterial({
      color: new THREE.Color('#38bdf8'),
      emissive: new THREE.Color('#38bdf8'),
      emissiveIntensity: 1.4,
      roughness: 0.25,
    }));
    batteryBarMats.push(barMat);
    const bar = new THREE.Mesh(track(new THREE.BoxGeometry(0.12, 0.022, 0.015)), barMat);
    bar.position.set(0, 0.08 + i * 0.042, -0.186);
    torso.add(bar);
  }

  // Articulated mechanical arms
  const buildArm = (side: -1 | 1) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.185, 0.195, 0.01);
    torso.add(shoulder);

    const shoulderBall = new THREE.Mesh(track(new THREE.SphereGeometry(0.036, 14, 12)), copperMat);
    shoulder.add(shoulderBall);

    const upperArm = new THREE.Mesh(track(new THREE.CylinderGeometry(0.02, 0.018, 0.135, 12)), darkMetalMat);
    upperArm.position.y = -0.068;
    upperArm.castShadow = true;
    shoulder.add(upperArm);

    const elbow = new THREE.Group();
    elbow.position.set(0, -0.135, 0);
    shoulder.add(elbow);

    const elbowJoint = new THREE.Mesh(track(new THREE.SphereGeometry(0.024, 12, 10)), brushedSteelMat);
    elbow.add(elbowJoint);

    const forearm = new THREE.Mesh(track(new THREE.CylinderGeometry(0.018, 0.022, 0.125, 12)), chassisMat);
    forearm.position.y = -0.062;
    forearm.castShadow = true;
    elbow.add(forearm);

    const claw = new THREE.Group();
    claw.position.set(0, -0.125, 0);
    elbow.add(claw);

    const wrist = new THREE.Mesh(track(new THREE.CylinderGeometry(0.024, 0.024, 0.022, 12)), darkMetalMat);
    claw.add(wrist);

    // Two articulated pincer fingers
    const fingerGeo = track(new THREE.BoxGeometry(0.014, 0.056, 0.022));
    const fL = new THREE.Mesh(fingerGeo, brushedSteelMat);
    fL.position.set(-0.018, -0.034, 0.008);
    fL.rotation.z = 0.22;
    claw.add(fL);
    const fR = new THREE.Mesh(fingerGeo, brushedSteelMat);
    fR.position.set(0.018, -0.034, 0.008);
    fR.rotation.z = -0.22;
    claw.add(fR);

    return { shoulder, elbow, claw };
  };

  const leftArm = buildArm(-1);
  const rightArm = buildArm(1);

  // Articulated neck + soulful boxy head with expressive blue LED visor
  const neck = new THREE.Group();
  neck.position.set(0, 0.255, 0.01);
  torso.add(neck);

  const neckColumn = new THREE.Mesh(track(new THREE.CylinderGeometry(0.036, 0.044, 0.055, 16)), darkMetalMat);
  neckColumn.position.y = 0.024;
  neck.add(neckColumn);

  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.055, 0);
  neck.add(headGroup);

  const headShell = new THREE.Mesh(track(new THREE.BoxGeometry(0.31, 0.215, 0.225)), chassisMat);
  headShell.position.y = 0.105;
  headShell.castShadow = true;
  headShell.receiveShadow = true;
  headGroup.add(headShell);

  // Recessed visor bezel
  const visorBezel = new THREE.Mesh(track(new THREE.BoxGeometry(0.282, 0.17, 0.03)), darkMetalMat);
  visorBezel.position.set(0, 0.105, 0.106);
  headGroup.add(visorBezel);

  // Expressive blue LED eye display canvas
  const { canvas: faceCanvas, ctx: faceCtx } = createCanvas(512, 256);
  const faceTexture = track(new THREE.CanvasTexture(faceCanvas));
  faceTexture.colorSpace = THREE.SRGBColorSpace;
  const visorScreenMat = track(new THREE.MeshStandardMaterial({
    map: faceTexture,
    emissive: new THREE.Color('#ffffff'),
    emissiveMap: faceTexture,
    emissiveIntensity: 1.15,
    roughness: 0.14,
    metalness: 0.08,
  }));
  const visorScreen = new THREE.Mesh(track(new THREE.PlaneGeometry(0.262, 0.148)), visorScreenMat);
  visorScreen.position.set(0, 0.105, 0.123);
  headGroup.add(visorScreen);

  // Side audio-sensor ears
  for (const sx of [-1, 1]) {
    const earMount = new THREE.Mesh(track(new THREE.CylinderGeometry(0.038, 0.044, 0.032, 16)), darkMetalMat);
    earMount.rotation.z = Math.PI / 2;
    earMount.position.set(sx * 0.165, 0.108, 0.0);
    headGroup.add(earMount);

    const earCap = new THREE.Mesh(track(new THREE.CylinderGeometry(0.022, 0.022, 0.04, 14)), copperMat);
    earCap.rotation.z = Math.PI / 2;
    earCap.position.set(sx * 0.17, 0.108, 0.0);
    headGroup.add(earCap);
  }

  // Slightly bent copper roof antenna
  const antenna = new THREE.Group();
  antenna.position.set(0.075, 0.21, -0.02);
  headGroup.add(antenna);

  const antStem = new THREE.Mesh(track(new THREE.CylinderGeometry(0.007, 0.011, 0.11, 10)), copperMat);
  antStem.position.y = 0.055;
  antStem.rotation.z = -0.16;
  antenna.add(antStem);

  const antTip = new THREE.Mesh(track(new THREE.SphereGeometry(0.018, 12, 10)), antennaTipMat);
  antTip.position.set(0.016, 0.112, 0);
  antenna.add(antTip);

  const rig: PipRobotRig = {
    root,
    pelvis,
    torso,
    neck,
    headGroup,
    antenna,
    leftHip: leftLeg.hip,
    leftKnee: leftLeg.knee,
    rightHip: rightLeg.hip,
    rightKnee: rightLeg.knee,
    leftShoulder: leftArm.shoulder,
    leftElbow: leftArm.elbow,
    leftClaw: leftArm.claw,
    rightShoulder: rightArm.shoulder,
    rightElbow: rightArm.elbow,
    rightClaw: rightArm.claw,
    chestCoreMat,
    chestCoreLight,
    chestDustMat,
    antennaTipMat,
    batteryBarMats,
    faceCanvas,
    faceCtx,
    faceTexture,
    lastFaceKey: '',
  };

  updatePipFace(rig, { mood: 'curious', blink: 0, gazeX: 0, gazeY: 0, power: 1 });
  return rig;
}

export function resetPipPose(rig: PipRobotRig): void {
  rig.pelvis.position.set(0, 0.23, 0);
  rig.pelvis.rotation.set(0, 0, 0);
  rig.torso.rotation.set(0, 0, 0);
  rig.neck.rotation.set(0, 0, 0);
  rig.headGroup.rotation.set(0, 0, 0);
  rig.antenna.rotation.set(0, 0, 0);
  rig.leftHip.rotation.set(0, 0, 0);
  rig.leftKnee.rotation.set(0, 0, 0);
  rig.rightHip.rotation.set(0, 0, 0);
  rig.rightKnee.rotation.set(0, 0, 0);
  rig.leftShoulder.rotation.set(0, 0, 0.08);
  rig.leftElbow.rotation.set(-0.22, 0, 0);
  rig.leftClaw.rotation.set(0, 0, 0);
  rig.rightShoulder.rotation.set(0, 0, -0.08);
  rig.rightElbow.rotation.set(-0.22, 0, 0);
  rig.rightClaw.rotation.set(0, 0, 0);
}

/**
 * Natural mechanical bipedal walk cycle with weight shift, torso bob, counter-swinging arms, and springy antenna.
 */
export function applyPipWalkCycle(rig: PipRobotRig, phase: number, stride = 1): void {
  const s = Math.sin(phase);
  const c = Math.cos(phase);
  const amp = THREE.MathUtils.clamp(stride, 0, 1.35);

  rig.leftHip.rotation.x = s * 0.56 * amp;
  rig.rightHip.rotation.x = -s * 0.56 * amp;
  rig.leftKnee.rotation.x = Math.max(0, -c) * 0.62 * amp;
  rig.rightKnee.rotation.x = Math.max(0, c) * 0.62 * amp;

  // Weight shift & mechanical waddle
  rig.pelvis.position.y = 0.23 + Math.abs(s) * 0.022 * amp;
  rig.pelvis.rotation.z = c * 0.075 * amp;
  rig.torso.rotation.x = 0.08 * amp;
  rig.torso.rotation.y = -s * 0.08 * amp;

  // Counter-swinging arms
  rig.leftShoulder.rotation.x = -s * 0.42 * amp;
  rig.rightShoulder.rotation.x = s * 0.42 * amp;
  rig.leftElbow.rotation.x = -0.35 - Math.max(0, s) * 0.25 * amp;
  rig.rightElbow.rotation.x = -0.35 - Math.max(0, -s) * 0.25 * amp;

  // Antenna bounce
  rig.antenna.rotation.z = Math.sin(phase * 2 - 0.6) * 0.14 * amp;
}

export function setPipBatteryVisuals(rig: PipRobotRig, power: number, flickerTimeSec: number): void {
  const clamped = THREE.MathUtils.clamp(power, 0.04, 1);
  // Subtle organic flicker on chest core — becomes erratic as power drops below 0.4
  const erratic = clamped < 0.45
    ? (Math.sin(flickerTimeSec * 23) * Math.sin(flickerTimeSec * 9.7) > 0.25 ? 0.28 : 1.0)
    : 0.86 + Math.sin(flickerTimeSec * 6.5) * 0.14;
  const glow = clamped * erratic;
  rig.chestCoreMat.emissiveIntensity = 0.15 + glow * 2.35;
  rig.chestCoreLight.intensity = 0.08 + glow * 1.45;
  rig.antennaTipMat.emissiveIntensity = 0.1 + glow * 1.3;

  rig.batteryBarMats.forEach((mat, idx) => {
    const threshold = (idx + 1) / 3.2;
    const active = clamped >= threshold;
    mat.color.set(active ? (clamped < 0.36 ? '#f59e0b' : '#38bdf8') : '#1e293b');
    mat.emissive.set(active ? (clamped < 0.36 ? '#f59e0b' : '#38bdf8') : '#000000');
    mat.emissiveIntensity = active ? 1.2 * erratic : 0;
  });
}

/**
 * Reusable locked 3D character asset: MR. ELIAS
 * Elderly former cinema projectionist (~1.76m tall) wearing a weathered dark wool overcoat,
 * burgundy knit scarf, silver-white swept hair, mustache, and thin gold spectacles.
 */
export function createMrEliasRig(track: TrackResourceFn): MrEliasRig {
  const root = new THREE.Group();
  root.name = 'MrElias_LockedAsset';

  const coatTex = createOvercoatFabricTexture(track);

  const skinMat = track(new THREE.MeshStandardMaterial({
    color: new THREE.Color('#d4a787'),
    roughness: 0.68,
    metalness: 0.02,
  }));
  const hairMat = track(new THREE.MeshStandardMaterial({
    color: new THREE.Color('#dce2ec'),
    roughness: 0.72,
    metalness: 0.04,
  }));
  const coatMat = track(new THREE.MeshStandardMaterial({
    map: coatTex,
    roughness: 0.86,
    metalness: 0.04,
  }));
  const coatLapelMat = track(new THREE.MeshStandardMaterial({
    color: new THREE.Color('#151c29'),
    roughness: 0.82,
    metalness: 0.06,
  }));
  const scarfMat = track(new THREE.MeshStandardMaterial({
    color: new THREE.Color('#6a2232'),
    roughness: 0.92,
    metalness: 0.02,
  }));
  const trouserMat = track(new THREE.MeshStandardMaterial({
    color: new THREE.Color('#191f2a'),
    roughness: 0.85,
    metalness: 0.03,
  }));
  const shoeMat = track(new THREE.MeshStandardMaterial({
    color: new THREE.Color('#2d1c13'),
    roughness: 0.42,
    metalness: 0.14,
  }));
  const brassMat = track(new THREE.MeshStandardMaterial({
    color: new THREE.Color('#d4af63'),
    roughness: 0.24,
    metalness: 0.88,
  }));
  const eyeWhiteMat = track(new THREE.MeshStandardMaterial({
    color: new THREE.Color('#f4f1ea'),
    roughness: 0.35,
  }));
  const pupilMat = track(new THREE.MeshStandardMaterial({
    color: new THREE.Color('#1e293b'),
    roughness: 0.15,
    metalness: 0.1,
  }));
  const tearMat = track(new THREE.MeshStandardMaterial({
    color: new THREE.Color('#e0f2fe'),
    emissive: new THREE.Color('#bae6fd'),
    emissiveIntensity: 0.45,
    roughness: 0.08,
    metalness: 0.2,
    transparent: true,
    opacity: 0,
  }));

  // Pelvis at Y = 0.90m (thigh 0.42 + shin 0.41 + foot 0.07 = 0.90m grounded at Y = 0)
  const pelvis = new THREE.Group();
  pelvis.position.set(0, 0.90, 0);
  root.add(pelvis);

  const pelvisMesh = new THREE.Mesh(track(new THREE.BoxGeometry(0.32, 0.15, 0.21)), coatMat);
  pelvisMesh.castShadow = true;
  pelvis.add(pelvisMesh);

  // Coat skirt panels hanging smoothly around upper thighs
  const coatSkirt = new THREE.Mesh(track(new THREE.CylinderGeometry(0.20, 0.25, 0.38, 18, 1, true)), coatMat);
  coatSkirt.position.y = -0.17;
  coatSkirt.castShadow = true;
  pelvis.add(coatSkirt);

  const buildHumanLeg = (side: -1 | 1) => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.105, -0.02, 0);
    pelvis.add(hip);

    const thigh = new THREE.Mesh(track(new THREE.CylinderGeometry(0.078, 0.064, 0.42, 16)), trouserMat);
    thigh.position.y = -0.21;
    thigh.castShadow = true;
    hip.add(thigh);

    const knee = new THREE.Group();
    knee.position.set(0, -0.42, 0);
    hip.add(knee);

    const shin = new THREE.Mesh(track(new THREE.CylinderGeometry(0.062, 0.048, 0.41, 16)), trouserMat);
    shin.position.y = -0.205;
    shin.castShadow = true;
    knee.add(shin);

    const foot = new THREE.Group();
    foot.position.set(0, -0.41, 0);
    knee.add(foot);

    const shoe = new THREE.Mesh(track(new THREE.BoxGeometry(0.098, 0.068, 0.22)), shoeMat);
    shoe.position.set(0, -0.034, 0.045);
    shoe.castShadow = true;
    shoe.receiveShadow = true;
    foot.add(shoe);

    return { hip, knee, foot };
  };

  const leftLeg = buildHumanLeg(-1);
  const rightLeg = buildHumanLeg(1);

  // Spine & Chest (slightly stooped elderly posture)
  const spine = new THREE.Group();
  spine.position.set(0, 0.06, 0);
  pelvis.add(spine);

  const lowerTorso = new THREE.Mesh(track(new THREE.CylinderGeometry(0.185, 0.165, 0.24, 18)), coatMat);
  lowerTorso.position.y = 0.12;
  lowerTorso.castShadow = true;
  spine.add(lowerTorso);

  const chest = new THREE.Group();
  chest.position.set(0, 0.24, 0);
  spine.add(chest);

  const upperTorso = new THREE.Mesh(track(new THREE.CylinderGeometry(0.215, 0.185, 0.30, 18)), coatMat);
  upperTorso.position.y = 0.15;
  upperTorso.scale.set(1.12, 1, 0.78);
  upperTorso.castShadow = true;
  upperTorso.receiveShadow = true;
  chest.add(upperTorso);

  // Overcoat lapels & brass buttons
  for (const sx of [-1, 1]) {
    const lapel = new THREE.Mesh(track(new THREE.BoxGeometry(0.085, 0.24, 0.028)), coatLapelMat);
    lapel.position.set(sx * 0.065, 0.17, 0.152);
    lapel.rotation.z = sx * 0.24;
    chest.add(lapel);
  }
  for (let b = 0; b < 3; b++) {
    const button = new THREE.Mesh(track(new THREE.CylinderGeometry(0.013, 0.013, 0.012, 12)), brassMat);
    button.rotation.x = Math.PI / 2;
    button.position.set(0.032, 0.01 + b * 0.08, 0.16);
    chest.add(button);
  }

  // Burgundy knit scarf tucked around collar
  const scarfWrap = new THREE.Mesh(track(new THREE.TorusGeometry(0.115, 0.044, 14, 28)), scarfMat);
  scarfWrap.rotation.x = Math.PI / 2 + 0.12;
  scarfWrap.position.set(0, 0.295, 0.015);
  chest.add(scarfWrap);

  const scarfTail = new THREE.Mesh(track(new THREE.BoxGeometry(0.072, 0.19, 0.028)), scarfMat);
  scarfTail.position.set(-0.04, 0.19, 0.155);
  scarfTail.rotation.z = 0.08;
  chest.add(scarfTail);

  // Arms
  const buildHumanArm = (side: -1 | 1) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.235, 0.255, 0);
    chest.add(shoulder);

    const shoulderCap = new THREE.Mesh(track(new THREE.SphereGeometry(0.068, 14, 12)), coatMat);
    shoulder.add(shoulderCap);

    const upperArm = new THREE.Mesh(track(new THREE.CylinderGeometry(0.062, 0.052, 0.29, 14)), coatMat);
    upperArm.position.y = -0.145;
    upperArm.castShadow = true;
    shoulder.add(upperArm);

    const elbow = new THREE.Group();
    elbow.position.set(0, -0.29, 0);
    shoulder.add(elbow);

    const forearm = new THREE.Mesh(track(new THREE.CylinderGeometry(0.05, 0.042, 0.26, 14)), coatMat);
    forearm.position.y = -0.13;
    forearm.castShadow = true;
    elbow.add(forearm);

    const cuff = new THREE.Mesh(track(new THREE.CylinderGeometry(0.046, 0.046, 0.036, 14)), coatLapelMat);
    cuff.position.y = -0.25;
    elbow.add(cuff);

    const hand = new THREE.Group();
    hand.position.set(0, -0.275, 0);
    elbow.add(hand);

    const palm = new THREE.Mesh(track(new THREE.BoxGeometry(0.054, 0.082, 0.028)), skinMat);
    palm.position.y = -0.038;
    palm.castShadow = true;
    hand.add(palm);

    const thumb = new THREE.Mesh(track(new THREE.BoxGeometry(0.018, 0.042, 0.02)), skinMat);
    thumb.position.set(-side * 0.032, -0.035, 0.014);
    thumb.rotation.z = side * 0.42;
    hand.add(thumb);

    return { shoulder, elbow, hand };
  };

  const leftArm = buildHumanArm(-1);
  const rightArm = buildHumanArm(1);

  // Neck & Sculpted Elderly Head
  const neck = new THREE.Group();
  neck.position.set(0, 0.305, 0.01);
  chest.add(neck);

  const neckMesh = new THREE.Mesh(track(new THREE.CylinderGeometry(0.052, 0.06, 0.09, 14)), skinMat);
  neckMesh.position.y = 0.035;
  neck.add(neckMesh);

  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.08, 0.008);
  neck.add(headGroup);

  const cranium = new THREE.Mesh(track(new THREE.SphereGeometry(0.118, 22, 18)), skinMat);
  cranium.position.y = 0.11;
  cranium.scale.set(0.92, 1.08, 0.96);
  cranium.castShadow = true;
  headGroup.add(cranium);

  // Chin / jaw sculpting
  const jaw = new THREE.Mesh(track(new THREE.SphereGeometry(0.082, 16, 14)), skinMat);
  jaw.position.set(0, 0.045, 0.03);
  jaw.scale.set(0.88, 0.85, 0.92);
  headGroup.add(jaw);

  // Nose & Ears
  const nose = new THREE.Mesh(track(new THREE.ConeGeometry(0.02, 0.048, 12)), skinMat);
  nose.rotation.x = Math.PI * 0.44;
  nose.position.set(0, 0.095, 0.118);
  headGroup.add(nose);

  for (const sx of [-1, 1]) {
    const ear = new THREE.Mesh(track(new THREE.SphereGeometry(0.024, 12, 10)), skinMat);
    ear.scale.set(0.55, 1.15, 0.85);
    ear.position.set(sx * 0.108, 0.102, -0.004);
    headGroup.add(ear);
  }

  // Silver-white combed hair crown & side temples
  const hairTop = new THREE.Mesh(track(new THREE.SphereGeometry(0.123, 20, 16, 0, Math.PI * 2, 0, Math.PI * 0.56)), hairMat);
  hairTop.position.set(0, 0.122, -0.012);
  hairTop.scale.set(0.95, 1.04, 0.98);
  hairTop.rotation.x = -0.22;
  hairTop.castShadow = true;
  headGroup.add(hairTop);

  for (const sx of [-1, 1]) {
    const templeHair = new THREE.Mesh(track(new THREE.BoxGeometry(0.026, 0.075, 0.095)), hairMat);
    templeHair.position.set(sx * 0.102, 0.126, -0.022);
    headGroup.add(templeHair);
  }

  // Distinguished silver mustache
  const mustache = new THREE.Mesh(track(new THREE.BoxGeometry(0.068, 0.018, 0.024)), hairMat);
  mustache.position.set(0, 0.066, 0.106);
  headGroup.add(mustache);

  // Expressive Eyes, Pupils, Eyelids, Brows & Tears
  const eyeGeo = track(new THREE.SphereGeometry(0.017, 12, 10));
  const pupilGeo = track(new THREE.SphereGeometry(0.0085, 10, 8));
  const lidGeo = track(new THREE.BoxGeometry(0.036, 0.016, 0.022));
  const browGeo = track(new THREE.BoxGeometry(0.038, 0.011, 0.016));
  const tearGeo = track(new THREE.SphereGeometry(0.006, 8, 8));

  const leftEye = new THREE.Mesh(eyeGeo, eyeWhiteMat);
  leftEye.position.set(-0.038, 0.116, 0.096);
  headGroup.add(leftEye);
  const rightEye = new THREE.Mesh(eyeGeo, eyeWhiteMat);
  rightEye.position.set(0.038, 0.116, 0.096);
  headGroup.add(rightEye);

  const leftPupil = new THREE.Mesh(pupilGeo, pupilMat);
  leftPupil.position.set(-0.038, 0.116, 0.11);
  headGroup.add(leftPupil);
  const rightPupil = new THREE.Mesh(pupilGeo, pupilMat);
  rightPupil.position.set(0.038, 0.116, 0.11);
  headGroup.add(rightPupil);

  const leftEyelid = new THREE.Mesh(lidGeo, skinMat);
  leftEyelid.position.set(-0.038, 0.132, 0.104);
  headGroup.add(leftEyelid);
  const rightEyelid = new THREE.Mesh(lidGeo, skinMat);
  rightEyelid.position.set(0.038, 0.132, 0.104);
  headGroup.add(rightEyelid);

  const leftBrow = new THREE.Mesh(browGeo, hairMat);
  leftBrow.position.set(-0.039, 0.142, 0.106);
  headGroup.add(leftBrow);
  const rightBrow = new THREE.Mesh(browGeo, hairMat);
  rightBrow.position.set(0.039, 0.142, 0.106);
  headGroup.add(rightBrow);

  const mouthMesh = new THREE.Mesh(track(new THREE.BoxGeometry(0.044, 0.009, 0.014)), track(new THREE.MeshStandardMaterial({
    color: new THREE.Color('#7a443c'),
    roughness: 0.7,
  })));
  mouthMesh.position.set(0, 0.048, 0.101);
  headGroup.add(mouthMesh);

  const leftTear = new THREE.Mesh(tearGeo, tearMat);
  leftTear.position.set(-0.042, 0.095, 0.108);
  headGroup.add(leftTear);
  const rightTear = new THREE.Mesh(tearGeo, tearMat);
  rightTear.position.set(0.042, 0.095, 0.108);
  headGroup.add(rightTear);

  // Thin round gold wire-rimmed spectacles
  const rimGeo = track(new THREE.TorusGeometry(0.028, 0.0032, 10, 24));
  const rimL = new THREE.Mesh(rimGeo, brassMat);
  rimL.position.set(-0.039, 0.115, 0.12);
  headGroup.add(rimL);
  const rimR = new THREE.Mesh(rimGeo, brassMat);
  rimR.position.set(0.039, 0.115, 0.12);
  headGroup.add(rimR);
  const bridge = new THREE.Mesh(track(new THREE.BoxGeometry(0.024, 0.004, 0.004)), brassMat);
  bridge.position.set(0, 0.118, 0.121);
  headGroup.add(bridge);

  for (const sx of [-1, 1]) {
    const temple = new THREE.Mesh(track(new THREE.BoxGeometry(0.0035, 0.004, 0.115)), brassMat);
    temple.position.set(sx * 0.068, 0.116, 0.064);
    headGroup.add(temple);
  }

  return {
    root,
    pelvis,
    spine,
    chest,
    neck,
    headGroup,
    leftHip: leftLeg.hip,
    leftKnee: leftLeg.knee,
    leftFoot: leftLeg.foot,
    rightHip: rightLeg.hip,
    rightKnee: rightLeg.knee,
    rightFoot: rightLeg.foot,
    leftShoulder: leftArm.shoulder,
    leftElbow: leftArm.elbow,
    leftHand: leftArm.hand,
    rightShoulder: rightArm.shoulder,
    rightElbow: rightArm.elbow,
    rightHand: rightArm.hand,
    leftBrow,
    rightBrow,
    leftPupil,
    rightPupil,
    leftEyelid,
    rightEyelid,
    mouthMesh,
    leftTear,
    rightTear,
  };
}

export function resetEliasPose(rig: MrEliasRig): void {
  rig.pelvis.position.set(0, 0.90, 0);
  rig.pelvis.rotation.set(0, 0, 0);
  rig.spine.rotation.set(0.06, 0, 0); // subtle elderly stoop
  rig.chest.rotation.set(0.04, 0, 0);
  rig.neck.rotation.set(0, 0, 0);
  rig.headGroup.rotation.set(0, 0, 0);
  rig.leftHip.rotation.set(0, 0, 0);
  rig.leftKnee.rotation.set(0, 0, 0);
  rig.leftFoot.rotation.set(0, 0, 0);
  rig.rightHip.rotation.set(0, 0, 0);
  rig.rightKnee.rotation.set(0, 0, 0);
  rig.rightFoot.rotation.set(0, 0, 0);
  rig.leftShoulder.rotation.set(0.05, 0, 0.06);
  rig.leftElbow.rotation.set(-0.22, 0, 0);
  rig.leftHand.rotation.set(0, 0, 0);
  rig.rightShoulder.rotation.set(0.05, 0, -0.06);
  rig.rightElbow.rotation.set(-0.22, 0, 0);
  rig.rightHand.rotation.set(0, 0, 0);
}

export function applyEliasWalkCycle(rig: MrEliasRig, phase: number, stride = 1): void {
  const s = Math.sin(phase);
  const c = Math.cos(phase);
  const amp = THREE.MathUtils.clamp(stride, 0, 1.15);

  rig.leftHip.rotation.x = s * 0.34 * amp;
  rig.rightHip.rotation.x = -s * 0.34 * amp;
  rig.leftKnee.rotation.x = Math.max(0, -c) * 0.42 * amp;
  rig.rightKnee.rotation.x = Math.max(0, c) * 0.42 * amp;

  rig.pelvis.position.y = 0.90 + Math.abs(s) * 0.018 * amp;
  rig.pelvis.rotation.y = -s * 0.05 * amp;
  rig.chest.rotation.y = s * 0.07 * amp;

  rig.leftShoulder.rotation.x = -s * 0.25 * amp;
  rig.rightShoulder.rotation.x = s * 0.25 * amp;
  rig.leftElbow.rotation.x = -0.26 - Math.max(0, s) * 0.14 * amp;
  rig.rightElbow.rotation.x = -0.26 - Math.max(0, -s) * 0.14 * amp;
}

/**
 * Smoothly blends Mr. Elias from standing (kneel = 0) down onto one knee (kneel = 1)
 * to meet Pip at eye level.
 */
export function applyEliasKneelPose(rig: MrEliasRig, kneelAmount: number): void {
  const k = THREE.MathUtils.clamp(kneelAmount, 0, 1);
  rig.pelvis.position.y = THREE.MathUtils.lerp(0.90, 0.46, k);
  rig.spine.rotation.x = THREE.MathUtils.lerp(0.06, 0.30, k);
  rig.chest.rotation.x = THREE.MathUtils.lerp(0.04, 0.16, k);

  // Left leg planted forward, bent 90 deg
  rig.leftHip.rotation.x = THREE.MathUtils.lerp(0, -1.35, k);
  rig.leftKnee.rotation.x = THREE.MathUtils.lerp(0, 1.38, k);
  rig.leftFoot.rotation.x = THREE.MathUtils.lerp(0, -0.05, k);

  // Right knee resting toward the floor
  rig.rightHip.rotation.x = THREE.MathUtils.lerp(0, 0.26, k);
  rig.rightKnee.rotation.x = THREE.MathUtils.lerp(0, 1.48, k);
  rig.rightFoot.rotation.x = THREE.MathUtils.lerp(0, -0.95, k);
}

export function applyEliasFace(rig: MrEliasRig, state: EliasFaceState): void {
  const gx = THREE.MathUtils.clamp(state.gazeX, -1, 1) * 0.008;
  const gy = THREE.MathUtils.clamp(state.gazeY, -1, 1) * 0.006;
  rig.leftPupil.position.set(-0.038 + gx, 0.116 + gy, 0.11);
  rig.rightPupil.position.set(0.038 + gx, 0.116 + gy, 0.11);

  const lidDrop = THREE.MathUtils.clamp(state.blink, 0, 1) * 0.017;
  rig.leftEyelid.position.y = 0.132 - lidDrop;
  rig.rightEyelid.position.y = 0.132 - lidDrop;

  // Brow angles by emotion
  if (state.mood === 'weary' || state.mood === 'emotional') {
    rig.leftBrow.rotation.z = 0.22;
    rig.rightBrow.rotation.z = -0.22;
    rig.leftBrow.position.y = 0.144;
    rig.rightBrow.position.y = 0.144;
  } else if (state.mood === 'skeptical' || state.mood === 'focused') {
    rig.leftBrow.rotation.z = -0.14;
    rig.rightBrow.rotation.z = 0.14;
    rig.leftBrow.position.y = 0.139;
    rig.rightBrow.position.y = 0.139;
  } else if (state.mood === 'amazed' || state.mood === 'curious') {
    rig.leftBrow.rotation.z = 0.08;
    rig.rightBrow.rotation.z = -0.08;
    rig.leftBrow.position.y = 0.148;
    rig.rightBrow.position.y = 0.148;
  } else {
    rig.leftBrow.rotation.z = 0.04;
    rig.rightBrow.rotation.z = -0.04;
    rig.leftBrow.position.y = 0.143;
    rig.rightBrow.position.y = 0.143;
  }

  // Mouth nuance
  if (state.mood === 'amazed' || state.mood === 'emotional') {
    rig.mouthMesh.scale.set(0.92, 1.55, 1);
  } else if (state.mood === 'peaceful') {
    rig.mouthMesh.scale.set(1.18, 0.9, 1);
  } else {
    rig.mouthMesh.scale.set(1, 1, 1);
  }

  // Subtle glistening tears
  const tearOpacity = THREE.MathUtils.clamp(state.tears, 0, 1) * 0.92;
  const tearMat = rig.leftTear.material as THREE.MeshStandardMaterial;
  tearMat.opacity = tearOpacity;
  rig.leftTear.visible = tearOpacity > 0.02;
  rig.rightTear.visible = tearOpacity > 0.02;
}
