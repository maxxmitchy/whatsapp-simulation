# Billing and TransactPay setup

The billing implementation is intentionally unpriced by default. No plan, amount, credit allowance, or subscription duration is enabled until the operator configures it.

## 1. TransactPay credentials

Create or retrieve the merchant keys from the TransactPay dashboard under **Settings → API Keys & Webhooks**.

Configure these as server-side Cloud Run secrets/environment variables:

- `TRANSACTPAY_PUBLIC_KEY`: used to create the hosted checkout link.
- `TRANSACTPAY_SECRET_KEY`: used by the server to verify an order.
- `TRANSACTPAY_API_BASE_URL`: explicitly set the API host for the selected merchant environment. The API reference exposes `https://payment-api-service.dev.transactpay.ai` as its test server; use the exact host assigned for your merchant's Test or Live keys. The application refuses to guess this value.
- `APP_PUBLIC_URL`: the public HTTPS origin of this application.
- `ALLOWED_ORIGINS`: comma-separated trusted browser origins.

Never prefix provider credentials with `VITE_`, add them to client runtime config, or commit real values.

## 2. Configure the webhook

In the TransactPay dashboard, register:

```text
https://YOUR_APP_HOST/api/billing/webhook
```

The webhook is only a reconciliation signal. The application does **not** trust the webhook payload as proof of payment. It calls TransactPay's server-side Verify Order endpoint and grants credits only when the provider confirms all of the following:

- The verified order reference matches the server-created order.
- The provider status is `Successful` with status ID `5`.
- The verified order amount matches the stored amount in NGN minor units.
- The verified currency is `NGN`.

The signed-in customer can also request a fresh status check from the Plans & credits screen. Duplicate webhook deliveries and simultaneous status checks cannot grant the same order twice.

## 3. Configure the commercial catalogue

Set `BILLING_PLANS_JSON` to a JSON array. Prices are expressed in kobo (minor NGN units), not naira.

Example structure (replace the illustrative values with approved commercial terms):

```json
[
  {
    "id": "starter",
    "name": "Starter",
    "description": "A starter credit pack",
    "amountMinor": 250000,
    "credits": 100
  },
  {
    "id": "creator-month",
    "name": "Creator",
    "description": "Credits with 30-day access",
    "amountMinor": 750000,
    "credits": 400,
    "durationDays": 30
  }
]
```

The server validates plan IDs, prices, credit quantities and optional duration. The browser submits only a plan ID; it cannot choose the amount or the number of credits.

- `amountMinor`: positive integer in kobo. For example, `250000` is ₦2,500.
- `credits`: positive integer credit grant.
- `durationDays`: optional access window. If present, access extends from the later of now or the existing expiry. AI credit consumption is blocked after the window expires. If omitted, the plan grants credits without adding a new expiry.

No default catalogue is shipped because the owner has not approved the actual plan prices or credit allowances.

## 4. Enable AI credit charging

Set:

```env
BILLING_ENFORCE_CREDITS=true
```

One successfully generated AI conversation consumes one credit. A failed provider response or invalid generated project triggers an idempotent credit refund. Existing per-user generation rate limiting remains active.

Keep this flag false while testing the payment integration and catalogue. Turn it on only after a successful end-to-end Test-mode payment and credit reconciliation.

## 5. Data and security model

- Billing orders are created by the server before checkout begins.
- User entitlements and the credit ledger are written with Firestore transactions.
- Purchase ledger entries are idempotent by order reference.
- Usage entries are recorded server-side; client Firestore rules do not permit billing writes.
- The UI reads the catalogue, balance, payment status and ledger through authenticated API routes.
- Card details are entered only on TransactPay's hosted checkout. This application does not collect or store card numbers or CVV.

## 6. Current billing behavior

This release supports prepaid credit purchases and optional fixed-duration access windows. It does **not** implement automatic recurring card charges or unattended subscription renewals. Customers must complete a new hosted checkout to purchase another plan or extend access.
