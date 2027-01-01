import * as THREE from 'three';
import {
  ALEXANDRIA_CHARACTER_REGISTRY,
  type AlexandriaCharacterId,
} from './alexandriaCollision';

// ============================================================================
// PROCEDURAL PBR TEXTURES (ZERO EXTERNAL ASSETS / ZERO 404s)
// ============================================================================
function createCanvasTexture(
  width: number,
  height: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (ctx) draw(ctx, width, height);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

export interface AlexandriaMaterialPack {
  limestone: THREE.MeshStandardMaterial;
  warmMarble: THREE.MeshStandardMaterial;
  terracottaTrim: THREE.MeshStandardMaterial;
  aswanGranite: THREE.MeshStandardMaterial;
  cedarWood: THREE.MeshStandardMaterial;
  darkBronze: THREE.MeshStandardMaterial;
  burnishedGold: THREE.MeshStandardMaterial;
  papyrusWritten: THREE.MeshStandardMaterial;
  papyrusBlank: THREE.MeshStandardMaterial;
  mediterraneanMap: THREE.MeshStandardMaterial;
  bibliothecaGraniteWall: THREE.MeshStandardMaterial;
  bibliothecaGlass: THREE.MeshPhysicalMaterial;
  mediterraneanSea: THREE.MeshStandardMaterial;
  linenSail: THREE.MeshStandardMaterial;
  flameGlow: THREE.MeshBasicMaterial;
  smokeCloud: THREE.MeshStandardMaterial;
  textures: THREE.Texture[];
}

export function createAlexandriaMaterialPack(): AlexandriaMaterialPack {
  const textures: THREE.Texture[] = [];

  const limestoneTex = createCanvasTexture(
    512,
    512,
    (ctx, w, h) => {
      ctx.fillStyle = '#dfd0b4';
      ctx.fillRect(0, 0, w, h);
      const rows = 8;
      const rowH = h / rows;
      for (let r = 0; r < rows; r++) {
        const y = r * rowH;
        const offset = (r % 2) * 64;
        for (let c = -1; c < 5; c++) {
          const x = c * 128 + offset;
          const shade = 212 + ((r * 17 + c * 29) % 22) - 11;
          ctx.fillStyle = `rgb(${shade}, ${shade - 16}, ${shade - 38})`;
          ctx.fillRect(x + 2, y + 2, 124, rowH - 4);
        }
        ctx.strokeStyle = 'rgba(110, 88, 62, 0.32)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }
      // Subtle limestone mineral speckles
      for (let i = 0; i < 1400; i++) {
        const px = (i * 97) % w;
        const py = (i * 53) % h;
        ctx.fillStyle = i % 2 === 0 ? 'rgba(255,248,232,0.14)' : 'rgba(118,94,65,0.11)';
        ctx.fillRect(px, py, 2, 2);
      }
    },
    3,
    3,
  );
  textures.push(limestoneTex);

  const marbleTex = createCanvasTexture(
    512,
    512,
    (ctx, w, h) => {
      ctx.fillStyle = '#f2ebe0';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = 'rgba(162, 146, 128, 0.25)';
      for (let i = 0; i < 24; i++) {
        ctx.lineWidth = 1 + (i % 3);
        ctx.beginPath();
        let x = (i * 41) % w;
        let y = 0;
        ctx.moveTo(x, y);
        while (y < h) {
          y += 32;
          x += Math.sin(y * 0.03 + i) * 18;
          ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
    },
    2,
    2,
  );
  textures.push(marbleTex);

  const graniteTex = createCanvasTexture(
    512,
    512,
    (ctx, w, h) => {
      ctx.fillStyle = '#8b5748';
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 4500; i++) {
        const x = (i * 73) % w;
        const y = (i * 131) % h;
        const pick = i % 4;
        ctx.fillStyle =
          pick === 0
            ? 'rgba(218, 165, 142, 0.35)'
            : pick === 1
              ? 'rgba(42, 28, 26, 0.32)'
              : pick === 2
                ? 'rgba(155, 92, 74, 0.3)'
                : 'rgba(235, 206, 186, 0.2)';
        ctx.fillRect(x, y, 3, 2);
      }
    },
    2,
    2,
  );
  textures.push(graniteTex);

  const papyrusTex = createCanvasTexture(
    512,
    256,
    (ctx, w, h) => {
      ctx.fillStyle = '#e6d1a3';
      ctx.fillRect(0, 0, w, h);
      // Criss-cross Nile papyrus fiber weave
      ctx.strokeStyle = 'rgba(156, 122, 68, 0.22)';
      ctx.lineWidth = 1;
      for (let y = 0; y < h; y += 5) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(142, 108, 56, 0.14)';
      for (let x = 0; x < w; x += 9) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
        ctx.stroke();
      }
      // Three authentic Greek text columns + red rubric heading + geometric diagram
      const colStarts = [28, 182, 338];
      for (let col = 0; col < colStarts.length; col++) {
        const cx = colStarts[col];
        // Rubric title line
        ctx.fillStyle = '#8b2f21';
        ctx.fillRect(cx, 28, 92, 5);
        // Carbon ink Greek calligraphy lines
        ctx.fillStyle = '#2c2218';
        for (let line = 0; line < 14; line++) {
          const ly = 46 + line * 12;
          const lineW = 114 - ((col * 7 + line * 13) % 24);
          if (col === 2 && line >= 5 && line <= 11) continue;
          ctx.fillRect(cx, ly, lineW, 3);
        }
      }
      // Geometric Euclid circle & inscribed triangle diagram in column 3
      ctx.strokeStyle = '#332519';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(395, 146, 36, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(395, 110);
      ctx.lineTo(364, 165);
      ctx.lineTo(426, 165);
      ctx.closePath();
      ctx.stroke();
    },
    1,
    1,
  );
  textures.push(papyrusTex);

  const mapTex = createCanvasTexture(
    512,
    256,
    (ctx, w, h) => {
      // Ancient Eratosthenian Mediterranean parchment map
      ctx.fillStyle = '#d9c496';
      ctx.fillRect(0, 0, w, h);
      // Mediterranean Sea basin
      ctx.fillStyle = '#6c8b96';
      ctx.beginPath();
      ctx.moveTo(40, 128);
      ctx.bezierCurveTo(110, 72, 240, 88, 340, 92);
      ctx.bezierCurveTo(420, 98, 455, 125, 445, 162);
      ctx.bezierCurveTo(360, 185, 220, 168, 120, 165);
      ctx.closePath();
      ctx.fill();
      // Nile river running south to Syene
      ctx.strokeStyle = '#537b8a';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(365, 162);
      ctx.quadraticCurveTo(368, 205, 362, 248);
      ctx.stroke();
      // Parallels & meridians (Eratosthenes' diaphragm grid)
      ctx.strokeStyle = 'rgba(128, 46, 26, 0.55)';
      ctx.lineWidth = 1.6;
      for (let x = 64; x < w; x += 64) {
        ctx.beginPath();
        ctx.moveTo(x, 12);
        ctx.lineTo(x, h - 12);
        ctx.stroke();
      }
      for (let y = 42; y < h; y += 44) {
        ctx.beginPath();
        ctx.moveTo(16, y);
        ctx.lineTo(w - 16, y);
        ctx.stroke();
      }
      // Alexandria & Syene markers
      ctx.fillStyle = '#9c251b';
      ctx.beginPath();
      ctx.arc(365, 162, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(363, 228, 6, 0, Math.PI * 2);
      ctx.fill();
    },
    1,
    1,
  );
  textures.push(mapTex);

  // Iconic Bibliotheca Alexandrina Aswan Granite Wall carved with world scripts
  const bibWallTex = createCanvasTexture(
    1024,
    256,
    (ctx, w, h) => {
      ctx.fillStyle = '#9c8b79';
      ctx.fillRect(0, 0, w, h);
      // Granite ashlar blocks
      for (let row = 0; row < 4; row++) {
        for (let col = 0; col < 12; col++) {
          const shade = 142 + ((row * 19 + col * 31) % 24) - 12;
          ctx.fillStyle = `rgb(${shade + 12}, ${shade}, ${shade - 12})`;
          ctx.fillRect(col * 86 + 2, row * 64 + 2, 82, 60);
        }
      }
      // Carved multicultural scripts across human civilisations (Greek, Arabic, Egyptian, Latin, CJK)
      const glyphs = ['Α', 'Ω', 'Σ', 'Δ', 'Ψ', 'ع', 'م', 'س', 'ق', 'A', 'E', 'M', '文', '知', '書', '☉', '☥', 'Φ'];
      ctx.font = 'bold 34px serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (let row = 0; row < 4; row++) {
        for (let col = 0; col < 18; col++) {
          const g = glyphs[(row * 7 + col * 5) % glyphs.length];
          const gx = 28 + col * 56;
          const gy = 32 + row * 64;
          ctx.fillStyle = 'rgba(42, 34, 28, 0.52)';
          ctx.fillText(g, gx + 1.5, gy + 1.5);
          ctx.fillStyle = 'rgba(232, 222, 206, 0.45)';
          ctx.fillText(g, gx, gy);
        }
      }
    },
    3,
    1,
  );
  textures.push(bibWallTex);

  const seaTex = createCanvasTexture(
    512,
    512,
    (ctx, w, h) => {
      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, '#0f4c6c');
      grad.addColorStop(0.5, '#176285');
      grad.addColorStop(1, '#115171');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = 'rgba(182, 228, 245, 0.16)';
      ctx.lineWidth = 2;
      for (let y = 0; y < h; y += 16) {
        ctx.beginPath();
        for (let x = 0; x <= w; x += 24) {
          const wy = y + Math.sin(x * 0.04 + y * 0.1) * 4;
          if (x === 0) ctx.moveTo(x, wy);
          else ctx.lineTo(x, wy);
        }
        ctx.stroke();
      }
    },
    8,
    8,
  );
  textures.push(seaTex);

  return {
    limestone: new THREE.MeshStandardMaterial({
      map: limestoneTex,
      roughness: 0.78,
      metalness: 0.02,
    }),
    warmMarble: new THREE.MeshStandardMaterial({
      map: marbleTex,
      roughness: 0.32,
      metalness: 0.04,
    }),
    terracottaTrim: new THREE.MeshStandardMaterial({
      color: 0xa64930,
      roughness: 0.68,
      metalness: 0.04,
    }),
    aswanGranite: new THREE.MeshStandardMaterial({
      map: graniteTex,
      roughness: 0.52,
      metalness: 0.08,
    }),
    cedarWood: new THREE.MeshStandardMaterial({
      color: 0x6b4125,
      roughness: 0.62,
      metalness: 0.04,
    }),
    darkBronze: new THREE.MeshStandardMaterial({
      color: 0x5c4a32,
      roughness: 0.34,
      metalness: 0.86,
    }),
    burnishedGold: new THREE.MeshStandardMaterial({
      color: 0xd8a84e,
      roughness: 0.22,
      metalness: 0.92,
    }),
    papyrusWritten: new THREE.MeshStandardMaterial({
      map: papyrusTex,
      roughness: 0.85,
      metalness: 0.0,
      side: THREE.DoubleSide,
    }),
    papyrusBlank: new THREE.MeshStandardMaterial({
      color: 0xe6d4aa,
      roughness: 0.86,
      metalness: 0.0,
    }),
    mediterraneanMap: new THREE.MeshStandardMaterial({
      map: mapTex,
      roughness: 0.78,
      metalness: 0.02,
    }),
    bibliothecaGraniteWall: new THREE.MeshStandardMaterial({
      map: bibWallTex,
      roughness: 0.58,
      metalness: 0.06,
    }),
    bibliothecaGlass: new THREE.MeshPhysicalMaterial({
      color: 0x8ec3df,
      roughness: 0.14,
      metalness: 0.22,
      clearcoat: 0.9,
      clearcoatRoughness: 0.1,
    }),
    mediterraneanSea: new THREE.MeshStandardMaterial({
      map: seaTex,
      roughness: 0.24,
      metalness: 0.18,
    }),
    linenSail: new THREE.MeshStandardMaterial({
      color: 0xf1e7d2,
      roughness: 0.88,
      metalness: 0.0,
      side: THREE.DoubleSide,
    }),
    flameGlow: new THREE.MeshBasicMaterial({
      color: 0xff8d24,
      transparent: true,
      opacity: 0.92,
    }),
    smokeCloud: new THREE.MeshStandardMaterial({
      color: 0x3b3531,
      roughness: 0.96,
      metalness: 0.0,
      transparent: true,
      opacity: 0.62,
      depthWrite: false,
    }),
    textures,
  };
}

// ============================================================================
// COMPOSITE PROCEDURAL MODELS (3-12 PARTS, GROUNDED BOTTOM-CENTER PIVOTS)
// ============================================================================
export function buildClassicalColumn(
  mats: AlexandriaMaterialPack,
  height: number,
  radius: number,
  style: 'doric' | 'lotus-corinthian' | 'granite' = 'lotus-corinthian',
): THREE.Group {
  const g = new THREE.Group();
  const shaftMat = style === 'granite' ? mats.aswanGranite : mats.warmMarble;

  // Plinth & torus base
  const plinth = new THREE.Mesh(
    new THREE.BoxGeometry(radius * 2.7, height * 0.06, radius * 2.7),
    mats.limestone,
  );
  plinth.position.y = height * 0.03;
  g.add(plinth);

  const torus = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 1.18, radius * 1.28, height * 0.05, 16),
    mats.warmMarble,
  );
  torus.position.y = height * 0.085;
  g.add(torus);

  // Tapering fluted shaft
  const shaftH = height * 0.78;
  const shaft = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.86, radius, shaftH, 16),
    shaftMat,
  );
  shaft.position.y = height * 0.11 + shaftH * 0.5;
  g.add(shaft);

  // Capital (Egyptian lotus-papyrus flare or Greek echinus + abacus)
  const capY = height * 0.9;
  const bell = new THREE.Mesh(
    new THREE.CylinderGeometry(
      style === 'lotus-corinthian' ? radius * 1.48 : radius * 1.26,
      radius * 0.88,
      height * 0.09,
      14,
    ),
    style === 'lotus-corinthian' ? mats.limestone : mats.warmMarble,
  );
  bell.position.y = capY;
  g.add(bell);

  if (style === 'lotus-corinthian') {
    const collar = new THREE.Mesh(
      new THREE.TorusGeometry(radius * 0.92, radius * 0.11, 8, 16),
      mats.burnishedGold,
    );
    collar.rotation.x = Math.PI / 2;
    collar.position.y = capY - height * 0.04;
    g.add(collar);
  }

  const abacus = new THREE.Mesh(
    new THREE.BoxGeometry(radius * 2.75, height * 0.055, radius * 2.75),
    mats.limestone,
  );
  abacus.position.y = height * 0.972;
  g.add(abacus);

  return g;
}

