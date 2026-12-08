// Formatting helpers shared by all pages.

export function formatMoney(amount: number | null | undefined, currency = 'USD'): string {
  if (amount === null || amount === undefined || Number.isNaN(amount)) return '-';
  try {
    return new Intl.NumberFormat('en-US', { style: 'currency', currency }).format(amount);
  } catch {
    return `${amount.toFixed(2)} ${currency}`;
  }
}

export function formatDate(value: string | Date | null | undefined): string {
  if (!value) return '-';
  return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(value));
}

export function formatDateTime(value: string | Date | null | undefined): string {
  if (!value) return '-';
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(value));
}

/** GEN-06: show a UTC time in the airport's local time zone, e.g. ("2026-07-12T08:30:00Z", "Africa/Cairo") -> "12 Jul, 10:30" */
export function formatInTimeZone(isoUtc: string | Date, timeZone: string, withDate = true): string {
  try {
    return new Intl.DateTimeFormat('en-GB', {
      timeZone,
      ...(withDate ? { day: 'numeric', month: 'short' } : {}),
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(isoUtc));
  } catch {
    return formatDateTime(isoUtc);
  }
}

/** "2026-07-12T08:30:00Z", "2026-07-12T11:45:00Z" -> "3h 15m" */
export function durationText(start: string | Date, end: string | Date): string {
  const minutes = Math.max(0, Math.round((new Date(end).getTime() - new Date(start).getTime()) / 60000));
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}

/** Date -> "YYYY-MM-DD" for <input type="date"> */
export function toDateInputValue(date: Date | string): string {
  const d = new Date(date);
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${month}-${day}`;
}

/** "Hamza Mohamed" -> "HM" (avatar circles) */
export function initials(name: string | undefined): string {
  if (!name) return '?';
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]!.toUpperCase())
    .join('');
}
