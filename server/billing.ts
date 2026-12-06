import { randomUUID, createHmac, timingSafeEqual } from 'node:crypto';
import { z } from 'zod';

const planSchema = z.object({
  id: z.string().regex(/^[a-z0-9][a-z0-9_-]{1,39}$/),
  name: z.string().trim().min(2).max(60),
  description: z.string().trim().min(2).max(240),
  amountMinor: z.number().int().positive().max(100_000_000),
  credits: z.number().int().positive().max(1_000_000),
  durationDays: z.number().int().positive().max(3_650).optional(),
}).strict();

export type BillingPlan = z.infer<typeof planSchema>;
export type ProviderPaymentStatus = 'pending' | 'successful' | 'failed' | 'reversed';

export type VerifiedOrder = {
  reference: string;
  status: ProviderPaymentStatus;
  statusId: number;
  amountMinor: number;
  currency: string;
  paymentReference?: string;
};

type ProviderResponse = Record<string, unknown>;

function providerBaseUrl(): string {
  const key = process.env.BACHS_API_KEY;
  if (!key) throw new Error('BACHS_API_KEY_NOT_CONFIGURED');
  return key.startsWith('sk_sandbox_') ? 'https://sandbox-api.bachs.io' : 'https://api.bachs.io';
}

async function providerRequest(path: string, method: 'GET' | 'POST', body?: Record<string, unknown>, fetcher: typeof fetch = fetch): Promise<ProviderResponse> {
  const key = process.env.BACHS_API_KEY;
  if (!key) throw new Error('BACHS_API_KEY_NOT_CONFIGURED');
  const response = await fetcher(providerBaseUrl() + path, {
    method,
    headers: { Authorization: 'Bearer ' + key, Accept: 'application/json', ...(body ? { 'Content-Type': 'application/json' } : {}) },
    ...(body ? { body: JSON.stringify(body) } : {}),
    signal: AbortSignal.timeout(15_000),
  });
  const result = await response.json().catch(() => ({})) as ProviderResponse;
  if (!response.ok) {
    const detail = typeof result.detail === 'string' ? result.detail.slice(0, 200) : 'Bachs request failed.';
    throw new Error('BACHS_HTTP_' + response.status + ': ' + detail);
  }
  return result;
}

export function getBillingPlans(raw = process.env.BILLING_PLANS_JSON ?? ''): BillingPlan[] {
  if (!raw.trim()) return [];
  let value: unknown;
  try { value = JSON.parse(raw); } catch { throw new Error('BILLING_PLANS_JSON_INVALID'); }
  const parsed = z.array(planSchema).min(1).max(12).safeParse(value);
  if (!parsed.success) throw new Error('BILLING_PLANS_JSON_INVALID');
  const ids = new Set<string>();
  for (const plan of parsed.data) {
    if (ids.has(plan.id)) throw new Error('BILLING_PLAN_IDS_MUST_BE_UNIQUE');
    ids.add(plan.id);
  }
  return parsed.data;
}

export function createOrderReference(): string {
  return 'CS-' + randomUUID().replaceAll('-', '').toUpperCase();
}

export function createPaymentAmount(amountMinor: number): string {
  if (!Number.isSafeInteger(amountMinor) || amountMinor < 1) throw new Error('INVALID_PAYMENT_AMOUNT');
  return (amountMinor / 100).toFixed(2);
}

