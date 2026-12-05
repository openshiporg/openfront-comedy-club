import { CheckoutForm } from '@/features/storefront/components/CheckoutForm';
import { myTickets } from '@/features/storefront/lib/account';
import { card, eyebrow } from '@/features/storefront/components/ui';

export const metadata = { title: 'Checkout', robots: { index: false } };

export default async function CheckoutPage({ searchParams }: { searchParams: Promise<{ hold?: string }> }) {
  const { hold } = await searchParams;
  const me = hold ? await myTickets() : null;
  return (
    <div className="mx-auto max-w-2xl space-y-6 pt-8">
      <div>
        <p className={eyebrow}>Your tickets</p>
        <h1 className="mt-2 font-display text-4xl font-medium tracking-tight sm:text-5xl">Checkout</h1>
      </div>
      <div className={`${card} p-5 sm:p-8`}>
        {hold ? <CheckoutForm holdKey={hold} buyer={me ? { name: me.name, email: me.email } : null} /> : <p className="text-sm text-muted-foreground">No tickets held. <a className="inline-flex min-h-11 items-center underline underline-offset-4" href="/#find">Choose a show</a>.</p>}
      </div>
    </div>
  );
}
