import Link from 'next/link';
import { Hotel, Plane } from 'lucide-react';
import type { CityGroup } from './types';

// ITN-25 / ITN-26 shortcuts: hotels for a city group, flights to the city of day 1
export function HotelLink({ itineraryId, group, guests = 2 }: { itineraryId: string; group: number; guests?: number }) {
  return (
    <Link
      href={`/itineraries/${itineraryId}/hotels?group=${group}&guests=${guests}&rooms=1`}
      className="inline-flex items-center gap-1.5 text-sm text-coral hover:underline"
    >
      <Hotel className="h-4 w-4" /> Find hotels
    </Link>
  );
}

export function FlightsLink({ itineraryId }: { itineraryId: string }) {
  return (
    <Link href={`/itineraries/${itineraryId}/flights`} className="inline-flex items-center gap-1.5 text-sm text-coral hover:underline">
      <Plane className="h-4 w-4" /> Find flights
    </Link>
  );
}

export function groupNumber(groups: CityGroup[], group: CityGroup): number {
  return groups.indexOf(group) + 1;
}
