'use client';

import { ChevronLeft, ChevronRight } from 'lucide-react';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { Suspense } from 'react';
import { cn } from '@/lib/cn';

interface PaginationProps {
  page: number;
  totalPages: number;
  /** Optional: for lists inside client components that don't use the URL (e.g. comments) */
  onPageChange?: (page: number) => void;
}

// 1 ... 4 5 6 ... 10
function pageNumbers(page: number, total: number): Array<number | 'gap'> {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  const wanted = [1, total, page - 1, page, page + 1].filter((p) => p >= 1 && p <= total);
  const sorted = Array.from(new Set(wanted)).sort((a, b) => a - b);
  const result: Array<number | 'gap'> = [];
  sorted.forEach((p, i) => {
    if (i > 0 && p - sorted[i - 1] > 1) result.push('gap');
    result.push(p);
  });
  return result;
}

const itemClass = 'flex h-9 min-w-9 items-center justify-center rounded-lg px-3 text-sm font-medium transition-colors';

function PaginationInner({ page, totalPages, onPageChange }: PaginationProps) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  if (totalPages <= 1) return null;

  const hrefFor = (p: number) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set('page', String(p));
    return `${pathname}?${params.toString()}`;
  };

  const renderItem = (p: number, content: React.ReactNode, key: string, active = false, disabled = false) => {
    const className = cn(
      itemClass,
      active ? 'bg-coral text-white' : 'text-ink hover:bg-sand/60',
      disabled && 'pointer-events-none opacity-40',
    );
    if (onPageChange) {
      return (
        <button key={key} type="button" className={className} onClick={() => onPageChange(p)} disabled={disabled}>
          {content}
        </button>
      );
    }
    return (
      <Link key={key} href={hrefFor(p)} className={className} aria-current={active ? 'page' : undefined}>
        {content}
      </Link>
    );
  };

  return (
    <nav aria-label="Pagination" className="mt-8 flex flex-wrap items-center justify-center gap-1">
      {renderItem(page - 1, <ChevronLeft className="h-4 w-4" />, 'prev', false, page <= 1)}
      {pageNumbers(page, totalPages).map((p, i) =>
        p === 'gap' ? (
          <span key={`gap-${i}`} className="px-2 text-muted">
            ...
          </span>
        ) : (
          renderItem(p, p, `page-${p}`, p === page)
        ),
      )}
      {renderItem(page + 1, <ChevronRight className="h-4 w-4" />, 'next', false, page >= totalPages)}
    </nav>
  );
}

export function Pagination(props: PaginationProps) {
  return (
    <Suspense fallback={null}>
      <PaginationInner {...props} />
    </Suspense>
  );
}
