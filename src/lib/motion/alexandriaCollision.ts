export type AlexandriaCharacterId =
  | 'CHAR_SCHOLAR_001'
  | 'CHAR_SCRIBE_002'
  | 'CHAR_STEWARD_003'
  | 'CHAR_MERCHANT_004'
  | 'CHAR_STUDENT_005'
  | 'CHAR_HYPATIA_006';

export type AlexandriaHistoricalFigureId =
  | 'HIST_EUCLID'
  | 'HIST_HEROPHILUS'
  | 'HIST_ARISTARCHUS'
  | 'HIST_CALLIMACHUS'
  | 'HIST_ERATOSTHENES'
  | 'HIST_HYPATIA';

export interface AlexandriaCharacterIdentity {
  readonly id: AlexandriaCharacterId;
  readonly displayName: string;
  readonly role: string;
  readonly tunicColor: number;
  readonly cloakColor: number;
  readonly hairColor: number;
  readonly skinColor: number;
  readonly heightM: number;
  readonly collisionRadius: number;
  readonly prop: 'scroll' | 'reed-pen' | 'staff' | 'capsa' | 'tablet';
}

export interface AlexandriaHistoricalVignette {
  readonly id: AlexandriaHistoricalFigureId;
  readonly name: string;
  readonly eraLabel: string;
  readonly discipline: string;
  readonly sequenceIndex: number;
  readonly startSec: number;
  readonly endSec: number;
}

export const ALEXANDRIA_CHARACTER_REGISTRY: Record<AlexandriaCharacterId, AlexandriaCharacterIdentity> = {
  CHAR_SCHOLAR_001: {
    id: 'CHAR_SCHOLAR_001',
    displayName: 'Senior Alexandrian Librarian (Composite)',
    role: 'Mouseion Philologist & Scroll Curator',
    tunicColor: 0xeae1cf,
    cloakColor: 0x9b4b2f,
    hairColor: 0x6f6860,
    skinColor: 0xc99c78,
    heightM: 1.76,
    collisionRadius: 0.34,
    prop: 'scroll',
  },
  CHAR_SCRIBE_002: {
    id: 'CHAR_SCRIBE_002',
    displayName: 'Master Papyrus Copyist (Composite)',
    role: 'Greek-Egyptian Scribe & Text Collator',
    tunicColor: 0xdccbb0,
    cloakColor: 0x6d5a42,
    hairColor: 0x26201b,
    skinColor: 0xb7845e,
    heightM: 1.7,
    collisionRadius: 0.32,
    prop: 'reed-pen',
  },
  CHAR_STEWARD_003: {
    id: 'CHAR_STEWARD_003',
    displayName: 'Ptolemaic Royal Official (Composite)',
    role: 'Royal Court Patronage Envoy',
    tunicColor: 0xefe7d6,
    cloakColor: 0x2b456b,
    hairColor: 0x332820,
    skinColor: 0xc89974,
    heightM: 1.79,
    collisionRadius: 0.35,
    prop: 'staff',
  },
  CHAR_MERCHANT_004: {
    id: 'CHAR_MERCHANT_004',
    displayName: 'Mediterranean Scroll Carrier (Composite)',
    role: 'Harbour Text Importer',
    tunicColor: 0xc38e63,
    cloakColor: 0x7b3d28,
    hairColor: 0x2a221c,
    skinColor: 0xb9855c,
    heightM: 1.74,
    collisionRadius: 0.34,
    prop: 'capsa',
  },
  CHAR_STUDENT_005: {
    id: 'CHAR_STUDENT_005',
    displayName: 'Alexandrian Apprentice (Composite)',
    role: 'Geometry & Astronomy Student',
    tunicColor: 0xd8dfd1,
    cloakColor: 0x4f685a,
    hairColor: 0x2c231c,
    skinColor: 0xc1916c,
    heightM: 1.66,
    collisionRadius: 0.31,
    prop: 'tablet',
  },
  CHAR_HYPATIA_006: {
    id: 'CHAR_HYPATIA_006',
    displayName: 'Hypatia of Alexandria (Respectful Historical Reconstruction)',
    role: 'Late-antique mathematician, astronomer and philosopher',
    tunicColor: 0xe8dfcf,
    cloakColor: 0x52677d,
    hairColor: 0x30251f,
    skinColor: 0xb98260,
    heightM: 1.68,
    collisionRadius: 0.32,
    prop: 'tablet',
  },
};

