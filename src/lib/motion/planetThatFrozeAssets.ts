import * as THREE from 'three';

export type SnowballTrackFn = <T extends THREE.BufferGeometry | THREE.Material | THREE.Texture>(res: T) => T;

// =============================================================================
// DETERMINISTIC MATH & NOISE HELPERS (ZERO-GC)
// =============================================================================
export function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * clamp(t, 0, 1);
}

export function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hash2D(ix: number, iz: number): number {
  const h = Math.sin(ix * 127.1 + iz * 311.7) * 43758.5453123;
  return h - Math.floor(h);
}

function valueNoise2D(x: number, z: number): number {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uz = fz * fz * (3 - 2 * fz);
  const a = hash2D(ix, iz);
  const b = hash2D(ix + 1, iz);
  const c = hash2D(ix, iz + 1);
  const d = hash2D(ix + 1, iz + 1);
  return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
}

export function fbm2D(x: number, z: number, octaves = 4): number {
  let v = 0;
  let amp = 0.5;
  let freq = 1;
  for (let i = 0; i < octaves; i++) {
    v += valueNoise2D(x * freq, z * freq) * amp;
    freq *= 2.04;
    amp *= 0.5;
  }
  return v;
}

// =============================================================================
// PROCEDURAL PBR TEXTURES (SRGB ALBEDO + LINEAR BUMP/ROUGHNESS)
// =============================================================================
function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  return [canvas, ctx];
}

function finishTexture(
  canvas: HTMLCanvasElement,
  track: SnowballTrackFn,
  isColor = true,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const tex = track(new THREE.CanvasTexture(canvas));
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  if (isColor) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.needsUpdate = true;
  return tex;
}

function createVolcanicRockTexture(track: SnowballTrackFn, repeat = 4): THREE.CanvasTexture | null {
  const pair = makeCanvas(512, 512);
  if (!pair) return null;
  const [canvas, ctx] = pair;
  const img = ctx.createImageData(512, 512);
  for (let y = 0; y < 512; y++) {
    for (let x = 0; x < 512; x++) {
      const n1 = fbm2D(x * 0.028, y * 0.028, 4);
      const n2 = fbm2D(x * 0.11 + 14, y * 0.11 - 7, 3);
      const strata = Math.sin(y * 0.09 + n1 * 4.5) * 0.5 + 0.5;
      const ironTint = smoothstep(0.50, 0.76, fbm2D(x * 0.018 + 31, y * 0.018 + 19, 3));
      // Balanced mid-high luminance so vertex colors drive geological strata without double-darkening
      const baseR = lerp(128, 212, n1 * 0.62 + strata * 0.26 + n2 * 0.12) + ironTint * 24;
      const baseG = lerp(122, 196, n1 * 0.62 + strata * 0.24 + n2 * 0.14) + ironTint * 10;
      const baseB = lerp(124, 188, n1 * 0.68 + n2 * 0.32) - ironTint * 10;
      const idx = (y * 512 + x) * 4;
      img.data[idx] = clamp(Math.round(baseR), 0, 255);
      img.data[idx + 1] = clamp(Math.round(baseG), 0, 255);
      img.data[idx + 2] = clamp(Math.round(baseB), 0, 255);
      img.data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return finishTexture(canvas, track, true, repeat, repeat);
}

function createGlacialIceTexture(track: SnowballTrackFn, repeat = 4): THREE.CanvasTexture | null {
  const pair = makeCanvas(512, 512);
  if (!pair) return null;
  const [canvas, ctx] = pair;
  const img = ctx.createImageData(512, 512);
  for (let y = 0; y < 512; y++) {
    for (let x = 0; x < 512; x++) {
      // Natural wind-sculpted polar snowdrifts (sastrugi) & fine crystalline striations — ZERO contour-ring lines!
      const sastrugi = fbm2D(x * 0.018 + 4, y * 0.068, 4);
      const crystal = fbm2D(x * 0.095 - 3, y * 0.095 + 7, 3);
      const strata = Math.sin(y * 0.085 + sastrugi * 2.8) * 0.5 + 0.5;
      const blueDepth = smoothstep(0.58, 0.88, fbm2D(x * 0.03 + 17, y * 0.045 + 11, 3));
      const r = lerp(196, 228, sastrugi * 0.6 + crystal * 0.25 + strata * 0.15) - blueDepth * 34;
      const g = lerp(212, 236, sastrugi * 0.6 + crystal * 0.25 + strata * 0.15) - blueDepth * 16;
      const b = lerp(226, 244, sastrugi * 0.6 + crystal * 0.25 + strata * 0.15) - blueDepth * 4;
      const idx = (y * 512 + x) * 4;
      img.data[idx] = clamp(Math.round(r), 0, 255);
      img.data[idx + 1] = clamp(Math.round(g), 0, 255);
      img.data[idx + 2] = clamp(Math.round(b), 0, 255);
      img.data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return finishTexture(canvas, track, true, repeat, repeat);
}

function createCapCarbonateStrataTexture(track: SnowballTrackFn): THREE.CanvasTexture | null {
  const pair = makeCanvas(512, 512);
  if (!pair) return null;
  const [canvas, ctx] = pair;
  const img = ctx.createImageData(512, 512);
  for (let y = 0; y < 512; y++) {
    for (let x = 0; x < 512; x++) {
      const wave = Math.sin(x * 0.05) * 4 + fbm2D(x * 0.025, y * 0.025, 3) * 14;
      const band = Math.sin((y + wave) * 0.24) * 0.5 + 0.5;
      const fine = fbm2D(x * 0.14, y * 0.14, 3);
      const r = lerp(188, 224, band * 0.65 + fine * 0.35);
      const g = lerp(172, 206, band * 0.65 + fine * 0.35);
      const b = lerp(140, 174, band * 0.65 + fine * 0.35);
      const idx = (y * 512 + x) * 4;
      img.data[idx] = clamp(Math.round(r), 0, 255);
      img.data[idx + 1] = clamp(Math.round(g), 0, 255);
      img.data[idx + 2] = clamp(Math.round(b), 0, 255);
      img.data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return finishTexture(canvas, track, true, 2, 1);
}

function createDiamictiteTexture(track: SnowballTrackFn): THREE.CanvasTexture | null {
  const pair = makeCanvas(512, 512);
  if (!pair) return null;
  const [canvas, ctx] = pair;
  ctx.fillStyle = '#6c7785';
  ctx.fillRect(0, 0, 512, 512);
  const rand = mulberry32(635001);
  // Silty unsorted glacial matrix grain (clearly readable slate-grey tillite)
  for (let i = 0; i < 4200; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    const sz = 1 + rand() * 3.5;
    const shade = 86 + Math.floor(rand() * 56);
    ctx.fillStyle = `rgb(${shade},${shade + 5},${shade + 10})`;
    ctx.fillRect(x, y, sz, sz);
  }
  // High-contrast angular unsorted glacial clasts & dropstones (granite, sandstone, basalt)
  for (let i = 0; i < 110; i++) {
    const cx = rand() * 512;
    const cy = rand() * 512;
    const rx = 6 + rand() * 20;
    const ry = 5 + rand() * 15;
    const rot = rand() * Math.PI * 2;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rot);
    ctx.beginPath();
    const sides = 5 + Math.floor(rand() * 4);
    for (let s = 0; s < sides; s++) {
      const a = (s / sides) * Math.PI * 2;
      const rr = 0.72 + rand() * 0.32;
      const px = Math.cos(a) * rx * rr;
      const py = Math.sin(a) * ry * rr;
      if (s === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    const tone = rand();
    ctx.fillStyle = tone < 0.34 ? '#c4b8aa' : tone < 0.66 ? '#3a424d' : '#b8856c';
    ctx.fill();
    ctx.strokeStyle = 'rgba(22, 28, 36, 0.75)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();
  }
  return finishTexture(canvas, track, true, 2, 1);
}

function createMicrobialMatTexture(track: SnowballTrackFn): THREE.CanvasTexture | null {
  const pair = makeCanvas(512, 512);
  if (!pair) return null;
  const [canvas, ctx] = pair;
  const img = ctx.createImageData(512, 512);
  for (let y = 0; y < 512; y++) {
    for (let x = 0; x < 512; x++) {
      const n1 = fbm2D(x * 0.032, y * 0.032, 4);
      const ridge = Math.sin(x * 0.09 + n1 * 6.5) * 0.5 + 0.5;
      const n2 = fbm2D(x * 0.12 + 9, y * 0.12 - 5, 3);
      const r = lerp(58, 128, n1 * 0.6 + ridge * 0.25 + n2 * 0.15);
      const g = lerp(74, 134, n1 * 0.55 + ridge * 0.3 + n2 * 0.15);
      const b = lerp(42, 78, n1 * 0.65 + n2 * 0.35);
      const idx = (y * 512 + x) * 4;
      img.data[idx] = clamp(Math.round(r), 0, 255);
      img.data[idx + 1] = clamp(Math.round(g), 0, 255);
      img.data[idx + 2] = clamp(Math.round(b), 0, 255);
      img.data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return finishTexture(canvas, track, true, 4, 4);
}

// =============================================================================
// ATMOSPHERIC SKY DOME SHADER (RADIUS 165 — SAFE INSIDE CAMERA FAR 460)
// =============================================================================
export interface SkyDomeRig {
  mesh: THREE.Mesh;
  uniforms: {
    uZenith: { value: THREE.Color };
    uHorizon: { value: THREE.Color };
    uSunColor: { value: THREE.Color };
    uSunDir: { value: THREE.Vector3 };
    uCloudTint: { value: THREE.Color };
    uCloudDensity: { value: number };
    uTime: { value: number };
  };
}

function buildSkyDome(track: SnowballTrackFn): SkyDomeRig {
  const uniforms = {
    uZenith: { value: new THREE.Color('#133b69') },
    uHorizon: { value: new THREE.Color('#8ec5df') },
    uSunColor: { value: new THREE.Color('#fff1d4') },
    uSunDir: { value: new THREE.Vector3(0.45, 0.34, -0.82).normalize() },
    uCloudTint: { value: new THREE.Color('#e8f1f8') },
    uCloudDensity: { value: 0.48 },
    uTime: { value: 0 },
  };

  const mat = track(
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms,
      vertexShader: `
        varying vec3 vWorldDir;
        void main() {
          vWorldDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 uZenith;
        uniform vec3 uHorizon;
        uniform vec3 uSunColor;
        uniform vec3 uSunDir;
        uniform vec3 uCloudTint;
        uniform float uCloudDensity;
        uniform float uTime;
        varying vec3 vWorldDir;

        float hash(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
        }
        float noise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          vec2 u = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
            mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
            u.y
          );
        }
        float fbm(vec2 p) {
          float v = 0.0;
          float a = 0.5;
          for (int i = 0; i < 4; i++) {
            v += noise(p) * a;
            p *= 2.05;
            a *= 0.5;
          }
          return v;
        }
        void main() {
          vec3 dir = normalize(vWorldDir);
          float h = clamp(dir.y, 0.0, 1.0);
          vec3 col = mix(uHorizon, uZenith, pow(h, 0.58));

          // Subtle solar aureole (restrained so sky never clips)
          float sunAmt = max(dot(dir, normalize(uSunDir)), 0.0);
          col += uSunColor * pow(sunAmt, 14.0) * 0.24;
          col += uSunColor * pow(sunAmt, 140.0) * 0.42;

          // Layered natural-history clouds
          if (dir.y > 0.01 && uCloudDensity > 0.01) {
            vec2 uv = dir.xz / (dir.y + 0.22) * 1.45 + vec2(uTime * 0.018, -uTime * 0.009);
            float c1 = fbm(uv);
            float c2 = fbm(uv * 2.4 + vec2(4.2, -1.7));
            float cloud = smoothstep(0.46, 0.78, c1 * 0.72 + c2 * 0.28);
            float horizonFade = smoothstep(0.01, 0.16, dir.y) * (1.0 - smoothstep(0.68, 0.96, dir.y) * 0.35);
            vec3 litCloud = mix(uCloudTint * 0.82, uCloudTint + uSunColor * 0.12, clamp(sunAmt * 0.8 + c2 * 0.4, 0.0, 1.0));
            col = mix(col, litCloud, cloud * horizonFade * uCloudDensity);
          }

          gl_FragColor = vec4(col, 1.0);
        }
      `,
    }),
  );

  const mesh = new THREE.Mesh(track(new THREE.SphereGeometry(165, 40, 28)), mat);
  mesh.frustumCulled = false;
  return { mesh, uniforms };
}

// =============================================================================
// SHARED CINEMA-GRADE VOLUMETRIC & ORGANIC SHADERS (ZERO HARD EDGES)
// =============================================================================
function createVolumetricRayMaterial(
  track: SnowballTrackFn,
  colorHex: string,
  baseOpacity: number,
): THREE.ShaderMaterial {
  return track(
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uColor: { value: new THREE.Color(colorHex) },
        uOpacity: { value: baseOpacity },
        uTime: { value: 0 },
      },
      vertexShader: `
        varying vec2 vUv;
        varying vec3 vNormalWorld;
        varying vec3 vWorldPos;
        void main() {
          vUv = uv;
          vNormalWorld = normalize(mat3(modelMatrix) * normal);
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 uColor;
        uniform float uOpacity;
        uniform float uTime;
        varying vec2 vUv;
        varying vec3 vNormalWorld;
        varying vec3 vWorldPos;
        void main() {
          vec3 V = normalize(cameraPosition - vWorldPos);
          // Smooth cylindrical Fresnel core so rays have ZERO hard trapezoid edges!
          float core = pow(abs(dot(normalize(vNormalWorld), V)), 2.35);
          float topFade = smoothstep(1.0, 0.72, vUv.y);
          float botFade = smoothstep(0.0, 0.34, vUv.y);
          float shimmer = 0.78 + 0.22 * sin(vUv.x * 18.85 + uTime * 1.15 + vUv.y * 5.0);
          float alpha = core * topFade * botFade * shimmer * uOpacity;
          gl_FragColor = vec4(uColor, alpha);
        }
      `,
    }),
  );
}

function createSoftPlumeMaterial(
  track: SnowballTrackFn,
  coreColorHex: string,
  rimColorHex: string,
  baseOpacity: number,
): THREE.ShaderMaterial {
  return track(
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {
        uCoreColor: { value: new THREE.Color(coreColorHex) },
        uRimColor: { value: new THREE.Color(rimColorHex) },
        uOpacity: { value: baseOpacity },
        uTime: { value: 0 },
      },
      vertexShader: `
        varying vec3 vNormalWorld;
        varying vec3 vWorldPos;
        varying vec3 vLocalPos;
        void main() {
          vLocalPos = position;
          vNormalWorld = normalize(mat3(modelMatrix) * normal);
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 uCoreColor;
        uniform vec3 uRimColor;
        uniform float uOpacity;
        uniform float uTime;
        varying vec3 vNormalWorld;
        varying vec3 vWorldPos;
        varying vec3 vLocalPos;
        float hash3(vec3 p) {
          p = fract(p * 0.3183099 + 0.1);
          p *= 17.0;
          return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
        }
        float noise3(vec3 x) {
          vec3 i = floor(x);
          vec3 f = fract(x);
          f = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(mix(hash3(i + vec3(0,0,0)), hash3(i + vec3(1,0,0)), f.x),
                mix(hash3(i + vec3(0,1,0)), hash3(i + vec3(1,1,0)), f.x), f.y),
            mix(mix(hash3(i + vec3(0,0,1)), hash3(i + vec3(1,0,1)), f.x),
                mix(hash3(i + vec3(0,1,1)), hash3(i + vec3(1,1,1)), f.x), f.y), f.z);
        }
        void main() {
          vec3 N = normalize(vNormalWorld);
          vec3 V = normalize(cameraPosition - vWorldPos);
          // Soft radial falloff eliminates ALL soap-bubble sphere edges!
          float softEdge = pow(clamp(abs(dot(N, V)), 0.0, 1.0), 2.4);
          vec3 np = vLocalPos * 2.1 + vec3(uTime * 0.35, -uTime * 0.65, uTime * 0.25);
          float turb = noise3(np) * 0.6 + noise3(np * 2.3 + 4.1) * 0.4;
          float wisp = smoothstep(0.24, 0.84, turb);
          vec3 col = mix(uRimColor, uCoreColor, smoothstep(0.2, 0.85, softEdge));
          gl_FragColor = vec4(col, softEdge * (0.42 + wisp * 0.58) * uOpacity);
        }
      `,
    }),
  );
}

function createSolarBeamMaterial(
  track: SnowballTrackFn,
  colorHex: string,
  baseOpacity: number,
  speed: number,
): THREE.ShaderMaterial {
  return track(
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uColor: { value: new THREE.Color(colorHex) },
        uOpacity: { value: baseOpacity },
        uTime: { value: 0 },
        uSpeed: { value: speed },
      },
      vertexShader: `
        varying vec2 vUv;
        varying vec3 vNormalWorld;
        varying vec3 vWorldPos;
        void main() {
          vUv = uv;
          vNormalWorld = normalize(mat3(modelMatrix) * normal);
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 uColor;
        uniform float uOpacity;
        uniform float uTime;
        uniform float uSpeed;
        varying vec2 vUv;
        varying vec3 vNormalWorld;
        varying vec3 vWorldPos;
        void main() {
          vec3 V = normalize(cameraPosition - vWorldPos);
          float core = pow(abs(dot(normalize(vNormalWorld), V)), 1.35);
          float ends = smoothstep(0.0, 0.14, vUv.x) * smoothstep(1.0, 0.86, vUv.x);
          float pulse = 0.55 + 0.45 * pow(0.5 + 0.5 * sin(vUv.x * 16.0 - uTime * uSpeed), 2.0);
          gl_FragColor = vec4(uColor * (0.9 + pulse * 0.45), core * ends * uOpacity * (0.65 + pulse * 0.35));
        }
      `,
    }),
  );
}

