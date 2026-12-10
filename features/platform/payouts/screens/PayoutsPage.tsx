import Link from 'next/link';
import { q, venueTimezone, canRead } from '../../lib/server';
import { label, money, when } from '../../lib/format';
import { Page, Tabs, Section, Row, Empty, Stat, Status, Meta, MoreLink } from '../../components/ui';
import { CloseRun } from '../components/CloseRun';
import { PayoutActions } from '../components/PayoutActions';
import { ActionButton } from '../../components/ActionButton';

const TABS = ['draft', 'approved', 'paid', 'void'];
export default async function PayoutsPage({ searchParams }: { searchParams?: Promise<{ tab?: string; n?: string; s?: string }> }) {
  const [tz, seesRuns] = await Promise.all([venueTimezone(), canRead('runs')]);
  const sp = (await searchParams) || {};
  const tab = TABS.includes(sp.tab || '') ? sp.tab! : 'draft';
  // A phone gets a short page: 20 payouts and 5 settlements, each with its own Show more.
  const take = Math.min(Math.max(parseInt(sp.n || '20', 10) || 20, 20), 400);
  const takeS = Math.min(Math.max(parseInt(sp.s || '5', 10) || 5, 5), 200);
  const more = (n: number, s: number) => `/dashboard/platform/payouts?${new URLSearchParams({ tab, n: String(n), s: String(s) })}`;
  const [{ comedianPayouts, comedianPayoutsCount, nothingDue }, { showSettlements, showSettlementsCount }, { runs }] = await Promise.all([
    q<any>(`query($s: ComedianPayoutStatusType!, $take: Int!) { comedianPayoutsCount(where: { status: { equals: $s }, amountCents: { gt: 0 } }) nothingDue: comedianPayoutsCount(where: { status: { equals: $s }, amountCents: { lte: 0 } }) comedianPayouts(where: { status: { equals: $s }, amountCents: { gt: 0 } }, orderBy: { createdAt: desc }, take: $take) { id status amountCents method reference comedian { id stageName payeeDetailsOnFile } show { title startsAt } run { notes startAt } } }`, { s: tab, take }),
    q<any>(`query($take: Int!) { showSettlementsCount showSettlements(orderBy: { createdAt: desc }, take: $take) { id status netCents ticketGrossCents feesCents refundsCents foodBeverageGrossCents minimumShortfallRevenueCents tipsCents talentCostCents show { title startsAt } } }`, { take: takeS }),
    seesRuns ? q<any>(`{ runs(orderBy: { startAt: desc }, take: 10) { id status runFeeCents startAt notes headliner { stageName } shows { status } } }`) : { runs: [] },
  ]);
  return (
    <Page title="Payouts">
      <p className="text-sm"><Link href="/dashboard/platform/payouts/statements" className="inline-flex min-h-11 items-center underline underline-offset-4">Pay statements by year</Link></p>
      <Tabs active={tab} items={TABS.map((t) => ({ key: t, label: label(t), href: `/dashboard/platform/payouts?tab=${t}` }))} />
      <div>
        {comedianPayouts.length ? comedianPayouts.map((p: any) => (
          <Row key={p.id} className="flex-nowrap items-start gap-x-3">
            <div className="min-w-0 flex-1 space-y-2">
  <span className="block min-w-0"><span className="font-medium">{p.comedian?.stageName}</span> <Meta>{p.show ? `${p.show.title} · ${when(p.show.startsAt, tz)}` : p.run ? `Run fee · ${p.run.notes || ''} · ${when(p.run.startAt, tz, 'day')}` : 'Manual payout'} · {p.method}{p.reference ? ` ${p.reference}` : ''}</Meta></span>
              {p.status === 'draft' && p.comedian && !p.comedian.payeeDetailsOnFile ? <div className="space-y-2"><p className="text-xs text-muted-foreground">Payee details are missing, so this cannot be approved yet.</p><ActionButton op="saveComedian" vars={{ comedianId: p.comedian.id, payeeDetailsOnFile: true }} confirm={`Confirm you hold ${p.comedian.stageName}'s tax form and payment details?`}>Payee details received</ActionButton></div> : <PayoutActions id={p.id} status={p.status} />}
            </div>
            <span className="shrink-0 whitespace-nowrap text-right font-mono text-xs tabular-nums">{money(p.amountCents)}</span>
          </Row>
        )) : <Empty>No payouts here.</Empty>}
        {comedianPayoutsCount > comedianPayouts.length ? <MoreLink shown={comedianPayouts.length} total={comedianPayoutsCount} href={more(take + 40, takeS)} /> : null}
        {nothingDue ? <p className="pt-3 text-xs text-muted-foreground">{nothingDue} more with nothing to pay (no fee or ticket share was earned) are not listed.</p> : null}
      </div>
      {seesRuns ? <Section title="Headliner runs">
        {runs.length ? runs.map((r: any) => {
          const open = r.shows.filter((x: any) => !['settled', 'cancelled'].includes(x.status)).length;
          return (
            <Row key={r.id}>
              <span className="min-w-0"><span className="font-medium">{r.headliner?.stageName}</span> <Meta>{r.notes} · {when(r.startAt, tz, 'day')} · {money(r.runFeeCents)} run fee · {r.shows.length} show{(r.shows.length) === 1 ? '' : 's'}{open ? ` · ${open} to settle` : ''}</Meta></span>
              <span className="inline-flex items-center gap-3"><Status value={r.status} />{r.status !== 'closed' && !open ? <CloseRun runId={r.id} /> : null}</span>
            </Row>
          );
        }) : <Empty>No runs.</Empty>}
      </Section> : null}
      <Section title="Nightly settlements">
        {showSettlements.length ? showSettlements.map((s: any) => (
          <div key={s.id} className="space-y-3 border-b py-4 last:border-b-0">
            <div className="flex flex-wrap items-center justify-between gap-2"><span className="font-medium">{s.show?.title} <Meta>{when(s.show?.startsAt, tz)}</Meta></span><Status value={s.status} /></div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <Stat name="Tickets" value={money(s.ticketGrossCents)} /><Stat name="Food and drink" value={money(s.foodBeverageGrossCents)} /><Stat name="Talent" value={money(s.talentCostCents)} /><Stat name="Net" value={money(s.netCents)} />
            </div>
          </div>
        )) : <Empty>No settlements yet.</Empty>}
        {showSettlementsCount > showSettlements.length ? <MoreLink shown={showSettlements.length} total={showSettlementsCount} href={more(take, takeS + 20)} /> : null}
      </Section>
    </Page>
  );
}
