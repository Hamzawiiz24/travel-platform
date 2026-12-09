'use client';

import { useState, type FormEvent } from 'react';
import { Trash2 } from 'lucide-react';
import { Button, ErrorMessage, FormField, Input, Select } from '@/components/ui';
import { apiFetch } from '@/lib/api';
import { formatMoney } from '@/lib/format';
import {
  CATEGORY_LABELS,
  TRANSPORT_LABELS,
  type BudgetCategory,
  type BudgetEntry,
  type CityRef,
  type TransportCost,
  type TransportMode,
} from './types';

interface Props {
  itineraryId: string;
  dayId: string;
  currencies: string[];
  cities: CityRef[];
  cityName: (id: string) => string;
  entries: BudgetEntry[];
  transport: TransportCost[];
  onChanged: () => Promise<void> | void;
}

// ITN-14 budget entries per category and ITN-16 intercity transport costs, for one day
export function DayCosts({ itineraryId, dayId, currencies, cities, cityName, entries, transport, onChanged }: Props) {
  const [category, setCategory] = useState<BudgetCategory>('food');
  const [amount, setAmount] = useState('');
  const [currency, setCurrency] = useState(currencies[0] ?? 'USD');
  const [description, setDescription] = useState('');
  const [mode, setMode] = useState<TransportMode>('train');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [tAmount, setTAmount] = useState('');
  const [tCurrency, setTCurrency] = useState(currencies[0] ?? 'USD');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<unknown>(null);
  const [busy, setBusy] = useState(false);

  async function run(action: () => Promise<unknown>, reset?: () => void) {
    setBusy(true);
    setError(null);
    try {
      await action();
      reset?.();
      await onChanged();
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  }

  function addEntry(e: FormEvent) {
    e.preventDefault();
    void run(
      () =>
        apiFetch(`/itineraries/${itineraryId}/days/${dayId}/budgets`, {
          method: 'POST',
          body: { category, amount: Number(amount), currency, description: description.trim() },
        }),
      () => {
        setAmount('');
        setDescription('');
      },
    );
  }

  function addTransport(e: FormEvent) {
    e.preventDefault();
    void run(
      () =>
        apiFetch(`/itineraries/${itineraryId}/transport-costs`, {
          method: 'POST',
          body: { dayId, mode, fromCity: from, toCity: to, amount: Number(tAmount), currency: tCurrency, notes: notes.trim() },
        }),
      () => {
        setTAmount('');
        setNotes('');
      },
    );
  }

  const currencyOptions = currencies.map((c) => (
    <option key={c} value={c}>
      {c}
    </option>
  ));

  return (
    <div className="space-y-4 border-t border-line pt-4">
      <div className="space-y-2">
        <h4 className="text-sm font-medium text-ink">Budget entries</h4>
        <ul className="space-y-1 text-sm text-body">
          {entries.map((b) => (
            <li key={b._id} className="flex items-center justify-between gap-2">
              <span>
                {CATEGORY_LABELS[b.category]}: {formatMoney(b.amount, b.currency)}
                {b.description ? ` (${b.description})` : ''}
              </span>
              <Button size="sm" variant="ghost" aria-label="Delete budget entry" onClick={() => run(() => apiFetch(`/budgets/${b._id}`, { method: 'DELETE' }))}>
                <Trash2 className="h-4 w-4" />
              </Button>
            </li>
          ))}
        </ul>
        <form onSubmit={addEntry} className="grid items-end gap-2 sm:grid-cols-[1fr_7rem_6rem_1fr_auto]">
          <FormField label="Category" htmlFor={`bc-${dayId}`}>
            <Select id={`bc-${dayId}`} value={category} onChange={(e) => setCategory(e.target.value as BudgetCategory)}>
              {(Object.keys(CATEGORY_LABELS) as BudgetCategory[]).map((k) => (
                <option key={k} value={k}>
                  {CATEGORY_LABELS[k]}
                </option>
              ))}
            </Select>
          </FormField>
          <FormField label="Amount" htmlFor={`ba-${dayId}`}>
            <Input id={`ba-${dayId}`} type="number" min={0} step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} required />
          </FormField>
          <FormField label="Currency" htmlFor={`bu-${dayId}`}>
            <Select id={`bu-${dayId}`} value={currency} onChange={(e) => setCurrency(e.target.value)}>
              {currencyOptions}
            </Select>
          </FormField>
          <FormField label="Note" htmlFor={`bd-${dayId}`}>
            <Input id={`bd-${dayId}`} value={description} maxLength={200} onChange={(e) => setDescription(e.target.value)} />
          </FormField>
          <Button type="submit" size="sm" loading={busy} disabled={amount === ''}>
            Add
          </Button>
        </form>
      </div>

      <div className="space-y-2">
        <h4 className="text-sm font-medium text-ink">Intercity transport</h4>
        <ul className="space-y-1 text-sm text-body">
          {transport.map((t) => (
            <li key={t._id} className="flex items-center justify-between gap-2">
              <span>
                {TRANSPORT_LABELS[t.mode]}: {cityName(t.fromCityId)} to {cityName(t.toCityId)} - {formatMoney(t.amount, t.currency)}
                {t.notes ? ` (${t.notes})` : ''}
              </span>
              <Button size="sm" variant="ghost" aria-label="Delete transport cost" onClick={() => run(() => apiFetch(`/transport-costs/${t._id}`, { method: 'DELETE' }))}>
                <Trash2 className="h-4 w-4" />
              </Button>
            </li>
          ))}
        </ul>
        <form onSubmit={addTransport} className="grid items-end gap-2 sm:grid-cols-3 lg:grid-cols-6">
          <FormField label="Mode" htmlFor={`tm-${dayId}`}>
            <Select id={`tm-${dayId}`} value={mode} onChange={(e) => setMode(e.target.value as TransportMode)}>
              {(Object.keys(TRANSPORT_LABELS) as TransportMode[]).map((k) => (
                <option key={k} value={k}>
                  {TRANSPORT_LABELS[k]}
                </option>
              ))}
            </Select>
          </FormField>
          <FormField label="From" htmlFor={`tf-${dayId}`}>
            <Select id={`tf-${dayId}`} value={from} onChange={(e) => setFrom(e.target.value)}>
              <option value="">City</option>
              {cities.map((c) => (
                <option key={c.cityId} value={c.cityId}>
                  {c.name}
                </option>
              ))}
            </Select>
          </FormField>
          <FormField label="To" htmlFor={`tt-${dayId}`}>
            <Select id={`tt-${dayId}`} value={to} onChange={(e) => setTo(e.target.value)}>
              <option value="">City</option>
              {cities.map((c) => (
                <option key={c.cityId} value={c.cityId}>
                  {c.name}
                </option>
              ))}
            </Select>
          </FormField>
          <FormField label="Amount" htmlFor={`tam-${dayId}`}>
            <Input id={`tam-${dayId}`} type="number" min={0} step="0.01" value={tAmount} onChange={(e) => setTAmount(e.target.value)} required />
          </FormField>
          <FormField label="Currency" htmlFor={`tcu-${dayId}`}>
            <Select id={`tcu-${dayId}`} value={tCurrency} onChange={(e) => setTCurrency(e.target.value)}>
              {currencyOptions}
            </Select>
          </FormField>
          <Button type="submit" size="sm" loading={busy} disabled={!from || !to || tAmount === ''}>
            Add
          </Button>
          <div className="sm:col-span-3 lg:col-span-6">
            <Input aria-label="Transport notes" placeholder="Notes (optional)" value={notes} maxLength={200} onChange={(e) => setNotes(e.target.value)} />
          </div>
        </form>
      </div>
      {error != null && <ErrorMessage error={error} />}
    </div>
  );
}
