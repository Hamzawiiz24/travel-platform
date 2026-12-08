import { BedDouble, BookOpen, Map, Plane } from 'lucide-react';
import { ButtonLink } from '@/components/ui';

// Temporary home page - replaced later by the full design (docs/milestone2/design/home.jpg)
export default function HomePage() {
  const sections = [
    { href: '/flights', label: 'Flights', icon: Plane },
    { href: '/hotels', label: 'Hotels', icon: BedDouble },
    { href: '/itineraries/public', label: 'Itineraries', icon: Map },
    { href: '/blog', label: 'Community Blog', icon: BookOpen },
  ];

  return (
    <section className="bg-sand">
      <div className="mx-auto max-w-6xl px-4 py-20 text-center md:px-6">
        <h1 className="text-4xl font-extrabold text-ink md:text-6xl">
          Your entire journey,
          <br />
          planned in one place.
        </h1>
        <p className="mx-auto mt-5 max-w-xl text-lg">Flights, hotels, day-by-day itineraries and budgets integrated seamlessly.</p>
        <div className="mt-10 flex flex-wrap justify-center gap-3">
          {sections.map(({ href, label, icon: Icon }) => (
            <ButtonLink key={href} href={href} variant="secondary">
              <Icon className="h-4 w-4 text-coral" /> {label}
            </ButtonLink>
          ))}
        </div>
      </div>
    </section>
  );
}
