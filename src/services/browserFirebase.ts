import { BrowserProjectSchema, type BrowserProject } from '../lib/browserProject';
import { getFreshIdToken, type FirebaseSession } from './firebaseRest';

const MAX_BROWSER_PROJECT_BYTES = 700_000;
const saveQueues = new Map<string, Promise<void>>();

function browserDocumentsUrl(session: FirebaseSession, suffix = ''): string {
  const runtimeConfig = typeof window !== 'undefined' ? window.__APP_CONFIG__ : undefined;
  const projectId = runtimeConfig?.firebaseProjectId || import.meta.env.VITE_FIREBASE_PROJECT_ID;
  const emulator = runtimeConfig?.firestoreEmulatorUrl || import.meta.env.VITE_FIRESTORE_EMULATOR_URL;
  if (!projectId) throw new Error('Firebase project ID is not configured.');
  const base = emulator ? emulator.replace(/\/+$/, '') : 'https://firestore.googleapis.com';
  return `${base}/v1/projects/${projectId}/databases/(default)/documents/users/${encodeURIComponent(session.uid)}/browserProjects${suffix}`;
}

async function browserFirestoreFetch(session: FirebaseSession, url: string, init: RequestInit = {}) {
  const execute = async (forceRefresh: boolean) => {
    const token = await getFreshIdToken(session, forceRefresh);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 15_000);
    try {
      return await fetch(url, {
        ...init,
        signal: init.signal ?? controller.signal,
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', ...init.headers },
      });
    } catch (error) {
      if (controller.signal.aborted) throw new Error('Browser project sync timed out.');
      throw error;
    } finally {
      clearTimeout(timer);
    }
  };
  let response = await execute(false);
  if (response.status === 401) response = await execute(true);
  if (!response.ok) {
    const body = await response.json().catch(() => ({})) as { error?: { message?: string } };
    throw new Error(body.error?.message ?? `Browser project sync failed (${response.status}).`);
  }
  if (response.status === 204 || init.method === 'DELETE') return null;
  const body = await response.text();
  return body ? JSON.parse(body) as Record<string, unknown> : null;
}

type FirestoreDocument = {
  name: string;
  fields?: Record<string, { stringValue?: string; timestampValue?: string; integerValue?: string }>;
};

export async function listCloudBrowserProjects(session: FirebaseSession): Promise<BrowserProject[]> {
  let pageToken: string | undefined;
  const documents: FirestoreDocument[] = [];
  let pageCount = 0;
  do {
    const params = new URLSearchParams({ pageSize: '1000' });
    if (pageToken) params.set('pageToken', pageToken);
    const result = await browserFirestoreFetch(session, browserDocumentsUrl(session, '?' + params.toString())) as { documents?: FirestoreDocument[]; nextPageToken?: string } | null;
    documents.push(...(result?.documents ?? []));
    pageToken = result?.nextPageToken;
    pageCount += 1;
    if (pageToken && pageCount >= 100) throw new Error('Your browser library exceeds the 100,000-project retrieval safety limit.');
  } while (pageToken);

  return documents.flatMap(document => {
    try {
      const fields = document.fields ?? {};
      const parsed = BrowserProjectSchema.safeParse(JSON.parse(fields.payloadJson?.stringValue ?? ''));
      if (!parsed.success) return [];
      const id = document.name.split('/').pop();
      if (!id || parsed.data.id !== id) return [];
      return [{ ...parsed.data, updatedAt: fields.updatedAt?.timestampValue ?? parsed.data.updatedAt }];
    } catch {
      return [];
    }
  }).sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt));
}

async function writeCloudBrowserProject(session: FirebaseSession, project: BrowserProject): Promise<void> {
  const parsed = BrowserProjectSchema.safeParse(project);
  if (!parsed.success) throw new Error('This browser project is invalid and cannot be synchronized.');
  const payloadJson = JSON.stringify(parsed.data);
  if (new Blob([payloadJson]).size > MAX_BROWSER_PROJECT_BYTES) {
    throw new Error('This browser project is too large for Firestore. Reduce embedded media or use cloud media storage.');
  }
  const now = new Date().toISOString();
  const body = JSON.stringify({ fields: {
    ownerUid: { stringValue: session.uid },
    title: { stringValue: parsed.data.title.slice(0, 120) },
    schemaVersion: { integerValue: '1' },
    projectType: { stringValue: 'browser' },
    payloadJson: { stringValue: payloadJson },
    updatedAt: { timestampValue: now },
  } });
  const documentUrl = browserDocumentsUrl(session, '/' + encodeURIComponent(parsed.data.id));
  try {
    await browserFirestoreFetch(session, documentUrl, { method: 'PATCH', body });
  } catch (error) {
    if (!(error instanceof Error) || !/404|not[_ ]found/i.test(error.message)) throw error;
    await browserFirestoreFetch(session, browserDocumentsUrl(session, '?documentId=' + encodeURIComponent(parsed.data.id)), { method: 'POST', body });
  }
}

export function saveCloudBrowserProject(session: FirebaseSession, project: BrowserProject): Promise<void> {
  const key = session.uid + ':' + project.id;
  const previous = saveQueues.get(key) ?? Promise.resolve();
  const queued = previous.catch(() => undefined).then(() => writeCloudBrowserProject(session, project));
  saveQueues.set(key, queued);
  return queued.finally(() => {
    if (saveQueues.get(key) === queued) saveQueues.delete(key);
  });
}

export async function deleteCloudBrowserProject(session: FirebaseSession, projectId: string): Promise<void> {
  try {
    await browserFirestoreFetch(session, browserDocumentsUrl(session, '/' + encodeURIComponent(projectId)), { method: 'DELETE' });
  } catch (error) {
    if (error instanceof Error && /404|not[_ ]found/i.test(error.message)) return;
    throw error;
  }
}
