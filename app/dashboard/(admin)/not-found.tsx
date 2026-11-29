import Link from 'next/link';

// A wrong or off-limits dashboard address keeps the sidebar and offers a way back.
export default function DashboardNotFound() {
  return (
    <div className="space-y-4 p-4 md:p-6">
      <h1 className="text-lg font-semibold md:text-2xl">Page not found</h1>
      <p className="text-sm text-muted-foreground">There is nothing at this address, or your role cannot open it.</p>
      <Link href="/dashboard" className="inline-flex min-h-11 items-center rounded-md border px-4 text-sm font-medium">Back to the dashboard</Link>
    </div>
  );
}
