# Part 1 - Accounts, Authentication & Administration

Owner: Hamza Mohamed (team leader)

## Modules
| Folder | Purpose |
|---|---|
| `common/` | Shared code for the whole team: guards, decorators, pagination, global error filter |
| `auth/` | Register, login, logout, refresh, me, change password |
| `users/` | My profile: view, update, deactivate |
| `admin/` | Moderators, accounts, providers, bookings, audit logs (admin only) |
| `notifications/` | In-app notifications used by every module |
| `audit/` | Audit log of admin and moderation actions |
| `seed/` | Seeds the administrator account (and reference data) on startup |

## Endpoints
| Method | Endpoint | Requirement | Access |
|---|---|---|---|
| POST | /api/auth/register | ACC-01 | Guest |
| POST | /api/auth/login | ACC-04, ACC-05 | Guest |
| POST | /api/auth/refresh | ACC-06, ACC-19 | refresh_token cookie |
| POST | /api/auth/logout | ACC-06 | Anyone |
| GET | /api/auth/me | ACC-04, ACC-19 | Logged in |
| PATCH | /api/auth/change-password | ACC-08 | Logged in |
| GET / PATCH / DELETE | /api/users/me | ACC-09, ACC-12 | Logged in |
| POST | /api/admin/moderators | ACC-13 | Admin |
| GET | /api/admin/accounts | ACC-14 | Admin |
| PATCH | /api/admin/accounts/:id/suspend, /reactivate | ACC-15, ACC-16 | Admin |
| PATCH | /api/admin/providers/:type/:id/deactivate, /reactivate | ACC-15 | Admin |
| GET | /api/admin/bookings | ACC-17 | Admin |
| POST | /api/admin/users/:id/reset-password | ACC-07a | Admin |
| GET | /api/admin/audit-logs | GEN-07 | Admin |
| GET | /api/notifications, /unread-count; PATCH /read-all, /:id/read | GEN-01 | Logged in |

## Design decisions
- **Tokens in httpOnly, Secure, SameSite cookies (ACC-19).** JavaScript cannot read them, which protects against XSS. Tokens are never returned in the response body.
- **Access token + refresh token (ACC-06).** The access token is a 30-minute JWT. The refresh token is a random string; only its SHA-256 hash is stored, so a database leak does not leak sessions. Logout deletes the hash on the server, which revokes the session.
- **30 minutes of inactivity ends the session (ACC-06).** The guard tracks `lastActivityAt` (updated at most once per minute to avoid a write on every request).
- **The guard reloads the user on every request**, so a suspension (ACC-16) takes effect immediately, not when the token expires.
- **Guard order:** `JwtAuthGuard` (who are you?) then `RolesGuard` with `@Roles()` (are you allowed?).
- **Passwords are salted bcrypt hashes (GEN-13).** Rules: 8+ characters with a letter and a digit (ACC-01).
- **Same error for unknown email and wrong password (ACC-04)**, so attackers cannot discover which emails exist.
- **Lockout (ACC-05):** 5 consecutive failures lock the account for 15 minutes; success resets the counter.
- **Temporary passwords (ACC-07a, ACC-13):** accounts created or reset by an admin get `mustChangePassword`; until they change it they can only call change-password, me and logout.
- **Deactivate instead of delete (ACC-12)**, so booking history stays valid; blocked while the user has upcoming confirmed bookings.
- **Admins are seeded, never self-registered (ACC-18).** `SeedService` runs on startup and only creates what is missing, so it is safe to run many times.
- **Providers are deactivated, not deleted (ACC-15):** `isActive=false` hides them from search, but existing confirmed bookings stay valid; the moderator and affected customers are notified.
- **One booking list for admins (ACC-17)** using MongoDB `$unionWith` over flight and hotel bookings.
- **Every admin action is audited (GEN-07)** and the affected user is notified (GEN-01).
- **Global ValidationPipe** with `whitelist` + `forbidNonWhitelisted`, so extra fields such as `"role": "admin"` are rejected (400).
- **One error format** for the whole API: `{ statusCode, message, error, path, timestamp }`.

## How to test in Swagger (http://localhost:3000/api/docs)
1. `POST /api/auth/register` with `acceptTerms: true` -> 201 (again -> 409).
2. `POST /api/auth/login` -> the cookies are set automatically -> `GET /api/auth/me` -> 200.
3. `PATCH /api/users/me` with `{"phone":"+201001234567"}` -> 200; with `{"role":"admin"}` -> 400.
4. Log in as the seeded admin -> `GET /api/admin/accounts`, suspend/reactivate a user, `GET /api/admin/audit-logs`.
5. Admin resets a user's password -> the user logs in with `mustChangePassword: true` -> other routes return 403 until `PATCH /api/auth/change-password`.
6. `POST /api/auth/logout` -> `GET /api/auth/me` -> 401.
7. 5 wrong passwords -> the 6th login attempt returns 403 (locked for 15 minutes).

## Unit tests
`cd backend` then `npm test`. Covers AuthService (registration, lockout, suspended login, tokens, refresh, inactivity, temporary password), JwtAuthGuard (missing/invalid token, suspended, logged out, idle, temporary password) and RolesGuard.
