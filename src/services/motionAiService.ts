import { apiUrl } from './apiUrl';
import type { MotionProject } from '../lib/motion/motionTypes';
import type {
  MotionAiBrief,
  MotionAiCapabilities,
  MotionAiJobSnapshot,
  MotionAiRevisionRequest,
  MotionAiRevisionResponse,
  MotionAiStoryboard,
  MotionScoreMood,
  MotionVoiceoverVoice,
} from '../lib/motion/motionAiTypes';

function buildJsonAuthHeaders(token: string): Record<string, string> {
  const endpoint = apiUrl('/api/ai/motion/storyboard');
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'X-Firebase-Id-Token': token,
  };
  const isSameOriginOrRunApp =
    endpoint.startsWith('/') ||
    /^https?:\/\/[^/]*\.run\.app(\/|$)/i.test(endpoint);
  if (!isSameOriginOrRunApp) {
    headers.Authorization = `Bearer ${token}`;
  }
  return headers;
}

async function parseJsonOrThrow<T>(response: Response): Promise<T> {
  const payload = await response.json().catch(() => ({})) as { message?: string; error?: string };
  if (!response.ok) {
    const err = new Error(payload.message ?? payload.error ?? `Request failed (${response.status})`) as Error & {
      code?: string;
      status?: number;
    };
    err.code = payload.error;
    err.status = response.status;
    throw err;
  }
  return payload as T;
}

export async function fetchMotionAiCapabilities(): Promise<MotionAiCapabilities> {
  const response = await fetch(apiUrl('/api/ai/motion/capabilities'), {
    method: 'GET',
    headers: { Accept: 'application/json' },
  });
  return parseJsonOrThrow<MotionAiCapabilities>(response);
}

export async function requestMotionAiStoryboard(
  brief: MotionAiBrief,
  idToken: string,
): Promise<{ storyboard: MotionAiStoryboard; cached: boolean }> {
  const response = await fetch(apiUrl('/api/ai/motion/storyboard'), {
    method: 'POST',
    headers: buildJsonAuthHeaders(idToken),
    body: JSON.stringify(brief),
  });
  return parseJsonOrThrow<{ storyboard: MotionAiStoryboard; cached: boolean }>(response);
}

export async function startMotionAiJob(
  payload: {
    brief: MotionAiBrief;
    storyboard?: MotionAiStoryboard;
    enrichSvgWithGemini?: boolean;
  },
  idToken: string,
): Promise<MotionAiJobSnapshot> {
  const response = await fetch(apiUrl('/api/ai/motion/jobs'), {
    method: 'POST',
    headers: buildJsonAuthHeaders(idToken),
    body: JSON.stringify(payload),
  });
  const data = await parseJsonOrThrow<{ job: MotionAiJobSnapshot }>(response);
  return data.job;
}

export async function pollMotionAiJob(jobId: string, idToken: string): Promise<MotionAiJobSnapshot> {
  const response = await fetch(apiUrl(`/api/ai/motion/jobs/${encodeURIComponent(jobId)}`), {
    method: 'GET',
    headers: buildJsonAuthHeaders(idToken),
  });
  const data = await parseJsonOrThrow<{ job: MotionAiJobSnapshot }>(response);
  return data.job;
}

export async function cancelMotionAiJob(jobId: string, idToken: string): Promise<MotionAiJobSnapshot> {
  const response = await fetch(apiUrl(`/api/ai/motion/jobs/${encodeURIComponent(jobId)}/cancel`), {
    method: 'POST',
    headers: buildJsonAuthHeaders(idToken),
  });
  const data = await parseJsonOrThrow<{ job: MotionAiJobSnapshot }>(response);
  return data.job;
}

export async function retryMotionAiJobScene(
  jobId: string,
  sceneIndex: number,
  idToken: string,
): Promise<MotionAiJobSnapshot> {
  const response = await fetch(apiUrl(`/api/ai/motion/jobs/${encodeURIComponent(jobId)}/retry-scene`), {
    method: 'POST',
    headers: buildJsonAuthHeaders(idToken),
    body: JSON.stringify({ sceneIndex }),
  });
  const data = await parseJsonOrThrow<{ job: MotionAiJobSnapshot }>(response);
  return data.job;
}

export interface MotionProjectVoiceoverRequest {
  project: MotionProject;
  voice?: MotionVoiceoverVoice;
  scoreMood?: MotionScoreMood;
  includeVoiceover?: boolean;
  includeScore?: boolean;
  narrationTone?: string;
  language?: string;
  autoFitSceneTiming?: boolean;
}

export interface MotionProjectVoiceoverResponse {
  project: MotionProject;
  generatedVoiceoverTracks: number;
  failedSceneCount: number;
  scoreAttached: boolean;
  warnings: string[];
}

export async function requestMotionAiRevision(
  request: MotionAiRevisionRequest,
  idToken: string,
): Promise<MotionAiRevisionResponse> {
  const response = await fetch(apiUrl('/api/ai/motion/revise'), {
    method: 'POST',
    headers: buildJsonAuthHeaders(idToken),
    body: JSON.stringify(request),
  });
  return parseJsonOrThrow<MotionAiRevisionResponse>(response);
}

export async function requestMotionProjectVoiceover(
  request: MotionProjectVoiceoverRequest,
  idToken: string,
): Promise<MotionProjectVoiceoverResponse> {
  const response = await fetch(apiUrl('/api/ai/motion/voiceover'), {
    method: 'POST',
    headers: buildJsonAuthHeaders(idToken),
    body: JSON.stringify(request),
  });
  return parseJsonOrThrow<MotionProjectVoiceoverResponse>(response);
}
