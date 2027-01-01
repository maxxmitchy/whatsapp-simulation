import * as THREE from 'three';
import {
  POMPEII_CHARACTER_REGISTRY,
  POMPEII_COLLIDERS,
  type ColliderBox,
  type PompeiiCharacterId,
  type PompeiiCharacterIdentity,
} from './pompeiiCollision';

export type TrackFn = <T extends { dispose: () => void }>(resource: T) => T;

function seededRandom(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s |= 0;
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeCanvasTexture(
  track: TrackFn,
  w: number,
  h: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) draw(ctx, w, h);
  const tex = track(new THREE.CanvasTexture(canvas));
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.needsUpdate = true;
  return tex;
}

// ============================================================================
// PROCEDURAL ROMAN ARCHITECTURAL & VOLCANIC TEXTURES
// ============================================================================
function createBasaltPavingTexture(track: TrackFn): THREE.CanvasTexture {
  return makeCanvasTexture(
    track,
    512,
    512,
    (ctx, w, h) => {
      ctx.fillStyle = '#3c3a38';
      ctx.fillRect(0, 0, w, h);
      const rng = seededRandom(7901);
      // Polygonal Vesuvian basalt flagstones (basoli) with dusty joints
      for (let row = 0; row < 10; row++) {
        for (let col = 0; col < 10; col++) {
          const cx = (col + 0.5 + (rng() - 0.5) * 0.25) * (w / 10);
          const cy = (row + 0.5 + (rng() - 0.5) * 0.25) * (h / 10);
          const rx = w / 21 + rng() * 6;
          const ry = h / 21 + rng() * 6;
          const shade = Math.floor(66 + rng() * 28);
          ctx.fillStyle = `rgb(${shade}, ${shade - 2}, ${shade - 4})`;
          ctx.beginPath();
          for (let k = 0; k < 6; k++) {
            const a = (k / 6) * Math.PI * 2 + rng() * 0.2;
            const px = cx + Math.cos(a) * rx;
            const py = cy + Math.sin(a) * ry;
            if (k === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = 'rgba(28, 25, 22, 0.72)';
          ctx.lineWidth = 3;
          ctx.stroke();
        }
      }
      // Subtle chariot wheel-rut sheen lines
      ctx.fillStyle = 'rgba(130, 124, 114, 0.14)';
      ctx.fillRect(0, h * 0.34, w, 16);
      ctx.fillRect(0, h * 0.64, w, 16);
    },
    10,
    2,
  );
}

function createRomanPlasterTexture(track: TrackFn, upperHex: string, dadoHex: string): THREE.CanvasTexture {
  return makeCanvasTexture(
    track,
    512,
    512,
    (ctx, w, h) => {
      ctx.fillStyle = upperHex;
      ctx.fillRect(0, 0, w, h);
      // Lower Pompeian terracotta/red protective dado band
      ctx.fillStyle = dadoHex;
      ctx.fillRect(0, h * 0.62, w, h * 0.38);
      // Subtle cream cornice band
      ctx.fillStyle = 'rgba(242, 232, 210, 0.45)';
      ctx.fillRect(0, h * 0.61, w, 8);
      const rng = seededRandom(7902);
      for (let i = 0; i < 900; i++) {
        ctx.fillStyle = rng() > 0.5 ? 'rgba(255,244,225,0.06)' : 'rgba(55,34,20,0.07)';
        ctx.fillRect(rng() * w, rng() * h, 4 + rng() * 14, 3 + rng() * 8);
      }
    },
    2,
    1,
  );
}

function createPompeianFrescoTexture(track: TrackFn): THREE.CanvasTexture {
  return makeCanvasTexture(track, 512, 512, (ctx, w, h) => {
    // Authentic Pompeian Fourth-Style cinnabar-red, golden-ochre & black panelled wall painting
    ctx.fillStyle = '#8b241c';
    ctx.fillRect(0, 0, w, h);
    // Dark black dado at bottom
    ctx.fillStyle = '#231e1b';
    ctx.fillRect(0, h * 0.72, w, h * 0.28);
    // Cream upper frieze
    ctx.fillStyle = '#e5d4b6';
    ctx.fillRect(0, 0, w, h * 0.16);
    // Architectural golden-ochre framed panels
    const panelWidths = [120, 180, 120];
    let x = 22;
    for (let i = 0; i < panelWidths.length; i++) {
      const pw = panelWidths[i];
      ctx.fillStyle = i === 1 ? '#9c2c22' : '#c6923c';
      ctx.fillRect(x, h * 0.22, pw, h * 0.44);
      ctx.strokeStyle = '#ebd49d';
      ctx.lineWidth = 4;
      ctx.strokeRect(x + 8, h * 0.24, pw - 16, h * 0.4);
      // Botanical / architectural vignette motif inside center panel
      ctx.fillStyle = '#2f4b32';
      ctx.beginPath();
      ctx.arc(x + pw / 2, h * 0.44, 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#e4c26a';
      ctx.beginPath();
      ctx.arc(x + pw / 2, h * 0.44, 7, 0, Math.PI * 2);
      ctx.fill();
      x += pw + 24;
    }
    // Fine plaster ageing craquelure
    ctx.strokeStyle = 'rgba(255, 240, 210, 0.22)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, h * 0.72);
    ctx.lineTo(w, h * 0.72);
    ctx.moveTo(0, h * 0.16);
    ctx.lineTo(w, h * 0.16);
    ctx.stroke();
  });
}

function createTerracottaTileTexture(track: TrackFn): THREE.CanvasTexture {
  return makeCanvasTexture(
    track,
    256,
    256,
    (ctx, w, h) => {
      ctx.fillStyle = '#a85134';
      ctx.fillRect(0, 0, w, h);
      const rng = seededRandom(7903);
      for (let x = 0; x < w; x += 24) {
        const shade = Math.floor((rng() - 0.5) * 18);
        ctx.fillStyle = `rgb(${168 + shade}, ${82 + Math.floor(shade * 0.5)}, ${52 + Math.floor(shade * 0.4)})`;
        ctx.fillRect(x, 0, 18, h);
        ctx.fillStyle = 'rgba(48, 22, 12, 0.35)';
        ctx.fillRect(x + 18, 0, 6, h);
      }
      for (let y = 0; y < h; y += 36) {
        ctx.fillStyle = 'rgba(40, 18, 10, 0.22)';
        ctx.fillRect(0, y, w, 3);
      }
    },
    4,
    2,
  );
}

function createRomanBrickworkTexture(track: TrackFn): THREE.CanvasTexture {
  return makeCanvasTexture(
    track,
    256,
    256,
    (ctx, w, h) => {
      ctx.fillStyle = '#a5957e'; // Lime mortar
      ctx.fillRect(0, 0, w, h);
      const rng = seededRandom(7904);
      // Opus latericium / opus reticulatum exposed Roman masonry for excavated ruins & bakery oven
      for (let row = 0; row < 16; row++) {
        const y = row * 16;
        const offset = (row % 2) * 18;
        for (let col = -1; col < 8; col++) {
          const x = col * 38 + offset;
          const r = 148 + Math.floor((rng() - 0.5) * 28);
          const g = 92 + Math.floor((rng() - 0.5) * 20);
          const b = 68 + Math.floor((rng() - 0.5) * 16);
          ctx.fillStyle = `rgb(${r},${g},${b})`;
          ctx.fillRect(x + 2, y + 2, 34, 12);
        }
      }
    },
    3,
    2,
  );
}

// ============================================================================
// ARTICULATED PERSISTENT ROMAN CHARACTER RIG
// ============================================================================
export interface ArticulatedRomanActor {
  id: PompeiiCharacterId;
  group: THREE.Group;
  bodyRoot: THREE.Group;
  headGroup: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  propBreadPeel?: THREE.Group;
  propExchangeLoaf?: THREE.Mesh;
}

function buildArticulatedRomanCharacter(
  track: TrackFn,
  identity: PompeiiCharacterIdentity,
): ArticulatedRomanActor {
  const group = new THREE.Group();
  const bodyRoot = new THREE.Group();
  group.add(bodyRoot);

  const tunicMat = track(new THREE.MeshStandardMaterial({ color: identity.tunicHex, roughness: 0.84 }));
  const accentMat = track(new THREE.MeshStandardMaterial({ color: identity.accentHex, roughness: 0.78 }));
  const skinMat = track(new THREE.MeshStandardMaterial({ color: identity.skinHex, roughness: 0.68 }));
  const hairMat = track(new THREE.MeshStandardMaterial({ color: identity.hairHex, roughness: 0.86 }));
  const sandalMat = track(new THREE.MeshStandardMaterial({ color: 0x4f311c, roughness: 0.82 }));

  // Articulated legs + Roman calcei / sandals (pivot at hip y = 0.78)
  const makeLeg = (sx: number) => {
    const leg = new THREE.Group();
    leg.position.set(sx, 0.76, 0);
    const thigh = new THREE.Mesh(track(new THREE.CylinderGeometry(0.082, 0.068, 0.42, 8)), skinMat);
    thigh.position.y = -0.21;
    const calf = new THREE.Mesh(track(new THREE.CylinderGeometry(0.066, 0.052, 0.32, 8)), skinMat);
    calf.position.y = -0.54;
    const foot = new THREE.Mesh(track(new THREE.BoxGeometry(0.11, 0.06, 0.22)), sandalMat);
    foot.position.set(0, -0.73, 0.04);
    leg.add(thigh, calf, foot);
    return leg;
  };
  const leftLeg = makeLeg(-0.12);
  const rightLeg = makeLeg(0.12);
  bodyRoot.add(leftLeg, rightLeg);

  // Authentic Roman tunic / stola draped skirt + torso
  const skirtH = identity.isFemale ? 0.76 : 0.44;
  const skirt = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.21, identity.isFemale ? 0.33 : 0.28, skirtH, 14)),
    tunicMat,
  );
  skirt.position.y = identity.isFemale ? 0.48 : 0.76;
  skirt.castShadow = true;
  bodyRoot.add(skirt);

  const torso = new THREE.Mesh(track(new THREE.CylinderGeometry(0.23, 0.20, 0.56, 12)), tunicMat);
  torso.position.y = 1.12;
  torso.castShadow = true;
  bodyRoot.add(torso);

  // Clavus / woven belt / apron / pallium cloak (generous radial clearance prevents any cloth z-fighting)
  const belt = new THREE.Mesh(track(new THREE.CylinderGeometry(0.242, 0.246, 0.08, 14)), accentMat);
  belt.position.y = 0.96;
  bodyRoot.add(belt);

  if (identity.cloakHex) {
    const cloakMat = track(new THREE.MeshStandardMaterial({ color: identity.cloakHex, roughness: 0.82 }));
    const drape = new THREE.Mesh(track(new THREE.CylinderGeometry(0.268, 0.292, 0.38, 14, 1, false, 0.15, Math.PI * 1.25)), cloakMat);
    drape.position.set(0, 1.22, -0.02);
    drape.rotation.y = 0.3;
    bodyRoot.add(drape);
  }
  if (identity.hasApron) {
    const apron = new THREE.Mesh(track(new THREE.BoxGeometry(0.36, 0.54, 0.06)), accentMat);
    apron.position.set(0, 0.76, 0.22);
    bodyRoot.add(apron);
  }
  if (identity.hasPouch) {
    const pouch = new THREE.Mesh(track(new THREE.SphereGeometry(0.07, 8, 8)), sandalMat);
    pouch.position.set(0.23, 0.86, 0.08);
    bodyRoot.add(pouch);
  }

  // Articulated shoulders & arms
  const makeArm = (sx: number) => {
    const arm = new THREE.Group();
    arm.position.set(sx, 1.34, 0);
    const sleeve = new THREE.Mesh(track(new THREE.CylinderGeometry(0.075, 0.065, 0.22, 8)), tunicMat);
    sleeve.position.y = -0.1;
    const forearm = new THREE.Mesh(track(new THREE.CylinderGeometry(0.056, 0.048, 0.34, 8)), skinMat);
    forearm.position.y = -0.34;
    const hand = new THREE.Mesh(track(new THREE.SphereGeometry(0.054, 8, 8)), skinMat);
    hand.position.y = -0.52;
    arm.add(sleeve, forearm, hand);
    return arm;
  };
  const leftArm = makeArm(-0.27);
  const rightArm = makeArm(0.27);
  bodyRoot.add(leftArm, rightArm);

  // Baker's wooden bread peel (attached to CHAR_005 right hand, toggled during oven-peel action)
  let propBreadPeel: THREE.Group | undefined;
  let propExchangeLoaf: THREE.Mesh | undefined;
  if (identity.id === 'CHAR_005' || identity.id === 'CHAR_001') {
    const woodMat = track(new THREE.MeshStandardMaterial({ color: 0x7b5230, roughness: 0.78 }));
    const loafMat = track(new THREE.MeshStandardMaterial({ color: 0xc28644, roughness: 0.86 }));
    propExchangeLoaf = new THREE.Mesh(track(new THREE.CylinderGeometry(0.14, 0.16, 0.08, 10)), loafMat);
    propExchangeLoaf.position.set(0, -0.52, 0.14);
    propExchangeLoaf.visible = false;
    rightArm.add(propExchangeLoaf);

    if (identity.id === 'CHAR_005') {
      propBreadPeel = new THREE.Group();
      propBreadPeel.position.set(0, -0.48, 0.08);
      propBreadPeel.rotation.x = 1.15; // Counter-rotates raised arm (-1.18) so peel extends dead-horizontal into oven mouth!
      const handle = new THREE.Mesh(track(new THREE.CylinderGeometry(0.025, 0.025, 1.55, 8)), woodMat);
      handle.rotation.x = Math.PI / 2;
      handle.position.z = 0.6;
      const paddle = new THREE.Mesh(track(new THREE.BoxGeometry(0.32, 0.03, 0.36)), woodMat);
      paddle.position.z = 1.42;
      const peelLoaf = new THREE.Mesh(track(new THREE.CylinderGeometry(0.12, 0.14, 0.07, 10)), loafMat);
      peelLoaf.position.set(0, 0.05, 1.42);
      propBreadPeel.add(handle, paddle, peelLoaf);
      propBreadPeel.visible = false;
      rightArm.add(propBreadPeel);
    }
  }

  // Head & Roman hairstyle (cropped Roman curls or pinned chignon for stola)
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.55, 0);
  const head = new THREE.Mesh(track(new THREE.SphereGeometry(0.155, 12, 10)), skinMat);
  head.scale.set(0.92, 1.05, 0.96);
  head.castShadow = true;
  const hairCap = new THREE.Mesh(
    track(new THREE.SphereGeometry(0.162, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.58)),
    hairMat,
  );
  hairCap.position.y = 0.02;
  headGroup.add(head, hairCap);
  if (identity.isFemale) {
    const chignon = new THREE.Mesh(track(new THREE.SphereGeometry(0.08, 8, 8)), hairMat);
    chignon.position.set(0, 0.01, -0.15);
    headGroup.add(chignon);
  }
  bodyRoot.add(headGroup);

  group.scale.setScalar(identity.scale);

  return {
    id: identity.id,
    group,
    bodyRoot,
    headGroup,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    propBreadPeel,
    propExchangeLoaf,
  };
}

