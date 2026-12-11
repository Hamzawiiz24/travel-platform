import Image from 'next/image';
import { Clock, MapPin, Plane } from 'lucide-react';
import { Card, CardTitle } from '@/components/ui';
import { formatDate, formatMoney } from '@/lib/format';
import {
  CATEGORY_LABELS,
  TRANSPORT_LABELS,
  type BudgetCategory,
  type BudgetSummary,
  type ItineraryDetail,
} from './types';

// Read-only itinerary body (ITN-09, ITN-21): budget card, timeline by city group. Server-safe (no hooks).
export function BudgetCard({ budget }: { budget: BudgetSummary }) {
  const categories = Object.keys(CATEGORY_LABELS) as BudgetCategory[];
  return (
    <Card className="space-y-3">
      <CardTitle>Budget</CardTitle>
      <p className="font-serif text-3xl text-ink">{formatMoney(budget.grandTotal, budget.currency)}</p>
      <ul className="space-y-1.5 text-sm text-body">
        {categories.map((key) => (
          <li key={key} className="flex justify-between">
            <span>{CATEGORY_LABELS[key]}</span>
            <span>{formatMoney(budget.byCategory[key] ?? 0, budget.currency)}</span>
          </li>
        ))}
        <li className="flex justify-between border-t border-line pt-1.5">
          <span>Intercity transport</span>
          <span>{formatMoney(budget.intercityTransport, budget.currency)}</span>
        </li>
      </ul>
      {budget.rateDate && (
        <p className="text-xs text-muted">
          Converted with rates from {formatDate(budget.rateDate)}
          {budget.ratesStale ? ' (rates may be out of date)' : ''}.
        </p>
      )}
    </Card>
  );
}

export function ItineraryTimeline({ itinerary, budget }: { itinerary: ItineraryDetail; budget?: BudgetSummary }) {
  const subtotal = new Map((budget?.cityGroups ?? []).map((g) => [g.cityId + g.firstDayNumber, g.subtotal ?? 0]));
  const dayById = new Map(itinerary.days.map((d) => [d._id, d]));
  return (
    <div className="space-y-8">
      {itinerary.cityGroups.map((group) => (
        <section key={group.cityId + group.firstDayNumber} className="space-y-3">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="flex items-center gap-2 font-serif text-xl text-ink">
              <MapPin className="h-5 w-5 text-coral" />
              {group.cityName}
            </h2>
            <p className="text-sm text-muted">
              {group.dayCount} {group.dayCount === 1 ? 'day' : 'days'} - {formatDate(group.startDate)} to{' '}
              {formatDate(group.endDate)}
              {budget && subtotal.has(group.cityId + group.firstDayNumber)
                ? ` - ${formatMoney(subtotal.get(group.cityId + group.firstDayNumber) ?? 0, budget.currency)}`
                : ''}
            </p>
          </div>
          {group.dayIds.map((dayId) => {
            const day = dayById.get(dayId);
            if (!day) return null;
            const activities = itinerary.activities.filter((a) => a.dayId === day._id);
            const transport = itinerary.transportCosts.filter((t) => t.dayId === day._id);
            return (
              <Card key={day._id} className="space-y-3">
                <div className="flex items-baseline justify-between">
                  <CardTitle>Day {day.dayNumber}</CardTitle>
                  <span className="text-sm text-muted">{formatDate(day.date)}</span>
                </div>
                {day.notes && <p className="text-sm text-body">{day.notes}</p>}
                {activities.length === 0 && <p className="text-sm text-muted">No activities planned.</p>}
                <ul className="space-y-3">
                  {activities.map((a) => (
                    <li key={a._id} className="rounded-xl bg-cream p-3">
                      <div className="flex items-start justify-between gap-3">
                        <p className="font-medium text-ink">{a.name}</p>
                        <p className="shrink-0 text-sm text-muted">
                          {a.time && (
                            <span className="mr-2 inline-flex items-center gap-1">
                              <Clock className="h-3.5 w-3.5" />
                              {a.time}
                            </span>
                          )}
                          {a.cost != null && a.currency ? formatMoney(a.cost, a.currency) : ''}
                        </p>
                      </div>
                      {a.description && <p className="mt-1 text-sm text-body">{a.description}</p>}
                      {a.images.length > 0 && (
                        <div className="mt-2 flex flex-wrap gap-2">
                          {a.images.map((img) => (
                            <Image
                              key={img._id}
                              src={img.url}
                              alt={a.name}
                              width={96}
                              height={72}
                              unoptimized
                              className="h-18 w-24 rounded-lg object-cover"
                            />
                          ))}
                        </div>
                      )}
                    </li>
                  ))}
                </ul>
                {transport.map((t) => (
                  <p key={t._id} className="flex items-center gap-2 text-sm text-body">
                    <Plane className="h-4 w-4 text-coral" />
                    {TRANSPORT_LABELS[t.mode]}: {t.fromCityId} to {t.toCityId} - {formatMoney(t.amount, t.currency)}
                    {t.notes ? ` (${t.notes})` : ''}
                  </p>
                ))}
              </Card>
            );
          })}
        </section>
      ))}
      {itinerary.days.length === 0 && <p className="text-sm text-muted">This itinerary has no days yet.</p>}
    </div>
  );
}
