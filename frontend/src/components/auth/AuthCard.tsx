import { Compass } from 'lucide-react';
import type { ReactNode } from 'react';

// Centered white card used by login, register and change-password
export function AuthCard({
  title,
  subtitle,
  footer,
  children,
}: {
  title: string;
  subtitle?: string;
  footer?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="flex justify-center bg-sand/40 px-4 py-12 md:py-20">
      <div className="w-full max-w-md rounded-2xl border border-line bg-white p-8 shadow-sm">
        <div className="mb-6 text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-coral-soft text-coral">
            <Compass className="h-6 w-6" />
          </div>
          <h1 className="font-serif text-3xl font-bold text-ink">{title}</h1>
          {subtitle && <p className="mt-2 text-sm text-body">{subtitle}</p>}
        </div>
        {children}
        {footer && <div className="mt-6 border-t border-line pt-5 text-center text-sm text-body">{footer}</div>}
      </div>
    </div>
  );
}
