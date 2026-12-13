import { ThinkingLevel } from '@google/genai';
import crypto from 'node:crypto';
import { createGeminiClient, DEFAULT_GEMINI_MODEL, type GeminiClientLike } from './gemini';
import {
  computeSafeExportDimensionsClient,
  MotionAiBriefSchema,
  MotionAiStoryboardSchema,
  type MotionAiBrief,
  type MotionAiCapabilities,
  type MotionAiJobSnapshot,
  type MotionAiRevisionRequest,
  type MotionAiRevisionResponse,
  type MotionAiScenePlan,
  type MotionAiStoryboard,
} from '../src/lib/motion/motionAiTypes';
import { sanitizeSvgMarkup } from '../src/lib/motion/motionNativePrimitives';
import { compileStoryboardToMotionProject, validateAndNormalizeMotionProject } from '../src/lib/motion/motionProductionCompiler';
import { MOTION_STYLE_LIBRARY, resolveMotionStyleSpec } from '../src/lib/motion/motionStyles';
import type { MotionProject, MotionScene } from '../src/lib/motion/motionTypes';

/**
 * Configurable server-side Gemini reasoning model for Motion Studio creative direction.
 * Strictly reasoning/orchestration ONLY — NO Veo, NO Gemini video generation, NO external video APIs.
 */
export function getMotionAiModel(): string {
  const configured = process.env.GEMINI_MOTION_MODEL?.trim() || process.env.GEMINI_MODEL?.trim();
  return configured || DEFAULT_GEMINI_MODEL;
}

export function getMotionAiCapabilities(): MotionAiCapabilities {
  const model = getMotionAiModel();
  const available = Boolean(process.env.GEMINI_API_KEY?.trim());
  return {
    available,
    provider: 'google-gemini',
    planningModel: model,
    externalVideoApiUsed: false,
    nativeEngineCapabilities: [
      'multi-plane-parallax',
      'parametric-2d-character-rigs',
      'sanitized-procedural-svg',
      'cutaway-cross-sections',
      'telemetry-gauges-and-calipers',
      'volumetric-light-cones',
      'kinetic-karaoke-and-selection-box-captions',
      'threejs-3d-maps-and-pbr-objects',
      'cinematic-transitions-and-textures',
    ],
    styleCount: MOTION_STYLE_LIBRARY.length,
    curatedStoryCount: 20,
    note: available
      ? `Gemini creative director active (${model}). Videos are produced 100% natively inside Motion Studio with zero external video-generation APIs.`
      : 'Configure GEMINI_API_KEY on the server to enable live Gemini storyboarding and revisions. All 20 curated templates work offline at $0.',
  };
}

const STORYBOARD_CACHE = new Map<string, { storyboard: MotionAiStoryboard; createdAt: number }>();
const STORYBOARD_CACHE_TTL_MS = 1000 * 60 * 30;

function hashBrief(brief: MotionAiBrief): string {
  return crypto
    .createHash('sha256')
    .update(
      JSON.stringify({
        prompt: brief.prompt,
        primaryStyleId: brief.primaryStyleId,
        secondaryStyleId: brief.secondaryStyleId,
        blendWeight: brief.blendWeight,
        customStylePrompt: brief.customStylePrompt,
        durationSec: brief.durationSec,
        aspectRatio: brief.aspectRatio,
        fps: brief.fps,
        language: brief.language,
        narrationTone: brief.narrationTone,
        sourceStoryId: brief.sourceStoryId,
        referenceNotes: brief.referenceNotes,
        hasRefImg: Boolean(brief.referenceImageDataUrl),
      }),
    )
    .digest('hex');
}

function buildStoryboardSystemInstruction(): string {
  return [
    'You are the Creative Director for Motion Studio, a native 2D/2.5D/3D vector & motion-graphics production engine.',
    'You do NOT call external video generators. Instead, you direct Motion Studio native scenes, characters, cutaways, charts, maps, calipers, gauges, volumetric lighting, kinetic captions, and procedural SVG diagrams.',
    'Design visually varied, cinematic, non-slideshow storyboards where EVERY scene advances the story and varies its composition archetype across:',
    'hero-hook, character-explainer, cutaway-cross-section, comparison-split, process-flow, data-telemetry, map-corridor, cinematic-finale.',
    'Never repeat the exact same archetype on consecutive scenes. Use crisp mobile-safe captions (max 14-20 words per scene captionText) paired with richer narration.',
    'DOMAIN GUARDRAILS (strictly obey whenever Careflux, Wellivox, or QUIZARE are mentioned):',
    '- Careflux Consumer is the customer discovery/ordering marketplace; Wellivox is the authoritative Android pharmacy operations system for POS, dispensing, branch inventory, and batch tracking.',
    '- Clinical consultation stories MUST depict a qualified human pharmacist; NEVER depict autonomous AI diagnosis, autonomous prescribing, or unsupported medical/regulatory claims.',
    '- QUIZARE separates Creator from Independent Reviewer and separate platform safety governance, uses timed 5-10 second questions, proportionate FairPlay with ZERO webcam or microphone surveillance, server-authoritative standings, no active real-money payouts, and is NOT a licence, qualification, or accredited CPD.',
    '- Use strictly fictional people, pharmacies, and safe example URLs.',
    'Return ONLY valid JSON matching the requested schema—no markdown fences, no commentary.',
  ].join('\n');
}

