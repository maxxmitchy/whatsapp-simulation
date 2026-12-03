import 'dotenv/config';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import { GoogleGenAI } from '@google/genai';
import { OAuth2Client } from 'google-auth-library';
import { resolve, join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { ChatStateSchema } from '../src/lib/projectSchema';
import { createR2PresignedUrl, inspectR2Object } from './r2';

type AuthenticatedRequest = Request & { userId?: string };
type FirebaseCerts = { keys: Record<string, string>; expiresAt: number };

const app = express();
const expressPromptSchema = z.object({ prompt: z.string().trim().min(10).max(4000) });
const imageUploadSchema = z.object({
  filename: z.string().trim().min(1).max(128),
  mimeType: z.enum(['image/jpeg', 'image/png', 'image/webp', 'image/gif']),
  size: z.number().int().min(1).max(25 * 1024 * 1024),
});
const imageConfirmSchema = z.object({
  objectKey: z.string().min(1).max(300),
  mimeType: z.enum(['image/jpeg', 'image/png', 'image/webp', 'image/gif']),
  size: z.number().int().min(1).max(25 * 1024 * 1024),
});
const imageExtensions: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
};
const oauthClient = new OAuth2Client();
const allowedOrigins = new Set(
  (process.env.ALLOWED_ORIGINS ?? 'http://localhost:3000')
    .split(',')
    .map(origin => origin.trim())
    .filter(Boolean),
);
let firebaseCerts: FirebaseCerts | undefined;
const generationWindows = new Map<string, number[]>();
const assetUploadWindows = new Map<string, number[]>();

app.disable('x-powered-by');
app.use((req, res, next) => {
  const origin = req.headers.origin;
  if (origin && allowedOrigins.has(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  }
  if (req.method === 'OPTIONS') return res.sendStatus(204);
  next();
});
app.use(express.json({ limit: '32kb', strict: true }));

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
  const projectId = process.env.FIREBASE_PROJECT_ID || process.env.GOOGLE_CLOUD_PROJECT;
  if (!projectId) { res.status(503).json({ error: 'AUTH_NOT_CONFIGURED', message: 'Authentication is not configured.' }); return; }
  const [scheme, token] = (req.headers.authorization ?? '').split(' ');
  if (scheme !== 'Bearer' || !token) { res.status(401).json({ error: 'UNAUTHENTICATED' }); return; }

  if (process.env.FIREBASE_AUTH_EMULATOR_HOST && process.env.NODE_ENV !== 'production') {
    try {
      // Signature bypass is permitted only for a local Auth Emulator process.
      const payloadPart = token.split('.')[1];
      if (!payloadPart) throw new Error('Malformed emulator token');
      const payload = JSON.parse(Buffer.from(payloadPart, 'base64url').toString('utf8')) as { sub?: string; aud?: string; iss?: string; exp?: number };
      if (!payload.sub || payload.aud !== projectId || payload.iss !== `https://securetoken.google.com/${projectId}` || !payload.exp || payload.exp <= Date.now() / 1000) {
        res.status(401).json({ error: 'INVALID_EMULATOR_TOKEN' }); return;
      }
      req.userId = payload.sub;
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
    next(); return;
  } catch {
    res.status(401).json({ error: 'INVALID_ID_TOKEN' }); return;
  }
}

function enforceGenerationLimit(userId: string): boolean {
  const now = Date.now();
  const recent = (generationWindows.get(userId) ?? []).filter(timestamp => now - timestamp < 60_000);
  if (recent.length >= 8) {
    generationWindows.set(userId, recent);
    return false;
  }
  recent.push(now);
  generationWindows.set(userId, recent);
  return true;
}

function enforceAssetUploadLimit(userId: string): boolean {
  const now = Date.now();
  const recent = (assetUploadWindows.get(userId) ?? []).filter(timestamp => now - timestamp < 60_000);
  if (recent.length >= 10) {
    assetUploadWindows.set(userId, recent);
    return false;
  }
  recent.push(now);
  assetUploadWindows.set(userId, recent);
  return true;
}

app.post('/api/assets/upload-url', requireFirebaseUser, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  const parsed = imageUploadSchema.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: 'INVALID_UPLOAD', message: 'Use a supported image format up to 25 MB.' }); return; }
  const userId = req.userId;
  if (!userId) { res.status(401).json({ error: 'UNAUTHENTICATED' }); return; }
  if (!enforceAssetUploadLimit(userId)) { res.status(429).json({ error: 'UPLOAD_RATE_LIMITED', message: 'Please wait before uploading more images.' }); return; }
  try {
    const extension = imageExtensions[parsed.data.mimeType];
    const objectKey = 'users/' + userId + '/' + randomUUID() + '.' + extension;
    const uploadUrl = createR2PresignedUrl('PUT', objectKey, 600);
    res.status(200).json({ objectKey, uploadUrl, expiresIn: 600, headers: { 'Content-Type': parsed.data.mimeType } });
  } catch {
    res.status(503).json({ error: 'R2_NOT_CONFIGURED', message: 'Media storage is not configured yet.' });
  }
});

