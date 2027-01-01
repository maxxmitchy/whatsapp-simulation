import {
  createDefaultCamera,
  createDefaultShadow,
  type MotionAsset,
  type MotionAudioTrack,
  type MotionFps,
  type MotionLayer,
  type MotionProject,
  type MotionScene,
} from './motionTypes';
import {
  fadeInOutTrack,
  fadeInTrack,
  makeEditorialLayer,
  registerFlagshipShowcaseDirector,
  type FlagshipShowcaseBuildOptions,
  type FlagshipShowcaseDirector,
} from './flagshipShowcaseDirector';
import {
  ALEXANDRIA_SEQUENCE_DURATION_SEC,
  ALEXANDRIA_TOTAL_DURATION_MS,
} from './alexandriaScene';

export const ALEXANDRIA_PROJECT_ID = 'library-alexandria-documentary';
export const ALEXANDRIA_STORY_ID = 'library-of-alexandria-the-knowledge-we-lost';

export const ALEXANDRIA_AUDIO_URLS = {
  score: '/assets/motion/showcases/library-alexandria/score-alexandria.mp3',
  sfx: '/assets/motion/showcases/library-alexandria/sfx-alexandria-soundscape.mp3',
  vo01: '/assets/motion/showcases/library-alexandria/vo-seq-01.mp3',
  vo02: '/assets/motion/showcases/library-alexandria/vo-seq-02.mp3',
  vo03: '/assets/motion/showcases/library-alexandria/vo-seq-03.mp3',
  vo04: '/assets/motion/showcases/library-alexandria/vo-seq-04.mp3',
  vo05: '/assets/motion/showcases/library-alexandria/vo-seq-05.mp3',
  vo06: '/assets/motion/showcases/library-alexandria/vo-seq-06.mp3',
  vo07: '/assets/motion/showcases/library-alexandria/vo-seq-07.mp3',
  vo08: '/assets/motion/showcases/library-alexandria/vo-seq-08.mp3',
} as const;

export const ALEXANDRIA_FINAL_TITLE_LINES = [
  'THE LIBRARY OF ALEXANDRIA',
  'THE KNOWLEDGE WE LOST.',
  'A MOTION STUDIO ORIGINAL PRODUCTION.',
] as const;

export interface AlexandriaGraphicCue {
  id: string;
  label: string;
  sublabel?: string;
  startMs: number;
  endMs: number;
  position: 'top-left' | 'bottom-left';
}

export interface AlexandriaSequenceSpec {
  sequenceNumber: number;
  id: string;
  title: string;
  durationSec: number;
  startSec: number;
  endSec: number;
  narration: {
    audioUrl: string;
    assetId: string;
    fileBytes: number;
    offsetInSequenceMs: number;
    durationMs: number;
    text: string;
  };
  graphics: readonly AlexandriaGraphicCue[];
}

