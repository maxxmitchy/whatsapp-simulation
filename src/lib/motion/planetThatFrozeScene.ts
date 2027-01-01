import * as THREE from 'three';
import {
  clamp,
  lerp,
  smoothstep,
  type PlanetThatFrozeFilmRig,
} from './planetThatFrozeAssets';

export const PLANET_THAT_FROZE_SEQUENCE_COUNT = 8;
export const PLANET_THAT_FROZE_SEQUENCE_DURATION_SEC = 30;
export const PLANET_THAT_FROZE_TOTAL_DURATION_MS =
  PLANET_THAT_FROZE_SEQUENCE_COUNT * PLANET_THAT_FROZE_SEQUENCE_DURATION_SEC * 1000; // 240,000ms

// Reusable module-scope math objects (zero GC per frame)
const _dummy = new THREE.Object3D();
const _camPos = new THREE.Vector3();
const _camLook = new THREE.Vector3();
const _tmpColor = new THREE.Color();

function hideAllStages(rig: PlanetThatFrozeFilmRig): void {
  rig.rodiniaCoast.root.visible = false;
  rig.planetaryGlobe.root.visible = false;
  rig.glacierWorld.root.visible = false;
  rig.subglacialRefuge.root.visible = false;
  rig.greatThaw.root.visible = false;
  rig.ediacaranSea.root.visible = false;
  rig.planetaryGlobe.albedoDiagramGroup.visible = false;
  rig.glacierWorld.volcanoGroup.visible = false;
  rig.greatThaw.stratigraphyGroup.visible = false;
  rig.sky.mesh.visible = true;
}

function updateSnowParticles(
  mesh: THREE.InstancedMesh,
  seeds: Float32Array,
  t: number,
  windSpeed: number,
  opacity: number,
): void {
  const mat = mesh.material as THREE.MeshBasicMaterial;
  mat.opacity = opacity;
  mesh.visible = opacity > 0.01;
  if (!mesh.visible) return;
  const count = mesh.count;
  for (let i = 0; i < count; i++) {
    const bx = seeds[i * 4];
    const by = seeds[i * 4 + 1];
    const bz = seeds[i * 4 + 2];
    const spd = seeds[i * 4 + 3];
    const x = ((bx + t * windSpeed * spd + 23) % 46) - 23;
    const y = ((by - t * 2.1 * spd + 20) % 20);
    const z = bz + Math.sin(t * 0.9 + i) * 0.7;
    _dummy.position.set(x, y, z);
    _dummy.rotation.set(t * 1.4 + i, t * 0.9, 0);
    _dummy.scale.setScalar(0.65 + (spd - 0.5) * 0.5);
    _dummy.updateMatrix();
    mesh.setMatrixAt(i, _dummy.matrix);
  }
  mesh.instanceMatrix.needsUpdate = true;
}

// =============================================================================
// SEQUENCE 01 (00:00–00:30): BEFORE THE FREEZE (~750 Ma Rodinia)
// =============================================================================
function updateSequence01(rig: PlanetThatFrozeFilmRig, t: number, camera: THREE.PerspectiveCamera): void {
  const u = clamp(t / 30, 0, 1);

  if (t < 19.5) {
    // Beats 1–2 (0–19.5s): Vast ancient sunlit Proterozoic ocean & barren volcanic Rodinia coastlines
    rig.rodiniaCoast.root.visible = true;
    rig.sky.mesh.visible = true;
    rig.sky.uniforms.uZenith.value.set('#144278');
    rig.sky.uniforms.uHorizon.value.set('#9fd0e6');
    rig.sky.uniforms.uSunColor.value.set('#fff1d4');
    rig.sky.uniforms.uSunDir.value.set(0.55, 0.36, -0.75).normalize();
    rig.sky.uniforms.uCloudTint.value.set('#f0f6fc');
    rig.sky.uniforms.uCloudDensity.value = 0.44;
    rig.sky.uniforms.uTime.value = t;

    rig.fog.color.set('#94c5dc');
    rig.fog.density = 0.0052;
    // Front-right golden sunlight illuminating the volcanic basalt & terracotta cliffs
    rig.keyLight.color.set('#fff3db');
    rig.keyLight.intensity = 1.92;
    rig.keyLight.position.set(28, 22, 26);
    rig.hemiLight.color.set('#c8e8fa');
    rig.hemiLight.groundColor.set('#524238');
    rig.hemiLight.intensity = 1.08;

    rig.rodiniaCoast.oceanUniforms.uTime.value = t;
    rig.rodiniaCoast.oceanUniforms.uSunDir.value.set(0.58, 0.44, 0.68).normalize();
    rig.rodiniaCoast.oceanUniforms.uFrostMix.value = 0;
    rig.rodiniaCoast.terrainUniforms.uFrostLevel.value = 0;
    rig.rodiniaCoast.terrainUniforms.uWeatherWetness.value = 0;
    rig.rodiniaCoast.rainSheets.visible = false;
    rig.rodiniaCoast.co2DrawdownMotes.visible = false;
    for (const r of rig.rodiniaCoast.riverMeshes) {
      (r.material as THREE.MeshStandardMaterial).opacity = 0;
    }

    // Soft wispy volcanic fumarole steam plumes over distant Rodinia caldera peaks
    for (const puff of rig.rodiniaCoast.fumarolePlumes) {
      const { baseX, baseY, baseZ, idx, peakIdx } = puff.userData as {
        baseX: number;
        baseY: number;
        baseZ: number;
        idx: number;
        peakIdx: number;
      };
      const pMat = puff.material as THREE.ShaderMaterial;
      if (pMat.uniforms?.uTime) pMat.uniforms.uTime.value = t;
      const cycle = ((t * 0.14 + idx / 6 + peakIdx * 0.25) % 1);
      puff.position.set(baseX + cycle * 7.5, baseY + cycle * 10.5, baseZ + Math.sin(t * 0.4 + idx) * 0.9);
      puff.scale.setScalar(0.65 + cycle * 1.65);
    }

    // Sweeping wide aerial over sunlit Proterozoic waves & surf toward barren volcanic Rodinia highlands
    const p = smoothstep(0, 19.5, t);
    _camPos.set(lerp(28, 3, p), lerp(10.5, 15.8, p), lerp(30, 21, p));
    _camLook.set(lerp(-5, -10, p), lerp(3.4, 5.8, p), lerp(-12, -24, p));
    camera.position.copy(_camPos);
    camera.lookAt(_camLook);
  } else {
    // Beat 3 (19.5–30.0s): Orbital scientific reconstruction of supercontinent Rodinia (~750 Ma)
    const p = smoothstep(19.5, 30.0, t);
    rig.planetaryGlobe.root.visible = true;
    rig.sky.mesh.visible = false;
    rig.scene.background = _tmpColor.set('#020710');
    rig.fog.density = 0;

    rig.planetaryGlobe.globeGroup.position.set(0, 0, 0);
    rig.planetaryGlobe.globeGroup.rotation.set(0.16, lerp(-0.48, 0.25, p), 0.10);
    rig.planetaryGlobe.planetUniforms.uTime.value = t;
    rig.planetaryGlobe.planetUniforms.uContinentalRift.value = 0.04;
    rig.planetaryGlobe.planetUniforms.uIceExtent.value = 0.06;
    rig.planetaryGlobe.planetUniforms.uSlushballBelt.value = 0;
    rig.planetaryGlobe.planetUniforms.uEdiacaranMode.value = 0;
    rig.planetaryGlobe.cloudUniforms.uTime.value = t;
    rig.planetaryGlobe.cloudUniforms.uCloudOpacity.value = 0.34;

    // Clean full-globe orbital framing with starry cosmos around the Rayleigh limb!
    _camPos.set(lerp(2.4, 0.6, p), lerp(1.5, 0.6, p), lerp(15.6, 14.4, p));
    _camLook.set(0, 0, 0);
    camera.position.copy(_camPos);
    camera.lookAt(_camLook);
  }
  void u;
}

