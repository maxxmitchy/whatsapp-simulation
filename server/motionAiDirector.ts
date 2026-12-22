import { ThinkingLevel } from '@google/genai';
import crypto from 'node:crypto';
import {
  buildGeminiModelFallbackChain,
  createGeminiClient,
  withGeminiModelFallback,
  type GeminiClientLike,
} from './gemini';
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
import { MotionThreeAnimationBehaviorSchema, type MotionProject, type MotionScene } from '../src/lib/motion/motionTypes';
import { MOTION_2D_ASSET_REGISTRY, MOTION_3D_ASSET_REGISTRY } from '../src/lib/motion/assetRegistry';
import { resolveSemanticMotionAsset } from '../src/lib/motion/assetResolver';
import { scoreMotionStoryboardDiversity, varyRepeatedCameraMoves } from '../src/lib/motion/motionDiversityScorer';
import { claimDurableMotionAiJob, createDurableMotionAiJob, getDurableMotionAiJob, listRecoverableDurableMotionAiJobs, releaseDurableMotionAiJobLease, requestCancelDurableMotionAiJob, updateDurableMotionAiJob, type StoredMotionAiJob } from './motionAiJobStore';
import { synthesizeProjectVoiceoverAndScore } from './motionVoiceoverEngine';

/**
 * Default free-tier compatible Gemini 4 Flash model for Motion Studio creative direction.
 * Strictly reasoning/orchestration ONLY — NO Veo, NO Gemini video generation, NO external video APIs.
 */
export const DEFAULT_MOTION_AI_MODEL = 'gemini-helium';

export function getMotionAiModel(): string {
  const configured = process.env.GEMINI_MOTION_MODEL?.trim() || process.env.GEMINI_MODEL?.trim();
  return configured || DEFAULT_MOTION_AI_MODEL;
}

function stripJsonCodeFences(raw: string): string {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  return fenced ? fenced[1].trim() : trimmed;
}

async function callMotionGeminiJson(options: {
  client: GeminiClientLike;
  primaryModel: string;
  parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }>;
  systemInstruction?: string;
  thinkingLevel: 'low' | 'medium';
  retryBaseDelayMs?: number;
}): Promise<{ text: string; modelUsed: string }> {
  const modelChain = buildGeminiModelFallbackChain(options.primaryModel);
  const { result: text, modelUsed } = await withGeminiModelFallback(
    modelChain,
    async (model) => {
      const supportsThinkingLevel =
        model === 'gemini-helium' || model.startsWith('gemini-4');

      // Prefer the modern Interactions API on live GoogleGenAI SDK clients
      if (typeof options.client.interactions?.create === 'function') {
        const input =
          options.parts.length === 1 && 'text' in options.parts[0]
            ? options.parts[0].text
            : options.parts.map(part =>
                'text' in part
                  ? { type: 'text' as const, text: part.text }
                  : {
                      type: 'image' as const,
                      mime_type: part.inlineData.mimeType,
                      data: part.inlineData.data,
                    },
              );
        const interaction = await options.client.interactions.create({
          model,
          input,
          store: false,
          ...(options.systemInstruction ? { system_instruction: options.systemInstruction } : {}),
          response_format: {
            type: 'text',
            mime_type: 'application/json',
          },
          ...(supportsThinkingLevel
            ? { generation_config: { thinking_level: options.thinkingLevel } }
            : {}),
        });
        return stripJsonCodeFences(interaction.output_text ?? '');
      }

      // Compatibility path for unit tests providing a lightweight models.generateContent mock
      const response = await options.client.models.generateContent({
        model,
        contents: [{ role: 'user', parts: options.parts }],
        config: {
          ...(options.systemInstruction ? { systemInstruction: options.systemInstruction } : {}),
          responseMimeType: 'application/json',
          ...(supportsThinkingLevel
            ? {
                thinkingConfig: {
                  thinkingLevel: options.thinkingLevel === 'medium' ? ThinkingLevel.MEDIUM : ThinkingLevel.LOW,
                },
              }
            : {}),
        },
      });
      return stripJsonCodeFences(response.text ?? '');
    },
    { baseDelayMs: options.retryBaseDelayMs },
  );

  return { text, modelUsed };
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
      'multi-plane-parallax-environments',
      'beat-driven-shot-choreography',
      'parametric-2d-character-action-rigs',
      'sanitized-layered-procedural-svg',
      'cutaway-cross-sections-and-calipers',
      'evidence-boards-and-timeline-ribbons',
      'regional-vector-and-3d-globe-maps',
      'threejs-pbr-3d-objects',
      'volumetric-light-cones-and-sound-cues',
      'dual-format-9x16-and-16x9-cinematography',
    ],
    styleCount: MOTION_STYLE_LIBRARY.length,
    curatedStoryCount: 21,
    note: available
      ? `Gemini creative director active (${model}). Videos are directed with shot-level visual beats and rendered 100% natively inside Motion Studio with zero external video-generation APIs.`
      : 'Configure GEMINI_API_KEY on the server to enable live Gemini storyboarding and revisions. All 21 curated templates work offline at $0.',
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
        pacingProfile: brief.pacingProfile,
        durationSec: brief.durationSec,
        aspectRatio: brief.aspectRatio,
        fps: brief.fps,
        language: brief.language,
        narrationTone: brief.narrationTone,
        styleIntensity: brief.styleIntensity,
        flagshipEditorialMode: brief.flagshipEditorialMode,
        sourceStoryId: brief.sourceStoryId,
        sourceAccuracyNote: brief.sourceAccuracyNote,
        referenceNotes: brief.referenceNotes,
        // Distinguish different uploaded references without retaining their raw contents in the cache key.
        referenceImageDigest: brief.referenceImageDataUrl
          ? crypto.createHash('sha256').update(brief.referenceImageDataUrl).digest('hex')
          : null,
        visualVariationSeed: brief.visualVariationSeed,
        recentVisualFingerprints: brief.recentVisualFingerprints,
      }),
    )
    .digest('hex');
}

