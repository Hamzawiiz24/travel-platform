# Part 2 – Airlines, Airports, Flights, Flight Bookings, Payments & Refunds

Owner: Person 2 · Modules: `airlines/`, `airports/`, `flights/`, `flight-bookings/`, `payments/`

## Endpoints

| Method | Path | Who | Requirement |
|---|---|---|---|
| POST | /api/airlines | admin | FLT-01 |
| GET | /api/airlines/:id | public | FLT-01 |
| PATCH | /api/airlines/:id | airline moderator (own airline) | FLT-01 |
| PUT | /api/airlines/:id/baggage-policy | airline moderator | FLT-04, FLT-08 |
| PUT | /api/airlines/:id/cancellation-policy | airline moderator | FLT-09 |
| GET | /api/airports | public | FLT-02 |
| GET | /api/flights/search | public | FLT-11, FLT-12, FLT-15 |
| POST | /api/flights | airline moderator | FLT-03, FLT-04 |
| GET | /api/flights/:id | public | FLT-17 |
| PATCH | /api/flights/:id | airline moderator | FLT-05 |
| POST | /api/flights/:id/cabins | airline moderator | FLT-04 |
| PATCH | /api/flights/:id/cabins/:cabinId | airline moderator | FLT-04, FLT-05 |
| POST | /api/flights/:id/cancel | airline moderator | FLT-06 |
| GET | /api/flights/:id/bookings | airline moderator | FLT-29 |
| GET | /api/flights/:id/passengers/export | airline moderator (CSV) | FLT-29 |
| POST | /api/flight-bookings/hold | user | FLT-22 |
| POST | /api/flight-bookings | user | FLT-19, FLT-21 |
| GET | /api/flight-bookings | user (own) | FLT-25 |
| GET | /api/flight-bookings/:id | user (own) | FLT-25 |
| GET | /api/flight-bookings/:id/refund-preview | user (own) | FLT-26 |
| POST | /api/flight-bookings/:id/cancel | user (own) | FLT-26, PAY-03 |
| GET | /api/flight-bookings/:id/e-ticket | user (own) | FLT-23 |
| GET | /api/bookings/:type/:id/policies | user (own) | PAY-02 |
| POST | /api/bookings/:type/:id/accept-policies | user (own) | PAY-02 |
| POST | /api/payments | user | PAY-01 |
| POST | /api/payments/:id/retry | user (own) | PAY-01 |
| GET | /api/payments/:id | user (own) | PAY-01 |
| POST | /api/payments/webhook | Stripe (signature verified, hidden in Swagger) | PAY-01 |
| GET | /api/refunds/:id | user (own) | PAY-03 |

## Design decisions