// =============================================================================
// SEQUENCE 02 (00:30–01:00): THE PLANET BEGINS TO COOL
// =============================================================================
function updateSequence02(rig: PlanetThatFrozeFilmRig, t: number, camera: THREE.PerspectiveCamera): void {
  if (t < 11.5) {
    // Beat 1 (0–11.5s): Rodinia continental arrangement fracturing at low latitudes
    const p = smoothstep(0, 11.5, t);
    rig.planetaryGlobe.root.visible = true;
    rig.sky.mesh.visible = false;
    rig.scene.background = _tmpColor.set('#030812');
    rig.fog.density = 0;

    rig.planetaryGlobe.globeGroup.position.set(0, 0, 0);
    rig.planetaryGlobe.globeGroup.rotation.set(0.14, lerp(0.18, 0.72, p), 0.08);
    rig.planetaryGlobe.planetUniforms.uTime.value = t + 30;
    rig.planetaryGlobe.planetUniforms.uContinentalRift.value = lerp(0.05, 0.94, p);
    rig.planetaryGlobe.planetUniforms.uIceExtent.value = lerp(0.07, 0.24, p);
    rig.planetaryGlobe.planetUniforms.uSlushballBelt.value = 0;
    rig.planetaryGlobe.planetUniforms.uEdiacaranMode.value = 0;
    rig.planetaryGlobe.cloudUniforms.uTime.value = t + 30;
    rig.planetaryGlobe.cloudUniforms.uCloudOpacity.value = 0.36;

    _camPos.set(lerp(0.6, -1.2, p), lerp(0.5, 0.25, p), lerp(14.8, 13.8, p));
    camera.position.copy(_camPos);
    camera.lookAt(0, 0, 0);
  } else {
    // Beats 2–3 (11.5–30.0s): Rainfall, chemical weathering, rivers to the sea, CO2 drawdown & creeping frost
    const p = smoothstep(11.5, 30.0, t);
    rig.rodiniaCoast.root.visible = true;
    rig.sky.mesh.visible = true;
    rig.sky.uniforms.uZenith.value.set('#284666').lerp(_tmpColor.set('#325370'), p);
    rig.sky.uniforms.uHorizon.value.set('#8db0c7');
    rig.sky.uniforms.uSunColor.value.set('#e6f0f7');
    rig.sky.uniforms.uCloudTint.value.set('#c4d6e3');
    rig.sky.uniforms.uCloudDensity.value = 0.74;
    rig.sky.uniforms.uTime.value = t + 30;

    rig.fog.color.set('#85a8bf');
    rig.fog.density = 0.0068;
    // Storm-diffused front-side light so the wet basalt canyon & rivers read with rich relief!
    rig.keyLight.color.set('#e8f2fa');
    rig.keyLight.intensity = 1.52;
    rig.keyLight.position.set(22, 24, 24);
    rig.hemiLight.color.set('#b4d4ea');
    rig.hemiLight.groundColor.set('#3a4854');
    rig.hemiLight.intensity = 1.08;

    rig.rodiniaCoast.oceanUniforms.uTime.value = t + 30;
    rig.rodiniaCoast.oceanUniforms.uFrostMix.value = smoothstep(0.45, 1.0, p) * 0.72;
    rig.rodiniaCoast.terrainUniforms.uWeatherWetness.value = smoothstep(0, 0.35, p);
    rig.rodiniaCoast.terrainUniforms.uFrostLevel.value = smoothstep(0.32, 1.0, p);

    // Braided weathering rivers visibly carrying dissolved minerals into the sea
    const riverAlpha = smoothstep(0.05, 0.25, p) * 0.85;
    for (const r of rig.rodiniaCoast.riverMeshes) {
      (r.material as THREE.MeshStandardMaterial).opacity = riverAlpha;
    }

    // Fine silver chemical-weathering rain streaks
    const rainOpacity = smoothstep(0, 0.2, p) * (1 - smoothstep(0.75, 1.0, p)) * 0.32;
    (rig.rodiniaCoast.rainSheets.material as THREE.MeshBasicMaterial).opacity = rainOpacity;
    rig.rodiniaCoast.rainSheets.visible = rainOpacity > 0.01;
    if (rig.rodiniaCoast.rainSheets.visible) {
      const seeds = rig.rodiniaCoast.rainSeeds;
      for (let i = 0; i < rig.rodiniaCoast.rainSheets.count; i++) {
        const rx = seeds[i * 4];
        const ry = ((seeds[i * 4 + 1] - t * 14.5 * seeds[i * 4 + 3]) % 24 + 24) % 24;
        const rz = seeds[i * 4 + 2];
        _dummy.position.set(rx, ry, rz);
        _dummy.rotation.set(0, 0, 0.08);
        _dummy.scale.set(1, 1, 1);
        _dummy.updateMatrix();
        rig.rodiniaCoast.rainSheets.setMatrixAt(i, _dummy.matrix);
      }
      rig.rodiniaCoast.rainSheets.instanceMatrix.needsUpdate = true;
    }

    // Subtle tiny atmospheric mineral-drawdown shimmer motes
    const co2Opacity = smoothstep(0.12, 0.35, p) * 0.42;
    (rig.rodiniaCoast.co2DrawdownMotes.material as THREE.MeshBasicMaterial).opacity = co2Opacity;
    rig.rodiniaCoast.co2DrawdownMotes.visible = co2Opacity > 0.01;
    if (rig.rodiniaCoast.co2DrawdownMotes.visible) {
      const seeds = rig.rodiniaCoast.co2Seeds;
      for (let i = 0; i < rig.rodiniaCoast.co2DrawdownMotes.count; i++) {
        const cx = seeds[i * 4] + Math.sin(t * 0.9 + seeds[i * 4 + 3]) * 0.6;
        const cy = 1.5 + (((seeds[i * 4 + 1] - t * 2.1) % 13 + 13) % 13);
        const cz = seeds[i * 4 + 2];
        _dummy.position.set(cx, cy, cz);
        _dummy.rotation.set(0, 0, 0);
        _dummy.scale.setScalar(0.8);
        _dummy.updateMatrix();
        rig.rodiniaCoast.co2DrawdownMotes.setMatrixAt(i, _dummy.matrix);
      }
      rig.rodiniaCoast.co2DrawdownMotes.instanceMatrix.needsUpdate = true;
    }

    // Sweeping elevated aerial framing the entire rain-swept valley, braided runoff rivers, frost ridges & cooling sea!
    _camPos.set(lerp(-14, 14, p), lerp(15.2, 11.4, p), lerp(18, 26, p));
    _camLook.set(lerp(-5, -3, p), lerp(4.2, 2.4, p), lerp(-16, -6, p));
    camera.position.copy(_camPos);
    camera.lookAt(_camLook);
  }
}

