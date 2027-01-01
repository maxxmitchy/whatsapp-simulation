import * as THREE from 'three';

type DisposableResource = THREE.BufferGeometry | THREE.Material | THREE.Texture;
export type TrackFn = <T extends DisposableResource>(res: T) => T;

function seededRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeCanvasTexture(
  track: TrackFn,
  w: number,
  h: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  opts?: { repeatX?: number; repeatY?: number; isColor?: boolean },
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) draw(ctx, w, h);
  const tex = track(new THREE.CanvasTexture(canvas));
  tex.colorSpace = opts?.isColor === false ? THREE.NoColorSpace : THREE.SRGBColorSpace;
  if (opts?.repeatX || opts?.repeatY) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(opts.repeatX ?? 1, opts.repeatY ?? 1);
  }
  tex.needsUpdate = true;
  return tex;
}

// ============================================================================
// PROCEDURAL PBR TEXTURES (BANCO ADOBE, SAHEL EARTH, DUNES, TEXTILES, MANUSCRIPTS)
// ============================================================================

function createBancoPlasterTextures(track: TrackFn): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const rng = seededRandom(132401);
  const map = makeCanvasTexture(
    track,
    512,
    512,
    (ctx, w, h) => {
      // Warm hand-plastered Sudano-Sahelian terracotta-ochre banco adobe
      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, '#c89b6e');
      grad.addColorStop(0.55, '#b88659');
      grad.addColorStop(1, '#9c6c45');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      // Subtle hand-trowel plaster courses & organic sun-baked mineral variation
      for (let y = 0; y < h; y += 22) {
        ctx.fillStyle = `rgba(${130 + Math.floor(rng() * 45)}, ${86 + Math.floor(rng() * 32)}, ${48 + Math.floor(rng() * 24)}, 0.14)`;
        ctx.fillRect(0, y, w, 10 + rng() * 12);
      }
      // Fine straw flecks & earthen plaster pores
      for (let i = 0; i < 1600; i++) {
        const x = rng() * w;
        const y = rng() * h;
        const len = 2 + rng() * 6;
        ctx.fillStyle = rng() > 0.5 ? 'rgba(235, 206, 165, 0.22)' : 'rgba(92, 58, 32, 0.2)';
        ctx.fillRect(x, y, len, 1.4);
      }
      // Subtle vertical rain-wash weathering streaks
      for (let i = 0; i < 42; i++) {
        const x = rng() * w;
        ctx.fillStyle = 'rgba(84, 54, 30, 0.08)';
        ctx.fillRect(x, 0, 4 + rng() * 10, h);
      }
    },
    { repeatX: 2, repeatY: 2 },
  );

  const bumpMap = makeCanvasTexture(
    track,
    256,
    256,
    (ctx, w, h) => {
      ctx.fillStyle = '#808080';
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 1400; i++) {
        const v = 96 + Math.floor(rng() * 64);
        ctx.fillStyle = `rgb(${v},${v},${v})`;
        ctx.fillRect(rng() * w, rng() * h, 4 + rng() * 10, 3 + rng() * 6);
      }
    },
    { repeatX: 2, repeatY: 2, isColor: false },
  );

  return { map, bumpMap };
}

function createSahelGroundTexture(track: TrackFn): THREE.CanvasTexture {
  const rng = seededRandom(132402);
  return makeCanvasTexture(
    track,
    512,
    512,
    (ctx, w, h) => {
      ctx.fillStyle = '#b98f5e';
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 1200; i++) {
        const x = rng() * w;
        const y = rng() * h;
        const r = 4 + rng() * 24;
        const pick = rng();
        ctx.fillStyle =
          pick < 0.35
            ? 'rgba(156, 114, 68, 0.16)'
            : pick < 0.7
              ? 'rgba(204, 166, 112, 0.16)'
              : 'rgba(128, 122, 68, 0.12)';
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
    },
    { repeatX: 10, repeatY: 10 },
  );
}

function createSaharaRippleTexture(track: TrackFn): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const rng = seededRandom(132403);
  const map = makeCanvasTexture(
    track,
    512,
    512,
    (ctx, w, h) => {
      ctx.fillStyle = '#d7a96c';
      ctx.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 8) {
        const alpha = 0.08 + 0.06 * Math.sin(y * 0.25);
        ctx.fillStyle = y % 16 === 0 ? `rgba(244, 212, 160, ${alpha})` : `rgba(166, 118, 62, ${alpha})`;
        ctx.fillRect(0, y, w, 4);
      }
      for (let i = 0; i < 1200; i++) {
        ctx.fillStyle = rng() > 0.5 ? 'rgba(255, 232, 192, 0.14)' : 'rgba(148, 102, 50, 0.12)';
        ctx.fillRect(rng() * w, rng() * h, 3, 2);
      }
    },
    { repeatX: 12, repeatY: 12 },
  );
  const bumpMap = makeCanvasTexture(
    track,
    256,
    256,
    (ctx, w, h) => {
      for (let y = 0; y < h; y++) {
        const v = Math.round(128 + 65 * Math.sin((y / h) * Math.PI * 28));
        ctx.fillStyle = `rgb(${v},${v},${v})`;
        ctx.fillRect(0, y, w, 1);
      }
    },
    { repeatX: 12, repeatY: 12, isColor: false },
  );
  return { map, bumpMap };
}

function createWestAfricanTextileTexture(track: TrackFn, baseHex: string, stripeHex: string, accentHex: string): THREE.CanvasTexture {
  return makeCanvasTexture(
    track,
    256,
    256,
    (ctx, w, h) => {
      ctx.fillStyle = baseHex;
      ctx.fillRect(0, 0, w, h);
      // Authentic West African narrow-strip woven cloth stripes & geometric motifs
      for (let x = 0; x < w; x += 24) {
        ctx.fillStyle = stripeHex;
        ctx.fillRect(x, 0, 8, h);
        ctx.fillStyle = accentHex;
        for (let y = 6; y < h; y += 24) {
          ctx.beginPath();
          ctx.moveTo(x + 16, y);
          ctx.lineTo(x + 21, y + 6);
          ctx.lineTo(x + 16, y + 12);
          ctx.lineTo(x + 11, y + 6);
          ctx.closePath();
          ctx.fill();
        }
      }
    },
    { repeatX: 2, repeatY: 2 },
  );
}

function createTimbuktuManuscriptPageTexture(track: TrackFn, isRightPage: boolean): THREE.CanvasTexture {
  return makeCanvasTexture(track, 512, 640, (ctx, w, h) => {
    // Aged handmade rag paper
    const grad = ctx.createRadialGradient(w * 0.5, h * 0.5, 40, w * 0.5, h * 0.5, w * 0.78);
    grad.addColorStop(0, '#efe1bf');
    grad.addColorStop(0.75, '#e2cea2');
    grad.addColorStop(1, '#c8ae7d');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Double geometric terracotta & indigo scholarly frame
    ctx.strokeStyle = '#8b3222';
    ctx.lineWidth = 4;
    ctx.strokeRect(30, 34, w - 60, h - 68);
    ctx.strokeStyle = '#28405c';
    ctx.lineWidth = 2;
    ctx.strokeRect(40, 44, w - 80, h - 88);

    // Illuminated heading cartouche (Timbuktu geometric rosette & ochre-gold band)
    ctx.fillStyle = '#a84426';
    ctx.fillRect(62, 66, w - 124, 38);
    ctx.strokeStyle = '#d8a648';
    ctx.lineWidth = 3;
    ctx.strokeRect(66, 70, w - 132, 30);

    // Stylized Magribi / Saharan calligraphic script lines
    ctx.strokeStyle = '#231810';
    ctx.lineWidth = 2.6;
    const rng = seededRandom(isRightPage ? 7711 : 5511);
    const lines = isRightPage ? 11 : 17;
    const startY = 132;
    for (let li = 0; li < lines; li++) {
      const y = startY + li * 25;
      ctx.beginPath();
      let x = w - 68;
      ctx.moveTo(x, y);
      while (x > 74) {
        const seg = 10 + rng() * 22;
        const dy = (rng() - 0.5) * 9;
        ctx.quadraticCurveTo(x - seg * 0.5, y + dy, x - seg, y + (rng() - 0.5) * 3);
        x -= seg + (rng() > 0.72 ? 8 : 2);
        if (rng() > 0.72) ctx.moveTo(x, y);
      }
      ctx.stroke();
      // Rubricated red vocalisation / commentary dots
      ctx.fillStyle = '#9c2d1f';
      for (let d = 0; d < 4; d++) {
        ctx.beginPath();
        ctx.arc(90 + rng() * (w - 180), y - 6 + rng() * 12, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // On right page: authentic medieval Timbuktu astronomical planetary / geometric diagram!
    if (isRightPage) {
      const cx = w * 0.5;
      const cy = 492;
      ctx.strokeStyle = '#28405c';
      ctx.lineWidth = 2.4;
      for (const r of [92, 72, 50, 26]) {
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.strokeStyle = '#a84426';
      ctx.lineWidth = 1.8;
      for (let a = 0; a < 12; a++) {
        const ang = (a / 12) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(ang) * 26, cy + Math.sin(ang) * 26);
        ctx.lineTo(cx + Math.cos(ang) * 92, cy + Math.sin(ang) * 92);
        ctx.stroke();
      }
      ctx.fillStyle = '#d49e38';
      ctx.beginPath();
      ctx.arc(cx, cy, 12, 0, Math.PI * 2);
      ctx.fill();
    }
  });
}

function createWaterNormalBump(track: TrackFn): THREE.CanvasTexture {
  const rng = seededRandom(132409);
  return makeCanvasTexture(
    track,
    256,
    256,
    (ctx, w, h) => {
      ctx.fillStyle = '#808080';
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 650; i++) {
        const v = 96 + Math.floor(rng() * 70);
        ctx.fillStyle = `rgb(${v},${v},${v})`;
        ctx.fillRect(rng() * w, rng() * h, 14 + rng() * 24, 2 + rng() * 3);
      }
    },
    { repeatX: 14, repeatY: 14, isColor: false },
  );
}

export function createMaliLabelSprite(
  track: TrackFn,
  title: string,
  subtitle?: string,
  accentColor = '#e6c06a',
): THREE.Sprite {
  const tex = makeCanvasTexture(track, 640, subtitle ? 160 : 108, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(18, 13, 9, 0.86)';
    ctx.strokeStyle = accentColor;
    ctx.lineWidth = 4;
    const r = 16;
    ctx.beginPath();
    ctx.roundRect(10, 10, w - 20, h - 20, r);
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#f8f2e4';
    ctx.font = '700 29px "Inter", system-ui, sans-serif';
    ctx.fillText(title, w / 2, subtitle ? h * 0.38 : h * 0.5);

    if (subtitle) {
      ctx.fillStyle = accentColor;
      ctx.font = '600 20px "Inter", system-ui, sans-serif';
      ctx.fillText(subtitle, w / 2, h * 0.72);
    }
  });
  const mat = track(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false }));
  const sprite = new THREE.Sprite(mat);
  sprite.renderOrder = 10;
  return sprite;
}

// ============================================================================
// COMPOSITE WEST AFRICAN CHARACTER, CAMEL, TREE & ARCHITECTURE BUILDERS
// ============================================================================

export interface AnimatedActor {
  group: THREE.Group;
  leftLeg: THREE.Mesh;
  rightLeg: THREE.Mesh;
  leftArm: THREE.Mesh;
  rightArm: THREE.Mesh;
  phase: number;
  baseX: number;
  baseZ: number;
  walkRadius: number;
  walkSpeed: number;
  axis: 'x' | 'z' | 'circle' | 'idle';
}

