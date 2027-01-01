import * as THREE from 'three';

export type TrackResourceFn = <T extends THREE.BufferGeometry | THREE.Material | THREE.Texture>(resource: T) => T;

export type MayaExpression =
  | 'curious'
  | 'happy'
  | 'surprised'
  | 'scared'
  | 'determined'
  | 'warm-smile'
  | 'dizzy';

export type BoltMood =
  | 'curious'
  | 'happy'
  | 'shocked'
  | 'worried'
  | 'determined'
  | 'scan'
  | 'dizzy';

export type DinoPowerState = 'dormant' | 'malfunction' | 'calmed';

export interface MayaRig {
  root: THREE.Group;
  hips: THREE.Group;
  spine: THREE.Group;
  neck: THREE.Group;
  head: THREE.Group;
  shoulderL: THREE.Group;
  elbowL: THREE.Group;
  handL: THREE.Group;
  shoulderR: THREE.Group;
  elbowR: THREE.Group;
  handR: THREE.Group;
  hipL: THREE.Group;
  kneeL: THREE.Group;
  footL: THREE.Group;
  hipR: THREE.Group;
  kneeR: THREE.Group;
  footR: THREE.Group;
  browL: THREE.Mesh;
  browR: THREE.Mesh;
  pupilL: THREE.Mesh;
  pupilR: THREE.Mesh;
  eyelidL: THREE.Mesh;
  eyelidR: THREE.Mesh;
  mouth: THREE.Mesh;
  backpack: THREE.Group;
}

export interface BoltRig {
  root: THREE.Group;
  body: THREE.Group;
  neck: THREE.Group;
  head: THREE.Group;
  antenna: THREE.Group;
  shoulderL: THREE.Group;
  elbowL: THREE.Group;
  clawL: THREE.Group;
  shoulderR: THREE.Group;
  elbowR: THREE.Group;
  clawR: THREE.Group;
  hipL: THREE.Group;
  kneeL: THREE.Group;
  hipR: THREE.Group;
  kneeR: THREE.Group;
  eyeL: THREE.Mesh;
  eyeR: THREE.Mesh;
  eyeMat: THREE.MeshStandardMaterial;
  chestCoreMat: THREE.MeshStandardMaterial;
  scanCone: THREE.Mesh;
  scanConeMat: THREE.MeshBasicMaterial;
  smallWrench: THREE.Group;
  toolAnchor: THREE.Group;
}

export interface MechanicalDinosaurRig {
  root: THREE.Group;
  pelvis: THREE.Group;
  torso: THREE.Group;
  neckBase: THREE.Group;
  neckMid: THREE.Group;
  head: THREE.Group;
  jaw: THREE.Group;
  eyelidL: THREE.Mesh;
  eyelidR: THREE.Mesh;
  eyeMat: THREE.MeshStandardMaterial;
  chestCoreMat: THREE.MeshStandardMaterial;
  conduitMat: THREE.MeshStandardMaterial;
  armL: THREE.Group;
  armR: THREE.Group;
  hipL: THREE.Group;
  kneeL: THREE.Group;
  ankleL: THREE.Group;
  hipR: THREE.Group;
  kneeR: THREE.Group;
  ankleR: THREE.Group;
  tailSegments: THREE.Group[];
  spineGears: THREE.Mesh[];
  chestSparkLight: THREE.PointLight;
  nostrilAnchor: THREE.Object3D;
  climbAnchorFlank: THREE.Object3D;
  snoutTipAnchor: THREE.Object3D;
}

function createCanvasFabricTexture(
  baseHex: string,
  accentHex: string,
  stripeAlpha = 0.08,
  track: TrackResourceFn,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 128, 128);
  ctx.fillStyle = accentHex;
  ctx.globalAlpha = stripeAlpha;
  for (let i = 0; i < 128; i += 4) {
    ctx.fillRect(i, 0, 1, 128);
    ctx.fillRect(0, i, 128, 1);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  return track(tex);
}

