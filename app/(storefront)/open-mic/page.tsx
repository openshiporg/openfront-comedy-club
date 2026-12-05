import { OpenMicForm } from '@/features/storefront/components/OpenMicForm';
import { loadOpenMic } from '@/features/storefront/lib/clientActions';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Open mic', description: 'Sign up for a slot at an upcoming open mic night.' };
export default async function OpenMicPage() {
  const shows = await loadOpenMic();
  return <div className="mx-auto max-w-2xl space-y-6 pt-8"><h1 className="font-display text-4xl font-medium tracking-tight sm:text-5xl">Open mic</h1>{shows.length ? <OpenMicForm shows={shows} /> : <p className="text-sm text-muted-foreground">No open mic nights scheduled.</p>}</div>;
}
