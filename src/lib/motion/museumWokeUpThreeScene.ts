import * as THREE from 'three';
import {
  applyBoltFace,
  applyBoltLocomotion,
  applyDinoLocomotion,
  applyMayaExpression,
  applyMayaLocomotion,
  createBoltRig,
  createMayaRig,
  createMechanicalDinosaurRig,
  resetBoltPose,
  resetDinoPose,
  resetMayaPose,
  setDinoState,
  type BoltRig,
  type MayaRig,
  type MechanicalDinosaurRig,
  type TrackResourceFn,
} from './museumWokeUpCharacters';
import {
  createMuseumEnvironment,
  MUSEUM_LANDMARKS,
  updateExhibitNetSag,
  type MuseumEnvironmentRig,
} from './museumWokeUpEnvironment';

export const MUSEUM_WOKE_UP_SHOT_COUNT = 8;
export const MUSEUM_WOKE_UP_SHOT_DURATION_SEC = 15;
export const MUSEUM_WOKE_UP_TOTAL_DURATION_MS =
  MUSEUM_WOKE_UP_SHOT_COUNT * MUSEUM_WOKE_UP_SHOT_DURATION_SEC * 1000; // 120,000ms

export interface MuseumWokeUpFilmRig {
  scene: THREE.Scene;
  env: MuseumEnvironmentRig;
  maya: MayaRig;
  bolt: BoltRig;
  dino: MechanicalDinosaurRig;
  keyLight: THREE.DirectionalLight;
  hemiLight: THREE.HemisphereLight;
  galleryBounceLight: THREE.DirectionalLight;
  alertSpotLight: THREE.PointLight;
  chargingBayLight: THREE.PointLight;
}

const _tmpVecA = new THREE.Vector3();
const _tmpVecB = new THREE.Vector3();

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * clamp(t, 0, 1);
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function setCam(
  camera: THREE.PerspectiveCamera,
  pos: [number, number, number],
  look: [number, number, number],
  fov = 42,
): void {
  camera.position.set(pos[0], pos[1], pos[2]);
  camera.fov = fov;
  camera.updateProjectionMatrix();
  camera.lookAt(look[0], look[1], look[2]);
}

function updateSparkBurst(env: MuseumEnvironmentRig, origin: THREE.Vector3, timeSec: number, intensity: number): void {
  if (intensity <= 0.02) {
    env.sparkGroup.visible = false;
    return;
  }
  env.sparkGroup.visible = true;
  env.sparkGroup.position.copy(origin);
  for (let i = 0; i < env.sparkMeshes.length; i++) {
    const sp = env.sparkMeshes[i];
    const cycle = (timeSec * 2.8 + i * 0.17) % 1;
    const angle = i * 2.39996 + Math.floor(timeSec * 2.8) * 0.7;
    const speed = 0.65 + (i % 4) * 0.28;
    const r = cycle * speed * intensity;
    const y = cycle * 0.55 - cycle * cycle * 0.95;
    sp.position.set(Math.cos(angle) * r, y, Math.sin(angle) * r * 0.8 + 0.18);
    sp.rotation.set(angle, cycle * 4, i);
    const sc = Math.max(0.01, (1 - cycle) * intensity);
    sp.scale.set(sc, sc, sc * 1.4);
  }
}

function applyChargingStationOnline(env: MuseumEnvironmentRig, rig: MuseumWokeUpFilmRig, powered: boolean, timeSec: number): void {
  if (powered) {
    const pulse = 0.75 + 0.25 * Math.sin(timeSec * 3.6);
    env.chargingConduitMat.color.set('#34d399');
    env.chargingConduitMat.emissive.set('#059669');
    env.chargingConduitMat.emissiveIntensity = 0.75 * pulse;
    if (env.chargingScreenMat.map !== env.chargingScreenActiveTex) {
      env.chargingScreenMat.map = env.chargingScreenActiveTex;
      env.chargingScreenMat.needsUpdate = true;
    }
    env.chargingScreenMat.emissive.set('#064e3b');
    env.chargingScreenMat.emissiveIntensity = 0.5;
    rig.chargingBayLight.color.set('#34d399');
    rig.chargingBayLight.intensity = 1.15;
  } else {
    const blink = 0.55 + 0.45 * Math.sin(timeSec * 4.5);
    env.chargingConduitMat.color.set('#f59e0b');
    env.chargingConduitMat.emissive.set('#b45309');
    env.chargingConduitMat.emissiveIntensity = 0.62 * blink;
    if (env.chargingScreenMat.map !== env.chargingScreenMissingTex) {
      env.chargingScreenMat.map = env.chargingScreenMissingTex;
      env.chargingScreenMat.needsUpdate = true;
    }
    env.chargingScreenMat.emissive.set('#451a03');
    env.chargingScreenMat.emissiveIntensity = 0.42;
    rig.chargingBayLight.color.set('#f59e0b');
    rig.chargingBayLight.intensity = 0.9;
  }
}

function resetEnvironmentDefaults(env: MuseumEnvironmentRig): void {
  env.redButtonCap.position.y = MUSEUM_LANDMARKS.redButtonRestY;
  env.redButtonMat.emissiveIntensity = 0.42;
  env.consoleScreenMat.emissiveIntensity = 0.4;
  env.consoleHatchDoor.rotation.y = -2.1;
  env.galleryLampMat.emissiveIntensity = 0.58;
  for (const m of env.interactiveScreenMats) {
    m.emissiveIntensity = 0.32;
  }

  for (const st of env.plinthStanchionsFront) {
    st.rotation.set(0, 0, 0);
    st.position.y = 0;
  }

  env.tipCaseWest.position.copy(MUSEUM_LANDMARKS.tipCaseWestPos);
  env.tipCaseWest.rotation.set(0, 0, 0);
  env.tipCaseEast.position.copy(MUSEUM_LANDMARKS.tipCaseEastPos);
  env.tipCaseEast.rotation.set(0, 0, 0);

  env.magneticWrench.visible = true;
  env.magneticWrench.position.set(
    MUSEUM_LANDMARKS.maintenanceCartPos.x,
    0.92,
    MUSEUM_LANDMARKS.maintenanceCartPos.z,
  );
  env.magneticWrench.rotation.set(Math.PI / 2, 0.35, 0);

  env.exhibitNet.visible = false;
  env.netRackHangingProxy.visible = true;
  updateExhibitNetSag(env, 0);

  env.lockerDoor.rotation.y = 0;
  env.powerCell.visible = true;
  env.powerCell.position.set(
    MUSEUM_LANDMARKS.powerLockerPos.x,
    0.96,
    MUSEUM_LANDMARKS.powerLockerPos.z + 0.08,
  );
  env.powerCell.rotation.set(0, 0, 0);

  for (const b of env.bonePile) {
    b.mesh.position.copy(b.restPos);
    b.mesh.rotation.copy(b.restRot);
  }

  env.sparkGroup.visible = false;
  env.sneezeGroup.visible = false;
  env.sneezeMat.opacity = 0;
}

export function buildMuseumWokeUpFilmRig(
  scene: THREE.Scene,
  track: TrackResourceFn,
): MuseumWokeUpFilmRig {
  // Rich warm-slate Beaux-Arts Natural History Museum atmosphere (cinematic contrast, ZERO milky washout)
  scene.background = new THREE.Color('#161b24');
  scene.fog = new THREE.Fog('#161b24', 28, 64);
  scene.environmentIntensity = 0.62;

  // Balanced 3-point architectural gallery lighting (controlled photographic exposure)
  const hemiLight = new THREE.HemisphereLight('#c4d8f2', '#473c30', 0.48);
  scene.add(hemiLight);

  const keyLight = new THREE.DirectionalLight('#ffe9c8', 1.25);
  keyLight.position.set(10, 18, 12);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(1024, 1024);
  keyLight.shadow.camera.near = 2;
  keyLight.shadow.camera.far = 48;
  keyLight.shadow.camera.left = -16;
  keyLight.shadow.camera.right = 16;
  keyLight.shadow.camera.top = 18;
  keyLight.shadow.camera.bottom = -18;
  keyLight.shadow.bias = -0.0005;
  keyLight.shadow.normalBias = 0.02;
  scene.add(keyLight);

  const galleryBounceLight = new THREE.DirectionalLight('#8eb4db', 0.34);
  galleryBounceLight.position.set(-12, 9, -10);
  scene.add(galleryBounceLight);

  // Controlled museum warm accent spot on the central dinosaur exhibit & charging bay light
  const alertSpotLight = new THREE.PointLight('#ffdf9e', 2.4, 24, 1.5);
  alertSpotLight.position.set(0, 8.8, -3.5);
  scene.add(alertSpotLight);

  const chargingBayLight = new THREE.PointLight('#f59e0b', 1.4, 14, 1.6);
  chargingBayLight.position.set(0, 4.4, -15.6);
  scene.add(chargingBayLight);

  const env = createMuseumEnvironment(track);
  scene.add(env.root);

  const maya = createMayaRig(track);
  scene.add(maya.root);

  const bolt = createBoltRig(track);
  scene.add(bolt.root);

  const dino = createMechanicalDinosaurRig(track);
  scene.add(dino.root);

  return {
    scene,
    env,
    maya,
    bolt,
    dino,
    keyLight,
    hemiLight,
    galleryBounceLight,
    alertSpotLight,
    chargingBayLight,
  };
}

