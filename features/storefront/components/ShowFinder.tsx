'use client';

import { useState } from 'react';
import Link from 'next/link';
import { eyebrow } from './ui';

export type FinderShow = {
  id: string; title: string; day: string; dayLabel: string; time: string; doors: string;
  age: string; room: string; priceLabel: string; available: boolean; left: number;
  kind: string; bill: string[][]; lineup: string; portrait: string | null; portraitName: string;
};

const kinds = [['all', 'All shows'], ['standup', 'Stand-up'], ['openmic', 'Open mic']] as const;

const filterPill = 'min-h-11 max-w-full cursor-pointer rounded-full border border-neutral-300 bg-[var(--sf-surface)] px-4 text-base font-medium text-neutral-950 transition hover:border-[var(--brand-accent)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-accent)]';

// The same title can have different casts, age limits or rooms even on one night.
function groupBills(shows: FinderShow[]) {
  const bills = new Map<string, FinderShow[]>();
  for (const show of shows) {
    const key = JSON.stringify([show.day, show.title, show.bill, show.age, show.room]);
    const run = bills.get(key);
    if (run) run.push(show);
    else bills.set(key, [show]);
  }
  return Array.from(bills.values());
}

function Showtime({ show, featured }: { show: FinderShow; featured: boolean }) {
  const solid = featured && show.available;
  return (
    <Link href={`/shows/${show.id}`} aria-label={`${show.title}, ${show.dayLabel}, show ${show.time}, ${show.room}, ${show.priceLabel}`}
      className={`group flex min-h-16 items-center justify-between gap-3 rounded-lg border px-4 py-3 transition focus-visible:outline-offset-4 ${solid
        ? 'border-transparent bg-[var(--brand-accent)] text-[var(--brand-ink)] hover:bg-[var(--brand-accent-hover)]'
        : 'border-neutral-300 bg-[var(--sf-surface)] text-neutral-950 hover:border-[var(--brand-accent)]'}`}>
      <span>
        <span className="block text-lg font-semibold leading-tight tabular-nums">{show.time}</span>
        {show.doors && <span className="block text-xs">Doors {show.doors}</span>}
      </span>
      <span className="ml-auto text-right text-sm font-medium">
        {show.priceLabel}
        {show.left > 0 && show.left <= 20 && <span className="block text-xs">{show.left} left</span>}
      </span>
      <span aria-hidden className="text-xl transition-transform group-hover:translate-x-0.5">→</span>
    </Link>
  );
}

function Poster({ run, featured, today }: { run: FinderShow[]; featured: boolean; today: string }) {
  const [show] = run;
  const info = [show.room, show.age].filter(Boolean).join(' · ');
  const date = show.day === today ? `Today · ${show.dayLabel}` : show.dayLabel;
  return (
    <article className={featured
      ? 'relative isolate overflow-hidden rounded-2xl bg-[#160c11] lg:grid lg:min-h-[31rem] lg:grid-cols-[55%_45%]'
      : 'grid grid-cols-[5rem_minmax(0,1fr)] items-center gap-4 border-b border-neutral-200 py-6 sm:grid-cols-[8rem_minmax(0,1fr)] sm:gap-6 lg:grid-cols-[9rem_minmax(0,1fr)_22rem] lg:gap-9'}>
      <div className={featured
        ? 'relative h-60 sm:h-80 lg:absolute lg:inset-y-0 lg:right-0 lg:h-full lg:w-[52%]'
        : 'relative aspect-[4/5] overflow-hidden rounded-lg bg-neutral-100'}>
        <img src={show.portrait || '/storefront/stage.webp'} alt={show.portrait ? show.portraitName : ''}
          loading={featured ? 'eager' : 'lazy'} fetchPriority={featured ? 'high' : 'auto'}
          className="absolute inset-0 size-full object-cover object-[center_24%]" />
        {featured && <div className="absolute inset-0 bg-[linear-gradient(0deg,#160c11,transparent_40%)] lg:bg-[linear-gradient(90deg,#160c11,transparent_45%)]" />}
      </div>
      <div className={featured ? 'relative -mt-9 self-center px-5 pb-6 sm:px-10 lg:mt-0 lg:py-12' : 'min-w-0'}>
        <p className={featured ? eyebrow : 'text-xs font-semibold uppercase tracking-wider text-[var(--brand-accent)]'}>{date}</p>
        <h2 className={`mt-2 break-words font-display font-medium leading-[1.03] tracking-tight text-[#fbf3e8] ${featured ? 'text-4xl sm:text-6xl xl:text-7xl' : 'text-2xl sm:text-4xl'}`}>{show.title}</h2>
        {show.lineup && <p className={`mt-3 break-words text-neutral-800 ${featured ? 'sm:text-lg' : 'text-sm sm:text-base'}`}>{show.lineup}</p>}
        <p className="mt-2 text-sm text-neutral-600">{info}</p>
        {featured && (
          <div className="mt-6 max-w-md space-y-2">
            <p className="text-sm font-semibold">{run.length > 1 ? 'Choose a showtime' : 'Showtime'}</p>
            {run.map((s) => <Showtime key={s.id} show={s} featured />)}
          </div>
        )}
      </div>
      {!featured && <div className="col-span-full space-y-2 lg:col-span-1">
        {run.map((s) => <Showtime key={s.id} show={s} featured={false} />)}
      </div>}
    </article>
  );
}

export function ShowFinder({ shows, today }: { shows: FinderShow[]; today: string }) {
  const [selectedKind, setKind] = useState('all');
  const [selectedDay, setDay] = useState('');
  const availableKinds = new Set(shows.map(s => s.kind));
  const days = Array.from(new Map(shows.map((s) => [s.day, s.dayLabel])));
  // A schedule refresh can remove a date or hide the kind menu. Drop only
  // vanished choices, not a valid combination that happens to have no hits.
  const kind = availableKinds.has(selectedKind) ? selectedKind : 'all';
  const day = days.some(([key]) => key === selectedDay) ? selectedDay : '';
  if (kind !== selectedKind) setKind(kind);
  if (day !== selectedDay) setDay(day);
  const hits = shows.filter((s) => (kind === 'all' || s.kind === kind) && (!day || day === s.day));
  const runs = groupBills(hits);
  return (
    <section id="shows" className="scroll-mt-4 pt-4 sm:pt-7">
      <div id="find" className="mb-5 flex scroll-mt-4 flex-wrap items-center justify-between gap-3 border-t border-neutral-200 pt-5">
        <h1 className="font-display text-3xl tracking-tight sm:text-4xl">Shows</h1>
        <div className="flex max-w-full flex-wrap gap-2">
          {availableKinds.size > 1 && (
            <select aria-label="Kind of show" value={kind} onChange={(e) => setKind(e.target.value)} className={filterPill}>
              {kinds.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          )}
          <select aria-label="Date" value={day} onChange={(e) => setDay(e.target.value)} className={filterPill}>
            <option value="">Any date</option>
            {days.map(([key, label]) => <option key={key} value={key}>{label}</option>)}
          </select>
        </div>
      </div>
      <p role="status" className="sr-only">{hits.length} performances</p>
      {runs.map((run, i) => <Poster key={run[0].id} run={run} featured={i === 0} today={today} />)}
      {!runs.length && <div className="py-10">
        <p>No shows match these filters.</p>
        <button type="button" className="min-h-11 text-[var(--brand-accent)] underline" onClick={() => { setDay(''); setKind('all'); }}>Show all performances</button>
      </div>}
    </section>
  );
}
