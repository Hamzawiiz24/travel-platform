import { RotateCcw, Search } from 'lucide-react';
import Form from 'next/form';
import type { ReactNode } from 'react';
import { Button, ButtonLink } from '@/components/ui';

// GET form: the filters go into the URL (?search=...&status=...), so the page is server-rendered with them
export function FilterForm({ action, children }: { action: string; children: ReactNode }) {
  return (
    <Form
      action={action}
      className="mb-6 flex flex-col gap-3 rounded-2xl border border-line bg-white p-4 md:flex-row md:flex-wrap md:items-end"
    >
      {children}
      <div className="flex gap-2">
        <Button type="submit">
          <Search className="h-4 w-4" /> Apply
        </Button>
        <ButtonLink href={action} variant="ghost">
          <RotateCcw className="h-4 w-4" /> Reset
        </ButtonLink>
      </div>
    </Form>
  );
}
