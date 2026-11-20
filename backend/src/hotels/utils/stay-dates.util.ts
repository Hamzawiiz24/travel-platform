import { BadRequestException } from '@nestjs/common';

const DAY_MS = 24 * 60 * 60 * 1000;

// Implementation decision (not in Excel): max stay length, keeps one booking small
export const MAX_NIGHTS = 30;

// "2026-12-20" -> 2026-12-20T00:00:00.000Z. Rejects impossible dates like 2026-02-30.
export function parseDay(day: string): Date {
  const date = new Date(`${day}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== day) {
    throw new BadRequestException(`Invalid date: ${day} (use YYYY-MM-DD)`);
  }
  return date;
}

export function addDays(date: Date, days: number): Date {
  return new Date(date.getTime() + days * DAY_MS);
}

// Today at UTC midnight
export function todayUtc(): Date {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
}

export function nightsBetween(checkIn: Date, checkOut: Date): number {
  return Math.round((checkOut.getTime() - checkIn.getTime()) / DAY_MS);
}

// Every night of a stay: [checkIn, checkOut). 20 -> 23 gives 20, 21, 22 (3 nights).
export function eachNight(checkIn: Date, checkOut: Date): Date[] {
  const nights: Date[] = [];
  for (let d = checkIn; d < checkOut; d = addDays(d, 1)) nights.push(d);
  return nights;
}

// HTL-11 / HTL-18: check-out after check-in, check-in not in the past
export function validateStay(checkIn: Date, checkOut: Date): number {
  if (checkOut <= checkIn) {
    throw new BadRequestException('checkOut must be after checkIn');
  }
  if (checkIn < todayUtc()) {
    throw new BadRequestException('checkIn cannot be in the past');
  }
  const nights = nightsBetween(checkIn, checkOut);
  if (nights > MAX_NIGHTS) {
    throw new BadRequestException(`A stay can be at most ${MAX_NIGHTS} nights`);
  }
  return nights;
}
