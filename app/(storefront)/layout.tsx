import Link from 'next/link';
import { StoreLogoMark } from '@/features/storefront/components/StoreLogoMark';
import { TopNav } from '@/features/storefront/components/NavLinks';
import { VenueTimeProvider } from '@/features/storefront/components/VenueTime';
import { venueTimeZone, venueContent } from '@/features/storefront/lib/venue';

const top = [['/', 'Home'], ['/#shows', 'Shows'], ['/comedians', 'Comedians'], ['/menu', 'Menu'], ['/open-mic', 'Open mic'], ['/account', 'My tickets']] as const;
const side = [['/', 'Home'], ['/#shows', 'Shows'], ['/comedians', 'Comedians'], ['/menu', 'Food & drinks'], ['/open-mic', 'Open mic'], ['/#visit', 'Plan your visit'], ['/lookup', 'Find my order'], ['/account', 'My tickets'], ['/policies', 'Policies']] as const;
const foot = [['/policies#refunds', 'Refunds'], ['/policies#terms', 'Terms'], ['/policies#privacy', 'Privacy'], ['/policies#contact', 'Contact'], ['/lookup', 'Find my order']] as const;
const explore = [['/#shows', 'Shows'], ['/comedians', 'Comedians'], ['/menu', 'Food & drinks'], ['/open-mic', 'Open mic'], ['/account', 'My tickets']] as const;

// One accent: stage-light gold. Its dark ink on gold is 9.1:1; gold text on the room colour is 8.6:1.
const brand = { '--brand-accent': '#d9a441', '--brand-accent-hover': '#e8b85a', '--brand-accent-soft': '#2a1d12', '--brand-ink': '#1a0f08' } as React.CSSProperties;

export default async function StorefrontLayout({ children }: { children: React.ReactNode }) {
  const [timeZone, { venue }] = await Promise.all([venueTimeZone(), venueContent()]);
  return (
    <div className="sf flex min-h-screen flex-col overflow-x-clip text-neutral-950" style={brand}>
      <header className="relative z-30">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-4 sm:px-6">
          <Link href="/" className="flex min-h-11 min-w-0 items-center gap-2.5 font-display text-lg font-medium tracking-tight"><StoreLogoMark /></Link>
          <div className="flex items-center gap-3">
            <TopNav items={top} mobileItems={side} />
            <Link href="/#shows" className="hidden h-11 items-center rounded-lg border border-[var(--brand-accent)]/70 px-4 text-sm font-semibold text-[var(--brand-accent)] transition hover:bg-[var(--brand-accent)]/10 lg:inline-flex">Book tickets</Link>
          </div>
        </div>
      </header>
      <main className="mx-auto w-full min-w-0 max-w-7xl flex-1 px-4 pb-16 sm:px-6"><VenueTimeProvider timeZone={timeZone} venue={venue ? { name: venue.name, address: venue.address } : null}>{children}</VenueTimeProvider></main>
      <footer className="border-t border-neutral-200 bg-[var(--sf-surface)]">
        <div className="mx-auto grid max-w-7xl gap-8 px-4 py-10 text-sm text-neutral-600 sm:grid-cols-[1.5fr_1fr_1fr] sm:px-6">
          <div className="space-y-3">
            <div className="flex items-center gap-2.5 font-display text-lg text-neutral-950"><StoreLogoMark /></div>
            {venue ? <p>{[venue.address, venue.contactPhone, venue.contactEmail].filter(Boolean).join(' · ')}</p> : null}
          </div>
          <nav aria-label="Explore" className="flex flex-col">
            <p className="mb-1 text-xs font-semibold uppercase tracking-[0.2em] text-neutral-500">Explore</p>
            {explore.map(([href, text]) => <Link key={href} href={href} className="inline-flex min-h-11 items-center hover:text-neutral-950">{text}</Link>)}
          </nav>
          <nav aria-label="Policies and help" className="flex flex-col">
            <p className="mb-1 text-xs font-semibold uppercase tracking-[0.2em] text-neutral-500">Help</p>
            {foot.map(([href, text]) => <Link key={href} href={href} className="inline-flex min-h-11 items-center hover:text-neutral-950">{text}</Link>)}
          </nav>
        </div>
      </footer>
    </div>
  );
}
