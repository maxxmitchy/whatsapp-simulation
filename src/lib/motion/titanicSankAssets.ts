import * as THREE from 'three';

type TrackFn = <T extends { dispose: () => void }>(res: T) => T;

function seededRandom(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function makeCanvasTexture(
  track: TrackFn,
  w: number,
  h: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  repeatX = 1,
  repeatY = 1,
  isSRGB = true,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) draw(ctx, w, h);
  const tex = track(new THREE.CanvasTexture(canvas));
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  if (isSRGB) tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createTitanicLabelSprite(
  track: TrackFn,
  text: string,
  subtext?: string,
  accentHex = '#d9b56c',
): THREE.Sprite {
  const canvas = document.createElement('canvas');
  canvas.width = 640;
  canvas.height = subtext ? 128 : 86;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = 'rgba(7, 13, 22, 0.86)';
    ctx.strokeStyle = accentHex;
    ctx.lineWidth = 3;
    const r = 12;
    const x = 10;
    const y = 10;
    const w = canvas.width - 20;
    const h = canvas.height - 20;
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#f4f0e6';
    const titlePx = text.length > 26 ? 22 : 26;
    ctx.font = `700 ${titlePx}px Inter, "Helvetica Neue", Arial, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, canvas.width / 2, subtext ? 46 : canvas.height / 2 + 2);

    if (subtext) {
      ctx.fillStyle = accentHex;
      const subPx = subtext.length > 34 ? 16 : 18;
      ctx.font = `600 ${subPx}px Inter, "Helvetica Neue", Arial, sans-serif`;
      ctx.fillText(subtext, canvas.width / 2, 84);
    }
  }
  const tex = track(new THREE.CanvasTexture(canvas));
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = track(
    new THREE.SpriteMaterial({
      map: tex,
      transparent: true,
      depthWrite: false,
      depthTest: false,
    }),
  );
  const sprite = new THREE.Sprite(mat);
  sprite.renderOrder = 25;
  return sprite;
}

// ============================================================================
// PROCEDURAL MARITIME MATERIALS & TEXTURES
// ============================================================================

function createHullSideTexture(track: TrackFn): THREE.CanvasTexture {
  return makeCanvasTexture(
    track,
    1024,
    256,
    (ctx, w, h) => {
      // Sunlit marine riveted black-charcoal steel plating (calibrated so details read in daylight & night)
      const grad = ctx.createLinearGradient(0, 0, 0, h * 0.68);
      grad.addColorStop(0, '#2a333f');
      grad.addColorStop(0.5, '#202731');
      grad.addColorStop(1, '#181e26');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h * 0.68);

      // Horizontal & vertical riveted steel strake plates
      ctx.strokeStyle = 'rgba(210, 224, 240, 0.08)';
      ctx.lineWidth = 1;
      for (let y = 14; y < h * 0.68; y += 16) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }
      for (let x = 0; x < w; x += 28) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h * 0.68);
        ctx.stroke();
      }

      // Crisp White Star Line gilt-gold sheer stripe near gunwale
      ctx.fillStyle = '#e0b75e';
      ctx.fillRect(0, 10, w, 5);

      // Crisp warm lit Edwardian brass porthole rows (D, E, F decks)
      const rows = [34, 62, 92, 120];
      const rng = seededRandom(1912);
      for (let r = 0; r < rows.length; r++) {
        const py = rows[r];
        const spacing = r === 0 ? 15 : 18;
        for (let x = 40; x < w - 40; x += spacing) {
          if (rng() < 0.12) continue;
          const lit = rng() > 0.14;
          ctx.fillStyle = lit ? '#ffe6a8' : '#3d4a5c';
          ctx.beginPath();
          ctx.arc(x, py, r === 0 ? 3.5 : 3.0, 0, Math.PI * 2);
          ctx.fill();
          if (lit) {
            ctx.fillStyle = 'rgba(255, 228, 152, 0.36)';
            ctx.beginPath();
            ctx.arc(x, py, 5.8, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }

      // White waterline demarcation strip + rich oxblood anti-fouling red lower hull
      ctx.fillStyle = '#cdc7ba';
      ctx.fillRect(0, h * 0.67, w, 5);
      const redGrad = ctx.createLinearGradient(0, h * 0.69, 0, h);
      redGrad.addColorStop(0, '#7e2621');
      redGrad.addColorStop(1, '#521512');
      ctx.fillStyle = redGrad;
      ctx.fillRect(0, h * 0.69, w, h * 0.31);
    },
    1,
    1,
    true,
  );
}

function createSuperstructureTexture(track: TrackFn): THREE.CanvasTexture {
  return makeCanvasTexture(
    track,
    1024,
    256,
    (ctx, w, h) => {
      // Warm painted marine ivory (calibrated below 0xd8 to prevent highlight clipping)
      ctx.fillStyle = '#d3cec2';
      ctx.fillRect(0, 0, w, h);

      // Subtle paneling lines & shadow cornices between decks
      ctx.fillStyle = 'rgba(42, 46, 54, 0.18)';
      ctx.fillRect(0, 0, w, 10);
      ctx.fillRect(0, h * 0.5, w, 8);
      ctx.fillRect(0, h - 10, w, 10);

      // Warm lit Promenade / Saloon windows with mullions
      const rng = seededRandom(4141912);
      for (const rowY of [34, 154]) {
        for (let x = 20; x < w - 20; x += 22) {
          const lit = rng() > 0.12;
          ctx.fillStyle = '#2d3138';
          ctx.fillRect(x - 1, rowY - 1, 13, 56);
          ctx.fillStyle = lit ? '#f8da96' : '#4a5564';
          ctx.fillRect(x + 1, rowY + 2, 9, 50);
          ctx.fillStyle = '#c8c3b8';
          ctx.fillRect(x + 1, rowY + 25, 9, 2);
        }
      }
    },
    1,
    1,
    true,
  );
}

function createTeakDeckTexture(track: TrackFn): THREE.CanvasTexture {
  return makeCanvasTexture(
    track,
    512,
    512,
    (ctx, w, h) => {
      ctx.fillStyle = '#a88358';
      ctx.fillRect(0, 0, w, h);
      const rng = seededRandom(882);
      for (let y = 0; y < h; y += 12) {
        const shade = Math.floor((rng() - 0.5) * 18);
        ctx.fillStyle = `rgb(${168 + shade}, ${131 + shade}, ${88 + shade})`;
        ctx.fillRect(0, y, w, 10);
        ctx.fillStyle = '#5c442c';
        ctx.fillRect(0, y + 10, w, 2);
      }
    },
    4,
    2,
    true,
  );
}

function createOakPanelTexture(track: TrackFn): THREE.CanvasTexture {
  return makeCanvasTexture(
    track,
    512,
    512,
    (ctx, w, h) => {
      // Authentic warm honey-amber English Oak (never muddy black-red!)
      ctx.fillStyle = '#9e6b3c';
      ctx.fillRect(0, 0, w, h);
      for (let x = 0; x < w; x += 64) {
        ctx.fillStyle = '#b47f4c';
        ctx.fillRect(x + 10, 18, 44, h - 36);
        ctx.strokeStyle = '#5c391c';
        ctx.lineWidth = 4;
        ctx.strokeRect(x + 6, 12, 52, h - 24);
        ctx.strokeStyle = '#cfa06c';
        ctx.lineWidth = 2;
        ctx.strokeRect(x + 14, 24, 36, h - 48);
      }
    },
    2,
    1,
    true,
  );
}

function createOceanBumpTexture(track: TrackFn): THREE.CanvasTexture {
  return makeCanvasTexture(
    track,
    512,
    512,
    (ctx, w, h) => {
      ctx.fillStyle = '#808080';
      ctx.fillRect(0, 0, w, h);
      const rng = seededRandom(7741);
      for (let i = 0; i < 650; i++) {
        const x = rng() * w;
        const y = rng() * h;
        const rx = 14 + rng() * 44;
        const ry = 3 + rng() * 8;
        const g = ctx.createRadialGradient(x, y, 1, x, y, rx);
        const bright = rng() > 0.5 ? 215 : 45;
        g.addColorStop(0, `rgba(${bright},${bright},${bright},0.22)`);
        g.addColorStop(1, 'rgba(128,128,128,0)');
        ctx.save();
        ctx.translate(x, y);
        ctx.scale(1, ry / rx);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(0, 0, rx, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    },
    24,
    24,
    false,
  );
}

function createFeatheredFoamTexture(track: TrackFn): THREE.CanvasTexture {
  return makeCanvasTexture(
    track,
    256,
    512,
    (ctx, w, h) => {
      ctx.clearRect(0, 0, w, h);
      // Soft frothy wake streak fading cleanly to 0 alpha on all edges
      const g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0.0, 'rgba(232,244,250,0.0)');
      g.addColorStop(0.14, 'rgba(232,244,250,0.72)');
      g.addColorStop(0.55, 'rgba(210,232,244,0.34)');
      g.addColorStop(1.0, 'rgba(190,220,238,0.0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(w * 0.5, h * 0.45, w * 0.34, h * 0.44, 0, 0, Math.PI * 2);
      ctx.fill();

      // Frothy ocean seafoam bubbles along streak
      const rng = seededRandom(5512);
      for (let i = 0; i < 180; i++) {
        const py = h * 0.08 + rng() * h * 0.82;
        const spread = (1 - Math.abs(py / h - 0.35)) * w * 0.32;
        const px = w * 0.5 + (rng() - 0.5) * spread * 2;
        const rad = 2 + rng() * 9;
        const a = (1 - py / h) * (0.14 + rng() * 0.28);
        ctx.fillStyle = `rgba(242, 248, 252, ${a.toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(px, py, rad, 0, Math.PI * 2);
        ctx.fill();
      }
    },
    1,
    1,
    true,
  );
}

