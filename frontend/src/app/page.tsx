import { BedDouble, BookOpen, CalendarRange, CreditCard, Plane } from 'lucide-react';
import type { Metadata } from 'next';
import { DestinationCard, type Destination } from '@/components/home/DestinationCard';
import { HomeSearch } from '@/components/home/HomeSearch';
import { ItineraryPreview } from '@/components/home/ItineraryPreview';
import { ButtonLink, Card, CardTitle } from '@/components/ui';
import { serverFetch } from '@/lib/server-api';
// SWAP 3 (when P4 merges): import { LatestPostsWidget } from '@/components/blog/LatestPostsWidget';

export const metadata: Metadata = {
  description: 'Book flights and hotels, plan day-by-day itineraries with a live budget, and read travel stories.',
};

// GEN-14: public page -> ISR, regenerated at most once an hour
export const revalidate = 3600;

interface CityRow {
  cityId: string;
  name: string;
  countryCode: string;
}
interface CountryRow {
  code: string;
  name: string;
}
interface AttractionRow {
  cityId: string;
  name: string;
}

// Same as backend/seed-data, used only if the backend is not reachable
const FALLBACK_CITIES: CityRow[] = [
  { cityId: 'cairo', name: 'Cairo', countryCode: 'EG' },
  { cityId: 'dubai', name: 'Dubai', countryCode: 'AE' },
  { cityId: 'london', name: 'London', countryCode: 'GB' },
  { cityId: 'new_york', name: 'New York', countryCode: 'US' },
  { cityId: 'paris', name: 'Paris', countryCode: 'FR' },
  { cityId: 'tokyo', name: 'Tokyo', countryCode: 'JP' },
  { cityId: 'riyadh', name: 'Riyadh', countryCode: 'SA' },
  { cityId: 'frankfurt', name: 'Frankfurt', countryCode: 'DE' },
];
const FALLBACK_COUNTRIES: CountryRow[] = [
  { code: 'EG', name: 'Egypt' },
  { code: 'AE', name: 'United Arab Emirates' },
  { code: 'GB', name: 'United Kingdom' },
  { code: 'US', name: 'United States' },
  { code: 'FR', name: 'France' },
  { code: 'JP', name: 'Japan' },
  { code: 'SA', name: 'Saudi Arabia' },
  { code: 'DE', name: 'Germany' },
];

const features = [
  { icon: Plane, label: 'Multi-airline booking' },
  { icon: BedDouble, label: 'Verified hotel inventory' },
  { icon: CalendarRange, label: 'Day-by-day itineraries' },
  { icon: CreditCard, label: 'Stripe secure payments and live FX' },
];

async function loadPublic<T>(path: string, fallback: T): Promise<T> {
  try {
    return await serverFetch<T>(path, { auth: false, revalidate: 3600 });
  } catch {
    return fallback;
  }
}

export default async function HomePage() {
  const [cities, countries, attractions] = await Promise.all([
    loadPublic<CityRow[]>('/reference/cities', FALLBACK_CITIES),
    loadPublic<CountryRow[]>('/reference/countries', FALLBACK_COUNTRIES),
    loadPublic<AttractionRow[]>('/reference/attractions', []),
  ]);

  const countryName = new Map(countries.map((c) => [c.code, c.name]));
  const sightOf = new Map<string, string>();
  for (const a of attractions) if (!sightOf.has(a.cityId)) sightOf.set(a.cityId, a.name);

  const destinations: Destination[] = cities.map((c) => ({
    cityId: c.cityId,
    name: c.name,
    countryCode: c.countryCode,
    country: countryName.get(c.countryCode) ?? c.countryCode,
    sight: sightOf.get(c.cityId),
  }));

  return (
    <>
      {/* Hero */}
      <section className="bg-sand">
        <div className="mx-auto max-w-6xl px-4 pb-28 pt-16 text-center md:px-6 md:pt-20">
          <h1 className="text-4xl font-extrabold tracking-tight text-ink md:text-6xl">
            Your entire journey,
            <br />
            planned in one place.
          </h1>
          <p className="mx-auto mt-5 max-w-2xl text-lg text-body">
            Flights, hotels, day-by-day itineraries and budgets integrated seamlessly.
          </p>
        </div>
      </section>

      {/* Search card overlapping the hero */}
      <div className="mx-auto -mt-24 max-w-5xl px-4 md:px-6">
        <HomeSearch />
      </div>

      {/* Feature chips */}
      <div className="mx-auto mt-8 flex max-w-5xl flex-wrap justify-center gap-3 px-4">
        {features.map(({ icon: Icon, label }) => (
          <span
            key={label}
            className="inline-flex items-center gap-2 rounded-lg border border-line bg-white px-3 py-2 text-sm text-body shadow-sm"
          >
            <Icon className="h-4 w-4 text-coral" /> {label}
          </span>
        ))}
      </div>

      <div className="mx-auto mt-14 grid max-w-6xl gap-10 px-4 md:px-6 lg:grid-cols-3">
        {/* Destinations */}
        <section className="lg:col-span-2">
          <div className="mb-5 flex items-end justify-between gap-4">
            <h2 className="text-2xl font-bold text-ink">Explore Destinations</h2>
            <ButtonLink href="/itineraries/public" variant="ghost" size="sm">
              Browse itineraries
            </ButtonLink>
          </div>
          <div className="grid gap-5 sm:grid-cols-2">
            {destinations.map((d) => (
              <DestinationCard key={d.cityId} destination={d} />
            ))}
          </div>
        </section>

        {/* Itinerary preview + community */}
        <aside className="space-y-8">
          <ItineraryPreview />

          {/* SWAP 3: replace this whole Card with <LatestPostsWidget /> */}
          <Card>
            <CardTitle className="flex items-center gap-2">
              <BookOpen className="h-5 w-5 text-coral" /> Community Stories
            </CardTitle>
            <p className="mt-2 text-sm text-muted">The latest travel stories from our community appear here.</p>
            <ButtonLink href="/blog" variant="secondary" size="sm" className="mt-4">
              Read the blog
            </ButtonLink>
          </Card>
        </aside>
      </div>
    </>
  );
}