function buildWestAfricanCharacter(
  track: TrackFn,
  opts: {
    robeHex: number;
    accentHex: number;
    headwrapHex?: number;
    skinHex?: number;
    scale?: number;
    carryBasket?: boolean;
    seated?: boolean;
    hasStaff?: boolean;
    hasBook?: boolean;
    isRoyal?: boolean;
  },
): { group: THREE.Group; leftLeg: THREE.Mesh; rightLeg: THREE.Mesh; leftArm: THREE.Mesh; rightArm: THREE.Mesh } {
  const g = new THREE.Group();
  const s = opts.scale ?? 1.0;

  const skinMat = track(
    new THREE.MeshStandardMaterial({
      color: opts.skinHex ?? 0x4b2e1e,
      roughness: 0.68,
      metalness: 0.04,
    }),
  );
  const robeMat = track(
    new THREE.MeshStandardMaterial({
      color: opts.robeHex,
      roughness: 0.84,
      metalness: 0.03,
    }),
  );
  const accentMat = track(
    new THREE.MeshStandardMaterial({
      color: opts.accentHex,
      roughness: 0.56,
      metalness: opts.isRoyal ? 0.55 : 0.12,
    }),
  );

  // Flowing West African robe / boubou torso
  const robeGeo = track(new THREE.CylinderGeometry(0.19, 0.28, opts.seated ? 0.62 : 0.96, 10));
  const robe = new THREE.Mesh(robeGeo, robeMat);
  robe.position.y = opts.seated ? 0.42 : 0.78;
  robe.castShadow = true;

  // Embroidered collar / shoulder sash
  const sash = new THREE.Mesh(track(new THREE.CylinderGeometry(0.21, 0.24, 0.22, 10)), accentMat);
  sash.position.y = opts.seated ? 0.66 : 1.12;

  // Head + neck
  const head = new THREE.Mesh(track(new THREE.SphereGeometry(0.145, 12, 10)), skinMat);
  head.position.y = opts.seated ? 0.92 : 1.42;
  head.castShadow = true;

  // Headwrap / turban / royal cap
  if (opts.headwrapHex !== undefined) {
    const wrapMat = track(new THREE.MeshStandardMaterial({ color: opts.headwrapHex, roughness: 0.78 }));
    const wrap = new THREE.Mesh(track(new THREE.SphereGeometry(0.155, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.62)), wrapMat);
    wrap.position.y = opts.seated ? 0.97 : 1.47;
    g.add(wrap);
    if (opts.isRoyal) {
      const goldBand = new THREE.Mesh(
        track(new THREE.TorusGeometry(0.15, 0.022, 8, 18)),
        track(new THREE.MeshStandardMaterial({ color: 0xdca83a, roughness: 0.26, metalness: 0.85 })),
      );
      goldBand.rotation.x = Math.PI / 2;
      goldBand.position.y = opts.seated ? 0.98 : 1.48;
      g.add(goldBand);
    }
  }

  // Arms & legs (pivoted cleanly for walking/gesturing)
  const armGeo = track(new THREE.CylinderGeometry(0.055, 0.048, 0.52, 8));
  armGeo.translate(0, -0.22, 0);
  const leftArm = new THREE.Mesh(armGeo, robeMat);
  leftArm.position.set(-0.22, opts.seated ? 0.72 : 1.18, 0);
  const rightArm = new THREE.Mesh(armGeo, robeMat);
  rightArm.position.set(0.22, opts.seated ? 0.72 : 1.18, 0);

  const legGeo = track(new THREE.CylinderGeometry(0.062, 0.052, 0.48, 8));
  legGeo.translate(0, -0.24, 0);
  const leftLeg = new THREE.Mesh(legGeo, skinMat);
  leftLeg.position.set(-0.1, opts.seated ? 0.22 : 0.44, 0);
  const rightLeg = new THREE.Mesh(legGeo, skinMat);
  rightLeg.position.set(0.1, opts.seated ? 0.22 : 0.44, 0);
  if (opts.seated) {
    leftLeg.rotation.x = -1.2;
    rightLeg.rotation.x = -1.2;
  }

  if (opts.carryBasket) {
    const basket = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.22, 0.14, 0.18, 12)),
      track(new THREE.MeshStandardMaterial({ color: 0xc29858, roughness: 0.88 })),
    );
    basket.position.y = 1.66;
    g.add(basket);
  }
  if (opts.hasStaff) {
    const staffMat = track(
      new THREE.MeshStandardMaterial({
        color: opts.isRoyal ? 0xdca83a : 0x5d3d22,
        roughness: opts.isRoyal ? 0.24 : 0.8,
        metalness: opts.isRoyal ? 0.85 : 0.06,
      }),
    );
    const staff = new THREE.Mesh(track(new THREE.CylinderGeometry(0.02, 0.024, 1.72, 8)), staffMat);
    staff.position.set(0.28, 0.86, 0.1);
    g.add(staff);
  }
  if (opts.hasBook) {
    const folio = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.28, 0.04, 0.22)),
      track(new THREE.MeshStandardMaterial({ color: 0xead8b0, roughness: 0.78 })),
    );
    folio.position.set(0, opts.seated ? 0.52 : 0.96, 0.24);
    folio.rotation.x = 0.35;
    g.add(folio);
  }

  g.add(robe, sash, head, leftArm, rightArm, leftLeg, rightLeg);
  g.scale.setScalar(s);
  return { group: g, leftLeg, rightLeg, leftArm, rightArm };
}

export interface AnimatedCamel {
  group: THREE.Group;
  legs: THREE.Mesh[];
  headGroup: THREE.Group;
  phase: number;
  baseX: number;
  baseZ: number;
}

function buildCaravanCamel(
  track: TrackFn,
  cargoType: 'salt' | 'gold-panniers' | 'royal-blanket',
  seed: number,
): AnimatedCamel {
  const g = new THREE.Group();
  const coatTint = seed % 2 === 0 ? 0xc29864 : 0xb18352;
  const furMat = track(new THREE.MeshStandardMaterial({ color: coatTint, roughness: 0.86 }));
  const blanketMat = track(
    new THREE.MeshStandardMaterial({
      color: cargoType === 'royal-blanket' ? 0x1d3b5c : cargoType === 'salt' ? 0x9c3f26 : 0x7c4e24,
      roughness: 0.82,
    }),
  );

  // Sculpted torso + rounded chest/haunch + dorsal hump
  const torso = new THREE.Mesh(track(new THREE.CylinderGeometry(0.36, 0.34, 1.38, 12)), furMat);
  torso.rotation.x = Math.PI / 2;
  torso.scale.set(0.95, 1.0, 0.92);
  torso.position.set(0, 1.3, 0);
  torso.castShadow = true;
  const chest = new THREE.Mesh(track(new THREE.SphereGeometry(0.37, 12, 10)), furMat);
  chest.position.set(0, 1.28, 0.62);
  const haunch = new THREE.Mesh(track(new THREE.SphereGeometry(0.35, 12, 10)), furMat);
  haunch.position.set(0, 1.28, -0.62);
  const hump = new THREE.Mesh(track(new THREE.SphereGeometry(0.42, 12, 10)), furMat);
  hump.scale.set(0.84, 0.95, 1.15);
  hump.position.set(0, 1.66, -0.04);
  g.add(chest, haunch);

  const saddle = new THREE.Mesh(track(new THREE.BoxGeometry(0.82, 0.38, 0.96)), blanketMat);
  saddle.position.set(0, 1.56, -0.04);

  // Curved neck, sculpted head, tapered muzzle, ears & leather bridle
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.34, 0.72);
  const neckLower = new THREE.Mesh(track(new THREE.CylinderGeometry(0.13, 0.19, 0.78, 10)), furMat);
  neckLower.rotation.x = 0.66;
  neckLower.position.set(0, 0.12, 0.28);
  const neckUpper = new THREE.Mesh(track(new THREE.CylinderGeometry(0.105, 0.135, 0.64, 10)), furMat);
  neckUpper.rotation.x = -0.14;
  neckUpper.position.set(0, 0.54, 0.53);
  const skull = new THREE.Mesh(track(new THREE.SphereGeometry(0.135, 10, 8)), furMat);
  skull.scale.set(0.88, 0.92, 1.25);
  skull.position.set(0, 0.84, 0.62);
  const muzzle = new THREE.Mesh(track(new THREE.CylinderGeometry(0.068, 0.105, 0.3, 8)), furMat);
  muzzle.rotation.x = Math.PI / 2 + 0.18;
  muzzle.position.set(0, 0.79, 0.82);
  const earGeo = track(new THREE.SphereGeometry(0.045, 6, 6));
  const earL = new THREE.Mesh(earGeo, furMat);
  earL.position.set(-0.085, 0.93, 0.55);
  const earR = new THREE.Mesh(earGeo, furMat);
  earR.position.set(0.085, 0.93, 0.55);
  const bridleMat = track(new THREE.MeshStandardMaterial({ color: 0x5c2e16, roughness: 0.75 }));
  const bridle = new THREE.Mesh(track(new THREE.TorusGeometry(0.092, 0.014, 6, 12)), bridleMat);
  bridle.position.set(0, 0.8, 0.78);
  headGroup.add(neckLower, neckUpper, skull, muzzle, earL, earR, bridle);

  // 4 articulated legs
  const legGeo = track(new THREE.CylinderGeometry(0.068, 0.052, 1.08, 8));
  legGeo.translate(0, -0.54, 0);
  const legs: THREE.Mesh[] = [];
  const legOffsets: Array<[number, number]> = [
    [-0.24, 0.56],
    [0.24, 0.56],
    [-0.24, -0.56],
    [0.24, -0.56],
  ];
  for (const [lx, lz] of legOffsets) {
    const leg = new THREE.Mesh(legGeo, furMat);
    leg.position.set(lx, 1.06, lz);
    leg.castShadow = true;
    g.add(leg);
    legs.push(leg);
  }

  // Authentic Cargo: Saharan Taghaza white rock-salt slabs, leather gold-dust panniers, or embroidered royal baggage
  if (cargoType === 'salt') {
    const saltMat = track(new THREE.MeshStandardMaterial({ color: 0xeae5d8, roughness: 0.74 }));
    for (const sx of [-0.46, 0.46]) {
      const slab = new THREE.Mesh(track(new THREE.BoxGeometry(0.14, 0.52, 0.92)), saltMat);
      slab.position.set(sx, 1.42, -0.05);
      slab.rotation.z = sx < 0 ? 0.12 : -0.12;
      g.add(slab);
    }
  } else if (cargoType === 'gold-panniers') {
    const leatherMat = track(new THREE.MeshStandardMaterial({ color: 0x6b3c1e, roughness: 0.72 }));
    const goldTrimMat = track(new THREE.MeshStandardMaterial({ color: 0xdca438, roughness: 0.3, metalness: 0.8 }));
    for (const sx of [-0.48, 0.48]) {
      const pack = new THREE.Mesh(track(new THREE.BoxGeometry(0.26, 0.46, 0.72)), leatherMat);
      pack.position.set(sx, 1.38, -0.06);
      const clasp = new THREE.Mesh(track(new THREE.BoxGeometry(0.28, 0.08, 0.16)), goldTrimMat);
      clasp.position.set(sx, 1.46, -0.06);
      g.add(pack, clasp);
    }
  } else {
    const goldTrimMat = track(new THREE.MeshStandardMaterial({ color: 0xdca63c, roughness: 0.28, metalness: 0.82 }));
    const canopyTrim = new THREE.Mesh(track(new THREE.BoxGeometry(0.88, 0.12, 1.02)), goldTrimMat);
    canopyTrim.position.set(0, 1.4, -0.04);
    const chest = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.56, 0.42, 0.68)),
      track(new THREE.MeshStandardMaterial({ color: 0x5c361c, roughness: 0.62 })),
    );
    chest.position.set(0, 1.94, -0.04);
    g.add(canopyTrim, chest);
  }

  g.add(torso, hump, saddle, headGroup);
  return { group: g, legs, headGroup, phase: seed * 1.37, baseX: 0, baseZ: 0 };
}

function buildSahelAcaciaOrBaobab(track: TrackFn, kind: 'acacia' | 'baobab' | 'palm', seed: number): THREE.Group {
  const g = new THREE.Group();
  const rng = seededRandom(seed);
  const barkMat = track(new THREE.MeshStandardMaterial({ color: kind === 'baobab' ? 0x7c6858 : 0x5c432d, roughness: 0.92 }));
  const leafMat = track(
    new THREE.MeshStandardMaterial({
      color: kind === 'palm' ? 0x4b6e35 : kind === 'baobab' ? 0x557138 : 0x627a3e,
      roughness: 0.84,
    }),
  );

  if (kind === 'baobab') {
    // Iconic West African Baobab (broad bottle-shaped trunk + forked limbs + canopy clusters)
    const trunk = new THREE.Mesh(track(new THREE.CylinderGeometry(0.62, 1.05, 3.8, 12)), barkMat);
    trunk.position.y = 1.9;
    trunk.castShadow = true;
    g.add(trunk);
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2 + rng() * 0.4;
      const limb = new THREE.Mesh(track(new THREE.CylinderGeometry(0.14, 0.28, 2.2, 8)), barkMat);
      limb.position.set(Math.cos(ang) * 0.85, 3.85, Math.sin(ang) * 0.85);
      limb.rotation.z = -Math.cos(ang) * 0.65;
      limb.rotation.x = Math.sin(ang) * 0.65;
      const crown = new THREE.Mesh(track(new THREE.DodecahedronGeometry(1.15 + rng() * 0.4, 1)), leafMat);
      crown.scale.set(1.3, 0.62, 1.3);
      crown.position.set(Math.cos(ang) * 1.65, 4.6 + rng() * 0.4, Math.sin(ang) * 1.65);
      crown.castShadow = true;
      g.add(limb, crown);
    }
  } else if (kind === 'palm') {
    const trunk = new THREE.Mesh(track(new THREE.CylinderGeometry(0.14, 0.24, 4.8, 8)), barkMat);
    trunk.position.y = 2.4;
    trunk.rotation.z = (rng() - 0.5) * 0.14;
    trunk.castShadow = true;
    g.add(trunk);
    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2;
      const frond = new THREE.Mesh(track(new THREE.BoxGeometry(0.28, 0.06, 2.2)), leafMat);
      frond.position.set(Math.cos(ang) * 0.9, 4.75, Math.sin(ang) * 0.9);
      frond.rotation.y = -ang + Math.PI / 2;
      frond.rotation.x = 0.36;
      g.add(frond);
    }
  } else {
    // Umbrella Sahel Acacia
    const trunk = new THREE.Mesh(track(new THREE.CylinderGeometry(0.15, 0.25, 2.8, 8)), barkMat);
    trunk.position.y = 1.4;
    trunk.castShadow = true;
    const canopy = new THREE.Mesh(track(new THREE.CylinderGeometry(2.1, 1.5, 0.72, 12)), leafMat);
    canopy.position.y = 3.05;
    canopy.castShadow = true;
    const canopyTop = new THREE.Mesh(track(new THREE.CylinderGeometry(1.5, 1.9, 0.48, 12)), leafMat);
    canopyTop.position.set(0.25, 3.45, -0.15);
    g.add(trunk, canopy, canopyTop);
  }
  return g;
}

// ============================================================================
// MONUMENTAL SUDANO-SAHELIAN EARTHEN ARCHITECTURE (DJENNÉ / TIMBUKTU TRADITION)
// ============================================================================

