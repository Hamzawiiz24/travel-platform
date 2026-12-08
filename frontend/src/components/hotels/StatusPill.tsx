import type { HotelBookingStatus } from './types';

const STYLES: Record<HotelBookingStatus, string> = {
  held: 'bg-sand text-ink',
  confirmed: 'bg-sage-soft text-ink',
  completed: 'bg-sage-soft text-ink',
  cancelled: 'bg-coral-soft text-ink',
  expired: 'bg-coral-soft text-ink',
};

const LABELS: Record<HotelBookingStatus, string> = {
  held: 'Pending payment',
  confirmed: 'Confirmed',
  completed: 'Completed',
  cancelled: 'Cancelled',
  expired: 'Expired',
};

// GEN-11 statuses shown with consistent colors
export default function StatusPill({ status }: { status: HotelBookingStatus }) {
  return <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${STYLES[status]}`}>{LABELS[status]}</span>;
}
