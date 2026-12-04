# Engineering Roadmap — WhatsApp Conversation Studio

**Product choice:** Universal Conversation Studio  
**Delivery:** Web-first SaaS  
**Execution:** Direct commits to `main`; no PR workflow for this programme.

## Operating rules

1. Inspect current state before every change.
2. Keep each commit focused and reversible.
3. Run the narrowest relevant checks after each increment, then the full suite at milestone boundaries.
4. Never claim a check passed unless it was actually run and its output inspected.
5. Update this roadmap and the audit when evidence changes.
6. Preserve existing user work and provide schema migrations for document changes.
7. Do not ship secrets or provider calls in browser code.
8. Do not introduce paid infrastructure before a costed use case and acceptance criteria exist.

## Sequence

| # | Workstream | Why | Exit gate |
|---:|---|---|---|
| 0 | Baseline and reproducible environment | Establish real starting state | Clean install, typecheck/build results recorded; local preview launches |
| 1 | Security boundary | Protect Gemini credentials and quota | No provider secret in client bundle; authenticated/rate-limited server proxy tests |
| 2 | Domain/document model | Enable reliable growth without breaking projects | Versioned Zod schema, participant IDs, migrations and import validation |
| 3 | Workspace UX | Rebuild the approved HTML preview faithfully in React | Dashboard, editor, typography, spacing, colours, component hierarchy and responsive behaviour match the approved reference; desktop/mobile journeys pass |
| 4 | Playback/timeline engine | Make preview deterministic | One timeline model drives preview; playback lifecycle tests pass |
| 5 | Asset lifecycle | Make rich media safe and dependable | Upload validation, object storage contract, cleanup and CORS/error states |
| 6 | Rendering/export | Deliver publishable assets | Correct PNG/WebM semantics; cross-browser export matrix passes |
| 7 | AI creative suite | Accelerate content creation safely | Server-side provider adapters, validated output, quota and recovery tests |
| 8 | Projects and accounts | Turn prototype into SaaS | Auth, autosave, project CRUD, ownership and version history pass |
| 9 | Billing and usage | Monetise sustainably | Entitlements, usage accounting, subscription lifecycle and webhook tests |
| 10 | Launch readiness | Protect trust and reliability | Accessibility, security, performance, legal/asset and operational gates pass |

## Approved visual direction and infrastructure decisions

- [x] Approved the generated Conversation Studio HTML preview as the visual source of truth.
- [x] Confirmed Firebase for Authentication and Firestore.
- [x] Confirmed Cloudflare R2 Standard for binary media storage.
- [x] Selected Google Cloud Run as the candidate private API runtime, subject to billing-aware deployment controls.
- [x] Documented trust boundaries, free-tier caveats, data shape and rollout in `docs/INFRASTRUCTURE_ARCHITECTURE.md`.
- [x] Ported the first responsive workspace/editor implementation into React on `main`.
- [ ] Verify the React implementation with CI and browser testing.
- [x] Connect Firebase Authentication and Firestore project sync.
- [x] Add the authenticated Gemini generation API.
- [ ] Implement Cloudflare R2 signed media uploads and lifecycle controls.

## First implementation increment — baseline verification

- [ ] Obtain a reproducible local checkout of `main`.
- [ ] Record Node and package-manager versions.
- [ ] Install dependencies from the committed lockfile.
- [ ] Run `npm run lint`.
- [ ] Run `npm run build`.
- [ ] Inspect the built assets for `GEMINI_API_KEY` or other credentials.
- [ ] Run the app in a browser and capture current desktop/mobile behaviour.
- [ ] Exercise manual message creation, import/export, AI generation (only with a safe server-side key arrangement), playback, voice recording and video export.
- [ ] Record exact results and blockers in `docs/TECHNICAL_AUDIT.md`.

**Important:** These commands and browser checks have not been executed by the GitHub source-inspection tools. Do not mark them complete until run in a real checkout.

## Quality gates to add

