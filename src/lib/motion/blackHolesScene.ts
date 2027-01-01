import * as THREE from 'three';
import {
  buildBlackHolesWorld,
  type TrackFn,
} from './blackHolesAssets';
import {
  computeGravitationalTimeDilation,
  evaluateCraft001State,
  MASTER_BLACK_HOLE_CONFIG,
} from './blackHolesPhysics';

export const BLACK_HOLES_SEQUENCE_COUNT = 8;
export const BLACK_HOLES_SEQUENCE_DURATION_SEC = 30.0;
export const BLACK_HOLES_TOTAL_DURATION_MS = 240_000;

export interface BlackHolesLights {
  key: THREE.DirectionalLight;
  fill: THREE.DirectionalLight;
  rim: THREE.DirectionalLight;
  hemi: THREE.HemisphereLight;
}

export interface BlackHolesSceneHandle {
  group: THREE.Group;
  update: (
    sequenceIndex: number,
    localTimeSec: number,
    globalTimeSec: number,
    camera: THREE.PerspectiveCamera,
    scene: THREE.Scene,
    lights: BlackHolesLights,
  ) => void;
}

// Pre-allocated zero-GC scratch vectors
const _camPos = new THREE.Vector3();
const _camTarget = new THREE.Vector3();
const _camDir = new THREE.Vector3();
const _camRight = new THREE.Vector3();
const _camUp = new THREE.Vector3();
const _bgColor = new THREE.Color(0x03050a);
const _tmpColorA = new THREE.Color();
const _tmpColorB = new THREE.Color();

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

