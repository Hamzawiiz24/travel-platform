import { canHostGuests, coversStay, subtractRange } from './availability.util';
import { parseDay } from './stay-dates.util';

const day = parseDay;
const iso = (r: { from: Date; to: Date }) => `${r.from.toISOString().slice(0, 10)}..${r.to.toISOString().slice(0, 10)}`;

describe('availability helpers (HTL-04, HTL-05, HTL-11)', () => {
  const december = [{ from: day('2026-12-01'), to: day('2026-12-31') }];

  it('a stay inside a bookable range is covered (check-out day itself need not be bookable)', () => {
    expect(coversStay(december, day('2026-12-29'), day('2027-01-01'))).toBe(true);
  });

  it('a stay that leaves the bookable range is not covered', () => {
    expect(coversStay(december, day('2026-12-30'), day('2027-01-02'))).toBe(false);
  });

  it('a room with no ranges is never bookable', () => {
    expect(coversStay([], day('2026-12-10'), day('2026-12-11'))).toBe(false);
  });

  it('removing the middle of a range splits it in two', () => {
    const result = subtractRange(december, day('2026-12-10'), day('2026-12-15')).map(iso);
    expect(result).toEqual(['2026-12-01..2026-12-09', '2026-12-16..2026-12-31']);
  });

  it('two rooms of 2 people can host 4 guests, but one room cannot', () => {
    const rooms = [{ maxOccupancy: 2 }, { maxOccupancy: 2 }];
    expect(canHostGuests(rooms, 2, 4)).toBe(true);
    expect(canHostGuests(rooms, 1, 4)).toBe(false);
    expect(canHostGuests(rooms, 3, 2)).toBe(false);
  });
});