function buildSudanoSahelianMosque(
  track: TrackFn,
  bancoMat: THREE.MeshStandardMaterial,
  bancoLightMat: THREE.MeshStandardMaterial,
  timberMat: THREE.MeshStandardMaterial,
): THREE.Group {
  const g = new THREE.Group();

  // Raised earthen platform plinth
  const plinth = new THREE.Mesh(track(new THREE.BoxGeometry(16.8, 1.1, 14.2)), bancoMat);
  plinth.position.y = 0.55;
  plinth.receiveShadow = true;
  plinth.castShadow = true;
  g.add(plinth);

  // Main monumental prayer hall volume
  const hall = new THREE.Mesh(track(new THREE.BoxGeometry(14.6, 6.2, 11.4)), bancoMat);
  hall.position.y = 4.2;
  hall.castShadow = true;
  hall.receiveShadow = true;
  g.add(hall);

  // Three iconic Sudano-Sahelian stepped tapered minarets (central tallest + flanking towers)
  const towerSpecs: Array<[number, number, number]> = [
    [0, 11.6, 2.6],
    [-4.8, 9.6, 2.05],
    [4.8, 9.6, 2.05],
  ];
  const finialMat = track(new THREE.MeshStandardMaterial({ color: 0xf1e8d4, roughness: 0.42 }));
  for (const [tx, th, tw] of towerSpecs) {
    const base = new THREE.Mesh(track(new THREE.BoxGeometry(tw, th * 0.65, tw)), bancoLightMat);
    base.position.set(tx, 1.1 + th * 0.325, 5.2);
    base.castShadow = true;
    const upper = new THREE.Mesh(track(new THREE.CylinderGeometry(tw * 0.34, tw * 0.58, th * 0.4, 4)), bancoLightMat);
    upper.rotation.y = Math.PI / 4;
    upper.position.set(tx, 1.1 + th * 0.65 + th * 0.2, 5.2);
    upper.castShadow = true;
    // Iconic ostrich-egg ceramic finial pinnacle
    const finial = new THREE.Mesh(track(new THREE.SphereGeometry(0.24, 10, 8)), finialMat);
    finial.scale.set(0.85, 1.25, 0.85);
    finial.position.set(tx, 1.1 + th + 0.16, 5.2);
    g.add(base, upper, finial);

    // Protruding horizontal palm/acacia timber TORON scaffolding beams on tower facades
    const toronGeo = track(new THREE.CylinderGeometry(0.055, 0.065, 1.15, 6));
    toronGeo.rotateX(Math.PI / 2);
    for (let row = 0; row < 5; row++) {
      for (let col = -1; col <= 1; col++) {
        const beam = new THREE.Mesh(toronGeo, timberMat);
        beam.position.set(tx + col * (tw * 0.28), 2.8 + row * 1.45, 5.2 + tw * 0.48);
        g.add(beam);
      }
    }
  }

  // Rhythmic vertical earthen buttresses & crenellated roof pinnacles along front and side walls
  const buttressGeo = track(new THREE.BoxGeometry(0.55, 6.8, 0.62));
  const pinnacleGeo = track(new THREE.ConeGeometry(0.32, 1.1, 4));
  for (let bx = -6.6; bx <= 6.6; bx += 1.65) {
    if (Math.abs(bx) < 1.2 || Math.abs(Math.abs(bx) - 4.8) < 1.1) continue;
    const b = new THREE.Mesh(buttressGeo, bancoLightMat);
    b.position.set(bx, 4.5, 5.75);
    b.castShadow = true;
    const p = new THREE.Mesh(pinnacleGeo, bancoLightMat);
    p.rotation.y = Math.PI / 4;
    p.position.set(bx, 8.35, 5.75);
    g.add(b, p);
  }

  // Horizontal toron beam rows across main facade and side walls
  const wallToronGeo = track(new THREE.CylinderGeometry(0.05, 0.055, 0.9, 6));
  wallToronGeo.rotateX(Math.PI / 2);
  for (let row = 0; row < 3; row++) {
    for (let bx = -6.4; bx <= 6.4; bx += 1.6) {
      const t = new THREE.Mesh(wallToronGeo, timberMat);
      t.position.set(bx, 3.2 + row * 1.5, 5.85);
      g.add(t);
    }
  }

  // Deep shaded arched entry portals + front courtyard stairs
  const portalMat = track(new THREE.MeshStandardMaterial({ color: 0x2b1d12, roughness: 0.95 }));
  for (const px of [-2.4, 2.4]) {
    const portal = new THREE.Mesh(track(new THREE.BoxGeometry(1.5, 2.8, 0.35)), portalMat);
    portal.position.set(px, 2.5, 5.62);
    g.add(portal);
  }
  const stairs = new THREE.Mesh(track(new THREE.BoxGeometry(4.4, 0.85, 1.8)), bancoLightMat);
  stairs.position.set(0, 0.42, 7.6);
  g.add(stairs);

  return g;
}

function buildSudanoSahelianCompound(
  track: TrackFn,
  w: number,
  h: number,
  d: number,
  bancoMat: THREE.MeshStandardMaterial,
  timberMat: THREE.MeshStandardMaterial,
  awningMat?: THREE.MeshStandardMaterial,
): THREE.Group {
  const g = new THREE.Group();
  const body = new THREE.Mesh(track(new THREE.BoxGeometry(w, h, d)), bancoMat);
  body.position.y = h * 0.5;
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  // Parapet rooftop rim + corner Sudano-Sahelian stepped pinnacles
  const rim = new THREE.Mesh(track(new THREE.BoxGeometry(w + 0.14, 0.36, d + 0.14)), bancoMat);
  rim.position.y = h + 0.18;
  g.add(rim);
  const pinGeo = track(new THREE.ConeGeometry(0.22, 0.62, 4));
  for (const [cx, cz] of [
    [-w * 0.48, -d * 0.48],
    [w * 0.48, -d * 0.48],
    [-w * 0.48, d * 0.48],
    [w * 0.48, d * 0.48],
  ]) {
    const p = new THREE.Mesh(pinGeo, bancoMat);
    p.rotation.y = Math.PI / 4;
    p.position.set(cx, h + 0.52, cz);
    g.add(p);
  }

  // Timber toron cross-beams & shaded recessed doorway/windows
  const toronGeo = track(new THREE.CylinderGeometry(0.045, 0.045, d + 0.85, 6));
  toronGeo.rotateX(Math.PI / 2);
  const beamCount = Math.max(2, Math.floor(w / 1.5));
  for (let i = 0; i < beamCount; i++) {
    const bx = -w * 0.36 + (i / Math.max(1, beamCount - 1)) * (w * 0.72);
    const beam = new THREE.Mesh(toronGeo, timberMat);
    beam.position.set(bx, h * 0.72, 0);
    g.add(beam);
  }

  const darkOpening = track(new THREE.MeshStandardMaterial({ color: 0x261910, roughness: 0.94 }));
  const door = new THREE.Mesh(track(new THREE.BoxGeometry(0.95, 1.72, 0.14)), darkOpening);
  door.position.set(0, 0.86, d * 0.5 + 0.02);
  g.add(door);

  if (h > 3.6) {
    for (const wx of [-w * 0.25, w * 0.25]) {
      const win = new THREE.Mesh(track(new THREE.BoxGeometry(0.55, 0.75, 0.12)), darkOpening);
      win.position.set(wx, h * 0.68, d * 0.5 + 0.02);
      g.add(win);
    }
  }

  // Shaded market textile awning when storefront
  if (awningMat) {
    const canopy = new THREE.Mesh(track(new THREE.BoxGeometry(w * 0.86, 0.08, 1.7)), awningMat);
    canopy.position.set(0, 2.32, d * 0.5 + 0.82);
    canopy.rotation.x = 0.16;
    canopy.castShadow = true;
    const poleGeo = track(new THREE.CylinderGeometry(0.045, 0.05, 2.2, 6));
    const p1 = new THREE.Mesh(poleGeo, timberMat);
    p1.position.set(-w * 0.38, 1.1, d * 0.5 + 1.56);
    const p2 = new THREE.Mesh(poleGeo, timberMat);
    p2.position.set(w * 0.38, 1.1, d * 0.5 + 1.56);
    g.add(canopy, p1, p2);
  }

  return g;
}

function buildNigerPirogue(track: TrackFn, timberMat: THREE.MeshStandardMaterial): THREE.Group {
  const g = new THREE.Group();
  const hull = new THREE.Mesh(track(new THREE.BoxGeometry(0.86, 0.36, 4.4)), timberMat);
  hull.position.y = 0.16;
  const prow = new THREE.Mesh(track(new THREE.ConeGeometry(0.52, 1.35, 4)), timberMat);
  prow.rotation.x = Math.PI / 2;
  prow.rotation.z = Math.PI / 4;
  prow.position.set(0, 0.24, 2.75);
  const stern = new THREE.Mesh(track(new THREE.ConeGeometry(0.52, 1.25, 4)), timberMat);
  stern.rotation.x = -Math.PI / 2;
  stern.rotation.z = Math.PI / 4;
  stern.position.set(0, 0.24, -2.7);
  // Cargo woven sacks & reed awning
  const sackMat = track(new THREE.MeshStandardMaterial({ color: 0xc9a876, roughness: 0.9 }));
  const cargo1 = new THREE.Mesh(track(new THREE.SphereGeometry(0.32, 8, 6)), sackMat);
  cargo1.scale.set(1.0, 0.72, 1.35);
  cargo1.position.set(0, 0.42, 0.3);
  const cargo2 = new THREE.Mesh(track(new THREE.SphereGeometry(0.28, 8, 6)), sackMat);
  cargo2.position.set(0.08, 0.42, -0.55);
  // Poling boatman
  const boatman = buildWestAfricanCharacter(track, {
    robeHex: 0x264468,
    accentHex: 0xd6b066,
    headwrapHex: 0xe6dec8,
    scale: 0.76,
    hasStaff: true,
  });
  boatman.group.position.set(0, 0.22, -1.35);
  g.add(hull, prow, stern, cargo1, cargo2, boatman.group);
  return g;
}

// ============================================================================
// STAGE 1: MEDIEVAL WEST AFRICAN METROPOLIS, NIGER RIVER & ARTISAN QUARTERS
// ============================================================================

export interface MetropolisStageRig {
  group: THREE.Group;
  riverMesh: THREE.Mesh;
  riverMat: THREE.MeshStandardMaterial;
  mosque: THREE.Group;
  actors: AnimatedActor[];
  cityCamels: AnimatedCamel[];
  pirogues: Array<{ group: THREE.Group; baseX: number; baseZ: number; speed: number; phase: number }>;
  hearthGlow: THREE.PointLight;
  mandeCouncil: THREE.Group;
  dustParticles: THREE.Points;
}