// =============================================================================
// SEQUENCE 03 (01:00–01:30): THE FREEZING ACCELERATES (ICE-ALBEDO FEEDBACK)
// =============================================================================
function updateSequence03(rig: PlanetThatFrozeFilmRig, t: number, camera: THREE.PerspectiveCamera): void {
  if (t < 16.5) {
    // Beats 1–2 (0–16.5s): Scientific 3D Ice-Albedo Feedback visualization on the cooling planet
    const p = smoothstep(0, 16.5, t);
    rig.planetaryGlobe.root.visible = true;
    rig.planetaryGlobe.albedoDiagramGroup.visible = true;
    rig.sky.mesh.visible = false;
    rig.scene.background = _tmpColor.set('#020712');
    rig.fog.density = 0;

    rig.planetaryGlobe.globeGroup.position.set(-1.6, 0, 0);
    rig.planetaryGlobe.albedoDiagramGroup.position.set(-1.6, 0, 0);
    rig.planetaryGlobe.globeGroup.rotation.set(0.08, lerp(0.25, 0.85, p), 0.04);
    rig.planetaryGlobe.planetUniforms.uTime.value = t + 60;
    rig.planetaryGlobe.planetUniforms.uContinentalRift.value = 0.85;
    const iceExtent = lerp(0.22, 0.88, p);
    rig.planetaryGlobe.planetUniforms.uIceExtent.value = iceExtent;
    rig.planetaryGlobe.planetUniforms.uSlushballBelt.value = 0;
    rig.planetaryGlobe.planetUniforms.uEdiacaranMode.value = 0;
    rig.planetaryGlobe.cloudUniforms.uCloudOpacity.value = 0.22;

    // Animate glowing golden incoming solar beams vs crisp ice-blue reflected beams vs warm ocean absorption rings
    for (let i = 0; i < rig.planetaryGlobe.incomingRays.length; i++) {
      const inMesh = rig.planetaryGlobe.incomingRays[i];
      const outMesh = rig.planetaryGlobe.reflectedRays[i];
      const ring = rig.planetaryGlobe.absorbedRings[i];
      const lat = Math.abs((inMesh.userData as { lat: number }).lat);
      const isIceCovered = lat > lerp(0.95, -0.05, iceExtent);

      const inMat = inMesh.material as THREE.ShaderMaterial;
      inMat.uniforms.uTime.value = t + i * 0.4;
      inMat.uniforms.uOpacity.value = 0.86;

      const outMat = outMesh.material as THREE.ShaderMaterial;
      outMat.uniforms.uTime.value = t + i * 0.4;
      outMat.uniforms.uOpacity.value = isIceCovered ? 0.94 : 0.14;
      outMesh.scale.setScalar(isIceCovered ? 1.0 : 0.65);

      const absorbAlpha = isIceCovered ? 0.0 : 0.78 * (0.65 + 0.35 * Math.sin(t * 3.5 + i));
      (ring.material as THREE.MeshBasicMaterial).opacity = absorbAlpha;
      ring.scale.setScalar(1.0 + 0.32 * Math.sin(t * 3.5 + i));
    }

    _camPos.set(lerp(1.0, 0.4, p), lerp(0.6, 0.2, p), lerp(15.6, 14.8, p));
    camera.position.copy(_camPos);
    camera.lookAt(0.35, 0, 0);
  } else {
    // Beat 3 (16.5–30.0s): Aerial tracking shot along towering sculpted crevassed glaciers advancing across sea ice
    const p = smoothstep(16.5, 30.0, t);
    rig.glacierWorld.root.visible = true;
    rig.glacierWorld.volcanoGroup.visible = false;
    rig.sky.mesh.visible = true;
    rig.sky.uniforms.uZenith.value.set('#1a4978');
    rig.sky.uniforms.uHorizon.value.set('#b0d3e6');
    rig.sky.uniforms.uSunColor.value.set('#fff5e4');
    rig.sky.uniforms.uSunDir.value.set(-0.55, 0.28, -0.78).normalize();
    rig.sky.uniforms.uCloudTint.value.set('#d8e8f4');
    rig.sky.uniforms.uCloudDensity.value = 0.54;
    rig.sky.uniforms.uTime.value = t + 60;

    rig.fog.color.set('#a4c9de');
    rig.fog.density = 0.0068;
    // Front-side raking polar light so glacial ridges sparkle against cobalt crevasse shadows (never dark navy silhouette!)
    rig.keyLight.color.set('#f8fafc');
    rig.keyLight.intensity = 1.48;
    rig.keyLight.position.set(26, 20, 24);
    rig.hemiLight.color.set('#b2d8f0');
    rig.hemiLight.groundColor.set('#315b80');
    rig.hemiLight.intensity = 0.96;

    rig.glacierWorld.advancingGlacierTongue.position.set(0, 0, lerp(-5.5, 4.5, p));
    rig.glacierWorld.seaIceUniforms.uTime.value = t + 60;
    rig.glacierWorld.seaIceUniforms.uMeltLeads.value = 0;

    updateSnowParticles(rig.glacierWorld.snowParticles, rig.glacierWorld.snowSeeds, t, 5.2, 0.62);

    _camPos.set(lerp(15.5, -12.5, p), lerp(9.2, 6.8, p), lerp(22.5, 16.5, p));
    _camLook.set(lerp(0, 1.5, p), lerp(3.2, 3.4, p), lerp(-2, 2.5, p));
    camera.position.copy(_camPos);
    camera.lookAt(_camLook);
  }
}

