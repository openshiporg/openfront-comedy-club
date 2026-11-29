import type { MetadataRoute } from 'next';
import { getBaseUrl } from '@/features/dashboard/lib/getBaseUrl';
import { gqlCall, SHOWS_ON_SALE } from '@/features/storefront/lib/data';

export const dynamic = 'force-dynamic';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = await getBaseUrl();
  const r = await gqlCall<{ showsOnSale: { id: string }[] }>(SHOWS_ON_SALE);
  const shows = r.ok && Array.isArray(r.data.showsOnSale) ? r.data.showsOnSale : [];
  return [
    ...['', '/comedians', '/menu', '/open-mic', '/policies'].map((p) => ({ url: `${base}${p || '/'}` })),
    ...shows.map((s) => ({ url: `${base}/shows/${s.id}` })),
  ];
}