export function buildHellenisticShip(
  mats: AlexandriaMaterialPack,
  scale = 1.0,
  burning = false,
): THREE.Group {
  const ship = new THREE.Group();

  // Curved cedar hull (bottom at y = 0 waterline)
  const hull = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.05, 6.2), mats.cedarWood);
  hull.position.y = 0.48;
  ship.add(hull);

  // Tapered prow & raised curved sternpost
  const prow = new THREE.Mesh(new THREE.ConeGeometry(1.15, 2.3, 6), mats.cedarWood);
  prow.rotation.x = Math.PI / 2;
  prow.scale.set(0.95, 1.0, 0.52);
  prow.position.set(0, 0.55, 4.15);
  ship.add(prow);

  const stern = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.4, 1.4), mats.terracottaTrim);
  stern.position.set(0, 0.92, -3.1);
  ship.add(stern);

  // Deck planking & cargo amphorae / scroll capsae
  const deck = new THREE.Mesh(new THREE.BoxGeometry(1.96, 0.14, 5.4), mats.limestone);
  deck.position.y = 1.04;
  ship.add(deck);

  for (let i = 0; i < 4; i++) {
    const capsa = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.62, 10), mats.terracottaTrim);
    capsa.position.set((i % 2 === 0 ? -0.46 : 0.46), 1.42, -1.2 + Math.floor(i / 2) * 0.9);
    ship.add(capsa);
  }

  // Main mast & yardarm
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.15, 5.2, 8), mats.cedarWood);
  mast.position.set(0, 3.6, 0.3);
  ship.add(mast);

  const yard = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 4.8, 8), mats.cedarWood);
  yard.rotation.z = Math.PI / 2;
  yard.position.set(0, 5.1, 0.35);
  ship.add(yard);

  // Billowing square Mediterranean linen sail
  const sailGeo = new THREE.PlaneGeometry(4.4, 3.2, 8, 6);
  const pos = sailGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const px = pos.getX(i);
    const py = pos.getY(i);
    const bulge = Math.cos((px / 4.4) * Math.PI) * Math.cos((py / 3.2) * Math.PI) * 0.65;
    pos.setZ(i, bulge);
  }
  sailGeo.computeVertexNormals();
  const sail = new THREE.Mesh(sailGeo, mats.linenSail);
  sail.position.set(0, 3.6, 0.48);
  ship.add(sail);

  if (burning) {
    const flameCore = new THREE.Mesh(new THREE.ConeGeometry(0.95, 2.8, 8), mats.flameGlow);
    flameCore.position.set(0.1, 2.5, 0.4);
    flameCore.name = 'ship-flame';
    ship.add(flameCore);

    const smoke = new THREE.Mesh(new THREE.DodecahedronGeometry(1.4, 1), mats.smokeCloud);
    smoke.position.set(0.2, 4.8, 0.2);
    smoke.name = 'ship-smoke';
    ship.add(smoke);
  }

  ship.scale.setScalar(scale);
  return ship;
}

export function buildPharosLighthouse(mats: AlexandriaMaterialPack): THREE.Group {
  const pharos = new THREE.Group();

  // Rocky limestone Pharos island promontory
  const island = new THREE.Mesh(new THREE.CylinderGeometry(8.5, 11.2, 2.2, 16), mats.limestone);
  island.position.y = 0.8;
  pharos.add(island);

  // Fortified seawall court around base
  const fort = new THREE.Mesh(new THREE.BoxGeometry(10.6, 2.2, 10.6), mats.limestone);
  fort.position.y = 2.7;
  pharos.add(fort);

  // Tier 1: Monumental tapering square limestone shaft
  const tier1 = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 4.5, 12.5, 4), mats.warmMarble);
  tier1.rotation.y = Math.PI / 4;
  tier1.position.y = 9.9;
  pharos.add(tier1);

  const cornice1 = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.65, 5.6), mats.terracottaTrim);
  cornice1.position.y = 16.3;
  pharos.add(cornice1);

  // Four bronze corner Triton statues
  for (const [cx, cz] of [
    [-2.4, -2.4],
    [2.4, -2.4],
    [-2.4, 2.4],
    [2.4, 2.4],
  ]) {
    const triton = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.3, 1.4, 8), mats.darkBronze);
    triton.position.set(cx, 17.3, cz);
    pharos.add(triton);
  }

  // Tier 2: Octagonal limestone tower
  const tier2 = new THREE.Mesh(new THREE.CylinderGeometry(2.15, 2.65, 7.2, 8), mats.warmMarble);
  tier2.position.y = 20.1;
  pharos.add(tier2);

  const cornice2 = new THREE.Mesh(new THREE.CylinderGeometry(2.45, 2.45, 0.5, 8), mats.limestone);
  cornice2.position.y = 23.9;
  pharos.add(cornice2);

  // Tier 3: Open cylindrical colonnaded fire-lantern
  for (let i = 0; i < 8; i++) {
    const ang = (i / 8) * Math.PI * 2;
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 3.8, 8), mats.aswanGranite);
    col.position.set(Math.cos(ang) * 1.65, 26.0, Math.sin(ang) * 1.65);
    pharos.add(col);
  }

  // Parabolic bronze mirror & glowing beacon fire inside lantern
  const beaconFire = new THREE.Mesh(
    new THREE.SphereGeometry(0.95, 14, 12),
    new THREE.MeshBasicMaterial({ color: 0xffd27a }),
  );
  beaconFire.position.y = 25.8;
  beaconFire.name = 'pharos-beacon';
  pharos.add(beaconFire);

  // Cupola dome & bronze Zeus Soter / Poseidon finial
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(1.9, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.55),
    mats.darkBronze,
  );
  dome.position.y = 27.8;
  pharos.add(dome);

  const finial = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.42, 2.6, 10), mats.burnishedGold);
  finial.position.y = 30.6;
  pharos.add(finial);

  return pharos;
}

export function buildPapyrusScrollAsset(
  mats: AlexandriaMaterialPack,
  unrolled = false,
): THREE.Group {
  const g = new THREE.Group();
  if (!unrolled) {
    // Rolled papyrus kylindros with cedar umbilicus rods & hanging crimson sillybos tag
    const roll = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.52, 12), mats.papyrusBlank);
    roll.rotation.z = Math.PI / 2;
    roll.position.y = 0.06;
    g.add(roll);

    for (const sx of [-0.28, 0.28]) {
      const knob = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 8), mats.cedarWood);
      knob.position.set(sx, 0.06, 0);
      g.add(knob);
    }

    const tag = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.14, 0.012), mats.terracottaTrim);
    tag.position.set(0.31, 0.02, 0.04);
    tag.rotation.z = -0.22;
    g.add(tag);
    return g;
  }

  // Open papyrus scroll with two wooden rollers & written Greek columns
  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(1.05, 0.56), mats.papyrusWritten);
  sheet.rotation.x = -Math.PI / 2;
  sheet.position.y = 0.03;
  g.add(sheet);

  for (const sx of [-0.54, 0.54]) {
    const roller = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.62, 12), mats.papyrusBlank);
    roller.rotation.x = Math.PI / 2;
    roller.position.set(sx, 0.055, 0);
    g.add(roller);

    for (const sz of [-0.34, 0.34]) {
      const tip = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 8), mats.cedarWood);
      tip.position.set(sx, 0.055, sz);
      g.add(tip);
    }
  }
  return g;
}