function createMetalPanelTexture(
  baseHex: string,
  rivetHex: string,
  stripeHex: string,
  track: TrackResourceFn,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);

  // Subtle brushed horizontal grain
  ctx.fillStyle = '#ffffff';
  for (let y = 0; y < 256; y += 2) {
    ctx.globalAlpha = 0.025 + ((y * 17) % 5) * 0.008;
    ctx.fillRect(0, y, 256, 1);
  }
  // Panel seam border
  ctx.globalAlpha = 0.42;
  ctx.strokeStyle = stripeHex;
  ctx.lineWidth = 4;
  ctx.strokeRect(8, 8, 240, 240);

  // Corner rivets
  ctx.globalAlpha = 0.7;
  ctx.fillStyle = rivetHex;
  const corners = [
    [22, 22],
    [234, 22],
    [22, 234],
    [234, 234],
    [128, 22],
    [128, 234],
  ];
  for (const [cx, cy] of corners) {
    ctx.beginPath();
    ctx.arc(cx, cy, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return track(tex);
}

// =============================================================================
// 1. LOCKED CHARACTER ASSET: MAYA (10-year-old girl, ~1.34m tall)
// =============================================================================
export function createMayaRig(track: TrackResourceFn): MayaRig {
  const root = new THREE.Group();
  root.name = 'Maya_LockedAsset';

  const jacketTex = createCanvasFabricTexture('#c82a2a', '#7a1212', 0.14, track);
  const pantsTex = createCanvasFabricTexture('#232c3d', '#0f1623', 0.16, track);

  const skinMat = track(
    new THREE.MeshStandardMaterial({
      color: '#dfa886',
      roughness: 0.68,
      metalness: 0.02,
    }),
  );
  const cheekMat = track(
    new THREE.MeshStandardMaterial({
      color: '#d98a7c',
      roughness: 0.75,
      metalness: 0.0,
    }),
  );
  const hairMat = track(
    new THREE.MeshStandardMaterial({
      color: '#1b1716',
      roughness: 0.56,
      metalness: 0.08,
    }),
  );
  const jacketMat = track(
    new THREE.MeshStandardMaterial({
      map: jacketTex,
      color: '#d42f2f',
      roughness: 0.76,
      metalness: 0.04,
    }),
  );
  const jacketTrimMat = track(
    new THREE.MeshStandardMaterial({
      color: '#222630',
      roughness: 0.72,
      metalness: 0.12,
    }),
  );
  const shirtMat = track(
    new THREE.MeshStandardMaterial({
      color: '#f4efe6',
      roughness: 0.85,
      metalness: 0.0,
    }),
  );
  const pantsMat = track(
    new THREE.MeshStandardMaterial({
      map: pantsTex,
      color: '#263144',
      roughness: 0.86,
      metalness: 0.02,
    }),
  );
  const sneakerUpperMat = track(
    new THREE.MeshStandardMaterial({
      color: '#b82424',
      roughness: 0.62,
      metalness: 0.05,
    }),
  );
  const sneakerSoleMat = track(
    new THREE.MeshStandardMaterial({
      color: '#ece8df',
      roughness: 0.72,
      metalness: 0.02,
    }),
  );
  const backpackMainMat = track(
    new THREE.MeshStandardMaterial({
      color: '#2b7d89',
      roughness: 0.8,
      metalness: 0.05,
    }),
  );
  const backpackTrimMat = track(
    new THREE.MeshStandardMaterial({
      color: '#c89b6e',
      roughness: 0.74,
      metalness: 0.06,
    }),
  );
  const eyeWhiteMat = track(
    new THREE.MeshStandardMaterial({
      color: '#f8fafc',
      roughness: 0.25,
      metalness: 0.0,
    }),
  );
  const pupilMat = track(
    new THREE.MeshStandardMaterial({
      color: '#1b1411',
      roughness: 0.16,
      metalness: 0.08,
    }),
  );
  const mouthMat = track(
    new THREE.MeshStandardMaterial({
      color: '#8f3b39',
      roughness: 0.65,
      metalness: 0.0,
    }),
  );

  // Hips anchored at Y = 0.64 so standing feet rest flush at Y = 0.00
  const hips = new THREE.Group();
  hips.position.set(0, 0.64, 0);
  root.add(hips);

  const pelvisMesh = new THREE.Mesh(track(new THREE.CylinderGeometry(0.115, 0.125, 0.12, 14)), pantsMat);
  pelvisMesh.position.y = -0.02;
  pelvisMesh.castShadow = true;
  hips.add(pelvisMesh);

  // Spine & Red Zip Jacket Torso
  const spine = new THREE.Group();
  spine.position.set(0, 0.04, 0);
  hips.add(spine);

  const torsoGeo = track(new THREE.CylinderGeometry(0.134, 0.138, 0.39, 16));
  const torsoMesh = new THREE.Mesh(torsoGeo, jacketMat);
  torsoMesh.position.y = 0.165;
  torsoMesh.scale.set(1.06, 1, 0.82);
  torsoMesh.castShadow = true;
  spine.add(torsoMesh);

  const jacketHem = new THREE.Mesh(track(new THREE.CylinderGeometry(0.142, 0.146, 0.042, 16)), jacketTrimMat);
  jacketHem.position.y = -0.025;
  jacketHem.scale.set(1.06, 1, 0.82);
  spine.add(jacketHem);

  // Jacket collar, center zipper placket & pockets
  const collar = new THREE.Mesh(track(new THREE.TorusGeometry(0.088, 0.026, 10, 18)), jacketMat);
  collar.rotation.x = Math.PI / 2;
  collar.position.set(0, 0.35, 0.005);
  spine.add(collar);

  const innerShirt = new THREE.Mesh(track(new THREE.BoxGeometry(0.055, 0.28, 0.025)), shirtMat);
  innerShirt.position.set(0, 0.19, 0.095);
  spine.add(innerShirt);

  const zipperStrip = new THREE.Mesh(track(new THREE.BoxGeometry(0.016, 0.31, 0.028)), jacketTrimMat);
  zipperStrip.position.set(0, 0.18, 0.099);
  spine.add(zipperStrip);

  for (const side of [-1, 1]) {
    const pocket = new THREE.Mesh(track(new THREE.BoxGeometry(0.072, 0.068, 0.018)), jacketMat);
    pocket.position.set(side * 0.068, 0.09, 0.096);
    spine.add(pocket);
    const hemBand = new THREE.Mesh(track(new THREE.BoxGeometry(0.076, 0.014, 0.02)), jacketTrimMat);
    hemBand.position.set(side * 0.068, 0.125, 0.098);
    spine.add(hemBand);
  }

  // Small School Backpack (teal + tan pocket & straps)
  const backpack = new THREE.Group();
  backpack.position.set(0, 0.2, -0.11);
  spine.add(backpack);

  const packBody = new THREE.Mesh(track(new THREE.BoxGeometry(0.21, 0.25, 0.11)), backpackMainMat);
  packBody.castShadow = true;
  backpack.add(packBody);

  const packTop = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.055, 0.055, 0.21, 12)),
    backpackMainMat,
  );
  packTop.rotation.z = Math.PI / 2;
  packTop.position.y = 0.125;
  backpack.add(packTop);

  const packPocket = new THREE.Mesh(track(new THREE.BoxGeometry(0.16, 0.11, 0.04)), backpackTrimMat);
  packPocket.position.set(0, -0.05, -0.068);
  backpack.add(packPocket);

  for (const side of [-1, 1]) {
    const strap = new THREE.Mesh(track(new THREE.BoxGeometry(0.028, 0.27, 0.18)), backpackTrimMat);
    strap.position.set(side * 0.095, 0.01, 0.085);
    backpack.add(strap);
  }

  // Neck & Head
  const neck = new THREE.Group();
  neck.position.set(0, 0.36, 0);
  spine.add(neck);

  const neckMesh = new THREE.Mesh(track(new THREE.CylinderGeometry(0.044, 0.05, 0.08, 12)), skinMat);
  neckMesh.position.y = 0.03;
  neck.add(neckMesh);

  const head = new THREE.Group();
  head.position.set(0, 0.145, 0.01);
  neck.add(head);

  const cranium = new THREE.Mesh(track(new THREE.SphereGeometry(0.122, 20, 18)), skinMat);
  cranium.scale.set(0.96, 1.04, 0.98);
  cranium.castShadow = true;
  head.add(cranium);

  // Ears
  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(track(new THREE.SphereGeometry(0.024, 10, 10)), skinMat);
    ear.position.set(side * 0.115, -0.005, -0.005);
    ear.scale.set(0.55, 1.05, 0.8);
    head.add(ear);
  }

  // Nose + soft rosy cheeks
  const nose = new THREE.Mesh(track(new THREE.SphereGeometry(0.017, 10, 10)), skinMat);
  nose.position.set(0, -0.012, 0.121);
  nose.scale.set(0.9, 0.85, 1.15);
  head.add(nose);

  for (const side of [-1, 1]) {
    const cheek = new THREE.Mesh(track(new THREE.SphereGeometry(0.022, 10, 10)), cheekMat);
    cheek.position.set(side * 0.058, -0.026, 0.098);
    cheek.scale.set(1.2, 0.65, 0.35);
    head.add(cheek);
  }

  // Short dark layered bob hair (covers back and sides cleanly, leaving face 100% open!)
  const hairCap = new THREE.Mesh(
    track(new THREE.SphereGeometry(0.13, 20, 16, 0, Math.PI * 2, 0, Math.PI * 0.52)),
    hairMat,
  );
  hairCap.position.set(0, 0.014, -0.01);
  hairCap.rotation.x = -0.22;
  hairCap.castShadow = true;
  head.add(hairCap);

  // Back bob curtain centered at -Z (theta = Math.PI): spans [0.54*PI .. 1.46*PI] strictly behind ears
  const hairBack = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.125, 0.132, 0.16, 16, 1, false, Math.PI * 0.54, Math.PI * 0.92)),
    hairMat,
  );
  hairBack.position.set(0, -0.042, -0.012);
  head.add(hairBack);

  // Side bob locks neatly framing behind ears
  for (const side of [-1, 1]) {
    const sideLock = new THREE.Mesh(track(new THREE.CapsuleGeometry(0.028, 0.09, 6, 10)), hairMat);
    sideLock.position.set(side * 0.106, -0.032, -0.018);
    sideLock.rotation.z = side * 0.1;
    head.add(sideLock);
  }

  // Swept front bangs sitting neatly high above eyebrows
  const bangsL = new THREE.Mesh(track(new THREE.SphereGeometry(0.056, 12, 10)), hairMat);
  bangsL.position.set(-0.044, 0.095, 0.072);
  bangsL.scale.set(1.18, 0.44, 0.65);
  bangsL.rotation.z = 0.2;
  head.add(bangsL);

  const bangsR = new THREE.Mesh(track(new THREE.SphereGeometry(0.052, 12, 10)), hairMat);
  bangsR.position.set(0.048, 0.098, 0.072);
  bangsR.scale.set(1.08, 0.42, 0.62);
  bangsR.rotation.z = -0.24;
  head.add(bangsR);

  // Expressive Eyes, Pupils, Eyelids & Brows
  const eyeGeo = track(new THREE.SphereGeometry(0.023, 12, 12));
  const pupilGeo = track(new THREE.SphereGeometry(0.013, 10, 10));
  const lidGeo = track(new THREE.SphereGeometry(0.025, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.55));
  const browGeo = track(new THREE.BoxGeometry(0.042, 0.009, 0.012));

  const eyeL = new THREE.Mesh(eyeGeo, eyeWhiteMat);
  eyeL.position.set(-0.043, 0.014, 0.104);
  eyeL.scale.set(1.05, 1.12, 0.62);
  head.add(eyeL);

  const eyeR = new THREE.Mesh(eyeGeo, eyeWhiteMat);
  eyeR.position.set(0.043, 0.014, 0.104);
  eyeR.scale.set(1.05, 1.12, 0.62);
  head.add(eyeR);

  const pupilL = new THREE.Mesh(pupilGeo, pupilMat);
  pupilL.position.set(-0.043, 0.014, 0.116);
  head.add(pupilL);

  const pupilR = new THREE.Mesh(pupilGeo, pupilMat);
  pupilR.position.set(0.043, 0.014, 0.116);
  head.add(pupilR);

  // Tiny specular catchlight inside eyes for life
  const catchGeo = track(new THREE.SphereGeometry(0.004, 6, 6));
  const catchMat = track(new THREE.MeshBasicMaterial({ color: '#ffffff' }));
  for (const px of [-0.039, 0.047]) {
    const catchDot = new THREE.Mesh(catchGeo, catchMat);
    catchDot.position.set(px, 0.02, 0.127);
    head.add(catchDot);
  }

  const eyelidL = new THREE.Mesh(lidGeo, skinMat);
  eyelidL.position.set(-0.043, 0.018, 0.105);
  eyelidL.scale.set(1.08, 1.05, 0.7);
  eyelidL.rotation.x = -0.75;
  head.add(eyelidL);

  const eyelidR = new THREE.Mesh(lidGeo, skinMat);
  eyelidR.position.set(0.043, 0.018, 0.105);
  eyelidR.scale.set(1.08, 1.05, 0.7);
  eyelidR.rotation.x = -0.75;
  head.add(eyelidR);

  const browL = new THREE.Mesh(browGeo, hairMat);
  browL.position.set(-0.044, 0.052, 0.112);
  head.add(browL);

  const browR = new THREE.Mesh(browGeo, hairMat);
  browR.position.set(0.044, 0.052, 0.112);
  head.add(browR);

  const mouth = new THREE.Mesh(track(new THREE.TorusGeometry(0.022, 0.0055, 8, 14, Math.PI)), mouthMat);
  mouth.position.set(0, -0.048, 0.108);
  mouth.rotation.z = Math.PI;
  head.add(mouth);

  // Arms (Red Jacket sleeves + hands)
  const buildArm = (side: -1 | 1) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.165, 0.305, 0);
    spine.add(shoulder);

    const upperArm = new THREE.Mesh(track(new THREE.CapsuleGeometry(0.038, 0.17, 8, 12)), jacketMat);
    upperArm.position.y = -0.105;
    upperArm.castShadow = true;
    shoulder.add(upperArm);

    const elbow = new THREE.Group();
    elbow.position.set(0, -0.21, 0);
    shoulder.add(elbow);

    const forearm = new THREE.Mesh(track(new THREE.CapsuleGeometry(0.033, 0.15, 8, 12)), jacketMat);
    forearm.position.y = -0.095;
    forearm.castShadow = true;
    elbow.add(forearm);

    const cuff = new THREE.Mesh(track(new THREE.CylinderGeometry(0.036, 0.034, 0.026, 12)), jacketTrimMat);
    cuff.position.y = -0.175;
    elbow.add(cuff);

    const hand = new THREE.Group();
    hand.position.set(0, -0.205, 0);
    elbow.add(hand);

    const palm = new THREE.Mesh(track(new THREE.SphereGeometry(0.032, 10, 10)), skinMat);
    palm.scale.set(0.85, 1.05, 0.72);
    hand.add(palm);

    const finger = new THREE.Mesh(track(new THREE.CapsuleGeometry(0.008, 0.036, 6, 8)), skinMat);
    finger.position.set(0, -0.032, 0.012);
    hand.add(finger);

    return { shoulder, elbow, hand };
  };

  const leftArm = buildArm(-1);
  const rightArm = buildArm(1);

  // Legs (Dark trousers + White-soled sneakers grounded at Y = 0)
  const buildLeg = (side: -1 | 1) => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.072, -0.04, 0);
    hips.add(hip);

    const thigh = new THREE.Mesh(track(new THREE.CapsuleGeometry(0.052, 0.21, 8, 12)), pantsMat);
    thigh.position.y = -0.14;
    thigh.castShadow = true;
    hip.add(thigh);

    const knee = new THREE.Group();
    knee.position.set(0, -0.29, 0);
    hip.add(knee);

    const kneeCap = new THREE.Mesh(track(new THREE.SphereGeometry(0.052, 10, 10)), pantsMat);
    knee.add(kneeCap);

    const shin = new THREE.Mesh(track(new THREE.CapsuleGeometry(0.045, 0.21, 8, 12)), pantsMat);
    shin.position.y = -0.135;
    shin.castShadow = true;
    knee.add(shin);

    const foot = new THREE.Group();
    foot.position.set(0, -0.275, 0.01);
    knee.add(foot);

    const sole = new THREE.Mesh(track(new THREE.BoxGeometry(0.088, 0.032, 0.175)), sneakerSoleMat);
    sole.position.set(0, -0.019, 0.035);
    sole.castShadow = true;
    foot.add(sole);

    const upper = new THREE.Mesh(track(new THREE.BoxGeometry(0.082, 0.052, 0.155)), sneakerUpperMat);
    upper.position.set(0, 0.016, 0.028);
    upper.castShadow = true;
    foot.add(upper);

    const toeCap = new THREE.Mesh(track(new THREE.SphereGeometry(0.042, 10, 10)), sneakerSoleMat);
    toeCap.position.set(0, 0.005, 0.105);
    toeCap.scale.set(0.96, 0.72, 0.78);
    foot.add(toeCap);

    return { hip, knee, foot };
  };

  const leftLeg = buildLeg(-1);
  const rightLeg = buildLeg(1);

  return {
    root,
    hips,
    spine,
    neck,
    head,
    shoulderL: leftArm.shoulder,
    elbowL: leftArm.elbow,
    handL: leftArm.hand,
    shoulderR: rightArm.shoulder,
    elbowR: rightArm.elbow,
    handR: rightArm.hand,
    hipL: leftLeg.hip,
    kneeL: leftLeg.knee,
    footL: leftLeg.foot,
    hipR: rightLeg.hip,
    kneeR: rightLeg.knee,
    footR: rightLeg.foot,
    browL,
    browR,
    pupilL,
    pupilR,
    eyelidL,
    eyelidR,
    mouth,
    backpack,
  };
}