function extractInlineImagePart(dataUrl?: string): { inlineData: { mimeType: string; data: string } } | null {
  if (!dataUrl) return null;
  const match = dataUrl.match(/^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/=]+)$/);
  if (!match) return null;
  return {
    inlineData: {
      mimeType: match[1],
      data: match[2],
    },
  };
}

function normalizeStoryboardPayload(raw: Record<string, unknown>, brief: MotionAiBrief, model: string): MotionAiStoryboard {
  const style = resolveMotionStyleSpec({
    primaryStyleId: brief.primaryStyleId,
    secondaryStyleId: brief.secondaryStyleId,
    blendWeight: brief.blendWeight,
    customStylePrompt: brief.customStylePrompt,
    styleIntensity: brief.styleIntensity,
  });
  const safeExport = computeSafeExportDimensionsClient({
    durationSec: brief.durationSec,
    aspectRatio: brief.aspectRatio,
    fps: brief.fps,
  });

  const targetTotalMs = brief.durationSec * 1000;
  const rawScenes = Array.isArray(raw.scenes) ? raw.scenes : [];
  const sceneCount = Math.max(4, Math.min(12, rawScenes.length || Math.round(brief.durationSec / 12)));
  const defaultSceneMs = Math.max(4000, Math.round(targetTotalMs / sceneCount));

  const archetypes: MotionAiScenePlan['archetype'][] = [
    'hero-hook',
    'character-explainer',
    'cutaway-cross-section',
    'process-flow',
    'comparison-split',
    'data-telemetry',
    'map-corridor',
    'cinematic-finale',
  ];

  const scenes: MotionAiScenePlan[] = (rawScenes.length ? rawScenes.slice(0, 12) : Array.from({ length: sceneCount }, () => ({}))).map(
    (entry: unknown, idx: number) => {
      const s = (entry && typeof entry === 'object' ? entry : {}) as Record<string, unknown>;
      const validArchetype = archetypes.includes(s.archetype as MotionAiScenePlan['archetype'])
        ? (s.archetype as MotionAiScenePlan['archetype'])
        : idx === 0
          ? 'hero-hook'
          : idx === sceneCount - 1
            ? 'cinematic-finale'
            : archetypes[(idx % (archetypes.length - 2)) + 1];

      return {
        id: typeof s.id === 'string' && s.id.trim() ? s.id.trim().slice(0, 36) : `beat-${idx + 1}`,
        title: typeof s.title === 'string' && s.title.trim() ? s.title.trim().slice(0, 88) : `Scene ${idx + 1}`,
        kicker: typeof s.kicker === 'string' ? s.kicker.trim().slice(0, 56) : `BEAT ${String(idx + 1).padStart(2, '0')}`,
        durationMs: typeof s.durationMs === 'number' && Number.isFinite(s.durationMs)
          ? Math.max(3500, Math.min(30_000, Math.round(s.durationMs)))
          : defaultSceneMs,
        archetype: validArchetype,
        narration: typeof s.narration === 'string' && s.narration.trim().length >= 4
          ? s.narration.trim().slice(0, 1150)
          : brief.prompt.slice(0, 240),
        captionText: typeof s.captionText === 'string' && s.captionText.trim().length >= 2
          ? s.captionText.trim().slice(0, 220)
          : typeof s.title === 'string'
            ? s.title.trim().slice(0, 140)
            : `Scene ${idx + 1}`,
        visualDirection: typeof s.visualDirection === 'string' && s.visualDirection.trim().length >= 4
          ? s.visualDirection.trim().slice(0, 780)
          : `Compose scene ${idx + 1} in ${style.name} visual grammar with clear focal hierarchy.`,
        animationDirection: typeof s.animationDirection === 'string' ? s.animationDirection.trim().slice(0, 280) : undefined,
        cameraMove:
          s.cameraMove === 'camera-push-in' ||
          s.cameraMove === 'camera-pan' ||
          s.cameraMove === 'camera-pull-out' ||
          s.cameraMove === 'camera-orbit'
            ? s.cameraMove
            : style.cameraLanguage.defaultPreset,
        transition:
          typeof s.transition === 'string' &&
          ['none', 'fade', 'wipe-left', 'slide-up', 'zoom-cut', 'page-turn', 'flash-flare', 'iris-wipe', 'whip-pan', 'grid-zoom', 'match-dissolve'].includes(s.transition)
            ? (s.transition as MotionAiScenePlan['transition'])
            : idx === 0
              ? 'none'
              : style.transitions[idx % style.transitions.length] || 'fade',
        requiredAssets: Array.isArray(s.requiredAssets)
          ? s.requiredAssets.filter((x): x is string => typeof x === 'string').slice(0, 6).map(x => x.slice(0, 76))
          : [],
        characterId: typeof s.characterId === 'string' ? s.characterId.slice(0, 36) : undefined,
        characterPose:
          typeof s.characterPose === 'string' && ['idle', 'walk', 'point', 'present', 'inspect', 'alert'].includes(s.characterPose)
            ? (s.characterPose as MotionAiScenePlan['characterPose'])
            : undefined,
        characterExpression:
          typeof s.characterExpression === 'string' && ['neutral', 'curious', 'happy', 'concerned', 'surprised'].includes(s.characterExpression)
            ? (s.characterExpression as MotionAiScenePlan['characterExpression'])
            : undefined,
        cutawayStrata: Array.isArray(s.cutawayStrata) ? (s.cutawayStrata as MotionAiScenePlan['cutawayStrata'])?.slice(0, 5) : undefined,
        fluidLevel: typeof s.fluidLevel === 'number' ? Math.max(0, Math.min(1, s.fluidLevel)) : undefined,
        metricLabel: typeof s.metricLabel === 'string' ? s.metricLabel.slice(0, 56) : undefined,
        metricFrom: typeof s.metricFrom === 'number' ? s.metricFrom : undefined,
        metricTo: typeof s.metricTo === 'number' ? s.metricTo : undefined,
        metricUnit: typeof s.metricUnit === 'string' ? s.metricUnit.slice(0, 20) : undefined,
        caliperMeasurement: typeof s.caliperMeasurement === 'string' ? s.caliperMeasurement.slice(0, 30) : undefined,
        caliperLabel: typeof s.caliperLabel === 'string' ? s.caliperLabel.slice(0, 44) : undefined,
        comparisonCards: Array.isArray(s.comparisonCards) ? (s.comparisonCards as MotionAiScenePlan['comparisonCards'])?.slice(0, 4) : undefined,
        chartData: Array.isArray(s.chartData) ? (s.chartData as MotionAiScenePlan['chartData'])?.slice(0, 6) : undefined,
        checklistItems: Array.isArray(s.checklistItems) ? (s.checklistItems as MotionAiScenePlan['checklistItems'])?.slice(0, 5) : undefined,
        stampText: typeof s.stampText === 'string' ? s.stampText.slice(0, 34) : undefined,
        useLightCone:
          typeof s.useLightCone === 'string' && ['none', 'flashlight', 'vertical-shaft', 'radial-glow'].includes(s.useLightCone)
            ? (s.useLightCone as MotionAiScenePlan['useLightCone'])
            : undefined,
        customSvgMarkup: typeof s.customSvgMarkup === 'string' ? sanitizeSvgMarkup(s.customSvgMarkup) || undefined : undefined,
      };
    },
  );

  // Normalize total duration close to requested durationSec
  const currentSum = scenes.reduce((acc, s) => acc + s.durationMs, 0);
  if (currentSum > 0 && Math.abs(currentSum - targetTotalMs) > targetTotalMs * 0.25) {
    const scale = targetTotalMs / currentSum;
    for (const s of scenes) {
      s.durationMs = Math.max(3500, Math.min(30_000, Math.round((s.durationMs * scale) / 250) * 250));
    }
  }

  const rawBible = (raw.productionBible && typeof raw.productionBible === 'object' ? raw.productionBible : {}) as Record<string, unknown>;
  const rawChars = Array.isArray(rawBible.characters) ? rawBible.characters : [];
  const characters = rawChars.length
    ? rawChars.slice(0, 4).map((c: unknown, i: number) => {
        const ch = (c && typeof c === 'object' ? c : {}) as Record<string, unknown>;
        return {
          id: typeof ch.id === 'string' && ch.id.trim() ? ch.id.trim().slice(0, 36) : `char-${i + 1}`,
          name: typeof ch.name === 'string' && ch.name.trim() ? ch.name.trim().slice(0, 54) : `Guide ${i + 1}`,
          role: typeof ch.role === 'string' && ch.role.trim() ? ch.role.trim().slice(0, 74) : 'Host',
          style:
            typeof ch.style === 'string' &&
            ['playful-cartoon', 'minimal-editorial', 'documentary-silhouette', 'presenter-avatar'].includes(ch.style)
              ? (ch.style as MotionAiStoryboard['productionBible']['characters'][number]['style'])
              : style.characterStyle,
          primaryColor: typeof ch.primaryColor === 'string' ? ch.primaryColor.slice(0, 28) : style.palette.accentSecondary,
          secondaryColor: typeof ch.secondaryColor === 'string' ? ch.secondaryColor.slice(0, 28) : style.palette.surfaceAlt,
          accentColor: typeof ch.accentColor === 'string' ? ch.accentColor.slice(0, 28) : style.palette.accent,
          prop:
            typeof ch.prop === 'string' && ['none', 'clipboard', 'flashlight', 'phone', 'magnifier', 'parcel', 'stethoscope'].includes(ch.prop)
              ? (ch.prop as MotionAiStoryboard['productionBible']['characters'][number]['prop'])
              : 'clipboard',
        };
      })
    : [
        {
          id: 'char-1',
          name: 'Narrator Guide',
          role: 'Presenter',
          style: style.characterStyle,
          primaryColor: style.palette.accentSecondary,
          secondaryColor: style.palette.surfaceAlt,
          accentColor: style.palette.accent,
          prop: 'clipboard' as const,
        },
      ];

  const candidate: MotionAiStoryboard = {
    title: typeof raw.title === 'string' && raw.title.trim().length >= 2 ? raw.title.trim().slice(0, 108) : brief.prompt.slice(0, 72),
    hook: typeof raw.hook === 'string' && raw.hook.trim().length >= 4 ? raw.hook.trim().slice(0, 230) : brief.prompt.slice(0, 160),
    logline: typeof raw.logline === 'string' ? raw.logline.trim().slice(0, 380) : undefined,
    resolvedStyleName: style.name,
    primaryStyleId: brief.primaryStyleId,
    secondaryStyleId: brief.secondaryStyleId,
    blendWeight: brief.blendWeight,
    customStylePrompt: brief.customStylePrompt,
    aspectRatio: brief.aspectRatio,
    width: safeExport.width,
    height: safeExport.height,
    fps: safeExport.fps,
    language: brief.language,
    sourceStoryId: brief.sourceStoryId,
    sourceAccuracyNote: brief.sourceAccuracyNote,
    productionBible: {
      palette: Array.isArray(rawBible.palette) && rawBible.palette.length >= 2
        ? (rawBible.palette as unknown[]).filter((x): x is string => typeof x === 'string').slice(0, 6)
        : [style.palette.bgPrimary, style.palette.accent, style.palette.accentSecondary, style.palette.textPrimary],
      lighting: typeof rawBible.lighting === 'string' ? rawBible.lighting.slice(0, 220) : `${style.colorGrade} lighting with controlled focal contrast`,
      cameraMotif: typeof rawBible.cameraMotif === 'string' ? rawBible.cameraMotif.slice(0, 220) : `${style.cameraLanguage.defaultPreset} with multi-plane parallax`,
      soundDesign: typeof rawBible.soundDesign === 'string' ? rawBible.soundDesign.slice(0, 220) : style.soundDesignCue,
      characters,
    },
    scenes,
    usageEstimate: {
      model,
      estimatedCalls: 1 + Math.min(4, Math.ceil(scenes.length / 2)),
      estimatedTokens: 3200 + scenes.length * 650,
      costNotice: `Uses standard Gemini reasoning tokens (${model}) only. Zero external AI video-generation API fees.`,
      exportBudgetRatio: safeExport.budgetUsageRatio,
      exportBudgetNote: safeExport.note,
    },
  };

  return MotionAiStoryboardSchema.parse(candidate);
}

