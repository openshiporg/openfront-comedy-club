import { handleWebhookFunction } from '../../integrations/payment/stripe';
import { verifyAndFinalize } from './checkout';
import { settleCheckCard } from './checkPay';

/** Signed (raw-byte) Stripe webhook with a durable, deduplicated inbox. Settlement re-reads the provider, never trusts the payload. */
export async function handlePaymentWebhook(context: any, rawBody: string, headers: Record<string, string>) {
  if (!process.env.STRIPE_SECRET_KEY) throw new Error('Stripe is not configured');
  const verified = await handleWebhookFunction({ event: null, headers, rawBody });
  const event = verified.event as any;
  // the event mode must match the key mode (test events never settle on a live key and the reverse)
  if (Boolean(event.livemode) !== process.env.STRIPE_SECRET_KEY.startsWith('sk_live_')) throw new Error('Stripe event mode does not match the configured key');
  const db = context.prisma;
  const eventKey = `pp_stripe:${event.id}`;
  const inbox = await db.paymentWebhookEvent.upsert({ where: { eventKey }, update: {}, create: { eventKey, providerCode: 'pp_stripe', providerEventId: event.id, eventType: event.type, status: 'received', payload: { id: event.id, type: event.type, resourceId: (verified.resource as any)?.id }, attempts: 0 } });
  if (['processed', 'ignored'].includes(inbox.status)) return { success: true, status: inbox.status, duplicate: true };
  await db.paymentWebhookEvent.update({ where: { id: inbox.id }, data: { attempts: { increment: 1 } } });
  const done = async (status: 'processed' | 'ignored' | 'failed', error = '') => {
    await db.paymentWebhookEvent.update({ where: { id: inbox.id }, data: { status, error, processedAt: status === 'failed' ? null : new Date() } });
    // Stripe retries anything but a 2xx. A verified event that is recorded here is answered 200 even when it needs a person to look at it; retrying cannot change it.
    return { success: true, status };
  };
  if (event.type === 'charge.refunded') return done('ignored', 'Covered by the refund events for the same refund');
  if (event.type.startsWith('refund.')) { const r = await reconcileRefundEvent(db, verified.resource as any); return done(r.status, r.error); }
  if (event.type !== 'payment_intent.succeeded') return done('ignored');
  {
    // One Stripe account can take payments for more than this store (another storefront, an invoice, the Stripe dashboard). A payment this store did not start is not an error.
    const meta = (verified.resource as any)?.metadata || {};
    const started = meta.checkPaymentId ? await db.payment.findUnique({ where: { id: meta.checkPaymentId }, select: { id: true } }) : meta.orderId ? await db.ticketOrder.findUnique({ where: { id: meta.orderId }, select: { id: true } }) : null;
    if (!started) return done('ignored', 'Payment was not started by this store');
  }
  try {
    const intent = verified.resource as any;
    const checkPaymentId = intent?.metadata?.checkPaymentId;
    if (checkPaymentId) {
      const payment = await db.payment.findUnique({ where: { id: checkPaymentId } });
      if (intent?.status !== 'succeeded' || !payment?.checkId || payment.providerPaymentId !== intent.id) throw new Error('Payment does not match the check');
      const result = await settleCheckCard(context, payment.id);
      if (result.status !== 'paid') throw new Error('Check not settled: ' + result.status);
      await db.paymentWebhookEvent.update({ where: { id: inbox.id }, data: { status: 'processed', paymentId: payment.id, processedAt: new Date(), error: '' } });
      return { success: true, status: 'processed' };
    }
    const orderId = intent?.metadata?.orderId;
    if (intent?.status !== 'succeeded' || !orderId) throw new Error('Order correlation missing');
    const order = await db.ticketOrder.findUnique({ where: { id: orderId }, include: { paymentCollection: { include: { paymentSessions: true } } } });
    const session = order?.paymentCollection?.paymentSessions?.find((s: any) => s.isSelected);
    if (!order || session?.data?.paymentIntentId !== intent.id) throw new Error('Payment does not match the order');
    const result = order.status === 'paid' ? { status: 'paid' } : await verifyAndFinalize(context, order);
    if (result.status !== 'paid') throw new Error('Order not settled: ' + result.status);
    const payment = await db.payment.findUnique({ where: { idempotencyKey: 'pay:' + order.id } });
    await db.paymentWebhookEvent.update({ where: { id: inbox.id }, data: { status: 'processed', paymentId: payment?.id || null, processedAt: new Date(), error: '' } });
    return { success: true, status: 'processed' };
  } catch (error) {
    await db.paymentWebhookEvent.update({ where: { id: inbox.id }, data: { status: 'failed', error: 'Settlement failed; retry the verified event or reconcile manually' } });
    throw error;
  }
}

/** A refund event is matched to the refund this store sent (by Stripe refund id, or by the key the store put on it, which exists before Stripe answers). */
export async function reconcileRefundEvent(db: any, refund: any): Promise<{ status: 'processed' | 'ignored' | 'failed'; error: string }> {
  const key = refund?.metadata?.restaurantRefundKey;
  const local = refund?.id ? await db.refund.findFirst({ where: { OR: [{ providerRefundId: refund.id }, ...(key ? [{ idempotencyKey: key }] : [])] } }) : null;
  if (local) {
    const lost = ['failed', 'canceled'].includes(refund.status) && local.status === 'succeeded';
    return lost ? { status: 'failed', error: 'Stripe reports this refund did not reach the customer, but the order shows it as refunded. Review the order' } : { status: 'processed', error: '' };
  }
  const payment = refund?.payment_intent ? await db.payment.findFirst({ where: { providerPaymentId: String(refund.payment_intent) }, select: { id: true } }) : null;
  if (!payment) return { status: 'ignored', error: 'Refund is for a payment this store did not take' };
  return { status: 'failed', error: 'Refund was sent from Stripe, not from this product. The tickets are still valid here; refund the order here or review it' };
}
