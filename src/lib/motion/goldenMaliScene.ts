import * as THREE from 'three';
import {
  buildGoldenMaliWorld,
  type AnimatedActor,
  type AnimatedCamel,
  type GoldenMaliWorldBundle,
  type TrackFn,
} from './goldenMaliAssets';

export const GOLDEN_MALI_SEQUENCE_COUNT = 8;
export const GOLDEN_MALI_SEQUENCE_DURATION_SEC = 30.0;
export const GOLDEN_MALI_TOTAL_DURATION_MS = 240_000;

export interface GoldenMaliLights {
  key: THREE.DirectionalLight;
  fill: THREE.DirectionalLight;
  rim: THREE.DirectionalLight;
  hemi: THREE.HemisphereLight;
}

export interface GoldenMaliSceneHandle {
  group: THREE.Group;
  update: (
    sequenceIndex: number,
    localTimeSec: number,
    globalTimeSec: number,
    camera: THREE.PerspectiveCamera,
    scene: THREE.Scene,
    lights: GoldenMaliLights,
  ) => void;
}

// Pre-allocated zero-GC scratch vectors
const _camPos = new THREE.Vector3();
const _camTarget = new THREE.Vector3();
const _tmpVec = new THREE.Vector3();
const _fogColor = new THREE.Color();

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function smoothstep(e0: number, e1: number, x: number): number {
  const t = clamp01((x - e0) / Math.max(1e-5, e1 - e0));
  return t * t * (3 - 2 * t);
}

function lerp3(
  out: THREE.Vector3,
  a: readonly [number, number, number],
  b: readonly [number, number, number],
  t: number,
): void {
  out.set(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t);
}

function animateActors(actors: AnimatedActor[], globalTimeSec: number): void {
  for (let i = 0; i < actors.length; i++) {
    const a = actors[i];
    const cyc = globalTimeSec * (2.6 + a.walkSpeed) + a.phase;
    if (a.axis === 'idle') {
      // Gentle conversational gesture & breathing sway
      a.leftArm.rotation.x = Math.sin(cyc * 0.45) * 0.16;
      a.rightArm.rotation.x = -Math.sin(cyc * 0.45 + 0.8) * 0.2;
      a.leftLeg.rotation.x = 0;
      a.rightLeg.rotation.x = 0;
    } else {
      const stride = Math.sin(cyc) * 0.42;
      a.leftLeg.rotation.x = stride;
      a.rightLeg.rotation.x = -stride;
      a.leftArm.rotation.x = -stride * 0.72;
      a.rightArm.rotation.x = stride * 0.72;

      if (a.walkRadius > 0) {
        const travel = Math.sin(globalTimeSec * a.walkSpeed * 0.55 + a.phase);
        const dir = Math.cos(globalTimeSec * a.walkSpeed * 0.55 + a.phase) >= 0 ? 1 : -1;
        if (a.axis === 'x') {
          a.group.position.x = a.baseX + travel * a.walkRadius;
          a.group.rotation.y = dir > 0 ? Math.PI / 2 : -Math.PI / 2;
        } else {
          a.group.position.z = a.baseZ + travel * a.walkRadius;
          a.group.rotation.y = dir > 0 ? 0 : Math.PI;
        }
      }
    }
  }
}

function animateCamels(camels: AnimatedCamel[], globalTimeSec: number, walking: boolean): void {
  for (let i = 0; i < camels.length; i++) {
    const c = camels[i];
    const cyc = globalTimeSec * 2.4 + c.phase;
    const amp = walking ? 0.34 : 0.04;
    c.legs[0].rotation.x = Math.sin(cyc) * amp;
    c.legs[1].rotation.x = -Math.sin(cyc) * amp;
    c.legs[2].rotation.x = -Math.sin(cyc + 0.4) * amp;
    c.legs[3].rotation.x = Math.sin(cyc + 0.4) * amp;
    c.headGroup.rotation.x = Math.sin(cyc * 0.5) * 0.08;
    c.group.position.y = 0.05 + (walking ? Math.abs(Math.sin(cyc)) * 0.05 : 0);
  }
}

