<div align="center">

# PickleWhere

### Find a court. Book a slot. Play more pickleball.

<p>
  <a href="https://picklewhere.vercel.app"><img src="https://img.shields.io/badge/Live%20demo-picklewhere.vercel.app-000000?style=for-the-badge&logo=vercel&logoColor=white" alt="Live demo" /></a>
  <a href="https://github.com/kntucky-y/PickleWhere"><img src="https://img.shields.io/badge/Repository-181717?style=for-the-badge&logo=github&logoColor=white" alt="Repository" /></a>
</p>

<img src="https://raw.githubusercontent.com/kntucky-y/PickleWhere/main/public/images/hero.jpg" width="900" alt="PickleWhere hero image" />

</div>

## Overview

PickleWhere is a full-stack court discovery and booking platform for Metro
Cebu. Players can search nearby courts, compare availability, reserve a slot,
and manage bookings. Court operators get a separate portal for courts,
availability, bookings, payments, and staff.

Courts that have not joined the platform can still appear in discovery mode,
so players can see what is nearby even when online booking is unavailable.

## Product flow

```text
Discover nearby courts
        │
        ▼
View court details and availability
        │
        ▼
Choose a slot → sign in → book
        │
        ▼
Manage bookings and operator availability
```

## Screenshots and visual direction

<p align="center">
  <img src="https://raw.githubusercontent.com/kntucky-y/PickleWhere/main/public/images/court.jpg" width="30%" alt="PickleWhere court discovery" />
  <img src="https://raw.githubusercontent.com/kntucky-y/PickleWhere/main/public/images/cta.jpg" width="30%" alt="PickleWhere call to action" />
  <img src="https://raw.githubusercontent.com/kntucky-y/PickleWhere/main/public/images/join.jpg" width="30%" alt="PickleWhere operator onboarding" />
</p>

The interface uses a bold neo-brutalist visual system with high-contrast
surfaces, clear booking actions, and a map-first discovery experience.

## Features

### Player experience

- Search and browse courts
- Court details, photos, and availability
- Slot selection and booking checkout
- My bookings and booking history
- Bookmarks and court comparison
- Google Maps integration

### Operator portal

- Court profile management
- Availability and slot management
- Booking and payment views
- Staff accounts
- Dashboard metrics

### Platform

- NextAuth authentication
- MongoDB-backed data model
- Cloudinary media support
- Mailgun email integration
- Health endpoint showing live and stubbed integrations
- Seeded demo data for local development

## Tech stack

- **App:** Next.js 14 App Router, React, TypeScript
- **UI:** Tailwind CSS and a neo-brutalist design system
- **State:** Zustand
- **Data:** MongoDB and Mongoose
- **Authentication:** NextAuth
- **Media:** Cloudinary
- **Email:** Mailgun
- **Maps:** Google Maps
- **Deployment:** Vercel

## Getting started

### Requirements

- Node.js 20+
- MongoDB Atlas, or Docker for local MongoDB

### Setup

```bash
npm install
cp .env.example .env.local
```

Set `MONGODB_URI` and `NEXTAUTH_SECRET`. Cloudinary, Mailgun, and Maps keys
are optional during local development and fall back to stubs.

```bash
npm run seed
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### Demo accounts

After seeding:

| Role | Email | Password |
|---|---|---|
| Owner | `owner@smasharena.ph` | `password123` |
| Staff | `staff@smasharena.ph` | `password123` |

Use demo credentials only in a local development database.

### Optional local MongoDB

```bash
docker compose up -d
# MONGODB_URI=mongodb://localhost:27017/picklewhere
```

## Scripts

| Command | Purpose |
|---|---|
| `npm run dev` | Start the development server |
| `npm run build` | Create a production build |
| `npm run start` | Run the production build |
| `npm run lint` | Run ESLint |
| `npm run type-check` | Run TypeScript checks |
| `npm run seed` | Seed demo courts, slots, users, and bookings |

## Project layout

```text
app/(public)/     Player discovery and booking flow
app/(admin)/      Operator dashboard and management portal
app/api/          REST routes for courts, slots, bookings, auth, and health
components/       UI primitives and shared booking components
lib/              Database, environment, media, email, and utilities
models/           Mongoose schemas
store/            Zustand state
scripts/seed.ts   Demo data
```

## License

All rights reserved. See the repository for license details.
