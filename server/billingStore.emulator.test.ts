import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import test from 'node:test';
import {
  createBillingOrder, getBillingEntitlement, getBillingOrder,
  grantVerifiedBillingOrder, consumeBillingCredit, refundBillingCredit, listBillingLedger,
} from './billingStore';
import { createOrderReference } from './billing';

const enabled = process.env.RUN_BILLING_FIRESTORE_EMULATOR_TEST === 'true';

test('billing order, idempotent credit grant, usage and refund persist transactionally', { skip: !enabled, timeout: 45_000 }, async () => {
  const original = {
    host: process.env.FIRESTORE_EMULATOR_HOST,
    project: process.env.FIREBASE_PROJECT_ID,
    nodeEnv: process.env.NODE_ENV,
  };
  process.env.FIRESTORE_EMULATOR_HOST = process.env.FIRESTORE_EMULATOR_HOST || '127.0.0.1:8085';
  process.env.FIREBASE_PROJECT_ID = process.env.FIREBASE_PROJECT_ID || 'demo-conversation-studio';
  process.env.NODE_ENV = 'test';

  const uid = 'billing-emulator-' + randomUUID();
  const reference = createOrderReference();
  const usageLedgerIds: string[] = [];
  const base = (process.env.FIRESTORE_EMULATOR_HOST!.startsWith('http://') ? process.env.FIRESTORE_EMULATOR_HOST! : 'http://' + process.env.FIRESTORE_EMULATOR_HOST!);
  const docs = base.replace(/\/+$/, '') + '/v1/projects/' + process.env.FIREBASE_PROJECT_ID + '/databases/(default)/documents';
  const remove = async (path: string) => { await fetch(docs + path, { method: 'DELETE' }).catch(() => undefined); };

  try {
    const now = new Date().toISOString();
    await createBillingOrder({
      reference, ownerUid: uid, planId: 'emulator-plan', amountMinor: 25000,
      currency: 'NGN', credits: 10, status: 'pending', createdAt: now, updatedAt: now,
    });

    const concurrentGrants = await Promise.all(Array.from({ length: 8 }, () => grantVerifiedBillingOrder(reference, 'provider-payment-1')));
    assert.equal(concurrentGrants.filter(result => result.granted).length, 1);
    assert.ok(concurrentGrants.every(result => result.creditsBalance === 10));

    const duplicateGrant = await grantVerifiedBillingOrder(reference, 'provider-payment-1');
    assert.deepEqual(duplicateGrant, { granted: false, creditsBalance: 10 });
    assert.equal((await getBillingOrder(reference))?.status, 'paid');

    const concurrentUsage = await Promise.all(Array.from({ length: 15 }, (_, index) => consumeBillingCredit(uid, 'emulator_test_generation_' + index)));
    const allowedUsage = concurrentUsage.filter(result => result.allowed);
    assert.equal(allowedUsage.length, 10);
    assert.equal((await getBillingEntitlement(uid)).creditsBalance, 0);
    usageLedgerIds.push(...allowedUsage.map(result => result.ledgerId).filter((id): id is string => Boolean(id)));
    assert.equal(usageLedgerIds.length, 10);

    assert.equal(await refundBillingCredit(uid, usageLedgerIds[0]), true);
    assert.equal(await refundBillingCredit(uid, usageLedgerIds[0]), false);
    assert.equal((await getBillingEntitlement(uid)).creditsBalance, 1);

    const ledger = await listBillingLedger(uid, 25);
    assert.equal(ledger.length, 11);
    assert.ok(ledger.some(entry => entry.type === 'purchase' && entry.amount === 10));
    assert.equal(ledger.filter(entry => entry.type === 'usage' && entry.amount === -1).length, 10);
    assert.equal(ledger.filter(entry => entry.type === 'usage' && entry.refunded).length, 1);
  } finally {
    await remove('/billingOrders/' + reference);
    await remove('/users/' + uid + '/private/billingEntitlement');
    await remove('/users/' + uid + '/private/billingLedger_purchase_' + reference);
    for (const usageLedgerId of usageLedgerIds) await remove('/users/' + uid + '/private/billingLedger_' + usageLedgerId);
    if (original.host === undefined) delete process.env.FIRESTORE_EMULATOR_HOST; else process.env.FIRESTORE_EMULATOR_HOST = original.host;
    if (original.project === undefined) delete process.env.FIREBASE_PROJECT_ID; else process.env.FIREBASE_PROJECT_ID = original.project;
    if (original.nodeEnv === undefined) delete process.env.NODE_ENV; else process.env.NODE_ENV = original.nodeEnv;
  }
});
