import * as THREE from 'three';
import {
  buildPompeiiWorld,
  type ArticulatedRomanActor,
  type PompeiiWorldBundle,
  type TrackFn,
} from './pompeiiAssets';
import {
  evaluateCharacterState,
  POMPEII_CHARACTER_REGISTRY,
  type PompeiiCharacterId,
} from './pompeiiCollision';

export const POMPEII_SEQUENCE_COUNT = 8;
export const POMPEII_SEQUENCE_DURATION_SEC = 30.0;
export const POMPEII_TOTAL_DURATION_MS = 240_000;

export interface PompeiiLights {
  key: THREE.DirectionalLight;
  fill: THREE.DirectionalLight;
  rim: THREE.DirectionalLight;
  hemi: THREE.HemisphereLight;
}

export interface PompeiiSceneHandle {
  group: THREE.Group;
  update: (
    sequenceIndex: number,
    localTimeSec: number,
    globalTimeSec: number,
    camera: THREE.PerspectiveCamera,
    scene: THREE.Scene,
    lights: PompeiiLights,
  ) => void;
}

// Pre-allocated zero-GC scratch objects
const _camPos = new THREE.Vector3();
const _camTarget = new THREE.Vector3();
const _fogColor = new THREE.Color();
const _bgColor = new THREE.Color();
const _skyTop = new THREE.Color();
const _skyHorizon = new THREE.Color();
const _skyBottom = new THREE.Color();

const ALL_CHARACTER_IDS = Object.keys(POMPEII_CHARACTER_REGISTRY) as PompeiiCharacterId[];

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

function applyCharacterAnimation(
  actor: ArticulatedRomanActor,
  seqIndex: number,
  localTimeSec: number,
  globalTimeSec: number,
): void {
  const pose = evaluateCharacterState(actor.id, seqIndex, localTimeSec);
  actor.group.visible = pose.visible;
  if (!pose.visible) return;

  // Ground-locked world transform & upright horizontal yaw (zero pitch, zero floating)
  actor.group.position.set(pose.x, pose.y, pose.z);
  actor.group.rotation.set(0, pose.yaw, 0);

  // Reset prop visibility & defaults
  if (actor.propBreadPeel) actor.propBreadPeel.visible = false;
  if (actor.propExchangeLoaf) actor.propExchangeLoaf.visible = false;
  actor.bodyRoot.position.y = 0;
  actor.bodyRoot.rotation.x = 0;
  actor.headGroup.rotation.set(0, 0, 0);
  actor.leftArm.rotation.set(0, 0, 0);
  actor.rightArm.rotation.set(0, 0, 0);
  actor.leftLeg.rotation.set(0, 0, 0);
  actor.rightLeg.rotation.set(0, 0, 0);

  if (pose.action === 'walk' && pose.speedMps > 0.08) {
    // True velocity-coupled gait driven strictly by integrated walkDistance (ZERO foot sliding)
    const phase = pose.walkDistance * 3.15;
    const strideAmp = Math.min(0.56, 0.24 + pose.speedMps * 0.26);
    const swing = Math.sin(phase) * strideAmp;
    actor.leftLeg.rotation.x = swing;
    actor.rightLeg.rotation.x = -swing;
    actor.leftArm.rotation.x = -swing * 0.68;
    actor.rightArm.rotation.x = swing * 0.68;
    actor.bodyRoot.position.y = Math.abs(Math.sin(phase)) * 0.032;
    actor.headGroup.rotation.y = Math.sin(phase * 0.5) * 0.06;
    return;
  }

  // Expressive grounded non-locomotion actions
  const breathe = Math.sin(globalTimeSec * 2.1 + pose.x) * 0.015;
  actor.bodyRoot.position.y = breathe;

  switch (pose.action) {
    case 'trade-serve': {
      const reach = 0.5 + 0.5 * Math.sin(localTimeSec * 1.6);
      actor.rightArm.rotation.x = -0.85 - reach * 0.32;
      actor.leftArm.rotation.x = -0.35 - reach * 0.15;
      actor.headGroup.rotation.x = 0.08;
      if (actor.propExchangeLoaf) actor.propExchangeLoaf.visible = true;
      break;
    }
    case 'trade-receive': {
      const reach = 0.5 + 0.5 * Math.sin(localTimeSec * 1.6 + 0.9);
      actor.rightArm.rotation.x = -0.78 - reach * 0.28;
      actor.leftArm.rotation.x = -0.42;
      actor.headGroup.rotation.x = 0.04;
      break;
    }
    case 'cook': {
      const stir = Math.sin(globalTimeSec * 3.2);
      actor.rightArm.rotation.x = -0.95 + stir * 0.18;
      actor.rightArm.rotation.z = -0.15 + Math.cos(globalTimeSec * 3.2) * 0.12;
      actor.leftArm.rotation.x = -0.58;
      actor.bodyRoot.rotation.x = 0.08;
      actor.headGroup.rotation.x = 0.18;
      break;
    }
    case 'knead-dough': {
      const press = Math.sin(globalTimeSec * 4.2);
      actor.leftArm.rotation.x = -1.05 + press * 0.22;
      actor.rightArm.rotation.x = -1.05 - press * 0.22;
      actor.bodyRoot.rotation.x = 0.12 + press * 0.03;
      actor.headGroup.rotation.x = 0.22;
      break;
    }
    case 'oven-peel': {
      const slide = Math.sin(localTimeSec * 1.5);
      actor.rightArm.rotation.x = -1.18 + slide * 0.14;
      actor.leftArm.rotation.x = -0.82 + slide * 0.1;
      actor.bodyRoot.rotation.x = 0.06;
      if (actor.propBreadPeel) actor.propBreadPeel.visible = true;
      break;
    }
    case 'shelter-brace': {
      const shield = Math.sin(globalTimeSec * 2.2) * 0.06;
      actor.leftArm.rotation.x = -2.1 + shield;
      actor.leftArm.rotation.z = 0.35;
      actor.rightArm.rotation.x = -1.85 - shield;
      actor.rightArm.rotation.z = -0.25;
      actor.bodyRoot.rotation.x = 0.1;
      actor.headGroup.rotation.x = -0.22; // Looking up anxiously toward ash sky
      break;
    }
    case 'converse': {
      const gesture = Math.sin(globalTimeSec * 2.4 + (actor.id === 'CHAR_003' ? 1.4 : 0));
      actor.rightArm.rotation.x = -0.45 + gesture * 0.28;
      actor.leftArm.rotation.x = -0.22 - gesture * 0.12;
      actor.headGroup.rotation.y = Math.sin(globalTimeSec * 1.3) * 0.12;
      break;
    }
    default: {
      actor.leftArm.rotation.x = Math.sin(globalTimeSec * 1.4) * 0.06;
      actor.rightArm.rotation.x = -Math.sin(globalTimeSec * 1.4) * 0.06;
      break;
    }
  }
}

