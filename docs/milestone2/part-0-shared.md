# Milestone 2 - PART 0: Shared rules (everyone reads this)

Milestone 2 (deadline **11/12**) = Next.js frontend in `frontend/` + integration with the existing NestJS backend.
Deliverables: complete Next.js frontend, integrated backend+frontend, **working mandatory workflows for all roles**,
final README + setup, updated `AI_PROMPTS.txt`, complete GitHub history.
Grading: the TAs use the app as each role (guest, user, admin, airline moderator, hotel moderator) and ask each
student to explain/modify files from their own part and **justify rendering decisions**.

Each person builds the **pages for the same backend area they built in Milestone 1** (vertical slices).

## 1. Project setup (done by the leader first; everyone else pulls it)
- `frontend/` created with `create-next-app` (App Router, TypeScript, Tailwind, ESLint, `src/` dir, alias `@/*`).
- Dev server on **port 3001** (`npm run dev`). Backend stays on port 3000.
- `frontend/.env.local` (never committed; documented in `frontend/.env.example`):
  ```
  BACKEND_URL=http://localhost:3000
  NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=pk_test_...
  ```
- `next.config.ts` rewrites `/api/:path*` and `/uploads/:path*` to `BACKEND_URL`. So in the browser we always
  call **relative** URLs like `/api/flights/search` (same origin, cookies sent automatically, no CORS).

## 2. Talking to the backend - ONLY through these helpers (leader provides them)
| Where | Helper | Use |
|---|---|---|
| Client Components (`'use client'`) | `apiFetch<T>(path, { method, body, query })` from `@/lib/api` | Calls `/api/...` with `credentials: 'include'`. On 401 it calls `POST /api/auth/refresh` once and retries. Throws `ApiError { status, message: string \| string[] }`. |
| Client uploads | `uploadImage(path, file)` from `@/lib/api` | `multipart/form-data`, field name `file`. |
| Server Components / page.tsx | `serverFetch<T>(path, { revalidate?, auth? })` from `@/lib/server-api` | Calls `BACKEND_URL` directly. `auth: true` (default) forwards the request cookies; public ISR pages use `auth: false, revalidate: 60`. On 401 it redirects to `/login?next=...`. |
| Current user (server) | `getCurrentUser()` from `@/lib/server-api` | `GET /api/auth/me`, returns `User \| null`. |
| Current user (client) | `useAuth()` from `@/components/auth/AuthProvider` | `{ user, refreshUser, logout }`. |
| Role guard (server layouts) | `requireRole(...roles)` from `@/lib/server-api` | Redirects to `/login` or `/` if the role is wrong. |