function buildMetropolisStage(
  track: TrackFn,
  bancoMat: THREE.MeshStandardMaterial,
  bancoLightMat: THREE.MeshStandardMaterial,
  timberMat: THREE.MeshStandardMaterial,
  waterBump: THREE.CanvasTexture,
): MetropolisStageRig {
  const group = new THREE.Group();
  const rng = seededRandom(132410);

  // 1. Expansive Sahelian Terrain with Carved Niger River Channel (240 x 240, natural horizon blend)
  const groundTex = createSahelGroundTexture(track);
  const terrainGeo = track(new THREE.PlaneGeometry(240, 240, 88, 88));
  terrainGeo.rotateX(-Math.PI / 2);
  const pos = terrainGeo.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(pos.count * 3);
  const tmpColor = new THREE.Color();

  // Winding Niger River centerline: xRiver(z) = -24 + sin(z * 0.035) * 9.5
  const riverCenterX = (z: number) => -24 + Math.sin(z * 0.035) * 9.5;

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const distToRiver = Math.abs(x - riverCenterX(z));
    let y = 0;

    if (distToRiver < 10.5) {
      // Smooth river channel depression
      const t = distToRiver / 10.5;
      y = -1.85 * (1 - t * t);
    } else if (distToRiver < 16.5) {
      // Gentle fertile Niger floodplain levee
      const t = (distToRiver - 10.5) / 6.0;
      y = t * 0.25;
    } else {
      // Flat city plaza near center (x in [-8, 36], z in [-28, 28]), rolling Sahel hills beyond
      const cityDist = Math.max(0, Math.hypot(x - 10, z) - 34);
      const hillFactor = Math.min(1, cityDist / 45);
      y =
        0.25 +
        hillFactor *
          (Math.sin(x * 0.045) * Math.cos(z * 0.04) * 3.8 + Math.sin(x * 0.11 + z * 0.09) * 1.1);
    }
    pos.setY(i, y);

    // Natural biome vertex tinting: verdant riverbanks -> warm sunlit urban clay -> golden Sahel savannah
    if (distToRiver < 15.5) {
      tmpColor.setHex(0x6c8046).lerp(new THREE.Color(0xc29864), Math.max(0, (distToRiver - 9.5) / 6.0));
    } else if (Math.hypot(x - 10, z) < 30) {
      tmpColor.setHex(0xc99c6a);
    } else {
      tmpColor.setHex(0xb88f58).lerp(new THREE.Color(0x968e50), 0.32);
    }
    colors[i * 3] = tmpColor.r;
    colors[i * 3 + 1] = tmpColor.g;
    colors[i * 3 + 2] = tmpColor.b;
  }
  terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  terrainGeo.computeVertexNormals();

  const terrainMat = track(
    new THREE.MeshStandardMaterial({
      map: groundTex,
      vertexColors: true,
      roughness: 0.92,
      metalness: 0.02,
    }),
  );
  const terrain = new THREE.Mesh(terrainGeo, terrainMat);
  terrain.receiveShadow = true;
  group.add(terrain);

  // 2. Reflective Winding Niger River Water Surface
  const riverMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x2c6472,
      roughness: 0.24,
      metalness: 0.18,
      bumpMap: waterBump,
      bumpScale: 0.12,
    }),
  );
  const riverMesh = new THREE.Mesh(track(new THREE.PlaneGeometry(240, 240, 24, 24)), riverMat);
  riverMesh.rotation.x = -Math.PI / 2;
  riverMesh.position.y = -0.58;
  group.add(riverMesh);

  // 3. Monumental Sudano-Sahelian Great Mosque anchoring the urban skyline (Moment 01 & 05)
  const mosque = buildSudanoSahelianMosque(track, bancoMat, bancoLightMat, timberMat);
  mosque.position.set(12.5, 0.24, -10.5);
  group.add(mosque);

  // 4. Interconnected Medieval Urban Metropolis (28 multi-scale compounds, courtyards, street arcades & market stalls)
  const awningTextures = [
    createWestAfricanTextileTexture(track, '#233f68', '#e6dec8', '#c88b3a'),
    createWestAfricanTextileTexture(track, '#9a3d24', '#e8d8b8', '#2c3d58'),
    createWestAfricanTextileTexture(track, '#c8923c', '#7a3520', '#f0e4cc'),
    createWestAfricanTextileTexture(track, '#e6dcc4', '#2c4a6e', '#a84426'),
  ];
  const awningMats = awningTextures.map(t => track(new THREE.MeshStandardMaterial({ map: t, roughness: 0.85 })));

  const buildingSpecs: Array<[number, number, number, number, number, number, number?]> = [
    // Grand Market Plaza perimeter (bustling heart of city around x=[0..24], z=[2..20])
    [-2.5, 2.0, 5.2, 4.2, 4.4, Math.PI / 2, 0],
    [-2.2, 8.2, 4.6, 3.6, 4.2, Math.PI / 2, 1],
    [-2.5, 14.5, 5.0, 4.6, 4.5, Math.PI / 2, 2],
    [26.5, 1.5, 5.4, 4.4, 4.6, -Math.PI / 2, 3],
    [26.8, 8.0, 4.8, 3.8, 4.2, -Math.PI / 2, 0],
    [26.2, 14.8, 5.2, 4.5, 4.8, -Math.PI / 2, 1],
    // Northern residential & scholarly quarter flanking Great Mosque
    [-3.5, -10.0, 5.8, 4.6, 5.0, 0, undefined],
    [-4.2, -17.5, 6.2, 3.8, 5.2, 0.08, undefined],
    [28.0, -9.8, 5.6, 4.8, 4.8, -0.06, undefined],
    [28.5, -17.2, 6.0, 4.0, 5.0, 0, undefined],
    [4.5, -22.5, 5.6, 3.8, 4.6, 0, undefined],
    [13.0, -23.5, 6.2, 4.2, 4.8, 0, undefined],
    [21.5, -22.5, 5.4, 3.6, 4.6, 0, undefined],
    // Southern merchants' avenue & craft workshops
    [3.8, 22.8, 5.2, 3.6, 4.4, Math.PI, 2],
    [11.5, 23.4, 5.8, 4.2, 4.5, Math.PI, 3],
    [19.5, 22.6, 5.2, 3.8, 4.4, Math.PI, 0],
    // Outer urban residential fabric expanding naturally across the Sahelian plateau
    [34.5, -4.0, 5.4, 3.5, 4.6, -Math.PI / 2, undefined],
    [35.0, 4.2, 5.2, 3.2, 4.4, -Math.PI / 2, undefined],
    [34.2, 12.5, 5.6, 3.8, 4.8, -Math.PI / 2, undefined],
    [35.5, -14.5, 5.0, 3.4, 4.5, -Math.PI / 2, undefined],
    [-10.2, -4.5, 4.6, 3.2, 4.2, Math.PI / 2, undefined],
    [-9.8, 4.5, 4.4, 3.4, 4.0, Math.PI / 2, 2],
    [-10.4, 12.0, 4.8, 3.1, 4.4, Math.PI / 2, undefined],
    [1.5, -29.5, 5.0, 3.2, 4.4, 0, undefined],
    [10.5, -30.5, 5.4, 3.6, 4.6, 0, undefined],
    [19.8, -29.8, 5.2, 3.3, 4.4, 0, undefined],
    [29.5, 21.8, 5.4, 3.4, 4.6, Math.PI, undefined],
    [-3.8, 22.2, 4.8, 3.2, 4.2, Math.PI, undefined],
  ];

  for (let i = 0; i < buildingSpecs.length; i++) {
    const [bx, bz, bw, bh, bd, rotY, awnIdx] = buildingSpecs[i];
    const mat = i % 3 === 0 ? bancoLightMat : bancoMat;
    const b = buildSudanoSahelianCompound(track, bw, bh, bd, mat, timberMat, awnIdx !== undefined ? awningMats[awnIdx] : undefined);
    b.position.set(bx, 0.24, bz);
    b.rotation.y = rotY;
    group.add(b);
  }

  // 5. Vibrant Central Market Stalls, Woven Baskets, Pottery, Salt Slabs & Indigo Looms
  const clayPotMat = track(new THREE.MeshStandardMaterial({ color: 0x9c4d2e, roughness: 0.72 }));
  const sackMat = track(new THREE.MeshStandardMaterial({ color: 0xd4b682, roughness: 0.9 }));
  const saltMat = track(new THREE.MeshStandardMaterial({ color: 0xeee8dc, roughness: 0.72 }));
  const goldTrayMat = track(new THREE.MeshStandardMaterial({ color: 0xdca83c, roughness: 0.3, metalness: 0.82 }));
  const indigoMat = track(new THREE.MeshStandardMaterial({ color: 0x1e385c, roughness: 0.84 }));

  const stallCoords: Array<[number, number, number]> = [
    [5.2, 4.6, 0],
    [11.8, 4.8, 1],
    [18.4, 4.5, 2],
    [5.8, 11.6, 3],
    [12.4, 11.8, 0],
    [18.8, 11.4, 1],
    [8.2, 17.5, 2],
    [16.2, 17.2, 3],
  ];
  for (let si = 0; si < stallCoords.length; si++) {
    const [sx, sz, matIdx] = stallCoords[si];
    const stall = new THREE.Group();
    stall.position.set(sx, 0.25, sz);

    const canopy = new THREE.Mesh(track(new THREE.BoxGeometry(3.2, 0.08, 2.3)), awningMats[matIdx]);
    canopy.position.y = 2.25;
    canopy.rotation.z = 0.08;
    canopy.castShadow = true;
    const poleGeo = track(new THREE.CylinderGeometry(0.04, 0.045, 2.25, 6));
    for (const [px, pz] of [
      [-1.45, -1.0],
      [1.45, -1.0],
      [-1.45, 1.0],
      [1.45, 1.0],
    ]) {
      const pole = new THREE.Mesh(poleGeo, timberMat);
      pole.position.set(px, 1.12, pz);
      stall.add(pole);
    }

    // Wooden merchant table + authentic goods (grain sacks, clay amphorae, salt slabs, indigo textiles, brass/gold trays)
    const table = new THREE.Mesh(track(new THREE.BoxGeometry(2.4, 0.72, 1.1)), timberMat);
    table.position.set(0, 0.36, 0);
    stall.add(canopy, table);

    for (let g = -1; g <= 1; g++) {
      if (si % 3 === 0) {
        const pot = new THREE.Mesh(track(new THREE.SphereGeometry(0.24, 10, 8)), clayPotMat);
        pot.scale.set(1, 1.25, 1);
        pot.position.set(g * 0.65, 0.96, 0.1);
        stall.add(pot);
      } else if (si % 3 === 1) {
        const slab = new THREE.Mesh(track(new THREE.BoxGeometry(0.55, 0.22, 0.36)), saltMat);
        slab.position.set(g * 0.68, 0.85, 0.05);
        stall.add(slab);
      } else {
        const cloth = new THREE.Mesh(track(new THREE.BoxGeometry(0.58, 0.24, 0.44)), g === 0 ? goldTrayMat : indigoMat);
        cloth.position.set(g * 0.65, 0.84, 0.05);
        stall.add(cloth);
      }
    }
    const sack = new THREE.Mesh(track(new THREE.CylinderGeometry(0.28, 0.34, 0.64, 10)), sackMat);
    sack.position.set(-1.35, 0.32, 0.35);
    stall.add(sack);
    group.add(stall);
  }

  // 6. Artisan Quarter (Seq 06: Blacksmith Forge Hearth, Indigo Dye Vats, Pottery Kiln, Millet Crop Rows)
  const forgeGroup = new THREE.Group();
  forgeGroup.position.set(-8.5, 0.25, 18.0);
  const hearth = new THREE.Mesh(track(new THREE.CylinderGeometry(0.75, 0.95, 0.82, 12)), bancoMat);
  hearth.position.y = 0.41;
  const ember = new THREE.Mesh(
    track(new THREE.SphereGeometry(0.42, 10, 8)),
    track(new THREE.MeshStandardMaterial({ color: 0xff6e24, emissive: new THREE.Color(0xff5a18), emissiveIntensity: 1.8 })),
  );
  ember.scale.set(1, 0.45, 1);
  ember.position.y = 0.82;
  const anvil = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.48, 0.56, 0.34)),
    track(new THREE.MeshStandardMaterial({ color: 0x3b3d42, roughness: 0.45, metalness: 0.72 })),
  );
  anvil.position.set(1.2, 0.28, 0.3);
  const hearthGlow = new THREE.PointLight(0xff8432, 2.8, 12, 1.5);
  hearthGlow.position.set(0, 1.4, 0);
  forgeGroup.add(hearth, ember, anvil, hearthGlow);
  // Indigo dye pits & drying woven textiles beside artisan lane
  for (let d = 0; d < 3; d++) {
    const vat = new THREE.Mesh(track(new THREE.CylinderGeometry(0.55, 0.62, 0.48, 12)), bancoLightMat);
    vat.position.set(3.4 + d * 1.4, 0.24, -0.8);
    const dye = new THREE.Mesh(track(new THREE.CircleGeometry(0.48, 12)), indigoMat);
    dye.rotation.x = -Math.PI / 2;
    dye.position.set(3.4 + d * 1.4, 0.49, -0.8);
    forgeGroup.add(vat, dye);
  }
  const clothRack = new THREE.Mesh(track(new THREE.BoxGeometry(3.6, 1.25, 0.08)), awningMats[0]);
  clothRack.position.set(4.8, 1.45, 1.2);
  forgeGroup.add(clothRack);
  group.add(forgeGroup);

  // 7. Mandé Founding Settlement & Council Baobab Courtyard (Seq 02: historically grounded oral-tradition council on dry earthen terrace)
  const mandeCouncil = new THREE.Group();
  mandeCouncil.position.set(-42.5, 0.52, -10.5);
  const councilTerrace = new THREE.Mesh(
    track(new THREE.CylinderGeometry(12.2, 14.0, 1.6, 28)),
    track(new THREE.MeshStandardMaterial({ color: 0xb67f4c, roughness: 0.94 })),
  );
  councilTerrace.position.y = -0.8;
  councilTerrace.receiveShadow = true;
  mandeCouncil.add(councilTerrace);
  const councilBaobab = buildSahelAcaciaOrBaobab(track, 'baobab', 1235);
  councilBaobab.scale.setScalar(1.22);
  mandeCouncil.add(councilBaobab);
  // Surrounding traditional round Mandé earthen-and-thatch dwellings
  const thatchMat = track(new THREE.MeshStandardMaterial({ color: 0xb68f4e, roughness: 0.94 }));
  for (let h = 0; h < 7; h++) {
    const ang = (h / 7) * Math.PI * 1.65 - 2.35;
    const rad = 8.4 + (h % 2) * 2.0;
    const hut = new THREE.Group();
    const wall = new THREE.Mesh(track(new THREE.CylinderGeometry(1.75, 1.85, 2.2, 14)), bancoMat);
    wall.position.y = 1.1;
    wall.castShadow = true;
    const roof = new THREE.Mesh(track(new THREE.ConeGeometry(2.35, 1.85, 14)), thatchMat);
    roof.position.y = 3.05;
    roof.castShadow = true;
    hut.add(wall, roof);
    hut.position.set(Math.cos(ang) * rad, 0, Math.sin(ang) * rad);
    mandeCouncil.add(hut);
  }
  // Seated Mandé leaders, council elders, and griot (jeli) with kora beneath the baobab shade
  const councilRobePalette = [0x1f3a5c, 0x984226, 0xd8c6a4, 0x624628, 0x2d5044, 0xb88432];
  for (let c = 0; c < 9; c++) {
    const ang = (c / 9) * Math.PI * 1.65 - 1.45;
    const isLeader = c === 4;
    const person = buildWestAfricanCharacter(track, {
      robeHex: isLeader ? 0xdca840 : councilRobePalette[c % councilRobePalette.length],
      accentHex: isLeader ? 0x1d3b5c : 0xe4d4b4,
      headwrapHex: isLeader ? 0xf2e6cc : 0xc8a46e,
      seated: true,
      hasStaff: isLeader,
      isRoyal: isLeader,
      scale: isLeader ? 1.08 : 0.96,
    });
    person.group.position.set(Math.cos(ang) * 3.8, 0, Math.sin(ang) * 3.8);
    person.group.lookAt(0, 0, 0);
    mandeCouncil.add(person.group);
  }
  group.add(mandeCouncil);

  // 8. Inhabited City Population (42 animated West African merchants, artisans, families & scholars)
  const actors: AnimatedActor[] = [];
  const robeColors = [0x223e64, 0x9c3d24, 0xe2d4b8, 0xc28c38, 0x385842, 0x6b3a2c, 0x2d4e76, 0xd4be94];
  const accentColors = [0xdca842, 0xeae0c8, 0x8e341e, 0x243e62];
  for (let i = 0; i < 42; i++) {
    const isMarketZone = i < 28;
    const isArtisanZone = i >= 28 && i < 36;
    const baseZ = isMarketZone ? 1.0 + rng() * 19.0 : isArtisanZone ? 15.0 + rng() * 6.5 : -4.0 + rng() * 18.0;
    const minDryBankX = riverCenterX(baseZ) + 11.4;
    const rawX = isMarketZone
      ? 0.5 + rng() * 23.0
      : isArtisanZone
        ? -9.5 + rng() * 10.5
        : minDryBankX + rng() * 3.8;
    const baseX = Math.max(rawX, minDryBankX);

    const char = buildWestAfricanCharacter(track, {
      robeHex: robeColors[i % robeColors.length],
      accentHex: accentColors[i % accentColors.length],
      headwrapHex: i % 3 === 0 ? 0xf0e6d0 : i % 3 === 1 ? 0x223e64 : 0x9c4228,
      skinHex: i % 2 === 0 ? 0x4b2e1d : 0x5c3a25,
      scale: 0.92 + rng() * 0.16,
      carryBasket: i % 5 === 0,
      hasStaff: i % 9 === 0,
    });
    char.group.position.set(baseX, 0.25, baseZ);
    char.group.rotation.y = rng() * Math.PI * 2;
    group.add(char.group);

    const nearRiver = baseX < minDryBankX + 2.5;
    actors.push({
      ...char,
      phase: rng() * Math.PI * 2,
      baseX,
      baseZ,
      walkRadius: i % 3 === 0 ? 0 : nearRiver ? 1.4 : 1.6 + rng() * 2.8,
      walkSpeed: 0.35 + rng() * 0.32,
      axis: i % 3 === 0 ? 'idle' : nearRiver ? 'z' : i % 2 === 0 ? 'x' : 'z',
    });
  }

  // 9. Trading Camels & Livestock along City Market Avenue
  const cityCamels: AnimatedCamel[] = [];
  const camelCoords: Array<[number, number, 'salt' | 'gold-panniers']> = [
    [2.6, 15.2, 'salt'],
    [1.8, 11.2, 'gold-panniers'],
    [22.4, 15.6, 'salt'],
    [22.8, 10.6, 'gold-panniers'],
  ];
  camelCoords.forEach(([cx, cz, cargo], idx) => {
    const c = buildCaravanCamel(track, cargo, idx + 1);
    c.group.position.set(cx, 0.25, cz);
    c.group.rotation.y = idx < 2 ? 0.2 : -2.9;
    c.baseX = cx;
    c.baseZ = cz;
    group.add(c.group);
    cityCamels.push(c);
  });

  // 10. Niger River Wooden Pirogues Gliding Past the Metropolis
  const pirogues: Array<{ group: THREE.Group; baseX: number; baseZ: number; speed: number; phase: number }> = [];
  for (let p = 0; p < 5; p++) {
    const pirogue = buildNigerPirogue(track, timberMat);
    const bz = -36 + p * 18;
    const bx = riverCenterX(bz) + (p % 2 === 0 ? -2.2 : 2.4);
    pirogue.position.set(bx, -0.58, bz);
    group.add(pirogue);
    pirogues.push({ group: pirogue, baseX: bx, baseZ: bz, speed: 0.9 + (p % 2) * 0.4, phase: p * 1.4 });
  }

  // 11. Sahelian Trees (Acacias, Date Palms along Niger, Baobabs) grounding the landscape
  for (let t = 0; t < 38; t++) {
    const angle = (t / 38) * Math.PI * 2;
    const isRiverside = t < 16;
    let tx: number;
    let tz: number;
    if (isRiverside) {
      tz = -48 + t * 6.5;
      tx = riverCenterX(tz) + (t % 2 === 0 ? 11.2 : -11.5);
    } else {
      const rad = 36 + rng() * 34;
      tx = 10 + Math.cos(angle) * rad;
      tz = Math.sin(angle) * rad;
      if (Math.abs(tx - riverCenterX(tz)) < 13) tx += 18;
    }
    const kind: 'acacia' | 'baobab' | 'palm' = isRiverside ? 'palm' : t % 5 === 0 ? 'baobab' : 'acacia';
    const tree = buildSahelAcaciaOrBaobab(track, kind, 700 + t);
    tree.position.set(tx, 0.24, tz);
    tree.scale.setScalar(0.82 + rng() * 0.42);
    group.add(tree);
  }

  // 12. Subtle Warm Golden Atmospheric Dust Motes
  const dustCount = 240;
  const dustPos = new Float32Array(dustCount * 3);
  for (let i = 0; i < dustCount; i++) {
    dustPos[i * 3] = -26 + rng() * 68;
    dustPos[i * 3 + 1] = 0.8 + rng() * 14;
    dustPos[i * 3 + 2] = -30 + rng() * 62;
  }
  const dustGeo = track(new THREE.BufferGeometry());
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  const dustParticles = new THREE.Points(
    dustGeo,
    track(
      new THREE.PointsMaterial({
        color: 0xe6be7a,
        size: 0.068,
        transparent: true,
        opacity: 0.16,
        depthWrite: false,
      }),
    ),
  );
  group.add(dustParticles);

  return { group, riverMesh, riverMat, mosque, actors, cityCamels, pirogues, hearthGlow, mandeCouncil, dustParticles };
}

