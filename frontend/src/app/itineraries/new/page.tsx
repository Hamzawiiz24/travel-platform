import { ItineraryForm } from '@/components/itineraries/ItineraryForm';
import { Container, PageHeader } from '@/components/ui';
import { requireRole, serverFetch } from '@/lib/server-api';
import type { Country } from '@/components/itineraries/types';

// ITN-01: create an itinerary. Dynamic SSR (session check) + client form
export const dynamic = 'force-dynamic';
export const metadata = { title: 'New itinerary | Voyage', description: 'Start planning a new trip.' };

export default async function NewItineraryPage() {
  await requireRole();
  const countries = await serverFetch<Country[]>('/reference/countries', { auth: false, revalidate: 3600 });
  return (
    <Container>
      <div className="mx-auto max-w-2xl">
        <PageHeader serif title="New itinerary" subtitle="Pick your countries and a start date. You add the days next." />
        <ItineraryForm countries={countries} />
      </div>
    </Container>
  );
}
