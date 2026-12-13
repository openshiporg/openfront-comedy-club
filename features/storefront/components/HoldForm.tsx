'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { createHold } from '../lib/actions';
import { price } from '../lib/format';
import { useShowTime } from './VenueTime';
import { WaitlistForm } from './WaitlistForm';
import { saleState } from '../../keystone/lib/saleWindow';
import { MAX_GROUP_HOLD } from '../../keystone/lib/groupHold';
import { btnPrimary } from './ui';

type Tier = { id: string; name: string; priceCents: number; feeCents: number; capacity: number; sold: number; held: number; status: string; isTableTier: boolean; salesStartAt?: string | null; salesEndAt?: string | null };
type Section = { name: string; tables: { id: string; label: string; seats: number; taken: boolean }[] };

const chip = (on: boolean, off?: boolean) => `min-h-11 min-w-12 rounded-full border px-2 py-2 text-sm ${on ? 'border-[var(--brand-accent)] bg-[var(--brand-accent)] text-[var(--brand-ink)]' : ''} ${off ? 'opacity-40' : ''}`;
const seat = (on: boolean, taken: boolean) => `min-h-11 min-w-12 scroll-mb-44 rounded-xl border px-1.5 py-1.5 text-sm font-medium transition ${on ? 'border-[var(--brand-accent)] bg-[var(--brand-accent)] text-[var(--brand-ink)] shadow-[0_0_18px_-4px_rgba(217,164,65,0.9)]' : taken ? 'cursor-not-allowed border-dashed border-neutral-200 text-neutral-500 line-through' : 'border-neutral-300 bg-[var(--sf-raised)] text-neutral-900 hover:border-[var(--brand-accent)]'}`;
const Key = ({ cls, children }: { cls: string; children: React.ReactNode }) => <span className="inline-flex items-center gap-1.5"><span aria-hidden className={`inline-block size-3 rounded ${cls}`} />{children}</span>;

