'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui';

type Props = { current: Record<string, string> };

// Keeps every other search value, changes only the given ones, and goes back to page 1
function buildUrl(current: Record<string, string>, changes: Record<string, string | undefined>) {
  const params = new URLSearchParams(current);
  for (const [key, value] of Object.entries(changes)) {
    if (value) params.set(key, value);
    else params.delete(key);
  }
  params.delete('page');
  return `/hotels?${params.toString()}`;
}

const fieldClass =
  'w-full rounded-lg border border-line bg-white px-3 py-2 text-ink focus:outline-none focus:ring-2 focus:ring-coral';
const labelClass = 'mb-1 block text-sm font-medium text-ink';

// HTL-12: sort by price or rating (and stars)
export function HotelSort({ current }: Props) {
  const router = useRouter();
  const value = `${current.sortBy ?? 'price'}:${current.order ?? 'asc'}`;
  return (
    <label className="flex items-center gap-2 text-sm text-body">
      Sort by
      <select
        className="rounded-lg border border-line bg-white px-2 py-1 text-ink"
        value={value}
        onChange={(e) => {
          const [sortBy, order] = e.target.value.split(':');
          router.push(buildUrl(current, { sortBy, order }));
        }}
      >
        <option value="price:asc">Price: low to high</option>
        <option value="price:desc">Price: high to low</option>
        <option value="rating:desc">Rating: high to low</option>
        <option value="stars:desc">Stars: high to low</option>
      </select>
    </label>
  );
}

// HTL-12: min/max price per night (inclusive), minimum rating, star class
export default function HotelFilters({ current }: Props) {
  const router = useRouter();
  const [minPrice, setMinPrice] = useState(current.minPrice ?? '');
  const [maxPrice, setMaxPrice] = useState(current.maxPrice ?? '');
  const [minRating, setMinRating] = useState(current.minRating ?? '');
  const [stars, setStars] = useState(current.stars ?? '');
  const [error, setError] = useState('');

  function apply(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (minPrice && maxPrice && Number(minPrice) > Number(maxPrice)) {
      setError('Minimum price cannot be more than the maximum price');
      return;
    }
    setError('');
    router.push(buildUrl(current, { minPrice, maxPrice, minRating, stars }));
  }

  function clearAll() {
    setMinPrice('');
    setMaxPrice('');
    setMinRating('');
    setStars('');
    setError('');
    router.push(buildUrl(current, { minPrice: undefined, maxPrice: undefined, minRating: undefined, stars: undefined }));
  }

  return (
    <form onSubmit={apply} noValidate className="space-y-4 rounded-2xl border border-line bg-white p-4">
      <h2 className="font-serif text-lg text-ink">Filters</h2>

      <div className="grid grid-cols-2 gap-2">
        <div>
          <label htmlFor="f-min" className={labelClass}>
            Min price
          </label>
          <input id="f-min" type="number" min={0} className={fieldClass} value={minPrice} onChange={(e) => setMinPrice(e.target.value)} />
        </div>
        <div>
          <label htmlFor="f-max" className={labelClass}>
            Max price
          </label>
          <input id="f-max" type="number" min={0} className={fieldClass} value={maxPrice} onChange={(e) => setMaxPrice(e.target.value)} />
        </div>
      </div>
      <p className="text-xs text-muted">Per night, cheapest free room</p>
      {error && <p className="text-sm text-coral">{error}</p>}

      <div>
        <label htmlFor="f-rating" className={labelClass}>
          Minimum rating
        </label>
        <select id="f-rating" className={fieldClass} value={minRating} onChange={(e) => setMinRating(e.target.value)}>
          <option value="">Any</option>
          <option value="3">3+</option>
          <option value="4">4+</option>
          <option value="4.5">4.5+</option>
        </select>
        <p className="mt-1 text-xs text-muted">Hotels without ratings are hidden when this is set</p>
      </div>

      <div>
        <label htmlFor="f-stars" className={labelClass}>
          Stars
        </label>
        <select id="f-stars" className={fieldClass} value={stars} onChange={(e) => setStars(e.target.value)}>
          <option value="">Any</option>
          {[5, 4, 3, 2, 1].map((s) => (
            <option key={s} value={String(s)}>
              {s} stars
            </option>
          ))}
        </select>
      </div>

      <div className="flex gap-2">
        <Button type="submit" variant="primary" fullWidth>
          Apply
        </Button>
        <Button type="button" variant="ghost" onClick={clearAll}>
          Clear
        </Button>
      </div>
    </form>
  );
}
