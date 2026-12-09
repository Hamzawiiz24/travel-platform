import Link from 'next/link';
import { CalendarDays, Globe2, Lock } from 'lucide-react';
import { Badge, Card } from '@/components/ui';
import { formatDate } from '@/lib/format';

interface Props {
  href: string;
  title: string;
  countries: string[];
  startDate: string;
  dayCount: number;
  isPublic?: boolean;
  meta?: string;
}

// One card used by the private list and the public search
export function ItineraryCard({ href, title, countries, startDate, dayCount, isPublic, meta }: Props) {
  return (
    <Card hover className="relative flex h-full flex-col gap-3">
      <div className="flex items-start justify-between gap-2">
        <h3 className="font-serif text-lg text-ink">
          <Link href={href} className="after:absolute after:inset-0">
            {title}
          </Link>
        </h3>
        {isPublic !== undefined && (
          <Badge tone={isPublic ? 'success' : 'neutral'}>
            {isPublic ? <Globe2 className="mr-1 inline h-3 w-3" /> : <Lock className="mr-1 inline h-3 w-3" />}
            {isPublic ? 'Public' : 'Private'}
          </Badge>
        )}
      </div>
      <p className="flex items-center gap-1.5 text-sm text-muted">
        <CalendarDays className="h-4 w-4" />
        {formatDate(startDate)} - {dayCount} {dayCount === 1 ? 'day' : 'days'}
      </p>
      {countries.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {countries.map((code) => (
            <Badge key={code} tone="coral">
              {code}
            </Badge>
          ))}
        </div>
      )}
      {meta && <p className="mt-auto text-xs text-muted">{meta}</p>}
    </Card>
  );
}
