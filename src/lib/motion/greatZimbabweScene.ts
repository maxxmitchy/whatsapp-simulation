import * as THREE from 'three';
import {
  buildGreatZimbabweWorld,
  greatZimbabweHeightAt,
  type GreatZimbabweWorldBundle,
  type TrackResource,
} from './greatZimbabweAssets';

export const GREAT_ZIMBABWE_SEQUENCE_COUNT = 8;
export const GREAT_ZIMBABWE_SEQUENCE_DURATION_SEC = 30;
export const GREAT_ZIMBABWE_TOTAL_DURATION_SEC =
  GREAT_ZIMBABWE_SEQUENCE_COUNT * GREAT_ZIMBABWE_SEQUENCE_DURATION_SEC; // 240s
export const GREAT_ZIMBABWE_TOTAL_DURATION_MS = GREAT_ZIMBABWE_TOTAL_DURATION_SEC * 1000; // 240,000ms

export interface GreatZimbabweStageHandle {
  group: THREE.Group;
  update: (
    sequenceIndex: number,
    localTimeSec: number,
    camera: THREE.PerspectiveCamera,
    scene: THREE.Scene,
    lights: {
      key: THREE.DirectionalLight;
      fill: THREE.DirectionalLight;
      rim: THREE.DirectionalLight;
      hemi: THREE.HemisphereLight;
    },
  ) => void;
}

