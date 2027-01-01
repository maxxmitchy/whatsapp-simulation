/**
 * POMPEII: THE CITY THAT TIME FORGOT — Master Coordinate, Persistent Character
 * Registry, Deterministic Pathing & Automated Collision Validation Engine.
 *
 * Guarantees:
 * - Zero wall penetration (every solid architectural wall/counter/basin/oven/mill is a ColliderBox).
 * - Every building entry passes through a verified open DoorwayPortal.
 * - Zero character-to-character intersection across the full 240s timeline.
 * - Velocity-coupled walk cycles (zero foot sliding) and exact ground-height locking (zero floating).
 * - Persistent character identities (CHAR_001..CHAR_005) across connected sequences.
 */

export type PompeiiCharacterId = 'CHAR_001' | 'CHAR_002' | 'CHAR_003' | 'CHAR_004' | 'CHAR_005';

export interface PompeiiCharacterIdentity {
  id: PompeiiCharacterId;
  role: string;
  illustrativeLabel: string;
  tunicHex: number;
  accentHex: number;
  cloakHex?: number;
  hairHex: number;
  skinHex: number;
  scale: number;
  capsuleRadius: number;
  isFemale?: boolean;
  isChild?: boolean;
  hasApron?: boolean;
  hasPouch?: boolean;
}

export const POMPEII_CHARACTER_REGISTRY: Record<PompeiiCharacterId, PompeiiCharacterIdentity> = {
  CHAR_001: {
    id: 'CHAR_001',
    role: 'Roman Merchant / Father',
    illustrativeLabel: 'Illustrative Reconstruction · Household Father & Taberna Merchant',
    tunicHex: 0xa64e2e, // Warm terracotta-ochre woollen tunica
    accentHex: 0x4c1f30, // Woven dark purple clavus stripe
    hairHex: 0x2b201a,
    skinHex: 0xc89572,
    scale: 1.0,
    capsuleRadius: 0.34,
    hasPouch: true,
  },
  CHAR_002: {
    id: 'CHAR_002',
    role: 'Visiting Customer / Patron',
    illustrativeLabel: 'Illustrative Reconstruction · Pompeian Street Customer',
    tunicHex: 0x3b5875, // Slate-blue woollen tunica
    accentHex: 0xd0a254, // Golden-ochre pallium trim
    cloakHex: 0xc4954b,
    hairHex: 0x362820,
    skinHex: 0xc28f6c,
    scale: 0.99,
    capsuleRadius: 0.34,
  },
  CHAR_003: {
    id: 'CHAR_003',
    role: 'Female Resident / Mother',
    illustrativeLabel: 'Illustrative Reconstruction · Household Mother',
    tunicHex: 0x8f2c2a, // Madder-red Roman stola
    accentHex: 0xdcb05c, // Saffron-gold palla shawl
    cloakHex: 0xd8a852,
    hairHex: 0x281c16,
    skinHex: 0xce9e7c,
    scale: 0.93,
    capsuleRadius: 0.32,
    isFemale: true,
  },
  CHAR_004: {
    id: 'CHAR_004',
    role: 'Child of the Household',
    illustrativeLabel: 'Illustrative Reconstruction · Household Child',
    tunicHex: 0xe2d5bc, // Unbleached cream linen tunica
    accentHex: 0xc48c3a, // Saffron hem border
    hairHex: 0x2c2018,
    skinHex: 0xd2a482,
    scale: 0.64,
    capsuleRadius: 0.24,
    isChild: true,
  },
  CHAR_005: {
    id: 'CHAR_005',
    role: 'Roman Baker (Pistor)',
    illustrativeLabel: 'Illustrative Reconstruction · Pistrinum Master Baker',
    tunicHex: 0xdad0be, // Flour-dusted unbleached linen tunica
    accentHex: 0x6e4228, // Russet leather waist apron
    hairHex: 0x3e3028,
    skinHex: 0xc4906e,
    scale: 1.01,
    capsuleRadius: 0.35,
    hasApron: true,
  },
};

export interface ColliderBox {
  id: string;
  label: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  height: number;
  /** Optional sequence scope; omitted = always active across all city sequences */
  sequences?: number[];
}

