# Billing and Bachs setup

The billing implementation is intentionally unpriced by default. No plan, amount, credit allowance, or subscription duration is enabled until the operator configures it.

## 1. Create a Bachs sandbox API key

Open the [Bachs Developer Portal](https://app.bachs.io/acct_N8Mr4hs9saoOh71D/developer/create-secret-key).

1. Switch to the **Sandbox** environment first.
2. Create a secret key named `whatsapp-simulation-sandbox`.
3. Grant the key the payment permissions needed to create checkout sessions and read checkout sessions (`payments:create` and `payments:read`, as displayed in the portal).
4. Copy the key immediately. Bachs displays the full secret only once.
5. Store it in the server environment as `BACHS_API_KEY`. Never use a `VITE_` prefix or expose it to the browser.

Bachs sandbox keys start with `sk_sandbox_`; live keys start with `sk_live_`. The key prefix selects the environment automatically:
- Sandbox: `https://sandbox-api.bachs.io`
- Production: `https://api.bachs.io`

Do not put a live key into the sandbox environment or a sandbox key into production.

## 2. Configure the webhook

After deploying the API, create a webhook destination in **Developer Portal → Webhooks** and set its URL to:

```text
https://YOUR_APP_HOST/api/billing/webhook
```

Subscribe to:
- `checkout.completed`
- `checkout.expired`
- `collection.succeeded`
- `collection.failed`

Copy the endpoint signing secret into the server environment as `BACHS_WEBHOOK_SECRET`. This is separate from `BACHS_API_KEY`.

The endpoint uses Bachs' official `@bachs/sdk` webhook verifier against the unmodified request body and request headers. It supports the current `X-Bachs-Signature-V2` format, signing-secret rotation, and the documented five-minute timestamp tolerance; the SDK also supports the legacy signature headers. It then retrieves the checkout session from Bachs using the server API key and independently checks its reference, completed/succeeded status, amount and NGN currency before granting credits. The browser success redirect never grants credits.

## 3. Configure the commercial catalogue

Set `BILLING_PLANS_JSON` to a JSON array. Prices are expressed in kobo (minor NGN units), not naira.

```json
[
  {
    "id": "starter",
    "name": "Starter",
    "description": "A starter credit pack",
    "amountMinor": 250000,
    "credits": 100
  }
]
```

The example values are illustrative. The server validates plan IDs, prices, credit quantities and optional duration. The browser submits only a plan ID; it cannot choose the amount or number of credits.

- `amountMinor`: positive integer in kobo. For example, `250000` is ₦2,500.
- `credits`: positive integer credit grant.
- `durationDays`: optional access window. If present, access extends from the later of now or the existing expiry. If omitted, the plan grants credits without adding a new expiry.

## 4. Configure application URLs and CORS

Set:
- `APP_PUBLIC_URL`: public HTTPS origin of this application.
- `ALLOWED_ORIGINS`: comma-separated trusted browser origins.

## 5. Enable AI credit charging

Set `BILLING_ENFORCE_CREDITS=true` only after completing a successful sandbox checkout and webhook reconciliation. Keep it false while configuring and testing.

One successfully generated AI conversation consumes one credit. Failed provider responses or invalid generated projects trigger an idempotent credit refund.

## 6. Production launch

1. Complete the sandbox payment and webhook test.
2. Create a separate live key in the Bachs production environment.
3. Create the production webhook endpoint and store its signing secret separately.
4. Set production `BACHS_API_KEY` to the `sk_live_` key and production `BACHS_WEBHOOK_SECRET` to the live endpoint secret.
5. Confirm the production Bachs account has NGN collection enabled and the payment corridors you intend to offer.
6. Enable billing enforcement only after a live readiness check.

Never commit API keys or webhook secrets, include them in client runtime configuration, or paste them into chat.

## 7. Data and security model

- Billing orders are created by the server before checkout begins.
- User entitlements and the credit ledger are written with Firestore transactions.
- Purchase ledger entries are idempotent by order reference.
- Usage entries are recorded server-side; client Firestore rules do not permit billing writes.
- The UI reads the catalogue, balance, payment status and ledger through authenticated API routes.
- Card details are entered only on Bachs hosted checkout. This application does not collect or store card numbers or CVV.

This release supports prepaid credit purchases and optional fixed-duration access windows. It does not implement automatic recurring card charges or unattended subscription renewals. Customers must complete a new hosted checkout to purchase another plan or extend access.
