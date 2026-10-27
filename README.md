# PickleWhere

Web app for finding **and** booking pickleball courts across Metro Cebu. Court operators who
haven't joined still appear as nearby courts (discovery only, no booking).

**Stack:** Next.js 14 (App Router) · TypeScript · Tailwind + neo-brutalist design system ·
MongoDB / Mongoose · NextAuth · Zustand · Cloudinary · Mailgun · Google Maps · Vercel.

## Getting started

```bash
# 1. Install deps (Node 20)
npm install

# 2. Configure environment
cp .env.example .env.local
#   → set MONGODB_URI (Atlas connection string)
#   → set NEXTAUTH_SECRET  (openssl rand -base64 32)
#   Cloudinary / Mailgun / Maps keys are optional — they fall back to stubs.

# 3. Seed demo data (courts, slots, admins, sample booking)
npm run seed

# 4. Run
npm run dev      # http://localhost:3000
```

Health check: [http://localhost:3000/api/health](http://localhost:3000/api/health) reports DB
status and which integrations are live vs stubbed.

### Demo accounts (after seeding)

| Role  | Email                  | Password      |
|-------|------------------------|---------------|
| Owner | owner@smasharena.ph    | password123   |
| Staff | staff@smasharena.ph    | password123   |

## Scripts

| Command            | Purpose                          |
|--------------------|----------------------------------|
| `npm run dev`      | Dev server                       |
| `npm run build`    | Production build                 |
| `npm run start`    | Run production build             |
| `npm run lint`     | ESLint                           |
| `npm run type-check` | `tsc --noEmit`                 |
| `npm run seed`     | Seed demo data into MongoDB      |

## Local MongoDB (optional)

Production uses MongoDB Atlas. To run Mongo locally with Docker instead, use the included
`docker-compose.yml`:

```bash
docker compose up -d        # starts Mongo 7 on :27017
# then set MONGODB_URI=mongodb://localhost:27017/picklewhere
```

## Project layout

```
app/(public)   public player flow (home, search, court detail, booking, checkout, my-bookings…)
app/(admin)    operator portal (dashboard, bookings, payments, availability, court profile, staff)
app/api        REST routes (courts, slots, bookings, payments, auth, health)
components/     ui/ (primitives) + shared/ (CourtCard, BookingForm, CourtMap, …)
lib/           db, env, cloudinary, mailgun, utils
models/        Mongoose schemas (Court, Slot, Booking, Payment, Admin)
store/         Zustand (bookmarks, compare)
scripts/seed.ts demo data
```
