import * as THREE from 'three';
import {
  getBasinHeight,
  getHumanTerrainY,
  getWildlifeTerrainY,
  type BirdRig,
  type SaharaWasGreenFilmRig,
} from './saharaWasGreenAssets';

export const SAHARA_WAS_GREEN_SEQUENCE_COUNT = 8;
export const SAHARA_WAS_GREEN_SEQUENCE_DURATION_SEC = 30;
export const SAHARA_WAS_GREEN_TOTAL_DURATION_MS =
  SAHARA_WAS_GREEN_SEQUENCE_COUNT * SAHARA_WAS_GREEN_SEQUENCE_DURATION_SEC * 1000; // 240,000ms

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

const _tmpColorA = new THREE.Color();
const _tmpColorB = new THREE.Color();

function lerpColor(target: THREE.Color, hexA: string, hexB: string, t: number): void {
  _tmpColorA.set(hexA);
  _tmpColorB.set(hexB);
  target.copy(_tmpColorA).lerp(_tmpColorB, clamp(t, 0, 1));
}

function hideAllStages(rig: SaharaWasGreenFilmRig): void {
  rig.basin.root.visible = false;
  rig.africaMap.root.visible = false;
  rig.wildlife.root.visible = false;
  rig.humans.root.visible = false;
  rig.rockArt.root.visible = false;
}

function animateBirds(birds: BirdRig[], timeSec: number, visibilityScale: number): void {
  const visible = visibilityScale > 0.02;
  for (let i = 0; i < birds.length; i++) {
    const b = birds[i];
    b.root.visible = visible;
    if (!visible) continue;
    const angle = b.phase + timeSec * b.orbitSpeed;
    const x = b.centerX + Math.cos(angle) * b.orbitRadius;
    const z = b.centerZ + Math.sin(angle) * b.orbitRadius * 0.72;
    const y = b.orbitHeight + Math.sin(timeSec * 1.4 + b.phase) * 0.55;
    b.root.position.set(x, y, z);
    // Tangent heading along orbit
    const dx = -Math.sin(angle) * b.orbitRadius;
    const dz = Math.cos(angle) * b.orbitRadius * 0.72;
    b.root.rotation.y = Math.atan2(dx, dz);
    b.root.rotation.z = Math.sin(angle) * 0.16;

    const flap = Math.sin(timeSec * 9.5 + b.phase * 3.1) * 0.62;
    b.wingL.rotation.z = flap;
    b.wingR.rotation.z = -flap;
  }
}

function updateBasinFoliageAndPlumes(
  rig: SaharaWasGreenFilmRig,
  t: number,
  greenWave: number,
  waveCenterZ: number,
  plumeOpacity: number,
  birdVisibility: number,
): void {
  const b = rig.basin;

  for (let i = 0; i < b.acaciaTrees.length; i++) {
    const tree = b.acaciaTrees[i];
    const targetScale = (tree.userData.targetScale as number) ?? 1;
    const zPos = (tree.userData.zPos as number) ?? 0;
    const localWave = 1.0 - smoothstep(waveCenterZ - 12, waveCenterZ + 12, zPos);
    const sc = clamp(greenWave * localWave, 0, 1);
    tree.visible = sc > 0.04;
    if (tree.visible) {
      const eased = smoothstep(0.04, 1.0, sc);
      tree.scale.setScalar(targetScale * eased);
      tree.rotation.z = Math.sin(t * 0.9 + i) * 0.025;
    }
  }

  for (let i = 0; i < b.reeds.length; i++) {
    const reed = b.reeds[i];
    const targetScale = (reed.userData.targetScale as number) ?? 1;
    const zPos = (reed.userData.zPos as number) ?? 0;
    const localWave = 1.0 - smoothstep(waveCenterZ - 10, waveCenterZ + 10, zPos);
    const sc = clamp(greenWave * localWave, 0, 1);
    reed.visible = sc > 0.05;
    if (reed.visible) {
      reed.scale.setScalar(targetScale * smoothstep(0.05, 1.0, sc));
      reed.rotation.z = Math.sin(t * 2.1 + i * 0.7) * 0.07;
    }
  }

  for (let i = 0; i < b.sandPlumes.length; i++) {
    const p = b.sandPlumes[i];
    p.visible = plumeOpacity > 0.02;
    if (!p.visible) continue;
    const baseX = p.userData.baseX as number;
    const baseZ = p.userData.baseZ as number;
    const speed = p.userData.speed as number;
    const phase = p.userData.phase as number;
    const driftX = ((baseX + t * speed + 40) % 80) - 40;
    p.position.set(driftX, getBasinHeight(driftX, baseZ) + 0.85 + Math.sin(t * 0.9 + phase) * 0.25, baseZ);
    const mat = p.material as THREE.ShaderMaterial;
    mat.uniforms.uOpacity.value = plumeOpacity;
  }

  animateBirds(b.birds, t, birdVisibility);
}

