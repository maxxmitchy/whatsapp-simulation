import type {
  MotionEnvironmentPreset,
  MotionIllustrationPreset,
  MotionProject,
} from './motionTypes';
import {
  computeSafeExportDimensionsClient,
  type MotionAiBrief,
  type MotionAiScenePlan,
  type MotionAiStoryboard,
  type MotionAiVisualBeat,
} from './motionAiTypes';
import { getMotionStyleById } from './motionStyles';
import { compileStoryboardToMotionProject } from './motionProductionCompiler';

export type CuratedStoryCategory = 'careflux' | 'quizare' | 'general';

export interface MotionCuratedStory {
  number: string;
  id: string;
  category: CuratedStoryCategory;
  subCategory: string;
  title: string;
  hook: string;
  visualDirection: string;
  fullScript: string;
  recommendedStyleId: string;
  sourceAccuracyNote: string;
  productionBible: MotionAiStoryboard['productionBible'];
  scenes: MotionAiScenePlan[];
}

const CAREFLUX_GROUNDING =
  'Grounded in Careflux Consumer (customer discovery/ordering doorway) and Wellivox (authoritative Android pharmacy operations for POS, dispensing, branch inventory, and batch tracking). Clinical questions are routed to qualified human pharmacists—never autonomous AI diagnosis or prescribing. Fictional demonstration data only.';

const QUIZARE_GROUNDING =
  'Grounded in QUIZARE: independent Creator/Reviewer publishing separation, separate platform safety governance, 5–10s timed participation, proportionate FairPlay without webcam or microphone surveillance, and server-authoritative standings. No real payouts are active; participation is not a licence, qualification, or accredited CPD.';

const GENERAL_GROUNDING =
  'Illustrative educational visualisation simplifying a real-world technical, scientific, or civic process. Uses fictional people and safe example destinations.';

