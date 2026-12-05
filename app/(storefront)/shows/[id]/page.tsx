import { notFound } from 'next/navigation';
import { gqlCall, SHOW_AVAILABILITY } from '@/features/storefront/lib/data';
import { showTime, ageLabel, price } from '@/features/storefront/lib/format';
import { venueTimeZone, venueContent } from '@/features/storefront/lib/venue';
import { Initials } from '@/features/storefront/components/Initials';
import { HoldForm } from '@/features/storefront/components/HoldForm';
import { card, eyebrow } from '@/features/storefront/components/ui';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [r, zone] = await Promise.all([gqlCall<{ showAvailability: any }>(SHOW_AVAILABILITY, { id }), venueTimeZone()]);
  if (!r.ok) return { title: 'Show' };
  const s = r.data.showAvailability;
  const at = showTime(s.startsAt, 'full', zone);
  return { title: `${s.title} · ${at}`, description: `Tickets for ${s.title}, ${at}${s.room?.name ? ` in the ${s.room.name}` : ''}.` };
}

export default async function ShowPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const r = await gqlCall<{ showAvailability: any }>(SHOW_AVAILABILITY, { id });
  if (!r.ok) {
    if (/not available/i.test(r.error)) notFound();
    return <p role="alert" className="text-sm text-red-600">{r.error}</p>;
  }
  const show = r.data.showAvailability;
  const [zone, content] = await Promise.all([venueTimeZone(), venueContent()]);
  const photo = new Map(content.comedians.map((c) => [c.stageName, c.headshot]));
  const open = (show.tiers || []).filter((t: any) => t.status === 'on_sale' && t.capacity - t.sold - t.held > 0);
  const from = Math.min(...open.map((t: any) => t.priceCents)); // every tier is priced per seat, tables too
  const taken = new Set<string>((show.occupancies || []).map((o: any) => o.tableId));
  const lead = (show.lineup || []).find((l: any) => l.role === 'headliner' && photo.get(l.comedian.stageName)) || (show.lineup || []).find((l: any) => photo.get(l.comedian.stageName));
  const leadImg = lead ? photo.get(lead.comedian.stageName) : null;
  const closed = show.status !== 'on_sale' || new Date(show.startsAt) <= new Date();
  return (
    <div className="space-y-12">
      <section className="relative left-1/2 -ml-[50vw] -mt-[76px] w-screen overflow-hidden bg-[#0b0609]">
        {leadImg ? <img src={leadImg} alt="" className="absolute inset-y-0 right-0 h-full w-full object-cover object-top opacity-60 sm:w-[55%] sm:opacity-90" /> : <img src="/storefront/stage.webp" alt="" className="absolute inset-0 size-full object-cover opacity-50" />}
        <div className="absolute inset-0 bg-[linear-gradient(90deg,#0b0609_0%,rgba(11,6,9,0.92)_40%,rgba(11,6,9,0.2)_100%)] max-sm:bg-[linear-gradient(180deg,rgba(11,6,9,0.3)_0%,#110a0e_95%)]" />
        <div className="relative mx-auto max-w-7xl px-4 pb-12 pt-32 sm:px-6 sm:pb-16 sm:pt-36">
          <p className={`sf-rise ${eyebrow}`}>{showTime(show.startsAt, 'date', zone)}</p>
          <h1 className="sf-rise mt-3 max-w-2xl font-display text-5xl font-medium leading-[1.02] tracking-tight text-[#fbf3e8] [animation-delay:80ms] sm:text-6xl">{show.title}</h1>
          <p className="sf-rise mt-4 max-w-xl text-base text-neutral-700 [animation-delay:160ms]">{[show.doorsAt ? `Doors ${showTime(show.doorsAt, 'time', zone)}` : '', `Show ${showTime(show.startsAt, 'time', zone)}`, show.room?.name, ageLabel(show.ageRestriction)].filter(Boolean).join(' · ')}</p>
          {Number.isFinite(from) ? <p className="sf-rise mt-2 text-lg font-medium text-[var(--brand-accent)] [animation-delay:200ms]">Tickets from {price(from)}</p> : null}
          {show.publicNote ? <p className="mt-3 max-w-xl text-sm text-neutral-700">{show.publicNote}</p> : null}
        </div>
      </section>
      <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_26rem] lg:items-start">
        <div className="min-w-0 space-y-10">
          {show.lineup?.length ? (
            <section>
              <h2 className="mb-4 font-display text-2xl font-medium tracking-tight">Lineup</h2>
              <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3">{show.lineup.map((l: any, i: number) => {
                const img = photo.get(l.comedian.stageName);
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
        </div>
        <aside id="tickets" className={`${card} p-5 sm:p-6 max-lg:order-first lg:sticky lg:top-6`}>
          {closed ? <p className="text-sm text-muted-foreground">{show.status === 'sold_out' ? 'This show is sold out.' : 'Ticket sales have ended for this show.'}</p> : <HoldForm
            showId={show.id}
            title={show.title}
            ageRestriction={show.ageRestriction}
            tiers={show.tiers}
            sections={show.room.seatingMode === 'tables' ? show.room.sections.map((s: any) => ({ name: s.name, tables: s.tables.map((t: any) => ({ ...t, taken: taken.has(t.id) })) })) : []}
          />}
        </aside>
      </div>
    </div>
  );
}