// ---------------------------------------------------------------------------
// SEQUENCE 01 (00:00 – 00:30): THE DESERT THAT WASN'T ALWAYS A DESERT
// Signature Visual Moment #1: Modern Sahara -> Seamless Transformation -> Ancient Green Sahara
// ---------------------------------------------------------------------------
function updateSequence01(rig: SaharaWasGreenFilmRig, t: number, camera: THREE.PerspectiveCamera): void {
  rig.basin.root.visible = true;
  const b = rig.basin;

  // Transformation timeline: 0–9.5s pure modern golden Sahara, 9.5–22.0s dramatic sweeping greening wave, 22–30s lush green vista
  const transform = smoothstep(9.0, 21.5, t);
  const waveCenterZ = lerp(-36, 38, smoothstep(8.8, 22.0, t));
  const waterLevel = lerp(-3.65, -0.78, smoothstep(10.0, 21.5, t));

  b.terrainUniforms.uGreenWave.value = transform;
  b.terrainUniforms.uWaveCenterZ.value = waveCenterZ;
  b.terrainUniforms.uDiatomite.value = 0.08 * (1 - transform);
  b.terrainUniforms.uDuneCover.value = 0.12 * (1 - transform);
  b.terrainUniforms.uWaterLevel.value = waterLevel;
  b.terrainUniforms.uTime.value = t;

  b.waterMesh.visible = waterLevel > -3.55;
  b.waterMesh.position.y = waterLevel;
  b.waterUniforms.uTime.value = t;
  b.waterUniforms.uOpacity.value = smoothstep(-3.55, -2.1, waterLevel) * 0.92;

  for (const d of b.advancingDunes) d.visible = false;

  // Distant wildlife appears smoothly once water & grasslands bloom
  const wildVis = smoothstep(17.5, 22.5, t);
  b.distantWildlife.forEach((w, idx) => {
    w.visible = wildVis > 0.05;
    if (!w.visible) return;
    const bx = w.userData.baseX as number;
    const bz = w.userData.baseZ as number;
    const walk = (t - 17.5) * 0.18;
    const nx = bx + (bx < 0 ? walk : -walk);
    w.position.set(nx, Math.max(-0.4, getBasinHeight(nx, bz)), bz);
    w.scale.setScalar(wildVis * (0.48 + (idx % 2) * 0.08));
  });

  updateBasinFoliageAndPlumes(
    rig,
    t,
    transform,
    waveCenterZ,
    lerp(0.14, 0.0, smoothstep(8.5, 15.0, t)),
    smoothstep(16.5, 21.5, t),
  );

  // Sky shifts from golden Saharan desert haze to luminous clear blue-gold African savannah sky
  lerpColor(rig.sky.uniforms.uZenith.value, '#366da3', '#1e69b0', transform);
  lerpColor(rig.sky.uniforms.uHorizon.value, '#f0ce9a', '#cce4f2', transform);
  lerpColor(rig.sky.uniforms.uGround.value, '#c9935a', '#6a8248', transform);
  rig.sky.uniforms.uCloudCover.value = lerp(0.14, 0.42, transform);
  rig.sky.uniforms.uDustHaze.value = lerp(0.45, 0.12, transform);
  rig.sky.uniforms.uTime.value = t;

  rig.keyLight.position.set(24, 22, 26);
  rig.keyLight.intensity = 2.35;
  lerpColor(rig.keyLight.color, '#ffe5b8', '#fff3dc', transform);
  rig.hemiLight.intensity = 1.15;

  // Cinematic aerial camera sweep across golden dunes -> diving over surging palaeochannel -> wide green lake vista
  if (t < 11.0) {
    const u = smoothstep(0, 11.0, t);
    camera.position.set(lerp(-20, -6, u), lerp(14.5, 12.0, u), lerp(36, 28, u));
    camera.lookAt(lerp(2, 1.5, u), lerp(3.6, 2.2, u), lerp(-14, -8, u));
  } else if (t < 23.5) {
    const u = smoothstep(11.0, 23.5, t);
    camera.position.set(lerp(-6, 14, u), lerp(12.0, 14.0, u), lerp(28, 32, u));
    camera.lookAt(lerp(1.5, 1.0, u), lerp(2.2, 2.6, u), lerp(-8, -8, u));
  } else {
    const u = smoothstep(23.5, 30.0, t);
    camera.position.set(lerp(14, 21, u), lerp(14.0, 16.5, u), lerp(32, 38, u));
    camera.lookAt(lerp(1.0, 0.0, u), lerp(2.6, 3.2, u), lerp(-8, -12, u));
  }
  camera.fov = 44;
  camera.updateProjectionMatrix();
}

// ---------------------------------------------------------------------------
// SEQUENCE 02 (00:30 – 01:00): WHEN THE RAINS RETURNED
// 3D North Africa Palaeoclimate Relief, Orbital Insolation & West African Monsoon
// ---------------------------------------------------------------------------
function updateSequence02(rig: SaharaWasGreenFilmRig, t: number, camera: THREE.PerspectiveCamera): void {
  rig.africaMap.root.visible = true;
  const m = rig.africaMap;

  const monsoonOnset = smoothstep(4.0, 14.5, t);
  const lakeExpansion = smoothstep(9.5, 24.0, t);
  const greenMosaic = smoothstep(11.5, 27.0, t);

  m.mapUniforms.uMonsoonGreen.value = greenMosaic;
  m.mapUniforms.uLakeExpand.value = lakeExpansion;
  m.mapUniforms.uRadarScan.value = 0.0;
  m.mapUniforms.uTime.value = t;
  m.oceanUniforms.uTime.value = t;

  // Orbital insolation arc fades in smoothly early to illustrate orbital summer insolation forcing
  m.insolationArc.visible = true;
  const arcMat = m.insolationArc.material as THREE.MeshBasicMaterial;
  arcMat.opacity = smoothstep(0.5, 4.0, t) * (1 - smoothstep(16.0, 23.0, t)) * 0.62;
  m.insolationArc.rotation.x = 0.25 + Math.sin(t * 0.4) * 0.08;

  // Curving West African Monsoon moisture streams sweep northward from Gulf of Guinea
  m.monsoonStreams.forEach((s, idx) => {
    s.visible = monsoonOnset > 0.02;
    const mat = s.material as THREE.MeshBasicMaterial;
    const pulse = 0.72 + 0.28 * Math.sin(t * 2.4 - idx * 0.8);
    mat.opacity = monsoonOnset * (1 - smoothstep(23.5, 29.0, t)) * 0.56 * pulse;
    s.position.y = Math.sin(t * 1.1 + idx) * 0.16;
  });

  // Monsoon cloud clusters build and rain falls over central/western Sahara
  const rainAmt = smoothstep(8.0, 15.0, t) * (1 - smoothstep(24.5, 29.5, t) * 0.35);
  m.rainClouds.visible = rainAmt > 0.02;
  m.rainClouds.position.x = lerp(-2.2, 1.4, smoothstep(8.0, 28.0, t));
  m.rainClouds.position.z = lerp(3.4, -1.2, smoothstep(8.0, 22.0, t));
  m.rainClouds.scale.setScalar(0.5 + 0.55 * rainAmt);

  m.rainStreaks.visible = rainAmt > 0.12;
  m.rainStreaks.position.copy(m.rainClouds.position);
  m.rainStreaks.position.y = -((t * 3.8) % 1.4);
  (m.rainStreaks.material as THREE.LineBasicMaterial).opacity = rainAmt * 0.52;

  // Lake Mega-Chad gleaming disc expands cleanly
  for (const lake of m.palaeoLakes) {
    lake.visible = lakeExpansion > 0.15;
    const s = smoothstep(0.15, 1.0, lakeExpansion);
    lake.scale.set(1.12 * s, 1, 0.88 * s);
  }

  // Deep atmospheric space-to-high-altitude sky
  rig.sky.uniforms.uZenith.value.set('#0a1d38');
  rig.sky.uniforms.uHorizon.value.set('#467ba8');
  rig.sky.uniforms.uGround.value.set('#143554');
  rig.sky.uniforms.uCloudCover.value = 0.18;
  rig.sky.uniforms.uDustHaze.value = 0.14;
  rig.sky.uniforms.uTime.value = t;

  rig.keyLight.position.set(18, 34, 22);
  rig.keyLight.intensity = 2.25;
  rig.keyLight.color.set('#fff4df');
  rig.hemiLight.intensity = 1.05;

  // Orbital tilt sweep -> curving across West African Monsoon -> closer over Lake Mega-Chad & Tamanrasset
  if (t < 15.0) {
    const u = smoothstep(0, 15.0, t);
    camera.position.set(lerp(-14, -4, u), lerp(32, 24, u), lerp(32, 24, u));
    camera.lookAt(lerp(-1, 0.5, u), 0.8, lerp(0, 0.5, u));
  } else {
    const u = smoothstep(15.0, 30.0, t);
    camera.position.set(lerp(-4, 9, u), lerp(24, 17.5, u), lerp(24, 18.5, u));
    camera.lookAt(lerp(0.5, 2.5, u), 0.9, lerp(0.5, 1.2, u));
  }
  camera.fov = 42;
  camera.updateProjectionMatrix();
}