// ============================================================================
// MASTER POMPEII WORLD BUNDLE
// ============================================================================
export interface PompeiiCrowdWalker {
  group: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  minX: number;
  maxX: number;
  z: number;
  speed: number;
  phase: number;
}

export interface PompeiiWorldBundle {
  root: THREE.Group;
  skyDome: THREE.Mesh;
  skyUniforms: {
    uTopColor: { value: THREE.Color };
    uHorizonColor: { value: THREE.Color };
    uBottomColor: { value: THREE.Color };
  };
  cityGroup: THREE.Group;
  vesuviusIntact: THREE.Group;
  vesuviusCaldera: THREE.Group;
  plinianColumn: THREE.Group;
  pumiceParticles: THREE.Points;
  pdcSurgeCloud: THREE.Group;
  ashBlanketGroup: THREE.Group;
  roofTilesGroup: THREE.Group;
  saggingRoofGroup: THREE.Group;
  excavationOverlay: THREE.Group;
  modernArchaeologists: THREE.Group;
  bathsSteamParticles: THREE.Points;
  amphitheatreCrowd: THREE.Group;
  volcanoCutawayStage: THREE.Group;
  cutawayMagmaColumn: THREE.Mesh;
  cutawayGasBubbles: THREE.Points;
  cutawayGlow: THREE.PointLight;
  principalActors: Record<PompeiiCharacterId, ArticulatedRomanActor>;
  crowdWalkers: PompeiiCrowdWalker[];
  ovenFireLight: THREE.PointLight;
  hearthFireLight: THREE.PointLight;
}