/**
 * Step 1: Gemini Creative Director generates a structured, editable storyboard & production bible.
 */
export async function generateMotionStoryboardWithGemini(
  briefInput: MotionAiBrief,
  options: { client?: GeminiClientLike; model?: string; bypassCache?: boolean } = {},
): Promise<{ storyboard: MotionAiStoryboard; cached: boolean }> {
  const brief = MotionAiBriefSchema.parse(briefInput);
  const cacheKey = hashBrief(brief);
  const existing = STORYBOARD_CACHE.get(cacheKey);
  if (!options.bypassCache && existing && Date.now() - existing.createdAt < STORYBOARD_CACHE_TTL_MS) {
    return { storyboard: existing.storyboard, cached: true };
  }

  const client = options.client ?? createGeminiClient();
  const model = options.model ?? getMotionAiModel();
  const style = resolveMotionStyleSpec({
    primaryStyleId: brief.primaryStyleId,
    secondaryStyleId: brief.secondaryStyleId,
    blendWeight: brief.blendWeight,
    customStylePrompt: brief.customStylePrompt,
    styleIntensity: brief.styleIntensity,
  });

  const sceneTarget = Math.max(5, Math.min(10, Math.round(brief.durationSec / 13)));
  const userPrompt = [
    `USER VIDEO BRIEF:\n${brief.prompt}`,
    `TARGET PRODUCTION PARAMETERS:`,
    `- Target Duration: ${brief.durationSec} seconds across ${sceneTarget} purposeful scenes`,
    `- Aspect Ratio: ${brief.aspectRatio} | Language: ${brief.language} | Tone: ${brief.narrationTone}`,
    `- Visual Style Direction: ${style.name} (${style.summary})`,
    brief.customStylePrompt ? `- Custom Style Instructions: ${brief.customStylePrompt}` : '',
    brief.referenceNotes ? `- User Reference Notes: ${brief.referenceNotes}` : '',
    brief.sourceAccuracyNote ? `- Mandatory Factual / Domain Accuracy Constraints: ${brief.sourceAccuracyNote}` : '',
    `RETURN ONLY JSON with exact top-level keys: title, hook, logline, productionBible { palette, lighting, cameraMotif, soundDesign, characters[] }, scenes[] (each scene having id, title, kicker, durationMs, archetype, narration, captionText, visualDirection, animationDirection, cameraMove, transition, requiredAssets[], characterId?, characterPose?, characterExpression?, cutawayStrata?, fluidLevel?, metricLabel?, metricFrom?, metricTo?, metricUnit?, caliperMeasurement?, caliperLabel?, comparisonCards?, chartData?, checklistItems?, stampText?, useLightCone?).`,
  ]
    .filter(Boolean)
    .join('\n\n');

  const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [{ text: userPrompt }];
  const imagePart = extractInlineImagePart(brief.referenceImageDataUrl);
  if (imagePart) {
    parts.push({ text: 'Analyze the visual grammar (palette, lighting, framing, typography mood) of this attached reference image without copying it literally:' });
    parts.push(imagePart);
  }

  const supportsThinking = model.startsWith('gemini-3') || model.startsWith('gemini-4');
  const response = await client.models.generateContent({
    model,
    contents: [{ role: 'user', parts }],
    config: {
      systemInstruction: buildStoryboardSystemInstruction(),
      responseMimeType: 'application/json',
      ...(supportsThinking ? { thinkingConfig: { thinkingLevel: ThinkingLevel.MEDIUM } } : {}),
    },
  });

  const rawText = response.text?.trim();
  if (!rawText || rawText.length > 260_000) {
    throw new Error('EMPTY_OR_OVERSIZED_AI_RESPONSE');
  }
  let parsedJson: Record<string, unknown>;
  try {
    parsedJson = JSON.parse(rawText) as Record<string, unknown>;
  } catch {
    throw new Error('INVALID_AI_JSON');
  }

  const storyboard = normalizeStoryboardPayload(parsedJson, brief, model);
  STORYBOARD_CACHE.set(cacheKey, { storyboard, createdAt: Date.now() });
  if (STORYBOARD_CACHE.size > 60) {
    const oldest = STORYBOARD_CACHE.keys().next().value;
    if (oldest) STORYBOARD_CACHE.delete(oldest);
  }

  return { storyboard, cached: false };
}

