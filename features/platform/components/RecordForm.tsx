'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { saveRecord } from '../actions/records';
import { pillClass } from './ActionButton';

export type FormField = {
  name: string; label: string; type: 'text' | 'number' | 'select' | 'textarea';
  options?: [string, string][]; help?: string; step?: string; min?: number; max?: number; maxLength?: number; placeholder?: string;
  /** Only shown while another field has one of these values. */
  when?: { field: string; in: string[] };
};

const cls = 'mt-1 block w-full rounded-md border bg-background px-3 text-base';

/** One plain form for an owner record: every field in words, 44px controls, one Save. */
export function RecordForm({ op, id, fields, initial, back, saveLabel = 'Save' }: {
  op: string; id?: string | null; fields: FormField[]; initial: Record<string, string>; back: string; saveLabel?: string;
}) {
  const router = useRouter();
  const [values, setValues] = React.useState(initial);
  const [error, setError] = React.useState('');
  const [pending, start] = React.useTransition();
  const set = (name: string, v: string) => { setValues((old) => ({ ...old, [name]: v })); setError(''); };
  const shown = fields.filter((f) => !f.when || f.when.in.includes(values[f.when.field]));
  return (
    <form className="max-w-xl space-y-4" onSubmit={(e) => {
      e.preventDefault();
      start(async () => {
        const r = await saveRecord(op, id ?? null, Object.fromEntries(shown.map((f) => [f.name, values[f.name] ?? ''])));
        if (!r.ok) setError(r.error); else { router.push(back); router.refresh(); }
      });
    }}>
      {shown.map((f) => (
        <label key={f.name} className="block text-sm font-medium">{f.label}
          {f.type === 'select' ? (
            <select className={cls + ' h-11'} value={values[f.name] ?? ''} onChange={(e) => set(f.name, e.target.value)}>
              {(f.options || []).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          ) : f.type === 'textarea' ? (
            <textarea className={cls + ' min-h-32 py-2'} value={values[f.name] ?? ''} maxLength={f.maxLength} onChange={(e) => set(f.name, e.target.value)} />
          ) : (
            <input className={cls + ' h-11'} type={f.type} inputMode={f.type === 'number' ? 'decimal' : undefined} step={f.step} min={f.min} max={f.max} maxLength={f.maxLength}
              placeholder={f.placeholder} value={values[f.name] ?? ''} onChange={(e) => set(f.name, e.target.value)} autoComplete="off" />
          )}
          {f.help ? <span className="mt-1 block text-xs font-normal text-muted-foreground">{f.help}</span> : null}
        </label>
      ))}
      {error ? <p role="alert" className="break-words text-sm text-red-600">{error}</p> : null}
      <div className="flex flex-wrap gap-2">
        <button type="submit" disabled={pending} className={pillClass + ' border bg-foreground px-5 text-background'}>{pending ? 'Saving' : saveLabel}</button>
        <Link href={back} className={pillClass + ' border px-5'}>Cancel</Link>
      </div>
    </form>
  );
}