function addColliderMesh(
  parent: THREE.Group,
  track: TrackFn,
  box: ColliderBox,
  mat: THREE.Material,
  baseY = 0.24,
): THREE.Mesh {
  const w = box.maxX - box.minX;
  const d = box.maxZ - box.minZ;
  const mesh = new THREE.Mesh(track(new THREE.BoxGeometry(w, box.height, d)), mat);
  mesh.position.set((box.minX + box.maxX) / 2, baseY + box.height / 2, (box.minZ + box.maxZ) / 2);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function buildCypressTree(track: TrackFn, seed: number): THREE.Group {
  const g = new THREE.Group();
  const rng = seededRandom(seed);
  const trunk = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.14, 0.22, 1.8, 7)),
    track(new THREE.MeshStandardMaterial({ color: 0x5c422c, roughness: 0.92 })),
  );
  trunk.position.y = 0.9;
  const foliageMat = track(new THREE.MeshStandardMaterial({ color: 0x2f4d2c, roughness: 0.88 }));
  const cone1 = new THREE.Mesh(track(new THREE.ConeGeometry(0.85, 5.2 + rng() * 1.4, 9)), foliageMat);
  cone1.position.y = 3.8;
  cone1.castShadow = true;
  g.add(trunk, cone1);
  return g;
}

function buildRomanAmphora(track: TrackFn, terracottaMat: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  const body = new THREE.Mesh(track(new THREE.SphereGeometry(0.22, 10, 8)), terracottaMat);
  body.scale.set(0.88, 1.55, 0.88);
  body.position.y = 0.42;
  const neck = new THREE.Mesh(track(new THREE.CylinderGeometry(0.08, 0.11, 0.26, 8)), terracottaMat);
  neck.position.y = 0.78;
  const rim = new THREE.Mesh(track(new THREE.TorusGeometry(0.09, 0.02, 6, 10)), terracottaMat);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.9;
  g.add(body, neck, rim);
  return g;
}