export const ALEXANDRIA_SEQUENCE_SPECS: readonly AlexandriaSequenceSpec[] = [
  {
    sequenceNumber: 1,
    id: 'alex-seq-01',
    title: 'Sequence 01 · The City That Wanted to Know Everything',
    durationSec: 30,
    startSec: 0,
    endSec: 30,
    narration: {
      audioUrl: ALEXANDRIA_AUDIO_URLS.vo01,
      assetId: 'asset-alex-vo-01',
      fileBytes: 654568,
      offsetInSequenceMs: 700,
      durationMs: 27246,
      text: "On the Mediterranean coast of Egypt stood Alexandria, a city built to connect worlds. Founded by Alexander the Great, it became one of antiquity's great centres of commerce, power and scholarship. Within its royal quarter, an extraordinary intellectual project took shape: the Library of Alexandria and the scholarly community associated with the Mouseion. Their ambition was to collect, study and organise knowledge on an extraordinary scale.",
    },
    graphics: [
      {
        id: 'alex01-city',
        label: 'ALEXANDRIA · PTOLEMAIC EGYPT (FOUNDED 331 BCE)',
        sublabel: 'PHAROS LIGHTHOUSE · GREAT HARBOUR · BRUCHEION ROYAL QUARTER',
        startMs: 2400,
        endMs: 13800,
        position: 'top-left',
      },
      {
        id: 'alex01-library',
        label: 'THE MOUSEION & ROYAL LIBRARY · HISTORICALLY INFERRED RECONSTRUCTION',
        sublabel: 'EXACT ORIGINAL FLOOR PLAN UNKNOWN · PAPYRUS SCROLL ARCHIVES (KYLINDROI)',
        startMs: 15800,
        endMs: 28400,
        position: 'bottom-left',
      },
    ],
  },
  {
    sequenceNumber: 2,
    id: 'alex-seq-02',
    title: 'Sequence 02 · The Birth of an Intellectual Centre',
    durationSec: 30,
    startSec: 30,
    endSec: 60,
    narration: {
      audioUrl: ALEXANDRIA_AUDIO_URLS.vo02,
      assetId: 'asset-alex-vo-02',
      fileBytes: 654568,
      offsetInSequenceMs: 700,
      durationMs: 27246,
      text: "After Alexander's death, Egypt came under the rule of the Ptolemaic dynasty. Its early rulers transformed Alexandria into a major political and cultural centre. They supported the Mouseion, a scholarly community within the royal environment, and an associated Library that became famous for collecting and studying written works. Scholarship was not separate from power. It was also a source of prestige and political influence.",
    },
    graphics: [
      {
        id: 'alex02-mouseion',
        label: 'THE MOUSEION (TEMPLE OF THE MUSES) · STRABO, GEOGRAPHY 17.1.8',
        sublabel: 'A ROYAL SCHOLARLY COMMUNITY — DISTINCT FROM THE ASSOCIATED LIBRARY',
        startMs: 1800,
        endMs: 14600,
        position: 'top-left',
      },
      {
        id: 'alex02-patronage',
        label: 'EARLY PTOLEMAIC ROYAL PATRONAGE · EXACT LIBRARY FOUNDING DATE UNCERTAIN',
        sublabel: 'SCHOLARSHIP, CULTURAL PRESTIGE & HELLENISTIC-EGYPTIAN STATECRAFT',
        startMs: 15800,
        endMs: 28600,
        position: 'bottom-left',
      },
    ],
  },
  {
    sequenceNumber: 3,
    id: 'alex-seq-03',
    title: 'Sequence 03 · The People Who Studied the World',
    durationSec: 30,
    startSec: 60,
    endSec: 90,
    narration: {
      audioUrl: ALEXANDRIA_AUDIO_URLS.vo03,
      assetId: 'asset-alex-vo-03',
      fileBytes: 654568,
      offsetInSequenceMs: 700,
      durationMs: 27246,
      text: "Alexandria became associated with extraordinary intellectual achievements. Euclid helped organise geometry into a systematic mathematical discipline. Eratosthenes developed a remarkably accurate estimate of Earth's circumference. Callimachus contributed to the organisation of literary scholarship, while Aristarchus proposed an extraordinary Sun-centred model of the cosmos. In medicine, Herophilus advanced anatomical investigation. These were different minds, working across generations, within a much wider intellectual tradition.",
    },
    graphics: [
      {
        id: 'alex03-euclid',
        label: 'EUCLID (c. 300 BCE) · SYSTEMATIC GEOMETRY (ELEMENTS)',
        sublabel: 'CHRONOLOGICALLY SEPARATED VIGNETTE · DIFFERENT GENERATIONS',
        startMs: 400,
        endMs: 5800,
        position: 'top-left',
      },
      {
        id: 'alex03-eratosthenes',
        label: 'ERATOSTHENES (c. 240 BCE) · EARTH CIRCUMFERENCE (~252,000 STADIA)',
        sublabel: 'SYENE SOLSTICE WELL (0°) VS. ALEXANDRIA OBELISK SHADOW (~7.2° = 1/50 CIRCLE)',
        startMs: 6200,
        endMs: 12800,
        position: 'top-left',
      },
      {
        id: 'alex03-callimachus',
        label: 'CALLIMACHUS (c. 260 BCE) · THE PINAKES (120-ROLL BIBLIOGRAPHY)',
        sublabel: 'SYSTEMATIC CLASSIFICATION OF LITERARY SCHOLARSHIP BY GENRE & AUTHOR',
        startMs: 13200,
        endMs: 18300,
        position: 'bottom-left',
      },
      {
        id: 'alex03-aristarchus',
        label: 'ARISTARCHUS OF SAMOS (c. 270 BCE) · ANCIENT HELIOCENTRIC MODEL',
        sublabel: 'HISTORICAL ASTRONOMICAL PROPOSAL — EARTH ORBITING A CENTRAL SUN',
        startMs: 18700,
        endMs: 23800,
        position: 'top-left',
      },
      {
        id: 'alex03-herophilus',
        label: 'HEROPHILUS (c. 290 BCE) · ANATOMICAL & PULSE INVESTIGATION',
        sublabel: 'BRONZE WATER-CLOCK (KLEPSYDRA) FOR TIMING HUMAN PULSE · ANCIENT MEDICINE',
        startMs: 24200,
        endMs: 29400,
        position: 'bottom-left',
      },
    ],
  },
  {
    sequenceNumber: 4,
    id: 'alex-seq-04',
    title: 'Sequence 04 · How Knowledge Travelled',
    durationSec: 30,
    startSec: 90,
    endSec: 120,
    narration: {
      audioUrl: ALEXANDRIA_AUDIO_URLS.vo04,
      assetId: 'asset-alex-vo-04',
      fileBytes: 654568,
      offsetInSequenceMs: 700,
      durationMs: 27246,
      text: "Alexandria's intellectual life depended on networks extending far beyond Egypt. Ships, merchants, travellers and scholars connected the city with the Mediterranean world. Written works could be acquired, copied, studied and compared. Scribes preserved texts through painstaking manual labour, while scholars examined language, meaning and evidence. The Library became an important symbol of an ancient ambition: to gather and organise the written knowledge of many peoples.",
    },
    graphics: [
      {
        id: 'alex04-trade',
        label: 'MEDITERRANEAN MARITIME NETWORKS · GREAT HARBOUR QUAY',
        sublabel: 'MERCHANT SHIPS, TRAVELLERS & CYLINDRICAL PAPYRUS SCROLL CASES (CAPSAE)',
        startMs: 1200,
        endMs: 12400,
        position: 'top-left',
      },
      {
        id: 'alex04-scriptorium',
        label: 'PAPYRUS COPYING, TEXTUAL COLLATION & CATALOGUING',
        sublabel: 'NILE PAPYRUS ROLLS · REED PENS (KALAMOI) · CARBON INK · SILLYBOI TAGS',
        startMs: 13800,
        endMs: 28600,
        position: 'bottom-left',
      },
    ],
  },
  {
    sequenceNumber: 5,
    id: 'alex-seq-05',
    title: 'Sequence 05 · Science Before the Modern World',
    durationSec: 30,
    startSec: 120,
    endSec: 150,
    narration: {
      audioUrl: ALEXANDRIA_AUDIO_URLS.vo05,
      assetId: 'asset-alex-vo-05',
      fileBytes: 631998,
      offsetInSequenceMs: 700,
      durationMs: 26305,
      text: "Alexandria's intellectual legacy extended far beyond literature. Scholars developed mathematical methods, investigated the heavens, measured the Earth and advanced medical knowledge. Their instruments were very different from ours, and many of their theories were eventually revised. But their commitment to observation, reasoning and systematic investigation helped shape the long history of scientific thought.",
    },
    graphics: [
      {
        id: 'alex05-math',
        label: 'MATHEMATICS · GEOMETRIC PROOFS & CONIC SECTIONS',
        sublabel: 'ANCIENT DEDUCTIVE REASONING · EUCLID & APOLLONIUS TRADITION',
        startMs: 600,
        endMs: 7300,
        position: 'top-left',
      },
      {
        id: 'alex05-astro',
        label: 'ASTRONOMY · BRONZE ARMILLARY SPHERE (HISTORICAL MODEL)',
        sublabel: 'ANCIENT CELESTIAL COORDINATE OBSERVATION & PLANETARY REASONING',
        startMs: 7800,
        endMs: 14700,
        position: 'top-left',
      },
      {
        id: 'alex05-geo',
        label: 'GEOGRAPHY · ERATOSTHENIAN MEDITERRANEAN GRID',
        sublabel: 'EARLY PARALLELS, MERIDIANS & SYSTEMATIC CARTOGRAPHIC MEASUREMENT',
        startMs: 15300,
        endMs: 22200,
        position: 'bottom-left',
      },
      {
        id: 'alex05-med',
        label: 'MEDICINE · ANCIENT ANATOMY & BOTANICAL PHARMACOPOEIA',
        sublabel: 'PRE-MODERN INSTRUMENTS & EMPIRICAL CLINICAL OBSERVATION',
        startMs: 22800,
        endMs: 29200,
        position: 'bottom-left',
      },
    ],
  },
  {
    sequenceNumber: 6,
    id: 'alex-seq-06',
    title: 'Sequence 06 · The First Great Fires and Political Upheaval',
    durationSec: 30,
    startSec: 150,
    endSec: 180,
    narration: {
      audioUrl: ALEXANDRIA_AUDIO_URLS.vo06,
      assetId: 'asset-alex-vo-06',
      fileBytes: 654568,
      offsetInSequenceMs: 700,
      durationMs: 27246,
      text: "The Library's history was not one uninterrupted story. During Julius Caesar's Alexandrian conflict in 48 or 47 BCE, fire spread through parts of the harbour area. Ancient writers associated the event with the loss of books, but historians still debate how much of the main Library was destroyed. Alexandria's scholarly life continued through changing political circumstances, institutions and generations.",
    },
    graphics: [
      {
        id: 'alex06-caesar',
        label: '48/47 BCE · ALEXANDRIAN WAR HARBOUR FIRE (EXTENT DISPUTED)',
        sublabel: 'SHIPS & DOCKSIDE DEPOTS BURNED — HISTORIANS DEBATE DAMAGE TO MAIN LIBRARY',
        startMs: 1600,
        endMs: 15600,
        position: 'top-left',
      },
      {
        id: 'alex06-continuity',
        label: 'CENTURIES OF SHIFTING PATRONAGE & INSTITUTIONAL CHANGE',
        sublabel: 'ALEXANDRIAN SCHOLARSHIP CONTINUED ACROSS MULTIPLE COLLECTIONS & ERAS',
        startMs: 16600,
        endMs: 28600,
        position: 'bottom-left',
      },
    ],
  },
  {
    sequenceNumber: 7,
    id: 'alex-seq-07',
    title: 'Sequence 07 · The Serapeum and the Fragmented End',
    durationSec: 30,
    startSec: 180,
    endSec: 210,
    narration: {
      audioUrl: ALEXANDRIA_AUDIO_URLS.vo07,
      assetId: 'asset-alex-vo-07',
      fileBytes: 630744,
      offsetInSequenceMs: 700,
      durationMs: 26253,
      text: "Centuries later, Alexandria faced another major rupture. In 391 CE, the Serapeum, an important religious and cultural complex that had housed a library collection, was destroyed during religious conflict. The wider history of Alexandria's collections remains difficult to reconstruct. A famous story blaming the city's Arab conquerors for burning the Library centuries later is widely rejected by modern historians as a much later legend.",
    },
    graphics: [
      {
        id: 'alex07-serapeum',
        label: '391 CE · DESTRUCTION OF THE SERAPEUM (ARCHAEOLOGICAL PLAN: J. McKENZIE)',
        sublabel: 'DISTINCT DAUGHTER COLLECTION — NOT THE SINGLE DESTRUCTION OF ALL ALEXANDRIAN BOOKS',
        startMs: 1200,
        endMs: 17000,
        position: 'top-left',
      },
      {
        id: 'alex07-hypatia',
        label: 'LATE ANTIQUITY · HYPATIA OF ALEXANDRIA (c. 355–415 CE)',
        sublabel: 'SIX CENTURIES AFTER EARLY PTOLEMIES — CONTINUED ALEXANDRIAN SCHOLARSHIP',
        startMs: 17700,
        endMs: 24200,
        position: 'top-left',
      },
      {
        id: 'alex07-timeline',
        label: 'CHRONOLOGY: 48/47 BCE (DISPUTED) · 3RD C. CE DECLINE · 391 CE SERAPEUM',
        sublabel: '641 CE CALIPH UMAR BURNING STORY: WIDELY REJECTED BY MODERN HISTORIANS AS LATER LEGEND',
        startMs: 24500,
        endMs: 29600,
        position: 'bottom-left',
      },
    ],
  },
  {
    sequenceNumber: 8,
    id: 'alex-seq-08',
    title: 'Sequence 08 · The Knowledge We Still Seek',
    durationSec: 30,
    startSec: 210,
    endSec: 240,
    narration: {
      audioUrl: ALEXANDRIA_AUDIO_URLS.vo08,
      assetId: 'asset-alex-vo-08',
      fileBytes: 589993,
      offsetInSequenceMs: 650,
      durationMs: 24555,
      text: "We may never know exactly how many works the ancient Library contained, or precisely how its collections disappeared. But its intellectual legacy remains powerful. It reminds us that knowledge depends not only on discovery, but also on preservation, access and the institutions that connect generations. The Library of Alexandria is remembered not simply for what may have been lost, but for humanity's enduring desire to understand the world.",
    },
    graphics: [
      {
        id: 'alex08-modern',
        label: 'MODERN ALEXANDRIA · BIBLIOTHECA ALEXANDRINA (OPENED 2002)',
        sublabel: 'CARVED ASWAN GRANITE WALL OF WORLD SCRIPTS · PRESERVING KNOWLEDGE ACROSS GENERATIONS',
        startMs: 11200,
        endMs: 20400,
        position: 'bottom-left',
      },
    ],
  },
];

