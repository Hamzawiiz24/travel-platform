import { listItems, type CityOption, type ProviderSummary } from '@/lib/admin';
import { serverFetch } from '@/lib/server-api';
import type { Paginated } from '@/lib/types';

/** Airlines or hotels for admin pages. null = the list endpoint is not on develop yet (P2/P3). */
export async function loadProviders(type: 'airline' | 'hotel'): Promise<ProviderSummary[] | null> {
  try {
    const data = await serverFetch<Paginated<ProviderSummary> | ProviderSummary[]>(
      type === 'airline' ? '/airlines' : '/hotels',
      { query: { limit: 100 } },
    );
    return listItems(data);
  } catch {
    return null;
  }
}

/** Seeded cities (public reference data, cached for an hour) */
export async function loadCities(): Promise<CityOption[]> {
  try {
    return await serverFetch<CityOption[]>('/reference/cities', { auth: false, revalidate: 3600 });
  } catch {
    return [];
  }
}
