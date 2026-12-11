'use client';

import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { Button, FormField, Input, Select } from '@/components/ui';
import type { Country } from './types';

interface Props {
  countries: Country[];
  initial: { keyword?: string; country?: string; city?: string; minDays?: string; maxDays?: string; sort?: string };
}

// ITN-21: keyword, country, city and duration filters written to the URL (the page itself is server rendered)
export function PublicFilters({ countries, initial }: Props) {
  const router = useRouter();
  const [keyword, setKeyword] = useState(initial.keyword ?? '');
  const [country, setCountry] = useState(initial.country ?? '');
  const [city, setCity] = useState(initial.city ?? '');
  const [minDays, setMinDays] = useState(initial.minDays ?? '');
  const [maxDays, setMaxDays] = useState(initial.maxDays ?? '');
  const [sort, setSort] = useState(initial.sort ?? 'newest');

  function submit(e: FormEvent) {
    e.preventDefault();
    const q = new URLSearchParams();
    if (keyword.trim()) q.set('keyword', keyword.trim());
    if (country) q.set('country', country);
    if (city.trim()) q.set('city', city.trim());
    if (minDays) q.set('minDays', minDays);
    if (maxDays) q.set('maxDays', maxDays);
    if (sort !== 'newest') q.set('sort', sort);
    const s = q.toString();
    router.push(s ? `/itineraries/public?${s}` : '/itineraries/public');
  }

  return (
    <form onSubmit={submit} className="grid gap-3 rounded-2xl border border-line bg-white p-4 sm:grid-cols-2 lg:grid-cols-6">
      <div className="lg:col-span-2">
        <FormField label="Keyword" htmlFor="kw">
          <Input id="kw" value={keyword} onChange={(e) => setKeyword(e.target.value)} placeholder="Title, country or city" />
        </FormField>
      </div>
      <FormField label="Country" htmlFor="ct">
        <Select id="ct" value={country} onChange={(e) => setCountry(e.target.value)}>
          <option value="">Any</option>
          {countries.map((c) => (
            <option key={c.code} value={c.code}>
              {c.name}
            </option>
          ))}
        </Select>
      </FormField>
      <FormField label="City" htmlFor="ci">
        <Input id="ci" value={city} onChange={(e) => setCity(e.target.value)} placeholder="e.g. Cairo" />
      </FormField>
      <FormField label="Min days" htmlFor="mn">
        <Input id="mn" type="number" min={1} max={60} value={minDays} onChange={(e) => setMinDays(e.target.value)} />
      </FormField>
      <FormField label="Max days" htmlFor="mx">
        <Input id="mx" type="number" min={1} max={60} value={maxDays} onChange={(e) => setMaxDays(e.target.value)} />
      </FormField>
      <div className="flex items-end gap-3 sm:col-span-2 lg:col-span-6">
        <Select aria-label="Sort" value={sort} onChange={(e) => setSort(e.target.value)} className="max-w-48">
          <option value="newest">Newest</option>
          <option value="oldest">Oldest</option>
        </Select>
        <Button type="submit">Search</Button>
      </div>
    </form>
  );
}
