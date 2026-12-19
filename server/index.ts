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
} from './motionAiDirector';
import { isWebmPayload, MAX_WEBM_EXPORT_BYTES, normalizeMp4Bitrate, transcodeWebmToMp4 } from './videoExport';
import { createHash, timingSafeEqual } from 'node:crypto';
import {
  cancelExportJob,
  createBackgroundExportJobFromFile,
  createMotionRenderExportJob,
  deleteAuthorizedExport,
  getAuthorizedJobAsync,
  listAuthorizedExportsAsync,
  l
…[1 chars truncated — re-run with head/grep/tail for full output]…
t.payloadJson.includes(current.bucketKey); }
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
    const status = /INSUFFICIENT_CREDITS/.test(message) ? 402 : /429|RESOURCE_EXHAUSTED|quota|rate limit/i.test(message) ? 429 : /BILLING|FIRESTORE/.test(message) ? 503 : 502;
    const isAuthOrKeyError = /PERMISSION_DENIED|API_KEY_INVALID|API key not valid/i.test(message);
    res.status(status).json({
      error: status === 429 ? 'PROVIDER_RATE_LIMITED' : 'AI_PROVIDER_ERROR',
      message: status === 429
        ? 'The AI service is busy. Try again shortly.'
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
  startExportWorkerLoop();
  return app.listen(port, '0.0.0.0', () => {
    console.log(`Conversation Studio API listening on port ${port}`);
  });
}

export { app };

const isDirectExecution = Boolean(process.argv[1]) && import.meta.url === pathToFileURL(resolve(process.argv[1])).href;
if (isDirectExecution) {
  startServer();
}
