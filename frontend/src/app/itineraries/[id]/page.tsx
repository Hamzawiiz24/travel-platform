import { notFound } from 'next/navigation';
import { Pencil } from 'lucide-react';
import { BudgetCard, ItineraryTimeline } from '@/components/itineraries/ItineraryView';
import { CurrencySelect } from '@/components/itineraries/CurrencySelect';
import type { BudgetSummary, ItineraryDetail } from '@/components/itineraries/types';
import { Badge, ButtonLink, Container, PageHeader } from '@/components/ui';
import { requireRole, serverFetch } from '@/lib/server-api';
import { ApiError } from '@/lib/types';
import { formatDate } from '@/lib/format';

// ITN-02/ITN-09: private itinerary read view. Dynamic SSR (owner only, cookies forwarded)
export const dynamic = 'force-dynamic';
export const metadata = { title: 'Itinerary | Voyage', description: 'Your trip plan.' };

export default async function ItineraryPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ currency?: string }>;
}) {
  await requireRole();
  const { id } = await params;
  const { currency } = await searchParams;
  let it: ItineraryDetail;
  let budget: BudgetSummary | undefined;
  let currencies: string[] = [];
  try {
    it = await serverFetch<ItineraryDetail>(`/itineraries/${id}`);
    [budget, currencies] = await Promise.all([
      serverFetch<BudgetSummary>(`/itineraries/${id}/budget-summary`, { query: { currency } }).catch(() => undefined),
      serverFetch<string[]>('/reference/currencies', { auth: false, revalidate: 3600 }).catch(() => []),
    ]);
  } catch (err) {
    if (err instanceof ApiError && (err.status === 404 || err.status === 400)) notFound();
    throw err;
  }

  return (
    <Container>
      <PageHeader
        serif
        title={it.title}
        subtitle={`${formatDate(it.startDate)} to ${formatDate(it.endDate)} - ${it.dayCount} days`}
        actions={
          <div className="flex items-center gap-2">
            <Badge tone={it.isPublic ? 'success' : 'neutral'}>{it.isPublic ? 'Public' : 'Private'}</Badge>
            <ButtonLink href={`/itineraries/${it._id}/edit`}>
              <Pencil className="h-4 w-4" /> Edit
            </ButtonLink>
          </div>
        }
      />
      {it.description && <p className="mb-6 max-w-2xl text-body">{it.description}</p>}
      <div className="grid gap-6 lg:grid-cols-[18rem_1fr]">
        <aside className="space-y-4">
          {budget && (
            <>
              {currencies.length > 0 && <CurrencySelect value={budget.currency} currencies={currencies} />}
              <BudgetCard budget={budget} />
            </>
          )}
        </aside>
        <ItineraryTimeline itinerary={it} budget={budget} />
      </div>
    </Container>
  );
}