/**
 * Chronologically isolated vignettes for principal historical scholars.
 * Mandatory historical rule: Euclid, Eratosthenes, Callimachus, Aristarchus,
 * Herophilus, and Hypatia belonged to different eras and NEVER overlap in time or space.
 */
export const ALEXANDRIA_HISTORICAL_VIGNETTES: readonly AlexandriaHistoricalVignette[] = [
  {
    id: 'HIST_EUCLID',
    name: 'Euclid',
    eraLabel: 'c. 300 BCE',
    discipline: 'Systematic Geometry (Elements)',
    sequenceIndex: 2,
    startSec: 0.0,
    endSec: 5.9,
  },
  {
    id: 'HIST_ERATOSTHENES',
    name: 'Eratosthenes',
    eraLabel: 'c. 240 BCE',
    discipline: 'Geography & Earth Circumference',
    sequenceIndex: 2,
    startSec: 6.0,
    endSec: 12.9,
  },
  {
    id: 'HIST_CALLIMACHUS',
    name: 'Callimachus',
    eraLabel: 'c. 260 BCE',
    discipline: 'Literary Scholarship & Pinakes',
    sequenceIndex: 2,
    startSec: 13.0,
    endSec: 18.4,
  },
  {
    id: 'HIST_ARISTARCHUS',
    name: 'Aristarchus of Samos',
    eraLabel: 'c. 270 BCE',
    discipline: 'Heliocentric Astronomical Model',
    sequenceIndex: 2,
    startSec: 18.5,
    endSec: 23.9,
  },
  {
    id: 'HIST_HEROPHILUS',
    name: 'Herophilus',
    eraLabel: 'c. 290 BCE',
    discipline: 'Anatomical & Medical Investigation',
    sequenceIndex: 2,
    startSec: 24.0,
    endSec: 30.0,
  },
  {
    id: 'HIST_HYPATIA',
    name: 'Hypatia',
    eraLabel: 'LATE ANTIQUITY · c. 355–415 CE',
    discipline: 'Mathematics, Astronomy & Philosophy',
    sequenceIndex: 6,
    startSec: 17.5,
    endSec: 24.5,
  },
] as const;

export interface AlexandriaColliderBox {
  readonly id: string;
  readonly zone: 'library-hall' | 'mouseion-courtyard' | 'harbour-quay';
  readonly minX: number;
  readonly maxX: number;
  readonly minZ: number;
  readonly maxZ: number;
}

export interface AlexandriaDoorway {
  readonly id: string;
  readonly centerX: number;
  readonly centerZ: number;
  readonly clearWidthM: number;
}

export const ALEXANDRIA_DOORWAYS: readonly AlexandriaDoorway[] = [
  { id: 'DOOR_PORTICO_MAIN', centerX: 0.0, centerZ: 7.4, clearWidthM: 3.4 },
  { id: 'DOOR_SCRIPTORIUM_ARCH', centerX: -5.6, centerZ: 0.0, clearWidthM: 2.6 },
  { id: 'DOOR_COURTYARD_PERIPATOS', centerX: 5.8, centerZ: 0.0, clearWidthM: 2.8 },
];

