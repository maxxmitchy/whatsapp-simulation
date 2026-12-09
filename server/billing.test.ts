import assert from 'node:assert/strict';
import test from 'node:test';
import { createHmac } from 'node:crypto';
import {
  createOrderReference, createPaymentAmount, getBillingPlans,
  createBachsCheckout, verifyBachsCheckout, verifyBachsWebhook, isPaymentMatch,
} from './billing';

test('billing catalog requires explicit valid server-side commercial configuration', () => {
  assert.deepEqual(getBillingPlans(''), []);
  assert.throws(() => getBillingPlans('{bad json}'), /BILLING_PLANS_JSON_INVALID/);
  assert.throws(() => getBillingPlans(JSON.stringify([{ id: 'basic', name: 'Basic', description: 'Pack', amountMinor: 0, credits: 10 }])), /BILLING_PLANS_JSON_INVALID/);
  assert.throws(() => getBillingPlans(JSON.stringify([
    { id: 'basic', name: 'Basic', description: 'Pack', amountMinor: 50000, credits: 10 },
    { id: 'basic', name: 'Duplicate', description: 'Pack', amountMinor: 60000, credits: 20 },
  ])), /BILLING_PLAN_IDS_MUST_BE_UNIQUE/);
  assert.equal(getBillingPlans(JSON.stringify([
    { id: 'starter', name: 'Starter', description: 'A starter credit pack', amountMinor: 50000, credits: 25, durationDays: 30 },
  ]))[0]?.amountMinor, 50000);
});

test('payment references and NGN decimal-string amount conversion are safe', () => {
  assert.match(createOrderReference(), /^CS-[A-F0-9]{32}$/);
  assert.equal(createPaymentAmount(125050), '1250.50');
  assert.throws(() => createPaymentAmount(0), /INVALID_PAYMENT_AMOUNT/);
  assert.throws(() => createPaymentAmount(1.5), /INVALID_PAYMENT_AMOUNT/);
});

test('Bachs hosted checkout uses server-owned NGN pricing and validates checkout URL', async () => {
  const previous = process.env.BACHS_API_KEY;
  process.env.BACHS_API_KEY = 'sk_sandbox_test';
  try {
    let requestBody: Record<string, unknown> | undefined;
    let requestUrl = '';
    const result = await createBachsCheckout({
      reference: 'CS-REFERENCE', amountMinor: 99000, description: 'Starter credits',
      email: 'buyer@example.com', firstName: 'Test', lastName: 'Buyer',
      redirectUrl: 'https://studio.example.com/billing/return',
    }, async (input, init) => {
      requestUrl = String(input);
      requestBody = JSON.parse(String(init?.body)) as Record<string, unknown>;
      assert.equal(new Headers(init?.headers).get('Authorization'), 'Bearer sk_sandbox_test');
      return new Response(JSON.stringify({
        checkout_id: 'chk_test_123', checkout_url: 'https://checkout.bachs.io/c/test123', status: 'open',
      }), { status: 201, headers: { 'Content-Type': 'application/json' } });
    });
    assert.equal(requestUrl, 'https://sandbox-api.bachs.io/v1/checkout-sessions');
    assert.deepEqual(requestBody?.pricing, { currency: 'NGN', amount: '990.00' });
    assert.equal(requestBody?.reference, 'CS-REFERENCE');
    assert.equal(result.checkoutId, 'chk_test_123');
    assert.equal(result.redirectUrl, 'https://checkout.bachs.io/c/test123');
  } finally {
    if (previous === undefined) delete process.env.BACHS_API_KEY; else process.env.BACHS_API_KEY = previous;
  }
});

test('Bachs checkout verification only accepts matching completed NGN orders', async () => {
  const previous = process.env.BACHS_API_KEY;
  process.env.BACHS_API_KEY = 'sk_sandbox_test';
  try {
    const verified = await verifyBachsCheckout('chk_test_123', async (input, init) => {
      assert.equal(String(input), 'https://sandbox-api.bachs.io/v1/checkout-sessions/chk_test_123');
      assert.equal(init?.method, 'GET');
      return new Response(JSON.stringify({
        checkout_id: 'chk_test_123', status: 'completed', payment_status: 'succeeded',
        reference: 'CS-REFERENCE', amount: '990.00', currency: 'NGN',
        charge: { payment_id: 'pay_123', status: 'succeeded', amount: '990.00', currency: 'NGN' },
      }), { status: 200 });
    });
    assert.equal(verified.status, 'successful');
    assert.equal(isPaymentMatch({ reference: 'CS-REFERENCE', amountMinor: 99000, currency: 'NGN' }, verified), true);
    assert.equal(isPaymentMatch({ reference: 'CS-REFERENCE', amountMinor: 99001, currency: 'NGN' }, verified), false);
    assert.equal(isPaymentMatch({ reference: 'CS-OTHER', amountMinor: 99000, currency: 'NGN' }, verified), false);
  } finally {
    if (previous === undefined) delete process.env.BACHS_API_KEY; else process.env.BACHS_API_KEY = previous;
  }
});

test('Bachs webhook verification accepts current V2 and legacy signatures and rejects tampering/replays', () => {
  const rawBody = JSON.stringify({
    id: 'evt_test',
    type: 'checkout.completed',
    created_at: new Date().toISOString(),
    organization_id: 'org_test',
    data: { checkout_id: 'chk_test_123' },
  });
  const timestamp = String(Math.floor(Date.now() / 1000));
  const signature = createHmac('sha256', 'webhook-secret').update(timestamp + '.').update(rawBody).digest('hex');

  assert.equal(verifyBachsWebhook(rawBody, {
    'X-Bachs-Signature-V2': `t=${timestamp},v1=${signature}`,
  }, 'webhook-secret'), true);

  assert.equal(verifyBachsWebhook(rawBody, {
    'X-Bachs-Timestamp': timestamp,
    'X-Bachs-Signature': signature,
  }, 'webhook-secret'), true);

  assert.equal(verifyBachsWebhook(rawBody, {
    'X-Bachs-Signature-V2': `t=${timestamp},v1=${'0'.repeat(64)}`,
  }, 'webhook-secret'), false);

  assert.equal(verifyBachsWebhook(rawBody, {
    'X-Bachs-Signature-V2': `t=${Number(timestamp) - 600},v1=${signature}`,
  }, 'webhook-secret'), false);

  assert.equal(verifyBachsWebhook(rawBody + ' ', {
    'X-Bachs-Signature-V2': `t=${timestamp},v1=${signature}`,
  }, 'webhook-secret'), false);

  // A malformed V2 header must not fall back to a valid legacy signature.
  assert.equal(verifyBachsWebhook(rawBody, {
    'X-Bachs-Signature-V2': 'malformed',
    'X-Bachs-Timestamp': timestamp,
    'X-Bachs-Signature': signature,
  }, 'webhook-secret'), false);
});
