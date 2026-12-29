import 'dotenv/config';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import { OAuth2Client } from 'google-auth-library';
import { resolve, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { createReadStream } from 'node:fs';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { z } from 'zod';
import { createGeminiClient, generateConversationDraftFromPrompt } from './gemini';
import { createR2PresignedUrl, deleteR2Object, inspectR2Object, uploadR2Object } from './r2';
import { sanitizeSvg } from './svgSanitizer';
import { withAssetRegistryLock, createAssetId, createAssetReferenceClaim, createAssetReservation, deleteAssetRecord, deleteAssetReferenceClaim, deletePendingAssetReservation, getAsset, listAllAssets, listAssetReferenceClaims, listAssets, listProjectPayloads, saveAsset, type AssetRecord } from './firestore';
import { isValidMediaSignature } from './mediaValidation';
import { createOrderReference, createBachsCheckout, getBillingPlans, isPaymentMatch, verifyBachsCheckout, verifyBachsWebhook, type BillingPlan } from './billing';
import { consumeRateLimit } from './rateLimitStore';
import { BrowserProjectSchema } from '../src/lib/browserProject';
import { MotionProjectSchema } from '../src/lib/motion/motionTypes';
import {
  MotionAiBriefSchema,
  MotionAiRevisionRequestSchema,
  MotionAiStoryboardSchema,
} from '../src/lib/motion/motionAiTypes';
import {
  generateMotionStoryboardWithGemini,
  getMotionAiCapabilities,
  motionAiJobManager,
  reviseMotionProjectWithGemini,
  startMotionAiJobRecoveryLoop,
} from './motionAiDirector';
import {
  resolveGeneratedMotionAudioPath,
  synthesizeProjectVoiceoverAndScore,
} from './motionVoiceoverEngine';
import { isWebmPayload, MAX_WEBM_EXPORT_BYTES, normalizeMp4Bitrate, transcodeWebmToMp4 } from './videoExport';
import { createHash, timingSafeEqual } from 'node:crypto';
import {
  cancelExportJob,
  createBackgroundExportJobFromFile,
  createMotionRenderExportJob,
  deleteAuthorizedExport,
  getAuthorizedJobAsync,
  listAuthorizedExportsAsync,
  listAuthorizedJobsAsync,
  processNextClaimedExportJob,
  resolveAuthorizedExportDownload,
  retryExportJob,
  sanitizeJobForClient,
  startExportWorkerLoop,
  subscribeToExportJob,
} from './exportJobs';
import { tryAcquireFfmpegSlot } from './ffmpegConcurrency';
import {
  abortExportUploadSession,
  appendExportUploadChunkFromStream,
  completeExportUploadSession,
  createExportUploadSession,
  getAuthorizedExportUploadAsync,
  sanitizeUploadForClient,
  streamRequestWebmToTempFile,
} from './exportUploads';
import type { ExportStudioType } from './exportStore';
import { consumeBillingCredit, createBillingOrder, getBillingEntitlement, getBillingOrder, grantVerifiedBillingOrder, listBillingLedger, refundBillingCredit, updateBillingOrder } from './billingStore';
import compression from 'compression';
import { createPublicRuntimeConfig } from './publicRuntimeConfig';
import { registerImessagePrankRoutes } from './imessagePrankRoutes';
import { TtsOrchestrator } from './tts/ttsOrchestrator';
import { TtsProviderError } from './tts/ttsTypes';
import { GenerativeModelRouter } from './generative/modelRouter';
import { GenerativeProviderError } from './generative/generativeTypes';
import { persistCreativeMedia } from './creativeMediaStore';
import { ProductionIrSchema } from '../src/lib/motion/engine/productionIr';
import { DistributedProductionCoordinator } from './scalability/distributedJobCoordinator';
import { createProductionOrchestrator, startProductionWorkerLoop, type ProductionOrchestrator } from './autonomous/productionOrchestrator';
import { sanitizeProductionFailureMessage } from './autonomous/productionObservability';
import { resolveFirestoreProjectId, shouldUsePostgresProductionStore } from './productionReadiness';

type AuthenticatedRequest = Request & { userId?: string; email?: string };
type FirebaseCerts = { keys: Record<string, string>; expiresAt: number };

const app = express();
const expressPromptSchema = z.object({ prompt: z.string().trim().min(10).max(4000) });
const supportedMediaTypes = [
  'image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/svg+xml',
  'audio/webm', 'audio/ogg', 'audio/wav', 'audio/mpeg', 'audio/mp4', 'audio/aac',
  'video/mp4', 'video/webm', 'video/ogg', 'video/quicktime', 'application/pdf',
] as const;
const mediaUploadSchema = z.object({
  filename: z.string().trim().min(1).max(128),
  mimeType: z.enum(supportedMediaTypes),
  size: z.number().int().min(1).max(25 * 1024 * 1024),
});

const browserRenderAdvertSchema = z.object({
  name: z.string().trim().min(1).max(180),
  kind: z.enum(['image', 'video']),
  mimeType: z.enum(['image/png', 'image/jpeg', 'image/webp', 'video/mp4', 'video/webm', 'video/quicktime']),
  size: z.number().int().min(1).max(25 * 1024 * 1024),
  base64: z.string().min(4).max(36_000_000),
}).superRefine((asset, context) => {
  if (asset.kind === 'image' && !asset.mimeType.startsWith('image/')) {
    context.addIssue({ code: 'custom', path: ['mimeType'], message: 'Image adverts require an image MIME type.' });
  }
  if (asset.kind === 'video' && !asset.mimeType.startsWith('video/')) {
    context.addIssue({ code: 'custom', path: ['mimeType'], message: 'Video adverts require a video MIME type.' });
  }
});
const assetReferenceSchema = z.object({
  projectId: z.string().trim().min(1).max(128),
  objectKeys: z.array(z.string().min(1).max(300)).max(500),
  mode: z.enum(['prepare', 'finalize']).default('prepare'),
});
const mediaConfirmSchema = z.object({
  objectKey: z.string().min(1).max(300),
  mimeType: z.enum(supportedMediaTypes),
  size: z.number().int().min(1).max(25 * 1024 * 1024),
});
const mediaExtensions: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'image/svg+xml': 'svg',
  'audio/webm': 'webm',
  'audio/ogg': 'ogg',
  'audio/wav': 'wav',
  'audio/mpeg': 'mp3',
  'audio/mp4': 'm4a',
  'audio/aac': 'aac',
  'video/mp4': 'mp4',
  'video/webm': 'webm',
  'video/ogg': 'ogv',
  'video/quicktime': 'mov',
  'application/pdf': 'pdf',
};
const oauthClient = new OAuth2Client();
const allowedOrigins = new Set(
  (process.env.ALLOWED_ORIGINS ?? 'http://localhost:3000')
    .split(',')
    .map(origin => origin.trim())
    .filter(Boolean),
);
let firebaseCerts: FirebaseCerts | undefined;

app.disable('x-powered-by');
if (process.env.NODE_ENV === 'production') {
  app.use(compression({
    filter: (req, res) => {
      if (req.headers['x-no-compression']) return false;
      const ct = String(res.getHeader('Content-Type') ?? '');
      if (/^text\/event-stream/i.test(ct)) return false;
      return compression.filter(req, res);
    },
  }));
}
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  const origin = req.headers.origin;
  const currentAllowedOrigins = new Set(
    [
      ...(process.env.ALLOWED_ORIGINS ?? 'http://localhost:3000').split(','),
      process.env.APP_URL ?? '',
    ]
      .map(value => value.trim().replace(/\/+$/, ''))
      .filter(Boolean),
  );
  if (origin && currentAllowedOrigins.has(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Headers', 'Authorization, X-Firebase-Id-Token, Content-Type, X-Export-Bitrate-Mbps, X-Export-Studio, X-Export-Project-Id, X-Export-Project-Title, X-Export-Duration-Sec, Idempotency-Key, X-Upload-Offset');
    res.setHeader('Access-Control-Expose-Headers', 'Content-Disposition, Content-Length, X-Upload-Offset');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PATCH, DELETE, OPTIONS');
  }
  if (req.method === 'OPTIONS') return res.sendStatus(204);
  next();
});
app.get('/runtime-config.js', (_req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.type('application/javascript').send(`window.__APP_CONFIG__ = ${JSON.stringify(createPublicRuntimeConfig())};`);
});
type RawBodyRequest = Request & { rawBody?: Buffer };
app.post('/api/exports/browser-video', requireFirebaseUser, express.json({ limit: '48mb', strict: true }), async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  const userId = req.userId;
  if (!userId) { res.status(401).json({ error: 'UNAUTHENTICATED' }); return; }
  const rendererUrl = process.env.CHROMIUM_RENDERER_URL;
  const rendererToken = process.env.CHROMIUM_RENDERER_TOKEN;
  if (!rendererUrl || !rendererToken) {
    res.status(503).json({ error: 'CHROMIUM_RENDERER_NOT_CONFIGURED', message: 'Dedicated Chromium rendering is not enabled on this deployment yet.' });
    return;
  }
  const project = BrowserProjectSchema.safeParse(req.body?.project);
  if (!project.success) { res.status(400).json({ error: 'INVALID_BROWSER_PROJECT', message: 'The browser project could not be validated for rendering.' }); return; }
  const ratio = req.body?.ratio;
  const resolution = req.body?.resolution;
  if (!['9:16', '9:20', '1:1', '16:9'].includes(ratio) || !['1080p', '1440p', '4k'].includes(resolution)) {
    res.status(400).json({ error: 'INVALID_RENDER_SETTINGS' }); return;
  }

  const expectedAdvert = project.data.exportSettings.advertAsset;
  const advertCandidate = req.body?.advertAsset ?? null;
  let advertAsset: z.infer<typeof browserRenderAdvertSchema> | null = null;
  if (advertCandidate !== null) {
    const parsedAdvert = browserRenderAdvertSchema.safeParse(advertCandidate);
    if (!parsedAdvert.success) {
      res.status(400).json({ error: 'INVALID_RENDER_ADVERT', message: 'The advert payload is invalid or exceeds the 25 MB limit.' });
      return;
    }
    advertAsset = parsedAdvert.data;
  }
  if (Boolean(expectedAdvert) !== Boolean(advertAsset)) {
    res.status(400).json({ error: 'RENDER_ADVERT_MISMATCH', message: 'The uploaded advert payload must match the advert saved in this browser project.' });
    return;
  }
  if (expectedAdvert && advertAsset) {
    const bytes = Buffer.from(advertAsset.base64, 'base64');
    if (
      advertAsset.name !== expectedAdvert.name ||
      advertAsset.kind !== expectedAdvert.kind ||
      advertAsset.mimeType !== expectedAdvert.mimeType ||
      advertAsset.size !== expectedAdvert.size ||
      bytes.length !== expectedAdvert.size ||
      bytes.toString('base64') !== advertAsset.base64
    ) {
      res.status(400).json({ error: 'RENDER_ADVERT_MISMATCH', message: 'The uploaded advert does not match the saved project asset.' });
      return;
    }
  }

  let allowed = false;
  try { allowed = await consumeRateLimit(userId, 'chromium-browser-render', 1, 10 * 60_000); }
  catch {
    res.status(503).json({ error: 'RATE_LIMIT_STORAGE_UNAVAILABLE', message: 'Chromium rendering is temporarily unavailable.' });
    return;
  }
  if (!allowed) {
    res.status(429).json({ error: 'CHROMIUM_RENDER_RATE_LIMITED', message: 'Please wait before starting another dedicated Chromium render.' });
    return;
  }
  try {
    const upstream = await fetch(rendererUrl.replace(/\/$/, '') + '/render', {
      method: 'POST',
      headers: { 'Authorization': 'Bearer ' + rendererToken, 'Content-Type': 'application/json' },
      body: JSON.stringify({ project: project.data, ratio, resolution, advertAsset }),
      signal: AbortSignal.timeout(240_000),
    });
    if (!upstream.ok) {
      const detail = await upstream.json().catch(() => ({})) as { error?: string; message?: string };
      res.status(upstream.status).json({
        error: detail.error ?? 'CHROMIUM_RENDER_FAILED',
        message: detail.message ?? 'The dedicated Chromium renderer could not complete this export.',
      });
      return;
    }
    if (!upstream.body) { res.status(502).json({ error: 'CHROMIUM_RENDER_EMPTY_RESPONSE' }); return; }
    res.status(200);
    res.setHeader('Content-Type', 'video/webm');
    res.setHeader('Content-Disposition', 'attachment; filename="browser-chromium-render.webm"');
    const length = upstream.headers.get('content-length');
    if (length) res.setHeader('Content-Length', length);
    try {
      await pipeline(Readable.fromWeb(upstream.body as import('node:stream/web').ReadableStream), res);
    } catch (streamError) {
      // Once the video response starts, do not append a JSON error body to it.
      res.destroy(streamError instanceof Error ? streamError : undefined);
    }
  } catch (error) {
    if (!res.headersSent) res.status(502).json({
      error: 'CHROMIUM_RENDER_UNAVAILABLE',
      message: error instanceof Error ? error.message : 'The Chromium rendering worker is unavailable.',
    });
    else res.destroy(error instanceof Error ? error : undefined);
  }
});

const motionRenderRequestSchema = z.object({
  project: MotionProjectSchema,
  bitrateMbps: z.union([z.literal(8), z.literal(12), z.literal(20), z.literal(30)]).default(12),
  idempotencyKey: z.string().trim().max(120).optional(),
});

// Registered BEFORE the global 32kb JSON parser so Motion Studio project
// payloads larger than 32 KB succeed within a deliberate 4 MB safety ceiling.
app.post(
  '/api/export-jobs/motion',
  requireFirebaseUser,
  express.json({ limit: '4mb', strict: true }),
  async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const userId = req.userId;
    if (!userId) { res.status(401).json({ error: 'UNAUTHENTICATED' }); return; }

    const parsed = motionRenderRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'INVALID_MOTION_PROJECT', message: 'Invalid Motion Studio project payload.' });
      return;
    }

    const rate = await checkExportRateLimit(userId);
    if (rate === 'unavailable') {
      res.status(503).json({ error: 'RATE_LIMIT_STORAGE_UNAVAILABLE', message: 'Export service is temporarily busy. Please retry.' });
      return;
    }
    if (rate === 'limited') {
      res.status(429).json({ error: 'EXPORT_RATE_LIMITED', message: 'Too many exports started recently. Please wait a few minutes.' });
      return;
    }

    const headerIdem = typeof req.headers['idempotency-key'] === 'string'
      ? req.headers['idempotency-key'].trim().slice(0, 120) || null
      : null;

    try {
      const job = await createMotionRenderExportJob({
        userId,
        project: parsed.data.project as unknown as import('../src/lib/motion/motionTypes').MotionProject,
        bitrateMbps: parsed.data.bitrateMbps,
        idempotencyKey: parsed.data.idempotencyKey ?? headerIdem,
      });
      res.status(202).json({ job: sanitizeJobForClient(job) });
    } catch (error) {
      const err = error as Error & { code?: string; status?: number; details?: string[] };
      const status = typeof err.status === 'number' && err.status >= 400 && err.status < 600 ? err.status : 500;
      const code = err.code ?? (status === 422 ? 'UNSUPPORTED_SERVER_RENDER_FEATURES' : 'MOTION_EXPORT_CREATE_FAILED');
      const message = err instanceof Error ? err.message : 'MOTION_EXPORT_CREATE_FAILED';
      res.status(status).json({ error: code, message, ...(err.details ? { details: err.details } : {}) });
    }
  },
);

const motionAiJobCreateSchema = z.object({
  brief: MotionAiBriefSchema,
  storyboard: MotionAiStoryboardSchema.optional(),
  enrichSvgWithGemini: z.boolean().optional(),
});

const motionAiRetrySceneSchema = z.object({
  sceneIndex: z.number().int().min(0).max(24),
});