export const ALEXANDRIA_COLLIDERS: readonly AlexandriaColliderBox[] = [
  // Library Hall central reading table & scroll armaria walls
  { id: 'LIB_TABLE_CENTER', zone: 'library-hall', minX: -1.8, maxX: 1.8, minZ: -1.1, maxZ: 1.1 },
  { id: 'LIB_ARMARIA_NORTH', zone: 'library-hall', minX: -8.5, maxX: 8.5, minZ: -7.6, maxZ: -6.2 },
  { id: 'LIB_ARMARIA_WEST_N', zone: 'library-hall', minX: -8.6, maxX: -7.2, minZ: -6.5, maxZ: -1.8 },
  { id: 'LIB_ARMARIA_WEST_S', zone: 'library-hall', minX: -8.6, maxX: -7.2, minZ: 1.8, maxZ: 6.5 },
  { id: 'LIB_ARMARIA_EAST_N', zone: 'library-hall', minX: 7.2, maxX: 8.6, minZ: -6.5, maxZ: -1.8 },
  { id: 'LIB_ARMARIA_EAST_S', zone: 'library-hall', minX: 7.2, maxX: 8.6, minZ: 1.8, maxZ: 6.5 },
  // 8 interior marble columns (clear aisles between columns and table)
  { id: 'LIB_COL_NW', zone: 'library-hall', minX: -5.1, maxX: -4.1, minZ: -4.5, maxZ: -3.5 },
  { id: 'LIB_COL_NE', zone: 'library-hall', minX: 4.1, maxX: 5.1, minZ: -4.5, maxZ: -3.5 },
  { id: 'LIB_COL_SW', zone: 'library-hall', minX: -5.1, maxX: -4.1, minZ: 3.5, maxZ: 4.5 },
  { id: 'LIB_COL_SE', zone: 'library-hall', minX: 4.1, maxX: 5.1, minZ: 3.5, maxZ: 4.5 },
  // Mouseion Courtyard reflecting basin & exedra stone bench
  { id: 'COURT_BASIN', zone: 'mouseion-courtyard', minX: -2.2, maxX: 2.2, minZ: -1.6, maxZ: 1.6 },
  { id: 'COURT_EXEDRA', zone: 'mouseion-courtyard', minX: -3.2, maxX: 3.2, minZ: -6.4, maxZ: -5.2 },
  // Harbour quay mooring bollards & warehouse wall
  { id: 'QUAY_WATER_EDGE', zone: 'harbour-quay', minX: -14.0, maxX: 14.0, minZ: -9.5, maxZ: -4.8 },
  { id: 'QUAY_DEPOT_WALL', zone: 'harbour-quay', minX: -14.0, maxX: 14.0, minZ: 5.4, maxZ: 8.0 },
  { id: 'QUAY_CRATES_W', zone: 'harbour-quay', minX: -6.2, maxX: -4.2, minZ: 1.8, maxZ: 3.6 },
  { id: 'QUAY_CRATES_E', zone: 'harbour-quay', minX: 4.4, maxX: 6.4, minZ: 1.8, maxZ: 3.6 },
];

export interface AlexandriaActorPose {
  readonly id: AlexandriaCharacterId;
  readonly visible: boolean;
  readonly zone: 'library-hall' | 'mouseion-courtyard' | 'harbour-quay' | 'scholarly-demo' | 'fire-scene';
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly yaw: number;
  readonly stridePhase: number;
  readonly posture: 'walking' | 'reading' | 'writing' | 'conversing' | 'carrying';
  readonly interaction?: 'scroll-grip' | 'writing-surface' | 'capsa-carry' | 'tablet-reading' | null;
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * clamp(t, 0, 1);
}

/**
 * Deterministic collision-free pose evaluator for five recurring composite roles and Hypatia's isolated late-antique reconstruction.
 * Ground plane is strictly y = 0.0 inside each architectural stage; all waypoints route
 * through validated aisles and open doorways with generous clearance.
 */
