import * as THREE from 'three';
import { buildTitanicWorld, type TitanicWorldBundle } from './titanicSankAssets';

export const TITANIC_SANK_SEQUENCE_COUNT = 8;
export const TITANIC_SANK_SEQUENCE_DURATION_SEC = 30;
export const TITANIC_SANK_TOTAL_DURATION_MS =
  TITANIC_SANK_SEQUENCE_COUNT * TITANIC_SANK_SEQUENCE_DURATION_SEC * 1000; // 240,000 ms

export interface TitanicSankLights {
  key: THREE.DirectionalLight;
  fill: THREE.DirectionalLight;
  rim: THREE.DirectionalLight;
  hemi: THREE.HemisphereLight;
}

export interface TitanicSankSceneController {
  group: THREE.Group;
  update: (
    sequenceIndex: number,
    localTimeSec: number,
    globalTimeSec: number,
    camera: THREE.PerspectiveCamera,
    scene: THREE.Scene,
    lights: TitanicSankLights,
  ) => void;
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function lerp3(
  out: THREE.Vector3,
  a: [number, number, number],
  b: [number, number, number],
  t: number,
): void {
  out.set(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t);
}

// Reusable per-frame scratch math objects (zero GC allocations during animation)
const _camPos = new THREE.Vector3();
const _camTarget = new THREE.Vector3();
const _dummy = new THREE.Object3D();
const _tmpVec = new THREE.Vector3();
const _fogColor = new THREE.Color();
const _skyTop = new THREE.Color();
const _skyHor = new THREE.Color();
const _skyBot = new THREE.Color();

const FUNNEL_Z = [4.25, 1.18, -1.88]; // Funnels 1, 2, 3 ONLY (Funnel 4 at -4.95 is non-functional vent stack)

export function createTitanicSankScene(
  track: <T extends { dispose: () => void }>(res: T) => T,
): TitanicSankSceneController {
  const world: TitanicWorldBundle = buildTitanicWorld(track);

  const setSkyColors = (topHex: number, horHex: number, botHex: number) => {
    _skyTop.setHex(topHex);
    _skyHor.setHex(horHex);
    _skyBot.setHex(botHex);
    world.skyMat.uniforms.uTopColor.value.copy(_skyTop);
    world.skyMat.uniforms.uHorizonColor.value.copy(_skyHor);
    world.skyMat.uniforms.uBottomColor.value.copy(_skyBot);
  };

  const animateOcean = (timeSec: number, waveAmp: number, speed: number, colorHex: number, rough: number) => {
    world.oceanMesh.visible = true;
    world.oceanMat.color.setHex(colorHex);
    world.oceanMat.roughness = rough;
    if (world.oceanMat.bumpMap) {
      world.oceanMat.bumpMap.offset.set(timeSec * speed * 0.015, -timeSec * speed * 0.055);
    }
    const posAttr = world.oceanMesh.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < posAttr.count; i++) {
      const x = posAttr.getX(i);
      const z = posAttr.getZ(i);
      const w1 = Math.sin(z * 0.14 - timeSec * speed * 1.45 + x * 0.05) * waveAmp;
      const w2 = Math.cos(x * 0.21 + z * 0.09 - timeSec * speed * 0.95) * waveAmp * 0.55;
      const w3 = Math.sin((x - z) * 0.36 + timeSec * speed * 1.9) * waveAmp * 0.24;
      posAttr.setY(i, w1 + w2 + w3);
    }
    posAttr.needsUpdate = true;
    world.oceanMesh.geometry.computeVertexNormals();
  };

  const animateSmoke = (timeSec: number, intensity: number, windDriftZ: number, camera: THREE.PerspectiveCamera) => {
    world.ship.smokePuffs.visible = intensity > 0.02;
    if (!world.ship.smokePuffs.visible) return;
    const mat = world.ship.smokePuffs.material as THREE.MeshBasicMaterial;
    mat.opacity = 0.36 * intensity;

    for (let i = 0; i < world.ship.smokeBaseData.length; i++) {
      const d = world.ship.smokeBaseData[i];
      const age = (d.phase + timeSec * 0.15) % 1.0;
      const fz = FUNNEL_Z[d.funnelIdx];
      const x = d.spreadX * (0.35 + age * 2.2) + Math.sin(timeSec * 0.7 + i) * 0.12 * age;
      const y = 4.95 + age * 2.65 + d.spreadY * age;
      const z = fz - 0.35 - age * windDriftZ;
      const sc = (0.68 + age * 2.65) * (1 - age * 0.22);
      _dummy.position.set(x, y, z);
      _dummy.scale.set(sc * 1.1, sc * 0.88, sc);
      // Orient softly toward camera so feathered clouds blend seamlessly
      _dummy.quaternion.copy(camera.quaternion);
      _dummy.rotateZ(i * 0.7 + age * 0.4);
      _dummy.updateMatrix();
      world.ship.smokePuffs.setMatrixAt(i, _dummy.matrix);
    }
    world.ship.smokePuffs.instanceMatrix.needsUpdate = true;
  };

  const resetShipTransform = () => {
    world.ship.root.visible = true;
    world.ship.root.position.set(0, 0, 0);
    world.ship.root.rotation.set(0, 0, 0);
    world.ship.bowSection.position.set(0, 0, -2.2);
    world.ship.bowSection.rotation.set(0, 0, 0);
    world.ship.sternSection.position.set(0, 0, -2.2);
    world.ship.sternSection.rotation.set(0, 0, 0);
    world.ship.bowWaveGroup.visible = true;
    world.ship.wakeMesh.visible = true;
    world.ship.deckGlowMat.emissiveIntensity = 0.85;
    for (const pl of world.ship.portholeLightBoost) pl.intensity = 0;
    for (const lb of world.ship.loweringBoats) {
      lb.boat.position.set(lb.side * 1.12, lb.baseY, lb.z);
    }
    for (const fm of world.ship.funnelCasingMeshes) {
      fm.parent!.visible = true;
    }
  };

