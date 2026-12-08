import { cn } from '@/lib/cn';

const sizes = { sm: 'h-4 w-4 border-2', md: 'h-6 w-6 border-2', lg: 'h-10 w-10 border-[3px]' };
const tones = { coral: 'border-coral border-t-transparent', current: 'border-current border-t-transparent' };

export function Spinner({
  size = 'md',
  tone = 'coral',
  className,
}: {
  size?: keyof typeof sizes;
  tone?: keyof typeof tones;
  className?: string;
}) {
  return (
    <span
      role="status"
      aria-label="Loading"
      className={cn('inline-block animate-spin rounded-full', sizes[size], tones[tone], className)}
    />
  );
}

// Full-area loading state (used in loading.tsx files)
export function PageSpinner({ label = 'Loading...' }: { label?: string }) {
  return (
    <div className="flex min-h-[40vh] flex-col items-center justify-center gap-3 text-muted">
      <Spinner size="lg" />
      <p className="text-sm">{label}</p>
    </div>
  );
}

// Gray pulsing block shaped like real content
export function Skeleton({ className }: { className?: string }) {
  return <div className={cn('animate-pulse rounded-xl bg-line/70', className)} />;
}