// =============================================================================
// STAGE 1: ANCIENT PRE-GLACIAL RODINIA COAST & WEATHERING VALLEY (SEQ 01 & 02)
// =============================================================================
export interface RodiniaCoastStage {
  root: THREE.Group;
  oceanMesh: THREE.Mesh;
  oceanUniforms: {
    uTime: { value: number };
    uDeepColor: { value: THREE.Color };
    uShallowColor: { value: THREE.Color };
    uSunDir: { value: THREE.Vector3 };
    uFrostMix: { value: number };
  };
  terrainMesh: THREE.Mesh;
  terrainUniforms: {
    uFrostLevel: { value: number };
    uWeatherWetness: { value: number };
  };
  fumarolePlumes: THREE.Mesh[];
  rainSheets: THREE.InstancedMesh;
  rainSeeds: Float32Array;
  riverMeshes: THREE.Mesh[];
  co2DrawdownMotes: THREE.InstancedMesh;
  co2Seeds: Float32Array;
}

function buildRodiniaCoastStage(
  track: SnowballTrackFn,
  rockTex: THREE.CanvasTexture | null,
): RodiniaCoastStage {
  const root = new THREE.Group();

  // Animated Proterozoic ocean with crisp sunlit wave normals, turquoise coastal shallows & breaking surf foam
  const oceanUniforms = {
    uTime: { value: 0 },
    uDeepColor: { value: new THREE.Color('#09365e') },
    uShallowColor: { value: new THREE.Color('#1f7d99') },
    uSunDir: { value: new THREE.Vector3(0.58, 0.44, 0.68).normalize() },
    uFrostMix: { value: 0 },
  };
  const oceanMat = track(
    new THREE.ShaderMaterial({
      uniforms: oceanUniforms,
      vertexShader: `
        uniform float uTime;
        varying vec3 vWorldPos;
        varying float vWave;
        void main() {
          vec3 pos = position;
          float w1 = sin(pos.x * 0.24 + uTime * 1.25) * cos(pos.z * 0.19 - uTime * 0.92) * 0.24;
          float w2 = sin((pos.x * 0.52 - pos.z * 0.44) + uTime * 1.95) * 0.10;
          float w3 = cos((pos.x * 0.95 + pos.z * 0.88) - uTime * 2.4) * 0.04;
          pos.y += w1 + w2 + w3;
          vWave = w1 + w2 + w3;
          vec4 wp = modelMatrix * vec4(pos, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 uDeepColor;
        uniform vec3 uShallowColor;
        uniform vec3 uSunDir;
        uniform float uFrostMix;
        uniform float uTime;
        varying vec3 vWorldPos;
        varying float vWave;

        float hash2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123); }
        float noise2(vec2 p) {
          vec2 i = floor(p); vec2 f = fract(p);
          vec2 u = f * f * (3.0 - 2.0 * f);
          return mix(mix(hash2(i), hash2(i + vec2(1,0)), u.x), mix(hash2(i + vec2(0,1)), hash2(i + vec2(1,1)), u.x), u.y);
        }
        void main() {
          vec3 V = normalize(cameraPosition - vWorldPos);
          vec2 wp = vWorldPos.xz;
          // Multi-scale crisp wave ripples for natural sunlit sparkle
          float r1 = noise2(wp * 0.55 + vec2(uTime * 0.55, -uTime * 0.35));
          float r2 = noise2(wp * 1.45 - vec2(uTime * 0.85, uTime * 0.6));
          float r3 = noise2(wp * 3.2 + vec2(uTime * 1.1, -uTime * 0.9));
          vec3 N = normalize(vec3(
            -cos(wp.x * 0.24 + uTime * 1.25) * 0.16 + (r1 - 0.5) * 0.26 + (r2 - 0.5) * 0.18,
            1.0,
            sin(wp.y * 0.19 - uTime * 0.92) * 0.16 + (r2 - 0.5) * 0.24 + (r3 - 0.5) * 0.14
          ));
          float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.6);
          // Coastline proximity matches Rodinia terrain coast curve (z ~ +6..+16)
          float coastZ = -2.0 + sin(wp.x * 0.08) * 7.5 + cos(wp.x * 0.04) * 5.0;
          float shoreDist = wp.y - coastZ;
          float shallow = smoothstep(26.0, 2.0, shoreDist);
          vec3 waterCol = mix(uDeepColor, uShallowColor, shallow * 0.72 + clamp(vWave * 1.9 + 0.32, 0.0, 1.0) * 0.22);

          vec3 L = normalize(uSunDir);
          vec3 H = normalize(L + V);
          float specBroad = pow(max(dot(N, H), 0.0), 32.0) * 0.26;
          float specGlint = pow(max(dot(N, H), 0.0), 140.0) * 0.88;
          vec3 skyReflect = mix(vec3(0.46, 0.72, 0.88), vec3(0.76, 0.85, 0.93), uFrostMix);
          vec3 col = mix(waterCol, skyReflect, fresnel * 0.64) + vec3(1.0, 0.96, 0.88) * (specBroad + specGlint);

          // White coastal breaking surf & wave crest foam
          float surfLine = smoothstep(7.5, 0.8, abs(shoreDist - 3.5)) * smoothstep(0.38, 0.74, r2 * 0.6 + r3 * 0.4 + sin(shoreDist * 1.4 - uTime * 2.2) * 0.25);
          float crestFoam = smoothstep(0.18, 0.30, vWave) * smoothstep(0.48, 0.82, r2) * 0.38;
          col = mix(col, vec3(0.88, 0.94, 0.97), clamp(surfLine * 0.78 + crestFoam, 0.0, 0.85));

          // Coastal pancake sea-ice forming during Seq 02 cooling
          float icePatch = smoothstep(0.42, 0.78, noise2(wp * 0.18) * 0.65 + r1 * 0.35);
          col = mix(col, vec3(0.78, 0.87, 0.94), uFrostMix * icePatch * 0.76);

          float distFog = smoothstep(48.0, 140.0, length(cameraPosition - vWorldPos));
          vec3 fogCol = mix(vec3(0.58, 0.77, 0.88), vec3(0.62, 0.73, 0.82), uFrostMix);
          col = mix(col, fogCol, distFog * 0.84);
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    }),
  );
  const oceanGeo = track(new THREE.PlaneGeometry(280, 280, 96, 96));
  oceanGeo.rotateX(-Math.PI / 2);
  const oceanMesh = new THREE.Mesh(oceanGeo, oceanMat);
  oceanMesh.position.y = 0;
  root.add(oceanMesh);

  // Barren Proterozoic Rodinia volcanic coastline & rift highlands (zero trees/grass — 750 Ma!)
  const terrainGeo = track(new THREE.PlaneGeometry(148, 120, 148, 120));
  terrainGeo.rotateX(-Math.PI / 2);
  const posAttr = terrainGeo.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(posAttr.count * 3);
  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const z = posAttr.getZ(i);
    const coastMask = smoothstep(16, -5, z + Math.sin(x * 0.08) * 7.5 + Math.cos(x * 0.04) * 5.0);
    const ridge = fbm2D(x * 0.055 + 3.2, z * 0.055 - 1.9, 5);
    // Sharp craggy faceted ridges rather than smooth rounded bumps
    const sharpRidge = 1.0 - Math.abs(fbm2D(x * 0.09 - 4.1, z * 0.09 + 2.7, 4) * 2.0 - 1.0);
    const crags = Math.pow(sharpRidge, 1.8) * 6.4;
    // Braided river canyon carved down the center-left for Seq 02 weathering rivers
    const riverX = -4 + Math.sin(z * 0.11) * 4.2;
    const riverCut = Math.exp(-Math.pow((x - riverX) / 4.6, 2)) * smoothstep(-34, 10, z);
    // Twin dramatic volcanic caldera peaks in the Rodinia hinterland
    const v1 = Math.exp(-((x + 22) * (x + 22) + (z + 28) * (z + 28)) / 220) * 17.5;
    const v1Crater = Math.exp(-((x + 22) * (x + 22) + (z + 28) * (z + 28)) / 15) * 3.2;
    const v2 = Math.exp(-((x - 19) * (x - 19) + (z + 34) * (z + 34)) / 260) * 15.2;
    const v2Crater = Math.exp(-((x - 19) * (x - 19) + (z + 34) * (z + 34)) / 13) * 2.7;

    const baseElev =
      coastMask * (2.2 + ridge * 8.4 + crags) + (v1 - v1Crater) + (v2 - v2Crater) - riverCut * 3.8;
    const y = baseElev - (1 - coastMask) * 3.6;
    posAttr.setY(i, y);

    // Rich sunlit barren Proterozoic geology: warm terracotta iron-oxide strata, ochre sandstone, slate basalt
    const elevT = clamp(y / 14, 0, 1);
    const strata = Math.sin(y * 1.45 + ridge * 3.8) * 0.5 + 0.5;
    const oxide = smoothstep(0.38, 0.76, fbm2D(x * 0.055 + 19, z * 0.055 + 11, 3));
    const r = lerp(0.34, 0.68, elevT * 0.42 + oxide * 0.38 + strata * 0.2);
    const g = lerp(0.28, 0.52, elevT * 0.46 + oxide * 0.24 + strata * 0.22);
    const b = lerp(0.26, 0.42, elevT * 0.55 + strata * 0.24);
    colors[i * 3] = r;
    colors[i * 3 + 1] = g;
    colors[i * 3 + 2] = b;
  }
  terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  terrainGeo.computeVertexNormals();

  const terrainUniforms = {
    uFrostLevel: { value: 0 },
    uWeatherWetness: { value: 0 },
  };
  const terrainMat = track(
    new THREE.MeshStandardMaterial({
      map: rockTex ?? undefined,
      bumpMap: rockTex ?? undefined,
      bumpScale: 0.38,
      vertexColors: true,
      roughness: 0.84,
      metalness: 0.06,
    }),
  );
  terrainMat.onBeforeCompile = shader => {
    shader.uniforms.uFrostLevel = terrainUniforms.uFrostLevel;
    shader.uniforms.uWeatherWetness = terrainUniforms.uWeatherWetness;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vTerrainWorldPos;\nvarying vec3 vTerrainNormal;')
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvTerrainWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;\nvTerrainNormal = normalize(mat3(modelMatrix) * objectNormal);',
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nuniform float uFrostLevel;\nuniform float uWeatherWetness;\nvarying vec3 vTerrainWorldPos;\nvarying vec3 vTerrainNormal;',
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        // Exposed horizontal Proterozoic rock bands for geological crispness
        float band = 0.88 + 0.12 * sin(vTerrainWorldPos.y * 2.6 + vTerrainWorldPos.x * 0.08);
        diffuseColor.rgb *= band;
        // Wet sheen darkening during Seq 02 rainfall
        diffuseColor.rgb *= mix(1.0, 0.82, uWeatherWetness * smoothstep(0.0, 9.0, vTerrainWorldPos.y));
        // Progressive high-altitude frost & snow creeping down Rodinia ridges
        float snowSlope = smoothstep(0.42, 0.80, vTerrainNormal.y);
        float snowElev = smoothstep(12.8 - uFrostLevel * 10.6, 15.8 - uFrostLevel * 10.4, vTerrainWorldPos.y);
        float frostMask = clamp(snowElev * snowSlope * smoothstep(0.02, 0.25, uFrostLevel), 0.0, 0.90);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.78, 0.85, 0.91), frostMask);`,
      );
  };

  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.position.set(0, 0, -10);
  root.add(terrainMesh);

  // Soft wispy shader-feathered fumarole steam plumes (ZERO hard sphere edges!)
  const fumarolePlumes: THREE.Mesh[] = [];
  const plumeMat = createSoftPlumeMaterial(track, '#e6eef5', '#b8cbd9', 0.42);
  const peakCoords: Array<[number, number, number]> = [
    [-22, 14.5, -38],
    [19, 12.6, -44],
  ];
  for (let p = 0; p < peakCoords.length; p++) {
    const [px, py, pz] = peakCoords[p];
    for (let k = 0; k < 6; k++) {
      const puff = new THREE.Mesh(track(new THREE.SphereGeometry(1.7 + k * 0.65, 18, 14)), plumeMat);
      puff.position.set(px + k * 0.85, py + k * 1.65, pz + k * 0.3);
      puff.userData = { baseX: px, baseY: py, baseZ: pz, idx: k, peakIdx: p };
      root.add(puff);
      fumarolePlumes.push(puff);
    }
  }

  // Braided subtle mineral-laden weathering streams tucked naturally into the canyon floor (Seq 02)
  const riverMeshes: THREE.Mesh[] = [];
  const riverMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x5dbcd2,
      emissive: 0x1a6982,
      emissiveIntensity: 0.24,
      roughness: 0.12,
      metalness: 0.14,
      transparent: true,
      opacity: 0,
    }),
  );
  for (let r = 0; r < 3; r++) {
    const pts: THREE.Vector3[] = [];
    const offset = (r - 1) * 1.15;
    for (let s = 0; s <= 24; s++) {
      const u = s / 24;
      const z = lerp(-32, 4, u);
      const x = -4 + Math.sin(z * 0.11) * 4.2 + offset * (0.28 + u * 0.65) + Math.sin(u * 12 + r * 2) * 0.35;
      const y = lerp(4.4, 0.08, Math.pow(u, 0.92));
      pts.push(new THREE.Vector3(x, y, z - 10));
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    const tube = new THREE.Mesh(track(new THREE.TubeGeometry(curve, 44, r === 1 ? 0.32 : 0.16, 8, false)), riverMat);
    tube.scale.y = 0.09;
    root.add(tube);
    riverMeshes.push(tube);
  }

  // Fine subtle chemical-weathering rain streaks (thin silver streaks, visible in Seq 02)
  const rainCount = 320;
  const rainGeo = track(new THREE.CylinderGeometry(0.008, 0.008, 1.55, 4));
  const rainMat = track(
    new THREE.MeshBasicMaterial({
      color: 0xd0e6f5,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    }),
  );
  const rainSheets = new THREE.InstancedMesh(rainGeo, rainMat, rainCount);
  rainSheets.frustumCulled = false;
  const rainSeeds = new Float32Array(rainCount * 4);
  const rand = mulberry32(750002);
  for (let i = 0; i < rainCount; i++) {
    rainSeeds[i * 4] = (rand() - 0.5) * 44;
    rainSeeds[i * 4 + 1] = rand() * 24;
    rainSeeds[i * 4 + 2] = -26 + rand() * 34;
    rainSeeds[i * 4 + 3] = 0.75 + rand() * 0.55;
  }
  root.add(rainSheets);

  // Delicate tiny mineral-weathering mist motes (tiny, subtle — NO big polka dots!)
  const co2Count = 110;
  const co2Geo = track(new THREE.SphereGeometry(0.042, 8, 6));
  const co2Mat = track(
    new THREE.MeshBasicMaterial({
      color: 0xbae6fd,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  const co2DrawdownMotes = new THREE.InstancedMesh(co2Geo, co2Mat, co2Count);
  co2DrawdownMotes.frustumCulled = false;
  const co2Seeds = new Float32Array(co2Count * 4);
  for (let i = 0; i < co2Count; i++) {
    co2Seeds[i * 4] = -18 + rand() * 36;
    co2Seeds[i * 4 + 1] = 2 + rand() * 14;
    co2Seeds[i * 4 + 2] = -28 + rand() * 26;
    co2Seeds[i * 4 + 3] = rand() * Math.PI * 2;
  }
  root.add(co2DrawdownMotes);

  return {
    root,
    oceanMesh,
    oceanUniforms,
    terrainMesh,
    terrainUniforms,
    fumarolePlumes,
    rainSheets,
    rainSeeds,
    riverMeshes,
    co2DrawdownMotes,
    co2Seeds,
  };
}

// =============================================================================
// STAGE 2: PLANETARY NEOPROTEROZOIC GLOBE & ICE-ALBEDO RIG (SEQ 01, 02, 03, 04, 08)
// =============================================================================
export interface PlanetaryGlobeStage {
  root: THREE.Group;
  globeGroup: THREE.Group;
  planetMesh: THREE.Mesh;
  planetUniforms: {
    uTime: { value: number };
    uSunDir: { value: THREE.Vector3 };
    uContinentalRift: { value: number };
    uIceExtent: { value: number };
    uSlushballBelt: { value: number };
    uEdiacaranMode: { value: number };
  };
  cloudMesh: THREE.Mesh;
  cloudUniforms: {
    uTime: { value: number };
    uSunDir: { value: THREE.Vector3 };
    uCloudOpacity: { value: number };
  };
  atmoMesh: THREE.Mesh;
  starfield: THREE.Points;
  albedoDiagramGroup: THREE.Group;
  incomingRays: THREE.Mesh[];
  reflectedRays: THREE.Mesh[];
  absorbedRings: THREE.Mesh[];
}

function buildPlanetaryGlobeStage(track: SnowballTrackFn): PlanetaryGlobeStage {
  const root = new THREE.Group();
  const globeGroup = new THREE.Group();
  root.add(globeGroup);

  const planetUniforms = {
    uTime: { value: 0 },
    uSunDir: { value: new THREE.Vector3(0.76, 0.34, 0.55).normalize() },
    uContinentalRift: { value: 0 },
    uIceExtent: { value: 0.08 },
    uSlushballBelt: { value: 0 },
    uEdiacaranMode: { value: 0 },
  };

  const planetMat = track(
    new THREE.ShaderMaterial({
      uniforms: planetUniforms,
      vertexShader: `
        varying vec3 vNormalWorld;
        varying vec3 vLocalPos;
        varying vec3 vWorldPos;
        void main() {
          vLocalPos = normalize(position);
          vNormalWorld = normalize(mat3(modelMatrix) * normal);
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform vec3 uSunDir;
        uniform float uContinentalRift;
        uniform float uIceExtent;
        uniform float uSlushballBelt;
        uniform float uEdiacaranMode;
        varying vec3 vNormalWorld;
        varying vec3 vLocalPos;
        varying vec3 vWorldPos;

        float hash3(vec3 p) {
          p = fract(p * 0.3183099 + 0.1);
          p *= 17.0;
          return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
        }
        float noise3(vec3 x) {
          vec3 i = floor(x);
          vec3 f = fract(x);
          f = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(mix(hash3(i + vec3(0,0,0)), hash3(i + vec3(1,0,0)), f.x),
                mix(hash3(i + vec3(0,1,0)), hash3(i + vec3(1,1,0)), f.x), f.y),
            mix(mix(hash3(i + vec3(0,0,1)), hash3(i + vec3(1,0,1)), f.x),
                mix(hash3(i + vec3(0,1,1)), hash3(i + vec3(1,1,1)), f.x), f.y), f.z);
        }
        float fbm3(vec3 p) {
          float v = 0.0;
          float a = 0.5;
          for (int i = 0; i < 6; i++) {
            v += noise3(p) * a;
            p = p * 2.08 + vec3(1.7, -1.2, 0.9);
            a *= 0.5;
          }
          return v;
        }
        float ridged3(vec3 p) {
          float v = 0.0;
          float a = 0.5;
          for (int i = 0; i < 4; i++) {
            float n = 1.0 - abs(noise3(p) * 2.0 - 1.0);
            v += n * n * a;
            p = p * 2.15 + vec3(2.3, 1.1, -1.4);
            a *= 0.5;
          }
          return v;
        }

        // Crisp high-resolution Rodinia supercontinent cratons with sharp domain-warped coastlines & active rift seas
        float rodiniaElevation(vec3 p, float rift) {
          vec3 warp = vec3(
            fbm3(p * 3.1 + vec3(1.2, -0.5, 2.4)),
            fbm3(p * 3.1 + vec3(-2.1, 1.8, 0.7)),
            fbm3(p * 3.1 + vec3(0.4, 2.6, -1.9))
          );
          vec3 q = normalize(p + (warp - 0.5) * 0.24);
          float micro = fbm3(q * 8.5);
          float fineCoast = fbm3(q * 19.0);

          // Low-latitude Rodinia cratonic blocks (Laurentia, Siberia, Baltica, Congo, Amazonia, Australia-Antarctica)
          vec3 c1 = normalize(vec3(0.18, 0.06, 0.98) + vec3(-0.32 * rift, 0.14 * rift, 0.0));
          vec3 c2 = normalize(vec3(-0.36, -0.18, 0.91) + vec3(-0.46 * rift, -0.22 * rift, -0.16 * rift));
          vec3 c3 = normalize(vec3(0.76, -0.10, 0.64) + vec3(0.36 * rift, -0.20 * rift, -0.18 * rift));
          vec3 c4 = normalize(vec3(0.42, 0.36, 0.83) + vec3(0.28 * rift, 0.28 * rift, -0.12 * rift));
          vec3 c5 = normalize(vec3(-0.76, 0.22, 0.61) + vec3(-0.24 * rift, 0.26 * rift, -0.24 * rift));
          vec3 c6 = normalize(vec3(-0.18, -0.26, -0.94) + vec3(0.28 * rift, -0.20 * rift, 0.05 * rift));

          float d = 0.0;
          d = max(d, 0.56 - length(q - c1));
          d = max(d, 0.50 - length(q - c2));
          d = max(d, 0.52 - length(q - c3));
          d = max(d, 0.44 - length(q - c4));
          d = max(d, 0.46 - length(q - c5));
          d = max(d, 0.52 - length(q - c6));

          float field = d + (micro - 0.5) * 0.28 + (fineCoast - 0.5) * 0.10;
          // Sharp flooded tectonic rift seaway opening as uContinentalRift rises
          float riftSeam = smoothstep(0.085, 0.0, abs(q.x - 0.03 + (micro - 0.5) * 0.18)) * rift * 0.34;
          return field - riftSeam;
        }

        void main() {
          vec3 N = normalize(vNormalWorld);
          vec3 L = normalize(uSunDir);
          vec3 V = normalize(cameraPosition - vWorldPos);

          float elev = rodiniaElevation(vLocalPos, uContinentalRift);
          // Crisp coastline (not blurry!)
          float coast = smoothstep(0.005, 0.038, elev);
          float mountain = ridged3(vLocalPos * 10.5) * smoothstep(0.04, 0.28, elev);
          float detail = fbm3(vLocalPos * 12.0);
          float fine = fbm3(vLocalPos * 28.0);
          float crevasse = ridged3(vLocalPos * 16.0);

          // Barren ancient Neoproterozoic cratons: terracotta iron-oxide shields, dark basalt flood plains, pale highland ridges
          vec3 basaltPlain = vec3(0.30, 0.25, 0.23);
          vec3 terracotta = vec3(0.62, 0.42, 0.30);
          vec3 ochreHigh = vec3(0.76, 0.63, 0.48);
          vec3 landCol = mix(basaltPlain, terracotta, smoothstep(0.32, 0.68, detail));
          landCol = mix(landCol, ochreHigh, clamp(mountain * 0.95 + fine * 0.25, 0.0, 1.0));
          // Slightly warmer weathered continents in Ediacaran post-glacial finale
          vec3 ediaCol = mix(vec3(0.46, 0.39, 0.30), vec3(0.70, 0.58, 0.44), clamp(detail * 0.6 + mountain * 0.6, 0.0, 1.0));
          landCol = mix(landCol, ediaCol, uEdiacaranMode);

          // Deep sapphire Proterozoic ocean with crisp cyan continental bathymetry shelves
          vec3 abyssSea = mix(vec3(0.02, 0.11, 0.27), vec3(0.03, 0.18, 0.42), uEdiacaranMode);
          vec3 midSea = mix(vec3(0.05, 0.24, 0.46), vec3(0.07, 0.36, 0.58), uEdiacaranMode);
          vec3 shelfSea = mix(vec3(0.11, 0.44, 0.58), vec3(0.14, 0.56, 0.70), uEdiacaranMode);
          float shelfMask = smoothstep(-0.14, 0.015, elev);
          vec3 oceanCol = mix(abyssSea, midSea, smoothstep(-0.35, -0.05, elev) * 0.75 + detail * 0.18);
          oceanCol = mix(oceanCol, shelfSea, shelfMask * 0.82);

          vec3 surfaceCol = mix(oceanCol, landCol, coast);

          // Ice-sheet advance from poles toward equator with sculpted glacial fracture topology
          float absLat = abs(vLocalPos.y);
          float iceThreshold = mix(1.04, -0.14, uIceExtent);
          float iceWarp = (detail - 0.5) * 0.16 + (fine - 0.5) * 0.06;
          float iceMask = smoothstep(iceThreshold - 0.045, iceThreshold + 0.035, absLat + iceWarp);

          // Equatorial Slushball open-water belt (Seq 04 debate): unmistakable DEEP SAPPHIRE OPEN OCEAN & brash floes!
          float eqWaterZone = 1.0 - smoothstep(0.10, 0.29 + (detail - 0.5) * 0.08, absLat);
          float slushOpen = eqWaterZone * uSlushballBelt;
          float floePattern = smoothstep(0.48, 0.72, fine * 0.65 + detail * 0.35);
          float slushIceCarve = slushOpen * (1.0 - floePattern * 0.20);
          iceMask = clamp(iceMask - slushIceCarve * 0.99, 0.0, 1.0);

          // Sculpted frozen planet albedo: clean polar snow crests, subtle cobalt glacial basins & ridge relief
          vec3 iceDeep = vec3(0.56, 0.72, 0.86);
          vec3 iceMid = vec3(0.78, 0.86, 0.93);
          vec3 iceCrest = vec3(0.90, 0.94, 0.97);
          float iceRelief = clamp(crevasse * 0.55 + fine * 0.30 + coast * mountain * 0.22, 0.0, 1.0);
          vec3 iceCol = mix(iceDeep, iceMid, smoothstep(0.18, 0.62, iceRelief));
          iceCol = mix(iceCol, iceCrest, smoothstep(0.55, 0.92, iceRelief));

          // In Slushball mode, open equatorial band reveals unmistakable deep cobalt ocean + delicate white sea-ice leads!
          vec3 slushOcean = mix(vec3(0.02, 0.17, 0.40), vec3(0.08, 0.42, 0.64), floePattern * 0.55);
          slushOcean = mix(slushOcean, vec3(0.84, 0.92, 0.97), smoothstep(0.68, 0.84, fine * 0.7 + detail * 0.3) * 0.55);
          surfaceCol = mix(surfaceCol, slushOcean, slushOpen * (1.0 - coast * 0.22));
          surfaceCol = mix(surfaceCol, iceCol, iceMask);

          // Butter-smooth analytical relief shading via tangent-space directional derivative (ZERO 2x2 dFdx/dFdy pixelation!)
          vec3 sunTangent = normalize(L - N * dot(L, N) + 1e-4);
          float eps = 0.014;
          float hCenter = coast * (mountain * 0.75 + detail * 0.25) + iceMask * (crevasse * 0.32);
          vec3 pShift = normalize(vLocalPos + sunTangent * eps);
          float hShift = coast * (ridged3(pShift * 10.5) * smoothstep(0.04, 0.28, elev) * 0.75 + fbm3(pShift * 12.0) * 0.25)
                       + iceMask * (ridged3(pShift * 16.0) * 0.32);
          float reliefShade = clamp((hShift - hCenter) * 2.2, -0.22, 0.24);

          float macroNdotL = dot(N, L);
          // Crisp BBC Earth planetary terminator (bright sunlit hemisphere -> deep dramatic night shadow)
          float diffuse = smoothstep(-0.08, 0.82, macroNdotL + reliefShade) * smoothstep(-0.18, 0.18, macroNdotL);
          float twilightBand = exp(-pow((macroNdotL + 0.02) / 0.14, 2.0));

          // Sunlit ocean specular glint
          vec3 H = normalize(L + V);
          float openWaterMask = clamp((1.0 - coast) * (1.0 - iceMask) + slushOpen * (1.0 - iceMask) * 0.85, 0.0, 1.0);
          float oceanSpec = pow(max(dot(N, H), 0.0), 56.0) * openWaterMask * 0.45 * smoothstep(0.0, 0.3, macroNdotL);
          float iceSpec = pow(max(dot(N, H), 0.0), 28.0) * iceMask * 0.10 * smoothstep(0.0, 0.3, macroNdotL);

          vec3 dayLit = surfaceCol * (0.045 + diffuse * 1.06)
            + vec3(0.92, 0.56, 0.36) * twilightBand * 0.08 * (1.0 - uIceExtent * 0.5)
            + vec3(1.0, 0.97, 0.92) * (oceanSpec + iceSpec);

          // Inner atmospheric Rayleigh horizon scatter right on the sunlit planetary limb
          float limb = pow(1.0 - max(dot(N, V), 0.0), 3.4);
          vec3 atmoTint = mix(vec3(0.24, 0.58, 0.95), vec3(0.54, 0.78, 0.98), uIceExtent * 0.55);
          vec3 col = dayLit + atmoTint * limb * (0.08 + smoothstep(-0.15, 0.65, macroNdotL) * 0.62);

          gl_FragColor = vec4(col, 1.0);
        }
      `,
    }),
  );

  const planetMesh = new THREE.Mesh(track(new THREE.SphereGeometry(4.2, 96, 68)), planetMat);
  globeGroup.add(planetMesh);

  // Swirling high-resolution planetary cloud deck
  const cloudUniforms = {
    uTime: { value: 0 },
    uSunDir: { value: new THREE.Vector3(0.76, 0.34, 0.55).normalize() },
    uCloudOpacity: { value: 0.42 },
  };
  const cloudMat = track(
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: cloudUniforms,
      vertexShader: `
        varying vec3 vNormalWorld;
        varying vec3 vLocalPos;
        void main() {
          vLocalPos = normalize(position);
          vNormalWorld = normalize(mat3(modelMatrix) * normal);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform vec3 uSunDir;
        uniform float uCloudOpacity;
        varying vec3 vNormalWorld;
        varying vec3 vLocalPos;
        float hash3(vec3 p) {
          p = fract(p * 0.3183099 + 0.1);
          p *= 17.0;
          return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
        }
        float noise3(vec3 x) {
          vec3 i = floor(x);
          vec3 f = fract(x);
          f = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(mix(hash3(i + vec3(0,0,0)), hash3(i + vec3(1,0,0)), f.x),
                mix(hash3(i + vec3(0,1,0)), hash3(i + vec3(1,1,0)), f.x), f.y),
            mix(mix(hash3(i + vec3(0,0,1)), hash3(i + vec3(1,0,1)), f.x),
                mix(hash3(i + vec3(0,1,1)), hash3(i + vec3(1,1,1)), f.x), f.y), f.z);
        }
        float fbmCloud(vec3 p) {
          float v = 0.0; float a = 0.5;
          for (int i = 0; i < 5; i++) {
            v += noise3(p) * a;
            p = p * 2.12 + vec3(1.3, -0.9, 1.7);
            a *= 0.5;
          }
          return v;
        }
        void main() {
          // Domain-warped trade-wind & cyclone cloud bands
          vec3 p = vLocalPos * vec3(3.4, 6.4, 3.4) + vec3(uTime * 0.025, 0.0, -uTime * 0.015);
          float swirl = fbmCloud(p * 0.75);
          float c = fbmCloud(p + vec3(swirl * 1.4, -swirl * 0.6, swirl * 1.1));
          float alpha = smoothstep(0.49, 0.76, c) * uCloudOpacity;
          float lit = smoothstep(-0.14, 0.68, dot(normalize(vNormalWorld), normalize(uSunDir)));
          gl_FragColor = vec4(vec3(0.92, 0.95, 0.98) * (0.08 + lit * 0.92), alpha);
        }
      `,
    }),
  );
  const cloudMesh = new THREE.Mesh(track(new THREE.SphereGeometry(4.255, 72, 54)), cloudMat);
  globeGroup.add(cloudMesh);

  // Seamless Rayleigh outer atmosphere glow (fades to ZERO at outer mesh edge — NO plastic ring!)
  const atmoMat = track(
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.BackSide,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uSunDir: planetUniforms.uSunDir,
      },
      vertexShader: `
        varying vec3 vNormalWorld;
        varying vec3 vWorldPos;
        void main() {
          vNormalWorld = normalize(mat3(modelMatrix) * normal);
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 uSunDir;
        varying vec3 vNormalWorld;
        varying vec3 vWorldPos;
        void main() {
          vec3 N = normalize(vNormalWorld);
          vec3 V = normalize(cameraPosition - vWorldPos);
          // BackSide sphere: dot(N, -V) is 0.0 at outer edge and ~0.42 right behind planet horizon!
          float viewDot = clamp(dot(N, -V), 0.0, 1.0);
          float halo = pow(viewDot, 3.6) * 1.85;
          float sunSide = smoothstep(-0.28, 0.68, dot(N, normalize(uSunDir)));
          gl_FragColor = vec4(0.32, 0.68, 1.0, clamp(halo * (0.14 + sunSide * 0.86), 0.0, 0.85));
        }
      `,
    }),
  );
  const atmoMesh = new THREE.Mesh(track(new THREE.SphereGeometry(4.64, 64, 48)), atmoMat);
  globeGroup.add(atmoMesh);

  // Crisp starry cosmic background
  const starCount = 1500;
  const starPos = new Float32Array(starCount * 3);
  const starCols = new Float32Array(starCount * 3);
  const rand = mulberry32(717001);
  for (let i = 0; i < starCount; i++) {
    const theta = rand() * Math.PI * 2;
    const phi = Math.acos(2 * rand() - 1);
    const r = 75 + rand() * 55;
    starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    starPos[i * 3 + 1] = r * Math.cos(phi);
    starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    const tint = rand();
    starCols[i * 3] = tint < 0.25 ? 0.85 : 1.0;
    starCols[i * 3 + 1] = tint < 0.25 ? 0.9 : 0.96;
    starCols[i * 3 + 2] = tint > 0.75 ? 0.82 : 1.0;
  }
  const starGeo = track(new THREE.BufferGeometry());
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  starGeo.setAttribute('color', new THREE.BufferAttribute(starCols, 3));
  const starMat = track(
    new THREE.PointsMaterial({
      size: 0.36,
      vertexColors: true,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
    }),
  );
  const starfield = new THREE.Points(starGeo, starMat);
  root.add(starfield);

  // Physical 3D Ice-Albedo Feedback Visualization Rig (Seq 03 Beat 2 — glowing photon pulse beams!)
  const albedoDiagramGroup = new THREE.Group();
  albedoDiagramGroup.visible = false;
  root.add(albedoDiagramGroup);

  const incomingRays: THREE.Mesh[] = [];
  const reflectedRays: THREE.Mesh[] = [];
  const absorbedRings: THREE.Mesh[] = [];

  const latAngles = [0.78, 0.44, 0.02, -0.44, -0.78];
  for (let i = 0; i < latAngles.length; i++) {
    const lat = latAngles[i];
    const hitPoint = new THREE.Vector3(Math.cos(lat) * 4.24, Math.sin(lat) * 4.24, 0.55);
    const startPoint = hitPoint.clone().add(new THREE.Vector3(4.6, 0.55, 0.35));
    const inCurve = new THREE.LineCurve3(startPoint, hitPoint);
    const inMat = createSolarBeamMaterial(track, '#fde047', 0.85, 5.5);
    const inTube = new THREE.Mesh(track(new THREE.TubeGeometry(inCurve, 24, 0.068, 10, false)), inMat);
    inTube.userData = { lat, idx: i };
    albedoDiagramGroup.add(inTube);
    incomingRays.push(inTube);

    const normal = hitPoint.clone().normalize();
    const inDir = hitPoint.clone().sub(startPoint).normalize();
    const reflDir = inDir.clone().reflect(normal).normalize();
    const reflEnd = hitPoint.clone().add(reflDir.multiplyScalar(4.4));
    const outCurve = new THREE.LineCurve3(hitPoint, reflEnd);
    const outMat = createSolarBeamMaterial(track, '#bae6fd', 0.92, 6.2);
    const outTube = new THREE.Mesh(track(new THREE.TubeGeometry(outCurve, 24, 0.075, 10, false)), outMat);
    outTube.userData = { lat, idx: i };
    albedoDiagramGroup.add(outTube);
    reflectedRays.push(outTube);

    const ringMat = track(
      new THREE.MeshBasicMaterial({
        color: 0xf97316,
        transparent: true,
        opacity: 0.72,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    const ring = new THREE.Mesh(track(new THREE.RingGeometry(0.16, 0.36, 28)), ringMat);
    ring.position.copy(hitPoint);
    ring.lookAt(hitPoint.clone().multiplyScalar(2));
    ring.userData = { lat, idx: i };
    albedoDiagramGroup.add(ring);
    absorbedRings.push(ring);
  }

  return {
    root,
    globeGroup,
    planetMesh,
    planetUniforms,
    cloudMesh,
    cloudUniforms,
    atmoMesh,
    starfield,
    albedoDiagramGroup,
    incomingRays,
    reflectedRays,
    absorbedRings,
  };
}

// =============================================================================
// STAGE 3: ADVANCING GLACIERS, FROZEN COAST & CRYOGENIAN VOLCANOES (SEQ 03, 04, 06)
// =============================================================================
export interface GlacierWorldStage {
  root: THREE.Group;
  glacierValleyMesh: THREE.Mesh;
  advancingGlacierTongue: THREE.Group;
  seaIcePlane: THREE.Mesh;
  seaIceUniforms: {
    uTime: { value: number };
    uMeltLeads: { value: number };
  };
  snowParticles: THREE.InstancedMesh;
  snowSeeds: Float32Array;
  volcanoGroup: THREE.Group;
  volcanoPlumes: THREE.Mesh[];
  lavaGlows: THREE.PointLight[];
  co2GreenhouseMolecules: THREE.InstancedMesh;
  co2MoleculeSeeds: Float32Array;
  greenhouseShell: THREE.Mesh;
}

function buildGlacierWorldStage(
  track: SnowballTrackFn,
  iceTex: THREE.CanvasTexture | null,
  rockTex: THREE.CanvasTexture | null,
): GlacierWorldStage {
  const root = new THREE.Group();

  // Frozen glacial valley & jagged nunatak peaks extending cleanly to the horizon
  const valleyGeo = track(new THREE.PlaneGeometry(190, 160, 140, 120));
  valleyGeo.rotateX(-Math.PI / 2);
  const pos = valleyGeo.attributes.position as THREE.BufferAttribute;
  const cols = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    // Sweeping U-shaped glacial fjord down the center
    const fjordHalfW = 14 + smoothstep(-45, 32, z) * 12;
    const wallMask = smoothstep(fjordHalfW * 0.55, fjordHalfW + 22, Math.abs(x));
    const ridge = fbm2D(x * 0.05 + 6, z * 0.05 - 2, 5);
    const sharp = Math.pow(1.0 - Math.abs(fbm2D(x * 0.10 - 3, z * 0.10 + 8, 4) * 2.0 - 1.0), 1.6);
    const headwall = smoothstep(-10, -52, z) * 14.5;
    const y = wallMask * (5.8 + ridge * 17.5 + sharp * 8.5) + headwall * (0.45 + ridge * 0.65) - (1 - wallMask) * 0.8;
    pos.setY(i, y);

    // Steep rock crags stay dark slate basalt; gentler slopes wear sculpted cobalt-shadowed glacier ice
    const rockiness = smoothstep(0.42, 0.78, sharp) * smoothstep(5, 16, y);
    const r = lerp(0.76, 0.25, rockiness);
    const g = lerp(0.84, 0.29, rockiness);
    const b = lerp(0.91, 0.35, rockiness);
    cols[i * 3] = r;
    cols[i * 3 + 1] = g;
    cols[i * 3 + 2] = b;
  }
  valleyGeo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  valleyGeo.computeVertexNormals();

  const glacierValleyMesh = new THREE.Mesh(
    valleyGeo,
    track(
      new THREE.MeshStandardMaterial({
        map: iceTex ?? undefined,
        bumpMap: iceTex ?? undefined,
        bumpScale: 0.25,
        vertexColors: true,
        roughness: 0.44,
        metalness: 0.04,
      }),
    ),
  );
  glacierValleyMesh.position.set(0, -0.3, -12);
  root.add(glacierValleyMesh);

  // Sculpted advancing glacier front with wide valley-spanning jagged crystalline cliff ledges
  const advancingGlacierTongue = new THREE.Group();
  const tongueGeo = track(new THREE.BoxGeometry(58, 6.2, 54, 56, 12, 48));
  const tPos = tongueGeo.attributes.position as THREE.BufferAttribute;
  const tCols = new Float32Array(tPos.count * 3);
  for (let i = 0; i < tPos.count; i++) {
    const x = tPos.getX(i);
    const y = tPos.getY(i);
    const z = tPos.getZ(i);
    const n = fbm2D(x * 0.20 + 5, z * 0.16, 4);
    const sharp = 1.0 - Math.abs(fbm2D(x * 0.34 - 2, z * 0.28 + 3, 3) * 2.0 - 1.0);
    const crev = Math.sin(z * 0.72 + Math.sin(x * 0.26) * 2.4);
    // Taper glacier sides smoothly into the flanking fjord mountain walls so NO side cut-off ever shows!
    const sideTaper = smoothstep(29, 20, Math.abs(x));
    let ny = y;
    let nz = z;
    if (y > 1.2) {
      ny = y + (n * 2.4 + sharp * 1.4 - (crev > 0.74 ? 1.8 : 0)) * sideTaper + smoothstep(18, -26, z) * 4.4;
    }
    if (z > 22) {
      // Dramatic fractured calving glacier cliff face with jagged overhangs & vertical ribs
      const facet = Math.sin(x * 0.48) * 2.2 + Math.cos(x * 1.15 + y * 0.4) * 1.15 + (sharp - 0.5) * 2.4;
      nz = z + facet * sideTaper;
    }
    tPos.setY(i, ny);
    tPos.setZ(i, nz);

    // Bright frost-snow cornice on top transitioning to translucent sapphire-cobalt glacial ice on vertical calving face
    const topMask = smoothstep(1.6, 3.6, ny);
    const faceBlue = smoothstep(20, 26, nz) * (1.0 - topMask * 0.75);
    const crevShadow = crev > 0.65 ? 0.25 : 0.0;
    const r = lerp(0.84, 0.34, clamp(faceBlue * 0.72 + crevShadow, 0, 1));
    const g = lerp(0.90, 0.62, clamp(faceBlue * 0.68 + crevShadow, 0, 1));
    const b = lerp(0.95, 0.84, clamp(faceBlue * 0.45 + crevShadow, 0, 1));
    tCols[i * 3] = r;
    tCols[i * 3 + 1] = g;
    tCols[i * 3 + 2] = b;
  }
  tongueGeo.setAttribute('color', new THREE.BufferAttribute(tCols, 3));
  tongueGeo.computeVertexNormals();
  const iceCliffMat = track(
    new THREE.MeshStandardMaterial({
      map: iceTex ?? undefined,
      bumpMap: iceTex ?? undefined,
      bumpScale: 0.32,
      vertexColors: true,
      roughness: 0.30,
      metalness: 0.06,
    }),
  );
  const tongueMesh = new THREE.Mesh(tongueGeo, iceCliffMat);
  tongueMesh.position.set(0, 2.2, -23);
  advancingGlacierTongue.add(tongueMesh);

  // Fractured angular calving icebergs & pressure-ridge slabs along the base of the glacier cliff
  const rand = mulberry32(717003);
  const bergMat = track(
    new THREE.MeshStandardMaterial({
      map: iceTex ?? undefined,
      color: 0xb9dff2,
      roughness: 0.28,
      metalness: 0.06,
    }),
  );
  for (let s = 0; s < 14; s++) {
    const sx = -13.5 + (s / 13) * 27 + (rand() - 0.5) * 1.4;
    const bw = 1.6 + rand() * 2.2;
    const bh = 1.4 + rand() * 2.6;
    const bd = 1.5 + rand() * 2.2;
    const bGeo = track(new THREE.BoxGeometry(bw, bh, bd, 4, 4, 4));
    const bp = bGeo.attributes.position as THREE.BufferAttribute;
    for (let vi = 0; vi < bp.count; vi++) {
      const vx = bp.getX(vi);
      const vy = bp.getY(vi);
      const vz = bp.getZ(vi);
      const jitter = (fbm2D(vx * 1.2 + s * 3, vz * 1.2 + vy, 2) - 0.5) * 0.65;
      bp.setXYZ(vi, vx + jitter, vy + (vy > 0 ? jitter * 0.8 : 0), vz + jitter);
    }
    bGeo.computeVertexNormals();
    const berg = new THREE.Mesh(bGeo, bergMat);
    berg.position.set(sx, bh * 0.32, 4.5 + Math.sin(sx * 0.32) * 2.4 + rand() * 2.8);
    berg.rotation.set((rand() - 0.5) * 0.24, rand() * Math.PI, (rand() - 0.5) * 0.22);
    advancingGlacierTongue.add(berg);
  }
  root.add(advancingGlacierTongue);

  // Thick pressure-ridged sea ice that opens jagged dark ocean melt leads in Seq 06
  const seaIceUniforms = {
    uTime: { value: 0 },
    uMeltLeads: { value: 0 },
  };
  const seaIceMat = track(
    new THREE.ShaderMaterial({
      uniforms: seaIceUniforms,
      vertexShader: `
        varying vec3 vWorldPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform float uMeltLeads;
        varying vec3 vWorldPos;
        float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123); }
        float noise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          vec2 u = f * f * (3.0 - 2.0 * f);
          return mix(mix(hash(i), hash(i + vec2(1,0)), u.x), mix(hash(i + vec2(0,1)), hash(i + vec2(1,1)), u.x), u.y);
        }
        float fbm(vec2 p) {
          float v = 0.0; float a = 0.5;
          for (int i = 0; i < 5; i++) { v += noise(p) * a; p *= 2.05; a *= 0.5; }
          return v;
        }
        void main() {
          vec2 p = vWorldPos.xz * 0.075;
          float ridge = fbm(p);
          float detail = fbm(p * 2.8 + vec2(1.4, -2.1));
          float crack = abs(fbm(p * 1.65 + vec2(3.1, -2.4)) - 0.5);
          // Sculpted polar sea ice with blue pressure ridges and fine sastrugi texture
          vec3 iceCol = mix(vec3(0.58, 0.74, 0.86), vec3(0.84, 0.90, 0.95), smoothstep(0.24, 0.78, ridge * 0.7 + detail * 0.3));
          iceCol = mix(vec3(0.32, 0.56, 0.76), iceCol, smoothstep(0.012, 0.07, crack));

          // Expanding jagged dark-sapphire ocean meltwater leads during Seq 06 warming (organic FBM waves — ZERO polka dots!)
          float leadWidth = uMeltLeads * 0.14;
          float leadMask = smoothstep(leadWidth, leadWidth - 0.022, crack) * smoothstep(0.02, 0.18, uMeltLeads);
          float edgeFoam = smoothstep(leadWidth + 0.024, leadWidth, crack) * (1.0 - leadMask) * smoothstep(0.05, 0.25, uMeltLeads);
          float waveFbm = fbm(vWorldPos.xz * 0.28 + vec2(uTime * 0.32, -uTime * 0.22));
          float glint = smoothstep(0.62, 0.88, fbm(vWorldPos.xz * 0.72 - vec2(uTime * 0.45, uTime * 0.30))) * 0.08;
          vec3 darkSea = mix(vec3(0.02, 0.12, 0.25), vec3(0.06, 0.26, 0.42), waveFbm) + vec3(0.28, 0.48, 0.62) * glint;
          vec3 col = mix(iceCol, vec3(0.80, 0.91, 0.97), edgeFoam * 0.72);
          col = mix(col, darkSea, leadMask);

          float distFog = smoothstep(38.0, 140.0, length(cameraPosition - vWorldPos));
          col = mix(col, vec3(0.62, 0.75, 0.86), distFog * 0.86);
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    }),
  );
  const seaIceGeo = track(new THREE.PlaneGeometry(280, 260, 4, 4));
  seaIceGeo.rotateX(-Math.PI / 2);
  const seaIcePlane = new THREE.Mesh(seaIceGeo, seaIceMat);
  seaIcePlane.position.y = 0.02;
  root.add(seaIcePlane);

  // Fine polar spindrift snow particles (delicate small crystals)
  const snowCount = 360;
  const snowGeo = track(new THREE.OctahedronGeometry(0.048, 0));
  const snowMat = track(
    new THREE.MeshBasicMaterial({
      color: 0xeaf3fc,
      transparent: true,
      opacity: 0.64,
      depthWrite: false,
    }),
  );
  const snowParticles = new THREE.InstancedMesh(snowGeo, snowMat, snowCount);
  snowParticles.frustumCulled = false;
  const snowSeeds = new Float32Array(snowCount * 4);
  for (let i = 0; i < snowCount; i++) {
    snowSeeds[i * 4] = (rand() - 0.5) * 46;
    snowSeeds[i * 4 + 1] = 0.5 + rand() * 19;
    snowSeeds[i * 4 + 2] = -24 + rand() * 44;
    snowSeeds[i * 4 + 3] = 0.5 + rand() * 0.9;
  }
  root.add(snowParticles);

  // Subaerial Cryogenian Stratovolcanoes piercing the ice sheet + turbulent volcanic CO2 plumes (Seq 06)
  const volcanoGroup = new THREE.Group();
  volcanoGroup.visible = false;
  root.add(volcanoGroup);

  const basaltMat = track(
    new THREE.MeshStandardMaterial({
      map: rockTex ?? undefined,
      bumpMap: rockTex ?? undefined,
      bumpScale: 0.45,
      vertexColors: true,
      roughness: 0.88,
      metalness: 0.08,
    }),
  );
  const lavaMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xff6b2b,
      emissive: 0xff4500,
      emissiveIntensity: 1.65,
      roughness: 0.45,
    }),
  );

  const volcanoDefs = [
    { x: -13.5, z: -28, r: 15.0, h: 15.8 },
    { x: 14.5, z: -34, r: 13.0, h: 13.2 },
    { x: 0.5, z: -42, r: 17.5, h: 18.4 },
  ];
  const volcanoPlumes: THREE.Mesh[] = [];
  const lavaGlows: THREE.PointLight[] = [];
  // Turbulent soft FBM volcanic ash & warm CO2 plume shaders (ZERO soap-bubble edges!)
  const ashPlumeMat = createSoftPlumeMaterial(track, '#4b535e', '#7c8591', 0.56);
  const co2PlumeMat = createSoftPlumeMaterial(track, '#c78c52', '#e8be8c', 0.30);

  volcanoDefs.forEach((vd, vIdx) => {
    const coneGeo = track(new THREE.CylinderGeometry(vd.r * 0.12, vd.r, vd.h, 44, 24, false));
    const cPos = coneGeo.attributes.position as THREE.BufferAttribute;
    const cCols = new Float32Array(cPos.count * 3);
    for (let i = 0; i < cPos.count; i++) {
      const px = cPos.getX(i);
      const py = cPos.getY(i);
      const pz = cPos.getZ(i);
      const angle = Math.atan2(pz, px);
      const normH = clamp((py + vd.h * 0.5) / vd.h, 0, 1);
      // Deep radial volcanic gullies & craggy eroded flanks (real stratovolcano silhouette, NOT toy cone!)
      const gully = Math.sin(angle * 7 + vIdx * 1.9) * 0.12 + Math.cos(angle * 13 - normH * 3.0) * 0.06;
      const crag = fbm2D(Math.cos(angle) * 3.2 + vIdx * 5, py * 0.28 + Math.sin(angle) * 3.2, 4);
      const flare = 1.0 + Math.pow(1.0 - normH, 2.2) * 0.35;
      const radMult = (0.82 + crag * 0.36 + gully) * flare;
      cPos.setX(i, px * radMult);
      cPos.setZ(i, pz * radMult);

      // Glacial snow streaks clinging to lower/mid gullies + dark weathered basalt ridges + warm scorched summit
      const snowStreak = smoothstep(0.54, 0.78, crag - gully * 1.2) * (1.0 - smoothstep(0.52, 0.85, normH));
      const summitAsh = smoothstep(0.76, 1.0, normH);
      let r = lerp(0.26, 0.36, crag);
      let g = lerp(0.25, 0.32, crag);
      let b = lerp(0.27, 0.34, crag);
      r = lerp(r, 0.78, snowStreak * 0.85);
      g = lerp(g, 0.85, snowStreak * 0.85);
      b = lerp(b, 0.91, snowStreak * 0.85);
      r = lerp(r, 0.42, summitAsh * 0.45);
      cCols[i * 3] = r;
      cCols[i * 3 + 1] = g;
      cCols[i * 3 + 2] = b;
    }
    coneGeo.setAttribute('color', new THREE.BufferAttribute(cCols, 3));
    coneGeo.computeVertexNormals();
    const cone = new THREE.Mesh(coneGeo, basaltMat);
    cone.position.set(vd.x, vd.h * 0.5 - 0.8, vd.z);
    volcanoGroup.add(cone);

    // Recessed glowing volcanic caldera vent
    const vent = new THREE.Mesh(track(new THREE.CylinderGeometry(vd.r * 0.10, vd.r * 0.06, 0.45, 16)), lavaMat);
    vent.position.set(vd.x, vd.h - 0.85, vd.z);
    volcanoGroup.add(vent);

    const light = new THREE.PointLight(0xff7838, 5.2, 26);
    light.position.set(vd.x, vd.h + 1.0, vd.z);
    volcanoGroup.add(light);
    lavaGlows.push(light);

    // Soft turbulent ash & rising greenhouse gas plumes
    for (let k = 0; k < 9; k++) {
      const mat = k < 4 ? ashPlumeMat : co2PlumeMat;
      const puff = new THREE.Mesh(track(new THREE.SphereGeometry(1.5 + k * 0.85, 18, 14)), mat);
      puff.userData = { baseX: vd.x, baseY: vd.h - 0.4, baseZ: vd.z, idx: k, vIdx };
      volcanoGroup.add(puff);
      volcanoPlumes.push(puff);
    }
  });

  // Delicate tiny atmospheric greenhouse shimmer particles high in the stratosphere (NO giant yellow polka dots!)
  const co2MolCount = 120;
  const co2MolGeo = track(new THREE.SphereGeometry(0.055, 8, 6));
  const co2MolMat = track(
    new THREE.MeshBasicMaterial({
      color: 0xfde68a,
      transparent: true,
      opacity: 0.35,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  const co2GreenhouseMolecules = new THREE.InstancedMesh(co2MolGeo, co2MolMat, co2MolCount);
  co2GreenhouseMolecules.frustumCulled = false;
  const co2MoleculeSeeds = new Float32Array(co2MolCount * 4);
  for (let i = 0; i < co2MolCount; i++) {
    co2MoleculeSeeds[i * 4] = (rand() - 0.5) * 58;
    co2MoleculeSeeds[i * 4 + 1] = 14 + rand() * 11;
    co2MoleculeSeeds[i * 4 + 2] = -42 + rand() * 34;
    co2MoleculeSeeds[i * 4 + 3] = rand() * Math.PI * 2;
  }
  volcanoGroup.add(co2GreenhouseMolecules);

  const greenhouseShell = new THREE.Mesh(
    track(new THREE.PlaneGeometry(130, 90)),
    track(
      new THREE.MeshBasicMaterial({
        color: 0xd97706,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    ),
  );
  greenhouseShell.rotation.x = Math.PI / 2;
  greenhouseShell.position.set(0, 22.5, -20);
  volcanoGroup.add(greenhouseShell);

  return {
    root,
    glacierValleyMesh,
    advancingGlacierTongue,
    seaIcePlane,
    seaIceUniforms,
    snowParticles,
    snowSeeds,
    volcanoGroup,
    volcanoPlumes,
    lavaGlows,
    co2GreenhouseMolecules,
    co2MoleculeSeeds,
    greenhouseShell,
  };
}

// =============================================================================
// STAGE 4: SUBGLACIAL MICROBIAL REFUGES & HYDROTHERMAL VENTS (SEQ 05)
// =============================================================================
export interface SubglacialRefugeStage {
  root: THREE.Group;
  iceCeiling: THREE.Mesh;
  sunbeams: THREE.Mesh[];
  microbeSwarm: THREE.InstancedMesh;
  microbeSeeds: Float32Array;
  microbialMatsGroup: THREE.Group;
  ventPlumes: THREE.InstancedMesh;
  ventPlumeSeeds: Float32Array;
  ventGlows: THREE.PointLight[];
}

function buildSubglacialRefugeStage(
  track: SnowballTrackFn,
  matTex: THREE.CanvasTexture | null,
  rockTex: THREE.CanvasTexture | null,
): SubglacialRefugeStage {
  const root = new THREE.Group();

  // Glowing translucent fractured sea-ice canopy visibly arching overhead (y = +6.2)
  const ceilGeo = track(new THREE.PlaneGeometry(82, 82, 56, 56));
  ceilGeo.rotateX(Math.PI / 2);
  const cPos = ceilGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < cPos.count; i++) {
    const x = cPos.getX(i);
    const z = cPos.getZ(i);
    const n = fbm2D(x * 0.14 + 3, z * 0.14 - 2, 4);
    const lead = Math.exp(-Math.pow((x + Math.sin(z * 0.15) * 2.0) / 4.2, 2));
    cPos.setY(i, -n * 2.0 + lead * 1.4);
  }
  ceilGeo.computeVertexNormals();
  const iceCeilingMat = track(
    new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      uniforms: {
        uTime: { value: 0 },
      },
      vertexShader: `
        varying vec3 vWorldPos;
        varying vec3 vNormalWorld;
        void main() {
          vNormalWorld = normalize(mat3(modelMatrix) * normal);
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        varying vec3 vWorldPos;
        varying vec3 vNormalWorld;
        float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123); }
        float noise(vec2 p) {
          vec2 i = floor(p); vec2 f = fract(p);
          vec2 u = f * f * (3.0 - 2.0 * f);
          return mix(mix(hash(i), hash(i + vec2(1,0)), u.x), mix(hash(i + vec2(0,1)), hash(i + vec2(1,1)), u.x), u.y);
        }
        void main() {
          float lead = exp(-pow((vWorldPos.x + sin(vWorldPos.z * 0.15) * 2.0) / 4.8, 2.0));
          float n = noise(vWorldPos.xz * 0.45) * 0.65 + noise(vWorldPos.xz * 1.3 + uTime * 0.15) * 0.35;
          vec3 thickIce = vec3(0.05, 0.28, 0.44);
          vec3 thinIce = vec3(0.45, 0.88, 0.96);
          vec3 col = mix(thickIce, thinIce, clamp(lead * 0.85 + n * 0.25, 0.0, 1.0));
          float dist = smoothstep(14.0, 48.0, length(cameraPosition - vWorldPos));
          col = mix(col, vec3(0.02, 0.17, 0.25), dist * 0.88);
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    }),
  );
  const iceCeiling = new THREE.Mesh(ceilGeo, iceCeilingMat);
  iceCeiling.position.set(0, 6.2, 0);
  root.add(iceCeiling);

  // Silky volumetric shader god-rays streaming down from the thin-ice cracks (ZERO hard edges!)
  const sunbeams: THREE.Mesh[] = [];
  for (let b = 0; b < 6; b++) {
    const beamMat = createVolumetricRayMaterial(track, '#7ce8f8', 0.22);
    const beam = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.75 + b * 0.12, 2.6 + b * 0.3, 12.5, 24, 1, true)),
      beamMat,
    );
    beam.position.set(-3.0 + b * 1.25, 0.4, -3.5 + (b % 3) * 2.2);
    beam.rotation.z = -0.14 + (b % 2) * 0.05;
    root.add(beam);
    sunbeams.push(beam);
  }

  // Upper sunlit rocky shelf hosting photosynthetic cyanobacterial microbial mats (NO animals!)
  const microbialMatsGroup = new THREE.Group();
  const shelfGeo = track(new THREE.CylinderGeometry(8.8, 11.2, 2.6, 40, 6));
  const sPos = shelfGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < sPos.count; i++) {
    const sx = sPos.getX(i);
    const sy = sPos.getY(i);
    const sz = sPos.getZ(i);
    if (sy > 0.5) {
      sPos.setY(i, sy + fbm2D(sx * 0.35, sz * 0.35, 3) * 0.65);
    }
  }
  shelfGeo.computeVertexNormals();
  const shelfMat = track(
    new THREE.MeshStandardMaterial({
      map: matTex ?? undefined,
      bumpMap: matTex ?? undefined,
      bumpScale: 0.28,
      color: 0x557552,
      roughness: 0.82,
      metalness: 0.04,
    }),
  );
  const shelf = new THREE.Mesh(shelfGeo, shelfMat);
  shelf.position.set(0, -1.6, -2.5);
  microbialMatsGroup.add(shelf);

  // Textured stromatolitic cyanobacterial mat mounds with subtle caustic rim sheen
  const rand = mulberry32(680005);
  const domeMat = track(
    new THREE.MeshStandardMaterial({
      map: matTex ?? undefined,
      bumpMap: matTex ?? undefined,
      bumpScale: 0.24,
      color: 0x6b945c,
      emissive: 0x163828,
      emissiveIntensity: 0.24,
      roughness: 0.68,
    }),
  );
  for (let d = 0; d < 28; d++) {
    const a = rand() * Math.PI * 2;
    const r = 0.7 + rand() * 6.4;
    const rad = 0.34 + rand() * 0.62;
    const dGeo = track(new THREE.SphereGeometry(rad, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.62));
    const dome = new THREE.Mesh(dGeo, domeMat);
    dome.scale.set(1, 0.45 + rand() * 0.4, 1);
    dome.position.set(Math.cos(a) * r, -0.32, -2.5 + Math.sin(a) * r);
    microbialMatsGroup.add(dome);
  }
  root.add(microbialMatsGroup);

  // Delicate translucent glowing single-celled algae & cyanobacteria (Fresnel cell membrane — NOT matte billiard balls!)
  const microbeCount = 340;
  const microbeGeo = track(new THREE.SphereGeometry(0.052, 12, 10));
  const microbeMat = track(
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uCoreColor: { value: new THREE.Color('#34d399') },
        uRimColor: { value: new THREE.Color('#a7f3d0') },
      },
      vertexShader: `
        varying vec3 vNormalWorld;
        varying vec3 vWorldPos;
        void main() {
          #ifdef USE_INSTANCING
            vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.0);
            vNormalWorld = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal);
          #else
            vec4 wp = modelMatrix * vec4(position, 1.0);
            vNormalWorld = normalize(mat3(modelMatrix) * normal);
          #endif
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 uCoreColor;
        uniform vec3 uRimColor;
        varying vec3 vNormalWorld;
        varying vec3 vWorldPos;
        void main() {
          vec3 N = normalize(vNormalWorld);
          vec3 V = normalize(cameraPosition - vWorldPos);
          float ndotv = clamp(abs(dot(N, V)), 0.0, 1.0);
          // Translucent microscopic membrane: soft glowing edge + subtle chlorophyll nucleus!
          float membrane = pow(1.0 - ndotv, 1.8) * 0.85;
          float nucleus = pow(ndotv, 4.5) * 0.65;
          vec3 col = uRimColor * membrane + uCoreColor * nucleus;
          float alpha = clamp((membrane + nucleus) * 0.72, 0.0, 0.85);
          gl_FragColor = vec4(col, alpha);
        }
      `,
    }),
  );
  const microbeSwarm = new THREE.InstancedMesh(microbeGeo, microbeMat, microbeCount);
  microbeSwarm.frustumCulled = false;
  const microbeSeeds = new Float32Array(microbeCount * 4);
  for (let i = 0; i < microbeCount; i++) {
    microbeSeeds[i * 4] = (rand() - 0.5) * 16;
    microbeSeeds[i * 4 + 1] = -2.0 + rand() * 7.5;
    microbeSeeds[i * 4 + 2] = -9 + rand() * 14;
    microbeSeeds[i * 4 + 3] = rand() * Math.PI * 2;
  }
  root.add(microbeSwarm);

  // Deep Abyssal Hydrothermal Vent Sanctuary (y = -11.5)
  const abyssGeo = track(new THREE.PlaneGeometry(76, 76, 56, 56));
  abyssGeo.rotateX(-Math.PI / 2);
  const aPos = abyssGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < aPos.count; i++) {
    const x = aPos.getX(i);
    const z = aPos.getZ(i);
    aPos.setY(i, fbm2D(x * 0.14 + 7, z * 0.14 - 4, 4) * 3.1);
  }
  abyssGeo.computeVertexNormals();
  const abyssFloor = new THREE.Mesh(
    abyssGeo,
    track(
      new THREE.MeshStandardMaterial({
        map: rockTex ?? undefined,
        bumpMap: rockTex ?? undefined,
        bumpScale: 0.35,
        color: 0x5c6c7d,
        roughness: 0.88,
        metalness: 0.12,
      }),
    ),
  );
  abyssFloor.position.set(0, -13.2, -3);
  root.add(abyssFloor);

  // 4 craggy multi-tiered mineral black-smoker chimneys clearly illuminated by warm hydrothermal glow + ROV rim light!
  const ventDefs = [
    { x: -3.2, z: -4.2, h: 4.9, r: 0.86 },
    { x: 0.4, z: -5.4, h: 6.0, r: 1.02 },
    { x: 3.5, z: -3.8, h: 4.4, r: 0.78 },
    { x: -0.9, z: -1.9, h: 3.4, r: 0.68 },
  ];
  const chimneyMat = track(
    new THREE.MeshStandardMaterial({
      map: rockTex ?? undefined,
      bumpMap: rockTex ?? undefined,
      bumpScale: 0.48,
      color: 0xa49484,
      emissive: 0x241710,
      emissiveIntensity: 0.42,
      roughness: 0.84,
      metalness: 0.24,
    }),
  );
  const biofilmMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xf2e2b8,
      emissive: 0x8f7238,
      emissiveIntensity: 0.45,
      roughness: 0.70,
    }),
  );
  const ventOrificeMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xff7b2e,
      emissive: 0xd9480f,
      emissiveIntensity: 1.15,
      roughness: 0.45,
    }),
  );
  const ventGlows: THREE.PointLight[] = [];

  for (let vi = 0; vi < ventDefs.length; vi++) {
    const vd = ventDefs[vi];
    const chGroup = new THREE.Group();
    chGroup.position.set(vd.x, -12.2, vd.z);

    // Craggy displaced sulfide chimney tower with mineral flanges
    const profile = [
      new THREE.Vector2(vd.r * 1.6, 0),
      new THREE.Vector2(vd.r * 1.18, vd.h * 0.24),
      new THREE.Vector2(vd.r * 0.88, vd.h * 0.48),
      new THREE.Vector2(vd.r * 1.12, vd.h * 0.58), // protruding sulfide flange
      new THREE.Vector2(vd.r * 0.74, vd.h * 0.76),
      new THREE.Vector2(vd.r * 0.84, vd.h * 0.84), // upper mineral flange
      new THREE.Vector2(vd.r * 0.44, vd.h),
    ];
    const shaftGeo = track(new THREE.LatheGeometry(profile, 20));
    const sp = shaftGeo.attributes.position as THREE.BufferAttribute;
    for (let k = 0; k < sp.count; k++) {
      const px = sp.getX(k);
      const py = sp.getY(k);
      const pz = sp.getZ(k);
      const j = 0.84 + fbm2D(px * 2.2 + vi * 7, py * 1.8 + pz * 2.2, 3) * 0.34;
      sp.setX(k, px * j);
      sp.setZ(k, pz * j);
    }
    shaftGeo.computeVertexNormals();
    const shaft = new THREE.Mesh(shaftGeo, chimneyMat);
    chGroup.add(shaft);

    // Encrusted pale chemosynthetic microbial biofilm mats hugging the flanges
    const collar = new THREE.Mesh(track(new THREE.TorusGeometry(vd.r * 0.92, 0.14, 8, 18)), biofilmMat);
    collar.rotation.x = Math.PI / 2;
    collar.position.y = vd.h * 0.57;
    chGroup.add(collar);

    // Recessed glowing vent mouth (subtly tucked inside the summit chimney)
    const orifice = new THREE.Mesh(track(new THREE.CylinderGeometry(vd.r * 0.28, vd.r * 0.20, 0.22, 12)), ventOrificeMat);
    orifice.position.y = vd.h - 0.12;
    chGroup.add(orifice);

    // Warm abyssal illumination with gentle decay so craggy mineral towers & basalt seafloor read dramatically!
    const glow = new THREE.PointLight(0xff9a52, 16.0, 22, 1.2);
    glow.position.set(vd.x, -12.0 + vd.h + 0.6, vd.z + 1.8);
    root.add(glow);
    ventGlows.push(glow);

    root.add(chGroup);
  }

  // Soft turbulent swirling hydrothermal black-smoker plume (ZERO stacked sphere frisbees!)
  const plumeCount = 220;
  const plumeGeo = track(new THREE.SphereGeometry(0.42, 14, 10));
  const plumeMat = track(
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {
        uCoreColor: { value: new THREE.Color('#3b424d') },
        uRimColor: { value: new THREE.Color('#8f6e52') },
        uOpacity: { value: 0.44 },
      },
      vertexShader: `
        varying vec3 vNormalWorld;
        varying vec3 vWorldPos;
        varying vec3 vLocalPos;
        void main() {
          vLocalPos = position;
          #ifdef USE_INSTANCING
            vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.0);
            vNormalWorld = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal);
          #else
            vec4 wp = modelMatrix * vec4(position, 1.0);
            vNormalWorld = normalize(mat3(modelMatrix) * normal);
          #endif
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 uCoreColor;
        uniform vec3 uRimColor;
        uniform float uOpacity;
        varying vec3 vNormalWorld;
        varying vec3 vWorldPos;
        varying vec3 vLocalPos;
        void main() {
          vec3 N = normalize(vNormalWorld);
          vec3 V = normalize(cameraPosition - vWorldPos);
          float soft = pow(clamp(abs(dot(N, V)), 0.0, 1.0), 2.5);
          // Warm amber vent glow fades quickly upward into dark mineral smoke
          float heat = smoothstep(-5.5, -8.8, vWorldPos.y);
          vec3 col = mix(uCoreColor, uRimColor, heat * 0.65);
          gl_FragColor = vec4(col, soft * uOpacity);
        }
      `,
    }),
  );
  const ventPlumes = new THREE.InstancedMesh(plumeGeo, plumeMat, plumeCount);
  ventPlumes.frustumCulled = false;
  const ventPlumeSeeds = new Float32Array(plumeCount * 4);
  for (let i = 0; i < plumeCount; i++) {
    const vd = ventDefs[i % ventDefs.length];
    ventPlumeSeeds[i * 4] = vd.x;
    ventPlumeSeeds[i * 4 + 1] = -12.1 + vd.h;
    ventPlumeSeeds[i * 4 + 2] = vd.z;
    ventPlumeSeeds[i * 4 + 3] = rand();
  }
  root.add(ventPlumes);

  return {
    root,
    iceCeiling,
    sunbeams,
    microbeSwarm,
    microbeSeeds,
    microbialMatsGroup,
    ventPlumes,
    ventPlumeSeeds,
    ventGlows,
  };
}

