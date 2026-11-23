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

### With Supabase (local)

Requires Docker and the [Supabase CLI](https://supabase.com/docs/guides/local-development).

```bash
npx supabase start                 # prints the local API URL and anon key
npx supabase db reset              # applies supabase/migrations + seed.sql
cp .env.example .env.local         # then fill VITE_SUPABASE_URL / VITE_SUPABASE_PUBLISHABLE_KEY
npx supabase gen types typescript --local > src/types/supabase.ts
npm run dev
```

### Payments (Stripe test mode)

Stripe runs in **test mode only**: both the browser and the Edge Functions refuse live keys.

```bash
# supabase/functions/.env (git-ignored)
STRIPE_SECRET_KEY=sk_test_...
STRIPE_WEBHOOK_SECRET=whsec_...      # printed by `stripe listen`
RESEND_API_KEY=re_...                # optional: confirmation emails
SITE_URL=http://localhost:5173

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
Supabase (Postgres, Auth, RLS, Storage, Edge Functions) · Stripe (test mode) · lucide-react.

`// TODO(open-question #10)`: Vite SPA chosen over Next.js for now (PROJECT.md §12).

## Project layout

```
src/
  components/     Shared UI named as in Figma (Button, Logo, LanguageSwitch, CarVisual, Chip,
                  Input, Select, NavBar, CarCard, Footer, ThemeSwitch, LocaleLayout…)
  features/       home/ search/ fleet/ car/ booking/ errors/ — pages + their data hooks
                  booking/: draft (state, validation), 4 steps, payment, confirmation
  lib/            pricing.ts (pure, tested) · format.ts (Intl) · dates.ts (time zones) ·
                  locale.ts (lang ↔ country ↔ currency) · api/ (Supabase + demo fallback)
  i18n/           react-i18next setup, en/ and fr/ namespaces (common, home, fleet, car)
  styles/         tokens.css — every colour, radius, shadow and text style; light + dark
supabase/
  migrations/     schema (exclusion constraint, triggers, holds) · RLS · private licence bucket ·
                  payments (processed Stripe events, own-hold release)
  functions/      create-checkout/ · stripe-webhook/ (Deno entries, thin)
    _shared/      checkout.ts · webhook.ts · email.ts (pure, tested in Node) + GENERATED copies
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

**Next**
1. Admin (EN): dashboard, bookings + detail (status, licence check with signed photo URLs),
   fleet editor, availability timeline, maintenance blocks.
2. Release expired holds on a schedule (pg_cron) and cancel their PaymentIntents; today they're
   released lazily and late payments are refunded.
3. Real photos and the hero image (car art and hero backdrop are placeholders, DESIGN.md §8).

### Open questions — what the code assumes for now

Marked `TODO(open-question #N)` in code (PROJECT.md §12):
#2 7 cars in England, 8 in France · #4 flat delivery fee per branch (£25 / 30 €), 25 km ·
#5 extras and protection prices from DESIGN.md (FR prices partly invented) · #6 no customer cancellation yet ·
#7 only the 3-year licence checkbox, no age rule · #9 guests look up by reference + email ·
#10 Vite SPA · #12 terms checkbox without linked legal pages.
Also: guest bookings are linked to an account by verified email (Supabase's anonymous-to-permanent
linking needs a two-step verification and doesn't cover existing accounts); Basic protection is pre-selected (a paid upgrade never is); the 25 km delivery radius isn't
geocoded yet (staff confirm it); a hold expires after 15 minutes.