/**
 * Step 2: Optional per-scene Gemini procedural SVG enrichment for bespoke diagrams & illustrations.
 * Runs safely with allowlist sanitization and falls back gracefully if any scene SVG fails.
 */
async function generateSceneProceduralSvg(
  scene: MotionAiScenePlan,
  storyboard: MotionAiStoryboard,
  options: { client: GeminiClientLike; model: string },
): Promise<string | undefined> {
  if (scene.customSvgMarkup) {
    return sanitizeSvgMarkup(scene.customSvgMarkup) || undefined;
  }
  // Only craft bespoke SVGs for hero/character/process scenes where custom iconography adds major visual richness
  if (scene.archetype === 'map-corridor' || scene.archetype === 'data-telemetry') {
    return undefined;
  }
  const palette = storyboard.productionBible.palette.join(', ');
  const prompt = [
    `Generate a clean, bold, high-contrast minimalist SVG vector illustration (viewBox="0 0 400 320") for a Motion Studio video scene.`,
    `Scene Title: ${scene.title}`,
    `Visual Direction: ${scene.visualDirection}`,
    `Style: ${storyboard.resolvedStyleName} | Palette: ${palette}`,
    `Rules: Use ONLY clean SVG shapes (<rect>, <circle>, <ellipse>, <path>, <polygon>, <line>, <g>, <text>, <defs>, <linearGradient>). NO <script>, NO <style>, NO external images, NO <foreignObject>. Keep SVG under 3500 characters. Return ONLY JSON: {"svg":"<svg ...>...</svg>"}.`,
  ].join('\n');

  const supportsThinking = options.model.startsWith('gemini-3') || options.model.startsWith('gemini-4');
  const response = await options.client.models.generateContent({
    model: options.model,
    contents: [{ role: 'user', parts: [{ text: prompt }] }],
    config: {
      responseMimeType: 'application/json',
      ...(supportsThinking ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } } : {}),
    },
  });

  const text = response.text?.trim();
  if (!text) return undefined;
  try {
    const parsed = JSON.parse(text) as { svg?: string };
    const clean = typeof parsed.svg === 'string' ? sanitizeSvgMarkup(parsed.svg) : '';
    return clean || undefined;
  } catch {
    return undefined;
  }
}

