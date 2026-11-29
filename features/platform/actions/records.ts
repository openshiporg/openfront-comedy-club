'use server';

import { revalidatePath } from 'next/cache';
import { keystoneClient } from '@/features/dashboard/lib/keystoneClient';

// The owner forms on the Platform pages save through these fixed operations only.
// Each names the fields it may write; the signed-in session's own access rules still decide who may save.
type Kind = 'text' | 'int' | 'x100' | 'bool' | 'enum';
type Field = { kind: Kind; label: string; required?: boolean; values?: string[]; min?: number; max?: number; maxLength?: number; nullable?: boolean; pattern?: RegExp; upper?: boolean };
type Spec = { mutation: string; input: string; needsId: boolean; fields: Record<string, Field>; paths: string[] };

const yesNo = ['true', 'false'];
const menuFields: Record<string, Field> = {
  name: { kind: 'text', label: 'Name', required: true, maxLength: 80 },
  category: { kind: 'enum', label: 'Category', values: ['drink', 'food', 'na'] },
  priceCents: { kind: 'x100', label: 'Price', min: 0, max: 100000 },
  countsTowardMinimum: { kind: 'bool', label: 'Counts toward the drink minimum', values: yesNo },
  active: { kind: 'bool', label: 'On the menu', values: yesNo },
};
const SPECS: Record<string, Spec> = {
  createPromoCode: {
    mutation: 'createPromoCode', input: 'PromoCodeCreateInput', needsId: false, paths: ['/dashboard/platform/promo-codes'],
    fields: {
      code: { kind: 'text', label: 'Code', required: true, maxLength: 40, upper: true, pattern: /^[A-Z0-9_-]{3,40}$/ },
      discountType: { kind: 'enum', label: 'Discount', values: ['percent_bps', 'amount_cents', 'comp'] },
      value: { kind: 'x100', label: 'Amount', min: 0, max: 1000000 },
      perOrderLimit: { kind: 'int', label: 'Discounted tickets per order', min: 1, max: 20 },
      maxUses: { kind: 'int', label: 'Total uses', min: 1, max: 1000000, nullable: true },
      status: { kind: 'enum', label: 'Status', values: ['active', 'paused'] },
    },
  },
  createMenuItem: { mutation: 'createMenuItem', input: 'MenuItemCreateInput', needsId: false, paths: ['/dashboard/platform/floor-menu'], fields: menuFields },
  updateMenuItem: { mutation: 'updateMenuItem', input: 'MenuItemUpdateInput', needsId: true, paths: ['/dashboard/platform/floor-menu'], fields: menuFields },
  updateRoom: {
    mutation: 'updateRoom', input: 'RoomUpdateInput', needsId: true, paths: ['/dashboard/platform/floor-menu'],
    fields: {
      name: { kind: 'text', label: 'Name', required: true, maxLength: 80 },
      capacity: { kind: 'int', label: 'Seats', min: 1, max: 5000 },
      active: { kind: 'bool', label: 'In use', values: yesNo },
    },
  },
  updateVenue: {
    mutation: 'updateVenue', input: 'VenueUpdateInput', needsId: true, paths: ['/dashboard/platform/settings', '/'],
    fields: {
      name: { kind: 'text', label: 'Name', required: true, maxLength: 80 },
      timezone: { kind: 'text', label: 'Timezone', required: true, maxLength: 60 },
      address: { kind: 'text', label: 'Address', required: true, maxLength: 200 },
      defaultAgeRestriction: { kind: 'enum', label: 'Age at the door', values: ['all', '18', '21'] },
      drinkMinimumItems: { kind: 'int', label: 'Drink minimum', min: 0, max: 10 },
      serviceFeeBps: { kind: 'x100', label: 'Service fee', min: 0, max: 5000 },
      taxBps: { kind: 'x100', label: 'Tax', min: 0, max: 5000 },
      policies: { kind: 'text', label: 'Policies', maxLength: 2000 },
      contactEmail: { kind: 'text', label: 'Contact email', maxLength: 120 },
      contactPhone: { kind: 'text', label: 'Contact phone', maxLength: 40 },
    },
  },
  updateVenueSettings: {
    mutation: 'updateVenueSettings', input: 'VenueSettingsUpdateInput', needsId: false, paths: ['/dashboard/platform/settings'],
    fields: {
      refundWindowHours: { kind: 'int', label: 'Self-cancel window', min: 0, max: 720 },
      holdMinutes: { kind: 'int', label: 'Hold time', min: 1, max: 60 },
      approvalThresholdCents: { kind: 'x100', label: 'Refund approval above', min: 0, max: 10000000 },
      compApprovalQuantity: { kind: 'int', label: 'Comp approval above', min: 1, max: 100 },
    },
  },
};

