import { q } from '../../lib/server';
import { Page, Row, Empty, Status, Meta } from '../../components/ui';

export default async function PaymentProvidersPage() {
  const { paymentProviders } = await q<any>(`{ paymentProviders(orderBy: { name: asc }) { id name code isInstalled createPaymentFunction } }`);
  const { authenticatedItem } = await q<{ authenticatedItem?: { role?: { canManagePayments?: boolean } } }>(`{ authenticatedItem { ... on User { role { canManagePayments } } } }`);
  const canManage = authenticatedItem?.role?.canManagePayments === true;
  const stripeReady = Boolean(process.env.NEXT_PUBLIC_STRIPE_KEY && process.env.STRIPE_SECRET_KEY);
  return (
    <Page title="Payment providers">
      {canManage ? <p className="text-sm text-muted-foreground">Providers are installed by club setup. Card keys are set where the site is hosted, not here.</p> : null}
      {paymentProviders.length ? paymentProviders.map((p: any) => (
        <Row key={p.id}>
          <span className="min-w-0"><span className="font-medium">{p.name}</span> {canManage ? <Meta>{p.createPaymentFunction === 'stripe' ? `Card keys ${stripeReady ? 'set' : 'missing'}` : 'Taken at the venue'}</Meta> : null}</span>
          <Status value={p.isInstalled ? 'active' : 'paused'} />
        </Row>
      )) : <Empty>No providers. Run club setup from the sidebar.</Empty>}
    </Page>
  );
}
