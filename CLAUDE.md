# CLAUDE.md — PickleWhere

> **Maintenance rule:** keep this file current. When you add/rename a model, route, page,
> env var, or land a non-obvious fix, update the relevant section **and** add a one-line dated
> entry to the **Changelog** at the bottom. This file is the project's context cache — prefer
> reading/updating it over re-scanning the whole codebase.

## What it is
Web app to **find and book pickleball courts in Metro Cebu**. Court operators who haven't joined
still appear as "discovery only" listings (visible, not bookable). Players can book as guests
(no account) or with an optional account. Live at `https://picklewhere.vercel.app`.

## Stack
Next.js 16 (App Router, Turbopack) · React 19 · TypeScript · Tailwind (custom neo-brutalist design system) · MongoDB +
Mongoose · NextAuth (credentials, JWT) · Zustand (bookmarks/compare) · React Hook Form + Zod ·
Cloudinary (images) · Mailgun (email) · MapLibre GL + OpenFreeMap (OSM maps, no key) · Groq (AI search, review
summaries, operator briefings and the chat assistant, optional) · Vercel hosting + MongoDB Atlas (prod).

## Commands  (Node 20 is keg-only — prefix every command)
```bash
export PATH="/opt/homebrew/opt/node@20/bin:$PATH"
npm run dev | build | start | lint | type-check
npm run seed           # demo data into MONGODB_URI (bookable courts + demo logins; their password is hard-coded in scripts/seed.ts)
npm run import:courts   # PROD load: 51 real Cebu discovery courts + platform admin (ADMIN_EMAIL/PASSWORD)
npm run migrate-users   # one-time: legacy admins+players → unified `users` collection
npm run ai:digests      # write "What players say" for courts that already have reviews (needs GROQ_API_KEY; --force rewrites all)
```
Local DB is **Docker Mongo** (`docker compose up -d` → Mongo 7 on :27017); switch `MONGODB_URI`
in `.env.local`. Health: `/api/health` (DB + integration live/stub status). The Claude Preview
MCP launches via `.claude/launch.json` (absolute node@20 npm path).

## Directory map
```
app/(public)/   home, /courts (search+map), /courts/[slug] (detail), /courts/[slug]/book,
                /checkout, /booking/[ref], /bookings, /compare, /saved, /partner, /forgot,
                /about, /help, /account (login, register), /owner/setup
app/(admin)/admin/  login, (dashboard), applications, bookings, payments, slots (availability),
                    courts, courts/[id], owners
app/api/        ai/search, ai/chat, applications(+/[id], /upload), auth([...nextauth], forgot, reset), availability,
                blackouts(+/[id]), bookings(+/[id]), cities, courts(+/[id]), health,
                owners(+/[id], /setup), payments(+/[id]), players, reviews, units(+/[id]), upload
models/         User, Court, CourtUnit, Blackout, Booking, Payment, Review, PartnerApplication,
                OtpToken, RateLimit, AiBriefing
lib/            auth, session, db, env, data, serialize, availability, booking, units, pricing,
                reviews, cloudinary, mailgun, otp, invite, imageUpload, amenities, utils,
                apiError, logger, rateLimit, validation, groq, aiServer, aiSearch, aiChat, chatTypes,
                reviewDigest, briefing, geo, deviceLocation
components/shared/  Navbar, Footer, CourtCard, CourtMap, LazyCourtMap, mapStyle, BookingBox, BookingForm,
                    HeroSearch, BookmarkButton, CompareModal, PartnerApplyForm, ForgotPasswordForm,
                    Icon, SessionProvider, AutoRefresh, RefreshSoon,
                    chat/ (ChatAssistant, ChatReplyView, ChatBookingCard)
components/admin/   AdminShell, AdminSidebar, ApplicationsInbox, AvailabilityManager, BookingsTable,
                    BriefingPanel, BriefingDrawer, CourtPicker, LocationPicker,
                    CourtProfileEditor, CourtsAdminList, OwnerManager, PaymentMethodsEditor,
                    PaymentVerifyCard, SectionNav, UnitsManager
scripts/        seed, import-courts, migrate-users, test-email, generate-review-digests, data/cebu-courts.json
```

## Data model (key entities)
- **User** (`models/User.ts`) — ONE collection for everyone, by `role`: `ADMIN` (platform, no court) /
  `OWNER` (**may hold several courts**; `courtId` = the one currently being managed) / `PLAYER`. Replaced the old separate
  `Admin`+`Player` collections (migrate with `npm run migrate-users`).
- **Court** — a venue (name, slug, city, coordinates, photos, amenities, `isBookable`,
  `adminId`→owner, `paymentMethods[]` with QR images, legacy `gcashNumber/Name`). `rating` +
  `reviewCount` are a **denormalised cache DERIVED from Review** (recomputed on every review write,
  `lib/reviews.ts`) — never set them by hand. `reviewDigest` (AI "What players say": summary, ≤3
  pros/cons, `basedOn`, `sourceHash`) is the same kind of derived cache (`lib/reviewDigest.ts`) and
  is deliberately absent from the court PATCH allow-list.
- **CourtUnit** — an individual playing court within a venue (label, surface, indoor, day/night
  `pricing`). A venue has ≥1 unit; bookings target a unit.
- **Availability is DERIVED, not stored** — there is no Slot collection. `lib/availability.ts` +
  `/api/availability` compute open hours from a unit's operating hours minus **CONFIRMED** bookings
  (PENDING bookings do NOT block — see the booking model) and **Blackout** ranges. **Blackout** = an
  owner-blocked time window.