// ---------------------------------------------------------------------------
// SEQUENCE 03 (01:00 – 01:30): A LANDSCAPE FULL OF LIFE
// Signature Visual Moment #2: Articulated African Wildlife in Motion
// ---------------------------------------------------------------------------
function updateSequence03(rig: SaharaWasGreenFilmRig, t: number, camera: THREE.PerspectiveCamera): void {
  rig.wildlife.root.visible = true;
  const w = rig.wildlife;

  w.waterUniforms.uTime.value = t;

  // 1. Elephants walking along shore; Matriarch dips her articulated 5-segment trunk into lake to drink!
  const drinkPhase = smoothstep(2.0, 5.2, t) * (1 - smoothstep(9.2, 12.2, t));
  w.elephants.forEach((ele, idx) => {
    const walkSpeed = idx === 0 ? 0.14 * (1 - drinkPhase * 0.85) : 0.22;
    const nx = ele.baseX + t * walkSpeed;
    const nz = ele.baseZ + Math.sin(t * 0.25 + idx) * 0.18;
    const groundY = getWildlifeTerrainY(nx, nz);
    ele.root.position.set(nx, groundY, nz);

    // 4-leg elephant stride gait
    const stride = idx === 0 ? (1 - drinkPhase * 0.85) * 0.26 : 0.28;
    const phase = t * 2.2 + idx * 1.4;
    ele.legs[0].rotation.x = Math.sin(phase) * stride;
    ele.legs[1].rotation.x = -Math.sin(phase) * stride;
    ele.legs[2].rotation.x = -Math.sin(phase) * stride;
    ele.legs[3].rotation.x = Math.sin(phase) * stride;

    // Expressive African ear flapping
    const earFlap = Math.sin(t * 2.6 + idx * 2.1) * 0.24;
    ele.earL.rotation.y = 0.28 + earFlap;
    ele.earR.rotation.y = -0.28 - earFlap;

    // Articulated 5-segment trunk dipping gracefully into water on Matriarch (idx === 0)
    const dip = idx === 0 ? drinkPhase : 0.22 * Math.sin(t * 1.3 + idx);
    ele.headGroup.rotation.x = dip * 0.34;
    ele.trunkSegs.forEach((seg, sIdx) => {
      if (idx === 0) {
        seg.rotation.x = lerp(0.08 + Math.sin(t * 1.5 + sIdx * 0.5) * 0.08, -0.14 + sIdx * 0.06, dip);
      } else {
        seg.rotation.x = 0.1 + Math.sin(t * 1.8 + idx + sIdx * 0.45) * 0.14;
      }
    });
    ele.tail.rotation.z = Math.sin(t * 3.4 + idx) * 0.16;
  });

  // Concentric drinking ripples right under Matriarch's dipped trunk!
  const matPos = w.elephants[0].root.position;
  w.waterUniforms.uRippleCenter.value.set(matPos.x + 0.8, matPos.z + 2.4);
  w.waterUniforms.uRippleStrength.value = drinkPhase * 0.95;

  // 2. Reticulated Giraffes gracefully browsing the flat-topped Acacia canopies
  w.giraffes.forEach((g, idx) => {
    const browse = Math.sin(t * 1.15 + idx * 1.9);
    g.neckGroup.rotation.x = 0.1 + browse * 0.14;
    g.neckGroup.rotation.z = Math.cos(t * 0.75 + idx) * 0.07;
    g.headGroup.rotation.x = -0.12 + Math.sin(t * 2.8 + idx) * 0.1;
    // Gentle weight-shift step
    const step = Math.sin(t * 1.2 + idx) * 0.08;
    g.legs[0].rotation.x = step;
    g.legs[1].rotation.x = -step;
  });

  // 3. Hippopotamuses wading in the lake shallows (hero hippo yawns during beat 3!)
  const yawn = smoothstep(20.5, 23.2, t) * (1 - smoothstep(25.8, 28.4, t));
  w.hippos.forEach((h, idx) => {
    const wadeX = h.baseX + Math.sin(t * 0.25 + idx) * 0.45;
    const wadeZ = h.baseZ + Math.cos(t * 0.22 + idx) * 0.35;
    h.root.position.set(wadeX, Math.max(-0.56, getWildlifeTerrainY(wadeX, wadeZ)) + Math.sin(t * 1.6 + idx) * 0.04, wadeZ);
    h.jaw.rotation.x = idx === 0 ? yawn * 0.78 : Math.max(0, Math.sin(t * 0.7 + idx * 2.0)) * 0.12;
  });

  // 4. Nile Crocodiles swimming with sinuous lateral S-wave tail motion along the sandy riverbank
  w.crocodiles.forEach((c, idx) => {
    const swimSpeed = idx === 0 ? 0.34 : 0.12;
    const cx = c.baseX - (t - 18) * swimSpeed * (idx === 0 ? 1 : 0.4);
    const cz = c.baseZ + Math.sin(t * 0.6 + idx) * 0.22;
    const gy = getWildlifeTerrainY(cx, cz);
    c.root.position.set(cx, idx === 0 ? -0.12 : Math.max(-0.08, gy), cz);
    c.root.rotation.y = (idx === 0 ? -1.48 : -0.72) + Math.sin(t * 2.2 + idx) * 0.06;
    c.tailSegs.forEach((seg, sIdx) => {
      seg.rotation.y = Math.sin(t * 3.8 - sIdx * 0.85 + idx) * (0.18 + sIdx * 0.06);
    });
  });

  // 5. Grazing Sahelian Antelope / Gazelles
  w.antelopes.forEach((a, idx) => {
    const graze = 0.5 + 0.5 * Math.sin(t * 0.85 + a.phase);
    a.neckGroup.rotation.x = lerp(0.15, 0.92, graze);
    const trot = Math.sin(t * 2.6 + a.phase) * 0.18 * (1 - graze);
    a.legs[0].rotation.x = trot;
    a.legs[1].rotation.x = -trot;
    a.legs[2].rotation.x = -trot;
    a.legs[3].rotation.x = trot;
    const ax = a.baseX + Math.sin(t * 0.18 + idx) * 0.65;
    a.root.position.set(ax, getWildlifeTerrainY(ax, a.baseZ), a.baseZ);
  });

  // 6. Flocks of wetland birds wheeling skyward above the reed-lined lake
  animateBirds(w.birds, t, 1.0);

  // Warm golden African morning sunlight (BBC Earth wildlife warmth)
  rig.sky.uniforms.uZenith.value.set('#226cb2');
  rig.sky.uniforms.uHorizon.value.set('#e8e4cc');
  rig.sky.uniforms.uGround.value.set('#6b8546');
  rig.sky.uniforms.uCloudCover.value = 0.36;
  rig.sky.uniforms.uDustHaze.value = 0.15;
  rig.sky.uniforms.uTime.value = t;

  rig.keyLight.position.set(20, 20, 26);
  rig.keyLight.intensity = 2.45;
  rig.keyLight.color.set('#fff0cf');
  rig.hemiLight.intensity = 1.22;

  // 3-Beat BBC Earth wildlife camera choreography:
  // Beat 1 (0–10.5s): Elephants drinking at water's edge + birds lifting
  // Beat 2 (10.5–19.8s): Reticulated giraffes browsing Acacia canopies + grazing antelope
  // Beat 3 (19.8–30s): Water-level glide across wading hippos & swimming Nile crocodiles
  if (t < 10.5) {
    const u = smoothstep(0, 10.5, t);
    camera.position.set(lerp(-14.5, -1.8, u), lerp(3.4, 3.1, u), lerp(11.8, 10.2, u));
    camera.lookAt(lerp(-7.2, -5.2, u), lerp(1.7, 1.5, u), lerp(1.2, 2.2, u));
  } else if (t < 19.8) {
    const u = smoothstep(10.5, 19.8, t);
    camera.position.set(lerp(-1.8, 10.5, u), lerp(3.1, 4.4, u), lerp(10.2, 6.4, u));
    camera.lookAt(lerp(2.8, 7.6, u), lerp(2.6, 3.2, u), lerp(-3.6, -4.6, u));
  } else {
    const u = smoothstep(19.8, 30.0, t);
    camera.position.set(lerp(5.8, 12.6, u), lerp(2.7, 2.9, u), lerp(14.8, 13.8, u));
    camera.lookAt(lerp(5.4, 9.6, u), lerp(0.55, 0.35, u), lerp(5.8, 6.4, u));
  }
  camera.fov = 42;
  camera.updateProjectionMatrix();
}

