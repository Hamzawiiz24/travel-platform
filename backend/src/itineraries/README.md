# Part 4 – Itineraries, budgets & currency conversion, blog, reports & moderation

Modules: `src/itineraries`, `src/fx`, `src/posts`, `src/comments`, `src/reports`, `src/media` (image upload helper).
Swagger: http://localhost:3000/api/docs (log in first with POST /api/auth/login – the cookie is set automatically).

## Environment
| Variable | Purpose |
|---|---|
| `FXRATES_API_KEY` | FXRatesAPI key (optional on the free tier). Used only by the backend, sent in a header, never returned to the client. |

## Endpoints
| Method | Endpoint | Access | Requirement |
|---|---|---|---|
| POST | /api/itineraries | user | ITN-01 |
| GET | /api/itineraries | owner | ITN-03 |
| GET / PATCH / DELETE | /api/itineraries/:id | owner | ITN-01, ITN-03, ITN-20 |
| POST | /api/itineraries/:id/days | owner | ITN-05 |
| PATCH | /api/itineraries/:id/days/reorder | owner | ITN-08 |
| PATCH / DELETE | /api/itineraries/:id/days/:dayId | owner | ITN-05, ITN-07 |
| POST | /api/itineraries/:id/days/:dayId/activities | owner | ITN-10 |
| PATCH / DELETE | /api/activities/:id | owner | ITN-10 |
| POST / DELETE | /api/activities/:id/images[/:imageId] | owner | ITN-12, GEN-08 |
| POST | /api/itineraries/:id/days/:dayId/budgets | owner | ITN-14 |
| PATCH / DELETE | /api/budgets/:id | owner | ITN-14 |
| POST | /api/itineraries/:id/transport-costs | owner | ITN-16 |
| PATCH / DELETE | /api/transport-costs/:id | owner | ITN-16 |
| GET | /api/itineraries/:id/budget-summary?currency= | owner | ITN-09, ITN-14, ITN-18 |
| GET | /api/itineraries/public/search | public | ITN-20, ITN-21 |
| GET | /api/itineraries/public/:id | public | ITN-21 |
| POST | /api/itineraries/:id/clone | user | ITN-21 |
| GET | /api/fx/convert | public | ITN-18 (demo of the FX service) |
| POST / GET | /api/posts | user / public | BLG-01, BLG-02, BLG-09 |
| GET | /api/posts/mine | user | BLG-03 |
| GET / PATCH / DELETE | /api/posts/:id | public / author | BLG-02, BLG-04, BLG-08 |
| POST / DELETE | /api/posts/:id/like | user | BLG-06 |
| POST / DELETE | /api/posts/:id/images[/:imageId] | author | BLG-10, GEN-08 |
| POST / GET | /api/posts/:id/comments | user / public | BLG-05 |
| PATCH / DELETE | /api/comments/:id | author | BLG-07 |
| GET | /api/tags/:tag/posts | public | BLG-08 |
| GET | /api/authors/:id | public | BLG-12 |
| POST | /api/reports | user | GEN-09 |
| GET | /api/admin/reports | admin | GEN-09, GEN-10 |
| PATCH | /api/admin/reports/:id | admin | GEN-10 |
| PATCH | /api/admin/content/:type/:id/hide | admin | GEN-10 |
| DELETE | /api/admin/content/:type/:id | admin | GEN-10 |

## Design decisions
- **Days are embedded** in the itinerary (bounded: max 60, owned by the itinerary). **Dates are never stored**: `date = startDate + position`, `dayNumber = position + 1`. Adding, deleting or reordering days, or changing the start date, can therefore never leave a wrong date. City groups (consecutive days in the same city, ITN-09) are also computed.
- **Ownership (ACC-11)**: every private route loads the itinerary with `{ _id, owner: me }`. A missing or someone else's itinerary returns **404**, so private itineraries are never revealed. Activities, budgets and transport costs are checked through their parent itinerary.
- **Reorder (ITN-08)** must contain exactly the current day ids – a missing, extra or duplicate id returns 400.
- **Currency conversion (ITN-18)**: rates are fetched from FXRatesAPI (base USD) **at most once per day** and cached in the `exchangerates` collection. If the API fails, the **last cached rates** are used (`ratesStale: true`). Only if no rates were ever cached: **503**. An unsupported currency (not in Countries.csv) returns **400**. Timeout: 5 s.
- **Budget summary (ITN-14)**: totals by category (food, accommodation, local_transport, activities – activity costs count under activities), intercity transport, by day, by city group, grand total, rounded to 2 decimals, with the rate date.
- **Clone (ITN-21)**: deep copy with new ids for days, activities, budgets and transport (old→new day id map). Image files are copied too, so the clone is fully independent. The clone is private and keeps `clonedFrom` and `originalAuthor`.
- **Likes (BLG-06)**: a unique index `{ post, user }` makes the database reject a second like (error 11000 → **409**). `likesCount`, `commentsCount` and `score` (likes + comments, BLG-09 ordering) are updated with `$inc`.
- **Visibility**: drafts are visible only to their author. Hidden content (GEN-10) is visible only to its author and admins. Posts and public itineraries of deactivated users are hidden, and their comments show "Deleted user" (ACC-12).
- **Images (GEN-08)**: JPG/PNG only (MIME type, extension **and** file signature checked), max 5 MB, max 5 per post/activity, stored in `uploads/` and served at `/uploads/<file>`.
- **Moderation (GEN-09, GEN-10)**: a user reports a post, comment, itinerary or review once (unique index → 409), and not their own content. Admins list open reports with a content preview, then dismiss, hide or delete. Hiding/deleting closes all open reports on that content, notifies the author and writes an **audit log** entry (`REPORT_*`, `CONTENT_HIDE`, `CONTENT_DELETE`). Admins can also hide or delete content directly.

## Swagger demo
1. POST /api/itineraries → add 3 days (cairo, cairo, luxor) → check dates and cityGroups.
2. Reorder the days → delete the middle day → dates are renumbered.
3. Add budgets in EGP and USD, an activity with a cost, a transport cost → GET budget-summary?currency=EUR.
4. PATCH isPublic: true → GET /api/itineraries/public/search → clone it as a second user.
5. POST /api/posts (published) → like twice (second = 409) → report it as another user.
6. As admin: GET /api/admin/reports → PATCH the report with `{ "action": "hide" }` → GET /api/admin/audit-logs shows `REPORT_HIDE`.

## Notes / dependencies
- Reviews (GEN-09/10) use Person 3's `Review` model, looked up by name. Review lists and the average rating must ignore reviews with `isHidden: true`.
- ITN-25 / ITN-26 (hotel and flight search from an itinerary) reuse Person 2 and 3's search services.