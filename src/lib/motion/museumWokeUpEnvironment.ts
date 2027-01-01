import * as THREE from 'three';
import type { TrackResourceFn } from './museumWokeUpCharacters';

export const MUSEUM_LANDMARKS = {
  consolePos: new THREE.Vector3(2.6, 0, 4.2),
  redButtonRestY: 1.088,
  dinoPlinthPos: new THREE.Vector3(0, 0, -4.5),
  dinoPlinthHeight: 0.42,
  maintenanceCartPos: new THREE.Vector3(4.4, 0, -6.0),
  netRackPos: new THREE.Vector3(-4.2, 0, -8.6),
  tipCaseWestPos: new THREE.Vector3(-3.4, 0, -10.8),
  tipCaseEastPos: new THREE.Vector3(4.2, 0, -8.2),
  chargingStationPos: new THREE.Vector3(0, 0, -16.5),
  powerSlotWorldPos: new THREE.Vector3(2.25, 0.96, -15.2),
  powerLockerPos: new THREE.Vector3(4.8, 0, -13.6),
  bonePilePos: new THREE.Vector3(-3.6, 0, -14.2),
} as const;

export interface BonePiece {
  mesh: THREE.Group;
  restPos: THREE.Vector3;
  restRot: THREE.Euler;
  scatterDir: THREE.Vector3;
  scatterSpin: THREE.Vector3;
}

export interface MuseumEnvironmentRig {
  root: THREE.Group;
  // Control console & physically depressible red button
  redButtonCap: THREE.Mesh;
  redButtonMat: THREE.MeshStandardMaterial;
  consoleScreenMat: THREE.MeshStandardMaterial;
  consoleHatchDoor: THREE.Group;
  // Central plinth & breakaway stanchions
  plinthStanchionsFront: THREE.Group[];
  // Tipping display cases (Shot 06)
  tipCaseWest: THREE.Group;
  tipCaseEast: THREE.Group;
  // Interactive hero props
  magneticWrench: THREE.Group;
  exhibitNet: THREE.Group;
  netMeshGeo: THREE.PlaneGeometry;
  netBasePositions: Float32Array;
  netRackHangingProxy: THREE.Mesh;
  powerCell: THREE.Group;
  powerCellMat: THREE.MeshStandardMaterial;
  lockerDoor: THREE.Group;
  // Charging station visual state
  chargingConduitMat: THREE.MeshStandardMaterial;
  chargingScreenMat: THREE.MeshStandardMaterial;
  chargingScreenMissingTex: THREE.CanvasTexture;
  chargingScreenActiveTex: THREE.CanvasTexture;
  // Gallery overhead lamp emissive strips & lights
  galleryLampMat: THREE.MeshStandardMaterial;
  interactiveScreenMats: THREE.MeshStandardMaterial[];
  // Dinosaur bone pile (22 sculpted animatable ivory bones)
  bonePile: BonePiece[];
  // Spark burst particles (Shots 04-06) & sneeze cloud particles (Shot 08)
  sparkGroup: THREE.Group;
  sparkMeshes: THREE.Mesh[];
  sneezeGroup: THREE.Group;
  sneezePuffs: THREE.Mesh[];
  sneezeMat: THREE.MeshStandardMaterial;
}

function createMarbleCheckerTexture(track: TrackResourceFn): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  const tile = 128;
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      const light = (r + c) % 2 === 0;
      ctx.fillStyle = light ? '#9a8d78' : '#2f3742';
      ctx.fillRect(c * tile, r * tile, tile, tile);

      // Soft natural marble veining
      ctx.strokeStyle = light ? 'rgba(65, 56, 44, 0.28)' : 'rgba(180, 190, 204, 0.14)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(c * tile + 8, r * tile + ((r * 37 + c * 53) % 90) + 18);
      ctx.bezierCurveTo(
        c * tile + 42,
        r * tile + 30,
        c * tile + 84,
        r * tile + 96,
        (c + 1) * tile - 6,
        r * tile + ((r * 71 + c * 29) % 90) + 18,
      );
      ctx.stroke();

      // Subtle grout bevel
      ctx.strokeStyle = 'rgba(25, 28, 34, 0.24)';
      ctx.lineWidth = 2;
      ctx.strokeRect(c * tile + 1, r * tile + 1, tile - 2, tile - 2);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(9, 12);
  tex.anisotropy = 8;
  return track(tex);
}

function createMuseumSignTexture(
  bgHex: string,
  borderHex: string,
  title: string,
  subtitle: string,
  accentHex: string,
  track: TrackResourceFn,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, 512, 256);

  ctx.strokeStyle = borderHex;
  ctx.lineWidth = 8;
  ctx.strokeRect(12, 12, 488, 232);

  ctx.fillStyle = accentHex;
  ctx.fillRect(36, 36, 440, 6);
  ctx.fillRect(36, 214, 440, 6);

  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 26px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, 256, 106);

  ctx.fillStyle = accentHex;
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText(subtitle, 256, 166);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return track(tex);
}

function createSculptedBone(
  kind: 'femur' | 'rib' | 'vertebra' | 'skull',
  boneMat: THREE.Material,
  track: TrackResourceFn,
): THREE.Group {
  const g = new THREE.Group();
  if (kind === 'femur') {
    const shaft = new THREE.Mesh(track(new THREE.CylinderGeometry(0.045, 0.052, 0.78, 10)), boneMat);
    shaft.rotation.z = Math.PI / 2;
    shaft.castShadow = true;
    g.add(shaft);
    for (const endX of [-0.39, 0.39]) {
      for (const endY of [-0.038, 0.038]) {
        const knob = new THREE.Mesh(track(new THREE.SphereGeometry(0.056, 10, 10)), boneMat);
        knob.position.set(endX, endY, 0);
        g.add(knob);
      }
    }
  } else if (kind === 'rib') {
    const arc = new THREE.Mesh(
      track(new THREE.TorusGeometry(0.36, 0.032, 8, 14, Math.PI * 0.85)),
      boneMat,
    );
    arc.castShadow = true;
    g.add(arc);
  } else if (kind === 'vertebra') {
    const drum = new THREE.Mesh(track(new THREE.CylinderGeometry(0.095, 0.1, 0.14, 10)), boneMat);
    drum.rotation.x = Math.PI / 2;
    drum.castShadow = true;
    g.add(drum);
    const spine = new THREE.Mesh(track(new THREE.BoxGeometry(0.045, 0.22, 0.08)), boneMat);
    spine.position.y = 0.12;
    g.add(spine);
  } else {
    const cranium = new THREE.Mesh(track(new THREE.BoxGeometry(0.34, 0.26, 0.44)), boneMat);
    cranium.castShadow = true;
    g.add(cranium);
    const snout = new THREE.Mesh(track(new THREE.BoxGeometry(0.24, 0.18, 0.36)), boneMat);
    snout.position.set(0, -0.02, 0.36);
    g.add(snout);
  }
  return g;
}