function createSoftSmokeTexture(track: TrackFn): THREE.CanvasTexture {
  return makeCanvasTexture(
    track,
    128,
    128,
    (ctx, w, h) => {
      ctx.clearRect(0, 0, w, h);
      const g = ctx.createRadialGradient(w * 0.5, h * 0.5, 4, w * 0.5, h * 0.5, w * 0.48);
      g.addColorStop(0.0, 'rgba(92, 98, 108, 0.52)');
      g.addColorStop(0.45, 'rgba(84, 90, 100, 0.26)');
      g.addColorStop(0.8, 'rgba(78, 84, 94, 0.07)');
      g.addColorStop(1.0, 'rgba(78, 84, 94, 0.0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    },
    1,
    1,
    true,
  );
}

function createCheckerFloorTexture(track: TrackFn): THREE.CanvasTexture {
  return makeCanvasTexture(
    track,
    512,
    512,
    (ctx, w, h) => {
      const tile = 32;
      for (let y = 0; y < h; y += tile) {
        for (let x = 0; x < w; x += tile) {
          const even = ((x / tile + y / tile) & 1) === 0;
          ctx.fillStyle = even ? '#c7beac' : '#2a2a2d';
          ctx.fillRect(x, y, tile, tile);
        }
      }
      ctx.strokeStyle = 'rgba(182, 138, 66, 0.4)';
      ctx.lineWidth = 2;
      ctx.strokeRect(4, 4, w - 8, h - 8);
    },
    3,
    3,
    true,
  );
}

function createRusticleTexture(track: TrackFn): THREE.CanvasTexture {
  return makeCanvasTexture(
    track,
    512,
    512,
    (ctx, w, h) => {
      ctx.fillStyle = '#2b2421';
      ctx.fillRect(0, 0, w, h);
      const rng = seededRandom(3800);
      // Horizontal steel plate corrosion + vertical rusticle drips
      for (let i = 0; i < 420; i++) {
        const x = rng() * w;
        const y = rng() * h;
        const rw = 2 + rng() * 9;
        const rh = 18 + rng() * 95;
        const r = 95 + Math.floor(rng() * 75);
        const g = 46 + Math.floor(rng() * 38);
        const b = 24 + Math.floor(rng() * 20);
        ctx.fillStyle = `rgba(${r},${g},${b},${0.25 + rng() * 0.48})`;
        ctx.fillRect(x, y, rw, rh);
      }
      // Subtle seabed silt dust streaks
      for (let i = 0; i < 160; i++) {
        ctx.fillStyle = `rgba(116, 126, 134, ${0.08 + rng() * 0.14})`;
        ctx.fillRect(rng() * w, rng() * h, 14 + rng() * 44, 4 + rng() * 10);
      }
    },
    2,
    2,
    true,
  );
}

// ============================================================================
// SCULPTED NAVAL HULL GEOMETRY (LOFTED BOW & STERN SECTIONS)
// ============================================================================

/**
 * Generates a historically tapered Olympic-class hull mesh between zMin and zMax
 * (ship runs along Z axis: +Z = Bow at +13.45, -Z = Stern at -13.45; length = 26.9 units).
 */
function buildHullSectionGeometry(
  track: TrackFn,
  zStart: number,
  zEnd: number,
  segmentsZ = 28,
): THREE.BufferGeometry {
  const halfLen = 13.45;
  const maxHalfBeam = 1.41; // 28.2 m beam -> 2.82 units
  const yBottom = -1.05;
  const yTopBase = 1.28;

  // Profile cross-section stations from bottom keel -> bilge -> sheer -> deck centerline (both sides)
  const profileCount = 9; // 0..8 around starboard->keel->port->deck
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const evalBeamFactor = (z: number): number => {
    const u = z / halfLen; // -1 (stern) .. +1 (bow)
    if (u >= 0) {
      // Sharp graceful bow taper (full midship until u=0.38, fine stem at u=1)
      if (u < 0.38) return 1.0;
      const t = (u - 0.38) / 0.62;
      return Math.max(0.015, Math.pow(1 - t, 0.72) * (1 - 0.12 * t));
    } else {
      // Elegant counter stern taper
      const ua = -u;
      if (ua < 0.44) return 1.0;
      const t = (ua - 0.44) / 0.56;
      return Math.max(0.06, Math.pow(1 - t * 0.94, 0.65));
    }
  };

  const evalSheerY = (z: number): number => {
    const u = z / halfLen;
    // Slight classic Olympic-class upward sheer toward bow (+0.42) and stern (+0.26)
    const bowLift = u > 0.35 ? Math.pow((u - 0.35) / 0.65, 1.8) * 0.42 : 0;
    const sternLift = u < -0.4 ? Math.pow((-u - 0.4) / 0.6, 1.8) * 0.24 : 0;
    // Raised forecastle step (u > 0.66) and poop step (u < -0.76)
    const fcastle = u > 0.66 ? 0.28 : 0;
    const poop = u < -0.76 ? 0.2 : 0;
    return yTopBase + bowLift + sternLift + fcastle + poop;
  };

  const evalKeelY = (z: number): number => {
    const u = z / halfLen;
    // Counter stern overhang rises out of water at very aft tip
    if (u < -0.86) {
      const t = (-u - 0.86) / 0.14;
      return yBottom + t * 1.32;
    }
    return yBottom;
  };

  // Ring profile points (normalized xSign * widthMult, yNorm)
  // Ordered around hull: deck-stbd -> sheer-stbd -> mid-stbd -> bilge-stbd -> keel -> bilge-port -> mid-port -> sheer-port -> deck-port
  const ringSpec: Array<[number, number, number]> = [
    [0.0, 1.0, 0.0], // deck center stbd seam
    [0.98, 1.0, 0.04], // sheer stbd
    [1.0, 0.46, 0.42], // waterline stbd
    [0.86, 0.1, 0.78], // bilge stbd
    [0.0, 0.0, 1.0], // keel center
    [-0.86, 0.1, 0.78], // bilge port
    [-1.0, 0.46, 0.42], // waterline port
    [-0.98, 1.0, 0.04], // sheer port
    [0.0, 1.0, 0.0], // deck center port seam
  ];

  for (let i = 0; i <= segmentsZ; i++) {
    const f = i / segmentsZ;
    const z = zStart + (zEnd - zStart) * f;
    const bf = evalBeamFactor(z);
    const yTop = evalSheerY(z);
    const yBot = evalKeelY(z);
    const uCoord = (z + halfLen) / (2 * halfLen);

    for (let j = 0; j < profileCount; j++) {
      const [xm, ym, vCoord] = ringSpec[j];
      const x = xm * maxHalfBeam * bf;
      const y = yBot + (yTop - yBot) * ym;
      positions.push(x, y, z);
      uvs.push(uCoord, 1 - vCoord);
    }
  }

  for (let i = 0; i < segmentsZ; i++) {
    for (let j = 0; j < profileCount - 1; j++) {
      const a = i * profileCount + j;
      const b = (i + 1) * profileCount + j;
      const c = (i + 1) * profileCount + (j + 1);
      const d = i * profileCount + (j + 1);
      // Outward-facing CCW winding so hull normals face cleanly into sunlight!
      indices.push(a, b, d, b, c, d);
    }
  }

  // Cap front & back bulkheads so fractured bow/stern sections look solid internally
  const addEndCap = (ringStartIdx: number, flip: boolean) => {
    const centerIdx = positions.length / 3;
    const zVal = positions[ringStartIdx * 3 + 2];
    const yTop = evalSheerY(zVal);
    const yBot = evalKeelY(zVal);
    positions.push(0, (yTop + yBot) * 0.5, zVal);
    uvs.push(0.5, 0.5);
    for (let j = 0; j < profileCount - 1; j++) {
      const p1 = ringStartIdx + j;
      const p2 = ringStartIdx + j + 1;
      if (flip) indices.push(centerIdx, p1, p2);
      else indices.push(centerIdx, p2, p1);
    }
  };
  addEndCap(0, false);
  addEndCap(segmentsZ * profileCount, true);

  const geo = track(new THREE.BufferGeometry());
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

// ============================================================================
// HUMAN CHARACTER BUILDER (PERIOD EDWARDIAN SILHOUETTES & UNIFORMS)
// ============================================================================

function buildEdwardianPerson(
  track: TrackFn,
  coatColor: number,
  skirtOrTrouserColor: number,
  isDress: boolean,
  hatStyle: 'none' | 'cap' | 'bowler' | 'edwardian-hat',
  scale = 1,
): THREE.Group {
  const g = new THREE.Group();
  const skinMat = track(new THREE.MeshStandardMaterial({ color: 0xcfa486, roughness: 0.72 }));
  const coatMat = track(new THREE.MeshStandardMaterial({ color: coatColor, roughness: 0.78 }));
  const lowerMat = track(new THREE.MeshStandardMaterial({ color: skirtOrTrouserColor, roughness: 0.8 }));
  const hairMat = track(new THREE.MeshStandardMaterial({ color: 0x2c211a, roughness: 0.85 }));

  // Lower body (Edwardian flared gown or tailored trousers)
  if (isDress) {
    const skirt = new THREE.Mesh(track(new THREE.CylinderGeometry(0.11, 0.28, 0.94, 14)), lowerMat);
    skirt.position.y = 0.47;
    skirt.castShadow = true;
    g.add(skirt);
    // Ivory Edwardian waist sash / lace collar detail
    const collar = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.115, 0.135, 0.12, 12)),
      track(new THREE.MeshStandardMaterial({ color: 0xe6dfd2, roughness: 0.7 })),
    );
    collar.position.y = 1.35;
    g.add(collar);
  } else {
    const legGeo = track(new THREE.CylinderGeometry(0.068, 0.056, 0.88, 10));
    const lLeg = new THREE.Mesh(legGeo, lowerMat);
    lLeg.position.set(-0.082, 0.44, 0);
    const rLeg = new THREE.Mesh(legGeo, lowerMat);
    rLeg.position.set(0.082, 0.44, 0);
    g.add(lLeg, rLeg);
    // Crisp white shirtfront/lapel
    const shirt = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.1, 0.28, 0.06)),
      track(new THREE.MeshStandardMaterial({ color: 0xe8e2d8, roughness: 0.65 })),
    );
    shirt.position.set(0, 1.24, 0.12);
    g.add(shirt);
  }

  // Sculpted Torso, Rounded Shoulders & Tapered Neck
  const torso = new THREE.Mesh(
    track(new THREE.CylinderGeometry(isDress ? 0.13 : 0.17, isDress ? 0.1 : 0.14, 0.54, 12)),
    coatMat,
  );
  torso.position.y = 1.15;
  torso.castShadow = true;
  const shoulders = new THREE.Mesh(track(new THREE.SphereGeometry(isDress ? 0.14 : 0.18, 12, 8)), coatMat);
  shoulders.scale.set(1.25, 0.52, 0.72);
  shoulders.position.y = 1.37;
  const neck = new THREE.Mesh(track(new THREE.CylinderGeometry(0.045, 0.052, 0.12, 8)), skinMat);
  neck.position.y = 1.46;
  g.add(torso, shoulders, neck);

  // Naturally posed sleeves & hands
  const armGeo = track(new THREE.CapsuleGeometry(0.038, 0.38, 6, 8));
  const lArm = new THREE.Mesh(armGeo, coatMat);
  lArm.position.set(-0.2, 1.12, 0.03);
  lArm.rotation.set(-0.14, 0, 0.16);
  const rArm = new THREE.Mesh(armGeo, coatMat);
  rArm.position.set(0.2, 1.12, 0.03);
  rArm.rotation.set(-0.14, 0, -0.16);
  g.add(lArm, rArm);

  // Head & Hair
  const head = new THREE.Mesh(track(new THREE.SphereGeometry(0.112, 14, 12)), skinMat);
  head.scale.set(0.92, 1.08, 0.96);
  head.position.y = 1.58;
  g.add(head);

  const hair = new THREE.Mesh(track(new THREE.SphereGeometry(0.118, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.62)), hairMat);
  hair.scale.set(0.94, 1.06, 1.0);
  hair.position.set(0, 1.6, -0.015);
  g.add(hair);

  if (hatStyle === 'bowler') {
    const hatMat = track(new THREE.MeshStandardMaterial({ color: 0x1a1a1d, roughness: 0.7 }));
    const brim = new THREE.Mesh(track(new THREE.CylinderGeometry(0.17, 0.17, 0.02, 12)), hatMat);
    brim.position.y = 1.65;
    const crown = new THREE.Mesh(track(new THREE.SphereGeometry(0.115, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.5)), hatMat);
    crown.position.y = 1.66;
    g.add(brim, crown);
  } else if (hatStyle === 'cap') {
    const capMat = track(new THREE.MeshStandardMaterial({ color: 0x162235, roughness: 0.65 }));
    const cap = new THREE.Mesh(track(new THREE.CylinderGeometry(0.12, 0.11, 0.06, 10)), capMat);
    cap.position.y = 1.66;
    const visor = new THREE.Mesh(track(new THREE.BoxGeometry(0.14, 0.015, 0.12)), capMat);
    visor.position.set(0, 1.64, 0.1);
    g.add(cap, visor);
  } else if (hatStyle === 'edwardian-hat') {
    const hatMat = track(new THREE.MeshStandardMaterial({ color: 0xd8cdb8, roughness: 0.75 }));
    const brim = new THREE.Mesh(track(new THREE.CylinderGeometry(0.24, 0.24, 0.02, 14)), hatMat);
    brim.position.y = 1.67;
    brim.rotation.x = -0.08;
    const crown = new THREE.Mesh(track(new THREE.CylinderGeometry(0.12, 0.14, 0.09, 12)), hatMat);
    crown.position.y = 1.71;
    g.add(brim, crown);
  }

  g.scale.setScalar(scale);
  return g;
}

// ============================================================================
// LIFEBOAT BUILDER (HISTORICAL CLINKER-BUILT WHITE STAR LIFEBOAT)
// ============================================================================

function buildLifeboat(track: TrackFn, withOarsmen = false): THREE.Group {
  const g = new THREE.Group();
  const hullMat = track(new THREE.MeshStandardMaterial({ color: 0xd0cbc0, roughness: 0.68 }));
  const gunwaleMat = track(new THREE.MeshStandardMaterial({ color: 0x6b4728, roughness: 0.74 }));
  const darkMat = track(new THREE.MeshStandardMaterial({ color: 0x1e2632, roughness: 0.8 }));

  // Tapered double-ended lifeboat hull (9.1 m -> ~0.92 units long)
  const hull = new THREE.Mesh(track(new THREE.SphereGeometry(0.46, 14, 8, 0, Math.PI * 2, Math.PI * 0.5, Math.PI * 0.5)), hullMat);
  hull.scale.set(0.38, 0.45, 1.0);
  hull.position.y = 0.14;
  g.add(hull);

  // Thwarts / benches + mahogany gunwale rim
  const rim = new THREE.Mesh(track(new THREE.TorusGeometry(0.34, 0.022, 6, 18)), gunwaleMat);
  rim.rotation.x = Math.PI / 2;
  rim.scale.set(0.5, 1.25, 1);
  rim.position.y = 0.14;
  g.add(rim);

  if (withOarsmen) {
    for (let i = -2; i <= 2; i++) {
      const fig = new THREE.Mesh(track(new THREE.CapsuleGeometry(0.045, 0.1, 4, 6)), darkMat);
      fig.position.set(i % 2 === 0 ? -0.04 : 0.04, 0.21, i * 0.14);
      g.add(fig);
    }
    const lantern = new THREE.Mesh(
      track(new THREE.SphereGeometry(0.032, 8, 8)),
      track(new THREE.MeshBasicMaterial({ color: 0xffd584 })),
    );
    lantern.position.set(0, 0.28, 0.36);
    g.add(lantern);
  }
  return g;
}

// ============================================================================
// MASTER RMS TITANIC ASSEMBLY
// ============================================================================

export interface TitanicShipRig {
  root: THREE.Group;
  bowSection: THREE.Group;
  sternSection: THREE.Group;
  propellers: THREE.Object3D[];
  smokePuffs: THREE.InstancedMesh;
  smokeBaseData: Array<{ funnelIdx: number; phase: number; spreadX: number; spreadY: number }>;
  bowWaveGroup: THREE.Group;
  wakeMesh: THREE.Mesh;
  deckGlowMat: THREE.MeshStandardMaterial;
  portholeLightBoost: THREE.PointLight[];
  loweringBoats: Array<{ boat: THREE.Group; baseY: number; side: number; z: number }>;
  funnelCasingMeshes: THREE.Mesh[];
}

