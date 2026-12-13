import { DEFAULT_EXPORT_PROJECT_SETTINGS } from '../lib/exportProjectDefaults';
import type { ChatState } from '../types';
import type { ExportProjectSettings } from '../lib/exportProjectDefaults';
import { apiUrl } from './apiUrl';

const runtimeConfig = typeof window !== 'undefined' ? window.__APP_CONFIG__ : undefined;
const API_KEY = runtimeConfig?.firebaseApiKey || (typeof import.meta.env !== 'undefined' ? import.meta.env.VITE_FIREBASE_API_KEY : undefined);
const PROJECT_ID = runtimeConfig?.firebaseProjectId || (typeof import.meta.env !== 'undefined' ? import.meta.env.VITE_FIREBASE_PROJECT_ID : undefined);
const SESSION_KEY = 'conversation-studio.firebase-session.v1';
const AUTH_EMULATOR_URL = runtimeConfig?.authEmulatorUrl || (typeof import.meta.env !== 'undefined' ? import.meta.env.VITE_FIREBASE_AUTH_EMULATOR_URL : undefined);
const FIRESTORE_EMULATOR_URL = runtimeConfig?.firestoreEmulatorUrl || (typeof import.meta.env !== 'undefined' ? import.meta.env.VITE_FIRESTORE_EMULATOR_URL : undefined);
const authApiBase = AUTH_EMULATOR_URL ? `${AUTH_EMULATOR_URL.replace(/\/+$/, '')}/identitytoolkit.googleapis.com/v1` : 'https://identitytoolkit.googleapis.com/v1';
const tokenApiBase = AUTH_EMULATOR_URL ? `${AUTH_EMULATOR_URL.replace(/\/+$/, '')}/securetoken.googleapis.com/v1` : 'https://securetoken.googleapis.com/v1';
const MAX_DOCUMENT_BYTES = 700_000;
const MAX_EXPORT_SETTINGS_BYTES = 25_000;
const CLOUD_REQUEST_TIMEOUT_MS = 15_000;

async function fetchWithTimeout(input: string, init: RequestInit = {}, timeoutMs = CLOUD_REQUEST_TIMEOUT_MS): Promise<Response> {
  if (init.signal || timeoutMs <= 0) return fetch(input, init);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(input, { ...init, signal: controller.signal });
  } catch (error) {
    if (controller.signal.aborted) {
      throw new Error('Cloud request timed out. Check your connection and try again.');
    }
    throw error;
  } finally {
    clearTimeout(timer);
  }
}

export type FirebaseSession = {
  uid: string;
  email: string;
  idToken: string;
  refreshToken: string;
  expiresAt: number;
};

export type CloudProject = {
  id: string;
  title: string;
  state: ChatState;
  exportSettings: import('../lib/exportProjectSettings').ExportProjectSettings;
  updatedAt: string;
  createdAt?: string;
  revision?: number;
  origin?: import('../lib/projectLifecycle').ProjectOrigin;
};

type AuthResponse = {
  localId: string;
  email: string;
  idToken: string;
  refreshToken: string;
  expiresIn: string;
};

function requireFirebaseConfig() {
  if (!API_KEY || !PROJECT_ID) throw new Error('Add the Firebase web API key and project ID to your local environment.');
  return { apiKey: API_KEY, projectId: PROJECT_ID };
}

function toSession(response: AuthResponse): FirebaseSession {
  return {
    uid: response.localId,
    email: response.email,
    idToken: response.idToken,
    refreshToken: response.refreshToken,
    expiresAt: Date.now() + Number(response.expiresIn) * 1000,
  };
}

function storeSession(session: FirebaseSession) {
  if (typeof sessionStorage === 'undefined') return;
  try {
    sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
  } catch { /* ignore restricted storage contexts */ }
}

export function clearFirebaseSession() {
  if (typeof sessionStorage === 'undefined') return;
  try {
    sessionStorage.removeItem(SESSION_KEY);
  } catch { /* ignore restricted storage contexts */ }
}

/**
 * Synchronously reads a stored Firebase session from sessionStorage so React
 * components can initialize directly into the signed-in UI on page refresh
 * without flickering through a logged-out frame.
 */
export function getCachedFirebaseSession(): FirebaseSession | null {
  if (typeof sessionStorage === 'undefined') return null;
  let raw: string | null = null;
  try {
    raw = sessionStorage.getItem(SESSION_KEY);
  } catch {
    return null;
  }
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<FirebaseSession>;
    if (
      typeof parsed.uid !== 'string' || !parsed.uid.trim() ||
      typeof parsed.email !== 'string' || !parsed.email.trim() ||
      typeof parsed.idToken !== 'string' || !parsed.idToken.trim() ||
      typeof parsed.refreshToken !== 'string' || !parsed.refreshToken.trim() ||
      typeof parsed.expiresAt !== 'number' || !Number.isFinite(parsed.expiresAt)
    ) {
      return null;
    }
    return parsed as FirebaseSession;
  } catch {
    return null;
  }
}