function formatMotionAiError(error: unknown): { status: number; code: string; message: string } {
  const message = error instanceof Error ? error.message : 'Unable to complete Motion AI request.';
  if (message === 'GEMINI_API_KEY_NOT_CONFIGURED') {
    return {
      status: 503,
      code: 'GEMINI_API_KEY_NOT_CONFIGURED',
      message: 'GEMINI_API_KEY is not configured on the server. Add GEMINI_API_KEY in Settings > Secrets to use live Gemini direction.',
    };
  }
  if (/MOTION_AI_JOB_(?:BUSY|NOT_RETRYABLE|LEASE_LOST|CANCELLED)/.test(message)) {
    return {
      status: 409,
      code: 'MOTION_AI_JOB_CONFLICT',
      message: 'This production job is being processed, was cancelled, or is not in a retryable state.',
    };
  }
  if (/429|RESOURCE_EXHAUSTED|quota|rate limit/i.test(message)) {
    return {
      status: 429,
      code: 'PROVIDER_RATE_LIMITED',
      message: 'The Gemini API is currently rate-limited. Wait a moment and retry.',
    };
  }
  if (/PERMISSION_DENIED|API_KEY_INVALID|API key not valid/i.test(message)) {
    return {
      status: 502,
      code: 'AI_AUTH_ERROR',
      message: 'The server GEMINI_API_KEY could not be authorized. Verify GEMINI_API_KEY in Settings > Secrets.',
    };
  }
  if (/INVALID_AI_JSON|EMPTY_AI_RESPONSE|INVALID_STORYBOARD_JSON/i.test(message)) {
    return {
      status: 502,
      code: 'INVALID_AI_RESPONSE',
      message: 'Gemini returned an incomplete response. Please retry your prompt.',
    };
  }
  return { status: 502, code: 'MOTION_AI_ERROR', message };
}

// Registered BEFORE the global 32kb JSON parser so Motion AI requests containing
// reference images, storyboards, or MotionProject JSON succeed within a 4 MB cap.
const ttsOrchestrator = new TtsOrchestrator();
const generativeModelRouter = new GenerativeModelRouter();
let productionOrchestrator: ProductionOrchestrator | null = null;
let productionWorkerStarted = false;
function getProductionOrchestrator(): ProductionOrchestrator | null {
  if (productionOrchestrator) return productionOrchestrator;
  try {
    const coordinator = new DistributedProductionCoordinator();
    productionOrchestrator = createProductionOrchestrator(coordinator);
    return productionOrchestrator;
  } catch (error) {
    if (process.env.NODE_ENV === 'production') throw error;
    return null;
  }
}
const ttsSynthesisSchema = z.object({
  text: z.string().trim().min(1).max(5000),
  provider: z.enum(['gemini', 'openai', 'google-cloud', 'elevenlabs']).optional(),
  model: z.string().trim().min(1).max(120).optional(),
  voice: z.string().trim().min(1).max(120).optional(),
  languageCode: z.string().trim().min(2).max(35).optional(),
  speakingRate: z.number().min(0.5).max(2).optional(),
  stylePrompt: z.string().trim().max(1000).optional(),
});
const generativeMediaSchema = z.object({
  modality: z.enum(['image', 'video', 'image-to-video']),
  prompt: z.string().trim().min(10).max(6000),
  negativePrompt: z.string().trim().max(2000).optional(),
  aspectRatio: z.enum(['16:9', '9:16', '1:1', '4:5', '4:3', '3:4']).optional(),
  resolution: z.enum(['720p', '1080p']).optional(),
  durationSec: z.number().int().min(1).max(60).optional(),
  qualityTier: z.enum(['draft', 'balanced', 'high', 'master']).default('balanced'),
  motionInstruction: z.string().trim().max(2000).optional(),
  referenceImages: z.array(z.object({
    role: z.enum(['character', 'style', 'start-frame', 'end-frame']),
    mimeType: z.enum(['image/jpeg', 'image/png', 'image/webp']),
    base64Data: z.string().min(16).max(12_000_000),
  })).max(4).optional(),
  preferredProvider: z.enum(['gemini-image', 'gemini-video', 'openai-image', 'runway-video']).optional(),
  modelOverride: z.string().trim().min(1).max(120).optional(),
});

const productionJobSchema = z.object({
  ir: z.unknown(),
  idempotencyKey: z.string().trim().min(8).max(120),
  maxAttemptsPerScene: z.number().int().min(1).max(5).optional(),
  renderProfile: z.enum(['production', 'balanced', 'accelerated', 'preview', 'benchmark']).optional(),
});

app.post('/api/creative/production/jobs', requireFirebaseUser, express.json({ limit: '4mb', strict: true }), async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  const parsed = productionJobSchema.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: 'INVALID_PRODUCTION_JOB', message: parsed.error.issues[0]?.message ?? 'Invalid production job.' }); return; }
  const ir = ProductionIrSchema.safeParse(parsed.data.ir);
  if (!ir.success) { res.status(400).json({ error: 'INVALID_PRODUCTION_IR', message: ir.error.issues[0]?.message ?? 'Production IR failed validation.' }); return; }
  const orchestrator = getProductionOrchestrator();
  if (!orchestrator) {
    const { getProductionPersistenceReadiness } = await import('./productionReadiness');
    const readiness = getProductionPersistenceReadiness();
    res.status(503).json({
      error: 'PRODUCTION_ORCHESTRATOR_NOT_CONFIGURED',
      message: readiness.summary,
      missing: readiness.missing,
      readiness,
    });
    return;
  }
  try {
    const allowed = await consumeRateLimit(req.userId!, 'generation', 20, 60 * 60_000);
    if (!allowed) { res.status(429).json({ error: 'PRODUCTION_RATE_LIMITED', message: 'Too many production jobs recently.' }); return; }
    const result = await orchestrator.submitProductionJob({
      userId: req.userId!, ir: ir.data, idempotencyKey: parsed.data.idempotencyKey,
      maxAttemptsPerScene: parsed.data.maxAttemptsPerScene,
      renderProfile: parsed.data.renderProfile,
    });
    res.status(202).json(result);
  } catch (error) {
    const err = error as Error & { code?: string };
    const invalid = /INVALID_PRODUCTION_IR|PRODUCTION_IR_QA_FAILED|PRODUCTION_IDEMPOTENCY_CONTENT_CONFLICT|INVALID_RENDER_PROFILE|RENDER_PROFILE_NOT_ALLOWED_FOR_PRODUCTION_JOB/.test(err.message);
    res.status(invalid ? 422 : 503).json({ error: err.code ?? 'PRODUCTION_SUBMISSION_FAILED', message: sanitizeProductionFailureMessage(err.message) });
  }
});

app.post('/api/creative/production/jobs/:jobId/retry', requireFirebaseUser, express.json({ limit: '16kb', strict: true }), async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  const parsed = z.object({ sceneId: z.string().trim().min(1).max(120) }).safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: 'INVALID_PRODUCTION_RETRY' }); return; }
  const orchestrator = getProductionOrchestrator();
  if (!orchestrator) { res.status(503).json({ error: 'PRODUCTION_ORCHESTRATOR_NOT_CONFIGURED' }); return; }
  try {
    const result = await orchestrator.retryFailedSingleSceneJob(req.params.jobId, req.userId!, parsed.data.sceneId);
    if (!result) { res.status(409).json({ error: 'PRODUCTION_RETRY_NOT_ELIGIBLE' }); return; }
    res.status(202).json({ ...result, recovery: result.recovery ?? { mode: 'single-scene-retry' } });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    res.status(message === 'PRODUCTION_RETRY_REQUIRES_POSTGRES' ? 503 : 409).json({ error: message });
  }
});

app.get('/api/creative/production/jobs', requireFirebaseUser, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const usePostgres = shouldUsePostgresProductionStore();
    const { isSubsystemCoolingDown, getSubsystemCooldownRemainingMs, recordFirestoreSuccess } = await import('./firestoreQuotaGuard');
    if (!usePostgres && isSubsystemCoolingDown('production-history')) {
      const retryAfterSec = Math.max(5, Math.ceil(getSubsystemCooldownRemainingMs('production-history') / 1000));
      res.setHeader('Retry-After', String(retryAfterSec));
      res.status(429).json({
        error: 'FIRESTORE_QUOTA_EXHAUSTED',
        subsystem: 'production-history',
        retryAfterSec,
        message: `Production history temporarily backed off after Firestore quota exhaustion (~${Math.ceil(retryAfterSec / 60)} min remaining). Local Motion Studio editing and manifest views remain available.`,
      });
      return;
    }
    const orchestrator = getProductionOrchestrator();
    if (!orchestrator) {
      const { getProductionPersistenceReadiness } = await import('./productionReadiness');
      const readiness = getProductionPersistenceReadiness();
      res.status(503).json({
        error: 'PRODUCTION_ORCHESTRATOR_NOT_CONFIGURED',
        message: readiness.summary,
        missing: readiness.missing,
        readiness,
      });
      return;
    }
    const requestedLimit = Number(req.query.limit ?? 10);
    const limit = Number.isFinite(requestedLimit) ? Math.max(1, Math.min(20, Math.floor(requestedLimit))) : 10;
    const jobs = await orchestrator.listJobStatuses(req.userId!, limit);
    recordFirestoreSuccess('production-history');
    res.setHeader('Cache-Control', 'no-store');
    res.status(200).json({ jobs });
  } catch (error) {
    const { isFirestoreQuotaError, formatFirestoreQuotaHttpResponse } = await import('./firestoreQuotaGuard');
    if (isFirestoreQuotaError(error)) {
      const formatted = formatFirestoreQuotaHttpResponse('production-history', error);
      res.setHeader('Retry-After', String(formatted.body.retryAfterSec));
      res.status(formatted.status).json(formatted.body);
      return;
    }
    const err = error as Error;
    res.status(503).json({ error: 'PRODUCTION_JOB_HISTORY_LOOKUP_FAILED', message: sanitizeProductionFailureMessage(err.message) });
  }
});

app.get('/api/creative/production/jobs/:jobId', requireFirebaseUser, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const orchestrator = getProductionOrchestrator();
    if (!orchestrator) { res.status(503).json({ error: 'PRODUCTION_ORCHESTRATOR_NOT_CONFIGURED' }); return; }
    const result = await orchestrator.getJobStatus(String(req.params.jobId), req.userId!);
    if (!result) { res.status(404).json({ error: 'PRODUCTION_JOB_NOT_FOUND' }); return; }
    res.setHeader('Cache-Control', 'no-store');
    res.status(200).json(result);
  } catch (error) {
    const { isFirestoreQuotaError, formatFirestoreQuotaHttpResponse } = await import('./firestoreQuotaGuard');
    if (isFirestoreQuotaError(error)) {
      const formatted = formatFirestoreQuotaHttpResponse('production-history', error);
      res.setHeader('Retry-After', String(formatted.body.retryAfterSec));
      res.status(formatted.status).json(formatted.body);
      return;
    }
    const err = error as Error;
    res.status(503).json({ error: 'PRODUCTION_JOB_LOOKUP_FAILED', message: sanitizeProductionFailureMessage(err.message) });
  }
});

// Verified Shot Frame Viewer (Workstream 3): authenticated, owner-scoped, revision+profile verified,
// with safe read-only legacy recovery when production_runs.render_profile(_hash) is NULL.
app.get('/api/creative/production/jobs/:jobId/scenes/:sceneId/frames', requireFirebaseUser, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  const jobId = String(req.params.jobId ?? '').trim();
  const sceneId = String(req.params.sceneId ?? '').trim();
  if (!jobId || !/^[a-zA-Z0-9_-]{2,80}$/.test(sceneId)) {
    res.status(400).json({ error: 'INVALID_FRAME_VIEWER_REQUEST', message: 'Invalid jobId or sceneId.' });
    return;
  }
  const orchestrator = getProductionOrchestrator();
  if (!orchestrator) { res.status(503).json({ error: 'PRODUCTION_ORCHESTRATOR_NOT_CONFIGURED' }); return; }
  try {
    const status = await orchestrator.getJobStatus(jobId, req.userId!);
    if (!status) { res.status(404).json({ error: 'PRODUCTION_JOB_NOT_FOUND' }); return; }
    if (!status.job.sceneIds.includes(sceneId)) {
      res.status(404).json({ error: 'PRODUCTION_SCENE_NOT_FOUND', message: `Scene "${sceneId}" does not belong to job "${jobId}".` });
      return;
    }
    const { isPostgresDatabaseConfigured } = await import('./productionReadiness');
    if (!isPostgresDatabaseConfigured()) {
      res.status(503).json({ error: 'POSTGRES_FRAME_CHECKPOINTS_REQUIRED', message: 'Verified frame viewer requires PostgreSQL frame checkpoint storage.' });
      return;
    }
    const [{ PostgresFrameCheckpointDb }, { listVerifiedShotFrames, FrameViewerError }] = await Promise.all([
      import('./postgresStore'),
      import('./autonomous/frameViewerService'),
    ]);
    try {
      const result = await listVerifiedShotFrames({
        jobId: status.job.jobId,
        runId: status.run.runId,
        ownerUserId: status.run.ownerUserId ?? req.userId!,
        sceneId,
        revisionHash: status.run.revisionHash,
        runRenderProfile: status.run.renderProfile ?? null,
        runRenderProfileHash: status.run.renderProfileHash ?? null,
        db: new PostgresFrameCheckpointDb(),
      });
      res.setHeader('Cache-Control', 'no-store');
      res.status(200).json(result);
    } catch (err) {
      if (err instanceof FrameViewerError) {
        res.status(err.httpStatus).json({ error: err.code, message: err.message });
        return;
      }
      throw err;
    }
  } catch (error) {
    const err = error as Error;
    res.status(503).json({ error: 'VERIFIED_FRAMES_LOOKUP_FAILED', message: sanitizeProductionFailureMessage(err.message) });
  }
});

app.get('/api/creative/production/jobs/:jobId/scenes/:sceneId/frames/:frameNumber', requireFirebaseUser, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  const jobId = String(req.params.jobId ?? '').trim();
  const sceneId = String(req.params.sceneId ?? '').trim();
  const frameNumber = Number(req.params.frameNumber);
  if (!jobId || !/^[a-zA-Z0-9_-]{2,80}$/.test(sceneId) || !Number.isInteger(frameNumber) || frameNumber < 1) {
    res.status(400).json({ error: 'INVALID_FRAME_VIEWER_REQUEST', message: 'Invalid jobId, sceneId, or frameNumber.' });
    return;
  }
  const orchestrator = getProductionOrchestrator();
  if (!orchestrator) { res.status(503).json({ error: 'PRODUCTION_ORCHESTRATOR_NOT_CONFIGURED' }); return; }
  try {
    const status = await orchestrator.getJobStatus(jobId, req.userId!);
    if (!status) { res.status(404).json({ error: 'PRODUCTION_JOB_NOT_FOUND' }); return; }
    if (!status.job.sceneIds.includes(sceneId)) {
      res.status(404).json({ error: 'PRODUCTION_SCENE_NOT_FOUND', message: `Scene "${sceneId}" does not belong to job "${jobId}".` });
      return;
    }
    const [{ isPostgresDatabaseConfigured }, { isR2Configured }] = await Promise.all([
      import('./productionReadiness'),
      import('./exportJobs'),
    ]);
    if (!isPostgresDatabaseConfigured() || !isR2Configured()) {
      res.status(503).json({ error: 'FRAME_VIEWER_STORAGE_UNAVAILABLE', message: 'Verified frame viewer requires PostgreSQL and Cloudflare R2.' });
      return;
    }
    const [{ PostgresFrameCheckpointDb }, { readR2Object }, { fetchVerifiedShotFramePng, FrameViewerError }] = await Promise.all([
      import('./postgresStore'),
      import('./r2'),
      import('./autonomous/frameViewerService'),
    ]);
    try {
      const verified = await fetchVerifiedShotFramePng({
        jobId: status.job.jobId,
        runId: status.run.runId,
        ownerUserId: status.run.ownerUserId ?? req.userId!,
        sceneId,
        revisionHash: status.run.revisionHash,
        frameNumber,
        runRenderProfile: status.run.renderProfile ?? null,
        runRenderProfileHash: status.run.renderProfileHash ?? null,
        db: new PostgresFrameCheckpointDb(),
        readR2Object,
      });
      res.setHeader('Content-Type', verified.mimeType);
      res.setHeader('Cache-Control', 'private, no-store');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('X-Frame-Sha256', verified.checkpoint.sha256);
      res.setHeader('X-Frame-Profile', verified.profileId);
      res.status(200).send(verified.buffer);
    } catch (err) {
      if (err instanceof FrameViewerError) {
        res.status(err.httpStatus).json({ error: err.code, message: err.message });
        return;
      }
      throw err;
    }
  } catch (error) {
    const err = error as Error;
    res.status(503).json({ error: 'VERIFIED_FRAME_FETCH_FAILED', message: sanitizeProductionFailureMessage(err.message) });
  }
});

