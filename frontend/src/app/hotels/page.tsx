import type { Metadata } from 'next';
import HotelFilters, { HotelSort } from '@/components/hotels/HotelFilters';
import HotelResultCard, { type HotelResult } from '@/components/hotels/HotelResultCard';
import HotelSearchForm from '@/components/hotels/HotelSearchForm';
import { Pagination } from '@/components/ui';
import { serverFetch } from '@/lib/server-api';

// Dynamic SSR: results depend on the URL and on live availability, so render on every request
export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Hotels | Travel Platform',
  description: 'Search hotels by city or country, dates, guests and rooms.',
};

type SearchResponse = {
  items: HotelResult[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  message?: string;
};

type PageProps = { searchParams: Promise<Record<string, string | string[] | undefined>> };

// Only these query values are passed on to GET /api/hotels/search (SearchHotelsDto)
const KEYS = [
  'city',
  'country',
  'checkIn',
  'checkOut',
  'guests',
  'rooms',
  'minPrice',
  'maxPrice',
  'minRating',
  'stars',
  'sortBy',
  'order',
  'page',
] as const;

// Turns a backend error (string or list of validation messages) into one readable line
function errorText(err: unknown): string {
  const message = (err as { message?: unknown } | null)?.message;
  if (Array.isArray(message)) return message.join(', ');
  if (typeof message === 'string' && message) return message;
  return 'Something went wrong while searching. Please try again.';
}

export default async function HotelsPage({ searchParams }: PageProps) {
  const raw = await searchParams;
  const params: Record<string, string> = {};
  for (const key of KEYS) {
    const value = Array.isArray(raw[key]) ? raw[key]?.[0] : raw[key];
    if (typeof value === 'string' && value !== '') params[key] = value;
  }

  const hasSearch = !!(params.city || params.country) && !!params.checkIn && !!params.checkOut && !!params.guests;

  let data: SearchResponse | null = null;
  let error = '';
  if (hasSearch) {
    try {
      // Public data: no cookies needed (auth: false)
      data = await serverFetch<SearchResponse>('/hotels/search', { auth: false, query: params });
    } catch (err) {
      error = errorText(err); // e.g. 400 "checkOut must be after checkIn"
    }
  }

  const stayQuery = new URLSearchParams({
    checkIn: params.checkIn ?? '',
    checkOut: params.checkOut ?? '',
    guests: params.guests ?? '',
    rooms: params.rooms ?? '1',
  }).toString();

  const destination = params.city ?? params.country ?? '';

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-8">
      <h1 className="font-serif text-3xl text-ink">Find a hotel</h1>

      <div className="mt-4 rounded-2xl border border-line bg-white p-4">
        <HotelSearchForm
          compact
          defaults={{
            city: params.city,
            country: params.country,
            checkIn: params.checkIn,
            checkOut: params.checkOut,
            guests: params.guests ? Number(params.guests) : undefined,
            rooms: params.rooms ? Number(params.rooms) : undefined,
          }}
        />
      </div>

      {!hasSearch && (
        <p className="mt-8 text-body">Choose a destination, your dates and the number of guests to see available hotels.</p>
      )}

      {error && (
        <div role="alert" className="mt-6 rounded-lg border border-coral bg-coral-soft p-4 text-ink">
          {error}
        </div>
      )}

      {data && (
        <div className="mt-8 grid gap-6 lg:grid-cols-[260px_1fr]">
          <aside>
            <HotelFilters current={params} />
          </aside>

          <section>
            <div className="mb-4 flex flex-col gap-2 rounded-2xl bg-sand p-4 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-sm text-ink">
                <span className="font-semibold">{data.total}</span> hotel{data.total === 1 ? '' : 's'} in{' '}
                <span className="font-semibold">{destination}</span>, {params.checkIn} to {params.checkOut},{' '}
                {params.guests} guest{params.guests === '1' ? '' : 's'}, {params.rooms ?? '1'} room
                {params.rooms && params.rooms !== '1' ? 's' : ''}
              </p>
              <HotelSort current={params} />
            </div>

            {data.items.length === 0 ? (
              <div className="rounded-2xl border border-line bg-white p-10 text-center">
                <p className="font-serif text-xl text-ink">No hotels found</p>
                <p className="mt-2 text-body">Try other dates, fewer guests or remove some filters.</p>
              </div>
            ) : (
              <ul className="space-y-4">
                {data.items.map((hotel) => (
                  <li key={hotel.id}>
                    <HotelResultCard hotel={hotel} stayQuery={stayQuery} />
                  </li>
                ))}
              </ul>
            )}

            {data.totalPages > 1 && (
              <div className="mt-6">
                <Pagination page={data.page} totalPages={data.totalPages} />
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