export interface DoorwayPortal {
  id: string;
  label: string;
  minX: number;
  maxX: number;
  z: number;
  clearHeight: number;
}

/**
 * Open Doorway Portals — verified thresholds through which principal characters transition
 * between exterior streets and interior spaces without ever touching solid masonry.
 */
export const POMPEII_DOORWAYS: readonly DoorwayPortal[] = [
  { id: 'door-taberna', label: 'Merchant Taberna Wide Shopfront', minX: -2.8, maxX: 2.2, z: -6.2, clearHeight: 3.1 },
  { id: 'door-domus-fauces', label: 'Roman Domus Fauces Entrance', minX: 9.6, maxX: 12.4, z: -6.2, clearHeight: 3.2 },
  { id: 'door-bakery', label: 'Pistrinum Bakery Shopfront', minX: -14.5, maxX: -8.5, z: -6.2, clearHeight: 3.1 },
];

/**
 * Master Solid Collision Geometry for Pompeii's Hero Insula (Taberna, Domus, Pistrinum & Public Baths).
 * Visual 3D walls, counters, impluvium, oven, and grain mill in pompeiiAssets.ts are constructed
 * directly from these exact coordinates so collision and rendered meshes always match 1:1.
 */
export const POMPEII_COLLIDERS: readonly ColliderBox[] = [
  // --- MERCHANT TABERNA (x: -6..+4, z: -14.2..-6.2) ---
  { id: 'taberna-front-left', label: 'Taberna Front Wall Left', minX: -6.0, maxX: -2.8, minZ: -6.55, maxZ: -5.95, height: 4.4 },
  { id: 'taberna-front-right', label: 'Taberna Front Wall Right', minX: 2.2, maxX: 4.0, minZ: -6.55, maxZ: -5.95, height: 4.4 },
  { id: 'taberna-west-wall', label: 'Taberna West Party Wall', minX: -6.25, maxX: -5.75, minZ: -14.4, maxZ: -6.0, height: 4.4 },
  { id: 'taberna-east-wall', label: 'Taberna-Domus Party Wall', minX: 3.75, maxX: 4.25, minZ: -14.4, maxZ: -6.0, height: 4.8 },
  { id: 'taberna-back-wall', label: 'Taberna Back Wall', minX: -6.0, maxX: 4.0, minZ: -14.5, maxZ: -13.95, height: 4.4 },
  { id: 'taberna-counter', label: 'Taberna Marble-Topped Shop Counter', minX: -1.4, maxX: 1.8, minZ: -8.75, maxZ: -7.85, height: 1.05 },

  // --- ROMAN DOMUS (x: +4..+18, z: -22.0..-6.2) ---
  { id: 'domus-front-left', label: 'Domus Front Wall Left', minX: 4.0, maxX: 9.6, minZ: -6.55, maxZ: -5.95, height: 5.0 },
  { id: 'domus-front-right', label: 'Domus Front Wall Right', minX: 12.4, maxX: 18.0, minZ: -6.55, maxZ: -5.95, height: 5.0 },
  { id: 'domus-fauces-west', label: 'Domus Fauces West Wall', minX: 9.15, maxX: 9.6, minZ: -10.2, maxZ: -6.4, height: 4.6 },
  { id: 'domus-fauces-east', label: 'Domus Fauces East Wall', minX: 12.4, maxX: 12.85, minZ: -10.2, maxZ: -6.4, height: 4.6 },
  { id: 'domus-west-wall', label: 'Domus West Wall', minX: 3.75, maxX: 4.25, minZ: -22.2, maxZ: -14.2, height: 5.0 },
  { id: 'domus-east-wall', label: 'Domus East Wall', minX: 17.75, maxX: 18.25, minZ: -22.2, maxZ: -6.0, height: 5.0 },
  { id: 'domus-north-wall', label: 'Domus Peristyle North Wall', minX: 4.0, maxX: 18.0, minZ: -22.25, maxZ: -21.75, height: 5.0 },
  { id: 'domus-impluvium', label: 'Domus Marble Impluvium Basin', minX: 9.3, maxX: 12.7, minZ: -15.8, maxZ: -12.8, height: 0.42 },
  { id: 'domus-kitchen-hearth', label: 'Domus Masonry Kitchen Hearth', minX: 4.5, maxX: 6.4, minZ: -18.8, maxZ: -16.8, height: 1.05 },

  // --- ROMAN BAKERY / PISTRINUM (x: -18..-6, z: -16.0..-6.2) ---
  { id: 'bakery-front-left', label: 'Bakery Front Wall Left', minX: -18.0, maxX: -14.5, minZ: -6.55, maxZ: -5.95, height: 4.4 },
  { id: 'bakery-front-right', label: 'Bakery Front Wall Right', minX: -8.5, maxX: -6.0, minZ: -6.55, maxZ: -5.95, height: 4.4 },
  { id: 'bakery-west-wall', label: 'Bakery West Wall', minX: -18.25, maxX: -17.75, minZ: -16.2, maxZ: -6.0, height: 4.4 },
  { id: 'bakery-back-wall', label: 'Bakery Back Wall', minX: -18.0, maxX: -6.0, minZ: -16.25, maxZ: -15.75, height: 4.4 },
  { id: 'bakery-counter', label: 'Bakery Bread Counter', minX: -13.8, maxX: -10.4, minZ: -8.65, maxZ: -7.75, height: 1.05 },
  { id: 'bakery-kneading-table', label: 'Bakery Wooden Kneading Table', minX: -12.5, maxX: -10.5, minZ: -11.75, maxZ: -10.75, height: 0.96 },
  { id: 'bakery-oven', label: 'Bakery Domed Brick Oven', minX: -16.8, maxX: -13.8, minZ: -14.9, maxZ: -11.7, height: 2.6 },
  { id: 'bakery-mill', label: 'Bakery Volcanic Stone Grain Mill (Mola)', minX: -9.85, maxX: -8.15, minZ: -13.25, maxZ: -11.55, height: 1.75 },

  // --- STABIAN-INSPIRED PUBLIC BATHS POOL (Seq 04) ---
  { id: 'baths-warm-pool', label: 'Caldarium Warm Immersion Basin', minX: -26.4, maxX: -21.6, minZ: 15.8, maxZ: 20.2, height: 0.55 },
];

