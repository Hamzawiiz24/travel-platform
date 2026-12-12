/**
 * FINAL EVALUATION SEED (also the RESET script).
 *
 *   cd backend
 *   npm run eval:seed -- 2026-12-13        (the evaluation date D)
 *
 * 1. Deletes every non-reference document (keeps countries, cities, airports,
 *    attractions and the seeded admin account).
 * 2. Re-creates every row of the evaluation Seed List (accounts, airlines, flights,
 *    hotels, rooms, bookings, itineraries, posts, reports, ...). Dates are relative to D.
 * 3. Every Confirmed / Completed booking is paid with a REAL Stripe test PaymentIntent
 *    (pm_card_visa). Future bookings go through the real booking + payment services.
 * 4. Writes backend/evaluation-output/evaluation-data.md (accounts list + notes for the TA).
 *
 * Running it again = the reset script: everything goes back to the starting state.
 * Time-sensitive rows (U4 lock, S1 inactive session, HOLD-F5) are re-created by
 * eval:reapply right before the slot.
 */
import * as bcrypt from 'bcryptjs';
import { randomInt, randomUUID } from 'crypto';
import { copyFileSync, mkdirSync, writeFileSync } from 'fs';
import { join } from 'path';
import { Types } from 'mongoose';
import Stripe from 'stripe';
import { ConfigService } from '@nestjs/config';
import { AuditService } from '../audit/audit.service';
import { AccountStatus, Role } from '../common/enums/role.enum';
import { FlightBookingsService } from '../flight-bookings/flight-bookings.service';
import { PassengerType } from '../flight-bookings/schemas/flight-booking.schema';
import { FlightsService } from '../flights/flights.service';
import { CabinClass } from '../flights/schemas/flight.schema';
import { localToUtc, utcToLocalDate, utcToLocalDateTime } from '../flights/utils/timezone.util';
import { FxService } from '../fx/fx.service';
import { HotelBookingsService } from '../hotel-bookings/hotel-bookings.service';
import { HotelsService } from '../hotels/hotels.service';
import { AvailabilityAction } from '../hotels/dto/availability.dto';
import { ItinerariesService } from '../itineraries/itineraries.service';
import { NotificationsService } from '../notifications/notifications.service';
import { PaymentsService } from '../payments/payments.service';
import { ReviewsService } from '../reviews/reviews.service';
import { DAY_MS, EMAILS, EVAL_PASSWORD, dayOf, log, model, openApp, readEvaluationDate, utcDay } from './eval-common';

const ASSETS_DIR = join(process.cwd(), 'seed-data', 'eval-assets');
const UPLOADS_DIR = join(process.cwd(), 'uploads');
const OUTPUT_DIR = join(process.cwd(), 'evaluation-output');
const REF_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

const TIERS_FLIGHT = [
  { daysBeforeDeparture: 7, refundPercent: 100 },
  { daysBeforeDeparture: 3, refundPercent: 50 },
  { daysBeforeDeparture: 1, refundPercent: 20 },
];
const TIERS_HOTEL = [
  { daysBeforeCheckIn: 7, refundPercent: 100 },
  { daysBeforeCheckIn: 3, refundPercent: 50 },
  { daysBeforeCheckIn: 1, refundPercent: 20 },
];