export function evaluateAlexandriaCharacters(
  sequenceIndex: number,
  localTimeSec: number,
): AlexandriaActorPose[] {
  const t = clamp(localTimeSec, 0, 30);

  if (sequenceIndex === 0) {
    // Sequence 01: Inside the Library Hall (visible from t = 14s..30s after aerial descent)
    const active = t >= 13.0;
    const walkU = clamp((t - 15.0) / 14.0, 0, 1);
    return [
      {
        id: 'CHAR_SCHOLAR_001',
        visible: active,
        zone: 'library-hall',
        x: lerp(-2.6, -2.2, walkU),
        y: 0,
        z: lerp(4.8, 2.2, walkU),
        yaw: Math.PI * 0.92,
        stridePhase: walkU * Math.PI * 6,
        posture: walkU < 0.85 ? 'walking' : 'reading',
      },
      {
        id: 'CHAR_SCRIBE_002',
        visible: active,
        zone: 'library-hall',
        x: 0.4,
        y: 0,
        z: -1.5,
        yaw: 0.05,
        stridePhase: 0,
        posture: 'writing',
        interaction: 'writing-surface',
      },
      {
        id: 'CHAR_STEWARD_003',
        visible: false,
        zone: 'mouseion-courtyard',
        x: 3.4,
        y: 0,
        z: 3.0,
        yaw: 0,
        stridePhase: 0,
        posture: 'conversing',
      },
      {
        id: 'CHAR_MERCHANT_004',
        visible: active,
        zone: 'library-hall',
        x: lerp(2.8, 2.4, walkU),
        y: 0,
        z: lerp(5.4, 2.7, walkU),
        yaw: -Math.PI * 0.88,
        stridePhase: walkU * Math.PI * 5.5,
        posture: 'carrying',
      },
      {
        id: 'CHAR_STUDENT_005',
        visible: active,
        zone: 'library-hall',
        x: -2.9,
        y: 0,
        z: -2.6,
        yaw: 0.45,
        stridePhase: 0,
        posture: 'reading',
      },
    ];
  }

  if (sequenceIndex === 1) {
    // Sequence 02: Ptolemaic Royal Patronage in the Mouseion Peripatos Courtyard
    const u = clamp(t / 30, 0, 1);
    return [
      {
        id: 'CHAR_SCHOLAR_001',
        visible: true,
        zone: 'mouseion-courtyard',
        x: lerp(-3.6, -2.9, u),
        y: 0,
        z: lerp(2.6, 2.2, u),
        yaw: 1.15,
        stridePhase: u * Math.PI * 3,
        posture: 'conversing',
      },
      {
        id: 'CHAR_SCRIBE_002',
        visible: true,
        zone: 'mouseion-courtyard',
        x: -4.2,
        y: 0,
        z: -2.8,
        yaw: 0.72,
        stridePhase: 0,
        posture: 'writing',
        interaction: 'writing-surface',
      },
      {
        id: 'CHAR_STEWARD_003',
        visible: true,
        zone: 'mouseion-courtyard',
        x: lerp(3.8, 2.9, u),
        y: 0,
        z: lerp(3.2, 2.4, u),
        yaw: -1.25,
        stridePhase: u * Math.PI * 4,
        posture: u < 0.7 ? 'walking' : 'conversing',
      },
      {
        id: 'CHAR_MERCHANT_004',
        visible: false,
        zone: 'harbour-quay',
        x: 0,
        y: 0,
        z: 0,
        yaw: 0,
        stridePhase: 0,
        posture: 'carrying',
      },
      {
        id: 'CHAR_STUDENT_005',
        visible: true,
        zone: 'mouseion-courtyard',
        x: 3.6,
        y: 0,
        z: -2.6,
        yaw: -0.9,
        stridePhase: 0,
        posture: 'reading',
      },
    ];
  }

  if (sequenceIndex === 3) {
    // Sequence 04: How Knowledge Travelled (0-13s Harbour Quay -> 13-30s Scriptorium Hall)
    const inHarbour = t < 13.0;
    if (inHarbour) {
      const u = clamp(t / 13.0, 0, 1);
      return [
        {
          id: 'CHAR_SCHOLAR_001',
          visible: true,
          zone: 'harbour-quay',
          x: 2.2,
          y: 0,
          z: 0.8,
          yaw: -1.35,
          stridePhase: 0,
          posture: 'conversing',
        },
        {
          id: 'CHAR_SCRIBE_002',
          visible: false,
          zone: 'library-hall',
          x: 0.4,
          y: 0,
          z: -2.05,
          yaw: 0,
          stridePhase: 0,
          posture: 'writing',
        },
        {
          id: 'CHAR_STEWARD_003',
          visible: false,
          zone: 'mouseion-courtyard',
          x: 3.0,
          y: 0,
          z: 2.6,
          yaw: 0,
          stridePhase: 0,
          posture: 'conversing',
        },
        {
          id: 'CHAR_MERCHANT_004',
          visible: true,
          zone: 'harbour-quay',
          x: lerp(-3.2, 0.7, u),
          y: 0,
          z: lerp(-1.8, 0.6, u),
          yaw: 1.05,
          stridePhase: u * Math.PI * 7,
          posture: 'carrying',
        },
        {
          id: 'CHAR_STUDENT_005',
          visible: true,
          zone: 'harbour-quay',
          x: 3.2,
          y: 0,
          z: -0.4,
          yaw: -1.55,
          stridePhase: 0,
          posture: 'reading',
        },
      ];
    }

    const u = clamp((t - 13.0) / 17.0, 0, 1);
    return [
      {
        id: 'CHAR_SCHOLAR_001',
        visible: true,
        zone: 'library-hall',
        x: -2.4,
        y: 0,
        z: -2.1,
        yaw: 0.65,
        stridePhase: 0,
        posture: 'reading',
      },
      {
        id: 'CHAR_SCRIBE_002',
        visible: true,
        zone: 'library-hall',
        x: 0.3,
        y: 0,
        z: -1.5,
        yaw: 0.0,
        stridePhase: 0,
        posture: 'writing',
      },
      {
        id: 'CHAR_STEWARD_003',
        visible: false,
        zone: 'mouseion-courtyard',
        x: 3.0,
        y: 0,
        z: 2.6,
        yaw: 0,
        stridePhase: 0,
        posture: 'conversing',
      },
      {
        id: 'CHAR_MERCHANT_004',
        visible: true,
        zone: 'library-hall',
        x: lerp(2.5, 2.2, u),
        y: 0,
        z: lerp(5.2, 2.1, u),
        yaw: -Math.PI * 0.9,
        stridePhase: u * Math.PI * 5,
        posture: u < 0.78 ? 'carrying' : 'conversing',
      },
      {
        id: 'CHAR_STUDENT_005',
        visible: true,
        zone: 'library-hall',
        x: -0.9,
        y: 0,
        z: 2.2,
        yaw: Math.PI,
        stridePhase: 0,
        posture: 'writing',
      },
    ];
  }

  if (sequenceIndex === 2) {
    // Anonymous composite attendants support each isolated scholar vignette.
    const phase = t / 30;
    return [
      { id: 'CHAR_SCHOLAR_001', visible: true, zone: 'scholarly-demo', x: -2.65 + Math.sin(phase * Math.PI * 2) * 0.12, y: 0, z: 2.55, yaw: 0.25, stridePhase: phase * Math.PI * 2, posture: 'conversing' },
      { id: 'CHAR_STUDENT_005', visible: true, zone: 'scholarly-demo', x: 2.55, y: 0, z: 2.65 - phase * 0.18, yaw: -0.35, stridePhase: phase * Math.PI * 2, posture: 'reading' },
    ];
  }

  if (sequenceIndex === 4) {
    // Composite demonstrators remain distinct from the named scholars in Sequence 03.
    const phase = t / 30;
    return [
      { id: 'CHAR_SCHOLAR_001', visible: true, zone: 'scholarly-demo', x: -2.75, y: 0, z: 2.45, yaw: 0.2, stridePhase: phase * Math.PI * 2, posture: 'conversing' },
      { id: 'CHAR_SCRIBE_002', visible: true, zone: 'scholarly-demo', x: 2.65, y: 0, z: 2.55, yaw: -0.2, stridePhase: phase * Math.PI * 2, posture: 'writing' },
    ];
  }

  if (sequenceIndex === 5) {
    // Harbour workers respond to the unfolding fire; no named figure is implied.
    const phase = t / 30;
    return [
      { id: 'CHAR_MERCHANT_004', visible: true, zone: 'fire-scene', x: -4.2 + phase * 0.9, y: 0, z: 3.4, yaw: 0.75, stridePhase: phase * Math.PI * 5, posture: 'carrying' },
      { id: 'CHAR_STEWARD_003', visible: true, zone: 'fire-scene', x: 3.7 - phase * 0.65, y: 0, z: 4.2, yaw: -0.75, stridePhase: phase * Math.PI * 4, posture: 'walking' },
    ];
  }

  if (sequenceIndex === 6) {
    // Hypatia appears only in her late-antique vignette, never alongside early-Ptolemaic scholars.
    const active = t >= 17.5 && t < 24.5;
    const u = clamp((t - 17.5) / 7.0, 0, 1);
    return [
      { id: 'CHAR_HYPATIA_006', visible: active, zone: 'scholarly-demo', x: lerp(-1.7, -1.25, u), y: 0, z: 2.5, yaw: 0.22, stridePhase: u * Math.PI * 2, posture: 'conversing' },
      { id: 'CHAR_STUDENT_005', visible: active, zone: 'scholarly-demo', x: 1.8, y: 0, z: 2.65, yaw: -0.25, stridePhase: 0, posture: 'reading' },
    ];
  }

  // Sequence 08 deliberately returns to objects and architecture, not anachronistic ancient characters.
  return (Object.keys(ALEXANDRIA_CHARACTER_REGISTRY) as AlexandriaCharacterId[]).map(id => ({
    id,
    visible: false,
    zone: 'library-hall',
    x: 0,
    y: 0,
    z: 2.4,
    yaw: 0,
    stridePhase: 0,
    posture: 'reading',
  }));
}

