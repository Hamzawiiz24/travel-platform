# Milestone 2 - PART 4: Itineraries, budget, public itineraries, blog & community

Requirement IDs: ITN-01 to ITN-26 (mandatory ones), BLG-01 to BLG-12, GEN-08, GEN-09.
Start after the leader's foundation is merged. Reuse P2's `FlightSearchForm` (ITN-26) and P3's `HotelSearchForm`
(ITN-25) - build those two pages last. The admin side of reports (GEN-10) is built by P1 using your API.

## 0. Backend check first (your Milestone 1 modules)
- Make sure responses include what the pages need: computed day numbers/dates, city groups (day count + budget
  subtotal, ITN-09), budget summary by category and by day with the rate date (ITN-14, ITN-18), author name on posts,
  like/comment counts, "did I like this" for the logged-in user (BLG-06).
- `GET /api/authors/:id` must include the author's **public itineraries** too (BLG-12).

## Look
- Itinerary pages like `design/itinerary.jpg` (budget breakdown card left, day-by-day timeline middle, flights/hotels
  shortcuts + attractions right). No map, no fake bookings: show real data only.
- Blog and public itineraries like `design/community.jpg` (serif titles, tabs, image cards with tags, likes, comments, clone).
- Provide `src/components/blog/LatestPostsWidget.tsx` (3 latest published posts) for P1's home page.

## 1. Itineraries (private)
| Route | Rendering | Requirements | Notes |
|---|---|---|---|
| `/itineraries` | Dynamic SSR | ITN-03 | my itineraries: title, countries, start date, days, visibility; most recently updated first; empty state; "New" |
| `/itineraries/new` | Client | ITN-01 | title (max 100), countries multi-select (`/api/reference/countries`), start date |
| `/itineraries/[id]` | Dynamic SSR | ITN-03, ITN-09, ITN-14 | full read view: days grouped by city, activities, budget summary |
| `/itineraries/[id]/edit` | Dynamic SSR + Client | ITN-01, ITN-05, ITN-07, ITN-08, ITN-09, ITN-10, ITN-12, ITN-14, ITN-16, ITN-18, ITN-20 | edit title/countries/start date; delete itinerary (ConfirmDialog); days: add (city from `/api/reference/cities`, notes), delete (ConfirmDialog), move up/down (or drag) -> renumber + dates; consecutive same-city days shown as a group with day count + subtotal; activities per day (name, description, optional time, optional cost) + images (max 5, GEN-08); budget entries per day (food / accommodation / local transport / activities, amount >= 0, currency); intercity transport costs (mode, from-city, to-city, amount, currency, day); budget summary in a selected currency (`/api/reference/currencies`, default = user's preferred) showing the rate date; visibility Public/Private toggle; max 60 days |
| hotels for a city group | Client | ITN-25 | pick a city group -> `HotelSearchForm` prefilled (check-in = first day, check-out = day after last day; user enters guests + rooms) |
| flights for the trip | Client | ITN-26 | origin airport chosen by user -> airports in the first day's city; outbound = start date, return = last day; reuse `FlightSearchForm` |

## 2. Public itineraries
| Route | Rendering | Requirements | Notes |
|---|---|---|---|
| `/itineraries/public` | Dynamic SSR (`searchParams`) | ITN-20, ITN-21 | keyword (title/country/city), duration min/max days, country/city filters, pagination, empty state |
| `/itineraries/public/[id]` | **ISR** (`revalidate: 60`, `generateMetadata`) | ITN-21 | read-only: author, days, activities, budget; "Clone" (Client, logged-in only -> redirect to the new private copy, credits original author); "Report" (GEN-09) |

## 3. Blog & community
| Route | Rendering | Requirements | Notes |
|---|---|---|---|
| `/blog` | Dynamic SSR | BLG-02, BLG-09 | published posts, search by keyword (title/tags/author), tag filter, ordered by interaction score then newest, excerpt, pagination, "no results" |
| `/blog/[id]` | **ISR** + Client parts | BLG-02, BLG-05, BLG-06, BLG-07 | title, author (link), date, body, tags (links), images; `LikeButton` (client: like once / unlike, count); `Comments` (client: list chronological, add (1-500 chars), edit/delete own with ConfirmDialog); "Report" on post and comments (GEN-09); guests clicking like/comment/report -> login (ACC-10) |
| `/blog/new`, `/blog/[id]/edit` | Dynamic SSR + Client | BLG-01, BLG-04, BLG-08, BLG-10 | title, body, up to 5 tags (max 30 chars), images (GEN-08), Save draft / Publish; delete own post (ConfirmDialog) |
| `/blog/mine` | Dynamic SSR | BLG-03 | my posts incl. drafts: title, status, date, likes, comments |
| `/blog/tags/[tag]` | Dynamic SSR | BLG-08 | posts with that tag |
| `/authors/[id]` | **ISR** (`generateMetadata`) | BLG-12 | name, join date, published posts, public itineraries |

Hidden content (GEN-10) and deactivated authors (ACC-12) are handled by the backend; just render what the API returns
(e.g. "Deleted user").

Add your links to `src/lib/nav.ts`.