const RAW_CURATED_STORIES: MotionCuratedStory[] = [
  // =========================================================================
  // 01–05 · CAREFLUX + WELLIVOX
  // ===================================================================
…[1 chars truncated — re-run with head/grep/tail for full output]…
 { environmentPreset: 'night-storm', timeOfDay: 'night', illustrationPreset: 'radar-beacon', use3DVisual: 'none' },
      s6: { environmentPreset: 'clinical-lab', timeOfDay: 'clinical', illustrationPreset: 'document-dossier', use3DVisual: 'none' },
      s7: { environmentPreset: 'studio-cyclorama', timeOfDay: 'day', illustrationPreset: 'document-dossier', use3DVisual: 'none' },
    },
  },
  'story-14-how-brain-remembers-a-face': {
    defaultEnvironment: 'microscopic-field',
    defaultTimeOfDay: 'day',
    scenes: {
      s1: { environmentPreset: 'city-skyline', timeOfDay: 'day', illustrationPreset: 'neural-network' },
      s2: { environmentPreset: 'microscopic-field', timeOfDay: 'day', illustrationPreset: 'neural-network', use3DVisual: 'medical-molecule' },
      s3: { environmentPreset: 'studio-cyclorama', timeOfDay: 'day', illustrationPreset: 'neural-network' },
      s4: { environmentPreset: 'microscopic-field', timeOfDay: 'day', illustrationPreset: 'neural-network' },
      s5: { environmentPreset: 'city-skyline', timeOfDay: 'dusk', illustrationPreset: 'neural-network' },
      s6: { environmentPreset: 'microscopic-field', timeOfDay: 'day', illustrationPreset: 'microscope' },
      s7: { environmentPreset: 'microscopic-field', timeOfDay: 'day', illustrationPreset: 'neural-network' },
    },
  },
  'story-15-why-airplane-doesnt-fall': {
    defaultEnvironment: 'coastal-horizon',
    defaultTimeOfDay: 'day',
    scenes: {
      s1: { environmentPreset: 'coastal-horizon', timeOfDay: 'day', illustrationPreset: 'jet-727' },
      s2: { environmentPreset: 'mountain-valley', timeOfDay: 'day', illustrationPreset: 'jet-727' },
      s3: { environmentPreset: 'industrial-grid', timeOfDay: 'day', illustrationPreset: 'jet-727', use3DVisual: 'industrial-turbine' },
      s4: { environmentPreset: 'coastal-horizon', timeOfDay: 'day', illustrationPreset: 'jet-727' },
      s5: { environmentPreset: 'mountain-valley', timeOfDay: 'dusk', illustrationPreset: 'control-tower' },
      s6: { environmentPreset: 'industrial-grid', timeOfDay: 'day', illustrationPreset: 'radar-beacon' },
      s7: { environmentPreset: 'coastal-horizon', timeOfDay: 'dusk', illustrationPreset: 'jet-727' },
    },
  },
  'story-16-where-does-rain-go': {
    defaultEnvironment: 'night-storm',
    defaultTimeOfDay: 'dusk',
    scenes: {
      s1: { environmentPreset: 'night-storm', timeOfDay: 'dusk', illustrationPreset: 'storm-cloud', use3DVisual: 'none' },
      s2: { environmentPreset: 'coastal-horizon', timeOfDay: 'dusk', illustrationPreset: 'storm-cloud' },
      s3: { environmentPreset: 'city-skyline', timeOfDay: 'dusk', illustrationPreset: 'storm-cloud' },
      s4: { environmentPreset: 'mountain-valley', timeOfDay: 'day', illustrationPreset: 'storm-cloud' },
      s5: { environmentPreset: 'city-skyline', timeOfDay: 'dusk', illustrationPreset: 'storm-cloud' },
      s6: { environmentPreset: 'coastal-horizon', timeOfDay: 'day', illustrationPreset: 'radar-beacon' },
      s7: { environmentPreset: 'coastal-horizon', timeOfDay: 'day', illustrationPreset: 'storm-cloud', use3DVisual: 'globe-3d' },
    },
  },
  'story-17-fake-message-steals-password': {
    defaultEnvironment: 'night-storm',
    defaultTimeOfDay: 'night',
    scenes: {
      s1: { environmentPreset: 'night-storm', timeOfDay: 'night', illustrationPreset: 'radar-beacon', use3DVisual: 'product-phone' },
      s2: { environmentPreset: 'industrial-grid', timeOfDay: 'night', illustrationPreset: 'document-dossier' },
      s3: { environmentPreset: 'night-storm', timeOfDay: 'night', illustrationPreset: 'neural-network' },
      s4: { environmentPreset: 'industrial-grid', timeOfDay: 'night', illustrationPreset: 'document-dossier' },
      s5: { environmentPreset: 'chamber-hall', timeOfDay: 'night', illustrationPreset: 'gavel-scales' },
      s6: { environmentPreset: 'industrial-grid', timeOfDay: 'dusk', illustrationPreset: 'radar-beacon' },
      s7: { environmentPreset: 'chamber-hall', timeOfDay: 'night', illustrationPreset: 'gavel-scales' },
    },
  },
  'story-18-what-happens-barcode-scanned': {
    defaultEnvironment: 'industrial-grid',
    defaultTimeOfDay: 'day',
    scenes: {
      s1: { environmentPreset: 'studio-cyclorama', timeOfDay: 'day', illustrationPreset: 'wafer-chip' },
      s2: { environmentPreset: 'industrial-grid', timeOfDay: 'day', illustrationPreset: 'radar-beacon' },
      s3: { environmentPreset: 'industrial-grid', timeOfDay: 'day', illustrationPreset: 'document-dossier', use3DVisual: 'data-towers' },
      s4: { environmentPreset: 'industrial-grid', timeOfDay: 'day', illustrationPreset: 'wafer-chip' },
      s5: { environmentPreset: 'studio-cyclorama', timeOfDay: 'day', illustrationPreset: 'document-dossier' },
      s6: { environmentPreset: 'city-skyline', timeOfDay: 'day', illustrationPreset: 'cargo-ship' },
      s7: { environmentPreset: 'industrial-grid', timeOfDay: 'dusk', illustrationPreset: 'wafer-chip' },
    },
  },
  'story-19-can-sunshine-power-city-after-dark': {
    defaultEnvironment: 'city-skyline',
    defaultTimeOfDay: 'day',
    scenes: {
      s1: { environmentPreset: 'city-skyline', timeOfDay: 'day', illustrationPreset: 'radio-tower' },
      s2: { environmentPreset: 'city-skyline', timeOfDay: 'dusk', illustrationPreset: 'radio-tower' },
      s3: { environmentPreset: 'industrial-grid', timeOfDay: 'dusk', illustrationPreset: 'wafer-chip', use3DVisual: 'industrial-turbine' },
      s4: { environmentPreset: 'city-skyline', timeOfDay: 'night', illustrationPreset: 'radar-beacon' },
      s5: { environmentPreset: 'mountain-valley', timeOfDay: 'day', illustrationPreset: 'radio-tower' },
      s6: { environmentPreset: 'industrial-grid', timeOfDay: 'night', illustrationPreset: 'radar-beacon' },
      s7: { environmentPreset: 'city-skyline', timeOfDay: 'day', illustrationPreset: 'radio-tower' },
    },
  },
  'story-20-yesterdays-food-tomorrows-energy': {
    defaultEnvironment: 'historical-town',
    defaultTimeOfDay: 'dusk',
    scenes: {
      s1: { environmentPreset: 'historical-town', timeOfDay: 'dusk', illustrationPreset: 'medical-capsule' },
      s2: { environmentPreset: 'microscopic-field', timeOfDay: 'day', illustrationPreset: 'microscope', use3DVisual: 'industrial-turbine' },
      s3: { environmentPreset: 'industrial-grid', timeOfDay: 'day', illustrationPreset: 'radar-beacon' },
      s4: { environmentPreset: 'mountain-valley', timeOfDay: 'day', illustrationPreset: 'microscope' },
      s5: { environmentPreset: 'industrial-grid', timeOfDay: 'day', illustrationPreset: 'document-dossier' },
      s6: { environmentPreset: 'mountain-valley', timeOfDay: 'day', illustrationPreset: 'radar-beacon' },
      s7: { environmentPreset: 'mountain-valley', timeOfDay: 'day', illustrationPreset: 'microscope' },
    },
  },
};