function buildMasterTitanic(track: TrackFn): TitanicShipRig {
  const root = new THREE.Group();
  const bowSection = new THREE.Group();
  const sternSection = new THREE.Group();
  // Pivot both sections cleanly around the historical breakup seam (z = -2.2, between Funnels 3 & 4)
  const BREAK_Z = -2.2;
  bowSection.position.set(0, 0, BREAK_Z);
  sternSection.position.set(0, 0, BREAK_Z);
  root.add(bowSection, sternSection);

  // Inner containers shifted back by -BREAK_Z so local coordinates match ship centerline (-13.45 .. +13.45)
  const bowInner = new THREE.Group();
  bowInner.position.set(0, 0, -BREAK_Z);
  bowSection.add(bowInner);

  const sternInner = new THREE.Group();
  sternInner.position.set(0, 0, -BREAK_Z);
  sternSection.add(sternInner);

  const hullTex = createHullSideTexture(track);
  const superTex = createSuperstructureTexture(track);
  const teakTex = createTeakDeckTexture(track);

  const hullMat = track(
    new THREE.MeshStandardMaterial({
      map: hullTex,
      roughness: 0.56,
      metalness: 0.34,
      emissive: new THREE.Color(0x281f12),
      emissiveMap: hullTex,
      emissiveIntensity: 0.24,
    }),
  );
  const superMat = track(
    new THREE.MeshStandardMaterial({
      map: superTex,
      roughness: 0.52,
      metalness: 0.08,
      emissive: new THREE.Color(0x3a2c16),
      emissiveMap: superTex,
      emissiveIntensity: 0.16,
    }),
  );
  const whitePaintMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xd0cbc0,
      roughness: 0.55,
      metalness: 0.08,
    }),
  );
  const teakMat = track(
    new THREE.MeshStandardMaterial({
      map: teakTex,
      roughness: 0.72,
      metalness: 0.04,
    }),
  );
  const darkSteelMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x161b22,
      roughness: 0.48,
      metalness: 0.52,
    }),
  );
  const funnelBuffMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xc58e42,
      roughness: 0.5,
      metalness: 0.18,
    }),
  );
  const mastBuffMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xb88648,
      roughness: 0.56,
      metalness: 0.12,
    }),
  );
  const bronzeMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xdca854,
      roughness: 0.26,
      metalness: 0.72,
    }),
  );
  const deckGlowMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffe4a8,
      emissive: new THREE.Color(0xffca6b),
      emissiveIntensity: 1.15,
      roughness: 0.3,
    }),
  );

  // 1. Sculpted Bow Hull (z: -2.2 -> +13.45) & Stern Hull (z: -13.45 -> -2.2)
  const bowHullMesh = new THREE.Mesh(buildHullSectionGeometry(track, BREAK_Z, 13.45, 28), hullMat);
  bowHullMesh.castShadow = true;
  bowHullMesh.receiveShadow = true;
  bowInner.add(bowHullMesh);

  const sternHullMesh = new THREE.Mesh(buildHullSectionGeometry(track, -13.45, BREAK_Z, 24), hullMat);
  sternHullMesh.castShadow = true;
  sternHullMesh.receiveShadow = true;
  sternInner.add(sternHullMesh);

  // Helper to attach parts automatically to bowInner (z >= BREAK_Z) or sternInner (z < BREAK_Z)
  const attachByZ = (obj: THREE.Object3D, zRef: number) => {
    if (zRef >= BREAK_Z) bowInner.add(obj);
    else sternInner.add(obj);
  };

  // 2. Superstructure Tiers (split cleanly at BREAK_Z)
  // Forward Superstructure block (z: -2.2 .. +7.0)
  const fwdSuperLen = 7.0 - BREAK_Z;
  const fwdSuperCenter = (7.0 + BREAK_Z) * 0.5;
  const fwdBDeck = new THREE.Mesh(track(new THREE.BoxGeometry(2.68, 0.44, fwdSuperLen)), superMat);
  fwdBDeck.position.set(0, 1.5, fwdSuperCenter);
  fwdBDeck.castShadow = true;
  bowInner.add(fwdBDeck);

  const fwdADeck = new THREE.Mesh(track(new THREE.BoxGeometry(2.54, 0.46, fwdSuperLen)), superMat);
  fwdADeck.position.set(0, 1.92, fwdSuperCenter);
  fwdADeck.castShadow = true;
  bowInner.add(fwdADeck);

  const fwdBoatDeck = new THREE.Mesh(track(new THREE.BoxGeometry(2.38, 0.12, fwdSuperLen)), teakMat);
  fwdBoatDeck.position.set(0, 2.2, fwdSuperCenter);
  bowInner.add(fwdBoatDeck);

  // Boat Deck deckhouses & Grand Staircase skylight dome (seamless up to BREAK_Z)
  const fwdDeckHouse = new THREE.Mesh(track(new THREE.BoxGeometry(1.52, 0.38, fwdSuperLen - 0.85)), whitePaintMat);
  fwdDeckHouse.position.set(0, 2.42, fwdSuperCenter - 0.42);
  bowInner.add(fwdDeckHouse);

  const staircaseDome = new THREE.Mesh(
    track(new THREE.SphereGeometry(0.46, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.5)),
    deckGlowMat,
  );
  staircaseDome.scale.set(0.92, 0.52, 1.25);
  staircaseDome.position.set(0, 2.6, 2.1);
  bowInner.add(staircaseDome);

  // Navigating Bridge, Wheelhouse & Wing Cabs (z ~ +6.6)
  const bridgeMain = new THREE.Mesh(track(new THREE.BoxGeometry(2.92, 0.36, 0.58)), whitePaintMat);
  bridgeMain.position.set(0, 2.44, 6.55);
  const wheelhouse = new THREE.Mesh(track(new THREE.BoxGeometry(1.1, 0.34, 0.65)), whitePaintMat);
  wheelhouse.position.set(0, 2.64, 6.28);
  const bridgeWindowStrip = new THREE.Mesh(track(new THREE.BoxGeometry(1.14, 0.12, 0.67)), deckGlowMat);
  bridgeWindowStrip.position.set(0, 2.68, 6.28);
  bowInner.add(bridgeMain, wheelhouse, bridgeWindowStrip);

  // Aft Superstructure block (z: -8.8 .. -2.2) meeting forward block with zero gap
  const aftSuperLen = BREAK_Z - -8.8;
  const aftSuperCenter = (BREAK_Z + -8.8) * 0.5;
  const aftBDeck = new THREE.Mesh(track(new THREE.BoxGeometry(2.68, 0.44, aftSuperLen)), superMat);
  aftBDeck.position.set(0, 1.5, aftSuperCenter);
  aftBDeck.castShadow = true;
  sternInner.add(aftBDeck);

  const aftADeck = new THREE.Mesh(track(new THREE.BoxGeometry(2.54, 0.46, aftSuperLen)), superMat);
  aftADeck.position.set(0, 1.92, aftSuperCenter);
  aftADeck.castShadow = true;
  sternInner.add(aftADeck);

  const aftBoatDeck = new THREE.Mesh(track(new THREE.BoxGeometry(2.38, 0.12, aftSuperLen)), teakMat);
  aftBoatDeck.position.set(0, 2.2, aftSuperCenter);
  sternInner.add(aftBoatDeck);

  const aftDeckHouse = new THREE.Mesh(track(new THREE.BoxGeometry(1.52, 0.38, aftSuperLen - 0.85)), whitePaintMat);
  aftDeckHouse.position.set(0, 2.42, aftSuperCenter + 0.42);
  sternInner.add(aftDeckHouse);

  // Forecastle Deck Details: anchors, breakwaters, cargo hatch, teak deck
  const fcastleDeck = new THREE.Mesh(track(new THREE.BoxGeometry(1.6, 0.08, 4.1)), teakMat);
  fcastleDeck.position.set(0, 1.72, 10.6);
  bowInner.add(fcastleDeck);

  const anchorGeo = track(new THREE.BoxGeometry(0.14, 0.42, 0.24));
  const anchorStbd = new THREE.Mesh(anchorGeo, darkSteelMat);
  anchorStbd.position.set(0.62, 1.32, 11.95);
  anchorStbd.rotation.y = 0.36;
  const anchorPort = new THREE.Mesh(anchorGeo, darkSteelMat);
  anchorPort.position.set(-0.62, 1.32, 11.95);
  anchorPort.rotation.y = -0.36;
  const centerAnchor = new THREE.Mesh(track(new THREE.BoxGeometry(0.28, 0.12, 0.45)), darkSteelMat);
  centerAnchor.position.set(0, 1.82, 12.1);
  bowInner.add(anchorStbd, anchorPort, centerAnchor);

  // White bow breakwater V-wall & cargo hatches
  const breakwater = new THREE.Mesh(track(new THREE.BoxGeometry(1.5, 0.22, 0.12)), whitePaintMat);
  breakwater.position.set(0, 1.84, 9.2);
  const cargoHatchFwd = new THREE.Mesh(track(new THREE.BoxGeometry(0.85, 0.2, 0.92)), teakMat);
  cargoHatchFwd.position.set(0, 1.44, 8.1);
  bowInner.add(breakwater, cargoHatchFwd);

  // Poop Deck Docking Bridge & Cargo Cranes
  const poopDeck = new THREE.Mesh(track(new THREE.BoxGeometry(1.65, 0.12, 2.75)), teakMat);
  poopDeck.position.set(0, 1.66, -11.4);
  const dockingBridge = new THREE.Mesh(track(new THREE.BoxGeometry(2.15, 0.22, 0.28)), whitePaintMat);
  dockingBridge.position.set(0, 1.98, -11.7);
  sternInner.add(poopDeck, dockingBridge);

  // 3. FOUR AUTHENTIC RAKED WHITE STAR FUNNELS
  // Funnels 1, 2, 3 on bowSection (+4.15, +1.05, -2.05? Wait: put Funnel 3 at -1.85 on bowSection, Funnel 4 at -4.95 on sternSection!)
  const funnelZPositions = [4.25, 1.18, -1.88, -4.95];
  const funnelCasingMeshes: THREE.Mesh[] = [];
  for (let i = 0; i < funnelZPositions.length; i++) {
    const fz = funnelZPositions[i];
    const fGroup = new THREE.Group();
    fGroup.position.set(0, 2.6, fz);
    fGroup.rotation.x = -0.145; // Authentic aft rake (~8.3 degrees)

    // Ovalized funnel cross-section (19 m tall above boat deck -> ~2.18 units)
    const body = new THREE.Mesh(track(new THREE.CylinderGeometry(0.42, 0.46, 1.72, 18)), funnelBuffMat);
    body.scale.set(0.86, 1, 1.18);
    body.position.y = 0.86;
    body.castShadow = true;
    fGroup.add(body);
    funnelCasingMeshes.push(body);

    const crown = new THREE.Mesh(track(new THREE.CylinderGeometry(0.415, 0.425, 0.52, 18)), darkSteelMat);
    crown.scale.set(0.86, 1, 1.18);
    crown.position.y = 1.96;
    crown.castShadow = true;
    fGroup.add(crown);

    // Exhaust steam whistle pipe on forward face of funnels 1 & 2
    if (i < 2) {
      const pipe = new THREE.Mesh(track(new THREE.CylinderGeometry(0.032, 0.032, 1.85, 8)), bronzeMat);
      pipe.position.set(0, 0.96, 0.52);
      fGroup.add(pipe);
    }

    // Funnel guy wires
    const wireGeo = track(new THREE.CylinderGeometry(0.008, 0.008, 2.2, 4));
    for (const sx of [-1, 1]) {
      const wire = new THREE.Mesh(wireGeo, darkSteelMat);
      wire.position.set(sx * 0.64, 0.95, 0);
      wire.rotation.z = sx * 0.34;
      fGroup.add(wire);
    }

    attachByZ(fGroup, fz);
  }

  // 4. FOREMAST (with Crow's Nest) & MAINMAST + MARCONI WIRELESS AERIALS
  const foreMast = new THREE.Group();
  foreMast.position.set(0, 1.68, 8.75);
  foreMast.rotation.x = -0.11;
  const forePole = new THREE.Mesh(track(new THREE.CylinderGeometry(0.032, 0.078, 5.2, 10)), mastBuffMat);
  forePole.position.y = 2.6;
  const crowsNest = new THREE.Mesh(track(new THREE.CylinderGeometry(0.14, 0.11, 0.24, 10)), whitePaintMat);
  crowsNest.position.set(0, 2.25, 0.11);
  const mastHeadLamp = new THREE.Mesh(track(new THREE.SphereGeometry(0.055, 8, 8)), deckGlowMat);
  mastHeadLamp.position.set(0, 2.85, 0.14);
  foreMast.add(forePole, crowsNest, mastHeadLamp);
  bowInner.add(foreMast);

  const mainMast = new THREE.Group();
  mainMast.position.set(0, 1.56, -9.25);
  mainMast.rotation.x = -0.12;
  const mainPole = new THREE.Mesh(track(new THREE.CylinderGeometry(0.03, 0.074, 5.1, 10)), mastBuffMat);
  mainPole.position.y = 2.55;
  mainMast.add(mainPole);
  sternInner.add(mainMast);

  // Forestay & Marconi aerial wire spans
  const stayMat = track(new THREE.MeshBasicMaterial({ color: 0x3b4450, transparent: true, opacity: 0.55 }));
  const forestay = new THREE.Mesh(track(new THREE.CylinderGeometry(0.008, 0.008, 6.4, 4)), stayMat);
  forestay.position.set(0, 4.0, 10.6);
  forestay.rotation.x = 0.68;
  bowInner.add(forestay);

  // 5. TRIPLE-SCREW PROPULSION (2 THREE-BLADE WING PROPELLERS + 1 FOUR-BLADE CENTER PROPELLER + RUDDER)
  const propellers: THREE.Object3D[] = [];
  const makePropeller = (blades: number, radius: number): THREE.Group => {
    const p = new THREE.Group();
    const hub = new THREE.Mesh(track(new THREE.CylinderGeometry(radius * 0.22, radius * 0.26, radius * 0.4, 10)), bronzeMat);
    hub.rotation.x = Math.PI / 2;
    p.add(hub);
    const bladeGeo = track(new THREE.BoxGeometry(radius * 0.26, radius * 0.85, 0.035));
    for (let b = 0; b < blades; b++) {
      const ang = (b / blades) * Math.PI * 2;
      const pivot = new THREE.Group();
      pivot.rotation.z = ang;
      const blade = new THREE.Mesh(bladeGeo, bronzeMat);
      blade.position.y = radius * 0.52;
      blade.rotation.y = 0.42; // pitch twist
      pivot.add(blade);
      p.add(pivot);
    }
    propellers.push(p);
    return p;
  };

  const stbdProp = makePropeller(3, 0.44);
  stbdProp.position.set(0.62, -0.58, -11.35);
  const portProp = makePropeller(3, 0.44);
  portProp.position.set(-0.62, -0.58, -11.35);
  const centerProp = makePropeller(4, 0.34);
  centerProp.position.set(0, -0.62, -12.06);

  // Rudder blade aft of center propeller
  const rudder = new THREE.Mesh(track(new THREE.BoxGeometry(0.1, 1.12, 0.52)), darkSteelMat);
  rudder.position.set(0, -0.45, -12.66);
  sternInner.add(stbdProp, portProp, centerProp, rudder);

  // 6. 20 LIFEBOATS IN WELIN DAVITS (10 STARBOARD + 10 PORT)
  const lifeboatZs = [5.75, 4.95, 4.15, 3.35, 2.55, -3.55, -4.35, -5.15, -5.95, -6.75];
  const loweringBoats: Array<{ boat: THREE.Group; baseY: number; side: number; z: number }> = [];
  const davitGeo = track(new THREE.CylinderGeometry(0.016, 0.02, 0.36, 6));

  for (const side of [-1, 1]) {
    for (let i = 0; i < lifeboatZs.length; i++) {
      const bz = lifeboatZs[i];
      const boat = buildLifeboat(track, i < 4);
      boat.scale.setScalar(0.72);
      boat.position.set(side * 1.12, 2.38, bz);
      attachByZ(boat, bz);
      loweringBoats.push({ boat, baseY: 2.38, side, z: bz });

      // Twin davit arms
      for (const dz of [-0.26, 0.26]) {
        const davit = new THREE.Mesh(davitGeo, whitePaintMat);
        davit.position.set(side * 1.16, 2.38, bz + dz);
        davit.rotation.z = -side * 0.22;
        attachByZ(davit, bz);
      }
    }
  }

  // 7. INHABITED DECK PASSENGERS & CREW (Promenade & Boat Deck Silhouettes)
  const deckRng = seededRandom(19120410);
  const deckColors = [0x1c222c, 0x3b2c26, 0x7b6a58, 0x263240, 0x8e8373];
  for (let i = 0; i < 42; i++) {
    const zPos = -7.2 + deckRng() * 13.0;
    if (Math.abs(zPos - BREAK_Z) < 0.45) continue;
    const side = deckRng() > 0.5 ? 1 : -1;
    const isBoatDeck = deckRng() > 0.45;
    const col = deckColors[Math.floor(deckRng() * deckColors.length)];
    const p = buildEdwardianPerson(
      track,
      col,
      0x1f2228,
      deckRng() > 0.52,
      deckRng() > 0.4 ? 'bowler' : 'edwardian-hat',
      0.135,
    );
    p.position.set(side * (isBoatDeck ? 0.94 : 1.18), isBoatDeck ? 2.26 : 1.72, zPos);
    p.rotation.y = side > 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
    attachByZ(p, zPos);
  }

  // 8. SOFT FEATHERED FUNNEL COAL SMOKE PLUMES (ONLY ON FUNNELS 1, 2, 3 — FUNNEL 4 IS CLEAN VENTILATION!)
  const puffCount = 84; // 28 overlapping wispy clouds per active funnel
  const smokeTex = createSoftSmokeTexture(track);
  const puffGeo = track(new THREE.PlaneGeometry(1.35, 1.35));
  const puffMat = track(
    new THREE.MeshBasicMaterial({
      map: smokeTex,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  const smokePuffs = new THREE.InstancedMesh(puffGeo, puffMat, puffCount);
  smokePuffs.frustumCulled = false;
  const smokeBaseData: Array<{ funnelIdx: number; phase: number; spreadX: number; spreadY: number }> = [];
  const smokeRng = seededRandom(3003);
  for (let i = 0; i < puffCount; i++) {
    const funnelIdx = i % 3; // 0, 1, 2 ONLY! Funnel 3 (4th funnel) has zero smoke
    smokeBaseData.push({
      funnelIdx,
      phase: (Math.floor(i / 3) / 28) + smokeRng() * 0.03,
      spreadX: (smokeRng() - 0.5) * 0.35,
      spreadY: (smokeRng() - 0.5) * 0.22,
    });
  }
  bowInner.add(smokePuffs);

  // 9. FEATHERED BOW WAVE FOAM & STERN WAKE RIBBONS (ZERO HARD RECTANGULAR EDGES!)
  const foamTex = createFeatheredFoamTexture(track);
  const bowWaveGroup = new THREE.Group();
  const foamMat = track(
    new THREE.MeshBasicMaterial({
      map: foamTex,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  for (const side of [-1, 1]) {
    const ribbonGeo = track(new THREE.PlaneGeometry(2.6, 12.5, 4, 16));
    ribbonGeo.rotateX(-Math.PI / 2);
    const ribbon = new THREE.Mesh(ribbonGeo, foamMat);
    ribbon.position.set(side * 1.85, 0.08, 8.8);
    ribbon.rotation.y = -side * 0.24;
    bowWaveGroup.add(ribbon);
  }
  bowInner.add(bowWaveGroup);

  const wakeGeo = track(new THREE.PlaneGeometry(6.8, 32, 6, 18));
  wakeGeo.rotateX(-Math.PI / 2);
  const wakeMat = track(
    new THREE.MeshBasicMaterial({
      map: foamTex,
      transparent: true,
      opacity: 0.48,
      depthWrite: false,
    }),
  );
  const wakeMesh = new THREE.Mesh(wakeGeo, wakeMat);
  wakeMesh.position.set(0, 0.06, -26.5);
  sternInner.add(wakeMesh);

  // Warm deck ambience point lights (illuminates night lifeboats & reflections on dark water in Seq 05–07)
  const portholeLightBoost: THREE.PointLight[] = [];
  for (const lz of [5.5, -0.5, -6.5]) {
    const pl = new THREE.PointLight(0xffcb78, 0.0, 14, 1.8);
    pl.position.set(2.2, 2.3, lz);
    attachByZ(pl, lz);
    portholeLightBoost.push(pl);
  }

  return {
    root,
    bowSection,
    sternSection,
    propellers,
    smokePuffs,
    smokeBaseData,
    bowWaveGroup,
    wakeMesh,
    deckGlowMat,
    portholeLightBoost,
    loweringBoats,
    funnelCasingMeshes,
  };
}

// ============================================================================
// STAGE 2: HARLAND & WOLFF BELFAST SHIPYARD & ARROL GANTRY (SEQ 02)
// ============================================================================

export interface ShipyardRig {
  group: THREE.Group;
  sparkPoints: THREE.Points;
  sparkSeeds: Float32Array;
  craneTrolleys: THREE.Object3D[];
  scaffoldingGroup: THREE.Group;
}

function buildBelfastShipyard(track: TrackFn): ShipyardRig {
  const group = new THREE.Group();
  const steelMat = track(new THREE.MeshStandardMaterial({ color: 0x56606d, roughness: 0.62, metalness: 0.48 }));
  const rustSteelMat = track(new THREE.MeshStandardMaterial({ color: 0x7a4e3a, roughness: 0.74, metalness: 0.32 }));
  const concreteMat = track(new THREE.MeshStandardMaterial({ color: 0x74736e, roughness: 0.88 }));
  const timberMat = track(new THREE.MeshStandardMaterial({ color: 0x8a6642, roughness: 0.84 }));

  // Warm stern shipyard inspection worklight so triple-screw bronze propellers gleam on the slipway
  const sternWorkLight = new THREE.PointLight(0xffe1b0, 3.6, 22, 1.2);
  sternWorkLight.position.set(2.8, 0.6, -15.6);
  group.add(sternWorkLight);

  // Slipway concrete floor & flanking Belfast quay docks
  const slipway = new THREE.Mesh(track(new THREE.BoxGeometry(10, 0.9, 34)), concreteMat);
  slipway.position.set(0, -1.52, 0);
  slipway.receiveShadow = true;
  group.add(slipway);

  // Keel timber blocks under the hull
  for (let z = -12; z <= 12; z += 1.6) {
    const kb = new THREE.Mesh(track(new THREE.BoxGeometry(2.6, 0.32, 0.42)), timberMat);
    kb.position.set(0, -1.04, z);
    group.add(kb);
  }

  // Iconic Harland & Wolff Arrol Gantry (massive lattice towers straddling Titanic)
  const gantryW = 8.4;
  const gantryH = 9.2;
  const colGeo = track(new THREE.BoxGeometry(0.42, gantryH, 0.42));
  const beamGeo = track(new THREE.BoxGeometry(gantryW + 0.6, 0.38, 0.42));
  const sideRailGeo = track(new THREE.BoxGeometry(0.32, 0.34, 30.5));

  for (let z = -14.5; z <= 14.5; z += 4.83) {
    for (const sx of [-1, 1]) {
      const col = new THREE.Mesh(colGeo, steelMat);
      col.position.set(sx * (gantryW * 0.5), gantryH * 0.5 - 1.1, z);
      col.castShadow = true;
      group.add(col);
    }
    const crossBeam = new THREE.Mesh(beamGeo, steelMat);
    crossBeam.position.set(0, gantryH - 1.2, z);
    group.add(crossBeam);
  }

  // Longitudinal upper girders & side walkways
  for (const sx of [-1, 1]) {
    const topRail = new THREE.Mesh(sideRailGeo, steelMat);
    topRail.position.set(sx * (gantryW * 0.5), gantryH - 1.2, 0);
    const midRail = new THREE.Mesh(sideRailGeo, rustSteelMat);
    midRail.position.set(sx * (gantryW * 0.5 - 0.55), 3.2, 0);
    group.add(topRail, midRail);
  }

  // Overhead Traveling Cantilever Cranes
  const craneTrolleys: THREE.Object3D[] = [];
  for (let i = 0; i < 3; i++) {
    const trolley = new THREE.Group();
    const bridge = new THREE.Mesh(track(new THREE.BoxGeometry(gantryW - 0.4, 0.32, 0.85)), rustSteelMat);
    const cable = new THREE.Mesh(track(new THREE.CylinderGeometry(0.025, 0.025, 3.8, 6)), steelMat);
    cable.position.y = -2.0;
    const hookBlock = new THREE.Mesh(track(new THREE.BoxGeometry(0.45, 0.3, 0.45)), rustSteelMat);
    hookBlock.position.y = -3.9;
    trolley.add(bridge, cable, hookBlock);
    trolley.position.set(0, gantryH - 1.55, -8 + i * 8);
    group.add(trolley);
    craneTrolleys.push(trolley);
  }

  // Scaffolding stages + Shipyard Workers along hull flanks
  const scaffoldingGroup = new THREE.Group();
  for (const sx of [-1, 1]) {
    for (let y = 0.2; y <= 2.4; y += 1.1) {
      const plank = new THREE.Mesh(track(new THREE.BoxGeometry(0.55, 0.08, 22)), timberMat);
      plank.position.set(sx * 2.15, y, 0.4);
      scaffoldingGroup.add(plank);
    }
    for (let z = -9; z <= 9; z += 3) {
      const worker = buildEdwardianPerson(track, 0x3a3734, 0x242220, false, 'cap', 0.2);
      worker.position.set(sx * 2.12, 1.35, z);
      worker.rotation.y = sx > 0 ? -Math.PI / 2 : Math.PI / 2;
      scaffoldingGroup.add(worker);
    }
  }
  group.add(scaffoldingGroup);

  // Industrial Riveting Sparks (warm glowing ember points)
  const sparkCount = 120;
  const sparkPos = new Float32Array(sparkCount * 3);
  const sparkSeeds = new Float32Array(sparkCount * 4);
  const rng = seededRandom(19110531);
  for (let i = 0; i < sparkCount; i++) {
    const side = rng() > 0.5 ? 1 : -1;
    const bx = side * 1.48;
    const by = 0.2 + rng() * 2.1;
    const bz = -9 + rng() * 19;
    sparkPos[i * 3] = bx;
    sparkPos[i * 3 + 1] = by;
    sparkPos[i * 3 + 2] = bz;
    sparkSeeds[i * 4] = bx;
    sparkSeeds[i * 4 + 1] = by;
    sparkSeeds[i * 4 + 2] = bz;
    sparkSeeds[i * 4 + 3] = rng();
  }
  const sparkGeo = track(new THREE.BufferGeometry());
  sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPos, 3));
  const sparkMat = track(
    new THREE.PointsMaterial({
      color: 0xffb648,
      size: 0.16,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  const sparkPoints = new THREE.Points(sparkGeo, sparkMat);
  group.add(sparkPoints);

  return { group, sparkPoints, sparkSeeds, craneTrolleys, scaffoldingGroup };
}

// ============================================================================
// STAGE 3: GRAND STAIRCASE & BOILER ROOM INTERIORS (SEQ 01 & SEQ 03)
// ============================================================================

export interface InteriorRig {
  group: THREE.Group;
  grandStaircaseGroup: THREE.Group;
  boilerRoomGroup: THREE.Group;
  passengers: THREE.Group[];
  stokers: THREE.Group[];
  fireboxMats: THREE.MeshStandardMaterial[];
  chandelierLight: THREE.PointLight;
  boilerLight: THREE.PointLight;
}

function buildInteriorStages(track: TrackFn): InteriorRig {
  const group = new THREE.Group();
  const grandStaircaseGroup = new THREE.Group();
  const boilerRoomGroup = new THREE.Group();
  // Separate Boiler Room cleanly in +X space so cameras cut cleanly with zero bleed
  boilerRoomGroup.position.set(36, 0, 0);
  group.add(grandStaircaseGroup, boilerRoomGroup);

  const oakTex = createOakPanelTexture(track);
  const floorTex = createCheckerFloorTexture(track);

  const oakMat = track(new THREE.MeshStandardMaterial({ map: oakTex, roughness: 0.46, metalness: 0.08 }));
  const darkOakMat = track(new THREE.MeshStandardMaterial({ color: 0x6e4726, roughness: 0.48, metalness: 0.08 }));
  const floorMat = track(new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.36, metalness: 0.06 }));
  const giltMat = track(new THREE.MeshStandardMaterial({ color: 0xe0b252, roughness: 0.28, metalness: 0.82 }));
  const ironMat = track(new THREE.MeshStandardMaterial({ color: 0x24282e, roughness: 0.42, metalness: 0.72 }));
  const plasterMat = track(new THREE.MeshStandardMaterial({ color: 0xddd6c4, roughness: 0.62 }));
  const domeGlassMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xfff3d4,
      emissive: new THREE.Color(0xffe09c),
      emissiveIntensity: 0.92,
      roughness: 0.22,
    }),
  );

  // ---- GRAND STAIRCASE ATRIUM (approx 11 × 10 × 12 units) ----
  // Lower reception landing floor
  const lowerFloor = new THREE.Mesh(track(new THREE.BoxGeometry(11.2, 0.3, 12.2)), floorMat);
  lowerFloor.position.set(0, -0.15, 0);
  lowerFloor.receiveShadow = true;
  grandStaircaseGroup.add(lowerFloor);

  // Back carved oak wall + left & right oak paneled gallery walls
  const backWall = new THREE.Mesh(track(new THREE.BoxGeometry(11.2, 9.6, 0.4)), oakMat);
  backWall.position.set(0, 4.8, -5.8);
  const leftWall = new THREE.Mesh(track(new THREE.BoxGeometry(0.4, 9.6, 12.2)), oakMat);
  leftWall.position.set(-5.6, 4.8, 0);
  const rightWall = new THREE.Mesh(track(new THREE.BoxGeometry(0.4, 9.6, 12.2)), oakMat);
  rightWall.position.set(5.6, 4.8, 0);
  grandStaircaseGroup.add(backWall, leftWall, rightWall);

  // Sweeping Central Lower Flight (12 steps ascending toward back mid-landing)
  for (let s = 0; s < 12; s++) {
    const step = new THREE.Mesh(track(new THREE.BoxGeometry(3.2, 0.22, 0.4)), darkOakMat);
    step.position.set(0, 0.11 + s * 0.22, 1.4 - s * 0.38);
    step.receiveShadow = true;
    grandStaircaseGroup.add(step);
  }

  // Broad Mid-Landing + Carved Oak Clock Pediment ("Honour and Glory Crowning Time")
  const midLanding = new THREE.Mesh(track(new THREE.BoxGeometry(6.8, 0.36, 2.4)), oakMat);
  midLanding.position.set(0, 2.62, -4.4);
  grandStaircaseGroup.add(midLanding);

  const pediment = new THREE.Mesh(track(new THREE.BoxGeometry(2.6, 2.4, 0.32)), darkOakMat);
  pediment.position.set(0, 4.35, -5.48);
  const clockFace = new THREE.Mesh(track(new THREE.CylinderGeometry(0.42, 0.42, 0.12, 20)), plasterMat);
  clockFace.rotation.x = Math.PI / 2;
  clockFace.position.set(0, 4.35, -5.28);
  const clockRim = new THREE.Mesh(track(new THREE.TorusGeometry(0.44, 0.055, 8, 24)), giltMat);
  clockRim.position.set(0, 4.35, -5.24);
  // Clock hands set near midday (11:20)
  const hand1 = new THREE.Mesh(track(new THREE.BoxGeometry(0.04, 0.28, 0.04)), ironMat);
  hand1.position.set(-0.04, 4.44, -5.2);
  hand1.rotation.z = 0.25;
  const hand2 = new THREE.Mesh(track(new THREE.BoxGeometry(0.035, 0.34, 0.04)), ironMat);
  hand2.position.set(0.09, 4.29, -5.2);
  hand2.rotation.z = -1.9;
  grandStaircaseGroup.add(pediment, clockFace, clockRim, hand1, hand2);

  // Twin Upper Flights ascending left & right to Upper A-Deck Promenade Balconies
  for (const sx of [-1, 1]) {
    for (let s = 0; s < 10; s++) {
      const step = new THREE.Mesh(track(new THREE.BoxGeometry(1.75, 0.22, 0.38)), darkOakMat);
      step.position.set(sx * 3.85, 2.75 + s * 0.22, -3.5 + s * 0.38);
      grandStaircaseGroup.add(step);
    }
    // Upper Gallery Balcony Floor & Wrought-Iron + Gilt Balustrade
    const gallery = new THREE.Mesh(track(new THREE.BoxGeometry(2.4, 0.32, 9.8)), oakMat);
    gallery.position.set(sx * 4.35, 4.92, 0.6);
    grandStaircaseGroup.add(gallery);

    const rail = new THREE.Mesh(track(new THREE.BoxGeometry(0.14, 0.14, 9.2)), oakMat);
    rail.position.set(sx * 3.25, 5.88, 0.6);
    grandStaircaseGroup.add(rail);

    for (let bz = -3.8; bz <= 5.0; bz += 0.68) {
      const baluster = new THREE.Mesh(track(new THREE.CylinderGeometry(0.028, 0.032, 0.85, 6)), ironMat);
      baluster.position.set(sx * 3.25, 5.45, bz);
      grandStaircaseGroup.add(baluster);
    }

    // Lower flight oak handrail + wrought iron balusters
    const lowerRail = new THREE.Mesh(track(new THREE.BoxGeometry(0.16, 0.14, 5.2)), oakMat);
    lowerRail.position.set(sx * 1.65, 2.08, -0.75);
    lowerRail.rotation.x = 0.51;
    grandStaircaseGroup.add(lowerRail);

    // Sculptural bronze newel post & glowing cherub lamp at base of staircase
    const newel = new THREE.Mesh(track(new THREE.BoxGeometry(0.38, 1.35, 0.38)), darkOakMat);
    newel.position.set(sx * 1.68, 0.68, 1.65);
    const globe = new THREE.Mesh(track(new THREE.SphereGeometry(0.16, 12, 10)), domeGlassMat);
    globe.position.set(sx * 1.68, 1.54, 1.65);
    grandStaircaseGroup.add(newel, globe);

    // Corinthian oak pilasters along side walls
    for (let pz = -4.0; pz <= 4.0; pz += 2.6) {
      const col = new THREE.Mesh(track(new THREE.CylinderGeometry(0.18, 0.21, 9.2, 10)), darkOakMat);
      col.position.set(sx * 5.2, 4.6, pz);
      const cap = new THREE.Mesh(track(new THREE.BoxGeometry(0.55, 0.28, 0.55)), giltMat);
      cap.position.set(sx * 5.2, 8.95, pz);
      grandStaircaseGroup.add(col, cap);
    }
  }

  // Overhead Wrought-Iron & Glowing Frosted-Glass Dome + Central Crystal Chandelier
  const ceilingRing = new THREE.Mesh(track(new THREE.BoxGeometry(11.4, 0.4, 12.4)), plasterMat);
  ceilingRing.position.set(0, 9.2, 0);
  grandStaircaseGroup.add(ceilingRing);

  const glassDome = new THREE.Mesh(
    track(new THREE.SphereGeometry(3.4, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.5)),
    domeGlassMat,
  );
  glassDome.scale.set(1.0, 0.52, 1.25);
  glassDome.position.set(0, 8.95, -0.5);
  glassDome.material.side = THREE.DoubleSide;
  grandStaircaseGroup.add(glassDome);

  // Wrought-iron ribs crisscrossing the dome
  for (let i = 0; i < 6; i++) {
    const rib = new THREE.Mesh(track(new THREE.TorusGeometry(3.32, 0.055, 6, 28, Math.PI)), ironMat);
    rib.position.set(0, 8.95, -0.5);
    rib.rotation.y = (i / 6) * Math.PI;
    rib.scale.set(1.0, 0.52, 1.0);
    grandStaircaseGroup.add(rib);
  }

  // Central Gilt & Crystal Chandelier
  const chandelier = new THREE.Group();
  chandelier.position.set(0, 7.65, -0.5);
  const rod = new THREE.Mesh(track(new THREE.CylinderGeometry(0.04, 0.04, 2.2, 8)), giltMat);
  rod.position.y = 1.1;
  const hoop = new THREE.Mesh(track(new THREE.TorusGeometry(0.75, 0.06, 8, 20)), giltMat);
  hoop.rotation.x = Math.PI / 2;
  const crystalBowl = new THREE.Mesh(track(new THREE.SphereGeometry(0.68, 16, 10, 0, Math.PI * 2, Math.PI * 0.5, Math.PI * 0.5)), domeGlassMat);
  chandelier.add(rod, hoop, crystalBowl);
  grandStaircaseGroup.add(chandelier);

  const chandelierLight = new THREE.PointLight(0xffe6bc, 3.6, 30, 1.1);
  chandelierLight.position.set(0, 6.9, 0.8);
  const lowerFillLight = new THREE.PointLight(0xffd79a, 2.2, 18, 1.2);
  lowerFillLight.position.set(0, 2.6, 3.4);
  grandStaircaseGroup.add(chandelierLight, lowerFillLight);

  // First-Class Dining Table Vignette in foreground right alcove (Seq 03)
  const tableClothMat = track(new THREE.MeshStandardMaterial({ color: 0xd6d0c4, roughness: 0.72 }));
  const diningTable = new THREE.Mesh(track(new THREE.CylinderGeometry(0.88, 0.88, 0.78, 16)), tableClothMat);
  diningTable.position.set(3.4, 0.39, 3.2);
  const tableLamp = new THREE.Mesh(track(new THREE.SphereGeometry(0.11, 10, 8)), domeGlassMat);
  tableLamp.position.set(3.4, 1.04, 3.2);
  grandStaircaseGroup.add(diningTable, tableLamp);

  // Inhabited Period Edwardian Passengers & Stewards in Grand Staircase
  const passengers: THREE.Group[] = [];
  const passengerSpecs: Array<{
    x: number;
    y: number;
    z: number;
    rot: number;
    coat: number;
    lower: number;
    dress: boolean;
    hat: 'none' | 'cap' | 'bowler' | 'edwardian-hat';
  }> = [
    { x: -0.65, y: 0, z: 2.8, rot: 0.25, coat: 0x16181e, lower: 0x16181e, dress: false, hat: 'none' },
    { x: 0.25, y: 0, z: 2.65, rot: -0.35, coat: 0x8f6b74, lower: 0x8f6b74, dress: true, hat: 'none' },
    { x: -0.45, y: 1.54, z: -1.3, rot: 0.15, coat: 0x222630, lower: 0x222630, dress: false, hat: 'none' },
    { x: 0.52, y: 1.32, z: -0.9, rot: -0.1, coat: 0x5c737c, lower: 0x5c737c, dress: true, hat: 'none' },
    { x: -1.1, y: 2.78, z: -4.1, rot: 0.55, coat: 0xc8c3b8, lower: 0x1a1e26, dress: false, hat: 'none' }, // Steward
    { x: 1.25, y: 2.78, z: -3.9, rot: -0.45, coat: 0x9b7e5c, lower: 0x9b7e5c, dress: true, hat: 'edwardian-hat' },
    { x: -3.75, y: 5.08, z: -0.8, rot: 1.35, coat: 0x1c2028, lower: 0x1c2028, dress: false, hat: 'none' },
    { x: 3.75, y: 5.08, z: 0.2, rot: -1.45, coat: 0x7c5156, lower: 0x7c5156, dress: true, hat: 'none' },
    { x: -2.85, y: 0, z: 3.1, rot: 0.72, coat: 0x3b322c, lower: 0x2a2420, dress: false, hat: 'bowler' },
    { x: 2.45, y: 0, z: 3.4, rot: -0.9, coat: 0xcac5ba, lower: 0x191d24, dress: false, hat: 'none' }, // Dining steward
  ];
  for (const ps of passengerSpecs) {
    const p = buildEdwardianPerson(track, ps.coat, ps.lower, ps.dress, ps.hat, 1.0);
    p.position.set(ps.x, ps.y, ps.z);
    p.rotation.y = ps.rot;
    grandStaircaseGroup.add(p);
    passengers.push(p);
  }

  // ---- SCOTCH BOILER ROOM CONTRAST STAGE (x = +36, Seq 03 working crew) ----
  const boilerSteelMat = track(new THREE.MeshStandardMaterial({ color: 0x586370, roughness: 0.54, metalness: 0.56 }));
  const wallSteelMat = track(new THREE.MeshStandardMaterial({ color: 0x3d4550, roughness: 0.66, metalness: 0.45 }));
  const coalFloorMat = track(new THREE.MeshStandardMaterial({ color: 0x26292e, roughness: 0.88 }));
  const brassPipeMat = track(new THREE.MeshStandardMaterial({ color: 0xd09a4e, roughness: 0.32, metalness: 0.75 }));
  const gaugeFaceMat = track(new THREE.MeshStandardMaterial({ color: 0xeae2ce, emissive: new THREE.Color(0x887450), emissiveIntensity: 0.35 }));

  const brFloor = new THREE.Mesh(track(new THREE.BoxGeometry(14, 0.3, 14)), coalFloorMat);
  brFloor.position.set(0, -0.15, 0);
  const brBack = new THREE.Mesh(track(new THREE.BoxGeometry(14, 9.2, 0.4)), wallSteelMat);
  brBack.position.set(0, 4.5, -5.6);
  const brLeft = new THREE.Mesh(track(new THREE.BoxGeometry(0.4, 9.2, 14)), wallSteelMat);
  brLeft.position.set(-6.8, 4.5, 0);
  const brRight = new THREE.Mesh(track(new THREE.BoxGeometry(0.4, 9.2, 14)), wallSteelMat);
  brRight.position.set(6.8, 4.5, 0);
  const brCeiling = new THREE.Mesh(track(new THREE.BoxGeometry(14, 0.4, 14)), wallSteelMat);
  brCeiling.position.set(0, 8.8, 0);
  boilerRoomGroup.add(brFloor, brBack, brLeft, brRight, brCeiling);

  const fireboxMats: THREE.MeshStandardMaterial[] = [];
  for (let b = -1; b <= 1; b++) {
    const bx = b * 3.3;
    // Massive cylindrical Scotch marine boiler (4.8m diameter) with riveted iron collar rings
    const drum = new THREE.Mesh(track(new THREE.CylinderGeometry(1.44, 1.44, 4.2, 22)), boilerSteelMat);
    drum.rotation.x = Math.PI / 2;
    drum.position.set(bx, 2.08, -2.6);
    const flangeRing = new THREE.Mesh(track(new THREE.TorusGeometry(1.46, 0.08, 8, 24)), wallSteelMat);
    flangeRing.position.set(bx, 2.08, -0.52);
    // Brass steam pressure gauge mounted high on boiler front
    const gauge = new THREE.Mesh(track(new THREE.CylinderGeometry(0.18, 0.18, 0.08, 14)), gaugeFaceMat);
    gauge.rotation.x = Math.PI / 2;
    gauge.position.set(bx, 2.86, -0.48);
    boilerRoomGroup.add(drum, flangeRing, gauge);

    // Three glowing coal furnace mouths across boiler face with cast-iron rims
    for (const fx of [-0.62, 0, 0.62]) {
      const fMat = track(
        new THREE.MeshStandardMaterial({
          color: 0xff9438,
          emissive: new THREE.Color(0xff6218),
          emissiveIntensity: 1.95,
          roughness: 0.35,
        }),
      );
      fireboxMats.push(fMat);
      const furnace = new THREE.Mesh(track(new THREE.CylinderGeometry(0.24, 0.24, 0.14, 14)), fMat);
      furnace.rotation.x = Math.PI / 2;
      furnace.position.set(bx + fx, 1.25, -0.46);
      const rim = new THREE.Mesh(track(new THREE.TorusGeometry(0.26, 0.045, 6, 16)), wallSteelMat);
      rim.position.set(bx + fx, 1.25, -0.4);
      boilerRoomGroup.add(furnace, rim);
    }

    // Overhead copper/brass steam header pipes
    const pipe = new THREE.Mesh(track(new THREE.CylinderGeometry(0.16, 0.16, 5.2, 10)), brassPipeMat);
    pipe.position.set(bx, 5.1, -1.6);
    boilerRoomGroup.add(pipe);
  }

  // Steel grating catwalk overhead + hanging industrial cage worklamp
  const catwalk = new THREE.Mesh(track(new THREE.BoxGeometry(13.2, 0.14, 1.5)), boilerSteelMat);
  catwalk.position.set(0, 4.35, 1.4);
  const overheadLamp = new THREE.PointLight(0xffcf8c, 3.2, 22, 1.2);
  overheadLamp.position.set(0, 6.2, 2.8);
  boilerRoomGroup.add(catwalk, overheadLamp);

  // Stokers & Marine Engineer working the boilers
  const stokers: THREE.Group[] = [];
  for (let i = 0; i < 4; i++) {
    const s = buildEdwardianPerson(
      track,
      i === 3 ? 0x1e2e46 : 0x7c7265,
      0x2a2724,
      false,
      i === 3 ? 'cap' : 'none',
      1.0,
    );
    s.position.set(-3.2 + i * 2.1, 0, 1.65 + (i % 2) * 0.45);
    s.rotation.y = Math.PI + (i % 2 === 0 ? 0.25 : -0.25);
    boilerRoomGroup.add(s);
    stokers.push(s);
  }

  const boilerLight = new THREE.PointLight(0xff8e3c, 4.2, 20, 1.2);
  boilerLight.position.set(0, 2.4, 2.2);
  boilerRoomGroup.add(boilerLight);

  return {
    group,
    grandStaircaseGroup,
    boilerRoomGroup,
    passengers,
    stokers,
    fireboxMats,
    chandelierLight,
    boilerLight,
  };
}

// ============================================================================
// STAGE 4: 3D NORTH ATLANTIC VOYAGE MAP (SEQ 04)
// ============================================================================

export interface VoyageMapRig {
  group: THREE.Group;
  routeCurve: THREE.CatmullRomCurve3;
  routeDrawGeo: THREE.BufferGeometry;
  shipBeacon: THREE.Group;
  wirelessRings: THREE.Mesh[];
  iceFieldMarkers: THREE.Group;
  labels: THREE.Sprite[];
}

function buildVoyageMap(track: TrackFn): VoyageMapRig {
  const group = new THREE.Group();

  // Tactile bathymetric North Atlantic relief board (24 × 14 units)
  const mapTex = makeCanvasTexture(
    track,
    1024,
    512,
    (ctx, w, h) => {
      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, '#0d2236');
      grad.addColorStop(0.5, '#12314a');
      grad.addColorStop(1, '#0b1e30');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      // Subtle latitude / longitude maritime chart graticule
      ctx.strokeStyle = 'rgba(180, 210, 232, 0.14)';
      ctx.lineWidth = 1;
      for (let x = 0; x <= w; x += 64) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
        ctx.stroke();
      }
      for (let y = 0; y <= h; y += 64) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }
      // Mid-Atlantic Ridge bathymetry shading
      ctx.fillStyle = 'rgba(54, 108, 146, 0.22)';
      ctx.beginPath();
      ctx.ellipse(w * 0.52, h * 0.46, 90, 210, 0.22, 0, Math.PI * 2);
      ctx.fill();
    },
    1,
    1,
    true,
  );

  const seaBoard = new THREE.Mesh(
    track(new THREE.BoxGeometry(24, 0.5, 13.5)),
    track(new THREE.MeshStandardMaterial({ map: mapTex, roughness: 0.45, metalness: 0.2 })),
  );
  seaBoard.position.y = -0.25;
  group.add(seaBoard);

  // Brass chart frame
  const brassMat = track(new THREE.MeshStandardMaterial({ color: 0xb8904a, roughness: 0.35, metalness: 0.8 }));
  const frameN = new THREE.Mesh(track(new THREE.BoxGeometry(24.4, 0.65, 0.28)), brassMat);
  frameN.position.set(0, -0.18, -6.82);
  const frameS = frameN.clone();
  frameS.position.z = 6.82;
  const frameW = new THREE.Mesh(track(new THREE.BoxGeometry(0.28, 0.65, 13.9)), brassMat);
  frameW.position.set(-12.14, -0.18, 0);
  const frameE = frameW.clone();
  frameE.position.x = 12.14;
  group.add(frameN, frameS, frameW, frameE);

  // Sculpted 3D Landmass Reliefs (Great Britain, France, Ireland, Greenland, Newfoundland, NE North America)
  const landMat = track(new THREE.MeshStandardMaterial({ color: 0x4f6354, roughness: 0.78, metalness: 0.04 }));
  const snowLandMat = track(new THREE.MeshStandardMaterial({ color: 0xaabbc6, roughness: 0.72 }));

  const addLandmass = (pts: Array<[number, number]>, height: number, mat: THREE.Material) => {
    const shape = new THREE.Shape();
    pts.forEach(([px, pz], idx) => {
      if (idx === 0) shape.moveTo(px, -pz);
      else shape.lineTo(px, -pz);
    });
    shape.closePath();
    const geo = track(
      new THREE.ExtrudeGeometry(shape, { depth: height, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.06, bevelSegments: 2 }),
    );
    geo.rotateX(-Math.PI / 2);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.y = 0.02;
    mesh.castShadow = true;
    group.add(mesh);
  };

  // Britain & Southampton (+8.6, -0.7)
  addLandmass([[7.6, -3.2], [9.4, -3.0], [9.6, -0.4], [8.0, 0.2], [7.2, -1.2]], 0.36, landMat);
  // Ireland & Queenstown (+6.5, -0.1)
  addLandmass([[5.7, -1.4], [6.9, -1.4], [6.8, 0.2], [5.5, 0.1]], 0.32, landMat);
  // Western France & Cherbourg (+8.8, +0.9)
  addLandmass([[7.6, 0.6], [11.6, 0.5], [11.6, 4.6], [8.4, 4.2], [7.3, 1.8]], 0.36, landMat);
  // Greenland (north)
  addLandmass([[-4.5, -6.2], [0.2, -6.2], [-1.2, -3.2], [-3.8, -3.4]], 0.48, snowLandMat);
  // Eastern Canada / Newfoundland / Nova Scotia / New York
  addLandmass([[-11.6, -5.6], [-5.2, -4.8], [-3.6, -1.8], [-5.6, 0.4], [-8.4, 2.2], [-10.2, 4.8], [-11.6, 5.4]], 0.4, landMat);

  // Authentic Maiden Voyage Route Curve:
  // Southampton (8.4, -0.2) -> Cherbourg (8.5, 0.72) -> Queenstown (6.2, -0.05) -> Mid-Atlantic -> Ice Field (41°43'N 49°56'W at -2.7, 0.6) -> New York (-9.2, 2.6)
  const waypoints = [
    new THREE.Vector3(8.35, 0.28, -0.25), // Southampton
    new THREE.Vector3(8.45, 0.28, 0.72), // Cherbourg
    new THREE.Vector3(6.15, 0.28, 0.05), // Queenstown (Cobh)
    new THREE.Vector3(2.2, 0.28, 0.22), // Open North Atlantic
    new THREE.Vector3(-2.65, 0.28, 0.75), // Collision Zone (Grand Banks / 41°43'N)
    new THREE.Vector3(-6.2, 0.28, 1.85), // Planned Western Track
    new THREE.Vector3(-9.15, 0.28, 2.65), // New York
  ];
  const routeCurve = new THREE.CatmullRomCurve3(waypoints);
  const routeDrawGeo = track(new THREE.TubeGeometry(routeCurve, 96, 0.075, 8, false));
  const routeMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xf4c96d,
      emissive: new THREE.Color(0xdca03a),
      emissiveIntensity: 0.75,
      roughness: 0.3,
    }),
  );
  const routeMesh = new THREE.Mesh(routeDrawGeo, routeMat);
  group.add(routeMesh);

  // Port Pins
  const pinMat = track(new THREE.MeshStandardMaterial({ color: 0xffdf94, emissive: new THREE.Color(0xdca43c), emissiveIntensity: 0.85 }));
  const portCoords: Array<[number, number]> = [
    [8.35, -0.25],
    [8.45, 0.72],
    [6.15, 0.05],
    [-9.15, 2.65],
  ];
  for (const [px, pz] of portCoords) {
    const pin = new THREE.Mesh(track(new THREE.SphereGeometry(0.18, 12, 10)), pinMat);
    pin.position.set(px, 0.42, pz);
    group.add(pin);
  }

  // Animated Ship Beacon moving along the voyage route
  const shipBeacon = new THREE.Group();
  const beaconHull = new THREE.Mesh(
    track(new THREE.ConeGeometry(0.22, 0.72, 6)),
    track(new THREE.MeshStandardMaterial({ color: 0xfff0c8, emissive: new THREE.Color(0xffd272), emissiveIntensity: 1.0 })),
  );
  beaconHull.rotation.z = Math.PI / 2;
  shipBeacon.add(beaconHull);
  group.add(shipBeacon);

  // Labrador Current Ice-Field Cluster near Grand Banks (-2.7, 0.75)
  const iceFieldMarkers = new THREE.Group();
  const iceMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x9cd2e8,
      emissive: new THREE.Color(0x4a8fb0),
      emissiveIntensity: 0.45,
      roughness: 0.25,
    }),
  );
  const iceRng = seededRandom(4143);
  for (let i = 0; i < 16; i++) {
    const berg = new THREE.Mesh(track(new THREE.OctahedronGeometry(0.14 + iceRng() * 0.16, 0)), iceMat);
    berg.position.set(-3.9 + iceRng() * 2.5, 0.22, -1.6 + iceRng() * 3.1);
    berg.scale.set(1.1, 1.4, 0.9);
    iceFieldMarkers.add(berg);
  }
  group.add(iceFieldMarkers);

  // Marconi Wireless Ice-Warning Expanding Pulse Rings
  const wirelessRings: THREE.Mesh[] = [];
  for (let i = 0; i < 3; i++) {
    const ring = new THREE.Mesh(
      track(new THREE.RingGeometry(0.55, 0.65, 36)),
      track(
        new THREE.MeshBasicMaterial({
          color: 0x86d6f4,
          transparent: true,
          opacity: 0.6,
          side: THREE.DoubleSide,
          depthWrite: false,
        }),
      ),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(-2.65, 0.34, 0.75);
    group.add(ring);
    wirelessRings.push(ring);
  }

  // Clean non-overlapping 3D Chart Callout Labels
  const labels: THREE.Sprite[] = [];
  const labelSpecs: Array<[string, string | undefined, number, number, number, string]> = [
    ['SOUTHAMPTON', 'DEPARTED 10 APRIL 1912', 8.7, 1.65, -1.35, '#e8c476'],
    ['CHERBOURG', 'FRANCE', 9.2, 1.15, 2.05, '#d6c8a8'],
    ['QUEENSTOWN', 'IRELAND (COBH)', 5.4, 1.65, -1.35, '#e8c476'],
    ['NORTH ATLANTIC ICE FIELD', '41°43′N 49°56′W', -2.6, 1.85, -1.5, '#86d6f4'],
    ['NEW YORK', 'DESTINATION', -9.1, 1.6, 3.65, '#e8c476'],
  ];
  for (const [t, s, lx, ly, lz, col] of labelSpecs) {
    const sp = createTitanicLabelSprite(track, t, s, col);
    sp.position.set(lx, ly, lz);
    sp.scale.set(3.4, s ? 0.86 : 0.62, 1);
    group.add(sp);
    labels.push(sp);
  }

  return { group, routeCurve, routeDrawGeo, shipBeacon, wirelessRings, iceFieldMarkers, labels };
}

