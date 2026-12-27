# Remote Always-On Blender Worker Architecture

## Purpose
Running long multi-hour Blender 5.2.5 LTS production renders on a personal laptop or desktop creates an unacceptable operational failure mode: host sleep, battery drain, or manual power-off abruptly kills the worker container and stalls production.

This architecture decouples **The Last Broadcast** rendering from local desktop uptime while preserving the existing PostgreSQL + Cloudflare R2 control plane and zero Firestore dependency.

## Recommended Topology

```
Motion Studio Web / API (always-on)
        │
        ├── PostgreSQL (authoritative jobs, tasks, runs, frame checkpoints,
        │               frame partitions, worker heartbeats)
        │
        ├── Cloudflare R2 (pinned scene.blend Rev 10, per-frame verified PNGs,
        │                  shot manifests, final MP4s)
        │
        └── Remote Always-On Blender 5.2.5 LTS Worker Pool
              ├── Option A (Fastest): 1–2 Linux GPU workers (EGL/Vulkan/NVIDIA)
              │     • Verified hardware GPU via Blender OpenGL/EGL probe
              │     • Hardware Eevee rendering (~10x–40x faster than Mesa llvmpipe)
              │     • Single GPU worker can complete 4,320 frames well under 13h 20m
              └── Option B (Horizontal CPU): N remote Linux CPU workers (e.g. 4–8 vCPU each)
                    • Disjoint frame-range partitions via `production_frame_partitions`
                    • Linear horizontal scaling with zero duplicate-frame races
```

## Durability & Resilience Guarantees

1. **Zero Local Filesystem Dependency**: Every frame passes the durable barrier (`render -> PNG signature/IHDR/IEND validation -> R2 upload -> R2 HEAD size verify -> PostgreSQL frame checkpoint commit`) before counting toward completion. A brand-new worker with an empty disk hydrates verified frames from R2 and resumes at the first missing frame.
2. **Infrastructure vs Render Failure Separation**: Host reboots, container preemptions, `SIGTERM`/`SIGINT` drains, expired leases, and transient PostgreSQL/R2 outages increment `infra_interruption_count` (bounded by `max_infra_interruptions = 12` with exponential backoff) without consuming the 3-attempt genuine render failure budget.
3. **Graceful Drain**: On `SIGTERM`/`SIGINT`, `server/productionWorker.ts` stops claiming new work, marks its heartbeat `draining`, flushes any in-flight frame checkpoint, calls `releaseTaskForShutdown()` to return the lease immediately with preserved progress, and exits cleanly.
4. **Honest Health Checks**: `/healthz` evaluates real worker operational state (`evaluateWorkerHealth`) and returns HTTP `503` when stalled, degraded, draining, or offline—never a blind HTTP `200`.

## Deployment Checklist (Requires Explicit User Cost Approval Before Cloud Provisioning)

1. Provision an always-on Linux VM or container service (GPU-enabled preferred for Eevee; otherwise multi-vCPU pool) **only after explicit budget approval**.
2. Deploy `renderer/blender-worker.Dockerfile` with `restart: unless-stopped` (or `systemd` unit) and `stop_grace_period: 30s` so `SIGTERM` triggers clean lease release.
3. Configure environment variables pointing to the shared PostgreSQL and Cloudflare R2 endpoints:
   - `NODE_ENV=production`
   - `PRODUCTION_WORKER_ENABLED=true`
   - `PRODUCTION_COORDINATOR_BACKEND=postgres`
   - `PRODUCTION_CHECKPOINT_BACKEND=postgres`
   - `PRODUCTION_ARTIFACT_BACKEND=postgres`
   - `PRODUCTION_WORKER_ID=<unique-host-worker-id>`
   - `PRODUCTION_WORKER_SHUTDOWN_GRACE_MS=15000`
   - `DATABASE_URL=<shared-postgres-url>`
   - `R2_ACCOUNT_ID`, `R2_BUCKET_NAME`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`
4. Verify GPU execution (if using GPU hardware) via `npm run benchmark:last-broadcast -- --shot 01_CITY_DAWN --profiles production,balanced,accelerated --mode temporal-sequence` and confirm `gpuVerifiedByBlender: true` (never Mesa `llvmpipe`).
5. Monitor worker heartbeats, phase, lease expiry, memory, and R2/checkpoint health directly in Motion Studio's **Production Observability** panel.