/**
 * Step 3: Scoped Natural-Language Revision (Entire Project, Active Scene, or Selected Layers).
 * Preserves unrelated user modifications and returns a validated updated MotionProject.
 */
export async function reviseMotionProjectWithGemini(
  request: MotionAiRevisionRequest,
  options: { client?: GeminiClientLike; model?: string } = {},
): Promise<MotionAiRevisionResponse> {
  const client = options.client ?? createGeminiClient();
  const model = options.model ?? getMotionAiModel();
  const project = request.project;
  const targetScenes: MotionScene[] =
    request.scope === 'project'
      ? project.scenes
      : project.scenes.filter(s => s.id === request.activeSceneId);

  if (!targetScenes.length) {
    throw new Error('TARGET_SCENE_NOT_FOUND');
  }

  const compactContext = targetScenes.map(scene => ({
    id: scene.id,
    name: scene.name,
    durationMs: scene.durationMs,
    background: scene.background,
    effects: scene.effects,
    transition: scene.transition,
    layers: scene.layers
      .filter(l => request.scope !== 'layers' || !request.selectedLayerIds?.length || request.selectedLayerIds.includes(l.id))
      .map(l => ({
        id: l.id,
        name: l.name,
        kind: l.kind,
        color: l.color,
        backgroundColor: l.backgroundColor,
        text: l.textConfig?.content,
        fontSize: l.textConfig?.fontSize,
        revealMode: l.textConfig?.revealMode,
        characterPose: l.characterConfig?.pose,
        characterExpression: l.characterConfig?.expression,
        stampText: l.stampConfig?.text,
      })),
  }));

  const revisionPrompt = [
    `Apply the user's natural-language revision instruction to this Motion Studio project.`,
    `Scope: ${request.scope}`,
    `User Instruction: ${request.instruction}`,
    `Available Style IDs if the user asks to change style: ${MOTION_STYLE_LIBRARY.map(s => s.id).join(', ')}`,
    `Target Scenes Context (JSON):\n${JSON.stringify(compactContext)}`,
    `Return ONLY JSON with this exact patch schema:`,
    `{"summary":"short human summary","applyStyleId":"optional style id","scenePatches":[{"sceneId":"...","name?":"...","durationMs?":12000,"transition?":"fade","backgroundKind?":"...","backgroundColor?":"#...","secondaryColor?":"#...","colorGrade?":"...","vignette?":0.3,"letterbox?":false,"textureOverlay?":"none","layerPatches":[{"layerId":"...","color?":"#...","backgroundColor?":"#...","textContent?":"...","fontSize?":42,"revealMode?":"karaoke","characterPose?":"point","characterExpression?":"happy","stampText?":"...","opacity?":1,"visible?":true}]}]}`,
    `Modify ONLY what the user asked for. Do not delete unrelated layers.`,
  ].join('\n\n');

  const supportsThinking = model.startsWith('gemini-3') || model.startsWith('gemini-4');
  const response = await client.models.generateContent({
    model,
    contents: [{ role: 'user', parts: [{ text: revisionPrompt }] }],
    config: {
      responseMimeType: 'application/json',
      ...(supportsThinking ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } } : {}),
    },
  });

  const text = response.text?.trim();
  if (!text || text.length > 180_000) {
    throw new Error('EMPTY_OR_OVERSIZED_AI_RESPONSE');
  }

  let patch: {
    summary?: string;
    applyStyleId?: string;
    scenePatches?: Array<{
      sceneId: string;
      name?: string;
      durationMs?: number;
      transition?: MotionScene['transition'];
      backgroundKind?: MotionScene['background']['kind'];
      backgroundColor?: string;
      secondaryColor?: string;
      colorGrade?: NonNullable<MotionScene['effects']>['colorGrade'];
      vignette?: number;
      letterbox?: boolean;
      textureOverlay?: NonNullable<MotionScene['effects']>['textureOverlay'];
      layerPatches?: Array<{
        layerId: string;
        color?: string;
        backgroundColor?: string;
        textContent?: string;
        fontSize?: number;
        revealMode?: NonNullable<MotionScene['layers'][number]['textConfig']>['revealMode'];
        characterPose?: NonNullable<MotionScene['layers'][number]['characterConfig']>['pose'];
        characterExpression?: NonNullable<MotionScene['layers'][number]['characterConfig']>['expression'];
        stampText?: string;
        opacity?: number;
        visible?: boolean;
      }>;
    }>;
  };

  try {
    patch = JSON.parse(text);
  } catch {
    throw new Error('INVALID_AI_JSON');
  }

  const styleOverride = patch.applyStyleId
    ? resolveMotionStyleSpec({ primaryStyleId: patch.applyStyleId })
    : null;
  const patchByScene = new Map((patch.scenePatches ?? []).map(p => [p.sceneId, p]));

  let changedScenes = 0;
  let preservedLayers = 0;

  const updatedScenes = project.scenes.map((scene, idx) => {
    const inScope = request.scope === 'project' || scene.id === request.activeSceneId;
    if (!inScope) {
      preservedLayers += scene.layers.length;
      return scene;
    }

    const sp = patchByScene.get(scene.id);
    if (!sp && !styleOverride) {
      preservedLayers += scene.layers.length;
      return scene;
    }

    changedScenes += 1;
    const layerPatchMap = new Map((sp?.layerPatches ?? []).map(lp => [lp.layerId, lp]));
    const updatedLayers = scene.layers.map(layer => {
      const lp = layerPatchMap.get(layer.id);
      const canTouch =
        request.scope !== 'layers' ||
        !request.selectedLayerIds?.length ||
        request.selectedLayerIds.includes(layer.id);

      if (!lp && !styleOverride) {
        preservedLayers += 1;
        return layer;
      }
      if (!canTouch) {
        preservedLayers += 1;
        return layer;
      }

      const next = { ...layer };
      if (styleOverride && next.kind === 'text' && next.textConfig) {
        next.color = styleOverride.palette.textPrimary;
        next.textConfig = {
          ...next.textConfig,
          activeWordColor: styleOverride.activeWordColor,
          activeBoxColor: styleOverride.activeBoxColor,
          revealMode: next.name.toLowerCase().includes('caption') ? styleOverride.captionMode : next.textConfig.revealMode,
        };
      }
      if (styleOverride && next.kind === 'character' && next.characterConfig) {
        next.characterConfig = {
          ...next.characterConfig,
          style: styleOverride.characterStyle,
          cutoutBorder: styleOverride.cutoutBorders,
        };
      }
      if (lp) {
        if (lp.color) next.color = lp.color;
        if (lp.backgroundColor) next.backgroundColor = lp.backgroundColor;
        if (typeof lp.opacity === 'number') next.opacity = Math.max(0, Math.min(1, lp.opacity));
        if (typeof lp.visible === 'boolean') next.visible = lp.visible;
        if (next.textConfig) {
          next.textConfig = {
            ...next.textConfig,
            ...(lp.textContent !== undefined ? { content: lp.textContent } : {}),
            ...(typeof lp.fontSize === 'number' ? { fontSize: Math.max(12, Math.min(140, lp.fontSize)) } : {}),
            ...(lp.revealMode ? { revealMode: lp.revealMode } : {}),
          };
        }
        if (next.characterConfig) {
          next.characterConfig = {
            ...next.characterConfig,
            ...(lp.characterPose ? { pose: lp.characterPose } : {}),
            ...(lp.characterExpression ? { expression: lp.characterExpression } : {}),
          };
        }
        if (next.stampConfig && lp.stampText) {
          next.stampConfig = { ...next.stampConfig, text: lp.stampText };
        }
      }
      return next;
    });

    return {
      ...scene,
      name: sp?.name ? sp.name.slice(0, 110) : scene.name,
      durationMs: typeof sp?.durationMs === 'number' ? Math.max(2000, Math.min(60_000, Math.round(sp.durationMs))) : scene.durationMs,
      transition: sp?.transition ?? (styleOverride && idx > 0 ? styleOverride.transitions[idx % styleOverride.transitions.length] : scene.transition),
      background: {
        ...scene.background,
        kind: sp?.backgroundKind ?? styleOverride?.backgroundKind ?? scene.background.kind,
        color: sp?.backgroundColor ?? styleOverride?.palette.bgPrimary ?? scene.background.color,
        secondaryColor: sp?.secondaryColor ?? styleOverride?.palette.bgSecondary ?? scene.background.secondaryColor,
        grain: styleOverride ? styleOverride.grain : scene.background.grain,
      },
      effects: {
        ...scene.effects,
        colorGrade: sp?.colorGrade ?? styleOverride?.colorGrade ?? scene.effects?.colorGrade,
        vignette: typeof sp?.vignette === 'number' ? sp.vignette : styleOverride?.vignette ?? scene.effects?.vignette,
        letterbox: typeof sp?.letterbox === 'boolean' ? sp.letterbox : styleOverride?.letterbox ?? scene.effects?.letterbox,
        textureOverlay: sp?.textureOverlay ?? styleOverride?.textureOverlay ?? scene.effects?.textureOverlay,
      },
      layers: updatedLayers,
    };
  });

  const now = new Date().toISOString();
  const summary = patch.summary?.trim() || `Applied AI revision across ${changedScenes} scene${changedScenes === 1 ? '' : 's'}.`;
  const nextProject: MotionProject = {
    ...project,
    updatedAt: now,
    revision: project.revision + 1,
    scenes: updatedScenes,
    aiMeta: {
      ...project.aiMeta,
      ...(styleOverride ? { primaryStyleId: styleOverride.id, styleName: styleOverride.name } : {}),
      revisionHistory: [
        ...(project.aiMeta?.revisionHistory ?? []).slice(-19),
        {
          at: now,
          scope: request.scope,
          instruction: request.instruction.slice(0, 900),
          summary: summary.slice(0, 380),
        },
      ],
    },
  };

  const validated = validateAndNormalizeMotionProject(nextProject);
  return {
    project: validated.project,
    summary,
    changedScenes,
    preservedLayers,
    warnings: validated.warnings,
  };
}

