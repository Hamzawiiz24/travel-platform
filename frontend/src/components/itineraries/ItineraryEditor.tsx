'use client';

import { useCallback, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowDown, ArrowUp, Eye, Globe2, Lock, Plus, Trash2 } from 'lucide-react';
import { Badge, Button, Card, CardTitle, ConfirmDialog, ErrorMessage, FormField, Select, Textarea } from '@/components/ui';
import { apiFetch } from '@/lib/api';
import { formatDate, formatMoney } from '@/lib/format';
import { ItineraryForm } from './ItineraryForm';
import { ActivityList } from './ActivityList';
import { DayCosts } from './DayCosts';
import { BudgetCard } from './ItineraryView';
import { FlightsLink, HotelLink } from './TravelNav';
import type { BudgetSummary, CityRef, Country, ItineraryDetail } from './types';

const MAX_DAYS = 60;

interface Props {
  initial: ItineraryDetail;
  countries: Country[];
  currencies: string[];
  cities: CityRef[];
  initialBudget: BudgetSummary | null;
}

export function ItineraryEditor({ initial, countries, currencies, cities, initialBudget }: Props) {
  const router = useRouter();
  const [it, setIt] = useState(initial);
  const [budget, setBudget] = useState<BudgetSummary | null>(initialBudget);
  const [currency, setCurrency] = useState('');
  const [error, setError] = useState<unknown>(null);
  const [busy, setBusy] = useState(false);
  const [newCity, setNewCity] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [confirmDay, setConfirmDay] = useState<string | null>(null);

  const loadBudget = useCallback(async (cur: string) => {
    try {
      setBudget(await apiFetch<BudgetSummary>(`/itineraries/${initial._id}/budget-summary`, { query: cur ? { currency: cur } : undefined }));
    } catch {
      setBudget(null);
    }
  }, [initial._id]);

  // Reload the whole itinerary (and its budget) after any change: simple and always consistent with the server
  const refresh = useCallback(async () => {
    try {
      setIt(await apiFetch<ItineraryDetail>(`/itineraries/${initial._id}`));
      await loadBudget(currency);
    } catch (err) {
      setError(err);
    }
  }, [initial._id, currency, loadBudget]);

  async function run(action: () => Promise<unknown>) {
    setBusy(true);
    setError(null);
    try {
      await action();
      await refresh();
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  }

  const addDay = () =>
    run(async () => {
      await apiFetch(`/itineraries/${it._id}/days`, { method: 'POST', body: { city: newCity } });
    });

  const move = (index: number, delta: number) =>
    run(async () => {
      const ids = it.days.map((d) => d._id);
      const target = index + delta;
      if (target < 0 || target >= ids.length) return;
      [ids[index], ids[target]] = [ids[target], ids[index]];
      await apiFetch(`/itineraries/${it._id}/days/reorder`, { method: 'PATCH', body: { dayIds: ids } });
    });

  const removeDay = async () => {
    if (!confirmDay) return;
    await apiFetch(`/itineraries/${it._id}/days/${confirmDay}`, { method: 'DELETE' });
    setConfirmDay(null);
    await refresh();
  };

  const saveNotes = (dayId: string, notes: string) =>
    run(async () => {
      await apiFetch(`/itineraries/${it._id}/days/${dayId}`, { method: 'PATCH', body: { notes } });
    });

  const changeCity = (dayId: string, city: string) =>
    run(async () => {
      await apiFetch(`/itineraries/${it._id}/days/${dayId}`, { method: 'PATCH', body: { city } });
    });

  const togglePublic = () =>
    run(async () => {
      await apiFetch(`/itineraries/${it._id}`, { method: 'PATCH', body: { isPublic: !it.isPublic } });
    });

  const deleteItinerary = async () => {
    await apiFetch(`/itineraries/${it._id}`, { method: 'DELETE' });
    router.push('/itineraries');
    router.refresh();
  };

  const cityName = (id: string) => cities.find((c) => c.cityId === id)?.name ?? id;
  const subtotal = new Map((budget?.cityGroups ?? []).map((g) => [g.cityId + g.firstDayNumber, g.subtotal ?? 0]));

  return (
    <div className="grid gap-6 lg:grid-cols-[20rem_1fr]">
      <aside className="space-y-4 lg:sticky lg:top-24 lg:self-start">
        <Card className="space-y-3">
          <CardTitle>Visibility</CardTitle>
          <Badge tone={it.isPublic ? 'success' : 'neutral'}>
            {it.isPublic ? <Globe2 className="mr-1 inline h-3 w-3" /> : <Lock className="mr-1 inline h-3 w-3" />}
            {it.isPublic ? 'Public' : 'Private'}
          </Badge>
          <p className="text-sm text-muted">
            {it.isPublic ? 'Anyone can find, view and clone this plan.' : 'Only you can see this plan.'}
          </p>
          <Button variant="secondary" onClick={togglePublic} loading={busy}>
            {it.isPublic ? 'Make private' : 'Make public'}
          </Button>
        </Card>

        <div className="space-y-3">
          <Select
            aria-label="Budget currency"
            value={budget?.currency ?? currency}
            onChange={(e) => {
              setCurrency(e.target.value);
              void loadBudget(e.target.value);
            }}
          >
            {(currencies.length ? currencies : ['USD']).map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </Select>
          {budget ? <BudgetCard budget={budget} /> : <p className="text-sm text-muted">Budget is not available right now.</p>}
        </div>

        <div className="flex flex-col gap-2">
          {it.days.length > 0 && <FlightsLink itineraryId={it._id} />}
          <Link href={`/itineraries/${it._id}`} className="inline-flex items-center gap-2 text-sm text-coral hover:underline">
            <Eye className="h-4 w-4" /> View itinerary
          </Link>
          <Button variant="danger" onClick={() => setConfirmDelete(true)}>
            <Trash2 className="h-4 w-4" /> Delete itinerary
          </Button>
        </div>
      </aside>

      <div className="space-y-6">
        {error != null && <ErrorMessage error={error} />}

        <Card className="space-y-4">
          <CardTitle>Details</CardTitle>
          <ItineraryForm
            countries={countries}
            itineraryId={it._id}
            initial={{ title: it.title, description: it.description, countries: it.countries, startDate: it.startDate }}
            onSaved={() => void refresh()}
          />
        </Card>

        <Card className="space-y-3">
          <CardTitle>
            Days ({it.days.length}/{MAX_DAYS})
          </CardTitle>
          <div className="flex flex-wrap items-end gap-3">
            <div className="min-w-56 flex-1">
              <FormField label="City for the new day" htmlFor="new-day-city">
                <Select id="new-day-city" value={newCity} onChange={(e) => setNewCity(e.target.value)}>
                  <option value="">Choose a city...</option>
                  {cities.map((c) => (
                    <option key={c.cityId} value={c.cityId}>{c.name} ({c.countryCode})</option>
                  ))}
                </Select>
              </FormField>
            </div>
            <Button onClick={addDay} loading={busy} disabled={!newCity || it.days.length >= MAX_DAYS}>
              <Plus className="h-4 w-4" /> Add day
            </Button>
          </div>
          {it.cityGroups.length > 0 && (
            <ul className="space-y-1 text-sm text-body">
              {it.cityGroups.map((g, i) => (
                <li key={g.cityId + g.firstDayNumber} className="flex flex-wrap items-center gap-x-3">
                  <span>
                    {g.cityName}: {g.dayCount} {g.dayCount === 1 ? 'day' : 'days'}
                    {budget && ` - ${formatMoney(subtotal.get(g.cityId + g.firstDayNumber) ?? 0, budget.currency)}`}
                  </span>
                  <HotelLink itineraryId={it._id} group={i + 1} />
                </li>
              ))}
            </ul>
          )}
        </Card>

        {it.days.map((day, index) => (
          <Card key={day._id} className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <CardTitle>Day {day.dayNumber}</CardTitle>
                <p className="text-sm text-muted">{formatDate(day.date)} - {day.city.name}</p>
              </div>
              <div className="flex items-center gap-1">
                <Button size="sm" variant="ghost" aria-label="Move day up" disabled={index === 0 || busy} onClick={() => move(index, -1)}>
                  <ArrowUp className="h-4 w-4" />
                </Button>
                <Button size="sm" variant="ghost" aria-label="Move day down" disabled={index === it.days.length - 1 || busy} onClick={() => move(index, 1)}>
                  <ArrowDown className="h-4 w-4" />
                </Button>
                <Button size="sm" variant="danger" aria-label="Delete day" onClick={() => setConfirmDay(day._id)}>
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <FormField label="City" htmlFor={`city-${day._id}`}>
                <Select id={`city-${day._id}`} value={day.city.cityId} onChange={(e) => void changeCity(day._id, e.target.value)}>
                  {!cities.some((c) => c.cityId === day.city.cityId) && <option value={day.city.cityId}>{day.city.name}</option>}
                  {cities.map((c) => (
                    <option key={c.cityId} value={c.cityId}>{c.name}</option>
                  ))}
                </Select>
              </FormField>
              <NotesField key={day.notes} dayId={day._id} value={day.notes} onSave={saveNotes} />
            </div>
            <ActivityList
              itineraryId={it._id}
              dayId={day._id}
              cityId={day.city.cityId}
              currencies={currencies}
              activities={it.activities.filter((a) => a.dayId === day._id)}
              onChanged={refresh}
            />
            <DayCosts
              itineraryId={it._id}
              dayId={day._id}
              currencies={currencies}
              cities={cities}
              cityName={cityName}
              entries={it.budgetEntries.filter((b) => b.dayId === day._id)}
              transport={it.transportCosts.filter((t) => t.dayId === day._id)}
              onChanged={refresh}
            />
          </Card>
        ))}
      </div>

      <ConfirmDialog
        open={confirmDelete}
        danger
        title="Delete this itinerary?"
        message="All its days, activities and costs will be removed. This cannot be undone."
        confirmLabel="Delete"
        onConfirm={deleteItinerary}
        onCancel={() => setConfirmDelete(false)}
      />
      <ConfirmDialog
        open={confirmDay !== null}
        danger
        title="Delete this day?"
        message="The day and everything planned on it will be removed. Later days move up."
        confirmLabel="Delete day"
        onConfirm={removeDay}
        onCancel={() => setConfirmDay(null)}
      />
    </div>
  );
}

function NotesField({ dayId, value, onSave }: { dayId: string; value: string; onSave: (id: string, notes: string) => void }) {
  const [text, setText] = useState(value);
  return (
    <FormField label="Notes" htmlFor={`notes-${dayId}`}>
      <Textarea
        id={`notes-${dayId}`}
        rows={2}
        value={text}
        onChange={(e) => setText(e.target.value)}
        onBlur={() => text !== value && onSave(dayId, text)}
      />
    </FormField>
  );
}
