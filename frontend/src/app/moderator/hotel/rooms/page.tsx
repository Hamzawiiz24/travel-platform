import type { Metadata } from 'next';
import AddRoomForm from '@/components/hotels/AddRoomForm';
import RoomRowActions from '@/components/hotels/RoomRowActions';
import { getMyHotelId } from '@/components/hotels/moderator-server';
import type { ModeratorRoom } from '@/components/hotels/moderator-types';
import { formatMoney } from '@/lib/format';
import { serverFetch } from '@/lib/server-api';

// Dynamic SSR (private dashboard) + Client forms
export const dynamic = 'force-dynamic';

export const metadata: Metadata = { title: 'Rooms | Dashboard' };

export default async function HotelRoomsPage() {
  const hotelId = await getMyHotelId();
  const rooms = await serverFetch<ModeratorRoom[]>(`/hotels/${hotelId}/rooms`);

  return (
    <div className="space-y-6">
      <AddRoomForm hotelId={hotelId} />

      <section>
        <h2 className="font-serif text-xl text-ink">Rooms ({rooms.length})</h2>
        {rooms.length === 0 ? (
          <div className="mt-3 rounded-2xl border border-line bg-white p-8 text-center text-body">
            No rooms yet. Add your first room above.
          </div>
        ) : (
          <ul className="mt-3 space-y-3">
            {rooms.map((room) => (
              <li key={room._id} className="rounded-2xl border border-line bg-white p-4">
                <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                  <div>
                    <p className="font-medium text-ink">
                      Room {room.name} - {room.type}{' '}
                      <span
                        className={`ml-1 rounded-full px-2 py-0.5 text-xs ${room.isActive ? 'bg-sage-soft' : 'bg-coral-soft'}`}
                      >
                        {room.isActive ? 'Active' : 'Inactive'}
                      </span>
                    </p>
                    <p className="text-sm text-body">
                      {room.beds} bed{room.beds === 1 ? '' : 's'}, up to {room.maxOccupancy} guests -{' '}
                      {formatMoney(room.pricePerNight, room.currency)} / night
                    </p>
                    <p className="text-xs text-muted">
                      {room.availability.length === 0
                        ? 'No bookable dates yet'
                        : `${room.availability.length} bookable range${room.availability.length === 1 ? '' : 's'}`}
                    </p>
                  </div>
                  <RoomRowActions hotelId={hotelId} roomId={room._id} roomName={room.name} isActive={room.isActive} />
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