export function resetMayaPose(maya: MayaRig): void {
  maya.root.rotation.set(0, 0, 0);
  maya.hips.position.set(0, 0.64, 0);
  maya.hips.rotation.set(0, 0, 0);
  maya.spine.rotation.set(0, 0, 0);
  maya.neck.rotation.set(0, 0, 0);
  maya.head.rotation.set(0, 0, 0);
  maya.shoulderL.rotation.set(0, 0, 0.08);
  maya.elbowL.rotation.set(-0.14, 0, 0);
  maya.handL.rotation.set(0, 0, 0);
  maya.shoulderR.rotation.set(0, 0, -0.08);
  maya.elbowR.rotation.set(-0.14, 0, 0);
  maya.handR.rotation.set(0, 0, 0);
  maya.hipL.rotation.set(0, 0, 0);
  maya.kneeL.rotation.set(0, 0, 0);
  maya.footL.rotation.set(0, 0, 0);
  maya.hipR.rotation.set(0, 0, 0);
  maya.kneeR.rotation.set(0, 0, 0);
  maya.footR.rotation.set(0, 0, 0);
}

/**
 * Grounded walk/run cycle coupled directly to traveled phase so sneakers plant cleanly without sliding.
 */
export function applyMayaLocomotion(
  maya: MayaRig,
  phase: number,
  strideAmp: number,
  isRunning = false,
): void {
  const s = Math.sin(phase);
  const c = Math.cos(phase);
  const legSwing = (isRunning ? 0.88 : 0.56) * strideAmp;
  const kneeBendBase = isRunning ? 0.28 : 0.06;

  maya.hipL.rotation.x = s * legSwing;
  maya.hipR.rotation.x = -s * legSwing;
  maya.kneeL.rotation.x = Math.max(0, -c * (isRunning ? 1.08 : 0.62) * strideAmp + kneeBendBase * strideAmp);
  maya.kneeR.rotation.x = Math.max(0, c * (isRunning ? 1.08 : 0.62) * strideAmp + kneeBendBase * strideAmp);
  maya.footL.rotation.x = -maya.hipL.rotation.x * 0.45 - maya.kneeL.rotation.x * 0.3;
  maya.footR.rotation.x = -maya.hipR.rotation.x * 0.45 - maya.kneeR.rotation.x * 0.3;

  const armSwing = (isRunning ? 0.96 : 0.48) * strideAmp;
  maya.shoulderL.rotation.x = -s * armSwing;
  maya.shoulderR.rotation.x = s * armSwing;
  maya.elbowL.rotation.x = -(isRunning ? 1.15 : 0.28) * strideAmp - Math.max(0, -s) * 0.28 * strideAmp;
  maya.elbowR.rotation.x = -(isRunning ? 1.15 : 0.28) * strideAmp - Math.max(0, s) * 0.28 * strideAmp;

  const bounce = Math.abs(Math.cos(phase)) * (isRunning ? 0.065 : 0.026) * strideAmp;
  maya.hips.position.y = 0.64 - (isRunning ? 0.045 : 0.014) * strideAmp + bounce;
  maya.hips.rotation.y = s * 0.09 * strideAmp;
  maya.hips.rotation.z = -s * 0.045 * strideAmp;
  maya.spine.rotation.x = (isRunning ? 0.24 : 0.06) * strideAmp;
  maya.spine.rotation.y = -s * 0.11 * strideAmp;
}

export function applyMayaExpression(
  maya: MayaRig,
  expr: MayaExpression,
  timeSec: number,
  lookX = 0,
  lookY = 0,
  talking = false,
): void {
  const blinkCycle = timeSec % 4.1;
  const blink = blinkCycle > 3.92 ? Math.sin(((blinkCycle - 3.92) / 0.18) * Math.PI) : 0;

  maya.pupilL.position.set(-0.043 + lookX * 0.008, 0.014 + lookY * 0.007, 0.116);
  maya.pupilR.position.set(0.043 + lookX * 0.008, 0.014 + lookY * 0.007, 0.116);

  // Defaults
  let lidPitch = -0.78 + blink * 0.85;
  let browLY = 0.052;
  let browRY = 0.052;
  let browLZ = 0;
  let browRZ = 0;
  let mouthRotZ = Math.PI;
  let mouthScaleY = 0.72;
  let mouthScaleX = 1.0;

  switch (expr) {
    case 'curious':
      browLY = 0.058;
      browRY = 0.053;
      browLZ = -0.14;
      browRZ = 0.08;
      mouthScaleY = 0.45;
      mouthScaleX = 0.8;
      break;
    case 'happy':
    case 'warm-smile':
      browLY = 0.058;
      browRY = 0.058;
      mouthScaleY = 1.05;
      mouthScaleX = 1.15;
      break;
    case 'surprised':
      lidPitch = -1.02 + blink * 0.6;
      browLY = 0.066;
      browRY = 0.066;
      mouthRotZ = 0;
      mouthScaleX = 0.78;
      mouthScaleY = 1.35;
      break;
    case 'scared':
      lidPitch = -1.04 + blink * 0.5;
      browLY = 0.062;
      browRY = 0.062;
      browLZ = 0.24;
      browRZ = -0.24;
      mouthRotZ = 0;
      mouthScaleX = 1.05;
      mouthScaleY = 1.18;
      break;
    case 'determined':
      lidPitch = -0.58 + blink * 0.65;
      browLY = 0.048;
      browRY = 0.048;
      browLZ = -0.22;
      browRZ = 0.22;
      mouthScaleY = 0.52;
      break;
    case 'dizzy':
      lidPitch = -0.35;
      browLY = 0.056;
      browRY = 0.046;
      browLZ = 0.2;
      browRZ = 0.2;
      mouthRotZ = 0;
      mouthScaleX = 0.75;
      mouthScaleY = 0.85;
      break;
  }

  if (talking) {
    const talkPulse = 0.5 + 0.5 * Math.sin(timeSec * 19.5);
    mouthScaleY = 0.65 + talkPulse * 0.65;
    mouthScaleX = 0.92 + (1 - talkPulse) * 0.16;
  }

  maya.eyelidL.rotation.x = lidPitch;
  maya.eyelidR.rotation.x = lidPitch;
  maya.browL.position.y = browLY;
  maya.browR.position.y = browRY;
  maya.browL.rotation.z = browLZ;
  maya.browR.rotation.z = browRZ;
  maya.mouth.rotation.z = mouthRotZ;
  maya.mouth.scale.set(mouthScaleX, mouthScaleY, 1);
}

