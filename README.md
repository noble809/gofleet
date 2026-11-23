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
Browsing, search, filters and car pages all work; live availability and booking need Supabase.

### With Supabase (local)

Requires Docker and the [Supabase CLI](https://supabase.com/docs/guides/local-development).

```bash
npx supabase start                 # prints the local API URL and anon key
npx supabase db reset              # applies supabase/migrations + seed.sql
cp .env.example .env.local         # then fill VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY
npx supabase gen types typescript --local > src/types/supabase.ts
npm run dev
```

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

### Database tests without Docker

`tests/db/` boots the real migrations and seed in [PGlite](https://pglite.dev) (Postgres in WASM)
with small stand-ins for Supabase's `auth`/`storage` schemas and API roles. They check:

- overlapping bookings for the same car are rejected by the **exclusion constraint**, even when inserted directly;
- maintenance blocks and bookings can't overlap (both directions);
- expired 15-minute holds stop blocking and are released;
- the server-side hold function rejects tampered prices, days, currencies, extras and licence photos;
- RLS: anon / customer / staff / admin each see and change only what they should; only the service role (Stripe webhook) can confirm a booking;
- licence photos are private: uploader + staff only.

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
  lib/            pricing.ts (pure, tested) · format.ts (Intl) · dates.ts (time zones) ·
                  locale.ts (lang ↔ country ↔ currency) · api/ (Supabase + demo fallback)
  i18n/           react-i18next setup, en/ and fr/ namespaces (common, home, fleet, car)
  styles/         tokens.css — every colour, radius, shadow and text style; light + dark
supabase/
  migrations/     schema (exclusion constraint, triggers, holds) · RLS · private licence bucket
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

**Done (milestone 1 — foundation + browsing)**
- Tooling, tokens, light/dark theme, fonts, i18n with `/en` `/fr` routes and `<html lang>`.
- Home (hero search, categories, featured, how it works, delivery, branches), Fleet listing
  (availability by dates, filters, sort, URL state), Car detail (specs, live availability, estimate), 404.
- Full database schema, RLS, storage policies, seed; pricing/format/date libraries.

**Next**
1. Booking flow: Dates & place (calendar range picker) → Extras (protection, quantity steppers) →
   Driver & licence (uploads to the private bucket as an anonymous-auth guest) → Stripe Payment Element.
2. Edge Functions `create-checkout` (prices with `lib/pricing.ts`, calls `create_booking_hold`) and
   `stripe-webhook` (verifies signature, confirms idempotently). Confirmation page + emails (Resend).
3. Accounts (sign up / in, My bookings), guest lookup (reference + email).
4. Admin (EN): dashboard, bookings + detail (status, licence check), fleet editor, availability timeline.
5. Real photos and the hero image (the current car art and hero backdrop are placeholders, DESIGN.md §8).

### Open questions — what the code assumes for now

Marked `TODO(open-question #N)` in code (PROJECT.md §12):
#2 7 cars in England, 8 in France · #4 flat delivery fee per branch (£25 / 30 €), 25 km ·
#5 extras and protection prices from DESIGN.md (FR prices partly invented) · #6 no customer cancellation yet ·
#7 only the 3-year licence checkbox, no age rule · #9 guests look up by reference + email ·
#10 Vite SPA.
