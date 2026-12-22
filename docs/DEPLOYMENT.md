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
- R2_USER_STORAGE_QUOTA_BYTES (optional; defaults to 262144000 bytes / 250 MiB)

The current API signs 10-minute PUT URLs and one-hour GET URLs. It accepts JPEG, PNG, WebP and GIF up to 25 MB, confirms metadata and checks the file signature. Project messages persist the private object key, not a public URL or base64 blob.

The asset registry, transactional per-user quota reservations (250 MiB default), project-reference reconciliation, reference-aware deletion and retry-safe object cleanup are implemented. Pending uploads older than 24 hours are removed lazily on that owner's next upload attempt. An OIDC-protected global cleanup endpoint is also implemented; provisioning its dedicated Cloud Scheduler identity and daily job is a deployment follow-up. An opt-in `server/r2.integration.test.ts` now performs a real signed PUT/HEAD/GET/DELETE round-trip only when `RUN_R2_INTEGRATION_TEST=true` and all R2 credentials are present; otherwise it is skipped. Run `npm test` in a secure environment with the target bucket's restricted test credentials and explicit flag to execute it. The opt-in `server/gemini.integration.test.ts` verifies the configured Gemini model and structured JSON response only when `GEMINI_API_KEY` is present and `RUN_GEMINI_INTEGRATION_TEST=true` is explicitly set. Keep both provider tests disabled in ordinary CI until dedicated test credentials and budgets are configured.

### Scheduled abandoned-upload cleanup

The API exposes `POST /api/internal/assets/cleanup`. It verifies a Google-signed OIDC ID token, including its audience and exact service-account email, before scanning the Firestore asset collection group. It removes pending uploads older than 24 hours only when no project references them. The operation is retry-safe.

After deploying the service, create a dedicated Scheduler identity and configure the service with its exact identity and Cloud Run URL:

```bash
gcloud iam service-accounts create conversation-studio-cleanup --project "$PROJECT_ID"
CLEANUP_EMAIL="conversation-studio-cleanup@$PROJECT_ID.iam.gserviceaccount.com"
SERVICE_URL="$(gcloud run services describe conversation-studio --project "$PROJECT_ID" --region "$REGION" --format='value(status.url)')"

gcloud iam service-accounts add-iam-policy-binding "$CLEANUP_EMAIL" \
  --project "$PROJECT_ID" --member="user:$DEPLOYER_EMAIL" \
  --role="roles/iam.serviceAccountUser"

gcloud run services add-iam-policy-binding conversation-studio \
  --project "$PROJECT_ID" --region "$REGION" \
  --member="serviceAccount:$CLEANUP_EMAIL" --role="roles/run.invoker"

gcloud run services update conversation-studio \
  --project "$PROJECT_ID" --region "$REGION" \
  --update-env-vars "ASSET_CLEANUP_AUDIENCE=$SERVICE_URL,ASSET_CLEANUP_INVOKER_EMAIL=$CLEANUP_EMAIL"

gcloud scheduler jobs create http conversation-studio-asset-cleanup \
  --project "$PROJECT_ID" --location "$REGION" \
  --schedule="30 3 * * *" --time-zone="Etc/UTC" \
  --uri="$SERVICE_URL/api/internal/assets/cleanup" --http-method=POST \
  --oidc-service-account-email="$CLEANUP_EMAIL" \
  --oidc-token-audience="$SERVICE_URL"
```

The person creating the Scheduler job must have `roles/iam.serviceAccountUser` on the cleanup service account. Cloud Scheduler's service agent must retain `roles/cloudscheduler.serviceAgent`; Google grants this automatically for normally provisioned projects. The cleanup identity receives no Firestore or R2 credentials.

## 3. Local Firebase emulators

Copy .env.example to .env and configure demo values:

- VITE_FIREBASE_API_KEY=demo-conversation-studio
- VITE_FIREBASE_PROJECT_ID=demo-conversation-studio
- VITE_FIREBASE_AUTH_EMULATOR_URL=http://127.0.0.1:9099
- VITE_FIRESTORE_EMULATOR_URL=http://127.0.0.1:8085
- FIREBASE_PROJECT_ID=demo-conversation-studio
- FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099
- FIRESTORE_EMULATOR_HOST=127.0.0.1:8085

Start emulators with:

`npx firebase-tools emulators:start --only auth,firestore`

