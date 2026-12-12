import type { Metadata } from 'next';
import Link from 'next/link';
import { serverFetch } from '@/lib/server-api';
import { buildQuery } from '@/lib/api';
import { EmptyState, Pagination } from '@/components/ui';
import { FlightSearchForm, type CabinClass } from '@/components/flights/FlightSearchForm';
import { FlightResultCard } from '@/components/flights/FlightResultCard';
import { isRoundTrip, type FlightPage, type FlightSearchResult } from '@/components/flights/flight-utils';

// FLT-11, FLT-12, FLT-15: flight search results - Dynamic SSR (depends on the URL)
export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Search flights' };

type SearchParams = Record<string, string | string[] | undefined>;

function one(sp: SearchParams, key: string): string | undefined {
  const v = sp[key];
  const value = Array.isArray(v) ? v[0] : v;
  return value ? value : undefined; // '' -> undefined
}

function int(value: string | undefined, fallback: number): number {
  const n = Number(value);
  return value !== undefined && Number.isInteger(n) ? n : fallback;
}

const SORTS = [
  { label: 'Earliest', sortBy: 'departureTime', order: 'asc' },
  { label: 'Latest', sortBy: 'departureTime', order: 'desc' },
  { label: 'Cheapest', sortBy: 'price', order: 'asc' },
  { label: 'Fastest', sortBy: 'duration', order: 'asc' },
];

