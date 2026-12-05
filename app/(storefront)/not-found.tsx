import Link from 'next/link';
import { btnPrimary, btnSoft } from '@/features/storefront/components/ui';

export default function StorefrontNotFound() {
  return (
    <div className="space-y-4 py-10">
      <h1 className="font-display text-4xl font-medium tracking-tight sm:text-5xl">Page not found</h1>
      <p className="text-sm text-neutral-600">There is nothing at this address. The show, order or ticket link may be old or mistyped.</p>
      <div className="flex flex-wrap gap-2">
        <Link href="/#find" className={btnPrimary}>See shows</Link>
        <Link href="/lookup" className={btnSoft}>Find my order</Link>
      </div>
    </div>
  );
}