Start the API in a second terminal with `npm run server:dev`, and the Vite client in a third terminal with `npm run dev`.

The server's emulator-token signature bypass is enabled only when FIREBASE_AUTH_EMULATOR_HOST is explicitly set. Firestore registry access uses the Firestore emulator's owner token only when FIRESTORE_EMULATOR_HOST is set and NODE_ENV is not production. Never set either emulator variable in staging or production.

## 4. Google Cloud Run

Create or select a Google Cloud project and billing account. Enable Cloud Run and the APIs required by the selected deployment method. The free usage allowance does not remove the billing-account requirement; dependent services such as builds, registry storage, logs and network egress may have separate costs.

1. Create a Secret Manager secret for GEMINI_API_KEY and another for R2_SECRET_ACCESS_KEY. Store R2_ACCESS_KEY_ID as a secret too.
2. Build the container from the repository Dockerfile; the image build runs typecheck, schema tests and the Vite production build.
3. Create a dedicated Cloud Run runtime service account and grant it `roles/datastore.user` on the Firebase/Google Cloud project. The API uses Application Default Credentials for trusted asset-registry mutations; end-user Firebase ID tokens are still verified independently before any user-scoped operation.
4. Keep `PRODUCTION_WORKER_ENABLED=false` on the ordinary API service. The dedicated Blender worker is a separate service with its own pinned Blender 5.2.5 runtime, Firestore leases, R2 access and `/healthz` endpoint. Do not make the web/API container claim Blender-backed scene tasks.
5. Set PORT=8080, FIREBASE_PROJECT_ID, FIREBASE_WEB_API_KEY, R2_ACCOUNT_ID, R2_BUCKET_NAME, R2_S3_ENDPOINT, R2_USER_STORAGE_QUOTA_BYTES, GEMINI_MODEL, ALLOWED_ORIGINS, EXPORT_STORE_BACKEND=firestore, PRODUCTION_CHECKPOINT_BACKEND=firestore, PRODUCTION_WORKER_POLL_MS=3000 and PRODUCTION_SCENE_WORKER_CONCURRENCY=2.
6. Bind Gemini and R2 credentials from Secret Manager. Do not place secrets in build arguments or frontend VITE variables.
7. Set ALLOWED_ORIGINS to the exact production application origin.
8. Configure request/concurrency limits, budget alerts and billing notifications; review actual billing and usage before making the service public.

The Express service serves the built React app and the authenticated API from one origin. The browser never receives the Gemini key or R2 secret.

Example deployment (replace the values and create the referenced Secret Manager secrets first):

```bash
gcloud iam service-accounts create conversation-studio-runtime \
  --project "$PROJECT_ID"

gcloud projects add-iam-policy-binding "$FIREBASE_PROJECT_ID" \
  --member="serviceAccount:conversation-studio-runtime@$PROJECT_ID.iam.gserviceaccount.com" \
  --role="roles/datastore.user"

for secret in gemini-api-key r2-access-key-id r2-secret-access-key; do
  gcloud secrets add-iam-policy-binding "$secret" \
    --project "$PROJECT_ID" \
    --member="serviceAccount:conversation-studio-runtime@$PROJECT_ID.iam.gserviceaccount.com" \
    --role="roles/secretmanager.secretAccessor"
done

gcloud run deploy conversation-studio \
  --source . \
  --project "$PROJECT_ID" \
  --region "$REGION" \
  --platform managed \
  --allow-unauthenticated \
  --service-account "conversation-studio-runtime@$PROJECT_ID.iam.gserviceaccount.com" \
  --min 1 --max 3 --concurrency 40 --no-cpu-throttling \
  --cpu 1 --memory 512Mi --timeout 300 \
  --set-env-vars "FIREBASE_PROJECT_ID=$FIREBASE_PROJECT_ID,FIREBASE_WEB_API_KEY=$FIREBASE_WEB_API_KEY,GEMINI_MODEL=gemini-4-hydrogen,R2_ACCOUNT_ID=$R2_ACCOUNT_ID,R2_BUCKET_NAME=$R2_BUCKET_NAME,R2_USER_STORAGE_QUOTA_BYTES=262144000,ALLOWED_ORIGINS=$PRODUCTION_ORIGIN" \
  --set-secrets "GEMINI_API_KEY=gemini-api-key:latest,R2_ACCESS_KEY_ID=r2-access-key-id:latest,R2_SECRET_ACCESS_KEY=r2-secret-access-key:latest"
```

