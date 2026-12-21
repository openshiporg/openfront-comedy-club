import { notFound } from 'next/navigation';
import Link from 'next/link';
import { gqlCall, loadShow, SHOWS_ON_SALE } from '@/features/storefront/lib/data';
import { getBaseUrl } from '@/features/dashboard/lib/getBaseUrl';
import { showTime, ageLabel, price } from '@/features/storefront/lib/format';
import { venueTimeZone, venueContent } from '@/features/storefront/lib/venue';
import { Initials } from '@/features/storefront/components/Initials';
import { saleState } from '@/features/keystone/lib/saleWindow';
import { WaitlistForm } from '@/features/storefront/components/WaitlistForm';
import { HoldForm } from '@/features/storefront/components/HoldForm';
import { card, eyebrow } from '@/features/storefront/components/ui';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [r, zone] = await Promise.all([loadShow(id), venueTimeZone()]);
  if (!r.ok) return { title: 'Show' };
  const s = r.data.showAvailability;
  const at = showTime(s.startsAt, 'full', zone);
  const description = `Tickets for ${s.title}, ${at}${s.room?.name ? ` in the ${s.room.name}` : ''}.`;
  return { title: `${s.title} · ${at}`, description, alternates: { canonical: `/shows/${id}` }, openGraph: { title: `${s.title} · ${at}`, description, type: 'website', images: ['/storefront/stage.webp'] } };
}

