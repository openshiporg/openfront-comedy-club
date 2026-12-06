import Link from 'next/link';
import { venueContent, venueTimeZone, type PublicComedian } from '@/features/storefront/lib/venue';
import { showTime } from '@/features/storefront/lib/format';
import { Initials } from '@/features/storefront/components/Initials';
import { eyebrow, pageTitle } from '@/features/storefront/components/ui';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Comedians', description: 'The comedians on our upcoming lineups, with a link to each next show.' };

function Grid({ list, big, zone }: { list: PublicComedian[]; big?: boolean; zone: string }) {
  return (
    <ul className={`grid grid-cols-2 gap-4 ${big ? 'sm:grid-cols-3' : 'sm:grid-cols-3 lg:grid-cols-4'}`}>
      {list.map((c, i) => (
        <li key={c.id} className="sf-rise" style={{ animationDelay: `${Math.min(i, 8) * 50}ms` }}>
          <Link href={`/shows/${c.nextShowId}`} className="group block">
            <span className="relative block aspect-[4/5] overflow-hidden rounded-2xl bg-neutral-100">
              {c.headshot ? <img src={c.headshot} alt="" loading={i < 4 ? 'eager' : 'lazy'} className="size-full object-cover grayscale-[35%] transition duration-500 group-hover:scale-105 group-hover:grayscale-0" /> : <Initials name={c.stageName} className="size-full text-5xl" />}
              <span className="absolute inset-x-0 bottom-0 h-2/3 bg-gradient-to-t from-black/85 to-transparent" />
              <span className="absolute inset-x-3 bottom-3">
                <span className={`block break-words font-display leading-tight text-white ${big ? 'text-2xl' : 'text-lg'}`}>{c.stageName}</span>
                {c.homeCity ? <span className="block truncate text-xs text-white/70">{c.homeCity}</span> : null}
              </span>
            </span>
            <span className="mt-2 flex flex-wrap items-center justify-between gap-x-2 text-sm">
              <span className="text-neutral-700">{showTime(c.nextShowAt, 'short', zone)}</span>
              <span className="font-medium text-[var(--brand-accent)]">{c.shows > 1 ? `${c.shows} shows` : 'Tickets'} <span aria-hidden className="inline-block transition group-hover:translate-x-0.5">→</span></span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export default async function ComediansPage() {
  const [{ comedians }, zone] = await Promise.all([venueContent(), venueTimeZone()]);
  const headliners = comedians.filter((c) => c.headliner);
  const rest = comedians.filter((c) => !c.headliner);
  return (
    <div className="space-y-12 pt-8">
      <div>
        <p className={eyebrow}>On the lineup</p>
        <h1 className={`mt-2 ${pageTitle}`}>Comedians</h1>
        <p className="mt-2 text-sm text-neutral-500">{comedians.length ? `${comedians.length} comedian${comedians.length === 1 ? '' : 's'} on shows on sale now` : 'No lineups are posted yet.'}</p>
      </div>
      {headliners.length ? <section><h2 className="mb-4 font-display text-2xl font-medium tracking-tight">Headliners</h2><Grid list={headliners} big zone={zone} /></section> : null}
      {rest.length ? <section>{headliners.length ? <h2 className="mb-4 font-display text-2xl font-medium tracking-tight">Also on the bill</h2> : null}<Grid list={rest} zone={zone} /></section> : null}
    </div>
  );
}
