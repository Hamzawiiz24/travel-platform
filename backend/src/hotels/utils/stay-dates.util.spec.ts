import { BadRequestException } from '@nestjs/common';
import { addDays, eachNight, parseDay, todayUtc, validateStay } from './stay-dates.util';

describe('stay dates (HTL-11, HTL-18)', () => {
  it('lists the nights of a stay, without the check-out day', () => {
    const nights = eachNight(parseDay('2026-12-20'), parseDay('2026-12-23'));
    expect(nights.map((d) => d.toISOString().slice(0, 10))).toEqual(['2026-12-20', '2026-12-21', '2026-12-22']);
  });

  it('rejects an impossible date', () => {
    expect(() => parseDay('2026-02-30')).toThrow(BadRequestException);
  });

  it('rejects check-out on or before check-in', () => {
    const day = addDays(todayUtc(), 5);
    expect(() => validateStay(day, day)).toThrow('checkOut must be after checkIn');
  });

  it('rejects a check-in in the past', () => {
    expect(() => validateStay(addDays(todayUtc(), -1), addDays(todayUtc(), 2))).toThrow('checkIn cannot be in the past');
  });

  it('accepts check-in today and returns the number of nights', () => {
    expect(validateStay(todayUtc(), addDays(todayUtc(), 3))).toBe(3);
  });
});
