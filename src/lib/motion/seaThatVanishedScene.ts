import * as THREE from 'three';
import {
  buildSeaThatVanishedFilmRig,
  lonLatToBasinXZ,
  type SeaThatVanishedFilmRig,
  type SeaTrackFn,
} from './seaThatVanishedAssets';

export { buildSeaThatVanishedFilmRig, type SeaThatVanishedFilmRig };

export const SEA_THAT_VANISHED_SEQUENCE_COUNT = 8;
export const SEA_THAT_VANISHED_SEQUENCE_DURATION_SEC = 30;
export const SEA_THAT_VANISHED_TOTAL_DURATION_MS =
  SEA_THAT_VANISHED_SEQUENCE_COUNT * SEA_THAT_VANISHED_SEQUENCE_DURATION_SEC * 1000; // 240,000ms

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * clamp(t, 0, 1);
}

function smoothstep(e0: number, e1: number, x: number): number {
  const t = clamp((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
}

const _dummy = new THREE.Object3D();
const _camPos = new THREE.Vector3();
const _camLook = new THREE.Vector3();
const _tmpColA = new THREE.Color();
const _tmpColB = new THREE.Color();
const _vecA = new THREE.Vector3();
const _vecB = new THREE.Vector3();

function animateBasinWaterSurface(rig: SeaThatVanishedFilmRig, tSec: number, waterLevelY: number, waveAmp: number) {
  const { waterMesh, waterBasePos } = rig.basin;
  const pos = waterMesh.geometry.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const bx = waterBasePos[i * 3];
    const bz = waterBasePos[i * 3 + 2];
    const wave =
      Math.sin(bx * 0.65 + tSec * 1.45) * waveAmp +
      Math.cos(bz * 0.92 - tSec * 1.15) * waveAmp * 0.72 +
      Math.sin((bx + bz) * 0.48 + tSec * 0.85) * waveAmp * 0.45;
    pos.setY(i, wave);
  }
  pos.needsUpdate = true;
  waterMesh.position.y = waterLevelY;
}

function updateBasinSaltAndEvap(rig: SeaThatVanishedFilmRig, tSec: number, saltOpacity: number, evapStrength: number) {
  const { saltCrustMesh, saltCrustMat, saltCrystals, saltCrystalData, evapMist, evapMistData } = rig.basin;
  saltCrustMat.opacity = clamp(saltOpacity, 0, 0.96);
  saltCrustMesh.visible = saltOpacity > 0.02;

  const showCrystals = false;
  saltCrystals.visible = showCrystals;

  evapMist.visible = evapStrength > 0.03;
  if (evapMist.visible) {
    const mat = evapMist.material as THREE.MeshBasicMaterial;
    mat.opacity = 0.42 * clamp(evapStrength, 0, 1);
    for (let i = 0; i < evapMistData.length; i++) {
      const m = evapMistData[i];
      const cycle = (tSec * m.speed + m.phase) % 1.0;
      const y = -0.75 + cycle * 2.1;
      const puffScale = m.scale * (0.6 + cycle * 0.9) * Math.sin(cycle * Math.PI);
      _dummy.position.set(m.x + Math.sin(tSec * 0.4 + m.phase) * 0.45, y, m.z);
      _dummy.rotation.set(-0.25, m.phase, 0);
      _dummy.scale.set(puffScale, puffScale * 0.65, puffScale);
      _dummy.updateMatrix();
      evapMist.setMatrixAt(i, _dummy.matrix);
    }
    evapMist.instanceMatrix.needsUpdate = true;
  }
}

function updateScientificOverlays(rig: SeaThatVanishedFilmRig, tSec: number, flowSpeed: number, tectonicPush: number) {
  const { inflowArrows, inflowArrowCurves, tectonicArrows } = rig.basin;
  let idx = 0;
  for (let c = 0; c < inflowArrowCurves.length; c++) {
    const curve = inflowArrowCurves[c];
    for (let k = 0; k < 3; k++) {
      const arrow = inflowArrows[idx++];
      if (!arrow) continue;
      const u = (k / 3 + tSec * flowSpeed) % 1.0;
      curve.getPointAt(u, _vecA);
      curve.getPointAt(Math.min(0.995, u + 0.02), _vecB);
      arrow.position.copy(_vecA);
      arrow.lookAt(_vecB);
      const shrink = 1 - tectonicPush * 0.42;
      arrow.scale.setScalar(clamp(shrink, 0.45, 1.0));
    }
  }
  for (let i = 0; i < tectonicArrows.length; i++) {
    const g = tectonicArrows[i];
    const pulse = Math.sin(tSec * 2.4 + i * 0.7) * 0.14;
    g.position.y = 0.85 + Math.sin(tSec * 1.8 + i) * 0.05;
    g.scale.setScalar(0.85 + tectonicPush * 0.25 + pulse * 0.15);
  }
}

function setSkyAndLighting(
  rig: SeaThatVanishedFilmRig,
  zenith: string,
  horizon: string,
  ground: string,
  sunPos: [number, number, number],
  sunHex: string,
  sunInt: number,
  hemiSky: string,
  hemiGround: string,
  hemiInt: number,
  fogHex: string | null,
  fogNear = 18,
  fogFar = 64,
  sunGlow = 0.35,
) {
  rig.skyDome.visible = true;
  rig.skyMat.uniforms.uZenith.value.set(zenith);
  rig.skyMat.uniforms.uHorizon.value.set(horizon);
  rig.skyMat.uniforms.uGround.value.set(ground);
  rig.skyMat.uniforms.uSunDir.value.set(sunPos[0], sunPos[1], sunPos[2]).normalize();
  rig.skyMat.uniforms.uSunColor.value.set(sunHex);
  rig.skyMat.uniforms.uSunGlow.value = sunGlow;

  rig.sunLight.position.set(sunPos[0], sunPos[1], sunPos[2]);
  rig.sunLight.color.set(sunHex);
  rig.sunLight.intensity = sunInt;
  rig.hemiLight.color.set(hemiSky);
  rig.hemiLight.groundColor.set(hemiGround);
  rig.hemiLight.intensity = hemiInt;

  if (fogHex) {
    rig.scene.background = new THREE.Color(fogHex);
    rig.scene.fog = new THREE.Fog(fogHex, fogNear, fogFar);
  } else {
    rig.scene.background = new THREE.Color('#040914');
    rig.scene.fog = null;
  }
}

/**
 * Updates the active 3D documentary stage, lighting, animated environments, and multi-beat
 * cinematography for any sequence (0..7) and local time (0..30,000ms).
 */
export function updateSeaThatVanishedSequence(
  rig: SeaThatVanishedFilmRig,
  sequenceIndex: number,
  localTimeMs: number,
  camera: THREE.PerspectiveCamera,
): void {
  const seq = clamp(Math.floor(sequenceIndex), 0, SEA_THAT_VANISHED_SEQUENCE_COUNT - 1);
  const t = clamp(localTimeMs / 1000, 0, SEA_THAT_VANISHED_SEQUENCE_DURATION_SEC);
  const u = t / SEA_THAT_VANISHED_SEQUENCE_DURATION_SEC;

  // Hide all stages cleanly first; activate only what this sequence needs
  rig.basin.group.visible = false;
  rig.cutaway.group.visible = false;
  rig.cascade.group.visible = false;
  rig.underwater.group.visible = false;
  rig.fieldEvidence.group.visible = false;
  rig.orbital.group.visible = false;
  rig.basin.scientificGroup.visible = false;
  rig.basin.basinRimMat.opacity = 0;

  // ===========================================================================
  // SEQUENCE 01 (00:00–00:30) — THE IMPOSSIBLE QUESTION
  // Modern Mediterranean sweeping aerial -> gradual ancient recession -> push toward Gibraltar
  // ===========================================================================
  if (seq === 0) {
    rig.basin.group.visible = true;
    const retreat = smoothstep(10.5, 22.5, t);
    const waterY = lerp(0.0, -0.78, retreat);
    animateBasinWaterSurface(rig, t, waterY, lerp(0.042, 0.018, retreat));

    // Shift water from rich deep Mediterranean sapphire to concentrated turquoise-amber brine as it retreats
    _tmpColA.set('#0b4b75');
    _tmpColB.set('#226d78');
    rig.basin.waterMat.color.copy(_tmpColA).lerp(_tmpColB, retreat);
    rig.basin.waterMat.opacity = lerp(0.92, 0.85, retreat);
    rig.basin.gibraltarBridge.position.y = lerp(-0.92, -0.46, retreat);

    updateBasinSaltAndEvap(rig, t, smoothstep(12.0, 23.0, t) * 0.72, smoothstep(14.0, 24.0, t) * 0.45);
    rig.basin.basinRimMat.opacity = smoothstep(19.5, 23.0, t) * 0.55;

    // Warm crisp Mediterranean aerial sky shifting gently warmer during ancient Miocene reveal
    const zenith = _tmpColA.set('#1b4a7e').lerp(_tmpColB.set('#30567a'), retreat).getStyle();
    const horizon = _tmpColA.set('#a3cbe3').lerp(_tmpColB.set('#d4c19e'), retreat).getStyle();
    setSkyAndLighting(
      rig,
      zenith,
      horizon,
      '#1e354d',
      [18, 22 - retreat * 6, 12],
      retreat > 0.5 ? '#ffe7c2' : '#fff4e0',
      1.8,
      '#a8d0ea',
      '#6c5d49',
      0.66,
      horizon,
      26,
      78,
      0.32,
    );

    // Animate fine ocean wave ripples subtly across the Mediterranean surface
    if (rig.basin.waterMat.bumpMap) {
      rig.basin.waterMat.bumpMap.offset.set(t * 0.018, t * 0.011);
    }

    // Three deliberate documentary beats inside Seq 01 with sweeping aerial horizon framing:
    // Beat 1 (0–11s): Majestic sunlit aerial sweep across modern Mediterranean (Italy, Sicily, Sardinia, Alps & sky horizon)
    // Beat 2 (11–21s): Descending oblique glide watching shorelines visibly retreat & pale evaporite shelves emerge
    // Beat 3 (21–30s): Cinematic westward push toward Iberia, Morocco & the narrow Strait of Gibraltar
    if (t < 11.0) {
      const k = smoothstep(0, 11, t);
      _camPos.set(lerp(8.2, 1.8, k), lerp(6.8, 5.4, k), lerp(14.6, 11.4, k));
      _camLook.set(lerp(1.4, -1.2, k), lerp(0.25, 0.0, k), lerp(-4.5, -3.2, k));
      camera.fov = 38;
    } else if (t < 21.0) {
      const k = smoothstep(11, 21, t);
      _camPos.set(lerp(1.8, -5.2, k), lerp(5.4, 4.1, k), lerp(11.4, 8.6, k));
      _camLook.set(lerp(-1.2, -5.8, k), lerp(0.0, -0.25, k), lerp(-3.2, -1.6, k));
      camera.fov = lerp(38, 36, k);
    } else {
      const k = smoothstep(21, 30, t);
      const gib = lonLatToBasinXZ(-5.5, 35.93);
      _camPos.set(lerp(-5.2, gib.x + 1.8, k), lerp(4.6, 5.4, k), lerp(8.6, gib.z + 7.8, k));
      _camLook.set(lerp(-5.8, gib.x + 1.0, k), -0.25, lerp(-1.6, gib.z - 0.8, k));
      camera.fov = 35;
    }
  }

  // ===========================================================================
  // SEQUENCE 02 (00:30–01:00) — THE CONNECTION
  // Western Mediterranean & Gibraltar/Betic/Rifian gateways + tectonic convergence schematics
  // ===========================================================================
  else if (seq === 1) {
    rig.basin.group.visible = true;
    rig.basin.scientificGroup.visible = true;
    const constrict = smoothstep(10.0, 27.0, t);
    animateBasinWaterSurface(rig, t, lerp(-0.04, -0.24, constrict), 0.03);
    rig.basin.waterMat.color.set('#0e527c');
    rig.basin.waterMat.opacity = 0.9;
    // Physically uplift the western gateway sill as Africa converges toward Iberia
    rig.basin.gibraltarBridge.position.y = lerp(-0.82, -0.02, constrict);

    updateBasinSaltAndEvap(rig, t, 0, 0);
    updateScientificOverlays(rig, t, lerp(0.18, 0.06, constrict), constrict);

    setSkyAndLighting(
      rig,
      '#1a3b63',
      '#8cb4d0',
      '#1a2b3e',
      [14, 24, 16],
      '#fff0d6',
      1.78,
      '#9ec6e0',
      '#615446',
      0.64,
      '#8cb4d0',
      24,
      74,
      0.26,
    );

    const gib = lonLatToBasinXZ(-5.5, 35.93);
    if (t < 10.5) {
      // Beat 1: High paleogeographic establishing view over Iberia, Morocco & Western Mediterranean
      const k = smoothstep(0, 10.5, t);
      _camPos.set(lerp(gib.x - 1.5, gib.x + 1.2, k), lerp(11.5, 9.6, k), lerp(gib.z + 11.2, gib.z + 9.2, k));
      _camLook.set(lerp(gib.x + 2.5, gib.x + 1.6, k), 0.1, lerp(gib.z - 0.5, gib.z, k));
      camera.fov = 38;
    } else if (t < 21.0) {
      // Beat 2: Scientific map angle tracking Atlantic inflow streams & African tectonic convergence arrows
      const k = smoothstep(10.5, 21.0, t);
      _camPos.set(lerp(gib.x + 1.2, gib.x + 4.8, k), lerp(9.6, 8.2, k), lerp(gib.z + 9.2, gib.z + 6.8, k));
      _camLook.set(lerp(gib.x + 1.6, gib.x + 0.2, k), 0.2, lerp(gib.z, gib.z + 0.3, k));
      camera.fov = 36;
    } else {
      // Beat 3: Intimate closer aerial over the narrowing, uplifting sill constricting Atlantic flow
      const k = smoothstep(21.0, 30.0, t);
      _camPos.set(lerp(gib.x + 4.8, gib.x + 2.6, k), lerp(5.2, 2.8, k), lerp(gib.z + 5.2, gib.z + 3.6, k));
      _camLook.set(gib.x, 0.0, gib.z);
      camera.fov = 34;
    }
  }

  // ===========================================================================
  // SEQUENCE 03 (01:00–01:30) — THE EVAPORATION
  // Falling water levels -> hypersaline brine lagoons + vapor plumes -> vast polygonal salt flats
  // ===========================================================================
  else if (seq === 2) {
    rig.basin.group.visible = true;
    const drawDown = smoothstep(1.0, 22.0, t);
    const waterY = lerp(-0.22, -1.42, drawDown);
    animateBasinWaterSurface(rig, t, waterY, lerp(0.025, 0.008, drawDown));

    // Brine intensifies from teal-blue to warm amber-turquoise mineral brine
    _tmpColA.set('#146482');
    _tmpColB.set('#5a8072');
    rig.basin.waterMat.color.copy(_tmpColA).lerp(_tmpColB, drawDown);
    rig.basin.waterMat.opacity = lerp(0.88, 0.78, drawDown);
    rig.basin.gibraltarBridge.position.y = 0.06;

    const saltReveal = smoothstep(4.5, 21.0, t);
    updateBasinSaltAndEvap(rig, t, saltReveal * 0.94, smoothstep(5.0, 14.0, t) * (1 - smoothstep(24.0, 30.0, t) * 0.35));

    // Sun-baked arid Miocene golden haze (carefully restrained — zero white blowout!)
    setSkyAndLighting(
      rig,
      '#4f6f91',
      '#d8c096',
      '#705e47',
      [22, 13, -10],
      '#ffe2b3',
      1.68,
      '#d6c7a9',
      '#78644a',
      0.62,
      '#d2bc96',
      16,
      58,
      0.42,
    );

    if (t < 10.5) {
      // Beat 1: Oblique shoreline recession along Italian/Sicilian/North African shelves
      const k = smoothstep(0, 10.5, t);
      _camPos.set(lerp(5.8, 2.2, k), lerp(6.2, 4.1, k), lerp(9.4, 6.8, k));
      _camLook.set(lerp(2.2, 0.5, k), lerp(-0.5, -0.9, k), lerp(0.4, 1.0, k));
      camera.fov = 38;
    } else if (t < 20.5) {
      // Beat 2: Mid-height sweep across evaporating turquoise brine pools & rising moisture plumes
      const k = smoothstep(10.5, 20.5, t);
      _camPos.set(lerp(-4.2, 3.6, k), lerp(3.4, 2.6, k), lerp(5.6, 4.4, k));
      _camLook.set(lerp(1.0, 7.2, k), -1.05, lerp(0.6, 1.2, k));
      camera.fov = 36;
    } else {
      // Beat 3: Dramatic low-altitude tracking shot skimming over vast crystalline polygonal salt flats
      const k = smoothstep(20.5, 30.0, t);
      _camPos.set(lerp(4.2, 10.6, k), lerp(1.15, 1.45, k), lerp(4.8, 3.4, k));
      _camLook.set(lerp(10.5, 15.8, k), -0.95, lerp(1.8, 0.6, k));
      camera.fov = 34;
    }
  }

  // ===========================================================================
  // SEQUENCE 04 (01:30–02:00) — THE WORLD BELOW
  // Submarine descent -> 3D geological stratigraphic cutaway -> macro Halite Salt Giant
  // ===========================================================================
  else if (seq === 3) {
    rig.cutaway.group.visible = true;
    const { waterTop, waterTopBase, sliceRevealLight, sedimentMotes, sedimentMoteData } = rig.cutaway;

    // Gentle ocean swell on top of the geological cutaway block
    const wPos = waterTop.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < wPos.count; i++) {
      const bx = waterTopBase[i * 3];
      const bz = waterTopBase[i * 3 + 2];
      wPos.setY(i, Math.sin(bx * 0.7 + t * 1.4) * 0.08 + Math.cos(bz * 0.8 - t * 1.1) * 0.06);
    }
    wPos.needsUpdate = true;

    // Drift marine sediment motes inside upper water volume
    for (let i = 0; i < sedimentMoteData.length; i++) {
      const m = sedimentMoteData[i];
      _dummy.position.set(m.x + Math.sin(t * 0.35 + m.phase) * 0.25, m.y + Math.cos(t * 0.4 + m.phase) * 0.12, m.z);
      _dummy.rotation.set(0, 0, 0);
      _dummy.scale.setScalar(1);
      _dummy.updateMatrix();
      sedimentMotes.setMatrixAt(i, _dummy.matrix);
    }
    sedimentMotes.instanceMatrix.needsUpdate = true;

    // Raking inspection light sweeps across the >1 km thick crystalline halite salt giant layer
    sliceRevealLight.position.set(lerp(-5.5, 5.5, u), -1.0, 7.6);
    sliceRevealLight.intensity = 2.4 + Math.sin(t * 1.5) * 0.25;

    setSkyAndLighting(
      rig,
      '#061321',
      '#0f263d',
      '#050c14',
      [12, 16, 18],
      '#e4f1fb',
      1.45,
      '#6ca4ca',
      '#2a3642',
      0.58,
      '#0b1d2e',
      18,
      54,
      0.1,
    );

    if (t < 10.0) {
      // Beat 1: Descending from above the Mediterranean sea surface to reveal the entire stratigraphic block
      const k = smoothstep(0, 10.0, t);
      _camPos.set(lerp(-9.5, -5.8, k), lerp(6.2, 1.4, k), lerp(15.2, 14.8, k));
      _camLook.set(lerp(0.0, -0.4, k), lerp(1.2, -0.6, k), 0.5);
      camera.fov = 38;
    } else if (t < 21.0) {
      // Beat 2: Smooth documentary lateral pan reading all 5 subsurface rock strata left-to-right
      const k = smoothstep(10.0, 21.0, t);
      _camPos.set(lerp(-5.8, 5.4, k), lerp(0.8, -0.4, k), lerp(14.8, 12.6, k));
      _camLook.set(lerp(-1.2, 1.4, k), lerp(-0.7, -1.0, k), 2.0);
      camera.fov = 36;
    } else {
      // Beat 3: Focused inspection glide across the Halite Salt Giant while keeping adjacent gypsum & marl strata visible
      const k = smoothstep(21.0, 30.0, t);
      _camPos.set(lerp(4.2, -3.2, k), lerp(-0.85, -1.05, k), lerp(11.6, 10.8, k));
      _camLook.set(lerp(1.4, -1.2, k), -1.05, 3.6);
      camera.fov = 34;
    }
  }

  // ===========================================================================
  // SEQUENCE 05 (02:00–02:30) — THE ATLANTIC RETURNS (~5.33 Ma Zanclean Model)
  // Gibraltar sill breach aerial -> turbulent foaming canyon cascade -> surging basin refill
  // ===========================================================================
  else if (seq === 4) {
    rig.cascade.group.visible = true;
    const { cascadeSheet, cascadeBasePos, cascadeMat, medFloodWater, medFloodBasePos, sprayParticles, sprayData } = rig.cascade;

    // Scroll frothy rushing water texture rapidly eastward down the incised Gibraltar sill
    if (cascadeMat.map) {
      cascadeMat.map.offset.x = -(t * 1.45) % 1;
      cascadeMat.map.offset.y = Math.sin(t * 0.9) * 0.08;
    }

    // Dynamic vertex waves plunging down the cascade chute
    const cPos = cascadeSheet.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < cPos.count; i++) {
      const bx = cascadeBasePos[i * 3];
      const by = cascadeBasePos[i * 3 + 1];
      const bz = cascadeBasePos[i * 3 + 2];
      const surge = Math.sin(bx * 1.2 - t * 6.5) * 0.16 + Math.cos(bz * 1.8 + t * 4.2) * 0.1;
      cPos.setY(i, by + surge);
    }
    cPos.needsUpdate = true;

    // Rising turbulent Mediterranean floodwater filling the dry basin east of the sill
    const fillProgress = smoothstep(2.0, 29.0, t);
    medFloodWater.position.y = lerp(-3.85, -1.45, fillProgress);
    const fPos = medFloodWater.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < fPos.count; i++) {
      const bx = medFloodBasePos[i * 3];
      const bz = medFloodBasePos[i * 3 + 2];
      fPos.setY(i, Math.sin(bx * 0.7 - t * 3.4) * 0.12 + Math.cos(bz * 0.65 + t * 2.6) * 0.09);
    }
    fPos.needsUpdate = true;

    // Animated soft mist spray plumes billowing along the cataract
    for (let i = 0; i < sprayData.length; i++) {
      const p = sprayData[i];
      const prog = (p.u + t * p.speed) % 1.0;
      const wx = lerp(-6.2, 9.8, prog);
      const chuteY = 3.15 - smoothstep(0.08, 0.92, prog) * 7.6;
      const baseY = Math.max(medFloodWater.position.y + 0.25, chuteY);
      const bounce = Math.sin(prog * Math.PI) * 1.05 + Math.sin(t * 4.2 + p.phase) * 0.22;
      const zCurve = Math.sin(wx * 0.14) * 1.1 + p.lateral * (0.55 + prog * 1.05);
      const sc = p.scale * (0.72 + Math.sin(prog * Math.PI) * 1.05);
      _dummy.position.set(wx, baseY + bounce * 0.55, zCurve);
      _dummy.rotation.set(-0.42, 0.35, Math.sin(p.phase) * 0.2);
      _dummy.scale.set(sc, sc * 0.72, sc);
      _dummy.updateMatrix();
      sprayParticles.setMatrixAt(i, _dummy.matrix);
    }
    sprayParticles.instanceMatrix.needsUpdate = true;

    // Dramatic moody oceanic daylight over the breached Gibraltar gorge
    setSkyAndLighting(
      rig,
      '#1e3c5a',
      '#8fb4ca',
      '#243647',
      [-16, 18, 12],
      '#eef4fa',
      1.75,
      '#9bc3da',
      '#5b5348',
      0.66,
      '#87acc2',
      22,
      68,
      0.24,
    );

    if (t < 10.5) {
      // Beat 1: High dramatic aerial revealing elevated Atlantic pouring eastward over the Gibraltar sill
      const k = smoothstep(0, 10.5, t);
      _camPos.set(lerp(-5.5, 1.5, k), lerp(11.4, 8.6, k), lerp(14.8, 12.6, k));
      _camLook.set(lerp(-1.5, 2.2, k), lerp(0.5, -0.8, k), 0.2);
      camera.fov = 38;
    } else if (t < 21.0) {
      // Beat 2: Dramatic elevated canyon sweep capturing both rocky Gibraltar gorge cliffs and surging whitewater torrent
      const k = smoothstep(10.5, 21.0, t);
      _camPos.set(lerp(5.8, 10.6, k), lerp(7.4, 5.2, k), lerp(12.2, 8.8, k));
      _camLook.set(lerp(-0.8, 2.4, k), lerp(-0.5, -1.6, k), 0.2);
      camera.fov = 38;
    } else {
      // Beat 3: Sweeping perspective across the rapidly rising, surging basin waters expanding eastward
      const k = smoothstep(21.0, 30.0, t);
      _camPos.set(lerp(11.4, 15.2, k), lerp(3.8, 2.2, k), lerp(8.2, 4.8, k));
      _camLook.set(lerp(3.2, 0.8, k), lerp(-1.4, -1.2, k), 0.0);
      camera.fov = 36;
    }
  }

  // ===========================================================================
  // SEQUENCE 06 (02:30–03:00) — LIFE RETURNS
  // Serene sunlit underwater Mediterranean reef, swaying seagrass & schooling pelagic fish
  // ===========================================================================
  else if (seq === 5) {
    rig.underwater.group.visible = true;
    const { causticMat, godRays, fishSchool, fishData, seagrass, seagrassData, bubbles, bubbleData } = rig.underwater;

    // Undulating sunlit water caustics
    if (causticMat.map) {
      causticMat.map.offset.set(t * 0.055, Math.sin(t * 0.28) * 0.08);
    }

    // Gentle sway on volumetric underwater god-rays
    for (let i = 0; i < godRays.length; i++) {
      godRays[i].rotation.z = -0.22 + Math.sin(t * 0.42 + i * 1.1) * 0.04;
    }

    // Natural current sway on Mediterranean seagrass blades
    for (let i = 0; i < seagrassData.length; i++) {
      const g = seagrassData[i];
      const swayX = Math.sin(t * 1.35 + g.phase + g.x * 0.25) * 0.24;
      const swayZ = Math.cos(t * 1.05 + g.phase) * 0.16;
      _dummy.position.set(g.x, g.y, g.z);
      _dummy.rotation.set(swayZ, g.ry, swayX);
      _dummy.scale.set(1, g.h, 1);
      _dummy.updateMatrix();
      seagrass.setMatrixAt(i, _dummy.matrix);
    }
    seagrass.instanceMatrix.needsUpdate = true;

    // Cohesive swimming schools of silver-blue pelagic fish gliding along oceanic currents
    for (let i = 0; i < fishData.length; i++) {
      const f = fishData[i];
      const ang = t * f.speed + f.phase;
      const x = f.baseX + Math.cos(ang) * f.orbitR;
      const z = f.baseZ + Math.sin(ang) * (f.orbitR * 0.65);
      const y = f.baseY + Math.sin(t * 0.9 + f.phase) * 0.35;
      const dx = -Math.sin(ang) * f.orbitR;
      const dz = Math.cos(ang) * (f.orbitR * 0.65);
      const heading = Math.atan2(-dz, dx);
      const tailWag = Math.sin(t * 8.5 + f.phase * 3) * 0.14;
      _dummy.position.set(x, y, z);
      _dummy.rotation.set(0, heading + tailWag, Math.sin(t * 1.2 + f.phase) * 0.06);
      _dummy.scale.setScalar(f.scale);
      _dummy.updateMatrix();
      fishSchool.setMatrixAt(i, _dummy.matrix);
    }
    fishSchool.instanceMatrix.needsUpdate = true;

    // Rising delicate micro-bubbles & drifting marine snow
    for (let i = 0; i < bubbleData.length; i++) {
      const b = bubbleData[i];
      const y = -3.4 + ((b.y + 3.4 + t * b.speed) % 10.2);
      _dummy.position.set(b.x + Math.sin(t * 1.1 + b.phase) * 0.18, y, b.z);
      _dummy.rotation.set(0, 0, 0);
      _dummy.scale.setScalar(b.scale);
      _dummy.updateMatrix();
      bubbles.setMatrixAt(i, _dummy.matrix);
    }
    bubbles.instanceMatrix.needsUpdate = true;

    // Rich sunlit underwater pelagic palette
    setSkyAndLighting(
      rig,
      '#1e779e',
      '#0b4363',
      '#052136',
      [4, 24, 6],
      '#b8f0fa',
      1.6,
      '#4ec2dc',
      '#0f3b4d',
      0.78,
      '#0b4464',
      6,
      30,
      0.2,
    );

    if (t < 10.0) {
      // Beat 1: Serene descent into sunlit turquoise-blue pelagic waters
      const k = smoothstep(0, 10.0, t);
      _camPos.set(lerp(-5.2, -2.4, k), lerp(3.4, 0.8, k), lerp(9.4, 7.2, k));
      _camLook.set(lerp(0.5, 0.8, k), lerp(0.4, -0.4, k), -1.0);
      camera.fov = 40;
    } else if (t < 21.0) {
      // Beat 2: Gliding alongside cohesive schooling fish above swaying seagrass meadows
      const k = smoothstep(10.0, 21.0, t);
      _camPos.set(lerp(-2.4, 4.6, k), lerp(0.8, -1.1, k), lerp(7.2, 6.2, k));
      _camLook.set(lerp(0.8, -0.8, k), lerp(-0.4, -0.8, k), -0.6);
      camera.fov = 38;
    } else {
      // Beat 3: Graceful upward rise through glowing god-rays toward the sunlit ocean surface
      const k = smoothstep(21.0, 30.0, t);
      _camPos.set(lerp(4.6, 1.2, k), lerp(-1.1, 2.2, k), lerp(6.2, 7.8, k));
      _camLook.set(lerp(-0.8, 0.0, k), lerp(-0.2, 3.8, k), -2.5);
      camera.fov = 40;
    }
  }

  // ===========================================================================
  // SEQUENCE 07 (03:00–03:30) — THE EVIDENCE
  // Present-day Sicilian/Sorbas exposed gypsum cliff outcrop + 2 modern field geologists
  // ===========================================================================
  else if (seq === 6) {
    rig.fieldEvidence.group.visible = true;
    const { geologistA, geologistB, dustMotes, dustData } = rig.fieldEvidence;

    // Subtle natural fieldwork animations (grounded, realistic documentary observation — zero cartoon bounce!)
    geologistA.head.rotation.x = 0.22 + Math.sin(t * 0.8) * 0.07;
    geologistA.head.rotation.y = Math.sin(t * 0.45) * 0.14;
    // Geologist A gently taps rock sample / raises left hand to inspect selenite crystal
    const tapBeat = Math.sin(t * 1.9);
    geologistA.rightArm.rotation.x = -0.82 + Math.max(0, tapBeat) * 0.22;
    geologistA.leftArm.rotation.x = -0.95 + Math.sin(t * 0.6) * 0.08;

    // Geologist B studies sediment core tray and glances between core and outcrop strata
    geologistB.head.rotation.x = 0.28 + Math.sin(t * 0.55 + 1.2) * 0.1;
    geologistB.head.rotation.y = -0.25 + Math.sin(t * 0.38) * 0.28;
    geologistB.rightArm.rotation.x = -0.68 + Math.sin(t * 0.9) * 0.1;
    geologistB.leftArm.rotation.x = -0.78;

    // Drifting warm hillside dust motes
    for (let i = 0; i < dustData.length; i++) {
      const d = dustData[i];
      _dummy.position.set(d.x + Math.sin(t * d.speed + d.phase) * 0.45, d.y + Math.cos(t * 0.3 + d.phase) * 0.15, d.z);
      _dummy.rotation.set(0, 0, 0);
      _dummy.scale.setScalar(1);
      _dummy.updateMatrix();
      dustMotes.setMatrixAt(i, _dummy.matrix);
    }
    dustMotes.instanceMatrix.needsUpdate = true;

    // Warm golden Mediterranean late-afternoon field daylight
    setSkyAndLighting(
      rig,
      '#2c6294',
      '#d5c8b2',
      '#8b7960',
      [16, 15, 14],
      '#fff0d2',
      1.85,
      '#b6d2e8',
      '#8b775c',
      0.68,
      '#d2c5ae',
      18,
      58,
      0.34,
    );

    if (t < 10.5) {
      // Beat 1: Wide documentary establishing shot of sunlit Sicilian gypsum outcrop & two field geologists
      const k = smoothstep(0, 10.5, t);
      _camPos.set(lerp(-5.4, -3.2, k), lerp(2.6, 2.05, k), lerp(7.8, 6.2, k));
      _camLook.set(lerp(0.0, -0.2, k), lerp(2.0, 1.5, k), -1.8);
      camera.fov = 38;
    } else if (t < 21.0) {
      // Beat 2: Grounded documentary wide-medium pan showing both field geologists, core tray & towering cliff strata
      const k = smoothstep(10.5, 21.0, t);
      _camPos.set(lerp(-3.4, 3.2, k), lerp(1.78, 1.85, k), lerp(4.6, 4.9, k));
      _camLook.set(lerp(-0.9, 0.65, k), lerp(1.28, 1.15, k), lerp(-0.7, 0.25, k));
      camera.fov = 35;
    } else {
      // Beat 3: Rising detail glide along the exposed selenite crystal bedding planes & sediment core tray
      const k = smoothstep(21.0, 30.0, t);
      _camPos.set(lerp(1.4, -0.8, k), lerp(1.35, 3.2, k), lerp(3.4, 5.4, k));
      _camLook.set(lerp(0.2, -0.5, k), lerp(1.1, 2.8, k), -2.4);
      camera.fov = 36;
    }
  }

  // ===========================================================================
  // SEQUENCE 08 (03:30–04:00) — THE SEA WE KNOW
  // Modern Mediterranean golden-hour coastline -> full basin ascent -> orbital Earth pullback & Title
  // ===========================================================================
  else {
    if (t < 17.5) {
      // Beats 1 & 2 (0–17.5s): Modern sunlit Mediterranean coastline ascending smoothly to basin-wide aerial
      rig.basin.group.visible = true;
      animateBasinWaterSurface(rig, t, 0.0, 0.036);
      rig.basin.waterMat.color.set('#0b4d78');
      rig.basin.waterMat.opacity = 0.92;
      rig.basin.gibraltarBridge.position.y = -0.92;
      updateBasinSaltAndEvap(rig, t, 0, 0);

      // Subtle nostalgic trace of ancient buried evaporite basin silhouette mid-ascent, then fades back to living sea
      rig.basin.basinRimMat.opacity = smoothstep(8.5, 12.0, t) * (1 - smoothstep(14.5, 17.2, t)) * 0.48;

      setSkyAndLighting(
        rig,
        '#194575',
        '#c2b8a8',
        '#16293d',
        [22, 14, 10],
        '#ffe8c4',
        1.82,
        '#a8cde5',
        '#5d5548',
        0.64,
        '#b8c7d4',
        26,
        82,
        0.38,
      );

      if (t < 9.5) {
        const k = smoothstep(0, 9.5, t);
        _camPos.set(lerp(3.5, 0.8, k), lerp(2.8, 7.6, k), lerp(8.4, 12.8, k));
        _camLook.set(lerp(1.2, 2.2, k), lerp(-0.1, -0.3, k), lerp(1.5, -0.2, k));
        camera.fov = 38;
      } else {
        const k = smoothstep(9.5, 17.5, t);
        _camPos.set(lerp(0.8, -1.5, k), lerp(7.6, 16.5, k), lerp(12.8, 19.5, k));
        _camLook.set(lerp(2.2, 1.5, k), -0.4, -0.4);
        camera.fov = lerp(38, 42, k);
      }
    } else {
      // Beat 3 (17.5–30.0s): Majestic slow orbital Earth pullback into deep space for final title card
      rig.orbital.group.visible = true;
      rig.skyDome.visible = false;
      const k = smoothstep(17.5, 30.0, t);

      rig.scene.background = new THREE.Color('#040812');
      rig.scene.fog = null;
      rig.sunLight.position.set(28, 14, 22);
      rig.sunLight.color.set('#fff6e8');
      rig.sunLight.intensity = 2.05;
      rig.hemiLight.color.set('#385a82');
      rig.hemiLight.groundColor.set('#050a14');
      rig.hemiLight.intensity = 0.32;

      // Subtle majestic Earth & cloud drift centered on the Mediterranean
      rig.orbital.earthMesh.rotation.y = -Math.PI * 0.5 - (16 * Math.PI) / 180 + k * 0.09;
      rig.orbital.cloudsMesh.rotation.y = rig.orbital.earthMesh.rotation.y + 0.03 + k * 0.035;
      rig.orbital.basinPulseMat.opacity = smoothstep(18.0, 20.5, t) * (1 - smoothstep(23.5, 26.0, t)) * 0.34;

      // Slow dignified orbital retreat framing Earth's sunlit Mediterranean curvature cleanly below the final title in deep space
      _camPos.set(lerp(0.5, 1.4, k), lerp(1.6, 5.4, k), lerp(21.2, 35.5, k));
      _camLook.set(lerp(0.2, 0.0, k), lerp(0.8, 6.2, k), 0.0);
      camera.fov = 36;
    }
  }

  camera.position.copy(_camPos);
  camera.lookAt(_camLook);
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
}