If Firebase and Cloud Run are in different Google Cloud projects, grant `roles/datastore.user` on the Firebase project to the Cloud Run runtime service account. Grant Secret Manager access only to the exact secrets this service needs. Keep emulator variables unset in Cloud Run. The command is a deployment template; it has not been executed against a provisioned project.

### Dedicated Motion Studio Blender worker

The Blender worker is a long-running Cloud Run service, not a request handler or a Cloud Run Job. It exposes `/healthz`, runs with always-allocated CPU, and starts with one worker slot. Keep it private and deploy it only after the revision-pinned source object has been ingested and verified in the application's R2 bucket.

Build and push the separate image using the pinned worker Dockerfile:

```bash
IMAGE="$REGION-docker.pkg.dev/$PROJECT_ID/conversation-studio/blender-worker:latest"
docker build --file renderer/blender-worker.Dockerfile --tag "$IMAGE" .
docker push "$IMAGE"
```

Disable scene claiming on the API service and deploy one dedicated worker instance. Choose CPU and memory from measured Blender render usage; a minimum instance incurs ongoing Cloud Run charges:

```bash
gcloud run services update conversation-studio \
  --project "$PROJECT_ID" --region "$REGION" \
  --update-env-vars PRODUCTION_WORKER_ENABLED=false

gcloud run deploy conversation-studio-blender-worker \
  --image "$IMAGE" --project "$PROJECT_ID" --region "$REGION" \
  --platform managed --no-allow-unauthenticated \
  --service-account "conversation-studio-runtime@$PROJECT_ID.iam.gserviceaccount.com" \
  --min 1 --max 1 --concurrency 1 --no-cpu-throttling \
  --cpu "$WORKER_CPU" --memory "$WORKER_MEMORY" --timeout 3600 \
  --set-env-vars "NODE_ENV=production,PORT=8080,PRODUCTION_WORKER_ENABLED=true,EXPORT_STORE_BACKEND=firestore,PRODUCTION_CHECKPOINT_BACKEND=firestore,FIREBASE_PROJECT_ID=$FIREBASE_PROJECT_ID,PRODUCTION_SCENE_WORKER_CONCURRENCY=1,PRODUCTION_WORKER_POLL_MS=3000,R2_ACCOUNT_ID=$R2_ACCOUNT_ID,R2_BUCKET_NAME=$R2_BUCKET_NAME,R2_S3_ENDPOINT=$R2_S3_ENDPOINT" \
  --set-secrets "R2_ACCESS_KEY_ID=r2-access-key-id:latest,R2_SECRET_ACCESS_KEY=r2-secret-access-key:latest"
```

The worker service account needs the same narrowly scoped Firestore access as the API and read/write access to the private R2 bucket. Keep the source-ingestion command in a trusted environment with those R2 credentials. The worker's health endpoint proves process liveness; it does not replace the durable task, artifact, QA or final-approval checks.

## 5. Production verification checklist

- [ ] Firebase Email/Password sign-up and sign-in work.
- [ ] Firestore rules deny cross-user reads and writes and deny browser-side asset-registry mutations.
- [ ] Project create/edit/refresh/reopen syncs correctly.
- [ ] Gemini API rejects missing, expired, malformed and wrong-project ID tokens.
- [ ] AI output is schema-validated and rate-limited.
- [ ] R2 bucket remains private.
- [ ] Presigned uploads reject oversized, unsupported and signature-mismatched files.
- [ ] Presigned downloads are owner-scoped, require a ready registry record for new uploads and expire.
- [ ] Quota reservations are enforced transactionally; referenced assets cannot be deleted; failed deletions can be retried safely.
- [ ] Cloud Run's runtime service account has only the required Firestore IAM role and no emulator variables are configured.
- [ ] Browser CORS works only for the approved origins.
- [ ] Local copy survives cloud errors.
- [ ] Typecheck, schema tests, production build, browser/mobile and export checks pass.
- [ ] If durable Motion Studio production is enabled, Cloud Run has CPU allocated outside requests and at least one minimum instance (or a separately verified always-on scene-worker dispatcher); the ongoing cost is approved.
- [ ] The Render free web service is not treated as a guaranteed always-on production worker.

Do not mark a checklist item complete until it has been exercised against the actual configured project.
