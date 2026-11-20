import { Types } from 'mongoose';

export type BookingType = 'flight' | 'hotel';
export const BOOKING_TYPES: BookingType[] = ['flight', 'hotel'];

// Part 0 cross-team contract: FlightBookingsService and HotelBookingsService implement this
export interface BookingProvider {
  // PAY-02: provider policies shown before payment
  getPolicies(bookingId: string, userId: Types.ObjectId | string): Promise<unknown>;
  // PAY-02: store policyAcceptedAt = now
  acceptPolicies(bookingId: string, userId: Types.ObjectId | string): Promise<unknown>;
  // Server-side amount; throws if policies not accepted or the hold expired
  getPayableAmount(
    bookingId: string,
    userId: Types.ObjectId | string,
  ): Promise<{ amount: number; currency: string }>;
  // Called only after a VERIFIED successful payment; returns null if the booking is no longer held
  confirm(bookingId: string, paymentId: string): Promise<unknown | null>;
  // Payment failed for good / hold expired -> 'expired' + inventory returned
  release(bookingId: string): Promise<unknown>;
}
