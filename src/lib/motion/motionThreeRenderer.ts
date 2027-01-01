import { createMotionCanvasTexture } from './motionThreeTextures';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { RGBELoader } from 'three/examples/jsm/loaders/RGBELoader.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { clone as cloneSkeleton } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { GEO_POLYGONS, getRegionPolygons, lonLatToSphereCoords, REGION_BOUNDS } from './motionGeoData';
import { getMotionAssetById, MOTION_LEGACY_ASSET_DEFAULTS } from './assetRegistry';
import type { EvaluatedCamera, EvaluatedLayer } from './motionTimeline';
import { evaluateMotionThreeBehaviors } from './motionThreeBehaviors';
import { evaluateMotionThreeTurntable, resolveMotionThreeCameraPose } from './motionThreeTurntable';
import { MotionGltfAssetCache, type MotionGltfAssetCacheLease, type MotionGltfLoadResult } from './motionGltfAssets';
import { getMotionGltfResourceFingerprint } from './motionGltfManifest';
import {
  assertMotionHdriManifestUsable,
  findMotionHdriManifestBySlug,
  MOTION_HDRI_INGESTION_MANIFEST,
  type MotionHdriManifestEntry,
} from './motionHdriManifest';
import {
  isValidMotionLocalReviewPreviewSession,
  type MotionLocalReviewPreviewSession,
} from './motionReviewPreview';
import type { MotionLayer, MotionThreeLightingPreset, MotionThreePrimitive } from './motionTypes';
import { buildLastSparkFilmRig, updateLastSparkShot } from './lastSparkThreeScene';
import { buildMuseumWokeUpFilmRig, updateMuseumWokeUpShot } from './museumWokeUpThreeScene';
import { buildSeaThatVanishedFilmRig, updateSeaThatVanishedSequence } from './seaThatVanishedScene';
import {
  buildDinosaursLostEarthFilmRig,
  updateDinosaursLostEarthSequence,
} from './dinosaursLostEarthScene';
import { buildPlanetThatFrozeFilmRig } from './planetThatFrozeAssets';
import { updatePlanetThatFrozeSequence } from './planetThatFrozeScene';
import { buildSaharaWasGreenFilmRig } from './saharaWasGreenAssets';
import { updateSaharaWasGreenSequence } from './saharaWasGreenScene';
import { createGreatZimbabweStage } from './greatZimbabweScene';
import { createHumanBrainScene } from './humanBrainScene';
import { createTitanicSankScene } from './titanicSankScene';
import { createGoldenMaliScene } from './goldenMaliScene';
import { createPompeiiScene } from './pompeiiScene';
import { createBlackHolesScene } from './blackHolesScene';
import { createAlexandriaScene } from './alexandriaScene';

interface CachedSceneBundle {
  key: string;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  disposables: Array<() => void>;
  update: (evalLayer: EvaluatedLayer, cam: EvaluatedCamera) => void;
  estimatedGpuBytes?: number;
}

function isSoftwareRenderer(gl: WebGLRenderingContext | WebGL2RenderingContext): boolean {
  try {
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    if (!ext) return false;
    const renderer = String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) ?? '');
    return /SwiftShader|llvmpipe|Software/i.test(renderer);
  } catch {
    return false;
  }
}

export interface MotionThreeContactShadowState {
  scale: number;
  opacity: number;
  visible: boolean;
}

/** Resolve a bounded, deterministic blob-shadow response for animated 3D objects. */
export function resolveMotionThreeContactShadowState(
  scale: number,
  opacity: number,
  elevation: number,
): MotionThreeContactShadowState {
  const finite = (value: number, fallback: number) => Number.isFinite(value) ? value : fallback;
  const safeScale = Math.max(0.25, Math.min(5, finite(scale, 1)));
  const safeOpacity = Math.max(0, Math.min(1, finite(opacity, 1)));
  const safeElevation = Math.max(0, Math.min(20, finite(elevation, 0)));
  return {
    scale: Math.max(0.55, Math.min(4, safeScale * (1 + safeElevation * 0.12))),
    opacity: Math.max(0, Math.min(0.42, 0.42 * safeOpacity / (1 + safeElevation * 0.85))),
    visible: safeOpacity > 0.02,
  };
}

/**
 * Resolves either a perspective or orthographic Three.js camera from the evaluated
 * timeline camera state, keeping projection bounds aspect-ratio accurate and allocation-free.
 */
export function resolveMotionThreeActiveCamera(
  perspectiveCam: THREE.PerspectiveCamera,
  cameraState: EvaluatedCamera,
  width: number,
  height: number,
  reusableOrthoCam?: THREE.OrthographicCamera,
): THREE.PerspectiveCamera | THREE.OrthographicCamera {
  const projectionConfig = cameraState.projectionConfig;
  if (cameraState.projection !== 'orthographic' && projectionConfig?.type !== 'orthographic') {
    return perspectiveCam;
  }
  const aspect = Math.max(0.1, width / Math.max(1, height));
  const zoom = Math.max(0.2, Math.min(6, Number.isFinite(cameraState.zoom) ? cameraState.zoom : 1));
  const rawScale = Number.isFinite(cameraState.orthoScale) ? cameraState.orthoScale : 5;
  const halfHeight = Math.max(0.25, Math.min(100, rawScale)) / zoom;
  const halfWidth = halfHeight * aspect;
  const ortho = reusableOrthoCam ?? new THREE.OrthographicCamera(-halfWidth, halfWidth, halfHeight, -halfHeight, 0.05, 250);
  ortho.left = -halfWidth;
  ortho.right = halfWidth;
  ortho.top = halfHeight;
  ortho.bottom = -halfHeight;
  ortho.near = Math.max(0.001, projectionConfig?.near ?? 0.05);
  ortho.far = Math.max(ortho.near + 0.001, projectionConfig?.far ?? 250);
  ortho.position.copy(perspectiveCam.position);
  ortho.quaternion.copy(perspectiveCam.quaternion);
  ortho.up.copy(perspectiveCam.up);
  ortho.updateProjectionMatrix();
  ortho.updateMatrixWorld(true);
  return ortho;
}

function createMotionContactShadow(
  scene: THREE.Scene,
  disposables: Array<() => void>,
): { mesh: THREE.Mesh; material: THREE.MeshBasicMaterial } {
  const texture = createMotionCanvasTexture(256, 256, ctx => {
    const gradient = ctx.createRadialGradient(128, 128, 8, 128, 128, 124);
    gradient.addColorStop(0, 'rgba(3, 8, 18, 0.58)');
    gradient.addColorStop(0.42, 'rgba(3, 8, 18, 0.28)');
    gradient.addColorStop(1, 'rgba(3, 8, 18, 0)');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 256, 256);
  }, { colorSpace: THREE.SRGBColorSpace, anisotropy: 2 });
  const material = new THREE.MeshBasicMaterial({
    map: texture,
    transparent: true,
    depthWrite: false,
    opacity: 0.42,
    toneMapped: false,
    side: THREE.DoubleSide,
  });
  const geometry = new THREE.PlaneGeometry(3.4, 2.8);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'motion-three-contact-shadow';
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = -1.58;
  mesh.renderOrder = 1;
  mesh.frustumCulled = false;
  scene.add(mesh);
  disposables.push(
    () => geometry.dispose(),
    () => material.dispose(),
    () => texture.dispose(),
  );
  return { mesh, material };
}

function createTerrainAlbedoTexture(
  bounds: (typeof REGION_BOUNDS)[keyof typeof REGION_BOUNDS],
  regionPolygons: ReturnType<typeof getRegionPolygons>,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    // Deep ocean bathymetry gradient
    const ocean = ctx.createLinearGradient(0, 0, 1024, 512);
    ocean.addColorStop(0, '#0c2336');
    ocean.addColorStop(0.45, '#123854');
    ocean.addColorStop(0.7, '#0d2b44');
    ocean.addColorStop(1, '#081b2c');
    ctx.fillStyle = ocean;
    ctx.fillRect(0, 0, 1024, 512);

    // Subtle bathymetry contour grid
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.14)';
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

    // Paint the same selected-region polygons used by the terrain mesh. Keeping
    // texture and geometry projections in lockstep prevents Taiwan appearing
    // as a texture overlay when another region is selected.
    const toTexturePoint = ([lon, lat]: [number, number]): [number, number] => [
      ((lon - bounds.minLon) / (bounds.maxLon - bounds.minLon)) * 1024,
      (1 - (lat - bounds.minLat) / (bounds.maxLat - bounds.minLat)) * 512,
    ];

    regionPolygons.forEach((polygon, polygonIndex) => {
      const fill = polygonIndex % 3 === 0 ? '#315443' : polygonIndex % 3 === 1 ? '#294b40' : '#365b48';
      for (const ring of polygon.rings) {
        ctx.beginPath();
        ring.forEach((coordinate, index) => {
          const [px, py] = toTexturePoint(coordinate);
          if (index === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        });
        ctx.closePath();
        ctx.fillStyle = fill;
        ctx.fill();
        ctx.strokeStyle = 'rgba(134, 190, 153, 0.72)';
        ctx.lineWidth = 2.5;
        ctx.stroke();

        ctx.save();
        ctx.clip();
        const [cx, cy] = toTexturePoint(polygon.centroid);
        const grad = ctx.createRadialGradient(cx, cy, 4, cx, cy, 120);
        grad.addColorStop(0, 'rgba(177, 205, 135, 0.34)');
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, 1024, 512);
        ctx.restore();
      }
    });
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}
function createPhoneScreenTexture(primaryHex: string, accentHex: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    // Deep OLED dark glass backdrop
    const bg = ctx.createLinearGradient(0, 0, 512, 1024);
    bg.addColorStop(0, '#040b18');
    bg.addColorStop(0.5, '#0b1830');
    bg.addColorStop(1, '#061124');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 512, 1024);

    // Subtle top ambient glow
    const glow = ctx.createRadialGradient(256, 220, 20, 256, 220, 320);
    glow.addColorStop(0, `${primaryHex}44`);
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, 512, 620);

    // Status bar
    ctx.fillStyle = 'rgba(248, 250, 252, 0.86)';
    ctx.font = '700 24px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText('9:41', 42, 68);
    for (let i = 0; i < 4; i += 1) {
      ctx.fillStyle = i < 3 ? '#f8fafc' : 'rgba(248,250,252,0.35)';
      ctx.fillRect(374 + i * 12, 62 - i * 4, 7, 10 + i * 4);
    }
    ctx.strokeStyle = 'rgba(248,250,252,0.75)';
    ctx.lineWidth = 3;
    ctx.strokeRect(432, 50, 38, 20);
    ctx.fillStyle = accentHex;
    ctx.fillRect(436, 54, 26, 12);

    // Header pill (verified channel)
    ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
    ctx.beginPath();
    ctx.roundRect(38, 128, 436, 86, 24);
    ctx.fill();
    ctx.strokeStyle = `${primaryHex}88`;
    ctx.lineWidth = 2.5;
    ctx.stroke();

    ctx.fillStyle = primaryHex;
    ctx.beginPath();
    ctx.arc(88, 171, 24, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(130, 152, 196, 16);
    ctx.fillStyle = accentHex;
    ctx.fillRect(130, 178, 126, 11);

    // Incoming message bubble
    ctx.fillStyle = 'rgba(30, 41, 59, 0.92)';
    ctx.beginPath();
    ctx.roundRect(38, 256, 332, 128, 24);
    ctx.fill();
    ctx.fillStyle = 'rgba(226, 232, 240, 0.88)';
    ctx.fillRect(68, 290, 246, 16);
    ctx.fillStyle = 'rgba(148, 163, 184, 0.72)';
    ctx.fillRect(68, 322, 190, 14);
    ctx.fillRect(68, 348, 132, 12);

    // Outgoing encrypted bubble
    ctx.fillStyle = primaryHex;
    ctx.beginPath();
    ctx.roundRect(126, 416, 348, 134, 24);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(156, 450, 264, 16);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.82)';
    ctx.fillRect(156, 482, 212, 14);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
    ctx.fillRect(388, 514, 56, 12);

    // Signal / telemetry card
    ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
    ctx.beginPath();
    ctx.roundRect(38, 588, 436, 214, 26);
    ctx.fill();
    ctx.strokeStyle = `${accentHex}77`;
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // Waveform bars inside telemetry card
    const barHeights = [34, 62, 48, 94, 116, 76, 104, 66, 88, 52, 74, 40];
    barHeights.forEach((bh, i) => {
      const bx = 66 + i * 32;
      const by = 758 - bh;
      ctx.fillStyle = i % 3 === 0 ? accentHex : primaryHex;
      ctx.beginPath();
      ctx.roundRect(bx, by, 18, bh, 9);
      ctx.fill();
    });

    // Bottom glowing action button
    ctx.fillStyle = accentHex;
    ctx.beginPath();
    ctx.roundRect(56, 846, 400, 74, 37);
    ctx.fill();
    ctx.fillStyle = '#040b18';
    ctx.fillRect(166, 875, 180, 16);

    // Home indicator bar
    ctx.fillStyle = 'rgba(248, 250, 252, 0.72)';
    ctx.beginPath();
    ctx.roundRect(174, 964, 164, 10, 5);
    ctx.fill();

    // Diagonal glass specular reflection
    const sheen = ctx.createLinearGradient(0, 0, 420, 480);
    sheen.addColorStop(0, 'rgba(255,255,255,0.16)');
    sheen.addColorStop(0.45, 'rgba(255,255,255,0.04)');
    sheen.addColorStop(0.5, 'rgba(255,255,255,0)');
    ctx.fillStyle = sheen;
    ctx.fillRect(0, 0, 512, 1024);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createSolarPanelTexture(primaryHex: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#0a1f44';
    ctx.fillRect(0, 0, 512, 256);
    const cols = 8;
    const rows = 4;
    const cw = 512 / cols;
    const rh = 256 / rows;
    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        ctx.fillStyle = (r + c) % 2 === 0 ? '#0f2d63' : '#133776';
        ctx.fillRect(c * cw + 3, r * rh + 3, cw - 6, rh - 6);
        ctx.strokeStyle = `${primaryHex}66`;
        ctx.lineWidth = 1.5;
        ctx.strokeRect(c * cw + 3, r * rh + 3, cw - 6, rh - 6);
      }
    }
    // Gold collector busbars
    ctx.fillStyle = '#facc15';
    ctx.fillRect(0, 125, 512, 6);
    ctx.fillRect(253, 0, 6, 256);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createGlobeAlbedoTexture(
  highlightCountries: Array<string | { code: string; fillColor?: string }> = [],
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  const hlMap = new Map<string, string>();
  for (const entry of highlightCountries) {
    if (typeof entry === 'string') {
      hlMap.set(entry.toUpperCase(), '#ef4444');
    } else if (entry && typeof entry.code === 'string') {
      hlMap.set(entry.code.toUpperCase(), entry.fillColor || '#ef4444');
    }
  }
  if (ctx) {
    const ocean = ctx.createLinearGradient(0, 0, 0, 512);
    ocean.addColorStop(0, '#091b30');
    ocean.addColorStop(0.5, '#0c2744');
    ocean.addColorStop(1, '#08182b');
    ctx.fillStyle = ocean;
    ctx.fillRect(0, 0, 1024, 512);

    // Latitude / longitude lines
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.16)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 12; i += 1) {
      ctx.beginPath();
      ctx.moveTo((i / 12) * 1024, 0);
      ctx.lineTo((i / 12) * 1024, 512);
      ctx.stroke();
    }
    for (let j = 1; j < 6; j += 1) {
      ctx.beginPath();
      ctx.moveTo(0, (j / 6) * 512);
      ctx.lineTo(1024, (j / 6) * 512);
      ctx.stroke();
    }

    const landCodes = ['NA', 'SA', 'EU', 'AF', 'AS', 'AU', 'JP', 'TW', 'PH', 'KR', 'NG', 'GH', 'ZA', 'KE', 'EG', 'GB', 'FR', 'DE', 'IT', 'IN', 'US', 'BR'];
    for (const code of landCodes) {
      const poly = GEO_POLYGONS[code];
      if (!poly) continue;
      const hlColor = hlMap.get(code);
      for (const ring of poly.rings) {
        ctx.beginPath();
        ring.forEach(([lon, lat], idx) => {
          const x = ((lon + 180) / 360) * 1024;
          const y = ((90 - lat) / 180) * 512;
          if (idx === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        });
        ctx.closePath();
        ctx.fillStyle = hlColor ?? '#244766';
        ctx.fill();
        ctx.strokeStyle = hlColor ? '#fde047' : '#56ccf2';
        ctx.lineWidth = hlColor ? 2.4 : 1.3;
        ctx.stroke();
      }
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createWaferDieTexture(): THREE.CanvasTexture {
  return createMotionCanvasTexture(512, 512, ctx => {
    const grad = ctx.createLinearGradient(0, 0, 512, 512);
    grad.addColorStop(0, '#1e293b');
    grad.addColorStop(0.45, '#0f3d6e');
    grad.addColorStop(0.75, '#0c4a6e');
    grad.addColorStop(1, '#1e293b');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 512);
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
    ctx.lineWidth = 2;
    for (let x = 0; x <= 512; x += 32) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, 512);
      ctx.stroke();
    }
    for (let y = 0; y <= 512; y += 32) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(512, y);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(250, 204, 21, 0.42)';
    for (let x = 6; x < 512; x += 32) {
      for (let y = 6; y < 512; y += 32) ctx.fillRect(x, y, 20, 20);
    }
  });
}

export function resolveMotionThreePrimitiveId(primitive: string | undefined): MotionThreePrimitive {
  const requested = primitive ?? MOTION_LEGACY_ASSET_DEFAULTS.object3d;
  const asset = getMotionAssetById(requested);
  return asset?.domain === '3d' ? requested as MotionThreePrimitive : MOTION_LEGACY_ASSET_DEFAULTS.object3d;
}

export function computeThreeBundleKey(layer: MotionLayer): string {
  const mode =
    layer.kind === 'map-3d'
      ? layer.mapConfig?.style === 'globe-3d'
        ? 'globe'
        : 'terrain'
      : `obj:${layer.threeConfig?.primitive ?? 'silicon-wafer'}`;
  const cfgPart =
    layer.kind === 'map-3d'
      ? JSON.stringify({
          style: layer.mapConfig?.style ?? 'terrain-3d',
          region: layer.mapConfig?.region ?? 'taiwan-strait',
          centerLon: layer.mapConfig?.centerLon ?? null,
          centerLat: layer.mapConfig?.centerLat ?? null,
          highlights: layer.mapConfig?.highlightCountries ?? [],
          routes: layer.mapConfig?.routes ?? [],
          pins: layer.mapConfig?.pins?.slice(0, 2) ?? [],
        })
      : JSON.stringify({
          color: layer.color || '#38bdf8',
          primitive: layer.threeConfig?.primitive ?? MOTION_LEGACY_ASSET_DEFAULTS.object3d,
          lightingPreset: layer.threeConfig?.lightingPreset ?? 'studio',
          accentColor: layer.threeConfig?.accentColor ?? '#f97316',
          emissiveColor: layer.threeConfig?.emissiveColor ?? null,
          emissiveIntensity: layer.threeConfig?.emissiveIntensity ?? null,
          metalness: layer.threeConfig?.metalness ?? null,
          roughness: layer.threeConfig?.roughness ?? null,
          wireframe: Boolean(layer.threeConfig?.wireframe),
          spinSpeed: layer.threeConfig?.spinSpeed ?? 0.7,
          turntable: layer.threeConfig?.turntable ?? null,
          animationBehaviors: layer.threeConfig?.animationBehaviors ?? [],
          animationSeed: layer.threeConfig?.animationSeed ?? 0,
          postProcessing: layer.threeConfig?.postProcessing ?? null,
          gltfAsset: layer.threeConfig?.gltfAsset ? { id: layer.threeConfig.gltfAsset.id, version: layer.threeConfig.gltfAsset.version } : null,
          gltfAnimationName: layer.threeConfig?.gltfAnimationName ?? null,
        });
  return `${mode}:${layer.id}:${cfgPart}`;
}

/**
 * Deterministic Three.js 3D renderer for Motion Studio.
 * Renders 3D relief terrain maps, 3D orbital globes with glowing route splines,
 * and PBR composite 3D objects into an offscreen WebGL canvas that is composited
 * seamlessly into both live preview and deterministic MP4 export.
 */
export type MotionThreeQualityProfileId = 'performance' | 'balanced' | 'high' | 'production';

export interface MotionThreeRendererCapabilities {
  softwareRenderer: boolean;
  maxTextureSize: number;
  maxRenderbufferSize: number;
  maxSamples: number;
}

export interface MotionThreeQualityProfile {
  id: MotionThreeQualityProfileId;
  terrainSegments: number;
  sphereWidthSegments: number;
  sphereHeightSegments: number;
  environmentMap: boolean;
}

const MOTION_THREE_QUALITY_PROFILES: Record<MotionThreeQualityProfileId, MotionThreeQualityProfile> = {
  performance: { id: 'performance', terrainSegments: 32, sphereWidthSegments: 24, sphereHeightSegments: 16, environmentMap: false },
  balanced: { id: 'balanced', terrainSegments: 48, sphereWidthSegments: 32, sphereHeightSegments: 24, environmentMap: true },
  high: { id: 'high', terrainSegments: 72, sphereWidthSegments: 48, sphereHeightSegments: 32, environmentMap: true },
  production: { id: 'production', terrainSegments: 96, sphereWidthSegments: 64, sphereHeightSegments: 48, environmentMap: true },
};

const MOTION_THREE_QUALITY_ORDER: MotionThreeQualityProfileId[] = ['performance', 'balanced', 'high', 'production'];

export function getAdaptiveMotionThreeQualityProfile(
  current: MotionThreeQualityProfileId,
  averageFrameMs: number,
  sustainedFrames: number,
): MotionThreeQualityProfileId {
  if (!Number.isFinite(averageFrameMs) || sustainedFrames < 1) return current;
  const index = MOTION_THREE_QUALITY_ORDER.indexOf(current);
  if (averageFrameMs > 24 && sustainedFrames >= 30) {
    return MOTION_THREE_QUALITY_ORDER[Math.max(0, index - 1)];
  }
  if (averageFrameMs < 12 && sustainedFrames >= 120) {
    return MOTION_THREE_QUALITY_ORDER[Math.min(MOTION_THREE_QUALITY_ORDER.length - 2, index + 1)];
  }
  return current;
}

export function resolveMotionThreeQualityProfile(
  requested: MotionThreeQualityProfileId | 'auto',
  capabilities: MotionThreeRendererCapabilities,
): MotionThreeQualityProfile {
  const selected = requested === 'auto'
    ? capabilities.softwareRenderer ||
      capabilities.maxTextureSize < 4096 ||
      capabilities.maxRenderbufferSize < 4096 ||
      capabilities.maxSamples < 2
      ? 'performance'
      : capabilities.maxTextureSize >= 8192 &&
        capabilities.maxRenderbufferSize >= 8192 &&
        capabilities.maxSamples >= 4
        ? 'high'
        : 'balanced'
    : requested;
  return { ...MOTION_THREE_QUALITY_PROFILES[selected] };
}

export type MotionThreeLightingPresetId = MotionThreeLightingPreset;

export interface MotionThreeLightingRig {
  keyColor: number;
  keyIntensity: number;
  fillColor: number;
  groundColor: number;
  fillIntensity: number;
  rimColor: number;
  rimIntensity: number;
  keyPosition: [number, number, number];
  rimPosition: [number, number, number];
}

export const MOTION_THREE_LIGHTING_PRESETS: Record<MotionThreeLightingPresetId, MotionThreeLightingRig> = {
  studio: {
    keyColor: 0xffffff, keyIntensity: 2.2, fillColor: 0xdbeafe, groundColor: 0x1e293b,
    fillIntensity: 0.85, rimColor: 0x38bdf8, rimIntensity: 0.95, keyPosition: [6, 9, 6], rimPosition: [-7, 4, -6],
  },
  'editorial-warm': {
    keyColor: 0xfff0d6, keyIntensity: 2.2, fillColor: 0xdbeafe, groundColor: 0x1e293b,
    fillIntensity: 0.85, rimColor: 0xf97316, rimIntensity: 0.95, keyPosition: [6, 9, 6], rimPosition: [-7, 4, -6],
  },
  'night-radar': {
    keyColor: 0xbbe8ff, keyIntensity: 2.2, fillColor: 0x38bdf8, groundColor: 0x1e293b,
    fillIntensity: 0.85, rimColor: 0x38bdf8, rimIntensity: 0.95, keyPosition: [6, 9, 6], rimPosition: [-7, 4, -6],
  },
  'dramatic-noir': {
    keyColor: 0xf8fafc, keyIntensity: 2.8, fillColor: 0xdbeafe, groundColor: 0x090d16,
    fillIntensity: 0.35, rimColor: 0xe11d48, rimIntensity: 1.4, keyPosition: [8, 9, 6], rimPosition: [-7, 4, -6],
  },
  'cool-tech': {
    keyColor: 0xe0f2fe, keyIntensity: 2.2, fillColor: 0x38bdf8, groundColor: 0x1e293b,
    fillIntensity: 0.85, rimColor: 0x38bdf8, rimIntensity: 0.95, keyPosition: [6, 9, 6], rimPosition: [-7, 4, -6],
  },
  'architectural-daylight': {
    keyColor: 0xfff4dc, keyIntensity: 2.4, fillColor: 0xe0f2fe, groundColor: 0x475569,
    fillIntensity: 0.72, rimColor: 0x93c5fd, rimIntensity: 0.7, keyPosition: [7, 10, 5], rimPosition: [-6, 5, -5],
  },
  'scientific-clinical': {
    keyColor: 0xffffff, keyIntensity: 2.0, fillColor: 0xffffff, groundColor: 0x64748b,
    fillIntensity: 0.95, rimColor: 0x67e8f9, rimIntensity: 0.65, keyPosition: [5, 8, 7], rimPosition: [-6, 3, -5],
  },
  'soft-product': {
    keyColor: 0xfff8f0, keyIntensity: 1.75, fillColor: 0xe2e8f0, groundColor: 0x263142,
    fillIntensity: 1.05, rimColor: 0xf5d08a, rimIntensity: 0.72, keyPosition: [4.5, 7.5, 7.5], rimPosition: [-5.5, 4, -5],
  },
  'underwater-caustics': {
    keyColor: 0x67e8f9, keyIntensity: 1.55, fillColor: 0x0e7490, groundColor: 0x082f49,
    fillIntensity: 0.72, rimColor: 0x2dd4bf, rimIntensity: 1.25, keyPosition: [-3, 8, 2], rimPosition: [6, 2, -5],
  },
  'sunset-nature': {
    keyColor: 0xffb86b, keyIntensity: 2.05, fillColor: 0xfde68a, groundColor: 0x36513c,
    fillIntensity: 0.62, rimColor: 0xfb7185, rimIntensity: 0.88, keyPosition: [-6, 5, 4], rimPosition: [5, 4, -6],
  },
  'industrial-hard': {
    keyColor: 0xe2e8f0, keyIntensity: 2.8, fillColor: 0x64748b, groundColor: 0x111827,
    fillIntensity: 0.28, rimColor: 0xf97316, rimIntensity: 1.35, keyPosition: [7, 9, 1], rimPosition: [-7, 2, -3],
  },
};

export interface MotionThreeBloomSettings {
  strength: number;
  radius: number;
  threshold: number;
}

export function resolveMotionThreeBloomSettings(layer: MotionLayer): MotionThreeBloomSettings | null {
  const bloom = layer.kind === 'object-3d' ? layer.threeConfig?.postProcessing?.bloom : undefined;
  if (!bloom?.enabled) return null;
  const clamp = (value: number | undefined, fallback: number, min: number, max: number) =>
    Math.min(max, Math.max(min, Number.isFinite(value) ? value as number : fallback));
  const settings = {
    strength: clamp(bloom.strength, 0.45, 0, 2),
    radius: clamp(bloom.radius, 0.35, 0, 1),
    threshold: clamp(bloom.threshold, 0.82, 0, 1),
  };
  return settings.strength > 0 ? settings : null;
}

export interface MotionThreePostProcessingSettings {
  bloom: MotionThreeBloomSettings | null;
  contrast: number;
  saturation: number;
  warmth: number;
  vignette: number;
  enabled: boolean;
}

export function resolveMotionThreePostProcessingSettings(layer: MotionLayer): MotionThreePostProcessingSettings {
  const colorGrade = layer.kind === 'object-3d' ? layer.threeConfig?.postProcessing?.colorGrade : undefined;
  const finiteClamp = (value: number | undefined, fallback: number, min: number, max: number) =>
    Math.min(max, Math.max(min, Number.isFinite(value) ? value as number : fallback));
  const bloom = resolveMotionThreeBloomSettings(layer);
  const contrast = finiteClamp(colorGrade?.contrast, 1, 0.5, 1.5);
  const saturation = finiteClamp(colorGrade?.saturation, 1, 0, 2);
  const warmth = finiteClamp(colorGrade?.warmth, 0, -1, 1);
  const vignette = finiteClamp(colorGrade?.vignette, 0, 0, 1);
  return {
    bloom,
    contrast,
    saturation,
    warmth,
    vignette,
    enabled: Boolean(bloom) || contrast !== 1 || saturation !== 1 || warmth !== 0 || vignette > 0,
  };
}

