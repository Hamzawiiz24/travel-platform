// GET /api/hotels/:id as the moderator sees it (HotelsService.findPublic)
export type HotelProfile = {
  _id: string;
  name: string;
  description: string;
  cityId: string;
  countryCode: string;
  address: string;
  stars: number;
  amenities: string[];
  images: { id: string; url: string }[];
  isActive: boolean;
  checkInTime: string;
  checkOutTime: string;
  policies: {
    cancellation: { tiers: { daysBeforeCheckIn: number; refundPercent: number }[] };
    otherRules: string;
  };
  averageRating: number | null;
  reviewCount: number;
};

// GEN-02: show each backend validation message next to the field it mentions
export function fieldErrorsFrom(err: unknown, fields: string[]): { byField: Record<string, string>; other: string[] } {
  const e = err as { messages?: unknown; message?: unknown } | null;
  const raw = e?.messages ?? e?.message;
  const list = Array.isArray(raw) ? raw.map(String) : typeof raw === 'string' ? [raw] : ['Something went wrong'];
  const byField: Record<string, string> = {};
  const other: string[] = [];
  for (const message of list) {
    const field = fields.find((f) => message.includes(f));
    if (field && !byField[field]) byField[field] = message;
    else other.push(message);
  }
  return { byField, other };
}

// GET /api/hotels/:id/rooms (moderator's list, HTL-03). Dates come as ISO strings.
export type ModeratorRoom = {
  _id: string;
  name: string;
  type: string;
  beds: number;
  maxOccupancy: number;
  pricePerNight: number;
  currency: string;
  amenities: string[];
  isActive: boolean;
  availability: { from: string; to: string }[];
};