// ============================================================================
// STAGE 2: SAHARA DUNES, TRANSSAHARAN CARAVAN & MANSA MUSA'S 1324 HAJJ (SEQ 01, 04)
// ============================================================================

export interface SaharaCaravanStageRig {
  group: THREE.Group;
  caravanRoot: THREE.Group;
  caravanCamels: AnimatedCamel[];
  caravanWalkers: AnimatedActor[];
  royalAudienceGroup: THREE.Group;
  cairoHorizonGroup: THREE.Group;
  sandDrift: THREE.Points;
}

function buildSaharaCaravanStage(
  track: TrackFn,
  bancoMat: THREE.MeshStandardMaterial,
  bancoLightMat: THREE.MeshStandardMaterial,
  timberMat: THREE.MeshStandardMaterial,
): SaharaCaravanStageRig {
  const group = new THREE.Group();
  const rng = seededRandom(132420);

  // 1. Expansive Wind-Sculpted Saharan Erg Dunes (220 x 220)
  const sandTex = createSaharaRippleTexture(track);
  const duneGeo = track(new THREE.PlaneGeometry(220, 220, 80, 80));
  duneGeo.rotateX(-Math.PI / 2);
  const pos = duneGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    // Gentle flat caravan corridor along z = [-4..4], sweeping golden dunes to north & south
    const corridorMask = Math.min(1, Math.max(0, (Math.abs(z) - 5.5) / 14.0));
    const y =
      Math.sin(x * 0.045 + z * 0.025) * 1.4 * (0.25 + corridorMask * 0.75) +
      corridorMask * (Math.abs(Math.sin(x * 0.032 - z * 0.04)) * 7.2 + Math.cos(x * 0.08 + z * 0.06) * 2.1);
    pos.setY(i, y);
  }
  duneGeo.computeVertexNormals();
  const duneMesh = new THREE.Mesh(
    duneGeo,
    track(
      new THREE.MeshStandardMaterial({
        map: sandTex.map,
        bumpMap: sandTex.bumpMap,
        bumpScale: 0.16,
        roughness: 0.88,
        metalness: 0.03,
      }),
    ),
  );
  duneMesh.receiveShadow = true;
  group.add(duneMesh);

  // 2. Desert Oasis Palm Grove & Spring Pool along the Caravan Route
  const oasisPool = new THREE.Mesh(
    track(new THREE.CircleGeometry(4.2, 24)),
    track(new THREE.MeshStandardMaterial({ color: 0x2d6c78, roughness: 0.22, metalness: 0.18 })),
  );
  oasisPool.rotation.x = -Math.PI / 2;
  oasisPool.position.set(16.0, 0.08, -9.5);
  group.add(oasisPool);
  for (let p = 0; p < 7; p++) {
    const ang = (p / 7) * Math.PI * 2;
    const palm = buildSahelAcaciaOrBaobab(track, 'palm', 820 + p);
    palm.position.set(16.0 + Math.cos(ang) * 4.8, 0.05, -9.5 + Math.sin(ang) * 4.8);
    group.add(palm);
  }

  // 3. Monumental yet Historically Scaled Trans-Saharan / 1324 Hajj Caravan (14 camels + 18 attendants & scholars)
  const caravanRoot = new THREE.Group();
  const caravanCamels: AnimatedCamel[] = [];
  const caravanWalkers: AnimatedActor[] = [];

  for (let i = 0; i < 14; i++) {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const cargo: 'salt' | 'gold-panniers' | 'royal-blanket' =
      i === 0 || i === 1 || i === 4 ? 'royal-blanket' : i % 3 === 0 ? 'salt' : 'gold-panniers';
    const camel = buildCaravanCamel(track, cargo, 900 + i);
    const cx = -18 + row * 4.6 + col * 1.4;
    const cz = (col === 0 ? -1.4 : 1.5) + Math.sin(row * 0.7) * 0.6;
    camel.group.position.set(cx, 0.05, cz);
    camel.group.rotation.y = Math.PI / 2;
    camel.baseX = cx;
    camel.baseZ = cz;
    caravanRoot.add(camel.group);
    caravanCamels.push(camel);

    // Mounted rider or leading caravan guide beside every camel
    const walker = buildWestAfricanCharacter(track, {
      robeHex: i === 0 ? 0x1d3b5c : i % 3 === 0 ? 0xe8ddc6 : i % 3 === 1 ? 0x9c4226 : 0x26486e,
      accentHex: i === 0 ? 0xdca83c : 0xd2a452,
      headwrapHex: 0xf0e8d6,
      hasStaff: i % 2 === 0,
      isRoyal: i === 0,
    });
    walker.group.position.set(cx + 1.55, 0.05, cz + (col === 0 ? -0.9 : 0.95));
    walker.group.rotation.y = Math.PI / 2;
    caravanRoot.add(walker.group);
    caravanWalkers.push({
      ...walker,
      phase: i * 0.9,
      baseX: cx + 1.55,
      baseZ: cz + (col === 0 ? -0.9 : 0.95),
      walkRadius: 0,
      walkSpeed: 1.0,
      axis: 'x',
    });
  }
  group.add(caravanRoot);

  // 4. Dignified Sudano-Sahelian Royal Audience Courtyard for Mansa Musa (Seq 04 first half — earthen colonnade, NO solid-gold castle!)
  const royalAudienceGroup = new THREE.Group();
  royalAudienceGroup.position.set(-42, 0.05, 0);

  const floorPlinth = new THREE.Mesh(track(new THREE.BoxGeometry(16, 0.4, 14)), bancoLightMat);
  floorPlinth.position.y = 0.2;
  floorPlinth.receiveShadow = true;
  const backColonnade = new THREE.Mesh(track(new THREE.BoxGeometry(15.6, 5.4, 1.2)), bancoMat);
  backColonnade.position.set(0, 2.9, -5.6);
  backColonnade.castShadow = true;
  royalAudienceGroup.add(floorPlinth, backColonnade);

  // Arched earthen colonnade piers & hanging woven royal indigo-and-gold textiles
  const royalTapestryMat = track(
    new THREE.MeshStandardMaterial({
      map: createWestAfricanTextileTexture(track, '#1c3758', '#d4a03a', '#f2e4c4'),
      roughness: 0.78,
    }),
  );
  for (let p = -3; p <= 3; p++) {
    const pier = new THREE.Mesh(track(new THREE.BoxGeometry(0.75, 5.4, 0.85)), bancoLightMat);
    pier.position.set(p * 2.3, 2.9, -4.6);
    pier.castShadow = true;
    royalAudienceGroup.add(pier);
  }
  const tapestry = new THREE.Mesh(track(new THREE.BoxGeometry(3.8, 3.6, 0.12)), royalTapestryMat);
  tapestry.position.set(0, 3.2, -4.92);
  royalAudienceGroup.add(tapestry);

  // Carved wooden royal dais, shaded umbrella canopy & dignified Mansa Musa figure
  const dais = new THREE.Mesh(track(new THREE.BoxGeometry(3.2, 0.55, 2.6)), timberMat);
  dais.position.set(0, 0.65, -2.2);
  const mansaMusa = buildWestAfricanCharacter(track, {
    robeHex: 0x1b3656,
    accentHex: 0xdca83c,
    headwrapHex: 0xf4ead2,
    seated: true,
    hasStaff: true,
    isRoyal: true,
    scale: 1.15,
  });
  mansaMusa.group.position.set(0, 0.92, -2.1);

  // Royal state umbrella (documented by Ibn Battuta & al-Umari!)
  const umbrellaPole = new THREE.Mesh(track(new THREE.CylinderGeometry(0.04, 0.045, 3.4, 8)), timberMat);
  umbrellaPole.position.set(-0.9, 2.4, -2.8);
  const umbrellaDome = new THREE.Mesh(
    track(new THREE.ConeGeometry(1.45, 0.65, 16)),
    track(new THREE.MeshStandardMaterial({ color: 0x9c3b24, roughness: 0.72 })),
  );
  umbrellaDome.position.set(-0.9, 4.15, -2.8);
  const umbrellaFinial = new THREE.Mesh(
    track(new THREE.SphereGeometry(0.14, 10, 8)),
    track(new THREE.MeshStandardMaterial({ color: 0xe2b042, roughness: 0.25, metalness: 0.88 })),
  );
  umbrellaFinial.position.set(-0.9, 4.55, -2.8);
  royalAudienceGroup.add(dais, mansaMusa.group, umbrellaPole, umbrellaDome, umbrellaFinial);

  // Court officials, scribes, heralds & ceremonial brass/gold balance chest
  const courtSpecs: Array<[number, number, number, boolean]> = [
    [-3.1, -1.5, 0xe8dcc2, false],
    [-4.2, 0.6, 0x9a4228, false],
    [3.1, -1.5, 0xe8dcc2, true],
    [4.2, 0.6, 0x264a6c, false],
    [-2.4, 2.4, 0xc29242, true],
    [2.4, 2.4, 0x3b5842, false],
  ];
  for (const [ox, oz, robeHex, hasBook] of courtSpecs) {
    const official = buildWestAfricanCharacter(track, {
      robeHex,
      accentHex: 0xdca83c,
      headwrapHex: 0xf0e4ca,
      hasBook,
      hasStaff: !hasBook,
    });
    official.group.position.set(ox, 0.4, oz);
    official.group.lookAt(0, 0.4, -2.1);
    royalAudienceGroup.add(official.group);
  }
  const tributeChest = new THREE.Mesh(
    track(new THREE.BoxGeometry(1.1, 0.52, 0.65)),
    track(new THREE.MeshStandardMaterial({ color: 0x623b1e, roughness: 0.62 })),
  );
  tributeChest.position.set(0, 0.66, 0.85);
  const goldDustHeap = new THREE.Mesh(
    track(new THREE.SphereGeometry(0.32, 12, 8)),
    track(new THREE.MeshStandardMaterial({ color: 0xe0ae3c, roughness: 0.28, metalness: 0.86 })),
  );
  goldDustHeap.scale.set(1.4, 0.45, 0.9);
  goldDustHeap.position.set(0, 0.95, 0.85);
  royalAudienceGroup.add(tributeChest, goldDustHeap);
  group.add(royalAudienceGroup);

  // 5. Distant North African Urban Horizon (Cairo / Mediterranean gateway silhouettes for end of Seq 04)
  const cairoHorizonGroup = new THREE.Group();
  cairoHorizonGroup.position.set(52, 0.2, -16);
  const limestoneMat = track(new THREE.MeshStandardMaterial({ color: 0xdccaa6, roughness: 0.78 }));
  for (let i = 0; i < 6; i++) {
    const blk = new THREE.Mesh(track(new THREE.BoxGeometry(4.2, 3.6 + (i % 3) * 1.4, 4.2)), limestoneMat);
    blk.position.set(i * 4.5 - 10, 1.8, (i % 2) * 3.5);
    cairoHorizonGroup.add(blk);
    if (i % 2 === 0) {
      const dome = new THREE.Mesh(track(new THREE.SphereGeometry(1.6, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55)), limestoneMat);
      dome.position.set(i * 4.5 - 10, 4.2 + (i % 3) * 1.4, (i % 2) * 3.5);
      cairoHorizonGroup.add(dome);
    }
  }
  const minaret = new THREE.Mesh(track(new THREE.CylinderGeometry(0.42, 0.62, 10.5, 10)), limestoneMat);
  minaret.position.set(-1.5, 5.2, 1.2);
  cairoHorizonGroup.add(minaret);
  group.add(cairoHorizonGroup);

  // 6. Wind-swept Saharan sand haze particles
  const sCount = 260;
  const sPos = new Float32Array(sCount * 3);
  for (let i = 0; i < sCount; i++) {
    sPos[i * 3] = -36 + rng() * 90;
    sPos[i * 3 + 1] = 0.3 + rng() * 8;
    sPos[i * 3 + 2] = -24 + rng() * 48;
  }
  const sGeo = track(new THREE.BufferGeometry());
  sGeo.setAttribute('position', new THREE.BufferAttribute(sPos, 3));
  const sandDrift = new THREE.Points(
    sGeo,
    track(
      new THREE.PointsMaterial({
        color: 0xe8c484,
        size: 0.072,
        transparent: true,
        opacity: 0.18,
        depthWrite: false,
      }),
    ),
  );
  group.add(sandDrift);

  return { group, caravanRoot, caravanCamels, caravanWalkers, royalAudienceGroup, cairoHorizonGroup, sandDrift };
}