async function main() {
  const D = readEvaluationDate();
  const day = (n: number) => dayOf(D, n);
  console.log(`\nVoyage evaluation seed - evaluation date D = ${D}\n`);

  const { app, conn } = await openApp();
  const M = (name: string) => model(conn, name);
  const config = app.get(ConfigService);
  const stripeKey = config.get<string>('STRIPE_SECRET_KEY');
  if (!stripeKey) throw new Error('STRIPE_SECRET_KEY is missing in backend/.env');
  const stripe = new Stripe(stripeKey);

  const flightsService = app.get(FlightsService, { strict: false });
  const flightBookings = app.get(FlightBookingsService, { strict: false });
  const hotelsService = app.get(HotelsService, { strict: false });
  const hotelBookings = app.get(HotelBookingsService, { strict: false });
  const payments = app.get(PaymentsService, { strict: false });
  const reviews = app.get(ReviewsService, { strict: false });
  const itineraries = app.get(ItinerariesService, { strict: false });
  const fx = app.get(FxService, { strict: false });
  const notifications = app.get(NotificationsService, { strict: false });
  const audit = app.get(AuditService, { strict: false });

  const notes: string[] = [];
  const note = (line: string) => {
    notes.push(line);
    log(line);
  };

  // ======================================================================
  // 0. WIPE (= reset). Reference data and the admin account are kept.
  // ======================================================================
  console.log('0. Removing the previous evaluation data');
  const wipe = [
    'Airline', 'Flight', 'FlightBooking', 'Payment', 'Refund', 'Hotel', 'Room', 'RoomNight', 'HotelBooking',
    'Review', 'Itinerary', 'Activity', 'BudgetEntry', 'TransportCost', 'Post', 'Like', 'Comment', 'Report',
    'Notification', 'AuditLog',
  ];
  for (const name of wipe) await M(name).deleteMany({});
  await M('User').deleteMany({ role: { $ne: Role.ADMIN } });
  mkdirSync(UPLOADS_DIR, { recursive: true });
  mkdirSync(OUTPUT_DIR, { recursive: true });

  const admin = await M('User').findOne({ role: Role.ADMIN });
  if (!admin) throw new Error('No admin account - set ADMIN_EMAIL / ADMIN_PASSWORD in backend/.env and start the backend once');
  const cairo = await M('City').findOne({ cityId: 'cairo' });
  const luxor = await M('City').findOne({ cityId: 'luxor' });
  const lxr = await M('Airport').findOne({ iataCode: 'LXR' });
  if (!cairo || !luxor || !lxr) {
    throw new Error('Luxor (city "luxor" / airport LXR) is missing - start the backend once so it loads the new seed-data CSVs');
  }

  // ---------------- helpers ----------------
  const passwordHash = await bcrypt.hash(EVAL_PASSWORD, 10);

  /** Copies a picture from seed-data/eval-assets into uploads/ under a random name */
  const upload = (asset: string) => {
    const ext = asset.endsWith('.png') ? '.png' : '.jpg';
    const filename = `${randomUUID()}${ext}`;
    copyFileSync(join(ASSETS_DIR, asset), join(UPLOADS_DIR, filename));
    return { filename, url: `/uploads/${filename}` };
  };

  const ref = (prefix: string) => {
    let r = `${prefix}-`;
    for (let i = 0; i < 6; i++) r += REF_CHARS[randomInt(REF_CHARS.length)];
    return r;
  };

  const createUser = (name: string, email: string, extra: Record<string, unknown> = {}) =>
    M('User').create({
      name,
      email,
      passwordHash,
      role: Role.USER,
      status: AccountStatus.ACTIVE,
      termsAcceptedAt: new Date(),
      preferences: { currency: 'EGP', language: 'en' },
      ...extra,
    });

  /** Pays a held booking through the REAL payment service with a Stripe test card */
  const payHeld = async (type: 'flight' | 'hotel', bookingId: string, user: any) => {
    const result: any = await payments.createPayment(
      { bookingType: type, bookingId, testPaymentMethod: 'pm_card_visa' } as any,
      user,
    );
    if (result.status !== 'succeeded') {
      throw new Error(`Stripe payment for ${type} booking ${bookingId} did not succeed: ${result.failureReason}`);
    }
    return result;
  };

  /** Real Stripe test payment for a booking created directly (past trips) */
  const payDirect = async (type: 'flight' | 'hotel', bookingId: Types.ObjectId, user: any, amount: number) => {
    const intent = await stripe.paymentIntents.create({
      amount: Math.round(amount * 100),
      currency: 'egp',
      payment_method: 'pm_card_visa',
      confirm: true,
      automatic_payment_methods: { enabled: true, allow_redirects: 'never' },
      metadata: { bookingType: type, bookingId: bookingId.toString(), seed: 'evaluation' },
    });
    if (intent.status !== 'succeeded') throw new Error(`Stripe intent ${intent.id} is ${intent.status}`);
    // Created AFTER Stripe succeeded and already "succeeded", so a forwarded webhook changes nothing
    const payment = await M('Payment').create({
      user: user._id,
      bookingType: type,
      bookingId,
      amount,
      currency: 'egp',
      stripePaymentIntentId: intent.id,
      status: 'succeeded',
    });
    return payment;
  };

  const passenger = (first: string, last: string) => ({
    firstName: first,
    lastName: last,
    type: PassengerType.ADULT,
    dateOfBirth: '1995-04-12',
    documentNumber: `A${randomInt(10000000, 99999999)}`,
    extraBags: 0,
  });

  /** Hold -> passengers -> accept policies -> Stripe payment (the real booking flow) */
  const bookFlight = async (user: any, flight: any, cabinClass: CabinClass, pay = true) => {
    const cabin = flight.cabins.find((c: any) => c.class === cabinClass);
    const held: any = await flightBookings.hold(
      { outboundFlightId: flight._id.toString(), outboundCabinId: cabin._id.toString(), adults: 1, children: 0, infants: 0 } as any,
      user,
    );
    const id = held.id.toString();
    const [first, ...rest] = user.name.split(' ');
    await flightBookings.addPassengers({ bookingId: id, passengers: [passenger(first, rest.join(' ') || 'Traveler')] } as any, user);
    await flightBookings.acceptPolicies(id, user._id);
    if (pay) await payHeld('flight', id, user);
    return M('FlightBooking').findById(id);
  };

  /** Create reservation -> accept policies -> Stripe payment (the real booking flow) */
  const bookHotel = async (user: any, hotel: any, room: any, checkIn: string, checkOut: string, pay = true) => {
    const held: any = await hotelBookings.create(
      { hotelId: hotel._id.toString(), checkIn, checkOut, rooms: [{ roomId: room._id.toString(), adults: 2, childrenAges: [] }] } as any,
      user,
    );
    const id = held.id.toString();
    await hotelBookings.acceptPolicies(id, user._id);
    if (pay) await payHeld('hotel', id, user);
    return M('HotelBooking').findById(id);
  };

  // ======================================================================
  // 1. ACCOUNTS (A1, U1-U7, M1-M5) + extra travelers T1-T10 for reviews / posts
  // ======================================================================
  console.log('1. Accounts');
  const U1 = await createUser('Laila Hassan', EMAILS.U1, { phone: '+201001112223' });
  const U2 = await createUser('Omar Farouk', EMAILS.U2);
  const U3 = await createUser('Sara Nabil', EMAILS.U3, { status: AccountStatus.SUSPENDED });
  const U4 = await createUser('Karim Adel', EMAILS.U4);
  const U5 = await createUser('Mona Samir', EMAILS.U5);
  const U6 = await createUser('Youssef Tarek', EMAILS.U6);
  const U7 = await createUser('Nour Ibrahim', EMAILS.U7);
  const T: any[] = [];
  const tNames = ['Ahmed Ali', 'Hana Mostafa', 'Ziad Kamal', 'Farida Sherif', 'Mahmoud Reda', 'Salma Fathy',
    'Tamer Gamal', 'Dina Wael', 'Hossam Said', 'Rana Magdy'];
  for (let i = 0; i < tNames.length; i++) T.push(await createUser(tNames[i], `t${i + 1}.traveler@voyage.test`));
  await audit.log(admin._id, 'ACCOUNT_SUSPENDED', 'user', U3._id, { email: U3.email, reason: 'Evaluation seed (U3)' });
  await notifications.notify(U3._id, 'ACCOUNT_SUSPENDED', 'Your account has been suspended by an administrator.');
  // U4: 5 failed logins -> locked for 15 minutes (eval:reapply refreshes this right before the slot)
  await M('User').updateOne({ _id: U4._id }, { failedLoginAttempts: 0, lockUntil: new Date(Date.now() + 15 * 60000) });
  log('U1-U7 + T1-T10 created');

  // ======================================================================
  // 2. AIRLINES (AL1, AL2, AL4) + moderators M1, M2, M5
  // ======================================================================
  console.log('2. Airlines and airline moderators');
  const airlineData = (name: string, code: string, logoAsset: string) => ({
    name,
    code,
    logo: upload(logoAsset).url,
    isActive: true,
    baggagePolicy: { extraBagPrice: 200, maxExtraBagsPerPassenger: 2 },
    cancellationPolicy: { tiers: TIERS_FLIGHT },
  });
  const AL1 = await M('Airline').create(airlineData('Nile Air', 'NA', 'logo-al1.png'));
  const AL2 = await M('Airline').create(airlineData('Desert Star Airways', 'DS', 'logo-al2.png'));
  const AL4 = await M('Airline').create(airlineData('Pharaoh Wings', 'PW', 'logo-al4.png'));
  const moderator = (name: string, email: string, role: Role, type: 'airline' | 'hotel', id: Types.ObjectId) =>
    createUser(name, email, { role, assignedProvider: { type, id } });
  const M1 = await moderator('Nile Air Moderator', EMAILS.M1, Role.AIRLINE_MODERATOR, 'airline', AL1._id);
  const M2 = await moderator('Desert Star Moderator', EMAILS.M2, Role.AIRLINE_MODERATOR, 'airline', AL2._id);
  const M5 = await moderator('Pharaoh Wings Moderator', EMAILS.M5, Role.AIRLINE_MODERATOR, 'airline', AL4._id);
  for (const [a, m] of [[AL1, M1], [AL2, M2], [AL4, M5]] as any[]) {
    await audit.log(admin._id, 'AIRLINE_CREATED', 'airline', a._id, { name: a.name });
    await audit.log(admin._id, 'MODERATOR_CREATED', 'user', m._id, { email: m.email, providerType: 'airline', providerId: a._id });
  }

  // ======================================================================
  // 3. FLIGHTS F1-F11 (created through FlightsService: local time -> UTC)
  // ======================================================================
  console.log('3. Flights');
  const economy = (seats: number, price: number) => ({ class: CabinClass.ECONOMY, totalSeats: seats, price, freeBags: 1, maxBagWeightKg: 23 });
  const business = (seats: number, price: number) => ({ class: CabinClass.BUSINESS, totalSeats: seats, price, freeBags: 2, maxBagWeightKg: 32 });
  const createFlight = async (mod: any, flightNumber: string, from: string, to: string, dep: string, arr: string, cabins: any[]) => {
    const created: any = await flightsService.create(
      { flightNumber, departureAirport: from, arrivalAirport: to, departureLocal: dep, arrivalLocal: arr, cabins } as any,
      mod,
    );
    return M('Flight').findById(created.id ?? created._id);
  };
  const F1 = await createFlight(M1, 'NA101', 'CAI', 'LXR', `${day(5)}T08:00`, `${day(5)}T09:05`, [economy(60, 1000), business(12, 2000)]);
  const F2 = await createFlight(M1, 'NA102', 'LXR', 'CAI', `${day(9)}T18:00`, `${day(9)}T19:05`, [economy(60, 1000), business(12, 2000)]);
  const F3 = await createFlight(M1, 'NA301', 'CAI', 'DXB', `${day(6)}T14:00`, `${day(6)}T18:30`, [economy(1, 1500)]);
  const F4 = await createFlight(M1, 'NA401', 'CAI', 'DXB', `${day(5)}T10:00`, `${day(5)}T14:30`, [economy(40, 1000), business(8, 2000)]);
  const F5 = await createFlight(M1, 'NA501', 'CAI', 'JFK', `${day(10)}T11:00`, `${day(10)}T16:30`, [economy(50, 1200)]);
  const F7 = await createFlight(M1, 'NA701', 'DXB', 'LHR', `${day(7)}T09:30`, `${day(7)}T13:45`, [economy(50, 1000)]);
  const F8 = await createFlight(M2, 'DS801', 'DXB', 'CAI', `${day(6)}T08:00`, `${day(6)}T10:30`, [economy(50, 900)]);
  const F9 = await createFlight(M5, 'PW901', 'CAI', 'LHR', `${day(8)}T09:00`, `${day(8)}T13:00`, [economy(50, 1500)]);
  const F10 = await createFlight(M2, 'DS101', 'DXB', 'CAI', `${day(5)}T07:00`, `${day(5)}T09:30`, [economy(50, 900)]);
  const F11 = await createFlight(M2, 'DS102', 'CAI', 'DXB', `${day(8)}T16:00`, `${day(8)}T20:30`, [economy(50, 900)]);

  // F6: departed flight (past) - created directly because the API refuses past departures
  const cai = await M('Airport').findOne({ iataCode: 'CAI' });
  const cdg = await M('Airport').findOne({ iataCode: 'CDG' });
  const f6Dep = localToUtc(`${day(-10)}T07:00`, cai.timezone);
  const F6 = await M('Flight').create({
    airline: AL1._id,
    flightNumber: 'NA601',
    departureAirport: cai._id,
    arrivalAirport: cdg._id,
    departureTime: f6Dep,
    arrivalTime: localToUtc(`${day(-10)}T11:30`, cdg.timezone),
    departureLocalDate: utcToLocalDate(f6Dep, cai.timezone),
    status: 'departed',
    cabins: [{ ...economy(30, 1000), availableSeats: 29 }],
  });
  const dxb = await M('Airport').findOne({ iataCode: 'DXB' });
  const lhr = await M('Airport').findOne({ iataCode: 'LHR' });
  note(
    `F7 NA701 DXB (${dxb.timezone}) -> LHR (${lhr.timezone}): departs ${utcToLocalDateTime(F7.departureTime, dxb.timezone)} local = ` +
      `${F7.departureTime.toISOString()} UTC, arrives ${utcToLocalDateTime(F7.arrivalTime, lhr.timezone)} local = ${F7.arrivalTime.toISOString()} UTC`,
  );
  note(`EMPTY search: CDG -> HND on ${day(5)} has no flights`);

  // ======================================================================
  // 4. FLIGHT BOOKINGS FB1-FB7 (real hold + Stripe payment)
  // ======================================================================
  console.log('4. Flight bookings (real Stripe test payments)');
  const FB1 = await bookFlight(U1, F4, CabinClass.ECONOMY);
  const FB3 = await bookFlight(U2, F4, CabinClass.ECONOMY);
  const FB4 = await bookFlight(U6, F9, CabinClass.ECONOMY);
  const FB5 = await bookFlight(U2, F5, CabinClass.ECONOMY);
  // FB2: U1 booking cancelled 10 days before departure -> 100% Stripe refund (refund history)
  const FB2held = await bookFlight(U1, F2, CabinClass.ECONOMY);
  await flightBookings.cancel(FB2held._id.toString(), U1);
  // FB6: U1 past booking on the departed flight F6
  const FB6 = await M('FlightBooking').create({
    user: U1._id,
    outbound: { flight: F6._id, cabinId: F6.cabins[0]._id, cabinClass: 'economy', pricePerSeat: 1000, freeBags: 1, maxBagWeightKg: 23 },
    adults: 1,
    seats: 1,
    passengers: [{ ...passenger('Laila', 'Hassan'), dateOfBirth: new Date('1995-04-12T00:00:00Z') }],
    totalPrice: 1000,
    status: 'confirmed',
    reference: ref('FL'),
    policyAcceptedAt: new Date(f6Dep.getTime() - 20 * DAY_MS),
    baggagePolicy: AL1.baggagePolicy,
    cancellationPolicy: AL1.cancellationPolicy,
  });
  FB6.payment = (await payDirect('flight', FB6._id, U1, 1000))._id;
  await FB6.save();
  // FB7: U2 hold on the last seat of F3, PaymentIntent started but never paid -> expired, seat released
  const FB7held = await bookFlight(U2, F3, CabinClass.ECONOMY, false);
  await payments.createPayment({ bookingType: 'flight', bookingId: FB7held._id.toString() } as any, U2);
  await M('FlightBooking').updateOne({ _id: FB7held._id }, { holdExpiresAt: new Date(Date.now() - 11 * 60000) });
  await M('FlightBooking').collection.updateOne({ _id: FB7held._id }, { $set: { createdAt: new Date(Date.now() - 11 * 60000) } });
  await flightBookings.expireHolds();
  const FB7 = await M('FlightBooking').findById(FB7held._id);
  log(`FB1 ${FB1.reference}, FB2 cancelled, FB3 ${FB3.reference}, FB4 ${FB4.reference}, FB5 ${FB5.reference}, FB6 ${FB6.reference}, FB7 ${FB7.status}`);

  // ======================================================================
  // 5. HOTELS H1, H2, H4 + moderators M3, M4 + rooms R1-R8
  // ======================================================================
  console.log('5. Hotels and rooms');
  const H1 = await hotelsService.create(
    {
      name: 'Nile Corniche Hotel',
      description: 'A classic hotel on the Nile corniche in Garden City, ten minutes from Tahrir Square.',
      cityId: 'cairo',
      address: '12 Corniche El Nil, Garden City, Cairo',
      stars: 4,
      amenities: ['wifi', 'pool', 'breakfast', 'gym', 'airport shuttle'],
    } as any,
    admin,
  );
  const H2 = await hotelsService.create(
    { name: 'Garden City Inn', description: 'A small, quiet guesthouse.', cityId: 'cairo', address: '5 Kasr El Dobara, Garden City, Cairo', stars: 3, amenities: ['wifi', 'breakfast'] } as any,
    admin,
  );
  const H4 = await hotelsService.create(
    { name: 'Luxor Temple View', description: 'Rooms with a view of Luxor Temple.', cityId: 'luxor', address: 'Corniche El Nil, Luxor', stars: 4, amenities: ['wifi', 'pool', 'breakfast'] } as any,
    admin,
  );
  const M3 = await moderator('Nile Corniche Moderator', EMAILS.M3, Role.HOTEL_MODERATOR, 'hotel', H1._id);
  const M4 = await moderator('Garden City Inn Moderator', EMAILS.M4, Role.HOTEL_MODERATOR, 'hotel', H2._id);
  for (const [h, m] of [[H1, M3], [H2, M4]] as any[]) {
    await audit.log(admin._id, 'MODERATOR_CREATED', 'user', m._id, { email: m.email, providerType: 'hotel', providerId: h._id });
  }
  const policies = { checkInTime: '14:00', checkOutTime: '12:00', cancellationTiers: TIERS_HOTEL, otherRules: 'No smoking in the rooms. Pets are not allowed.' };
  await hotelsService.setPolicies(H1._id.toString(), policies as any, M3);
  await hotelsService.setPolicies(H2._id.toString(), policies as any, M4);
  await M('Hotel').updateOne(
    { _id: H4._id },
    { checkInTime: '14:00', checkOutTime: '12:00', 'policies.cancellation.tiers': TIERS_HOTEL, 'policies.otherRules': 'No smoking.' },
  );
  const hotelImage = (asset: string) => {
    const f = upload(asset);
    return { id: f.filename, url: f.url };
  };
  await M('Hotel').updateOne({ _id: H1._id }, { images: ['hotel-h1-1.jpg', 'hotel-h1-2.jpg', 'hotel-h1-3.jpg'].map(hotelImage) });
  await M('Hotel').updateOne({ _id: H2._id }, { images: [hotelImage('hotel-h2-1.jpg')] });
  await M('Hotel').updateOne({ _id: H4._id }, { images: [hotelImage('hotel-h4-1.jpg')] });

  const addRoom = async (hotel: any, mod: any, name: string, price: number, from = 1, to = 30) => {
    const room: any = await hotelsService.addRoom(
      hotel._id.toString(),
      { name, type: 'Double', beds: 1, maxOccupancy: 2, pricePerNight: price, amenities: ['tv', 'air conditioning'] } as any,
      mod,
    );
    await hotelsService.addAvailability(hotel._id.toString(), room._id.toString(), { from: day(from), to: day(to) } as any, mod);
    return M('Room').findById(room._id);
  };
  const R1 = await addRoom(H1, M3, '101', 1000);
  const R2 = await addRoom(H1, M3, '102', 1500);
  const R3 = await addRoom(H1, M3, '103', 1200);
  const R4 = await addRoom(H1, M3, '104', 1100);
  const R5 = await addRoom(H1, M3, '105', 1000);
  const R6 = await addRoom(H1, M3, '106', 2000);
  const R7 = await addRoom(H1, M3, '107', 2000);
  const R8 = await addRoom(H1, M3, '108', 900);
  // R5: blocked nights D+5 .. D+8
  await hotelsService.changeAvailability(H1._id.toString(), R5._id.toString(), { from: day(5), to: day(8), action: AvailabilityAction.BLOCK } as any, M3);
  // H2: two free rooms, occupancy 2, 800 per night
  await addRoom(H2, M4, '201', 800);
  await addRoom(H2, M4, '202', 800);
  // H4 (Luxor, no moderator): rooms created directly, bookable D+1 .. D+30
  for (const [name, price] of [['L1', 1300], ['L2', 1300]] as [string, number][]) {
    await M('Room').create({
      hotel: H4._id, name, type: 'Double', beds: 1, maxOccupancy: 2, pricePerNight: price, currency: 'egp',
      amenities: ['tv', 'balcony'], availability: [{ from: utcDay(D, 1), to: utcDay(D, 30) }],
    });
  }

  // ======================================================================
  // 6. HOTEL BOOKINGS HB1-HB6 + completed stays with 11 reviews (RV1)
  // ======================================================================
  console.log('6. Hotel bookings and reviews (real Stripe test payments)');
  const HB2 = await bookHotel(U1, H1, R1, day(20), day(22));
  const HB4 = await bookHotel(U2, H1, R8, day(5), day(6));
  const HB5 = await bookHotel(U2, H1, R4, day(6), day(7));
  const HB6held = await bookHotel(U1, H1, R2, day(15), day(16));
  await hotelBookings.cancel(HB6held._id.toString(), U1);
  // HB3: hold older than 10 minutes -> expired, rooms released, PaymentIntent cancelled
  const HB3held = await bookHotel(U2, H1, R3, day(25), day(26), false);
  await payments.createPayment({ bookingType: 'hotel', bookingId: HB3held._id.toString() } as any, U2);
  await M('HotelBooking').updateOne({ _id: HB3held._id }, { holdExpiresAt: new Date(Date.now() - 11 * 60000) });
  await hotelBookings.expireHolds();

  const H1doc = await M('Hotel').findById(H1._id);
  /** A finished stay in the past: Completed, paid with a real Stripe test payment, nights recorded */
  const pastStay = async (user: any, room: any, checkInOffset: number, nights: number) => {
    const checkIn = utcDay(D, checkInOffset);
    const checkOut = utcDay(D, checkInOffset + nights);
    const total = room.pricePerNight * nights;
    const booking = await M('HotelBooking').create({
      user: user._id,
      hotel: H1._id,
      rooms: [{ room: room._id, name: room.name, type: room.type, adults: 2, childrenAges: [], pricePerNight: room.pricePerNight, subtotal: total }],
      checkIn,
      checkOut,
      nights,
      adults: 2,
      children: 0,
      guests: 2,
      totalPrice: total,
      currency: 'egp',
      status: 'completed',
      policyAcceptedAt: new Date(checkIn.getTime() - 30 * DAY_MS),
      policySnapshot: { cancellationTiers: TIERS_HOTEL, checkInTime: H1doc.checkInTime, checkOutTime: H1doc.checkOutTime, otherRules: H1doc.policies?.otherRules ?? '' },
      reference: ref('HT'),
    });
    const nightDocs = [];
    for (let n = 0; n < nights; n++) {
      nightDocs.push({ room: room._id, hotel: H1._id, date: utcDay(D, checkInOffset + n), booking: booking._id, blocked: false });
    }
    await M('RoomNight').insertMany(nightDocs);
    booking.payment = (await payDirect('hotel', booking._id, user, total))._id;
    await booking.save();
    return booking;
  };
  const HB1 = await pastStay(U1, R7, -6, 2); // check-out D-4, no review yet
  const reviewers = [U5, ...T]; // 11 different users
  const ratings = [5, 4, 5, 3, 4, 5, 2, 4, 5, 3, 4];
  const reviewTexts = [
    'Lovely view of the Nile and very helpful staff.', 'Clean rooms, good breakfast.', 'Perfect location for walking along the corniche.',
    'Nice hotel but the wifi was slow.', 'Comfortable beds and quiet at night.', 'Excellent service from check-in to check-out.',
    'Room was smaller than expected.', 'Great pool area, would stay again.', 'Friendly staff and a beautiful terrace.',
    'Average experience, nothing special.', 'Good value for money in Garden City.',
  ];
  const reviewDocs: any[] = [];
  const reviewRooms = [R2, R3, R6, R8];
  for (let i = 0; i < reviewers.length; i++) {
    // R6 must stay "never reserved", so skip it
    const room = reviewRooms[i % reviewRooms.length] === R6 ? R4 : reviewRooms[i % reviewRooms.length];
    const stay = await pastStay(reviewers[i], room, -60 + i * 4, 2);
    const review: any = await reviews.create(stay._id.toString(), { rating: ratings[i], comment: reviewTexts[i] } as any, reviewers[i]);
    await M('Review').collection.updateOne({ _id: review._id }, { $set: { createdAt: utcDay(D, -56 + i * 4), updatedAt: utcDay(D, -56 + i * 4) } });
    reviewDocs.push(review);
  }
  log(`HB1 ${HB1.reference} (completed), HB2 ${HB2.reference}, HB4 ${HB4.reference}, HB5 ${HB5.reference}, HB6 cancelled, HB3 expired, ${reviewDocs.length} reviews on H1`);

  // ======================================================================
  // 7. ITINERARIES I1-I7 + FX cache
  // ======================================================================
  console.log('7. Itineraries');
  const cityDoc = { cairo, luxor };
  const makeDays = (cities: ('cairo' | 'luxor')[], notesFor: (i: number) => string) =>
    cities.map((c, i) => ({ _id: new Types.ObjectId(), order: i, city: cityDoc[c]._id, cityId: c, notes: notesFor(i) }));
  const createItinerary = (owner: any, data: Record<string, unknown>) =>
    M('Itinerary').create({ owner: owner._id, countries: ['EG'], isPublic: false, ...data });
  const activity = (it: any, dayId: Types.ObjectId, data: Record<string, unknown>) =>
    M('Activity').create({ itinerary: it._id, dayId, ...data });
  const budget = (it: any, dayId: Types.ObjectId, category: string, amount: number, currency = 'EGP', description = '') =>
    M('BudgetEntry').create({ itinerary: it._id, dayId, category, amount, currency, description });
  const transport = (it: any, dayId: Types.ObjectId, from: any, to: any, amount: number, mode = 'train') =>
    M('TransportCost').create({ itinerary: it._id, dayId, mode, fromCity: from._id, fromCityId: from.cityId, toCity: to._id, toCityId: to.cityId, amount, currency: 'EGP' });
  const giza = await M('Attraction').findOne({ attractionId: 'att-1' });

  // I1: U1 private, Egypt, start D+5, 4 days Cairo, Cairo, Luxor, Luxor
  const I1 = await createItinerary(U1, {
    title: 'Cairo and Luxor in 4 days',
    description: 'Pyramids, the Egyptian Museum and the temples of Luxor.',
    startDate: utcDay(D, 5),
    days: makeDays(['cairo', 'cairo', 'luxor', 'luxor'], (i) => ['Arrive and see the pyramids', 'Museum day', 'Train to Luxor, east bank', 'West bank and Valley of the Kings'][i]),
  });
  const i1Acts = ['Giza Pyramids and Sphinx', 'Egyptian Museum', 'Karnak Temple', 'Valley of the Kings'];
  for (let i = 0; i < 4; i++) {
    await activity(I1, I1.days[i]._id, { name: i1Acts[i], time: '09:00', attraction: i === 0 ? giza?._id ?? null : null });
  }
  // I2: U1 PUBLIC, title contains "Nile", 5 days, activities with images, budget + transport
  const I2 = await createItinerary(U1, {
    title: 'Nile highlights: Cairo to Luxor',
    description: 'Five relaxed days from Cairo to Luxor with a Nile felucca ride.',
    startDate: utcDay(D, 10),
    isPublic: true,
    days: makeDays(['cairo', 'cairo', 'cairo', 'luxor', 'luxor'], (i) => `Day ${i + 1} on the Nile trip`),
  });
  const i2Acts = ['Felucca ride on the Nile', 'Khan el-Khalili bazaar', 'Coptic Cairo walk', 'Luxor Temple at sunset', 'Hot-air balloon over the West Bank'];
  for (let i = 0; i < 5; i++) {
    const img = upload(['photo-cairo.jpg', 'photo-paris.jpg', 'photo-dubai.jpg', 'photo-riyadh.jpg', 'photo-tokyo.jpg'][i]);
    await activity(I2, I2.days[i]._id, { name: i2Acts[i], time: '10:00', cost: 300 + i * 100, currency: 'EGP', images: [img] });
    await budget(I2, I2.days[i]._id, 'food', 400);
    await budget(I2, I2.days[i]._id, 'accommodation', 1500);
  }
  await transport(I2, I2.days[3]._id, cairo, luxor, 900, 'train');
  // I3: U1 PUBLIC, exactly 60 days (disposable), cloned by U2 (I3c)
  const I3 = await createItinerary(U1, {
    title: 'Sixty days across Egypt',
    description: 'A long slow trip between Cairo and Luxor.',
    startDate: utcDay(D, 15),
    isPublic: true,
    days: makeDays(Array.from({ length: 60 }, (_, i) => (Math.floor(i / 10) % 2 === 0 ? 'cairo' : 'luxor')), (i) => `Day ${i + 1}`),
  });
  await activity(I3, I3.days[0]._id, { name: 'Arrival walk on the corniche', time: '17:00' });
  const I3c: any = await itineraries.clone(I3._id.toString(), U2);
  // I4: U1 private budget test - food 500, accommodation 2000, local transport 300, activity 700, intercity 1000 = 4500 EGP
  const I4 = await createItinerary(U1, {
    title: 'Budget check trip',
    startDate: utcDay(D, 12),
    days: makeDays(['cairo', 'luxor'], () => ''),
  });
  await budget(I4, I4.days[0]._id, 'food', 500, 'EGP', 'Meals');
  await budget(I4, I4.days[0]._id, 'accommodation', 2000, 'EGP', 'Hotel night');
  await budget(I4, I4.days[0]._id, 'local_transport', 300, 'EGP', 'Taxis');
  await activity(I4, I4.days[0]._id, { name: 'Pyramids entry ticket', cost: 700, currency: 'EGP' });
  await transport(I4, I4.days[1]._id, cairo, luxor, 1000, 'train');
  // I5: U1 private mixed currency - food 1000 EGP + activity 50 USD
  const I5 = await createItinerary(U1, { title: 'Mixed currency trip', startDate: utcDay(D, 14), days: makeDays(['cairo'], () => '') });
  await budget(I5, I5.days[0]._id, 'food', 1000, 'EGP', 'Meals');
  await activity(I5, I5.days[0]._id, { name: 'Sound and light show', cost: 50, currency: 'USD' });
  // I6: U5 public, I7: U2 public (reported in REP4)
  const I6 = await createItinerary(U5, { title: 'Weekend in Luxor', isPublic: true, startDate: utcDay(D, 20), days: makeDays(['luxor', 'luxor'], () => 'Temples') });
  const I7 = await createItinerary(U2, { title: 'Cairo food tour', isPublic: true, startDate: utcDay(D, 21), days: makeDays(['cairo', 'cairo'], () => 'Street food') });
  await activity(I6, I6.days[0]._id, { name: 'Karnak Temple', time: '08:00' });
  await activity(I7, I7.days[0]._id, { name: 'Koshary lunch downtown', time: '13:00' });

  // FX1: today's rates cached in the database (EGP, USD, ...)
  try {
    const rates = await fx.getRates();
    note(`FX1 rates cached: 1 USD = ${rates.rates.EGP} EGP (rate date ${new Date(rates.rateDate).toISOString().slice(0, 10)})`);
  } catch (err: any) {
    note(`WARNING FX1: could not fetch exchange rates (${err?.message}) - check FXRATES_API_KEY and run eval:reapply later`);
  }

  // ======================================================================
  // 8. BLOG: P1-P16, comments C1-C3, likes, reports REP1-REP4
  // ======================================================================
  console.log('8. Blog posts, comments, likes and reports');
  const createPost = (author: any, data: Record<string, unknown>) =>
    M('Post').create({ author: author._id, status: 'published', publishedAt: new Date(), tags: [], images: [], ...data });
  const P1 = await createPost(U1, {
    title: 'Draft: what to eat in Cairo', body: 'Koshary, ful and taameya - my notes so far.',
    tags: ['egypt', 'food'], status: 'draft', publishedAt: null, images: [upload('photo-cairo.jpg')],
  });
  const P2 = await createPost(U1, {
    title: 'Sailing the Nile in Luxor and Aswan',
    body: 'Three days on a felucca between temples. Bring a hat, sunscreen and cash for tips.',
    tags: ['egypt', 'nile'], images: [upload('photo-cairo.jpg'), upload('post-1.png')], publishedAt: utcDay(D, -3),
  });
  const P3 = await createPost(U2, { title: 'A morning in Old Cairo', body: 'Churches, the Ben Ezra synagogue and the best coffee nearby.', tags: ['cairo'], publishedAt: utcDay(D, -5) });
  // P4-P14: 11 posts with "Luxor" by different users, distinct scores, P13 and P14 same score, different dates
  const luxorAuthors = [...T, U7];
  const scores = [10, 9, 8, 7, 6, 5, 4, 3, 2, 1, 1];
  const luxorPosts: any[] = [];
  for (let i = 0; i < 11; i++) {
    luxorPosts.push(
      await createPost(luxorAuthors[i], {
        title: `Luxor tip ${i + 4}: ${['Karnak at sunrise', 'West Bank by bike', 'Balloon ride', 'Valley of the Kings', 'Luxor Museum', 'Felucca at sunset', 'Hatshepsut temple', 'Banana island', 'Local markets', 'Avenue of Sphinxes', 'Medinet Habu'][i]}`,
        body: `My favourite thing to do in Luxor: ${['go early', 'rent a bike', 'book the first flight', 'buy the combined ticket', 'visit in the evening', 'bargain politely', 'avoid midday heat', 'take the local ferry', 'try fresh juice', 'walk the whole avenue', 'skip the crowds'][i]}.`,
        tags: ['luxor', 'egypt'],
        publishedAt: utcDay(D, -30 + i),
      }),
    );
  }
  const P5 = luxorPosts[1];
  const P6 = luxorPosts[2];
  const P15 = await createPost(U5, { title: 'Two days in Luxor', body: 'Short trip notes from Luxor.', tags: ['luxor'], publishedAt: utcDay(D, -8) });
  const P16 = await createPost(U6, { title: 'First time in Cairo', body: 'Everything I wish I knew before arriving.', tags: ['cairo'], publishedAt: utcDay(D, -9) });

  // likes: score of each Luxor post = number of likes (all different users)
  const likers = [U1, U2, U5, U6, ...T];
  for (let i = 0; i < luxorPosts.length; i++) {
    const post = luxorPosts[i];
    const pool = likers.filter((u) => !u._id.equals(post.author));
    const n = scores[i];
    for (let k = 0; k < n; k++) await M('Like').create({ post: post._id, user: pool[k]._id });
    await M('Post').updateOne({ _id: post._id }, { likesCount: n, commentsCount: 0, score: n });
  }
  const comment = async (post: any, author: any, content: string) => {
    const c = await M('Comment').create({ post: post._id, author: author._id, content });
    await M('Post').updateOne({ _id: post._id }, { $inc: { commentsCount: 1, score: 1 } });
    return c;
  };
  // C1 + L1: U2 comment and like on P2; U5 comment on P2; C2 (reported) on P2; C3 (not reported) on P3
  const C1 = await comment(P2, U2, 'Great tips, we are going next month!');
  await M('Like').create({ post: P2._id, user: U2._id });
  await M('Post').updateOne({ _id: P2._id }, { $inc: { likesCount: 1, score: 1 } });
  await comment(P2, U5, 'Did you book the felucca in advance?');
  const C2 = await comment(P2, T[2], 'This post is useless, stop spamming.');
  const C3 = await comment(P3, T[4], 'Which coffee shop exactly?');

  // REP1-REP4: open reports by different users
  const report = (reporter: any, targetType: string, targetId: Types.ObjectId, targetOwner: Types.ObjectId, reason: string) =>
    M('Report').create({ reporter: reporter._id, targetType, targetId, targetOwner, reason, status: 'open' });
  const REP1 = await report(U2, 'post', P5._id, P5.author, 'Looks like advertising for a tour company.');
  const REP2 = await report(U1, 'comment', C2._id, T[2]._id, 'Rude comment.');
  const REP3 = await report(U7, 'review', reviewDocs[6]._id, reviewDocs[6].user, 'This review seems fake.');
  const REP4 = await report(T[0], 'itinerary', I7._id, U2._id, 'Copied from another website.');

  // ======================================================================
  // 9. NOTIFICATIONS for U1 (confirmation + cancellation/refund already exist) + schedule change
  // ======================================================================
  console.log('9. Notifications');
  await notifications.notify(
    U1._id,
    'SCHEDULE_CHANGE',
    `Schedule change: flight NA401 CAI -> DXB on ${day(5)} now departs at 10:00 local time. Your booking ${FB1.reference} is still valid.`,
    `/flight-bookings/${FB1._id}`,
  );
  await M('Notification').updateMany({ user: U1._id }, { read: false });

  // ======================================================================
  // 10. Output for the team / TA
  // ======================================================================
  const adminEmail = admin.email;
  const rows: [string, string, string][] = [
    ['A1 Admin', adminEmail, '(ADMIN_PASSWORD in backend/.env)'],
    ['U1 Traveler - main', EMAILS.U1, EVAL_PASSWORD],
    ['U2 Traveler - second', EMAILS.U2, EVAL_PASSWORD],
    ['U3 Suspended traveler', EMAILS.U3, EVAL_PASSWORD],
    ['U4 Locked traveler', EMAILS.U4, EVAL_PASSWORD],
    ['U5 Disposable traveler', EMAILS.U5, EVAL_PASSWORD],
    ['U6 Traveler for suspension', EMAILS.U6, EVAL_PASSWORD],
    ['U7 Traveler for admin reset', EMAILS.U7, EVAL_PASSWORD],
    ['M1 Airline moderator (Nile Air - AL1)', EMAILS.M1, EVAL_PASSWORD],
    ['M2 Airline moderator (Desert Star - AL2)', EMAILS.M2, EVAL_PASSWORD],
    ['M3 Hotel moderator (Nile Corniche - H1)', EMAILS.M3, EVAL_PASSWORD],
    ['M4 Hotel moderator (Garden City Inn - H2)', EMAILS.M4, EVAL_PASSWORD],
    ['M5 Airline moderator (Pharaoh Wings - AL4)', EMAILS.M5, EVAL_PASSWORD],
    ['T1-T10 Extra travelers (reviews, posts)', 't1.traveler@voyage.test ... t10.traveler@voyage.test', EVAL_PASSWORD],
  ];
  const md = [
    `# Voyage - final evaluation data (D = ${D})`,
    '',
    `Seeded at ${new Date().toISOString()}. Platform currency: EGP.`,
    '',
    '## Accounts',
    '',
    '| Seed ID | Email | Password |',
    '|---|---|---|',
    ...rows.map(([a, b, c]) => `| ${a} | ${b} | ${c} |`),
    '',
    'Prepare for live steps (not seeded): NEW-MOD email `new.moderator@voyage.test` / temp password `TempPass2026`,',
    'live registration email `new.traveler@voyage.test`, AL3 "Sky Lotus Airlines" code `SL`, H3 "Aswan Riverside Hotel" (Aswan is not an',
    'official city - use city `luxor`, address "Corniche Street"), files in `eval-test-files/`.',
    '',
    '## Flights',
    '',
    `- F1 NA101 CAI -> LXR ${day(5)} 08:00 local, Economy 1,000 (1 bag 23 kg) / Business 2,000`,
    `- F2 NA102 LXR -> CAI ${day(9)} 18:00 local`,
    `- F3 NA301 CAI -> DXB ${day(6)} 14:00 local, exactly 1 Economy seat`,
    `- F4 NA401 CAI -> DXB ${day(5)} 10:00 local (FB1 U1 ${FB1.reference}, FB3 U2 ${FB3.reference})`,
    `- F5 NA501 CAI -> JFK ${day(10)} 11:00 local (FB5 U2 ${FB5.reference}, HOLD-F5 by U7 via eval:reapply)`,
    `- F6 NA601 CAI -> CDG ${day(-10)} (departed, FB6 U1 ${FB6.reference})`,
    `- F8 DS801 DXB -> CAI ${day(6)} (AL2)`,
    `- F9 PW901 CAI -> LHR ${day(8)} (AL4, FB4 U6 ${FB4.reference})`,
    `- F10 DS101 DXB -> CAI ${day(5)}, F11 DS102 CAI -> DXB ${day(8)} (AL2, itinerary flight search)`,
    '',
    '## Hotels',
    '',
    `- H1 Nile Corniche Hotel (Cairo, M3): rooms 101-108. HB2 U1 room 101 ${day(20)}-${day(22)} ${HB2.reference}; HB4 U2 room 108 ${day(5)}-${day(6)} ${HB4.reference} (cancel -> 450 refund); HB5 U2 room 104 ${day(6)}-${day(7)} ${HB5.reference}; HB1 U1 room 107 completed ${HB1.reference}; room 105 blocked ${day(5)}-${day(8)}; room 106 never reserved`,
    `- H2 Garden City Inn (Cairo, M4): rooms 201, 202, 800/night, no reviews`,
    `- H4 Luxor Temple View (Luxor): rooms L1, L2 free ${day(7)}-${day(9)}`,
    '',
    '## Itineraries',
    '',
    `- I1 "${I1.title}" (U1 private), I2 "${I2.title}" (U1 public), I3 "${I3.title}" (U1 public, 60 days; U2 clone ${I3c?.id ?? I3c?._id ?? ''})`,
    `- I4 "${I4.title}" total 4,500 EGP, I5 "${I5.title}" (1,000 EGP + 50 USD), I6 "${I6.title}" (U5), I7 "${I7.title}" (U2, reported)`,
    '- FXF: set `FX_SIMULATE_FAILURE=true` in backend/.env and restart the backend to make the FXRatesAPI call fail',
    '',
    '## Blog and reports',
    '',
    `- P1 draft and P2 "${P2.title}" by U1; P3 by U2; P4-P14 "Luxor tip ..." (search "Luxor", tag luxor); P15 by U5; P16 by U6`,
    `- REP1 post "${P5.title}", REP2 comment on P2, REP3 a review on H1, REP4 itinerary "${I7.title}"`,
    `- MOD1 (not reported): post "${P6.title}" and the comment "Which coffee shop exactly?" on P3`,
    '',
    '## Notes',
    '',
    ...notes.map((n) => `- ${n}`),
    '',
  ].join('\n');
  writeFileSync(join(OUTPUT_DIR, 'evaluation-data.md'), md, 'utf8');

  void C1; void C3; void REP1; void REP2; void REP3; void REP4; void P1; void P15; void P16; void F1; void F8; void F10; void F11; void R5; void R6; void HB3held;
  console.log(`\nDone. Accounts and notes: backend/evaluation-output/evaluation-data.md`);
  console.log(`Next: right before the slot run  npm run eval:reapply -- ${D}\n`);
  await app.close();
}

main().catch((err) => {
  console.error('\nSEED FAILED:', err?.response ?? err?.message ?? err);
  console.error(err?.stack);
  process.exit(1);
});
