# Technical Audit — WhatsApp Conversation Studio

**Repository:** `maxxmitchy/whatsapp-simulation`  
**Audit baseline:** `main` at `90caa08c2334808b0d1740172c7d182d39e77d4f`  
**Audit type:** Static source/configuration review through GitHub. Runtime, browser, build and deployment checks have not yet been executed in a local checkout.

## Executive assessment

The repository is a promising React/TypeScript prototype, not yet a production SaaS foundation. It already contains a two-person conversation editor, animated phone preview, Gemini-powered conversation/media generation, templates, voice features and a canvas/MediaRecorder export path. The central product direction is viable, but the current implementation needs a security boundary, a deterministic document/timeline model, reliable rendering semantics, persistence, tests and a clearer application shell before public launch.

**Recommendation:** preserve the working prototype as a reference, then harden it in small increments directly on `main`. Do not begin subscription or collaboration work until the editor, AI boundary and render pipeline are reliable.

## Repository baseline

- Public repository; default branch is `main`.
- The branch search returned only `main`.
- The visible commit history contained the initial repository commit and the application initialisation commit; no pull requests were returned by the repository PR search.
- The inspected package manifest is still named `react-example`, version `0.0.0`.
- Scripts currently include `dev`, `build`, `preview`, `clean` and `lint` (`tsc --noEmit`). There is no test script in the manifest inspected.
- No `.github/workflows/ci.yml` or `.github/workflows/build.yml` was found at the inspected paths. Workflow inventory remains to be confirmed from the GitHub Actions interface.
- The source is a Vite + React 19 + TypeScript app with Tailwind 4, Motion, Gemini SDK, FFmpeg packages, Express and better-sqlite3 dependencies.

## Existing capabilities confirmed in source

| Area | Evidence | Current assessment |
|---|---|---|
| Main application | `src/App.tsx` | Single-page builder/preview/export layout |
| Conversation editor | `src/components/ChatBuilder.tsx` | Two participants, text/image/voice messages, templates, import/export and settings |
| Live preview | `src/components/ChatPreview.tsx` | Animated message sequence, typing state, auto-scroll and TTS |
| Rendering | `src/components/VideoExporter.tsx` | Canvas drawing, canvas capture and MediaRecorder WebM recording |
| AI generation | `src/components/AIChatGenerator.tsx` | Gemini-generated structured conversation plus image and speech generation |
| State | `src/lib/useChat.ts` | React local state; no durable project persistence |
| Data model | `src/types.ts` | Message, Person, ChatConfig and ChatState interfaces |
| Templates | `src/lib/templates.ts` | Two starter templates |
| Audio service | `src/services/audioService.ts` | Gemini TTS, in-memory cache and remote sound effects |

## Findings and priorities

### P0 — API credentials are compiled into the browser bundle

**Evidence:** `vite.config.ts` loads all environment variables and defines `process.env.GEMINI_API_KEY` as a build-time replacement. Both `AIChatGenerator.tsx` and `audioService.ts` instantiate `GoogleGenAI` in browser-executed modules using that value.

**Impact:** a deployed client can expose the Gemini credential to every user. This enables unauthorised quota consumption and billing abuse. A private repository does not mitigate a key shipped to browsers.

**Required remediation:**
1. Remove the Gemini key from Vite `define` and all client bundles.
2. Add a server-side AI service/API boundary; browser clients call only our authenticated application API.
3. Store credentials in deployment secret management, never in source control or public build variables.
4. Add authentication, request validation, per-user quotas, rate limiting, payload limits, timeouts and structured error handling before enabling paid AI usage.
5. Rotate any real key that may already have been used in a client build or shared artifact. Verify the deployed bundle and network requests contain no provider key.

### P1 — Export UI promises formats that are not implemented

**Evidence:** `VideoExporter.tsx` exposes `webm` and `gif`; the WebM path uses `canvas.captureStream()` and `MediaRecorder`. The alternate path draws one frame and calls `canvas.toBlob(..., 'image/png')`, producing a static PNG rather than an animated GIF. The UI labels that option as a static PNG preview, but the state value remains `gif`; download naming must be corrected to match the actual MIME type.