export function isAlexandriaProject(project: MotionProject | null | undefined): boolean {
  if (!project) return false;
  if (project.id === ALEXANDRIA_PROJECT_ID) return true;
  if (project.title.toUpperCase().includes('LIBRARY OF ALEXANDRIA')) return true;
  return project.scenes.some(scene =>
    scene.layers.some(layer => layer.threeConfig?.primitive === 'library-alexandria'),
  );
}

function buildAlexandriaAudioAssets(now: string): MotionAsset[] {
  const assets: MotionAsset[] = [
    {
      id: 'asset-alex-score',
      name: 'Hellenistic & Orchestral Documentary Score',
      kind: 'audio',
      mimeType: 'audio/mpeg',
      localUrl: ALEXANDRIA_AUDIO_URLS.score,
      durationSec: 240.039,
      size: 3841088,
      createdAt: now,
    },
    {
      id: 'asset-alex-sfx',
      name: 'Ancient Alexandria & Mediterranean Soundscape',
      kind: 'audio',
      mimeType: 'audio/mpeg',
      localUrl: ALEXANDRIA_AUDIO_URLS.sfx,
      durationSec: 240.039,
      size: 3841088,
      createdAt: now,
    },
  ];

  for (const spec of ALEXANDRIA_SEQUENCE_SPECS) {
    assets.push({
      id: spec.narration.assetId,
      name: `Documentary Narration · Seq 0${spec.sequenceNumber}`,
      kind: 'audio',
      mimeType: 'audio/mpeg',
      localUrl: spec.narration.audioUrl,
      durationSec: Number((spec.narration.durationMs / 1000).toFixed(3)),
      size: spec.narration.fileBytes,
      createdAt: now,
    });
  }

  return assets;
}