// Production Observability (Workstream 4): real worker heartbeats, operational phase, lease/memory health.
app.get('/api/creative/production/jobs/:jobId/observability', requireFirebaseUser, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  const jobId = String(req.params.jobId ?? '').trim();
  const orchestrator = getProductionOrchestrator();
  if (!orchestrator) { res.status(503).json({ error: 'PRODUCTION_ORCHESTRATOR_NOT_CONFIGURED' }); return; }
  try {
    const status = await orchestrator.getJobStatus(jobId, req.userId!);
    if (!status) { res.status(404).json({ error: 'PRODUCTION_JOB_NOT_FOUND' }); return; }
    const { isPostgresDatabaseConfigured } = await import('./productionReadiness');
    const { buildJobObservabilitySnapshot } = await import('./autonomous/productionObservability');
    let workerHeartbeats: Awaited<ReturnType<typeof import('./postgresStore')['listPostgresWorkerHeartbeats']>> = [];
    if (isPostgresDatabaseConfigured()) {
      const { listPostgresWorkerHeartbeats } = await import('./postgresStore');
      workerHeartbeats = await listPostgresWorkerHeartbeats({ jobId, limit: 25 }).catch(() => []);
    }
    const snapshot = buildJobObservabilitySnapshot({
      job: status.job,
      run: status.run,
      tasks: status.tasks,
      workerHeartbeats,
    });
    res.setHeader('Cache-Control', 'no-store');
    res.status(200).json(snapshot);
  } catch (error) {
    const err = error as Error;
    res.status(503).json({ error: 'PRODUCTION_OBSERVABILITY_FAILED', message: sanitizeProductionFailureMessage(err.message) });
  }
});

app.get('/api/creative/production/workers/observability', requireFirebaseUser, async (_req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const { isPostgresDatabaseConfigured } = await import('./productionReadiness');
    const { evaluateWorkerHealth } = await import('./autonomous/productionObservability');
    if (!isPostgresDatabaseConfigured()) {
      res.setHeader('Cache-Control', 'no-store');
      res.status(200).json({ observedAt: new Date().toISOString(), postgresConfigured: false, workers: [] });
      return;
    }
    const { listPostgresWorkerHeartbeats } = await import('./postgresStore');
    const heartbeats = await listPostgresWorkerHeartbeats({ limit: 25 });
    const nowMs = Date.now();
    const workers = heartbeats.map(hb => evaluateWorkerHealth(hb, nowMs));
    res.setHeader('Cache-Control', 'no-store');
    res.status(200).json({ observedAt: new Date(nowMs).toISOString(), postgresConfigured: true, workers });
  } catch (error) {
    const err = error as Error;
    res.status(503).json({ error: 'WORKER_OBSERVABILITY_FAILED', message: sanitizeProductionFailureMessage(err.message) });
  }
});

app.get('/api/system/firestore-diagnostics', requireFirebaseUser, async (_req: AuthenticatedRequest, res: Response): Promise<void> => {
  const { getFirestoreQuotaDiagnostics } = await import('./firestoreQuotaGuard');
  res.setHeader('Cache-Control', 'no-store');
  res.status(200).json(getFirestoreQuotaDiagnostics());
});

app.get('/api/creative/production/readiness', async (_req: Request, res: Response): Promise<void> => {
  try {
    const [{ getProductionPersistenceReadiness }, { getLastBroadcastRuntimeCapabilities }] = await Promise.all([
      import('./productionReadiness'),
      import('./autonomous/hostedBlenderSceneRenderer'),
    ]);
    const [readiness, runtime] = await Promise.all([
      Promise.resolve(getProductionPersistenceReadiness()),
      getLastBroadcastRuntimeCapabilities(),
    ]);
    res.setHeader('Cache-Control', 'no-store');
    res.status(200).json({ ...readiness, runtime });
  } catch (error) {
    res.status(503).json({
      error: 'PRODUCTION_READINESS_CHECK_FAILED',
      message: error instanceof Error ? error.message : 'Unable to inspect production readiness.',
    });
  }
});

app.post('/api/creative/production/readiness/verify', requireFirebaseUser, async (_req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const { verifyProductionPersistenceConnectivity } = await import('./productionReadiness');
    const result = await verifyProductionPersistenceConnectivity();
    res.setHeader('Cache-Control', 'no-store');
    res.status(result.ok ? 200 : 503).json(result);
  } catch (error) {
    res.status(503).json({
      error: 'PRODUCTION_CONNECTIVITY_VERIFY_FAILED',
      message: error instanceof Error ? error.message : 'Unable to verify Firestore and Cloudflare R2 connectivity.',
    });
  }
});

// Zero-Firestore, zero-Gemini endpoints for The Last Broadcast pinned Blender Rev 10 source inspection & verified shot previews.
app.get('/api/creative/production/last-broadcast/source', async (_req: Request, res: Response): Promise<void> => {
  try {
    const { getLastBroadcastSourceStatus } = await import('./autonomous/hostedBlenderSceneRenderer');
    const status = await getLastBroadcastSourceStatus();
    res.setHeader('Cache-Control', 'no-store');
    res.status(200).json(status);
  } catch (error) {
    res.status(503).json({
      error: 'LAST_BROADCAST_SOURCE_STATUS_FAILED',
      message: error instanceof Error ? error.message : 'Unable to read hosted Blender source status.',
    });
  }
});

app.post('/api/creative/production/last-broadcast/inspect', requireFirebaseUser, async (_req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const { getLastBroadcastRuntimeCapabilities, inspectHostedBlenderScene } = await import('./autonomous/hostedBlenderSceneRenderer');
    const caps = await getLastBroadcastRuntimeCapabilities();
    const missing: string[] = [];
    if (!caps.r2Configured) missing.push('Cloudflare R2 credentials (R2_ACCOUNT_ID, R2_BUCKET_NAME, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY)');
    if (!caps.blenderAvailable) missing.push('Blender 5.2.5 LTS binary (BLENDER_BINARY)');
    if (missing.length > 0) {
      res.status(503).json({
        error: 'BLENDER_INSPECTION_PREREQUISITES_MISSING',
        missing,
        runtime: caps,
        message: `Live Blender inspection requires: ${missing.join(' and ')}. Run "npm run import:last-broadcast-blend" on the Blender 5.2.5 worker node to verify scene.blend and publish the 12 shot previews to R2.`,
      });
      return;
    }
    const manifest = await inspectHostedBlenderScene({ renderPreviews: true, uploadToR2: true });
    res.setHeader('Cache-Control', 'no-store');
    res.status(200).json({ manifest });
  } catch (error) {
    const err = error as Error;
    res.status(503).json({
      error: 'BLENDER_INSPECTION_FAILED',
      message: sanitizeProductionFailureMessage(err.message),
    });
  }
});

app.get('/api/creative/production/last-broadcast/previews/:shotId', async (req: Request, res: Response): Promise<void> => {
  const shotId = String(req.params.shotId ?? '').trim();
  if (!/^[0-9]{2}_[A-Z0-9_]{3,40}$/.test(shotId)) {
    res.status(400).json({ error: 'INVALID_SHOT_ID' });
    return;
  }
  const { resolveLastBroadcastPreviewBuffer } = await import('./autonomous/hostedBlenderSceneRenderer');
  const resolved = await resolveLastBroadcastPreviewBuffer(shotId);
  if (!resolved) {
    res.status(404).json({ error: 'SHOT_PREVIEW_NOT_GENERATED' });
    return;
  }
  res.setHeader('Content-Type', resolved.mimeType);
  res.setHeader('Cache-Control', 'public, max-age=300');
  res.status(200).send(resolved.buffer);
});

app.get('/api/creative/production/render-profiles', async (_req: Request, res: Response): Promise<void> => {
  const { DEFAULT_PRODUCTION_RENDER_PROFILE, listRenderProfiles } = await import('./autonomous/renderProfiles');
  res.setHeader('Cache-Control', 'no-store');
  res.status(200).json({
    defaultProfile: DEFAULT_PRODUCTION_RENDER_PROFILE,
    profiles: listRenderProfiles(),
  });
});

app.get('/api/creative/production/last-broadcast/benchmarks', requireFirebaseUser, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const shotIdRaw = typeof req.query.shotId === 'string' ? req.query.shotId.trim() : undefined;
    if (shotIdRaw && !/^[0-9]{2}_[A-Z0-9_]{3,40}$/.test(shotIdRaw)) {
      res.status(400).json({ error: 'INVALID_SHOT_ID' });
      return;
    }
    const requestedLimit = Number(req.query.limit ?? 10);
    const limit = Number.isFinite(requestedLimit) ? Math.max(1, Math.min(25, Math.floor(requestedLimit))) : 10;
    const { isPostgresDatabaseConfigured } = await import('./productionReadiness');
    if (!isPostgresDatabaseConfigured()) {
      res.setHeader('Cache-Control', 'no-store');
      res.status(200).json({ benchmarks: [], postgresConfigured: false });
      return;
    }
    const { listPostgresBenchmarkReports } = await import('./postgresStore');
    const benchmarks = await listPostgresBenchmarkReports(shotIdRaw, limit);
    res.setHeader('Cache-Control', 'no-store');
    res.status(200).json({ benchmarks, postgresConfigured: true });
  } catch (error) {
    const err = error as Error;
    res.status(503).json({
      error: 'LAST_BROADCAST_BENCHMARK_LIST_FAILED',
      message: sanitizeProductionFailureMessage(err.message),
    });
  }
});

const lastBroadcastBenchmarkRequestSchema = z.object({
  shotId: z.string().trim().regex(/^[0-9]{2}_[A-Z0-9_]{3,40}$/).optional(),
  profiles: z.array(z.enum(['production', 'balanced', 'accelerated', 'preview'])).min(1).max(4).optional(),
  samplingMode: z.enum(['representative', 'temporal-sequence', 'full-shot']).optional(),
  uploadToR2: z.boolean().optional(),
});

app.post('/api/creative/production/last-broadcast/benchmarks', requireFirebaseUser, express.json({ limit: '16kb', strict: true }), async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  const parsed = lastBroadcastBenchmarkRequestSchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    res.status(400).json({ error: 'INVALID_BENCHMARK_REQUEST', message: parsed.error.issues[0]?.message ?? 'Invalid benchmark parameters.' });
    return;
  }
  try {
    const allowed = await consumeRateLimit(req.userId!, 'generation', 6, 60 * 60_000);
    if (!allowed) {
      res.status(429).json({ error: 'BENCHMARK_RATE_LIMITED', message: 'Too many benchmark requests recently.' });
      return;
    }
    const [{ getLastBroadcastRuntimeCapabilities }, { runIsolatedBlenderRenderBenchmark }] = await Promise.all([
      import('./autonomous/hostedBlenderSceneRenderer'),
      import('./autonomous/blenderRenderBenchmark'),
    ]);
    const runtime = await getLastBroadcastRuntimeCapabilities();
    const shotId = parsed.data.shotId ?? '01_CITY_DAWN';
    const samplingMode = parsed.data.samplingMode ?? 'representative';
    const missing: string[] = [];
    if (!runtime.r2Configured) missing.push('Cloudflare R2 credentials');
    if (!runtime.blenderAvailable) missing.push('Blender 5.2.5 LTS binary (BLENDER_BINARY)');
    if (missing.length > 0) {
      res.status(503).json({
        error: 'BLENDER_BENCHMARK_PREREQUISITES_MISSING',
        missing,
        runtime,
        operatorCommand: `npm run benchmark:last-broadcast -- --shot ${shotId} --profiles production,balanced,accelerated --mode ${samplingMode} --upload-r2`,
        message: `Isolated multi-frame benchmark requires ${missing.join(' and ')}. Run "npm run benchmark:last-broadcast -- --shot ${shotId} --profiles production,balanced,accelerated --mode ${samplingMode} --upload-r2" on the Blender 5.2.5 worker host so active production tasks remain untouched.`,
      });
      return;
    }
    const report = await runIsolatedBlenderRenderBenchmark({
      shotId,
      profiles: parsed.data.profiles ?? ['production', 'balanced', 'accelerated'],
      samplingMode,
      uploadReportToR2: parsed.data.uploadToR2 ?? true,
    });
    const { isPostgresDatabaseConfigured } = await import('./productionReadiness');
    if (isPostgresDatabaseConfigured()) {
      const { savePostgresBenchmarkReport } = await import('./postgresStore');
      await savePostgresBenchmarkReport(report, req.userId).catch(() => undefined);
    }
    res.setHeader('Cache-Control', 'no-store');
    res.status(200).json({ report });
  } catch (error) {
    const err = error as Error;
    const isNotFound = /BENCHMARK_SHOT_NOT_FOUND/.test(err.message);
    res.status(isNotFound ? 404 : 503).json({
      error: isNotFound ? 'BENCHMARK_SHOT_NOT_FOUND' : 'LAST_BROADCAST_BENCHMARK_FAILED',
      message: sanitizeProductionFailureMessage(err.message),
    });
  }
});

app.post('/api/creative/production/jobs/:jobId/cancel', requireFirebaseUser, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const orchestrator = getProductionOrchestrator();
    if (!orchestrator) { res.status(503).json({ error: 'PRODUCTION_ORCHESTRATOR_NOT_CONFIGURED' }); return; }
    const job = await orchestrator.cancelProductionJob(String(req.params.jobId), req.userId!);
    if (!job) { res.status(404).json({ error: 'PRODUCTION_JOB_NOT_FOUND' }); return; }
    res.status(200).json({ job });
  } catch (error) {
    const err = error as Error;
    res.status(409).json({ error: 'PRODUCTION_JOB_CANCEL_FAILED', message: sanitizeProductionFailureMessage(err.message) });
  }
});

app.post('/api/creative/production/jobs/:jobId/approve', requireFirebaseUser, express.json({ limit: '8kb', strict: true }), async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  const notes = typeof req.body?.notes === 'string' ? req.body.notes.trim().slice(0, 1000) : undefined;
  try {
    const orchestrator = getProductionOrchestrator();
    if (!orchestrator) { res.status(503).json({ error: 'PRODUCTION_ORCHESTRATOR_NOT_CONFIGURED' }); return; }
    const run = await orchestrator.approveProductionJob(String(req.params.jobId), req.userId!, notes);
    res.status(200).json({ run });
  } catch (error) {
    const err = error as Error;
    const status = err.message === 'PRODUCTION_JOB_NOT_FOUND' ? 404 : 409;
    res.status(status).json({ error: 'PRODUCTION_APPROVAL_FAILED', message: sanitizeProductionFailureMessage(err.message) });
  }
});

app.get('/api/creative/providers', requireFirebaseUser, (_req: AuthenticatedRequest, res: Response): void => {
  res.setHeader('Cache-Control', 'no-store');
  res.status(200).json({
    primaryProvider: 'gemini',
    tts: ttsOrchestrator.listProviders().map(p => ({ provider: p.provider, displayName: p.displayName, configured: p.configured, models: p.models, defaultModel: p.defaultModel })),
    generative: generativeModelRouter.listProviders().map(p => ({ provider: p.provider, displayName: p.displayName, configured: p.configured, supportedModalities: p.supportedModalities, models: p.models, defaultModel: p.defaultModel })),
  });
});

app.post('/api/creative/tts/synthesize', requireFirebaseUser, express.json({ limit: '32kb', strict: true }), async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  const parsed = ttsSynthesisSchema.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: 'INVALID_TTS_REQUEST', message: parsed.error.issues[0]?.message ?? 'Invalid speech request.' }); return; }
  try {
    if (parsed.data.provider) ttsOrchestrator.enableProvider(parsed.data.provider);
    const output = await ttsOrchestrator.synthesize(parsed.data, { normalizeWithFfmpeg: true });
    const stored = await persistCreativeMedia({
      userId: req.userId!, buffer: output.normalizedBuffer, mimeType: output.normalizedMimeType,
      sha256: createHash('sha256').update(output.normalizedBuffer).digest('hex'),
      provider: output.provider, model: output.model, modality: 'audio',
    });
    res.status(200).json({
      provider: output.provider, model: output.model, voice: output.voice, languageCode: output.languageCode,
      durationMs: output.durationMs, sampleRateHz: output.sampleRateHz, channels: output.channels,
      normalizedMimeType: output.normalizedMimeType, media: stored.media, downloadUrl: stored.downloadUrl,
      wordTimings: output.wordTimings, visemeCues: output.visemeCues,
    });
  } catch (error) {
    const err = error as Error & { code?: string };
    const unavailable = err instanceof TtsProviderError && err.code === 'TTS_PROVIDER_UNAVAILABLE';
    res.status(unavailable ? 503 : 502).json({ error: err.code ?? 'TTS_SYNTHESIS_FAILED', message: err.message });
  }
});

