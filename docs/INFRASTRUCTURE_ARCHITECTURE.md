# Infrastructure Architecture — Conversation Studio

**Decision status:** Proposed baseline, accepted provider direction; deployment projects and credentials are not yet provisioned.

## Product and delivery constraints

- Web-first SaaS.
- Preserve the approved HTML preview as the visual source of truth.
- Keep all implementation commits directly on `main`; do not introduce a PR workflow.
- Optimise for the providers' no-cost allowances, but never describe a service as unconditionally free where billing, regional or usage constraints apply.
- Keep the application usable if an optional cloud integration is not configured in local development.

## Provider responsibilities

| Provider | Responsibility | Data / workloads |
|---|---|---|
| Firebase Authentication | User identity and sign-in | Identity, provider IDs, session lifecycle |
| Cloud Firestore | Application metadata and project documents | User profiles, projects, project versions, usage counters, entitlements |
| Cloudflare R2 Standard | Binary object storage | Uploaded images/audio/video, generated media, export artifacts |
| Google Cloud Run | Initial single-origin application host and trusted API runtime | Serves the built React app and handles Gemini provider calls, R2 signed upload/download URLs, validation and usage enforcement |
| Google Secret Manager or Cloud Run secrets | Server-only credentials | Gemini API key, R2 access key/secret, Firebase service identity if needed |
| Cloudflare Pages (optional alternative) | Not used in the initial topology; may host the static frontend later if API origin/CORS is deliberately separated | Built React/Vite application |

Do not use Firebase Storage for the media pipeline when R2 is the selected object store. Do not store base64 media blobs in Firestore. Firestore stores metadata and object keys only.

## Important free-tier and billing reality

### Firebase

Start with Firebase Spark for Authentication and Firestore while the product is in development and the app remains within the published quotas. The Spark plan does not require a payment method for most no-cost services. Firestore is quota-limited; exceeding Spark limits can cause service interruption for the remainder of the billing period.

Cloud Run is a Google Cloud service and is not available to a Firebase project that remains on Spark. If Cloud Run is used, the backend must run in a Google Cloud project with billing enabled. The Firebase application project can remain separate; cross-project IAM and Firebase token verification must be configured deliberately and tested. Do not silently upgrade the Firebase project to Blaze.

Official references:
- https://firebase.google.com/docs/projects/billing/firebase-pricing-plans
- https://firebase.google.com/support/faq

### Google Cloud Run

Cloud Run has a monthly no-cost allowance for eligible usage, including up to 2 million requests under request-based billing, plus CPU and memory allowances. The allowance is aggregated by billing account and depends on region, billing mode and current pricing. A billing account is still required, and usage outside the free allowance can incur charges. Network egress, Artifact Registry, logging, secrets and other dependent services may also create costs.

Initial deployment controls:
- Use request-based billing and scale-to-zero.
- Do not configure minimum instances.
- Set conservative CPU and memory limits.
- Keep the API stateless.
- Configure budget alerts and billing notifications before deployment.
- Add request, token and concurrency limits for AI endpoints.
- Never assume a budget alert is a hard spending cap.

Official reference: https://cloud.google.com/run/pricing

### Cloudflare R2

Use the Standard storage class. The currently published monthly free allowance includes 10 GB-month storage, 1 million Class A operations and 10 million Class B operations; internet egress is free. Infrequent Access has separate charges and is not covered by the Standard free allowance. Operation volume, storage and other Cloudflare products can still create charges.

Initial controls:
- Private bucket; no public bucket access by default.
- Serve media through a controlled custom domain or short-lived signed URLs.
- Generate short-lived presigned PUT/GET URLs in the trusted API.
- Enforce owner-scoped object keys and metadata.
- Validate content type, file signature, byte size and allowed extension.
- Use lifecycle cleanup for abandoned uploads and expired exports.
- Apply per-user storage and upload quotas.
- Configure CORS for the exact production and local development origins.

Official reference: https://developers.cloudflare.com/r2/pricing/

## Trust boundaries