function computeNaturalSceneDurationMs(
  narration: string,
  archetype: MotionAiScenePlan['archetype'],
): number {
  const words = narration.trim().split(/\s+/).filter(Boolean).length;
  // Natural clear voiceover pacing (~2.55 words/sec) plus crisp breathing/transition room
  const rawMs = (words / 2.55 + 1.8) * 1000;
  const rounded = Math.round(rawMs / 500) * 500;
  const minMs = 5500;
  const maxMs = archetype === 'cinematic-finale' ? 11500 : 14500;
  return Math.max(minMs, Math.min(maxMs, rounded));
}

function splitNarrationIntoClauses(narration: string, targetCount: number): string[] {
  const sentences = narration
    .replace(/\s+/g, ' ')
    .trim()
    .split(/(?<=[.!?])\s+/)
    .map(s => s.trim())
    .filter(Boolean);

  if (sentences.length >= targetCount) {
    const groups: string[] = [];
    const step = sentences.length / targetCount;
    for (let i = 0; i < targetCount; i++) {
      const start = Math.floor(i * step);
      const end = i === targetCount - 1 ? sentences.length : Math.floor((i + 1) * step);
      groups.push(sentences.slice(start, Math.max(start + 1, end)).join(' '));
    }
    return groups;
  }

  const words = narration.trim().split(/\s+/).filter(Boolean);
  if (words.length <= 6) {
    return [narration.trim(), narration.trim()];
  }
  const chunks: string[] = [];
  const perChunk = Math.ceil(words.length / targetCount);
  for (let i = 0; i < targetCount; i++) {
    const slice = words.slice(i * perChunk, (i + 1) * perChunk).join(' ').trim();
    if (slice) chunks.push(slice);
  }
  return chunks.length >= 2 ? chunks : [narration.trim(), narration.trim()];
}