// ---------------------------------------------------------------------------
// SEQUENCE 04 (01:30 – 02:00): THE PEOPLE OF THE GREEN SAHARA
// Early Holocene Lakeside Fishers -> Mid-Holocene Cattle Pastoralists
// ---------------------------------------------------------------------------
function updateSequence04(rig: SaharaWasGreenFilmRig, t: number, camera: THREE.PerspectiveCamera): void {
  rig.humans.root.visible = true;
  const h = rig.humans;

  h.waterUniforms.uTime.value = t;

  // Gentle dugout canoe buoyancy + animated harpoon-casting fisher
  h.canoeGroup.position.y = 0.02 + Math.sin(t * 1.9) * 0.05;
  h.canoeGroup.rotation.z = Math.sin(t * 1.4) * 0.04;
  const castCycle = Math.sin(t * 1.15);
  h.fisherHero.armR.rotation.x = -0.85 + castCycle * 0.65;
  h.fisherHero.armL.rotation.x = -0.35 - castCycle * 0.22;
  h.fisherHero.head.rotation.y = Math.sin(t * 0.7) * 0.2;

  // Lakeside figure lifting woven fish trap from shallows
  const lift = 0.5 + 0.5 * Math.sin(t * 1.05 + 0.8);
  h.trapGatherer.armL.rotation.x = lerp(-0.15, -0.95, lift);
  h.trapGatherer.armR.rotation.x = lerp(-0.2, -0.65, lift);

  // Soft rising Fresnel smoke plumes from the pastoral stone-ring hearth
  h.hearthSmoke.forEach(p => {
    const off = p.userData.offset as number;
    const cycle = (t * 0.16 + off) % 1.0;
    const bx = p.userData.baseX as number;
    const by = p.userData.baseY as number;
    const bz = p.userData.baseZ as number;
    p.position.set(bx + cycle * 1.4 + Math.sin(t + off * 6) * 0.22, by + cycle * 5.2, bz - cycle * 0.6);
    p.scale.setScalar(0.55 + cycle * 1.6);
    const mat = p.material as THREE.ShaderMaterial;
    mat.uniforms.uOpacity.value = Math.sin(cycle * Math.PI) * 0.3;
  });

  // Walking herd of 7 domesticated long-horned African cattle across the savannah terrace
  h.cattleHerd.forEach((c, idx) => {
    const walk = (t - 12) * 0.18;
    const nx = c.baseX - walk * 0.35;
    const nz = c.baseZ - walk * 0.55;
    c.root.position.set(nx, getHumanTerrainY(nx, nz), nz);
    const stride = Math.sin(t * 2.8 + c.phase) * 0.26;
    c.legs[0].rotation.x = stride;
    c.legs[1].rotation.x = -stride;
    c.legs[2].rotation.x = -stride;
    c.legs[3].rotation.x = stride;
    c.headGroup.rotation.x = Math.sin(t * 1.1 + c.phase) * 0.16;
    c.tail.rotation.z = Math.sin(t * 3.5 + idx) * 0.2;
  });

  // 3 Articulated Pastoralists walking calmly alongside their cattle
  h.pastoralists.forEach(p => {
    const walk = (t - 12) * 0.16;
    const nx = p.baseX - walk * 0.32;
    const nz = p.baseZ - walk * 0.5;
    p.root.position.set(nx, getHumanTerrainY(nx, nz), nz);
    const step = Math.sin(t * 2.7 + p.phase) * 0.24;
    p.legL.rotation.x = step;
    p.legR.rotation.x = -step;
    p.armL.rotation.x = -step * 0.7;
    p.armR.rotation.x = -0.25 + step * 0.25;
  });

  // Warm late-afternoon Saharan golden light
  rig.sky.uniforms.uZenith.value.set('#2869a6');
  rig.sky.uniforms.uHorizon.value.set('#f2d6a8');
  rig.sky.uniforms.uGround.value.set('#7a8248');
  rig.sky.uniforms.uCloudCover.value = 0.28;
  rig.sky.uniforms.uDustHaze.value = 0.22;
  rig.sky.uniforms.uTime.value = t;

  rig.keyLight.position.set(16, 18, 24);
  rig.keyLight.intensity = 2.4;
  rig.keyLight.color.set('#ffe9c2');
  rig.hemiLight.intensity = 1.18;

  // Beat 1 (0–14s): Early Holocene lakeside camp & dugout fisher
  // Beat 2 (14–30s): Crane climb onto sunlit Mid-Holocene pastoralist terrace & cattle herd
  if (t < 14.2) {
    const u = smoothstep(0, 14.2, t);
    camera.position.set(lerp(-11.2, -5.2, u), lerp(2.6, 3.6, u), lerp(9.4, 11.2, u));
    camera.lookAt(lerp(-4.2, -1.0, u), lerp(1.2, 1.3, u), lerp(2.6, 1.2, u));
  } else {
    const u = smoothstep(14.2, 30.0, t);
    camera.position.set(lerp(4.2, 11.5, u), lerp(5.2, 4.8, u), lerp(11.8, 12.8, u));
    camera.lookAt(lerp(12.2, 14.2, u), lerp(2.8, 2.9, u), lerp(2.4, 0.8, u));
  }
  camera.fov = 43;
  camera.updateProjectionMatrix();
}

