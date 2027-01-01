import * as THREE from 'three';
import type { TrackResourceFn } from './lastSparkCharacters';

export interface FilmReelPropRig {
  root: THREE.Group;
  reelWheel: THREE.Group;
  labelMesh: THREE.Mesh;
}

export interface CinemaProjectorRig {
  root: THREE.Group;
  upperSpindle: THREE.Group;
  lowerReel: THREE.Group;
  driveGear: THREE.Mesh;
  lever: THREE.Group;
  looseConduit: THREE.Mesh;
  lensGlowMat: THREE.MeshStandardMaterial;
  beamGroup: THREE.Group;
  beamOuterMat: THREE.MeshBasicMaterial;
  beamInnerMat: THREE.MeshBasicMaterial;
  sparkGroup: THREE.Group;
  sparkLight: THREE.PointLight;
  projectorSpotLight: THREE.SpotLight;
  projectorFillLight: THREE.PointLight;
}

export interface AbandonedCinemaSet {
  root: THREE.Group;
  projector: CinemaProjectorRig;
  heroReel: FilmReelPropRig;
  screenCanvas: HTMLCanvasElement;
  screenCtx: CanvasRenderingContext2D | null;
  screenTexture: THREE.CanvasTexture;
  screenMat: THREE.MeshStandardMaterial;
  screenBounceLight: THREE.PointLight;
  dustPoints: THREE.Points;
  dustPositions: Float32Array;
  skylightKey: THREE.DirectionalLight;
  ambientHemi: THREE.HemisphereLight;
  cityGlowLight: THREE.PointLight;
  crateMesh: THREE.Mesh;
  lastScreenFrameKey: string;
}

function createCanvas(w: number, h: number): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D | null } {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  return { canvas, ctx: canvas.getContext('2d') };
}

/**
 * Procedural carpet runner & weathered timber floorboards texture.
 */