// =============================================================================
// SEQUENCE 04 (01:30–02:00): A WORLD TRAPPED IN ICE (HARD SNOWBALL VS SLUSHBALL)
// =============================================================================
function updateSequence04(rig: PlanetThatFrozeFilmRig, t: number, camera: THREE.PerspectiveCamera): void {
  if (t < 19.0) {
    // Beats 1–2 (0–19.0s): Orbital Snowball Earth -> nuanced Hard Snowball vs. Equatorial Slushball comparison
    const p = smoothstep(0, 19.0, t);
    rig.planetaryGlobe.root.visible = true;
    rig.sky.mesh.visible = false;
    rig.scene.background = _tmpColor.set('#020710');
    rig.fog.density = 0;

    rig.planetaryGlobe.globeGroup.position.set(0, 0, 0);
    rig.planetaryGlobe.globeGroup.rotation.set(0.14, lerp(0.1, 1.15, p), 0.08);
    rig.planetaryGlobe.planetUniforms.uTime.value = t + 90;
    rig.planetaryGlobe.planetUniforms.uContinentalRift.value = 0.85;
    rig.planetaryGlobe.planetUniforms.uIceExtent.value = 1.0;
    const slush = smoothstep(9.5, 14.2, t) * (1 - smoothstep(17.5, 19.0, t) * 0.12);
    rig.planetaryGlobe.planetUniforms.uSlushballBelt.value = slush;
    rig.planetaryGlobe.planetUniforms.uEdiacaranMode.value = 0;
    rig.planetaryGlobe.cloudUniforms.uCloudOpacity.value = lerp(0.18, 0.08, slush);

    _camPos.set(lerp(-1.4, 1.2, p), lerp(0.9, 0.2, p), lerp(14.8, 13.8, p));
    camera.position.copy(_camPos);
    camera.lookAt(0, 0, 0);
  } else {
    // Beat 3 (19.0–30.0s): Vast frozen glacial coastline & thick pressure-ridged sea ice under cold polar light
    const p = smoothstep(19.0, 30.0, t);
    rig.glacierWorld.root.visible = true;
    rig.glacierWorld.volcanoGroup.visible = false;
    rig.sky.mesh.visible = true;
    rig.sky.uniforms.uZenith.value.set('#16365c');
    rig.sky.uniforms.uHorizon.value.set('#96bad1');
    rig.sky.uniforms.uSunColor.value.set('#edf3fa');
    rig.sky.uniforms.uSunDir.value.set(0.65, 0.20, -0.74).normalize();
    rig.sky.uniforms.uCloudTint.value.set('#cbddeb');
    rig.sky.uniforms.uCloudDensity.value = 0.42;
    rig.sky.uniforms.uTime.value = t + 90;

    rig.fog.color.set('#92b6cc');
    rig.fog.density = 0.0072;
    rig.keyLight.color.set('#edf5fc');
    rig.keyLight.intensity = 1.42;
    rig.keyLight.position.set(26, 16, 22);
    rig.hemiLight.color.set('#a8cee8');
    rig.hemiLight.groundColor.set('#2b4f73');
    rig.hemiLight.intensity = 0.94;

    rig.glacierWorld.advancingGlacierTongue.position.set(0, 0, 4.5);
    rig.glacierWorld.seaIceUniforms.uTime.value = t + 90;
    rig.glacierWorld.seaIceUniforms.uMeltLeads.value = 0;

    updateSnowParticles(rig.glacierWorld.snowParticles, rig.glacierWorld.snowSeeds, t + 90, 7.2, 0.72);

    _camPos.set(lerp(-14, 7, p), lerp(5.0, 8.4, p), lerp(20.5, 26.5, p));
    _camLook.set(lerp(2, -1, p), lerp(3.0, 3.2, p), lerp(0, -6, p));
    camera.position.copy(_camPos);
    camera.lookAt(_camLook);
  }
}

