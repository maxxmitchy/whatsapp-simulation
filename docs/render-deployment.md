# Render test deployment

This Blueprint deploys the existing full-stack Express + Vite application as one Render web service. The Express server serves the built frontend and the `/api` routes from the same origin, so the test deployment does not need a separate frontend host or CORS/API-origin configuration.

## Create the service

1. Push this branch to GitHub.
2. Sign in to Render and choose **New → Blueprint**.
3. Connect `maxxmitchy/whatsapp-simulation` and select this branch.
4. Review the `conversation-studio` web service and create it.
5. In the service's **Environment → Secret Files**, add a file named `firebase-service-account.json`. Paste the contents of the service-account JSON generated locally. Do not commit the file to GitHub or paste it into an issue/chat.
6. Add the environment variables marked `sync: false` in the Blueprint. Use the existing values from your private local environment; do not put secrets in the repository.

## Required environment values

- `FIREBASE_WEB_API_KEY`: Firebase web API key for the frontend runtime config.
- `GEMINI_API_KEY`: Gemini Developer API key from AI Studio.
- `ALLOWED_ORIGINS`: the exact deployed Render origin, e.g. `https://conversation-studio.onrender.com`.
- `APP_PUBLIC_URL`: the same deployed Render origin; Bachs uses it to construct the checkout return URL.
- `R2_ACCOUNT_ID`, `R2_BUCKET_NAME`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_S3_ENDPOINT`: existing Cloudflare R2 credentials/configuration.
- `BACHS_API_KEY`, `BACHS_WEBHOOK_SECRET`, `BILLING_PLANS_JSON`: Bachs sandbox credentials, webhook signing secret, and plan JSON.

The Blueprint points `GOOGLE_APPLICATION_CREDENTIALS` at Render's runtime secret-file path, `/etc/secrets/firebase-service-account.json`. The service account must belong to `conv-studio-prod-26` and have the Firestore `roles/datastore.user` role.

## Build and runtime

- Docker build runs `npm ci`, typecheck, tests, and the Vite production build.
- The app starts with `npm start`.
- Render supplies port `10000`; the Express server binds to `0.0.0.0`.
- Render health checks use `/healthz`.

## Test-tier limitations

Render Free services sleep after 15 minutes without inbound traffic, take roughly a minute to wake, use ephemeral local filesystems, and cannot scale beyond one instance. Keep durable data in Firestore and R2. Treat this deployment as a test environment, not production. Before production, move the same container to an OVHcloud VPS and add persistent operational controls, backups, monitoring, and a deployment/rollback process.


## Dedicated Chromium browser-video exports

The main app exposes a runtime-only `chromiumRendererEnabled` capability through
`/runtime-config.js`. It is true only when both `CHROMIUM_RENDERER_URL` and
`CHROMIUM_RENDERER_TOKEN` are configured. The private worker URL and shared
token are never sent to the browser.

Authenticated Browser Studio exports call
`/api/exports/browser-video` only when this runtime capability is true.
Otherwise the export starts directly with the existing local browser-capture
path. This avoids a predictable 503 when the optional private renderer has not
been provisioned.

Do not use `VITE_CHROMIUM_RENDERER_ENABLED` for this decision: Vite variables
are substituted during the image build, while Render service environment
values are supplied at runtime.
