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
import { MotionThreeAnimationBehaviorSchema, type MotionProject, type MotionScene } from '../src/lib/motion/motionTypes';
import { MOTION_2D_ASSET_REGISTRY, MOTION_3D_ASSET_REGISTRY } from '../src/lib/motion/assetRegistry';
import { scoreMotionStoryboardDiversity, varyRepeatedCameraMoves } from '../src/lib/motion/motionDiversityScorer';
import { claimDurableMotionAiJob, createDurableMotionAiJob, getDurableMotionAiJob, updateDurableMotionAiJob, type StoredMotionAiJob } from './motionAiJobStore';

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
    nativeEng
…[1 chars truncated — re-run with head/grep/tail for full output]…
er]['characterConfig']>['pose'])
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
  private readonly workerId = `${process.env.HOSTNAME || 'motion-ai'}-${process.pid}-${crypto.randomBytes(4).toString('hex')}`;
  private toStored(item: InternalAiJob): StoredMotionAiJob { return { userId: item.userId, brief: item.brief, snapshot: item.snapshot, workerId: item.workerId, leaseExpiresAt: item.leaseExpiresAt, heartbeatAt: item.heartbeatAt, retryCount: item.retryCount, maxRetries: item.maxRetries, checkpointSceneIndex: item.checkpointSceneIndex, sceneRetryCounts: item.sceneRetryCounts, cancelRequestedAt: item.cancelRequestedAt }; }
  private async persist(item: InternalAiJob): Promise<void> { item.heartbeatAt = new Date().toISOString(); await updateDurableMotionAiJob(this.toStored(item)); }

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
    const internal: InternalAiJob = { userId, snapshot, brief, cancelled: false, workerId: this.workerId, leaseExpiresAt: null, heartbeatAt: now, retryCount: 0, maxRetries: 3, checkpointSceneIndex: 0, sceneRetryCounts: {}, cancelRequestedAt: null };
    await createDurableMotionAiJob(this.toStored(internal));
    const claimed = await claimDurableMotionAiJob(userId, id, this.workerId, 90_000);
    if (!claimed) throw new Error('MOTION_AI_JOB_CLAIM_FAILED');
    internal.leaseExpiresAt = claimed.leaseExpiresAt;
    this.jobs.set(id, internal);
    this.pruneOldJobs();
    void this.runJob(internal, options);
    return { ...snapshot };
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
      if (exhausted) { exhausted.snapshot.status = 'failed'; exhausted.snapshot.stepLabel = 'Production worker retries exhausted'; exhausted.snapshot.error = 'WORKER_STALLED: production could not resume after the configured retry limit.'; exhausted.snapshot.updatedAt = new Date().toISOString(); await this.persist(exhausted); return { ...exhausted.snapshot }; }
    }
    if (!['completed', 'failed', 'cancelled'].includes(durable.snapshot.status) && (!durable.leaseExpiresAt || Date.parse(durable.leaseExpiresAt) <= Date.now()) && durable.retryCount < durable.maxRetries) {
      const resumed = await this.loadLocalJob(userId, jobId);
      if (resumed) {
        const lease = await claimDurableMotionAiJob(userId, jobId, this.workerId, 90_000);
        if (lease) { resumed.workerId = this.workerId; resumed.leaseExpiresAt = lease.leaseExpiresAt; resumed.retryCount += 1; void this.runJob(resumed, {}); }
      }
    }
    return { ...durable.snapshot };
  }

  async cancelJob(userId: string, jobId: string): Promise<MotionAiJobSnapshot | null> {
    const item = this.jobs.get(jobId) ?? await this.loadLocalJob(userId, jobId);
    if (!item || item.userId !== userId) return null;
    item.cancelled = true;
    item.cancelRequestedAt = new Date().toISOString();
    if (!['completed', 'failed', 'cancelled'].includes(item.snapshot.status)) {
      item.snapshot.status = 'cancelled';
      item.snapshot.stepLabel = 'Cancelled by user';
      item.snapshot.updatedAt = new Date().toISOString();
    }
    await this.persist(item);
    return { ...item.snapshot };
  }

  private async loadLocalJob(userId: string, jobId: string): Promise<InternalAiJob | null> {
    const stored = await getDurableMotionAiJob(userId, jobId); if (!stored) return null;
    const item: InternalAiJob = { ...stored, sceneRetryCounts: stored.sceneRetryCounts ?? {}, cancelled: Boolean(stored.cancelRequestedAt) }; this.jobs.set(jobId, item); return item;
  }

  async retryScene(userId: string, jobId: string, sceneIndex: number): Promise<MotionAiJobSnapshot | null> {
    const item = this.jobs.get(jobId) ?? await this.loadLocalJob(userId, jobId);
    if (!item || item.userId !== userId || !item.snapshot.storyboard) return null;
    const sb = item.snapshot.storyboard;
    if (sceneIndex < 0 || sceneIndex >= sb.scenes.length) return null;
    const retryKey = String(sceneIndex);
    const retryCount = item.sceneRetryCounts[retryKey] ?? 0;
    if (retryCount >= 2) { item.snapshot.warnings.push(`Scene ${sceneIndex + 1} reached its two-attempt correction limit.`); await this.persist(item); return { ...item.snapshot }; }
    item.sceneRetryCounts[retryKey] = retryCount + 1;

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
      await this.persist(item);
    } catch (err) {
      item.snapshot.warnings.push(`Retry for scene ${sceneIndex + 1} fell back to native vector composition.`);
      item.snapshot.updatedAt = new Date().toISOString();
      await this.persist(item);
      console.warn('Motion AI retryScene error:', err instanceof Error ? err.message : err);
    }
    return { ...item.snapshot };
  }

  private async runJob(
    item: InternalAiJob,
    options: { enrichSvgWithGemini?: boolean; client?: GeminiClientLike; model?: string },
  ): Promise<void> {
    let heartbeat: NodeJS.Timeout | null = null;
    const touch = (patch: Partial<MotionAiJobSnapshot>) => {
      item.snapshot = { ...item.snapshot, ...patch, updatedAt: new Date().toISOString() };

    };

    try {
      const lease = await claimDurableMotionAiJob(item.userId, item.snapshot.id, this.workerId, 90_000);
      if (!lease) return;
      item.leaseExpiresAt = lease.leaseExpiresAt;
      heartbeat = setInterval(() => { item.leaseExpiresAt = new Date(Date.now() + 90_000).toISOString(); void this.persist(item).catch(error => console.error('Motion AI heartbeat failed:', error)); }, 25_000);
      const model = options.model ?? getMotionAiModel();
      const client = options.client ?? createGeminiClient();
      let storyboard = item.snapshot.storyboard;

      if (!storyboard) {
        touch({ status: 'planning', progress: 15, stepLabel: 'Gemini Creative Director is drafting storyboard & production bible…' });
        await this.persist(item);
        const planned = await generateMotionStoryboardWithGemini(item.brief, { client, model });
        if (item.cancelled) return;
        storyboard = planned.storyboard;
        touch({
          storyboard,
          totalScenes: storyboard.scenes.length,
          progress: 38,
          stepLabel: `Storyboard ready (${storyboard.scenes.length} scenes). Generating native visuals…`,
        });
        await this.persist(item);
        if (item.cancelled) return;
      }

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

      // Bounded concurrency (2 scenes at a time) with graceful fallback & cancellation check
      const concurrency = 2;
      for (let i = Math.min(item.checkpointSceneIndex, clonedScenes.length); i < clonedScenes.length; i += concurrency) {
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
        item.checkpointSceneIndex = done;
        touch({
          storyboard: { ...storyboard, scenes: clonedScenes.map(scene => ({ ...scene })) },
          completedScenes: done,
          failedSceneIndices: failedIndices,
          progress: 45 + Math.round((done / Math.max(1, clonedScenes.length)) * 35),
          stepLabel: `Prepared scene ${done} of ${clonedScenes.length}…`,
        });
        await this.persist(item);
        if (item.cancelled) return;
      }

      if (item.cancelled) return;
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
      await this.persist(item);
    } catch (error) {
      if (item.cancelled) return;
      touch({
        status: 'failed',
        stepLabel: 'AI production failed',
        error: error instanceof Error ? error.message : 'Unable to complete AI production.',
      });
    } finally {
      if (heartbeat) clearInterval(heartbeat);
      await this.persist(item).catch(error => console.error('Motion AI final checkpoint persistence failed:', error));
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
