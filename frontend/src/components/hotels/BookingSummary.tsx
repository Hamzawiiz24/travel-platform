import { formatDate, formatMoney } from '@/lib/format';
import type { HotelBookingDetails } from './types';

// Summary of a reservation: hotel, dates, rooms with guests, total (HTL-16, HTL-17, HTL-20)
export default function BookingSummary({ booking }: { booking: HotelBookingDetails }) {
  return (
    <div className="rounded-2xl border border-line bg-white p-4">
      <h2 className="font-serif text-xl text-ink">{booking.hotel.name}</h2>
      {booking.hotel.address && <p className="text-sm text-muted">{booking.hotel.address}</p>}
      <p className="mt-2 text-sm text-body">
        {formatDate(booking.checkIn)} to {formatDate(booking.checkOut)} - {booking.nights} night
        {booking.nights === 1 ? '' : 's'}
      </p>
      <ul className="mt-3 divide-y divide-line">
        {booking.rooms.map((r) => (
          <li key={r.room} className="flex justify-between gap-3 py-2 text-sm">
            <span className="text-ink">
              Room {r.name} ({r.type}) - {r.adults} adult{r.adults === 1 ? '' : 's'}
              {r.childrenAges.length > 0 &&
                `, ${r.childrenAges.length} child${r.childrenAges.length === 1 ? '' : 'ren'} (age ${r.childrenAges.join(', ')})`}
            </span>
            <span className="shrink-0 text-body">{formatMoney(r.subtotal, booking.currency)}</span>
          </li>
        ))}
      </ul>
      <div className="mt-2 flex justify-between border-t border-line pt-2">
        <span className="font-medium text-ink">Total</span>
        <span className="font-semibold text-ink">{formatMoney(booking.totalPrice, booking.currency)}</span>
      </div>
    </div>
  );
}
