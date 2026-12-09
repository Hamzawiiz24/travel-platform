import Link from 'next/link';
import { notFound } from 'next/navigation';
import HotelResultCard, { type HotelResult } from '@/components/hotels/HotelResultCard';
import type { CityGroup, ItineraryDetail } from '@/components/itineraries/types';
import { Button, Container, EmptyState, ErrorMessage, FormField, Input, PageHeader, Pagination } from '@/components/ui';
import { formatDate } from '@/lib/format';
import { requireRole, serverFetch } from '@/lib/server-api';
import { ApiError } from '@/lib/types';

// ITN-25: hotels for one city group of my itinerary. Dates come from the itinerary (check-in = first day,
// check-out = day after the last day). Dynamic SSR, owner only.
export const dynamic = 'force-dynamic';
export const metadata = { title: 'Hotels for your trip | Voyage', description: 'Find hotels for a city of your itinerary.' };

type Params = Record<string, string | string[] | undefined>;
const one = (p: Params, k: string) => {
  const v = p[k];
  const s = Array.isArray(v) ? v[0] : v;
  return s ? s : undefined;
};

interface HotelsResponse {
  cityGroup: { number: number; cityId: string; cityName: string; checkIn: string; checkOut: string; nights: number };
  results: { items: HotelResult[]; total: number; page: number; totalPages: number; message?: string };
}

export default async function ItineraryHotelsPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Params>;
}) {
  await requireRole();
  const { id } = await params;
  const sp = await searchParams;

  let it: ItineraryDetail;
  try {
    it = await serverFetch<ItineraryDetail>(`/itineraries/${id}`);
  } catch (err) {
    if (err instanceof ApiError && (err.status === 404 || err.status === 400)) notFound();
    throw err;
  }
  const groups: CityGroup[] = it.cityGroups;
  const group = Number(one(sp, 'group') ?? 1);
  const guests = one(sp, 'guests');
  const rooms = one(sp, 'rooms') ?? '1';
  const sortBy = one(sp, 'sortBy');
  const order = one(sp, 'order');

  let data: HotelsResponse | null = null;
  let error: unknown = null;
  if (guests && groups.length > 0) {
    try {
      data = await serverFetch<HotelsResponse>(`/itineraries/${id}/hotels`, {
        query: { group, guests, rooms, sortBy, order, page: one(sp, 'page') ?? 1, limit: 10 },
      });
    } catch (err) {
      error = err;
    }
  }

  const current = groups[group - 1];
  const stayQuery = data
    ? new URLSearchParams({ checkIn: data.cityGroup.checkIn, checkOut: data.cityGroup.checkOut, guests: guests ?? '2', rooms }).toString()
    : '';

  return (
    <Container>
      <PageHeader
        serif
        title="Hotels for your trip"
        subtitle={it.title}
        actions={
          <Link href={`/itineraries/${id}/edit`} className="text-sm text-coral hover:underline">
            Back to itinerary
          </Link>
        }
      />

      {groups.length === 0 ? (
        <EmptyState title="No days yet" description="Add at least one day to your itinerary to search hotels." />
      ) : (
        <div className="space-y-6">
          <div className="flex flex-wrap gap-2">
            {groups.map((g, i) => (
              <Link
                key={g.cityId + g.firstDayNumber}
                href={`/itineraries/${id}/hotels?group=${i + 1}&guests=${guests ?? 2}&rooms=${rooms}`}
                className={`rounded-full border px-4 py-1.5 text-sm ${
                  i + 1 === group ? 'border-coral bg-coral-soft text-coral' : 'border-line text-body hover:border-coral'
                }`}
              >
                {g.cityName} ({g.dayCount} {g.dayCount === 1 ? 'night' : 'nights'})
              </Link>
            ))}
          </div>

          {current && (
            <p className="text-sm text-muted">
              {current.cityName}: check-in {formatDate(current.startDate)}, check-out {formatDate(current.checkOutDate)}
            </p>
          )}

          <form method="get" className="flex flex-wrap items-end gap-3 rounded-2xl border border-line bg-white p-4">
            <input type="hidden" name="group" value={group} />
            <FormField label="Guests" htmlFor="guests">
              <Input id="guests" name="guests" type="number" min={1} max={30} defaultValue={guests ?? 2} required />
            </FormField>
            <FormField label="Rooms" htmlFor="rooms">
              <Input id="rooms" name="rooms" type="number" min={1} max={10} defaultValue={rooms} />
            </FormField>
            <Button type="submit">Search hotels</Button>
          </form>

          {error != null && <ErrorMessage error={error} />}
          {data && data.results.items.length === 0 && (
            <EmptyState title="No hotels available" description={data.results.message ?? 'Try a different number of guests or rooms.'} />
          )}
          {data && data.results.items.length > 0 && (
            <>
              <div className="space-y-4">
                {data.results.items.map((h) => (
                  <HotelResultCard key={h.id} hotel={h} stayQuery={stayQuery} />
                ))}
              </div>
              <Pagination page={data.results.page} totalPages={data.results.totalPages} />
            </>
          )}
        </div>
      )}
    </Container>
  );
}
