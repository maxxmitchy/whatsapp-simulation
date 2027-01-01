import * as THREE from 'three';
import {
  buildDinosaursLostEarthFilmRig,
  clamp,
  lerp,
  sampleCretaceousGroundY,
  smoothstep,
  type ArticulatedDinosaurRig,
  type BirdRig,
  type DinosaursLostEarthFilmRig,
  type DinoTrackFn,
} from './dinosaursLostEarthAssets';

export { buildDinosaursLostEarthFilmRig };
export type { DinosaursLostEarthFilmRig, DinoTrackFn };

export const DINOSAURS_LOST_EARTH_SEQUENCE_COUNT = 8;
export const DINOSAURS_LOST_EARTH_SEQUENCE_DURATION_SEC = 30;
export const DINOSAURS_LOST_EARTH_TOTAL_DURATION_MS =
  DINOSAURS_LOST_EARTH_SEQUENCE_COUNT * DINOSAURS_LOST_EARTH_SEQUENCE_DURATION_SEC * 1000; // 240,000ms

// Reusable module-scope math scratchpads (zero GC per frame)
const _camPos = new THREE.Vector3();
const _camLook = new THREE.Vector3();
const _dummy = new THREE.Object3D();
const _colA = new THREE.Color();
const _colB = new THREE.Color();

function setSkyAndLighting(
  rig: DinosaursLostEarthFilmRig,
  topHex: string,
  horizonHex: string,
  bottomHex: string,
  sunPos: [number, number, number],
  sunHex: string,
  sunIntensity: number,
  hemiSkyHex: string,
  hemiGroundHex: string,
  hemiIntensity: number,
  fogHex: string | null,
  fogNear = 18,
  fogFar = 74,
  sunGlow = 0.34,
): void {
  rig.skyDome.visible = true;
  rig.skyMat.uniforms.uTop.value.set(topHex);
  rig.skyMat.uniforms.uHorizon.value.set(horizonHex);
  rig.skyMat.uniforms.uBottom.value.set(bottomHex);
  rig.skyMat.uniforms.uSunDir.value.set(sunPos[0], sunPos[1], sunPos[2]).normalize();
  rig.skyMat.uniforms.uSunColor.value.set(sunHex);
  rig.skyMat.uniforms.uSunIntensity.value = sunGlow;

  rig.sunLight.position.set(sunPos[0], sunPos[1], sunPos[2]);
  rig.sunLight.color.set(sunHex);
  rig.sunLight.intensity = sunIntensity;

  rig.hemiLight.color.set(hemiSkyHex);
  rig.hemiLight.groundColor.set(hemiGroundHex);
  rig.hemiLight.intensity = hemiIntensity;

  if (fogHex) {
    rig.scene.background = new THREE.Color(fogHex);
    rig.scene.fog = new THREE.Fog(fogHex, fogNear, fogFar);
  } else {
    rig.scene.fog = null;
  }
}

function animateDinosaur(dino: ArticulatedDinosaurRig, t: number, sluggish = 1.0): void {
  const walkRate = (dino.kind === 'hadrosaur' ? 2.1 : 1.55) * sluggish;
  const cyc = t * walkRate + dino.phase;
  const dist = t * dino.speed * sluggish;
  const px = dino.baseX + Math.sin(dino.heading) * dist;
  const pz = dino.baseZ + Math.cos(dino.heading) * dist;
  const py = sampleCretaceousGroundY(px, pz);

  dino.root.position.set(px, py, pz);
  dino.root.rotation.y = dino.heading + Math.sin(t * 0.22 + dino.phase) * 0.08;

  // Believable heavy stride bob & weight shift
  const strideBob = Math.abs(Math.sin(cyc)) * (dino.kind === 'hadrosaur' ? 0.11 : 0.06);
  dino.torso.position.y = (dino.kind === 'hadrosaur' ? 1.62 : 1.44) + strideBob;
  dino.torso.rotation.z = Math.sin(cyc) * 0.035;
  dino.torso.rotation.x = Math.cos(cyc * 2) * 0.018;

  // Alternating quadruped/biped leg kinematics
  const swing = dino.kind === 'hadrosaur' ? 0.42 : 0.34;
  dino.legBL.rotation.x = Math.sin(cyc) * swing;
  dino.legBR.rotation.x = -Math.sin(cyc) * swing;
  dino.legFL.rotation.x = -Math.sin(cyc) * swing * (dino.kind === 'hadrosaur' ? 0.65 : 0.92);
  dino.legFR.rotation.x = Math.sin(cyc) * swing * (dino.kind === 'hadrosaur' ? 0.65 : 0.92);

  // Expressive browsing neck/head movement & jaw chewing
  const browseDip = Math.max(0, Math.sin(t * 0.42 + dino.phase * 1.3)) * (dino.kind === 'hadrosaur' ? 0.44 : 0.28);
  dino.neckPivot.rotation.x = browseDip + Math.sin(cyc) * 0.04;
  dino.neckPivot.rotation.y = Math.sin(t * 0.55 + dino.phase) * 0.24;
  dino.headPivot.rotation.y = Math.sin(t * 0.72 + dino.phase + 0.6) * 0.22;
  dino.headPivot.rotation.x = -browseDip * 0.35 + Math.sin(t * 0.8 + dino.phase) * 0.08;
  dino.jawPivot.rotation.x = browseDip > 0.18 ? Math.abs(Math.sin(t * 5.2 + dino.phase)) * 0.18 : 0.02;

  // Counterbalancing wave travelling down the muscular tail
  for (let i = 0; i < dino.tailSegs.length; i++) {
    dino.tailSegs[i].rotation.y = Math.sin(cyc - i * 0.65) * (0.09 + i * 0.035);
    dino.tailSegs[i].rotation.x = Math.cos(cyc * 0.8 - i * 0.5) * 0.03;
  }
}

function animateBird(bird: BirdRig, t: number): void {
  if (bird.mode === 'soar') {
    const ang = t * bird.speed + bird.phase;
    const x = bird.baseX + Math.cos(ang) * bird.radius;
    const z = bird.baseZ + Math.sin(ang) * bird.radius * 0.68;
    const y = bird.baseY + Math.sin(ang * 2.0 + bird.phase) * 0.45;
    bird.root.position.set(x, y, z);
    const dx = -Math.sin(ang) * bird.radius;
    const dz = Math.cos(ang) * bird.radius * 0.68;
    bird.root.rotation.y = Math.atan2(dx, dz);
    bird.root.rotation.z = -0.22 * Math.cos(ang);
    // Natural alternating flap-and-glide cadence
    const glide = smoothstep(0.1, 0.4, Math.sin(t * 0.7 + bird.phase));
    const flap = Math.sin(t * 9.5 + bird.phase) * (0.12 + 0.58 * glide);
    bird.wingL.rotation.z = flap;
    bird.wingR.rotation.z = -flap;
  } else {
    // Hopping & foraging on sheltered ground
    const hopCycle = t * bird.speed + bird.phase;
    const hop = Math.max(0, Math.sin(hopCycle * 2.6)) * 0.14;
    const x = bird.baseX + Math.sin(hopCycle * 0.6) * bird.radius;
    const z = bird.baseZ + Math.cos(hopCycle * 0.5) * bird.radius * 0.7;
    bird.root.position.set(x, bird.baseY + hop, z);
    bird.root.rotation.y = Math.atan2(Math.cos(hopCycle * 0.6), -Math.sin(hopCycle * 0.5));
    bird.head.rotation.x = Math.max(0, Math.sin(t * 2.4 + bird.phase)) * 0.45;
    bird.head.rotation.y = Math.sin(t * 1.9 + bird.phase) * 0.38;
    bird.wingL.rotation.z = -0.32 + hop * 2.2;
    bird.wingR.rotation.z = 0.32 - hop * 2.2;
  }
}

