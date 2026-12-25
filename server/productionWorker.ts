import 'dotenv/config';
import { createServer } from 'node:http';
import { DistributedProductionCoordinator } from './scalability/distributedJobCoordinator';
import { createProductionOrchestrator, startProductionWorkerLoop } from './autonomous/productionOrchestrator';
import { isPostgresDatabaseConfigured, resolveProductionBackends } from './productionReadiness';

if (process.env.NODE_ENV !== 'production') throw new Error('PRODUCTION_WORKER_REQUIRES_NODE_ENV_PRODUCTION');
if (process.env.PRODUCTION_WORKER_ENABLED !== 'true') throw new Error('PRODUCTION_WORKER_MUST_BE_EXPLICITLY_ENABLED');

// Fail closed at worker boot on any invalid or split-brain persistence configuration.
const resolvedBackends = resolveProductionBackends();
if (resolvedBackends.coordinator === 'postgres' && !isPostgresDatabaseConfigured()) {
  throw new Error('POSTGRES_DATABASE_URL_REQUIRED');
}

const healthServer = createServer((request, response) => {
  if (request.method === 'GET' && request.url === '/healthz') {
    response.writeHead(200, {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
    });
    response.end(JSON.stringify({
      status: 'ok',
      service: 'motion-studio-production-worker',
      renderer: 'blender',
      backends: resolvedBackends,
    }));
    return;
  }
  response.writeHead(404, { 'cache-control': 'no-store' });
  response.end();
});
const port = Number(process.env.PORT ?? 8080);
healthServer.listen(port, '0.0.0.0', () => {
  console.log('Motion Studio Blender worker health endpoint listening.', { port, backends: resolvedBackends });
});

const coordinator = new DistributedProductionCoordinator();
const orchestrator = createProductionOrchestrator(coordinator);
const loop = startProductionWorkerLoop(orchestrator, {
  concurrency: Number(process.env.PRODUCTION_SCENE_WORKER_CONCURRENCY ?? 1),
  intervalMs: Number(process.env.PRODUCTION_WORKER_POLL_MS ?? 3000),
  workerId: process.env.PRODUCTION_WORKER_ID ?? 'last-broadcast-blender-worker',
});
console.log('Durable Motion Studio production worker started.', {
  concurrency: Number(process.env.PRODUCTION_SCENE_WORKER_CONCURRENCY ?? 1),
  blenderBinary: process.env.BLENDER_BINARY ?? 'blender',
  backends: resolvedBackends,
});

let shuttingDown = false;
const shutdown = () => {
  if (shuttingDown) return;
  shuttingDown = true;
  loop.stop();
  console.log('Motion Studio Blender worker shutting down; unfinished leases will recover after expiry.');
  const forceExit = setTimeout(() => process.exit(1), 8_000);
  forceExit.unref?.();
  healthServer.close(() => {
    clearTimeout(forceExit);
    process.exit(0);
  });
};
process.once('SIGTERM', shutdown);
process.once('SIGINT', shutdown);
