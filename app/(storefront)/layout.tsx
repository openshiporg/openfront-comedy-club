import Link from 'next/link';
import { StoreLogoMark } from '@/features/storefront/components/StoreLogoMark';
import { TopNav, SideNav } from '@/features/storefront/components/NavLinks';
import { VenueTimeProvider } from '@/features/storefront/components/VenueTime';
import { venueTimeZone, venueContent } from '@/features/storefront/lib/venue';

const top = [['/', 'Home'], ['/#shows', 'Shows'], ['/comedians', 'Comedians'], ['/menu', 'Menu'], ['/open-mic', 'Open mic'], ['/account', 'My tickets']] as const;
const side = [['/', 'Home'], ['/#shows', 'Shows'], ['/comedians', 'Comedians'], ['/menu', 'Food & drinks'], ['/open-mic', 'Open mic'], ['/#visit', 'Plan your visit'], ['/lookup', 'Find my order'], ['/account', 'My tickets'], ['/policies', 'Policies']] as const;
const foot = [['/policies#refunds', 'Refunds'], ['/policies#terms', 'Terms'], ['/policies#privacy', 'Privacy'], ['/policies#contact', 'Contact'], ['/lookup', 'Find my order']] as const;

// The storefront's one accent: the red of the club's neon sign. White text on it is 4.74:1, on the hover shade 5.89:1.
const brand = { '--brand-accent': '#dc2c27', '--brand-accent-hover': '#c2241f', '--brand-accent-soft': '#fdeceb' } as React.CSSProperties;

export default async function StorefrontLayout({ children }: { children: React.ReactNode }) {
  const [timeZone, { venue }] = await Promise.all([venueTimeZone(), venueContent()]);
  return (
    <div className="min-h-screen bg-white text-neutral-950" style={brand}>
      <header className="relative mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-4">
        <Link href="/" className="flex min-h-11 min-w-0 items-center gap-2 text-base font-semibold tracking-tight"><StoreLogoMark /></Link>
        <TopNav items={top} mobileItems={side} />
      </header>
      <div className="mx-auto grid max-w-6xl gap-8 px-4 pb-10 lg:grid-cols-[11rem_minmax(0,1fr)]">
        <aside className="hidden lg:block"><SideNav items={side} /></aside>
        <main className="min-w-0"><VenueTimeProvider timeZone={timeZone}>{children}</VenueTimeProvider></main>
      </div>
      <footer className="mx-auto max-w-6xl border-t border-neutral-200 px-4 py-6 text-sm text-neutral-600">
        <nav aria-label="Policies and help" className="flex flex-wrap gap-x-5">
          {foot.map(([href, text]) => <Link key={href} href={href} className="inline-flex min-h-11 min-w-11 items-center underline-offset-4 hover:underline">{text}</Link>)}
        </nav>
        {venue ? <p className="mt-2">{[venue.name, venue.address, venue.contactPhone, venue.contactEmail].filter(Boolean).join(' · ')}</p> : null}
      </footer>
    </div>
  );
}