// ---------------------------------------------------------------------------
// SEQUENCE 05 (02:00 – 02:30): THE STORIES WRITTEN ON ROCK
// Signature Visual Moment #3: Tassili / Acacus Sandstone Rock Art Shelter & Field Archaeologist
// ---------------------------------------------------------------------------
function updateSequence05(rig: SaharaWasGreenFilmRig, t: number, camera: THREE.PerspectiveCamera): void {
  rig.rockArt.root.visible = true;
  const r = rig.rockArt;

  // Subtle respectful inspection animation on the modern field archaeologist
  r.archaeologist.head.rotation.y = Math.sin(t * 0.55) * 0.22;
  r.archaeologist.head.rotation.x = -0.08 + Math.sin(t * 0.4) * 0.06;
  r.archaeologist.armL.rotation.x = -1.18 + Math.sin(t * 0.7) * 0.06; // Holding metric scale bar toward wall
  r.archaeologist.armR.rotation.x = -0.88 + Math.cos(t * 0.65) * 0.08; // Field notebook / camera

  // Drifting sunlit dust motes
  r.dustMotes.position.x = Math.sin(t * 0.24) * 0.35;
  r.dustMotes.position.y = Math.cos(t * 0.19) * 0.18;

  // Subtle pulsing intensity in raking sunlight shafts
  r.sunShafts.forEach((ray, idx) => {
    const mat = ray.material as THREE.ShaderMaterial;
    mat.uniforms.uOpacity.value = 0.13 + Math.sin(t * 0.5 + idx) * 0.025;
  });

  // Rich warm Saharan desert sky outside the shelter
  rig.sky.uniforms.uZenith.value.set('#2c669e');
  rig.sky.uniforms.uHorizon.value.set('#f2cf9a');
  rig.sky.uniforms.uGround.value.set('#c78d56');
  rig.sky.uniforms.uCloudCover.value = 0.12;
  rig.sky.uniforms.uDustHaze.value = 0.32;
  rig.sky.uniforms.uTime.value = t;

  // Front-angled warm raking sunlight illuminating the rock-art wall & bump engravings cleanly!
  rig.keyLight.position.set(14, 11, 16);
  rig.keyLight.intensity = 2.55;
  rig.keyLight.color.set('#ffe4b5');
  rig.hemiLight.intensity = 1.25;

  // 3-Beat Rock Art Chronology Camera Choreography:
  // Beat 1 (0–8.5s): Establishing sunlit sandstone alcove with full gallery wall & archaeologist
  // Beat 2 (8.5–19.0s): Intimate tracking macro across pecked Large Wild Fauna engravings (giraffes, elephant) -> Round Head figures
  // Beat 3 (19.0–30.0s): Raking-light close glide across polychrome Tassili Pastoral cattle & human paintings + archaeologist
  if (t < 8.5) {
    const u = smoothstep(0, 8.5, t);
    camera.position.set(lerp(5.2, 2.4, u), lerp(2.5, 2.35, u), lerp(9.4, 7.6, u));
    camera.lookAt(lerp(0.8, 0.2, u), lerp(2.6, 2.5, u), -2.4);
  } else if (t < 19.0) {
    const u = smoothstep(8.5, 19.0, t);
    camera.position.set(lerp(-5.6, -0.4, u), lerp(2.55, 2.75, u), lerp(3.4, 3.3, u));
    camera.lookAt(lerp(-5.4, -0.3, u), lerp(2.5, 2.65, u), -2.4);
  } else {
    const u = smoothstep(19.0, 30.0, t);
    camera.position.set(lerp(1.4, 5.4, u), lerp(2.55, 2.35, u), lerp(3.4, 5.8, u));
    camera.lookAt(lerp(2.6, 3.6, u), lerp(2.5, 2.3, u), -2.2);
  }
  camera.fov = 40;
  camera.updateProjectionMatrix();
}

