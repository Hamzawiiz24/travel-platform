import { notFound } from 'next/navigation';
import { ItineraryEditor } from '@/components/itineraries/ItineraryEditor';
import type { BudgetSummary, CityRef, Country, ItineraryDetail } from '@/components/itineraries/types';
import { Container, PageHeader } from '@/components/ui';
import { requireRole, serverFetch } from '@/lib/server-api';
import { ApiError } from '@/lib/types';

// ITN-03..ITN-19: itinerary editor. Dynamic SSR (owner only) + a Client Component for all the editing
export const dynamic = 'force-dynamic';
export const metadata = { title: 'Edit itinerary | Voyage', description: 'Edit days, activities and budget.' };

export default async function EditItineraryPage({ params }: { params: Promise<{ id: string }> }) {
  await requireRole();
  const { id } = await params;
  let it: ItineraryDetail;
  try {
    it = await serverFetch<ItineraryDetail>(`/itineraries/${id}`);
  } catch (err) {
    if (err instanceof ApiError && (err.status === 404 || err.status === 400)) notFound();
    throw err;
  }
  const [countries, currencies] = await Promise.all([
    serverFetch<Country[]>('/reference/countries', { auth: false, revalidate: 3600 }),
    serverFetch<string[]>('/reference/currencies', { auth: false, revalidate: 3600 }),
  ]);
  const initialBudget = await serverFetch<BudgetSummary>(`/itineraries/${id}/budget-summary`).catch(() => null);
  const cityLists = await Promise.all(
    it.countries.map((code) =>
      serverFetch<CityRef[]>('/reference/cities', { auth: false, revalidate: 3600, query: { country: code } }).catch(() => [] as CityRef[]),
    ),
  );
  return (
    <Container>
      <PageHeader serif title="Edit itinerary" subtitle={it.title} />
      <ItineraryEditor initial={it} countries={countries} currencies={currencies} cities={cityLists.flat()} initialBudget={initialBudget} />
    </Container>
  );
}
