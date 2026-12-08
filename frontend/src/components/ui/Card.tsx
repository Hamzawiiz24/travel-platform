import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

export function Card({
  className,
  padded = true,
  hover = false,
  children,
}: {
  className?: string;
  padded?: boolean;
  hover?: boolean;
  children: ReactNode;
}) {
  return (
    <div
      className={cn(
        'rounded-2xl border border-line bg-white shadow-sm',
        padded && 'p-5 md:p-6',
        hover && 'transition-shadow hover:shadow-md',
        className,
      )}
    >
      {children}
    </div>
  );
}

export function CardTitle({ className, children }: { className?: string; children: ReactNode }) {
  return <h3 className={cn('text-lg font-semibold text-ink', className)}>{children}</h3>;
}

// Standard page width and spacing
export function Container({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={cn('mx-auto w-full max-w-6xl px-4 py-8 md:px-6 md:py-10', className)}>{children}</div>;
}

// Page title + subtitle + action buttons (serif = Playfair Display for content pages)
export function PageHeader({
  title,
  subtitle,
  actions,
  breadcrumb,
  serif = false,
}: {
  title: ReactNode;
  subtitle?: ReactNode;
  actions?: ReactNode;
  breadcrumb?: ReactNode;
  serif?: boolean;
}) {
  return (
    <div className="mb-8 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
      <div>
        {breadcrumb && <div className="mb-2 text-sm text-muted">{breadcrumb}</div>}
        <h1 className={cn('text-3xl font-bold text-ink md:text-4xl', serif && 'font-serif')}>{title}</h1>
        {subtitle && <p className="mt-2 text-body">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}
