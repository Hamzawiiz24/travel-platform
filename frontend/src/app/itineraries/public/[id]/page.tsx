import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { BudgetCard, ItineraryTimeline } from '@/components/itineraries/ItineraryView';
import { CloneButton } from '@/components/itineraries/CloneButton';
import type { BudgetSummary, ItineraryDetail } from '@/components/itineraries/types';
import { ReportButton } from '@/components/blog/ReportButton';
import { Container, PageHeader } from '@/components/ui';
import { serverFetch } from '@/lib/server-api';
import { ApiError } from '@/lib/types';
import { formatDate } from '@/lib/format';

// ITN-21: public itinerary detail. ISR (revalidate 60), read-only
export const revalidate = 60;
export async function generateStaticParams() {
  return [];
}

async function load(id: string): Promise<ItineraryDetail> {
  try {
    return await serverFetch<ItineraryDetail>(`/itineraries/public/${id}`, { auth: false, revalidate: 60 });
  } catch (err) {
    if (err instanceof ApiError && (err.status === 404 || err.status === 400)) notFound();
    throw err;
  }
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  try {
    const it = await load(id);
    return { title: `${it.title} | Voyage`, description: it.description || `A ${it.dayCount}-day trip plan on Voyage.` };
  } catch {
    return { title: 'Itinerary | Voyage' };
  }
}

export default async function PublicItineraryPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const it = await load(id);
  const budget = it.budget && !('error' in it.budget) ? (it.budget as BudgetSummary) : undefined;
  const original = it.originalAuthor && typeof it.originalAuthor === 'object' ? it.originalAuthor : null;

  return (
    <Container>
      <PageHeader
        serif
        title={it.title}
        subtitle={`${formatDate(it.startDate)} to ${formatDate(it.endDate)} - ${it.dayCount} days`}
        actions={<CloneButton itineraryId={it._id} />}
      />
      <p className="mb-6 text-sm text-muted">
        {it.author && (
          <>
            By{' '}
            <Link href={`/authors/${it.author._id}`} className="text-coral hover:underline">
              {it.author.name}
            </Link>
          </>
        )}
        {original && <> - originally planned by {original.name}</>}
      </p>
      {it.description && <p className="mb-6 max-w-2xl text-body">{it.description}</p>}
      <div className="grid gap-6 lg:grid-cols-[18rem_1fr]">
        <aside className="space-y-4">
          {budget && <BudgetCard budget={budget} />}
          <ReportButton targetType="itinerary" targetId={it._id} ownerId={it.author?._id} />
        </aside>
        <ItineraryTimeline itinerary={it} budget={budget} />
      </div>
    </Container>
  );
}
