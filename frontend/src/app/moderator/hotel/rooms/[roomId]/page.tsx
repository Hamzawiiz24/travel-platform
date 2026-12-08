import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import RoomAvailabilityEditor from '@/components/hotels/RoomAvailabilityEditor';
import RoomEditor from '@/components/hotels/RoomEditor';
import { getMyHotelId } from '@/components/hotels/moderator-server';
import type { ModeratorRoom } from '@/components/hotels/moderator-types';
import { serverFetch } from '@/lib/server-api';

// Dynamic SSR (private dashboard) + Client editors
export const dynamic = 'force-dynamic';

export const metadata: Metadata = { title: 'Room | Dashboard' };

type PageProps = { params: Promise<{ roomId: string }> };

export default async function HotelRoomPage({ params }: PageProps) {
  const { roomId } = await params;
  const hotelId = await getMyHotelId();
  const rooms = await serverFetch<ModeratorRoom[]>(`/hotels/${hotelId}/rooms`);
  const room = rooms.find((r) => r._id === roomId);
  if (!room) notFound(); // only rooms of MY hotel are listed (ACC-11)

  return (
    <div className="space-y-6">
      <Link href="/moderator/hotel/rooms" className="text-sm text-muted hover:text-coral">
        Back to rooms
      </Link>
      <h2 className="font-serif text-2xl text-ink">
        Room {room.name} {!room.isActive && <span className="text-base text-coral">(inactive)</span>}
      </h2>
      <RoomEditor hotelId={hotelId} room={room} />
      <RoomAvailabilityEditor hotelId={hotelId} roomId={room._id} ranges={room.availability} />
    </div>
  );
}