// =============================================================================
// 2. LOCKED CHARACTER ASSET: BOLT (Museum Maintenance Robot, ~0.70m tall)
// =============================================================================
export function createBoltRig(track: TrackResourceFn): BoltRig {
  const root = new THREE.Group();
  root.name = 'BoltRobot_LockedAsset';

  const yellowTex = createMetalPanelTexture('#e2a614', '#4b3b12', '#9c6e0a', track);

  const yellowChassisMat = track(
    new THREE.MeshStandardMaterial({
      map: yellowTex,
      color: '#ebb01e',
      roughness: 0.42,
      metalness: 0.36,
    }),
  );
  const darkMetalMat = track(
    new THREE.MeshStandardMaterial({
      color: '#1e2836',
      roughness: 0.44,
      metalness: 0.78,
    }),
  );
  const steelJointMat = track(
    new THREE.MeshStandardMaterial({
      color: '#6b7788',
      roughness: 0.34,
      metalness: 0.86,
    }),
  );
  const visorMat = track(
    new THREE.MeshStandardMaterial({
      color: '#09111c',
      roughness: 0.14,
      metalness: 0.32,
    }),
  );
  // Controlled emissive intensity (<= 1.25) so blue LED eyes read bright & expressive with ZERO bloom washout
  const eyeMat = track(
    new THREE.MeshStandardMaterial({
      color: '#5ed8ff',
      emissive: '#22b8f0',
      emissiveIntensity: 1.15,
      roughness: 0.18,
      metalness: 0.05,
    }),
  );
  const chestCoreMat = track(
    new THREE.MeshStandardMaterial({
      color: '#7dd3fc',
      emissive: '#0ea5e9',
      emissiveIntensity: 0.9,
      roughness: 0.25,
      metalness: 0.1,
    }),
  );

  // Body pivoted at Y = 0.28 so rubberized feet sit cleanly at Y = 0.00
  const body = new THREE.Group();
  body.position.set(0, 0.28, 0);
  root.add(body);

  // Compact yellow & dark metallic torso
  const torsoMain = new THREE.Mesh(track(new THREE.BoxGeometry(0.28, 0.24, 0.22)), yellowChassisMat);
  torsoMain.position.y = 0.12;
  torsoMain.castShadow = true;
  body.add(torsoMain);

  const lowerBumper = new THREE.Mesh(track(new THREE.BoxGeometry(0.3, 0.055, 0.24)), darkMetalMat);
  lowerBumper.position.y = 0.025;
  body.add(lowerBumper);

  const topCollarPlate = new THREE.Mesh(track(new THREE.BoxGeometry(0.24, 0.032, 0.19)), darkMetalMat);
  topCollarPlate.position.y = 0.25;
  body.add(topCollarPlate);

  // Front chest badge & controlled blue status core
  const chestBezel = new THREE.Mesh(track(new THREE.CylinderGeometry(0.052, 0.056, 0.024, 18)), darkMetalMat);
  chestBezel.rotation.x = Math.PI / 2;
  chestBezel.position.set(0, 0.14, 0.112);
  body.add(chestBezel);

  const chestCore = new THREE.Mesh(track(new THREE.CylinderGeometry(0.036, 0.036, 0.028, 18)), chestCoreMat);
  chestCore.rotation.x = Math.PI / 2;
  chestCore.position.set(0, 0.14, 0.116);
  body.add(chestCore);

  // Museum maintenance yellow/black hazard trim band at waist
  const waistStripe = new THREE.Mesh(track(new THREE.BoxGeometry(0.286, 0.026, 0.226)), darkMetalMat);
  waistStripe.position.y = 0.068;
  body.add(waistStripe);

  // Back tool pack
  const backPack = new THREE.Mesh(track(new THREE.BoxGeometry(0.2, 0.16, 0.075)), darkMetalMat);
  backPack.position.set(0, 0.14, -0.14);
  body.add(backPack);

  // Articulated Neck + Rounded Rectangular Head
  const neck = new THREE.Group();
  neck.position.set(0, 0.265, 0);
  body.add(neck);

  const neckCylinder = new THREE.Mesh(track(new THREE.CylinderGeometry(0.042, 0.05, 0.065, 12)), steelJointMat);
  neckCylinder.position.y = 0.03;
  neck.add(neckCylinder);

  const head = new THREE.Group();
  head.position.set(0, 0.155, 0);
  neck.add(head);

  // Rounded rectangular head housing (composite shell + beveled dark side pods)
  const headShell = new THREE.Mesh(track(new THREE.BoxGeometry(0.32, 0.21, 0.22)), yellowChassisMat);
  headShell.castShadow = true;
  head.add(headShell);

  for (const side of [-1, 1]) {
    const earPod = new THREE.Mesh(track(new THREE.CylinderGeometry(0.052, 0.052, 0.035, 14)), darkMetalMat);
    earPod.rotation.z = Math.PI / 2;
    earPod.position.set(side * 0.172, 0.0, 0);
    head.add(earPod);
    const sideCap = new THREE.Mesh(track(new THREE.CylinderGeometry(0.028, 0.028, 0.04, 12)), steelJointMat);
    sideCap.rotation.z = Math.PI / 2;
    sideCap.position.set(side * 0.178, 0.0, 0);
    head.add(sideCap);
  }

  const headTrimFrame = new THREE.Mesh(track(new THREE.BoxGeometry(0.285, 0.172, 0.025)), darkMetalMat);
  headTrimFrame.position.set(0, 0, 0.106);
  head.add(headTrimFrame);

  const visorScreen = new THREE.Mesh(track(new THREE.BoxGeometry(0.258, 0.145, 0.022)), visorMat);
  visorScreen.position.set(0, 0, 0.114);
  head.add(visorScreen);

  // Two Expressive Glowing Blue Eyes
  const eyeGeo = track(new THREE.CylinderGeometry(0.036, 0.036, 0.014, 18));
  const eyeL = new THREE.Mesh(eyeGeo, eyeMat);
  eyeL.rotation.x = Math.PI / 2;
  eyeL.position.set(-0.062, 0.008, 0.126);
  head.add(eyeL);

  const eyeR = new THREE.Mesh(eyeGeo, eyeMat);
  eyeR.rotation.x = Math.PI / 2;
  eyeR.position.set(0.062, 0.008, 0.126);
  head.add(eyeR);

  // Restrained translucent scan cone for Shot 04 diagnostic check (hidden except Shot 04)
  const scanConeMat = track(
    new THREE.MeshBasicMaterial({
      color: '#38bdf8',
      transparent: true,
      opacity: 0.16,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  const scanCone = new THREE.Mesh(track(new THREE.ConeGeometry(0.65, 2.4, 24, 1, true)), scanConeMat);
  scanCone.rotation.x = -Math.PI / 2;
  scanCone.position.set(0, 0.01, 1.32);
  scanCone.visible = false;
  head.add(scanCone);

  // Small springy roof antenna
  const antenna = new THREE.Group();
  antenna.position.set(0.06, 0.105, -0.02);
  head.add(antenna);

  const antBase = new THREE.Mesh(track(new THREE.CylinderGeometry(0.024, 0.032, 0.024, 10)), darkMetalMat);
  antBase.position.y = 0.012;
  antenna.add(antBase);

  const antStem = new THREE.Mesh(track(new THREE.CylinderGeometry(0.006, 0.009, 0.12, 8)), steelJointMat);
  antStem.position.y = 0.075;
  antenna.add(antStem);

  const antTip = new THREE.Mesh(track(new THREE.SphereGeometry(0.022, 12, 12)), yellowChassisMat);
  antTip.position.y = 0.14;
  antenna.add(antTip);

  // Articulated Arms + Two-Finger Mechanical Claws
  const buildBoltArm = (side: -1 | 1) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.175, 0.19, 0);
    body.add(shoulder);

    const jointBall = new THREE.Mesh(track(new THREE.SphereGeometry(0.036, 10, 10)), darkMetalMat);
    shoulder.add(jointBall);

    const upper = new THREE.Mesh(track(new THREE.CylinderGeometry(0.024, 0.022, 0.13, 10)), steelJointMat);
    upper.position.y = -0.075;
    shoulder.add(upper);

    const elbow = new THREE.Group();
    elbow.position.set(0, -0.14, 0);
    shoulder.add(elbow);

    const elbowJoint = new THREE.Mesh(track(new THREE.SphereGeometry(0.026, 10, 10)), yellowChassisMat);
    elbow.add(elbowJoint);

    const forearm = new THREE.Mesh(track(new THREE.CylinderGeometry(0.022, 0.026, 0.11, 10)), darkMetalMat);
    forearm.position.y = -0.062;
    elbow.add(forearm);

    const claw = new THREE.Group();
    claw.position.set(0, -0.125, 0);
    elbow.add(claw);

    for (const cSide of [-1, 1]) {
      const pincer = new THREE.Mesh(track(new THREE.BoxGeometry(0.014, 0.048, 0.022)), steelJointMat);
      pincer.position.set(cSide * 0.02, -0.024, 0);
      pincer.rotation.z = cSide * 0.18;
      claw.add(pincer);
    }

    return { shoulder, elbow, claw };
  };

  const armL = buildBoltArm(-1);
  const armR = buildBoltArm(1);

  // Small maintenance wrench held in Bolt's right claw during Shot 01
  const smallWrench = new THREE.Group();
  smallWrench.position.set(0, -0.035, 0.02);
  smallWrench.rotation.x = Math.PI / 2;
  const wHandle = new THREE.Mesh(track(new THREE.BoxGeometry(0.018, 0.15, 0.012)), steelJointMat);
  smallWrench.add(wHandle);
  const wHead = new THREE.Mesh(track(new THREE.TorusGeometry(0.024, 0.008, 6, 10, Math.PI * 1.45)), steelJointMat);
  wHead.position.y = 0.085;
  wHead.rotation.z = -0.5;
  smallWrench.add(wHead);
  smallWrench.visible = false;
  armR.claw.add(smallWrench);

  const toolAnchor = new THREE.Group();
  toolAnchor.position.set(0, -0.03, 0.03);
  armR.claw.add(toolAnchor);

  // Short Weighted Mechanical Bipedal Legs (grounded at Y = 0)
  const buildBoltLeg = (side: -1 | 1) => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.086, -0.01, 0);
    body.add(hip);

    const upper = new THREE.Mesh(track(new THREE.CylinderGeometry(0.028, 0.024, 0.12, 10)), steelJointMat);
    upper.position.y = -0.065;
    hip.add(upper);

    const knee = new THREE.Group();
    knee.position.set(0, -0.13, 0);
    hip.add(knee);

    const kneeDrum = new THREE.Mesh(track(new THREE.CylinderGeometry(0.028, 0.028, 0.052, 10)), yellowChassisMat);
    kneeDrum.rotation.z = Math.PI / 2;
    knee.add(kneeDrum);

    const shin = new THREE.Mesh(track(new THREE.CylinderGeometry(0.024, 0.028, 0.1, 10)), darkMetalMat);
    shin.position.y = -0.055;
    knee.add(shin);

    const foot = new THREE.Mesh(track(new THREE.BoxGeometry(0.095, 0.042, 0.155)), darkMetalMat);
    foot.position.set(0, -0.118, 0.025);
    foot.castShadow = true;
    knee.add(foot);

    const toeGuard = new THREE.Mesh(track(new THREE.BoxGeometry(0.086, 0.024, 0.045)), yellowChassisMat);
    toeGuard.position.set(0, -0.105, 0.088);
    knee.add(toeGuard);

    return { hip, knee };
  };

  const legL = buildBoltLeg(-1);
  const legR = buildBoltLeg(1);

  return {
    root,
    body,
    neck,
    head,
    antenna,
    shoulderL: armL.shoulder,
    elbowL: armL.elbow,
    clawL: armL.claw,
    shoulderR: armR.shoulder,
    elbowR: armR.elbow,
    clawR: armR.claw,
    hipL: legL.hip,
    kneeL: legL.knee,
    hipR: legR.hip,
    kneeR: legR.knee,
    eyeL,
    eyeR,
    eyeMat,
    chestCoreMat,
    scanCone,
    scanConeMat,
    smallWrench,
    toolAnchor,
  };
}

