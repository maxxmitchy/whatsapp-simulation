import { GoogleAuth } from 'google-auth-library';

const tasksAuth = new GoogleAuth({ scopes: ['https://www.googleapis.com/auth/cloud-platform'] });

/**
 * Optional Cloud Tasks push dispatch for Cloud Run deployments using request-based
 * CPU throttling. When CLOUD_TASKS_QUEUE_PATH and EXPORT_WORKER_URL are configured,
 * each created/retried export job enqueues a Cloud Task that POSTs to
 * `/api/internal/export-jobs/process` with an OIDC token so rendering runs inside
 * an active Cloud Run request lifecycle.
 */
export async function dispatchExportJobTask(jobId: string): Promise<{ dispatched: boolean; mode: 'cloud-tasks' | 'local-worker' }> {
  const queuePath = process.env.CLOUD_TASKS_QUEUE_PATH?.trim();
  const workerUrl = process.env.EXPORT_WORKER_URL?.trim();
  const serviceAccountEmail = process.env.EXPORT_WORKER_INVOKER_EMAIL?.trim();
  const audience = process.env.EXPORT_WORKER_AUDIENCE?.trim() || workerUrl;

  if (!queuePath || !workerUrl) {
    return { dispatched: false, mode: 'local-worker' };
  }

  const client = await tasksAuth.getClient();
  const accessToken = await client.getAccessToken();
  if (!accessToken.token) {
    throw new Error('CLOUD_TASKS_AUTH_UNAVAILABLE');
  }

  const endpoint = `https://cloudtasks.googleapis.com/v2/${queuePath.replace(/^\/+/, '')}/tasks`;
  const payload = Buffer.from(JSON.stringify({ jobId }), 'utf8').toString('base64');

  const httpRequest: Record<string, unknown> = {
    httpMethod: 'POST',
    url: workerUrl,
    headers: { 'Content-Type': 'application/json' },
    body: payload,
  };

  if (serviceAccountEmail) {
    httpRequest.oidcToken = {
      serviceAccountEmail,
      audience,
    };
  } else if (process.env.EXPORT_WORKER_TOKEN) {
    (httpRequest.headers as Record<string, string>)['Authorization'] = `Bearer ${process.env.EXPORT_WORKER_TOKEN}`;
  }

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken.token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      task: {
        httpRequest,
        dispatchDeadline: '1800s',
      },
    }),
    signal: AbortSignal.timeout(15_000),
  });

  if (!response.ok) {
    const detail = await response.text().catch(() => '');
    throw new Error(`CLOUD_TASKS_DISPATCH_FAILED (${response.status}): ${detail.slice(0, 300)}`);
  }

  return { dispatched: true, mode: 'cloud-tasks' };
}