  const hideAuxStages = () => {
    world.skyDome.visible = true;
    world.shipyard.group.visible = false;
    world.interiors.group.visible = false;
    world.voyageMap.group.visible = false;
    world.cutaway.group.visible = false;
    world.wreckStage.group.visible = false;
    world.iceberg.visible = false;
    world.carpathia.visible = false;
    world.distressFlare.visible = false;
    world.distressFlareLight.intensity = 0;
    for (const fb of world.floatingLifeboats) fb.group.visible = false;
    (world.starField.material as THREE.PointsMaterial).opacity = 0;
  };

  const update = (
    sequenceIndex: number,
    localTimeSec: number,
    globalTimeSec: number,
    camera: THREE.PerspectiveCamera,
    scene: THREE.Scene,
    lights: TitanicSankLights,
  ) => {
    const t = clamp(localTimeSec, 0, TITANIC_SANK_SEQUENCE_DURATION_SEC);
    hideAuxStages();
    resetShipTransform();

    // Rotate triple-screw propellers continuously when steaming
    const propSpeed = sequenceIndex <= 4 ? 3.8 : 0.4;
    for (let i = 0; i < world.ship.propellers.length; i++) {
      world.ship.propellers[i].rotation.z = globalTimeSec * propSpeed * (i === 1 ? -1 : 1);
    }

    // =========================================================================
    // SEQUENCE 01 (00:00–00:30) — THE GREATEST SHIP OF HER TIME (MOMENT 01)
    // =========================================================================
    if (sequenceIndex === 0) {
      // Golden sunlit North Atlantic palette (Act 1: warm, majestic, ambitious)
      setSkyColors(0x1f4f82, 0xdca56e, 0x0c2238);
      _fogColor.setHex(0x889fb3);
      scene.fog = new THREE.FogExp2(_fogColor.getHex(), 0.0052);
      scene.background = _fogColor.clone();

      lights.key.color.setHex(0xffe6bd);
      lights.key.intensity = 1.65;
      lights.key.position.set(28, 22, 18);
      lights.fill.color.setHex(0x7fb4dc);
      lights.fill.intensity = 0.72;
      lights.fill.position.set(-22, 10, -14);
      lights.rim.color.setHex(0xffd092);
      lights.rim.intensity = 0.78;
      lights.rim.position.set(-12, 14, 24);
      lights.hemi.color.setHex(0x9bc4e6);
      lights.hemi.groundColor.setHex(0x1c354c);
      lights.hemi.intensity = 0.74;

      if (t >= 16.5 && t < 23.5) {
        // Shot 1C (16.5–23.5s): Luxurious Grand Staircase Interior Glimpse — Glass Dome, Chandelier & Oak Flights!
        world.skyDome.visible = false;
        world.ship.root.visible = false;
        world.oceanMesh.visible = false;
        world.interiors.group.visible = true;
        world.interiors.grandStaircaseGroup.visible = true;
        world.interiors.boilerRoomGroup.visible = false;
        scene.fog = new THREE.FogExp2(0x281b10, 0.012);
        scene.background = new THREE.Color(0x24180d);
        lights.key.color.setHex(0xffe7bc);
        lights.key.intensity = 1.65;
        lights.key.position.set(2, -32, 10);
        lights.fill.color.setHex(0xffd296);
        lights.fill.intensity = 0.82;
        lights.hemi.color.setHex(0xffebca);
        lights.hemi.groundColor.setHex(0x523620);
        lights.hemi.intensity = 1.15;
        world.interiors.chandelierLight.intensity = 3.6;

        const st = smoothstep(16.5, 23.5, t);
        lerp3(_camPos, [2.1, -44.2, 7.6], [-1.8, -43.4, 7.2], st);
        lerp3(_camTarget, [0, -43.4, -3.5], [0, -42.8, -4.2], st);
        camera.fov = 52;

        world.interiors.passengers.forEach((p, idx) => {
          p.rotation.y += Math.sin(globalTimeSec * 0.6 + idx * 1.3) * 0.0008;
        });
      } else {
        animateOcean(globalTimeSec, 0.22, 1.3, 0x1a567d, 0.3);
        world.ship.root.position.y = Math.sin(globalTimeSec * 0.9) * 0.09;
        world.ship.root.rotation.x = Math.sin(globalTimeSec * 0.65) * 0.008;
        world.ship.root.rotation.z = Math.cos(globalTimeSec * 0.52) * 0.012;

        if (t < 9.5) {
          // Shot 1A (0–9.5s): Majestic aerial reveal over sunlit Atlantic approaching full 4-funnel profile
          const s = smoothstep(0, 9.5, t);
          lerp3(_camPos, [24.5, 11.4, 21.5], [15.5, 5.8, 12.2], s);
          lerp3(_camTarget, [0, 1.6, 2.2], [0, 1.9, 1.0], s);
          camera.fov = 38;
        } else if (t < 16.5) {
          // Shot 1B (9.5–16.5s): Dramatic low-angle bow wave tracking shot sweeping aft past the bridge
          const s = smoothstep(9.5, 16.5, t);
          lerp3(_camPos, [6.6, 2.2, 16.6], [9.4, 3.6, 4.5], s);
          lerp3(_camTarget, [0, 1.4, 9.8], [0, 2.2, 1.8], s);
          camera.fov = 36;
        } else {
          // Shot 1D (23.5–30.0s): Iconic wide broadside ocean profile of complete RMS Titanic at sea
          const s = smoothstep(23.5, 30.0, t);
          lerp3(_camPos, [23.8, 4.6, 6.5], [26.2, 5.8, -4.5], s);
          lerp3(_camTarget, [0, 1.8, 0.2], [0, 1.6, -0.8], s);
          camera.fov = 38;
        }
        camera.position.copy(_camPos);
        camera.lookAt(_camTarget);
        animateSmoke(globalTimeSec, 1.0, 9.2, camera);
      }
    }

    // =========================================================================
    // SEQUENCE 02 (00:30–01:00) — BUILDING A MARITIME GIANT (BELFAST SHIPYARD)
    // =========================================================================
    else if (sequenceIndex === 1) {
      setSkyColors(0x526b84, 0xc9b59a, 0x262c32);
      _fogColor.setHex(0x8c8e8d);
      scene.fog = new THREE.FogExp2(_fogColor.getHex(), 0.0085);
      scene.background = _fogColor.clone();

      lights.key.color.setHex(0xffddb0);
      lights.key.intensity = 1.6;
      lights.key.position.set(22, 24, 14);
      lights.fill.color.setHex(0x8eaac4);
      lights.fill.intensity = 0.78;
      lights.rim.color.setHex(0xffae62);
      lights.rim.intensity = 0.85;
      lights.hemi.color.setHex(0xb4c2ce);
      lights.hemi.groundColor.setHex(0x3b2d22);
      lights.hemi.intensity = 0.78;

      world.ship.bowWaveGroup.visible = false;
      world.ship.wakeMesh.visible = false;
      world.shipyard.group.visible = t < 23.0;

      // Distinguish 31 May 1911 empty-hull launch (t < 17s: no funnels yet) vs 10-month fitting-out completion (t >= 17s)!
      const fittedOut = t >= 17.0;
      for (const fm of world.ship.funnelCasingMeshes) {
        fm.parent!.visible = fittedOut;
      }
      world.shipyard.scaffoldingGroup.visible = !fittedOut;
      world.shipyard.sparkPoints.visible = !fittedOut;

      // Animate Belfast Arrol Gantry traveling cranes & riveting ember sparks
      world.shipyard.craneTrolleys.forEach((tr, i) => {
        tr.position.z = -7 + i * 7 + Math.sin(globalTimeSec * 0.45 + i * 1.4) * 2.2;
      });
      if (!fittedOut) {
        const spAttr = world.shipyard.sparkPoints.geometry.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < spAttr.count; i++) {
          const bx = world.shipyard.sparkSeeds[i * 4];
          const by = world.shipyard.sparkSeeds[i * 4 + 1];
          const bz = world.shipyard.sparkSeeds[i * 4 + 2];
          const ph = (world.shipyard.sparkSeeds[i * 4 + 3] + globalTimeSec * 1.35) % 1.0;
          spAttr.setXYZ(i, bx + Math.sign(bx) * ph * 0.55, by - ph * ph * 1.35, bz + Math.sin(i + ph * 6) * 0.15);
        }
        spAttr.needsUpdate = true;
      }

      if (t < 11.5) {
        // Shot 2A: Towering Arrol Gantry & hull construction with riveting sparks (clear unobstructed angle!)
        world.oceanMesh.visible = false;
        animateSmoke(globalTimeSec, 0, 0, camera);
        const s = smoothstep(0, 11.5, t);
        lerp3(_camPos, [13.2, 5.2, 16.8], [12.4, 5.8, 3.2], s);
        lerp3(_camTarget, [0, 2.2, 3.0], [0, 2.4, -1.0], s);
        camera.fov = 42;
      } else if (t < 17.5) {
        // Shot 2B: Monumental Triple-Screw Bronze Propellers under the stern on slipway (31 May 1911 launch hull)
        world.oceanMesh.visible = false;
        animateSmoke(globalTimeSec, 0, 0, camera);
        lights.key.position.set(10, 6, -24);
        lights.key.intensity = 1.85;
        lights.fill.position.set(-10, 4, -20);
        lights.fill.intensity = 1.1;
        const s = smoothstep(11.5, 17.5, t);
        lerp3(_camPos, [3.6, -0.35, -15.8], [-3.4, -0.25, -15.6], s);
        lerp3(_camTarget, [0, -0.58, -11.5], [0, -0.52, -11.6], s);
        camera.fov = 38;
      } else {
        // Shot 2C (17.5–30.0s): Post-launch 10-month Fitting-Out completed — 4 funnels & steam emerging into Belfast Lough!
        animateOcean(globalTimeSec, 0.16, 0.9, 0x204d6b, 0.3);
        const s = smoothstep(17.5, 30.0, t);
        world.ship.root.position.z = s * 4.5;
        lerp3(_camPos, [18.2, 5.2, 14.2], [21.5, 4.8, 7.2], s);
        lerp3(_camTarget, [0, 2.1, 2.5], [0, 2.0, 2.0], s);
        camera.fov = 38;
        camera.position.copy(_camPos);
        camera.lookAt(_camTarget);
        animateSmoke(globalTimeSec, 0.72, 6.4, camera);
      }
    }