- `typecheck`: TypeScript compiler.
- `lint`: ESLint with TypeScript/React rules.
- `format:check`: Prettier.
- `test`: Vitest unit and integration tests.
- `test:e2e`: Playwright critical journeys.
- `build`: Vite production build.
- `security`: dependency audit and secret scanning.
- GitHub Actions workflow on every push to `main`, with required checks and uploaded diagnostics.

## MVP critical journeys

1. Blank project → participants → messages → preview → PNG export.
2. Template → edit → reorder → preview → WebM export.
3. Import valid project → edit → export; reject malformed/oversized import safely.
4. Upload image/audio/video → validate → preview → export.
5. AI prompt → server generation → schema validation → editable draft → save.
6. Playback pause/resume/restart while messages are being edited.
7. Refresh after autosave → reopen exact project state.
8. Mobile create/edit/preview/export handoff.

## Definition of done for each increment

- Acceptance criteria written before implementation.
- Code and schema changes reviewed against existing projects.
- Tests added for changed behaviour and failure paths.
- Typecheck, lint and build pass.
- Relevant Playwright flow passes.
- No new secret exposure, console error or broken responsive state.
- Documentation and this roadmap updated.
- Commit lands directly on `main` with a meaningful message.

## Current status

- [x] Product identity confirmed: universal creative studio.
- [x] Initial delivery target confirmed: web.
- [x] Product blueprint, technical audit and infrastructure architecture documented.
- [x] Approved studio visual direction implemented as the active React workspace/editor.
- [x] WhatsApp, Instagram DM and iMessage preview skins selectable in the editor.
- [x] Local project persistence, message editing/reordering, JSON import/export and PNG capture implemented.
- [x] Project import validation, schema boundary tests and R2 URL-signing tests added.
- [x] Vite no longer injects Gemini secrets; legacy direct browser provider calls removed.
- [x] Firebase email/password Authentication and Firestore REST project sync implemented.
- [x] Owner-scoped Firestore rules and local emulator configuration added.
- [x] Authenticated Gemini conversation-generation API and client integration implemented.
- [x] Private R2 image upload/download signing, metadata checks and file-signature validation implemented.
- [ ] Configure actual Firebase and R2 projects, secrets, Firestore rules deployment and R2 CORS.
- [ ] Verify npm install, typecheck, schema tests and production build in a real runner.
- [ ] Run browser/mobile, Auth/Firestore emulator, R2 upload, refresh persistence and PNG export tests.
- [ ] Complete R2 asset registry, storage quotas, deletion and lifecycle cleanup.
- [x] Add initial browser-side WebM capture alongside PNG export.
- [ ] Unify preview and export under one deterministic timeline; cross-browser harden WebM.
- [ ] Implement true animated GIF export.
- [ ] Complete accessibility, security, performance and launch-readiness gates.

**Verification caveat:** GitHub Actions jobs are currently failing before runner allocation (runner ID 0 and no executed steps). No application build or test result is marked as passing until a runner or local checkout executes the commands.


## Progress update — 2026-12-03 (runner recovery and timeline hardening)

