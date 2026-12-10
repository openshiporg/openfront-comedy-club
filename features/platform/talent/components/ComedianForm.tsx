'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { runCommand } from '../../actions/commands';
import { pillClass } from '../../components/ActionButton';

type Comedian = { id: string; stageName: string; legalName: string; email: string; phone: string; homeCity: string; defaultFeeCents: number; payeeDetailsOnFile: boolean };
const field = 'h-11 w-full rounded-md border bg-background px-3 text-base sm:text-sm';

/** Add a comedian, or edit one: contact, default fee and whether payee details are on file (needed before a payout can be approved). */
export function ComedianForm({ comedian }: { comedian?: Comedian }) {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [error, setError] = React.useState('');
  const [pending, start] = React.useTransition();
  const blank = { stageName: comedian?.stageName || '', legalName: comedian?.legalName || '', email: comedian?.email || '', phone: comedian?.phone || '', homeCity: comedian?.homeCity || '', fee: comedian ? String((comedian.defaultFeeCents || 0) / 100) : '', onFile: comedian?.payeeDetailsOnFile || false };
  const [v, setV] = React.useState(blank);
  const set = (k: keyof typeof blank) => (e: React.ChangeEvent<HTMLInputElement>) => setV((s) => ({ ...s, [k]: e.target.value }));
  if (!open) return <button type="button" className={pillClass + (comedian ? '' : ' border')} onClick={() => { setV(blank); setError(''); setOpen(true); }}>{comedian ? 'Edit' : 'Add comedian'}</button>;
  const name = comedian ? `${comedian.stageName} ` : '';
  const save = () => start(async () => {
    setError('');
    const fee = Math.round(Number(v.fee || 0) * 100);
    if (!v.stageName.trim()) return setError('Stage name is required');
    if (!Number.isFinite(fee) || fee < 0) return setError('Enter a fee of zero or more');
    // empty text is sent as a single space so a cleared field is saved as empty rather than skipped
    const t = (s: string) => s.trim() || ' ';
    const r = await runCommand('saveComedian', { comedianId: comedian?.id, stageName: v.stageName.trim(), legalName: t(v.legalName), email: t(v.email), phone: t(v.phone), homeCity: t(v.homeCity), defaultFeeCents: fee, payeeDetailsOnFile: v.onFile });
    if (!r.ok) return setError(r.error);
    setOpen(false); router.refresh();
  });
  return (
    <div className="w-full basis-full space-y-3 rounded-lg border p-3" data-testid="comedian-form">
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="space-y-1 text-sm"><span>Stage name</span><input className={field} value={v.stageName} onChange={set('stageName')} maxLength={120} aria-label={`${name}stage name`} /></label>
        <label className="space-y-1 text-sm"><span>Legal name (for pay statements)</span><input className={field} value={v.legalName} onChange={set('legalName')} maxLength={200} aria-label={`${name}legal name`} /></label>
        <label className="space-y-1 text-sm"><span>Email</span><input className={field} type="email" inputMode="email" autoCapitalize="none" value={v.email} onChange={set('email')} maxLength={200} aria-label={`${name}email`} /></label>
        <label className="space-y-1 text-sm"><span>Phone</span><input className={field} type="tel" inputMode="tel" value={v.phone} onChange={set('phone')} maxLength={40} aria-label={`${name}phone`} /></label>
        <label className="space-y-1 text-sm"><span>Home city</span><input className={field} value={v.homeCity} onChange={set('homeCity')} maxLength={120} aria-label={`${name}home city`} /></label>
        <label className="space-y-1 text-sm"><span>Default fee per set ($)</span><input className={field} inputMode="decimal" value={v.fee} onChange={(e) => setV((s) => ({ ...s, fee: e.target.value.replace(/[^\d.]/g, '') }))} aria-label={`${name}default fee in dollars`} /></label>
      </div>
      <label className="flex min-h-11 items-center gap-3 text-sm"><input type="checkbox" className="size-5" checked={v.onFile} onChange={(e) => setV((s) => ({ ...s, onFile: e.target.checked }))} /><span>Payee details on file (tax form and how to pay them). Payouts cannot be approved without this.</span></label>
      <div className="flex flex-wrap gap-2">
        <button type="button" className={pillClass + ' border'} disabled={pending} onClick={save}>{pending ? 'Saving' : comedian ? 'Save' : 'Add comedian'}</button>
        <button type="button" className={pillClass} disabled={pending} onClick={() => setOpen(false)}>Cancel</button>
      </div>
      {error ? <p role="alert" className="text-xs text-red-600">{error}</p> : null}
    </div>
  );
}
