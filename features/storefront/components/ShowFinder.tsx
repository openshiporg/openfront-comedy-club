'use client';

import * as React from 'react';
import Link from 'next/link';
import { card, sectionTitle } from './ui';

export type FinderShow = { id: string; title: string; when: string; day: string; time?: string; age: string; room: string; from: string; kind: string; lineup?: string; left?: number | null };

const KINDS = [['all', 'All shows'], ['standup', 'Stand-up'], ['openmic', 'Open mic']] as const;
const pill = (on: boolean) => `min-h-11 shrink-0 rounded-full border px-4 text-sm transition ${on ? 'border-[var(--brand-accent)] bg-[var(--brand-accent)] font-semibold text-[var(--brand-ink)]' : 'border-neutral-300 text-neutral-700 hover:border-neutral-500'}`;

/** Every show on sale, grouped by night. Filter by kind and by date; each row carries its lineup, room, price and what is left. */
export function ShowFinder({ shows, days }: { shows: FinderShow[]; days: string[] }) {
  const [kind, setKind] = React.useState<string>('all');
  const [day, setDay] = React.useState('');
  const hits = shows.filter((s) => (kind === 'all' || s.kind === kind) && (!day || s.day === day));
  const groups = days.map((d) => ({ day: d, rows: hits.filter((s) => s.day === d) })).filter((g) => g.rows.length);
  const kinds = KINDS.filter(([k]) => k === 'all' || shows.some((s) => s.kind === k));
  return (
    <section id="find" className="scroll-mt-6">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <h2 className={`${sectionTitle} mb-0`}>Find a show</h2>
        {kinds.length > 2 ? (
          <div className="inline-flex rounded-full bg-neutral-100 p-1 text-sm" role="tablist" aria-label="Kind of show">
            {kinds.map(([k, l]) => <button key={k} type="button" role="tab" aria-selected={kind === k} onClick={() => setKind(k)} className={`min-h-11 rounded-full px-4 ${kind === k ? 'bg-[var(--sf-surface)] font-medium shadow-sm' : 'text-neutral-500'}`}>{l}</button>)}
          </div>
        ) : null}
      </div>
      <div className="-mx-4 mb-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0" role="group" aria-label="Date">
        <button type="button" aria-pressed={!day} onClick={() => setDay('')} className={pill(!day)}>Any date</button>
        {days.map((d) => <button key={d} type="button" aria-pressed={day === d} onClick={() => setDay(day === d ? '' : d)} className={pill(day === d)}>{d}</button>)}
      </div>
      <div className={`${card} divide-y divide-neutral-200`}>
        {groups.map((g) => (
          <div key={g.day} className="grid gap-x-6 p-4 sm:grid-cols-[9rem_minmax(0,1fr)] sm:p-5">
            <p className="pb-1 font-display text-lg text-[var(--brand-accent)] sm:pt-2">{g.day}</p>
            <ul className="divide-y divide-neutral-100">
              {g.rows.map((s) => (
                <li key={s.id}>
                  <Link href={`/shows/${s.id}`} className="group grid min-h-14 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 py-2.5">
                    <span className="min-w-0">
                      <span className="block font-medium text-neutral-950 group-hover:text-[var(--brand-accent)]">{s.title}</span>
                      <span className="block text-sm text-neutral-500 sm:truncate">{[s.time || s.when, s.room, s.age].filter(Boolean).join(' · ')}</span>
                      {s.lineup ? <span className="block text-sm text-neutral-600 sm:truncate">{s.lineup}</span> : null}
                    </span>
                    <span className="flex shrink-0 flex-col items-end gap-1 text-sm sm:flex-row sm:items-center sm:gap-3">
                      {typeof s.left === 'number' && s.left > 0 && s.left <= 20 ? <span className="rounded-full border border-[var(--brand-accent)]/50 px-2 py-0.5 text-xs font-medium text-[var(--brand-accent)]">{s.left} left</span> : null}
                      <span className="whitespace-nowrap tabular-nums text-neutral-800">{s.from} <span aria-hidden className="ml-1 inline-block text-[var(--brand-accent)] transition group-hover:translate-x-0.5">→</span></span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
        {!groups.length ? <p className="p-5 text-sm text-neutral-500">No shows match.</p> : null}
      </div>
    </section>
  );
}