export function resetBoltPose(bolt: BoltRig): void {
  bolt.root.rotation.set(0, 0, 0);
  bolt.body.position.set(0, 0.28, 0);
  bolt.body.rotation.set(0, 0, 0);
  bolt.neck.rotation.set(0, 0, 0);
  bolt.head.rotation.set(0, 0, 0);
  bolt.antenna.rotation.set(0, 0, 0);
  bolt.shoulderL.rotation.set(0, 0, 0.12);
  bolt.elbowL.rotation.set(-0.2, 0, 0);
  bolt.shoulderR.rotation.set(0, 0, -0.12);
  bolt.elbowR.rotation.set(-0.2, 0, 0);
  bolt.hipL.rotation.set(0, 0, 0);
  bolt.kneeL.rotation.set(0, 0, 0);
  bolt.hipR.rotation.set(0, 0, 0);
  bolt.kneeR.rotation.set(0, 0, 0);
  bolt.scanCone.visible = false;
  bolt.smallWrench.visible = false;
}

export function applyBoltLocomotion(
  bolt: BoltRig,
  phase: number,
  amp: number,
  isRunning = false,
): void {
  const s = Math.sin(phase);
  const c = Math.cos(phase);
  const legSwing = (isRunning ? 0.78 : 0.48) * amp;

  bolt.hipL.rotation.x = s * legSwing;
  bolt.hipR.rotation.x = -s * legSwing;
  bolt.kneeL.rotation.x = Math.max(0, -c * (isRunning ? 0.75 : 0.42) * amp);
  bolt.kneeR.rotation.x = Math.max(0, c * (isRunning ? 0.75 : 0.42) * amp);

  bolt.shoulderL.rotation.x = -s * (isRunning ? 0.95 : 0.45) * amp;
  bolt.shoulderR.rotation.x = s * (isRunning ? 0.95 : 0.45) * amp;
  bolt.elbowL.rotation.x = -(isRunning ? 0.85 : 0.3) * amp;
  bolt.elbowR.rotation.x = -(isRunning ? 0.85 : 0.3) * amp;

  // Weighted mechanical waddle + step bounce
  bolt.body.position.y = 0.28 + Math.abs(c) * (isRunning ? 0.048 : 0.022) * amp;
  bolt.body.rotation.z = -s * (isRunning ? 0.1 : 0.065) * amp;
  bolt.body.rotation.x = (isRunning ? 0.22 : 0.06) * amp;
  bolt.antenna.rotation.x = -0.18 * amp + Math.sin(phase * 2) * 0.14 * amp;
}

export function applyBoltFace(bolt: BoltRig, mood: BoltMood, timeSec: number): void {
  const blinkCycle = timeSec % 3.6;
  const blink = blinkCycle > 3.46 ? 0.14 : 1.0;

  let sxL = 1.0;
  let syL = 1.0 * blink;
  let sxR = 1.0;
  let syR = 1.0 * blink;
  let rotZL = 0;
  let rotZR = 0;

  switch (mood) {
    case 'curious':
      sxL = 1.12;
      syL = 1.12 * blink;
      sxR = 0.84;
      syR = 0.84 * blink;
      break;
    case 'happy':
      sxL = 1.24;
      syL = 0.62 * blink;
      sxR = 1.24;
      syR = 0.62 * blink;
      break;
    case 'shocked':
      sxL = 1.32;
      syL = 1.35;
      sxR = 1.32;
      syR = 1.35;
      break;
    case 'worried':
      sxL = 1.05;
      syL = 0.72 * blink;
      sxR = 1.05;
      syR = 0.72 * blink;
      rotZL = 0.28;
      rotZR = -0.28;
      break;
    case 'determined':
      sxL = 1.14;
      syL = 0.68 * blink;
      sxR = 1.14;
      syR = 0.68 * blink;
      rotZL = -0.26;
      rotZR = 0.26;
      break;
    case 'scan':
      sxL = 1.18;
      syL = 0.86;
      sxR = 1.18;
      syR = 0.86;
      break;
    case 'dizzy':
      sxL = 1.22;
      syL = 0.42 + 0.35 * Math.abs(Math.sin(timeSec * 6));
      sxR = 0.45 + 0.35 * Math.abs(Math.cos(timeSec * 6));
      syR = 1.15;
      break;
  }

  bolt.eyeL.scale.set(sxL, 1, syL);
  bolt.eyeR.scale.set(sxR, 1, syR);
  bolt.eyeL.rotation.z = rotZL;
  bolt.eyeR.rotation.z = rotZR;
}