app.post('/api/creative/media/generate', requireFirebaseUser, express.json({ limit: '16mb', strict: true }), async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  const parsed = generativeMediaSchema.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: 'INVALID_GENERATIVE_REQUEST', message: parsed.error.issues[0]?.message ?? 'Invalid media generation request.' }); return; }
  try {
    if (parsed.data.preferredProvider) generativeModelRouter.enableProvider(parsed.data.preferredProvider);
    const result = await generativeModelRouter.generateWithFailover(parsed.data);
    const stored = await persistCreativeMedia({
      userId: req.userId!, buffer: result.result.buffer, mimeType: result.result.mimeType,
      sha256: result.result.provenance.sha256, provider: result.result.provenance.provider,
      model: result.result.provenance.model,
      modality: result.result.modality === 'image' ? 'image' : 'video',
    });
    res.status(200).json({
      provider: result.result.provenance.provider,
      model: result.result.provenance.model,
      modality: result.result.modality,
      mimeType: result.result.mimeType,
      sha256: result.result.provenance.sha256,
      byteLength: result.result.provenance.byteLength,
      latencyMs: result.result.provenance.latencyMs,
      attemptedProviders: result.attemptedProviders,
      media: stored.media,
      downloadUrl: stored.downloadUrl,
    });
  } catch (error) {
    const err = error as Error & { code?: string };
    const unavailable = err instanceof GenerativeProviderError && err.code === 'GENERATIVE_PROVIDER_UNAVAILABLE';
    res.status(unavailable ? 503 : 502).json({ error: err.code ?? 'GENERATIVE_MEDIA_FAILED', message: err.message });
  }
});

app.get('/api/ai/motion/capabilities', (_req: Request, res: Response): void => {
  res.setHeader('Cache-Control', 'no-store');
  res.status(200).json(getMotionAiCapabilities());
});

app.post(
  '/api/ai/motion/storyboard',
  requireFirebaseUser,
  express.json({ limit: '4mb', strict: true }),
  async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const userId = req.userId;
    if (!userId) { res.status(401).json({ error: 'UNAUTHENTICATED' }); return; }

    const parsed = MotionAiBriefSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: 'INVALID_MOTION_AI_BRIEF',
        message: parsed.error.issues[0]?.message ?? 'Invalid Motion AI creative brief.',
      });
      return;
    }

    try {
      const allowed = await consumeRateLimit(userId, 'generation', 20, 60 * 60_000);
      if (!allowed) {
        res.status(429).json({
          error: 'MOTION_AI_RATE_LIMITED',
          message: 'Too many storyboard requests recently. Please wait a few minutes.',
        });
        return;
      }
    } catch {
      // Allow graceful continuation if rate limit backend is unavailable in local dev.
    }

    try {
      const result = await generateMotionStoryboardWithGemini(parsed.data);
      res.status(200).json(result);
    } catch (error) {
      const mapped = formatMotionAiError(error);
      res.status(mapped.status).json({ error: mapped.code, message: mapped.message });
    }
  },
);

app.post(
  '/api/ai/motion/jobs',
  requireFirebaseUser,
  express.json({ limit: '4mb', strict: true }),
  async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const userId = req.userId;
    if (!userId) { res.status(401).json({ error: 'UNAUTHENTICATED' }); return; }

    const parsed = motionAiJobCreateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: 'INVALID_MOTION_AI_JOB',
        message: parsed.error.issues[0]?.message ?? 'Invalid Motion AI job payload.',
      });
      return;
    }

    const needsGemini = !parsed.data.storyboard || parsed.data.enrichSvgWithGemini !== false;
    if (needsGemini && !(process.env.GEMINI_API_KEY || '').trim()) {
      res.status(503).json({
        error: 'GEMINI_API_KEY_NOT_CONFIGURED',
        message: 'GEMINI_API_KEY is not configured on the server.',
      });
      return;
    }

    try {
      const allowed = await consumeRateLimit(userId, 'generation', 20, 60 * 60_000);
      if (!allowed) {
        res.status(429).json({
          error: 'MOTION_AI_RATE_LIMITED',
          message: 'Too many AI productions started recently. Please wait a few minutes.',
        });
        return;
      }
    } catch {
      // Graceful fallback in local dev when Firestore rate limit store is unavailable.
    }

    try {
      const job = await motionAiJobManager.createJob(
        userId,
        parsed.data.brief,
        parsed.data.storyboard,
        { enrichSvgWithGemini: parsed.data.enrichSvgWithGemini },
      );
      res.status(202).json({ job });
    } catch (error) {
      const mapped = formatMotionAiError(error);
      res.status(mapped.status).json({ error: mapped.code, message: mapped.message });
    }
  },
);

app.get('/api/ai/motion/jobs/:jobId', requireFirebaseUser, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  const userId = req.userId;
  if (!userId) { res.status(401).json({ error: 'UNAUTHENTICATED' }); return; }
  try {
    const job = await motionAiJobManager.getJob(userId, String(req.params.jobId ?? ''));
    if (!job) { res.status(404).json({ error: 'JOB_NOT_FOUND', message: 'Motion AI job not found.' }); return; }
    res.setHeader('Cache-Control', 'no-store');
    res.status(200).json({ job });
  } catch (error) {
    const mapped = formatMotionAiError(error);
    res.status(mapped.status).json({ error: mapped.code, message: mapped.message });
  }
});

app.post('/api/ai/motion/jobs/:jobId/cancel', requireFirebaseUser, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  const userId = req.userId;
  if (!userId) { res.status(401).json({ error: 'UNAUTHENTICATED' }); return; }
  try {
    const job = await motionAiJobManager.cancelJob(userId, String(req.params.jobId ?? ''));
    if (!job) { res.status(404).json({ error: 'JOB_NOT_FOUND', message: 'Motion AI job not found.' }); return; }
    res.status(200).json({ job });
  } catch (error) {
    const mapped = formatMotionAiError(error);
    res.status(mapped.status).json({ error: mapped.code, message: mapped.message });
  }
});

app.post(
  '/api/ai/motion/jobs/:jobId/retry-scene',
  requireFirebaseUser,
  express.json({ limit: '32kb', strict: true }),
  async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const userId = req.userId;
    if (!userId) { res.status(401).json({ error: 'UNAUTHENTICATED' }); return; }
    const parsed = motionAiRetrySceneSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'INVALID_SCENE_INDEX', message: 'Provide a valid sceneIndex.' });
      return;
    }
    try {
      const job = await motionAiJobManager.retryScene(userId, String(req.params.jobId ?? ''), parsed.data.sceneIndex);
      if (!job) { res.status(404).json({ error: 'JOB_NOT_FOUND', message: 'Motion AI job or scene not found.' }); return; }
      res.status(200).json({ job });
    } catch (error) {
      const mapped = formatMotionAiError(error);
      res.status(mapped.status).json({ error: mapped.code, message: mapped.message });
    }
  },
);

app.get('/api/ai/motion/audio/:fileName', (req: Request, res: Response): void => {
  const fileName = String(req.params.fileName ?? '');
  const resolvedPath = resolveGeneratedMotionAudioPath(fileName);
  if (!resolvedPath) {
    res.status(404).json({ error: 'AUDIO_NOT_FOUND', message: 'Generated audio clip not found or expired.' });
    return;
  }
  res.setHeader('Content-Type', 'audio/wav');
  res.setHeader('Cache-Control', 'private, max-age=3600');
  res.sendFile(resolvedPath);
});

const motionProjectVoiceoverRequestSchema = z.object({
  project: z.any(),
  voice: z.enum(['Charon', 'Kore', 'Puck', 'Fenrir', 'Zephyr']).optional(),
  scoreMood: z.enum(['editorial-pulse', 'scientific-ambient', 'noir-tension', 'none']).optional(),
  includeVoiceover: z.boolean().optional(),
  includeScore: z.boolean().optional(),
  narrationTone: z.string().max(40).optional(),
  language: z.string().max(40).optional(),
  autoFitSceneTiming: z.boolean().optional(),
});

app.post(
  '/api/ai/motion/voiceover',
  requireFirebaseUser,
  express.json({ limit: '6mb', strict: true }),
  async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const userId = req.userId;
    if (!userId) { res.status(401).json({ error: 'UNAUTHENTICATED' }); return; }

    const parsedBody = motionProjectVoiceoverRequestSchema.safeParse(req.body);
    if (!parsedBody.success) {
      res.status(400).json({
        error: 'INVALID_VOICEOVER_REQUEST',
        message: parsedBody.error.issues[0]?.message ?? 'Invalid voiceover synthesis request.',
      });
      return;
    }

    const parsedProject = MotionProjectSchema.safeParse(parsedBody.data.project);
    if (!parsedProject.success) {
      res.status(400).json({
        error: 'INVALID_MOTION_PROJECT',
        message: 'The current Motion Studio project failed schema validation.',
      });
      return;
    }

    const includeVoiceover = parsedBody.data.includeVoiceover !== false;
    if (includeVoiceover && !(process.env.GEMINI_API_KEY || '').trim()) {
      res.status(503).json({
        error: 'GEMINI_API_KEY_NOT_CONFIGURED',
        message: 'GEMINI_API_KEY is not configured on the server for Gemini TTS narration.',
      });
      return;
    }

    try {
      const allowed = await consumeRateLimit(userId, 'generation', 20, 60 * 60_000);
      if (!allowed) {
        res.status(429).json({
          error: 'MOTION_AI_RATE_LIMITED',
          message: 'Too many voiceover requests recently. Please wait a few minutes.',
        });
        return;
      }
    } catch {
      // Graceful fallback in local dev.
    }

    try {
      const normalizedProject = {
        ...parsedProject.data,
        fps: parsedProject.data.fps ?? 30,
      } as unknown as Parameters<typeof synthesizeProjectVoiceoverAndScore>[0];
      const result = await synthesizeProjectVoiceoverAndScore(normalizedProject, {
        voice: parsedBody.data.voice ?? 'Charon',
        scoreMood: parsedBody.data.scoreMood ?? 'editorial-pulse',
        includeVoiceover,
        includeScore: parsedBody.data.includeScore !== false,
        narrationTone: parsedBody.data.narrationTone,
        language: parsedBody.data.language ?? parsedProject.data.aiMeta?.language ?? 'English',
        autoFitSceneTiming: parsedBody.data.autoFitSceneTiming ?? false,
      });
      res.status(200).json(result);
    } catch (error) {
      const mapped = formatMotionAiError(error);
      res.status(mapped.status).json({ error: mapped.code, message: mapped.message });
    }
  },
);

app.post(
  '/api/ai/motion/revise',
  requireFirebaseUser,
  express.json({ limit: '4mb', strict: true }),
  async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const userId = req.userId;
    if (!userId) { res.status(401).json({ error: 'UNAUTHENTICATED' }); return; }

    const parsedMeta = MotionAiRevisionRequestSchema.safeParse(req.body);
    if (!parsedMeta.success) {
      res.status(400).json({
        error: 'INVALID_REVISION_REQUEST',
        message: parsedMeta.error.issues[0]?.message ?? 'Invalid revision request.',
      });
      return;
    }

    const parsedProject = MotionProjectSchema.safeParse(req.body?.project);
    if (!parsedProject.success) {
      res.status(400).json({
        error: 'INVALID_MOTION_PROJECT',
        message: 'The current Motion Studio project failed schema validation.',
      });
      return;
    }

    try {
      const allowed = await consumeRateLimit(userId, 'generation', 30, 60 * 60_000);
      if (!allowed) {
        res.status(429).json({
          error: 'MOTION_AI_RATE_LIMITED',
          message: 'Too many AI revisions recently. Please wait a few minutes.',
        });
        return;
      }
    } catch {
      // Graceful fallback in local dev
    }

    try {
      const revised = await reviseMotionProjectWithGemini({
        project: parsedProject.data as unknown as import('../src/lib/motion/motionTypes').MotionProject,
        scope: parsedMeta.data.scope,
        activeSceneId: parsedMeta.data.activeSceneId,
        selectedLayerIds: parsedMeta.data.selectedLayerIds,
        instruction: parsedMeta.data.instruction,
      });
      res.status(200).json(revised);
    } catch (error) {
      const mapped = formatMotionAiError(error);
      res.status(mapped.status).json({ error: mapped.code, message: mapped.message });
    }
  },
);

registerImessagePrankRoutes(app, requireFirebaseUser);

app.use(express.json({ limit: '32kb', strict: true, verify: (req, _res, buffer) => { (req as RawBodyRequest).rawBody = Buffer.from(buffer); } }));

async function getFirebaseSigningCerts(): Promise<Record<string, string>> {
  if (firebaseCerts && firebaseCerts.expiresAt > Date.now()) return firebaseCerts.keys;
  const response = await fetch('https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com');
  if (!response.ok) throw new Error('Unable to retrieve Firebase signing certificates');
  const keys = await response.json() as Record<string, string>;
  const cacheControl = response.headers.get('cache-control') ?? '';
  const maxAge = Number(cacheControl.match(/max-age=(\d+)/)?.[1] ?? 3600);
  firebaseCerts = { keys, expiresAt: Date.now() + Math.max(60, maxAge) * 1000 };
  return keys;
}

async function requireFirebaseUser(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
  const projectId = resolveFirestoreProjectId();
  if (!projectId) { res.status(503).json({ error: 'AUTH_NOT_CONFIGURED', message: 'Authentication is not configured.' }); return; }
  const customTokenHeader = req.headers['x-firebase-id-token'];
  const customToken = typeof customTokenHeader === 'string' ? customTokenHeader.trim() : '';
  const [scheme, bearerToken] = (req.headers.authorization ?? '').split(' ');
  const token = customToken || (scheme === 'Bearer' ? bearerToken : '');
  if (!token) { res.status(401).json({ error: 'UNAUTHENTICATED' }); return; }

  if (process.env.FIREBASE_AUTH_EMULATOR_HOST && process.env.NODE_ENV !== 'production') {
    try {
      // Signature bypass is permitted only for a local Auth Emulator process.
      const payloadPart = token.split('.')[1];
      if (!payloadPart) throw new Error('Malformed emulator token');
      const payload = JSON.parse(Buffer.from(payloadPart, 'base64url').toString('utf8')) as { sub?: string; aud?: string; iss?: string; exp?: number; email?: string };
      if (!payload.sub || payload.aud !== projectId || payload.iss !== `https://securetoken.google.com/${projectId}` || !payload.exp || payload.exp <= Date.now() / 1000) {
        res.status(401).json({ error: 'INVALID_EMULATOR_TOKEN' }); return;
      }
      req.userId = payload.sub;
      req.email = typeof payload.email === 'string' ? payload.email : undefined;
      next(); return;
    } catch {
      res.status(401).json({ error: 'INVALID_EMULATOR_TOKEN' }); return;
    }
  }

  try {
    const certs = await getFirebaseSigningCerts();
    const ticket = await oauthClient.verifySignedJwtWithCertsAsync(
      token,
      certs,
      projectId,
      [`https://securetoken.google.com/${projectId}`],
    );
    const payload = ticket.getPayload();
    if (!payload?.sub || payload.sub.length > 128 || payload.aud !== projectId) {
      res.status(401).json({ error: 'INVALID_ID_TOKEN' }); return;
    }
    req.userId = payload.sub;
    req.email = typeof payload.email === 'string' ? payload.email : undefined;
    next(); return;
  } catch {
    res.status(401).json({ error: 'INVALID_ID_TOKEN' }); return;
  }
}


