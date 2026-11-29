import { notFound } from 'next/navigation';
import { q } from '../../lib/server';
import { Page } from '../../components/ui';
import { RecordForm, type FormField } from '../../components/RecordForm';

const yesNo = (yes: string, no: string): [string, string][] => [['true', yes], ['false', no]];
const dollars = (cents: number | null | undefined) => ((cents || 0) / 100).toFixed(2);
const percent = (bps: number | null | undefined) => String((bps || 0) / 100);

const promoFields: FormField[] = [
  { name: 'code', label: 'Code', type: 'text', maxLength: 40, placeholder: 'FRIENDS10', help: 'What the guest types at checkout. Letters, numbers, dashes.' },
  { name: 'discountType', label: 'Discount', type: 'select', options: [['percent_bps', 'Percent off'], ['amount_cents', 'Dollars off each ticket'], ['comp', 'Free ticket']] },
  { name: 'value', label: 'Amount', type: 'number', step: '0.01', min: 0, help: 'For percent off enter 10 for 10%. For dollars off enter 5 for $5.00.', when: { field: 'discountType', in: ['percent_bps', 'amount_cents'] } },
  { name: 'perOrderLimit', label: 'Discounted tickets per order', type: 'number', step: '1', min: 1, max: 20 },
  { name: 'maxUses', label: 'Total uses allowed', type: 'number', step: '1', min: 1, help: 'Leave empty for no limit.' },
  { name: 'status', label: 'Status', type: 'select', options: [['active', 'Active'], ['paused', 'Paused']] },
];

export function NewPromoCodePage() {
  return (
    <Page title="Add promo code" crumbs={[{ label: 'Promo codes', href: '/dashboard/platform/promo-codes' }]}>
      <RecordForm op="createPromoCode" fields={promoFields} back="/dashboard/platform/promo-codes" saveLabel="Add code"
        initial={{ code: '', discountType: 'percent_bps', value: '', perOrderLimit: '1', maxUses: '', status: 'active' }} />
    </Page>
  );
}

const menuFields: FormField[] = [
  { name: 'name', label: 'Name', type: 'text', maxLength: 80 },
  { name: 'category', label: 'Category', type: 'select', options: [['drink', 'Drink'], ['food', 'Food'], ['na', 'Non-alcoholic']] },
  { name: 'priceCents', label: 'Price in dollars', type: 'number', step: '0.01', min: 0 },
  { name: 'countsTowardMinimum', label: 'Drink minimum', type: 'select', options: yesNo('Counts toward the minimum', 'Does not count') },
  { name: 'active', label: 'On the menu', type: 'select', options: yesNo('Yes, guests can order it', 'No, hidden') },
];

export function NewMenuItemPage() {
  return (
    <Page title="Add menu item" crumbs={[{ label: 'Floor & menu', href: '/dashboard/platform/floor-menu' }]}>
      <RecordForm op="createMenuItem" fields={menuFields} back="/dashboard/platform/floor-menu" saveLabel="Add item"
        initial={{ name: '', category: 'drink', priceCents: '', countsTowardMinimum: 'true', active: 'true' }} />
    </Page>
  );
}

export async function EditMenuItemPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { menuItem: m } = await q<any>(`query($id: ID!) { menuItem(where: { id: $id }) { id name category priceCents countsTowardMinimum active } }`, { id });
  if (!m) notFound();
  return (
    <Page title={m.name} crumbs={[{ label: 'Floor & menu', href: '/dashboard/platform/floor-menu' }]}>
      <RecordForm op="updateMenuItem" id={m.id} fields={menuFields} back="/dashboard/platform/floor-menu"
        initial={{ name: m.name || '', category: m.category || 'drink', priceCents: dollars(m.priceCents), countsTowardMinimum: String(!!m.countsTowardMinimum), active: String(!!m.active) }} />
    </Page>
  );
}

export async function EditRoomPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { room: r } = await q<any>(`query($id: ID!) { room(where: { id: $id }) { id name capacity active seatingMode } }`, { id });
  if (!r) notFound();
  const fields: FormField[] = [
    { name: 'name', label: 'Room name', type: 'text', maxLength: 80 },
    { name: 'capacity', label: 'Seats', type: 'number', step: '1', min: 1, help: r.seatingMode === 'tables' ? 'Tables and their seats are changed under Edit layout on the Floor & menu page.' : 'General admission: the most tickets a show in this room can sell.' },
    { name: 'active', label: 'In use', type: 'select', options: yesNo('Yes', 'No, not used for shows') },
  ];
  return (
    <Page title={r.name} crumbs={[{ label: 'Floor & menu', href: '/dashboard/platform/floor-menu' }]}>
      <RecordForm op="updateRoom" id={r.id} fields={fields} back="/dashboard/platform/floor-menu"
        initial={{ name: r.name || '', capacity: String(r.capacity ?? ''), active: String(!!r.active) }} />
    </Page>
  );
}