// ============================================================================
// STAGE 5: PRECISION 3D ENGINEERING HULL CUTAWAY & PROGRESSIVE FLOODING (SEQ 05)
// ============================================================================

export interface CutawayRig {
  group: THREE.Group;
  tiltPivot: THREE.Group;
  waterVolumes: THREE.Mesh[];
  breachGlows: THREE.Mesh[];
  bulkheadTopLine: THREE.Mesh;
  labels: THREE.Sprite[];
}

function buildEngineeringCutaway(track: TrackFn): CutawayRig {
  const group = new THREE.Group();
  const tiltPivot = new THREE.Group();
  group.add(tiltPivot);

  const hullDarkMat = track(new THREE.MeshStandardMaterial({ color: 0x2c3846, roughness: 0.52, metalness: 0.38 }));
  const doubleBottomMat = track(new THREE.MeshStandardMaterial({ color: 0x6b322c, roughness: 0.58, metalness: 0.35 }));
  const bulkheadMat = track(new THREE.MeshStandardMaterial({ color: 0xa0b4c6, roughness: 0.36, metalness: 0.6 }));
  const deckPlateMat = track(new THREE.MeshStandardMaterial({ color: 0x6c7a8a, roughness: 0.52, metalness: 0.32 }));
  const boilerMat = track(new THREE.MeshStandardMaterial({ color: 0xb48452, roughness: 0.44, metalness: 0.52 }));
  const turbineMat = track(new THREE.MeshStandardMaterial({ color: 0x769ab4, roughness: 0.38, metalness: 0.62 }));

  // Longitudinal port half-shell backdrop (length = 26.0 units along X so camera views broadside cleanly: +X = Bow, -X = Stern!)
  const backShell = new THREE.Mesh(track(new THREE.BoxGeometry(25.6, 3.3, 0.25)), hullDarkMat);
  backShell.position.set(0, 0.55, -1.15);
  tiltPivot.add(backShell);

  // Double-Bottom Cellular Keel
  const doubleBottom = new THREE.Mesh(track(new THREE.BoxGeometry(25.2, 0.36, 2.2)), doubleBottomMat);
  doubleBottom.position.set(0, -1.02, 0);
  tiltPivot.add(doubleBottom);

  // Upper Superstructure & 4 Funnels silhouette in cutaway reference above E-Deck
  const superMat = track(new THREE.MeshStandardMaterial({ color: 0xc8c4b8, roughness: 0.55, transparent: true, opacity: 0.68 }));
  const superBlock = new THREE.Mesh(track(new THREE.BoxGeometry(15.8, 1.35, 1.85)), superMat);
  superBlock.position.set(-0.6, 2.85, -0.35);
  tiltPivot.add(superBlock);

  const funnelBuff = track(new THREE.MeshStandardMaterial({ color: 0xc08a42, roughness: 0.52, transparent: true, opacity: 0.72 }));
  for (const fx of [4.2, 1.1, -2.0, -5.1]) {
    const f = new THREE.Mesh(track(new THREE.CylinderGeometry(0.38, 0.42, 1.9, 14)), funnelBuff);
    f.position.set(fx, 4.35, -0.35);
    f.rotation.z = 0.14;
    tiltPivot.add(f);
  }

  // Horizontal Deck Lines (G, F, E-Deck datum)
  const eDeckY = 1.18;
  const eDeckShelf = new THREE.Mesh(track(new THREE.BoxGeometry(25.4, 0.08, 1.95)), deckPlateMat);
  eDeckShelf.position.set(0, eDeckY, -0.15);
  tiltPivot.add(eDeckShelf);

  // Illuminated Amber E-Deck Bulkhead Top Limit Bar
  const bulkheadTopLine = new THREE.Mesh(
    track(new THREE.BoxGeometry(25.6, 0.09, 0.16)),
    track(new THREE.MeshBasicMaterial({ color: 0xffc658 })),
  );
  bulkheadTopLine.position.set(0, eDeckY + 0.06, 1.04);
  tiltPivot.add(bulkheadTopLine);

  // 16 Principal Watertight Compartments (15 Transverse Steel Bulkheads A..P terminating at E-Deck!)
  // X spans from +12.4 (Bow Forepeak) to -12.4 (Stern Aft Peak) -> 16 compartments, each width = 1.55 units
  const compCount = 16;
  const compWidth = 24.8 / compCount; // 1.55
  const compStartX = 12.4;

  for (let b = 0; b <= compCount; b++) {
    const bx = compStartX - b * compWidth;
    // Bulkheads 1..2 (forward peak) reached D-Deck slightly higher; bulkheads 3..12 terminated at E-Deck!
    const bhHeight = b <= 2 ? 2.52 : 2.02;
    const bh = new THREE.Mesh(track(new THREE.BoxGeometry(0.1, bhHeight, 2.0)), bulkheadMat);
    bh.position.set(bx, -0.84 + bhHeight * 0.5, 0);
    tiltPivot.add(bh);
  }

  // Internal Machinery inside Compartments (Boiler Rooms 6..1 in compartments 4..9, Engines in 10..11)
  for (let c = 4; c <= 9; c++) {
    const cx = compStartX - (c + 0.5) * compWidth;
    const boiler = new THREE.Mesh(track(new THREE.CylinderGeometry(0.46, 0.46, 1.25, 14)), boilerMat);
    boiler.rotation.x = Math.PI / 2;
    boiler.position.set(cx, -0.18, -0.2);
    tiltPivot.add(boiler);
  }
  // Reciprocating Engine + Parsons Turbine
  const recipEngine = new THREE.Mesh(track(new THREE.BoxGeometry(1.3, 1.45, 1.3)), turbineMat);
  recipEngine.position.set(compStartX - 10.5 * compWidth, -0.05, -0.2);
  const parsonsTurbine = new THREE.Mesh(track(new THREE.CylinderGeometry(0.55, 0.65, 1.4, 14)), turbineMat);
  parsonsTurbine.rotation.z = Math.PI / 2;
  parsonsTurbine.position.set(compStartX - 11.5 * compWidth, -0.12, -0.2);
  tiltPivot.add(recipEngine, parsonsTurbine);

  // 8 Forward Animated Flooding Water Volumes (6 breached directly + 2 aft spillover compartments!)
  const waterVolumes: THREE.Mesh[] = [];
  for (let c = 0; c < 8; c++) {
    const cx = compStartX - (c + 0.5) * compWidth;
    const wGeo = track(new THREE.BoxGeometry(compWidth - 0.14, 1.0, 1.88));
    // Shift geometry origin to bottom so scaling Y rises cleanly from keel upward!
    wGeo.translate(0, 0.5, 0);
    const wMat = track(
      new THREE.MeshStandardMaterial({
        color: c < 6 ? 0x2689b8 : 0x3baad8,
        emissive: new THREE.Color(0x134e70),
        emissiveIntensity: 0.55,
        roughness: 0.18,
        metalness: 0.12,
        transparent: true,
        opacity: 0.78,
      }),
    );
    const waterMesh = new THREE.Mesh(wGeo, wMat);
    waterMesh.position.set(cx, -0.82, 0.04);
    waterMesh.scale.y = 0.001;
    tiltPivot.add(waterMesh);
    waterVolumes.push(waterMesh);
  }

  // Historical Narrow Riveted-Seam Starboard Breach Indicators across the 6 forward compartments (NO giant single hole!)
  const breachGlows: THREE.Mesh[] = [];
  const breachMat = track(
    new THREE.MeshBasicMaterial({
      color: 0xff7048,
      transparent: true,
      opacity: 0.92,
    }),
  );
  for (let c = 0; c < 6; c++) {
    const cx = compStartX - (c + 0.5) * compWidth;
    const seamSlit = new THREE.Mesh(track(new THREE.BoxGeometry(0.92, 0.11, 0.14)), breachMat);
    seamSlit.position.set(cx, -0.42 + (c % 2) * 0.14, 1.08);
    tiltPivot.add(seamSlit);
    breachGlows.push(seamSlit);
  }

  // Clean non-overlapping 3D Engineering Callout Sprites
  const labels: THREE.Sprite[] = [];
  const calloutSpecs: Array<[string, string, number, number, number, string]> = [
    ['16 WATERTIGHT COMPARTMENTS', '15 TRANSVERSE STEEL BULKHEADS', -3.6, 5.75, 0.8, '#e8c476'],
    ['E-DECK BULKHEAD LIMIT', 'BULKHEADS NOT SEALED OVERHEAD', -5.4, 2.35, 1.4, '#ffc658'],
    ['6 FORWARD COMPARTMENTS BREACHED', 'MULTIPLE NARROW HULL SEAM OPENINGS', 7.4, -2.15, 1.4, '#ff7d5a'],
    ['PROGRESSIVE SPILLOVER', 'WATER TOPPING E-DECK BULKHEADS AFT', 3.4, 5.75, 0.8, '#66c8ee'],
  ];
  for (const [t, s, lx, ly, lz, col] of calloutSpecs) {
    const sp = createTitanicLabelSprite(track, t, s, col);
    sp.position.set(lx, ly, lz);
    sp.scale.set(5.4, 1.32, 1);
    tiltPivot.add(sp);
    labels.push(sp);
  }

  return { group, tiltPivot, waterVolumes, breachGlows, bulkheadTopLine, labels };
}