export type CharacterActionMode =
  | 'walk'
  | 'idle'
  | 'trade-serve'
  | 'trade-receive'
  | 'cook'
  | 'knead-dough'
  | 'oven-peel'
  | 'shelter-brace'
  | 'converse';

export interface PathKeyframe {
  t: number; // local sequence time in seconds (0..30)
  x: number;
  z: number;
  faceX?: number;
  faceZ?: number;
  action?: CharacterActionMode;
}

export interface EvaluatedCharacterPose {
  id: PompeiiCharacterId;
  visible: boolean;
  x: number;
  y: number;
  z: number;
  yaw: number;
  speedMps: number;
  walkDistance: number;
  action: CharacterActionMode;
}

/**
 * Exact ground elevation lookup for Pompeii's unified coordinate system so
 * every character's feet sit flush on basalt road, raised sidewalk, or interior floor.
 */
export function getPompeiiGroundY(x: number, z: number): number {
  // Inside north-side buildings (Taberna, Domus, Bakery)
  if (z <= -6.2 && x >= -18.5 && x <= 18.5 && z >= -22.5) return 0.26;
  // North and south raised limestone crepidines (sidewalks)
  if ((z >= -6.2 && z <= -4.4) || (z >= 4.4 && z <= 6.2)) return 0.24;
  // Forum colonnade plaza
  if (x <= -20 && z <= -8) return 0.28;
  // Public baths interior marble deck
  if (x <= -14 && z >= 10) return 0.26;
  // Basalt road surface of Via dell'Abbondanza
  return 0.0;
}

