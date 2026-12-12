/**
 * RE-APPLY the time-sensitive evaluation rows. Run it RIGHT BEFORE the evaluation slot:
 *
 *   cd backend
 *   npm run eval:reapply -- 2026-12-13
 *
 * - U4: locked for the next 15 minutes (5 failed logins)
 * - S1: U2's session idle for 31 minutes (log in as U2 in a browser FIRST, then run this)
 * - HOLD-F5: a fresh 10-minute hold by U7 on flight F5 (NA501), seat taken but not paid
 * - FX1: makes sure today's exchange rates are cached
 */
import { FlightBookingsService } from '../flight-bookings/flight-bookings.service';
import { PassengerType } from '../flight-bookings/schemas/flight-booking.schema';
import { FxService } from '../fx/fx.service';
import { EMAILS, log, model, openApp, readEvaluationDate } from './eval-common';

async function main() {
  const D = readEvaluationDate();
  console.log(`\nVoyage evaluation re-apply - D = ${D} - now ${new Date().toISOString()}\n`);
  const { app, conn } = await openApp();
  const Users = model(conn, 'User');
  const Flights = model(conn, 'Flight');
  const Bookings = model(conn, 'FlightBooking');
  const flightBookings = app.get(FlightBookingsService, { strict: false });
  const fx = app.get(FxService, { strict: false });

  // U4 locked
  const lockUntil = new Date(Date.now() + 15 * 60000);
  await Users.updateOne({ email: EMAILS.U4 }, { failedLoginAttempts: 0, lockUntil });
  log(`U4 ${EMAILS.U4} locked until ${lockUntil.toISOString()}`);

  // S1: U2 idle for 31 minutes
  const u2 = await Users.findOne({ email: EMAILS.U2 });
  await Users.updateOne({ _id: u2._id }, { lastActivityAt: new Date(Date.now() - 31 * 60000) });
  log(
    u2.refreshTokenHash
      ? 'S1 U2 session is now idle for 31 minutes - the next click in the U2 browser must log out'
      : 'S1 WARNING: U2 is not logged in anywhere. Log in as U2 in a browser, then run this script again',
  );

  // HOLD-F5: release the old hold, then a new 10-minute hold by U7
  const u7 = await Users.findOne({ email: EMAILS.U7 });
  const f5 = await Flights.findOne({ flightNumber: 'NA501' }).sort({ departureTime: -1 });
  if (!f5) throw new Error('Flight F5 (NA501) not found - run eval:seed first');
  const old = await Bookings.find({ user: u7._id, 'outbound.flight': f5._id, status: 'held' });
  for (const b of old) await Bookings.updateOne({ _id: b._id }, { holdExpiresAt: new Date(Date.now() - 1000) });
  if (old.length) await flightBookings.expireHolds();
  const cabin = f5.cabins[0];
  const held: any = await flightBookings.hold(
    { outboundFlightId: f5._id.toString(), outboundCabinId: cabin._id.toString(), adults: 1, children: 0, infants: 0 } as any,
    u7,
  );
  await flightBookings.addPassengers(
    {
      bookingId: held.id.toString(),
      passengers: [{ firstName: 'Nour', lastName: 'Ibrahim', type: PassengerType.ADULT, dateOfBirth: '1996-02-20', documentNumber: 'A7654321', extraBags: 0 }],
    } as any,
    u7,
  );
  await flightBookings.acceptPolicies(held.id.toString(), u7._id);
  const fresh = await Bookings.findById(held.id);
  log(`HOLD-F5 U7 hold on NA501 expires at ${fresh.holdExpiresAt.toISOString()} (10 minutes)`);

  try {
    const rates = await fx.getRates();
    log(`FX1 1 USD = ${rates.rates.EGP} EGP`);
  } catch (err: any) {
    log(`FX1 WARNING: ${err?.message}`);
  }

  console.log('\nDone.\n');
  await app.close();
}

main().catch((err) => {
  console.error('\nRE-APPLY FAILED:', err?.response ?? err?.message ?? err);
  console.error(err?.stack);
  process.exit(1);
});
