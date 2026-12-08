// Shared types + styles for the airline moderator dashboard (Part 2, section 3)

export interface CancellationTier {
  daysBeforeDeparture: number;
  refundPercent: number;
}

export interface Airline {
  _id: string;
  name: string;
  code: string;
  logo?: string | null;
  isActive: boolean;
  baggagePolicy?: { extraBagPrice: number; maxExtraBagsPerPassenger: number } | null;
  cancellationPolicy?: { tiers: CancellationTier[] } | null;
}

export const card = 'space-y-4 rounded-2xl border border-line bg-white p-5';
export const inputClass =
  'w-full rounded-xl border border-line bg-white px-3 py-2 text-ink outline-none focus:border-coral disabled:opacity-50';
export const labelClass = 'flex flex-col gap-1 text-xs font-medium text-muted';
export const primaryButton =
  'rounded-full bg-coral px-5 py-2.5 font-medium text-white transition hover:opacity-90 disabled:opacity-50';
export const secondaryButton =
  'rounded-full border border-line px-4 py-2 text-sm text-ink transition hover:bg-sand disabled:opacity-50';

export function errorText(e: unknown): string {
  return e instanceof Error && e.message ? e.message : 'Something went wrong. Please try again.';
}