function animateCretaceousOceanAndLife(rig: DinosaursLostEarthFilmRig, t: number, showPrehistoric: boolean): void {
  const { waterMesh, waterBasePos, dinosaurs, pterosaurs, marineReptile, marineFish, marineFishData } = rig.cretaceous;

  // Animated coastal ocean swells
  const wPos = waterMesh.geometry.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < wPos.count; i++) {
    const bx = waterBasePos[i * 3];
    const bz = waterBasePos[i * 3 + 2];
    wPos.setY(i, Math.sin(bx * 0.65 + t * 1.6) * 0.06 + Math.cos(bz * 0.55 - t * 1.2) * 0.045);
  }
  wPos.needsUpdate = true;
  if (rig.cretaceous.waterMat.bumpMap) {
    rig.cretaceous.waterMat.bumpMap.offset.set((t * 0.024) % 1, (t * 0.015) % 1);
  }

  for (const d of dinosaurs) {
    d.root.visible = showPrehistoric;
    if (showPrehistoric) animateDinosaur(d, t, 1.0);
  }

  for (const p of pterosaurs) {
    p.root.visible = showPrehistoric;
    if (showPrehistoric) {
      const ang = t * p.speed + p.phase;
      const x = p.orbitCenterX + Math.cos(ang) * p.orbitRadius;
      const z = p.orbitCenterZ + Math.sin(ang) * p.orbitRadius * 0.72;
      const y = p.baseY + Math.sin(ang * 1.8) * 0.65;
      p.root.position.set(x, y, z);
      const dx = -Math.sin(ang) * p.orbitRadius;
      const dz = Math.cos(ang) * p.orbitRadius * 0.72;
      p.root.rotation.y = Math.atan2(dx, dz);
      p.root.rotation.z = -0.24;
      const wingBeat = Math.sin(t * 3.4 + p.phase) * 0.28 * (0.4 + 0.6 * smoothstep(0.2, 0.7, Math.sin(t * 0.45 + p.phase)));
      p.wingL.rotation.z = wingBeat;
      p.wingR.rotation.z = -wingBeat;
    }
  }

  marineReptile.visible = showPrehistoric;
  if (showPrehistoric) {
    const mAng = t * 0.24 + 0.6;
    marineReptile.position.set(13.8 + Math.cos(mAng) * 3.4, -0.1 + Math.sin(t * 1.4) * 0.08, 1.4 + Math.sin(mAng) * 3.8);
    marineReptile.rotation.y = Math.atan2(-Math.sin(mAng) * 3.4, Math.cos(mAng) * 3.8);
  }

  marineFish.visible = showPrehistoric;
  if (showPrehistoric) {
    for (let i = 0; i < marineFishData.length; i++) {
      const f = marineFishData[i];
      const fx = f.x + Math.sin(t * 0.45 + f.phase) * 2.2;
      const fz = ((f.z + t * f.speed + 10) % 20) - 10;
      _dummy.position.set(fx, f.y + Math.sin(t * 1.8 + f.phase) * 0.05, fz);
      _dummy.rotation.set(0, Math.sin(t * 4.5 + f.phase) * 0.14, 0);
      _dummy.scale.setScalar(f.scale);
      _dummy.updateMatrix();
      marineFish.setMatrixAt(i, _dummy.matrix);
    }
    marineFish.instanceMatrix.needsUpdate = true;
  }
}

