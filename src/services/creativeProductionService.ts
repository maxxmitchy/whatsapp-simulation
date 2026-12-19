import { apiUrl } from './apiUrl';

function authHeaders(token: string): Record<string, string> {
  const endpoint = apiUrl('/api/creative/providers');
  const headers: Record<string, string> = { 'Content-Type': 'application/json', 'X-Firebase-Id-Token': token };
  if (!endpoint.startsWith('/') && !/^https?:\/\/[^/]*\.run\.app(\/|$)/i.test(endpoint)) {
    headers.Authorization = `Bearer ${token}`;
  }
  return headers;
}

async function parse<T>(response: Response): Promise<T> {
  const payload = await response.json().catch(() => ({})) as { error?: string; message?: string };
  if (!response.ok) {
    const error = new Error(payload.message ?? payload.error ?? `Creative production request failed (${response.status}).`) as Error & { code?: string; status?: number };
    error.code = payload.error;
    error.status = response.status;
    throw error;
  }
  return payload as T;
}

export interface CreativeProviderStatus {
  primaryProvider: 'gemini';
  tts: Array<{ provider: string; displayName: string; configured: boolean; models: string[]; defaultModel: string }>;
  generative: Array<{ provider: string; displayName: string; configured: boolean; supportedModalities: string[]; models: string[]; defaultModel: string }>;
}

export async function getCreativeProviderStatus(token: string): Promise<CreativeProviderStatus> {
  return parse(await fetch(apiUrl('/api/creative/providers'), { headers: authHeaders(token) }));
}

export async function synthesizeCreativeSpeech(
  request: { text: string; provider?: 'gemini' | 'openai' | 'google-cloud' | 'elevenlabs'; model?: string; voice?: string; languageCode?: string; speakingRate?: number; stylePrompt?: string },
  token: string,
): Promise<{ provider: string; model: string; voice: string; languageCode: string; durationMs: number; normalizedMimeType: 'audio/wav'; media: { id: string; mimeType: string; byteLength: number; sha256: string }; downloadUrl: string; wordTimings: Array<{ word: string; startMs: number; endMs: number }>; visemeCues: Array<{ timeMs: number; durationMs: number; viseme: string; intensity: number }> }> {
  return parse(await fetch(apiUrl('/api/creative/tts/synthesize'), { method: 'POST', headers: authHeaders(token), body: JSON.stringify(request) }));
}

export async function generateCreativeMedia(
  request: { modality: 'image' | 'video' | 'image-to-video'; prompt: string; negativePrompt?: string; aspectRatio?: '16:9' | '9:16' | '1:1' | '4:5' | '4:3' | '3:4'; resolution?: '720p' | '1080p'; durationSec?: number; qualityTier?: 'draft' | 'balanced' | 'high' | 'master'; motionInstruction?: string; referenceImages?: Array<{ role: 'character' | 'style' | 'start-frame' | 'end-frame'; mimeType: 'image/jpeg' | 'image/png' | 'image/webp'; base64Data: string }>; preferredProvider?: 'gemini-image' | 'gemini-video' | 'openai-image' | 'runway-video'; modelOverride?: string },
  token: string,
): Promise<{ provider: string; model: string; modality: string; mimeType: string; sha256: string; byteLength: number; latencyMs: number; attemptedProviders: string[]; media: { id: string; mimeType: string; byteLength: number; sha256: string }; downloadUrl: string }> {
  return parse(await fetch(apiUrl('/api/creative/media/generate'), { method: 'POST', headers: authHeaders(token), body: JSON.stringify(request) }));
}

export interface DistributedProductionJob {
  jobId: string;
  userId: string;
  projectId: string;
  idempotencyKey: string;
  status: 'queued' | 'running' | 'completed' | 'failed' | 'cancelled';
  sceneIds: string[];
  taskIds: string[];
  createdAtMs: number;
  updatedAtMs: number;
  version: number;
}

export async function submitCreativeProductionJob(
  payload: { ir: unknown; idempotencyKey: string; maxAttemptsPerScene?: number },
  token: string,
): Promise<{ job: DistributedProductionJob; tasks: unknown[]; deduplicated: boolean }> {
  return parse(await fetch(apiUrl('/api/creative/production/jobs'), {
    method: 'POST', headers: authHeaders(token), body: JSON.stringify(payload),
  }));
}

export async function getCreativeProductionJob(
  jobId: string,
  token: string,
): Promise<{ job: DistributedProductionJob; progress: { status: string; totalScenes: number; completedScenes: number; failedScenes: number; cancelledScenes: number; overallProgressPercent: number; orderedOutputUris: string[] } }> {
  return parse(await fetch(apiUrl(`/api/creative/production/jobs/${encodeURIComponent(jobId)}`), {
    headers: authHeaders(token),
  }));
}

export async function cancelCreativeProductionJob(jobId: string, token: string): Promise<{ job: DistributedProductionJob }> {
  return parse(await fetch(apiUrl(`/api/creative/production/jobs/${encodeURIComponent(jobId)}/cancel`), {
    method: 'POST', headers: authHeaders(token),
  }));
}
