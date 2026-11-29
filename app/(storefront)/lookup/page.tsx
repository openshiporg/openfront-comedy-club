import { LookupForm } from '@/features/storefront/components/LookupForm';
export const metadata = { title: 'Find my order', description: 'Find your order with your email and order number to see tickets or cancel.' };
export default function LookupPage() { return <div className="space-y-4"><h1 className="text-2xl font-semibold">Find my order</h1><LookupForm /></div>; }
