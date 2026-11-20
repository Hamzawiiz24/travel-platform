import { addDays, eachNight } from './stay-dates.util';

type Range = { from: Date; to: Date };

// HTL-04: every night of [checkIn, checkOut) must be inside a bookable range ("to" is the last night)
export function coversStay(ranges: Range[], checkIn: Date, checkOut: Date): boolean {
  return eachNight(checkIn, checkOut).every((night) => ranges.some((r) => r.from <= night && night <= r.to));
}

// HTL-05: remove the nights [from, to] from the bookable ranges.
// A range that sticks out on the left or right keeps that part.
export function subtractRange(ranges: Range[], from: Date, to: Date): Range[] {
  const result: Range[] = [];
  for (const r of ranges) {
    if (r.to < from || r.from > to) {
      result.push({ from: r.from, to: r.to }); // no overlap: keep as it is
      continue;
    }
    if (r.from < from) result.push({ from: r.from, to: addDays(from, -1) });
    if (r.to > to) result.push({ from: addDays(to, 1), to: r.to });
  }
  return result;
}

// HTL-11: are there `count` free rooms whose combined max occupancy covers `guests`?
// Uses the biggest rooms first (the best possible combination).
export function canHostGuests(rooms: { maxOccupancy: number }[], count: number, guests: number): boolean {
  if (rooms.length < count) return false;
  const capacity = [...rooms]
    .sort((a, b) => b.maxOccupancy - a.maxOccupancy)
    .slice(0, count)
    .reduce((sum, r) => sum + r.maxOccupancy, 0);
  return capacity >= guests;
}