export async function EditVenuePage() {
  const { venues } = await q<any>(`{ venues(take: 1) { id name timezone address defaultAgeRestriction drinkMinimumItems serviceFeeBps taxBps policies contactEmail contactPhone } }`);
  const v = venues[0];
  if (!v) notFound();
  const fields: FormField[] = [
    { name: 'name', label: 'Club name', type: 'text', maxLength: 80 },
    { name: 'address', label: 'Address', type: 'text', maxLength: 200 },
    { name: 'contactEmail', label: 'Contact email', type: 'text', maxLength: 120, help: 'Shown to guests on the storefront. Leave empty to show none.' },
    { name: 'contactPhone', label: 'Contact phone', type: 'text', maxLength: 40, help: 'Shown to guests on the storefront. Leave empty to show none.' },
    { name: 'timezone', label: 'Timezone', type: 'text', maxLength: 60, help: 'For example America/Chicago. Show times are shown in this zone.' },
    { name: 'defaultAgeRestriction', label: 'Age at the door', type: 'select', options: [['all', 'All ages'], ['18', '18 and over'], ['21', '21 and over']] },
    { name: 'drinkMinimumItems', label: 'Drink minimum, items per guest', type: 'number', step: '1', min: 0, max: 10 },
    { name: 'serviceFeeBps', label: 'Service fee, percent', type: 'number', step: '0.01', min: 0, max: 50 },
    { name: 'taxBps', label: 'Tax, percent', type: 'number', step: '0.01', min: 0, max: 50 },
    { name: 'policies', label: 'Policies shown to guests', type: 'textarea', maxLength: 2000, help: 'Refunds, late arrival, age and drink rules. Shown on the storefront.' },
  ];
  return (
    <Page title="Edit venue" crumbs={[{ label: 'Settings', href: '/dashboard/platform/settings' }]}>
      <RecordForm op="updateVenue" id={v.id} fields={fields} back="/dashboard/platform/settings"
        initial={{ name: v.name || '', address: v.address || '', timezone: v.timezone || '', defaultAgeRestriction: v.defaultAgeRestriction || '21', drinkMinimumItems: String(v.drinkMinimumItems ?? 0), serviceFeeBps: percent(v.serviceFeeBps), taxBps: percent(v.taxBps), policies: v.policies || '', contactEmail: v.contactEmail || '', contactPhone: v.contactPhone || '' }} />
    </Page>
  );
}

export async function EditSalesSettingsPage() {
  const { venueSettingsItems } = await q<any>(`{ venueSettingsItems(take: 1) { id refundWindowHours holdMinutes approvalThresholdCents compApprovalQuantity } }`);
  const s = venueSettingsItems[0];
  if (!s) notFound();
  const fields: FormField[] = [
    { name: 'refundWindowHours', label: 'Self-cancel window, hours', type: 'number', step: '1', min: 0, help: 'Guests can cancel and be refunded up to this many hours before the show.' },
    { name: 'holdMinutes', label: 'Hold time, minutes', type: 'number', step: '1', min: 1, max: 60, help: 'How long seats are held while a guest pays.' },
    { name: 'approvalThresholdCents', label: 'Refunds above this need approval, dollars', type: 'number', step: '0.01', min: 0 },
    { name: 'compApprovalQuantity', label: 'Comps above this many tickets need approval', type: 'number', step: '1', min: 1 },
  ];
  return (
    <Page title="Edit sales and approvals" crumbs={[{ label: 'Settings', href: '/dashboard/platform/settings' }]}>
      <RecordForm op="updateVenueSettings" fields={fields} back="/dashboard/platform/settings"
        initial={{ refundWindowHours: String(s.refundWindowHours ?? 24), holdMinutes: String(s.holdMinutes ?? 10), approvalThresholdCents: dollars(s.approvalThresholdCents), compApprovalQuantity: String(s.compApprovalQuantity ?? 4) }} />
    </Page>
  );
}
