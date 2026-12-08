# Milestone 2 - PART 3: Hotels, hotel bookings, reviews + hotel moderator dashboard

Requirement IDs: HTL-01 to HTL-24 (mandatory ones), GEN-08, GEN-09 (report a review).
Start after the leader's foundation is merged. Payment UI comes from P2 (`PolicyAcceptance`, `StripePayment`);
build your pages first and plug payment in when P2 merges it.

## 0. Backend changes first (your Milestone 1 modules)
- A hotel list endpoint for the admin (e.g. `GET /api/hotels?all=true` admin-only, or `GET /api/admin/hotels`),
  paginated, so the admin can pick a hotel for a moderator (ACC-13) and see provider status.
- Check that `GET /api/hotels/:id/rooms/available` returns everything the room picker needs (type, beds,
  max occupancy, price per night, total stay price).
- Hotel bookings must follow the shared payment flow (P2's `POST /api/payments` returns a Stripe `clientSecret`).

## 1. Shared component (P4 reuses it)
- `src/components/hotels/HotelSearchForm.tsx`: reusable with default values (city, dates, guests, rooms) + a `compact`
  mode for the home page search card - P1 uses it on the home page, P4 uses it for ITN-25.

Look: search results like `design/search-results.jpg` (summary bar, filters sidebar, sort control, cards with hotel
photo, stars, rating, and a price column); hotel details page with a photo gallery and rooms as cards.

## 2. Public / user pages
| Route | Rendering | Requirements | Notes |
|---|---|---|---|
| `/hotels` | Dynamic SSR (`searchParams`) | HTL-11, HTL-12 | city **or** country (from `/api/reference/cities` / `/countries`), check-in, check-out, guests, rooms (default 1); validation: check-out after check-in, check-in not in the past; filters min/max price per night, min rating; sort by price or rating; empty state; pagination |
| `/hotels/[id]` | Dynamic SSR | HTL-02, HTL-15, HTL-24 | profile, photos gallery, amenities, check-in/out times, cancellation policy, average rating + number of ratings, reviews newest first (paginated); when dates are given: available rooms (type, beds, max occupancy, price/night, total) with multi-select -> Book (guest -> login, ACC-10) |
| `/hotels/[id]/book` | Client | HTL-16, HTL-18 | selected rooms; assign adults and children (ages 0-17) per room; >= 1 adult; no room over its max occupancy; total = sum(nights x price); "Continue" holds all rooms together (`POST /api/hotel-bookings`) -> `/hotels/book/[bookingId]` |
| `/hotels/book/[bookingId]` | Dynamic SSR + Client | HTL-18, PAY-02, PAY-01, HTL-17 | `CountdownTimer` (10 min hold); summary; `PolicyAcceptance` (type `hotel`); `StripePayment`; confirmation with reference |
| `/bookings/hotels` | Dynamic SSR | HTL-20 | tabs Upcoming / Past / Cancelled: reference, hotel, rooms, dates, guests, total, status |
| `/bookings/hotels/[id]` | Dynamic SSR | HTL-20, HTL-21, PAY-03, HTL-23 | details, payment + refund status; Cancel (before check-in) shows refund from tiers -> ConfirmDialog; for **Completed** stays: write review (rating 1-5, text max 1000), edit, delete (ConfirmDialog) |
| report review | Client | GEN-09 | "Report" button on reviews -> reason -> `POST /api/reports` (type `review`, once per item) |

## 3. Hotel moderator dashboard (`/moderator/hotel`, `requireRole('hotel_moderator')`, Dynamic SSR)
| Route | Requirements | Notes |
|---|---|---|
| `/moderator/hotel` | HTL-01, HTL-09 | edit profile (name, address, city/country, description, star class, amenities), photos (max 5, GEN-08), check-in/out times |
| `/moderator/hotel/policies` | HTL-10 | cancellation tiers (days-before-check-in + refund %) |
| `/moderator/hotel/rooms` | HTL-03, HTL-05, HTL-06 | list rooms; add/edit (number/name unique, type, beds, max occupancy, price); deactivate; delete only if never reserved (show backend error) with ConfirmDialog |
| `/moderator/hotel/rooms/[roomId]` | HTL-04, HTL-05, HTL-06 | bookable date ranges (non-overlapping), blocked ranges; rejected if overlapping Confirmed/Pending reservations |
| `/moderator/hotel/availability` | HTL-08 | per-room status for a chosen date range: Available / Booked (with reference) / Blocked (calendar or table) |
| `/moderator/hotel/reservations` | HTL-22 | guest, dates, status, pagination |

Add your links to `src/lib/nav.ts`. Admin uses your `POST /api/hotels` to create hotels (P1 page).