export function createGoldenMaliScene(track: TrackFn): GoldenMaliSceneHandle {
  const world: GoldenMaliWorldBundle = buildGoldenMaliWorld(track);

  const setWarmSahelSky = (
    topHex: number,
    horizonHex: number,
    bottomHex: number,
    fogHex: number,
    fogDensity: number,
    scene: THREE.Scene,
  ) => {
    world.skyDome.visible = true;
    world.skyMat.uniforms.uTopColor.value.setHex(topHex);
    world.skyMat.uniforms.uHorizonColor.value.setHex(horizonHex);
    world.skyMat.uniforms.uBottomColor.value.setHex(bottomHex);
    _fogColor.setHex(fogHex);
    scene.background = _fogColor.clone();
    scene.fog = new THREE.FogExp2(fogHex, fogDensity);
  };

  const setStudioOrInteriorBackdrop = (bgHex: number, fogDensity: number, scene: THREE.Scene) => {
    world.skyDome.visible = false;
    _fogColor.setHex(bgHex);
    scene.background = _fogColor.clone();
    scene.fog = new THREE.FogExp2(bgHex, fogDensity);
  };

  const update: GoldenMaliSceneHandle['update'] = (
    sequenceIndex,
    localTimeSec,
    globalTimeSec,
    camera,
    scene,
    lights,
  ) => {
    const seq = Math.max(0, Math.min(GOLDEN_MALI_SEQUENCE_COUNT - 1, Math.floor(sequenceIndex)));
    const t = Math.max(0, Math.min(GOLDEN_MALI_SEQUENCE_DURATION_SEC, localTimeSec));

    // Toggle only the active stage(s) per sequence for crisp lighting and high FPS
    world.metropolis.group.visible = false;
    world.sahara.group.visible = false;
    world.goldWorkshop.group.visible = false;
    world.timbuktu.group.visible = false;
    world.historicalMap.group.visible = false;

    // Gentle Niger River water drift & atmospheric dust float
    if (world.metropolis.riverMat.bumpMap) {
      world.metropolis.riverMat.bumpMap.offset.set(globalTimeSec * 0.015, globalTimeSec * 0.025);
    }

    // =========================================================================
    // SEQUENCE 01 (00:00–00:30): THE EMPIRE OF GOLD — MOMENT 01 METROPOLIS & SAHARA
    // =========================================================================
    if (seq === 0) {
      if (t < 15.5) {
        // Shot 1A (0–8s): Sweeping golden-hour aerial over the winding Niger River approaching the Sudano-Sahelian metropolis
        // Shot 1B (8–15.5s): Descending into the inhabited Grand Market Plaza & monumental earthen Great Mosque
        world.metropolis.group.visible = true;
        setWarmSahelSky(0x2d6496, 0xebc48c, 0xa87c4e, 0xe2bc86, 0.0055, scene);

        lights.key.color.setHex(0xffe1b0);
        lights.key.intensity = 2.65;
        lights.key.position.set(42, 34, 28);
        lights.fill.color.setHex(0x88b4dc);
        lights.fill.intensity = 0.85;
        lights.rim.color.setHex(0xffcb84);
        lights.rim.intensity = 0.72;
        lights.hemi.color.setHex(0x9bc4e6);
        lights.hemi.groundColor.setHex(0x8e643c);
        lights.hemi.intensity = 0.95;

        animateActors(world.metropolis.actors, globalTimeSec);
        animateCamels(world.metropolis.cityCamels, globalTimeSec, false);
        for (const p of world.metropolis.pirogues) {
          const nz = ((p.baseZ + globalTimeSec * p.speed + 48) % 96) - 48;
          p.group.position.z = nz;
          p.group.position.x = -24 + Math.sin(nz * 0.035) * 9.5 + (p.phase % 2 > 1 ? 2.1 : -2.1);
          p.group.position.y = -0.56 + Math.sin(globalTimeSec * 1.8 + p.phase) * 0.03;
        }
        world.metropolis.dustParticles.position.x = Math.sin(globalTimeSec * 0.2) * 1.2;

        if (t < 8.0) {
          const u = smoothstep(0, 8.0, t);
          lerp3(_camPos, [-34, 23.5, 44], [-4, 14.5, 31], u);
          lerp3(_camTarget, [4, 2.2, -4], [11.5, 3.6, -6], u);
          camera.fov = 44;
        } else {
          const u = smoothstep(8.0, 15.5, t);
          // Inside open market plaza (clear of southern roofs) gliding toward the monumental Great Mosque with full spire headroom!
          lerp3(_camPos, [11.6, 6.2, 18.0], [13.4, 5.1, 13.8], u);
          lerp3(_camTarget, [12.2, 4.9, -8.5], [12.2, 5.6, -9.8], u);
          camera.fov = 48;
        }
      } else if (t < 23.2) {
        // Shot 1C (15.5–23.2s): Cinematic transition to Saharan gold-and-salt caravan crossing warm golden dunes!
        world.sahara.group.visible = true;
        world.sahara.royalAudienceGroup.visible = false;
        world.sahara.cairoHorizonGroup.visible = false;
        setWarmSahelSky(0x285d90, 0xf0c280, 0xb8844c, 0xe8bc7e, 0.0065, scene);

        lights.key.color.setHex(0xffdda6);
        lights.key.intensity = 2.75;
        lights.key.position.set(36, -4, 28);
        lights.fill.color.setHex(0x88b0d8);
        lights.fill.intensity = 0.8;
        lights.rim.color.setHex(0xffc978);
        lights.rim.intensity = 0.8;
        lights.hemi.color.setHex(0xa8c8e4);
        lights.hemi.groundColor.setHex(0xa47442);
        lights.hemi.intensity = 0.92;

        const u = smoothstep(15.5, 23.2, t);
        world.sahara.caravanRoot.position.x = -6 + u * 8.5;
        animateCamels(world.sahara.caravanCamels, globalTimeSec, true);
        animateActors(world.sahara.caravanWalkers, globalTimeSec);
        world.sahara.sandDrift.position.x = (globalTimeSec * 1.4) % 10;

        lerp3(_camPos, [10.5, -24.2, 13.5], [17.5, -23.6, 10.2], u);
        lerp3(_camTarget, [0.5, -26.2, 0], [5.5, -26.0, 0], u);
        camera.fov = 40;
      } else {
        // Shot 1D (23.2–30.0s): Majestic closing aerial sweep of the reconstructed medieval West African metropolis!
        world.metropolis.group.visible = true;
        setWarmSahelSky(0x265686, 0xf0be7e, 0xa87444, 0xe6b87c, 0.0052, scene);

        lights.key.color.setHex(0xffd698);
        lights.key.intensity = 2.7;
        lights.key.position.set(45, 26, 22);
        lights.fill.color.setHex(0x88b2d8);
        lights.fill.intensity = 0.82;
        lights.rim.color.setHex(0xffbe6a);
        lights.rim.intensity = 0.78;
        lights.hemi.color.setHex(0xa4c6e2);
        lights.hemi.groundColor.setHex(0x8c5e38);
        lights.hemi.intensity = 0.92;

        animateActors(world.metropolis.actors, globalTimeSec);
        animateCamels(world.metropolis.cityCamels, globalTimeSec, false);

        const u = smoothstep(23.2, 30.0, t);
        lerp3(_camPos, [32, 17.5, 27], [18, 22.5, 36], u);
        lerp3(_camTarget, [9.5, 3.0, -4.5], [8.5, 2.8, -5.5], u);
        camera.fov = 43;
      }
    }

    // =========================================================================
    // SEQUENCE 02 (00:30–01:00): THE RISE OF MALI (MANDÉ COUNCIL + EXPANSION MAP)
    // =========================================================================
    else if (seq === 1) {
      if (t < 15.0) {
        // Shot 2A: Medieval Mandé settlement & baobab oral-tradition council (Sundiata Keita assembly)
        world.metropolis.group.visible = true;
        setWarmSahelSky(0x326a9c, 0xecd09e, 0xa88254, 0xe4c694, 0.006, scene);

        lights.key.color.setHex(0xffe4b6);
        lights.key.intensity = 2.55;
        lights.key.position.set(-18, 26, 18);
        lights.fill.color.setHex(0x8cb8dc);
        lights.fill.intensity = 0.88;
        lights.rim.color.setHex(0xffcc80);
        lights.rim.intensity = 0.7;
        lights.hemi.color.setHex(0xa8cce8);
        lights.hemi.groundColor.setHex(0x8a643c);
        lights.hemi.intensity = 0.95;

        const u = smoothstep(0, 15.0, t);
        lerp3(_camPos, [-33.5, 5.2, 2.8], [-37.2, 3.8, -0.4], u);
        lerp3(_camTarget, [-42.5, 2.1, -10.5], [-42.5, 1.9, -10.5], u);
        camera.fov = 42;
      } else {
        // Shot 2B: Animated 3D West African Historical Relief Map — organic 13th-century Mandé emergence from Upper Niger
        world.historicalMap.group.visible = true;
        world.historicalMap.goldRoutesGroup.visible = false;
        world.historicalMap.saltRoutesGroup.visible = false;
        world.historicalMap.songhaiExpansionAura.visible = false;
        world.historicalMap.songhaiLabel.visible = false;
        world.historicalMap.maliCoreLabel.visible = false;
        for (const b of world.historicalMap.caravanBeacons) b.mesh.visible = false;
        setStudioOrInteriorBackdrop(0x0b121c, 0.008, scene);

        lights.key.color.setHex(0xffe4b8);
        lights.key.intensity = 2.15;
        lights.key.position.set(12, -92, 16);
        lights.fill.color.setHex(0x8cb6de);
        lights.fill.intensity = 0.9;
        lights.rim.color.setHex(0xf4c46a);
        lights.rim.intensity = 0.65;
        lights.hemi.color.setHex(0xb8cee4);
        lights.hemi.groundColor.setHex(0x283242);
        lights.hemi.intensity = 0.95;

        const u = smoothstep(15.0, 29.0, t);
        world.historicalMap.maliExpansionAura.visible = true;
        const grow = 0.32 + u * 0.98;
        world.historicalMap.maliExpansionAura.scale.set(1.28 * grow, 1, 0.72 * grow);
        (world.historicalMap.maliExpansionAura.material as THREE.MeshBasicMaterial).opacity = 0.25 + u * 0.2;

        lerp3(_camPos, [-6.5, -96.5, 13.8], [-1.8, -94.2, 16.5], u);
        lerp3(_camTarget, [-4.2, -111.5, 0.4], [-2.5, -111.5, -0.6], u);
        camera.fov = 40;
      }
    }

    // =========================================================================
    // SEQUENCE 03 (01:00–01:30): THE KINGDOM OF GOLD — MOMENT 03 GOLD/SALT TRADE
    // =========================================================================
    else if (seq === 2) {
      if (t < 14.2) {
        // Shot 3A: Alluvial gold craft, brass scales, copper ingots & Saharan rock-salt exchange courtyard
        world.goldWorkshop.group.visible = true;
        setStudioOrInteriorBackdrop(0x22160d, 0.015, scene);

        lights.key.color.setHex(0xffe6b8);
        lights.key.intensity = 3.1;
        lights.key.position.set(8, -42, 16);
        lights.fill.color.setHex(0xd4b284);
        lights.fill.intensity = 1.25;
        lights.rim.color.setHex(0xffc978);
        lights.rim.intensity = 1.1;
        lights.hemi.color.setHex(0xf2d4a4);
        lights.hemi.groundColor.setHex(0x78502c);
        lights.hemi.intensity = 1.2;

        const u = smoothstep(0, 14.2, t);
        // Gentle real balance-scale oscillation as gold dust is weighed against brass weights!
        world.goldWorkshop.scaleBeam.rotation.z = Math.sin(globalTimeSec * 1.4) * 0.14 * (1 - u * 0.65);
        world.goldWorkshop.crucibleGlow.intensity = 3.4 + Math.sin(globalTimeSec * 6.5) * 0.45;

        lerp3(_camPos, [-2.4, -53.1, 5.5], [2.2, -53.4, 5.0], u);
        lerp3(_camTarget, [0.0, -54.5, -0.2], [0.2, -54.5, -0.1], u);
        camera.fov = 39;
      } else {
        // Shot 3B: Animated 3D Trans-Saharan Multi-Route Trade Network Map (Gold north, Salt south, Niger River)
        world.historicalMap.group.visible = true;
        world.historicalMap.maliExpansionAura.visible = true;
        world.historicalMap.maliExpansionAura.scale.set(1.28, 1, 0.72);
        (world.historicalMap.maliExpansionAura.material as THREE.MeshBasicMaterial).opacity = 0.3;
        world.historicalMap.songhaiExpansionAura.visible = false;
        world.historicalMap.songhaiLabel.visible = false;
        world.historicalMap.maliCoreLabel.visible = false;
        world.historicalMap.goldRoutesGroup.visible = true;
        world.historicalMap.saltRoutesGroup.visible = true;
        setStudioOrInteriorBackdrop(0x0b121c, 0.008, scene);

        lights.key.color.setHex(0xffe4b8);
        lights.key.intensity = 2.2;
        lights.key.position.set(10, -90, 15);
        lights.fill.color.setHex(0x88b4dc);
        lights.fill.intensity = 0.92;
        lights.rim.color.setHex(0xf4c46a);
        lights.rim.intensity = 0.72;
        lights.hemi.color.setHex(0xb8cee4);
        lights.hemi.groundColor.setHex(0x283242);
        lights.hemi.intensity = 0.95;

        for (const b of world.historicalMap.caravanBeacons) {
          b.mesh.visible = true;
          const prog = (b.offset + globalTimeSec * b.speed) % 1.0;
          b.curve.getPointAt(prog, _tmpVec);
          b.mesh.position.copy(_tmpVec);
          b.mesh.position.y += 0.16;
        }

        const u = smoothstep(14.2, 30.0, t);
        lerp3(_camPos, [-3.0, -93.8, 18.2], [2.4, -93.2, 18.8], u);
        lerp3(_camTarget, [-1.5, -111.5, -1.2], [0.4, -111.5, -1.8], u);
        camera.fov = 41;
      }
    }

    // =========================================================================
    // SEQUENCE 04 (01:30–02:00): MANSA MUSA — MOMENT 02 ROYAL COURT & 1324 HAJJ
    // =========================================================================
    else if (seq === 3) {
      world.sahara.group.visible = true;
      world.sahara.royalAudienceGroup.visible = true;
      world.sahara.cairoHorizonGroup.visible = true;
      setWarmSahelSky(0x275a8e, 0xf2be78, 0xb07842, 0xe8b878, 0.0055, scene);

      lights.key.color.setHex(0xffdda2);
      lights.key.intensity = 2.75;
      lights.key.position.set(28, -4, 34);
      lights.fill.color.setHex(0x88b4dc);
      lights.fill.intensity = 0.85;
      lights.rim.color.setHex(0xffc670);
      lights.rim.intensity = 0.82;
      lights.hemi.color.setHex(0xa8cae6);
      lights.hemi.groundColor.setHex(0x9a6a3c);
      lights.hemi.intensity = 0.94;

      if (t < 11.8) {
        // Shot 4A: Dignified Sudano-Sahelian Royal Audience Courtyard (Mansa Musa under earthen colonnade & state umbrella)
        const u = smoothstep(0, 11.8, t);
        lerp3(_camPos, [-46.2, -24.4, 7.6], [-39.6, -25.1, 6.2], u);
        lerp3(_camTarget, [-42.0, -26.2, -2.0], [-42.0, -26.3, -2.2], u);
        camera.fov = 39;
      } else {
        // Shot 4B: Monumental yet Historically Scaled 1324 Hajj Caravan crossing Saharan Dunes toward Cairo horizon!
        const u = smoothstep(11.8, 30.0, t);
        world.sahara.caravanRoot.position.x = -4 + u * 16.0;
        animateCamels(world.sahara.caravanCamels, globalTimeSec, true);
        animateActors(world.sahara.caravanWalkers, globalTimeSec);
        world.sahara.sandDrift.position.x = (globalTimeSec * 1.5) % 10;

        lerp3(_camPos, [-5.0, -23.6, 13.8], [22.5, -22.2, 16.5], u);
        lerp3(_camTarget, [2.0, -26.2, -0.5], [16.5, -26.0, -3.5], u);
        camera.fov = 42;
      }
    }

    // =========================================================================
    // SEQUENCE 05 (02:00–02:30): TIMBUKTU: CITY OF KNOWLEDGE — MOMENT 04
    // =========================================================================
    else if (seq === 4) {
      world.timbuktu.group.visible = true;
      animateActors(world.timbuktu.scholars, globalTimeSec);

      if (t < 14.5) {
        // Shot 5A: Sunlit Sankore / Djinguereber Earthen Scholarly Courtyard with Master & Students
        world.timbuktu.courtyardSubGroup.visible = true;
        world.timbuktu.manuscriptSubGroup.visible = false;
        setWarmSahelSky(0x2d6494, 0xecd0a0, 0xb08456, 0xe4c492, 0.005, scene);

        lights.key.color.setHex(0xffe6bc);
        lights.key.intensity = 2.55;
        lights.key.position.set(18, -62, 18);
        lights.fill.color.setHex(0x90b8dc);
        lights.fill.intensity = 0.88;
        lights.rim.color.setHex(0xffd088);
        lights.rim.intensity = 0.72;
        lights.hemi.color.setHex(0xa8cce8);
        lights.hemi.groundColor.setHex(0x946a40);
        lights.hemi.intensity = 0.95;

        const u = smoothstep(0, 14.5, t);
        lerp3(_camPos, [-6.8, -80.2, 8.6], [5.8, -80.8, 7.6], u);
        lerp3(_camTarget, [0.0, -82.4, -2.6], [0.0, -82.2, -3.0], u);
        camera.fov = 40;
      } else {
        // Shot 5B: Intimate Macro Timbuktu Manuscript & Calligraphy Study (Reed Qalam, Astronomical Folio, Brass Astrolabe)
        world.timbuktu.courtyardSubGroup.visible = false;
        world.timbuktu.manuscriptSubGroup.visible = true;
        setStudioOrInteriorBackdrop(0x1b120b, 0.018, scene);

        lights.key.color.setHex(0xffdda6);
        lights.key.intensity = 1.95;
        lights.key.position.set(28, -76, 6);
        lights.fill.color.setHex(0x9cb4cc);
        lights.fill.intensity = 0.68;
        lights.rim.color.setHex(0xffc670);
        lights.rim.intensity = 0.72;
        lights.hemi.color.setHex(0xdcb884);
        lights.hemi.groundColor.setHex(0x3a2614);
        lights.hemi.intensity = 0.85;

        const u = smoothstep(14.5, 30.0, t);
        // Subtle calligraphic reed-pen motion gliding across right manuscript page
        world.timbuktu.qalamPen.position.set(
          0.62 + Math.sin(globalTimeSec * 2.2) * 0.24,
          1.39 + Math.abs(Math.sin(globalTimeSec * 4.4)) * 0.04,
          0.08 + Math.cos(globalTimeSec * 1.1) * 0.16,
        );
        world.timbuktu.lanternLight.intensity = 4.6 + Math.sin(globalTimeSec * 5.2) * 0.25;

        lerp3(_camPos, [23.2, -80.0, 3.65], [27.3, -80.6, 3.18], u);
        lerp3(_camTarget, [25.75, -82.65, 0.05], [25.9, -82.65, 0.08], u);
        camera.fov = 39;
      }
    }

    // =========================================================================
    // SEQUENCE 06 (02:30–03:00): A CIVILISATION IN MOTION (EVERYDAY COMMUNITIES)
    // =========================================================================
    else if (seq === 5) {
      world.metropolis.group.visible = true;
      setWarmSahelSky(0x306a9c, 0xf0ce98, 0xaa8052, 0xe6c48e, 0.0052, scene);

      lights.key.color.setHex(0xffe4b4);
      lights.key.intensity = 2.65;
      lights.key.position.set(36, 30, 32);
      lights.fill.color.setHex(0x8cb8de);
      lights.fill.intensity = 0.88;
      lights.rim.color.setHex(0xffcb7e);
      lights.rim.intensity = 0.72;
      lights.hemi.color.setHex(0xa8cce8);
      lights.hemi.groundColor.setHex(0x8e643c);
      lights.hemi.intensity = 0.96;

      animateActors(world.metropolis.actors, globalTimeSec);
      animateCamels(world.metropolis.cityCamels, globalTimeSec, false);
      world.metropolis.hearthGlow.intensity = 2.8 + Math.sin(globalTimeSec * 7.2) * 0.5;
      for (const p of world.metropolis.pirogues) {
        const nz = ((p.baseZ + globalTimeSec * p.speed + 48) % 96) - 48;
        p.group.position.z = nz;
        p.group.position.x = -24 + Math.sin(nz * 0.035) * 9.5 + (p.phase % 2 > 1 ? 2.1 : -2.1);
        p.group.position.y = -0.56 + Math.sin(globalTimeSec * 1.8 + p.phase) * 0.03;
      }

      if (t < 15.0) {
        // Shot 6A: Niger River wooden pirogues, fishermen & riverside communities gliding past the city
        const u = smoothstep(0, 15.0, t);
        lerp3(_camPos, [-34.5, 4.8, 22.0], [-14.5, 5.2, 16.0], u);
        lerp3(_camTarget, [-18.0, 1.2, 4.0], [-10.0, 1.6, 8.0], u);
        camera.fov = 41;
      } else {
        // Shot 6B: Blacksmith forge, indigo dye pits, woven cloth rack & bustling craft lane (clear open plaza angle!)
        const u = smoothstep(15.0, 30.0, t);
        lerp3(_camPos, [-13.4, 3.8, 22.8], [-10.2, 5.2, 24.4], u);
        lerp3(_camTarget, [-6.8, 1.2, 17.8], [3.5, 2.2, 11.5], u);
        camera.fov = 44;
      }
    }

    // =========================================================================
    // SEQUENCE 07 (03:00–03:30): THE TRANSFORMATION OF AN EMPIRE (GRADUAL SHIFT)
    // =========================================================================
    else if (seq === 6) {
      if (t < 11.5) {
        // Shot 7A: Reflective late-afternoon golden-amber aerial across the Sahelian city & shifting routes
        world.metropolis.group.visible = true;
        setWarmSahelSky(0x283e66, 0xdd965c, 0x7c4c2e, 0xd4925c, 0.0062, scene);

        lights.key.color.setHex(0xffb874);
        lights.key.intensity = 2.4;
        lights.key.position.set(-42, 16, 20);
        lights.fill.color.setHex(0x6e8cb4);
        lights.fill.intensity = 0.78;
        lights.rim.color.setHex(0xffaa5c);
        lights.rim.intensity = 0.85;
        lights.hemi.color.setHex(0x9cb4d2);
        lights.hemi.groundColor.setHex(0x6c462c);
        lights.hemi.intensity = 0.85;

        animateActors(world.metropolis.actors, globalTimeSec);
        const u = smoothstep(0, 11.5, t);
        lerp3(_camPos, [28.0, 15.5, 26.0], [36.0, 19.5, 12.0], u);
        lerp3(_camTarget, [11.0, 3.2, -6.5], [8.5, 3.0, -7.5], u);
        camera.fov = 42;
      } else {
        // Shot 7B: Animated 3D Geopolitical Transformation Map — gradual 15th–16th c. Songhai rise from Gao while Mali endures
        world.historicalMap.group.visible = true;
        world.historicalMap.goldRoutesGroup.visible = true;
        world.historicalMap.saltRoutesGroup.visible = false;
        for (const b of world.historicalMap.caravanBeacons) b.mesh.visible = false;
        setStudioOrInteriorBackdrop(0x0b121c, 0.008, scene);

        lights.key.color.setHex(0xffe0b2);
        lights.key.intensity = 2.15;
        lights.key.position.set(10, -90, 16);
        lights.fill.color.setHex(0x88b0d8);
        lights.fill.intensity = 0.88;
        lights.rim.color.setHex(0xe89658);
        lights.rim.intensity = 0.68;
        lights.hemi.color.setHex(0xb2c8e0);
        lights.hemi.groundColor.setHex(0x283242);
        lights.hemi.intensity = 0.92;

        const u = smoothstep(11.5, 29.0, t);
        // Gradual contraction of Mali aura back toward its enduring Manden core + gradual Songhai expansion from Gao!
        world.historicalMap.maliExpansionAura.visible = true;
        const maliScale = 1.0 - u * 0.44;
        world.historicalMap.maliExpansionAura.scale.set(1.28 * maliScale, 1, 0.72 * maliScale);
        world.historicalMap.maliExpansionAura.position.x = -5.2 - u * 1.6;
        (world.historicalMap.maliExpansionAura.material as THREE.MeshBasicMaterial).opacity = 0.36;

        world.historicalMap.songhaiExpansionAura.visible = true;
        const songhaiScale = 0.25 + u * 1.15;
        world.historicalMap.songhaiExpansionAura.scale.set(1.32 * songhaiScale, 1, 0.78 * songhaiScale);
        world.historicalMap.songhaiExpansionAura.position.x = 0.8 - u * 2.0;
        (world.historicalMap.songhaiExpansionAura.material as THREE.MeshBasicMaterial).opacity = u * 0.42;

        world.historicalMap.songhaiLabel.visible = u > 0.22;
        world.historicalMap.maliCoreLabel.visible = u > 0.28;

        lerp3(_camPos, [-1.0, -93.8, 17.5], [1.2, -93.2, 18.2], u);
        lerp3(_camTarget, [-2.0, -111.5, -0.5], [-1.5, -111.5, -0.8], u);
        camera.fov = 41;
      }
    }

    // =========================================================================
    // SEQUENCE 08 (03:30–04:00): THE LEGACY OF THE GOLDEN EMPIRE — MOMENT 05
    // =========================================================================
    else {
      if (t < 11.5) {
        // Shot 8A: Living Manuscript Heritage (timeless Timbuktu folios under clean conservation light)
        world.timbuktu.group.visible = true;
        world.timbuktu.courtyardSubGroup.visible = false;
        world.timbuktu.manuscriptSubGroup.visible = true;
        setStudioOrInteriorBackdrop(0x16120e, 0.016, scene);

        lights.key.color.setHex(0xfff0d4);
        lights.key.intensity = 2.15;
        lights.key.position.set(27, -75, 5);
        lights.fill.color.setHex(0xa8c2dc);
        lights.fill.intensity = 0.8;
        lights.rim.color.setHex(0xffd28e);
        lights.rim.intensity = 0.65;
        lights.hemi.color.setHex(0xd6ccb8);
        lights.hemi.groundColor.setHex(0x3a2e22);
        lights.hemi.intensity = 0.9;

        const u = smoothstep(0, 11.5, t);
        world.timbuktu.qalamPen.position.set(1.85, 1.32, 0.62); // Resting beside preserved folio
        lerp3(_camPos, [26.8, -80.2, 3.0], [24.8, -80.4, 3.3], u);
        lerp3(_camTarget, [26.0, -82.65, 0.05], [26.0, -82.65, 0.05], u);
        camera.fov = 36;
      } else {
        // Shot 8B: Majestic Golden-Hour Aerial Pullback over the Monumental Earthen Mosque & Niger River
        // Framed cleanly in the lower two-thirds so the exact 3-line final title card floats legibly in the serene sky!
        world.metropolis.group.visible = true;
        setWarmSahelSky(0x162948, 0xdc9658, 0x865432, 0xd29258, 0.0046, scene);

        lights.key.color.setHex(0xffcf8a);
        lights.key.intensity = 2.65;
        lights.key.position.set(46, 22, 24);
        lights.fill.color.setHex(0x7ca2cc);
        lights.fill.intensity = 0.82;
        lights.rim.color.setHex(0xffbe68);
        lights.rim.intensity = 0.88;
        lights.hemi.color.setHex(0x98b8dc);
        lights.hemi.groundColor.setHex(0x805430);
        lights.hemi.intensity = 0.9;

        animateActors(world.metropolis.actors, globalTimeSec);
        animateCamels(world.metropolis.cityCamels, globalTimeSec, false);

        const u = smoothstep(11.5, 30.0, t);
        // Aim slightly skyward at the close so the upper third forms a deep twilight-blue canvas for the 3-line title card!
        lerp3(_camPos, [15.5, 7.6, 17.5], [24.5, 13.8, 34.0], u);
        lerp3(_camTarget, [12.0, 5.8, -9.0], [10.0, 9.2, -10.0], u);
        camera.fov = 43;
      }
    }

    camera.position.copy(_camPos);
    camera.lookAt(_camTarget);
    camera.updateProjectionMatrix();
  };

  return { group: world.root, update };
}
