# Motion Studio Production Readiness — 20 December 2026

This document records the production-orchestration hardening performed against `main`. It supplements the Motion Studio visual-production roadmap; it does not replace the visual acceptance plan.

## 1. Durable orchestration

**Implementation:** production IR snapshots, scene checkpoints, scene QA, final-export leases and approval state are persisted through Firestore in deployed production. The in-memory checkpoint and CAS adapters remain available for deterministic tests/local development; production factories reject an in-memory backend.

**Verified in the Firestore emulator:**
- A job created by one orchestrator is readable by newly constructed coordinator/checkpoint-store instances.
- A process crash after claiming a scene leaves an expiring lease that a new worker can reclaim.
- The previous worker cannot publish after lease ownership changes.
- Worker failures remain retryable while attempts remain.
- Per-attempt history survives fresh adapter instances.
- A fresh process can read the run audit history and scene checkpoints.

## 2. Concurrency and exactly-once publication

- Firestore CAS transactions protect parent jobs, scene tasks and checkpoint mutations.
- Competing workers cannot both win the same scene lease.
- A stale worker cannot complete a task after its lease has been reclaimed.
- Competing finalizers use a durable final-export lease; the emulator test asserts exactly one final-export submission.
- Scene artifacts are reconciled in scene order and checked against checkpoint hashes before final export.

## 3. Operational observability

The authenticated job-status API now exposes:
- Parent status and current pipeline stage.
- Per-scene status, attempt count and bounded attempt history.
- Worker lease expiry, failed attempts and the latest failure reason.
- A bounded recent checkpoint/audit timeline.
- Credential-redacted failure text; bearer tokens, provider keys and signed object URL credentials are removed before persistence and again at the API boundary.
- Final-export status and approval state.

`GET /api/creative/production/jobs` lists only the authenticated user's jobs. Motion Studio has a Production panel for starting a durable run, refreshing/recovering recent runs, inspecting scene attempts and errors, cancelling work, and approving a QA-passed final artifact.

## 4. Production acceptance

The latest successful baseline CI run (`50639305186`, commit `1b69ff7`) generated the export-parity, realism and browser diagnostic artifacts. Manual inspection of those artifacts confirmed coherent product and glomerulus scene compositions and the reported parity metrics (landscape SSIM about 0.958; portrait about 0.967).

The evidence review also identified two weaknesses in the previous golden fixture:
- The headphone turntable intentionally faded from zero opacity, making its first sampled frame empty while parity still passed.
- The parity fixtures did not contain audio, so WebM audio synchronization was not being tested.

The headphone golden fixture now shows the product on frame zero and carries a loopable PCM audio bed. The parity test now requires an Opus/Vorbis WebM audio stream and AAC MP4 audio stream with aligned start and duration. The targeted sandbox browser run produced a 7.22 s VP9/Opus WebM with audio beginning at -7 ms (Opus pre-roll), and the frame-zero visibility assertion passed. The sandbox API process reset while polling the final server-MP4 job, so the local end-to-end three-way comparison is not marked passed. The independent server-renderer test did pass H.264/AAC output. This strengthened full browser/WebM/server-MP4 parity gate must pass in the next CI run before revised visual/audio acceptance is considered green.

## 5. Release readiness and deployment boundary

### Verified in code/emulator
- Production submission, status, list, cancel and approval routes require Firebase authentication.
- Job lookup and history are owner-scoped; cross-user lookups return not found.
- Production coordinator and checkpoint factories select Firestore in `NODE_ENV=production` and fail closed if durable storage cannot be selected.
- Production IR and rendered scene artifacts require R2 persistence.
- `serverProductionJobs` and `serverProductionTasks` are server-only collections. The Firestore rules' catch-all denies browser reads/writes; no rules or index changes were made.
- The runtime service account needs Firestore data access (`roles/datastore.user`) and server-side R2 credentials. Browser clients do not receive these credentials.

### Still an external deployment gate
The production scene worker currently runs as an in-process polling loop (`startProductionWorkerLoop`). The existing Cloud Tasks integration in `server/cloudTasks.ts` dispatches **final export jobs only**; it does not dispatch scene-production tasks. Therefore a Cloud Run service configured with request-based CPU throttling and `--min 0`, or a sleeping Render free web service, cannot guarantee continuous scene processing after the submitting request ends.

Until a dedicated Cloud Tasks scene-worker dispatcher is implemented, deploy the scene worker only on an always-on runtime with CPU allocated outside requests. For Cloud Run this means `--no-cpu-throttling` and at least one minimum instance. This has a real ongoing cost; do not change the hosting plan or provision paid infrastructure without reviewing the budget first. The current Render free web service is suitable for preview, not a guarantee of durable long-running production execution.

### Required production configuration
- `NODE_ENV=production`
- `FIREBASE_PROJECT_ID` and Application Default Credentials for a runtime service account with `roles/datastore.user`
- `EXPORT_STORE_BACKEND=firestore` (production auto-selects Firestore; explicit setting is recommended)
- `PRODUCTION_CHECKPOINT_BACKEND=firestore` (production auto-selects Firestore; explicit setting is recommended)
- `R2_ACCOUNT_ID`, `R2_BUCKET_NAME`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_S3_ENDPOINT`
- `PRODUCTION_WORKER_POLL_MS=3000`
- `PRODUCTION_SCENE_WORKER_CONCURRENCY=2` (increase only after memory/FFmpeg load testing)
- No `FIRESTORE_EMULATOR_HOST` or `FIREBASE_AUTH_EMULATOR_HOST` in deployed environments.

## Verification record

- `npm run typecheck`: passed after the orchestration, API and UI changes.
- `npm run build`: passed after the final Motion Studio panel, API-redaction and test-runner edits; the oversized glomerulus remains correctly pending.
- Focused orchestration/concurrency tests: passed.
- Firestore emulator integration tests: 3/3 passed, including process replacement, lease recovery, retry history, finalizer race and owner isolation.
- Server MP4 renderer/audio test: passed.
- Strengthened browser WebM/audio parity: WebM audio and frame-zero checks observed locally; full three-way parity pending the next browser-enabled CI run.
- Full repository `npm test`: 533 passed, 0 failed, 7 skipped. The additional redaction test also passed separately (1/1) and is now included in the standard test script.
- Live production Firebase/R2/Cloud Run deployment: not performed; remains an external release gate.
