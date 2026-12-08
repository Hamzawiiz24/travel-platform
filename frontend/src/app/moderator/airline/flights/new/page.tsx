import type { Metadata } from 'next';
import Link from 'next/link';
import { EmptyState } from '@/components/ui';
import { NewFlightForm } from '@/components/airline-moderator/NewFlightForm';
import { loadMyAirline } from '../../load-airline';

// FLT-03, FLT-04: create a flight - Dynamic SSR shell + client form
export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'New flight' };

export default async function NewFlightPage() {
  const { airline } = await loadMyAirline();
  if (!airline) {
    return <EmptyState title="No airline assigned" description="Ask an admin to assign your account to an airline." />;
  }
  return (
    <div className="space-y-4">
      <Link href="/moderator/airline/flights" className="text-sm text-muted underline">
        Back to flights
      </Link>
      <h2 className="font-serif text-2xl text-ink">New flight for {airline.name}</h2>
      <NewFlightForm />
    </div>
  );
}