/**
 * Asynchronous Background Production Job Manager:
 * supports progress reporting, cancellation, retry, per-scene SVG enrichment, and safe cleanup.
 */
interface InternalAiJob {
  userId: string;
  snapshot: MotionAiJobSnapshot;
  brief: MotionAiBrief;
  cancelled: boolean;
}

class MotionAiJobManager {
  private jobs = new Map<string, InternalAiJob>();

  createJob(
    userId: string,
    brief: MotionAiBrief,
    preapprovedStoryboard?: MotionAiStoryboard,
    options: { enrichSvgWithGemini?: boolean; client?: GeminiClientLike; model?: string } = {},
  ): MotionAiJobSnapshot {
    const id = `aijob-${Date.now()}-${crypto.randomBytes(4).toString('hex')}`;
    const now = new Date().toISOString();
    const snapshot: MotionAiJobSnapshot = {
      id,
      status: 'queued',
      progress: 5,
      stepLabel: preapprovedStoryboard ? 'Queued native scene production…' : 'Queued Gemini creative direction…',
      completedScenes: 0,
      totalScenes: preapprovedStoryboard?.scenes.length ?? 0,
      failedSceneIndices: [],
      warnings: [],
      storyboard: preapprovedStoryboard,
      createdAt: now,
      updatedAt: now,
    };
    const internal: InternalAiJob = { userId, snapshot, brief, cancelled: false };
    this.jobs.set(id, internal);
    this.pruneOldJobs();

    void this.runJob(internal, options);
    return { ...snapshot };
  }