    // =========================================================================
    // SEQUENCE 03 (01:00–01:30) — LIFE ABOARD THE TITANIC (MOMENT 02)
    // =========================================================================
    else if (sequenceIndex === 2) {
      if (t < 12.5) {
        // Shot 3A (0–12.5s): Grand Staircase & First-Class Dining Saloon inhabited by Edwardian passengers & stewards
        world.skyDome.visible = false;
        world.ship.root.visible = false;
        world.oceanMesh.visible = false;
        world.interiors.group.visible = true;
        world.interiors.grandStaircaseGroup.visible = true;
        world.interiors.boilerRoomGroup.visible = false;

        scene.fog = new THREE.FogExp2(0x281b10, 0.012);
        scene.background = new THREE.Color(0x24180d);
        lights.key.color.setHex(0xffe7bc);
        lights.key.intensity = 1.65;
        lights.key.position.set(2, -32, 10);
        lights.fill.color.setHex(0xffd296);
        lights.fill.intensity = 0.82;
        lights.hemi.color.setHex(0xffebca);
        lights.hemi.groundColor.setHex(0x523620);
        lights.hemi.intensity = 1.15;
        world.interiors.chandelierLight.intensity = 3.6;

        const s = smoothstep(0, 12.5, t);
        lerp3(_camPos, [-2.2, -42.4, 7.6], [2.8, -44.6, 7.2], s);
        lerp3(_camTarget, [0, -43.2, -3.2], [0.4, -44.2, -2.4], s);
        camera.fov = 52;

        world.interiors.passengers.forEach((p, idx) => {
          p.position.y += Math.sin(globalTimeSec * 1.4 + idx) * 0.0005;
        });
      } else if (t < 21.5) {
        // Shot 3B (12.5–21.5s): Beneath the luxury — Scotch Boiler Room, glowing coal furnaces & stokers!
        world.skyDome.visible = false;
        world.ship.root.visible = false;
        world.oceanMesh.visible = false;
        world.interiors.group.visible = true;
        world.interiors.grandStaircaseGroup.visible = false;
        world.interiors.boilerRoomGroup.visible = true;

        scene.fog = new THREE.FogExp2(0x1b1512, 0.02);
        scene.background = new THREE.Color(0x17120e);
        lights.key.color.setHex(0xffbd7a);
        lights.key.intensity = 1.65;
        lights.key.position.set(36, -40, 10);
        lights.fill.color.setHex(0x6e8aa8);
        lights.fill.intensity = 0.72;
        lights.hemi.color.setHex(0xe8a86e);
        lights.hemi.groundColor.setHex(0x2c2018);
        lights.hemi.intensity = 0.85;
        world.interiors.boilerLight.intensity = 4.2 + Math.sin(globalTimeSec * 7.5) * 0.4;

        // Flicker glowing firebox coals
        world.interiors.fireboxMats.forEach((fm, idx) => {
          fm.emissiveIntensity = 1.7 + Math.sin(globalTimeSec * 6.5 + idx * 1.2) * 0.35;
        });
        // Subtle shoveling motion on stokers
        world.interiors.stokers.forEach((st, idx) => {
          st.rotation.x = Math.sin(globalTimeSec * 2.4 + idx * 1.7) * 0.08;
        });

        const s = smoothstep(12.5, 21.5, t);
        lerp3(_camPos, [32.8, -45.4, 6.4], [39.2, -44.6, 5.8], s);
        lerp3(_camTarget, [36.0, -45.8, -1.6], [36.0, -45.6, -2.0], s);
        camera.fov = 46;
      } else {
        // Shot 3C (21.5–30.0s): Golden-hour passengers on the sunlit Promenade & Boat Deck overlooking open Atlantic
        setSkyColors(0x285584, 0xe2a868, 0x10263a);
        _fogColor.setHex(0x8fa4b4);
        scene.fog = new THREE.FogExp2(_fogColor.getHex(), 0.005);
        scene.background = _fogColor.clone();

        lights.key.color.setHex(0xffe0ad);
        lights.key.intensity = 1.68;
        lights.key.position.set(24, 16, 16);
        lights.fill.color.setHex(0x80b0d8);
        lights.fill.intensity = 0.72;
        lights.hemi.color.setHex(0x9ec4e2);
        lights.hemi.groundColor.setHex(0x1f3548);
        lights.hemi.intensity = 0.76;

        animateOcean(globalTimeSec, 0.22, 1.2, 0x1a567d, 0.3);

        const s = smoothstep(21.5, 30.0, t);
        lerp3(_camPos, [5.6, 3.1, 4.6], [10.4, 3.8, -5.2], s);
        lerp3(_camTarget, [0.4, 2.2, 1.2], [0, 2.0, -2.2], s);
        camera.fov = 38;
        camera.position.copy(_camPos);
        camera.lookAt(_camTarget);
        animateSmoke(globalTimeSec, 0.95, 8.8, camera);
      }
    }

