import { localDayToUtcRange, localToUtc, utcToLocalDateTime } from './timezone.util';

describe('timezone.util (FLT-03, FLT-11, GEN-06)', () => {
  it('converts Dubai local time to UTC (UTC+4)', () => {
    expect(localToUtc('2026-12-20T09:30', 'Asia/Dubai').toISOString()).toBe('2026-12-20T05:30:00.000Z');
  });

  it('converts Cairo local time to UTC', () => {
    expect(localToUtc('2026-12-20T11:45', 'Africa/Cairo').toISOString()).toBe('2026-12-20T09:45:00.000Z');
  });

  it('handles daylight saving (London in summer = UTC+1)', () => {
    expect(localToUtc('2026-07-01T10:00', 'Europe/London').toISOString()).toBe('2026-07-01T09:00:00.000Z');
  });

  it('shows UTC back as local wall-clock time', () => {
    expect(utcToLocalDateTime(new Date('2026-12-20T05:30:00Z'), 'Asia/Dubai')).toBe('2026-12-20T09:30');
  });

  it('gives the UTC range of a whole local day (used by search)', () => {
    const { start, end } = localDayToUtcRange('2026-12-20', 'Asia/Dubai');
    expect(start.toISOString()).toBe('2026-12-19T20:00:00.000Z');
    expect(end.toISOString()).toBe('2026-12-20T20:00:00.000Z');
  });
});