Shared types are in `@/lib/types` (`User`, `Role`, `Paginated<T>`, `BookingStatus`, `ApiError`).
Formatting helpers in `@/lib/format`: `formatMoney(amount, currency)`, `formatDate(iso)`,
`formatInTimeZone(isoUtc, ianaTimeZone)` (GEN-06: flight times in the airport's local time), `durationText(start, end)`.

**Never** put tokens in localStorage/sessionStorage (ACC-19). Never call `http://localhost:3000` from the browser.

## 3. Shared UI components (`@/components/ui`) - use them, don't duplicate
`Button`, `Input`, `Select`, `Textarea`, `Checkbox`, `FormField` (label + field-level error, GEN-02),
`Card`, `Badge` (status colors), `Modal`, `ConfirmDialog` (GEN-03, before every delete/cancel),
`EmptyState` (GEN-04, friendly "no results"), `Pagination` (GEN-05, page size 10, reads/writes `?page=`),
`Spinner`, `ErrorMessage` (shows `ApiError` messages), `ImageUploader` (GEN-08: JPG/PNG only, max 5 MB,
max N images, shows previews and errors), `CountdownTimer` (10-minute payment holds).
Every route folder should have a `loading.tsx`; use `error.tsx` for error boundaries.
Show backend validation errors next to the right field when the message mentions the field name.

## 4. Route map (so everyone can link to each other's pages)
| Owner | Routes |
|---|---|
| P1 leader | `/` home, `/login`, `/register`, `/auth/refresh`, `/account`, `/account/change-password`, `/notifications`, `/admin` (+ `/admin/accounts`, `/admin/moderators/new`, `/admin/providers`, `/admin/bookings`, `/admin/reports`, `/admin/audit-logs`) |
| P2 flights | `/flights` (search), `/flights/[id]`, `/flights/book/[bookingId]` (passengers -> summary -> policies -> pay), `/bookings/flights`, `/bookings/flights/[id]`, `/bookings/flights/[id]/e-ticket`, `/moderator/airline/...` |
| P3 hotels | `/hotels` (search), `/hotels/[id]`, `/hotels/[id]/book`, `/hotels/book/[bookingId]` (summary -> policies -> pay), `/bookings/hotels`, `/bookings/hotels/[id]`, `/moderator/hotel/...` |
| P4 itineraries + blog | `/itineraries`, `/itineraries/new`, `/itineraries/[id]`, `/itineraries/[id]/edit`, `/itineraries/public`, `/itineraries/public/[id]`, `/blog`, `/blog/[id]`, `/blog/new`, `/blog/[id]/edit`, `/blog/mine`, `/blog/tags/[tag]`, `/authors/[id]` |

Navigation links live in `@/lib/nav.ts` (one array per role). **Add your links there** (one line each) instead of
editing the navbar component.

Route protection: `src/proxy.ts` (Next.js proxy, formerly middleware) sends guests who open a protected route to
`/login?next=<url>` and, after login, the user returns to where they were (ACC-10). If the access cookie expired
it first tries `/auth/refresh?next=<url>`. Role checks happen in server layouts with `requireRole` AND in the
backend (the backend is the real protection).

## 5. Rendering strategy (from the project PDF - you must justify yours in the discussion)
| Page | Strategy | How in Next.js |
|---|---|---|
| Published blog post, public author page, public itinerary detail | **ISR / static** | server `page.tsx`, `serverFetch(..., { auth: false, revalidate: 60 })`, `generateMetadata` for SEO |
| Blog listing/search, public itinerary search, flight/hotel search | **Dynamic SSR** | server `page.tsx` reading `searchParams`, `export const dynamic = 'force-dynamic'` |
| Private itinerary detail, user booking pages, admin/moderator dashboards | **Dynamic SSR** | server page with `serverFetch` (forwards cookies) |
| Blog editor/drafts, itinerary editor | **Dynamic SSR + Client Components** | server page loads data, passes it to a `'use client'` editor |
| Likes, comments, forms, payment, countdowns | **Client Components** | `'use client'` + `apiFetch` |
Public pages export `metadata` / `generateMetadata` (title + description).

## 6. Payments (shared by P2 and P3)
P2 provides `@/components/payments/PolicyAcceptance` (shows policies from `GET /api/bookings/:type/:id/policies`,
checkbox, calls `accept-policies`; PAY-02) and `@/components/payments/StripePayment`
(Stripe Elements with `@stripe/react-stripe-js`; gets `clientSecret` from `POST /api/payments`, confirms the card in
the browser so card data never reaches our backend, then polls `GET /api/payments/:id` until the booking is
confirmed; PAY-01). Test card: `4242 4242 4242 4242`, any future date, any CVC.
P3 reuses both for hotels.

## 7. Backend changes are allowed (and sometimes needed)
If a page needs data the API doesn't give, add/adjust the endpoint **in your own backend module**, keep Swagger
docs, and mention it in the PR. Known ones: `POST /api/payments` must return the Stripe `clientSecret` (P2);
admin needs list endpoints `GET /api/airlines` (P2) and a hotel list (P3) to pick providers.

## 8. Git workflow (same as Milestone 1)
```
git checkout develop
git pull origin develop
git checkout -b feature/FE-<REQ-ID>-<short-name>     e.g. feature/FE-FLT-11-flight-search
```
Commit after each working page/component: `feat(fe-flights): flight search results (FLT-11, FLT-15)`.
Push and open a PR into `develop` with a real title + description (what, requirement IDs, decisions incl. rendering
strategy, how tested, AI usage). Merge `develop` into your branch often. Small PRs, early.
Likely conflict files: `frontend/src/lib/nav.ts`, `frontend/package.json`, `AI_PROMPTS.txt` -> keep both sides.
Run `npm install` after pulling if `package.json` changed. Only add npm packages when needed and mention them in the PR.

## 9. Look and feel
Follow `docs/milestone2/design-system.md` and the mockups in `docs/milestone2/design/` (home, search results,
community, itinerary page). Use the theme colors (`bg-cream`, `text-ink`, `bg-coral`...) and the shared UI components,
never random colors or fonts. The home page search tabs reuse P2's `FlightSearchForm` and P3's `HotelSearchForm`
(build them with a `compact` prop), and P4 provides `LatestPostsWidget` for the home page.

## 10. Definition of done for every page
- Matches the design system (colors, fonts, cards, spacing) and works on phone width.
- Works for the right role(s) against the real backend; wrong role is redirected.
- Loading, error and empty states; confirmation before destructive actions.
- Field-level validation messages; backend errors shown nicely.
- Responsive (works on a phone-width window).
- `npm run lint` passes; `npm run build` passes before your PR.
- You can explain it and its rendering strategy.
