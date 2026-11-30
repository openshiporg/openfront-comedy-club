import Link from 'next/link';
import { LayoutEditor } from '../components/LayoutEditor';
import { q, canRead } from '../../lib/server';
import { money } from '../../lib/format';
import { Page, Section, Row, Status, Meta } from '../../components/ui';

export default async function FloorMenuPage() {
  // Sections are readable only by whoever manages the floor, so show managers (who can read room names) still get the menu alone here.
  const seesRooms = await canRead('sections');
  const [{ rooms }, { menuItems }] = await Promise.all([
    !seesRooms ? { rooms: [] } : q<any>(`{ rooms(orderBy: { name: asc }) { id name capacity seatingMode active sections(orderBy: { sort: asc }) { id name tables(orderBy: { label: asc }) { id label seats x y shape } } } }`),
    q<any>(`{ menuItems(orderBy: [{ category: asc }, { name: asc }], take: 200) { id name category priceCents countsTowardMinimum active } }`),
  ]);
  return (
    <Page title={seesRooms ? 'Floor & menu' : 'Menu'}>
      {rooms.map((r: any) => (
        <Section key={r.id} title={`${r.name} · ${r.capacity} seat${(r.capacity) === 1 ? '' : 's'} · ${r.seatingMode === 'tables' ? 'tables' : 'general admission'}`} aside={<Link className="inline-flex min-h-11 min-w-11 items-center justify-center text-sm underline underline-offset-4" href={`/dashboard/platform/floor-menu/rooms/${r.id}`}>Edit</Link>}>
          {r.sections.map((s: any) => (
            <div key={s.id} className="mb-4">
              <div className="mb-2 font-mono text-xs uppercase tracking-wide">{s.name} <span className="text-muted-foreground">{s.tables.length} table{(s.tables.length) === 1 ? '' : 's'} · {s.tables.reduce((n: number, t: any) => n + t.seats, 0)} seats</span></div>
              <div className="flex flex-wrap gap-2">
                {s.tables.map((t: any) => <span key={t.id} className={`flex size-12 flex-col items-center justify-center border text-xs ${t.shape === 'round' ? 'rounded-full' : 'rounded-md'}`}><span className="font-mono font-semibold">{t.label}</span><span className="text-muted-foreground">{t.seats}</span></span>)}
              </div>
            </div>
          ))}
          {r.seatingMode === 'tables' ? (
            <details className="mt-2 border-t pt-3">
              <summary className="inline-flex min-h-11 cursor-pointer items-center text-sm underline underline-offset-4">Edit layout</summary>
              <div className="mt-3"><LayoutEditor roomId={r.id} sections={r.sections.map((s: any) => ({ id: s.id, name: s.name, tables: s.tables.map((t: any) => ({ id: t.id, label: t.label, seats: t.seats, shape: t.shape || 'round' })) }))} /></div>
            </details>
          ) : null}
          {!r.sections.length && r.seatingMode !== 'tables' ? <Meta>General admission, no tables.</Meta> : null}
        </Section>
      ))}
      <Section title="Menu" aside={<Link className="inline-flex min-h-11 items-center text-sm underline underline-offset-4" href="/dashboard/platform/floor-menu/menu/new">Add item</Link>}>
        {menuItems.map((m: any) => (
          <Row key={m.id} href={`/dashboard/platform/floor-menu/menu/${m.id}`}>
            <span className="min-w-0"><span className="font-medium">{m.name}</span> <Meta>{m.category === 'na' ? 'non-alcoholic' : m.category}{m.countsTowardMinimum ? ' · counts toward minimum' : ''}</Meta></span>
            <span className="inline-flex gap-3"><span className="font-mono text-xs">{money(m.priceCents)}</span><Status value={m.active ? 'active' : 'paused'} /></span>
          </Row>
        ))}
      </Section>
    </Page>
  );
}
