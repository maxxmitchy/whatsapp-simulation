import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import { GoogleGenAI } from '@google/genai';
import { OAuth2Client } from 'google-auth-library';
import { resolve, join } from 'node:path';
import { z } from 'zod';
import { ChatStateSchema } from '../src/lib/projectSchema';

type AuthenticatedRequest = Request & { userId?: string };
type FirebaseCerts = { keys: Record<string, string>; expiresAt: number };

const app = express();
const expressPromptSchema = z.object({ prompt: z.string().trim().min(10).max(4000) });
const oauthClient = new OAuth2Client();
const allowedOrigins = new Set(
  (process.env.ALLOWED_ORIGINS ?? 'http://localhost:3000')
    .split(',')
    .map(origin => origin.trim())
    .filter(Boolean),
);
let firebaseCerts: FirebaseCerts | undefined;
const generationWindows = new Map<string, number[]>();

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

async function requireFirebaseUser(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  const projectId = process.env.FIREBASE_PROJECT_ID || process.env.GOOGLE_CLOUD_PROJECT;
  if (!projectId) return res.status(503).json({ error: 'AUTH_NOT_CONFIGURED', message: 'Authentication is not configured.' });
  const [scheme, token] = (req.headers.authorization ?? '').split(' ');
  if (scheme !== 'Bearer' || !token) return res.status(401).json({ error: 'UNAUTHENTICATED' });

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
      return res.status(401).json({ error: 'INVALID_ID_TOKEN' });
    }
    req.userId = payload.sub;
    return next();
  } catch {
    return res.status(401).json({ error: 'INVALID_ID_TOKEN' });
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

app.get('/healthz', (_req, res) => res.status(200).json({ status: 'ok' }));

app.post('/api/ai/conversations/generate', requireFirebaseUser, async (req: AuthenticatedRequest, res: Response) => {
  const parsed = expressPromptSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'INVALID_REQUEST', message: 'Provide a prompt between 10 and 4,000 characters.' });
  const userId = req.userId;
  if (!userId) return res.status(401).json({ error: 'UNAUTHENTICATED' });
  if (!enforceGenerationLimit(userId)) return res.status(429).json({ error: 'RATE_LIMITED', message: 'Please wait before generating another conversation.' });

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return res.status(503).json({ error: 'AI_NOT_CONFIGURED', message: 'AI generation is not configured yet.' });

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
    if (!text) return res.status(502).json({ error: 'EMPTY_AI_RESPONSE' });
    let output: unknown;
    try { output = JSON.parse(text); } catch { return res.status(502).json({ error: 'INVALID_AI_JSON' }); }
    const validated = ChatStateSchema.safeParse(output);
    if (!validated.success) return res.status(502).json({ error: 'INVALID_AI_PROJECT', message: 'The generated draft did not meet the project requirements.' });
    return res.status(200).json({ project: validated.data });
  } catch (error) {
    const message = error instanceof Error ? error.message : '';
    const status = /429|quota|rate limit/i.test(message) ? 429 : 502;
    return res.status(status).json({ error: status === 429 ? 'PROVIDER_RATE_LIMITED' : 'AI_PROVIDER_ERROR', message: status === 429 ? 'The AI service is busy. Try again shortly.' : 'The AI service could not complete this request.' });
  }
});

const expressPromptSchema = z.object({ prompt: z.string().trim().min(10).max(4000) });

const distDirectory = resolve(process.cwd(), 'dist');
app.use(express.static(distDirectory, { index: false, maxAge: process.env.NODE_ENV === 'production' ? '1h' : 0 }));
app.get('*', (req, res, next) => {
  if (req.path.startsWith('/api/')) return next();
  return res.sendFile(join(distDirectory, 'index.html'), error => { if (error) next(error); });
});

const port = Number(process.env.PORT ?? 8080);
app.listen(port, '0.0.0.0', () => {
  console.log(`Conversation Studio API listening on port ${port}`);
});