export default async function ShowPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const r = await loadShow(id);
  if (!r.ok) {
    if (/not available/i.test(r.error)) notFound();
    return <p role="alert" className="text-sm text-red-600">{r.error}</p>;
  }
  const show = r.data.showAvailability;
  const [zone, content, all, base] = await Promise.all([venueTimeZone(), venueContent(), gqlCall<{ showsOnSale: { id: string; title: string; startsAt: string }[] }>(SHOWS_ON_SALE), getBaseUrl()]);
  // Other nights of the same show, so a sold-out or wrong-night visit is one tap from the right one.
  const nights = (all.ok ? all.data.showsOnSale : []).filter((s) => s.title === show.title && s.id !== show.id).slice(0, 6);
  // Availability omits performer IDs. Only pair unambiguous slots on this show's own bill.
  type Slot = { role: string; comedian: { stageName: string } };
  const slots: Slot[] = show.lineup || [];
  const acts = content.lineups[show.id] || [];
  const photos = slots.map(({ role, comedian }) => {
    const name = comedian.stageName;
    if (slots.filter(s => s.role === role && s.comedian.stageName === name).length !== 1) return null;
    const matches = acts.filter(a => a.role === role && a.name === name);
    return matches.length === 1 ? matches[0].photo : null;
  });
  const closed = show.status !== 'on_sale' || new Date(show.startsAt) <= new Date();
  const open = closed ? [] : (show.tiers || []).filter((t: any) => saleState(t) === 'open' && t.capacity - t.sold - t.held > 0);
  const from = Math.min(...open.map((t: any) => t.priceCents)); // every tier is priced per seat, tables too
  const taken = new Set<string>((show.occupancies || []).map((o: any) => o.tableId));
  const leadImg = photos.find((img, i) => img && slots[i].role === 'headliner') || photos.find(Boolean);
  const venue = content.venue;
  // Search engines read this to list the show with its date, place and price.
  const ld = {
    '@context': 'https://schema.org', '@type': 'ComedyEvent', name: show.title, startDate: show.startsAt, ...(show.doorsAt ? { doorTime: show.doorsAt } : {}), ...(show.endsAt ? { endDate: show.endsAt } : {}),
    eventStatus: 'https://schema.org/EventScheduled', eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode', url: `${base}/shows/${show.id}`, image: [leadImg || `${base}/storefront/stage.webp`],
    ...(venue ? { location: { '@type': 'Place', name: venue.name, address: venue.address } } : {}),
    performer: (show.lineup || []).map((l: any) => ({ '@type': 'Person', name: l.comedian.stageName })),
    ...(Number.isFinite(from) ? { offers: { '@type': 'Offer', price: (from / 100).toFixed(2), priceCurrency: 'USD', availability: closed ? 'https://schema.org/SoldOut' : 'https://schema.org/InStock', url: `${base}/shows/${show.id}` } } : {}),
  };
  return (
    <div className="space-y-12">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, '\\u003c') }} />
      <section className="relative left-1/2 -ml-[50vw] -mt-[76px] w-screen overflow-hidden bg-[#0b0609]">
        {leadImg ? <img src={leadImg} alt="" className="absolute inset-y-0 right-0 h-full w-full object-cover object-top opacity-60 sm:w-[55%] sm:opacity-90" /> : <img src="/storefront/stage.webp" alt="" className="absolute inset-0 size-full object-cover opacity-50" />}
        <div className="absolute inset-0 bg-[linear-gradient(90deg,#0b0609_0%,rgba(11,6,9,0.92)_40%,rgba(11,6,9,0.2)_100%)] max-sm:bg-[linear-gradient(180deg,rgba(11,6,9,0.3)_0%,#110a0e_95%)]" />
        <div className="relative mx-auto max-w-7xl px-4 pb-12 pt-32 sm:px-6 sm:pb-16 sm:pt-36">
          <nav aria-label="Breadcrumb" className="sf-rise mb-5 text-sm text-neutral-600"><Link href="/#shows" className="inline-flex min-h-11 items-center gap-1 hover:text-neutral-950"><span aria-hidden>←</span> All shows</Link></nav>
          <p className={`sf-rise ${eyebrow}`}>{showTime(show.startsAt, 'date', zone)}</p>
          <h1 className="sf-rise mt-3 max-w-2xl font-display text-5xl font-medium leading-[1.02] tracking-tight text-[#fbf3e8] [animation-delay:80ms] sm:text-6xl">{show.title}</h1>
          <p className="sf-rise mt-4 max-w-xl text-base text-neutral-700 [animation-delay:160ms]">{[show.doorsAt ? `Doors ${showTime(show.doorsAt, 'time', zone)}` : '', `Show ${showTime(show.startsAt, 'time', zone)}`, show.room?.name, ageLabel(show.ageRestriction)].filter(Boolean).join(' · ')}</p>
          {Number.isFinite(from) ? <p className="sf-rise mt-2 text-lg font-medium text-[var(--brand-accent)] [animation-delay:200ms]">Tickets from {price(from)}</p> : null}
          {show.publicNote ? <p className="mt-3 max-w-xl text-sm text-neutral-700">{show.publicNote}</p> : null}
        </div>
      </section>
      <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_27rem] xl:grid-cols-[minmax(0,1fr)_32rem] lg:items-start">
        <div className="min-w-0 space-y-10">
          {show.lineup?.length ? (
            <section>
              <h2 className="mb-4 font-display text-2xl font-medium tracking-tight">Lineup</h2>
              <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3">{show.lineup.map((l: any, i: number) => {
                const img = photos[i];
                return <li key={i} className="min-w-0">
                  <span className="relative block aspect-[4/5] overflow-hidden rounded-2xl bg-neutral-100">
                    {img ? <img src={img} alt="" loading="lazy" className="size-full object-cover" /> : <Initials name={l.comedian.stageName} className="size-full text-3xl" />}
                    <span className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-black/80 to-transparent" />
                    <span className="absolute inset-x-3 bottom-3"><span className="block break-words font-display text-lg leading-tight text-white">{l.comedian.stageName}</span><span className="block text-xs capitalize text-white/70">{l.role.replace('_', ' ')}</span></span>
                  </span>
                </li>;
              })}</ul>
            </section>
          ) : null}
          {nights.length ? (
            <section>
              <h2 className="mb-4 font-display text-2xl font-medium tracking-tight">Other showtimes</h2>
              <ul className="flex flex-wrap gap-2">{nights.map((n) => <li key={n.id}><Link href={`/shows/${n.id}`} className="inline-flex min-h-11 items-center rounded-full border border-neutral-300 px-4 text-sm transition hover:border-[var(--brand-accent)] hover:text-[var(--brand-accent)]">{showTime(n.startsAt, 'short', zone)}</Link></li>)}</ul>
            </section>
          ) : null}
          {venue ? (
            <section>
              <h2 className="mb-4 font-display text-2xl font-medium tracking-tight">Know before you go</h2>
              <dl className="grid gap-4 text-sm sm:grid-cols-2">
                {show.doorsAt ? <div><dt className="font-semibold text-neutral-900">Doors</dt><dd className="text-neutral-600">{showTime(show.doorsAt, 'time', zone)}, show at {showTime(show.startsAt, 'time', zone)}</dd></div> : null}
                <div><dt className="font-semibold text-neutral-900">Age</dt><dd className="text-neutral-600">{ageLabel(show.ageRestriction)}{show.ageRestriction !== 'all' ? ' with valid ID' : ''}</dd></div>
                {venue.drinkMinimumItems ? <div><dt className="font-semibold text-neutral-900">At your table</dt><dd className="text-neutral-600">{venue.drinkMinimumItems}-item minimum per guest. <Link href="/menu" className="inline-flex min-h-11 items-center underline underline-offset-4">See the menu</Link></dd></div> : null}
                {venue.address ? <div><dt className="font-semibold text-neutral-900">Location</dt><dd className="text-neutral-600"><a className="inline-flex min-h-11 items-center underline underline-offset-4" href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${venue.name} ${venue.address}`)}`} target="_blank" rel="noreferrer">{venue.address}</a></dd></div> : null}
                <div><dt className="font-semibold text-neutral-900">Refunds</dt><dd className="text-neutral-600"><Link href="/policies#refunds" className="inline-flex min-h-11 items-center underline underline-offset-4">Refund policy</Link></dd></div>
              </dl>
            </section>
          ) : null}
        </div>
        <aside id="tickets" className={`${card} p-5 sm:p-6 max-lg:order-first lg:sticky lg:top-6`}>
          {closed ? (
            <div className="space-y-4">
              <p className="text-sm text-muted-foreground">{show.status === 'sold_out' ? 'This show is sold out.' : 'Ticket sales have ended for this show.'}</p>
              {show.status === 'sold_out' && new Date(show.startsAt) > new Date() && <WaitlistForm showId={show.id} title={show.title} />}
            </div>
          ) : <HoldForm
            showId={show.id}
            title={show.title}
            startsAt={show.startsAt}
            doorsAt={show.doorsAt}
            room={show.room?.name}
            ageRestriction={show.ageRestriction}
            tiers={show.tiers}
            sections={show.room?.seatingMode === 'tables' ? show.room.sections.map((s: any) => ({ name: s.name, tables: s.tables.map((t: any) => ({ ...t, taken: taken.has(t.id) })) })) : []}
          />}
        </aside>
      </div>
    </div>
  );
}
