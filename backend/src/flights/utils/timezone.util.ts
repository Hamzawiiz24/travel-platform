// Time-zone helpers using only built-in Intl (no extra packages).
// Used for FLT-03 (local input -> UTC), FLT-11 (local search date), GEN-06.

// How many ms the given time zone is ahead of UTC at that moment
// (e.g. Africa/Cairo in winter = +2h). Handles daylight saving automatically.
function offsetMs(date: Date, timeZone: string): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).formatToParts(date);

  const get = (type: string) => Number(parts.find((p) => p.type === type)!.value);
  const wallClockAsUtc = Date.UTC(
    get('year'), get('month') - 1, get('day'),
    get('hour'), get('minute'), get('second'),
  );
  return wallClockAsUtc - date.getTime();
}

// "2026-12-01T14:30" in "Asia/Dubai"  ->  Date 2026-12-01T10:30:00.000Z
export function localToUtc(local: string, timeZone: string): Date {
  const [datePart, timePart = '00:00'] = local.split('T');
  const [y, m, d] = datePart.split('-').map(Number);
  const [hh, mm] = timePart.split(':').map(Number);

  const asIfUtc = Date.UTC(y, m - 1, d, hh, mm);
  let utc = asIfUtc - offsetMs(new Date(asIfUtc), timeZone);
  // Second pass: correct result near a daylight-saving switch
  const secondOffset = offsetMs(new Date(utc), timeZone);
  utc = asIfUtc - secondOffset;
  return new Date(utc);
}

// Date (UTC)  ->  local calendar date "YYYY-MM-DD" in that time zone
export function utcToLocalDate(date: Date, timeZone: string): string {
  // 'en-CA' formats dates as YYYY-MM-DD
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

// Date (UTC)  ->  local wall-clock time "YYYY-MM-DDTHH:mm" in that time zone (for responses)
export function utcToLocalDateTime(date: Date, timeZone: string): string {
  const day = utcToLocalDate(date, timeZone);
  const time = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(date);
  return `${day}T${time}`;
}

// A local date "2026-12-01" at an airport -> the UTC range [start, end) of that whole day
// Used by flight search (FLT-11): "departure date = local date at the departure airport"
export function localDayToUtcRange(localDate: string, timeZone: string): { start: Date; end: Date } {
  const start = localToUtc(`${localDate}T00:00`, timeZone);
  const [y, m, d] = localDate.split('-').map(Number);
  const next = new Date(Date.UTC(y, m - 1, d + 1)).toISOString().slice(0, 10);
  const end = localToUtc(`${next}T00:00`, timeZone);
  return { start, end };
}
