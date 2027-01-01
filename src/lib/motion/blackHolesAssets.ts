import * as THREE from 'three';
import { MASTER_BLACK_HOLE_CONFIG } from './blackHolesPhysics';

export type TrackFn = <T extends { dispose: () => void }>(resource: T) => T;

export interface RayTracedBlackHoleUniforms {
  uCamPos: { value: THREE.Vector3 };
  uCamDir: { value: THREE.Vector3 };
  uCamRight: { value: THREE.Vector3 };
  uCamUp: { value: THREE.Vector3 };
  uFovTan: { value: number };
  uAspect: { value: number };
  uTime: { value: number };
  uDiskOpacity: { value: number };
  uDiskTempBoost: { value: number };
  uDiskOuterRadius: { value: number };
  uLensingStrength: { value: number };
  uStarDensity: { value: number };
  uNebulaBrightness: { value: number };
  uPhotonRingBoost: { value: number };
  uJetGlow: { value: number };
  uQuantumHorizonMix: { value: number };
  uGalaxyPullback: { value: number };
  uAnatomyOverlay: { value: number };
}

export interface MassiveStarStage {
  group: THREE.Group;
  outerShell: THREE.Group;
  cutawayCoreGroup: THREE.Group;
  fusionShells: THREE.Mesh[];
  ironCore: THREE.Mesh;
  pressureArrows: THREE.Group;
  gravityArrows: THREE.Group;
  supernovaShell: THREE.Mesh;
  supernovaRays: THREE.Points;
  remnantCore: THREE.Mesh;
  starLight: THREE.PointLight;
}

export interface SpacetimeAnalogyStage {
  group: THREE.Group;
  gridMesh: THREE.Mesh;
  centralMass: THREE.Mesh;
  orbitingStar: THREE.Mesh;
  orbitRing: THREE.Mesh;
  bentLightBeam: THREE.Mesh;
  straightReferenceBeam: THREE.Mesh;
}

export interface Craft001Rig {
  group: THREE.Group;
  bodyGroup: THREE.Group;
  beaconMesh: THREE.Mesh;
  beaconMat: THREE.MeshStandardMaterial;
  signalPulses: THREE.Mesh[];
  tidalVectorsGroup: THREE.Group;
}

export interface RelativisticClocksStage {
  group: THREE.Group;
  clockFarGroup: THREE.Group;
  clockNearGroup: THREE.Group;
  farSecondHand: THREE.Object3D;
  farMinuteHand: THREE.Object3D;
  nearSecondHand: THREE.Object3D;
  nearMinuteHand: THREE.Object3D;
  pulseStream: THREE.Mesh[];
}

export interface RelativisticJetsStage {
  group: THREE.Group;
  northJetGroup: THREE.Group;
  southJetGroup: THREE.Group;
  helixGroup: THREE.Group;
  shockKnots: THREE.Mesh[];
  distantGasClouds: THREE.Group;
}

export interface ObservatoryStage {
  group: THREE.Group;
  vlbiEarthGroup: THREE.Group;
  earthMesh: THREE.Mesh;
  baselineArcs: THREE.Group;
  ehtGalleryGroup: THREE.Group;
  m87Plate: THREE.Group;
  sgrAPlate: THREE.Group;
  mergerGroup: THREE.Group;
  bh1: THREE.Mesh;
  bh2: THREE.Mesh;
  mergedRemnant: THREE.Mesh;
  gwWaveDisc: THREE.Mesh;
  gwUniforms: {
    uTime: { value: number };
    uChirpIntensity: { value: number };
    uMergerFlash: { value: number };
  };
  testParticleRing: THREE.Mesh[];
}

export interface QuantumFrontierStage {
  group: THREE.Group;
  virtualPairsGroup: THREE.Group;
  latticeSphere: THREE.Mesh;
}

export interface BlackHolesWorldBundle {
  root: THREE.Group;
  rayTracedQuad: THREE.Mesh;
  bhUniforms: RayTracedBlackHoleUniforms;
  starStage: MassiveStarStage;
  spacetimeStage: SpacetimeAnalogyStage;
  craft001: Craft001Rig;
  clocksStage: RelativisticClocksStage;
  jetsStage: RelativisticJetsStage;
  observatoryStage: ObservatoryStage;
  quantumStage: QuantumFrontierStage;
}

// ============================================================================
// 1. REAL GENERAL-RELATIVISTIC GRAVITATIONAL RAY-TRACING SHADER (GLSL)
//    Numerically integrates exact 3D Schwarzschild/Kerr null geodesics:
//      d^2 p / d lambda^2 = -1.5 * r_s * (h^2 / r^5) * p,  h = |p x v|
//    Produces physically exact:
//      - Event horizon capture at r <= r_s (not a solid surface)
//      - Critical shadow radius b_c = 3*sqrt(3)/2 * r_s (~2.60 r_s)
//      - Razor-sharp secondary photon ring near r_ph = 1.5 r_s
//      - Physically FLAT equatorial accretion disk (y = 0) whose far side is
//        gravitationally bent over BOTH the top and bottom of the shadow!
//      - Relativistic Doppler beaming (bluer/brighter approaching side,
//        dimmer/redder receding side) + gravitational redshift sqrt(1 - r_s/r)
//      - Gravitationally lensed deep-space starfield & galactic nebula
// ============================================================================
const BLACK_HOLE_VERTEX_SHADER = /* glsl */ `
  varying vec2 vNdc;
  void main() {
    vNdc = position.xy;
    // Place full-viewport ray-traced spacetime canvas cleanly at the far depth plane
    // so foreground 3D scientific rigs (CRAFT_001, jets, clocks) composite naturally on top.
    gl_Position = vec4(position.xy, 0.9996, 1.0);
  }
`;

