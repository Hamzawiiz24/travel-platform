// Shared helpers for the final-evaluation scripts (seed / reset / re-apply).
// Run them from the backend folder: npm run eval:seed -- 2026-12-13
import * as dns from 'dns';
// Same fix as main.ts: public DNS for the mongodb+srv lookup on Windows
dns.setServers(['8.8.8.8', '1.1.1.1']);
dns.promises.setServers(['8.8.8.8', '1.1.1.1']);

import { INestApplicationContext } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { getConnectionToken } from '@nestjs/mongoose';
import { Connection, Model } from 'mongoose';
import { AppModule } from '../app.module';

// One password for every seeded evaluation account (letters + digits, ACC-01 rule)
export const EVAL_PASSWORD = 'Voyage2026';

// Emails of the seeded accounts (the admin comes from ADMIN_EMAIL in backend/.env)
export const EMAILS = {
  U1: 'u1.traveler@voyage.test',
  U2: 'u2.traveler@voyage.test',
  U3: 'u3.suspended@voyage.test',
  U4: 'u4.locked@voyage.test',
  U5: 'u5.disposable@voyage.test',
  U6: 'u6.suspend-me@voyage.test',
  U7: 'u7.reset-me@voyage.test',
  M1: 'm1.nileair@voyage.test',
  M2: 'm2.desertstar@voyage.test',
  M3: 'm3.corniche@voyage.test',
  M4: 'm4.gardeninn@voyage.test',
  M5: 'm5.pharaohwings@voyage.test',
};

export const DAY_MS = 24 * 60 * 60 * 1000;

/** Evaluation date D from the command line (YYYY-MM-DD), default = today */
export function readEvaluationDate(): string {
  const arg = process.argv.slice(2).find((a) => /^\d{4}-\d{2}-\d{2}$/.test(a));
  const date = arg ?? new Date().toISOString().slice(0, 10);
  if (Number.isNaN(new Date(`${date}T00:00:00Z`).getTime())) {
    throw new Error(`Invalid evaluation date "${date}" - use YYYY-MM-DD, e.g. 2026-12-13`);
  }
  return date;
}

/** "YYYY-MM-DD" of D + n days */
export function dayOf(D: string, n: number): string {
  return new Date(new Date(`${D}T00:00:00Z`).getTime() + n * DAY_MS).toISOString().slice(0, 10);
}

/** UTC midnight Date of D + n days */
export function utcDay(D: string, n: number): Date {
  return new Date(`${dayOf(D, n)}T00:00:00.000Z`);
}

export async function openApp(): Promise<{ app: INestApplicationContext; conn: Connection }> {
  const app = await NestFactory.createApplicationContext(AppModule, { logger: ['error', 'warn'] });
  const conn = app.get<Connection>(getConnectionToken());
  return { app, conn };
}

/** A registered Mongoose model by its class name, e.g. model(conn, 'FlightBooking') */
export function model(conn: Connection, name: string): Model<any> {
  const m = conn.models[name];
  if (!m) throw new Error(`Model ${name} is not registered`);
  return m as Model<any>;
}

export function log(message: string) {
  console.log(`  - ${message}`);
}
