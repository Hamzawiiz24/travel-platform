# Milestone 2 - PART 1: Team leader (frontend foundation, auth & account, notifications, admin)

Requirement IDs: ACC-01, ACC-04 to ACC-14, ACC-15, ACC-16, ACC-17, ACC-19, GEN-01 to GEN-05, GEN-07, GEN-10, GEN-14.

## Stage A - Foundation (DO THIS FIRST, merge into develop ASAP: everyone is waiting for it)
Branch: `feature/FE-setup-foundation`

1. From the repo root:
   `npx create-next-app@latest frontend --typescript --tailwind --eslint --app --src-dir --import-alias "@/*" --use-npm`
   (accept defaults for other questions). Set `"dev": "next dev -p 3001"` in `frontend/package.json`.
2. `frontend/.env.example` and local `frontend/.env.local` with `BACKEND_URL` and `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY`.
3. `next.config.ts`: rewrites `/api/:path*` -> `${BACKEND_URL}/api/:path*` and `/uploads/:path*` -> `${BACKEND_URL}/uploads/:path*`.
4. `src/lib/types.ts`: `Role`, `AccountStatus`, `User` (as returned by `/api/auth/me`), `Paginated<T>`,
   `BookingStatus = 'pending_payment' | 'confirmed' | 'completed' | 'cancelled' | 'expired'`, `ApiError`.
5. `src/lib/api.ts` (client): `apiFetch` (relative `/api` URL, JSON body, `credentials: 'include'`,
   query-string builder, one automatic `POST /api/auth/refresh` + retry on 401, throws `ApiError`) and `uploadImage`.
6. `src/lib/server-api.ts` (server-only): `serverFetch` (absolute `BACKEND_URL`, forwards `Cookie` from
   `await cookies()` when `auth !== false`, supports `revalidate`, redirects to `/login?next=` on 401),
   `getCurrentUser()`, `requireRole(...roles)`.
7. `src/lib/format.ts`: `formatMoney`, `formatDate`, `formatInTimeZone`, `durationText` (use `Intl.DateTimeFormat`).
8. `src/lib/nav.ts`: nav links per role (guest, user, admin, airline_moderator, hotel_moderator).
9. `src/components/auth/AuthProvider.tsx` (`'use client'`, context with `user`, `refreshUser`, `logout`),
   initialised from the server `getCurrentUser()` in the root layout.
10. Design system (`docs/milestone2/design-system.md`): theme tokens in `globals.css` (`@theme`), Inter + Playfair Display
    via `next/font/google`, install `lucide-react`. Then `src/components/ui/*`: all shared components listed in
    part-0 section 3, styled exactly as the design system says (they define the look for everyone).
    Also add 8 free-license destination photos to `public/images/destinations/<cityId>.jpg`.
11. Root `layout.tsx`: AuthProvider, navbar (links from `nav.ts`, user menu, logout), `NotificationsBell`
    (unread count from `GET /api/notifications/unread-count`, GEN-01), footer, default `metadata`.
    Also `not-found.tsx`, `error.tsx`, `global-error.tsx`, `loading.tsx`.
12. `src/proxy.ts`: protected prefixes `/account`, `/notifications`, `/bookings`, `/itineraries` (except
    `/itineraries/public`), `/blog/new`, `/blog/mine`, `/admin`, `/moderator`. No `access_token` cookie ->
    redirect to `/auth/refresh?next=<url>`.
13. `/auth/refresh` page (client): calls `POST /api/auth/refresh`; success -> `router.replace(next)`,
    failure -> `/login?next=<next>` (ACC-06 session expiry).
14. Backend check: login/refresh cookies work through the rewrite (Secure + SameSite=Lax on localhost is fine).
15. Repo root: `CLAUDE.md` and `docs/milestone2/*.md` (these files). Update root `README.md` with frontend setup.
16. Verify: `npm run lint`, `npm run build`, open http://localhost:3001 with the backend running.
17. PR -> develop -> merge -> tell the team to pull.

## Stage B - Auth & account pages
| Route | Requirement | Notes |
|---|---|---|
| `/register` | ACC-01 | name, email, password (8+, letter+digit), **mandatory terms checkbox**; inline errors; duplicate email message |
| `/login` | ACC-04, ACC-05, ACC-10 | generic "invalid email or password"; show lockout message and "account suspended"; after login go to `next` or the role home (user `/`, admin `/admin`, moderators `/moderator/...`); if `mustChangePassword` -> `/account/change-password` |
| `/account` | ACC-09, ACC-11, ACC-12 | view/edit name, phone, preferred currency (dropdown from `/api/reference/currencies`); "Deactivate account" with ConfirmDialog; show backend error if upcoming bookings block it |
| `/account/change-password` | ACC-08, ACC-07a, ACC-13 | current + new password; forced mode banner when `mustChangePassword` |
| logout (navbar) | ACC-06 | `POST /api/auth/logout`, clear AuthProvider, go home |
| `/notifications` | GEN-01 | list (newest first, paginated), mark one / mark all as read, bell count updates |
| `/` home | GEN-14 | like `design/home.jpg`: hero, search card with tabs (Flights = P2 `FlightSearchForm compact`, Hotels = P3 `HotelSearchForm compact`, Itinerary Planning = links), feature chips, destination cards for the seeded cities, itinerary preview + P4's `LatestPostsWidget`. Build the shell with placeholders first; plug in the forms when P2/P3 merge them |
Rendering: auth forms = Client Components; `/account` and `/notifications` = Dynamic SSR + client parts.

## Stage C - Admin dashboard (`/admin`, layout uses `requireRole('admin')`, Dynamic SSR)
| Route | Requirement | Notes |
|---|---|---|
| `/admin` | - | overview cards linking to the sections |
| `/admin/accounts` | ACC-14, ACC-15, ACC-16, ACC-07a | table (name, email, role, status, registered), search by name/email, filter role/status, pagination; actions suspend / reactivate / reset password (shows temporary password once) with ConfirmDialog |
| `/admin/moderators/new` | ACC-13 | name, email, temporary password, provider type + provider picker (airlines from `GET /api/airlines`, hotels from P3's list endpoint) |
| `/admin/providers` | ACC-15, FLT-01, HTL-01 | list airlines and hotels with active state; deactivate/reactivate with ConfirmDialog; links/forms for admin to create an airline profile (P2 endpoint) and a hotel profile (P3 endpoint) |
| `/admin/bookings` | ACC-17 | read-only table: reference, user, provider, dates, amount, status; filters type, status, date range |
| `/admin/reports` | GEN-10 | open reports list (P4's `GET /api/admin/reports`), preview content, dismiss / hide / delete with ConfirmDialog |
| `/admin/audit-logs` | GEN-07 | table with filters (action, date range), pagination |

## Stage D - Final integration (you, at the end)
- Merge teammates' PRs (check each branch builds and runs).
- Fresh clone test: backend + frontend from README only; click through every role's main workflow.
- Final `README.md`: setup for backend and frontend, env vars, seeded admin login, test accounts, Stripe test card.
- `develop` -> `main` PR "release: Milestone 2", tag `v2.0-milestone2`.
