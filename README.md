# Conversation Studio

**A universal creative studio for designing, directing, previewing and exporting fictional messaging experiences.**

The product is web-first and serves creators, educators, healthcare professionals, marketers, trainers and businesses. It is a creative simulation tool, not a real messaging client and not affiliated with WhatsApp or Meta.

## Current application

The React application now implements the approved Conversation Studio direction:

- Responsive dark-green workspace navigation, dashboard, project search and project cards.
- Conversation editor with message selection, text/sender/time editing, reordering, deletion and participant controls.
- Live WhatsApp, Instagram DM and iMessage previews with pause, resume, restart and playback speed controls.
- Local project persistence with separate browser-local and account-scoped caches; damaged records are skipped and duplicate project revisions are reconciled.
- Firebase email/password sign-in and owner-scoped Firestore REST synchronisation, including paginated project-library reads.
- JSON project import/export and a searchable, filterable media library for images, voice notes and PDFs, with reuse in the currently selected message.
- Private PDF message attachments with R2 upload, server-side signature checks, safe URL validation, chat preview links and media-library access.
- Private Cloudflare R2 uploads for supported images and audio, with owner-scoped signed URLs and server-side content-signature validation.
- Browser microphone recording and voice-note playback in the conversation preview.
- PNG and WebM export with 9:16, 1:1 and 16:9 output canvases. WebM export schedules attached voice notes at their corresponding message positions.
- Silent animated GIF export with the same aspect ratios, timeline-based frame delays and a 60-message safety limit.
- Authenticated server-side Gemini conversation generation with runtime schema validation.
- Chromium/Playwright coverage for project creation, editing, persistence, templates, mobile navigation, canvas sizing, WebM export and embedded audio tracks.

The R2 media API accepts supported image, audio and PDF types up to 25 MB per file. PDF attachments are owner-scoped, signature-checked and rendered as links in the conversation and media library. The browser tests use generated WAV/PDF fixtures; real private-bucket upload/download round trips and production CORS configuration remain to be verified. Other generic document formats, video uploads, TTS generation, account recovery, billing, cumulative storage quotas, asset deletion and object lifecycle cleanup are not yet implemented. GIF export is silent; WebM remains the audio-capable format.

## Local development

Prerequisites: Node.js 22 LTS or later and npm.

1. Create a Firebase project, enable **Email/Password** in Authentication, and create a Cloud Firestore database.
2. Copy .env.example to .env and set VITE_FIREBASE_API_KEY, VITE_FIREBASE_PROJECT_ID, FIREBASE_PROJECT_ID, FIREBASE_WEB_API_KEY and the Gemini API key. The public Firebase values are injected at Cloud Run startup so the production bundle does not depend on build-time secrets.
3. Start the API in one terminal with **npm ci** followed by **npm run server:dev**.
4. Start the web application in another terminal with **npm run dev**.

The Vite development server runs on port 3000 and proxies /api to the local Express API on port 8080.

For local Firebase emulators, start Auth and Firestore with **npx firebase-tools emulators:start --only auth,firestore**.

Set VITE_FIREBASE_API_KEY=demo-conversation-studio, VITE_FIREBASE_PROJECT_ID=demo-conversation-studio, VITE_FIREBASE_AUTH_EMULATOR_URL=http://127.0.0.1:9099, VITE_FIRESTORE_EMULATOR_URL=http://127.0.0.1:8085, FIREBASE_PROJECT_ID=demo-conversation-studio and FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099 in local environment only. **Never set FIREBASE_AUTH_EMULATOR_HOST in a deployed environment**; it enables emulator-only token verification.

Available scripts: **npm run typecheck**, **npm test**, **npm run test:e2e**, **npm run build**, **npm run preview**, **npm start** (production server) and **npm run server:dev** (local API watch mode).

## Browser verification

Install the Chromium browser used by Playwright, then run the critical UI journeys:

```bash
npx playwright install chromium
npm run test:e2e
```

The browser suite covers project creation and reload persistence, editable template creation and playback, mobile asset-library navigation, selected export canvas dimensions, voice-note audio tracks, PDF display/reuse and a Firebase Auth/Firestore emulator round trip. CI runs this suite on Chromium with the Firebase emulators; Firefox, WebKit and real-device coverage remain future work. See [Local emulator testing](docs/LOCAL_EMULATOR_TESTING.md) for the equivalent local setup.

## Firebase and Firestore

The client uses Firebase Authentication and Firestore REST APIs with Firebase ID tokens. Project documents are scoped beneath users/{uid}/projects/{projectId} and contain a versioned JSON project payload. Firestore rules restrict project access to the authenticated owner and cap each project payload below 700 KB. Large media must be stored as R2 objects, not embedded in Firestore.

Deploy firestore.rules and firestore.indexes.json to the selected Firebase project before enabling cloud persistence. The Auth Emulator and Firestore Emulator ports are configured in firebase.json.

## Secure AI API

The Express API verifies Firebase ID tokens against Google's Firebase Secure Token signing certificates. It accepts bounded prompts, applies a per-instance request guard, calls Gemini with a server-only GEMINI_API_KEY, and validates the returned project with the shared Zod schema before returning it. The API never trusts a client-supplied owner ID.

The initial in-memory rate guard is a per-instance burst limiter, not a durable quota system. Replace it with shared usage accounting before a multi-instance public launch. The Gemini API key must be configured as a Cloud Run secret, never as a VITE_ variable.

## Cloud deployment

The repository includes a Cloud Run-compatible Dockerfile. Build and deploy only after setting FIREBASE_PROJECT_ID, FIREBASE_WEB_API_KEY (public web configuration), GEMINI_API_KEY through Secret Manager, and ALLOWED_ORIGINS to the exact production frontend origin.

Cloudflare R2 is the private image object store. Configure bucket CORS using docs/R2_CORS_POLICY.json; replace its production-origin placeholder before deployment. Per-user cumulative quotas, asset registry and lifecycle cleanup remain pending. See the Infrastructure Architecture document for provider planning, trust boundaries and free-tier caveats.

## Quality gates

GitHub Actions runs a blocking dependency audit, TypeScript validation, the Node test suite, a Vite production build, Chromium installation, and Playwright browser journeys on pushes to main. The last complete main-branch baseline, run #221, passed at `882b31e792c1735a086a9c457ea56084035b7e17`: zero npm vulnerabilities, 29 Node tests and seven Chromium journeys. The subsequent GIF-export dependency was reconciled by dependency-remediation run #12, which passed TypeScript, Node tests, production build and zero-vulnerability audit. The full browser suite for GIF export is being re-run now. This does not certify real Firebase, R2 bucket/CORS, Gemini provider calls, Firefox/WebKit behaviour or Cloud Run deployment; those remain explicit integration gates.

## Product and engineering principles

- Preserve the approved visual reference as the UI acceptance standard.
- Keep provider credentials server-side.
- Validate imported and AI-generated project data at runtime.
- Make preview and export consume the same deterministic timeline.
- Preserve user work with local autosave and cloud-sync recovery.
- Clearly label fictional simulations and respect platform trademarks and media rights.
- All programme development lands directly on main in focused commits.

Deployment steps: see docs/DEPLOYMENT.md.