function buildStoryboardSystemInstruction(): string {
  return [
    'You are the Executive Creative Director, Showrunner, and Cinematographer for Motion Studio — a native 2D/2.5D/3D cinema & motion-graphics production engine.',
    'You do NOT call external video generators. Instead, you direct Motion Studio native worlds: multi-plane environments, regional 2D/3D maps, 3D PBR objects, animated technical cutaways, pinned evidence boards with red yarn, chronological timeline ribbons, expressive characters whose pose/expression evolve mid-scene, dramatic stamps, gauges, calipers, volumetric lighting, sound cues, and layered SVG artwork.',
    '',
    'CINEMA-FIRST PHILOSOPHY (STRICT — NEVER MAKE A SLIDESHOW):',
    '1. Reject presentation decks: NEVER generate a sequence of static centered text cards or bullet-point slides.',
    '2. Beat-Driven Visual Progression: Every scene MUST be choreographed into 3 to 5 timed visual `beats` (each ~1.8s–4.0s). Something visually meaningful MUST change on every beat — camera push-in/reframe, new subject/prop entering, diagram advancing, character changing pose/expression, map route tracing, evidence pinning, or close-up detail reveal. Never leave a frame visually stagnant for >4.5 seconds unless you include an explicit `holdJustification` for dramatic weight.',
    '3. Three-Level Pacing & Retention Arc: Design an unforgettable Opening Hook (first 3 seconds), escalating curiosity/conflict through the middle scenes, a clear visual payoff, and a memorable closing takeaway. The final scene MUST resolve the central question with a visible completed state, a final metric/value that reaches its true target, and a concise takeaway; never end on an unfinished dashboard, zeroed counter, or another setup shot. Match cadence to `pacingProfile` (fast-explainer = snappy 1.5–2.5s visual shifts; cinematic-documentary / historical-reconstruction = deliberate camera drifts with layered reveals every 2.5–4.0s; investigative = dossier/evidence/map escalations).',
    `4. Authentic Geography & Domain Visuals: Whenever a story involves a real region, country, trade route, migration, or event, specify \`mapRegion\` (africa, west-africa, europe, americas, middle-east, south-asia, pacific-corridor, north-america-pnw, world) with accurate \`mapHighlights\`, \`mapPins\`, and \`mapRoutes\` (real lon/lat). Use \`use3DVisual\` (${[...VALID_3D_VISUALS].filter(id => id !== 'none' && id !== 'globe-3d').join(', ')}) when 3D structure clarifies the story.`,
    '5. Compositional Variety, Visual Depth & Restrained Text: Never repeat the same archetype or `titlePlacement` on consecutive scenes. Deliberately rotate the supported `shotType` values (wide, medium, close-up, insert, overhead, split) across adjacent beats; do not use a camera move as a substitute for a new composition. Use establishing wides for geography/context, medium shots for interactions, close-ups for emotion/decisive details, inserts for evidence/objects, overheads for maps/documents, and split frames only for meaningful comparisons. Vary subject scale, screen position, negative space, foreground/midground/background and camera action. Prioritize layered visuals (3D objects, cutaways, maps, gauges, evidence boards, illustrations, timeline ribbons) over text walls. Keep `title` punchy (2–5 words), `onScreenText` ultra-short (2–4 words or omitted on secondary beats), and `captionText` concise (10–18 words), letting imagery carry the story while `narration` delivers the spoken script.',
    '6. REAL STORY SCENES & ZERO REPEATED SUBTITLES (NON-NEGOTIABLE): A scene is a new narrative beat, not another subtitle, shot, camera angle, or visual beat from the previous scene. Every scene must advance the story with new information, a new event, a new location/time, a new causal step, a new character decision, or a meaningful consequence. Do not split one sentence into multiple scenes. Do not restate the hook, repeat the same fact, or paraphrase an earlier scene. Inside every scene, each beat `captionChunk` MUST be the next distinct sequential clause of `narration` — NEVER repeat, loop, or duplicate phrases across beats!',
    '7. Scene-count compliance: Return EXACTLY the requested number of scenes stated in TARGET PRODUCTION PARAMETERS. Do not return fewer scenes and do not merge several requested scenes into one. Each scene is a separate editable Motion Studio scene; beats are only internal shot changes inside that scene.',
    '8. Native Format Direction: For 16:9 landscape, compose widescreen rule-of-thirds staging with wide environments, horizontal timelines, and asymmetric focal balance. For 9:16 vertical, compose bold upper-middle hero subjects with vertical depth planes and clean mobile-safe lower captions.',
    '',
    '9. Human Stories & Respectful Representation: When the narrative concerns civilians, families, displacement, diplomacy, workers, patients, communities, conflict or other lived human consequences, show people as meaningful visual subjects when the story supports it. Prefer expressive recurring characters, small groups, contextual actions, clothing, props and lived-in environments over generic silhouettes or decorative icons. Use the supported character rig and vary pose/expression/action across beats. Do not invent photorealistic likenesses of real people or imply an illustrative character is a documented individual; use clearly illustrative/symbolic representations unless approved reference material is supplied. Do not force people into geography-only, evidence-only or object-detail beats where they would distract from the story.',
    '10. Overlay Hierarchy & Mobile Legibility: Give each frame one clear primary visual and one dominant information layer. Do not stack a headline, lower-third, caption, timeline, status HUD and multiple callouts in the same region. Keep captions in the lower safe zone, headlines in a distinct upper or side zone, and avoid placing labels over faces, map routes, key objects or other text. Use a timeline/status panel only when it advances the beat; suppress or reposition lower-priority overlays when space is constrained. For maps, reveal routes, pins and labels progressively rather than displaying every label at once. Keep essential text readable at 720p and at the requested aspect ratio; never solve density by shrinking text below legible sizes.',
    '11. SUBJECT-FIRST VISUAL CONTRACTS (NON-NEGOTIABLE): Every scene MUST visibly depict the concrete physical subjects described in its narration and `visualDirection`. Always declare `requiredSubjects[]` listing the primary subjects, their `semanticConcept`, `preferredAssetId`, `mustAnimate`, `behavior` (e.g. `braking-wave`, `convoy-flow`, `smooth-flow`, `move-forward`, `interact`, `orbit`, `reveal`), and `count` (e.g. multiple `vehicle-car` subjects on a highway for traffic stories). Always declare `environmentSpec` when a ground plane or road corridor is needed (`groundPlane: "road"`, `roadCorridor: true`). NEVER substitute unrelated props (like airplanes, control towers, generic dossiers, world maps, or orbital satellites) when the narration is about everyday physical subjects like cars, people, villages, or processes.',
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

const VALID_ENVIRONMENTS = new Set([
  'archival-desk', 'city-skyline', 'coastal-horizon', 'clinical-lab', 'chamber-hall',
  'industrial-grid', 'mountain-valley', 'night-storm', 'studio-cyclorama',
  'historical-town', 'microscopic-field', 'orbital-space', 'home-interior', 'office-interior',
  'classroom', 'hospital-room', 'factory-floor', 'rural-landscape', 'underwater-depth',
  'abstract-field', 'isometric-world',
]);
export const VALID_ILLUSTRATIONS = new Set(
  MOTION_2D_ASSET_REGISTRY
    .filter(asset => asset.aiSelectable && asset.status === 'available')
    .map(asset => asset.id),
);
const VALID_MAP_REGIONS = new Set([
  'pacific-corridor', 'north-america-pnw', 'world', 'africa', 'west-africa',
  'europe', 'americas', 'middle-east', 'south-asia',
]);
export const VALID_3D_VISUALS = new Set([
  ...MOTION_3D_ASSET_REGISTRY
    .filter(asset => asset.aiSelectable && asset.status === 'available')
    .map(asset => asset.id),
  // Preserve the legacy schema alias for existing generated/cached storyboards.
  'globe-3d',
  'none',
]);
const VALID_BEAT_PURPOSES = new Set(['establish', 'escalate', 'reveal', 'action', 'detail', 'contrast', 'payoff', 'transition']);
const VALID_SHOT_TYPES = new Set(['wide', 'medium', 'close-up', 'insert', 'overhead', 'split']);
const VALID_CAM_ACTIONS = new Set(['push-in', 'pull-out', 'pan-left', 'pan-right', 'reframe-up', 'reframe-down', 'punch-in', 'settle']);
const VALID_SFX = new Set(['whoosh', 'stamp-thud', 'typewriter', 'radar-ping', 'paper-flip', 'bass-hit', 'chime', 'ambient-swell']);
const VALID_TITLE_PLACEMENTS = new Set(['editorial-top', 'lower-third-accent', 'integrated-left', 'kinetic-center', 'minimal-whisper']);
const VALID_VISUAL_MODALITIES = new Set(['photography', 'video-footage', 'realistic-3d', 'scientific-visualization', 'illustration', 'data-visualization', 'typography', 'procedural']);

const COUNTRY_NAME_TO_ISO: Record<string, string> = {
  'united states': 'US', 'usa': 'US', 'us': 'US', 'america': 'US',
  'united kingdom': 'GB', 'uk': 'GB', 'britain': 'GB', 'england': 'GB', 'cornwall': 'GB',
  'portugal': 'PT', 'spain': 'ES', 'france': 'FR', 'germany': 'DE', 'italy': 'IT',
  'netherlands': 'NL', 'ireland': 'IE', 'norway': 'NO', 'sweden': 'SE', 'iceland': 'IS',
  'egypt': 'EG', 'suez': 'EG', 'saudi arabia': 'SA', 'uae': 'AE', 'oman': 'OM', 'djibouti': 'DJ',
  'india': 'IN', 'singapore': 'SG', 'japan': 'JP', 'china': 'CN', 'taiwan': 'TW',
  'south korea': 'KR', 'australia': 'AU', 'philippines': 'PH', 'indonesia': 'ID', 'vietnam': 'VN',
  'brazil': 'BR', 'canada': 'CA', 'mexico': 'MX', 'argentina': 'AR', 'chile': 'CL',
  'nigeria': 'NG', 'ghana': 'GH', 'kenya': 'KE', 'south africa': 'ZA', 'morocco': 'MA',
  'senegal': 'SN', 'cameroon': 'CM', 'ethiopia': 'ET', 'tanzania': 'TZ', 'russia': 'RU',
};

const KNOWN_HUB_COORDS: Record<string, [number, number]> = {
  'new york': [-74.006, 40.713], 'cornwall': [-5.051, 50.266], 'london': [-0.128, 51.507],
  'lisbon': [-9.139, 38.722], 'marseille': [5.37, 43.296], 'suez': [32.55, 29.967],
  'cairo': [31.236, 30.044], 'mumbai': [72.878, 19.076], 'singapore': [103.82, 1.352],
  'tokyo': [139.692, 35.69], 'hong kong': [114.169, 22.319], 'taipei': [121.565, 25.033],
  'sydney': [151.209, -33.869], 'los angeles': [-118.244, 34.052], 'san francisco': [-122.419, 37.775],
  'miami': [-80.192, 25.762], 'lagos': [3.379, 6.524], 'accra': [-0.187, 5.604],
  'cape town': [18.424, -33.925], 'sao paulo': [-46.633, -23.551], 'fortaleza': [-38.527, -3.732],
};

function trimWordSafe(input: string, maxLen: number): string {
  const clean = input.trim().replace(/\s+/g, ' ');
  if (clean.length <= maxLen) return clean;
  const cut = clean.slice(0, maxLen);
  const lastSpace = cut.lastIndexOf(' ');
  return (lastSpace > maxLen * 0.55 ? cut.slice(0, lastSpace) : cut).trim();
}

function normalizeArchetype(
  rawArchetype: unknown,
  scene: Record<string, unknown>,
  idx: number,
  sceneCount: number,
  archetypes: MotionAiScenePlan['archetype'][],
): MotionAiScenePlan['archetype'] {
  if (typeof rawArchetype === 'string' && archetypes.includes(rawArchetype as MotionAiScenePlan['archetype'])) {
    return rawArchetype as MotionAiScenePlan['archetype'];
  }
  const text = `${typeof rawArchetype === 'string' ? rawArchetype : ''} ${typeof scene.title === 'string' ? scene.title : ''}`.toLowerCase();
  if (idx === 0 && /hook|intro|open|globe|myth/.test(text)) return 'hero-hook';
  if (/cutaway|cross.?section|strata|anatomy|dissect|layer|interior/.test(text)) return 'cutaway-cross-section';
  if (/evidence|investigative|board|dossier|hazard|fault|compare|split|versus/.test(text)) return 'comparison-split';
  if (/map|geopolitical|corridor|route|mesh|network|global|voyage/.test(text)) {
    return idx === sceneCount - 1 && !Array.isArray(scene.mapRoutes) ? 'cinematic-finale' : 'map-corridor';
  }
  if (/telemetry|metric|depth|chamber|pressure|gauge|chart|data|stat/.test(text)) return 'data-telemetry';
  if (/process|flow|timeline|step|stage|chain|workflow/.test(text)) return 'process-flow';
  if (/character|host|guide|interview|explain/.test(text)) return 'character-explainer';
  if (idx === 0) return 'hero-hook';
  if (idx === sceneCount - 1) return 'cinematic-finale';
  return archetypes[(idx % (archetypes.length - 2)) + 1];
}

function mapBeatPurpose(raw: unknown, bIdx: number, total: number): NonNullable<MotionAiScenePlan['beats']>[number]['purpose'] {
  if (typeof raw === 'string' && VALID_BEAT_PURPOSES.has(raw)) {
    return raw as NonNullable<MotionAiScenePlan['beats']>[number]['purpose'];
  }
  const s = typeof raw === 'string' ? raw.toLowerCase() : '';
  if (/hook|context|establish|open|intro/.test(s)) return 'establish';
  if (/escalat|problem|conflict|crisis|hazard|fail|tension/.test(s)) return 'escalate';
  if (/detail|macro|caliper|dissect|spec|zoom/.test(s)) return 'detail';
  if (/action|rescue|splice|move|build/.test(s)) return 'action';
  if (/contrast|compare|versus|myth/.test(s)) return 'contrast';
  if (/payoff|closing|takeaway|reroute|resolve|scale|summary/.test(s)) return 'payoff';
  if (/transition|bridge/.test(s)) return 'transition';
  if (/reveal|mechanism|evidence|pin/.test(s)) return 'reveal';
  return bIdx === 0 ? 'establish' : bIdx === total - 1 ? 'payoff' : 'reveal';
}

function mapShotType(raw: unknown, bIdx: number): NonNullable<MotionAiScenePlan['beats']>[number]['shotType'] {
  if (typeof raw === 'string' && VALID_SHOT_TYPES.has(raw)) {
    return raw as NonNullable<MotionAiScenePlan['beats']>[number]['shotType'];
  }
  const s = typeof raw === 'string' ? raw.toLowerCase() : '';
  if (/close|macro|tight|splice|caliper/.test(s)) return 'close-up';
  if (/split|hud|dual|side/.test(s)) return 'split';
  if (/overhead|aerial|top|map|globe|orbital/.test(s)) return 'overhead';
  if (/insert|card|pin|detail/.test(s)) return 'insert';
  if (/wide|panoram|establish/.test(s)) return 'wide';
  return bIdx === 0 ? 'wide' : 'medium';
}

function mapCameraAction(raw: unknown, bIdx: number): NonNullable<MotionAiScenePlan['beats']>[number]['cameraAction'] {
  if (typeof raw === 'string' && VALID_CAM_ACTIONS.has(raw)) {
    return raw as NonNullable<MotionAiScenePlan['beats']>[number]['cameraAction'];
  }
  const s = typeof raw === 'string' ? raw.toLowerCase() : '';
  if (/pull.?back|pull.?out|reveal wide|zoom out/.test(s)) return 'pull-out';
  if (/punch|snap|tight/.test(s)) return 'punch-in';
  if (/push|zoom in|dolly in|close/.test(s)) return 'push-in';
  if (/left/.test(s)) return 'pan-left';
  if (/right|east|lateral|track|sweep|pan/.test(s)) return 'pan-right';
  if (/tilt up|rise|ascend|up/.test(s)) return 'reframe-up';
  if (/descen|drop|dive|tilt down|down/.test(s)) return 'reframe-down';
  if (/hold|settle|calm/.test(s)) return 'settle';
  return bIdx % 2 === 0 ? 'push-in' : 'pan-right';
}

function mapSfxCue(raw: unknown): NonNullable<MotionAiScenePlan['beats']>[number]['sfxCue'] | undefined {
  if (typeof raw === 'string' && VALID_SFX.has(raw)) {
    return raw as NonNullable<MotionAiScenePlan['beats']>[number]['sfxCue'];
  }
  const s = typeof raw === 'string' ? raw.toLowerCase() : '';
  if (!s) return undefined;
  if (/sonar|radar|ping|blip|alarm/.test(s)) return 'radar-ping';
  if (/thud|stamp|pin|snap|slam/.test(s)) return 'stamp-thud';
  if (/chime|chord|ignite|fuse|lock|beep/.test(s)) return 'chime';
  if (/whoosh|rush|sweep|slide/.test(s)) return 'whoosh';
  if (/type|tick|click/.test(s)) return 'typewriter';
  if (/paper|flip|card/.test(s)) return 'paper-flip';
  if (/bass|hum|grind|sub/.test(s)) return 'bass-hit';
  return 'ambient-swell';
}

function mapCharacterPose(raw: unknown): MotionAiScenePlan['characterPose'] | undefined {
  if (typeof raw !== 'string') return undefined;
  const s = raw.toLowerCase();
  if (['idle', 'walk', 'point', 'present', 'inspect', 'alert', 'sit', 'run', 'carry', 'collaborate', 'react', 'celebrate', 'worry', 'relieved', 'determined', 'hand-over', 'interact'].includes(s)) {
    return s as MotionAiScenePlan['characterPose'];
  }
  if (/celebrat|cheer|triumph/.test(s)) return 'celebrate';
  if (/hand.?over|pass|transfer/.test(s)) return 'hand-over';
  if (/collaborat|team|discuss/.test(s)) return 'collaborate';
  if (/carry|lift|transport/.test(s)) return 'carry';
  if (/run|sprint|rush/.test(s)) return 'run';
  if (/sit|seated|rest/.test(s)) return 'sit';
  if (/worry|anxious|distress/.test(s)) return 'worry';
  if (/reliev/.test(s)) return 'relieved';
  if (/determin|resolve|defiant/.test(s)) return 'determined';
  if (/react|flinch/.test(s)) return 'react';
  if (/interact|touch|use/.test(s)) return 'interact';
  if (/point|gestur|pinch|diagram/.test(s)) return 'point';
  if (/inspect|observ|lean|look/.test(s)) return 'inspect';
  if (/alert|warn|alarm/.test(s)) return 'alert';
  if (/walk|strid/.test(s)) return 'walk';
  if (/present|explain|confident|nod|stance/.test(s)) return 'present';
  return 'idle';
}

function mapCharacterExpression(raw: unknown): MotionAiScenePlan['characterExpression'] | undefined {
  if (typeof raw !== 'string') return undefined;
  const s = raw.toLowerCase();
  if (['neutral', 'curious', 'happy', 'concerned', 'surprised', 'focused', 'confused', 'confident', 'sad', 'relieved', 'determined'].includes(s)) {
    return s as MotionAiScenePlan['characterExpression'];
  }
  if (/focused|concentrat|attentive/.test(s)) return 'focused';
  if (/confus|uncertain|perplex/.test(s)) return 'confused';
  if (/sad|grief|sorrow|mourn/.test(s)) return 'sad';
  if (/determined|resolute/.test(s)) return 'determined';
  if (/confident|assured/.test(s)) return 'confident';
  if (/curious|analytical|engaged/.test(s)) return 'curious';
  if (/concern|serious|worried|tense/.test(s)) return 'concerned';
  if (/surpris|impress|amazed/.test(s)) return 'surprised';
  if (/happy|reliev|inspir|confid/.test(s)) return 'happy';
  return 'neutral';
}

function mapCameraMove(raw: unknown, fallback: MotionAiScenePlan['cameraMove']): MotionAiScenePlan['cameraMove'] {
  if (raw === 'camera-push-in' || raw === 'camera-pan' || raw === 'camera-pull-out' || raw === 'camera-orbit') {
    return raw;
  }
  const s = typeof raw === 'string' ? raw.toLowerCase() : '';
  if (/orbit|globe|revolve/.test(s)) return 'camera-orbit';
  if (/pull|back|wide/.test(s)) return 'camera-pull-out';
  if (/pan|lateral|sweep|dolly|track/.test(s)) return 'camera-pan';
  if (/push|zoom|descent|macro/.test(s)) return 'camera-push-in';
  return fallback;
}

function mapTransition(raw: unknown, fallback: MotionAiScenePlan['transition']): MotionAiScenePlan['transition'] {
  const valid: MotionAiScenePlan['transition'][] = [
    'none', 'fade', 'wipe-left', 'slide-up', 'zoom-cut', 'page-turn',
    'flash-flare', 'iris-wipe', 'whip-pan', 'grid-zoom', 'match-dissolve', 'crossfade',
  ];
  if (typeof raw === 'string' && valid.includes(raw as MotionAiScenePlan['transition'])) {
    return raw as MotionAiScenePlan['transition'];
  }
  const s = typeof raw === 'string' ? raw.toLowerCase() : '';
  if (/grid|network/.test(s)) return 'grid-zoom';
  if (/wipe|submerge|sweep/.test(s)) return 'wipe-left';
  if (/dissolve|dive/.test(s)) return 'match-dissolve';
  if (/zoom|punch/.test(s)) return 'zoom-cut';
  if (/whip|pan/.test(s)) return 'whip-pan';
  if (/page|turn/.test(s)) return 'page-turn';
  if (/slide/.test(s)) return 'slide-up';
  if (/fade/.test(s)) return 'fade';
  return fallback;
}

function parseNumericMetric(raw: unknown): { value: number; unitSuffix?: string } | null {
  if (typeof raw === 'number' && Number.isFinite(raw)) return { value: raw };
  if (typeof raw !== 'string') return null;
  const cleaned = raw.replace(/,/g, '').trim();
  const match = cleaned.match(/(-?\d+(?:\.\d+)?)\s*([kKmMbB%+]?(?:\s*[a-zA-Z/]+)?)/);
  if (!match) return null;
  const num = Number(match[1]);
  if (!Number.isFinite(num)) return null;
  const tail = (match[2] ?? '').trim();
  return { value: num, unitSuffix: tail || undefined };
}

function normalizePaletteColors(rawPalette: unknown, fallback: string[]): string[] {
  const isColorString = (v: unknown): v is string =>
    typeof v === 'string' && /^(#[0-9a-fA-F]{3,8}|rgba?\(|hsla?\()/i.test(v.trim());
  if (Array.isArray(rawPalette)) {
    const colors = rawPalette.filter(isColorString).map(c => c.trim()).slice(0, 6);
    if (colors.length >= 2) return colors;
  } else if (rawPalette && typeof rawPalette === 'object') {
    const obj = rawPalette as Record<string, unknown>;
    const preferredKeys = ['primaryBackground', 'accentCyan', 'accentPrimary', 'accent', 'accentAmber', 'accentSecondary', 'textPrimary', 'secondarySurface'];
    const ordered: string[] = [];
    for (const k of preferredKeys) {
      if (isColorString(obj[k]) && !ordered.includes(obj[k].trim())) ordered.push(obj[k].trim());
    }
    for (const v of Object.values(obj)) {
      if (isColorString(v) && !ordered.includes(v.trim())) ordered.push(v.trim());
    }
    if (ordered.length >= 2) return ordered.slice(0, 6);
  }
  return fallback;
}

function normalizeCutawayStrata(raw: unknown, accent: string): MotionAiScenePlan['cutawayStrata'] | undefined {
  if (!Array.isArray(raw) || !raw.length) return undefined;
  const defaultColors = ['#1e3a5f', '#334155', '#b45309', '#0284c7', '#0f766e', '#475569'];
  const defaultPatterns: Array<'solid' | 'rock' | 'water' | 'circuit' | 'grid' | 'organic'> = ['grid', 'rock', 'circuit', 'water', 'solid', 'organic'];
  const items = raw.slice(0, 5);
  const equalRatio = Number(Math.max(0.14, Math.min(0.45, 1 / items.length)).toFixed(2));
  const out = items.map((item, i) => {
    if (typeof item === 'string') {
      const m = item.match(/^([^(]+?)(?:\s*\(([^)]+)\))?$/);
      const label = trimWordSafe(m?.[1] || item, 56);
      const sublabel = m?.[2] ? trimWordSafe(m[2], 74) : undefined;
      return {
        label: label || `Layer ${i + 1}`,
        ...(sublabel ? { sublabel } : {}),
        color: i === items.length - 1 ? accent : defaultColors[i % defaultColors.length],
        ratio: equalRatio,
        pattern: defaultPatterns[i % defaultPatterns.length],
      };
    }
    const o = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>;
    const label = trimWordSafe(String(o.label ?? o.name ?? o.title ?? `Layer ${i + 1}`), 56);
    const sublabelRaw = o.sublabel ?? o.detail ?? o.description;
    const sublabel = typeof sublabelRaw === 'string' && sublabelRaw.trim() ? trimWordSafe(sublabelRaw, 74) : undefined;
    const ratio = typeof o.ratio === 'number' && Number.isFinite(o.ratio) ? Math.max(0.1, Math.min(0.65, o.ratio)) : equalRatio;
    const pat = typeof o.pattern === 'string' && ['solid', 'rock', 'water', 'circuit', 'grid', 'organic'].includes(o.pattern)
      ? (o.pattern as 'solid' | 'rock' | 'water' | 'circuit' | 'grid' | 'organic')
      : defaultPatterns[i % defaultPatterns.length];
    return {
      label,
      ...(sublabel ? { sublabel } : {}),
      color: typeof o.color === 'string' && o.color.trim() ? o.color.trim().slice(0, 30) : (i === items.length - 1 ? accent : defaultColors[i % defaultColors.length]),
      ratio,
      pattern: pat,
    };
  });
  return out.length ? out : undefined;
}

function normalizeEvidenceCards(raw: unknown): MotionAiScenePlan['evidenceCards'] | undefined {
  if (!Array.isArray(raw) || !raw.length) return undefined;
  const presets: Array<NonNullable<NonNullable<MotionAiScenePlan['evidenceCards']>[number]['illustrationPreset']>> = [
    'vessel-silhouette',
    'document-dossier',
    'radar-beacon',
  ];
  const out = raw.slice(0, 3).map((item, i) => {
    if (typeof item === 'string') {
      return {
        title: trimWordSafe(item, 38),
        subtitle: 'Verified documentary exhibit',
        illustrationPreset: presets[i % presets.length],
      };
    }
    const o = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>;
    const title = trimWordSafe(String(o.title ?? o.label ?? o.heading ?? `Exhibit ${i + 1}`), 38);
    const subtitle = trimWordSafe(String(o.subtitle ?? o.detail ?? o.description ?? o.summary ?? 'Documented finding'), 70);
    const preset = typeof o.illustrationPreset === 'string' && VALID_ILLUSTRATIONS.has(o.illustrationPreset)
      ? (o.illustrationPreset as NonNullable<NonNullable<MotionAiScenePlan['evidenceCards']>[number]['illustrationPreset']>)
      : presets[i % presets.length];
    return { title, subtitle, illustrationPreset: preset };
  });
  return out.length ? out : undefined;
}

function normalizeComparisonCards(raw: unknown): MotionAiScenePlan['comparisonCards'] | undefined {
  if (!Array.isArray(raw) || !raw.length) return undefined;
  const out = raw.slice(0, 4).map((item, i) => {
    if (typeof item === 'string') {
      return { title: trimWordSafe(item, 48), detail: 'Key comparison point' };
    }
    const o = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>;
    return {
      title: trimWordSafe(String(o.title ?? o.label ?? o.heading ?? `Factor ${i + 1}`), 48),
      detail: trimWordSafe(String(o.detail ?? o.subtitle ?? o.description ?? o.value ?? 'Operational comparison'), 88),
      ...(typeof o.badge === 'string' && o.badge.trim() ? { badge: trimWordSafe(o.badge, 28) } : {}),
      ...(typeof o.color === 'string' && o.color.trim() ? { color: o.color.trim().slice(0, 30) } : {}),
    };
  });
  return out.length ? out : undefined;
}

function normalizeChartData(raw: unknown): MotionAiScenePlan['chartData'] | undefined {
  if (!Array.isArray(raw) || !raw.length) return undefined;
  const out: NonNullable<MotionAiScenePlan['chartData']> = [];
  for (const item of raw.slice(0, 6)) {
    if (!item || typeof item !== 'object') continue;
    const o = item as Record<string, unknown>;
    const parsed = parseNumericMetric(o.value ?? o.amount ?? o.score);
    if (!parsed) continue;
    const baseLabel = String(o.label ?? o.name ?? 'Metric').trim();
    const labelWithUnit = parsed.unitSuffix && !baseLabel.toLowerCase().includes(parsed.unitSuffix.toLowerCase())
      ? `${baseLabel} (${parsed.unitSuffix})`
      : baseLabel;
    out.push({
      label: trimWordSafe(labelWithUnit, 38),
      value: parsed.value,
      ...(typeof o.color === 'string' && o.color.trim() ? { color: o.color.trim().slice(0, 30) } : {}),
    });
  }
  return out.length ? out : undefined;
}

function normalizeChecklistItems(raw: unknown): MotionAiScenePlan['checklistItems'] | undefined {
  if (!Array.isArray(raw) || !raw.length) return undefined;
  return raw.slice(0, 5).map(item => {
    if (typeof item === 'string') {
      return { text: trimWordSafe(item, 62), status: 'done' as const };
    }
    const o = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>;
    const statusRaw = typeof o.status === 'string' ? o.status.toLowerCase() : 'done';
    const status: 'done' | 'fail' | 'pending' =
      statusRaw === 'fail' || statusRaw === 'error' || statusRaw === 'risk'
        ? 'fail'
        : statusRaw === 'pending' || statusRaw === 'open'
          ? 'pending'
          : 'done';
    return {
      text: trimWordSafe(String(o.text ?? o.label ?? o.title ?? 'Verification step'), 62),
      status,
    };
  });
}

function normalizeMapPins(raw: unknown): MotionAiScenePlan['mapPins'] | undefined {
  if (!Array.isArray(raw) || !raw.length) return undefined;
  const out: NonNullable<MotionAiScenePlan['mapPins']> = [];
  for (const item of raw.slice(0, 6)) {
    if (!item || typeof item !== 'object') continue;
    const o = item as Record<string, unknown>;
    const lon = Number(o.lon ?? o.lng ?? o.longitude);
    const lat = Number(o.lat ?? o.latitude);
    if (!Number.isFinite(lon) || !Number.isFinite(lat)) continue;
    if (lon < -180 || lon > 180 || lat < -90 || lat > 90) continue;
    out.push({
      lon,
      lat,
      label: trimWordSafe(String(o.label ?? o.name ?? 'Hub'), 34),
      ...(typeof o.sublabel === 'string' && o.sublabel.trim() ? { sublabel: trimWordSafe(o.sublabel, 38) } : {}),
    });
  }
  return out.length ? out : undefined;
}

function normalizeMapHighlights(raw: unknown): MotionAiScenePlan['mapHighlights'] | undefined {
  if (!Array.isArray(raw) || !raw.length) return undefined;
  const out: NonNullable<MotionAiScenePlan['mapHighlights']> = [];
  for (const item of raw.slice(0, 6)) {
    if (typeof item === 'string' && item.trim()) {
      const clean = item.trim();
      const iso = clean.length <= 3 && /^[A-Za-z]{2,3}$/.test(clean)
        ? clean.toUpperCase()
        : COUNTRY_NAME_TO_ISO[clean.toLowerCase()] ?? clean.slice(0, 2).toUpperCase();
      out.push({ code: iso.slice(0, 6), label: trimWordSafe(clean, 30) });
    } else if (item && typeof item === 'object') {
      const o = item as Record<string, unknown>;
      const label = trimWordSafe(String(o.label ?? o.name ?? o.country ?? o.code ?? 'Region'), 30);
      const rawCode = typeof o.code === 'string' && o.code.trim()
        ? o.code.trim().toUpperCase()
        : COUNTRY_NAME_TO_ISO[label.toLowerCase()] ?? label.slice(0, 2).toUpperCase();
      out.push({
        code: rawCode.slice(0, 6),
        label,
        ...(typeof o.fill === 'string' && o.fill.trim() ? { fill: o.fill.trim().slice(0, 30) } : {}),
      });
    }
  }
  return out.length ? out : undefined;
}

function normalizeMapRoutes(
  raw: unknown,
  pins: MotionAiScenePlan['mapPins'] | undefined,
  accent: string,
): MotionAiScenePlan['mapRoutes'] | undefined {
  if (!Array.isArray(raw) || !raw.length) return undefined;
  const pinCoords = new Map<string, [number, number]>();
  for (const p of pins ?? []) {
    pinCoords.set(p.label.toLowerCase(), [p.lon, p.lat]);
  }
  const resolveCity = (name: unknown): [number, number] | null => {
    if (typeof name !== 'string' || !name.trim()) return null;
    const key = name.trim().toLowerCase();
    if (pinCoords.has(key)) return pinCoords.get(key)!;
    for (const [k, coords] of pinCoords.entries()) {
      if (k.includes(key) || key.includes(k)) return coords;
    }
    return KNOWN_HUB_COORDS[key] ?? null;
  };

  const out: NonNullable<MotionAiScenePlan['mapRoutes']> = [];
  for (const item of raw.slice(0, 4)) {
    if (!item || typeof item !== 'object') continue;
    const o = item as Record<string, unknown>;
    let fromLon = Number(o.fromLon);
    let fromLat = Number(o.fromLat);
    let toLon = Number(o.toLon);
    let toLat = Number(o.toLat);
    if (![fromLon, fromLat, toLon, toLat].every(Number.isFinite)) {
      const fromCoord = resolveCity(o.from ?? o.origin ?? o.start);
      const toCoord = resolveCity(o.to ?? o.destination ?? o.end);
      if (!fromCoord || !toCoord) continue;
      [fromLon, fromLat] = fromCoord;
      [toLon, toLat] = toCoord;
    }
    if (fromLon < -180 || fromLon > 180 || toLon < -180 || toLon > 180 || fromLat < -90 || fromLat > 90 || toLat < -90 || toLat > 90) {
      continue;
    }
    const labelStr = typeof o.label === 'string' && o.label.trim()
      ? o.label.trim()
      : (typeof o.from === 'string' && typeof o.to === 'string' ? `${o.from} → ${o.to}` : undefined);
    const status = typeof o.status === 'string' ? o.status.toLowerCase() : '';
    const color = typeof o.color === 'string' && o.color.trim()
      ? o.color.trim().slice(0, 30)
      : status === 'redundant' || status === 'backup'
        ? '#f59e0b'
        : accent;
    out.push({
      fromLon,
      fromLat,
      toLon,
      toLat,
      ...(labelStr ? { label: trimWordSafe(labelStr, 38) } : {}),
      color,
    });
  }
  return out.length ? out : undefined;
}

function normalizeTimelineEvents(raw: unknown): MotionAiScenePlan['timelineEvents'] | undefined {
  if (!Array.isArray(raw) || !raw.length) return undefined;
  const out: NonNullable<MotionAiScenePlan['timelineEvents']> = [];
  for (const item of raw.slice(0, 6)) {
    if (!item || typeof item !== 'object') continue;
    const o = item as Record<string, unknown>;
    const date = trimWordSafe(String(o.date ?? o.year ?? o.time ?? o.step ?? ''), 22);
    const label = trimWordSafe(String(o.label ?? o.title ?? o.event ?? ''), 46);
    if (!date || !label) continue;
    out.push({
      date,
      label,
      ...(typeof o.highlight === 'boolean' ? { highlight: o.highlight } : {}),
    });
  }
  return out.length ? out : undefined;
}

export function normalizeStoryboardPayload(raw: Record<string, unknown>, brief: MotionAiBrief, model: string): MotionAiStoryboard {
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
  const sceneCount = Math.max(4, Math.min(24, rawScenes.length || Math.round(brief.durationSec / 12)));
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

  const scenes: MotionAiScenePlan[] = (rawScenes.length ? rawScenes.slice(0, 24) : Array.from({ length: sceneCount }, () => ({}))).map(
    (entry: unknown, idx: number) => {
      const s = (entry && typeof entry === 'object' ? entry : {}) as Record<string, unknown>;
      const validArchetype = normalizeArchetype(s.archetype, s, idx, sceneCount, archetypes);

      const sceneDurMs =
        typeof s.durationMs === 'number' && Number.isFinite(s.durationMs)
          ? Math.max(3500, Math.min(30_000, Math.round(s.durationMs)))
          : defaultSceneMs;

      const rawBeats = Array.isArray(s.beats) ? s.beats.slice(0, 10) : undefined;
      const normalizedBeats = rawBeats?.length
        ? rawBeats.map((b: unknown, bIdx: number) => {
            const beat = (b && typeof b === 'object' ? b : {}) as Record<string, unknown>;
            const fallbackStart = Math.round((bIdx / rawBeats.length) * sceneDurMs);
            const fallbackDur = Math.max(1200, Math.round(sceneDurMs / rawBeats.length));
            return {
              id: typeof beat.id === 'string' && beat.id.trim() ? beat.id.trim().slice(0, 36) : `s${idx + 1}-b${bIdx + 1}`,
              startOffsetMs:
                typeof beat.startOffsetMs === 'number' && Number.isFinite(beat.startOffsetMs)
                  ? Math.max(0, Math.min(sceneDurMs - 600, Math.round(beat.startOffsetMs)))
                  : fallbackStart,
              durationMs:
                typeof beat.durationMs === 'number' && Number.isFinite(beat.durationMs)
                  ? Math.max(800, Math.min(18_000, Math.round(beat.durationMs)))
                  : fallbackDur,
              purpose: mapBeatPurpose(beat.purpose, bIdx, rawBeats.length),
              shotType: mapShotType(beat.shotType, bIdx),
              cameraAction: mapCameraAction(beat.cameraAction, bIdx),
              visualEvent:
                typeof beat.visualEvent === 'string' && beat.visualEvent.trim().length >= 2
                  ? trimWordSafe(beat.visualEvent, 250)
                  : `Visual progression beat ${bIdx + 1}`,
              subjectFocus: typeof beat.subjectFocus === 'string' ? trimWordSafe(beat.subjectFocus, 110) : undefined,
              lensMm: typeof beat.lensMm === 'number' && Number.isFinite(beat.lensMm) ? Math.max(8, Math.min(400, beat.lensMm)) : undefined,
              cameraAngle: ['eye-level', 'low', 'high', 'overhead', 'dutch'].includes(String(beat.cameraAngle))
                ? beat.cameraAngle as 'eye-level' | 'low' | 'high' | 'overhead' | 'dutch'
                : undefined,
              cameraHeight: ['ground', 'waist', 'eye', 'elevated', 'aerial'].includes(String(beat.cameraHeight)) ? beat.cameraHeight as 'ground' | 'waist' | 'eye' | 'elevated' | 'aerial' : undefined,
              movementSpeed: ['slow', 'moderate', 'fast'].includes(String(beat.movementSpeed)) ? beat.movementSpeed as 'slow' | 'moderate' | 'fast' : undefined,
              focusTarget: typeof beat.focusTarget === 'string' ? trimWordSafe(beat.focusTarget, 118) : undefined,
              cameraProjection: beat.cameraProjection === 'orthographic' || beat.cameraProjection === 'perspective' ? beat.cameraProjection as 'orthographic' | 'perspective' : undefined,
              orthographicScale: typeof beat.orthographicScale === 'number' && Number.isFinite(beat.orthographicScale) && beat.orthographicScale > 0 ? Math.min(100_000, beat.orthographicScale) : undefined,
              continuityCharacterIds: Array.isArray(beat.continuityCharacterIds) ? beat.continuityCharacterIds.filter((v): v is string => typeof v === 'string').slice(0, 12).map(v => v.slice(0, 80)) : undefined,
              continuityObjectIds: Array.isArray(beat.continuityObjectIds) ? beat.continuityObjectIds.filter((v): v is string => typeof v === 'string').slice(0, 24).map(v => v.slice(0, 80)) : undefined,
              assetInstructions: Array.isArray(beat.assetInstructions) ? beat.assetInstructions.slice(0, 8).flatMap((v: any) => v && typeof v.assetId === 'string' ? [{ assetId: v.assetId.slice(0, 80), purpose: typeof v.purpose === 'string' ? v.purpose.slice(0, 180) : '', required: v.required !== false }] : []) : undefined,
              onScreenText: typeof beat.onScreenText === 'string' && beat.onScreenText.trim() ? trimWordSafe(beat.onScreenText, 68) : undefined,
              captionChunk: typeof beat.captionChunk === 'string' && beat.captionChunk.trim() ? trimWordSafe(beat.captionChunk, 106) : undefined,
              characterPose: mapCharacterPose(beat.characterPose),
              characterExpression: mapCharacterExpression(beat.characterExpression),
              sfxCue: mapSfxCue(beat.sfxCue),
              holdJustification: typeof beat.holdJustification === 'string' && beat.holdJustification.trim() ? trimWordSafe(beat.holdJustification, 170) : undefined,
              threeAnimationBehaviors: Array.isArray(beat.threeAnimationBehaviors)
                ? beat.threeAnimationBehaviors.slice(0, 8).flatMap(rawBehavior => {
                    const parsed = MotionThreeAnimationBehaviorSchema.safeParse(rawBehavior);
                    return parsed.success ? [parsed.data] : [];
                  })
                : undefined,
            };
          })
        : undefined;

      const normalizedPins = normalizeMapPins(s.mapPins);
      const normalizedFluid =
        typeof s.fluidLevel === 'number' && Number.isFinite(s.fluidLevel)
          ? Math.max(0, Math.min(1, s.fluidLevel > 1 && s.fluidLevel <= 100 ? s.fluidLevel / 100 : s.fluidLevel))
          : undefined;
      const normalizedLightCone: MotionAiScenePlan['useLightCone'] | undefined =
        typeof s.useLightCone === 'string' && ['none', 'flashlight', 'vertical-shaft', 'radial-glow'].includes(s.useLightCone)
          ? (s.useLightCone as MotionAiScenePlan['useLightCone'])
          : s.useLightCone === true
            ? 'radial-glow'
            : s.useLightCone === false
              ? 'none'
              : undefined;

      const sceneTextCorpus = `${typeof s.title === 'string' ? s.title : ''} ${typeof s.narration === 'string' ? s.narration : ''} ${typeof s.visualDirection === 'string' ? s.visualDirection : ''} ${Array.isArray(s.requiredAssets) ? s.requiredAssets.join(' ') : ''}`;
      const isTrafficRoadContext =
        validArchetype !== 'map-corridor' &&
        /\b(highway|freeway|motorway|roadway|car|cars|vehicle|vehicles|driver|drivers|braking|brake\s*lights?|tailgat\w*|phantom\s*jam|lane\s*merge|traffic\s+(?:jam|wave|congestion|slowdown|science|queue))\b/i.test(sceneTextCorpus) &&
        !/\b(internet|network|data|packet|fiber|subsea|submarine|undersea|cable|mesh|server|bandwidth|airplane|aircraft|boeing|727|flight\s*\d+|runway|airport|maritime|shipping|cargo\s*ship|train|railway)\b/i.test(sceneTextCorpus);

      const resolvedIllustrationPreset: MotionAiScenePlan['illustrationPreset'] | undefined = (() => {
        if (typeof s.illustrationPreset === 'string' && VALID_ILLUSTRATIONS.has(s.illustrationPreset)) {
          return s.illustrationPreset as MotionAiScenePlan['illustrationPreset'];
        }
        if (typeof s.illustrationPreset === 'string' && s.illustrationPreset.trim()) {
          const sem = resolveSemanticMotionAsset(s.illustrationPreset, { domain: '2d' });
          if (sem.resolvedId && VALID_ILLUSTRATIONS.has(sem.resolvedId)) {
            return sem.resolvedId as MotionAiScenePlan['illustrationPreset'];
          }
        }
        if (Array.isArray(s.requiredAssets)) {
          for (const req of s.requiredAssets) {
            if (typeof req !== 'string' || !req.trim()) continue;
            const sem = resolveSemanticMotionAsset(req, { domain: '2d' });
            if (sem.resolvedId && VALID_ILLUSTRATIONS.has(sem.resolvedId)) {
              return sem.resolvedId as MotionAiScenePlan['illustrationPreset'];
            }
          }
        }
        return undefined;
      })();

      const VALID_BEHAVIORS = new Set(['static', 'move-forward', 'braking-wave', 'convoy-flow', 'smooth-flow', 'orbit', 'interact', 'reveal']);
      const rawRequiredSubjects = Array.isArray(s.requiredSubjects) ? s.requiredSubjects : [];
      const normalizedRequiredSubjects: NonNullable<MotionAiScenePlan['requiredSubjects']> = rawRequiredSubjects
        .slice(0, 8)
        .filter((entry): entry is Record<string, unknown> => Boolean(entry && typeof entry === 'object'))
        .map((entry, sIdx) => {
          const concept = trimWordSafe(String(entry.semanticConcept ?? entry.label ?? entry.preferredAssetId ?? `subject-${sIdx + 1}`), 116);
          const rawPref = typeof entry.preferredAssetId === 'string' ? entry.preferredAssetId.trim() : '';
          const sem = rawPref
            ? resolveSemanticMotionAsset(rawPref)
            : resolveSemanticMotionAsset(concept);
          return {
            id: typeof entry.id === 'string' && entry.id.trim() ? entry.id.trim().slice(0, 76) : `subject-${idx + 1}-${sIdx + 1}`,
            label: trimWordSafe(String(entry.label ?? concept), 116),
            role: (entry.role === 'supporting' || entry.role === 'environment' ? entry.role : 'primary') as 'primary' | 'supporting' | 'environment',
            semanticConcept: concept,
            ...(sem.resolvedId ? { preferredAssetId: sem.resolvedId } : rawPref ? { preferredAssetId: rawPref.slice(0, 76) } : {}),
            ...(typeof entry.continuityEntityId === 'string' && entry.continuityEntityId.trim() ? { continuityEntityId: entry.continuityEntityId.trim().slice(0, 76) } : {}),
            ...(typeof entry.mustAnimate === 'boolean' ? { mustAnimate: entry.mustAnimate } : {}),
            ...(typeof entry.behavior === 'string' && VALID_BEHAVIORS.has(entry.behavior)
              ? { behavior: entry.behavior as NonNullable<NonNullable<MotionAiScenePlan['requiredSubjects']>[number]['behavior']> }
              : {}),
            ...(typeof entry.count === 'number' && Number.isInteger(entry.count) ? { count: Math.max(1, Math.min(12, entry.count)) } : {}),
            ...(typeof entry.minAreaRatio === 'number' && Number.isFinite(entry.minAreaRatio) ? { minAreaRatio: Math.max(0.001, Math.min(0.8, entry.minAreaRatio)) } : {}),
          };
        });

      if (normalizedRequiredSubjects.length === 0) {
        if (isTrafficRoadContext) {
          const isBackwardWave = /\b(backward|backwards|ripple|shockwave|brake|braking|chain|slowdown|amplif)\b/i.test(sceneTextCorpus);
          const isSmoothFlow = /\b(smooth|steady|absorb|leaving\s+space|cushion|settle|even\s+spac)\b/i.test(sceneTextCorpus);
          normalizedRequiredSubjects.push({
            id: `vehicles-${idx + 1}`,
            label: 'Highway vehicles',
            role: 'primary',
            semanticConcept: 'cars on highway road',
            preferredAssetId: 'vehicle-car',
            mustAnimate: true,
            behavior: isBackwardWave ? 'braking-wave' : isSmoothFlow ? 'smooth-flow' : 'convoy-flow',
            count: isBackwardWave ? 5 : 4,
            minAreaRatio: 0.012,
          });
        } else if (resolvedIllustrationPreset) {
          normalizedRequiredSubjects.push({
            id: `subject-${idx + 1}-1`,
            label: resolvedIllustrationPreset.replace(/-/g, ' '),
            role: 'primary',
            semanticConcept: resolvedIllustrationPreset,
            preferredAssetId: resolvedIllustrationPreset,
            mustAnimate: true,
            behavior: 'reveal',
          });
        }
      }

      const rawEnvSpec = s.environmentSpec && typeof s.environmentSpec === 'object'
        ? (s.environmentSpec as Record<string, unknown>)
        : null;
      const normalizedEnvSpec: MotionAiScenePlan['environmentSpec'] | undefined = rawEnvSpec && typeof rawEnvSpec.setting === 'string' && rawEnvSpec.setting.trim()
        ? {
            setting: trimWordSafe(rawEnvSpec.setting, 156),
            ...(['none', 'road', 'ground', 'desk', 'water', 'space'].includes(String(rawEnvSpec.groundPlane))
              ? { groundPlane: rawEnvSpec.groundPlane as NonNullable<MotionAiScenePlan['environmentSpec']>['groundPlane'] }
              : {}),
            ...(typeof rawEnvSpec.roadCorridor === 'boolean' ? { roadCorridor: rawEnvSpec.roadCorridor } : {}),
            ...(typeof rawEnvSpec.laneCount === 'number' && Number.isInteger(rawEnvSpec.laneCount)
              ? { laneCount: Math.max(1, Math.min(4, rawEnvSpec.laneCount)) }
              : {}),
            ...(typeof rawEnvSpec.required === 'boolean' ? { required: rawEnvSpec.required } : {}),
          }
        : isTrafficRoadContext
          ? {
              setting: 'multi-lane highway corridor',
              groundPlane: 'road',
              roadCorridor: true,
              laneCount: 2,
              required: true,
            }
          : undefined;

      const rawVisualAcceptance = s.visualAcceptance && typeof s.visualAcceptance === 'object'
        ? (s.visualAcceptance as Record<string, unknown>)
        : null;
      const normalizedVisualAcceptance: MotionAiScenePlan['visualAcceptance'] | undefined = rawVisualAcceptance
        ? {
            ...(typeof rawVisualAcceptance.requireAllPrimarySubjects === 'boolean'
              ? { requireAllPrimarySubjects: rawVisualAcceptance.requireAllPrimarySubjects }
              : {}),
            ...(typeof rawVisualAcceptance.requireSubjectMotion === 'boolean'
              ? { requireSubjectMotion: rawVisualAcceptance.requireSubjectMotion }
              : {}),
            ...(Array.isArray(rawVisualAcceptance.forbiddenAssetIds)
              ? {
                  forbiddenAssetIds: rawVisualAcceptance.forbiddenAssetIds
                    .filter((x): x is string => typeof x === 'string' && Boolean(x.trim()))
                    .slice(0, 16)
                    .map(x => x.trim().slice(0, 76)),
                }
              : {}),
          }
        : isTrafficRoadContext
          ? {
              requireAllPrimarySubjects: true,
              requireSubjectMotion: true,
              forbiddenAssetIds: ['orbital-satellite', 'jet-727', 'control-tower'],
            }
          : undefined;

      return {
        id: typeof s.id === 'string' && s.id.trim() ? s.id.trim().slice(0, 36) : `beat-${idx + 1}`,
        title: typeof s.title === 'string' && s.title.trim() ? trimWordSafe(s.title, 88) : `Scene ${idx + 1}`,
        kicker: typeof s.kicker === 'string' ? trimWordSafe(s.kicker, 56) : `ACT ${String(idx + 1).padStart(2, '0')}`,
        durationMs: sceneDurMs,
        archetype: idx === (rawScenes.length ? Math.min(rawScenes.length, 24) : sceneCount) - 1 ? 'cinematic-finale' : validArchetype,
        narration: typeof s.narration === 'string' && s.narration.trim().length >= 4
          ? s.narration.trim().slice(0, 1150)
          : brief.prompt.slice(0, 240),
        captionText: typeof s.captionText === 'string' && s.captionText.trim().length >= 2
          ? trimWordSafe(s.captionText, 220)
          : typeof s.title === 'string'
            ? trimWordSafe(s.title, 140)
            : `Scene ${idx + 1}`,
        visualDirection: typeof s.visualDirection === 'string' && s.visualDirection.trim().length >= 4
          ? s.visualDirection.trim().slice(0, 780)
          : `Compose scene ${idx + 1} in ${style.name} visual grammar with clear focal hierarchy.`,
        animationDirection: typeof s.animationDirection === 'string' ? s.animationDirection.trim().slice(0, 280) : undefined,
        cameraMove: mapCameraMove(s.cameraMove, style.cameraLanguage.defaultPreset),
        transition: mapTransition(
          s.transition,
          idx === 0 ? 'none' : style.transitions[idx % style.transitions.length] || 'fade',
        ),
        visualModality: typeof s.visualModality === 'string' && VALID_VISUAL_MODALITIES.has(s.visualModality) ? s.visualModality as MotionAiScenePlan['visualModality'] : undefined,
        requiredAssets: Array.isArray(s.requiredAssets)
          ? s.requiredAssets.filter((x): x is string => typeof x === 'string').slice(0, 6).map(x => x.slice(0, 76))
          : [],
        characterId: typeof s.characterId === 'string' ? s.characterId.slice(0, 36) : undefined,
        characterPose: mapCharacterPose(s.characterPose),
        characterExpression: mapCharacterExpression(s.characterExpression),
        cutawayStrata: normalizeCutawayStrata(s.cutawayStrata, style.palette.accent),
        fluidLevel: normalizedFluid,
        metricLabel: typeof s.metricLabel === 'string' ? trimWordSafe(s.metricLabel, 56) : undefined,
        metricFrom: typeof s.metricFrom === 'number' && Number.isFinite(s.metricFrom) ? s.metricFrom : undefined,
        metricTo: typeof s.metricTo === 'number' && Number.isFinite(s.metricTo) ? s.metricTo : undefined,
        metricUnit: typeof s.metricUnit === 'string' ? s.metricUnit.trim().slice(0, 20) : undefined,
        caliperMeasurement: typeof s.caliperMeasurement === 'string' ? s.caliperMeasurement.trim().slice(0, 30) : undefined,
        caliperLabel: typeof s.caliperLabel === 'string' ? trimWordSafe(s.caliperLabel, 44) : undefined,
        comparisonCards: normalizeComparisonCards(s.comparisonCards),
        chartData: normalizeChartData(s.chartData),
        checklistItems: normalizeChecklistItems(s.checklistItems),
        stampText: typeof s.stampText === 'string' ? trimWordSafe(s.stampText, 34) : undefined,
        useLightCone: normalizedLightCone,
        customSvgMarkup: typeof s.customSvgMarkup === 'string' ? sanitizeSvgMarkup(s.customSvgMarkup) || undefined : undefined,
        beats: normalizedBeats,
        environmentPreset:
          typeof s.environmentPreset === 'string' && VALID_ENVIRONMENTS.has(s.environmentPreset)
            ? (s.environmentPreset as MotionAiScenePlan['environmentPreset'])
            : undefined,
        timeOfDay:
          s.timeOfDay === 'day' ||
          s.timeOfDay === 'dusk' ||
          s.timeOfDay === 'night' ||
          s.timeOfDay === 'archival' ||
          s.timeOfDay === 'clinical'
            ? s.timeOfDay
            : s.timeOfDay === 'dawn'
              ? 'dusk'
              : undefined,
        illustrationPreset: resolvedIllustrationPreset,
        use3DVisual:
          typeof s.use3DVisual === 'string' && VALID_3D_VISUALS.has(s.use3DVisual)
            ? (s.use3DVisual as MotionAiScenePlan['use3DVisual'])
            : undefined,
        mapRegion:
          typeof s.mapRegion === 'string' && VALID_MAP_REGIONS.has(s.mapRegion)
            ? (s.mapRegion as MotionAiScenePlan['mapRegion'])
            : undefined,
        mapHighlights: normalizeMapHighlights(s.mapHighlights),
        mapRoutes: normalizeMapRoutes(s.mapRoutes, normalizedPins, style.palette.accent),
        mapPins: normalizedPins,
        timelineEvents: normalizeTimelineEvents(s.timelineEvents),
        evidenceCards: normalizeEvidenceCards(s.evidenceCards),
        titlePlacement:
          typeof s.titlePlacement === 'string' && VALID_TITLE_PLACEMENTS.has(s.titlePlacement)
            ? (s.titlePlacement as MotionAiScenePlan['titlePlacement'])
            : undefined,
        locationId: typeof s.locationId === 'string' ? trimWordSafe(s.locationId, 78) : undefined,
        lightingPreset: typeof s.lightingPreset === 'string' ? s.lightingPreset.slice(0, 80) : undefined,
        compositionLayout: typeof s.compositionLayout === 'string' ? s.compositionLayout.slice(0, 80) : undefined,
        particleSignature: typeof s.particleSignature === 'string' ? s.particleSignature.slice(0, 80) : undefined,
        continuesLocationFromPrev: s.continuesLocationFromPrev === true,
        heroObjectId: typeof s.heroObjectId === 'string' ? s.heroObjectId.slice(0, 80) : undefined,
        worldState: s.worldState && typeof s.worldState === 'object' && typeof (s.worldState as any).id === 'string'
          ? {
              id: (s.worldState as any).id.slice(0, 80),
              ...(typeof (s.worldState as any).locationId === 'string' ? { locationId: (s.worldState as any).locationId.slice(0, 80) } : {}),
              ...(VALID_ENVIRONMENTS.has((s.worldState as any).environmentPreset) ? { environmentPreset: (s.worldState as any).environmentPreset } : {}),
              ...(['day','dusk','night','archival','clinical'].includes((s.worldState as any).timeOfDay) ? { timeOfDay: (s.worldState as any).timeOfDay } : {}),
              ...(typeof (s.worldState as any).weather === 'string' ? { weather: (s.worldState as any).weather.slice(0, 80) } : {}),
              ...(typeof (s.worldState as any).atmosphere === 'string' ? { atmosphere: (s.worldState as any).atmosphere.slice(0, 160) } : {}),
              ...(Array.isArray((s.worldState as any).persistentDetails) ? { persistentDetails: (s.worldState as any).persistentDetails.filter((v: unknown): v is string => typeof v === 'string').slice(0, 24).map((v: string) => v.slice(0, 160)) } : {}),
            }
          : undefined,
        continuity: (() => {
          if (!s.continuity || typeof s.continuity !== 'object' || Array.isArray(s.continuity)) return undefined;
          const rawCont = s.continuity as Record<string, unknown>;
          const toVec3 = (val: unknown): [number, number, number] | undefined => {
            if (!Array.isArray(val) || val.length !== 3) return undefined;
            const nums = val.map(Number);
            return nums.every(Number.isFinite) ? [nums[0], nums[1], nums[2]] : undefined;
          };
          const rawCharStates = Array.isArray(rawCont.characterStates)
            ? rawCont.characterStates
            : rawCont.characterStates && typeof rawCont.characterStates === 'object'
              ? Object.entries(rawCont.characterStates as Record<string, unknown>).map(([k, v]) =>
                  v && typeof v === 'object' ? { characterId: k, ...(v as Record<string, unknown>) } : { characterId: k },
                )
              : [];
          const characterStates = rawCharStates
            .filter((entry): entry is Record<string, unknown> => Boolean(entry && typeof entry === 'object'))
            .slice(0, 12)
            .map((entry, idx2) => ({
              characterId: typeof entry.characterId === 'string' && entry.characterId.trim()
                ? entry.characterId.trim().slice(0, 80)
                : `char-${idx2 + 1}`,
              ...(mapCharacterPose(entry.pose) ? { pose: mapCharacterPose(entry.pose) } : {}),
              ...(mapCharacterExpression(entry.expression) ? { expression: mapCharacterExpression(entry.expression) } : {}),
              ...(typeof entry.wardrobe === 'string' && ['casual', 'professional', 'workwear', 'lab-coat', 'uniform', 'traditional'].includes(entry.wardrobe)
                ? { wardrobe: entry.wardrobe as 'casual' | 'professional' | 'workwear' | 'lab-coat' | 'uniform' | 'traditional' }
                : {}),
              ...(typeof entry.identitySeed === 'number' && Number.isInteger(entry.identitySeed) && entry.identitySeed >= 0
                ? { identitySeed: Math.min(2_147_483_647, entry.identitySeed) }
                : {}),
              ...(toVec3(entry.position) ? { position: toVec3(entry.position) } : {}),
              ...(entry.facing === 'left' || entry.facing === 'right' ? { facing: entry.facing as 'left' | 'right' } : {}),
            }));

          const rawObjStates = Array.isArray(rawCont.objectStates)
            ? rawCont.objectStates
            : rawCont.objectStates && typeof rawCont.objectStates === 'object'
              ? Object.entries(rawCont.objectStates as Record<string, unknown>).map(([k, v]) =>
                  v && typeof v === 'object' ? { objectId: k, ...(v as Record<string, unknown>) } : { objectId: k },
                )
              : [];
          const objectStates = rawObjStates
            .filter((entry): entry is Record<string, unknown> => Boolean(entry && typeof entry === 'object'))
            .slice(0, 24)
            .map((entry, idx2) => ({
              objectId: typeof entry.objectId === 'string' && entry.objectId.trim()
                ? entry.objectId.trim().slice(0, 80)
                : `obj-${idx2 + 1}`,
              ...(typeof entry.assetId === 'string' && entry.assetId.trim() ? { assetId: entry.assetId.trim().slice(0, 80) } : {}),
              ...(toVec3(entry.position) ? { position: toVec3(entry.position) } : {}),
              ...(toVec3(entry.rotation) ? { rotation: toVec3(entry.rotation) } : {}),
              ...(toVec3(entry.scale) ? { scale: toVec3(entry.scale) } : {}),
              ...(entry.visibility === 'visible' || entry.visibility === 'hidden' || entry.visibility === 'offscreen'
                ? { visibility: entry.visibility as 'visible' | 'hidden' | 'offscreen' }
                : {}),
              ...(typeof entry.condition === 'string' && entry.condition.trim() ? { condition: entry.condition.trim().slice(0, 160) } : {}),
            }));

          const normalized: NonNullable<MotionAiScenePlan['continuity']> = {
            ...(characterStates.length ? { characterStates } : {}),
            ...(objectStates.length ? { objectStates } : {}),
            ...(typeof rawCont.worldStateId === 'string' && rawCont.worldStateId.trim() ? { worldStateId: rawCont.worldStateId.trim().slice(0, 80) } : {}),
            ...(typeof rawCont.preserveFromPreviousScene === 'boolean' ? { preserveFromPreviousScene: rawCont.preserveFromPreviousScene } : {}),
          };
          return Object.keys(normalized).length ? normalized : undefined;
        })(),
        ...(normalizedRequiredSubjects.length ? { requiredSubjects: normalizedRequiredSubjects } : {}),
        ...(normalizedEnvSpec ? { environmentSpec: normalizedEnvSpec } : {}),
        ...(normalizedVisualAcceptance ? { visualAcceptance: normalizedVisualAcceptance } : {}),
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
  const rawVision = (raw.creativeVision && typeof raw.creativeVision === 'object' ? raw.creativeVision : null) as Record<string, unknown> | null;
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
          hairStyle: typeof ch.hairStyle === 'string' && ['short', 'curly', 'long', 'headwrap', 'bald'].includes(ch.hairStyle) ? ch.hairStyle as MotionAiStoryboard['productionBible']['characters'][number]['hairStyle'] : 'short',
          bodyType: typeof ch.bodyType === 'string' && ['slim', 'average', 'broad'].includes(ch.bodyType) ? ch.bodyType as MotionAiStoryboard['productionBible']['characters'][number]['bodyType'] : 'average',
          wardrobe: typeof ch.wardrobe === 'string' && ['casual', 'professional', 'workwear', 'lab-coat', 'uniform', 'traditional'].includes(ch.wardrobe) ? ch.wardrobe as MotionAiStoryboard['productionBible']['characters'][number]['wardrobe'] : 'casual',
          identitySeed: typeof ch.identitySeed === 'number' && Number.isInteger(ch.identitySeed) ? Math.max(0, Math.min(2_147_483_647, ch.identitySeed)) : i + 1,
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
          hairStyle: 'short' as const,
          bodyType: 'average' as const,
          wardrobe: 'professional' as const,
          identitySeed: 1,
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
    pacingProfile: brief.pacingProfile,
    aspectRatio: brief.aspectRatio,
    width: safeExport.width,
    height: safeExport.height,
    fps: safeExport.fps,
    language: brief.language,
    sourceStoryId: brief.sourceStoryId,
    sourceAccuracyNote: brief.sourceAccuracyNote,
    ...(brief.flagshipEditorialMode ? { flagshipEditorialMode: true } : {}),
    creativeVision: rawVision
      ? {
          narrativeConcept: typeof rawVision.narrativeConcept === 'string' ? rawVision.narrativeConcept.slice(0, 310) : brief.prompt.slice(0, 200),
          targetAudience: typeof rawVision.targetAudience === 'string' ? rawVision.targetAudience.slice(0, 150) : undefined,
          visualApproach: typeof rawVision.visualApproach === 'string' ? rawVision.visualApproach.slice(0, 310) : `${style.name} with multi-beat visual progression`,
          pacingProfile: brief.pacingProfile,
          retentionArc: typeof rawVision.retentionArc === 'string' ? rawVision.retentionArc.slice(0, 270) : undefined,
          typographyDirection: typeof rawVision.typographyDirection === 'string' ? rawVision.typographyDirection.slice(0, 190) : undefined,
          soundscapeDirection: typeof rawVision.soundscapeDirection === 'string' ? rawVision.soundscapeDirection.slice(0, 210) : undefined,
          genre: typeof rawVision.genre === 'string' ? rawVision.genre.slice(0, 80) : undefined,
        }
      : {
          narrativeConcept: brief.prompt.slice(0, 240),
          visualApproach: `${style.name} — multi-plane environments, beat-timed camera choreography, and authentic visual storytelling`,
          pacingProfile: brief.pacingProfile,
          retentionArc: 'Opening Hook → Visual Escalation → Core Mechanism/Proof → Memorable Closing Takeaway',
        },
    productionBible: {
      palette: normalizePaletteColors(rawBible.palette, [style.palette.bgPrimary, style.palette.accent, style.palette.accentSecondary, style.palette.textPrimary]),
      lighting: typeof rawBible.lighting === 'string' ? rawBible.lighting.slice(0, 220) : `${style.colorGrade} lighting with controlled focal contrast`,
      cameraMotif: typeof rawBible.cameraMotif === 'string' ? rawBible.cameraMotif.slice(0, 220) : `${style.cameraLanguage.defaultPreset} with multi-plane parallax`,
      soundDesign: typeof rawBible.soundDesign === 'string' ? rawBible.soundDesign.slice(0, 220) : style.soundDesignCue,
      characters,
    },
    scenes,
    usageEstimate: {
      model,
      estimatedCalls: 1 + Math.min(4, Math.ceil(scenes.length / 2)),
      estimatedTokens: 3800 + scenes.length * 780,
      costNotice: `Uses standard Gemini reasoning tokens (${model}) only. Zero external AI video-generation API fees.`,
      exportBudgetRatio: safeExport.budgetUsageRatio,
      exportBudgetNote: safeExport.note,
    },
  };

  const normalizedStoryboard = MotionAiStoryboardSchema.parse(candidate);
  const variedStoryboard = {
    ...normalizedStoryboard,
    scenes: varyRepeatedCameraMoves(normalizedStoryboard.scenes, brief.visualVariationSeed ?? 0),
  };
  const diversity = scoreMotionStoryboardDiversity(variedStoryboard, brief.recentVisualFingerprints ?? []);
  return MotionAiStoryboardSchema.parse({
    ...variedStoryboard,
    visualDiversityScore: diversity.score,
    visualFingerprint: diversity.fingerprint,
  });
}

/**
 * Step 1: Gemini Creative Director generates a structured, beat-directed storyboard & production bible.
 */
export async function generateMotionStoryboardWithGemini(
  briefInput: MotionAiBrief,
  options: { client?: GeminiClientLike; model?: string; bypassCache?: boolean } = {},
): Promise<{ storyboard: MotionAiStoryboard; cached: boolean }> {
  const brief = MotionAiBriefSchema.parse(briefInput);
  const cacheKey = hashBrief(brief);
  const now = Date.now();
  // Expire stale entries on every lookup so an idle process cannot retain dead storyboards indefinitely.
  for (const [key, entry] of STORYBOARD_CACHE) {
    if (now - entry.createdAt >= STORYBOARD_CACHE_TTL_MS) STORYBOARD_CACHE.delete(key);
  }
  const existing = STORYBOARD_CACHE.get(cacheKey);
  if (!options.bypassCache && existing) {
    // Refresh insertion order to make the bounded cache LRU rather than FIFO.
    STORYBOARD_CACHE.delete(cacheKey);
    STORYBOARD_CACHE.set(cacheKey, existing);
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

  const sceneTarget = Math.max(5, Math.min(24, Math.round(brief.durationSec / 12)));
  const isWidescreen = brief.aspectRatio === '16:9' || brief.aspectRatio === '21:9';
  const userPrompt = [
    `USER VIDEO BRIEF:\n${brief.prompt}`,
    `TARGET PRODUCTION PARAMETERS:`,
    `- Target Duration: ${brief.durationSec} seconds across ${sceneTarget} purposeful scenes`,
    `- REQUIRED SCENE COUNT: EXACTLY ${sceneTarget} distinct narrative scenes. Each must introduce a new story development; never substitute multiple visual beats or subtitle changes for additional scenes.`,
    `- Native Format: ${brief.aspectRatio} (${isWidescreen ? 'Widescreen cinematic rule-of-thirds staging, horizontal timelines, left/right focal asymmetry' : 'Vertical mobile-native depth planes, upper-middle hero focal subject, clean lower-safe subtitles'})`,
    `- Pacing Profile: ${brief.pacingProfile} | Language: ${brief.language} | Tone: ${brief.narrationTone}`,
    `- Visual Style Direction: ${style.name} (${style.summary})`,
    `- Visual variation seed: ${brief.visualVariationSeed}. Keep story facts, recurring characters, hero objects and continuous locations fixed; vary only motivated cinematography.`,
    brief.recentVisualFingerprints?.length ? `- Recent visual fingerprints (enum IDs only; avoid repeating their composition/camera grammar when relevance permits): ${JSON.stringify(brief.recentVisualFingerprints.slice(0, 5))}` : '',
    brief.customStylePrompt ? `- Custom Style Instructions: ${brief.customStylePrompt}` : '',
    brief.referenceNotes ? `- User Reference Notes: ${brief.referenceNotes}` : '',
    brief.sourceAccuracyNote ? `- Mandatory Factual / Domain Accuracy Constraints: ${brief.sourceAccuracyNote}` : '',
    `RETURN ONLY JSON with exact top-level keys:`,
    `- title, hook, logline`,
    `- creativeVision { narrativeConcept, targetAudience, visualApproach, pacingProfile, retentionArc, typographyDirection, soundscapeDirection, genre? }`,
    `- productionBible { palette: ["#hex1","#hex2","#hex3","#hex4"], lighting, cameraMotif, soundDesign, characters: [{ id, name, role, style, primaryColor, secondaryColor, accentColor, prop, hairStyle, bodyType, wardrobe, identitySeed }] }`,
    `- scenes[] where EACH scene has:`,
    `  - id, title (2-6 punchy words), kicker, durationMs, archetype (EXACTLY ONE OF: hero-hook | character-explainer | cutaway-cross-section | comparison-split | process-flow | data-telemetry | map-corridor | cinematic-finale), narration, captionText (10-18 words), visualDirection, animationDirection`,
    `  - cameraMove (camera-push-in|camera-pan|camera-pull-out|camera-orbit), transition (none|fade|wipe-left|slide-up|zoom-cut|page-turn|flash-flare|iris-wipe|whip-pan|grid-zoom|match-dissolve)`,
    `  - visualModality? (photography|video-footage|realistic-3d|scientific-visualization|illustration|data-visualization|typography|procedural). Choose the modality that best serves the actual scene; never label a generic primitive as realistic 3D or use data graphics without evidence.`,
    `  - environmentPreset? (archival-desk|city-skyline|coastal-horizon|clinical-lab|chamber-hall|industrial-grid|mountain-valley|night-storm|studio-cyclorama|historical-town|microscopic-field|orbital-space|home-interior|office-interior|classroom|hospital-room|factory-floor|rural-landscape|underwater-depth|abstract-field|isometric-world), timeOfDay? (day|dusk|night|archival|clinical), illustrationPreset? (${[...VALID_ILLUSTRATIONS].join('|')}), use3DVisual? (${[...VALID_3D_VISUALS].join('|')})`,
    `  - requiredSubjects?: [{ id, label, role: "primary"|"supporting"|"environment", semanticConcept, preferredAssetId?, mustAnimate?, behavior?: "static"|"move-forward"|"braking-wave"|"convoy-flow"|"smooth-flow"|"orbit"|"interact"|"reveal", count?, minAreaRatio? }]`,
    `  - environmentSpec?: { setting, groundPlane?: "none"|"road"|"ground"|"desk"|"water"|"space", roadCorridor?: boolean, laneCount?: 1..4, required?: boolean }`,
    `  - visualAcceptance?: { requireAllPrimarySubjects?: boolean, requireSubjectMotion?: boolean, forbiddenAssetIds?: string[] }`,
    `  - mapRegion? (world|africa|west-africa|europe|americas|middle-east|south-asia|pacific-corridor|north-america-pnw), mapHighlights?: [{ code: "US", label: "United States", fill?: "#..." }], mapPins?: [{ lon, lat, label, sublabel? }], mapRoutes?: [{ fromLon, fromLat, toLon, toLat, label?, color? }]`,
    `  - cutawayStrata?: [{ label, sublabel?, color: "#...", ratio: 0.25, pattern?: "solid"|"rock"|"water"|"circuit"|"grid"|"organic" }], fluidLevel? (0.0 to 1.0), caliperMeasurement?, caliperLabel?`,
    `  - evidenceCards?: [{ title, subtitle, illustrationPreset? }], comparisonCards?: [{ title, detail, badge?, color? }], chartData?: [{ label, value: number, color? }], checklistItems?: [{ text, status: "done"|"fail"|"pending" }], timelineEvents?: [{ date, label, highlight? }], metricLabel?, metricFrom?, metricTo?, metricUnit?, stampText?, useLightCone? (none|flashlight|vertical-shaft|radial-glow), titlePlacement? (editorial-top|lower-third-accent|integrated-left|kinetic-center|minimal-whisper), lightingPreset?, compositionLayout?, particleSignature?, continuesLocationFromPrev?, heroObjectId?, worldState?: { id, locationId?, environmentPreset?, timeOfDay?, weather?, atmosphere?, persistentDetails? }, continuity?: { characterStates?, objectStates?, worldStateId?, preserveFromPreviousScene? }`, 
    `  - beats[] (3 to 5 timed visual beats per scene with id, startOffsetMs, durationMs, purpose: establish|escalate|reveal|action|detail|contrast|payoff|transition, shotType: wide|medium|close-up|insert|overhead|split, cameraAction: push-in|pull-out|pan-left|pan-right|reframe-up|reframe-down|punch-in|settle, visualEvent, subjectFocus, onScreenText?, captionChunk?, characterPose?: idle|walk|run|sit|point|present|inspect|alert|carry|collaborate|react|celebrate|worry|relieved|determined|hand-over|interact, characterExpression?: neutral|curious|happy|concerned|surprised|focused|confused|confident|sad|relieved|determined, sfxCue?: whoosh|stamp-thud|typewriter|radar-ping|paper-flip|bass-hit|chime|ambient-swell, holdJustification?, threeAnimationBehaviors?: [{ type: orbit|float|rotate|pulse|path-follow|entrance|exit|explode, bounded type-specific parameters, optional startOffsetMs relative to this beat }]). Use 3D behaviors only when the scene has a meaningful 3D focal object; prefer one or two subtle behaviors over stacking effects.`,
  ]
    .filter(Boolean)
    .join('\n\n');

  const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [{ text: userPrompt }];
  const imagePart = extractInlineImagePart(brief.referenceImageDataUrl);
  if (imagePart) {
    parts.push({ text: 'Analyze the visual grammar (palette, lighting, framing, typography mood) of this attached reference image without copying it literally:' });
    parts.push(imagePart);
  }

  const { text: rawText, modelUsed } = await callMotionGeminiJson({
    client,
    primaryModel: model,
    parts,
    systemInstruction: buildStoryboardSystemInstruction(),
    thinkingLevel: 'medium',
  });

  if (!rawText || rawText.length > 260_000) {
    throw new Error('EMPTY_OR_OVERSIZED_AI_RESPONSE');
  }
  let parsedJson: Record<string, unknown>;
  try {
    parsedJson = JSON.parse(rawText) as Record<string, unknown>;
  } catch {
    throw new Error('INVALID_AI_JSON');
  }

  const rawScenes = Array.isArray(parsedJson.scenes) ? parsedJson.scenes : [];
  if (rawScenes.length !== sceneTarget) {
    throw new Error(`INVALID_STORY_SCENE_COUNT: expected ${sceneTarget} distinct scenes, received ${rawScenes.length}`);
  }

  const sceneText = rawScenes.map((entry, index) => {
    const scene = entry && typeof entry === 'object' ? entry as Record<string, unknown> : {};
    const normalize = (value: unknown) => typeof value === 'string'
      ? value.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()
      : '';
    return {
      index,
      title: normalize(scene.title),
      narration: normalize(scene.narration),
      visual: normalize(scene.visualDirection),
    };
  });
  for (let i = 0; i < sceneText.length; i += 1) {
    for (let j = i + 1; j < sceneText.length; j += 1) {
      const a = sceneText[i];
      const b = sceneText[j];
      if (a.title && a.title === b.title) {
        throw new Error(`REPEATED_STORY_SCENE_TITLE: scenes ${i + 1} and ${j + 1} share "${a.title}"`);
      }
      if (a.narration && a.narration === b.narration) {
        throw new Error(`REPEATED_STORY_SCENE_NARRATION: scenes ${i + 1} and ${j + 1} repeat the same narration`);
      }
      if (a.visual && a.visual === b.visual) {
        throw new Error(`REPEATED_STORY_SCENE_VISUAL: scenes ${i + 1} and ${j + 1} repeat the same visual direction`);
      }
    }
  }

  const storyboard = normalizeStoryboardPayload(parsedJson, brief, modelUsed);
  STORYBOARD_CACHE.delete(cacheKey);
  STORYBOARD_CACHE.set(cacheKey, { storyboard, createdAt: Date.now() });
  while (STORYBOARD_CACHE.size > 60) {
    const leastRecentlyUsed = STORYBOARD_CACHE.keys().next().value;
    if (!leastRecentlyUsed) break;
    STORYBOARD_CACHE.delete(leastRecentlyUsed);
  }

  return { storyboard, cached: false };
}

/**
 * Step 2: Optional per-scene Gemini procedural SVG enrichment for bespoke editorial diagrams & illustrations.
 * Aspect-aware (640x400 widescreen vs 480x520 vertical), strictly sanitized, graceful fallback.
 */
async function generateSceneProceduralSvg(
  scene: MotionAiScenePlan,
  storyboard: MotionAiStoryboard,
  options: { client: GeminiClientLike; model: string },
): Promise<string | undefined> {
  if (scene.customSvgMarkup) {
    return sanitizeSvgMarkup(scene.customSvgMarkup) || undefined;
  }
  if (
    scene.archetype === 'map-corridor' ||
    scene.archetype === 'data-telemetry' ||
    (scene.use3DVisual && scene.use3DVisual !== 'none')
  ) {
    return undefined;
  }
  const palette = storyboard.productionBible.palette.join(', ');
  const isWide = storyboard.width > storyboard.height;
  const viewBox = isWide ? '0 0 640 400' : '0 0 480 440';
  const prompt = [
    `Craft a layered, cinematic editorial vector illustration in SVG (viewBox="${viewBox}") for a Motion Studio documentary scene.`,
    `Scene Title: ${scene.title}`,
    `Visual Direction: ${scene.visualDirection}`,
    `Style: ${storyboard.resolvedStyleName} | Palette: ${palette}`,
    `Design Craft: Build foreground, midground, and lighting depth using linear/radial gradients, crisp architectural or anatomical silhouettes, subtle rim highlights, and clean graphic storytelling — avoid generic clipart or big walls of text.`,
    `Strict Security Rules: Use ONLY clean SVG elements (<rect>, <circle>, <ellipse>, <path>, <polygon>, <polyline>, <line>, <g>, <text>, <defs>, <linearGradient>, <radialGradient>, <stop>). NO <script>, NO <style>, NO external images, NO <foreignObject>. Keep SVG under 5500 characters. Return ONLY JSON: {"svg":"<svg ...>...</svg>"}.`,
  ].join('\n');

  const { text } = await callMotionGeminiJson({
    client: options.client,
    primaryModel: options.model,
    parts: [{ text: prompt }],
    thinkingLevel: 'low',
  });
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

  const { text } = await callMotionGeminiJson({
    client,
    primaryModel: model,
    parts: [{ text: revisionPrompt }],
    thinkingLevel: 'low',
  });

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
    const parsed: unknown = JSON.parse(text);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new Error('INVALID_AI_JSON');
    }
    patch = parsed as typeof patch;
  } catch {
    throw new Error('INVALID_AI_JSON');
  }

  const VALID_REV_TRANSITIONS = new Set([
    'none', 'fade', 'wipe-left', 'slide-up', 'zoom-cut',
    'page-turn', 'flash-flare', 'iris-wipe', 'whip-pan', 'grid-zoom', 'match-dissolve',
  ]);
  const VALID_REV_BG_KINDS = new Set(['solid', 'gradient', 'paper', 'grid', 'blueprint', 'cinema-dark']);
  const VALID_REV_COLOR_GRADES = new Set([
    'none', 'warm-documentary', 'cool-tech', 'noir-contrast', 'teal-orange', 'archival-sepia', 'anime-vibrant',
  ]);
  const VALID_REV_TEXTURES = new Set(['none', 'paper-grain', 'film-grain', 'halftone-dots', 'scanlines', 'blueprint-grid']);
  const VALID_REV_REVEAL_MODES = new Set(['instant', 'typewriter', 'word', 'karaoke', 'selection-box', 'neon-beat', 'redacted-scramble']);
  const VALID_REV_POSES = new Set(['idle', 'wave', 'point', 'think', 'walk', 'celebrate', 'present']);
  const VALID_REV_EXPRESSIONS = new Set(['neutral', 'happy', 'curious', 'surprised', 'serious', 'focused']);

  const styleOverride =
    typeof patch.applyStyleId === 'string' && patch.applyStyleId.trim()
      ? resolveMotionStyleSpec({ primaryStyleId: patch.applyStyleId.trim() })
      : null;
  const rawScenePatches = Array.isArray(patch.scenePatches) ? patch.scenePatches : [];
  const patchByScene = new Map(
    rawScenePatches
      .filter((p): p is NonNullable<typeof patch.scenePatches>[number] => Boolean(p && typeof p === 'object' && typeof p.sceneId === 'string'))
      .map(p => [p.sceneId, p]),
  );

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

    const rawLayerPatches = Array.isArray(sp?.layerPatches) ? sp.layerPatches : [];
    const layerPatchMap = new Map(
      rawLayerPatches
        .filter((lp): lp is NonNullable<typeof rawLayerPatches>[number] => Boolean(lp && typeof lp === 'object' && typeof lp.layerId === 'string'))
        .map(lp => [lp.layerId, lp]),
    );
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
        if (typeof lp.color === 'string' && lp.color.trim()) next.color = lp.color.trim().slice(0, 40);
        if (typeof lp.backgroundColor === 'string' && lp.backgroundColor.trim()) next.backgroundColor = lp.backgroundColor.trim().slice(0, 40);
        if (typeof lp.opacity === 'number' && Number.isFinite(lp.opacity)) next.opacity = Math.max(0, Math.min(1, lp.opacity));
        if (typeof lp.visible === 'boolean') next.visible = lp.visible;
        if (next.textConfig) {
          const safeRevealMode =
            typeof lp.revealMode === 'string' && VALID_REV_REVEAL_MODES.has(lp.revealMode)
              ? (lp.revealMode as NonNullable<MotionScene['layers'][number]['textConfig']>['revealMode'])
              : undefined;
          next.textConfig = {
            ...next.textConfig,
            ...(typeof lp.textContent === 'string' ? { content: lp.textContent.slice(0, 600) } : {}),
            ...(typeof lp.fontSize === 'number' && Number.isFinite(lp.fontSize) ? { fontSize: Math.max(12, Math.min(140, lp.fontSize)) } : {}),
            ...(safeRevealMode ? { revealMode: safeRevealMode } : {}),
          };
        }
        if (next.characterConfig) {
          const safePose =
            typeof lp.characterPose === 'string' && VALID_REV_POSES.has(lp.characterPose)
              ? (lp.characterPose as NonNullable<MotionScene['layers'][number]['characterConfig']>['pose'])
              : undefined;
          const safeExpression =
            typeof lp.characterExpression === 'string' && VALID_REV_EXPRESSIONS.has(lp.characterExpression)
              ? (lp.characterExpression as NonNullable<MotionScene['layers'][number]['characterConfig']>['expression'])
              : undefined;
          next.characterConfig = {
            ...next.characterConfig,
            ...(safePose ? { pose: safePose } : {}),
            ...(safeExpression ? { expression: safeExpression } : {}),
          };
        }
        if (next.stampConfig && typeof lp.stampText === 'string' && lp.stampText.trim()) {
          next.stampConfig = { ...next.stampConfig, text: lp.stampText.trim().slice(0, 60) };
        }
      }
      return next;
    });

    const safeTransition =
      typeof sp?.transition === 'string' && VALID_REV_TRANSITIONS.has(sp.transition)
        ? (sp.transition as MotionScene['transition'])
        : undefined;
    const safeBgKind =
      typeof sp?.backgroundKind === 'string' && VALID_REV_BG_KINDS.has(sp.backgroundKind)
        ? (sp.backgroundKind as MotionScene['background']['kind'])
        : undefined;
    const safeColorGrade =
      typeof sp?.colorGrade === 'string' && VALID_REV_COLOR_GRADES.has(sp.colorGrade)
        ? (sp.colorGrade as NonNullable<MotionScene['effects']>['colorGrade'])
        : undefined;
    const safeTextureOverlay =
      typeof sp?.textureOverlay === 'string' && VALID_REV_TEXTURES.has(sp.textureOverlay)
        ? (sp.textureOverlay as NonNullable<MotionScene['effects']>['textureOverlay'])
        : undefined;

    const nextScene: MotionScene = {
      ...scene,
      name: typeof sp?.name === 'string' && sp.name.trim() ? sp.name.trim().slice(0, 110) : scene.name,
      durationMs:
        typeof sp?.durationMs === 'number' && Number.isFinite(sp.durationMs)
          ? Math.max(2000, Math.min(60_000, Math.round(sp.durationMs)))
          : scene.durationMs,
      transition: safeTransition ?? (styleOverride && idx > 0 ? styleOverride.transitions[idx % styleOverride.transitions.length] : scene.transition),
      background: {
        ...scene.background,
        kind: safeBgKind ?? styleOverride?.backgroundKind ?? scene.background.kind,
        color: typeof sp?.backgroundColor === 'string' && sp.backgroundColor.trim() ? sp.backgroundColor.trim().slice(0, 40) : (styleOverride?.palette.bgPrimary ?? scene.background.color),
        secondaryColor: typeof sp?.secondaryColor === 'string' && sp.secondaryColor.trim() ? sp.secondaryColor.trim().slice(0, 40) : (styleOverride?.palette.bgSecondary ?? scene.background.secondaryColor),
        grain: styleOverride ? styleOverride.grain : scene.background.grain,
      },
      effects:
        scene.effects ||
        safeColorGrade ||
        safeTextureOverlay ||
        styleOverride ||
        typeof sp?.vignette === 'number' ||
        typeof sp?.letterbox === 'boolean'
          ? {
              ...scene.effects,
              colorGrade: safeColorGrade ?? styleOverride?.colorGrade ?? scene.effects?.colorGrade,
              vignette:
                typeof sp?.vignette === 'number' && Number.isFinite(sp.vignette)
                  ? Math.max(0, Math.min(0.85, sp.vignette))
                  : styleOverride?.vignette ?? scene.effects?.vignette,
              letterbox: typeof sp?.letterbox === 'boolean' ? sp.letterbox : styleOverride?.letterbox ?? scene.effects?.letterbox,
              textureOverlay: safeTextureOverlay ?? styleOverride?.textureOverlay ?? scene.effects?.textureOverlay,
            }
          : scene.effects,
      layers: updatedLayers,
    };
    if (JSON.stringify(nextScene) !== JSON.stringify(scene)) changedScenes += 1;
    return nextScene;
  });

  if (changedScenes === 0) {
    const validatedUnchanged = validateAndNormalizeMotionProject(project);
    return {
      project: validatedUnchanged.project,
      summary: typeof patch.summary === 'string' && patch.summary.trim()
        ? patch.summary.trim().slice(0, 380)
        : 'No matching scenes or layers were modified by this revision request.',
      changedScenes: 0,
      preservedLayers,
      warnings: [
        ...validatedUnchanged.warnings,
        'AI revision did not produce changes matching the selected scope.',
      ],
    };
  }

  const now = new Date().toISOString();
  const summary =
    typeof patch.summary === 'string' && patch.summary.trim()
      ? patch.summary.trim()
      : `Applied AI revision across ${changedScenes} scene${changedScenes === 1 ? '' : 's'}.`;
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
  workerId: string;
  leaseExpiresAt: string | null;
  heartbeatAt: string;
  retryCount: number;
  maxRetries: number;
  checkpointSceneIndex: number;
  sceneRetryCounts: Record<string, number>;
  cancelRequestedAt: string | null;
}