// =============================================================================
// SEQUENCE 05 (02:00–02:30): LIFE BENEATH THE ICE (MICROBES & HYDROTHERMAL VENTS)
// =============================================================================
function updateSequence05(rig: PlanetThatFrozeFilmRig, t: number, camera: THREE.PerspectiveCamera): void {
  rig.subglacialRefuge.root.visible = true;
  rig.sky.mesh.visible = false;

  const depthT = smoothstep(13.5, 21.5, t);
  const bgCol = _tmpColor.set('#04293d').lerp(new THREE.Color('#040d18'), depthT);
  rig.scene.background = bgCol.clone();
  rig.fog.color.copy(bgCol);
  rig.fog.density = lerp(0.020, 0.026, depthT);

  rig.keyLight.color.set('#86dcf8').lerp(new THREE.Color('#c8dff0'), depthT * 0.55);
  rig.keyLight.intensity = lerp(1.42, 1.48, depthT);
  rig.keyLight.position.set(lerp(4, 6, depthT), lerp(16, -2.5, depthT), lerp(10, 9.5, depthT));
  rig.hemiLight.color.set('#52bed9');
  rig.hemiLight.groundColor.set('#223344');
  rig.hemiLight.intensity = lerp(0.92, 0.88, depthT);

  const ceilMat = rig.subglacialRefuge.iceCeiling.material as THREE.ShaderMaterial;
  if (ceilMat.uniforms?.uTime) ceilMat.uniforms.uTime.value = t;

  // Silky volumetric subglacial sunbeams (fade out smoothly in deep abyss)
  rig.subglacialRefuge.sunbeams.forEach((beam, idx) => {
    beam.position.x = -3.0 + idx * 1.25 + Math.sin(t * 0.45 + idx) * 0.35;
    const mat = beam.material as THREE.ShaderMaterial;
    mat.uniforms.uTime.value = t + idx * 0.7;
    mat.uniforms.uOpacity.value = (0.24 + 0.04 * Math.sin(t * 1.2 + idx)) * (1 - depthT * 0.96);
  });

  // Delicate glowing microscopic single-celled algae & cyanobacteria
  const mSeeds = rig.subglacialRefuge.microbeSeeds;
  for (let i = 0; i < rig.subglacialRefuge.microbeSwarm.count; i++) {
    const mx = mSeeds[i * 4] + Math.sin(t * 0.55 + mSeeds[i * 4 + 3]) * 0.45;
    const my = mSeeds[i * 4 + 1] + Math.cos(t * 0.42 + i * 0.3) * 0.3;
    const mz = mSeeds[i * 4 + 2] + Math.sin(t * 0.35 + i) * 0.35;
    _dummy.position.set(mx, my, mz);
    _dummy.rotation.set(t * 0.5 + i, t * 0.4, 0);
    _dummy.scale.setScalar(0.65 + (i % 4) * 0.25);
    _dummy.updateMatrix();
    rig.subglacialRefuge.microbeSwarm.setMatrixAt(i, _dummy.matrix);
  }
  rig.subglacialRefuge.microbeSwarm.instanceMatrix.needsUpdate = true;

  // Buoyant turbulent black-smoker plumes rising from craggy sulfide chimneys
  const vSeeds = rig.subglacialRefuge.ventPlumeSeeds;
  for (let i = 0; i < rig.subglacialRefuge.ventPlumes.count; i++) {
    const vx = vSeeds[i * 4];
    const vy = vSeeds[i * 4 + 1];
    const vz = vSeeds[i * 4 + 2];
    const phase = (vSeeds[i * 4 + 3] + t * 0.22) % 1;
    const sway = Math.sin(t * 1.4 + i) * 0.42 * phase;
    _dummy.position.set(vx + sway, vy + phase * 6.5, vz + Math.cos(t * 1.1 + i) * 0.32 * phase);
    _dummy.rotation.set(phase * 3, i, 0);
    _dummy.scale.setScalar(0.55 + phase * 2.2);
    _dummy.updateMatrix();
    rig.subglacialRefuge.ventPlumes.setMatrixAt(i, _dummy.matrix);
  }
  rig.subglacialRefuge.ventPlumes.instanceMatrix.needsUpdate = true;

  for (const glow of rig.subglacialRefuge.ventGlows) {
    glow.intensity = (14.5 + Math.sin(t * 4.5) * 2.2) * (0.45 + depthT * 0.95);
  }

  // Beat 1–2 frames BOTH translucent glowing ice ceiling overhead & microbial mats below; Beat 3 descends cleanly to abyssal vents!
  if (t < 15.0) {
    const p = smoothstep(0, 15.0, t);
    _camPos.set(lerp(-4.6, 3.8, p), lerp(2.0, 1.0, p), lerp(9.2, 6.4, p));
    _camLook.set(lerp(0.2, 0, p), lerp(2.4, 0.2, p), lerp(-2.5, -2.5, p));
  } else {
    const p = smoothstep(15.0, 30.0, t);
    _camPos.set(lerp(3.8, -1.8, p), lerp(1.0, -8.2, p), lerp(6.4, 5.2, p));
    _camLook.set(lerp(0, 0.2, p), lerp(0.2, -8.8, p), lerp(-2.5, -4.4, p));
  }
  camera.position.copy(_camPos);
  camera.lookAt(_camLook);
}

// =============================================================================
// SEQUENCE 06 (02:30–03:00): THE PLANET BEGINS TO THAW (VOLCANIC CO2 GREENHOUSE)
// =============================================================================
function updateSequence06(rig: PlanetThatFrozeFilmRig, t: number, camera: THREE.PerspectiveCamera): void {
  const u = clamp(t / 30, 0, 1);
  rig.glacierWorld.root.visible = true;
  rig.glacierWorld.volcanoGroup.visible = true;
  rig.sky.mesh.visible = true;

  // Atmosphere gradually warms from cold steel-blue to amber-tinted high-CO2 greenhouse sky
  const warmT = smoothstep(0.25, 0.95, u);
  rig.sky.uniforms.uZenith.value.set('#1c3350').lerp(_tmpColor.set('#473b31'), warmT * 0.65);
  rig.sky.uniforms.uHorizon.value.set('#84a4bd').lerp(_tmpColor.set('#d9a472'), warmT * 0.72);
  rig.sky.uniforms.uSunColor.value.set('#fae0b8');
  rig.sky.uniforms.uSunDir.value.set(0.35, 0.24, -0.9).normalize();
  rig.sky.uniforms.uCloudTint.value.set('#ccd4dc').lerp(_tmpColor.set('#e5c199'), warmT * 0.6);
  rig.sky.uniforms.uCloudDensity.value = 0.60;
  rig.sky.uniforms.uTime.value = t + 150;

  rig.fog.color.set('#84a0b5').lerp(_tmpColor.set('#bf9f82'), warmT * 0.58);
  rig.fog.density = 0.0066;
  // Front-side warm volcanic sunlight so the craggy snow-streaked stratovolcano flanks look rich & tactile!
  rig.keyLight.color.set('#fde6c4');
  rig.keyLight.intensity = 1.52;
  rig.keyLight.position.set(24, 22, 22);
  rig.hemiLight.color.set('#d6ccb8');
  rig.hemiLight.groundColor.set('#36414f');
  rig.hemiLight.intensity = 0.95;

  // Rising turbulent volcanic ash & CO2 plumes ascending high into the stratosphere
  for (const puff of rig.glacierWorld.volcanoPlumes) {
    const { baseX, baseY, baseZ, idx, vIdx } = puff.userData as {
      baseX: number;
      baseY: number;
      baseZ: number;
      idx: number;
      vIdx: number;
    };
    const pMat = puff.material as THREE.ShaderMaterial;
    if (pMat.uniforms?.uTime) pMat.uniforms.uTime.value = t + 150;
    const cycle = (t * 0.13 + idx / 9 + vIdx * 0.27) % 1;
    puff.position.set(
      baseX + cycle * (4.2 + vIdx * 1.1) + Math.sin(t * 0.7 + idx) * 0.8,
      baseY + cycle * 17.5,
      baseZ + Math.cos(t * 0.5 + idx) * 0.6,
    );
    puff.scale.setScalar(0.75 + cycle * 2.35);
  }
  for (const glow of rig.glacierWorld.lavaGlows) {
    glow.intensity = 4.6 + Math.sin(t * 5.2) * 0.9;
  }

  // Subtle high-altitude shimmering CO2 greenhouse haze
  const co2Opacity = smoothstep(0.18, 0.52, u) * 0.36;
  (rig.glacierWorld.co2GreenhouseMolecules.material as THREE.MeshBasicMaterial).opacity = co2Opacity;
  rig.glacierWorld.co2GreenhouseMolecules.visible = co2Opacity > 0.01;
  if (rig.glacierWorld.co2GreenhouseMolecules.visible) {
    const seeds = rig.glacierWorld.co2MoleculeSeeds;
    for (let i = 0; i < rig.glacierWorld.co2GreenhouseMolecules.count; i++) {
      const mx = seeds[i * 4] + Math.sin(t * 0.45 + seeds[i * 4 + 3]) * 1.8;
      const my = seeds[i * 4 + 1] + Math.sin(t * 0.65 + i) * 0.5;
      const mz = seeds[i * 4 + 2] + Math.cos(t * 0.35 + i) * 1.4;
      _dummy.position.set(mx, my, mz);
      _dummy.rotation.set(0, 0, 0);
      _dummy.scale.setScalar(0.75 + warmT * 0.4);
      _dummy.updateMatrix();
      rig.glacierWorld.co2GreenhouseMolecules.setMatrixAt(i, _dummy.matrix);
    }
    rig.glacierWorld.co2GreenhouseMolecules.instanceMatrix.needsUpdate = true;
  }
  (rig.glacierWorld.greenhouseShell.material as THREE.MeshBasicMaterial).opacity = smoothstep(0.28, 0.78, u) * 0.09;

  // Keep glacier tongue recessed smoothly into the valley headwall while wide coastal sea-ice opens dark ocean leads!
  rig.glacierWorld.advancingGlacierTongue.position.set(0, 0, -14);
  rig.glacierWorld.seaIceUniforms.uTime.value = t + 150;
  rig.glacierWorld.seaIceUniforms.uMeltLeads.value = smoothstep(0.52, 1.0, u);
  updateSnowParticles(rig.glacierWorld.snowParticles, rig.glacierWorld.snowSeeds, t + 150, 2.2, (1 - warmT) * 0.36);

  if (t < 18.0) {
    const p = smoothstep(0, 18.0, t);
    _camPos.set(lerp(-15, 11, p), lerp(10.5, 15.8, p), lerp(14, 16, p));
    _camLook.set(lerp(-2, 1, p), lerp(12.2, 14.0, p), lerp(-30, -28, p));
  } else {
    // Beat 3 (18–30s): Sweeping low-angle vista over cracking sea ice as jagged dark ocean melt leads open toward the misty horizon!
    const p = smoothstep(18.0, 30.0, t);
    _camPos.set(lerp(11, 3, p), lerp(15.8, 8.8, p), lerp(16, 36, p));
    _camLook.set(lerp(1, 0, p), lerp(14.0, 1.0, p), lerp(-28, 12, p));
  }
  camera.position.copy(_camPos);
  camera.lookAt(_camLook);
}

