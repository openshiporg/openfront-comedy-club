import { notFound } from 'next/navigation';
import { keystoneContext } from '@/features/keystone/context';
import { HolderTicket } from '@/features/storefront/components/HolderTicket';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Your ticket', robots: { index: false } };

export default async function TicketPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const found = await keystoneContext.prisma.ticket.findUnique({ where: { ticketCode: code }, select: { id: true } });
  if (!found) notFound();
  return (
    <div className="mx-auto max-w-2xl space-y-6 pt-8">
      <h1 className="font-display text-4xl font-medium tracking-tight sm:text-5xl">Your ticket</h1>
      <HolderTicket ticketCode={code} />
    </div>
  );
}