export function buildAlexandriaHumanRig(
  id: AlexandriaCharacterId,
  mats: AlexandriaMaterialPack,
): THREE.Group {
  const spec = ALEXANDRIA_CHARACTER_REGISTRY[id];
  const root = new THREE.Group();
  root.name = `actor-${id}`;

  const tunicMat = new THREE.MeshStandardMaterial({ color: spec.tunicColor, roughness: 0.84 });
  const cloakMat = new THREE.MeshStandardMaterial({ color: spec.cloakColor, roughness: 0.78 });
  const skinMat = new THREE.MeshStandardMaterial({ color: spec.skinColor, roughness: 0.62 });
  const hairMat = new THREE.MeshStandardMaterial({ color: spec.hairColor, roughness: 0.75 });

  const s = spec.heightM / 1.75;

  // Anatomical lower limbs with articulated ankles, sculpted feet and fitted leather sandals.
  const leatherMat = new THREE.MeshStandardMaterial({ color: 0x5a3824, roughness: 0.88 });
  const soleMat = new THREE.MeshStandardMaterial({ color: 0x38251b, roughness: 0.96 });
  const buildLowerLimb = (side: 'left' | 'right', x: number) => {
    const leg = new THREE.Group();
    leg.name = `${side}-leg`;
    leg.position.set(x * s, 0.49 * s, 0);
    const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.061 * s, 0.047 * s, 0.43 * s, 12), skinMat);
    shin.position.y = -0.215 * s;
    leg.add(shin);
    const ankle = new THREE.Group();
    ankle.name = `${side}-ankle`;
    ankle.position.set(0, -0.425 * s, 0.005 * s);
    leg.add(ankle);

    const foot = new THREE.Group();
    foot.name = `${side}-foot`;
    ankle.add(foot);
    const heel = new THREE.Mesh(new THREE.SphereGeometry(0.061 * s, 12, 10), skinMat);
    heel.scale.set(0.82, 0.78, 0.9);
    heel.position.set(0, -0.015 * s, 0.025 * s);
    foot.add(heel);
    const instep = new THREE.Mesh(new THREE.SphereGeometry(0.075 * s, 14, 10), skinMat);
    instep.scale.set(0.78, 0.7, 1.65);
    instep.position.set(0, -0.018 * s, 0.105 * s);
    foot.add(instep);
    const toes = new THREE.Mesh(new THREE.SphereGeometry(0.064 * s, 14, 10), skinMat);
    toes.scale.set(1.0, 0.48, 0.72);
    toes.position.set(0, -0.022 * s, 0.205 * s);
    foot.add(toes);

    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.145 * s, 0.025 * s, 0.34 * s), soleMat);
    sole.position.set(0, -0.052 * s, 0.105 * s);
    foot.add(sole);
    const strapAcrossInstep = new THREE.Mesh(new THREE.BoxGeometry(0.155 * s, 0.025 * s, 0.035 * s), leatherMat);
    strapAcrossInstep.position.set(0, 0.015 * s, 0.11 * s);
    foot.add(strapAcrossInstep);
    const toeStrap = new THREE.Mesh(new THREE.BoxGeometry(0.145 * s, 0.022 * s, 0.03 * s), leatherMat);
    toeStrap.position.set(0, 0.012 * s, 0.205 * s);
    foot.add(toeStrap);
    for (const strapSide of [-1, 1]) {
      const sideStrap = new THREE.Mesh(new THREE.BoxGeometry(0.025 * s, 0.025 * s, 0.13 * s), leatherMat);
      sideStrap.position.set(strapSide * 0.061 * s, 0.006 * s, 0.12 * s);
      foot.add(sideStrap);
    }
    root.add(leg);
    return { leg, ankle, foot };
  };
  const leftLimb = buildLowerLimb('left', -0.105);
  const rightLimb = buildLowerLimb('right', 0.105);
  const leftLeg = leftLimb.leg;
  const rightLeg = rightLimb.leg;

  // Draped chiton lower & sculpted torso with rounded shoulders & neck
  const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.28, 0.72 * s, 14), tunicMat);
  skirt.position.y = 0.62 * s;
  root.add(skirt);

  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.19, 0.44 * s, 18), tunicMat);
  torso.name = 'torso';
  torso.position.y = 1.14 * s;
  root.add(torso);

  // Subtle garment pleats add a more tailored, layered silhouette without noisy detail.
  for (let pleat = 0; pleat < 8; pleat++) {
    const angle = (pleat / 8) * Math.PI * 2;
    const fold = new THREE.Mesh(new THREE.BoxGeometry(0.018 * s, 0.58 * s, 0.018 * s), cloakMat);
    fold.position.set(Math.cos(angle) * 0.205 * s, 0.68 * s, Math.sin(angle) * 0.205 * s);
    fold.rotation.y = -angle;
    root.add(fold);
  }

  const shoulders = new THREE.Mesh(new THREE.SphereGeometry(0.23 * s, 14, 10), tunicMat);
  shoulders.scale.set(1.18, 0.56, 0.78);
  shoulders.position.y = 1.36 * s;
  root.add(shoulders);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.062 * s, 0.072 * s, 0.13 * s, 10), skinMat);
  neck.position.y = 1.46 * s;
  root.add(neck);

  // Tailored layered himation panel: a shaped, double-sided drape with controlled fold channels.
  const cloakGroup = new THREE.Group();
  cloakGroup.name = 'garment-cloak';
  const clothGeometry = new THREE.PlaneGeometry(0.66 * s, 0.86 * s, 16, 20);
  const clothPositions = clothGeometry.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < clothPositions.count; i++) {
    const x = clothPositions.getX(i);
    const y = clothPositions.getY(i);
    const fold = Math.cos((x / (0.66 * s)) * Math.PI * 8) * 0.018 * s;
    const drape = 0.045 * s * Math.sin((y / (0.86 * s) + 0.5) * Math.PI);
    clothPositions.setZ(i, fold + drape);
  }
  clothGeometry.computeVertexNormals();
  const drapeMaterial = cloakMat.clone();
  drapeMaterial.side = THREE.DoubleSide;
  const cloakPanel = new THREE.Mesh(clothGeometry, drapeMaterial);
  cloakPanel.name = 'himation-front-panel';
  cloakPanel.position.set(-0.11 * s, 1.02 * s, 0.205 * s);
  cloakPanel.rotation.z = -0.18;
  cloakGroup.add(cloakPanel);

  const mantleWrap = new THREE.Mesh(
    new THREE.TorusGeometry(0.205 * s, 0.045 * s, 10, 32, Math.PI * 1.65),
    drapeMaterial,
  );
  mantleWrap.name = 'himation-shoulder-wrap';
  mantleWrap.position.set(-0.06 * s, 1.35 * s, 0.015 * s);
  mantleWrap.rotation.set(Math.PI * 0.48, 0.15, -0.42);
  cloakGroup.add(mantleWrap);
  root.add(cloakGroup);

  // Sculpted head, facial landmarks and hair share one pivot for coherent head animation.
  const headRig = new THREE.Group();
  headRig.name = 'head';
  headRig.position.y = 1.6 * s;
  root.add(headRig);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.132 * s, 18, 16), skinMat);
  head.name = 'head-mesh';
  head.scale.set(0.92, 1.06, 0.96);
  headRig.add(head);

  const hair = new THREE.Mesh(
    new THREE.SphereGeometry(0.142 * s, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.62),
    hairMat,
  );
  hair.name = 'hair-cap';
  hair.position.set(0, 0.03 * s, -0.02 * s);
  headRig.add(hair);

  // Restrained facial landmarks and ears remain attached to the moving head pivot.
  const faceDetailMat = new THREE.MeshStandardMaterial({ color: 0x30251f, roughness: 0.72 });
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0x211b18, roughness: 0.42 });
  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.034 * s, 10, 8), skinMat);
    ear.position.set(side * 0.122 * s, -0.01 * s, -0.005 * s);
    headRig.add(ear);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.014 * s, 8, 6), eyeMat);
    eye.position.set(side * 0.047 * s, 0.025 * s, 0.116 * s);
    headRig.add(eye);
  }
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.025 * s, 8, 8), skinMat);
  nose.scale.set(0.72, 1.35, 0.72);
  nose.position.set(0, -0.01 * s, 0.132 * s);
  headRig.add(nose);
  const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.055 * s, 0.009 * s, 0.012 * s), faceDetailMat);
  mouth.position.set(0, -0.045 * s, 0.118 * s);
  headRig.add(mouth);

  if (id === 'CHAR_HYPATIA_006') {
    // Restrained late-antique braided/bound hairstyle; not a claim of portrait likeness.
    for (const side of [-1, 1]) {
      const coil = new THREE.Mesh(new THREE.SphereGeometry(0.075 * s, 12, 10), hairMat);
      coil.position.set(side * 0.13 * s, -0.04 * s, -0.055 * s);
      headRig.add(coil);
    }
    const backHair = new THREE.Mesh(new THREE.SphereGeometry(0.12 * s, 12, 10), hairMat);
    backHair.scale.set(1.0, 1.35, 0.62);
    backHair.position.set(0, -0.12 * s, -0.09 * s);
    headRig.add(backHair);
  }

  // Articulated arms with character-specific scholarly prop
  const leftArm = new THREE.Group();
  leftArm.name = 'left-arm';
  leftArm.position.set(-0.26, 1.32 * s, 0);
  const armL = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.044, 0.46 * s, 8), skinMat);
  armL.position.y = -0.22 * s;
  leftArm.add(armL);
  const buildHand = (name: string, parent: THREE.Group, side: -1 | 1) => {
    const hand = new THREE.Group();
    hand.name = name;
    hand.position.set(0, -0.455 * s, 0.015 * s);
    parent.add(hand);
    const palm = new THREE.Mesh(new THREE.SphereGeometry(0.052 * s, 14, 10), skinMat);
    palm.name = `${name}-palm`;
    palm.scale.set(0.88, 0.62, 0.48);
    hand.add(palm);
    for (let finger = 0; finger < 4; finger++) {
      const spread = (finger - 1.5) * 0.024 * s;
      const length = (0.075 - Math.abs(finger - 1.5) * 0.009) * s;
      const digit = new THREE.Mesh(new THREE.CapsuleGeometry(0.012 * s, length, 3, 6), skinMat);
      digit.name = `${name}-finger-${finger + 1}`;
      digit.position.set(spread, -0.018 * s, 0.044 * s);
      digit.rotation.x = -0.25;
      hand.add(digit);
    }
    const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.014 * s, 0.052 * s, 3, 6), skinMat);
    thumb.name = `${name}-thumb`;
    thumb.position.set(side * 0.052 * s, -0.004 * s, 0.025 * s);
    thumb.rotation.set(0.2, 0, side * -0.72);
    hand.add(thumb);
    return hand;
  };

  buildHand('left-hand', leftArm, -1);
  root.add(leftArm);

  const rightArm = new THREE.Group();
  rightArm.name = 'right-arm';
  rightArm.position.set(0.26 * s, 1.32 * s, 0);
  const armR = new THREE.Mesh(new THREE.CylinderGeometry(0.052 * s, 0.044 * s, 0.46 * s, 10), skinMat);
  armR.position.y = -0.22 * s;
  rightArm.add(armR);
  const rightHand = buildHand('right-hand', rightArm, 1);

  if (spec.prop === 'scroll') {
    const scroll = buildPapyrusScrollAsset(mats, false);
    scroll.scale.setScalar(0.65);
    scroll.position.set(0, -0.015 * s, 0.075 * s);
    rightArm.add(scroll);
  } else if (spec.prop === 'capsa') {
    const capsa = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.42, 12), mats.cedarWood);
    capsa.position.set(0, -0.005 * s, 0.085 * s);
    rightArm.add(capsa);
  } else if (spec.prop === 'staff') {
    const staff = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 1.65 * s, 8), mats.burnishedGold);
    staff.position.set(0.012 * s, -0.02 * s, 0.10 * s);
    rightArm.add(staff);
  } else if (spec.prop === 'reed-pen') {
    const pen = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.008, 0.28, 6), mats.cedarWood);
    pen.rotation.x = Math.PI * 0.35;
    pen.position.set(0, -0.005 * s, 0.085 * s);
    rightArm.add(pen);
  } else {
    const tablet = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.32, 0.03), mats.cedarWood);
    tablet.position.set(0, -0.005 * s, 0.085 * s);
    tablet.rotation.x = -0.4;
    rightArm.add(tablet);
  }

  root.add(rightArm);
  // Stable interaction anchors are consumed by pose/QA tooling and remain local to the rig.
  rightHand.userData.gripPoint = new THREE.Vector3(0, 0, 0.075 * s);
  rightHand.userData.gripType = spec.prop;
  root.userData.interactionAnchors = { rightHand: rightHand.name, leftHand: 'left-hand', leftFoot: 'left-foot', rightFoot: 'right-foot' };
  return root;
}

