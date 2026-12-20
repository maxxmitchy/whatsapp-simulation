# Cloud Run Durable Export Architecture

## Storage & Multi-Instance Coordination

1. **Durable Metadata Store (`server/exportStore.ts`, `server/exportFirestoreStore.ts`)**:
   - In production (`NODE_ENV=production`) or when explicitly selected with `EXPORT_STORE_BACKEND=firestore`, export jobs, upload sessions, and persistent `"My Exports"` records are stored in **Firestore** (`users/{uid}/exportJobs`, `users/{uid}/exports`, `serverExportJobs`, `serverExportUploads`, `serverPersistentExports`). A hosted development preview may also expose `K_SERVICE`; that alone must not switch it to Firestore.
   - The Cloud Run runtime service account must have Firestore data access. Grant the least-privilege `roles/datastore.user` role to the service account attached to the application service. Find it with `gcloud run services describe SERVICE --region REGION --format='value(spec.template.spec.serviceAccountName)'`, then grant it with `gcloud projects add-iam-policy-binding PROJECT_ID --member="serviceAccount:SERVICE_ACCOUNT_EMAIL" --role=roles/datastore.user`.
   - Distributed job claiming uses Firestore `currentDocument.updateTime` compare-and-swap (CAS) leases (`workerId`, `leaseExpiresAt`). Only one Cloud Run instance can claim a job.
   - Crashed or restarted instances leave expired leases that any healthy instance automatically reclaims on startup or periodic poll (up to `maxRetries = 3`).
   - Cross-instance cancellation writes `cancelRequestedAt` to Firestore; the active worker checks cancellation during lease heartbeats and terminates its FFmpeg/Chromium child process cleanly.

2. **Durable Resumable Uploads (`server/exportUploads.ts`, `server/r2.ts`)**:
   - When Cloudflare R2 is configured, `POST /api/export-uploads` initiates an **S3-compatible R2 Multipart Upload** (`5 MiB` default chunk size).
   - `PATCH /api/export-uploads/:uploadId` (with `X-Upload-Offset`) can land on **any Cloud Run instance** — each chunk uploads directly to R2 via `UploadPart` and records its ETag in Firestore.
   - `POST /api/export-uploads/:uploadId/complete` completes the R2 multipart upload, validates the WebM EBML header via a 16-byte range read, and creates a durable export job pointing to `sourceObjectKey` in R2.

3. **Worker Execution & Cloud Run CPU Allocation (`server/cloudTasks.ts`, `POST /api/internal/export-jobs/process`)**:
   - **Option A (Recommended for request-based CPU throttling):** Configure a Cloud Tasks queue targeting `POST /api/internal/export-jobs/process` with OIDC auth:
     - `CLOUD_TASKS_QUEUE_PATH=projects/<project>/locations/<region>/queues/<queue>`
     - `EXPORT_WORKER_URL=https://<cloud-run-service>/api/internal/export-jobs/process`
     - `EXPORT_WORKER_INVOKER_EMAIL=<invoker-sa>@<project>.iam.gserviceaccount.com`
     - `EXPORT_WORKER_AUDIENCE=https://<cloud-run-service>/api/internal/export-jobs/process`
     Each job runs inside an active HTTP task request lifecycle (up to 30m dispatch deadline), preventing Cloud Run from throttling CPU between client polls.
   - **Option B (CPU always allocated):** Deploy Cloud Run with `--no-cpu-throttling` and `--min-instances=1`; the built-in durable worker loop (`startExportWorkerLoop()`) claims and recovers jobs automatically.
   - **Dedicated Chromium Renderer (`renderer/Dockerfile`, `renderer/server.ts`)**:
     - Configure `CHROMIUM_RENDERER_URL` and `CHROMIUM_RENDERER_TOKEN` to offload Three.js WebGL, video-clip, and full-fidelity Motion Studio rendering to the dedicated Chromium worker service (`POST /render-motion`).

4. **Shared Concurrency Limits (`server/ffmpegConcurrency.ts`)**:
   - `MAX_CONCURRENT_FFMPEG_JOBS` (default `1`) coordinates FFmpeg concurrency across synchronous `/api/exports/mp4` (WhatsApp, Gmail, Chrome) and background Motion Studio workers to prevent container OOM.


## Motion Studio scene-worker runtime caveat

The Cloud Tasks integration described above currently dispatches final export jobs only. Durable Motion Studio scene orchestration still uses `startProductionWorkerLoop()` in the application process. Do not assume the export Cloud Tasks queue also dispatches scene tasks. Until a dedicated scene-task dispatcher is added, keep CPU allocated outside requests and at least one instance warm for production scene jobs; a scale-to-zero/request-throttled web service is not a reliable scene worker. See [Motion Studio Production Readiness](MOTION_STUDIO_PRODUCTION_READINESS.md).