**Impact:** users can receive a PNG with a GIF extension and believe they exported an animation. The current path is also browser/codec dependent and has no production render queue or retry/recovery contract.

**Required remediation:**
1. Make export format, encoder, MIME type and filename derive from one validated export specification.
2. Ship WebM as the only video format until verified; label still-image export as PNG.
3. Implement true animated GIF only with a real frame encoder and duration/frame-rate controls.
4. Add capability detection, stream/track cleanup, cancellation, progress stages, failure recovery and object-URL revocation.
5. Add golden-frame and browser export tests for every supported ratio, resolution and media type.
6. Decide whether production rendering remains client-side or moves to a server worker after measuring representative jobs. Do not add server rendering before a measured need.

### P1 — AI generation is tightly coupled to the UI and insufficiently bounded

**Evidence:** `AIChatGenerator.tsx` performs Gemini text, image and TTS calls directly from a React component. It accepts multiple uploaded images as base64 without an evident file-size/count validation in the inspected handler, asks the model for placeholder image URLs, and hydrates media inline. The prompt hardcodes WhatsApp assumptions and default settings even though the data model supports multiple visual skins.

**Impact:** secrets are exposed; provider logic is difficult to test; large base64 payloads and generated media can exhaust browser memory; partial generation failures are hard to recover; the generated document is trusted via a TypeScript cast/JSON parse rather than a shared runtime validation boundary.

**Required remediation:** move provider calls to server services; define versioned Zod schemas for generated projects; validate and normalise all model output; add upload limits, supported MIME checks, per-step status, cancellation, retry and partial-success handling; generate against the selected platform and project intent rather than forcing WhatsApp defaults.

### P1 — Playback and TTS lifecycle can race or outlive the active preview

**Evidence:** `ChatPreview.tsx` prefetches TTS sequentially when `isPlaying` is true, then separately starts the message animation. The animation effect schedules nested asynchronous timeouts and starts audio playback, while cleanup clears only the currently stored timeout. The prefetch loop has no cancellation guard.

**Impact:** unnecessary API calls on initial render (the component defaults `isPlaying` to true), stale async work after edits/unmount, overlapping speech and inconsistent replay/stop behaviour.

**Required remediation:** introduce a single playback controller with an explicit lifecycle, cancellable scheduler, deterministic clock, per-message audio state and one audio playback owner. Preview should be paused by default until the user starts playback. Add tests for pause, resume, restart, edits during playback, unmount and failed TTS.

### P1 — Project state is ephemeral and import validation is too permissive

**Evidence:** `src/lib/useChat.ts` stores state in React `useState`; import parses JSON and checks only for `config` and an array of `messages` before accepting it. Export serialises the current state.

**Impact:** refresh loses work; malformed or oversized imports can enter the editor; the current state shape cannot safely evolve as a durable SaaS document.

**Required remediation:** establish a versioned project schema and migration path; validate imports with Zod and limits; add local draft recovery first, then authenticated cloud project persistence; add autosave status, undo/redo and explicit project lifecycle.

### P2 — Two participants are embedded in the domain model

**Evidence:** `ChatState` has `personA` and `personB`; message sender is restricted to `A | B`.

**Impact:** group chats, business support teams, classroom simulations and multi-party roleplay require a breaking data-model change.

**Required remediation:** move to participants keyed by stable IDs and messages referencing `participantId`. Keep an import migration for existing A/B projects. Add group-chat layout only after the two-person experience is stable.

### P2 — Timeline and conversation timing are not a single source of truth

**Evidence:** message `delayMs` exists, but preview pacing is derived from word count/WPM and speed multiplier; the exporter has its own timing/render loop and separate typing/hold calculations.

**Impact:** preview and exported video may not match. Editing timing in one surface may not produce the same result in another.

**Required remediation:** define a canonical timeline with absolute/relative event times, typing intervals, message visibility, media playback and scene boundaries. Preview and render must consume the same timeline engine.

### P2 — Asset lifecycle, CORS and memory management need hardening

**Evidence:** uploads are read into base64 or object URLs; some object URLs are created for local video and exports; remote images/audio/video are loaded from third-party hosts; the export canvas sets `crossOrigin` on images.