// ============================================================================
// STAGE 1: MASTER ALEXANDRIA CITY & HARBOUR (SEQ 01, SEQ 04A, SEQ 06)
// ============================================================================
export interface AlexandriaCityStage {
  group: THREE.Group;
  ships: THREE.Group[];
  fireGroup: THREE.Group;
  beacon: THREE.Object3D | null;
}

export function buildMasterAlexandriaCity(mats: AlexandriaMaterialPack): AlexandriaCityStage {
  const group = new THREE.Group();

  // Vast Mediterranean Sea extending smoothly toward horizon fog
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(360, 360), mats.mediterraneanSea);
  sea.rotation.x = -Math.PI / 2;
  sea.position.y = 0;
  group.add(sea);

  // Curved mainland coast & Royal Brucheion peninsula
  const coast = new THREE.Mesh(new THREE.BoxGeometry(92, 1.8, 48), mats.limestone);
  coast.position.set(4, 0.65, 22);
  group.add(coast);

  // Heptastadion stone causeway linking mainland to Pharos Island
  const causeway = new THREE.Mesh(new THREE.BoxGeometry(4.4, 1.4, 24), mats.limestone);
  causeway.position.set(-18, 0.55, -8);
  causeway.rotation.y = 0.25;
  group.add(causeway);

  // Monumental Pharos Lighthouse on Pharos Island
  const pharos = buildPharosLighthouse(mats);
  pharos.position.set(-22, 0, -21);
  pharos.scale.setScalar(0.86);
  group.add(pharos);
  const beacon = pharos.getObjectByName('pharos-beacon') ?? null;

  // Curved Great Harbour mole & stone quay pier
  const pierEast = new THREE.Mesh(new THREE.BoxGeometry(4.8, 1.4, 20), mats.limestone);
  pierEast.position.set(22, 0.55, -4);
  pierEast.rotation.y = -0.35;
  group.add(pierEast);

  // Brucheion Royal Quarter elevated marble terrace & Mouseion portico
  const royalPlinth = new THREE.Mesh(new THREE.BoxGeometry(30, 2.6, 20), mats.warmMarble);
  royalPlinth.position.set(2, 2.6, 13.5);
  group.add(royalPlinth);

  // Monumental approach steps up to the Royal Quarter terrace
  for (let st = 0; st < 4; st++) {
    const step = new THREE.Mesh(new THREE.BoxGeometry(16, 0.45, 1.1), mats.warmMarble);
    step.position.set(2, 1.65 + st * 0.45, 4.2 + st * 0.8);
    group.add(step);
  }

  // Hero Mouseion & Royal Library colonnaded portico facade with true classical entablature & triangular pediment
  const mouseionBody = new THREE.Mesh(new THREE.BoxGeometry(18.2, 6.2, 11.4), mats.limestone);
  mouseionBody.position.set(2, 7.0, 14.8);
  group.add(mouseionBody);

  for (let i = 0; i < 8; i++) {
    const col = buildClassicalColumn(mats, 5.8, 0.38, 'lotus-corinthian');
    col.position.set(-5.8 + i * 2.22, 3.9, 8.6);
    group.add(col);
  }

  // Architrave + painted terracotta frieze + cornice spanning cleanly over all 8 columns
  const architrave = new THREE.Mesh(new THREE.BoxGeometry(19.2, 0.72, 13.4), mats.warmMarble);
  architrave.position.set(2, 10.05, 14.2);
  group.add(architrave);
  const friezeBand = new THREE.Mesh(new THREE.BoxGeometry(19.4, 0.52, 13.6), mats.terracottaTrim);
  friezeBand.position.set(2, 10.65, 14.2);
  group.add(friezeBand);

  // Extruded triangular Greek pediment & pitched terracotta roof
  const pedShape = new THREE.Shape();
  pedShape.moveTo(-9.8, 0);
  pedShape.lineTo(9.8, 0);
  pedShape.lineTo(0, 2.85);
  pedShape.closePath();
  const pedGeo = new THREE.ExtrudeGeometry(pedShape, { depth: 13.8, bevelEnabled: false });
  pedGeo.translate(0, 0, -6.9);
  const pedMesh = new THREE.Mesh(pedGeo, mats.limestone);
  pedMesh.position.set(2, 10.9, 14.2);
  group.add(pedMesh);

  // Pitched terracotta roof slabs resting cleanly on the pediment slopes
  for (const side of [-1, 1]) {
    const slope = new THREE.Mesh(new THREE.BoxGeometry(10.5, 0.32, 14.4), mats.terracottaTrim);
    slope.position.set(2 + side * 4.95, 12.42, 14.2);
    slope.rotation.z = -side * 0.283;
    group.add(slope);
  }

  // Surrounding Ptolemaic city blocks (hippodamian grid streets & limestone roofs)
  const blocks: [number, number, number, number, number][] = [
    [-19, 10, 8.5, 4.8, 6.8],
    [-18, 19, 10, 5.4, 7.5],
    [-10, 23, 9.5, 4.6, 7.2],
    [16, 11, 8.2, 5.2, 7.4],
    [25, 14, 9.4, 4.8, 8.2],
    [18, 22, 10.5, 5.8, 7.8],
    [3, 27, 13.0, 5.2, 8.0],
    [-28, 14, 9.0, 4.2, 7.5],
    [31, 20, 8.5, 4.4, 7.6],
  ];
  for (const [bx, bz, bw, bh, bd] of blocks) {
    const bldg = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), mats.limestone);
    bldg.position.set(bx, 1.5 + bh * 0.5, bz);
    group.add(bldg);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(bw + 0.4, 0.55, bd + 0.4), mats.terracottaTrim);
    roof.position.set(bx, 1.5 + bh + 0.25, bz);
    group.add(roof);
  }

  // Harbourside warehouses (dockside depots — relevant to 48/47 BCE fire debate)
  for (let i = 0; i < 4; i++) {
    const depot = new THREE.Mesh(new THREE.BoxGeometry(5.2, 3.0, 3.6), mats.limestone);
    depot.position.set(-10 + i * 6.8, 2.8, 3.2);
    group.add(depot);
    const dRoof = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.45, 4.0), mats.terracottaTrim);
    dRoof.position.set(-10 + i * 6.8, 4.5, 3.2);
    group.add(dRoof);
  }

  // Mediterranean Cypress & Date Palm accents (Instanced foliage cones)
  const treeMat = new THREE.MeshStandardMaterial({ color: 0x3b603c, roughness: 0.85 });
  const treePositions: [number, number][] = [
    [-12, 9],
    [-13, 14],
    [13, 9],
    [14, 16],
    [-7, 19],
    [10, 19],
    [22, 8],
    [-23, 8],
  ];
  for (const [tx, tz] of treePositions) {
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 2.2, 6), mats.cedarWood);
    trunk.position.set(tx, 2.6, tz);
    group.add(trunk);
    const crown = new THREE.Mesh(new THREE.ConeGeometry(0.95, 3.6, 7), treeMat);
    crown.position.set(tx, 4.8, tz);
    group.add(crown);
  }

  // Fleet of Hellenistic merchant vessels cruising into Great Harbour
  const ships: THREE.Group[] = [];
  const shipSpecs: [number, number, number, number][] = [
    [-6, -13, 0.25, 0.95],
    [6, -9, -0.35, 0.88],
    [13, -17, -0.5, 0.82],
    [-12, -3, 0.6, 0.78],
    [1.5, -3.5, 0.12, 0.85],
  ];
  for (const [sx, sz, syaw, sscale] of shipSpecs) {
    const ship = buildHellenisticShip(mats, sscale, false);
    ship.position.set(sx, 0.05, sz);
    ship.rotation.y = syaw;
    // Preserve deterministic navigation anchors so every frame is evaluated
    // from the authored route rather than accumulating positional drift.
    ship.userData.navigation = { baseX: sx, baseZ: sz, baseYaw: syaw };
    group.add(ship);
    ships.push(ship);
  }

  // Sequence 06 (48/47 BCE) Controlled Harbour Fire Layer (soft-feathered GLSL flames & organic smoke plumes)
  const fireGroup = new THREE.Group();
  fireGroup.visible = false;
  const softFlameMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying vec2 vUv;
      void main() {
        float x = (vUv.x - 0.5) * 2.0;
        float y = vUv.y;
        float taper = mix(0.85, 0.12, y);
        float d = abs(x) / max(0.08, taper);
        float core = exp(-d * d * 2.6) * smoothstep(0.0, 0.18, y) * smoothstep(1.0, 0.12, y);
        vec3 col = mix(vec3(1.0, 0.36, 0.05), vec3(1.0, 0.86, 0.35), smoothstep(0.35, 0.85, core));
        gl_FragColor = vec4(col, core * 0.88);
      }
    `,
  });
  const softSmokeMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying vec2 vUv;
      void main() {
        vec2 p = vUv - vec2(0.5);
        float r = length(p) * 2.0;
        float a = smoothstep(1.0, 0.15, r);
        a = a * a * 0.44;
        vec3 col = mix(vec3(0.14, 0.11, 0.09), vec3(0.32, 0.21, 0.14), smoothstep(0.4, 0.0, vUv.y));
        gl_FragColor = vec4(col, a);
      }
    `,
  });
  const fireSites: [number, number, number][] = [
    [-4.5, 1.2, -2.5],
    [2.5, 1.2, -3.2],
    [-9.5, 4.3, 2.8],
    [-3.0, 4.4, 2.9],
    [4.0, 4.3, 3.1],
  ];
  for (let i = 0; i < fireSites.length; i++) {
    const [fx, fy, fz] = fireSites[i];
    const flameRig = new THREE.Group();
    flameRig.position.set(fx, fy + 1.8, fz);
    flameRig.name = `fire-tongue-${i}`;
    const fw = 2.6 + (i % 2) * 0.8;
    const fh = 4.4 + (i % 3) * 0.9;
    for (const rotY of [0, Math.PI * 0.35, -Math.PI * 0.35]) {
      const plane = new THREE.Mesh(new THREE.PlaneGeometry(fw, fh), softFlameMat);
      plane.rotation.y = rotY;
      flameRig.add(plane);
    }
    fireGroup.add(flameRig);

    for (let p = 0; p < 3; p++) {
      const sSize = 5.4 + p * 2.2;
      const smokePlane = new THREE.Mesh(new THREE.PlaneGeometry(sSize, sSize), softSmokeMat);
      smokePlane.position.set(fx + p * 0.7 - 0.5, fy + 4.4 + p * 2.4, fz - p * 0.3);
      smokePlane.rotation.y = -0.15 + p * 0.12;
      smokePlane.name = `fire-smoke-${i}-${p}`;
      fireGroup.add(smokePlane);
    }
  }
  const fireLight = new THREE.PointLight(0xff7722, 65, 36, 1.6);
  fireLight.position.set(-2, 7.5, 1.5);
  fireGroup.add(fireLight);
  group.add(fireGroup);

  return { group, ships, fireGroup, beacon };
}