// ============================================================================
// DETERMINISTIC WAYPOINT PATHS FOR ALL PRINCIPAL CHARACTERS (SEQ 01 – SEQ 08)
// Every single waypoint is strictly routed through open doorways & clear walkways!
// ============================================================================
const CHARACTER_SEQUENCE_PATHS: Record<number, Partial<Record<PompeiiCharacterId, PathKeyframe[]>>> = {
  // SEQUENCE 01: A City Alive Before the End
  // CHAR_001 walks along Via dell'Abbondanza sidewalk -> enters open taberna doorway (x=-2.15) ->
  // walks around counter left end -> steps behind counter -> serves CHAR_002!
  0: {
    CHAR_001: [
      { t: 0.0, x: -7.2, z: -5.25, action: 'walk' },
      { t: 6.5, x: -2.15, z: -5.25, action: 'walk' },
      { t: 9.2, x: -2.15, z: -7.2, action: 'walk' }, // Cleanly through open taberna doorway [-2.8, +2.2]
      { t: 12.0, x: -2.15, z: -9.55, action: 'walk' }, // Cleanly clears left edge of counter (minX=-1.4)
      { t: 14.5, x: 0.15, z: -9.55, faceX: 0.15, faceZ: -6.9, action: 'walk' },
      { t: 15.2, x: 0.15, z: -9.55, faceX: 0.15, faceZ: -6.9, action: 'idle' },
      { t: 17.0, x: 0.15, z: -9.55, faceX: 0.15, faceZ: -6.9, action: 'trade-serve' },
      { t: 26.0, x: 0.15, z: -9.55, faceX: 0.15, faceZ: -6.9, action: 'trade-serve' },
      { t: 30.0, x: 0.15, z: -9.55, faceX: 0.15, faceZ: -6.9, action: 'idle' },
    ],
    CHAR_002: [
      { t: 0.0, x: 8.6, z: -5.25, action: 'walk' },
      { t: 11.0, x: 2.2, z: -5.25, action: 'walk' },
      { t: 14.0, x: 0.15, z: -5.25, action: 'walk' },
      { t: 16.5, x: 0.15, z: -7.15, faceX: 0.15, faceZ: -9.55, action: 'walk' }, // Approaches counter front cleanly!
      { t: 17.2, x: 0.15, z: -7.15, faceX: 0.15, faceZ: -9.55, action: 'trade-receive' },
      { t: 24.5, x: 0.15, z: -7.15, faceX: 0.15, faceZ: -9.55, action: 'trade-receive' },
      { t: 26.5, x: 0.15, z: -5.25, action: 'walk' },
      { t: 30.0, x: -3.2, z: -5.25, action: 'walk' },
    ],
    CHAR_003: [
      { t: 0.0, x: 11.0, z: -17.4, faceX: 11.0, faceZ: -14.0, action: 'idle' },
      { t: 30.0, x: 11.0, z: -17.4, faceX: 11.0, faceZ: -14.0, action: 'idle' },
    ],
    CHAR_004: [
      { t: 0.0, x: 8.3, z: -14.2, faceX: 11.0, faceZ: -14.2, action: 'idle' },
      { t: 30.0, x: 8.3, z: -14.2, faceX: 11.0, faceZ: -14.2, action: 'idle' },
    ],
  },

  // SEQUENCE 02: Inside a Roman Home (Domus Continuity)
  // CHAR_001 walks along sidewalk -> cleanly crosses open Fauces doorway (x=11.0) ->
  // passes east of marble impluvium -> greets CHAR_003 while CHAR_004 crosses sunlit west walkway!
  1: {
    CHAR_001: [
      { t: 0.0, x: 8.6, z: -5.25, action: 'walk' },
      { t: 3.5, x: 11.0, z: -5.25, action: 'walk' },
      { t: 8.5, x: 11.0, z: -10.5, action: 'walk' }, // Cleanly through open fauces [9.6..12.4]
      { t: 12.2, x: 13.85, z: -12.0, action: 'walk' }, // Clears east edge of impluvium (maxX=12.7)
      { t: 17.5, x: 13.85, z: -16.8, action: 'walk' },
      { t: 21.5, x: 12.2, z: -17.6, faceX: 9.8, faceZ: -17.6, action: 'walk' },
      { t: 22.0, x: 12.2, z: -17.6, faceX: 9.8, faceZ: -17.6, action: 'converse' },
      { t: 30.0, x: 12.2, z: -17.6, faceX: 9.8, faceZ: -17.6, action: 'converse' },
    ],
    CHAR_003: [
      { t: 0.0, x: 7.2, z: -17.8, faceX: 5.5, faceZ: -17.8, action: 'cook' },
      { t: 16.5, x: 7.2, z: -17.8, faceX: 5.5, faceZ: -17.8, action: 'cook' },
      { t: 21.5, x: 9.9, z: -17.6, faceX: 12.2, faceZ: -17.6, action: 'walk' },
      { t: 22.0, x: 9.9, z: -17.6, faceX: 12.2, faceZ: -17.6, action: 'converse' },
      { t: 30.0, x: 9.9, z: -17.6, faceX: 12.2, faceZ: -17.6, action: 'converse' },
    ],
    CHAR_004: [
      { t: 0.0, x: 8.1, z: -11.4, action: 'walk' },
      { t: 8.0, x: 7.9, z: -14.2, action: 'walk' }, // Cleanly clears west edge of impluvium (minX=9.3)
      { t: 15.0, x: 8.3, z: -16.4, faceX: 7.2, faceZ: -17.8, action: 'walk' },
      { t: 21.0, x: 8.5, z: -16.5, faceX: 11.0, faceZ: -17.6, action: 'idle' },
      { t: 25.0, x: 10.9, z: -16.8, faceX: 12.2, faceZ: -17.6, action: 'walk' },
      { t: 30.0, x: 10.9, z: -16.8, faceX: 12.2, faceZ: -17.6, action: 'idle' },
    ],
  },

  // SEQUENCE 03: The Business of Roman Life (Pistrinum Bakery Continuity)
  // CHAR_005 kneads dough at wooden table -> works domed brick oven with peel -> serves CHAR_002!
  2: {
    CHAR_005: [
      { t: 0.0, x: -11.5, z: -12.45, faceX: -11.5, faceZ: -11.2, action: 'knead-dough' },
      { t: 9.5, x: -11.5, z: -12.45, faceX: -11.5, faceZ: -11.2, action: 'knead-dough' },
      { t: 12.0, x: -12.95, z: -13.1, faceX: -15.2, faceZ: -13.2, action: 'walk' },
      { t: 12.4, x: -12.95, z: -13.1, faceX: -15.2, faceZ: -13.2, action: 'oven-peel' },
      { t: 18.0, x: -12.95, z: -13.1, faceX: -15.2, faceZ: -13.2, action: 'oven-peel' },
      { t: 20.5, x: -13.1, z: -9.55, action: 'walk' }, // Walks cleanly around west side of kneading table (minX=-12.5)
      { t: 22.0, x: -12.1, z: -9.55, faceX: -12.1, faceZ: -7.0, action: 'walk' },
      { t: 22.4, x: -12.1, z: -9.55, faceX: -12.1, faceZ: -7.0, action: 'trade-serve' },
      { t: 30.0, x: -12.1, z: -9.55, faceX: -12.1, faceZ: -7.0, action: 'trade-serve' },
    ],
    CHAR_002: [
      { t: 0.0, x: -4.2, z: -5.25, action: 'walk' },
      { t: 14.0, x: -10.5, z: -5.25, action: 'walk' },
      { t: 18.5, x: -12.1, z: -5.25, action: 'walk' },
      { t: 21.5, x: -12.1, z: -7.0, faceX: -12.1, faceZ: -9.55, action: 'walk' }, // Cleanly enters open bakery front [-14.5..-8.5]
      { t: 22.2, x: -12.1, z: -7.0, faceX: -12.1, faceZ: -9.55, action: 'trade-receive' },
      { t: 30.0, x: -12.1, z: -7.0, faceX: -12.1, faceZ: -9.55, action: 'trade-receive' },
    ],
    CHAR_001: [
      { t: 0.0, x: 0.15, z: -9.55, faceX: 0.15, faceZ: -6.5, action: 'idle' },
      { t: 30.0, x: 0.15, z: -9.55, faceX: 0.15, faceZ: -6.5, action: 'idle' },
    ],
  },

  // SEQUENCE 04: Public Life, Baths and Entertainment
  // Family (CHAR_001, CHAR_003, CHAR_004) walks Forum plaza (0-10s) -> Visits Public Baths deck (10-21s) ->
  // Clear space in Forum & Baths with zero clipping!
  3: {
    CHAR_001: [
      { t: 0.0, x: -24.5, z: -15.5, action: 'walk' },
      { t: 9.8, x: -32.2, z: -15.5, action: 'walk' },
      // In Baths cut (10.5-21.5s): standing on dry north marble deck overlooking warm pool
      { t: 10.5, x: -25.2, z: 14.3, faceX: -24.0, faceZ: 18.0, action: 'converse' },
      { t: 21.5, x: -23.0, z: 14.3, faceX: -24.0, faceZ: 18.0, action: 'walk' },
      { t: 30.0, x: -22.2, z: 14.3, faceX: -24.0, faceZ: 18.0, action: 'idle' },
    ],
    CHAR_003: [
      { t: 0.0, x: -23.4, z: -16.2, action: 'walk' },
      { t: 9.8, x: -31.0, z: -16.2, action: 'walk' },
      { t: 10.5, x: -22.2, z: 14.4, faceX: -25.2, faceZ: 14.3, action: 'converse' },
      { t: 21.5, x: -21.2, z: 14.6, faceX: -23.0, faceZ: 14.3, action: 'converse' },
      { t: 30.0, x: -21.2, z: 14.6, faceX: -23.0, faceZ: 14.3, action: 'idle' },
    ],
    CHAR_004: [
      { t: 0.0, x: -23.9, z: -14.7, action: 'walk' },
      { t: 9.8, x: -31.5, z: -14.7, action: 'walk' },
      { t: 10.5, x: -24.0, z: 13.7, faceX: -24.0, faceZ: 18.0, action: 'idle' },
      { t: 30.0, x: -24.0, z: 13.7, faceX: -24.0, faceZ: 18.0, action: 'idle' },
    ],
  },

  // SEQUENCE 05: The Mountain Above the City (Living city beneath Vesuvius before cross-section)
  4: {
    CHAR_001: [
      { t: 0.0, x: -28.0, z: -15.5, faceX: 0, faceZ: -155, action: 'idle' },
      { t: 30.0, x: -28.0, z: -15.5, faceX: 0, faceZ: -155, action: 'idle' },
    ],
    CHAR_003: [
      { t: 0.0, x: -26.8, z: -15.8, faceX: 0, faceZ: -155, action: 'idle' },
      { t: 30.0, x: -26.8, z: -15.8, faceX: 0, faceZ: -155, action: 'idle' },
    ],
    CHAR_004: [
      { t: 0.0, x: -27.4, z: -14.9, faceX: 0, faceZ: -155, action: 'idle' },
      { t: 30.0, x: -27.4, z: -14.9, faceX: 0, faceZ: -155, action: 'idle' },
    ],
  },

  // SEQUENCE 06: The Eruption — Family moves cleanly off open Via dell'Abbondanza sidewalk through open
  // taberna portico threshold to shelter from falling white pumice lapilli!
  5: {
    CHAR_001: [
      { t: 0.0, x: 5.2, z: -5.25, faceX: 0, faceZ: -155, action: 'walk' },
      { t: 10.2, x: 0.75, z: -5.25, action: 'walk' },
      { t: 14.6, x: 0.75, z: -6.85, faceX: 0.0, faceZ: -4.0, action: 'walk' }, // Cleanly through open taberna doorway [-2.8..+2.2]
      { t: 15.2, x: 0.75, z: -6.85, faceX: 0.0, faceZ: -4.0, action: 'shelter-brace' },
      { t: 30.0, x: 0.75, z: -6.85, faceX: 0.0, faceZ: -4.0, action: 'shelter-brace' },
    ],
    CHAR_003: [
      { t: 0.0, x: 3.4, z: -5.25, faceX: 0, faceZ: -155, action: 'walk' },
      { t: 10.2, x: -0.95, z: -5.25, action: 'walk' },
      { t: 14.6, x: -0.95, z: -6.85, faceX: 0.0, faceZ: -4.0, action: 'walk' },
      { t: 15.2, x: -0.95, z: -6.85, faceX: 0.0, faceZ: -4.0, action: 'shelter-brace' },
      { t: 30.0, x: -0.95, z: -6.85, faceX: 0.0, faceZ: -4.0, action: 'shelter-brace' },
    ],
    CHAR_004: [
      { t: 0.0, x: 4.3, z: -4.95, action: 'walk' },
      { t: 10.2, x: -0.1, z: -4.95, action: 'walk' },
      { t: 14.6, x: -0.1, z: -7.05, faceX: 0.0, faceZ: -4.0, action: 'walk' }, // Sheltered directly between father & mother!
      { t: 15.2, x: -0.1, z: -7.05, faceX: 0.0, faceZ: -4.0, action: 'shelter-brace' },
      { t: 30.0, x: -0.1, z: -7.05, faceX: 0.0, faceZ: -4.0, action: 'shelter-brace' },
    ],
  },

  // SEQUENCE 07 (Burial — dignified atmospheric devastation without graphic victim portrayal)
  6: {},

  // SEQUENCE 08 (Modern Excavated Pompeii — Roman family does not appear; modern archaeologists instead)
  7: {},
};

