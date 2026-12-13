import Link from 'next/link';
import Image from 'next/image';
import { gqlCall, SHOWS_ON_SALE } from '@/features/storefront/lib/data';
import { showTime, ageLabel, price } from '@/features/storefront/lib/format';
import { saleState } from '@/features/keystone/lib/saleWindow';
import { showCapacity } from '@/features/keystone/lib/capacity';
import { listingFacts, venueContent, venueTimeZone } from '@/features/storefront/lib/venue';
import { Initials } from '@/features/storefront/components/Initials';
import { ShowFinder } from '@/features/storefront/components/ShowFinder';
import { btnPrimary, btnSoft, card, eyebrow, sectionTitle } from '@/features/storefront/components/ui';

export const dynamic = 'force-dynamic';

type Tier = { priceCents: number; capacity: number; sold: number; held: number; status?: string; salesStartAt?: string | null; salesEndAt?: string | null };
type SaleShow = { id: string; title: string; startsAt: string; doorsAt: string | null; ageRestriction: string; room: { name: string } | null; tiers: Tier[] };

function admission(show: SaleShow, remaining: number | null) {
  if (remaining === null) return { priceLabel: 'View tickets', available: false, left: 0 };
  if (remaining <= 0) return { priceLabel: 'Sold out', available: false, left: 0 };
  const tiers = show.tiers.filter((tier) => saleState(tier) === 'open' && tier.capacity > tier.sold + tier.held);
  if (!tiers.length) {
    const soon = show.tiers.some((tier) => saleState(tier) === 'scheduled');
    const full = show.tiers.some((tier) => saleState(tier) === 'open');
    return { priceLabel: soon ? 'On sale soon' : full ? 'Sold out' : 'Sales closed', available: false, left: 0 };
  }
  const from = Math.min(...tiers.map((tier) => tier.priceCents));
  const left = tiers.reduce((total, tier) => total + tier.capacity - tier.sold - tier.held, 0);
  return { priceLabel: 'From ' + price(from), available: true, left: Math.min(left, remaining) };
}

export default async function Home() {
  const [r, content, zone] = await Promise.all([gqlCall<{ showsOnSale: SaleShow[] }>(SHOWS_ON_SALE), venueContent(), venueTimeZone()]);
  const { comedians, lineups, menu, venue } = content;
  const drinks = menu.filter((m) => m.category !== 'food');
  const food = menu.filter((m) => m.category === 'food');
  // Keep the year in the grouping key, not the visible date.
  const date = new Intl.DateTimeFormat('en-US', { timeZone: zone, dateStyle: 'short' });
  const listings = r.ok ? r.data.showsOnSale : [];
  const facts = await listingFacts(listings.map((s) => s.id));
  const shows = listings.map((s) => {
    const fact = facts.get(s.id);
    const reserved = s.tiers.reduce((n, tier) => n + tier.sold + tier.held, 0);
    const remaining = !fact ? null : fact.status === 'sold_out' ? 0 : showCapacity(fact) - reserved;
    const acts = lineups[s.id] || [];
    const face = acts.find((act) => act.role === 'headliner' && act.photo) || acts.find((act) => act.photo);
    return {
      id: s.id, title: s.title, day: date.format(new Date(s.startsAt)), dayLabel: showTime(s.startsAt, 'day', zone),
      time: showTime(s.startsAt, 'time', zone), doors: s.doorsAt ? showTime(s.doorsAt, 'time', zone) : '',
      age: ageLabel(s.ageRestriction), room: s.room?.name || '', ...admission(s, remaining),
      kind: (fact?.isOpenMic ?? /open mic/i.test(s.title)) ? 'openmic' : 'standup',
      bill: acts.map((act) => [act.id, act.role]), lineup: acts.map((act) => act.name).join(', '),
      portrait: face?.photo || null, portraitName: face?.name || '',
    };
  });
  return (
    <div className="space-y-16 sm:space-y-24">
      {!r.ok ? <p role="alert" className="py-10 text-red-600">{r.error}</p> : shows.length ? (
        <ShowFinder shows={shows} today={date.format(new Date())} />
      ) : (
        <section id="shows" className="py-12">
          <h1 id="find" className={sectionTitle}>Upcoming shows</h1>
          <p className="text-neutral-600">No shows on sale right now.</p>
        </section>
      )}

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
