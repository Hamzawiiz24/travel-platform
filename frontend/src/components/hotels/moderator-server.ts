import { redirect } from 'next/navigation';
import { serverFetch } from '@/lib/server-api';

type Me = { assignedProvider?: { type: 'airline' | 'hotel'; id: string } | null };

// ACC-13: a hotel moderator manages exactly ONE hotel, stored on their account.
// Used only by server pages. The backend checks ownership again on every request.
export async function getMyHotelId(): Promise<string> {
  const me = await serverFetch<Me>('/auth/me');
  const provider = me.assignedProvider;
  if (!provider || provider.type !== 'hotel') redirect('/');
  return provider.id;
}