app.post(
  '/api/exports/mp4',
  requireFirebaseUser,
  express.raw({ type: 'video/webm', limit: MAX_WEBM_EXPORT_BYTES }),
  async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const userId = req.userId;
    const input = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
    const bitrate = normalizeMp4Bitrate(req.headers['x-export-bitrate-mbps']);
    if (!userId) { res.status(401).json({ error: 'UNAUTHENTICATED' }); return; }
    if (!bitrate) { res.status(400).json({ error: 'INVALID_VIDEO_BITRATE', message: 'Choose 8, 12, 20 or 30 Mbps.' }); return; }
    if (!isWebmPayload(input)) { res.status(400).json({ error: 'INVALID_WEBM_PAYLOAD', message: 'Upload a valid WebM video export.' }); return; }
    if (input.length > MAX_WEBM_EXPORT_BYTES) {
      res.status(413).json({ error: 'VIDEO_EXPORT_TOO_LARGE', message: 'WebM source videos must be 200 MB or smaller.' });
      return;
    }

    let allowed = false;
    try { allowed = await consumeRateLimit(userId, 'mp4-export', 3, 10 * 60_000); }
    catch {
      res.status(503).json({ error: 'RATE_LIMIT_STORAGE_UNAVAILABLE', message: 'MP4 export is temporarily unavailable. Please try again.' });
      return;
    }
    if (!allowed) {
      res.status(429).json({ error: 'MP4_EXPORT_RATE_LIMITED', message: 'You have reached the MP4 conversion limit. Try again in a few minutes.' });
      return;
    }

    const releaseFfmpegSlot = tryAcquireFfmpegSlot();
    if (!releaseFfmpegSlot) {
      res.status(503).json({ error: 'MP4_CONVERSION_BUSY', message: 'Another MP4 export is being processed. Please retry in a moment. WebM remains available.' });
      return;
    }

    let transcoded: Awaited<ReturnType<typeof transcodeWebmToMp4>> | undefined;
    try {
      const rendererUrl = process.env.CHROMIUM_RENDERER_URL?.replace(/\/$/, '');
      const rendererToken = process.env.CHROMIUM_RENDERER_TOKEN;
      if (Boolean(rendererUrl) !== Boolean(rendererToken)) {
        console.warn('Dedicated MP4 worker is partially configured; falling back to local FFmpeg.', { userId });
      }

      if (rendererUrl && rendererToken) {
        let upstream: Awaited<ReturnType<typeof fetch>> | undefined;
        try {
          upstream = await fetch(rendererUrl + '/convert-mp4', {
            method: 'POST',
            headers: {
              Authorization: 'Bearer ' + rendererToken,
              'Content-Type': 'video/webm',
              'X-Export-Bitrate-Mbps': String(bitrate),
            },
            body: input,
            signal: AbortSignal.timeout(15 * 60_000),
          });
        } catch (workerError) {
          // Worker DNS, connection and timeout failures must not disable the
          // main container's already-installed FFmpeg converter.
          console.warn('Dedicated MP4 worker unavailable; using local FFmpeg.', {
            userId,
            error: workerError instanceof Error ? workerError.message.slice(0, 500) : 'Unknown worker error',
          });
        }

        if (upstream?.ok && upstream.body) {
          res.status(200);
          res.setHeader('Content-Type', 'video/mp4');
          res.setHeader('Content-Disposition', 'attachment; filename="conversation-studio.mp4"');
          res.setHeader('Cache-Control', 'no-store');
          const length = upstream.headers.get('content-length');
          if (length) res.setHeader('Content-Length', length);
          // Keep the single-conversion lock until the response has finished
          // streaming, not merely until the upstream request has returned headers.
          try {
            await pipeline(Readable.fromWeb(upstream.body as import('node:stream/web').ReadableStream), res);
          } catch (streamError) {
            // The response has started; it cannot safely be replaced with a
            // second conversion or a JSON body after a partial MP4 transfer.
            res.destroy(streamError instanceof Error ? streamError : undefined);
          }
          return;
        }

        if (upstream) {
          const detail = await upstream.json().catch(() => ({})) as { error?: string; message?: string };
          console.warn('Dedicated MP4 worker did not complete conversion; using local FFmpeg.', {
            userId,
            status: upstream.status,
            error: detail.error ?? 'MP4_WORKER_FAILED',
            message: detail.message?.slice(0, 500),
          });
        }
      }

      // The application image includes FFmpeg. It remains the reliable fallback
      // when the isolated worker is absent, busy, misconfigured or unreachable.
      transcoded = await transcodeWebmToMp4(input, bitrate);
      res.status(200);
      res.setHeader('Content-Type', 'video/mp4');
      res.setHeader('Content-Length', String(transcoded.size));
      res.setHeader('Content-Disposition', 'attachment; filename="conversation-studio.mp4"');
      res.setHeader('Cache-Control', 'no-store');
      await pipeline(createReadStream(transcoded.outputPath), res);
    } catch (error) {
      const code = error instanceof Error ? error.message : '';
      if (res.headersSent) {
        // A stream may fail after response headers have been sent. Destroy the
        // socket instead of attempting to send a second JSON response.
        res.destroy(error instanceof Error ? error : undefined);
      } else if (code === 'FFMPEG_NOT_INSTALLED' || code === 'FFPROBE_NOT_INSTALLED') {
        res.status(503).json({ error: 'MP4_CONVERTER_UNAVAILABLE', message: 'MP4 conversion is not configured on this server yet.' });
      } else if (code === 'FFMPEG_TIMEOUT' || code === 'FFPROBE_TIMEOUT') {
        res.status(504).json({ error: 'MP4_CONVERSION_TIMEOUT', message: 'The MP4 conversion or validation took too long. Try a lower resolution or bitrate.' });
      } else if (code === 'INVALID_WEBM_PAYLOAD') {
        res.status(400).json({ error: 'INVALID_WEBM_PAYLOAD' });
      } else {
        console.error('MP4 conversion failed', { userId, error: code.slice(0, 1500) });
        res.status(500).json({ error: 'MP4_CONVERSION_FAILED', message: 'The video could not be converted to MP4. WebM is still available as an alternative.' });
      }
    } finally {
      if (transcoded) {
        await transcoded.cleanup().catch(() => undefined);
      }
      releaseFfmpegSlot();
    }
  },
);

const VALID_EXPORT_STUDIOS = new Set<ExportStudioType>(['whatsapp', 'gmail', 'chrome', 'motion']);
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const createExportUploadSchema = z.object({
  projectId: z.string().trim().min(1).max(80),
  projectTitle: z.string().trim().min(1).max(120),
  studio: z.enum(['whatsapp', 'gmail', 'chrome', 'motion']),
  bitrateMbps: z.union([z.literal(8), z.literal(12), z.literal(20), z.literal(30)]).default(12),
  totalBytes: z.number().int().min(4).max(MAX_WEBM_EXPORT_BYTES),
  expectedDurationSec: z.number().positive().max(3600).optional(),
  chunkSize: z.number().int().min(256 * 1024).max(8 * 1024 * 1024).optional(),
  idempotencyKey: z.string().trim().max(120).optional(),
});

async function checkExportRateLimit(userId: string): Promise<'allowed' | 'limited' | 'unavailable'> {
  try {
    const allowed = await consumeRateLimit(userId, 'mp4-export', 12, 10 * 60_000);
    return allowed ? 'allowed' : 'limited';
  } catch (error) {
    if (isAssetRegistryIdentityUnavailable(error)) {
      return consumeLocalAssetUploadRateLimit(`export:${userId}`, 12, 10 * 60_000) ? 'allowed' : 'limited';
    }
    return 'unavailable';
  }
}

app.post(
  '/api/export-uploads',
  requireFirebaseUser,
  async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const userId = req.userId;
    if (!userId) { res.status(401).json({ error: 'UNAUTHENTICATED' }); return; }

    const parsed = createExportUploadSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'INVALID_UPLOAD_SESSION', message: 'Provide valid export upload metadata.' });
      return;
    }

    const rate = await checkExportRateLimit(userId);
    if (rate === 'unavailable') {
      res.status(503).json({ error: 'RATE_LIMIT_STORAGE_UNAVAILABLE', message: 'Export service is temporarily busy. Please retry.' });
      return;
    }
    if (rate === 'limited') {
      res.status(429).json({ error: 'EXPORT_RATE_LIMITED', message: 'Too many exports started recently. Please wait a few minutes.' });
      return;
    }

    try {
      const session = await createExportUploadSession({
        userId,
        projectId: parsed.data.projectId,
        projectTitle: parsed.data.projectTitle,
        studio: parsed.data.studio,
        bitrateMbps: parsed.data.bitrateMbps,
        totalBytes: parsed.data.totalBytes,
        expectedDurationSec: parsed.data.expectedDurationSec ?? null,
        chunkSize: parsed.data.chunkSize,
        idempotencyKey: parsed.data.idempotencyKey ?? null,
      });
      res.status(201).json({ upload: sanitizeUploadForClient(session) });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'UPLOAD_SESSION_CREATE_FAILED';
      res.status(message === 'VIDEO_EXPORT_TOO_LARGE' ? 413 : 400).json({ error: message, message });
    }
  },
);

app.get('/api/export-uploads/:uploadId', requireFirebaseUser, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  if (!req.userId) { res.status(401).json({ error: 'UNAUTHENTICATED' }); return; }
  if (!UUID_PATTERN.test(req.params.uploadId)) { res.status(400).json({ error: 'INVALID_UPLOAD_ID' }); return; }
  const upload = await getAuthorizedExportUploadAsync(req.userId, req.params.uploadId);
  if (!upload) { res.status(404).json({ error: 'UPLOAD_NOT_FOUND' }); return; }
  res.status(200).json({ upload: sanitizeUploadForClient(upload) });
});

app.patch('/api/export-uploads/:uploadId', requireFirebaseUser, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  if (!req.userId) { res.status(401).json({ error: 'UNAUTHENTICATED' }); return; }
  if (!UUID_PATTERN.test(req.params.uploadId)) { res.status(400).json({ error: 'INVALID_UPLOAD_ID' }); return; }
  const rawOffset = Number(req.headers['x-upload-offset']);
  if (!Number.isInteger(rawOffset) || rawOffset < 0) {
    res.status(400).json({ error: 'INVALID_UPLOAD_OFFSET', message: 'Missing or invalid X-Upload-Offset header.' });
    return;
  }

  try {
    const updated = await appendExportUploadChunkFromStream({
      userId: req.userId,
      uploadId: req.params.uploadId,
      offset: rawOffset,
      stream: req,
    });
    res.status(200).json({ upload: sanitizeUploadForClient(updated) });
  } catch (error) {
    const msg = error instanceof Error ? error.message : 'UPLOAD_CHUNK_FAILED';
    if (msg === 'UPLOAD_NOT_FOUND') { res.status(404).json({ error: msg }); return; }
    if (msg.startsWith('UPLOAD_OFFSET_MISMATCH:')) {
      const expected = Number(msg.split(':')[1] ?? 0);
      res.status(409).json({ error: 'UPLOAD_OFFSET_MISMATCH', receivedBytes: expected });
      return;
    }
    if (msg === 'UPLOAD_CHUNK_TOO_LARGE') { res.status(413).json({ error: msg }); return; }
    res.status(400).json({ error: msg, message: msg });
  }
});

app.post('/api/export-uploads/:uploadId/complete', requireFirebaseUser, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  if (!req.userId) { res.status(401).json({ error: 'UNAUTHENTICATED' }); return; }
  if (!UUID_PATTERN.test(req.params.uploadId)) { res.status(400).json({ error: 'INVALID_UPLOAD_ID' }); return; }
  try {
    const result = await completeExportUploadSession(req.userId, req.params.uploadId);
    if ('alreadyCompletedJobId' in result && result.alreadyCompletedJobId) {
      const existingJob = await getAuthorizedJobAsync(req.userId, result.alreadyCompletedJobId);
      if (existingJob) {
        res.status(202).json({ job: existingJob, upload: sanitizeUploadForClient(result.record) });
        return;
      }
    }
    if (!result.job) { res.status(500).json({ error: 'EXPORT_JOB_CREATE_FAILED' }); return; }
    res.status(202).json({ job: sanitizeJobForClient(result.job), upload: sanitizeUploadForClient(result.record) });
  } catch (error) {
    const msg = error instanceof Error ? error.message : 'UPLOAD_COMPLETE_FAILED';
    if (msg === 'UPLOAD_NOT_FOUND') { res.status(404).json({ error: msg }); return; }
    if (msg.startsWith('UPLOAD_INCOMPLETE:') || msg === 'INVALID_WEBM_PAYLOAD' || msg === 'UPLOAD_SIZE_MISMATCH') {
      res.status(400).json({ error: msg.split(':')[0], message: msg });
      return;
    }
    res.status(500).json({ error: 'UPLOAD_COMPLETE_FAILED', message: msg });
  }
});

app.delete('/api/export-uploads/:uploadId', requireFirebaseUser, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  if (!req.userId) { res.status(401).json({ error: 'UNAUTHENTICATED' }); return; }
  if (!UUID_PATTERN.test(req.params.uploadId)) { res.status(400).json({ error: 'INVALID_UPLOAD_ID' }); return; }
  const ok = await abortExportUploadSession(req.userId, req.params.uploadId);
  if (!ok) { res.status(404).json({ error: 'UPLOAD_NOT_FOUND' }); return; }
  res.sendStatus(204);
});

app.post(
  '/api/export-jobs',
  requireFirebaseUser,
  async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const userId = req.userId;
    if (!userId) { res.status(401).json({ error: 'UNAUTHENTICATED' }); return; }

    const bitrate = normalizeMp4Bitrate(req.headers['x-export-bitrate-mbps'] ?? 12);
    if (!bitrate) { res.status(400).json({ error: 'INVALID_VIDEO_BITRATE', message: 'Choose 8, 12, 20 or 30 Mbps.' }); return; }

    const rawStudio = String(req.headers['x-export-studio'] ?? 'motion').toLowerCase() as ExportStudioType;
    const studio: ExportStudioType = VALID_EXPORT_STUDIOS.has(rawStudio) ? rawStudio : 'motion';
    const rawProjectId = String(req.headers['x-export-project-id'] ?? 'project').trim().slice(0, 80);
    const rawProjectTitle = decodeURIComponent(String(req.headers['x-export-project-title'] ?? 'Untitled Project').slice(0, 300)).slice(0, 120);
    const durationHeader = Number(req.headers['x-export-duration-sec'] ?? 0);
    const expectedDurationSec = Number.isFinite(durationHeader) && durationHeader > 0 && durationHeader <= 3600 ? durationHeader : null;
    const idempotencyKey = typeof req.headers['idempotency-key'] === 'string'
      ? req.headers['idempotency-key'].trim().slice(0, 120) || null
      : null;

    const rate = await checkExportRateLimit(userId);
    if (rate === 'unavailable') {
      res.status(503).json({ error: 'RATE_LIMIT_STORAGE_UNAVAILABLE', message: 'Export service is temporarily busy. Please retry.' });
      return;
    }
    if (rate === 'limited') {
      res.status(429).json({ error: 'EXPORT_RATE_LIMITED', message: 'Too many exports started recently. Please wait a few minutes.' });
      return;
    }

    try {
      const streamed = await streamRequestWebmToTempFile(req, MAX_WEBM_EXPORT_BYTES);
      const job = await createBackgroundExportJobFromFile({
        userId,
        projectId: rawProjectId,
        projectTitle: rawProjectTitle,
        studio,
        tempDir: streamed.tempDir,
        sourcePath: streamed.sourcePath,
        bitrateMbps: bitrate,
        expectedDurationSec,
        idempotencyKey,
      });
      res.status(202).json({ job: sanitizeJobForClient(job) });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'EXPORT_JOB_CREATE_FAILED';
      if (message === 'VIDEO_EXPORT_TOO_LARGE') {
        res.status(413).json({ error: 'VIDEO_EXPORT_TOO_LARGE', message: 'WebM recordings must be 200 MB or smaller.' });
        return;
      }
      if (message === 'INVALID_WEBM_PAYLOAD') {
        res.status(400).json({ error: 'INVALID_WEBM_PAYLOAD', message: 'Upload a valid WebM video recording.' });
        return;
      }
      res.status(500).json({ error: 'EXPORT_JOB_CREATE_FAILED', message });
    }
  },
);

app.get('/api/export-jobs', requireFirebaseUser, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  const userId = req.userId;
  if (!userId) { res.status(401).json({ error: 'UNAUTHENTICATED' }); return; }
  try {
    const jobs = await listAuthorizedJobsAsync(userId);
    res.status(200).json({ jobs });
  } catch (error) {
    const storeError = error as Error & { status?: number; code?: string };
    console.error('Export job history could not be loaded.', {
      userId,
      status: storeError.status,
      code: storeError.code,
    });
    res.status(503).json({
      error: 'EXPORT_STORE_UNAVAILABLE',
      message: 'Export job history is temporarily unavailable. Please try again.',
    });
  }
});