async function hasValidImageSignature(objectKey: string, mimeType: string): Promise<boolean> {
  const response = await fetch(createR2PresignedUrl('GET', objectKey, 120), { headers: { Range: 'bytes=0-15' } });
  if (response.status !== 206) return false;
  const bytes = new Uint8Array(await response.arrayBuffer());
  if (mimeType === 'image/jpeg') return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  if (mimeType === 'image/png') return [137, 80, 78, 71, 13, 10, 26, 10].every((value, index) => bytes[index] === value);
  if (mimeType === 'image/gif') return String.fromCharCode(...bytes.slice(0, 6)) === 'GIF87a' || String.fromCharCode(...bytes.slice(0, 6)) === 'GIF89a';
  if (mimeType === 'image/webp') return String.fromCharCode(...bytes.slice(0, 4)) === 'RIFF' && String.fromCharCode(...bytes.slice(8, 12)) === 'WEBP';
  return false;
}

app.post('/api/assets/confirm', requireFirebaseUser, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  const parsed = imageConfirmSchema.safeParse(req.body);
  const userId = req.userId;
  if (!parsed.success || !userId || !parsed.data.objectKey.startsWith('users/' + userId + '/') || parsed.data.objectKey.includes('..')) {
    res.status(400).json({ error: 'INVALID_ASSET' }); return;
  }
  try {
    const object = await inspectR2Object(parsed.data.objectKey);
    if (!object.ok) { res.status(404).json({ error: 'UPLOAD_NOT_FOUND' }); return; }
    const actualSize = Number(object.headers.get('content-length') ?? 0);
    const actualType = (object.headers.get('content-type') ?? '').split(';')[0].trim();
    if (actualSize !== parsed.data.size || actualType !== parsed.data.mimeType) {
      res.status(422).json({ error: 'ASSET_METADATA_MISMATCH' }); return;
    }
    if (!(await hasValidImageSignature(parsed.data.objectKey, parsed.data.mimeType))) {
      res.status(422).json({ error: 'INVALID_IMAGE_CONTENT' }); return;
    }
    res.status(200).json({ objectKey: parsed.data.objectKey, size: actualSize, mimeType: actualType });
  } catch {
    res.status(503).json({ error: 'R2_NOT_CONFIGURED', message: 'Could not verify the uploaded media.' });
  }
});

app.get('/api/assets/download-url', requireFirebaseUser, (req: AuthenticatedRequest, res: Response): void => {
  const userId = req.userId;
  const objectKey = req.query.key;
  if (!userId || typeof objectKey !== 'string' || !objectKey.startsWith('users/' + userId + '/') || objectKey.includes('..')) {
    res.status(400).json({ error: 'INVALID_ASSET_KEY' }); return;
  }
  try {
    res.status(200).json({ downloadUrl: createR2PresignedUrl('GET', objectKey, 3600), expiresIn: 3600 });
  } catch {
    res.status(503).json({ error: 'R2_NOT_CONFIGURED', message: 'Media storage is not configured yet.' });
  }
});