class MotionAiJobManager {
  private jobs = new Map<string, InternalAiJob>();
  private activeJobs = new Set<string>();
  private persistQueues = new Map<string, Promise<void>>();
  private readonly workerId = `${process.env.HOSTNAME || 'motion-ai'}-${process.pid}`;
  private newWorkerId(): string { return `${this.workerId}-${crypto.randomBytes(8).toString('hex')}`; }
  private toStored(item: InternalAiJob): StoredMotionAiJob { return { userId: item.userId, brief: item.brief, snapshot: item.snapshot, workerId: item.workerId, leaseExpiresAt: item.leaseExpiresAt, heartbeatAt: item.heartbeatAt, retryCount: item.retryCount, maxRetries: item.maxRetries, checkpointSceneIndex: item.checkpointSceneIndex, sceneRetryCounts: item.sceneRetryCounts, cancelRequestedAt: item.cancelRequestedAt }; }
  private async persist(item: InternalAiJob): Promise<void> {
    const jobId = item.snapshot.id;
    const previous = this.persistQueues.get(jobId) ?? Promise.resolve();
    const pending = previous.catch(() => undefined).then(async () => {
      item.heartbeatAt = new Date().toISOString();
      await updateDurableMotionAiJob(this.toStored(item));
    });
    this.persistQueues.set(jobId, pending);
    try {
      await pending;
    } finally {
      if (this.persistQueues.get(jobId) === pending) this.persistQueues.delete(jobId);
    }
  }
  private async refreshCancellation(item: InternalAiJob): Promise<boolean> {
    const durable = await getDurableMotionAiJob(item.userId, item.snapshot.id);
    if (!durable || durable.cancelRequestedAt || durable.snapshot.status === 'cancelled') {
      item.cancelled = true;
      if (durable) { item.cancelRequestedAt = durable.cancelRequestedAt; item.snapshot = { ...durable.snapshot }; }
      return true;
    }
    if (durable.workerId !== item.workerId) { item.cancelled = true; return true; }
    return false;
  }