// =============================================================================
// 3. LOCKED CHARACTER ASSET: MECHANICAL DINOSAUR (Mechano-Rex Mk.IV, ~4.5m tall)
// =============================================================================
export function createMechanicalDinosaurRig(track: TrackResourceFn): MechanicalDinosaurRig {
  const root = new THREE.Group();
  root.name = 'MechanicalDinosaur_LockedAsset';

  const armorTex = createMetalPanelTexture('#7f8fa3', '#273242', '#3d4a5c', track);

  const titaniumArmorMat = track(
    new THREE.MeshStandardMaterial({
      map: armorTex,
      color: '#9aa8ba',
      roughness: 0.34,
      metalness: 0.72,
    }),
  );
  const darkGunmetalMat = track(
    new THREE.MeshStandardMaterial({
      color: '#3c485a',
      roughness: 0.4,
      metalness: 0.78,
    }),
  );
  const brassPistonMat = track(
    new THREE.MeshStandardMaterial({
      color: '#c99738',
      roughness: 0.26,
      metalness: 0.88,
    }),
  );
  const bronzeGearMat = track(
    new THREE.MeshStandardMaterial({
      color: '#9e6c32',
      roughness: 0.34,
      metalness: 0.84,
    }),
  );
  const chromeToothMat = track(
    new THREE.MeshStandardMaterial({
      color: '#d9e0e8',
      roughness: 0.2,
      metalness: 0.9,
    }),
  );
  const eyeMat = track(
    new THREE.MeshStandardMaterial({
      color: '#60a5fa',
      emissive: '#2563eb',
      emissiveIntensity: 0.65,
      roughness: 0.2,
      metalness: 0.15,
    }),
  );
  const chestCoreMat = track(
    new THREE.MeshStandardMaterial({
      color: '#60a5fa',
      emissive: '#2563eb',
      emissiveIntensity: 0.55,
      roughness: 0.25,
      metalness: 0.2,
    }),
  );
  const conduitMat = track(
    new THREE.MeshStandardMaterial({
      color: '#475569',
      emissive: '#1e3a5f',
      emissiveIntensity: 0.3,
      roughness: 0.35,
      metalness: 0.65,
    }),
  );

  // Pelvis anchored at Y = 2.42 so heavy three-toed feet rest flush at Y = 0.00
  const pelvis = new THREE.Group();
  pelvis.position.set(0, 2.42, 0);
  root.add(pelvis);

  const pelvisCore = new THREE.Mesh(track(new THREE.BoxGeometry(1.24, 0.78, 1.38)), darkGunmetalMat);
  pelvisCore.castShadow = true;
  pelvis.add(pelvisCore);

  const pelvisHood = new THREE.Mesh(track(new THREE.BoxGeometry(1.34, 0.34, 1.48)), titaniumArmorMat);
  pelvisHood.position.y = 0.36;
  pelvisHood.castShadow = true;
  pelvis.add(pelvisHood);

  // Torso & Exposed Mechanical Ribcage + Spine Gears + Chest Diagnostic Core
  const torso = new THREE.Group();
  torso.position.set(0, 0.14, 0.68);
  pelvis.add(torso);

  const spineBeam = new THREE.Mesh(track(new THREE.BoxGeometry(0.46, 0.42, 1.95)), darkGunmetalMat);
  spineBeam.position.set(0, 0.46, 0.82);
  spineBeam.rotation.x = -0.14;
  spineBeam.castShadow = true;
  torso.add(spineBeam);

  // Ribbed mechanical chest cage & armor dorsal plates
  for (let i = 0; i < 5; i++) {
    const zPos = 0.2 + i * 0.34;
    const ribRadius = 0.62 + Math.sin((i / 4) * Math.PI) * 0.16;
    const rib = new THREE.Mesh(
      track(new THREE.TorusGeometry(ribRadius, 0.075, 10, 20, Math.PI * 1.45)),
      titaniumArmorMat,
    );
    rib.position.set(0, 0.18 + i * 0.06, zPos);
    rib.rotation.z = -Math.PI * 0.22;
    rib.castShadow = true;
    torso.add(rib);

    const dorsalPlate = new THREE.Mesh(track(new THREE.BoxGeometry(0.95 - i * 0.04, 0.16, 0.28)), titaniumArmorMat);
    dorsalPlate.position.set(0, 0.78 + i * 0.06, zPos);
    dorsalPlate.rotation.x = -0.14;
    torso.add(dorsalPlate);
  }

  // Visible internal spinning gears along upper mechanical spine & side flanks
  const spineGears: THREE.Mesh[] = [];
  const gearGeo = track(new THREE.CylinderGeometry(0.24, 0.24, 0.09, 12));
  const gearPositions: Array<[number, number, number, boolean]> = [
    [0, 0.72, 0.55, false],
    [0, 0.82, 1.05, false],
    [0.58, 0.32, 1.12, true],
    [-0.58, 0.32, 1.12, true],
  ];
  for (const [gx, gy, gz, sideGear] of gearPositions) {
    const gear = new THREE.Mesh(gearGeo, bronzeGearMat);
    gear.position.set(gx, gy, gz);
    gear.rotation.z = sideGear ? Math.PI / 2 : Math.PI / 2;
    torso.add(gear);
    spineGears.push(gear);
  }

  // Brass hydraulic shoulder pistons
  for (const side of [-1, 1]) {
    const pistonOuter = new THREE.Mesh(track(new THREE.CylinderGeometry(0.085, 0.085, 0.95, 12)), brassPistonMat);
    pistonOuter.position.set(side * 0.62, 0.36, 0.68);
    pistonOuter.rotation.x = Math.PI / 2 - 0.22;
    torso.add(pistonOuter);

    const conduit = new THREE.Mesh(track(new THREE.CylinderGeometry(0.045, 0.045, 1.5, 10)), conduitMat);
    conduit.position.set(side * 0.54, 0.58, 0.85);
    conduit.rotation.x = Math.PI / 2 - 0.14;
    torso.add(conduit);
  }

  // Exposed Chest Diagnostic Core Panel (glows amber/red during malfunction, cyan-emerald when powered!)
  const chestHousing = new THREE.Mesh(track(new THREE.BoxGeometry(0.72, 0.62, 0.48)), darkGunmetalMat);
  chestHousing.position.set(0, 0.12, 1.58);
  torso.add(chestHousing);

  const chestCoreRing = new THREE.Mesh(track(new THREE.TorusGeometry(0.22, 0.04, 10, 20)), brassPistonMat);
  chestCoreRing.position.set(0, 0.12, 1.83);
  torso.add(chestCoreRing);

  const chestCoreOrb = new THREE.Mesh(track(new THREE.CylinderGeometry(0.18, 0.18, 0.06, 20)), chestCoreMat);
  chestCoreOrb.rotation.x = Math.PI / 2;
  chestCoreOrb.position.set(0, 0.12, 1.83);
  torso.add(chestCoreOrb);

  // Subtle localized spark light (capped at modest intensity so zero washout)
  const chestSparkLight = new THREE.PointLight('#ff8833', 0, 5.5, 2);
  chestSparkLight.position.set(0, 0.15, 2.02);
  torso.add(chestSparkLight);

  // Anchor on Dino's right flank/shoulder where Bolt climbs in Shot 05-06
  const climbAnchorFlank = new THREE.Object3D();
  climbAnchorFlank.position.set(0.78, 0.62, 1.15);
  torso.add(climbAnchorFlank);

  // Short Mechanical Forearms (T-Rex claws)
  const buildDinoArm = (side: -1 | 1) => {
    const arm = new THREE.Group();
    arm.position.set(side * 0.66, -0.05, 1.48);
    torso.add(arm);

    const upper = new THREE.Mesh(track(new THREE.CylinderGeometry(0.085, 0.072, 0.45, 10)), darkGunmetalMat);
    upper.position.set(0, -0.18, 0.12);
    upper.rotation.x = -0.55;
    arm.add(upper);

    const fore = new THREE.Mesh(track(new THREE.CylinderGeometry(0.062, 0.052, 0.36, 10)), titaniumArmorMat);
    fore.position.set(0, -0.34, 0.38);
    fore.rotation.x = -1.1;
    arm.add(fore);

    for (const c of [-0.04, 0.04]) {
      const claw = new THREE.Mesh(track(new THREE.ConeGeometry(0.026, 0.14, 8)), chromeToothMat);
      claw.position.set(c, -0.44, 0.56);
      claw.rotation.x = Math.PI * 0.68;
      arm.add(claw);
    }

    return arm;
  };
  const armL = buildDinoArm(-1);
  const armR = buildDinoArm(1);

  // Articulated 2-Segment Neck -> Expressive Mechanical Head + Hinged Jaw
  const neckBase = new THREE.Group();
  neckBase.position.set(0, 0.55, 1.72);
  torso.add(neckBase);

  const neckSeg1 = new THREE.Mesh(track(new THREE.CylinderGeometry(0.32, 0.38, 0.85, 12)), darkGunmetalMat);
  neckSeg1.position.set(0, 0.34, 0.24);
  neckSeg1.rotation.x = 0.52;
  neckSeg1.castShadow = true;
  neckBase.add(neckSeg1);

  const neckPlate1 = new THREE.Mesh(track(new THREE.BoxGeometry(0.68, 0.24, 0.68)), titaniumArmorMat);
  neckPlate1.position.set(0, 0.44, 0.22);
  neckPlate1.rotation.x = 0.52;
  neckBase.add(neckPlate1);

  const neckMid = new THREE.Group();
  neckMid.position.set(0, 0.68, 0.48);
  neckBase.add(neckMid);

  const neckSeg2 = new THREE.Mesh(track(new THREE.CylinderGeometry(0.28, 0.33, 0.72, 12)), darkGunmetalMat);
  neckSeg2.position.set(0, 0.24, 0.24);
  neckSeg2.rotation.x = 0.78;
  neckSeg2.castShadow = true;
  neckMid.add(neckSeg2);

  // Hydraulic neck cylinders
  for (const side of [-1, 1]) {
    const neckPiston = new THREE.Mesh(track(new THREE.CylinderGeometry(0.05, 0.05, 0.72, 10)), brassPistonMat);
    neckPiston.position.set(side * 0.28, 0.22, 0.28);
    neckPiston.rotation.x = 0.78;
    neckMid.add(neckPiston);
  }

  const head = new THREE.Group();
  head.position.set(0, 0.48, 0.52);
  neckMid.add(head);

  // Upper Skull & Sculpted Snout (composite beveled mechanical plates)
  const skullRear = new THREE.Mesh(track(new THREE.BoxGeometry(0.92, 0.62, 0.82)), titaniumArmorMat);
  skullRear.position.set(0, 0.16, 0.24);
  skullRear.castShadow = true;
  head.add(skullRear);

  const snoutUpper = new THREE.Mesh(track(new THREE.BoxGeometry(0.68, 0.44, 1.05)), titaniumArmorMat);
  snoutUpper.position.set(0, 0.08, 1.06);
  snoutUpper.castShadow = true;
  head.add(snoutUpper);

  const browRidge = new THREE.Mesh(track(new THREE.BoxGeometry(0.98, 0.16, 0.65)), darkGunmetalMat);
  browRidge.position.set(0, 0.44, 0.44);
  head.add(browRidge);

  const brassCrest = new THREE.Mesh(track(new THREE.BoxGeometry(0.24, 0.14, 1.32)), brassPistonMat);
  brassCrest.position.set(0, 0.46, 0.72);
  head.add(brassCrest);

  // Nostril vents & sneeze anchor at front of snout
  for (const side of [-1, 1]) {
    const nostril = new THREE.Mesh(track(new THREE.CylinderGeometry(0.065, 0.065, 0.08, 10)), darkGunmetalMat);
    nostril.rotation.x = Math.PI / 2;
    nostril.position.set(side * 0.19, 0.14, 1.59);
    head.add(nostril);
  }
  const nostrilAnchor = new THREE.Object3D();
  nostrilAnchor.position.set(0, 0.06, 1.66);
  head.add(nostrilAnchor);

  const snoutTipAnchor = new THREE.Object3D();
  snoutTipAnchor.position.set(0, 0.02, 1.62);
  head.add(snoutTipAnchor);

  // Expressive Optical Sensor Eyes + Articulated Metallic Eyelids
  const eyeSocketGeo = track(new THREE.CylinderGeometry(0.14, 0.14, 0.12, 16));
  const eyeLensGeo = track(new THREE.SphereGeometry(0.105, 14, 14));
  const eyelidGeo = track(new THREE.BoxGeometry(0.12, 0.09, 0.28));

  const eyeSocketL = new THREE.Mesh(eyeSocketGeo, darkGunmetalMat);
  eyeSocketL.rotation.z = Math.PI / 2;
  eyeSocketL.position.set(-0.46, 0.24, 0.5);
  head.add(eyeSocketL);

  const eyeLensL = new THREE.Mesh(eyeLensGeo, eyeMat);
  eyeLensL.position.set(-0.48, 0.24, 0.5);
  eyeLensL.scale.set(0.65, 1, 1);
  head.add(eyeLensL);

  const eyelidL = new THREE.Mesh(eyelidGeo, brassPistonMat);
  eyelidL.position.set(-0.48, 0.36, 0.5);
  head.add(eyelidL);

  const eyeSocketR = new THREE.Mesh(eyeSocketGeo, darkGunmetalMat);
  eyeSocketR.rotation.z = Math.PI / 2;
  eyeSocketR.position.set(0.46, 0.24, 0.5);
  head.add(eyeSocketR);

  const eyeLensR = new THREE.Mesh(eyeLensGeo, eyeMat);
  eyeLensR.position.set(0.48, 0.24, 0.5);
  eyeLensR.scale.set(0.65, 1, 1);
  head.add(eyeLensR);

  const eyelidR = new THREE.Mesh(eyelidGeo, brassPistonMat);
  eyelidR.position.set(0.48, 0.36, 0.5);
  head.add(eyelidR);

  // Upper metallic teeth
  const toothGeo = track(new THREE.ConeGeometry(0.036, 0.14, 6));
  for (let t = 0; t < 5; t++) {
    for (const side of [-1, 1]) {
      const tooth = new THREE.Mesh(toothGeo, chromeToothMat);
      tooth.position.set(side * 0.28, -0.17, 0.68 + t * 0.19);
      tooth.rotation.x = Math.PI;
      head.add(tooth);
    }
  }

  // Hinged Mechanical Lower Jaw
  const jaw = new THREE.Group();
  jaw.position.set(0, -0.12, 0.24);
  head.add(jaw);

  const jawBody = new THREE.Mesh(track(new THREE.BoxGeometry(0.62, 0.22, 1.24)), darkGunmetalMat);
  jawBody.position.set(0, -0.11, 0.62);
  jawBody.castShadow = true;
  jaw.add(jawBody);

  const jawPlate = new THREE.Mesh(track(new THREE.BoxGeometry(0.56, 0.12, 1.12)), titaniumArmorMat);
  jawPlate.position.set(0, -0.22, 0.62);
  jaw.add(jawPlate);

  for (let t = 0; t < 4; t++) {
    for (const side of [-1, 1]) {
      const lTooth = new THREE.Mesh(toothGeo, chromeToothMat);
      lTooth.position.set(side * 0.24, 0.04, 0.52 + t * 0.19);
      jaw.add(lTooth);
    }
  }

  // Heavy Articulated Mechanical Hind Legs (Thigh -> Knee -> Shin -> Ankle -> 3-Toed Claws grounded at Y=0)
  const buildDinoLeg = (side: -1 | 1) => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.72, -0.05, -0.04);
    pelvis.add(hip);

    const hipDrum = new THREE.Mesh(track(new THREE.CylinderGeometry(0.32, 0.32, 0.26, 16)), brassPistonMat);
    hipDrum.rotation.z = Math.PI / 2;
    hip.add(hipDrum);

    const thighArmor = new THREE.Mesh(track(new THREE.BoxGeometry(0.46, 1.18, 0.62)), titaniumArmorMat);
    thighArmor.position.set(side * 0.08, -0.52, 0.1);
    thighArmor.rotation.x = -0.22;
    thighArmor.castShadow = true;
    hip.add(thighArmor);

    const thighPiston = new THREE.Mesh(track(new THREE.CylinderGeometry(0.075, 0.075, 1.05, 10)), brassPistonMat);
    thighPiston.position.set(side * 0.28, -0.52, -0.08);
    thighPiston.rotation.x = -0.22;
    hip.add(thighPiston);

    const knee = new THREE.Group();
    knee.position.set(side * 0.08, -1.06, 0.22);
    hip.add(knee);

    const kneeGear = new THREE.Mesh(track(new THREE.CylinderGeometry(0.24, 0.24, 0.34, 14)), darkGunmetalMat);
    kneeGear.rotation.z = Math.PI / 2;
    knee.add(kneeGear);

    const shinBeam = new THREE.Mesh(track(new THREE.BoxGeometry(0.32, 1.14, 0.36)), darkGunmetalMat);
    shinBeam.position.set(0, -0.54, -0.14);
    shinBeam.rotation.x = 0.24;
    shinBeam.castShadow = true;
    knee.add(shinBeam);

    const shinPlate = new THREE.Mesh(track(new THREE.BoxGeometry(0.36, 0.88, 0.16)), titaniumArmorMat);
    shinPlate.position.set(0, -0.52, 0.04);
    shinPlate.rotation.x = 0.24;
    knee.add(shinPlate);

    const ankle = new THREE.Group();
    ankle.position.set(0, -1.08, -0.26);
    knee.add(ankle);

    const footBase = new THREE.Mesh(track(new THREE.BoxGeometry(0.56, 0.22, 0.68)), darkGunmetalMat);
    footBase.position.set(0, -0.12, 0.14);
    footBase.castShadow = true;
    ankle.add(footBase);

    // Three mechanical toes resting flush on Y = 0
    for (const toeOffset of [-0.21, 0, 0.21]) {
      const toe = new THREE.Mesh(track(new THREE.BoxGeometry(0.14, 0.16, 0.44)), titaniumArmorMat);
      toe.position.set(toeOffset, -0.15, 0.52);
      toe.rotation.y = toeOffset * 0.6;
      toe.castShadow = true;
      ankle.add(toe);

      const talon = new THREE.Mesh(track(new THREE.ConeGeometry(0.06, 0.2, 8)), brassPistonMat);
      talon.position.set(toeOffset * 1.18, -0.17, 0.78);
      talon.rotation.x = Math.PI / 2 + 0.18;
      ankle.add(talon);
    }

    return { hip, knee, ankle };
  };

  const legL = buildDinoLeg(-1);
  const legR = buildDinoLeg(1);

  // 5-Segment Articulated Counterbalancing Mechanical Tail (whips dramatically in Shot 06!)
  const tailSegments: THREE.Group[] = [];
  let parentTail: THREE.Object3D = pelvis;
  const tailSpecs = [
    { zOffset: -0.72, w: 0.72, h: 0.58, len: 0.92 },
    { zOffset: -0.88, w: 0.58, h: 0.46, len: 0.9 },
    { zOffset: -0.86, w: 0.44, h: 0.36, len: 0.88 },
    { zOffset: -0.84, w: 0.32, h: 0.26, len: 0.84 },
    { zOffset: -0.8, w: 0.2, h: 0.18, len: 0.82 },
  ];
  for (let i = 0; i < tailSpecs.length; i++) {
    const spec = tailSpecs[i];
    const seg = new THREE.Group();
    seg.position.set(0, i === 0 ? 0.18 : 0.0, spec.zOffset);
    parentTail.add(seg);

    const core = new THREE.Mesh(track(new THREE.BoxGeometry(spec.w * 0.76, spec.h * 0.76, spec.len)), darkGunmetalMat);
    core.position.z = -spec.len * 0.48;
    core.castShadow = true;
    seg.add(core);

    const plate = new THREE.Mesh(track(new THREE.BoxGeometry(spec.w, spec.h * 0.42, spec.len * 0.84)), titaniumArmorMat);
    plate.position.set(0, spec.h * 0.32, -spec.len * 0.46);
    seg.add(plate);

    const jointRing = new THREE.Mesh(track(new THREE.CylinderGeometry(spec.h * 0.42, spec.h * 0.42, spec.w * 0.92, 10)), brassPistonMat);
    jointRing.rotation.z = Math.PI / 2;
    seg.add(jointRing);

    tailSegments.push(seg);
    parentTail = seg;
  }

  return {
    root,
    pelvis,
    torso,
    neckBase,
    neckMid,
    head,
    jaw,
    eyelidL,
    eyelidR,
    eyeMat,
    chestCoreMat,
    conduitMat,
    armL,
    armR,
    hipL: legL.hip,
    kneeL: legL.knee,
    ankleL: legL.ankle,
    hipR: legR.hip,
    kneeR: legR.knee,
    ankleR: legR.ankle,
    tailSegments,
    spineGears,
    chestSparkLight,
    nostrilAnchor,
    climbAnchorFlank,
    snoutTipAnchor,
  };
}