  getJob(userId: string, jobId: string): MotionAiJobSnapshot | null {
    const item = this.jobs.get(jobId);
    if (!item || item.userId !== userId) return null;
    return { ...item.snapshot };
  }

  cancelJob(userId: string, jobId: string): MotionAiJobSnapshot | null {
    const item = this.jobs.get(jobId);
    if (!item || item.userId !== userId) return null;
    item.cancelled = true;
    if (!['completed', 'failed', 'cancelled'].includes(item.snapshot.status)) {
      item.snapshot.status = 'cancelled';
      item.snapshot.stepLabel = 'Cancelled by user';
      item.snapshot.updatedAt = new Date().toISOString();
    }
    return { ...item.snapshot };
  }

  async retryScene(userId: string, jobId: string, sceneIndex: number): Promise<MotionAiJobSnapshot | null> {
    const item = this.jobs.get(jobId);
    if (!item || item.userId !== userId || !item.snapshot.storyboard) return null;
    const sb = item.snapshot.storyboard;
    if (sceneIndex < 0 || sceneIndex >= sb.scenes.length) return null;

    try {
      const client = createGeminiClient();
      const model = getMotionAiModel();
      const svg = await generateSceneProceduralSvg(sb.scenes[sceneIndex], sb, { client, model });
      if (svg) sb.scenes[sceneIndex].customSvgMarkup = svg;
      item.snapshot.failedSceneIndices = item.snapshot.failedSceneIndices.filter(i => i !== sceneIndex);
      const compiled = compileStoryboardToMotionProject(sb, {
        prompt: item.brief.prompt,
        modelUsed: model,
        styleIntensity: item.brief.styleIntensity,
      });
      item.snapshot.project = compiled.project;
      item.snapshot.warnings = compiled.warnings;
      item.snapshot.status = 'completed';
      item.snapshot.progress = 100;
      item.snapshot.stepLabel = `Retried scene ${sceneIndex + 1} successfully`;
      item.snapshot.updatedAt = new Date().toISOString();
    } catch (err) {
      item.snapshot.warnings.push(`Retry for scene ${sceneIndex + 1} fell back to native vector composition.`);
      item.snapshot.updatedAt = new Date().toISOString();
      console.warn('Motion AI retryScene error:', err instanceof Error ? err.message : err);
    }
    return { ...item.snapshot };
  }

