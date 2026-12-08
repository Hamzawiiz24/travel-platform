'use client';

import { useState, type FormEvent } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { Search } from 'lucide-react';
import { Button, Input, Select } from '@/components/ui';

// BLG-02 / BLG-09: keyword search + sort. The filters live in the URL (?keyword=&sort=), so the
// server page re-renders with the new results and the link can be shared.
export function BlogFilters({ keyword, sort }: { keyword: string; sort: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const [text, setText] = useState(keyword);
  const [order, setOrder] = useState(sort);

  function apply(nextText: string, nextOrder: string) {
    const params = new URLSearchParams();
    if (nextText.trim()) params.set('keyword', nextText.trim());
    if (nextOrder !== 'popular') params.set('sort', nextOrder);
    const query = params.toString();
    router.push(query ? `${pathname}?${query}` : pathname);
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    apply(text, order);
  }

  return (
    <form onSubmit={onSubmit} className="mb-8 flex flex-col gap-3 sm:flex-row">
      <div className="flex-1">
        <Input
          type="search"
          value={text}
          onChange={(event) => setText(event.target.value)}
          placeholder="Search by title, tag or author"
          aria-label="Search posts"
          icon={<Search className="h-4 w-4" aria-hidden />}
          maxLength={100}
        />
      </div>
      <div className="sm:w-48">
        <Select
          value={order}
          aria-label="Sort posts"
          onChange={(event) => {
            setOrder(event.target.value);
            apply(text, event.target.value);
          }}
        >
          <option value="popular">Most popular</option>
          <option value="newest">Newest</option>
        </Select>
      </div>
      <Button type="submit">Search</Button>
    </form>
  );
}
