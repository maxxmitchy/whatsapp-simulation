import * as THREE from 'three';
import {
  applyEliasFace,
  applyEliasKneelPose,
  applyEliasWalkCycle,
  applyPipWalkCycle,
  createMrEliasRig,
  createPipRobotRig,
  resetEliasPose,
  resetPipPose,
  setPipBatteryVisuals,
  updatePipFace,
  type MrEliasRig,
  type PipRobotRig,
  type TrackResourceFn,
} from './lastSparkCharacters';
import {
  createAbandonedCinemaSet,
  updateAnnaFilmScreen,
  updateCinemaDust,
  type AbandonedCinemaSet,
} from './lastSparkEnvironment';

export const LAST_SPARK_SHOT_COUNT = 8;
export const LAST_SPARK_SHOT_DURATION_SEC = 15;
export const LAST_SPARK_TOTAL_DURATION_MS = LAST_SPARK_SHOT_COUNT * LAST_SPARK_SHOT_DURATION_SEC * 1000;

export interface LastSparkFilmRig {
  cinema: AbandonedCinemaSet;
  pip: PipRobotRig;
  elias: MrEliasRig;
  heroFillLight: THREE.PointLight;
  warmRimLight: THREE.PointLight;
  tmpCamPos: THREE.Vector3;
  tmpCamLook: THREE.Vector3;
  tmpVecA: THREE.Vector3;
  tmpVecB: THREE.Vector3;
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function smooth01(t: number, start: number, end: number): number {
  if (end <= start) return t >= end ? 1 : 0;
  const u = clamp01((t - start) / (end - start));
  return u * u * (3 - 2 * u);
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * clamp01(t);
}

function periodicBlink(sec: number, period = 3.8, offset = 0.6): number {
  const phase = (sec + offset) % period;
  if (phase > 0.16) return 0;
  return Math.sin((phase / 0.16) * Math.PI);
}

/**
 * Instantiates the complete locked 3D production stage for THE LAST SPARK:
 * - Reusable Abandoned Cinema Set + 35mm Projector + "For the day you forget" Film Reel
 * - Reusable Locked Pip 3D Character Rig
 * - Reusable Locked Mr. Elias 3D Character Rig
 */
export function buildLastSparkFilmRig(scene: THREE.Scene, track: TrackResourceFn): LastSparkFilmRig {
  scene.background = new THREE.Color('#070b14');
  scene.fog = new THREE.FogExp2('#090e1a', 0.032);

  const cinema = createAbandonedCinemaSet(track);
  scene.add(cinema.root);

  const pip = createPipRobotRig(track);
  scene.add(pip.root);

  const elias = createMrEliasRig(track);
  scene.add(elias.root);

  // Subtle soft character key fill so facial expressions & textures remain legible in dark moods
  const heroFillLight = new THREE.PointLight(0x9bc5e8, 0.85, 8.5, 1.6);
  heroFillLight.position.set(1.2, 2.2, 1.6);
  scene.add(heroFillLight);

  const warmRimLight = new THREE.PointLight(0xffc978, 0.55, 10, 1.5);
  warmRimLight.position.set(-1.5, 2.4, -2.5);
  scene.add(warmRimLight);

  return {
    cinema,
    pip,
    elias,
    heroFillLight,
    warmRimLight,
    tmpCamPos: new THREE.Vector3(),
    tmpCamLook: new THREE.Vector3(),
    tmpVecA: new THREE.Vector3(),
    tmpVecB: new THREE.Vector3(),
  };
}

function setProjectorState(
  rig: LastSparkFilmRig,
  opts: {
    running: boolean;
    warmup: number; // 0..1
    sparking: number; // 0..1
    repaired: boolean;
    leverAngle: number;
    filmSec: number;
  },
): void {
  const proj = rig.cinema.projector;
  const w = clamp01(opts.warmup);
  const flicker = opts.running ? 0.94 + Math.sin(opts.filmSec * 42) * 0.06 : 1;

  // Drive gear & loose copper conduit visual continuity
  proj.driveGear.position.x = opts.repaired ? 0.185 : 0.215;
  proj.driveGear.rotation.z = Math.PI / 2 + (opts.repaired ? 0 : 0.22);
  if (opts.running) {
    proj.driveGear.rotation.x = opts.filmSec * 6.5;
    proj.upperSpindle.rotation.z = -opts.filmSec * 2.1;
    proj.lowerReel.rotation.z = -opts.filmSec * 2.4;
  } else {
    proj.driveGear.rotation.x = 0.2;
    proj.upperSpindle.rotation.z = 0;
    proj.lowerReel.rotation.z = 0;
  }

  proj.looseConduit.rotation.z = opts.repaired ? 0.04 : 0.42;
  proj.looseConduit.position.x = opts.repaired ? 0.19 : 0.23;
  proj.lever.rotation.x = opts.leverAngle;

  // Electrical sparks when broken or igniting
  const sparkActive = opts.sparking > 0.05;
  proj.sparkGroup.visible = sparkActive;
  if (sparkActive) {
    const s = 0.55 + Math.abs(Math.sin(opts.filmSec * 58)) * 0.9;
    proj.sparkGroup.scale.setScalar(s * opts.sparking);
    proj.sparkGroup.rotation.z = opts.filmSec * 19;
  }
  proj.sparkLight.intensity = sparkActive ? 6.5 * opts.sparking * (0.6 + 0.4 * Math.sin(opts.filmSec * 70)) : 0;

  // Golden volumetric beam & balanced projection lights (no white blowout)
  proj.lensGlowMat.emissiveIntensity = 0.08 + w * 2.1 * flicker;
  proj.beamGroup.visible = w > 0.03;
  proj.beamOuterMat.opacity = w * 0.075 * flicker;
  proj.beamInnerMat.opacity = w * 0.105 * flicker;
  proj.projectorSpotLight.intensity = w * 5.8 * flicker;
  proj.projectorFillLight.intensity = w * 1.15 * flicker;

  // Shift ambient mood from cool abandoned twilight to warm golden cinema light
  rig.cinema.ambientHemi.color.setRGB(
    lerp(0.48, 0.94, w * 0.68),
    lerp(0.66, 0.78, w * 0.68),
    lerp(0.84, 0.56, w * 0.68),
  );
  rig.cinema.ambientHemi.intensity = lerp(1.08, 1.22, w);
  rig.cinema.skylightKey.intensity = lerp(1.42, 0.85, w);
  rig.warmRimLight.intensity = lerp(0.5, 1.35, w) * flicker;
}

function attachReelToSpindle(rig: LastSparkFilmRig, mounted: boolean): void {
  const reel = rig.cinema.heroReel.root;
  const targetParent = mounted ? rig.cinema.projector.upperSpindle : rig.cinema.root;
  if (reel.parent !== targetParent) {
    targetParent.add(reel);
  }
  if (mounted) {
    reel.position.set(0, 0, 0.04);
    reel.rotation.set(0, 0, 0);
    reel.scale.setScalar(1);
  }
}

/**
 * Evaluates exact deterministic 3D choreography, character animation, lighting, props,
 * and cinematic camera framing for any of the 8 shots (`shotIndex: 0..7`, `localTimeMs: 0..15000`).
 */
export function updateLastSparkShot(
  rig: LastSparkFilmRig,
  shotIndex: number,
  localTimeMs: number,
  camera: THREE.PerspectiveCamera,
): void {
  const shot = Math.max(0, Math.min(LAST_SPARK_SHOT_COUNT - 1, Math.floor(shotIndex)));
  const t = Math.max(0, Math.min(LAST_SPARK_SHOT_DURATION_SEC, localTimeMs / 1000));
  const filmSec = shot * LAST_SPARK_SHOT_DURATION_SEC + t;

  resetPipPose(rig.pip);
  resetEliasPose(rig.elias);
  rig.pip.root.visible = true;
  rig.elias.root.visible = true;
  rig.pip.root.scale.setScalar(1);
  rig.elias.root.scale.setScalar(1);
  rig.pip.chestDustMat.opacity = 0.92;
  rig.cinema.heroReel.root.scale.setScalar(1);
  attachReelToSpindle(rig, false);

  let fov = 42;
  const camPos = rig.tmpCamPos;
  const camLook = rig.tmpCamLook;

  // ============================================================================
  // SHOT 01 (0:00–0:15): THE ABANDONED CINEMA & THE DISCOVERY
  // ============================================================================
  if (shot === 0) {
    setProjectorState(rig, { running: false, warmup: 0, sparking: 0, repaired: false, leverAngle: 0, filmSec });
    updateAnnaFilmScreen(rig.cinema, 0, 0);
    updateCinemaDust(rig.cinema, filmSec, 0.08);

    // Hero reel resting on crimson carpet aisle catching a cool skylight glint
    const reelTap = smooth01(t, 8.2, 9.6) - smooth01(t, 9.6, 11.2) * 0.4;
    rig.cinema.heroReel.root.position.set(-0.08, 0.042 + reelTap * 0.025, 0.05);
    rig.cinema.heroReel.root.rotation.set(-Math.PI / 2 + 0.24 + reelTap * 0.22, 0.22, 0.35);

    // Pip emerges from shadowed seats, walks out into the aisle, discovers & inspects the film reel
    const walkP = smooth01(t, 0.4, 6.4);
    const pipX = lerp(-1.38, -0.34, walkP);
    const pipZ = lerp(0.95, 0.26, walkP);
    rig.pip.root.position.set(pipX, 0, pipZ);
    rig.pip.root.rotation.set(0, lerp(2.1, 2.55, walkP), 0);

    if (t < 6.4) {
      applyPipWalkCycle(rig.pip, t * 7.2, 1 - smooth01(t, 5.6, 6.4));
      rig.pip.headGroup.rotation.y = Math.sin(t * 1.4) * 0.38;
      rig.pip.headGroup.rotation.x = -0.14 + Math.sin(t * 0.9) * 0.08;
    } else {
      // Curious crouched inspection + mechanical claw nudge on reel
      const bend = smooth01(t, 6.4, 8.2) * (1 - smooth01(t, 12.0, 13.4));
      const hearElias = smooth01(t, 12.0, 13.6);
      rig.pip.pelvis.position.y = 0.23 - bend * 0.04;
      rig.pip.torso.rotation.x = bend * 0.42;
      rig.pip.headGroup.rotation.x = lerp(0.28 * bend, -0.22, hearElias);
      rig.pip.headGroup.rotation.y = lerp(Math.sin((t - 6.4) * 1.8) * 0.24, -1.55, hearElias);
      rig.pip.headGroup.rotation.z = Math.sin((t - 6.4) * 1.5) * 0.16 * (1 - hearElias);
      // Reach right mechanical arm forward to tap the film reel
      const reach = smooth01(t, 7.6, 9.2) * (1 - smooth01(t, 11.4, 12.6));
      rig.pip.rightShoulder.rotation.x = -1.15 * reach;
      rig.pip.rightElbow.rotation.x = -0.32 - 0.28 * reach;
      rig.pip.leftShoulder.rotation.x = -0.65 * reach;
      rig.pip.antenna.rotation.z = Math.sin(t * 4.5) * 0.1 + hearElias * 0.22;
    }

    setPipBatteryVisuals(rig.pip, 0.85, filmSec);
    updatePipFace(rig.pip, {
      mood: t > 12.1 ? 'startled' : t > 7.8 ? 'eager' : 'curious',
      blink: periodicBlink(t, 3.6, 0.9),
      gazeX: t > 12.1 ? -0.65 : Math.sin(t * 1.2) * 0.25,
      gazeY: t > 12.1 ? 0.35 : -0.35,
      power: 0.95,
    });

    // Mr. Elias enters slowly at the rear doorway (t = 9.5..15s)
    const enterP = smooth01(t, 9.5, 15.0);
    rig.elias.root.position.set(0.68, 0, lerp(7.2, 5.15, enterP));
    rig.elias.root.rotation.set(0, Math.PI, 0); // Facing -Z into the cinema
    applyEliasWalkCycle(rig.elias, t * 3.4, enterP > 0.01 ? 0.72 : 0);
    rig.elias.headGroup.rotation.y = Math.sin(t * 0.7) * 0.34;
    rig.elias.headGroup.rotation.x = -0.1;
    applyEliasFace(rig.elias, { mood: 'weary', blink: periodicBlink(t, 4.4, 1.2), gazeX: 0, gazeY: 0.1, tears: 0 });

    // Cinematic Crane-In from high wide establishing shot down to front-3/4 close-up of Pip's glowing eyes & reel!
    const craneA = smooth01(t, 0, 8.2);
    const rackToElias = smooth01(t, 11.8, 15.0);
    camPos.set(
      lerp(4.4, 0.42, craneA) + rackToElias * 0.28,
      lerp(4.2, 0.48, craneA) + rackToElias * 0.22,
      lerp(4.6, -0.78, craneA) - rackToElias * 0.25,
    );
    camLook.set(
      lerp(-0.35, -0.24, craneA) + rackToElias * 0.35,
      lerp(1.55, 0.32, craneA) + rackToElias * 0.32,
      lerp(-3.8, 0.18, craneA) + rackToElias * 1.45,
    );
    fov = lerp(46, 38, craneA);
    rig.heroFillLight.position.set(0.5, 1.2, -0.6);
    rig.heroFillLight.intensity = 1.05;
  }

  // ============================================================================
  // SHOT 02 (0:15–0:30): STRUGGLE AT THE BROKEN PROJECTOR & SPARKS
  // ============================================================================
  else if (shot === 1) {
    const sparkWindow = smooth01(t, 8.7, 9.0) * (1 - smooth01(t, 10.1, 10.6));
    const leverPull = smooth01(t, 7.6, 8.7) * (1 - smooth01(t, 9.4, 10.4) * 0.5);
    setProjectorState(rig, {
      running: false,
      warmup: 0,
      sparking: sparkWindow,
      repaired: false,
      leverAngle: -leverPull * 0.62,
      filmSec,
    });
    updateAnnaFilmScreen(rig.cinema, 0, 0);
    updateCinemaDust(rig.cinema, filmSec, 0.1);

    // Pip carries heavy film reel up to the 35mm projector pedestal (0..5.8s), pulls lever (7.6..8.7s),
    // gets zapped, stumbles backward onto carpet (9.0..11.8s), recovers with determination (12.0..15.0s)
    const carryP = smooth01(t, 0, 5.6);
    const stumbleP = smooth01(t, 9.0, 10.6);
    const recoverP = smooth01(t, 12.2, 14.6);
    const fallenState = stumbleP * (1 - recoverP);

    const pipX = lerp(-0.14, 0.44, carryP) + stumbleP * 0.34 - recoverP * 0.08;
    const pipZ = lerp(0.55, 2.28, carryP) + stumbleP * 0.48;
    rig.pip.root.position.set(pipX, 0, pipZ);
    rig.pip.root.rotation.set(0, lerp(0.32, -1.35, smooth01(t, 4.8, 6.8)), 0);

    if (t < 5.6) {
      applyPipWalkCycle(rig.pip, t * 6.4, 0.95);
      // Heavy straining lean holding the metal reel in both mechanical claws
      rig.pip.torso.rotation.x = 0.24;
      rig.pip.leftShoulder.rotation.x = -1.15;
      rig.pip.rightShoulder.rotation.x = -1.15;
      rig.pip.leftElbow.rotation.x = -0.45;
      rig.pip.rightElbow.rotation.x = -0.45;
      rig.pip.headGroup.rotation.x = -0.15;
      // Reel held right between Pip's mechanical claws
      rig.cinema.heroReel.root.position.set(pipX + 0.14, 0.34 + Math.abs(Math.sin(t * 6.4)) * 0.02, pipZ + 0.2);
      rig.cinema.heroReel.root.rotation.set(0.2, rig.pip.root.rotation.y, 0.08);
    } else {
      // Reel rests propped neatly against the projector base
      rig.cinema.heroReel.root.position.set(0.34, 0.19, 2.02);
      rig.cinema.heroReel.root.rotation.set(-0.24, 0.55, 0.04);

      if (t < 9.0) {
        // Reaching up eagerly to pull the projector's brass lever
        const reach = smooth01(t, 5.8, 8.2);
        rig.pip.pelvis.position.y = 0.23 + reach * 0.04;
        rig.pip.torso.rotation.x = -0.12 * reach;
        rig.pip.leftShoulder.rotation.x = -2.25 * reach;
        rig.pip.leftElbow.rotation.x = -0.15;
        rig.pip.rightShoulder.rotation.x = -0.75 * reach;
        rig.pip.headGroup.rotation.x = -0.42 * reach;
      } else {
        // Stumble backward onto bottom, legs kicking, then pushing upright!
        rig.pip.pelvis.position.y = lerp(0.23, 0.11, fallenState);
        rig.pip.torso.rotation.x = lerp(0.06, -0.82, fallenState);
        rig.pip.leftHip.rotation.x = -1.15 * fallenState;
        rig.pip.rightHip.rotation.x = -0.95 * fallenState;
        rig.pip.leftKnee.rotation.x = 0.35 * fallenState;
        rig.pip.rightKnee.rotation.x = 0.52 * fallenState;
        rig.pip.leftShoulder.rotation.x = lerp(-0.3, -1.35, fallenState);
        rig.pip.rightShoulder.rotation.x = lerp(-0.3, -1.15, fallenState);
        // Shake head dizzily while recovering
        const shake = smooth01(t, 11.4, 12.2) * (1 - smooth01(t, 13.0, 13.8));
        rig.pip.headGroup.rotation.y = Math.sin(t * 22) * 0.42 * shake + recoverP * 0.45;
        rig.pip.headGroup.rotation.x = lerp(0.18, -0.25, recoverP);
      }
    }

    setPipBatteryVisuals(rig.pip, sparkWindow > 0.2 ? 0.42 : 0.82, filmSec);
    updatePipFace(rig.pip, {
      mood: t >= 8.9 && t < 12.4 ? 'startled' : t >= 12.4 ? 'determined' : 'eager',
      blink: periodicBlink(t, 3.3, 0.4),
      gazeX: t >= 12.4 ? -0.55 : 0.1,
      gazeY: t < 9.0 ? 0.45 : t >= 12.4 ? 0.35 : 0,
      power: sparkWindow > 0.2 ? 0.65 : 0.92,
    });

    // Mr. Elias strolls slowly past in the background, looking wistfully around the cinema
    const eliasWalk = smooth01(t, 0, 14.5);
    rig.elias.root.position.set(lerp(0.65, -0.68, eliasWalk), 0, lerp(5.1, 1.55, eliasWalk));
    rig.elias.root.rotation.set(0, Math.PI + lerp(0.28, -0.22, eliasWalk), 0);
    applyEliasWalkCycle(rig.elias, t * 3.1, 1 - smooth01(t, 13.6, 15.0));
    rig.elias.headGroup.rotation.y = Math.sin(t * 0.6) * 0.42;
    rig.elias.headGroup.rotation.x = -0.18 + Math.sin(t * 0.45) * 0.08;
    applyEliasFace(rig.elias, { mood: 'weary', blink: periodicBlink(t, 4.1, 1.5), gazeX: 0.2, gazeY: 0.2, tears: 0 });

    // Low-angle tracking shot gliding alongside Pip toward the looming broken projector
    const trackP = smooth01(t, 0, 8.6);
    const pullP = smooth01(t, 8.8, 14.5);
    camPos.set(
      lerp(1.42, 1.68, trackP) + pullP * 0.45,
      lerp(0.54, 0.88, trackP) + pullP * 0.18,
      lerp(0.82, 3.05, trackP) + pullP * 0.48,
    );
    camLook.set(
      lerp(0.05, 0.26, trackP) - pullP * 0.22,
      lerp(0.45, 0.72, trackP) - pullP * 0.12,
      lerp(0.85, 2.24, trackP),
    );
    fov = lerp(40, 44, pullP);
    rig.heroFillLight.position.set(1.2, 1.6, 2.6);
    rig.heroFillLight.intensity = 1.1;
  }

  // ============================================================================
  // SHOT 03 (0:30–0:45): MR. ELIAS IGNORES PIP — PIP PERSISTS
  // ============================================================================
  else if (shot === 2) {
    setProjectorState(rig, { running: false, warmup: 0, sparking: 0, repaired: false, leverAngle: -0.2, filmSec });
    updateAnnaFilmScreen(rig.cinema, 0, 0);
    updateCinemaDust(rig.cinema, filmSec, 0.08);

    // Film reel sits by projector base until Pip grabs it at t = 11.8s
    const grabP = smooth01(t, 11.6, 13.0);
    const followP = smooth01(t, 13.0, 15.0);

    // Pip hurries over to Elias (0..3.0s), gestures wildly toward projector (3.0..7.5s),
    // droops sadly as Elias walks away (7.5..11.4s), then grabs reel and hobbles after him!
    const approachP = smooth01(t, 0, 2.8);
    const backToReelP = smooth01(t, 10.6, 12.2);
    const pipX = lerp(0.52, -0.05, approachP) + lerp(0, 0.34, backToReelP) - followP * 0.28;
    const pipZ = lerp(2.45, 1.75, approachP) + lerp(0, 0.24, backToReelP) - followP * 1.15;
    rig.pip.root.position.set(pipX, 0, pipZ);

    if (t < 2.8) {
      rig.pip.root.rotation.set(0, -2.35, 0);
      applyPipWalkCycle(rig.pip, t * 8.2, 1.0);
    } else if (t < 7.5) {
      // Enthusiastic waving & pointing back toward the projector
      rig.pip.root.rotation.set(0, -2.1 + Math.sin(t * 2.2) * 0.28, 0);
      rig.pip.pelvis.position.y = 0.23 + Math.abs(Math.sin(t * 5.6)) * 0.028;
      rig.pip.leftShoulder.rotation.x = -2.1 + Math.sin(t * 9.5) * 0.45;
      rig.pip.leftShoulder.rotation.z = 0.38;
      rig.pip.rightShoulder.rotation.x = -1.65 + Math.cos(t * 7.2) * 0.55;
      rig.pip.rightShoulder.rotation.z = -0.35;
      rig.pip.headGroup.rotation.x = -0.36;
      rig.pip.headGroup.rotation.y = Math.sin(t * 3.2) * 0.32;
    } else if (t < 10.8) {
      // Rejected — shoulders & head droop sadly watching Elias leave
      const sadP = smooth01(t, 7.5, 9.2);
      rig.pip.root.rotation.set(0, lerp(-2.1, Math.PI, sadP), 0);
      rig.pip.torso.rotation.x = 0.28 * sadP;
      rig.pip.headGroup.rotation.x = 0.35 * sadP;
      rig.pip.leftShoulder.rotation.z = 0.04;
      rig.pip.rightShoulder.rotation.z = -0.04;
    } else {
      // Determined turn, scoops up reel, hobbles after Elias
      rig.pip.root.rotation.set(0, lerp(0.55, Math.PI, followP), 0);
      applyPipWalkCycle(rig.pip, t * 7.6, 0.95);
      rig.pip.leftShoulder.rotation.x = -1.1 * grabP;
      rig.pip.rightShoulder.rotation.x = -1.1 * grabP;
    }

    if (grabP < 0.35) {
      rig.cinema.heroReel.root.position.set(0.34, 0.19, 2.02);
      rig.cinema.heroReel.root.rotation.set(-0.24, 0.55, 0.04);
    } else {
      rig.cinema.heroReel.root.position.set(pipX, 0.34, pipZ - 0.2);
      rig.cinema.heroReel.root.rotation.set(0.18, rig.pip.root.rotation.y, 0.05);
    }

    setPipBatteryVisuals(rig.pip, t > 7.5 && t < 11.2 ? 0.48 : 0.78, filmSec);
    updatePipFace(rig.pip, {
      mood: t < 7.4 ? 'eager' : t < 11.0 ? 'sad' : 'determined',
      blink: periodicBlink(t, 3.2, 0.5),
      gazeX: t < 7.4 ? 0 : 0.15,
      gazeY: t < 7.4 ? 0.55 : t < 11.0 ? -0.4 : 0.15,
      power: t > 7.5 && t < 11.0 ? 0.62 : 0.9,
    });

    // Mr. Elias pauses, looks down wearily, shakes head dismissively, turns and walks away down the aisle
    const walkAwayP = smooth01(t, 7.2, 15.0);
    rig.elias.root.position.set(lerp(-0.62, -0.25, walkAwayP), 0, lerp(1.52, -0.35, walkAwayP));
    const turnAway = smooth01(t, 6.4, 8.0);
    rig.elias.root.rotation.set(0, lerp(1.05, Math.PI, turnAway), 0);
    if (t < 7.2) {
      // Looking down at Pip, subtle dismissive hand wave & slow head shake
      const shakeWindow = smooth01(t, 4.2, 4.8) * (1 - smooth01(t, 6.2, 6.8));
      rig.elias.headGroup.rotation.x = 0.42;
      rig.elias.headGroup.rotation.y = Math.sin(t * 5.2) * 0.34 * shakeWindow;
      const dismissWave = smooth01(t, 4.5, 5.4) * (1 - smooth01(t, 6.2, 7.0));
      rig.elias.rightShoulder.rotation.x = -0.68 * dismissWave;
      rig.elias.rightElbow.rotation.x = -0.65 * dismissWave;
      rig.elias.rightHand.rotation.z = Math.sin(t * 8) * 0.25 * dismissWave;
    } else {
      applyEliasWalkCycle(rig.elias, t * 3.5, 0.85);
      rig.elias.headGroup.rotation.x = 0.08;
    }
    applyEliasFace(rig.elias, {
      mood: t < 6.8 ? 'skeptical' : 'weary',
      blink: periodicBlink(t, 4.0, 0.8),
      gazeX: 0,
      gazeY: t < 6.8 ? -0.55 : 0,
      tears: 0,
    });

    // Over-The-Shoulder past Elias looking down at Pip, then orbiting to low two-shot as Elias departs
    const orbitP = smooth01(t, 5.4, 12.2);
    camPos.set(
      lerp(-1.26, 0.96, orbitP),
      lerp(1.56, 0.66, orbitP),
      lerp(1.94, 0.62, orbitP),
    );
    camLook.set(
      lerp(0.05, -0.05, orbitP),
      lerp(0.42, 0.56, orbitP),
      lerp(1.82, 1.32, orbitP),
    );
    fov = lerp(38, 42, orbitP);
    rig.heroFillLight.position.set(0.4, 1.5, 1.1);
    rig.heroFillLight.intensity = 1.0;
  }

  // ============================================================================
  // SHOT 04 (0:45–1:00): PIP STUMBLES — ELIAS KNEELS & READS "FOR THE DAY YOU FORGET"
  // ============================================================================
  else if (shot === 3) {
    setProjectorState(rig, { running: false, warmup: 0, sparking: 0, repaired: false, leverAngle: -0.2, filmSec });
    updateAnnaFilmScreen(rig.cinema, 0, 0);
    updateCinemaDust(rig.cinema, filmSec, 0.14);

    // Elias walks slowly until t = 4.2s when Pip bumps his shoe, turns back, kneels down (6.2..8.8s),
    // takes the reel and reads "For the day you forget"!
    const eliasStopP = smooth01(t, 0, 4.2);
    const turnBackP = smooth01(t, 4.4, 6.2);
    const kneelP = smooth01(t, 6.2, 8.8);
    const takeReelP = smooth01(t, 9.0, 11.2);

    const eliasX = -0.24;
    const eliasZ = lerp(-0.35, -1.25, eliasStopP);
    rig.elias.root.position.set(eliasX, 0, eliasZ);
    rig.elias.root.rotation.set(0, lerp(Math.PI, 0.08, turnBackP), 0);

    if (t < 4.2) {
      applyEliasWalkCycle(rig.elias, t * 3.5, 1 - smooth01(t, 3.6, 4.2));
    } else {
      applyEliasKneelPose(rig.elias, kneelP);
      // Reaching gently to take and examine the film reel
      const holdAmt = smooth01(t, 8.4, 10.6);
      rig.elias.leftShoulder.rotation.x = -0.82 * holdAmt;
      rig.elias.leftElbow.rotation.x = -0.68 * holdAmt;
      rig.elias.rightShoulder.rotation.x = -0.86 * holdAmt;
      rig.elias.rightElbow.rotation.x = -0.74 * holdAmt;
      // Right hand wipes dust lightly across the tape label at t = 11.2..12.6s
      const wipe = smooth01(t, 11.2, 11.9) * (1 - smooth01(t, 12.1, 12.9));
      rig.elias.rightShoulder.rotation.z = -0.06 + Math.sin(t * 9) * 0.14 * wipe;
      rig.elias.headGroup.rotation.x = lerp(0.18, 0.36, kneelP) - smooth01(t, 12.8, 14.5) * 0.14;
      rig.elias.headGroup.rotation.y = Math.sin(t * 0.8) * 0.06;
    }

    applyEliasFace(rig.elias, {
      mood: t > 11.6 ? 'amazed' : t > 7.2 ? 'curious' : 'weary',
      blink: periodicBlink(t, 4.2, 1.0),
      gazeX: 0,
      gazeY: t > 8.2 ? -0.35 : -0.1,
      tears: smooth01(t, 12.6, 15.0) * 0.25,
    });

    // Pip chases urgently (0..3.6s), stumbles & recovers right beside Elias's boots (3.6..5.2s), holds reel up!
    const chaseP = smooth01(t, 0, 3.6);
    const tripP = smooth01(t, 3.6, 4.3) * (1 - smooth01(t, 4.5, 5.4));
    const pipX = lerp(0.06, -0.44, chaseP);
    const pipZ = lerp(0.68, -0.62, chaseP) - smooth01(t, 3.6, 4.6) * 0.10;
    rig.pip.root.position.set(pipX, 0, pipZ);
    rig.pip.root.rotation.set(0, Math.PI - 0.35, 0);

    if (t < 3.6) {
      applyPipWalkCycle(rig.pip, t * 9.5, 1.15);
      rig.pip.torso.rotation.x = 0.22;
      rig.pip.leftShoulder.rotation.x = -1.15;
      rig.pip.rightShoulder.rotation.x = -1.15;
    } else if (t < 5.4) {
      // Stumble forward onto one knee & catch balance
      rig.pip.pelvis.position.y = 0.23 - tripP * 0.08;
      rig.pip.torso.rotation.x = 0.58 * tripP;
      rig.pip.leftHip.rotation.x = -0.65 * tripP;
      rig.pip.rightHip.rotation.x = 0.45 * tripP;
      rig.pip.leftShoulder.rotation.x = -1.65;
      rig.pip.rightShoulder.rotation.x = -1.65;
    } else {
      // Holding reel up eagerly, then waiting hopefully as Elias inspects it
      const offer = 1 - takeReelP * 0.55;
      rig.pip.pelvis.position.y = 0.23 + Math.sin(t * 3.5) * 0.008;
      rig.pip.leftShoulder.rotation.x = lerp(-0.45, -1.85, offer);
      rig.pip.rightShoulder.rotation.x = lerp(-0.45, -1.85, offer);
      rig.pip.headGroup.rotation.x = -0.32;
      rig.pip.headGroup.rotation.z = Math.sin(t * 1.9) * 0.12;
    }

    // Hero Film Reel passes cleanly from Pip's claws into Elias's hands, completely unobstructed!
    const reelPosA = rig.tmpVecA.set(pipX + 0.12, 0.46 + (t > 5.0 ? 0.12 : 0) - tripP * 0.18, pipZ - 0.18);
    const reelPosB = rig.tmpVecB.set(eliasX + 0.12, 0.78, eliasZ + 0.36);
    rig.cinema.heroReel.root.position.lerpVectors(reelPosA, reelPosB, takeReelP);
    rig.cinema.heroReel.root.rotation.set(
      lerp(-0.22, -0.26, takeReelP),
      lerp(0.55, 0.62, takeReelP),
      0.03,
    );

    setPipBatteryVisuals(rig.pip, 0.76, filmSec);
    updatePipFace(rig.pip, {
      mood: tripP > 0.25 ? 'startled' : t > 9.0 ? 'happy' : 'eager',
      blink: periodicBlink(t, 3.5, 0.2),
      gazeX: 0,
      gazeY: 0.45,
      power: 0.88,
    });

    // Low tracking shot swinging into an intimate close-up showing Elias's face, Pip, AND the full reel label!
    const swingP = smooth01(t, 0, 8.8);
    const pushLabelP = smooth01(t, 9.2, 14.4);
    camPos.set(
      lerp(0.68, 1.05, swingP) - pushLabelP * 0.14,
      lerp(0.50, 0.96, swingP) + pushLabelP * 0.04,
      lerp(1.18, -0.14, swingP) - pushLabelP * 0.14,
    );
    camLook.set(
      lerp(-0.12, -0.20, swingP),
      lerp(0.45, 0.84, swingP) + pushLabelP * 0.04,
      lerp(-0.42, -0.96, swingP),
    );
    fov = lerp(42, 38, pushLabelP);
    rig.heroFillLight.position.set(0.65, 1.45, -0.2);
    rig.heroFillLight.intensity = 1.15;
  }

  // ============================================================================
  // SHOT 05 (1:00–1:15): REPAIRING THE 35MM PROJECTOR TOGETHER
  // ============================================================================
  else if (shot === 4) {
    const mountP = smooth01(t, 0.8, 3.8);
    const repairDone = t >= 8.2;
    const leverPull = smooth01(t, 10.6, 12.1);
    const igniteSpark = smooth01(t, 12.0, 12.3) * (1 - smooth01(t, 12.9, 13.4));
    const warmup = smooth01(t, 12.3, 15.0);

    setProjectorState(rig, {
      running: t >= 12.2,
      warmup,
      sparking: igniteSpark,
      repaired: repairDone,
      leverAngle: lerp(-0.18, -0.78, leverPull),
      filmSec,
    });
    updateAnnaFilmScreen(rig.cinema, Math.max(0, t - 12.3), warmup * 0.75);
    updateCinemaDust(rig.cinema, filmSec, lerp(0.15, 0.75, warmup));

    // Hero reel is lifted by Elias and seated cleanly onto the projector's upper spindle!
    if (t >= 3.8) {
      attachReelToSpindle(rig, true);
    } else {
      attachReelToSpindle(rig, false);
      rig.cinema.heroReel.root.position.set(
        lerp(-0.22, 0.21, mountP),
        lerp(1.12, 1.48, mountP),
        lerp(2.26, 2.21, mountP),
      );
      rig.cinema.heroReel.root.rotation.set(0, lerp(0.4, Math.PI / 2, mountP), 0);
    }

    // Mr. Elias stands beside projector (-0.64, 0, 2.22), leaning in with both hands working skillfully
    rig.elias.root.position.set(-0.66, 0, 2.22);
    rig.elias.root.rotation.set(0, Math.PI * 0.48, 0);
    rig.elias.spine.rotation.x = 0.16;
    const workWave = Math.sin(t * 5.2);
    if (t < 4.0) {
      // Mounting the reel onto upper spindle
      rig.elias.leftShoulder.rotation.x = lerp(-0.9, -1.65, mountP);
      rig.elias.rightShoulder.rotation.x = lerp(-0.9, -1.72, mountP);
      rig.elias.leftElbow.rotation.x = -0.45;
      rig.elias.rightElbow.rotation.x = -0.45;
      rig.elias.headGroup.rotation.x = -0.15;
    } else if (t < 9.6) {
      // Realigning drive gear & tightening tension screw
      rig.elias.leftShoulder.rotation.x = -1.12 + workWave * 0.08;
      rig.elias.rightShoulder.rotation.x = -1.24 - workWave * 0.14;
      rig.elias.leftElbow.rotation.x = -0.62;
      rig.elias.rightElbow.rotation.x = -0.55 + Math.cos(t * 7.5) * 0.16;
      rig.elias.headGroup.rotation.x = 0.14;
      rig.elias.headGroup.rotation.y = lerp(0, 0.25, smooth01(t, 8.2, 9.6));
    } else {
      // Warm nod to Pip to pull the start lever!
      const nod = Math.sin(smooth01(t, 9.6, 11.2) * Math.PI * 2) * 0.18;
      rig.elias.headGroup.rotation.x = 0.1 + nod;
      rig.elias.headGroup.rotation.y = 0.28;
      rig.elias.leftShoulder.rotation.x = -0.55;
      rig.elias.rightShoulder.rotation.x = -0.62;
    }
    applyEliasFace(rig.elias, {
      mood: t > 12.2 ? 'amazed' : t > 9.2 ? 'peaceful' : 'focused',
      blink: periodicBlink(t, 4.3, 0.7),
      gazeX: t > 9.2 ? 0.45 : 0.1,
      gazeY: -0.1,
      tears: 0,
    });

    // Pip stands perched atop the wooden crate (Y = 0.44) right beside the projector holding the conduit,
    // shining its blue chest light on the gears, then excitedly pulls the start lever!
    rig.pip.root.position.set(0.74, 0.44, 2.28);
    rig.pip.root.rotation.set(0, -Math.PI * 0.52, 0);
    if (t < 10.2) {
      // Steadying loose conduit with both claws & bobbing attentively
      rig.pip.torso.rotation.x = 0.14;
      rig.pip.leftShoulder.rotation.x = -1.25 + Math.sin(t * 4) * 0.05;
      rig.pip.rightShoulder.rotation.x = -1.22 - Math.sin(t * 4) * 0.05;
      rig.pip.leftElbow.rotation.x = -0.35;
      rig.pip.rightElbow.rotation.x = -0.35;
      rig.pip.headGroup.rotation.y = Math.sin(t * 1.4) * 0.18;
      rig.pip.headGroup.rotation.x = -0.12;
    } else {
      // Reaching out to pull the red-knobbed brass lever down!
      rig.pip.leftShoulder.rotation.x = lerp(-1.25, -1.72, leverPull);
      rig.pip.rightShoulder.rotation.x = -0.75;
      rig.pip.pelvis.position.y = 0.23 + Math.sin(t * 8) * 0.015 * smooth01(t, 12.2, 14.5);
      rig.pip.headGroup.rotation.y = lerp(0.18, -0.32, smooth01(t, 12.4, 14.5));
    }

    setPipBatteryVisuals(rig.pip, 0.78, filmSec);
    updatePipFace(rig.pip, {
      mood: t > 12.2 ? 'happy' : t > 9.4 ? 'eager' : 'determined',
      blink: periodicBlink(t, 3.4, 1.1),
      gazeX: t > 12.2 ? -0.35 : 0.1,
      gazeY: 0.15,
      power: 0.88,
    });

    // Intimate arc around the 35mm projector workbench with full headroom for Elias, Pip, reel & glowing lens
    const arcP = smooth01(t, 0, 14.5);
    camPos.set(
      lerp(1.85, 1.48, arcP),
      lerp(1.62, 1.42, arcP),
      lerp(3.55, 0.92, arcP),
    );
    camLook.set(
      lerp(0.0, 0.04, arcP),
      lerp(1.26, 1.22, arcP),
      lerp(2.22, 2.05, arcP),
    );
    fov = lerp(42, 40, arcP);
    rig.heroFillLight.position.set(0.95, 2.0, 1.4);
    rig.heroFillLight.intensity = 0.95;
  }

  // ============================================================================
  // SHOT 06 (1:15–1:30): THE FILM PLAYS — YOUNG ANNA LAUGHING ON SCREEN
  // ============================================================================
  else if (shot === 5) {
    attachReelToSpindle(rig, true);
    setProjectorState(rig, {
      running: true,
      warmup: 1,
      sparking: 0,
      repaired: true,
      leverAngle: -0.78,
      filmSec,
    });
    updateAnnaFilmScreen(rig.cinema, 2.7 + t, 1.0);
    updateCinemaDust(rig.cinema, filmSec, 0.95);

    // Mr. Elias walks slowly down the luminous aisle toward the screen, transfixed, whispering "Anna..."
    const walkP = smooth01(t, 0, 7.6);
    const eliasX = lerp(-0.45, -0.22, walkP);
    const eliasZ = lerp(1.45, -1.65, walkP);
    rig.elias.root.position.set(eliasX, 0, eliasZ);
    rig.elias.root.rotation.set(0, Math.PI, 0); // Facing -Z toward Anna's glowing screen
    if (t < 7.6) {
      applyEliasWalkCycle(rig.elias, t * 3.1, 1 - smooth01(t, 6.4, 7.6));
      rig.elias.headGroup.rotation.x = -0.20;
    } else {
      // Standing in awed silence, right hand rises slowly toward his heart, tears glistening
      const aweP = smooth01(t, 7.8, 11.8);
      rig.elias.spine.rotation.x = 0.04;
      rig.elias.headGroup.rotation.x = -0.24 + Math.sin(t * 0.9) * 0.03;
      rig.elias.rightShoulder.rotation.x = -0.92 * aweP;
      rig.elias.rightElbow.rotation.x = -1.28 * aweP;
      rig.elias.rightShoulder.rotation.z = -0.06 + 0.25 * aweP;
    }
    applyEliasFace(rig.elias, {
      mood: t > 8.5 ? 'emotional' : 'amazed',
      blink: periodicBlink(t, 4.8, 1.4),
      gazeX: 0,
      gazeY: 0.35,
      tears: smooth01(t, 8.2, 13.5) * 0.88,
    });

    // Pip trots cheerfully alongside Elias, glancing back & forth between the glowing screen and Elias
    const pipWalk = smooth01(t, 0, 8.0);
    rig.pip.root.position.set(lerp(0.46, 0.34, pipWalk), 0, lerp(1.38, -1.45, pipWalk));
    rig.pip.root.rotation.set(0, Math.PI + 0.22, 0);
    if (t < 8.0) {
      applyPipWalkCycle(rig.pip, t * 6.8, 1 - smooth01(t, 6.8, 8.0));
      rig.pip.headGroup.rotation.x = -0.32;
    } else {
      rig.pip.pelvis.position.y = 0.23 + Math.abs(Math.sin(t * 3.8)) * 0.016;
      // Alternating glance: screen (-Z) <-> Mr. Elias (-X)
      const lookElias = smooth01(t, 10.5, 12.2);
      rig.pip.headGroup.rotation.y = lerp(0, 0.85, lookElias);
      rig.pip.headGroup.rotation.x = -0.45;
      rig.pip.leftShoulder.rotation.x = -0.55;
      rig.pip.rightShoulder.rotation.x = -0.55;
    }

    setPipBatteryVisuals(rig.pip, lerp(0.68, 0.45, smooth01(t, 9.0, 15.0)), filmSec);
    updatePipFace(rig.pip, {
      mood: 'happy',
      blink: periodicBlink(t, 3.6, 0.5),
      gazeX: t > 10.5 ? 0.35 : 0,
      gazeY: 0.45,
      power: lerp(0.85, 0.65, smooth01(t, 10.0, 15.0)),
    });

    // Sweeping golden reveal: starts by beam & screen showing Anna laughing (0..9.2s),
    // then glides smoothly around to capture Mr. Elias's tear-lit emotional face (9.5..15s)!
    if (t < 9.2) {
      const sweep = smooth01(t, 0, 8.8);
      camPos.set(
        lerp(1.18, -0.45, sweep),
        lerp(1.48, 2.08, sweep),
        lerp(1.65, -4.4, sweep),
      );
      camLook.set(
        0,
        lerp(1.85, 3.05, sweep),
        lerp(-4.5, -12.35, sweep),
      );
      fov = lerp(44, 40, sweep);
    } else {
      // Emotional close-up reverse angle on Mr. Elias bathed in warm flickering projector bounce
      const cuP = smooth01(t, 9.2, 14.8);
      camPos.set(
        lerp(0.62, 0.24, cuP),
        lerp(1.60, 1.56, cuP),
        lerp(-2.72, -2.38, cuP),
      );
      camLook.set(
        -0.22,
        1.54,
        -1.65,
      );
      fov = lerp(36, 32, cuP);
    }
    rig.heroFillLight.position.set(0.1, 1.8, -3.2);
    rig.heroFillLight.color.set('#ffd28e');
    rig.heroFillLight.intensity = 1.45;
  }

  // ============================================================================
  // SHOT 07 (1:30–1:45): PIP'S BATTERY FADES — "PROPERTY OF ELIAS CINEMA. BUILT BY ANNA."
  // ============================================================================
  else if (shot === 6) {
    attachReelToSpindle(rig, true);
    setProjectorState(rig, {
      running: true,
      warmup: 1,
      sparking: 0,
      repaired: true,
      leverAngle: -0.78,
      filmSec,
    });
    updateAnnaFilmScreen(rig.cinema, 17.7 + t, 1.0);
    updateCinemaDust(rig.cinema, filmSec, 0.95);

    const wobbleP = smooth01(t, 0.4, 3.8);
    const kneelP = smooth01(t, 3.2, 5.8);
    const liftP = smooth01(t, 5.8, 8.8);
    const wipeP = smooth01(t, 9.2, 11.4);

    // Mr. Elias turns down toward Pip, kneels urgently, scoops Pip gently into both hands,
    // wipes dust off Pip's chest plaque revealing "Property of Elias Cinema. Built by Anna."
    rig.elias.root.position.set(-0.22, 0, -1.65);
    rig.elias.root.rotation.set(0, lerp(Math.PI, 0.32, smooth01(t, 2.2, 4.4)), 0);
    applyEliasKneelPose(rig.elias, kneelP);

    if (t < 5.4) {
      rig.elias.headGroup.rotation.x = lerp(-0.18, 0.44, smooth01(t, 2.0, 4.8));
      rig.elias.leftShoulder.rotation.x = -0.68 * kneelP;
      rig.elias.rightShoulder.rotation.x = -0.72 * kneelP;
    } else {
      // Cradling Pip steadily in left hand while right hand gently wipes grime from chest plate
      rig.elias.headGroup.rotation.x = 0.32;
      rig.elias.leftShoulder.rotation.x = lerp(-0.75, -0.95, liftP);
      rig.elias.leftElbow.rotation.x = -0.78;
      const wipeSweep = Math.sin(wipeP * Math.PI) * 0.24;
      rig.elias.rightShoulder.rotation.x = lerp(-0.78, -0.98, liftP);
      rig.elias.rightShoulder.rotation.z = -0.06 + wipeSweep;
      rig.elias.rightElbow.rotation.x = -0.74;
    }

    applyEliasFace(rig.elias, {
      mood: 'emotional',
      blink: periodicBlink(t, 4.6, 0.9),
      gazeX: 0,
      gazeY: -0.45,
      tears: lerp(0.85, 1.0, smooth01(t, 10.5, 13.5)),
    });

    // Pip weakens & wobbles (0..5.8s), then is gently lifted up in Elias's hands facing the camera & warm light!
    const pipFloorPos = rig.tmpVecA.set(0.28, 0, -1.42);
    const pipHeldPos = rig.tmpVecB.set(-0.06, 0.70, -1.16);
    rig.pip.root.position.lerpVectors(pipFloorPos, pipHeldPos, liftP);

    if (liftP < 0.05) {
      rig.pip.root.rotation.set(0, -1.85, 0);
      rig.pip.pelvis.position.y = lerp(0.23, 0.165, wobbleP);
      rig.pip.pelvis.rotation.z = Math.sin(t * 7.5) * 0.14 * (1 - smooth01(t, 3.8, 5.2)) + 0.18 * wobbleP;
      rig.pip.torso.rotation.x = 0.26 * wobbleP;
      rig.pip.headGroup.rotation.x = -0.32;
      rig.pip.headGroup.rotation.z = -0.18 * wobbleP;
    } else {
      // Gently cradled & angled squarely toward the macro camera so the brass plaque is 100% legible!
      rig.pip.root.rotation.set(
        lerp(0, -0.14, liftP),
        lerp(-1.85, 0.12, liftP),
        lerp(0.14, 0.02, liftP),
      );
      rig.pip.leftHip.rotation.x = 0.35 * liftP;
      rig.pip.rightHip.rotation.x = 0.28 * liftP;
      rig.pip.leftShoulder.rotation.x = -0.18;
      rig.pip.rightShoulder.rotation.x = -0.18;
      rig.pip.headGroup.rotation.x = -0.14;
      rig.pip.headGroup.rotation.y = -0.12;
      rig.pip.headGroup.rotation.z = 0.1;
    }

    // Grime wipes away smoothly as Elias's hand sweeps across Pip's chest (t = 9.2..11.4s)
    rig.pip.chestDustMat.opacity = lerp(0.92, 0.0, wipeP);

    const pipPower = lerp(0.42, 0.16, smooth01(t, 0, 14.0));
    setPipBatteryVisuals(rig.pip, pipPower, filmSec);
    updatePipFace(rig.pip, {
      mood: 'fading',
      blink: clamp01(periodicBlink(t, 2.8, 0.5) + smooth01(t, 9.5, 14.5) * 0.25),
      gazeX: -0.25,
      gazeY: 0.3,
      power: lerp(0.55, 0.28, smooth01(t, 0, 14.5)),
    });

    // Camera follows Pip weakening -> Elias kneeling & lifting Pip -> crisp macro close-up on the brass inscription!
    const liftCamP = smooth01(t, 3.8, 8.8);
    const macroP = smooth01(t, 8.8, 12.6);
    camPos.set(
      lerp(0.95, 0.42, liftCamP) + lerp(0, -0.46, macroP),
      lerp(0.54, 1.04, liftCamP) + lerp(0, -0.02, macroP),
      lerp(-0.56, -0.42, liftCamP) + lerp(0, -0.14, macroP),
    );
    camLook.set(
      lerp(0.16, -0.06, liftCamP),
      lerp(0.32, 1.02, liftCamP) + lerp(0, 0.02, macroP),
      lerp(-1.42, -1.16, liftCamP),
    );
    fov = lerp(38, 34, macroP);
    rig.heroFillLight.position.set(-0.85, 1.35, -0.45);
    rig.heroFillLight.color.set('#ffe2ab');
    rig.heroFillLight.intensity = 0.55;
  }

  // ============================================================================
  // SHOT 08 (1:45–2:00): EMBRACING PIP — THE LAST SPARK FINALE
  // ============================================================================
  else {
    attachReelToSpindle(rig, true);
    setProjectorState(rig, {
      running: true,
      warmup: 1,
      sparking: 0,
      repaired: true,
      leverAngle: -0.78,
      filmSec,
    });
    updateAnnaFilmScreen(rig.cinema, 32.7 + t, 1.0);
    updateCinemaDust(rig.cinema, filmSec, 1.0);

    // Engraved chest plaque stays clean and gleaming in the golden light
    rig.pip.chestDustMat.opacity = 0;

    // Mr. Elias stands gently in the golden center aisle cradling Pip close against his heart
    const hugP = smooth01(t, 0, 4.2);
    const sway = Math.sin(t * 0.85) * 0.035;
    rig.elias.root.position.set(-0.18, 0, -1.62);
    rig.elias.root.rotation.set(0, 0.42 + sway * 0.5, 0);
    rig.elias.spine.rotation.x = 0.08;
    rig.elias.chest.rotation.z = sway;

    // Cradling arms wrapped warmly around Pip
    rig.elias.leftShoulder.rotation.x = lerp(-0.92, -1.05, hugP);
    rig.elias.leftShoulder.rotation.z = 0.24;
    rig.elias.leftElbow.rotation.x = -1.18;
    rig.elias.rightShoulder.rotation.x = lerp(-0.96, -1.08, hugP);
    rig.elias.rightShoulder.rotation.z = -0.24;
    rig.elias.rightElbow.rotation.x = -1.14;

    // Head tilts softly down toward Pip, then lifts calmly toward the luminous beam
    rig.elias.headGroup.rotation.x = lerp(0.32, 0.16, smooth01(t, 4.5, 9.5));
    rig.elias.headGroup.rotation.z = -0.10 * hugP;
    applyEliasFace(rig.elias, {
      mood: 'peaceful',
      blink: periodicBlink(t, 5.2, 1.8),
      gazeX: 0,
      gazeY: -0.25,
      tears: 0.92,
    });

    // Pip nestled safely in Elias's arms with one last tender spark pulse on its chest!
    rig.pip.root.position.set(
      lerp(-0.04, -0.08, hugP),
      lerp(1.12, 1.15, hugP) + Math.sin(t * 1.4) * 0.008,
      lerp(-1.26, -1.34, hugP),
    );
    rig.pip.root.rotation.set(-0.12, 0.48, -0.06);
    rig.pip.leftHip.rotation.x = 0.25;
    rig.pip.rightHip.rotation.x = 0.22;
    rig.pip.leftShoulder.rotation.x = -0.35;
    rig.pip.rightShoulder.rotation.x = -0.35;
    rig.pip.headGroup.rotation.x = -0.22;
    rig.pip.headGroup.rotation.z = 0.12;

    // One last gentle blue heartbeat spark around t = 5.2s, settling into a soft enduring ember
    const lastHeartbeat = Math.exp(-Math.pow((t - 5.2) / 1.35, 2)) * 0.48;
    const pipGlow = 0.18 + lastHeartbeat;
    setPipBatteryVisuals(rig.pip, pipGlow, filmSec);
    const finalBlink = smooth01(t, 2.8, 3.3) * (1 - smooth01(t, 3.5, 4.1));
    updatePipFace(rig.pip, {
      mood: t < 4.5 ? 'happy' : 'fading',
      blink: Math.max(finalBlink, smooth01(t, 6.8, 9.2) * 0.42),
      gazeX: -0.2,
      gazeY: 0.35,
      power: clamp01(0.24 + lastHeartbeat * 0.9),
    });

    // Majestic uninterrupted slow dolly pull-back from intimate embrace to the entire illuminated cinema!
    const pullBack = smooth01(t, 2.4, 14.5);
    camPos.set(
      lerp(0.56, 2.55, pullBack),
      lerp(1.48, 2.38, pullBack),
      lerp(-0.42, 3.95, pullBack),
    );
    camLook.set(
      lerp(-0.12, -0.05, pullBack),
      lerp(1.32, 1.72, pullBack),
      lerp(-1.45, -3.6, pullBack),
    );
    fov = lerp(34, 46, pullBack);
    rig.heroFillLight.position.set(0.6, 1.9, -0.4);
    rig.heroFillLight.color.set('#ffd996');
    rig.heroFillLight.intensity = 1.4;
  }

  camera.position.copy(camPos);
  camera.lookAt(camLook);
  if (Math.abs(camera.fov - fov) > 0.05) {
    camera.fov = fov;
    camera.updateProjectionMatrix();
  }
}