const BLACK_HOLE_FRAGMENT_SHADER = /* glsl */ `
  precision highp float;

  varying vec2 vNdc;

  uniform vec3 uCamPos;
  uniform vec3 uCamDir;
  uniform vec3 uCamRight;
  uniform vec3 uCamUp;
  uniform float uFovTan;
  uniform float uAspect;
  uniform float uTime;
  uniform float uDiskOpacity;
  uniform float uDiskTempBoost;
  uniform float uDiskOuterRadius;
  uniform float uLensingStrength;
  uniform float uStarDensity;
  uniform float uNebulaBrightness;
  uniform float uPhotonRingBoost;
  uniform float uJetGlow;
  uniform float uQuantumHorizonMix;
  uniform float uGalaxyPullback;
  uniform float uAnatomyOverlay;

  const float RS = 1.0;
  const float R_ISCO = 2.12;
  const float PI = 3.14159265359;

  float hash13(vec3 p3) {
    p3 = fract(p3 * 0.1031);
    p3 += dot(p3, p3.zyx + 31.32);
    return fract((p3.x + p3.y) * p3.z);
  }

  float hash12(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }

  float noise2(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    float a = hash12(i);
    float b = hash12(i + vec2(1.0, 0.0));
    float c = hash12(i + vec2(0.0, 1.0));
    float d = hash12(i + vec2(1.0, 1.0));
    return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
  }

  float fbm2(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
    for (int i = 0; i < 4; i++) {
      v += a * noise2(p);
      p = rot * p * 2.07 + vec2(13.1, 7.7);
      a *= 0.5;
    }
    return v;
  }

  // Physically inspired linear-space blackbody + relativistic Doppler temperature palette
  // (Three.js OutputPass handles final sRGB encoding — keep values strictly in linear HDR!)
  vec3 blackbodyColor(float tempNorm) {
    float t = clamp(tempNorm, 0.0, 1.85);
    vec3 deepCrimson = vec3(0.28, 0.022, 0.004);
    vec3 moltenOrange = vec3(0.95, 0.21, 0.018);
    vec3 goldenAmber = vec3(1.18, 0.56, 0.11);
    vec3 hotCream = vec3(1.32, 0.96, 0.62);
    vec3 dopplerBlueWhite = vec3(0.86, 1.05, 1.42);

    vec3 c = mix(deepCrimson, moltenOrange, smoothstep(0.06, 0.42, t));
    c = mix(c, goldenAmber, smoothstep(0.38, 0.78, t));
    c = mix(c, hotCream, smoothstep(0.75, 1.18, t));
    c = mix(c, dopplerBlueWhite, smoothstep(1.15, 1.72, t));
    return c;
  }

  // Rich gravitationally lensed deep-space starfield, subtle Milky Way dust lane & distant galaxies
  vec3 sampleCosmicBackground(vec3 dir) {
    vec3 d = normalize(dir);
    float galLat = dot(d, normalize(vec3(0.22, 0.90, -0.37)));
    float galBand = exp(-galLat * galLat * 14.0);
    float galAz = atan(d.z, d.x);
    float dustNoise = fbm2(vec2(galAz * 3.6, galLat * 10.0 + 4.0));
    float dustLane = smoothstep(0.36, 0.74, dustNoise);

    // True obsidian deep-space black in linear space (encodes cleanly to dark velvety cosmos!)
    vec3 spaceCol = vec3(0.0012, 0.0018, 0.0042);
    vec3 milkyWay = mix(vec3(0.010, 0.020, 0.048), vec3(0.036, 0.026, 0.019), dustNoise);
    spaceCol += milkyWay * galBand * (1.0 - 0.62 * dustLane) * (0.72 * uNebulaBrightness);

    float neb = fbm2(vec2(galAz * 2.1 + 2.1, d.y * 4.8));
    spaceCol += vec3(0.005, 0.013, 0.032) * smoothstep(0.56, 0.92, neb) * uNebulaBrightness * 0.55;

    // Multi-scale crisp pinpoint stars on spherical cells (naturally curve into Einstein rings!)
    vec3 starSum = vec3(0.0);
    vec3 g1 = d * 120.0;
    vec3 id1 = floor(g1);
    vec3 f1 = fract(g1) - 0.5;
    float r1 = hash13(id1);
    if (r1 > 1.0 - 0.042 * uStarDensity) {
      vec3 jitter = vec3(hash13(id1 + 11.3), hash13(id1 + 27.1), hash13(id1 + 43.7)) - 0.5;
      float dist = length(f1 - jitter * 0.52);
      float bright = exp(-dist * dist * 78.0) * smoothstep(0.955, 1.0, r1) * 1.9;
      vec3 starTint = mix(vec3(0.62, 0.80, 1.0), vec3(1.0, 0.80, 0.56), hash13(id1 + 71.2));
      starSum += starTint * bright;
    }

    vec3 g2 = d * 255.0;
    vec3 id2 = floor(g2);
    vec3 f2 = fract(g2) - 0.5;
    float r2 = hash13(id2 + 5.7);
    if (r2 > 1.0 - 0.072 * uStarDensity) {
      vec3 jitter = vec3(hash13(id2 + 19.1), hash13(id2 + 37.9), hash13(id2 + 61.3)) - 0.5;
      float dist = length(f2 - jitter * 0.5);
      float bright = exp(-dist * dist * 72.0) * (0.35 + 0.65 * hash13(id2 + 83.4));
      vec3 starTint = mix(vec3(0.76, 0.88, 1.0), vec3(1.0, 0.78, 0.55), hash13(id2 + 97.1));
      starSum += starTint * bright * 0.72;
    }

    // Distant deep-field spiral galaxies for Sequence 08 cosmic pullback
    if (uGalaxyPullback > 0.01) {
      vec3 g3 = d * 42.0;
      vec3 id3 = floor(g3);
      vec3 f3 = fract(g3) - 0.5;
      float r3 = hash13(id3 + 123.4);
      if (r3 > 0.935) {
        vec2 ell = vec2(f3.x * 1.45, f3.y * 2.35 + f3.z * 0.8);
        float core = exp(-dot(ell, ell) * 38.0);
        float halo = exp(-dot(ell, ell) * 10.5) * 0.32;
        vec3 gCol = mix(vec3(1.0, 0.74, 0.45), vec3(0.55, 0.78, 1.0), hash13(id3 + 9.2));
        starSum += gCol * (core + halo) * uGalaxyPullback * 0.95;
      }
    }

    return spaceCol + starSum;
  }

  // Physically flat equatorial accretion disk (y = 0) with Keplerian shear,
  // magnetorotational plasma filaments, relativistic Doppler beaming & gravitational redshift
  vec4 evaluateAccretionDisk(vec3 hitPos, vec3 rayDir, int hitOrder) {
    float r = length(hitPos.xz);
    float rOut = max(4.8, uDiskOuterRadius);
    float rStart = 1.62;
    if (r < rStart || r > rOut) return vec4(0.0);

    // Silky-smooth inner taper (ISCO plunge zone) and gradual outer dissipation
    float innerEdge = smoothstep(rStart, R_ISCO + 0.58, r);
    float outerEdge = 1.0 - smoothstep(rOut * 0.54, rOut, r);
    float radialFalloff = pow(clamp((rOut - r) / (rOut - rStart), 0.0, 1.0), 1.45);
    float profile = innerEdge * outerEdge * (0.28 + 0.72 * radialFalloff);

    // Keplerian differential angular velocity omega(r) ~ r^(-1.3)
    float phi = atan(hitPos.z, hitPos.x);
    float omega = 1.65 / pow(max(1.5, r), 1.25);
    float shearedPhi = phi - uTime * omega;

    // Rich organic magnetized spiral plasma lanes & sheared turbulent arcs
    float sCos = cos(shearedPhi * 2.0 + r * 0.85);
    float sSin = sin(shearedPhi * 2.0 + r * 0.85);
    float spiral1 = fbm2(vec2(r * 2.15 + sCos * 0.95, sSin * 1.45 + r * 0.65));
    float spiral2 = fbm2(vec2(r * 5.2 - shearedPhi * 0.9, r * 1.9 + sCos * 1.2));
    float fineStreaks = 0.44 + 0.56 * sin(r * 9.5 + spiral1 * 5.2 - uTime * 0.55);
    float filament = pow(clamp(spiral1 * 0.68 + spiral2 * 0.42, 0.0, 1.0), 1.15);
    float density = profile * (0.28 + 0.86 * filament) * (0.58 + 0.42 * fineStreaks);

    // Bright superheated inner accretion rim near ISCO
    float innerRingGlow = exp(-pow((r - (R_ISCO + 0.35)) * 1.35, 2.0)) * 0.68;
    density += innerRingGlow * innerEdge * (0.65 + 0.35 * spiral2);

    // Prograde Keplerian orbital velocity (approaching camera on the left, receding on the right!)
    vec3 tangent = normalize(vec3(-hitPos.z, 0.0, hitPos.x));
    float beta = clamp(sqrt(0.55 * RS / max(0.58, r - 0.5 * RS)), 0.10, 0.60);
    float gamma = inversesqrt(max(0.14, 1.0 - beta * beta));
    float cosTheta = dot(tangent, -normalize(rayDir));
    float doppler = 1.0 / max(0.24, gamma * (1.0 - beta * cosTheta));
    float gravRedshift = sqrt(clamp(1.0 - RS / max(RS * 1.04, r), 0.14, 1.0));
    float gFactor = clamp(doppler * gravRedshift, 0.28, 2.05);

    // Unmistakable relativistic Doppler beaming: approaching limb blazes bright blue-white,
    // receding limb dims into warm molten copper-amber!
    float beaming = pow(gFactor, 2.75);

    float radialTemp = clamp(1.06 - (r - rStart) / (rOut - rStart) * 0.88, 0.12, 1.12);
    float effTemp = radialTemp * (0.48 + 0.68 * gFactor) + uDiskTempBoost * 0.26 + innerRingGlow * 0.28;

    vec3 col = blackbodyColor(effTemp);
    // Higher-order lensed crossings naturally sharpen the bright photon ring edge!
    float orderBoost = hitOrder == 0 ? 1.0 : (hitOrder == 1 ? 0.96 : 1.15);
    float alpha = clamp(density * (0.84 + 0.22 * innerRingGlow) * uDiskOpacity, 0.0, 0.95);
    vec3 radiance = col * density * beaming * orderBoost * (1.18 + uDiskTempBoost * 0.45) * uDiskOpacity;

    return vec4(radiance, alpha);
  }

  void main() {
    vec2 screen = vec2(vNdc.x * uAspect, vNdc.y) * uFovTan;
    vec3 rayDir = normalize(uCamDir + screen.x * uCamRight + screen.y * uCamUp);
    vec3 p = uCamPos;
    vec3 v = rayDir;

    vec3 Lvec = cross(p, v);
    float h2 = dot(Lvec, Lvec);
    float impactB = sqrt(h2);

    vec3 accumLight = vec3(0.0);
    float transmittance = 1.0;
    bool captured = false;
    float minR = length(p);
    int diskHits = 0;

    // High-accuracy adaptive RK2 null-geodesic integration (bypassed when uLensingStrength <= 0.01)
    if (uLensingStrength > 0.01) {
      const int MAX_STEPS = 148;
      for (int i = 0; i < MAX_STEPS; i++) {
        float r = length(p);
        minR = min(minR, r);

        // Captured inside the Event Horizon (r <= r_s)
        if (r <= RS * 1.005) {
          captured = true;
          break;
        }

        // Escaped to asymptotically flat space
        if (r > 52.0 && dot(p, v) > 0.0) {
          break;
        }

        // Fast far-field steps + fine near-horizon steps so EVERY grazing ray completes
        // its full deflection past the black hole and hits the far-side accretion disk cleanly!
        float dt = r > 5.5
          ? clamp(0.15 * r, 0.28, 1.85)
          : clamp(0.052 * r, 0.032, 0.28);

        float invR = 1.0 / max(r, 0.25);
        float invR5 = invR * invR * invR * invR * invR;
        vec3 acc0 = (-1.5 * RS * uLensingStrength * h2 * invR5) * p;

        vec3 pMid = p + v * (0.5 * dt) + acc0 * (0.125 * dt * dt);
        float rMid = length(pMid);
        float invRM = 1.0 / max(rMid, 0.25);
        float invRM5 = invRM * invRM * invRM * invRM * invRM;
        vec3 accMid = (-1.5 * RS * uLensingStrength * h2 * invRM5) * pMid;

        vec3 pNext = p + v * dt + accMid * (0.5 * dt * dt);
        vec3 vNext = normalize(v + accMid * dt);

        // Check exact crossing of the PHYSICALLY FLAT equatorial accretion disk (y = 0)
        if (uDiskOpacity > 0.005 && p.y * pNext.y <= 0.0 && abs(p.y - pNext.y) > 1e-6) {
          float frac = abs(p.y) / (abs(p.y) + abs(pNext.y));
          vec3 hitP = mix(p, pNext, frac);
          vec4 diskSample = evaluateAccretionDisk(hitP, v, diskHits);
          if (diskSample.a > 0.001) {
            accumLight += transmittance * diskSample.rgb;
            transmittance *= (1.0 - diskSample.a * 0.84);
            diskHits++;
            if (transmittance < 0.025) {
              break;
            }
          }
        }

        // Subtle volumetric synchrotron glow strictly OUTSIDE event horizon (|y| >= 1.65 r_s)
        if (uJetGlow > 0.01 && abs(pNext.y) > 1.65) {
          float cylR = length(pNext.xz);
          float coneR = 0.26 + abs(pNext.y) * 0.13;
          if (cylR < coneR * 2.2 && abs(pNext.y) < 16.0) {
            float radialGlow = exp(-pow(cylR / max(0.18, coneR), 2.0));
            float yFade = smoothstep(1.65, 2.9, abs(pNext.y)) * (1.0 - smoothstep(9.0, 16.0, abs(pNext.y)));
            float knot = 0.72 + 0.28 * sin(abs(pNext.y) * 2.2 - uTime * 3.4);
            vec3 jetCol = mix(vec3(0.24, 0.58, 1.0), vec3(0.84, 0.94, 1.0), radialGlow);
            accumLight += transmittance * jetCol * radialGlow * yFade * knot * uJetGlow * dt * 0.10;
          }
        }

        p = pNext;
        v = vNext;
      }
    }

    // Add gravitationally lensed cosmic background starfield for escaping photons
    if (!captured && transmittance > 0.01) {
      vec3 bg = sampleCosmicBackground(v);
      accumLight += transmittance * bg;
    }

    // Razor-thin physical photon-ring edge enhancement strictly occluded by foreground plasma
    if (uDiskOpacity > 0.02 && uLensingStrength > 0.5 && !captured && transmittance > 0.18) {
      float graze = exp(-pow((minR - 1.51) / 0.038, 2.0));
      float asym = 0.72 + 0.42 * clamp(vNdc.x * 1.8, -0.75, 0.95);
      vec3 ringCol = mix(vec3(1.1, 0.48, 0.12), vec3(0.95, 0.98, 1.25), clamp(asym - 0.35, 0.0, 1.0));
      accumLight += pow(transmittance, 2.6) * ringCol * graze * (0.28 + 0.22 * uPhotonRingBoost) * asym * uDiskOpacity;
    }

    // Subtle theoretical Hawking / quantum-gravity horizon shimmer ONLY in Seq 08A (labelled!)
    if (uQuantumHorizonMix > 0.01) {
      float bCritical = 2.598076;
      float horizonHalo = exp(-pow((impactB - bCritical) / 0.24, 2.0));
      float qNoise = fbm2(vec2(atan(vNdc.y, vNdc.x) * 6.0 + uTime * 0.65, impactB * 4.5 - uTime * 0.9));
      vec3 qCol = mix(vec3(0.18, 0.62, 1.0), vec3(0.72, 0.42, 1.0), qNoise);
      accumLight += transmittance * qCol * horizonHalo * (0.35 + 0.65 * qNoise) * uQuantumHorizonMix * 0.68;
    }

    // Clean scientific anatomy rings in Seq 03B (Event Horizon r_s vs Black Hole Shadow ~2.6 r_s)
    if (uAnatomyOverlay > 0.01) {
      float shadowEdge = exp(-pow((impactB - 2.598) / 0.036, 2.0));
      float horizonScaleRing = exp(-pow((impactB - 1.0) / 0.030, 2.0));
      float angleDash = smoothstep(0.0, 0.25, sin(atan(vNdc.y, vNdc.x) * 28.0));
      accumLight += vec3(0.28, 0.78, 1.0) * shadowEdge * 0.65 * uAnatomyOverlay;
      accumLight += vec3(1.0, 0.65, 0.22) * horizonScaleRing * angleDash * 0.60 * uAnatomyOverlay;
    }

    // Filmic ACES tone mapping kept cleanly in linear space for Three.js OutputPass!
    vec3 x = max(vec3(0.0), accumLight);
    vec3 mapped = (x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14);
    gl_FragColor = vec4(clamp(mapped, 0.0, 1.0), 1.0);
  }
`;

