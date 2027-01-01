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
  HUMAN_BRAIN_SEQUENCE_COUNT,
  HUMAN_BRAIN_SEQUENCE_DURATION_SEC,
  HUMAN_BRAIN_TOTAL_DURATION_MS,
} from './humanBrainScene';

export const HUMAN_BRAIN_PROJECT_ID = 'the-human-brain-universe-within-documentary';
export const HUMAN_BRAIN_STORY_ID = 'the-human-brain-universe-within';

export const HUMAN_BRAIN_AUDIO_URLS = {
  score: '/assets/motion/showcases/human-brain/score-human-brain.mp3',
  sfx: '/assets/motion/showcases/human-brain/sfx-human-brain-ambience.mp3',
  vo01: '/assets/motion/showcases/human-brain/vo-seq-01.mp3',
  vo02: '/assets/motion/showcases/human-brain/vo-seq-02.mp3',
  vo03: '/assets/motion/showcases/human-brain/vo-seq-03.mp3',
  vo04: '/assets/motion/showcases/human-brain/vo-seq-04.mp3',
  vo05: '/assets/motion/showcases/human-brain/vo-seq-05.mp3',
  vo06: '/assets/motion/showcases/human-brain/vo-seq-06.mp3',
  vo07: '/assets/motion/showcases/human-brain/vo-seq-07.mp3',
  vo08: '/assets/motion/showcases/human-brain/vo-seq-08.mp3',
} as const;

export interface HumanBrainGraphicCue {
  id: string;
  label: string;
  sublabel?: string;
  startMs: number;
  endMs: number;
  position: 'top-left' | 'bottom-left';
}

export interface HumanBrainSequenceSpec {
  sequenceNumber: number;
  id: string;
  title: string;
  durationSec: number;
  startSec: number;
  endSec: number;
  visualModes: readonly ('3d-anatomy' | 'microscopic-biology' | 'connectome-network' | 'sensory-physiology')[];
  narration: {
    audioUrl: string;
    assetId: string;
    fileBytes: number;
    offsetInSequenceMs: number;
    durationMs: number;
    text: string;
  };
  graphics: readonly HumanBrainGraphicCue[];
}

