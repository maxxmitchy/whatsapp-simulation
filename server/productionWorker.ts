import { DistributedProductionCoordinator } from './scalability/distributedJobCoordinator';
import { createProductionOrchestrator, startProductionWorkerLoop } from './autonomous/productionOrchestrator';

if (process.env.NODE_ENV !== 'production') throw new Error('PRODUCTION_WORKER_REQUIRES_NODE_ENV_PRODUCTION');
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
});
const shutdown = () => { loop.stop(); process.exit(0); };
process.once('SIGTERM', shutdown);
process.once('SIGINT', shutdown);