import { PostEditor } from '@/components/blog/PostEditor';
import { Container, PageHeader } from '@/components/ui';
import { requireRole } from '@/lib/server-api';

// BLG-01: private editor. Dynamic SSR (checks the session on every request) + a Client Component for the form
export const dynamic = 'force-dynamic';

export const metadata = { title: 'Write a post | Voyage', description: 'Share a travel story with the community.' };

export default async function NewPostPage() {
  await requireRole(); // any logged-in user
  return (
    <Container>
      <div className="mx-auto max-w-3xl">
        <PageHeader serif title="Write a post" subtitle="Save it as a draft or publish it for the community." />
        <PostEditor />
      </div>
    </Container>
  );
}