export interface AlexandriaContinuityReport {
  readonly passed: boolean;
  readonly samplesChecked: number;
  readonly sweptSegmentsChecked?: number;
  readonly historicalCoPresenceViolations: number;
  readonly violations: string[];
}

function circleIntersectsBox(x: number, z: number, r: number, box: AlexandriaColliderBox): boolean {
  const closestX = clamp(x, box.minX, box.maxX);
  const closestZ = clamp(z, box.minZ, box.maxZ);
  const dx = x - closestX;
  const dz = z - closestZ;
  return dx * dx + dz * dz < r * r;
}

function sweptCircleIntersectsBox(
  fromX: number,
  fromZ: number,
  toX: number,
  toZ: number,
  radius: number,
  box: AlexandriaColliderBox,
): boolean {
  // Conservative swept-volume approximation: sample the complete root path at 1 cm spacing.
  const distance = Math.hypot(toX - fromX, toZ - fromZ);
  const samples = Math.max(1, Math.ceil(distance / 0.01));
  for (let i = 0; i <= samples; i++) {
    const u = i / samples;
    if (circleIntersectsBox(fromX + (toX - fromX) * u, fromZ + (toZ - fromZ) * u, radius, box)) return true;
  }
  return false;
}

/**
 * Independent 24 Hz continuity, swept collision, grounding, interaction-alignment and chronological-separation validator.
 */
