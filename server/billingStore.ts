import { GoogleAuth } from 'google-auth-library';
import { randomUUID } from 'node:crypto';

export type StoredBillingOrder = {
  reference: string;
  ownerUid: string;
  planId: string;
  amountMinor: number;
  currency: 'NGN';
  credits: number;
  durationDays?: number;
  status: 'pending' | 'paid' | 'failed' | 'reversed' | 'provider_error';
  createdAt: string;
  updatedAt: string;
  redirectUrl?: string;
  providerOrderId?: string;
  paymentReference?: string;
  verifiedAt?: string;
};

export type BillingEntitlement = {
  creditsBalance: number;
  activePlanId?: string;
  activeUntil?: string;
  updatedAt: string;
};

type FirestoreDocument = { name: string; updateTime?: string; fields?: Record<string, Record<string, unknown>> };
const auth = new GoogleAuth({ scopes: ['https://www.googleapis.com/auth/datastore'] });

function projectId() {
  const value = process.env.FIREBASE_PROJECT_ID || process.env.GOOGLE_CLOUD_PROJECT;
  if (!value) throw new Error('FIREBASE_NOT_CONFIGURED');
  return value;
}
function baseUrl() {
  const base = process.env.FIRESTORE_EMULATOR_HOST
    ? (process.env.FIRESTORE_EMULATOR_HOST.startsWith('http://') ? process.env.FIRESTORE_EMULATOR_HOST : 'http://' + process.env.FIRESTORE_EMULATOR_HOST)
    : 'https://firestore.googleapis.com';
  return base.replace(/\/+$/, '') + '/v1/projects/' + encodeURIComponent(projectId()) + '/databases/(default)/documents';
}
async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  if (process.env.NODE_ENV === 'production' && process.env.FIRESTORE_EMULATOR_HOST) throw new Error('FIRESTORE_EMULATOR_FORBIDDEN_IN_PRODUCTION');
  let authorization = 'Bearer owner';
  if (!(process.env.FIRESTORE_EMULATOR_HOST && process.env.NODE_ENV !== 'production')) {
    const client = await auth.getClient();
    const token = await client.getAccessToken();
    if (!token.token) throw new Error('FIRESTORE_SERVICE_IDENTITY_UNAVAILABLE');
    authorization = 'Bearer ' + token.token;
  }
  const response = await fetch(baseUrl() + path, {
    ...init,
    headers: { Authorization: authorization, 'Content-Type': 'application/json', ...init.headers },
    signal: init.signal ?? AbortSignal.timeout(15_000),
  });
  if (!response.ok) {
    const body = await response.json().catch(() => ({})) as { error?: { message?: string } };
    const error = new Error(body.error?.message ?? 'Billing storage request failed (' + response.status + ').');
    Object.assign(error, { status: response.status });
    throw error;
  }
  if (response.status === 204 || init.method === 'DELETE') return null as T;
  const raw = await response.text();
  return (raw ? JSON.parse(raw) : null) as T;
}
const orderPath = (reference: string) => '/billingOrders/' + encodeURIComponent(reference);
const entitlementPath = (uid: string) => '/users/' + encodeURIComponent(uid) + '/private/billingEntitlement';
const ledgerPath = (uid: string, id: string) => '/users/' + encodeURIComponent(uid) + '/private/billingLedger_' + encodeURIComponent(id);


const emulatorBillingLocks = new Map<string, Promise<void>>();
function isBillingEmulatorTest(): boolean {
  return process.env.NODE_ENV === 'test' && process.env.FIRESTORE_EMULATOR_TRANSACTION_FALLBACK === 'true' && Boolean(process.env.FIRESTORE_EMULATOR_HOST);
}
async function withBillingEmulatorLock<T>(uid: string, operation: () => Promise<T>): Promise<T> {
  const previous = emulatorBillingLocks.get(uid) ?? Promise.resolve();
  let release!: () => void;
  const current = new Promise<void>(resolve => { release = resolve; });
  emulatorBillingLocks.set(uid, current);
  await previous;
  try { return await operation(); }
  finally { release(); if (emulatorBillingLocks.get(uid) === current) emulatorBillingLocks.delete(uid); }
}
function documentResourceName(path: string): string {
  return 'projects/' + projectId() + '/databases/(default)/documents' + path;
}

