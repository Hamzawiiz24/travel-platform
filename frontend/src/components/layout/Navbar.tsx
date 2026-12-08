'use client';

import { ChevronDown, Compass, LogOut, Menu, User as UserIcon, X } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
import { useAuth } from '@/components/auth/AuthProvider';
import { ButtonLink } from '@/components/ui';
import { cn } from '@/lib/cn';
import { initials } from '@/lib/format';
import { publicLinks, roleLinks } from '@/lib/nav';
import type { Role } from '@/lib/types';
import { NotificationsBell } from './NotificationsBell';

const roleLabel: Record<Role, string> = {
  user: 'Traveler',
  admin: 'Administrator',
  airline_moderator: 'Airline Moderator',
  hotel_moderator: 'Hotel Moderator',
};

export function Navbar() {
  const pathname = usePathname();
  const { user, loading, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  const isActive = (href: string) => pathname === href || pathname.startsWith(`${href}/`);
  const extraLinks = user ? roleLinks[user.role] : [];

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-cream/90 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 md:px-6">
        {/* Logo */}
        <Link href="/" className="flex items-center gap-2" onClick={() => setMobileOpen(false)}>
          <Compass className="h-7 w-7 text-coral" />
          <span className="text-xl font-extrabold tracking-wide text-ink">VOYAGE</span>
        </Link>

        {/* Center links (desktop) */}
        <nav className="hidden items-center gap-1 md:flex">
          {publicLinks.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className={cn(
                'rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                isActive(link.href) ? 'bg-sand/70 text-ink' : 'text-body hover:text-ink',
              )}
            >
              {link.label}
            </Link>
          ))}
        </nav>

        {/* Right side (desktop) */}
        <div className="hidden items-center gap-2 md:flex">
          {loading ? (
            <div className="h-9 w-32 animate-pulse rounded-xl bg-line/70" />
          ) : user ? (
            <>
              {user.role !== 'user' && extraLinks[0] && (
                <Link href={extraLinks[0].href} className="px-2 text-sm font-semibold text-ink hover:text-coral">
                  {extraLinks[0].label}
                </Link>
              )}
              <NotificationsBell />
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setMenuOpen((open) => !open)}
                  className="flex items-center gap-2 rounded-full py-1 pl-1 pr-2 transition-colors hover:bg-sand/60"
                >
                  <span className="flex h-9 w-9 items-center justify-center rounded-full bg-ink text-sm font-bold text-white">
                    {initials(user.name)}
                  </span>
                  <span className="text-left leading-tight">
                    <span className="block text-sm font-semibold text-ink">{user.name}</span>
                    <span className="block text-xs text-muted">{roleLabel[user.role]}</span>
                  </span>
                  <ChevronDown className="h-4 w-4 text-muted" />
                </button>

                {menuOpen && (
                  <>
                    <div className="fixed inset-0 z-10" onClick={() => setMenuOpen(false)} aria-hidden="true" />
                    <div className="absolute right-0 z-20 mt-2 w-56 overflow-hidden rounded-xl border border-line bg-white py-1 shadow-lg">
                      {extraLinks.map((link) => (
                        <Link
                          key={link.href}
                          href={link.href}
                          onClick={() => setMenuOpen(false)}
                          className="block px-4 py-2 text-sm text-body hover:bg-cream hover:text-ink"
                        >
                          {link.label}
                        </Link>
                      ))}
                      <Link
                        href="/account"
                        onClick={() => setMenuOpen(false)}
                        className="flex items-center gap-2 px-4 py-2 text-sm text-body hover:bg-cream hover:text-ink"
                      >
                        <UserIcon className="h-4 w-4" /> My account
                      </Link>
                      <button
                        type="button"
                        onClick={() => {
                          setMenuOpen(false);
                          void logout();
                        }}
                        className="flex w-full items-center gap-2 px-4 py-2 text-left text-sm text-danger hover:bg-cream"
                      >
                        <LogOut className="h-4 w-4" /> Log out
                      </button>
                    </div>
                  </>
                )}
              </div>
            </>
          ) : (
            <>
              <ButtonLink href="/login" variant="secondary" size="sm">
                Sign In
              </ButtonLink>
              <ButtonLink href="/register" size="sm">
                Get Started
              </ButtonLink>
            </>
          )}
        </div>

        {/* Mobile buttons */}
        <div className="flex items-center gap-1 md:hidden">
          {user && <NotificationsBell />}
          <button
            type="button"
            onClick={() => setMobileOpen((open) => !open)}
            className="rounded-lg p-2 text-ink hover:bg-sand/60"
            aria-label="Menu"
          >
            {mobileOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
          </button>
        </div>
      </div>

      {/* Mobile menu */}
      {mobileOpen && (
        <div className="border-t border-line bg-cream px-4 pb-4 md:hidden">
          <nav className="flex flex-col py-2">
            {[...publicLinks, ...extraLinks].map((link) => (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setMobileOpen(false)}
                className="rounded-lg px-3 py-2.5 text-sm font-medium text-body hover:bg-sand/60 hover:text-ink"
              >
                {link.label}
              </Link>
            ))}
            {user && (
              <Link
                href="/account"
                onClick={() => setMobileOpen(false)}
                className="rounded-lg px-3 py-2.5 text-sm font-medium text-body hover:bg-sand/60"
              >
                My account
              </Link>
            )}
          </nav>
          {user ? (
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                void logout();
              }}
              className="w-full rounded-xl border border-line bg-white py-2.5 text-sm font-semibold text-danger"
            >
              Log out
            </button>
          ) : (
            <div className="grid grid-cols-2 gap-2">
              <ButtonLink href="/login" variant="secondary" size="sm">
                Sign In
              </ButtonLink>
              <ButtonLink href="/register" size="sm">
                Get Started
              </ButtonLink>
            </div>
          )}
        </div>
      )}
    </header>
  );
}