    // =========================================================================
    // SEQUENCE 04 (01:30–02:00) — THE VOYAGE INTO THE ATLANTIC (ROUTE MAP -> COLD SEA)
    // =========================================================================
    else if (sequenceIndex === 3) {
      if (t < 16.5) {
        // Shot 4A (0–16.5s): 3D Topographic North Atlantic Voyage Chart (Southampton -> Cherbourg -> Queenstown -> Ice Field -> New York)
        world.skyDome.visible = false;
        world.ship.root.visible = false;
        world.oceanMesh.visible = false;
        world.voyageMap.group.visible = true;

        scene.fog = new THREE.FogExp2(0x0b1724, 0.01);
        scene.background = new THREE.Color(0x0b1724);
        lights.key.color.setHex(0xffe9c8);
        lights.key.intensity = 1.65;
        lights.key.position.set(14, 52, 12);
        lights.fill.color.setHex(0x70b4dc);
        lights.fill.intensity = 0.85;
        lights.hemi.color.setHex(0x92c4e2);
        lights.hemi.groundColor.setHex(0x162636);
        lights.hemi.intensity = 0.88;

        // Advance ship beacon along Southampton -> Cherbourg -> Queenstown -> Grand Banks Ice Field
        const routeProgress = smoothstep(0.5, 15.5, t) * 0.72;
        const idxCount = world.voyageMap.routeDrawGeo.index ? world.voyageMap.routeDrawGeo.index.count : 0;
        world.voyageMap.routeDrawGeo.setDrawRange(0, Math.max(12, Math.floor(idxCount * routeProgress)));
        world.voyageMap.routeCurve.getPointAt(clamp(routeProgress, 0.01, 0.99), _tmpVec);
        world.voyageMap.shipBeacon.position.set(_tmpVec.x, _tmpVec.y + 0.25, _tmpVec.z);

        // Animate Marconi wireless ice-warning wave rings around 41°43'N 49°56'W
        world.voyageMap.wirelessRings.forEach((ring, i) => {
          const ph = (globalTimeSec * 0.55 + i * 0.33) % 1.0;
          const sc = 0.6 + ph * 3.8;
          ring.scale.setScalar(sc);
          (ring.material as THREE.MeshBasicMaterial).opacity = (1 - ph) * 0.68;
        });

        const s = smoothstep(0, 16.5, t);
        lerp3(_camPos, [5.6, 45.2, 15.6], [-1.8, 46.2, 17.8], s);
        lerp3(_camTarget, [2.2, 32.0, 0.5], [-1.2, 32.0, 0.7], s);
        camera.fov = 42;
      } else {
        // Shot 4B (16.5–30.0s): Shift from warm Europe to cold steel-blue North Atlantic twilight & sea ice!
        setSkyColors(0x0c1e34, 0x3b5872, 0x071320);
        _fogColor.setHex(0x283e54);
        scene.fog = new THREE.FogExp2(_fogColor.getHex(), 0.0085);
        scene.background = _fogColor.clone();

        lights.key.color.setHex(0xa8c8e6);
        lights.key.intensity = 1.35;
        lights.key.position.set(16, 18, 22);
        lights.fill.color.setHex(0x527a9c);
        lights.fill.intensity = 0.68;
        lights.rim.color.setHex(0x96c4e8);
        lights.rim.intensity = 0.72;
        lights.hemi.color.setHex(0x6d93b5);
        lights.hemi.groundColor.setHex(0x0c1a28);
        lights.hemi.intensity = 0.64;

        animateOcean(globalTimeSec, 0.14, 1.05, 0x0d2b44, 0.24);
        world.ship.deckGlowMat.emissiveIntensity = 1.25;
        // Distant iceberg silhouette on cold northern horizon
        world.iceberg.visible = true;
        world.iceberg.position.set(-14.5, -0.25, 34.0);
        world.iceberg.rotation.y = 0.4;

        const s = smoothstep(16.5, 30.0, t);
        lerp3(_camPos, [13.5, 4.2, 18.8], [8.8, 3.2, 22.5], s);
        lerp3(_camTarget, [0, 2.0, 5.2], [-2.4, 1.8, 12.0], s);
        camera.fov = 38;
        camera.position.copy(_camPos);
        camera.lookAt(_camTarget);
        animateSmoke(globalTimeSec, 0.85, 8.2, camera);
      }
    }