// ---------------------------------------------------------------------------
// SEQUENCE 06 (02:30 – 03:00): THE RAINS BEGIN TO FADE
// Continuity return to the exact same Saharan Basin as lakes contract & savannah dries
// ---------------------------------------------------------------------------
function updateSequence06(rig: SaharaWasGreenFilmRig, t: number, camera: THREE.PerspectiveCamera): void {
  rig.basin.root.visible = true;
  const b = rig.basin;

  const dryProgress = smoothstep(1.5, 28.5, t);
  const greenRemain = lerp(0.95, 0.34, dryProgress);
  const waterLevel = lerp(-0.82, -2.05, dryProgress);

  b.terrainUniforms.uGreenWave.value = greenRemain;
  b.terrainUniforms.uWaveCenterZ.value = lerp(42, -16, dryProgress);
  b.terrainUniforms.uDiatomite.value = lerp(0.05, 0.56, dryProgress);
  b.terrainUniforms.uDuneCover.value = lerp(0.0, 0.25, dryProgress);
  b.terrainUniforms.uWaterLevel.value = waterLevel;
  b.terrainUniforms.uTime.value = t + 150;

  b.waterMesh.visible = true;
  b.waterMesh.position.y = waterLevel;
  b.waterUniforms.uTime.value = t + 150;
  b.waterUniforms.uOpacity.value = 0.88;

  for (const d of b.advancingDunes) d.visible = false;

  // Distant wildlife moves gently along the retreating shoreline while staying on dry land
  b.distantWildlife.forEach((w, idx) => {
    w.visible = true;
    const bx = w.userData.baseX as number;
    const bz = w.userData.baseZ as number;
    const nx = lerp(bx, bx * 0.78, dryProgress);
    const nz = lerp(bz, bz * 0.85, dryProgress);
    w.position.set(nx, Math.max(waterLevel + 0.08, getBasinHeight(nx, nz)), nz);
    w.scale.setScalar(0.5 + (idx % 2) * 0.06);
  });

  updateBasinFoliageAndPlumes(rig, t + 150, greenRemain, lerp(42, -14, dryProgress), lerp(0.02, 0.2, dryProgress), lerp(0.8, 0.25, dryProgress));

  // Sky pales and becomes dustier as monsoon clouds retreat southward
  lerpColor(rig.sky.uniforms.uZenith.value, '#226bb0', '#5a81a6', dryProgress);
  lerpColor(rig.sky.uniforms.uHorizon.value, '#d2e2eb', '#ebd2a6', dryProgress);
  lerpColor(rig.sky.uniforms.uGround.value, '#73854d', '#ba8f5c', dryProgress);
  rig.sky.uniforms.uCloudCover.value = lerp(0.38, 0.1, dryProgress);
  rig.sky.uniforms.uDustHaze.value = lerp(0.14, 0.48, dryProgress);
  rig.sky.uniforms.uTime.value = t + 150;

  rig.keyLight.position.set(22, 24, 24);
  rig.keyLight.intensity = 2.3;
  lerpColor(rig.keyLight.color, '#fff1d4', '#ffdfac', dryProgress);
  rig.hemiLight.intensity = 1.1;

  // Wide sweeping orbit descending toward the contracting lake rings
  const u = smoothstep(0, 30.0, t);
  camera.position.set(lerp(18, -14, u), lerp(16.5, 11.2, u), lerp(31, 25, u));
  camera.lookAt(lerp(1.8, 2.2, u), lerp(0.2, -0.6, u), lerp(1.5, 2.5, u));
  camera.fov = 44;
  camera.updateProjectionMatrix();
}