export default async function FlightsPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const sp = await searchParams;

  const criteria = {
    from: one(sp, 'from')?.toUpperCase(),
    to: one(sp, 'to')?.toUpperCase(),
    departureDate: one(sp, 'departureDate'),
    returnDate: one(sp, 'returnDate'),
    adults: int(one(sp, 'adults'), 1),
    children: int(one(sp, 'children'), 0),
    infants: int(one(sp, 'infants'), 0),
    cabinClass: one(sp, 'cabinClass'),
  };
  const sortBy = one(sp, 'sortBy') ?? 'departureTime';
  const order = one(sp, 'order') ?? 'asc';
  const filters = { minPrice: one(sp, 'minPrice'), maxPrice: one(sp, 'maxPrice'), airline: one(sp, 'airline') };
  const page = int(one(sp, 'page'), 1);

  // Round trip: after choosing the outbound flight we search the way back with these ids
  const outboundFlightId = one(sp, 'outboundFlightId');
  const outboundCabinId = one(sp, 'outboundCabinId');

  const ready = Boolean(criteria.from && criteria.to && criteria.departureDate);
  let result: FlightSearchResult | null = null;
  let error: string | null = null;
  if (ready) {
    try {
      result = await serverFetch<FlightSearchResult>('/flights/search', {
        query: { ...criteria, ...filters, sortBy, order, page, limit: 10 },
      });
    } catch (e) {
      error = e instanceof Error ? e.message : 'The search failed. Please try again.';
    }
  }

  // Passengers + cabin go to the flight page so the booking starts with the same choice
  const passengerQuery = {
    adults: criteria.adults,
    children: criteria.children,
    infants: criteria.infants,
    cabinClass: criteria.cabinClass,
  };
  const detailQuery = buildQuery({ ...passengerQuery, outboundFlightId, outboundCabinId });
  const outboundDetailQuery = buildQuery({ ...passengerQuery, returnDate: criteria.returnDate });
  const keep = { ...criteria, sortBy, order, outboundFlightId, outboundCabinId };

  const totalPages = result
    ? isRoundTrip(result)
      ? Math.max(result.outbound.totalPages, result.return.totalPages)
      : result.totalPages
    : 0;

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8">
      <h1 className="font-serif text-3xl text-ink">Find your flight</h1>

      {outboundFlightId && (
        <p className="rounded-xl bg-sage-soft p-3 text-sm text-body">
          Outbound flight selected. Now choose your return flight.
        </p>
      )}

      <FlightSearchForm
        key={JSON.stringify(criteria)}
        compact
        defaultValues={{
          from: criteria.from,
          to: criteria.to,
          departureDate: criteria.departureDate,
          returnDate: criteria.returnDate,
          adults: criteria.adults,
          children: criteria.children,
          infants: criteria.infants,
          cabinClass: criteria.cabinClass as CabinClass | undefined,
        }}
      />

      {!ready && (
        <EmptyState title="Where to next?" description="Choose your airports and dates to see available flights." />
      )}

      {error && (
        <p role="alert" className="rounded-xl bg-coral-soft p-4 text-sm text-coral">
          {error}
        </p>
      )}

      {result && (
        <div className="grid gap-6 lg:grid-cols-[260px_1fr]">
          <aside>
            <form method="get" action="/flights" className="space-y-4 rounded-2xl border border-line bg-white p-5">
              <h2 className="font-medium text-ink">Filters</h2>
              {Object.entries(keep).map(([key, value]) =>
                value === undefined ? null : <input key={key} type="hidden" name={key} value={String(value)} />,
              )}
              <div className="grid grid-cols-2 gap-2">
                <label className="flex flex-col gap-1 text-xs text-muted">
                  Min price (EGP)
                  <input
                    name="minPrice"
                    type="number"
                    min={0}
                    defaultValue={filters.minPrice ?? ''}
                    className="rounded-xl border border-line px-3 py-2 text-sm text-ink"
                  />
                </label>
                <label className="flex flex-col gap-1 text-xs text-muted">
                  Max price (EGP)
                  <input
                    name="maxPrice"
                    type="number"
                    min={0}
                    defaultValue={filters.maxPrice ?? ''}
                    className="rounded-xl border border-line px-3 py-2 text-sm text-ink"
                  />
                </label>
              </div>
              <label className="flex flex-col gap-1 text-xs text-muted">
                Airline code
                <input
                  name="airline"
                  maxLength={3}
                  placeholder="e.g. EK"
                  defaultValue={filters.airline ?? ''}
                  className="rounded-xl border border-line px-3 py-2 text-sm uppercase text-ink"
                />
              </label>
              <button
                type="submit"
                className="w-full rounded-full bg-ink px-4 py-2 text-sm font-medium text-white hover:opacity-90"
              >
                Apply filters
              </button>
              <Link href={`/flights${buildQuery(keep)}`} className="block text-center text-sm text-muted underline">
                Clear filters
              </Link>
            </form>
          </aside>

          <div className="space-y-4">
            <nav aria-label="Sort" className="inline-flex flex-wrap gap-1 rounded-full bg-white p-1">
              {SORTS.map((s) => {
                const active = s.sortBy === sortBy && s.order === order;
                return (
                  <Link
                    key={s.label}
                    href={`/flights${buildQuery({ ...keep, ...filters, sortBy: s.sortBy, order: s.order })}`}
                    aria-current={active ? 'true' : undefined}
                    className={`rounded-full px-4 py-1.5 text-sm ${active ? 'bg-coral text-white' : 'text-body hover:bg-sand'}`}
                  >
                    {s.label}
                  </Link>
                );
              })}
            </nav>

            {isRoundTrip(result) ? (
              <>
                <ResultList title="Outbound" data={result.outbound} detailQuery={outboundDetailQuery} />
                <ResultList title="Return" data={result.return} detailQuery={detailQuery} />
              </>
            ) : (
              <ResultList data={result} detailQuery={detailQuery} />
            )}

            <Pagination page={page} totalPages={totalPages} />
          </div>
        </div>
      )}
    </div>
  );
}

function ResultList({ title, data, detailQuery }: { title?: string; data: FlightPage; detailQuery: string }) {
  const items = data.items ?? [];
  return (
    <section className="space-y-3">
      {title && (
        <h2 className="font-serif text-xl text-ink">
          {title} <span className="text-sm text-muted">({data.total} found)</span>
        </h2>
      )}
      {items.length === 0 ? (
        <EmptyState title="No flights found" description="Try another date, a different cabin or fewer filters." />
      ) : (
        items.map((f) => <FlightResultCard key={f.id} flight={f} href={`/flights/${f.id}${detailQuery}`} />)
      )}
    </section>
  );
}