// =============================================================================
// SHOT 01 — THE DISCOVERY (00:00 – 00:15)
// =============================================================================
function animateShot01Discovery(
  rig: MuseumWokeUpFilmRig,
  t: number,
  camera: THREE.PerspectiveCamera,
): void {
  const { maya, bolt, dino, env } = rig;

  rig.keyLight.intensity = 1.22;
  rig.hemiLight.intensity = 0.46;
  rig.alertSpotLight.intensity = 2.6;
  rig.alertSpotLight.color.set('#ffe4b5');
  applyChargingStationOnline(env, rig, false, t);

  // Dormant Mechanical Dinosaur stands motionless on central marble plinth
  dino.root.position.set(
    MUSEUM_LANDMARKS.dinoPlinthPos.x,
    MUSEUM_LANDMARKS.dinoPlinthHeight,
    MUSEUM_LANDMARKS.dinoPlinthPos.z,
  );
  dino.root.rotation.y = 0.22;
  setDinoState(dino, 'dormant', t, 0);
  dino.neckBase.rotation.x = -0.06;
  dino.head.rotation.x = 0.08;
  dino.head.rotation.y = -0.1;

  // Bolt positioned at the -X service hatch of the Control Console (2.6, 0, 4.2)
  bolt.root.position.set(1.62, 0, 4.22);
  bolt.smallWrench.visible = true;

  if (t < 8.4) {
    bolt.root.rotation.y = Math.PI / 2;
    const workWave = Math.sin(t * 7.2);
    bolt.body.rotation.x = 0.14 + Math.sin(t * 3.6) * 0.03;
    bolt.shoulderR.rotation.set(-1.15 + workWave * 0.24, 0, -0.12);
    bolt.elbowR.rotation.x = -0.55 + workWave * 0.18;
    bolt.shoulderL.rotation.set(-0.85, 0, 0.22);
    bolt.elbowL.rotation.x = -0.45;
    bolt.head.rotation.set(0.12, Math.sin(t * 2.1) * 0.14, Math.sin(t * 3.2) * 0.08);
    bolt.antenna.rotation.z = Math.sin(t * 5.2) * 0.14;
    applyBoltFace(bolt, 'curious', t);
  } else if (t < 10.2) {
    const noticeU = smoothstep(8.4, 9.6, t);
    bolt.root.rotation.y = lerp(Math.PI / 2, -0.68, smoothstep(9.0, 10.2, t));
    bolt.head.rotation.y = lerp(0, -0.95, smoothstep(8.4, 9.1, t)) * (1 - smoothstep(9.1, 10.2, t));
    bolt.head.rotation.x = -0.18 * noticeU;
    bolt.body.position.y = 0.28 + Math.sin(noticeU * Math.PI) * 0.08;
    bolt.shoulderR.rotation.set(-0.9 - noticeU * 0.4, 0, -0.2);
    bolt.shoulderL.rotation.set(-0.5 - noticeU * 0.5, 0, 0.25);
    applyBoltFace(bolt, 'shocked', t);
  } else {
    const waveU = t - 10.2;
    bolt.root.rotation.y = -0.78;
    bolt.head.rotation.set(-0.14, 0.08 * Math.sin(waveU * 2.4), 0.1 * Math.sin(waveU * 3.2));
    bolt.shoulderL.rotation.set(-2.35, 0, 0.28 + Math.sin(waveU * 9.5) * 0.34);
    bolt.elbowL.rotation.x = -0.32;
    bolt.shoulderR.rotation.set(-0.65, 0, -0.18);
    bolt.elbowR.rotation.x = -0.45;
    bolt.body.position.y = 0.28 + Math.abs(Math.sin(waveU * 4.2)) * 0.025;
    bolt.antenna.rotation.z = Math.sin(waveU * 8.5) * 0.22;
    applyBoltFace(bolt, 'happy', t);
  }

  // Maya walks naturally across the checkered floor from south-west hall -> console discovery
  const walkU = smoothstep(0.6, 8.8, t);
  const startX = -2.25;
  const startZ = 8.45;
  const endX = 0.45;
  const endZ = 4.95;
  const curX = lerp(startX, endX, walkU);
  const curZ = lerp(startZ, endZ, walkU);
  maya.root.position.set(curX, 0, curZ);

  const walkHeading = Math.atan2(endX - startX, endZ - startZ);
  const inspectHeading = Math.atan2(1.75 - endX, 4.25 - endZ);
  maya.root.rotation.y = lerp(walkHeading, inspectHeading, smoothstep(8.2, 9.6, t));

  if (t < 8.8) {
    const dist = Math.hypot(curX - startX, curZ - startZ);
    const speedRamp = smoothstep(0.6, 1.4, t) * (1 - smoothstep(7.9, 8.8, t));
    applyMayaLocomotion(maya, dist * 4.4, speedRamp, false);

    const lookDino = 1 - smoothstep(4.2, 5.6, t);
    maya.head.rotation.x = lerp(-0.04, -0.26, lookDino);
    maya.head.rotation.y = lerp(0.18, -0.35, lookDino);
    applyMayaExpression(maya, t < 5.0 ? 'happy' : 'curious', t, lookDino ? -0.3 : 0.35, lookDino ? 0.4 : -0.1);
  } else {
    const crouchU = smoothstep(8.8, 10.6, t);
    maya.hips.position.y = lerp(0.64, 0.56, crouchU);
    maya.hipL.rotation.x = -0.36 * crouchU;
    maya.kneeL.rotation.x = 0.68 * crouchU;
    maya.footL.rotation.x = -0.32 * crouchU;
    maya.hipR.rotation.x = -0.28 * crouchU;
    maya.kneeR.rotation.x = 0.54 * crouchU;
    maya.footR.rotation.x = -0.26 * crouchU;
    maya.spine.rotation.x = 0.28 * crouchU;
    maya.head.rotation.x = 0.08 * crouchU;
    maya.head.rotation.y = lerp(0.08, 0.14, smoothstep(11.8, 14.2, t));

    if (t < 11.8) {
      const waveT = t - 10.2;
      maya.shoulderR.rotation.set(-1.75 * crouchU, 0, -0.25 - Math.sin(waveT * 8.0) * 0.28 * smoothstep(10.0, 10.6, t));
      maya.elbowR.rotation.x = -0.55 * crouchU;
      maya.shoulderL.rotation.set(-0.35 * crouchU, 0, 0.16);
      maya.elbowL.rotation.x = -0.35 * crouchU;
      applyMayaExpression(maya, 'happy', t, 0.15, -0.2);
    } else {
      const pointU = smoothstep(11.8, 13.4, t);
      maya.shoulderR.rotation.set(lerp(-1.4, -1.05, pointU), 0.18 * pointU, -0.1);
      maya.elbowR.rotation.x = lerp(-0.5, -0.18, pointU);
      maya.shoulderL.rotation.set(-0.35, 0, 0.16);
      applyMayaExpression(maya, 'curious', t, 0.45, -0.05);
    }
  }

  env.redButtonMat.emissiveIntensity = 0.42 + 0.18 * Math.sin(t * 3.5);

  if (t < 5.8) {
    const u = smoothstep(0, 5.8, t);
    setCam(
      camera,
      [lerp(-5.4, -2.2, u), lerp(4.2, 1.85, u), lerp(11.8, 7.2, u)],
      [lerp(-0.4, 0.65, u), lerp(1.9, 1.05, u), lerp(-0.5, 4.4, u)],
      lerp(45, 41, u),
    );
  } else {
    const u = smoothstep(5.8, 15.0, t);
    setCam(
      camera,
      [lerp(-2.2, 0.55, u), lerp(1.85, 1.22, u), lerp(7.2, 2.05, u)],
      [lerp(0.65, 1.15, u), lerp(1.05, 0.86, u), lerp(4.4, 4.55, u)],
      lerp(41, 40, u),
    );
  }
}

// =============================================================================
// SHOT 02 — THE BUTTON (00:15 – 00:30)
// Maya walks to the Console, asks "What does this button do?", physically depresses
// the red button, lights wake up, Dinosaur turns its HEAD first before moving its body,
// and Maya & Bolt spin around in shock!
// =============================================================================
function animateShot02Button(
  rig: MuseumWokeUpFilmRig,
  t: number,
  camera: THREE.PerspectiveCamera,
): void {
  const { maya, bolt, dino, env } = rig;

  applyChargingStationOnline(env, rig, false, t + 15);

  // Physical button depression timing: finger contacts at 5.7s, visibly depressed onto bezel at 6.1s!
  const pressDown = smoothstep(5.65, 6.12, t);
  const pressBounce = 1 - smoothstep(6.7, 7.15, t) * 0.3;
  const buttonDepth = pressDown * pressBounce * 0.03;
  env.redButtonCap.position.y = MUSEUM_LANDMARKS.redButtonRestY - buttonDepth;

  const activated = smoothstep(6.05, 7.2, t);
  env.redButtonMat.emissiveIntensity = lerp(0.45, 1.05, activated);
  env.consoleScreenMat.emissiveIntensity = lerp(0.4, 0.92, activated);
  env.galleryLampMat.emissiveIntensity = lerp(0.55, 1.05, activated);
  for (const m of env.interactiveScreenMats) {
    m.emissiveIntensity = lerp(0.32, 0.88, activated);
  }

  // Lighting responds dramatically yet with controlled exposure (NO blown-out highlights!)
  rig.keyLight.intensity = lerp(1.18, 1.38, activated);
  rig.hemiLight.intensity = lerp(0.45, 0.56, activated);
  rig.alertSpotLight.color.set(activated > 0.5 ? '#ffbe55' : '#ffe4b5');
  rig.alertSpotLight.intensity = lerp(2.2, 3.6, activated);

  // Maya steps up closely beside the Red Button (world 2.32, 1.088, 4.36)
  const stepU = smoothstep(0.0, 2.0, t);
  const mayaX = lerp(1.55, 2.28, stepU);
  const mayaZ = lerp(5.1, 4.78, stepU);
  maya.root.position.set(mayaX, 0, mayaZ);

  if (t < 10.6) {
    // Facing north (-Z) toward the Red Button console
    maya.root.rotation.y = lerp(2.55, Math.PI, stepU);
    if (t < 2.0) {
      applyMayaLocomotion(maya, stepU * 3.8, smoothstep(0, 0.4, t) * (1 - smoothstep(1.5, 2.0, t)), false);
    }
    maya.spine.rotation.x = 0.16 * smoothstep(1.8, 3.2, t);
    maya.head.rotation.x = 0.22 * smoothstep(1.8, 3.0, t);

    // Maya asks "What does this button do?" (2.0s - 4.6s) while leaning curiously over button
    const talking = t >= 2.0 && t <= 4.55;
    // Right arm lifts up over the desk edge & presses straight down onto the bright Red Button cap!
    const reachUp = smoothstep(4.2, 5.55, t);
    const pushDown = smoothstep(5.55, 6.15, t);
    const recoil = smoothstep(6.7, 7.6, t);
    maya.shoulderR.rotation.set(
      lerp(-0.25, -1.68, reachUp) + pushDown * 0.18 - recoil * 0.35,
      -0.14 * reachUp,
      -0.06,
    );
    maya.elbowR.rotation.x = lerp(-0.2, -0.18, reachUp) + pushDown * 0.12 - recoil * 0.45;
    maya.shoulderL.rotation.set(-0.25, 0, 0.14);

    applyMayaExpression(
      maya,
      t < 6.2 ? 'curious' : 'surprised',
      t,
      0,
      -0.25,
      talking,
    );
  } else {
    // Maya hears the giant Dinosaur creak behind/across the hall — spins around & stares UP in shock!
    const spinU = smoothstep(10.6, 11.7, t);
    maya.root.rotation.y = lerp(Math.PI, Math.PI + 0.34, spinU);
    maya.spine.rotation.x = lerp(0.1, -0.12, spinU);
    maya.head.rotation.x = lerp(0.15, -0.34, spinU); // Looking UP at giant dinosaur
    maya.shoulderL.rotation.set(-1.05 * spinU, 0, 0.35 * spinU);
    maya.elbowL.rotation.x = -0.95 * spinU;
    maya.shoulderR.rotation.set(-1.15 * spinU, 0, -0.32 * spinU);
    maya.elbowR.rotation.x = -0.92 * spinU;
    maya.hips.position.y = 0.64 - Math.sin(spinU * Math.PI) * 0.04;
    applyMayaExpression(maya, 'scared', t, 0, 0.45, false);
  }

  // Bolt stands beside the console (-X side at 1.48, 0, 4.45), frantically trying to stop Maya, then spins in shock!
  bolt.root.position.set(1.48, 0, 4.45);
  if (t < 3.6) {
    bolt.root.rotation.y = 1.25;
    bolt.head.rotation.set(-0.22, -0.15, 0);
    bolt.shoulderR.rotation.set(-0.7, 0, -0.15);
    applyBoltFace(bolt, 'curious', t);
  } else if (t < 7.5) {
    // Frantic arm-waving "NO DON'T PRESS IT!"
    bolt.root.rotation.y = 1.25;
    const panic = Math.sin(t * 15);
    bolt.body.position.y = 0.28 + Math.abs(Math.sin(t * 8)) * 0.055;
    bolt.shoulderL.rotation.set(-2.45 + panic * 0.35, 0, 0.35);
    bolt.shoulderR.rotation.set(-2.45 - panic * 0.35, 0, -0.35);
    bolt.head.rotation.set(-0.24, panic * 0.14, 0);
    bolt.antenna.rotation.z = panic * 0.32;
    applyBoltFace(bolt, 'shocked', t);
  } else {
    // Spins toward the awakening Dinosaur with terrified trembling
    const turnU = smoothstep(8.2, 9.4, t);
    bolt.root.rotation.y = lerp(1.25, Math.PI + 0.18, turnU);
    bolt.head.rotation.x = -0.35 * turnU;
    bolt.shoulderL.rotation.set(-1.35 * turnU, 0, 0.42);
    bolt.shoulderR.rotation.set(-1.35 * turnU, 0, -0.42);
    bolt.body.rotation.z = Math.sin(t * 22) * 0.04 * smoothstep(10.0, 12.0, t);
    applyBoltFace(bolt, 'shocked', t);
  }

  // CRITICAL REQUIREMENT: Dinosaur moves its HEAD FIRST (7.6–10.8s) before moving its BODY (10.8–14.8s)!
  dino.root.position.set(
    MUSEUM_LANDMARKS.dinoPlinthPos.x,
    MUSEUM_LANDMARKS.dinoPlinthHeight,
    MUSEUM_LANDMARKS.dinoPlinthPos.z,
  );
  const headWake = smoothstep(7.6, 10.6, t);
  const bodyWake = smoothstep(10.8, 14.5, t);
  dino.root.rotation.y = lerp(0.22, 0.32, bodyWake);

  if (t < 7.2) {
    setDinoState(dino, 'dormant', t, 0);
    dino.neckBase.rotation.x = -0.06;
    dino.head.rotation.set(0.08, -0.1, 0);
  } else {
    setDinoState(dino, 'malfunction', t + 15, smoothstep(8.0, 11.0, t) * 1.1);
    // Head lifts, turns directly toward Maya & Bolt at console FIRST!
    dino.neckBase.rotation.set(lerp(-0.06, 0.14, headWake), lerp(0, 0.24, headWake), 0);
    dino.head.rotation.set(lerp(0.08, 0.22, headWake), lerp(-0.1, 0.34, headWake), Math.sin(t * 6) * 0.04 * headWake);
    dino.jaw.rotation.x = 0.38 * smoothstep(11.4, 13.8, t);

    // Body/pelvis/tail creaks awake AFTER the head turn!
    dino.pelvis.position.y = 2.42 - Math.sin(bodyWake * Math.PI) * 0.18;
    dino.torso.rotation.x = 0.14 * bodyWake;
    for (let i = 0; i < dino.tailSegments.length; i++) {
      dino.tailSegments[i].rotation.y = Math.sin(t * 2.4 - i * 0.5) * 0.14 * bodyWake;
    }
    for (let i = 0; i < dino.spineGears.length; i++) {
      dino.spineGears[i].rotation.x = (t - 7.2) * (i % 2 === 0 ? 2.4 : -2.6) * headWake;
    }
    // Small sparks on chest as malfunction begins
    if (bodyWake > 0.2) {
      _tmpVecA.set(0.4, 2.95, -2.65);
      updateSparkBurst(env, _tmpVecA, t, bodyWake * 0.9);
    }
  }

  // Camera: Unobstructed side-front 3/4 view showing Maya's face, extended arm physically pressing the Red Button,
  // AND Bolt frantically waving (0-7.2s), then sweeping smoothly around to reveal the towering Dinosaur waking up!
  if (t < 7.2) {
    const u = smoothstep(0, 7.2, t);
    setCam(
      camera,
      [lerp(0.45, 0.72, u), lerp(1.42, 1.32, u), lerp(3.35, 3.65, u)],
      [lerp(2.15, 2.24, u), lerp(1.06, 1.05, u), lerp(4.52, 4.44, u)],
      lerp(42, 38, u),
    );
  } else {
    const u = smoothstep(7.2, 15.0, t);
    setCam(
      camera,
      [lerp(0.72, 2.65, u), lerp(1.32, 1.52, u), lerp(3.65, 7.35, u)],
      [lerp(2.24, 0.35, u), lerp(1.05, 2.45, u), lerp(4.44, -4.1, u)],
      lerp(38, 46, u),
    );
  }
}

