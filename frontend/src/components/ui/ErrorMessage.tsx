import { AlertCircle } from 'lucide-react';
import { cn } from '@/lib/cn';
import { ApiError } from '@/lib/types';

// Turns any error (ApiError from the backend, Error, string) into a list of messages
export function errorMessages(error: unknown): string[] {
  if (!error) return [];
  if (error instanceof ApiError) return error.messages;
  if (error instanceof Error) return [error.message];
  if (typeof error === 'string') return [error];
  return ['Something went wrong'];
}

export function ErrorMessage({
  error,
  title = 'Something went wrong',
  onRetry,
  className,
}: {
  error: unknown;
  title?: string;
  onRetry?: () => void;
  className?: string;
}) {
  const messages = errorMessages(error);
  if (messages.length === 0) return null;
  return (
    <div role="alert" className={cn('rounded-xl border border-danger/20 bg-danger/10 p-4 text-sm text-danger', className)}>
      <div className="flex gap-3">
        <AlertCircle className="h-5 w-5 shrink-0" />
        <div className="flex-1">
          <p className="font-semibold">{title}</p>
          {messages.length === 1 ? (
            <p className="mt-0.5">{messages[0]}</p>
          ) : (
            <ul className="mt-1 list-disc pl-5">
              {messages.map((m) => (
                <li key={m}>{m}</li>
              ))}
            </ul>
          )}
          {onRetry && (
            <button type="button" onClick={onRetry} className="mt-2 font-semibold underline">
              Try again
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
