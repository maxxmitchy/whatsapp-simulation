# Conversation Studio

**A universal creative studio for designing, directing, previewing and exporting fictional messaging experiences.**

The product is web-first and serves creators, educators, healthcare professionals, marketers, trainers and businesses. It is a creative simulation tool, not a real messaging client and not affiliated with WhatsApp or Meta.

## Current application

The React application implements the approved Conversation Studio direction:

- Responsive workspace navigation, dashboard, project search and project cards.
- An initial Google Search / Chrome browser simulation studio with a dedicated validated browser-project schema, local project persistence, Chrome-style mobile new-tab preview, search-home and editable search-results scenes, AI Overview content, browser menu preview and JSON backup.
- Conversation editor with message selection, text/sender/time editing, reordering, deletion and participant controls.
- Live WhatsApp, Instagram DM and iMessage previews with pause, resume, restart and playback speed controls.
- Persisted group conversations with up to eight participants, per-message sender selection and group-aware chat-list previews.
- Editable text status updates, viewed/unviewed status rings, persistent voice/video call history and configurable simulated notification banners.
- Local project persistence and Firebase email/password authentication with owner-scoped Firestore project sync.
- JSON project import/export and a searchable, filterable media library for images, videos, voice notes and PDFs, with reuse in selected messages.
- Private Cloudflare R2 uploads for supported images, audio, video and PDF files, using owner-scoped signed URLs and server-side file-signature validation.
- A Firestore-backed asset registry with pending/ready states, transactional per-user storage reservations, project-reference reconciliation and reference-aware deletion.
- Browser microphone recording and voice-note playback in the conversation preview.
- PNG and WebM export with 9:16, 1:1 and 16:9 output canvases. WebM export schedules attached voice notes at their corresponding message positions.
- Silent animated GIF export with timeline-based frame delays and a 60-message safety limit.
- Per-scene transition timing is persisted and shared by live preview, WebM and GIF rendering, keeping scene pacing consistent across outputs.
- Authenticated server-side Gemini conversation generation with runtime schema validation. The default model is `gemini-3.8-flash`; configure `GEMINI_MODEL` to select another supported model.
- TransactPay hosted checkout, server-verified NGN payment reconciliation, Firestore-backed entitlements, an idempotent purchase/usage/refund credit ledger and a Plans & credits workspace.
- Optional server-enforced AI credits: one credit per successful generated conversation, with failed generation reservations refunded. Plans and prices are server-configured and have no invented defaults.
- Automated Chromium coverage for project creation, persistence, templates, responsive layouts, mobile navigation, group conversations, asset quota reservations, Firestore account isolation, accessible dialogs and media exports.

## Documentation and roadmaps

Use [the documentation map](docs/README.md) to find the authoritative roadmap for each workstream and avoid mixing phase numbers between the whole-product plan and Motion Studio's separate 13-phase plan. The Motion Studio roadmap also defines the Gemini creative-director and ChatGPT engineering responsibilities.

## Google Search simulation

The browser simulation is being developed as a separate project type inside Conversation Studio. Its product scope, design references, roadmap, acceptance criteria and progress checklist are maintained in [docs/GOOGLE_SEARCH_SIMULATION_PLAN.md](docs/GOOGLE_SEARCH_SIMULATION_PLAN.md). Browser project data uses its own versioned schema and local store so existing conversation projects remain compatible. The first editor/preview foundation is in progress; unified dashboard/Firebase sync and shared media export integration remain planned work.

## Media storage and lifecycle

- Supported uploads are limited to approved image, audio, video and PDF MIME types up to 25 MB per file.
- Upload intents reserve an owner-scoped asset record before returning a presigned R2 PUT URL.
- Upload confirmation verifies the registered object, size, content type and file signature before marking it ready.
- The default per-user storage allowance is 250 MiB; override it with `R2_USER_STORAGE_QUOTA_BYTES`.
- Cloud project saves reconcile media references before project persistence. Deletion is rejected while a project still references an asset.
- R2 object deletion is signed and retry-safe. Existing owner-scoped media created before the registry migration retains temporary read compatibility.
- Pending uploads older than 24 hours are cleaned up on the owner's next upload attempt. A separate OIDC-protected Cloud Scheduler endpoint now supports a daily global sweep; configure the Scheduler identity and job after deployment.