// =============================================================================
// SHOT 03 — THE CHASE (00:30 – 00:45)
// Dinosaur steps off its plinth crushing front stanchions, roars, and chases Maya
// & Bolt sprinting together down the grand museum corridor!
// =============================================================================
function animateShot03Chase(
  rig: MuseumWokeUpFilmRig,
  t: number,
  camera: THREE.PerspectiveCamera,
): void {
  const { maya, bolt, dino, env } = rig;

  rig.keyLight.intensity = 1.32;
  rig.hemiLight.intensity = 0.5;
  rig.alertSpotLight.color.set('#ffaa44');
  rig.alertSpotLight.intensity = 3.2;
  env.galleryLampMat.emissiveIntensity = 1.0;
  for (const m of env.interactiveScreenMats) m.emissiveIntensity = 0.85;
  applyChargingStationOnline(env, rig, false, t + 30);

  // Dinosaur breaks free from plinth & roars (0-5.0s), then cuts cleanly to the open North Atrium
  // (Z = -8.4 -> -11.4, completely clear of central plinth!) pursuing sprinting Maya & Bolt!
  setDinoState(dino, 'malfunction', t + 30, 1.25);

  // Crush & topple front velvet stanchions as Dino steps down!
  const crushU = smoothstep(1.2, 2.5, t);
  env.plinthStanchionsFront[0].rotation.x = crushU * 1.48;
  env.plinthStanchionsFront[0].rotation.z = -crushU * 0.35;
  env.plinthStanchionsFront[1].rotation.x = crushU * 1.44;
  env.plinthStanchionsFront[1].rotation.z = crushU * 0.42;

  let dinoX = 0.0;
  let dinoZ = MUSEUM_LANDMARKS.dinoPlinthPos.z;
  let mayaX = 0.85;
  let mayaZ = 3.4;

  if (t < 5.0) {
    const stepOffU = smoothstep(0.4, 3.2, t);
    dinoX = 0.0;
    dinoZ = lerp(MUSEUM_LANDMARKS.dinoPlinthPos.z, -1.2, stepOffU);
    const dinoY = lerp(MUSEUM_LANDMARKS.dinoPlinthHeight, 0, stepOffU);
    dino.root.position.set(dinoX, dinoY, dinoZ);
    dino.root.rotation.y = 0.25;

    if (t < 3.2) {
      applyDinoLocomotion(dino, stepOffU * Math.PI * 1.4, smoothstep(0.3, 1.0, t), t + 30, 0.15);
    } else {
      const roarU = Math.sin(smoothstep(3.0, 5.0, t) * Math.PI);
      applyDinoLocomotion(dino, Math.PI * 1.4, 0.15, t + 30, 0.1);
      dino.neckBase.rotation.x = -0.32 * roarU;
      dino.head.rotation.x = -0.25 * roarU;
      dino.jaw.rotation.x = 0.68 * roarU;
      for (let i = 0; i < dino.spineGears.length; i++) {
        dino.spineGears[i].rotation.x = t * 5.2 * (i % 2 === 0 ? 1 : -1);
      }
    }

    _tmpVecA.set(dinoX, 2.75, dinoZ + 1.8);
    updateSparkBurst(env, _tmpVecA, t + 30, 1.0);

    const runEarly = smoothstep(2.2, 5.0, t);
    mayaX = lerp(0.85, -1.8, runEarly);
    mayaZ = lerp(3.4, 0.8, runEarly);
    maya.root.position.set(mayaX, 0, mayaZ);
    maya.root.rotation.y = lerp(Math.PI + 0.25, Math.PI - 0.5, smoothstep(1.4, 2.6, t));
    bolt.root.position.set(mayaX + 0.85, 0, mayaZ + 0.48);
    bolt.root.rotation.y = maya.root.rotation.y;

    if (t < 2.4) {
      maya.shoulderL.rotation.set(-1.1, 0, 0.35);
      maya.shoulderR.rotation.set(-1.1, 0, -0.35);
      applyMayaExpression(maya, 'scared', t, 0, 0.3);
      bolt.shoulderL.rotation.set(-1.4, 0, 0.4);
      bolt.shoulderR.rotation.set(-1.4, 0, -0.4);
      applyBoltFace(bolt, 'shocked', t);
    } else {
      const dist = Math.hypot(mayaX - 0.85, mayaZ - 3.4);
      applyMayaLocomotion(maya, dist * 3.85, smoothstep(2.2, 3.0, t), true);
      applyMayaExpression(maya, 'scared', t, -0.35, 0.25);
      applyBoltLocomotion(bolt, dist * 5.6, smoothstep(2.2, 3.0, t), true);
      applyBoltFace(bolt, 'worried', t);
    }

    const u = smoothstep(0, 5.0, t);
    setCam(
      camera,
      [lerp(-3.8, -4.4, u), lerp(1.15, 1.55, u), lerp(2.2, 1.6, u)],
      [lerp(0.1, 0.0, u), lerp(2.45, 2.75, u), lerp(-4.2, -2.0, u)],
      lerp(46, 48, u),
    );
  } else {
    // Open North Atrium full-speed chase (completely north of plinth — ZERO plinth or plaque occlusion!)
    const chaseU = smoothstep(5.0, 15.0, t);
    dinoX = lerp(0.85, 0.45, chaseU);
    dinoZ = lerp(-8.15, -10.85, chaseU);
    dino.root.position.set(dinoX, 0, dinoZ);
    dino.root.rotation.y = Math.PI + 0.08;

    const dinoDist = Math.abs(dinoZ - -8.15);
    applyDinoLocomotion(dino, dinoDist * 2.2 + 2.0, 1.0, t + 30, 0.25);
    dino.neckBase.rotation.x = 0.16;
    dino.jaw.rotation.x = 0.24 + 0.16 * Math.abs(Math.sin(t * 4.5));

    _tmpVecA.set(dinoX, 2.65, dinoZ - 1.75);
    updateSparkBurst(env, _tmpVecA, t + 30, 1.05);

    mayaX = lerp(-1.45, -2.25, chaseU) + Math.sin(t * 1.6) * 0.14;
    mayaZ = lerp(-9.4, -13.6, chaseU);
    maya.root.position.set(mayaX, 0, mayaZ);
    maya.root.rotation.y = Math.PI + 0.06;

    const boltX = mayaX + 0.92;
    const boltZ = mayaZ + 0.52;
    bolt.root.position.set(boltX, 0, boltZ);
    bolt.root.rotation.y = maya.root.rotation.y;

    const runDist = Math.abs(mayaZ - -9.4) + 3.0;
    applyMayaLocomotion(maya, runDist * 4.1, 1.0, true);
    const glanceBack = Math.max(0, Math.sin(t * 1.7));
    maya.head.rotation.y = -1.05 * glanceBack;
    maya.head.rotation.x = -0.18 * glanceBack;
    applyMayaExpression(maya, 'scared', t, -0.4 * glanceBack, 0.25);

    applyBoltLocomotion(bolt, runDist * 5.8, 1.0, true);
    bolt.head.rotation.y = -1.15 * Math.max(0, Math.cos(t * 1.9));
    bolt.head.rotation.x = -0.22;
    applyBoltFace(bolt, 'worried', t);

    const footShake = Math.sin(t * 14) * 0.035;
    // Wide unobstructed parallel-front tracking camera framing ENTIRE Dinosaur (head to toes!) + sprinting Maya & Bolt!
    setCam(
      camera,
      [mayaX - 3.65, 2.05 + footShake, mayaZ - 3.85],
      [lerp(mayaX + 0.7, dinoX, 0.45), 1.85 + footShake * 0.4, lerp(mayaZ + 0.4, dinoZ, 0.48)],
      52,
    );
  }
}

