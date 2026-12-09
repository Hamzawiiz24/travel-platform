import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import BookingGuestsForm from '@/components/hotels/BookingGuestsForm';
import type { AvailableRoom } from '@/components/hotels/RoomPicker';
import { errorText, statusOf } from '@/components/hotels/api-errors';
import { requireRole, serverFetch } from '@/lib/server-api';

// Dynamic SSR (private, live availability) + a Client form for the guests
export const dynamic = 'force-dynamic';

export const metadata: Metadata = { title: 'Book rooms | Hotels' };

type PageProps = {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export default async function BookRoomsPage({ params, searchParams }: PageProps) {
  await requireRole('user'); // only registered travelers book (the backend checks again)
  const { id } = await params;
  const query = await searchParams;
  const checkIn = first(query.checkIn);
  const checkOut = first(query.checkOut);
  const guests = Number(first(query.guests) ?? '1');
  const roomIds = (first(query.roomIds) ?? '').split(',').filter(Boolean);

  if (!checkIn || !checkOut || roomIds.length === 0) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <p className="text-body">Choose your dates and rooms on the hotel page first.</p>
        <Link href={`/hotels/${id}`} className="mt-4 inline-block text-coral underline">
          Back to the hotel
        </Link>
      </div>
    );
  }

  let hotelName = 'Hotel';
  let available: { nights: number; currency: string; rooms: AvailableRoom[] } | null = null;
  let error = '';
  try {
    const [hotel, free] = await Promise.all([
      serverFetch<{ name: string }>(`/hotels/${id}`),
      serverFetch<{ nights: number; currency: string; rooms: AvailableRoom[] }>(`/hotels/${id}/rooms/available`, {
        auth: false,
        query: { checkIn, checkOut },
      }),
    ]);
    hotelName = hotel.name;
    available = free;
  } catch (err) {
    if (statusOf(err) === 404) notFound();
    error = errorText(err);
  }

  // Keep only the rooms the user picked that are STILL free
  const selected = available ? available.rooms.filter((r) => roomIds.includes(r.roomId)) : [];
  const missing = roomIds.length - selected.length;

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-8">
      <Link href={`/hotels/${id}?checkIn=${checkIn}&checkOut=${checkOut}&guests=${guests}`} className="text-sm text-muted hover:text-coral">
        Back to rooms
      </Link>
      <h1 className="mt-2 font-serif text-3xl text-ink">Who is staying?</h1>
      <p className="mt-1 text-body">
        {hotelName} - {checkIn} to {checkOut}
      </p>

      {error && (
        <div role="alert" className="mt-6 rounded-lg border border-coral bg-coral-soft p-4 text-ink">
          {error}
        </div>
      )}

      {available && missing > 0 && (
        <div role="alert" className="mt-6 rounded-lg border border-coral bg-coral-soft p-4 text-ink">
          {missing} of the rooms you picked {missing === 1 ? 'is' : 'are'} no longer free. Please choose again.
        </div>
      )}

      {available && selected.length > 0 && missing === 0 && (
        <div className="mt-6">
          <BookingGuestsForm
            hotelId={id}
            checkIn={checkIn}
            checkOut={checkOut}
            nights={available.nights}
            currency={available.currency}
            rooms={selected}
            guests={guests}
          />
        </div>
      )}
    </div>
  );
}
