import * as THREE from 'three';
import {
  buildAlexandriaHumanRig,
  buildBibliothecaAlexandrinaStage,
  buildHarbourQuayStage,
  buildLibraryHallInterior,
  buildMasterAlexandriaCity,
  buildMouseionCourtyard,
  buildScholarlyDemoStages,
  buildSerapeumComplex,
  createAlexandriaMaterialPack,
} from './alexandriaAssets';
import {
  ALEXANDRIA_CHARACTER_REGISTRY,
  evaluateAlexandriaCharacters,
  type AlexandriaCharacterId,
} from './alexandriaCollision';

export const ALEXANDRIA_SEQUENCE_COUNT = 8;
export const ALEXANDRIA_SEQUENCE_DURATION_SEC = 30.0;
export const ALEXANDRIA_TOTAL_DURATION_MS = 240_000;

export type AlexandriaTrackFn = <T extends { dispose: () => void }>(resource: T) => T;

export interface AlexandriaLights {
  key: THREE.DirectionalLight;
  fill: THREE.DirectionalLight;
  rim: THREE.DirectionalLight;
  hemi: THREE.HemisphereLight;
}

export interface AlexandriaSceneHandle {
  group: THREE.Group;
  update: (
    sequenceIndex: number,
    localTimeSec: number,
    globalTimeSec: number,
    camera: THREE.PerspectiveCamera,
    scene: THREE.Scene,
    lights: AlexandriaLights,
  ) => void;
}

