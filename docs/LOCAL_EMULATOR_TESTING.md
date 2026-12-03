# Local Firebase emulator testing

This guide runs the same Firebase Auth and Firestore integration journey used by GitHub Actions without requiring production Firebase credentials.

## Prerequisites

- Node.js 22 and npm.
- Java 21 (required by the Firestore emulator).
- Project dependencies installed with `npm ci`.
- Chromium installed with `npx playwright install chromium`.

The emulator uses the demo project ID `demo-conversation-studio`, a dummy web API key, and the checked-in `firestore.rules`. These values are for local testing only.

## Windows PowerShell

Set the test environment in the PowerShell session:

```powershell
$env:PLAYWRIGHT_FIREBASE_EMULATOR = "true"
$env:NODE_ENV = "test"
$env:PORT = "8080"
$env:FIREBASE_PROJECT_ID = "demo-conversation-studio"
$env:FIREBASE_WEB_API_KEY = "demo-api-key"
$env:FIREBASE_AUTH_EMULATOR_HOST = "127.0.0.1:9099"
$env:ALLOWED_ORIGINS = "http://127.0.0.1:4173"
$env:VITE_FIREBASE_API_KEY = "demo-api-key"
$env:VITE_FIREBASE_PROJECT_ID = "demo-conversation-studio"
$env:VITE_FIREBASE_AUTH_EMULATOR_URL = "http://127.0.0.1:9099"
$env:VITE_FIRESTORE_EMULATOR_URL = "http://127.0.0.1:8085"

npx firebase-tools emulators:exec --project demo-conversation-studio --only auth,firestore "npm run test:e2e"
```

## macOS / Linux

```bash
export PLAYWRIGHT_FIREBASE_EMULATOR=true
export NODE_ENV=test
export PORT=8080
export FIREBASE_PROJECT_ID=demo-conversation-studio
export FIREBASE_WEB_API_KEY=demo-api-key
export FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099
export ALLOWED_ORIGINS=http://127.0.0.1:4173
export VITE_FIREBASE_API_KEY=demo-api-key
export VITE_FIREBASE_PROJECT_ID=demo-conversation-studio
export VITE_FIREBASE_AUTH_EMULATOR_URL=http://127.0.0.1:9099
export VITE_FIRESTORE_EMULATOR_URL=http://127.0.0.1:8085

npx firebase-tools emulators:exec --project demo-conversation-studio --only auth,firestore "npm run test:e2e"
```

The Playwright configuration starts the Express API server and Vite automatically when `PLAYWRIGHT_FIREBASE_EMULATOR=true`. The Firebase CLI starts and stops the Auth and Firestore emulators around the browser suite.

## What the integration journey verifies

1. Creates a user through the Firebase Authentication emulator.
2. Saves a project through the Firestore REST API and applies the checked-in Firestore rules.
3. Sends an emulator-issued ID token to the authenticated Express media endpoint. The server accepts the token in non-production emulator mode; the endpoint then returns `R2_NOT_CONFIGURED`, as expected without R2 credentials.
4. Clears local and account-scoped project caches, reloads the app and verifies the project is restored from Firestore.

Run only the non-emulator browser suite with `npm run test:e2e`. The Firebase account/cloud round-trip test is skipped unless `PLAYWRIGHT_FIREBASE_EMULATOR=true`.

**Security:** Never set `FIREBASE_AUTH_EMULATOR_HOST` in production. The server's emulator-token signature bypass is explicitly limited to non-production environments. Do not use the dummy API key or demo project ID for a deployed application.