function updateCrowdWalkers(
  world: PompeiiWorldBundle,
  visible: boolean,
  globalTimeSec: number,
): void {
  for (let i = 0; i < world.crowdWalkers.length; i++) {
    const w = world.crowdWalkers[i];
    w.group.visible = visible;
    if (!visible) continue;
    const span = w.maxX - w.minX;
    const cycle = (globalTimeSec * w.speed + w.phase) % (span * 2);
    const forward = cycle <= span;
    const x = forward ? w.minX + cycle : w.maxX - (cycle - span);
    w.group.position.set(x, 0.24, w.z);
    w.group.rotation.set(0, forward ? Math.PI / 2 : -Math.PI / 2, 0);
    const stride = Math.sin(cycle * 3.0) * 0.42;
    w.leftLeg.rotation.x = stride;
    w.rightLeg.rotation.x = -stride;
    w.leftArm.rotation.x = -stride * 0.65;
    w.rightArm.rotation.x = stride * 0.65;
  }
}

function updateParticles(
  world: PompeiiWorldBundle,
  seqIndex: number,
  localTimeSec: number,
  globalTimeSec: number,
): void {
  // 1. Public Baths rising warm steam (Seq 04)
  if (seqIndex === 3 && localTimeSec >= 10.0 && localTimeSec <= 22.0) {
    world.bathsSteamParticles.visible = true;
    const attr = world.bathsSteamParticles.geometry.getAttribute('position') as THREE.BufferAttribute;
    const arr = attr.array as Float32Array;
    for (let i = 0; i < attr.count; i++) {
      const baseY = ((i * 0.37 + globalTimeSec * 0.68) % 3.2) + 0.55;
      arr[i * 3 + 1] = baseY;
    }
    attr.needsUpdate = true;
  } else {
    world.bathsSteamParticles.visible = false;
  }

  // 2. Scientific Volcanic Cutaway rising volatile gas bubbles (Seq 05B)
  if (seqIndex === 4 && localTimeSec >= 10.0 && localTimeSec <= 23.0) {
    const attr = world.cutawayGasBubbles.geometry.getAttribute('position') as THREE.BufferAttribute;
    const arr = attr.array as Float32Array;
    for (let i = 0; i < attr.count; i++) {
      const y = -2.2 + ((i * 0.53 + globalTimeSec * 2.4) % 13.0);
      arr[i * 3 + 1] = y;
    }
    attr.needsUpdate = true;
    const pulse = 1.0 + Math.sin(globalTimeSec * 3.6) * 0.06;
    world.cutawayMagmaColumn.scale.set(pulse, 1.0, pulse);
    world.cutawayGlow.intensity = 4.5 + Math.sin(globalTimeSec * 4.0) * 0.8;
  }

  // 3. Falling White/Grey Pumice Lapilli & Volcanic Ash (Seq 06 & Seq 07)
  if (seqIndex === 5 || seqIndex === 6) {
    world.pumiceParticles.visible = true;
    const attr = world.pumiceParticles.geometry.getAttribute('position') as THREE.BufferAttribute;
    const arr = attr.array as Float32Array;
    const fallSpeed = seqIndex === 5 ? 3.8 : 5.4;
    for (let i = 0; i < attr.count; i++) {
      const rawY = 24 - ((i * 1.17 + globalTimeSec * fallSpeed) % 24);
      arr[i * 3 + 1] = rawY;
    }
    attr.needsUpdate = true;
  } else {
    world.pumiceParticles.visible = false;
  }
}