function stringField(fields: Record<string, Record<string, unknown>> | undefined, key: string): string | undefined {
  const value = fields?.[key]?.stringValue ?? fields?.[key]?.timestampValue;
  return typeof value === 'string' ? value : undefined;
}
function numberField(fields: Record<string, Record<string, unknown>> | undefined, key: string): number {
  return Number(fields?.[key]?.integerValue ?? fields?.[key]?.doubleValue ?? 0);
}
function encodeOrder(order: StoredBillingOrder) {
  const fields: Record<string, unknown> = {
    reference: { stringValue: order.reference }, ownerUid: { stringValue: order.ownerUid },
    planId: { stringValue: order.planId }, amountMinor: { integerValue: String(order.amountMinor) },
    currency: { stringValue: order.currency }, credits: { integerValue: String(order.credits) },
    status: { stringValue: order.status }, createdAt: { timestampValue: order.createdAt },
    updatedAt: { timestampValue: order.updatedAt },
  };
  if (order.durationDays) fields.durationDays = { integerValue: String(order.durationDays) };
  if (order.redirectUrl) fields.redirectUrl = { stringValue: order.redirectUrl };
  if (order.providerOrderId) fields.providerOrderId = { stringValue: order.providerOrderId };
  if (order.paymentReference) fields.paymentReference = { stringValue: order.paymentReference };
  if (order.verifiedAt) fields.verifiedAt = { timestampValue: order.verifiedAt };
  return fields;
}
function decodeOrder(document: FirestoreDocument): StoredBillingOrder | null {
  const f = document.fields ?? {};
  const reference = stringField(f, 'reference');
  const ownerUid = stringField(f, 'ownerUid');
  const planId = stringField(f, 'planId');
  const currency = stringField(f, 'currency');
  const status = stringField(f, 'status');
  const createdAt = stringField(f, 'createdAt');
  const updatedAt = stringField(f, 'updatedAt');
  const amountMinor = numberField(f, 'amountMinor');
  const credits = numberField(f, 'credits');
  if (!reference || !ownerUid || !planId || currency !== 'NGN' ||
      !['pending','paid','failed','reversed','provider_error'].includes(status ?? '') ||
      !createdAt || !updatedAt || !Number.isSafeInteger(amountMinor) || amountMinor < 1 ||
      !Number.isSafeInteger(credits) || credits < 1) return null;
  const durationDays = numberField(f, 'durationDays');
  return {
    reference, ownerUid, planId, currency, status: status as StoredBillingOrder['status'],
    amountMinor, credits, createdAt, updatedAt,
    ...(durationDays > 0 ? { durationDays } : {}),
    ...(stringField(f, 'redirectUrl') ? { redirectUrl: stringField(f, 'redirectUrl') } : {}),
    ...(stringField(f, 'providerOrderId') ? { providerOrderId: stringField(f, 'providerOrderId') } : {}),
    ...(stringField(f, 'paymentReference') ? { paymentReference: stringField(f, 'paymentReference') } : {}),
    ...(stringField(f, 'verifiedAt') ? { verifiedAt: stringField(f, 'verifiedAt') } : {}),
  };
}
async function getDocument(path: string, transaction?: string): Promise<FirestoreDocument | null> {
  try {
    return await request<FirestoreDocument>(path + (transaction ? '?transaction=' + encodeURIComponent(transaction) : ''));
  } catch (error) {
    if (error instanceof Error && (error as Error & { status?: number }).status === 404) return null;
    throw error;
  }
}
async function beginTransaction(): Promise<string> {
  const result = await request<{ transaction: string }>(':beginTransaction', {
    method: 'POST', body: JSON.stringify({ options: { readWrite: {} } }),
  });
  return result.transaction;
}
async function rollback(transaction: string) {
  await request(':rollback', { method: 'POST', body: JSON.stringify({ transaction }) }).catch(() => undefined);
}