    // =========================================================================
    // SEQUENCE 05 (02:00–02:30) — THE COLLISION & ENGINEERING CUTAWAY (MOMENT 03)
    // =========================================================================
    else if (sequenceIndex === 4) {
      if (t < 11.5) {
        // Shot 5A (0–11.5s): Moonless starry night, flat calm obsidian Atlantic, Titanic glancing starboard contact with iceberg!
        setSkyColors(0x040914, 0x0e1d30, 0x03070e);
        _fogColor.setHex(0x081322);
        scene.fog = new THREE.FogExp2(_fogColor.getHex(), 0.0085);
        scene.background = _fogColor.clone();
        (world.starField.material as THREE.PointsMaterial).opacity = 0.86;

        lights.key.color.setHex(0x88b4dc);
        lights.key.intensity = 1.12;
        lights.key.position.set(16, 18, 20);
        lights.fill.color.setHex(0x3a648a);
        lights.fill.intensity = 0.62;
        lights.rim.color.setHex(0x9ed0f2);
        lights.rim.intensity = 0.85;
        lights.hemi.color.setHex(0x466d92);
        lights.hemi.groundColor.setHex(0x07101c);
        lights.hemi.intensity = 0.56;

        // Mirror-calm glassy dark Atlantic (historically documented flat calm night of 14 April 1912!)
        animateOcean(globalTimeSec, 0.045, 0.65, 0x071828, 0.34);
        world.ship.deckGlowMat.emissiveIntensity = 1.45;
        for (const pl of world.ship.portholeLightBoost) pl.intensity = 1.8;

        const s = smoothstep(0, 11.5, t);
        // Jagged North Atlantic iceberg glides tightly along starboard forward hull (both ship & iceberg clearly framed!)
        world.iceberg.visible = true;
        world.iceberg.position.set(4.15 + (1 - s) * 0.35, -0.15, 16.0 - s * 13.5);
        world.iceberg.rotation.y = -0.32;

        // Subtle shudder at glancing contact (t ~ 5.5–7.2s)
        const shudder = t > 5.2 && t < 7.6 ? Math.sin(t * 42) * 0.045 * (1 - Math.abs(t - 6.4) / 1.2) : 0;
        world.ship.root.position.x = shudder;
        world.ship.root.rotation.z = shudder * 0.25;

        lerp3(_camPos, [15.4, 4.4, 24.5], [16.8, 4.2, 12.2], s);
        lerp3(_camTarget, [1.2, 1.8, 8.8], [1.2, 1.6, 5.2], s);
        camera.fov = 38;
        camera.position.copy(_camPos);
        camera.lookAt(_camTarget);
        animateSmoke(globalTimeSec, 0.6, 7.0, camera);
      } else {
        // Shot 5B (11.5–30.0s): PRECISION 3D ENGINEERING HULL CUTAWAY — 16 COMPARTMENTS, 6 BREACHED & E-DECK SPILLOVER!
        world.skyDome.visible = false;
        world.ship.root.visible = false;
        world.oceanMesh.visible = false;
        world.cutaway.group.visible = true;

        scene.fog = new THREE.FogExp2(0x09131e, 0.008);
        scene.background = new THREE.Color(0x09131e);
        lights.key.color.setHex(0xeef5fc);
        lights.key.intensity = 1.85;
        lights.key.position.set(8, 78, 22);
        lights.fill.color.setHex(0x80bce4);
        lights.fill.intensity = 0.96;
        lights.rim.color.setHex(0xffd48c);
        lights.rim.intensity = 0.72;
        lights.hemi.color.setHex(0x9ac8e6);
        lights.hemi.groundColor.setHex(0x1f3042);
        lights.hemi.intensity = 0.95;

        const floodProgress = smoothstep(12.0, 29.0, t);
        // Progressive bow-down trim as forward compartments fill!
        world.cutaway.tiltPivot.rotation.z = -floodProgress * 0.145; // +X is bow, so negative Z rotation dips bow down!

        // Animate 6 breached compartments filling first, then spilling over E-Deck bulkheads into compartments 7 & 8!
        for (let c = 0; c < world.cutaway.waterVolumes.length; c++) {
          const wMesh = world.cutaway.waterVolumes[c];
          if (c < 6) {
            const startP = c * 0.05;
            const level = smoothstep(startP, startP + 0.58, floodProgress);
            // Water reaches and tops E-Deck (~2.15 height)
            wMesh.scale.y = Math.max(0.01, level * 2.22);
          } else {
            // Spillover compartments 7 & 8 fill ONLY after forward compartments reach E-Deck bulkhead top!
            const spillStart = 0.48 + (c - 6) * 0.18;
            const spillLevel = smoothstep(spillStart, spillStart + 0.36, floodProgress);
            wMesh.scale.y = Math.max(0.005, spillLevel * 1.95);
          }
        }

        // Subtle pulse on starboard riveted seam breach markers
        const pulse = 0.65 + Math.sin(globalTimeSec * 4.5) * 0.3;
        for (const bg of world.cutaway.breachGlows) {
          (bg.material as THREE.MeshBasicMaterial).opacity = pulse;
        }

        const cs = smoothstep(11.5, 30.0, t);
        lerp3(_camPos, [5.8, 66.2, 22.8], [0.8, 65.8, 25.4], cs);
        lerp3(_camTarget, [3.2, 65.4, 0], [0.4, 65.4, 0], cs);
        camera.fov = 38;
      }
    }