export function HoldForm({ showId, title, startsAt, doorsAt, room, ageRestriction, tiers, sections }: { showId: string; title: string; startsAt?: string; doorsAt?: string | null; room?: string; ageRestriction: string; tiers: Tier[]; sections: Section[] }) {
  const showTime = useShowTime();
  const router = useRouter();
  // Tier and room queries need not return the same order. Follow the map for
  // table tiers while keeping general admission and unmatched tiers in place.
  const available = tiers.filter((t) => saleState(t) === 'open' && t.sold + t.held < t.capacity);
  const plan = sections.filter((s) => s.tables.length).map((s) => ({
    ...s, tier: available.find((t) => t.isTableTier && t.name === s.name),
  }));
  const mapped = new Set(plan.flatMap((s) => s.tier ? [s.tier] : []));
  const ordered = mapped.values();
  const open = available.map((t) => mapped.has(t) ? ordered.next().value ?? t : t);
  const upcoming = tiers.filter((t) => saleState(t) === 'scheduled');
  const [tierId, setTier] = React.useState(open[0]?.id || '');
  const [qty, setQty] = React.useState(2);
  const [tableIds, setTables] = React.useState<string[]>([]);
  const [mix, setMix] = React.useState(false);
  const [mixQty, setMixQty] = React.useState<Record<string, number>>({});
  const [error, setError] = React.useState('');
  const [pending, start] = React.useTransition();
  const tier = tiers.find((t) => t.id === tierId);
  const tableMode = Boolean(tier?.isTableTier && sections.length);
  const section = sections.find((s) => s.name === tier?.name);
  const picked = section ? section.tables.filter((t) => tableIds.includes(t.id)) : [];
  const seats = picked.reduce((n, t) => n + t.seats, 0);
  const quantity = tableMode ? seats : qty;
  const left = tier ? tier.capacity - tier.sold - tier.held : 0;
  const mixable = open.filter((t) => !t.isTableTier);
  const canMix = mixable.length > 1;
  const mixLines = mixable.filter((t) => (mixQty[t.id] || 0) > 0).map((t) => ({ tierId: t.id, quantity: mixQty[t.id] }));
  const mixTotal = mixLines.reduce((n, l) => n + l.quantity, 0);
  const mixCost = mixLines.reduce((n, l) => { const t = tiers.find((x) => x.id === l.tierId)!; return n + l.quantity * (t.priceCents + t.feeCents); }, 0);
  const setQ = (t: Tier, d: number) => setMixQty((m) => { const cur = m[t.id] || 0; const room = t.capacity - t.sold - t.held; const total = Object.values(m).reduce((a, b) => a + b, 0); const next = Math.max(0, Math.min(cur + d, room, cur + (MAX_GROUP_HOLD - total))); return { ...m, [t.id]: next }; });
  const showPlan = tableMode && plan.some((s) => s.tier);
  const toggle = (s: (typeof plan)[number], id: string) => {
    if (!s.tier) return;
    if (s.tier.id !== tierId) { setTier(s.tier.id); setTables([id]); return; }
    setTables((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  };

  if (!open.length) return upcoming.length ? <p className="text-sm text-muted-foreground">Tickets go on sale {showTime(upcoming.map((t) => t.salesStartAt as string).sort()[0])}.</p> : <div className="space-y-4"><p className="text-sm text-muted-foreground">Sold out.</p><WaitlistForm showId={showId} title={title} /></div>;
  const ready = mix ? mixTotal > 0 : Boolean(tier && quantity > 0);
  const total = mix ? mixCost : tier ? quantity * (tier.priceCents + tier.feeCents) : 0;
  return (
    <section className="space-y-5">
      <h2 className="font-display text-2xl font-medium tracking-tight">Tickets</h2>
      {mix ? (
        <div className="space-y-2" data-testid="mix-tiers">
          <p className="text-sm text-muted-foreground">Choose how many of each ticket type. They are held together and expire together.</p>
          {mixable.map((t) => (
            <div key={t.id} className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border p-3">
              <div><p className="font-medium">{t.name}</p><p className="text-sm">{price(t.priceCents)} <span className="text-muted-foreground">+ {price(t.feeCents)} fee</span></p></div>
              <div className="flex items-center gap-3">
                <button type="button" aria-label={`Fewer ${t.name}`} className={chip(false)} onClick={() => setQ(t, -1)}>−</button>
                <span className="w-6 text-center font-mono" aria-label={`${t.name} count`}>{mixQty[t.id] || 0}</span>
                <button type="button" aria-label={`More ${t.name}`} className={chip(false)} onClick={() => setQ(t, 1)}>+</button>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <>
      <div className="space-y-2">
        {open.map((t) => {
          const remain = t.capacity - t.sold - t.held;
          return (
          <label key={t.id} className={`flex cursor-pointer flex-wrap items-center justify-between gap-2 rounded-2xl border p-3 transition ${t.id === tierId ? "border-[var(--brand-accent)] bg-[var(--brand-accent)]/10" : "hover:border-neutral-400"}`}>
            <span className="flex items-center gap-3">
              <input type="radio" name="tier" className="accent-[var(--brand-accent)]" checked={t.id === tierId} onChange={() => { setTier(t.id); setTables([]); }} />
              <span><span className="block font-medium">{t.name}</span>{remain <= 12 ? <span className="block text-xs font-medium text-[var(--brand-accent)]">{remain} seat{remain === 1 ? '' : 's'} left</span> : null}</span>
            </span>
            <span className="text-sm">{price(t.priceCents)} <span className="text-muted-foreground">+ {price(t.feeCents)} fee</span></span>
          </label>
          );
        })}
      </div>
      {showPlan ? (
        <div className="space-y-3" data-testid="room-map">
          <p className="text-sm text-muted-foreground">Choose your tables. Each table is sold whole.</p>
          <div className="rounded-2xl border border-neutral-200 bg-[var(--sf-bg)] p-3">
            <div aria-hidden className="mx-auto mb-4 flex h-9 w-3/4 items-center justify-center rounded-b-[3rem] border border-t-0 border-[var(--brand-accent)]/50 bg-[radial-gradient(ellipse_at_top,rgba(217,164,65,0.35),transparent_75%)] text-[11px] font-semibold uppercase tracking-[0.3em] text-[var(--brand-accent)]">Stage</div>
            <div className="space-y-3">
              {plan.map((s) => {
                const mine = s.tier?.id === tierId;
                return (
                  <fieldset key={s.name} disabled={!s.tier} className={`rounded-xl border p-2 transition ${mine ? 'border-[var(--brand-accent)]/60 bg-[var(--brand-accent)]/5' : 'border-transparent'}`}>
                    <legend className="px-1 text-xs font-semibold uppercase tracking-[0.15em] text-neutral-600">{s.name}{s.tier ? <span className="ml-2 font-normal normal-case tracking-normal text-neutral-500">{price(s.tier.priceCents)} a seat</span> : <span className="ml-2 font-normal normal-case tracking-normal text-neutral-500">Not on sale</span>}</legend>
                    <div className="flex flex-wrap justify-center gap-2">
                      {s.tables.map((t) => {
                        const on = mine && tableIds.includes(t.id);
                        return (
                          <button key={t.id} type="button" disabled={t.taken || !s.tier} aria-pressed={on} aria-label={`${s.name} table ${t.label}, ${t.seats} seat${t.seats === 1 ? '' : 's'}${t.taken ? ', taken' : ''}`} onClick={() => toggle(s, t.id)} className={seat(on, t.taken || !s.tier)}>
                            {t.label}<span className="block whitespace-nowrap text-[12px] font-normal leading-4">{t.seats} seat{t.seats === 1 ? '' : 's'}</span>
                          </button>
                        );
                      })}
                    </div>
                  </fieldset>
                );
              })}
            </div>
            <p className="mt-3 flex flex-wrap justify-center gap-x-4 gap-y-1 text-xs text-neutral-500"><Key cls="border border-neutral-300 bg-[var(--sf-raised)]">Open</Key><Key cls="bg-[var(--brand-accent)]">Yours</Key><Key cls="border border-dashed border-neutral-300">Taken</Key></p>
          </div>
        </div>
      ) : tableMode && section ? (
        <div className="space-y-2">
          <p className="text-sm text-muted-foreground">Choose your tables. Each table is sold whole.</p>
          <div className="flex flex-wrap gap-2">
            {section.tables.map((t) => (
              <button key={t.id} type="button" disabled={t.taken} aria-pressed={tableIds.includes(t.id)} onClick={() => setTables((p) => (p.includes(t.id) ? p.filter((x) => x !== t.id) : [...p, t.id]))} className={chip(tableIds.includes(t.id), t.taken)}>
                {t.label}<span className="block whitespace-nowrap text-[12px] leading-4">{t.seats} seat{(t.seats) === 1 ? '' : 's'}</span>
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div className="flex items-center gap-3">
          <span className="text-sm">Tickets</span>
          <button type="button" aria-label="Fewer" className={chip(false)} onClick={() => setQty((q) => Math.max(1, q - 1))}>−</button>
          <span className="w-6 text-center font-mono">{qty}</span>
          <button type="button" aria-label="More" className={chip(false)} onClick={() => setQty((q) => Math.min(Math.min(20, left), q + 1))}>+</button>
        </div>
      )}
        </>
      )}
      {ageRestriction !== 'all' ? <p className="text-sm text-muted-foreground">Guests must be {ageRestriction}+ with valid ID.</p> : null}
      {canMix ? <div><button type="button" className="min-h-11 text-sm underline" onClick={() => { setMix((v) => !v); setError(''); }}>{mix ? 'Back to a single ticket type' : 'Mix ticket types for a group'}</button></div> : null}
      {/* Leave the map unobstructed until there is a selection to review. */}
      <div className={`space-y-3 max-lg:border-t max-lg:border-neutral-200 max-lg:bg-[var(--sf-surface)] max-lg:pt-3 ${ready ? 'max-lg:sticky max-lg:bottom-0 max-lg:z-20 max-lg:-mx-5 max-lg:px-5 max-lg:pb-3' : ''}`}>
      {ready ? (
        <div className="text-sm" aria-live="polite">
          {!mix && tableMode && picked.length ? <p className="text-neutral-600">{tier!.name} {picked.length === 1 ? 'table' : 'tables'} {picked.map((t) => t.label).join(', ')}</p> : null}
          {mix ? <p>{mixTotal} ticket{mixTotal === 1 ? '' : 's'} = <span className="font-medium">{price(mixCost)}</span> before tax</p> : <p>{quantity} × {price(tier!.priceCents + tier!.feeCents)} = <span className="font-medium">{price(total)}</span> before tax</p>}
        </div>
      ) : tableMode && !mix ? <p className="text-sm text-neutral-500">No table chosen yet</p> : null}
      <button
        type="button" className={`${btnPrimary} w-full`} disabled={pending || !ready}
        onClick={() => start(async () => {
          setError('');
          const r = await createHold(mix ? { showId, lines: mixLines } : { showId, tierId, quantity, tableIds: tableMode ? tableIds : undefined });
          if (!r.ok) { setError(r.error); return; }
          const lines = mix ? mixLines.map((l) => { const t = tiers.find((x) => x.id === l.tierId)!; return { name: t.name, quantity: l.quantity, priceCents: t.priceCents, feeCents: t.feeCents, tables: [] as string[] }; }) : [{ name: tier!.name, quantity, priceCents: tier!.priceCents, feeCents: tier!.feeCents, tables: tableMode ? picked.map((t) => t.label) : [] }];
          sessionStorage.setItem(`hold:${r.data.holdKey}`, JSON.stringify({ cartToken: r.data.cartToken, expiresAt: r.data.expiresAt, showId, ageRestriction, mixed: mix && mixLines.length > 1, summary: { title, startsAt, doorsAt, room, lines } }));
          router.push(`/checkout?hold=${encodeURIComponent(r.data.holdKey)}`);
        })}
      >{pending ? 'Holding' : 'Hold tickets'}</button>
      {error ? <p role="alert" className="text-sm text-red-600">{error}</p> : null}
      </div>
    </section>
  );
}
