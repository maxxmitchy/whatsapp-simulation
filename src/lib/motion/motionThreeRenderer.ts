import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { GEO_POLYGONS, lonLatToSphereCoords, REGION_BOUNDS } from './motionGeoData';
import type { EvaluatedCamera, EvaluatedLayer } from './motionTimeline';
import type { MotionLayer } from './motionTypes';

interface CachedSceneBundle {
  key: string;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  disposables: Array<() => void>;
  update: (evalLayer: EvaluatedLayer, cam: EvaluatedCamera) => void;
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

function createTerrainAlbedoTexture(): THREE.CanvasTexture {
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

    const bounds = REGION_BOUNDS['taiwan-strait'];
    const drawPoly = (code: string, fill: string, stroke: string, ridgeColor?: string) => {
      const poly = GEO_POLYGONS[code];
      if (!poly) return;
      for (const ring of poly.rings) {
        ctx.beginPath();
        ring.forEach(([lon, lat], idx) => {
          const px = ((lon - bounds.minLon) / (bounds.maxLon - bounds.minLon)) * 1024;
          const py = (1 - (lat - bounds.minLat) / (bounds.maxLat - bounds.minLat)) * 512;
          if (idx === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        });
        ctx.closePath();
        ctx.fillStyle = fill;
        ctx.fill();
        ctx.strokeStyle = stroke;
        ctx.lineWidth = 2.5;
        ctx.stroke();
        if (ridgeColor) {
          ctx.save();
          ctx.clip();
          const cx = ((poly.centroid[0] - bounds.minLon) / (bounds.maxLon - bounds.minLon)) * 1024;
          const cy = (1 - (poly.centroid[1] - bounds.minLat) / (bounds.maxLat - bounds.minLat)) * 512;
          const grad = ctx.createRadialGradient(cx, cy, 4, cx, cy, 120);
          grad.addColorStop(0, ridgeColor);
          grad.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = grad;
          ctx.fillRect(0, 0, 1024, 512);
          ctx.restore();
        }
      }
    };

    drawPoly('CN', '#28453a', '#4f7a65', 'rgba(134, 179, 127, 0.38)');
    drawPoly('PH', '#2a453c', '#537b67');
    drawPoly('TW', '#3f6e49', '#f8fafc', 'rgba(217, 178, 114, 0.55)');
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createGlobeAlbedoTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#071525';
    ctx.fillRect(0, 0, 1024, 512);

    // Latitude / longitude lines
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.12)';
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

    const landCodes = ['NA', 'SA', 'EU', 'AF', 'AS', 'AU', 'JP', 'TW', 'PH', 'KR'];
    for (const code of landCodes) {
      const poly = GEO_POLYGONS[code];
      if (!poly) continue;
      for (const ring of poly.rings) {
        ctx.beginPath();
        ring.forEach(([lon, lat], idx) => {
          const x = ((lon + 180) / 360) * 1024;
          const y = ((90 - lat) / 180) * 512;
          if (idx === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        });
        ctx.closePath();
        ctx.fillStyle = code === 'TW' ? '#ef4444' : '#1e3a52';
        ctx.fill();
        ctx.strokeStyle = code === 'TW' ? '#fca5a5' : '#38bdf8';
        ctx.lineWidth = code === 'TW' ? 2.5 : 1.2;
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
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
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
    // Gold contact micro-pads inside each die
    ctx.fillStyle = 'rgba(250, 204, 21, 0.42)';
    for (let x = 6; x < 512; x += 32) {
      for (let y = 6; y < 512; y += 32) {
        ctx.fillRect(x, y, 20, 20);
      }
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Deterministic Three.js 3D renderer for Motion Studio.
 * Renders 3D relief terrain maps, 3D orbital globes with glowing route splines,
 * and PBR composite 3D objects into an offscreen WebGL canvas that is composited
 * seamlessly into both live preview and deterministic MP4 export.
 */
export class MotionThreeRenderer {
  private canvas: HTMLCanvasElement;
  private renderer: THREE.WebGLRenderer | null = null;
  private pmremEnv: THREE.Texture | null = null;
  private bundles = new Map<string, CachedSceneBundle>();
  private softwareMode = false;
  private available = true;

  constructor() {
    this.canvas = document.createElement('canvas');
    this.canvas.width = 640;
    this.canvas.height = 360;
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
      this.softwareMode = isSoftwareRenderer(renderer.getContext());
      renderer.setPixelRatio(this.softwareMode ? 1 : Math.min(window.devicePixelRatio || 1, 2));

      const pmrem = new THREE.PMREMGenerator(renderer);
      const roomEnv = new RoomEnvironment();
      this.pmremEnv = pmrem.fromScene(roomEnv, 0.04).texture;
      roomEnv.dispose();
      pmrem.dispose();

      this.canvas.addEventListener('webglcontextlost', event => {
        event.preventDefault();
        this.available = false;
      });
      this.canvas.addEventListener('webglcontextrestored', () => {
        this.available = true;
      });
      this.renderer = renderer;
    } catch {
      this.available = false;
      this.renderer = null;
    }
  }

  isAvailable(): boolean {
    return this.available && Boolean(this.renderer);
  }

  private createLighting(
    scene: THREE.Scene,
    preset: 'studio' | 'editorial-warm' | 'night-radar' | 'dramatic-noir' | 'cool-tech' = 'studio',
  ): void {
    if (this.pmremEnv) scene.environment = this.pmremEnv;
    const keyColor =
      preset === 'editorial-warm' ? 0xfff0d6
      : preset === 'night-radar' ? 0xbbe8ff
      : preset === 'dramatic-noir' ? 0xf8fafc
      : preset === 'cool-tech' ? 0xe0f2fe
      : 0xffffff;
    const keyIntensity = preset === 'dramatic-noir' ? 2.8 : 2.2;
    const keyLight = new THREE.DirectionalLight(keyColor, keyIntensity);
    keyLight.position.set(preset === 'dramatic-noir' ? 8 : 6, 9, 6);
    scene.add(keyLight);

    const hemi = new THREE.HemisphereLight(
      preset === 'night-radar' || preset === 'cool-tech' ? 0x38bdf8 : 0xdbeafe,
      preset === 'dramatic-noir' ? 0x090d16 : 0x1e293b,
      preset === 'dramatic-noir' ? 0.35 : 0.85,
    );
    scene.add(hemi);

    const rimColor =
      preset === 'editorial-warm' ? 0xf97316
      : preset === 'dramatic-noir' ? 0xe11d48
      : 0x38bdf8;
    const rim = new THREE.DirectionalLight(rimColor, preset === 'dramatic-noir' ? 1.4 : 0.95);
    rim.position.set(-7, 4, -6);
    scene.add(rim);
  }

  private buildTerrainBundle(layer: MotionLayer): CachedSceneBundle {
    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x07131e, 0.032);
    this.createLighting(scene, 'night-radar');

    const camera = new THREE.PerspectiveCamera(40, 16 / 9, 0.1, 100);
    const disposables: Array<() => void> = [];

    const segs = this.softwareMode ? 48 : 96;
    const planeGeo = new THREE.PlaneGeometry(11.5, 6.2, segs, Math.round(segs * 0.55));
    planeGeo.rotateX(-Math.PI / 2);

    // Deterministic topographic height displacement (Taiwan central mountain spine + mainland foothills)
    const pos = planeGeo.attributes.position;
    const bounds = REGION_BOUNDS['taiwan-strait'];
    for (let i = 0; i < pos.count; i += 1) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const lon = bounds.minLon + ((x + 5.75) / 11.5) * (bounds.maxLon - bounds.minLon);
      const lat = bounds.maxLat - ((z + 3.1) / 6.2) * (bounds.maxLat - bounds.minLat);

      let elev = 0;
      // Taiwan island mountain ridge
      const twDist = Math.hypot((lon - 121.05) * 1.45, (lat - 23.75) * 0.62);
      if (twDist < 1.15) {
        elev += Math.pow(Math.max(0, 1 - twDist / 1.15), 1.6) * 0.72;
        elev += Math.sin(lon * 11 + lat * 9) * 0.04;
      }
      // Fujian / Mainland coastal hills
      if (lon < 119.2 && lat > 22.8) {
        const coastal = Math.min(1, (119.2 - lon) / 2.2);
        elev += coastal * (0.28 + 0.14 * Math.sin(lon * 2.7) * Math.cos(lat * 2.9));
      }
      pos.setY(i, Math.max(0, elev));
    }
    planeGeo.computeVertexNormals();

    const albedo = createTerrainAlbedoTexture();
    const terrainMat = new THREE.MeshStandardMaterial({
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

    const route = layer.mapConfig?.routes?.[0] ?? {
      fromLon: 118.4,
      fromLat: 24.5,
      toLon: 120.7,
      toLat: 24.1,
      color: '#f97316',
    };
    const p0 = mapToWorld(route.fromLon, route.fromLat, 0.28);
    const p2 = mapToWorld(route.toLon, route.toLat, 0.32);
    const p1 = p0.clone().lerp(p2, 0.5).add(new THREE.Vector3(0, 0.85, 0));
    const curve = new THREE.QuadraticBezierCurve3(p0, p1, p2);
    const tubeGeo = new THREE.TubeGeometry(curve, 64, 0.055, 10, false);
    const tubeMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(route.color || '#f97316'),
      emissive: new THREE.Color(route.color || '#f97316'),
      emissiveIntensity: 1.4,
      roughness: 0.25,
    });
    const tubeMesh = new THREE.Mesh(tubeGeo, tubeMat);
    scene.add(tubeMesh);

    const headGeo = new THREE.SphereGeometry(0.14, 16, 16);
    const headMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: new THREE.Color(route.color || '#f97316'),
      emissiveIntensity: 2.2,
    });
    const headMesh = new THREE.Mesh(headGeo, headMat);
    scene.add(headMesh);

    // Pulsing Radar Ring over Taiwan
    const ringGeo = new THREE.RingGeometry(0.18, 0.24, 36);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xef4444,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
    });
    const radarRing = new THREE.Mesh(ringGeo, ringMat);
    const twCenter = mapToWorld(121.1, 24.3, 0.42);
    radarRing.position.copy(twCenter);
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
    const sphereGeo = new THREE.SphereGeometry(radius, this.softwareMode ? 32 : 56, this.softwareMode ? 24 : 40);
    const globeTex = createGlobeAlbedoTexture();
    const sphereMat = new THREE.MeshStandardMaterial({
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
      const arcMat = new THREE.MeshStandardMaterial({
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

    // Orient globe to face East Asia / Pacific
    const baseYaw = -2.25;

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

        globeGroup.rotation.y = baseYaw + (evalLayer.localTimeMs / 1000) * 0.16;
        globeGroup.rotation.x = 0.22;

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

  private buildObjectBundle(layer: MotionLayer): CachedSceneBundle {
    const scene = new THREE.Scene();
    const cfg = layer.threeConfig ?? { primitive: 'silicon-wafer' };
    this.createLighting(scene, cfg.lightingPreset ?? 'studio');
    const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 100);
    camera.position.set(0, 2.2, 5.4);
    camera.lookAt(0, 0, 0);

    const disposables: Array<() => void> = [];
    const root = new THREE.Group();
    scene.add(root);

    const primaryColor = new THREE.Color(layer.color || '#38bdf8');
    const accentColor = new THREE.Color(cfg.accentColor || '#f97316');
    const track = <T extends THREE.BufferGeometry | THREE.Material>(resource: T): T => {
      disposables.push(() => resource.dispose());
      return resource;
    };

    if (cfg.primitive === 'silicon-wafer') {
      const waferTex = createWaferDieTexture();
      disposables.push(() => waferTex.dispose());
      const disc = new THREE.Mesh(
        track(new THREE.CylinderGeometry(1.65, 1.65, 0.14, 48)),
        track(new THREE.MeshStandardMaterial({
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
        track(new THREE.MeshStandardMaterial({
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
      const chassisMat = track(new THREE.MeshStandardMaterial({
        color: 0x1e293b,
        metalness: cfg.metalness ?? 0.88,
        roughness: cfg.roughness ?? 0.24,
      }));
      const body = new THREE.Mesh(track(new THREE.BoxGeometry(1.38, 2.72, 0.18)), chassisMat);
      root.add(body);

      const bezel = new THREE.Mesh(
        track(new THREE.BoxGeometry(1.42, 2.76, 0.12)),
        track(new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.92, roughness: 0.18 })),
      );
      root.add(bezel);

      const screen = new THREE.Mesh(
        track(new THREE.PlaneGeometry(1.24, 2.52)),
        track(new THREE.MeshStandardMaterial({
          color: primaryColor,
          emissive: primaryColor,
          emissiveIntensity: 0.45,
          roughness: 0.12,
          metalness: 0.1,
        })),
      );
      screen.position.z = 0.095;
      root.add(screen);

      // Dynamic island & UI highlight bar on screen
      const island = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.36, 0.08, 0.01)),
        track(new THREE.MeshStandardMaterial({ color: 0x020617, roughness: 0.4 })),
      );
      island.position.set(0, 1.08, 0.102);
      root.add(island);

      // Rear camera island with dual optics
      const camBump = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.56, 0.56, 0.06)),
        chassisMat,
      );
      camBump.position.set(-0.3, 0.85, -0.11);
      root.add(camBump);

      const lensGeo = track(new THREE.CylinderGeometry(0.11, 0.11, 0.05, 24));
      lensGeo.rotateX(Math.PI / 2);
      const lensMat = track(new THREE.MeshStandardMaterial({
        color: 0x0f172a,
        metalness: 0.95,
        roughness: 0.08,
        emissive: accentColor,
        emissiveIntensity: 0.25,
      }));
      const lens1 = new THREE.Mesh(lensGeo, lensMat);
      lens1.position.set(-0.42, 0.98, -0.14);
      root.add(lens1);
      const lens2 = new THREE.Mesh(lensGeo, lensMat);
      lens2.position.set(-0.18, 0.74, -0.14);
      root.add(lens2);
    } else if (cfg.primitive === 'product-box') {
      // Composite product packaging box on studio pedestal with metallic ribbon trim
      const basePedestal = new THREE.Mesh(
        track(new THREE.CylinderGeometry(1.9, 2.05, 0.2, 48)),
        track(new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.6, roughness: 0.38 })),
      );
      basePedestal.position.y = -1.25;
      root.add(basePedestal);

      const boxBody = new THREE.Mesh(
        track(new THREE.BoxGeometry(1.85, 2.05, 1.25)),
        track(new THREE.MeshStandardMaterial({
          color: primaryColor,
          metalness: cfg.metalness ?? 0.35,
          roughness: cfg.roughness ?? 0.32,
        })),
      );
      boxBody.position.y = -0.12;
      root.add(boxBody);

      const lid = new THREE.Mesh(
        track(new THREE.BoxGeometry(1.92, 0.38, 1.32)),
        track(new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.55, roughness: 0.28 })),
      );
      lid.position.y = 0.85;
      root.add(lid);

