import type { FlightPoint } from './flight-utils';

// Matches FlightBookingsService.toSummary() in the backend (FLT-21)

export type PassengerType = 'adult' | 'child' | 'infant';
export type FlightBookingStatus = 'held' | 'confirmed' | 'expired' | 'cancelled';

export interface BookingPassenger {
  firstName: string;
  lastName: string;
  type: PassengerType;
  dateOfBirth: string;
  documentNumber: string;
  extraBags: number;
}

export interface SegmentSummary {
  flightId: string;
  flightNumber: string;
  airline: { name: string; code: string };
  departure: FlightPoint;
  arrival: FlightPoint;
  durationMinutes: number;
  cabinClass: string;
  pricePerSeat: number;
  freeBaggage: { bags: number; maxKgPerBag: number };
}

export interface FlightBookingSummary {
  id: string;
  reference: string | null;
  status: FlightBookingStatus;
  holdExpiresAt: string | null;
  segments: SegmentSummary[];
  adults: number;
  children: number;
  infants: number;
  passengers: BookingPassenger[];
  baggageFee: number;
  totalPrice: number;
  currency: string;
  policyAcceptedAt: string | null;
  refundAmount: number;
}

// Same rules as the backend (FLT-12 b): full years on the departure date
export function ageOn(dateOfBirth: string, atUtc: string): number {
  const dob = new Date(`${dateOfBirth}T00:00:00Z`);
  const at = new Date(atUtc);
  let age = at.getUTCFullYear() - dob.getUTCFullYear();
  const beforeBirthday =
    at.getUTCMonth() < dob.getUTCMonth() ||
    (at.getUTCMonth() === dob.getUTCMonth() && at.getUTCDate() < dob.getUTCDate());
  if (beforeBirthday) age--;
  return age;
}

// adult 12+, child 2-11, infant under 2
export function typeForAge(age: number): PassengerType {
  if (age >= 12) return 'adult';
  if (age >= 2) return 'child';
  return 'infant';
}

export const PASSENGER_LABEL: Record<PassengerType, string> = {
  adult: 'Adult (12+)',
  child: 'Child (2-11)',
  infant: 'Infant (under 2)',
};