function buildAlexandriaAudioTracks(): MotionAudioTrack[] {
  const tracks: MotionAudioTrack[] = [
    {
      id: 'track-alex-score',
      assetId: 'asset-alex-score',
      name: 'Hellenistic & Orchestral Documentary Score',
      src: ALEXANDRIA_AUDIO_URLS.score,
      role: 'music',
      startMs: 0,
      durationMs: ALEXANDRIA_TOTAL_DURATION_MS,
      trimStartMs: 0,
      volume: 0.42,
      muted: false,
      fadeInMs: 1200,
      fadeOutMs: 2600,
      ducking: {
        enabled: true,
        targetGain: 0.36,
        attackMs: 180,
        releaseMs: 420,
      },
    },
    {
      id: 'track-alex-sfx',
      assetId: 'asset-alex-sfx',
      name: 'Ancient Alexandria & Mediterranean Soundscape',
      src: ALEXANDRIA_AUDIO_URLS.sfx,
      role: 'sfx',
      startMs: 0,
      durationMs: ALEXANDRIA_TOTAL_DURATION_MS,
      trimStartMs: 0,
      volume: 0.36,
      muted: false,
      fadeInMs: 800,
      fadeOutMs: 1800,
      ducking: {
        enabled: true,
        targetGain: 0.54,
        attackMs: 160,
        releaseMs: 360,
      },
    },
  ];

  for (const spec of ALEXANDRIA_SEQUENCE_SPECS) {
    const startMs = spec.startSec * 1000 + spec.narration.offsetInSequenceMs;
    tracks.push({
      id: `track-alex-vo-0${spec.sequenceNumber}`,
      assetId: spec.narration.assetId,
      name: `Documentary Narration · Seq 0${spec.sequenceNumber}`,
      src: spec.narration.audioUrl,
      role: 'voiceover',
      startMs,
      durationMs: spec.narration.durationMs,
      trimStartMs: 0,
      volume: 0.96,
      muted: false,
      fadeInMs: 80,
      fadeOutMs: 120,
    });
  }

  return tracks;
}