export const HUMAN_BRAIN_SEQUENCE_SPECS: readonly HumanBrainSequenceSpec[] = [
  {
    sequenceNumber: 1,
    id: 'hb-seq-01',
    title: 'Sequence 01 · The Universe Inside Your Head',
    durationSec: 30,
    startSec: 0,
    endSec: 30,
    visualModes: ['3d-anatomy', 'microscopic-biology'],
    narration: {
      audioUrl: HUMAN_BRAIN_AUDIO_URLS.vo01,
      assetId: 'asset-hb-vo-01',
      fileBytes: 569931,
      offsetInSequenceMs: 900,
      durationMs: 23719,
      text: "Every thought you've ever had, every memory you carry, every emotion you've felt and every experience that makes you who you are depends on an extraordinary organ inside your skull. The human brain weighs roughly one and a half kilograms, yet its interconnected networks support an astonishing range of biological and mental functions. Welcome to the universe within.",
    },
    graphics: [
      {
        id: 'hb01-organ',
        label: 'THE HUMAN BRAIN · ~1.5 KG BIOLOGICAL ORGAN',
        sublabel: 'APPROXIMATELY 86 BILLION NEURONS & INTERCONNECTED NETWORKS',
        startMs: 11200,
        endMs: 20800,
        position: 'top-left',
      },
      {
        id: 'hb01-micro',
        label: 'CORTICAL MICROSTRUCTURE · NEURAL NETWORKS',
        sublabel: 'FROM MACROSCOPIC ANATOMY TO CELLULAR SIGNALLING',
        startMs: 22600,
        endMs: 29200,
        position: 'bottom-left',
      },
    ],
  },
  {
    sequenceNumber: 2,
    id: 'hb-seq-02',
    title: 'Sequence 02 · The Architecture of the Mind',
    durationSec: 30,
    startSec: 30,
    endSec: 60,
    visualModes: ['3d-anatomy', 'connectome-network'],
    narration: {
      audioUrl: HUMAN_BRAIN_AUDIO_URLS.vo02,
      assetId: 'asset-hb-vo-02',
      fileBytes: 654568,
      offsetInSequenceMs: 650,
      durationMs: 27246,
      text: 'The brain is a remarkable network of specialised structures. The cerebral cortex contributes to perception, language, reasoning and voluntary action. Deeper structures help coordinate information, emotion and memory. The cerebellum contributes to movement and coordination, while the brainstem maintains essential functions that keep us alive. Yet no single structure works alone. The brain operates through interconnected systems.',
    },
    graphics: [
      {
        id: 'hb02-cortex',
        label: 'NEUROANATOMICAL ARCHITECTURE · CEREBRUM, CEREBELLUM & BRAINSTEM',
        sublabel: 'FRONTAL, PARIETAL, TEMPORAL & OCCIPITAL CORTICAL LOBES',
        startMs: 1600,
        endMs: 13200,
        position: 'top-left',
      },
      {
        id: 'hb02-subcortical',
        label: 'DEEP SUBCORTICAL & INTERCONNECTED SYSTEMS',
        sublabel: 'CORPUS CALLOSUM, THALAMUS, HIPPOCAMPUS & DISTRIBUTED PATHWAYS',
        startMs: 15200,
        endMs: 28500,
        position: 'bottom-left',
      },
    ],
  },
  {
    sequenceNumber: 3,
    id: 'hb-seq-03',
    title: 'Sequence 03 · The Language of Neurons',
    durationSec: 30,
    startSec: 60,
    endSec: 90,
    visualModes: ['microscopic-biology'],
    narration: {
      audioUrl: HUMAN_BRAIN_AUDIO_URLS.vo03,
      assetId: 'asset-hb-vo-03',
      fileBytes: 653941,
      offsetInSequenceMs: 650,
      durationMs: 27220,
      text: "At the heart of the brain are specialised cells called neurons. They receive, process and transmit information through electrical signals and chemical communication. When a nerve impulse reaches a synapse, chemical messengers can carry the signal to another cell. Billions of these interactions form constantly changing networks. The brain's extraordinary abilities emerge from this intricate communication.",
    },
    graphics: [
      {
        id: 'hb03-neuron',
        label: 'PYRAMIDAL NEURON, GLIAL SUPPORT & ACTION POTENTIAL',
        sublabel: 'SOMA, DENDRITES, MYELIN SHEATHS & NODES OF RANVIER',
        startMs: 1500,
        endMs: 14200,
        position: 'top-left',
      },
      {
        id: 'hb03-synapse',
        label: 'CHEMICAL SYNAPSE · VESICLE EXOCYTOSIS & RECEPTOR BINDING',
        sublabel: 'NEUROTRANSMITTERS CROSSING THE NARROW SYNAPTIC CLEFT',
        startMs: 16200,
        endMs: 28600,
        position: 'bottom-left',
      },
    ],
  },
  {
    sequenceNumber: 4,
    id: 'hb-seq-04',
    title: 'Sequence 04 · How Memories Are Made',
    durationSec: 30,
    startSec: 90,
    endSec: 120,
    visualModes: ['3d-anatomy', 'microscopic-biology', 'connectome-network'],
    narration: {
      audioUrl: HUMAN_BRAIN_AUDIO_URLS.vo04,
      assetId: 'asset-hb-vo-04',
      fileBytes: 639521,
      offsetInSequenceMs: 700,
      durationMs: 26619,
      text: 'Memory allows the past to influence the present. When we experience something new, distributed brain networks process and encode information. The hippocampal formation plays an important role in forming many new memories. Through processes such as synaptic plasticity, connections between neurons can change. Over time, memory consolidation helps stabilise and reorganise what we have learned.',
    },
    graphics: [
      {
        id: 'hb04-hippo',
        label: 'HIPPOCAMPAL FORMATION & DISTRIBUTED MEMORY SYSTEMS',
        sublabel: 'WORKING, EPISODIC, SEMANTIC & PROCEDURAL MEMORY NETWORKS',
        startMs: 8000,
        endMs: 16800,
        position: 'top-left',
      },
      {
        id: 'hb04-plasticity',
        label: 'SYNAPTIC PLASTICITY & SLEEP-DEPENDENT CONSOLIDATION',
        sublabel: 'DENDRITIC SPINE REMODELLING ACROSS DISTRIBUTED CORTICAL NETWORKS',
        startMs: 18000,
        endMs: 27800,
        position: 'bottom-left',
      },
    ],
  },
  {
    sequenceNumber: 5,
    id: 'hb-seq-05',
    title: 'Sequence 05 · The Biology of Emotion',
    durationSec: 30,
    startSec: 120,
    endSec: 150,
    visualModes: ['3d-anatomy', 'connectome-network'],
    narration: {
      audioUrl: HUMAN_BRAIN_AUDIO_URLS.vo05,
      assetId: 'asset-hb-vo-05',
      fileBytes: 590620,
      offsetInSequenceMs: 800,
      durationMs: 24581,
      text: 'Human emotions are not simply feelings floating through the mind. They involve complex interactions between brain networks, bodily signals, memories and the environment. The amygdala contributes to processing emotionally significant information, while prefrontal networks help regulate behaviour and decisions. Emotion influences what we notice, what we remember and how we respond to the world.',
    },
    graphics: [
      {
        id: 'hb05-emotion',
        label: 'DISTRIBUTED EMOTIONAL NETWORKS · BRAIN & BODY',
        sublabel: 'AMYGDALA, PREFRONTAL CORTEX, HYPOTHALAMUS & AUTONOMIC SIGNALLING',
        startMs: 9200,
        endMs: 28000,
        position: 'bottom-left',
      },
    ],
  },
  {
    sequenceNumber: 6,
    id: 'hb-seq-06',
    title: 'Sequence 06 · How the Brain Creates Your Reality',
    durationSec: 30,
    startSec: 150,
    endSec: 180,
    visualModes: ['sensory-physiology', '3d-anatomy'],
    narration: {
      audioUrl: HUMAN_BRAIN_AUDIO_URLS.vo06,
      assetId: 'asset-hb-vo-06',
      fileBytes: 655195,
      offsetInSequenceMs: 650,
      durationMs: 27272,
      text: 'Everything you experience begins with information from the world and your own body. Light, sound, touch, smell and taste activate specialised sensory systems. The brain processes and integrates this information, combining it with memories and expectations to construct our perception of the world. What you experience is not simply a recording. It is the result of extraordinary biological interpretation.',
    },
    graphics: [
      {
        id: 'hb06-transduction',
        label: 'SENSORY TRANSDUCTION · VISION, HEARING & MULTIMODAL INPUTS',
        sublabel: 'RETINA, OPTIC NERVE, THALAMUS & OCCIPITAL VISUAL CORTEX',
        startMs: 1600,
        endMs: 18800,
        position: 'top-left',
      },
      {
        id: 'hb06-interpretation',
        label: 'ACTIVE BIOLOGICAL INTERPRETATION · ILLUSORY CONTOURS',
        sublabel: 'INTEGRATING INCOMING SENSORY EVIDENCE WITH MEMORY & CONTEXT',
        startMs: 22600,
        endMs: 29000,
        position: 'bottom-left',
      },
    ],
  },
  {
    sequenceNumber: 7,
    id: 'hb-seq-07',
    title: 'Sequence 07 · The Mystery of Consciousness',
    durationSec: 30,
    startSec: 180,
    endSec: 210,
    visualModes: ['connectome-network', '3d-anatomy'],
    narration: {
      audioUrl: HUMAN_BRAIN_AUDIO_URLS.vo07,
      assetId: 'asset-hb-vo-07',
      fileBytes: 624475,
      offsetInSequenceMs: 750,
      durationMs: 25992,
      text: "But perhaps the greatest mystery remains. How does electrical and chemical activity inside the brain become a conscious experience? How do physical processes give rise to awareness, identity and the feeling of being alive? Neuroscience has made remarkable progress in understanding the brain's networks, but the relationship between neural activity and subjective experience remains one of science's deepest questions.",
    },
    graphics: [
      {
        id: 'hb07-consciousness',
        label: 'LARGE-SCALE FUNCTIONAL NETWORKS & CONSCIOUS STATES',
        sublabel: 'SUBJECTIVE EXPERIENCE REMAINS AN ACTIVE SCIENTIFIC FRONTIER',
        startMs: 9600,
        endMs: 28400,
        position: 'bottom-left',
      },
    ],
  },
  {
    sequenceNumber: 8,
    id: 'hb-seq-08',
    title: 'Sequence 08 · The Universe Within',
    durationSec: 30,
    startSec: 210,
    endSec: 240,
    visualModes: ['microscopic-biology', '3d-anatomy'],
    narration: {
      audioUrl: HUMAN_BRAIN_AUDIO_URLS.vo08,
      assetId: 'asset-hb-vo-08',
      fileBytes: 584977,
      offsetInSequenceMs: 450,
      durationMs: 24346,
      text: 'Inside this extraordinary organ are the biological foundations of everything from movement and memory to imagination and self-awareness. It allows us to learn, create, love, question and explore. Yet despite centuries of scientific discovery, some of its greatest mysteries remain unsolved. Perhaps the most extraordinary thing about the universe within is that it allows us to wonder about the universe beyond.',
    },
    graphics: [
      {
        id: 'hb08-micro-return',
        label: 'FROM MICROSCOPIC SYNAPSES TO HUMAN EXPERIENCE',
        sublabel: 'THE BIOLOGICAL FOUNDATIONS OF THOUGHT, MEMORY & WONDER',
        startMs: 1200,
        endMs: 16200,
        position: 'top-left',
      },
    ],
  },
];