// ============================================================================
// STAGE 6: DEEP-OCEAN ABYSSAL WRECK & MODERN MARITIME SAFETY (SEQ 08)
// ============================================================================

export interface WreckAndLegacyRig {
  group: THREE.Group;
  wreckSubGroup: THREE.Group;
  solasSubGroup: THREE.Group;
  rovLeft: THREE.Group;
  rovRight: THREE.Group;
  searchlightLeft: THREE.SpotLight;
  searchlightRight: THREE.SpotLight;
  marineSnow: THREE.Points;
  radarSweepRing: THREE.Mesh;
  solasNodes: THREE.Group;
}

function buildWreckAndLegacyStage(track: TrackFn): WreckAndLegacyRig {
  const group = new THREE.Group();
  const wreckSubGroup = new THREE.Group();
  const solasSubGroup = new THREE.Group();
  group.add(wreckSubGroup, solasSubGroup);

  // ---- DEEP-OCEAN TITANIC BOW WRECK (3,800 m ABYSSAL SEABED) ----
  const rustTex = createRusticleTexture(track);
  const wreckMat = track(
    new THREE.MeshStandardMaterial({
      map: rustTex,
      color: 0xc29e88,
      roughness: 0.86,
      metalness: 0.22,
    }),
  );
  const siltMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x3b4d5c,
      roughness: 0.94,
      metalness: 0.04,
    }),
  );
  const rusticleMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x6b351c,
      roughness: 0.92,
      metalness: 0.12,
    }),
  );

  // Sculpted Abyssal Seabed Silt Floor
  const seabedGeo = track(new THREE.PlaneGeometry(80, 80, 44, 44));
  seabedGeo.rotateX(-Math.PI / 2);
  const posAttr = seabedGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const z = posAttr.getZ(i);
    const y =
      Math.sin(x * 0.14) * Math.cos(z * 0.12) * 0.45 +
      Math.sin(x * 0.4 + z * 0.3) * 0.16;
    posAttr.setY(i, y - 0.55);
  }
  seabedGeo.computeVertexNormals();
  const seabed = new THREE.Mesh(seabedGeo, siltMat);
  seabed.receiveShadow = true;
  wreckSubGroup.add(seabed);

  // Iconic Upright Titanic Bow Section buried slightly into abyssal seabed
  const bowWreck = new THREE.Group();
  bowWreck.position.set(0, -0.32, -2.5);
  bowWreck.rotation.x = 0.04;
  const wreckHull = new THREE.Mesh(buildHullSectionGeometry(track, 2.0, 13.45, 22), wreckMat);
  wreckHull.position.z = -5.5;
  wreckHull.castShadow = true;
  wreckHull.receiveShadow = true;
  bowWreck.add(wreckHull);

  // Forward anchor chains, capstans, cargo hatch & corroded forecastle railing
  const chainGeo = track(new THREE.BoxGeometry(0.16, 0.08, 3.6));
  for (const sx of [-0.45, 0.45]) {
    const ch = new THREE.Mesh(chainGeo, rusticleMat);
    ch.position.set(sx, 1.72, 4.6);
    bowWreck.add(ch);
  }
  const wreckHatch = new THREE.Mesh(track(new THREE.BoxGeometry(0.92, 0.28, 1.0)), wreckMat);
  wreckHatch.position.set(0, 1.56, 2.6);
  bowWreck.add(wreckHatch);

  // Collapsed foremast resting aft across forward well deck
  const collapsedMast = new THREE.Mesh(track(new THREE.CylinderGeometry(0.04, 0.085, 5.2, 8)), rusticleMat);
  collapsedMast.position.set(0.18, 2.02, 0.7);
  collapsedMast.rotation.x = 1.42;
  collapsedMast.rotation.z = 0.14;
  bowWreck.add(collapsedMast);

  // Iconic Bow Railings + Rusticle stalactites hanging off bow sheer
  const railGeo = track(new THREE.CylinderGeometry(0.015, 0.015, 0.34, 6));
  for (let i = 0; i < 16; i++) {
    const t = i / 15;
    const rz = 4.2 + t * 3.5;
    const rx = (1 - t) * 1.15 + 0.08;
    for (const sx of [-1, 1]) {
      const post = new THREE.Mesh(railGeo, rusticleMat);
      post.position.set(sx * rx, 1.92 + t * 0.22, rz);
      bowWreck.add(post);
      // Hanging rusticle icicle clusters along outer sheer
      if (i % 2 === 0) {
        const rustDrop = new THREE.Mesh(track(new THREE.ConeGeometry(0.065, 0.48 + (i % 3) * 0.16, 6)), rusticleMat);
        rustDrop.rotation.x = Math.PI;
        rustDrop.position.set(sx * (rx + 0.06), 1.48, rz);
        bowWreck.add(rustDrop);
      }
    }
  }
  wreckSubGroup.add(bowWreck);

  // Soft vertical-falloff grayscale alphaMap (Three.js alphaMap reads RGB luminance, not canvas alpha!) so ROV beams dissolve smoothly with zero disc edge
  const beamAlphaTex = makeCanvasTexture(track, 64, 128, (ctx, w, h) => {
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, w, h);
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0.0, '#ffffff');
    grad.addColorStop(0.18, '#909090');
    grad.addColorStop(0.5, '#2c2c2c');
    grad.addColorStop(0.82, '#080808');
    grad.addColorStop(1.0, '#000000');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
  });

  // Dual Submersible / ROV Sleds with Soft Volumetric Searchlight Cones oriented along +Z (matching Object3D.lookAt!)
  const buildRov = (xPos: number): { rov: THREE.Group; light: THREE.SpotLight } => {
    const rov = new THREE.Group();
    const frameMat = track(new THREE.MeshStandardMaterial({ color: 0xc2922a, roughness: 0.42, metalness: 0.42 }));
    const body = new THREE.Mesh(track(new THREE.BoxGeometry(0.46, 0.28, 0.64)), frameMat);
    const lens = new THREE.Mesh(
      track(new THREE.SphereGeometry(0.09, 10, 8)),
      track(new THREE.MeshBasicMaterial({ color: 0xe6f9ff })),
    );
    lens.position.set(0, -0.02, 0.34);

    // Feathered volumetric cyan-white searchlight cone projecting cleanly forward along +Z!
    const coneGeo = track(new THREE.ConeGeometry(2.1, 9.6, 28, 1, true));
    coneGeo.translate(0, -4.8, 0);
    coneGeo.rotateX(-Math.PI / 2);
    const coneMat = track(
      new THREE.MeshBasicMaterial({
        color: 0x8ad8f8,
        alphaMap: beamAlphaTex,
        transparent: true,
        opacity: 0.14,
        side: THREE.FrontSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    const cone = new THREE.Mesh(coneGeo, coneMat);
    cone.position.set(0, -0.02, 0.36);
    rov.add(body, lens, cone);
    rov.position.set(xPos, 3.3, 7.6);

    const light = new THREE.SpotLight(0xc2ecff, 8.2, 34, Math.PI * 0.26, 0.72, 1.0);
    light.position.set(0, 0, 0.35);
    const target = new THREE.Object3D();
    target.position.set(0, -0.5, 9.5);
    rov.add(light, target);
    light.target = target;
    wreckSubGroup.add(rov);
    return { rov, light };
  };

  const leftRov = buildRov(-4.6);
  const rightRov = buildRov(4.4);

  // Controlled abyssal bounce light right over the bow tip so rusticles & bow railings glow warmly & naturally
  const wreckBowBounce = new THREE.PointLight(0x9acae0, 3.2, 18, 1.2);
  wreckBowBounce.position.set(0.5, 3.4, 6.0);
  const wreckRustWarmth = new THREE.PointLight(0xa8643a, 1.6, 12, 1.4);
  wreckRustWarmth.position.set(-0.4, 2.2, 4.8);
  wreckSubGroup.add(wreckBowBounce, wreckRustWarmth);

  // Drifting Deep-Sea Marine Snow Particles
  const snowCount = 340;
  const snowPos = new Float32Array(snowCount * 3);
  const snowRng = seededRandom(1985);
  for (let i = 0; i < snowCount; i++) {
    snowPos[i * 3] = (snowRng() - 0.5) * 28;
    snowPos[i * 3 + 1] = -0.2 + snowRng() * 14;
    snowPos[i * 3 + 2] = -10 + snowRng() * 28;
  }
  const snowGeo = track(new THREE.BufferGeometry());
  snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPos, 3));
  const snowMat = track(
    new THREE.PointsMaterial({
      color: 0xb6d6e6,
      size: 0.085,
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
    }),
  );
  const marineSnow = new THREE.Points(snowGeo, snowMat);
  wreckSubGroup.add(marineSnow);

  // ---- SOLAS 1914 & INTERNATIONAL ICE PATROL MARITIME SAFETY STAGE (early Seq 08) ----
  const solasNodes = new THREE.Group();
  const ringMat = track(
    new THREE.MeshBasicMaterial({ color: 0x76c6e8, transparent: true, opacity: 0.45, side: THREE.DoubleSide }),
  );
  for (const rad of [2.6, 4.4, 6.2]) {
    const r = new THREE.Mesh(track(new THREE.RingGeometry(rad - 0.04, rad + 0.04, 64)), ringMat);
    r.rotation.x = -Math.PI / 2;
    solasNodes.add(r);
  }
  const radarSweepRing = new THREE.Mesh(
    track(new THREE.CircleGeometry(6.2, 48, 0, Math.PI * 0.22)),
    track(
      new THREE.MeshBasicMaterial({
        color: 0x62c4eb,
        transparent: true,
        opacity: 0.16,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    ),
  );
  radarSweepRing.rotation.x = -Math.PI / 2;
  radarSweepRing.position.y = 0.05;
  solasNodes.add(radarSweepRing);

  // Three clean SOLAS maritime pillar plinths (Lifeboat Parity · 24-Hour Radio Watch · International Ice Patrol)
  const safetyLabels: Array<[string, string, number, number, string]> = [
    ['SOLAS 1914 CONVENTION', 'LIFEBOATS FOR ALL ABOARD', -4.2, -1.8, '#e8c476'],
    ['24-HOUR RADIO WATCH', 'CONTINUOUS DISTRESS MONITORING', 0, -4.4, '#76d4f4'],
    ['INTERNATIONAL ICE PATROL', 'NORTH ATLANTIC ICE SURVEILLANCE', 4.2, -1.8, '#9ae0c8'],
  ];
  const nodeOrbMat = track(
    new THREE.MeshStandardMaterial({ color: 0xd9b56c, emissive: new THREE.Color(0x9a7028), emissiveIntensity: 0.65, metalness: 0.6, roughness: 0.28 }),
  );
  for (const [t, s, nx, nz, col] of safetyLabels) {
    const orb = new THREE.Mesh(track(new THREE.OctahedronGeometry(0.42, 1)), nodeOrbMat);
    orb.position.set(nx, 0.72, nz);
    solasNodes.add(orb);
    const sp = createTitanicLabelSprite(track, t, s, col);
    sp.position.set(nx, 2.15, nz);
    sp.scale.set(4.5, 1.12, 1);
    solasNodes.add(sp);
  }
  solasSubGroup.add(solasNodes);

  return {
    group,
    wreckSubGroup,
    solasSubGroup,
    rovLeft: leftRov.rov,
    rovRight: rightRov.rov,
    searchlightLeft: leftRov.light,
    searchlightRight: rightRov.light,
    marineSnow,
    radarSweepRing,
    solasNodes,
  };
}

// ============================================================================
// ICEBERG & RMS CARPATHIA RESCUE VESSEL (SEQ 05, 06, 07)
// ============================================================================

function buildNorthAtlanticIceberg(track: TrackFn): THREE.Group {
  const g = new THREE.Group();
  // Sculpted, weathered North Atlantic glacier (multi-faceted displaced ice mass — natural ridges, snow shoulders & shadowed blue cliffs)
  const buildGlacierChunk = (
    radius: number,
    detail: number,
    sx: number,
    sy: number,
    sz: number,
    seed: number,
    mat: THREE.Material,
  ): THREE.Mesh => {
    const geo = track(new THREE.IcosahedronGeometry(radius, detail));
    const pos = geo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      let vx = pos.getX(i);
      let vy = pos.getY(i);
      let vz = pos.getZ(i);
      const n1 = Math.sin(vx * 1.4 + seed) * Math.cos(vz * 1.2 - seed * 0.7);
      const n2 = Math.sin(vy * 2.1 + vx * 1.7 + seed * 1.3) * 0.5;
      const ridge = 1.0 + n1 * 0.24 + n2 * 0.16;
      vx *= sx * ridge;
      vz *= sz * ridge;
      // Flatten underside slightly and sharpen upper glacier crests naturally
      vy = vy > 0 ? vy * sy * (0.95 + Math.abs(n1) * 0.35) : vy * sy * 0.55;
      pos.setXYZ(i, vx, vy, vz);
    }
    geo.computeVertexNormals();
    return new THREE.Mesh(geo, mat);
  };

  const iceSnowMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xc2dce8,
      roughness: 0.44,
      metalness: 0.04,
      flatShading: true,
    }),
  );
  const iceCliffMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x6c9eb8,
      roughness: 0.34,
      metalness: 0.08,
      flatShading: true,
    }),
  );
  const keelIceMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x265c78,
      roughness: 0.28,
      metalness: 0.1,
      transparent: true,
      opacity: 0.82,
      flatShading: true,
    }),
  );

  const mainMass = buildGlacierChunk(1.85, 2, 1.15, 1.65, 1.55, 1.7, iceSnowMat);
  mainMass.position.set(0.15, 1.25, 0.25);

  const aftPeak = buildGlacierChunk(1.45, 2, 1.05, 1.4, 1.25, 4.3, iceCliffMat);
  aftPeak.position.set(-0.45, 0.95, -1.75);

  const fwdShelf = buildGlacierChunk(1.25, 2, 0.95, 0.85, 1.45, 7.1, iceSnowMat);
  fwdShelf.position.set(0.55, 0.45, 2.2);

  const sideBluff = buildGlacierChunk(1.3, 2, 1.1, 0.95, 1.35, 9.4, iceCliffMat);
  sideBluff.position.set(-1.1, 0.35, 0.65);

  // Submerged underwater glacial ram that sliced Titanic's forward starboard seams
  const underwaterKeel = buildGlacierChunk(2.2, 1, 1.35, 0.72, 1.85, 12.2, keelIceMat);
  underwaterKeel.position.set(-0.85, -1.45, 0.35);

  g.add(mainMass, aftPeak, fwdShelf, sideBluff, underwaterKeel);
  return g;
}

