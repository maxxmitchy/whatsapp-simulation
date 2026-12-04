import type { FirebaseSession } from './firebaseRest';
import { getFreshIdToken } from './firebaseRest';

export type BillingPlan = {
  id: string;
  name: string;
  description: string;
  amountMinor: number;
  currency: 'NGN';
  credits: number;
  durationDays?: number;
};
export type BillingEntitlement = {
  creditsBalance: number;
  activePlanId?: string;
  activeUntil?: string;
  updatedAt: string;
  currency: 'NGN';
};
export type BillingLedgerEntry = { id: string; type: 'purchase' | 'usage'; amount: number; createdAt: string; reference?: string; reason?: string; refunded: boolean };
export type BillingOrderStatus = 'pending' | 'paid' | 'failed' | 'reversed' | 'provider_error' | 'successful';
export type BillingOrderResult = {
  reference: string;
  status: BillingOrderStatus;
  planId: string;
  amountMinor: number;
  currency: 'NGN';
  credits: number;
  entitlement?: BillingEntitlement;
};

async function billingRequest<T>(session: FirebaseSession, path: string, init: RequestInit = {}): Promise<T> {
  const token = await getFreshIdToken(session);
  const response = await fetch(path, {
    ...init,
    headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json', ...init.headers },
  });
  const body = await response.json().catch(() => ({})) as Record<string, unknown>;
  if (!response.ok) throw new Error(typeof body.message === 'string' ? body.message : typeof body.error === 'string' ? body.error : 'Billing request failed.');
  return body as T;
}

export async function loadBillingCatalog(session: FirebaseSession) {
  return billingRequest<{ currency: 'NGN'; plans: BillingPlan[] }>(session, '/api/billing/catalog');
}
export async function loadBillingEntitlement(session: FirebaseSession) {
  return billingRequest<BillingEntitlement>(session, '/api/billing/entitlement');
}
export async function startBillingCheckout(session: FirebaseSession, input: {
  planId: string; firstName: string; lastName: string; mobile: string;
}) {
  return billingRequest<{ reference: string; redirectUrl: string; status: 'pending' }>(session, '/api/billing/checkout', {
    method: 'POST', body: JSON.stringify(input),
  });
}
export async function loadBillingOrder(session: FirebaseSession, reference: string) {
  return billingRequest<BillingOrderResult>(session, '/api/billing/orders/' + encodeURIComponent(reference));
}

export async function loadBillingLedger(session: FirebaseSession) {
  return billingRequest<{ entries: BillingLedgerEntry[] }>(session, '/api/billing/ledger');
}