export async function createBillingOrder(order: StoredBillingOrder): Promise<void> {
  const name = 'projects/' + projectId() + '/databases/(default)/documents' + orderPath(order.reference);
  await request(':commit', { method: 'POST', body: JSON.stringify({ writes: [{ update: { name, fields: encodeOrder(order) }, currentDocument: { exists: false } }] }) });
}
export async function getBillingOrder(reference: string): Promise<StoredBillingOrder | null> {
  const document = await getDocument(orderPath(reference));
  return document ? decodeOrder(document) : null;
}
export async function updateBillingOrder(reference: string, patch: Partial<StoredBillingOrder>): Promise<void> {
  const current = await getBillingOrder(reference);
  if (!current) throw new Error('BILLING_ORDER_NOT_FOUND');
  const updated = { ...current, ...patch, updatedAt: new Date().toISOString() };
  const name = 'projects/' + projectId() + '/databases/(default)/documents' + orderPath(reference);
  await request(orderPath(reference), {
    method: 'PATCH', body: JSON.stringify({ name, fields: encodeOrder(updated) }),
  });
}
export async function getBillingEntitlement(uid: string): Promise<BillingEntitlement> {
  const document = await getDocument(entitlementPath(uid));
  const fields = document?.fields;
  const activePlanId = stringField(fields, 'activePlanId');
  const activeUntil = stringField(fields, 'activeUntil');
  return {
    creditsBalance: Math.max(0, numberField(fields, 'creditsBalance')),
    updatedAt: stringField(fields, 'updatedAt') ?? new Date(0).toISOString(),
    ...(activePlanId ? { activePlanId } : {}),
    ...(activeUntil ? { activeUntil } : {}),
  };
}


async function grantBillingOrderInEmulator(reference: string, paymentReference?: string): Promise<{ granted: boolean; creditsBalance: number }> {
  const initialOrder = await getBillingOrder(reference);
  if (!initialOrder) throw new Error('BILLING_ORDER_NOT_FOUND');
  return withBillingEmulatorLock(initialOrder.ownerUid, async () => {
    for (let attempt = 0; attempt < 4; attempt += 1) {
      const orderDoc = await getDocument(orderPath(reference));
      const order = orderDoc ? decodeOrder(orderDoc) : null;
      if (!order || !orderDoc) throw new Error('BILLING_ORDER_NOT_FOUND');
      if (order.status === 'paid') return { granted: false, creditsBalance: (await getBillingEntitlement(order.ownerUid)).creditsBalance };
      if (order.status !== 'pending') throw new Error('BILLING_ORDER_NOT_PAYABLE');
      const entitlementDoc = await getDocument(entitlementPath(order.ownerUid));
      const previousBalance = numberField(entitlementDoc?.fields, 'creditsBalance');
      const creditsBalance = previousBalance + order.credits;
      const now = new Date();
      const previousUntil = stringField(entitlementDoc?.fields, 'activeUntil');
      const previousUntilMs = previousUntil ? Date.parse(previousUntil) : 0;
      const durationDays = order.durationDays ?? 0;
      const activeUntil = durationDays ? new Date(Math.max(now.getTime(), Number.isFinite(previousUntilMs) ? previousUntilMs : 0) + durationDays * 86_400_000).toISOString() : undefined;
      const updatedOrder = { ...order, status: 'paid' as const, paymentReference, verifiedAt: now.toISOString(), updatedAt: now.toISOString() };
      const entitlementFields: Record<string, unknown> = { creditsBalance: { integerValue: String(creditsBalance) }, activePlanId: { stringValue: order.planId }, updatedAt: { timestampValue: now.toISOString() } };
      if (activeUntil) entitlementFields.activeUntil = { timestampValue: activeUntil };
      else if (previousUntil && Number.isFinite(previousUntilMs) && previousUntilMs <= now.getTime()) entitlementFields.activeUntil = { nullValue: 'NULL_VALUE' };
      const ledgerId = 'purchase_' + reference;
      const writes: Array<Record<string, unknown>> = [
        { update: { name: documentResourceName(orderPath(reference)), fields: encodeOrder(updatedOrder) }, updateMask: { fieldPaths: Object.keys(encodeOrder(updatedOrder)) }, currentDocument: orderDoc.updateTime ? { updateTime: orderDoc.updateTime } : { exists: true } },
        { update: { name: documentResourceName(entitlementPath(order.ownerUid)), fields: entitlementFields }, updateMask: { fieldPaths: Object.keys(entitlementFields) }, ...(!entitlementDoc ? { currentDocument: { exists: false } } : entitlementDoc.updateTime ? { currentDocument: { updateTime: entitlementDoc.updateTime } } : {}) },
        { update: { name: documentResourceName(ledgerPath(order.ownerUid, ledgerId)), fields: { id: { stringValue: ledgerId }, type: { stringValue: 'purchase' }, reference: { stringValue: reference }, amount: { integerValue: String(order.credits) }, createdAt: { timestampValue: now.toISOString() } } }, currentDocument: { exists: false } },
      ];
      try {
        await request(':commit', { method: 'POST', body: JSON.stringify({ writes }) });
        return { granted: true, creditsBalance };
      } catch (error) {
        if (error instanceof Error && (error as Error & { status?: number }).status === 409 && attempt < 3) continue;
        throw error;
      }
    }
    throw new Error('BILLING_TRANSACTION_CONFLICT');
  });
}

