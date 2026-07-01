# PickleWhere — Project Overview

> A guided tour of **what PickleWhere is**, **every screen**, and **what each one does**.
> For build/run/deploy details and conventions, see [`CLAUDE.md`](CLAUDE.md).

---

## 1. What is PickleWhere?

**PickleWhere is a web app for finding and booking pickleball courts across Metro Cebu, Philippines.**

It serves three audiences:

- **Players** — search for courts, compare them, check live availability, and book a slot. No account is required (you can book as a guest); an optional account lets you track your bookings.
- **Court operators (owners)** — claim/list their venue, manage courts and availability, and verify player payments.
- **Platform admins** — review "list your court" applications, onboard owners, and oversee every court, booking, and payment on the platform.

A key idea: courts that *haven't* signed up yet still appear as **"discovery only"** listings — visible and searchable, but not bookable online. This makes the directory useful from day one and gives operators a reason to join.

Payments are handled out-of-band via **GCash**: the player uploads a payment screenshot + reference, and an operator/admin verifies it to confirm the booking.

**Live at:** `https://picklewhere.vercel.app`

---

## 2. Tech stack (short version)

Next.js 14 (App Router) · TypeScript · Tailwind (custom neo-brutalist design system) · MongoDB + Mongoose · NextAuth (credentials, JWT) · Zustand (bookmarks/compare) · React Hook Form + Zod · Cloudinary (image uploads) · Mailgun (email) · Google Maps · Vercel + MongoDB Atlas in production.

---

## 3. Roles & authentication

Everyone lives in **one `users` collection**, distinguished by `role`:

| Role | Who | Notes |
|------|-----|-------|
| `PLAYER` | Optional player accounts | Books courts; tracks bookings. |
| `OWNER` | A court operator | Tied to exactly one court (`courtId`). |
| `ADMIN` | Platform staff | No court; oversees the whole platform. |

There are **two NextAuth credential providers**:

- **`player`** — used at `/account/login` and after registration. Lands on `/account`.
- **`admin`** — used at `/admin/login` by both `OWNER` and `ADMIN`. Lands on `/admin`.

`middleware.ts` protects `/admin/*` (the login and forgot pages are excluded). The session carries `role`, `courtId`, and `userType`. A player who is approved as a court owner has their existing account **upgraded in place** to `OWNER` during invite setup (they then log in via the operator login).

---

## 4. Core concepts

- **Court (venue)** — a place with a name, slug, city, address, coordinates, photos, amenities, rating, price, and an `isBookable` flag. May be owned (`adminId`) or unclaimed/"discovery only".
- **Court Unit** — an individual playing court inside a venue (label, surface, indoor/outdoor, day/night pricing). A venue has one or more units; **bookings target a unit**.
- **Availability is derived, not stored.** There is no slot table — open hours are computed from a unit's operating hours minus existing bookings and owner **blackout** windows.
- **Booking** — a guest or player reservation of a unit for a date + time range. Has a `bookingRef` (e.g. `PW-XXXX`) and a status: `PENDING → CONFIRMED → COMPLETED` (or `CANCELLED`).
- **Payment** — GCash proof (reference + screenshot) attached to a booking; an operator/admin verifies it to confirm the booking.
- **Partner Application** — a "list your court" request with proof-of-ownership documents; flows through `PENDING → CONTACTED → APPROVED → ONBOARDED` (or `REJECTED`).

---

## 5. Public screens (players & visitors)

These live under `app/(public)/` and share the public `Navbar` + `Footer`.

### Home — `/`
The marketing landing page.
- **Hero** with a `HeroSearch` box and clickable **city chips** (each links to the search page pre-filtered by city).
- **"How it works"** — three steps: *Find a court → Book a slot → Pay & play*.
- **Popular Courts** — three featured court cards, with a "View All Courts" link.
- Cached/regenerated every 10 minutes (ISR); renders a shell gracefully if the DB is briefly unavailable.

