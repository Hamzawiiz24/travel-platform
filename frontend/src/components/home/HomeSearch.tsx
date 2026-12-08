'use client';

import { BedDouble, CalendarDays, ClipboardList, MapPin, Plane, PlaneTakeoff, Search, Users, type LucideIcon } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { ButtonLink } from '@/components/ui';
import { cn } from '@/lib/cn';
// SWAP 1 (when P2 merges): import { FlightSearchForm } from '@/components/flights/FlightSearchForm';
// SWAP 2 (when P3 merges): import { HotelSearchForm } from '@/components/hotels/HotelSearchForm';

type Tab = 'flights' | 'hotels' | 'itinerary';

const tabs: { id: Tab; label: string; icon: LucideIcon }[] = [
  { id: 'flights', label: 'Flights', icon: Plane },
  { id: 'hotels', label: 'Hotels', icon: BedDouble },
  { id: 'itinerary', label: 'Itinerary Planning', icon: ClipboardList },
];

interface Pill {
  icon: LucideIcon;
  label: string;
  value: string;
}

// Temporary look-alike until the real search forms are merged: every pill opens the search page
function PlaceholderSearch({ href, pills, label }: { href: string; pills: Pill[]; label: string }) {
  return (
    <div className="flex flex-col gap-3 md:flex-row md:items-center">
      <div className="grid flex-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {pills.map(({ icon: Icon, label: pillLabel, value }) => (
          <Link
            key={pillLabel}
            href={href}
            className="flex items-center gap-3 rounded-full border border-line bg-white px-5 py-3 transition hover:border-coral"
          >
            <Icon className="h-5 w-5 shrink-0 text-ink" />
            <span className="leading-tight">
              <span className="block text-sm font-semibold text-ink">{pillLabel}</span>
              <span className="block text-xs text-muted">{value}</span>
            </span>
          </Link>
        ))}
      </div>
      <Link
        href={href}
        aria-label={label}
        className="flex h-14 w-full shrink-0 items-center justify-center rounded-full bg-coral text-white shadow-md transition hover:bg-coral-dark md:w-14"
      >
        <Search className="h-6 w-6" />
      </Link>
    </div>
  );
}

// GEN-14: home search card - Flights | Hotels | Itinerary Planning
export function HomeSearch() {
  const [tab, setTab] = useState<Tab>('flights');

  return (
    <div>
      <div role="tablist" aria-label="What are you planning?" className="flex flex-wrap gap-2 px-3">
        {tabs.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            onClick={() => setTab(id)}
            className={cn(
              'flex items-center gap-2 rounded-t-xl border border-b-0 px-4 py-2 text-sm font-medium transition-colors',
              tab === id ? 'border-line bg-white text-ink' : 'border-transparent bg-white/50 text-body hover:bg-white/80',
            )}
          >
            <Icon className="h-4 w-4" /> {label}
          </button>
        ))}
      </div>

      <div className="rounded-3xl border border-line bg-white p-4 shadow-lg md:p-5">
        {tab === 'flights' && (
          // SWAP 1: replace this whole PlaceholderSearch with <FlightSearchForm compact />
          <PlaceholderSearch
            href="/flights"
            label="Search flights"
            pills={[
              { icon: PlaneTakeoff, label: 'From Where?', value: 'City, Airport' },
              { icon: MapPin, label: 'Where To?', value: 'Destination' },
              { icon: CalendarDays, label: 'Dates', value: 'Depart - Return' },
              { icon: Users, label: 'Passengers & Cabin', value: '1 Adult, Economy' },
            ]}
          />
        )}

        {tab === 'hotels' && (
          // SWAP 2: replace this whole PlaceholderSearch with <HotelSearchForm compact />
          <PlaceholderSearch
            href="/hotels"
            label="Search hotels"
            pills={[
              { icon: MapPin, label: 'Destination', value: 'City' },
              { icon: CalendarDays, label: 'Check-in', value: 'Add date' },
              { icon: CalendarDays, label: 'Check-out', value: 'Add date' },
              { icon: Users, label: 'Guests & Rooms', value: '2 Guests, 1 Room' },
            ]}
          />
        )}

        {tab === 'itinerary' && (
          <div className="flex flex-col items-start gap-4 md:flex-row md:items-center md:justify-between">
            <div>
              <p className="font-semibold text-ink">Plan your trip day by day</p>
              <p className="mt-1 text-sm text-muted">
                Activities, flights, hotels and a live budget in your own currency - all in one itinerary.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <ButtonLink href="/itineraries/new">Create itinerary</ButtonLink>
              <ButtonLink href="/itineraries/public" variant="secondary">
                Browse public itineraries
              </ButtonLink>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
