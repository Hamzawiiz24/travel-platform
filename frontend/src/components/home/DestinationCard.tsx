import { Landmark } from 'lucide-react';
import { ButtonLink } from '@/components/ui';

export interface Destination {
  cityId: string;
  name: string;
  country: string;
  countryCode: string;
  sight?: string;
}

// Photo from public/images/destinations/<cityId>.jpg if it exists; otherwise the gradient underneath shows
export function DestinationCard({ destination }: { destination: Destination }) {
  const { cityId, name, country, countryCode, sight } = destination;

  return (
    <article className="group overflow-hidden rounded-2xl border border-line bg-white shadow-sm transition-shadow hover:shadow-md">
      <div
        role="img"
        aria-label={`${name}, ${country}`}
        className="relative h-40 bg-cover bg-center transition-transform duration-500 group-hover:scale-[1.02]"
        style={{
          backgroundImage: `url('/images/destinations/${cityId}.jpg'), linear-gradient(135deg, #F6E6D6 0%, #FCE9E3 55%, #E8664A 140%)`,
        }}
      >
        <span className="absolute right-3 top-3 rounded-full bg-white/90 px-3 py-1 text-xs font-semibold text-ink shadow-sm">
          {countryCode}
        </span>
      </div>
      <div className="p-4">
        <h3 className="text-lg font-semibold text-ink">{name}</h3>
        <p className="text-sm text-muted">{country}</p>
        {sight && (
          <p className="mt-2 flex items-center gap-1.5 text-sm text-body">
            <Landmark className="h-4 w-4 shrink-0 text-coral" /> {sight}
          </p>
        )}
        <div className="mt-4 flex gap-2">
          <ButtonLink href={`/hotels?city=${cityId}`} variant="secondary" size="sm">
            Hotels
          </ButtonLink>
          <ButtonLink href={`/itineraries/public?city=${cityId}`} variant="ghost" size="sm">
            Itineraries
          </ButtonLink>
        </div>
      </div>
    </article>
  );
}