// =============================================================================
// STAGE 5: THE GREAT THAW — SIGNATURE CRACK -> MELTWATER -> OCEAN PLUNGE + CAP CARBONATE (SEQ 07)
// =============================================================================
export interface GreatThawStage {
  root: THREE.Group;
  leftIceShelf: THREE.Group;
  rightIceShelf: THREE.Group;
  calvingBlocks: Array<{ mesh: THREE.Mesh; baseX: number; baseY: number; baseZ: number; dirX: number; phase: number }>;
  meltwaterStreams: THREE.Mesh[];
  oceanSurface: THREE.Mesh;
  oceanUniforms: {
    uTime: { value: number };
    uSunlight: { value: number };
  };
  underwaterRays: THREE.Mesh[];
  plungeBubbles: THREE.InstancedMesh;
  bubbleSeeds: Float32Array;
  carbonateSnow: THREE.InstancedMesh;
  carbonateSeeds: Float32Array;
  dropstones: Array<{ mesh: THREE.Mesh; startY: number; endY: number; phase: number }>;
  stratigraphyGroup: THREE.Group;
  capCarbonateSlab: THREE.Mesh;
  diamictiteSlab: THREE.Mesh;
  contactGlowStrip: THREE.Mesh;
}

function buildGreatThawStage(
  track: SnowballTrackFn,
  iceTex: THREE.CanvasTexture | null,
  rockTex: THREE.CanvasTexture | null,
  diamictiteTex: THREE.CanvasTexture | null,
  capCarbTex: THREE.CanvasTexture | null,
): GreatThawStage {
  const root = new THREE.Group();

  // Panoramic sunlit glaciated mountain fjord framing the horizon (gently sloped snowy ridges — ZERO dark corner walls!)
  const rockBenchMat = track(
    new THREE.MeshStandardMaterial({
      map: iceTex ?? undefined,
      bumpMap: rockTex ?? undefined,
      bumpScale: 0.35,
      vertexColors: true,
      roughness: 0.68,
      metalness: 0.04,
    }),
  );
  for (const side of [-1, 1]) {
    const ridgeGeo = track(new THREE.PlaneGeometry(58, 120, 40, 56));
    ridgeGeo.rotateX(-Math.PI / 2);
    const bPos = ridgeGeo.attributes.position as THREE.BufferAttribute;
    const bCols = new Float32Array(bPos.count * 3);
    for (let i = 0; i < bPos.count; i++) {
      const x = bPos.getX(i);
      const z = bPos.getZ(i);
      // Distance outward from inner fjord edge (inner edge is at side * (-29) in local coords)
      const distOut = side === -1 ? (29 - x) : (x + 29);
      const slopeRise = smoothstep(2, 48, distOut);
      const n = fbm2D(x * 0.08 + side * 5, z * 0.07, 4);
      const sharp = 1.0 - Math.abs(fbm2D(x * 0.14 - side * 3, z * 0.12, 3) * 2.0 - 1.0);
      const ny = -1.2 + slopeRise * (4.2 + n * 7.5 + sharp * 4.8);
      bPos.setY(i, ny);
      // Sunlit glaciated granite ridges & bright snowdrifts blending naturally into misty polar horizon
      const snowCap = smoothstep(1.8, 7.2, ny);
      bCols[i * 3] = lerp(0.54, 0.86, snowCap);
      bCols[i * 3 + 1] = lerp(0.62, 0.91, snowCap);
      bCols[i * 3 + 2] = lerp(0.70, 0.96, snowCap);
    }
    ridgeGeo.setAttribute('color', new THREE.BufferAttribute(bCols, 3));
    ridgeGeo.computeVertexNormals();
    const bench = new THREE.Mesh(ridgeGeo, rockBenchMat);
    bench.position.set(side * 46, 0.0, -26);
    root.add(bench);
  }

  // Twin colossal fracturing ice shelves with vertex-colored cobalt fracture cliffs (NO flat blue wall boxes!)
  const iceShelfMat = track(
    new THREE.MeshStandardMaterial({
      map: iceTex ?? undefined,
      bumpMap: iceTex ?? undefined,
      bumpScale: 0.30,
      vertexColors: true,
      roughness: 0.30,
      metalness: 0.05,
    }),
  );

  function buildShelf(side: -1 | 1): THREE.Group {
    const g = new THREE.Group();
    const shelfGeo = track(new THREE.BoxGeometry(20.0, 4.6, 46, 24, 10, 42));
    const sPos = shelfGeo.attributes.position as THREE.BufferAttribute;
    const sCols = new Float32Array(sPos.count * 3);
    for (let i = 0; i < sPos.count; i++) {
      const x = sPos.getX(i);
      const y = sPos.getY(i);
      const z = sPos.getZ(i);
      const n = fbm2D(x * 0.2 + side * 4, z * 0.18, 4);
      const sharp = 1.0 - Math.abs(fbm2D(x * 0.35, z * 0.32, 3) * 2.0 - 1.0);
      // Jagged interlocking fracture edge on the inner side (closest to x = 0)
      const isInnerEdge = side === -1 ? x > 8.2 : x < -8.2;
      if (isInnerEdge) {
        const zig = Math.sin(z * 0.48) * 1.35 + Math.cos(z * 1.05) * 0.62 + (sharp - 0.5) * 0.65;
        sPos.setX(i, x + zig);
      }
      let ny = y;
      if (y > 1.2) {
        ny = y + n * 1.45 + sharp * 0.45;
        sPos.setY(i, ny);
      }

      // Bright frost-snow surface on top transitioning into rich striated sapphire-cobalt glacial ice on the fracture face!
      const isTop = smoothstep(1.3, 2.5, ny);
      const innerFace = isInnerEdge ? (1.0 - isTop * 0.85) : 0.0;
      const strataBand = 0.86 + 0.14 * Math.sin(ny * 3.8 + z * 0.25);
      const r = lerp(0.84, 0.24, innerFace) * strataBand;
      const gCol = lerp(0.90, 0.60, innerFace) * strataBand;
      const b = lerp(0.95, 0.84, innerFace) * strataBand;
      sCols[i * 3] = r;
      sCols[i * 3 + 1] = gCol;
      sCols[i * 3 + 2] = b;
    }
    shelfGeo.setAttribute('color', new THREE.BufferAttribute(sCols, 3));
    shelfGeo.computeVertexNormals();
    const main = new THREE.Mesh(shelfGeo, iceShelfMat);
    main.position.set(side * 10.1, 1.35, -10);
    g.add(main);
    return g;
  }

  const leftIceShelf = buildShelf(-1);
  const rightIceShelf = buildShelf(1);
  root.add(leftIceShelf);
  root.add(rightIceShelf);

  // 14 sculpted calving ice blocks & floating floes tumbling into the opening channel
  const calvingBlocks: Array<{ mesh: THREE.Mesh; baseX: number; baseY: number; baseZ: number; dirX: number; phase: number }> = [];
  const rand = mulberry32(635007);
  const calveMat = track(
    new THREE.MeshStandardMaterial({
      map: iceTex ?? undefined,
      color: 0xc2e2f2,
      roughness: 0.28,
      metalness: 0.06,
    }),
  );
  for (let i = 0; i < 14; i++) {
    const w = 1.1 + rand() * 1.9;
    const h = 0.8 + rand() * 1.6;
    const d = 1.3 + rand() * 2.2;
    const bGeo = track(new THREE.BoxGeometry(w, h, d, 3, 3, 3));
    const bp = bGeo.attributes.position as THREE.BufferAttribute;
    for (let vi = 0; vi < bp.count; vi++) {
      const jit = (fbm2D(bp.getX(vi) + i * 2.3, bp.getZ(vi) + bp.getY(vi), 2) - 0.5) * 0.42;
      bp.setXYZ(vi, bp.getX(vi) + jit, bp.getY(vi) + jit * 0.5, bp.getZ(vi) + jit);
    }
    bGeo.computeVertexNormals();
    const mesh = new THREE.Mesh(bGeo, calveMat);
    const dirX = i % 2 === 0 ? -1 : 1;
    const bx = dirX * (0.7 + rand() * 1.6);
    const by = 0.4 + rand() * 1.6;
    const bz = -18 + i * 2.1;
    mesh.position.set(bx, by, bz);
    root.add(mesh);
    calvingBlocks.push({ mesh, baseX: bx, baseY: by, baseZ: bz, dirX, phase: rand() * Math.PI * 2 });
  }

  // Frothy animated meltwater cascades surging off the ice ledges into the opening channel (feathered ShaderMaterial!)
  const meltwaterStreams: THREE.Mesh[] = [];
  const meltMat = track(
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: {
        uTime: { value: 0 },
        uOpacity: { value: 0.82 },
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform float uOpacity;
        varying vec2 vUv;
        void main() {
          float edge = sin(vUv.y * 3.14159);
          float streak1 = sin(vUv.x * 24.0 - uTime * 9.5 + sin(vUv.y * 12.0)) * 0.5 + 0.5;
          float streak2 = cos(vUv.x * 42.0 - uTime * 14.0 + vUv.y * 18.0) * 0.5 + 0.5;
          float foam = smoothstep(0.32, 0.82, streak1 * 0.6 + streak2 * 0.4);
          vec3 col = mix(vec3(0.22, 0.72, 0.88), vec3(0.92, 0.97, 1.0), foam * 0.82);
          float ends = smoothstep(0.0, 0.12, vUv.x) * smoothstep(1.0, 0.88, vUv.x);
          gl_FragColor = vec4(col, edge * ends * (0.45 + foam * 0.55) * uOpacity);
        }
      `,
    }),
  );
  for (let m = 0; m < 6; m++) {
    const side = m < 3 ? -1 : 1;
    const idx = m % 3;
    const zBase = -18 + idx * 8.5;
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 16.5, 4.4, zBase - 1.5),
      new THREE.Vector3(side * 11.8, 3.6, zBase + 0.2),
      new THREE.Vector3(side * 7.8, 2.2, zBase + 1.6),
      new THREE.Vector3(side * 6.0, 0.05, zBase + 2.5),
    ]);
    const stream = new THREE.Mesh(track(new THREE.TubeGeometry(curve, 28, 0.46 + idx * 0.1, 10, false)), meltMat);
    stream.scale.y = 0.24;
    root.add(stream);
    meltwaterStreams.push(stream);
  }

  // Dual-sided animated post-glacial turquoise ocean surface (y = 0) with crisp wave sparkle & underwater Snell window!
  const oceanUniforms = {
    uTime: { value: 0 },
    uSunlight: { value: 0.85 },
  };
  const oceanSurfaceMat = track(
    new THREE.ShaderMaterial({
      transparent: true,
      side: THREE.DoubleSide,
      uniforms: oceanUniforms,
      vertexShader: `
        uniform float uTime;
        varying vec3 vWorldPos;
        varying float vWave;
        void main() {
          vec3 pos = position;
          float w = sin(pos.x * 0.42 + uTime * 2.2) * cos(pos.z * 0.34 - uTime * 1.7) * 0.18
                  + sin(pos.x * 0.9 - pos.z * 0.8 + uTime * 3.1) * 0.05;
          pos.y += w;
          vWave = w;
          vec4 wp = modelMatrix * vec4(pos, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform float uSunlight;
        varying vec3 vWorldPos;
        varying float vWave;
        void main() {
          bool below = cameraPosition.y < 0.0;
          float ripple = sin(vWorldPos.x * 1.8 + uTime * 2.8) * cos(vWorldPos.z * 1.6 - uTime * 2.1) * 0.5 + 0.5;
          vec3 col = below
            ? mix(vec3(0.06, 0.38, 0.56), vec3(0.55, 0.90, 0.98), clamp(vWave * 3.0 + ripple * 0.4 + 0.45, 0.0, 1.0))
            : mix(vec3(0.03, 0.24, 0.42), vec3(0.14, 0.54, 0.70), clamp(vWave * 2.8 + ripple * 0.3 + 0.4, 0.0, 1.0));
          float glint = pow(clamp(vWave * 3.2 + ripple * 0.35 + 0.35, 0.0, 1.0), 6.0) * uSunlight * 0.55;
          col += vec3(0.90, 0.97, 1.0) * glint;
          gl_FragColor = vec4(col, below ? 0.58 : 0.88);
        }
      `,
    }),
  );
  const oceanGeo = track(new THREE.PlaneGeometry(220, 220, 72, 72));
  oceanGeo.rotateX(-Math.PI / 2);
  const oceanSurface = new THREE.Mesh(oceanGeo, oceanSurfaceMat);
  oceanSurface.position.y = 0;
  root.add(oceanSurface);

  // Sunlit post-glacial underwater seafloor (y = -11.4)
  const seafloorGeo = track(new THREE.PlaneGeometry(110, 110, 56, 56));
  seafloorGeo.rotateX(-Math.PI / 2);
  const sfPos = seafloorGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < sfPos.count; i++) {
    sfPos.setY(i, fbm2D(sfPos.getX(i) * 0.12, sfPos.getZ(i) * 0.12, 4) * 1.8);
  }
  seafloorGeo.computeVertexNormals();
  const seafloor = new THREE.Mesh(
    seafloorGeo,
    track(
      new THREE.MeshStandardMaterial({
        map: diamictiteTex ?? undefined,
        color: 0x4b5c69,
        roughness: 0.9,
      }),
    ),
  );
  seafloor.position.set(0, -11.4, -4);
  root.add(seafloor);

  // Silky volumetric underwater sunbeams (ZERO hard trapezoid edges!)
  const underwaterRays: THREE.Mesh[] = [];
  for (let r = 0; r < 7; r++) {
    const rayMat = createVolumetricRayMaterial(track, '#8de4fc', 0.24);
    const ray = new THREE.Mesh(track(new THREE.CylinderGeometry(0.55, 2.4, 12.2, 24, 1, true)), rayMat);
    ray.position.set(-5.2 + r * 1.75, -5.6, -5.5 + (r % 3) * 3.0);
    ray.rotation.z = -0.16;
    root.add(ray);
    underwaterRays.push(ray);
  }

  // Delicate tiny Fresnel plunge micro-bubbles (NO giant white circles!)
  const bubbleCount = 160;
  const bubbleGeo = track(new THREE.SphereGeometry(0.032, 8, 6));
  const bubbleMat = track(
    new THREE.MeshBasicMaterial({
      color: 0xdff6ff,
      transparent: true,
      opacity: 0.52,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  const plungeBubbles = new THREE.InstancedMesh(bubbleGeo, bubbleMat, bubbleCount);
  plungeBubbles.frustumCulled = false;
  const bubbleSeeds = new Float32Array(bubbleCount * 4);
  for (let i = 0; i < bubbleCount; i++) {
    bubbleSeeds[i * 4] = (rand() - 0.5) * 14;
    bubbleSeeds[i * 4 + 1] = -9.5 + rand() * 9.0;
    bubbleSeeds[i * 4 + 2] = -9 + rand() * 14;
    bubbleSeeds[i * 4 + 3] = rand() * Math.PI * 2;
  }
  root.add(plungeBubbles);

  // Fine sparkling precipitating carbonate mineral snow
  const carbCount = 260;
  const carbGeo = track(new THREE.OctahedronGeometry(0.028, 0));
  const carbMat = track(
    new THREE.MeshBasicMaterial({
      color: 0xfef3c7,
      transparent: true,
      opacity: 0.58,
      depthWrite: false,
    }),
  );
  const carbonateSnow = new THREE.InstancedMesh(carbGeo, carbMat, carbCount);
  carbonateSnow.frustumCulled = false;
  const carbonateSeeds = new Float32Array(carbCount * 4);
  for (let i = 0; i < carbCount; i++) {
    carbonateSeeds[i * 4] = (rand() - 0.5) * 18;
    carbonateSeeds[i * 4 + 1] = -10.2 + rand() * 9.8;
    carbonateSeeds[i * 4 + 2] = -12 + rand() * 16;
    carbonateSeeds[i * 4 + 3] = rand() * Math.PI * 2;
  }
  root.add(carbonateSnow);

  // Realistic rough angular glacial dropstones tumbling from melting icebergs above (lit faceted granite & basalt)
  const dropstones: Array<{ mesh: THREE.Mesh; startY: number; endY: number; phase: number }> = [];
  const dropMat = track(
    new THREE.MeshStandardMaterial({
      map: rockTex ?? undefined,
      bumpMap: rockTex ?? undefined,
      bumpScale: 0.30,
      color: 0xb0bac4,
      emissive: 0x1a2c3a,
      emissiveIntensity: 0.22,
      roughness: 0.85,
    }),
  );
  for (let d = 0; d < 10; d++) {
    const dGeo = track(new THREE.IcosahedronGeometry(0.20 + rand() * 0.18, 1));
    const dp = dGeo.attributes.position as THREE.BufferAttribute;
    for (let vi = 0; vi < dp.count; vi++) {
      const k = 0.72 + fbm2D(dp.getX(vi) * 3 + d * 4, dp.getZ(vi) * 3 + dp.getY(vi), 2) * 0.52;
      dp.setXYZ(vi, dp.getX(vi) * k, dp.getY(vi) * k * 0.82, dp.getZ(vi) * k);
    }
    dGeo.computeVertexNormals();
    const mesh = new THREE.Mesh(dGeo, dropMat);
    mesh.position.set(-4.5 + d * 1.0, -1.5 - rand() * 4, -5.5 + (d % 3) * 2.4);
    root.add(mesh);
    dropstones.push({ mesh, startY: -0.6 - rand() * 1.8, endY: -10.5, phase: rand() });
  }

  // Museum-Grade 3D Geological Stratigraphic Cross-Section Block (Beat 4: Diamictite -> ~635 Ma Contact -> Cap Carbonate!)
  const stratigraphyGroup = new THREE.Group();
  stratigraphyGroup.position.set(0, -4.8, -28);
  stratigraphyGroup.visible = false;
  root.add(stratigraphyGroup);

  // Layer 1 (Bottom): Pre-glacial fractured basalt basement
  const baseSlab = new THREE.Mesh(
    track(new THREE.BoxGeometry(11.8, 2.0, 5.4, 16, 4, 8)),
    track(
      new THREE.MeshStandardMaterial({
        map: rockTex ?? undefined,
        bumpMap: rockTex ?? undefined,
        bumpScale: 0.35,
        color: 0x5c6673,
        roughness: 0.90,
      }),
    ),
  );
  baseSlab.position.set(0, -3.1, 0);
  stratigraphyGroup.add(baseSlab);

  // Layer 2 (Middle): Cryogenian Glacial Diamictite (slate-grey tillite studded with rough protruding angular clasts!)
  const diamGeo = track(new THREE.BoxGeometry(11.8, 2.85, 5.4, 28, 8, 12));
  const dmPos = diamGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < dmPos.count; i++) {
    const x = dmPos.getX(i);
    const y = dmPos.getY(i);
    const z = dmPos.getZ(i);
    if (z > 2.4) {
      dmPos.setZ(i, z + (fbm2D(x * 0.9, y * 1.2, 3) - 0.5) * 0.22);
    }
  }
  diamGeo.computeVertexNormals();
  const diamictiteSlab = new THREE.Mesh(
    diamGeo,
    track(
      new THREE.MeshStandardMaterial({
        map: diamictiteTex ?? undefined,
        bumpMap: diamictiteTex ?? undefined,
        bumpScale: 0.45,
        color: 0xc2ccd6,
        roughness: 0.88,
      }),
    ),
  );
  diamictiteSlab.position.set(0, -0.58, 0);
  stratigraphyGroup.add(diamictiteSlab);

  // Physical protruding angular glacial dropstones embedded across the front cliff face of the diamictite!
  for (let cl = 0; cl < 24; cl++) {
    const clastGeo = track(new THREE.IcosahedronGeometry(0.15 + (cl % 4) * 0.068, 1));
    const clast = new THREE.Mesh(
      clastGeo,
      track(
        new THREE.MeshStandardMaterial({
          map: rockTex ?? undefined,
          color: cl % 3 === 0 ? 0xd2cbc2 : cl % 3 === 1 ? 0xb8866b : 0x525d6b,
          roughness: 0.85,
        }),
      ),
    );
    clast.scale.set(1.22, 0.80, 0.68);
    clast.position.set(-5.2 + (cl / 23) * 10.4, -1.55 + ((cl * 37) % 100) / 52, 2.70);
    clast.rotation.set(cl * 0.7, cl * 1.1, cl * 0.4);
    stratigraphyGroup.add(clast);
  }

  // Crisp subtle Marinoan ~635 Ma unconformity contact hairline
  const contactGlowStrip = new THREE.Mesh(
    track(new THREE.BoxGeometry(11.9, 0.06, 5.52)),
    track(
      new THREE.MeshBasicMaterial({
        color: 0x7dd3fc,
        transparent: true,
        opacity: 0.85,
      }),
    ),
  );
  contactGlowStrip.position.set(0, 0.88, 0);
  stratigraphyGroup.add(contactGlowStrip);

  // Layer 3 (Top): Warm Buff Laminated Cap Carbonate (~635 Ma post-glacial dolostone with undulating beds!)
  const capCarbGeo = track(new THREE.BoxGeometry(11.8, 2.4, 5.4, 32, 8, 12));
  const ccPos = capCarbGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < ccPos.count; i++) {
    const x = ccPos.getX(i);
    const y = ccPos.getY(i);
    const z = ccPos.getZ(i);
    if (y > 0.85) {
      ccPos.setY(i, y + Math.sin(x * 0.65) * 0.18 + fbm2D(x * 0.35, z * 0.35, 3) * 0.28);
    }
    if (z > 2.4) {
      ccPos.setZ(i, z + Math.sin(y * 7.5 + Math.sin(x * 0.7)) * 0.06);
    }
  }
  capCarbGeo.computeVertexNormals();
  const capCarbonateSlab = new THREE.Mesh(
    capCarbGeo,
    track(
      new THREE.MeshStandardMaterial({
        map: capCarbTex ?? undefined,
        bumpMap: capCarbTex ?? undefined,
        bumpScale: 0.36,
        color: 0xf2dfc0,
        roughness: 0.74,
      }),
    ),
  );
  capCarbonateSlab.position.set(0, 2.12, 0);
  stratigraphyGroup.add(capCarbonateSlab);

  return {
    root,
    leftIceShelf,
    rightIceShelf,
    calvingBlocks,
    meltwaterStreams,
    oceanSurface,
    oceanUniforms,
    underwaterRays,
    plungeBubbles,
    bubbleSeeds,
    carbonateSnow,
    carbonateSeeds,
    dropstones,
    stratigraphyGroup,
    capCarbonateSlab,
    diamictiteSlab,
    contactGlowStrip,
  };
}

// =============================================================================
// STAGE 6: EDIACARAN SHALLOW SEA — SOFT-BODIED MULTICELLULAR LIFE (SEQ 08)
// =============================================================================
export interface EdiacaranSeaStage {
  root: THREE.Group;
  fronds: Array<{ group: THREE.Group; phase: number; swayAmp: number }>;
  dickinsoniaList: Array<{ group: THREE.Group; phase: number }>;
  medusoids: Array<{ group: THREE.Group; baseX: number; baseY: number; baseZ: number; phase: number }>;
  marineSnow: THREE.InstancedMesh;
  snowSeeds: Float32Array;
  sunShafts: THREE.Mesh[];
  surfaceMesh: THREE.Mesh;
}

function buildEdiacaranSeaStage(
  track: SnowballTrackFn,
  matTex: THREE.CanvasTexture | null,
): EdiacaranSeaStage {
  const root = new THREE.Group();

  // Warm sunlit Ediacaran seafloor covered in undulating microbial mat with animated underwater caustics!
  const floorGeo = track(new THREE.PlaneGeometry(120, 120, 84, 84));
  floorGeo.rotateX(-Math.PI / 2);
  const fPos = floorGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < fPos.count; i++) {
    const x = fPos.getX(i);
    const z = fPos.getZ(i);
    const ripple = Math.sin(x * 0.55 + z * 0.28) * 0.20;
    fPos.setY(i, fbm2D(x * 0.08 + 2, z * 0.08 - 3, 4) * 2.0 + ripple);
  }
  floorGeo.computeVertexNormals();
  const floorMat = track(
    new THREE.MeshStandardMaterial({
      map: matTex ?? undefined,
      bumpMap: matTex ?? undefined,
      bumpScale: 0.26,
      color: 0x8f8e64,
      roughness: 0.84,
      metalness: 0.04,
    }),
  );
  floorMat.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vFloorWPos;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFloorWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vFloorWPos;')
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        // Shimmering sunlit underwater caustic web across the Ediacaran seafloor
        float c1 = sin(vFloorWPos.x * 1.4 + sin(vFloorWPos.z * 1.1)) * cos(vFloorWPos.z * 1.5 - cos(vFloorWPos.x * 1.2));
        float c2 = sin(vFloorWPos.x * 2.6 - vFloorWPos.z * 2.1);
        float caustic = pow(clamp(c1 * 0.55 + c2 * 0.25 + 0.55, 0.0, 1.0), 4.0);
        diffuseColor.rgb += vec3(0.18, 0.34, 0.38) * caustic * 0.65;`,
      );
  };
  const floor = new THREE.Mesh(floorGeo, floorMat);
  floor.position.set(0, -1.2, -4);
  root.add(floor);

  // Shimmering sunlit Ediacaran ocean surface overhead (y = +9.5)
  const surfaceMesh = new THREE.Mesh(
    track(new THREE.PlaneGeometry(180, 180, 40, 40)).rotateX(-Math.PI / 2),
    track(
      new THREE.MeshStandardMaterial({
        color: 0x29a8d8,
        emissive: 0x0b7aa8,
        emissiveIntensity: 0.32,
        roughness: 0.14,
        metalness: 0.08,
        transparent: true,
        opacity: 0.70,
        side: THREE.DoubleSide,
      }),
    ),
  );
  surfaceMesh.position.y = 9.4;
  root.add(surfaceMesh);

  // Silky volumetric underwater sun shafts (ZERO hard trapezoid edges!)
  const sunShafts: THREE.Mesh[] = [];
  for (let s = 0; s < 7; s++) {
    const shaftMat = createVolumetricRayMaterial(track, '#b8f2ff', 0.22);
    const shaft = new THREE.Mesh(track(new THREE.CylinderGeometry(0.6, 2.5, 13.0, 24, 1, true)), shaftMat);
    shaft.position.set(-6.5 + s * 2.2, 3.8, -5.5 + (s % 3) * 2.8);
    shaft.rotation.z = -0.15;
    root.add(shaft);
    sunShafts.push(shaft);
  }

  // 1. Quilted translucent oval Dickinsonia resting on the microbial mat
  const dickinsoniaList: Array<{ group: THREE.Group; phase: number }> = [];
  const dickMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xd9a882,
      emissive: 0x4d2f1a,
      emissiveIntensity: 0.22,
      roughness: 0.38,
      metalness: 0.02,
      transparent: true,
      opacity: 0.92,
    }),
  );
  const dickRibMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xf5d6b8,
      emissive: 0x5c3c24,
      emissiveIntensity: 0.16,
      roughness: 0.36,
    }),
  );
  const dickPositions: Array<[number, number, number, number]> = [
    [-2.2, -0.05, 0.8, 1.15],
    [1.4, -0.15, 1.6, 0.92],
    [-0.4, -0.1, -1.6, 1.32],
    [3.8, -0.25, -0.8, 0.88],
    [-4.3, -0.2, -2.4, 1.05],
  ];
  dickPositions.forEach(([dx, dy, dz, sc], idx) => {
    const g = new THREE.Group();
    g.position.set(dx, dy, dz);
    g.rotation.y = idx * 0.9 + 0.3;
    g.scale.setScalar(sc);

    const body = new THREE.Mesh(track(new THREE.SphereGeometry(0.95, 28, 14)), dickMat);
    body.scale.set(1.25, 0.11, 0.88);
    g.add(body);

    const spine = new THREE.Mesh(track(new THREE.CapsuleGeometry(0.032, 1.72, 4, 8)), dickRibMat);
    spine.rotation.z = Math.PI / 2;
    spine.position.y = 0.075;
    g.add(spine);
    for (let r = -7; r <= 7; r++) {
      const u = r / 7;
      const ribLen = Math.sqrt(Math.max(0.12, 1 - u * u)) * 1.48;
      const rib = new THREE.Mesh(track(new THREE.CapsuleGeometry(0.022, ribLen, 3, 6)), dickRibMat);
      rib.rotation.x = Math.PI / 2;
      rib.position.set(r * 0.135, 0.072, 0);
      g.add(rib);
    }

    root.add(g);
    dickinsoniaList.push({ group: g, phase: idx * 1.3 });
  });

  // 2. Graceful swaying translucent Rangeomorph Fronds (Charnia / Charniodiscus)
  const fronds: Array<{ group: THREE.Group; phase: number; swayAmp: number }> = [];
  const frondMatA = track(
    new THREE.MeshStandardMaterial({
      color: 0xe8987e,
      emissive: 0x5c2618,
      emissiveIntensity: 0.24,
      roughness: 0.38,
      transparent: true,
      opacity: 0.88,
      side: THREE.DoubleSide,
    }),
  );
  const frondMatB = track(
    new THREE.MeshStandardMaterial({
      color: 0x62cfc0,
      emissive: 0x165e57,
      emissiveIntensity: 0.24,
      roughness: 0.36,
      transparent: true,
      opacity: 0.88,
      side: THREE.DoubleSide,
    }),
  );
  const holdfastMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x6d6a54,
      roughness: 0.85,
    }),
  );
  const frondSpecs: Array<[number, number, number, number, boolean]> = [
    [-3.1, -0.2, -1.2, 1.35, true],
    [-1.4, -0.1, -3.4, 1.65, false],
    [0.9, -0.15, -2.5, 1.45, true],
    [2.7, -0.2, -3.8, 1.72, false],
    [4.4, -0.25, -2.1, 1.25, true],
    [-5.1, -0.25, -3.9, 1.55, false],
    [-0.2, -0.12, -5.6, 1.85, true],
    [2.1, -0.18, -6.2, 1.6, false],
    [-3.8, -0.22, -6.4, 1.5, true],
  ];
  frondSpecs.forEach(([fx, fy, fz, h, warm], idx) => {
    const g = new THREE.Group();
    g.position.set(fx, fy, fz);
    g.rotation.y = idx * 0.72;
    const fMat = warm ? frondMatA : frondMatB;

    // Rounded organic basal holdfast bulb nestled naturally into the microbial mat
    const holdfast = new THREE.Mesh(track(new THREE.SphereGeometry(0.26, 14, 10)), holdfastMat);
    holdfast.scale.set(1.25, 0.36, 1.25);
    holdfast.position.y = 0.02;
    g.add(holdfast);

    // Tapered central stalk
    const stalk = new THREE.Mesh(track(new THREE.CylinderGeometry(0.028, 0.068, h * 1.48, 8)), fMat);
    stalk.position.y = h * 0.75;
    g.add(stalk);

    // Fine fractal-style tiered rangeomorph quilted petaloid lobes
    const tiers = 9;
    for (let t = 0; t < tiers; t++) {
      const u = t / (tiers - 1);
      const lobeW = Math.sin(u * Math.PI * 0.88 + 0.16) * 0.44 * h * 0.65;
      const lobeH = 0.19 * h * 0.72;
      for (const side of [-1, 1]) {
        const lobe = new THREE.Mesh(track(new THREE.SphereGeometry(1, 12, 8)), fMat);
        lobe.scale.set(lobeW, lobeH, 0.045);
        lobe.position.set(side * (lobeW * 0.76), 0.38 + u * (h * 1.18), 0);
        lobe.rotation.z = side * (-0.38 + u * 0.16);
        g.add(lobe);
      }
    }

    root.add(g);
    fronds.push({ group: g, phase: idx * 0.85, swayAmp: 0.1 + (idx % 3) * 0.03 });
  });

  // 3. Circular triradial Tribrachidium discs resting on the seafloor
  const tribMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xe8c480,
      emissive: 0x4a3918,
      emissiveIntensity: 0.18,
      roughness: 0.5,
    }),
  );
  const tribCoords: Array<[number, number]> = [
    [-0.9, 1.9],
    [2.6, 0.5],
    [-3.6, 0.2],
    [0.5, -0.3],
    [4.6, 1.2],
    [-2.4, -3.1],
  ];
  for (const [tx, tz] of tribCoords) {
    const tg = new THREE.Group();
    tg.position.set(tx, -0.1, tz);
    const disc = new THREE.Mesh(track(new THREE.SphereGeometry(0.45, 20, 10)), tribMat);
    disc.scale.set(1, 0.22, 1);
    tg.add(disc);
    for (let arm = 0; arm < 3; arm++) {
      const a = (arm / 3) * Math.PI * 2;
      const ridge = new THREE.Mesh(track(new THREE.TorusGeometry(0.18, 0.04, 6, 14, Math.PI * 0.95)), dickRibMat);
      ridge.rotation.x = Math.PI / 2;
      ridge.rotation.z = a;
      ridge.position.set(Math.cos(a) * 0.12, 0.07, Math.sin(a) * 0.12);
      tg.add(ridge);
    }
    root.add(tg);
  }

  // 4. Translucent drifting Ediacaran medusoids pulsing softly in sunlit mid-water
  const medusoids: Array<{ group: THREE.Group; baseX: number; baseY: number; baseZ: number; phase: number }> = [];
  const medMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xdbeafe,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.36,
      roughness: 0.2,
      transparent: true,
      opacity: 0.54,
      side: THREE.DoubleSide,
    }),
  );
  const rand = mulberry32(560008);
  for (let m = 0; m < 10; m++) {
    const mg = new THREE.Group();
    const bx = -5.5 + m * 1.25 + (rand() - 0.5) * 0.8;
    const by = 1.8 + rand() * 3.8;
    const bz = -5.5 + rand() * 6.5;
    mg.position.set(bx, by, bz);

    const bell = new THREE.Mesh(
      track(new THREE.SphereGeometry(0.36 + rand() * 0.16, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.56)),
      medMat,
    );
    mg.add(bell);
    const rim = new THREE.Mesh(track(new THREE.TorusGeometry(0.35, 0.03, 6, 18)), medMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.02;
    mg.add(rim);
    for (let t = 0; t < 4; t++) {
      const a = (t / 4) * Math.PI * 2;
      const strand = new THREE.Mesh(track(new THREE.CylinderGeometry(0.01, 0.004, 0.62, 5)), medMat);
      strand.position.set(Math.cos(a) * 0.12, -0.28, Math.sin(a) * 0.12);
      mg.add(strand);
    }

    root.add(mg);
    medusoids.push({ group: mg, baseX: bx, baseY: by, baseZ: bz, phase: rand() * Math.PI * 2 });
  }

  // Fine sunlit marine snow particles
  const snowCount = 240;
  const snowGeo = track(new THREE.OctahedronGeometry(0.028, 0));
  const snowMat = track(
    new THREE.MeshBasicMaterial({
      color: 0xe0f2fe,
      transparent: true,
      opacity: 0.48,
      depthWrite: false,
    }),
  );
  const marineSnow = new THREE.InstancedMesh(snowGeo, snowMat, snowCount);
  marineSnow.frustumCulled = false;
  const snowSeeds = new Float32Array(snowCount * 4);
  for (let i = 0; i < snowCount; i++) {
    snowSeeds[i * 4] = (rand() - 0.5) * 20;
    snowSeeds[i * 4 + 1] = -0.5 + rand() * 9.5;
    snowSeeds[i * 4 + 2] = -10 + rand() * 14;
    snowSeeds[i * 4 + 3] = rand() * Math.PI * 2;
  }
  root.add(marineSnow);

  return {
    root,
    fronds,
    dickinsoniaList,
    medusoids,
    marineSnow,
    snowSeeds,
    sunShafts,
    surfaceMesh,
  };
}