**Impact:** large media can inflate project JSON and memory use; object URLs can leak; cross-origin assets can taint canvases or fail; externally hosted assets can disappear or change.

**Required remediation:** introduce an asset abstraction (metadata, MIME, byte size, dimensions, duration, storage key); revoke object URLs; enforce upload quotas; use owned/approved storage; handle CORS failures explicitly; avoid embedding large binary payloads in project JSON.

### P2 — Product shell and responsive workspace need a deliberate redesign

**Evidence:** `src/App.tsx` is a single builder/preview/export layout with a fixed-size 432 × 932 phone preview and sticky side panel; `ChatBuilder` is a long vertically scrolling settings/editor surface.

**Impact:** the editor becomes difficult to navigate on small screens and the current screen does not scale naturally to a multi-project SaaS product.

**Required remediation:** introduce a workspace shell with project navigation, focused editor, preview stage and contextual inspector. Desktop can use a multi-pane layout; mobile should use dedicated editor/preview modes rather than compressing every panel into one column.

### P2 — Automated quality gates are not established

**Evidence:** the package manifest exposes only TypeScript checking as `lint`; no test command is declared. The inspected workflow paths were not found.

**Impact:** regressions in playback, AI output, media handling and export can reach users without automated detection.

**Required remediation:** add Vitest unit/integration tests, Playwright critical-path tests, lint/format checks, production build checks and GitHub Actions on pushes to `main`. Add visual/export smoke tests and dependency/security review.

### P3 — Product and repository hygiene

- Replace generic package name `react-example` and version `0.0.0` with a real product identity and release strategy.
- Replace the AI Studio starter README with product setup, architecture, environment, scripts and contribution guidance.
- Audit dependencies: Express and better-sqlite3 are present but no backend entrypoint was found among inspected paths; FFmpeg packages are installed while the inspected exporter uses MediaRecorder and PNG output. Confirm actual usage before retaining/removing them.
- Add a licence and asset provenance policy; verify usage rights for remote stock video, music and sound-effect URLs.
- Add accessibility checks, keyboard navigation, reduced-motion support and user-facing error states.
- Ensure all external URLs are validated and all uploaded/generated media has a clear retention/deletion policy.

## Architecture target

Adopt a modular monolith initially. Avoid premature microservices.

- **Web app:** React + TypeScript; workspace shell, editor, preview, timeline and project library.
- **Domain packages:** project schema, conversation model, timeline engine, asset metadata and export specification. Keep these independent of React and provider SDKs.
- **Application API:** Node.js + TypeScript service for authentication, projects, AI orchestration, uploads, usage metering and render-job coordination.
- **Persistence:** PostgreSQL for users, projects, memberships, usage and job metadata; S3-compatible object storage for media and renders.
- **AI adapters:** provider-neutral interfaces for dialogue, image and speech generation; Gemini is the first adapter, not a dependency throughout the UI.
- **Rendering:** shared deterministic timeline specification. Start with browser WebM/PNG only after correcting format semantics; add a managed worker/FFmpeg renderer when load, fidelity or MP4 requirements justify it.
- **Observability:** structured logs, error reporting, usage/cost telemetry and job metrics with privacy-aware redaction.

## Audit limitations and next verification

This is a source-level audit, not a completed runtime certification. The connected GitHub interface allowed repository metadata and source inspection but did not provide a local execution environment. The following remain **not run / not verified**: dependency installation, `npm run lint`, `npm run build`, browser rendering, actual Gemini calls, microphone recording, cross-origin media, mobile responsiveness, export playback in target browsers, and deployment configuration.

The first implementation increment must create a reproducible local checkout and baseline these commands before any broad refactor. Record exact Node/npm versions, command output and browser matrix in the engineering log.


## Follow-up implementation update — 2026-12-03

The first React workspace implementation has now replaced the original single-screen builder as the active application entry point. It includes the approved dashboard/editor visual direction, browser-local project records, message editing/reordering, participant names, preview playback, JSON import/export and PNG capture.