export function isHumanBrainProject(project: MotionProject | null | undefined): boolean {
  if (!project) return false;
  return (
    project.id === HUMAN_BRAIN_PROJECT_ID ||
    project.title.trim().toUpperCase() === 'THE HUMAN BRAIN: THE UNIVERSE WITHIN'
  );
}

function buildHumanBrainAudioAssets(createdAt: string): MotionAsset[] {
  const entries = [
    {
      id: 'asset-hb-score',
      name: 'The Human Brain — BBC Science Orchestral Score (240s)',
      url: HUMAN_BRAIN_AUDIO_URLS.score,
      size: 3841088,
    },
    {
      id: 'asset-hb-sfx',
      name: 'The Human Brain — Heartbeat, Neural Pulse & Biological Soundscape (240s)',
      url: HUMAN_BRAIN_AUDIO_URLS.sfx,
      size: 3841088,
    },
    ...HUMAN_BRAIN_SEQUENCE_SPECS.map(spec => ({
      id: spec.narration.assetId,
      name: `Narration · ${spec.title}`,
      url: spec.narration.audioUrl,
      size: spec.narration.fileBytes,
    })),
  ];

  return entries.map(entry => ({
    id: entry.id,
    name: entry.name,
    kind: 'audio',
    mimeType: 'audio/mpeg',
    size: entry.size,
    createdAt,
    localUrl: entry.url,
  }));
}

