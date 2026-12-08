import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireRole, serverFetch } from '@/lib/server-api';
import { PrintButton } from '@/components/flights/PrintButton';
import { cabinLabel, dateIn, durationLabel, timeIn, usd } from '@/components/flights/flight-utils';
import { PASSENGER_LABEL, type PassengerType, type SegmentSummary } from '@/components/flights/booking-types';

// FLT-23: printable e-ticket - Dynamic SSR (private)
export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'E-ticket' };

interface ETicket {
  reference: string;
  issuedAt: string;
  passengers: { name: string; type: PassengerType; documentNumber: string; extraBags: number }[];
  segments: SegmentSummary[];
  totalPaid: number;
  currency: string;
}

export default async function ETicketPage({ params }: { params: Promise<{ id: string }> }) {
  await requireRole();
  const { id } = await params;

  let ticket: ETicket | null = null;
  let problem: string | null = null;
  try {
    ticket = await serverFetch<ETicket>(`/flight-bookings/${id}/e-ticket`);
  } catch (e) {
    const status = (e as { status?: number }).status;
    if (status === 404) notFound();
    if (status !== 400) throw e;
    problem = e instanceof Error ? e.message : 'The e-ticket is not available.';
  }

  if (!ticket) {
    return (
      <div className="mx-auto max-w-3xl space-y-4 px-4 py-12">
        <p role="alert" className="rounded-xl bg-coral-soft p-4 text-coral">
          {problem}
        </p>
        <Link href={`/bookings/flights/${id}`} className="text-sm text-muted underline">
          Back to the booking
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6 px-4 py-8 print:max-w-none print:p-0">
      <div className="flex items-center justify-between print:hidden">
        <Link href={`/bookings/flights/${id}`} className="text-sm text-muted underline">
          Back to the booking
        </Link>
        <PrintButton />
      </div>

      <article className="space-y-6 rounded-2xl border border-line bg-white p-6 print:border-0">
        <header className="flex flex-wrap items-end justify-between gap-4 border-b border-line pb-4">
          <div>
            <p className="text-xs uppercase tracking-wide text-muted">E-ticket</p>
            <h1 className="font-serif text-3xl text-ink">{ticket.reference}</h1>
          </div>
          <p className="text-sm text-muted">
            Issued {new Date(ticket.issuedAt).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'UTC' })}{' '}
            UTC
          </p>
        </header>

        <section className="space-y-4">
          {ticket.segments.map((s, i) => (
            <div key={i} className="rounded-xl border border-line p-4">
              <p className="text-xs uppercase tracking-wide text-muted">
                {i === 0 ? 'Outbound' : 'Return'} - {s.airline.name} {s.flightNumber} - {cabinLabel(s.cabinClass)}
              </p>
              <div className="mt-2 flex items-center gap-4">
                <div>
                  <p className="text-2xl font-semibold text-ink">{timeIn(s.departure.timeUtc, s.departure.timezone)}</p>
                  <p className="text-sm text-body">{dateIn(s.departure.timeUtc, s.departure.timezone)}</p>
                  <p className="font-medium text-ink">{s.departure.airport}</p>
                  <p className="text-xs text-muted">{s.departure.name}</p>
                </div>
                <div className="flex flex-1 flex-col items-center text-xs text-muted">
                  <span>{durationLabel(s.durationMinutes)}</span>
                  <span className="my-1 h-px w-full bg-line" />
                </div>
                <div className="text-right">
                  <p className="text-2xl font-semibold text-ink">{timeIn(s.arrival.timeUtc, s.arrival.timezone)}</p>
                  <p className="text-sm text-body">{dateIn(s.arrival.timeUtc, s.arrival.timezone)}</p>
                  <p className="font-medium text-ink">{s.arrival.airport}</p>
                  <p className="text-xs text-muted">{s.arrival.name}</p>
                </div>
              </div>
              <p className="mt-2 text-xs text-muted">
                Free baggage: {s.freeBaggage.bags} x {s.freeBaggage.maxKgPerBag} kg per passenger. Local airport times.
              </p>
            </div>
          ))}
        </section>

        <section>
          <h2 className="mb-2 font-serif text-xl text-ink">Passengers</h2>
          <table className="w-full text-left text-sm">
            <thead className="text-xs uppercase tracking-wide text-muted">
              <tr>
                <th className="py-2">Name</th>
                <th className="py-2">Type</th>
                <th className="py-2">Passport / ID</th>
                <th className="py-2">Extra bags</th>
              </tr>
            </thead>
            <tbody>
              {ticket.passengers.map((p, i) => (
                <tr key={i} className="border-t border-line text-body">
                  <td className="py-2 font-medium text-ink">{p.name}</td>
                  <td className="py-2">{PASSENGER_LABEL[p.type]}</td>
                  <td className="py-2">{p.documentNumber}</td>
                  <td className="py-2">{p.extraBags}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        <p className="border-t border-line pt-4 text-right text-lg font-semibold text-ink">
          Total paid: {usd(ticket.totalPaid)}
        </p>
      </article>
    </div>
  );
}