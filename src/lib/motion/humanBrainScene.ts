import * as THREE from 'three';
import {
  buildHumanBrainWorld,
  type HumanBrainWorldBundle,
} from './humanBrainAssets';

export const HUMAN_BRAIN_SEQUENCE_COUNT = 8;
export const HUMAN_BRAIN_SEQUENCE_DURATION_SEC = 30;
export const HUMAN_BRAIN_TOTAL_DURATION_MS =
  HUMAN_BRAIN_SEQUENCE_COUNT * HUMAN_BRAIN_SEQUENCE_DURATION_SEC * 1000; // 240,000 ms

export interface HumanBrainLights {
  key: THREE.DirectionalLight;
  fill: THREE.DirectionalLight;
  rim: THREE.DirectionalLight;
  hemi: THREE.HemisphereLight;
}

export interface HumanBrainSceneController {
  group: THREE.Group;
  update: (
    sequenceIndex: number,
    localTimeSec: number,
    globalTimeSec: number,
    camera: THREE.PerspectiveCamera,
    scene: THREE.Scene,
    lights: HumanBrainLights,
  ) => void;
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function lerpVec3(out: THREE.Vector3, a: [number, number, number], b: [number, number, number], t: number): void {
  out.set(
    a[0] + (b[0] - a[0]) * t,
    a[1] + (b[1] - a[1]) * t,
    a[2] + (b[2] - a[2]) * t,
  );
}

// Reusable per-frame scratch allocations (Zero GC in render loop)
const _camPos = new THREE.Vector3();
const _camTarget = new THREE.Vector3();
const _tmpVec = new THREE.Vector3();
const _tmpTan = new THREE.Vector3();
const _tmpColor = new THREE.Color();
const _skyColor = new THREE.Color();
const _fogColor = new THREE.Color();
const _dummy = new THREE.Object3D();
const _baseMat = new THREE.Matrix4();
const _scaleMat = new THREE.Matrix4();

export function createHumanBrainScene(
  track: <T extends { dispose: () => void }>(res: T) => T,
): HumanBrainSceneController {
  const world: HumanBrainWorldBundle = buildHumanBrainWorld(track);

  const animatePortraitFace = (
    globalTimeSec: number,
    opacity: number,
    mood: 'calm' | 'warm' | 'emotion-cycle' | 'contemplative' | 'wonder',
  ) => {
    const visible = opacity > 0.015;
    world.humanPortraitGroup.visible = visible;
    if (!visible) return;

    world.skinMat.opacity = opacity;
    world.skinMat.depthWrite = opacity > 0.85;
    world.hairMat.opacity = opacity;
    world.hairMat.depthWrite = opacity > 0.85;
    world.shirtMat.opacity = opacity;
    world.shirtMat.depthWrite = opacity > 0.85;
    const featureFade = Math.pow(Math.max(0, (opacity - 0.42) / 0.58), 1.6);
    world.scleraMat.opacity = featureFade;
    world.scleraMat.depthWrite = featureFade > 0.85;
    world.lipMat.opacity = featureFade;
    world.lipMat.depthWrite = featureFade > 0.85;
    world.leftEyePivot.visible = featureFade > 0.02;
    world.rightEyePivot.visible = featureFade > 0.02;
    world.leftBrow.visible = featureFade > 0.02;
    world.rightBrow.visible = featureFade > 0.02;
    world.mouthGroup.visible = featureFade > 0.02;

    // Subtle organic breathing & head poise
    const breath = Math.sin(globalTimeSec * 1.15);
    world.humanPortraitGroup.position.y = breath * 0.024;
    world.humanPortraitGroup.rotation.y = Math.sin(globalTimeSec * 0.34) * 0.065;
    world.humanPortraitGroup.rotation.x =
      mood === 'wonder' ? -0.10 + breath * 0.012 : Math.sin(globalTimeSec * 0.24) * 0.022;

    // Natural physiological blinking every ~4.6 seconds
    const blinkCycle = (globalTimeSec + 1.4) % 4.6;
    const blinkAmt =
      blinkCycle < 0.14
        ? Math.sin((blinkCycle / 0.14) * Math.PI)
        : 0;
    const openLid = mood === 'contemplative' ? -0.48 : -0.58;
    const closedLid = 0.22;
    const lidAngle = THREE.MathUtils.lerp(openLid, closedLid, blinkAmt);
    world.leftUpperEyelid.rotation.x = lidAngle;
    world.rightUpperEyelid.rotation.x = lidAngle;

    // Gentle saccadic eye movement looking thoughtfully into the distance
    const gazeX =
      mood === 'wonder'
        ? Math.sin(globalTimeSec * 0.4) * 0.05
        : Math.sin(globalTimeSec * 0.55) * 0.09 + Math.sin(globalTimeSec * 1.7) * 0.02;
    const gazeY = mood === 'wonder' ? -0.09 : Math.cos(globalTimeSec * 0.42) * 0.035;
    world.leftEyePivot.rotation.set(gazeY, gazeX, 0);
    world.rightEyePivot.rotation.set(gazeY, gazeX, 0);

    // Subtle eyebrow & lip expression modulation
    let browLift = 0;
    let browTilt = 0;
    let smileAmt = 0;
    if (mood === 'warm') {
      browLift = 0.025;
      smileAmt = 0.14;
    } else if (mood === 'wonder') {
      browLift = 0.035;
      smileAmt = 0.08;
    } else if (mood === 'emotion-cycle') {
      const cyc = Math.sin(globalTimeSec * 0.95);
      browLift = cyc * 0.045;
      browTilt = Math.cos(globalTimeSec * 0.95) * 0.08;
      smileAmt = cyc * 0.14;
    } else if (mood === 'contemplative') {
      browLift = -0.01;
      smileAmt = 0.02;
    }

    world.leftBrow.position.y = 0.22 + browLift;
    world.rightBrow.position.y = 0.22 + browLift;
    world.leftBrow.rotation.z = browTilt;
    world.rightBrow.rotation.z = -browTilt;
    world.mouthGroup.scale.set(1.0 + smileAmt * 0.18, 1.0 + Math.abs(smileAmt) * 0.12, 1.0);
    world.mouthGroup.rotation.x = -smileAmt * 0.22;
  };

  const animateBrainConnectome = (
    globalTimeSec: number,
    activeSystems: Record<string, number>,
    surfaceShimmer: number,
  ) => {
    world.connectomeTracts.forEach(tr => {
      const weight = activeSystems[tr.system] ?? 0;
      tr.tubeMat.opacity = weight * 0.72;
      tr.tubeMat.emissiveIntensity = 0.35 + weight * 0.95;
    });

    world.connectomePulses.forEach((p, idx) => {
      const tr = world.connectomeTracts[p.tractIndex];
      const weight = activeSystems[tr.system] ?? 0;
      if (weight <= 0.02) {
        _dummy.scale.setScalar(0.0001);
        _dummy.position.set(0, -100, 0);
        _dummy.updateMatrix();
        world.connectomePulseInst.setMatrixAt(idx, _dummy.matrix);
        return;
      }
      const u = (p.phase + globalTimeSec * p.speed) % 1.0;
      tr.curve.getPointAt(u, _tmpVec);
      const edgeFade = Math.sin(u * Math.PI);
      const sc = p.scale * (0.45 + 0.75 * edgeFade) * clamp(weight * 1.35, 0.2, 1.2);
      _dummy.position.copy(_tmpVec);
      _dummy.scale.setScalar(sc);
      _dummy.updateMatrix();
      world.connectomePulseInst.setMatrixAt(idx, _dummy.matrix);
      world.connectomePulseInst.setColorAt(idx, tr.pulseColor);
    });
    world.connectomePulseInst.instanceMatrix.needsUpdate = true;
    if (world.connectomePulseInst.instanceColor) {
      world.connectomePulseInst.instanceColor.needsUpdate = true;
    }

    // Cortical surface subtle bioelectrical sparkles
    world.brainSurfacePulsesInst.visible = surfaceShimmer > 0.02;
    if (surfaceShimmer > 0.02) {
      world.brainSurfacePulsePoints.forEach((pt, idx) => {
        const wave = 0.5 + 0.5 * Math.sin(globalTimeSec * 2.6 + idx * 0.85 + pt.z * 2.4);
        const pulse = Math.pow(wave, 5.0) * surfaceShimmer;
        _dummy.position.copy(pt);
        _dummy.scale.setScalar(Math.max(0.0001, pulse * 1.35));
        _dummy.updateMatrix();
        world.brainSurfacePulsesInst.setMatrixAt(idx, _dummy.matrix);
      });
      world.brainSurfacePulsesInst.instanceMatrix.needsUpdate = true;
    }
  };

  const animateMicroscopicNeurons = (globalTimeSec: number, plasticityStrength = 0.0) => {
    // Subtle living soma nucleus glow pulsing with firing cycle
    const fireCycle = (globalTimeSec * 0.42) % 1.0;
    const somaBurst = Math.exp(-Math.pow((fireCycle - 0.08) / 0.09, 2));
    world.heroSomaGlowMat.emissiveIntensity = 0.65 + somaBurst * 1.45;

    // Saltatory Action Potential ring sweeping unidirectionally down the hero myelinated axon
    const apU = clamp((fireCycle - 0.06) / 0.86, 0.0, 1.0);
    world.heroAxonCurve.getPointAt(apU, _tmpVec);
    world.heroAxonCurve.getTangentAt(apU, _tmpTan);
    world.actionPotentialRing.position.copy(_tmpVec);
    world.actionPotentialRing.lookAt(_tmpVec.clone().add(_tmpTan));
    // Slight saltatory pulse boost right when passing exposed Nodes of Ranvier!
    let nodeBoost = 0;
    for (const nodePos of world.myelinNodePositions) {
      const d = _tmpVec.distanceTo(nodePos);
      if (d < 0.45) nodeBoost = Math.max(nodeBoost, 1.0 - d / 0.45);
    }
    const apScale = (0.75 + nodeBoost * 0.55) * Math.sin(apU * Math.PI);
    world.actionPotentialRing.scale.setScalar(Math.max(0.001, apScale));
    world.actionPotentialMat.opacity = clamp(0.45 + nodeBoost * 0.55, 0, 1) * Math.sin(apU * Math.PI);

    // Intercellular neural network pulses traveling along realistic connected axons
    world.neuronPulses.forEach((np, idx) => {
      const u = (np.phase + globalTimeSec * np.speed) % 1.0;
      np.curve.getPointAt(u, _tmpVec);
      const edge = Math.sin(u * Math.PI);
      const sc = (np.isHero ? 1.45 : 0.92) * (0.35 + 0.85 * edge);
      _dummy.position.copy(_tmpVec);
      _dummy.scale.setScalar(Math.max(0.001, sc));
      _dummy.updateMatrix();
      world.neuronPulseInst.setMatrixAt(idx, _dummy.matrix);
    });
    world.neuronPulseInst.instanceMatrix.needsUpdate = true;

    // Dendritic spine structural plasticity growth (emphasized in Sequence 04!)
    world.dendriticSpineBaseMatrices.forEach((baseM, i) => {
      const wave = 0.5 + 0.5 * Math.sin(globalTimeSec * 1.4 + i * 0.37);
      const growth = 1.0 + plasticityStrength * (0.48 + 0.42 * wave);
      _baseMat.copy(baseM);
      _scaleMat.makeScale(growth, growth, growth);
      _baseMat.multiply(_scaleMat);
      world.dendriticSpinesInst.setMatrixAt(i, _baseMat);
    });
    world.dendriticSpinesInst.instanceMatrix.needsUpdate = true;

    // Red blood cells gently flowing through cerebral capillary
    const rbcCount = world.capillaryCellsInst.count;
    for (let r = 0; r < rbcCount; r++) {
      const u = ((r / rbcCount) + globalTimeSec * 0.065) % 1.0;
      world.capillaryCurve.getPointAt(u, _tmpVec);
      world.capillaryCurve.getTangentAt(u, _tmpTan);
      _dummy.position.copy(_tmpVec);
      _dummy.position.y += Math.sin(u * 12 + r) * 0.14;
      _dummy.rotation.set(globalTimeSec * 0.8 + r, Math.atan2(_tmpTan.x, _tmpTan.z), Math.PI / 2 + 0.3);
      _dummy.scale.setScalar(1.0);
      _dummy.updateMatrix();
      world.capillaryCellsInst.setMatrixAt(r, _dummy.matrix);
    }
    world.capillaryCellsInst.instanceMatrix.needsUpdate = true;

    world.neuronDustPoints.rotation.y = globalTimeSec * 0.025;
  };

  const animateMolecularSynapse = (globalTimeSec: number) => {
    // 1. Synaptic Vesicle docking & fusion cycle at the presynaptic active zone
    for (const v of world.synapticVesicles) {
      if (!v.isFusing) {
        v.mesh.position.set(
          v.startPos.x + Math.sin(globalTimeSec * 1.3 + v.phase * 9) * 0.05,
          v.startPos.y + Math.cos(globalTimeSec * 1.1 + v.phase * 7) * 0.05,
          v.startPos.z,
        );
        v.mesh.scale.setScalar(1.0);
        continue;
      }
      const cyc = (globalTimeSec * 0.48 + v.phase) % 1.0;
      if (cyc < 0.58) {
        // Approach active zone
        const u = smoothstep(0.0, 0.58, cyc);
        v.mesh.position.lerpVectors(v.startPos, v.dockPos, u);
        v.mesh.scale.setScalar(1.0);
      } else if (cyc < 0.78) {
        // Fusion / exocytosis into presynaptic membrane
        const u = smoothstep(0.58, 0.78, cyc);
        v.mesh.position.copy(v.dockPos);
        v.mesh.scale.set(1.0 + u * 0.35, Math.max(0.15, 1.0 - u * 0.85), 1.0 + u * 0.35);
      } else {
        // Endocytic replenishment
        const u = smoothstep(0.78, 1.0, cyc);
        v.mesh.position.copy(v.startPos);
        v.mesh.scale.setScalar(0.2 + u * 0.8);
      }
    }

    // 2. Neurotransmitter diffusion across narrow cleft -> receptor binding
    let receptorActivationSum = 0;
    world.neurotransmitterSeeds.forEach((seed, idx) => {
      const cyc = (globalTimeSec * seed.speed + seed.phase) % 1.0;
      if (cyc < 0.74) {
        const u = cyc / 0.74;
        _tmpVec.lerpVectors(seed.origin, seed.target, u);
        // Realistic subtle Brownian thermal diffusion inside cleft
        const jitter = Math.sin(u * Math.PI);
        _tmpVec.x += Math.sin(globalTimeSec * 4.2 + idx) * seed.driftX * jitter;
        _tmpVec.z += Math.cos(globalTimeSec * 3.8 + idx * 1.3) * seed.driftZ * jitter;
        _dummy.position.copy(_tmpVec);
        _dummy.scale.setScalar(0.65 + 0.45 * jitter);
      } else {
        // Briefly bound in receptor pocket before clearance/reuptake
        const u = (cyc - 0.74) / 0.26;
        _dummy.position.copy(seed.target);
        _dummy.scale.setScalar(Math.max(0.001, (1.0 - u) * 0.85));
        receptorActivationSum += 1.0 - u;
      }
      _dummy.updateMatrix();
      world.neurotransmitterInst.setMatrixAt(idx, _dummy.matrix);
    });
    world.neurotransmitterInst.instanceMatrix.needsUpdate = true;

    // 3. Ligand-gated receptor conformational opening & postsynaptic depolarization glow
    world.synapticReceptors.forEach((rec, idx) => {
      const openWave = 0.5 + 0.5 * Math.sin(globalTimeSec * 2.4 + idx * 0.9);
      const openAmt = Math.pow(openWave, 1.8);
      rec.leftLobe.rotation.z = 0.14 + openAmt * 0.34;
      rec.rightLobe.rotation.z = -0.14 - openAmt * 0.34;
      rec.glowMat.emissiveIntensity = 0.35 + openAmt * 1.15;
    });

    const normAct = clamp(receptorActivationSum / 14, 0, 1);
    world.postsynapticGlowMat.emissiveIntensity = 0.32 + normAct * 1.15;
    world.synapseDustPoints.rotation.y = globalTimeSec * 0.03;
  };

  const animateSensoryStage = (globalTimeSec: number, illusionReveal: number) => {
    // 1. Incoming light rays refracting cleanly through cornea & lens onto curved retina
    const rayCount = world.lightRaysInst.count;
    for (let i = 0; i < rayCount; i++) {
      const lane = (i % 3) - 1; // Top, center, bottom optical ray
      const u = ((Math.floor(i / 3) / (rayCount / 3)) + globalTimeSec * 0.42) % 1.0;
      let rx: number;
      let ry: number;
      if (u < 0.52) {
        // Parallel rays arriving from external world to cornea/lens
        const v = u / 0.52;
        rx = THREE.MathUtils.lerp(-5.6, -3.15, v);
        ry = 0.25 + lane * 0.36;
      } else {
        // Refracted rays converging cleanly onto the fovea/retina at posterior pole!
        const v = (u - 0.52) / 0.48;
        rx = THREE.MathUtils.lerp(-3.15, -1.34, v);
        ry = 0.25 + lane * 0.36 * (1.0 - v * 0.85);
      }
      _dummy.position.set(rx, ry, (lane * 0.08) * (1 - u));
      _dummy.scale.set(2.2, 0.75, 0.75);
      _dummy.updateMatrix();
      world.lightRaysInst.setMatrixAt(i, _dummy.matrix);
    }
    world.lightRaysInst.instanceMatrix.needsUpdate = true;

    // 2. Transduced neural impulses racing down the optic nerve toward thalamus/V1
    const spikeCount = world.opticSignalInst.count;
    for (let s = 0; s < spikeCount; s++) {
      const u = ((s / spikeCount) + globalTimeSec * 0.36) % 1.0;
      world.opticNerveCurve.getPointAt(u, _tmpVec);
      _dummy.position.copy(_tmpVec);
      _dummy.scale.setScalar(0.55 + 0.65 * Math.sin(u * Math.PI));
      _dummy.updateMatrix();
      world.opticSignalInst.setMatrixAt(s, _dummy.matrix);
    }
    world.opticSignalInst.instanceMatrix.needsUpdate = true;

    // 3. Acoustic compression wave oscillation reaching cochlea
    world.soundRingsGroup.children.forEach((child, idx) => {
      if (idx < 5) {
        const pulse = 0.92 + 0.14 * Math.sin(globalTimeSec * 3.8 - idx * 0.85);
        child.scale.setScalar(pulse);
      }
    });

    // 4. Active perception illusory contour gently resolving
    world.illusionTriangleMat.opacity = illusionReveal * 0.46;
    world.illusionGroup.rotation.y = Math.sin(globalTimeSec * 0.55) * 0.16;
  };

  // ===========================================================================
  // MAIN PER-FRAME DIRECTOR UPDATE (8 SEQUENCES x 30 SECONDS = 240 SECONDS)
  // ===========================================================================
  const update: HumanBrainSceneController['update'] = (
    sequenceIndex,
    localTimeSec,
    globalTimeSec,
    camera,
    scene,
    lights,
  ) => {
    const seq = clamp(Math.floor(sequenceIndex), 0, HUMAN_BRAIN_SEQUENCE_COUNT - 1);
    const t = clamp(localTimeSec, 0, HUMAN_BRAIN_SEQUENCE_DURATION_SEC);
    const p = t / HUMAN_BRAIN_SEQUENCE_DURATION_SEC;

    // Reset baseline stage visibility & anatomical defaults
    world.portraitBrainStage.visible = true;
    world.neuronStage.visible = false;
    world.synapseStage.visible = false;
    world.sensoryStage.visible = false;

    world.humanPortraitGroup.visible = false;
    world.craniumGroup.visible = false;
    world.craniumMat.opacity = 0.0;
    world.starBackdropGroup.visible = false;

    world.brainRootGroup.visible = true;
    world.brainRootGroup.position.set(0, 0.34, -0.04);
    world.brainRootGroup.rotation.set(0, 0, 0);
    world.brainRootGroup.scale.setScalar(0.84);

    world.leftHemiMat.opacity = 1.0;
    world.leftHemiMat.depthWrite = true;
    world.rightHemiMat.opacity = 1.0;
    world.rightHemiMat.depthWrite = true;
    world.rightHemiMesh.position.set(0, 0, 0);
    world.vasculatureGroup.visible = true;
    world.anatomyLabelsGroup.visible = false;
    world.anatomyOuterLabelsGroup.visible = false;
    world.anatomyDeepLabelsGroup.visible = false;
    world.sensoryPathwayGroup.visible = true;

    // Baseline subcortical emphasis
    world.hippocampusMat.emissiveIntensity = 0.25;
    world.amygdalaMat.emissiveIntensity = 0.25;
    world.thalamusMat.emissiveIntensity = 0.22;
    world.hypothalamusMat.emissiveIntensity = 0.22;
    world.corpusCallosumMat.emissiveIntensity = 0.10;

    // Clean BBC Science Dark-Studio Lighting Baseline (calibrated for sculptural shadows, zero highlight blowout!)
    _skyColor.setHex(0x0b1522);
    _fogColor.setHex(0x0b1522);
    lights.key.color.setHex(0xffefd8);
    lights.key.intensity = 1.65;
    lights.key.position.set(6.5, 5.2, 8.0);
    lights.fill.color.setHex(0x74a4cc);
    lights.fill.intensity = 0.52;
    lights.fill.position.set(-7.5, 2.5, 5.0);
    lights.rim.color.setHex(0x98d4f0);
    lights.rim.intensity = 0.95;
    lights.rim.position.set(-3.0, 5.5, -8.5);
    lights.hemi.color.setHex(0x78a4cc);
    lights.hemi.groundColor.setHex(0x221818);
    lights.hemi.intensity = 0.42;
    camera.fov = 38;

    // =========================================================================
    // SEQUENCE 01 (00:00–00:30) — THE UNIVERSE INSIDE YOUR HEAD
    // SIGNATURE HOOK: Human Portrait -> Translucent Skull -> Living Brain -> Microscopic Neurons
    // =========================================================================
    if (seq === 0) {
      if (t < 22.0) {
        // Shot 1A–1C: Portrait (0-7.5s) -> Translucent Cranium (7.5-13.5s) -> Living Brain Showcase (13.5-22s)
        const skinFade = 1.0 - smoothstep(7.0, 11.4, t);
        const skullArc = smoothstep(6.8, 9.4, t) * (1.0 - smoothstep(11.6, 14.2, t));

        animatePortraitFace(globalTimeSec, skinFade, 'calm');
        world.craniumGroup.visible = skullArc > 0.015;
        world.craniumMat.opacity = skullArc * 0.24;

        // Brain fills cranial vault naturally and reveals with dramatic lateral-3/4 silhouette
        const brainReveal = smoothstep(9.0, 14.5, t);
        world.brainRootGroup.scale.setScalar(THREE.MathUtils.lerp(0.92, 1.12, brainReveal));
        world.brainRootGroup.rotation.y = THREE.MathUtils.lerp(0.0, 0.92, smoothstep(10.5, 21.5, t));

        // Rembrandt studio lighting on portrait -> sculptural anatomical side-key lighting on living brain
        _skyColor.lerpColors(new THREE.Color(0x0d1826), new THREE.Color(0x08111c), brainReveal);
        _fogColor.copy(_skyColor);
        lights.key.color.lerpColors(new THREE.Color(0xffebd0), new THREE.Color(0xfff0df), brainReveal);
        lights.key.intensity = THREE.MathUtils.lerp(1.58, 1.72, brainReveal);
        lights.key.position.set(
          THREE.MathUtils.lerp(6.8, 7.5, brainReveal),
          THREE.MathUtils.lerp(4.6, 6.2, brainReveal),
          THREE.MathUtils.lerp(6.4, 4.2, brainReveal),
        );

        if (t < 7.5) {
          // Shot 1A: Dignified editorial 3/4 human portrait (head & draped shoulders) pushing gently inward
          const u = smoothstep(0.0, 7.5, t);
          lerpVec3(_camPos, [1.85, -0.32, 8.1], [1.65, 0.14, 5.9], u);
          lerpVec3(_camTarget, [0.0, -0.42, 0.1], [0.0, 0.16, 0.08], u);
          camera.fov = THREE.MathUtils.lerp(36, 37, u);
        } else if (t < 14.2) {
          // Shot 1B: Seamless dissolve through skin & glass-bone cranium revealing the living folded brain inside
          const u = smoothstep(7.5, 14.2, t);
          lerpVec3(_camPos, [1.65, 0.14, 5.9], [3.85, 0.55, 2.35], u);
          lerpVec3(_camTarget, [0.0, 0.16, 0.08], [0.0, 0.22, -0.10], u);
          camera.fov = 38;
        } else {
          // Shot 1C: Iconic lateral-3/4 portrait of full living brain (lobes + gyri/sulci + cerebellum + brainstem) diving inward
          const u = smoothstep(14.2, 22.0, t);
          lerpVec3(_camPos, [3.85, 0.55, 2.35], [1.75, 0.65, 1.15], u);
          lerpVec3(_camTarget, [0.0, 0.22, -0.10], [0.15, 0.34, 0.02], u);
          camera.fov = THREE.MathUtils.lerp(38, 41, u);
        }

        animateBrainConnectome(
          globalTimeSec,
          { 'cortico-cortical': brainReveal * 0.22, consciousness: brainReveal * 0.20 },
          brainReveal * 0.72,
        );
      } else {
        // Shot 1D (22-30s): Spectacular fly-through into the living Microscopic Neural Forest!
        world.portraitBrainStage.visible = false;
        world.neuronStage.visible = true;

        _skyColor.setHex(0x061220);
        _fogColor.setHex(0x061220);
        lights.key.color.setHex(0xffe8c8);
        lights.key.intensity = 1.48;
        lights.key.position.set(5, 7, 8);
        lights.fill.intensity = 0.48;
        lights.rim.color.setHex(0x74ceec);
        lights.rim.intensity = 1.15;

        const u = smoothstep(22.0, 30.0, t);
        lerpVec3(_camPos, [-8.2, 2.2, 8.8], [-1.8, 0.9, 6.2], u);
        lerpVec3(_camTarget, [-3.6, 0.4, 0.0], [1.4, 0.1, 0.0], u);
        camera.fov = 42;

        animateMicroscopicNeurons(globalTimeSec, 0.0);
      }
    }

    // =========================================================================
    // SEQUENCE 02 (00:30–01:00) — THE ARCHITECTURE OF THE MIND
    // Full 3D anatomical rotation with leader overlays -> Smooth sagittal cross-section
    // =========================================================================
    else if (seq === 1) {
      world.brainRootGroup.position.set(0, 0.15, 0);
      world.brainRootGroup.scale.setScalar(1.18);
      world.anatomyLabelsGroup.visible = true;

      _skyColor.setHex(0x09131e);
      _fogColor.setHex(0x09131e);
      lights.key.color.setHex(0xfff3e2);
      lights.key.intensity = 1.72;

      // Smooth 3D anatomical orbit revealing frontal, parietal, temporal, occipital, cerebellum, brainstem
      world.brainRootGroup.rotation.y = THREE.MathUtils.lerp(-0.42, 1.38, smoothstep(0.0, 30.0, t));

      // At t=13.5s, right cerebral hemisphere becomes delicately translucent revealing deep subcortical structures!
      const cutaway = smoothstep(13.0, 17.5, t);
      world.anatomyOuterLabelsGroup.visible = t < 13.8;
      world.anatomyDeepLabelsGroup.visible = t >= 14.2;
      world.rightHemiMat.opacity = THREE.MathUtils.lerp(1.0, 0.15, cutaway);
      world.rightHemiMat.depthWrite = cutaway < 0.25;
      world.rightHemiMesh.position.x = cutaway * 0.12;
      world.thalamusMat.emissiveIntensity = 0.22 + cutaway * 0.56;
      world.hippocampusMat.emissiveIntensity = 0.25 + cutaway * 0.62;
      world.corpusCallosumMat.emissiveIntensity = 0.10 + cutaway * 0.18;

      if (t < 14.0) {
        const u = smoothstep(0.0, 14.0, t);
        lerpVec3(_camPos, [4.65, 0.84, 4.25], [4.95, 0.45, 2.05], u);
        lerpVec3(_camTarget, [0.12, 0.04, -0.05], [0.22, -0.04, -0.1], u);
      } else {
        const u = smoothstep(14.0, 30.0, t);
        lerpVec3(_camPos, [4.95, 0.45, 2.05], [4.25, 0.35, 2.75], u);
        lerpVec3(_camTarget, [0.22, -0.04, -0.1], [0.26, -0.06, 0.0], u);
      }
      camera.fov = 38;

      animateBrainConnectome(
        globalTimeSec,
        {
          'cortico-cortical': cutaway * 0.78,
          cerebellar: cutaway * 0.75,
          consciousness: cutaway * 0.48,
        },
        0.35 * (1 - cutaway),
      );
    }

    // =========================================================================
    // SEQUENCE 03 (01:00–01:30) — THE LANGUAGE OF NEURONS
    // SIGNATURE MOMENT #2: Hero Pyramidal Neuron + Saltatory Action Potential -> Molecular Synaptic Cleft
    // =========================================================================
    else if (seq === 2) {
      world.portraitBrainStage.visible = false;

      if (t < 15.2) {
        // Shot 3A (0-15.2s): Hero Pyramidal Neuron, Dendrites, Myelin Sheaths, Glia & Saltatory Action Potential
        world.neuronStage.visible = true;
        _skyColor.setHex(0x051019);
        _fogColor.setHex(0x051019);
        lights.key.color.setHex(0xffe7c0);
        lights.key.intensity = 2.8;
        lights.key.position.set(4, 7, 9);
        lights.rim.color.setHex(0x76d6ee);
        lights.rim.intensity = 1.7;

        if (t < 6.8) {
          // Framing pyramidal soma, nucleus & branching dendritic spines
          const u = smoothstep(0.0, 6.8, t);
          lerpVec3(_camPos, [-6.6, 1.4, 6.8], [-3.2, 0.85, 5.4], u);
          lerpVec3(_camTarget, [-4.0, 0.45, 0.0], [-1.8, 0.25, 0.0], u);
        } else {
          // Tracking the saltatory action potential leaping across myelinated axon & Nodes of Ranvier + glia!
          const u = smoothstep(6.8, 15.2, t);
          lerpVec3(_camPos, [-3.2, 0.85, 5.4], [6.4, 0.55, 5.1], u);
          lerpVec3(_camTarget, [-1.8, 0.25, 0.0], [5.8, -0.1, -0.1], u);
        }
        camera.fov = 40;
        animateMicroscopicNeurons(globalTimeSec, 0.15);
      } else {
        // Shot 3B (15.2-30s): High-Magnification Molecular Synaptic Cleft — Vesicle Fusion & Receptor Docking!
        world.synapseStage.visible = true;
        _skyColor.setHex(0x050e17);
        _fogColor.setHex(0x050e17);
        lights.key.color.setHex(0xffe5ba);
        lights.key.intensity = 2.9;
        lights.key.position.set(4.5, 5.5, 7.5);
        lights.fill.color.setHex(0x64b2d0);
        lights.fill.intensity = 1.15;
        lights.rim.color.setHex(0x88e6f2);
        lights.rim.intensity = 1.5;

        const u = smoothstep(15.2, 30.0, t);
        lerpVec3(_camPos, [0.4, 0.8, 6.2], [1.45, -0.15, 4.95], u);
        lerpVec3(_camTarget, [-0.1, 0.05, 0.0], [0.15, -0.25, 0.0], u);
        camera.fov = 38;
        animateMolecularSynapse(globalTimeSec);
      }
    }

    // =========================================================================
    // SEQUENCE 04 (01:30–02:00) — HOW MEMORIES ARE MADE
    // Human moment -> Hippocampal & Cortical Consolidation -> Dendritic Spine Plasticity -> Recall
    // =========================================================================
    else if (seq === 3) {
      if (t < 7.2) {
        // Shot 4A: Warm human moment encoding a meaningful memory
        animatePortraitFace(globalTimeSec, 1.0, 'warm');
        world.brainRootGroup.visible = false;
        _skyColor.setHex(0x16141a);
        _fogColor.setHex(0x16141a);
        lights.key.color.setHex(0xffdfa8);
        lights.key.intensity = 1.62;

        const u = smoothstep(0.0, 7.2, t);
        lerpVec3(_camPos, [-0.7, 0.0, 6.6], [0.25, 0.15, 5.4], u);
        lerpVec3(_camTarget, [0.0, -0.2, 0.2], [0.0, 0.05, 0.15], u);
        camera.fov = 36;
      } else if (t < 17.5) {
        // Shot 4B: Translucent brain revealing Hippocampal Formation & distributed cortical consolidation loops
        world.brainRootGroup.position.set(0, 0.15, 0);
        world.brainRootGroup.scale.setScalar(1.22);
        world.leftHemiMat.opacity = 0.24;
        world.leftHemiMat.depthWrite = false;
        world.rightHemiMat.opacity = 0.15;
        world.rightHemiMat.depthWrite = false;
        world.vasculatureGroup.visible = false;
        world.hippocampusMat.emissiveIntensity = 1.05;
        world.thalamusMat.emissiveIntensity = 0.32;
        world.corpusCallosumMat.emissiveIntensity = 0.10;
        lights.key.intensity = 1.52;

        _skyColor.setHex(0x07131a);
        _fogColor.setHex(0x07131a);
        const u = smoothstep(7.2, 17.5, t);
        world.brainRootGroup.rotation.y = THREE.MathUtils.lerp(0.55, 1.35, u);
        lerpVec3(_camPos, [3.6, 0.55, 2.8], [3.1, 0.25, 1.9], u);
        lerpVec3(_camTarget, [0.0, -0.05, 0.0], [0.1, -0.15, 0.05], u);
        camera.fov = 37;

        animateBrainConnectome(
          globalTimeSec,
          { memory: 1.0, 'cortico-cortical': 0.55 },
          0.25,
        );
      } else if (t < 24.8) {
        // Shot 4C: Microscopic Synaptic Plasticity — dendritic spines enlarging & strengthening!
        world.portraitBrainStage.visible = false;
        world.neuronStage.visible = true;
        _skyColor.setHex(0x06121b);
        _fogColor.setHex(0x06121b);
        lights.key.color.setHex(0xffe4b6);
        lights.rim.color.setHex(0x7ae2c2);
        lights.rim.intensity = 1.65;

        const u = smoothstep(17.5, 24.8, t);
        lerpVec3(_camPos, [-6.4, 2.2, 4.9], [-4.5, 1.6, 4.1], u);
        lerpVec3(_camTarget, [-4.8, 1.4, 0.1], [-4.2, 1.1, 0.0], u);
        camera.fov = 38;
        animateMicroscopicNeurons(globalTimeSec, u);
      } else {
        // Shot 4D: Warm human recall portrait
        animatePortraitFace(globalTimeSec, 1.0, 'warm');
        world.brainRootGroup.visible = false;
        _skyColor.setHex(0x16141a);
        _fogColor.setHex(0x16141a);
        lights.key.color.setHex(0xffdfa8);
        const u = smoothstep(24.8, 30.0, t);
        lerpVec3(_camPos, [0.4, 0.0, 5.6], [-0.25, -0.1, 6.4], u);
        lerpVec3(_camTarget, [0.0, -0.15, 0.2], [0.0, -0.2, 0.2], u);
      }
    }

    // =========================================================================
    // SEQUENCE 05 (02:00–02:30) — THE BIOLOGY OF EMOTION
    // Subtle emotional human expressions -> Distributed Amygdala–Prefrontal–Hypothalamus–Autonomic Network
    // =========================================================================
    else if (seq === 4) {
      if (t < 8.5) {
        animatePortraitFace(globalTimeSec, 1.0, 'emotion-cycle');
        world.brainRootGroup.visible = false;
        _skyColor.setHex(0x151118);
        _fogColor.setHex(0x151118);
        lights.key.color.setHex(0xffd7b0);
        lights.key.intensity = 1.65;
        lights.rim.color.setHex(0xd88874);

        const u = smoothstep(0.0, 8.5, t);
        lerpVec3(_camPos, [0.85, -0.05, 6.2], [-0.45, 0.1, 5.4], u);
        lerpVec3(_camTarget, [0.0, -0.2, 0.2], [0.0, -0.1, 0.2], u);
        camera.fov = 36;
      } else {
        // Translucent brain spotlighting distributed Amygdala <-> Prefrontal <-> Hypothalamus <-> Brainstem
        world.brainRootGroup.position.set(0, 0.2, 0);
        world.brainRootGroup.scale.setScalar(1.22);
        world.leftHemiMat.opacity = 0.22;
        world.leftHemiMat.depthWrite = false;
        world.rightHemiMat.opacity = 0.16;
        world.rightHemiMat.depthWrite = false;
        world.vasculatureGroup.visible = false;

        const emoPulse = 0.72 + 0.28 * Math.sin(globalTimeSec * 2.8);
        world.amygdalaMat.emissiveIntensity = 1.25 * emoPulse;
        world.hypothalamusMat.emissiveIntensity = 0.95 * emoPulse;
        world.hippocampusMat.emissiveIntensity = 0.62;

        _skyColor.setHex(0x120d15);
        _fogColor.setHex(0x120d15);
        lights.key.color.setHex(0xffdfb8);
        lights.rim.color.setHex(0xf08c70);
        lights.rim.intensity = 1.5;

        const u = smoothstep(8.5, 30.0, t);
        world.brainRootGroup.rotation.y = THREE.MathUtils.lerp(-0.48, 0.85, u);
        lerpVec3(_camPos, [2.6, 0.25, 3.85], [3.4, -0.15, 2.75], u);
        lerpVec3(_camTarget, [0.0, -0.12, 0.2], [0.0, -0.25, 0.15], u);
        camera.fov = 38;

        animateBrainConnectome(
          globalTimeSec,
          { emotion: 1.0, memory: 0.45, consciousness: 0.32 },
          0.22,
        );
      }
    }

    // =========================================================================
    // SEQUENCE 06 (02:30–03:00) — HOW THE BRAIN CREATES YOUR REALITY
    // Cutaway Eye + Light Rays + Acoustic Waves -> Thalamic/Occipital Pathways -> Active Visual Illusion
    // =========================================================================
    else if (seq === 5) {
      if (t < 13.5) {
        // Shot 6A: Optical refraction inside cutaway human eye + optic nerve transduction + acoustic cochlea
        world.portraitBrainStage.visible = false;
        world.sensoryStage.visible = true;
        world.sensoryPathwayGroup.visible = true;
        world.illusionGroup.visible = false;

        _skyColor.setHex(0x08131d);
        _fogColor.setHex(0x08131d);
        lights.key.color.setHex(0xfff0d2);
        lights.key.intensity = 1.48;
        lights.fill.intensity = 0.48;
        lights.rim.color.setHex(0x76d6ee);
        lights.rim.intensity = 1.05;

        const u = smoothstep(0.0, 13.5, t);
        lerpVec3(_camPos, [-2.4, 0.35, 6.8], [0.65, 0.12, 6.6], u);
        lerpVec3(_camTarget, [-1.6, -0.22, 0.0], [0.4, -0.15, 0.0], u);
        camera.fov = 40;
        animateSensoryStage(globalTimeSec, 0.0);
      } else if (t < 22.2) {
        // Shot 6B: Translucent brain revealing sensory relay (Thalamus -> Occipital V1 & Auditory Cortex)
        world.brainRootGroup.position.set(0, 0.15, 0);
        world.brainRootGroup.scale.setScalar(1.2);
        world.leftHemiMat.opacity = 0.24;
        world.leftHemiMat.depthWrite = false;
        world.rightHemiMat.opacity = 0.16;
        world.rightHemiMat.depthWrite = false;
        world.vasculatureGroup.visible = false;
        world.thalamusMat.emissiveIntensity = 1.05;

        _skyColor.setHex(0x08131e);
        _fogColor.setHex(0x08131e);
        lights.key.intensity = 1.52;
        const u = smoothstep(13.5, 22.2, t);
        world.brainRootGroup.rotation.y = THREE.MathUtils.lerp(1.05, 2.15, u);
        lerpVec3(_camPos, [3.6, 0.55, 2.6], [2.4, 0.45, 3.6], u);
        lerpVec3(_camTarget, [0.0, 0.0, -0.2], [0.0, 0.05, -0.35], u);
        camera.fov = 38;

        animateBrainConnectome(
          globalTimeSec,
          { sensory: 1.0, 'cortico-cortical': 0.55, consciousness: 0.42 },
          0.35,
        );
      } else {
        // Shot 6C: Active Perception — Clean standalone Kanizsa Optical Illusion (optic nerve hidden!)
        world.portraitBrainStage.visible = false;
        world.sensoryStage.visible = true;
        world.sensoryPathwayGroup.visible = false;
        world.illusionGroup.visible = true;

        _skyColor.setHex(0x091420);
        _fogColor.setHex(0x091420);
        lights.key.intensity = 1.48;
        const u = smoothstep(22.2, 30.0, t);
        const reveal = smoothstep(23.0, 27.5, t);
        lerpVec3(_camPos, [3.05, 0.25, 6.2], [3.2, 0.16, 5.15], u);
        lerpVec3(_camTarget, [3.2, 0.15, 0.15], [3.2, 0.15, 0.15], u);
        camera.fov = 38;
        animateSensoryStage(globalTimeSec, reveal);
      }
    }

    // =========================================================================
    // SEQUENCE 07 (03:00–03:30) — THE MYSTERY OF CONSCIOUSNESS
    // SIGNATURE CLIMAX: Contemplative Portrait -> Eye Approach -> Large-Scale Distributed Connectome
    // =========================================================================
    else if (seq === 6) {
      if (t < 8.5) {
        // Shot 7A: Quiet contemplative portrait, slow camera approach toward the eyes
        animatePortraitFace(globalTimeSec, 1.0, 'contemplative');
        world.brainRootGroup.visible = false;
        world.starBackdropGroup.visible = true;
        _skyColor.setHex(0x090f1a);
        _fogColor.setHex(0x090f1a);
        lights.key.color.setHex(0xffe7c6);
        lights.key.intensity = 1.58;
        lights.rim.color.setHex(0x88c8ee);
        lights.rim.intensity = 1.15;

        const u = smoothstep(0.0, 8.5, t);
        lerpVec3(_camPos, [-0.55, 0.05, 6.5], [0.42, -0.05, 3.35], u);
        lerpVec3(_camTarget, [0.0, -0.15, 0.3], [0.46, -0.08, 1.45], u);
        camera.fov = 35;
      } else {
        // Shot 7B (8.5-30s): Breathtaking 3D Large-Scale Distributed Functional Connectome!
        // Explicitly non-localized shifting waves across whole brain (never a single glowing "consciousness ball"!)
        world.brainRootGroup.position.set(0, 0.15, 0);
        world.brainRootGroup.scale.setScalar(1.26);
        world.leftHemiMat.opacity = 0.14;
        world.leftHemiMat.depthWrite = false;
        world.rightHemiMat.opacity = 0.14;
        world.rightHemiMat.depthWrite = false;
        world.vasculatureGroup.visible = false;
        world.starBackdropGroup.visible = true;
        world.corpusCallosumMat.emissiveIntensity = 0.10;

        _skyColor.setHex(0x060c16);
        _fogColor.setHex(0x060c16);
        lights.key.color.setHex(0xd8ecff);
        lights.key.intensity = 1.48;
        lights.rim.color.setHex(0x80d8f2);
        lights.rim.intensity = 1.35;

        const u = smoothstep(8.5, 30.0, t);
        world.brainRootGroup.rotation.y = THREE.MathUtils.lerp(-0.35, Math.PI * 1.15, u);
        lerpVec3(_camPos, [0.2, 0.65, 4.45], [3.2, 1.15, 3.55], u);
        lerpVec3(_camTarget, [0.0, 0.15, 0.0], [0.0, 0.12, 0.0], u);
        camera.fov = 40;

        // Shifting distributed functional coherence across all interconnected brain networks!
        const wA = 0.55 + 0.45 * Math.sin(globalTimeSec * 0.75);
        const wB = 0.55 + 0.45 * Math.cos(globalTimeSec * 0.62 + 1.2);
        animateBrainConnectome(
          globalTimeSec,
          {
            consciousness: 1.0,
            'cortico-cortical': 0.92,
            memory: wA * 0.78,
            sensory: wB * 0.75,
            emotion: (1 - wA) * 0.65 + 0.2,
            cerebellar: wB * 0.68,
          },
          0.95,
        );
      }
    }

    // =========================================================================
    // SEQUENCE 08 (03:30–04:00) — THE UNIVERSE WITHIN
    // Microscopic Neural Forest -> Complete Brain -> Translucent Cranium -> Human Portrait under Stars + Title Card
    // =========================================================================
    else if (seq === 7) {
      if (t < 8.8) {
        // Shot 8A: Final soaring microscopic glide through living neural forest
        world.portraitBrainStage.visible = false;
        world.neuronStage.visible = true;
        _skyColor.setHex(0x06101b);
        _fogColor.setHex(0x06101b);
        lights.key.color.setHex(0xffe7c2);
        lights.rim.color.setHex(0x88daf2);
        lights.rim.intensity = 1.65;

        const u = smoothstep(0.0, 8.8, t);
        lerpVec3(_camPos, [4.8, 1.2, 5.4], [-3.8, 1.8, 8.8], u);
        lerpVec3(_camTarget, [0.5, 0.1, 0.0], [-1.2, 0.3, 0.0], u);
        camera.fov = 42;
        animateMicroscopicNeurons(globalTimeSec, 0.35);
      } else {
        // Shot 8B–8C (8.8-30s): Seamless pull-back from living 3D Brain -> Cranium -> Warm Human Portrait under subtle Stars!
        world.starBackdropGroup.visible = true;

        const skullBand = smoothstep(13.0, 15.8, t) * (1.0 - smoothstep(17.2, 20.0, t));
        const portraitReturn = smoothstep(15.2, 20.2, t);
        const brainFadeToInside = 1.0 - portraitReturn;

        animatePortraitFace(globalTimeSec, portraitReturn, 'wonder');
        world.craniumGroup.visible = skullBand > 0.015;
        world.craniumMat.opacity = skullBand * 0.24;

        world.brainRootGroup.scale.setScalar(THREE.MathUtils.lerp(1.08, 0.92, portraitReturn));
        world.brainRootGroup.rotation.y = THREE.MathUtils.lerp(0.62, 0.0, smoothstep(8.8, 17.5, t));

        _skyColor.lerpColors(new THREE.Color(0x08111d), new THREE.Color(0x0b1526), smoothstep(16.0, 26.0, t));
        _fogColor.copy(_skyColor);
        lights.key.color.lerpColors(new THREE.Color(0xfff1dc), new THREE.Color(0xffdfa8), portraitReturn);
        lights.key.intensity = 1.62;
        lights.rim.color.setHex(0x90caf2);
        lights.rim.intensity = 1.15;

        if (t < 18.5) {
          const u = smoothstep(8.8, 18.5, t);
          lerpVec3(_camPos, [2.35, 0.85, 3.6], [0.85, 0.15, 6.2], u);
          lerpVec3(_camTarget, [0.0, 0.34, 0.0], [0.0, 0.05, 0.1], u);
        } else {
          // Final pull-back anchoring full human portrait gracefully in lower-center beneath starry midnight sky for the 3-line Title Card!
          const u = smoothstep(18.5, 30.0, t);
          lerpVec3(_camPos, [0.85, 0.15, 6.2], [0.25, -0.15, 8.95], u);
          lerpVec3(_camTarget, [0.0, 0.05, 0.1], [0.0, 1.48, 0.0], u);
        }
        camera.fov = 38;

        animateBrainConnectome(
          globalTimeSec,
          { consciousness: brainFadeToInside * 0.72, 'cortico-cortical': brainFadeToInside * 0.58 },
          brainFadeToInside * 0.75,
        );
      }
    }

    // Apply atmospheric background, exponential depth fog & camera transform
    scene.background = _skyColor;
    if (!scene.fog || !(scene.fog instanceof THREE.FogExp2)) {
      scene.fog = new THREE.FogExp2(_fogColor.getHex(), world.neuronStage.visible ? 0.036 : 0.018);
    } else {
      scene.fog.color.copy(_fogColor);
      scene.fog.density = world.neuronStage.visible ? 0.036 : world.synapseStage.visible ? 0.025 : 0.018;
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