app.get('/api/export-jobs/:jobId', requireFirebaseUser, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  if (!req.userId) { res.status(401).json({ error: 'UNAUTHENTICATED' }); return; }
  if (!UUID_PATTERN.test(req.params.jobId)) { res.status(400).json({ error: 'INVALID_JOB_ID' }); return; }
  const job = await getAuthorizedJobAsync(req.userId, req.params.jobId);
  if (!job) { res.status(404).json({ error: 'EXPORT_JOB_NOT_FOUND' }); return; }
  res.status(200).json({ job });
});

app.get('/api/export-jobs/:jobId/stream', requireFirebaseUser, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  const userId = req.userId;
  if (!userId) { res.status(401).json({ error: 'UNAUTHENTICATED' }); return; }
  if (!UUID_PATTERN.test(req.params.jobId)) { res.status(400).json({ error: 'INVALID_JOB_ID' }); return; }
  const initial = await getAuthorizedJobAsync(userId, req.params.jobId);
  if (!initial) { res.status(404).json({ error: 'EXPORT_JOB_NOT_FOUND' }); return; }

  res.status(200);
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();

  let closed = false;
  let lastSentKey = '';
  const sendEvent = (payload: ReturnType<typeof sanitizeJobForClient>) => {
    if (closed) return;
    const key = `${payload.status}:${payload.progressPercent}:${payload.stageLabel}:${payload.updatedAt}`;
    if (key === lastSentKey) return;
    lastSentKey = key;
    res.write(`data: ${JSON.stringify(payload)}\n\n`);
    if (payload.status === 'completed' || payload.status === 'failed' || payload.status === 'cancelled') {
      cleanup();
      res.end();
    }
  };

  const unsubscribe = subscribeToExportJob(req.params.jobId, sendEvent);
  // Adaptive cross-instance poll: starts at 4s, relaxes to 15s when unchanged, and pauses on Firestore quota exhaustion.
  let crossPollTimer: NodeJS.Timeout | null = null;
  let unchangedPolls = 0;
  const scheduleCrossPoll = (delayMs: number) => {
    if (closed) return;
    crossPollTimer = setTimeout(() => {
      crossPollTimer = null;
      if (closed) return;
      void (async () => {
        const { isSubsystemCoolingDown, getSubsystemCooldownRemainingMs, isFirestoreQuotaError, recordFirestoreFailure } = await import('./firestoreQuotaGuard');
        if (isSubsystemCoolingDown('export-sse')) {
          scheduleCrossPoll(Math.min(60_000, getSubsystemCooldownRemainingMs('export-sse') + 1_000));
          return;
        }
        try {
          const prevKey = lastSentKey;
          const latest = await getAuthorizedJobAsync(userId, req.params.jobId);
          if (latest) sendEvent(latest);
          unchangedPolls = lastSentKey === prevKey ? Math.min(unchangedPolls + 1, 4) : 0;
          scheduleCrossPoll(Math.min(15_000, 4_000 * Math.pow(1.5, unchangedPolls)));
        } catch (err) {
          if (isFirestoreQuotaError(err)) {
            const failure = recordFirestoreFailure('export-sse', err);
            scheduleCrossPoll(Math.min(120_000, failure.backoffMs));
          } else {
            scheduleCrossPoll(10_000);
          }
        }
      })();
    }, Math.max(2_000, Math.round(delayMs)));
  };
  scheduleCrossPoll(4_000);
  const keepalive = setInterval(() => {
    if (!closed) res.write(': heartbeat\n\n');
  }, 15_000);

  const cleanup = () => {
    closed = true;
    if (crossPollTimer) {
      clearTimeout(crossPollTimer);
      crossPollTimer = null;
    }
    clearInterval(keepalive);
    unsubscribe();
  };

  req.on('close', cleanup);
  sendEvent(initial);
});

app.post('/api/export-jobs/:jobId/cancel', requireFirebaseUser, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  if (!req.userId) { res.status(401).json({ error: 'UNAUTHENTICATED' }); return; }
  if (!UUID_PATTERN.test(req.params.jobId)) { res.status(400).json({ error: 'INVALID_JOB_ID' }); return; }
  const job = await cancelExportJob(req.userId, req.params.jobId);
  if (!job) { res.status(404).json({ error: 'EXPORT_JOB_NOT_FOUND' }); return; }
  res.status(200).json({ job: sanitizeJobForClient(job) });
});

app.post('/api/export-jobs/:jobId/retry', requireFirebaseUser, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  if (!req.userId) { res.status(401).json({ error: 'UNAUTHENTICATED' }); return; }
  if (!UUID_PATTERN.test(req.params.jobId)) { res.status(400).json({ error: 'INVALID_JOB_ID' }); return; }
  try {
    const job = await retryExportJob(req.userId, req.params.jobId);
    if (!job) { res.status(404).json({ error: 'EXPORT_JOB_NOT_FOUND' }); return; }
    res.status(200).json({ job: sanitizeJobForClient(job) });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'RETRY_FAILED';
    res.status(409).json({ error: 'RETRY_UNAVAILABLE', message });
  }
});

// Cloud Tasks / internal worker endpoint: executes a claimed job inside an active HTTP request lifecycle
app.post('/api/internal/export-jobs/process', async (req: Request, res: Response): Promise<void> => {
  const audience = process.env.EXPORT_WORKER_AUDIENCE;
  const expectedEmail = process.env.EXPORT_WORKER_INVOKER_EMAIL?.toLowerCase();
  const staticToken = process.env.EXPORT_WORKER_TOKEN;
  const [scheme, token] = (req.headers.authorization ?? '').split(' ');

  if (!staticToken && (!audience || !expectedEmail)) {
    res.status(503).json({ error: 'EXPORT_WORKER_NOT_CONFIGURED' });
    return;
  }
  if (scheme !== 'Bearer' || !token) {
    res.status(401).json({ error: 'UNAUTHENTICATED' });
    return;
  }

  let authorized = false;
  if (staticToken) {
    const a = Buffer.from(token, 'utf8');
    const b = Buffer.from(staticToken, 'utf8');
    if (a.length === b.length && timingSafeEqual(a, b)) authorized = true;
  }
  if (!authorized && audience && expectedEmail) {
    try {
      const ticket = await oauthClient.verifyIdToken({ idToken: token, audience });
      const payload = ticket.getPayload();
      if (payload?.email && payload.email.toLowerCase() === expectedEmail && payload.email_verified === true) {
        authorized = true;
      }
    } catch {
      authorized = false;
    }
  }
  if (!authorized) {
    res.status(403).json({ error: 'FORBIDDEN' });
    return;
  }

  const preferredJobId = typeof req.body?.jobId === 'string' && UUID_PATTERN.test(req.body.jobId)
    ? req.body.jobId
    : undefined;
  try {
    const result = await processNextClaimedExportJob({ preferredJobId });
    res.status(200).json(result);
  } catch (error) {
    res.status(500).json({ error: 'EXPORT_WORKER_FAILED', message: error instanceof Error ? error.message : 'Worker execution failed.' });
  }
});

app.get('/api/exports', requireFirebaseUser, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  const userId = req.userId;
  if (!userId) { res.status(401).json({ error: 'UNAUTHENTICATED' }); return; }
  try {
    const exports = await listAuthorizedExportsAsync(userId);
    res.status(200).json({ exports });
  } catch (error) {
    const storeError = error as Error & { status?: number; code?: string };
    console.error('Persistent export history could not be loaded.', {
      userId,
      status: storeError.status,
      code: storeError.code,
    });
    res.status(503).json({
      error: 'EXPORT_STORE_UNAVAILABLE',
      message: 'Saved exports are temporarily unavailable. Please try again.',
    });
  }
});

app.get('/api/exports/:exportId/download-url', requireFirebaseUser, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  if (!req.userId) { res.status(401).json({ error: 'UNAUTHENTICATED' }); return; }
  if (!UUID_PATTERN.test(req.params.exportId)) { res.status(400).json({ error: 'INVALID_EXPORT_ID' }); return; }
  try {
    const resolved = await resolveAuthorizedExportDownload(req.userId, req.params.exportId);
    if (!resolved) { res.status(404).json({ error: 'EXPORT_NOT_FOUND' }); return; }
    res.status(200).json({
      exportId: resolved.record.exportId,
      storageBackend: resolved.record.storageBackend,
      downloadUrl: resolved.downloadUrl,
      thumbnailUrl: resolved.thumbnailUrl,
      filename: `${resolved.record.projectTitle.replace(/[^a-zA-Z0-9_-]+/g, '-').slice(0, 60) || 'export'}.mp4`,
      expiresIn: 900,
    });
  } catch (error) {
    res.status(503).json({ error: 'EXPORT_DOWNLOAD_UNAVAILABLE', message: error instanceof Error ? error.message : 'Download link unavailable.' });
  }
});

app.get('/api/exports/:exportId/file', requireFirebaseUser, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  if (!req.userId) { res.status(401).json({ error: 'UNAUTHENTICATED' }); return; }
  if (!UUID_PATTERN.test(req.params.exportId)) { res.status(400).json({ error: 'INVALID_EXPORT_ID' }); return; }
  const resolved = await resolveAuthorizedExportDownload(req.userId, req.params.exportId);
  if (!resolved || !resolved.localFilePath) { res.status(404).json({ error: 'EXPORT_NOT_FOUND' }); return; }
  const safeName = `${resolved.record.projectTitle.replace(/[^a-zA-Z0-9_-]+/g, '-').slice(0, 60) || 'export'}.mp4`;
  res.status(200);
  res.setHeader('Content-Type', 'video/mp4');
  res.setHeader('Content-Length', String(resolved.record.fileSize));
  res.setHeader('Content-Disposition', `attachment; filename="${safeName}"`);
  res.setHeader('Cache-Control', 'private, no-store');
  try {
    await pipeline(createReadStream(resolved.localFilePath), res);
  } catch (err) {
    res.destroy(err instanceof Error ? err : undefined);
  }
});

app.get('/api/exports/:exportId/thumbnail', requireFirebaseUser, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  if (!req.userId) { res.status(401).json({ error: 'UNAUTHENTICATED' }); return; }
  if (!UUID_PATTERN.test(req.params.exportId)) { res.status(400).json({ error: 'INVALID_EXPORT_ID' }); return; }
  const resolved = await resolveAuthorizedExportDownload(req.userId, req.params.exportId);
  if (!resolved || !resolved.record.localThumbPath) { res.status(404).json({ error: 'THUMBNAIL_NOT_FOUND' }); return; }
  res.status(200);
  res.setHeader('Content-Type', 'image/jpeg');
  res.setHeader('Cache-Control', 'private, max-age=300');
  try {
    await pipeline(createReadStream(resolved.record.localThumbPath), res);
  } catch (err) {
    res.destroy(err instanceof Error ? err : undefined);
  }
});

app.delete('/api/exports/:exportId', requireFirebaseUser, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  if (!req.userId) { res.status(401).json({ error: 'UNAUTHENTICATED' }); return; }
  if (!UUID_PATTERN.test(req.params.exportId)) { res.status(400).json({ error: 'INVALID_EXPORT_ID' }); return; }
  try {
    const deleted = await deleteAuthorizedExport(req.userId, req.params.exportId);
    if (!deleted) { res.status(404).json({ error: 'EXPORT_NOT_FOUND' }); return; }
    res.sendStatus(204);
  } catch (error) {
    res.status(503).json({ error: 'EXPORT_DELETE_FAILED', message: error instanceof Error ? error.message : 'Could not delete export.' });
  }
});

const localAssetUploadRateLimits = new Map<string, number[]>();

function consumeLocalAssetUploadRateLimit(userId: string, limit: number, windowMs: number): boolean {
  const now = Date.now();
  const cutoff = now - windowMs;
  const recent = (localAssetUploadRateLimits.get(userId) ?? []).filter(ts => ts > cutoff && ts <= now);
  if (recent.length >= limit) {
    localAssetUploadRateLimits.set(userId, recent);
    return false;
  }
  recent.push(now);
  localAssetUploadRateLimits.set(userId, recent);
  return true;
}

app.post('/api/assets/upload-url', requireFirebaseUser, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  const parsed = mediaUploadSchema.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: 'INVALID_UPLOAD', message: 'Use a supported image, audio, video or PDF format up to 25 MB.' }); return; }
  const userId = req.userId;
  if (!userId) { res.status(401).json({ error: 'UNAUTHENTICATED' }); return; }
  let uploadAllowed: boolean;
  try {
    uploadAllowed = await consumeRateLimit(userId, 'asset-upload', 10, 60_000);
  } catch (error) {
    if (isAssetRegistryIdentityUnavailable(error)) {
      uploadAllowed = consumeLocalAssetUploadRateLimit(userId, 10, 60_000);
    } else {
      console.error('Asset upload rate-limit check failed', { userId, error: error instanceof Error ? error.message : String(error) });
      res.status(503).json({ error: 'RATE_LIMIT_STORAGE_UNAVAILABLE', message: 'Uploads are temporarily unavailable. Please try again.' });
      return;
    }
  }
  if (!uploadAllowed) { res.status(429).json({ error: 'UPLOAD_RATE_LIMITED', message: 'Please wait before uploading more media.' }); return; }
  try {
    const assetId = createAssetId();
    const extension = mediaExtensions[parsed.data.mimeType];
    const objectKey = 'users/' + userId + '/' + assetId + '.' + extension;
    const uploadUrl = await createR2PresignedUrl('PUT', objectKey, 600);

    try {
      const existingAssets = await listAssets(userId);
      const expirationCutoff = Date.now() - 24 * 60 * 60 * 1000;
      for (const stale of existingAssets) {
        if (stale.status !== 'pending' || Date.parse(stale.createdAt) > expirationCutoff) continue;
        const removed = await deleteR2Object(stale.bucketKey);
        if (!removed.ok && removed.status !== 404) continue;
        await deletePendingAssetReservation(userId, stale.id);
      }

      const asset: AssetRecord = {
        id: assetId,
        ownerUid: userId,
        bucketKey: objectKey,
        mediaType: parsed.data.mimeType,
        byteSize: parsed.data.size,
        status: 'pending',
        createdAt: new Date().toISOString(),
        projectRefs: [],
      };
      const configuredQuota = Number(process.env.R2_USER_STORAGE_QUOTA_BYTES ?? 250 * 1024 * 1024);
      const quotaBytes = Number.isSafeInteger(configuredQuota) && configuredQuota > 0 ? configuredQuota : 250 * 1024 * 1024;
      const reservation = await createAssetReservation(asset, quotaBytes);
      if (!reservation.created) {
        res.status(413).json({
          error: 'STORAGE_QUOTA_EXCEEDED',
          message: 'This upload would exceed your storage allowance.',
          quotaBytes,
          usedBytes: reservation.usedBytes,
        });
        return;
      }
    } catch (registryError) {
      if (!isAssetRegistryIdentityUnavailable(registryError)) throw registryError;
      console.warn('Firestore asset registry identity unavailable during upload-url; issuing direct owner-scoped R2 upload URL.', {
        userId,
        error: registryError instanceof Error ? registryError.message.slice(0, 240) : 'Unknown registry error',
      });
    }
    res.status(200).json({ assetId, objectKey, uploadUrl, expiresIn: 600, headers: { 'Content-Type': parsed.data.mimeType } });
  } catch (error) {
    const message = error instanceof Error ? error.message : '';
    if (message === 'R2_NOT_CONFIGURED') {
      res.status(503).json({ error: 'R2_NOT_CONFIGURED', message: 'Media storage is not configured yet.' });
      return;
    }
    console.error('Asset upload-url failed', { userId, error: message.slice(0, 500) });
    res.status(503).json({ error: 'ASSET_REGISTRY_UNAVAILABLE', message: 'Media storage is temporarily unavailable. Please try again.' });
  }
});

async function hasValidMediaSignature(objectKey: string, mimeType: string): Promise<boolean> {
  const response = await fetch(await createR2PresignedUrl('GET', objectKey, 120), { headers: { Range: 'bytes=0-15' } });
  if (response.status !== 206 && response.status !== 200) return false;
  return isValidMediaSignature(new Uint8Array(await response.arrayBuffer()), mimeType);
}