**Security (ACC-11).** Guards check the role (`JwtAuthGuard` + `RolesGuard`). Services check ownership:
`AirlinesService.assertOwnsAirline` (moderator must be assigned to *this* airline → 403) and
`getOwnedBooking` (`{ _id, user }` query → another user's booking returns 404, so its existence is not revealed).
The airline of a new flight is taken from the moderator's `assignedProvider`, never from the request body.

**Why the atomic `$inc` prevents overbooking (FLT-22).** A hold runs ONE `findOneAndUpdate` per flight leg:
filter `cabins: { $elemMatch: { _id: cabinId, availableSeats: { $gte: seats } } }`, update
`{ $inc: { 'cabins.$.availableSeats': -seats } }`. MongoDB applies a single-document update atomically, so the
check and the decrement cannot be separated: if two users race for the last seat, the second update no longer
matches and gets `null` → 409. Round trip: if the return leg fails, the outbound seats are given back.

**Hold lifecycle (FLT-22, GEN-11).** `held` (= Pending Payment, 10 min) → `confirmed` | `expired` | `cancelled`.
A cron job runs every minute: `release()` flips `held → expired` with the condition `{ status: 'held' }`, so only
one caller can win and seats are returned exactly once. An expiring hold also cancels its open Stripe PaymentIntent (PAY-01).

**Prices.** Computed only on the server. The cabin price and the airline policies are copied into the booking at
hold time, so later price/policy changes do not affect existing bookings (FLT-05). Adults and children pay the
fare and take a seat; infants pay 10% and take no seat; infants ≤ adults; type is checked against the date of birth
at departure (FLT-12). Extra bags: airline price × bags × number of segments (implementation decision).
One platform currency `usd` (PAY-04).

**Time zones (FLT-03, FLT-11, GEN-06).** Moderators enter local wall-clock times; `timezone.util.ts` converts them
to UTC with each airport's IANA zone using built-in `Intl` (no extra package, daylight saving handled). Search turns
the local departure date into the UTC range of that local day. Responses return both `timeUtc` and `timeLocal`.

**Stripe flow (PAY-01, PAY-02, PAY-03).**
1. `getPayableAmount` (server-side amount; throws if policies not accepted, passengers missing or hold expired).
2. Payment saved as `pending`; Stripe PaymentIntent created (metadata: paymentId, bookingType, bookingId).
3. In Swagger an optional `testPaymentMethod` (`pm_card_visa`, `pm_card_chargeDeclined`, …) confirms it on the server.
   Only Stripe's named test methods are accepted – card numbers can never reach the backend; no card data is stored.
4. The booking is confirmed ONLY when Stripe reports `succeeded`: via the signed webhook
   (`stripe.webhooks.constructEvent` on the raw body) or via a server-to-server `paymentIntents.retrieve`.
   `handleSucceeded` flips `pending → succeeded` atomically, so webhook + re-check confirm the booking only once.
5. Declined card → payment `failed`, hold kept, user may retry until the hold expires.
6. Paid but the hold already expired → automatic full refund.
7. Refunds: tier with the highest `daysBeforeDeparture` ≤ days left (no tier → 0%); `confirmed → cancelled` is
   atomic (no double refund); airline-cancelled flights refund 100% (FLT-06). Refund status: pending/refunded/failed.

**Booking-type registry.** Payments keeps a map `'flight' | 'hotel' → booking service` implementing the Part 0
contract (`getPolicies`, `acceptPolicies`, `getPayableAmount`, `confirm`, `release`). Booking modules register in
`onModuleInit`. This avoids circular module imports and lets Payments compile before the hotel module exists.
**Hotel bookings must add:** `this.paymentsService.registerBookingProvider('hotel', this);` in `onModuleInit`.

## How to test in Swagger (http://localhost:3000/api/docs)

1. Admin login → `POST /api/airlines` (201) → same code again (409).
2. Admin → `POST /api/admin/moderators` with `providerType: "airline"` + the airline id.
3. Moderator login → `PUT …/baggage-policy` on own airline (200) / other airline (403);
   `PUT …/cancellation-policy` with a duplicate threshold (400) / valid tiers (200, stored sorted).
4. Moderator → `POST /api/flights` DXB→CAI 09:30 local (201, `timeUtc` 05:30Z); duplicate (409).
5. Guest → `GET /api/flights/search?from=DXB&to=CAI&departureDate=…` (200); minPrice > maxPrice (400).
6. User → `POST /api/flight-bookings/hold` (201); more seats than exist (409).
7. `POST /api/flight-bookings` with passengers (wrong type for age → 400; valid → total).
8. `POST /api/payments` before accepting policies (400) → accept → `pm_card_chargeDeclined` (failed)
   → `POST /api/payments/:id/retry` with `pm_card_visa` (succeeded) → booking `confirmed` with reference → e-ticket.
9. `GET …/refund-preview` → `POST …/cancel` → `GET /api/refunds/:id`.

Local webhook testing: `stripe listen --forward-to localhost:3000/api/payments/webhook`, put the `whsec_…`
secret in `.env` as `STRIPE_WEBHOOK_SECRET`.

## Test status (honest)

**Tested in Swagger (real results):** airlines 201/409/404/401/403/400/200; moderator creation; flight creation with
correct UTC/local times; duplicate airports 400; hold 201; overbooking 409; moderator cannot book (403);
passenger type check 400; total 625 with extra bag; policies-not-accepted 400; declined card → failed;
retry → succeeded; booking confirmed (reference FL-HZHBRJ); e-ticket 200; hold expiry → expired.

**Unit tests (Jest, all passing):** refund tiers, passenger types, atomic hold query, seats returned exactly once,
payment confirmed only once / not without success, ownership 403, time-zone conversion incl. daylight saving.

**Not yet verified in Swagger:** cancel + refund, cancel flight, bookings per flight, CSV export,
`GET /api/airports`, round-trip booking, schedule-change notification, webhook via Stripe CLI.

## Known gaps / decisions to confirm
- FLT-23 asks for a PDF e-ticket; it is returned as JSON (no PDF package installed; adding one needs the leader).
- FLT-01/GEN-08 airline logo is a URL, not an uploaded image (needs Person 3's UploadsService).
- GEN-11 `Completed` status is not set automatically for flights after arrival.
- `GET /api/flight-bookings` is grouped (FLT-25) but not paginated.
- `backend/seed-data` currently holds mock CSVs; the official datasets must be used for evaluation.