The Vite configuration no longer defines or injects `process.env.GEMINI_API_KEY` into the browser bundle. This closes the direct Vite define-based exposure path. It does **not** complete the AI security work: legacy, currently unused AI/TTS modules still contain direct provider SDK calls and must be removed or replaced with authenticated server API adapters before AI/TTS is re-enabled.

The current UI intentionally labels Firebase, R2 uploads, AI generation and video/GIF export as not yet connected. Project data is currently stored in browser localStorage and is not cloud-synchronised.

A GitHub Actions workflow has been added for TypeScript validation and production build. The first workflow runs have not yet been confirmed green. Local install, typecheck, build, browser/mobile, PNG export and persistence-refresh checks remain outstanding; the connected GitHub source tools cannot execute a local shell or browser session.


## Follow-up implementation update — Firebase, Gemini API and R2

The active React application now includes Firebase email/password authentication through the Identity Toolkit REST API and Firestore project synchronisation through the Firestore REST API. ID tokens are refreshed through the Secure Token API and attached to Firestore requests. Projects are owner-scoped beneath users/{uid}/projects/{projectId}; local projects are merged with cloud projects at sign-in rather than discarded. Per-project cloud writes are serialised to reduce stale-write races.

Firestore rules and local Auth/Firestore emulator configuration have been added. Each project payload is stored as a bounded JSON string (700 KB maximum); media bytes are not embedded in Firestore. The actual Firebase project, Email/Password provider, Firestore database and deployed rules still require provider-console setup.

The Express API now verifies Firebase ID tokens using Google's Secure Token signing certificates, with an explicit local-emulator-only verification path that is disabled in production mode. Gemini generation runs on the server, applies request and response bounds, uses a per-instance burst limit, and validates model output with the shared Zod project schema. The frontend AI flow requires an authenticated session. The Gemini API key is not injected into the Vite bundle.

Cloudflare R2 signing utilities and authenticated API routes now support private image uploads and downloads. Uploads use owner-scoped object keys and short-lived presigned URLs; confirmation checks object size, content type and file signature. The React editor can upload JPEG, PNG, WebP and GIF images up to 25 MB and resolves signed preview URLs. Bucket creation, credentials and the exact-origin CORS policy still require configuration. Per-user cumulative storage quotas, asset registry, object deletion and lifecycle cleanup remain incomplete.

A Cloud Run Dockerfile, environment example, provider deployment guide, R2 CORS example, schema tests and R2 URL-signing tests have been added. The Docker build runs typecheck, tests and production build.

**Verification remains incomplete:** GitHub Actions currently reports jobs failing before runner allocation (runner ID 0 and no executed steps). No successful TypeScript check, test run, Vite build, browser session, Firebase emulator session, real R2 upload or Cloud Run deployment has been observed. These are mandatory next verification gates, not presumed successes.


A first browser-side WebM export path has now been added. It records the same phone preview DOM through canvas capture and MediaRecorder, with per-message progression, progress feedback and a downloadable WebM result. It is currently a visual-only capture (no soundtrack or voice track), uses the current preview progression rather than a separately persisted canonical timeline, and has not been exercised in a real browser. Cross-browser codec support, image/CORS behaviour, export dimensions, cancellation and long-conversation performance remain verification work. True animated GIF export is still not implemented.


The Cloud Run deployment now generates a small runtime-config.js file at container startup containing only the public Firebase web API key and Firebase project ID. This avoids relying on Vite build-time environment values when Cloud Run runtime variables are injected after the image is built. The file is served with no-store caching; Gemini and R2 credentials remain server-only.


## Current implementation and verification addendum — 2026-12-03

The original source audit above describes the pre-rebuild application. The following changes supersede its earlier implementation descriptions:

- The approved Conversation Studio workspace/editor is now the active React application, with responsive navigation, project library, editable message sequence, participants, live phone preview, local persistence, JSON import/export and PNG/WebM export controls.
- Firebase Authentication and Firestore project synchronisation, server-side authenticated Gemini generation, private R2 image upload/download signing, Cloud Run runtime configuration and owner-scoped Firestore rules have been added. Provider-console provisioning and live integration tests remain outstanding.
- The R2 metadata-verification HEAD request previously generated an invalid AWS Signature V4 canonical request because of an extra newline. This is corrected, and a regression test independently reconstructs the signature.
- A deterministic timeline module now produces ordered message start/end offsets and a shared hold duration. Both preview playback and WebM export use the same timeline entries.
- The create-project flow now lets users choose the existing Casual Catchup or Work Discussion template; each project receives fresh message IDs rather than reusing template IDs.
- GitHub Actions runner allocation recovered. Runs #124 and #125 completed typecheck, project tests and production build successfully. Runs #126–#129 also completed successfully while the deterministic timeline was introduced; run #129 covers the App integration and expanded test command at commit `1dae92664e88c507e9a66ba9b408e8f4761bf213`.
- The latest commits after #129 update CI concurrency and documentation. Those changes do not alter application source; the newest workflow attempt is still being observed.
- `npm ci` completed successfully but reported 24 dependency advisories: 2 low, 7 moderate, 12 high and 3 critical. A full `npm audit` report and dependency-by-dependency remediation plan are still required. Do not apply broad automatic dependency upgrades without checking compatibility.
- The green CI result verifies TypeScript validation, the configured Node test suite and Vite production build only. It does not certify browser behaviour, WebM playback, PNG fidelity, Firebase emulator rules, real R2 requests, Gemini provider calls or Cloud Run deployment.

The audit remains an engineering source review with CI evidence. A browser and provider-integration verification pass is still a required milestone before production use.


## Dependency security closure — 2026-12-03

The earlier npm audit baseline of 24 advisories has been remediated. The lockfile now resolves patched versions for the affected packages, including the TypeScript runner/esbuild chain and Express query parser. The scoped Express → qs override is deliberate and was validated through the application's TypeScript check, Node test suite and Vite production build.

The dependency-remediation workflow completed successfully and its final `npm audit` output was **`found 0 vulnerabilities`**. The standard CI workflow now runs `npm audit` as a blocking gate. This closes the previously recorded dependency-advisory finding for the current lockfile; it does not replace ongoing dependency monitoring.


## Browser and media export verification addendum — 2026-12-03

The current implementation supersedes the earlier visual-only WebM and runner-allocation caveats above.

- GitHub Actions run #198 passed at `0bff353b803d640ad4420e21d5eb94eba9b606c2`.
- `npm audit` reported zero vulnerabilities; TypeScript validation passed; all 26 configured Node tests passed; the Vite production build passed.
- Four Chromium Playwright journeys passed: project creation/editing/reload persistence; editable template creation and playback; mobile asset-library navigation; and voice-note WebM export.
- The voice-note WebM test seeds a generated one-second WAV file, exports the conversation, then inspects the resulting browser media stream and confirms an audio track is present. This verifies the browser-side audio-mixing path, not the real R2 upload/download path.
- PNG and WebM exports now share the same tested canvas geometry for 9:16, 1:1 and 16:9 output. The browser suite verifies the square WebM dimensions.
- `html2canvas` is dynamically imported only when an export is requested. The latest measured main bundle is 353.16 KB; the 202.38 KB html2canvas module is a separate chunk.
- The Inter font is loaded from the document head; the previous PostCSS nested-`@import` warning is gone.

Remaining verification boundaries: actual Firebase/Auth/Firestore provider configuration and rules, real private R2 media round trips and CORS, Gemini provider calls, audio export using signed R2 URLs, Firefox/WebKit and real-device testing, and Cloud Run deployment. TTS, generic document attachments, video uploads, animated GIF, asset quotas/registry/deletion/lifecycle, account recovery and billing are not yet complete.


## PDF attachment verification addendum — 2026-12-03

Private PDF attachments are now part of the active product implementation:

- The editor can attach PDF files to a selected message and upload them through the authenticated, owner-scoped R2 media API.
- The server validates the `%PDF-` file signature before confirming the upload. PDF objects use UUID-based owner-scoped keys and the existing 25 MB limit.
- The message schema bounds filename and size metadata and rejects unsafe attachment URL schemes.
- PDF links appear in conversation bubbles and in the project-wide media library.
- Unit tests cover valid and mismatched PDF signatures, accepted attachment metadata, oversized files and unsafe schemes.
- A Chromium Playwright test verifies PDF rendering in both the conversation preview and asset library using a seeded PDF data URL.