export function createMuseumEnvironment(track: TrackResourceFn): MuseumEnvironmentRig {
  const root = new THREE.Group();
  root.name = 'NaturalHistoryMuseum_LockedEnvironment';

  const floorTex = createMarbleCheckerTexture(track);
  const floorMat = track(
    new THREE.MeshStandardMaterial({
      map: floorTex,
      roughness: 0.72,
      metalness: 0.04,
    }),
  );
  const limestoneMat = track(
    new THREE.MeshStandardMaterial({
      color: '#5f5344',
      roughness: 0.84,
      metalness: 0.04,
    }),
  );
  const warmStoneTrimMat = track(
    new THREE.MeshStandardMaterial({
      color: '#7a6b57',
      roughness: 0.76,
      metalness: 0.06,
    }),
  );
  const darkWalnutMat = track(
    new THREE.MeshStandardMaterial({
      color: '#4a3525',
      roughness: 0.62,
      metalness: 0.08,
    }),
  );
  const brassMat = track(
    new THREE.MeshStandardMaterial({
      color: '#c99b3b',
      roughness: 0.28,
      metalness: 0.86,
    }),
  );
  const darkSteelMat = track(
    new THREE.MeshStandardMaterial({
      color: '#283240',
      roughness: 0.42,
      metalness: 0.78,
    }),
  );
  const brushedSteelMat = track(
    new THREE.MeshStandardMaterial({
      color: '#8e9aa8',
      roughness: 0.32,
      metalness: 0.82,
    }),
  );
  const velvetRedMat = track(
    new THREE.MeshStandardMaterial({
      color: '#8c1d2c',
      roughness: 0.88,
      metalness: 0.02,
    }),
  );
  const bannerTealMat = track(
    new THREE.MeshStandardMaterial({
      color: '#1b5368',
      roughness: 0.86,
      metalness: 0.02,
    }),
  );
  const glassMat = track(
    new THREE.MeshStandardMaterial({
      color: '#cce8f4',
      roughness: 0.12,
      metalness: 0.15,
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
    }),
  );
  const fossilBoneMat = track(
    new THREE.MeshStandardMaterial({
      color: '#d4c3a3',
      roughness: 0.86,
      metalness: 0.02,
    }),
  );
  const amberMat = track(
    new THREE.MeshStandardMaterial({
      color: '#d97706',
      emissive: '#92400e',
      emissiveIntensity: 0.18,
      roughness: 0.22,
      metalness: 0.05,
    }),
  );
  const galleryLampMat = track(
    new THREE.MeshStandardMaterial({
      color: '#fff6e0',
      emissive: '#f5d491',
      emissiveIntensity: 0.65,
      roughness: 0.3,
      metalness: 0.0,
    }),
  );

  // =========================================================================
  // 1. GRAND HALL ARCHITECTURE (32m x 44m, Y = 0 Floor)
  // =========================================================================
  const floor = new THREE.Mesh(track(new THREE.PlaneGeometry(32, 44)), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, 0, -3.5);
  floor.receiveShadow = true;
  root.add(floor);

  // Brass inlay center aisle borders (offset Y = 0.008 to prevent Z-fighting)
  for (const side of [-1, 1]) {
    const brassStrip = new THREE.Mesh(track(new THREE.BoxGeometry(0.12, 0.012, 34)), brassMat);
    brassStrip.position.set(side * 3.0, 0.006, -3.5);
    root.add(brassStrip);
  }

  // Grand perimeter walls + vaulted coffered ceiling
  const leftWall = new THREE.Mesh(track(new THREE.BoxGeometry(0.8, 12, 44)), limestoneMat);
  leftWall.position.set(-14.2, 6, -3.5);
  root.add(leftWall);

  const rightWall = new THREE.Mesh(track(new THREE.BoxGeometry(0.8, 12, 44)), limestoneMat);
  rightWall.position.set(14.2, 6, -3.5);
  root.add(rightWall);

  const northWall = new THREE.Mesh(track(new THREE.BoxGeometry(29.2, 12, 0.8)), limestoneMat);
  northWall.position.set(0, 6, -22.5);
  root.add(northWall);

  const southWall = new THREE.Mesh(track(new THREE.BoxGeometry(29.2, 12, 0.8)), limestoneMat);
  southWall.position.set(0, 6, 15.5);
  root.add(southWall);

  const ceiling = new THREE.Mesh(track(new THREE.BoxGeometry(29.2, 0.6, 44)), warmStoneTrimMat);
  ceiling.position.set(0, 12.1, -3.5);
  root.add(ceiling);

  // Monumental Beaux-Arts Columns, Arched Ceiling Ribs & Exhibition Banners
  const colGeo = track(new THREE.CylinderGeometry(0.46, 0.54, 11.4, 16));
  const colCapGeo = track(new THREE.BoxGeometry(1.36, 0.42, 1.36));
  const beamGeo = track(new THREE.BoxGeometry(28.4, 0.58, 0.72));
  const lampBarGeo = track(new THREE.BoxGeometry(4.2, 0.14, 0.36));

  for (let z = 10; z >= -18; z -= 7) {
    for (const side of [-1, 1]) {
      const col = new THREE.Mesh(colGeo, limestoneMat);
      col.position.set(side * 10.6, 5.7, z);
      col.castShadow = true;
      col.receiveShadow = true;
      root.add(col);

      const base = new THREE.Mesh(colCapGeo, warmStoneTrimMat);
      base.position.set(side * 10.6, 0.21, z);
      root.add(base);

      const cap = new THREE.Mesh(colCapGeo, warmStoneTrimMat);
      cap.position.set(side * 10.6, 11.55, z);
      root.add(cap);

      // Hanging museum banner between pillars
      if (z < 10 && z > -18) {
        const banner = new THREE.Mesh(track(new THREE.BoxGeometry(1.45, 3.6, 0.06)), bannerTealMat);
        banner.position.set(side * 10.6, 7.6, z + 3.5);
        root.add(banner);
        const bannerBar = new THREE.Mesh(track(new THREE.CylinderGeometry(0.05, 0.05, 1.75, 8)), brassMat);
        bannerBar.rotation.z = Math.PI / 2;
        bannerBar.position.set(side * 10.6, 9.42, z + 3.5);
        root.add(bannerBar);
      }
    }

    const beam = new THREE.Mesh(beamGeo, warmStoneTrimMat);
    beam.position.set(0, 11.55, z);
    root.add(beam);

    // Overhead gallery track lighting fixtures
    const lampBar = new THREE.Mesh(lampBarGeo, galleryLampMat);
    lampBar.position.set(0, 11.2, z);
    root.add(lampBar);
  }

  // Grand Museum Hall Sign above North Arch
  const hallBannerTex = createMuseumSignTexture(
    '#152736',
    '#c99b3b',
    'HALL OF PREHISTORIC WONDERS',
    'NATURAL HISTORY & AUTOMATON WING',
    '#e8c468',
    track,
  );
  const hallBannerMat = track(new THREE.MeshStandardMaterial({ map: hallBannerTex, roughness: 0.55, metalness: 0.1 }));
  const hallBanner = new THREE.Mesh(track(new THREE.BoxGeometry(8.2, 2.1, 0.14)), hallBannerMat);
  hallBanner.position.set(0, 8.6, -21.95);
  root.add(hallBanner);

  // Suspended Overhead Fossil Ribcage Arch (dramatic museum silhouette!)
  const overheadFossil = new THREE.Group();
  overheadFossil.position.set(0, 8.2, -10.0);
  const spineRod = new THREE.Mesh(track(new THREE.CylinderGeometry(0.11, 0.08, 7.5, 10)), fossilBoneMat);
  spineRod.rotation.x = Math.PI / 2;
  overheadFossil.add(spineRod);
  for (let i = -3; i <= 3; i++) {
    const rScale = 1.05 - Math.abs(i) * 0.12;
    const ribArch = new THREE.Mesh(
      track(new THREE.TorusGeometry(1.1 * rScale, 0.065, 8, 16, Math.PI * 1.2)),
      fossilBoneMat,
    );
    ribArch.position.set(0, -0.35, i * 0.92);
    ribArch.rotation.z = -Math.PI * 0.1;
    overheadFossil.add(ribArch);
  }
  root.add(overheadFossil);

  // =========================================================================
  // 2. CENTRAL DINOSAUR DISPLAY PLATFORM (0, 0, -4.5) + VELVET STANCHIONS
  // =========================================================================
  const plinthGroup = new THREE.Group();
  plinthGroup.position.copy(MUSEUM_LANDMARKS.dinoPlinthPos);
  root.add(plinthGroup);

  const plinthBase = new THREE.Mesh(
    track(new THREE.CylinderGeometry(3.35, 3.55, MUSEUM_LANDMARKS.dinoPlinthHeight, 8)),
    warmStoneTrimMat,
  );
  plinthBase.position.y = MUSEUM_LANDMARKS.dinoPlinthHeight / 2;
  plinthBase.receiveShadow = true;
  plinthBase.castShadow = true;
  plinthGroup.add(plinthBase);

  const plinthTrim = new THREE.Mesh(track(new THREE.TorusGeometry(3.38, 0.065, 10, 32)), brassMat);
  plinthTrim.rotation.x = Math.PI / 2;
  plinthTrim.position.y = MUSEUM_LANDMARKS.dinoPlinthHeight;
  plinthGroup.add(plinthTrim);

  // Brass Museum Exhibit Plaque at front of plinth
  const dinoPlaqueTex = createMuseumSignTexture(
    '#202833',
    '#c99b3b',
    'MECHANO-REX MK.IV',
    'INTERACTIVE AUTOMATON EXHIBIT',
    '#f59e0b',
    track,
  );
  const dinoPlaqueMat = track(new THREE.MeshStandardMaterial({ map: dinoPlaqueTex, roughness: 0.45, metalness: 0.25 }));
  const plaqueStand = new THREE.Mesh(track(new THREE.BoxGeometry(0.14, 0.85, 0.14)), brassMat);
  plaqueStand.position.set(-2.3, 0.42, 3.35);
  plinthGroup.add(plaqueStand);
  const plaqueBoard = new THREE.Mesh(track(new THREE.BoxGeometry(1.18, 0.56, 0.06)), dinoPlaqueMat);
  plaqueBoard.position.set(-2.3, 0.92, 3.38);
  plaqueBoard.rotation.x = -0.35;
  plinthGroup.add(plaqueBoard);

  // Surrounding velvet stanchions (front two can be knocked over in Shot 03!)
  const plinthStanchionsFront: THREE.Group[] = [];
  const postAngles = [0.42, -0.42, 1.35, -1.35, 2.35, -2.35];
  for (let i = 0; i < postAngles.length; i++) {
    const a = postAngles[i];
    const stanchion = new THREE.Group();
    stanchion.position.set(Math.sin(a) * 3.9, 0, Math.cos(a) * 3.9);
    const foot = new THREE.Mesh(track(new THREE.CylinderGeometry(0.18, 0.2, 0.06, 12)), brassMat);
    foot.position.y = 0.03;
    stanchion.add(foot);
    const pole = new THREE.Mesh(track(new THREE.CylinderGeometry(0.035, 0.035, 0.92, 10)), brassMat);
    pole.position.y = 0.48;
    pole.castShadow = true;
    stanchion.add(pole);
    const finial = new THREE.Mesh(track(new THREE.SphereGeometry(0.065, 10, 10)), brassMat);
    finial.position.y = 0.96;
    stanchion.add(finial);
    if (i < 2) {
      const rope = new THREE.Mesh(track(new THREE.CylinderGeometry(0.025, 0.025, 1.6, 8)), velvetRedMat);
      rope.rotation.z = Math.PI / 2;
      rope.position.set(i === 0 ? -0.8 : 0.8, 0.78, 0);
      stanchion.add(rope);
      plinthStanchionsFront.push(stanchion);
    }
    plinthGroup.add(stanchion);
  }

  // =========================================================================
  // 3. CONTROL CONSOLE PEDESTAL & PHYSICALLY DEPRESSIBLE RED BUTTON (2.6, 0, 4.2)
  // =========================================================================
  const consoleGroup = new THREE.Group();
  consoleGroup.position.copy(MUSEUM_LANDMARKS.consolePos);
  root.add(consoleGroup);

  const consoleBody = new THREE.Mesh(track(new THREE.BoxGeometry(1.18, 0.96, 0.82)), darkSteelMat);
  consoleBody.position.y = 0.48;
  consoleBody.castShadow = true;
  consoleBody.receiveShadow = true;
  consoleGroup.add(consoleBody);

  const consoleDesk = new THREE.Mesh(track(new THREE.BoxGeometry(1.26, 0.1, 0.9)), brushedSteelMat);
  consoleDesk.position.set(0, 0.98, 0);
  consoleGroup.add(consoleDesk);

  // Brass corner trim
  const consoleBaseTrim = new THREE.Mesh(track(new THREE.BoxGeometry(1.28, 0.1, 0.92)), brassMat);
  consoleBaseTrim.position.y = 0.05;
  consoleGroup.add(consoleBaseTrim);

  // Angled Interactive Display Screen on Console
  const consoleScreenTex = createMuseumSignTexture(
    '#0d1b2a',
    '#38bdf8',
    'EXHIBIT POWER CTRL',
    'DO NOT PRESS',
    '#f87171',
    track,
  );
  const consoleScreenMat = track(
    new THREE.MeshStandardMaterial({
      map: consoleScreenTex,
      emissive: '#1e3a5f',
      emissiveIntensity: 0.42,
      roughness: 0.25,
      metalness: 0.1,
    }),
  );
  const consoleScreen = new THREE.Mesh(track(new THREE.BoxGeometry(0.62, 0.36, 0.05)), consoleScreenMat);
  consoleScreen.position.set(0.18, 1.18, -0.18);
  consoleScreen.rotation.x = -0.35;
  consoleGroup.add(consoleScreen);

  // Physically Depressible Mysterious Red Button (left side of desk so Maya reaches clearly!)
  const buttonBezel = new THREE.Mesh(track(new THREE.CylinderGeometry(0.12, 0.135, 0.05, 20)), brassMat);
  buttonBezel.position.set(-0.28, 1.03, 0.16);
  consoleGroup.add(buttonBezel);

  const redButtonMat = track(
    new THREE.MeshStandardMaterial({
      color: '#dc2626',
      emissive: '#991b1b',
      emissiveIntensity: 0.45,
      roughness: 0.26,
      metalness: 0.12,
    }),
  );
  const redButtonCap = new THREE.Mesh(track(new THREE.CylinderGeometry(0.092, 0.098, 0.068, 20)), redButtonMat);
  redButtonCap.position.set(-0.28, MUSEUM_LANDMARKS.redButtonRestY, 0.16);
  consoleGroup.add(redButtonCap);

  // Open transparent flip-guard behind red button
  const flipGuard = new THREE.Mesh(track(new THREE.BoxGeometry(0.24, 0.18, 0.025)), glassMat);
  flipGuard.position.set(-0.28, 1.13, 0.02);
  flipGuard.rotation.x = -0.25;
  flipGuard.renderOrder = 4;
  consoleGroup.add(flipGuard);

  // Bolt's Open Repair Hatch on the -X face of the console (facing Bolt in Shot 01!)
  const hatchRecess = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.08, 0.48, 0.5)),
    track(new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.7 })),
  );
  hatchRecess.position.set(-0.58, 0.44, 0);
  consoleGroup.add(hatchRecess);

  // Internal colorful wires & brass circuit gear inside Bolt's repair hatch
  const wireMat1 = track(new THREE.MeshStandardMaterial({ color: '#eab308', roughness: 0.5 }));
  const wireMat2 = track(new THREE.MeshStandardMaterial({ color: '#38bdf8', roughness: 0.5 }));
  for (let w = 0; w < 3; w++) {
    const wire = new THREE.Mesh(track(new THREE.CylinderGeometry(0.014, 0.014, 0.36, 8)), w % 2 === 0 ? wireMat1 : wireMat2);
    wire.position.set(-0.59, 0.44, -0.14 + w * 0.14);
    wire.rotation.x = 0.25 * (w - 1);
    consoleGroup.add(wire);
  }
  const consoleHatchDoor = new THREE.Group();
  consoleHatchDoor.position.set(-0.6, 0.44, -0.26);
  consoleHatchDoor.rotation.y = -2.1; // Swung cleanly open away from Maya
  const hatchDoorMesh = new THREE.Mesh(track(new THREE.BoxGeometry(0.04, 0.48, 0.5)), brushedSteelMat);
  hatchDoorMesh.position.z = 0.25;
  consoleHatchDoor.add(hatchDoorMesh);
  consoleGroup.add(consoleHatchDoor);

  // =========================================================================
  // 4. SIDE GLASS EXHIBITION CASES, INTERACTIVE SCREENS & TIPPING CASES
  // =========================================================================
  const interactiveScreenMats: THREE.MeshStandardMaterial[] = [];

  const buildExhibitCase = (
    x: number,
    z: number,
    specimen: 'skull' | 'ammonite' | 'amber' | 'ribs',
    width = 1.65,
    depth = 1.25,
  ): THREE.Group => {
    const g = new THREE.Group();
    g.position.set(x, 0, z);

    const plinth = new THREE.Mesh(track(new THREE.BoxGeometry(width, 0.92, depth)), darkWalnutMat);
    plinth.position.y = 0.46;
    plinth.castShadow = true;
    plinth.receiveShadow = true;
    g.add(plinth);

    const trim = new THREE.Mesh(track(new THREE.BoxGeometry(width + 0.08, 0.06, depth + 0.08)), brassMat);
    trim.position.y = 0.93;
    g.add(trim);

    // Interior specimen clearly readable through subtle glass
    if (specimen === 'skull') {
      const sk = createSculptedBone('skull', fossilBoneMat, track);
      sk.position.set(0, 1.24, -0.08);
      sk.scale.setScalar(1.15);
      g.add(sk);
    } else if (specimen === 'ammonite') {
      const shell = new THREE.Mesh(track(new THREE.TorusGeometry(0.28, 0.11, 10, 18)), warmStoneTrimMat);
      shell.position.set(0, 1.32, 0);
      shell.rotation.y = 0.4;
      g.add(shell);
    } else if (specimen === 'amber') {
      const gem = new THREE.Mesh(track(new THREE.DodecahedronGeometry(0.28, 0)), amberMat);
      gem.position.set(0, 1.34, 0);
      g.add(gem);
    } else {
      const rib = createSculptedBone('rib', fossilBoneMat, track);
      rib.position.set(0, 1.28, 0);
      g.add(rib);
    }

    // Museum glass vitrine with thin brass corner mullions
    const vitrine = new THREE.Mesh(track(new THREE.BoxGeometry(width - 0.1, 1.05, depth - 0.1)), glassMat);
    vitrine.position.y = 1.48;
    vitrine.renderOrder = 4;
    g.add(vitrine);

    const topCap = new THREE.Mesh(track(new THREE.BoxGeometry(width, 0.06, depth)), brassMat);
    topCap.position.y = 2.02;
    g.add(topCap);

    return g;
  };

  // Permanent West & East Wall Gallery Cases
  const permanentCases: Array<[number, number, 'skull' | 'ammonite' | 'amber' | 'ribs']> = [
    [-7.4, 5.2, 'skull'],
    [-7.4, -1.2, 'ammonite'],
    [-7.4, -7.4, 'amber'],
    [-7.4, -13.2, 'ribs'],
    [7.4, 5.2, 'amber'],
    [7.4, -1.2, 'skull'],
    [7.4, -7.4, 'ribs'],
    [7.4, -13.2, 'ammonite'],
  ];
  for (const [cx, cz, kind] of permanentCases) {
    root.add(buildExhibitCase(cx, cz, kind));
  }

  // Interactive Museum Info Kiosks along corridor (light up when red button pressed!)
  const kioskTex = createMuseumSignTexture(
    '#0e2234',
    '#38bdf8',
    'JURASSIC GALLERY',
    'INTERACTIVE MAP · ACTIVE',
    '#38bdf8',
    track,
  );
  for (const [kx, kz, ry] of [
    [-5.8, 2.2, Math.PI / 2],
    [5.8, 1.8, -Math.PI / 2],
    [-5.8, -4.4, Math.PI / 2],
  ] as const) {
    const kiosk = new THREE.Group();
    kiosk.position.set(kx, 0, kz);
    kiosk.rotation.y = ry;
    const stand = new THREE.Mesh(track(new THREE.BoxGeometry(0.95, 1.45, 0.24)), darkSteelMat);
    stand.position.y = 0.725;
    stand.castShadow = true;
    kiosk.add(stand);

    const screenMat = track(
      new THREE.MeshStandardMaterial({
        map: kioskTex,
        emissive: '#0c4a6e',
        emissiveIntensity: 0.35,
        roughness: 0.22,
      }),
    );
    interactiveScreenMats.push(screenMat);
    const screen = new THREE.Mesh(track(new THREE.PlaneGeometry(0.82, 0.56)), screenMat);
    screen.position.set(0, 1.12, 0.13);
    kiosk.add(screen);
    root.add(kiosk);
  }

  // Cover case in mid-west aisle used by Maya & Bolt in Shot 04
  root.add(buildExhibitCase(-5.6, -7.2, 'ammonite', 1.5, 1.15));

  // Two Breakaway/Tipping Display Cases for Shot 06 narrow escape!
  const tipCaseWest = buildExhibitCase(
    MUSEUM_LANDMARKS.tipCaseWestPos.x,
    MUSEUM_LANDMARKS.tipCaseWestPos.z,
    'skull',
    1.35,
    1.1,
  );
  root.add(tipCaseWest);

  const tipCaseEast = buildExhibitCase(
    MUSEUM_LANDMARKS.tipCaseEastPos.x,
    MUSEUM_LANDMARKS.tipCaseEastPos.z,
    'amber',
    1.35,
    1.1,
  );
  root.add(tipCaseEast);

  // =========================================================================
  // 5. ROLLING MAINTENANCE CART & HERO MAGNETIC WRENCH (4.4, 0, -6.0)
  // =========================================================================
  const cartGroup = new THREE.Group();
  cartGroup.position.copy(MUSEUM_LANDMARKS.maintenanceCartPos);
  root.add(cartGroup);

  const cartRedMat = track(new THREE.MeshStandardMaterial({ color: '#b45309', roughness: 0.48, metalness: 0.45 }));
  const cartShelfTop = new THREE.Mesh(track(new THREE.BoxGeometry(0.95, 0.06, 0.62)), cartRedMat);
  cartShelfTop.position.y = 0.84;
  cartShelfTop.castShadow = true;
  cartGroup.add(cartShelfTop);
  const cartShelfLow = new THREE.Mesh(track(new THREE.BoxGeometry(0.95, 0.05, 0.62)), cartRedMat);
  cartShelfLow.position.y = 0.24;
  cartGroup.add(cartShelfLow);
  for (const lx of [-0.42, 0.42]) {
    for (const lz of [-0.26, 0.26]) {
      const leg = new THREE.Mesh(track(new THREE.CylinderGeometry(0.024, 0.024, 0.82, 8)), brushedSteelMat);
      leg.position.set(lx, 0.44, lz);
      cartGroup.add(leg);
      const wheel = new THREE.Mesh(track(new THREE.CylinderGeometry(0.055, 0.055, 0.04, 10)), darkSteelMat);
      wheel.rotation.x = Math.PI / 2;
      wheel.position.set(lx, 0.055, lz);
      cartGroup.add(wheel);
    }
  }

  // Hero Prop: Glowing Magnetic Wrench (detached in world space so Maya can grab, throw & Bolt catch!)
  const magneticWrench = new THREE.Group();
  magneticWrench.position.set(
    MUSEUM_LANDMARKS.maintenanceCartPos.x,
    0.92,
    MUSEUM_LANDMARKS.maintenanceCartPos.z,
  );
  const wrenchShaft = new THREE.Mesh(track(new THREE.BoxGeometry(0.065, 0.46, 0.04)), brushedSteelMat);
  wrenchShaft.castShadow = true;
  magneticWrench.add(wrenchShaft);
  const wrenchGrip = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.08, 0.16, 0.055)),
    track(new THREE.MeshStandardMaterial({ color: '#eab308', roughness: 0.55 })),
  );
  wrenchGrip.position.y = -0.15;
  magneticWrench.add(wrenchGrip);
  const magTipMat = track(
    new THREE.MeshStandardMaterial({
      color: '#38bdf8',
      emissive: '#0284c7',
      emissiveIntensity: 0.9,
      roughness: 0.25,
      metalness: 0.5,
    }),
  );
  const wrenchHead = new THREE.Mesh(
    track(new THREE.TorusGeometry(0.105, 0.032, 8, 14, Math.PI * 1.4)),
    magTipMat,
  );
  wrenchHead.position.y = 0.26;
  wrenchHead.rotation.z = -0.5;
  magneticWrench.add(wrenchHead);
  root.add(magneticWrench);

  // =========================================================================
  // 6. EXHIBIT SAFETY NET RACK & DEFORMABLE MUSEUM EXHIBIT NET (-4.2, 0, -8.6)
  // =========================================================================
  const netRack = new THREE.Group();
  netRack.position.copy(MUSEUM_LANDMARKS.netRackPos);
  for (const sx of [-0.55, 0.55]) {
    const rackPost = new THREE.Mesh(track(new THREE.CylinderGeometry(0.04, 0.05, 1.35, 10)), brassMat);
    rackPost.position.set(sx, 0.675, 0);
    rackPost.castShadow = true;
    netRack.add(rackPost);
  }
  const rackBar = new THREE.Mesh(track(new THREE.CylinderGeometry(0.032, 0.032, 1.24, 10)), brassMat);
  rackBar.rotation.z = Math.PI / 2;
  rackBar.position.y = 1.28;
  netRack.add(rackBar);

  // Net mesh texture (braided museum safety rope grid)
  const netCanvas = document.createElement('canvas');
  netCanvas.width = 256;
  netCanvas.height = 256;
  const nCtx = netCanvas.getContext('2d')!;
  nCtx.clearRect(0, 0, 256, 256);
  nCtx.strokeStyle = '#d4b483';
  nCtx.lineWidth = 7;
  for (let i = 0; i <= 256; i += 32) {
    nCtx.beginPath();
    nCtx.moveTo(i, 0);
    nCtx.lineTo(i, 256);
    nCtx.stroke();
    nCtx.beginPath();
    nCtx.moveTo(0, i);
    nCtx.lineTo(256, i);
    nCtx.stroke();
  }
  nCtx.strokeStyle = '#b45309';
  nCtx.lineWidth = 14;
  nCtx.strokeRect(4, 4, 248, 248);
  const netTex = track(new THREE.CanvasTexture(netCanvas));
  netTex.colorSpace = THREE.SRGBColorSpace;

  const netMat = track(
    new THREE.MeshStandardMaterial({
      map: netTex,
      transparent: true,
      alphaTest: 0.15,
      side: THREE.DoubleSide,
      roughness: 0.85,
    }),
  );

  const netRackHangingProxy = new THREE.Mesh(track(new THREE.PlaneGeometry(1.05, 0.95)), netMat);
  netRackHangingProxy.position.set(0, 0.78, 0.04);
  netRack.add(netRackHangingProxy);
  root.add(netRack);

  // Active deformable Museum Exhibit Net deployed by Maya in Shot 06
  const exhibitNet = new THREE.Group();
  const netMeshGeo = track(new THREE.PlaneGeometry(1.85, 1.55, 8, 8));
  netMeshGeo.rotateX(-Math.PI / 2);
  const netBasePositions = new Float32Array(netMeshGeo.attributes.position.array);
  const exhibitNetMesh = new THREE.Mesh(netMeshGeo, netMat);
  exhibitNetMesh.castShadow = true;
  exhibitNet.add(exhibitNetMesh);
  // Two grip poles on sides of net
  for (const sx of [-0.94, 0.94]) {
    const gripPole = new THREE.Mesh(track(new THREE.CylinderGeometry(0.025, 0.025, 1.58, 8)), brassMat);
    gripPole.rotation.x = Math.PI / 2;
    gripPole.position.x = sx;
    exhibitNet.add(gripPole);
  }
  exhibitNet.visible = false;
  root.add(exhibitNet);

  // =========================================================================
  // 7. CHARGING STATION BAY (0, 0, -16.5) & POWER CELL RECEPTACLE (2.25, 0.96, -15.2)
  // =========================================================================
  const stationGroup = new THREE.Group();
  stationGroup.position.copy(MUSEUM_LANDMARKS.chargingStationPos);
  root.add(stationGroup);

  const bayFloorPad = new THREE.Mesh(track(new THREE.BoxGeometry(5.6, 0.08, 4.8)), darkSteelMat);
  bayFloorPad.position.y = 0.04;
  bayFloorPad.receiveShadow = true;
  stationGroup.add(bayFloorPad);

  const chargingConduitMat = track(
    new THREE.MeshStandardMaterial({
      color: '#f59e0b',
      emissive: '#b45309',
      emissiveIntensity: 0.65,
      roughness: 0.28,
      metalness: 0.3,
    }),
  );

  // Twin floor guide rails + arched brushed-steel charging gantry
  for (const side of [-1, 1]) {
    const rail = new THREE.Mesh(track(new THREE.BoxGeometry(0.18, 0.14, 4.4)), chargingConduitMat);
    rail.position.set(side * 2.15, 0.11, 0.2);
    stationGroup.add(rail);

    const pillar = new THREE.Mesh(track(new THREE.BoxGeometry(0.68, 5.8, 0.95)), brushedSteelMat);
    pillar.position.set(side * 2.48, 2.9, 0.5);
    pillar.castShadow = true;
    stationGroup.add(pillar);

    const energyStrip = new THREE.Mesh(track(new THREE.BoxGeometry(0.16, 4.8, 0.16)), chargingConduitMat);
    energyStrip.position.set(side * 2.12, 2.9, 0.95);
    stationGroup.add(energyStrip);
  }

  const gantryHeader = new THREE.Mesh(track(new THREE.BoxGeometry(6.1, 0.95, 1.25)), darkSteelMat);
  gantryHeader.position.set(0, 5.85, 0.5);
  gantryHeader.castShadow = true;
  stationGroup.add(gantryHeader);

  const chargingScreenMissingTex = createMuseumSignTexture(
    '#23120b',
    '#f59e0b',
    'CHARGING BAY 01',
    'POWER CELL MISSING',
    '#fbbf24',
    track,
  );
  const chargingScreenActiveTex = createMuseumSignTexture(
    '#092622',
    '#34d399',
    'CHARGING BAY 01',
    'POWER RESTORED · ONLINE',
    '#34d399',
    track,
  );
  const chargingScreenMat = track(
    new THREE.MeshStandardMaterial({
      map: chargingScreenMissingTex,
      emissive: '#451a03',
      emissiveIntensity: 0.45,
      roughness: 0.25,
    }),
  );
  const stationBanner = new THREE.Mesh(track(new THREE.BoxGeometry(4.4, 1.05, 0.12)), chargingScreenMat);
  stationBanner.position.set(0, 5.85, 1.16);
  stationGroup.add(stationBanner);

  // Waist-high Recessed Power Cell Receptacle on right front pillar (world 2.25, 0.96, -15.2)
  const slotHousing = new THREE.Mesh(track(new THREE.BoxGeometry(0.56, 0.62, 0.52)), darkSteelMat);
  slotHousing.position.set(2.25, 0.96, 1.3);
  stationGroup.add(slotHousing);
  const slotRecessRing = new THREE.Mesh(track(new THREE.TorusGeometry(0.16, 0.032, 10, 20)), chargingConduitMat);
  slotRecessRing.position.set(2.25, 0.96, 1.57);
  stationGroup.add(slotRecessRing);

  // =========================================================================
  // 8. MAINTENANCE POWER LOCKER (4.8, 0, -13.6) & MISSING POWER CELL
  // =========================================================================
  const lockerGroup = new THREE.Group();
  lockerGroup.position.copy(MUSEUM_LANDMARKS.powerLockerPos);
  root.add(lockerGroup);

  const lockerBody = new THREE.Mesh(track(new THREE.BoxGeometry(0.95, 1.75, 0.72)), darkSteelMat);
  lockerBody.position.y = 0.875;
  lockerBody.castShadow = true;
  lockerGroup.add(lockerBody);

  const lockerHeaderTex = createMuseumSignTexture(
    '#0f2438',
    '#38bdf8',
    'SPARE CELL',
    'BAY 01',
    '#38bdf8',
    track,
  );
  const lockerSign = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.76, 0.28, 0.04)),
    track(new THREE.MeshStandardMaterial({ map: lockerHeaderTex, roughness: 0.35 })),
  );
  lockerSign.position.set(0, 1.55, 0.37);
  lockerGroup.add(lockerSign);

  const lockerDoor = new THREE.Group();
  lockerDoor.position.set(-0.44, 0.85, 0.37);
  const doorGlass = new THREE.Mesh(track(new THREE.BoxGeometry(0.84, 1.05, 0.04)), glassMat);
  doorGlass.position.x = 0.42;
  doorGlass.renderOrder = 4;
  lockerDoor.add(doorGlass);
  const doorFrame = new THREE.Mesh(track(new THREE.BoxGeometry(0.06, 1.05, 0.05)), brassMat);
  doorFrame.position.x = 0.84;
  lockerDoor.add(doorFrame);
  lockerGroup.add(lockerDoor);

  // Hero Prop: Missing Cylindrical Power Cell (controlled cyan glow, brass endcaps)
  const powerCell = new THREE.Group();
  powerCell.position.set(MUSEUM_LANDMARKS.powerLockerPos.x, 0.96, MUSEUM_LANDMARKS.powerLockerPos.z + 0.08);
  const powerCellMat = track(
    new THREE.MeshStandardMaterial({
      color: '#38bdf8',
      emissive: '#0284c7',
      emissiveIntensity: 0.85,
      roughness: 0.2,
      metalness: 0.25,
    }),
  );
  const cellCore = new THREE.Mesh(track(new THREE.CylinderGeometry(0.11, 0.11, 0.36, 18)), powerCellMat);
  cellCore.rotation.x = Math.PI / 2;
  cellCore.castShadow = true;
  powerCell.add(cellCore);
  for (const cz of [-0.19, 0.19]) {
    const cap = new THREE.Mesh(track(new THREE.CylinderGeometry(0.135, 0.135, 0.06, 18)), brassMat);
    cap.rotation.x = Math.PI / 2;
    cap.position.z = cz;
    powerCell.add(cap);
  }
  const cellHandle = new THREE.Mesh(track(new THREE.TorusGeometry(0.07, 0.018, 8, 14, Math.PI)), brushedSteelMat);
  cellHandle.position.set(0, 0.04, 0.22);
  powerCell.add(cellHandle);
  root.add(powerCell);

  // =========================================================================
  // 9. DINOSAUR BONE PILE DISPLAY (-3.6, 0, -14.2) — 22 Animatable Sculpted Bones
  // =========================================================================
  const bonePileBase = new THREE.Mesh(track(new THREE.CylinderGeometry(1.95, 2.15, 0.14, 20)), warmStoneTrimMat);
  bonePileBase.position.set(MUSEUM_LANDMARKS.bonePilePos.x, 0.07, MUSEUM_LANDMARKS.bonePilePos.z);
  bonePileBase.receiveShadow = true;
  root.add(bonePileBase);

  const bonePilePlaque = new THREE.Mesh(
    track(new THREE.BoxGeometry(1.15, 0.44, 0.06)),
    track(
      new THREE.MeshStandardMaterial({
        map: createMuseumSignTexture('#251d14', '#c99b3b', 'FOSSIL EXCAVATION', 'DINOSAUR BONE PIT', '#e5dac3', track),
        roughness: 0.5,
      }),
    ),
  );
  bonePilePlaque.position.set(MUSEUM_LANDMARKS.bonePilePos.x + 1.55, 0.55, MUSEUM_LANDMARKS.bonePilePos.z + 1.45);
  bonePilePlaque.rotation.set(-0.35, 0.55, 0);
  root.add(bonePilePlaque);

  const bonePile: BonePiece[] = [];
  const boneKinds: Array<'femur' | 'rib' | 'vertebra' | 'skull'> = ['femur', 'rib', 'vertebra', 'femur', 'rib'];
  for (let i = 0; i < 22; i++) {
    const kind = i === 0 ? 'femur' : i === 5 ? 'skull' : boneKinds[i % boneKinds.length];
    const boneMesh = createSculptedBone(kind, fossilBoneMat, track);
    const angle = i * 1.42;
    const radius = i === 0 ? 0.35 : 0.25 + ((i * 37) % 100) * 0.013;
    const height = 0.22 + Math.max(0, 1.35 - radius) * 0.42 + (i % 3) * 0.09;
    const restPos = new THREE.Vector3(
      MUSEUM_LANDMARKS.bonePilePos.x + Math.cos(angle) * radius,
      height,
      MUSEUM_LANDMARKS.bonePilePos.z + Math.sin(angle) * radius,
    );
    const restRot = new THREE.Euler((i * 0.61) % 1.2 - 0.6, angle, (i * 0.87) % 1.2 - 0.6);
    boneMesh.position.copy(restPos);
    boneMesh.rotation.copy(restRot);
    root.add(boneMesh);

    const scatterDir = new THREE.Vector3(
      Math.cos(angle + 0.3) * (1.2 + (i % 4) * 0.45),
      0.85 + (i % 3) * 0.45,
      Math.sin(angle + 0.3) * (1.2 + (i % 3) * 0.45),
    );
    const scatterSpin = new THREE.Vector3(3.2 + (i % 3), 2.5 + (i % 4), 2.8);
    bonePile.push({ mesh: boneMesh, restPos, restRot, scatterDir, scatterSpin });
  }

  // =========================================================================
  // 10. SPARK BURST & SNEEZE GUST PARTICLES (Restrained emissives, ZERO bloom blowout)
  // =========================================================================
  const sparkGroup = new THREE.Group();
  const sparkMat = track(
    new THREE.MeshStandardMaterial({
      color: '#fde047',
      emissive: '#f59e0b',
      emissiveIntensity: 1.25,
      roughness: 0.2,
    }),
  );
  const sparkGeo = track(new THREE.BoxGeometry(0.035, 0.035, 0.16));
  const sparkMeshes: THREE.Mesh[] = [];
  for (let i = 0; i < 16; i++) {
    const sp = new THREE.Mesh(sparkGeo, sparkMat);
    sparkGroup.add(sp);
    sparkMeshes.push(sp);
  }
  sparkGroup.visible = false;
  root.add(sparkGroup);

  const sneezeGroup = new THREE.Group();
  const sneezeMat = track(
    new THREE.MeshStandardMaterial({
      color: '#f5f0e1',
      roughness: 0.95,
      metalness: 0.0,
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
    }),
  );
  const sneezeGeo = track(new THREE.SphereGeometry(0.24, 12, 10));
  const sneezePuffs: THREE.Mesh[] = [];
  for (let i = 0; i < 18; i++) {
    const puff = new THREE.Mesh(sneezeGeo, sneezeMat);
    sneezeGroup.add(puff);
    sneezePuffs.push(puff);
  }
  sneezeGroup.visible = false;
  root.add(sneezeGroup);

  return {
    root,
    redButtonCap,
    redButtonMat,
    consoleScreenMat,
    consoleHatchDoor,
    plinthStanchionsFront,
    tipCaseWest,
    tipCaseEast,
    magneticWrench,
    exhibitNet,
    netMeshGeo,
    netBasePositions,
    netRackHangingProxy,
    powerCell,
    powerCellMat,
    lockerDoor,
    chargingConduitMat,
    chargingScreenMat,
    chargingScreenMissingTex,
    chargingScreenActiveTex,
    galleryLampMat,
    interactiveScreenMats,
    bonePile,
    sparkGroup,
    sparkMeshes,
    sneezeGroup,
    sneezePuffs,
    sneezeMat,
  };
}

export function updateExhibitNetSag(env: MuseumEnvironmentRig, sagDepth: number): void {
  const posAttr = env.netMeshGeo.attributes.position as THREE.BufferAttribute;
  const arr = posAttr.array as Float32Array;
  const base = env.netBasePositions;
  for (let i = 0; i < posAttr.count; i++) {
    const bx = base[i * 3];
    const by = base[i * 3 + 1];
    const bz = base[i * 3 + 2];
    const nx = bx / 0.925;
    const nz = bz / 0.775;
    const weight = Math.max(0, 1 - nx * nx) * Math.max(0, 1 - nz * nz);
    arr[i * 3] = bx;
    arr[i * 3 + 1] = by - weight * sagDepth;
    arr[i * 3 + 2] = bz;
  }
  posAttr.needsUpdate = true;
  env.netMeshGeo.computeVertexNormals();
}