// =============================================================================
// SEQUENCE 07 (03:00–03:30): THE GREAT THAW — SIGNATURE CRACK -> MELTWATER -> OCEAN PLUNGE + CAP CARBONATE
// =============================================================================
function updateSequence07(rig: PlanetThatFrozeFilmRig, t: number, camera: THREE.PerspectiveCamera): void {
  rig.greatThaw.root.visible = true;

  const crackT = smoothstep(0.5, 14.0, t);
  const stratT = smoothstep(22.2, 25.8, t);
  // Smoothly clear foreground underwater clutter (sunbeams, bubbles, dropstones) when revealing the geological cross-section!
  const clearForStrat = 1.0 - smoothstep(21.4, 24.4, t);
  const isBelowWater = camera.position.y < -0.05;

  // Dynamic ice sheet fissure: twin shelves physically split apart along jagged cobalt fracture!
  const splitOffset = crackT * 4.8;
  rig.greatThaw.leftIceShelf.position.set(-splitOffset, 0, 0);
  rig.greatThaw.rightIceShelf.position.set(splitOffset, 0, 0);

  // Calving ice blocks shear off, tilt, and drift outward on the opening turquoise channel
  for (const blk of rig.greatThaw.calvingBlocks) {
    const drop = smoothstep(0.15, 0.72, crackT);
    const bob = Math.sin(t * 2.1 + blk.phase) * 0.16 * drop;
    blk.mesh.position.set(
      blk.baseX + blk.dirX * (splitOffset * 0.72 + drop * 1.4),
      lerp(blk.baseY, -0.15 + bob, drop),
      blk.baseZ + drop * 2.2,
    );
    blk.mesh.rotation.set(drop * 0.35 * Math.sin(blk.phase), blk.phase * 0.4 + drop * 0.6, blk.dirX * drop * 0.42);
  }

  // Frothy animated meltwater cascades surging off the ice ledges into the sea
  for (const st of rig.greatThaw.meltwaterStreams) {
    const mat = st.material as THREE.ShaderMaterial;
    mat.uniforms.uTime.value = t + 180;
    mat.uniforms.uOpacity.value = smoothstep(3.5, 9.0, t) * 0.88;
  }

  rig.greatThaw.oceanUniforms.uTime.value = t + 180;
  rig.greatThaw.oceanUniforms.uSunlight.value = 0.88;

  // Silky volumetric underwater sunbeams (fade gently as Beat 4 stratigraphy cross-section enters)
  rig.greatThaw.underwaterRays.forEach((ray, idx) => {
    const mat = ray.material as THREE.ShaderMaterial;
    mat.uniforms.uTime.value = t + idx * 0.6;
    mat.uniforms.uOpacity.value = 0.24 * clearForStrat;
    ray.visible = clearForStrat > 0.02;
  });

  // Delicate tiny plunge micro-bubbles (fade cleanly before Beat 4 stratigraphy)
  (rig.greatThaw.plungeBubbles.material as THREE.MeshBasicMaterial).opacity = 0.52 * clearForStrat;
  rig.greatThaw.plungeBubbles.visible = clearForStrat > 0.02;
  if (rig.greatThaw.plungeBubbles.visible) {
    const bSeeds = rig.greatThaw.bubbleSeeds;
    for (let i = 0; i < rig.greatThaw.plungeBubbles.count; i++) {
      const bx = bSeeds[i * 4] + Math.sin(t * 2.2 + bSeeds[i * 4 + 3]) * 0.35;
      const by = -9.5 + (((bSeeds[i * 4 + 1] + 9.5 + t * 2.4) % 9.2 + 9.2) % 9.2);
      const bz = bSeeds[i * 4 + 2];
      _dummy.position.set(bx, by, bz);
      _dummy.rotation.set(0, 0, 0);
      _dummy.scale.setScalar(0.7 + (i % 3) * 0.3);
      _dummy.updateMatrix();
      rig.greatThaw.plungeBubbles.setMatrixAt(i, _dummy.matrix);
    }
    rig.greatThaw.plungeBubbles.instanceMatrix.needsUpdate = true;
  }

  // Fine sparkling precipitating carbonate mineral snow (subtle during Beat 4)
  (rig.greatThaw.carbonateSnow.material as THREE.MeshBasicMaterial).opacity = lerp(0.18, 0.58, clearForStrat);
  const cSeeds = rig.greatThaw.carbonateSeeds;
  for (let i = 0; i < rig.greatThaw.carbonateSnow.count; i++) {
    const cx = cSeeds[i * 4] + Math.sin(t * 0.7 + cSeeds[i * 4 + 3]) * 0.5;
    const cy = -10.5 + (((cSeeds[i * 4 + 1] + 10.5 - t * 0.75) % 10.0 + 10.0) % 10.0);
    const cz = cSeeds[i * 4 + 2];
    _dummy.position.set(cx, cy, cz);
    _dummy.rotation.set(t, i, 0);
    _dummy.scale.setScalar(0.8);
    _dummy.updateMatrix();
    rig.greatThaw.carbonateSnow.setMatrixAt(i, _dummy.matrix);
  }
  rig.greatThaw.carbonateSnow.instanceMatrix.needsUpdate = true;

  // Sinking glacial dropstones (hide cleanly when stratigraphy block takes center stage!)
  for (const ds of rig.greatThaw.dropstones) {
    ds.mesh.visible = clearForStrat > 0.05;
    const uDrop = (ds.phase + t * 0.085) % 1;
    ds.mesh.position.y = lerp(ds.startY, ds.endY, uDrop);
    ds.mesh.rotation.set(t * 0.6 + ds.phase * 4, t * 0.4, 0);
  }

  // Beat 4 (22.2–30.0s): Museum-grade Cap Carbonate over Glacial Diamictite cross-section cleanly lit & unobstructed!
  rig.greatThaw.stratigraphyGroup.visible = stratT > 0.01;
  if (rig.greatThaw.stratigraphyGroup.visible) {
    rig.greatThaw.stratigraphyGroup.position.set(0, lerp(-11.5, -5.2, stratT), -14.8);
    rig.greatThaw.stratigraphyGroup.rotation.y = lerp(-0.26, 0.22, smoothstep(22.5, 30.0, t));
    (rig.greatThaw.contactGlowStrip.material as THREE.MeshBasicMaterial).opacity =
      0.62 + 0.28 * Math.sin(t * 3.5);
  }

  // SIGNATURE CONTINUOUS CAMERA CHOREOGRAPHY:
  if (t < 8.5) {
    const p = smoothstep(0, 8.5, t);
    _camPos.set(lerp(-2.2, 0.4, p), lerp(5.4, 7.6, p), lerp(14.5, 9.5, p));
    _camLook.set(0, lerp(1.4, 0.6, p), lerp(-4, -9, p));
  } else if (t < 15.0) {
    const p = smoothstep(8.5, 15.0, t);
    _camPos.set(lerp(0.4, 6.2, p), lerp(7.6, 5.4, p), lerp(9.5, 10.5, p));
    _camLook.set(lerp(0, -1.5, p), lerp(0.6, 1.2, p), lerp(-9, -6, p));
  } else if (t < 22.2) {
    const p = smoothstep(15.0, 22.2, t);
    _camPos.set(lerp(6.2, 0.2, p), lerp(5.4, -5.0, p), lerp(10.5, 4.0, p));
    _camLook.set(lerp(-1.5, 0, p), lerp(1.2, -5.4, p), lerp(-6, -10.5, p));
  } else {
    const p = smoothstep(22.2, 30.0, t);
    _camPos.set(lerp(0.2, 1.2, p), lerp(-5.0, -4.6, p), lerp(4.0, -1.4, p));
    _camLook.set(0, -5.1, -14.8);
  }
  camera.position.copy(_camPos);
  camera.lookAt(_camLook);

  // Seamless atmospheric -> underwater color transition as camera plunges through y = 0!
  const underwaterBlend = smoothstep(0.6, -0.8, camera.position.y);
  rig.sky.mesh.visible = underwaterBlend < 0.92;
  rig.sky.uniforms.uZenith.value.set('#18588f');
  rig.sky.uniforms.uHorizon.value.set('#aedbf0');
  rig.sky.uniforms.uSunColor.value.set('#fff4d8');
  rig.sky.uniforms.uSunDir.value.set(0.32, 0.42, -0.84).normalize();
  rig.sky.uniforms.uCloudTint.value.set('#f0f7fc');
  rig.sky.uniforms.uCloudDensity.value = 0.42;
  rig.sky.uniforms.uTime.value = t + 180;

  const surfFog = new THREE.Color('#a4d2e6');
  const subFog = new THREE.Color('#083c57');
  rig.fog.color.copy(surfFog).lerp(subFog, underwaterBlend);
  rig.fog.density = lerp(0.0062, lerp(0.014, 0.020, clearForStrat), underwaterBlend);
  rig.scene.background = rig.fog.color.clone();

  rig.keyLight.color.set(stratT > 0.3 ? '#fff6e6' : isBelowWater ? '#a6ebff' : '#fff3db');
  rig.keyLight.intensity = lerp(1.52, stratT > 0.3 ? 2.25 : 1.55, underwaterBlend);
  rig.keyLight.position.set(stratT > 0.3 ? 9 : 18, stratT > 0.3 ? -1.5 : 22, stratT > 0.3 ? 16 : 22);
  rig.hemiLight.color.set(stratT > 0.3 ? '#d8eef8' : isBelowWater ? '#7ce0f7' : '#c6e8fa');
  rig.hemiLight.groundColor.set(stratT > 0.3 ? '#465464' : isBelowWater ? '#1c3e52' : '#3a5266');
  rig.hemiLight.intensity = stratT > 0.3 ? 1.28 : 1.02;
}