export async function grantVerifiedBillingOrder(reference: string, paymentReference?: string): Promise<{ granted: boolean; creditsBalance: number }> {
  if (isBillingEmulatorTest()) return grantBillingOrderInEmulator(reference, paymentReference);
  for (let attempt = 0; attempt < 4; attempt += 1) {
    const transaction = await beginTransaction();
    try {
      const orderDoc = await getDocument(orderPath(reference), transaction);
      const order = orderDoc ? decodeOrder(orderDoc) : null;
      if (!order) throw new Error('BILLING_ORDER_NOT_FOUND');
      if (order.status === 'paid') {
        await rollback(transaction);
        return { granted: false, creditsBalance: (await getBillingEntitlement(order.ownerUid)).creditsBalance };
      }
      if (order.status !== 'pending') throw new Error('BILLING_ORDER_NOT_PAYABLE');
      const entitlementDoc = await getDocument(entitlementPath(order.ownerUid), transaction);
      const previousBalance = numberField(entitlementDoc?.fields, 'creditsBalance');
      const creditsBalance = previousBalance + order.credits;
      const now = new Date();
      const previousUntil = stringField(entitlementDoc?.fields, 'activeUntil');
      const previousUntilMs = previousUntil ? Date.parse(previousUntil) : 0;
      const durationDays = order.durationDays ?? 0;
      const activeUntil = durationDays
        ? new Date(Math.max(now.getTime(), Number.isFinite(previousUntilMs) ? previousUntilMs : 0) + durationDays * 86_400_000).toISOString()
        : undefined;
      const orderName = 'projects/' + projectId() + '/databases/(default)/documents' + orderPath(reference);
      const entitlementName = 'projects/' + projectId() + '/databases/(default)/documents' + entitlementPath(order.ownerUid);
      const ledgerId = 'purchase_' + reference;
      const ledgerName = 'projects/' + projectId() + '/databases/(default)/documents' + ledgerPath(order.ownerUid, ledgerId);
      const updatedOrder = {
        ...order, status: 'paid' as const, paymentReference,
        verifiedAt: now.toISOString(), updatedAt: now.toISOString(),
      };
      const entitlementFields: Record<string, unknown> = {
        creditsBalance: { integerValue: String(creditsBalance) },
        activePlanId: { stringValue: order.planId },
        updatedAt: { timestampValue: now.toISOString() },
      };
      if (activeUntil) entitlementFields.activeUntil = { timestampValue: activeUntil };
      else if (previousUntil && Number.isFinite(previousUntilMs) && previousUntilMs <= now.getTime()) entitlementFields.activeUntil = { nullValue: 'NULL_VALUE' };
      const writes: Array<Record<string, unknown>> = [
        { update: { name: orderName, fields: encodeOrder(updatedOrder) }, updateMask: { fieldPaths: Object.keys(encodeOrder(updatedOrder)) } },
        {
          update: { name: entitlementName, fields: entitlementFields },
          updateMask: { fieldPaths: Object.keys(entitlementFields) },
          ...(!entitlementDoc ? { currentDocument: { exists: false } } : {}),
        },
        {
          update: { name: ledgerName, fields: {
            id: { stringValue: ledgerId }, type: { stringValue: 'purchase' },
            reference: { stringValue: reference }, amount: { integerValue: String(order.credits) },
            createdAt: { timestampValue: now.toISOString() },
          } },
          currentDocument: { exists: false },
        },
      ];
      await request(':commit', { method: 'POST', body: JSON.stringify({ transaction, writes }) });
      return { granted: true, creditsBalance };
    } catch (error) {
      await rollback(transaction);
      const status = error instanceof Error ? (error as Error & { status?: number }).status : undefined;
      if ((status === 409 || status === 404) && attempt < 3) continue;
      throw error;
    }
  }
  throw new Error('BILLING_TRANSACTION_CONFLICT');
}