function buildCarpathiaRescueShip(track: TrackFn): THREE.Group {
  // Cunard Line RMS Carpathia — authentic single tall red-and-black funnel steamer with grounded steel hull & illuminated portholes
  const g = new THREE.Group();
  const hullMat = track(new THREE.MeshStandardMaterial({ color: 0x2b3644, roughness: 0.48, metalness: 0.35 }));
  const bootMat = track(new THREE.MeshStandardMaterial({ color: 0x5c2622, roughness: 0.62, metalness: 0.2 }));
  const whiteMat = track(new THREE.MeshStandardMaterial({ color: 0xd6d0c4, roughness: 0.52 }));
  const cunardRedMat = track(new THREE.MeshStandardMaterial({ color: 0xb63628, roughness: 0.46 }));
  const warmLampMat = track(
    new THREE.MeshStandardMaterial({ color: 0xffe6a0, emissive: new THREE.Color(0xffcc68), emissiveIntensity: 1.5 }),
  );

  const hull = new THREE.Mesh(track(new THREE.BoxGeometry(1.78, 1.48, 12.8)), hullMat);
  hull.position.y = 0.24;
  const bootLine = new THREE.Mesh(track(new THREE.BoxGeometry(1.82, 0.28, 12.7)), bootMat);
  bootLine.position.y = -0.35;
  // Tapered forward prow
  const prow = new THREE.Mesh(track(new THREE.ConeGeometry(1.2, 3.6, 4)), hullMat);
  prow.rotation.x = Math.PI / 2;
  prow.rotation.z = Math.PI / 4;
  prow.scale.set(1.02, 1.0, 0.88);
  prow.position.set(0, 0.26, 7.65);

  // Illuminated hull portholes along port & starboard flanks so the dark steel hull reads crisply above the pre-dawn sea!
  const portGeo = track(new THREE.BoxGeometry(1.84, 0.11, 0.18));
  for (let i = -5; i <= 5; i++) {
    const p1 = new THREE.Mesh(portGeo, warmLampMat);
    p1.position.set(0, 0.56, i * 1.05);
    const p2 = new THREE.Mesh(portGeo, warmLampMat);
    p2.position.set(0, 0.18, i * 1.05 + 0.42);
    g.add(p1, p2);
  }

  const superBlock = new THREE.Mesh(track(new THREE.BoxGeometry(1.52, 0.78, 8.6)), whiteMat);
  superBlock.position.set(0, 1.24, -0.2);
  const bridge = new THREE.Mesh(track(new THREE.BoxGeometry(1.72, 0.42, 0.75)), whiteMat);
  bridge.position.set(0, 1.72, 3.8);
  const funnel = new THREE.Mesh(track(new THREE.CylinderGeometry(0.35, 0.39, 2.45, 16)), cunardRedMat);
  funnel.position.set(0, 2.58, 0.3);
  funnel.rotation.x = -0.1;
  const funnelTop = new THREE.Mesh(track(new THREE.CylinderGeometry(0.34, 0.35, 0.5, 16)), hullMat);
  funnelTop.position.set(0, 3.88, 0.16);
  const lampStrip = new THREE.Mesh(track(new THREE.BoxGeometry(1.58, 0.2, 8.1)), warmLampMat);
  lampStrip.position.set(0, 1.28, -0.2);

  // Two tall Cunard masts + rescue searchlight
  for (const mz of [5.2, -5.0]) {
    const mast = new THREE.Mesh(track(new THREE.CylinderGeometry(0.032, 0.065, 4.4, 8)), whiteMat);
    mast.position.set(0, 2.8, mz);
    g.add(mast);
  }
  const rescueLight = new THREE.PointLight(0xffdc92, 3.2, 26, 1.3);
  rescueLight.position.set(0, 2.4, 5.8);
  g.add(hull, bootLine, prow, superBlock, bridge, funnel, funnelTop, lampStrip, rescueLight);
  return g;
}

