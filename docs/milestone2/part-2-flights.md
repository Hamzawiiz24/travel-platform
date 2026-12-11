# Milestone 2 - PART 2: Flights, flight bookings, payments + airline moderator dashboard

Requirement IDs: FLT-01 to FLT-30 (mandatory ones), PAY-01, PAY-02, PAY-03, GEN-06.
Start after the leader's foundation is merged (`git pull origin develop`). Until then you can do the backend change below.

## 0. Backend changes first (your Milestone 1 modules)
- `POST /api/payments` must return `{ paymentId, clientSecret, amount, currency }` so the frontend can use
  **Stripe Elements** (PAY-01: card details never reach our backend). Keep the webhook as the source of truth;
  `GET /api/payments/:id` re-checks the PaymentIntent and returns payment + booking status.
- `GET /api/airlines` (admin, paginated) so the admin can pick an airline for a moderator (ACC-13).
- Make sure the e-ticket data endpoint (`GET /api/flight-bookings/:id/e-ticket`) gives everything the ticket page needs.
Install in frontend: `@stripe/stripe-js @stripe/react-stripe-js`.

## 1. Shared payment components (P3 reuses them - build these early and merge)
- `src/components/payments/PolicyAcceptance.tsx` (PAY-02): loads `GET /api/bookings/:type/:id/policies`,
  shows them (airline: cancellation + baggage; hotel: cancellation + check-in/out), checkbox, calls
  `POST /api/bookings/:type/:id/accept-policies`; payment button disabled until accepted.
- `src/components/payments/StripePayment.tsx` (PAY-01): props `{ bookingType, bookingId, onConfirmed }`;
  calls `POST /api/payments`, renders `<Elements>` + `<CardElement>`/`<PaymentElement>`, `stripe.confirmCardPayment`,
  then polls `GET /api/payments/:id` until confirmed; shows errors and allows retry (`POST /api/payments/:id/retry`).
- `src/components/flights/FlightSearchForm.tsx`: reusable (props for default values + a `compact` mode for the home
  page search card, see `design/home.jpg`) - P1 uses it on the home page, P4 uses it for ITN-26.

Look: search results page like `design/search-results.jpg` (summary bar, filters sidebar, sort segmented control,
result cards with price column) - flights only, no "packages".

## 2. Public / user pages
| Route | Rendering | Requirements | Notes |
|---|---|---|---|
| `/flights` | Dynamic SSR (`searchParams`) | FLT-11, FLT-12, FLT-15, GEN-06 | form: from/to airport (`GET /api/airports`), departure date, optional return date (round trip), adults/children/infants, optional cabin; filters min/max price (error if min > max); sort by price / duration / departure. Results: airline, times in **each airport's local time**, duration, cabins with price + seats left. "No flights found" empty state. Pagination. |
| `/flights/[id]` | Dynamic SSR | FLT-17 | airline, flight number, airports, local times, duration, cabins (price, seats, baggage), cancellation policy; "Book" (guest -> login, ACC-10) |
| booking start | Client | FLT-22 | `POST /api/flight-bookings/hold` -> go to `/flights/book/[bookingId]` |
| `/flights/book/[bookingId]` | Dynamic SSR + Client | FLT-19, FLT-12, FLT-08, FLT-21, PAY-02, PAY-01, FLT-22 | `CountdownTimer` for the 10-minute hold (expired -> message + back to search). Step 1 passengers: full name, DOB, passport/ID; type checked from DOB (adult 12+, child 2-11, infant <2; >=1 adult; infants <= adults); extra bags per passenger up to the airline max. Step 2 summary with total (FLT-21). Step 3 `PolicyAcceptance`. Step 4 `StripePayment`. |
| confirmation | Client | FLT-23 | reference, details, link to e-ticket |
| `/bookings/flights` | Dynamic SSR | FLT-25 | tabs Upcoming / Past / Cancelled: reference, flight, date, passengers, cabin, status |
| `/bookings/flights/[id]` | Dynamic SSR | FLT-25, PAY-03, FLT-26 | full details, payment status, refund status (Pending/Refunded/Failed); Cancel: show refund amount from tiers -> ConfirmDialog -> cancel (blocked after departure) |
| `/bookings/flights/[id]/e-ticket` | Dynamic SSR | FLT-23 | printable ticket page + "Download PDF" (print stylesheet + `window.print()`, or a backend PDF) |

## 3. Airline moderator dashboard (`/moderator/airline`, `requireRole('airline_moderator')`, Dynamic SSR)
| Route | Requirements | Notes |
|---|---|---|
| `/moderator/airline` | FLT-01 | edit airline profile (name, code, logo upload: 1 logo, GEN-08) |
| `/moderator/airline/policies` | FLT-08, FLT-09 | extra-bag price + max extra bags; cancellation tiers (days-before-departure + refund %), add/remove rows |
| `/moderator/airline/flights` | FLT-03, FLT-30 | list own flights with status (Scheduled/Cancelled/Departed), pagination; "New flight" |
| `/moderator/airline/flights/new` | FLT-03, FLT-04 | flight number, airports, local departure/arrival date-times (entered in each airport's time zone), cabins (Economy / Premium Economy / Business / First, each once: seats, price, free bags, max kg) |
| `/moderator/airline/flights/[id]` | FLT-05, FLT-06, FLT-29 | edit times/prices/seats (show backend errors), cancel flight with ConfirmDialog, bookings list (reference, passengers, cabin, status), seats remaining per cabin, export passengers CSV |

Add your links to `src/lib/nav.ts`. Admin uses your `POST /api/airlines` to create airlines (P1 page).