async function consumeBillingCreditInEmulator(uid: string, reason: string): Promise<{ allowed: boolean; creditsBalance: number; ledgerId?: string }> {
  return withBillingEmulatorLock(uid, async () => {
    for (let attempt = 0; attempt < 4; attempt += 1) {
      const entitlementDoc = await getDocument(entitlementPath(uid));
      const balance = numberField(entitlementDoc?.fields, 'creditsBalance');
      const activeUntil = stringField(entitlementDoc?.fields, 'activeUntil');
      if (balance < 1 || Boolean(activeUntil && Date.parse(activeUntil) <= Date.now())) return { allowed: false, creditsBalance: Math.max(0, balance) };
      const now = new Date().toISOString();
      const ledgerId = 'usage_' + randomUUID();
      const entitlementFields = { creditsBalance: { integerValue: String(balance - 1) }, updatedAt: { timestampValue: now } };
      const writes: Array<Record<string, unknown>> = [
        { update: { name: documentResourceName(entitlementPath(uid)), fields: entitlementFields }, updateMask: { fieldPaths: Object.keys(entitlementFields) }, ...(entitlementDoc?.updateTime ? { currentDocument: { updateTime: entitlementDoc.updateTime } } : { currentDocument: { exists: false } }) },
        { update: { name: documentResourceName(ledgerPath(uid, ledgerId)), fields: { id: { stringValue: ledgerId }, type: { stringValue: 'usage' }, reason: { stringValue: reason.slice(0, 80) }, amount: { integerValue: '-1' }, createdAt: { timestampValue: now }, refunded: { booleanValue: false } } }, currentDocument: { exists: false } },
      ];
      try { await request(':commit', { method: 'POST', body: JSON.stringify({ writes }) }); return { allowed: true, creditsBalance: balance - 1, ledgerId }; }
      catch (error) { if (error instanceof Error && (error as Error & { status?: number }).status === 409 && attempt < 3) continue; throw error; }
    }
    throw new Error('BILLING_TRANSACTION_CONFLICT');
  });
}

