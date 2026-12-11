# Voyage - Design system (everyone follows this)

The 4 mockups in `docs/milestone2/design/` show the target look:
- `home.jpg` - home page (hero + tabbed search + trending destinations + itinerary preview + community)
- `search-results.jpg` - search results (summary bar, filters sidebar, sort tabs, result cards with price column)
- `community.jpg` - blog + public itineraries (serif titles, category tabs, image cards, likes/comments/clones)
- `itinerary.jpg` - itinerary page (budget card left, day-by-day timeline middle, flights/hotels/attractions right)

**The mockups define the LOOK. The requirements sheet defines the FEATURES.**
Copy the layout, colors, spacing and card styles. Do NOT build features that are only in the pictures and not in
the requirements (flight+hotel "packages", loyalty points, maps, followers, "stops" filter, share counts...).
Where a mockup shows such a feature, put a real required feature in that spot instead.
Optional bonus features (e.g. itinerary PDF export) only after all mandatory ones work.

## 1. Brand
- Name: **Voyage** everywhere (navbar, page titles, metadata). Logo = `lucide-react` `Compass` icon in coral + the word "VOYAGE" in bold ink.
- Icons: `lucide-react` only (Plane, BedDouble, Map, CalendarDays, Users, Search, Heart, MessageCircle, Copy, Star, Bell...).

## 2. Colors (Tailwind v4 theme tokens in `src/app/globals.css`)
```css
@theme {
  --color-cream: #FBF7F2;      /* page background */
  --color-sand: #F6E6D6;       /* hero band, soft section backgrounds */
  --color-ink: #12343B;        /* headings, logo text, strong text */
  --color-body: #4B5563;       /* normal text */
  --color-muted: #8A8F98;      /* secondary text, placeholders */
  --color-line: #ECE5DD;       /* borders, dividers */
  --color-coral: #E8664A;      /* primary buttons, links, active tab underline */
  --color-coral-dark: #D2533A; /* primary hover */
  --color-coral-soft: #FCE9E3; /* coral tinted backgrounds, chips */
  --color-sage: #4F7F5F;       /* success, confirmed, itinerary accents, budget bars */
  --color-sage-soft: #E7F0E9;
  --color-amber: #F2B544;      /* rating stars, highlight chips */
  --color-danger: #D64545;     /* errors, destructive actions */
}
```
Status badge colors: confirmed/active = sage, pending_payment = amber, cancelled/expired/suspended = gray or danger, completed = ink.

## 3. Typography (`next/font/google` in the root layout)
- **Inter** for all UI and body text.
- **Playfair Display** (serif) for content titles: blog post titles, itinerary titles, the "Travel Community & Public Itineraries" heading, card titles on community pages.
- Hero heading: Inter, extra bold (800), ink, 48-56px desktop / 32px mobile, centered.
- Page titles: 32-40px; section titles: 22-24px semibold; body 15-16px.

## 4. Shape, spacing, depth
- Page container: `max-w-6xl mx-auto px-4 md:px-6`, generous vertical spacing (`py-10`+).
- Cards: white, `rounded-2xl`, `border border-line`, soft shadow (`shadow-sm`, hover `shadow-md`), padding 16-24px.
- Inputs and search fields: `rounded-full` pills with an icon on the left and a small label above the value (like the home search bar).
- Buttons: primary = coral background, white text, `rounded-xl` (round icon button for search); secondary = white with border; destructive = danger.
- Chips/tags: small `rounded-full` pills (`#Italy`, `CLONABLE ITINERARY`, `Confirmed`), soft backgrounds.
- Images: `rounded-xl`, `object-cover`, fixed aspect ratios (cards 4:3, covers 16:9), small price badge on top-right (white pill).
- Tabs: text tabs with a coral underline for the active one (community), or segmented pills (search type, sort).

## 5. Layout patterns per page type
**Navbar (all pages):** white/cream bar, logo left; center links Flights, Hotels, Itineraries, Community Blog;
right side: guest -> "Sign In" (outlined) + "Get Started" (coral); logged in -> notification bell with unread
badge, avatar circle with initials + name + role; role links: "Admin" (admin), "Moderator Portal" (moderators).
Links come from `src/lib/nav.ts`. Mobile: hamburger menu.

