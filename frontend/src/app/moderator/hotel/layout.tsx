import Link from 'next/link';
import { requireRole } from '@/lib/server-api';

const LINKS = [
  { href: '/moderator/hotel', label: 'Profile' },
  { href: '/moderator/hotel/policies', label: 'Policies' },
  { href: '/moderator/hotel/rooms', label: 'Rooms' },
  { href: '/moderator/hotel/availability', label: 'Availability' },
  { href: '/moderator/hotel/reservations', label: 'Reservations' },
];

// Every /moderator/hotel/... page: hotel moderators only (others are redirected).
// The backend still checks the role AND that this is their own hotel.
export default async function HotelModeratorLayout({ children }: { children: React.ReactNode }) {
  await requireRole('hotel_moderator');
  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-8">
      <h1 className="font-serif text-3xl text-ink">Hotel dashboard</h1>
      <nav className="mt-4 flex flex-wrap gap-2" aria-label="Hotel dashboard">
        {LINKS.map((l) => (
          <Link key={l.href} href={l.href} className="rounded-full bg-sand px-4 py-1.5 text-sm text-ink hover:bg-coral-soft">
            {l.label}
          </Link>
        ))}
      </nav>
      <div className="mt-6">{children}</div>
    </div>
  );
}