export async function consumeBillingCredit(uid: string, reason: string): Promise<{ allowed: boolean; creditsBalance: number; ledgerId?: string }> {
  if (isBillingEmulatorTest()) return consumeBillingCreditInEmulator(uid, reason);
  const transaction = await beginTransaction();
  try {
    const entitlementDoc = await getDocument(entitlementPath(uid), transaction);
    const balance = numberField(entitlementDoc?.fields, 'creditsBalance');
    const activeUntil = stringField(entitlementDoc?.fields, 'activeUntil');
    const accessExpired = Boolean(activeUntil && Date.parse(activeUntil) <= Date.now());
    if (balance < 1 || accessExpired) {
      await rollback(transaction);
      return { allowed: false, creditsBalance: Math.max(0, balance) };
    }
    const now = new Date().toISOString();
    const ledgerId = 'usage_' + randomUUID();
    const entitlementName = 'projects/' + projectId() + '/databases/(default)/documents' + entitlementPath(uid);
    const ledgerName = 'projects/' + projectId() + '/databases/(default)/documents' + ledgerPath(uid, ledgerId);
    const fields = { creditsBalance: { integerValue: String(balance - 1) }, updatedAt: { timestampValue: now } };
    const writes: Array<Record<string, unknown>> = [
      { update: { name: entitlementName, fields }, updateMask: { fieldPaths: Object.keys(fields) }, ...(!entitlementDoc ? { currentDocument: { exists: false } } : {}) },
      { update: { name: ledgerName, fields: {
        id: { stringValue: ledgerId }, type: { stringValue: 'usage' },
        reason: { stringValue: reason.slice(0, 80) }, amount: { integerValue: '-1' },
        createdAt: { timestampValue: now }, refunded: { booleanValue: false },
      } }, currentDocument: { exists: false } },
    ];
    await request(':commit', { method: 'POST', body: JSON.stringify({ transaction, writes }) });
    return { allowed: true, creditsBalance: balance - 1, ledgerId };
  } catch (error) {
    await rollback(transaction);
    throw error;
  }
}


async function refundBillingCreditInEmulator(uid: string, ledgerId: string): Promise<boolean> {
  return withBillingEmulatorLock(uid, async () => {
    for (let attempt = 0; attempt < 4; attempt += 1) {
      const ledgerDoc = await getDocument(ledgerPath(uid, ledgerId));
      if (!ledgerDoc || stringField(ledgerDoc.fields, 'type') !== 'usage') throw new Error('BILLING_USAGE_LEDGER_NOT_FOUND');
      if (ledgerDoc.fields?.refunded?.booleanValue === true) return false;
      const entitlementDoc = await getDocument(entitlementPath(uid));
      const balance = numberField(entitlementDoc?.fields, 'creditsBalance');
      const now = new Date().toISOString();
      const entitlementFields = { creditsBalance: { integerValue: String(balance + 1) }, updatedAt: { timestampValue: now } };
      const ledgerFields = { refunded: { booleanValue: true }, refundedAt: { timestampValue: now } };
      const writes: Array<Record<string, unknown>> = [
        { update: { name: documentResourceName(entitlementPath(uid)), fields: entitlementFields }, updateMask: { fieldPaths: Object.keys(entitlementFields) }, ...(entitlementDoc?.updateTime ? { currentDocument: { updateTime: entitlementDoc.updateTime } } : { currentDocument: { exists: false } }) },
        { update: { name: documentResourceName(ledgerPath(uid, ledgerId)), fields: ledgerFields }, updateMask: { fieldPaths: Object.keys(ledgerFields) }, ...(ledgerDoc.updateTime ? { currentDocument: { updateTime: ledgerDoc.updateTime } } : { currentDocument: { exists: true } }) },
      ];
      try { await request(':commit', { method: 'POST', body: JSON.stringify({ writes }) }); return true; }
      catch (error) { if (error instanceof Error && (error as Error & { status?: number }).status === 409 && attempt < 3) continue; throw error; }
    }
    throw new Error('BILLING_TRANSACTION_CONFLICT');
  });
}