// ============================================================================
// STAGE 2: LIBRARY & MOUSEION HALL + COURTYARD + HARBOUR QUAY (SEQ 01B, 02, 04)
// ============================================================================
export function buildLibraryHallInterior(mats: AlexandriaMaterialPack): THREE.Group {
  const hall = new THREE.Group();

  // Polished Proconnesian marble floor
  const floor = new THREE.Mesh(new THREE.BoxGeometry(20, 0.2, 18), mats.warmMarble);
  floor.position.y = -0.1;
  hall.add(floor);

  // Subtle decorative mosaic inlay frame (offset y = 0.015 to prevent z-fighting)
  const mosaic = new THREE.Mesh(new THREE.PlaneGeometry(11.5, 9.2), mats.limestone);
  mosaic.rotation.x = -Math.PI / 2;
  mosaic.position.y = 0.015;
  hall.add(mosaic);

  // Perimeter limestone walls with open portico south entrance & side archways
  const northWall = new THREE.Mesh(new THREE.BoxGeometry(19, 8.2, 0.8), mats.limestone);
  northWall.position.set(0, 4.1, -8.2);
  hall.add(northWall);

  // Painted Hellenistic terracotta frieze band along upper wall
  const frieze = new THREE.Mesh(new THREE.BoxGeometry(18.6, 0.72, 0.86), mats.terracottaTrim);
  frieze.position.set(0, 7.1, -8.15);
  hall.add(frieze);

  for (const sx of [-9.1, 9.1]) {
    const wallN = new THREE.Mesh(new THREE.BoxGeometry(0.8, 8.2, 6.2), mats.limestone);
    wallN.position.set(sx, 4.1, -5.0);
    hall.add(wallN);
    const wallS = new THREE.Mesh(new THREE.BoxGeometry(0.8, 8.2, 6.2), mats.limestone);
    wallS.position.set(sx, 4.1, 5.0);
    hall.add(wallS);
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(0.86, 2.4, 4.0), mats.limestone);
    lintel.position.set(sx, 7.0, 0);
    hall.add(lintel);
  }

  // Coffered timber ceiling beams with clerestory skylight openings
  for (let z = -6.8; z <= 6.8; z += 3.4) {
    const beam = new THREE.Mesh(new THREE.BoxGeometry(18.5, 0.48, 0.55), mats.cedarWood);
    beam.position.set(0, 8.15, z);
    hall.add(beam);
  }

  // 4 monumental interior hybrid Egyptian-Greek columns (aligned with collision boxes)
  for (const [cx, cz] of [
    [-4.6, -4.0],
    [4.6, -4.0],
    [-4.6, 4.0],
    [4.6, 4.0],
  ]) {
    const col = buildClassicalColumn(mats, 7.9, 0.44, 'lotus-corinthian');
    col.position.set(cx, 0, cz);
    hall.add(col);
  }

  // Recessed open cedar scroll pigeonhole cabinets (armaria / thekai) with real deep cubbies
  const darkRecessMat = new THREE.MeshStandardMaterial({ color: 0x2d1b0f, roughness: 0.9 });
  const buildScrollArmarium = (x: number, z: number, rotY: number) => {
    const cab = new THREE.Group();

    // Dark recessed interior back panel + outer structural cedar carcass (open front!)
    const backPanel = new THREE.Mesh(new THREE.BoxGeometry(3.46, 3.66, 0.14), darkRecessMat);
    backPanel.position.set(0, 1.83, -0.34);
    cab.add(backPanel);

    const topCornice = new THREE.Mesh(new THREE.BoxGeometry(3.64, 0.22, 0.92), mats.cedarWood);
    topCornice.position.set(0, 3.72, 0.04);
    cab.add(topCornice);

    const basePlinth = new THREE.Mesh(new THREE.BoxGeometry(3.56, 0.36, 0.86), mats.cedarWood);
    basePlinth.position.set(0, 0.18, 0.02);
    cab.add(basePlinth);

    for (const sx of [-1.68, 1.68]) {
      const sidePost = new THREE.Mesh(new THREE.BoxGeometry(0.16, 3.62, 0.84), mats.cedarWood);
      sidePost.position.set(sx, 1.84, 0.02);
      cab.add(sidePost);
    }

    // 4 vertical interior pigeonhole dividers
    for (let div = 1; div < 5; div++) {
      const dx = -1.6 + div * 0.64;
      const divider = new THREE.Mesh(new THREE.BoxGeometry(0.06, 3.28, 0.74), mats.cedarWood);
      divider.position.set(dx, 1.98, 0.0);
      cab.add(divider);
    }

    // 4 horizontal open shelves packed with visible papyrus scrolls + crimson sillyboi tags
    for (let shelf = 0; shelf < 4; shelf++) {
      const sy = 0.42 + shelf * 0.8;
      const plank = new THREE.Mesh(new THREE.BoxGeometry(3.32, 0.08, 0.8), mats.cedarWood);
      plank.position.set(0, sy, 0.02);
      cab.add(plank);

      for (let bay = 0; bay < 5; bay++) {
        const bx = -1.28 + bay * 0.64;
        // Pyramid cluster of 5 horizontally rolled papyrus scrolls nestled inside each open cubby
        const offsets: [number, number][] = [
          [-0.14, 0.11],
          [0.0, 0.11],
          [0.14, 0.11],
          [-0.07, 0.22],
          [0.07, 0.22],
        ];
        for (const [ox, oy] of offsets) {
          const scroll = new THREE.Mesh(
            new THREE.CylinderGeometry(0.056, 0.056, 0.64, 10),
            mats.papyrusBlank,
          );
          scroll.rotation.x = Math.PI / 2;
          scroll.position.set(bx + ox, sy + oy, 0.08);
          cab.add(scroll);
        }
        // Hanging crimson parchment sillybos catalog tag draped over front lip
        const tag = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.15, 0.015), mats.terracottaTrim);
        tag.position.set(bx, sy + 0.02, 0.43);
        cab.add(tag);
      }
    }
    cab.position.set(x, 0, z);
    cab.rotation.y = rotY;
    return cab;
  };

  hall.add(buildScrollArmarium(-4.6, -7.1, 0));
  hall.add(buildScrollArmarium(0.0, -7.1, 0));
  hall.add(buildScrollArmarium(4.6, -7.1, 0));
  hall.add(buildScrollArmarium(-8.0, -4.2, Math.PI / 2));
  hall.add(buildScrollArmarium(-8.0, 4.2, Math.PI / 2));
  hall.add(buildScrollArmarium(8.0, -4.2, -Math.PI / 2));
  hall.add(buildScrollArmarium(8.0, 4.2, -Math.PI / 2));

  // Central scholarly reading & collation table (matches LIB_TABLE_CENTER collider)
  const tableTop = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.14, 1.9), mats.cedarWood);
  tableTop.position.set(0, 0.92, 0);
  hall.add(tableTop);
  for (const [lx, lz] of [
    [-1.4, -0.75],
    [1.4, -0.75],
    [-1.4, 0.75],
    [1.4, 0.75],
  ]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.9, 0.16), mats.cedarWood);
    leg.position.set(lx, 0.45, lz);
    hall.add(leg);
  }

  // Open papyrus manuscripts, carbon inkwells, reed pens, and woven scroll capsae on table
  const scrollMain = buildPapyrusScrollAsset(mats, true);
  scrollMain.position.set(-0.45, 0.99, 0.05);
  hall.add(scrollMain);

  const scrollSide = buildPapyrusScrollAsset(mats, true);
  scrollSide.scale.setScalar(0.75);
  scrollSide.rotation.y = 0.28;
  scrollSide.position.set(0.92, 0.99, -0.22);
  hall.add(scrollSide);

  const inkwell = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.12, 10), mats.darkBronze);
  inkwell.position.set(0.35, 1.05, 0.55);
  hall.add(inkwell);

  const capsaFloor = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.62, 12), mats.cedarWood);
  capsaFloor.position.set(1.2, 0.31, 0.45);
  hall.add(capsaFloor);

  // Soft-feathered golden clerestory sunbeams (smooth GLSL edge falloff — zero hard lines or table clipping)
  const softBeamMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying vec2 vUv;
      void main() {
        float horiz = sin(vUv.x * 3.14159265);
        horiz = pow(max(0.0, horiz), 2.4);
        float vert = smoothstep(0.0, 0.35, vUv.y) * smoothstep(1.0, 0.22, vUv.y);
        float alpha = horiz * vert * 0.14;
        gl_FragColor = vec4(1.0, 0.91, 0.72, alpha);
      }
    `,
  });
  for (let i = -1; i <= 1; i++) {
    const shaft = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 7.6), softBeamMat);
    shaft.position.set(i * 3.2, 4.9, -2.4);
    shaft.rotation.z = -0.3;
    hall.add(shaft);
  }

  return hall;
}

export function buildMouseionCourtyard(mats: AlexandriaMaterialPack): THREE.Group {
  const court = new THREE.Group();

  // Sunlit marble peristyle pavement
  const floor = new THREE.Mesh(new THREE.BoxGeometry(26, 0.2, 24), mats.limestone);
  floor.position.y = -0.1;
  court.add(floor);

  // Shallow turquoise reflecting pool in courtyard center (matches COURT_BASIN collider)
  const basinRim = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.38, 3.2), mats.warmMarble);
  basinRim.position.y = 0.19;
  court.add(basinRim);
  const water = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 2.6), mats.mediterraneanSea);
  water.rotation.x = -Math.PI / 2;
  water.position.y = 0.39;
  court.add(water);

  // Strabo's Mouseion Exedra (solid curved stone semicircular debate bench at north side)
  const exedraGroup = new THREE.Group();
  exedraGroup.position.set(0, 0, -4.9);
  for (let seg = -3; seg <= 3; seg++) {
    const theta = seg * 0.24;
    const rx = Math.sin(theta) * 2.85;
    const rz = -Math.cos(theta) * 2.85 + 2.4;
    const benchBlock = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.52, 0.62), mats.limestone);
    benchBlock.position.set(rx, 0.26, rz);
    benchBlock.rotation.y = -theta;
    exedraGroup.add(benchBlock);
    const seatCap = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.1, 0.7), mats.warmMarble);
    seatCap.position.set(rx, 0.56, rz);
    seatCap.rotation.y = -theta;
    exedraGroup.add(seatCap);
    const backRest = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.55, 0.16), mats.terracottaTrim);
    backRest.position.set(rx * 1.1, 0.84, rz - Math.cos(theta) * 0.24);
    backRest.rotation.y = -theta;
    exedraGroup.add(backRest);
  }
  court.add(exedraGroup);

  // Surrounding Peripatos covered colonnade (Greek + Egyptian Ptolemaic synthesis)
  for (let i = -3; i <= 3; i++) {
    const colN = buildClassicalColumn(mats, 6.4, 0.36, 'lotus-corinthian');
    colN.position.set(i * 2.8, 0, -7.8);
    court.add(colN);
  }
  for (let j = -2; j <= 2; j++) {
    const colW = buildClassicalColumn(mats, 6.4, 0.36, 'lotus-corinthian');
    colW.position.set(-8.4, 0, j * 2.8);
    court.add(colW);
    const colE = buildClassicalColumn(mats, 6.4, 0.36, 'lotus-corinthian');
    colE.position.set(8.4, 0, j * 2.8);
    court.add(colE);
  }

  // Terracotta entablature lintels over peripatos
  const lintelN = new THREE.Mesh(new THREE.BoxGeometry(18.6, 0.85, 1.3), mats.terracottaTrim);
  lintelN.position.set(0, 6.75, -7.8);
  court.add(lintelN);

  // Warm garden enclosure wall & cypress grove behind colonnade so courtyard feels richly enclosed
  const gardenWall = new THREE.Mesh(new THREE.BoxGeometry(28, 3.6, 0.8), mats.limestone);
  gardenWall.position.set(0, 1.8, -11.4);
  court.add(gardenWall);
  const gardenWallTrim = new THREE.Mesh(new THREE.BoxGeometry(28.2, 0.38, 0.96), mats.terracottaTrim);
  gardenWallTrim.position.set(0, 3.7, -11.4);
  court.add(gardenWallTrim);
  const courtCypressMat = new THREE.MeshStandardMaterial({ color: 0x3b603c, roughness: 0.85 });
  for (const cx of [-9.5, -4.4, 3.6, 8.8]) {
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 2.0, 6), mats.cedarWood);
    trunk.position.set(cx, 1.0, -10.1);
    court.add(trunk);
    const crown = new THREE.Mesh(new THREE.ConeGeometry(0.95, 4.4, 8), courtCypressMat);
    crown.position.set(cx, 4.2, -10.1);
    court.add(crown);
  }

  // Ptolemaic red-granite obelisk accent in background garden
  const obelisk = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.48, 7.6, 4), mats.aswanGranite);
  obelisk.rotation.y = Math.PI / 4;
  obelisk.position.set(-6.5, 3.8, -10.2);
  court.add(obelisk);

  return court;
}

export function buildHarbourQuayStage(mats: AlexandriaMaterialPack): THREE.Group {
  const quay = new THREE.Group();

  // Sparkling harbour water to the north
  const water = new THREE.Mesh(new THREE.PlaneGeometry(140, 140), mats.mediterraneanSea);
  water.rotation.x = -Math.PI / 2;
  water.position.set(0, -0.55, -24);
  quay.add(water);

  // Limestone pier platform
  const pier = new THREE.Mesh(new THREE.BoxGeometry(30, 1.4, 14), mats.limestone);
  pier.position.set(0, -0.7, 2.0);
  quay.add(pier);

  // Docked Hellenistic merchant galley unloading manuscripts
  const ship = buildHellenisticShip(mats, 1.15, false);
  ship.position.set(-4.2, -0.5, -7.2);
  ship.rotation.y = Math.PI * 0.48;
  quay.add(ship);

  // Timber gangplank connecting ship deck to quay
  const plank = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.12, 3.4), mats.cedarWood);
  plank.position.set(-3.4, 0.18, -4.4);
  plank.rotation.x = -0.18;
  quay.add(plank);

  // Scroll shipment crates & amphorae stacks (aligned with QUAY_CRATES colliders)
  for (const cx of [-5.2, 5.4]) {
    const crate = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.95, 1.2), mats.cedarWood);
    crate.position.set(cx, 0.48, 2.6);
    quay.add(crate);
    for (let k = 0; k < 3; k++) {
      const capsa = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.56, 10), mats.terracottaTrim);
      capsa.position.set(cx - 0.36 + k * 0.36, 1.24, 2.6);
      quay.add(capsa);
    }
  }

  // Harbourside portico backdrop
  for (let i = -3; i <= 3; i++) {
    const col = buildClassicalColumn(mats, 5.6, 0.34, 'doric');
    col.position.set(i * 3.2, 0, 6.2);
    quay.add(col);
  }
  const roof = new THREE.Mesh(new THREE.BoxGeometry(22, 0.9, 3.0), mats.terracottaTrim);
  roof.position.set(0, 6.0, 6.6);
  quay.add(roof);

  return quay;
}

// ============================================================================
// STAGE 3: LIVING 3D INTELLECTUAL DEMONSTRATIONS (SEQ 03 & SEQ 05)
//   Each scholar / scientific discipline has its own isolated 3D tabletop world.
// ============================================================================
export interface ScholarDemosPack {
  euclid: THREE.Group;
  eratosthenes: THREE.Group;
  callimachus: THREE.Group;
  aristarchus: THREE.Group;
  herophilus: THREE.Group;
  astronomyArmillary: THREE.Group;
  geographyMap: THREE.Group;
}

export function buildScholarlyDemoStages(mats: AlexandriaMaterialPack): ScholarDemosPack {
  const makePlinth = (radius = 3.8): THREE.Group => {
    const g = new THREE.Group();
    const base = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius * 1.06, 0.36, 32), mats.warmMarble);
    base.position.y = -0.18;
    g.add(base);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(radius, 0.06, 10, 48), mats.burnishedGold);
    rim.rotation.x = Math.PI / 2;
    g.add(rim);
    return g;
  };

  // 1. EUCLID (c. 300 BCE): Living 3D Geometric Proof (Elements — Pythagorean & Inscribed Circle)
  const euclid = makePlinth(3.6);
  const darkSlate = new THREE.Mesh(
    new THREE.CylinderGeometry(3.2, 3.2, 0.05, 32),
    new THREE.MeshStandardMaterial({ color: 0x202731, roughness: 0.55 }),
  );
  darkSlate.position.y = 0.03;
  euclid.add(darkSlate);

  // Rising golden-bronze circumscribed circle & right triangle proof
  const circumCircle = new THREE.Mesh(new THREE.TorusGeometry(1.85, 0.045, 10, 48), mats.burnishedGold);
  circumCircle.rotation.x = Math.PI / 2;
  circumCircle.position.y = 0.35;
  circumCircle.name = 'euclid-circle';
  euclid.add(circumCircle);

  const triPoints = [
    new THREE.Vector3(-1.55, 0.36, 0.95),
    new THREE.Vector3(1.55, 0.36, 0.95),
    new THREE.Vector3(-1.55, 0.36, -1.2),
    new THREE.Vector3(-1.55, 0.36, 0.95),
  ];
  const triCurve = new THREE.CatmullRomCurve3(triPoints, false, 'catmullrom', 0.01);
  const triTube = new THREE.Mesh(new THREE.TubeGeometry(triCurve, 36, 0.055, 8, false), mats.burnishedGold);
  euclid.add(triTube);

  // Three translucent Pythagorean area squares rising in 3D relief
  const sqMatA = new THREE.MeshStandardMaterial({ color: 0xdca54a, roughness: 0.3, metalness: 0.65, transparent: true, opacity: 0.72 });
  const sqMatB = new THREE.MeshStandardMaterial({ color: 0x4c8ca8, roughness: 0.3, metalness: 0.55, transparent: true, opacity: 0.72 });
  const sqA = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.16, 2.1), sqMatB);
  sqA.position.set(-2.6, 0.42, -0.12);
  euclid.add(sqA);
  const sqB = new THREE.Mesh(new THREE.BoxGeometry(3.1, 0.16, 3.1), sqMatA);
  sqB.position.set(0.0, 0.25, 2.5);
  euclid.add(sqB);

  // Floating Platonic icosahedron & dodecahedron (Book XIII of Elements)
  const poly = new THREE.Mesh(
    new THREE.IcosahedronGeometry(0.88, 0),
    new THREE.MeshStandardMaterial({ color: 0xdca64b, roughness: 0.24, metalness: 0.85, wireframe: true }),
  );
  poly.position.set(0.1, 1.85, 0.0);
  poly.name = 'euclid-polyhedron';
  euclid.add(poly);

  // 2. ERATOSTHENES (c. 240 BCE): Syene Well + Alexandria Obelisk + Parallel Sunbeams + 7.2° Arc
  const eratosthenes = new THREE.Group();
  const earthArc = new THREE.Mesh(
    new THREE.SphereGeometry(5.2, 40, 28, 0, Math.PI * 2, 0, Math.PI * 0.45),
    new THREE.MeshStandardMaterial({ color: 0x3b6f86, roughness: 0.52, metalness: 0.12 }),
  );
  earthArc.position.y = -3.85;
  eratosthenes.add(earthArc);

  // Curved Egyptian desert band along the meridian from Syene to Alexandria
  const landStrip = new THREE.Mesh(
    new THREE.SphereGeometry(5.24, 32, 20, -0.45, 0.9, 0.02, 0.65),
    mats.limestone,
  );
  landStrip.position.y = -3.85;
  eratosthenes.add(landStrip);

  // Golden meridian circumference ring showing the 1/50th Earth arc
  const meridianRing = new THREE.Mesh(new THREE.TorusGeometry(5.32, 0.05, 10, 64), mats.burnishedGold);
  meridianRing.position.y = -3.85;
  meridianRing.rotation.y = Math.PI / 2;
  eratosthenes.add(meridianRing);

  // Syene deep solstice well at apex (angle = 0°, vertical overhead ray -> NO shadow!)
  const syeneWell = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 0.38, 16), mats.aswanGranite);
  syeneWell.position.set(0, 1.42, -1.0);
  eratosthenes.add(syeneWell);

  // Alexandria obelisk further north along meridian (~7.2° arc) casting crisp shadow
  const alexAngle = 0.28; // visual amplification of 7.2° for unmistakable readability
  const ax = 0;
  const ay = -3.85 + Math.cos(alexAngle) * 5.26;
  const az = Math.sin(alexAngle) * 5.26 - 1.0;
  const obeliskGroup = new THREE.Group();
  obeliskGroup.position.set(ax, ay, az);
  obeliskGroup.rotation.x = alexAngle;
  const obeliskMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.18, 1.55, 4), mats.aswanGranite);
  obeliskMesh.position.y = 0.78;
  obeliskGroup.add(obeliskMesh);
  // Crisp dark shadow strip cast northward from obelisk base
  const shadowStrip = new THREE.Mesh(
    new THREE.BoxGeometry(0.18, 0.03, 0.72),
    new THREE.MeshBasicMaterial({ color: 0x1a1410 }),
  );
  shadowStrip.position.set(0, 0.04, 0.36);
  obeliskGroup.add(shadowStrip);
  eratosthenes.add(obeliskGroup);

  // Parallel golden solstice sunbeams striking both Syene well & Alexandria obelisk tip
  const rayMat = new THREE.MeshBasicMaterial({ color: 0xffdc72, transparent: true, opacity: 0.78 });
  const raySyene = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 4.5, 8), rayMat);
  raySyene.position.set(0, 3.65, -1.0);
  eratosthenes.add(raySyene);

  const rayAlex = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 4.6, 8), rayMat);
  rayAlex.position.set(0, ay + 2.3, az + 0.55);
  eratosthenes.add(rayAlex);

  // 3. CALLIMACHUS (c. 260 BCE): Pinakes Bibliographic Classification Archive Bay (recessed open cedar cubbies)
  const callimachus = makePlinth(3.6);
  const pinakesBackMat = new THREE.MeshStandardMaterial({ color: 0x2d1b0f, roughness: 0.9 });
  const pinakesBack = new THREE.Mesh(new THREE.BoxGeometry(4.36, 3.06, 0.14), pinakesBackMat);
  pinakesBack.position.set(0, 1.55, -1.56);
  callimachus.add(pinakesBack);
  const pinakesTop = new THREE.Mesh(new THREE.BoxGeometry(4.56, 0.2, 0.92), mats.cedarWood);
  pinakesTop.position.set(0, 3.12, -1.18);
  callimachus.add(pinakesTop);
  const pinakesBase = new THREE.Mesh(new THREE.BoxGeometry(4.48, 0.34, 0.88), mats.cedarWood);
  pinakesBase.position.set(0, 0.17, -1.18);
  callimachus.add(pinakesBase);
  for (const sx of [-2.16, 2.16]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.16, 3.06, 0.86), mats.cedarWood);
    post.position.set(sx, 1.55, -1.18);
    callimachus.add(post);
  }
  for (let div = 1; div < 6; div++) {
    const dx = -2.1 + div * 0.7;
    const divider = new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.74, 0.78), mats.cedarWood);
    divider.position.set(dx, 1.68, -1.18);
    callimachus.add(divider);
  }
  for (let shelf = 0; shelf < 3; shelf++) {
    const sy = 0.38 + shelf * 0.88;
    const plank = new THREE.Mesh(new THREE.BoxGeometry(4.24, 0.08, 0.82), mats.cedarWood);
    plank.position.set(0, sy, -1.18);
    callimachus.add(plank);
    for (let bay = 0; bay < 6; bay++) {
      const bx = -1.75 + bay * 0.7;
      const rollOffsets: [number, number][] = [
        [-0.14, 0.12],
        [0.0, 0.12],
        [0.14, 0.12],
        [-0.07, 0.23],
        [0.07, 0.23],
      ];
      for (const [ox, oy] of rollOffsets) {
        const roll = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.058, 0.66, 10), mats.papyrusBlank);
        roll.rotation.x = Math.PI / 2;
        roll.position.set(bx + ox, sy + oy, -1.1);
        callimachus.add(roll);
      }
      const tag = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.16, 0.018), mats.terracottaTrim);
      tag.position.set(bx, sy + 0.02, -0.76);
      callimachus.add(tag);
    }
  }
  const pinakesScroll = buildPapyrusScrollAsset(mats, true);
  pinakesScroll.scale.setScalar(1.45);
  pinakesScroll.position.set(0, 0.05, 1.05);
  callimachus.add(pinakesScroll);

  // 4. ARISTARCHUS OF SAMOS (c. 270 BCE): Ancient Bronze & Ivory Heliocentric Cosmological Model
  const aristarchus = makePlinth(3.6);
  const sunCore = new THREE.Mesh(
    new THREE.SphereGeometry(0.62, 20, 16),
    new THREE.MeshBasicMaterial({ color: 0xffc857 }),
  );
  sunCore.position.y = 1.65;
  aristarchus.add(sunCore);

  const eclipticRing = new THREE.Mesh(new THREE.TorusGeometry(2.15, 0.045, 10, 56), mats.burnishedGold);
  eclipticRing.rotation.x = Math.PI / 2;
  eclipticRing.position.y = 1.65;
  aristarchus.add(eclipticRing);

  const meridianArc = new THREE.Mesh(new THREE.TorusGeometry(2.65, 0.04, 10, 56), mats.darkBronze);
  meridianArc.position.y = 1.65;
  aristarchus.add(meridianArc);

  const earthPivot = new THREE.Group();
  earthPivot.position.y = 1.65;
  earthPivot.name = 'aristarchus-earth-orbit';
  const earthBall = new THREE.Mesh(
    new THREE.SphereGeometry(0.28, 16, 12),
    new THREE.MeshStandardMaterial({ color: 0x3b7da3, roughness: 0.45 }),
  );
  earthBall.position.x = 2.15;
  earthPivot.add(earthBall);

  const moonRing = new THREE.Mesh(new THREE.TorusGeometry(0.54, 0.018, 8, 32), mats.burnishedGold);
  moonRing.rotation.x = Math.PI / 2;
  moonRing.position.x = 2.15;
  earthPivot.add(moonRing);

  const moonBall = new THREE.Mesh(new THREE.SphereGeometry(0.095, 10, 10), mats.warmMarble);
  moonBall.position.set(2.15 + 0.54, 0, 0);
  moonBall.name = 'aristarchus-moon';
  earthPivot.add(moonBall);
  aristarchus.add(earthPivot);

  // 5. HEROPHILUS (c. 290 BCE): Hellenistic Medical Chamber (Bronze Water-Clock Klepsydra + Botanical Vessels + Papyrus)
  const herophilus = makePlinth(3.6);
  const medTable = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.16, 2.2), mats.cedarWood);
  medTable.position.y = 0.72;
  herophilus.add(medTable);

  // Bronze water-clock (klepsydra) Herophilus used to time the human pulse (supported by bronze tripod struts)
  const klepsydraStand = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.55, 0.18, 16), mats.darkBronze);
  klepsydraStand.position.set(-1.1, 0.88, -0.2);
  herophilus.add(klepsydraStand);
  for (let legIdx = 0; legIdx < 3; legIdx++) {
    const ang = (legIdx / 3) * Math.PI * 2 + 0.4;
    const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.038, 0.68, 8), mats.burnishedGold);
    strut.position.set(-1.1 + Math.cos(ang) * 0.34, 1.24, -0.2 + Math.sin(ang) * 0.34);
    herophilus.add(strut);
  }
  const klepsydraBowl = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.24, 0.62, 16), mats.burnishedGold);
  klepsydraBowl.position.set(-1.1, 1.62, -0.2);
  herophilus.add(klepsydraBowl);
  const waterDrop = new THREE.Mesh(
    new THREE.SphereGeometry(0.055, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0x6ec3e8 }),
  );
  waterDrop.position.set(-1.1, 1.15, -0.2);
  waterDrop.name = 'klepsydra-drop';
  herophilus.add(waterDrop);

  // Sculpted terracotta medicinal herb amphoriskoi with necks & stoppers
  for (let i = 0; i < 3; i++) {
    const jarGroup = new THREE.Group();
    jarGroup.position.set(0.95 + i * 0.38, 0.8, -0.55);
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), mats.terracottaTrim);
    body.scale.set(1, 1.35, 1);
    body.position.y = 0.22;
    jarGroup.add(body);
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.09, 0.14, 10), mats.terracottaTrim);
    neck.position.y = 0.44;
    jarGroup.add(neck);
    const lip = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.022, 8, 14), mats.terracottaTrim);
    lip.rotation.x = Math.PI / 2;
    lip.position.y = 0.51;
    jarGroup.add(lip);
    const cork = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.055, 0.06, 8), mats.cedarWood);
    cork.position.y = 0.54;
    jarGroup.add(cork);
    herophilus.add(jarGroup);
  }
  const medScroll = buildPapyrusScrollAsset(mats, true);
  medScroll.scale.setScalar(1.2);
  medScroll.position.set(0.35, 0.82, 0.35);
  herophilus.add(medScroll);

  // 6. SEQ 05 ASTRONOMY: Rotating Bronze Armillary Sphere & Sighting Dioptra
  const astronomyArmillary = makePlinth(3.6);
  const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.58, 1.1, 12), mats.darkBronze);
  ped.position.y = 0.55;
  astronomyArmillary.add(ped);
  const armillaryPivot = new THREE.Group();
  armillaryPivot.position.y = 2.05;
  armillaryPivot.name = 'armillary-pivot';
  for (let r = 0; r < 4; r++) {
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(1.28 - r * 0.14, 0.042, 10, 48),
      r % 2 === 0 ? mats.burnishedGold : mats.darkBronze,
    );
    ring.rotation.set(r * 0.52, r * 0.84, r * 0.22);
    armillaryPivot.add(ring);
  }
  const centerGlobe = new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 12), mats.warmMarble);
  armillaryPivot.add(centerGlobe);
  astronomyArmillary.add(armillaryPivot);

  // 7. SEQ 05 GEOGRAPHY: Ancient Eratosthenian Mediterranean Relief Map Table
  const geographyMap = makePlinth(3.8);
  const mapBoard = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.14, 2.5), mats.cedarWood);
  mapBoard.position.y = 0.65;
  geographyMap.add(mapBoard);
  const mapPlane = new THREE.Mesh(new THREE.PlaneGeometry(4.1, 2.2), mats.mediterraneanMap);
  mapPlane.rotation.x = -Math.PI / 2;
  mapPlane.position.y = 0.73;
  geographyMap.add(mapPlane);
  // Bronze sighting divider resting over Alexandria meridian
  const pinAlex = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.45, 8), mats.burnishedGold);
  pinAlex.rotation.x = Math.PI;
  pinAlex.position.set(0.82, 0.98, 0.25);
  geographyMap.add(pinAlex);

  return {
    euclid,
    eratosthenes,
    callimachus,
    aristarchus,
    herophilus,
    astronomyArmillary,
    geographyMap,
  };
}

// ============================================================================
// STAGE 4: SERAPEUM COMPLEX (SEQ 07 — 391 CE, JUDITH McKENZIE ARCHAEOLOGICAL PLAN)
// ============================================================================
export function buildSerapeumComplex(mats: AlexandriaMaterialPack): THREE.Group {
  const serapeum = new THREE.Group();

  // Elevated Rhakotis limestone acropolis plateau
  const acropolis = new THREE.Mesh(new THREE.BoxGeometry(46, 3.6, 42), mats.limestone);
  acropolis.position.y = -1.8;
  serapeum.add(acropolis);

  // Broad monumental approach staircase on eastern/southern slope
  for (let s = 0; s < 8; s++) {
    const step = new THREE.Mesh(new THREE.BoxGeometry(11.5, 0.45, 1.1), mats.warmMarble);
    step.position.set(0, -3.3 + s * 0.45, 19.5 - s * 0.95);
    serapeum.add(step);
  }

  // Towering Aswan red-granite colonnaded temenos court (McKenzie plan)
  for (let i = -4; i <= 4; i++) {
    if (Math.abs(i) <= 1) continue; // wide sanctuary entrance gateway
    const colS = buildClassicalColumn(mats, 7.2, 0.46, 'granite');
    colS.position.set(i * 3.4, 0, 12.2);
    serapeum.add(colS);
  }
  for (let j = -3; j <= 3; j++) {
    const colW = buildClassicalColumn(mats, 7.2, 0.46, 'granite');
    colW.position.set(-13.6, 0, j * 3.6);
    serapeum.add(colW);
    const colE = buildClassicalColumn(mats, 7.2, 0.46, 'granite');
    colE.position.set(13.6, 0, j * 3.6);
    serapeum.add(colE);
  }

  // Entablature lintel beams crowning the Aswan granite temenos colonnade
  const lintelW = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.78, 22.8), mats.limestone);
  lintelW.position.set(-13.6, 7.6, 0);
  serapeum.add(lintelW);
  const lintelE = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.78, 22.8), mats.limestone);
  lintelE.position.set(13.6, 7.6, 0);
  serapeum.add(lintelE);

  // Central elevated Temple of Serapis (peripteral sanctuary & true classical triangular pediment)
  const podium = new THREE.Mesh(new THREE.BoxGeometry(11.6, 1.6, 14.2), mats.warmMarble);
  podium.position.set(0, 0.8, -2.0);
  serapeum.add(podium);

  // Monumental front marble temple steps leading up onto podium
  for (let ts = 0; ts < 4; ts++) {
    const tStep = new THREE.Mesh(new THREE.BoxGeometry(9.2, 0.38, 0.82), mats.warmMarble);
    tStep.position.set(0, 0.19 + ts * 0.38, 6.4 - ts * 0.56);
    serapeum.add(tStep);
  }

  const cella = new THREE.Mesh(new THREE.BoxGeometry(7.6, 6.8, 9.8), mats.limestone);
  cella.position.set(0, 5.0, -2.6);
  serapeum.add(cella);

  for (let i = -2; i <= 2; i++) {
    const tCol = buildClassicalColumn(mats, 6.6, 0.36, 'lotus-corinthian');
    tCol.position.set(i * 2.1, 1.6, 4.4);
    serapeum.add(tCol);
  }

  // Classical architrave + frieze + extruded triangular pediment & pitched terracotta roof
  const sArchitrave = new THREE.Mesh(new THREE.BoxGeometry(10.8, 0.68, 12.8), mats.warmMarble);
  sArchitrave.position.set(0, 8.5, -1.3);
  serapeum.add(sArchitrave);
  const sFrieze = new THREE.Mesh(new THREE.BoxGeometry(11.0, 0.44, 13.0), mats.terracottaTrim);
  sFrieze.position.set(0, 9.02, -1.3);
  serapeum.add(sFrieze);
  const sPedShape = new THREE.Shape();
  sPedShape.moveTo(-5.6, 0);
  sPedShape.lineTo(5.6, 0);
  sPedShape.lineTo(0, 2.2);
  sPedShape.closePath();
  const sPedGeo = new THREE.ExtrudeGeometry(sPedShape, { depth: 13.2, bevelEnabled: false });
  sPedGeo.translate(0, 0, -6.6);
  const sPedMesh = new THREE.Mesh(sPedGeo, mats.limestone);
  sPedMesh.position.set(0, 9.24, -1.3);
  serapeum.add(sPedMesh);
  for (const side of [-1, 1]) {
    const roofSlab = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.28, 13.7), mats.terracottaTrim);
    roofSlab.position.set(side * 2.85, 10.42, -1.3);
    roofSlab.rotation.z = -side * 0.374;
    serapeum.add(roofSlab);
  }

  // Monumental Diocletian ("Pompey's Pillar") red-granite triumphal column on western ridge
  const pillar = buildClassicalColumn(mats, 14.5, 0.78, 'granite');
  pillar.position.set(-9.2, 0, -10.5);
  serapeum.add(pillar);

  // Controlled dusk smoke & scattered fallen limestone drums conveying 391 CE upheaval
  for (let d = 0; d < 5; d++) {
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 1.1, 12), mats.aswanGranite);
    drum.rotation.z = Math.PI / 2;
    drum.rotation.y = d * 0.7;
    drum.position.set(-4.5 + d * 2.3, 0.45, 8.8 + (d % 2) * 1.4);
    serapeum.add(drum);
  }

  const serapeumSmokeMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying vec2 vUv;
      void main() {
        float r = length(vUv - vec2(0.5)) * 2.0;
        float a = smoothstep(1.0, 0.12, r);
        a = a * a * 0.34;
        gl_FragColor = vec4(0.18, 0.15, 0.14, a);
      }
    `,
  });
  for (let sm = 0; sm < 4; sm++) {
    const sz = 7.5 + sm * 2.2;
    const plume = new THREE.Mesh(new THREE.PlaneGeometry(sz, sz), serapeumSmokeMat);
    plume.position.set(-3.2 + sm * 2.6, 10.2 + sm * 1.6, -5.2);
    plume.rotation.y = -0.25 + sm * 0.12;
    plume.name = `serapeum-smoke-${sm}`;
    serapeum.add(plume);
  }

  return serapeum;
}