export function validateAlexandriaContinuity(): AlexandriaContinuityReport {
  const violations: string[] = [];
  let samplesChecked = 0;
  let historicalCoPresenceViolations = 0;
  let sweptSegmentsChecked = 0;

  // 1. Validate historical figures NEVER overlap chronologically/visually in the same sequence & time window
  for (let i = 0; i < ALEXANDRIA_HISTORICAL_VIGNETTES.length; i++) {
    for (let j = i + 1; j < ALEXANDRIA_HISTORICAL_VIGNETTES.length; j++) {
      const a = ALEXANDRIA_HISTORICAL_VIGNETTES[i];
      const b = ALEXANDRIA_HISTORICAL_VIGNETTES[j];
      if (a.sequenceIndex === b.sequenceIndex && a.startSec < b.endSec && b.startSec < a.endSec) {
        historicalCoPresenceViolations++;
        violations.push(
          `Anachronistic scholar overlap: ${a.name} (${a.eraLabel}) overlaps ${b.name} (${b.eraLabel}) in Seq 0${a.sequenceIndex + 1}`,
        );
      }
    }
  }

  // 2. Sweep all 8 sequences at 24 Hz (720 samples per sequence) and test motion between samples.
  for (let seqIdx = 0; seqIdx < 8; seqIdx++) {
    const prevByActor = new Map<AlexandriaCharacterId, AlexandriaActorPose>();
    for (let step = 0; step < 720; step++) {
      const t = step / 24;
      samplesChecked++;
      const poses = evaluateAlexandriaCharacters(seqIdx, t);
      const visible = poses.filter(p => p.visible);

      // Check grounding, collider clearance, and teleportation
      for (const pose of visible) {
        const meta = ALEXANDRIA_CHARACTER_REGISTRY[pose.id];
        if (Math.abs(pose.y) > 0.01) {
          violations.push(`Grounding violation: ${pose.id} at y=${pose.y} in Seq 0${seqIdx + 1} t=${t}s`);
        }

        for (const box of ALEXANDRIA_COLLIDERS) {
          if (box.zone !== pose.zone) continue;
          if (circleIntersectsBox(pose.x, pose.z, meta.collisionRadius, box)) {
            violations.push(
              `Collider intersection: ${pose.id} intersected ${box.id} at (${pose.x.toFixed(2)}, ${pose.z.toFixed(2)}) in Seq 0${seqIdx + 1} t=${t}s`,
            );
          }

          // Check body-part proxy volumes in actor-local space, transformed by the authored yaw.
          const bodyProxies = [
            { part: 'left-foot', x: -0.105, z: 0.105, radius: 0.085 },
            { part: 'right-foot', x: 0.105, z: 0.105, radius: 0.085 },
            { part: 'left-shoulder', x: -0.25, z: 0, radius: 0.13 },
            { part: 'right-shoulder', x: 0.25, z: 0, radius: 0.13 },
            { part: 'left-hand', x: -0.26, z: 0.25, radius: 0.075 },
            { part: 'right-hand', x: 0.26, z: 0.25, radius: 0.075 },
          ];
          for (const proxy of bodyProxies) {
            const worldX = pose.x + proxy.x * Math.cos(pose.yaw) + proxy.z * Math.sin(pose.yaw);
            const worldZ = pose.z - proxy.x * Math.sin(pose.yaw) + proxy.z * Math.cos(pose.yaw);
            const intentionalDeskContact = pose.interaction === 'writing-surface' &&
              box.id === 'LIB_TABLE_CENTER' && (proxy.part === 'left-hand' || proxy.part === 'right-hand');
            if (!intentionalDeskContact && circleIntersectsBox(worldX, worldZ, proxy.radius, box)) {
              violations.push(
                `Body-part collision: ${pose.id} ${proxy.part} intersects ${box.id} in Seq 0${seqIdx + 1} t=${t}s`,
              );
            }
          }
        }

        const prev = prevByActor.get(pose.id);
        if (prev && prev.visible && prev.zone === pose.zone) {
          const dist = Math.hypot(pose.x - prev.x, pose.z - prev.z);
          if (dist > 0.18) {
            violations.push(
              `Teleportation/velocity jump (${dist.toFixed(3)}m in 1/24s) for ${pose.id} in Seq 0${seqIdx + 1} t=${t}s`,
            );
          }
          for (const box of ALEXANDRIA_COLLIDERS) {
            if (box.zone === pose.zone) sweptSegmentsChecked++;
            if (box.zone === pose.zone && sweptCircleIntersectsBox(prev.x, prev.z, pose.x, pose.z, meta.collisionRadius, box)) {
              violations.push(`Swept collision: ${pose.id} crossed ${box.id} in Seq 0${seqIdx + 1} t=${t}s`);
            }
          }
        }
        prevByActor.set(pose.id, pose);

        // The writing actor is staged at the table edge; the forearm/hand reach the tabletop.
        if (pose.interaction === 'writing-surface') {
          const tableFrontEdge = -1.1;
          const handReach = 0.46;
          const handZ = pose.z + handReach;
          if (Math.abs(pose.x) > 1.55 || Math.abs(handZ - tableFrontEdge) > 0.22) {
            violations.push(`Writing contact alignment failed for ${pose.id} in Seq 0${seqIdx + 1} t=${t}s`);
          }
        }
      }

      // Pairwise actor-to-actor collision check
      for (let a = 0; a < visible.length; a++) {
        for (let b = a + 1; b < visible.length; b++) {
          const pA = visible[a];
          const pB = visible[b];
          if (pA.zone !== pB.zone) continue;
          const minDist =
            ALEXANDRIA_CHARACTER_REGISTRY[pA.id].collisionRadius +
            ALEXANDRIA_CHARACTER_REGISTRY[pB.id].collisionRadius;
          const d = Math.hypot(pA.x - pB.x, pA.z - pB.z);
          if (d < minDist) {
            violations.push(
              `Character intersection between ${pA.id} and ${pB.id} (dist=${d.toFixed(2)}m < ${minDist.toFixed(2)}m) in Seq 0${seqIdx + 1} t=${t}s`,
            );
          }
        }
      }
    }
  }

  return {
    passed: violations.length === 0,
    samplesChecked,
    sweptSegmentsChecked,
    historicalCoPresenceViolations,
    violations,
  };
}
