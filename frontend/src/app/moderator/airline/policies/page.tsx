import type { Metadata } from 'next';
import { EmptyState } from '@/components/ui';
import { PoliciesForm } from '@/components/airline-moderator/PoliciesForm';
import { loadMyAirline } from '../load-airline';

// FLT-08, FLT-09: baggage + cancellation policies - Dynamic SSR
export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Airline policies' };

export default async function AirlinePoliciesPage() {
  const { airline } = await loadMyAirline();
  if (!airline) {
    return <EmptyState title="No airline assigned" description="Ask an admin to assign your account to an airline." />;
  }
  return <PoliciesForm airline={airline} />;
}