import type { InputHTMLAttributes, ReactNode, SelectHTMLAttributes, TextareaHTMLAttributes } from 'react';
import { cn } from '@/lib/cn';

const fieldBase =
  'w-full rounded-xl border bg-white px-4 text-sm text-ink placeholder:text-muted transition ' +
  'focus:border-coral focus:outline-none focus:ring-2 focus:ring-coral/30 disabled:bg-cream disabled:text-muted';

const borderFor = (invalid?: boolean) => (invalid ? 'border-danger' : 'border-line');

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  invalid?: boolean;
  icon?: ReactNode;
}

export function Input({ invalid, icon, className, ...props }: InputProps) {
  if (icon) {
    return (
      <div className="relative">
        <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted">{icon}</span>
        <input className={cn(fieldBase, 'h-11 pl-10', borderFor(invalid), className)} {...props} />
      </div>
    );
  }
  return <input className={cn(fieldBase, 'h-11', borderFor(invalid), className)} {...props} />;
}

export function Select({
  invalid,
  className,
  children,
  ...props
}: SelectHTMLAttributes<HTMLSelectElement> & { invalid?: boolean }) {
  return (
    <select className={cn(fieldBase, 'h-11 pr-8', borderFor(invalid), className)} {...props}>
      {children}
    </select>
  );
}

export function Textarea({
  invalid,
  className,
  rows = 4,
  ...props
}: TextareaHTMLAttributes<HTMLTextAreaElement> & { invalid?: boolean }) {
  return <textarea rows={rows} className={cn(fieldBase, 'py-3', borderFor(invalid), className)} {...props} />;
}

export function Checkbox({
  label,
  className,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & { label: ReactNode }) {
  return (
    <label className={cn('flex cursor-pointer items-start gap-2 text-sm text-body', className)}>
      <input type="checkbox" className="mt-0.5 h-4 w-4 rounded border-line accent-coral" {...props} />
      <span>{label}</span>
    </label>
  );
}

// GEN-02: label + field + field-level error message
export function FormField({
  label,
  htmlFor,
  error,
  hint,
  required,
  className,
  children,
}: {
  label?: string;
  htmlFor?: string;
  error?: string;
  hint?: string;
  required?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      {label && (
        <label htmlFor={htmlFor} className="text-sm font-medium text-ink">
          {label}
          {required && <span className="text-coral"> *</span>}
        </label>
      )}
      {children}
      {error ? (
        <p className="text-xs text-danger" role="alert">
          {error}
        </p>
      ) : hint ? (
        <p className="text-xs text-muted">{hint}</p>
      ) : null}
    </div>
  );
}
