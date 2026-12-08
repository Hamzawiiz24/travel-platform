import Link from 'next/link';
import { formatMoney } from '@/lib/format';

// One item of GET /api/hotels/search (fields from HotelsService.search on the backend)
export type HotelResult = {
  id: string;
  name: string;
  cityId: string;
  countryCode: string;
  address: string;
  stars: number;
  amenities: string[];
  image: string | null;
  averageRating: number | null;
  reviewCount: number;
  freeRooms: number;
  nights: number;
  lowestPricePerNight: number;
  lowestTotalForStay: number;
  currency: string;
};

type Props = {
  hotel: HotelResult;
  stayQuery: string; // "checkIn=...&checkOut=...&guests=...&rooms=..." passed on to the details page
};

// Server-friendly component (no state): one search result card (HTL-11, HTL-12)
export default function HotelResultCard({ hotel, stayQuery }: Props) {
  const href = `/hotels/${hotel.id}?${stayQuery}`;
  return (
    <article className="flex flex-col overflow-hidden rounded-2xl border border-line bg-white sm:flex-row">
      <div className="h-44 w-full shrink-0 bg-sand sm:h-auto sm:w-56">
        {hotel.image ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={hotel.image} alt={hotel.name} className="h-full w-full object-cover" />
        ) : (
          <div className="flex h-full items-center justify-center text-sm text-muted">No photo yet</div>
        )}
      </div>

      <div className="flex flex-1 flex-col gap-2 p-4">
        <h2 className="font-serif text-xl text-ink">
          <Link href={href} className="hover:text-coral">
            {hotel.name}
          </Link>
        </h2>
        <p className="text-sm text-coral" aria-label={`${hotel.stars} star hotel`}>
          {'\u2605'.repeat(hotel.stars)}
        </p>
        <p className="text-sm text-muted">
          {hotel.address} - {hotel.cityId} ({hotel.countryCode})
        </p>
        <p className="text-sm text-body">
          {hotel.averageRating === null
            ? 'No ratings yet'
            : `${hotel.averageRating.toFixed(1)} / 5 (${hotel.reviewCount} rating${hotel.reviewCount === 1 ? '' : 's'})`}
        </p>
        {hotel.amenities.length > 0 && (
          <ul className="flex flex-wrap gap-2">
            {hotel.amenities.slice(0, 4).map((a) => (
              <li key={a} className="rounded-full bg-sage-soft px-2 py-0.5 text-xs text-ink">
                {a}
              </li>
            ))}
          </ul>
        )}
        <p className="text-xs text-muted">
          {hotel.freeRooms} room{hotel.freeRooms === 1 ? '' : 's'} free for your dates
        </p>
      </div>

      <div className="flex flex-col justify-between gap-3 border-t border-line p-4 sm:w-52 sm:border-l sm:border-t-0 sm:text-right">
        <div>
          <p className="text-xs text-muted">from</p>
          <p className="text-2xl font-semibold text-ink">{formatMoney(hotel.lowestPricePerNight, hotel.currency)}</p>
          <p className="text-xs text-muted">per night</p>
          <p className="mt-1 text-sm text-body">
            {formatMoney(hotel.lowestTotalForStay, hotel.currency)} for {hotel.nights} night
            {hotel.nights === 1 ? '' : 's'}
          </p>
        </div>
        <Link
          href={href}
          className="rounded-lg bg-coral px-4 py-2 text-center text-sm font-medium text-white hover:opacity-90"
        >
          See rooms
        </Link>
      </div>
    </article>
  );
}
