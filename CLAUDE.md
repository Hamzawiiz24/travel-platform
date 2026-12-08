# Travel Planning & Booking Platform - Claude Code briefing

GIU Software Project I (Winter 2026). Team of 4. Milestone 1 (NestJS backend) is DONE.
Now: **Milestone 2 = Next.js frontend + integration. Deadline 11/12.**

## Before doing anything
1. Read `docs/milestone2/part-0-shared.md` (rules for everyone).
2. Read the part file of the student you are helping:
   - Part 1 (leader): `docs/milestone2/part-1-leader.md`
   - Part 2: `docs/milestone2/part-2-flights.md`
   - Part 3: `docs/milestone2/part-3-hotels.md`
   - Part 4: `docs/milestone2/part-4-itineraries-blog.md`
3. The official requirements are in `docs/requirements/requirements.txt` (IDs like ACC-01, FLT-11).
   They are the source of truth for business rules.
4. Read `docs/milestone2/design-system.md` and LOOK at the mockup images in `docs/milestone2/design/`.
   Every page must match that look (Voyage brand, cream/coral/ink palette, Inter + Playfair Display, rounded cards).
   The mockups define the look; the requirements define the features.

## Stack
- `backend/`: NestJS 11 + Mongoose + MongoDB Atlas. Runs on http://localhost:3000, Swagger at /api/docs.
- `frontend/`: Next.js App Router + TypeScript + Tailwind. Runs on http://localhost:3001.
- The frontend calls the backend through Next.js rewrites (`/api/*` and `/uploads/*`), so the browser
  sees one origin and the httpOnly auth cookies just work.

## Commands
- Backend: `cd backend` then `npm run start:dev`, tests: `npm test`
- Frontend: `cd frontend` then `npm run dev` (port 3001), checks: `npm run lint` and `npm run build`

## Hard rules
- NEVER store tokens in localStorage/sessionStorage or JS variables (ACC-19). Auth = httpOnly cookies set by the backend.
- Use the shared helpers in `frontend/src/lib` and components in `frontend/src/components/ui`. Do not create a second API client.
- Frontend checks never replace backend validation/authorization. If a rule is missing in the backend, fix the backend.
- Every page needs loading, error and empty states. Destructive actions need a confirmation dialog.
- Follow the rendering strategy table in part-0 and be able to justify it.
- Work in small slices: one page or one component at a time. After each working slice: run lint, then commit
  with a Conventional Commit message that includes the requirement ID, e.g. `feat(fe-flights): search results page (FLT-11)`.
- Explain the code to the student before committing; they must defend every line in the discussion.
- Never commit `.env`, `.env.local` or secrets. Never paste secrets into chats.
- Add an entry to `AI_PROMPTS.txt` (bottom of the file) for each important prompt.