// ============================================================================
// STAGE 3: ALLUVIAL GOLD PROCESSING, SCALES & SALT EXCHANGE COURTYARD (SEQ 03)
// ============================================================================

export interface GoldTradeWorkshopRig {
  group: THREE.Group;
  scaleBeam: THREE.Group;
  crucibleGlow: THREE.PointLight;
  goldNuggets: THREE.Group;
}

function buildGoldTradeWorkshopStage(
  track: TrackFn,
  bancoMat: THREE.MeshStandardMaterial,
  bancoLightMat: THREE.MeshStandardMaterial,
  timberMat: THREE.MeshStandardMaterial,
): GoldTradeWorkshopRig {
  const group = new THREE.Group();

  // Enclosed warm sunlit West African goldsmith & merchant exchange courtyard
  const floor = new THREE.Mesh(
    track(new THREE.PlaneGeometry(36, 36)),
    track(new THREE.MeshStandardMaterial({ color: 0xb48658, roughness: 0.92 })),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  group.add(floor);

  const backWall = new THREE.Mesh(track(new THREE.BoxGeometry(24, 6.2, 0.9)), bancoMat);
  backWall.position.set(0, 3.1, -6.5);
  const leftWall = new THREE.Mesh(track(new THREE.BoxGeometry(0.9, 6.2, 18)), bancoLightMat);
  leftWall.position.set(-10.5, 3.1, 1.5);
  const rightWall = new THREE.Mesh(track(new THREE.BoxGeometry(0.9, 6.2, 18)), bancoLightMat);
  rightWall.position.set(10.5, 3.1, 1.5);
  group.add(backWall, leftWall, rightWall);

  // Solid hardwood merchant weighing table in center foreground + warm frontal courtyard illumination
  const tableMat = track(new THREE.MeshStandardMaterial({ color: 0x6e4628, roughness: 0.66, metalness: 0.04 }));
  const table = new THREE.Mesh(track(new THREE.BoxGeometry(5.8, 0.95, 2.4)), tableMat);
  table.position.set(0, 0.48, 0);
  table.receiveShadow = true;
  table.castShadow = true;
  const benchWarmLight = new THREE.PointLight(0xffe2ad, 5.2, 18, 1.2);
  benchWarmLight.position.set(0.6, 3.8, 3.6);
  group.add(table, benchWarmLight);

  // Brass Balance Scales weighing gold dust against Saharan salt & brass geometric weights!
  const brassMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xe6b64c,
      emissive: new THREE.Color(0x3a2608),
      emissiveIntensity: 0.32,
      roughness: 0.24,
      metalness: 0.78,
    }),
  );
  const goldMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xf4c446,
      emissive: new THREE.Color(0x4c3208),
      emissiveIntensity: 0.42,
      roughness: 0.2,
      metalness: 0.82,
    }),
  );
  const copperMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xc86e3e,
      emissive: new THREE.Color(0x2e1408),
      emissiveIntensity: 0.28,
      roughness: 0.3,
      metalness: 0.78,
    }),
  );
  const saltMat = track(new THREE.MeshStandardMaterial({ color: 0xf2ece0, roughness: 0.68 }));

  const scaleStand = new THREE.Mesh(track(new THREE.CylinderGeometry(0.05, 0.16, 1.35, 10)), brassMat);
  scaleStand.position.set(0, 1.62, 0);
  group.add(scaleStand);

  const scaleBeam = new THREE.Group();
  scaleBeam.position.set(0, 2.26, 0);
  const bar = new THREE.Mesh(track(new THREE.BoxGeometry(1.75, 0.05, 0.05)), brassMat);
  scaleBeam.add(bar);
  for (const sx of [-0.78, 0.78]) {
    const chain = new THREE.Mesh(track(new THREE.CylinderGeometry(0.012, 0.012, 0.62, 6)), brassMat);
    chain.position.set(sx, -0.32, 0);
    const pan = new THREE.Mesh(track(new THREE.CylinderGeometry(0.28, 0.22, 0.06, 14)), brassMat);
    pan.position.set(sx, -0.64, 0);
    scaleBeam.add(chain, pan);
  }
  const dustOnPan = new THREE.Mesh(track(new THREE.ConeGeometry(0.18, 0.12, 12)), goldMat);
  dustOnPan.position.set(-0.78, -0.56, 0);
  const weightCube = new THREE.Mesh(track(new THREE.BoxGeometry(0.16, 0.14, 0.16)), brassMat);
  weightCube.position.set(0.78, -0.54, 0);
  scaleBeam.add(dustOnPan, weightCube);
  group.add(scaleBeam);

  // Crafted gold dust trays, ornaments, copper ingots & stacked Taghaza rock-salt slabs
  const goldNuggets = new THREE.Group();
  const bowl = new THREE.Mesh(track(new THREE.CylinderGeometry(0.45, 0.3, 0.14, 16)), timberMat);
  bowl.position.set(-1.75, 1.02, 0.2);
  goldNuggets.add(bowl);
  for (let n = 0; n < 9; n++) {
    const ang = (n / 9) * Math.PI * 2;
    const nug = new THREE.Mesh(track(new THREE.DodecahedronGeometry(0.085 + (n % 3) * 0.025, 0)), goldMat);
    nug.position.set(-1.75 + Math.cos(ang) * 0.18, 1.12 + (n % 2) * 0.04, 0.2 + Math.sin(ang) * 0.18);
    goldNuggets.add(nug);
  }
  // Copper bars & stacked white Saharan salt slabs on right half of table
  for (let c = 0; c < 4; c++) {
    const barMesh = new THREE.Mesh(track(new THREE.CylinderGeometry(0.055, 0.055, 0.72, 8)), copperMat);
    barMesh.rotation.z = Math.PI / 2;
    barMesh.position.set(1.55, 1.01 + (c > 1 ? 0.1 : 0), -0.35 + (c % 2) * 0.14);
    goldNuggets.add(barMesh);
  }
  for (let s = 0; s < 3; s++) {
    const slab = new THREE.Mesh(track(new THREE.BoxGeometry(0.85, 0.16, 0.52)), saltMat);
    slab.position.set(2.05, 1.04 + s * 0.17, 0.42);
    slab.rotation.y = (s - 1) * 0.06;
    goldNuggets.add(slab);
  }
  group.add(goldNuggets);

  // Goldsmith & Merchant figures conducting trade behind the table + clay crucible furnace
  const goldsmith = buildWestAfricanCharacter(track, {
    robeHex: 0x9c4226,
    accentHex: 0xdca83c,
    headwrapHex: 0xeadec6,
    scale: 1.05,
  });
  goldsmith.group.position.set(-1.6, 0, -1.65);
  const merchant = buildWestAfricanCharacter(track, {
    robeHex: 0x1e3c60,
    accentHex: 0xe8dcc2,
    headwrapHex: 0xf4ecda,
    scale: 1.05,
  });
  merchant.group.position.set(1.6, 0, -1.65);
  group.add(goldsmith.group, merchant.group);

  const furnace = new THREE.Mesh(track(new THREE.CylinderGeometry(0.55, 0.72, 1.15, 12)), bancoMat);
  furnace.position.set(-4.4, 0.58, -1.8);
  const glowCoal = new THREE.Mesh(
    track(new THREE.SphereGeometry(0.32, 10, 8)),
    track(new THREE.MeshStandardMaterial({ color: 0xff7828, emissive: new THREE.Color(0xff5a18), emissiveIntensity: 1.8 })),
  );
  glowCoal.position.set(-4.4, 1.15, -1.8);
  const crucibleGlow = new THREE.PointLight(0xff8a38, 3.0, 12, 1.4);
  crucibleGlow.position.set(-4.2, 1.8, -1.4);
  group.add(furnace, glowCoal, crucibleGlow);

  return { group, scaleBeam, crucibleGlow, goldNuggets };
}

// ============================================================================
// STAGE 4: TIMBUKTU SCHOLARLY COURTYARD & MANUSCRIPT SANCTUARY (SEQ 05 & 08)
// ============================================================================

export interface TimbuktuScholarStageRig {
  group: THREE.Group;
  courtyardSubGroup: THREE.Group;
  manuscriptSubGroup: THREE.Group;
  qalamPen: THREE.Group;
  lanternLight: THREE.PointLight;
  scholars: AnimatedActor[];
}