const pendingRefreshes = new Map<string, Promise<FirebaseSession>>();

export async function restoreFirebaseSession(): Promise<FirebaseSession | null> {
  const session = getCachedFirebaseSession();
  if (!session) {
    try {
      if (typeof sessionStorage !== 'undefined' && sessionStorage.getItem(SESSION_KEY)) {
        clearFirebaseSession();
      }
    } catch { /* ignore restricted storage contexts */ }
    return null;
  }
  try {
    if (session.expiresAt > Date.now() + 60_000) return session;
    return await refreshFirebaseSession(session);
  } catch {
    clearFirebaseSession();
    return null;
  }
}

async function refreshFirebaseSession(session: FirebaseSession): Promise<FirebaseSession> {
  const existing = pendingRefreshes.get(session.refreshToken);
  if (existing) return existing;
  const request = (async () => {
    const { apiKey } = requireFirebaseConfig();
    const response = await fetchWithTimeout(`${tokenApiBase}/token?key=${encodeURIComponent(apiKey)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ grant_type: 'refresh_token', refresh_token: session.refreshToken }),
    });
    const body = await response.json() as { id_token?: string; refresh_token?: string; user_id?: string; expires_in?: string; error?: { message?: string } };
    if (!response.ok || !body.id_token || !body.refresh_token || !body.user_id) throw new Error(body.error?.message ?? 'Your session has expired. Please sign in again.');
    const next: FirebaseSession = {
      uid: body.user_id,
      email: session.email,
      idToken: body.id_token,
      refreshToken: body.refresh_token,
      expiresAt: Date.now() + Number(body.expires_in ?? 3600) * 1000,
    };
    storeSession(next);
    return next;
  })();
  pendingRefreshes.set(session.refreshToken, request);
  try {
    return await request;
  } finally {
    pendingRefreshes.delete(session.refreshToken);
  }
}

export async function getFreshIdToken(session: FirebaseSession, forceRefresh = false): Promise<string> {
  const fresh = !forceRefresh && session.expiresAt > Date.now() + 60_000
    ? session
    : await refreshFirebaseSession(session);
  Object.assign(session, fresh);
  return fresh.idToken;
}

export async function authenticateWithFirebase(email: string, password: string, mode: 'signin' | 'signup'): Promise<FirebaseSession> {
  const { apiKey } = requireFirebaseConfig();
  const operation = mode === 'signup' ? 'signUp' : 'signInWithPassword';
  const response = await fetchWithTimeout(`${authApiBase}/accounts:${operation}?key=${encodeURIComponent(apiKey)}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: email.trim(), password, returnSecureToken: true }),
  });
  const body = await response.json() as AuthResponse & { error?: { message?: string } };
  if (!response.ok) {
    const code = body.error?.message ?? 'AUTHENTICATION_FAILED';
    const messages: Record<string, string> = {
      EMAIL_EXISTS: 'An account with this email already exists.',
      INVALID_LOGIN_CREDENTIALS: 'Email or password is incorrect.',
      EMAIL_NOT_FOUND: 'No account was found for this email.',
      INVALID_PASSWORD: 'Email or password is incorrect.',
      WEAK_PASSWORD: 'Choose a stronger password (at least 6 characters).',
      USER_DISABLED: 'This account has been disabled.',
      OPERATION_NOT_ALLOWED: 'Email and password sign-in is not enabled in Firebase Authentication.',
    };
    throw new Error(messages[code] ?? code.replaceAll('_', ' ').toLowerCase());
  }
  const session = toSession(body);
  storeSession(session);
  return session;
}

function documentsUrl(session: FirebaseSession, suffix = '') {
  const { projectId } = requireFirebaseConfig();
  const base = FIRESTORE_EMULATOR_URL ? FIRESTORE_EMULATOR_URL.replace(/\/+$/, '') : 'https://firestore.googleapis.com';
  return `${base}/v1/projects/${projectId}/databases/(default)/documents/users/${encodeURIComponent(session.uid)}/projects${suffix}`;
}