  async createJob(
    userId: string,
    brief: MotionAiBrief,
    preapprovedStoryboard?: MotionAiStoryboard,
    options: { enrichSvgWithGemini?: boolean; client?: GeminiClientLike; model?: string } = {},
  ): Promise<MotionAiJobSnapshot> {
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
    const internal: InternalAiJob = { userId, snapshot, brief, cancelled: false, workerId: this.newWorkerId(), leaseExpiresAt: null, heartbeatAt: now, retryCount: 0, maxRetries: 3, checkpointSceneIndex: 0, sceneRetryCounts: {}, cancelRequestedAt: null };
    await createDurableMotionAiJob(this.toStored(internal));
    this.jobs.set(id, internal);
    this.pruneOldJobs();
    void this.runJob(internal, options);
    return { ...snapshot };
  }

  async recoverExpiredJobs(): Promise<number> {
    const candidates = await listRecoverableDurableMotionAiJobs(20);
    let scheduled = 0;
    for (const stored of candidates) {
      const jobId = stored.snapshot.id;
      if (this.activeJobs.has(jobId)) continue;
      const item = await this.loadLocalJob(stored.userId, jobId);
      if (!item || this.activeJobs.has(jobId)) continue;
      item.workerId = this.newWorkerId();
      item.leaseExpiresAt = null;
      item.retryCount = stored.retryCount + 1;
      void this.runJob(item, {});
      scheduled += 1;
    }
    return scheduled;
  }