function buildAlexandriaSequenceScene(
  spec: AlexandriaSequenceSpec,
  width: number,
  height: number,
): MotionScene {
  const durationMs = Math.round(ALEXANDRIA_SEQUENCE_DURATION_SEC * 1000);
  const seqIdx = spec.sequenceNumber - 1;

  const layers: MotionLayer[] = [
    makeEditorialLayer({
      id: `${spec.id}-stage-3d`,
      name: `${spec.title} · 3D Stage`,
      kind: 'object-3d',
      x: width / 2,
      y: height / 2,
      width,
      height,
      zIndex: 1,
      startMs: 0,
      endMs: durationMs,
      color: '#e5d4b4',
      threeConfig: {
        primitive: 'library-alexandria',
        lightingPreset: 'sunset-nature',
        accentColor: '#d8a84e',
        animationSeed: seqIdx,
        spinSpeed: 0,
        postProcessing: {
          bloom: {
            enabled: true,
            strength: 0.055,
            radius: 0.28,
            threshold: 0.96,
          },
          colorGrade: {
            contrast: 1.03,
            saturation: 1.04,
            warmth: 0.04,
            vignette: 0.12,
          },
        },
      },
    }),
  ];

  // Clean, understated historical documentary graphic plaques
  for (const cue of spec.graphics) {
    const isTop = cue.position === 'top-left';
    // Give historical context plaques enough screen area to remain legible at the
    // documentary's native 1280x720 delivery size and on ordinary laptop displays.
    const boxW = Math.round(width * 0.84);
    const boxH = Math.round(height * 0.13);
    layers.push(
      makeEditorialLayer({
        id: `alex-graphic-${cue.id}`,
        name: `Graphic · ${cue.label}`,
        kind: 'text',
        x: Math.round(width * 0.018) + Math.round(boxW / 2),
        y: isTop ? Math.round(height * 0.095) : Math.round(height * 0.855),
        width: boxW,
        height: boxH,
        zIndex: 15,
        startMs: cue.startMs,
        endMs: cue.endMs,
        color: '#faf1df',
        backgroundColor: 'rgba(13, 17, 23, 0.72)',
        borderRadius: 4,
        shadow: {
          ...createDefaultShadow(true),
          color: 'rgba(8, 6, 4, 0.92)',
          blur: 14,
          offsetY: 2,
        },
        textConfig: {
          content: cue.sublabel ? `${cue.label}\n${cue.sublabel}` : cue.label,
          fontFamily: 'Inter, "Helvetica Neue", Arial, sans-serif',
          fontSize: Math.max(16, Math.round(width * 0.0132)),
          fontWeight: 600,
          lineHeight: 1.34,
          letterSpacing: 0.55,
          align: 'left',
          revealMode: 'none',
          backgroundPadding: 18,
        },
        tracks: [
          fadeInOutTrack(
            `alex-graphic-fade-${cue.id}`,
            cue.startMs,
            cue.startMs + 480,
            cue.endMs - 480,
            cue.endMs,
            0.96,
          ),
        ],
      }),
    );
  }

  // Exact 3-Line Final Documentary Title Card in Sequence 08 (21.5s–30.0s over serene morning sky):
  // Line 1: THE LIBRARY OF ALEXANDRIA
  // Line 2: THE KNOWLEDGE WE LOST.
  // Line 3: A MOTION STUDIO ORIGINAL PRODUCTION.
  if (spec.sequenceNumber === 8) {
    layers.push(
      makeEditorialLayer({
        id: 'alexandria-end-title-1',
        name: `Final Title Line 1 · ${ALEXANDRIA_FINAL_TITLE_LINES[0]}`,
        kind: 'text',
        x: width / 2,
        y: Math.round(height * 0.13),
        width: Math.round(width * 0.9),
        height: Math.round(height * 0.105),
        zIndex: 20,
        startMs: 21500,
        endMs: durationMs,
        color: '#ffffff',
        shadow: {
          ...createDefaultShadow(true),
          color: 'rgba(10, 18, 28, 0.88)',
          blur: 22,
          offsetY: 4,
        },
        textConfig: {
          content: ALEXANDRIA_FINAL_TITLE_LINES[0],
          fontFamily: 'Georgia, "Times New Roman", serif',
          fontSize: Math.round(width * 0.036),
          fontWeight: 700,
          lineHeight: 1.08,
          letterSpacing: Math.round(width * 0.0055),
          align: 'center',
          revealMode: 'none',
          uppercase: true,
        },
        tracks: [fadeInTrack('alex-end-line1-in', 21500, 23000, 1)],
      }),
      makeEditorialLayer({
        id: 'alexandria-end-title-2',
        name: `Final Title Line 2 · ${ALEXANDRIA_FINAL_TITLE_LINES[1]}`,
        kind: 'text',
        x: width / 2,
        y: Math.round(height * 0.222),
        width: Math.round(width * 0.88),
        height: Math.round(height * 0.056),
        zIndex: 21,
        startMs: 22500,
        endMs: durationMs,
        color: '#f9e3b4',
        shadow: {
          ...createDefaultShadow(true),
          color: 'rgba(10, 18, 28, 0.88)',
          blur: 16,
          offsetY: 2,
        },
        textConfig: {
          content: ALEXANDRIA_FINAL_TITLE_LINES[1],
          fontFamily: 'Inter, "Helvetica Neue", Arial, sans-serif',
          fontSize: Math.max(13, Math.round(width * 0.015)),
          fontWeight: 600,
          lineHeight: 1.2,
          letterSpacing: Math.round(width * 0.0032),
          align: 'center',
          revealMode: 'none',
          uppercase: true,
        },
        tracks: [fadeInTrack('alex-end-line2-in', 22500, 24000, 0.98)],
      }),
      makeEditorialLayer({
        id: 'alexandria-end-title-3',
        name: `Final Title Line 3 · ${ALEXANDRIA_FINAL_TITLE_LINES[2]}`,
        kind: 'text',
        x: width / 2,
        y: Math.round(height * 0.285),
        width: Math.round(width * 0.82),
        height: Math.round(height * 0.048),
        zIndex: 22,
        startMs: 23500,
        endMs: durationMs,
        color: '#edf3fa',
        shadow: {
          ...createDefaultShadow(true),
          color: 'rgba(10, 18, 28, 0.85)',
          blur: 14,
          offsetY: 2,
        },
        textConfig: {
          content: ALEXANDRIA_FINAL_TITLE_LINES[2],
          fontFamily: 'Inter, "Helvetica Neue", Arial, sans-serif',
          fontSize: Math.max(11, Math.round(width * 0.0112)),
          fontWeight: 600,
          lineHeight: 1.2,
          letterSpacing: Math.round(width * 0.0038),
          align: 'center',
          revealMode: 'none',
          uppercase: true,
        },
        tracks: [fadeInTrack('alex-end-line3-in', 23500, 25000, 0.92)],
      }),
    );
  }

  return {
    id: `scene-library-alexandria-0${spec.sequenceNumber}`,
    name: spec.title,
    durationMs,
    background: {
      kind: 'solid',
      color: '#1b1612',
    },
    camera: createDefaultCamera(),
    transition: spec.sequenceNumber === 1 ? 'fade' : 'crossfade',
    transitionDurationMs: spec.sequenceNumber === 1 ? 650 : 420,
    layers,
  };
}