### Find Courts (search) — `/courts`
The core discovery screen, a three-pane layout:
- **Filters sidebar:** City/area dropdown, free-text search (matches name/city/address, debounced), court type (All/Indoor/Outdoor), a **max-price-per-hour slider**, sort (Top Rated / Price asc / Price desc), and a date picker (carried into the booking flow).
- **Map (desktop only):** a lazy-loaded Google Map of results; hovering a result highlights its pin, and pins/cards can be added to compare.
- **Results list:** court cards showing photo, indoor/outdoor tag, **bookmark (heart)** button, name, price/hr, rating + review count, city (and distance if available), a **Compare** toggle, a **"Discovery only"** badge for non-bookable courts, and a **"Book Now" / "View Details"** button.
- **Compare tray + modal:** select up to **3** courts to compare side-by-side in a popup (`CompareModal`).

### Court detail — `/courts/[slug]`
A single venue page.
- **Header/photos**, rating, location.
- **About the Court** — description plus Indoor/Outdoor and surface-type badges.
- **Courts at this Venue** — a card per unit (label, indoor/outdoor, surface, price, night-rate note).
- **Amenities** grid.
- **Location** — map + a "Get Directions" link to Google Maps.
- **Booking sidebar (`BookingBox`)** — pick a date, a unit, and a run of hours, then proceed to book. (Non-bookable "discovery" courts show details only.)

### Book — `/courts/[slug]/book`
The full booking form (`BookingForm`); redirects to the detail page if the court isn't bookable.
- **Calendar** to choose a date.
- **Court (unit) picker** when a venue has more than one unit.
- **Time grid:** tap a start time, then tap a later time to book multiple consecutive hours (tap again to clear). Unavailable hours are struck through.
- **Booking summary** (venue, court, date, time, duration, total).
- **Player details:** full name, **mobile number** (validated as a PH mobile), email. Prefilled for logged-in players.
- Submitting creates a `PENDING` booking and continues to checkout.

### Checkout — `/checkout`
GCash payment step.
- Shows the court's **GCash QR / payment method(s)** and amount due.
- The player enters the **GCash reference** and uploads a **payment screenshot** (image preview shown; auto-compressed before upload).
- Submitting records a `Payment` and sends the player to the confirmation page.

### Booking confirmation / receipt — `/booking/[ref]`
- Confirms the booking was submitted/confirmed, with a **status timeline** (Submitted → Verifying → Confirmed).
- Shows booking details (ID, venue, court, date, time, amount, masked GCash ref).
- Links to "View My Bookings" and "Find Another Court".

### My Bookings — `/bookings`
Guest-friendly booking lookup (no login needed).
- Search by **email** or **booking ID** (`PW-XXXX`).
- Filter by All / Confirmed / Pending / Cancelled.
- Each result: **View Receipt**, **Cancel** (when pending/confirmed), and **Book Again** (when cancelled).

### Account dashboard — `/account`
Logged-in player home (redirects to login if not a player).
- Greets the player, lists **their bookings** with status badges and "View Receipt" links.
- Quick links to Find Courts and **Sign Out**.

### Player login — `/account/login`
Email + password sign-in (provider `player`). Links to register and to "Forgot password?" (`/forgot?type=player`). Reminds users they can always book as a guest.

### Register / Sign up — `/account/register`
Create an optional player account: full name, email, **mobile number (optional, PH-format validated when entered)**, **password + confirm password** (with a **show/hide "view password" toggle**). On success, the user is signed in automatically.

### Saved courts — `/saved`
Courts the player bookmarked (stored client-side via Zustand/localStorage). Renders saved court cards; **self-heals** by dropping bookmarks that no longer resolve. Empty state nudges the user to tap the heart on a court.