const MOTION_THREE_COLOR_GRADE_SHADER = {
  uniforms: {
    tDiffuse: { value: null },
    contrast: { value: 1 },
    saturation: { value: 1 },
    warmth: { value: 0 },
    vignette: { value: 0 },
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform float contrast;
    uniform float saturation;
    uniform float warmth;
    uniform float vignette;
    varying vec2 vUv;
    void main() {
      vec4 source = texture2D(tDiffuse, vUv);
      vec3 colour = source.rgb;
      float luminance = dot(colour, vec3(0.2126, 0.7152, 0.0722));
      colour = mix(vec3(luminance), colour, saturation);
      colour = (colour - 0.5) * contrast + 0.5;
      colour.r += warmth * 0.055;
      colour.b -= warmth * 0.055;
      float radial = distance(vUv, vec2(0.5));
      float vignetteMask = 1.0 - smoothstep(0.22, 0.76, radial);
      colour *= 1.0 - vignette * (1.0 - vignetteMask);
      gl_FragColor = vec4(clamp(colour, 0.0, 1.0), source.a);
    }
  `,
};

export const MOTION_THREE_HDRI_SLUG_BY_LIGHTING_PRESET: Partial<Record<MotionThreeLightingPresetId, string>> = {
  // The procedural RoomEnvironment is the production-safe default studio rig.
  // External HDRIs remain opt-in until their human review is approved.
  'soft-product': 'studio_small_09',
  'scientific-clinical': 'studio_small_08',
  'cool-tech': 'studio_small_08',
  'industrial-hard': 'industrial_workshop_foundry',
  'architectural-daylight': 'kloppenheim_06',
  'sunset-nature': 'kloppenheim_06',
  'editorial-warm': 'photo_studio_loft_hall',
};

export function getMotionThreeHdriSlugForLightingPreset(
  preset: MotionThreeLightingPresetId | undefined,
): string | null {
  if (!preset) return MOTION_THREE_HDRI_SLUG_BY_LIGHTING_PRESET.studio ?? null;
  return MOTION_THREE_HDRI_SLUG_BY_LIGHTING_PRESET[preset] ?? null;
}

export function resolveMotionThreeHdriUrl(slug: string, appOrigin?: string): string {
  const path = `/assets/motion/hdri/${slug}.hdr`;
  if (!appOrigin) return path;
  try {
    return new URL(path, appOrigin).toString();
  } catch {
    return path;
  }
}

export interface MotionProductMaterialSpec {
  id: 'anodized-metal' | 'pebbled-leather' | 'woven-fabric' | 'matte-polymer';
  label: string;
  metalness: number;
  roughness: number;
  parts: string[];
}

export const MOTION_HEADPHONE_MATERIAL_PROFILES: readonly MotionProductMaterialSpec[] = [
  {
    id: 'anodized-metal',
    label: 'Anodized Brushed Metal',
    metalness: 0.88,
    roughness: 0.24,
    parts: ['yoke', 'hinge', 'slider-rail', 'outer-accent-ring', 'center-medallion'],
  },
  {
    id: 'pebbled-leather',
    label: 'Pebbled Stitched Leather',
    metalness: 0.03,
    roughness: 0.74,
    parts: ['headband-outer-wrap', 'headband-inner-pad', 'earcup-cushions'],
  },
  {
    id: 'woven-fabric',
    label: 'Woven Acoustic Fabric',
    metalness: 0.0,
    roughness: 0.9,
    parts: ['inner-driver-baffle', 'acoustic-mesh-grille'],
  },
  {
    id: 'matte-polymer',
    label: 'Satin Acoustic Polymer',
    metalness: 0.22,
    roughness: 0.44,
    parts: ['closed-back-shell', 'hinge-collar', 'acoustic-vent-rim'],
  },
];

export function createMotionStandardMaterial(
  options: THREE.MeshStandardMaterialParameters = {},
): THREE.MeshStandardMaterial {
  const clampUnit = (value: number, fallback: number) =>
    Math.min(1, Math.max(0, Number.isFinite(value) ? value : fallback));
  const emissiveIntensity = options.emissiveIntensity;
  const envMapIntensity = options.envMapIntensity;
  return new THREE.MeshStandardMaterial({
    ...options,
    roughness: clampUnit(options.roughness ?? 0.5, 0.5),
    metalness: clampUnit(options.metalness ?? 0, 0),
    envMapIntensity: Number.isFinite(envMapIntensity) ? Math.max(0, envMapIntensity as number) : 1,
    ...(emissiveIntensity !== undefined
      ? { emissiveIntensity: Number.isFinite(emissiveIntensity) ? Math.max(0, Math.min(8, emissiveIntensity)) : 1 }
      : {}),
  });
}

export function estimateMotionThreeSceneGpuBytes(scene: THREE.Scene): number {
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  const textures = new Set<THREE.Texture>();
  const buffers = new Set<ArrayBufferLike>();
  let bytes = 0;
  const addBufferBytes = (array: ArrayBufferView | undefined) => {
    if (!array || buffers.has(array.buffer)) return;
    buffers.add(array.buffer);
    bytes += array.buffer.byteLength;
  };
  scene.traverse(object => {
    const mesh = object as THREE.Mesh;
    if (!mesh.isMesh) return;
    if (mesh.geometry && !geometries.has(mesh.geometry)) {
      geometries.add(mesh.geometry);
      for (const attribute of Object.values(mesh.geometry.attributes)) {
        const item = attribute as THREE.BufferAttribute & { data?: THREE.InterleavedBuffer };
        addBufferBytes(item.array ?? item.data?.array);
      }
      if (mesh.geometry.index) addBufferBytes(mesh.geometry.index.array);
    }
    const list = Array.isArray(mesh.material) ? mesh.material : mesh.material ? [mesh.material] : [];
    for (const material of list) {
      if (materials.has(material)) continue;
      materials.add(material);
      for (const value of Object.values(material)) {
        if (value && typeof value === 'object' && (value as THREE.Texture).isTexture) {
          const texture = value as THREE.Texture;
          if (textures.has(texture)) continue;
          textures.add(texture);
          const image = texture.image as { width?: number; height?: number; data?: ArrayBufferView } | undefined;
          if (image?.data && ArrayBuffer.isView(image.data)) {
            bytes += texture.generateMipmaps ? Math.ceil(image.data.byteLength * 4 / 3) : image.data.byteLength;
          }
          else if (image?.width && image?.height) {
            const textureBytes = image.width * image.height * 4;
            bytes += texture.generateMipmaps ? Math.ceil(textureBytes * 4 / 3) : textureBytes;
          }
        }
      }
    }
  });
  return bytes;
}

export interface MotionThreeFrameTimingSummary {
  sampleCount: number;
  averageMs: number;
  p95Ms: number;
}

export function summarizeMotionThreeFrameTimings(samples: readonly number[]): MotionThreeFrameTimingSummary {
  const valid = samples.filter(value => Number.isFinite(value) && value >= 0).sort((a, b) => a - b);
  if (!valid.length) return { sampleCount: 0, averageMs: 0, p95Ms: 0 };
  const averageMs = valid.reduce((sum, value) => sum + value, 0) / valid.length;
  const p95Index = Math.min(valid.length - 1, Math.ceil(valid.length * 0.95) - 1);
  return { sampleCount: valid.length, averageMs, p95Ms: valid[p95Index] };
}

export interface MotionThreeRendererDiagnostics {
  available: boolean;
  qualityProfile: MotionThreeQualityProfileId;
  pixelRatio: number;
  renderTarget: { width: number; height: number };
  cachedBundles: number;
  estimatedBundleGpuBytes: number;
  bundleGpuBudgetBytes: number;
  frameTiming: MotionThreeFrameTimingSummary;
  sharedGpuBytes: number;
  pmremGpuBytes: number;
  postProcessingGpuBytes: number;
  gltfCache: { entryCount: number; usedBytes: number; maxBytes: number; leasedEntries: number; loadErrors: number };
  renderer: {
    drawCalls: number;
    triangles: number;
    points: number;
    geometries: number;
    textures: number;
    maxTextureSize: number;
    maxRenderbufferSize: number;
  } | null;
}

export function estimateMotionThreeRenderTargetGpuBytes(
  width: number,
  height: number,
  bytesPerPixel = 8,
  includeDepthBuffer = false,
): number {
  if (![width, height, bytesPerPixel].every(Number.isFinite) || width <= 0 || height <= 0 || bytesPerPixel <= 0) return 0;
  const pixelCount = Math.ceil(width) * Math.ceil(height);
  return Math.ceil(pixelCount * (bytesPerPixel + (includeDepthBuffer ? 4 : 0)));
}

export const MOTION_THREE_RENDER_PIXEL_RATIO = 1;

export function normalizeMotionThreeRenderTargetSize(width: number, height: number): { width: number; height: number } {
  const normalize = (value: number) => Math.min(8192, Math.max(64, Number.isFinite(value) ? Math.round(value) : 64));
  return { width: normalize(width), height: normalize(height) };
}

export interface MotionThreeEnvironmentPreparationResult {
  loaded: number;
  presets: string[];
  slugs: string[];
  rejectedSlugs: string[];
  fallbackSlugs: string[];
  fallbackUsed: boolean;
  errors: string[];
}

export interface MotionThreeRendererOptions {
  qualityProfile?: MotionThreeQualityProfileId | 'auto';
  /**
   * Non-production capability token permitting visual inspection of allowlisted
   * `pending` GLTF models and HDRIs without mutating any manifest.
   * Ignored in production builds and whenever invalid/forged.
   */
  localReviewPreview?: MotionLocalReviewPreviewSession | null;
  /** Optional HDRI manifest registry override (defaults to canonical ingestion manifest). */
  hdriManifestEntries?: readonly MotionHdriManifestEntry[];
}

function createAbortError(message = 'Operation aborted.'): Error {
  const err = new Error(message);
  err.name = 'AbortError';
  return err;
}

export class MotionThreeRenderer {
  private canvas: HTMLCanvasElement;
  private renderer: THREE.WebGLRenderer | null = null;
  private pmremEnv: THREE.Texture | null = null;
  private readonly hdriEnvironments = new Map<string, THREE.Texture>();
  private readonly hdriLoads = new Map<string, Promise<THREE.Texture | null>>();
  private readonly hdriLoadErrors = new Map<string, string>();
  private readonly hdriManifestEntries: readonly MotionHdriManifestEntry[];
  private readonly localReviewPreview: MotionLocalReviewPreviewSession | null;
  private environmentGeneration = 0;
  private bundles = new Map<string, CachedSceneBundle>();
  private bundleMemoryBytes = 0;
  private readonly maxBundleMemoryBytes = 256 * 1024 * 1024;
  private readonly gltfAssetCache = new MotionGltfAssetCache(256 * 1024 * 1024);
  private readonly gltfLeases = new Map<string, MotionGltfAssetCacheLease>();
  private readonly gltfLayerIdsByKey = new Map<string, Set<string>>();
  private gltfPrepareGeneration = 0;
  private readonly gltfLoadErrors = new Map<string, string>();
  private qualityProfile: MotionThreeQualityProfile = MOTION_THREE_QUALITY_PROFILES.balanced;
  private readonly requestedQualityProfile: MotionThreeQualityProfileId | 'auto';
  private readonly reusableOrthoCamera = new THREE.OrthographicCamera(-5, 5, 5, -5, 0.05, 250);
  private frameDurationsMs: number[] = [];
  private bloomComposer: EffectComposer | null = null;
  private bloomRenderPass: RenderPass | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private colorGradePass: ShaderPass | null = null;
  private bloomOutputPass: OutputPass | null = null;
  private bloomComposerSize: { width: number; height: number } | null = null;
  private slowFrameStreak = 0;
  private fastFrameStreak = 0;
  private available = true;
  private handleContextLost: (event: Event) => void;
  private handleContextRestored: () => void;

  constructor(options: MotionThreeRendererOptions = {}) {
    this.requestedQualityProfile = options.qualityProfile ?? 'auto';
    this.localReviewPreview = isValidMotionLocalReviewPreviewSession(options.localReviewPreview)
      ? options.localReviewPreview
      : null;
    this.hdriManifestEntries = options.hdriManifestEntries ?? MOTION_HDRI_INGESTION_MANIFEST;
    this.canvas = document.createElement('canvas');
    this.canvas.width = 640;
    this.canvas.height = 360;

    this.handleContextLost = (event: Event) => {
      event.preventDefault();
      this.available = false;
      this.disposeBundlesAndEnv();
    };

    this.handleContextRestored = () => {
      if (!this.renderer) return;
      this.rebuildEnvironment();
      this.available = true;
    };

    try {
      const renderer = new THREE.WebGLRenderer({
        canvas: this.canvas,
        antialias: true,
        alpha: true,
        preserveDrawingBuffer: true,
        powerPreference: 'high-performance',
      });
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.08;
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      const gl = renderer.getContext();
      const softwareRenderer = isSoftwareRenderer(gl);
      this.qualityProfile = resolveMotionThreeQualityProfile(this.requestedQualityProfile, {
        softwareRenderer,
        maxTextureSize: gl.getParameter(gl.MAX_TEXTURE_SIZE),
        maxRenderbufferSize: gl.getParameter(gl.MAX_RENDERBUFFER_SIZE),
        maxSamples: 'MAX_SAMPLES' in gl
          ? gl.getParameter((gl as WebGL2RenderingContext).MAX_SAMPLES) ?? 0
          : 0,
      });
      // This renderer feeds deterministic project-resolution frames into the 2D compositor.
      // Device pixel ratio belongs to the editor's CSS presentation layer, not this export canvas.
      // Keeping the drawing buffer at 1:1 also prevents setSize() from being re-triggered every frame
      // when canvas.width/height are compared with logical project dimensions.
      renderer.setPixelRatio(MOTION_THREE_RENDER_PIXEL_RATIO);

      this.renderer = renderer;
      this.rebuildEnvironment();

      this.canvas.addEventListener('webglcontextlost', this.handleContextLost);
      this.canvas.addEventListener('webglcontextrestored', this.handleContextRestored);
    } catch {
      this.available = false;
      this.renderer = null;
    }
  }

  private rebuildEnvironment(): void {
    if (!this.renderer) return;
    if (!this.qualityProfile.environmentMap) {
      if (this.pmremEnv) this.pmremEnv.dispose();
      this.pmremEnv = null;
      return;
    }
    if (this.pmremEnv) {
      this.pmremEnv.dispose();
      this.pmremEnv = null;
    }

    let pmrem: THREE.PMREMGenerator | null = null;
    let roomEnv: RoomEnvironment | null = null;
    try {
      pmrem = new THREE.PMREMGenerator(this.renderer);
      roomEnv = new RoomEnvironment();
      this.pmremEnv = pmrem.fromScene(roomEnv, 0.04).texture;
    } catch {
      this.pmremEnv = null;
    } finally {
      // Both helpers own GPU resources even when PMREM generation fails midway.
      try {
        roomEnv?.dispose();
      } catch {
        // Context loss can make cleanup fail; continue releasing the generator.
      }
      try {
        pmrem?.dispose();
      } catch {
        // Ignore individual GPU cleanup errors after context loss.
      }
    }
  }

  private disposeBundle(bundle: CachedSceneBundle): void {
    for (const fn of bundle.disposables) {
      try {
        fn();
      } catch {
        // Ignore individual GPU cleanup errors after context loss
      }
    }
    this.bundleMemoryBytes = Math.max(0, this.bundleMemoryBytes - (bundle.estimatedGpuBytes ?? 0));
    bundle.estimatedGpuBytes = 0;
    bundle.scene.clear();
  }

  private disposeBloomPipeline(): void {
    this.bloomPass?.dispose();
    this.colorGradePass?.dispose();
    this.bloomOutputPass?.dispose();
    this.bloomComposer?.dispose();
    this.bloomComposer = null;
    this.bloomRenderPass = null;
    this.bloomPass = null;
    this.colorGradePass = null;
    this.bloomOutputPass = null;
    this.bloomComposerSize = null;
  }

  private renderWithPostProcessing(
    scene: THREE.Scene,
    camera: THREE.Camera,
    width: number,
    height: number,
    settings: MotionThreePostProcessingSettings,
  ): void {
    if (!this.renderer) return;
    if (!this.bloomComposer || !this.bloomRenderPass || !this.colorGradePass || !this.bloomOutputPass) {
      this.bloomComposer = new EffectComposer(this.renderer);
      this.bloomRenderPass = new RenderPass(scene, camera);
      this.colorGradePass = new ShaderPass(MOTION_THREE_COLOR_GRADE_SHADER);
      this.bloomOutputPass = new OutputPass();
      this.bloomComposer.addPass(this.bloomRenderPass);
      this.bloomComposer.addPass(this.colorGradePass);
      this.bloomComposer.addPass(this.bloomOutputPass);
      this.bloomComposerSize = { width, height };
    } else {
      this.bloomRenderPass.scene = scene;
      this.bloomRenderPass.camera = camera;
      if (this.bloomComposerSize?.width !== width || this.bloomComposerSize?.height !== height) {
        this.bloomComposer.setSize(width, height);
        this.bloomComposerSize = { width, height };
      }
    }

    if (settings.bloom && !this.bloomPass) {
      this.bloomPass = new UnrealBloomPass(
        new THREE.Vector2(width, height),
        settings.bloom.strength,
        settings.bloom.radius,
        settings.bloom.threshold,
      );
      this.bloomComposer.insertPass(this.bloomPass, 1);
    } else if (!settings.bloom && this.bloomPass) {
      this.bloomComposer.removePass(this.bloomPass);
      this.bloomPass.dispose();
      this.bloomPass = null;
    }
    if (this.bloomPass && settings.bloom) {
      this.bloomPass.strength = settings.bloom.strength;
      this.bloomPass.radius = settings.bloom.radius;
      this.bloomPass.threshold = settings.bloom.threshold;
    }
    if (this.colorGradePass) {
      this.colorGradePass.uniforms.contrast.value = settings.contrast;
      this.colorGradePass.uniforms.saturation.value = settings.saturation;
      this.colorGradePass.uniforms.warmth.value = settings.warmth;
      this.colorGradePass.uniforms.vignette.value = settings.vignette;
    }
    this.bloomComposer.render();
  }

  private disposeBundlesAndEnv(): void {
    this.disposeBloomPipeline();
    for (const bundle of this.bundles.values()) {
      this.disposeBundle(bundle);
    }
    this.bundles.clear();
    this.environmentGeneration += 1;
    if (this.pmremEnv) {
      this.pmremEnv.dispose();
      this.pmremEnv = null;
    }
    for (const environment of this.hdriEnvironments.values()) environment.dispose();
    this.hdriEnvironments.clear();
    this.hdriLoads.clear();
    this.hdriLoadErrors.clear();
  }

  private invalidateLayerBundle(layerId: string): void {
    const token = `:${layerId}:`;
    for (const [key, bundle] of this.bundles.entries()) {
      if (!key.includes(token)) continue;
      this.disposeBundle(bundle);
      this.bundles.delete(key);
    }
  }

  async prepareGltfAssets(
    layers: readonly MotionLayer[],
    appOrigin = typeof window !== 'undefined' ? window.location.origin : '',
    options: { signal?: AbortSignal } = {},
  ): Promise<{ loaded: number; errors: string[] }> {
    if (options.signal?.aborted) throw createAbortError('GLTF asset preparation aborted.');
    const requested = new Map<string, { entry: NonNullable<NonNullable<MotionLayer['threeConfig']>['gltfAsset']>; layerIds: string[] }>();
    const manifestConflicts = new Map<string, string>();
    for (const layer of layers) {
      const entry = layer.visible && layer.kind === 'object-3d' ? layer.threeConfig?.gltfAsset : undefined;
      if (!entry) continue;
      const key = `${entry.id}@${entry.version}`;
      const existing = requested.get(key);
      if (existing && getMotionGltfResourceFingerprint(existing.entry) !== getMotionGltfResourceFingerprint(entry)) {
        manifestConflicts.set(key, `Conflicting manifests use the same 3D asset identity ${key}; increment the version for changed source or normalization settings.`);
        requested.delete(key);
        continue;
      }
      if (manifestConflicts.has(key)) continue;
      if (existing) existing.layerIds.push(layer.id);
      else requested.set(key, { entry, layerIds: [layer.id] });
    }

    const requestedKeys = new Set(requested.keys());
    const generation = ++this.gltfPrepareGeneration;
    const errors: string[] = [...manifestConflicts.values()];
    for (const [key, message] of manifestConflicts) this.gltfLoadErrors.set(key, message);
    let loaded = 0;
    for (const [key, item] of requested) {
      if (options.signal?.aborted) throw createAbortError('GLTF asset preparation aborted.');
      if (generation !== this.gltfPrepareGeneration) break;
      const nextLayerIds = new Set(item.layerIds);
      for (const previousLayerId of this.gltfLayerIdsByKey.get(key) ?? []) {
        if (!nextLayerIds.has(previousLayerId)) this.invalidateLayerBundle(previousLayerId);
      }
      this.gltfLayerIdsByKey.set(key, nextLayerIds);
      if (this.gltfLoadErrors.get(key)?.startsWith('Conflicting manifests use the same 3D asset identity')) {
        this.gltfLoadErrors.delete(key);
      }
      if (this.gltfLeases.has(key) || this.gltfLoadErrors.has(key)) continue;
      try {
        const lease = await this.gltfAssetCache.acquire(item.entry, {
          appOrigin,
          localReviewPreview: this.localReviewPreview,
        });
        if (options.signal?.aborted) {
          lease.release();
          throw createAbortError('GLTF asset preparation aborted.');
        }
        if (generation !== this.gltfPrepareGeneration || !requestedKeys.has(key)) {
          lease.release();
          continue;
        }
        if (!this.gltfLeases.has(key)) {
          this.gltfLeases.set(key, lease);
          loaded += 1;
          for (const layerId of this.gltfLayerIdsByKey.get(key) ?? []) this.invalidateLayerBundle(layerId);
        }
        this.gltfLoadErrors.delete(key);
      } catch (error) {
        if (error instanceof Error && error.name === 'AbortError') throw error;
        if (generation !== this.gltfPrepareGeneration) continue;
        const message = error instanceof Error ? error.message : 'Unknown GLTF loading error.';
        this.gltfLoadErrors.set(key, message);
        errors.push(`${item.entry.id}: ${message}`);
      }
    }

    for (const [key, lease] of this.gltfLeases.entries()) {
      if (generation !== this.gltfPrepareGeneration || requestedKeys.has(key)) continue;
      for (const layerId of this.gltfLayerIdsByKey.get(key) ?? []) this.invalidateLayerBundle(layerId);
      lease.release();
      this.gltfLeases.delete(key);
      this.gltfLayerIdsByKey.delete(key);
    }
    for (const key of this.gltfLoadErrors.keys()) {
      if (generation === this.gltfPrepareGeneration && !requestedKeys.has(key) && !manifestConflicts.has(key)) this.gltfLoadErrors.delete(key);
    }
    for (const key of this.gltfLayerIdsByKey.keys()) {
      if (generation === this.gltfPrepareGeneration && !requestedKeys.has(key)) this.gltfLayerIdsByKey.delete(key);
    }
    return { loaded, errors };
  }

  retryGltfAsset(assetId: string, version: string): void {
    const key = `${assetId}@${version}`;
    this.gltfLoadErrors.delete(key);
  }

  getGltfAnimationNames(assetId: string, version: string): string[] {
    return this.gltfLeases.get(`${assetId}@${version}`)?.asset.animationNames ?? [];
  }

  getGltfLoadErrors(): string[] {
    return [...this.gltfLoadErrors.entries()].map(([key, message]) => `${key}: ${message}`);
  }

  getGltfLoadErrorForLayer(layer: MotionLayer): string | null {
    const entry = layer.kind === 'object-3d' ? layer.threeConfig?.gltfAsset : undefined;
    if (!entry) return null;
    const key = `${entry.id}@${entry.version}`;
    if (this.gltfLeases.has(key)) return null;
    return this.gltfLoadErrors.get(key) ?? (entry.reviewStatus !== 'approved'
      ? `3D asset "${entry.id}" is not approved for use (review status: ${entry.reviewStatus}).`
      : null);
  }

  isGltfAssetLoaded(assetId: string, version: string): boolean {
    return this.gltfLeases.has(`${assetId}@${version}`);
  }

  getLoadedHdriSlugs(): string[] {
    return [...this.hdriEnvironments.keys()];
  }

  getHdriLoadErrors(): string[] {
    return [...this.hdriLoadErrors.entries()].map(([slug, message]) => `${slug}: ${message}`);
  }

  /**
   * Deterministically preloads and bakes PMREM HDRI environments for all visible 3D layers
   * before preview or offline export renders frame 0, enforcing HDRI review status and
   * reporting any review rejection or load failure honestly instead of silently claiming success.
   */
  async prepareEnvironmentAssets(
    layers: readonly MotionLayer[],
    appOrigin = typeof window !== 'undefined' ? window.location.origin : '',
    options: { signal?: AbortSignal } = {},
  ): Promise<MotionThreeEnvironmentPreparationResult> {
    if (options.signal?.aborted) throw createAbortError('HDRI environment preparation aborted.');
    if (!this.renderer || !this.qualityProfile.environmentMap) {
      return {
        loaded: 0,
        presets: [],
        slugs: [],
        rejectedSlugs: [],
        fallbackSlugs: [],
        fallbackUsed: false,
        errors: [],
      };
    }
    const presetSlugs = new Map<string, MotionThreeLightingPresetId>();
    for (const layer of layers) {
      if (!layer.visible || (layer.kind !== 'object-3d' && layer.kind !== 'map-3d')) continue;
      const preset: MotionThreeLightingPresetId =
        layer.kind === 'map-3d' ? 'night-radar' : (layer.threeConfig?.lightingPreset ?? 'studio');
      const slug = getMotionThreeHdriSlugForLightingPreset(preset);
      if (slug && !presetSlugs.has(slug)) {
        presetSlugs.set(slug, preset);
      }
    }
    const errors: string[] = [];
    const loadedSlugs: string[] = [];
    const rejectedSlugs: string[] = [];
    const fallbackSlugs: string[] = [];
    const presets: string[] = [];
    let newlyLoaded = 0;

    for (const [slug, preset] of presetSlugs.entries()) {
      if (options.signal?.aborted) throw createAbortError('HDRI environment preparation aborted.');
      presets.push(preset);
      const alreadyLoaded = this.hdriEnvironments.has(slug);
      const manifestEntry = findMotionHdriManifestBySlug(slug, this.hdriManifestEntries);
      try {
        assertMotionHdriManifestUsable(manifestEntry, slug, {
          localReviewPreview: this.localReviewPreview,
        });
      } catch (gateError) {
        const reason = gateError instanceof Error ? gateError.message : `HDRI "${slug}" failed review gate.`;
        this.hdriLoadErrors.set(slug, reason);
        rejectedSlugs.push(slug);
        fallbackSlugs.push(slug);
        errors.push(`${reason} Using procedural studio PMREM fallback.`);
        continue;
      }

      const env = await this.loadHdriEnvironmentBySlug(slug, appOrigin, options.signal);
      if (options.signal?.aborted) throw createAbortError('HDRI environment preparation aborted.');
      if (env) {
        this.hdriLoadErrors.delete(slug);
        loadedSlugs.push(slug);
        if (!alreadyLoaded) newlyLoaded += 1;
        for (const bundle of this.bundles.values()) {
          const bundlePreset = bundle.scene.userData.motionLightingPreset as MotionThreeLightingPresetId | undefined;
          if (getMotionThreeHdriSlugForLightingPreset(bundlePreset) === slug) {
            bundle.scene.environment = env;
          }
        }
      } else {
        const failureDetail = this.hdriLoadErrors.get(slug) ?? `HDRI environment "${slug}" could not be loaded.`;
        fallbackSlugs.push(slug);
        errors.push(`${failureDetail} Using procedural studio PMREM fallback.`);
      }
    }

    return {
      loaded: newlyLoaded,
      presets,
      slugs: loadedSlugs,
      rejectedSlugs,
      fallbackSlugs,
      fallbackUsed: fallbackSlugs.length > 0,
      errors,
    };
  }

  isAvailable(): boolean {
    return this.available && Boolean(this.renderer);
  }

  getQualityProfile(): MotionThreeQualityProfile {
    return { ...this.qualityProfile };
  }

  private estimateSharedGpuResources(): { sharedGpuBytes: number; pmremGpuBytes: number; postProcessingGpuBytes: number } {
    const estimateEnvBytes = (texture: THREE.Texture | null | undefined): number => {
      const image = texture?.image as { width?: number; height?: number } | undefined;
      return image?.width && image?.height
        ? estimateMotionThreeRenderTargetGpuBytes(image.width, image.height, 8)
        : 0;
    };
    let pmremGpuBytes = estimateEnvBytes(this.pmremEnv);
    for (const hdriTex of this.hdriEnvironments.values()) {
      pmremGpuBytes += estimateEnvBytes(hdriTex);
    }
    const targets = new Set<THREE.WebGLRenderTarget>();
    if (this.bloomComposer) {
      targets.add(this.bloomComposer.readBuffer);
      targets.add(this.bloomComposer.writeBuffer);
    }
    const bloomTargets = this.bloomPass as (UnrealBloomPass & {
      renderTargetsHorizontal?: THREE.WebGLRenderTarget[];
      renderTargetsVertical?: THREE.WebGLRenderTarget[];
    }) | null;
    bloomTargets?.renderTargetsHorizontal?.forEach(target => targets.add(target));
    bloomTargets?.renderTargetsVertical?.forEach(target => targets.add(target));
    let postProcessingGpuBytes = 0;
    for (const target of targets) {
      const bytesPerPixel = target.texture.type === THREE.FloatType ? 16
        : target.texture.type === THREE.HalfFloatType ? 8
        : 4;
      postProcessingGpuBytes += estimateMotionThreeRenderTargetGpuBytes(
        target.width,
        target.height,
        bytesPerPixel,
        target.depthBuffer,
      );
    }
    return {
      sharedGpuBytes: pmremGpuBytes + postProcessingGpuBytes,
      pmremGpuBytes,
      postProcessingGpuBytes,
    };
  }

  getDiagnostics(): MotionThreeRendererDiagnostics {
    const frameTiming = summarizeMotionThreeFrameTimings(this.frameDurationsMs);
    const sharedGpu = this.estimateSharedGpuResources();
    if (!this.renderer) {
      return {
        available: false,
        qualityProfile: this.qualityProfile.id,
        pixelRatio: MOTION_THREE_RENDER_PIXEL_RATIO,
        renderTarget: { width: this.canvas.width, height: this.canvas.height },
        cachedBundles: this.bundles.size,
        estimatedBundleGpuBytes: this.bundleMemoryBytes,
        bundleGpuBudgetBytes: this.maxBundleMemoryBytes,
        frameTiming,
        ...sharedGpu,
        gltfCache: { ...this.gltfAssetCache.getStats(), loadErrors: this.gltfLoadErrors.size },
        renderer: null,
      };
    }
    const drawingBuffer = this.renderer.getDrawingBufferSize(new THREE.Vector2());
    const gl = this.renderer.getContext();
    return {
      available: this.isAvailable(),
      qualityProfile: this.qualityProfile.id,
      pixelRatio: this.renderer.getPixelRatio(),
      renderTarget: { width: drawingBuffer.x, height: drawingBuffer.y },
      cachedBundles: this.bundles.size,
      estimatedBundleGpuBytes: this.bundleMemoryBytes,
      bundleGpuBudgetBytes: this.maxBundleMemoryBytes,
      frameTiming,
      ...sharedGpu,
      gltfCache: { ...this.gltfAssetCache.getStats(), loadErrors: this.gltfLoadErrors.size },
      renderer: {
        drawCalls: this.renderer.info.render.calls,
        triangles: this.renderer.info.render.triangles,
        points: this.renderer.info.render.points,
        geometries: this.renderer.info.memory.geometries,
        textures: this.renderer.info.memory.textures,
        maxTextureSize: gl.getParameter(gl.MAX_TEXTURE_SIZE),
        maxRenderbufferSize: gl.getParameter(gl.MAX_RENDERBUFFER_SIZE),
      },
    };
  }

  private adaptQualityToMeasuredPerformance(frameDurationMs: number): void {
    if (!Number.isFinite(frameDurationMs)) return;
    this.frameDurationsMs.push(frameDurationMs);
    if (this.frameDurationsMs.length > 30) this.frameDurationsMs.shift();
    if (this.requestedQualityProfile !== 'auto' || this.frameDurationsMs.length < 30) return;

    const averageFrameMs = this.frameDurationsMs.reduce((sum, duration) => sum + duration, 0) / this.frameDurationsMs.length;
    this.slowFrameStreak = averageFrameMs > 24 ? this.slowFrameStreak + 1 : 0;
    this.fastFrameStreak = averageFrameMs < 12 ? this.fastFrameStreak + 1 : 0;
    const nextId = getAdaptiveMotionThreeQualityProfile(
      this.qualityProfile.id,
      averageFrameMs,
      this.slowFrameStreak || this.fastFrameStreak,
    );
    if (nextId === this.qualityProfile.id) return;

    this.qualityProfile = { ...MOTION_THREE_QUALITY_PROFILES[nextId] };
    this.slowFrameStreak = 0;
    this.fastFrameStreak = 0;
    this.frameDurationsMs = [];
    this.disposeBundlesAndEnv();
    this.rebuildEnvironment();
  }

  private async loadHdriEnvironmentBySlug(
    slug: string,
    appOrigin = typeof window !== 'undefined' ? window.location.origin : '',
    signal?: AbortSignal,
  ): Promise<THREE.Texture | null> {
    if (signal?.aborted) throw createAbortError('HDRI environment load aborted.');
    if (!this.renderer || !this.qualityProfile.environmentMap) return null;

    // Enforce HDRI review status on every load path (both prepareEnvironmentAssets and lazy createLighting).
    const manifestEntry = findMotionHdriManifestBySlug(slug, this.hdriManifestEntries);
    try {
      assertMotionHdriManifestUsable(manifestEntry, slug, {
        localReviewPreview: this.localReviewPreview,
      });
    } catch (gateError) {
      const reason = gateError instanceof Error ? gateError.message : `HDRI "${slug}" failed review gate.`;
      this.hdriLoadErrors.set(slug, reason);
      return null;
    }

    const generation = this.environmentGeneration;
    const cached = this.hdriEnvironments.get(slug);
    if (cached) return cached;
    let loading = this.hdriLoads.get(slug);
    if (!loading) {
      const url = resolveMotionThreeHdriUrl(slug, appOrigin);
      loading = (async () => {
        let source: THREE.DataTexture | null = null;
        let generator: THREE.PMREMGenerator | null = null;
        try {
          source = await new RGBELoader().loadAsync(url);
          source.mapping = THREE.EquirectangularReflectionMapping;
          if (!this.renderer || generation !== this.environmentGeneration) return null;
          generator = new THREE.PMREMGenerator(this.renderer);
          generator.compileEquirectangularShader();
          const baked = generator.fromEquirectangular(source).texture;
          if (generation !== this.environmentGeneration || !this.renderer) {
            baked.dispose();
            return null;
          }
          this.hdriEnvironments.set(slug, baked);
          this.hdriLoadErrors.delete(slug);
          return baked;
        } catch (err) {
          this.hdriLoads.delete(slug);
          const detail = err instanceof Error ? err.message : String(err);
          this.hdriLoadErrors.set(slug, `HDRI environment "${slug}" failed to load (${detail}).`);
          return null;
        } finally {
          source?.dispose();
          generator?.dispose();
        }
      })();
      this.hdriLoads.set(slug, loading);
    }

    if (!signal) return loading;
    return await new Promise<THREE.Texture | null>((resolveLoad, rejectLoad) => {
      if (signal.aborted) {
        rejectLoad(createAbortError('HDRI environment load aborted.'));
        return;
      }
      const onAbort = () => rejectLoad(createAbortError('HDRI environment load aborted.'));
      signal.addEventListener('abort', onAbort, { once: true });
      loading!.then(
        texture => {
          signal.removeEventListener('abort', onAbort);
          resolveLoad(texture);
        },
        err => {
          signal.removeEventListener('abort', onAbort);
          rejectLoad(err);
        },
      );
    });
  }

  private async applyHdriEnvironment(scene: THREE.Scene, preset: MotionThreeLightingPresetId): Promise<void> {
    if (!this.renderer || !this.qualityProfile.environmentMap) return;
    const slug = getMotionThreeHdriSlugForLightingPreset(preset);
    if (!slug) return;
    const generation = this.environmentGeneration;
    const environment = await this.loadHdriEnvironmentBySlug(slug);
    if (environment && this.renderer && generation === this.environmentGeneration) scene.environment = environment;
  }

  private createLighting(scene: THREE.Scene, preset: MotionThreeLightingPresetId = 'studio'): void {
    scene.userData.motionLightingPreset = preset;
    const slug = getMotionThreeHdriSlugForLightingPreset(preset);
    const preloadedHdri = slug ? this.hdriEnvironments.get(slug) : undefined;
    if (preloadedHdri) {
      scene.environment = preloadedHdri;
    } else {
      if (this.pmremEnv) scene.environment = this.pmremEnv;
      void this.applyHdriEnvironment(scene, preset);
    }
    const rig = MOTION_THREE_LIGHTING_PRESETS[preset] ?? MOTION_THREE_LIGHTING_PRESETS.studio;
    const keyLight = new THREE.DirectionalLight(rig.keyColor, rig.keyIntensity);
    keyLight.position.set(...rig.keyPosition);
    scene.add(keyLight);

    const fill = new THREE.HemisphereLight(rig.fillColor, rig.groundColor, rig.fillIntensity);
    scene.add(fill);

    const rim = new THREE.DirectionalLight(rig.rimColor, rig.rimIntensity);
    rim.position.set(...rig.rimPosition);
    scene.add(rim);
  }

  private buildTerrainBundle(layer: MotionLayer): CachedSceneBundle {
    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x07131e, 0.032);
    this.createLighting(scene, 'night-radar');

    const camera = new THREE.PerspectiveCamera(40, 16 / 9, 0.1, 100);
    const disposables: Array<() => void> = [];

    const segs = this.qualityProfile.terrainSegments;
    const planeGeo = new THREE.PlaneGeometry(11.5, 6.2, segs, Math.round(segs * 0.55));
    planeGeo.rotateX(-Math.PI / 2);

    // Project the selected region rather than silently rendering Taiwan for every map.
    const region = layer.mapConfig?.region ?? 'taiwan-strait';
    const bounds = REGION_BOUNDS[region];
    const regionPolygons = getRegionPolygons(region);
    const pos = planeGeo.attributes.position;
    const isInsideRing = (lon: number, lat: number, ring: Array<[number, number]>): boolean => {
      let inside = false;
      for (let i = 0, j = ring.length - 1; i < ring.length; j = i, i += 1) {
        const [xi, yi] = ring[i];
        const [xj, yj] = ring[j];
        const crosses = (yi > lat) !== (yj > lat);
        if (crosses && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) inside = !inside;
      }
      return inside;
    };

    for (let i = 0; i < pos.count; i += 1) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const lon = bounds.minLon + ((x + 5.75) / 11.5) * (bounds.maxLon - bounds.minLon);
      const lat = bounds.maxLat - ((z + 3.1) / 6.2) * (bounds.maxLat - bounds.minLat);
      const isLand = regionPolygons.some(polygon =>
        polygon.rings.some(ring => isInsideRing(lon, lat, ring)),
      );

      if (!isLand) {
        pos.setY(i, 0);
        continue;
      }

      const nx = (lon - bounds.minLon) / (bounds.maxLon - bounds.minLon);
      const ny = (lat - bounds.minLat) / (bounds.maxLat - bounds.minLat);
      let elev: number;
      if (region === 'taiwan-strait') {
        // Preserve the original Taiwan Strait relief profile for existing projects.
        const twDist = Math.hypot((lon - 121.05) * 1.45, (lat - 23.75) * 0.62);
        elev = twDist < 1.15
          ? Math.pow(Math.max(0, 1 - twDist / 1.15), 1.6) * 0.72
            + Math.sin(lon * 11 + lat * 9) * 0.04
          : 0.035;
        if (lon < 119.2 && lat > 22.8) {
          const coastal = Math.min(1, (119.2 - lon) / 2.2);
          elev += coastal * (0.28 + 0.14 * Math.sin(lon * 2.7) * Math.cos(lat * 2.9));
        }
      } else {
        // Deterministic stylized relief follows the selected region's land polygons.
        const ridgeA = Math.exp(-Math.pow((nx - (0.28 + 0.12 * Math.sin(ny * Math.PI * 3))) / 0.13, 2)) * 0.52;
        const ridgeB = Math.exp(-Math.pow((nx - (0.72 + 0.08 * Math.sin(ny * Math.PI * 4))) / 0.1, 2)) * 0.34;
        const rolling = (Math.sin(nx * Math.PI * 8 + ny * 5) * Math.cos(ny * Math.PI * 7)) * 0.045;
        elev = Math.max(0.035, ridgeA + ridgeB + rolling);
      }
      pos.setY(i, Math.max(0, elev));
    }
    planeGeo.computeVertexNormals();

    const albedo = createTerrainAlbedoTexture(bounds, regionPolygons);
    const terrainMat = createMotionStandardMaterial({
      map: albedo,
      roughness: 0.62,
      metalness: 0.15,
    });
    const terrainMesh = new THREE.Mesh(planeGeo, terrainMat);
    scene.add(terrainMesh);
    disposables.push(() => {
      planeGeo.dispose();
      terrainMat.dispose();
      albedo.dispose();
    });

    // Glowing 3D Strait Route Beam & Animated Beacon
    const mapToWorld = (lon: number, lat: number, yOffset = 0.18) => {
      const wx = ((lon - bounds.minLon) / (bounds.maxLon - bounds.minLon)) * 11.5 - 5.75;
      const wz = (1 - (lat - bounds.minLat) / (bounds.maxLat - bounds.minLat)) * 6.2 - 3.1;
      return new THREE.Vector3(wx, yOffset, wz);
    };

    const route = layer.mapConfig?.routes?.[0] ?? (
      region === 'taiwan-strait'
        ? {
            fromLon: 118.4,
            fromLat: 24.5,
            toLon: 120.7,
            toLat: 24.1,
            color: '#f97316',
          }
        : {
            fromLon: bounds.minLon + (bounds.maxLon - bounds.minLon) * 0.36,
            fromLat: bounds.minLat + (bounds.maxLat - bounds.minLat) * 0.48,
            toLon: bounds.minLon + (bounds.maxLon - bounds.minLon) * 0.64,
            toLat: bounds.minLat + (bounds.maxLat - bounds.minLat) * 0.52,
            color: '#f97316',
          }
    );
    const p0 = mapToWorld(route.fromLon, route.fromLat, 0.28);
    const p2 = mapToWorld(route.toLon, route.toLat, 0.32);
    const p1 = p0.clone().lerp(p2, 0.5).add(new THREE.Vector3(0, 0.85, 0));
    const curve = new THREE.QuadraticBezierCurve3(p0, p1, p2);
    const tubeGeo = new THREE.TubeGeometry(curve, 64, 0.055, 10, false);
    const tubeMat = createMotionStandardMaterial({
      color: new THREE.Color(route.color || '#f97316'),
      emissive: new THREE.Color(route.color || '#f97316'),
      emissiveIntensity: 1.4,
      roughness: 0.25,
    });
    const tubeMesh = new THREE.Mesh(tubeGeo, tubeMat);
    scene.add(tubeMesh);

    const headGeo = new THREE.SphereGeometry(0.14, 16, 16);
    const headMat = createMotionStandardMaterial({
      color: 0xffffff,
      emissive: new THREE.Color(route.color || '#f97316'),
      emissiveIntensity: 2.2,
    });
    const headMesh = new THREE.Mesh(headGeo, headMat);
    scene.add(headMesh);

    // Pulse the route origin so the marker remains meaningful in every selected region.
    const ringGeo = new THREE.RingGeometry(0.18, 0.24, 36);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xef4444,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
    });
    const radarRing = new THREE.Mesh(ringGeo, ringMat);
    const routeOrigin = mapToWorld(route.fromLon, route.fromLat, 0.42);
    radarRing.position.copy(routeOrigin);
    scene.add(radarRing);

    disposables.push(() => {
      tubeGeo.dispose();
      tubeMat.dispose();
      headGeo.dispose();
      headMat.dispose();
      ringGeo.dispose();
      ringMat.dispose();
    });

    const totalIndices = tubeGeo.index ? tubeGeo.index.count : 0;

    return {
      key: `terrain:${layer.id}`,
      scene,
      camera,
      disposables,
      update: (evalLayer, cam) => {
        camera.position.set(cam.posX, cam.posY, cam.posZ);
        camera.lookAt(cam.targetX, cam.targetY, cam.targetZ);
        camera.fov = cam.fov;
        camera.updateProjectionMatrix();

        const prog = Math.max(0.02, Math.min(1, evalLayer.pathProgress));
        if (totalIndices > 0) {
          tubeGeo.setDrawRange(0, Math.floor(totalIndices * prog));
        }
        const pt = curve.getPoint(prog);
        headMesh.position.copy(pt);

        const pulseT = (evalLayer.localTimeMs % 1500) / 1500;
        const ringScale = 0.6 + pulseT * 4.2;
        radarRing.scale.set(ringScale, ringScale, ringScale);
        ringMat.opacity = (1 - pulseT) * 0.9;
      },
    };
  }

  private buildGlobeBundle(layer: MotionLayer): CachedSceneBundle {
    const scene = new THREE.Scene();
    this.createLighting(scene, 'night-radar');

    const camera = new THREE.PerspectiveCamera(42, 16 / 9, 0.1, 100);
    const disposables: Array<() => void> = [];

    const globeGroup = new THREE.Group();
    scene.add(globeGroup);

    const radius = 2.25;
    const sphereGeo = new THREE.SphereGeometry(radius, this.qualityProfile.sphereWidthSegments, this.qualityProfile.sphereHeightSegments);
    const globeTex = createGlobeAlbedoTexture(layer.mapConfig?.highlightCountries ?? []);
    const sphereMat = createMotionStandardMaterial({
      map: globeTex,
      roughness: 0.55,
      metalness: 0.18,
    });
    const globeMesh = new THREE.Mesh(sphereGeo, sphereMat);
    globeGroup.add(globeMesh);

    // Atmospheric rim glow shell
    const haloGeo = new THREE.SphereGeometry(radius * 1.045, 32, 24);
    const haloMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.14,
      side: THREE.BackSide,
    });
    globeGroup.add(new THREE.Mesh(haloGeo, haloMat));

    disposables.push(() => {
      sphereGeo.dispose();
      sphereMat.dispose();
      globeTex.dispose();
      haloGeo.dispose();
      haloMat.dispose();
    });

    // Pacific Corridor glowing 3D arcs
    const routes = layer.mapConfig?.routes?.length
      ? layer.mapConfig.routes
      : [
          { id: 'r1', fromLon: 121.0, fromLat: 23.7, toLon: 139.7, toLat: 35.7, color: '#38bdf8' },
          { id: 'r2', fromLon: 121.0, fromLat: 23.7, toLon: -122.1, toLat: 37.4, color: '#f97316' },
        ];

    const arcItems: Array<{
      geo: THREE.TubeGeometry;
      totalCount: number;
      curve: THREE.QuadraticBezierCurve3;
      beacon: THREE.Mesh;
    }> = [];

    for (const r of routes) {
      const start = new THREE.Vector3(...lonLatToSphereCoords(r.fromLon, r.fromLat, radius * 1.01));
      const end = new THREE.Vector3(...lonLatToSphereCoords(r.toLon, r.toLat, radius * 1.01));
      const mid = start.clone().add(end).multiplyScalar(0.5).normalize().multiplyScalar(radius * 1.38);
      const curve = new THREE.QuadraticBezierCurve3(start, mid, end);
      const arcGeo = new THREE.TubeGeometry(curve, 52, 0.028, 8, false);
      const arcMat = createMotionStandardMaterial({
        color: new THREE.Color(r.color || '#38bdf8'),
        emissive: new THREE.Color(r.color || '#38bdf8'),
        emissiveIntensity: 1.5,
      });
      const arcMesh = new THREE.Mesh(arcGeo, arcMat);
      globeGroup.add(arcMesh);

      const bGeo = new THREE.SphereGeometry(0.065, 12, 12);
      const bMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
      const beacon = new THREE.Mesh(bGeo, bMat);
      globeGroup.add(beacon);

      arcItems.push({
        geo: arcGeo,
        totalCount: arcGeo.index ? arcGeo.index.count : 0,
        curve,
        beacon,
      });
      disposables.push(() => {
        arcGeo.dispose();
        arcMat.dispose();
        bGeo.dispose();
        bMat.dispose();
      });
    }

    // Exact yaw formula bringing target longitude to +Z camera face: yaw = -((lon + 90) * PI / 180)
    const regionCenterLon: Record<string, number> = {
      'taiwan-strait': 121,
      'pacific-corridor': 142,
      africa: 16,
      'west-africa': 2,
      europe: 10,
      americas: -74,
      'middle-east': 46,
      'south-asia': 78,
      world: 12,
    };
    const regionCenterLat: Record<string, number> = {
      'taiwan-strait': 23,
      'pacific-corridor': 24,
      africa: 4,
      'west-africa': 8,
      europe: 46,
      americas: 18,
      'middle-east': 26,
      'south-asia': 20,
      world: 18,
    };
    const rKey = layer.mapConfig?.region ?? 'pacific-corridor';
    const focusLon =
      typeof layer.mapConfig?.centerLon === 'number'
        ? layer.mapConfig.centerLon
        : layer.mapConfig?.pins?.[0]?.lon ?? regionCenterLon[rKey] ?? 12;
    const focusLat =
      typeof layer.mapConfig?.centerLat === 'number'
        ? layer.mapConfig.centerLat
        : layer.mapConfig?.pins?.[0]?.lat ?? regionCenterLat[rKey] ?? 18;
    const baseYaw = -((focusLon + 142) * Math.PI) / 180;
    const focusTilt = Math.max(-0.52, Math.min(0.62, (focusLat * Math.PI) / 180));

    return {
      key: `globe:${layer.id}`,
      scene,
      camera,
      disposables,
      update: (evalLayer, cam) => {
        camera.position.set(cam.posX, cam.posY, cam.posZ);
        camera.lookAt(0, 0, 0);
        camera.fov = cam.fov;
        camera.updateProjectionMatrix();

        globeGroup.rotation.y = baseYaw + (evalLayer.localTimeMs / 1000) * 0.14;
        globeGroup.rotation.x = focusTilt;

        const prog = Math.max(0.02, Math.min(1, evalLayer.pathProgress));
        for (const item of arcItems) {
          if (item.totalCount > 0) {
            item.geo.setDrawRange(0, Math.floor(item.totalCount * prog));
          }
          item.beacon.position.copy(item.curve.getPoint(prog));
        }
      },
    };
  }

  private buildGltfObjectBundle(layer: MotionLayer, asset: MotionGltfLoadResult): CachedSceneBundle {
    const scene = new THREE.Scene();
    const disposables: Array<() => void> = [];
    const contactShadow = createMotionContactShadow(scene, disposables);
    const cfg = { ...(layer.threeConfig ?? {}), primitive: layer.threeConfig?.primitive ?? 'silicon-wafer' };
    this.createLighting(scene, cfg.lightingPreset ?? 'studio');
    const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 100);

    const root = new THREE.Group();
    scene.add(root);
    const model = cloneSkeleton(asset.scene);
    const bounds = new THREE.Box3().setFromObject(model);
    const center = bounds.getCenter(new THREE.Vector3());
    const size = bounds.getSize(new THREE.Vector3());
    const maxDimension = Math.max(size.x, size.y, size.z, 0.001);
    const fitScale = 2.8 / maxDimension;
    const modelContainer = new THREE.Group();
    modelContainer.scale.setScalar(fitScale);
    modelContainer.position.set(-center.x * fitScale, -center.y * fitScale, -center.z * fitScale);
    const cameraTarget = new THREE.Vector3(0, 0, 0);
    camera.userData.motionTarget = [0, 0, 0];
    camera.position.set(0, 0.85, 5.1);
    camera.lookAt(cameraTarget);

    const clonedMaterials = new Map<THREE.Material, THREE.Material>();
    const modelMaterials: THREE.Material[] = [];
    model.traverse(object => {
      const mesh = object as THREE.Mesh;
      if (!mesh.isMesh) return;
      const cloneMaterial = (material: THREE.Material) => {
        let clone = clonedMaterials.get(material);
        if (!clone) {
          clone = material.clone();
          if (clone instanceof THREE.MeshStandardMaterial) {
            if (cfg.metalness !== undefined) clone.metalness = Math.min(1, Math.max(0, Number.isFinite(cfg.metalness) ? cfg.metalness : clone.metalness));
            if (cfg.roughness !== undefined) clone.roughness = Math.min(1, Math.max(0, Number.isFinite(cfg.roughness) ? cfg.roughness : clone.roughness));
            if (cfg.emissiveColor) clone.emissive.set(cfg.emissiveColor);
            if (cfg.emissiveIntensity !== undefined) {
              clone.emissiveIntensity = Math.min(8, Math.max(0, Number.isFinite(cfg.emissiveIntensity) ? cfg.emissiveIntensity : clone.emissiveIntensity));
            }
          }
          clonedMaterials.set(material, clone);
          modelMaterials.push(clone);
        }
        return clone;
      };
      mesh.material = Array.isArray(mesh.material)
        ? mesh.material.map(cloneMaterial)
        : cloneMaterial(mesh.material);
    });
    modelContainer.add(model);
    root.add(modelContainer);

    const mixer = asset.animations.length ? new THREE.AnimationMixer(model) : null;
    const selectedClip = asset.animations.find(clip => clip.name === cfg.gltfAnimationName) ?? asset.animations[0];
    if (mixer && selectedClip) mixer.clipAction(selectedClip).play();

    const childBases = model.children.map((child, index) => {
      const initialPosition = child.position.clone();
      const direction = initialPosition.lengthSq() > 1e-6
        ? initialPosition.clone().normalize()
        : new THREE.Vector3(Math.cos(index * 2.399), 0.35, Math.sin(index * 2.399)).normalize();
      return { child, direction };
    });
    let lastExplosionDistance = 0;
    const baseMaterialStates = new Map<THREE.Material, { opacity: number; transparent: boolean }>();
    for (const material of modelMaterials) {
      const opacityMaterial = material as THREE.Material & { opacity?: number; transparent?: boolean };
      if (typeof opacityMaterial.opacity === 'number') {
        baseMaterialStates.set(material, { opacity: opacityMaterial.opacity, transparent: Boolean(opacityMaterial.transparent) });
      }
    }
    const clonedSkeletons = new Set<THREE.Skeleton>();
    model.traverse(object => {
      const skinnedMesh = object as THREE.SkinnedMesh;
      if (skinnedMesh.isSkinnedMesh) clonedSkeletons.add(skinnedMesh.skeleton);
    });
    const spinSpeed = cfg.spinSpeed ?? 0.7;

    return {
      key: `gltf:${layer.id}:${asset.assetId}@${asset.version}`,
      scene,
      camera,
      disposables: [
        ...disposables,
        () => {
          mixer?.stopAllAction();
          if (mixer) mixer.uncacheRoot(model);
        },
        ...modelMaterials.map(material => () => material.dispose()),
        ...[...clonedSkeletons].map(skeleton => () => skeleton.dispose()),
      ],
      update: evalLayer => {
        const seconds = evalLayer.localTimeMs / 1000;
        for (const item of childBases) item.child.position.addScaledVector(item.direction, -lastExplosionDistance);
        mixer?.setTime(seconds);
        const behavior = evaluateMotionThreeBehaviors(cfg.animationBehaviors ?? [], evalLayer.localTimeMs, cfg.animationSeed ?? 0);
        root.position.set(...behavior.position);
        root.rotation.set(
          behavior.rotation[0] + evaluateMotionThreeTurntable(cfg.turntable, evalLayer.localTimeMs, spinSpeed)[0],
          behavior.rotation[1] + evaluateMotionThreeTurntable(cfg.turntable, evalLayer.localTimeMs, spinSpeed)[1],
          behavior.rotation[2] + evaluateMotionThreeTurntable(cfg.turntable, evalLayer.localTimeMs, spinSpeed)[2] + (cfg.turntable ? 0 : Math.sin(seconds * 1.1) * 0.12),
        );
        root.scale.setScalar(behavior.scale);
        const shadowState = resolveMotionThreeContactShadowState(behavior.scale, behavior.opacity, root.position.y);
        contactShadow.mesh.position.x = root.position.x;
        contactShadow.mesh.position.z = root.position.z;
        contactShadow.mesh.scale.setScalar(shadowState.scale);
        contactShadow.material.opacity = shadowState.opacity;
        contactShadow.mesh.visible = shadowState.visible;
        for (const item of childBases) {
          item.child.position.addScaledVector(item.direction, behavior.explosionDistance);
        }
        lastExplosionDistance = behavior.explosionDistance;
        for (const [material, base] of baseMaterialStates) {
          const opacityMaterial = material as THREE.Material & { opacity?: number; transparent?: boolean };
          if (typeof opacityMaterial.opacity !== 'number') continue;
          const nextOpacity = base.opacity * behavior.opacity;
          const nextTransparent = base.transparent || nextOpacity < 0.999;
          if (opacityMaterial.opacity !== nextOpacity) opacityMaterial.opacity = nextOpacity;
          if (opacityMaterial.transparent !== nextTransparent) {
            opacityMaterial.transparent = nextTransparent;
            opacityMaterial.needsUpdate = true;
          }
        }
      },
    };
  }

  private buildObjectBundle(layer: MotionLayer): CachedSceneBundle {
    const scene = new THREE.Scene();
    const cfg = {
      ...(layer.threeConfig ?? {}),
      primitive: layer.threeConfig?.primitive ?? 'silicon-wafer',
    };
    if (cfg.gltfAsset) {
      const gltfKey = `${cfg.gltfAsset.id}@${cfg.gltfAsset.version}`;
      const lease = this.gltfLeases.get(gltfKey);
      if (lease) return this.buildGltfObjectBundle(layer, lease.asset);
      if (cfg.gltfAsset.fallbackPolicy === 'none') {
        this.gltfLoadErrors.set(gltfKey, 'Imported asset is unavailable; visual fallback is intentionally disabled to avoid misrepresenting the subject.');
        return {
          key: `gltf-pending:${layer.id}:${gltfKey}`,
          scene,
          camera: new THREE.PerspectiveCamera(36, 1, 0.1, 100),
          disposables: [],
          update: () => undefined,
        };
      }
      const fallbackConfig = { ...cfg };
      delete fallbackConfig.gltfAsset;
      return this.buildObjectBundle({
        ...layer,
        threeConfig: { ...fallbackConfig, primitive: cfg.gltfAsset.fallbackPrimitive },
      });
    }
    cfg.primitive = resolveMotionThreePrimitiveId(cfg.primitive);
    const asset = getMotionAssetById(cfg.primitive);
    if (!asset || asset.domain !== '3d') {
      throw new Error('MOTION_ASSET_UNRESOLVED: No valid procedural 3D fallback is registered.');
    }
    if (cfg.primitive === 'last-spark-cinema') {
      const disposables: Array<() => void> = [];
      const track = <T extends THREE.BufferGeometry | THREE.Material | THREE.Texture>(resource: T): T => {
        disposables.push(() => resource.dispose());
        return resource;
      };
      if (this.pmremEnv) {
        scene.environment = this.pmremEnv;
      }
      const camera = new THREE.PerspectiveCamera(42, 16 / 9, 0.08, 120);
      const filmRig = buildLastSparkFilmRig(scene, track);
      const shotIndex = Math.max(0, Math.min(7, Math.floor(cfg.animationSeed ?? 0)));
      updateLastSparkShot(filmRig, shotIndex, 0, camera);
      return {
        key: `obj:${layer.id}:last-spark-cinema:${shotIndex}`,
        scene,
        camera,
        disposables,
        update: evalLayer => {
          updateLastSparkShot(filmRig, shotIndex, evalLayer.localTimeMs, camera);
        },
      };
    }
    if (cfg.primitive === 'museum-woke-up') {
      const disposables: Array<() => void> = [];
      const track = <T extends THREE.BufferGeometry | THREE.Material | THREE.Texture>(resource: T): T => {
        disposables.push(() => resource.dispose());
        return resource;
      };
      if (this.pmremEnv) {
        scene.environment = this.pmremEnv;
      }
      const camera = new THREE.PerspectiveCamera(42, 16 / 9, 0.08, 120);
      const filmRig = buildMuseumWokeUpFilmRig(scene, track);
      const shotIndex = Math.max(0, Math.min(7, Math.floor(cfg.animationSeed ?? 0)));
      updateMuseumWokeUpShot(filmRig, shotIndex, 0, camera);
      return {
        key: `obj:${layer.id}:museum-woke-up:${shotIndex}`,
        scene,
        camera,
        disposables,
        update: evalLayer => {
          updateMuseumWokeUpShot(filmRig, shotIndex, evalLayer.localTimeMs, camera);
        },
      };
    }
    if (cfg.primitive === 'sea-that-vanished') {
      const disposables: Array<() => void> = [];
      const track = <T extends THREE.BufferGeometry | THREE.Material | THREE.Texture>(resource: T): T => {
        disposables.push(() => resource.dispose());
        return resource;
      };
      if (this.pmremEnv) {
        scene.environment = this.pmremEnv;
      }
      const camera = new THREE.PerspectiveCamera(38, 16 / 9, 0.1, 180);
      const filmRig = buildSeaThatVanishedFilmRig(scene, track);
      const seqIndex = Math.max(0, Math.min(7, Math.floor(cfg.animationSeed ?? 0)));
      updateSeaThatVanishedSequence(filmRig, seqIndex, 0, camera);
      return {
        key: `obj:${layer.id}:sea-that-vanished:${seqIndex}`,
        scene,
        camera,
        disposables,
        update: evalLayer => {
          updateSeaThatVanishedSequence(filmRig, seqIndex, evalLayer.localTimeMs, camera);
        },
      };
    }
    if (cfg.primitive === 'dinosaurs-lost-earth') {
      const disposables: Array<() => void> = [];
      const track = <T extends THREE.BufferGeometry | THREE.Material | THREE.Texture>(resource: T): T => {
        disposables.push(() => resource.dispose());
        return resource;
      };
      if (this.pmremEnv) {
        scene.environment = this.pmremEnv;
      }
      const camera = new THREE.PerspectiveCamera(38, 16 / 9, 0.1, 460);
      const filmRig = buildDinosaursLostEarthFilmRig(scene, track);
      const seqIndex = Math.max(0, Math.min(7, Math.floor(cfg.animationSeed ?? 0)));
      updateDinosaursLostEarthSequence(filmRig, seqIndex, 0, camera);
      return {
        key: `obj:${layer.id}:dinosaurs-lost-earth:${seqIndex}`,
        scene,
        camera,
        disposables,
        update: evalLayer => {
          updateDinosaursLostEarthSequence(filmRig, seqIndex, evalLayer.localTimeMs, camera);
        },
      };
    }
    if (cfg.primitive === 'planet-that-froze') {
      const disposables: Array<() => void> = [];
      const track = <T extends THREE.BufferGeometry | THREE.Material | THREE.Texture>(resource: T): T => {
        disposables.push(() => resource.dispose());
        return resource;
      };
      if (this.pmremEnv) {
        scene.environment = this.pmremEnv;
      }
      const camera = new THREE.PerspectiveCamera(38, 16 / 9, 0.1, 460);
      const filmRig = buildPlanetThatFrozeFilmRig(scene, track);
      const seqIndex = Math.max(0, Math.min(7, Math.floor(cfg.animationSeed ?? 0)));
      updatePlanetThatFrozeSequence(filmRig, seqIndex, 0, camera);
      return {
        key: `obj:${layer.id}:planet-that-froze:${seqIndex}`,
        scene,
        camera,
        disposables,
        update: evalLayer => {
          updatePlanetThatFrozeSequence(filmRig, seqIndex, evalLayer.localTimeMs, camera);
        },
      };
    }
    if (cfg.primitive === 'sahara-was-green') {
      const disposables: Array<() => void> = [];
      const track = <T extends THREE.BufferGeometry | THREE.Material | THREE.Texture>(resource: T): T => {
        disposables.push(() => resource.dispose());
        return resource;
      };
      if (this.pmremEnv) {
        scene.environment = this.pmremEnv;
      }
      const camera = new THREE.PerspectiveCamera(42, 16 / 9, 0.1, 460);
      const filmRig = buildSaharaWasGreenFilmRig(scene, track);
      const seqIndex = Math.max(0, Math.min(7, Math.floor(cfg.animationSeed ?? 0)));
      updateSaharaWasGreenSequence(filmRig, seqIndex, 0, camera);
      return {
        key: `obj:${layer.id}:sahara-was-green:${seqIndex}`,
        scene,
        camera,
        disposables,
        update: evalLayer => {
          updateSaharaWasGreenSequence(filmRig, seqIndex, evalLayer.localTimeMs, camera);
        },
      };
    }
    if (cfg.primitive === 'great-zimbabwe') {
      const disposables: Array<() => void> = [];
      const track = <T extends THREE.BufferGeometry | THREE.Material | THREE.Texture>(resource: T): T => {
        disposables.push(() => resource.dispose());
        return resource;
      };
      if (this.pmremEnv) {
        scene.environment = this.pmremEnv;
      }
      const keyLight = new THREE.DirectionalLight(0xfff1d6, 2.65);
      keyLight.position.set(42, 36, 32);
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.width = 2048;
      keyLight.shadow.mapSize.height = 2048;
      keyLight.shadow.camera.near = 4;
      keyLight.shadow.camera.far = 190;
      keyLight.shadow.camera.left = -58;
      keyLight.shadow.camera.right = 58;
      keyLight.shadow.camera.top = 58;
      keyLight.shadow.camera.bottom = -58;
      keyLight.shadow.bias = -0.00045;
      keyLight.shadow.normalBias = 0.035;
      const fillLight = new THREE.DirectionalLight(0xa8c6e4, 0.78);
      fillLight.position.set(-34, 22, -20);
      const rimLight = new THREE.DirectionalLight(0xffd294, 0.72);
      rimLight.position.set(-20, 26, -42);
      const hemiLight = new THREE.HemisphereLight(0x9ec4e8, 0x6e5a3e, 0.92);
      scene.add(keyLight, fillLight, rimLight, hemiLight);

      const camera = new THREE.PerspectiveCamera(40, 16 / 9, 0.1, 460);
      const stage = createGreatZimbabweStage(track);
      scene.add(stage.group);
      const seqIndex = Math.max(0, Math.min(7, Math.floor(cfg.animationSeed ?? 0)));
      const lights = { key: keyLight, fill: fillLight, rim: rimLight, hemi: hemiLight };
      stage.update(seqIndex, 0, camera, scene, lights);
      return {
        key: `obj:${layer.id}:great-zimbabwe:${seqIndex}`,
        scene,
        camera,
        disposables,
        update: evalLayer => {
          stage.update(seqIndex, evalLayer.localTimeMs / 1000, camera, scene, lights);
        },
      };
    }
    if (cfg.primitive === 'human-brain') {
      const disposables: Array<() => void> = [];
      const track = <T extends { dispose: () => void }>(resource: T): T => {
        disposables.push(() => resource.dispose());
        return resource;
      };
      if (this.pmremEnv) {
        scene.environment = this.pmremEnv;
      }
      const keyLight = new THREE.DirectionalLight(0xfff1e0, 2.4);
      keyLight.position.set(12, 14, 16);
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.width = 2048;
      keyLight.shadow.mapSize.height = 2048;
      keyLight.shadow.camera.near = 1;
      keyLight.shadow.camera.far = 90;
      keyLight.shadow.camera.left = -22;
      keyLight.shadow.camera.right = 22;
      keyLight.shadow.camera.top = 22;
      keyLight.shadow.camera.bottom = -22;
      keyLight.shadow.bias = -0.0004;
      keyLight.shadow.normalBias = 0.025;
      const fillLight = new THREE.DirectionalLight(0x88bce0, 0.85);
      fillLight.position.set(-14, 8, 10);
      const rimLight = new THREE.DirectionalLight(0xd2e6ff, 1.05);
      rimLight.position.set(0, 10, -16);
      const hemiLight = new THREE.HemisphereLight(0x8cb8dc, 0x261d1c, 0.72);
      scene.add(keyLight, fillLight, rimLight, hemiLight);

      const camera = new THREE.PerspectiveCamera(40, 16 / 9, 0.08, 220);
      const stage = createHumanBrainScene(track);
      scene.add(stage.group);
      const seqIndex = Math.max(0, Math.min(7, Math.floor(cfg.animationSeed ?? 0)));
      const lights = { key: keyLight, fill: fillLight, rim: rimLight, hemi: hemiLight };
      stage.update(seqIndex, 0, seqIndex * 30, camera, scene, lights);
      return {
        key: `obj:${layer.id}:human-brain:${seqIndex}`,
        scene,
        camera,
        disposables,
        update: evalLayer => {
          const localTimeSec = evalLayer.localTimeMs / 1000;
          const globalTimeSec = seqIndex * 30 + localTimeSec;
          stage.update(seqIndex, localTimeSec, globalTimeSec, camera, scene, lights);
        },
      };
    }
    if (cfg.primitive === 'titanic-sank') {
      const disposables: Array<() => void> = [];
      const track = <T extends { dispose: () => void }>(resource: T): T => {
        disposables.push(() => resource.dispose());
        return resource;
      };
      if (this.pmremEnv) {
        scene.environment = this.pmremEnv;
      }
      const keyLight = new THREE.DirectionalLight(0xffe6bd, 1.65);
      keyLight.position.set(28, 22, 18);
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.width = 2048;
      keyLight.shadow.mapSize.height = 2048;
      keyLight.shadow.camera.near = 1;
      keyLight.shadow.camera.far = 140;
      keyLight.shadow.camera.left = -28;
      keyLight.shadow.camera.right = 28;
      keyLight.shadow.camera.top = 28;
      keyLight.shadow.camera.bottom = -28;
      keyLight.shadow.bias = -0.0004;
      keyLight.shadow.normalBias = 0.025;
      const fillLight = new THREE.DirectionalLight(0x7fb4dc, 0.72);
      fillLight.position.set(-22, 10, -14);
      const rimLight = new THREE.DirectionalLight(0xffd092, 0.78);
      rimLight.position.set(-12, 14, 24);
      const hemiLight = new THREE.HemisphereLight(0x9bc4e6, 0x1c354c, 0.74);
      scene.add(keyLight, fillLight, rimLight, hemiLight);

      const camera = new THREE.PerspectiveCamera(38, 16 / 9, 0.1, 460);
      const stage = createTitanicSankScene(track);
      scene.add(stage.group);
      const seqIndex = Math.max(0, Math.min(7, Math.floor(cfg.animationSeed ?? 0)));
      const lights = { key: keyLight, fill: fillLight, rim: rimLight, hemi: hemiLight };
      stage.update(seqIndex, 0, seqIndex * 30, camera, scene, lights);
      return {
        key: `obj:${layer.id}:titanic-sank:${seqIndex}`,
        scene,
        camera,
        disposables,
        update: evalLayer => {
          const localTimeSec = evalLayer.localTimeMs / 1000;
          const globalTimeSec = seqIndex * 30 + localTimeSec;
          stage.update(seqIndex, localTimeSec, globalTimeSec, camera, scene, lights);
        },
      };
    }
    if (cfg.primitive === 'golden-mali') {
      const disposables: Array<() => void> = [];
      const track = <T extends { dispose: () => void }>(resource: T): T => {
        disposables.push(() => resource.dispose());
        return resource;
      };
      if (this.pmremEnv) {
        scene.environment = this.pmremEnv;
      }
      const keyLight = new THREE.DirectionalLight(0xffdfb0, 1.9);
      keyLight.position.set(28, 22, 18);
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.width = 2048;
      keyLight.shadow.mapSize.height = 2048;
      keyLight.shadow.camera.near = 1;
      keyLight.shadow.camera.far = 160;
      keyLight.shadow.camera.left = -36;
      keyLight.shadow.camera.right = 36;
      keyLight.shadow.camera.top = 36;
      keyLight.shadow.camera.bottom = -36;
      keyLight.shadow.bias = -0.0004;
      keyLight.shadow.normalBias = 0.025;
      const fillLight = new THREE.DirectionalLight(0x88b4da, 0.72);
      fillLight.position.set(-22, 12, -16);
      const rimLight = new THREE.DirectionalLight(0xffc97e, 0.85);
      rimLight.position.set(-14, 14, 24);
      const hemiLight = new THREE.HemisphereLight(0xf6dfbd, 0x5c3e26, 0.72);
      scene.add(keyLight, fillLight, rimLight, hemiLight);

      const camera = new THREE.PerspectiveCamera(38, 16 / 9, 0.1, 460);
      const stage = createGoldenMaliScene(track);
      scene.add(stage.group);
      const seqIndex = Math.max(0, Math.min(7, Math.floor(cfg.animationSeed ?? 0)));
      const lights = { key: keyLight, fill: fillLight, rim: rimLight, hemi: hemiLight };
      stage.update(seqIndex, 0, seqIndex * 30, camera, scene, lights);
      return {
        key: `obj:${layer.id}:golden-mali:${seqIndex}`,
        scene,
        camera,
        disposables,
        update: evalLayer => {
          const localTimeSec = evalLayer.localTimeMs / 1000;
          const globalTimeSec = seqIndex * 30 + localTimeSec;
          stage.update(seqIndex, localTimeSec, globalTimeSec, camera, scene, lights);
        },
      };
    }
    if (cfg.primitive === 'pompeii-forgotten') {
      const disposables: Array<() => void> = [];
      const track = <T extends { dispose: () => void }>(resource: T): T => {
        disposables.push(() => resource.dispose());
        return resource;
      };
      if (this.pmremEnv) {
        scene.environment = this.pmremEnv;
      }
      const keyLight = new THREE.DirectionalLight(0xfff0ce, 2.65);
      keyLight.position.set(42, 54, 34);
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.width = 2048;
      keyLight.shadow.mapSize.height = 2048;
      keyLight.shadow.camera.near = 1;
      keyLight.shadow.camera.far = 210;
      keyLight.shadow.camera.left = -46;
      keyLight.shadow.camera.right = 46;
      keyLight.shadow.camera.top = 46;
      keyLight.shadow.camera.bottom = -46;
      keyLight.shadow.bias = -0.0004;
      keyLight.shadow.normalBias = 0.025;
      const fillLight = new THREE.DirectionalLight(0x9bc0e6, 0.65);
      fillLight.position.set(-28, 18, -18);
      const rimLight = new THREE.DirectionalLight(0xffd296, 0.48);
      rimLight.position.set(-16, 16, 28);
      const hemiLight = new THREE.HemisphereLight(0xbcd8f5, 0x8f7458, 0.95);
      scene.add(keyLight, fillLight, rimLight, hemiLight);

      const camera = new THREE.PerspectiveCamera(40, 16 / 9, 0.1, 520);
      const stage = createPompeiiScene(track);
      scene.add(stage.group);
      const seqIndex = Math.max(0, Math.min(7, Math.floor(cfg.animationSeed ?? 0)));
      const lights = { key: keyLight, fill: fillLight, rim: rimLight, hemi: hemiLight };
      stage.update(seqIndex, 0, seqIndex * 30, camera, scene, lights);
      return {
        key: `obj:${layer.id}:pompeii-forgotten:${seqIndex}`,
        scene,
        camera,
        disposables,
        update: evalLayer => {
          const localTimeSec = evalLayer.localTimeMs / 1000;
          const globalTimeSec = seqIndex * 30 + localTimeSec;
          stage.update(seqIndex, localTimeSec, globalTimeSec, camera, scene, lights);
        },
      };
    }
    if (cfg.primitive === 'black-holes') {
      const disposables: Array<() => void> = [];
      const track = <T extends { dispose: () => void }>(resource: T): T => {
        disposables.push(() => resource.dispose());
        return resource;
      };
      const keyLight = new THREE.DirectionalLight(0xeaf2ff, 2.4);
      keyLight.position.set(16, 12, 22);
      const fillLight = new THREE.DirectionalLight(0x6296d6, 0.75);
      fillLight.position.set(-14, 8, 12);
      const rimLight = new THREE.DirectionalLight(0xffc988, 0.65);
      rimLight.position.set(-10, -8, -14);
      const hemiLight = new THREE.HemisphereLight(0x88b0dc, 0x161d2e, 0.62);
      scene.add(keyLight, fillLight, rimLight, hemiLight);

      const camera = new THREE.PerspectiveCamera(40, 16 / 9, 0.1, 320);
      const stage = createBlackHolesScene(track);
      scene.add(stage.group);
      const seqIndex = Math.max(0, Math.min(7, Math.floor(cfg.animationSeed ?? 0)));
      const lights = { key: keyLight, fill: fillLight, rim: rimLight, hemi: hemiLight };
      stage.update(seqIndex, 0, seqIndex * 30, camera, scene, lights);
      return {
        key: `obj:${layer.id}:black-holes:${seqIndex}`,
        scene,
        camera,
        disposables,
        update: evalLayer => {
          const localTimeSec = evalLayer.localTimeMs / 1000;
          const globalTimeSec = seqIndex * 30 + localTimeSec;
          stage.update(seqIndex, localTimeSec, globalTimeSec, camera, scene, lights);
        },
      };
    }
    if (cfg.primitive === 'library-alexandria') {
      const disposables: Array<() => void> = [];
      const track = <T extends { dispose: () => void }>(resource: T): T => {
        disposables.push(() => resource.dispose());
        return resource;
      };
      const keyLight = new THREE.DirectionalLight(0xfff1d4, 2.65);
      keyLight.position.set(28, 30, -18);
      const fillLight = new THREE.DirectionalLight(0xbcd6ef, 0.72);
      fillLight.position.set(-18, 12, -16);
      const rimLight = new THREE.DirectionalLight(0xffe1b5, 0.55);
      rimLight.position.set(14, 10, -20);
      const hemiLight = new THREE.HemisphereLight(0xaad8f5, 0x9c8260, 0.92);
      scene.add(keyLight, fillLight, rimLight, hemiLight);

      const camera = new THREE.PerspectiveCamera(40, 16 / 9, 0.1, 360);
      const stage = createAlexandriaScene(track);
      scene.add(stage.group);
      const seqIndex = Math.max(0, Math.min(7, Math.floor(cfg.animationSeed ?? 0)));
      const lights = { key: keyLight, fill: fillLight, rim: rimLight, hemi: hemiLight };
      stage.update(seqIndex, 0, seqIndex * 30, camera, scene, lights);
      return {
        key: `obj:${layer.id}:library-alexandria:${seqIndex}`,
        scene,
        camera,
        disposables,
        update: evalLayer => {
          const localTimeSec = evalLayer.localTimeMs / 1000;
          const globalTimeSec = seqIndex * 30 + localTimeSec;
          stage.update(seqIndex, localTimeSec, globalTimeSec, camera, scene, lights);
        },
      };
    }
    this.createLighting(scene, cfg.lightingPreset ?? 'studio');
    const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 100);
    camera.position.set(0, 2.2, 5.4);
    camera.lookAt(0, 0, 0);

    const disposables: Array<() => void> = [];
    const root = new THREE.Group();
    scene.add(root);

    const primaryColor = new THREE.Color(layer.color || '#38bdf8');
    const accentColor = new THREE.Color(cfg.accentColor || '#f97316');
    const track = <T extends THREE.BufferGeometry | THREE.Material | THREE.Texture>(resource: T): T => {
      disposables.push(() => resource.dispose());
      return resource;
    };
    // Headphones already ship with a purpose-built pair of cup shadows and studio floor.
    const contactShadow = cfg.primitive === 'product-headphones-over-ear'
      ? null
      : createMotionContactShadow(scene, disposables);

    if (cfg.primitive === 'silicon-wafer') {
      const waferTex = createWaferDieTexture();
      disposables.push(() => waferTex.dispose());
      const disc = new THREE.Mesh(
        track(new THREE.CylinderGeometry(1.65, 1.65, 0.14, 48)),
        track(createMotionStandardMaterial({
          map: waferTex,
          metalness: cfg.metalness ?? 0.85,
          roughness: cfg.roughness ?? 0.22,
          emissive: new THREE.Color(cfg.emissiveColor ?? '#0284c7'),
          emissiveIntensity: cfg.emissiveIntensity ?? 0.28,
        })),
      );
      disc.rotation.x = Math.PI * 0.36;
      root.add(disc);

      const ring = new THREE.Mesh(
        track(new THREE.TorusGeometry(1.78, 0.045, 16, 64)),
        track(createMotionStandardMaterial({
          color: 0xfacc15,
          metalness: 0.9,
          roughness: 0.2,
          emissive: 0xf59e0b,
          emissiveIntensity: 0.35,
        })),
      );
      ring.rotation.x = Math.PI * 0.36 - Math.PI / 2;
      root.add(ring);
    } else if (cfg.primitive === 'product-phone') {
      // Composite smartphone hardware showcase (chassis + OLED screen + camera bump + lenses + side buttons)
      const chassisMat = track(createMotionStandardMaterial({
        color: 0x1e293b,
        metalness: cfg.metalness ?? 0.88,
        roughness: cfg.roughness ?? 0.24,
      }));
      const body = new THREE.Mesh(track(new THREE.BoxGeometry(1.38, 2.72, 0.18)), chassisMat);
      root.add(body);

      const bezel = new THREE.Mesh(
        track(new THREE.BoxGeometry(1.42, 2.76, 0.12)),
        track(createMotionStandardMaterial({ color: 0x64748b, metalness: 0.92, roughness: 0.18 })),
      );
      root.add(bezel);

      // Procedural OLED UI display with glass sheen and emissive glow
      const screenTex = track(
        createPhoneScreenTexture(
          `#${primaryColor.getHexString()}`,
          `#${accentColor.getHexString()}`,
        ),
      );
      const screen = new THREE.Mesh(
        track(new THREE.PlaneGeometry(1.24, 2.52)),
        track(createMotionStandardMaterial({
          map: screenTex,
          emissive: new THREE.Color(0xffffff),
          emissiveMap: screenTex,
          emissiveIntensity: 0.78,
          roughness: 0.1,
          metalness: 0.12,
        })),
      );
      screen.position.z = 0.096;
      root.add(screen);

      // Dynamic island & metallic side buttons
      const island = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.36, 0.08, 0.014)),
        track(createMotionStandardMaterial({ color: 0x020617, roughness: 0.35 })),
      );
      island.position.set(0, 1.09, 0.104);
      root.add(island);

      const btnMat = track(createMotionStandardMaterial({ color: 0x94a3b8, metalness: 0.94, roughness: 0.18 }));
      const powerBtn = new THREE.Mesh(track(new THREE.BoxGeometry(0.03, 0.32, 0.06)), btnMat);
      powerBtn.position.set(0.72, 0.42, 0);
      root.add(powerBtn);
      const volUp = new THREE.Mesh(track(new THREE.BoxGeometry(0.03, 0.22, 0.06)), btnMat);
      volUp.position.set(-0.72, 0.56, 0);
      root.add(volUp);
      const volDown = new THREE.Mesh(track(new THREE.BoxGeometry(0.03, 0.22, 0.06)), btnMat);
      volDown.position.set(-0.72, 0.24, 0);
      root.add(volDown);

      // Holographic orbital signal ring & pulsing data nodes around device
      const orbitRing = new THREE.Mesh(
        track(new THREE.TorusGeometry(1.62, 0.028, 14, 72)),
        track(createMotionStandardMaterial({
          color: accentColor,
          emissive: accentColor,
          emissiveIntensity: 1.25,
          metalness: 0.6,
          roughness: 0.2,
          transparent: true,
          opacity: 0.85,
        })),
      );
      orbitRing.rotation.x = Math.PI * 0.42;
      orbitRing.rotation.y = 0.28;
      root.add(orbitRing);

      const nodeGeo = track(new THREE.SphereGeometry(0.085, 16, 16));
      const nodeMat = track(createMotionStandardMaterial({
        color: 0xffffff,
        emissive: primaryColor,
        emissiveIntensity: 1.8,
        roughness: 0.15,
      }));
      for (let i = 0; i < 3; i += 1) {
        const a = (i / 3) * Math.PI * 2 + 0.4;
        const node = new THREE.Mesh(nodeGeo, nodeMat);
        node.position.set(Math.cos(a) * 1.62, Math.sin(a) * 0.44, Math.sin(a) * 1.54);
        root.add(node);
      }

      // Rear camera island with dual optics
      const camBump = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.56, 0.56, 0.06)),
        chassisMat,
      );
      camBump.position.set(-0.3, 0.85, -0.11);
      root.add(camBump);

      const lensGeo = track(new THREE.CylinderGeometry(0.11, 0.11, 0.05, 24));
      lensGeo.rotateX(Math.PI / 2);
      const lensMat = track(createMotionStandardMaterial({
        color: 0x0f172a,
        metalness: 0.95,
        roughness: 0.08,
        emissive: accentColor,
        emissiveIntensity: 0.35,
      }));
      const lens1 = new THREE.Mesh(lensGeo, lensMat);
      lens1.position.set(-0.42, 0.98, -0.14);
      root.add(lens1);
      const lens2 = new THREE.Mesh(lensGeo, lensMat);
      lens2.position.set(-0.18, 0.74, -0.14);
      root.add(lens2);
    } else if (cfg.primitive === 'product-headphones-over-ear') {
      // Closed-back over-ear studio headphones with four distinct physical material responses:
      // anodized brushed metal (yokes, hinges, trim, sliders), pebbled stitched leather
      // (headband wrap & plush earcup cushions), woven acoustic driver fabric (inner earcup baffle),
      // and satin matte acoustic polymer (closed-back earcup shells) with grounded contact shadow
      // and studio reflection surface. All textures are deterministic and tracked for full disposal.
      const wrapRepeat = (tex: THREE.CanvasTexture, rx: number, ry: number): THREE.CanvasTexture => {
        tex.wrapS = THREE.RepeatWrapping;
        tex.wrapT = THREE.RepeatWrapping;
        tex.repeat.set(rx, ry);
        return tex;
      };

      // 1. Brushed metal micro-grain bump + roughness map (linear data space)
      const brushedMetalBump = track(wrapRepeat(createMotionCanvasTexture(256, 256, ctx => {
        ctx.fillStyle = '#808080';
        ctx.fillRect(0, 0, 256, 256);
        let seed = 4109;
        for (let y = 0; y < 256; y += 1) {
          seed = (seed * 1664525 + 1013904223) >>> 0;
          const v = 112 + ((seed >>> 24) % 34);
          ctx.fillStyle = `rgb(${v},${v},${v})`;
          ctx.fillRect(0, y, 256, 1);
        }
      }, { colorSpace: THREE.NoColorSpace, anisotropy: 4 }), 2, 2));

      const brushedMetalRoughness = track(wrapRepeat(createMotionCanvasTexture(256, 256, ctx => {
        ctx.fillStyle = '#3d3d3d';
        ctx.fillRect(0, 0, 256, 256);
        let seed = 9187;
        for (let y = 0; y < 256; y += 2) {
          seed = (seed * 1664525 + 1013904223) >>> 0;
          const v = 50 + ((seed >>> 24) % 36);
          ctx.fillStyle = `rgb(${v},${v},${v})`;
          ctx.fillRect(0, y, 256, 2);
        }
      }, { colorSpace: THREE.NoColorSpace, anisotropy: 4 }), 2, 2));

      // 2. Pebbled stitched leather albedo + bump + roughness maps
      const leatherAlbedo = track(wrapRepeat(createMotionCanvasTexture(256, 256, ctx => {
        ctx.fillStyle = '#17191f';
        ctx.fillRect(0, 0, 256, 256);
        let seed = 7723;
        for (let i = 0; i < 1600; i += 1) {
          seed = (seed * 1664525 + 1013904223) >>> 0;
          const x = (seed >>> 16) % 256;
          seed = (seed * 1664525 + 1013904223) >>> 0;
          const y = (seed >>> 16) % 256;
          const r = 1.6 + ((seed >>> 24) % 3) * 0.7;
          const shade = 20 + ((seed >>> 20) % 14);
          ctx.fillStyle = `rgb(${shade},${shade + 2},${shade + 5})`;
          ctx.beginPath();
          ctx.arc(x, y, r, 0, Math.PI * 2);
          ctx.fill();
        }
        // Subtle twin leather saddle-stitch seams
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
        ctx.lineWidth = 1.4;
        ctx.setLineDash([6, 5]);
        ctx.beginPath();
        ctx.moveTo(0, 32);
        ctx.lineTo(256, 32);
        ctx.moveTo(0, 224);
        ctx.lineTo(256, 224);
        ctx.stroke();
      }, { colorSpace: THREE.SRGBColorSpace, anisotropy: 4 }), 3, 2));

      const leatherBump = track(wrapRepeat(createMotionCanvasTexture(256, 256, ctx => {
        ctx.fillStyle = '#6c6c6c';
        ctx.fillRect(0, 0, 256, 256);
        let seed = 7723;
        for (let i = 0; i < 1800; i += 1) {
          seed = (seed * 1664525 + 1013904223) >>> 0;
          const x = (seed >>> 16) % 256;
          seed = (seed * 1664525 + 1013904223) >>> 0;
          const y = (seed >>> 16) % 256;
          const r = 1.8 + ((seed >>> 24) % 3) * 0.75;
          const shade = 128 + ((seed >>> 20) % 48);
          ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
          ctx.beginPath();
          ctx.arc(x, y, r, 0, Math.PI * 2);
          ctx.fill();
        }
      }, { colorSpace: THREE.NoColorSpace, anisotropy: 4 }), 3, 2));

      // 3. Woven acoustic fabric grille albedo + bump
      const fabricAlbedo = track(wrapRepeat(createMotionCanvasTexture(256, 256, ctx => {
        ctx.fillStyle = '#14171f';
        ctx.fillRect(0, 0, 256, 256);
        const step = 8;
        for (let y = 0; y < 256; y += step) {
          for (let x = 0; x < 256; x += step) {
            const even = ((x / step) + (y / step)) % 2 === 0;
            ctx.fillStyle = even ? '#262b36' : '#1b1f29';
            ctx.fillRect(x + 1, y + 1, step - 2, step - 2);
            ctx.fillStyle = '#0d1017';
            ctx.fillRect(x + 3, y + 3, 2, 2);
          }
        }
      }, { colorSpace: THREE.SRGBColorSpace, anisotropy: 4 }), 5, 5));

      const fabricBump = track(wrapRepeat(createMotionCanvasTexture(256, 256, ctx => {
        ctx.fillStyle = '#404040';
        ctx.fillRect(0, 0, 256, 256);
        const step = 8;
        for (let y = 0; y < 256; y += step) {
          for (let x = 0; x < 256; x += step) {
            ctx.fillStyle = '#c8c8c8';
            ctx.fillRect(x + 1, y + 1, step - 2, step - 2);
            ctx.fillStyle = '#202020';
            ctx.fillRect(x + 3, y + 3, 2, 2);
          }
        }
      }, { colorSpace: THREE.NoColorSpace, anisotropy: 4 }), 5, 5));

      // 4. Matte acoustic polymer micro-bead roughness map
      const polymerRoughness = track(wrapRepeat(createMotionCanvasTexture(256, 256, ctx => {
        ctx.fillStyle = '#707070';
        ctx.fillRect(0, 0, 256, 256);
        let seed = 3137;
        for (let i = 0; i < 2200; i += 1) {
          seed = (seed * 1664525 + 1013904223) >>> 0;
          const x = (seed >>> 16) % 256;
          seed = (seed * 1664525 + 1013904223) >>> 0;
          const y = (seed >>> 16) % 256;
          const v = 96 + ((seed >>> 24) % 44);
          ctx.fillStyle = `rgb(${v},${v},${v})`;
          ctx.fillRect(x, y, 2, 2);
        }
      }, { colorSpace: THREE.NoColorSpace, anisotropy: 4 }), 3, 3));

      // Material 1: Satin acoustic polymer shell (dielectric housing with subtle micro-bead sheen)
      const polymerShellMaterial = track(new THREE.MeshPhysicalMaterial({
        color: primaryColor,
        metalness: cfg.metalness !== undefined ? Math.min(1, Math.max(0, cfg.metalness)) : 0.22,
        roughness: cfg.roughness !== undefined ? Math.min(1, Math.max(0, cfg.roughness)) : 0.44,
        roughnessMap: polymerRoughness,
        clearcoat: 0.14,
        clearcoatRoughness: 0.36,
        envMapIntensity: 1.05,
      }));

      // Material 2: Anodized brushed aluminum/metal (yokes, articulated hinges, slider rails)
      const brushedMetalMaterial = track(new THREE.MeshPhysicalMaterial({
        color: primaryColor.clone().lerp(new THREE.Color(0xdbe4ef), 0.58),
        metalness: 0.88,
        roughness: 0.24,
        bumpMap: brushedMetalBump,
        bumpScale: 0.008,
        roughnessMap: brushedMetalRoughness,
        clearcoat: 0.18,
        clearcoatRoughness: 0.22,
        envMapIntensity: 1.48,
      }));

      // Material 2b: Warm metallic champagne/gold chamfer accent trim
      const trimMetalMaterial = track(new THREE.MeshPhysicalMaterial({
        color: accentColor,
        metalness: 0.9,
        roughness: 0.2,
        bumpMap: brushedMetalBump,
        bumpScale: 0.005,
        clearcoat: 0.22,
        clearcoatRoughness: 0.18,
        emissive: accentColor,
        emissiveIntensity: 0.06,
        envMapIntensity: 1.55,
      }));

      // Material 3: Pebbled stitched leather (outer headband wrap, inner pad, plush earcup cushions)
      const leatherMaterial = track(new THREE.MeshPhysicalMaterial({
        color: 0xffffff,
        map: leatherAlbedo,
        bumpMap: leatherBump,
        bumpScale: 0.02,
        roughness: 0.74,
        metalness: 0.03,
        sheen: 0.35,
        sheenRoughness: 0.62,
        sheenColor: new THREE.Color(0x475569),
        envMapIntensity: 0.65,
      }));

      // Material 4: Woven acoustic driver fabric (inner earcup acoustic baffle mesh)
      const acousticFabricMaterial = track(new THREE.MeshPhysicalMaterial({
        color: 0xffffff,
        map: fabricAlbedo,
        bumpMap: fabricBump,
        bumpScale: 0.016,
        roughness: 0.9,
        metalness: 0.0,
        sheen: 0.22,
        sheenRoughness: 0.78,
        sheenColor: new THREE.Color(0x64748b),
        envMapIntensity: 0.38,
      }));

      // Precision machined earcup medallion texture (brushed concentric rings + crisp studio audio mark)
      const earcupBadgeTexture = track(createMotionCanvasTexture(512, 512, ctx => {
        const cx = 256;
        const cy = 256;
        const bg = ctx.createRadialGradient(cx - 48, cy - 48, 16, cx, cy, 256);
        bg.addColorStop(0, '#2a3444');
        bg.addColorStop(0.55, '#131924');
        bg.addColorStop(1, '#090d14');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, 512, 512);
        // Micro-machined concentric aluminum turning grooves
        for (let r = 36; r < 248; r += 4) {
          ctx.strokeStyle = r % 8 === 0 ? 'rgba(255,255,255,0.065)' : 'rgba(0,0,0,0.12)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.arc(cx, cy, r, 0, Math.PI * 2);
          ctx.stroke();
        }
        // Chamfered metallic outer ring
        ctx.strokeStyle = cfg.accentColor || '#d4a359';
        ctx.lineWidth = 10;
        ctx.beginPath();
        ctx.arc(cx, cy, 224, 0, Math.PI * 2);
        ctx.stroke();
        // Inner fine precision ring
        ctx.strokeStyle = 'rgba(248,250,252,0.22)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(cx, cy, 186, 0, Math.PI * 2);
        ctx.stroke();
        // Minimalist acoustic wave emblem
        ctx.strokeStyle = cfg.accentColor || '#d4a359';
        ctx.lineWidth = 7;
        ctx.lineCap = 'round';
        for (const [dx, hh] of [[-46, 26], [-23, 52], [0, 74], [23, 52], [46, 26]] as const) {
          ctx.beginPath();
          ctx.moveTo(cx + dx, cy - 28 - hh * 0.5);
          ctx.lineTo(cx + dx, cy - 28 + hh * 0.5);
          ctx.stroke();
        }
        ctx.fillStyle = '#f8fafc';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = '700 32px "Plus Jakarta Sans", sans-serif';
        ctx.fillText('AURELIA', cx, cy + 78);
        ctx.font = '600 18px "IBM Plex Mono", monospace';
        ctx.fillStyle = 'rgba(226,232,240,0.72)';
        ctx.fillText('REFERENCE STUDIO', cx, cy + 118);
      }, { colorSpace: THREE.SRGBColorSpace, anisotropy: 8 }));

      // Continuous stitched leather outer headband arch
      const headbandCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-1.12, 0.44, 0),
        new THREE.Vector3(-1.06, 1.06, 0),
        new THREE.Vector3(-0.72, 1.68, 0),
        new THREE.Vector3(0, 1.92, 0),
        new THREE.Vector3(0.72, 1.68, 0),
        new THREE.Vector3(1.06, 1.06, 0),
        new THREE.Vector3(1.12, 0.44, 0),
      ]);
      const headbandOuter = new THREE.Mesh(
        track(new THREE.TubeGeometry(headbandCurve, 80, 0.118, 20, false)),
        leatherMaterial,
      );
      headbandOuter.name = 'headband-outer-wrap';
      root.add(headbandOuter);

      // Subtle brushed metallic spine accent along the top of the headband arch
      const headbandSpineCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-1.07, 1.04, 0),
        new THREE.Vector3(-0.74, 1.72, 0),
        new THREE.Vector3(0, 1.98, 0),
        new THREE.Vector3(0.74, 1.72, 0),
        new THREE.Vector3(1.07, 1.04, 0),
      ]);
      const headbandSpine = new THREE.Mesh(
        track(new THREE.TubeGeometry(headbandSpineCurve, 56, 0.024, 12, false)),
        brushedMetalMaterial,
      );
      headbandSpine.name = 'headband-metal-spine';
      root.add(headbandSpine);

      // Breathable inner headband cushion pad nested flush against the underside of the leather arch
      const innerBandCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.98, 0.96, 0),
        new THREE.Vector3(-0.68, 1.54, 0),
        new THREE.Vector3(0, 1.79, 0),
        new THREE.Vector3(0.68, 1.54, 0),
        new THREE.Vector3(0.98, 0.96, 0),
      ]);
      const innerBandPad = new THREE.Mesh(
        track(new THREE.TubeGeometry(innerBandCurve, 64, 0.068, 16, false)),
        acousticFabricMaterial,
      );
      innerBandPad.name = 'headband-inner-pad';
      root.add(innerBandPad);

      for (const side of [-1, 1]) {
        // Polymer adjustment collar joining leather headband to brushed slider rail
        const collar = new THREE.Mesh(
          track(new THREE.CylinderGeometry(0.112, 0.122, 0.16, 24)),
          polymerShellMaterial,
        );
        collar.position.set(side * 1.12, 0.56, 0);
        collar.rotation.z = side * 0.06;
        collar.name = `hinge-collar-${side < 0 ? 'left' : 'right'}`;
        root.add(collar);

        // Articulated brushed metal adjustment slider & stem connecting collar to yoke apex
        const hinge = new THREE.Mesh(
          track(new THREE.BoxGeometry(0.11, 0.24, 0.14)),
          brushedMetalMaterial,
        );
        hinge.position.set(side * 1.2, 0.48, 0);
        hinge.rotation.z = -side * 0.24;
        hinge.name = `hinge-${side < 0 ? 'left' : 'right'}`;
        root.add(hinge);

        // Chamfered gold accent pin on articulated hinge
        const hingePin = new THREE.Mesh(
          track(new THREE.CylinderGeometry(0.036, 0.036, 0.18, 20)),
          trimMetalMaterial,
        );
        hingePin.rotation.x = Math.PI / 2;
        hingePin.position.set(side * 1.24, 0.44, 0);
        root.add(hingePin);

        // Brushed anodized aluminum yoke fork in the YZ plane cradling the earcup from above
        const yoke = new THREE.Mesh(
          track(new THREE.TorusGeometry(0.47, 0.042, 16, 48, Math.PI)),
          brushedMetalMaterial,
        );
        yoke.position.set(side * 1.24, 0.02, 0);
        yoke.rotation.y = Math.PI / 2;
        yoke.name = `yoke-${side < 0 ? 'left' : 'right'}`;
        root.add(yoke);

        // Machined front/rear gimbal pivot bosses connecting yoke tips cleanly into the earcup shell
        for (const zSide of [-1, 1]) {
          const pivotBoss = new THREE.Mesh(
            track(new THREE.CylinderGeometry(0.052, 0.052, 0.08, 18)),
            trimMetalMaterial,
          );
          pivotBoss.rotation.x = Math.PI / 2;
          pivotBoss.position.set(side * 1.24, 0.02, zSide * 0.45);
          root.add(pivotBoss);
        }

        // Closed-back satin polymer acoustic earcup shell
        const cup = new THREE.Mesh(
          track(new THREE.CylinderGeometry(0.415, 0.445, 0.34, 48, 1)),
          polymerShellMaterial,
        );
        cup.rotation.z = Math.PI / 2;
        cup.position.set(side * 1.22, 0.02, 0);
        cup.name = `closed-back-shell-${side < 0 ? 'left' : 'right'}`;
        root.add(cup);

        // Inner woven acoustic driver fabric baffle (visible from interior 360° turntable angles)
        const innerDriverBaffle = new THREE.Mesh(
          track(new THREE.CircleGeometry(0.32, 40)),
          acousticFabricMaterial,
        );
        innerDriverBaffle.rotation.y = side < 0 ? Math.PI / 2 : -Math.PI / 2;
        innerDriverBaffle.position.set(side * 1.035, 0.02, 0);
        innerDriverBaffle.name = `inner-driver-baffle-${side < 0 ? 'left' : 'right'}`;
        root.add(innerDriverBaffle);

        // Inner earpad cushion (pebbled leather facing inward toward the listener)
        const innerCushion = new THREE.Mesh(
          track(new THREE.TorusGeometry(0.345, 0.108, 20, 56)),
          leatherMaterial,
        );
        innerCushion.rotation.y = Math.PI / 2;
        innerCushion.position.set(side * 1.02, 0.02, 0);
        innerCushion.name = `earcup-cushion-${side < 0 ? 'left' : 'right'}`;
        root.add(innerCushion);

        // Outer beveled metal accent bezel ring framing the earcup faceplate
        const outerAccent = new THREE.Mesh(
          track(new THREE.TorusGeometry(0.385, 0.024, 14, 56)),
          trimMetalMaterial,
        );
        outerAccent.rotation.y = Math.PI / 2;
        outerAccent.position.set(side * 1.395, 0.02, 0);
        outerAccent.name = `outer-accent-ring-${side < 0 ? 'left' : 'right'}`;
        root.add(outerAccent);

        // Outer recessed acoustic mesh vent halo around medallion
        const outerMeshRing = new THREE.Mesh(
          track(new THREE.RingGeometry(0.22, 0.365, 48)),
          acousticFabricMaterial,
        );
        outerMeshRing.rotation.y = side < 0 ? -Math.PI / 2 : Math.PI / 2;
        outerMeshRing.position.set(side * 1.398, 0.02, 0);
        root.add(outerMeshRing);

        // Precision machined earcup medallion faceplate
        const badge = new THREE.Mesh(
          track(new THREE.CircleGeometry(0.225, 44)),
          track(new THREE.MeshPhysicalMaterial({
            map: earcupBadgeTexture,
            metalness: 0.78,
            roughness: 0.22,
            clearcoat: 0.3,
            clearcoatRoughness: 0.16,
            envMapIntensity: 1.4,
          })),
        );
        badge.rotation.y = side < 0 ? -Math.PI / 2 : Math.PI / 2;
        badge.position.set(side * 1.406, 0.02, 0);
        badge.name = `center-medallion-${side < 0 ? 'left' : 'right'}`;
        root.add(badge);

        // Raised brushed metal acoustic center cap
        const centerCap = new THREE.Mesh(
          track(new THREE.TorusGeometry(0.225, 0.012, 12, 48)),
          brushedMetalMaterial,
        );
        centerCap.rotation.y = Math.PI / 2;
        centerCap.position.set(side * 1.408, 0.02, 0);
        root.add(centerCap);
      }

      // Grounded studio contact shadows (rotating cleanly beneath the left & right earcups)
      const contactShadowTexture = track(createMotionCanvasTexture(256, 256, ctx => {
        const g = ctx.createRadialGradient(128, 128, 8, 128, 128, 122);
        g.addColorStop(0, 'rgba(2, 5, 14, 0.78)');
        g.addColorStop(0.42, 'rgba(2, 5, 14, 0.42)');
        g.addColorStop(0.76, 'rgba(2, 5, 14, 0.1)');
        g.addColorStop(1, 'rgba(2, 5, 14, 0)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, 256, 256);
      }, { colorSpace: THREE.SRGBColorSpace, anisotropy: 2 }));

      const contactShadowMat = track(new THREE.MeshBasicMaterial({
        map: contactShadowTexture,
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
      }));
      const shadowGroup = new THREE.Group();
      shadowGroup.name = 'grounded-contact-shadows';
      shadowGroup.userData.excludeFromExplode = true;
      for (const side of [-1, 1]) {
        const cupShadow = new THREE.Mesh(
          track(new THREE.PlaneGeometry(1.12, 1.08)),
          contactShadowMat,
        );
        cupShadow.rotation.x = -Math.PI / 2;
        cupShadow.position.set(side * 1.2, -0.46, 0);
        shadowGroup.add(cupShadow);
      }
      root.add(shadowGroup);

      // Stationary studio reflection surface with true grayscale alphaMap (Three.js reads green channel)
      const floorAlphaTexture = track(createMotionCanvasTexture(256, 256, ctx => {
        ctx.fillStyle = '#000000';
        ctx.fillRect(0, 0, 256, 256);
        const g = ctx.createRadialGradient(128, 128, 10, 128, 128, 124);
        g.addColorStop(0, '#ffffff');
        g.addColorStop(0.42, '#9a9a9a');
        g.addColorStop(0.72, '#242424');
        g.addColorStop(0.92, '#000000');
        g.addColorStop(1, '#000000');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, 256, 256);
      }, { colorSpace: THREE.NoColorSpace, anisotropy: 2 }));

      const studioFloor = new THREE.Mesh(
        track(new THREE.CircleGeometry(2.45, 64)),
        track(new THREE.MeshPhysicalMaterial({
          color: 0x0b1220,
          metalness: 0.32,
          roughness: 0.18,
          clearcoat: 0.9,
          clearcoatRoughness: 0.14,
          alphaMap: floorAlphaTexture,
          transparent: true,
          opacity: 0.46,
          depthWrite: false,
          envMapIntensity: 1.1,
        })),
      );
      studioFloor.rotation.x = -Math.PI / 2;
      studioFloor.position.set(0, -0.48, 0);
      studioFloor.name = 'studio-reflection-surface';
      scene.add(studioFloor);
    } else if (cfg.primitive === 'product-box') {
      // Composite product packaging box on studio pedestal with metallic ribbon trim
      const basePedestal = new THREE.Mesh(
        track(new THREE.CylinderGeometry(1.9, 2.05, 0.2, 48)),
        track(createMotionStandardMaterial({ color: 0x0f172a, metalness: 0.6, roughness: 0.38 })),
      );
      basePedestal.position.y = -1.25;
      root.add(basePedestal);

      const boxBody = new THREE.Mesh(
        track(new THREE.BoxGeometry(1.85, 2.05, 1.25)),
        track(createMotionStandardMaterial({
          color: primaryColor,
          metalness: cfg.metalness ?? 0.35,
          roughness: cfg.roughness ?? 0.32,
        })),
      );
      boxBody.position.y = -0.12;
      root.add(boxBody);

      const lid = new THREE.Mesh(
        track(new THREE.BoxGeometry(1.92, 0.38, 1.32)),
        track(createMotionStandardMaterial({ color: 0x1e293b, metalness: 0.55, roughness: 0.28 })),
      );
      lid.position.y = 0.85;
      root.add(lid);

      const badge = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.95, 0.42, 0.04)),
        track(createMotionStandardMaterial({
          color: accentColor,
          emissive: accentColor,
          emissiveIntensity: 0.35,
          metalness: 0.75,
          roughness: 0.2,
        })),
      );
      badge.position.set(0, 0.05, 0.64);
      root.add(badge);
    } else if (cfg.primitive === 'data-towers') {
      // Multi-part 3D infographic bar sculpture on grid plinth
      const plinth = new THREE.Mesh(
        track(new THREE.BoxGeometry(3.5, 0.18, 2.1)),
        track(createMotionStandardMaterial({ color: 0x0f172a, metalness: 0.62, roughness: 0.35 })),
      );
      plinth.position.y = -1.15;
      root.add(plinth);

      // Illuminated telemetry grid frame on plinth
      const plinthRim = new THREE.Mesh(
        track(new THREE.BoxGeometry(3.56, 0.04, 2.16)),
        track(createMotionStandardMaterial({
          color: accentColor,
          emissive: accentColor,
          emissiveIntensity: 0.95,
          roughness: 0.2,
        })),
      );
      plinthRim.position.y = -1.07;
      root.add(plinthRim);

      const heights = [0.85, 1.35, 1.9, 2.45, 1.65];
      const colors = [0x38bdf8, 0x0ea5e9, 0x6366f1, 0xf97316, 0x22c55e];
      heights.forEach((h, idx) => {
        const bar = new THREE.Mesh(
          track(new THREE.BoxGeometry(0.42, h, 0.42)),
          track(createMotionStandardMaterial({
            color: colors[idx],
            emissive: colors[idx],
            emissiveIntensity: 0.32,
            metalness: 0.55,
            roughness: 0.18,
          })),
        );
        bar.position.set(-1.2 + idx * 0.6, -1.06 + h / 2, 0);
        root.add(bar);

        const cap = new THREE.Mesh(
          track(new THREE.BoxGeometry(0.48, 0.07, 0.48)),
          track(createMotionStandardMaterial({ color: 0xf8fafc, emissive: colors[idx], emissiveIntensity: 0.85 })),
        );
        cap.position.set(-1.2 + idx * 0.6, -1.06 + h + 0.035, 0);
        root.add(cap);
      });
    } else if (cfg.primitive === 'cube-cluster') {
      // Architectural modular cube cluster with glowing core
      const matA = track(createMotionStandardMaterial({
        color: primaryColor,
        metalness: cfg.metalness ?? 0.65,
        roughness: cfg.roughness ?? 0.25,
      }));
      const matB = track(createMotionStandardMaterial({
        color: 0x1e293b,
        metalness: 0.78,
        roughness: 0.22,
      }));
      const matGlow = track(createMotionStandardMaterial({
        color: accentColor,
        emissive: accentColor,
        emissiveIntensity: 0.9,
        roughness: 0.2,
      }));
      const offsets: Array<[number, number, number, number, number]> = [
        [0, 0, 0, 1.05, 2],
        [-0.95, 0.4, 0.35, 0.68, 0],
        [0.95, -0.35, -0.3, 0.72, 0],
        [0.35, 0.95, -0.4, 0.62, 1],
        [-0.45, -0.9, 0.45, 0.65, 1],
        [0.5, 0.25, 0.85, 0.52, 0],
      ];
      for (const [x, y, z, s, kind] of offsets) {
        const mesh = new THREE.Mesh(
          track(new THREE.BoxGeometry(s, s, s)),
          kind === 2 ? matGlow : kind === 1 ? matB : matA,
        );
        mesh.position.set(x, y, z);
        root.add(mesh);
      }
    } else if (cfg.primitive === 'camera-lens') {
      // Cinema prime lens composite (barrel + focus ring + red accent stripe + coated glass front element)
      const barrelMat = track(createMotionStandardMaterial({ color: 0x18181b, metalness: 0.72, roughness: 0.32 }));
      const gripMat = track(createMotionStandardMaterial({ color: 0x27272a, metalness: 0.45, roughness: 0.65 }));
      const barrel = new THREE.Mesh(track(new THREE.CylinderGeometry(1.18, 1.04, 1.9, 40)), barrelMat);
      barrel.rotation.x = Math.PI / 2;
      root.add(barrel);

      const focusRing = new THREE.Mesh(track(new THREE.CylinderGeometry(1.24, 1.24, 0.56, 40)), gripMat);
      focusRing.rotation.x = Math.PI / 2;
      focusRing.position.z = 0.2;
      root.add(focusRing);

      const accentRing = new THREE.Mesh(
        track(new THREE.TorusGeometry(1.2, 0.04, 14, 48)),
        track(createMotionStandardMaterial({
          color: accentColor,
          emissive: accentColor,
          emissiveIntensity: 0.65,
          metalness: 0.8,
          roughness: 0.2,
        })),
      );
      accentRing.position.z = 0.72;
      root.add(accentRing);

      const glass = new THREE.Mesh(
        track(new THREE.SphereGeometry(0.95, 32, 20, 0, Math.PI * 2, 0, Math.PI * 0.35)),
        track(createMotionStandardMaterial({
          color: primaryColor,
          emissive: primaryColor,
          emissiveIntensity: 0.35,
          metalness: 0.92,
          roughness: 0.06,
        })),
      );
      glass.rotation.x = Math.PI / 2;
      glass.position.z = 0.45;
      root.add(glass);
    } else if (cfg.primitive === 'medical-molecule') {
      // Sculptural multi-layered PDE5 / cGMP studio molecular assembly:
      // translucent glass-ceramic receptor cavity + brushed titanium covalent lattice
      // + luminous cGMP messenger nodes + precision dual orbital calibration rings.
      const receptorMat = track(new THREE.MeshPhysicalMaterial({
        color: primaryColor.clone().lerp(new THREE.Color('#0f2847'), 0.25),
        emissive: primaryColor,
        emissiveIntensity: 0.22,
        metalness: 0.14,
        roughness: 0.16,
        clearcoat: 1.0,
        clearcoatRoughness: 0.12,
        transmission: 0.35,
        ior: 1.46,
        thickness: 0.9,
        transparent: true,
        opacity: 0.92,
      }));
      const messengerMat = track(new THREE.MeshPhysicalMaterial({
        color: accentColor,
        emissive: accentColor,
        emissiveIntensity: 0.42,
        metalness: 0.22,
        roughness: 0.14,
        clearcoat: 1.0,
        clearcoatRoughness: 0.08,
      }));
      const inhibitorMat = track(new THREE.MeshPhysicalMaterial({
        color: new THREE.Color('#60a5fa'),
        emissive: new THREE.Color('#2563eb'),
        emissiveIntensity: 0.36,
        metalness: 0.32,
        roughness: 0.18,
        clearcoat: 0.85,
        clearcoatRoughness: 0.12,
      }));
      const bondMat = track(new THREE.MeshPhysicalMaterial({
        color: 0xdbeafe,
        metalness: 0.86,
        roughness: 0.18,
        clearcoat: 0.4,
      }));

      // Central catalytic core cluster (organic receptor pocket motif)
      const core = new THREE.Mesh(track(new THREE.IcosahedronGeometry(0.56, 3)), receptorMat);
      root.add(core);
      const collar = new THREE.Mesh(track(new THREE.TorusGeometry(0.74, 0.085, 20, 64)), receptorMat);
      collar.rotation.set(Math.PI * 0.42, 0.35, 0.15);
      root.add(collar);

      // Multi-tier molecular nodes with double-bond struts & capped collars
      const atomSpecs: Array<{ pos: [number, number, number]; rad: number; mat: THREE.Material }> = [
        { pos: [1.34, 0.56, 0.24], rad: 0.34, mat: messengerMat },
        { pos: [-1.28, 0.64, -0.34], rad: 0.32, mat: inhibitorMat },
        { pos: [0.54, -1.22, 0.52], rad: 0.30, mat: messengerMat },
        { pos: [-0.62, -1.06, -0.72], rad: 0.28, mat: receptorMat },
        { pos: [0.16, 1.38, -0.42], rad: 0.31, mat: inhibitorMat },
        { pos: [0.92, -0.32, -1.08], rad: 0.22, mat: messengerMat },
        { pos: [-0.96, -0.26, 0.94], rad: 0.23, mat: inhibitorMat },
        { pos: [1.94, 0.96, 0.46], rad: 0.17, mat: inhibitorMat },
        { pos: [-1.86, 1.02, -0.58], rad: 0.16, mat: messengerMat },
      ];
      const sphereGeo = track(new THREE.SphereGeometry(1, 28, 22));
      const collarGeo = track(new THREE.CylinderGeometry(0.11, 0.11, 0.08, 16));
      atomSpecs.forEach((spec, idx) => {
        const [ox, oy, oz] = spec.pos;
        const atom = new THREE.Mesh(sphereGeo, spec.mat);
        atom.scale.setScalar(spec.rad);
        atom.position.set(ox, oy, oz);
        root.add(atom);

        const anchor = idx >= 7 ? new THREE.Vector3(...atomSpecs[idx - 7].pos) : new THREE.Vector3(0, 0, 0);
        const end = new THREE.Vector3(ox, oy, oz);
        const delta = end.clone().sub(anchor);
        const len = delta.length();
        const dir = delta.clone().normalize();
        const quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);

        const bond = new THREE.Mesh(track(new THREE.CylinderGeometry(0.055, 0.055, len, 14)), bondMat);
        bond.position.copy(anchor).addScaledVector(delta, 0.5);
        bond.quaternion.copy(quat);
        root.add(bond);

        // Precision machined connector collar midway along primary bonds
        if (idx < 5) {
          const midCollar = new THREE.Mesh(collarGeo, bondMat);
          midCollar.position.copy(anchor).addScaledVector(delta, 0.52);
          midCollar.quaternion.copy(quat);
          root.add(midCollar);
        }
      });

      // Twin precision optical orbital rings with small orbiting signal beads
      const ringMatA = track(createMotionStandardMaterial({
        color: accentColor,
        emissive: accentColor,
        emissiveIntensity: 0.85,
        metalness: 0.65,
        roughness: 0.18,
      }));
      const ringMatB = track(createMotionStandardMaterial({
        color: 0x93c5fd,
        emissive: 0x38bdf8,
        emissiveIntensity: 0.62,
        metalness: 0.65,
        roughness: 0.2,
      }));
      const orbitA = new THREE.Mesh(track(new THREE.TorusGeometry(1.78, 0.018, 14, 84)), ringMatA);
      orbitA.rotation.set(Math.PI * 0.34, 0.42, 0);
      root.add(orbitA);
      const orbitB = new THREE.Mesh(track(new THREE.TorusGeometry(1.56, 0.015, 14, 84)), ringMatB);
      orbitB.rotation.set(-Math.PI * 0.28, -0.52, 0.34);
      root.add(orbitB);
    } else if (cfg.primitive === 'pharma-amber-vial') {
      // Lathe-turned borosilicate amber laboratory research vial (UK-92,480):
      // physical amber glass shell, internal refractive liquid column + meniscus,
      // brushed anodized aluminum crimp seal, procedural archival paper band, and studio plinth.
      const vialProfile = [
        new THREE.Vector2(0.0, -1.28),
        new THREE.Vector2(0.68, -1.28),
        new THREE.Vector2(0.76, -1.20),
        new THREE.Vector2(0.76, 0.42),
        new THREE.Vector2(0.70, 0.62),
        new THREE.Vector2(0.46, 0.78),
        new THREE.Vector2(0.46, 1.06),
        new THREE.Vector2(0.54, 1.12),
        new THREE.Vector2(0.54, 1.24),
        new THREE.Vector2(0.40, 1.24),
      ];
      const glassMat = track(new THREE.MeshPhysicalMaterial({
        color: new THREE.Color('#9a480d'),
        emissive: new THREE.Color('#4d1f03'),
        emissiveIntensity: 0.26,
        metalness: 0.06,
        roughness: 0.07,
        clearcoat: 1.0,
        clearcoatRoughness: 0.05,
        transmission: 0.48,
        ior: 1.51,
        thickness: 0.65,
        transparent: true,
        opacity: 0.94,
      }));
      const vialBody = new THREE.Mesh(track(new THREE.LatheGeometry(vialProfile, 56)), glassMat);
      root.add(vialBody);

      // Internal golden-amber reagent liquid volume + glossy meniscus cap
      const liquidMat = track(new THREE.MeshPhysicalMaterial({
        color: new THREE.Color('#d97706'),
        emissive: new THREE.Color('#92400e'),
        emissiveIntensity: 0.38,
        metalness: 0.02,
        roughness: 0.09,
        clearcoat: 1.0,
        clearcoatRoughness: 0.06,
      }));
      const liquidCol = new THREE.Mesh(track(new THREE.CylinderGeometry(0.66, 0.66, 1.26, 48)), liquidMat);
      liquidCol.position.y = -0.52;
      root.add(liquidCol);
      const meniscus = new THREE.Mesh(
        track(new THREE.TorusGeometry(0.62, 0.04, 16, 48)),
        track(new THREE.MeshPhysicalMaterial({
          color: new THREE.Color('#fbbf24'),
          emissive: new THREE.Color('#d97706'),
          emissiveIntensity: 0.45,
          roughness: 0.1,
          metalness: 0.1,
        })),
      );
      meniscus.rotation.x = Math.PI / 2;
      meniscus.position.y = 0.11;
      root.add(meniscus);

      // Heavy borosilicate base glass ring for caustic optical depth
      const baseGlass = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.73, 0.70, 0.16, 48)),
        track(new THREE.MeshPhysicalMaterial({
          color: new THREE.Color('#78350f'),
          emissive: new THREE.Color('#451a03'),
          emissiveIntensity: 0.25,
          metalness: 0.1,
          roughness: 0.08,
          clearcoat: 1.0,
        })),
      );
      baseGlass.position.y = -1.21;
      root.add(baseGlass);

      // Crisp procedural archival ivory paper laboratory label: UK-92,480
      const labelTex = track(createMotionCanvasTexture(1024, 384, ctx => {
        ctx.fillStyle = '#f2ece1';
        ctx.fillRect(0, 0, 1024, 384);
        // Subtle archival linen paper rules
        ctx.fillStyle = 'rgba(15, 23, 42, 0.04)';
        for (let y = 0; y < 384; y += 6) ctx.fillRect(0, y, 1024, 1);
        // Top & bottom calibrated hairline borders
        ctx.fillStyle = '#0f2238';
        ctx.fillRect(0, 22, 1024, 8);
        ctx.fillStyle = '#b46924';
        ctx.fillRect(0, 354, 1024, 6);
        // Center front panel (wraps cleanly around +Z)
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#64748b';
        ctx.font = '700 26px "IBM Plex Mono", monospace';
        ctx.fillText('DEVELOPMENT COMPOUND · ILLUSTRATIVE', 512, 86);
        ctx.fillStyle = '#0b1829';
        ctx.font = '800 84px "IBM Plex Mono", monospace';
        ctx.fillText('UK-92,480', 512, 188);
        ctx.fillStyle = '#334155';
        ctx.font = '700 28px "Plus Jakarta Sans", system-ui, sans-serif';
        ctx.fillText('CARDIOVASCULAR RESEARCH PROGRAMME', 512, 276);
        // Subtle vertical calibration ticks flanking the label
        ctx.fillStyle = 'rgba(15, 23, 42, 0.35)';
        for (let i = 0; i < 6; i += 1) {
          ctx.fillRect(140, 110 + i * 32, i % 2 === 0 ? 44 : 26, 3);
          ctx.fillRect(840 + (i % 2 === 0 ? 0 : 18), 110 + i * 32, i % 2 === 0 ? 44 : 26, 3);
        }
      }, { colorSpace: THREE.SRGBColorSpace, anisotropy: 8 }));
      const labelMat = track(new THREE.MeshStandardMaterial({
        map: labelTex,
        roughness: 0.86,
        metalness: 0.02,
      }));
      // Partial wrap around vial waist so amber glass remains visible at top, bottom & rear
      const labelBand = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.774, 0.774, 1.02, 56, 1, true, -Math.PI * 0.48, Math.PI * 0.96)),
        labelMat,
      );
      labelBand.position.y = -0.34;
      labelBand.rotation.y = Math.PI * 0.5;
      root.add(labelBand);

      // Brushed anodized aluminum crimp cap with fine knurled grip collar
      const aluMat = track(new THREE.MeshPhysicalMaterial({
        color: new THREE.Color('#cbd5e1'),
        metalness: 0.92,
        roughness: 0.24,
        clearcoat: 0.35,
        clearcoatRoughness: 0.2,
      }));
      const capMain = new THREE.Mesh(track(new THREE.CylinderGeometry(0.57, 0.58, 0.42, 48)), aluMat);
      capMain.position.y = 1.24;
      root.add(capMain);
      const capCrown = new THREE.Mesh(track(new THREE.CylinderGeometry(0.50, 0.57, 0.09, 48)), aluMat);
      capCrown.position.y = 1.49;
      root.add(capCrown);
      const capSealLip = new THREE.Mesh(track(new THREE.TorusGeometry(0.57, 0.035, 14, 48)), aluMat);
      capSealLip.rotation.x = Math.PI / 2;
      capSealLip.position.y = 1.04;
      root.add(capSealLip);
      // Fine knurled vertical grip flutes around upper cap ring
      const fluteGeo = track(new THREE.BoxGeometry(0.024, 0.22, 0.04));
      for (let i = 0; i < 28; i += 1) {
        const ang = (i / 28) * Math.PI * 2;
        const flute = new THREE.Mesh(fluteGeo, aluMat);
        flute.position.set(Math.cos(ang) * 0.575, 1.30, Math.sin(ang) * 0.575);
        flute.rotation.y = -ang;
        root.add(flute);
      }
      // Subtle amber rim-glow disc beneath vial on dark stage
      const glowHalo = new THREE.Mesh(
        track(new THREE.CircleGeometry(1.18, 48)),
        track(new THREE.MeshBasicMaterial({
          color: 0xd97706,
          transparent: true,
          opacity: 0.14,
          depthWrite: false,
        })),
      );
      glowHalo.rotation.x = -Math.PI / 2;
      glowHalo.position.y = -1.32;
      root.add(glowHalo);
      root.rotation.set(0.08, -0.25, 0);
    } else if (cfg.primitive === 'blue-diamond-tablet') {
      // Sculpted bevelled rounded-rhombus sapphire-blue tablet (strictly unbranded:
      // zero logo, zero text imprint, zero packaging) resting over a satin obsidian plinth.
      const diamondShape = new THREE.Shape();
      diamondShape.moveTo(0, 1.18);
      diamondShape.quadraticCurveTo(0.32, 1.12, 0.98, 0.36);
      diamondShape.quadraticCurveTo(1.22, 0, 0.98, -0.36);
      diamondShape.quadraticCurveTo(0.32, -1.12, 0, -1.18);
      diamondShape.quadraticCurveTo(-0.32, -1.12, -0.98, -0.36);
      diamondShape.quadraticCurveTo(-1.22, 0, -0.98, 0.36);
      diamondShape.quadraticCurveTo(-0.32, 1.12, 0, 1.18);

      const tabletGeo = track(new THREE.ExtrudeGeometry(diamondShape, {
        depth: 0.34,
        bevelEnabled: true,
        bevelSegments: 10,
        steps: 1,
        bevelSize: 0.16,
        bevelThickness: 0.15,
        curveSegments: 36,
      }));
      tabletGeo.center();

      // Micro-grain satin pharmaceutical film coating bump map
      const coatBump = track(createMotionCanvasTexture(256, 256, ctx => {
        ctx.fillStyle = '#808080';
        ctx.fillRect(0, 0, 256, 256);
        let seed = 31337;
        for (let i = 0; i < 3600; i += 1) {
          seed = (seed * 1664525 + 1013904223) >>> 0;
          const x = (seed >>> 16) % 256;
          seed = (seed * 1664525 + 1013904223) >>> 0;
          const y = (seed >>> 16) % 256;
          const shade = 114 + ((seed >>> 24) % 28);
          ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
          ctx.fillRect(x, y, 2, 2);
        }
      }, { colorSpace: THREE.NoColorSpace, anisotropy: 4 }));
      coatBump.wrapS = THREE.RepeatWrapping;
      coatBump.wrapT = THREE.RepeatWrapping;
      coatBump.repeat.set(3, 3);

      const tabletMat = track(new THREE.MeshPhysicalMaterial({
        color: new THREE.Color('#2574d8'),
        emissive: new THREE.Color('#0c2d64'),
        emissiveIntensity: 0.28,
        metalness: 0.08,
        roughness: 0.28,
        clearcoat: 0.72,
        clearcoatRoughness: 0.22,
        bumpMap: coatBump,
        bumpScale: 0.008,
      }));
      const tabletMesh = new THREE.Mesh(tabletGeo, tabletMat);
      tabletMesh.rotation.set(-Math.PI * 0.36, 0.28, 0.22);
      tabletMesh.position.y = 0.08;
      root.add(tabletMesh);

      // Dark obsidian satin studio reflection plinth with subtle sapphire rim reflection
      const plinthMat = track(new THREE.MeshPhysicalMaterial({
        color: new THREE.Color('#070d19'),
        metalness: 0.22,
        roughness: 0.24,
        clearcoat: 0.65,
        clearcoatRoughness: 0.28,
      }));
      const plinth = new THREE.Mesh(track(new THREE.CylinderGeometry(1.75, 1.88, 0.14, 64)), plinthMat);
      plinth.position.y = -1.04;
      root.add(plinth);

      const rimRing = new THREE.Mesh(
        track(new THREE.TorusGeometry(1.75, 0.014, 14, 72)),
        track(createMotionStandardMaterial({
          color: 0x3b82f6,
          emissive: 0x2563eb,
          emissiveIntensity: 0.95,
          metalness: 0.5,
          roughness: 0.2,
        })),
      );
      rimRing.rotation.x = Math.PI / 2;
      rimRing.position.y = -0.96;
      root.add(rimRing);

      const glowPool = new THREE.Mesh(
        track(new THREE.CircleGeometry(1.38, 48)),
        track(new THREE.MeshBasicMaterial({
          color: 0x2563eb,
          transparent: true,
          opacity: 0.18,
          depthWrite: false,
        })),
      );
      glowPool.rotation.x = -Math.PI / 2;
      glowPool.position.y = -0.955;
      root.add(glowPool);
    } else if (cfg.primitive === 'security-hardware-key') {
      // Composite FIDO2 / MFA Hardware Security Key: bead-blasted matte obsidian body
      // with keyring aperture, brushed warm-gold capacitive touch disc, emerald LED
      // verification ring, stainless USB-C tongue with gold contact pins, and basalt plinth.
      const accentCol = new THREE.Color(cfg.accentColor || '#10b981');
      const bodyShape = new THREE.Shape();
      bodyShape.moveTo(-0.55, -0.56);
      bodyShape.lineTo(0.86, -0.56);
      bodyShape.quadraticCurveTo(1.16, -0.56, 1.16, -0.26);
      bodyShape.lineTo(1.16, 0.26);
      bodyShape.quadraticCurveTo(1.16, 0.56, 0.86, 0.56);
      bodyShape.lineTo(-0.55, 0.56);
      bodyShape.quadraticCurveTo(-0.82, 0.56, -0.82, 0.30);
      bodyShape.lineTo(-0.82, -0.30);
      bodyShape.quadraticCurveTo(-0.82, -0.56, -0.55, -0.56);

      // Precision machined keyring slot aperture
      const slotHole = new THREE.Path();
      slotHole.absellipse(0.86, 0, 0.11, 0.26, 0, Math.PI * 2, true, 0);
      bodyShape.holes.push(slotHole);

      const bodyGeo = track(new THREE.ExtrudeGeometry(bodyShape, {
        depth: 0.20,
        bevelEnabled: true,
        bevelSegments: 6,
        steps: 1,
        bevelSize: 0.055,
        bevelThickness: 0.05,
        curveSegments: 28,
      }));
      bodyGeo.center();

      const keyGroup = new THREE.Group();
      const obsidianMat = track(new THREE.MeshPhysicalMaterial({
        color: new THREE.Color('#141923'),
        metalness: 0.24,
        roughness: 0.62,
        clearcoat: 0.22,
        clearcoatRoughness: 0.48,
      }));
      const bodyMesh = new THREE.Mesh(bodyGeo, obsidianMat);
      keyGroup.add(bodyMesh);

      // Concentric brushed-gold capacitive sensor texture
      const goldTex = track(createMotionCanvasTexture(256, 256, ctx => {
        ctx.fillStyle = '#d4af5f';
        ctx.fillRect(0, 0, 256, 256);
        for (let r = 8; r < 126; r += 3) {
          ctx.strokeStyle = r % 6 === 0 ? 'rgba(255,244,214,0.34)' : 'rgba(110,78,24,0.28)';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.arc(128, 128, r, 0, Math.PI * 2);
          ctx.stroke();
        }
      }, { colorSpace: THREE.SRGBColorSpace, anisotropy: 4 }));

      const goldMat = track(new THREE.MeshPhysicalMaterial({
        color: new THREE.Color('#e2be72'),
        map: goldTex,
        metalness: 0.92,
        roughness: 0.22,
        clearcoat: 0.45,
        clearcoatRoughness: 0.22,
      }));

      // Capacitive gold ring + dark matte sensor core
      const touchRing = new THREE.Mesh(track(new THREE.TorusGeometry(0.32, 0.068, 20, 64)), goldMat);
      touchRing.position.set(0.08, 0, 0.145);
      keyGroup.add(touchRing);

      const sensorCore = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.245, 0.245, 0.05, 48)),
        track(new THREE.MeshPhysicalMaterial({
          color: new THREE.Color('#0c1118'),
          metalness: 0.12,
          roughness: 0.72,
        })),
      );
      sensorCore.rotation.x = Math.PI / 2;
      sensorCore.position.set(0.08, 0, 0.135);
      keyGroup.add(sensorCore);

      // Verification LED halo inset
      const ledRing = new THREE.Mesh(
        track(new THREE.TorusGeometry(0.415, 0.014, 14, 64)),
        track(createMotionStandardMaterial({
          color: accentCol.getHex(),
          emissive: accentCol.getHex(),
          emissiveIntensity: 1.35,
          metalness: 0.2,
          roughness: 0.18,
        })),
      );
      ledRing.position.set(0.08, 0, 0.155);
      keyGroup.add(ledRing);

      // Brushed stainless steel USB-C connector tongue + inner gold pins
      const steelMat = track(new THREE.MeshPhysicalMaterial({
        color: new THREE.Color('#cbd5e1'),
        metalness: 0.94,
        roughness: 0.18,
        clearcoat: 0.35,
      }));
      const connectorShell = new THREE.Mesh(track(new THREE.BoxGeometry(0.62, 0.48, 0.15)), steelMat);
      connectorShell.position.set(-1.14, 0, 0);
      keyGroup.add(connectorShell);

      const connectorCollar = new THREE.Mesh(track(new THREE.BoxGeometry(0.10, 0.54, 0.19)), steelMat);
      connectorCollar.position.set(-0.84, 0, 0);
      keyGroup.add(connectorCollar);

      for (let i = -2; i <= 2; i += 1) {
        const pin = new THREE.Mesh(track(new THREE.BoxGeometry(0.32, 0.042, 0.024)), goldMat);
        pin.position.set(-1.24, i * 0.082, 0.074);
        keyGroup.add(pin);
      }

      keyGroup.rotation.set(-0.34, 0.36, 0.14);
      keyGroup.position.set(0.12, 0.14, 0);
      root.add(keyGroup);

      // Grounded dark basalt plinth + accent reflection ring
      const plinth = new THREE.Mesh(
        track(new THREE.CylinderGeometry(1.72, 1.84, 0.14, 64)),
        track(new THREE.MeshPhysicalMaterial({
          color: new THREE.Color('#070b12'),
          metalness: 0.2,
          roughness: 0.28,
          clearcoat: 0.55,
          clearcoatRoughness: 0.3,
        })),
      );
      plinth.position.y = -1.04;
      root.add(plinth);

      const plinthRim = new THREE.Mesh(
        track(new THREE.TorusGeometry(1.72, 0.014, 14, 72)),
        track(createMotionStandardMaterial({
          color: accentCol.getHex(),
          emissive: accentCol.getHex(),
          emissiveIntensity: 0.9,
          metalness: 0.4,
          roughness: 0.2,
        })),
      );
      plinthRim.rotation.x = Math.PI / 2;
      plinthRim.position.y = -0.96;
      root.add(plinthRim);
    } else if (cfg.primitive === 'credential-vault-lock') {
      // Sculptural architectural brushed-titanium cryptographic padlock with matte-obsidian
      // recessed faceplate, hardened chrome U-shackle, optical glass core, and plinth.
      const accentCol = new THREE.Color(cfg.accentColor || '#ef4444');

      // Brushed titanium linear grain bump texture
      const brushedTex = track(createMotionCanvasTexture(256, 256, ctx => {
        ctx.fillStyle = '#808080';
        ctx.fillRect(0, 0, 256, 256);
        let seed = 91823;
        for (let y = 0; y < 256; y += 1) {
          seed = (seed * 1664525 + 1013904223) >>> 0;
          const v = 112 + ((seed >>> 24) % 32);
          ctx.fillStyle = `rgb(${v},${v},${v})`;
          ctx.fillRect(0, y, 256, 1);
        }
      }, { colorSpace: THREE.NoColorSpace, anisotropy: 4 }));

      const titaniumMat = track(new THREE.MeshPhysicalMaterial({
        color: new THREE.Color('#64748b'),
        metalness: 0.88,
        roughness: 0.28,
        bumpMap: brushedTex,
        bumpScale: 0.012,
        clearcoat: 0.28,
        clearcoatRoughness: 0.32,
      }));
      const matteObsidianMat = track(new THREE.MeshPhysicalMaterial({
        color: new THREE.Color('#0c111a'),
        metalness: 0.16,
        roughness: 0.72,
      }));
      const chromeMat = track(new THREE.MeshPhysicalMaterial({
        color: new THREE.Color('#e2e8f0'),
        metalness: 0.96,
        roughness: 0.12,
        clearcoat: 0.6,
      }));
      const accentGlowMat = track(createMotionStandardMaterial({
        color: accentCol.getHex(),
        emissive: accentCol.getHex(),
        emissiveIntensity: 1.25,
        metalness: 0.3,
        roughness: 0.2,
      }));

      const lockGroup = new THREE.Group();

      // Main chamfered architectural body
      const lockShape = new THREE.Shape();
      lockShape.moveTo(-0.76, -0.78);
      lockShape.lineTo(0.76, -0.78);
      lockShape.quadraticCurveTo(0.92, -0.78, 0.92, -0.60);
      lockShape.lineTo(0.92, 0.42);
      lockShape.quadraticCurveTo(0.92, 0.58, 0.76, 0.58);
      lockShape.lineTo(-0.76, 0.58);
      lockShape.quadraticCurveTo(-0.92, 0.58, -0.92, 0.42);
      lockShape.lineTo(-0.92, -0.60);
      lockShape.quadraticCurveTo(-0.92, -0.78, -0.76, -0.78);

      const lockBodyGeo = track(new THREE.ExtrudeGeometry(lockShape, {
        depth: 0.48,
        bevelEnabled: true,
        bevelSegments: 6,
        steps: 1,
        bevelSize: 0.07,
        bevelThickness: 0.07,
        curveSegments: 24,
      }));
      lockBodyGeo.center();
      const lockBody = new THREE.Mesh(lockBodyGeo, titaniumMat);
      lockBody.position.y = -0.22;
      lockGroup.add(lockBody);

      // Matte obsidian recessed front plate (high roughness contrast against titanium)
      const facePlate = new THREE.Mesh(track(new THREE.BoxGeometry(1.42, 0.98, 0.06)), matteObsidianMat);
      facePlate.position.set(0, -0.22, 0.30);
      lockGroup.add(facePlate);

      // Recessed cryptographic optical core & crystal glass window
      const coreHalo = new THREE.Mesh(track(new THREE.TorusGeometry(0.28, 0.036, 18, 48)), accentGlowMat);
      coreHalo.position.set(0, -0.18, 0.34);
      lockGroup.add(coreHalo);

      const keyholeStem = new THREE.Mesh(track(new THREE.BoxGeometry(0.08, 0.24, 0.04)), accentGlowMat);
      keyholeStem.position.set(0, -0.32, 0.335);
      lockGroup.add(keyholeStem);

      const glassLens = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.35, 0.35, 0.04, 48)),
        track(new THREE.MeshPhysicalMaterial({
          color: new THREE.Color('#dbeafe'),
          metalness: 0.05,
          roughness: 0.06,
          transparent: true,
          opacity: 0.32,
          clearcoat: 1.0,
          depthWrite: false,
        })),
      );
      glassLens.rotation.x = Math.PI / 2;
      glassLens.position.set(0, -0.22, 0.36);
      lockGroup.add(glassLens);

      // Hardened chrome U-shackle + machined entry collars
      const shacklePath = new THREE.CurvePath<THREE.Vector3>();
      shacklePath.add(new THREE.LineCurve3(new THREE.Vector3(-0.48, 0.40, 0), new THREE.Vector3(-0.48, 0.92, 0)));
      const archCurve = new THREE.CubicBezierCurve3(
        new THREE.Vector3(-0.48, 0.92, 0),
        new THREE.Vector3(-0.48, 1.54, 0),
        new THREE.Vector3(0.48, 1.54, 0),
        new THREE.Vector3(0.48, 0.92, 0),
      );
      shacklePath.add(archCurve);
      shacklePath.add(new THREE.LineCurve3(new THREE.Vector3(0.48, 0.92, 0), new THREE.Vector3(0.48, 0.40, 0)));
      const shackleGeo = track(new THREE.TubeGeometry(shacklePath, 48, 0.115, 20, false));
      lockGroup.add(new THREE.Mesh(shackleGeo, chromeMat));

      for (const sx of [-0.48, 0.48]) {
        const collar = new THREE.Mesh(track(new THREE.CylinderGeometry(0.165, 0.18, 0.11, 32)), matteObsidianMat);
        collar.position.set(sx, 0.48, 0);
        lockGroup.add(collar);
      }

      // Subtle orbiting verification telemetry ring
      const orbitRing = new THREE.Mesh(
        track(new THREE.TorusGeometry(1.38, 0.012, 12, 72)),
        track(createMotionStandardMaterial({
          color: accentCol.getHex(),
          emissive: accentCol.getHex(),
          emissiveIntensity: 0.75,
          transparent: true,
          opacity: 0.65,
          metalness: 0.4,
          roughness: 0.2,
        })),
      );
      orbitRing.rotation.set(Math.PI * 0.44, 0.25, 0);
      orbitRing.position.y = -0.14;
      lockGroup.add(orbitRing);

      lockGroup.rotation.set(0.08, -0.26, 0);
      root.add(lockGroup);

      // Grounded obsidian studio plinth
      const plinth = new THREE.Mesh(
        track(new THREE.CylinderGeometry(1.68, 1.82, 0.14, 64)),
        track(new THREE.MeshPhysicalMaterial({
          color: new THREE.Color('#070b12'),
          metalness: 0.22,
          roughness: 0.26,
          clearcoat: 0.6,
          clearcoatRoughness: 0.28,
        })),
      );
      plinth.position.y = -1.12;
      root.add(plinth);
    } else if (cfg.primitive === 'optical-barcode-scanner') {
      // Precision industrial-design optical barcode scanner with chamfered obsidian housing,
      // brushed titanium optical collar, ruby diode emitter, volumetric scan fan, and matte GTIN target slab.
      const accentCol = new THREE.Color(cfg.accentColor || '#f43f5e');

      const brushedTex = track(createMotionCanvasTexture(256, 256, ctx => {
        ctx.fillStyle = '#808080';
        ctx.fillRect(0, 0, 256, 256);
        let seed = 41207;
        for (let y = 0; y < 256; y += 1) {
          seed = (seed * 1664525 + 1013904223) >>> 0;
          const v = 114 + ((seed >>> 24) % 30);
          ctx.fillStyle = `rgb(${v},${v},${v})`;
          ctx.fillRect(0, y, 256, 1);
        }
      }, { colorSpace: THREE.NoColorSpace, anisotropy: 4 }));

      const barcodeTex = track(createMotionCanvasTexture(512, 256, ctx => {
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(0, 0, 512, 256);
        // Quiet zones + crisp GTIN-style bar widths
        const bars = [
          4, 2, 4, 6, 2, 4, 2, 8, 4, 2, 6, 2, 4, 4, 2, 2, 4, 2, 4, 2,
          6, 4, 2, 4, 2, 8, 2, 4, 6, 2, 4, 2, 4, 4, 2, 6, 4, 2, 4,
        ];
        let x = 44;
        ctx.fillStyle = '#090d16';
        for (let i = 0; i < bars.length; i += 1) {
          const w = bars[i] * 2.55;
          if (i % 2 === 0) {
            ctx.fillRect(x, 34, w, 188);
          }
          x += w;
        }
        // Subtle ruby laser line across the bars
        ctx.fillStyle = 'rgba(244, 63, 94, 0.78)';
        ctx.fillRect(28, 124, 456, 5);
      }, { anisotropy: 4 }));

      const matteObsidianMat = track(new THREE.MeshPhysicalMaterial({
        color: new THREE.Color('#0f172a'),
        metalness: 0.22,
        roughness: 0.52,
        clearcoat: 0.22,
      }));
      const titaniumMat = track(new THREE.MeshPhysicalMaterial({
        color: new THREE.Color('#94a3b8'),
        metalness: 0.9,
        roughness: 0.24,
        bumpMap: brushedTex,
        bumpScale: 0.01,
        clearcoat: 0.35,
      }));
      const glassMat = track(new THREE.MeshPhysicalMaterial({
        color: new THREE.Color('#111827'),
        metalness: 0.08,
        roughness: 0.08,
        transmission: 0.55,
        ior: 1.5,
        clearcoat: 1.0,
      }));
      const laserEmissiveMat = track(createMotionStandardMaterial({
        color: accentCol.getHex(),
        emissive: accentCol.getHex(),
        emissiveIntensity: 1.85,
        metalness: 0.1,
        roughness: 0.15,
      }));

      const scannerGroup = new THREE.Group();

      // Main chamfered architectural scanner block on the left
      const bodyShape = new THREE.Shape();
      bodyShape.moveTo(-0.56, -0.52);
      bodyShape.lineTo(0.46, -0.52);
      bodyShape.quadraticCurveTo(0.62, -0.52, 0.62, -0.36);
      bodyShape.lineTo(0.62, 0.36);
      bodyShape.quadraticCurveTo(0.62, 0.52, 0.46, 0.52);
      bodyShape.lineTo(-0.56, 0.52);
      bodyShape.quadraticCurveTo(-0.72, 0.52, -0.72, 0.36);
      bodyShape.lineTo(-0.72, -0.36);
      bodyShape.quadraticCurveTo(-0.72, -0.52, -0.56, -0.52);
      const bodyGeo = track(new THREE.ExtrudeGeometry(bodyShape, {
        depth: 0.92,
        bevelEnabled: true,
        bevelSegments: 5,
        bevelSize: 0.06,
        bevelThickness: 0.06,
        curveSegments: 20,
      }));
      bodyGeo.center();
      const bodyMesh = new THREE.Mesh(bodyGeo, matteObsidianMat);
      bodyMesh.position.set(-0.82, -0.18, 0);
      scannerGroup.add(bodyMesh);

      // Brushed titanium optical collar on front face (+X)
      const collar = new THREE.Mesh(track(new THREE.BoxGeometry(0.16, 0.84, 0.82)), titaniumMat);
      collar.position.set(-0.18, -0.18, 0);
      scannerGroup.add(collar);

      // Recessed optical glass window & ruby laser diode emitter
      const apertureGlass = new THREE.Mesh(track(new THREE.BoxGeometry(0.06, 0.56, 0.56)), glassMat);
      apertureGlass.position.set(-0.08, -0.18, 0);
      scannerGroup.add(apertureGlass);

      const diodeCore = new THREE.Mesh(track(new THREE.CylinderGeometry(0.11, 0.11, 0.08, 28)), laserEmissiveMat);
      diodeCore.rotation.z = Math.PI / 2;
      diodeCore.position.set(-0.10, -0.18, 0);
      scannerGroup.add(diodeCore);

      // Thin horizontal ruby scan fan plane extending from emitter to barcode card
      const fanShape = new THREE.Shape();
      fanShape.moveTo(0, 0);
      fanShape.lineTo(1.22, -0.44);
      fanShape.lineTo(1.22, 0.44);
      fanShape.closePath();
      const fanGeo = track(new THREE.ShapeGeometry(fanShape));
      const fanMat = track(new THREE.MeshBasicMaterial({
        color: accentCol.getHex(),
        transparent: true,
        opacity: 0.34,
        side: THREE.DoubleSide,
        depthWrite: false,
      }));
      const fanMesh = new THREE.Mesh(fanGeo, fanMat);
      fanMesh.rotation.x = Math.PI / 2;
      fanMesh.position.set(-0.06, -0.18, 0);
      scannerGroup.add(fanMesh);

      // Crisp laser beam core line
      const laserBeam = new THREE.Mesh(track(new THREE.CylinderGeometry(0.014, 0.014, 1.24, 12)), laserEmissiveMat);
      laserBeam.rotation.z = Math.PI / 2;
      laserBeam.position.set(0.56, -0.18, 0);
      scannerGroup.add(laserBeam);

      // Matte architectural retail product monolith on the right displaying crisp GTIN barcode texture
      const boxMesh = new THREE.Mesh(track(new THREE.BoxGeometry(0.46, 1.24, 1.06)), matteObsidianMat);
      boxMesh.position.set(1.38, -0.06, 0);
      scannerGroup.add(boxMesh);

      const labelMat = track(createMotionStandardMaterial({
        map: barcodeTex,
        metalness: 0.04,
        roughness: 0.55,
      }));
      const barcodeLabel = new THREE.Mesh(track(new THREE.PlaneGeometry(0.92, 0.46)), labelMat);
      barcodeLabel.rotation.y = -Math.PI / 2;
      barcodeLabel.position.set(1.145, -0.18, 0);
      scannerGroup.add(barcodeLabel);

      scannerGroup.rotation.set(0.12, -0.34, 0);
      root.add(scannerGroup);

      // Grounded basalt studio plinth
      const plinth = new THREE.Mesh(
        track(new THREE.CylinderGeometry(1.92, 2.04, 0.14, 64)),
        track(new THREE.MeshPhysicalMaterial({
          color: new THREE.Color('#070b12'),
          metalness: 0.22,
          roughness: 0.26,
          clearcoat: 0.58,
        })),
      );
      plinth.position.y = -0.96;
      root.add(plinth);
    } else if (cfg.primitive === 'retail-pos-terminal') {
      // Sleek brushed-aluminum countertop POS terminal with obsidian telemetry screen
      // and integrated thermal receipt module emerging cleanly from a basalt plinth.
      const accentCol = new THREE.Color(cfg.accentColor || '#10b981');

      const screenTex = track(createMotionCanvasTexture(512, 320, ctx => {
        ctx.fillStyle = '#07111e';
        ctx.fillRect(0, 0, 512, 320);
        // Clean Apple-grade abstract POS ledger lines (minimal geometric telemetry)
        ctx.fillStyle = '#0f2238';
        ctx.fillRect(24, 24, 464, 42);
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(40, 39, 132, 12);
        ctx.fillStyle = '#10b981';
        ctx.beginPath(); ctx.arc(462, 45, 8, 0, Math.PI * 2); ctx.fill();
        // Line items
        for (let r = 0; r < 3; r += 1) {
          const y = 92 + r * 46;
          ctx.fillStyle = '#14263b';
          ctx.fillRect(24, y, 464, 34);
          ctx.fillStyle = r === 0 ? '#38bdf8' : '#64748b';
          ctx.fillRect(40, y + 12, 180 - r * 24, 10);
          ctx.fillStyle = '#e2e8f0';
          ctx.fillRect(390, y + 12, 78, 10);
        }
        // Confirmed total strip
        ctx.fillStyle = 'rgba(16, 185, 129, 0.22)';
        ctx.fillRect(24, 244, 464, 52);
        ctx.fillStyle = '#34d399';
        ctx.fillRect(40, 264, 148, 14);
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(356, 262, 112, 18);
      }, { anisotropy: 4 }));

      const aluminumMat = track(new THREE.MeshPhysicalMaterial({
        color: new THREE.Color('#cbd5e1'),
        metalness: 0.92,
        roughness: 0.22,
        clearcoat: 0.38,
      }));
      const obsidianMat = track(new THREE.MeshPhysicalMaterial({
        color: new THREE.Color('#0c1220'),
        metalness: 0.2,
        roughness: 0.35,
        clearcoat: 0.65,
      }));
      const paperMat = track(new THREE.MeshPhysicalMaterial({
        color: new THREE.Color('#f8fafc'),
        metalness: 0.0,
        roughness: 0.85,
      }));
      const accentGlowMat = track(createMotionStandardMaterial({
        color: accentCol.getHex(),
        emissive: accentCol.getHex(),
        emissiveIntensity: 1.35,
        metalness: 0.2,
        roughness: 0.2,
      }));

      const posGroup = new THREE.Group();

      // Machined base deck
      const baseDeck = new THREE.Mesh(track(new THREE.BoxGeometry(1.86, 0.22, 1.34)), aluminumMat);
      baseDeck.position.set(0, -0.78, 0);
      posGroup.add(baseDeck);

      // Angled machined aluminum pedestal neck
      const neck = new THREE.Mesh(track(new THREE.BoxGeometry(0.42, 0.88, 0.26)), aluminumMat);
      neck.rotation.x = -0.32;
      neck.position.set(-0.18, -0.26, -0.14);
      posGroup.add(neck);

      // Angled obsidian display enclosure
      const displayGroup = new THREE.Group();
      const displayHousing = new THREE.Mesh(track(new THREE.BoxGeometry(1.68, 1.06, 0.12)), obsidianMat);
      displayGroup.add(displayHousing);

      const bezelFrame = new THREE.Mesh(track(new THREE.BoxGeometry(1.72, 1.10, 0.08)), aluminumMat);
      bezelFrame.position.z = -0.025;
      displayGroup.add(bezelFrame);

      const screenPlane = new THREE.Mesh(
        track(new THREE.PlaneGeometry(1.52, 0.92)),
        track(createMotionStandardMaterial({
          map: screenTex,
          emissiveMap: screenTex,
          emissive: 0xffffff,
          emissiveIntensity: 0.42,
          roughness: 0.14,
          metalness: 0.06,
        })),
      );
      screenPlane.position.z = 0.064;
      displayGroup.add(screenPlane);

      displayGroup.position.set(-0.16, 0.26, 0.08);
      displayGroup.rotation.x = -0.28;
      posGroup.add(displayGroup);

      // Thermal receipt printer block on right side of base
      const printerBody = new THREE.Mesh(track(new THREE.BoxGeometry(0.54, 0.46, 0.72)), obsidianMat);
      printerBody.position.set(0.84, -0.46, 0.12);
      posGroup.add(printerBody);

      const statusBar = new THREE.Mesh(track(new THREE.BoxGeometry(0.36, 0.035, 0.04)), accentGlowMat);
      statusBar.position.set(0.84, -0.28, 0.49);
      posGroup.add(statusBar);

      // Crisp curved matte receipt ribbon emerging upward
      const receiptRibbon = new THREE.Mesh(track(new THREE.BoxGeometry(0.36, 0.56, 0.015)), paperMat);
      receiptRibbon.position.set(0.84, 0.02, 0.04);
      receiptRibbon.rotation.x = 0.18;
      posGroup.add(receiptRibbon);

      posGroup.rotation.set(0.1, -0.32, 0);
      root.add(posGroup);

      // Grounded basalt studio plinth
      const plinth = new THREE.Mesh(
        track(new THREE.CylinderGeometry(1.88, 2.02, 0.14, 64)),
        track(new THREE.MeshPhysicalMaterial({
          color: new THREE.Color('#070b12'),
          metalness: 0.22,
          roughness: 0.26,
          clearcoat: 0.58,
        })),
      );
      plinth.position.y = -0.96;
      root.add(plinth);
    } else if (cfg.primitive === 'flight-data-recorder') {
      // Composite 10-part PBR International-Orange Aviation Flight Data Recorder (Black Box)
      // with retro-reflective white safety stripes, bolted brushed-titanium CSMU cylinder,
      // stainless extraction handles, avionics cannon connectors, and front-mounted ULB cradle.
      const orangeChassisCol = new THREE.Color('#ea580c');
      const accentCol = new THREE.Color(cfg.accentColor || '#f97316');

      const brushedMetalTex = track(createMotionCanvasTexture(256, 256, ctx => {
        ctx.fillStyle = '#808080';
        ctx.fillRect(0, 0, 256, 256);
        let seed = 88317;
        for (let y = 0; y < 256; y += 1) {
          seed = (seed * 1664525 + 1013904223) >>> 0;
          const v = 112 + ((seed >>> 24) % 34);
          ctx.fillStyle = `rgb(${v},${v},${v})`;
          ctx.fillRect(0, y, 256, 1);
        }
      }, { colorSpace: THREE.NoColorSpace, anisotropy: 4 }));

      const safetyOrangeMat = track(new THREE.MeshPhysicalMaterial({
        color: orangeChassisCol,
        metalness: 0.18,
        roughness: 0.34,
        clearcoat: 0.72,
        clearcoatRoughness: 0.22,
      }));
      const reflectiveStripeMat = track(new THREE.MeshPhysicalMaterial({
        color: new THREE.Color('#f8fafc'),
        emissive: new THREE.Color('#e2e8f0'),
        emissiveIntensity: 0.18,
        metalness: 0.12,
        roughness: 0.24,
        clearcoat: 0.85,
      }));
      const titaniumMat = track(new THREE.MeshPhysicalMaterial({
        color: new THREE.Color('#94a3b8'),
        metalness: 0.92,
        roughness: 0.22,
        bumpMap: brushedMetalTex,
        bumpScale: 0.012,
        clearcoat: 0.3,
      }));
      const darkSteelMat = track(new THREE.MeshPhysicalMaterial({
        color: new THREE.Color('#1e293b'),
        metalness: 0.78,
        roughness: 0.38,
      }));
      const accentRingMat = track(createMotionStandardMaterial({
        color: accentCol.getHex(),
        emissive: accentCol.getHex(),
        emissiveIntensity: 0.95,
        metalness: 0.2,
        roughness: 0.25,
      }));

      const fdrGroup = new THREE.Group();

      // 1. Primary ruggedized cast-aluminum chassis (International Orange)
      const chassis = new THREE.Mesh(track(new THREE.BoxGeometry(1.48, 0.96, 1.06)), safetyOrangeMat);
      chassis.position.set(-0.34, -0.02, 0);
      fdrGroup.add(chassis);

      // 2. Retro-reflective white vertical safety tape bands wrapping chassis
      for (const bx of [-0.82, 0.08]) {
        const stripe = new THREE.Mesh(track(new THREE.BoxGeometry(0.16, 0.98, 1.08)), reflectiveStripeMat);
        stripe.position.set(bx, -0.02, 0);
        fdrGroup.add(stripe);
      }

      // 3. Heavy bolted titanium bulkhead flange plate on the +X end
      const bulkhead = new THREE.Mesh(track(new THREE.BoxGeometry(0.12, 0.98, 1.08)), darkSteelMat);
      bulkhead.position.set(0.42, -0.02, 0);
      fdrGroup.add(bulkhead);

      // 4. Cylindrical titanium Crash-Survivable Memory Unit (CSMU) mounted in reinforced cradle
      const csmuCylinder = new THREE.Mesh(track(new THREE.CylinderGeometry(0.40, 0.40, 0.92, 40)), titaniumMat);
      csmuCylinder.rotation.z = Math.PI / 2;
      csmuCylinder.position.set(0.92, 0.08, 0);
      fdrGroup.add(csmuCylinder);

      // Orange thermal band around CSMU center + machined end cap
      const csmuBand = new THREE.Mesh(track(new THREE.CylinderGeometry(0.408, 0.408, 0.16, 40)), safetyOrangeMat);
      csmuBand.rotation.z = Math.PI / 2;
      csmuBand.position.set(0.92, 0.08, 0);
      fdrGroup.add(csmuBand);

      // Twin titanium cradle arms & top steel crash bar protecting the CSMU
      for (const cz of [-0.36, 0.36]) {
        const arm = new THREE.Mesh(track(new THREE.BoxGeometry(0.92, 0.20, 0.12)), titaniumMat);
        arm.position.set(0.88, -0.34, cz);
        fdrGroup.add(arm);
      }
      const lowerDeck = new THREE.Mesh(track(new THREE.BoxGeometry(0.94, 0.24, 1.02)), safetyOrangeMat);
      lowerDeck.position.set(0.92, -0.38, 0);
      fdrGroup.add(lowerDeck);

      // 5. Recessed avionics multi-pin circular cannon connectors on front deck
      for (const cx of [0.68, 0.96, 1.22]) {
        const conn = new THREE.Mesh(track(new THREE.CylinderGeometry(0.085, 0.085, 0.12, 20)), titaniumMat);
        conn.rotation.x = Math.PI / 2;
        conn.position.set(cx, -0.38, 0.54);
        fdrGroup.add(conn);
        const pinCore = new THREE.Mesh(track(new THREE.CylinderGeometry(0.055, 0.055, 0.14, 16)), darkSteelMat);
        pinCore.rotation.x = Math.PI / 2;
        pinCore.position.set(cx, -0.38, 0.54);
        fdrGroup.add(pinCore);
      }

      // 6. Front-mounted machined silver Underwater Locator Beacon (ULB) in twin clamp brackets
      const ulbTube = new THREE.Mesh(track(new THREE.CylinderGeometry(0.14, 0.14, 0.62, 28)), titaniumMat);
      ulbTube.rotation.z = Math.PI / 2;
      ulbTube.position.set(-0.36, -0.06, 0.64);
      fdrGroup.add(ulbTube);
      for (const clx of [-0.52, -0.20]) {
        const clamp = new THREE.Mesh(track(new THREE.BoxGeometry(0.09, 0.34, 0.26)), darkSteelMat);
        clamp.position.set(clx, -0.06, 0.58);
        fdrGroup.add(clamp);
      }
      const ulbTip = new THREE.Mesh(track(new THREE.CylinderGeometry(0.10, 0.14, 0.09, 24)), accentRingMat);
      ulbTip.rotation.z = Math.PI / 2;
      ulbTip.position.set(-0.02, -0.06, 0.64);
      fdrGroup.add(ulbTip);

      // 7. Rear stainless extraction grab handle
      const handleBar = new THREE.Mesh(track(new THREE.CylinderGeometry(0.036, 0.036, 0.68, 16)), titaniumMat);
      handleBar.position.set(-1.22, -0.02, 0);
      fdrGroup.add(handleBar);
      for (const hy of [-0.32, 0.28]) {
        const post = new THREE.Mesh(track(new THREE.CylinderGeometry(0.032, 0.032, 0.18, 12)), titaniumMat);
        post.rotation.z = Math.PI / 2;
        post.position.set(-1.14, hy, 0);
        fdrGroup.add(post);
      }

      // 8. Hex flange bolts along upper edge
      for (let i = 0; i < 6; i += 1) {
        const bolt = new THREE.Mesh(track(new THREE.CylinderGeometry(0.035, 0.035, 0.05, 6)), titaniumMat);
        bolt.position.set(-0.92 + i * 0.26, 0.48, 0.42);
        fdrGroup.add(bolt);
      }

      fdrGroup.rotation.set(0.14, -0.44, 0);
      root.add(fdrGroup);

      // Grounded obsidian laboratory plinth
      const plinth = new THREE.Mesh(
        track(new THREE.CylinderGeometry(1.98, 2.12, 0.14, 64)),
        track(new THREE.MeshPhysicalMaterial({
          color: new THREE.Color('#070b12'),
          metalness: 0.24,
          roughness: 0.26,
          clearcoat: 0.55,
        })),
      );
      plinth.position.y = -0.96;
      root.add(plinth);
    } else if (cfg.primitive === 'underwater-locator-beacon') {
      // Composite 8-part PBR Aerospace Underwater Locator Beacon (37.5 kHz ULB Pinger)
      // with machined aluminum pressure barrel, piezoelectric transducer cap, saltwater
      // activation sensor pin, heavy stainless mounting clamp, and glowing cyan sonar rings.
      const sonarCol = new THREE.Color(cfg.accentColor || '#22d3ee');

      const aluminumMat = track(new THREE.MeshPhysicalMaterial({
        color: new THREE.Color('#cbd5e1'),
        metalness: 0.92,
        roughness: 0.2,
        clearcoat: 0.35,
      }));
      const titaniumCapMat = track(new THREE.MeshPhysicalMaterial({
        color: new THREE.Color('#64748b'),
        metalness: 0.88,
        roughness: 0.26,
      }));
      const brassPinMat = track(new THREE.MeshPhysicalMaterial({
        color: new THREE.Color('#f59e0b'),
        metalness: 0.94,
        roughness: 0.18,
      }));
      const orangeBandMat = track(new THREE.MeshPhysicalMaterial({
        color: new THREE.Color('#ea580c'),
        metalness: 0.16,
        roughness: 0.34,
        clearcoat: 0.68,
      }));
      const sonarGlowMat = track(new THREE.MeshBasicMaterial({
        color: sonarCol.getHex(),
        transparent: true,
        opacity: 0.56,
        side: THREE.DoubleSide,
        depthWrite: false,
      }));

      const ulbGroup = new THREE.Group();

      // 1. Machined pressure-rated aluminum cylindrical body (6,000m rated)
      const barrel = new THREE.Mesh(track(new THREE.CylinderGeometry(0.44, 0.44, 1.96, 48)), aluminumMat);
      barrel.rotation.z = Math.PI / 2;
      barrel.position.set(0, -0.06, 0);
      ulbGroup.add(barrel);

      // 2. High-visibility International Orange identification band
      const idBand = new THREE.Mesh(track(new THREE.CylinderGeometry(0.452, 0.452, 0.24, 48)), orangeBandMat);
      idBand.rotation.z = Math.PI / 2;
      idBand.position.set(-0.22, -0.06, 0);
      ulbGroup.add(idBand);

      // 3. Stainless mounting saddle clamp & heavy retention bracket
      const clampRing = new THREE.Mesh(track(new THREE.TorusGeometry(0.48, 0.065, 16, 40)), titaniumCapMat);
      clampRing.rotation.y = Math.PI / 2;
      clampRing.position.set(0.24, -0.06, 0);
      ulbGroup.add(clampRing);

      const saddleBase = new THREE.Mesh(track(new THREE.BoxGeometry(0.42, 0.32, 0.92)), titaniumCapMat);
      saddleBase.position.set(0.24, -0.58, 0);
      ulbGroup.add(saddleBase);

      // 4. Tapered piezoelectric acoustic transducer emitter nose (+X end)
      const noseCone = new THREE.Mesh(track(new THREE.CylinderGeometry(0.28, 0.44, 0.28, 40)), titaniumCapMat);
      noseCone.rotation.z = -Math.PI / 2;
      noseCone.position.set(1.12, -0.06, 0);
      ulbGroup.add(noseCone);

      // 5. Saltwater conductivity switch pin (-X end)
      const switchBoss = new THREE.Mesh(track(new THREE.CylinderGeometry(0.24, 0.34, 0.18, 32)), titaniumCapMat);
      switchBoss.rotation.z = Math.PI / 2;
      switchBoss.position.set(-1.06, -0.06, 0);
      ulbGroup.add(switchBoss);
      const waterPin = new THREE.Mesh(track(new THREE.CylinderGeometry(0.065, 0.065, 0.22, 20)), brassPinMat);
      waterPin.rotation.z = Math.PI / 2;
      waterPin.position.set(-1.24, -0.06, 0);
      ulbGroup.add(waterPin);

      // 6. Concentric translucent 37.5 kHz acoustic sonar wavefront rings radiating from emitter
      for (const [idx, radius] of [0.58, 0.88, 1.18].entries()) {
        const ring = new THREE.Mesh(track(new THREE.TorusGeometry(radius, 0.018, 12, 56)), sonarGlowMat);
        ring.rotation.y = Math.PI / 2;
        ring.position.set(1.24 + idx * 0.22, -0.06, 0);
        ulbGroup.add(ring);
      }

      ulbGroup.rotation.set(0.14, -0.38, 0.04);
      root.add(ulbGroup);

      // Grounded abyssal slate plinth
      const plinth = new THREE.Mesh(
        track(new THREE.CylinderGeometry(1.94, 2.08, 0.14, 64)),
        track(new THREE.MeshPhysicalMaterial({
          color: new THREE.Color('#06101c'),
          metalness: 0.22,
          roughness: 0.28,
          clearcoat: 0.5,
        })),
      );
      plinth.position.y = -0.96;
      root.add(plinth);
    } else if (cfg.primitive === 'highway-sedan-brake') {
      // Composite 10-part PBR Studio Highway Sedan with metallic car paint clearcoat,
      // tinted glass cabin canopy, matte rubber tires, alloy rims, warm LED headlamps,
      // and vivid crimson illuminated brake-light bar on a dark asphalt plinth.
      const brakeAccent = new THREE.Color(cfg.accentColor || '#ef4444');

      const bodyPaintMat = track(new THREE.MeshPhysicalMaterial({
        color: new THREE.Color('#334155'),
        metalness: 0.82,
        roughness: 0.24,
        clearcoat: 1.0,
        clearcoatRoughness: 0.08,
      }));
      const glassMat = track(new THREE.MeshPhysicalMaterial({
        color: new THREE.Color('#0f172a'),
        metalness: 0.2,
        roughness: 0.06,
        clearcoat: 1.0,
      }));
      const tireMat = track(new THREE.MeshStandardMaterial({
        color: new THREE.Color('#111827'),
        metalness: 0.06,
        roughness: 0.86,
      }));
      const alloyMat = track(new THREE.MeshStandardMaterial({
        color: new THREE.Color('#cbd5e1'),
        metalness: 0.92,
        roughness: 0.18,
      }));
      const brakeGlowMat = track(new THREE.MeshStandardMaterial({
        color: brakeAccent,
        emissive: brakeAccent,
        emissiveIntensity: 1.85,
        roughness: 0.18,
        metalness: 0.1,
      }));
      const headlampMat = track(new THREE.MeshStandardMaterial({
        color: new THREE.Color('#f8fafc'),
        emissive: new THREE.Color('#fef3c7'),
        emissiveIntensity: 1.4,
        roughness: 0.12,
      }));

      const carGroup = new THREE.Group();

      // 1. Sculpted lower sedan chassis body
      const lowerBody = new THREE.Mesh(track(new THREE.BoxGeometry(2.74, 0.52, 1.24)), bodyPaintMat);
      lowerBody.position.set(0, -0.26, 0);
      carGroup.add(lowerBody);

      // 2. Tapered hood front deck (+X) and fastback rear deck (-X)
      const hoodSlope = new THREE.Mesh(track(new THREE.BoxGeometry(0.92, 0.16, 1.18)), bodyPaintMat);
      hoodSlope.position.set(0.84, 0.02, 0);
      hoodSlope.rotation.z = -0.14;
      carGroup.add(hoodSlope);

      // 3. Tinted aerodynamic cabin greenhouse
      const cabin = new THREE.Mesh(track(new THREE.BoxGeometry(1.36, 0.42, 1.04)), glassMat);
      cabin.position.set(-0.14, 0.18, 0);
      carGroup.add(cabin);

      // 4. Metallic roof cap
      const roofCap = new THREE.Mesh(track(new THREE.BoxGeometry(1.12, 0.06, 1.0)), bodyPaintMat);
      roofCap.position.set(-0.16, 0.4, 0);
      carGroup.add(roofCap);

      // 5. Four wheels with matte rubber tires and brushed alloy rims
      const wheelPositions: Array<[number, number]> = [
        [0.84, 0.62],
        [0.84, -0.62],
        [-0.84, 0.62],
        [-0.84, -0.62],
      ];
      for (const [wx, wz] of wheelPositions) {
        const tire = new THREE.Mesh(track(new THREE.CylinderGeometry(0.28, 0.28, 0.22, 28)), tireMat);
        tire.rotation.x = Math.PI / 2;
        tire.position.set(wx, -0.52, wz);
        carGroup.add(tire);
        const rim = new THREE.Mesh(track(new THREE.CylinderGeometry(0.17, 0.17, 0.235, 20)), alloyMat);
        rim.rotation.x = Math.PI / 2;
        rim.position.set(wx, -0.52, wz);
        carGroup.add(rim);
      }

      // 6. Front LED headlamp bar (+X)
      const frontLight = new THREE.Mesh(track(new THREE.BoxGeometry(0.06, 0.11, 1.12)), headlampMat);
      frontLight.position.set(1.37, -0.18, 0);
      carGroup.add(frontLight);

      // 7. Rear full-width crimson LED brake-light bar (-X) + center high-mount stop lamp
      const rearBrakeBar = new THREE.Mesh(track(new THREE.BoxGeometry(0.07, 0.14, 1.16)), brakeGlowMat);
      rearBrakeBar.position.set(-1.37, -0.14, 0);
      carGroup.add(rearBrakeBar);

      const thirdBrake = new THREE.Mesh(track(new THREE.BoxGeometry(0.06, 0.05, 0.48)), brakeGlowMat);
      thirdBrake.position.set(-0.82, 0.34, 0);
      carGroup.add(thirdBrake);

      // 8. Soft crimson asphalt reflection halo behind rear bumper
      const brakeGlowHalo = new THREE.Mesh(
        track(new THREE.CircleGeometry(0.76, 36)),
        track(new THREE.MeshBasicMaterial({
          color: brakeAccent.getHex(),
          transparent: true,
          opacity: 0.28,
          depthWrite: false,
        })),
      );
      brakeGlowHalo.rotation.x = -Math.PI / 2;
      brakeGlowHalo.position.set(-1.68, -0.78, 0);
      carGroup.add(brakeGlowHalo);

      carGroup.rotation.set(0.08, -0.62, 0);
      root.add(carGroup);

      // Grounded dark highway asphalt plinth with dashed lane center accent
      const plinth = new THREE.Mesh(
        track(new THREE.CylinderGeometry(2.02, 2.16, 0.14, 64)),
        track(new THREE.MeshPhysicalMaterial({
          color: new THREE.Color('#090e18'),
          metalness: 0.18,
          roughness: 0.42,
          clearcoat: 0.32,
        })),
      );
      plinth.position.y = -0.88;
      root.add(plinth);
    } else if (cfg.primitive === 'traffic-wave-ring') {
      // Composite PBR Sugiyama Ring-Road Traffic Shockwave Model:
      // circular asphalt track, 12 sculpted metallic sedans (4 compressed in a glowing
      // crimson braking cluster + 8 flowing smoothly), and an elevated backward wave arc.
      const waveCol = new THREE.Color(cfg.accentColor || '#ef4444');

      const trackMat = track(new THREE.MeshStandardMaterial({
        color: new THREE.Color('#111827'),
        metalness: 0.15,
        roughness: 0.72,
      }));
      const laneStripeMat = track(new THREE.MeshBasicMaterial({
        color: 0x94a3b8,
        transparent: true,
        opacity: 0.52,
      }));
      const carSilverMat = track(new THREE.MeshPhysicalMaterial({
        color: new THREE.Color('#cbd5e1'),
        metalness: 0.84,
        roughness: 0.22,
        clearcoat: 0.9,
      }));
      const carDarkMat = track(new THREE.MeshPhysicalMaterial({
        color: new THREE.Color('#475569'),
        metalness: 0.78,
        roughness: 0.26,
        clearcoat: 0.85,
      }));
      const brakeRedMat = track(new THREE.MeshStandardMaterial({
        color: waveCol,
        emissive: waveCol,
        emissiveIntensity: 1.9,
        roughness: 0.18,
      }));
      const headWhiteMat = track(new THREE.MeshStandardMaterial({
        color: new THREE.Color('#f8fafc'),
        emissive: new THREE.Color('#bae6fd'),
        emissiveIntensity: 1.1,
      }));

      const ringGroup = new THREE.Group();

      // 1. Elevated circular asphalt highway deck (outer/inner beveled ring)
      const deckRing = new THREE.Mesh(track(new THREE.TorusGeometry(1.42, 0.34, 16, 72)), trackMat);
      deckRing.rotation.x = Math.PI / 2;
      deckRing.scale.set(1, 1, 0.24);
      deckRing.position.y = -0.42;
      ringGroup.add(deckRing);

      // 2. Center lane ring stripe
      const centerLine = new THREE.Mesh(track(new THREE.TorusGeometry(1.42, 0.014, 8, 72)), laneStripeMat);
      centerLine.rotation.x = Math.PI / 2;
      centerLine.position.y = -0.33;
      ringGroup.add(centerLine);

      // 3. 12 miniature vehicles: 4 compressed in crimson braking jam + 8 evenly cruising
      const carAngles: Array<{ angle: number; braking: boolean }> = [
        { angle: 0.12, braking: true },
        { angle: 0.34, braking: true },
        { angle: 0.56, braking: true },
        { angle: 0.78, braking: true },
        { angle: 1.18, braking: false },
        { angle: 1.66, braking: false },
        { angle: 2.18, braking: false },
        { angle: 2.74, braking: false },
        { angle: 3.34, braking: false },
        { angle: 3.96, braking: false },
        { angle: 4.58, braking: false },
        { angle: 5.26, braking: false },
      ];
      for (const [idx, spec] of carAngles.entries()) {
        const carNode = new THREE.Group();
        const hull = new THREE.Mesh(
          track(new THREE.BoxGeometry(0.18, 0.11, 0.32)),
          idx % 2 === 0 ? carSilverMat : carDarkMat,
        );
        carNode.add(hull);
        const roof = new THREE.Mesh(track(new THREE.BoxGeometry(0.14, 0.07, 0.18)), carDarkMat);
        roof.position.set(0, 0.075, -0.02);
        carNode.add(roof);
        const lamp = new THREE.Mesh(
          track(new THREE.BoxGeometry(0.16, 0.055, 0.03)),
          spec.braking ? brakeRedMat : headWhiteMat,
        );
        lamp.position.set(0, 0.01, spec.braking ? -0.165 : 0.165);
        carNode.add(lamp);

        const r = 1.42;
        carNode.position.set(Math.cos(spec.angle) * r, -0.25, Math.sin(spec.angle) * r);
        carNode.rotation.y = -spec.angle;
        ringGroup.add(carNode);
      }

      // 4. Elevated glowing crimson backward shockwave arc above the jam cluster
      const shockArc = new THREE.Mesh(
        track(new THREE.TorusGeometry(1.42, 0.032, 12, 48, 1.05)),
        track(new THREE.MeshBasicMaterial({
          color: waveCol.getHex(),
          transparent: true,
          opacity: 0.85,
        })),
      );
      shockArc.rotation.x = Math.PI / 2;
      shockArc.rotation.z = -0.05;
      shockArc.position.y = 0.08;
      ringGroup.add(shockArc);

      ringGroup.rotation.set(0.56, -0.45, 0.04);
      root.add(ringGroup);

      // Grounded obsidian architectural pedestal
      const plinth = new THREE.Mesh(
        track(new THREE.CylinderGeometry(2.04, 2.18, 0.14, 64)),
        track(new THREE.MeshPhysicalMaterial({
          color: new THREE.Color('#070b14'),
          metalness: 0.24,
          roughness: 0.32,
          clearcoat: 0.45,
        })),
      );
      plinth.position.y = -1.04;
      root.add(plinth);
    } else if (cfg.primitive === 'editorial-dossier-desk') {
      // Composite PBR Authoring Dossier & Reference Folio:
      // indigo linen-bound folio cover, fanned cream archival question cards, brushed aluminum
      // citation clip, milled brass stylus pen, and luminous indigo reference index bar.
      const accentCol = new THREE.Color(cfg.accentColor || '#6366f1');

      const folioLinenMat = track(new THREE.MeshStandardMaterial({
        color: new THREE.Color('#1e2648'),
        metalness: 0.08,
        roughness: 0.82,
      }));
      const spineAccentMat = track(new THREE.MeshPhysicalMaterial({
        color: accentCol,
        metalness: 0.25,
        roughness: 0.36,
        clearcoat: 0.45,
      }));
      const paperCardMat = track(new THREE.MeshStandardMaterial({
        color: new THREE.Color('#f1f5f9'),
        metalness: 0.02,
        roughness: 0.68,
      }));
      const citationTabMat = track(new THREE.MeshStandardMaterial({
        color: accentCol,
        emissive: accentCol,
        emissiveIntensity: 0.65,
        roughness: 0.28,
      }));
      const brushedBrassMat = track(new THREE.MeshPhysicalMaterial({
        color: new THREE.Color('#d4af37'),
        metalness: 0.92,
        roughness: 0.22,
        clearcoat: 0.55,
      }));
      const anodizedAlumMat = track(new THREE.MeshStandardMaterial({
        color: new THREE.Color('#cbd5e1'),
        metalness: 0.88,
        roughness: 0.24,
      }));
      const walnutTrayMat = track(new THREE.MeshStandardMaterial({
        color: new THREE.Color('#3b281c'),
        metalness: 0.06,
        roughness: 0.58,
      }));

      const dossierGroup = new THREE.Group();

      // 1. Dark walnut architectural desk tray
      const tray = new THREE.Mesh(track(new THREE.BoxGeometry(2.65, 0.14, 1.95)), walnutTrayMat);
      tray.position.y = -0.58;
      dossierGroup.add(tray);

      // 2. Indigo linen-bound question folio base + reinforced spine
      const folioBase = new THREE.Mesh(track(new THREE.BoxGeometry(1.72, 0.14, 1.46)), folioLinenMat);
      folioBase.position.set(-0.24, -0.43, 0.02);
      dossierGroup.add(folioBase);

      const spine = new THREE.Mesh(track(new THREE.BoxGeometry(0.14, 0.17, 1.48)), spineAccentMat);
      spine.position.set(-1.12, -0.42, 0.02);
      dossierGroup.add(spine);

      // 3. Three slightly fanned archival question cards with citation index strips
      const cardOffsets = [
        { y: -0.32, rotY: -0.04, z: 0.04 },
        { y: -0.27, rotY: 0.03, z: -0.02 },
        { y: -0.22, rotY: -0.015, z: 0.01 },
      ];
      for (const [idx, c] of cardOffsets.entries()) {
        const card = new THREE.Mesh(track(new THREE.BoxGeometry(1.48, 0.032, 1.24)), paperCardMat);
        card.position.set(-0.22, c.y, c.z);
        card.rotation.y = c.rotY;
        dossierGroup.add(card);

        // Indigo citation bookmark tab on right margin of each card
        const tab = new THREE.Mesh(track(new THREE.BoxGeometry(0.18, 0.022, 0.22)), idx === 2 ? citationTabMat : spineAccentMat);
        tab.position.set(0.56, c.y + 0.004, -0.34 + idx * 0.32);
        dossierGroup.add(tab);
      }

      // 4. Brushed aluminum citation binder clip at top of card stack
      const clipBar = new THREE.Mesh(track(new THREE.BoxGeometry(0.52, 0.075, 0.14)), anodizedAlumMat);
      clipBar.position.set(-0.22, -0.17, -0.54);
      dossierGroup.add(clipBar);

      // 5. Milled brass authoring stylus resting beside folio
      const penBody = new THREE.Mesh(track(new THREE.CylinderGeometry(0.055, 0.055, 1.32, 24)), brushedBrassMat);
      penBody.rotation.x = Math.PI / 2;
      penBody.rotation.z = -0.14;
      penBody.position.set(0.86, -0.44, 0.06);
      dossierGroup.add(penBody);

      const penTip = new THREE.Mesh(track(new THREE.ConeGeometry(0.055, 0.22, 24)), anodizedAlumMat);
      penTip.rotation.x = Math.PI / 2;
      penTip.rotation.z = -0.14;
      penTip.position.set(0.75, -0.44, 0.82);
      dossierGroup.add(penTip);

      // 6. Subtle illuminated indigo status reference rail along front bevel
      const statusRail = new THREE.Mesh(track(new THREE.BoxGeometry(2.3, 0.03, 0.04)), citationTabMat);
      statusRail.position.set(0, -0.52, 0.96);
      dossierGroup.add(statusRail);

      dossierGroup.rotation.set(0.32, -0.44, 0.03);
      root.add(dossierGroup);

      // Grounded obsidian pedestal
      const plinth = new THREE.Mesh(
        track(new THREE.CylinderGeometry(1.98, 2.12, 0.14, 64)),
        track(new THREE.MeshPhysicalMaterial({
          color: new THREE.Color('#070b14'),
          metalness: 0.24,
          roughness: 0.34,
          clearcoat: 0.42,
        })),
      );
      plinth.position.y = -0.96;
      root.add(plinth);
    } else if (cfg.primitive === 'verification-seal-loupe') {
      // Composite PBR Independent Reviewer Optical Loupe & Brass Verification Seal:
      // machined titanium magnifying loupe housing with recessed optical glass lens,
      // milled brushed-brass approval stamp cylinder, and luminous emerald verification ring.
      const sealCol = new THREE.Color(cfg.accentColor || '#14b8a6');

      const titaniumMat = track(new THREE.MeshPhysicalMaterial({
        color: new THREE.Color('#334155'),
        metalness: 0.86,
        roughness: 0.24,
        clearcoat: 0.4,
      }));
      const tealAnodizedMat = track(new THREE.MeshPhysicalMaterial({
        color: sealCol,
        metalness: 0.72,
        roughness: 0.26,
        clearcoat: 0.55,
      }));
      const opticalGlassMat = track(new THREE.MeshPhysicalMaterial({
        color: new THREE.Color('#cceef5'),
        metalness: 0.05,
        roughness: 0.06,
        clearcoat: 1.0,
        clearcoatRoughness: 0.04,
        transparent: true,
        opacity: 0.78,
      }));
      const milledBrassMat = track(new THREE.MeshPhysicalMaterial({
        color: new THREE.Color('#e2b94c'),
        metalness: 0.94,
        roughness: 0.2,
        clearcoat: 0.6,
      }));
      const slatePlateMat = track(new THREE.MeshStandardMaterial({
        color: new THREE.Color('#131c2b'),
        metalness: 0.14,
        roughness: 0.72,
      }));
      const verifyRingMat = track(new THREE.MeshStandardMaterial({
        color: new THREE.Color('#10b981'),
        emissive: new THREE.Color('#10b981'),
        emissiveIntensity: 1.25,
        roughness: 0.2,
      }));

      const reviewGroup = new THREE.Group();

      // 1. Matte obsidian slate inspection slab
      const slab = new THREE.Mesh(track(new THREE.BoxGeometry(2.55, 0.14, 1.82)), slatePlateMat);
      slab.position.y = -0.58;
      reviewGroup.add(slab);

      // 2. Machined titanium optical inspection loupe (left-center)
      const loupeGroup = new THREE.Group();
      const loupeBase = new THREE.Mesh(track(new THREE.CylinderGeometry(0.56, 0.62, 0.24, 40)), titaniumMat);
      loupeBase.position.y = -0.39;
      loupeGroup.add(loupeBase);

      const knurledCollar = new THREE.Mesh(track(new THREE.TorusGeometry(0.57, 0.055, 16, 48)), tealAnodizedMat);
      knurledCollar.rotation.x = Math.PI / 2;
      knurledCollar.position.y = -0.25;
      loupeGroup.add(knurledCollar);

      const upperBarrel = new THREE.Mesh(track(new THREE.CylinderGeometry(0.49, 0.54, 0.34, 40)), titaniumMat);
      upperBarrel.position.y = -0.1;
      loupeGroup.add(upperBarrel);

      // Convex optical glass element
      const lens = new THREE.Mesh(track(new THREE.SphereGeometry(0.46, 32, 24)), opticalGlassMat);
      lens.scale.set(1, 0.28, 1);
      lens.position.y = 0.06;
      loupeGroup.add(lens);

      loupeGroup.position.set(-0.52, 0, 0.08);
      reviewGroup.add(loupeGroup);

      // 3. Solid brushed-brass verification seal stamp (right-center)
      const sealGroup = new THREE.Group();
      const sealDie = new THREE.Mesh(track(new THREE.CylinderGeometry(0.44, 0.46, 0.16, 40)), milledBrassMat);
      sealDie.position.y = -0.42;
      sealGroup.add(sealDie);

      const sealNeck = new THREE.Mesh(track(new THREE.CylinderGeometry(0.24, 0.36, 0.34, 36)), milledBrassMat);
      sealNeck.position.y = -0.18;
      sealGroup.add(sealNeck);

      const sealCrown = new THREE.Mesh(track(new THREE.CylinderGeometry(0.32, 0.26, 0.26, 36)), milledBrassMat);
      sealCrown.position.y = 0.11;
      sealGroup.add(sealCrown);

      // Luminous emerald verification halo ring seated cleanly around seal base
      const verifyRing = new THREE.Mesh(track(new THREE.TorusGeometry(0.51, 0.026, 12, 48)), verifyRingMat);
      verifyRing.rotation.x = Math.PI / 2;
      verifyRing.position.y = -0.49;
      sealGroup.add(verifyRing);

      sealGroup.position.set(0.66, 0, -0.06);
      reviewGroup.add(sealGroup);

      reviewGroup.rotation.set(0.28, -0.38, 0.02);
      root.add(reviewGroup);

      // Grounded obsidian pedestal
      const plinth = new THREE.Mesh(
        track(new THREE.CylinderGeometry(1.98, 2.12, 0.14, 64)),
        track(new THREE.MeshPhysicalMaterial({
          color: new THREE.Color('#070b14'),
          metalness: 0.24,
          roughness: 0.34,
          clearcoat: 0.42,
        })),
      );
      plinth.position.y = -0.96;
      root.add(plinth);
    } else if (cfg.primitive === 'grid-power-transformer') {
      // Composite PBR High-Voltage Substation Step-Down Transformer:
      // charcoal steel yoke frame, 3 wound-copper electromagnetic coils, side radiator
      // cooling fin bank, 3 ribbed white glazed ceramic bushings, overhead copper busbars,
      // and warm amber voltage bus glow on a grounded obsidian plinth.
      const energyCol = new THREE.Color(cfg.accentColor || '#facc15');

      const steelFrameMat = track(new THREE.MeshStandardMaterial({
        color: new THREE.Color('#1e293b'),
        metalness: 0.72,
        roughness: 0.42,
      }));
      const radiatorFinMat = track(new THREE.MeshStandardMaterial({
        color: new THREE.Color('#334155'),
        metalness: 0.78,
        roughness: 0.34,
      }));
      const woundCopperMat = track(new THREE.MeshPhysicalMaterial({
        color: new THREE.Color('#d97736'),
        metalness: 0.94,
        roughness: 0.22,
        clearcoat: 0.55,
      }));
      const busbarCopperMat = track(new THREE.MeshPhysicalMaterial({
        color: new THREE.Color('#f59e0b'),
        metalness: 0.92,
        roughness: 0.18,
        clearcoat: 0.6,
      }));
      const ceramicMat = track(new THREE.MeshPhysicalMaterial({
        color: new THREE.Color('#e2e8f0'),
        metalness: 0.04,
        roughness: 0.14,
        clearcoat: 0.92,
        clearcoatRoughness: 0.08,
      }));
      const energyGlowMat = track(new THREE.MeshStandardMaterial({
        color: energyCol,
        emissive: energyCol,
        emissiveIntensity: 1.5,
        roughness: 0.2,
      }));

      const txGroup = new THREE.Group();

      // 1. Lower & upper laminated steel core yokes
      const lowerYoke = new THREE.Mesh(track(new THREE.BoxGeometry(2.1, 0.24, 1.15)), steelFrameMat);
      lowerYoke.position.y = -0.58;
      txGroup.add(lowerYoke);

      const upperYoke = new THREE.Mesh(track(new THREE.BoxGeometry(2.1, 0.22, 1.15)), steelFrameMat);
      upperYoke.position.y = 0.22;
      txGroup.add(upperYoke);

      // 2. Three cylindrical wound-copper transformer coils
      for (const cx of [-0.66, 0, 0.66]) {
        const coil = new THREE.Mesh(track(new THREE.CylinderGeometry(0.28, 0.28, 0.68, 32)), woundCopperMat);
        coil.position.set(cx, -0.18, 0);
        txGroup.add(coil);

        // Luminous copper winding accent collar
        const ring = new THREE.Mesh(track(new THREE.TorusGeometry(0.295, 0.02, 10, 32)), energyGlowMat);
        ring.rotation.x = Math.PI / 2;
        ring.position.set(cx, -0.18, 0);
        txGroup.add(ring);
      }

      // 3. Lateral cooling radiator fin array (left flank)
      for (let i = 0; i < 6; i++) {
        const fin = new THREE.Mesh(track(new THREE.BoxGeometry(0.06, 0.72, 0.88)), radiatorFinMat);
        fin.position.set(-1.18 - i * 0.085, -0.18, 0);
        txGroup.add(fin);
      }

      // 4. Three ribbed glazed-porcelain high-voltage bushings rising from top yoke
      for (const bx of [-0.64, 0, 0.64]) {
        const stem = new THREE.Mesh(track(new THREE.CylinderGeometry(0.065, 0.1, 0.76, 20)), ceramicMat);
        stem.position.set(bx, 0.68, -0.1);
        stem.rotation.z = -0.12;
        txGroup.add(stem);

        for (let r = 0; r < 4; r++) {
          const shed = new THREE.Mesh(track(new THREE.TorusGeometry(0.115 - r * 0.008, 0.028, 10, 24)), ceramicMat);
          shed.rotation.x = Math.PI / 2;
          shed.position.set(bx + r * 0.016, 0.44 + r * 0.14, -0.1);
          txGroup.add(shed);
        }

        const cap = new THREE.Mesh(track(new THREE.CylinderGeometry(0.045, 0.055, 0.12, 16)), busbarCopperMat);
        cap.position.set(bx + 0.05, 1.08, -0.1);
        txGroup.add(cap);
      }

      // 5. Overhead horizontal copper busbar bridging the terminals
      const busbar = new THREE.Mesh(track(new THREE.BoxGeometry(1.62, 0.055, 0.075)), busbarCopperMat);
      busbar.position.set(0.04, 1.12, -0.1);
      txGroup.add(busbar);

      txGroup.rotation.set(0.18, -0.46, 0.02);
      root.add(txGroup);

      const plinth = new THREE.Mesh(
        track(new THREE.CylinderGeometry(2.04, 2.18, 0.14, 64)),
        track(new THREE.MeshPhysicalMaterial({
          color: new THREE.Color('#070b14'),
          metalness: 0.24,
          roughness: 0.32,
          clearcoat: 0.45,
        })),
      );
      plinth.position.y = -0.96;
      root.add(plinth);
    } else if (cfg.primitive === 'domestic-breaker-socket') {
      // Composite PBR Architectural Breaker Panel & Wall Socket Assembly:
      // matte anodized charcoal housing, brushed steel faceplate, 4 sculpted MCB circuit
      // breaker toggles with emerald active indicator strip, plus recessed brass-trimmed
      // wall outlet glowing warmly on a grounded obsidian plinth.
      const accentCol = new THREE.Color(cfg.accentColor || '#facc15');

      const enclosureMat = track(new THREE.MeshStandardMaterial({
        color: new THREE.Color('#18212f'),
        metalness: 0.45,
        roughness: 0.56,
      }));
      const faceplateMat = track(new THREE.MeshPhysicalMaterial({
        color: new THREE.Color('#334155'),
        metalness: 0.82,
        roughness: 0.24,
        clearcoat: 0.45,
      }));
      const brassToggleMat = track(new THREE.MeshPhysicalMaterial({
        color: new THREE.Color('#e2b94c'),
        metalness: 0.94,
        roughness: 0.2,
        clearcoat: 0.6,
      }));
      const darkRecessMat = track(new THREE.MeshStandardMaterial({
        color: new THREE.Color('#090d16'),
        metalness: 0.15,
        roughness: 0.82,
      }));
      const liveGlowMat = track(new THREE.MeshStandardMaterial({
        color: accentCol,
        emissive: accentCol,
        emissiveIntensity: 1.55,
        roughness: 0.2,
      }));
      const safeLedMat = track(new THREE.MeshStandardMaterial({
        color: new THREE.Color('#10b981'),
        emissive: new THREE.Color('#10b981'),
        emissiveIntensity: 1.4,
        roughness: 0.2,
      }));

      const panelGroup = new THREE.Group();

      // 1. Main matte charcoal breaker box chassis
      const chassis = new THREE.Mesh(track(new THREE.BoxGeometry(2.25, 1.45, 0.48)), enclosureMat);
      chassis.position.y = -0.02;
      panelGroup.add(chassis);

      // 2. Left side: 4-pole circuit breaker DIN bank with brass toggles
      const breakerFrame = new THREE.Mesh(track(new THREE.BoxGeometry(1.1, 1.06, 0.08)), darkRecessMat);
      breakerFrame.position.set(-0.46, 0.02, 0.24);
      panelGroup.add(breakerFrame);

      for (let i = 0; i < 4; i++) {
        const bx = -0.82 + i * 0.24;
        const pole = new THREE.Mesh(track(new THREE.BoxGeometry(0.19, 0.86, 0.1)), faceplateMat);
        pole.position.set(bx, 0.02, 0.28);
        panelGroup.add(pole);

        const toggle = new THREE.Mesh(track(new THREE.BoxGeometry(0.13, 0.24, 0.16)), brassToggleMat);
        toggle.position.set(bx, 0.08, 0.36);
        toggle.rotation.x = -0.32;
        panelGroup.add(toggle);

        const led = new THREE.Mesh(track(new THREE.BoxGeometry(0.11, 0.05, 0.04)), safeLedMat);
        led.position.set(bx, 0.32, 0.34);
        panelGroup.add(led);
      }

      // 3. Right side: Architectural recessed wall socket faceplate + glowing live ring
      const outletPlate = new THREE.Mesh(track(new THREE.BoxGeometry(0.84, 1.06, 0.09)), faceplateMat);
      outletPlate.position.set(0.58, 0.02, 0.26);
      panelGroup.add(outletPlate);

      const socketWell = new THREE.Mesh(track(new THREE.CylinderGeometry(0.28, 0.28, 0.08, 36)), darkRecessMat);
      socketWell.rotation.x = Math.PI / 2;
      socketWell.position.set(0.58, 0.02, 0.3);
      panelGroup.add(socketWell);

      const socketGlowRing = new THREE.Mesh(track(new THREE.TorusGeometry(0.3, 0.022, 12, 40)), liveGlowMat);
      socketGlowRing.position.set(0.58, 0.02, 0.32);
      panelGroup.add(socketGlowRing);

      // Brass contact pins inside recessed well
      for (const [px, py] of [[0.49, 0.02], [0.67, 0.02], [0.58, 0.14]]) {
        const pin = new THREE.Mesh(track(new THREE.BoxGeometry(0.05, 0.08, 0.05)), brassToggleMat);
        pin.position.set(px, py, 0.34);
        panelGroup.add(pin);
      }

      // Copper grounding bar along bottom rail
      const groundRail = new THREE.Mesh(track(new THREE.BoxGeometry(2.04, 0.05, 0.06)), brassToggleMat);
      groundRail.position.set(0, -0.62, 0.26);
      panelGroup.add(groundRail);

      panelGroup.rotation.set(0.12, -0.38, 0.02);
      root.add(panelGroup);

      const plinth = new THREE.Mesh(
        track(new THREE.CylinderGeometry(1.98, 2.12, 0.14, 64)),
        track(new THREE.MeshPhysicalMaterial({
          color: new THREE.Color('#070b14'),
          metalness: 0.24,
          roughness: 0.34,
          clearcoat: 0.42,
        })),
      );
      plinth.position.y = -0.96;
      root.add(plinth);
    } else if (cfg.primitive === 'orbital-satellite') {
      // Composite orbital satellite (gold foil bus + photovoltaic solar grid + parabolic dish + signal beam)
      const busMat = track(createMotionStandardMaterial({ color: 0xf59e0b, metalness: 0.88, roughness: 0.22 }));
      const solarTex = track(createSolarPanelTexture(`#${primaryColor.getHexString()}`));
      const panelMat = track(createMotionStandardMaterial({
        map: solarTex,
        emissive: primaryColor,
        emissiveMap: solarTex,
        emissiveIntensity: 0.35,
        metalness: 0.68,
        roughness: 0.18,
      }));
      const frameMat = track(createMotionStandardMaterial({ color: 0xcbd5e1, metalness: 0.9, roughness: 0.2 }));

      root.add(new THREE.Mesh(track(new THREE.BoxGeometry(0.95, 1.15, 0.95)), busMat));
      const wingGeo = track(new THREE.BoxGeometry(1.75, 0.06, 0.78));
      const wingL = new THREE.Mesh(wingGeo, panelMat);
      wingL.position.set(-1.48, 0, 0);
      root.add(wingL);
      const wingR = new THREE.Mesh(wingGeo, panelMat);
      wingR.position.set(1.48, 0, 0);
      root.add(wingR);
      const boom = new THREE.Mesh(track(new THREE.CylinderGeometry(0.05, 0.05, 3.7, 12)), frameMat);
      boom.rotation.z = Math.PI / 2;
      root.add(boom);

      const dish = new THREE.Mesh(
        track(new THREE.SphereGeometry(0.58, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.42)),
        frameMat,
      );
      dish.position.set(0, 0.78, 0);
      dish.rotation.x = Math.PI;
      root.add(dish);

      // Glowing telemetry transmission ring below satellite
      const signalRing = new THREE.Mesh(
        track(new THREE.TorusGeometry(0.72, 0.025, 12, 48)),
        track(createMotionStandardMaterial({
          color: accentColor,
          emissive: accentColor,
          emissiveIntensity: 1.5,
          roughness: 0.2,
        })),
      );
      signalRing.rotation.x = Math.PI / 2;
      signalRing.position.set(0, -1.02, 0);
      root.add(signalRing);
    } else if (cfg.primitive === 'architectural-monument') {
      // Stepped civic pedestal + classical columns + dome crown
      const stoneMat = track(createMotionStandardMaterial({ color: 0xe2e8f0, metalness: 0.18, roughness: 0.55 }));
      const accentMat = track(createMotionStandardMaterial({
        color: accentColor,
        metalness: 0.75,
        roughness: 0.22,
        emissive: accentColor,
        emissiveIntensity: 0.18,
      }));
      const base = new THREE.Mesh(track(new THREE.BoxGeometry(3.1, 0.34, 2.2)), stoneMat);
      base.position.y = -1.15;
      root.add(base);
      const colGeo = track(new THREE.CylinderGeometry(0.11, 0.13, 1.55, 16));
      for (let i = 0; i < 6; i += 1) {
        const col = new THREE.Mesh(colGeo, stoneMat);
        col.position.set(-1.15 + i * 0.46, -0.2, 0.72);
        root.add(col);
      }
      const hall = new THREE.Mesh(track(new THREE.BoxGeometry(2.5, 1.35, 1.2)), stoneMat);
      hall.position.set(0, -0.25, -0.15);
      root.add(hall);
      const dome = new THREE.Mesh(track(new THREE.SphereGeometry(0.88, 28, 18, 0, Math.PI * 2, 0, Math.PI * 0.55)), accentMat);
      dome.position.set(0, 0.42, -0.05);
      root.add(dome);
    } else if (cfg.primitive === 'industrial-turbine') {
      // Composite cutaway jet/hydro turbine nacelle with pitched metallic rotor blades and nose cone
      const turbineGroup = new THREE.Group();
      turbineGroup.rotation.x = 0.24;
      turbineGroup.rotation.y = 0.45;
      root.add(turbineGroup);

      const casingMat = track(createMotionStandardMaterial({ color: 0x1e293b, metalness: 0.88, roughness: 0.26, side: THREE.DoubleSide }));
      const bladeMat = track(createMotionStandardMaterial({ color: 0xe2e8f0, metalness: 0.78, roughness: 0.2 }));
      const glowMat = track(createMotionStandardMaterial({
        color: accentColor,
        emissive: accentColor,
        emissiveIntensity: 0.55,
        metalness: 0.65,
        roughness: 0.22,
      }));

      // Cutaway cylindrical housing shroud (open-ended, 260-degree cutaway arc)
      const shroud = new THREE.Mesh(
        track(new THREE.CylinderGeometry(1.48, 1.32, 1.55, 36, 1, true, 0, Math.PI * 1.48)),
        casingMat,
      );
      shroud.rotation.x = Math.PI / 2;
      turbineGroup.add(shroud);

      // Front glowing intake ring + rear exhaust ring
      const frontRing = new THREE.Mesh(track(new THREE.TorusGeometry(1.46, 0.08, 16, 48)), glowMat);
      frontRing.position.z = 0.76;
      turbineGroup.add(frontRing);
      const rearRing = new THREE.Mesh(track(new THREE.TorusGeometry(1.3, 0.07, 14, 48)), casingMat);
      rearRing.position.z = -0.76;
      turbineGroup.add(rearRing);

      // Central shaft & aerodynamic spinner cone
      const shaft = new THREE.Mesh(track(new THREE.CylinderGeometry(0.32, 0.36, 1.65, 24)), casingMat);
      shaft.rotation.x = Math.PI / 2;
      turbineGroup.add(shaft);
      const cone = new THREE.Mesh(track(new THREE.ConeGeometry(0.34, 0.72, 24)), glowMat);
      cone.rotation.x = Math.PI / 2;
      cone.position.z = 1.12;
      turbineGroup.add(cone);

      // 10 pitched airfoil rotor blades
      const bladeGeo = track(new THREE.BoxGeometry(0.18, 1.05, 0.055));
      for (let i = 0; i < 10; i += 1) {
        const angle = (i / 10) * Math.PI * 2;
        const blade = new THREE.Mesh(bladeGeo, bladeMat);
        blade.position.set(Math.cos(angle) * 0.74, Math.sin(angle) * 0.74, 0.22);
        blade.rotation.z = angle + Math.PI / 2;
        blade.rotation.x = 0.42;
        turbineGroup.add(blade);
      }
    } else if (cfg.primitive === 'prism') {
      // A true triangular prism rather than the generic orbital-core approximation.
      const prismGeo = track(new THREE.CylinderGeometry(1.12, 1.12, 2.2, 3, 1, false));
      prismGeo.rotateY(Math.PI / 6);
      prismGeo.rotateZ(0.12);
      const prismMat = track(createMotionStandardMaterial({
        color: primaryColor,
        metalness: cfg.metalness ?? 0.48,
        roughness: cfg.roughness ?? 0.24,
        emissive: new THREE.Color(cfg.emissiveColor ?? '#0c4a6e'),
        emissiveIntensity: cfg.emissiveIntensity ?? 0.22,
      }));
      root.add(new THREE.Mesh(prismGeo, prismMat));

      const edgeGeo = track(new THREE.EdgesGeometry(prismGeo, 15));
      const edgeMat = track(new THREE.LineBasicMaterial({
        color: accentColor,
        transparent: true,
        opacity: 0.92,
      }));
      root.add(new THREE.LineSegments(edgeGeo, edgeMat));
    } else {
      // Orbital node retains the shared icosahedral core and orbit treatment.
      const coreGeo = track(new THREE.IcosahedronGeometry(1.25, cfg.primitive === 'orbital-node' ? 1 : 0));
      const coreMat = track(createMotionStandardMaterial({
        color: primaryColor,
        metalness: cfg.metalness ?? 0.65,
        roughness: cfg.roughness ?? 0.25,
        wireframe: Boolean(cfg.wireframe),
      }));
      root.add(new THREE.Mesh(coreGeo, coreMat));

      const orbitGeo = track(new THREE.TorusGeometry(1.8, 0.04, 12, 56));
      const orbitMat = track(createMotionStandardMaterial({
        color: 0xf8fafc,
        emissive: primaryColor,
        emissiveIntensity: 0.8,
      }));
      const orbit = new THREE.Mesh(orbitGeo, orbitMat);
      orbit.rotation.x = Math.PI * 0.4;
      root.add(orbit);
    }

    const spinSpeed = cfg.spinSpeed ?? 0.7;
    const explodedChildren = root.children
      .filter(child => !child.userData.excludeFromExplode)
      .map((child, index) => {
        const basePosition = child.position.clone();
        const direction = basePosition.lengthSq() > 1e-6
          ? basePosition.clone().normalize()
          : new THREE.Vector3(Math.cos(index * 2.399), 0.35, Math.sin(index * 2.399)).normalize();
        return { child, basePosition, direction };
      });
    const baseMaterialStates = new Map<THREE.Material, { opacity: number; transparent: boolean }>();
    root.traverse(object => {
      const mesh = object as THREE.Mesh;
      if (!mesh.isMesh) return;
      const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const material of materials) {
        const opacityMaterial = material as THREE.Material & { opacity?: number; transparent?: boolean };
        if (typeof opacityMaterial.opacity === 'number' && !baseMaterialStates.has(material)) {
          baseMaterialStates.set(material, {
            opacity: opacityMaterial.opacity,
            transparent: Boolean(opacityMaterial.transparent),
          });
        }
      }
    });

    return {
      key: `obj:${layer.id}:${cfg.primitive}`,
      scene,
      camera,
      disposables,
      update: evalLayer => {
        const sec = evalLayer.localTimeMs / 1000;
        const behavior = evaluateMotionThreeBehaviors(
          cfg.animationBehaviors ?? [],
          evalLayer.localTimeMs,
          cfg.animationSeed ?? 0,
        );
        root.position.set(...behavior.position);
        root.rotation.set(
          behavior.rotation[0] + evaluateMotionThreeTurntable(cfg.turntable, evalLayer.localTimeMs, spinSpeed)[0],
          behavior.rotation[1] + evaluateMotionThreeTurntable(cfg.turntable, evalLayer.localTimeMs, spinSpeed)[1],
          behavior.rotation[2] + evaluateMotionThreeTurntable(cfg.turntable, evalLayer.localTimeMs, spinSpeed)[2] + (cfg.turntable ? 0 : Math.sin(sec * 1.1) * 0.12),
        );
        root.scale.setScalar(behavior.scale);
        if (contactShadow) {
          const shadowState = resolveMotionThreeContactShadowState(behavior.scale, behavior.opacity, root.position.y);
          contactShadow.mesh.position.x = root.position.x;
          contactShadow.mesh.position.z = root.position.z;
          contactShadow.mesh.scale.setScalar(shadowState.scale);
          contactShadow.material.opacity = shadowState.opacity;
          contactShadow.mesh.visible = shadowState.visible;
        }
        for (const item of explodedChildren) {
          item.child.position.copy(item.basePosition).addScaledVector(item.direction, behavior.explosionDistance);
        }
        for (const [material, base] of baseMaterialStates) {
          const opacityMaterial = material as THREE.Material & { opacity?: number; transparent?: boolean };
          if (typeof opacityMaterial.opacity !== 'number') continue;
          const nextOpacity = base.opacity * behavior.opacity;
          const nextTransparent = base.transparent || nextOpacity < 0.999;
          if (opacityMaterial.opacity !== nextOpacity) {
            opacityMaterial.opacity = nextOpacity;
          }
          if (opacityMaterial.transparent !== nextTransparent) {
            opacityMaterial.transparent = nextTransparent;
            opacityMaterial.needsUpdate = true;
          }
        }
      },
    };
  }

  private getOrCreateBundle(layer: MotionLayer): CachedSceneBundle {
    const key = computeThreeBundleKey(layer);
    const existing = this.bundles.get(key);
    if (existing) {
      this.bundles.delete(key);
      this.bundles.set(key, existing);
      return existing;
    }

    // Clean stale bundles for same layer id whenever its mode or visual config changed
    const layerIdToken = `:${layer.id}:`;
    for (const [k, b] of this.bundles.entries()) {
      if (k.includes(layerIdToken)) {
        this.disposeBundle(b);
        this.bundles.delete(k);
      }
    }

    // Keep both count and estimated GPU memory bounded. Map insertion order is the LRU order.

    if (
      layer.kind === 'map-3d' &&
      layer.mapConfig?.style !== undefined &&
      !['editorial-flat', 'dark-radar', 'satellite-relief', 'globe-3d'].includes(layer.mapConfig.style)
    ) {
      throw new Error(`MOTION_ASSET_UNRESOLVED: Unknown 3D map style "${String(layer.mapConfig.style)}".`);
    }
    const mapAssetId = layer.kind === 'map-3d'
      ? layer.mapConfig?.style === undefined
        ? MOTION_LEGACY_ASSET_DEFAULTS.map3d
        : layer.mapConfig.style === 'globe-3d'
          ? 'globe'
          : 'terrain-map'
      : undefined;
    const mode =
      layer.kind === 'map-3d'
        ? mapAssetId === 'globe' ? 'globe' : 'terrain'
        : 'object';
    const bundle =
      mode === 'terrain'
        ? this.buildTerrainBundle(layer)
        : mode === 'globe'
          ? this.buildGlobeBundle(layer)
          : this.buildObjectBundle(layer);
    bundle.key = key;
    bundle.estimatedGpuBytes = estimateMotionThreeSceneGpuBytes(bundle.scene);
    while (
      this.bundles.size >= 24 ||
      (this.bundleMemoryBytes + bundle.estimatedGpuBytes > this.maxBundleMemoryBytes && this.bundles.size > 0)
    ) {
      const oldestKey = this.bundles.keys().next().value;
      if (!oldestKey) break;
      const oldest = this.bundles.get(oldestKey);
      if (oldest) this.disposeBundle(oldest);
      this.bundles.delete(oldestKey);
    }
    this.bundles.set(key, bundle);
    this.bundleMemoryBytes += bundle.estimatedGpuBytes;
    return bundle;
  }

  renderLayerToCanvas(
    evalLayer: EvaluatedLayer,
    cameraState: EvaluatedCamera,
    targetWidth: number,
    targetHeight: number,
  ): HTMLCanvasElement | null {
    if (!this.renderer || !this.available) return null;
    const { width: w, height: h } = normalizeMotionThreeRenderTargetSize(targetWidth, targetHeight);

    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.renderer.setSize(w, h, false);
    }

    const renderStartedAt = performance.now();
    const bundle = this.getOrCreateBundle(evalLayer.layer);
    bundle.camera.aspect = w / h;
    if (evalLayer.layer.kind === 'object-3d' && evalLayer.layer.threeConfig?.primitive === 'product-headphones-over-ear') {
      // The headband crown sits well above the earcups. Recenter on the model's
      // geometric midpoint and widen the vertical field of view, especially in
      // portrait where the changing yaw otherwise pushes the crown out of frame.
      const portrait = w / h < 1;
      bundle.camera.position.set(0, 2.2, portrait ? 6.2 : 5.8);
      bundle.camera.lookAt(0, 0.92, 0);
      bundle.camera.fov = portrait ? 50 : 40;
      bundle.camera.updateProjectionMatrix();
    }
    if (evalLayer.layer.kind === 'object-3d' && evalLayer.layer.threeConfig?.gltfAsset) {
      const aspect = w / h;
      const distance = 5.4 * Math.max(1, 0.9 / aspect);
      const target = bundle.camera.userData.motionTarget as [number, number, number] | undefined;
      const targetX = target?.[0] ?? 0;
      const targetY = target?.[1] ?? 0;
      const targetZ = target?.[2] ?? 0;
      bundle.camera.position.set(targetX, targetY + distance * 0.333, targetZ + distance);
      bundle.camera.lookAt(targetX, targetY, targetZ);
    }
    const cameraConfig = evalLayer.layer.kind === 'object-3d' ? evalLayer.layer.threeConfig?.camera : undefined;
    const target: [number,number,number] = (bundle.camera.userData.motionTarget as [number,number,number] | undefined)
      ?? [0, evalLayer.layer.kind === 'object-3d' && evalLayer.layer.threeConfig?.primitive === 'product-headphones-over-ear' ? 0.92 : 0, 0];
    const isAspectAdaptiveCamera = evalLayer.layer.kind === 'object-3d' && (
      evalLayer.layer.threeConfig?.primitive === 'product-headphones-over-ear' || Boolean(evalLayer.layer.threeConfig?.gltfAsset)
    );
    const currentCameraPosition: [number,number,number] = [bundle.camera.position.x,bundle.camera.position.y,bundle.camera.position.z];
    const storedBasePosition = bundle.camera.userData.motionBasePosition as [number,number,number] | undefined;
    const basePosition = isAspectAdaptiveCamera || !storedBasePosition ? currentCameraPosition : storedBasePosition;
    bundle.camera.userData.motionBasePosition = basePosition;
    const cameraPose = resolveMotionThreeCameraPose(cameraConfig, evalLayer.localTimeMs, w/h,
      basePosition, target, bundle.camera.fov);
    bundle.camera.position.set(...cameraPose.position);
    bundle.camera.lookAt(...cameraPose.target);
    bundle.camera.fov=cameraPose.fov;
    bundle.camera.updateProjectionMatrix();
    bundle.update(evalLayer, cameraState);
    const activeCamera = resolveMotionThreeActiveCamera(
      bundle.camera,
      cameraState,
      w,
      h,
      this.reusableOrthoCamera,
    );
    const postProcessingSettings = resolveMotionThreePostProcessingSettings(evalLayer.layer);
    if (postProcessingSettings.enabled) {
      this.renderWithPostProcessing(bundle.scene, activeCamera, w, h, postProcessingSettings);
    } else {
      this.renderer.render(bundle.scene, activeCamera);
    }
    this.adaptQualityToMeasuredPerformance(performance.now() - renderStartedAt);
    return this.canvas;
  }

  dispose(): void {
    this.gltfPrepareGeneration += 1;
    this.canvas.removeEventListener('webglcontextlost', this.handleContextLost);
    this.canvas.removeEventListener('webglcontextrestored', this.handleContextRestored);
    this.disposeBundlesAndEnv();
    for (const lease of this.gltfLeases.values()) lease.release();
    this.gltfLeases.clear();
    this.gltfLayerIdsByKey.clear();
    this.gltfAssetCache.dispose();
    this.gltfLoadErrors.clear();
    if (this.renderer) {
      this.renderer.dispose();
      this.renderer = null;
    }
    this.available = false;
  }
}