1. The browser may contain Firebase web configuration. Firebase web config is an application identifier, not a server secret; Firestore Security Rules and App Check remain essential.
2. The browser must never receive Gemini API keys, R2 secret keys, service-account private keys or other privileged credentials.
3. Every private API request must carry a Firebase ID token. The API verifies the token server-side and derives the user ID from the verified claims; it must never trust a client-supplied owner ID.
4. Firestore rules enforce owner-only access to project documents. Server-side Admin SDK access bypasses Firestore rules, so API handlers must independently enforce ownership and schema validation.
5. R2 keys are generated server-side using an authenticated owner ID and unpredictable object identifier. The API authorises every signing request.
6. AI generation is rate-limited and quota-accounted per authenticated user. Input size, image count, model, output size and timeout are bounded.
7. Generated content is untrusted input. Validate against the versioned project schema before it can enter the editor.
8. Keep project data and asset metadata separate from export binary objects.

## Proposed request flows

### Authentication and projects

1. React client signs in with Firebase Authentication.
2. Client obtains a Firebase ID token.
3. Client reads/writes its own project documents through Firestore SDK and restrictive Security Rules.
4. Each project document contains an owner UID, schema version, title, timestamps, conversation data and references to R2 assets.
5. Autosave is debounced, conflict-aware and versioned. The UI must expose save state and recover from offline/network errors.

### Media upload

1. Client requests an upload intent from Cloud Run with a Firebase ID token and file metadata.
2. API validates owner, file category, declared size and quota.
3. API creates a unique object key and short-lived presigned upload URL.
4. Browser uploads directly to R2; media bytes do not transit Cloud Run.
5. Client confirms upload; API verifies object metadata and persists the asset record in Firestore.
6. Deletion and abandoned-upload cleanup remove both metadata and object, with retry-safe jobs.

### AI generation and text-to-speech

1. Client sends a bounded prompt and optional asset references to the authenticated API.
2. API verifies identity, quota, limits and ownership of referenced assets.
3. API reads provider credentials from server-side secrets and calls Gemini.
4. API validates structured output with Zod and returns a typed draft.
5. Client presents the draft for editing; it is not silently persisted or published.
6. Generated binary media is stored in R2 through the same controlled asset pipeline.

### Export

The browser-side deterministic renderer remains the initial export engine. It consumes the canonical project/timeline model and produces verified PNG/WebM artifacts. R2 may store completed exports when cloud save/share is implemented. Do not move rendering to Cloud Run until browser limits, memory, runtime and cost demonstrate a real need.

## Current R2 image upload implementation

The first private image pipeline is now implemented:
- Authenticated API issues a short-lived S3-compatible presigned PUT URL.
- Browser uploads directly to the private R2 bucket; media bytes do not pass through Cloud Run.
- An authenticated confirmation endpoint checks object size, MIME metadata and image file signature.
- Object keys are scoped to users/{uid}/ and use unpredictable UUID names.
- Authenticated download-url requests return short-lived signed GET URLs.
- The current editor supports JPEG, PNG, WebP and GIF images up to 25 MB per file.

Before testing browser uploads, create a private R2 Standard bucket, create an API token/key pair with only the required object read/write permissions for that bucket, set the R2 environment variables, and apply the example CORS policy in docs/R2_CORS_POLICY.json. Replace the production-origin placeholder with the exact deployed frontend origin. CORS is required for browser PUT and GET requests.

The asset lifecycle is now implemented around a server-managed Firestore registry:
- Upload intents reserve a durable `pending` asset record before the browser receives a presigned PUT URL. Object keys are UUID-based and owner-scoped.
- Upload reservations use a Firestore transaction to total the owner's pending and ready asset bytes before admitting a new upload. The default per-user allowance is 250 MiB; override it with `R2_USER_STORAGE_QUOTA_BYTES`.
- Confirmation requires an existing matching reservation and verifies R2 object size, content type and file signature before changing the record to `ready`. Confirmation is idempotent for already-ready assets.
- Project saves reconcile owner-scoped media keys into each asset's `projectRefs` before writing the project. Project deletion clears those references after removing the project.
- Destructive deletion checks both persisted project references and a fresh scan of the owner's project payloads. Referenced assets return `ASSET_IN_USE`; unreferenced objects are deleted from R2 before their registry records are removed. A missing R2 object is treated as an already-completed delete, making retries safe.
- Download signing now requires a ready registry record for new uploads. A read-only compatibility path temporarily supports existing owner-scoped objects created before the registry migration.
- Pending reservations older than 24 hours are cleaned up on the owner's next upload attempt. A separate Cloud Scheduler OIDC endpoint can sweep the Firestore asset collection group daily, preserving any project-referenced object and retrying failed deletions safely. Configure the dedicated Scheduler service account and daily job after Cloud Run deployment.
- Firestore asset metadata writes are denied to browser clients. Cloud Run uses its dedicated service identity with the Firestore Datastore User role; local emulator mode uses the emulator's owner token.
- The API exposes a per-account asset listing, explicit reference reconciliation and retry-safe deletion endpoints.