  async getJob(userId: string, jobId: string): Promise<MotionAiJobSnapshot | null> {
    const durable = await getDurableMotionAiJob(userId, jobId);
    if (!durable) return null;
    const local = this.jobs.get(jobId);
    if (local?.userId === userId) {
      local.snapshot = { ...durable.snapshot };
      local.cancelRequestedAt = durable.cancelRequestedAt;
      local.cancelled = Boolean(durable.cancelRequestedAt) || durable.snapshot.status === 'cancelled';
      local.leaseExpiresAt = durable.leaseExpiresAt;
    }
    if (!['completed', 'failed', 'cancelled'].includes(durable.snapshot.status) && (!durable.leaseExpiresAt || Date.parse(durable.leaseExpiresAt) <= Date.now()) && durable.retryCount >= durable.maxRetries) {
      const exhausted = await this.loadLocalJob(userId, jobId);
      if (exhausted) {
        const failureWorkerId = this.newWorkerId();
        const failureLease = await claimDurableMotionAiJob(userId, jobId, failureWorkerId, 90_000);
        if (failureLease) {
          exhausted.workerId = failureWorkerId;
          exhausted.leaseExpiresAt = failureLease.leaseExpiresAt;
          exhausted.snapshot.status = 'failed';
          exhausted.snapshot.stepLabel = 'Production worker retries exhausted';
          exhausted.snapshot.error = 'WORKER_STALLED: production could not resume after the configured retry limit.';
          exhausted.snapshot.updatedAt = new Date().toISOString();
          await this.persist(exhausted);
          await releaseDurableMotionAiJobLease(userId, jobId, failureWorkerId);
          return { ...exhausted.snapshot };
        }
      }
    }
    if (!['completed', 'failed', 'cancelled'].includes(durable.snapshot.status) && (!durable.leaseExpiresAt || Date.parse(durable.leaseExpiresAt) <= Date.now()) && durable.retryCount < durable.maxRetries) {
      const resumed = await this.loadLocalJob(userId, jobId);
      if (resumed && !this.activeJobs.has(jobId)) {
        resumed.workerId = this.newWorkerId();
        resumed.leaseExpiresAt = null;
        resumed.retryCount += 1;
        void this.runJob(resumed, {});
      }
    }
    return { ...durable.snapshot };
  }