// ============================================================================
// STAGE 5: MODERN BIBLIOTHECA ALEXANDRINA & ANCIENT SCROLL (SEQ 08)
// ============================================================================
export interface FinaleStagePack {
  scrollHero: THREE.Group;
  bibliotheca: THREE.Group;
}

export function buildBibliothecaAlexandrinaStage(mats: AlexandriaMaterialPack): FinaleStagePack {
  // Part A: Luminous Ancient Papyrus Scroll Hero (0-11s of Seq 08)
  const scrollHero = new THREE.Group();
  const desk = new THREE.Mesh(new THREE.BoxGeometry(8, 0.3, 5), mats.warmMarble);
  desk.position.y = -0.15;
  scrollHero.add(desk);
  const heroScroll = buildPapyrusScrollAsset(mats, true);
  heroScroll.scale.setScalar(2.4);
  heroScroll.position.set(0, 0.02, 0);
  scrollHero.add(heroScroll);

  // Part B: Iconic Modern Bibliotheca Alexandrina (11-30s of Seq 08)
  const bibliotheca = new THREE.Group();

  // Sparkling Mediterranean Sea & modern Corniche waterfront
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(340, 340), mats.mediterraneanSea);
  sea.rotation.x = -Math.PI / 2;
  sea.position.set(0, -0.3, -45);
  bibliotheca.add(sea);

  // Modern stone coastal plaza & iconic encircling tranquil reflecting pool
  const plaza = new THREE.Mesh(new THREE.BoxGeometry(90, 0.8, 52), mats.limestone);
  plaza.position.set(0, -0.4, 14);
  bibliotheca.add(plaza);

  const pool = new THREE.Mesh(
    new THREE.CylinderGeometry(16.8, 16.8, 0.12, 48),
    new THREE.MeshStandardMaterial({ color: 0x22799b, roughness: 0.12, metalness: 0.25 }),
  );
  pool.position.set(0, 0.04, 2);
  bibliotheca.add(pool);

  // Iconic Snøhetta Bibliotheca Alexandrina: tilted circular sun-disc rising seamlessly out of the reflecting pool
  // Putting the carved Aswan granite drum inside the tilted assembly makes the skylight rim 100% flush with zero gap!
  const discGroup = new THREE.Group();
  discGroup.position.set(0, 6.2, 2);
  discGroup.rotation.x = -0.22; // iconic Snøhetta sun-disc tilt toward the Mediterranean Sea

  const graniteDrum = new THREE.Mesh(
    new THREE.CylinderGeometry(13.25, 13.45, 9.8, 48, 1, false),
    mats.bibliothecaGraniteWall,
  );
  graniteDrum.position.y = -4.95; // sinks cleanly beneath the reflecting pool water plane
  discGroup.add(graniteDrum);

  const roofRim = new THREE.Mesh(new THREE.CylinderGeometry(13.65, 13.45, 0.72, 48), mats.warmMarble);
  roofRim.position.y = 0.08;
  discGroup.add(roofRim);

  const glassSkylight = new THREE.Mesh(
    new THREE.CylinderGeometry(13.1, 13.1, 0.32, 48),
    mats.bibliothecaGlass,
  );
  glassSkylight.position.y = 0.44;
  discGroup.add(glassSkylight);

  // Signature architectural aluminum/steel louver grid across the tilted sun-disc
  const louverMat = new THREE.MeshStandardMaterial({ color: 0xd0d8e0, roughness: 0.32, metalness: 0.78 });
  for (let row = -5; row <= 5; row++) {
    const z = row * 2.15;
    const halfChord = Math.sqrt(Math.max(0, 12.8 * 12.8 - z * z));
    if (halfChord < 1.5) continue;
    const bar = new THREE.Mesh(new THREE.BoxGeometry(halfChord * 2, 0.24, 0.16), louverMat);
    bar.position.set(0, 0.66, z);
    discGroup.add(bar);
  }
  for (let col = -5; col <= 5; col++) {
    const x = col * 2.15;
    const halfChord = Math.sqrt(Math.max(0, 12.8 * 12.8 - x * x));
    if (halfChord < 1.5) continue;
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.2, halfChord * 2), louverMat);
    bar.position.set(x, 0.64, 0);
    discGroup.add(bar);
  }
  bibliotheca.add(discGroup);

  // Iconic adjacent suspended Planetarium sphere on the plaza
  const planetarium = new THREE.Mesh(
    new THREE.SphereGeometry(2.85, 24, 20),
    new THREE.MeshStandardMaterial({ color: 0xd8dfe6, roughness: 0.3, metalness: 0.35 }),
  );
  planetarium.position.set(-16.5, 4.4, 9.5);
  bibliotheca.add(planetarium);

  const planetRing = new THREE.Mesh(new THREE.TorusGeometry(3.4, 0.12, 10, 36), mats.darkBronze);
  planetRing.rotation.x = Math.PI * 0.42;
  planetRing.position.set(-16.5, 4.4, 9.5);
  bibliotheca.add(planetRing);

  return { scrollHero, bibliotheca };
}
