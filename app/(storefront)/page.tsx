import Link from 'next/link';
import Image from 'next/image';
import { gqlCall, SHOWS_ON_SALE } from '@/features/storefront/lib/data';
import { showTime, ageLabel, price } from '@/features/storefront/lib/format';
import { saleState } from '@/features/keystone/lib/saleWindow';
import { venueContent, venueTimeZone } from '@/features/storefront/lib/venue';
import { Initials } from '@/features/storefront/components/Initials';
import { ShowFinder } from '@/features/storefront/components/ShowFinder';
import { btnPrimary, btnSoft, card, eyebrow, sectionTitle } from '@/features/storefront/components/ui';

export const dynamic = 'force-dynamic';

type Tier = { priceCents: number; capacity: number; sold: number; held: number; status?: string; salesStartAt?: string | null; salesEndAt?: string | null };
type SaleShow = { id: string; title: string; startsAt: string; doorsAt: string | null; ageRestriction: string; room: { name: string } | null; tiers: Tier[] };

function fromLabel(s: SaleShow) {
  const open = s.tiers.filter((t) => saleState(t) === 'open' && t.sold + t.held < t.capacity);
  const soon = s.tiers.filter((t) => saleState(t) === 'scheduled');
  const from = open.length ? Math.min(...open.map((t) => t.priceCents)) : null;
  return from === null ? (soon.length ? 'On sale soon' : 'Sold out') : `From ${price(from)}`;
}
/** Seats still open across the tiers on sale now; null when nothing is on sale yet. */
function seatsLeft(s: SaleShow) {
  const open = s.tiers.filter((t) => saleState(t) === 'open');
  return open.length ? open.reduce((n, t) => n + Math.max(0, t.capacity - t.sold - t.held), 0) : null;
}

const Icon = ({ d }: { d: string }) => (
  <svg aria-hidden viewBox="0 0 24 24" className="size-7 shrink-0 text-[var(--brand-accent)]" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round"><path d={d} /></svg>
);
const ICONS = {
  mic: 'M12 3a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM6 11a6 6 0 0 0 12 0M12 17v4M9 21h6',
  glass: 'M7 3h10l-1 7a4 4 0 0 1-8 0L7 3zM12 14v7M8.5 21h7M7.5 7h9',
  plate: 'M4 16h16M5 16a7 7 0 0 1 14 0M12 9V7M3 19h18',
  star: 'M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z',
};

