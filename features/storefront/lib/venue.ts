import { cache } from 'react';
import { keystoneContext } from '@/features/keystone/context';
import { DEFAULT_TIME_ZONE } from './format';

/** The venue's time zone (Venue.timezone), read once per request. Server only. */
export const venueTimeZone = cache(async (): Promise<string> => {
  try {
    const rows = (await keystoneContext.sudo().query.Venue.findMany({ take: 1, query: 'timezone' })) as readonly { timezone: string | null }[];
    const zone = rows[0]?.timezone || DEFAULT_TIME_ZONE;
    new Intl.DateTimeFormat('en-US', { timeZone: zone });
    return zone;
  } catch {
    return DEFAULT_TIME_ZONE;
  }
});

/** Hours before a show that a guest can still cancel for a refund themselves. Server only. */
export const selfCancelHours = cache(async (): Promise<number> => {
  try {
    const s = await keystoneContext.prisma.venueSettings.findFirst({ select: { refundWindowHours: true } });
    return s?.refundWindowHours ?? 24;
  } catch {
    return 24;
  }
});

export type PublicComedian = { id: string; stageName: string; homeCity: string; headshot: string | null; nextShowId: string; nextShowAt: string; shows: number; headliner: boolean };
export type PublicMenuItem = { id: string; name: string; category: string; priceCents: number; image: string | null };
export type PublicVenue = { name: string; address: string; policies: string; drinkMinimumItems: number; defaultAgeRestriction: string; contactEmail: string; contactPhone: string };

/** Listing flags omitted by showsOnSale. Only read public shows in this page's result. */
export async function listingFacts(ids: string[]) {
  if (!ids.length) return new Map<string, ListingFact>();
  try {
    const rows = await keystoneContext.sudo().query.Show.findMany({
      where: { id: { in: ids }, status: { in: ['on_sale', 'sold_out'] } },
      take: ids.length, query: 'id status isOpenMic capacity room { capacity }',
    }) as readonly ListingFact[];
    return new Map(rows.map((row) => [row.id, row]));
  } catch {
    return new Map<string, ListingFact>();
  }
}

type ListingFact = { id: string; status: string; isOpenMic: boolean; capacity: number | null; room: { capacity: number | null } | null };
type Act = { id: string; name: string; role: string; photo: string | null };
type SlotRow = { role: string; position: number | null; show: { id: string; startsAt: string } | null; comedian: { id: string; stageName: string; homeCity: string; headshot: { url: string } | null } | null };
type MenuRow = { id: string; name: string; category: string; priceCents: number | null; image: { url: string } | null };

/** Public venue facts for the storefront: the confirmed lineups of shows on sale, the active menu and the venue card. Server only, fixed fields. Read once per request: the layout and the page share one result. */
export const venueContent = cache(async (): Promise<{ comedians: PublicComedian[]; lineups: Record<string, Act[]>; menu: PublicMenuItem[]; venue: PublicVenue | null }> => {
  try {
    const q = keystoneContext.sudo().query;
    const [slots, menu, venues] = await Promise.all([
      q.LineupSlot.findMany({
        where: { status: { equals: 'confirmed' }, show: { status: { in: ['on_sale', 'sold_out'] }, startsAt: { gt: new Date().toISOString() } } },
        orderBy: [{ position: 'asc' }],
        take: 400,
        query: 'role position show { id startsAt } comedian { id stageName homeCity headshot { url } }',
      }) as Promise<readonly SlotRow[]>,
      q.MenuItem.findMany({ where: { active: { equals: true } }, orderBy: [{ category: 'asc' }, { name: 'asc' }], take: 200, query: 'id name category priceCents image { url }' }) as Promise<readonly MenuRow[]>,
      q.Venue.findMany({ take: 1, query: 'name address policies drinkMinimumItems defaultAgeRestriction contactEmail contactPhone' }) as Promise<readonly PublicVenue[]>,
    ]);
    const lineups: Record<string, Act[]> = {};
    const byId = new Map<string, PublicComedian & { at: string; seen: Set<string> }>();
    for (const s of [...slots].sort((a, b) => (a.show?.startsAt || '').localeCompare(b.show?.startsAt || '') || (a.position || 0) - (b.position || 0))) {
      if (!s.show || !s.comedian?.stageName) continue;
      (lineups[s.show.id] ||= []).push({
        id: s.comedian.id, name: s.comedian.stageName, role: s.role, photo: s.comedian.headshot?.url || null,
      });
      const seen = byId.get(s.comedian.id);
      if (seen) { seen.headliner ||= s.role === 'headliner'; seen.seen.add(s.show.id); continue; }
      byId.set(s.comedian.id, { id: s.comedian.id, stageName: s.comedian.stageName, homeCity: s.comedian.homeCity || '', headshot: s.comedian.headshot?.url || null, nextShowId: s.show.id, nextShowAt: s.show.startsAt, shows: 1, headliner: s.role === 'headliner', at: s.show.startsAt, seen: new Set([s.show.id]) });
    }
    const comedians = [...byId.values()].sort((a, b) => Number(b.headliner) - Number(a.headliner) || a.at.localeCompare(b.at)).map((c) => ({ id: c.id, stageName: c.stageName, homeCity: c.homeCity, headshot: c.headshot, nextShowId: c.nextShowId, nextShowAt: c.nextShowAt, shows: c.seen.size, headliner: c.headliner }));
    return {
      comedians,
      lineups,
      menu: menu.map((m) => ({ id: m.id, name: m.name, category: m.category, priceCents: m.priceCents || 0, image: m.image?.url || null })),
      venue: venues[0] || null,
    };
  } catch (error) {
    console.error('Storefront venue content failed:', error instanceof Error ? error.message : 'unknown');
    return { comedians: [], lineups: {}, menu: [], venue: null };
  }
});
