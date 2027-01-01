<div align="center">

<img src=".github/readme/banner.webp" width="100%" alt="PickleWhere: find and book pickleball courts across Metro Cebu" />

<br />

<a href="https://picklewhere.vercel.app"><img alt="Live site" src="https://img.shields.io/badge/live-picklewhere.vercel.app-b6e23f?style=flat-square&labelColor=0b1510&logo=vercel&logoColor=white" /></a>
<img alt="Next.js 16" src="https://img.shields.io/badge/Next.js-16-ffffff?style=flat-square&labelColor=0b1510&logo=nextdotjs&logoColor=white" />
<img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-strict-3178c6?style=flat-square&labelColor=0b1510&logo=typescript&logoColor=white" />
<img alt="MongoDB" src="https://img.shields.io/badge/MongoDB-Mongoose-47a248?style=flat-square&labelColor=0b1510&logo=mongodb&logoColor=white" />

</div>

<br />

**PickleWhere** is a web app for finding and booking pickleball courts across Metro Cebu,
Philippines. Players search, compare and book a court without needing an account. Court
operators get a portal for their courts, availability and payments.

Courts that have not joined yet still appear as **discovery-only** listings, so the directory
is useful from day one and operators have a reason to sign up.

## Screenshots

<img src=".github/readme/popular-courts.webp" width="100%" alt="Popular courts on the PickleWhere home page" />

<p align="center">
  <img src=".github/readme/court-details.webp" width="50%" alt="Court details page for The Courtside Cebu" /><!--
  --><img src=".github/readme/how-it-works.webp" width="50%" alt="How it works: find a court, book a slot, pay and play" />
</p>

## Features

| For players | For court operators | For platform admins |
| --- | --- | --- |
| Search by city, type, price and rating | Court profile, photos and amenities | Review "list your court" applications |
| Ask in plain English, e.g. "indoor courts in Mandaue under ₱500 tonight" | Units with day and night pricing | Onboard owners by invite |
| Compare up to three courts side by side | Blackout windows for closures | Oversee every court, booking and payment |
| Pick consecutive hours on a live time grid | Verify GCash payment proofs | Courts-by-city dashboard |
| Book as a guest, or sign in to track bookings | Today's bookings and utilisation | **Today at a glance** across the platform |
| Read an AI summary of what players say | **Today at a glance**: what needs you and what's new | |
| Save favourite courts and leave reviews | | |
| Chat to find a court or start a booking, then pay on checkout | | |

**How booking works.** Availability is derived, not stored: open hours are a unit's operating
hours minus confirmed bookings and blackouts. Several players may hold a `PENDING` booking for
the same hour; the first whose GCash payment the owner verifies gets `CONFIRMED`, and the
others are released and emailed.

## AI features