function setSkyAndMood(
  world: PompeiiWorldBundle,
  scene: THREE.Scene,
  lights: PompeiiLights,
  topHex: number,
  horizonHex: number,
  bottomHex: number,
  fogHex: number,
  fogNear: number,
  fogFar: number,
  keyColorHex: number,
  keyIntensity: number,
  keyPos: readonly [number, number, number],
  hemiSkyHex: number,
  hemiGroundHex: number,
  hemiIntensity: number,
  fillIntensity: number,
  rimIntensity: number,
): void {
  _skyTop.setHex(topHex);
  _skyHorizon.setHex(horizonHex);
  _skyBottom.setHex(bottomHex);
  world.skyUniforms.uTopColor.value.copy(_skyTop);
  world.skyUniforms.uHorizonColor.value.copy(_skyHorizon);
  world.skyUniforms.uBottomColor.value.copy(_skyBottom);

  _fogColor.setHex(fogHex);
  if (scene.fog instanceof THREE.Fog) {
    scene.fog.color.copy(_fogColor);
    scene.fog.near = fogNear;
    scene.fog.far = fogFar;
  } else {
    scene.fog = new THREE.Fog(fogHex, fogNear, fogFar);
  }
  scene.background = _fogColor.clone();

  lights.key.color.setHex(keyColorHex);
  lights.key.intensity = keyIntensity;
  lights.key.position.set(keyPos[0], keyPos[1], keyPos[2]);
  lights.hemi.color.setHex(hemiSkyHex);
  lights.hemi.groundColor.setHex(hemiGroundHex);
  lights.hemi.intensity = hemiIntensity;
  lights.fill.intensity = fillIntensity;
  lights.rim.intensity = rimIntensity;
}

