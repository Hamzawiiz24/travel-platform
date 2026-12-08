import type { Metadata } from 'next';
import HotelPhotosEditor from '@/components/hotels/HotelPhotosEditor';
import HotelProfileEditor from '@/components/hotels/HotelProfileEditor';
import { getMyHotelId } from '@/components/hotels/moderator-server';
import type { HotelProfile } from '@/components/hotels/moderator-types';
import { serverFetch } from '@/lib/server-api';

// Dynamic SSR (private dashboard) + Client editors
export const dynamic = 'force-dynamic';

export const metadata: Metadata = { title: 'Hotel profile | Dashboard' };

export default async function HotelProfilePage() {
  const hotelId = await getMyHotelId();
  const hotel = await serverFetch<HotelProfile>(`/hotels/${hotelId}`);
  return (
    <div className="space-y-6">
      {!hotel.isActive && (
        <div role="status" className="rounded-lg border border-coral bg-coral-soft p-3 text-sm text-ink">
          Your hotel is deactivated by an administrator and hidden from search.
        </div>
      )}
      <HotelProfileEditor hotel={hotel} />
      <HotelPhotosEditor hotelId={hotel._id} images={hotel.images} />
    </div>
  );
}