export function createAlexandriaMotionProject(
  options: FlagshipShowcaseBuildOptions = {},
): MotionProject {
  const width = options.width ?? 1280;
  const height = options.height ?? 720;
  const fps: MotionFps = options.fps === 30 || options.fps === 60 ? options.fps : 24;
  const now = new Date().toISOString();

  return {
    schemaVersion: 1,
    id: options.projectId ?? ALEXANDRIA_PROJECT_ID,
    title: 'THE LIBRARY OF ALEXANDRIA: THE KNOWLEDGE WE LOST',
    aspectRatio: '16:9',
    width,
    height,
    fps,
    assets: buildAlexandriaAudioAssets(now),
    audioTracks: buildAlexandriaAudioTracks(),
    scenes: ALEXANDRIA_SEQUENCE_SPECS.map(spec => buildAlexandriaSequenceScene(spec, width, height)),
    createdAt: now,
    updatedAt: now,
    revision: 1,
  };
}

export function ensureAlexandriaIntegrity(project: MotionProject): MotionProject {
  if (!isAlexandriaProject(project)) return project;
  const canonical = createAlexandriaMotionProject({
    projectId: project.id,
    width: project.width,
    height: project.height,
    fps: project.fps,
  });
  const canonicalAssetById = new Map(canonical.assets.map(asset => [asset.id, asset]));
  const canonicalTrackById = new Map(canonical.audioTracks.map(track => [track.id, track]));

  const existingAssetIds = new Set(project.assets.map(a => a.id));
  const mergedAssets: MotionAsset[] = [
    ...project.assets.map(asset => {
      const ref = canonicalAssetById.get(asset.id);
      return ref ? { ...asset, localUrl: ref.localUrl, size: ref.size, mimeType: ref.mimeType } : asset;
    }),
    ...canonical.assets.filter(asset => !existingAssetIds.has(asset.id)),
  ];

  const existingTrackIds = new Set(project.audioTracks.map(t => t.id));
  const mergedTracks: MotionAudioTrack[] = [
    ...project.audioTracks.map(track => {
      const ref = canonicalTrackById.get(track.id);
      if (!ref) return track;
      return {
        ...track,
        src: track.src || ref.src,
        ducking: track.ducking ?? ref.ducking,
      };
    }),
    ...canonical.audioTracks.filter(track => !existingTrackIds.has(track.id)),
  ];

  return {
    ...project,
    assets: mergedAssets,
    audioTracks: mergedTracks,
  };
}