// =============================================================================
// SEQUENCE 08 (03:30–04:00): LIFE AFTER THE ICE (EDIACARAN SEA -> ORBITAL EARTH FINALE)
// =============================================================================
function updateSequence08(rig: PlanetThatFrozeFilmRig, t: number, camera: THREE.PerspectiveCamera): void {
  if (t < 20.4) {
    // Beats 1–2 (0–20.4s): Sunlit Ediacaran seafloor with soft-bodied multicellular organisms -> ascending through waves into sky
    rig.ediacaranSea.root.visible = true;

    // Silky volumetric underwater sun shafts
    rig.ediacaranSea.sunShafts.forEach((shaft, idx) => {
      const mat = shaft.material as THREE.ShaderMaterial;
      mat.uniforms.uTime.value = t + idx * 0.5;
      mat.uniforms.uOpacity.value = 0.22;
    });

    // Gentle ocean-current sway on rangeomorph fronds (Charnia)
    for (const f of rig.ediacaranSea.fronds) {
      f.group.rotation.z = Math.sin(t * 1.1 + f.phase) * f.swayAmp;
      f.group.rotation.x = Math.cos(t * 0.85 + f.phase) * (f.swayAmp * 0.6);
    }

    // Subtle biological pulse on quilted Dickinsonia
    for (const d of rig.ediacaranSea.dickinsoniaList) {
      const pulse = 1 + Math.sin(t * 1.6 + d.phase) * 0.03;
      d.group.scale.y = pulse;
    }

    // Graceful pulsing drift on translucent Ediacaran medusoids
    for (const m of rig.ediacaranSea.medusoids) {
      const beat = Math.sin(t * 2.1 + m.phase);
      m.group.position.set(
        m.baseX + Math.sin(t * 0.45 + m.phase) * 0.6,
        m.baseY + Math.sin(t * 0.6 + m.phase) * 0.45 + t * 0.04,
        m.baseZ + Math.cos(t * 0.35 + m.phase) * 0.4,
      );
      m.group.scale.set(1 + beat * 0.08, 1 - beat * 0.06, 1 + beat * 0.08);
    }

    // Drifting sunlit marine snow
    const sSeeds = rig.ediacaranSea.snowSeeds;
    for (let i = 0; i < rig.ediacaranSea.marineSnow.count; i++) {
      const sx = sSeeds[i * 4] + Math.sin(t * 0.5 + sSeeds[i * 4 + 3]) * 0.45;
      const sy = sSeeds[i * 4 + 1] + Math.cos(t * 0.38 + i) * 0.25;
      const sz = sSeeds[i * 4 + 2];
      _dummy.position.set(sx, sy, sz);
      _dummy.rotation.set(t * 0.5, i, 0);
      _dummy.scale.setScalar(0.8);
      _dummy.updateMatrix();
      rig.ediacaranSea.marineSnow.setMatrixAt(i, _dummy.matrix);
    }
    rig.ediacaranSea.marineSnow.instanceMatrix.needsUpdate = true;

    if (t < 15.0) {
      const p = smoothstep(0, 15.0, t);
      _camPos.set(lerp(-4.8, 3.8, p), lerp(2.1, 2.9, p), lerp(5.8, 4.4, p));
      _camLook.set(lerp(-0.6, 0.4, p), lerp(0.8, 1.3, p), lerp(-2.2, -3.4, p));
    } else {
      const p = smoothstep(15.0, 20.4, t);
      _camPos.set(lerp(3.8, 0.5, p), lerp(2.9, 14.5, p), lerp(4.4, 10.5, p));
      _camLook.set(lerp(0.4, 0, p), lerp(1.3, 12.2, p), lerp(-3.4, -14, p));
    }
    camera.position.copy(_camPos);
    camera.lookAt(_camLook);

    const aboveBlend = smoothstep(8.4, 10.6, camera.position.y);
    rig.sky.mesh.visible = aboveBlend > 0.05;
    rig.sky.uniforms.uZenith.value.set('#0e3c78');
    rig.sky.uniforms.uHorizon.value.set('#96d1ec');
    rig.sky.uniforms.uSunColor.value.set('#fff5dc');
    rig.sky.uniforms.uCloudDensity.value = 0.46;
    rig.sky.uniforms.uTime.value = t + 210;

    const uwFog = new THREE.Color('#0a4966');
    const skyFog = new THREE.Color('#7ec2e0');
    rig.fog.color.copy(uwFog).lerp(skyFog, aboveBlend);
    rig.fog.density = lerp(0.022, 0.005, aboveBlend);
    rig.scene.background = rig.fog.color.clone();

    rig.keyLight.color.set('#e8f8ff');
    rig.keyLight.intensity = 1.62;
    rig.keyLight.position.set(12, 18, 12);
    rig.hemiLight.color.set('#86dcf5');
    rig.hemiLight.groundColor.set('#3d4a34');
    rig.hemiLight.intensity = 0.98;
  } else {
    // Beat 3 (20.4–30.0s): Majestic sunlit orbital ancient Earth arching cleanly in the lower 45% beneath pure starry cosmos!
    const p = smoothstep(20.4, 30.0, t);
    rig.planetaryGlobe.root.visible = true;
    rig.sky.mesh.visible = false;
    rig.scene.background = _tmpColor.set('#020710');
    rig.fog.density = 0;

    // Position Earth gracefully below center so BOTH "THE PLANET THAT FROZE" & "A MOTION STUDIO DOCUMENTARY" sit over dark starry space!
    rig.planetaryGlobe.globeGroup.position.set(0, -3.65, 0);
    rig.planetaryGlobe.globeGroup.rotation.set(0.16, lerp(0.25, 0.78, p), 0.05);
    rig.planetaryGlobe.planetUniforms.uTime.value = t + 210;
    rig.planetaryGlobe.planetUniforms.uSunDir.value.set(0.42, 0.62, 0.66).normalize();
    rig.planetaryGlobe.planetUniforms.uContinentalRift.value = 0.95;
    rig.planetaryGlobe.planetUniforms.uIceExtent.value = 0.06;
    rig.planetaryGlobe.planetUniforms.uSlushballBelt.value = 0;
    rig.planetaryGlobe.planetUniforms.uEdiacaranMode.value = 1.0;
    rig.planetaryGlobe.cloudUniforms.uTime.value = t + 210;
    rig.planetaryGlobe.cloudUniforms.uCloudOpacity.value = 0.38;

    _camPos.set(0, lerp(1.0, 0.7, p), lerp(13.2, 14.2, p));
    _camLook.set(0, -0.05, 0);
    camera.position.copy(_camPos);
    camera.lookAt(_camLook);
  }
}

// =============================================================================
// MASTER PER-FRAME SEQUENCE ROUTER
// =============================================================================
export function updatePlanetThatFrozeSequence(
  rig: PlanetThatFrozeFilmRig,
  sequenceIndex: number,
  localTimeMs: number,
  camera: THREE.PerspectiveCamera,
): void {
  const t = clamp(localTimeMs / 1000, 0, PLANET_THAT_FROZE_SEQUENCE_DURATION_SEC);
  hideAllStages(rig);

  // Restore default orbital sun direction unless overridden by Seq 08 finale
  rig.planetaryGlobe.planetUniforms.uSunDir.value.set(0.76, 0.34, 0.55).normalize();

  switch (sequenceIndex) {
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