// =============================================================================
// SHOT 04 — THE REAL PROBLEM (00:45 – 01:00)
// Maya & Bolt duck behind a fossil case; Bolt scans the sparking Dinosaur and
// reveals it is malfunctioning and limping desperately toward the empty Charging Bay!
// =============================================================================
function animateShot04RealProblem(
  rig: MuseumWokeUpFilmRig,
  t: number,
  camera: THREE.PerspectiveCamera,
): void {
  const { maya, bolt, dino, env } = rig;

  rig.keyLight.intensity = 1.26;
  rig.hemiLight.intensity = 0.48;
  rig.alertSpotLight.color.set('#ffbb66');
  rig.alertSpotLight.intensity = 2.6;
  env.galleryLampMat.emissiveIntensity = 0.95;
  applyChargingStationOnline(env, rig, false, t + 45);

  // Stanchions remain knocked down from Shot 03 (strict continuity!)
  env.plinthStanchionsFront[0].rotation.set(1.48, 0, -0.35);
  env.plinthStanchionsFront[1].rotation.set(1.44, 0, 0.42);

  // Dinosaur limps awkwardly down aisle toward the Charging Station Bay (-Z = -16.5) and stumbles!
  setDinoState(dino, 'malfunction', t + 45, 1.5);
  const limpProgress = smoothstep(0.0, 9.5, t);
  const dinoZ = lerp(-9.8, -11.4, limpProgress);
  dino.root.position.set(0.35, 0, dinoZ);
  dino.root.rotation.y = Math.PI + 0.08; // Facing north toward Charging Station Bay!

  const walkAmp = 1 - smoothstep(8.2, 9.8, t);
  applyDinoLocomotion(dino, limpProgress * 5.2, Math.max(0.08, walkAmp), t + 45, 0.85);
  // Dinosaur reaches its mechanical head & torso yearningly toward the Charging Station Bay!
  dino.neckBase.rotation.x = 0.24 + Math.sin(t * 2.2) * 0.06;
  dino.head.rotation.x = -0.14;
  dino.jaw.rotation.x = 0.16 + 0.1 * Math.sin(t * 5);

  _tmpVecA.set(0.35, 2.55, dinoZ - 1.65);
  updateSparkBurst(env, _tmpVecA, t + 45, 1.25);

  // Maya & Bolt crouched safely at the open inner edge of the west ammonite exhibit case (-5.6, 0, -7.2)
  maya.root.position.set(-4.05, 0, -7.55);
  maya.root.rotation.y = 2.48; // Peeking north-east toward the Dinosaur & Charging Bay!
  const peekUp = smoothstep(2.2, 4.6, t);
  maya.hips.position.y = lerp(0.46, 0.58, peekUp);
  maya.hipL.rotation.x = lerp(-0.85, -0.32, peekUp);
  maya.kneeL.rotation.x = lerp(1.45, 0.58, peekUp);
  maya.hipR.rotation.x = lerp(-0.78, -0.28, peekUp);
  maya.kneeR.rotation.x = lerp(1.35, 0.52, peekUp);
  maya.spine.rotation.x = lerp(0.38, 0.16, peekUp);
  maya.head.rotation.y = lerp(0.1, -0.12, smoothstep(10.5, 12.2, t));
  maya.shoulderL.rotation.set(-0.65, 0, 0.15);
  maya.shoulderR.rotation.set(-0.55, 0, -0.15);
  applyMayaExpression(
    maya,
    t < 5.5 ? 'scared' : t < 11.2 ? 'curious' : 'determined',
    t,
    0.2,
    0.1,
  );

  // Bolt pops up cleanly beside Maya, runs blue optical scan cone onto Dinosaur chest, then points at Charging Bay!
  bolt.root.position.set(-3.28, 0, -7.82);
  bolt.root.rotation.y = lerp(2.45, 2.75, smoothstep(10.6, 12.0, t));
  bolt.head.rotation.x = -0.26;
  const scanning = t >= 5.6 && t <= 10.4;
  bolt.scanCone.visible = scanning;
  if (scanning) {
    bolt.scanConeMat.opacity = 0.14 + 0.06 * Math.sin(t * 14);
    bolt.head.rotation.y = Math.sin(t * 3.8) * 0.18;
    bolt.shoulderR.rotation.set(-1.35, 0, -0.18);
    applyBoltFace(bolt, 'scan', t);
  } else if (t > 10.4) {
    const pt = smoothstep(10.4, 11.5, t);
    bolt.shoulderR.rotation.set(-1.85 * pt, -0.2, -0.15);
    bolt.shoulderL.rotation.set(-1.2 * pt, 0.35, 0.25);
    bolt.body.position.y = 0.28 + Math.abs(Math.sin(t * 6.5)) * 0.04;
    bolt.head.rotation.y = lerp(0, -0.75, smoothstep(11.6, 12.8, t));
    applyBoltFace(bolt, 'determined', t);
  } else {
    bolt.body.position.y = 0.24;
    applyBoltFace(bolt, 'worried', t);
  }

  // Camera: Positioned cleanly inside open west-central aisle (ZERO foreground glass case occlusion!),
  // framing Maya & Bolt crouching on the left, Bolt's blue scan hitting the sparking Dinosaur in midground,
  // AND CHARGING BAY 01 glowing clearly in the background!
  if (t < 4.8) {
    const u = smoothstep(0, 4.8, t);
    setCam(
      camera,
      [lerp(-3.4, -3.55, u), lerp(1.18, 1.42, u), lerp(-5.0, -5.2, u)],
      [lerp(-3.6, -1.1, u), lerp(0.88, 1.75, u), lerp(-7.8, -11.4, u)],
      44,
    );
  } else if (t < 11.2) {
    const u = smoothstep(4.8, 11.2, t);
    setCam(
      camera,
      [lerp(-3.55, -3.65, u), lerp(1.42, 1.78, u), lerp(-5.2, -5.35, u)],
      [lerp(-1.1, -0.55, u), lerp(1.75, 2.05, u), lerp(-11.4, -13.6, u)],
      lerp(44, 50, u),
    );
  } else {
    const u = smoothstep(11.2, 15.0, t);
    setCam(
      camera,
      [lerp(-3.65, -2.55, u), lerp(1.78, 1.15, u), lerp(-5.35, -9.2, u)],
      [lerp(-0.55, -3.65, u), lerp(2.05, 0.88, u), lerp(-13.6, -7.65, u)],
      lerp(50, 38, u),
    );
  }
}

