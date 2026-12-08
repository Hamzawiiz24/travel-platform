import { PageHeader } from '@/components/ui';
import { loadProviders } from '../../load-data';
import { CreateModeratorForm } from './CreateModeratorForm';

export const metadata = { title: 'New moderator' };

export default async function NewModeratorPage() {
  const [airlines, hotels] = await Promise.all([loadProviders('airline'), loadProviders('hotel')]);
  return (
    <>
      <PageHeader title="Create a moderator" subtitle="Airline and hotel moderators manage exactly one provider." />
      <CreateModeratorForm airlines={airlines} hotels={hotels} />
    </>
  );
}
