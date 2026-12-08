import { Compass } from 'lucide-react';
import Link from 'next/link';

export function Footer() {
  return (
    <footer className="mt-16 border-t border-line bg-white/60">
      <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 py-8 text-sm text-muted md:flex-row md:px-6">
        <div className="flex items-center gap-2">
          <Compass className="h-5 w-5 text-coral" />
          <span className="font-bold text-ink">VOYAGE</span>
          <span>- flights, hotels, itineraries and travel stories in one place</span>
        </div>
        <nav className="flex gap-4">
          <Link href="/flights" className="hover:text-ink">Flights</Link>
          <Link href="/hotels" className="hover:text-ink">Hotels</Link>
          <Link href="/itineraries/public" className="hover:text-ink">Itineraries</Link>
          <Link href="/blog" className="hover:text-ink">Blog</Link>
        </nav>
      </div>
    </footer>
  );
}