// =============================================================================
// MASTER 8-SEQUENCE CHOREOGRAPHY DISPATCHER (EXACTLY 240 SECONDS = 8 × 30s)
// =============================================================================
export function updateDinosaursLostEarthSequence(
  rig: DinosaursLostEarthFilmRig,
  sequenceIndex: number,
  localTimeMs: number,
  camera: THREE.PerspectiveCamera,
): void {
  const seq = clamp(Math.floor(sequenceIndex), 0, DINOSAURS_LOST_EARTH_SEQUENCE_COUNT - 1);
  const t = clamp(localTimeMs / 1000, 0, DINOSAURS_LOST_EARTH_SEQUENCE_DURATION_SEC);

  // Hide all stages before enabling the active sequence's stage
  rig.cretaceous.group.visible = false;
  rig.orbital.group.visible = false;
  rig.impact.group.visible = false;
  rig.spread.group.visible = false;
  rig.survivors.group.visible = false;
  rig.evidence.group.visible = false;

  // Reset shared Cretaceous toggles
  rig.cretaceous.ashParticles.visible = false;
  rig.cretaceous.darknessVeil.visible = false;
  rig.cretaceous.foodWebGroup.visible = false;
  rig.cretaceous.modernDeer.root.visible = false;
  for (const mb of rig.cretaceous.modernBirds) mb.root.visible = false;

  // ===========================================================================
  // SEQUENCE 01 (00:00–00:30) — A WORLD BEFORE THE END
  // Lush Late Cretaceous forest & coastline, walking/browsing dinosaurs, soaring pterosaurs & marine life
  // ===========================================================================
  if (seq === 0) {
    rig.cretaceous.group.visible = true;
    rig.cretaceous.foliageMat.color.set('#4d7339');
    rig.cretaceous.fernMat.color.set('#649442');
    rig.cretaceous.waterMat.color.set('#146a87');
    animateCretaceousOceanAndLife(rig, t, true);

    setSkyAndLighting(
      rig,
      '#286aa8',
      '#d9e6ec',
      '#1e3b4d',
      [28, 17, 16],
      '#fff1d4',
      2.35,
      '#bce0f7',
      '#70694f',
      0.92,
      '#cadbe6',
      38,
      138,
      0.42,
    );

    if (t < 10.0) {
      // Beat 1 (0–10s): Golden-hour crane descending over lush conifers, grazing herd, coastal bay & soaring pterosaurs
      const k = smoothstep(0, 10.0, t);
      _camPos.set(lerp(-7.5, -2.2, k), lerp(6.2, 3.6, k), lerp(15.2, 13.6, k));
      _camLook.set(lerp(0.8, 0.2, k), lerp(2.2, 1.9, k), lerp(1.5, 3.2, k));
      camera.fov = 38;
    } else if (t < 20.5) {
      // Beat 2 (10–20.5s): Hero 3/4 wildlife tracking shot framing the horned ceratopsian & hadrosaur family with breathing room
      const k = smoothstep(10.0, 20.5, t);
      _camPos.set(lerp(-3.2, 2.4, k), lerp(3.4, 3.0, k), lerp(15.2, 14.6, k));
      _camLook.set(lerp(-1.2, 0.8, k), lerp(1.9, 1.8, k), lerp(4.6, 5.2, k));
      camera.fov = 36;
    } else {
      // Beat 3 (20.5–30s): Sweeping reveal across turquoise Cretaceous bay, surfacing plesiosaur, schooling fish & soaring pterosaurs
      const k = smoothstep(20.5, 30.0, t);
      _camPos.set(lerp(6.8, 9.8, k), lerp(3.4, 4.6, k), lerp(10.8, 11.4, k));
      _camLook.set(lerp(13.8, 15.2, k), lerp(1.1, 2.5, k), lerp(1.2, -3.0, k));
      camera.fov = lerp(36, 40, k);
    }
  }

  // ===========================================================================
  // SEQUENCE 02 (00:30–01:00) — THE APPROACH
  // Orbital Earth & tumbling carbonaceous asteroid converging toward Mexico's Yucatán Peninsula
  // ===========================================================================
  else if (seq === 1) {
    rig.orbital.group.visible = true;
    rig.skyDome.visible = false;
    rig.scene.background = new THREE.Color('#040812');
    rig.scene.fog = null;

    rig.sunLight.position.set(28, 12, 20);
    rig.sunLight.color.set('#fff6e8');
    rig.sunLight.intensity = 2.45;
    rig.hemiLight.color.set('#4c76a8');
    rig.hemiLight.groundColor.set('#050a14');
    rig.hemiLight.intensity = 0.36;

    const approach = smoothstep(0, 30.0, t);
    rig.orbital.earthMesh.rotation.y = (0.5 * Math.PI) / 180 + approach * 0.08;
    rig.orbital.cloudsMesh.rotation.y = rig.orbital.earthMesh.rotation.y + 0.02 + approach * 0.04;

    // Tumbling 10–15 km carbonaceous asteroid moving steadily along its impact corridor toward Yucatán
    rig.orbital.asteroidGroup.visible = true;
    rig.orbital.asteroidGroup.position.set(
      lerp(15.5, 1.35, approach),
      lerp(6.0, 0.72, approach),
      lerp(26.0, 13.4, approach),
    );
    rig.orbital.asteroidMesh.rotation.set(t * 0.32, t * 0.54, t * 0.21);
    const astScale = lerp(1.05, 0.42, approach);
    rig.orbital.asteroidGroup.scale.setScalar(astScale);

    // Scientific trajectory arc & Yucatán target footprint ring illuminate cleanly in Beats 2 & 3
    rig.orbital.trajectoryGroup.visible = t > 8.0;
    rig.orbital.targetRingMat.opacity = smoothstep(8.0, 12.5, t) * (0.72 + 0.22 * Math.sin(t * 3.5));

    if (t < 10.0) {
      // Beat 1: Wide orbital reveal — Earth in background as dark cratered asteroid glides across foreground
      const k = smoothstep(0, 10.0, t);
      _camPos.set(lerp(18.5, 14.2, k), lerp(6.8, 5.4, k), lerp(31.2, 26.8, k));
      _camLook.set(lerp(5.5, 3.2, k), lerp(2.2, 1.2, k), lerp(10.0, 6.0, k));
      camera.fov = 38;
    } else if (t < 20.0) {
      // Beat 2: Tracking alongside the asteroid with scale/trajectory arc curving toward the Americas
      const k = smoothstep(10.0, 20.0, t);
      _camPos.set(lerp(14.2, 8.8, k), lerp(5.4, 3.8, k), lerp(26.8, 22.4, k));
      _camLook.set(lerp(3.2, 1.0, k), lerp(1.2, 0.4, k), lerp(6.0, 11.2, k));
      camera.fov = 36;
    } else {
      // Beat 3: Focused geographic view of the Gulf of Mexico & Yucatán Peninsula target zone as bolide closes in
      const k = smoothstep(20.0, 30.0, t);
      _camPos.set(lerp(8.8, 3.4, k), lerp(3.8, 2.2, k), lerp(22.4, 18.8, k));
      _camLook.set(lerp(1.0, 0.2, k), lerp(0.4, 0.2, k), lerp(11.2, 12.1, k));
      camera.fov = 34;
    }
  }

  // ===========================================================================
  // SEQUENCE 03 (01:00–01:30) — THE COLLISION
  // Realistic planetary impact physics: atmospheric entry -> transient excavation & ejecta curtain -> peak-ring rebound!
  // ===========================================================================
  else if (seq === 2) {
    rig.impact.group.visible = true;
    const {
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
    } = rig.impact;

    // Physical timeline inside Seq 03:
    // t in [0, 8.8]: High-speed oblique entry through Yucatán sky
    // t = 8.8s: Surface contact & excavation begins
    // t in [8.8, 19.0]: Transient deep cavity excavation, Mach shock ring & steep conical ejecta curtain
    // t in [19.0, 30.0]: Central crustal rebound & dynamic collapse sculpting the ~180–200 km Chicxulub peak ring!
    const contactT = 8.8;
    const entryU = clamp(t / contactT, 0, 1);
    const excavateU = smoothstep(contactT, 18.5, t);
    const peakRingU = smoothstep(17.5, 28.5, t);
    const postContactSec = Math.max(0, t - contactT);

    // 1. Bolide atmospheric descent
    bolideGroup.visible = t < contactT + 0.6;
    if (bolideGroup.visible) {
      bolideGroup.position.set(lerp(-14.5, 0.0, entryU), lerp(18.5, -0.4, entryU), lerp(-8.5, 0.0, entryU));
      bolideGroup.rotation.set(0.38, 0.45, -0.64);
      const heat = smoothstep(0.15, 0.95, entryU);
      bolidePlasmaMat.opacity = 0.35 + heat * 0.6;
      bolideWakeMat.opacity = 0.15 + heat * 0.42;
    }

    // 2. Dynamic geophysical deformation of the Yucatán carbonate shelf (transient cavity -> central peak-ring crater!)
    const sPos = shelfMesh.geometry.attributes.position as THREE.BufferAttribute;
    const sCol = shelfMesh.geometry.attributes.color as THREE.BufferAttribute;
    const craterRadius = lerp(2.0, 12.2, smoothstep(contactT, 25.0, t));
    for (let i = 0; i < sPos.count; i++) {
      const bx = shelfBasePos[i * 3];
      const by = shelfBasePos[i * 3 + 1];
      const bz = shelfBasePos[i * 3 + 2];
      const r = Math.hypot(bx, bz);
      const nr = r / Math.max(0.01, craterRadius);

      let dy = 0;
      let scorch = 0;
      if (excavateU > 0.001 && nr < 1.65) {
        // Deep transient cavity bowl
        const bowlDepth = lerp(5.4, 2.5, peakRingU) * excavateU;
        const bowl = nr < 1.0 ? -Math.cos(nr * Math.PI * 0.5) * bowlDepth : 0;
        // Raised overturned crater rim
        const rim = Math.exp(-Math.pow((nr - 1.02) / 0.18, 2)) * (1.85 * excavateU);
        // Central crustal uplift rebounding & collapsing outward into the iconic Chicxulub concentric peak ring (nr ~ 0.46)!
        const centralUplift =
          Math.exp(-Math.pow(nr / 0.24, 2)) * (3.2 * smoothstep(14.5, 20.0, t) * (1 - smoothstep(20.5, 27.0, t) * 0.72));
        const peakRing = Math.exp(-Math.pow((nr - 0.46) / 0.13, 2)) * (2.25 * peakRingU);
        dy = bowl + rim + centralUplift + peakRing;
        scorch = clamp(1 - nr * 0.82, 0, 1) * excavateU;
      }
      sPos.setY(i, by + dy);

      // Melt sheet & scorched fractured rock coloration (restrained earthy basalt/amber — never neon)
      const heatGlow = scorch * (1 - smoothstep(16.0, 29.0, t) * 0.75);
      sCol.setXYZ(
        i,
        lerp(0.66, 0.34 + heatGlow * 0.38, scorch),
        lerp(0.61, 0.28 + heatGlow * 0.16, scorch),
        lerp(0.50, 0.24, scorch),
      );
    }
    sPos.needsUpdate = true;
    sCol.needsUpdate = true;
    shelfMesh.geometry.computeVertexNormals();

    // 3. Shallow Yucatán sea displaced outward by radial shock & crater excavation
    const wPos = seaMesh.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < wPos.count; i++) {
      const bx = seaBasePos[i * 3];
      const bz = seaBasePos[i * 3 + 2];
      const r = Math.hypot(bx, bz);
      const shockWaveR = postContactSec * 2.2;
      const shockCrest =
        postContactSec > 0 ? Math.exp(-Math.pow((r - shockWaveR) / 1.4, 2)) * 1.65 * Math.exp(-postContactSec * 0.08) : 0;
      const evacuated = r < craterRadius * 1.05 ? -2.8 * excavateU : 0;
      wPos.setY(i, Math.sin(bx * 0.5 + t * 2) * 0.05 + shockCrest + evacuated);
    }
    wPos.needsUpdate = true;

    // 4. Expanding atmospheric Mach shock ring
    const shockScale = 1.2 + postContactSec * 2.6;
    shockRingMesh.visible = postContactSec > 0 && postContactSec < 12.0;
    shockRingMesh.scale.setScalar(shockScale);
    shockRingMat.opacity = clamp((1 - postContactSec / 12.0) * 0.62, 0, 0.62);

    // 5. Realistic conical ballistic ejecta curtain expanding outward & clearing cleanly by Beat 3 peak-ring reveal
    ejectaCurtainMesh.visible = postContactSec > 0.1 && postContactSec < 17.5;
    if (ejectaCurtainMesh.visible) {
      const cScale = 0.75 + smoothstep(0, 14.0, postContactSec) * 3.2;
      ejectaCurtainMesh.scale.set(cScale, 0.55 + smoothstep(0, 9.0, postContactSec) * 2.2, cScale);
      ejectaCurtainMat.opacity = smoothstep(0.1, 1.5, postContactSec) * (1 - smoothstep(10.5, 16.5, postContactSec)) * 0.72;
      const cPos = ejectaCurtainMesh.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < cPos.count; i++) {
        const bx = ejectaCurtainBase[i * 3];
        const by = ejectaCurtainBase[i * 3 + 1];
        const bz = ejectaCurtainBase[i * 3 + 2];
        cPos.setY(i, by + Math.sin(Math.atan2(bz, bx) * 6 + t * 2.5) * 0.18);
      }
      cPos.needsUpdate = true;
    }

    // 6. Vaporised carbonate/evaporite plume rising high & clearing out of camera view during Beat 3 crater reveal
    vaporPlumeMesh.visible = postContactSec > 0.2;
    vaporPlumeMesh.position.set(0, 3.2 + smoothstep(0, 18.0, postContactSec) * 14.0, 0);
    vaporPlumeMesh.scale.setScalar(0.55 + smoothstep(0, 18.0, postContactSec) * 2.1);
    vaporPlumeMat.opacity = smoothstep(0.2, 2.2, postContactSec) * (1 - smoothstep(10.5, 16.0, postContactSec) * 0.92) * 0.68;

    // 7. Incandescent ballistic rock ejecta arcing outward
    ballisticDebris.visible = postContactSec > 0.15;
    if (ballisticDebris.visible) {
      for (let i = 0; i < debrisData.length; i++) {
        const d = debrisData[i];
        const dt = Math.max(0, postContactSec - d.phase * 4.0);
        const horiz = d.speed * dt * 0.9;
        const vy = d.speed * d.elev * dt - 0.5 * 1.15 * dt * dt;
        _dummy.position.set(Math.cos(d.angle) * horiz, Math.max(-4, vy + 0.4), Math.sin(d.angle) * horiz);
        _dummy.rotation.set(dt * 2.2, dt * 1.7, 0);
        _dummy.scale.setScalar(vy > -2.5 ? d.scale : 0.001);
        _dummy.updateMatrix();
        ballisticDebris.setMatrixAt(i, _dummy.matrix);
      }
      ballisticDebris.instanceMatrix.needsUpdate = true;
    }

    // Controlled transient thermal illumination (never overexposes!)
    impactGlowLight.intensity =
      postContactSec > 0 ? 4.2 * Math.exp(-postContactSec * 0.18) + 0.8 * (1 - peakRingU) : 0.0;

    // Sky shifts naturally from bright Yucatán daylight into smoky ochre-slate impact twilight
    const skyDark = smoothstep(contactT, 22.0, t);
    _colA.set('#225282').lerp(_colB.set('#262226'), skyDark);
    const topHex = `#${_colA.getHexString()}`;
    _colA.set('#b4cde0').lerp(_colB.set('#8f6448'), skyDark);
    const horHex = `#${_colA.getHexString()}`;
    setSkyAndLighting(
      rig,
      topHex,
      horHex,
      '#1e1a1c',
      [16, 18, 12],
      skyDark > 0.5 ? '#f5cba0' : '#ffecd2',
      lerp(1.85, 1.38, skyDark),
      skyDark > 0.5 ? '#9c7f6c' : '#a4cde6',
      '#4a3f34',
      0.58,
      horHex,
      26,
      86,
      0.28,
    );

    if (t < 9.0) {
      // Beat 1: High coastal view tracking the incandescent bolide plunging down across the shallow Yucatán sea
      const k = smoothstep(0, 9.0, t);
      _camPos.set(lerp(14.5, 12.8, k), lerp(9.2, 8.4, k), lerp(16.8, 15.2, k));
      _camLook.set(lerp(-5.5, 0.0, k), lerp(7.8, 0.4, k), lerp(-3.5, 0.0, k));
      camera.fov = 38;
    } else if (t < 19.0) {
      // Beat 2: Sweeping orbital-angle aerial observing crater excavation, Mach shock ring & conical ejecta curtain
      const k = smoothstep(9.0, 19.0, t);
      _camPos.set(lerp(12.8, 17.5, k), lerp(8.4, 14.5, k), lerp(15.2, 19.2, k));
      _camLook.set(0.0, lerp(1.5, 2.2, k), 0.0);
      camera.fov = 40;
    } else {
      // Beat 3: High unobstructed geological reveal framing the entire concentric peak-ring Chicxulub crater
      const k = smoothstep(19.0, 30.0, t);
      _camPos.set(lerp(16.5, 7.5, k), lerp(16.5, 20.5, k), lerp(21.5, 21.0, k));
      _camLook.set(0.0, -0.5, 0.0);
      camera.fov = 38;
    }
  }

  // ===========================================================================
  // SEQUENCE 04 (01:30–02:00) — THE CONSEQUENCES SPREAD
  // Gulf of Mexico tsunami waves + seismic ripples -> stratospheric ballistic ejecta -> spherule re-entry & distant wildfires
  // ===========================================================================
  else if (seq === 3) {
    rig.spread.group.visible = true;
    const {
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
    } = rig.spread;

    // 1. Concentric tsunami wave trains radiating outward from Yucatán (3.5, 9.2) across the Gulf of Mexico!
    const wPos = gulfWater.geometry.attributes.position as THREE.BufferAttribute;
    const waveFront = 3.5 + t * 0.85;
    for (let i = 0; i < wPos.count; i++) {
      const bx = gulfWaterBase[i * 3];
      const bz = gulfWaterBase[i * 3 + 2];
      const dist = Math.hypot(bx - 3.5, bz - 9.2);
      const env = Math.exp(-Math.pow((dist - waveFront) / 3.8, 2));
      const train = Math.sin((dist - waveFront) * 2.4) * 0.85 * env;
      const swell = Math.sin(bx * 0.4 + t * 1.6) * 0.07;
      wPos.setY(i, train + swell);
    }
    wPos.needsUpdate = true;

    // 2. Repeating seismic ground-wave rings radiating from Yucatán across the continental shelf
    const seisCycle = (t * 0.24) % 1.0;
    seismicRingMesh.scale.setScalar(2.0 + seisCycle * 22.0);
    seismicRingMat.opacity = (1 - seisCycle) * 0.38 * (1 - smoothstep(16.0, 24.0, t) * 0.65);

    // 3. Stratospheric ballistic ejecta curtain arching across the horizon
    const arcGrow = smoothstep(4.0, 24.0, t);
    ejectaArcMesh.scale.setScalar(0.55 + arcGrow * 0.95);
    ejectaArcMat.opacity = smoothstep(4.0, 11.0, t) * 0.62;

    // 4. Re-entering incandescent impact spherules streaking down toward distant coasts (Beats 2 & 3)
    const showStreaks = t > 11.5;
    reentryStreaks.visible = showStreaks;
    if (showStreaks) {
      for (let i = 0; i < streakData.length; i++) {
        const s = streakData[i];
        const prog = ((t - 11.5) * 0.28 + s.phase) % 1.0;
        const x = s.x0 + s.vx * prog * 4.5;
        const y = s.y0 + s.vy * prog * 3.2;
        const z = s.z0 + s.vz * prog * 4.5;
        _dummy.position.set(x, y, z);
        _dummy.rotation.set(0.35, 0.22, -0.52);
        _dummy.scale.set(1, s.len, 1);
        _dummy.updateMatrix();
        reentryStreaks.setMatrixAt(i, _dummy.matrix);
      }
      reentryStreaks.instanceMatrix.needsUpdate = true;
    }

    // 5. Distant ember-lit smoke haze rising from affected regional coastlines (Beat 3)
    const showEmbers = t > 17.5;
    emberHaze.visible = showEmbers;
    if (showEmbers) {
      const kEmb = smoothstep(17.5, 23.0, t);
      for (let i = 0; i < emberData.length; i++) {
        const e = emberData[i];
        _dummy.position.set(e.x + Math.sin(t * 0.4 + e.phase) * 0.4, e.y + Math.sin(t * 0.6 + e.phase) * 0.25, e.z);
        _dummy.rotation.set(0, Math.atan2(_camPos.x - e.x, _camPos.z - e.z), 0);
        _dummy.scale.setScalar(e.scale * kEmb);
        _dummy.updateMatrix();
        emberHaze.setMatrixAt(i, _dummy.matrix);
      }
      emberHaze.instanceMatrix.needsUpdate = true;
    }

    setSkyAndLighting(
      rig,
      '#24334a',
      '#8f644d',
      '#1d1b20',
      [14, 16, 18],
      '#f7c598',
      1.85,
      '#8fa3b5',
      '#463d36',
      0.72,
      '#68544b',
      28,
      94,
      0.26,
    );

    if (t < 10.5) {
      // Beat 1: High Gulf of Mexico vantage tracking concentric tsunami waves & seismic shock ripples
      const k = smoothstep(0, 10.5, t);
      _camPos.set(lerp(-12.5, -5.5, k), lerp(15.2, 12.6, k), lerp(18.0, 15.2, k));
      _camLook.set(lerp(2.0, -1.5, k), 0.2, lerp(4.5, -1.2, k));
      camera.fov = 40;
    } else if (t < 20.5) {
      // Beat 2: Sweeping up toward the stratospheric ballistic ejecta veil arching across the sky
      const k = smoothstep(10.5, 20.5, t);
      _camPos.set(lerp(-5.5, 9.5, k), lerp(12.6, 8.8, k), lerp(15.2, 13.5, k));
      _camLook.set(lerp(-1.5, -4.5, k), lerp(1.5, 5.2, k), lerp(-1.2, -5.5, k));
      camera.fov = 42;
    } else {
      // Beat 3: Regional coastal perspective as glowing impact debris rains back over disturbed coastlines
      const k = smoothstep(20.5, 30.0, t);
      _camPos.set(lerp(9.5, 13.2, k), lerp(8.8, 5.4, k), lerp(13.5, 8.4, k));
      _camLook.set(lerp(-4.5, -8.5, k), lerp(3.4, 2.2, k), lerp(-5.5, -7.2, k));
      camera.fov = 38;
    }
  }

  // ===========================================================================
  // SEQUENCE 05 (02:00–02:30) — THE WORLD GOES DARK
  // Stratospheric dust/soot/sulfate aerosols dimming sunlight -> darkened cooling forest -> food-web collapse schematic
  // ===========================================================================
  else if (seq === 4) {
    rig.cretaceous.group.visible = true;
    const darken = smoothstep(0.0, 14.0, t);

    // Muted, stressed, ash-dusted Cretaceous foliage & darkened sky
    _colA.set('#34522a').lerp(_colB.set('#2c3028'), darken);
    rig.cretaceous.foliageMat.color.copy(_colA);
    _colA.set('#476e33').lerp(_colB.set('#3c392f'), darken);
    rig.cretaceous.fernMat.color.copy(_colA);
    rig.cretaceous.waterMat.color.set('#1b2a34');

    // Keep ocean subtle and show a lone sluggish dinosaur withdrawing into the darkening mist (Beats 1–2)
    animateCretaceousOceanAndLife(rig, t, false);
    const loneDino = rig.cretaceous.dinosaurs[0];
    loneDino.root.visible = t < 21.0;
    if (loneDino.root.visible) {
      animateDinosaur(loneDino, t + 6.0, 0.36);
    }

    // Overhead dust & sulfate aerosol deck sweeping across the sky
    rig.cretaceous.darknessVeil.visible = true;
    rig.cretaceous.darknessVeilMat.opacity = 0.45 + darken * 0.45;
    rig.cretaceous.darknessVeil.position.x = Math.sin(t * 0.14) * 4.0;

    // Fine volcanic-like impact ash drifting gently down across the cooling landscape
    rig.cretaceous.ashParticles.visible = true;
    const { ashParticles, ashData } = rig.cretaceous;
    for (let i = 0; i < ashData.length; i++) {
      const a = ashData[i];
      const ay = 10.5 - ((a.y + t * a.speed) % 10.5);
      const ax = a.x + Math.sin(t * 0.6 + a.phase) * 0.8 + t * a.drift * 0.25;
      _dummy.position.set(ax, ay, a.z);
      _dummy.rotation.set(0, Math.atan2(_camPos.x - ax, _camPos.z - a.z), 0);
      _dummy.scale.setScalar(a.scale);
      _dummy.updateMatrix();
      ashParticles.setMatrixAt(i, _dummy.matrix);
    }
    ashParticles.instanceMatrix.needsUpdate = true;

    // Beat 3 (20–30s): Scientific ecological food-web cascade visualization dimming bottom-up!
    const showFoodWeb = t >= 19.5;
    rig.cretaceous.foodWebGroup.visible = showFoodWeb;
    if (showFoodWeb) {
      const collapse = smoothstep(20.5, 28.5, t);
      rig.cretaceous.foodWebGroup.rotation.y = Math.sin(t * 0.28) * 0.18;
      rig.cretaceous.foodWebNodes.forEach((node, idx) => {
        // Bottom tier dims first (photosynthesis fails), then middle herbivores, then apex predators
        const tierDelay = idx < 3 ? 0.0 : idx < 5 ? 0.35 : 0.65;
        const dim = smoothstep(tierDelay, tierDelay + 0.35, collapse);
        const mat = node.material as THREE.MeshStandardMaterial;
        mat.emissiveIntensity = lerp(0.75, 0.08, dim);
        mat.opacity = lerp(0.92, 0.28, dim);
        node.scale.setScalar(lerp(1.0, 0.68, dim));
        node.rotation.y = t * 0.7 + idx;
      });
      rig.cretaceous.foodWebLinks.forEach((link, idx) => {
        const tierDelay = idx < 4 ? 0.18 : 0.52;
        const dim = smoothstep(tierDelay, tierDelay + 0.32, collapse);
        (link.material as THREE.MeshBasicMaterial).opacity = lerp(0.75, 0.16, dim);
      });
    }

    setSkyAndLighting(
      rig,
      '#242c36',
      '#525b66',
      '#1a1f26',
      [14, 16, 10],
      '#cbd6e0',
      lerp(1.42, 0.96, darken),
      '#768494',
      '#3a3e42',
      lerp(0.76, 0.58, darken),
      '#3f4750',
      16,
      62,
      lerp(0.24, 0.1, darken),
    );

    if (t < 10.0) {
      // Beat 1: Looking upward through thickening dust & aerosol clouds dimming the Cretaceous sun
      const k = smoothstep(0, 10.0, t);
      _camPos.set(lerp(-4.5, -1.8, k), lerp(2.4, 3.6, k), lerp(11.8, 10.2, k));
      _camLook.set(lerp(2.5, -0.8, k), lerp(7.2, 3.2, k), lerp(-4.5, 1.5, k));
      camera.fov = 40;
    } else if (t < 19.8) {
      // Beat 2: Slow sombre tracking shot through ash-laden cooling forest & lone hadrosaur
      const k = smoothstep(10.0, 19.8, t);
      _camPos.set(lerp(-1.2, 3.8, k), lerp(2.8, 2.5, k), lerp(11.6, 10.4, k));
      _camLook.set(lerp(-3.5, -4.2, k), lerp(1.8, 1.6, k), lerp(3.4, 3.8, k));
      camera.fov = 36;
    } else {
      // Beat 3: Framing the 3D trophic food-web collapse diagram cleanly above the lower-third
      const k = smoothstep(19.8, 30.0, t);
      _camPos.set(lerp(-1.4, 1.4, k), lerp(4.1, 4.0, k), lerp(11.2, 10.2, k));
      _camLook.set(0.0, 3.85, 2.0);
      camera.fov = 36;
    }
  }

  // ===========================================================================
  // SEQUENCE 06 (02:30–03:00) — THE SURVIVORS
  // Burrowing small mammals -> freshwater crocodilian & ancestral birds (surviving dinosaurs!) -> returning sunbeams & fern spike
  // ===========================================================================
  else if (seq === 5) {
    rig.survivors.group.visible = true;
    const { waterMesh, waterBasePos, mammals, crocodilian, birds, pioneerFerns, sunbeamMat } = rig.survivors;

    const recovery = smoothstep(14.0, 29.0, t);

    // Gentle freshwater ripples
    const wPos = waterMesh.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < wPos.count; i++) {
      const bx = waterBasePos[i * 3];
      const bz = waterBasePos[i * 3 + 2];
      wPos.setY(i, Math.sin(bx * 0.9 + t * 1.4) * 0.03 + Math.cos(bz * 0.8 - t * 1.1) * 0.025);
    }
    wPos.needsUpdate = true;

    // 1. Small early mammals cautiously emerging cleanly into sunlit clearing in front of the mossy log!
    for (const m of mammals) {
      const emerge = smoothstep(0.6 + m.phase * 0.25, 7.5 + m.phase * 0.35, t);
      const scurry = Math.sin(t * 6.5 + m.phase) * 0.04 * emerge;
      const mx = m.burrowX + 0.65 + m.dirX * emerge * 1.55;
      const mz = m.burrowZ + 0.35 + m.dirZ * emerge * 0.95 + Math.sin(t * 1.4 + m.phase) * 0.14 * emerge;
      m.root.position.set(mx, 0.88 - emerge * 0.12 + Math.abs(scurry) * 0.4, mz);
      m.root.rotation.y = Math.atan2(m.dirX, m.dirZ) + Math.sin(t * 1.1 + m.phase) * 0.22;
      m.head.rotation.y = Math.sin(t * 3.8 + m.phase) * 0.36;
      m.head.rotation.x = Math.sin(t * 2.6 + m.phase) * 0.16;
      m.tail.rotation.y = Math.sin(t * 4.2 + m.phase) * 0.25;
      m.legs.forEach((lg, li) => {
        lg.rotation.x = Math.sin(t * 8.5 + m.phase + li * Math.PI * 0.5) * 0.45 * emerge;
      });
    }

    // 2. Articulated freshwater crocodilian gliding gracefully toward camera-left across the sunlit wetland creek
    const crocZ = lerp(-2.6, 2.8, smoothstep(6.0, 24.0, t));
    crocodilian.root.position.set(2.85 + Math.sin(t * 0.45) * 0.35, 0.06, crocZ);
    crocodilian.root.rotation.y = -0.35 + Math.sin(t * 0.45) * 0.12;
    crocodilian.head.rotation.y = Math.sin(t * 0.8) * 0.12;
    crocodilian.tailSegs.forEach((seg, idx) => {
      seg.rotation.y = Math.sin(t * 2.4 - idx * 0.65) * (0.14 + idx * 0.05);
    });

    // 3. Ancestral crown-group birds (surviving theropod dinosaurs!) foraging & soaring through returning light
    for (const b of birds) animateBird(b, t);

    // 4. Pioneer green fern fronds gradually unfurling across recovering soil
    const fernGrow = 0.42 + recovery * 0.72;
    pioneerFerns.forEach((fg, idx) => {
      fg.scale.setScalar(fernGrow * (0.85 + 0.15 * Math.sin(idx * 1.7)));
      fg.rotation.y = Math.sin(t * 0.9 + idx) * 0.04;
    });

    // 5. Golden sunbeams breaking back through clearing clouds in Beat 3
    sunbeamMat.opacity = smoothstep(18.5, 25.5, t) * 0.48;

    setSkyAndLighting(
      rig,
      recovery > 0.4 ? '#356c96' : '#3d4f5e',
      recovery > 0.4 ? '#d9cfb4' : '#8f9ba3',
      '#242b28',
      [18, 16, 14],
      recovery > 0.4 ? '#fff0cf' : '#dde6ee',
      lerp(1.55, 2.08, recovery),
      recovery > 0.4 ? '#b8d6e8' : '#8a9aa6',
      '#584f3f',
      lerp(0.76, 0.88, recovery),
      recovery > 0.4 ? '#b5c2c4' : '#7b878f',
      18,
      68,
      lerp(0.22, 0.4, recovery),
    );

    if (t < 10.5) {
      // Beat 1: Intimate forest-floor focus framing the emerging small early mammals & foraging birds beside the mossy log
      const k = smoothstep(0, 10.5, t);
      _camPos.set(lerp(1.8, 0.9, k), lerp(2.05, 1.95, k), lerp(4.8, 4.1, k));
      _camLook.set(lerp(-1.1, -0.6, k), lerp(1.05, 0.98, k), lerp(1.6, 1.4, k));
      camera.fov = 34;
    } else if (t < 20.5) {
      // Beat 2: Panning cleanly across the calm creek revealing the gliding crocodilian face-on/3/4 & surviving birds
      const k = smoothstep(10.5, 20.5, t);
      _camPos.set(lerp(0.8, 1.6, k), lerp(2.4, 2.9, k), lerp(6.6, 7.6, k));
      _camLook.set(lerp(2.4, 1.8, k), lerp(0.65, 1.45, k), lerp(0.6, 0.2, k));
      camera.fov = 36;
    } else {
      // Beat 3: Lifting gaze into warm sunbeams breaking over unfurling ferns & soaring ancestral birds
      const k = smoothstep(20.5, 30.0, t);
      _camPos.set(lerp(1.6, -1.6, k), lerp(2.9, 3.8, k), lerp(7.6, 8.6, k));
      _camLook.set(lerp(1.2, 0.8, k), lerp(2.2, 3.4, k), lerp(0.0, -1.5, k));
      camera.fov = 38;
    }
  }

  // ===========================================================================
  // SEQUENCE 07 (03:00–03:30) — THE EVIDENCE
  // Offshore drilling rig + buried Chicxulub seismic peak-ring cutaway -> K-Pg iridium rock core & shocked quartz -> scientists
  // ===========================================================================
  else if (seq === 6) {
    rig.evidence.group.visible = true;
    const {
      drillPipe,
      oceanMesh,
      oceanBasePos,
      seismicPulseLight,
      coreCylinder,
      shockedQuartzGroup,
      scientistA,
      scientistB,
    } = rig.evidence;

    // Active scientific drill string rotating smoothly into the buried peak ring
    drillPipe.rotation.y = t * 5.2;

    // Gulf of Mexico ocean swell above the buried crater cutaway
    const oPos = oceanMesh.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < oPos.count; i++) {
      const bx = oceanBasePos[i * 3];
      const bz = oceanBasePos[i * 3 + 2];
      oPos.setY(i, Math.sin(bx * 0.6 + t * 1.8) * 0.06 + Math.cos(bz * 0.7 - t * 1.4) * 0.045);
    }
    oPos.needsUpdate = true;

    // Seismic scanning light sweeps across the buried ~180–200 km Chicxulub peak-ring profile
    seismicPulseLight.position.x = Math.sin(t * 0.65) * 8.2;

    // Subtle rotation of microscopic shocked-quartz crystal highlighting intersecting PDF lamellae
    shockedQuartzGroup.rotation.y = t * 0.68;
    shockedQuartzGroup.rotation.x = 0.25 + Math.sin(t * 0.45) * 0.12;
    coreCylinder.rotation.y = Math.sin(t * 0.35) * 0.08;

    // Lifelike modern geologists inspecting the K-Pg rock core & gesturing thoughtfully
    scientistA.head.rotation.y = 0.22 + Math.sin(t * 0.7) * 0.16;
    scientistA.head.rotation.x = 0.28 + Math.sin(t * 0.5) * 0.06;
    scientistA.armR.rotation.x = -0.85 + Math.sin(t * 1.3) * 0.14;
    scientistA.armR.rotation.z = -0.18;

    scientistB.head.rotation.y = -0.25 + Math.cos(t * 0.62) * 0.18;
    scientistB.head.rotation.x = 0.24 + Math.cos(t * 0.55) * 0.05;
    scientistB.armL.rotation.x = -0.78 + Math.cos(t * 1.1) * 0.12;
    scientistB.armL.rotation.z = 0.18;

    if (t < 11.5) {
      // Beat 1 (0–11.5s): Offshore drilling rig & 3D subsurface seismic cross-section of the buried Chicxulub peak ring
      setSkyAndLighting(
        rig,
        '#143354',
        '#8db4cc',
        '#0c1824',
        [14, 18, 16],
        '#f4f6fa',
        1.72,
        '#90b8d4',
        '#323d4a',
        0.62,
        '#6a8da8',
        26,
        88,
        0.24,
      );
      const k = smoothstep(0, 11.5, t);
      _camPos.set(lerp(-6.8, 4.8, k), lerp(3.4, 0.2, k), lerp(21.6, 20.8, k));
      _camLook.set(lerp(0.0, 0.0, k), lerp(0.2, -1.2, k), 0.5);
      camera.fov = 39;
    } else if (t < 20.5) {
      // Beat 2 (11.5–20.5s): Close-up geological K-Pg boundary drill core (iridium clay band) & rotating shocked quartz crystal
      setSkyAndLighting(
        rig,
        '#295782',
        '#c8d4de',
        '#4c463c',
        [44, 14, 10],
        '#fff3de',
        1.75,
        '#b2cce0',
        '#665b4c',
        0.66,
        '#bcc7d0',
        22,
        74,
        0.22,
      );
      const k = smoothstep(11.5, 20.5, t);
      _camPos.set(36 + lerp(-1.2, 1.5, k), lerp(1.65, 1.72, k), lerp(2.85, 2.55, k));
      _camLook.set(36 + lerp(-0.1, 0.95, k), lerp(1.18, 1.44, k), 0.32);
      camera.fov = 34;
    } else {
      // Beat 3 (20.5–30s): Wider documentary view of both scientists inspecting the rock cores & K-Pg cliff boundary
      setSkyAndLighting(
        rig,
        '#295782',
        '#c8d4de',
        '#4c463c',
        [44, 14, 10],
        '#fff3de',
        1.75,
        '#b2cce0',
        '#665b4c',
        0.66,
        '#bcc7d0',
        22,
        74,
        0.22,
      );
      const k = smoothstep(20.5, 30.0, t);
      _camPos.set(36 + lerp(2.8, -2.4, k), lerp(2.15, 2.35, k), lerp(4.6, 5.2, k));
      _camLook.set(36, 1.38, -0.35);
      camera.fov = 36;
    }
  }

  // ===========================================================================
  // SEQUENCE 08 (03:30–04:00) — THE WORLD THAT FOLLOWED
  // Modern sunlit forest with soaring birds & grazing mammal -> aerial ascent -> majestic orbital Earth & final title
  // ===========================================================================
  else {
    if (t < 18.0) {
      // Beats 1 & 2 (0–18s): Thriving modern Earth valley — vibrant emerald forest, modern birds & grazing deer -> aerial ascent
      rig.cretaceous.group.visible = true;
      rig.cretaceous.foliageMat.color.set('#385d2e');
      rig.cretaceous.fernMat.color.set('#4c7636');
      rig.cretaceous.waterMat.color.set('#0e5a82');
      animateCretaceousOceanAndLife(rig, t, false);

      // Show vibrant flock of modern birds (living dinosaurs!) soaring over the sunlit valley
      for (const mb of rig.cretaceous.modernBirds) {
        mb.root.visible = true;
        animateBird(mb, t);
      }

      // Show calm modern grazing deer in the sunlit clearing
      const deer = rig.cretaceous.modernDeer;
      deer.root.visible = true;
      const dx = -2.2 + t * 0.12;
      const dz = 4.6 + Math.sin(t * 0.25) * 0.35;
      deer.root.position.set(dx, sampleCretaceousGroundY(dx, dz), dz);
      deer.root.rotation.y = 1.1 + Math.sin(t * 0.3) * 0.12;
      const graze = smoothstep(0.0, 0.5, Math.sin(t * 0.65));
      deer.neck.rotation.x = 0.22 + graze * 0.55;
      deer.head.rotation.y = Math.sin(t * 0.9) * 0.25;
      deer.legs.forEach((lg, li) => {
        lg.rotation.x = Math.sin(t * 1.6 + li * Math.PI * 0.5) * 0.12;
      });

      setSkyAndLighting(
        rig,
        '#2564a0',
        '#d6e4ec',
        '#1a3245',
        [24, 18, 14],
        '#fff2d8',
        2.3,
        '#bce0f7',
        '#68624c',
        0.88,
        '#c6d8e4',
        34,
        124,
        0.4,
      );

      if (t < 10.0) {
        // Beat 1: Ground-to-canopy tracking shot framing the grazing mammal & soaring modern birds across lush treetops
        const k = smoothstep(0, 10.0, t);
        _camPos.set(lerp(-5.8, 1.2, k), lerp(2.2, 4.8, k), lerp(10.6, 11.8, k));
        _camLook.set(lerp(-1.4, 0.4, k), lerp(1.5, 4.4, k), lerp(4.2, 1.2, k));
        camera.fov = 38;
      } else {
        // Beat 2: Sweeping aerial ascent above thriving green forests & shimmering blue coastline into open skies
        const k = smoothstep(10.0, 18.0, t);
        _camPos.set(lerp(1.2, 6.5, k), lerp(4.8, 15.5, k), lerp(11.8, 18.2, k));
        _camLook.set(lerp(0.4, 4.5, k), lerp(4.4, 1.5, k), lerp(1.2, -2.0, k));
        camera.fov = lerp(38, 42, k);
      }
    } else {
      // Beat 3 (18–30s): Majestic slow orbital pullback showing our living planet cleanly below the final screen title & subtitle!
      rig.orbital.group.visible = true;
      rig.orbital.asteroidGroup.visible = false;
      rig.orbital.trajectoryGroup.visible = false;
      rig.skyDome.visible = false;

      const k = smoothstep(18.0, 30.0, t);
      rig.scene.background = new THREE.Color('#040812');
      rig.scene.fog = null;

      rig.sunLight.position.set(28, 14, 22);
      rig.sunLight.color.set('#fff6e8');
      rig.sunLight.intensity = 2.45;
      rig.hemiLight.color.set('#4c76a8');
      rig.hemiLight.groundColor.set('#050a14');
      rig.hemiLight.intensity = 0.36;

      rig.orbital.earthMesh.rotation.y = (0.5 * Math.PI) / 180 + k * 0.1;
      rig.orbital.cloudsMesh.rotation.y = rig.orbital.earthMesh.rotation.y + 0.03 + k * 0.035;

      // Earth's sunlit curvature framed gracefully across the lower 54% so BOTH white title & subtitle float over pure starry space!
      _camPos.set(lerp(0.6, 1.2, k), lerp(2.2, 6.4, k), lerp(22.4, 38.2, k));
      _camLook.set(lerp(0.2, 0.0, k), lerp(1.2, 8.6, k), 0.0);
      camera.fov = 36;
    }
  }

  camera.position.copy(_camPos);
  camera.lookAt(_camLook);
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
}
