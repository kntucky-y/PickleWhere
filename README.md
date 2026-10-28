<div align="center">

<img src=".github/readme/banner.webp" width="100%" alt="PickleWhere: find and book pickleball courts across Metro Cebu" />

<br />

<a href="https://picklewhere.vercel.app"><img alt="Live site" src="https://img.shields.io/badge/live-picklewhere.vercel.app-b6e23f?style=flat-square&labelColor=0b1510&logo=vercel&logoColor=white" /></a>
<img alt="Next.js 14" src="https://img.shields.io/badge/Next.js-14-ffffff?style=flat-square&labelColor=0b1510&logo=nextdotjs&logoColor=white" />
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
| Compare up to three courts side by side | Units with day and night pricing | Onboard owners by invite |
| Pick consecutive hours on a live time grid | Blackout windows for closures | Oversee every court, booking and payment |
| Book as a guest, or sign in to track bookings | Verify GCash payment proofs | Revenue and courts-by-city dashboard |
| Save favourite courts | Today's bookings and utilisation | |

**How booking works.** Availability is derived, not stored: open hours are a unit's operating
hours minus existing bookings and blackouts. A booking moves from `PENDING` to `CONFIRMED` once
the operator verifies the player's GCash reference and screenshot.

## Tech stack

| Layer | Tools |
| --- | --- |
| App | Next.js 14 (App Router), React 18, TypeScript |
| UI | Tailwind CSS with a custom neo-brutalist design system, lucide icons, light and dark themes |
| State and forms | Zustand (bookmarks, compare), React Hook Form, Zod |
| Data | MongoDB Atlas, Mongoose |
| Auth | NextAuth (credentials, JWT) with player, owner and admin roles |
| Services | Cloudinary (photos, payment proofs), Mailgun (email), Google Maps |
| Hosting | Vercel |

## Getting started

You need **Node.js 20** and either a MongoDB Atlas connection string or Docker.

```bash
npm install
cp .env.example .env.local   # set MONGODB_URI and NEXTAUTH_SECRET
npm run seed                 # demo courts, units, owners and a sample booking
npm run dev                  # http://localhost:3000
```

Cloudinary, Mailgun and Maps keys are optional in development; without them those services fall
back to stubs. [`/api/health`](http://localhost:3000/api/health) shows the database status and
which integrations are live or stubbed.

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

</details>

## Project structure

```text
app/(public)/    player flow: home, search, court detail, booking, checkout, account
app/(admin)/     operator and admin portal: dashboard, bookings, payments, courts, applications
app/api/         REST routes: courts, units, availability, bookings, payments, reviews, auth, health
components/      ui/ primitives and shared/ pieces (CourtCard, CourtMap, BookingBox, ...)
lib/             database, environment, Cloudinary, Mailgun, utilities
models/          Mongoose schemas
store/           Zustand stores
scripts/         seed and import scripts
```

See [`PROJECT_OVERVIEW.md`](PROJECT_OVERVIEW.md) for a tour of every screen.

<br />

<p align="center"><sub>Built in Cebu by <a href="https://github.com/kntucky-y">Kent Jester Gatchalian</a></sub></p>
