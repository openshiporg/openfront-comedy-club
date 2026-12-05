import { SlotResponse } from '@/features/storefront/components/SlotResponse';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Your lineup slot', robots: { index: false } };

export default async function RespondPage({ searchParams }: { searchParams: Promise<{ slot?: string }> }) {
  const { slot } = await searchParams;
  return (
    <div className="mx-auto max-w-2xl space-y-6 pt-8">
      <h1 className="font-display text-4xl font-medium tracking-tight sm:text-5xl">Your lineup slot</h1>
      {slot ? <SlotResponse slotId={slot} /> : <p className="text-sm text-muted-foreground">No slot in this link.</p>}
    </div>
  );
}
