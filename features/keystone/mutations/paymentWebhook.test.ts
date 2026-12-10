import test from 'node:test';
import assert from 'node:assert/strict';
import Stripe from 'stripe';
import { handlePaymentWebhook } from './paymentWebhook';
process.env.STRIPE_SECRET_KEY = 'sk_test_depth_local';
process.env.STRIPE_WEBHOOK_SECRET = 'whsec_depth_local';
const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);
const payload = (patch: any = {}) => JSON.stringify({ id: 'evt_depth', type: 'payment_intent.succeeded', livemode: false, data: { object: { id: 'pi_depth', status: 'succeeded', metadata: { orderId: 'o1' } } }, ...patch });
const headers = (raw: string) => ({ 'stripe-signature': stripe.webhooks.generateTestHeaderString({ payload: raw, secret: process.env.STRIPE_WEBHOOK_SECRET! }) });
test('bad or tampered signatures are refused before the database', async () => {
  await assert.rejects(() => handlePaymentWebhook({ prisma: {} }, payload(), { 'stripe-signature': 'invalid' }), /signature/);
  const raw = payload(); await assert.rejects(() => handlePaymentWebhook({ prisma: {} }, raw + ' ', headers(raw)), /signature/);
});
test('an event whose mode does not match the key mode is refused', async () => { const raw = payload({ livemode: true }); await assert.rejects(() => handlePaymentWebhook({ prisma: {} }, raw, headers(raw)), /does not match/); });
test('duplicates are acknowledged without reprocessing; other event types are ignored', async () => {
  const dup = { prisma: { paymentWebhookEvent: { upsert: async () => ({ id: 'i', status: 'processed' }) } } };
  const raw = payload(); assert.deepEqual(await handlePaymentWebhook(dup, raw, headers(raw)), { success: true, status: 'processed', duplicate: true });
  for (const type of ['payment_intent.created', 'charge.refunded']) {
    const updates: any[] = []; const ctx = { prisma: { paymentWebhookEvent: { upsert: async () => ({ id: 'i', status: 'received' }), update: async ({ data }: any) => { updates.push(data); return data; } } } };
    const r = payload({ type }); assert.deepEqual(await handlePaymentWebhook(ctx, r, headers(r)), { success: true, status: 'ignored' }); assert.equal(updates.at(-1).status, 'ignored');
  }
});
const inbox = (extra: any) => { const updates: any[] = []; return { updates, ctx: { prisma: { paymentWebhookEvent: { upsert: async () => ({ id: 'i', status: 'received' }), update: async ({ data }: any) => { updates.push(data); return data; } }, ...extra } } }; };
test('a payment this store did not start is acknowledged and ignored, so Stripe stops retrying it', async () => {
  for (const metadata of [{}, { orderId: 'elsewhere' }, { checkPaymentId: 'elsewhere' }]) {
    const { ctx, updates } = inbox({ ticketOrder: { findUnique: async () => null }, payment: { findUnique: async () => null } });
    const raw = payload({ data: { object: { id: 'pi_other_store', status: 'succeeded', metadata } } });
    assert.deepEqual(await handlePaymentWebhook(ctx, raw, headers(raw)), { success: true, status: 'ignored' }); assert.match(updates.at(-1).error, /not started by this store/);
  }
});
test('refund events are acknowledged: own refund processed, another store ignored, a refund sent from Stripe or lost at the bank kept for review', async () => {
  const event = (object: any) => payload({ type: 'refund.updated', data: { object } });
  const cases: [any, any, any, string, RegExp | null][] = [
    [{ id: 're_1', status: 'succeeded', payment_intent: 'pi_1' }, { status: 'succeeded' }, null, 'processed', null],
    [{ id: 're_new', status: 'pending', payment_intent: 'pi_1', metadata: { restaurantRefundKey: 'refund:k1' } }, { status: 'processing' }, null, 'processed', null],
    [{ id: 're_1', status: 'failed', payment_intent: 'pi_1' }, { status: 'succeeded' }, null, 'failed', /did not reach the customer/],
    [{ id: 're_x', status: 'succeeded', payment_intent: 'pi_elsewhere' }, null, null, 'ignored', /did not take/],
    [{ id: 're_dash', status: 'succeeded', payment_intent: 'pi_1' }, null, { id: 'p1' }, 'failed', /sent from Stripe/],
  ];
  for (const [object, local, payment, status, error] of cases) {
    const wheres: any[] = [];
    const { ctx, updates } = inbox({ refund: { findFirst: async ({ where }: any) => { wheres.push(where); return local; } }, payment: { findFirst: async () => payment } });
    const raw = event(object); assert.deepEqual(await handlePaymentWebhook(ctx, raw, headers(raw)), { success: true, status });
    assert.equal(updates.at(-1).status, status); if (error) assert.match(updates.at(-1).error, error);
    if (object.metadata) assert.deepEqual(wheres[0].OR, [{ providerRefundId: 're_new' }, { idempotencyKey: 'refund:k1' }]);
  }
});
test('payment for a different intent is rejected and recorded failed', async () => {
  const updates: any[] = [];
  const ctx = { prisma: { paymentWebhookEvent: { upsert: async () => ({ id: 'i', status: 'received' }), update: async ({ data }: any) => { updates.push(data); return data; } }, ticketOrder: { findUnique: async () => ({ id: 'o1', status: 'pending_payment', paymentCollection: { paymentSessions: [{ isSelected: true, data: { paymentIntentId: 'pi_other' } }] } }) } } };
  const raw = payload(); await assert.rejects(() => handlePaymentWebhook(ctx, raw, headers(raw)), /match/); assert.equal(updates.at(-1).status, 'failed');
});
