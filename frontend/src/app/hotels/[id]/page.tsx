import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import HotelGallery from '@/components/hotels/HotelGallery';
import RoomPicker, { type AvailableRoom } from '@/components/hotels/RoomPicker';
import StayDatesForm from '@/components/hotels/StayDatesForm';
import { Pagination } from '@/components/ui';
import { formatDate } from '@/lib/format';
import { getCurrentUser, serverFetch } from '@/lib/server-api';

// Dynamic SSR: free rooms depend on the dates in the URL and on live bookings
export const dynamic = 'force-dynamic';

// GET /api/hotels/:id (HotelsService.findPublic)
type Hotel = {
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
  policies: { cancellation: { tiers: { daysBeforeCheckIn: number; refundPercent: number }[] }; otherRules: string };
  averageRating: number | null;
  reviewCount: number;
};

// GET /api/hotels/:id/rooms/available (HTL-15)
type AvailableRooms = { nights: number; currency: string; rooms: AvailableRoom[] };

// GET /api/hotels/:id/reviews (HTL-24)
type Reviews = {
  averageRating: number | null;
  reviewCount: number;
  items: { id: string; rating: number; comment: string; createdAt: string; author: string }[];
  page: number;
  totalPages: number;
};

type PageProps = {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

function statusOf(err: unknown): number | undefined {
  return (err as { status?: number } | null)?.status;
}

function errorText(err: unknown): string {
  const message = (err as { message?: unknown } | null)?.message;
  if (Array.isArray(message)) return message.join(', ');
  if (typeof message === 'string' && message) return message;
  return 'Something went wrong. Please try again.';
}

async function loadHotel(id: string): Promise<Hotel> {
  try {
    return await serverFetch<Hotel>(`/hotels/${id}`);
  } catch (err) {
    if (statusOf(err) === 404 || statusOf(err) === 400) notFound();
    throw err;
  }
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { id } = await params;
  try {
    const hotel = await serverFetch<Hotel>(`/hotels/${id}`, { auth: false });
    return {
      title: `${hotel.name} | Hotels`,
      description: hotel.description || `${hotel.name} in ${hotel.cityId}`,
    };
  } catch {
    return { title: 'Hotel | Travel Platform' };
  }
}

export default async function HotelDetailsPage({ params, searchParams }: PageProps) {
  const { id } = await params;
  const query = await searchParams;
  const checkIn = first(query.checkIn);
  const checkOut = first(query.checkOut);
  const guests = first(query.guests) ?? '2';
  const reviewsPage = first(query.page) ?? '1';

  const [hotel, user] = await Promise.all([loadHotel(id), getCurrentUser()]);

  // Free rooms only when dates are given (HTL-02, HTL-15)
  let available: AvailableRooms | null = null;
  let availableError = '';
  if (checkIn && checkOut) {
    try {
      available = await serverFetch<AvailableRooms>(`/hotels/${id}/rooms/available`, {
        auth: false,
        query: { checkIn, checkOut },
      });
    } catch (err) {
      availableError = errorText(err);
    }
  }

  // Reviews, newest first, paginated (HTL-24)
  let reviews: Reviews | null = null;
  try {
    reviews = await serverFetch<Reviews>(`/hotels/${id}/reviews`, { auth: false, query: { page: reviewsPage } });
  } catch {
    reviews = null;
  }

  const tiers = [...hotel.policies.cancellation.tiers].sort((a, b) => b.daysBeforeCheckIn - a.daysBeforeCheckIn);

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-8">
      <Link href="/hotels" className="text-sm text-muted hover:text-coral">
        Back to search
      </Link>

      {!hotel.isActive && (
        <div role="status" className="mt-4 rounded-lg border border-coral bg-coral-soft p-3 text-sm text-ink">
          This hotel is deactivated and hidden from guests.
        </div>
      )}

      <header className="mt-3">
        <h1 className="font-serif text-3xl text-ink">{hotel.name}</h1>
        <p className="mt-1 text-coral" aria-label={`${hotel.stars} star hotel`}>
          {'\u2605'.repeat(hotel.stars)}
        </p>
        <p className="text-sm text-muted">
          {hotel.address} - {hotel.cityId} ({hotel.countryCode})
        </p>
        <p className="mt-1 text-sm text-body">
          {hotel.averageRating === null
            ? 'No ratings yet'
            : `${hotel.averageRating.toFixed(1)} / 5 from ${hotel.reviewCount} rating${hotel.reviewCount === 1 ? '' : 's'}`}
        </p>
      </header>

      <div className="mt-6">
        <HotelGallery images={hotel.images} name={hotel.name} />
      </div>

      <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_380px]">
        <div className="space-y-6">
          {hotel.description && (
            <section>
              <h2 className="font-serif text-xl text-ink">About</h2>
              <p className="mt-2 whitespace-pre-line text-body">{hotel.description}</p>
            </section>
          )}

          {hotel.amenities.length > 0 && (
            <section>
              <h2 className="font-serif text-xl text-ink">Amenities</h2>
              <ul className="mt-2 flex flex-wrap gap-2">
                {hotel.amenities.map((a) => (
                  <li key={a} className="rounded-full bg-sage-soft px-3 py-1 text-sm text-ink">
                    {a}
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section className="rounded-2xl border border-line bg-white p-4">
            <h2 className="font-serif text-xl text-ink">Policies</h2>
            <p className="mt-2 text-sm text-body">
              Check-in from <span className="font-medium text-ink">{hotel.checkInTime}</span>, check-out until{' '}
              <span className="font-medium text-ink">{hotel.checkOutTime}</span>
            </p>
            <h3 className="mt-3 text-sm font-medium text-ink">Cancellation</h3>
            {tiers.length === 0 ? (
              <p className="text-sm text-body">No refund on cancellation.</p>
            ) : (
              <ul className="mt-1 list-disc pl-5 text-sm text-body">
                {tiers.map((t) => (
                  <li key={t.daysBeforeCheckIn}>
                    Cancel {t.daysBeforeCheckIn}+ days before check-in: {t.refundPercent}% refund
                  </li>
                ))}
                <li>Later than that: no refund</li>
              </ul>
            )}
            {hotel.policies.otherRules && <p className="mt-2 text-sm text-body">{hotel.policies.otherRules}</p>}
          </section>

          <section>
            <h2 className="font-serif text-xl text-ink">Reviews</h2>
            {!reviews || reviews.items.length === 0 ? (
              <p className="mt-2 text-body">No reviews yet.</p>
            ) : (
              <>
                <ul className="mt-3 space-y-3">
                  {reviews.items.map((r) => (
                    <li key={r.id} className="rounded-2xl border border-line bg-white p-4">
                      <div className="flex items-center justify-between">
                        <p className="font-medium text-ink">{r.author}</p>
                        <p className="text-sm text-coral" aria-label={`${r.rating} out of 5`}>
                          {'\u2605'.repeat(r.rating)}
                        </p>
                      </div>
                      <p className="text-xs text-muted">{formatDate(r.createdAt)}</p>
                      {r.comment && <p className="mt-2 text-body">{r.comment}</p>}
                    </li>
                  ))}
                </ul>
                {reviews.totalPages > 1 && (
                  <div className="mt-4">
                    <Pagination page={reviews.page} totalPages={reviews.totalPages} />
                  </div>
                )}
              </>
            )}
          </section>
        </div>

        <aside className="space-y-4">
          <div className="rounded-2xl border border-line bg-white p-4">
            <h2 className="mb-3 font-serif text-xl text-ink">Availability</h2>
            <StayDatesForm hotelId={id} defaults={{ checkIn, checkOut, guests, rooms: first(query.rooms) }} />
          </div>

          {availableError && (
            <div role="alert" className="rounded-lg border border-coral bg-coral-soft p-3 text-sm text-ink">
              {availableError}
            </div>
          )}

          {available && checkIn && checkOut && (
            <RoomPicker
              hotelId={id}
              rooms={available.rooms}
              nights={available.nights}
              currency={available.currency}
              checkIn={checkIn}
              checkOut={checkOut}
              guests={Number(guests)}
              isLoggedIn={!!user}
              canBook={user?.role === 'user'}
            />
          )}
        </aside>
      </div>
    </div>
  );
}
