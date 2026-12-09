import { Compass } from 'lucide-react';
import { ItineraryCard } from '@/components/itineraries/ItineraryCard';
import { PublicFilters } from '@/components/itineraries/PublicFilters';
import type { Country, PublicItineraryList } from '@/components/itineraries/types';
import { Container, EmptyState, ErrorMessage, PageHeader, Pagination } from '@/components/ui';
import { serverFetch } from '@/lib/server-api';

// ITN-21: search public itineraries. Dynamic SSR driven by searchParams
export const dynamic = 'force-dynamic';
export const metadata = { title: 'Explore itineraries | Voyage', description: 'Browse trip plans shared by travellers.' };

type Params = { keyword?: string; country?: string; city?: string; minDays?: string; maxDays?: string; sort?: string; page?: string };

export default async function PublicItinerariesPage({ searchParams }: { searchParams: Promise<Params> }) {
  const p = await searchParams;
  let data: PublicItineraryList | null = null;
  let error: unknown = null;
  let countries: Country[] = [];
  try {
    countries = await serverFetch<Country[]>('/reference/countries', { auth: false, revalidate: 3600 });
  } catch {
    countries = [];
  }
  try {
    data = await serverFetch<PublicItineraryList>('/itineraries/public/search', {
      auth: false,
      query: {
        keyword: p.keyword,
        country: p.country,
        city: p.city,
        minDays: p.minDays,
        maxDays: p.maxDays,
        sort: p.sort,
        page: p.page ?? 1,
        limit: 12,
      },
    });
  } catch (err) {
    error = err;
  }

  return (
    <Container>
      <PageHeader serif title="Explore itineraries" subtitle="Get inspired, then clone a plan and make it yours." />
      <div className="mb-6">
        <PublicFilters countries={countries} initial={p} />
      </div>
      {error != null && <ErrorMessage error={error} />}
      {data && data.items.length === 0 && (
        <EmptyState icon={Compass} title="No itineraries found" description="Try a different keyword or fewer filters." />
      )}
      {data && data.items.length > 0 && (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {data.items.map((it) => (
              <ItineraryCard
                key={it._id}
                href={`/itineraries/public/${it._id}`}
                title={it.title}
                countries={it.countries}
                startDate={it.startDate}
                dayCount={it.dayCount}
                meta={it.author ? `By ${it.author.name}` : undefined}
              />
            ))}
          </div>
          <Pagination page={data.page} totalPages={data.totalPages} />
        </>
      )}
    </Container>
  );
}
