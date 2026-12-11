import type { AccountStatus, BookingStatus, Role } from './types';

// Shapes returned by the admin endpoints (/api/admin/...)

export interface AdminAccount {
  _id: string;
  email: string;
  name: string;
  phone?: string;
  role: Role;
  status: AccountStatus;
  mustChangePassword?: boolean;
  assignedProvider?: { type: 'airline' | 'hotel'; id: string } | null;
  createdAt: string;
}

// An airline or hotel in admin lists (GET /api/airlines, GET /api/hotels)
export interface ProviderSummary {
  _id: string;
  name: string;
  code?: string;
  cityId?: string;
  stars?: number;
  isActive?: boolean;
}

export interface CityOption {
  cityId: string;
  name: string;
  countryCode: string;
}

// ACC-17: flight and hotel bookings in one list
export interface AdminBooking {
  _id: string;
  bookingType: 'flight' | 'hotel';
  reference?: string;
  status: BookingStatus;
  totalPrice?: number;
  currency?: string;
  seats?: number;
  guests?: number;
  checkIn?: string;
  checkOut?: string;
  user?: { _id: string; name: string; email: string } | null;
  createdAt: string;
}

export type ReportTargetType = 'post' | 'comment' | 'itinerary' | 'review';
export type ReportStatus = 'open' | 'dismissed' | 'hidden' | 'deleted';

// GEN-09 / GEN-10
export interface AdminReport {
  _id: string;
  targetType: ReportTargetType;
  targetId: string;
  reason: string;
  status: ReportStatus;
  reporter?: { _id: string; name: string } | null;
  handledBy?: { _id: string; name: string } | null;
  handledAt?: string | null;
  createdAt: string;
  target: { preview: string; publiclyVisible: boolean } | null;
}

// GEN-07
export interface AuditLogEntry {
  _id: string;
  actor?: { _id: string; name: string; email: string; role: Role } | null;
  action: string;
  targetType: string;
  targetId?: string;
  details?: Record<string, unknown>;
  createdAt: string;
}

/** Last 6 characters of a Mongo id, e.g. for bookings without a reference */
export function shortId(id: string | null | undefined): string {
  return id ? id.slice(-6).toUpperCase() : '-';
}

/** Accepts a paginated response { items } or a plain array */
export function listItems<T>(data: { items: T[] } | T[] | null | undefined): T[] {
  if (!data) return [];
  return Array.isArray(data) ? data : data.items;
}

/** ACC-07a / ACC-13: random temporary password that passes the backend rule (letters + digits) */
export function generateTempPassword(length = 12): string {
  const letters = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz';
  const digits = '23456789';
  const all = letters + digits;
  const values = new Uint32Array(length);
  crypto.getRandomValues(values);
  const chars = Array.from(values, (v) => all[v % all.length]);
  chars[0] = letters[values[0] % letters.length];
  chars[1] = digits[values[1] % digits.length];
  return chars.join('');
}