app.post('/api/assets/confirm', requireFirebaseUser, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  const parsed = mediaConfirmSchema.safeParse(req.body);
  const userId = req.userId;
  if (!parsed.success || !userId || !parsed.data.objectKey.startsWith('users/' + userId + '/') || parsed.data.objectKey.includes('..')) {
    res.status(400).json({ error: 'INVALID_ASSET' }); return;
  }
  try {
    const assetId = parsed.data.objectKey.slice(('users/' + userId + '/').length).split('.')[0];
    let asset: AssetRecord | null = null;
    let registryUnavailable = false;
    try {
      asset = await getAsset(userId, assetId);
    } catch (registryError) {
      if (!isAssetRegistryIdentityUnavailable(registryError)) throw registryError;
      registryUnavailable = true;
    }
    if (!registryUnavailable) {
      if (!asset || asset.bucketKey !== parsed.data.objectKey || asset.byteSize !== parsed.data.size || asset.mediaType !== parsed.data.mimeType) {
        res.status(404).json({ error: 'UPLOAD_RESERVATION_NOT_FOUND' }); return;
      }
      if (asset.status === 'ready') {
        res.status(200).json({ assetId, objectKey: asset.bucketKey, size: asset.byteSize, mimeType: asset.mediaType });
        return;
      }
    }
    const expectedKey = asset ? asset.bucketKey : parsed.data.objectKey;
    const expectedSize = asset ? asset.byteSize : parsed.data.size;
    const expectedType = asset ? asset.mediaType : parsed.data.mimeType;

    const object = await inspectR2Object(expectedKey);
    if (!object.ok) { res.status(404).json({ error: 'UPLOAD_NOT_FOUND' }); return; }
    let actualSize = Number(object.headers.get('content-length') ?? 0);
    const actualType = (object.headers.get('content-type') ?? '').split(';')[0].trim().toLowerCase();
    if (actualSize !== expectedSize || (actualType && actualType !== expectedType.toLowerCase())) {
      res.status(422).json({ error: 'ASSET_METADATA_MISMATCH' }); return;
    }
    if (expectedType === 'image/svg+xml') {
      const sourceResponse = await fetch(await createR2PresignedUrl('GET', expectedKey, 120));
      if (!sourceResponse.ok) { res.status(422).json({ error: 'INVALID_MEDIA_CONTENT' }); return; }
      let sanitized: Uint8Array;
      try {
        sanitized = sanitizeSvg(new Uint8Array(await sourceResponse.arrayBuffer()));
      } catch {
        await deleteR2Object(expectedKey);
        res.status(422).json({ error: 'INVALID_MEDIA_CONTENT', message: 'The SVG is malformed or contains unsafe content.' });
        return;
      }
      await uploadR2Object(expectedKey, sanitized, 'image/svg+xml');
      actualSize = sanitized.byteLength;
    } else if (!(await hasValidMediaSignature(expectedKey, expectedType))) {
      res.status(422).json({ error: 'INVALID_MEDIA_CONTENT' }); return;
    }
    if (asset && !registryUnavailable) {
      const readyAsset: AssetRecord = { ...asset, byteSize: actualSize, status: 'ready' };
      await saveAsset(readyAsset);
    }
    res.status(200).json({ assetId, objectKey: expectedKey, size: actualSize, mimeType: actualType || expectedType });
  } catch (error) {
    const message = error instanceof Error ? error.message : '';
    if (message === 'R2_NOT_CONFIGURED') {
      res.status(503).json({ error: 'R2_NOT_CONFIGURED', message: 'Media storage is not configured yet.' });
      return;
    }
    console.error('Asset confirm failed', { userId, error: message.slice(0, 500) });
    res.status(503).json({ error: 'ASSET_REGISTRY_UNAVAILABLE', message: 'Could not verify the uploaded media.' });
  }
});

function isAssetRegistryIdentityUnavailable(error: unknown): boolean {
  const status = error && typeof error === 'object' && 'status' in error
    ? (error as { status?: unknown }).status
    : undefined;
  const code = error && typeof error === 'object' && 'code' in error
    ? String((error as { code?: unknown }).code ?? '')
    : '';
  const message = error instanceof Error ? error.message : String(error ?? '');
  return status === 403 ||
    status === 401 ||
    code === 'PERMISSION_DENIED' ||
    code === 'UNAUTHENTICATED' ||
    /missing or insufficient permissions|FIREBASE_NOT_CONFIGURED|FIRESTORE_SERVICE_IDENTITY_UNAVAILABLE|could not load the default credentials|unable to detect a project id|invalid_grant|ENOENT/i.test(message);
}

function isR2RegistryConfigured(): boolean {
  return Boolean(
    process.env.R2_BUCKET_NAME &&
    process.env.R2_ACCESS_KEY_ID &&
    process.env.R2_SECRET_ACCESS_KEY &&
    (process.env.R2_S3_ENDPOINT || process.env.R2_ACCOUNT_ID),
  );
}

app.post('/api/assets/reconcile', requireFirebaseUser, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  const parsed = assetReferenceSchema.safeParse(req.body);
  const userId = req.userId;
  if (!parsed.success || !userId) { res.status(400).json({ error: 'INVALID_ASSET_REFERENCES' }); return; }
  const allowedPrefix = 'users/' + userId + '/';
  if (parsed.data.objectKeys.some(key => !key.startsWith(allowedPrefix) || key.includes('..'))) {
    res.status(400).json({ error: 'INVALID_ASSET_REFERENCES' }); return;
  }
  if (!isR2RegistryConfigured() && parsed.data.objectKeys.length === 0) {
    res.status(200).json({ updated: 0, skipped: true });
    return;
  }
  let stage = 'claim';
  try {
    const references = new Set(parsed.data.objectKeys);
    await withAssetRegistryLock(userId, async () => {
      await createAssetReferenceClaim(userId, parsed.data.projectId, [...references], parsed.data.mode);
      stage = 'list-assets';
      const assets = await listAssets(userId);
      for (const asset of assets) {
        const existingRefs = asset.projectRefs.filter(id => id !== parsed.data.projectId);
        const projectRefs = parsed.data.mode === 'prepare'
          ? [...new Set([...existingRefs, ...(asset.status === 'ready' && references.has(asset.bucketKey) ? [parsed.data.projectId] : [])])]
          : [...new Set([...(asset.status === 'ready' && references.has(asset.bucketKey) ? [...existingRefs, parsed.data.projectId] : existingRefs)])];
        if (projectRefs.length !== asset.projectRefs.length || projectRefs.some((id, index) => id !== asset.projectRefs[index])) {
          stage = 'save-asset';
          await saveAsset({ ...asset, projectRefs });
        }
      }
    });
    stage = 'verify-assets';
    const assets = await listAssets(userId);
    const updated = assets.filter(asset => asset.projectRefs.includes(parsed.data.projectId)).length;
    res.status(200).json({ updated });
  } catch (error) {
    if (isAssetRegistryIdentityUnavailable(error)) {
      res.status(200).json({ updated: 0, skipped: true });
      return;
    }
    const failure = error instanceof Error ? error.message : 'Unknown asset registry error';
    const status = error && typeof error === 'object' && 'status' in error ? (error as { status?: unknown }).status : undefined;
    console.error('Asset reference reconciliation failed', { stage, status, error: failure });
    res.status(503).json({
      error: 'ASSET_REGISTRY_UNAVAILABLE',
      message: `Asset reference sync failed at ${stage}${typeof status === 'number' ? ` (Firestore HTTP ${status})` : ''}. Retry after checking the server logs.`,
    });
  }
});

app.get('/api/assets', requireFirebaseUser, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  if (!req.userId) { res.status(401).json({ error: 'UNAUTHENTICATED' }); return; }
  try {
    const assets = await listAssets(req.userId);
    res.status(200).json({ assets: assets.map(({ id, mediaType, byteSize, status, createdAt, projectRefs }) => ({ id, mediaType, byteSize, status, createdAt, projectRefs })) });
  } catch (error) {
    if (isAssetRegistryIdentityUnavailable(error)) {
      res.status(200).json({ assets: [] });
      return;
    }
    res.status(503).json({ error: 'ASSET_REGISTRY_UNAVAILABLE' });
  }
});

app.get('/api/assets/download-url', requireFirebaseUser, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  const userId = req.userId;
  const objectKey = req.query.key;
  if (!userId || typeof objectKey !== 'string' || !objectKey.startsWith('users/' + userId + '/') || objectKey.includes('..')) {
    res.status(400).json({ error: 'INVALID_ASSET_KEY' }); return;
  }
  try {
    const assetId = objectKey.slice(('users/' + userId + '/').length).split('.')[0];
    let asset: AssetRecord | null = null;
    let registryUnavailable = false;
    try {
      asset = await getAsset(userId, assetId);
    } catch (registryError) {
      if (!isAssetRegistryIdentityUnavailable(registryError)) throw registryError;
      registryUnavailable = true;
    }
    if (asset && !registryUnavailable) {
      if (asset.bucketKey !== objectKey) {
        res.status(404).json({ error: 'ASSET_NOT_AVAILABLE' }); return;
      }
      if (asset.status === 'ready') {
        res.status(200).json({ downloadUrl: await createR2PresignedUrl('GET', asset.bucketKey, 3600), expiresIn: 3600 });
        return;
      }
      // Recover non-SVG assets whose R2 upload succeeded before /confirm completed.
      if (asset.status === 'pending' && asset.mediaType !== 'image/svg+xml') {
        const uploadedObject = await inspectR2Object(asset.bucketKey);
        const actualSize = Number(uploadedObject.headers.get('content-length') ?? 0);
        const actualType = (uploadedObject.headers.get('content-type') ?? '').split(';')[0].trim().toLowerCase();
        if (
          uploadedObject.ok &&
          actualSize === asset.byteSize &&
          (!actualType || actualType === asset.mediaType.toLowerCase()) &&
          await hasValidMediaSignature(asset.bucketKey, asset.mediaType)
        ) {
          await saveAsset({ ...asset, status: 'ready' }).catch(() => undefined);
          res.status(200).json({ downloadUrl: await createR2PresignedUrl('GET', asset.bucketKey, 3600), expiresIn: 3600 });
          return;
        }
      }
      res.status(404).json({ error: 'ASSET_NOT_AVAILABLE' }); return;
    }
    // Preserve owner-scoped read access for legacy objects or when the server
    // Firestore registry identity is unavailable while R2 is configured.
    const object = await inspectR2Object(objectKey);
    if (!object.ok) { res.status(404).json({ error: 'ASSET_NOT_AVAILABLE' }); return; }
    res.status(200).json({ downloadUrl: await createR2PresignedUrl('GET', objectKey, 3600), expiresIn: 3600 });
  } catch (error) {
    const message = error instanceof Error ? error.message : '';
    if (message === 'R2_NOT_CONFIGURED') {
      res.status(503).json({ error: 'R2_NOT_CONFIGURED', message: 'Cloudflare R2 media storage is not configured on this server.' });
      return;
    }
    console.error('Asset download-url failed', { userId, error: message.slice(0, 500) });
    res.status(503).json({ error: 'ASSET_REGISTRY_UNAVAILABLE', message: 'Media storage is temporarily unavailable.' });
  }
});

function projectContainsAsset(value: unknown, objectKey: string): boolean {
  if (value === objectKey) return true;
  if (Array.isArray(value)) return value.some(item => projectContainsAsset(item, objectKey));
  if (value && typeof value === 'object') return Object.values(value as Record<string, unknown>).some(item => projectContainsAsset(item, objectKey));
  return false;
}

async function cleanupAbandonedAssets() {
  const cutoff = Date.now() - 24 * 60 * 60 * 1000;
  const candidates = (await listAllAssets()).filter(asset =>
    asset.status === 'pending' && Date.parse(asset.createdAt) <= cutoff,
  );
  const byOwner = new Map<string, AssetRecord[]>();
  for (const asset of candidates) byOwner.set(asset.ownerUid, [...(byOwner.get(asset.ownerUid) ?? []), asset]);

  let deleted = 0;
  let retained = 0;
  for (const [ownerUid, assets] of byOwner) {
    const [projects, claims] = await Promise.all([
      listProjectPayloads(ownerUid),
      listAssetReferenceClaims(ownerUid),
    ]);
    for (const asset of assets) {
      const persistedReferences = projects.flatMap(project => {
        try {
          return projectContainsAsset(JSON.parse(project.payloadJson), asset.bucketKey) ? [project.id] : [];
        } catch {
          return project.payloadJson.includes(asset.bucketKey) ? [project.id] : [];
        }
      });
      const claimReferences = claims.filter(claim => claim.objectKeys.includes(asset.bucketKey)).map(claim => claim.projectId);
      const allReferences = [...new Set([...asset.projectRefs, ...persistedReferences, ...claimReferences])];
      if (allReferences.length) {
        if (allReferences.length !== asset.projectRefs.length ||
            allReferences.some((id, index) => id !== asset.projectRefs[index])) {
          await saveAsset({ ...asset, projectRefs: allReferences });
        }
        retained += 1;
        continue;
      }

      const cleaned = await withAssetRegistryLock(ownerUid, async () => {
        const current = await getAsset(ownerUid, asset.id);
        if (!current || current.status !== 'pending') return false;
        const finalClaims = await listAssetReferenceClaims(ownerUid);
        const finalProjects = await listProjectPayloads(ownerUid);
        const stillReferenced = finalClaims.some(claim => claim.objectKeys.includes(current.bucketKey)) ||
          finalProjects.some(project => {
            try { return projectContainsAsset(JSON.parse(project.payloadJson), current.bucketKey); }
            catch { return project.payloadJson.includes(current.bucketKey); }
          });
        if (stillReferenced) return false;
        const removed = await deleteR2Object(current.bucketKey);
        if (!removed.ok && removed.status !== 404) throw new Error('R2_ABANDONED_UPLOAD_DELETE_FAILED');
        await deletePendingAssetReservation(ownerUid, current.id);
        return true;
      });
      if (cleaned) deleted += 1;
      else retained += 1;
    }
  }
  return { examined: candidates.length, deleted, retained };
}

app.post('/api/internal/assets/cleanup', async (req: Request, res: Response): Promise<void> => {
  const audience = process.env.ASSET_CLEANUP_AUDIENCE;
  const expectedEmail = process.env.ASSET_CLEANUP_INVOKER_EMAIL?.toLowerCase();
  const [scheme, token] = (req.headers.authorization ?? '').split(' ');
  if (!audience || !expectedEmail) {
    res.status(503).json({ error: 'ASSET_CLEANUP_NOT_CONFIGURED' });
    return;
  }
  if (scheme !== 'Bearer' || !token) {
    res.status(401).json({ error: 'UNAUTHENTICATED' });
    return;
  }
  try {
    const ticket = await oauthClient.verifyIdToken({ idToken: token, audience });
    const payload = ticket.getPayload();
    if (!payload?.email || payload.email.toLowerCase() !== expectedEmail || payload.email_verified !== true) {
      res.status(403).json({ error: 'FORBIDDEN' });
      return;
    }
  } catch {
    res.status(401).json({ error: 'INVALID_CLEANUP_IDENTITY' });
    return;
  }
  try {
    res.status(200).json(await cleanupAbandonedAssets());
  } catch {
    res.status(503).json({ error: 'ASSET_CLEANUP_FAILED', message: 'The cleanup sweep failed and can be retried safely.' });
  }
});

app.delete('/api/assets/:assetId', requireFirebaseUser, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  const userId = req.userId;
  const assetId = req.params.assetId;
  if (!userId || !/^[0-9a-f-]{36}$/i.test(assetId)) { res.status(400).json({ error: 'INVALID_ASSET_ID' }); return; }
  try {
    const asset = await getAsset(userId, assetId);
    if (!asset) { res.sendStatus(204); return; }
    const outcome = await withAssetRegistryLock(userId, async (): Promise<{ deleted: boolean; inUse: boolean; projectCount?: number }> => {
      const current = await getAsset(userId, assetId);
      if (!current) return { deleted: true, inUse: false };
      const [projects, claims] = await Promise.all([
        listProjectPayloads(userId),
        listAssetReferenceClaims(userId),
      ]);
      const persistedReferences = projects.flatMap(project => {
        try {
          return projectContainsAsset(JSON.parse(project.payloadJson), current.bucketKey) ? [project.id] : [];
        } catch {
          return project.payloadJson.includes(current.bucketKey) ? [project.id] : [];
        }
      });
      const claimReferences = claims.filter(claim => claim.objectKeys.includes(current.bucketKey)).map(claim => claim.projectId);
      const allReferences = [...new Set([...current.projectRefs, ...persistedReferences, ...claimReferences])];
      if (allReferences.length) {
        await saveAsset({ ...current, projectRefs: allReferences });
        return { deleted: false, inUse: true, projectCount: allReferences.length };
      }
      const removed = await deleteR2Object(current.bucketKey);
      if (!removed.ok && removed.status !== 404) throw new Error('ASSET_DELETE_FAILED');
      await deleteAssetRecord(userId, current.id);
      return { deleted: true, inUse: false };
    });
    if (outcome.inUse) {
      res.status(409).json({ error: 'ASSET_IN_USE', message: 'This file is still used by one or more projects.', projectCount: outcome.projectCount });
      return;
    }
    res.sendStatus(204);
  } catch {
    res.status(503).json({ error: 'ASSET_LIFECYCLE_UNAVAILABLE', message: 'The asset could not be safely deleted. Please retry.' });
  }
});