**Home (`home.jpg`):** sand hero band with big headline + subtitle; white search card with tabs
Flights | Hotels | Itinerary Planning (Flights tab = P2's `FlightSearchForm` compact mode, Hotels tab = P3's
`HotelSearchForm` compact mode, Itinerary tab = "Create itinerary" / "Browse public itineraries");
feature chips row; "Explore Destinations" = cards for the seeded cities (image from `public/images/destinations/<cityId>.jpg`,
city + country, buttons "Hotels" / "Itineraries"); right column: itinerary preview card + latest community posts
(from the real API, P4's `LatestPostsWidget`).

**Search results (`search-results.jpg`):** top summary bar ("Cairo (CAI) -> Dubai (DXB) - 2 passengers - 14 Jan")
with "Modify search"; left filters card (only filters our API supports: price range, cabin/airline for flights;
price, min rating, star class for hotels; "Clear all"); top-right sort segmented control (Cheapest / Fastest /
Earliest for flights, Price / Rating for hotels); result cards: left info block (airline logo + times + duration, or
hotel photo + name + stars + rating), right price column (big price, "per person"/"per night", coral button).
Mobile: filters collapse into a button/drawer.

**Community & public itineraries (`community.jpg`):** serif page title + subtitle; text tabs
(All / Itineraries / Blog posts / by tag); "Sort by" dropdown; responsive masonry/grid of image cards: type chip,
serif title, author avatar + name + date, tag chips, footer with likes, comments (posts) or days/cities/total
budget + "Clone" (itineraries) and a "View" button.

**Itinerary page (`itinerary.jpg`):** breadcrumb "My Trips / Title" + Public/Private badge + action buttons
(Clone, Share = copy link, Edit); 3 columns on desktop (stack on mobile):
- left: cover card + **Trip Budget Breakdown** card (display currency select from `/api/reference/currencies`,
  total, horizontal progress bars per category: accommodation, local transport, activities, food, intercity transport;
  "Add budget entry"; small text "Rates from FXRatesAPI, updated <rate date>");
- middle: **Day-by-Day Timeline** (day pills filter, vertical timeline, day header "Day 1 - Cairo" + date chip
  "12 Jul - 2 activities - EUR 110", activity cards with image, time, cost; consecutive same-city days grouped;
  "+ Add Day to Itinerary" in edit mode);
- right: **Find flights & hotels** for this trip (ITN-25/26 shortcuts per city group) and **Attractions** in the
  trip's cities (from `/api/reference/attractions?city=`), no map needed.

**Dashboards (admin / moderators):** same palette; left sidebar menu (or top tabs on mobile), page title, white
cards with tables (`rounded-2xl`, zebra rows, status badges, row actions), filters row above tables, `Pagination` below.

**Forms (login, register, editors):** centered white card on cream background, labels above fields, field-level
errors in danger color, primary coral submit button full width.

## 6. States (required by the PDF)
- Loading: skeleton cards (gray pulsing blocks shaped like the real cards) or `Spinner`; every route has `loading.tsx`.
- Empty: `EmptyState` with an icon, friendly sentence and a call-to-action button.
- Errors: `ErrorMessage` banner (danger soft background) + retry.
- Destructive actions: `ConfirmDialog` modal.
- Success: small toast or inline sage message.

## 7. Images
- User content images (hotels, activities, posts, airline logos) come from the backend: `/uploads/...`.
- Destination photos for the 8 seeded cities: free-license photos saved in `frontend/public/images/destinations/`
  as `cairo.jpg, dubai.jpg, london.jpg, new_york.jpg, paris.jpg, tokyo.jpg, riyadh.jpg, frankfurt.jpg`.
- When an image is missing, show a soft gradient placeholder with an icon (never a broken image).
- Use `next/image` (add the backend host to `images.remotePatterns` if needed) or plain `<img>` for `/uploads` paths.

## 8. Responsive
Mobile first. Grids: 1 column on phones, 2 on tablets, 3-4 on desktop. Test every page at ~390px width.
