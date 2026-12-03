# Conversation Studio

**A universal creative studio for designing, directing, previewing and exporting fictional messaging experiences.**

The product is web-first and serves creators, educators, healthcare professionals, marketers, trainers and businesses. It is a creative simulation tool, not a real messaging client and not affiliated with WhatsApp or Meta.

## Current application

The React application now includes the first implementation of the approved studio design:

- Dark green workspace navigation and responsive dashboard.
- Project cards, project search and create-project flow.
- Conversation editor with message selection, editing, sender/time controls, reordering and deletion.
- Live phone preview with WhatsApp, Instagram DM and iMessage skins, plus playback controls.
- Participant editing.
- Browser-local project persistence.
- JSON project import/export, PNG preview export and browser-recorded WebM export.
- Firebase email/password sign-in and Firestore REST project synchronisation.
- Authenticated server-side Gemini conversation generation with runtime schema validation.

Private R2 image uploads for JPEG, PNG, WebP and GIF (up to 25 MB per file) are now connected through short-lived owner-scoped signed URLs. Voice generation, audio/video uploads, object lifecycle cleanup, animated GIF export, account recovery and billing are not yet implemented. WebM export is currently a browser-side preview capture and still needs cross-browser verification. The application retains a local project copy; Firestore sync failures are surfaced rather than silently discarding local work.

## Local development

Prerequisites: Node.js 22 LTS or later and npm.

1. Create a Firebase project, enable **Email/Password** in Authentication, and create a Cloud Firestore database.
2. Copy .env.example to .env and set VITE_FIREBASE_API_KEY, VITE_FIREBASE_PROJECT_ID, FIREBASE_PROJECT_ID, FIREBASE_WEB_API_KEY and the Gemini API key. The public Firebase values are injected at Cloud Run startup so the production bundle does not depend on build-time secrets.
3. Start the API in one terminal with **npm ci** followed by **npm run server:dev**.
4. Start the web application in another terminal with **npm run dev**.

The Vite development server runs on port 3000 and proxies /api to the local Express API on port 8080.

For local Firebase emulators, start Auth and Firestore with **npx firebase-tools emulators:start --only auth,firestore**.

Set VITE_FIREBASE_API_KEY=demo-conversation-studio, VITE_FIREBASE_PROJECT_ID=demo-conversation-studio, VITE_FIREBASE_AUTH_EMULATOR_URL=http://127.0.0.1:9099, VITE_FIRESTORE_EMULATOR_URL=http://127.0.0.1:8085, FIREBASE_PROJECT_ID=demo-conversation-studio and FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099 in local environment only. **Never set FIREBASE_AUTH_EMULATOR_HOST in a deployed environment**; it enables emulator-only token verification.

Available scripts: **npm run typecheck**, **npm test**, **npm run build**, **npm run preview**, **npm start** (production server) and **npm run server:dev** (local API watch mode).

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

GitHub Actions is configured to run TypeScript validation, project schema and R2 signing tests, followed by a production build on pushes to main. Current Actions jobs have been reported as failing before runner allocation (runner ID 0, no executed steps); this is an Actions execution-environment blocker, not evidence that application checks passed. Local install, browser, emulator, export and production deployment checks still need to be run in a real environment.

## Product and engineering principles

- Preserve the approved visual reference as the UI acceptance standard.
- Keep provider credentials server-side.
- Validate imported and AI-generated project data at runtime.
- Make preview and export consume the same deterministic timeline.
- Preserve user work with local autosave and cloud-sync recovery.
- Clearly label fictional simulations and respect platform trademarks and media rights.
- All programme development lands directly on main in focused commits.

Deployment steps: see docs/DEPLOYMENT.md.