    // =========================================================================
    // SEQUENCE 06 (02:30–03:00) — THE FINAL HOURS (DIGNIFIED EVACUATION · MOMENT 04 PART 1)
    // =========================================================================
    else if (sequenceIndex === 5) {
      setSkyColors(0x040812, 0x0d1b2c, 0x02060c);
      _fogColor.setHex(0x071220);
      scene.fog = new THREE.FogExp2(_fogColor.getHex(), 0.0075);
      scene.background = _fogColor.clone();
      (world.starField.material as THREE.PointsMaterial).opacity = 0.9;

      lights.key.color.setHex(0x7caad4);
      lights.key.intensity = 1.05;
      lights.key.position.set(18, 20, 14);
      lights.fill.color.setHex(0x3b5d80);
      lights.fill.intensity = 0.56;
      lights.rim.color.setHex(0xffd088);
      lights.rim.intensity = 0.62;
      lights.hemi.color.setHex(0x3f6488);
      lights.hemi.groundColor.setHex(0x08101a);
      lights.hemi.intensity = 0.55;

      animateOcean(globalTimeSec, 0.04, 0.55, 0x061524, 0.34);
      world.ship.bowWaveGroup.visible = false;
      world.ship.wakeMesh.visible = false;
      world.ship.deckGlowMat.emissiveIntensity = 1.55;
      for (const pl of world.ship.portholeLightBoost) pl.intensity = 2.1;

      const s = smoothstep(0, 30, t);
      // Noticeable forward trim (bow settling into freezing water: ~4.5 deg -> ~8 deg)
      world.ship.root.position.y = -0.35 - s * 0.52;
      world.ship.root.rotation.x = 0.075 + s * 0.065; // +X rotation dips +Z bow downward!

      // Animate Welin davits smoothly lowering starboard & port clinker-built lifeboats toward the sea!
      for (let i = 0; i < world.ship.loweringBoats.length; i++) {
        const lb = world.ship.loweringBoats[i];
        if (i % 2 === 0) {
          const drop = smoothstep(2.0 + (i % 5) * 2.8, 16.0 + (i % 5) * 2.4, t);
          lb.boat.position.y = lb.baseY - drop * 1.95;
          lb.boat.position.x = lb.side * (1.12 + drop * 0.38);
        }
      }

      // Already-launched lantern-lit lifeboats pulling slowly away into the freezing darkness
      world.floatingLifeboats.forEach((fb, idx) => {
        fb.group.visible = idx < 5;
        fb.group.position.x = fb.baseX + Math.sign(fb.baseX) * s * 2.6;
        fb.group.position.y = 0.02 + Math.sin(globalTimeSec * 1.3 + fb.phase) * 0.035;
        fb.group.position.z = fb.baseZ + Math.cos(fb.phase) * s * 1.2;
      });

      // Historical white distress rocket rising gently above Titanic's bridge (t: 11s–17s)
      if (t > 10.5 && t < 17.5) {
        const rf = (t - 10.5) / 7.0;
        world.distressFlare.visible = true;
        world.distressFlare.position.set(1.2, 4.2 + rf * 9.2 - rf * rf * 2.8, 5.8);
        world.distressFlareLight.position.copy(world.distressFlare.position);
        world.distressFlareLight.intensity = Math.sin(rf * Math.PI) * 3.2;
      }

      if (t < 15.0) {
        // Shot 6A: Boat-deck & starboard davits lowering lifeboats
        const cs = smoothstep(0, 15.0, t);
        lerp3(_camPos, [6.4, 3.8, 7.6], [9.2, 2.8, 1.4], cs);
        lerp3(_camTarget, [0.4, 2.0, 3.4], [0.4, 1.6, 0.2], cs);
        camera.fov = 38;
      } else {
        // Shot 6B: Lifeboat-level perspective looking back at the brightly lit tilting liner & distress flare
        const cs = smoothstep(15.0, 30.0, t);
        lerp3(_camPos, [11.8, 1.8, 9.2], [16.4, 2.6, 1.8], cs);
        lerp3(_camTarget, [0, 1.8, 2.2], [0, 1.7, -1.2], cs);
        camera.fov = 40;
      }
      camera.position.copy(_camPos);
      camera.lookAt(_camTarget);
      animateSmoke(globalTimeSec, 0.32, 3.2, camera);
    }