export const ALEXANDRIA_FLAGSHIP_DIRECTOR: FlagshipShowcaseDirector = {
  storyId: ALEXANDRIA_STORY_ID,
  meta: {
    storyId: ALEXANDRIA_STORY_ID,
    showcaseId: ALEXANDRIA_PROJECT_ID,
    featured: true,
    eyebrow: 'ANCIENT HISTORY & INTELLECTUAL CIVILISATION · 4:00 · FLAGSHIP RECONSTRUCTION',
    title: 'THE LIBRARY OF ALEXANDRIA: THE KNOWLEDGE WE LOST',
    summary:
      'A 4-minute historical & scientific documentary reconstructing Ptolemaic Alexandria, the Pharos Lighthouse, the Mouseion and papyrus Library, living 3D demonstrations of Euclid, Eratosthenes, Callimachus, Aristarchus and Herophilus across distinct eras, the 48/47 BCE harbour fire, the 391 CE Serapeum (refuting the 641 CE myth), and the modern Bibliotheca Alexandrina.',
    visualStyle: 'Historically Grounded Hellenistic Mediterranean 3D Reconstruction',
    formatLabel: '16:9 Widescreen · 240s · 24fps',
    capabilities: [
      'Master Ptolemaic Alexandria, Pharos Lighthouse & Papyrus Scroll Library',
      'Living 3D Proofs: Euclid, Eratosthenes, Callimachus, Aristarchus & Herophilus',
      'Nuanced History: 48/47 BCE Harbour Fire, 391 CE Serapeum & 641 CE Myth Refuted',
      'Modern Bibliotheca Alexandrina Finale + 4 Hz Character Continuity Verified',
    ],
    previewTimeMs: 9500,
    supportsPortraitVariant: false,
  },
  buildProject: createAlexandriaMotionProject,
};

registerFlagshipShowcaseDirector(ALEXANDRIA_FLAGSHIP_DIRECTOR);
