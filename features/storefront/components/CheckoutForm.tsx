'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import Script from 'next/script';
import { applyPromo, startCheckout, completeCheckout, abandonCheckout } from '../lib/actions';
import { price } from '../lib/format';
import { useShowTime } from './VenueTime';
import { btnPrimary, inputCls } from './ui';

declare global { interface Window { Stripe?: any } }

export function CheckoutForm({ holdKey, buyer }: { holdKey: string; buyer?: { name: string; email: string } | null }) {
  const router = useRouter();
  const showTime = useShowTime();
  const [hold, setHold] = React.useState<{ cartToken: string; expiresAt: string; ageRestriction: string; mixed?: boolean; summary?: { title: string; startsAt?: string; doorsAt?: string | null; room?: string; lines: { name: string; quantity: number; priceCents: number; feeCents: number; tables: string[] }[] } } | null>(null);
  const [left, setLeft] = React.useState(0);
  const [form, setForm] = React.useState({ name: buyer?.name || '', email: buyer?.email || '', phone: '', seatingRequest: '', occasion: '' });
  const [age, setAge] = React.useState(false);
  const [promo, setPromo] = React.useState('');
  const [promoMsg, setPromoMsg] = React.useState('');
  const [error, setError] = React.useState('');
  const [stage, setStage] = React.useState<'details' | 'pay'>('details');
  const [order, setOrder] = React.useState<{ orderNumber: string; orderSecret: string; clientSecret: string; publishableKey: string; totalCents: number } | null>(null);
  const [stripeReady, setStripeReady] = React.useState(false);
  const [released, setReleased] = React.useState(false);
  const [pending, start] = React.useTransition();
  const cardRef = React.useRef<HTMLDivElement>(null);
  const stripeRef = React.useRef<any>(null);
  const cardEl = React.useRef<any>(null);

  React.useEffect(() => {
    const raw = sessionStorage.getItem(`hold:${holdKey}`);
    if (raw) { const h = JSON.parse(raw); setHold(h); setLeft(Math.max(0, Math.floor((new Date(h.expiresAt).getTime() - Date.now()) / 1000))); }
  }, [holdKey]);
  React.useEffect(() => {
    if (!hold || stage === 'pay') return;
    const t = setInterval(() => setLeft(Math.max(0, Math.floor((new Date(hold.expiresAt).getTime() - Date.now()) / 1000))), 1000);
    return () => clearInterval(t);
  }, [hold, stage]);
  React.useEffect(() => {
    if (stage !== 'pay' || !order || !stripeReady || !cardRef.current || cardEl.current) return;
    stripeRef.current = window.Stripe(order.publishableKey);
    const accent = getComputedStyle(cardRef.current).getPropertyValue('--brand-accent').trim();
    const elements = stripeRef.current.elements({ clientSecret: order.clientSecret, appearance: { theme: 'night', variables: { colorPrimary: accent || '#d9a441', colorBackground: '#22161d', colorText: '#fbf7f9', borderRadius: '8px' } } });
    cardEl.current = elements.create('payment');
    cardEl.current.mount(cardRef.current);
    (stripeRef.current as any)._elements = elements;
  }, [stage, order, stripeReady]);

  if (!hold) return <p className="text-sm text-muted-foreground">This hold is not available in this browser. <a className="underline" href="/">Choose tickets again</a>.</p>;
  const mm = String(Math.floor(left / 60)).padStart(2, '0'), ss = String(left % 60).padStart(2, '0');
  const expired = stage === 'details' && left === 0;
  const needsAge = hold.ageRestriction !== 'all';
  const sum = hold.summary;
  const seatsCents = sum ? sum.lines.reduce((n, l) => n + l.quantity * l.priceCents, 0) : 0;
  const feesCents = sum ? sum.lines.reduce((n, l) => n + l.quantity * l.feeCents, 0) : 0;
  const steps = [['Tickets', 'done'], ['Details', stage === 'details' ? 'now' : 'done'], ['Payment', stage === 'pay' ? 'now' : 'next']] as const;

  const submitDetails = () => start(async () => {
    setError('');
    const r = await startCheckout({ holdKey, cartToken: hold.cartToken, customer: { name: form.name, email: form.email, phone: form.phone }, ageAttested: age, seatingRequest: form.seatingRequest, occasion: form.occasion });
    if (!r.ok) { setError(r.error); return; }
    sessionStorage.setItem(`order:${r.data.orderNumber}`, r.data.orderSecret);
    setOrder(r.data); setStage('pay');
  });
  const pay = () => start(async () => {
    setError('');
    const { error: stripeError } = await stripeRef.current.confirmPayment({ elements: stripeRef.current._elements, redirect: 'if_required', confirmParams: { return_url: window.location.origin + `/orders/${order!.orderNumber}#${order!.orderSecret}` } });
    if (stripeError && stripeError.type !== 'validation_error') {
      setError(stripeError.message || 'Payment failed');
      const a = await abandonCheckout(order!.orderNumber, order!.orderSecret);
      if (a.ok && ['cancelled'].includes(a.data.status)) { setError((stripeError.message || 'Payment failed') + ' Your hold was released.'); setReleased(true); }
      if (a.ok && a.data.status === 'paid') router.push(`/orders/${order!.orderNumber}#${order!.orderSecret}`);
      return;
    }
    if (stripeError) return;
    const c = await completeCheckout(order!.orderNumber, order!.orderSecret);
    if (!c.ok) { setError(c.error); return; }
    router.push(`/orders/${order!.orderNumber}#${order!.orderSecret}`);
  });

  return (
    <div className="space-y-6">
      <Script src="https://js.stripe.com/v3/" onLoad={() => setStripeReady(true)} onReady={() => setStripeReady(true)} />
      <ol className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] sm:gap-2 sm:text-xs sm:tracking-[0.15em]" aria-label="Checkout steps">
        {steps.map(([label, state], i) => (
          <li key={label} aria-current={state === 'now' ? 'step' : undefined} className={`flex min-w-0 items-center gap-1.5 sm:gap-2 ${state === 'next' ? 'text-neutral-500' : state === 'now' ? 'text-[var(--brand-accent)]' : 'text-neutral-700'}`}>
            {i ? <span aria-hidden className="h-px w-2 bg-neutral-300 sm:w-8" /> : null}
            <span aria-hidden className={`flex size-6 shrink-0 items-center justify-center rounded-full border text-[11px] ${state === 'now' ? 'border-[var(--brand-accent)] bg-[var(--brand-accent)] text-[var(--brand-ink)]' : state === 'done' ? 'border-neutral-400' : 'border-neutral-300'}`}>{state === 'done' ? '✓' : i + 1}</span>
            {label}
          </li>
        ))}
      </ol>
      {sum ? (
        <section aria-label="Your order" className="rounded-xl border border-neutral-200 bg-[var(--sf-raised)] p-4 text-sm" data-testid="order-summary">
          <p className="font-display text-xl leading-tight text-neutral-950">{sum.title}</p>
          {sum.startsAt ? <p className="mt-1 text-neutral-600">{[showTime(sum.startsAt, 'date'), sum.doorsAt ? `Doors ${showTime(sum.doorsAt, 'time')}` : '', `Show ${showTime(sum.startsAt, 'time')}`, sum.room].filter(Boolean).join(' · ')}</p> : null}
          <ul className="mt-3 space-y-1 border-t border-neutral-200 pt-3">
            {sum.lines.map((l) => <li key={l.name} className="flex justify-between gap-3"><span>{l.quantity} × {l.name}{l.tables.length ? <span className="text-neutral-500"> · {l.tables.length === 1 ? 'Table' : 'Tables'} {l.tables.join(', ')}</span> : null}</span><span className="tabular-nums">{price(l.quantity * l.priceCents)}</span></li>)}
            <li className="flex justify-between gap-3 text-neutral-600"><span>Fees</span><span className="tabular-nums">{price(feesCents)}</span></li>
            {stage === 'pay' ? <li className="flex justify-between gap-3 border-t border-neutral-200 pt-2 font-medium"><span>Total with tax</span><span className="tabular-nums">{price(order!.totalCents)}</span></li> : <li className="flex justify-between gap-3 border-t border-neutral-200 pt-2 font-medium"><span>Before tax</span><span className="tabular-nums">{price(seatsCents + feesCents)}</span></li>}
          </ul>
        </section>
      ) : null}
      {stage === 'details' ? <p className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 font-mono text-xs uppercase tracking-wide ${left < 60 ? 'border-red-600 text-red-600' : 'border-[var(--brand-accent)]/50 text-[var(--brand-accent)]'}`} role="timer"><span aria-hidden className="size-1.5 rounded-full bg-current" />Held for {mm}:{ss}</p> : <p className="font-mono text-xs uppercase tracking-wide">Total {price(order!.totalCents)}</p>}
      {expired ? <p role="alert" className="text-sm text-red-600">Your hold expired. <a className="underline" href="/">Choose tickets again</a>.</p> : null}
      {stage === 'details' && !expired ? (
        <div className="space-y-3">
          {buyer ? <p className="text-sm text-neutral-600">These tickets will be saved under My tickets.</p> : <p className="text-sm text-neutral-600"><a className="inline-flex min-h-11 min-w-11 items-center underline underline-offset-4" href={`/account?next=${encodeURIComponent(`/checkout?hold=${holdKey}`)}`}>Sign in</a> to keep these tickets under My tickets, or continue as a guest.</p>}
          <label className="block text-sm">Name<input className={inputCls} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} autoComplete="name" /></label>
          <label className="block text-sm">Email<input className={inputCls} type="email" inputMode="email" autoCapitalize="none" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} autoComplete="email" /></label>
          <label className="block text-sm">Phone<input className={inputCls} type="tel" inputMode="tel" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} autoComplete="tel" /></label>
          <label className="block text-sm">Seating request<input className={inputCls} value={form.seatingRequest} onChange={(e) => setForm({ ...form, seatingRequest: e.target.value })} /></label>
          <label className="block text-sm">Occasion<input className={inputCls} value={form.occasion} onChange={(e) => setForm({ ...form, occasion: e.target.value })} /></label>
          <div className="flex gap-2">
            <input className={inputCls} placeholder="Promo code" value={promo} onChange={(e) => setPromo(e.target.value)} />
            <button type="button" className="h-11 shrink-0 rounded-lg border border-neutral-300 px-4 text-sm" disabled={pending || !promo.trim()} onClick={() => start(async () => { const r = await applyPromo({ holdKey, cartToken: hold.cartToken, code: promo }); setPromoMsg(r.ok ? 'Code applied' : r.error); })}>Apply</button>
          </div>
          {promoMsg ? <p role="status" className="text-sm">{promoMsg}</p> : null}
          {needsAge ? <label className="flex min-h-11 cursor-pointer items-center gap-3 py-1 text-sm"><input type="checkbox" className="size-5 shrink-0 accent-[var(--brand-accent)]" checked={age} onChange={(e) => setAge(e.target.checked)} />Everyone in my party is {hold.ageRestriction} or older and will show ID.</label> : null}
          <button type="button" className={`${btnPrimary} w-full sm:w-auto`} disabled={pending || !form.name || !form.email || (needsAge && !age)} onClick={submitDetails}>{pending ? 'Working' : 'Continue to payment'}</button>
        </div>
      ) : null}
      {stage === 'pay' ? (
        <div className="space-y-4">
          <div ref={cardRef} className="min-h-24" />
          {released ? <Link className="text-sm underline" href="/">Choose tickets again</Link> : <button type="button" className={`${btnPrimary} w-full sm:w-auto`} disabled={pending || !stripeReady} onClick={pay}>{pending ? 'Paying' : `Pay ${price(order!.totalCents)}`}</button>}
          <p className="text-xs text-neutral-500">Card details go straight to Stripe over an encrypted connection.</p>
        </div>
      ) : null}
      {error ? <p role="alert" className="break-words text-sm text-red-600">{error}</p> : null}
    </div>
  );
}