const checkoutSchema = z.object({
  planId: z.string().trim().min(2).max(40),
  firstName: z.string().trim().min(1).max(80),
  lastName: z.string().trim().min(1).max(80),
  mobile: z.string().trim().regex(/^\+?[0-9]{10,15}$/),
}).strict();

async function reconcileBillingOrder(reference: string) {
  const order = await getBillingOrder(reference);
  if (!order) return { found: false as const };
  if (order.status === 'paid') return { found: true as const, status: 'paid', creditsBalance: (await getBillingEntitlement(order.ownerUid)).creditsBalance };
  if (order.status !== 'pending') return { found: true as const, status: order.status };
  if (!order.providerOrderId) throw new Error('BACHS_CHECKOUT_ID_MISSING');
  const verified = await verifyBachsCheckout(order.providerOrderId);
  if (verified.status === 'successful') {
    if (!isPaymentMatch(order, verified)) throw new Error('BILLING_VERIFIED_PAYMENT_MISMATCH');
    return { found: true as const, status: 'paid', ...(await grantVerifiedBillingOrder(reference, verified.paymentReference)) };
  }
  if (verified.status === 'failed') await updateBillingOrder(reference, { status: 'failed' });
  return { found: true as const, status: verified.status };
}

app.get('/api/billing/catalog', requireFirebaseUser, (_req: AuthenticatedRequest, res: Response): void => {
  try { const plans = getBillingPlans().map(({ id, name, description, amountMinor, credits, durationDays }) => ({ id, name, description, amountMinor, currency: 'NGN', credits, ...(durationDays ? { durationDays } : {}) })); res.status(200).json({ currency: 'NGN', plans }); }
  catch { res.status(503).json({ error: 'BILLING_CATALOG_NOT_CONFIGURED', message: 'Available plans are being configured.' }); }
});

app.get('/api/billing/entitlement', requireFirebaseUser, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  if (!req.userId) { res.status(401).json({ error: 'UNAUTHENTICATED' }); return; }
  try { res.status(200).json({ ...(await getBillingEntitlement(req.userId)), currency: 'NGN' }); }
  catch { res.status(503).json({ error: 'BILLING_UNAVAILABLE', message: 'Your account balance is temporarily unavailable.' }); }
});


app.get('/api/billing/ledger', requireFirebaseUser, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  if (!req.userId) { res.status(401).json({ error: 'UNAUTHENTICATED' }); return; }
  try { res.status(200).json({ entries: await listBillingLedger(req.userId, 30) }); }
  catch { res.status(503).json({ error: 'BILLING_LEDGER_UNAVAILABLE', message: 'Your billing activity is temporarily unavailable.' }); }
});

app.post('/api/billing/checkout', requireFirebaseUser, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  const parsed = checkoutSchema.safeParse(req.body);
  if (!parsed.success || !req.userId || !req.email) { res.status(400).json({ error: 'INVALID_CHECKOUT', message: 'Sign in with an email account and provide your first name, last name and mobile number.' }); return; }
  let plan: BillingPlan | undefined;
  try { plan = getBillingPlans().find(item => item.id === parsed.data.planId); }
  catch { res.status(503).json({ error: 'BILLING_CATALOG_NOT_CONFIGURED' }); return; }
  if (!plan) { res.status(404).json({ error: 'BILLING_PLAN_NOT_FOUND' }); return; }
  let checkoutAllowed: boolean;
  try { checkoutAllowed = await consumeRateLimit(req.userId, 'checkout', 3, 10 * 60_000); }
  catch { res.status(503).json({ error: 'RATE_LIMIT_STORAGE_UNAVAILABLE', message: 'Checkout is temporarily unavailable. Please try again.' }); return; }
  if (!checkoutAllowed) { res.status(429).json({ error: 'CHECKOUT_RATE_LIMITED', message: 'Please wait before starting another checkout.' }); return; }
  const origin = req.headers.origin && allowedOrigins.has(req.headers.origin) ? req.headers.origin : process.env.APP_PUBLIC_URL;
  if (!origin) { res.status(503).json({ error: 'BILLING_RETURN_URL_NOT_CONFIGURED' }); return; }
  try { if (process.env.NODE_ENV === 'production' && new URL(origin).protocol !== 'https:') throw new Error('BILLING_RETURN_URL_MUST_USE_HTTPS'); }
  catch { res.status(503).json({ error: 'BILLING_RETURN_URL_INVALID' }); return; }
  try {
    const reference = createOrderReference(); const now = new Date().toISOString();
    await createBillingOrder({ reference, ownerUid: req.userId, planId: plan.id, amountMinor: plan.amountMinor, currency: 'NGN', credits: plan.credits, ...(plan.durationDays ? { durationDays: plan.durationDays } : {}), status: 'pending', createdAt: now, updatedAt: now });
    try {
      const returnUrl = new URL('/billing/return', origin); returnUrl.searchParams.set('reference', reference);
      const checkout = await createBachsCheckout({ reference, amountMinor: plan.amountMinor, description: plan.name, email: req.email, firstName: parsed.data.firstName, lastName: parsed.data.lastName, redirectUrl: returnUrl.toString() });
      await updateBillingOrder(reference, { redirectUrl: checkout.redirectUrl, providerOrderId: checkout.checkoutId });
      res.status(201).json({ reference, redirectUrl: checkout.redirectUrl, status: 'pending' });
    } catch (error) { await updateBillingOrder(reference, { status: 'provider_error' }).catch(() => undefined); throw error; }
  } catch { res.status(503).json({ error: 'CHECKOUT_UNAVAILABLE', message: 'Checkout could not be started. No credits have been added.' }); }
});

app.get('/api/billing/orders/:reference', requireFirebaseUser, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  const reference = req.params.reference;
  if (!req.userId || !/^CS-[A-F0-9]{32}$/.test(reference)) { res.status(400).json({ error: 'INVALID_ORDER_REFERENCE' }); return; }
  try {
    const order = await getBillingOrder(reference);
    if (!order || order.ownerUid !== req.userId) { res.status(404).json({ error: 'BILLING_ORDER_NOT_FOUND' }); return; }
    const result = order.status === 'pending' ? await reconcileBillingOrder(reference) : { status: order.status };
    const updated = await getBillingOrder(reference);
    res.status(200).json({ reference, status: result.status, planId: order.planId, amountMinor: order.amountMinor, currency: order.currency, credits: order.credits, ...(updated?.status === 'paid' ? { entitlement: await getBillingEntitlement(req.userId) } : {}) });
  } catch { res.status(503).json({ error: 'PAYMENT_STATUS_UNAVAILABLE', message: 'Payment status could not be verified. Credits have not been changed.' }); }
});

// Bachs webhooks are signature-verified hints; checkout status is independently retrieved before credits are granted.
app.post('/api/billing/webhook', async (req: RawBodyRequest, res: Response): Promise<void> => {
  const rawBody = req.rawBody;
  if (!rawBody || !verifyBachsWebhook(rawBody, req.headers)) {
    res.status(400).json({ error: 'INVALID_WEBHOOK_SIGNATURE' }); return;
  }
  const body = req.body as Record<string, unknown>;
  const data = body?.data && typeof body.data === 'object' ? body.data as Record<string, unknown> : {};
  const checkoutId = typeof data.checkout_id === 'string' ? data.checkout_id : '';
  if (!checkoutId || !['checkout.completed', 'collection.succeeded'].includes(String(body?.type ?? ''))) {
    res.status(200).json({ received: true, ignored: true }); return;
  }
  try {
    const verified = await verifyBachsCheckout(checkoutId);
    if (!/^CS-[A-F0-9]{32}$/.test(verified.reference)) { res.status(200).json({ received: true, ignored: true }); return; }
    await reconcileBillingOrder(verified.reference);
    res.status(200).json({ received: true });
  } catch { res.status(503).json({ error: 'WEBHOOK_RECONCILIATION_FAILED' }); }
});

app.get('/healthz', (_req, res) => res.status(200).json({ status: 'ok' }));

app.post('/api/ai/conversations/generate', requireFirebaseUser, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  const parsed = expressPromptSchema.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: 'INVALID_REQUEST', message: 'Provide a prompt between 10 and 4,000 characters.' }); return; }
  const userId = req.userId;
  if (!userId) { res.status(401).json({ error: 'UNAUTHENTICATED' }); return; }
  let generationAllowed: boolean;
  try { generationAllowed = await consumeRateLimit(userId, 'generation', 8, 60_000); }
  catch { res.status(503).json({ error: 'RATE_LIMIT_STORAGE_UNAVAILABLE', message: 'Generation is temporarily unavailable. Please try again.' }); return; }
  if (!generationAllowed) { res.status(429).json({ error: 'RATE_LIMITED', message: 'Please wait before generating another conversation.' }); return; }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) { res.status(503).json({ error: 'AI_NOT_CONFIGURED', message: 'AI generation is not configured yet.' }); return; }

  let reservedCreditLedgerId: string | undefined;
  const refundReservedCredit = async () => {
    if (!reservedCreditLedgerId) return;
    const ledgerId = reservedCreditLedgerId;
    reservedCreditLedgerId = undefined;
    await refundBillingCredit(userId, ledgerId).catch(() => console.error('Unable to refund reserved AI credit for user', userId));
  };
  try {
    if (process.env.BILLING_ENFORCE_CREDITS === 'true') {
      const credit = await consumeBillingCredit(userId, 'ai_conversation_generation');
      if (!credit.allowed || !credit.ledgerId) { res.status(402).json({ error: 'INSUFFICIENT_CREDITS', message: 'You are out of AI credits. Choose a plan to continue.' }); return; }
      reservedCreditLedgerId = credit.ledgerId;
    }
    const ai = createGeminiClient(apiKey);
    const project = await generateConversationDraftFromPrompt(parsed.data.prompt, { client: ai });
    reservedCreditLedgerId = undefined;
    res.status(200).json({ project }); return;
  } catch (error) {
    await refundReservedCredit();
    const message = error instanceof Error ? error.message : '';
    if (message === 'EMPTY_OR_OVERSIZED_AI_RESPONSE') {
      res.status(502).json({ error: 'EMPTY_OR_OVERSIZED_AI_RESPONSE' }); return;
    }
    if (message === 'INVALID_AI_JSON') {
      res.status(502).json({ error: 'INVALID_AI_JSON' }); return;
    }
    if (message === 'INVALID_AI_PROJECT') {
      res.status(502).json({ error: 'INVALID_AI_PROJECT', message: 'The generated draft did not meet the project requirements.' }); return;
    }
    const isHighDemand = /\b503\b|UNAVAILABLE|high demand|overloaded/i.test(message);
    const status = /INSUFFICIENT_CREDITS/.test(message)
      ? 402
      : /429|RESOURCE_EXHAUSTED|quota|rate limit/i.test(message)
        ? 429
        : isHighDemand || /BILLING|FIRESTORE/.test(message)
          ? 503
          : 502;
    const isAuthOrKeyError = /PERMISSION_DENIED|API_KEY_INVALID|API key not valid/i.test(message);
    res.status(status).json({
      error: status === 429 ? 'PROVIDER_RATE_LIMITED' : isHighDemand ? 'PROVIDER_TEMPORARILY_UNAVAILABLE' : 'AI_PROVIDER_ERROR',
      message: status === 429
        ? 'The AI service is busy. Try again shortly.'
        : isHighDemand
          ? 'Gemini is temporarily experiencing high demand. Please try again in a few seconds.'
          : isAuthOrKeyError
            ? 'The Gemini API key could not be authorized. Check GEMINI_API_KEY in Settings > Secrets.'
            : 'The AI service could not complete this request.',
    });
    return;
  }
});

app.use((err: unknown, req: Request, res: Response, next: NextFunction): void => {
  if (!err || res.headersSent) {
    next(err);
    return;
  }
  const bodyErr = err as { type?: string; status?: number; statusCode?: number };
  if (bodyErr.type === 'entity.too.large' || bodyErr.status === 413 || bodyErr.statusCode === 413) {
    res.status(413).json({
      error: 'PAYLOAD_TOO_LARGE',
      message: req.path === '/api/export-jobs/motion' || req.path.startsWith('/api/ai/motion/')
        ? 'Motion Studio payload exceeds the 4 MB JSON limit. Use smaller reference images or store media in R2.'
        : 'Request payload exceeds the maximum allowed size.',
    });
    return;
  }
  if (bodyErr.type === 'entity.parse.failed' || bodyErr.status === 400 || bodyErr.statusCode === 400) {
    res.status(400).json({ error: 'INVALID_JSON', message: 'Request body must be valid JSON.' });
    return;
  }
  next(err);
});

let staticRoutesAttached = false;

export function attachStaticRoutes(): void {
  if (staticRoutesAttached) return;
  staticRoutesAttached = true;
  const distDirectory = resolve(process.cwd(), 'dist');
  const isProd = process.env.NODE_ENV === 'production';
  // Vite hashed build assets are content-addressed and safe to cache immutably for 1 year.
  app.use('/assets', express.static(join(distDirectory, 'assets'), {
    index: false,
    maxAge: isProd ? '365d' : 0,
    immutable: isProd,
    fallthrough: false,
  }));
  // Return a real 404 for missing hashed chunks instead of falling through to index.html (which triggers JS MIME-type errors).
  app.use('/assets', (_err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    res.setHeader('Cache-Control', 'no-store');
    res.status(404).type('text/plain').send('Asset not found');
  });
  app.use(express.static(distDirectory, {
    index: false,
    maxAge: isProd ? '1h' : 0,
    setHeaders: (res, filePath) => {
      if (filePath.endsWith('index.html') || filePath.endsWith('runtime-config.js')) {
        res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      }
    },
  }));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api/')) return next();
    // Never serve index.html for missing static file extensions (e.g. .js, .css, .map, .wasm).
    if (/\.(?:js|mjs|cjs|css|map|wasm|png|jpe?g|webp|gif|svg|ico|woff2?)$/i.test(req.path)) {
      res.setHeader('Cache-Control', 'no-store');
      res.status(404).type('text/plain').send('Not found');
      return;
    }
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    return res.sendFile(join(distDirectory, 'index.html'), error => { if (error) next(error); });
  });
}

export function startServer(port = Number(process.env.PORT ?? 8080)) {
  attachStaticRoutes();
  // The export queue is durable and may be backed by Firestore. Do not start a
  // background poller in local development unless explicitly requested; this
  // keeps opening the editor independent of cloud quota and avoids noisy retries.
  const exportWorkerEnabled = process.env.EXPORT_WORKER_ENABLED === 'true'
    || (process.env.NODE_ENV === 'production' && process.env.EXPORT_WORKER_ENABLED !== 'false');
  if (exportWorkerEnabled) {
    startExportWorkerLoop();
  } else {
    console.log('Background export worker disabled; set EXPORT_WORKER_ENABLED=true to enable queue polling.');
  }
  const motionAiRecoveryEnabled = process.env.MOTION_AI_RECOVERY_ENABLED === 'true'
    || (process.env.NODE_ENV === 'production' && process.env.MOTION_AI_RECOVERY_ENABLED !== 'false');
  if (motionAiRecoveryEnabled) {
    startMotionAiJobRecoveryLoop();
  } else {
    console.log('Motion AI durable recovery loop disabled; set MOTION_AI_RECOVERY_ENABLED=true to enable.');
  }
  const orchestrator = getProductionOrchestrator();
  if (orchestrator && !productionWorkerStarted && process.env.PRODUCTION_WORKER_ENABLED === 'true') {
    startProductionWorkerLoop(orchestrator);
    productionWorkerStarted = true;
  }
  return app.listen(port, '0.0.0.0', () => {
    console.log(`Conversation Studio API listening on port ${port}`);
  });
}

export { app };

const isDirectExecution = Boolean(process.argv[1]) && import.meta.url === pathToFileURL(resolve(process.argv[1])).href;
if (isDirectExecution) {
  startServer();
}