// ---------------------------------------------------------------------------
// SEQUENCE 07 (03:00 – 03:30): THE MAKING OF THE MODERN SAHARA
// Exposed White Diatomite Lakebed, Advancing Dunes & Buried Palaeochannel from Above
// ---------------------------------------------------------------------------
function updateSequence07(rig: SaharaWasGreenFilmRig, t: number, camera: THREE.PerspectiveCamera): void {
  rig.basin.root.visible = true;
  const b = rig.basin;

  const desertProgress = smoothstep(0.0, 26.0, t);
  const waterLevel = lerp(-2.1, -3.9, smoothstep(0.0, 10.0, t));

  b.terrainUniforms.uGreenWave.value = lerp(0.26, 0.0, smoothstep(0.0, 14.0, t));
  b.terrainUniforms.uWaveCenterZ.value = -35;
  b.terrainUniforms.uDiatomite.value = lerp(0.62, 1.0, smoothstep(0.0, 12.0, t));
  b.terrainUniforms.uDuneCover.value = lerp(0.28, 0.92, desertProgress);
  b.terrainUniforms.uWaterLevel.value = waterLevel;
  b.terrainUniforms.uTime.value = t + 180;

  b.waterMesh.visible = waterLevel > -3.5;
  b.waterMesh.position.y = waterLevel;
  b.waterUniforms.uTime.value = t + 180;
  b.waterUniforms.uOpacity.value = smoothstep(-3.5, -2.2, waterLevel) * 0.72;

  for (const w of b.distantWildlife) w.visible = false;

  // Sculpted golden sand dunes rise & migrate smoothly across the old shoreline (leaving channel legible!)
  const duneRise = smoothstep(10.0, 25.0, t);
  b.advancingDunes.forEach((d, idx) => {
    d.visible = duneRise > 0.02;
    if (!d.visible) return;
    const bx = d.userData.baseX as number;
    const by = d.userData.baseY as number;
    const shift = (idx % 2 === 0 ? 1 : -1) * duneRise * 3.8;
    d.position.set(bx + shift, by - (1 - duneRise) * 2.2, d.position.z);
    d.scale.set(1, 0.25 + 0.75 * duneRise, 1);
  });

  updateBasinFoliageAndPlumes(
    rig,
    t + 180,
    lerp(0.22, 0.0, smoothstep(0.0, 12.0, t)),
    -35,
    lerp(0.26, 0.44, desertProgress),
    0.0,
  );

  // Hot golden Saharan desert sky & wind-blown dust haze
  rig.sky.uniforms.uZenith.value.set('#3d6da1');
  rig.sky.uniforms.uHorizon.value.set('#f0c88e');
  rig.sky.uniforms.uGround.value.set('#cc9258');
  rig.sky.uniforms.uCloudCover.value = 0.06;
  rig.sky.uniforms.uDustHaze.value = 0.56;
  rig.sky.uniforms.uTime.value = t + 180;

  rig.keyLight.position.set(26, 20, 22);
  rig.keyLight.intensity = 2.45;
  rig.keyLight.color.set('#ffe2ad');
  rig.hemiLight.intensity = 1.08;

  // Beat 1 (0–14s): Low sweep over cracked white diatomite lakebed & blowing golden sand
  // Beat 2 (14–30s): Ascending high aerial revealing the winding palaeochannel beneath modern dunes
  if (t < 14.0) {
    const u = smoothstep(0, 14.0, t);
    camera.position.set(lerp(-11, 8, u), lerp(6.8, 9.2, u), lerp(18, 22, u));
    camera.lookAt(lerp(2.0, 1.5, u), lerp(-1.2, -0.5, u), lerp(2.0, -2.0, u));
  } else {
    const u = smoothstep(14.0, 30.0, t);
    camera.position.set(lerp(8, 2, u), lerp(9.2, 34.0, u), lerp(22, 32.0, u));
    camera.lookAt(lerp(1.5, 0.0, u), lerp(-0.5, -1.0, u), lerp(-2.0, -5.0, u));
  }
  camera.fov = 45;
  camera.updateProjectionMatrix();
}

