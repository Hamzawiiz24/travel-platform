import { requireRole, serverFetch } from '@/lib/server-api';
import type { User } from '@/lib/types';
import type { Airline } from '@/components/airline-moderator/types';

// The logged-in airline moderator and their assigned airline (null if none is assigned yet)
export async function loadMyAirline(): Promise<{ user: User; airline: Airline | null }> {
  const user = await requireRole('airline_moderator');
  const airlineId = user.assignedProvider?.type === 'airline' ? user.assignedProvider.id : null;
  if (!airlineId) return { user, airline: null };
  const airline = await serverFetch<Airline>(`/airlines/${airlineId}`);
  return { user, airline };
}