function buildTimbuktuScholarStage(
  track: TrackFn,
  bancoMat: THREE.MeshStandardMaterial,
  bancoLightMat: THREE.MeshStandardMaterial,
  timberMat: THREE.MeshStandardMaterial,
): TimbuktuScholarStageRig {
  const group = new THREE.Group();
  const courtyardSubGroup = new THREE.Group();
  const manuscriptSubGroup = new THREE.Group();
  group.add(courtyardSubGroup, manuscriptSubGroup);

  // ---- A. SANKORE / DJINGUEREBER EARTHEN SCHOLARLY COURTYARD ----
  const sandFloor = new THREE.Mesh(
    track(new THREE.PlaneGeometry(42, 42)),
    track(new THREE.MeshStandardMaterial({ color: 0xc29868, roughness: 0.92 })),
  );
  sandFloor.rotation.x = -Math.PI / 2;
  sandFloor.receiveShadow = true;
  courtyardSubGroup.add(sandFloor);

  // Sunlit colonnaded Sankore courtyard facade with stepped minaret & wooden toron beams
  const mainWall = new THREE.Mesh(track(new THREE.BoxGeometry(24, 6.2, 1.4)), bancoMat);
  mainWall.position.set(0, 3.1, -7.8);
  mainWall.castShadow = true;
  const minaret = new THREE.Mesh(track(new THREE.CylinderGeometry(1.1, 2.0, 10.5, 4)), bancoLightMat);
  minaret.rotation.y = Math.PI / 4;
  minaret.position.set(0, 5.25, -8.2);
  minaret.castShadow = true;
  courtyardSubGroup.add(mainWall, minaret);

  // Flanking colonnade walls enclosing the courtyard cleanly
  const wingL = new THREE.Mesh(track(new THREE.BoxGeometry(1.4, 5.2, 18)), bancoLightMat);
  wingL.position.set(-11.2, 2.6, 0.5);
  const wingR = new THREE.Mesh(track(new THREE.BoxGeometry(1.4, 5.2, 18)), bancoLightMat);
  wingR.position.set(11.2, 2.6, 0.5);
  courtyardSubGroup.add(wingL, wingR);

  // Recessed scholarly arcade pillars & timber ceiling beams
  for (let p = -4; p <= 4; p++) {
    const col = new THREE.Mesh(track(new THREE.BoxGeometry(0.75, 4.4, 0.75)), bancoLightMat);
    col.position.set(p * 2.4, 2.2, -5.2);
    col.castShadow = true;
    courtyardSubGroup.add(col);
  }
  const pergolaBeam = new THREE.Mesh(track(new THREE.BoxGeometry(21.5, 0.35, 3.0)), timberMat);
  pergolaBeam.position.set(0, 4.45, -6.3);
  courtyardSubGroup.add(pergolaBeam);

  // Woven reed teaching mats, seated Shaykh teacher, and circle of attentive students holding wooden writing boards & manuscripts
  const matTex = createWestAfricanTextileTexture(track, '#d2b076', '#9a4628', '#2a425c');
  const wovenMat = new THREE.Mesh(
    track(new THREE.BoxGeometry(8.6, 0.06, 6.2)),
    track(new THREE.MeshStandardMaterial({ map: matTex, roughness: 0.9 })),
  );
  wovenMat.position.set(0, 0.03, 0.4);
  courtyardSubGroup.add(wovenMat);

  const scholars: AnimatedActor[] = [];
  // Master teacher seated at center-north of mat
  const master = buildWestAfricanCharacter(track, {
    robeHex: 0xefe6d4,
    accentHex: 0xc28c38,
    headwrapHex: 0xf4eee0,
    seated: true,
    hasBook: true,
    scale: 1.08,
  });
  master.group.position.set(0, 0.06, -1.8);
  courtyardSubGroup.add(master.group);
  scholars.push({ ...master, phase: 0, baseX: 0, baseZ: -1.8, walkRadius: 0, walkSpeed: 0, axis: 'idle' });

  // Semicircle of 8 diverse scholars & students studying manuscripts
  const scholarRobes = [0x1f3c60, 0xe8dec8, 0x7c4a28, 0x2f5446, 0x9c4226, 0x2a486e, 0xd4be94, 0x42362a];
  for (let s = 0; s < 8; s++) {
    const ang = -Math.PI * 0.14 - (s / 7) * Math.PI * 0.72;
    const rad = 3.1 + (s % 2) * 0.55;
    const sx = Math.cos(ang) * rad;
    const sz = -1.2 - Math.sin(ang) * rad;
    const student = buildWestAfricanCharacter(track, {
      robeHex: scholarRobes[s],
      accentHex: 0xd6a64c,
      headwrapHex: s % 2 === 0 ? 0xf0e8d6 : 0x264468,
      seated: true,
      hasBook: true,
      scale: 0.96,
    });
    student.group.position.set(sx, 0.06, sz);
    student.group.lookAt(0, 0.6, -1.8);
    courtyardSubGroup.add(student.group);
    scholars.push({ ...student, phase: s * 0.7, baseX: sx, baseZ: sz, walkRadius: 0, walkSpeed: 0, axis: 'idle' });
  }

  // Carved wooden manuscript library chests & leather satchels against the colonnade
  const chestMat = track(new THREE.MeshStandardMaterial({ color: 0x56351c, roughness: 0.72 }));
  for (const cx of [-6.2, 6.2]) {
    const shelf = new THREE.Mesh(track(new THREE.BoxGeometry(2.6, 2.8, 0.75)), chestMat);
    shelf.position.set(cx, 1.4, -6.5);
    courtyardSubGroup.add(shelf);
    for (let r = 0; r < 3; r++) {
      for (let b = 0; b < 5; b++) {
        const book = new THREE.Mesh(
          track(new THREE.BoxGeometry(0.36, 0.24, 0.52)),
          track(new THREE.MeshStandardMaterial({ color: b % 2 === 0 ? 0x8c3a22 : 0xdccaa4, roughness: 0.78 })),
        );
        book.position.set(cx - 0.9 + b * 0.45, 0.65 + r * 0.85, -6.35);
        courtyardSubGroup.add(book);
      }
    }
  }

  // ---- B. INTIMATE MACRO TIMBUKTU MANUSCRIPT & CALLIGRAPHY TABLE (offset at x = +26) ----
  manuscriptSubGroup.position.set(26, 0, 0);

  // Enclosed warm earthen study alcove walls (no sky bleed!)
  const studyWall = new THREE.Mesh(track(new THREE.BoxGeometry(16, 10, 0.6)), bancoMat);
  studyWall.position.set(0, 4, -4.2);
  const studyDesk = new THREE.Mesh(
    track(new THREE.BoxGeometry(8.5, 0.42, 5.2)),
    track(new THREE.MeshStandardMaterial({ color: 0x5c3920, roughness: 0.68 })),
  );
  studyDesk.position.set(0, 1.0, 0);
  studyDesk.receiveShadow = true;
  manuscriptSubGroup.add(studyWall, studyDesk);

  // Open Illuminated Timbuktu Manuscript (left calligraphy text folio + right astronomical diagram folio!)
  const leftPageTex = createTimbuktuManuscriptPageTexture(track, false);
  const rightPageTex = createTimbuktuManuscriptPageTexture(track, true);
  const leatherCover = new THREE.Mesh(
    track(new THREE.BoxGeometry(3.45, 0.08, 2.25)),
    track(new THREE.MeshStandardMaterial({ color: 0x6b2818, roughness: 0.74 })),
  );
  leatherCover.position.set(0, 1.25, 0.1);
  const leftPage = new THREE.Mesh(
    track(new THREE.BoxGeometry(1.56, 0.09, 2.02)),
    track(new THREE.MeshStandardMaterial({ map: leftPageTex, roughness: 0.78 })),
  );
  leftPage.position.set(-0.81, 1.32, 0.1);
  leftPage.rotation.z = 0.04;
  const rightPage = new THREE.Mesh(
    track(new THREE.BoxGeometry(1.56, 0.09, 2.02)),
    track(new THREE.MeshStandardMaterial({ map: rightPageTex, roughness: 0.78 })),
  );
  rightPage.position.set(0.81, 1.32, 0.1);
  rightPage.rotation.z = -0.04;
  manuscriptSubGroup.add(leatherCover, leftPage, rightPage);

  // Animated Calligraphy Reed Pen (Qalam) + Ceramic Soot Inkwell + Brass Astrolabe + Stacked Leather Folios
  const qalamPen = new THREE.Group();
  const reedShaft = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.025, 0.036, 1.25, 8)),
    track(new THREE.MeshStandardMaterial({ color: 0xb68a46, roughness: 0.65 })),
  );
  reedShaft.rotation.z = -0.68;
  reedShaft.rotation.x = 0.25;
  reedShaft.position.set(0.32, 0.48, 0.12);
  const inkTip = new THREE.Mesh(
    track(new THREE.ConeGeometry(0.028, 0.14, 8)),
    track(new THREE.MeshStandardMaterial({ color: 0x1a1410, roughness: 0.35 })),
  );
  inkTip.rotation.z = Math.PI - 0.68;
  inkTip.position.set(-0.08, 0.04, 0.0);
  qalamPen.add(reedShaft, inkTip);
  qalamPen.position.set(0.65, 1.38, 0.18);
  manuscriptSubGroup.add(qalamPen);

  const inkwell = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.18, 0.22, 0.32, 12)),
    track(new THREE.MeshStandardMaterial({ color: 0x2a3d52, roughness: 0.45, metalness: 0.18 })),
  );
  inkwell.position.set(2.3, 1.37, -0.65);
  const brassAstrolabe = new THREE.Mesh(
    track(new THREE.TorusGeometry(0.42, 0.045, 10, 24)),
    track(new THREE.MeshStandardMaterial({ color: 0xdca83c, roughness: 0.24, metalness: 0.88 })),
  );
  brassAstrolabe.rotation.x = Math.PI / 2;
  brassAstrolabe.position.set(-2.45, 1.28, -0.55);
  const astrolabeRule = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.84, 0.03, 0.06)),
    track(new THREE.MeshStandardMaterial({ color: 0xdca83c, roughness: 0.24, metalness: 0.88 })),
  );
  astrolabeRule.position.set(-2.45, 1.3, -0.55);
  astrolabeRule.rotation.y = 0.55;
  manuscriptSubGroup.add(inkwell, brassAstrolabe, astrolabeRule);

  // Stacked bound leather manuscripts behind open folio
  for (let s = 0; s < 4; s++) {
    const stack = new THREE.Mesh(
      track(new THREE.BoxGeometry(1.45, 0.16, 1.15)),
      track(new THREE.MeshStandardMaterial({ color: s % 2 === 0 ? 0x7a301e : 0x563822, roughness: 0.78 })),
    );
    stack.position.set(-2.25, 1.29 + s * 0.165, 0.78);
    stack.rotation.y = (s - 1.5) * 0.08;
    manuscriptSubGroup.add(stack);
  }

  // Warm brass oil-lamp / scholarly study illumination
  const lanternLight = new THREE.PointLight(0xffcf82, 4.6, 14, 1.2);
  lanternLight.position.set(1.8, 3.8, 1.4);
  manuscriptSubGroup.add(lanternLight);

  return { group, courtyardSubGroup, manuscriptSubGroup, qalamPen, lanternLight, scholars };
}

// ============================================================================
// STAGE 5: 3D WEST AFRICA – NORTH AFRICA HISTORICAL RELIEF & TRADE MAP (SEQ 02, 03, 07)
// ============================================================================

export interface MaliHistoricalMapRig {
  group: THREE.Group;
  maliExpansionAura: THREE.Mesh;
  songhaiExpansionAura: THREE.Mesh;
  goldRoutesGroup: THREE.Group;
  saltRoutesGroup: THREE.Group;
  caravanBeacons: Array<{ mesh: THREE.Mesh; curve: THREE.CatmullRomCurve3; offset: number; speed: number }>;
  labelsGroup: THREE.Group;
  songhaiLabel: THREE.Sprite;
  maliCoreLabel: THREE.Sprite;
}