// Pre-allocated zero-GC scratch objects
const _camPos = new THREE.Vector3();
const _camTarget = new THREE.Vector3();
const _skyColor = new THREE.Color();
const _fogColor = new THREE.Color();

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function smoothstep(e0: number, e1: number, x: number): number {
  const t = clamp01((x - e0) / Math.max(1e-5, e1 - e0));
  return t * t * (3 - 2 * t);
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function lerp3(
  out: THREE.Vector3,
  a: readonly [number, number, number],
  b: readonly [number, number, number],
  t: number,
): void {
  out.set(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t);
}

export function createAlexandriaScene(track: AlexandriaTrackFn): AlexandriaSceneHandle {
  const root = new THREE.Group();
  const mats = createAlexandriaMaterialPack();

  // Build all 5 architectural & intellectual stages once (zero runtime allocation)
  const cityStage = buildMasterAlexandriaCity(mats);
  const libraryHall = buildLibraryHallInterior(mats);
  const mouseionCourtyard = buildMouseionCourtyard(mats);
  const harbourQuay = buildHarbourQuayStage(mats);
  const demos = buildScholarlyDemoStages(mats);
  const serapeum = buildSerapeumComplex(mats);
  const finale = buildBibliothecaAlexandrinaStage(mats);

  // Warm candlelit interior rotunda backdrop used behind isolated scientific demonstrations (Seq 03, 05, 07B, 08A)
  const demoChamber = new THREE.Group();
  const chamberFloor = new THREE.Mesh(
    new THREE.CylinderGeometry(16, 16, 0.25, 32),
    mats.limestone,
  );
  chamberFloor.position.y = -0.35;
  demoChamber.add(chamberFloor);
  const chamberWall = new THREE.Mesh(
    new THREE.CylinderGeometry(15.5, 15.5, 12, 32, 1, true),
    new THREE.MeshStandardMaterial({
      color: 0x5c4735,
      emissive: 0x261a10,
      emissiveIntensity: 0.75,
      roughness: 0.88,
      side: THREE.BackSide,
    }),
  );
  chamberWall.position.y = 5.5;
  demoChamber.add(chamberWall);
  const chamberFrieze = new THREE.Mesh(
    new THREE.CylinderGeometry(15.25, 15.25, 0.75, 32, 1, true),
    new THREE.MeshStandardMaterial({
      color: 0x8f3a27,
      emissive: 0x2c110b,
      emissiveIntensity: 0.55,
      roughness: 0.8,
      side: THREE.BackSide,
    }),
  );
  chamberFrieze.position.y = 4.6;
  demoChamber.add(chamberFrieze);
  for (let p = 0; p < 12; p++) {
    const ang = (p / 12) * Math.PI * 2;
    const pilaster = new THREE.Mesh(new THREE.BoxGeometry(0.65, 10.5, 0.55), mats.limestone);
    pilaster.position.set(Math.cos(ang) * 14.9, 4.9, Math.sin(ang) * 14.9);
    pilaster.rotation.y = -ang;
    demoChamber.add(pilaster);
  }

  // Persistent composite character rigs (strictly grounded y = 0, unique identities)
  const actorGroup = new THREE.Group();
  const actorMap = new Map<AlexandriaCharacterId, THREE.Group>();
  for (const id of Object.keys(ALEXANDRIA_CHARACTER_REGISTRY) as AlexandriaCharacterId[]) {
    const rig = buildAlexandriaHumanRig(id, mats);
    actorGroup.add(rig);
    actorMap.set(id, rig);
  }

  root.add(
    cityStage.group,
    libraryHall,
    mouseionCourtyard,
    harbourQuay,
    demoChamber,
    demos.euclid,
    demos.eratosthenes,
    demos.callimachus,
    demos.aristarchus,
    demos.herophilus,
    demos.astronomyArmillary,
    demos.geographyMap,
    serapeum,
    finale.scrollHero,
    finale.bibliotheca,
    actorGroup,
  );

  // Register every unique GPU resource with tracker for clean disposal
  const seenResources = new Set<unknown>();
  const trackOnce = <T extends { dispose: () => void }>(res: T | null | undefined) => {
    if (!res || seenResources.has(res)) return;
    seenResources.add(res);
    track(res);
  };
  for (const tex of mats.textures) trackOnce(tex);
  root.traverse(obj => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry) trackOnce(mesh.geometry);
    if (mesh.material) {
      if (Array.isArray(mesh.material)) {
        mesh.material.forEach(m => trackOnce(m));
      } else {
        trackOnce(mesh.material);
      }
    }
  });

  const hideAllStages = () => {
    cityStage.group.visible = false;
    cityStage.fireGroup.visible = false;
    libraryHall.visible = false;
    mouseionCourtyard.visible = false;
    harbourQuay.visible = false;
    demoChamber.visible = false;
    demos.euclid.visible = false;
    demos.eratosthenes.visible = false;
    demos.callimachus.visible = false;
    demos.aristarchus.visible = false;
    demos.herophilus.visible = false;
    demos.astronomyArmillary.visible = false;
    demos.geographyMap.visible = false;
    serapeum.visible = false;
    finale.scrollHero.visible = false;
    finale.bibliotheca.visible = false;
    actorGroup.visible = false;
  };

  const applyActors = (sequenceIndex: number, localTimeSec: number) => {
    const poses = evaluateAlexandriaCharacters(sequenceIndex, localTimeSec);
    // Clear every rig first: later sequences may intentionally return only a small cast.
    for (const rig of actorMap.values()) rig.visible = false;
    let anyVisible = false;
    for (const pose of poses) {
      const rig = actorMap.get(pose.id);
      if (!rig) continue;
      rig.visible = pose.visible;
      if (!pose.visible) continue;
      anyVisible = true;
      rig.position.set(pose.x, pose.y, pose.z);
      rig.rotation.y = pose.yaw;

      const leftLeg = rig.getObjectByName('left-leg');
      const rightLeg = rig.getObjectByName('right-leg');
      const leftAnkle = rig.getObjectByName('left-ankle');
      const rightAnkle = rig.getObjectByName('right-ankle');
      const leftFoot = rig.getObjectByName('left-foot');
      const rightFoot = rig.getObjectByName('right-foot');
      const leftArm = rig.getObjectByName('left-arm');
      const rightArm = rig.getObjectByName('right-arm');
      const head = rig.getObjectByName('head');
      const torso = rig.getObjectByName('torso');
      const cloak = rig.getObjectByName('garment-cloak');
      const rightHand = rig.getObjectByName('right-hand');
      const leftHand = rig.getObjectByName('left-hand');

      // Deterministic breathing, head attention and weight shifts keep idle poses alive.
      const breath = 1 + Math.sin(localTimeSec * 1.55 + pose.x * 0.7) * 0.006;
      if (torso) torso.scale.y = breath;
      if (head) {
        head.rotation.y = Math.sin(localTimeSec * 0.72 + pose.z) * 0.045;
        head.rotation.x = pose.posture === 'writing' ? 0.12 : Math.sin(localTimeSec * 0.55 + pose.x) * 0.018;
      }

      const stride = pose.posture === 'walking' || pose.posture === 'carrying' ? Math.sin(pose.stridePhase) * 0.34 : 0;
      if (leftLeg) leftLeg.rotation.x = stride;
      if (rightLeg) rightLeg.rotation.x = -stride;
      const footLift = Math.max(0, Math.sin(pose.stridePhase)) * 0.075;
      if (leftAnkle) leftAnkle.rotation.x = pose.posture === 'walking' || pose.posture === 'carrying' ? Math.max(-0.18, Math.min(0.24, Math.sin(pose.stridePhase + 0.65) * 0.2)) : 0;
      if (rightAnkle) rightAnkle.rotation.x = pose.posture === 'walking' || pose.posture === 'carrying' ? Math.max(-0.18, Math.min(0.24, -Math.sin(pose.stridePhase + 0.65) * 0.2)) : 0;
      if (leftFoot) leftFoot.position.y = pose.posture === 'walking' || pose.posture === 'carrying' ? footLift : 0;
      if (rightFoot) rightFoot.position.y = pose.posture === 'walking' || pose.posture === 'carrying' ? Math.max(0, -Math.sin(pose.stridePhase) * 0.075) : 0;
      if (cloak) cloak.rotation.y = Math.sin(localTimeSec * 1.1 + pose.x) * 0.025;

      if (pose.posture === 'writing') {
        if (rightArm) rightArm.rotation.x = -0.68 + Math.sin(localTimeSec * 4.5) * 0.08;
        if (leftArm) leftArm.rotation.x = -0.52;
        if (rightHand) rightHand.rotation.set(-0.12 + Math.sin(localTimeSec * 4.5) * 0.025, 0.04, 0.02);
        if (leftHand) leftHand.rotation.set(-0.08, 0, -0.08);
      } else if (pose.posture === 'reading' || pose.posture === 'carrying') {
        if (rightArm) rightArm.rotation.x = -0.55;
        if (leftArm) leftArm.rotation.x = -0.35 + stride * 0.4;
        if (rightHand) rightHand.rotation.set(-0.08, 0.08, 0);
        if (leftHand) leftHand.rotation.set(-0.06, -0.04, 0.04);
      } else if (pose.posture === 'conversing') {
        if (rightArm) rightArm.rotation.x = -0.45 + Math.sin(localTimeSec * 2.2) * 0.14;
        if (leftArm) leftArm.rotation.x = -0.22;
        if (rightHand) rightHand.rotation.set(-0.18, Math.sin(localTimeSec * 2.2) * 0.12, 0.08);
        if (leftHand) leftHand.rotation.set(-0.05, 0, -0.04);
      } else {
        if (rightArm) rightArm.rotation.x = -stride * 0.6;
        if (leftArm) leftArm.rotation.x = stride * 0.6;
        if (rightHand) rightHand.rotation.set(0, 0, 0);
        if (leftHand) leftHand.rotation.set(0, 0, 0);
      }
    }
    actorGroup.visible = anyVisible;
  };

  const setAtmosphere = (
    scene: THREE.Scene,
    lights: AlexandriaLights,
    skyHex: number,
    fogNear: number,
    fogFar: number,
    keyHex: number,
    keyInt: number,
    keyPos: readonly [number, number, number],
    hemiSky: number,
    hemiGround: number,
    hemiInt: number,
  ) => {
    _skyColor.setHex(skyHex);
    _fogColor.setHex(skyHex);
    scene.background = _skyColor;
    if (!scene.fog || !(scene.fog instanceof THREE.Fog)) {
      scene.fog = new THREE.Fog(skyHex, fogNear, fogFar);
    } else {
      scene.fog.color.copy(_fogColor);
      scene.fog.near = fogNear;
      scene.fog.far = fogFar;
    }
    lights.key.color.setHex(keyHex);
    lights.key.intensity = keyInt;
    lights.key.position.set(keyPos[0], keyPos[1], keyPos[2]);
    lights.fill.color.setHex(hemiSky).lerp(_skyColor, 0.28);
    lights.fill.intensity = Math.min(0.88, 0.42 + hemiInt * 0.3);
    lights.fill.position.set(-18, 12, -16);
    lights.rim.color.setHex(keyHex).lerp(_skyColor, 0.38);
    lights.rim.intensity = Math.min(0.78, 0.28 + keyInt * 0.1);
    lights.rim.position.set(14, 10, -20);
    lights.hemi.color.setHex(hemiSky);
    lights.hemi.groundColor.setHex(hemiGround);
    lights.hemi.intensity = hemiInt;
  };

  const update = (
    sequenceIndex: number,
    localTimeSec: number,
    globalTimeSec: number,
    camera: THREE.PerspectiveCamera,
    scene: THREE.Scene,
    lights: AlexandriaLights,
  ) => {
    const t = Math.max(0, Math.min(30, localTimeSec));
    hideAllStages();

    // Subtle ocean ripple scroll on Mediterranean Sea texture
    if (mats.mediterraneanSea.map) {
      mats.mediterraneanSea.map.offset.set(globalTimeSec * 0.014, globalTimeSec * 0.009);
    }

    // ------------------------------------------------------------------------
    // SEQUENCE 01 (00:00–00:30): THE CITY THAT WANTED TO KNOW EVERYTHING
    //   0-14.5s: Aerial Mediterranean sweep past Pharos Lighthouse & Harbour -> Royal Quarter
    //   14.5-30s: Glide inside the sunlit Mouseion & Library Hall (papyrus scrolls & scholars)
    // ------------------------------------------------------------------------
    if (sequenceIndex === 0) {
      if (t < 14.5) {
        cityStage.group.visible = true;
        const u = smoothstep(0, 14.5, t);
        setAtmosphere(
          scene,
          lights,
          0x8cc2e4,
          48,
          175,
          0xfff1d4,
          2.65,
          [32, 34, -18],
          0xaad8f5,
          0x9c8260,
          0.92,
        );

        // Merchant vessels follow restrained, deterministic harbour approaches.
        // Motion is evaluated from authored anchors each frame, so seeking and
        // exporting remain stable without cumulative drift.
        cityStage.ships.forEach((ship, i) => {
          const navigation = ship.userData.navigation as
            | { baseX: number; baseZ: number; baseYaw: number }
            | undefined;
          if (!navigation) return;
          const phase = globalTimeSec * 0.34 + i * 1.7;
          ship.position.x = navigation.baseX + Math.sin(phase) * 0.34;
          ship.position.z = navigation.baseZ + Math.cos(phase * 0.82) * 0.48;
          ship.position.y = 0.08 + Math.sin(globalTimeSec * 1.4 + i * 1.7) * 0.1;
          ship.rotation.y = navigation.baseYaw + Math.sin(phase) * 0.035;
          ship.rotation.z = Math.sin(globalTimeSec * 1.1 + i) * 0.025;
        });
        if (cityStage.beacon) {
          const pulse = 0.94 + 0.12 * Math.sin(globalTimeSec * 5.2);
          cityStage.beacon.scale.setScalar(pulse);
        }

        // Broad aerial arc: establish the Pharos and harbour before descending
        // toward the Brucheion. Endpoints and sequence timing remain unchanged.
        lerp3(_camPos, [-4.0, 26.5, -52.0], [1.5, 12.0, -5.5], u);
        lerp3(_camTarget, [-12.0, 12.0, -14.0], [2.0, 7.6, 13.5], u);
        const aerialArc = Math.sin(Math.PI * u);
        _camPos.x += aerialArc * 2.35;
        _camPos.y += aerialArc * 1.15;
        _camTarget.x += aerialArc * 0.8;
        _camTarget.y += aerialArc * 0.35;
        camera.fov = lerp(44, 37, u);
      } else {
        libraryHall.visible = true;
        applyActors(0, t);
        const u = smoothstep(14.5, 30.0, t);
        setAtmosphere(
          scene,
          lights,
          0x2d241b,
          16,
          48,
          0xffe2b0,
          2.55,
          [8, 13, 6],
          0xf2d9b4,
          0x5c4632,
          0.95,
        );
        lerp3(_camPos, [0.4, 3.2, 7.8], [-1.8, 2.35, 3.2], u);
        lerp3(_camTarget, [0.0, 1.85, -3.5], [-0.2, 1.55, -2.2], u);
        camera.fov = lerp(42, 36, u);
      }
    }

    // ------------------------------------------------------------------------
    // SEQUENCE 02 (00:30–01:00): THE BIRTH OF AN INTELLECTUAL CENTRE
    //   Early Ptolemaic Mouseion peripatos courtyard & royal patronage
    // ------------------------------------------------------------------------
    else if (sequenceIndex === 1) {
      mouseionCourtyard.visible = true;
      applyActors(1, t);
      const u = smoothstep(0, 30, t);
      setAtmosphere(
        scene,
        lights,
        0x98c9e6,
        24,
        85,
        0xfff0ce,
        2.6,
        [18, 24, 14],
        0xb5dcf4,
        0xa68d6b,
        0.95,
      );
      // A shallow courtyard arc gives the portico and scholars spatial depth
      // while keeping the authored start/end framing and 30-second timing intact.
      lerp3(_camPos, [-6.8, 4.6, 8.8], [4.6, 2.8, 6.2], u);
      lerp3(_camTarget, [0.0, 1.8, -1.8], [-0.6, 1.5, -1.2], u);
      const courtyardArc = Math.sin(Math.PI * u);
      _camPos.x += courtyardArc * 0.72;
      _camPos.y += courtyardArc * 0.18;
      _camTarget.x += courtyardArc * 0.22;
      camera.fov = lerp(40, 37, u);
    }

    // ------------------------------------------------------------------------
    // SEQUENCE 03 (01:00–01:30): THE PEOPLE WHO STUDIED THE WORLD
    //   5 chronologically separated living 3D demonstrations (NEVER co-present!)
    // ------------------------------------------------------------------------
    else if (sequenceIndex === 2) {
      demoChamber.visible = true;
      applyActors(2, t);
      setAtmosphere(
        scene,
        lights,
        0x1d1915,
        14,
        42,
        0xffe4b2,
        2.75,
        [7, 11, 8],
        0xe8d0a8,
        0x3b2e22,
        0.85,
      );

      if (t < 6.0) {
        // 03A: EUCLID (c. 300 BCE)
        demos.euclid.visible = true;
        const u = smoothstep(0, 6.0, t);
        const poly = demos.euclid.getObjectByName('euclid-polyhedron');
        if (poly) {
          poly.rotation.y = globalTimeSec * 0.7;
          poly.rotation.x = globalTimeSec * 0.42;
        }
        lerp3(_camPos, [4.2, 4.1, 4.8], [-2.8, 3.6, 5.2], u);
        _camTarget.set(0, 1.0, 0);
        _camPos.x += Math.sin(Math.PI * u) * 0.24;
        camera.fov = 38;
      } else if (t < 13.0) {
        // 03B: ERATOSTHENES (c. 240 BCE)
        demos.eratosthenes.visible = true;
        const u = smoothstep(6.0, 13.0, t);
        lerp3(_camPos, [6.2, 2.7, 3.8], [4.6, 2.3, -1.8], u);
        _camTarget.set(0, 1.45, -0.2);
        _camPos.y += Math.sin(Math.PI * u) * 0.12;
        camera.fov = 40;
      } else if (t < 18.5) {
        // 03C: CALLIMACHUS (c. 260 BCE) — Pinakes
        demos.callimachus.visible = true;
        const u = smoothstep(13.0, 18.5, t);
        lerp3(_camPos, [-2.4, 2.6, 4.8], [2.2, 2.1, 4.2], u);
        _camTarget.set(0, 1.15, -0.4);
        _camPos.x += Math.sin(Math.PI * u) * 0.18;
        camera.fov = 38;
      } else if (t < 24.0) {
        // 03D: ARISTARCHUS OF SAMOS (c. 270 BCE) — Ancient Heliocentric Model
        demos.aristarchus.visible = true;
        const u = smoothstep(18.5, 24.0, t);
        const pivot = demos.aristarchus.getObjectByName('aristarchus-earth-orbit');
        if (pivot) pivot.rotation.y = globalTimeSec * 0.85;
        lerp3(_camPos, [-4.4, 3.6, 4.6], [3.6, 3.2, 4.8], u);
        _camTarget.set(0, 1.6, 0);
        _camPos.y += Math.sin(Math.PI * u) * 0.16;
        camera.fov = 38;
      } else {
        // 03E: HEROPHILUS (c. 290 BCE) — Pulse Water-Clock & Medical Investigation
        demos.herophilus.visible = true;
        const u = smoothstep(24.0, 30.0, t);
        const drop = demos.herophilus.getObjectByName('klepsydra-drop');
        if (drop) {
          const dropPhase = (globalTimeSec * 1.6) % 1;
          drop.position.y = 1.24 - dropPhase * 0.34;
        }
        lerp3(_camPos, [3.2, 2.5, 4.2], [-2.0, 2.2, 3.8], u);
        _camTarget.set(0.0, 1.1, 0.0);
        _camPos.x += Math.sin(Math.PI * u) * 0.2;
        camera.fov = 36;
      }
    }

    // ------------------------------------------------------------------------
    // SEQUENCE 04 (01:30–02:00): HOW KNOWLEDGE TRAVELLED
    //   0-13s: Mediterranean Harbour Quay unloading scroll capsae
    //   13-30s: Scriptorium & Library Hall copying, comparing & cataloguing papyrus
    // ------------------------------------------------------------------------
    else if (sequenceIndex === 3) {
      if (t < 13.0) {
        harbourQuay.visible = true;
        applyActors(3, t);
        const u = smoothstep(0, 13.0, t);
        setAtmosphere(
          scene,
          lights,
          0x8bc2e2,
          28,
          120,
          0xfff0cc,
          2.65,
          [20, 26, 12],
          0xaed8f2,
          0x947a58,
          0.92,
        );
        lerp3(_camPos, [-6.5, 3.6, 5.2], [5.4, 2.6, 4.2], u);
        lerp3(_camTarget, [-1.5, 1.2, -2.5], [0.6, 1.2, -0.5], u);
        const quayArc = Math.sin(Math.PI * u);
        _camPos.y += quayArc * 0.22;
        _camTarget.x += quayArc * 0.28;
        camera.fov = lerp(41, 38, u);
      } else {
        libraryHall.visible = true;
        applyActors(3, t);
        const u = smoothstep(13.0, 30.0, t);
        setAtmosphere(
          scene,
          lights,
          0x2d241b,
          16,
          48,
          0xffe2b0,
          2.55,
          [8, 13, 6],
          0xf2d9b4,
          0x5c4632,
          0.95,
        );
        lerp3(_camPos, [3.6, 2.6, 4.4], [-2.2, 2.1, 2.6], u);
        lerp3(_camTarget, [0.2, 1.15, -0.4], [-0.4, 1.05, -0.2], u);
        const scriptoriumArc = Math.sin(Math.PI * u);
        _camPos.x += scriptoriumArc * 0.28;
        _camPos.y += scriptoriumArc * 0.12;
        camera.fov = 36;
      }
    }

    // ------------------------------------------------------------------------
    // SEQUENCE 05 (02:00–02:30): SCIENCE BEFORE THE MODERN WORLD
    //   Four dedicated ancient scientific stations: Math, Astronomy, Geography, Medicine
    // ------------------------------------------------------------------------
    else if (sequenceIndex === 4) {
      demoChamber.visible = true;
      applyActors(4, t);
      setAtmosphere(
        scene,
        lights,
        0x1d1a16,
        14,
        42,
        0xffe5b8,
        2.75,
        [8, 12, 8],
        0xe9d4b2,
        0x3b2f23,
        0.86,
      );

      if (t < 7.5) {
        demos.euclid.visible = true;
        const u = smoothstep(0, 7.5, t);
        const poly = demos.euclid.getObjectByName('euclid-polyhedron');
        if (poly) poly.rotation.y = globalTimeSec * 0.65;
        lerp3(_camPos, [-3.8, 3.8, 4.4], [3.6, 3.2, 4.6], u);
        _camPos.z += Math.sin(Math.PI * u) * 0.24;
        _camTarget.set(0, 1.05, 0);
      } else if (t < 15.0) {
        demos.astronomyArmillary.visible = true;
        const u = smoothstep(7.5, 15.0, t);
        const pivot = demos.astronomyArmillary.getObjectByName('armillary-pivot');
        if (pivot) {
          pivot.rotation.y = globalTimeSec * 0.55;
          pivot.rotation.z = Math.sin(globalTimeSec * 0.4) * 0.14;
        }
        lerp3(_camPos, [4.2, 3.2, 4.4], [-3.2, 2.8, 4.8], u);
        _camPos.x += Math.sin(Math.PI * u) * 0.3;
        _camTarget.set(0, 1.85, 0);
      } else if (t < 22.5) {
        demos.geographyMap.visible = true;
        const u = smoothstep(15.0, 22.5, t);
        lerp3(_camPos, [-3.6, 3.4, 3.8], [3.2, 2.9, 3.6], u);
        _camPos.y += Math.sin(Math.PI * u) * 0.16;
        _camTarget.set(0, 0.72, 0);
      } else {
        demos.herophilus.visible = true;
        const u = smoothstep(22.5, 30.0, t);
        const drop = demos.herophilus.getObjectByName('klepsydra-drop');
        if (drop) drop.position.y = 1.24 - ((globalTimeSec * 1.6) % 1) * 0.34;
        lerp3(_camPos, [-3.2, 2.4, 3.9], [2.8, 2.3, 4.1], u);
        _camPos.x += Math.sin(Math.PI * u) * 0.2;
        _camTarget.set(0, 1.05, 0);
      }
      camera.fov = 38;
    }

    // ------------------------------------------------------------------------
    // SEQUENCE 06 (02:30–03:00): THE FIRST GREAT FIRES AND POLITICAL UPHEAVAL
    //   48/47 BCE Julius Caesar's Alexandrian War harbour fire (nuanced extent)
    // ------------------------------------------------------------------------
    else if (sequenceIndex === 5) {
      cityStage.group.visible = true;
      cityStage.fireGroup.visible = true;
      applyActors(5, t);
      const u = smoothstep(0, 30, t);
      setAtmosphere(
        scene,
        lights,
        0x483229,
        24,
        130,
        0xffa25e,
        2.15,
        [-22, 14, -26],
        0x8b6250,
        0x2e201a,
        0.72,
      );

      // Flickering controlled harbour flames & rising smoke plumes along dockside warehouses
      for (let i = 0; i < 5; i++) {
        const flame = cityStage.fireGroup.getObjectByName(`fire-tongue-${i}`);
        if (flame) {
          const fl = 0.86 + 0.24 * Math.sin(globalTimeSec * 9.5 + i * 2.1);
          flame.scale.set(0.95 + 0.1 * Math.cos(globalTimeSec * 7 + i), fl, 0.95);
        }
        for (let p = 0; p < 3; p++) {
          const smoke = cityStage.fireGroup.getObjectByName(`fire-smoke-${i}-${p}`);
          if (smoke) {
            const lift = ((globalTimeSec * 0.65 + p * 0.33 + i * 0.17) % 1) * 4.5;
            smoke.position.y = 5.4 + p * 2.2 + lift;
            smoke.scale.setScalar(0.95 + lift * 0.12);
          }
        }
      }

      lerp3(_camPos, [-20, 12.5, -22], [18, 14.5, -14], u);
      lerp3(_camTarget, [-2, 4.5, 2.5], [1.5, 5.8, 9.0], u);
      const fireArc = Math.sin(Math.PI * u);
      _camPos.x += fireArc * 1.15;
      _camPos.y += fireArc * 0.32;
      _camTarget.x += fireArc * 0.42;
      camera.fov = lerp(42, 38, u);
    }

    // ------------------------------------------------------------------------
    // SEQUENCE 07 (03:00–03:30): THE SERAPEUM AND THE FRAGMENTED END
    //   0-17.5s: 391 CE Monumental Serapeum sanctuary (Judith McKenzie plan)
    //   17.5-24.5s: Late-antique scholarly continuity (Hypatia c. 355-415 CE, distinct era)
    //   24.5-30s: Wide solemn dusk view beneath historical timeline refuting 641 CE myth
    // ------------------------------------------------------------------------
    else if (sequenceIndex === 6) {
      applyActors(6, t);
      if (t >= 17.5 && t < 24.5) {
        demoChamber.visible = true;
        demos.astronomyArmillary.visible = true;
        const u = smoothstep(17.5, 24.5, t);
        const pivot = demos.astronomyArmillary.getObjectByName('armillary-pivot');
        if (pivot) pivot.rotation.y = globalTimeSec * 0.42;
        setAtmosphere(
          scene,
          lights,
          0x161c28,
          14,
          44,
          0xd8c9a8,
          2.35,
          [8, 11, 7],
          0x7892b5,
          0x272a36,
          0.78,
        );
        lerp3(_camPos, [-3.6, 2.8, 4.6], [3.2, 2.5, 4.4], u);
        _camPos.y += Math.sin(Math.PI * u) * 0.14;
        _camTarget.set(0, 1.85, 0);
        camera.fov = 37;
      } else {
        serapeum.visible = true;
        const u = t < 17.5 ? smoothstep(0, 17.5, t) : smoothstep(24.5, 30.0, t);
        setAtmosphere(
          scene,
          lights,
          0x4c4246,
          26,
          115,
          0xffbf82,
          2.1,
          [22, 16, 18],
          0x8f7d86,
          0x3c322e,
          0.78,
        );
        for (let sm = 0; sm < 4; sm++) {
          const plume = serapeum.getObjectByName(`serapeum-smoke-${sm}`);
          if (plume) {
            plume.position.y = 8.6 + sm * 1.4 + Math.sin(globalTimeSec * 0.8 + sm) * 0.6;
          }
        }
        if (t < 17.5) {
          lerp3(_camPos, [15, 7.2, 24], [-10, 8.8, 18], u);
          lerp3(_camTarget, [0, 4.4, -1.5], [-1.5, 4.8, -2.5], u);
          const sanctuaryArc = Math.sin(Math.PI * u);
          _camPos.x += sanctuaryArc * 0.72;
          _camPos.y += sanctuaryArc * 0.22;
        } else {
          lerp3(_camPos, [-12, 10.5, 22], [-18, 13.0, 28], u);
          _camTarget.set(-2, 4.5, -2.5);
        }
        camera.fov = 40;
      }
    }

    // ------------------------------------------------------------------------
    // SEQUENCE 08 (03:30–04:00): THE KNOWLEDGE WE STILL SEEK
    //   0-10.5s: Luminous golden ancient papyrus scroll close-up
    //   10.5-30s: Radiant reveal of modern Bibliotheca Alexandrina & Mediterranean coast
    //             with serene upper sky framing for the exact 3-line final title card
    // ------------------------------------------------------------------------
    else {
      if (t < 10.5) {
        finale.scrollHero.visible = true;
        const u = smoothstep(0, 10.5, t);
        setAtmosphere(
          scene,
          lights,
          0x241d15,
          12,
          40,
          0xffe5b0,
          2.7,
          [6, 10, 6],
          0xf2d9b4,
          0x4c3a27,
          0.9,
        );
        lerp3(_camPos, [-1.8, 2.35, 2.8], [1.4, 2.0, 2.6], u);
        lerp3(_camTarget, [-0.4, 0.12, 0.0], [0.35, 0.12, 0.0], u);
        _camPos.y += Math.sin(Math.PI * u) * 0.08;
        camera.fov = 34;
      } else {
        finale.bibliotheca.visible = true;
        const u = smoothstep(10.5, 30.0, t);
        setAtmosphere(
          scene,
          lights,
          0x78b4db,
          45,
          190,
          0xfff4d8,
          2.75,
          [28, 30, 18],
          0xaed8f5,
          0x7d8a96,
          0.95,
        );
        // Glide smoothly around the iconic tilted sun-disc roof & carved granite wall,
        // tilting upward cleanly at the end (t > 22s) so the 3-line title card sits over serene Mediterranean sky
        lerp3(_camPos, [22, 11.5, 24], [-14, 15.5, 32], u);
        lerp3(_camTarget, [0, 3.8, 2.0], [0, 9.2, 2.0], u);
        const bibliothecaArc = Math.sin(Math.PI * u);
        _camPos.x += bibliothecaArc * 1.05;
        _camPos.y += bibliothecaArc * 0.42;
        _camTarget.y += bibliothecaArc * 0.18;
        camera.fov = lerp(42, 38, u);
      }
    }

    camera.position.copy(_camPos);
    camera.lookAt(_camTarget);
    camera.updateProjectionMatrix();
  };

  return { group: root, update };
}