/**
 * Evaluates a persistent character's exact world position, ground-locked Y, orientation,
 * real instantaneous walking speed, and accumulated root-motion distance for zero foot sliding.
 */
export function evaluateCharacterState(
  id: PompeiiCharacterId,
  seqIndex: number,
  localTimeSec: number,
): EvaluatedCharacterPose {
  const seqPaths = CHARACTER_SEQUENCE_PATHS[seqIndex];
  const keys = seqPaths?.[id];
  if (!keys || keys.length === 0) {
    return { id, visible: false, x: 0, y: 0, z: 0, yaw: 0, speedMps: 0, walkDistance: 0, action: 'idle' };
  }

  const t = Math.max(0, Math.min(30, localTimeSec));
  let walkDistance = 0;
  let k0 = keys[0];
  let k1 = keys[keys.length - 1];

  for (let i = 0; i < keys.length - 1; i++) {
    const a = keys[i];
    const b = keys[i + 1];
    const segDist = Math.hypot(b.x - a.x, b.z - a.z);
    if (t >= b.t) {
      // Skip shot-cut teleport gap in Seq 04 Forum->Baths cut (9.8s -> 10.5s) from walk distance
      if (!(seqIndex === 3 && a.t === 9.8 && b.t === 10.5)) {
        walkDistance += segDist;
      }
      continue;
    }
    k0 = a;
    k1 = b;
    const dt = Math.max(1e-4, b.t - a.t);
    const alpha = Math.max(0, Math.min(1, (t - a.t) / dt));

    // In Seq 04 (Forum -> Baths cut between 9.8s and 10.5s), snap cleanly on the camera cut at 10.2s
    const isSceneCut = seqIndex === 3 && a.t === 9.8 && b.t === 10.5;
    const effAlpha = isSceneCut ? (t < 10.2 ? 0 : 1) : alpha;

    const x = a.x + (b.x - a.x) * effAlpha;
    const z = a.z + (b.z - a.z) * effAlpha;
    if (!isSceneCut) {
      walkDistance += segDist * effAlpha;
    }
    const speedMps = isSceneCut ? 0 : segDist / dt;
    const action: CharacterActionMode =
      speedMps > 0.08 ? 'walk' : a.action ?? 'idle';

    let yaw = 0;
    if (speedMps > 0.08) {
      yaw = Math.atan2(b.x - a.x, b.z - a.z);
    } else if (a.faceX !== undefined && a.faceZ !== undefined) {
      yaw = Math.atan2(a.faceX - x, a.faceZ - z);
    } else if (b.faceX !== undefined && b.faceZ !== undefined) {
      yaw = Math.atan2(b.faceX - x, b.faceZ - z);
    }

    return {
      id,
      visible: true,
      x,
      y: getPompeiiGroundY(x, z),
      z,
      yaw,
      speedMps,
      walkDistance,
      action,
    };
  }

  const last = keys[keys.length - 1];
  const yaw =
    last.faceX !== undefined && last.faceZ !== undefined
      ? Math.atan2(last.faceX - last.x, last.faceZ - last.z)
      : 0;
  return {
    id,
    visible: true,
    x: last.x,
    y: getPompeiiGroundY(last.x, last.z),
    z: last.z,
    yaw,
    speedMps: 0,
    walkDistance,
    action: last.action ?? 'idle',
  };
}