const _camPos = new THREE.Vector3();
const _camTarget = new THREE.Vector3();
const _tmpVec = new THREE.Vector3();
const _skyColor = new THREE.Color();
const _fogColor = new THREE.Color();
const _stoneModern = new THREE.Color(0xb6afa2);
const _stoneMedieval = new THREE.Color(0xdcd4c4);
const _stoneChevronModern = new THREE.Color(0xbdb6a8);
const _stoneChevronMedieval = new THREE.Color(0xe3dbcb);

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function smoothstep(e0: number, e1: number, x: number): number {
  const t = clamp((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
}

function lerpVec3(
  out: THREE.Vector3,
  a: [number, number, number],
  b: [number, number, number],
  t: number,
): THREE.Vector3 {
  out.set(
    THREE.MathUtils.lerp(a[0], b[0], t),
    THREE.MathUtils.lerp(a[1], b[1], t),
    THREE.MathUtils.lerp(a[2], b[2], t),
  );
  return out;
}

// Maritime route curves matching greatZimbabweAssets.ts for smooth dhow animation
const DHOW_ROUTES = [
  new THREE.CatmullRomCurve3([
    new THREE.Vector3(2.8, 0.45, 2.5),
    new THREE.Vector3(6.8, 0.55, -2.5),
    new THREE.Vector3(7.2, 0.55, -9.2),
    new THREE.Vector3(9.2, 0.55, -15.8),
    new THREE.Vector3(21.5, 0.65, -18.0),
  ]),
  new THREE.CatmullRomCurve3([
    new THREE.Vector3(7.2, 0.55, -9.2),
    new THREE.Vector3(15.2, 0.65, -11.5),
    new THREE.Vector3(24.0, 0.65, -13.5),
  ]),
];

export function createGreatZimbabweStage(track: TrackResource): GreatZimbabweStageHandle {
  const world: GreatZimbabweWorldBundle = buildGreatZimbabweWorld(track);

  const animateCityActors = (
    globalTimeSec: number,
    medievalPresence: number,
    waveRadius: number,
    generationProgress: number, // 0..1 for Seq 02 chronological growth, 1 for full city
    isConstructionFocus: boolean,
    isPresentDay: boolean,
    camera: THREE.PerspectiveCamera,
  ) => {
    // 1. Stone patina transition (present-day weathered granite -> medieval newly dressed granite)
    world.graniteWallMat.color.lerpColors(_stoneModern, _stoneMedieval, medievalPresence);
    world.graniteChevronMat.color.lerpColors(_stoneChevronModern, _stoneChevronMedieval, medievalPresence);

    // Hide all medieval settlement props/hearths/stalls cleanly when in present-day archaeological ruins
    world.medievalLifeGroup.visible = medievalPresence > 0.02;
    world.marketStallsGroup.visible =
      medievalPresence > 0.25 && (waveRadius <= 0.1 || waveRadius > 17.5);

    // 2. Dhaka roundhouses: rise smoothly during Seq 01 wave or Seq 02 generational growth
    for (const hut of world.huts) {
      let scaleY = medievalPresence;
      if (waveRadius > 0.1 && waveRadius < 95) {
        scaleY *= smoothstep(hut.distFromCenter - 2.0, hut.distFromCenter + 4.5, waveRadius);
      }
      if (generationProgress < 0.999) {
        const tierStart = hut.generationTier * 0.28;
        const tierEnd = tierStart + 0.34;
        scaleY *= smoothstep(tierStart, tierEnd, generationProgress);
      }
      hut.group.visible = scaleY > 0.02;
      if (hut.group.visible) {
        const eased = Math.max(0.05, scaleY);
        hut.group.scale.set(0.75 + 0.25 * eased, eased, 0.75 + 0.25 * eased);
        hut.group.position.y = hut.baseY - (1 - eased) * 0.55;
      }
    }

    // 3. Articulated citizens (walking, building, trading, crafting, or modern archaeologists)
    for (const c of world.citizens) {
      const isModernActor = c.eraMin === 0;
      if (isModernActor) {
        c.group.visible = isPresentDay;
      } else {
        const distFromMonument = Math.hypot(c.basePos.x, c.basePos.z - 4);
        let visFactor = medievalPresence;
        if (waveRadius > 0.1 && waveRadius < 95) {
          visFactor *= smoothstep(distFromMonument - 2.5, distFromMonument + 3.5, waveRadius);
        }
        c.group.visible = visFactor > 0.25;
      }

      if (!c.group.visible) continue;

      const t = globalTimeSec * c.walkSpeed + c.phase;
      if (c.walkRadius > 0.15) {
        const nx = c.basePos.x + Math.cos(t) * c.walkRadius;
        const nz = c.basePos.z + Math.sin(t) * c.walkRadius;
        const ny = greatZimbabweHeightAt(nx, nz);
        c.group.position.set(nx, ny, nz);
        c.group.rotation.y = Math.atan2(-Math.sin(t), Math.cos(t)) + Math.PI / 2;

        const stride = Math.sin(globalTimeSec * 4.4 + c.phase);
        c.leftLeg.rotation.x = stride * 0.42;
        c.rightLeg.rotation.x = -stride * 0.42;
        c.leftArm.rotation.x = -stride * 0.34;
        c.rightArm.rotation.x = stride * 0.28 - (c.carriedProp ? 0.55 : 0);
        c.torso.position.y = 0.82 + Math.abs(stride) * 0.035;
      } else {
        c.group.position.copy(c.basePos);
        c.group.rotation.y = c.facingAngle + Math.sin(globalTimeSec * 0.65 + c.phase) * 0.18;
        c.leftLeg.rotation.x = 0;
        c.rightLeg.rotation.x = 0;

        if (c.role === 'builder') {
          const lift = 0.5 + 0.5 * Math.sin(globalTimeSec * 2.2 + c.phase);
          c.leftArm.rotation.x = -0.65 - lift * 0.55;
          c.rightArm.rotation.x = -0.75 - lift * 0.55;
          c.torso.rotation.x = 0.16 - lift * 0.14;
        } else if (c.role === 'artisan') {
          const work = Math.sin(globalTimeSec * 3.8 + c.phase);
          c.leftArm.rotation.x = -0.68 + work * 0.16;
          c.rightArm.rotation.x = -0.72 - work * 0.28;
          c.torso.rotation.x = 0.18;
        } else if (c.role === 'archaeologist') {
          c.leftArm.rotation.x = -0.35 + Math.sin(globalTimeSec * 1.1 + c.phase) * 0.08;
          c.rightArm.rotation.x = -0.58;
          c.head.rotation.y = Math.sin(globalTimeSec * 0.8 + c.phase) * 0.28;
        } else {
          // Conversing traders / community gathering
          const gesture = Math.sin(globalTimeSec * 2.4 + c.phase);
          c.leftArm.rotation.x = -0.22 + gesture * 0.18;
          c.rightArm.rotation.x = -0.32 - gesture * 0.22;
          c.head.rotation.y = Math.sin(globalTimeSec * 1.1 + c.phase) * 0.22;
        }
      }
    }

    // 4. Dry-stone construction block smoothly lifting and seating cleanly onto the top course in Seq 03
    if (isConstructionFocus) {
      const cycle = (globalTimeSec * 0.42) % 1;
      const liftY = smoothstep(0.0, 0.35, cycle) * (1 - smoothstep(0.55, 0.92, cycle));
      world.liftingBlockMesh.position.set(
        THREE.MathUtils.lerp(2.15, 1.95, smoothstep(0.2, 0.7, cycle)),
        1.63 + liftY * 0.26,
        THREE.MathUtils.lerp(-1.82, -2.18, smoothstep(0.2, 0.7, cycle)),
      );
      world.liftingBlockMesh.visible = true;
    } else {
      world.liftingBlockMesh.visible = false;
    }

    // 5. Grazing Sanga cattle
    for (const cow of world.cattle) {
      cow.group.visible = medievalPresence > 0.22;
      if (!cow.group.visible) continue;
      const graze = Math.sin(globalTimeSec * 0.9 + cow.phase);
      cow.headGroup.rotation.z = -0.35 - Math.max(0, graze) * 0.42;
      cow.headGroup.rotation.y = Math.sin(globalTimeSec * 0.45 + cow.phase) * 0.18;
      const sway = Math.sin(globalTimeSec * 1.3 + cow.phase) * 0.04;
      cow.legs.forEach((leg, idx) => {
        leg.rotation.z = idx % 2 === 0 ? sway : -sway;
      });
    }

    // 6. Soft drifting hearth cooking smoke puffs (always billboarding cleanly to camera)
    for (const puff of world.smokePuffs) {
      const dist = Math.hypot(puff.origin.x, puff.origin.z - 4);
      let smokeVis = medievalPresence;
      if (waveRadius > 0.1 && waveRadius < 95) {
        smokeVis *= smoothstep(dist - 1.5, dist + 5.0, waveRadius);
      }
      puff.mesh.visible = smokeVis > 0.18;
      if (!puff.mesh.visible) continue;

      const u = (globalTimeSec * puff.speed + puff.phase) % 1;
      puff.mesh.position.set(
        puff.origin.x + u * puff.driftX * 3.8 + Math.sin(globalTimeSec * 0.9 + puff.phase * 6) * 0.35,
        puff.origin.y + u * 6.8,
        puff.origin.z + u * puff.driftZ * 3.4,
      );
      const s = 0.75 + u * 2.4;
      puff.mesh.scale.set(s, s, 1);
      puff.mesh.lookAt(camera.position);
      const mat = puff.mesh.material as THREE.MeshBasicMaterial;
      mat.opacity = Math.sin(u * Math.PI) * 0.34 * smokeVis;
    }

    // 7. Highveld birds circling high above the valley & kopje
    for (const bird of world.flyingBirds) {
      const a = globalTimeSec * bird.speed + bird.phase;
      const bx = bird.center.x + Math.cos(a) * bird.radius;
      const bz = bird.center.z + Math.sin(a) * bird.radius;
      const by = bird.height + Math.sin(a * 2.0) * 1.4;
      bird.group.position.set(bx, by, bz);
      bird.group.rotation.y = Math.atan2(-Math.sin(a), Math.cos(a));
      const flap = Math.sin(globalTimeSec * 6.2 + bird.phase * 3) * 0.42;
      bird.leftWing.rotation.z = flap;
      bird.rightWing.rotation.z = -flap;
    }
  };

  const animateMapStage = (globalTimeSec: number, tradePulse: number, shiftMode: number) => {
    world.mapUniforms.uTime.value = globalTimeSec;
    world.mapUniforms.uTradePulse.value = tradePulse;
    world.mapUniforms.uShiftMode.value = shiftMode;

    const pulseGlow = 0.65 + 0.35 * Math.sin(globalTimeSec * 2.6);
    for (const mat of world.tradeBeaconMaterials) {
      mat.emissiveIntensity = (1 - shiftMode * 0.55) * (0.65 + pulseGlow * 0.45);
      if (mat.transparent) {
        mat.opacity = THREE.MathUtils.lerp(0.9, 0.35, shiftMode);
      }
    }
    for (const mat of world.shiftBeaconMaterials) {
      mat.emissiveIntensity = shiftMode * (0.75 + pulseGlow * 0.4);
      if (mat.transparent) {
        mat.opacity = shiftMode * 0.92;
      }
    }

    for (const dhow of world.dhows) {
      dhow.group.visible = shiftMode < 0.75;
      const curve = DHOW_ROUTES[dhow.routeIndex % DHOW_ROUTES.length];
      const u = (globalTimeSec * dhow.speed + dhow.phase) % 1;
      const pos = curve.getPointAt(u);
      const nextPos = curve.getPointAt(Math.min(0.999, u + 0.015));
      dhow.group.position.copy(pos);
      dhow.group.position.y += Math.sin(globalTimeSec * 2.4 + dhow.phase * 8) * 0.05;
      dhow.group.lookAt(nextPos.x, pos.y, nextPos.z);
    }
  };

  const update: GreatZimbabweStageHandle['update'] = (sequenceIndex, localTimeSec, camera, scene, lights) => {
    const seq = clamp(Math.floor(sequenceIndex), 0, GREAT_ZIMBABWE_SEQUENCE_COUNT - 1);
    const t = clamp(localTimeSec, 0, GREAT_ZIMBABWE_SEQUENCE_DURATION_SEC);
    const p = t / GREAT_ZIMBABWE_SEQUENCE_DURATION_SEC; // 0..1 within 30s sequence
    const globalTimeSec = seq * GREAT_ZIMBABWE_SEQUENCE_DURATION_SEC + t;

    // Reset default stage visibility & wall transforms
    world.cityStage.visible = true;
    world.mapStage.visible = false;
    world.birdStage.visible = false;
    world.greatEnclosureGroup.visible = true;
    world.greatEnclosureGroup.scale.set(1, 1, 1);
    world.hillComplexGroup.visible = true;
    world.hillComplexGroup.scale.set(1, 1, 1);
    world.valleyWallsGroup.visible = true;
    world.valleyWallsGroup.scale.set(1, 1, 1);
    world.earlySettlementGroup.visible = false;
    world.constructionCrewGroup.visible = false;
    world.goldsmithCourtyardGroup.visible = false;
    world.modernVisitorsGroup.visible = false;
    world.forgeGlowLight.intensity = 0;

    world.terrainUniforms.uTime.value = globalTimeSec;
    world.terrainUniforms.uDryness.value = 0;
    world.terrainUniforms.uWaveRadius.value = 0;
    world.terrainUniforms.uMedievalMix.value = 1;

    // Default warm natural Zimbabwean Highveld golden-daylight lighting
    _skyColor.setHex(0x88b4d8);
    _fogColor.setHex(0xb8c8d4);
    lights.key.color.setHex(0xfff1d6);
    lights.key.intensity = 2.65;
    lights.key.position.set(42, 36, 32);
    lights.fill.color.setHex(0xa8c6e4);
    lights.fill.intensity = 0.78;
    lights.fill.position.set(-34, 22, -20);
    lights.rim.color.setHex(0xffd294);
    lights.rim.intensity = 0.72;
    lights.rim.position.set(-20, 26, -42);
    lights.hemi.color.setHex(0x9ec4e8);
    lights.hemi.groundColor.setHex(0x6e5a3e);
    lights.hemi.intensity = 0.92;
    camera.fov = 40;

    // =========================================================================
    // SEQUENCE 01 (00:00–00:30) — THE CITY OF STONE
    // SIGNATURE HOOK: Present-day ruins -> Golden historical wave -> Thriving city -> Aerial reveal
    // =========================================================================
    if (seq === 0) {
      // Transition wave sweeps out from t=12.5s to t=22.5s
      const medievalMix = smoothstep(12.2, 16.0, t);
      const waveRadius = t < 12.2 ? 0 : THREE.MathUtils.lerp(1.5, 76.0, smoothstep(12.2, 23.0, t));
      world.terrainUniforms.uMedievalMix.value = medievalMix;
      world.terrainUniforms.uWaveRadius.value = waveRadius;
      world.earlySettlementGroup.visible = medievalMix > 0.25;

      // Dramatic African golden-hour raking light warming as the medieval city awakens
      _skyColor.lerpColors(new THREE.Color(0x2d64a2), new THREE.Color(0x255896), medievalMix);
      _fogColor.lerpColors(new THREE.Color(0xc8bfa8), new THREE.Color(0xdcc29a), medievalMix * 0.85);
      lights.key.color.lerpColors(new THREE.Color(0xffe7c2), new THREE.Color(0xffd28e), medievalMix * 0.72);
      lights.key.intensity = THREE.MathUtils.lerp(2.95, 3.3, medievalMix);
      lights.key.position.set(THREE.MathUtils.lerp(52, 44, p), THREE.MathUtils.lerp(20, 25, p), THREE.MathUtils.lerp(24, 30, p));
      lights.fill.color.setHex(0x88a8cc);
      lights.fill.intensity = 0.56;
      lights.hemi.color.setHex(0x88b4e0);
      lights.hemi.groundColor.setHex(0x5b4730);
      lights.hemi.intensity = 0.68;

      if (t < 8.5) {
        // Shot 1A (0-8.5s): Slow monumental sweep across present-day chevron outer wall of Great Enclosure
        const u = smoothstep(0, 8.5, t);
        lerpVec3(_camPos, [24.5, 6.2, 21.0], [18.5, 8.6, 20.5], u);
        lerpVec3(_camTarget, [3.0, 3.0, 6.0], [2.5, 3.4, 5.5], u);
      } else if (t < 15.0) {
        // Shot 1B (8.5-15s): Rising reveal over the Conical Tower, curved enclosure & granite Hill Complex
        const u = smoothstep(8.5, 15.0, t);
        lerpVec3(_camPos, [18.5, 8.6, 20.5], [14.0, 12.8, 26.0], u);
        lerpVec3(_camTarget, [2.5, 3.4, 5.5], [0.5, 3.8, 1.0], u);
      } else if (t < 22.0) {
        // Shot 1C (15-22s): Sweeping golden wave brings Great Zimbabwe alive (roofs, hearth smoke, walking residents)
        const u = smoothstep(15.0, 22.0, t);
        lerpVec3(_camPos, [14.0, 12.8, 26.0], [-14.0, 16.5, 31.5], u);
        lerpVec3(_camTarget, [0.5, 3.8, 1.0], [-1.0, 3.4, 2.0], u);
      } else {
        // Shot 1D (22-30s): Breathtaking aerial reveal of Great Zimbabwe at full medieval scale
        const u = smoothstep(22.0, 30.0, t);
        lerpVec3(_camPos, [-14.0, 16.5, 31.5], [-26.0, 27.0, 41.0], u);
        lerpVec3(_camTarget, [-1.0, 3.4, 2.0], [-1.5, 4.6, -7.5], u);
        camera.fov = THREE.MathUtils.lerp(40, 43, u);
      }

      animateCityActors(globalTimeSec, medievalMix, waveRadius, 1.0, false, false, camera);
    }

    // =========================================================================
    // SEQUENCE 02 (00:30–01:00) — THE BIRTH OF A GREAT CIVILISATION
    // Multi-generation progression: early farming/cattle -> Hill terraces -> expanding enclosures
    // =========================================================================
    else if (seq === 1) {
      world.earlySettlementGroup.visible = true;
      world.terrainUniforms.uMedievalMix.value = 1.0;

      // Chronological architectural emergence across generations (not all at once!)
      const hillGrowth = smoothstep(0.18, 0.58, p);
      const valleyGrowth = smoothstep(0.36, 0.78, p);
      const greatEncGrowth = smoothstep(0.46, 0.92, p);

      world.hillComplexGroup.scale.set(1, Math.max(0.28, hillGrowth), 1);
      world.valleyWallsGroup.visible = valleyGrowth > 0.04;
      world.valleyWallsGroup.scale.set(1, Math.max(0.06, valleyGrowth), 1);
      world.greatEnclosureGroup.visible = greatEncGrowth > 0.04;
      world.greatEnclosureGroup.scale.set(1, Math.max(0.05, greatEncGrowth), 1);

      // Fresh morning light maturing into warm midday African sunlight
      _skyColor.setHex(0x88b9dc);
      _fogColor.setHex(0xc4d0d4);
      lights.key.color.setHex(0xffe8bf);
      lights.key.intensity = 2.75;
      lights.key.position.set(48, 30 + p * 12, 24);

      if (t < 11.0) {
        // Early farming & grazing valley homesteads
        const u = smoothstep(0, 11.0, t);
        lerpVec3(_camPos, [-34.0, 9.5, -4.0], [-25.0, 12.0, -18.0], u);
        lerpVec3(_camTarget, [-18.0, 2.0, -15.0], [-6.0, 7.5, -34.0], u);
      } else if (t < 21.0) {
        // Rising stone terraces on the Hill Complex & expanding Valley settlement
        const u = smoothstep(11.0, 21.0, t);
        lerpVec3(_camPos, [-25.0, 12.0, -18.0], [-18.0, 18.0, 18.0], u);
        lerpVec3(_camTarget, [-6.0, 7.5, -34.0], [-2.0, 4.5, -10.0], u);
      } else {
        // Monumental Great Enclosure & wider medieval city established across the basin
        const u = smoothstep(21.0, 30.0, t);
        lerpVec3(_camPos, [-18.0, 18.0, 18.0], [22.0, 23.0, 34.0], u);
        lerpVec3(_camTarget, [-2.0, 4.5, -10.0], [0.0, 4.0, -4.0], u);
      }

      animateCityActors(globalTimeSec, 1.0, 0, p, false, false, camera);
    }

    // =========================================================================
    // SEQUENCE 03 (01:00–01:30) — THE ARCHITECTURE THAT DEFIED TIME
    // SIGNATURE MOMENT: Dry-stone builders -> Parallel Passage glide -> Conical Tower -> Aerial plan
    // =========================================================================
    else if (seq === 2) {
      world.constructionCrewGroup.visible = true;
      world.terrainUniforms.uMedievalMix.value = 1.0;

      // Crisp architectural raking light that carves deep shadows into every dry-stone joint
      _skyColor.setHex(0x7caad2);
      _fogColor.setHex(0xc6c9c8);
      lights.key.color.setHex(0xffe7bd);
      lights.key.intensity = 2.95;
      lights.key.position.set(44, 24, 28);

      if (t < 9.5) {
        // Shot 3A (0-9.5s): Wide-medium dry-stone masonry construction without mortar against Great Enclosure
        const u = smoothstep(0, 9.5, t);
        lerpVec3(_camPos, [-11.0, 4.1, 20.6], [-18.4, 4.3, 19.8], u);
        lerpVec3(_camTarget, [-15.2, 1.7, 12.6], [-15.0, 1.8, 12.5], u);
        camera.fov = 38;
      } else if (t < 18.5) {
        // Shot 3B (9.5-18.5s): Dramatic low-angle glide INSIDE the curving Parallel Passage!
        const u = smoothstep(9.5, 18.5, t);
        const angle = THREE.MathUtils.lerp(-0.18, 0.92, u);
        const lookAngle = angle + 0.34;
        const passagePt = (a: number): [number, number, number] => {
          const rMod = 1.0 + 0.055 * Math.cos(a - 0.6) - 0.03 * Math.sin(a * 2.0);
          const x = Math.cos(a) * 16.4 * 0.892 * rMod;
          const z = 4.0 + Math.sin(a) * 13.4 * 0.892 * rMod;
          return [x, greatZimbabweHeightAt(x, z) + 2.35, z];
        };
        const pNow = passagePt(angle);
        const pLook = passagePt(lookAngle);
        _camPos.set(pNow[0], pNow[1], pNow[2]);
        _camTarget.set(pLook[0], pLook[1] + 0.45, pLook[2]);
        camera.fov = 44;
      } else if (t < 24.5) {
        // Shot 3C (18.5-24.5s): Hero courtyard view capturing the full monumental Conical Tower & chevron wall with zero obstruction!
        const u = smoothstep(18.5, 24.5, t);
        lerpVec3(_camPos, [2.0, 2.8, 2.8], [0.2, 5.4, 5.2], u);
        lerpVec3(_camTarget, [7.4, 3.4, 11.2], [7.4, 4.0, 11.2], u);
        camera.fov = 40;
      } else {
        // Shot 3D (24.5-30s): Grand aerial architectural overview showing Great Enclosure + Hill Complex geometry
        const u = smoothstep(24.5, 30.0, t);
        lerpVec3(_camPos, [26.0, 26.0, 24.0], [10.0, 34.0, 32.0], u);
        lerpVec3(_camTarget, [0.5, 2.5, 3.0], [-1.0, 3.0, -6.0], u);
        camera.fov = 42;
      }

      animateCityActors(globalTimeSec, 1.0, 0, 1.0, t < 10.5, false, camera);
    }

    // =========================================================================
    // SEQUENCE 04 (01:30–02:00) — LIFE INSIDE THE CITY
    // Human-scale tracking shot walking through bustling Valley Market, hearths & artisans
    // =========================================================================
    else if (seq === 3) {
      world.earlySettlementGroup.visible = true;
      world.terrainUniforms.uMedievalMix.value = 1.0;

      // Warm, vibrant mid-afternoon African sunlight
      _skyColor.setHex(0x84b5dc);
      _fogColor.setHex(0xd4c7b0);
      lights.key.color.setHex(0xffe6ba);
      lights.key.intensity = 2.85;
      lights.key.position.set(36, 32, 42);

      if (t < 11.0) {
        // Elevated crane tracking shot sweeping across the vibrant valley market plaza, huts, traders & Great Enclosure
        const u = smoothstep(0, 11.0, t);
        lerpVec3(_camPos, [-20.5, 6.8, 30.0], [-6.5, 6.2, 31.2], u);
        lerpVec3(_camTarget, [-6.0, 2.0, 17.5], [0.5, 2.4, 16.0], u);
        camera.fov = 42;
      } else if (t < 21.0) {
        // Gliding past cooking hearths, artisans, traders & thatched dhaka compounds
        const u = smoothstep(11.0, 21.0, t);
        lerpVec3(_camPos, [-6.5, 6.2, 31.2], [10.5, 7.0, 30.0], u);
        lerpVec3(_camTarget, [0.5, 2.4, 16.0], [1.5, 2.8, 13.5], u);
        camera.fov = 41;
      } else {
        // Rising smoothly above the bustling city plaza revealing its full social scale
        const u = smoothstep(21.0, 30.0, t);
        lerpVec3(_camPos, [10.5, 7.0, 30.0], [18.5, 14.2, 32.5], u);
        lerpVec3(_camTarget, [1.5, 2.8, 13.5], [-2.0, 3.2, 8.0], u);
        camera.fov = 41;
      }

      animateCityActors(globalTimeSec, 1.0, 0, 1.0, false, false, camera);
    }

    // =========================================================================
    // SEQUENCE 05 (02:00–02:30) — GOLD, TRADE AND INTERNATIONAL CONNECTIONS
    // First half (0-13.5s): Goldsmith furnace, gold ingots, ivory & imported celadon
    // Second half (13.5-30s): 3D Southeastern Africa & Indian Ocean Trade Relief Map + Dhows
    // =========================================================================
    else if (seq === 4) {
      if (t < 13.5) {
        // Shot 5A: Warm goldsmith & trade courtyard close-up
        world.goldsmithCourtyardGroup.visible = true;
        world.terrainUniforms.uMedievalMix.value = 1.0;

        const flicker = 0.88 + 0.12 * Math.sin(globalTimeSec * 9.5) * Math.cos(globalTimeSec * 6.3);
        world.forgeGlowLight.intensity = 3.8 * flicker;
        world.forgeEmbersMat.emissiveIntensity = 2.0 + 0.5 * flicker;

        _skyColor.setHex(0x88a8c4);
        _fogColor.setHex(0xcab69c);
        lights.key.color.setHex(0xffdfa6);
        lights.key.intensity = 2.55;
        lights.key.position.set(28, 26, 36);

        const u = smoothstep(0, 13.5, t);
        lerpVec3(_camPos, [9.6, 2.95, 23.2], [14.0, 2.85, 23.6], u);
        lerpVec3(_camTarget, [12.3, 0.95, 19.0], [13.2, 0.8, 19.5], u);
        camera.fov = 37;

        animateCityActors(globalTimeSec, 1.0, 0, 1.0, false, false, camera);
      } else {
        // Shot 5B: 3D Southeastern Africa & Indian Ocean Relief Map with pulsing gold routes & sailing dhows
        world.cityStage.visible = false;
        world.mapStage.visible = true;

        _skyColor.setHex(0x0c2032);
        _fogColor.setHex(0x0c2032);
        lights.key.color.setHex(0xffe8c2);
        lights.key.intensity = 2.6;
        lights.key.position.set(24, 34, 20);
        lights.fill.color.setHex(0x7ab4d8);
        lights.fill.intensity = 0.9;
        lights.hemi.color.setHex(0x88bce0);
        lights.hemi.groundColor.setHex(0x283440);
        lights.hemi.intensity = 0.85;

        const u = smoothstep(13.5, 30.0, t);
        lerpVec3(_camPos, [-3.0, 21.5, 19.5], [10.0, 24.5, 14.5], u);
        lerpVec3(_camTarget, [0.5, 1.2, 0.5], [6.5, 0.8, -5.0], u);
        camera.fov = 40;

        animateMapStage(globalTimeSec, u, 0.0);
      }
    }

    // =========================================================================
    // SEQUENCE 06 (02:30–03:00) — POWER, CULTURE AND THE PEOPLE
    // SIGNATURE MOMENT: Hill Complex in golden hour -> Macro reverent reveal of the ZIMBABWE BIRD!
    // =========================================================================
    else if (seq === 5) {
      if (t < 10.5) {
        // Shot 6A: Sweeping golden-hour reveal of the boulder-crowned Hill Complex & courtyard gathering
        world.terrainUniforms.uMedievalMix.value = 1.0;
        _skyColor.setHex(0x7aa0c6);
        _fogColor.setHex(0xd4b692);
        lights.key.color.setHex(0xffd494);
        lights.key.intensity = 2.9;
        lights.key.position.set(48, 20, 16);

        const u = smoothstep(0, 10.5, t);
        lerpVec3(_camPos, [-19.0, 13.5, -16.0], [-7.5, 17.8, -24.5], u);
        lerpVec3(_camTarget, [-4.0, 13.5, -39.0], [-3.5, 14.5, -38.5], u);
        camera.fov = 38;

        animateCityActors(globalTimeSec, 1.0, 0, 1.0, false, false, camera);
      } else {
        // Shot 6B (10.5-30s): THE ZIMBABWE BIRD — Dignified, museum-grade chiaroscuro cinematography
        world.cityStage.visible = false;
        world.birdStage.visible = true;

        _skyColor.setHex(0x273b54);
        _fogColor.setHex(0x3a3532);
        lights.key.color.setHex(0xffd796);
        lights.key.intensity = 3.35;
        lights.key.position.set(14, 11, 10);
        lights.fill.color.setHex(0x7ca6ce);
        lights.fill.intensity = 0.65;
        lights.fill.position.set(-12, 8, 8);
        lights.rim.color.setHex(0xffe2a8);
        lights.rim.intensity = 1.45;
        lights.rim.position.set(-7, 9, -11);
        lights.hemi.color.setHex(0x9ab0ca);
        lights.hemi.groundColor.setHex(0x523e28);
        lights.hemi.intensity = 0.68;

        // Gentle floating sunlit dust motes
        world.birdDustPoints.rotation.y = globalTimeSec * 0.04;
        world.birdDustPoints.position.y = Math.sin(globalTimeSec * 0.35) * 0.14;

        if (t < 17.5) {
          // Rising reverently from carved crocodile relief & chevron collar up to full perched Zimbabwe Bird
          const u = smoothstep(10.5, 17.5, t);
          lerpVec3(_camPos, [-1.85, 2.2, 3.65], [1.25, 3.15, 3.15], u);
          lerpVec3(_camTarget, [0.0, 2.2, 0.0], [0.0, 2.98, 0.0], u);
          camera.fov = 34;
        } else if (t < 24.5) {
          // Hero 3/4 sculptural orbit catching raking light across eagle head, hooked beak, folded wings & chevron collar
          const u = smoothstep(17.5, 24.5, t);
          const ang = THREE.MathUtils.lerp(0.38, -0.56, u);
          _camPos.set(Math.sin(ang) * 3.15, THREE.MathUtils.lerp(3.15, 3.08, u), Math.cos(ang) * 3.15);
          _camTarget.set(0.0, 2.98, 0.0);
          camera.fov = 33;
        } else {
          // Graceful pull-back revealing full monolith, companion bird, soapstone bowl & dry-stone sanctuary
          const u = smoothstep(24.5, 30.0, t);
          lerpVec3(_camPos, [-1.68, 3.08, 2.68], [-3.05, 2.95, 5.65], u);
          lerpVec3(_camTarget, [0.0, 2.98, 0.0], [0.1, 2.25, -0.35], u);
          camera.fov = THREE.MathUtils.lerp(33, 39, u);
        }
      }
    }

    // =========================================================================
    // SEQUENCE 07 (03:00–03:30) — THE TRANSFORMATION OF GREAT ZIMBABWE
    // Nuanced amber afternoon over quieter city -> Regional shift toward Mutapa & Khami
    // =========================================================================
    else if (seq === 6) {
      if (t < 15.5) {
        const u = smoothstep(0, 15.5, t);
        world.terrainUniforms.uMedievalMix.value = THREE.MathUtils.lerp(0.85, 0.45, u);
        world.terrainUniforms.uDryness.value = THREE.MathUtils.lerp(0.25, 0.82, u);

        // Poignant late-afternoon amber sunlight (never destructive fire/smoke!)
        _skyColor.setHex(0x8a9eb6);
        _fogColor.setHex(0xd4b28a);
        lights.key.color.setHex(0xffc882);
        lights.key.intensity = 2.65;
        lights.key.position.set(52, 16, 22);
        lights.hemi.groundColor.setHex(0x7a5c3a);

        lerpVec3(_camPos, [22.0, 13.0, 26.0], [-14.0, 19.5, 28.0], u);
        lerpVec3(_camTarget, [1.5, 3.5, 4.0], [-2.5, 4.5, -8.0], u);
        camera.fov = 40;

        animateCityActors(globalTimeSec, THREE.MathUtils.lerp(0.75, 0.35, u), 0, 1.0, false, false, camera);
      } else {
        // Regional Southern African plateau map showing gradual political/economic shift to Mutapa & Khami
        world.cityStage.visible = false;
        world.mapStage.visible = true;

        _skyColor.setHex(0x101c28);
        _fogColor.setHex(0x101c28);
        lights.key.color.setHex(0xffd8a4);
        lights.key.intensity = 2.45;
        lights.key.position.set(22, 30, 18);

        const u = smoothstep(15.5, 30.0, t);
        lerpVec3(_camPos, [-2.0, 20.5, 19.5], [-8.5, 22.0, 17.5], u);
        lerpVec3(_camTarget, [-4.2, 2.0, 2.0], [-6.2, 2.2, 1.4], u);
        camera.fov = 40;

        animateMapStage(globalTimeSec, 0.4, smoothstep(16.0, 22.0, t));
      }
    }

    // =========================================================================
    // SEQUENCE 08 (03:30–04:00) — A LEGACY WRITTEN IN STONE
    // Present-day Great Zimbabwe with archaeologists -> Dignified Zimbabwe Bird echo ->
    // Soaring final golden-hour aerial & clean sky framing for the 3-line title card!
    // =========================================================================
    else {
      if (t < 10.5) {
        // Shot 8A: Present-day Great Zimbabwe with field archaeologists & visitors
        world.modernVisitorsGroup.visible = true;
        world.terrainUniforms.uMedievalMix.value = 0.0;
        world.terrainUniforms.uDryness.value = 0.15;

        _skyColor.setHex(0x7ca6ce);
        _fogColor.setHex(0xd2bfa4);
        lights.key.color.setHex(0xffdba2);
        lights.key.intensity = 2.8;
        lights.key.position.set(46, 22, 26);

        const u = smoothstep(0, 10.5, t);
        lerpVec3(_camPos, [22.0, 4.4, 21.5], [14.5, 6.8, 23.5], u);
        lerpVec3(_camTarget, [11.5, 2.4, 14.0], [3.5, 3.6, 8.0], u);
        camera.fov = 38;

        animateCityActors(globalTimeSec, 0.0, 0, 1.0, false, true, camera);
      } else if (t < 16.5) {
        // Shot 8B: Dignified closing echo of the soapstone Zimbabwe Bird
        world.cityStage.visible = false;
        world.birdStage.visible = true;

        _skyColor.setHex(0x283c56);
        _fogColor.setHex(0x3a3532);
        lights.key.color.setHex(0xffd28c);
        lights.key.intensity = 3.3;
        lights.key.position.set(13, 10, 10);
        lights.rim.color.setHex(0xffe2a8);
        lights.rim.intensity = 1.4;

        world.birdDustPoints.rotation.y = globalTimeSec * 0.04;
        const u = smoothstep(10.5, 16.5, t);
        lerpVec3(_camPos, [1.65, 3.12, 2.95], [-1.35, 3.05, 3.25], u);
        lerpVec3(_camTarget, [0.0, 2.95, 0.0], [0.0, 2.9, 0.0], u);
        camera.fov = 34;
      } else {
        // Shot 8C (16.5-30s): Luminous historical memory-bridge -> timeless enduring stone aerial
        // Deepens dusk twilight sky & pitches slightly up so all 3 lines of the final title pop effortlessly!
        const u = smoothstep(16.5, 30.0, t);
        const memoryPulse = smoothstep(17.5, 19.5, t) * (1 - smoothstep(20.5, 23.0, t));
        world.terrainUniforms.uMedievalMix.value = memoryPulse * 0.85;
        world.terrainUniforms.uWaveRadius.value = memoryPulse > 0.05 ? 65.0 : 0.0;
        world.modernVisitorsGroup.visible = memoryPulse < 0.25;

        _skyColor.lerpColors(new THREE.Color(0x365278), new THREE.Color(0x182942), smoothstep(20.5, 28.5, t));
        _fogColor.lerpColors(new THREE.Color(0xb6906c), new THREE.Color(0x524542), smoothstep(20.5, 28.5, t));
        lights.key.color.setHex(0xffc678);
        lights.key.intensity = 2.85;
        lights.key.position.set(52, 16, 26);

        lerpVec3(_camPos, [-20.0, 17.5, 33.0], [16.0, 20.5, 44.0], u);
        // Anchors Great Zimbabwe in the lower half beneath clean deep-twilight sky for all 3 lines of the title card
        lerpVec3(_camTarget, [-1.0, 4.2, -2.0], [-1.5, 15.6, -10.0], u);
        camera.fov = THREE.MathUtils.lerp(40, 43, u);

        animateCityActors(globalTimeSec, memoryPulse * 0.85, memoryPulse > 0.05 ? 65 : 0, 1.0, false, memoryPulse < 0.25, camera);
      }
    }

    // Apply atmospheric sky dome, horizon fog & camera update
    scene.background = _skyColor;
    if (!scene.fog || !(scene.fog instanceof THREE.FogExp2)) {
      scene.fog = new THREE.FogExp2(_fogColor.getHex(), world.mapStage.visible ? 0.003 : 0.0038);
    } else {
      scene.fog.color.copy(_fogColor);
      scene.fog.density = world.mapStage.visible ? 0.003 : world.birdStage.visible ? 0.011 : 0.0038;
    }

    _tmpVec.copy(lights.key.position).normalize();
    world.terrainUniforms.uSunDir.value.copy(_tmpVec);
    world.mapUniforms.uSunDir.value.copy(_tmpVec);
    world.skyUniforms.uSunDir.value.copy(_tmpVec);
    world.skyUniforms.uZenithColor.value.copy(_skyColor);
    world.skyUniforms.uHorizonColor.value.copy(_fogColor);
    world.skyUniforms.uSunColor.value.copy(lights.key.color);
    world.skyUniforms.uTime.value = globalTimeSec;

    camera.position.copy(_camPos);
    camera.lookAt(_camTarget);
    camera.updateProjectionMatrix();
  };

  return {
    group: world.root,
    update,
  };
}
