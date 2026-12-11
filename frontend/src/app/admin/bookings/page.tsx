import { Ticket } from 'lucide-react';
import { FilterForm } from '@/components/admin/FilterForm';
import { Table, Td, Th } from '@/components/admin/Table';
import { Badge, EmptyState, FormField, Input, PageHeader, Pagination, Select, StatusBadge } from '@/components/ui';
import { shortId, type AdminBooking } from '@/lib/admin';
import { formatDate, formatMoney } from '@/lib/format';
import { endOfDay, pageParam, param, type SearchParams } from '@/lib/search-params';
import { serverFetch } from '@/lib/server-api';
import type { Paginated } from '@/lib/types';

export const metadata = { title: 'All bookings' };

const STATUSES = ['pending_payment', 'confirmed', 'completed', 'cancelled', 'expired'];

function details(b: AdminBooking): string {
  if (b.bookingType === 'hotel') {
    return `${formatDate(b.checkIn)} - ${formatDate(b.checkOut)}${b.guests ? `, ${b.guests} guest(s)` : ''}`;
  }
  return b.seats ? `${b.seats} seat(s)` : '-';
}

// ACC-17: read-only inspection of every flight and hotel booking (Dynamic SSR)
export default async function AdminBookingsPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const sp = await searchParams;
  const page = pageParam(sp);
  const type = param(sp, 'type');
  const status = param(sp, 'status');
  const from = param(sp, 'from');
  const to = param(sp, 'to');

  const data = await serverFetch<Paginated<AdminBooking>>('/admin/bookings', {
    query: { page, limit: 10, type, status, from, to: endOfDay(to) },
  });

  return (
    <>
      <PageHeader title="All bookings" subtitle={`${data.total} booking(s) across flights and hotels.`} />

      <FilterForm action="/admin/bookings">
        <FormField label="Type" htmlFor="type" className="md:w-40">
          <Select id="type" name="type" defaultValue={type ?? ''}>
            <option value="">Flights and hotels</option>
            <option value="flight">Flights</option>
            <option value="hotel">Hotels</option>
          </Select>
        </FormField>
        <FormField label="Status" htmlFor="status" className="md:w-44">
          <Select id="status" name="status" defaultValue={status ?? ''}>
            <option value="">All statuses</option>
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {s.replace('_', ' ')}
              </option>
            ))}
          </Select>
        </FormField>
        <FormField label="Booked from" htmlFor="from" className="md:w-44">
          <Input id="from" name="from" type="date" defaultValue={from} />
        </FormField>
        <FormField label="Booked to" htmlFor="to" className="md:w-44">
          <Input id="to" name="to" type="date" defaultValue={to} />
        </FormField>
      </FilterForm>

      {data.items.length === 0 ? (
        <EmptyState icon={Ticket} title="No bookings found" description="Try other filters." />
      ) : (
        <Table>
          <thead>
            <tr>
              <Th>Reference</Th>
              <Th>Type</Th>
              <Th>Customer</Th>
              <Th>Details</Th>
              <Th>Amount</Th>
              <Th>Status</Th>
              <Th>Booked on</Th>
            </tr>
          </thead>
          <tbody>
            {data.items.map((b) => (
              <tr key={b._id}>
                <Td className="font-mono font-semibold text-ink">{b.reference ?? shortId(b._id)}</Td>
                <Td>
                  <Badge tone={b.bookingType === 'flight' ? 'info' : 'coral'}>{b.bookingType === 'flight' ? 'Flight' : 'Hotel'}</Badge>
                </Td>
                <Td>
                  <p className="font-medium text-ink">{b.user?.name ?? '-'}</p>
                  <p className="text-xs text-muted">{b.user?.email}</p>
                </Td>
                <Td>{details(b)}</Td>
                <Td>{formatMoney(b.totalPrice, b.currency ?? 'USD')}</Td>
                <Td>
                  <StatusBadge status={b.status} />
                </Td>
                <Td>{formatDate(b.createdAt)}</Td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}

      <Pagination page={data.page} totalPages={data.totalPages} />
    </>
  );
}