export default async function Home() {
  const [r, content, zone] = await Promise.all([gqlCall<{ showsOnSale: SaleShow[] }>(SHOWS_ON_SALE), venueContent(), venueTimeZone()]);
  const short = (iso: string) => showTime(iso, 'short', zone);
  const dayOf = (iso: string) => showTime(iso, 'day', zone);
  const clock = (iso: string) => showTime(iso, 'time', zone);
  // "Doors 7:00 PM · Show 8:00 PM": both times are always named, so neither can be read as the other.
  const times = (s: SaleShow) => `${s.doorsAt ? `Doors ${clock(s.doorsAt)} · ` : ''}Show ${clock(s.startsAt)}`;
  const { comedians, lineups, menu, venue } = content;
  const photo = new Map(comedians.map((c) => [c.stageName, c.headshot]));
  const headliners = new Set(comedians.filter((c) => c.headliner).map((c) => c.stageName));
  // The face on a show card: its headliner if one has a photo, else the first act with one.
  const face = (s: SaleShow) => { const names = lineups[s.id] || []; const n = names.find((x) => headliners.has(x) && photo.get(x)) || names.find((x) => photo.get(x)); return n ? { name: n, src: photo.get(n) as string } : null; };
  const drinks = menu.filter((m) => m.category !== 'food');
  const food = menu.filter((m) => m.category === 'food');
  const shows = r.ok ? r.data.showsOnSale : [];
  const feat = shows[0];
  // One card per show title: a run of eight nights is one card that says so, not eight identical cards.
  const runs = new Map<string, SaleShow[]>();
  for (const s of shows) runs.set(s.title, [...(runs.get(s.title) || []), s]);
  const cards = [...runs.values()].map((nights) => nights[0]).slice(0, 6);
  const days = Array.from(new Set(shows.map((s) => dayOf(s.startsAt))));
  const today = dayOf(new Date().toISOString());
  const tonight = shows.filter((s) => dayOf(s.startsAt) === today);
  const next = tonight[0] || feat;
  const finder = shows.map((s) => ({ id: s.id, title: s.title, when: short(s.startsAt), day: dayOf(s.startsAt), age: ageLabel(s.ageRestriction), room: s.room?.name || '', time: times(s), from: fromLabel(s), left: seatsLeft(s), lineup: (lineups[s.id] || []).join(', '), kind: /open mic/i.test(s.title) ? 'openmic' : 'standup' }));
  const facts = [
    { icon: ICONS.mic, label: `${shows.length} show${shows.length === 1 ? '' : 's'} on sale`, sub: Array.from(new Set(shows.map((s) => s.room?.name).filter(Boolean))).join(' · ') },
    { icon: ICONS.star, label: `${comedians.length} comedian${comedians.length === 1 ? '' : 's'}`, sub: 'On the upcoming lineups' },
    { icon: ICONS.glass, label: `${drinks.length} drink${drinks.length === 1 ? '' : 's'}`, sub: drinks.slice(0, 2).map((m) => m.name).join(' · ') },
    { icon: ICONS.plate, label: `${food.length} plate${food.length === 1 ? '' : 's'}`, sub: food.slice(0, 2).map((m) => m.name).join(' · ') },
  ].filter((f) => !/^0 /.test(f.label));
  return (
    <div className="space-y-20 sm:space-y-24">
      {/* Hero: full bleed, pulled up under the transparent header. */}
      <section className="relative left-1/2 -ml-[50vw] -mt-[76px] w-screen overflow-hidden bg-[#0b0609]">
        <div className="absolute inset-0">
          <Image src="/storefront/stage.webp" alt="The stage from the back of a full room: one spotlight on the mic and stool, red curtain, table lamps" fill priority sizes="100vw" className="sf-drift object-cover object-[62%_center]" />
          <div className="absolute inset-0 bg-[linear-gradient(90deg,#0b0609_0%,rgba(11,6,9,0.88)_30%,rgba(11,6,9,0.25)_65%,rgba(11,6,9,0.1)_100%)] max-md:bg-[linear-gradient(180deg,rgba(11,6,9,0.55)_0%,rgba(11,6,9,0.35)_35%,#110a0e_100%)]" />
          <div className="absolute inset-x-0 bottom-0 h-40 bg-gradient-to-b from-transparent to-[#110a0e]" />
          <div aria-hidden className="sf-glow absolute right-[22%] top-0 h-full w-[28rem] bg-[radial-gradient(ellipse_at_top,rgba(255,214,150,0.18),transparent_60%)] max-md:hidden" />
        </div>
        <div className="relative mx-auto flex min-h-[38rem] max-w-7xl flex-col justify-end px-4 pb-14 pt-32 sm:min-h-[44rem] sm:px-6 md:justify-center md:pb-24">
          <div className="max-w-xl">
            <p className={`sf-rise ${eyebrow}`}>{venue?.name || 'Live comedy'}</p>
            <h1 className="sf-rise mt-4 font-display text-5xl font-medium leading-[1.02] tracking-tight text-[#fbf3e8] [animation-delay:80ms] sm:text-7xl">Stand-up, live and up close.</h1>
            {next ? (
              <p className="sf-rise mt-5 text-base text-neutral-700 [animation-delay:160ms] sm:text-lg">
                <span className="text-neutral-500">{tonight.length ? 'Tonight' : 'Next up'}</span> <span className="font-medium text-neutral-900">{next.title}</span><br />
                {showTime(next.startsAt, 'date', zone)}<span className="max-sm:hidden"> · </span><br className="sm:hidden" />{times(next)}
              </p>
            ) : null}
            <div className="sf-rise mt-8 flex flex-wrap gap-3 [animation-delay:240ms]">
              {next ? <Link href={`/shows/${next.id}`} className={`${btnPrimary} h-12 px-6 text-base`}>Get tickets <span aria-hidden>→</span></Link> : null}
              <Link href="/#shows" className={`${btnSoft} h-12 border-neutral-300 px-6 text-base text-neutral-950 hover:bg-white/5`}>Upcoming shows</Link>
            </div>
          </div>
        </div>
      </section>

      {!r.ok ? <p role="alert" className="text-sm text-red-600">{r.error}</p> : null}

      <section id="shows" className="-mt-8 scroll-mt-6 sm:-mt-12">
        <div className="mb-6 flex items-end justify-between gap-4">
          <h2 className={`${sectionTitle} mb-0`}>Upcoming shows</h2>
          {shows.length > cards.length ? <Link href="#find" className="inline-flex min-h-11 items-center gap-1 text-sm font-medium text-[var(--brand-accent)] hover:underline">All {shows.length} shows <span aria-hidden>→</span></Link> : null}
        </div>
        {r.ok && !shows.length ? <p className="text-sm text-neutral-500">No shows on sale.</p> : null}
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {cards.map((s, i) => {
            const f = face(s);
            const nights = runs.get(s.title) || [s];
            const left = seatsLeft(s);
            const fallback = /open mic/i.test(s.title) ? '/storefront/mic.webp' : ['/storefront/curtain.webp', '/storefront/tables.webp'][i % 2];
            return (
              <li key={s.id} className="sf-rise" style={{ animationDelay: `${i * 60}ms` }}>
                <Link href={`/shows/${s.id}`} className={`${card} group grid h-full grid-cols-[8.5rem_minmax(0,1fr)] overflow-hidden transition duration-300 hover:-translate-y-1 hover:border-[var(--brand-accent)]/50 sm:grid-cols-[9.5rem_minmax(0,1fr)]`}>
                  <span className="relative block min-h-44 overflow-hidden bg-neutral-100">
                    {f ? <img src={f.src} alt="" loading={i < 3 ? 'eager' : 'lazy'} className="absolute inset-0 size-full object-cover transition duration-500 group-hover:scale-105" /> : <Image src={fallback} alt="" fill sizes="152px" className="object-cover transition duration-500 group-hover:scale-105" />}
                    <span className="absolute inset-0 bg-gradient-to-r from-transparent to-[var(--sf-surface)]/30" />
                  </span>
                  <span className="flex min-w-0 flex-col gap-1.5 p-4">
                    <span className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[var(--brand-accent)]">{dayOf(s.startsAt)}{nights.length > 1 ? <span className="ml-1.5 font-medium normal-case tracking-normal text-neutral-500">+{nights.length - 1} more</span> : null}</span>
                    <span className="font-display text-xl leading-tight text-neutral-950">{s.title}</span>
                    {lineups[s.id]?.length ? <span className="line-clamp-2 text-sm text-neutral-600">With {lineups[s.id].join(', ')}</span> : null}
                    <span className="text-sm text-neutral-500">{times(s)}</span>
                    <span className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-2">
                      <span className="text-sm font-medium text-neutral-800">{fromLabel(s)}{left !== null && left > 0 && left <= 20 ? <span className="ml-2 text-xs font-medium text-[var(--brand-accent)]">{left} left</span> : null}</span>
                      <span className="inline-flex h-9 items-center rounded-md border border-[var(--brand-accent)]/60 px-3 text-xs font-semibold text-[var(--brand-accent)] transition group-hover:bg-[var(--brand-accent)] group-hover:text-[var(--brand-ink)]">Get tickets</span>
                    </span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
        {facts.length ? (
          <ul className="mt-10 grid grid-cols-2 gap-x-6 gap-y-6 border-t border-neutral-200 pt-8 lg:grid-cols-4">
            {facts.map((f) => (
              <li key={f.label} className="flex gap-3">
                <Icon d={f.icon} />
                <span className="min-w-0"><span className="block font-display text-lg leading-tight text-neutral-950">{f.label}</span>{f.sub ? <span className="mt-0.5 block text-sm text-neutral-500">{f.sub}</span> : null}</span>
              </li>
            ))}
          </ul>
        ) : null}
      </section>

      {shows.length ? <ShowFinder shows={finder} days={days} /> : null}

      {menu.length ? (
        <section className={`${card} grid overflow-hidden lg:grid-cols-2`}>
          <div className="relative min-h-64 bg-neutral-100 lg:min-h-[26rem]"><Image src="/storefront/bar.webp" alt="A bartender pouring a drink at the bar" fill sizes="(min-width: 1024px) 640px, 100vw" className="object-cover" /></div>
          <div className="flex flex-col justify-center gap-4 p-6 sm:p-10">
            <p className={eyebrow}>Food & drinks</p>
            <h2 className="font-display text-3xl font-medium leading-tight tracking-tight text-neutral-950 sm:text-4xl">Served at your table.</h2>
            {venue?.drinkMinimumItems ? <p className="text-sm text-neutral-600">{venue.drinkMinimumItems}-item minimum per guest</p> : null}
            <ul className="divide-y divide-neutral-200 border-y border-neutral-200">
              {[...drinks.slice(0, 3), ...food.slice(0, 2)].map((m) => <li key={m.id} className="flex items-baseline justify-between gap-3 py-2.5 text-sm"><span className="text-neutral-900">{m.name}</span><span className="tabular-nums text-neutral-500">{price(m.priceCents)}</span></li>)}
            </ul>
            <div><Link href="/menu" className={btnSoft}>Full menu <span aria-hidden>→</span></Link></div>
          </div>
        </section>
      ) : null}

      {comedians.length ? (
        <section>
          <div className="mb-6 flex items-end justify-between gap-4">
            <h2 className={`${sectionTitle} mb-0`}>On the lineup</h2>
            <Link href="/comedians" className="inline-flex min-h-11 items-center gap-1 text-sm font-medium text-[var(--brand-accent)] hover:underline">All comedians <span aria-hidden>→</span></Link>
          </div>
          <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
            {comedians.slice(0, 6).map((c) => (
              <li key={c.id}>
                <Link href={`/shows/${c.nextShowId}`} className="group block">
                  <span className="relative block aspect-[4/5] overflow-hidden rounded-2xl bg-neutral-100">
                    {c.headshot ? <img src={c.headshot} alt="" loading="lazy" className="size-full object-cover grayscale-[35%] transition duration-500 group-hover:scale-105 group-hover:grayscale-0" /> : <Initials name={c.stageName} className="size-full text-4xl" />}
                    <span className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-black/80 to-transparent" />
                    <span className="absolute inset-x-3 bottom-3">
                      <span className="block truncate font-display text-lg leading-tight text-white">{c.stageName}</span>
                      <span className="block truncate text-xs text-white/70">{[c.headliner ? 'Headliner' : '', c.homeCity].filter(Boolean).join(' · ')}</span>
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {venue ? (
        <section id="visit" className="scroll-mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] lg:items-center">
          <div className="space-y-4">
            <p className={eyebrow}>Plan your visit</p>
            <h2 className="font-display text-3xl font-medium leading-tight tracking-tight text-neutral-950 sm:text-4xl">{venue.name}</h2>
            <dl className="grid gap-4 text-sm">
              {venue.address ? <div><dt className="font-semibold text-neutral-900">Location</dt><dd className="text-neutral-600">{venue.address}</dd></div> : null}
              <div><dt className="font-semibold text-neutral-900">Age</dt><dd className="text-neutral-600">{ageLabel(venue.defaultAgeRestriction || 'all')} unless the show says otherwise</dd></div>
              {venue.policies ? <div><dt className="font-semibold text-neutral-900">House rules</dt><dd className="text-neutral-600">{venue.policies}</dd></div> : null}
            </dl>
          </div>
          <div className="relative h-64 overflow-hidden rounded-2xl bg-neutral-100 sm:h-80"><Image src="/storefront/tables.webp" alt="Candlelit tables facing the stage" fill sizes="(min-width: 1024px) 700px, 100vw" className="object-cover" /></div>
        </section>
      ) : null}

      <section className="relative overflow-hidden rounded-2xl border border-[var(--brand-accent)]/30 bg-[radial-gradient(ellipse_at_top_left,#3a1d24,#160c11_70%)] p-8 sm:p-12">
        <div className="relative max-w-lg">
          <p className={eyebrow}>Open mic</p>
          <h2 className="mt-3 font-display text-3xl font-medium tracking-tight text-neutral-950 sm:text-4xl">Want the mic?</h2>
          <p className="mt-2 text-neutral-600">Sign up for an open mic slot.</p>
          <Link href="/open-mic" className={`${btnPrimary} mt-6`}>Open mic signup <span aria-hidden>→</span></Link>
        </div>
        <div className="pointer-events-none absolute -right-10 bottom-0 top-0 hidden w-1/2 sm:block"><Image src="/storefront/mic.webp" alt="" fill sizes="50vw" className="object-cover opacity-40 [mask-image:linear-gradient(90deg,transparent,black_60%)]" /></div>
      </section>
    </div>
  );
}
