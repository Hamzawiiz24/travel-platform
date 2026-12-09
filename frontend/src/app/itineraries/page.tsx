import { Plus } from 'lucide-react';
import { ItineraryCard } from '@/components/itineraries/ItineraryCard';
import type { ItineraryListItem } from '@/components/itineraries/types';
import { ButtonLink, Container, EmptyState, ErrorMessage, PageHeader, Pagination } from '@/components/ui';
import { requireRole, serverFetch } from '@/lib/server-api';
import type { Paginated } from '@/lib/types';
import { CalendarDays } from 'lucide-react';

// ITN-02: my itineraries. Dynamic SSR (private data, cookies forwarded)
export const dynamic = 'force-dynamic';
export const metadata = { title: 'My itineraries | Voyage', description: 'Plan and manage your trips.' };

export default async function MyItinerariesPage({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  await requireRole();
  const { page } = await searchParams;
  let data: Paginated<ItineraryListItem> | null = null;
  let error: unknown = null;
  try {
    data = await serverFetch<Paginated<ItineraryListItem>>('/itineraries', { query: { page: page ?? 1, limit: 12 } });
  } catch (err) {
    error = err;
  }

  return (
    <Container>
      <PageHeader
        serif
        title="My itineraries"
        subtitle="Your trip plans, days, activities and budgets."
        actions={
          <ButtonLink href="/itineraries/new">
            <Plus className="h-4 w-4" /> New itinerary
          </ButtonLink>
        }
      />
      {error != null && <ErrorMessage error={error} />}
      {data && data.items.length === 0 && (
        <EmptyState
          icon={CalendarDays}
          title="No itineraries yet"
          description="Create your first trip plan to start adding days and activities."
          action={<ButtonLink href="/itineraries/new">Create itinerary</ButtonLink>}
        />
      )}
      {data && data.items.length > 0 && (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {data.items.map((it) => (
              <ItineraryCard
                key={it._id}
                href={`/itineraries/${it._id}`}
                title={it.title}
                countries={it.countries}
                startDate={it.startDate}
                dayCount={it.dayCount}
                isPublic={it.isPublic}
                meta={it.isHidden ? 'Hidden by a moderator' : undefined}
              />
            ))}
          </div>
          <Pagination page={data.page} totalPages={data.totalPages} />
        </>
      )}
    </Container>
  );
}