- [x] GitHub Actions hosted runner allocation recovered; runners are now being assigned normally.
- [x] TypeScript, schema tests and production build passed on commit `f4832bb1c846ac0780e30a3b44b79842bef2b3b1` (run #124).
- [x] TypeScript, schema tests and production build passed again after selectable template creation on commit `32c5004a93f13027317c47dc12de172d0b23df15` (run #125).
- [x] Corrected an AWS Signature V4 canonical-request newline defect in the R2 object metadata verification request.
- [x] Added a regression test that independently calculates and checks the R2 HEAD request signature.
- [x] Added a pure deterministic conversation timeline module. Preview playback and WebM frame pacing now consume the same generated timeline entries.
- [x] Added timeline unit tests for clamping, speed multipliers, sequential offsets and empty conversations.
- [x] Template creation now offers the existing Casual Catchup and Work Discussion starters and gives each new project fresh message IDs.
- [x] Added CI concurrency cancellation so rapid successive commits do not leave redundant main-branch validation runs running simultaneously.
- [ ] Run the full CI suite against the latest timeline/concurrency commits and record the exact green SHA.
- [x] Triage and remediate all 24 npm dependency advisories; final `npm audit` reported zero vulnerabilities after compatible package updates and targeted overrides.
- [ ] Browser-test template creation, message edits during playback, preview restart/pause, PNG export and WebM export.
- [ ] Verify the R2 upload-confirmation path against an actual private bucket after configuring credentials and CORS.

**Current verification boundary:** run #124 and run #125 completed all configured checks successfully. The newer deterministic-timeline and CI-concurrency commits were pushed afterward; their own final CI result is still pending. Passing CI does not certify browser playback, media capture, Firebase, R2 or deployment.


## Progress update — 2026-12-03 (dependency security closure)

- [x] Reconciled the package manifest and lockfile after updating the TypeScript runner and Express query-parser resolution.
- [x] Updated vulnerable transitive packages, including esbuild, qs, Vite, Zod, uuid, ws, proxy-addr, protobufjs, body-parser and related transitive dependencies.
- [x] Added a scoped Express → qs override to resolve the remaining vulnerable Express query-parser range without moving to a new Express major.
- [x] Dependency remediation workflow completed TypeScript validation, all Node tests, production build and a full `npm audit`.
- [x] Final dependency audit result: **0 vulnerabilities**.
- [x] The normal CI workflow now enforces a clean `npm audit` result instead of only reporting advisories.
- [x] Updated GitHub Actions checkout/setup-node actions to current supported major versions.
- [ ] Run the normal CI workflow against the final dependency-lock commit and the updated action versions; record the exact green SHA.
- [ ] Add browser automation for the key project, editor, playback and export journeys.


## Progress update — 2026-12-03 (browser, media export and performance verification)

- [x] Recovered hosted GitHub Actions runner allocation and made the normal CI workflow a reliable blocking gate.
- [x] Full `npm audit` reports **0 vulnerabilities**; the audit is enforced on every main-branch CI run.
- [x] Run #198 passed TypeScript validation, all **26 Node tests**, the production build and **four Chromium/Playwright journeys** at commit `0bff353b803d640ad4420e21d5eb94eba9b606c2`.
- [x] Browser journeys verify blank-project creation, message editing, reload persistence, template creation, playback controls, mobile asset-library navigation, square WebM export dimensions and the presence of a voice-note audio track in WebM output.
- [x] Added standard 9:16 (1080 × 1920), 1:1 (1080 × 1080) and 16:9 (1920 × 1080) export canvases. PNG and WebM keep the complete phone preview visible without cropping or distortion.
- [x] Voice-note audio is scheduled against the deterministic message timeline and mixed into the WebM media stream. Chromium integration uses a generated WAV fixture; the real R2 signed-download path still needs an integration test.
- [x] Moved `html2canvas` behind dynamic imports. The main JavaScript bundle decreased from 554.90 KB to 353.16 KB; the 202.38 KB renderer is now a separate on-demand chunk.
- [x] Moved the Inter font link into the HTML document head, removing the nested CSS `@import` warning.
- [x] Separated browser-local project data from per-account cached data, added safe duplicate/timestamp reconciliation, and paginated Firestore project-list reads.
- [ ] Verify Firebase Authentication and Firestore rules against the real project and emulator.
- [ ] Verify image and voice-note uploads/downloads against a configured private R2 bucket and production CORS policy.
- [ ] Test WebM voice-note audio with real R2 assets and across Firefox/WebKit; test PNG fidelity on real devices.
- [ ] Complete broader document/message types beyond PDF, TTS and account recovery.
- [x] Complete true animated GIF export, owner-scoped R2 asset registry, quotas, reference-aware deletion and abandoned-upload lifecycle cleanup.
- [x] Implement the first prepaid billing release: TransactPay hosted checkout, server-side payment verification, Firestore entitlements, idempotent credit ledger, AI credit charging/refunds and account billing UI.
- [ ] Configure merchant Test/Live credentials, approved plan prices/credit grants, webhook URL and run a real TransactPay sandbox round trip.
- [ ] Decide and implement automatic recurring renewals, invoices and cancellation only after the merchant/product requirements are confirmed.
- [ ] Provision and verify production Firebase, private R2, Gemini and Cloud Run resources.


## Progress update — 2026-12-03 (PDF attachments)

- [x] Added private PDF attachments to the existing R2 media pipeline (up to 25 MB).
- [x] Added PDF magic-signature validation, server MIME/extension mapping and client upload validation.
- [x] Added attachment metadata to the shared message schema with size bounds and safe URL scheme validation.
- [x] Added PDF attachment rendering in conversation bubbles and the asset library.
- [x] Added regression coverage for valid/invalid PDF signatures, metadata limits and unsafe URL schemes.
- [x] Added a Chromium journey that seeds a PDF attachment and verifies both the chat link and asset-library entry.
- [x] Run #207 passed at `0ab090fe9cd24c7fc8bf490a8b1a7f2650d6b077`: zero npm vulnerabilities, TypeScript validation, **29 Node tests**, production build and **five Chromium journeys**.
- [ ] Verify PDF upload and signed download against a real private R2 bucket and deployed CORS configuration.
- [ ] Extend attachments to additional document types only with explicit MIME/signature validation and safe preview handling.


## Progress update — 2026-12-03 (media library reuse)

- [x] Added media-type filters for all assets, images, voice notes and PDFs.
- [x] Added media search across project names and asset descriptions.
- [x] Added an explicit attachment-target summary showing the active project and selected message before reuse.
- [x] Added "Attach to selected message" actions for image, voice-note and PDF assets.
- [x] Enforced owner checks before reusing private R2 object keys; assets from another account cannot be attached through the current session.
- [x] Added a Chromium journey that filters PDFs, confirms the selected target, reuses the asset and verifies it appears on the target message.
- [x] Run #214 passed at `f022d2121bdde91e9e6a7a8ff2ef26ff13bec857`: zero npm vulnerabilities, 29 Node tests, production build and **six Chromium journeys**.
- [ ] Verify cross-project reuse with actual owner-scoped R2 objects and account switching against live Firebase/R2.
- [ ] Add explicit asset deletion only after a reference-aware registry prevents deleting objects still used by other messages/projects.


## Progress update — 2026-12-03 (Firebase emulator integration)

- [x] Added a CI integration stage that starts Firebase Auth and Firestore emulators using the repository's `firebase.json` and `firestore.rules`.
- [x] Playwright conditionally starts the Express API server alongside Vite when emulator mode is enabled.
- [x] Added an end-to-end test that creates an Auth emulator account, saves a renamed project to the Firestore emulator, verifies the API accepts the emulator-issued ID token, clears local/account project caches, reloads and restores the project from Firestore.
- [x] The R2 API assertion intentionally expects `R2_NOT_CONFIGURED` after authentication, proving auth without pretending a real R2 bucket exists.
- [x] Cloud status now displays `Connecting…` until the remote project library has loaded; it no longer claims cloud sync before the initial fetch/save completes.
- [x] Run #218 passed at `814524a316013dfdea38c65c2bf1d58ffac377bb`: zero npm vulnerabilities, 29 Node tests, production build and **seven Chromium journeys**, including the Auth/Firestore emulator round trip.
- [ ] Verify against a real Firebase project and production Firestore rules/deployment.
- [ ] Verify R2 signed uploads/downloads and production CORS with real credentials.
- [ ] Verify Gemini provider requests and Cloud Run deployment.


## Progress update — 2026-12-03 (account isolation regression)

- [x] Extended the Firebase emulator journey to verify that account-only cloud projects disappear from the visible workspace after sign-out, while the browser-local workspace remains available.
- [x] Verified the user can sign back into the account later and restore its Firestore projects; sign-out does not merge or expose those account projects in the local workspace.
- [x] Run #220 passed at `0794e7a03d4c83c14ca38a66e853f4768a892d3c`: zero npm vulnerabilities, 29 Node tests, production build and seven Chromium journeys, including Firebase Auth/Firestore persistence, cache clearing, remote restore and sign-out isolation.


## Progress update — 2026-12-03 (animated GIF export)

- [x] Added a dynamically loaded GIF encoder so the GIF library does not increase the initial application bundle.
- [x] GIF output uses the selected 9:16, 1:1 or 16:9 canvas at a size suited to GIF delivery (360 × 640, 360 × 360 or 640 × 360).
- [x] Encodes one frame per conversation message with the deterministic timeline delay and a shared palette.
- [x] GIF exports are explicitly silent; WebM remains the format that includes voice-note audio.
- [x] Added a 60-message export limit and progress feedback to protect browser memory and responsiveness.
- [x] Added Node tests for GIF signature/trailer, multiple frames, invalid dimensions and finalization safety.
- [x] Dependency remediation run #12 reconciled the `gifenc@1.0.3` lockfile, passed TypeScript, all Node tests, production build and a zero-vulnerability audit.
- [ ] Complete the normal main-branch CI run including the new Chromium GIF export journey and verify the downloaded animation dimensions.
- [x] Reduced GIF encoding workload to a 64-color RGB444 palette and one-third PNG/WebM output dimensions.
- [x] Corrected ESM/CJS interop so the encoder factory is resolved from the module's named export when available, rather than destructuring it from a default function.
- [ ] Re-run the full browser suite and verify GIF generation completes within the test budget.
- [x] Dependency-remediation run #12 reconciled `package.json` and `package-lock.json`; `npm ci`, TypeScript, Node tests, production build and zero-vulnerability audit passed.
- [ ] Confirm the full CI/browser suite on the post-remediation main commit before marking animated GIF complete.

## Progress update — 2026-12-03 (full GIF browser verification)

- [x] Normal `main` CI completed on `d577ce3edf44cbb57db6d9fe5387fdba47fed099` (run #235).
- [x] GitHub Actions run #235 passed dependency audit enforcement, TypeScript validation, project schema tests, production build and the Firebase-emulator-backed Chromium/Playwright suite.
- [x] The browser suite completed after the GIF encoder ESM/CJS interop correction and reduced frame/palette workload; the GIF export workstream is now verified by CI rather than remaining pending.
- [x] Updated CI concurrency to isolate runs by commit SHA and allow each main commit's verification to finish without cancelling an earlier commit.
- [ ] Next: complete the R2 asset lifecycle design and implementation (owner-scoped asset registry, reference-aware deletion, quota accounting and lifecycle cleanup) before enabling destructive object deletion.
- [ ] Configure and verify a real private R2 bucket, production CORS, signed upload/download and Firebase production rules; emulator coverage is not a substitute for provider integration.
- [ ] Continue launch-readiness work: durable shared usage limits, accessibility, performance, recovery and Cloud Run deployment verification.


## Progress update — 2026-12-04 (responsive acceptance and R2 lifecycle implementation)

- [x] Completed the responsive audit across the dashboard, editor, phone preview, export controls, media library, modal surfaces and mobile navigation.
- [x] Added automated viewport coverage at 320×568, 360×740, 390×844, 768×900 and 1024×768, including horizontal-overflow assertions and mobile navigation dismissal.
- [x] Corrected the backdrop test to tap the exposed area outside the sidebar rather than the sidebar-covered centre of the overlay.
- [x] Run #243 passed the responsive browser journey, Firebase emulator-backed journeys, typecheck, project tests, dependency audit and production build.
- [x] Added a Firestore-backed owner-scoped asset registry with pending/ready lifecycle states and server-managed writes.
- [x] Added transactional storage quota reservations; default allowance is 250 MiB per account and counts both pending reservations and confirmed assets.
- [x] Upload confirmation now requires a matching reservation and validates object metadata and file signature before marking an asset ready.
- [x] Added project-to-asset reference reconciliation before cloud project saves, and reference cleanup after project deletion.
- [x] Added reference-aware deletion, signed R2 DELETE requests, 404-safe retry semantics, asset listing and registry-gated download signing.
- [x] Added lazy cleanup of pending uploads older than 24 hours on the owner's next upload attempt.
- [x] Restricted direct browser writes to the Firestore asset registry; Cloud Run must use a service identity with `roles/datastore.user`.
- [x] Added unit coverage for Firestore quota reservation and signed R2 deletion.
- [x] Run #348 passed the quota-sentinel tests, reference-claim registry tests, abandoned-reservation cleanup tests, typecheck, production build, bundle budget and browser credential scan; Docker and Firebase browser verification continued in the same run at last check.
- [ ] Configure a real private R2 bucket, production Firestore service identity/IAM and exact CORS origins; run real upload, confirmation, download, cross-project reuse, referenced-delete rejection and unreferenced-delete retry tests.
- [ ] Verify the legacy-media compatibility path and plan removal after old projects have been migrated or retired.
- [x] Add a Cloud Scheduler OIDC-protected global cleanup endpoint; deployment still needs a dedicated Scheduler identity and daily job.
- [ ] Complete live Firebase production rules and Auth verification.
- [ ] Verify Gemini provider configuration and failure/quota behaviour with a real server-side key.
- [ ] Deploy Cloud Run with scale-to-zero, request/concurrency limits, budget alerts, secrets and service identity.
- [ ] Complete accessibility, performance, security and launch-readiness checks.


## Six-milestone programme — verification update (2026-12-04)

| # | Milestone | Implementation status | Remaining external gate |
|---:|---|---|---|
| 1 | Responsive/mobile experience | **Complete** — viewport and mobile-navigation browser coverage passed in run #243 | Physical-device spot checks |
| 2 | R2 asset lifecycle | **Code and emulator gates complete** — transactional quota reservation, owner registry, reference reconciliation, confirmation checks, signed deletion and retry handling | Run opt-in R2 integration test against the provisioned private bucket; verify browser CORS and scheduled cleanup |
| 3 | Firebase identity and persistence | **Emulator security gates complete** — authenticated project round-trip, cross-user read denial, client asset-registry write denial, server registry access | Configure and verify the actual production Firebase project and deployed rules |
| 4 | Gemini generation | **API boundary complete** — authenticated generation route, forged/anonymous-token rejection, missing-key handling and schema validation | Set a server-side key and run the opt-in provider smoke test against the configured model |
| 5 | Cloud Run | **Container and deployment path prepared** — non-root image, successful container health check and documented bounded deployment command | Provision GCP service identity/IAM, secrets, budgets and deploy the service |
| 6 | Accessibility and performance | **Implementation and CI gates added** — labelled controls, named dialogs, focus trap/restoration, Escape handling, reduced motion, initial asset budgets and client-bundle secret scan | Complete the final accessibility/performance review on the deployed production origin |

### Verified evidence

- [x] Run #243 passed the five-viewport responsive journey and mobile navigation dismissal.
- [x] Run #267 passed Firestore cross-account read denial and browser-side asset-registry write denial.
- [x] Run #268 passed authenticated/anonymous/forged Gemini API boundary checks and the missing-provider response.
- [x] Run #264 passed the authenticated asset-registry API read through the Firestore emulator.
- [x] Run #291 passed typecheck, dependency audit, unit/schema tests, production build, initial asset budget, browser credential scan, Docker build, non-root container health check and Firebase emulator-backed browser journeys. Its browser journey exercises a transactional asset reservation and verifies quota rejection.
- [x] Added opt-in private R2 and Gemini provider integration tests. They are intentionally skipped unless explicit credentials and opt-in flags are supplied; no fake provider credentials are treated as a live integration test.
- [ ] Confirm the latest main-head CI run after the newest model, integration-test and accessibility refinements.
- [ ] Execute the R2 and Gemini provider smoke tests with restricted test credentials.
- [ ] Complete production Firebase and Cloud Run provisioning/deployment, then run the live end-to-end checks.

**Important boundary:** code and emulator verification do not prove that production Firebase, R2, Gemini or Cloud Run resources have been provisioned. The final four external gates require the actual project, bucket, secret and billing configuration. Do not mark the six-milestone programme fully complete until those gates are evidenced.


### Quota and lifecycle serialization hardening

- [x] Added per-owner quota and lifecycle sentinels that are read and revised within the same Firestore transaction as each new upload reservation. This prevents concurrent quota reservations from approving stale asset totals.
- [x] Asset reference claims are stored separately from the project payload and merged conservatively, so a failed save or a concurrent save cannot prematurely remove the deletion guard.
- [x] Project deletion releases its reference claim only after Firestore project deletion succeeds.
- [x] Pending reservation cleanup deletes the metadata record and increments the shared lifecycle generation in one transaction, and refuses to remove assets whose status is already ready.
- [x] Added unit coverage for the transactional pending-reservation cleanup and protection of ready assets.
- [ ] Confirm the current run's container health and Firebase emulator browser steps complete successfully after the lifecycle refinements.


### Final R2 critical-section correction

- [x] R2 quota reservation uses owner-level quota and lifecycle sentinels in Firestore transactions.
- [x] Asset deletion and abandoned pending-reservation cleanup execute their object and registry mutations while holding the shared asset-registry lifecycle lock.
- [ ] Confirm the run after this final critical-section correction passes all configured CI and emulator-backed browser checks.


## Asset lifecycle concurrency controls — 2026-12-04

- [x] Owner-scoped Firestore lifecycle lease with unique lock token and expiry.
- [x] Lock release verifies ownership; an expired lease is the recovery path if the release request itself fails.
- [x] Quota reservation executes inside the owner lease and also reads/writes quota and registry revision documents in a Firestore transaction.
- [x] Asset-reference claims support prepare/finalize. Prepare retains the previous claim plus new keys before the project write; finalize replaces the claim only after the project write succeeds.
- [x] Project delete clears its claim only after the owner-scoped project document deletion succeeds.
- [x] Asset deletion and abandoned-pending cleanup re-read current state and references under the owner lifecycle lease before removing R2 objects and registry records.
- [ ] The current main-head CI run must pass the Docker, non-root health and emulator-backed browser steps before the lifecycle milestone is considered CI-verified.
- [ ] Real R2 bucket/CORS, production Firebase rules, Gemini key/model smoke test, Cloud Run deployment, and Cloud Scheduler provisioning remain external production gates.


## Progress update — 2026-12-05 (prepaid billing and credit metering)

- [x] Selected TransactPay as the payment provider and implemented hosted payment-link creation using server-generated NGN order references.
- [x] Added authenticated checkout, catalogue, entitlement, order-status and billing-ledger API routes.
- [x] Added a server-side TransactPay Verify Order call. Incoming webhooks are treated only as reconciliation signals; they cannot directly grant credits.
- [x] Payment confirmation requires an exact match on the server-created reference, successful provider status, NGN currency and stored order amount.
- [x] Added Firestore transaction-backed order settlement, idempotent purchase ledger entries, server-side credit consumption and idempotent refunds after failed AI generation.
- [x] Added optional fixed-duration access windows and server-side expiry enforcement for AI credit consumption.
- [x] Added the Plans & credits workspace with configured plan cards, hosted checkout, balance, payment status and credit activity.
- [x] Added provider adapter tests and a Firestore emulator integration test for settlement idempotency, credit use, refunds and ledger persistence.
- [x] Added `docs/billing-setup.md` with merchant setup, webhook configuration, plan JSON format and security notes.
- [ ] Run the latest main-head CI after adding the billing-store emulator test; record its exact green SHA.
- [ ] Supply merchant Test credentials and execute a real TransactPay sandbox payment, webhook delivery and customer status refresh.
- [ ] Confirm approved prices, credit allowances and fixed-duration access windows. The catalogue intentionally has no default commercial values.
- [ ] Current release is prepaid/manual renewal. Automatic recurring card charges, invoices and self-service cancellation are not implemented.
- [ ] Deploy and verify the production Firebase rules/service identity, R2 bucket/CORS, Gemini key and Cloud Run service.

**Billing boundary:** provider-adapter tests and Firestore emulator tests validate our implementation, not the merchant account or live payment rails. Do not enable credit enforcement in production until the configured Test-mode checkout and verification flow has passed end to end.