function buildHistoricalMapStage(track: TrackFn): MaliHistoricalMapRig {
  const group = new THREE.Group();

  // Carved walnut & brass cartographic table frame
  const oceanBase = new THREE.Mesh(
    track(new THREE.BoxGeometry(28.5, 0.45, 18.5)),
    track(new THREE.MeshStandardMaterial({ color: 0x162d42, roughness: 0.48, metalness: 0.22 })),
  );
  oceanBase.position.y = -0.22;
  const frameMat = track(new THREE.MeshStandardMaterial({ color: 0x6b4a26, roughness: 0.48, metalness: 0.35 }));
  const frameN = new THREE.Mesh(track(new THREE.BoxGeometry(29.2, 0.65, 0.55)), frameMat);
  frameN.position.set(0, -0.1, -9.35);
  const frameS = new THREE.Mesh(track(new THREE.BoxGeometry(29.2, 0.65, 0.55)), frameMat);
  frameS.position.set(0, -0.1, 9.35);
  const frameW = new THREE.Mesh(track(new THREE.BoxGeometry(0.55, 0.65, 19.2)), frameMat);
  frameW.position.set(-14.35, -0.1, 0);
  const frameE = new THREE.Mesh(track(new THREE.BoxGeometry(0.55, 0.65, 19.2)), frameMat);
  frameE.position.set(14.35, -0.1, 0);
  group.add(oceanBase, frameN, frameS, frameW, frameE);

  // Accurate Extruded West Africa & North Africa Continental Mass (Atlantic coast on west/south, Mediterranean on north, Egypt/Nile on east)
  const africaShape = new THREE.Shape();
  // Coordinates in (x: -13..+13 West->East, y: -8.5..+8.5 South->North; rotated -PI/2 around X so +Y becomes -Z North!)
  africaShape.moveTo(-11.2, 1.5); // Senegal/Mauritania Atlantic coast
  africaShape.lineTo(-9.2, 5.2); // Western Sahara coast
  africaShape.lineTo(-5.8, 7.6); // Morocco / Strait of Gibraltar
  africaShape.lineTo(-0.5, 7.8); // Algiers / Tunis Mediterranean
  africaShape.lineTo(5.6, 6.9); // Tripoli / Cyrenaica
  africaShape.lineTo(12.2, 6.6); // Cairo / Nile Delta
  africaShape.lineTo(12.6, -7.2); // Eastern interior
  africaShape.lineTo(3.2, -7.4); // Central West Africa / Gulf of Guinea
  africaShape.lineTo(-4.8, -5.8); // Ivory Coast / Gold Coast
  africaShape.lineTo(-10.2, -3.2); // Sierra Leone / Guinea coast
  africaShape.closePath();

  const africaGeo = track(
    new THREE.ExtrudeGeometry(africaShape, {
      depth: 0.45,
      bevelEnabled: true,
      bevelThickness: 0.08,
      bevelSize: 0.08,
      bevelSegments: 2,
    }),
  );
  africaGeo.rotateX(-Math.PI / 2);
  // Normalize ExtrudeGeometry planar UVs from world X/Z into clean [0, 1] biome coordinates!
  const aPos = africaGeo.attributes.position as THREE.BufferAttribute;
  const aUv = africaGeo.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < aPos.count; i++) {
    const wx = aPos.getX(i);
    const wz = aPos.getZ(i);
    const u = Math.max(0, Math.min(1, (wx + 12.0) / 25.2));
    const v = Math.max(0, Math.min(1, 1 - (wz + 8.0) / 16.0));
    aUv.setXY(i, u, v);
  }
  aUv.needsUpdate = true;

  // Biome-graded Continental Relief Canvas Texture (Mediterranean Maghreb -> golden Sahara erg -> warm Sahel -> green West African savannah)
  const mapTex = makeCanvasTexture(track, 512, 512, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0.0, '#7b8a58'); // Mediterranean Maghreb / Atlas
    g.addColorStop(0.16, '#c8a268'); // Northern Sahara
    g.addColorStop(0.46, '#d9b072'); // Central Sahara Erg Dunes
    g.addColorStop(0.68, '#b89658'); // Western Sahel belt (Timbuktu, Djenné, Gao)
    g.addColorStop(0.84, '#7d8a4c'); // Upper Niger Savannah (Manden / Niani)
    g.addColorStop(1.0, '#4f6e3c'); // West African Forest fringe
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    // Subtle cartographic topographic contour bands & Saharan erg ridges
    ctx.strokeStyle = 'rgba(255, 240, 206, 0.14)';
    ctx.lineWidth = 2;
    for (let y = 32; y < h; y += 36) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      for (let x = 0; x <= w; x += 32) {
        ctx.lineTo(x, y + Math.sin(x * 0.03 + y * 0.02) * 8);
      }
      ctx.stroke();
    }
  });
  mapTex.wrapS = THREE.ClampToEdgeWrapping;
  mapTex.wrapT = THREE.ClampToEdgeWrapping;
  const africaMesh = new THREE.Mesh(
    africaGeo,
    track(new THREE.MeshStandardMaterial({ map: mapTex, roughness: 0.82, metalness: 0.04 })),
  );
  africaMesh.position.y = 0.02;
  africaMesh.receiveShadow = true;
  group.add(africaMesh);

  // Iconic Sweeping Arc of the NIGER RIVER (Guinea highlands -> Niani -> Djenné -> Timbuktu -> Gao -> southeast)
  const nigerCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-8.4, 0.54, 2.8), // Upper Niger / Fouta Djallon / Manden
    new THREE.Vector3(-6.4, 0.54, 1.9), // Niani / Kangaba region
    new THREE.Vector3(-4.2, 0.54, 0.9), // Djenné (Inland Niger Delta)
    new THREE.Vector3(-2.6, 0.54, -0.6), // Timbuktu (Great Bend)
    new THREE.Vector3(0.4, 0.54, -0.3), // Gao
    new THREE.Vector3(2.8, 0.54, 2.4), // Lower Niger toward Gulf of Guinea
  ]);
  const nigerMesh = new THREE.Mesh(
    track(new THREE.TubeGeometry(nigerCurve, 64, 0.14, 8, false)),
    track(new THREE.MeshStandardMaterial({ color: 0x3b8fb8, emissive: new THREE.Color(0x1e5c7a), emissiveIntensity: 0.45, roughness: 0.25 })),
  );
  group.add(nigerMesh);

  // Soft Translucent Organic Mali Empire Influence Aura (grows organically in Seq 02, recedes gently to Manden core in Seq 07)
  const maliAuraGeo = track(new THREE.CircleGeometry(4.4, 36));
  maliAuraGeo.rotateX(-Math.PI / 2);
  const maliExpansionAura = new THREE.Mesh(
    maliAuraGeo,
    track(
      new THREE.MeshBasicMaterial({
        color: 0xe6b446,
        transparent: true,
        opacity: 0.36,
        depthWrite: false,
      }),
    ),
  );
  maliExpansionAura.scale.set(1.28, 1, 0.72);
  maliExpansionAura.position.set(-5.2, 0.56, 0.95);
  group.add(maliExpansionAura);

  // Songhai Empire Rising Influence Aura (centered on Gao -> expanding across Timbuktu & Djenné in Seq 07!)
  const songhaiGeo = track(new THREE.CircleGeometry(3.8, 36));
  songhaiGeo.rotateX(-Math.PI / 2);
  const songhaiExpansionAura = new THREE.Mesh(
    songhaiGeo,
    track(
      new THREE.MeshBasicMaterial({
        color: 0xc25432,
        transparent: true,
        opacity: 0.0,
        depthWrite: false,
      }),
    ),
  );
  songhaiExpansionAura.scale.set(1.32, 1, 0.78);
  songhaiExpansionAura.position.set(-0.2, 0.57, -0.3);
  group.add(songhaiExpansionAura);

  // Multi-Route Trans-Saharan Gold & Salt Commercial Arteries (NO single route!)
  const goldRoutesGroup = new THREE.Group();
  const saltRoutesGroup = new THREE.Group();
  const goldMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xf6c84e,
      emissive: new THREE.Color(0xd89c28),
      emissiveIntensity: 0.72,
      roughness: 0.28,
    }),
  );
  const saltRouteMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xe8f0f6,
      emissive: new THREE.Color(0x7cb8d8),
      emissiveIntensity: 0.55,
      roughness: 0.35,
    }),
  );

  // Route 1: Bambuk & Buré goldfields -> Niani -> Djenné -> Timbuktu -> Walata -> Sijilmasa (Morocco)
  const routeWestGold = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-8.2, 0.62, 2.2), // Buré / Bambuk gold region
    new THREE.Vector3(-4.2, 0.62, 0.9), // Djenné
    new THREE.Vector3(-2.6, 0.62, -0.6), // Timbuktu
    new THREE.Vector3(-4.4, 0.62, -2.0), // Walata
    new THREE.Vector3(-3.8, 0.62, -5.8), // Sijilmasa
  ]);
  // Route 2: Timbuktu -> Gao -> Tuwat Oasis -> Cairo (1324 Hajj & Mediterranean gold/scholar route)
  const routeEastHajj = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-2.6, 0.62, -0.6), // Timbuktu
    new THREE.Vector3(0.4, 0.62, -0.3), // Gao
    new THREE.Vector3(2.8, 0.62, -3.8), // Central Saharan Oasis
    new THREE.Vector3(10.6, 0.62, -5.4), // Cairo
  ]);
  // Route 3: Taghaza Saharan Salt Mines -> southward to Timbuktu & Djenné
  const routeSaltSouth = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-3.4, 0.64, -3.9), // Taghaza Salt
    new THREE.Vector3(-2.6, 0.64, -0.6), // Timbuktu
    new THREE.Vector3(-4.2, 0.64, 0.9), // Djenné
    new THREE.Vector3(-6.4, 0.64, 1.9), // Upper Niger / Niani
  ]);

  goldRoutesGroup.add(
    new THREE.Mesh(track(new THREE.TubeGeometry(routeWestGold, 64, 0.085, 8, false)), goldMat),
    new THREE.Mesh(track(new THREE.TubeGeometry(routeEastHajj, 64, 0.085, 8, false)), goldMat),
  );
  saltRoutesGroup.add(
    new THREE.Mesh(track(new THREE.TubeGeometry(routeSaltSouth, 48, 0.075, 8, false)), saltRouteMat),
  );
  group.add(goldRoutesGroup, saltRoutesGroup);

  // Moving Animated Caravan Beacons along the Routes
  const caravanBeacons: Array<{ mesh: THREE.Mesh; curve: THREE.CatmullRomCurve3; offset: number; speed: number }> = [];
  const beaconSpecs: Array<[THREE.CatmullRomCurve3, number, number, number]> = [
    [routeWestGold, 0.0, 0.07, 0xffd666],
    [routeWestGold, 0.5, 0.07, 0xffd666],
    [routeEastHajj, 0.15, 0.06, 0xffd666],
    [routeSaltSouth, 0.0, 0.08, 0xd8f0ff],
    [routeSaltSouth, 0.5, 0.08, 0xd8f0ff],
  ];
  for (const [curve, offset, speed, col] of beaconSpecs) {
    const mesh = new THREE.Mesh(
      track(new THREE.SphereGeometry(0.22, 12, 10)),
      track(new THREE.MeshStandardMaterial({ color: col, emissive: new THREE.Color(col), emissiveIntensity: 0.9 })),
    );
    group.add(mesh);
    caravanBeacons.push({ mesh, curve, offset, speed });
  }

  // City Pins & Crisp Non-Overlapping 3D Cartographic Labels
  const pinMat = track(new THREE.MeshStandardMaterial({ color: 0xffdf88, emissive: new THREE.Color(0xdca438), emissiveIntensity: 0.8 }));
  const labelsGroup = new THREE.Group();
  const citySpecs: Array<[string, string, number, number, string]> = [
    ['NIANI / MANDEN', 'UPPER NIGER HEARTLAND', -6.8, 2.35, '#e8c46c'],
    ['BAMBUK & BURÉ', 'GOLD PRODUCTION REGIONS', -9.4, 3.85, '#f4c852'],
    ['DJENNÉ', 'COMMERCIAL & EARTHEN HUB', -4.8, 1.35, '#e8c46c'],
    ['TIMBUKTU', 'SCHOLARSHIP & TRADE', -2.4, -0.75, '#f4d88a'],
    ['TAGHAZA', 'SAHARAN SALT MINES', -3.6, -4.15, '#9ed6f4'],
    ['GAO', 'EASTERN NIGER CENTRE', 1.2, 0.15, '#e4986a'],
    ['SIJILMASA', 'NORTH AFRICAN GATEWAY', -3.8, -6.35, '#d8ccb2'],
    ['CAIRO', '1324 HAJJ ROUTE', 10.4, -5.6, '#d8ccb2'],
  ];
  for (const [title, sub, cx, cz, accent] of citySpecs) {
    const pin = new THREE.Mesh(track(new THREE.SphereGeometry(0.18, 10, 8)), pinMat);
    pin.position.set(cx, 0.65, cz);
    group.add(pin);
    const sp = createMaliLabelSprite(track, title, sub, accent);
    sp.position.set(cx, 1.85, cz - 0.15);
    sp.scale.set(3.45, 0.88, 1);
    labelsGroup.add(sp);
  }
  group.add(labelsGroup);

  const songhaiLabel = createMaliLabelSprite(track, 'RISING SONGHAI INFLUENCE', '15TH–16TH CENTURY · CENTRED ON GAO', '#e88260');
  songhaiLabel.position.set(3.4, 2.55, -1.8);
  songhaiLabel.scale.set(4.6, 1.15, 1);
  songhaiLabel.visible = false;
  group.add(songhaiLabel);

  const maliCoreLabel = createMaliLabelSprite(track, 'MALI HEARTLAND', 'ENDURING MANDEN POLITICAL CORE', '#e8c46c');
  maliCoreLabel.position.set(-8.2, 2.55, -1.5);
  maliCoreLabel.scale.set(4.0, 1.0, 1);
  maliCoreLabel.visible = false;
  group.add(maliCoreLabel);

  return {
    group,
    maliExpansionAura,
    songhaiExpansionAura,
    goldRoutesGroup,
    saltRoutesGroup,
    caravanBeacons,
    labelsGroup,
    songhaiLabel,
    maliCoreLabel,
  };
}

// ============================================================================
// MASTER GOLDEN EMPIRE OF MALI WORLD BUNDLE
// ============================================================================

export interface GoldenMaliWorldBundle {
  root: THREE.Group;
  skyDome: THREE.Mesh;
  skyMat: THREE.ShaderMaterial;
  metropolis: MetropolisStageRig;
  sahara: SaharaCaravanStageRig;
  goldWorkshop: GoldTradeWorkshopRig;
  timbuktu: TimbuktuScholarStageRig;
  historicalMap: MaliHistoricalMapRig;
}

export function buildGoldenMaliWorld(track: TrackFn): GoldenMaliWorldBundle {
  const root = new THREE.Group();

  // Shared PBR Sudano-Sahelian Earthen & Timber Materials
  const bancoTex = createBancoPlasterTextures(track);
  const bancoMat = track(
    new THREE.MeshStandardMaterial({
      map: bancoTex.map,
      bumpMap: bancoTex.bumpMap,
      bumpScale: 0.14,
      color: 0xd4a87c,
      roughness: 0.88,
      metalness: 0.03,
    }),
  );
  const bancoLightMat = track(
    new THREE.MeshStandardMaterial({
      map: bancoTex.map,
      bumpMap: bancoTex.bumpMap,
      bumpScale: 0.12,
      color: 0xe2bc92,
      roughness: 0.86,
      metalness: 0.03,
    }),
  );
  const timberMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x5c3e26,
      roughness: 0.86,
      metalness: 0.04,
    }),
  );
  const waterBump = createWaterNormalBump(track);

  // Atmospheric Sahelian / Saharan Gradient Sky Dome (toggled off in interior/map stages to prevent bleed!)
  const skyGeo = track(new THREE.SphereGeometry(210, 32, 20));
  const skyMat = track(
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        uTopColor: { value: new THREE.Color(0x285b8a) },
        uHorizonColor: { value: new THREE.Color(0xe6be8a) },
        uBottomColor: { value: new THREE.Color(0xa67c52) },
      },
      vertexShader: `
        varying vec3 vWorldPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 uTopColor;
        uniform vec3 uHorizonColor;
        uniform vec3 uBottomColor;
        varying vec3 vWorldPos;
        void main() {
          float h = normalize(vWorldPos).y;
          vec3 col = h >= 0.0
            ? mix(uHorizonColor, uTopColor, pow(clamp(h, 0.0, 1.0), 0.54))
            : mix(uHorizonColor, uBottomColor, pow(clamp(-h * 3.2, 0.0, 1.0), 0.72));
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    }),
  );
  const skyDome = new THREE.Mesh(skyGeo, skyMat);
  root.add(skyDome);

  // Build All 5 Spatially Separated Dedicated 3D Stages
  const metropolis = buildMetropolisStage(track, bancoMat, bancoLightMat, timberMat, waterBump);
  metropolis.group.position.set(0, 0, 0);

  const sahara = buildSaharaCaravanStage(track, bancoMat, bancoLightMat, timberMat);
  sahara.group.position.set(0, -28, 0);

  const goldWorkshop = buildGoldTradeWorkshopStage(track, bancoMat, bancoLightMat, timberMat);
  goldWorkshop.group.position.set(0, -56, 0);

  const timbuktu = buildTimbuktuScholarStage(track, bancoMat, bancoLightMat, timberMat);
  timbuktu.group.position.set(0, -84, 0);

  const historicalMap = buildHistoricalMapStage(track);
  historicalMap.group.position.set(0, -112, 0);

  root.add(metropolis.group, sahara.group, goldWorkshop.group, timbuktu.group, historicalMap.group);

  return { root, skyDome, skyMat, metropolis, sahara, goldWorkshop, timbuktu, historicalMap };
}