export function createPompeiiScene(track: TrackFn): PompeiiSceneHandle {
  const world = buildPompeiiWorld(track);

  // Subtle architectural bounce fill lights inside Taberna, Domus, Bakery & Baths
  // so interior character performances stay richly legible without blowing out exteriors
  const tabernaBounce = new THREE.PointLight(0xffdfba, 2.2, 12, 1.4);
  tabernaBounce.position.set(-0.4, 3.0, -9.2);
  const domusAtriumSun = new THREE.PointLight(0xfff1d4, 2.8, 18, 1.3);
  domusAtriumSun.position.set(11.0, 4.4, -14.2);
  const bakeryBounce = new THREE.PointLight(0xffe0b2, 2.0, 14, 1.4);
  bakeryBounce.position.set(-11.4, 3.1, -9.6);
  const bathsBounce = new THREE.PointLight(0xfff0dc, 2.6, 18, 1.3);
  bathsBounce.position.set(-24.0, 4.6, 16.5);
  world.cityGroup.add(tabernaBounce, domusAtriumSun, bakeryBounce, bathsBounce);

  const update = (
    sequenceIndex: number,
    localTimeSec: number,
    globalTimeSec: number,
    camera: THREE.PerspectiveCamera,
    scene: THREE.Scene,
    lights: PompeiiLights,
  ): void => {
    const seq = Math.max(0, Math.min(POMPEII_SEQUENCE_COUNT - 1, Math.floor(sequenceIndex)));
    const t = Math.max(0, Math.min(POMPEII_SEQUENCE_DURATION_SEC, localTimeSec));

    // Reset default world-layer visibility each frame (100% deterministic for scrubbing!)
    world.skyDome.visible = true;
    world.cityGroup.visible = true;
    world.volcanoCutawayStage.visible = false;
    world.vesuviusIntact.visible = seq < 7;
    world.vesuviusCaldera.visible = seq === 7;
    world.plinianColumn.visible = false;
    world.pdcSurgeCloud.visible = false;
    world.ashBlanketGroup.visible = false;
    world.roofTilesGroup.visible = true;
    world.saggingRoofGroup.visible = false;
    world.excavationOverlay.visible = false;
    world.modernArchaeologists.visible = false;
    world.amphitheatreCrowd.visible = seq < 5;

    // Gentle fire flicker inside bakery oven & domus hearth
    world.ovenFireLight.intensity = 3.4 + Math.sin(globalTimeSec * 9.5) * 0.45;
    world.hearthFireLight.intensity = 2.5 + Math.sin(globalTimeSec * 8.2 + 1.1) * 0.35;

    // Drive all 5 persistent characters directly from verified deterministic paths
    for (let i = 0; i < ALL_CHARACTER_IDS.length; i++) {
      const id = ALL_CHARACTER_IDS[i];
      applyCharacterAnimation(world.principalActors[id], seq, t, globalTimeSec);
    }

    // Controlled south-sidewalk crowd active only during normal living-city sequences (Seq 01–05)
    updateCrowdWalkers(world, seq <= 4, globalTimeSec);
    updateParticles(world, seq, t, globalTimeSec);

    // ========================================================================
    // SEQUENCE-BY-SEQUENCE CINEMATOGRAPHY, LIGHTING & VOLCANIC CHOREOGRAPHY
    // ========================================================================
    switch (seq) {
      // ----------------------------------------------------------------------
      // SEQ 01 (00:00–00:30): A CITY ALIVE BEFORE THE END
      // 0–7s aerial reveal -> 7–15.5s street tracking CHAR_001 entering open Taberna ->
      // 15.5–23.5s counter transaction CHAR_001 & CHAR_002 -> 23.5–30s wide city pullback
      // ----------------------------------------------------------------------
      case 0: {
        setSkyAndMood(
          world,
          scene,
          lights,
          0x2762a0,
          0xedd6b0,
          0x9c8262,
          0xe2cca8,
          65,
          290,
          0xfff1d2,
          2.75,
          [42, 54, 34],
          0xbcd8f5,
          0x8f7458,
          0.95,
          0.62,
          0.42,
        );

        if (t < 7.0) {
          const u = smoothstep(0, 7.0, t);
          camera.fov = lerp(42, 40, u);
          lerp3(_camPos, [28.0, 21.5, 34.0], [10.0, 11.2, 14.5], u);
          lerp3(_camTarget, [-2.0, 4.2, -26.0], [-2.5, 2.2, -12.0], u);
        } else if (t < 15.5) {
          // Track CHAR_001 walking north sidewalk & crossing open Taberna doorway cleanly!
          const u = smoothstep(7.0, 15.5, t);
          camera.fov = 38;
          lerp3(_camPos, [-4.8, 2.25, 1.2], [-1.35, 1.98, -3.55], u);
          const p1 = evaluateCharacterState('CHAR_001', 0, t);
          _camTarget.set(lerp(p1.x, -0.6, u * 0.35), 1.32, lerp(p1.z, -8.4, u * 0.35));
        } else if (t < 23.5) {
          // Clean 3/4 two-shot inside open Taberna shopfront clearly framing BOTH CHAR_001 & CHAR_002!
          const u = smoothstep(15.5, 23.5, t);
          camera.fov = 36;
          lerp3(_camPos, [-2.25, 1.88, -6.15], [-1.75, 1.82, -6.65], u);
          lerp3(_camTarget, [0.22, 1.38, -8.35], [0.22, 1.36, -8.35], u);
        } else {
          // Graceful closing aerial reveal of living Pompeii beneath Mount Vesuvius
          const u = smoothstep(23.5, 30.0, t);
          camera.fov = lerp(36, 42, u);
          lerp3(_camPos, [2.2, 3.2, -1.8], [20.0, 14.5, 24.0], u);
          lerp3(_camTarget, [0.0, 1.6, -10.0], [-3.0, 4.5, -26.0], u);
        }
        break;
      }

      // ----------------------------------------------------------------------
      // SEQ 02 (00:30–01:00): INSIDE A ROMAN HOME (DOMUS CONTINUITY)
      // 0–9.2s follow CHAR_001 through open Fauces doorway ->
      // 9.2–19.5s sunlit Atrium, Impluvium, Frescoes, CHAR_004 & CHAR_003 ->
      // 19.5–30s warm family reunion in Peristyle Atrium
      // ----------------------------------------------------------------------
      case 1: {
        setSkyAndMood(
          world,
          scene,
          lights,
          0x2d6aa6,
          0xf0dbb6,
          0x9e8466,
          0xe6d2b0,
          65,
          285,
          0xfff0ce,
          2.65,
          [38, 58, 28],
          0xc4dcf5,
          0x9a7856,
          1.0,
          0.68,
          0.4,
        );

        if (t < 9.2) {
          // Exterior Via dell'Abbondanza approach straight through open 2.8m Fauces entrance!
          const u = smoothstep(0, 9.2, t);
          camera.fov = 38;
          lerp3(_camPos, [7.6, 2.05, -1.2], [11.0, 1.98, -6.7], u);
          const p1 = evaluateCharacterState('CHAR_001', 1, t);
          _camTarget.set(lerp(p1.x, 11.0, u * 0.65), 1.35, lerp(p1.z, -14.0, u * 0.55));
        } else if (t < 19.5) {
          // Sunlit Roman Atrium interior framing Impluvium, Corinthian columns, Frescoes, CHAR_004 & CHAR_003
          const u = smoothstep(9.2, 19.5, t);
          camera.fov = 40;
          lerp3(_camPos, [11.2, 2.15, -10.35], [14.8, 2.38, -12.1], u);
          lerp3(_camTarget, [9.2, 1.35, -15.4], [7.6, 1.3, -17.2], u);
        } else {
          // Family reunion (CHAR_001, CHAR_003, CHAR_004) in sunlit Domus courtyard — clear north of all 4 columns!
          const u = smoothstep(19.5, 30.0, t);
          camera.fov = 40;
          lerp3(_camPos, [14.0, 2.08, -16.1], [11.5, 2.05, -15.75], u);
          lerp3(_camTarget, [10.6, 1.32, -17.75], [10.9, 1.3, -17.65], u);
        }
        break;
      }

      // ----------------------------------------------------------------------
      // SEQ 03 (01:00–01:30): THE BUSINESS OF ROMAN LIFE (PISTRINUM BAKERY)
      // 0–10.5s kneading dough beside basalt Mola grain mill ->
      // 10.5–19.5s tending glowing domed brick oven with wooden bread peel ->
      // 19.5–30s handing fresh panis quadratus across counter to CHAR_002
      // ----------------------------------------------------------------------
      case 2: {
        setSkyAndMood(
          world,
          scene,
          lights,
          0x2f6ba4,
          0xf0d8ae,
          0x9c7e5e,
          0xe6cea6,
          65,
          285,
          0xffecc4,
          2.6,
          [32, 52, 34],
          0xc2d8f0,
          0x967452,
          0.98,
          0.66,
          0.42,
        );

        if (t < 10.5) {
          const u = smoothstep(0, 10.5, t);
          camera.fov = 39;
          lerp3(_camPos, [-8.3, 2.25, -8.8], [-9.4, 2.05, -9.8], u);
          lerp3(_camTarget, [-11.4, 1.35, -12.1], [-12.2, 1.32, -12.2], u);
        } else if (t < 19.5) {
          // Glowing domed brick oven & baker CHAR_005 wielding wooden bread peel
          const u = smoothstep(10.5, 19.5, t);
          camera.fov = 37;
          lerp3(_camPos, [-9.7, 2.0, -10.1], [-10.7, 1.88, -10.9], u);
          lerp3(_camTarget, [-13.6, 1.38, -13.15], [-14.0, 1.35, -13.25], u);
        } else {
          // Clean 3/4 two-shot inside open bakery front clearly framing BOTH CHAR_005 & CHAR_002!
          const u = smoothstep(19.5, 30.0, t);
          camera.fov = 36;
          lerp3(_camPos, [-9.65, 1.9, -6.1], [-10.15, 1.84, -6.55], u);
          lerp3(_camTarget, [-12.15, 1.36, -8.35], [-12.15, 1.35, -8.35], u);
        }
        break;
      }

      // ----------------------------------------------------------------------
      // SEQ 04 (01:30–02:00): PUBLIC LIFE, BATHS & ENTERTAINMENT
      // 0–10.2s Forum & Temple of Jupiter -> 10.2–21.5s Stabian Public Baths ->
      // 21.5–30s Pompeii Amphitheatre filled with Roman spectators
      // ----------------------------------------------------------------------
      case 3: {
        setSkyAndMood(
          world,
          scene,
          lights,
          0x26619e,
          0xeed9b4,
          0x9c8262,
          0xe5cfa8,
          65,
          290,
          0xfff1d0,
          2.75,
          [40, 56, 30],
          0xc0daf5,
          0x947658,
          0.98,
          0.65,
          0.42,
        );

        if (t < 10.2) {
          // Sunlit Forum plaza & Temple of Jupiter oriented toward Mount Vesuvius
          const u = smoothstep(0, 10.2, t);
          camera.fov = 40;
          lerp3(_camPos, [-21.0, 3.0, -9.2], [-30.0, 3.7, -7.8], u);
          lerp3(_camTarget, [-30.5, 2.8, -24.0], [-33.5, 3.8, -32.0], u);
        } else if (t < 21.5) {
          // Stabian-inspired Public Baths vaulted Caldarium with rising steam & family on dry marble deck
          const u = smoothstep(10.2, 21.5, t);
          camera.fov = 39;
          lerp3(_camPos, [-28.2, 2.55, 11.4], [-19.8, 2.45, 11.7], u);
          lerp3(_camTarget, [-24.0, 1.55, 18.2], [-23.8, 1.55, 18.0], u);
        } else {
          // Sweeping aerial orbit over Pompeii Amphitheatre & tiered cavea spectators
          const u = smoothstep(21.5, 30.0, t);
          camera.fov = 41;
          lerp3(_camPos, [31.5, 15.2, 54.5], [68.0, 12.8, 51.5], u);
          lerp3(_camTarget, [54.0, 2.8, 36.0], [54.0, 2.8, 36.0], u);
        }
        break;
      }

      // ----------------------------------------------------------------------
      // SEQ 05 (02:00–02:30): THE MOUNTAIN ABOVE THE CITY
      // 0–10s Forum looking north up to verdant Vesuvius ->
      // 10–23s Isolated Scientific Volcanic Cutaway (y = -68, skyDome hidden) ->
      // 23–30s Return to Pompeii beneath looming mountain
      // ----------------------------------------------------------------------
      case 4: {
        if (t >= 10.0 && t < 23.0) {
          // Dedicated isolated scientific studio stage — zero city or sky dome bleed!
          world.skyDome.visible = false;
          world.cityGroup.visible = false;
          world.volcanoCutawayStage.visible = true;
          _bgColor.setHex(0x10151e);
          scene.background = _bgColor;
          scene.fog = null;

          lights.key.color.setHex(0xffe8cc);
          lights.key.intensity = 2.6;
          lights.key.position.set(14, -44, 30);
          lights.hemi.color.setHex(0xa8bdd8);
          lights.hemi.groundColor.setHex(0x4d3424);
          lights.hemi.intensity = 1.25;
          lights.fill.intensity = 0.85;
          lights.rim.intensity = 0.55;

          const u = smoothstep(10.0, 23.0, t);
          camera.fov = 40;
          lerp3(_camPos, [-4.5, -63.6, 25.5], [3.5, -63.2, 22.0], u);
          lerp3(_camTarget, [0.0, -64.4, -2.0], [0.0, -64.2, -2.0], u);
        } else {
          // Late-afternoon golden-amber tension beneath Mount Vesuvius
          setSkyAndMood(
            world,
            scene,
            lights,
            0x2b5a8a,
            0xe6c496,
            0x8e7256,
            0xdcb98e,
            60,
            285,
            0xffe3b0,
            2.45,
            [46, 40, 26],
            0xb2c8e2,
            0x84684c,
            0.88,
            0.55,
            0.48,
          );

          if (t < 10.0) {
            const u = smoothstep(0, 10.0, t);
            camera.fov = 40;
            lerp3(_camPos, [-26.5, 2.6, -10.5], [-19.5, 12.2, -18.0], u);
            lerp3(_camTarget, [-18.0, 12.0, -95.0], [-4.0, 24.0, -155.0], u);
          } else {
            const u = smoothstep(23.0, 30.0, t);
            camera.fov = 40;
            lerp3(_camPos, [6.5, 6.2, 16.5], [1.8, 9.2, 5.5], u);
            lerp3(_camTarget, [0.0, 18.0, -120.0], [0.0, 26.0, -155.0], u);
          }
        }
        break;
      }

      // ----------------------------------------------------------------------
      // SEQ 06 (02:30–03:00): THE ERUPTION (PLINIAN COLUMN & PUMICE FALL)
      // 0–10s Vesuvius launches towering "umbrella pine" column ->
      // 10–30s Darkening street, falling pumice lapilli, family shelters under Taberna portico
      // ----------------------------------------------------------------------
      case 5: {
        const darken = smoothstep(0.0, 24.0, t);
        world.plinianColumn.visible = true;
        const plumeScale = lerp(0.58, 1.08, smoothstep(0, 14.0, t));
        world.plinianColumn.scale.set(plumeScale, plumeScale, plumeScale);
        world.plinianColumn.rotation.y = t * 0.025;

        // Early pumice accumulation dusting the street after t = 11s
        if (t > 10.5) {
          world.ashBlanketGroup.visible = true;
          const dust = smoothstep(10.5, 30.0, t);
          world.ashBlanketGroup.position.y = lerp(-1.12, -0.88, dust);
        }

        const topC = new THREE.Color(0x3a4654).lerp(new THREE.Color(0x1b1d20), darken).getHex();
        const horC = new THREE.Color(0xa68e74).lerp(new THREE.Color(0x4a4642), darken).getHex();
        const fogC = new THREE.Color(0x887a6a).lerp(new THREE.Color(0x3e3b38), darken).getHex();

        setSkyAndMood(
          world,
          scene,
          lights,
          topC,
          horC,
          0x2d2926,
          fogC,
          lerp(42, 18, darken),
          lerp(245, 130, darken),
          0xd8b48c,
          lerp(1.9, 1.05, darken),
          [26, 36, 22],
          0x787c82,
          0x4c443c,
          lerp(0.82, 0.52, darken),
          0.55,
          0.38,
        );

        if (t < 10.0) {
          // Dramatic reveal of Mount Vesuvius & rising Plinian umbrella-pine column!
          const u = smoothstep(0, 10.0, t);
          camera.fov = 44;
          lerp3(_camPos, [-12.0, 11.2, 24.0], [-2.5, 7.6, 11.5], u);
          lerp3(_camTarget, [0.0, 38.0, -145.0], [0.0, 48.0, -150.0], u);
        } else {
          // Ground-level street tracking of CHAR_001, CHAR_003 & CHAR_004 entering Taberna shelter!
          const u = smoothstep(10.0, 30.0, t);
          camera.fov = 38;
          lerp3(_camPos, [6.4, 2.35, 1.8], [-1.4, 2.08, -1.75], u);
          lerp3(_camTarget, [1.2, 1.45, -5.8], [-0.05, 1.38, -7.1], u);
        }
        break;
      }

      // ----------------------------------------------------------------------
      // SEQ 07 (03:00–03:30): THE CITY BURIED (ROOF COLLAPSE & PDC SURGE)
      // 0–12s heavy pumice loading & sagging terracotta roofs ->
      // 12–30s ground-hugging Pyroclastic Density Current rolling down Via dell'Abbondanza
      // ----------------------------------------------------------------------
      case 6: {
        const surge = smoothstep(11.5, 29.0, t);
        world.plinianColumn.visible = true;
        world.plinianColumn.scale.set(1.12, 1.05, 1.12);
        world.roofTilesGroup.visible = false;
        world.saggingRoofGroup.visible = true;
        world.ashBlanketGroup.visible = true;
        world.ashBlanketGroup.position.y = lerp(-0.82, 0.36, smoothstep(0, 28.0, t));

        if (t >= 11.0) {
          world.pdcSurgeCloud.visible = true;
          world.pdcSurgeCloud.position.set(0, lerp(0.2, 1.4, surge), lerp(-56.0, 8.5, surge));
          const s = lerp(0.85, 1.32, surge);
          world.pdcSurgeCloud.scale.set(s, s * 0.92, s);
        }

        setSkyAndMood(
          world,
          scene,
          lights,
          0x18191c,
          0x3c3834,
          0x242220,
          0x363330,
          lerp(20, 11, surge),
          lerp(135, 76, surge),
          0xb49678,
          lerp(1.05, 0.72, surge),
          [20, 28, 18],
          0x666460,
          0x383430,
          0.54,
          0.46,
          0.32,
        );

        if (t < 12.0) {
          // Ash-loaded sagging roofs along emptied Via dell'Abbondanza
          const u = smoothstep(0, 12.0, t);
          camera.fov = 40;
          lerp3(_camPos, [13.5, 4.9, 3.6], [4.8, 4.1, 1.4], u);
          lerp3(_camTarget, [-3.5, 3.5, -13.0], [-6.5, 3.8, -14.5], u);
        } else {
          // Advancing ground-hugging pyroclastic density current enveloping Pompeii with dignity
          const u = smoothstep(12.0, 30.0, t);
          camera.fov = 42;
          lerp3(_camPos, [15.5, 6.8, 14.8], [22.0, 9.8, 23.0], u);
          lerp3(_camTarget, [-1.5, 3.4, -14.0], [-1.0, 2.8, -4.0], u);
        }
        break;
      }

      // ----------------------------------------------------------------------
      // SEQ 08 (03:30–04:00): THE CITY THAT SURVIVED THROUGH ITS RUINS
      // 0–6s ash deposit receding into sunlit excavation ->
      // 6–15.5s excavated Via dell'Abbondanza & modern archaeologists ->
      // 15.5–30s golden-hour aerial pullback beneath 3-line final title card
      // ----------------------------------------------------------------------
      case 7:
      default: {
        const reveal = smoothstep(0.0, 5.5, t);
        world.roofTilesGroup.visible = false; // Open roofless archaeological ruins exposing walls & interiors!
        world.excavationOverlay.visible = t >= 1.5;
        world.modernArchaeologists.visible = t >= 2.8;

        if (t < 5.8) {
          world.ashBlanketGroup.visible = true;
          world.ashBlanketGroup.position.y = lerp(0.28, -1.16, reveal);
        } else {
          world.ashBlanketGroup.visible = false;
        }

        const topC = new THREE.Color(0x3a3a3e).lerp(new THREE.Color(0x1b467a), reveal).getHex();
        const horC = new THREE.Color(0x7c746c).lerp(new THREE.Color(0xdcb88a), reveal).getHex();
        const fogC = new THREE.Color(0x6e6862).lerp(new THREE.Color(0xd6b588), reveal).getHex();

        setSkyAndMood(
          world,
          scene,
          lights,
          topC,
          horC,
          0x927c60,
          fogC,
          lerp(28, 70, reveal),
          lerp(140, 305, reveal),
          0xffe6ba,
          lerp(1.4, 2.65, reveal),
          [48, 34, 32],
          0xbcd4ec,
          0x8c7458,
          lerp(0.65, 0.96, reveal),
          0.64,
          0.46,
        );

        if (t < 15.5) {
          // Sunlit modern excavated Via dell'Abbondanza with basalt paving, stepping stones & archaeologists
          const u = smoothstep(0, 15.5, t);
          camera.fov = 39;
          lerp3(_camPos, [-8.5, 2.45, 1.9], [6.8, 2.95, 2.4], u);
          lerp3(_camTarget, [-0.5, 1.45, -8.5], [1.2, 1.75, -9.2], u);
        } else {
          // Grand golden-hour aerial pullback framing ruins & Vesuvius caldera cleanly in lower two-thirds
          // leaving luminous upper sky completely clear for the 3-line final title card (21.5–30s)!
          const u = smoothstep(15.5, 30.0, t);
          camera.fov = lerp(40, 44, u);
          lerp3(_camPos, [12.5, 10.2, 19.5], [27.0, 19.5, 43.0], u);
          lerp3(_camTarget, [-1.5, 4.2, -16.0], [-2.0, 12.5, -24.0], u);
        }
        break;
      }
    }

    camera.position.copy(_camPos);
    camera.lookAt(_camTarget);
    camera.updateProjectionMatrix();
  };

  return {
    group: world.root,
    update,
  };
}
