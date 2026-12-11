'use client';

import { useRouter, usePathname, useSearchParams } from 'next/navigation';
import { Select } from '@/components/ui';

// ITN-18: shows the budget in another currency by writing ?currency= to the URL
export function CurrencySelect({ value, currencies }: { value: string; currencies: string[] }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  return (
    <Select
      aria-label="Budget currency"
      value={value}
      onChange={(e) => {
        const next = new URLSearchParams(params.toString());
        next.set('currency', e.target.value);
        router.replace(`${pathname}?${next.toString()}`);
      }}
    >
      {currencies.map((c) => (
        <option key={c} value={c}>
          {c}
        </option>
      ))}
    </Select>
  );
}