export async function saveRecord(op: string, id: string | null, values: Record<string, string>) {
  const spec = SPECS[op];
  if (!spec) return { ok: false as const, error: 'Unknown form' };
  if (spec.needsId && !id) return { ok: false as const, error: 'Nothing to save' };
  const data: Record<string, unknown> = {};
  for (const [name, f] of Object.entries(spec.fields)) {
    if (!(name in values)) continue;
    const raw = String(values[name] ?? '').trim();
    if (f.kind === 'text') {
      const v = f.upper ? raw.toUpperCase() : raw;
      if (f.required && !v) return { ok: false as const, error: f.label + ' is required' };
      if (f.maxLength && v.length > f.maxLength) return { ok: false as const, error: f.label + ' is too long' };
      if (f.pattern && !f.pattern.test(v)) return { ok: false as const, error: f.label + ': use 3 to 40 letters, numbers, dashes or underscores' };
      data[name] = v;
    } else if (f.kind === 'enum') {
      if (!f.values?.includes(raw)) return { ok: false as const, error: 'Choose ' + f.label.toLowerCase() };
      data[name] = raw;
    } else if (f.kind === 'bool') {
      data[name] = raw === 'true';
    } else {
      if (!raw) { if (f.nullable) { data[name] = null; continue; } return { ok: false as const, error: f.label + ' is required' }; }
      const n = Number(raw);
      if (!Number.isFinite(n)) return { ok: false as const, error: f.label + ' must be a number' };
      const v = f.kind === 'x100' ? Math.round(n * 100) : n;
      if (!Number.isInteger(v)) return { ok: false as const, error: f.label + ' must be a whole number' };
      if (f.min !== undefined && v < f.min) return { ok: false as const, error: f.label + ' is too low' };
      if (f.max !== undefined && v > f.max) return { ok: false as const, error: f.label + ' is too high' };
      data[name] = v;
    }
  }
  if (op === 'updateVenue' && typeof data.contactEmail === 'string' && data.contactEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.contactEmail)) return { ok: false as const, error: 'Contact email does not look like an email address' };
  if (op === 'updateVenue' && typeof data.timezone === 'string') {
    try { new Intl.DateTimeFormat('en-US', { timeZone: data.timezone }); } catch { return { ok: false as const, error: 'Timezone is not a known zone, for example America/Chicago' }; }
  }
  if (op === 'createPromoCode') {
    if (data.discountType === 'comp') data.value = 0;
    else if (!data.value) return { ok: false as const, error: 'Enter the discount amount' };
    if (data.discountType === 'percent_bps' && (data.value as number) > 10000) return { ok: false as const, error: 'A percent discount cannot be more than 100' };
  }
  if (!Object.keys(data).length) return { ok: false as const, error: 'Nothing to save' };
  const res = spec.needsId
    ? await keystoneClient(`mutation Save($id: ID!, $data: ${spec.input}!) { ${spec.mutation}(where: { id: $id }, data: $data) { id } }`, { id, data })
    : await keystoneClient(`mutation Save($data: ${spec.input}!) { ${spec.mutation}(data: $data) { id } }`, { data });
  if (!res.success) return { ok: false as const, error: /unique/i.test(res.error || '') ? 'That code is already in use' : res.error || 'Could not save' };
  if (!(res.data as Record<string, { id?: string } | null>)?.[spec.mutation]?.id) return { ok: false as const, error: 'Could not save. You may not have permission for this.' };
  for (const p of spec.paths) revalidatePath(p);
  return { ok: true as const };
}