app.get('/healthz', (_req, res) => res.status(200).json({ status: 'ok' }));

app.post('/api/ai/conversations/generate', requireFirebaseUser, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  const parsed = expressPromptSchema.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: 'INVALID_REQUEST', message: 'Provide a prompt between 10 and 4,000 characters.' }); return; }
  const userId = req.userId;
  if (!userId) { res.status(401).json({ error: 'UNAUTHENTICATED' }); return; }
  if (!enforceGenerationLimit(userId)) { res.status(429).json({ error: 'RATE_LIMITED', message: 'Please wait before generating another conversation.' }); return; }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) { res.status(503).json({ error: 'AI_NOT_CONFIGURED', message: 'AI generation is not configured yet.' }); return; }

  try {
    const ai = new GoogleGenAI({ apiKey });
    const response = await ai.models.generateContent({
      model: process.env.GEMINI_MODEL ?? 'gemini-2.5-flash',
      contents: [{
        role: 'user',
        parts: [{
          text: [
            'Create a fictional two-person messaging conversation from the creative brief below.',
            'Return only a JSON object matching this exact shape: {"config":{"personA":{"name":"...","avatar":"...","avatarColor":"#RRGGBB","voiceName":"Zephyr"},"personB":{"name":"...","avatar":"...","avatarColor":"#RRGGBB","voiceName":"Kore"},"platform":"whatsapp","wpm":180,"speedMultiplier":1,"bubbleOpacity":0.9},"messages":[{"id":"message-1","sender":"A","text":"...","timestamp":"09:41","isRead":true,"delayMs":4000}]}',
            'Create 6 to 10 natural, coherent messages with alternating senders. Use short fictional names, valid six-digit hex avatar colours, HH:MM timestamps and delayMs values between 2500 and 8000. Do not include media URLs, base64, HTML, markdown fences or extra properties. Keep the conversation safe and clearly fictional.',
            'Creative brief:',
            parsed.data.prompt,
          ].join('\n\n'),
        }],
      }],
      config: { responseMimeType: 'application/json', temperature: 0.8 },
    });
    const text = response.text;
    if (!text || text.length > 150_000) { res.status(502).json({ error: 'EMPTY_OR_OVERSIZED_AI_RESPONSE' }); return; }
    let output: unknown;
    try { output = JSON.parse(text); } catch { res.status(502).json({ error: 'INVALID_AI_JSON' }); return; }
    const validated = ChatStateSchema.safeParse(output);
    if (!validated.success || validated.data.messages.length < 5 || validated.data.messages.length > 20) { res.status(502).json({ error: 'INVALID_AI_PROJECT', message: 'The generated draft did not meet the project requirements.' }); return; }
    res.status(200).json({ project: validated.data }); return;
  } catch (error) {
    const message = error instanceof Error ? error.message : '';
    const status = /429|quota|rate limit/i.test(message) ? 429 : 502;
    res.status(status).json({ error: status === 429 ? 'PROVIDER_RATE_LIMITED' : 'AI_PROVIDER_ERROR', message: status === 429 ? 'The AI service is busy. Try again shortly.' : 'The AI service could not complete this request.' }); return;
  }
});

const distDirectory = resolve(process.cwd(), 'dist');
app.get('/runtime-config.js', (_req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.type('application/javascript').sendFile(join(distDirectory, 'runtime-config.js'));
});
app.use(express.static(distDirectory, { index: false, maxAge: process.env.NODE_ENV === 'production' ? '1h' : 0 }));
app.get('*', (req, res, next) => {
  if (req.path.startsWith('/api/')) return next();
  return res.sendFile(join(distDirectory, 'index.html'), error => { if (error) next(error); });
});

const port = Number(process.env.PORT ?? 8080);
app.listen(port, '0.0.0.0', () => {
  console.log(`Conversation Studio API listening on port ${port}`);
});