export function resetDinoPose(dino: MechanicalDinosaurRig): void {
  dino.root.rotation.set(0, 0, 0);
  dino.pelvis.position.set(0, 2.42, 0);
  dino.pelvis.rotation.set(0, 0, 0);
  dino.torso.rotation.set(0, 0, 0);
  dino.neckBase.rotation.set(0, 0, 0);
  dino.neckMid.rotation.set(0, 0, 0);
  dino.head.rotation.set(0, 0, 0);
  dino.jaw.rotation.set(0, 0, 0);
  dino.eyelidL.position.y = 0.36;
  dino.eyelidR.position.y = 0.36;
  dino.armL.rotation.set(0, 0, 0);
  dino.armR.rotation.set(0, 0, 0);
  dino.hipL.rotation.set(0, 0, 0);
  dino.kneeL.rotation.set(0, 0, 0);
  dino.ankleL.rotation.set(0, 0, 0);
  dino.hipR.rotation.set(0, 0, 0);
  dino.kneeR.rotation.set(0, 0, 0);
  dino.ankleR.rotation.set(0, 0, 0);
  for (const seg of dino.tailSegments) seg.rotation.set(0, 0, 0);
}

/**
 * Heavy weighted theropod stride (with optional mechanical limp for Shot 04-07 malfunction!).
 */
