// Shapes returned by the hotel-bookings backend (HotelBookingsService.findOneDetails / view)

export type HotelBookingStatus = 'held' | 'confirmed' | 'expired' | 'cancelled' | 'completed';

export type BookedRoom = {
  room: string;
  name: string;
  type: string;
  adults: number;
  childrenAges: number[];
  pricePerNight: number;
  subtotal: number;
};

export type HotelBookingDetails = {
  id: string;
  reference: string | null;
  status: HotelBookingStatus;
  hotel: {
    _id: string;
    name: string;
    cityId?: string;
    countryCode?: string;
    address?: string;
    checkInTime?: string;
    checkOutTime?: string;
    images?: { id: string; url: string }[];
  };
  checkIn: string;
  checkOut: string;
  nights: number;
  rooms: BookedRoom[];
  adults: number;
  children: number;
  guests: number;
  totalPrice: number;
  currency: string;
  holdExpiresAt: string | null;
  policyAcceptedAt: string | null;
  cancelledAt: string | null;
  refundAmount: number;
  policySnapshot?: {
    cancellationTiers: { daysBeforeCheckIn: number; refundPercent: number }[];
    checkInTime: string;
    checkOutTime: string;
    otherRules: string;
  };
  payment?: { _id: string; amount: number; currency: string; status: string; createdAt: string } | null;
  refunds?: { _id: string; amount: number; currency: string; status: string; reason: string; createdAt: string }[];
  review?: { _id: string; rating: number; comment: string; createdAt: string; updatedAt: string } | null;
  canCancel?: boolean;
  canReview?: boolean;
};
