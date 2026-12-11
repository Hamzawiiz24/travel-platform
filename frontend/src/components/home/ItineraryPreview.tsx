import { Copy } from 'lucide-react';
import { ButtonLink, Card } from '@/components/ui';

const days = [
  { day: 'Day 1', title: 'Arrival and the Giza Pyramids', time: 'Morning, 3 hours' },
  { day: 'Day 2', title: 'Egyptian Museum and Nile dinner cruise', time: 'Full day' },
  { day: 'Day 3', title: 'Khan el-Khalili bazaar and flight home', time: 'Afternoon' },
];

// Marketing preview of the itinerary planner (example data, like the mockup)
export function ItineraryPreview() {
  return (
    <div>
      <h2 className="font-serif text-2xl font-bold text-ink">Live day-by-day itinerary planner</h2>
      <p className="mt-2 text-sm text-body">
        Plan every day, add flights and hotels, and watch your budget update in your own currency.
      </p>

      <Card className="mt-4">
        <p className="text-xs font-semibold uppercase tracking-wide text-coral">Example itinerary</p>
        <h3 className="mt-1 text-lg font-semibold text-ink">3 days in Cairo</h3>

        <ol className="mt-4 space-y-4 border-l-2 border-line pl-5">
          {days.map((d, i) => (
            <li key={d.day} className="relative">
              <span
                className={`absolute -left-[27px] top-1 h-3 w-3 rounded-full border-2 ${
                  i === 0 ? 'border-coral bg-coral' : 'border-line bg-white'
                }`}
              />
              <p className="text-sm font-semibold text-ink">{d.day}</p>
              <p className="text-sm text-body">{d.title}</p>
              <p className="text-xs text-muted">{d.time}</p>
            </li>
          ))}
        </ol>

        <div className="mt-5 border-t border-line pt-4">
          <div className="flex items-center justify-between text-sm">
            <span className="font-medium text-ink">Live budget</span>
            <span>
              <span className="font-semibold text-ink">$640</span>
              <span className="text-muted"> / $1,000</span>
            </span>
          </div>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-line">
            <div className="h-full w-[64%] rounded-full bg-coral" />
          </div>
        </div>

        <ButtonLink href="/itineraries/public" variant="secondary" className="mt-5 w-full">
          <Copy className="h-4 w-4" /> Browse and clone itineraries
        </ButtonLink>
      </Card>
    </div>
  );
}
