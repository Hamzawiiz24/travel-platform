import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

export type BadgeTone = 'neutral' | 'success' | 'warning' | 'danger' | 'info' | 'coral';

const tones: Record<BadgeTone, string> = {
  neutral: 'border-line bg-cream text-body',
  success: 'border-sage/20 bg-sage-soft text-sage',
  warning: 'border-amber/30 bg-amber/15 text-[#8A5D00]',
  danger: 'border-danger/20 bg-danger/10 text-danger',
  info: 'border-ink/10 bg-ink/5 text-ink',
  coral: 'border-coral/20 bg-coral-soft text-coral-dark',
};

export function Badge({ tone = 'neutral', className, children }: { tone?: BadgeTone; className?: string; children: ReactNode }) {
  return (
    <span className={cn('inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold', tones[tone], className)}>
      {children}
    </span>
  );
}

// One color per status, used everywhere (bookings, accounts, posts, payments, reports, flights)
const STATUS_TONES: Record<string, BadgeTone> = {
  confirmed: 'success',
  active: 'success',
  published: 'success',
  scheduled: 'success',
  succeeded: 'success',
  refunded: 'success',
  pending_payment: 'warning',
  pending: 'warning',
  draft: 'warning',
  open: 'warning',
  completed: 'info',
  departed: 'info',
  cancelled: 'danger',
  suspended: 'danger',
  failed: 'danger',
  expired: 'neutral',
  deactivated: 'neutral',
  hidden: 'neutral',
  dismissed: 'neutral',
};

export function StatusBadge({ status }: { status: string }) {
  const tone = STATUS_TONES[status?.toLowerCase()] ?? 'neutral';
  const label = (status ?? '').replace(/_/g, ' ').replace(/^\w/, (c) => c.toUpperCase());
  return <Badge tone={tone}>{label}</Badge>;
}
