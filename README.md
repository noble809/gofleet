# GoFleet

Premium car rental in England and France — a **fictional** company built as a portfolio / class project.
Bilingual (EN · £ / FR · €), Supabase backend, Stripe test-mode payments.

- Scope and behaviour: [`PROJECT.md`](./PROJECT.md)
- Design system and UI spec: [`DESIGN.md`](./DESIGN.md) · [Figma](https://www.figma.com/design/ptrsBvQiPyTMhgcIxYQYQZ)
- Working conventions: [`CLAUDE.md`](./CLAUDE.md)

> Branches, prices, descriptions and car artwork are placeholders. Nothing here is a real offer.

## Quick start

```bash
npm install
npm run dev          # http://localhost:5173 — runs in demo mode with no setup
```

Without Supabase keys the site runs in **demo mode**: the catalogue comes from
`src/lib/demo-data.ts` (the same data as `supabase/seed.sql`) and a banner says so.
Browsing and the whole booking flow work up to the payment step, which explains that
payment needs Supabase and Stripe test keys.
The staff area at [`/admin`](http://localhost:5173/admin) opens as a **demo admin** on sample
bookings placed around today (`src/lib/demo-bookings.ts`); changes stay in the tab until you reload.

### With Supabase (local)

Requires Docker and the [Supabase CLI](https://supabase.com/docs/guides/local-development).

```bash
npx supabase start                 # prints the local API URL and anon key
npx supabase db reset              # applies supabase/migrations + seed.sql
cp .env.example .env.local         # then fill VITE_SUPABASE_URL / VITE_SUPABASE_PUBLISHABLE_KEY
npx supabase gen types typescript --local > src/types/supabase.ts
npm run dev
```

New accounts are customers. To open `/admin` with a real account, give it a role in the
Studio SQL editor (staff: bookings and licence checks; admin: also cars, prices, maintenance):

```sql
update public.profiles set role = 'admin'
 where id = (select id from auth.users where email = 'you@example.com');
```

### Payments (Stripe test mode)

Stripe runs in **test mode only**: both the browser and the Edge Functions refuse live keys.

```bash
# supabase/functions/.env (git-ignored)
STRIPE_SECRET_KEY=sk_test_...
STRIPE_WEBHOOK_SECRET=whsec_...      # printed by `stripe listen`
RESEND_API_KEY=re_...                # optional: confirmation emails
SITE_URL=http://localhost:5173
CRON_SECRET=...                      # release-holds: any long random string (openssl rand -hex 32)

# .env.local
VITE_STRIPE_PUBLISHABLE_KEY=pk_test_...

npx supabase functions serve
stripe listen --forward-to localhost:54321/functions/v1/stripe-webhook \
  --events payment_intent.succeeded,payment_intent.payment_failed,payment_intent.canceled
```

Pay with card `4242 4242 4242 4242`, any future date, any CVC (`4000 0027 6000 3184` tests 3-D Secure).

How a booking gets paid (CLAUDE.md "Payment flow"):

1. **Driver & licence**: guests are signed in anonymously, so their licence photos upload to
   their own folder in the private `licences` bucket.
2. **Payment** calls `create-checkout` with the customer's *choices only*. The function loads
   prices from the database, recalculates with `lib/pricing.ts`, releases the customer's own
   older hold on that car, and places a 15-minute `pending` hold with `create_booking_hold()`,
   which re-checks every number. The exclusion constraint is the final guard. It then opens a
   PaymentIntent with `booking_id` in its metadata.
3. The browser confirms the payment with the Payment Element, then goes to `/:lang/booking/:ref`,
   which **waits**: only `stripe-webhook` (signature verified) confirms the booking.
4. The webhook is idempotent (processed events are recorded, updates are conditional, refunds use
   idempotency keys). A payment that arrives after its hold expired, or for the wrong amount, is
   refunded instead of confirmed. Confirmation emails go out in the booking's language.
5. **Expired holds are released every minute.** `pg_cron` runs `run_hold_release()`, which calls
   the `release-holds` Edge Function through `pg_net`. For each expired hold it cancels the
   PaymentIntent first (so a late payment can't start), then frees the car. A payment that went
   through at the last second is left for the webhook to confirm, not refunded. Availability never
   waits for this: an expired hold stops blocking at once.

6. **Staff cancel through `cancel-booking`.** A paid booking is refunded in full through Stripe
   (`TODO(open-question #6)`): the database cancels it and marks the refund *due* in one update,
   then the refund is made and recorded. If Stripe fails, the admin shows "Refund due" with
   **Retry refund**; the idempotency key means a retry never refunds twice. The database refuses to
   cancel a paid booking any other way. Cancelling an unpaid hold, or a customer replacing their
   own hold, cancels its PaymentIntent. Once the refund is recorded, the customer gets a
   cancellation email in the booking's language (once), and My bookings and the booking page
   show the refund.

To let the job call the function, store its address and the same `CRON_SECRET` in Vault, once
per database (Studio SQL editor; `supabase db reset` clears them):

```sql
-- Local (Docker Desktop). Hosted: 'https://<project-ref>.supabase.co/functions/v1',
-- plus `supabase secrets set CRON_SECRET=...` for the function.
select vault.create_secret('http://host.docker.internal:54321/functions/v1', 'gofleet_functions_url');
select vault.create_secret('<your CRON_SECRET>', 'gofleet_cron_secret');

-- Is it running?
select status, return_message, start_time from cron.job_run_details order by start_time desc limit 5;
```

Without these secrets the job still runs, but frees the cars in the database only; a payment
that arrives later is refunded by the webhook. Holds still open 15 minutes after expiry are
always freed in the database, in case the function is down.

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Vite dev server |
| `npm run build` / `preview` | Type-check + production build / serve it |
| `npm run lint` | ESLint (incl. React Compiler hook rules) |
| `npm run typecheck` | `tsc -b --noEmit` — translation keys are type-checked too |
| `npm test` | Vitest: pricing, formatting, dates, search, filters, translations **and the database** |
| `npm run e2e` | Playwright, desktop + mobile, EN + FR (first run: `npx playwright install chromium`) |
| `npm run seed:generate` | Regenerate `supabase/seed.sql` from `src/lib/demo-data.ts` |
| `npm run shared:sync` | Copy pricing/dates/format/types into `supabase/functions/_shared/` (a test fails if they drift) |
| `npm run functions:check` | Type-check the Edge Functions with Deno (fetched with `npx`, nothing to install) |

### Database tests without Docker

`tests/db/` boots the real migrations and seed in [PGlite](https://pglite.dev) (Postgres in WASM)
with small stand-ins for Supabase's `auth`/`storage` schemas and API roles. They check:

- overlapping bookings for the same car are rejected by the **exclusion constraint**, even when inserted directly;
- maintenance blocks and bookings can't overlap (both directions);
- expired 15-minute holds stop blocking and are released;
- the server-side hold function rejects tampered prices, days, currencies, extras and licence photos;
- RLS: anon / customer / staff / admin each see and change only what they should; only the service role (Stripe webhook) can confirm a booking;
- licence photos are private: uploader + staff only;
- **the payment flow end to end** (`payments.test.ts`): the real `create-checkout` and
  `stripe-webhook` logic against the database with a fake Stripe — server-side pricing (£700 /
  816 €), 409 on overlap, tampered requests, released holds, confirm-once, duplicate events,
  late-payment refunds, amount mismatches, emails in EN/FR.

## Stack

React 19 · Vite 8 · TypeScript (strict) · React Router 8 · Tailwind CSS 4 · react-i18next ·
Supabase (Postgres, Auth, RLS, Storage, Edge Functions) · Stripe (test mode) · lucide-react ·
Leaflet + react-leaflet with OpenStreetMap tiles (branch map).

`// TODO(open-question #10)`: Vite SPA chosen over Next.js for now (PROJECT.md §12).

## Project layout

```
src/
  components/     Shared UI named as in Figma (Button, Logo, LanguageSwitch, CarVisual, Chip,
                  Input, Select, NavBar, CarCard, Footer, ThemeSwitch, LocaleLayout…)
  features/       home/ search/ fleet/ car/ booking/ account/ errors/ — pages + their data hooks
                  booking/: draft (state, validation), 4 steps, payment, confirmation
                  admin/: /admin (EN only) — dashboard, bookings + detail, fleet, availability, settings
  lib/            pricing.ts (pure, tested) · format.ts (Intl) · dates.ts (time zones) ·
                  locale.ts (lang ↔ country ↔ currency) · bookingStatus.ts (allowed moves,
                  checked against the database) · api/ (Supabase + demo fallback)
  i18n/           react-i18next setup, en/ and fr/ namespaces (common, home, fleet, car, booking,
                  account) + admin (English only)
  styles/         tokens.css — every colour, radius, shadow and text style; light + dark
supabase/
  migrations/     schema (exclusion constraint, triggers, holds) · RLS · private licence bucket ·
                  payments (processed Stripe events, own-hold release) · accounts · hold release (pg_cron) ·
                  refunds · refunds visible to customers
  functions/      create-checkout/ · stripe-webhook/ · release-holds/ · cancel-booking/ (Deno entries, thin)
    _shared/      checkout.ts · webhook.ts · holds.ts · cancel.ts · email.ts (pure, tested in Node) ·
                  mail.ts + runtime.ts (Deno only) + GENERATED copies
                  of src/lib/{pricing,dates,format,locale}.ts and src/types
  seed.sql        GENERATED — 7 branches, 15 cars, category prices, extras
tests/db/         PGlite harness + database tests
e2e/              Playwright
```

## Design tokens in code

Defined once in `src/styles/tokens.css`, using the Figma names (`--color-ink`, `--bg-page`,
`--text-primary`, `--space-24`, `--radius-md`), and mapped to Tailwind utilities with `@theme inline`.
Tailwind's default palette is removed, so a raw colour class won't compile.

| Tailwind | Token |
|---|---|
| `bg-page` `bg-subtle` `bg-surface` `bg-inverse` | `bg/page` `bg/subtle` `bg/surface` `bg/inverse` |
| `text-fg` `text-fg-secondary` `text-fg-tertiary` | `text/primary` `text/secondary` `text/tertiary` |
| `text-fg-accent` | `text/accent` — goldText `#86663A` in light, gold in dark (AA-safe) |
| `border-divider` | `border/default` |
| `bg-action` `text-on-action` | `action/primary` `action/onPrimary` |
| `bg-accent` `text-on-accent` `bg-accent-soft` | gold fill · ink text on gold · `accent/soft` |
| `text-status-success` `bg-status-success-soft` … | `status/*` |
| `rounded-sm/control/md/card/lg/pill` | 6 / 8 / 12 / 16 / 20 / 999 |
| `shadow-card` `shadow-floating` | Elevation/Card, Elevation/Floating (none in dark) |
| `text-display-xl` … `text-button` | the 14 Figma text styles |

Code-only additions (not in Figma yet): `text/accent`, `bg/inverseSubtle`, `bg/inverseRaised`,
`text/onInverse*`, `border/inverse`, and names for the unnamed 8 px (`control`) and 16 px (`card`) radii.

Theme: Light / Dark / System (footer), saved in `localStorage`, applied before first paint.

## Status

**Milestone 1 — foundation + browsing** ✅
Tooling, tokens, light/dark theme, i18n with `/en` `/fr` routes; Home, Fleet listing, Car detail, 404;
database schema, RLS, storage policies, seed; pricing/format/date libraries.

**Milestone 2 — booking + payment** ✅
- Four steps: Dates & place (calendar range picker, collect or deliver, live availability),
  Extras (protection levels, quantity steppers), Driver & licence (contact, every driver's licence,
  private photo uploads, validation with focus on the first error), Payment (review, 15-minute hold
  countdown, Stripe Payment Element in GoFleet colours, light/dark).
- Booking summary on every step; mobile bottom bar with the running total.
- `create-checkout` and `stripe-webhook` Edge Functions; confirmation emails (Resend, EN/FR).
- Confirmation page: waits for the webhook, add to calendar (.ics), lookup by reference + email.
- The in-progress booking survives a reload (sessionStorage, no prices stored).

**Milestone 3 — accounts** ✅
- Sign up, sign in, sign out, password reset (`/:lang/account/{signup,signin,reset,update-password}`).
- My bookings (screen 10b): upcoming and past with status, and "Your details" (name, phone, language).
- Guest bookings join the account: `claim_guest_bookings()` moves bookings made as a guest to the
  account with the same **verified** email, never from another account.
- Booking flow: guests get a "Sign in" link on the driver step; signed-in customers get their details
  filled in. The confirmation page suggests creating an account.
- e2e: account flows run through the real supabase-js client against a mocked Supabase API
  (`e2e/*.mock.spec.ts`, Playwright project `supabase-mock`).

**Milestone 4 — staff and admin (English only)** ✅
- `/admin` for staff and admins only (`profiles.role`; RLS enforces the same in the database).
  Customers get a "Staff only" page; signed-out visitors go to sign in and come back.
- Dashboard (screen 11): today's pick-ups, deliveries and returns, cars on rent, licences to
  check, next 7 days' bookings and revenue in £ and €.
- Bookings: search and filters in the URL; detail (screen 17) with progress, customer, drivers,
  private licence photos (5-minute signed URLs), the licence check, payment, and only the status
  moves the database allows (a test compares them for every combination). Staff cancellations
  record their reason.
- Fleet (screen 12): what each car is doing today; admins add, edit or hide cars in a drawer.
- Availability: two-week timeline, one row per car; maintenance blocks that can't overlap a booking.
- Settings (screen 20): daily price per category in £ and €, delivery fee per branch.
- Tables become cards on small screens; light and dark; e2e in demo mode (desktop + mobile) and
  through the real Supabase client against a mocked API (access guard, staff read-only).

**Hold release** ✅ — every minute, expired holds have their PaymentIntent cancelled and the car
freed (`release-holds`, scheduled with pg_cron; see Payments above). A last-second payment is
confirmed rather than refunded.

**Refunds** ✅ — staff cancelling a paid booking refunds it in full through Stripe (open question
#6), with a retry if Stripe fails; replaced and cancelled holds have their PaymentIntent cancelled.

**Cancellation notice** ✅ — the customer gets a cancellation email (EN/FR) with the refund;
My bookings and the booking page show it. My bookings lists paid bookings only (holds that were
never paid aren't bookings).

**Locations map** ✅ — the home page's Locations section (screen 13) has an interactive map
next to the branch cards: a pin per branch, its delivery radius as a dashed circle, a popup with
the address and a link to the cars there, and "Show on map" on each card. Leaflet loads only when
the section scrolls near the screen. Tiles are OpenStreetMap's (no key, attribution shown); a real
launch should switch to a commercial tile provider. Visitors' browsers fetch tiles from OSM, so
the privacy page (not written yet) should mention it.

**Next**
1. Customers and Branches screens (18–19): designed, but beyond PROJECT.md's v1 staff features.
2. Real photos and the hero image (car art and hero backdrop are placeholders, DESIGN.md §8).

### Open questions — what the code assumes for now

Marked `TODO(open-question #N)` in code (PROJECT.md §12):
#2 7 cars in England, 8 in France · #4 flat delivery fee per branch (£25 / 30 €), 25 km ·
#5 extras and protection prices from DESIGN.md (FR prices partly invented) · #6 staff cancellations
refund in full, no customer cancellation yet ·
#7 only the 3-year licence checkbox, no age rule · #9 guests look up by reference + email ·
#10 Vite SPA · #12 terms checkbox without linked legal pages.
Also: guest bookings are linked to an account by verified email (Supabase's anonymous-to-permanent
linking needs a two-step verification and doesn't cover existing accounts); Basic protection is pre-selected (a paid upgrade never is); the 25 km delivery radius isn't
geocoded yet (staff confirm it); a hold expires after 15 minutes.
