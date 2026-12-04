import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createOrderReference, createPaymentAmount, getBillingPlans,
  createTransactPayPaymentLink, verifyTransactPayOrder, isPaymentMatch,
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

test('payment references and NGN major-unit amount conversion are safe', () => {
  assert.match(createOrderReference(), /^CS-[A-F0-9]{32}$/);
  assert.equal(createPaymentAmount(125050), 1250.5);
  assert.throws(() => createPaymentAmount(0), /INVALID_PAYMENT_AMOUNT/);
  assert.throws(() => createPaymentAmount(1.5), /INVALID_PAYMENT_AMOUNT/);
});

test('hosted checkout uses server-generated NGN order details and validates provider redirect', async () => {
  const previous = {
    key: process.env.TRANSACTPAY_PUBLIC_KEY,
    base: process.env.TRANSACTPAY_API_BASE_URL,
  };
  process.env.TRANSACTPAY_PUBLIC_KEY = 'test-public';
  process.env.TRANSACTPAY_API_BASE_URL = 'https://payment-api-service.transactpay.ai';
  try {
    let requestBody: Record<string, unknown> | undefined;
    const result = await createTransactPayPaymentLink({
      reference: 'CS-REFERENCE', amountMinor: 99000, description: 'Starter credits',
      email: 'buyer@example.com', firstName: 'Test', lastName: 'Buyer', mobile: '+2348012345678',
      redirectUrl: 'https://studio.example.com/billing/return',
    }, async (_input, init) => {
      requestBody = JSON.parse(String(init?.body)) as Record<string, unknown>;
      return new Response(JSON.stringify({
        isSuccess: true, redirectUrl: 'https://payment-link.transactpay.ai/payment/checkout/CS-REFERENCE', orderId: 42,
      }), { status: 200, headers: { 'Content-Type': 'application/json' } });
    });
    assert.equal(result.orderId, '42');
    assert.equal((requestBody?.order as Record<string, unknown>).amount, 990);
    assert.equal((requestBody?.order as Record<string, unknown>).currency, 'NGN');
    assert.equal((requestBody?.order as Record<string, unknown>).reference, 'CS-REFERENCE');
  } finally {
    if (previous.key === undefined) delete process.env.TRANSACTPAY_PUBLIC_KEY; else process.env.TRANSACTPAY_PUBLIC_KEY = previous.key;
    if (previous.base === undefined) delete process.env.TRANSACTPAY_API_BASE_URL; else process.env.TRANSACTPAY_API_BASE_URL = previous.base;
  }
});

test('provider verification only accepts matching successful NGN orders', async () => {
  const previous = {
    key: process.env.TRANSACTPAY_SECRET_KEY,
    base: process.env.TRANSACTPAY_API_BASE_URL,
  };
  process.env.TRANSACTPAY_SECRET_KEY = 'test-secret';
  process.env.TRANSACTPAY_API_BASE_URL = 'https://payment-api-service.transactpay.ai';
  try {
    const verified = await verifyTransactPayOrder('CS-REFERENCE', async (_input, init) => {
      assert.equal((JSON.parse(String(init?.body)) as Record<string, unknown>).reference, 'CS-REFERENCE');
      return new Response(JSON.stringify({ data: {
        orderReference: 'CS-REFERENCE', statusId: 5, status: 'Successful',
        orderAmount: 990, currencyName: 'NGN', paymentReference: 'TP-123',
      }, status: 'success' }), { status: 200 });
    });
    assert.equal(verified.status, 'successful');
    assert.equal(isPaymentMatch({ reference: 'CS-REFERENCE', amountMinor: 99000, currency: 'NGN' }, verified), true);
    assert.equal(isPaymentMatch({ reference: 'CS-REFERENCE', amountMinor: 99001, currency: 'NGN' }, verified), false);
    assert.equal(isPaymentMatch({ reference: 'CS-OTHER', amountMinor: 99000, currency: 'NGN' }, verified), false);
    await assert.rejects(
      verifyTransactPayOrder('CS-REFERENCE', async () => new Response(JSON.stringify({
        data: { orderReference: 'SPOOFED', statusId: 5, status: 'Successful', orderAmount: 990, currencyName: 'NGN' },
      }), { status: 200 })),
      /TRANSACTPAY_REFERENCE_MISMATCH/,
    );
  } finally {
    if (previous.key === undefined) delete process.env.TRANSACTPAY_SECRET_KEY; else process.env.TRANSACTPAY_SECRET_KEY = previous.key;
    if (previous.base === undefined) delete process.env.TRANSACTPAY_API_BASE_URL; else process.env.TRANSACTPAY_API_BASE_URL = previous.base;
  }
});