function buildHumanBrainAudioTracks(): MotionAudioTrack[] {
  const tracks: MotionAudioTrack[] = [
    {
      id: 'track-hb-score',
      assetId: 'asset-hb-score',
      name: 'Orchestral Science Documentary Score',
      role: 'music',
      src: HUMAN_BRAIN_AUDIO_URLS.score,
      startMs: 0,
      durationMs: HUMAN_BRAIN_TOTAL_DURATION_MS,
      trimStartMs: 0,
      volume: 0.48,
      muted: false,
      fadeInMs: 1800,
      fadeOutMs: 2800,
      ducking: {
        enabled: true,
        targetGain: 0.4,
        attackMs: 240,
        releaseMs: 650,
      },
    },
    {
      id: 'track-hb-sfx',
      assetId: 'asset-hb-sfx',
      name: 'Biological Ambience, Heartbeat & Synaptic Pulses',
      role: 'sfx',
      src: HUMAN_BRAIN_AUDIO_URLS.sfx,
      startMs: 0,
      durationMs: HUMAN_BRAIN_TOTAL_DURATION_MS,
      trimStartMs: 0,
      volume: 0.42,
      muted: false,
      fadeInMs: 1400,
      fadeOutMs: 2400,
      ducking: {
        enabled: true,
        targetGain: 0.52,
        attackMs: 220,
        releaseMs: 520,
      },
    },
  ];

  for (const spec of HUMAN_BRAIN_SEQUENCE_SPECS) {
    const seqStartMs = spec.startSec * 1000;
    tracks.push({
      id: `track-hb-vo-0${spec.sequenceNumber}`,
      assetId: spec.narration.assetId,
      name: `Narrator · Seq 0${spec.sequenceNumber}`,
      role: 'voiceover',
      src: spec.narration.audioUrl,
      startMs: seqStartMs + spec.narration.offsetInSequenceMs,
      durationMs: spec.narration.durationMs,
      trimStartMs: 0,
      volume: 1.0,
      muted: false,
      fadeInMs: 60,
      fadeOutMs: 120,
    });
  }

  return tracks;
}