### List Your Court (partner application) — `/partner`
Public application form for operators (`PartnerApplyForm`): venue/court name, your name, email, **mobile number** (PH-validated), city, number of courts (optional), **address** (optional), a free-text message, and **1–3 proof-of-ownership documents** (images show a thumbnail preview; PDFs show a document icon; all auto-compressed/limited for upload). Submission emails the team and acknowledges the applicant.

### Owner setup (invite-gated) — `/owner/setup?token=…`
The page a newly approved owner reaches from their single-use, 7-day email invite.
- Validates the token and shows the assigned court.
- Owner sets their **name + password** (with confirm).
- Completing it **creates a new OWNER account, or upgrades an existing player account** to OWNER, links the court, and consumes the invite. Owners always set their own password — admins never do.

### Forgot / reset password — `/forgot?type=player|admin`
OTP-based reset (`ForgotPasswordForm`): request a 6-digit code by email, then set a new password (with confirm). The `type` selects which login the reset applies to.

### About — `/about` and Help — `/help`
Static informational pages (what PickleWhere is / FAQ-style help).

---

## 6. Operator & admin screens (the `/admin` portal)

These live under `app/(admin)/` behind `middleware.ts` and the `admin` provider. They share the `AdminShell` + `AdminSidebar`. Most pages are **role-aware**: a platform `ADMIN` sees the whole platform; an `OWNER` sees only their own court.

### Operator login — `/admin/login`
Email + password sign-in for owners and admins (provider `admin`). Links to "Forgot password?" (`/forgot?type=admin`) and to `/partner` for prospective owners.

### Dashboard — `/admin`
Role-aware home.
- **Platform admin:** stat cards — Discovered courts, Court Owners, Total Bookings, Active (bookable) courts, **Pending Payments**, **Pending Applications** (links to the applications inbox), and **Verified Revenue** — plus a **"Courts by City"** bar chart.
- **Owner:** an operations overview — Pending Payments, Today's Bookings, Utilization — with a **payment-verification queue** and **today's bookings** list.

### Applications inbox — `/admin/applications` *(platform admin only)*
Review queue for "list your court" requests (`ApplicationsInbox`).
- Filter by status (All / Pending / Contacted / Approved / Onboarded / Rejected).
- Each application shows contact details, address, message, and proof documents.
- Actions: **Mark Contacted**, **Approve** (then **assign a court** — create a new one from the application *or* claim an existing unclaimed/discovery court — which emails the owner a single-use invite), **Reject** (with an optional reason emailed), **Resend Invite**, and **Delete**.

### Bookings — `/admin/bookings`
A table of bookings (`BookingsTable`). Platform admin sees **all** bookings; an owner sees **only their court's** bookings.

### Payments — `/admin/payments`
GCash verification (`PaymentVerifyCard`). Shows **Awaiting Verification** (pending) and a **History** table. Platform admin sees all payments; an owner sees only their court's. Verifying a payment confirms the booking and triggers a confirmation email.