export async function refundBillingCredit(uid: string, ledgerId: string): Promise<boolean> {
  if (isBillingEmulatorTest()) return refundBillingCreditInEmulator(uid, ledgerId);
  const transaction = await beginTransaction();
  try {
    const ledgerDocument = await getDocument(ledgerPath(uid, ledgerId), transaction);
    if (!ledgerDocument || stringField(ledgerDocument.fields, 'type') !== 'usage') throw new Error('BILLING_USAGE_LEDGER_NOT_FOUND');
    if (ledgerDocument.fields?.refunded?.booleanValue === true) { await rollback(transaction); return false; }
    const entitlementDocument = await getDocument(entitlementPath(uid), transaction);
    const balance = numberField(entitlementDocument?.fields, 'creditsBalance');
    const now = new Date().toISOString();
    const entitlementName = 'projects/' + projectId() + '/databases/(default)/documents' + entitlementPath(uid);
    const ledgerName = 'projects/' + projectId() + '/databases/(default)/documents' + ledgerPath(uid, ledgerId);
    const entitlementFields = { creditsBalance: { integerValue: String(balance + 1) }, updatedAt: { timestampValue: now } };
    const ledgerFields = { refunded: { booleanValue: true }, refundedAt: { timestampValue: now } };
    const writes: Array<Record<string, unknown>> = [
      { update: { name: entitlementName, fields: entitlementFields }, updateMask: { fieldPaths: Object.keys(entitlementFields) }, ...(!entitlementDocument ? { currentDocument: { exists: false } } : {}) },
      { update: { name: ledgerName, fields: ledgerFields }, updateMask: { fieldPaths: Object.keys(ledgerFields) } },
    ];
    await request(':commit', { method: 'POST', body: JSON.stringify({ transaction, writes }) });
    return true;
  } catch (error) { await rollback(transaction); throw error; }
}

export type BillingLedgerEntry = {
  id: string; type: 'purchase' | 'usage'; amount: number; createdAt: string;
  reference?: string; reason?: string; refunded: boolean;
};

export async function listBillingLedger(uid: string, limit = 25): Promise<BillingLedgerEntry[]> {
  const documents: FirestoreDocument[] = [];
  let pageToken: string | undefined;
  // Firestore may paginate collection results even when pageSize is supplied.
  // Read every page before sorting so recent activity is not silently omitted.
  for (let page = 0; page < 20; page += 1) {
    const query = '?pageSize=1000' + (pageToken ? '&pageToken=' + encodeURIComponent(pageToken) : '');
    const result = await request<{ documents?: FirestoreDocument[]; nextPageToken?: string }>(
      '/users/' + encodeURIComponent(uid) + '/private' + query,
    );
    documents.push(...(result.documents ?? []));
    pageToken = result.nextPageToken;
    if (!pageToken) break;
    if (page === 19) throw new Error('BILLING_LEDGER_PAGE_LIMIT_EXCEEDED');
  }

  return documents.flatMap(document => {
    if (!document.name.includes('/billingLedger_')) return [];
    const fields = document.fields ?? {};
    const id = stringField(fields, 'id') ?? document.name.split('/').pop() ?? '';
    const type = stringField(fields, 'type');
    const createdAt = stringField(fields, 'createdAt');
    const amount = numberField(fields, 'amount');
    if (!id || (type !== 'purchase' && type !== 'usage') || !createdAt || !Number.isSafeInteger(amount)) return [];
    const reference = stringField(fields, 'reference');
    const reason = stringField(fields, 'reason');
    return [{ id, type: type as 'purchase' | 'usage', amount, createdAt, refunded: fields.refunded?.booleanValue === true, ...(reference ? { reference } : {}), ...(reason ? { reason } : {}) }];
  }).sort((left, right) => Date.parse(right.createdAt) - Date.parse(left.createdAt)).slice(0, Math.max(1, Math.min(100, limit)));
}