// =============================================================================
// SHOT 05 — THE PLAN (01:00 – 01:15)
// Maya sprints to the Maintenance Cart, grabs the Magnetic Wrench, throws it in a
// clean parabolic arc; Bolt catches it in both claws and climbs onto the Dinosaur!
// =============================================================================
function animateShot05ThePlan(
  rig: MuseumWokeUpFilmRig,
  t: number,
  camera: THREE.PerspectiveCamera,
): void {
  const { maya, bolt, dino, env } = rig;

  rig.keyLight.intensity = 1.28;
  rig.hemiLight.intensity = 0.5;
  rig.alertSpotLight.intensity = 2.6;
  env.galleryLampMat.emissiveIntensity = 0.95;
  applyChargingStationOnline(env, rig, false, t + 60);
  env.plinthStanchionsFront[0].rotation.set(1.48, 0, -0.35);
  env.plinthStanchionsFront[1].rotation.set(1.44, 0, 0.42);

  // Dinosaur holds steady mid-north aisle struggling with sparking stabilizer
  dino.root.position.set(0.2, 0, -11.2);
  dino.root.rotation.y = Math.PI + 0.14;
  setDinoState(dino, 'malfunction', t + 60, 1.15);
  applyDinoLocomotion(dino, t * 0.9, 0.22, t + 60, 0.65);
  dino.head.rotation.y = Math.sin(t * 1.4) * 0.22;

  _tmpVecA.set(0.85, 2.85, -10.8);
  updateSparkBurst(env, _tmpVecA, t + 60, 0.95);

  // Maya runs to Maintenance Cart (4.4, 0, -6.0), grabs Magnetic Wrench (3.0-4.3s), winds up & THROWS (4.6-6.5s)!
  const cartRunU = smoothstep(0.0, 2.9, t);
  const mayaX = lerp(2.2, 3.65, cartRunU);
  const mayaZ = lerp(-4.5, -6.05, cartRunU);
  maya.root.position.set(mayaX, 0, mayaZ);

  if (t < 3.0) {
    maya.root.rotation.y = Math.atan2(3.65 - 2.2, -6.05 - -4.5);
    applyMayaLocomotion(maya, cartRunU * 8.5, smoothstep(0, 0.4, t) * (1 - smoothstep(2.5, 3.0, t)), true);
    applyMayaExpression(maya, 'determined', t, 0.1, 0);
  } else if (t < 4.4) {
    // Reaches out & physically grasps the Magnetic Wrench from the cart shelf!
    const grabU = smoothstep(3.0, 4.1, t);
    maya.root.rotation.y = lerp(2.2, Math.PI / 2, grabU);
    maya.spine.rotation.x = 0.22 * grabU;
    maya.shoulderR.rotation.set(-1.15 * grabU, 0, -0.1);
    maya.elbowR.rotation.x = -0.35 * grabU;
    applyMayaExpression(maya, 'determined', t, 0, -0.15);
  } else if (t < 6.8) {
    // Turns directly toward Bolt (1.75, 0, -9.8), winds back in anticipation, and throws!
    const turnThrow = smoothstep(4.4, 5.0, t);
    maya.root.rotation.y = lerp(Math.PI / 2, -2.52, turnThrow);
    const windUp = smoothstep(4.5, 5.15, t) * (1 - smoothstep(5.15, 5.55, t));
    const followThrough = smoothstep(5.15, 5.85, t);
    maya.spine.rotation.y = lerp(0, -0.45, windUp) + followThrough * 0.52;
    maya.shoulderR.rotation.set(-2.55 * windUp - 1.15 * followThrough, 0, -0.25);
    maya.elbowR.rotation.x = -0.45 * windUp - 0.15 * followThrough;
    maya.shoulderL.rotation.set(-0.85 * followThrough, 0, 0.22);
    applyMayaExpression(maya, 'determined', t, 0, 0.15);
  } else {
    // Watches Bolt catch and climb up the Dinosaur, cheering encouragingly!
    maya.root.rotation.y = -2.52;
    maya.head.rotation.x = -0.32 * smoothstep(7.5, 11.5, t);
    maya.shoulderL.rotation.set(-1.85, 0, 0.25 + Math.sin(t * 7) * 0.18);
    maya.shoulderR.rotation.set(-1.65, 0, -0.25);
    applyMayaExpression(maya, 'happy', t, 0, 0.35);
  }

  // Magnetic Wrench motion: Cart -> Maya's hand -> Clean parabolic throw arc -> Bolt's catching claws!
  const throwStartPos = _tmpVecA.set(3.45, 1.25, -6.35);
  const catchPos = _tmpVecB.set(1.75, 0.92, -9.75);
  if (t < 3.85) {
    env.magneticWrench.position.set(MUSEUM_LANDMARKS.maintenanceCartPos.x, 0.92, MUSEUM_LANDMARKS.maintenanceCartPos.z);
    env.magneticWrench.rotation.set(Math.PI / 2, 0.35, 0);
  } else if (t < 5.25) {
    // Held in Maya's throwing hand
    const u = smoothstep(3.85, 5.25, t);
    env.magneticWrench.position.set(lerp(4.2, 3.45, u), lerp(0.95, 1.38, u), lerp(-6.0, -6.3, u));
    env.magneticWrench.rotation.set(0.3, 0.8, -0.6);
  } else if (t < 6.65) {
    // Spinning cleanly through mid-air in a crisp golden-ratio parabolic arc!
    const arcU = (t - 5.25) / (6.65 - 5.25);
    const arcHeight = Math.sin(arcU * Math.PI) * 1.05;
    env.magneticWrench.position.set(
      lerp(throwStartPos.x, catchPos.x, arcU),
      lerp(throwStartPos.y, catchPos.y, arcU) + arcHeight,
      lerp(throwStartPos.z, catchPos.z, arcU),
    );
    env.magneticWrench.rotation.set(arcU * Math.PI * 5.0, 0.4, Math.PI / 4);
  }

  // Bolt positioned at (1.75, 0, -9.75), catches wrench cleanly, then CLIMBS Dinosaur's leg onto its flank!
  if (t < 7.4) {
    bolt.root.position.set(1.75, 0, -9.75);
    bolt.root.rotation.y = 0.52; // Facing Maya to catch the wrench!
    const jumpCatch = Math.sin(smoothstep(6.2, 7.1, t) * Math.PI);
    bolt.root.position.y = jumpCatch * 0.46;
    bolt.head.rotation.x = -0.35 * smoothstep(5.0, 6.4, t);
    bolt.shoulderL.rotation.set(-2.35 * smoothstep(5.4, 6.5, t), 0, 0.25);
    bolt.shoulderR.rotation.set(-2.35 * smoothstep(5.4, 6.5, t), 0, -0.25);
    applyBoltFace(bolt, t < 6.65 ? 'determined' : 'happy', t);
    if (t >= 6.65) {
      env.magneticWrench.position.set(1.75, 0.68 + bolt.root.position.y, -9.52);
      env.magneticWrench.rotation.set(0.2, 0.5, 0.3);
    }
  } else {
    // Bolt leaps onto the Dinosaur's right leg and climbs hand-over-hand onto its shoulder flank!
    const climbU = smoothstep(7.4, 13.4, t);
    const climbX = lerp(1.75, 0.96, climbU);
    const climbY = lerp(0.0, 2.95, climbU) + Math.sin(climbU * Math.PI * 5) * 0.08;
    const climbZ = lerp(-9.75, -10.85, climbU);
    bolt.root.position.set(climbX, climbY, climbZ);
    bolt.root.rotation.y = -Math.PI / 2;

    const climbCycle = t * 7.2;
    if (t < 13.4) {
      bolt.shoulderL.rotation.x = -1.6 + Math.sin(climbCycle) * 0.65;
      bolt.shoulderR.rotation.x = -1.6 - Math.sin(climbCycle) * 0.65;
      bolt.hipL.rotation.x = -0.55 - Math.sin(climbCycle) * 0.45;
      bolt.hipR.rotation.x = -0.55 + Math.sin(climbCycle) * 0.45;
      bolt.body.rotation.x = 0.25;
      applyBoltFace(bolt, 'determined', t);
    } else {
      // Bolt reaches the sparking shoulder panel and wrenches it!
      const work = Math.sin((t - 13.4) * 10);
      bolt.shoulderR.rotation.set(-1.35 + work * 0.35, 0, -0.15);
      bolt.shoulderL.rotation.set(-1.45, 0, 0.25);
      applyBoltFace(bolt, 'determined', t);
    }

    // Magnetic Wrench stays visibly gripped in Bolt's right claw as Bolt climbs!
    env.magneticWrench.position.set(climbX - 0.14, climbY + 0.48, climbZ + 0.12);
    env.magneticWrench.rotation.set(0.3, 0.2, Math.sin(t * 7) * 0.35);
  }

  // Camera: Unobstructed 3-beat action coverage — Maya grabbing -> wide SW view of BOTH Maya throwing,
  // spinning Magnetic Wrench in mid-air AND Bolt leaping to catch -> clean close-medium of Bolt climbing Dino (past east case)!
  if (t < 5.0) {
    const u = smoothstep(0, 5.0, t);
    setCam(
      camera,
      [lerp(0.8, -0.8, u), lerp(1.55, 1.72, u), lerp(-4.2, -5.0, u)],
      [lerp(3.4, 2.75, u), lerp(1.05, 1.25, u), lerp(-5.8, -7.6, u)],
      44,
    );
  } else if (t < 8.0) {
    const u = smoothstep(5.0, 8.0, t);
    setCam(
      camera,
      [lerp(-0.8, -1.25, u), lerp(1.72, 1.78, u), lerp(-5.0, -6.2, u)],
      [lerp(2.75, 2.05, u), lerp(1.25, 1.22, u), lerp(-7.6, -8.8, u)],
      48,
    );
  } else {
    const u = smoothstep(8.0, 15.0, t);
    setCam(
      camera,
      [lerp(-1.25, 3.85, u), lerp(1.78, 3.15, u), lerp(-6.2, -9.45, u)],
      [lerp(2.05, 0.78, u), lerp(1.22, 3.18, u), lerp(-8.8, -10.95, u)],
      48,
    );
  }
}