Run #207 passed at `0ab090fe9cd24c7fc8bf490a8b1a7f2650d6b077`: zero npm vulnerabilities, TypeScript validation, 29 Node tests, Vite build and five Chromium journeys. The PDF browser test verifies the client display path, not a real R2 upload/download. Live bucket credentials, CORS, Firebase rules and production deployment remain unverified. Non-PDF document formats, video uploads, TTS, animated GIF, storage quotas, asset deletion/lifecycle, account recovery and billing remain incomplete.


## Media library reuse verification addendum — 2026-12-03

The media library now supports search and type filters (all, images, voice notes and PDFs), shows the current project/message attachment target, and can attach an existing asset to the selected message. Private R2 keys are reusable only when they belong to the currently authenticated Firebase UID. A Chromium journey verifies filtering, selected-target visibility, PDF reuse and the resulting chat preview.

Run #214 passed at `f022d2121bdde91e9e6a7a8ff2ef26ff13bec857`: zero npm vulnerabilities, 29 Node tests, production build and six Chromium journeys. This is a client-side reuse test with a seeded PDF data URL; it does not substitute for live Firebase/R2 integration testing. Reference-aware asset deletion remains deferred until a registry can safely protect objects referenced by multiple projects/messages.


## Firebase emulator integration verification addendum — 2026-12-03

The CI browser suite now starts the Firebase Authentication and Firestore emulators and runs the app with the real REST integration paths:

- The test creates a Firebase Auth emulator account and confirms the session is established.
- The app writes a project through the Firestore REST API under `users/{uid}/projects/{projectId}`, using the checked-in Firestore security rules.
- The test calls the authenticated server media-intent endpoint with the emulator-issued ID token. The server accepts the token through the explicitly non-production emulator validation path, then returns the expected `R2_NOT_CONFIGURED` response because no bucket credentials are supplied to CI.
- The test clears both local and account-scoped browser project caches, reloads, and verifies the project is recovered from Firestore.
- The cloud status indicator now remains at `Connecting…` until the initial remote library operation completes.

Run #218 passed at `814524a316013dfdea38c65c2bf1d58ffac377bb`: zero npm vulnerabilities, 29 Node tests, production build and seven Chromium journeys. This verifies the Auth/Firestore emulator integration and server-side emulator-token path. It does not verify a production Firebase project, real R2 storage, Gemini provider credentials or Cloud Run deployment. The Auth emulator bypass must remain restricted to non-production environments.


## Account-isolation regression verification addendum — 2026-12-03

The Firebase emulator browser journey now verifies the sign-out boundary as well as the cloud round trip. After creating an account, persisting a project to Firestore, clearing local/account caches and reloading to restore the cloud project, the test signs out and confirms that the account-only project is no longer visible while the browser-local workspace remains.

Run #220 passed at `0794e7a03d4c83c14ca38a66e853f4768a892d3c`: zero npm vulnerabilities, 29 Node tests, production build and seven Chromium journeys. This verifies account isolation in the emulator/browser environment; it does not certify production identity configuration or a real Firebase project.


## Animated GIF export implementation note — 2026-12-03

The app now supports silent animated GIF output. The encoder is loaded dynamically on demand, uses a single shared 256-color palette, writes one frame per conversation message with the timeline's hold duration, and applies the selected output ratio at half the PNG/WebM dimensions. Exports are capped at 60 messages and show progress. Voice-note audio is intentionally excluded; WebM remains the audio-capable output.

The GIF encoder has unit tests for valid GIF headers/trailers, multiple frames, dimension validation and finalization. Dependency remediation run #12 passed TypeScript, Node tests, production build and zero-vulnerability audit with `gifenc@1.0.3`. The normal main-branch CI and Chromium GIF export journey are still pending at this revision.


## GIF dependency lockfile correction — 2026-12-03