  async cancelJob(userId: string, jobId: string): Promise<MotionAiJobSnapshot | null> {
    const cancelled = await requestCancelDurableMotionAiJob(userId, jobId);
    if (!cancelled) return null;
    const item = this.jobs.get(jobId);
    if (item?.userId === userId) {
      item.cancelled = Boolean(cancelled.cancelRequestedAt);
      item.cancelRequestedAt = cancelled.cancelRequestedAt;
      item.leaseExpiresAt = null;
      item.snapshot = { ...cancelled.snapshot };
    }
    return { ...cancelled.snapshot };
  }

  private async loadLocalJob(userId: string, jobId: string): Promise<InternalAiJob | null> {
    const stored = await getDurableMotionAiJob(userId, jobId); if (!stored) return null;
    const item: InternalAiJob = { ...stored, sceneRetryCounts: stored.sceneRetryCounts ?? {}, cancelled: Boolean(stored.cancelRequestedAt) }; this.jobs.set(jobId, item); return item;
  }

  async retryScene(userId: string, jobId: string, sceneIndex: number): Promise<MotionAiJobSnapshot | null> {
    const item = this.jobs.get(jobId) ?? await this.loadLocalJob(userId, jobId);
    if (!item || item.userId !== userId || !item.snapshot.storyboard) return null;
    if (!['completed', 'failed'].includes(item.snapshot.status)) throw new Error('MOTION_AI_JOB_NOT_RETRYABLE');
    const sb = item.snapshot.storyboard;
    if (sceneIndex < 0 || sceneIndex >= sb.scenes.length) return null;
    const retryKey = String(sceneIndex);
    const retryCount = item.sceneRetryCounts[retryKey] ?? 0;
    if (retryCount >= 2) return { ...item.snapshot };

    const retryWorkerId = this.newWorkerId();
    const lease = await claimDurableMotionAiJob(userId, jobId, retryWorkerId, 90_000);
    if (!lease) throw new Error('MOTION_AI_JOB_BUSY');
    item.workerId = retryWorkerId;
    item.leaseExpiresAt = lease.leaseExpiresAt;
    item.cancelled = false;
    item.sceneRetryCounts[retryKey] = retryCount + 1;
    item.checkpointSceneIndex = sceneIndex;
    item.snapshot = {
      ...item.snapshot,
      status: 'generating-scenes',
      progress: Math.max(45, Math.min(90, item.snapshot.progress)),
      stepLabel: `Retrying scene ${sceneIndex + 1} of ${sb.scenes.length}…`,
      updatedAt: new Date().toISOString(),
    };
    let retryHeartbeat: NodeJS.Timeout | null = null;
    try {
      await this.persist(item);
      if (await this.refreshCancellation(item)) return null;
      retryHeartbeat = setInterval(() => {
        item.leaseExpiresAt = new Date(Date.now() + 90_000).toISOString();
        void this.persist(item).catch(error => {
          const message = error instanceof Error ? error.message : '';
          if (/MOTION_AI_JOB_(?:LEASE_LOST|CANCELLED)/.test(message)) {
            item.cancelled = true;
            if (retryHeartbeat) clearInterval(retryHeartbeat);
          } else {
            console.error('Motion AI scene-retry heartbeat failed:', message);
          }
        });
      }, 25_000);
      const client = createGeminiClient();
      const model = getMotionAiModel();
      const svg = await generateSceneProceduralSvg(sb.scenes[sceneIndex], sb, { client, model });
      if (await this.refreshCancellation(item)) return null;
      if (svg) sb.scenes[sceneIndex].customSvgMarkup = svg;
      item.snapshot.failedSceneIndices = item.snapshot.failedSceneIndices.filter(i => i !== sceneIndex);
      const compiled = compileStoryboardToMotionProject(sb, {
        prompt: item.brief.prompt,
        modelUsed: model,
        styleIntensity: item.brief.styleIntensity,
        flagshipEditorialMode: item.brief.flagshipEditorialMode,
      });
      item.snapshot.project = compiled.project;
      item.snapshot.warnings = compiled.warnings;
      item.checkpointSceneIndex = sb.scenes.length;
      item.snapshot.status = 'completed';
      item.snapshot.progress = 100;
      item.snapshot.stepLabel = `Retried scene ${sceneIndex + 1} successfully`;
      item.snapshot.updatedAt = new Date().toISOString();
      await this.persist(item);
      return { ...item.snapshot };
    } catch (err) {
      const message = err instanceof Error ? err.message : '';
      if (/MOTION_AI_JOB_(?:LEASE_LOST|CANCELLED)/.test(message)) { item.cancelled = true; return null; }
      item.snapshot.warnings.push(`Retry for scene ${sceneIndex + 1} failed; the previous project remains available.`);
      item.snapshot.status = 'failed';
      item.snapshot.stepLabel = `Scene ${sceneIndex + 1} retry failed`;
      item.snapshot.updatedAt = new Date().toISOString();
      await this.persist(item);
      console.warn('Motion AI retryScene error:', message);
      return { ...item.snapshot };
    } finally {
      if (retryHeartbeat) clearInterval(retryHeartbeat);
      if (!item.cancelled) await releaseDurableMotionAiJobLease(userId, jobId, retryWorkerId).catch(() => undefined);
    }
  }

