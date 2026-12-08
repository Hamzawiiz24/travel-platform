// Shared types used by all pages. Keep them in sync with the backend responses.

export type Role = 'user' | 'admin' | 'airline_moderator' | 'hotel_moderator';
export type AccountStatus = 'active' | 'suspended' | 'deactivated';

// GEN-11 booking lifecycle
export type BookingStatus = 'pending_payment' | 'confirmed' | 'completed' | 'cancelled' | 'expired';

export interface User {
  _id: string;
  email: string;
  name: string;
  phone?: string;
  role: Role;
  status: AccountStatus;
  assignedProvider?: { type: 'airline' | 'hotel'; id: string } | null;
  preferences?: { currency?: string; language?: string };
  mustChangePassword?: boolean;
  createdAt?: string;
}

// Same shape as the backend paginate() helper (GEN-05)
export interface Paginated<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

// Error thrown by apiFetch / serverFetch. message can be one string or a list (validation errors).
export class ApiError extends Error {
  status: number;
  messages: string[];

  constructor(status: number, message: string | string[]) {
    const messages = Array.isArray(message) ? message : [message];
    super(messages.join(', '));
    this.status = status;
    this.messages = messages;
  }

  // GEN-02: find the backend message that belongs to one form field, e.g. fieldError('email')
  fieldError(field: string): string | undefined {
    return this.messages.find((m) => m.toLowerCase().startsWith(field.toLowerCase()));
  }
}

// GEN-01: one in-app notification (GET /api/notifications)
export interface AppNotification {
  _id: string;
  type: string;
  message: string;
  link?: string;
  read: boolean;
  createdAt: string;
}
