import Link from 'next/link';
import { notFound } from 'next/navigation';
import { FlightResultCard } from '@/components/flights/FlightResultCard';
import { isRoundTrip, type FlightPage, type FlightSearchResult } from '@/components/flights/flight-utils';
import type { ItineraryDetail } from '@/components/itineraries/types';
import { Button, Container, EmptyState, ErrorMessage, FormField, Input, PageHeader, Select } from '@/components/ui';
import { formatDate } from '@/lib/format';
import { buildQuery } from '@/lib/api';
import { requireRole, serverFetch } from '@/lib/server-api';
import { ApiError } from '@/lib/types';

// ITN-26: flights from an origin airport to the city of day 1 (one way, or round trip back on the last day).
// Dynamic SSR, owner only.
export const dynamic = 'force-dynamic';
export const metadata = { title: 'Flights for your trip | Voyage', description: 'Find flights to the first city of your itinerary.' };

type Params = Record<string, string | string[] | undefined>;
const one = (p: Params, k: string) => {
  const v = p[k];
  const s = Array.isArray(v) ? v[0] : v;
  return s ? s : undefined;
};

interface FlightsResponse {
  from: string;
  destinationCity: { cityId: string; name: string };
  departureDate: string;
  returnDate: string | null;
  searches: { to: { iataCode: string; name: string }; results: FlightSearchResult }[];
}

function FlightList({ data, detailQuery }: { data: FlightPage; detailQuery: string }) {
  const items = data.items ?? [];
  if (items.length === 0) return <p className="text-sm text-muted">{data.message ?? 'No flights found.'}</p>;
  return (
    <div className="space-y-3">
      {items.map((f) => (
        <FlightResultCard key={f.id} flight={f} href={`/flights/${f.id}${detailQuery}`} />
      ))}
    </div>
  );
}

export default async function ItineraryFlightsPage({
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

  const from = one(sp, 'from')?.toUpperCase();
  const roundTrip = one(sp, 'roundTrip') === 'true';
  const adults = one(sp, 'adults') ?? '1';
  const cabinClass = one(sp, 'cabinClass');

  let data: FlightsResponse | null = null;
  let error: unknown = null;
  if (from && it.days.length > 0) {
    try {
      data = await serverFetch<FlightsResponse>(`/itineraries/${id}/flights`, {
        query: { from, roundTrip, adults, cabinClass },
      });
    } catch (err) {
      error = err;
    }
  }

  const detailQuery = buildQuery({ adults, cabinClass, returnDate: data?.returnDate ?? undefined });
  const firstCity = it.days[0]?.city.name;

  return (
    <Container>
      <PageHeader
        serif
        title="Flights for your trip"
        subtitle={firstCity ? `${it.title} - arriving in ${firstCity}` : it.title}
        actions={
          <Link href={`/itineraries/${id}/edit`} className="text-sm text-coral hover:underline">
            Back to itinerary
          </Link>
        }
      />

      {it.days.length === 0 ? (
        <EmptyState title="No days yet" description="Add at least one day to your itinerary to search flights." />
      ) : (
        <div className="space-y-6">
          <p className="text-sm text-muted">
            Outbound {formatDate(it.days[0].date)}
            {roundTrip ? `, return ${formatDate(it.days[it.days.length - 1].date)}` : ''}.
          </p>
          <form method="get" className="grid items-end gap-3 rounded-2xl border border-line bg-white p-4 sm:grid-cols-2 lg:grid-cols-5">
            <FormField label="From (airport code)" htmlFor="from" hint="3 letters, e.g. DXB">
              <Input id="from" name="from" maxLength={3} defaultValue={from ?? ''} required pattern="[A-Za-z]{3}" />
            </FormField>
            <FormField label="Adults" htmlFor="adults">
              <Input id="adults" name="adults" type="number" min={1} max={9} defaultValue={adults} />
            </FormField>
            <FormField label="Cabin" htmlFor="cabinClass">
              <Select id="cabinClass" name="cabinClass" defaultValue={cabinClass ?? ''}>
                <option value="">Any</option>
                <option value="economy">Economy</option>
                <option value="premium_economy">Premium economy</option>
                <option value="business">Business</option>
                <option value="first">First</option>
              </Select>
            </FormField>
            <label className="flex items-center gap-2 text-sm text-body">
              <input type="checkbox" name="roundTrip" value="true" defaultChecked={roundTrip} /> Round trip
            </label>
            <Button type="submit">Search flights</Button>
          </form>

          {error != null && <ErrorMessage error={error} />}
          {data &&
            data.searches.map((s) => (
              <section key={s.to.iataCode} className="space-y-3">
                <h2 className="font-serif text-xl text-ink">
                  {data.from} to {s.to.name} ({s.to.iataCode})
                </h2>
                {isRoundTrip(s.results) ? (
                  <>
                    <h3 className="text-sm font-medium text-ink">Outbound</h3>
                    <FlightList data={s.results.outbound} detailQuery={detailQuery} />
                    <p className="text-xs text-muted">Open an outbound flight to continue and pick your return flight.</p>
                  </>
                ) : (
                  <FlightList data={s.results} detailQuery={detailQuery} />
                )}
              </section>
            ))}
        </div>
      )}
    </Container>
  );
}
