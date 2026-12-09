import type { Metadata } from 'next';
import { EmptyState } from '@/components/ui';
import { AirlineProfileForm } from '@/components/airline-moderator/AirlineProfileForm';
import { loadMyAirline } from './load-airline';

// FLT-01: airline profile + logo - Dynamic SSR
export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Airline profile' };

export default async function AirlineProfilePage() {
  const { airline } = await loadMyAirline();
  if (!airline) {
    return <EmptyState title="No airline assigned" description="Ask an admin to assign your account to an airline." />;
  }
  return <AirlineProfileForm airline={airline} />;
}