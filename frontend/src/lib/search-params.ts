// Read filters from the URL (?page=2&status=open) in Server Component pages.
export type SearchParams = Record<string, string | string[] | undefined>;

/** One trimmed value, or undefined when missing/empty */
export function param(sp: SearchParams, key: string): string | undefined {
  const value = sp[key];
  const text = Array.isArray(value) ? value[0] : value;
  return text && text.trim() ? text.trim() : undefined;
}

/** ?page=N (defaults to 1) */
export function pageParam(sp: SearchParams): number {
  const page = Number(param(sp, 'page'));
  return Number.isInteger(page) && page > 0 ? page : 1;
}

/** "2026-12-31" -> end of that day, so a "to" date filter includes the whole day */
export function endOfDay(date: string | undefined): string | undefined {
  return date ? `${date}T23:59:59.999Z` : undefined;
}
