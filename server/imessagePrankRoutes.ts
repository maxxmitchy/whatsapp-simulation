import express from 'express';
import type { Express, NextFunction, Request, Response } from 'express';
import { createReadStream } from 'node:fs';
import { pipeline } from 'node:stream/promises';
import { tryAcquireFfmpegSlot } from './ffmpegConcurrency';
import { buildGeminiModelFallbackChain, isTransientGeminiCapacityError } from './gemini';
import {
  generatePrankReelProjectWithGemini,
  generatePrankSceneArtworkWithGemini,
  getPrankGeminiModel,
  PrankGenerateRequestSchema,
  PrankRegenerateVisualRequestSchema,
} from './imessagePrankDirector';
import { isWebmPayload, MAX_WEBM_EXPORT_BYTES, normalizeMp4Bitrate, transcodeWebmToMp4 } from './videoExport';

type AuthenticatedRequest = Request & { userId?: string; email?: string };
type AuthMiddleware = (req: AuthenticatedRequest, res: Response, next: NextFunction) => Promise<void> | void;

const localRateLimitBuckets = new Map<string, number[]>();

function checkPrankRateLimit(actorKey: string, maxRequests: number, windowMs: number): boolean {
  const now = Date.now();
  const prev = localRateLimitBuckets.get(actorKey) ?? [];
  const active = prev.filter(ts => now - ts < windowMs);
  if (active.length >= maxRequests) {
    localRateLimitBuckets.set(actorKey, active);
    return false;
  }
  active.push(now);
  localRateLimitBuckets.set(actorKey, active);
  return true;
}

function createPrankAccessGuard(requireFirebaseUser: AuthMiddleware): AuthMiddleware {
  return async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    const firebaseConfigured = Boolean(process.env.FIREBASE_PROJECT_ID || process.env.GOOGLE_CLOUD_PROJECT);
    const hasAuthHeader = Boolean(req.headers.authorization || req.headers['x-firebase-id-token']);

    if (firebaseConfigured || hasAuthHeader || process.env.NODE_ENV === 'production') {
      await requireFirebaseUser(req, res, next);
      return;
    }

    // Local development preview without Firebase Auth configured
    req.userId = `local:${req.ip || '127.0.0.1'}`;
    next();
  };
}

function mapPrankAiError(error: unknown): { status: number; code: string; message: string } {
  const message = error instanceof Error ? error.message : 'Unable to generate prank reel right now.';
  if (message.includes('AI_NOT_CONFIGURED')) {
    return {
      status: 503,
      code: 'GEMINI_API_KEY_NOT_CONFIGURED',
      message: 'GEMINI_API_KEY is not configured on the server.',
    };
  }
  if (message.includes('429') || /quota|rate limit/i.test(message)) {
    return {
      status: 429,
      code: 'GEMINI_RATE_LIMITED',
      message: 'Gemini is temporarily rate-limited. Please wait a moment and try again.',
    };
  }
  if (isTransientGeminiCapacityError(error)) {
    return {
      status: 503,
      code: 'GEMINI_TEMPORARILY_UNAVAILABLE',
      message: 'Gemini is temporarily experiencing high demand across all fallback models. Please try again in a few seconds.',
    };
  }
  if (message.includes('EMPTY_AI_RESPONSE') || message.includes('INVALID_AI_JSON') || message.includes('INVALID_AI_SCRIPT')) {
    return {
      status: 502,
      code: 'INVALID_AI_OUTPUT',
      message: 'Gemini returned an incomplete prank script. Please try generating again.',
    };
  }
  return {
    status: 502,
    code: 'PRANK_AI_ERROR',
    message,
  };
}