    // =========================================================================
    // SEQUENCE 07 (03:00–03:30) — THE SINKING AND THE RESCUE (MOMENT 04 PART 2)
    // =========================================================================
    else if (sequenceIndex === 6) {
      if (t < 20.5) {
        // Shot 7A & 7B (0–20.5s): Restrained historical sinking, ~22° stern rise & structural hull separation near funnels 3–4 (NO explosions!)
        setSkyColors(0x030710, 0x0c1a2e, 0x02050a);
        _fogColor.setHex(0x06101c);
        scene.fog = new THREE.FogExp2(_fogColor.getHex(), 0.0072);
        scene.background = _fogColor.clone();
        (world.starField.material as THREE.PointsMaterial).opacity = 0.92;

        lights.key.color.setHex(0x8bb8e0);
        lights.key.intensity = 1.28;
        lights.key.position.set(16, 18, 12);
        lights.fill.color.setHex(0x4b749c);
        lights.fill.intensity = 0.85;
        lights.rim.color.setHex(0xa8d4f4);
        lights.rim.intensity = 1.15;
        lights.hemi.color.setHex(0x4e769c);
        lights.hemi.groundColor.setHex(0x08121e);
        lights.hemi.intensity = 0.68;

        animateOcean(globalTimeSec, 0.05, 0.6, 0x071828, 0.36);
        animateSmoke(globalTimeSec, 0, 0, camera);
        world.ship.bowWaveGroup.visible = false;
        world.ship.wakeMesh.visible = false;

        // Floating lifeboats observing from a safe distance
        world.floatingLifeboats.forEach(fb => {
          fb.group.visible = true;
          fb.group.position.set(fb.baseX * 1.35, 0.02 + Math.sin(globalTimeSec * 1.2 + fb.phase) * 0.03, fb.baseZ * 1.15);
        });

        // Progressive bow immersion (0–11.5s) -> ~21.5° stern rise & electrical blackout (11.5–13.5s) -> clean hull separation & descent (13.5–20.5s)
        const sinkP = smoothstep(0, 12.0, t);
        const breakP = smoothstep(12.2, 16.5, t);
        const finalSubmerge = smoothstep(15.5, 20.4, t);

        // Lights warm-amber -> dim -> extinguish right before structural failure (~11.8s)
        const powerFactor = 1 - smoothstep(10.6, 12.4, t);
        world.ship.deckGlowMat.emissiveIntensity = 1.35 * powerFactor;
        for (const pl of world.ship.portholeLightBoost) pl.intensity = 1.8 * powerFactor;

        const baseAngle = 0.14 + sinkP * 0.24; // up to ~21.8° (0.38 rad)
        world.ship.root.position.y = -0.92 - sinkP * 1.35 - finalSubmerge * 3.4;

        // Bow pivots slightly steeper & slips cleanly beneath surface after fracture at z = -2.2
        world.ship.bowSection.rotation.x = baseAngle + breakP * 0.16;
        world.ship.bowSection.position.y = -breakP * 1.85 - finalSubmerge * 4.5;
        world.ship.bowSection.position.z = -2.2 + breakP * 0.55;

        // Stern settles briefly back toward water after break, then rises upright & slips beneath surface
        const sternRiseAfterBreak = smoothstep(14.0, 18.2, t) * 0.45;
        world.ship.sternSection.rotation.x = baseAngle - breakP * 0.18 + sternRiseAfterBreak;
        world.ship.sternSection.position.y = -finalSubmerge * 4.8;
        world.ship.sternSection.position.z = -2.2 - breakP * 0.65;

        const cs = smoothstep(0, 20.5, t);
        lerp3(_camPos, [19.8, 3.2, 6.4], [22.4, 3.8, -5.8], cs);
        lerp3(_camTarget, [0, 1.4, -1.5], [0, 1.0, -4.5], cs);
        camera.fov = 40;
      } else {
        // Shot 7C (20.5–30.0s): Pre-dawn calm North Atlantic — survivors in lifeboats as RMS Carpathia arrives!
        world.ship.root.visible = false;
        setSkyColors(0x132640, 0x826062, 0x0b1624); // subtle pre-dawn indigo-rose horizon
        _fogColor.setHex(0x2a384c);
        scene.fog = new THREE.FogExp2(_fogColor.getHex(), 0.0075);
        scene.background = _fogColor.clone();
        (world.starField.material as THREE.PointsMaterial).opacity = 0.25;

        lights.key.color.setHex(0xebc4a4);
        lights.key.intensity = 1.25;
        lights.key.position.set(16, 12, 14);
        lights.fill.color.setHex(0x6484a6);
        lights.fill.intensity = 0.72;
        lights.rim.color.setHex(0xf2be96);
        lights.rim.intensity = 0.72;
        lights.hemi.color.setHex(0x7892b0);
        lights.hemi.groundColor.setHex(0x142230);
        lights.hemi.intensity = 0.72;

        animateOcean(globalTimeSec, 0.06, 0.65, 0x122a40, 0.4);

        // RMS Carpathia steaming gently in broadside three-quarter profile toward the floating lifeboats
        const cs = smoothstep(20.5, 30.0, t);
        world.carpathia.visible = true;
        world.carpathia.position.set(-5.8 + cs * 3.4, 0.05, -18.5 + cs * 6.5);
        world.carpathia.rotation.y = 0.68;

        // Lifeboats gathered calmly in foreground
        world.floatingLifeboats.forEach((fb, idx) => {
          fb.group.visible = idx < 6;
          fb.group.position.set(fb.baseX * 0.62, 0.02 + Math.sin(globalTimeSec * 1.1 + fb.phase) * 0.03, fb.baseZ * 0.65 + 4.0);
        });

        lerp3(_camPos, [6.2, 2.3, 12.2], [3.8, 2.4, 9.6], cs);
        lerp3(_camTarget, [-2.2, 1.5, -7.5], [-2.5, 1.5, -9.2], cs);
        camera.fov = 38;
      }
    }