The implementation and Firebase emulator flows are covered in CI. A real private R2 bucket, production CORS, live Gemini credentials and TransactPay merchant credentials have not been verified in this environment. Opt-in provider tests are available and require explicit flags so ordinary test runs never make paid external calls.

## Local development

Prerequisites: Node.js 22 LTS or later and npm.

1. Create a Firebase project, enable **Email/Password** in Authentication, and create a Cloud Firestore database.
2. Copy `.env.example` to `.env`. Set the public Firebase app values, `FIREBASE_PROJECT_ID`, `FIREBASE_WEB_API_KEY`, `GEMINI_API_KEY`, `GEMINI_MODEL` and (when using media storage) the server-only R2 credentials.
3. For a real Firebase project, configure local Google Application Default Credentials for the trusted Firestore asset registry service. Do not commit service-account keys.
4. Start the API in one terminal with `npm ci` followed by `npm run server:dev`.
5. Start the web application in another terminal with `npm run dev`.

The Vite development server runs on port 3000 and proxies `/api` to the local Express API on port 8080.

### Firebase emulators

Start Auth and Firestore:

```bash
npx firebase-tools emulators:start --only auth,firestore
```

Use these local-only settings:

```bash
VITE_FIREBASE_API_KEY=demo-conversation-studio
VITE_FIREBASE_PROJECT_ID=demo-conversation-studio
VITE_FIREBASE_AUTH_EMULATOR_URL=http://127.0.0.1:9099
VITE_FIRESTORE_EMULATOR_URL=http://127.0.0.1:8085
FIREBASE_PROJECT_ID=demo-conversation-studio
FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099
FIRESTORE_EMULATOR_HOST=127.0.0.1:8085
```

The server uses the emulator owner token for trusted registry writes only when the Firestore emulator is explicitly configured outside production. Production startup fails if either Firebase emulator host variable is set.

Available scripts include `npm run typecheck`, `npm test`, `npm run test:e2e`, `npm run build`, `npm run check:bundle`, `npm run preview`, `npm start` and `npm run server:dev`.

## Provider integration tests

Normal tests do not make paid provider calls. Explicitly opt in only in a secure environment with restricted test credentials:

- `RUN_R2_INTEGRATION_TEST=true` plus `R2_ACCOUNT_ID`, `R2_BUCKET_NAME`, `R2_ACCESS_KEY_ID` and `R2_SECRET_ACCESS_KEY` runs a signed R2 PUT/HEAD/GET/DELETE round-trip.
- `RUN_GEMINI_INTEGRATION_TEST=true` plus `GEMINI_API_KEY` runs a minimal structured-JSON generation smoke test using `GEMINI_MODEL`.

Then run:

```bash
npm test
```

If an opt-in flag is set without its required credentials, the corresponding test fails rather than silently skipping.

## Browser verification

Install Chromium and run the critical UI journeys:

```bash
npx playwright install chromium
npm run test:e2e
```

The browser suite covers project creation and reload persistence, editable templates, playback, media library, mobile navigation, responsive overflow at 320/360/390/768/1024 CSS pixels, export dimensions, voice-note audio, PDF reuse, Firebase emulator persistence, cross-account isolation, server-only asset registry writes, quota reservation/rejection and accessible dialog keyboard behaviour. CI also exercises the billing order/credit ledger against the Firestore emulator.

CI also builds the production Docker image, starts it as the non-root `node` user and checks its health endpoint. The initial JavaScript and CSS budgets and browser-bundle credential scan are enforced on every main push. Firefox, WebKit and physical-device testing remain future work.

See [Local emulator testing](docs/LOCAL_EMULATOR_TESTING.md) for the equivalent local setup.

## Firebase and Firestore

