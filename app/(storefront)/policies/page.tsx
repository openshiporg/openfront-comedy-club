import Link from 'next/link';
import { venueContent, selfCancelHours } from '@/features/storefront/lib/venue';
import { ageLabel } from '@/features/storefront/lib/format';
import { card } from '@/features/storefront/components/ui';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Policies', description: 'Refunds and cancellations, house rules, how we take payment and what we keep about you.' };

const h2 = 'text-base font-semibold tracking-tight';
const body = 'mt-2 space-y-2 text-sm text-neutral-700';
const link = 'inline-flex min-h-11 items-center underline underline-offset-4';

export default async function PoliciesPage() {
  const [{ venue }, hours] = await Promise.all([venueContent(), selfCancelHours()]);
  const name = venue?.name || 'the club';
  return (
    <div className="mx-auto max-w-2xl space-y-6 pt-8">
      <h1 className="font-display text-4xl font-medium tracking-tight sm:text-5xl">Policies</h1>
      <section id="refunds" className={`${card} scroll-mt-6 p-5`}>
        <h2 className={h2}>Refunds and cancellations</h2>
        <div className={body}>
          {hours > 0
            ? <p>You can cancel an order yourself, for a full refund to the card you paid with, up to {hours} {hours === 1 ? 'hour' : 'hours'} before the show starts. Open Find my order or My tickets and choose Cancel.</p>
            : <p>Orders cannot be cancelled online. Ask the venue about a refund.</p>}
          {hours > 0 ? <p><Link className={link} href="/lookup">Find my order</Link></p> : null}
          <p>After that, refunds are at the venue&apos;s discretion. Ask at the door or contact us.</p>
          <p>If we cancel a show, every ticket for it is refunded in full.</p>
          <p>Refunds go back to the original card. Your bank decides how fast it appears, usually within 5 to 10 business days.</p>
        </div>
      </section>
      <section id="house-rules" className={`${card} scroll-mt-6 p-5`}>
        <h2 className={h2}>House rules</h2>
        <div className={body}>
          {venue ? <p>Age: {ageLabel(venue.defaultAgeRestriction || 'all')} unless the show page says otherwise. Bring a photo ID.</p> : null}
          {venue && venue.drinkMinimumItems > 0 ? <p>There is a {venue.drinkMinimumItems}-item minimum per guest from the menu during the show.</p> : null}
          {venue?.policies ? <p className="whitespace-pre-line">{venue.policies}</p> : null}
        </div>
      </section>
      <section id="terms" className={`${card} scroll-mt-6 p-5`}>
        <h2 className={h2}>Tickets and payment</h2>
        <div className={body}>
          <p>The price, fees and tax are shown before you pay. Your card is charged when you place the order.</p>
          <p>Card payments are handled by Stripe. Your card number goes straight to Stripe and is never stored by {name}.</p>
          <p>Each ticket has its own code and is scanned once at the door. You can pass a ticket to someone else from its ticket page.</p>
          <p>Lineups can change. A change of performer on a multi-act show is not by itself a reason for a refund.</p>
        </div>
      </section>
      <section id="privacy" className={`${card} scroll-mt-6 p-5`}>
        <h2 className={h2}>Privacy</h2>
        <div className={body}>
          <p>When you order we keep your name, email, phone number if you give one, and what you bought. We use them to send your tickets, check you in and handle refunds.</p>
          <p>If you create an account we also keep your sign-in details so you can see your tickets later.</p>
          <p>We do not sell your details. They are shared only with the companies that run payment and email for us.</p>
          <p>To see or remove what we hold about you, contact the venue.</p>
        </div>
      </section>
      <section id="contact" className={`${card} scroll-mt-6 p-5`}>
        <h2 className={h2}>Contact</h2>
        <div className={body}>
          <p>{name}{venue?.address ? <><br />{venue.address}</> : null}</p>
          {venue?.contactPhone ? <p><a className={link} href={`tel:${venue.contactPhone.replace(/[^+\d]/g, '')}`}>{venue.contactPhone}</a></p> : null}
          {venue?.contactEmail ? <p><a className={link} href={`mailto:${venue.contactEmail}`}>{venue.contactEmail}</a></p> : null}
          {!venue?.contactPhone && !venue?.contactEmail ? <p>For help with an order, reply to your ticket email or ask at the box office on a show night.</p> : null}
        </div>
      </section>
    </div>
  );
}