// =============================================================================
// SHOT 06 — THE ESCAPE (01:15 – 01:30)
// Dinosaur whips its massive articulated tail knocking Bolt airborne; Maya stretches
// the Museum Exhibit Net to catch Bolt with elastic sag, and both roll clear of
// a crashing glass display case!
// =============================================================================
function animateShot06Escape(
  rig: MuseumWokeUpFilmRig,
  t: number,
  camera: THREE.PerspectiveCamera,
): void {
  const { maya, bolt, dino, env } = rig;

  rig.keyLight.intensity = 1.28;
  rig.hemiLight.intensity = 0.5;
  rig.alertSpotLight.intensity = 2.8;
  env.galleryLampMat.emissiveIntensity = 0.95;
  applyChargingStationOnline(env, rig, false, t + 75);
  env.plinthStanchionsFront[0].rotation.set(1.48, 0, -0.35);
  env.plinthStanchionsFront[1].rotation.set(1.44, 0, 0.42);
  env.magneticWrench.visible = false;

  // Dinosaur positioned at (0.2, 0, -11.4), whips its 5-segment tail dramatically (1.2-4.2s) & again clipping west case (7.8-9.6s)!
  dino.root.position.set(0.2, 0, -11.4);
  dino.root.rotation.y = Math.PI + 0.16;
  setDinoState(dino, 'malfunction', t + 75, 1.35);

  const whip1 = Math.sin(smoothstep(1.2, 4.0, t) * Math.PI) * 1.45;
  const whip2 = Math.sin(smoothstep(7.4, 9.6, t) * Math.PI) * -1.35;
  applyDinoLocomotion(dino, t * 1.1, 0.25, t + 75, 0.55, whip1 + whip2);
  dino.torso.rotation.y = (whip1 + whip2) * 0.18;
  dino.jaw.rotation.x = 0.35 * Math.abs(whip1 + whip2);

  _tmpVecA.set(0.7, 2.8, -10.8);
  updateSparkBurst(env, _tmpVecA, t + 75, smoothstep(0.8, 3.0, t) * (1 - smoothstep(4.0, 6.0, t)) * 1.3);

  // Tipping Glass Display Cases crash down dramatically at t = 8.4s - 10.6s!
  const crashWestU = smoothstep(8.4, 10.3, t);
  const bounceWest = Math.sin(smoothstep(10.3, 11.2, t) * Math.PI) * 0.08;
  env.tipCaseWest.rotation.z = -(crashWestU * 1.52 - bounceWest);
  env.tipCaseWest.position.x = MUSEUM_LANDMARKS.tipCaseWestPos.x - crashWestU * 0.55;

  const crashEastU = smoothstep(3.0, 4.8, t);
  env.tipCaseEast.rotation.z = crashEastU * 1.48;

  // Maya sprints to Exhibit Safety Net Rack (-4.2, 0, -8.6), pulls net taut, catches Bolt at t = 6.9s, then rolls clear!
  const grabNetU = smoothstep(0.2, 2.8, t);
  const catchPosU = smoothstep(2.8, 5.4, t);
  const dodgeRollU = smoothstep(8.8, 12.2, t);

  if (t < 2.8) {
    maya.root.position.set(lerp(-1.2, -3.75, grabNetU), 0, lerp(-7.2, -8.55, grabNetU));
    maya.root.rotation.y = Math.atan2(-3.75 - -1.2, -8.55 - -7.2);
    applyMayaLocomotion(maya, grabNetU * 9.5, 1.0, true);
    applyMayaExpression(maya, 'scared', t, 0.25, 0.2);
  } else if (t < 8.8) {
    // Maya has pulled the Museum Exhibit Net off the rack and stretches it open at (-2.4, 0, -9.2)!
    env.netRackHangingProxy.visible = false;
    env.exhibitNet.visible = true;

    const mx = lerp(-3.75, -2.2, catchPosU);
    const mz = lerp(-8.55, -8.35, catchPosU);
    maya.root.position.set(mx, 0, mz);
    maya.root.rotation.y = Math.PI + 0.15; // Facing north toward incoming flying Bolt!

    if (t < 5.4) {
      applyMayaLocomotion(maya, catchPosU * 6.5, 1 - smoothstep(4.8, 5.4, t), true);
    } else {
      // Braced athletic catching stance!
      const impactBend = Math.sin(smoothstep(6.7, 7.8, t) * Math.PI);
      maya.hips.position.y = 0.56 - impactBend * 0.14;
      maya.hipL.rotation.x = -0.45 - impactBend * 0.35;
      maya.kneeL.rotation.x = 0.85 + impactBend * 0.5;
      maya.hipR.rotation.x = -0.45 - impactBend * 0.35;
      maya.kneeR.rotation.x = 0.85 + impactBend * 0.5;
    }

    // Both arms stretched wide holding the Exhibit Net taut in front of her
    maya.shoulderL.rotation.set(-1.35, -0.35, 0.45);
    maya.elbowL.rotation.x = -0.25;
    maya.shoulderR.rotation.set(-1.35, 0.35, -0.45);
    maya.elbowR.rotation.x = -0.25;
    maya.head.rotation.x = -0.32 * (1 - smoothstep(6.5, 7.2, t));
    applyMayaExpression(maya, t < 7.0 ? 'determined' : 'happy', t, 0, 0.25);

    // Position the deformable Exhibit Net directly between Maya's outstretched hands!
    const netSag =
      Math.sin(smoothstep(6.75, 7.85, t) * Math.PI) * 0.62 +
      smoothstep(7.4, 8.2, t) * 0.24;
    env.exhibitNet.position.set(mx, 0.86, mz - 0.92);
    env.exhibitNet.rotation.set(0, 0, 0);
    updateExhibitNetSag(env, netSag);
  } else {
    // Maya & Bolt dive & scramble clear as the West Display Case crashes down right beside them!
    env.netRackHangingProxy.visible = false;
    env.exhibitNet.visible = true;
    env.exhibitNet.position.set(-2.2, 0.08, -9.25);
    updateExhibitNetSag(env, 0.05);

    const mx = lerp(-2.2, -1.15, dodgeRollU);
    const mz = lerp(-8.35, -12.15, dodgeRollU);
    maya.root.position.set(mx, 0, mz);
    maya.root.rotation.y = Math.PI + 0.3;
    const rollArc = Math.sin(smoothstep(8.8, 10.6, t) * Math.PI);
    maya.hips.position.y = lerp(0.54, 0.64, smoothstep(10.6, 12.2, t)) - rollArc * 0.16;
    maya.spine.rotation.x = rollArc * 0.65;
    if (t >= 10.4 && t < 13.8) {
      applyMayaLocomotion(maya, (t - 10.4) * 6.5, 1 - smoothstep(12.8, 13.8, t), true);
    }
    applyMayaExpression(maya, t < 11.5 ? 'scared' : 'determined', t, -0.2, 0.1);
  }

  // Bolt trajectory: Clinging on Dinosaur flank (0-3.2s) -> Launched airborne (3.2-6.85s) -> Caught in Net (6.85-8.8s) -> Sprints clear with Maya (8.8-15s)!
  if (t < 3.2) {
    const rattle = Math.sin(t * 18) * 0.12 * smoothstep(1.4, 3.0, t);
    bolt.root.position.set(0.96 + rattle, 2.95, -10.85);
    bolt.root.rotation.set(0, -Math.PI / 2, rattle * 2);
    bolt.shoulderL.rotation.set(-2.1, 0, 0.35);
    bolt.shoulderR.rotation.set(-2.1, 0, -0.35);
    applyBoltFace(bolt, 'shocked', t);
  } else if (t < 6.85) {
    // High dramatic parabolic flight across the hall!
    const flyU = (t - 3.2) / (6.85 - 3.2);
    const arcY = lerp(2.95, 0.72, flyU) + Math.sin(flyU * Math.PI) * 1.95;
    bolt.root.position.set(lerp(0.96, -2.2, flyU), arcY, lerp(-10.85, -9.27, flyU));
    bolt.root.rotation.set(flyU * Math.PI * 2.2, flyU * Math.PI * 1.5, Math.sin(flyU * 12) * 0.6);
    bolt.shoulderL.rotation.set(-2.6, 0, 0.65);
    bolt.shoulderR.rotation.set(-2.6, 0, -0.65);
    bolt.hipL.rotation.x = Math.sin(t * 16) * 0.55;
    bolt.hipR.rotation.x = -Math.sin(t * 16) * 0.55;
    applyBoltFace(bolt, 'shocked', t);
  } else if (t < 8.8) {
    // Caught cleanly inside Maya's sagging Exhibit Net with visible elastic rebound!
    const bounce = Math.sin(smoothstep(6.85, 7.9, t) * Math.PI);
    bolt.root.position.set(-2.2, 0.72 - bounce * 0.42, -9.27);
    bolt.root.rotation.set(-0.35 * (1 - smoothstep(7.8, 8.6, t)), 0, 0);
    bolt.shoulderL.rotation.set(-1.4, 0, 0.4);
    bolt.shoulderR.rotation.set(-1.4, 0, -0.4);
    applyBoltFace(bolt, 'dizzy', t);
  } else {
    // Hopping clear right beside Maya away from crashing glass display case!
    const bx = lerp(-2.2, -0.35, dodgeRollU);
    const bz = lerp(-9.27, -12.35, dodgeRollU);
    bolt.root.position.set(bx, 0, bz);
    bolt.root.rotation.y = Math.PI + 0.25;
    applyBoltLocomotion(bolt, dodgeRollU * 12, 1 - smoothstep(12.6, 13.8, t), true);
    applyBoltFace(bolt, 'determined', t);
  }

  // Camera: Positioned cleanly north of the plinth stanchions (ZERO stanchion poles or plinth rails crossing lens!)
  // showing Maya stretching the sagging orange Exhibit Net catching Bolt with Dinosaur whipping tail behind!
  if (t < 7.8) {
    const u = smoothstep(0, 7.8, t);
    setCam(
      camera,
      [lerp(0.65, 1.15, u), lerp(2.18, 1.98, u), lerp(-7.6, -7.75, u)],
      [lerp(-0.35, -1.95, u), lerp(2.25, 1.28, u), lerp(-10.8, -9.55, u)],
      50,
    );
  } else {
    const u = smoothstep(7.8, 15.0, t);
    setCam(
      camera,
      [lerp(1.15, 0.85, u), lerp(1.98, 2.05, u), lerp(-7.75, -8.4, u)],
      [lerp(-1.95, -1.65, u), lerp(1.28, 1.15, u), lerp(-9.55, -11.4, u)],
      48,
    );
  }
}