Do not expose the bucket publicly as a shortcut. The quota transaction and registry logic have automated tests, but a real private R2 bucket, production Firestore IAM, CORS and live upload/delete cycle still require provider configuration and integration verification.

## Firestore data shape (initial proposal)

```text
users/{uid}
  displayName, createdAt, plan, usageSummary

users/{uid}/projects/{projectId}
  ownerUid, title, schemaVersion, status
  participants[], messages[], renderSettings
  assetRefs[], createdAt, updatedAt, lastOpenedAt

users/{uid}/projects/{projectId}/versions/{versionId}
  schemaVersion, snapshot, createdAt, reason

users/{uid}/assets/{assetId}
  ownerUid, bucketKey, mediaType, byteSize, checksum
  status, createdAt, projectRefs[]

users/{uid}/usage/{periodId}
  aiRequests, aiInputUnits, aiOutputUnits, storageBytes
  updatedAt
```

This is a starting contract, not a committed migration. Message arrays and project document size must be bounded; if projects approach Firestore's document limit or need granular concurrent editing, move messages to subcollections or a separate persistence model before scale. Do not write a growing export history or event log into one hot document.

## Environment configuration

Client-side variables (public Firebase app configuration only):
- `VITE_FIREBASE_API_KEY`
- `VITE_FIREBASE_AUTH_DOMAIN`
- `VITE_FIREBASE_PROJECT_ID`
- `VITE_FIREBASE_APP_ID`
- `VITE_API_BASE_URL`

Server-only variables/secrets:
- `GEMINI_API_KEY`
- `R2_ACCOUNT_ID`
- `R2_BUCKET_NAME`
- `R2_ACCESS_KEY_ID`
- `R2_SECRET_ACCESS_KEY`
- `R2_S3_ENDPOINT`
- `FIREBASE_PROJECT_ID`
- `ALLOWED_ORIGINS`
- `R2_USER_STORAGE_QUOTA_BYTES` (optional; defaults to 262,144,000 bytes / 250 MiB)

Never prefix server secrets with `VITE_`. Never inject them using Vite's `define`. Commit only an `.env.example` with empty placeholders. Cloud Run's runtime service account must have `roles/datastore.user` on the Firebase/Google Cloud project; use Application Default Credentials locally rather than committing a service-account key. Rotate any Gemini key previously embedded in a client build.

## Rollout sequence

1. Reproducible local baseline and secret exposure assessment.
2. Rebuild the approved dashboard/editor visual system in React, preserving the existing chat domain behaviour.
3. Add Firebase client initialisation, Authentication, Firestore rules and emulator-backed tests.
4. Introduce the Cloud Run API boundary and verify Firebase ID tokens.
5. Move Gemini text, image and TTS calls behind the API; add schema validation and quotas.
6. Add R2 signed uploads, asset metadata, lifecycle cleanup and CORS tests.
7. Implement autosave, project library, versioning and offline/error states.
8. Unify preview/export around one deterministic timeline.
9. Configure budgets, alerts, monitoring and production deployment.

## Acceptance gates

- No Gemini or R2 secret in built frontend assets, source maps or browser network responses.
- Firestore rules tests prove cross-user reads/writes are denied.
- API tests prove missing, expired and forged Firebase tokens are rejected.
- API tests prove a user cannot sign URLs or access another user's project/assets.
- R2 upload tests cover oversized, wrong-type, malformed and abandoned uploads.
- AI tests cover invalid JSON, schema failures, quota exhaustion, provider errors and timeouts.
- Local development works with Firebase emulators and a mocked AI provider.
- Free-tier limits and billing alerts are documented and verified in the actual provider consoles before production.