      const badge = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.95, 0.42, 0.04)),
        track(new THREE.MeshStandardMaterial({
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
        track(new THREE.BoxGeometry(3.4, 0.18, 2.0)),
        track(new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.5, roughness: 0.45 })),
      );
      plinth.position.y = -1.15;
      root.add(plinth);

      const heights = [0.85, 1.35, 1.9, 2.45, 1.65];
      const colors = [0x38bdf8, 0x0ea5e9, 0x6366f1, 0xf97316, 0x22c55e];
      heights.forEach((h, idx) => {
        const bar = new THREE.Mesh(
          track(new THREE.BoxGeometry(0.42, h, 0.42)),
          track(new THREE.MeshStandardMaterial({
            color: colors[idx],
            emissive: colors[idx],
            emissiveIntensity: 0.22,
            metalness: 0.45,
            roughness: 0.25,
          })),
        );
        bar.position.set(-1.2 + idx * 0.6, -1.06 + h / 2, 0);
        root.add(bar);

        const cap = new THREE.Mesh(
          track(new THREE.BoxGeometry(0.46, 0.06, 0.46)),
          track(new THREE.MeshStandardMaterial({ color: 0xf8fafc, emissive: colors[idx], emissiveIntensity: 0.5 })),
        );
        cap.position.set(-1.2 + idx * 0.6, -1.06 + h + 0.03, 0);
        root.add(cap);
      });
    } else if (cfg.primitive === 'cube-cluster') {
      // Architectural modular cube cluster with glowing core
      const matA = track(new THREE.MeshStandardMaterial({
        color: primaryColor,
        metalness: cfg.metalness ?? 0.65,
        roughness: cfg.roughness ?? 0.25,
      }));
      const matB = track(new THREE.MeshStandardMaterial({
        color: 0x1e293b,
        metalness: 0.78,
        roughness: 0.22,
      }));
      const matGlow = track(new THREE.MeshStandardMaterial({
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
      const barrelMat = track(new THREE.MeshStandardMaterial({ color: 0x18181b, metalness: 0.72, roughness: 0.32 }));
      const gripMat = track(new THREE.MeshStandardMaterial({ color: 0x27272a, metalness: 0.45, roughness: 0.65 }));
      const barrel = new THREE.Mesh(track(new THREE.CylinderGeometry(1.18, 1.04, 1.9, 40)), barrelMat);
      barrel.rotation.x = Math.PI / 2;
      root.add(barrel);

      const focusRing = new THREE.Mesh(track(new THREE.CylinderGeometry(1.24, 1.24, 0.56, 40)), gripMat);
      focusRing.rotation.x = Math.PI / 2;
      focusRing.position.z = 0.2;
      root.add(focusRing);

      const accentRing = new THREE.Mesh(
        track(new THREE.TorusGeometry(1.2, 0.04, 14, 48)),
        track(new THREE.MeshStandardMaterial({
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
        track(new THREE.MeshStandardMaterial({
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
    } else {
      // Composite geometric prism / orbital core
      const coreGeo = track(new THREE.IcosahedronGeometry(1.25, cfg.primitive === 'orbital-node' ? 1 : 0));
      const coreMat = track(new THREE.MeshStandardMaterial({
        color: primaryColor,
        metalness: cfg.metalness ?? 0.65,
        roughness: cfg.roughness ?? 0.25,
        wireframe: Boolean(cfg.wireframe),
      }));
      root.add(new THREE.Mesh(coreGeo, coreMat));

      const orbitGeo = track(new THREE.TorusGeometry(1.8, 0.04, 12, 56));
      const orbitMat = track(new THREE.MeshStandardMaterial({
        color: 0xf8fafc,
        emissive: primaryColor,
        emissiveIntensity: 0.8,
      }));
      const orbit = new THREE.Mesh(orbitGeo, orbitMat);
      orbit.rotation.x = Math.PI * 0.4;
      root.add(orbit);
    }

    const spinSpeed = cfg.spinSpeed ?? 0.7;

    return {
      key: `obj:${layer.id}:${cfg.primitive}`,
      scene,
      camera,
      disposables,
      update: evalLayer => {
        const sec = evalLayer.localTimeMs / 1000;
        root.rotation.y = sec * spinSpeed;
        root.rotation.z = Math.sin(sec * 1.1) * 0.12;
      },
    };
  }

  private getOrCreateBundle(layer: MotionLayer): CachedSceneBundle {
    const mode =
      layer.kind === 'map-3d'
        ? layer.mapConfig?.style === 'globe-3d'
          ? 'globe'
          : 'terrain'
        : `obj:${layer.threeConfig?.primitive ?? 'silicon-wafer'}`;
    const key = `${mode}:${layer.id}`;
    const existing = this.bundles.get(key);
    if (existing) return existing;

    // Clean stale bundles for same layer id if its mode changed
    for (const [k, b] of this.bundles.entries()) {
      if (k.endsWith(`:${layer.id}`)) {
        b.disposables.forEach(fn => fn());
        this.bundles.delete(k);
      }
    }

    const bundle =
      mode === 'terrain'
        ? this.buildTerrainBundle(layer)
        : mode === 'globe'
          ? this.buildGlobeBundle(layer)
          : this.buildObjectBundle(layer);
    this.bundles.set(key, bundle);
    return bundle;
  }

  renderLayerToCanvas(
    evalLayer: EvaluatedLayer,
    cameraState: EvaluatedCamera,
    targetWidth: number,
    targetHeight: number,
  ): HTMLCanvasElement | null {
    if (!this.renderer || !this.available) return null;
    const w = Math.max(64, Math.round(targetWidth));
    const h = Math.max(64, Math.round(targetHeight));

    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.renderer.setSize(w, h, false);
    }

    const bundle = this.getOrCreateBundle(evalLayer.layer);
    bundle.camera.aspect = w / h;
    bundle.update(evalLayer, cameraState);
    this.renderer.render(bundle.scene, bundle.camera);
    return this.canvas;
  }

  dispose(): void {
    for (const bundle of this.bundles.values()) {
      bundle.disposables.forEach(fn => fn());
    }
    this.bundles.clear();
    if (this.pmremEnv) {
      this.pmremEnv.dispose();
      this.pmremEnv = null;
    }
    if (this.renderer) {
      this.renderer.dispose();
      this.renderer = null;
    }
  }
}