export function createBlackHolesScene(track: TrackFn): BlackHolesSceneHandle {
  const world = buildBlackHolesWorld(track);

  const update = (
    sequenceIndex: number,
    localTimeSec: number,
    globalTimeSec: number,
    camera: THREE.PerspectiveCamera,
    scene: THREE.Scene,
    lights: BlackHolesLights,
  ): void => {
    const seq = Math.max(0, Math.min(BLACK_HOLES_SEQUENCE_COUNT - 1, Math.floor(sequenceIndex)));
    const t = Math.max(0, Math.min(BLACK_HOLES_SEQUENCE_DURATION_SEC, localTimeSec));

    scene.background = _bgColor;
    scene.fog = null;

    // Clean baseline lighting
    lights.key.color.setHex(0xeaf2ff);
    lights.key.intensity = 2.4;
    lights.key.position.set(16, 12, 22);
    lights.fill.color.setHex(0x6296d6);
    lights.fill.intensity = 0.75;
    lights.rim.color.setHex(0xffc988);
    lights.rim.intensity = 0.65;
    lights.hemi.color.setHex(0x88b0dc);
    lights.hemi.groundColor.setHex(0x161d2e);
    lights.hemi.intensity = 0.62;

    // Reset all sub-stages deterministically each frame for exact timeline scrubbing
    world.rayTracedQuad.visible = true;
    world.starStage.group.visible = false;
    world.spacetimeStage.group.visible = false;
    world.craft001.group.visible = false;
    world.craft001.tidalVectorsGroup.visible = false;
    world.clocksStage.group.visible = false;
    world.jetsStage.group.visible = false;
    world.observatoryStage.group.visible = false;
    world.quantumStage.group.visible = false;

    const u = world.bhUniforms;
    u.uTime.value = globalTimeSec;
    u.uDiskOpacity.value = 1.0;
    u.uDiskTempBoost.value = 0.0;
    u.uDiskOuterRadius.value = MASTER_BLACK_HOLE_CONFIG.diskOuterRadius;
    u.uLensingStrength.value = 1.0;
    u.uStarDensity.value = 1.0;
    u.uNebulaBrightness.value = 1.0;
    u.uPhotonRingBoost.value = 0.45;
    u.uJetGlow.value = 0.0;
    u.uQuantumHorizonMix.value = 0.0;
    u.uGalaxyPullback.value = 0.0;
    u.uAnatomyOverlay.value = 0.0;

    switch (seq) {
      // ======================================================================
      // SEQ 01 (00:00–00:30): THE FIRST ENCOUNTER (MANDATORY PROOF GATE!)
      // Deep space -> monumental ray-traced reveal of BH_PRIMARY showing:
      //  - Physically flat equatorial accretion disk bent over top & bottom
      //  - Relativistic Doppler beaming (blue-white left vs amber-red right)
      //  - Dark black hole shadow (~2.6 r_s) + razor-sharp photon ring
      //  - Gravitationally lensed starfield & galactic band
      // ======================================================================
      case 0: {
        const reveal = smoothstep(0.0, 5.5, t);
        u.uDiskOpacity.value = lerp(0.88, 1.0, reveal);
        u.uPhotonRingBoost.value = 0.55;
        u.uNebulaBrightness.value = 1.1;

        // Smooth monumental cinematic orbit & approach (no sudden cuts!)
        const p = t / 30.0;
        const az = lerp(-0.52, 0.36, smoothstep(0, 1, p));
        const dist = lerp(22.5, 14.8, smoothstep(0, 0.94, p));
        const elevDeg = lerp(15.5, 10.2, smoothstep(0.15, 0.85, p));
        const elev = THREE.MathUtils.degToRad(elevDeg);

        _camPos.set(
          Math.sin(az) * Math.cos(elev) * dist,
          Math.sin(elev) * dist,
          Math.cos(az) * Math.cos(elev) * dist,
        );
        // Subtle compositional shift early, locking cleanly on BH_PRIMARY
        _camTarget.set(lerp(-1.2, 0.0, smoothstep(0, 6.0, t)), lerp(0.5, 0.0, smoothstep(0, 6.0, t)), 0);
        camera.fov = lerp(42, 38, smoothstep(0, 1, p));
        break;
      }

      // ======================================================================
      // SEQ 02 (00:30–01:00): THE DEATH OF A MASSIVE STAR
      // 0–13.5s: Blue supergiant with 90-deg nuclear fusion cutaway (H/He/C/O/Si/Fe)
      //          and outward radiation pressure vs inward gravity vectors
      // 13.5–19.5s: Iron core destabilises -> inward gravitational collapse
      // 19.5–25.0s: Asymmetric core-collapse supernova shockwave & ejecta
      // 25.0–30.0s: Expanding nebular remnant revealing compact core (neutron star vs BH)
      // ======================================================================
      case 1: {
        u.uLensingStrength.value = 0.0;
        u.uDiskOpacity.value = 0.0;
        u.uStarDensity.value = 1.15;
        world.starStage.group.visible = true;

        const st = world.starStage;
        st.outerShell.visible = t < 20.4;
        st.cutawayCoreGroup.visible = t < 20.2;
        st.pressureArrows.visible = t < 15.2;
        st.gravityArrows.visible = t < 19.6;
        st.supernovaShell.visible = t >= 19.0;
        st.supernovaRays.visible = t >= 19.2;
        st.remnantCore.visible = t >= 23.0;

        // Orient the 90-degree missing wedge (phi = -PI/4..+PI/4 -> -X in Three.js SphereGeometry)
        // directly toward the +Z camera (rotation.y = +PI/2) so all concentric H/He/C/O/Si/Fe shells shine!
        const spin = Math.PI * 0.52 + (t - 7.0) * 0.022;
        st.outerShell.rotation.set(0.16, spin, 0);
        st.cutawayCoreGroup.rotation.set(0.16, spin, 0);

        // Balance phase -> collapse phase
        const collapse = smoothstep(13.5, 19.4, t);
        const coreScale = lerp(1.0, 0.24, collapse);
        const shellScale = lerp(1.0, 0.42, Math.pow(collapse, 1.5));
        st.ironCore.scale.setScalar(coreScale);
        for (let i = 0; i < st.fusionShells.length; i++) {
          const lag = clamp01(collapse * (1.0 + i * 0.12));
          st.fusionShells[i].scale.setScalar(lerp(1.0, 0.34, lag));
        }
        st.outerShell.scale.setScalar(shellScale);

        // Outward radiation pressure weakens while inward gravity vectors surge!
        const pressFade = 1.0 - smoothstep(11.5, 15.0, t);
        st.pressureArrows.scale.setScalar(Math.max(0.01, pressFade));
        const gravScale = lerp(1.0, 0.56, collapse);
        st.gravityArrows.scale.setScalar(gravScale);

        // Supernova Fresnel plasma shockwave expansion
        if (t >= 19.0) {
          const snU = smoothstep(19.0, 29.8, t);
          const snRadius = lerp(0.8, 10.2, Math.pow(snU, 0.72));
          st.supernovaShell.scale.setScalar(snRadius);
          const snMat = st.supernovaShell.material as THREE.ShaderMaterial;
          snMat.uniforms.uOpacity.value = smoothstep(19.0, 20.4, t) * (1.0 - smoothstep(23.2, 29.6, t)) * 0.92;

          st.supernovaRays.scale.setScalar(lerp(0.5, 4.4, snU));
          st.supernovaRays.rotation.y = t * 0.08;
          const rMat = st.supernovaRays.material as THREE.PointsMaterial;
          rMat.opacity = smoothstep(19.2, 21.0, t) * (1.0 - smoothstep(26.5, 30.0, t)) * 0.9;
        }

        // Compact remnant emerging at heart of expanding supernova cloud -> morphs cleanly into weak lensing!
        if (t >= 23.0) {
          const remU = smoothstep(23.0, 29.5, t);
          u.uLensingStrength.value = remU * 0.85;
          u.uDiskOpacity.value = remU * 0.35;
          st.remnantCore.visible = remU < 0.45;
          st.remnantCore.scale.setScalar(lerp(0.45, 0.9, remU));
        }

        camera.fov = 40;
        lerp3(_camPos, [-2.4, 2.2, 13.8], [2.2, 1.4, 12.4], smoothstep(0, 30, t));
        _camTarget.set(0, 0, 0);
        break;
      }

      // ======================================================================
      // SEQ 03 (01:00–01:30): GRAVITY AND CURVED SPACETIME
      // 0–15.0s (Part A): Explanatory curvature well (labelled analogy!) +
      //                   orbiting companion star + deflected golden light ray
      // 15.0–30.0s (Part B): Ray-traced BH_PRIMARY with crisp anatomy rings
      //                      distinguishing Event Horizon vs Black Hole Shadow!
      // ======================================================================
      case 2: {
        if (t < 15.0) {
          u.uLensingStrength.value = 0.0;
          u.uDiskOpacity.value = 0.0;
          world.spacetimeStage.group.visible = true;

          const sp = world.spacetimeStage;
          // Companion star orbiting stably around the mass (NOT pulled in like a vacuum!)
          const orbAng = t * 0.55;
          const orbR = 6.8;
          sp.orbitingStar.position.set(
            Math.cos(orbAng) * orbR,
            -5.6 / Math.sqrt(orbR * orbR + 1.85) + 0.32,
            Math.sin(orbAng) * orbR,
          );

          const camU = smoothstep(0, 15.0, t);
          camera.fov = 40;
          lerp3(_camPos, [-12.0, 9.8, 15.2], [7.8, 7.6, 15.8], camU);
          _camTarget.set(0, -1.2, 0);
        } else {
          // Part B: True 3D ray-traced curved spacetime around BH_PRIMARY with anatomy indicators
          const bU = smoothstep(15.0, 30.0, t);
          u.uLensingStrength.value = 1.0;
          u.uDiskOpacity.value = 0.92;
          u.uPhotonRingBoost.value = 0.65;
          u.uAnatomyOverlay.value = smoothstep(16.0, 17.8, t) * (1.0 - smoothstep(28.2, 29.8, t));

          camera.fov = 38;
          const az = lerp(-0.22, 0.28, bU);
          const dist = lerp(13.8, 11.8, bU);
          const elev = THREE.MathUtils.degToRad(lerp(13.0, 10.5, bU));
          _camPos.set(
            Math.sin(az) * Math.cos(elev) * dist,
            Math.sin(elev) * dist,
            Math.cos(az) * Math.cos(elev) * dist,
          );
          _camTarget.set(0, 0, 0);
        }
        break;
      }

      // ======================================================================
      // SEQ 04 (01:30–02:00): THE EVENT HORIZON (POINT OF NO RETURN)
      // Close approach toward BH_PRIMARY tracking hypothetical probe CRAFT_001:
      //  - Monotonic radial descent toward r_s (never returns after crossing!)
      //  - Telemetry beacon & wave pulses visibly redshift & slow for distant observer
      //  - Extreme gravitational lensing & background Einstein ring distortion
      // ======================================================================
      case 3: {
        const approach = smoothstep(0, 30.0, t);
        u.uLensingStrength.value = 1.0;
        u.uDiskOpacity.value = 0.95;
        u.uPhotonRingBoost.value = 0.78;
        u.uStarDensity.value = 1.25;

        // Evaluate deterministic CRAFT_001 state
        const probe = evaluateCraft001State(3, t);
        const rig = world.craft001;
        rig.group.visible = probe.visible;
        if (probe.visible) {
          rig.group.position.set(probe.x, probe.y, probe.z);
          rig.group.lookAt(0, 0, 0);
          rig.bodyGroup.scale.set(0.85, 0.85, 0.85);

          // Redshift the optical beacon color from bright cyan-white -> deep crimson as r -> r_s
          const zShift = clamp01(1.0 - probe.redshiftFactor);
          _tmpColorA.setHex(0x8ae8ff);
          _tmpColorB.setHex(0x9e1808);
          rig.beaconMat.color.lerpColors(_tmpColorA, _tmpColorB, zShift);
          rig.beaconMat.emissive.lerpColors(_tmpColorA, _tmpColorB, zShift);
          rig.beaconMat.emissiveIntensity = lerp(2.2, 0.35, zShift);

          // Expanding outgoing telemetry signal rings slowing & reddening near the horizon
          const pulseSpeed = lerp(1.6, 0.38, zShift);
          for (let i = 0; i < rig.signalPulses.length; i++) {
            const pMesh = rig.signalPulses[i];
            const phase = ((t * pulseSpeed + i * 0.25) % 1.0);
            pMesh.position.set(0.45 + phase * 2.4, 0, 0);
            pMesh.scale.setScalar(0.5 + phase * 1.9);
            const pMat = pMesh.material as THREE.MeshBasicMaterial;
            pMat.color.lerpColors(_tmpColorA, _tmpColorB, Math.min(1, zShift + phase * 0.2));
            pMat.opacity = (1.0 - phase) * lerp(0.82, 0.14, zShift);
          }
        }

        // Camera sweeps smoothly closer to the event horizon shadow (framing both BH & CRAFT_001)
        camera.fov = lerp(39, 44, approach);
        const dist = lerp(12.6, 7.6, smoothstep(0, 0.94, approach));
        const az = lerp(0.32, -0.18, approach);
        const elev = THREE.MathUtils.degToRad(lerp(11.5, 6.2, approach));
        _camPos.set(
          Math.sin(az) * Math.cos(elev) * dist,
          Math.sin(elev) * dist,
          Math.cos(az) * Math.cos(elev) * dist,
        );
        _camTarget.set(lerp(1.4, 0.0, smoothstep(0.2, 0.85, approach)), 0.15, 0);
        break;
      }

      // ======================================================================
      // SEQ 05 (02:00–02:30): TIME DILATION AND TIDAL FORCES
      // 0–14.5s (Part A): Dual Relativistic Clocks (CLOCK_NEAR vs CLOCK_FAR)
      //                   driven by exact d(tau)/dt = sqrt(1 - r_s/r) +
      //                   redshifted telemetry pulses over ray-traced BH backdrop
      // 14.5–30.0s (Part B): Clean scientific Tidal Spaghettification model
      //                      elongating CRAFT_001 radially & compressing laterally
      // ======================================================================
      case 4: {
        u.uLensingStrength.value = 1.0;
        u.uDiskOpacity.value = 0.78;
        u.uPhotonRingBoost.value = 0.4;

        if (t < 14.5) {
          world.clocksStage.group.visible = true;
          const cl = world.clocksStage;

          // Exact Schwarzschild gravitational time dilation rate for CLOCK_NEAR at r = 1.38 r_s (~0.525x rate!)
          const dilation = computeGravitationalTimeDilation(1.38);
          const farSecAngle = -(t * (Math.PI * 2)) / 6.0;
          const nearSecAngle = farSecAngle * dilation;

          cl.farSecondHand.rotation.z = farSecAngle;
          cl.farMinuteHand.rotation.z = farSecAngle / 12.0;
          cl.nearSecondHand.rotation.z = nearSecAngle;
          cl.nearMinuteHand.rotation.z = nearSecAngle / 12.0;

          // Pulses travelling from CLOCK_NEAR (-1.2) -> CLOCK_FAR (+1.2), visibly shifting red -> amber
          for (let i = 0; i < cl.pulseStream.length; i++) {
            const p = cl.pulseStream[i];
            const frac = ((t * 0.42 + i / cl.pulseStream.length) % 1.0);
            p.position.set(lerp(-1.25, 1.25, frac), 0.25 + Math.sin(frac * Math.PI * 2) * 0.08, 0.2);
            const mat = p.material as THREE.MeshBasicMaterial;
            _tmpColorA.setHex(0x7ae2ff);
            _tmpColorB.setHex(0xff7838);
            mat.color.lerpColors(_tmpColorA, _tmpColorB, frac);
            mat.opacity = Math.sin(frac * Math.PI) * 0.9;
          }

          // Offset BH cleanly behind CLOCK_NEAR on the left so visual causality is immediately intuitive!
          camera.fov = 38;
          _camPos.set(0.0, 0.9, 13.8);
          _camTarget.set(0.0, 0.15, 0.0);
          cl.group.position.set(0, 0, 5.2);
        } else {
          // Part B: Tidal Forces & Spaghettification explanatory model (CRAFT_001)
          const probe = evaluateCraft001State(4, t);
          const rig = world.craft001;
          rig.group.visible = true;
          rig.tidalVectorsGroup.visible = true;
          for (const p of rig.signalPulses) {
            (p.material as THREE.MeshBasicMaterial).opacity = 0;
          }

          rig.group.position.set(probe.x + 1.15, 0.25, 5.4);
          rig.group.rotation.set(0, 0, 0);
          // Apply authentic radial stretching (X axis toward BH on left) & lateral compression (Y/Z)!
          rig.bodyGroup.scale.set(
            probe.radialStretch * 0.95,
            probe.lateralCompression * 0.95,
            probe.lateralCompression * 0.95,
          );
          rig.beaconMat.color.setHex(0xffaa55);
          rig.beaconMat.emissive.setHex(0xff8438);
          rig.beaconMat.emissiveIntensity = 1.6;

          const uB = smoothstep(14.5, 30.0, t);
          camera.fov = 38;
          // Frame BH_PRIMARY on the left and CRAFT_001 stretching radially on the right!
          _camPos.set(lerp(2.4, 1.9, uB), 1.6, 13.4);
          _camTarget.set(lerp(1.4, 1.1, uB), 0.15, 0.0);
        }
        break;
      }

      // ======================================================================
      // SEQ 06 (02:30–03:00): ACCRETION DISKS AND RELATIVISTIC JETS
      // Brilliant supermassive AGN disk + 3D helical Blandford-Znajek magnetic
      // field lines launching twin collimated jets strictly OUTSIDE the horizon
      // ======================================================================
      case 5: {
        const p = smoothstep(0, 30.0, t);
        u.uLensingStrength.value = 1.0;
        u.uDiskOpacity.value = 1.0;
        u.uDiskTempBoost.value = lerp(0.35, 0.65, p);
        u.uDiskOuterRadius.value = 10.6;
        u.uPhotonRingBoost.value = 0.62;
        u.uJetGlow.value = smoothstep(4.5, 11.0, t) * 1.15;

        const jets = world.jetsStage;
        jets.group.visible = t >= 4.0;
        if (jets.group.visible) {
          const jetLaunch = smoothstep(4.0, 12.5, t);
          jets.northJetGroup.scale.set(1.0, Math.max(0.05, jetLaunch), 1.0);
          jets.southJetGroup.scale.set(1.0, Math.max(0.05, jetLaunch), 1.0);
          jets.helixGroup.scale.set(1.0, Math.max(0.05, jetLaunch), 1.0);
          jets.helixGroup.rotation.y = globalTimeSec * 0.85;

          // Relativistic plasma knots racing outward along north & south polar axes (|y| >= 2.1 r_s)
          for (let i = 0; i < jets.shockKnots.length; i++) {
            const sign = i % 2 === 0 ? 1 : -1;
            const phase = ((globalTimeSec * 0.68 + i * 0.17) % 1.0);
            const y = sign * (2.1 + phase * 14.5 * jetLaunch);
            jets.shockKnots[i].position.set(0, y, 0);
            jets.shockKnots[i].scale.setScalar(lerp(0.65, 1.55, phase));
          }
        }

        // Camera glides from close luminous accretion disk out to sweeping galactic-scale AGN jet reveal!
        camera.fov = lerp(38, 46, p);
        const dist = lerp(11.6, 22.8, smoothstep(0.18, 0.95, p));
        const az = lerp(-0.35, 0.42, p);
        const elev = THREE.MathUtils.degToRad(lerp(13.5, 18.0, p));
        _camPos.set(
          Math.sin(az) * Math.cos(elev) * dist,
          Math.sin(elev) * dist,
          Math.cos(az) * Math.cos(elev) * dist,
        );
        _camTarget.set(0, 0, 0);
        break;
      }

      // ======================================================================
      // SEQ 07 (03:00–03:30): OBSERVING THE INVISIBLE
      // 0–8.5s (Part A): Earth-sized EHT VLBI global radio observatory network
      // 8.5–17.5s (Part B): Authentic labelled 1.3 mm EHT radio observations
      //                     M87* (2019) & Sagittarius A* (2022) — clearly
      //                     distinguished from 3D simulations!
      // 17.5–30.0s (Part C): GW150914 Binary Black Hole inspiral -> merger ->
      //                      ringdown + quadrupole gravitational-wave ripples
      //                      & oscillating free-falling test-particle ring
      // ======================================================================
      case 6: {
        u.uLensingStrength.value = 0.0;
        u.uDiskOpacity.value = 0.0;
        u.uStarDensity.value = 1.1;

        const obs = world.observatoryStage;
        obs.group.visible = true;
        obs.vlbiEarthGroup.visible = t < 8.5;
        obs.ehtGalleryGroup.visible = t >= 8.5 && t < 17.5;
        obs.mergerGroup.visible = t >= 17.5;

        if (t < 8.5) {
          // Part A: Earth VLBI globe centered on Americas, Atlantic, Chile & Europe EHT baselines!
          const uA = smoothstep(0, 8.5, t);
          obs.earthMesh.rotation.y = lerp(-0.55, 0.25, uA);
          obs.earthMesh.rotation.x = 0.22;
          camera.fov = 38;
          lerp3(_camPos, [-1.8, 1.8, 12.2], [1.2, 1.2, 11.4], uA);
          _camTarget.set(0, 0.15, 0);
        } else if (t < 17.5) {
          // Part B: Dual EHT 1.3 mm radio observation showcase plates (M87* 2019 & Sgr A* 2022)
          const uB = smoothstep(8.5, 17.5, t);
          obs.m87Plate.rotation.y = lerp(0.14, 0.05, uB);
          obs.sgrAPlate.rotation.y = lerp(-0.14, -0.05, uB);
          camera.fov = 38;
          lerp3(_camPos, [0.0, 0.2, 11.4], [0.0, 0.12, 10.2], uB);
          _camTarget.set(0, 0.05, 0);
        } else {
          // Part C: Binary Black Hole Merger & Quadrupole Spacetime Ripples (GW150914)
          const mt = t - 17.5; // 0..12.5s
          const mergeAt = 7.4; // Merger happens at t = 24.9s (aligned with GW chirp sonification!)
          const merged = mt >= mergeAt;

          obs.bh1.visible = !merged;
          obs.bh2.visible = !merged;
          obs.mergedRemnant.visible = merged;

          if (!merged) {
            const insp = clamp01(mt / mergeAt);
            const sep = lerp(3.45, 0.42, Math.pow(insp, 1.35));
            // Accelerating inspiral angular frequency (chirp!)
            const phase = mt * 2.1 + Math.pow(insp, 2.8) * 14.5;
            obs.bh1.position.set(Math.cos(phase) * sep * 0.46, 0, Math.sin(phase) * sep * 0.46);
            obs.bh2.position.set(-Math.cos(phase) * sep * 0.54, 0, -Math.sin(phase) * sep * 0.54);
            obs.gwUniforms.uChirpIntensity.value = insp;
            obs.gwUniforms.uMergerFlash.value = smoothstep(0.84, 1.0, insp);
          } else {
            const rt = mt - mergeAt;
            const ringScale = 1.0 + 0.14 * Math.exp(-rt * 2.4) * Math.cos(rt * 18.0);
            obs.mergedRemnant.scale.set(ringScale, 1.0 / ringScale, ringScale);
            obs.gwUniforms.uChirpIntensity.value = Math.max(0.25, 1.0 - rt * 0.16);
            obs.gwUniforms.uMergerFlash.value = Math.exp(-rt * 2.1);
          }
          obs.gwUniforms.uTime.value = mt;

          // Authentic quadrupole plus-polarization oscillation on free-falling test-particle ring!
          const strainAmp = merged
            ? 0.55 * Math.exp(-(mt - mergeAt) * 0.55)
            : lerp(0.18, 0.65, clamp01(mt / mergeAt));
          const strainWave = Math.sin(mt * (merged ? 7.5 : 5.0 + (mt / mergeAt) * 5.0));
          const baseRingR = 6.4;
          for (let i = 0; i < obs.testParticleRing.length; i++) {
            const ang = (i / obs.testParticleRing.length) * Math.PI * 2;
            const rx = baseRingR * (1.0 + strainAmp * 0.16 * strainWave);
            const rz = baseRingR * (1.0 - strainAmp * 0.16 * strainWave);
            obs.testParticleRing[i].position.set(Math.cos(ang) * rx, 0.14, Math.sin(ang) * rz);
          }

          const camC = smoothstep(17.5, 30.0, t);
          camera.fov = 42;
          lerp3(_camPos, [0.0, 11.2, 13.8], [3.2, 9.8, 12.6], camC);
          _camTarget.set(0, -0.35, 0);
        }
        break;
      }

      // ======================================================================
      // SEQ 08 (03:30–04:00): THE FRONTIERS OF PHYSICS & FINAL TITLE CARD
      // 0–13.5s: Ray-traced horizon + labelled theoretical quantum-gravity &
      //          Hawking frontier shimmer (unresolved physics!)
      // 13.5–30.0s: Serene cosmic pullback into deep-field galaxies placing
      //             BH_PRIMARY in lower two-thirds beneath the 4-line title card!
      // ======================================================================
      case 7:
      default: {
        const qMix = smoothstep(1.2, 4.2, t) * (1.0 - smoothstep(11.0, 14.5, t));
        const pullback = smoothstep(12.5, 29.5, t);

        u.uLensingStrength.value = 1.0;
        u.uDiskOpacity.value = lerp(0.95, 0.9, pullback);
        u.uPhotonRingBoost.value = lerp(0.65, 0.55, pullback);
        u.uQuantumHorizonMix.value = qMix;
        u.uGalaxyPullback.value = smoothstep(14.0, 26.0, t);
        u.uStarDensity.value = lerp(1.1, 1.35, pullback);

        const qStage = world.quantumStage;
        qStage.group.visible = qMix > 0.02;
        if (qStage.group.visible) {
          qStage.latticeSphere.rotation.set(t * 0.12, t * 0.18, 0);
          const lMat = qStage.latticeSphere.material as THREE.MeshBasicMaterial;
          lMat.opacity = qMix * 0.24;
          qStage.virtualPairsGroup.rotation.z = t * 0.22;
          qStage.virtualPairsGroup.scale.setScalar(0.95 + 0.08 * Math.sin(t * 2.2));
        }

        // Pull gracefully back and aim target UP (+2.4 y) so BH_PRIMARY sits cleanly in the
        // LOWER TWO-THIRDS of the screen while the UPPER 42% frames deep space for the 4-line title!
        camera.fov = lerp(38, 43, pullback);
        const dist = lerp(11.2, 21.5, pullback);
        const az = lerp(-0.14, 0.22, pullback);
        const elev = THREE.MathUtils.degToRad(lerp(11.0, 14.5, pullback));
        _camPos.set(
          Math.sin(az) * Math.cos(elev) * dist,
          Math.sin(elev) * dist,
          Math.cos(az) * Math.cos(elev) * dist,
        );
        _camTarget.set(0, lerp(0.0, 2.85, smoothstep(16.5, 25.5, t)), 0);
        break;
      }
    }

    camera.position.copy(_camPos);
    camera.lookAt(_camTarget);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();

    // Sync exact world-space camera ray basis into the GLSL Gravitational Ray-Tracing Shader!
    camera.getWorldDirection(_camDir);
    _camRight.setFromMatrixColumn(camera.matrixWorld, 0).normalize();
    _camUp.setFromMatrixColumn(camera.matrixWorld, 1).normalize();

    u.uCamPos.value.copy(camera.position);
    u.uCamDir.value.copy(_camDir);
    u.uCamRight.value.copy(_camRight);
    u.uCamUp.value.copy(_camUp);
    u.uFovTan.value = Math.tan(THREE.MathUtils.degToRad(camera.fov) * 0.5);
    u.uAspect.value = camera.aspect || 16 / 9;
  };

  return {
    group: world.root,
    update,
  };
}