function buildHumanBrainSequenceScene(
  spec: HumanBrainSequenceSpec,
  width: number,
  height: number,
): MotionScene {
  const durationMs = HUMAN_BRAIN_SEQUENCE_DURATION_SEC * 1000; // 30,000ms
  const layers: MotionLayer[] = [
    makeEditorialLayer({
      id: `hb-stage-seq-0${spec.sequenceNumber}`,
      name: `3D Neuroscience Stage · ${spec.title}`,
      kind: 'object-3d',
      x: width / 2,
      y: height / 2,
      width,
      height,
      zIndex: 1,
      startMs: 0,
      endMs: durationMs,
      color: '#d49a90',
      threeConfig: {
        primitive: 'human-brain',
        lightingPreset: 'studio',
        accentColor: '#ffd578',
        animationSeed: spec.sequenceNumber - 1,
        spinSpeed: 0,
        postProcessing: {
          bloom: {
            enabled: true,
            strength: 0.06,
            radius: 0.24,
            threshold: 0.96,
          },
          colorGrade: {
            contrast: 1.05,
            saturation: 1.02,
            warmth: 0.02,
            vignette: 0.18,
          },
        },
      },
    }),
  ];

  // Clean BBC Science / National Geographic lower-thirds & scientific annotations
  for (const cue of spec.graphics) {
    const isTop = cue.position === 'top-left';
    const boxW = Math.round(width * 0.56);
    const boxH = Math.round(height * 0.105);
    layers.push(
      makeEditorialLayer({
        id: `hb-graphic-${cue.id}`,
        name: `Graphic · ${cue.label}`,
        kind: 'text',
        x: Math.round(width * 0.042) + Math.round(boxW / 2),
        y: isTop ? Math.round(height * 0.088) : Math.round(height * 0.855),
        width: boxW,
        height: boxH,
        zIndex: 15,
        startMs: cue.startMs,
        endMs: cue.endMs,
        color: '#f2f7fa',
        backgroundColor: 'rgba(8, 15, 24, 0.78)',
        borderRadius: 6,
        shadow: {
          ...createDefaultShadow(true),
          color: 'rgba(4, 8, 14, 0.9)',
          blur: 14,
          offsetY: 2,
        },
        textConfig: {
          content: cue.sublabel ? `${cue.label}\n${cue.sublabel}` : cue.label,
          fontFamily: 'Inter, "Helvetica Neue", Arial, sans-serif',
          fontSize: Math.max(13, Math.round(width * 0.0114)),
          fontWeight: 600,
          lineHeight: 1.42,
          letterSpacing: 1.2,
          align: 'left',
          revealMode: 'none',
          backgroundPadding: 14,
        },
        tracks: [
          fadeInOutTrack(
            `hb-graphic-fade-${cue.id}`,
            cue.startMs,
            cue.startMs + 550,
            cue.endMs - 550,
            cue.endMs,
            0.96,
          ),
        ],
      }),
    );
  }

  // Final 3-line documentary title card in Sequence 08 (03:52.2 – 04:00.0):
  // Line 1: THE HUMAN BRAIN: THE UNIVERSE WITHIN
  // Line 2: HOW DOES A BIOLOGICAL ORGAN CREATE THE EXPERIENCE OF BEING HUMAN?
  // Line 3: A MOTION STUDIO DOCUMENTARY.
  if (spec.sequenceNumber === HUMAN_BRAIN_SEQUENCE_COUNT) {
    layers.push(
      makeEditorialLayer({
        id: 'human-brain-end-title',
        name: 'Final Title · THE HUMAN BRAIN: THE UNIVERSE WITHIN',
        kind: 'text',
        x: width / 2,
        y: Math.round(height * 0.135),
        width: Math.round(width * 0.92),
        height: Math.round(height * 0.115),
        zIndex: 20,
        startMs: 22200,
        endMs: durationMs,
        color: '#f8f5ef',
        shadow: {
          ...createDefaultShadow(true),
          color: 'rgba(4, 9, 18, 0.96)',
          blur: 24,
          offsetY: 4,
        },
        textConfig: {
          content: 'THE HUMAN BRAIN: THE UNIVERSE WITHIN',
          fontFamily: 'Georgia, "Times New Roman", serif',
          fontSize: Math.round(width * 0.032),
          fontWeight: 700,
          lineHeight: 1.12,
          letterSpacing: Math.round(width * 0.0038),
          align: 'center',
          revealMode: 'none',
          uppercase: true,
        },
        tracks: [fadeInTrack('hb-end-title-in', 22200, 23800, 1)],
      }),
      makeEditorialLayer({
        id: 'human-brain-end-subtitle',
        name: 'Final Subtitle · HOW DOES A BIOLOGICAL ORGAN CREATE THE EXPERIENCE OF BEING HUMAN?',
        kind: 'text',
        x: width / 2,
        y: Math.round(height * 0.215),
        width: Math.round(width * 0.9),
        height: Math.round(height * 0.06),
        zIndex: 21,
        startMs: 23100,
        endMs: durationMs,
        color: '#a8dff2',
        shadow: {
          ...createDefaultShadow(true),
          color: 'rgba(4, 9, 18, 0.94)',
          blur: 16,
          offsetY: 2,
        },
        textConfig: {
          content: 'HOW DOES A BIOLOGICAL ORGAN CREATE THE EXPERIENCE OF BEING HUMAN?',
          fontFamily: 'Inter, "Helvetica Neue", Arial, sans-serif',
          fontSize: Math.max(12, Math.round(width * 0.0132)),
          fontWeight: 600,
          lineHeight: 1.24,
          letterSpacing: Math.round(width * 0.0024),
          align: 'center',
          revealMode: 'none',
          uppercase: true,
        },
        tracks: [fadeInTrack('hb-end-subtitle-in', 23100, 24700, 0.96)],
      }),
      makeEditorialLayer({
        id: 'human-brain-end-credit',
        name: 'Final Credit · A MOTION STUDIO DOCUMENTARY.',
        kind: 'text',
        x: width / 2,
        y: Math.round(height * 0.278),
        width: Math.round(width * 0.62),
        height: Math.round(height * 0.052),
        zIndex: 22,
        startMs: 24000,
        endMs: durationMs,
        color: '#d8e6f2',
        shadow: {
          ...createDefaultShadow(true),
          color: 'rgba(4, 9, 18, 0.92)',
          blur: 14,
          offsetY: 2,
        },
        textConfig: {
          content: 'A MOTION STUDIO DOCUMENTARY.',
          fontFamily: 'Inter, "Helvetica Neue", Arial, sans-serif',
          fontSize: Math.max(12, Math.round(width * 0.0118)),
          fontWeight: 500,
          lineHeight: 1.2,
          letterSpacing: Math.round(width * 0.004),
          align: 'center',
          revealMode: 'none',
          uppercase: true,
        },
        tracks: [fadeInTrack('hb-end-credit-in', 24000, 25600, 0.9)],
      }),
    );
  }

  return {
    id: `scene-human-brain-0${spec.sequenceNumber}`,
    name: spec.title,
    durationMs,
    background: {
      kind: 'solid',
      color: '#09111b',
    },
    camera: createDefaultCamera(),
    transition: spec.sequenceNumber === 1 ? 'fade' : 'crossfade',
    transitionDurationMs: spec.sequenceNumber === 1 ? 650 : 420,
    layers,
  };
}

