import { Building2, Plane } from 'lucide-react';
import { Table, Td, Th } from '@/components/admin/Table';
import { Card, CardTitle, PageHeader, StatusBadge } from '@/components/ui';
import { loadCities, loadProviders } from '../load-data';
import { AddAirlineButton, AddHotelButton } from './ProviderForms';
import { ProviderToggle } from './ProviderToggle';

export const metadata = { title: 'Airlines and hotels' };

function Unavailable({ endpoint }: { endpoint: string }) {
  return (
    <p className="rounded-xl border border-dashed border-line bg-cream p-4 text-sm text-muted">
      The list appears here once <code className="font-mono">{endpoint}</code> is on develop. You can already add new ones.
    </p>
  );
}

export default async function ProvidersPage() {
  const [airlines, hotels, cities] = await Promise.all([loadProviders('airline'), loadProviders('hotel'), loadCities()]);
  const cityName = new Map(cities.map((c) => [c.cityId, c.name]));

  return (
    <>
      <PageHeader title="Airlines and hotels" subtitle="Create provider profiles and control whether they can be booked." />

      <div className="space-y-8">
        <Card>
          <div className="mb-4 flex items-center justify-between gap-4">
            <CardTitle className="flex items-center gap-2">
              <Plane className="h-5 w-5 text-coral" /> Airlines
            </CardTitle>
            <AddAirlineButton />
          </div>
          {airlines === null ? (
            <Unavailable endpoint="GET /api/airlines" />
          ) : airlines.length === 0 ? (
            <p className="text-sm text-muted">No airlines yet.</p>
          ) : (
            <Table>
              <thead>
                <tr>
                  <Th>Name</Th>
                  <Th>Code</Th>
                  <Th>Status</Th>
                  <Th className="text-right">Action</Th>
                </tr>
              </thead>
              <tbody>
                {airlines.map((a) => (
                  <tr key={a._id}>
                    <Td className="font-semibold text-ink">{a.name}</Td>
                    <Td>{a.code ?? '-'}</Td>
                    <Td>
                      <StatusBadge status={a.isActive === false ? 'inactive' : 'active'} />
                    </Td>
                    <Td>
                      <ProviderToggle type="airline" id={a._id} name={a.name} active={a.isActive !== false} />
                    </Td>
                  </tr>
                ))}
              </tbody>
            </Table>
          )}
        </Card>

        <Card>
          <div className="mb-4 flex items-center justify-between gap-4">
            <CardTitle className="flex items-center gap-2">
              <Building2 className="h-5 w-5 text-coral" /> Hotels
            </CardTitle>
            <AddHotelButton cities={cities} />
          </div>
          {hotels === null ? (
            <Unavailable endpoint="GET /api/hotels" />
          ) : hotels.length === 0 ? (
            <p className="text-sm text-muted">No hotels yet.</p>
          ) : (
            <Table>
              <thead>
                <tr>
                  <Th>Name</Th>
                  <Th>City</Th>
                  <Th>Stars</Th>
                  <Th>Status</Th>
                  <Th className="text-right">Action</Th>
                </tr>
              </thead>
              <tbody>
                {hotels.map((h) => (
                  <tr key={h._id}>
                    <Td className="font-semibold text-ink">{h.name}</Td>
                    <Td>{(h.cityId && cityName.get(h.cityId)) ?? h.cityId ?? '-'}</Td>
                    <Td>{h.stars ?? '-'}</Td>
                    <Td>
                      <StatusBadge status={h.isActive === false ? 'inactive' : 'active'} />
                    </Td>
                    <Td>
                      <ProviderToggle type="hotel" id={h._id} name={h.name} active={h.isActive !== false} />
                    </Td>
                  </tr>
                ))}
              </tbody>
            </Table>
          )}
        </Card>
      </div>
    </>
  );
}