  private async runJob(
    item: InternalAiJob,
    options: { enrichSvgWithGemini?: boolean; client?: GeminiClientLike; model?: string },
  ): Promise<void> {
    const touch = (patch: Partial<MotionAiJobSnapshot>) => {
      item.snapshot = { ...item.snapshot, ...patch, updatedAt: new Date().toISOString() };
    };

    try {
      const model = options.model ?? getMotionAiModel();
      const client = options.client ?? createGeminiClient();
      let storyboard = item.snapshot.storyboard;

      if (!storyboard) {
        touch({ status: 'planning', progress: 15, stepLabel: 'Gemini Creative Director is drafting storyboard & production bible…' });
        const planned = await generateMotionStoryboardWithGemini(item.brief, { client, model });
        if (item.cancelled) return;
        storyboard = planned.storyboard;
        touch({
          storyboard,
          totalScenes: storyboard.scenes.length,
          progress: 38,
          stepLabel: `Storyboard ready (${storyboard.scenes.length} scenes). Generating native visuals…`,
        });
      }

      touch({
        status: 'generating-scenes',
        totalScenes: storyboard.scenes.length,
        progress: 45,
        stepLabel: 'Generating bespoke procedural SVG diagrams & native scene direction…',
      });

      const enrichSvgs = options.enrichSvgWithGemini !== false;
      const clonedScenes = storyboard.scenes.map(s => ({ ...s }));
      const failedIndices: number[] = [];

      // Bounded concurrency (2 scenes at a time) with graceful fallback & cancellation check
      const concurrency = 2;
      for (let i = 0; i < clonedScenes.length; i += concurrency) {
        if (item.cancelled) return;
        const batch = clonedScenes.slice(i, i + concurrency);
        await Promise.all(
          batch.map(async (scene, offset) => {
            const idx = i + offset;
            if (!enrichSvgs) return;
            try {
              const svg = await generateSceneProceduralSvg(scene, storyboard!, { client, model });
              if (svg) clonedScenes[idx].customSvgMarkup = svg;
            } catch {
              failedIndices.push(idx);
            }
          }),
        );
        const done = Math.min(clonedScenes.length, i + batch.length);
        touch({
          completedScenes: done,
          failedSceneIndices: failedIndices,
          progress: 45 + Math.round((done / Math.max(1, clonedScenes.length)) * 35),
          stepLabel: `Prepared scene ${done} of ${clonedScenes.length}…`,
        });
      }

      if (item.cancelled) return;
      const enrichedStoryboard: MotionAiStoryboard = { ...storyboard, scenes: clonedScenes };
      touch({
        status: 'compiling',
        storyboard: enrichedStoryboard,
        progress: 86,
        stepLabel: 'Compiling native Motion Studio scenes, keyframes, parallax & camera tracks…',
      });

      const compiled = compileStoryboardToMotionProject(enrichedStoryboard, {
        prompt: item.brief.prompt,
        modelUsed: model,
        styleIntensity: item.brief.styleIntensity,
      });

      if (item.cancelled) return;
      touch({
        status: 'completed',
        progress: 100,
        stepLabel: 'Production ready inside Motion Studio',
        project: compiled.project,
        warnings: [
          ...compiled.warnings,
          ...(failedIndices.length
            ? [`${failedIndices.length} scene SVG enrichment(s) used native parametric fallback visuals.`]
            : []),
        ],
      });
    } catch (error) {
      if (item.cancelled) return;
      touch({
        status: 'failed',
        stepLabel: 'AI production failed',
        error: error instanceof Error ? error.message : 'Unable to complete AI production.',
      });
    }
  }

  private pruneOldJobs(): void {
    const cutoff = Date.now() - 1000 * 60 * 60;
    for (const [key, job] of this.jobs.entries()) {
      if (new Date(job.snapshot.updatedAt).getTime() < cutoff) {
        this.jobs.delete(key);
      }
    }
  }
}

export const motionAiJobManager = new MotionAiJobManager();
