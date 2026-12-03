# Deployment and provider setup

This guide provisions the external resources needed by the current web MVP. No Firebase project, R2 bucket, API token, Cloud Run service or billing account is created by repository commits; provision these in the provider consoles and keep credentials out of Git.

## 1. Firebase

1. Create a Firebase project and note its exact Project ID.
2. In Authentication, enable the Email/Password provider.
3. Create a Cloud Firestore database in Native mode.
4. Add a Web App and copy its API key and Project ID into the Vite environment variables.
5. Deploy the repository's Firestore rules and index manifest:

   `npx firebase-tools deploy --only firestore:rules,firestore:indexes --project YOUR_FIREBASE_PROJECT_ID`

6. Confirm the deployed rules are active before testing cloud project sync.

Environment:
- VITE_FIREBASE_API_KEY and VITE_FIREBASE_PROJECT_ID for local Vite development
- FIREBASE_WEB_API_KEY and FIREBASE_PROJECT_ID for the Cloud Run runtime-config.js bootstrap

The web API key is public application configuration, not a privileged server credential. Firestore Security Rules are the access-control boundary.

## 2. Cloudflare R2

1. Create a private R2 Standard bucket.
2. Create an R2 API token/key pair restricted to object read/write access for this bucket only.
3. Configure R2 account ID, bucket name, access key ID and secret access key in the server environment.
4. Apply the example policy in docs/R2_CORS_POLICY.json from the R2 bucket CORS settings. Replace the production domain placeholder with the exact application origin; retain localhost only for local development.
5. Keep public bucket access disabled.

Environment:
- R2_ACCOUNT_ID
- R2_BUCKET_NAME
- R2_ACCESS_KEY_ID
- R2_SECRET_ACCESS_KEY
- R2_S3_ENDPOINT (optional; defaults to the account's R2 S3 endpoint)

The current API signs 10-minute PUT URLs and one-hour GET URLs. It accepts JPEG, PNG, WebP and GIF up to 25 MB, confirms metadata and checks the file signature. Project messages persist the private object key, not a public URL or base64 blob.

Before a public launch, add durable per-user storage quotas, asset metadata records, delete/unreference workflows and abandoned-upload lifecycle cleanup.

## 3. Local Firebase emulators

Copy .env.example to .env and configure demo values:

- VITE_FIREBASE_API_KEY=demo-conversation-studio
- VITE_FIREBASE_PROJECT_ID=demo-conversation-studio
- VITE_FIREBASE_AUTH_EMULATOR_URL=http://127.0.0.1:9099
- VITE_FIRESTORE_EMULATOR_URL=http://127.0.0.1:8085
- FIREBASE_PROJECT_ID=demo-conversation-studio
- FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099

Start emulators with:

`npx firebase-tools emulators:start --only auth,firestore`

Start the API in a second terminal with `npm run server:dev`, and the Vite client in a third terminal with `npm run dev`.

The server's emulator-token signature bypass is enabled only when FIREBASE_AUTH_EMULATOR_HOST is explicitly set. Never set it in staging or production.

## 4. Google Cloud Run

Create or select a Google Cloud project and billing account. Enable Cloud Run and the APIs required by the selected deployment method. The free usage allowance does not remove the billing-account requirement; dependent services such as builds, registry storage, logs and network egress may have separate costs.

1. Create a Secret Manager secret for GEMINI_API_KEY and another for R2_SECRET_ACCESS_KEY. Store R2_ACCESS_KEY_ID as a secret too.
2. Build the container from the repository Dockerfile; the image build runs typecheck, schema tests and the Vite production build.
3. Deploy the container to Cloud Run with minimum instances set to zero.
4. Set PORT=8080, FIREBASE_PROJECT_ID, FIREBASE_WEB_API_KEY, R2_ACCOUNT_ID, R2_BUCKET_NAME, R2_S3_ENDPOINT and ALLOWED_ORIGINS.
5. Bind Gemini and R2 credentials from Secret Manager. Do not place secrets in build arguments or frontend VITE variables.
6. Set ALLOWED_ORIGINS to the exact production application origin.
7. Configure budget alerts and review actual billing and usage before making the service public.

The Express service serves the built React app and the authenticated API from one origin. The browser never receives the Gemini key or R2 secret.

## 5. Production verification checklist

- [ ] Firebase Email/Password sign-up and sign-in work.
- [ ] Firestore rules deny cross-user reads and writes.
- [ ] Project create/edit/refresh/reopen syncs correctly.
- [ ] Gemini API rejects missing, expired, malformed and wrong-project ID tokens.
- [ ] AI output is schema-validated and rate-limited.
- [ ] R2 bucket remains private.
- [ ] Presigned uploads reject oversized, unsupported and signature-mismatched files.
- [ ] Presigned downloads are owner-scoped and expire.
- [ ] Browser CORS works only for the approved origins.
- [ ] Local copy survives cloud errors.
- [ ] Typecheck, schema tests, production build, browser/mobile and export checks pass.
- [ ] Cloud Run minimum instances are zero; billing alerts and usage limits are reviewed.

Do not mark a checklist item complete until it has been exercised against the actual configured project.
