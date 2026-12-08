import type { Role } from './types';

export interface NavLink {
  href: string;
  label: string;
}

// Center links shown to everyone (guests included)
export const publicLinks: NavLink[] = [
  { href: '/flights', label: 'Flights' },
  { href: '/hotels', label: 'Hotels' },
  { href: '/itineraries/public', label: 'Itineraries' },
  { href: '/blog', label: 'Community Blog' },
];

// Extra links per role (user menu). Add your own links here - one line each.
export const roleLinks: Record<Role, NavLink[]> = {
  user: [
    { href: '/bookings/flights', label: 'My Flight Bookings' },
    { href: '/bookings/hotels', label: 'My Hotel Bookings' },
    { href: '/itineraries', label: 'My Itineraries' },
    { href: '/blog/mine', label: 'My Posts' },
  ],
  admin: [{ href: '/admin', label: 'Admin Dashboard' }],
  airline_moderator: [{ href: '/moderator/airline', label: 'Moderator Portal' }],
  hotel_moderator: [{ href: '/moderator/hotel', label: 'Moderator Portal' }],
};

// Where each role lands after login (ACC-04)
export const roleHome: Record<Role, string> = {
  user: '/',
  admin: '/admin',
  airline_moderator: '/moderator/airline',
  hotel_moderator: '/moderator/hotel',
};

// Routes that need a logged-in user (used by src/proxy.ts)
export const protectedPrefixes = [
  '/account',
  '/notifications',
  '/bookings',
  '/itineraries',
  '/blog/new',
  '/blog/mine',
  '/admin',
  '/moderator',
];

// Public exceptions inside a protected prefix
export const publicExceptions = ['/itineraries/public'];