  private async runJob(
    item: InternalAiJob,
    options: { enrichSvgWithGemini?: boolean; client?: GeminiClientLike; model?: string },
  ): Promise<void> {
    const jobId = item.snapshot.id;
    if (this.activeJobs.has(jobId)) return;
    this.activeJobs.add(jobId);
    let heartbeat: NodeJS.Timeout | null = null;
    const touch = (patch: Partial<MotionAiJobSnapshot>) => {
      item.snapshot = { ...item.snapshot, ...patch, updatedAt: new Date().toISOString() };
    };

    try {
      const lease = await claimDurableMotionAiJob(item.userId, jobId, item.workerId, 90_000);
      if (!lease) { item.cancelled = true; return; }
      item.leaseExpiresAt = lease.leaseExpiresAt;
      await this.persist(item);
      heartbeat = setInterval(() => {
        item.leaseExpiresAt = new Date(Date.now() + 90_000).toISOString();
        void this.persist(item).catch(error => {
          const message = error instanceof Error ? error.message : '';
          if (/MOTION_AI_JOB_(?:LEASE_LOST|CANCELLED)/.test(message)) {
            item.cancelled = true;
            if (heartbeat) clearInterval(heartbeat);
          } else {
            console.error('Motion AI heartbeat failed:', message);
          }
        });
      }, 25_000);

      const model = options.model ?? getMotionAiModel();
      const client = options.client ?? createGeminiClient();
      let storyboard = item.snapshot.storyboard;

      if (!storyboard) {
        if (await this.refreshCancellation(item)) return;
        touch({ status: 'planning', progress: 15, stepLabel: 'Gemini Creative Director is drafting storyboard & production bible…' });
        await this.persist(item);
        const planned = await generateMotionStoryboardWithGemini(item.brief, { client, model });
        if (await this.refreshCancellation(item)) return;
        storyboard = planned.storyboard;
        touch({
          storyboard,
          totalScenes: storyboard.scenes.length,
          progress: 38,
          stepLabel: `Storyboard ready (${storyboard.scenes.length} scenes). Generating native visuals…`,
        });
        await this.persist(item);
      }

      if (await this.refreshCancellation(item)) return;
      touch({
        status: 'generating-scenes',
        totalScenes: storyboard.scenes.length,
        progress: 45,
        stepLabel: 'Generating bespoke procedural SVG diagrams & native scene direction…',
      });
      await this.persist(item);

      const enrichSvgs = options.enrichSvgWithGemini !== false;
      const clonedScenes = storyboard.scenes.map(s => ({ ...s }));
      const failedIndices: number[] = [...item.snapshot.failedSceneIndices];
      const concurrency = 2;
      for (let i = Math.min(item.checkpointSceneIndex, clonedScenes.length); i < clonedScenes.length; i += concurrency) {
        if (await this.refreshCancellation(item)) return;
        const batch = clonedScenes.slice(i, i + concurrency);
        await Promise.all(batch.map(async (scene, offset) => {
          const idx = i + offset;
          if (!enrichSvgs) return;
          try {
            const svg = await generateSceneProceduralSvg(scene, storyboard!, { client, model });
            if (svg) clonedScenes[idx].customSvgMarkup = svg;
          } catch {
            failedIndices.push(idx);
          }
        }));
        if (await this.refreshCancellation(item)) return;
        const done = Math.min(clonedScenes.length, i + batch.length);
        item.checkpointSceneIndex = done;
        touch({
          storyboard: { ...storyboard, scenes: clonedScenes.map(scene => ({ ...scene })) },
          completedScenes: done,
          failedSceneIndices: failedIndices,
          progress: 45 + Math.round((done / Math.max(1, clonedScenes.length)) * 35),
          stepLabel: `Prepared scene ${done} of ${clonedScenes.length}…`,
        });
        await this.persist(item);
      }

      if (await this.refreshCancellation(item)) return;
      const enrichedStoryboard: MotionAiStoryboard = { ...storyboard, scenes: clonedScenes };
      touch({
        status: 'compiling',
        storyboard: enrichedStoryboard,
        progress: 86,
        stepLabel: 'Compiling native Motion Studio scenes, keyframes, parallax & camera tracks…',
      });
      await this.persist(item);

      const compiled = compileStoryboardToMotionProject(enrichedStoryboard, {
        prompt: item.brief.prompt,
        modelUsed: model,
        styleIntensity: item.brief.styleIntensity,
        flagshipEditorialMode: item.brief.flagshipEditorialMode,
      });

      let finalProject = compiled.project;
      const audioWarnings: string[] = [];
      const wantsVoiceover = item.brief.generateVoiceover === true && Boolean(process.env.GEMINI_API_KEY?.trim());
      const wantsScore = Boolean(item.brief.scoreMood && item.brief.scoreMood !== 'none');

      if (wantsVoiceover || wantsScore) {
        if (await this.refreshCancellation(item)) return;
        touch({
          status: 'compiling',
          progress: 90,
          stepLabel: wantsVoiceover
            ? 'Synthesizing synced Gemini voiceover narration & ducked documentary score…'
            : 'Synthesizing documentary ambient score bed…',
        });
        await this.persist(item);
        try {
          const voiced = await synthesizeProjectVoiceoverAndScore(finalProject, {
            voice: item.brief.voiceoverVoice ?? 'Charon',
            scoreMood: item.brief.scoreMood ?? 'editorial-pulse',
            language: item.brief.language,
            narrationTone: item.brief.narrationTone,
            includeVoiceover: wantsVoiceover,
            includeScore: wantsScore,
            autoFitSceneTiming: true,
          });
          finalProject = voiced.project;
          audioWarnings.push(...voiced.warnings);
        } catch (audioErr) {
          audioWarnings.push(
            `Voiceover/score synthesis skipped (${audioErr instanceof Error ? audioErr.message : 'audio error'}). You can generate it anytime in Voiceover Studio.`,
          );
        }
      }

      if (await this.refreshCancellation(item)) return;
      touch({
        status: 'completed',
        progress: 100,
        stepLabel: 'Production ready inside Motion Studio',
        project: finalProject,
        warnings: [
          ...compiled.warnings,
          ...audioWarnings,
          ...(failedIndices.length
            ? [`${failedIndices.length} scene SVG enrichment(s) used native parametric fallback visuals.`]
            : []),
        ],
      });
      await this.persist(item);
    } catch (error) {
      const message = error instanceof Error ? error.message : '';
      if (/MOTION_AI_JOB_(?:LEASE_LOST|CANCELLED)/.test(message)) {
        item.cancelled = true;
        return;
      }
      if (item.cancelled) return;
      touch({
        status: 'failed',
        stepLabel: 'AI production failed',
        error: message || 'Unable to complete AI production.',
      });
    } finally {
      if (heartbeat) clearInterval(heartbeat);
      if (!item.cancelled) {
        try {
          await this.persist(item);
          await releaseDurableMotionAiJobLease(item.userId, jobId, item.workerId);
        } catch (error) {
          const message = error instanceof Error ? error.message : '';
          if (/MOTION_AI_JOB_(?:LEASE_LOST|CANCELLED)/.test(message)) item.cancelled = true;
          else console.error('Motion AI final checkpoint persistence failed:', message);
        }
      }
      this.activeJobs.delete(jobId);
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

let motionAiRecoveryTimer: NodeJS.Timeout | null = null;
let motionAiRecoveryRunning = false;

/** Recover expired Firestore/SQLite checkpoints independently of client polling, with adaptive idle & quota backoff. */
export function startMotionAiJobRecoveryLoop(intervalMs = Number(process.env.MOTION_AI_RECOVERY_POLL_MS ?? 60_000)): void {
  if (motionAiRecoveryTimer || motionAiRecoveryRunning) return;
  if (process.env.MOTION_AI_RECOVERY_ENABLED === 'false') return;
  motionAiRecoveryRunning = true;
  const baseIntervalMs = Math.max(15_000, intervalMs);
  const maxIdleIntervalMs = Math.max(baseIntervalMs * 4, 300_000);
  let idleStreak = 0;

  const scheduleNext = (delayMs: number) => {
    if (!motionAiRecoveryRunning) return;
    motionAiRecoveryTimer = setTimeout(() => {
      motionAiRecoveryTimer = null;
      void runCycle();
    }, Math.max(5_000, Math.round(delayMs)));
    motionAiRecoveryTimer.unref?.();
  };

  const runCycle = async () => {
    if (!motionAiRecoveryRunning) return;
    const {
      getSubsystemCooldownRemainingMs,
      recordFirestoreFailure,
      recordFirestoreSuccess,
    } = await import('./firestoreQuotaGuard');
    const cooldownMs = getSubsystemCooldownRemainingMs('motion-ai-recovery');
    if (cooldownMs > 0) {
      scheduleNext(cooldownMs + 1_000);
      return;
    }
    try {
      const recovered = await motionAiJobManager.recoverExpiredJobs();
      recordFirestoreSuccess('motion-ai-recovery');
      if (recovered > 0) {
        idleStreak = 0;
        scheduleNext(baseIntervalMs);
      } else {
        idleStreak = Math.min(idleStreak + 1, 5);
        const nextIdleMs = Math.min(maxIdleIntervalMs, baseIntervalMs * Math.pow(2, Math.min(idleStreak, 3)));
        scheduleNext(nextIdleMs);
      }
    } catch (error) {
      const failure = recordFirestoreFailure('motion-ai-recovery', error);
      console.warn('Motion AI durable job recovery paused; backing off.', {
        subsystem: 'motion-ai-recovery',
        isQuota: failure.isQuota,
        attempt: failure.attempt,
        backoffMs: failure.backoffMs,
        error: error instanceof Error ? error.message.slice(0, 300) : String(error),
      });
      scheduleNext(failure.backoffMs);
    }
  };

  // Defer initial check so startup never spikes Firestore quota.
  scheduleNext(10_000);
}

export function stopMotionAiJobRecoveryLoop(): void {
  motionAiRecoveryRunning = false;
  if (!motionAiRecoveryTimer) return;
  clearTimeout(motionAiRecoveryTimer);
  motionAiRecoveryTimer = null;
}