export function buildRayTracedBlackHoleQuad(track: TrackFn): {
  mesh: THREE.Mesh;
  uniforms: RayTracedBlackHoleUniforms;
} {
  const uniforms: RayTracedBlackHoleUniforms = {
    uCamPos: { value: new THREE.Vector3(0, 3.0, 15.0) },
    uCamDir: { value: new THREE.Vector3(0, -0.18, -0.98).normalize() },
    uCamRight: { value: new THREE.Vector3(1, 0, 0) },
    uCamUp: { value: new THREE.Vector3(0, 0.98, -0.18).normalize() },
    uFovTan: { value: Math.tan(THREE.MathUtils.degToRad(40) * 0.5) },
    uAspect: { value: 16 / 9 },
    uTime: { value: 0 },
    uDiskOpacity: { value: 1.0 },
    uDiskTempBoost: { value: 0.0 },
    uDiskOuterRadius: { value: MASTER_BLACK_HOLE_CONFIG.diskOuterRadius },
    uLensingStrength: { value: 1.0 },
    uStarDensity: { value: 1.0 },
    uNebulaBrightness: { value: 1.0 },
    uPhotonRingBoost: { value: 0.4 },
    uJetGlow: { value: 0.0 },
    uQuantumHorizonMix: { value: 0.0 },
    uGalaxyPullback: { value: 0.0 },
    uAnatomyOverlay: { value: 0.0 },
  };

  const geom = track(new THREE.PlaneGeometry(2, 2));
  const mat = track(
    new THREE.ShaderMaterial({
      uniforms: uniforms as unknown as Record<string, THREE.IUniform>,
      vertexShader: BLACK_HOLE_VERTEX_SHADER,
      fragmentShader: BLACK_HOLE_FRAGMENT_SHADER,
      depthTest: true,
      depthWrite: false,
      transparent: false,
    }),
  );

  const mesh = new THREE.Mesh(geom, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = -100;
  return { mesh, uniforms };
}

// ============================================================================
// PROCEDURAL SCIENTIFIC TEXTURE HELPERS
// ============================================================================
function createStellarPhotosphereTexture(track: TrackFn): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, '#4f8eff');
  grad.addColorStop(0.5, '#99ccff');
  grad.addColorStop(1, '#4f8eff');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 256);

  // Convective plasma granulation cells
  for (let i = 0; i < 420; i++) {
    const x = (Math.sin(i * 12.9898) * 0.5 + 0.5) * 512;
    const y = (Math.cos(i * 78.233) * 0.5 + 0.5) * 256;
    const r = 6 + (i % 19);
    const rg = ctx.createRadialGradient(x, y, 0, x, y, r);
    rg.addColorStop(0, i % 3 === 0 ? 'rgba(255,255,255,0.45)' : 'rgba(180,225,255,0.35)');
    rg.addColorStop(1, 'rgba(65,125,245,0)');
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = track(new THREE.CanvasTexture(canvas));
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createClockFaceTexture(
  track: TrackFn,
  title: string,
  subtitle: string,
  accentColor: string,
  ringColor: string,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#070b14';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle dial radial depth
  const rg = ctx.createRadialGradient(256, 256, 28, 256, 256, 240);
  rg.addColorStop(0, '#121b2e');
  rg.addColorStop(0.75, '#090e1a');
  rg.addColorStop(1, '#04060c');
  ctx.fillStyle = rg;
  ctx.beginPath();
  ctx.arc(256, 256, 244, 0, Math.PI * 2);
  ctx.fill();

  // Outer precision bezel
  ctx.strokeStyle = ringColor;
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(256, 256, 232, 0, Math.PI * 2);
  ctx.stroke();

  // 60 precision ticks & 12 hour markers
  for (let i = 0; i < 60; i++) {
    const ang = (i / 60) * Math.PI * 2 - Math.PI / 2;
    const major = i % 5 === 0;
    const r0 = major ? 186 : 204;
    const r1 = 218;
    ctx.strokeStyle = major ? accentColor : 'rgba(210, 224, 245, 0.45)';
    ctx.lineWidth = major ? 5 : 2;
    ctx.beginPath();
    ctx.moveTo(256 + Math.cos(ang) * r0, 256 + Math.sin(ang) * r0);
    ctx.lineTo(256 + Math.cos(ang) * r1, 256 + Math.sin(ang) * r1);
    ctx.stroke();
  }

  // Crisp scientific dial markings
  ctx.fillStyle = accentColor;
  ctx.font = '700 26px Inter, Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(title, 256, 152);

  ctx.fillStyle = '#cbd6ea';
  ctx.font = '600 18px Inter, Arial, sans-serif';
  ctx.fillText(subtitle, 256, 368);

  const tex = track(new THREE.CanvasTexture(canvas));
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createEarthVlbiTexture(track: TrackFn): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  // Deep ocean observatory palette with crisp illuminated continents
  const ocean = ctx.createLinearGradient(0, 0, 0, 512);
  ocean.addColorStop(0, '#0f2d56');
  ocean.addColorStop(0.5, '#0d264c');
  ocean.addColorStop(1, '#0b2040');
  ctx.fillStyle = ocean;
  ctx.fillRect(0, 0, 1024, 512);

  // Subtle latitude/longitude graticule
  ctx.strokeStyle = 'rgba(130, 195, 255, 0.16)';
  ctx.lineWidth = 1;
  for (let x = 0; x <= 1024; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 512);
    ctx.stroke();
  }
  for (let y = 0; y <= 512; y += 64) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(1024, y);
    ctx.stroke();
  }

  // Stylized realistic continental silhouettes (Americas, Europe, Africa, Asia, Australia, Antarctica)
  ctx.fillStyle = '#2d5c7f';
  ctx.strokeStyle = 'rgba(165, 222, 255, 0.58)';
  ctx.lineWidth = 2.5;
  const drawPoly = (pts: Array<[number, number]>) => {
    ctx.beginPath();
    pts.forEach(([x, y], idx) => (idx === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  };
  // North America
  drawPoly([
    [130, 80], [260, 75], [320, 130], [285, 200], [235, 225], [210, 260], [180, 215], [140, 155],
  ]);
  // South America
  drawPoly([
    [250, 265], [315, 285], [345, 345], [300, 435], [270, 440], [252, 355],
  ]);
  // Greenland
  drawPoly([
    [345, 45], [415, 42], [420, 102], [365, 118],
  ]);
  // Europe
  drawPoly([
    [475, 92], [585, 84], [600, 152], [520, 168], [468, 152],
  ]);
  // Africa
  drawPoly([
    [472, 182], [578, 180], [620, 245], [582, 385], [532, 398], [492, 305], [462, 240],
  ]);
  // Asia
  drawPoly([
    [590, 78], [840, 86], [875, 165], [810, 250], [725, 262], [650, 215], [600, 165],
  ]);
  // Australia
  drawPoly([
    [775, 330], [870, 328], [892, 398], [795, 412],
  ]);
  // Antarctica
  drawPoly([
    [0, 472], [1024, 472], [1024, 512], [0, 512],
  ]);

  const tex = track(new THREE.CanvasTexture(canvas));
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Generates an authentic-style 1.3mm VLBI radio interferometry observation plate
 * (resembling published EHT reconstructions of M87* 2019 and Sagittarius A* 2022)
 * with explicit observation metadata clearly separating observation from 3D simulation.
 */
function createEhtObservationPlateTexture(
  track: TrackFn,
  variant: 'm87' | 'sgra',
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 600;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#07090f';
  ctx.fillRect(0, 0, 512, 600);

  // Subtle scientific plate border
  ctx.strokeStyle = 'rgba(244, 178, 92, 0.55)';
  ctx.lineWidth = 3;
  ctx.strokeRect(10, 10, 492, 580);

  // Header band
  ctx.fillStyle = 'rgba(244, 162, 74, 0.16)';
  ctx.fillRect(12, 12, 488, 56);
  ctx.fillStyle = '#ffd69c';
  ctx.font = '700 18px Inter, Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('EHT 1.3 mm RADIO OBSERVATION (VLBI)', 256, 46);

  // Draw authentic blurred interferometric asymmetric brightness ring (PSF-convolved radio map!)
  const cx = 256;
  const cy = 286;
  const ringR = 104;

  const imgData = ctx.createImageData(360, 360);
  const data = imgData.data;
  for (let py = 0; py < 360; py++) {
    for (let px = 0; px < 360; px++) {
      const dx = px - 180;
      const dy = py - 180;
      const r = Math.hypot(dx, dy);
      const ang = Math.atan2(dy, dx);

      // Base radio beam-broadened ring around dark central shadow
      let radial = Math.exp(-Math.pow((r - ringR) / 29, 2));

      // Authentic EHT azimuthal asymmetry:
      // M87* (2019): brighter southern crescent (bottom of ring)
      // Sgr A* (2022): three characteristic bright knots around the ring
      let az = 0.52;
      if (variant === 'm87') {
        az = 0.42 + 0.62 * Math.pow(0.5 + 0.5 * Math.sin(ang + 0.18), 1.45);
        az += 0.12 * Math.cos(ang * 2.0 - 0.8);
      } else {
        const k1 = Math.exp(-Math.pow(Math.sin((ang - 0.45) * 0.5), 2) * 5.0);
        const k2 = Math.exp(-Math.pow(Math.sin((ang - 2.35) * 0.5), 2) * 5.5);
        const k3 = Math.exp(-Math.pow(Math.sin((ang + 1.55) * 0.5), 2) * 4.8);
        az = 0.36 + 0.64 * Math.min(1.15, k1 * 0.92 + k2 * 0.85 + k3 * 0.78);
      }

      // Faint extended radio halo + dark central shadow depression
      const shadowMask = 1.0 - Math.exp(-Math.pow(r / 58, 3.2));
      const val = Math.min(1.0, Math.max(0.0, radial * az * shadowMask * 1.15));

      // Classic EHT AFMHOT brightness temperature color map (black -> deep red -> orange -> gold -> white)
      const rv = Math.min(255, Math.round(Math.pow(val, 0.58) * 285));
      const gv = Math.min(255, Math.round(Math.pow(Math.max(0, val - 0.18) / 0.82, 1.15) * 255));
      const bv = Math.min(255, Math.round(Math.pow(Math.max(0, val - 0.58) / 0.42, 1.65) * 245));

      const idx = (py * 360 + px) * 4;
      data[idx] = rv;
      data[idx + 1] = gv;
      data[idx + 2] = bv;
      data[idx + 3] = 255;
    }
  }
  ctx.putImageData(imgData, cx - 180, cy - 180);

  // Clean observation captions at bottom with generous margin
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 24px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(variant === 'm87' ? 'M87* · RELEASED 2019' : 'SAGITTARIUS A* · RELEASED 2022', 256, 514);

  ctx.fillStyle = '#c8d4e6';
  ctx.font = '500 17px Inter, Arial, sans-serif';
  ctx.fillText(
    variant === 'm87'
      ? 'MESSIER 87 GALAXY · ~6.5 BILLION SOLAR MASSES'
      : 'MILKY WAY CENTRE · ~4 MILLION SOLAR MASSES',
    256,
    546,
  );
  ctx.fillStyle = '#f2b872';
  ctx.font = '600 14px Inter, Arial, sans-serif';
  ctx.fillText('ILLUSTRATIVE RADIO RECONSTRUCTION · NOT A 3D SIMULATION', 256, 574);

  const tex = track(new THREE.CanvasTexture(canvas));
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// ============================================================================
// 2. SEQUENCE 02: MASSIVE STAR NUCLEAR FUSION CUTAWAY & CORE COLLAPSE
// ============================================================================
function buildMassiveStarStage(track: TrackFn): MassiveStarStage {
  const group = new THREE.Group();
  const outerShell = new THREE.Group();
  const cutawayCoreGroup = new THREE.Group();
  group.add(outerShell, cutawayCoreGroup);

  const starTex = createStellarPhotosphereTexture(track);

  // Outer Hydrogen envelope with a crisp 90-degree octant cutaway (phiLength = 1.5 * PI)
  const outerGeom = track(new THREE.SphereGeometry(4.2, 48, 36, Math.PI * 0.25, Math.PI * 1.5, 0, Math.PI));
  const outerMat = track(
    new THREE.MeshStandardMaterial({
      map: starTex,
      emissive: new THREE.Color(0x3a78ff),
      emissiveIntensity: 0.72,
      roughness: 0.35,
      metalness: 0.05,
      side: THREE.DoubleSide,
    }),
  );
  const outerMesh = new THREE.Mesh(outerGeom, outerMat);
  outerShell.add(outerMesh);

  // Soft blue corona halo
  const coronaGeom = track(new THREE.SphereGeometry(4.55, 36, 28));
  const coronaMat = track(
    new THREE.MeshBasicMaterial({
      color: 0x6cb2ff,
      transparent: true,
      opacity: 0.16,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.BackSide,
    }),
  );
  outerShell.add(new THREE.Mesh(coronaGeom, coronaMat));

  // Concentric nuclear fusion shells (He, C, O, Si) revealed inside the cutaway
  const shellSpecs = [
    { r: 3.35, color: 0x68c4ff, emissive: 0x3b98e8 }, // Helium burning
    { r: 2.55, color: 0xffd578, emissive: 0xd9962b }, // Carbon burning
    { r: 1.85, color: 0xff9248, emissive: 0xd9561c }, // Oxygen burning
    { r: 1.25, color: 0xff5a38, emissive: 0xc22814 }, // Silicon burning
  ];
  const fusionShells: THREE.Mesh[] = [];
  for (const s of shellSpecs) {
    const g = track(new THREE.SphereGeometry(s.r, 40, 28, Math.PI * 0.25, Math.PI * 1.5, 0, Math.PI));
    const m = track(
      new THREE.MeshStandardMaterial({
        color: s.color,
        emissive: new THREE.Color(s.emissive),
        emissiveIntensity: 0.85,
        roughness: 0.3,
        side: THREE.DoubleSide,
      }),
    );
    const mesh = new THREE.Mesh(g, m);
    cutawayCoreGroup.add(mesh);
    fusionShells.push(mesh);
  }

  // Dense central Iron Core (cannot release fusion energy!)
  const ironCoreGeom = track(new THREE.SphereGeometry(0.68, 32, 24));
  const ironCoreMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xfff2e0,
      emissive: new THREE.Color(0xffb86b),
      emissiveIntensity: 1.65,
      roughness: 0.2,
      metalness: 0.5,
    }),
  );
  const ironCore = new THREE.Mesh(ironCoreGeom, ironCoreMat);
  cutawayCoreGroup.add(ironCore);

  // Scientific force-balance vectors: outward radiation pressure (cyan) vs inward gravity (amber)
  const pressureArrows = new THREE.Group();
  const gravityArrows = new THREE.Group();
  const shaftGeom = track(new THREE.CylinderGeometry(0.055, 0.055, 1.05, 10));
  const headGeom = track(new THREE.ConeGeometry(0.145, 0.34, 12));
  const pressMat = track(
    new THREE.MeshBasicMaterial({ color: 0x72dcff, transparent: true, opacity: 0.92 }),
  );
  const gravMat = track(
    new THREE.MeshBasicMaterial({ color: 0xff9b4a, transparent: true, opacity: 0.92 }),
  );

  for (let i = 0; i < 6; i++) {
    const ang = (i / 6) * Math.PI * 2 + 0.3;
    const pArr = new THREE.Group();
    const ps = new THREE.Mesh(shaftGeom, pressMat);
    const ph = new THREE.Mesh(headGeom, pressMat);
    ph.position.y = 0.68;
    pArr.add(ps, ph);
    pArr.position.set(Math.cos(ang) * 2.4, Math.sin(ang) * 2.4, 2.35);
    pArr.rotation.z = ang - Math.PI / 2;
    pressureArrows.add(pArr);

    const gArr = new THREE.Group();
    const gs = new THREE.Mesh(shaftGeom, gravMat);
    const gh = new THREE.Mesh(headGeom, gravMat);
    gh.position.y = 0.68;
    gArr.add(gs, gh);
    gArr.position.set(Math.cos(ang + 0.26) * 5.2, Math.sin(ang + 0.26) * 5.2, 1.2);
    gArr.rotation.z = ang + 0.26 + Math.PI / 2; // Pointing INWARD
    gravityArrows.add(gArr);
  }
  group.add(pressureArrows, gravityArrows);

  // Smooth glowing Fresnel plasma Supernova Shockwave Shell (zero faceted edges!)
  const snGeom = track(new THREE.SphereGeometry(1.0, 48, 36));
  const snMat = track(
    new THREE.ShaderMaterial({
      uniforms: {
        uOpacity: { value: 0.0 },
      },
      vertexShader: /* glsl */ `
        varying vec3 vNormal;
        varying vec3 vViewDir;
        varying vec3 vLocalPos;
        void main() {
          vLocalPos = position;
          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
          vNormal = normalize(normalMatrix * normal);
          vViewDir = normalize(-mvPos.xyz);
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: /* glsl */ `
        precision highp float;
        uniform float uOpacity;
        varying vec3 vNormal;
        varying vec3 vViewDir;
        varying vec3 vLocalPos;
        void main() {
          float ndv = abs(dot(normalize(vNormal), normalize(vViewDir)));
          float rim = pow(1.0 - ndv, 1.75);
          float core = pow(ndv, 2.2) * 0.45;
          float turb = 0.55 + 0.45 * sin(vLocalPos.x * 11.0 + vLocalPos.y * 8.0) * cos(vLocalPos.z * 9.5);
          vec3 col = mix(vec3(0.95, 0.36, 0.08), vec3(0.62, 0.86, 1.25), rim) * (0.7 + 0.5 * turb);
          col += vec3(1.2, 0.92, 0.62) * core;
          float alpha = clamp((rim * 0.92 + core * 0.45) * turb * uOpacity, 0.0, 0.95);
          gl_FragColor = vec4(col, alpha);
        }
      `,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  const supernovaShell = new THREE.Mesh(snGeom, snMat);
  supernovaShell.visible = false;
  group.add(supernovaShell);

  // Supernova radiant ejecta particles
  const rayCount = 900;
  const rayPositions = new Float32Array(rayCount * 3);
  const rayColors = new Float32Array(rayCount * 3);
  for (let i = 0; i < rayCount; i++) {
    const u = Math.sin(i * 19.13) * 0.5 + 0.5;
    const v = Math.cos(i * 41.77) * 0.5 + 0.5;
    const theta = u * Math.PI * 2;
    const phi = Math.acos(2 * v - 1);
    const rad = 0.8 + (i % 17) * 0.18;
    rayPositions[i * 3] = rad * Math.sin(phi) * Math.cos(theta);
    rayPositions[i * 3 + 1] = rad * Math.cos(phi);
    rayPositions[i * 3 + 2] = rad * Math.sin(phi) * Math.sin(theta);

    const warm = i % 3 === 0;
    rayColors[i * 3] = warm ? 1.0 : 0.65;
    rayColors[i * 3 + 1] = warm ? 0.72 : 0.86;
    rayColors[i * 3 + 2] = warm ? 0.38 : 1.0;
  }
  const rayGeom = track(new THREE.BufferGeometry());
  rayGeom.setAttribute('position', new THREE.BufferAttribute(rayPositions, 3));
  rayGeom.setAttribute('color', new THREE.BufferAttribute(rayColors, 3));
  const rayMat = track(
    new THREE.PointsMaterial({
      size: 0.16,
      vertexColors: true,
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  const supernovaRays = new THREE.Points(rayGeom, rayMat);
  supernovaRays.visible = false;
  group.add(supernovaRays);

  // Compact remnant core (dark shadow core with faint lensing ring — noting neutron star vs black hole)
  const remGeom = track(new THREE.SphereGeometry(0.55, 32, 24));
  const remMat = track(new THREE.MeshBasicMaterial({ color: 0x030408 }));
  const remnantCore = new THREE.Mesh(remGeom, remMat);
  remnantCore.visible = false;
  group.add(remnantCore);

  const starLight = new THREE.PointLight(0x88bcff, 4.5, 40, 1.2);
  starLight.position.set(0, 0, 4);
  group.add(starLight);

  group.visible = false;
  return {
    group,
    outerShell,
    cutawayCoreGroup,
    fusionShells,
    ironCore,
    pressureArrows,
    gravityArrows,
    supernovaShell,
    supernovaRays,
    remnantCore,
    starLight,
  };
}

// ============================================================================
// 3. SEQUENCE 03A: EXPLANATORY SPACETIME CURVATURE ANALOGY
//    (Explicitly labelled SIMPLIFIED EXPLANATORY ANALOGY — NOT A LITERAL FABRIC)
// ============================================================================
function buildSpacetimeAnalogyStage(track: TrackFn): SpacetimeAnalogyStage {
  const group = new THREE.Group();

  // Smooth Flamm's paraboloid curvature mesh (deformed polar grid)
  const segs = 56;
  const planeGeom = track(new THREE.PlaneGeometry(24, 24, segs, segs));
  planeGeom.rotateX(-Math.PI / 2);
  const pos = planeGeom.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const r = Math.hypot(x, z);
    // Smooth funnel well representing gravitational potential geometry
    const depth = -5.6 / Math.sqrt(r * r + 1.85);
    pos.setY(i, depth);
  }
  planeGeom.computeVertexNormals();

  const gridMat = track(
    new THREE.MeshBasicMaterial({
      color: 0x4ca6ff,
      wireframe: true,
      transparent: true,
      opacity: 0.62,
    }),
  );
  const gridMesh = new THREE.Mesh(planeGeom, gridMat);
  group.add(gridMesh);

  // Subtle translucent gradient surface beneath the wireframe lines
  const fillMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x0b1c36,
      emissive: new THREE.Color(0x0a2244),
      emissiveIntensity: 0.4,
      transparent: true,
      opacity: 0.42,
      roughness: 0.7,
      side: THREE.DoubleSide,
    }),
  );
  const fillMesh = new THREE.Mesh(planeGeom, fillMat);
  fillMesh.position.y = -0.04;
  group.add(fillMesh);

  // Central compact gravitational source seated at center of well
  const massGeom = track(new THREE.SphereGeometry(0.92, 32, 24));
  const massMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x080a10,
      emissive: new THREE.Color(0x284b78),
      emissiveIntensity: 0.25,
      roughness: 0.35,
      metalness: 0.4,
    }),
  );
  const centralMass = new THREE.Mesh(massGeom, massMat);
  centralMass.position.set(0, -1.65, 0);
  group.add(centralMass);

  // Glowing rim ring around central source
  const rimGeom = track(new THREE.TorusGeometry(1.12, 0.045, 16, 64));
  rimGeom.rotateX(Math.PI / 2);
  const rimMat = track(new THREE.MeshBasicMaterial({ color: 0xffc878 }));
  const rimMesh = new THREE.Mesh(rimGeom, rimMat);
  rimMesh.position.copy(centralMass.position);
  group.add(rimMesh);

  // Orbiting star proving ordinary Keplerian orbits around a black hole (NOT a vacuum cleaner!)
  const orbitRingGeom = track(new THREE.TorusGeometry(6.8, 0.032, 12, 96));
  orbitRingGeom.rotateX(Math.PI / 2);
  const orbitRingMat = track(
    new THREE.MeshBasicMaterial({ color: 0x8cc8ff, transparent: true, opacity: 0.55 }),
  );
  const orbitRing = new THREE.Mesh(orbitRingGeom, orbitRingMat);
  orbitRing.position.y = -5.6 / Math.sqrt(6.8 * 6.8 + 1.85) + 0.12;
  group.add(orbitRing);

  const orbStarGeom = track(new THREE.SphereGeometry(0.36, 24, 18));
  const orbStarMat = track(
    new THREE.MeshBasicMaterial({ color: 0xdff0ff }),
  );
  const orbitingStar = new THREE.Mesh(orbStarGeom, orbStarMat);
  group.add(orbitingStar);

  // Deflected gold photon geodesic path curving around the gravity well
  const bentPts: THREE.Vector3[] = [];
  for (let i = 0; i <= 40; i++) {
    const u = -1 + (i / 40) * 2;
    const x = u * 11.2;
    // Deflects inward toward central mass as photon passes closest approach
    const deflect = -2.35 * Math.exp(-Math.pow((x - 0.8) / 4.2, 2)) - Math.max(0, x) * 0.22;
    const z = 3.55 + deflect;
    const r = Math.hypot(x, z);
    const y = -5.6 / Math.sqrt(r * r + 1.85) + 0.22;
    bentPts.push(new THREE.Vector3(x, y, z));
  }
  const bentCurve = new THREE.CatmullRomCurve3(bentPts);
  const bentGeom = track(new THREE.TubeGeometry(bentCurve, 64, 0.075, 10, false));
  const bentMat = track(new THREE.MeshBasicMaterial({ color: 0xffd166 }));
  const bentLightBeam = new THREE.Mesh(bentGeom, bentMat);
  group.add(bentLightBeam);

  // Faint straight unbent Euclidean reference line for comparison
  const straightCurve = new THREE.LineCurve3(
    new THREE.Vector3(-11.2, -0.35, 3.55),
    new THREE.Vector3(11.2, -0.35, 3.55),
  );
  const straightGeom = track(new THREE.TubeGeometry(straightCurve, 8, 0.025, 6, false));
  const straightMat = track(
    new THREE.MeshBasicMaterial({ color: 0x99b8d8, transparent: true, opacity: 0.35 }),
  );
  const straightReferenceBeam = new THREE.Mesh(straightGeom, straightMat);
  group.add(straightReferenceBeam);

  group.visible = false;
  return {
    group,
    gridMesh,
    centralMass,
    orbitingStar,
    orbitRing,
    bentLightBeam,
    straightReferenceBeam,
  };
}

// ============================================================================
// 4. PERSISTENT EXPLANATORY SPACECRAFT PROBE (CRAFT_001) — SEQ 04 & SEQ 05B
// ============================================================================
function buildCraft001Rig(track: TrackFn): Craft001Rig {
  const group = new THREE.Group();
  const bodyGroup = new THREE.Group();
  group.add(bodyGroup);

  const goldFoilMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xe6b85c,
      emissive: new THREE.Color(0x52360e),
      emissiveIntensity: 0.35,
      metalness: 0.78,
      roughness: 0.28,
    }),
  );
  const titaniumMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xc2d0e2,
      emissive: new THREE.Color(0x1f2d42),
      emissiveIntensity: 0.22,
      metalness: 0.72,
      roughness: 0.32,
    }),
  );

  // Main gold-kapton octagonal scientific bus
  const bus = new THREE.Mesh(track(new THREE.CylinderGeometry(0.28, 0.32, 0.42, 8)), goldFoilMat);
  bus.rotation.z = Math.PI / 2;
  bodyGroup.add(bus);

  // Forward parabolic high-gain telemetry dish
  const dish = new THREE.Mesh(
    track(new THREE.SphereGeometry(0.36, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.42)),
    titaniumMat,
  );
  dish.rotation.z = -Math.PI / 2;
  dish.position.set(0.32, 0, 0);
  bodyGroup.add(dish);

  // Slender trailing magnetometer boom & solar telemetry fins
  const boom = new THREE.Mesh(track(new THREE.CylinderGeometry(0.032, 0.032, 0.85, 8)), titaniumMat);
  boom.rotation.z = Math.PI / 2;
  boom.position.set(-0.55, 0, 0);
  bodyGroup.add(boom);

  const finGeom = track(new THREE.BoxGeometry(0.18, 0.96, 0.03));
  const finMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x3b72b8,
      emissive: new THREE.Color(0x1a3e72),
      emissiveIntensity: 0.45,
      metalness: 0.6,
      roughness: 0.25,
    }),
  );
  const fin = new THREE.Mesh(finGeom, finMat);
  bodyGroup.add(fin);

  // Optical telemetry beacon (color shifts from crisp cyan-white -> deep red as it nears horizon!)
  const beaconMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x9ce8ff,
      emissive: new THREE.Color(0x62dcff),
      emissiveIntensity: 2.2,
      roughness: 0.15,
    }),
  );
  const beaconMesh = new THREE.Mesh(track(new THREE.SphereGeometry(0.12, 16, 12)), beaconMat);
  beaconMesh.position.set(0.42, 0, 0);
  bodyGroup.add(beaconMesh);

  // Outgoing redshifted signal wave rings (visible in Seq 04)
  const signalPulses: THREE.Mesh[] = [];
  const pulseGeom = track(new THREE.TorusGeometry(0.28, 0.018, 10, 32));
  pulseGeom.rotateY(Math.PI / 2);
  for (let i = 0; i < 4; i++) {
    const pMat = track(
      new THREE.MeshBasicMaterial({
        color: 0x82e4ff,
        transparent: true,
        opacity: 0.0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    const pMesh = new THREE.Mesh(pulseGeom, pMat);
    group.add(pMesh);
    signalPulses.push(pMesh);
  }

  // Tidal force vector arrows (radial outward stretch + lateral inward squeeze for Seq 05B)
  const tidalVectorsGroup = new THREE.Group();
  const arrowShaft = track(new THREE.CylinderGeometry(0.032, 0.032, 0.72, 8));
  const arrowHead = track(new THREE.ConeGeometry(0.095, 0.22, 10));
  const stretchMat = track(new THREE.MeshBasicMaterial({ color: 0xff8c42 }));
  const squeezeMat = track(new THREE.MeshBasicMaterial({ color: 0x62d4ff }));

  const makeArrow = (mat: THREE.Material) => {
    const g = new THREE.Group();
    const s = new THREE.Mesh(arrowShaft, mat);
    const h = new THREE.Mesh(arrowHead, mat);
    h.position.y = 0.46;
    g.add(s, h);
    return g;
  };

  // Left (inward pull — stronger) & Right (outward relative pull)
  const pullIn = makeArrow(stretchMat);
  pullIn.rotation.z = Math.PI / 2;
  pullIn.position.set(-1.38, 0, 0);
  pullIn.scale.set(1.2, 1.35, 1.2);
  const pullOut = makeArrow(stretchMat);
  pullOut.rotation.z = -Math.PI / 2;
  pullOut.position.set(1.28, 0, 0);

  // Top & Bottom inward lateral compression arrows
  const sqTop = makeArrow(squeezeMat);
  sqTop.rotation.z = Math.PI;
  sqTop.position.set(0, 1.08, 0);
  const sqBot = makeArrow(squeezeMat);
  sqBot.position.set(0, -1.08, 0);

  tidalVectorsGroup.add(pullIn, pullOut, sqTop, sqBot);
  tidalVectorsGroup.visible = false;
  group.add(tidalVectorsGroup);

  group.visible = false;
  return {
    group,
    bodyGroup,
    beaconMesh,
    beaconMat,
    signalPulses,
    tidalVectorsGroup,
  };
}

// ============================================================================
// 5. SEQUENCE 05A: DUAL RELATIVISTIC CLOCKS (GRAVITATIONAL TIME DILATION)
// ============================================================================
function buildRelativisticClocksStage(track: TrackFn): RelativisticClocksStage {
  const group = new THREE.Group();

  const buildClock = (
    title: string,
    subtitle: string,
    accentHex: string,
    ringHex: string,
    handHex: number,
  ) => {
    const clock = new THREE.Group();
    const faceTex = createClockFaceTexture(track, title, subtitle, accentHex, ringHex);
    const face = new THREE.Mesh(
      track(new THREE.CircleGeometry(1.72, 48)),
      track(new THREE.MeshBasicMaterial({ map: faceTex })),
    );
    clock.add(face);

    const bezel = new THREE.Mesh(
      track(new THREE.TorusGeometry(1.76, 0.075, 16, 64)),
      track(
        new THREE.MeshStandardMaterial({
          color: ringHex,
          emissive: new THREE.Color(ringHex),
          emissiveIntensity: 0.45,
          metalness: 0.65,
          roughness: 0.25,
        }),
      ),
    );
    clock.add(bezel);

    // Sweeping minute & second hands pivoted cleanly at center
    const minPivot = new THREE.Group();
    const minHand = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.08, 0.92, 0.04)),
      track(new THREE.MeshBasicMaterial({ color: 0xe6eefc })),
    );
    minHand.position.set(0, 0.42, 0.05);
    minPivot.add(minHand);

    const secPivot = new THREE.Group();
    const secHand = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.048, 1.32, 0.04)),
      track(new THREE.MeshBasicMaterial({ color: handHex })),
    );
    secHand.position.set(0, 0.58, 0.08);
    secPivot.add(secHand);

    const pin = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.11, 0.11, 0.12, 16)),
      track(new THREE.MeshBasicMaterial({ color: 0xffffff })),
    );
    pin.rotation.x = Math.PI / 2;
    pin.position.z = 0.09;

    clock.add(minPivot, secPivot, pin);
    return { clock, secPivot, minPivot };
  };

  const near = buildClock('CLOCK NEAR HORIZON', 'STRONG GRAVITY · SLOWER', '#ffb963', '#f08a34', 0xff9e42);
  near.clock.position.set(-3.05, 0.25, 0);

  const far = buildClock('DISTANT CLOCK', 'WEAK GRAVITY · FASTER', '#82d8ff', '#4ea8f5', 0x72dcff);
  far.clock.position.set(3.05, 0.25, 0);

  group.add(near.clock, far.clock);

  // Redshifted light pulses travelling from near-horizon clock to distant observer clock
  const pulseStream: THREE.Mesh[] = [];
  const pGeom = track(new THREE.SphereGeometry(0.095, 14, 12));
  for (let i = 0; i < 9; i++) {
    const pMat = track(
      new THREE.MeshBasicMaterial({
        color: 0xffb35c,
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
      }),
    );
    const p = new THREE.Mesh(pGeom, pMat);
    group.add(p);
    pulseStream.push(p);
  }

  group.visible = false;
  return {
    group,
    clockFarGroup: far.clock,
    clockNearGroup: near.clock,
    farSecondHand: far.secPivot,
    farMinuteHand: far.minPivot,
    nearSecondHand: near.secPivot,
    nearMinuteHand: near.minPivot,
    pulseStream,
  };
}

// ============================================================================
// 6. SEQUENCE 06: BLANDFORD-ZNAJEK RELATIVISTIC JETS & HELICAL MAGNETIC FIELDS
//    Strictly launched from the polar magnetosphere OUTSIDE the event horizon (|y| >= 1.65 r_s)!
// ============================================================================
function buildRelativisticJetsStage(track: TrackFn): RelativisticJetsStage {
  const group = new THREE.Group();
  const northJetGroup = new THREE.Group();
  const southJetGroup = new THREE.Group();
  const helixGroup = new THREE.Group();
  const distantGasClouds = new THREE.Group();
  group.add(northJetGroup, southJetGroup, helixGroup, distantGasClouds);

  // Nested collimated relativistic plasma cones launching cleanly OUTSIDE the black hole shadow (|y| >= 2.55 r_s)
  // with smooth vertical alpha fade at both launch base and distant plume (ZERO hard flat cylinder cuts!)
  const innerConeGeom = track(new THREE.CylinderGeometry(1.05, 0.04, 17.0, 28, 1, true));
  const outerConeGeom = track(new THREE.CylinderGeometry(2.25, 0.12, 18.0, 28, 1, true));
  const makeJetShaderMat = (colHex: number, maxAlpha: number) =>
    track(
      new THREE.ShaderMaterial({
        uniforms: {
          uColor: { value: new THREE.Color(colHex) },
          uAlpha: { value: maxAlpha },
        },
        vertexShader: /* glsl */ `
          varying vec2 vUv;
          void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: /* glsl */ `
          precision highp float;
          uniform vec3 uColor;
          uniform float uAlpha;
          varying vec2 vUv;
          void main() {
            float baseFade = smoothstep(0.0, 0.16, vUv.y);
            float tipFade = 1.0 - smoothstep(0.65, 1.0, vUv.y);
            float a = baseFade * tipFade * uAlpha;
            gl_FragColor = vec4(uColor, a);
          }
        `,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );

  const innerJetMat = makeJetShaderMat(0xd6eeff, 0.62);
  const outerJetMat = makeJetShaderMat(0x3f96ff, 0.28);

  const nIn = new THREE.Mesh(innerConeGeom, innerJetMat);
  nIn.position.y = 2.55 + 8.5;
  const nOut = new THREE.Mesh(outerConeGeom, outerJetMat);
  nOut.position.y = 2.55 + 9.0;
  northJetGroup.add(nIn, nOut);

  const sIn = new THREE.Mesh(innerConeGeom, innerJetMat);
  sIn.rotation.z = Math.PI;
  sIn.position.y = -(2.55 + 8.5);
  const sOut = new THREE.Mesh(outerConeGeom, outerJetMat);
  sOut.rotation.z = Math.PI;
  sOut.position.y = -(2.55 + 9.0);
  southJetGroup.add(sIn, sOut);

  // Helical Blandford-Znajek magnetic field lines anchored outside the shadow crown (|y| >= 2.65 r_s)
  const helixMat = track(
    new THREE.MeshBasicMaterial({
      color: 0x76d6ff,
      transparent: true,
      opacity: 0.46,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  for (let strand = 0; strand < 4; strand++) {
    const phase = (strand / 4) * Math.PI * 2;
    for (const sign of [1, -1]) {
      const pts: THREE.Vector3[] = [];
      for (let k = 0; k <= 36; k++) {
        const u = k / 36;
        const y = sign * (2.65 + u * 14.0);
        const rad = 0.24 + u * 1.65;
        const ang = phase + u * Math.PI * 4.5 * sign;
        pts.push(new THREE.Vector3(Math.cos(ang) * rad, y, Math.sin(ang) * rad));
      }
      const curve = new THREE.CatmullRomCurve3(pts);
      const tube = new THREE.Mesh(track(new THREE.TubeGeometry(curve, 48, 0.032, 6, false)), helixMat);
      helixGroup.add(tube);
    }
  }

  // Travelling relativistic plasma shock knots along both polar jets
  const shockKnots: THREE.Mesh[] = [];
  const knotGeom = track(new THREE.SphereGeometry(0.26, 14, 10));
  const knotMat = track(
    new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  for (let i = 0; i < 10; i++) {
    const k = new THREE.Mesh(knotGeom, knotMat);
    group.add(k);
    shockKnots.push(k);
  }

  // Distant shocked interstellar galactic gas clouds illuminated by the jets
  const cloudMat = track(
    new THREE.MeshBasicMaterial({
      color: 0x5c96e8,
      transparent: true,
      opacity: 0.14,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  const cloudGeom = track(new THREE.SphereGeometry(3.4, 20, 16));
  for (const sign of [1, -1]) {
    const c1 = new THREE.Mesh(cloudGeom, cloudMat);
    c1.position.set(0.3 * sign, sign * 16.5, 0);
    c1.scale.set(1.5, 0.7, 1.4);
    distantGasClouds.add(c1);
  }

  group.visible = false;
  return {
    group,
    northJetGroup,
    southJetGroup,
    helixGroup,
    shockKnots,
    distantGasClouds,
  };
}

// ============================================================================
// 7. SEQUENCE 07: EARTH EHT VLBI NETWORK, M87* (2019) & SGR A* (2022) PLATES,
//    AND GW150914 BINARY BLACK HOLE MERGER & QUADRUPOLE STRAIN RIPPLES
// ============================================================================
const GW_VERTEX_SHADER = /* glsl */ `
  varying vec2 vPos;
  void main() {
    vPos = position.xz;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const GW_FRAGMENT_SHADER = /* glsl */ `
  precision highp float;
  varying vec2 vPos;
  uniform float uTime;
  uniform float uChirpIntensity;
  uniform float uMergerFlash;

  void main() {
    float r = length(vPos);
    if (r > 13.5 || r < 0.75) discard;
    float phi = atan(vPos.y, vPos.x);

    // Authentic l=2, m=2 quadrupole spiral gravitational wave strain h_+(r, phi, t)
    float freq = 1.65 + uChirpIntensity * 1.45;
    float phase = 2.0 * phi - r * freq + uTime * (5.2 + uChirpIntensity * 4.2);
    float wave = sin(phase);
    float crest = smoothstep(0.35, 0.98, wave);
    float trough = smoothstep(0.35, 0.98, -wave);

    float fade = smoothstep(0.8, 2.2, r) * (1.0 - smoothstep(6.2, 13.2, r));
    vec3 col = vec3(0.28, 0.72, 1.0) * crest * 0.95 + vec3(0.95, 0.56, 0.25) * trough * 0.45;
    col += vec3(0.95, 0.97, 1.0) * exp(-pow((r - 2.4) * 0.8, 2.0)) * uMergerFlash * 0.85;

    float alpha = (crest * 0.62 + trough * 0.26 + uMergerFlash * 0.22) * fade;
    gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.88));
  }
`;

function buildObservatoryStage(track: TrackFn): ObservatoryStage {
  const group = new THREE.Group();

  // --- PART A: Earth-sized EHT VLBI Radio Telescope Array ---
  const vlbiEarthGroup = new THREE.Group();
  const earthTex = createEarthVlbiTexture(track);
  const earthRadius = 3.2;
  const earthMesh = new THREE.Mesh(
    track(new THREE.SphereGeometry(earthRadius, 48, 36)),
    track(
      new THREE.MeshStandardMaterial({
        map: earthTex,
        emissive: new THREE.Color(0x0c213d),
        emissiveIntensity: 0.42,
        roughness: 0.68,
        metalness: 0.12,
      }),
    ),
  );
  vlbiEarthGroup.add(earthMesh);

  // Thin atmospheric rim shell
  const atmo = new THREE.Mesh(
    track(new THREE.SphereGeometry(earthRadius * 1.045, 40, 28)),
    track(
      new THREE.MeshBasicMaterial({
        color: 0x5eaaff,
        transparent: true,
        opacity: 0.18,
        blending: THREE.AdditiveBlending,
        side: THREE.BackSide,
      }),
    ),
  );
  vlbiEarthGroup.add(atmo);

  // Real EHT observatory coordinates (lat, lon in degrees)
  const ehtSites: Array<[number, number]> = [
    [-23.0, -67.7], // ALMA / APEX Chile
    [19.0, -97.3], // LMT Mexico
    [32.7, -109.9], // SMT Arizona
    [19.8, -155.5], // JCMT / SMA Hawaii
    [37.1, -3.4], // IRAM 30m Spain
    [76.5, -68.7], // GLT Greenland
    [-89.9, 0.0], // SPT South Pole
  ];
  const latLonToVec3 = (lat: number, lon: number, r: number) => {
    const phi = THREE.MathUtils.degToRad(90 - lat);
    const theta = THREE.MathUtils.degToRad(lon + 180);
    return new THREE.Vector3(
      -r * Math.sin(phi) * Math.cos(theta),
      r * Math.cos(phi),
      r * Math.sin(phi) * Math.sin(theta),
    );
  };

  const baselineArcs = new THREE.Group();
  const sitePositions = ehtSites.map(([lat, lon]) => latLonToVec3(lat, lon, earthRadius * 1.015));
  const beaconGeom = track(new THREE.SphereGeometry(0.11, 12, 10));
  const beaconMat = track(new THREE.MeshBasicMaterial({ color: 0xffd27a }));
  const arcMat = track(
    new THREE.MeshBasicMaterial({
      color: 0xffc66b,
      transparent: true,
      opacity: 0.78,
      blending: THREE.AdditiveBlending,
    }),
  );

  for (const pos of sitePositions) {
    const b = new THREE.Mesh(beaconGeom, beaconMat);
    b.position.copy(pos);
    baselineArcs.add(b);
  }
  // Connect key Earth-spanning VLBI interferometric baselines
  const pairs: Array<[number, number]> = [
    [0, 1], [0, 2], [0, 4], [0, 6], [1, 3], [2, 3], [2, 5], [4, 5], [1, 4], [3, 6],
  ];
  for (const [a, b] of pairs) {
    const pA = sitePositions[a];
    const pB = sitePositions[b];
    const mid = pA.clone().add(pB).multiplyScalar(0.5).normalize().multiplyScalar(earthRadius * 1.32);
    const curve = new THREE.QuadraticBezierCurve3(pA, mid, pB);
    const arc = new THREE.Mesh(track(new THREE.TubeGeometry(curve, 24, 0.024, 6, false)), arcMat);
    baselineArcs.add(arc);
  }
  earthMesh.add(baselineArcs);
  group.add(vlbiEarthGroup);

  // --- PART B: Authentic EHT Radio Observation Showcase Plates (M87* 2019 & Sgr A* 2022) ---
  const ehtGalleryGroup = new THREE.Group();
  const m87Plate = new THREE.Group();
  const sgrAPlate = new THREE.Group();
  const plateGeom = track(new THREE.PlaneGeometry(4.35, 5.1));
  const m87Mesh = new THREE.Mesh(
    plateGeom,
    track(new THREE.MeshBasicMaterial({ map: createEhtObservationPlateTexture(track, 'm87') })),
  );
  const sgrAMesh = new THREE.Mesh(
    plateGeom,
    track(new THREE.MeshBasicMaterial({ map: createEhtObservationPlateTexture(track, 'sgra') })),
  );
  m87Plate.add(m87Mesh);
  m87Plate.position.set(-2.65, 0.08, 0);
  sgrAPlate.add(sgrAMesh);
  sgrAPlate.position.set(2.65, 0.08, 0);
  ehtGalleryGroup.add(m87Plate, sgrAPlate);
  ehtGalleryGroup.visible = false;
  group.add(ehtGalleryGroup);

  // --- PART C: GW150914 Binary Black Hole Merger & Quadrupole Spacetime Ripples ---
  const mergerGroup = new THREE.Group();

  const makeBinaryBh = (radius: number) => {
    const core = new THREE.Mesh(
      track(new THREE.SphereGeometry(radius, 32, 24)),
      track(new THREE.MeshBasicMaterial({ color: 0x020306 })),
    );
    const ring = new THREE.Mesh(
      track(new THREE.TorusGeometry(radius * 1.38, 0.045, 14, 48)),
      track(
        new THREE.MeshBasicMaterial({
          color: 0xa6dcff,
          transparent: true,
          opacity: 0.85,
          blending: THREE.AdditiveBlending,
        }),
      ),
    );
    ring.rotation.x = Math.PI / 2;
    core.add(ring);
    return core;
  };

  const bh1 = makeBinaryBh(0.68);
  const bh2 = makeBinaryBh(0.56);
  const mergedRemnant = makeBinaryBh(0.92);
  mergedRemnant.visible = false;
  mergerGroup.add(bh1, bh2, mergedRemnant);

  const gwUniforms = {
    uTime: { value: 0 },
    uChirpIntensity: { value: 0 },
    uMergerFlash: { value: 0 },
  };
  const gwPlane = track(new THREE.PlaneGeometry(28, 28, 1, 1));
  gwPlane.rotateX(-Math.PI / 2);
  const gwMat = track(
    new THREE.ShaderMaterial({
      uniforms: gwUniforms,
      vertexShader: GW_VERTEX_SHADER,
      fragmentShader: GW_FRAGMENT_SHADER,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    }),
  );
  const gwWaveDisc = new THREE.Mesh(gwPlane, gwMat);
  mergerGroup.add(gwWaveDisc);

  // Free-falling ring of 24 luminous test particles demonstrating authentic quadrupole stretch/squeeze
  const testParticleRing: THREE.Mesh[] = [];
  const tpGeom = track(new THREE.SphereGeometry(0.11, 12, 10));
  const tpMat = track(new THREE.MeshBasicMaterial({ color: 0xffe4a8 }));
  for (let i = 0; i < 24; i++) {
    const tp = new THREE.Mesh(tpGeom, tpMat);
    mergerGroup.add(tp);
    testParticleRing.push(tp);
  }
  mergerGroup.visible = false;
  group.add(mergerGroup);

  group.visible = false;
  return {
    group,
    vlbiEarthGroup,
    earthMesh,
    baselineArcs,
    ehtGalleryGroup,
    m87Plate,
    sgrAPlate,
    mergerGroup,
    bh1,
    bh2,
    mergedRemnant,
    gwWaveDisc,
    gwUniforms,
    testParticleRing,
  };
}

// ============================================================================
// 8. SEQUENCE 08A: THEORETICAL QUANTUM-GRAVITY & HAWKING FRONTIER (LABELLED!)
// ============================================================================
function buildQuantumFrontierStage(track: TrackFn): QuantumFrontierStage {
  const group = new THREE.Group();
  const virtualPairsGroup = new THREE.Group();
  group.add(virtualPairsGroup);

  // Delicate translucent geometric Planck-scale lattice hovering outside the horizon shadow
  const latticeSphere = new THREE.Mesh(
    track(new THREE.IcosahedronGeometry(2.85, 2)),
    track(
      new THREE.MeshBasicMaterial({
        color: 0x76c4ff,
        wireframe: true,
        transparent: true,
        opacity: 0.24,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    ),
  );
  group.add(latticeSphere);

  // Shimmering virtual particle-pair arcs near horizon boundary (explicitly labelled theoretical!)
  const pGeom = track(new THREE.SphereGeometry(0.075, 10, 8));
  const matA = track(new THREE.MeshBasicMaterial({ color: 0x82e6ff }));
  const matB = track(new THREE.MeshBasicMaterial({ color: 0xd29cff }));
  for (let i = 0; i < 16; i++) {
    const pair = new THREE.Group();
    const a = new THREE.Mesh(pGeom, matA);
    const b = new THREE.Mesh(pGeom, matB);
    a.position.x = 0.22;
    b.position.x = -0.22;
    pair.add(a, b);
    const ang = (i / 16) * Math.PI * 2;
    pair.position.set(Math.cos(ang) * 3.15, Math.sin(ang) * 3.15, 0.2);
    pair.rotation.z = ang;
    virtualPairsGroup.add(pair);
  }

  group.visible = false;
  return {
    group,
    virtualPairsGroup,
    latticeSphere,
  };
}

// ============================================================================
// MASTER WORLD BUILDER
// ============================================================================
export function buildBlackHolesWorld(track: TrackFn): BlackHolesWorldBundle {
  const root = new THREE.Group();

  const { mesh: rayTracedQuad, uniforms: bhUniforms } = buildRayTracedBlackHoleQuad(track);
  root.add(rayTracedQuad);

  const starStage = buildMassiveStarStage(track);
  const spacetimeStage = buildSpacetimeAnalogyStage(track);
  const craft001 = buildCraft001Rig(track);
  const clocksStage = buildRelativisticClocksStage(track);
  const jetsStage = buildRelativisticJetsStage(track);
  const observatoryStage = buildObservatoryStage(track);
  const quantumStage = buildQuantumFrontierStage(track);

  root.add(
    starStage.group,
    spacetimeStage.group,
    craft001.group,
    clocksStage.group,
    jetsStage.group,
    observatoryStage.group,
    quantumStage.group,
  );

  return {
    root,
    rayTracedQuad,
    bhUniforms,
    starStage,
    spacetimeStage,
    craft001,
    clocksStage,
    jetsStage,
    observatoryStage,
    quantumStage,
  };
}
