# Voyage - Travel Planning and Booking Platform

Software Project I (GIU, Winter 2026). One platform to search and book flights and hotels with Stripe test
payments, plan day-by-day itineraries with a live multi-currency budget, and share travel stories in a
community blog.

| Part | Area |
|---|---|
| Part 1 (team leader) | Foundation, authentication, accounts, notifications, admin dashboard, home page |
| Part 2 | Flights, flight bookings, Stripe payments and refunds |
| Part 3 | Hotels, rooms, hotel bookings, reviews, image uploads |
| Part 4 | Itineraries, FX budget, public itineraries, blog, content reports |

## Tech stack
- **Backend:** NestJS 11, MongoDB Atlas (Mongoose 8), JWT in httpOnly cookies, Stripe (test mode), Swagger
- **Frontend:** Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4, lucide-react, Stripe Elements

## Repository structure





## Prerequisites
- Node.js 20+ and npm
- A MongoDB Atlas connection string, a JWT secret and Stripe **test** keys (ask the team leader - never commit them)

## 1. Backend
```bash
cd backend
npm install
```
Copy `.env.example` (repo root) to `backend/.env` and fill in:

| Variable | Meaning |
|---|---|
| `MONGODB_URI` | MongoDB Atlas connection string |
| `JWT_SECRET` | secret used to sign the session tokens |
| `JWT_EXPIRES_IN` | access token lifetime in seconds |
| `STRIPE_SECRET_KEY` | Stripe test secret key (`sk_test_...`) |
| `STRIPE_WEBHOOK_SECRET` | optional, from `stripe listen` (see Payments) |
| `FXRATES_API_KEY` | exchange-rate API key (itinerary budgets) |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | the administrator account created on startup |
| `PORT` | `3000` |

```bash
npm run start:dev
```
- API: http://localhost:3000/api
- Swagger: http://localhost:3000/api/docs
- On startup the reference data (countries, cities, airports, attractions from `backend/seed-data`) and the
  admin account are seeded automatically.

## 2. Frontend
```bash
cd frontend
npm install
```
Copy `frontend/.env.example` to `frontend/.env.local`:

| Variable | Meaning |
|---|---|
| `BACKEND_URL` | `http://localhost:3000` |
| `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` | Stripe test publishable key (`pk_test_...`) |

```bash
npm run dev
```
Open http://localhost:3001. The backend must be running.

The browser only talks to the frontend: `/api/*` and `/uploads/*` are rewritten to the backend
(`next.config.ts`), so the httpOnly session cookies work on the same origin.

## 3. Accounts for testing
| Role | How to get one |
|---|---|
| Administrator | `ADMIN_EMAIL` / `ADMIN_PASSWORD` from `backend/.env` (seeded) |
| Traveler | Register at `/register` |
| Airline / hotel moderator | Admin -> Airlines and hotels (create the provider) -> New moderator. The moderator signs in with the temporary password and must choose a new one. |

## 4. Payments (Stripe test mode)
- Card `4242 4242 4242 4242`, any future expiry date, any CVC. A declined card: `4000 0000 0000 0002`.
- Card data goes directly to Stripe; the backend confirms the booking from the Stripe webhook.
- Without a webhook (normal on localhost) the payment page polls `GET /api/payments/:id`, which re-checks the
  payment with Stripe, so bookings are still confirmed.
- Optional webhook: `stripe listen --forward-to localhost:3000/api/payments/webhook` and put the printed
  `whsec_...` in `STRIPE_WEBHOOK_SECRET`.

## 5. Main features by role
- **Guest:** search flights and hotels, browse public itineraries and the blog, register.
- **Traveler:** book flights (passengers, baggage) and hotels with a 10-minute hold, accept policies, pay
  with Stripe, cancel with refund rules, review hotels after the stay, build itineraries with activities,
  flights, hotels and a budget in any currency, clone public itineraries, write blog posts, like, comment
  and report content, in-app notifications, profile and password management, account deactivation.
- **Airline moderator:** manage the airline profile, baggage and cancellation policies, flights and
  cabins, view bookings.
- **Hotel moderator:** manage the hotel profile, photos, policies, rooms and availability, view
  reservations.
- **Administrator:** manage accounts (search, suspend, reactivate, reset password), create moderators,
  create and deactivate airlines and hotels, inspect all bookings, moderate reported content, audit log.

## 6. Rendering strategies (frontend)
| Page type | Strategy | Examples |
|---|---|---|
| Public content that changes slowly | ISR (`revalidate`) | home page, blog post, author page, public itinerary |
| Search and personal data | Dynamic SSR (cookies forwarded) | flight/hotel search, bookings, account, notifications, admin and moderator dashboards |
| Forms and editors | SSR shell + Client Components | itinerary and post editors, booking steps, login/register |
| Small interactive parts | Client Components | likes, comments, notification bell, payment form |

## 7. Security
- Access and refresh tokens live only in httpOnly, Secure, SameSite=Lax cookies; JavaScript never sees them.
  The session ends after 30 minutes of inactivity (refresh token, 7 days max).
- Passwords are hashed with bcrypt; failed logins lock the account temporarily.
- Every protected endpoint is checked by `JwtAuthGuard` + `RolesGuard` on the backend; the frontend route
  protection (`src/proxy.ts`) is only for user experience.
- Administrative actions are written to the audit log.
- Secrets are only in `backend/.env` and `frontend/.env.local`, which are git-ignored.

## 8. Useful commands
| Where | Command | What |
|---|---|---|
| backend | `npm run start:dev` | API with auto-reload |
| backend | `npm test` | unit tests |
| backend | `npm run build` | compile |
| frontend | `npm run dev` | dev server on port 3001 |
| frontend | `npx tsc --noEmit` | type check |
| frontend | `npm run lint` | lint |
| frontend | `npm run build` | production build (shows the rendering mode of each route) |

## 9. Git workflow
- `main`: released milestones (tags `v1.0-milestone1`, `v2.0-milestone2`)
- `develop`: integration branch
- `feature/<ID>-<short-name>` branches -> pull request into `develop` -> reviewed and merged by the team leader
- Conventional Commits with requirement IDs, e.g. `feat(fe): login and register pages (ACC-01, ACC-04)`