export function createHumanBrainMotionProject(
  options: FlagshipShowcaseBuildOptions = {},
): MotionProject {
  const width = options.width ?? 1280;
  const height = options.height ?? 720;
  const fps: MotionFps = options.fps === 30 || options.fps === 60 ? options.fps : 24;
  const now = new Date().toISOString();

  return {
    schemaVersion: 1,
    id: options.projectId ?? HUMAN_BRAIN_PROJECT_ID,
    title: 'THE HUMAN BRAIN: THE UNIVERSE WITHIN',
    aspectRatio: '16:9',
    width,
    height,
    fps,
    assets: buildHumanBrainAudioAssets(now),
    audioTracks: buildHumanBrainAudioTracks(),
    scenes: HUMAN_BRAIN_SEQUENCE_SPECS.map(spec => buildHumanBrainSequenceScene(spec, width, height)),
    createdAt: now,
    updatedAt: now,
    revision: 1,
  };
}

export function ensureHumanBrainIntegrity(project: MotionProject): MotionProject {
  if (!isHumanBrainProject(project)) return project;
  const canonical = createHumanBrainMotionProject({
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

export const HUMAN_BRAIN_FLAGSHIP_DIRECTOR: FlagshipShowcaseDirector = {
  storyId: HUMAN_BRAIN_STORY_ID,
  meta: {
    storyId: HUMAN_BRAIN_STORY_ID,
    showcaseId: HUMAN_BRAIN_PROJECT_ID,
    featured: true,
    eyebrow: '3D NEUROSCIENCE DOCUMENTARY · 4:00',
    title: 'THE HUMAN BRAIN: THE UNIVERSE WITHIN',
    summary:
      'A 4-minute BBC Science / National Geographic-caliber 3D neuroscience documentary journeying from a living human portrait through the skull into folded cerebral anatomy, microscopic neurons, chemical synapses, memory consolidation, emotion, sensory perception, and the mystery of consciousness.',
    visualStyle: 'Photorealistic 3D Scientific & Microscopic Neuroscience Documentary',
    formatLabel: '16:9 Widescreen · 240s · 24fps',
    capabilities: [
      '8 × 30s Neuroscience Sequences',
      'Portrait → Cranium → Living Brain Transition',
      'Pyramidal Neurons & Synaptic Vesicle Signalling',
      'Distributed Functional Connectome & Sensory Systems',
    ],
    previewTimeMs: 16500,
    supportsPortraitVariant: false,
  },
  buildProject: createHumanBrainMotionProject,
};

registerFlagshipShowcaseDirector(HUMAN_BRAIN_FLAGSHIP_DIRECTOR);