function createCinemaFloorTexture(track: TrackResourceFn): THREE.CanvasTexture {
  const { canvas, ctx } = createCanvas(512, 512);
  if (ctx) {
    // Dark weathered wood planks
    ctx.fillStyle = '#1b1614';
    ctx.fillRect(0, 0, 512, 512);
    for (let x = 0; x < 512; x += 32) {
      ctx.fillStyle = x % 64 === 0 ? '#231c18' : '#181311';
      ctx.fillRect(x, 0, 30, 512);
    }

    // Center worn crimson velvet aisle runner
    const runnerLeft = 176;
    const runnerWidth = 160;
    const grad = ctx.createLinearGradient(runnerLeft, 0, runnerLeft + runnerWidth, 0);
    grad.addColorStop(0, '#5a1822');
    grad.addColorStop(0.12, '#7c2130');
    grad.addColorStop(0.5, '#641a26');
    grad.addColorStop(0.88, '#7c2130');
    grad.addColorStop(1, '#4c131c');
    ctx.fillStyle = grad;
    ctx.fillRect(runnerLeft, 0, runnerWidth, 512);

    // Gold art-deco border trim along carpet runner
    ctx.fillStyle = '#a8843f';
    ctx.fillRect(runnerLeft + 8, 0, 6, 512);
    ctx.fillRect(runnerLeft + runnerWidth - 14, 0, 6, 512);

    // Subtle dust patches
    for (let i = 0; i < 65; i++) {
      const dx = (i * 83) % 512;
      const dy = (i * 127) % 512;
      const r = 12 + (i % 24);
      const rg = ctx.createRadialGradient(dx, dy, 1, dx, dy, r);
      rg.addColorStop(0, 'rgba(130, 120, 110, 0.16)');
      rg.addColorStop(1, 'rgba(130, 120, 110, 0)');
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.arc(dx, dy, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const tex = track(new THREE.CanvasTexture(canvas));
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 3);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Film reel label texture: "For the day you forget" in warm handwritten sepia ink on aged tape.
 */
function createFilmReelLabelTexture(track: TrackResourceFn): THREE.CanvasTexture {
  const { canvas, ctx } = createCanvas(512, 192);
  if (ctx) {
    // Aged cream masking-tape strip
    const grad = ctx.createLinearGradient(0, 0, 512, 192);
    grad.addColorStop(0, '#efe1be');
    grad.addColorStop(0.5, '#f6ebd0');
    grad.addColorStop(1, '#dec99b');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 192);

    // Subtle paper fibers & age specks
    for (let i = 0; i < 80; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(110, 82, 46, 0.08)' : 'rgba(255, 250, 236, 0.14)';
      ctx.fillRect((i * 53) % 512, (i * 37) % 192, 16, 2);
    }

    ctx.strokeStyle = 'rgba(115, 78, 38, 0.45)';
    ctx.lineWidth = 4;
    ctx.strokeRect(8, 8, 496, 176);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#3b2210';
    ctx.font = 'italic 700 44px Georgia, "Times New Roman", serif';
    ctx.fillText('For the day', 256, 70);
    ctx.fillText('you forget', 256, 128);
  }
  const tex = track(new THREE.CanvasTexture(canvas));
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Weathered demolition notice sign leaning near the abandoned cinema entrance.
 */
function createDemolitionSignTexture(track: TrackResourceFn): THREE.CanvasTexture {
  const { canvas, ctx } = createCanvas(512, 320);
  if (ctx) {
    ctx.fillStyle = '#d6c7a8';
    ctx.fillRect(0, 0, 512, 320);
    ctx.fillStyle = '#991b1b';
    ctx.fillRect(0, 0, 512, 82);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fef2f2';
    ctx.font = '700 40px sans-serif';
    ctx.fillText('NOTICE OF DEMOLITION', 256, 44);

    ctx.fillStyle = '#1f2937';
    ctx.font = '700 32px Georgia, serif';
    ctx.fillText('ELIAS GRAND CINEMA', 256, 146);
    ctx.font = '500 22px sans-serif';
    ctx.fillStyle = '#4b5563';
    ctx.fillText('SECTOR 04 · FINAL ACCESS DAY', 256, 206);
    ctx.fillText('CLEARANCE SCHEDULED 06:00', 256, 250);
  }
  const tex = track(new THREE.CanvasTexture(canvas));
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Soft radial sprite texture for drifting atmospheric dust motes.
 */
function createDustSpriteTexture(track: TrackResourceFn): THREE.CanvasTexture {
  const { canvas, ctx } = createCanvas(64, 64);
  if (ctx) {
    const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
    grad.addColorStop(0, 'rgba(255, 245, 224, 0.95)');
    grad.addColorStop(0.45, 'rgba(255, 232, 188, 0.45)');
    grad.addColorStop(1, 'rgba(255, 232, 188, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 64);
  }
  const tex = track(new THREE.CanvasTexture(canvas));
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Soft vertical + horizontal feathered alpha texture for cinematic volumetric light cones.
 */
function createSoftBeamAlphaTexture(track: TrackResourceFn): THREE.CanvasTexture {
  const { canvas, ctx } = createCanvas(128, 256);
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, 'rgba(255,255,255,0.0)');
    grad.addColorStop(0.14, 'rgba(255,255,255,0.82)');
    grad.addColorStop(0.65, 'rgba(255,255,255,0.34)');
    grad.addColorStop(1, 'rgba(255,255,255,0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 256);
  }
  const tex = track(new THREE.CanvasTexture(canvas));
  tex.needsUpdate = true;
  return tex;
}

/**
 * Renders the animated 35mm cinema screen texture:
 * - brightness <= 0.01: dusty dark abandoned silver screen
 * - brightness > 0.01: warm flickering vintage 35mm footage of young Anna laughing, spinning,
 *   and waving inside the cinema decades earlier!
 */
export function updateAnnaFilmScreen(set: AbandonedCinemaSet, playbackSec: number, brightness: number): void {
  const qBright = Math.round(THREE.MathUtils.clamp(brightness, 0, 1) * 30);
  const qFrame = brightness > 0.02 ? Math.floor(playbackSec * 16) : 0;
  const key = `${qBright}|${qFrame}`;
  if (key === set.lastScreenFrameKey) return;
  set.lastScreenFrameKey = key;

  const ctx = set.screenCtx;
  if (!ctx) return;

  const w = set.screenCanvas.width;
  const h = set.screenCanvas.height;

  // Base weathered abandoned screen fabric
  ctx.fillStyle = '#1b1d24';
  ctx.fillRect(0, 0, w, h);

  // Subtle dusty vertical fabric seams
  ctx.fillStyle = 'rgba(255,255,255,0.03)';
  for (let x = 64; x < w; x += 96) {
    ctx.fillRect(x, 0, 2, h);
  }

  if (brightness <= 0.01) {
    set.screenMat.emissiveIntensity = 0.04;
    set.screenBounceLight.intensity = 0;
    set.screenTexture.needsUpdate = true;
    return;
  }

  const flicker = 0.92 + Math.sin(playbackSec * 47) * 0.05 + Math.cos(playbackSec * 19) * 0.03;
  const alpha = THREE.MathUtils.clamp(brightness * flicker, 0, 1);

  ctx.save();
  ctx.globalAlpha = alpha;

  // Rich warm sepia-gold 35mm sunlit cinema backdrop (calibrated to avoid bloom blowout)
  const bgGrad = ctx.createRadialGradient(w * 0.5, h * 0.46, 30, w * 0.5, h * 0.5, w * 0.62);
  bgGrad.addColorStop(0, '#e8bd72');
  bgGrad.addColorStop(0.48, '#b97a3a');
  bgGrad.addColorStop(0.84, '#6e3b1a');
  bgGrad.addColorStop(1, '#231007');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, w, h);

  // Vintage cinema seat silhouettes in the background of the home movie
  ctx.fillStyle = 'rgba(92, 34, 24, 0.34)';
  for (let row = 0; row < 2; row++) {
    const ry = h * (0.64 + row * 0.14);
    for (let sx = 60; sx < w - 40; sx += 72) {
      ctx.beginPath();
      ctx.roundRect(sx, ry, 52, 46, 12);
      ctx.fill();
    }
  }

  // Sunbeams streaming into the joyful past cinema
  ctx.fillStyle = 'rgba(255, 248, 214, 0.16)';
  ctx.beginPath();
  ctx.moveTo(w * 0.24, 0);
  ctx.lineTo(w * 0.42, 0);
  ctx.lineTo(w * 0.64, h);
  ctx.lineTo(w * 0.34, h);
  ctx.closePath();
  ctx.fill();

  // Animated Young Anna (7 years old, laughing, twirling & waving in the sunlit aisle!)
  const jitterX = Math.sin(playbackSec * 14) * 1.6;
  const jitterY = Math.cos(playbackSec * 17) * 1.2;
  const sway = Math.sin(playbackSec * 2.2) * 26;
  const bounce = Math.abs(Math.sin(playbackSec * 4.4)) * 12;
  const waveAngle = Math.sin(playbackSec * 6.5) * 0.48;
  const laughOpen = 0.55 + 0.45 * Math.sin(playbackSec * 7.2);

  const cx = w * 0.5 + sway + jitterX;
  const cy = h * 0.56 - bounce + jitterY;

  ctx.save();
  ctx.translate(cx, cy);

  // Soft warm rim halo around Anna
  const halo = ctx.createRadialGradient(0, -45, 20, 0, -30, 175);
  halo.addColorStop(0, 'rgba(255, 250, 224, 0.55)');
  halo.addColorStop(1, 'rgba(255, 220, 150, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(0, -35, 175, 0, Math.PI * 2);
  ctx.fill();

  // Flared twirling summer dress
  const dressSpread = 1 + Math.sin(playbackSec * 4.4) * 0.08;
  ctx.fillStyle = '#c85a32';
  ctx.beginPath();
  ctx.moveTo(-26, -24);
  ctx.lineTo(26, -24);
  ctx.lineTo(68 * dressSpread, 118);
  ctx.lineTo(-68 * dressSpread, 118);
  ctx.closePath();
  ctx.fill();

  // Dress collar & light highlight
  ctx.fillStyle = '#f8e6c2';
  ctx.beginPath();
  ctx.ellipse(0, -24, 28, 12, 0, 0, Math.PI * 2);
  ctx.fill();

  // Left arm holding tiny toy prototype robot (echoing Pip!)
  ctx.save();
  ctx.translate(-30, -14);
  ctx.rotate(0.28 + Math.sin(playbackSec * 3.1) * 0.14);
  ctx.strokeStyle = '#e5b189';
  ctx.lineWidth = 15;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(-42, 26);
  ctx.stroke();
  // Tiny brass-and-blue toy robot in Anna's hand
  ctx.fillStyle = '#b97a26';
  ctx.fillRect(-58, 14, 22, 22);
  ctx.fillStyle = '#38bdf8';
  ctx.beginPath();
  ctx.arc(-47, 25, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Right arm raised joyfully waving toward the camera (Mr. Elias!)
  ctx.save();
  ctx.translate(30, -16);
  ctx.rotate(-0.85 + waveAngle);
  ctx.strokeStyle = '#e5b189';
  ctx.lineWidth = 15;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(48, -42);
  ctx.stroke();
  ctx.fillStyle = '#e5b189';
  ctx.beginPath();
  ctx.arc(52, -46, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Pigtails bouncing as she laughs
  ctx.fillStyle = '#472818';
  const pigBounce = Math.sin(playbackSec * 4.4) * 7;
  ctx.beginPath();
  ctx.ellipse(-52, -74 + pigBounce, 20, 26, -0.35, 0, Math.PI * 2);
  ctx.ellipse(52, -74 - pigBounce, 20, 26, 0.35, 0, Math.PI * 2);
  ctx.fill();
  // Hair ribbons
  ctx.fillStyle = '#e05a47';
  ctx.beginPath();
  ctx.arc(-38, -88, 8, 0, Math.PI * 2);
  ctx.arc(38, -88, 8, 0, Math.PI * 2);
  ctx.fill();

  // Head & hair crown
  ctx.fillStyle = '#ecc09b';
  ctx.beginPath();
  ctx.arc(0, -72, 42, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#472818';
  ctx.beginPath();
  ctx.arc(0, -82, 43, Math.PI * 1.04, Math.PI * 1.96);
  ctx.fill();

  // Joyful squinting laughing eyes
  ctx.strokeStyle = '#2d180e';
  ctx.lineWidth = 4.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(-15, -74, 8, Math.PI * 1.15, Math.PI * 1.85);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(15, -74, 8, Math.PI * 1.15, Math.PI * 1.85);
  ctx.stroke();

  // Rosy cheeks
  ctx.fillStyle = 'rgba(220, 102, 84, 0.35)';
  ctx.beginPath();
  ctx.ellipse(-22, -62, 8, 5, 0, 0, Math.PI * 2);
  ctx.ellipse(22, -62, 8, 5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Big radiant laughing smile
  ctx.fillStyle = '#7c241e';
  ctx.beginPath();
  ctx.arc(0, -58, 13 + laughOpen * 3, 0, Math.PI);
  ctx.fill();
  ctx.fillStyle = '#fff9ee';
  ctx.fillRect(-10, -58, 20, 5);

  ctx.restore();

  // Authentic 35mm film grain scratches & projector gate vignette
  ctx.strokeStyle = 'rgba(255, 245, 220, 0.22)';
  ctx.lineWidth = 1.5;
  const scratchX = ((Math.floor(playbackSec * 19) * 197) % (w - 80)) + 40;
  ctx.beginPath();
  ctx.moveTo(scratchX, 0);
  ctx.lineTo(scratchX + 3, h);
  ctx.stroke();

  // Film date watermark in subtle bottom corner
  ctx.fillStyle = 'rgba(255, 232, 178, 0.55)';
  ctx.font = '600 18px monospace';
  ctx.fillText('ELIAS CINEMA · REEL 07 · ANNA', 34, h - 24);

  // Soft dark gate vignette
  const vig = ctx.createRadialGradient(w * 0.5, h * 0.5, h * 0.34, w * 0.5, h * 0.5, w * 0.62);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(14, 7, 3, 0.68)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, w, h);

  ctx.restore();

  set.screenMat.emissiveIntensity = 0.08 + alpha * 0.78;
  set.screenBounceLight.intensity = alpha * 1.9;
  set.screenTexture.needsUpdate = true;
}

/**
 * Hero prop: Old 35mm metal film reel labelled "For the day you forget".
 */
export function createFilmReelProp(track: TrackResourceFn): FilmReelPropRig {
  const root = new THREE.Group();
  root.name = 'FilmReel_ForTheDayYouForget';

  const metalMat = track(new THREE.MeshStandardMaterial({
    color: new THREE.Color('#c2c8d2'),
    roughness: 0.34,
    metalness: 0.86,
  }));
  const filmMat = track(new THREE.MeshStandardMaterial({
    color: new THREE.Color('#1d1613'),
    roughness: 0.42,
    metalness: 0.25,
  }));
  const labelTex = createFilmReelLabelTexture(track);
  const labelMat = track(new THREE.MeshStandardMaterial({
    map: labelTex,
    roughness: 0.78,
    metalness: 0.04,
  }));

  const reelWheel = new THREE.Group();
  root.add(reelWheel);

  // Front & back flanges
  const rimGeo = track(new THREE.TorusGeometry(0.185, 0.012, 12, 32));
  const frontRim = new THREE.Mesh(rimGeo, metalMat);
  frontRim.position.z = 0.022;
  frontRim.castShadow = true;
  reelWheel.add(frontRim);

  const backRim = new THREE.Mesh(rimGeo, metalMat);
  backRim.position.z = -0.022;
  reelWheel.add(backRim);

  // Flat flange discs with spokes feel
  const discGeo = track(new THREE.CylinderGeometry(0.18, 0.18, 0.006, 28));
  discGeo.rotateX(Math.PI / 2);
  const frontDisc = new THREE.Mesh(discGeo, metalMat);
  frontDisc.position.z = 0.02;
  reelWheel.add(frontDisc);
  const backDisc = new THREE.Mesh(discGeo, metalMat);
  backDisc.position.z = -0.02;
  reelWheel.add(backDisc);

  // Wound celluloid film spool
  const filmCore = new THREE.Mesh(track(new THREE.CylinderGeometry(0.155, 0.155, 0.036, 28)), filmMat);
  filmCore.rotation.x = Math.PI / 2;
  reelWheel.add(filmCore);

  // Center spindle hub
  const hub = new THREE.Mesh(track(new THREE.CylinderGeometry(0.036, 0.036, 0.055, 18)), metalMat);
  hub.rotation.x = Math.PI / 2;
  reelWheel.add(hub);

  // Aged masking-tape label across front flange: "For the day you forget"
  const labelMesh = new THREE.Mesh(track(new THREE.PlaneGeometry(0.24, 0.09)), labelMat);
  labelMesh.position.set(0, 0.068, 0.025);
  labelMesh.rotation.z = -0.06;
  reelWheel.add(labelMesh);

  return { root, reelWheel, labelMesh };
}

/**
 * Hero mechanical assembly: Vintage 35mm Cinema Projector on cast-iron pedestal.
 */
function createCinemaProjectorRig(track: TrackResourceFn): CinemaProjectorRig {
  const root = new THREE.Group();
  root.name = 'CinemaProjector_35mm';

  const ironMat = track(new THREE.MeshStandardMaterial({
    color: new THREE.Color('#202631'),
    roughness: 0.48,
    metalness: 0.78,
  }));
  const brassMat = track(new THREE.MeshStandardMaterial({
    color: new THREE.Color('#cfa355'),
    roughness: 0.26,
    metalness: 0.9,
  }));
  const copperMat = track(new THREE.MeshStandardMaterial({
    color: new THREE.Color('#b45309'),
    roughness: 0.34,
    metalness: 0.85,
  }));
  const lensGlowMat = track(new THREE.MeshStandardMaterial({
    color: new THREE.Color('#fff5d6'),
    emissive: new THREE.Color('#ffba52'),
    emissiveIntensity: 0.05,
    roughness: 0.1,
    metalness: 0.2,
  }));

  // Heavy Art-Deco cast-iron pedestal stand (0 .. 0.86m)
  const baseFoot = new THREE.Mesh(track(new THREE.CylinderGeometry(0.32, 0.42, 0.12, 24)), ironMat);
  baseFoot.position.y = 0.06;
  baseFoot.castShadow = true;
  baseFoot.receiveShadow = true;
  root.add(baseFoot);

  const column = new THREE.Mesh(track(new THREE.CylinderGeometry(0.11, 0.16, 0.68, 18)), ironMat);
  column.position.y = 0.44;
  column.castShadow = true;
  root.add(column);

  const deck = new THREE.Mesh(track(new THREE.BoxGeometry(0.68, 0.07, 0.82)), ironMat);
  deck.position.y = 0.81;
  deck.castShadow = true;
  deck.receiveShadow = true;
  root.add(deck);

  // Main lamphouse & film-gate body facing -Z toward the cinema screen
  const lampHouse = new THREE.Mesh(track(new THREE.BoxGeometry(0.36, 0.38, 0.56)), ironMat);
  lampHouse.position.set(0, 1.05, 0.06);
  lampHouse.castShadow = true;
  root.add(lampHouse);

  // Brass ventilation chimney on top
  const chimney = new THREE.Mesh(track(new THREE.CylinderGeometry(0.085, 0.11, 0.18, 16)), brassMat);
  chimney.position.set(0, 1.32, 0.14);
  root.add(chimney);

  // Front film-gate housing & gleaming brass projection lens barrel pointing toward -Z
  const gateBox = new THREE.Mesh(track(new THREE.BoxGeometry(0.28, 0.32, 0.24)), ironMat);
  gateBox.position.set(0, 1.06, -0.32);
  gateBox.castShadow = true;
  root.add(gateBox);

  const lensBarrel = new THREE.Mesh(track(new THREE.CylinderGeometry(0.082, 0.095, 0.34, 24)), brassMat);
  lensBarrel.rotation.x = Math.PI / 2;
  lensBarrel.position.set(0, 1.08, -0.56);
  lensBarrel.castShadow = true;
  root.add(lensBarrel);

  const lensGlass = new THREE.Mesh(track(new THREE.CylinderGeometry(0.07, 0.07, 0.02, 24)), lensGlowMat);
  lensGlass.rotation.x = Math.PI / 2;
  lensGlass.position.set(0, 1.08, -0.73);
  root.add(lensGlass);

  // Upper supply reel arm & spindle (where Elias mounts "For the day you forget")
  const upperArm = new THREE.Mesh(track(new THREE.BoxGeometry(0.06, 0.36, 0.08)), ironMat);
  upperArm.position.set(0.14, 1.36, -0.18);
  upperArm.rotation.x = 0.28;
  root.add(upperArm);

  const upperSpindle = new THREE.Group();
  upperSpindle.position.set(0.21, 1.48, -0.14);
  upperSpindle.rotation.y = Math.PI / 2;
  root.add(upperSpindle);

  const spindlePin = new THREE.Mesh(track(new THREE.CylinderGeometry(0.018, 0.018, 0.09, 12)), brassMat);
  spindlePin.rotation.x = Math.PI / 2;
  upperSpindle.add(spindlePin);

  // Lower take-up reel permanently mounted on side
  const lowerReel = new THREE.Group();
  lowerReel.position.set(0.21, 0.88, -0.32);
  lowerReel.rotation.y = Math.PI / 2;
  root.add(lowerReel);

  const lowerRim = new THREE.Mesh(track(new THREE.TorusGeometry(0.155, 0.011, 10, 28)), brassMat);
  lowerReel.add(lowerRim);
  const lowerCore = new THREE.Mesh(track(new THREE.CylinderGeometry(0.06, 0.06, 0.03, 18)), ironMat);
  lowerCore.rotation.x = Math.PI / 2;
  lowerReel.add(lowerCore);

  // Exposed brass drive gear (misaligned/sparking before Shot 05 repair!)
  const driveGear = new THREE.Mesh(track(new THREE.CylinderGeometry(0.088, 0.088, 0.028, 16)), brassMat);
  driveGear.rotation.z = Math.PI / 2;
  driveGear.position.set(0.195, 1.07, -0.26);
  root.add(driveGear);

  // Loose copper power conduit that Pip holds steady during repair
  const looseConduit = new THREE.Mesh(track(new THREE.CylinderGeometry(0.014, 0.014, 0.26, 10)), copperMat);
  looseConduit.position.set(0.21, 0.99, -0.04);
  looseConduit.rotation.z = 0.35;
  root.add(looseConduit);

  // Start lever on right side (Pip taps it in Shot 02 & Shot 05)
  const lever = new THREE.Group();
  lever.position.set(0.19, 0.96, 0.14);
  root.add(lever);

  const leverBar = new THREE.Mesh(track(new THREE.CylinderGeometry(0.011, 0.011, 0.18, 10)), brassMat);
  leverBar.position.y = 0.09;
  lever.add(leverBar);
  const leverKnob = new THREE.Mesh(track(new THREE.SphereGeometry(0.026, 12, 10)), track(new THREE.MeshStandardMaterial({
    color: new THREE.Color('#b91c1c'),
    roughness: 0.3,
    metalness: 0.15,
  })));
  leverKnob.position.y = 0.185;
  lever.add(leverKnob);

  // Electrical spark burst cluster (hidden unless sparking)
  const sparkGroup = new THREE.Group();
  sparkGroup.position.set(0.21, 1.06, -0.22);
  sparkGroup.visible = false;
  root.add(sparkGroup);

  const sparkMat = track(new THREE.MeshBasicMaterial({
    color: new THREE.Color('#ffd075'),
    transparent: true,
    opacity: 0.95,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  }));
  for (let i = 0; i < 8; i++) {
    const angle = (i / 8) * Math.PI * 2;
    const bolt = new THREE.Mesh(track(new THREE.BoxGeometry(0.012, 0.16, 0.012)), sparkMat);
    bolt.position.set(Math.cos(angle) * 0.07, Math.sin(angle) * 0.07, (i % 3 - 1) * 0.04);
    bolt.rotation.z = angle + 0.5;
    sparkGroup.add(bolt);
  }
  const sparkLight = new THREE.PointLight(0x7dd3fc, 0, 5.5, 1.6);
  sparkLight.position.set(0.28, 1.08, -0.22);
  root.add(sparkLight);

  // Volumetric golden projection light beam extending from lens upward toward cinema screen
  const beamAlphaTex = createSoftBeamAlphaTexture(track);
  const beamGroup = new THREE.Group();
  beamGroup.position.set(0, 1.12, -0.74);
  beamGroup.visible = false;
  root.add(beamGroup);

  const beamLength = 14.0;
  const beamOuterMat = track(new THREE.MeshBasicMaterial({
    color: new THREE.Color('#ffcb75'),
    alphaMap: beamAlphaTex,
    transparent: true,
    opacity: 0.08,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  }));
  const beamOuterGeo = track(new THREE.ConeGeometry(2.75, beamLength, 32, 1, true));
  beamOuterGeo.rotateX(Math.PI / 2);
  beamOuterGeo.translate(0, 0, -beamLength / 2);
  const beamOuter = new THREE.Mesh(beamOuterGeo, beamOuterMat);
  beamOuter.rotation.x = 0.145; // Soars gently upward toward screen center, crowning above characters!
  beamGroup.add(beamOuter);

  const beamInnerMat = track(new THREE.MeshBasicMaterial({
    color: new THREE.Color('#ffe8b3'),
    alphaMap: beamAlphaTex,
    transparent: true,
    opacity: 0.11,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  }));
  const beamInnerGeo = track(new THREE.ConeGeometry(1.25, beamLength, 24, 1, true));
  beamInnerGeo.rotateX(Math.PI / 2);
  beamInnerGeo.translate(0, 0, -beamLength / 2);
  const beamInner = new THREE.Mesh(beamInnerGeo, beamInnerMat);
  beamInner.rotation.x = 0.145;
  beamGroup.add(beamInner);

  // Golden warm SpotLight & ambient spill when projector turns on (calibrated to prevent bloom blowout)
  const projectorSpotLight = new THREE.SpotLight(0xffcb78, 0, 26, Math.PI / 4.4, 0.72, 1.2);
  projectorSpotLight.position.set(0, 1.22, -0.75);
  projectorSpotLight.target.position.set(0, 2.8, -12.8);
  root.add(projectorSpotLight);
  root.add(projectorSpotLight.target);

  const projectorFillLight = new THREE.PointLight(0xffbd63, 0, 14, 1.5);
  projectorFillLight.position.set(0, 1.75, -1.2);
  root.add(projectorFillLight);

  return {
    root,
    upperSpindle,
    lowerReel,
    driveGear,
    lever,
    looseConduit,
    lensGlowMat,
    beamGroup,
    beamOuterMat,
    beamInnerMat,
    sparkGroup,
    sparkLight,
    projectorSpotLight,
    projectorFillLight,
  };
}

/**
 * Reusable locked 3D environment: THE ABANDONED CINEMA IN A FUTURISTIC CITY.
 * Identical architectural geometry, seat rows, proscenium screen, futuristic skyline,
 * and volumetric twilight skylights across all 8 shots.
 */
export function createAbandonedCinemaSet(track: TrackResourceFn): AbandonedCinemaSet {
  const root = new THREE.Group();
  root.name = 'AbandonedCinema_LockedEnvironment';

  const floorTex = createCinemaFloorTexture(track);
  const floorMat = track(new THREE.MeshStandardMaterial({
    map: floorTex,
    roughness: 0.84,
    metalness: 0.06,
  }));
  const wallMat = track(new THREE.MeshStandardMaterial({
    color: new THREE.Color('#1d212b'),
    roughness: 0.9,
    metalness: 0.05,
  }));
  const pilasterMat = track(new THREE.MeshStandardMaterial({
    color: new THREE.Color('#282d3b'),
    roughness: 0.78,
    metalness: 0.12,
  }));
  const goldTrimMat = track(new THREE.MeshStandardMaterial({
    color: new THREE.Color('#9d7b3d'),
    roughness: 0.42,
    metalness: 0.72,
  }));
  const velvetMat = track(new THREE.MeshStandardMaterial({
    color: new THREE.Color('#5d1724'),
    roughness: 0.92,
    metalness: 0.02,
  }));
  const ironSeatMat = track(new THREE.MeshStandardMaterial({
    color: new THREE.Color('#181c24'),
    roughness: 0.55,
    metalness: 0.7,
  }));
  const woodCrateMat = track(new THREE.MeshStandardMaterial({
    color: new THREE.Color('#4f3622'),
    roughness: 0.86,
    metalness: 0.04,
  }));

  // 1. Main Auditorium Floor (flat Y = 0 so character footsteps are cleanly grounded everywhere)
  const floor = new THREE.Mesh(track(new THREE.PlaneGeometry(18, 24)), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, 0, -2.2);
  floor.receiveShadow = true;
  root.add(floor);

  // Stage apron beneath the cinema screen
  const stage = new THREE.Mesh(track(new THREE.BoxGeometry(14, 0.48, 2.2)), track(new THREE.MeshStandardMaterial({
    color: new THREE.Color('#271916'),
    roughness: 0.82,
  })));
  stage.position.set(0, 0.24, -11.6);
  stage.receiveShadow = true;
  root.add(stage);

  // 2. Grand Proscenium Arch, Torn Velvet Curtains & Dynamic 35mm Cinema Screen
  const { canvas: screenCanvas, ctx: screenCtx } = createCanvas(1024, 512);
  const screenTexture = track(new THREE.CanvasTexture(screenCanvas));
  screenTexture.colorSpace = THREE.SRGBColorSpace;
  const screenMat = track(new THREE.MeshStandardMaterial({
    map: screenTexture,
    emissive: new THREE.Color('#ffffff'),
    emissiveMap: screenTexture,
    emissiveIntensity: 0.05,
    roughness: 0.85,
    metalness: 0.02,
  }));
  const screenMesh = new THREE.Mesh(track(new THREE.PlaneGeometry(9.6, 4.7)), screenMat);
  screenMesh.position.set(0, 3.05, -12.35);
  root.add(screenMesh);

  const screenBounceLight = new THREE.PointLight(0xffcb78, 0, 18, 1.4);
  screenBounceLight.position.set(0, 3.0, -9.8);
  root.add(screenBounceLight);

  // Gilded proscenium surround & velvet curtains
  const topFrame = new THREE.Mesh(track(new THREE.BoxGeometry(11.4, 0.55, 0.65)), goldTrimMat);
  topFrame.position.set(0, 5.65, -12.1);
  root.add(topFrame);

  for (const sx of [-1, 1]) {
    const sideFrame = new THREE.Mesh(track(new THREE.BoxGeometry(0.6, 6.0, 0.65)), goldTrimMat);
    sideFrame.position.set(sx * 5.4, 2.95, -12.1);
    root.add(sideFrame);

    // Draped crimson curtain pleats
    for (let p = 0; p < 3; p++) {
      const pleat = new THREE.Mesh(track(new THREE.CylinderGeometry(0.24, 0.30, 5.3, 14)), velvetMat);
      pleat.position.set(sx * (4.65 + p * 0.28), 2.95, -11.95 + p * 0.05);
      root.add(pleat);
    }
  }

  // 3. Cinema Walls, Art-Deco Pilasters & High Broken Clerestory Windows
  const backWall = new THREE.Mesh(track(new THREE.PlaneGeometry(18, 8.5)), wallMat);
  backWall.position.set(0, 4.25, 8.4);
  backWall.rotation.y = Math.PI;
  root.add(backWall);

  const frontWall = new THREE.Mesh(track(new THREE.PlaneGeometry(18, 8.5)), wallMat);
  frontWall.position.set(0, 4.25, -12.6);
  root.add(frontWall);

  // Right solid wall with pilasters
  const rightWall = new THREE.Mesh(track(new THREE.PlaneGeometry(24, 8.5)), wallMat);
  rightWall.position.set(8.2, 4.25, -2.2);
  rightWall.rotation.y = -Math.PI / 2;
  root.add(rightWall);

  // Left wall with upper clerestory cutout so futuristic neon city skyline glows through!
  const leftWallLower = new THREE.Mesh(track(new THREE.BoxGeometry(0.45, 3.3, 24)), wallMat);
  leftWallLower.position.set(-8.2, 1.65, -2.2);
  root.add(leftWallLower);

  const leftWallHeader = new THREE.Mesh(track(new THREE.BoxGeometry(0.45, 1.4, 24)), wallMat);
  leftWallHeader.position.set(-8.2, 7.6, -2.2);
  root.add(leftWallHeader);

  // Art-deco vertical pilasters on both walls
  for (let z = -10.5; z <= 6.5; z += 3.4) {
    const pilL = new THREE.Mesh(track(new THREE.BoxGeometry(0.55, 8.2, 0.52)), pilasterMat);
    pilL.position.set(-7.95, 4.1, z);
    root.add(pilL);

    const pilR = new THREE.Mesh(track(new THREE.BoxGeometry(0.55, 8.2, 0.52)), pilasterMat);
    pilR.position.set(7.95, 4.1, z);
    root.add(pilR);
  }

  // Ceiling rafters with cracked skylight opening
  for (let z = -10.5; z <= 6.5; z += 3.4) {
    const beam = new THREE.Mesh(track(new THREE.BoxGeometry(16.4, 0.42, 0.44)), pilasterMat);
    beam.position.set(0, 7.9, z);
    root.add(beam);
  }

  // 4. Futuristic City Skyline visible outside the high broken left clerestory windows
  const cityGroup = new THREE.Group();
  cityGroup.position.set(-16.5, 1.2, -3.5);
  root.add(cityGroup);

  const towerMat = track(new THREE.MeshStandardMaterial({
    color: new THREE.Color('#0c1424'),
    roughness: 0.7,
    metalness: 0.35,
  }));
  const neonCyanMat = track(new THREE.MeshBasicMaterial({ color: new THREE.Color('#38bdf8') }));
  const neonAmberMat = track(new THREE.MeshBasicMaterial({ color: new THREE.Color('#f59e0b') }));

  const towers: Array<[number, number, number, number, number]> = [
    [-2.5, 9.5, -6.5, 2.2, 0],
    [-1.0, 13.0, -2.5, 2.5, 1],
    [-3.2, 11.2, 1.8, 2.1, 0],
    [-0.8, 8.6, 5.2, 2.0, 1],
    [-4.5, 14.5, -0.4, 2.8, 0],
  ];
  for (const [tx, th, tz, tw, tone] of towers) {
    const tower = new THREE.Mesh(track(new THREE.BoxGeometry(tw, th, tw)), towerMat);
    tower.position.set(tx, th * 0.5 - 1.5, tz);
    cityGroup.add(tower);

    // Vertical futuristic spire light strips
    const strip = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.08, th * 0.65, 0.14)),
      tone === 0 ? neonCyanMat : neonAmberMat,
    );
    strip.position.set(tx + tw * 0.52, th * 0.52 - 1.0, tz);
    cityGroup.add(strip);
  }

  // Slanted soft-feathered volumetric cyan-twilight shafts streaming from broken left clerestory windows
  const shaftAlphaTex = createSoftBeamAlphaTexture(track);
  const shaftMat = track(new THREE.MeshBasicMaterial({
    color: new THREE.Color('#7dd3fc'),
    alphaMap: shaftAlphaTex,
    transparent: true,
    opacity: 0.048,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  }));
  for (const sz of [-6.8, -1.8, 2.6]) {
    const shaft = new THREE.Mesh(track(new THREE.CylinderGeometry(0.8, 2.3, 11.5, 18, 1, true)), shaftMat);
    shaft.position.set(-3.2, 3.6, sz);
    shaft.rotation.z = -0.62;
    root.add(shaft);
  }

  // 5. Rows of Dusty Red Velvet Cinema Seats (Left & Right banks flanking center aisle)
  const seatBackGeo = track(new THREE.BoxGeometry(0.58, 0.72, 0.12));
  const seatCushionGeo = track(new THREE.BoxGeometry(0.58, 0.12, 0.50));
  const seatSideGeo = track(new THREE.BoxGeometry(0.07, 0.58, 0.52));

  const seatCoords: Array<{ x: number; z: number; tilt: number }> = [];
  for (let row = 0; row < 5; row++) {
    const z = -1.6 - row * 1.75;
    for (let col = 0; col < 5; col++) {
      // Left bank
      const lx = -1.65 - col * 0.96;
      const tiltL = (row === 0 && col === 0) ? 0.16 : ((row * 7 + col * 3) % 11 === 0 ? -0.09 : 0);
      seatCoords.push({ x: lx, z, tilt: tiltL });
      // Right bank
      const rx = 1.65 + col * 0.96;
      const tiltR = (row === 1 && col === 1) ? -0.14 : ((row * 5 + col * 7) % 13 === 0 ? 0.08 : 0);
      seatCoords.push({ x: rx, z, tilt: tiltR });
    }
  }

  const backInst = new THREE.InstancedMesh(seatBackGeo, velvetMat, seatCoords.length);
  const cushionInst = new THREE.InstancedMesh(seatCushionGeo, velvetMat, seatCoords.length);
  const sideInst = new THREE.InstancedMesh(seatSideGeo, ironSeatMat, seatCoords.length * 2);
  backInst.castShadow = true;
  backInst.receiveShadow = true;
  cushionInst.receiveShadow = true;

  const dummy = new THREE.Object3D();
  seatCoords.forEach((s, idx) => {
    dummy.position.set(s.x, 0.64, s.z + 0.19);
    dummy.rotation.set(-0.14, 0, s.tilt);
    dummy.updateMatrix();
    backInst.setMatrixAt(idx, dummy.matrix);

    dummy.position.set(s.x, 0.36, s.z);
    dummy.rotation.set(0.06, 0, s.tilt);
    dummy.updateMatrix();
    cushionInst.setMatrixAt(idx, dummy.matrix);

    dummy.position.set(s.x - 0.31, 0.30, s.z + 0.04);
    dummy.rotation.set(0, 0, s.tilt * 0.5);
    dummy.updateMatrix();
    sideInst.setMatrixAt(idx * 2, dummy.matrix);

    dummy.position.set(s.x + 0.31, 0.30, s.z + 0.04);
    dummy.updateMatrix();
    sideInst.setMatrixAt(idx * 2 + 1, dummy.matrix);
  });
  backInst.instanceMatrix.needsUpdate = true;
  cushionInst.instanceMatrix.needsUpdate = true;
  sideInst.instanceMatrix.needsUpdate = true;
  root.add(backInst, cushionInst, sideInst);

  // 6. Leaning Demolition Notice Board near rear aisle right
  const signMat = track(new THREE.MeshStandardMaterial({
    map: createDemolitionSignTexture(track),
    roughness: 0.78,
    metalness: 0.04,
  }));
  const demoSign = new THREE.Mesh(track(new THREE.BoxGeometry(1.12, 0.72, 0.05)), signMat);
  demoSign.position.set(2.85, 0.37, 4.15);
  demoSign.rotation.set(-0.22, -0.45, 0.03);
  demoSign.castShadow = true;
  root.add(demoSign);

  // Wooden maintenance crate beside the projector (Pip stands on it in Shot 05 to help Elias repair!)
  const crateMesh = new THREE.Mesh(track(new THREE.BoxGeometry(0.46, 0.44, 0.46)), woodCrateMat);
  crateMesh.position.set(0.76, 0.22, 2.28);
  crateMesh.rotation.y = 0.14;
  crateMesh.castShadow = true;
  crateMesh.receiveShadow = true;
  root.add(crateMesh);

  // 7. Hero Vintage 35mm Cinema Projector stationed on rear center aisle (Z = 2.35)
  const projector = createCinemaProjectorRig(track);
  projector.root.position.set(0, 0, 2.35);
  root.add(projector.root);

  // 8. Hero Film Reel prop ("For the day you forget")
  const heroReel = createFilmReelProp(track);
  root.add(heroReel.root);

  // 9. Atmospheric Drifting Dust Motes (260 soft particles throughout the auditorium)
  const dustCount = 260;
  const dustPositions = new Float32Array(dustCount * 3);
  for (let i = 0; i < dustCount; i++) {
    dustPositions[i * 3] = (((i * 73.13) % 1200) / 100) - 6.0;
    dustPositions[i * 3 + 1] = 0.25 + (((i * 41.7) % 520) / 100);
    dustPositions[i * 3 + 2] = -10.5 + (((i * 97.3) % 1700) / 100);
  }
  const dustGeo = track(new THREE.BufferGeometry());
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPositions, 3));
  const dustMat = track(new THREE.PointsMaterial({
    size: 0.075,
    map: createDustSpriteTexture(track),
    transparent: true,
    opacity: 0.65,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    color: new THREE.Color('#ffe8c2'),
  }));
  const dustPoints = new THREE.Points(dustGeo, dustMat);
  root.add(dustPoints);

  // 10. Base Atmospheric Cinema Lighting (Cool futuristic twilight vs warm nostalgic interior)
  const ambientHemi = new THREE.HemisphereLight(0x7aa9d6, 0x35241c, 1.12);
  root.add(ambientHemi);

  const skylightKey = new THREE.DirectionalLight(0x9bd0f5, 1.45);
  skylightKey.position.set(-7.5, 9.2, 1.8);
  skylightKey.target.position.set(0.5, 0.5, 0.5);
  skylightKey.castShadow = true;
  skylightKey.shadow.mapSize.set(1024, 1024);
  skylightKey.shadow.camera.near = 1;
  skylightKey.shadow.camera.far = 28;
  skylightKey.shadow.camera.left = -10;
  skylightKey.shadow.camera.right = 10;
  skylightKey.shadow.camera.top = 10;
  skylightKey.shadow.camera.bottom = -10;
  skylightKey.shadow.bias = -0.0005;
  root.add(skylightKey);
  root.add(skylightKey.target);

  // Warm dusty architectural sconce fill along right wall so auditorium depth stays rich (never crushed black)
  const rightSconceFill = new THREE.PointLight(0xd99b52, 1.35, 18, 1.4);
  rightSconceFill.position.set(5.4, 3.6, -2.5);
  root.add(rightSconceFill);

  // Subtle warm amber back-rim from distant futuristic skyline / exit glow
  const cityGlowLight = new THREE.PointLight(0xf59e0b, 1.25, 18, 1.5);
  cityGlowLight.position.set(4.2, 3.8, 5.4);
  root.add(cityGlowLight);

  const env: AbandonedCinemaSet = {
    root,
    projector,
    heroReel,
    screenCanvas,
    screenCtx,
    screenTexture,
    screenMat,
    screenBounceLight,
    dustPoints,
    dustPositions,
    skylightKey,
    ambientHemi,
    cityGlowLight,
    crateMesh,
    lastScreenFrameKey: '',
  };

  updateAnnaFilmScreen(env, 0, 0);
  return env;
}

/**
 * Animates floating cinema dust motes deterministically based on absolute film seconds.
 */
export function updateCinemaDust(set: AbandonedCinemaSet, filmSec: number, warmBlend: number): void {
  const posAttr = set.dustPoints.geometry.getAttribute('position') as THREE.BufferAttribute;
  const arr = posAttr.array as Float32Array;
  for (let i = 0; i < arr.length; i += 3) {
    const idx = i / 3;
    const baseX = (((idx * 73.13) % 1200) / 100) - 6.0;
    const baseY = 0.25 + (((idx * 41.7) % 520) / 100);
    const baseZ = -10.5 + (((idx * 97.3) % 1700) / 100);
    arr[i] = baseX + Math.sin(filmSec * 0.35 + idx * 0.7) * 0.22;
    arr[i + 1] = baseY + Math.cos(filmSec * 0.28 + idx * 1.1) * 0.16;
    arr[i + 2] = baseZ + Math.sin(filmSec * 0.22 + idx * 0.5) * 0.18;
  }
  posAttr.needsUpdate = true;
  const mat = set.dustPoints.material as THREE.PointsMaterial;
  mat.color.setRGB(
    THREE.MathUtils.lerp(0.66, 1.0, warmBlend),
    THREE.MathUtils.lerp(0.84, 0.88, warmBlend),
    THREE.MathUtils.lerp(0.98, 0.64, warmBlend),
  );
  mat.opacity = THREE.MathUtils.lerp(0.42, 0.78, warmBlend);
}