// =============================================================================
// SHOT 07 — THE SOLUTION (01:30 – 01:45)
// Bolt guides the limping Dinosaur smoothly into the Charging Station Bay while
// Maya retrieves the missing Power Cell from the Maintenance Locker and physically
// pushes it home into the receptacle — restoring emerald-cyan power!
// =============================================================================
function animateShot07Solution(
  rig: MuseumWokeUpFilmRig,
  t: number,
  camera: THREE.PerspectiveCamera,
): void {
  const { maya, bolt, dino, env } = rig;

  rig.keyLight.intensity = 1.28;
  rig.hemiLight.intensity = 0.5;
  env.galleryLampMat.emissiveIntensity = 0.95;
  env.plinthStanchionsFront[0].rotation.set(1.48, 0, -0.35);
  env.plinthStanchionsFront[1].rotation.set(1.44, 0, 0.42);
  env.tipCaseWest.rotation.z = -1.52;
  env.tipCaseWest.position.x = MUSEUM_LANDMARKS.tipCaseWestPos.x - 0.55;
  env.tipCaseEast.rotation.z = 1.48;
  env.netRackHangingProxy.visible = false;
  env.exhibitNet.visible = true;
  env.exhibitNet.position.set(-2.2, 0.08, -9.25);
  env.magneticWrench.visible = false;

  // Power Cell seated flush at t = 9.2s!
  const powered = t >= 9.25;
  applyChargingStationOnline(env, rig, powered, t + 90);

  // Bolt hops along the center bay rails waving eagerly, guiding the Dinosaur into Charging Bay 01!
  const guideU = smoothstep(0.0, 6.2, t);
  const boltX = lerp(-0.35, -1.65, smoothstep(4.2, 7.2, t));
  const boltZ = lerp(-12.6, -14.8, guideU);
  bolt.root.position.set(boltX, 0, boltZ);
  bolt.root.rotation.y = lerp(0.15, 0.72, smoothstep(4.5, 7.5, t));

  if (t < 6.5) {
    // Beckoning backward with cheerful glowing beacon arms!
    bolt.body.position.y = 0.28 + Math.abs(Math.sin(t * 7.5)) * 0.045;
    bolt.shoulderL.rotation.set(-2.25 + Math.sin(t * 8) * 0.35, 0, 0.3);
    bolt.shoulderR.rotation.set(-2.25 - Math.sin(t * 8) * 0.35, 0, -0.3);
    bolt.head.rotation.x = -0.25;
    applyBoltFace(bolt, 'determined', t);
  } else {
    // Watches Maya insert the Power Cell and celebrates happily!
    bolt.shoulderL.rotation.set(-2.3 * smoothstep(9.2, 10.2, t), 0, 0.28);
    bolt.shoulderR.rotation.set(-2.3 * smoothstep(9.2, 10.2, t), 0, -0.28);
    bolt.body.position.y = 0.28 + (powered ? Math.abs(Math.sin(t * 9)) * 0.06 : 0);
    applyBoltFace(bolt, powered ? 'happy' : 'curious', t);
  }

  // Mechanical Dinosaur steps carefully into the Charging Station Bay (Z: -11.4 -> -15.5) and settles peacefully!
  const dockU = smoothstep(0.2, 6.8, t);
  const dinoZ = lerp(-11.4, -15.4, dockU);
  dino.root.position.set(0.0, 0, dinoZ);
  // Turns smoothly inside bay so by end of Shot 07 it faces +Z toward Maya & Bolt!
  const turnBayU = smoothstep(6.8, 9.2, t);
  dino.root.rotation.y = lerp(Math.PI, 0, turnBayU);

  if (!powered) {
    setDinoState(dino, 'malfunction', t + 90, 1.0 * (1 - dockU * 0.5));
    const walkAmp = 1 - smoothstep(6.0, 7.0, t);
    applyDinoLocomotion(dino, dockU * 6.5, Math.max(0.06, walkAmp), t + 90, 0.65);
    dino.neckBase.rotation.x = 0.16;
  } else {
    // Power restored! Calmed emerald-cyan optics, relaxed graceful posture, gentle appreciative head lower!
    const calmU = smoothstep(9.25, 13.0, t);
    setDinoState(dino, 'calmed', t + 90, 0);
    applyDinoLocomotion(dino, 0, 0, t + 90, 0);
    dino.pelvis.position.y = 2.42 - Math.sin(calmU * Math.PI) * 0.12;
    dino.neckBase.rotation.x = lerp(0.16, 0.34, calmU);
    dino.head.rotation.set(lerp(0.05, 0.14, calmU), lerp(0, 0.25, calmU), 0);
  }

  // Maya retrieves the Missing Power Cell from the Maintenance Locker (4.8, 0, -13.6) and pushes it into the slot (2.25, 0.96, -15.2)!
  const lockerRunU = smoothstep(0.4, 3.6, t);
  const lockerOpenU = smoothstep(3.2, 4.3, t);
  env.lockerDoor.rotation.y = -lockerOpenU * 1.9;

  const carryRunU = smoothstep(5.0, 7.8, t);
  const insertU = smoothstep(7.8, 9.3, t);

  if (t < 3.6) {
    maya.root.position.set(lerp(1.1, 4.55, lockerRunU), 0, lerp(-11.8, -12.75, lockerRunU));
    maya.root.rotation.y = Math.atan2(4.55 - 1.1, -12.75 - -11.8);
    applyMayaLocomotion(maya, lockerRunU * 9.0, 1 - smoothstep(3.2, 3.6, t), true);
    applyMayaExpression(maya, 'determined', t, 0, 0);
  } else if (t < 5.0) {
    // Opening glass locker & lifting out the glowing cylindrical Power Cell!
    maya.root.position.set(4.55, 0, -12.75);
    maya.root.rotation.y = Math.PI - 0.18;
    const liftU = smoothstep(3.8, 4.8, t);
    maya.shoulderL.rotation.set(-1.15 * liftU, 0.2, 0.15);
    maya.shoulderR.rotation.set(-1.15 * liftU, -0.2, -0.15);
    maya.elbowL.rotation.x = -0.45 * liftU;
    maya.elbowR.rotation.x = -0.45 * liftU;
    applyMayaExpression(maya, 'determined', t, 0, -0.1);
    env.powerCell.position.set(
      lerp(MUSEUM_LANDMARKS.powerLockerPos.x, 4.55, liftU),
      lerp(0.96, 0.92, liftU),
      lerp(MUSEUM_LANDMARKS.powerLockerPos.z + 0.08, -13.15, liftU),
    );
  } else if (t < 7.8) {
    // Carrying Power Cell briskly with both hands to the right Charging Station pillar (2.25, 0.96, -15.2)!
    const mx = lerp(4.55, 2.48, carryRunU);
    const mz = lerp(-12.75, -14.18, carryRunU);
    maya.root.position.set(mx, 0, mz);
    maya.root.rotation.y = lerp(Math.atan2(2.48 - 4.55, -14.18 - -12.75), Math.PI - 0.16, smoothstep(7.0, 7.8, t));
    applyMayaLocomotion(maya, carryRunU * 8.2, 1 - smoothstep(7.3, 7.8, t), true);
    // Override arms to carry the heavy glowing Power Cell in front of chest!
    maya.shoulderL.rotation.set(-1.05, 0.24, 0.12);
    maya.shoulderR.rotation.set(-1.05, -0.24, -0.12);
    maya.elbowL.rotation.x = -0.65;
    maya.elbowR.rotation.x = -0.65;
    applyMayaExpression(maya, 'determined', t, 0, 0);

    const fwdX = Math.sin(maya.root.rotation.y) * 0.36;
    const fwdZ = Math.cos(maya.root.rotation.y) * 0.36;
    env.powerCell.position.set(mx + fwdX, 0.92, mz + fwdZ);
    env.powerCell.rotation.y = maya.root.rotation.y;
  } else {
    // Grounded cleanly on marble floor just outside pad lip while pushing Power Cell flush into receptacle!
    maya.root.position.set(2.48, 0, -14.18);
    maya.root.rotation.y = lerp(Math.PI - 0.16, Math.PI + 0.45, smoothstep(10.2, 11.8, t));
    if (t < 10.2) {
      maya.spine.rotation.x = 0.28 * insertU;
      maya.shoulderL.rotation.set(lerp(-1.05, -1.48, insertU), 0.18, 0.08);
      maya.shoulderR.rotation.set(lerp(-1.05, -1.48, insertU), -0.18, -0.08);
      maya.elbowL.rotation.x = lerp(-0.65, -0.08, insertU);
      maya.elbowR.rotation.x = lerp(-0.65, -0.08, insertU);
      applyMayaExpression(maya, powered ? 'happy' : 'determined', t, 0, 0);
    } else {
      maya.head.rotation.x = -0.34;
      maya.shoulderL.rotation.set(-0.35, 0, 0.15);
      maya.shoulderR.rotation.set(-0.35, 0, -0.15);
      applyMayaExpression(maya, 'warm-smile', t, -0.2, 0.4);
    }

    // Power Cell slides smoothly into the recessed brass charging socket and locks flush!
    env.powerCell.position.set(2.25, 0.96, lerp(-14.74, -15.14, insertU));
    env.powerCell.rotation.set(0, 0, 0);
    env.powerCellMat.emissive.set(powered ? '#10b981' : '#0284c7');
    env.powerCellMat.color.set(powered ? '#34d399' : '#38bdf8');
  }

  // Camera: Wide-medium showing Bolt guiding Dino & Maya grabbing cell (0-6.2s),
  // crisp right-front 3/4 medium close-up showing Maya's face & hands pushing Power Cell flush (6.2-10.6s),
  // then lifting gracefully to show the calmed emerald-cyan Dinosaur towering peacefully in Charging Bay 01!
  if (t < 6.2) {
    const u = smoothstep(0, 6.2, t);
    setCam(
      camera,
      [lerp(2.8, 4.1, u), lerp(2.35, 1.75, u), lerp(-7.8, -10.8, u)],
      [lerp(1.2, 2.2, u), lerp(1.65, 1.25, u), lerp(-13.2, -14.5, u)],
      46,
    );
  } else if (t < 10.6) {
    const u = smoothstep(6.2, 10.6, t);
    setCam(
      camera,
      [lerp(3.65, 3.35, u), lerp(1.75, 1.38, u), lerp(-10.8, -12.45, u)],
      [lerp(2.2, 2.25, u), lerp(1.25, 1.04, u), lerp(-14.5, -14.95, u)],
      40,
    );
  } else {
    const u = smoothstep(10.6, 15.0, t);
    setCam(
      camera,
      [lerp(3.35, 3.85, u), lerp(1.38, 2.15, u), lerp(-12.45, -10.4, u)],
      [lerp(2.25, 0.35, u), lerp(1.04, 2.45, u), lerp(-14.95, -15.4, u)],
      lerp(40, 45, u),
    );
  }
}