export function buildPompeiiWorld(track: TrackFn): PompeiiWorldBundle {
  const root = new THREE.Group();

  // 1. Atmospheric Mediterranean / Volcanic Sky Dome
  const skyUniforms = {
    uTopColor: { value: new THREE.Color(0x28629c) },
    uHorizonColor: { value: new THREE.Color(0xeed8b4) },
    uBottomColor: { value: new THREE.Color(0x9a8264) },
  };
  const skyDome = new THREE.Mesh(
    track(new THREE.SphereGeometry(320, 28, 18)),
    track(
      new THREE.ShaderMaterial({
        uniforms: skyUniforms,
        side: THREE.BackSide,
        depthWrite: false,
        vertexShader: `
          varying vec3 vPos;
          void main() {
            vPos = position;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: `
          uniform vec3 uTopColor;
          uniform vec3 uHorizonColor;
          uniform vec3 uBottomColor;
          varying vec3 vPos;
          void main() {
            float h = normalize(vPos).y;
            vec3 col = h >= 0.0
              ? mix(uHorizonColor, uTopColor, pow(clamp(h, 0.0, 1.0), 0.58))
              : mix(uHorizonColor, uBottomColor, clamp(-h * 3.0, 0.0, 1.0));
            gl_FragColor = vec4(col, 1.0);
          }
        `,
      }),
    ),
  );
  root.add(skyDome);

  // Shared PBR Roman Materials
  const basaltTex = createBasaltPavingTexture(track);
  const plasterWarmTex = createRomanPlasterTexture(track, '#e0c79e', '#9a3b2a');
  const plasterOchreTex = createRomanPlasterTexture(track, '#d8b478', '#8c4428');
  const frescoTex = createPompeianFrescoTexture(track);
  const tileTex = createTerracottaTileTexture(track);
  const brickTex = createRomanBrickworkTexture(track);

  const basaltMat = track(new THREE.MeshStandardMaterial({ map: basaltTex, roughness: 0.78, metalness: 0.08 }));
  const limestoneMat = track(new THREE.MeshStandardMaterial({ color: 0xd6cab2, roughness: 0.84 }));
  const marbleMat = track(new THREE.MeshStandardMaterial({ color: 0xeae4d6, roughness: 0.36, metalness: 0.06 }));
  const plasterWarmMat = track(new THREE.MeshStandardMaterial({ map: plasterWarmTex, roughness: 0.88 }));
  const plasterOchreMat = track(new THREE.MeshStandardMaterial({ map: plasterOchreTex, roughness: 0.88 }));
  const frescoMat = track(new THREE.MeshStandardMaterial({ map: frescoTex, roughness: 0.78 }));
  const tileMat = track(new THREE.MeshStandardMaterial({ map: tileTex, roughness: 0.82 }));
  const brickMat = track(new THREE.MeshStandardMaterial({ map: brickTex, roughness: 0.88 }));
  const timberMat = track(new THREE.MeshStandardMaterial({ color: 0x623d22, roughness: 0.82 }));
  const terracottaMat = track(new THREE.MeshStandardMaterial({ color: 0xb65d38, roughness: 0.78 }));
  const waterMat = track(
    new THREE.MeshStandardMaterial({ color: 0x266c86, roughness: 0.16, metalness: 0.18, transparent: true, opacity: 0.88 }),
  );
  const ashMat = track(new THREE.MeshStandardMaterial({ color: 0x7a7670, roughness: 0.96 }));

  const cityGroup = new THREE.Group();
  root.add(cityGroup);

  // ============================================================================
  // 2. CAMPANIAN TERRAIN, BAY OF NAPLES & VIA DELL'ABBONDANZA MASTER GRID
  // ============================================================================
  const terrain = new THREE.Mesh(
    track(new THREE.PlaneGeometry(360, 360)),
    track(new THREE.MeshStandardMaterial({ color: 0x7b7a4c, roughness: 0.94 })),
  );
  terrain.rotation.x = -Math.PI / 2;
  terrain.position.y = -0.06;
  terrain.receiveShadow = true;
  cityGroup.add(terrain);

  // Shimmering Bay of Naples to the southwest/south
  const bayWater = new THREE.Mesh(
    track(new THREE.PlaneGeometry(240, 140)),
    track(new THREE.MeshStandardMaterial({ color: 0x1e5c84, roughness: 0.24, metalness: 0.25 })),
  );
  bayWater.rotation.x = -Math.PI / 2;
  bayWater.position.set(-70, -0.03, 128);
  cityGroup.add(bayWater);

  // Main Roman Road: Via dell'Abbondanza (basalt paving z: -4.4..+4.4, x: -75..+75)
  const mainRoad = new THREE.Mesh(track(new THREE.BoxGeometry(150, 0.08, 8.8)), basaltMat);
  mainRoad.position.set(0, -0.04, 0);
  mainRoad.receiveShadow = true;
  cityGroup.add(mainRoad);

  // Cross Street (Cardo) at x = 22
  const crossRoad = new THREE.Mesh(track(new THREE.BoxGeometry(6.8, 0.08, 92)), basaltMat);
  crossRoad.position.set(22, -0.04, 0);
  crossRoad.receiveShadow = true;
  cityGroup.add(crossRoad);

  // Raised Limestone Sidewalks (Crepidines, y = 0.24)
  const northSidewalk = new THREE.Mesh(track(new THREE.BoxGeometry(140, 0.24, 1.85)), limestoneMat);
  northSidewalk.position.set(0, 0.12, -5.32);
  northSidewalk.receiveShadow = true;
  const southSidewalk = new THREE.Mesh(track(new THREE.BoxGeometry(140, 0.24, 1.85)), limestoneMat);
  southSidewalk.position.set(0, 0.12, 5.32);
  southSidewalk.receiveShadow = true;
  cityGroup.add(northSidewalk, southSidewalk);

  // Authentic Pompeian Elliptical Volcanic Stepping Stones (Pondera) across Via dell'Abbondanza!
  const stepStoneMat = track(new THREE.MeshStandardMaterial({ color: 0x4c4a47, roughness: 0.86 }));
  for (const sx of [-12, 0.2, 13.5]) {
    for (const sz of [-2.1, 0, 2.1]) {
      const stone = new THREE.Mesh(track(new THREE.CylinderGeometry(0.42, 0.48, 0.24, 10)), stepStoneMat);
      stone.scale.set(0.78, 1, 1.25);
      stone.position.set(sx, 0.12, sz);
      stone.castShadow = true;
      stone.receiveShadow = true;
      cityGroup.add(stone);
    }
  }

  // Public Street-Corner Water Fountain (Nymphaeum) at (4.8, 0, -4.6)
  const fountainBasin = new THREE.Mesh(track(new THREE.BoxGeometry(1.5, 0.78, 1.3)), stepStoneMat);
  fountainBasin.position.set(4.8, 0.39, -4.65);
  const fountainWater = new THREE.Mesh(track(new THREE.PlaneGeometry(1.22, 1.02)), waterMat);
  fountainWater.rotation.x = -Math.PI / 2;
  fountainWater.position.set(4.8, 0.76, -4.65);
  const fountainStele = new THREE.Mesh(track(new THREE.BoxGeometry(0.45, 1.25, 0.26)), limestoneMat);
  fountainStele.position.set(4.8, 0.65, -5.28);
  cityGroup.add(fountainBasin, fountainWater, fountainStele);

  // ============================================================================
  // 3. HERO INSULA BUILT DIRECTLY FROM POMPEII_COLLIDERS (100% 1:1 SPATIAL TRUTH!)
  // ============================================================================
  // Interior paved floors (y = 0.26) for Taberna, Domus, and Bakery
  const tabernaFloor = new THREE.Mesh(track(new THREE.BoxGeometry(10.0, 0.26, 8.2)), limestoneMat);
  tabernaFloor.position.set(-1.0, 0.13, -10.3);
  tabernaFloor.receiveShadow = true;

  const domusFloor = new THREE.Mesh(track(new THREE.BoxGeometry(14.0, 0.26, 16.0)), marbleMat);
  domusFloor.position.set(11.0, 0.13, -14.2);
  domusFloor.receiveShadow = true;

  const bakeryFloor = new THREE.Mesh(track(new THREE.BoxGeometry(12.0, 0.26, 10.0)), limestoneMat);
  bakeryFloor.position.set(-12.0, 0.13, -11.2);
  bakeryFloor.receiveShadow = true;
  cityGroup.add(tabernaFloor, domusFloor, bakeryFloor);

  // Build every registered wall & counter directly from POMPEII_COLLIDERS
  for (const box of POMPEII_COLLIDERS) {
    if (box.id === 'domus-impluvium' || box.id === 'bakery-oven' || box.id === 'bakery-mill' || box.id === 'baths-warm-pool') {
      continue; // Built with custom sculptural Roman geometry matching exact collider bounds below!
    }
    let mat: THREE.Material = plasterWarmMat;
    if (box.id.startsWith('domus-') && !box.id.includes('front')) mat = frescoMat;
    if (box.id.startsWith('bakery-front') || box.id.startsWith('bakery-west') || box.id.startsWith('bakery-back')) mat = plasterOchreMat;
    if (box.id.includes('counter')) mat = marbleMat;
    if (box.id === 'bakery-kneading-table') mat = timberMat;
    if (box.id === 'domus-kitchen-hearth') mat = brickMat;
    addColliderMesh(cityGroup, track, box, mat, 0.24);
  }

  // Timber Doorway Lintels above the 3 Open Hero Portals (High clearance y=3.3..4.4 so characters pass freely beneath!)
  const addLintel = (x0: number, x1: number, z: number, yBottom: number, yTop: number, mat: THREE.Material) => {
    const mesh = new THREE.Mesh(track(new THREE.BoxGeometry(x1 - x0, yTop - yBottom, 0.56)), mat);
    mesh.position.set((x0 + x1) / 2, (yBottom + yTop) / 2, z);
    mesh.castShadow = true;
    cityGroup.add(mesh);
  };
  addLintel(-2.8, 2.2, -6.25, 3.35, 4.64, plasterWarmMat);
  addLintel(9.6, 12.4, -6.25, 3.45, 5.24, plasterWarmMat);
  addLintel(-14.5, -8.5, -6.25, 3.35, 4.64, plasterOchreMat);

  // --- TABERNA DETAILS (Seq 01: Dolia inset vessels, hanging amphorae, timber awning, bread/olive bowls) ---
  for (let d = 0; d < 3; d++) {
    const doliumRim = new THREE.Mesh(track(new THREE.TorusGeometry(0.24, 0.04, 8, 14)), terracottaMat);
    doliumRim.rotation.x = Math.PI / 2;
    doliumRim.position.set(-0.9 + d * 1.05, 1.32, -8.3);
    cityGroup.add(doliumRim);
  }
  for (let a = 0; a < 4; a++) {
    const amp = buildRomanAmphora(track, terracottaMat);
    amp.position.set(-4.8 + a * 0.62, 0.26, -13.1);
    cityGroup.add(amp);
  }
  // Taberna street-front timber portico beam (provides realistic shelter for the family in Seq 06!)
  const shopAwning = new THREE.Mesh(track(new THREE.BoxGeometry(9.6, 0.14, 1.85)), tileMat);
  shopAwning.position.set(-1.0, 3.38, -5.45);
  shopAwning.rotation.x = 0.22;
  shopAwning.castShadow = true;
  cityGroup.add(shopAwning);

  // --- ROMAN DOMUS INTERIOR DETAILS (Seq 02: Impluvium marble basin, Compluvium columns, Kitchen hearth & dining klinai) ---
  const impluviumRim = new THREE.Mesh(track(new THREE.BoxGeometry(3.4, 0.36, 3.0)), marbleMat);
  impluviumRim.position.set(11.0, 0.42, -14.3);
  const impluviumWater = new THREE.Mesh(track(new THREE.PlaneGeometry(2.8, 2.4)), waterMat);
  impluviumWater.rotation.x = -Math.PI / 2;
  impluviumWater.position.set(11.0, 0.61, -14.3);
  cityGroup.add(impluviumRim, impluviumWater);

  // 4 Corinthian-style stuccoed peristyle columns framing the marble impluvium (at exact basin corners!)
  const colGeo = track(new THREE.CylinderGeometry(0.18, 0.22, 4.3, 12));
  for (const [cx, cz] of [
    [9.45, -12.95],
    [12.55, -12.95],
    [9.45, -15.65],
    [12.55, -15.65],
  ]) {
    const col = new THREE.Mesh(colGeo, marbleMat);
    col.position.set(cx, 2.4, cz);
    col.castShadow = true;
    cityGroup.add(col);
  }

  // Kitchen hearth glowing embers + terracotta cooking pot (CHAR_003's workspace in Seq 02!)
  const hearthEmber = new THREE.Mesh(
    track(new THREE.SphereGeometry(0.28, 10, 8)),
    track(new THREE.MeshStandardMaterial({ color: 0xff6e24, emissive: new THREE.Color(0xff5210), emissiveIntensity: 2.0 })),
  );
  hearthEmber.scale.set(1.2, 0.45, 1.0);
  hearthEmber.position.set(5.45, 1.32, -17.8);
  const cookPot = new THREE.Mesh(track(new THREE.SphereGeometry(0.26, 10, 8)), terracottaMat);
  cookPot.position.set(5.45, 1.56, -17.8);
  const hearthFireLight = new THREE.PointLight(0xff8e3c, 2.6, 12, 1.4);
  hearthFireLight.position.set(5.6, 2.0, -17.5);
  cityGroup.add(hearthEmber, cookPot, hearthFireLight);

  // Domestic wooden dining table & amphorae along east atrium wall
  const diningTable = new THREE.Mesh(track(new THREE.BoxGeometry(1.5, 0.78, 2.2)), timberMat);
  diningTable.position.set(16.4, 0.65, -15.2);
  cityGroup.add(diningTable);
  const domusAmp = buildRomanAmphora(track, terracottaMat);
  domusAmp.position.set(16.2, 0.26, -18.2);
  cityGroup.add(domusAmp);

  // --- ROMAN BAKERY / PISTRINUM DETAILS (Seq 03: Domed Brick Oven, Hourglass Volcanic Grain Mill & Bread Loaves) ---
  const ovenBase = new THREE.Mesh(track(new THREE.BoxGeometry(2.9, 1.15, 3.1)), brickMat);
  ovenBase.position.set(-15.3, 0.82, -13.3);
  const ovenDome = new THREE.Mesh(track(new THREE.SphereGeometry(1.38, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.56)), brickMat);
  ovenDome.position.set(-15.3, 1.36, -13.3);
  const ovenMouth = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.45, 0.45, 0.3, 12)),
    track(new THREE.MeshStandardMaterial({ color: 0xff6218, emissive: new THREE.Color(0xff4e0a), emissiveIntensity: 2.2 })),
  );
  ovenMouth.rotation.z = Math.PI / 2;
  ovenMouth.position.set(-13.86, 1.36, -13.3);
  const ovenFireLight = new THREE.PointLight(0xff7e2e, 3.6, 14, 1.4);
  ovenFireLight.position.set(-13.2, 1.8, -13.2);
  cityGroup.add(ovenBase, ovenDome, ovenMouth, ovenFireLight);

  // Authentic Pompeian Hourglass Basalt Grain Mill (Mola Asinaria) at (-9.0, -12.4)
  const molaBase = new THREE.Mesh(track(new THREE.CylinderGeometry(0.75, 0.82, 0.65, 14)), stepStoneMat);
  molaBase.position.set(-9.0, 0.58, -12.4);
  const molaLower = new THREE.Mesh(track(new THREE.ConeGeometry(0.58, 0.72, 14)), stepStoneMat);
  molaLower.position.set(-9.0, 1.24, -12.4);
  const molaUpper = new THREE.Mesh(track(new THREE.CylinderGeometry(0.68, 0.46, 0.62, 14)), stepStoneMat);
  molaUpper.position.set(-9.0, 1.65, -12.4);
  cityGroup.add(molaBase, molaLower, molaUpper);

  // Freshly baked segmented round Roman bread loaves (panis quadratus) on bakery counter & kneading table!
  const loafMat = track(new THREE.MeshStandardMaterial({ color: 0xc28644, roughness: 0.85 }));
  const doughMat = track(new THREE.MeshStandardMaterial({ color: 0xeee2c6, roughness: 0.9 }));
  for (let b = 0; b < 4; b++) {
    const loaf = new THREE.Mesh(track(new THREE.CylinderGeometry(0.16, 0.19, 0.09, 10)), loafMat);
    loaf.position.set(-13.2 + b * 0.68, 1.34, -8.2);
    cityGroup.add(loaf);
  }
  const doughMound = new THREE.Mesh(track(new THREE.SphereGeometry(0.24, 10, 8)), doughMat);
  doughMound.scale.set(1.2, 0.48, 1.0);
  doughMound.position.set(-11.5, 1.25, -11.25);
  cityGroup.add(doughMound);

  // ============================================================================
  // 4. TERRACOTTA ROOFS (INTACT vs PROGRESSIVE PUMICE-LOADED SAG IN SEQ 06-07)
  // ============================================================================
  const roofTilesGroup = new THREE.Group();
  const saggingRoofGroup = new THREE.Group();
  saggingRoofGroup.visible = false;

  const buildPitchedRoof = (
    parent: THREE.Group,
    cx: number,
    cy: number,
    cz: number,
    w: number,
    d: number,
    mat: THREE.Material,
    sag = 0,
  ) => {
    const g = new THREE.Group();
    const slope = Math.hypot(d / 2 + 0.5, 1.35);
    const leftSlope = new THREE.Mesh(track(new THREE.BoxGeometry(w + 0.6, 0.18, slope)), mat);
    leftSlope.position.set(0, 0.68 - sag, -d * 0.25);
    leftSlope.rotation.x = -0.34 - sag * 0.25;
    leftSlope.castShadow = true;
    const rightSlope = new THREE.Mesh(track(new THREE.BoxGeometry(w + 0.6, 0.18, slope)), mat);
    rightSlope.position.set(0, 0.68 - sag, d * 0.25);
    rightSlope.rotation.x = 0.34 + sag * 0.25;
    rightSlope.castShadow = true;
    g.add(leftSlope, rightSlope);
    g.position.set(cx, cy, cz);
    parent.add(g);
  };

  // Taberna & Bakery intact roofs (Domus has authentic open compluvium sky court so sunlight fills the atrium!)
  buildPitchedRoof(roofTilesGroup, -1.0, 4.65, -10.2, 10.2, 8.4, tileMat, 0);
  buildPitchedRoof(roofTilesGroup, -12.0, 4.65, -11.2, 12.2, 10.2, tileMat, 0);
  // Domus open compluvium perimeter eaves (leaving open sunlit atrium sky shaft above impluvium!)
  const eaveN = new THREE.Mesh(track(new THREE.BoxGeometry(14.4, 0.22, 4.6)), tileMat);
  eaveN.position.set(11.0, 5.25, -19.8);
  const eaveS = new THREE.Mesh(track(new THREE.BoxGeometry(14.4, 0.22, 4.2)), tileMat);
  eaveS.position.set(11.0, 5.25, -8.2);
  const eaveW = new THREE.Mesh(track(new THREE.BoxGeometry(4.4, 0.22, 8.2)), tileMat);
  eaveW.position.set(6.2, 5.25, -14.2);
  const eaveE = new THREE.Mesh(track(new THREE.BoxGeometry(4.4, 0.22, 8.2)), tileMat);
  eaveE.position.set(15.8, 5.25, -14.2);
  roofTilesGroup.add(eaveN, eaveS, eaveW, eaveE);

  // Heavy ash-loaded / collapsed roof variant for Seq 07 burial
  buildPitchedRoof(saggingRoofGroup, -1.0, 4.3, -10.2, 10.2, 8.4, ashMat, 0.55);
  buildPitchedRoof(saggingRoofGroup, -12.0, 4.2, -11.2, 12.2, 10.2, ashMat, 0.65);

  // Surrounding Roman Urban Insulae (South side of Via dell'Abbondanza & East/West town blocks — consistent across all shots!)
  const blockSpecs: Array<[number, number, number, number, number]> = [
    [-12, 11.2, 11.5, 4.8, 9.6],
    [1.0, 11.4, 12.0, 5.4, 10.0],
    [13.5, 11.0, 10.2, 4.6, 9.2],
    [32.0, -11.0, 12.5, 5.0, 9.8],
    [32.0, 11.2, 12.0, 4.6, 9.6],
    [-27.0, -10.8, 9.5, 4.4, 8.6],
    [11.0, -31.0, 14.0, 5.2, 10.0],
    [-8.0, -29.0, 13.0, 4.8, 9.5],
    [31.0, -28.0, 12.0, 4.5, 10.5],
  ];
  blockSpecs.forEach(([bx, bz, bw, bh, bd], idx) => {
    const wall = new THREE.Mesh(
      track(new THREE.BoxGeometry(bw, bh, bd)),
      idx % 2 === 0 ? plasterWarmMat : plasterOchreMat,
    );
    wall.position.set(bx, bh / 2 + 0.15, bz);
    wall.castShadow = true;
    wall.receiveShadow = true;
    cityGroup.add(wall);
    buildPitchedRoof(roofTilesGroup, bx, bh + 0.15, bz, bw, bd, tileMat, 0);
  });

  cityGroup.add(roofTilesGroup, saggingRoofGroup);

  // ============================================================================
  // 5. FORUM & TEMPLE OF JUPITER (NORTHWEST, ORIENTED STRAIGHT TOWARD VESUVIUS!)
  // ============================================================================
  const forumGroup = new THREE.Group();
  forumGroup.position.set(-34, 0.24, -24);
  const forumPlaza = new THREE.Mesh(track(new THREE.BoxGeometry(28, 0.12, 34)), limestoneMat);
  forumPlaza.receiveShadow = true;
  forumGroup.add(forumPlaza);

  // Temple of Jupiter Podium & Hexastyle Columns on North End of Forum
  const templePodium = new THREE.Mesh(track(new THREE.BoxGeometry(11.5, 2.2, 15.0)), limestoneMat);
  templePodium.position.set(0, 1.1, -11.5);
  templePodium.castShadow = true;
  const templeCella = new THREE.Mesh(track(new THREE.BoxGeometry(9.2, 5.4, 9.0)), plasterWarmMat);
  templeCella.position.set(0, 4.9, -13.8);
  templeCella.castShadow = true;
  forumGroup.add(templePodium, templeCella);

  for (let c = 0; c < 6; c++) {
    const col = new THREE.Mesh(track(new THREE.CylinderGeometry(0.32, 0.38, 5.4, 12)), marbleMat);
    col.position.set(-4.6 + c * 1.84, 4.9, -5.2);
    col.castShadow = true;
    forumGroup.add(col);
  }
  const pediment = new THREE.Mesh(track(new THREE.ConeGeometry(6.8, 2.4, 4)), tileMat);
  pediment.rotation.y = Math.PI / 4;
  pediment.scale.set(1.25, 1, 1.6);
  pediment.position.set(0, 8.8, -11.0);
  forumGroup.add(pediment);

  // East & West Forum Colonnades
  for (const side of [-12.2, 12.2]) {
    for (let i = 0; i < 8; i++) {
      const col = new THREE.Mesh(track(new THREE.CylinderGeometry(0.24, 0.28, 4.4, 10)), marbleMat);
      col.position.set(side, 2.2, -12 + i * 3.8);
      col.castShadow = true;
      forumGroup.add(col);
    }
    const entablature = new THREE.Mesh(track(new THREE.BoxGeometry(1.1, 0.7, 29.0)), limestoneMat);
    entablature.position.set(side, 4.65, 1.2);
    forumGroup.add(entablature);
  }
  cityGroup.add(forumGroup);

  // ============================================================================
  // 6. STABIAN-INSPIRED PUBLIC BATHS (CALDARIUM POOL & VAULTED COLONNADE, SEQ 04)
  // ============================================================================
  const bathsGroup = new THREE.Group();
  bathsGroup.position.set(-24, 0.26, 18.0);
  const bathsFloor = new THREE.Mesh(track(new THREE.BoxGeometry(14.5, 0.14, 12.5)), marbleMat);
  bathsFloor.receiveShadow = true;
  const warmPoolRim = new THREE.Mesh(track(new THREE.BoxGeometry(5.0, 0.45, 4.6)), marbleMat);
  warmPoolRim.position.set(0, 0.22, 0);
  const warmPoolWater = new THREE.Mesh(track(new THREE.PlaneGeometry(4.3, 3.9)), waterMat);
  warmPoolWater.rotation.x = -Math.PI / 2;
  warmPoolWater.position.set(0, 0.46, 0);
  // Vaulted Roman stucco back wall & marble colonnade
  const bathsBackWall = new THREE.Mesh(track(new THREE.BoxGeometry(14.5, 6.2, 0.65)), frescoMat);
  bathsBackWall.position.set(0, 3.1, 6.1);
  const bathsLeftWall = new THREE.Mesh(track(new THREE.BoxGeometry(0.65, 6.2, 12.5)), plasterWarmMat);
  bathsLeftWall.position.set(-7.1, 3.1, 0);
  const bathsRightWall = new THREE.Mesh(track(new THREE.BoxGeometry(0.65, 6.2, 12.5)), plasterWarmMat);
  bathsRightWall.position.set(7.1, 3.1, 0);
  bathsGroup.add(bathsFloor, warmPoolRim, warmPoolWater, bathsBackWall, bathsLeftWall, bathsRightWall);
  for (let c = 0; c < 4; c++) {
    const col = new THREE.Mesh(track(new THREE.CylinderGeometry(0.24, 0.28, 5.2, 12)), marbleMat);
    col.position.set(-4.8 + c * 3.2, 2.6, 3.8);
    bathsGroup.add(col);
  }
  // Gentle rising hypocaust steam above warm bath pool (soft radial mist sprite — zero square pixels!)
  const steamTex = makeCanvasTexture(track, 64, 64, (ctx, w, h) => {
    const grad = ctx.createRadialGradient(w / 2, h / 2, 2, w / 2, h / 2, w / 2);
    grad.addColorStop(0, 'rgba(255, 252, 245, 0.95)');
    grad.addColorStop(0.45, 'rgba(244, 240, 232, 0.45)');
    grad.addColorStop(1, 'rgba(244, 240, 232, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
  });
  const steamCount = 72;
  const steamPos = new Float32Array(steamCount * 3);
  const rngSteam = seededRandom(7908);
  for (let i = 0; i < steamCount; i++) {
    steamPos[i * 3] = (rngSteam() - 0.5) * 3.8;
    steamPos[i * 3 + 1] = 0.6 + rngSteam() * 3.2;
    steamPos[i * 3 + 2] = (rngSteam() - 0.5) * 3.4;
  }
  const steamGeo = track(new THREE.BufferGeometry());
  steamGeo.setAttribute('position', new THREE.BufferAttribute(steamPos, 3));
  const bathsSteamParticles = new THREE.Points(
    steamGeo,
    track(
      new THREE.PointsMaterial({
        color: 0xf8f4ec,
        map: steamTex,
        size: 0.95,
        transparent: true,
        opacity: 0.34,
        depthWrite: false,
      }),
    ),
  );
  bathsGroup.add(bathsSteamParticles);
  cityGroup.add(bathsGroup);

  // ============================================================================
  // 7. POMPEII AMPHITHEATRE (ELLIPTICAL STONE ARENA & TIERED CAVEA, SEQ 04)
  // Positioned cleanly in the southeastern quarter with wide open clearance from urban blocks
  // ============================================================================
  const amphitheatre = new THREE.Group();
  amphitheatre.position.set(54, 0.24, 36);
  const arenaFloor = new THREE.Mesh(
    track(new THREE.CylinderGeometry(9.5, 9.5, 0.2, 28)),
    track(new THREE.MeshStandardMaterial({ color: 0xd4b686, roughness: 0.92 })),
  );
  arenaFloor.scale.set(1.25, 1, 0.92);
  amphitheatre.add(arenaFloor);

  // 4 tiered elliptical limestone seating cavea rings
  for (let tier = 0; tier < 4; tier++) {
    const r = 10.6 + tier * 1.9;
    const ring = new THREE.Mesh(track(new THREE.TorusGeometry(r, 0.95, 8, 32)), limestoneMat);
    ring.rotation.x = Math.PI / 2;
    ring.scale.set(1.25, 0.92, 1.0);
    ring.position.y = 0.8 + tier * 1.35;
    ring.castShadow = true;
    amphitheatre.add(ring);
  }
  // Seated Roman spectators in authentic varied tunics along the amphitheatre cavea
  const amphitheatreCrowd = new THREE.Group();
  const specColors = [0xa84c2e, 0xd8cdb8, 0x3b5875, 0xc49442, 0x84322e, 0x5c6854];
  const rngAmp = seededRandom(7910);
  for (let s = 0; s < 56; s++) {
    const ang = (s / 56) * Math.PI * 2;
    const tier = s % 3;
    const r = 10.8 + tier * 1.9;
    const fig = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.18, 0.24, 0.95, 8)),
      track(new THREE.MeshStandardMaterial({ color: specColors[s % specColors.length], roughness: 0.85 })),
    );
    fig.position.set(Math.cos(ang) * r * 1.25, 1.85 + tier * 1.35, Math.sin(ang) * r * 0.92);
    const hd = new THREE.Mesh(
      track(new THREE.SphereGeometry(0.14, 8, 8)),
      track(new THREE.MeshStandardMaterial({ color: 0xc89672, roughness: 0.72 })),
    );
    hd.position.set(fig.position.x, fig.position.y + 0.62 + rngAmp() * 0.05, fig.position.z);
    amphitheatreCrowd.add(fig, hd);
  }
  amphitheatre.add(amphitheatreCrowd);
  cityGroup.add(amphitheatre);

  // Mediterranean Cypresses framing the perimeter hillside (explicitly clear of Amphitheatre arena!)
  const rngTree = seededRandom(7912);
  for (let t = 0; t < 26; t++) {
    const ang = (t / 26) * Math.PI * 2;
    const rad = 54 + rngTree() * 24;
    const tx = Math.cos(ang) * rad;
    const tz = Math.sin(ang) * rad;
    const scale = 0.85 + rngTree() * 0.45;
    if (Math.hypot(tx - 54, tz - 36) < 26) continue;
    const tree = buildCypressTree(track, 900 + t);
    tree.position.set(tx, 0, tz);
    tree.scale.setScalar(scale);
    cityGroup.add(tree);
  }

  // ============================================================================
  // 8. MOUNT VESUVIUS (NORTH HORIZON AT z = -155: INTACT CONE vs CALDERA + ERUPTION VFX)
  // ============================================================================
  const vesuviusIntact = new THREE.Group();
  vesuviusIntact.position.set(0, -0.5, -155);
  const vesSlopeMat = track(new THREE.MeshStandardMaterial({ color: 0x5c6848, roughness: 0.92 }));
  const vesPeakMat = track(new THREE.MeshStandardMaterial({ color: 0x6b6054, roughness: 0.94 }));
  const mainCone = new THREE.Mesh(track(new THREE.CylinderGeometry(11, 96, 58, 32)), vesSlopeMat);
  mainCone.position.y = 29;
  const summitCrown = new THREE.Mesh(track(new THREE.CylinderGeometry(6, 22, 14, 24)), vesPeakMat);
  summitCrown.position.set(-2, 54, 0);
  const sommaShoulder = new THREE.Mesh(track(new THREE.CylinderGeometry(8, 62, 42, 24)), vesSlopeMat);
  sommaShoulder.position.set(34, 21, -12);
  vesuviusIntact.add(mainCone, summitCrown, sommaShoulder);
  cityGroup.add(vesuviusIntact);

  // Post-AD 79 double-peaked Mount Somma + Vesuvius Caldera silhouette (Seq 08 modern Pompeii!)
  const vesuviusCaldera = new THREE.Group();
  vesuviusCaldera.position.set(0, -0.5, -155);
  const calderaMat = track(new THREE.MeshStandardMaterial({ color: 0x66645a, roughness: 0.94 }));
  const truncatedCone = new THREE.Mesh(track(new THREE.CylinderGeometry(17, 92, 46, 28)), calderaMat);
  truncatedCone.position.y = 23;
  const sommaTwin = new THREE.Mesh(track(new THREE.CylinderGeometry(7, 50, 42, 22)), vesSlopeMat);
  sommaTwin.position.set(36, 21, -10);
  vesuviusCaldera.add(truncatedCone, sommaTwin);
  vesuviusCaldera.visible = false;
  cityGroup.add(vesuviusCaldera);

  // --- VOLCANIC PHASE 1: PLINIAN "UMBRELLA PINE" ERUPTION COLUMN (SEQ 06) ---
  const plinianColumn = new THREE.Group();
  plinianColumn.position.set(0, 46, -155);
  const plumeMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x4e4a46,
      roughness: 0.96,
      transparent: true,
      opacity: 0.92,
    }),
  );
  const plumeStem = new THREE.Mesh(track(new THREE.CylinderGeometry(14, 7, 78, 18)), plumeMat);
  plumeStem.position.y = 38;
  plinianColumn.add(plumeStem);
  // Spreading stratospheric umbrella pine canopy (Pliny's famous pine-tree description!)
  for (let p = 0; p < 14; p++) {
    const ang = (p / 14) * Math.PI * 2;
    const rad = p < 5 ? 14 : 34;
    const puff = new THREE.Mesh(track(new THREE.DodecahedronGeometry(16 + (p % 3) * 5, 1)), plumeMat);
    puff.position.set(Math.cos(ang) * rad, 74 + (p % 2) * 8, Math.sin(ang) * rad * 0.75);
    plinianColumn.add(puff);
  }
  plinianColumn.visible = false;
  cityGroup.add(plinianColumn);

  // Falling White/Grey Pumice Lapilli & Volcanic Ash Particles (Seq 06–07)
  const pumiceCount = 720;
  const pumicePos = new Float32Array(pumiceCount * 3);
  const rngPum = seededRandom(7979);
  for (let i = 0; i < pumiceCount; i++) {
    pumicePos[i * 3] = -38 + rngPum() * 76;
    pumicePos[i * 3 + 1] = rngPum() * 24;
    pumicePos[i * 3 + 2] = -36 + rngPum() * 68;
  }
  const pumiceGeo = track(new THREE.BufferGeometry());
  pumiceGeo.setAttribute('position', new THREE.BufferAttribute(pumicePos, 3));
  const pumiceParticles = new THREE.Points(
    pumiceGeo,
    track(
      new THREE.PointsMaterial({
        color: 0xd8d2c6,
        size: 0.16,
        transparent: true,
        opacity: 0.78,
        depthWrite: false,
      }),
    ),
  );
  pumiceParticles.visible = false;
  cityGroup.add(pumiceParticles);

  // --- VOLCANIC PHASE 2: PYROCLASTIC DENSITY CURRENT (PDC) SURGE CLOUD (SEQ 07) ---
  const pdcSurgeCloud = new THREE.Group();
  const pdcMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x625b54,
      roughness: 0.96,
      transparent: true,
      opacity: 0.92,
    }),
  );
  for (let c = 0; c < 18; c++) {
    const lobe = new THREE.Mesh(track(new THREE.DodecahedronGeometry(6.5 + (c % 4) * 2.4, 1)), pdcMat);
    lobe.position.set(-28 + c * 3.4, 3.6 + (c % 3) * 2.2, (c % 2) * 3.5);
    pdcSurgeCloud.add(lobe);
  }
  pdcSurgeCloud.position.set(0, 0, -56);
  pdcSurgeCloud.visible = false;
  cityGroup.add(pdcSurgeCloud);

  // Progressive Volcanic Ash & Tephra Deposit Blanket (Seq 06-07 burial -> cleared in Seq 08)
  const ashBlanketGroup = new THREE.Group();
  const streetAsh = new THREE.Mesh(track(new THREE.BoxGeometry(148, 2.2, 86)), ashMat);
  streetAsh.position.set(0, -1.0, -4);
  ashBlanketGroup.add(streetAsh);
  ashBlanketGroup.visible = false;
  cityGroup.add(ashBlanketGroup);

  // ============================================================================
  // 9. MODERN ARCHAEOLOGICAL EXCAVATION OVERLAY (SEQ 08)
  // ============================================================================
  const excavationOverlay = new THREE.Group();
  // Exposed weathered Roman masonry ruin walls, protective archaeological cordons & survey poles
  const cordonPostMat = track(new THREE.MeshStandardMaterial({ color: 0x484440, roughness: 0.65 }));
  const cordonRopeMat = track(new THREE.MeshStandardMaterial({ color: 0xd6c496, roughness: 0.85 }));
  for (let p = 0; p < 7; p++) {
    const px = -14 + p * 4.5;
    const post = new THREE.Mesh(track(new THREE.CylinderGeometry(0.05, 0.05, 1.0, 6)), cordonPostMat);
    post.position.set(px, 0.74, -4.55);
    excavationOverlay.add(post);
  }
  const rope = new THREE.Mesh(track(new THREE.BoxGeometry(27.0, 0.04, 0.04)), cordonRopeMat);
  rope.position.set(-0.5, 1.02, -4.55);
  excavationOverlay.add(rope);
  // Stratigraphic volcanic tephra excavation bank preserved at east margin showing ash depth!
  const ashBank = new THREE.Mesh(track(new THREE.BoxGeometry(14.0, 3.8, 10.0)), ashMat);
  ashBank.position.set(27.5, 1.9, -12.5);
  excavationOverlay.add(ashBank);
  excavationOverlay.visible = false;
  cityGroup.add(excavationOverlay);

  // Modern Archaeologists documenting the cleared Via dell'Abbondanza (Seq 08)
  const modernArchaeologists = new THREE.Group();
  const archSpecs: Array<[number, number, number, number]> = [
    [-2.5, 0.24, -5.2, 0x4d6b7a],
    [1.8, 0.24, -5.3, 0x7c6a4e],
    [8.2, 0.24, -5.2, 0x566b52],
  ];
  for (const [ax, ay, az, shirtHex] of archSpecs) {
    const arch = new THREE.Group();
    const legs = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.16, 0.17, 0.84, 10)),
      track(new THREE.MeshStandardMaterial({ color: 0x4b463e, roughness: 0.88 })),
    );
    legs.position.y = 0.42;
    const jacket = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.21, 0.19, 0.62, 10)),
      track(new THREE.MeshStandardMaterial({ color: shirtHex, roughness: 0.84 })),
    );
    jacket.position.y = 1.12;
    const hd = new THREE.Mesh(
      track(new THREE.SphereGeometry(0.145, 10, 8)),
      track(new THREE.MeshStandardMaterial({ color: 0xc89a78, roughness: 0.72 })),
    );
    hd.position.y = 1.56;
    const sunHat = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.24, 0.28, 0.08, 12)),
      track(new THREE.MeshStandardMaterial({ color: 0xd8c6a2, roughness: 0.88 })),
    );
    sunHat.position.y = 1.66;
    const clipboard = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.24, 0.03, 0.32)),
      track(new THREE.MeshStandardMaterial({ color: 0x8e6b44, roughness: 0.76 })),
    );
    clipboard.position.set(0.18, 1.1, 0.28);
    clipboard.rotation.x = 0.35;
    arch.add(legs, jacket, hd, sunHat, clipboard);
    arch.position.set(ax, ay, az);
    arch.lookAt(ax, ay, -10);
    modernArchaeologists.add(arch);
  }
  modernArchaeologists.visible = false;
  cityGroup.add(modernArchaeologists);

  // ============================================================================
  // 10. PERSISTENT PRINCIPAL CHARACTERS (CHAR_001 – CHAR_005) & CONTROLLED CROWD
  // ============================================================================
  const principalActors = {} as Record<PompeiiCharacterId, ArticulatedRomanActor>;
  for (const id of Object.keys(POMPEII_CHARACTER_REGISTRY) as PompeiiCharacterId[]) {
    const actor = buildArticulatedRomanCharacter(track, POMPEII_CHARACTER_REGISTRY[id]);
    cityGroup.add(actor.group);
    principalActors[id] = actor;
  }

  // Controlled background crowd strictly on the SOUTH sidewalk (z = +5.25) so they NEVER
  // collide with our north-side hero family, walls, or doorways!
  const crowdWalkers: PompeiiCrowdWalker[] = [];
  const crowdTints = [0x8c5638, 0x5c6e58, 0xc8b89a, 0x4d5d76, 0x9e3f32, 0xb88c4a];
  for (let i = 0; i < 6; i++) {
    const idSpec: PompeiiCharacterIdentity = {
      id: 'CHAR_002',
      role: 'Street Citizen',
      illustrativeLabel: 'Background Citizen',
      tunicHex: crowdTints[i],
      accentHex: 0x62442c,
      hairHex: 0x2c2018,
      skinHex: 0xc49270,
      scale: 0.94 + (i % 3) * 0.04,
      capsuleRadius: 0.32,
      isFemale: i % 2 === 1,
    };
    const built = buildArticulatedRomanCharacter(track, idSpec);
    const minX = -22 + i * 7.2;
    const maxX = minX + 5.2; // Non-overlapping individual patrol lanes!
    const z = 5.25;
    built.group.position.set(minX, 0.24, z);
    cityGroup.add(built.group);
    crowdWalkers.push({
      group: built.group,
      leftLeg: built.leftLeg,
      rightLeg: built.rightLeg,
      leftArm: built.leftArm,
      rightArm: built.rightArm,
      minX,
      maxX,
      z,
      speed: 0.72 + (i % 3) * 0.14,
      phase: i * 1.15,
    });
  }

  // ============================================================================
  // 11. SCIENTIFIC VOLCANIC CROSS-SECTION CUTAWAY STAGE (SEQ 05B, ISOLATED AT y = -68)
  // ============================================================================
  const volcanoCutawayStage = new THREE.Group();
  volcanoCutawayStage.position.set(0, -68, 0);
  volcanoCutawayStage.visible = false;

  // Stratified Campanian limestone & Somma volcanic rock block
  const strataColors = [0x3d3834, 0x52483f, 0x685b4c, 0x7c6f5c, 0x596646];
  for (let s = 0; s < strataColors.length; s++) {
    const layer = new THREE.Mesh(
      track(new THREE.BoxGeometry(24, 1.5, 8.5)),
      track(new THREE.MeshStandardMaterial({ color: strataColors[s], roughness: 0.92 })),
    );
    layer.position.set(0, -3.5 + s * 1.5, -4.4);
    volcanoCutawayStage.add(layer);
  }
  // Cutaway volcanic cone symmetric back-half section facing +Z camera cleanly
  const halfCone = new THREE.Mesh(
    track(new THREE.ConeGeometry(11.8, 8.8, 24, 1, false, Math.PI * 0.5, Math.PI)),
    track(new THREE.MeshStandardMaterial({ color: 0x6e7358, roughness: 0.88, side: THREE.DoubleSide })),
  );
  halfCone.position.set(0, 7.6, -4.4);
  volcanoCutawayStage.add(halfCone);

  // Pressurising Deep Phonolitic Magma Chamber + Central Volcanic Conduit
  const magmaMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xe84c18,
      emissive: new THREE.Color(0xdc3a0e),
      emissiveIntensity: 1.45,
      roughness: 0.42,
    }),
  );
  const magmaChamber = new THREE.Mesh(track(new THREE.SphereGeometry(3.4, 18, 14)), magmaMat);
  magmaChamber.scale.set(1.65, 0.78, 0.65);
  magmaChamber.position.set(0, -2.2, -0.4);
  const cutawayMagmaColumn = new THREE.Mesh(track(new THREE.CylinderGeometry(0.62, 1.25, 13.8, 14)), magmaMat);
  cutawayMagmaColumn.position.set(0, 4.4, -0.4);
  const cutawayGlow = new THREE.PointLight(0xff6a24, 4.8, 22, 1.3);
  cutawayGlow.position.set(0, 2.5, 3.2);
  volcanoCutawayStage.add(magmaChamber, cutawayMagmaColumn, cutawayGlow);

  // Rising volatile gas bubbles inside the magma conduit
  const gasCount = 120;
  const gasPos = new Float32Array(gasCount * 3);
  const rngGas = seededRandom(7955);
  for (let i = 0; i < gasCount; i++) {
    gasPos[i * 3] = (rngGas() - 0.5) * 1.1;
    gasPos[i * 3 + 1] = -2.2 + rngGas() * 13.0;
    gasPos[i * 3 + 2] = 0.25 + rngGas() * 0.4;
  }
  const gasGeo = track(new THREE.BufferGeometry());
  gasGeo.setAttribute('position', new THREE.BufferAttribute(gasPos, 3));
  const cutawayGasBubbles = new THREE.Points(
    gasGeo,
    track(new THREE.PointsMaterial({ color: 0xffd27a, size: 0.16, transparent: true, opacity: 0.82 })),
  );
  volcanoCutawayStage.add(cutawayGasBubbles);

  root.add(volcanoCutawayStage);

  return {
    root,
    skyDome,
    skyUniforms,
    cityGroup,
    vesuviusIntact,
    vesuviusCaldera,
    plinianColumn,
    pumiceParticles,
    pdcSurgeCloud,
    ashBlanketGroup,
    roofTilesGroup,
    saggingRoofGroup,
    excavationOverlay,
    modernArchaeologists,
    bathsSteamParticles,
    amphitheatreCrowd,
    volcanoCutawayStage,
    cutawayMagmaColumn,
    cutawayGasBubbles,
    cutawayGlow,
    principalActors,
    crowdWalkers,
    ovenFireLight,
    hearthFireLight,
  };
}