export function applyDinoLocomotion(
  dino: MechanicalDinosaurRig,
  phase: number,
  strideAmp: number,
  timeSec: number,
  limp = 0,
  tailSwayOffset = 0,
): void {
  const s = Math.sin(phase);
  const c = Math.cos(phase);
  const swing = 0.48 * strideAmp;

  dino.hipL.rotation.x = s * swing * (1 - limp * 0.35);
  dino.hipR.rotation.x = -s * swing;
  dino.kneeL.rotation.x = Math.max(0, -c * 0.44 * strideAmp) + limp * 0.14;
  dino.kneeR.rotation.x = Math.max(0, c * 0.44 * strideAmp);
  dino.ankleL.rotation.x = -dino.hipL.rotation.x * 0.65 - dino.kneeL.rotation.x * 0.45;
  dino.ankleR.rotation.x = -dino.hipR.rotation.x * 0.65 - dino.kneeR.rotation.x * 0.45;

  // Heavy pelvis drop on footfall + side sway
  const stepImpact = Math.abs(Math.sin(phase)) * 0.16 * strideAmp;
  const limpDip = limp * Math.max(0, s) * 0.18;
  dino.pelvis.position.y = 2.42 - stepImpact - limpDip;
  dino.pelvis.rotation.z = -s * 0.065 * strideAmp - limp * 0.07;
  dino.pelvis.rotation.y = s * 0.08 * strideAmp;

  // Counter-pitching torso & rotating internal gears
  dino.torso.rotation.x = 0.08 * strideAmp + Math.sin(phase * 2) * 0.035 * strideAmp;
  for (let i = 0; i < dino.spineGears.length; i++) {
    dino.spineGears[i].rotation.x = timeSec * (i % 2 === 0 ? 1.8 : -2.2) * (0.2 + strideAmp);
  }

  // Flowing multi-segment counterbalancing tail wave
  for (let i = 0; i < dino.tailSegments.length; i++) {
    const seg = dino.tailSegments[i];
    const lag = i * 0.55;
    seg.rotation.y =
      -s * 0.11 * strideAmp +
      Math.sin(timeSec * 1.6 - lag) * 0.065 +
      tailSwayOffset * (0.26 + i * 0.12);
    seg.rotation.x = -0.02 + Math.cos(timeSec * 1.2 - lag) * 0.025;
  }
}

export function setDinoState(
  dino: MechanicalDinosaurRig,
  state: DinoPowerState,
  timeSec: number,
  sparkIntensity = 0,
): void {
  if (state === 'dormant') {
    dino.eyeMat.color.set('#3a4a63');
    dino.eyeMat.emissive.set('#1e293b');
    dino.eyeMat.emissiveIntensity = 0.25;
    dino.chestCoreMat.color.set('#334155');
    dino.chestCoreMat.emissive.set('#1e293b');
    dino.chestCoreMat.emissiveIntensity = 0.15;
    dino.conduitMat.emissive.set('#0f172a');
    dino.conduitMat.emissiveIntensity = 0.1;
    dino.chestSparkLight.intensity = 0;
    return;
  }

  if (state === 'malfunction') {
    const glitch = Math.sin(timeSec * 17) * Math.cos(timeSec * 7.3) > 0.35 ? 1 : 0;
    const pulse = 0.72 + 0.32 * Math.sin(timeSec * 6.5);
    dino.eyeMat.color.set(glitch ? '#fbbf24' : '#f87171');
    dino.eyeMat.emissive.set(glitch ? '#d97706' : '#dc2626');
    dino.eyeMat.emissiveIntensity = 0.95 + glitch * 0.35; // Controlled, never blown out
    dino.chestCoreMat.color.set('#fb923c');
    dino.chestCoreMat.emissive.set('#ea580c');
    dino.chestCoreMat.emissiveIntensity = 0.75 * pulse + glitch * 0.3;
    dino.conduitMat.emissive.set('#b45309');
    dino.conduitMat.emissiveIntensity = 0.38 * pulse;
    dino.chestSparkLight.color.set('#ff9944');
    dino.chestSparkLight.intensity = sparkIntensity * (0.6 + glitch * 1.4);
    return;
  }

  // Calmed & fully charged — warm friendly cyan-emerald
  const calmBreath = 0.85 + 0.15 * Math.sin(timeSec * 2.2);
  dino.eyeMat.color.set('#5eead4');
  dino.eyeMat.emissive.set('#0d9488');
  dino.eyeMat.emissiveIntensity = 0.95 * calmBreath;
  dino.chestCoreMat.color.set('#38bdf8');
  dino.chestCoreMat.emissive.set('#0284c7');
  dino.chestCoreMat.emissiveIntensity = 0.85 * calmBreath;
  dino.conduitMat.emissive.set('#0ea5e9');
  dino.conduitMat.emissiveIntensity = 0.55 * calmBreath;
  dino.chestSparkLight.intensity = 0;
}
