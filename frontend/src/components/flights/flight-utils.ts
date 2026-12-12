import { formatMoney } from '@/lib/format';
// Types matching the backend FlightsService.toView() / search() responses, plus small formatters.

export interface FlightPoint {
  airport: string; // IATA code
  name: string;
  timezone: string;
  timeUtc: string;
  timeLocal: string;
}

export interface CabinOption {
  id: string;
  class: string;
  price: number;
  seatsRemaining: number;
  freeBags: number;
  maxBagWeightKg: number;
  totalPrice?: number; // only in search results: price for all passengers
}

export interface FlightView {
  id: string;
  flightNumber: string;
  status: string;
  airline: { id: string; name: string; code: string; logo?: string | null };
  departure: FlightPoint;
  arrival: FlightPoint;
  durationMinutes: number;
  cabins: CabinOption[];
  lowestPrice?: number;
  baggagePolicy?: { extraBagPrice?: number; maxExtraBagsPerPassenger?: number } | null;
  cancellationPolicy?: { tiers?: { daysBeforeDeparture: number; refundPercent: number }[] } | null;
}

export interface FlightPage {
  items?: FlightView[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  message?: string;
}

export type RoundTripResult = { outbound: FlightPage; return: FlightPage };
export type FlightSearchResult = FlightPage | RoundTripResult;

export function isRoundTrip(r: FlightSearchResult): r is RoundTripResult {
  return 'outbound' in r;
}

// Times are shown in the airport's own time zone (GEN-06)
export function timeIn(utc: string, timeZone: string): string {
  return new Date(utc).toLocaleTimeString('en-GB', { timeZone, hour: '2-digit', minute: '2-digit' });
}

export function dateIn(utc: string, timeZone: string): string {
  return new Date(utc).toLocaleDateString('en-GB', { timeZone, weekday: 'short', day: 'numeric', month: 'short' });
}

export function durationLabel(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${h}h ${m.toString().padStart(2, '0')}m`;
}

// Platform currency is EGP (the old name "usd" is kept so the pages do not change)
export function usd(amount: number): string {
  return formatMoney(amount, 'EGP');
}

const CABIN_LABELS: Record<string, string> = {
  economy: 'Economy',
  premium_economy: 'Premium economy',
  business: 'Business',
  first: 'First',
};

export function cabinLabel(cabinClass: string): string {
  return CABIN_LABELS[cabinClass] ?? cabinClass;
}