// ============================================================================
// DYNAMIC SKY DOME, STARFIELD & NORTH ATLANTIC OCEAN
// ============================================================================

export interface TitanicWorldBundle {
  root: THREE.Group;
  skyDome: THREE.Mesh;
  oceanMesh: THREE.Mesh;
  oceanBaseY: Float32Array;
  oceanMat: THREE.MeshStandardMaterial;
  skyMat: THREE.ShaderMaterial;
  starField: THREE.Points;
  ship: TitanicShipRig;
  shipyard: ShipyardRig;
  interiors: InteriorRig;
  voyageMap: VoyageMapRig;
  cutaway: CutawayRig;
  wreckStage: WreckAndLegacyRig;
  iceberg: THREE.Group;
  carpathia: THREE.Group;
  floatingLifeboats: Array<{ group: THREE.Group; baseX: number; baseZ: number; phase: number }>;
  distressFlare: THREE.Mesh;
  distressFlareLight: THREE.PointLight;
}

export function buildTitanicWorld(track: TrackFn): TitanicWorldBundle {
  const root = new THREE.Group();

  // 1. Atmospheric Gradient Sky Dome
  const skyGeo = track(new THREE.SphereGeometry(220, 32, 20));
  const skyMat = track(
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        uTopColor: { value: new THREE.Color(0x1f4b78) },
        uHorizonColor: { value: new THREE.Color(0xdca874) },
        uBottomColor: { value: new THREE.Color(0x0c1e30) },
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
            ? mix(uHorizonColor, uTopColor, pow(clamp(h, 0.0, 1.0), 0.58))
            : mix(uHorizonColor, uBottomColor, pow(clamp(-h * 3.0, 0.0, 1.0), 0.7));
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    }),
  );
  const skyDome = new THREE.Mesh(skyGeo, skyMat);
  root.add(skyDome);

  // 2. Crisp North Atlantic Night Starfield (visible in Seq 05–07)
  const starCount = 650;
  const starPos = new Float32Array(starCount * 3);
  const starRng = seededRandom(19120414);
  for (let i = 0; i < starCount; i++) {
    const theta = starRng() * Math.PI * 2;
    const phi = Math.acos(0.1 + starRng() * 0.9);
    const r = 185;
    starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    starPos[i * 3 + 1] = r * Math.cos(phi);
    starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
  }
  const starGeo = track(new THREE.BufferGeometry());
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  const starMat = track(
    new THREE.PointsMaterial({
      color: 0xdce8f8,
      size: 0.72,
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
    }),
  );
  const starField = new THREE.Points(starGeo, starMat);
  root.add(starField);

  // 3. Expansive Horizon-Reaching Dynamic North Atlantic Ocean Mesh (440 × 440 units with fine wave micro-bump!)
  const oceanGeo = track(new THREE.PlaneGeometry(440, 440, 84, 84));
  oceanGeo.rotateX(-Math.PI / 2);
  const oceanPosAttr = oceanGeo.attributes.position as THREE.BufferAttribute;
  const oceanBaseY = new Float32Array(oceanPosAttr.count);
  for (let i = 0; i < oceanPosAttr.count; i++) {
    oceanBaseY[i] = 0;
  }
  const oceanBumpTex = createOceanBumpTexture(track);
  const oceanMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x1a567d,
      bumpMap: oceanBumpTex,
      bumpScale: 0.34,
      roughness: 0.32,
      metalness: 0.36,
      flatShading: false,
    }),
  );
  const oceanMesh = new THREE.Mesh(oceanGeo, oceanMat);
  oceanMesh.receiveShadow = true;
  root.add(oceanMesh);

  // 4. Master RMS Titanic
  const ship = buildMasterTitanic(track);
  root.add(ship.root);

  // 5. Belfast Shipyard (Seq 02)
  const shipyard = buildBelfastShipyard(track);
  shipyard.group.visible = false;
  root.add(shipyard.group);

  // 6. Grand Staircase & Boiler Room Interiors (Seq 01 & Seq 03)
  // Placed at y = -48 so they never intersect the ocean when active
  const interiors = buildInteriorStages(track);
  interiors.group.position.set(0, -48, 0);
  interiors.group.visible = false;
  root.add(interiors.group);

  // 7. 3D North Atlantic Voyage Map (Seq 04)
  const voyageMap = buildVoyageMap(track);
  voyageMap.group.position.set(0, 32, 0);
  voyageMap.group.visible = false;
  root.add(voyageMap.group);

  // 8. 3D Engineering Hull Cutaway (Seq 05)
  const cutaway = buildEngineeringCutaway(track);
  cutaway.group.position.set(0, 64, 0);
  cutaway.group.visible = false;
  root.add(cutaway.group);

  // 9. Deep-Ocean Abyssal Wreck & SOLAS Safety Stage (Seq 08)
  const wreckStage = buildWreckAndLegacyStage(track);
  wreckStage.group.position.set(0, -96, 0);
  wreckStage.group.visible = false;
  root.add(wreckStage.group);

  // 10. Iceberg & RMS Carpathia
  const iceberg = buildNorthAtlanticIceberg(track);
  iceberg.visible = false;
  root.add(iceberg);

  const carpathia = buildCarpathiaRescueShip(track);
  carpathia.visible = false;
  root.add(carpathia);

  // 11. Floating Clinker-Built Lifeboats on the Dark Atlantic (Seq 06 & 07)
  const floatingLifeboats: Array<{ group: THREE.Group; baseX: number; baseZ: number; phase: number }> = [];
  const boatPlacements: Array<[number, number, number]> = [
    [5.8, 5.2, 0.2],
    [8.2, 1.4, 1.1],
    [6.9, -4.4, 2.3],
    [-6.6, 3.8, 3.1],
    [-8.4, -2.6, 4.2],
    [11.2, -1.8, 5.0],
    [4.4, 9.6, 0.8],
  ];
  for (const [bx, bz, ph] of boatPlacements) {
    const lb = buildLifeboat(track, true);
    lb.scale.setScalar(1.05);
    lb.position.set(bx, 0.02, bz);
    lb.rotation.y = ph * 0.65;
    lb.visible = false;
    root.add(lb);
    floatingLifeboats.push({ group: lb, baseX: bx, baseZ: bz, phase: ph });
  }

  // 12. White Distress Rocket Flare (historically white rockets fired from Titanic in Seq 06)
  const distressFlare = new THREE.Mesh(
    track(new THREE.SphereGeometry(0.24, 10, 8)),
    track(new THREE.MeshBasicMaterial({ color: 0xf4f8ff })),
  );
  distressFlare.visible = false;
  const distressFlareLight = new THREE.PointLight(0xdceeff, 0, 32, 1.4);
  root.add(distressFlare, distressFlareLight);

  return {
    root,
    skyDome,
    oceanMesh,
    oceanBaseY,
    oceanMat,
    skyMat,
    starField,
    ship,
    shipyard,
    interiors,
    voyageMap,
    cutaway,
    wreckStage,
    iceberg,
    carpathia,
    floatingLifeboats,
    distressFlare,
    distressFlareLight,
  };
}