    // =========================================================================
    // SEQUENCE 08 (03:30–04:00) — THE LEGACY THAT CHANGED MARITIME SAFETY (MOMENT 05)
    // =========================================================================
    else {
      world.skyDome.visible = false;
      world.ship.root.visible = false;
      world.oceanMesh.visible = false;
      world.wreckStage.group.visible = true;

      if (t < 10.5) {
        // Shot 8A (0–10.5s): SOLAS 1914 Maritime Safety Reforms & International Ice Patrol radar visualization
        world.wreckStage.solasSubGroup.visible = true;
        world.wreckStage.wreckSubGroup.visible = false;

        scene.fog = new THREE.FogExp2(0x091624, 0.014);
        scene.background = new THREE.Color(0x091624);
        lights.key.color.setHex(0xdcf0ff);
        lights.key.intensity = 1.48;
        lights.key.position.set(10, -82, 14);
        lights.fill.color.setHex(0x60a4d0);
        lights.fill.intensity = 0.72;
        lights.hemi.color.setHex(0x88bce0);
        lights.hemi.groundColor.setHex(0x102030);
        lights.hemi.intensity = 0.76;

        world.wreckStage.radarSweepRing.rotation.z = -globalTimeSec * 0.85;

        const s = smoothstep(0, 10.5, t);
        lerp3(_camPos, [0, -89.8, 12.2], [2.4, -90.6, 10.4], s);
        lerp3(_camTarget, [0, -94.6, -2.0], [0, -94.8, -2.2], s);
        camera.fov = 40;
      } else {
        // Shot 8B (10.5–30.0s): 3,800 m Deep-Ocean Abyssal Seabed — Submersible Searchlights Revealing RMS Titanic Bow Wreck!
        world.wreckStage.solasSubGroup.visible = false;
        world.wreckStage.wreckSubGroup.visible = true;

        scene.fog = new THREE.FogExp2(0x041220, 0.022);
        scene.background = new THREE.Color(0x030e1a);

        // Controlled deep-sea illumination so ROV searchlight cones & rusticle-draped bow emerge vividly from the abyss!
        lights.key.color.setHex(0x98d2ee);
        lights.key.intensity = 1.15;
        lights.key.position.set(5, -82, 16);
        lights.fill.color.setHex(0x3a769c);
        lights.fill.intensity = 0.65;
        lights.rim.color.setHex(0x7ac4e6);
        lights.rim.intensity = 0.85;
        lights.hemi.color.setHex(0x4b87ad);
        lights.hemi.groundColor.setHex(0x0d1d2a);
        lights.hemi.intensity = 0.68;

        const ds = smoothstep(10.5, 30.0, t);
        // Slow submersible sweep flanking the upright rusticle-draped bow cleanly (aimed at world bow tip [0, -94.4, 3.6]!)
        world.wreckStage.rovLeft.position.set(-4.3 + Math.sin(globalTimeSec * 0.28) * 0.45, 3.0 + Math.cos(globalTimeSec * 0.35) * 0.18, 8.2 - ds * 0.8);
        world.wreckStage.rovLeft.lookAt(0, -94.4, 3.6);
        world.wreckStage.rovRight.position.set(4.1 + Math.cos(globalTimeSec * 0.24) * 0.45, 3.2 + Math.sin(globalTimeSec * 0.3) * 0.18, 7.8 - ds * 0.8);
        world.wreckStage.rovRight.lookAt(0, -94.4, 3.2);

        // Slow drifting marine snow
        world.wreckStage.marineSnow.position.y = -((globalTimeSec * 0.14) % 2.0);

        // Frame the iconic upright bow wreck prominently in the LOWER TWO-THIRDS beneath the clean 3-line final documentary title card!
        lerp3(_camPos, [5.6, -92.5, 13.8], [3.5, -92.0, 13.0], ds);
        lerp3(_camTarget, [0, -93.3, 2.8], [0, -92.9, 3.0], ds);
        camera.fov = 40;
      }
    }

    camera.position.copy(_camPos);
    camera.lookAt(_camTarget);
    camera.updateProjectionMatrix();
  };

  return { group: world.root, update };
}
