import { randomUUID } from 'node:crypto';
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
  const value = process.env.TRANSACTPAY_API_BASE_URL;
  if (!value) throw new Error('TRANSACTPAY_API_BASE_URL_NOT_CONFIGURED');
  const url = new URL(value);
  if (url.protocol !== 'https:' || !/(^|\.)transactpay\.ai$/i.test(url.hostname)) {
    throw new Error('TRANSACTPAY_BASE_URL_INVALID');
  }
  return url.toString().replace(/\/$/, '');
}

function providerError(body: unknown): string {
  if (body && typeof body === 'object') {
    const value = body as Record<string, unknown>;
    if (typeof value.message === 'string') return value.message.slice(0, 200);
    if (typeof value.error === 'string') return value.error.slice(0, 200);
  }
  return 'TransactPay request failed.';
}

async function providerRequest(path: string, apiKey: string, body: Record<string, unknown>, fetcher: typeof fetch): Promise<ProviderResponse> {
  const response = await fetcher(providerBaseUrl() + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json', 'api-key': apiKey },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(15_000),
  });
  const result = await response.json().catch(() => ({})) as ProviderResponse;
  if (!response.ok) throw new Error('TRANSACTPAY_HTTP_' + response.status + ': ' + providerError(result));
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

export function createPaymentAmount(amountMinor: number): number {
  if (!Number.isSafeInteger(amountMinor) || amountMinor < 1) throw new Error('INVALID_PAYMENT_AMOUNT');
  return Number((amountMinor / 100).toFixed(2));
}

export async function createTransactPayPaymentLink(input: {
  reference: string;
  amountMinor: number;
  description: string;
  email: string;
  firstName: string;
  lastName: string;
  mobile: string;
  redirectUrl: string;
}, fetcher: typeof fetch = fetch): Promise<{ redirectUrl: string; orderId?: string }> {
  const apiKey = process.env.TRANSACTPAY_PUBLIC_KEY;
  if (!apiKey) throw new Error('TRANSACTPAY_PUBLIC_KEY_NOT_CONFIGURED');
  const response = await providerRequest('/payment/create', apiKey, {
    customer: {
      firstname: input.firstName,
      lastname: input.lastName,
      mobile: input.mobile,
      country: 'NG',
      email: input.email,
    },
    order: {
      amount: createPaymentAmount(input.amountMinor),
      reference: input.reference,
      description: input.description,
      currency: 'NGN',
    },
    payment: { RedirectUrl: input.redirectUrl },
  }, fetcher);

  const redirect = typeof response.redirectUrl === 'string'
    ? response.redirectUrl
    : typeof (response.data as Record<string, unknown> | undefined)?.redirectUrl === 'string'
      ? (response.data as Record<string, unknown>).redirectUrl as string
      : '';
  const success = response.isSuccess === true || response.status === 'success';
  if (!success || !redirect) throw new Error('TRANSACTPAY_PAYMENT_LINK_INVALID: ' + providerError(response));
  const url = new URL(redirect);
  if (url.protocol !== 'https:' || !/(^|\.)transactpay\.ai$/i.test(url.hostname)) {
    throw new Error('TRANSACTPAY_REDIRECT_URL_INVALID');
  }
  const orderId = typeof response.orderId === 'string' || typeof response.orderId === 'number'
    ? String(response.orderId)
    : undefined;
  return { redirectUrl: url.toString(), orderId };
}

export async function verifyTransactPayOrder(reference: string, fetcher: typeof fetch = fetch): Promise<VerifiedOrder> {
  const apiKey = process.env.TRANSACTPAY_SECRET_KEY;
  if (!apiKey) throw new Error('TRANSACTPAY_SECRET_KEY_NOT_CONFIGURED');
  const response = await providerRequest('/payment/order/verify', apiKey, { reference }, fetcher);
  const data = response.data && typeof response.data === 'object'
    ? response.data as Record<string, unknown>
    : response;
  const returnedReference = data.orderReference;
  if (returnedReference !== reference) throw new Error('TRANSACTPAY_REFERENCE_MISMATCH');
  const statusId = Number(data.statusId);
  const statusText = typeof data.status === 'string' ? data.status.toLowerCase() : '';
  const amount = Number(data.orderAmount);
  const currency = typeof data.currencyName === 'string' ? data.currencyName.toUpperCase() : '';
  if (!Number.isSafeInteger(statusId) || !Number.isFinite(amount) || amount < 0 || !currency) {
    throw new Error('TRANSACTPAY_VERIFICATION_RESPONSE_INVALID');
  }
  let status: ProviderPaymentStatus = 'pending';
  if (statusId === 5 && statusText === 'successful') status = 'successful';
  else if (statusId === 4 || statusText === 'failed') status = 'failed';
  else if (statusId === 6 || statusText === 'reversed') status = 'reversed';
  const paymentReference = typeof data.paymentReference === 'string' ? data.paymentReference : undefined;
  return {
    reference,
    status,
    statusId,
    amountMinor: Math.round(amount * 100),
    currency,
    ...(paymentReference ? { paymentReference } : {}),
  };
}

export function isPaymentMatch(order: { reference: string; amountMinor: number; currency: string }, verified: VerifiedOrder): boolean {
  return verified.reference === order.reference &&
    verified.status === 'successful' &&
    verified.amountMinor === order.amountMinor &&
    verified.currency === order.currency;
}