async function firestoreFetch(session: FirebaseSession, url: string, init: RequestInit = {}) {
  const execute = async (forceRefresh: boolean) => {
    const token = await getFreshIdToken(session, forceRefresh);
    return fetchWithTimeout(url, {
      ...init,
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', ...init.headers },
    });
  };
  let response = await execute(false);
  if (response.status === 401) {
    response = await execute(true);
  }
  if (!response.ok) {
    const body = await response.json().catch(() => ({})) as { error?: { message?: string } };
    throw new Error(body.error?.message ?? `Cloud project request failed (${response.status}).`);
  }
  if (response.status === 204 || init.method === 'DELETE') return null;
  const text = await response.text();
  return text ? JSON.parse(text) as Record<string, unknown> : null;
}

export async function listCloudProjects(session: FirebaseSession): Promise<CloudProject[]> {
  type FirestoreDocument = {
    name: string;
    fields?: Record<string, { stringValue?: string; timestampValue?: string }>;
  };
  let pageToken: string | undefined;
  const documents: FirestoreDocument[] = [];
  let pageCount = 0;

  do {
    const params = new URLSearchParams({ pageSize: '1000' });
    if (pageToken) params.set('pageToken', pageToken);
    const result = await firestoreFetch(
      session,
      documentsUrl(session, '?' + params.toString()),
    ) as { documents?: FirestoreDocument[]; nextPageToken?: string } | null;
    documents.push(...(result?.documents ?? []));
    pageToken = result?.nextPageToken;
    pageCount += 1;
    if (pageToken && pageCount >= 100) {
      throw new Error('Your cloud library exceeds the current 100,000-project retrieval safety limit.');
    }
  } while (pageToken);

  const { ChatStateSchema } = await import('../lib/projectSchema');
  const parsedProjects = await Promise.all<CloudProject | null>(documents.map(async document => {
    try {
      const fields = document.fields ?? {};
      const parsed = ChatStateSchema.safeParse(JSON.parse(fields.payloadJson?.stringValue ?? ''));
      if (!parsed.success) return null;
      const id = document.name.split('/').pop();
      if (!id) return null;
      const updatedAt = fields.updatedAt?.timestampValue ?? new Date().toISOString();
      return {
        id,
        title: fields.title?.stringValue ?? 'Untitled conversation',
        state: parsed.data as ChatState,
        exportSettings: await parseStoredExportSettings(fields.exportSettingsJson?.stringValue),
        updatedAt,
        createdAt: fields.createdAt?.timestampValue ?? updatedAt,
        origin: 'user',
      } as CloudProject;
    } catch {
      return null;
    }
  }));
  return parsedProjects.filter((project): project is CloudProject => project !== null);
}

async function parseStoredExportSettings(raw?: string): Promise<ExportProjectSettings> {
  if (!raw) return DEFAULT_EXPORT_PROJECT_SETTINGS;
  try {
    const { exportProjectSettingsSchema } = await import('../lib/exportProjectSettings');
    return exportProjectSettingsSchema.parse(JSON.parse(raw));
  } catch {
    return DEFAULT_EXPORT_PROJECT_SETTINGS;
  }
}

export type CloudProjectSaveResult = {
  registryStatus: 'synced' | 'degraded';
  registryWarning?: string;
};

const saveQueues = new Map<string, Promise<CloudProjectSaveResult>>();

function collectAssetKeys(value: unknown, uid: string, keys: Set<string>): void {
  if (typeof value === 'string') {
    if (value.startsWith('users/' + uid + '/') && !value.includes('..')) keys.add(value);
    return;
  }
  if (Array.isArray(value)) {
    for (const item of value) collectAssetKeys(item, uid, keys);
    return;
  }
  if (value && typeof value === 'object') {
    for (const item of Object.values(value as Record<string, unknown>)) collectAssetKeys(item, uid, keys);
  }
}

async function reconcileCloudAssetReferences(
  session: FirebaseSession,
  projectId: string,
  objectKeys: string[],
  mode: 'prepare' | 'finalize',
): Promise<CloudProjectSaveResult> {
  const execute = async (forceRefresh: boolean) => {
    const token = await getFreshIdToken(session, forceRefresh);
    return fetch(apiUrl('/api/assets/reconcile'), {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
      body: JSON.stringify({ projectId, objectKeys, mode }),
    });
  };
  let response = await execute(false);
  if (response.status === 401) {
    response = await execute(true);
  }
  const body = await response.json().catch(() => ({})) as {
    message?: string;
    error?: string;
    skipped?: boolean;
    registryStatus?: 'synced' | 'degraded';
    registryWarning?: string;
  };
  if (!response.ok) {
    throw new Error(body.message ?? body.error ?? 'Cloud asset references could not be synchronized.');
  }
  const degraded = body.registryStatus === 'degraded' || Boolean(body.skipped);
  return {
    registryStatus: degraded ? 'degraded' : 'synced',
    registryWarning: body.registryWarning ?? (degraded
      ? 'Project saved, but server asset-registry synchronization is degraded.'
      : undefined),
  };
}