The first main-branch CI attempt after introducing `gifenc` failed at `npm ci` because the package manifest had changed before the lockfile. This was a dependency synchronization failure, not a GIF test or application build failure. Dependency-remediation workflow run #12 ran `npm install --package-lock-only`, reconciled `package-lock.json`, then passed `npm ci`, TypeScript validation, Node/domain tests, Vite production build and `npm audit` with zero vulnerabilities. The normal main-branch browser workflow still needs to pass against the reconciled commit before the GIF feature is marked fully verified.


## GIF browser performance correction — 2026-12-03

The first full Chromium run after GIF support passed six journeys but failed the GIF preview journey. The captured browser toast identified the actual runtime error: `GIFEncoder is not a function`. The module's default export was a function, while the implementation incorrectly treated it as an object containing `GIFEncoder`, `quantize` and `applyPalette`. The browser trace also showed the GIF job remaining at 0% until the error was handled.

The encoder interop now prefers the named module exports and falls back to a default function or default API object only when appropriate. The implementation also uses a smaller 64-color RGB444 shared palette and renders GIF frames at one-third of PNG/WebM dimensions (360 × 640 portrait, 360 × 360 square, 640 × 360 landscape) to keep browser encoding responsive. Progress exposes capture and encode phases separately. PNG and WebM retain full-resolution output. The next main-branch Chromium run must verify GIF preview generation and output dimensions before this path is considered verified.


## Current engineering status — 2026-12-04

The initial audit above is a historical baseline. Several findings have since been addressed; use this section and `docs/ENGINEERING_ROADMAP.md` for current status.

### Findings superseded by implementation

- **Browser credential exposure:** Gemini generation now runs behind an authenticated server API. The browser build has an enforced scan for Gemini/R2 credential patterns.
- **Project persistence and ownership:** Firebase Authentication and Firestore project sync are implemented. Emulator-backed browser tests verify a project survives reload, another account cannot read its project collection, and browser clients cannot mutate asset-registry records.
- **Asset lifecycle:** private R2 uploads now use owner-scoped pending/ready registry records, Firestore transaction-backed quota reservations, metadata/signature confirmation, project reference reconciliation, registry-gated new downloads, reference-aware deletion and retry-safe signed R2 DELETE.
- **Playback/export:** deterministic timeline, WebM audio-track support and animated GIF export have browser coverage.
- **Responsive behaviour:** mobile/tablet layouts have automated overflow coverage at 320, 360, 390, 768 and 1024 CSS pixels.
- **Accessibility:** modal semantics, accessible close controls, Escape dismissal, focus trapping/restoration, associated editor/auth labels, status announcements and reduced-motion handling have been added.
- **Performance/security gates:** CI enforces an initial JavaScript/CSS budget and scans the browser bundle for server-only credential patterns.
- **Deployment image:** Docker build and container health are verified in CI; the container runs as the non-root `node` user.

### Latest verified quality gate

- Run #243 passed the responsive browser journey and the five viewport widths.
- Run #267 passed Firestore cross-account read isolation and denial of browser asset-registry writes.
- Run #268 passed the Gemini API authentication and missing-provider checks.
- Run #291 passed TypeScript validation, schema/unit tests, dependency audit, production build, initial asset budgets, browser secret scan, Docker image build, non-root container health check and Firebase emulator-backed browser tests. The emulator browser flow also reserves an asset transactionally and verifies the storage quota rejects an over-limit upload.

### Production verification still outstanding

- A real private R2 bucket has not yet been exercised in this verification session. The opt-in integration test now verifies signed PUT/HEAD/GET/DELETE when restricted R2 credentials are deliberately supplied.
- Production Firebase project settings, Firestore rules deployment, Cloud Run service identity/IAM and live project persistence still require the actual provisioned project.
- Gemini's provider boundary is tested, but a real provider call requires a configured server-side key. An opt-in provider smoke test is available.
- Cloud Run has a documented deployment template and a verified container, but no live service deployment has been performed.
- Pending R2 upload cleanup is currently lazy (on the owner's next upload attempt); a scheduled global sweep remains a post-deployment task.
- Accessibility and performance checks are automated but do not replace a deployed-origin audit with real devices, assistive technology and production network conditions.

Do not interpret passing emulator/CI checks as evidence that external production resources are configured. Keep those gates open until the real provider and deployment tests have been executed.