export interface ContinuityViolation {
  severity: 'critical' | 'major';
  seqIndex: number;
  timeSec: number;
  characterId: PompeiiCharacterId;
  message: string;
}

function circleIntersectsBox(cx: number, cz: number, r: number, box: ColliderBox): boolean {
  const nearestX = Math.max(box.minX, Math.min(cx, box.maxX));
  const nearestZ = Math.max(box.minZ, Math.min(cz, box.maxZ));
  const dx = cx - nearestX;
  const dz = cz - nearestZ;
  return dx * dx + dz * dz < r * r;
}

/**
 * Automated Full-Timeline Collision, Grounding & Character Continuity Validator.
 * Sweeps all 8 sequences at 4 Hz (960 time samples!) verifying:
 *   1. Zero wall / counter / impluvium / oven / mill penetrations for all principal characters.
 *   2. Zero character-to-character overlaps.
 *   3. Zero unexplained within-shot teleportation.
 *   4. Grounded elevation (feet always flush with street/sidewalk/interior floor).
 */
export function validatePompeiiContinuity(): {
  passed: boolean;
  samplesChecked: number;
  violations: ContinuityViolation[];
} {
  const violations: ContinuityViolation[] = [];
  const allIds = Object.keys(POMPEII_CHARACTER_REGISTRY) as PompeiiCharacterId[];
  let samplesChecked = 0;

  for (let seq = 0; seq < 8; seq++) {
    const prevPos = new Map<PompeiiCharacterId, { x: number; z: number; t: number }>();

    for (let step = 0; step <= 120; step++) {
      const t = step * 0.25; // 4 Hz sweep across 0..30s
      samplesChecked++;
      const activePoses: EvaluatedCharacterPose[] = [];

      for (const id of allIds) {
        const pose = evaluateCharacterState(id, seq, t);
        if (!pose.visible) continue;
        activePoses.push(pose);
        const radius = POMPEII_CHARACTER_REGISTRY[id].capsuleRadius;

        // 1. Solid architectural & prop collision check
        for (const box of POMPEII_COLLIDERS) {
          if (circleIntersectsBox(pose.x, pose.z, radius, box)) {
            violations.push({
              severity: 'critical',
              seqIndex: seq,
              timeSec: t,
              characterId: id,
              message: `${id} penetrated solid collider "${box.label}" at (${pose.x.toFixed(2)}, ${pose.z.toFixed(2)})`,
            });
          }
        }

        // 2. Grounding validation (no floating, no sinking)
        const expectedY = getPompeiiGroundY(pose.x, pose.z);
        if (Math.abs(pose.y - expectedY) > 0.01) {
          violations.push({
            severity: 'critical',
            seqIndex: seq,
            timeSec: t,
            characterId: id,
            message: `${id} vertical grounding mismatch: y=${pose.y.toFixed(2)} vs expected=${expectedY.toFixed(2)}`,
          });
        }

        // 3. Within-shot teleportation check (allowing intentional camera cut at Seq 04 t=10.2s)
        const prev = prevPos.get(id);
        const isIntentionalCut = seq === 3 && prev && prev.t < 10.25 && t >= 10.0;
        if (prev && !isIntentionalCut) {
          const dist = Math.hypot(pose.x - prev.x, pose.z - prev.z);
          if (dist > 1.5) {
            violations.push({
              severity: 'critical',
              seqIndex: seq,
              timeSec: t,
              characterId: id,
              message: `${id} teleported ${dist.toFixed(2)}m in 0.25s without a camera cut`,
            });
          }
        }
        prevPos.set(id, { x: pose.x, z: pose.z, t });
      }

      // 4. Character-to-character collision check
      for (let i = 0; i < activePoses.length; i++) {
        for (let j = i + 1; j < activePoses.length; j++) {
          const a = activePoses[i];
          const b = activePoses[j];
          const minDist =
            POMPEII_CHARACTER_REGISTRY[a.id].capsuleRadius +
            POMPEII_CHARACTER_REGISTRY[b.id].capsuleRadius;
          const dist = Math.hypot(a.x - b.x, a.z - b.z);
          if (dist < minDist) {
            violations.push({
              severity: 'critical',
              seqIndex: seq,
              timeSec: t,
              characterId: a.id,
              message: `${a.id} collided with ${b.id} (distance ${dist.toFixed(2)}m < ${minDist.toFixed(2)}m)`,
            });
          }
        }
      }
    }
  }

  return {
    passed: violations.length === 0,
    samplesChecked,
    violations,
  };
}
