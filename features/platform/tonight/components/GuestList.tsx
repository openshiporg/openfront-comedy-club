'use client';
import * as React from 'react';
import { useRouter } from 'next/navigation';
import { runCommand } from '../../actions/commands';
import { describeScan } from '@/features/keystone/lib/doorQueue';
import { pillClass } from '../../components/ActionButton';
import { Status } from '../../components/ui';

export function GuestSearch({ showId, q }: { showId: string; q: string }) {
  return <form method="get" className="flex gap-2">
    <input type="hidden" name="show" value={showId} />
    <input name="q" defaultValue={q} aria-label="Find guest" placeholder="Name, email or order number" className="h-11 min-w-0 flex-1 rounded-md border bg-background px-3 text-base sm:text-sm" autoComplete="off" />
    <button type="submit" className={pillClass + ' border'}>Find</button>
  </form>;
}

export function GuestTicketRow({ ticket, showId, orderNumber, orderName }: { ticket: { id: string; ticketCode: string; status: string; holderName: string }; showId: string; orderNumber: string; orderName: string }) {
  const router = useRouter(); const [message, setMessage] = React.useState(''); const [pending, start] = React.useTransition();
  const act = (op: 'checkInTicket' | 'undoCheckIn', vars: Record<string, unknown>) => start(async () => {
    const uncertain = 'Could not confirm the change. Check the guest list before trying again.';
    try {
      const reply = await runCommand(op, vars);
      if (!reply.ok) setMessage(reply.error || uncertain);
      else if (op === 'checkInTicket') {
        // A completed scan can still be a refusal, including a duplicate at another door.
        const answer = reply.data;
        if (answer?.result === 'admitted') setMessage('');
        else if (['duplicate', 'wrong_show', 'void'].includes(answer?.result)) setMessage(describeScan(ticket.ticketCode, answer).text);
        else setMessage(uncertain);
      } else setMessage(reply.data?.status === 'valid' ? '' : uncertain);
    } catch {
      setMessage(uncertain);
    }
    // A stale action or lost reply may mean the ticket changed. Never replay it here.
    router.refresh();
  });
  return <div className="flex min-w-0 flex-nowrap items-start justify-between gap-3 border-b py-3 text-sm last:border-b-0">
    <div className="min-w-0 flex-1 space-y-1">
      <div className="break-words"><span className="font-medium">{ticket.holderName || orderName}</span> <span className="text-xs text-muted-foreground">{orderNumber} · <span className="font-mono">{ticket.ticketCode}</span></span></div>
      <div className="flex flex-wrap items-center gap-2"><Status value={ticket.status} />
        {ticket.status === 'valid' ? <button className={pillClass} disabled={pending} onClick={() => act('checkInTicket', { tokenOrCode: ticket.ticketCode, showId, method: 'manual' })}>Check in</button> : null}
        {ticket.status === 'checked_in' ? <button className={pillClass} disabled={pending} onClick={() => act('undoCheckIn', { ticketId: ticket.id, showId, reason: 'Checked in by mistake' })}>Undo check-in</button> : null}
      </div>
      {message ? <p role="alert" className="text-xs">{message}</p> : null}
    </div>
  </div>;
}