function summarizeClauseToOnScreenTag(clause: string, fallback: string): string {
  const cleaned = clause.replace(/[“”"()]/g, '').replace(/\s+/g, ' ').trim();
  const words = cleaned.split(/\s+/).filter(Boolean);
  if (words.length <= 6) return (cleaned || fallback).slice(0, 68);
  return `${words.slice(0, 6).join(' ')}…`.slice(0, 68);
}

function buildCuratedSceneBeats(
  scene: MotionAiScenePlan,
  durationMs: number,
): MotionAiVisualBeat[] {
  if (scene.beats && scene.beats.length >= 2) {
    return scene.beats;
  }
  const beatCount = durationMs >= 11500 ? 4 : durationMs >= 7500 ? 3 : 2;
  const clauses = splitNarrationIntoClauses(scene.narration, beatCount);
  const purposeSequence: MotionAiVisualBeat['purpose'][] = ['establish', 'reveal', 'escalate', 'payoff'];
  const shotSequence: MotionAiVisualBeat['shotType'][] =
    scene.archetype === 'comparison-split'
      ? ['wide', 'split', 'close-up', 'medium']
      : scene.archetype === 'map-corridor'
        ? ['overhead', 'medium', 'close-up', 'wide']
        : ['wide', 'medium', 'close-up', 'insert'];
  const cameraSequence: MotionAiVisualBeat['cameraAction'][] =
    scene.archetype === 'cinematic-finale'
      ? ['push-in', 'pull-out', 'settle', 'pull-out']
      : ['push-in', 'pan-left', 'punch-in', 'settle'];
  const poseSequence: Array<NonNullable<MotionAiVisualBeat['characterPose']>> = [
    scene.characterPose ?? 'present',
    'point',
    'inspect',
    'present',
  ];
  const exprSequence: Array<NonNullable<MotionAiVisualBeat['characterExpression']>> = [
    scene.characterExpression ?? 'curious',
    'neutral',
    'happy',
    'happy',
  ];
  const sfxSequence: Array<NonNullable<MotionAiVisualBeat['sfxCue']>> = [
    'whoosh',
    'chime',
    scene.stampText ? 'stamp-thud' : 'radar-ping',
    'ambient-swell',
  ];

  const totalChars = Math.max(1, clauses.reduce((sum, c) => sum + Math.max(12, c.length), 0));
  let cursorMs = 0;

  return clauses.map((clause, idx) => {
    const weight = Math.max(12, clause.length) / totalChars;
    const isLast = idx === clauses.length - 1;
    const remainingMin = (clauses.length - 1 - idx) * 1600;
    const rawEnd = isLast
      ? durationMs
      : Math.min(durationMs - remainingMin, Math.round((cursorMs + durationMs * weight) / 100) * 100);
    const startOffsetMs = cursorMs;
    const beatDurationMs = Math.max(1200, (isLast ? durationMs : Math.max(startOffsetMs + 1200, rawEnd)) - startOffsetMs);
    cursorMs = startOffsetMs + beatDurationMs;

    const onScreenText =
      idx === 0
        ? scene.title.slice(0, 68)
        : idx === clauses.length - 1 && scene.stampText
          ? scene.stampText.slice(0, 68)
          : summarizeClauseToOnScreenTag(clause, scene.captionText);

    return {
      id: `${scene.id}-b${idx + 1}`,
      startOffsetMs,
      durationMs: beatDurationMs,
      purpose: isLast ? 'payoff' : purposeSequence[idx % purposeSequence.length],
      shotType: shotSequence[idx % shotSequence.length],
      cameraAction: cameraSequence[idx % cameraSequence.length],
      visualEvent: `${scene.visualDirection.slice(0, 190)} — Beat ${idx + 1}/${clauses.length}`,
      subjectFocus: scene.title.slice(0, 100),
      onScreenText,
      captionChunk: clause.slice(0, 108),
      characterPose: poseSequence[idx % poseSequence.length],
      characterExpression: exprSequence[idx % exprSequence.length],
      sfxCue: sfxSequence[idx % sfxSequence.length],
    };
  });
}

function enrichCuratedStory(story: MotionCuratedStory): MotionCuratedStory {
  const dirSpec = CURATED_STORY_CREATIVE_DIRECTION[story.id];
  const enrichedScenes: MotionAiScenePlan[] = story.scenes.map(scene => {
    const sceneDir = dirSpec?.scenes[scene.id];
    const naturalDurationMs = computeNaturalSceneDurationMs(scene.narration, scene.archetype);
    const enriched: MotionAiScenePlan = {
      ...scene,
      durationMs: naturalDurationMs,
      environmentPreset: scene.environmentPreset ?? sceneDir?.environmentPreset ?? dirSpec?.defaultEnvironment ?? 'studio-cyclorama',
      timeOfDay: scene.timeOfDay ?? sceneDir?.timeOfDay ?? dirSpec?.defaultTimeOfDay ?? 'day',
      illustrationPreset: scene.illustrationPreset ?? sceneDir?.illustrationPreset,
      use3DVisual: scene.use3DVisual ?? sceneDir?.use3DVisual,
    };
    enriched.beats = buildCuratedSceneBeats(enriched, naturalDurationMs);
    return enriched;
  });

  return {
    ...story,
    scenes: enrichedScenes,
  };
}

export const MOTION_CURATED_STORIES: MotionCuratedStory[] = RAW_CURATED_STORIES.map(enrichCuratedStory);

export function getCuratedStoryById(storyId: string): MotionCuratedStory | undefined {
  return MOTION_CURATED_STORIES.find(story => story.id === storyId);
}

export function getCuratedStoryDurationSec(story: MotionCuratedStory): number {
  const totalMs = story.scenes.reduce((sum, s) => sum + s.durationMs, 0);
  return Math.max(15, Math.round(totalMs / 1000));
}

export function buildCuratedStoryStoryboard(
  storyId: string,
  styleOverrideId?: string,
  aspectRatio: '9:16' | '16:9' = '9:16',
): MotionAiStoryboard {
  const story = getCuratedStoryById(storyId) ?? MOTION_CURATED_STORIES[0];
  const primaryStyleId = styleOverrideId ?? story.recommendedStyleId;
  const style = getMotionStyleById(primaryStyleId);
  const durationSec = getCuratedStoryDurationSec(story);
  const safeDims = computeSafeExportDimensionsClient({
    aspectRatio,
    durationSec,
    fps: 30,
  });

  return {
    title: story.title,
    hook: story.hook,
    logline: story.visualDirection,
    resolvedStyleName: style.name,
    primaryStyleId: style.id,
    aspectRatio,
    width: safeDims.width,
    height: safeDims.height,
    fps: safeDims.fps,
    language: 'English',
    sourceStoryId: story.id,
    sourceAccuracyNote: story.sourceAccuracyNote,
    productionBible: story.productionBible,
    scenes: story.scenes.map(scene => ({
      ...scene,
      beats: scene.beats ? scene.beats.map(b => ({ ...b })) : undefined,
    })),
    usageEstimate: {
      model: 'native-template-compiler',
      estimatedCalls: 0,
      estimatedTokens: 0,
      costNotice: 'Built-in curated template compiled locally with Motion Studio native primitives ($0 live AI generation cost).',
      exportBudgetRatio: safeDims.budgetUsageRatio,
      exportBudgetNote: safeDims.note,
    },
  };
}

export function buildCuratedStoryVariants(
  storyId: string,
  projectId?: string,
  styleOverrideId?: string,
): { portrait: MotionProject; landscape: MotionProject } {
  const story = getCuratedStoryById(storyId) ?? MOTION_CURATED_STORIES[0];
  const portraitSb = buildCuratedStoryStoryboard(story.id, styleOverrideId, '9:16');
  const landscapeSb = buildCuratedStoryStoryboard(story.id, styleOverrideId, '16:9');

  const portraitCompiled = compileStoryboardToMotionProject(portraitSb, {
    projectId: projectId ? `${projectId}-9x16` : undefined,
    prompt: `${story.title} — ${story.hook}`,
    modelUsed: 'native-curated-story',
  });
  const landscapeCompiled = compileStoryboardToMotionProject(landscapeSb, {
    projectId: projectId ? `${projectId}-16x9` : undefined,
    prompt: `${story.title} — ${story.hook}`,
    modelUsed: 'native-curated-story',
  });

  return {
    portrait: { ...portraitCompiled.project, templateId: story.id },
    landscape: { ...landscapeCompiled.project, templateId: story.id },
  };
}

export function buildCuratedStoryProject(
  storyId: string,
  projectId?: string,
  styleOverrideId?: string,
  aspectRatio: '9:16' | '16:9' = '9:16',
): MotionProject {
  const story = getCuratedStoryById(storyId) ?? MOTION_CURATED_STORIES[0];
  const primarySb = buildCuratedStoryStoryboard(story.id, styleOverrideId, aspectRatio);
  const alternateRatio: '9:16' | '16:9' = aspectRatio === '9:16' ? '16:9' : '9:16';
  const alternateSb = buildCuratedStoryStoryboard(story.id, styleOverrideId, alternateRatio);

  const primaryCompiled = compileStoryboardToMotionProject(primarySb, {
    projectId,
    prompt: `${story.title} — ${story.hook}`,
    modelUsed: 'native-curated-story',
  });
  const alternateCompiled = compileStoryboardToMotionProject(alternateSb, {
    projectId: projectId ? `${projectId}-${alternateRatio.replace(':', 'x')}` : undefined,
    prompt: `${story.title} — ${story.hook}`,
    modelUsed: 'native-curated-story',
  });

  return {
    ...primaryCompiled.project,
    templateId: story.id,
    aspectVariants: {
      [aspectRatio]: {
        width: primaryCompiled.project.width,
        height: primaryCompiled.project.height,
        scenes: structuredClone(primaryCompiled.project.scenes),
      },
      [alternateRatio]: {
        width: alternateCompiled.project.width,
        height: alternateCompiled.project.height,
        scenes: structuredClone(alternateCompiled.project.scenes),
      },
    },
  };
}

export function buildCuratedStoryBrief(
  storyId: string,
  styleOverrideId?: string,
  aspectRatio: '9:16' | '16:9' = '9:16',
): MotionAiBrief {
  const story = getCuratedStoryById(storyId) ?? MOTION_CURATED_STORIES[0];
  return {
    prompt: `${story.title}\n\nHook: ${story.hook}\n\nVisual direction: ${story.visualDirection}\n\nNarration script:\n${story.fullScript}`,
    primaryStyleId: styleOverrideId ?? story.recommendedStyleId,
    durationSec: getCuratedStoryDurationSec(story),
    aspectRatio,
    fps: 30,
    language: 'English',
    narrationTone: story.category === 'careflux' ? 'editorial' : story.category === 'quizare' ? 'technical' : 'documentary',
    sourceStoryId: story.id,
    sourceAccuracyNote: story.sourceAccuracyNote,
  };
}
