import type { Metadata } from 'next';
import HotelPoliciesEditor from '@/components/hotels/HotelPoliciesEditor';
import { getMyHotelId } from '@/components/hotels/moderator-server';
import type { HotelProfile } from '@/components/hotels/moderator-types';
import { serverFetch } from '@/lib/server-api';

// Dynamic SSR (private dashboard) + Client editor
export const dynamic = 'force-dynamic';

export const metadata: Metadata = { title: 'Hotel policies | Dashboard' };

export default async function HotelPoliciesPage() {
  const hotelId = await getMyHotelId();
  const hotel = await serverFetch<HotelProfile>(`/hotels/${hotelId}`);
  return (
    <HotelPoliciesEditor
      hotelId={hotel._id}
      tiers={hotel.policies.cancellation.tiers}
      otherRules={hotel.policies.otherRules}
    />
  );
}
