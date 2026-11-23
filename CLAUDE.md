# CLAUDE.md — GoFleet

Guide for Claude Code when building the GoFleet site. Read this first, then the linked docs.

## Project

GoFleet is a **fictional** premium car rental company (portfolio piece and class project). It runs its own fleet of 15 cars (SUV, luxury, electric, vans) from branches in **England** and **France**. Customers search, book and pay in full online, then collect at a branch (same branch for pickup and return) or get the car delivered. Staff and admins manage cars, bookings and availability from a dashboard.

- Bilingual: **English** and **French**.
- Currency follows the country: **GBP (£) for England, EUR (€) for France**. No currency conversion.
- Guests can book without an account. Every driver must give driving licence details.
- Payment: full amount at booking via **Stripe** (test mode only).

## Sources of truth

| Doc | What it holds | Wins on |
|---|---|---|
| [`PROJECT.md`](./PROJECT.md) | Scope, features, roles, booking flow, pricing, data model, open questions | Behaviour and scope |
| [`DESIGN.md`](./DESIGN.md) | Tokens, type, spacing, components, screens, i18n formats, a11y, dark mode | How it is built in code |
| [Figma file](https://www.figma.com/design/ptrsBvQiPyTMhgcIxYQYQZ) | Pages: Foundations, Desktop screens, Components, Mobile, Tablet, Dark mode | Anything visual |

If Figma and `DESIGN.md` disagree, Figma wins: update `DESIGN.md`. If something is listed as an **open question** in `PROJECT.md` §12, don't invent an answer silently. Pick the simplest option, mark it with a `// TODO(open-question #N)` comment, and mention it in the PR.

## Stack (proposal, not final)

React + Vite + TypeScript · React Router · Tailwind CSS · react-i18next · Supabase (Postgres, Auth, RLS, Storage, Edge Functions) · Stripe Checkout / Payment Element · Resend for email · Vercel hosting · lucide-react icons.

Next.js is still a possible alternative. Don't add other frameworks or major libraries without asking.

## Folder structure (intended)

```
/
├─ CLAUDE.md  PROJECT.md  DESIGN.md  README.md
├─ index.html
├─ src/
│  ├─ main.tsx  App.tsx  routes.tsx
│  ├─ components/        # Shared UI, named as in Figma: Button, Logo, LanguageSwitch,
│  │                     # CarVisual, Chip, Input, Step, NavBar, CarCard, BookingSummary,
│  │                     # Footer, AdminSidebar, StatusBadge, OptionCard, QuantityStepper…
│  ├─ features/
│  │  ├─ search/  fleet/  car/  booking/  account/
│  │  └─ admin/          # dashboard, fleet, bookings, availability (EN only)
│  ├─ lib/
│  │  ├─ supabase.ts     # client
│  │  ├─ format.ts       # price, date helpers (Intl)
│  │  ├─ pricing.ts      # total calculation (pure, tested)
│  │  └─ locale.ts       # lang ↔ country ↔ currency
│  ├─ i18n/
│  │  ├─ index.ts
│  │  └─ locales/en/*.json  locales/fr/*.json
│  ├─ styles/
│  │  └─ tokens.css      # CSS custom properties, light + dark
│  └─ types/             # generated Supabase types + domain types
├─ supabase/
│  ├─ migrations/        # SQL, incl. exclusion constraint + RLS policies
│  ├─ functions/
│  │  ├─ create-checkout/
│  │  └─ stripe-webhook/
│  └─ seed.sql           # 15 demo cars, branches, extras
├─ public/
└─ tests/  (or colocated *.test.ts)
```

## Commands

```bash
npm install
npm run dev            # Vite dev server
npm run build
npm run preview
npm run lint           # ESLint
npm run typecheck      # tsc -b --noEmit (translation keys are typed too)
npm test               # Vitest — unit tests + database tests (migrations in PGlite, no Docker)
npm run e2e            # Playwright, desktop + mobile, EN + FR (demo mode)
npm run seed:generate  # rebuild supabase/seed.sql from src/lib/demo-data.ts (never edit seed.sql by hand)
npm run shared:sync    # copy pricing/dates/format/types into supabase/functions/_shared (after editing them)
npm run functions:check # type-check the Edge Functions with Deno via npx
npx supabase functions serve
npx supabase start     # local Supabase
npx supabase db reset  # apply migrations + seed
npx supabase gen types typescript --local > src/types/supabase.ts
stripe listen --forward-to localhost:54321/functions/v1/stripe-webhook
```

Before calling work done, run `lint`, `typecheck` and `test`.

Without `VITE_SUPABASE_*` env vars the site runs in **demo mode** on `src/lib/demo-data.ts`. Any schema or policy change needs a test in `tests/db/`.

## Coding conventions

- TypeScript strict. No `any` unless commented why.
- Function components and hooks only. One component per file, PascalCase filenames.
- Data fetching through small hooks in each feature (`useAvailableCars`, `useBooking`). Keep Supabase calls out of presentational components.
- Money is stored and passed as **integer minor units** (pence / cents) plus a `currency` code. Format only at the edge with `lib/format.ts`.
- Dates: store as `timestamptz` / `tstzrange` in UTC; display with `Intl.DateTimeFormat`.
- Pricing logic lives in `lib/pricing.ts` as pure functions with unit tests. The server recalculates the total; never trust a total sent by the client.
- Small, focused commits and PRs. Conventional commit prefixes (`feat:`, `fix:`, `chore:`…).
- Accessibility from the start: real `<label>`s, `aria-describedby` for errors, visible focus, 44×44 px touch targets, status never shown by colour alone.

## Design tokens

- All colours, spacing, radii, shadows and type come from tokens. **No raw hex values in components.**
- Define tokens once in `src/styles/tokens.css` as CSS custom properties and map them into `tailwind.config` (`theme.extend.colors` etc.). Use the Figma names: `--color-ink`, `--bg-page`, `--text-primary`, `--space-24`, `--radius-md`.
- Components use the **semantic theme tokens** (`bg/page`, `bg/surface`, `text/primary`, `border/default`, `action/primary`…, DESIGN.md §13), not the raw primitives, so dark mode works for free.
- **Light and dark mode:** light values on `:root`; dark overrides under `[data-theme="dark"]` and under `@media (prefers-color-scheme: dark)` when no theme is set. Set `color-scheme: light dark`. Default to system; Light / Dark / System toggle saved in `localStorage`. `bg/inverse` (footer, hero bands, admin sidebar) stays dark in both modes.
- **Gold as text:** `#B8925A` fails contrast as text on light backgrounds. Add a `text/accent` token: **`goldText #86663A` in light mode**, gold `#B8925A` in dark mode. Keep `#B8925A` for fills, borders, icons and the focus ring.
- Use `muted`, never `mutedLight`, for text on light backgrounds.
- Fonts: Playfair Display (display, headings, big prices) and DM Sans (everything else), via Google Fonts. Text styles as in DESIGN.md §3.
- Breakpoints: `< 640` mobile, `640–1023` tablet, `≥ 1024` desktop. Desktop content max 1280 px.
- Gold button = the single most important action on a screen. It keeps ink text in both modes.
- On dark, separate surfaces with `bg/surface` + a border rather than shadows.
- Stripe Elements: `appearance: { theme: 'stripe' }` in light, `'night'` in dark, with GoFleet variables.

## i18n

- Locales: `en` (→ `en-GB`, GBP, England branches) and `fr` (→ `fr-FR`, EUR, France branches). The switch changes **language and currency together** (`EN · £` / `FR · €`).
- URL prefix on every customer route: `/en/...`, `/fr/...`. Admin (`/admin`) is English only.
- Every user-facing string goes through `t()`. No hard-coded copy in components. Add keys to **both** `en` and `fr` files in the same change.
- Content stored in both languages in the database (`description_en`, `description_fr`, `name_en`, `name_fr`).
- Format with `Intl` only:
  - Price EN `£145`, `£1,500`, `£700.00`; FR `169 €`, `1 750 €`, `816,00 €`.
  - Dates EN `Fri 11 Dec, 10:00`; FR `ven. 11 déc., 10:00`. 24-hour time; calendars start on Monday.
- Set `<html lang="en-GB">` / `lang="fr-FR"` per locale.
- French text is longer: let it wrap, never truncate or hide specs.
- Each car has its own price in its own currency. Never convert £ ↔ €.
- Confirmation emails go out in the booking's `locale`.

## Bookings, Stripe and licence checks

**Availability**
- Check availability at search time and again when creating the booking. The **Postgres exclusion constraint** on `bookings (car_id WITH =, period WITH &&)` for active statuses is the final guard. Never rely on client-side checks only.
- A car is free if it has no overlapping active booking or maintenance block.

**Payment flow**
1. Client submits the booking request to the `create-checkout` Edge Function.
2. The function recalculates the price server-side, inserts the booking as `pending` (hold expires after ~15 min), and creates a Stripe Checkout Session / PaymentIntent with the booking id in `metadata`.
3. The `stripe-webhook` function **verifies the signature** and, on success, sets the booking to `confirmed` and stores `stripe_payment_id`. The webhook is the only thing that confirms a booking; never confirm from the success redirect.
4. Handle webhooks idempotently (the same event can arrive twice).
5. Expired or failed payments release the hold.

- Store `total_price`, `currency` and extra `price_snapshot`s on the booking so later price changes don't affect it.
- Statuses: `pending` → `confirmed` → `out_for_delivery` (delivery only) → `picked_up` → `returned`, plus `cancelled`.
- Stripe **test mode only**. Use test keys and test cards; this is a demo.

**Licence**
- Collect for each driver: full name, date of birth, licence number, issuing country, expiry, and front/back photos. Required checkbox: held for 3+ years.
- Licence photos go in a **private** Supabase Storage bucket. Only the uploader and staff/admin can read them (signed URLs).
- No real verification. Staff mark the licence as checked or rejected in the admin booking detail.

**Access (RLS on every table)**
- Customers see only their own bookings. Guests access a booking by reference + email (or a signed link).
- Staff: read all bookings, change status. Admin: also cars, prices, branches, maintenance blocks.
- Roles come from `profiles.role`, checked in RLS policies, not just hidden in the UI.

## Don't

- Don't commit secrets. Keys live in `.env.local` (ignored); ship `.env.example` with placeholder names only. The Stripe secret key and Supabase service role key are **server-side only** (Edge Functions), never in Vite `VITE_*` variables.
- Don't hard-code colours, spacing, copy or currency symbols.
- Don't use `#B8925A` for text on light backgrounds.
- Don't convert currencies or show £ on French branches (or € on English ones).
- Don't trust prices, totals or availability from the client.
- Don't confirm a booking anywhere except the verified Stripe webhook.
- Don't store card data. Stripe handles it.
- Don't make licence photos public.
- Don't disable RLS to make something work.
- Don't use live Stripe keys or present real-world data as real: GoFleet is fictional, and branches, prices and images are placeholders.
- Don't ship the AI hero image or placeholder car art as final without noting it (see DESIGN.md §8).
- Don't add features outside `PROJECT.md` v1, or swap the stack, without asking.
