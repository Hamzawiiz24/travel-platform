'use client';

import { BedDouble, ClipboardList, Plane, type LucideIcon } from 'lucide-react';
import { useState } from 'react';
import { FlightSearchForm } from '@/components/flights/FlightSearchForm';
import HotelSearchForm from '@/components/hotels/HotelSearchForm';
import { ButtonLink } from '@/components/ui';
import { cn } from '@/lib/cn';

type Tab = 'flights' | 'hotels' | 'itinerary';

const tabs: { id: Tab; label: string; icon: LucideIcon }[] = [
  { id: 'flights', label: 'Flights', icon: Plane },
  { id: 'hotels', label: 'Hotels', icon: BedDouble },
  { id: 'itinerary', label: 'Itinerary Planning', icon: ClipboardList },
];

// GEN-14: home search card - Flights (P2's form) | Hotels (P3's form) | Itinerary Planning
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
        {/* FLT-11: flight search (compact) */}
        {tab === 'flights' && <FlightSearchForm compact />}

        {/* HTL-11: hotel search (compact) */}
        {tab === 'hotels' && <HotelSearchForm compact />}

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