export function registerImessagePrankRoutes(app: Express, requireFirebaseUser: AuthMiddleware): void {
  const requirePrankAccess = createPrankAccessGuard(requireFirebaseUser);

  app.get('/api/imessage-prank/capabilities', (_req: Request, res: Response): void => {
    const activeModel = getPrankGeminiModel();
    res.setHeader('Cache-Control', 'no-store');
    res.status(200).json({
      available: Boolean(process.env.GEMINI_API_KEY?.trim()),
      model: activeModel,
      fallbackModels: buildGeminiModelFallbackChain(activeModel),
    });
  });

  app.post(
    '/api/imessage-prank/generate',
    requirePrankAccess,
    express.json({ limit: '128kb', strict: true }),
    async (req: AuthenticatedRequest, res: Response): Promise<void> => {
      const actorId = req.userId ?? `anon:${req.ip}`;
      if (!checkPrankRateLimit(`gen:${actorId}`, 12, 10 * 60_000)) {
        res.status(429).json({
          error: 'PRANK_RATE_LIMITED',
          message: 'Too many prank generations in a short period. Please wait a minute.',
        });
        return;
      }

      const parsed = PrankGenerateRequestSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          error: 'INVALID_PRANK_REQUEST',
          message: parsed.error.issues[0]?.message ?? 'Invalid prank reel prompt.',
        });
        return;
      }

      try {
        const project = await generatePrankReelProjectWithGemini(parsed.data);
        res.status(200).json({ project });
      } catch (error) {
        const mapped = mapPrankAiError(error);
        res.status(mapped.status).json({ error: mapped.code, message: mapped.message });
      }
    },
  );

  app.post(
    '/api/imessage-prank/regenerate-visual',
    requirePrankAccess,
    express.json({ limit: '64kb', strict: true }),
    async (req: AuthenticatedRequest, res: Response): Promise<void> => {
      const actorId = req.userId ?? `anon:${req.ip}`;
      if (!checkPrankRateLimit(`vis:${actorId}`, 25, 10 * 60_000)) {
        res.status(429).json({
          error: 'PRANK_RATE_LIMITED',
          message: 'Too many visual regenerations recently. Please wait a moment.',
        });
        return;
      }

      const parsed = PrankRegenerateVisualRequestSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          error: 'INVALID_VISUAL_REQUEST',
          message: parsed.error.issues[0]?.message ?? 'Invalid visual prompt.',
        });
        return;
      }

      try {
        const imageUrl = await generatePrankSceneArtworkWithGemini(parsed.data);
        res.status(200).json({ imageUrl });
      } catch (error) {
        const mapped = mapPrankAiError(error);
        res.status(mapped.status).json({ error: mapped.code, message: mapped.message });
      }
    },
  );

  app.post(
    '/api/imessage-prank/transcode-mp4',
    requirePrankAccess,
    express.raw({ type: 'video/webm', limit: MAX_WEBM_EXPORT_BYTES }),
    async (req: AuthenticatedRequest, res: Response): Promise<void> => {
      const actorId = req.userId ?? `anon:${req.ip}`;
      if (!checkPrankRateLimit(`mp4:${actorId}`, 10, 10 * 60_000)) {
        res.status(429).json({
          error: 'PRANK_EXPORT_RATE_LIMITED',
          message: 'Too many MP4 conversions recently. Please wait a moment.',
        });
        return;
      }

      const payload = req.body;
      if (!Buffer.isBuffer(payload) || !isWebmPayload(payload)) {
        res.status(400).json({
          error: 'INVALID_WEBM_PAYLOAD',
          message: 'A valid WebM video payload is required for MP4 conversion.',
        });
        return;
      }

      const bitrateHeader = req.headers['x-export-bitrate-mbps'];
      const bitrateMbps = normalizeMp4Bitrate(bitrateHeader) ?? 12;

      const releaseSlot = tryAcquireFfmpegSlot();
      if (!releaseSlot) {
        res.status(503).json({
          error: 'TRANSCODER_BUSY',
          message: 'Another video export is currently transcoding. Please retry in a few seconds.',
        });
        return;
      }

      let transcoded: Awaited<ReturnType<typeof transcodeWebmToMp4>> | null = null;
      try {
        transcoded = await transcodeWebmToMp4(payload, bitrateMbps);
        res.status(200);
        res.setHeader('Content-Type', 'video/mp4');
        res.setHeader('Content-Length', String(transcoded.size));
        res.setHeader('Content-Disposition', 'attachment; filename="imessage-prank-reel-9x16.mp4"');
        await pipeline(createReadStream(transcoded.outputPath), res);
      } catch (error) {
        if (!res.headersSent) {
          res.status(500).json({
            error: 'MP4_TRANSCODE_FAILED',
            message: error instanceof Error ? error.message : 'MP4 conversion failed.',
          });
        } else {
          res.destroy(error instanceof Error ? error : undefined);
        }
      } finally {
        releaseSlot();
        if (transcoded) {
          await transcoded.cleanup().catch(() => undefined);
        }
      }
    },
  );
}