// =============================================================================
// SHOT 08 — THE TWIST (01:45 – 02:00)
// The calmed Dinosaur gently nudges Maya's hand. Maya smiles: "I think it likes us."
// Then the Dinosaur inhales deeply and SNEEZES — blasting Maya and Bolt head-over-heels
// into the Dinosaur Bone Pile! Comedic wide finale + "THE MUSEUM THAT WOKE UP".
// =============================================================================
function animateShot08Twist(
  rig: MuseumWokeUpFilmRig,
  t: number,
  camera: THREE.PerspectiveCamera,
): void {
  const { maya, bolt, dino, env } = rig;

  rig.keyLight.intensity = 1.32;
  rig.hemiLight.intensity = 0.54;
  rig.alertSpotLight.color.set('#fff1d0');
  rig.alertSpotLight.intensity = 2.2;
  env.galleryLampMat.emissiveIntensity = 0.95;

  // Continuity locks from Shots 03, 06, 07!
  env.plinthStanchionsFront[0].rotation.set(1.48, 0, -0.35);
  env.plinthStanchionsFront[1].rotation.set(1.44, 0, 0.42);
  env.tipCaseWest.rotation.z = -1.52;
  env.tipCaseWest.position.x = MUSEUM_LANDMARKS.tipCaseWestPos.x - 0.55;
  env.tipCaseEast.rotation.z = 1.48;
  env.netRackHangingProxy.visible = false;
  env.exhibitNet.visible = true;
  env.exhibitNet.position.set(-2.2, 0.08, -9.25);
  env.magneticWrench.visible = false;
  env.lockerDoor.rotation.y = -1.9;
  env.powerCell.position.set(2.25, 0.96, -15.14);
  env.powerCellMat.emissive.set('#10b981');
  env.powerCellMat.color.set('#34d399');
  applyChargingStationOnline(env, rig, true, t + 105);

  // Calmed Mechanical Dinosaur standing inside Charging Bay 01 facing +Z toward Maya & Bolt!
  dino.root.position.set(0.0, 0, -15.4);
  dino.root.rotation.y = 0.08;
  setDinoState(dino, 'calmed', t + 105, 0);
  applyDinoLocomotion(dino, 0, 0, t + 105, 0, Math.sin(t * 2.2) * 0.16); // Happy gentle tail wag!

  if (t < 6.4) {
    // Heartwarming gentle head lower & affectionate snout nudge directly against Maya's hand (2.2-4.4s)!
    const lowerU = smoothstep(0.0, 2.4, t);
    const nudgeWave = Math.sin(smoothstep(2.4, 4.4, t) * Math.PI * 2) * 0.1;
    dino.pelvis.position.y = lerp(2.42, 2.15, lowerU);
    dino.torso.rotation.x = lerp(0.08, 0.36, lowerU);
    dino.neckBase.rotation.set(lerp(0.28, 0.68, lowerU), 0.02 + nudgeWave, 0);
    dino.neckMid.rotation.x = lerp(0.15, 0.34, lowerU);
    dino.head.rotation.set(lerp(0.08, -0.32, lowerU), nudgeWave * 0.45, 0.12 * lowerU);
    dino.eyelidL.position.y = 0.31; // Gentle happy soft eyes
    dino.eyelidR.position.y = 0.31;
  } else if (t < 8.15) {
    // HILARIOUS SNEEZE ANTICIPATION! Eyelids squint tight, nostrils twitch, massive neck rears WAY BACK inhaling!
    const inhaleU = smoothstep(6.4, 8.1, t);
    const twitch = Math.sin(t * 26) * 0.04 * inhaleU;
    dino.pelvis.position.y = lerp(2.15, 2.52, inhaleU);
    dino.torso.rotation.x = lerp(0.36, -0.22, inhaleU);
    dino.neckBase.rotation.set(lerp(0.68, -0.45, inhaleU) + twitch, 0.05, 0);
    dino.neckMid.rotation.x = lerp(0.34, -0.28, inhaleU);
    dino.head.rotation.set(lerp(-0.32, -0.42, inhaleU), twitch * 1.4, 0);
    dino.jaw.rotation.x = 0.45 * inhaleU;
    dino.eyelidL.position.y = 0.25; // Squinted tightly before sneeze!
    dino.eyelidR.position.y = 0.25;
  } else if (t < 10.2) {
    // ACHOO!! Violent forward sneeze snap + dust puff blast straight toward Maya & Bolt!
    const blastU = smoothstep(8.15, 8.55, t);
    const recoverU = smoothstep(8.8, 10.2, t);
    dino.pelvis.position.y = lerp(2.52, 2.18, blastU);
    dino.torso.rotation.x = lerp(-0.22, 0.45, blastU) - recoverU * 0.15;
    dino.neckBase.rotation.set(lerp(-0.45, 0.72, blastU) - recoverU * 0.25, -0.28 * blastU, 0);
    dino.head.rotation.set(lerp(-0.42, 0.18, blastU), -0.18 * blastU, 0);
    dino.jaw.rotation.x = lerp(0.45, 0.08, blastU);
    dino.eyelidL.position.y = 0.24 + recoverU * 0.12;
    dino.eyelidR.position.y = 0.24 + recoverU * 0.12;
  } else {
    // Sheepish embarrassed Dinosaur tilts its head innocently looking down at Maya & Bolt in the bone pile!
    const sheepU = smoothstep(10.2, 12.2, t);
    dino.pelvis.position.y = 2.3;
    dino.torso.rotation.x = 0.16;
    dino.neckBase.rotation.set(0.28, lerp(-0.28, -0.58, sheepU), 0);
    dino.head.rotation.set(0.18, -0.24 * sheepU, 0.26 * sheepU); // Cute apologetic head tilt!
    dino.eyelidL.position.y = 0.37;
    dino.eyelidR.position.y = 0.37;
  }

  // Sneeze Dust Blast Cloud Particles (8.15s - 9.8s)
  if (t >= 8.15 && t <= 9.85) {
    const su = (t - 8.15) / 1.7;
    env.sneezeGroup.visible = true;
    env.sneezeGroup.position.set(-0.2, 1.55, -12.6);
    env.sneezeMat.opacity = Math.sin(su * Math.PI) * 0.58;
    for (let i = 0; i < env.sneezePuffs.length; i++) {
      const puff = env.sneezePuffs[i];
      const spread = (i / env.sneezePuffs.length) * Math.PI * 2;
      const dist = su * (3.2 + (i % 4) * 0.65);
      puff.position.set(
        -dist * 0.78 + Math.cos(spread) * su * 0.75,
        Math.sin(spread) * su * 0.65 - su * 0.25,
        -dist * 0.32 + Math.sin(spread * 1.5) * su * 0.7,
      );
      const sc = 0.45 + su * (1.2 + (i % 3) * 0.45);
      puff.scale.setScalar(sc);
    }
  } else {
    env.sneezeGroup.visible = false;
    env.sneezeMat.opacity = 0;
  }

  // Maya & Bolt: Gentle pet & "I think it likes us." (0-8.1s) -> Blasted tumbling into the Dinosaur Bone Pile (-3.6, 0, -14.2)!
  if (t < 8.15) {
    maya.root.position.set(-0.08, 0, -12.18);
    maya.root.rotation.y = Math.PI + 0.08; // Facing directly toward lowered Dinosaur snout!
    const petU = smoothstep(1.8, 3.8, t);
    const nudgeReact = Math.sin(smoothstep(2.4, 4.4, t) * Math.PI * 2) * 0.08;
    maya.shoulderR.rotation.set(-1.42 * petU + nudgeReact, -0.05, -0.08);
    maya.elbowR.rotation.x = -0.22 * petU;
    maya.shoulderL.rotation.set(-0.35, 0, 0.16);
    maya.head.rotation.set(-0.18 - (t > 6.5 ? 0.2 : 0), lerp(0, 0.38, smoothstep(4.0, 5.2, t)), 0);
    const talking = t >= 4.2 && t <= 6.2;
    applyMayaExpression(maya, t < 6.7 ? 'warm-smile' : 'surprised', t, 0.15, 0.15, talking);

    bolt.root.position.set(0.82, 0, -12.35);
    bolt.root.rotation.y = Math.PI - 0.32;
    bolt.body.position.y = 0.28 + Math.abs(Math.sin(t * 4.5)) * 0.03;
    bolt.shoulderL.rotation.set(-1.1, 0, 0.25);
    bolt.shoulderR.rotation.set(-1.1, 0, -0.25);
    bolt.head.rotation.x = -0.25;
    applyBoltFace(bolt, t < 6.7 ? 'happy' : 'shocked', t);
  } else if (t < 10.2) {
    // Hilarious tumbling airborne arc straight into the Dinosaur Bone Pile (-3.6, 0, -14.2)!
    const flyU = (t - 8.15) / (10.2 - 8.15);
    const arcY = Math.sin(flyU * Math.PI) * 1.85;
    maya.root.position.set(lerp(-0.08, -3.25, flyU), lerp(0.0, 0.35, flyU) + arcY, lerp(-12.18, -13.95, flyU));
    maya.root.rotation.set(flyU * Math.PI * 1.8, Math.PI + flyU * 2.5, flyU * Math.PI * 1.6);
    maya.shoulderL.rotation.set(-2.5, 0, 0.65);
    maya.shoulderR.rotation.set(-2.5, 0, -0.65);
    maya.hipL.rotation.x = -0.8;
    maya.hipR.rotation.x = 0.6;
    applyMayaExpression(maya, 'surprised', t, 0, 0);

    bolt.root.position.set(lerp(0.82, -4.15, flyU), lerp(0.0, 0.42, flyU) + arcY * 1.15, lerp(-12.35, -14.35, flyU));
    bolt.root.rotation.set(-flyU * Math.PI * 2.6, flyU * 3.2, flyU * Math.PI * 2.1);
    bolt.shoulderL.rotation.set(-2.6, 0, 0.55);
    bolt.shoulderR.rotation.set(-2.6, 0, -0.55);
    applyBoltFace(bolt, 'shocked', t);
  } else {
    // Popping up comically out of the scattered Dinosaur Bone Pile blinking & laughing!
    const popU = smoothstep(10.2, 11.4, t);
    maya.root.position.set(-3.25, 0.08, -13.95);
    maya.root.rotation.set(0, 0.55, 0);
    maya.hips.position.y = lerp(0.28, 0.42, popU);
    maya.hipL.rotation.set(-1.35, 0, 0.18);
    maya.hipR.rotation.set(-1.25, 0, -0.22);
    maya.kneeL.rotation.x = 0.35;
    maya.kneeR.rotation.x = 0.45;
    maya.spine.rotation.x = lerp(0.45, 0.08, popU);
    maya.shoulderL.rotation.set(-0.65, 0, 0.35);
    maya.shoulderR.rotation.set(-1.25 * popU, 0, -0.25);
    maya.elbowR.rotation.x = -0.85 * popU;
    maya.head.rotation.set(-0.08, Math.sin(t * 2.2) * 0.18, Math.sin(t * 3.5) * 0.08);
    applyMayaExpression(maya, t < 12.2 ? 'dizzy' : 'happy', t, 0.15, 0.1);

    bolt.root.position.set(-4.15, 0.16, -14.15);
    bolt.root.rotation.set(0, 0.65, lerp(0.65, 0.12, popU));
    bolt.body.rotation.z = Math.sin(t * 5) * 0.08;
    bolt.antenna.rotation.z = Math.sin(t * 11) * 0.38;
    bolt.shoulderL.rotation.set(-1.2, 0, 0.45);
    bolt.shoulderR.rotation.set(-1.2, 0, -0.45);
    applyBoltFace(bolt, t < 12.6 ? 'dizzy' : 'happy', t);
  }

  // Dinosaur Bone Pile explodes outward on impact at t = 10.0s and scatters comically!
  if (t >= 9.95) {
    const scU = smoothstep(9.95, 11.4, t);
    const bounceArc = Math.sin(scU * Math.PI);
    for (let i = 0; i < env.bonePile.length; i++) {
      const b = env.bonePile[i];
      if (i === 0) {
        // Classic sculpted dinosaur femur balanced comically right across Bolt's yellow head!
        b.mesh.position.set(
          lerp(b.restPos.x, -4.15, scU),
          lerp(b.restPos.y, 0.96, scU) + bounceArc * 1.0,
          lerp(b.restPos.z, -14.15, scU),
        );
        b.mesh.rotation.set(0.12, 0.55 + scU * Math.PI * 2, 0.14);
      } else {
        b.mesh.position.set(
          b.restPos.x + b.scatterDir.x * scU,
          Math.max(0.12, b.restPos.y * (1 - scU * 0.5) + bounceArc * b.scatterDir.y),
          b.restPos.z + b.scatterDir.z * scU,
        );
        b.mesh.rotation.set(
          b.restRot.x + b.scatterSpin.x * scU,
          b.restRot.y + b.scatterSpin.y * scU,
          b.restRot.z + b.scatterSpin.z * scU,
        );
      }
    }
  }

  // Camera: Warm side-front 3/4 framing Maya's smile + hand touching Dino's snout + Bolt (0-6.8s),
  // pulls wide for sneeze & tumble (6.8-11.4s), then settles cleanly clear of foreground cases with generous
  // headroom for "THE MUSEUM THAT WOKE UP"!
  if (t < 6.8) {
    const u = smoothstep(0, 6.8, t);
    setCam(
      camera,
      [lerp(3.25, 3.05, u), lerp(1.52, 1.48, u), lerp(-10.35, -10.55, u)],
      [lerp(-0.18, -0.12, u), lerp(1.26, 1.24, u), lerp(-12.95, -12.85, u)],
      46,
    );
  } else if (t < 11.4) {
    const u = smoothstep(6.8, 11.4, t);
    setCam(
      camera,
      [lerp(3.05, -0.85, u), lerp(1.48, 2.15, u), lerp(-10.55, -9.4, u)],
      [lerp(-0.12, -2.55, u), lerp(1.24, 1.18, u), lerp(-12.85, -14.2, u)],
      lerp(46, 50, u),
    );
  } else {
    const u = smoothstep(11.4, 15.0, t);
    setCam(
      camera,
      [lerp(-0.85, -0.95, u), lerp(2.15, 2.45, u), lerp(-9.4, -8.8, u)],
      [lerp(-2.55, -2.05, u), lerp(1.18, 1.68, u), lerp(-14.2, -14.5, u)],
      lerp(50, 52, u),
    );
  }
}

export function updateMuseumWokeUpShot(
  rig: MuseumWokeUpFilmRig,
  shotIndex: number,
  localTimeMs: number,
  camera: THREE.PerspectiveCamera,
): void {
  const shot = clamp(Math.floor(shotIndex), 0, MUSEUM_WOKE_UP_SHOT_COUNT - 1);
  const t = clamp(localTimeMs / 1000, 0, MUSEUM_WOKE_UP_SHOT_DURATION_SEC);

  resetEnvironmentDefaults(rig.env);
  resetMayaPose(rig.maya);
  resetBoltPose(rig.bolt);
  resetDinoPose(rig.dino);

  switch (shot) {
    case 0:
      animateShot01Discovery(rig, t, camera);
      break;
    case 1:
      animateShot02Button(rig, t, camera);
      break;
    case 2:
      animateShot03Chase(rig, t, camera);
      break;
    case 3:
      animateShot04RealProblem(rig, t, camera);
      break;
    case 4:
      animateShot05ThePlan(rig, t, camera);
      break;
    case 5:
      animateShot06Escape(rig, t, camera);
      break;
    case 6:
      animateShot07Solution(rig, t, camera);
      break;
    case 7:
    default:
      animateShot08Twist(rig, t, camera);
      break;
  }
}