// ---------------------------------------------------------------------------
// SEQUENCE 08 (03:30 – 04:00): A WORLD PRESERVED IN THE DESERT
// Beat 1: Rock-Art Fieldwork -> Beat 2: Orbital Subsurface Radar -> Beat 3: Sunset Shimmer & End Title Card
// ---------------------------------------------------------------------------
function updateSequence08(rig: SaharaWasGreenFilmRig, t: number, camera: THREE.PerspectiveCamera): void {
  if (t < 8.0) {
    // Beat 1 (0–8s): Intimate golden-hour return to Tassili rock-art alcove
    rig.rockArt.root.visible = true;
    const r = rig.rockArt;
    r.archaeologist.head.rotation.y = Math.sin(t * 0.6) * 0.16;
    r.archaeologist.armL.rotation.x = -1.16;
    r.archaeologist.armR.rotation.x = -0.84;
    r.dustMotes.position.x = Math.sin(t * 0.3) * 0.25;

    rig.sky.uniforms.uZenith.value.set('#2b568a');
    rig.sky.uniforms.uHorizon.value.set('#f0bd82');
    rig.sky.uniforms.uGround.value.set('#bf824c');
    rig.sky.uniforms.uCloudCover.value = 0.14;
    rig.sky.uniforms.uDustHaze.value = 0.32;
    rig.sky.uniforms.uTime.value = t + 210;

    rig.keyLight.position.set(14, 10, 16);
    rig.keyLight.intensity = 2.5;
    rig.keyLight.color.set('#ffdda4');
    rig.hemiLight.intensity = 1.2;

    const u = smoothstep(0, 8.0, t);
    camera.position.set(lerp(2.2, 5.2, u), lerp(2.5, 2.35, u), lerp(4.2, 6.2, u));
    camera.lookAt(lerp(2.4, 1.8, u), lerp(2.45, 2.4, u), -2.3);
    camera.fov = 40;
    camera.updateProjectionMatrix();
    return;
  }

  if (t < 17.0) {
    // Beat 2 (8–17s): Orbital Satellite View with Subsurface Radar Revealing Buried Palaeochannels
    rig.africaMap.root.visible = true;
    const m = rig.africaMap;
    const u = smoothstep(8.0, 17.0, t);

    m.mapUniforms.uMonsoonGreen.value = 0.0;
    m.mapUniforms.uLakeExpand.value = 0.0;
    m.mapUniforms.uRadarScan.value = 1.0;
    m.mapUniforms.uRadarX.value = lerp(-23.0, 21.0, u);
    m.mapUniforms.uTime.value = t + 210;
    m.oceanUniforms.uTime.value = t + 210;

    m.insolationArc.visible = false;
    m.rainClouds.visible = false;
    m.rainStreaks.visible = false;
    for (const s of m.monsoonStreams) s.visible = false;
    for (const l of m.palaeoLakes) l.visible = false;

    rig.sky.uniforms.uZenith.value.set('#050d1c');
    rig.sky.uniforms.uHorizon.value.set('#183659');
    rig.sky.uniforms.uGround.value.set('#09182b');
    rig.sky.uniforms.uCloudCover.value = 0.04;
    rig.sky.uniforms.uDustHaze.value = 0.08;
    rig.sky.uniforms.uTime.value = t + 210;

    rig.keyLight.position.set(16, 36, 20);
    rig.keyLight.intensity = 2.15;
    rig.keyLight.color.set('#fff0d6');
    rig.hemiLight.intensity = 0.92;

    camera.position.set(lerp(-6, 5, u), lerp(28, 25, u), lerp(24, 22, u));
    camera.lookAt(lerp(-1, 1.5, u), 0.8, 0.5);
    camera.fov = 42;
    camera.updateProjectionMatrix();
    return;
  }

  // Beat 3 (17–30s): Golden-hour aerial finale — brief luminous Green Sahara memory dissolving back
  // into modern sculptural dunes, tilting smoothly into rich twilight desert sky for the 3-line end title card!
  rig.basin.root.visible = true;
  const b = rig.basin;
  const memoryShimmer = smoothstep(17.0, 19.2, t) * (1 - smoothstep(20.0, 22.8, t));
  const twilight = smoothstep(21.5, 25.5, t);

  b.terrainUniforms.uGreenWave.value = memoryShimmer * 0.88;
  b.terrainUniforms.uWaveCenterZ.value = 45;
  b.terrainUniforms.uDiatomite.value = (1 - memoryShimmer) * 0.45;
  b.terrainUniforms.uDuneCover.value = (1 - memoryShimmer) * 0.65;
  const waterLevel = lerp(-3.6, -1.0, memoryShimmer);
  b.terrainUniforms.uWaterLevel.value = waterLevel;
  b.terrainUniforms.uTime.value = t + 210;

  b.waterMesh.visible = memoryShimmer > 0.06;
  b.waterMesh.position.y = waterLevel;
  b.waterUniforms.uTime.value = t + 210;
  b.waterUniforms.uOpacity.value = memoryShimmer * 0.85;

  for (const w of b.distantWildlife) w.visible = false;
  for (const d of b.advancingDunes) d.visible = false;

  updateBasinFoliageAndPlumes(rig, t + 210, memoryShimmer * 0.85, 45, (1 - memoryShimmer) * 0.22, memoryShimmer * 0.7);

  // Transition sky from warm golden-hour sunset to deep Saharan twilight indigo so white/gold title text is razor-sharp!
  lerpColor(rig.sky.uniforms.uZenith.value, '#2a4d7d', '#0b162c', twilight);
  lerpColor(rig.sky.uniforms.uHorizon.value, '#f0ae6b', '#4d3538', twilight);
  lerpColor(rig.sky.uniforms.uGround.value, '#a36738', '#221818', twilight);
  rig.sky.uniforms.uCloudCover.value = lerp(0.2, 0.06, twilight);
  rig.sky.uniforms.uDustHaze.value = lerp(0.42, 0.16, twilight);
  rig.sky.uniforms.uTime.value = t + 210;

  rig.keyLight.position.set(28, lerp(14, 6, twilight), 18);
  rig.keyLight.intensity = lerp(2.2, 1.15, twilight);
  lerpColor(rig.keyLight.color, '#ffd08c', '#e6985c', twilight);
  rig.hemiLight.intensity = lerp(1.0, 0.65, twilight);

  // Smooth ascending aerial sweep tilting gracefully upward into the twilight sky for clean title readability (22.5–30s)
  const u = smoothstep(17.0, 30.0, t);
  const skyTilt = smoothstep(21.6, 26.5, t);
  camera.position.set(lerp(-14, 6, u), lerp(18.5, 21.5, u), lerp(32, 36, u));
  camera.lookAt(lerp(1.5, 0.0, u), lerp(1.6, 26.0, skyTilt), lerp(-6, -22, u));
  camera.fov = 44;
  camera.updateProjectionMatrix();
}

export function updateSaharaWasGreenSequence(
  rig: SaharaWasGreenFilmRig,
  sequenceIndex: number,
  localTimeMs: number,
  camera: THREE.PerspectiveCamera,
): void {
  const t = clamp(localTimeMs / 1000, 0, SAHARA_WAS_GREEN_SEQUENCE_DURATION_SEC);
  hideAllStages(rig);

  switch (clamp(Math.floor(sequenceIndex), 0, SAHARA_WAS_GREEN_SEQUENCE_COUNT - 1)) {
    case 0:
      updateSequence01(rig, t, camera);
      break;
    case 1:
      updateSequence02(rig, t, camera);
      break;
    case 2:
      updateSequence03(rig, t, camera);
      break;
    case 3:
      updateSequence04(rig, t, camera);
      break;
    case 4:
      updateSequence05(rig, t, camera);
      break;
    case 5:
      updateSequence06(rig, t, camera);
      break;
    case 6:
      updateSequence07(rig, t, camera);
      break;
    default:
      updateSequence08(rig, t, camera);
      break;
  }
}
