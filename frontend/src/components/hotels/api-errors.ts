// Small helpers shared by the hotel pages to read errors from apiFetch / serverFetch

export function statusOf(err: unknown): number | undefined {
  return (err as { status?: number } | null)?.status;
}

// Backend errors carry a string or a list of validation messages
export function errorText(err: unknown, fallback = 'Something went wrong. Please try again.'): string {
  const e = err as { messages?: unknown; message?: unknown } | null;
  const value = e?.messages ?? e?.message;
  if (Array.isArray(value)) return value.join(', ');
  if (typeof value === 'string' && value) return value;
  return fallback;
}