async function writeCloudProject(session: FirebaseSession, project: CloudProject): Promise<CloudProjectSaveResult> {
  // Validate every client-enforced Firestore rule before preparing asset references.
  // This keeps failed project writes from leaving unnecessary pending asset claims.
  if (!session.uid.trim() || !project.id.trim()) {
    throw new Error('Your sign-in session or project ID is invalid. Sign in again and retry.');
  }
  const payloadJson = JSON.stringify(project.state);
  if (new Blob([payloadJson]).size > MAX_DOCUMENT_BYTES) {
    throw new Error('This project is too large for Firestore. Upload media to cloud storage before saving it.');
  }
  const { exportProjectSettingsSchema } = await import('../lib/exportProjectSettings');
  const exportSettingsJson = JSON.stringify(exportProjectSettingsSchema.parse(project.exportSettings ?? DEFAULT_EXPORT_PROJECT_SETTINGS));
  if (new Blob([exportSettingsJson]).size > MAX_EXPORT_SETTINGS_BYTES) {
    throw new Error('Your export settings exceed the 25 KB cloud-save limit. Remove unusually large embedded settings and try again.');
  }
  const assetKeys = new Set<string>();
  collectAssetKeys(project.state, session.uid, assetKeys);
  collectAssetKeys(project.exportSettings, session.uid, assetKeys);
  const keys = [...assetKeys];
  let prepareResult: CloudProjectSaveResult = { registryStatus: 'synced' };
  if (keys.length > 0) {
    prepareResult = await reconcileCloudAssetReferences(session, project.id, keys, 'prepare');
  }
  const now = new Date().toISOString();
  const createdAt = project.createdAt && Number.isFinite(Date.parse(project.createdAt))
    ? project.createdAt
    : now;
  const fields = {
    ownerUid: { stringValue: session.uid },
    title: { stringValue: project.title.slice(0, 120) },
    schemaVersion: { integerValue: '1' },
    status: { stringValue: 'draft' },
    payloadJson: { stringValue: payloadJson },
    exportSettingsJson: { stringValue: exportSettingsJson },
    createdAt: { timestampValue: createdAt },
    updatedAt: { timestampValue: now },
    lastOpenedAt: { timestampValue: now },
  };
  const url = documentsUrl(session, '/' + encodeURIComponent(project.id));
  const body = JSON.stringify({ fields });
  try {
    await firestoreFetch(session, url, { method: 'PATCH', body });
  } catch (error) {
    if (!(error instanceof Error) || !/404|not[_ ]found/i.test(error.message)) throw error;
    await firestoreFetch(session, documentsUrl(session, '?documentId=' + encodeURIComponent(project.id)), { method: 'POST', body });
  }
  // Empty asset sets have nothing to reserve or finalize. Avoid a needless
  // registry round-trip: project readiness must not depend on a no-op request.
  // For non-empty sets, finalize only after Firestore accepted the document.
  const finalizeResult = keys.length > 0
    ? await reconcileCloudAssetReferences(session, project.id, keys, 'finalize')
    : { registryStatus: 'synced' as const };
  if (prepareResult.registryStatus === 'degraded' || finalizeResult.registryStatus === 'degraded') {
    return {
      registryStatus: 'degraded',
      registryWarning: finalizeResult.registryWarning ?? prepareResult.registryWarning,
    };
  }
  return { registryStatus: 'synced' };
}

export function saveCloudProject(session: FirebaseSession, project: CloudProject): Promise<CloudProjectSaveResult> {
  const queueKey = session.uid + ':' + project.id;
  const previous = saveQueues.get(queueKey) ?? Promise.resolve<CloudProjectSaveResult>({ registryStatus: 'synced' });
  const queued = previous.catch(() => ({ registryStatus: 'synced' as const })).then(() => writeCloudProject(session, project));
  saveQueues.set(queueKey, queued);
  return queued.finally(() => {
    if (saveQueues.get(queueKey) === queued) saveQueues.delete(queueKey);
  });
}

export async function deleteCloudProject(session: FirebaseSession, projectId: string): Promise<void> {
  try {
    await firestoreFetch(session, documentsUrl(session, `/${encodeURIComponent(projectId)}`), { method: 'DELETE' });
  } catch (error) {
    if (!(error instanceof Error) || !/404|not[_ ]found/i.test(error.message)) throw error;
  }
  // Finalize the now-unreferenced project claim only after successful deletion.
  // Best-effort so an unconfigured/unavailable server asset registry never blocks project deletion.
  try {
    await reconcileCloudAssetReferences(session, projectId, [], 'finalize');
  } catch {
    // Project document has already been deleted in Firestore.
  }
}