// =============================================================================
// MASTER DOCUMENTARY FILM RIG
// =============================================================================
export interface PlanetThatFrozeFilmRig {
  scene: THREE.Scene;
  sky: SkyDomeRig;
  keyLight: THREE.DirectionalLight;
  hemiLight: THREE.HemisphereLight;
  rimLight: THREE.DirectionalLight;
  fog: THREE.FogExp2;
  rodiniaCoast: RodiniaCoastStage;
  planetaryGlobe: PlanetaryGlobeStage;
  glacierWorld: GlacierWorldStage;
  subglacialRefuge: SubglacialRefugeStage;
  greatThaw: GreatThawStage;
  ediacaranSea: EdiacaranSeaStage;
}

export function buildPlanetThatFrozeFilmRig(
  scene: THREE.Scene,
  track: SnowballTrackFn,
): PlanetThatFrozeFilmRig {
  const rockTex = createVolcanicRockTexture(track, 5);
  const iceTex = createGlacialIceTexture(track, 5);
  const diamictiteTex = createDiamictiteTexture(track);
  const capCarbTex = createCapCarbonateStrataTexture(track);
  const matTex = createMicrobialMatTexture(track);

  const fog = new THREE.FogExp2(0x7eb6d4, 0.008);
  scene.fog = fog;
  scene.background = new THREE.Color('#06111e');

  // Balanced BBC Earth 3-point lighting rig (warm sun key + cool sky/ground hemi + subtle rim)
  const hemiLight = new THREE.HemisphereLight(0xbce3f7, 0x293b4d, 0.92);
  scene.add(hemiLight);

  const keyLight = new THREE.DirectionalLight(0xfff1dc, 1.55);
  keyLight.position.set(22, 26, 18);
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight(0x7cc4f0, 0.65);
  rimLight.position.set(-20, 14, -22);
  scene.add(rimLight);

  const sky = buildSkyDome(track);
  scene.add(sky.mesh);

  const rodiniaCoast = buildRodiniaCoastStage(track, rockTex);
  const planetaryGlobe = buildPlanetaryGlobeStage(track);
  const glacierWorld = buildGlacierWorldStage(track, iceTex, rockTex);
  const subglacialRefuge = buildSubglacialRefugeStage(track, matTex, rockTex);
  const greatThaw = buildGreatThawStage(track, iceTex, rockTex, diamictiteTex, capCarbTex);
  const ediacaranSea = buildEdiacaranSeaStage(track, matTex);

  scene.add(rodiniaCoast.root);
  scene.add(planetaryGlobe.root);
  scene.add(glacierWorld.root);
  scene.add(subglacialRefuge.root);
  scene.add(greatThaw.root);
  scene.add(ediacaranSea.root);

  return {
    scene,
    sky,
    keyLight,
    hemiLight,
    rimLight,
    fog,
    rodiniaCoast,
    planetaryGlobe,
    glacierWorld,
    subglacialRefuge,
    greatThaw,
    ediacaranSea,
  };
}