### Courts — `/admin/courts`
- **Platform admin:** a searchable list of every court (`CourtsAdminList`) to manage.
- **Owner:** the **Court Profile Editor** + **Units Manager** for their single court (profile, photos, amenities, payment methods, and the venue's individual units/pricing).

### Edit a court — `/admin/courts/[id]` *(platform admin)*
Edit a specific court's profile, its units, and payment methods (`CourtProfileEditor` + `UnitsManager`).

### Availability — `/admin/slots` *(owner only)*
Per-unit availability management (`AvailabilityManager`): operating hours minus **blackout** windows the owner blocks off. Platform admins are redirected to `/admin/courts`.

### Court Owners — `/admin/owners` *(platform admin only)*
Manage owner accounts (`OwnerManager`): view, disable, or remove owners. This is **manage-only** — owners are created through the application → invite → self-setup flow, not by an admin typing a password.

---

## 7. Key end-to-end flows

**Guest booking:**
`/courts` (search) → `/courts/[slug]` (pick date + unit + hours) → `/courts/[slug]/book` (player details) → `/checkout` (GCash ref + screenshot) → `/booking/[ref]` (receipt, status: Pending). An operator verifies the payment in `/admin/payments` → booking becomes **Confirmed** + the player gets a confirmation email.

**Owner onboarding:**
Operator submits `/partner` (with proof docs) → platform admin approves in `/admin/applications` and assigns a court (new or existing) → owner receives a single-use, 7-day email invite → owner sets their password at `/owner/setup` (creating a new OWNER account, or upgrading their existing player account) → owner manages their court via the `/admin` portal.

**Password reset (OTP):**
`/forgot?type=player|admin` → email a 6-digit code → enter code + new password.

---

## 8. API endpoints (grouped)

All under `app/api/`. Public endpoints are noted; the rest require an authenticated session (and are scoped by role).

| Area | Routes | Purpose |
|------|--------|---------|
| **Auth** | `auth/[...nextauth]`, `auth/forgot`, `auth/reset` | NextAuth handler; request/verify OTP password reset. |
| **Courts** | `courts`, `courts/[id]` | Search/list courts (public); fetch/update a court. |
| **Units** | `units`, `units/[id]` | A venue's individual courts and their pricing. |
| **Availability** | `availability` | Derived open hours for a unit on a date. |
| **Blackouts** | `blackouts`, `blackouts/[id]` | Owner-blocked time windows. |
| **Bookings** | `bookings`, `bookings/[id]` | Create a guest/player booking (public); retrieve/cancel; operator lists (scoped). |
| **Payments** | `payments`, `payments/[id]` | Record GCash proof (public); verify/reject (operator/admin). |
| **Applications** | `applications`, `applications/[id]`, `applications/upload` | Submit (public) / review / approve+invite; upload proof docs. |
| **Owners** | `owners`, `owners/[id]`, `owners/setup` | Manage owners; validate + consume the setup invite (public, token-gated). |
| **Players** | `players` | Register a player account (public). |
| **Cities** | `cities` | Distinct cities/areas that have courts (drives filters). |
| **Upload** | `upload` | Generic Cloudinary upload (e.g. court photos/QR). |
| **Health** | `health` | DB + integration (Cloudinary/Mailgun/Maps) status. |

---

## 9. Data models

Defined in `models/` (Mongoose):

- **User** — everyone, by `role` (ADMIN / OWNER / PLAYER); optional `phone`; OWNER has `courtId`.
- **Court** — venue (name, slug, city, address, coordinates, photos, amenities, rating, price, `isBookable`, `adminId` → owner, `paymentMethods[]` with QR images).
- **CourtUnit** — a playing court within a venue (label, surface, indoor, day/night pricing).
- **Blackout** — an owner-blocked time window (feeds availability).
- **Booking** — guest/player reservation (court + unit + date + time range, `bookingRef`, status).
- **Payment** — GCash proof (reference + Cloudinary screenshot) → verified to confirm a booking.
- **PartnerApplication** — "list your court" request (contact info, address, proof docs, status, invite fields).
- **OtpToken** — single-use, 10-minute, 6-digit password-reset codes (hashed).

---

## 10. Design system

Polished, photographic **tennis-club** style (redesigned mid-2026): soft rounded cards, subtle navy-tinted shadows, generous consistent spacing, and uppercase **Sora** headings with **Space Grotesk** (buttons/labels) and **Hanken Grotesk** (body). Palette: deep **court-green** primary, a softened **tennis-lime** accent (`pickle-volt`), a **royal-blue** secondary band, **navy ink** (`deep-ink`) for text/borders, and a near-white **paper** background. Reusable UI primitives live in `components/shared/ui/` (Button, Card, Field, Chip, SectionHeading). Icons use a **subset** of Material Symbols plus a custom pickleball-paddle SVG (`components/shared/Icon.tsx`). The Find Courts page uses a Google-Maps-style layout (sticky search + filter chips, full-bleed map, floating results panel). Design tokens live in `tailwind.config.ts` and `app/globals.css`.