Project documents are scoped beneath `users/{uid}/projects/{projectId}` and contain a versioned JSON project payload. Firestore rules restrict project access to the authenticated owner and cap each project payload below 700 KB. Asset registry documents are server-managed; browser clients may read their own records but cannot create, update or delete them.

Deploy `firestore.rules` and `firestore.indexes.json` to the selected Firebase project before enabling cloud persistence. The Cloud Run runtime service account needs `roles/datastore.user` on the Firebase project. The Auth Emulator and Firestore Emulator ports are configured in `firebase.json`.

## Billing and usage

TransactPay is integrated through hosted checkout. Configure `TRANSACTPAY_PUBLIC_KEY`, `TRANSACTPAY_SECRET_KEY`, `TRANSACTPAY_API_BASE_URL`, `APP_PUBLIC_URL`, `ALLOWED_ORIGINS` and `BILLING_PLANS_JSON` on the server. Set `BILLING_ENFORCE_CREDITS=true` only after the merchant Test-mode flow and approved plan catalogue are verified. The webhook endpoint is `/api/billing/webhook`; it triggers server-to-server payment verification and never grants credits directly from an untrusted webhook payload. Prices are in NGN kobo. See [TransactPay setup](docs/billing-setup.md) for the full configuration and security contract.

This release supports prepaid credit packs and optional fixed-duration access windows. Renewals are manual; automatic recurring card charges, invoices and self-service cancellation are not part of this release. No prices or credit allowances are configured by default.

## Secure AI API

The Express API verifies Firebase ID tokens against Google's Firebase Secure Token signing certificates. It accepts bounded prompts, applies a per-instance request guard, calls Gemini with a server-only `GEMINI_API_KEY`, and validates generated projects with the shared Zod schema. The API never trusts a client-supplied owner ID.

The current rate guard is a per-instance burst limiter, not durable shared usage accounting. Replace it with a shared quota store before a multi-instance public launch. The Gemini API key must be configured as a Cloud Run secret, never as a `VITE_` variable.

## Cloud deployment

The repository includes a Cloud Run-compatible Dockerfile. The image runs as a non-root user and sets `NODE_ENV=production`. See [Deployment](docs/DEPLOYMENT.md) for the service identity, Secret Manager, R2 CORS, bounded scaling and deployment command template.

The container and health check are verified in CI, but no live Cloud Run service has been deployed from this session. Production Firebase, R2 and Gemini resources must be provisioned and verified before launch.

## Quality gates

GitHub Actions runs dependency audit enforcement, TypeScript validation, project/schema and server tests, production build, bundle budget checks, browser credential scanning, Docker build/health checks and Firebase emulator-backed Playwright journeys on pushes to `main`.

Run #291 passed the complete configured gate on commit `04e18e5`, including the responsive and Firebase emulator journeys, quota reservation, browser secret scan and non-root container health check. Later refinements continue to run through the same main-branch workflow. Passing CI does not certify a real R2 bucket, production Firebase, Gemini provider credentials or a live Cloud Run deployment; these remain explicit integration gates.

## Product and engineering principles

- Preserve the approved visual reference as the UI acceptance standard.
- Keep provider credentials server-side.
- Validate imported and AI-generated project data at runtime.
- Make preview and export consume the same deterministic timeline.
- Preserve user work with local autosave and cloud-sync recovery.
- Clearly label fictional simulations and respect platform trademarks and media rights.
- All programme development lands directly on `main` in focused commits.

Deployment steps: see `docs/DEPLOYMENT.md`.


## MP4 video exports

Production Docker images install FFmpeg automatically. Local development environments must also have the `ffmpeg` executable available on `PATH` (or set `FFMPEG_PATH`).

On Ubuntu / WSL:

```bash
sudo apt-get update
sudo apt-get install -y ffmpeg
ffmpeg -version
```

Conversation MP4 exports are rendered as WebM in the browser and converted by the authenticated server to H.264 video with AAC audio. The conversion endpoint accepts WebM inputs up to 200 MB and limits each account to three conversions per ten-minute window. WebM downloads remain available without server-side conversion.
