'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { runCommand } from '../../actions/commands';
import { ActionButton, pillClass } from '../../components/ActionButton';
import { Status } from '../../components/ui';
import { ApprovalControl } from '../../approvals/components/ApprovalControl';
import { money } from '../../lib/format';
import { ClientOnly } from '../../components/ClientOnly';
import { CardTender } from './CardTender';
import { checkBill } from '../../../keystone/lib/money';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Command, CommandItem, CommandList, CommandInput, CommandEmpty } from '@/components/ui/command';

const seg = (on: boolean) => 'inline-flex min-h-11 items-center rounded-md px-3 text-sm font-medium transition ' + (on ? 'bg-background shadow-sm' : 'text-muted-foreground');
type Item = { id: string; name: string; qty: number; priceCents: number; voided: boolean; countsTowardMinimum: boolean };
export function CheckPanel({ check, menu }: { check: { id: string; status: string; guestCount: number; minimumItemsRequired: number; minimumItemsMet: boolean; items: Item[]; seat: string; taxBps?: number; minimumUnitPriceCents?: number; minimumCentsFloor?: number }; menu: { id: string; name: string; priceCents: number }[] }) {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [error, setError] = React.useState('');
  const [tip, setTip] = React.useState('');
  const [correction, setCorrection] = React.useState('');
  const [reason, setReason] = React.useState('');
  const [approval, setApproval] = React.useState('');
  const [left, setLeft] = React.useState(false);
  const [pending, start] = React.useTransition();
  const live = check.items.filter((i) => !i.voided);
  const subtotal = live.reduce((n, i) => n + i.qty * i.priceCents, 0);
  const have = live.filter((i) => i.countsTowardMinimum).reduce((n, i) => n + i.qty, 0);
  const tipCents = Math.round(Number(tip || 0) * 100);
  // the same sum the server closes the check with, so the server can read the total to the table before taking payment
  const bill = check.taxBps == null ? null : checkBill({ items: live, requiredItems: check.minimumItemsRequired, cheapestCents: check.minimumUnitPriceCents || 0, floorCents: check.minimumCentsFloor || 0, taxBps: check.taxBps, tipCents });
  const line = (name: string, cents: number, strong = false) => <div className={'flex justify-between gap-3 py-0.5 text-sm' + (strong ? ' font-medium' : ' text-muted-foreground')}><span>{name}</span><span className="font-mono text-xs">{money(cents)}</span></div>;
  return (
    <div className="space-y-3 rounded-lg border p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-medium">{check.seat}</span>
        <Status value={check.status} />
      </div>
      <p className="text-xs text-muted-foreground">{have} of {check.minimumItemsRequired} minimum items · {check.guestCount} guest{(check.guestCount) === 1 ? '' : 's'}</p>
      <div>{live.map((i) => <div key={i.id} className="flex items-center justify-between gap-3 py-1 text-sm"><span className="min-w-0 flex-1 break-words">{i.qty} × {i.name}</span><span className="font-mono text-xs">{money(i.qty * i.priceCents)}</span>{check.status === 'open' ? <button type="button" aria-label={`Void ${i.name}`} className="-my-2 inline-flex min-h-11 min-w-11 items-center justify-end text-xs underline" onClick={() => setCorrection(i.id)}>Void</button> : null}</div>)}</div>
      {bill && live.length && ['open', 'presented'].includes(check.status) ? <div className="border-t pt-2" data-testid="check-bill">
        {bill.minimumShortfallCents ? line(`Minimum not met (${check.minimumItemsRequired - have} short)`, bill.minimumShortfallCents) : null}
        {line('Subtotal', bill.subtotalCents)}
        {line('Tax', bill.taxCents)}
        {bill.tipCents ? line('Tip', bill.tipCents) : null}
        {line('Total', bill.totalCents, true)}
      </div> : null}
      {['open', 'presented'].includes(check.status) ? (
        <div className="flex flex-wrap items-center gap-2">
          {check.status === 'open' ? <>
          <ClientOnly placeholder={<button type="button" className={pillClass + ' border'}>Add item</button>}>
          <Popover open={open} onOpenChange={setOpen}>
            <PopoverTrigger asChild><button type="button" className={pillClass + ' border'}>Add item</button></PopoverTrigger>
            <PopoverContent className="w-[min(92vw,22rem)] p-0" align="start">
              <Command>
                <CommandInput placeholder="Find an item" />
                <CommandList>
                  <CommandEmpty>No items</CommandEmpty>
                  {menu.map((m) => (
                    <CommandItem key={m.id} value={m.name} onSelect={() => { setOpen(false); start(async () => { const r = await runCommand('addCheckItem', { checkId: check.id, menuItemId: m.id, qty: 1 }); if (!r.ok) setError(r.error); else router.refresh(); }); }}>
                      <span className="flex-1">{m.name}</span><span className="font-mono text-xs">{money(m.priceCents)}</span>
                    </CommandItem>
                  ))}
                </CommandList>
              </Command>
            </PopoverContent>
          </Popover>
          </ClientOnly>
          <input value={tip} onChange={(e) => setTip(e.target.value.replace(/[^\d.]/g, ''))} inputMode="decimal" placeholder="Tip" aria-label="Tip in dollars" className="h-11 w-20 rounded-md border bg-background px-2 text-base sm:text-sm" />
          <button type="button" disabled={pending} className={pillClass + ' border'} onClick={() => start(async () => { setError(''); const r = await runCommand('closeCheck', { checkId: check.id, tipCents: Math.round(Number(tip || 0) * 100) }); if (!r.ok) setError(r.error); else router.refresh(); })}>Close check</button>
          </> : null}
          <CardTender checkId={check.id} presented={check.status === 'presented'} tipCents={Math.round(Number(tip || 0) * 100)} onError={setError} />
        </div>
      ) : null}
      {check.status === 'open' ? <div className="flex flex-wrap gap-2"><button className={pillClass} onClick={() => setCorrection('waive')}>Waive minimum</button><button className={pillClass} onClick={() => setCorrection('check')}>Void check</button></div> : null}
      {correction ? <div className="space-y-2 border-t pt-3"><p className="text-sm">{correction === 'waive' ? 'Waive minimum' : correction === 'check' ? `Void check · ${money(subtotal)}` : 'Void item'}</p><input aria-label="Correction reason" placeholder="Reason" value={reason} onChange={e => setReason(e.target.value)} className="h-11 w-full rounded-md border bg-background px-3 text-base sm:text-sm" />
        {correction === 'check' ? <div className="flex flex-wrap gap-1 rounded-lg bg-muted p-1" role="group" aria-label="Party">
          <button type="button" aria-pressed={!left} className={seg(!left)} onClick={() => setLeft(false)}>Party stays</button>
          <button type="button" aria-pressed={left} className={seg(left)} onClick={() => setLeft(true)}>Party left, free table</button>
        </div> : null}
        <ApprovalControl actionType={correction === 'waive' ? 'waive_minimum' : correction === 'check' ? 'void_check' : 'void_item'} targetId={correction === 'waive' || correction === 'check' ? check.id : correction} amount={correction === 'waive' ? null : correction === 'check' ? subtotal : (() => { const i = live.find(i => i.id === correction); return i ? i.priceCents * i.qty : 0; })()} reason={reason} onApproval={setApproval} />
        <button className={pillClass} disabled={pending || !approval} onClick={() => start(async () => {
          const r = correction === 'check' ? await runCommand('voidCheck', { checkId: check.id, reason, approvalId: approval, leftVenue: left }) : await runCommand(correction === 'waive' ? 'closeCheck' : 'voidCheckItem', correction === 'waive' ? { checkId: check.id, waive: true, reason, approvalId: approval, tipCents: Math.round(Number(tip || 0) * 100) } : { checkId: check.id, itemId: correction, reason, approvalId: approval });
          if (!r.ok) setError(r.error); else { setCorrection(''); setApproval(''); router.refresh(); }
        })}>{correction === 'waive' ? 'Close with waiver' : correction === 'check' ? 'Void check' : 'Confirm void'}</button><button className={pillClass} onClick={() => setCorrection('')}>Cancel</button>
      </div> : null}
      {error ? <p role="alert" className="text-xs text-red-600">{error}</p> : null}
    </div>
  );
}