- **Booking** — guest or player; references court+unit+date+time range; `bookingRef` (PW-XXXX);
  status PENDING→CONFIRMED→COMPLETED/CANCELLED. **First-come, first-verified model:** several players
  may hold a PENDING booking for the same slot (PENDING doesn't block availability). The first booking
  whose **payment is verified** becomes CONFIRMED and OWNS the slot; the verify handler then
  auto-cancels every overlapping PENDING booking, rejects their payments, and emails those players
  (`sendSlotTaken`). An `active` field (pre-save hook = `status is CONFIRMED|COMPLETED`) backs a
  **partial unique index** on `{unitId,date,startTime}` where `active:true` → at most one CONFIRMED
  booking per slot (guards the exact-start race; the verify handler covers multi-hour overlaps).
- **Payment** — GCash proof (ref + Cloudinary screenshot); the **court OWNER** (not the platform
  admin — API 403s admins) VERIFIES → booking CONFIRMED + overlapping pending bookings released.
- **Review** (`models/Review.ts`) — a player's `rating` (1–5) + `comment` for a court. A logged-in
  player leaves ONE review per court (partial unique `{courtId,playerId}`); seeded/historical reviews
  carry only `playerName`. Every write recomputes `Court.rating`/`reviewCount` (`lib/reviews.ts`).
  `POST /api/reviews` (player-only, rate-limited, upserts) · `GET /api/reviews?courtId=` (public list).
- **PartnerApplication** — "list your court" request; requires `documents[]` (proof-of-ownership
  uploads) and `address` (so admins can verify the venue); statuses
  PENDING/CONTACTED/APPROVED/REJECTED/ONBOARDED + invite fields.
- **OtpToken** — single-use, 10-min, 6-digit password-reset codes (hash stored).
- **AiBriefing** — the cached AI headline + row order for an operator dashboard's "Today at a
  glance", one doc per scope (`court:<id>` or `platform`), keyed by a `sourceHash` of the facts.
  Derived like `reviewDigest`; holds no personal data.

## Auth & roles
NextAuth credentials, JWT (`lib/auth.ts`). **Two providers by id**: `admin` (operators: ADMIN|OWNER)
and `player` (**any** active account — see the role rule below). Login callback → `/api/auth/callback/admin` (operators) or `/callback/player`.
`proxy.ts` (Next 16's name for middleware; it runs on the Node runtime) protects `/admin/*` (login + forgot excluded). Session carries `role`, `courtId`,
`userType`. Helpers in `lib/session.ts`: `requirePlatformAdmin`, `requireOwner`, `canAccessCourt`.

## Key flows
- **Booking (guest):** search `/courts` → detail `/courts/[slug]` (pick date+unit+hours, tap to
  select/deselect) → `/courts/[slug]/book` → `/checkout` (GCash QR + screenshot) → `/booking/[ref]`.
  Operator verifies the payment → booking CONFIRMED + confirmation email.
- **Owner onboarding:** owner submits `/partner` (with proof docs) → admin approves in
  `/admin/applications`, assigns a court (create new or claim existing). **New owner:** emails a
  **single-use, 7-day** setup link → they set their own password at `/owner/setup`; admins never set
  owner passwords (`lib/invite.ts`). **Already an owner:** no setup link — the court is attached to
  their existing account, the application goes straight to ONBOARDED, and `sendOwnerCourtAdded` tells
  them to sign in as usual and pick the new venue from the sidebar court switcher.
- **Password reset (OTP):** `/forgot?type=player|admin` → email code → reset. (`lib/otp.ts`)
- **AI (Groq, 2026-12-04).** All four features switch off cleanly without `GROQ_API_KEY`
  (`/api/health` reports `ai: stub`): search works by name as before, court pages show no summary,
  the operator briefing keeps its rows with a plain headline, and the chat launcher isn't rendered.
  - **Ask PickleWhere** (`/courts`): Enter, or the dropdown's Ask row, sends the sentence to
    `POST /api/ai/search`. City/type/sort/date land in their existing chips; budget, time of day
    (`isOpenDuring` vs operating hours) and amenity tags (`AMENITY_TAGS`, regexes over the free-text
    amenity labels) filter the list **and the map's pins**. The understood filters show as removable
    chips above the results. A `?q=` of 3+ words (the home hero) is asked on arrival.
    "near me" (`NEAR_ME` in `lib/geo.ts`, read from the player's words; "near IT Park" stays a
    place) comes back as sort `distance`, and "book"/"reserve" (`ASKS_TO_BOOK`) as `bookable`, a
    "Bookable online" chip.
    **Gotcha: never let the model compute a date.** It returns a `day` word (today/tomorrow/a
    weekday/weekend) and `resolveDay()` turns it into a Cebu date; left to the model, "this saturday"
    came back as a Wednesday. Only a calendar date the player typed passes through as `date`.
  - **What players say** (court page): `refreshReviewDigest` runs inside `after()` in
    `POST /api/reviews`, so a review never waits on the AI; it skips the call when the hashed review
    set is unchanged. Needs ≥3 commented reviews. Backfill existing courts with `npm run ai:digests`.
  - **Today at a glance** (owner + platform-admin dashboards): a header button with a count of what
    needs them opens `BriefingDrawer`, a right-side panel (it sat inline at first and pushed the
    dashboard down). `getBriefing()` (`lib/briefing.ts`) counts the rows from live records on every
    render — payments to review (with clashes and games already played), games to mark played,
    no payment method; new applications, expired invites, payments stuck >24h — each linking to its
    page. **The AI writes only the headline and the row order, never a row.** It once reworded a
    clash row into "approve one to free the 4:00 PM slot" for a 6 PM game, so rows stay
    server-worded and a headline quoting any number or time absent from the facts is dropped
    (`quotesOnlyFacts`). The rewrite runs in `after()`, cached per scope by fact hash and limited to
    1 per 2 minutes and 40 a day per scope; the owner page's AutoRefresh shows it, the admin page
    refreshes once (`RefreshSoon`). Owners get one only for a court whose `adminId` is theirs.
  - **Chat assistant** (`ChatAssistant`, public layout; off on `/courts`, `/checkout` and
    `/courts/[slug]/book`): a launcher opens a `SidePanel` chat backed by `POST /api/ai/chat`
    (`lib/aiChat.ts`). **The model only reads the message into fields** (intent, court, unit, day,
    start/end/hours, search filters); every sentence about a court, time or price is written by the
    server from the DB. Intents: search (same value checks as Ask), about (rating, hours, the cached
    review digest), book, other (small talk; a reply quoting a digit, ₱ or "booked/confirmed" is
    replaced by a fixed line). **Booking is a proposal, never a booking:** `book()` checks live
    slots (`getUnitAvailability`) and returns a `ChatProposal`; only the player tapping **Book and
    pay** on `ChatBookingCard` posts to the normal `POST /api/bookings` (which re-checks slot and
    price, rate-limits and emails), then opens `/checkout`. On a court page the slug goes with each
    message so "this court" resolves. A search that says book/reserve lists only bookable courts.
    "Near me" replies set `askLocation`, so the panel shows **Use my location** and asks again with
    it; then courts sort nearest first with "600 m away", and "book the nearest court" picks the
    closest bookable one (a court name only overrides "nearest" if typed in that message).
    Shared AI helpers (`resolveDay`, `askedDate`, `isSameOrigin`)
    live in `lib/aiServer.ts`; the side panel is `components/shared/ui/SidePanel.tsx`, shared with
    the briefing (its `onClose` must be memoised: the focus effect depends on it).
  - **Security rules (keep them):** the key is server-only (no `NEXT_PUBLIC_`; `lib/groq.ts` is
    imported only by server code: routes, `lib/briefing.ts` and scripts). Every call uses strict JSON-schema output **and** zod, then
    a value check (`sanitize` in the search route: city must be in the DB list, price 50–20,000,
    date 0–60 days out, keyword must appear in what the player typed; `clean` in the digest strips
    links/emails/phones/markup). Untrusted text goes in JSON-encoded and the prompts say to ignore
    instructions in it. Only rating + comment text are sent for digests — no names — and the
    briefing sends only counts, waits, times and court labels (no players, refs or contacts). The chat
    route blanks emails, PH mobiles and 7+ digit runs before the model sees a message, keeps the last 8
    turns (user ≤300 chars), and never takes contact details: those go in the card's form straight to
    the bookings API. **Location** comes only from a player's tap (`requestDeviceLocation`, rounded
    to ~100 m) and is never sent to the model, logged or stored: Find Courts sorts it in the browser
    (no `lat`/`lng` to `/api/courts`), and the chat sends it in the POST body, where the route rounds
    it again and uses it only to sort and label courts. The search and chat routes
    are same-origin only (`Sec-Fetch-Site`/`Origin`) and rate-limited per IP (search 8/min, 60/day;
    chat 10/min, 40/day), and all
    AI calls share a 900/day budget (`groq:day`). Logs carry the HTTP status only, never the text.

## Design system
**Polished tennis-club look** (redesigned 2026-07-01, away from the old neon neo-brutalism):
`court-green #08502B` (primary), `pickle-volt #B5DD3F` ("tennis lime" accent — was neon `#CCFF00`),
`royal-blue #2E50D4` (secondary band), `deep-ink #16223D` (navy ink — was `#121212`),
`lime-soft #EEF7D4` (pill tint), `background #FBFCF8` (paper). Soft blurred shadows (the
`.shadow-hard*` classes in `globals.css` were redefined to navy-tinted soft shadows — same class
names, soft result), rounded corners (cards `rounded-2xl`, controls `rounded-lg`, buttons/chips
`rounded-full`), uppercase **Sora** display/headings (was Anton) + **Space Grotesk** (buttons/labels)
/ **Hanken Grotesk** (body), via `next/font` (`--font-sora` etc.).
**Reusable primitives in `components/shared/ui/`** — `Button`/`buttonClass`, `Card`/`cardClass`,
`Field`/`inputClass`, `Chip`, `SectionHeading`, `Skeleton`/`SkeletonCard` (pulsing `surface-variant`
placeholders for loading states — use these for a wait instead of a spinner or a blank gap),
`useConfirm()` in `ConfirmDialog` (the in-app confirm/prompt). `Button` has `danger` (filled, to confirm a
removal) and `dangerOutline` (to offer one) variants. Use these
instead of re-inlining the card/button/input classes so shape + spacing stay consistent.
**No native dialogs.** `window.confirm`/`prompt`/`alert` are blocked in sandboxed iframes (the action
silently never ran), can't be styled and ignore dark mode — use `const [confirm, confirmDialog] =
useConfirm()`, `await confirm({ title, tone: "danger" })` (resolves `null` on cancel, or the optional
`reason` text), and render `{confirmDialog}`. **Spacing convention:** sections `py-16 md:py-24`,
card grids `gap-6`, in-card stacks `gap-4`, form fields `space-y-5`.
**Operator UI: statuses, switches, actions (2026-11-26).** Owners were confused about how the admin
worked, so it follows three rules. **(1) One status vocabulary** — `components/admin/StatusBadge.tsx`
maps every raw value to a plain read-only label with a hover explanation: bookings Payment to review /
Awaiting payment / Confirmed / Played / Cancelled (`bookingStatus(status, paymentStatus)` splits
PENDING by whether a payment is in), payments To review / Approved / Rejected, applications New /
Contacted / Invite sent / Owner joined / Rejected, owners Active / Suspended. Never render a raw enum.
Filters reuse the same words, with counts. **(2) A status is never a button.** Clickable status pills
(the courts list's and the owner list's used to flip state) read as labels; settings are
`Switch`/`SwitchRow` (`components/shared/ui/Switch.tsx`, role="switch", On/Off text) that save the
moment they're flipped, and actions are buttons named for what they do. Court visibility is always
**Listed** (`isActive`) and bookability **Online booking** (`isBookable`) — "Active" used to mean
both. **(3) One next step per row**, in words: Review payment (opens `PaymentReviewDialog`, which shows
the proof and spells out both outcomes), Mark as played, or a note saying why there's nothing to do.
Anything with side effects confirms first and says what they are.
Icons: Material Symbols **subset** (see gotcha) + a custom **pickleball** paddle SVG in
`components/shared/Icon.tsx` (`name="pickleball"`). Tokens in `tailwind.config.ts`.
**Dark mode (2026-07-05):** every color token is `rgb(var(--token) / <alpha-value>)`; the RGB triplets
live in `app/globals.css` (`:root` = light, `.dark` = the tokens that flip — surfaces, `on-*`,
`outline*`, and `deep-ink`/`court-green`/`lime-soft` as *text*). Theme is managed by **next-themes**
(`components/shared/ThemeProvider.tsx`, `attribute="class"`, system default) with a
`ThemeToggle` in the navbar + admin sidebar. **Gotcha:** `deep-ink`, `court-green` and `error` flip
for text, so brand/status **backgrounds** with white text must use the fixed `bg-deep-ink-fixed` /
`bg-court-green-fixed` / `bg-error-fixed`, and text sitting on the lime accents uses
`text-deep-ink-fixed`. Use surface tokens (e.g. `bg-surface-container-lowest`) instead of literal
`bg-white`. The map swaps OpenFreeMap **Positron → Dark** with the theme (`mapStyleUrl`, a real dark
basemap — not a CSS filter), both recoloured to the site palette (see Maps gotcha 8); pins recolour in place.
**Hover variants:** `hover:[&>child]:…` compiles to `> child:hover` (fires only over the child) —
write `[&:hover>child]:…` when the *parent's* hover should restyle a child.
**Hover only where it exists (2026-11-26):** `tailwind.config.ts` sets `future.hoverOnlyWhenSupported`,
so `hover:`/`group-hover:` compile inside `@media (hover:hover) and (pointer:fine)` — a tap on a phone
no longer leaves a hover colour stuck on. **Gotcha:** arbitrary `[&:hover…]:` variants are *not*
covered; prefix them with `[@media(hover:hover)_and_(pointer:fine)]:` (see `AvailabilityManager`) or a
tap restyles half the element. Never hide a control until hover without a touch fallback.
**Interaction defaults (`globals.css` base):** `touch-action: manipulation` + no tap highlight on every
tappable element, and a `:active` `brightness(.93)` pressed state (a filter, so it never fights a
positioning transform). Keyboard focus keeps the **browser's own two-tone ring** on purpose — a single
brand colour vanished on the dark hero/footer/brand bands. `Button`/`buttonClass` adds a 2px hover lift
and a 0.97 press scale (`motion-safe:`), the `ease-soft` curve, and 44px small buttons on phones.
**Responsive type:** page titles are `text-headline-lg-mobile md:text-headline-lg` (32→48px) and display
heroes `text-headline-lg-mobile md:text-display-lg` (32→80px) — 48/80px on a phone overflowed `/about`.
**Navbar breakpoint is `lg`, not `md`:** the full bar (3 links + theme toggle + 2 auth pills) needs
~800px, so at 768 it wrapped onto two lines; below 1024 it's the menu button and drawer. Its longest
state (an owner browsing as a player: My Account + Switch to Court Owner) still fits on one line at 1024.
**Full-screen pages:** put `pw-fullscreen` on the page root (and its Suspense fallback). The public
layout's `:has(.pw-fullscreen)` rules make the shell exactly `h-dvh` and hide the footer — pure CSS, so
the prerendered HTML is already right. `/courts` uses it. Only the map goes edge to edge: the navbar
keeps the same centered container as every other page (a full-width /courts navbar was tried and reverted).

## Critical conventions & gotchas (hard-won — don't reintroduce)
- **Dates/timezone:** NEVER `new Date().toISOString().slice(0,10)` (UTC → off-by-one in Cebu+8).
  Use `todayStr()` (Asia/Manila) and `toDateStr(d)` (local) from `lib/utils.ts`.
- **Mongo on serverless:** `lib/db.ts` caches the connection but **resets the promise on failure**
  so a transient Atlas hiccup doesn't permanently break a warm Vercel function.
- **Cap the connection pool — Atlas M0 allows 500 connections in total.** Every warm Vercel instance
  keeps its **own** pool and the driver's default `maxPoolSize` is **100**, so 4 warm instances
  reserve 400 (80%) even while idle — which is exactly what tripped the Atlas "connections above 80%"
  alert. `lib/db.ts` therefore pins `maxPoolSize: 5`, `minPoolSize: 0` and `maxIdleTimeMS: 30_000`
  (the driver default is `0` = *never* close an idle socket). A serverless function serves one request
  at a time, so a handful of sockets is ample. The one-off `scripts/*` cap their pools too, since
  running `import:courts` against Atlas would otherwise open another 100 on top of production.
- **Vercel 4.5MB body limit:** base64 file uploads in a JSON body must stay under it. Images are
  compressed client-side in `lib/imageUpload.ts` (`toUploadDataUri`); PDFs capped ~3MB. Applies to
  partner docs; payment screenshots & court photos upload the same way (watch the limit).
- **Icon font subset:** `app/layout.tsx` requests Material Symbols with `icon_names=` (only the
  icons used → 15KB vs 1.1MB). **Add any NEW `<Icon name="…">` to that list** or the glyph is blank.
- **Map performance:** `LazyCourtMap` only mounts the map (MapLibre, ~250KB gz, `ssr:false`) when it
  scrolls into view. On /courts the map is the primary surface on **both** mobile and desktop now (mobile shows a
  draggable bottom sheet over the live map), so it mounts on mobile too.
- **Maps = MapLibre GL + OpenFreeMap (since 2026-11-25; was Google Maps).** Shared setup lives in
  `components/shared/mapStyle.ts` (`createMap`, `mapStyleUrl`, `pinElement`/`paintPin`). Hard-won:
  **(1) Worker URL** — MapLibre guesses its worker's URL from its own file, which 404s once webpack
  bundles it. `scripts/copy-maplibre-worker.mjs` (run by **`predev`/`prebuild`**) copies the
  self-contained worker to `public/maplibre-gl-worker.js` (git-ignored) and `createMap` points
  `setWorkerUrl` at it. Don't "simplify" to `new URL(…, import.meta.url)`: it works in dev, but the
  production minifier re-parses the emitted `.mjs` as a classic script and fails the build. **(2) Never replace a marker's
  DOM mid-click** — a pin click re-renders, and swapping the pin's SVG detached the clicked node, so
  MapLibre lost track of it (no popup, and it counted as a bare-map click). `paintPin` recolours the
  SVG **in place**. **(3) Attribution must stay visible** (OpenFreeMap/OpenMapTiles/OSM): on mobile
  /courts the bottom sheet covers the corner, so the bottom-right controls move under the chips
  (`max-md:[&_.maplibregl-ctrl-bottom-right]:top-32`). **(4) Geocoding is Nominatim** (OSM, free):
  its policy allows ≤1 req/s and no autocomplete/bulk, so it only runs on the "Find from address"
  button, which stays busy ≥1s. It matches literally — bracketed notes are stripped, but
  abbreviations ("Pres.") can still miss; the picker then says to drop the pin by hand.
  **(5) Map containers use `isolate`** so MapLibre's controls/markers stack inside the map and never
  rise above the sticky navbar or the /courts overlays. "Get Directions" is still a plain
  google.com/maps link (free, opens the player's Maps app).
  **(6) OpenFreeMap is served from our own origin (`/ofm/…`).** EasyPrivacy — on by default in
  uBlock Origin and Brave Shields — blocks `||tiles.openfreemap.org/planet` (the TileJSON + every
  vector tile), which gave those visitors a blank grey map. `createMap`'s `transformRequest`
  (`viaOwnOrigin`) rewrites every `https://tiles.openfreemap.org/…` request (style, TileJSON, tiles,
  glyphs, sprites) to `/ofm/…`, and a `rewrites()` entry in `next.config.mjs` proxies it back to
  OpenFreeMap. Rewrite per request, not by editing `mapStyleUrl`: the style and TileJSON themselves
  name absolute OpenFreeMap URLs. Tile URLs are transformed on the main thread, so the worker only
  ever fetches same-origin. **(7) A map that can't draw shows a note, never a grey box.**
  `onMapFailure()` fires on a style or TileJSON error, or when every tile fails (one bad tile or
  sprite doesn't count); `CourtMap` and `LocationPicker` swap in `MAP_FAILURE_TEXT`. The map and
  fallback nodes need distinct `key`s, or React reuses the map's div and MapLibre's canvas stays
  inside the note. On /courts the note is moved clear of the overlays from the page wrapper
  (`[&_.pw-map-fallback]`), same pattern as the controls in (3).
  **(8) The basemap wears the brand palette.** Positron and Dark ship pure greyscale, so `brandStyle`
  (`mapStyle.ts`) recolours land, water, greenery, roads, runways and labels by layer id through
  MapLibre's `transformStyle` — the style JSON is edited before it's committed, so it survives
  `setStyle`'s incremental diff (a one-off repaint on `style.load` would not). Palettes live in
  `PALETTE` (light pastels, dark muted tones); a layer a style lacks is simply skipped. **Swap themes
  with `setMapTheme(map, dark)`, never `map.setStyle`** — MapLibre reuses the constructor's transform
  for later `setStyle` calls, which would recolour the new style with the *old* theme's palette.
- **CLS:** client-fetched lists reserve height / Suspense fallbacks use the layout min-height so the
  footer doesn't jump.
- **next/image:** remote hosts must be in `next.config.mjs` `remotePatterns`
  (unsplash, res.cloudinary.com, placehold.co).
- **Don't CDN-cache operator-controlled state.** `s-maxage`/`stale-while-revalidate` on a route
  handler is served by the Vercel CDN and **`revalidatePath` cannot purge it** (that only clears
  Next's own caches). `/api/courts`(+`/[id]`) therefore set **no** Cache-Control — they carry
  `isBookable`, which an owner can flip at any time. Pages that render court state (the ISR'd
  `/courts/[slug]`, `/courts`, `/`) are purged via `revalidateCourt()` on every court write instead —
  a **page's** ISR entry *is* purged by `revalidatePath` (verified against a prod build), which is
  exactly why pages may cache what route handlers may not.
- **`revalidate` alone does not cache a `[param]` route.** A dynamic segment with no
  `generateStaticParams` is server-rendered on **every** request and `revalidate` is silently
  ignored — `/courts/[slug]` shipped that way for months (15 DB queries per 5 views). Equally, a
  server component that reads **`searchParams`** is always dynamic. If a page should be cached:
  give it `generateStaticParams`, keep `searchParams` out of it, and confirm with the build marker
  (`●` = prerendered, `ƒ` = per-request) plus `x-nextjs-cache: HIT` — not by assuming.
- **Reading a query param in a client component:** prefer `window.location.search` in an effect.
  `useSearchParams()` opts the component out of prerendering (its subtree renders only after JS),
  which on `/courts/[slug]` left the booking card blank in the HTML.
- **Nothing is ever hard-deleted — archive instead.** `DELETE` handlers set a flag, never remove the
  row: `isArchived` on **User** and **PartnerApplication**, `isActive:false` on **Court**,
  **CourtUnit** and **Blackout**. Deleting for real would orphan bookings/payments and destroy the
  proof documents that show a venue was vetted. **When you add an archivable model, filter every
  read** (`{ isArchived: { $ne: true } }`) — an unfiltered query is how an archived blackout would
  keep blocking an hour. Use `$ne` rather than `false`/`true` so rows predating the field still pass.
  Restore = `PATCH { isArchived: false }`; archived accounts also can't sign in (`lib/auth.ts`).
- **An owner can hold MULTIPLE courts — ownership is `Court.adminId`, not `User.courtId`.**
  `User.courtId` only remembers which court they're *currently* managing (every operator query is
  scoped to it); the list of courts they own is `Court.find({ adminId })`. So: to ask "do they own
  this?" query `Court.adminId`; to ask "what are they looking at?" read the session `courtId`.
  Switching goes through `PATCH /api/owners/active-court` (persists) **and** a NextAuth
  `update({ courtId })` (refreshes the JWT) — **both re-verify ownership**, so a forged client value
  is rejected in either path. Anything that acts on "the owner's court" in bulk (disable, archive,
  remove) must use `withdrawAllOwnerCourts`/`detachAllOwnerCourts` — hitting only `User.courtId`
  would leave their other venues taking bookings with nobody to verify payments.
- **Roles are additive downwards, never upwards.** An OWNER/ADMIN may sign in at the **player**
  portal (they book courts too); a PLAYER may never sign in at the operator portal. Never filter the
  player provider by `role` — that's what locked upgraded owners out of their own player account.
  Portal access is decided by **`userType`** (`admin` vs `player`), which the provider stamps, *not*
  by `role`; `proxy.ts` enforces `userType === "admin"` for `/admin/*`.
  **The same trap bites every `role:"PLAYER"` query, not just login.** Profile save, forgot-password
  and reset all filtered on it and so broke for an owner/admin using the player side — profile save
  returned *"Account not found"*. Player-side lookups scope by **session id** or by email with no
  role filter; only operator-side lookups keep `role: { $in: ["ADMIN","OWNER"] }`.
- **Booking status belongs to the court OWNER.** A platform admin gets 403 from
  `PATCH /api/bookings/[id]` if it sends a `status` — same principle as payment verification. Keep
  the UI gate (`canProcess` in `BookingsTable`) in step with the API rule.
- **Every change that affects someone emails them (2026-11-27).** Who hears about what:
  - **Booking cancelled** (`PATCH /api/bookings/[id]`): by the owner → the player gets
    `sendBookingCancelledByCourt` (with the court's contact details if they paid); by the player → a
    `sendBookingCancelledReceipt` for them plus `sendOwnerBookingCancelled` for the owner. Sent only
    on the actual change, so cancelling twice can't email twice.
  - **Owner suspended, restored or removed** (`/api/owners/[id]`) → `sendOwnerAccessChanged`.
    Archiving an owner sends nothing, since it also blocks their player sign-in.
  - **A platform admin hides a court or turns off its online booking** (`/api/courts/[id]` PATCH or
    DELETE) → `sendCourtListingChanged`, naming only the fields that changed. The owner's own
    switches email nobody.
  - **Password reset** → `sendPasswordChanged`, a "wasn't you?" security notice.
  - Every send is best-effort (`.catch(logError)`), so a mail failure never undoes the change. When
    you add an action with a side effect on someone else, add its email too, and say so in the
    confirm dialog.
- **An owner who loses access withdraws their court.** Disabling or archiving an owner calls
  `withdrawCourtBookability()` (`lib/ownerCourt.ts`) → `isBookable:false`, because nobody is left to
  verify payments. The court stays `isActive` (discovery-only). Re-enabling does **not** auto-reopen
  booking — that's a deliberate decision by the owner/admin.
- **Index new query shapes.** `Payment` shipped with no indexes, so the owner's queue COLLSCANned on
  every load + every AutoRefresh poll. Mongoose `autoIndex` is on (default), so declaring
  `Schema.index(...)` is enough — it's built on first use in prod.
- **Error handling:** API route handlers wrap their body in `apiHandler()` (`lib/apiError.ts`) and
  read JSON via `parseJson(req)` so a malformed body is a clean 400 and any thrown error is a
  structured, logged JSON response (not a bare 500). Throw `new ApiError(status, message)` for a
  specific client-safe error (e.g. `502` when a Cloudinary upload fails); emails after a state
  change stay best-effort (`.catch(logError)`). Server logging is `logError(scope, err, meta)`
  (`lib/logger.ts`) → `console.error` (Vercel logs; no external service). Recovery UI: App Router
  error boundaries (`app/global-error.tsx`, `app/(public)/error.tsx`, `app/(admin)/error.tsx`) render
  a branded "Try again" instead of a crash screen. Client fetches that feed a loader (BookingBox /
  BookingForm) must `.catch()` → stop the loader + show an inline Retry, or they hang forever.

## Security & privacy (hard-won — keep these in place)
- **Rate limiting is MongoDB-backed** (`lib/rateLimit.ts` + `models/RateLimit.ts`) — a fixed-window
  counter per (name+IP, time bucket) with a TTL index; works across serverless instances and needs no
  extra service. Use `enforceRateLimit(req, name, {limit, windowSec})` (returns a 429 `NextResponse`
  or null) in route handlers; login is throttled inside `authorize()` in `lib/auth.ts`. It **fails
  open** on DB error. Applied to: login, forgot, reset, register, bookings POST, payments POST,
  applications POST, both upload endpoints, and guest booking lookups.
- **No open PII lookups.** `GET /api/bookings` returns bookings only for the logged-in player
  (session-scoped) or an operator; **guests must use the booking ref** (`/api/bookings/[ref]`), which
  is the per-booking bearer secret. `PATCH /api/bookings/[id]` lets non-admins set **only**
  `status:"CANCELLED"` (no notes / no other status). Don't reintroduce an `?email=` list path.
- **Booking refs are crypto-random** (`generateBookingRef` uses `globalThis.crypto`), since they act
  as bearer tokens.
- **Every write allow-lists its fields — never pass the raw body to `create`/`findByIdAndUpdate`/
  `Object.assign`.** Owners are semi-trusted, so a raw body lets them set things they shouldn't
  (`rating`/`reviewCount` are a derived cache; `adminId` is ownership; `slug`). `/api/courts` POST+PATCH
  allow-list; `/api/units/[id]` + `/api/players` use Zod schemas. **Every `/api/*/[id]` GET/PATCH that
  returns or mutates PII must `requireAdmin`+`canAccessCourt` (or session-scope)** — Mongo ObjectIds
  are guessable, so an id is not an authorization.
- **`NEXTAUTH_SECRET` fails fast in production** (`lib/env.ts` throws if unset when
  `NODE_ENV==='production'`) so JWTs are never signed with the insecure dev fallback.
- **Regex/user input:** escape user text with `escapeRegExp` before any `$regex` (see
  `/api/courts` `q`); clamp numeric query params with `Number.isFinite`.
- **Security headers** are set centrally in `next.config.mjs` (`headers()`): CSP, HSTS, `X-Frame-
  Options: DENY`, `nosniff`, `Referrer-Policy`, `Permissions-Policy`. The CSP allowlists Nominatim
  (connect), Cloudinary, Unsplash, and the font hosts — map requests are same-origin (`/ofm/…`, see
  the Maps gotcha), so OpenFreeMap needs no entry; scripts keep `'unsafe-inline'/'unsafe-eval'` (Next hydration). **If you add a new external origin (script/img/connect), add it to the CSP** or
  it'll be blocked.
- **Private proofs are `type:authenticated` + signed URLs.** Payment screenshots and partner
  proof-of-ownership docs go up via `uploadPrivate()` (`lib/cloudinary.ts`), which stores an opaque
  `"<resourceType>:<publicId>"` id — **never a URL**. `signedUrl(id)` mints the viewable link at read
  time (`withProof`/`withBookingProof` in `lib/data.ts`, and `/api/payments` GET). Unsigned requests
  get **401**. Rows created before this hold a plain `https` URL and `signedUrl()` passes them through,
  so no migration was needed. Court photos stay **public** (`uploadImage`) — they're on the public site.
  **Gotcha: PDFs must upload as `resource_type:"raw"`** — Cloudinary refuses to deliver a PDF stored
  under `image` (account-level restriction), which is why partner PDFs 401'd even for admins before.
- **`npm audit` is clean** (0 findings, 2026-11-25, after the Next 16 upgrade). **Gotcha:**
  `npm audit fix` can miss an in-range transitive fix (it left `brace-expansion` 1.x vulnerable), so run
  `npm update <pkg>` to catch those. Run that on its own: combined with other packages it skipped
  ESLint's copy.
- **Next 16 conventions.**
  - Route `params` and page `searchParams` are **Promises**. Write
    `{ params }: { params: Promise<{ id: string }> }` and `const { id } = await params;`. Sync access was
    removed.
  - Lint is **ESLint 9 flat config** (`eslint.config.mjs`): `npm run lint` runs `eslint app components
    lib`, since `next lint` no longer exists.
  - `next build` and `next dev` both use **Turbopack**. There's no webpack config.
- **Known follow-ups (not yet done):**
  - `eslint-plugin-react-hooks` 7's React Compiler rules (`set-state-in-effect`: 22 hits in 18 files;
    `refs`: 3 in the map components) are set to **warn**. Rework those effects on purpose, then
    restore the rules to error.
  - ESLint 9 reports 8 unused `eslint-disable` directives.
  - Next 16 needs **Node ≥ 20.9**, so check the Vercel project's Node setting.
  - Next 16's dev server suggests `loading="eager"` on the `/courts` LCP image.

## Deployment (Vercel)
**Region (perf-critical):** `vercel.json` pins functions to **`sin1` (Singapore)** to sit next to the
Atlas cluster (**AWS ap-southeast-1**, 3-node replica set). Vercel defaults to `iad1` (US-East), which
put every query ~220ms across the Pacific — pages make several queries, so loads/logins took ~5s.
**Keep the Vercel region and the Atlas region the same**; if the cluster ever moves, move this too.
GitHub repo auto-deploys `main`. Set env vars (Production scope): `MONGODB_URI` (Atlas, NOT
localhost), `NEXTAUTH_SECRET`, `NEXTAUTH_URL` (the live URL — set after first deploy, then
redeploy), `CLOUDINARY_*`, `MAILGUN_API_KEY`, `MAILGUN_DOMAIN` (mg.moodiary.dev, US region),
`ADMIN_NOTIFY_EMAIL`, `GROQ_API_KEY` (optional; `GROQ_MODEL` defaults to `openai/gpt-oss-20b`, and any
override must support Groq's strict JSON-schema mode). (Maps need **no** key — `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` is gone.) `ADMIN_EMAIL/ADMIN_PASSWORD` are only for
the `import:courts`/admin scripts (not runtime). Atlas Network Access must allow `0.0.0.0/0`
(Vercel IPs rotate). Real platform admin: `adminpicklewhere@gmail.com`.

## Changelog
- 2026-12-05 — **"Courts near me" works, and "what courts can I book?" lists only bookable courts.**
  Reported as: asking the chat what courts can be booked listed discovery-only courts too, and
  "courts near me" was ignored.
  - **Device location:** new `lib/geo.ts` (shared haversine `distanceKm`, moved out of
    `/api/courts`; `distanceLabel`; `coarse` rounding to ~100 m; `NEAR_ME`) and
    `lib/deviceLocation.ts` (`requestDeviceLocation`, plain-words errors). The browser is asked only
    after a player's action. Permissions-Policy already allowed `geolocation=(self)`.
  - **Find Courts:** a **Nearest** sort option, and an Ask saying "near me", ask for the position;
    cards show "1.4 km away" and sort nearest first, all in the browser. Declined → a toast and the
    list stays top rated. An Ask with book/reserve adds a "Bookable online" filter.
  - **Chat:** bookable-only searches; "courts near me" and "book the nearest court" ask for the
    location with a **Use my location** button, then answer with distances. A "Using your location
    · Stop" bar shows while it's in use; Start over clears it.

  Verified on local Docker Mongo with a real key and a stubbed browser position:
  - Chat: "what courts can I book?" → 10 bookable (was 12, with discovery-only); "courts near me"
    without and with a location; "book the nearest court tomorrow 3 to 5pm" → nearest bookable,
    priced; after a rating-sorted list "nearest" still picks by distance; a typed court name wins;
    "courts near IT Park" stays a place; a bookable follow-up ("only in mandaue").
  - Find Courts: Nearest (allowed and denied), Ask "bookable courts near me" → 10 courts nearest
    first with both chips, Ask "courts near me" denied → toast, top rated, no stuck skeleton; only
    `/api/courts?sort=rating` was requested.
  - Chat panel at 375 dark and 1280 light: the button's loading state, distances on rows, Stop.
  - type-check clean, lint 0 errors, build green (`/courts/[slug]` still ● with 60s ISR).
  - Testing used up the local 40/day chat limit, so only the localhost counter was reset in Docker.
  - Not verified: a real device's permission prompt, or production.
- 2026-12-05 — **Booking slots load faster, and a venue with no courts no longer spins forever.**
  Reported as "the available slots are loading so long". The slot grids waited on two client
  requests in a row: `/api/units`, then `/api/availability`. Each could be a cold start that has
  to connect to Atlas, and neither could start until the page had hydrated (~1.5s). Warm in
  production, slots appeared about 2s after navigation.
  - **Court page:** `BookingBox` now gets `units` from the page's own render, so it fetches only
    the slots, once, and waits for the `?date=` read so a deep link doesn't fetch twice.
  - **Book page:** rendered per request anyway, so it loads the units and the first day's slots on
    the server and passes them to `BookingForm`. The hours and the court page's selection are in
    the HTML, and the form fetches only when the player changes day or court.
  - **`getUnitAvailability`:** the court, bookings and blackouts queries now run together, so 2
    database round trips instead of 3, and it reads only the fields it uses.
  - **Bug:** a bookable venue with no units never fired the slot request, so its skeleton spun
    forever. That's what production's Warehouse Sports Club
    (`/courts/kitchenline-pickleball-center`) showed. Both views now say the venue hasn't added
    its courts and show its phone number. Its owner still needs to add a unit in Court Profile.
  - **Trade-off:** the court page's units are its ISR copy, up to 60s old, the same as the
    "Courts at this Venue" list. A unit archived in that window shows no slots.

  Verified locally:
  - Court page: one availability request, for the deep-linked day.
  - Book page: zero API requests on load, with the slots and the 3–5 PM selection in the HTML.
    Changing day refetches, and going back refetches.
  - A venue whose units were hidden (local data, restored after) shows the message on both
    pages.
  - The chat's booking proposal still prices correctly.
  - type-check clean, lint 0 errors, build green (`/courts/[slug]` still ● with 60s ISR).
- 2026-12-05 — **`POST /api/bookings` no longer books a hidden court or an archived unit.** It loaded
  both with `findById` and checked only `isBookable`, so a hand-made request could still book a court
  a platform admin had hidden (`Court.isActive:false` with `isBookable` still true). An archived unit
  was only caught indirectly, as a 409 from the availability check. Both lookups now filter
  `isActive: { $ne: false }`, so either case gets the route's existing 404 ("Court not found" /
  "Court unit not found"), and rows that predate the field still book. Verified against local Docker
  Mongo with Mailgun stubbed: hidden court → 404 and archived unit → 404, with no booking written;
  an active court and unit, and a court with no `isActive` field, → 201.
- 2026-12-05 — **Chat assistant: find, ask about and book a court in a chat.** "Ask PickleWhere"
  (bottom right on public pages) opens a side-panel chat. It finds courts, shares what players
  say, and turns "book Velocity tomorrow 3 to 5 PM" into a booking card checked against live
  availability (day/night prices summed per hour). **Book and pay** creates the booking through the
  normal API and opens checkout; the AI never books or takes payment. See "Chat assistant" under
  Key flows. New: `lib/aiChat.ts`, `lib/chatTypes.ts`, `lib/aiServer.ts` (shared with the search
  route), `app/api/ai/chat`, `components/shared/chat/`, `SidePanel` (extracted from
  `BriefingDrawer`); `send` added to the icon subset.

  Verified against local Docker Mongo with a real key:
  - Search, about, booking (Courts of Cebu 3–5 PM ₱1,100; Velocity 5–7 PM ₱1,150 across the 6 PM
    night rate), multi-turn follow-ups, "this court"/"it" on a court page, a discovery-only court
    refused, a past time with alternatives, prompt injection ignored, a phone number blanked.
    Replies in 0.5–1.6s.
  - Found while testing: "cheapest courts in mandaue" became a place filter and matched nothing;
    search words are now rejected as place names.
  - In the browser (1280 dark, 375 light): validation, the 409 and success paths (with
    `POST /api/bookings` stubbed in the page, so no booking or email was made), the card switching
    to "Continue to payment" after booking (so returning can't book twice), Escape and focus return,
    the error state's Try again, no overflow at 375, and the briefing panel after the refactor.
  - type-check clean, lint 0 errors, build green (`/courts/[slug]` still ● with 60s ISR).
  - Not verified: a real booking end to end from the chat (it would send a real email), iOS
    keyboard behaviour.
- 2026-12-04 — **Today at a glance: an AI briefing for owners and platform admins.** A button beside
  the dashboard title (with a count of what needs them) opens a right-side panel listing what needs
  them and what's new, each row a link to where it's handled. See "Today at a glance" under Key flows
  for the safety design. New: `lib/briefing.ts`, `models/AiBriefing.ts`, `BriefingPanel` (server) +
  `BriefingDrawer` (client), `RefreshSoon`; Booking gained `{createdAt}` and `{date,status}` indexes
  for the platform-wide counts; the court page's Reviews section got an `#reviews` anchor.

  Verified against local Docker Mongo with fake bookings, payments and an application:
  - Authorization: 7/7 cases — only the real owner of a court or a platform admin gets a briefing;
    a stranger, a player, a junk or NoSQL-style court id, or no court get none.
  - Headlines: "Review 4 pending payments now; the next game starts at 4:00 PM." (owner) and
    "Review the 1 new court application that has waited 2 days." (admin), shown after the refresh.
  - Panel: focus lands on Close, Escape/backdrop close it, focus returns to the button, a row link
    navigates; light + dark at 1280 and 375 with no overflow; dark contrast 8.66–14.66:1.
  - type-check clean, lint 0 errors, build green (`/courts/[slug]` still ● with 60s ISR).
- 2026-12-04 — **Tablet navbar.** At 768px the links and auth pills wrapped onto two lines. The full bar
  now starts at `lg` (1024px), with tighter link gaps until `xl`; tablets get the menu button, and the
  drawer uses the same 64px side padding as the logo above it. Checked at 768 and 1024 (worst-case labels
  included) and 1280; phones are unchanged.
- 2026-12-04 — **AI with Groq (free tier): Ask PickleWhere search + "What players say".** No new
  dependency: `lib/groq.ts` calls Groq's OpenAI-compatible endpoint with `fetch`, using
  `openai/gpt-oss-20b`, the cheapest production model with strict JSON-schema mode. See "AI" under Key
  flows for how it works and the security rules.

  Verified against local Docker Mongo with a real key:
  - Searches parse in 0.5–0.9s ("tonight" → today's evening, "this saturday" → the next date, "IT Park"
    kept as a place name).
  - A prompt-injection query returned no filters. A city not on the platform, ₱99,999 and a 2030 date
    were all dropped.
  - Too short/long → 400, cross-site or foreign Origin → 403, the 9th call in a minute → 429.
  - In the browser at 375px: examples on focus, the Ask row, loading skeleton, chips (9 → 12 courts
    when the price chip was removed), Clear.
  - `npm run ai:digests` wrote all 12 local summaries. A posted review returned in 142ms, and the
    summary was rewritten in the background within 6s; an identical re-post made no Groq call.
  - Card contrast ≥ 7.9:1 in both themes. Build green; `/courts/[slug]` still ● with 60s ISR.
  - Not verified on Vercel: production was still on `main` at the time.

  Polish before merging: the search dropdown slid under the phone results sheet (overlay now z-40
  while open), six asked filters wrapped to four rows of chips (now sentence case, no icons, three
  rows), and day words are resolved on the server (see the gotcha above). Re-checked at 375, 768 and
  1280px in both themes; chip text 7.1:1 in dark.
- 2026-11-27 — **Notification emails for every event that affects someone.** An audit found five
  silent events:
  1. An owner cancelling a booking told the player nothing. The cancel dialog asked owners to tell
     the player themselves.
  2. A player cancelling got no receipt.
  3. A suspended, restored or removed owner was never told.
  4. A platform admin hiding a court or turning off its online booking didn't tell the owner.
  5. A password reset sent no security notice.

  Five new templates in `lib/mailgun.ts` now cover them:
  - `sendBookingCancelledByCourt` and `sendBookingCancelledReceipt`. Both carry the court's contact
    details for a refund, and only when a payment was actually sent.
  - `sendOwnerAccessChanged`.
  - `sendCourtListingChanged`.
  - `sendPasswordChanged`.

  Smaller changes:
  - A court-side cancel now stamps the rejected payment "Booking cancelled by the court." (it always
    said "by the player").
  - The owner's new-booking email points to **Review payment** on Bookings. Payments has been
    history only since 2026-07-17.
  - The cancel and suspend/remove dialogs now say who gets emailed.

  Verified:
  - Every template rendered in stub mode (no Mailgun keys, nothing sent) with fake data, and the text
    was proofread.
  - type-check clean, lint 0 errors, build green.

  The route wiring wasn't exercised live: that needs real bookings in the local DB.
- 2026-11-26 — **Admin clarity pass: statuses, switches and actions say what they mean.** Owners found
  the admin confusing — not how it looked, but how it worked. Causes: raw caps statuses (PENDING
  covered both "hasn't paid" and "payment waiting for you"); status pills that were secretly buttons
  (the courts list's Discovered/Active pills flipped the court; the owner list's Active pill suspended
  the owner, unconfirmed, which also takes their courts off online booking); "Active" meaning bookable
  in one place and visible in another; side-by-side Proof · Approve · Reject; Court Profile switches
  with no description that only applied after a Save button in the sidebar. Now: `StatusBadge` plain
  labels everywhere (bookings, payments, applications, owners, dashboard, proof modal) with matching
  filter chips and counts; Bookings shows one next step per row and a "Next step" column, with
  **Review payment** opening `PaymentReviewDialog` (proof beside the booking, amount-mismatch warning,
  both outcomes explained, a reason step for rejecting; focus starts on Close so Enter can't decide a
  payment); Mark as played; Cancel booking confirms and says the player isn't emailed. Courts list and
  Court Profile use described `Switch`es that save on flip (optimistic, rolled back on failure, toast in
  plain words); owners get a read-only status plus Suspend/Restore access (suspending confirms and lists
  its knock-on effects) and Remove owner. The Court Profile's Save moved from the sidebar to a bar that
  slides up whenever the profile has unsaved edits, with Discard. Tables lost their heavy navy header.
  Verified with real components on fake fixture data (a temporary dev page, deleted before commit — the
  local DB has no bookings and creating one sends real email): every booking state and its next step,
  the review dialog's both steps, the suspend confirm, the switches, phone + dark; on the real owner
  pages the dashboard, Listing status switches, and the save bar's Discard. No real payment, booking or
  court state was changed.
- 2026-11-26 — **Admin UI pass.** Audited every owner page (desktop, 375px, dark) and acted on it:
  **(1)** dropped the all-caps eyebrow labels above all nine admin page titles. **(2)** Dashboard stats
  are compact `StatTile`s (a row each on phones, three across from `sm`), link to their page where one
  exists (only links lift), come last on phones so "Action required" leads, and the highlight tile
  is deep lime-soft in dark mode instead of glowing full lime. **(3)** Bookings and Payments render as
  cards below `md` — the tables need 760–860px, so on a phone they scrolled sideways and even the
  "No bookings." message sat off-screen; `BookingsTable` shares one `actionsFor()` between both
  layouts. **(4)** Availability: Open (green outline), Closed (dashed clay), Booked (muted + lock) and
  a new **Past** state, plus a legend with counts — the API marks started hours unavailable, which the
  grid showed as "Booked", i.e. a morning of phantom bookings on an empty day. **(5)** New
  `useConfirm()` replaces the last four native `confirm`/`prompt` calls (remove owner, remove court,
  archive and reject-with-reason an application). **(6)** Hand-rolled pill buttons moved to
  `buttonClass` (new `danger`/`dangerOutline` variants) — the "New Court" button had no text colour and
  turned unreadable in dark mode. **(7)** Court Profile: sticky `SectionNav` jump menu with scrollspy,
  amenity chips (`Chip`) plus an "Other" field instead of a comma-separated box, and the court
  **Remove** button is right-aligned. **Gotcha:** AdminShell's `<main>` was `overflow-x-hidden`, which
  makes it a scroll container and silently breaks `position: sticky` inside — now `overflow-x-clip`.
  The seed docs said the demo password was `password123`; it's hard-coded differently in
  `scripts/seed.ts` (the log line now points there instead of naming one). Verified signed in as the
  demo owner on local Docker Mongo: every changed screen in light + dark, desktop + 375px, the dialog
  (Escape, focus return, nothing removed) and the scrollspy at each section. Populated booking/payment
  cards weren't seen (no bookings in that DB; creating one would send a real Mailgun email), nor the
  platform-admin-only pages.
- 2026-11-26 — **The map is in the site's colours.** OpenFreeMap's Positron/Dark are greyscale and
  read as a grey box beside the court-green UI. `brandStyle` + `PALETTE` (`mapStyle.ts`) recolour
  them via `transformStyle`: by day sage land, sky-teal water, soft lime parks/woods, white roads,
  lime-tinted highways and navy-ink labels; at night charcoal-green land, deep navy water, dark green
  woods, olive highways and off-white labels. Runways now read as roads (the stock dark style drew a
  stark outline). Theme swaps go through the new `setMapTheme` (CourtMap, LocationPicker). Verified on
  /courts: fresh load in both themes and a toggle in both directions, at island, city and street
  zoom. The admin `LocationPicker` shows the same palette (checked during the admin UI audit).
- 2026-11-26 — **The /courts navbar matches every other page again.** The full-screen pass below also
  made the navbar full-width with a 16px inset on /courts only, so it visibly jumped when you opened
  Find Courts. Reverted (`isFullBleed` removed): the navbar keeps its centered container everywhere;
  the map underneath stays edge to edge.
- 2026-11-26 — **Full-screen /courts map + a mobile/touch responsiveness pass.** **(1) /courts is
  edge to edge:** it was a 1280px centered block with empty bands either side, and its height was
  `100dvh-65px` against a navbar that is really 73–75px, so the page scrolled ~48px. Now the page root
  carries `pw-fullscreen`; the public layout turns that into an exact `h-dvh` shell with no footer
  (CSS `:has()`), the map fills everything under the navbar, and the navbar goes full-width there to
  line up with the floating search and results panel. **(2) Buttons on touch:** `hoverOnlyWhenSupported`
  ends sticky hover colours after a tap; base styles add `touch-action: manipulation`, no tap flash and
  a global `:active` press; `Button` gains lift + press + `ease-soft` + 44px small buttons on phones;
  both hamburgers are 44px targets with `aria-expanded`. The one hover-revealed control (remove-photo in
  `CourtProfileEditor`) stays visible on touch. **(3) Court detail on phones:** the booking box sat
  ~4,000px down (it's the last column below `lg`), so new `components/shared/MobileBookBar.tsx` keeps
  "From ₱X/hr · Check availability" pinned to the bottom below `lg`; it scrolls to `#book` and slides
  away (`inert`) while the booking box is on screen. **(4) Audit at 375px** (overflow + tap targets on
  every public page): `/about`'s 80px hero ran 119px off-screen — all display heroes and 24 page titles
  (public + admin) now scale 32px→48/80px; footer links, breadcrumbs, "Forgot password?", home city
  chips and the booking form's Clear button got real tap targets; the booking form's square date box
  became a rounded chip and its slot loader a skeleton. Verified: no horizontal overflow on any public
  page at 375px, light + dark, desktop 1440/1600; type-check clean, lint 0 errors, build green; prod
  CSS has no ungated hover rule. Admin pages were not audited visually (they need a login).
- 2026-11-25 — **Skeleton loading + optimistic actions, so nothing makes the user wait.** New
  `components/shared/ui/Skeleton.tsx` (`Skeleton` block + `SkeletonCard`) — pulsing `surface-variant`
  placeholders shaped like the real content (theme-aware, decorative/`aria-hidden`; the region carries
  `aria-busy`). Swapped the spinner/text/blank waits for skeletons on **/bookings** (booking cards),
  **/saved** (card grid — added a real `loading` flag so a non-empty save list no longer flashes the
  empty state while fetching), **BookingBox** (slot grid, replacing the "Finding slots" `Loader`) and
  **AvailabilityManager** (slot grid). `/courts` already had inline skeletons — left as is.
  **Optimistic updates** (show the change at once, sync in the background, revert + toast on failure):
  **AvailabilityManager** slot open/close flips the tile immediately (temp-id blackout; per-hour
  `pending` guard replaces the grid-wide `busy`), **BookingsTable** Approve/Reject/Complete/Cancel flip
  the row status immediately and reconcile the server-side cascade via `router.refresh()` (dropped the
  per-row `Spinner`/`busyId`), **/bookings** Cancel flips to CANCELLED, and **CourtReviews** shows your
  review in the list instantly (the rating/count badge catches up from the response). `BookmarkButton`
  was already instant (local Zustand store). **Gotcha:** the React-Compiler `react-hooks/purity` rule
  is still **error** (only `set-state-in-effect`/`refs` were downgraded to warn), so an impure call like
  `Date.now()`/`Math.random()` in a component-scope handler **fails lint** — build a temp id from stable
  values instead (here `temp-<hour>`, unique because only one close per hour is ever in flight).
  Verified: type-check clean, lint 0 errors, production build green (`/courts/[slug]` still ● SSG). The
  optimistic click-through wasn't exercised live (the reachable DB holds the real seeded courts; its
  mutations are real writes).
- 2026-11-25 — **Next 14 → 16.4.6, React 18 → 19.3.1, ESLint 8 → 9: `npm audit` is now clean.** Done on
  `fix/npm-audit` after the semver bumps below, as four commits:
  1. **`next` 16.4.6** (pinned). This clears the critical Next.js advisories and next's nested postcss.
     - 7 `[id]` route handlers and 4 dynamic pages now `await params`, and the book page awaits
       `searchParams`.
     - `next build` rewrote `tsconfig.json` (`jsx: react-jsx`, ES2017 target, `.next/dev/types`).
     - `/courts/[slug]` is still prerendered (●) with 60s ISR.
  2. **React and React DOM 19.3.1**, with types 19.3.0. No source changes were needed.
  3. **ESLint 9 with flat config** and `eslint-config-next` 16.4.6.
     - `.eslintrc.json` became `eslint.config.mjs` with the same overrides, and `npm run lint` replaces
       `next lint`.
     - This drops the old glob 10 lint chain, the last audit findings.
     - The new React Compiler hook rules are set to warn (see Known follow-ups).
  4. **`middleware.ts` → `proxy.ts`**, the Next 16 convention, which runs on Node. Same `withAuth`
     gate.

  Verified:
  - type-check, lint and build are green.
  - On a production build, probed with minted test JWTs: no session, a garbage cookie or a malformed
    Bearer header → 307 to `/admin/login`; a player token → 307; an operator token → 200.
  - In the browser:
    - `/courts`: map, 12 pins, and a pin click that lifts its card and opens the popup.
    - Court detail: location map and booking slots.
    - The owner's Court Profile `LocationPicker`: a map click moves the pin and enables Save, and the
      basemap follows the dark/light theme toggle.
  - The Turbopack dev server serves the MapLibre worker (200). No console errors anywhere.
- 2026-11-25 — **npm audit: 22 → 6 findings with semver-compatible bumps only.** On `fix/npm-audit`,
  one commit per package:
  - **Critical:** `next-auth` 4.24.15 (homoglyph email bypass, `getToken()` crash on a malformed
    Bearer header; also lifts `uuid` to 11) and `mongoose` 9.12.1 (`sanitizeFilter` bypasses and
    prototype pollution; mongodb driver 7.8).
  - **High, direct:** `axios` 1.21.1 (SSRF, ReDoS and prototype-pollution gadgets; plus
    `follow-redirects` 1.16.3), `zod` 4.6.7 (memory exhaustion on oversized collections, reachable from
    every validated API body) and root `postcss` 8.5.32 (plus `nanoid` and `source-map-js`, which next's
    nested postcss now dedupes onto).
  - **Lockfile-only transitive dev deps:** `js-yaml`, `postcss-selector-parser`, all three
    `brace-expansion` copies and `typescript-eslint` 8.74.0. The last adds the isaacs-maintained
    `@isaacs/nonrecursive-glob-match` through minimatch 11.
  - **Left for a decision** (see the Known follow-ups bullet): Next 14 → 15/16 and eslint-config-next.
    Those need the React 19 and async `params` migration.

  Verified after every bump: type-check, build and lint all green; built CSS byte-identical. Smoke test
  against local Mongo passed: health, courts list, zod 400s, bogus-login 401, and the court page's
  availability fetch. `getToken()` was checked directly to return `null` rather than throw on malformed
  Bearer headers.
- 2026-11-25 — **Maps work behind content blockers, and a failed map says so.** Visitors using
  EasyPrivacy (uBlock Origin's defaults, Brave Shields) saw a blank grey map with only pins and zoom
  buttons: the list blocks `||tiles.openfreemap.org/planet`, i.e. the TileJSON and every vector tile,
  while the style still loaded. Every OpenFreeMap request now goes through **`/ofm/…` on our own
  origin** (MapLibre `transformRequest` + a `next.config.mjs` rewrite; Vercel's CDN proxies it, and its
  docs say external rewrites honour the upstream Cache-Control — confirm `x-vercel-cache: HIT` on a
  repeat `/ofm/planet` request after deploy). The CSP dropped `tiles.openfreemap.org` (img + connect).
  New **`onMapFailure()`** shows "The map couldn't load — a content blocker may be blocking map tiles."
  in place of the map (court detail, /courts, owner `LocationPicker`); Get Directions and "Find from
  address" keep working. **Trade-offs:** all tile traffic now counts against Vercel bandwidth/edge
  requests; OpenFreeMap sees Vercel's IPs, not visitors'; and this deliberately routes around a
  blocklist entry that looks like a false positive (worth reporting at github.com/easylist/easylist).
  Verified dev + prod build: the EasyPrivacy rule simulated → map loads via `/ofm`; `/ofm` blocked
  (style, TileJSON, or all tiles) → the note; light + dark; pins, popups, picker click + geocode.
- 2026-11-25 — **Maps moved off Google Maps to MapLibre GL + OpenFreeMap (free, no key).** Google
  needed a billing card and charges past 10k loads/month; OpenFreeMap's public OSM vector tiles need no
  key, registration or billing. Light mode is **Positron** (soft grey), dark mode the matching **Dark**
  style — a real dark basemap, replacing the old Google dark style. `@react-google-maps/api` and
  `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` are gone (`/api/health` reports maps as always live); added
  `maplibre-gl@6.17.0` (pinned). The admin `LocationPicker` geocodes via **Nominatim** instead of the
  Google Geocoder. CSP: dropped the Google Maps origins, added `tiles.openfreemap.org` (img + connect)
  and `nominatim.openstreetmap.org` (connect). Bugs found while testing: MapLibre's worker 404'd under
  webpack (now copied to `public/` by a `predev`/`prebuild` script and set via `setWorkerUrl`); recolouring pins by replacing
  their SVG broke pin clicks (now recoloured in place); a geocode's separate zoom raced its pan and
  left the pin off-screen (now one camera move); the mobile bottom sheet hid the required map credit
  (controls moved under the chips). Verified on /courts (pins, popups, Compare, map click, mobile),
  court detail, and the owner Court Profile picker (click, drag, geocode) in light + dark. **Ops:**
  remove `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` from Vercel and disable/delete the key in Google Cloud.
- 2026-07-22 — **Booking form input padding · compare price range · "Placed" time on bookings.**
  **(1)** The Player Details inputs on the booking form used an underline style with `px-0`, so the
  placeholder sat flush against the edge — swapped to the app's standard boxed input (`detailInput`:
  rounded, `border`, `px-4 py-2.5`), matching every other form. **(2)** Compare now shows a **price
  range** instead of the single "from" price so players don't read it as a flat rate: `GET
  /api/courts/[id]` computes `priceMin`/`priceMax` from the venue's active units (day + night rates),
  `CourtDTO` carries them (optional; the list endpoint omits them), and `CompareModal` renders
  `₱min–₱max` (collapsing to one figure when equal). **(3)** The owner/admin **Bookings** table gained
  a **Placed** column (`createdAt`, in Cebu time) between Schedule and Amount, so owners can see the
  order bookings came in for first-come-first-served verification. Verified: input padding via computed
  styles (16px), the range API (The Courts of Cebu → 550–700), and the Placed column in the owner UI.
- 2026-07-20 — **A booking now emails the booker the moment it's placed — not only after payment.**
  Reported as "I booked without logging in and got no email". The send was never session-dependent —
  it already used `booking.playerEmail`, the address typed into the form — but **nothing at all was
  sent at booking creation**: the first email fired only from `POST /api/payments`, so anyone who
  submitted the booking form and stopped before uploading GCash proof received nothing, not even the
  `PW-XXXX` reference they need to look the booking up. New **`sendBookingPlaced`** fires from
  `POST /api/bookings` (best-effort, so a mail failure can't undo a stored booking) with the details,
  the reference and a "not confirmed until payment is verified" note. The payment-step email is
  unchanged, so the flow is now: place → *Booking placed*, pay → *Booking received*, owner verifies →
  *Confirmed*. Also: **`send()` now logs every accepted message** (`[mailgun] → to | subject | id`) —
  previously a successful send logged nothing, which is exactly why "I never got the email" was
  undiagnosable from the Vercel logs. Verified with a guest flow carrying no session cookie at all:
  both emails went to the form address, and Mailgun returned `200 Queued`.
- 2026-07-20 — **Fixed "Account not found" when saving your profile (and two silent siblings).**
  Making the player portal accept any account left three queries still filtering `role: "PLAYER"`,
  so they failed for exactly the people that change was meant to help. **(1)** `PATCH /api/players`
  (the account page's Save) 404'd *"Account not found"* for an OWNER/ADMIN signed in as a player —
  reproduced against the old code, then confirmed fixed. It now scopes by **session id** alone, which
  is still strictly self-service. **(2+3)** `/api/auth/forgot` and `/api/auth/reset` silently ignored
  an owner using the *player* reset flow, so they could never recover that password; both now mirror
  the login providers — the player portal accepts any non-archived account (and, like player login,
  does **not** require `isActive`, so a suspended operator can still recover their player access),
  while the operator portal stays `ADMIN|OWNER` + `isActive`. Verified a player still cannot obtain an
  operator reset code.
- 2026-07-20 — **One owner, many courts — with a switcher, and no setup link for an existing owner.**
  Ownership already lived on `Court.adminId`, so multi-court needed **no schema change**: `User.courtId`
  simply becomes "the court I'm currently managing" and `Court.find({ adminId })` is the list they own.
  Login resolves the active court from real ownership (falling back to their first court) so a stale or
  unset preference can't strand an owner. New `components/admin/CourtSwitcher.tsx` in the sidebar,
  shown only when they hold more than one; picking a court persists the choice
  (`PATCH /api/owners/active-court`) and refreshes the JWT via `update({ courtId })`. **Both paths
  re-verify ownership** — verified a forged session update for another owner's court is rejected and
  the API 403s. **Approval no longer sends a setup link to someone who is already an owner:** the court
  is attached to their existing account, the application goes straight to ONBOARDED with **no invite
  token issued**, and `sendOwnerCourtAdded` emails them to sign in with the same account and use the
  switcher. **Multi-court also fixed a rule that would have broken:** disabling/archiving/removing an
  owner previously withdrew only `User.courtId`, leaving their other venues bookable with nobody to
  verify payments — now `withdrawAllOwnerCourts`/`detachAllOwnerCourts` cover every court they hold.
- 2026-07-20 — **Star filter + sort in the reviews popup.** The "see all reviews" popup gained **star
  filter chips** (All / 5★ / 4★ … each with its count, disabled at zero) and a **sort** select (Most
  recent · Highest rated · Lowest rated). Filter and sort compose — the chips narrow the set, the sort
  orders what's left; "recent" needs no re-sort because the API already returns newest-first, and the
  rating sorts fall back to that order so equal scores stay stable. The controls sit outside the
  scrolling area so they stay put while the list moves. The sort select uses the codebase's existing
  `appearance-none` + custom-chevron pattern — the native arrow clipped the label on a pill that
  narrow. (A full-bleed Find Courts was tried in the same commit and **reverted** the next day: the
  1280px `max-w-container-max` framing was preferred, so that page is unchanged.)
- 2026-07-20 — **Fixed the Atlas "connections >80% of limit" alert: cap the pool.** `mongoose.connect()`
  set no `maxPoolSize`, so each connection used the driver default of **100**. On Vercel every warm
  instance holds its own pool, and `maxIdleTimeMS` defaults to `0` (idle sockets are *never* returned),
  so pools grow and stay grown: **4 warm instances × 100 = 400 of the M0 tier's 500 connections = the
  80% alert**, with no unusual traffic required. `lib/db.ts` now sets `maxPoolSize: 5`, `minPoolSize: 0`
  and `maxIdleTimeMS: 30_000` — a serverless function handles one request at a time, so ~20 warm
  instances now fit in 100 connections instead of blowing the cap at 5. The one-off `scripts/*` also
  cap at 5 (running `import:courts` against Atlas previously opened another 100 alongside production).
  Verified locally that the options apply and 40 concurrent queries hold at 4 extra server connections.
  No plan change needed — still free tier.
- 2026-07-20 — **Court location is set on a map, not by typing latitude/longitude.** Two gaps: the
  admin's New Court form asked for raw lat/lng decimals, and **`CourtProfileEditor` had no coordinate
  field at all** — so once a court existed nobody could fix its pin. That made a lie of the comment in
  `/api/applications/[id]` ("Owner refines the exact pin later in the Court Profile editor"), which
  means every court created by approving an application was stuck on the hardcoded Cebu-centre default
  `{10.3157, 123.8854}`. New `components/admin/LocationPicker.tsx` — click the map or drag the pin,
  with a **"Find from address"** button that geocodes the court's own address, and the resulting
  lat/lng shown read-only (6 dp ≈ 0.1 m). Wired into **both** the Court Profile editor and the New
  Court form; the pin lives in the same form state so the existing "is dirty" check sees a moved
  marker. Pin SVG + dark map style moved to `components/shared/mapStyle.ts` so the picker and the
  public `CourtMap` can't drift. No CSP change needed (geocoding uses the allowed `*.googleapis.com`).
- 2026-07-20 — **Removing/disabling an owner no longer locks them out of the player side + admins can
  view/restore archived items.** **(1) The account is dual-role** (an OWNER also books as a player),
  but owner-management set account-wide `isActive:false`/`isArchived:true`, and BOTH auth providers
  required those — so disabling or "archiving" an owner also killed their player login. Fixes: the
  **player provider drops the `isActive` check** (keeps `isArchived`), so `isActive:false` now means
  only "operator access suspended," not "account dead"; and **"Remove owner" now DEMOTES** the account
  to PLAYER + detaches the court (`adminId:null`, `isBookable:false`, stays `isActive` discovery-only)
  instead of archiving the User — the person keeps their player account and the audit trail survives.
  `OwnerManager` copy updated ("Remove … keeps their player account"); the disable toggle clarifies it
  suspends operator access only. Verified: a disabled owner logs into the player portal; Remove →
  role PLAYER, court unclaimed, still an active player. **(2) View archived:** `ApplicationsInbox`
  gets an **Archived** tab (count) that lists soft-deleted applications with a **Restore** button
  (`PATCH /api/applications/[id] { isArchived:false }`, schema now allows it); `OwnerManager` shows an
  **Archived owners** section with Restore for any legacy soft-deleted owners (`getArchivedOwners`).
  Courts were already fully visible to admins (`getAllCourts` returns inactive too; the Discovered
  toggle restores). Verified archive→view→restore round-trips for applications.
- 2026-07-19 — **Operator side gets a "Switch to Player" button (the reverse of the navbar switch).**
  The navbar already lets a player-on-an-operator-account switch *to* the operator portal; this adds
  the other direction from inside the operator UI. `AdminSidebar` now shows a **"Switch to Player"**
  link (→ `/account/login`) in the bottom group for every operator — any OWNER/ADMIN can also book as a
  player (roles are additive downward), and `AdminShell` only renders for `userType:"admin"`, so it's
  always applicable there. `/account/login` mirrors `/admin/login`: it detects the switch
  (`session.userType === "admin"`), **prefills the email from the session** (never a query param), and
  shows "You're signed in as an operator. Confirm your password to switch to the player portal." — one
  password field instead of a cold login. Switching re-authenticates because NextAuth holds one
  session. Verified the full round trip: owner → Switch to Player → prefilled player login → player
  session on `/account` → "Switch to Court Owner" back. Uses the existing `swap_horiz` icon.
- 2026-07-19 — **Navbar shows a portal switch instead of a login when the account has both hats.**
  Follows on from one account being able to sign in at either portal: an OWNER/ADMIN browsing as a
  player used to see a plain "Operator Login" button, giving no hint that the account they're already
  signed into can manage a court. The two auth pills are now session-aware (`userType` = the hat
  they're wearing, `role` = what the account may be): a player session on an operator account shows
  **"⇄ Switch to Court Owner"** (or "Switch to Admin") in the accent colour; an operator session
  browsing the public site shows **"Switch to Player"** + **"Operator Portal"**; a plain PLAYER still
  sees "Operator Login" (no misleading switch); logged out is unchanged. Mobile drawer matches.
  Because NextAuth holds one session, switching means re-authenticating — so `/admin/login` now
  detects the switch, **prefills the email from the session** (never a query param — an email doesn't
  belong in a URL) and explains "You're signed in as a player. Confirm your password to switch…", so
  it's one password field rather than a cold login. Verified all four states, the round trip
  (player → switch → `/admin` with an operator session → "Switch to Player" back), and 9.15:1 contrast
  on the accent pill in dark mode. Added `swap_horiz` to the icon subset.
- 2026-07-19 — **Assigning an existing court on approval is now a searchable picker.** The approve
  panel used a plain `<select>` of every unclaimed court — fine on seed data (2), painful in
  production, which imports **51 real Cebu discovery courts** that are nearly all unclaimed: the admin
  had to scroll a long native dropdown with no way to search. New `components/admin/CourtPicker.tsx`
  is a type-to-search combobox filtering on **name, city, municipality and address**, showing each
  court's city + address and a Bookable/Discovery badge, with keyboard nav (↑/↓/Enter/Esc),
  click-away close, an empty state, and a "{n} unclaimed courts available" hint. Testing caught two
  things: clicking the field's **padding** did nothing (only the text node focused) — the whole row is
  now a click target; and it's worth remembering the highlight uses `bg-lime-soft`+`text-deep-ink`,
  which both flip, so it stays readable in either theme (measured 14.2:1 light, and the dark pairing
  is the same tokens inverted). Verified the approve flow assigns the court actually chosen (picked
  the 2nd match, not the default first) and still emails the single-use invite.
- 2026-07-19 — **One account, both portals: an owner/admin can also be a player (and a player still
  can't be an operator).** **Bug:** the `player` provider queried `role: "PLAYER"`, so the moment a
  player account was upgraded to OWNER (which is exactly what approving their application does,
  `0948c13`) they were locked out of the **player** login — they could no longer book a court or see
  My Bookings with the account they already had. The player portal now accepts **any** active,
  non-archived account regardless of role; the operator portal still requires ADMIN|OWNER, so the
  relationship is deliberately one-way (owner/admin ⊃ player, never the reverse).
  **`userType` — not `role` — is what grants portal access.** Signing in through the player portal
  always issues `userType:"player"` while keeping the true `role` for display, so an owner browsing as
  a player holds no operator rights. **This exposed a real hole:** `middleware.ts` used bare
  `withAuth()`, which only checks that *a token exists* — any signed-in player could already open
  `/admin/*`, and after this change an owner-as-player would too. Added
  `authorized: ({ token }) => token?.userType === "admin"`. Verified all six role×portal combinations,
  that an owner-as-player session is redirected off every `/admin` route while player APIs still 200,
  and that `/admin/login` doesn't loop. Registration now says "That email already has an account —
  sign in instead." rather than implying a second account is needed.
- 2026-07-19 — **Soft delete (archive) everywhere · admins can't change booking status · losing an
  owner withdraws their court from booking.** **(1) Archive, never erase.** The three remaining hard
  deletes are gone: `DELETE /api/owners/[id]` sets `isArchived` (was `findOneAndDelete`),
  `DELETE /api/applications/[id]` sets `isArchived` (was `findByIdAndDelete`, which destroyed the
  proof-of-ownership documents that evidence a venue was vetted), and `DELETE /api/blackouts/[id]`
  sets `isActive:false` so a reopened hour keeps its closure history. Courts and units already
  soft-deleted. **Every read was filtered to match** — miss one and an archived blackout would still
  block an hour: `lib/availability.ts`, `/api/blackouts`, `getApplications`, `getOwners`,
  `getPendingApplicationCount`, `getPlatformStats`, `/api/applications`, `/api/owners`. Filters use
  `$ne` (`isArchived: { $ne: true }`) so **pre-existing rows without the field still behave**, i.e.
  no migration. Archived accounts also can't sign in (`lib/auth.ts`, both providers). Restore is a
  `PATCH { isArchived: false }` — soft delete is only useful if it's reversible.
  **(2) Booking status is the owner's alone.** `PATCH /api/bookings/[id]` now 403s a platform ADMIN
  that sends any `status` ("Only the court owner can change a booking's status.") — the same rule
  that already keeps payment verification out of admin hands. `BookingsTable` gates Complete/Cancel
  behind `canProcess` so the UI matches the API; admins see "Owner manages". Admins can still read
  bookings and view proofs.
  **(3) An owner losing access withdraws their court.** New `lib/ownerCourt.ts`
  `withdrawCourtBookability()` — disabling *or* archiving an owner sets their court `isBookable:false`
  and revalidates. The court stays `isActive` (still discoverable), it just can't take online
  bookings, because nobody is left to verify payments. **Deliberately one-way**: re-enabling an owner
  does NOT auto-reopen booking. Verified end to end: archive → owner kept in DB with `archivedAt`,
  court flipped to "Discovery Only" on the public page, owner login 401s; restore → back in the list
  and able to sign in; close/reopen an hour → `available → blocked → available` with the blackout row
  retained. Added `lock`/`archive`/`unarchive` to the Material Symbols subset (the icon-subset gotcha).
- 2026-07-19 — **Autofill the "list your court" application for signed-in users.** `PartnerApplyForm`
  now prefills Your Name / Email / Mobile from the session (`useSession`) when a user is logged in —
  same pattern as `BookingForm` (depend on the name/email/phone **primitives**, not the session
  object; only fill blank fields so typed input is never clobbered; phone fills only when on file).
  Venue-specific fields stay empty; guests are unaffected.
- 2026-07-18 — **Security pass: closed an unauth payment read (IDOR/PII) + a court mass-assignment.**
  **(1)** `GET /api/payments/[id]` had **no auth** — anyone with a payment ObjectId could read the
  payment and its populated booking (booker name/email/phone). Added `requireAdmin` +
  `canAccessCourt(String(payment.courtId))` (owner-scoped, admins any court); verified an
  unauthenticated request now **401**s (was 200 with full PII). It's not called by any client, but a
  guessable/leaked id shouldn't expose PII — this restores the "No open PII lookups" rule.
  **(2)** `PATCH /api/courts/[id]` passed the **raw request body** to `findByIdAndUpdate`, so an
  authenticated owner could mass-assign on their own court — inflate `rating`/`reviewCount` (a derived
  cache), reassign `adminId`, or change `slug`/`isActive`. Now **allow-listed** to the editor fields
  (like the POST route already was); `adminId`/`slug`/`rating`/`reviewCount` are dropped. Verified via
  an authenticated owner PATCH: forbidden fields ignored (rating stayed 4.3, adminId/slug unchanged),
  legit `description` still applied. Also made the PATCH body parse tolerant (`req.json().catch`).
- 2026-07-17 — **Bookings table redesign: action buttons no longer cramped/clipped.** The 8-column
  table + a 3-button action group overflowed the admin content width, so the buttons wrapped into a
  tall stack and got clipped at the edge (you had to scroll right to click them). Slimmed to 6 columns
  (booking ref folded into the player cell; Date+Time merged into one stacked "Schedule" column) and
  made the actions a **right-aligned, non-wrapping** group of uniform pill buttons (shared `actBtn`/
  `neutralBtn`/`dangerBtn` classes) that now fits with no horizontal scroll. Verified in the Preview
  (pending → Proof/Approve/Reject, confirmed → Complete/Cancel, terminal → dash) in light + dark.
- 2026-07-17 — **Show-password on both logins, reject via in-app modal, "payment" wording.**
  Player + operator login now use the shared `PasswordInput` (eye toggle) instead of a bare
  `type="password"` (owner-setup + reset still use plain inputs — they're set-password flows, not
  logins). **Reject payment** no longer uses a native `window.prompt()` for the reason — that's blocked
  in sandboxed iframes (it threw, so the PATCH never fired) and is a poor UX; it's now a proper in-app
  reason modal in `BookingsTable` (`approve()` / `confirmReject()` replace the old `verifyPayment()`).
  Payments page copy: "every **GCash** payment" → "every payment". Verified end-to-end in the Preview:
  approve → CONFIRMED, reject-with-reason → booking CANCELLED + payment REJECTED (reason persisted),
  and both login eye-toggles reveal the password. **Note (process):** the CI failure email was from a
  botched split commit (`1754054`) that deleted `PaymentVerifyCard` while pages still imported it —
  `type-check` failed; the follow-up commit fixed it and HEAD is green. Push atomic commits.
- 2026-07-17 — **Consolidated the owner's Bookings vs Payments tabs.** Verification lived on the
  **Payments** tab (Approve/Reject via `PaymentVerifyCard`) while booking status lived on **Bookings**,
  so the owner worked in two places and the two "confirm" paths diverged (Bookings' old "Confirm"
  hit `/api/bookings/[id]` and bypassed the first-come-first-verified slot release). Now **all actions
  live on Bookings**: a PENDING booking whose payment is in shows **Proof · Approve · Reject**, where
  Approve/Reject call `PATCH /api/payments/[id]` (the real flow — confirms the booking, releases every
  overlapping PENDING loser, emails everyone); CONFIRMED shows **Complete · Cancel**. Rows needing
  action float to the top. **Payments** is now a **read-only history** (`PaymentsTable`) — a clean
  rounded table (was the old `border-2 border-deep-ink` neo-brutalist block) with an All/PENDING/
  VERIFIED/REJECTED filter and a **View** proof button, no verify controls. The dashboard's "Action
  Required: Payments" is a compact summary linking to Bookings instead of embedding the verifier.
  Extracted a shared **`ProofModal`** (`components/admin/ProofModal.tsx`, `proofOf` helper) used by both
  tables; **deleted `PaymentVerifyCard`** (now unused). Only OWNERs get Approve/Reject (`canProcess`);
  platform admins see "Owner verifies". **Also fixed a latent bug from a prior entry:** the proof
  modal heading used `font-display text-title-md`, which aren't tokens — swapped to `font-headline-md`.
  Verified end-to-end in the Preview (owner login → approve → booking flips CONFIRMED → payment shows
  VERIFIED in history), light + dark.
- 2026-07-17 — **Payment proofs + partner ID docs are now private (and PDFs finally deliver).**
  Closed the last open security follow-up: GCash receipts and proof-of-ownership documents were on
  **public** Cloudinary URLs — anyone with (or guessing) the link could read a stranger's receipt or
  government ID. They now upload with `type:"authenticated"` via **`uploadPrivate()`**, which returns
  an opaque `"<resourceType>:<publicId>"` id; the DB stores that id (`Payment.screenshotId`, and
  `PartnerApplication.documents[]`), never a URL. **`signedUrl()`** mints a signed link at read time
  for the already-authorised operator (`withProof`/`withBookingProof` in `lib/data.ts` + `/api/payments`
  GET), so the components still just read `screenshotUrl` and needed no changes. Verified against the
  live account: signed → **200**, same URL with the signature stripped → **401**, and in the owner's
  queue the new proof renders while a legacy row still passes through.
  **Second bug found while testing: partner PDFs never displayed at all** — Cloudinary blocks PDF
  delivery under the `image` resource type, so the old `resource_type:"auto"` upload 401'd for admins
  too; PDFs now go up as `raw` and deliver. No migration: pre-existing rows hold an `https` URL and
  `signedUrl()` returns it unchanged. `/api/applications/upload` now returns `{id}` instead of `{url}`,
  so `PartnerApplyForm` previews the file from the local data URI it already has.
- 2026-07-16 — **Perf: the court page was never actually cached + Payment had no indexes.**
  `/courts/[slug]` carried `export const revalidate` but was **rendered from scratch on every
  request** — measured: 5 requests → **15 DB queries**, `Cache-Control: private, no-cache, no-store`.
  Two causes, both required: **(1)** the page read `searchParams` (only to pass `?date=` down to
  `BookingBox`), and touching `searchParams` in a server component forces dynamic rendering; **(2)**
  a dynamic segment with **no `generateStaticParams`** is rendered on demand regardless — `revalidate`
  never engages. Fixed by adding `generateStaticParams` (from the new `getCourtSlugs()`, wrapped in
  try/catch so a DB hiccup can't fail the build) and moving the `?date=` read into `BookingBox`.
  **Note it reads `window.location.search` in an effect, NOT `useSearchParams()`** — the hook would
  un-prerender the card, leaving the page's main CTA blank until JS loads. Now: 5 requests → **0
  queries**, `x-nextjs-cache: HIT`, ~2ms (was 12–185ms), and the route is `●` (SSG) instead of `ƒ`.
  Verified the safety property that motivated the previous entry still holds: toggling `isBookable`
  against a prod build flips the cached page to "Discovery Only" **immediately** — a page's ISR entry
  *is* purged by `revalidatePath` (unlike a route handler's CDN `s-maxage`). Also: **`Payment` had
  zero indexes**, so the owner's verification queue was a COLLSCAN on every dashboard load *and*
  every 15s AutoRefresh poll — added `{courtId,status,createdAt}`, `{bookingId}`, `{status}`
  (COLLSCAN → IXSCAN, sort served by the index). Court detail's 3 sequential queries now run in one
  `Promise.all`.
- 2026-07-16 — **Dark mode: error red, empty stars, lime hover states + court-detail ISR 600→60.**
  Audited every admin/owner + public page in dark mode by compositing each text node's effective
  background and computing its WCAG contrast ratio. Three real defects:
  **(1) `--error` never flipped** — it stayed the light-mode `#BA1A1A`, so `text-error`/`border-error`
  (the Reject button, field validation messages) measured **2.69:1** on the dark surfaces. But
  `bg-error` is paired with **white text** in the CANCELLED/REJECTED badges, so the token couldn't
  simply be lightened. Applied the existing flipping-vs-fixed pattern: `--error` now flips to
  `255 180 171` in `.dark` (text → **10.23:1**), and a new **`--error-fixed`** (`186 26 26`, no dark
  override) backs the badges — all 14 `bg-error` usages swapped to `bg-error-fixed`, so **light mode
  is unchanged** (6.46:1 both before and after) and white-on-red badges stay readable.
  **(2) Empty stars invisible** — `Stars`/the review picker painted unfilled stars with
  `text-outline-variant`, a *border* tint that is `51 61 54` in dark → **1.54:1**, so a 4-star rating
  showed four stars and no scale. Now `text-outline-variant dark:text-outline` (**4.78:1**, light
  untouched). **(3) Lime hover ink** — `hover:[&>span]:text-deep-ink-fixed` on the availability tiles
  compiles to `> span:hover`, i.e. it only fires with the cursor **on the text**; hovering the tile's
  padding left near-white ink on lime. Corrected to `[&:hover>span]:…` → `:hover > span` (verified:
  cursor on padding, ink resolves to `rgb(22,34,61)` at **10.06:1**). See the new hover-variant note
  in the Design system gotcha. Also lowered `/courts/[slug]` `revalidate` 600→60 (owner writes
  already purge it via `revalidateCourt()`; this is just the no-write backstop, e.g. a new review).
- 2026-07-16 — **Un-bookable courts kept showing "Book Now" on Find Courts.** Flipping a court to
  not-bookable didn't reach the public list, because **two** caches held the old value and **nothing
  purged either**: `GET /api/courts` sent `s-maxage=120, stale-while-revalidate=600`, so the Vercel
  **CDN** served a stale list for up to ~12 min (and `revalidatePath` can't purge a CDN entry — it only
  clears Next's own caches), while the detail page is ISR'd at `revalidate=600`. `PATCH /api/courts/[id]`
  (the endpoint behind both `CourtProfileEditor` and the `CourtsAdminList` toggle) did no revalidation
  at all. Fix: **dropped the Cache-Control headers** from `/api/courts` and `/api/courts/[id]` (they
  carry `isBookable`; `/saved` + CompareModal read the `[id]` one), and added `revalidateCourt(slug)`
  → purges `/courts/[slug]`, `/courts`, `/`, `/admin/courts` on every court PATCH/DELETE/POST. Costs
  one in-region indexed query per list load (functions are in `sin1` beside Atlas). See the new
  **"Don't CDN-cache operator-controlled state"** gotcha.
- 2026-07-16 — **Bookings tab: owner actions 403'd, view proof, labelled actions.** **Bug:**
  `findBooking()` in `app/api/bookings/[id]/route.ts` **populates** `courtId`, so `booking.courtId` is
  a Court *document* — but the ownership check did `canAccessCourt(admin, String(booking.courtId))`,
  which stringifies the whole document (`"{ coordinates: {…}, … }"`), never the id → **every OWNER
  action on a booking returned 403** (platform admins slipped through only because `canAccessCourt`
  short-circuits on role `ADMIN`). It now resolves `booking.courtId._id` before the check.
  **Gotcha: if a query populates a ref, never `String()` the field — take `._id`.** `BookingsTable`
  also surfaces the API's actual error (`e.response.data.error`) instead of a blanket "Update failed",
  and `router.refresh()`es after a status change. **View proof:** `getCourtBookings`/`getAllBookings`
  already `.populate("paymentId")`, so the GCash ref + screenshot were on the row and simply unused —
  a "Proof" button now opens a modal with the reference, amount, payment status and screenshot
  (verify/reject still lives in the Payments tab). The icon-only actions (`check` = confirm,
  `done_all` = mark completed) were unreadable, so they're now **labelled buttons**: Proof · Confirm ·
  Complete · Cancel.
- 2026-07-16 — **Perf: pin Vercel to Singapore + live operator views.** Added `vercel.json`
  (`regions: ["sin1"]`) so functions run beside the Atlas cluster (AWS ap-southeast-1) instead of the
  default `iad1` — every DB round trip was crossing the Pacific (~220ms × several queries/page ≈ the
  ~5s loads/logins seen in the demo). Also: `AutoRefresh` (visibility-aware polling + refresh on tab
  focus) on the operator dashboard/bookings/payments so new bookings appear without a manual reload,
  and booking/payment **creation** now `revalidatePath`s the operator views (only status *changes*
  did before, so fresh records looked missing). Home ISR 600s→60s.
- 2026-07-16 — **Owner booking emails + cancel fixes.** The court **owner** is now emailed when a
  player submits a payment (`sendOwnerNewBooking`, in `POST /api/payments` via `court.adminId`) and
  when a player cancels (`sendOwnerBookingCancelled`). **Cancel bug:** cancelling a booking
  (`PATCH /api/bookings/[id]`) now also **rejects its pending payment** (matched by `bookingId`, so it
  works even if `booking.paymentId` wasn't linked) — previously the payment stayed PENDING and lingered
  in the owner's verification queue. The route revalidates the admin views so the cancelled item
  disappears. Owner emails are skipped when the owner is the one cancelling.
- 2026-07-16 — **First-come, first-verified booking model + required application address.** Bookings
  no longer block a slot while PENDING — several players can hold a booking for the same slot, and the
  first whose **payment is verified** wins it. On verify (`PATCH /api/payments/[id]`), the winner's
  booking is CONFIRMED and every overlapping PENDING booking is auto-cancelled, its payment REJECTED,
  and the player emailed (`sendSlotTaken`). `lib/availability.ts` now only counts CONFIRMED/COMPLETED
  bookings as blocking; the `Booking.active` flag (and its partial unique index) was repurposed to
  mean "holds the slot" (`status is CONFIRMED|COMPLETED`), so it now enforces **one CONFIRMED booking
  per slot** rather than one live booking. The owner's payment queue shows **when each booking was
  placed** and is sorted **first-come-first-served** so they verify in order (`PaymentVerifyCard`,
  admin dashboard + payments page). Also: partner-application **`address` is now required** (model +
  Zod; the form already was) since admins need it to verify the venue.
- 2026-07-15 — **Reviews feature + DB-level double-booking guard.** New **Review** model
  (`models/Review.ts`) — players rate a court 1–5 with a comment; `Court.rating`/`reviewCount` are now
  **derived** from reviews and recomputed on every write (`lib/reviews.ts`). `POST /api/reviews`
  (logged-in player only, rate-limited, **one review per court** via a partial unique
  `{courtId,playerId}` — re-submitting edits it) + `GET /api/reviews?courtId=` (public). Court detail
  page shows a Reviews section with a star-picker form (guests get a "log in to review" prompt) —
  `components/shared/CourtReviews.tsx`, `lib/data.ts` `getCourtReviews`. Seed now generates ~8–16
  realistic reviews per court and derives ratings from them. **Double-booking guard:** Booking gained
  an `active` field (pre-save hook = `status !== CANCELLED`) backing a **partial unique index** on
  `{unitId,date,startTime}` where `active:true`; the bookings POST turns the duplicate-key error into
  a clean 409. Guards the exact-start race; the app-level availability check still covers multi-hour
  partial overlaps.
- 2026-07-08 — **Dark-mode readability fix: lime bands.** The bright lime (`bg-pickle-volt`)
  header bands and icon tiles used the *flipping* `text-deep-ink`, which turns near-white in dark
  mode → near-white text on lime = washed out and hard to read. Swapped those children to the
  non-flipping `text-deep-ink-fixed` on all six lime header bands (player/operator login, register,
  checkout, owner setup, forgot) and the two lime icon tiles (booking confirmation, partner success).
  Also fixed the CompareModal "View" button (non-bookable), which used fixed-dark `text-deep-ink-fixed`
  on a transparent/surface button → invisible on dark; switched to the flipping `text-deep-ink`.
  Reinforces the gotcha: **text ON lime → `text-deep-ink-fixed`; text on a surface → `text-deep-ink`.**
- 2026-07-05 — **UX polish: passive reset copy, faded placeholders, loading spinners, account button.**
  Forgot-password success toast now reads "Kindly check your email for your 6-digit reset code" (was
  the conditional "If that account exists…"; still privacy-safe). Faded every input placeholder
  (`placeholder:text-on-surface-variant` → `/60`, ~14 spots incl. `ui/Field.tsx`) so a placeholder no
  longer reads like a typed value. New **`components/shared/ui/Spinner.tsx`** (currentColor ring,
  `animate-spin`) added to every async submit button — public (forgot, booking, checkout, login,
  register, owner setup, partner apply, Find Courts search) **and** admin (login, court save, payment
  methods, court create, applications invite, unit generate, payment verify/reject). Centered the
  My Account "Find Courts" button (`inline-flex items-center justify-center`).
- 2026-07-05 — **Error handling hardening + dark-mode hero fix.** Prevention/detection/recovery pass:
  added `lib/apiError.ts` (`ApiError`, `apiHandler` wrapper, `parseJson`) + `lib/logger.ts`
  (`logError` → console) and applied them to the core mutation routes (bookings, payments,
  applications(+upload), upload, auth/forgot, auth/reset, availability) — malformed bodies now return
  a clean 400, thrown errors a structured+logged 500, and Cloudinary upload failures a friendly 502;
  confirm/reject emails are best-effort. Added App Router **error boundaries** (`app/global-error.tsx`,
  `app/(public)/error.tsx`, `app/(admin)/error.tsx`) with a branded "Try again". Fixed client fetches
  that could **hang the loader forever** on failure (BookingBox/BookingForm now `.catch()` → inline
  Retry; courts list + AvailabilityManager toast on failure). Added `refresh`/`warning` to the icon
  subset. **Dark-mode home hero:** the hero + closing-CTA photo scrims used the *flipping*
  `court-green`/`deep-ink` tokens, which turn light in dark mode and let the photo glare — switched to
  the non-flipping `-fixed` variants and added a `dark:` scrim (`bg-deep-ink-fixed/35`) over all three
  photo bands so the image reads calm in dark mode.
- 2026-07-05 — **Lighthouse pass.** Audited key pages (prod build, mobile). Fixed accessibility to
  **100** on home (94→100) and Find Courts (85→100): the footer used a flipping text token on its
  always-dark background (invisible in dark) → fixed light `text-white/70`; added `aria-label`s to the
  filter `<select>`s; removed a prohibited `aria-label` on the bottom-sheet handle div; gave map
  markers a `title` (accessible name); fixed home heading order (`h3`→`h2`). SEO/Best-Practices were
  already ~100; Perf ~79–94 (Find Courts ~73, dragged by the Google Maps JS).
- 2026-07-05 — **Dark mode (whole app).** Converted every Tailwind color token to
  `rgb(var(--token) / <alpha-value>)` with light `:root` + `.dark` overrides in `app/globals.css`;
  added **next-themes** (`ThemeProvider`, `ThemedToaster`, `ThemeToggle`) with a toggle in the navbar
  and admin sidebar (system default, no-flash, persisted). Split the dual-purpose `deep-ink`/
  `court-green` into flipping text tokens + fixed `*-fixed` background tokens (swept `bg-court-green`/
  `bg-deep-ink`→`-fixed`, on-lime `text-deep-ink`→`text-deep-ink-fixed`, literal `bg-white`→surface).
  Google Map gets a dark style in dark mode. Public + admin both themed; emails stay light. New icons
  `dark_mode`/`light_mode` added to the subset. `<html>` no longer hardcodes `className="light"`.
- 2026-07-04 — **Branded HTML emails + booking-received email.** Rewrote every email in `lib/mailgun.ts` from plain `<p>` text into a branded, table-based responsive template (court-green header band + lime accents, ref/OTP badges, detail tables, note boxes, **centered** CTA buttons + centered OTP code; all user values `esc()`-escaped). **Added `sendBookingReceived`** — the booker gets an email with their details **when they submit their GCash payment** (`POST /api/payments`), i.e. only after they've paid (not at booking creation); the confirm/reject emails still fire when the operator verifies. The stub (`send()` with no Mailgun keys) now returns the rendered `html` (handy for previews/tests). No new env vars.
- 2026-07-04 — **Security & privacy pass.** Added MongoDB-backed rate limiting (`lib/rateLimit.ts`, `models/RateLimit.ts`) on login/forgot/reset/register/bookings/payments/applications/uploads/guest-lookups (429 + `Retry-After`). Closed a PII/IDOR hole: `GET /api/bookings?email=` (open to anyone) is gone — players see only their own (session-scoped), guests use the booking ref; `PATCH /api/bookings/[id]` now lets non-admins only cancel (no notes/other status). Hardened auth: `NEXTAUTH_SECRET` fails fast in prod, booking refs are crypto-random. Escaped the `/api/courts` `q` regex (anti-ReDoS) + clamped numeric params; allow-listed the admin court-create body. Added security headers incl. CSP in `next.config.mjs` (verified Google Maps still works). My Bookings page now shows a logged-in player's list automatically and a ref-only lookup for guests. Deferred: private Cloudinary delivery for payment/ID proofs, and the Next.js major upgrade for outstanding audit advisories.
- 2026-07-04 — **Mobile pass.** Fixed the navbar hamburger rendering as the literal word "menu" (added `menu` to the Material Symbols `icon_names=` subset) and polished the mobile drawer (chevron rows + active highlight, divider, icon'd auth buttons). **Find Courts is now a Google-Maps-style mobile layout:** the map is always visible and results live in a **draggable bottom sheet** (peek/half/full snap points; tap a pin → sheet reveals that court on top; tap the map → sheet collapses). Desktop layout unchanged. Shared results markup renders in the desktop panel OR the mobile sheet (gated by an `isMobile` matchMedia flag) so images load once. Responsive-audited all public pages at 375px.
- 2026-07-04 — **Find Courts show/hide animations.** The results panel now fades + slides (0.3s) when it appears/disappears (map click hides it, pin click brings it back) instead of snapping — kept mounted with `opacity`/`translate` + `pointer-events` toggles rather than `hidden`. Court cards ease in with a staggered `card-in` keyframe (`app/globals.css`, capped ~360ms; respects `prefers-reduced-motion`).
- 2026-07-04 — **Pickleball favicon + alignment polish.** New brand favicon (`app/icon.svg` — court-green rounded tile + lime perforated pickleball; Next auto-generates the links) with matching `app/favicon.ico` (16/32/48) and `app/apple-icon.png` (180). Navbar logo now vertically aligns with the nav links (added `pt-2` to balance the links' `pb-1`+`border-b-4` underline space), and on Find Courts the search pill is vertically centered with the filter chips (`md:items-center`).
- 2026-07-04 — **Find Courts made fully Google-Maps-like.** The top filter bar is gone — the search pill, filter chips, and results panel now **float** (shadowed) over a full-bleed map instead of sitting in a solid bordered block. Filter chips sit **beside** the search bar (top row: search left, chips right; stacks on mobile), not below it. The search box is a **live typeahead**: typing shows a dropdown of only the matching courts (client-side filter of the loaded set, so the map no longer jumps per keystroke), and **picking one zooms the map to it** (`focusId`→`panTo`). **Clicking empty map** toggles the results panel closed (pins always stay); **clicking a pin** re-opens the panel and lifts that court to the top of the list (`showPanel`/`topId` state; `CourtMap` gained `onMapClick`/`onPinClick`). Search filtering moved off the `/api/courts` query (now client-side over name/city/municipality/address); deep-link `?q=` auto-focuses the top match once loaded. No new icons/env.
- 2026-07-01 — **Full visual redesign** to a polished tennis-club look. New palette (deep `court-green`, softened `pickle-volt` tennis-lime, new `royal-blue`, navy `deep-ink`, paper `background`) + soft shadows (redefined `.shadow-hard*`) + rounded corners + **Sora** headings — driven centrally from `tailwind.config.ts`/`globals.css`/`layout.tsx`. New `components/shared/ui/` primitives (Button/Card/Field/Chip/SectionHeading). Home rebuilt (photo hero + quote card, feature columns, diagonal royal-blue partner band). **Find Courts reworked into a Google-Maps layout** (sticky search pill + filter chips, full-bleed map, floating results panel, `CourtMap` `focusId`→`panTo` on card click, mobile list/map toggle). Compare modal rebuilt as **spaced per-court cards**. All ~50 public + admin files reskinned; functionality unchanged. Added `expand_more`/`filter_alt`/`format_quote`/`list`/`map`/`my_location`/`north_east` to the icon subset.
- 2026-06-30 — Sign-up confirm + show/hide password (`PasswordInput`); shared PH mobile validation (`lib/validation.ts`, applied to register/applications/bookings); player→owner account **upgrade** on invite setup (no more 409 when applicant already has a player account); admin dashboard "Pending Applications" card; partner-upload image thumbnails; removed redundant navbar "List Your Court" link & the court-detail "Courts Available" badge; added `description`/`visibility`/`visibility_off` to the icon subset.
- 2026-06-30 — Compress partner-application image uploads client-side (Vercel 4.5MB 413 fix); cap PDFs ~3MB.
- 2026-06-30 — Ran `migrate-users` against Atlas (prod `users` was empty → admin/players couldn't log in or reset).
- 2026-06-28 — PageSpeed pass: map deferral, Material Symbols subset (1.1MB→15KB), a11y labels, CLS height reservations.
- 2026-06-27 — Removed dead GCASH_NUMBER/GCASH_NAME env; Mongo connection promise reset-on-failure.
- 2026-06-27 — Admin/owner search on courts & owners lists; pickleball icon replaces sports_tennis; timezone-safe `todayStr` (Asia/Manila).