export async function createBachsCheckout(input: {
  reference: string;
  amountMinor: number;
  description: string;
  email: string;
  firstName: string;
  lastName: string;
  redirectUrl: string;
}, fetcher: typeof fetch = fetch): Promise<{ redirectUrl: string; checkoutId: string }> {
  const response = await providerRequest('/v1/checkout-sessions', 'POST', {
    pricing: { currency: 'NGN', amount: createPaymentAmount(input.amountMinor) },
    customer: { email: input.email, name: input.firstName + ' ' + input.lastName },
    success_url: input.redirectUrl,
    cancel_url: input.redirectUrl,
    reference: input.reference,
    metadata: { order_reference: input.reference, description: input.description },
    payment_method_types: ['NGN_CARD', 'NGN_BANK_TRANSFER'],
  }, fetcher);
  const checkoutId = typeof response.checkout_id === 'string' ? response.checkout_id : '';
  const redirect = typeof response.checkout_url === 'string' ? response.checkout_url : '';
  if (!checkoutId || !redirect) throw new Error('BACHS_CHECKOUT_RESPONSE_INVALID');
  const url = new URL(redirect);
  if (url.protocol !== 'https:' || !['checkout.bachs.io', 'sandbox-checkout.bachs.io'].includes(url.hostname)) {
    throw new Error('BACHS_CHECKOUT_URL_INVALID');
  }
  return { redirectUrl: url.toString(), checkoutId };
}

export async function verifyBachsCheckout(checkoutId: string, fetcher: typeof fetch = fetch): Promise<VerifiedOrder> {
  const response = await providerRequest('/v1/checkout-sessions/' + encodeURIComponent(checkoutId), 'GET', undefined, fetcher);
  const reference = typeof response.reference === 'string' ? response.reference : '';
  const status = typeof response.payment_status === 'string' ? response.payment_status.toLowerCase() : '';
  const amount = Number(response.amount);
  const currency = typeof response.currency === 'string' ? response.currency.toUpperCase() : '';
  if (!reference || !Number.isFinite(amount) || amount < 0 || !currency) throw new Error('BACHS_VERIFICATION_RESPONSE_INVALID');
  let paymentStatus: ProviderPaymentStatus = 'pending';
  if (response.status === 'completed' && status === 'succeeded') paymentStatus = 'successful';
  else if (status === 'failed' || status === 'canceled' || response.status === 'expired' || response.status === 'cancelled') paymentStatus = 'failed';
  const charge = response.charge && typeof response.charge === 'object' ? response.charge as Record<string, unknown> : {};
  const paymentReference = typeof charge.payment_id === 'string' ? charge.payment_id : undefined;
  return {
    reference,
    status: paymentStatus,
    statusId: paymentStatus === 'successful' ? 1 : paymentStatus === 'failed' ? 2 : 0,
    amountMinor: Math.round(amount * 100),
    currency,
    ...(paymentReference ? { paymentReference } : {}),
  };
}

export function verifyBachsWebhook(rawBody: string | Buffer, timestampHeader: string | undefined, signatureHeader: string | undefined, secret = process.env.BACHS_WEBHOOK_SECRET ?? '', now = Date.now()): boolean {
  if (!secret || !timestampHeader || !signatureHeader || !/^\d+$/.test(timestampHeader)) return false;
  const timestamp = Number(timestampHeader);
  if (!Number.isSafeInteger(timestamp) || Math.abs(Math.floor(now / 1000) - timestamp) > 300) return false;
  const expected = createHmac('sha256', secret).update(timestampHeader + '.').update(rawBody).digest('hex');
  const candidates = signatureHeader.split(',').map(part => part.trim()).filter(Boolean).flatMap(part => {
    if (part.startsWith('v1=')) return [part.slice(3)];
    if (/^[a-f0-9]{64}$/i.test(part)) return [part];
    return [];
  });
  return candidates.some(candidate => {
    if (!/^[a-f0-9]{64}$/i.test(candidate)) return false;
    const actual = Buffer.from(candidate, 'hex');
    const wanted = Buffer.from(expected, 'hex');
    return actual.length === wanted.length && timingSafeEqual(actual, wanted);
  });
}

export function isPaymentMatch(order: { reference: string; amountMinor: number; currency: string }, verified: VerifiedOrder): boolean {
  return verified.reference === order.reference &&
    verified.status === 'successful' &&
    verified.amountMinor === order.amountMinor &&
    verified.currency === order.currency;
}
