import { LookupForm } from '@/features/storefront/components/LookupForm';
export const metadata = { title: 'Find my order', description: 'Find your order with your email and order number to see tickets or cancel.' };
export default function LookupPage() { return <div className="mx-auto max-w-2xl space-y-6 pt-8"><h1 className="font-display text-4xl font-medium tracking-tight sm:text-5xl">Find my order</h1><LookupForm /></div>; }