Four optional features run on [Groq](https://groq.com) (`openai/gpt-oss-20b`). Without a
`GROQ_API_KEY` each one switches off and the site behaves as it did before.

| Feature | Where | What it does |
| --- | --- | --- |
| **Ask PickleWhere** | Find Courts search | Turns a sentence into the existing filters (city, type, date, sort) plus budget, time of day and amenities. "Near me" sorts by distance from your device's location, and "courts I can book" keeps only bookable ones. What it understood shows as chips you can remove one by one. |
| **What players say** | Court page, above the reviews | A short summary with up to three pros and cons, rewritten in the background when reviews change. Needs at least three reviews with comments. |
| **Chat assistant** | Every public page except Find Courts, checkout and booking | A side-panel chat that finds courts (nearest first when you share your location), shares what players say about one, and checks a booking request ("book Velocity tomorrow 3 to 5 PM") against live availability. It answers with a booking card; tapping **Book and pay** creates the booking and opens checkout, where the player pays the court. |
| **Today at a glance** | Owner and admin dashboards | A button beside the title opens a side panel listing what needs you (payments to review, clashing bookings, games to mark played, new applications) and what's new, each linking to where it's handled. |

**Safety and privacy.**

- The key is server-only and never reaches the browser.
- Every reply must match a strict JSON schema and is checked again with Zod and plain value
  checks. For example, a city must exist in the database, a date must fall within 60 days, and
  a briefing headline may not quote a number or time that isn't in the records.
- In the briefing, the AI writes only the headline and the order of the rows. The rows
  themselves are counted and worded from live records.
- In the chat, the AI only reads the message into fields (court, day, time, hours). Every court,
  time and price in a reply comes from the database, and nothing is booked until the player taps
  the card, which goes through the normal bookings API.
- No names, emails, phone numbers or booking references are sent. Reviews go as rating and
  comment text only, and anything that looks like an email or phone number is blanked from chat
  messages first.
- Your location is asked for only when you tap Nearest, Use my location or search "near me". It
  is rounded to about 100 m, never sent to the AI and never stored. Find Courts sorts by it in
  your browser; the chat uses it on the server only to sort courts.
- Results are cached and only rewritten when the underlying data changes. Search and chat are
  rate-limited per visitor, and the whole site stops at 900 AI calls a day.

**Cost.** Groq's free plan needs no card and can't bill you. When a limit is hit, Groq answers
`429` and the feature falls back to its non-AI version until the limit resets.

## Tech stack

| Layer | Tools |
| --- | --- |
| App | Next.js 16 (App Router, Turbopack), React 19, TypeScript |
| UI | Tailwind CSS with a custom neo-brutalist design system, lucide icons, light and dark themes |
| State and forms | Zustand (bookmarks, compare), React Hook Form, Zod |
| Data | MongoDB Atlas, Mongoose |
| Auth | NextAuth (credentials, JWT) with player, owner and admin roles |
| Services | Cloudinary (photos, payment proofs), Mailgun (email), MapLibre GL + OpenFreeMap (maps, no key), Groq (AI, optional) |
| Hosting | Vercel |

## Getting started

You need **Node.js 20** and either a MongoDB Atlas connection string or Docker.

```bash
npm install
cp .env.example .env.local   # set MONGODB_URI and NEXTAUTH_SECRET
npm run seed                 # demo courts, units, owners and a sample booking
npm run dev                  # http://localhost:3000
```

Cloudinary, Mailgun and Groq keys are optional in development; without them those services fall
back to stubs. Maps need no key. [`/api/health`](http://localhost:3000/api/health) shows the
database status and which integrations are live or stubbed.

To turn the AI features on, create a free key at [console.groq.com](https://console.groq.com)
and set `GROQ_API_KEY` in `.env.local` (and in your host's environment for production).
Never give it a `NEXT_PUBLIC_` prefix. `GROQ_MODEL` is optional; any override must support
Groq's strict JSON-schema mode.

<details>
<summary><b>Demo logins, local MongoDB, and scripts</b></summary>

<br />

`npm run seed` creates a demo platform admin, an owner account for each bookable court, and a
sample player. The logins are defined in [`scripts/seed.ts`](scripts/seed.ts); use them only
against a local development database.

To run MongoDB locally instead of Atlas:

```bash
docker compose up -d   # Mongo 7 on :27017
# MONGODB_URI=mongodb://localhost:27017/picklewhere
```

| Command | What it does |
| --- | --- |
| `npm run dev` | Development server |
| `npm run build` / `npm run start` | Production build and server |
| `npm run lint` | ESLint |
| `npm run type-check` | `tsc --noEmit` |
| `npm run seed` | Seed demo data |
| `npm run import:courts` | Load the production court directory |
| `npm run ai:digests` | Write "What players say" for courts that already have reviews (`--force` rewrites all) |

</details>

## Project structure

```text
app/(public)/    player flow: home, search, court detail, booking, checkout, account
app/(admin)/     operator and admin portal: dashboard, bookings, payments, courts, applications
app/api/         REST routes: courts, units, availability, bookings, payments, reviews, auth, health
components/      ui/ primitives and shared/ pieces (CourtCard, CourtMap, BookingBox, ...)
lib/             database, environment, Cloudinary, Mailgun, Groq AI, utilities
models/          Mongoose schemas
store/           Zustand stores
scripts/         seed and import scripts
```

See [`PROJECT_OVERVIEW.md`](PROJECT_OVERVIEW.md) for a tour of every screen.

## License

PickleWhere is not open source. You may read the code and run an unmodified copy to evaluate it.
Any other use needs written permission from [kntucky-y](https://github.com/kntucky-y). See [LICENSE](LICENSE).

<br />

<p align="center"><sub>Built in Cebu by <a href="https://github.com/kntucky-y">Kent Jester Gatchalian</a></sub></p>
